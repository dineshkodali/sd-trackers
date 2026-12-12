import { getSupabaseAdmin } from './supabase.js';
import { fromDatabaseRow } from './schemaAdapter.js';
import { dispatchNotification } from './routes/smtp.js';
import { londonNow } from '../src/utils/operationsRules.js';
import { buildDigest, digestHtml, scopeFor, activeDigestSlot, overdueAlerts, DIGEST_EVENT, type DigestSource } from './dailyDigest.js';
import { SITE_REGISTERS } from '../src/config/siteRegisters.js';
import {
  complianceReminders, dispersalReminders, gpAppointmentReminders, mhComplaintReminders,
  type Reminder
} from './scheduledReminders.js';

/**
 * Background scheduler for timed reminder emails: MH complaint due dates, dispersal day, SDC compliance expiry and
 * GP appointments. Checks every few minutes; the `scheduled_notification_log` table makes each reminder one-shot.
 * Reminders go through dispatchNotification, so the admin's master switch and per-rule ON/OFF/recipients all apply.
 */
// Checked every minute so the 09:00 and 17:00 digests go out on the minute; the work itself only runs inside its time window.
const INTERVAL_MS = Math.max(30, Number(process.env.REMINDER_CHECK_INTERVAL_SECONDS) || 60) * 1000;
/** Expiry, due-date and overdue notifications go out once a day, from 09:00 London time (a late start still catches up until 12:00). */
export const REMINDER_START = '09:00';
export const REMINDER_END = '12:00';
export const inReminderWindow = (now: Date = new Date()) => { const t = londonNow(now).time; return t >= REMINDER_START && t < REMINDER_END; };
const dailyDone = new Set<string>();
const memorySent = new Set<string>();
let running = false;
let timer: NodeJS.Timeout | null = null;

async function loadRows(table: string): Promise<any[]> {
  const admin = getSupabaseAdmin();
  if (!admin) return [];
  const { data, error } = await admin.from(table).select('*');
  if (error) {
    console.warn(`[Reminders] Could not read ${table}: ${error.message}`);
    return [];
  }
  return (data || []).map(row => fromDatabaseRow(table, row));
}

/** Rows of the site registers that can become overdue (defects, action plans, orders), by table. */
async function loadRegisterRows(): Promise<Record<string, any[]>> {
  const out: Record<string, any[]> = {};
  for (const reg of SITE_REGISTERS) {
    if (!['crh_maintenance_defects', 'action_plans'].includes(reg.key) && !reg.fields.some(f => f.key === 'receivedStatus')) continue;
    out[reg.key] = await loadRows(reg.key);
  }
  return out;
}

async function alreadySent(keys: string[]): Promise<Set<string>> {
  const sent = new Set<string>(keys.filter(k => memorySent.has(k)));
  const admin = getSupabaseAdmin();
  if (!admin || keys.length === 0) return sent;
  const { data, error } = await admin.from('scheduled_notification_log').select('dedupe_key').in('dedupe_key', keys);
  if (!error) (data || []).forEach((r: any) => sent.add(r.dedupe_key));
  return sent;
}

async function markSent(r: Reminder, recipients: string[]) {
  memorySent.add(r.dedupeKey);
  const admin = getSupabaseAdmin();
  if (!admin) return;
  await admin.from('scheduled_notification_log').upsert(
    { dedupe_key: r.dedupeKey, kind: r.kind, record_id: r.recordId, recipients: recipients.join(', ') },
    { onConflict: 'dedupe_key' }
  );
}

/** Everyone assigned to the property, plus the people named on the record. */
async function recipientsFor(r: Reminder, assignments: any[]): Promise<string[]> {
  const set = new Set<string>(r.extraRecipients);
  const site = r.site.toLowerCase();
  for (const a of assignments) {
    if (a.user_email && String(a.property_name || '').toLowerCase() === site) set.add(String(a.user_email).trim());
  }
  return Array.from(set);
}

export async function runReminderCycle(now: Date = new Date()): Promise<number> {
  const admin = getSupabaseAdmin();
  if (!admin || !inReminderWindow(now)) return 0;
  const { date: today, time } = londonNow(now);
  const doneKey = `reminders|${today}`;
  if (dailyDone.has(doneKey)) return 0;

  const [mh, dispersals, compliance, gp, serviceUsers, assignmentsRes] = await Promise.all([
    loadRows('mh_complaint_welfare_checks'),
    loadRows('dispersal_records'),
    loadRows('compliance_records'),
    loadRows('gp_appointments'),
    admin.from('service_users').select('first_name, last_name, external_reference, case_reference, su_reference').then(r => r.data || [], () => [] as any[]),
    admin.from('property_user_assignments').select('property_name, user_email').then(r => r.data || [], () => [] as any[])
  ]);

  const nameByRef = new Map<string, string>();
  for (const su of serviceUsers as any[]) {
    const name = [su.first_name, su.last_name].filter(Boolean).join(' ');
    for (const ref of [su.external_reference, su.case_reference, su.su_reference]) {
      if (ref) nameByRef.set(String(ref).trim().toLowerCase(), name);
    }
  }
  const nameForRef = (ref: string) => nameByRef.get(ref.trim().toLowerCase()) || '';

  const all: Reminder[] = [
    ...mhComplaintReminders(mh, today),
    ...dispersalReminders(dispersals, today, time, nameForRef),
    ...complianceReminders(compliance, today),
    ...gpAppointmentReminders(gp, today, time)
  ];
  if (all.length === 0) { dailyDone.add(doneKey); return 0; }

  const sent = await alreadySent(all.map(r => r.dedupeKey));
  let delivered = 0;
  let failed = false;
  for (const r of all) {
    if (sent.has(r.dedupeKey)) continue;
    try {
      const recipients = await recipientsFor(r, assignmentsRes as any[]);
      const out = await dispatchNotification({
        eventCode: r.kind,
        payload: r.payload,
        site: r.site,
        severity: 'Medium',
        entityId: r.recordId,
        targetRecipients: recipients,
        callerIsAdmin: true,
        actor: 'SDTracker reminder',
        ignoreSeverity: true
      });
      // 2xx covers "sent" and "rule disabled / master switch off" (nothing to retry); only real failures retry next cycle.
      if (out.status < 300) {
        await markSent(r, recipients);
        if (!out.body?.skipped) delivered++;
      }
    } catch (err: any) {
      failed = true;
      console.warn(`[Reminders] ${r.kind} for ${r.recordId} failed: ${err?.message || err}`);
    }
  }
  if (!failed) dailyDone.add(doneKey);
  return delivered;
}

/**
 * Operations digest for every active General Manager, at 09:00 and 17:00 (London time): overdue items and what falls due or
 * expires soon, limited to the properties they are assigned to (all properties when they have none). One email per manager
 * per slot, deduped in scheduled_notification_log so restarts and the one-minute tick never double-send.
 */
export async function runDailyDigest(now: Date = new Date()): Promise<number> {
  const admin = getSupabaseAdmin();
  const slot = activeDigestSlot(now);
  if (!admin || !slot) return 0;
  const { date: today } = londonNow(now);
  if (dailyDone.has(`digest|${today}|${slot}`)) return 0;

  const people: Array<{ email: string; assignedSite: string }> = await admin.from('profiles').select('email, assigned_site').eq('role', 'General Manager').eq('status', 'Active')
    .then(r => (r.data || []).map((p: any) => ({ email: String(p.email || '').trim(), assignedSite: String(p.assigned_site || '') })).filter(p => p.email), () => [] as Array<{ email: string; assignedSite: string }>);
  const managers = people.map(p => p.email);
  if (managers.length === 0) return 0;

  const keyFor = (email: string) => `${DIGEST_EVENT}|${today}|${slot}|${email.toLowerCase()}`;
  const sent = await alreadySent(managers.map(keyFor));
  const pending = managers.filter(m => !sent.has(keyFor(m)));
  if (pending.length === 0) { dailyDone.add(`digest|${today}|${slot}`); return 0; }

  const [sites, maintenance, compliance, escalations, dispersals, evictions, housekeepingLogs, registerRooms, assignments] = await Promise.all([
    loadRows('sites'), loadRows('maintenance_records'), loadRows('compliance_records'), loadRows('escalations'),
    loadRows('dispersal_records'), loadRows('eviction_records'), loadRows('housekeeping_logs'), loadRows('daily_register_rooms'),
    admin.from('property_user_assignments').select('property_name, user_email').then(r => r.data || [], () => [] as any[])
  ]);
  const registers = await loadRegisterRows();
  const src: DigestSource = { sites, maintenance, compliance, escalations, dispersals, evictions, housekeepingLogs, registerRooms, registers };

  let delivered = 0;
  let failed = false;
  for (const email of pending) {
    try {
      const mine = (assignments as any[]).filter(a => String(a.user_email || '').trim().toLowerCase() === email.toLowerCase()).map(a => String(a.property_name || ''));
      const home = people.find(p => p.email.toLowerCase() === email.toLowerCase())?.assignedSite || '';
      if (home && !['all sites', 'all', 'pending assignment'].includes(home.trim().toLowerCase())) mine.push(home);
      const digest = buildDigest(src, scopeFor(mine, sites), now);
      const out = await dispatchNotification({
        eventCode: DIGEST_EVENT,
        payload: { date: `${today} ${slot === '09:00' ? 'morning' : 'evening'}`, overdueCount: digest.overdue.length, dueSoonCount: digest.dueSoon.length, upcomingCount: digest.upcoming.length },
        severity: 'Medium',
        targetRecipients: [email],
        onlyTargetRecipients: true,
        callerIsAdmin: true,
        actor: 'SDTracker daily digest',
        ignoreSeverity: true,
        bodyHtml: digestHtml(digest)
      });
      if (out.status < 300) {
        const key = keyFor(email);
        memorySent.add(key);
        await admin.from('scheduled_notification_log').upsert({ dedupe_key: key, kind: DIGEST_EVENT, record_id: today, recipients: email }, { onConflict: 'dedupe_key' });
        if (!out.body?.skipped) delivered++;
      }
    } catch (err: any) {
      failed = true;
      console.warn(`[Digest] ${email} failed: ${err?.message || err}`);
    }
  }
  if (!failed) dailyDone.add(`digest|${today}|${slot}`);
  return delivered;
}

/**
 * Sends one alert per item that has just gone overdue (maintenance, weekly housekeeping, escalations, defects, action plans,
 * orders not received). The rule's recipients always include the property's staff, managers and General Managers.
 * Deduped per item and due date in scheduled_notification_log.
 */
export async function runOverdueAlerts(now: Date = new Date()): Promise<number> {
  const admin = getSupabaseAdmin();
  if (!admin || !inReminderWindow(now)) return 0;
  const doneKey = `overdue|${londonNow(now).date}`;
  if (dailyDone.has(doneKey)) return 0;
  const [sites, maintenance, compliance, escalations, dispersals, evictions, housekeepingLogs, registerRooms, registers, assignments] = await Promise.all([
    loadRows('sites'), loadRows('maintenance_records'), loadRows('compliance_records'), loadRows('escalations'),
    loadRows('dispersal_records'), loadRows('eviction_records'), loadRows('housekeeping_logs'), loadRows('daily_register_rooms'),
    loadRegisterRows(),
    admin.from('property_user_assignments').select('property_name, user_email').then(r => r.data || [], () => [] as any[])
  ]);
  const alerts = overdueAlerts({ sites, maintenance, compliance, escalations, dispersals, evictions, housekeepingLogs, registerRooms, registers }, now)
    // Compliance already has its own expiry reminders and the "expired" rule; only the new overdue kinds go through here.
    .filter(a => a.kind !== 'compliance.expired');
  if (alerts.length === 0) { dailyDone.add(doneKey); return 0; }
  const sent = await alreadySent(alerts.map(a => a.dedupeKey));
  let delivered = 0;
  let failed = false;
  for (const a of alerts) {
    if (sent.has(a.dedupeKey)) continue;
    try {
      const recipients = (assignments as any[]).filter(x => x.user_email && String(x.property_name || '').toLowerCase() === a.site.toLowerCase()).map(x => String(x.user_email).trim());
      const out = await dispatchNotification({
        eventCode: a.kind, payload: a.payload, site: a.site, severity: 'High', entityId: a.recordId,
        targetRecipients: recipients, callerIsAdmin: true, actor: 'SDTracker overdue alert', ignoreSeverity: true
      });
      if (out.status < 300) {
        memorySent.add(a.dedupeKey);
        await admin.from('scheduled_notification_log').upsert({ dedupe_key: a.dedupeKey, kind: a.kind, record_id: a.recordId, recipients: recipients.join(', ') }, { onConflict: 'dedupe_key' });
        if (!out.body?.skipped) delivered++;
      }
    } catch (err: any) {
      failed = true;
      console.warn(`[Overdue] ${a.kind} for ${a.recordId} failed: ${err?.message || err}`);
    }
  }
  if (!failed) dailyDone.add(doneKey);
  return delivered;
}

export function startReminderScheduler() {
  if (timer || process.env.REMINDERS === 'off') return;
  const tick = () => {
    if (running) return;
    running = true;
    runReminderCycle()
      .then(n => { if (n > 0) console.log(`[Reminders] Sent ${n} reminder email(s).`); })
      .then(() => runOverdueAlerts())
      .then(n => { if (n > 0) console.log(`[Overdue] Sent ${n} overdue alert(s).`); })
      .then(() => runDailyDigest())
      .then(n => { if (n > 0) console.log(`[Digest] Sent ${n} daily digest email(s).`); })
      .catch(err => console.warn('[Reminders] Cycle failed:', err?.message || err))
      .finally(() => { running = false; });
  };
  setTimeout(tick, 15_000).unref();
  timer = setInterval(tick, INTERVAL_MS);
  timer.unref();
  console.log(`[Reminders] Checking scheduled reminders every ${INTERVAL_MS / 1000}s.`);
}
