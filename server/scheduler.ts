import { getSupabaseAdmin } from './supabase.js';
import { fromDatabaseRow } from './schemaAdapter.js';
import { dispatchNotification } from './routes/smtp.js';
import { londonNow } from '../src/utils/operationsRules.js';
import { buildDigest, digestHtml, scopeFor, isDigestTime, DIGEST_EVENT, type DigestSource } from './dailyDigest.js';
import {
  complianceReminders, dispersalReminders, gpAppointmentReminders, mhComplaintReminders,
  type Reminder
} from './scheduledReminders.js';

/**
 * Background scheduler for timed reminder emails: MH complaint due dates, dispersal day, SDC compliance expiry and
 * GP appointments. Checks every few minutes; the `scheduled_notification_log` table makes each reminder one-shot.
 * Reminders go through dispatchNotification, so the admin's master switch and per-rule ON/OFF/recipients all apply.
 */
const INTERVAL_MS = Math.max(60, Number(process.env.REMINDER_CHECK_INTERVAL_SECONDS) || 300) * 1000;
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
  if (!admin) return 0;
  const { date: today, time } = londonNow(now);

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
  if (all.length === 0) return 0;

  const sent = await alreadySent(all.map(r => r.dedupeKey));
  let delivered = 0;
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
      console.warn(`[Reminders] ${r.kind} for ${r.recordId} failed: ${err?.message || err}`);
    }
  }
  return delivered;
}

/**
 * 09:00 (London) digest to every active General Manager: overdue items and what falls due or expires soon, limited to the
 * properties they are assigned to (all properties when they have none). One email per manager per day, deduped in
 * scheduled_notification_log so restarts and the 5-minute tick never double-send.
 */
export async function runDailyDigest(now: Date = new Date()): Promise<number> {
  const admin = getSupabaseAdmin();
  if (!admin || !isDigestTime(now)) return 0;
  const { date: today } = londonNow(now);

  const managers: string[] = await admin.from('profiles').select('email').eq('role', 'General Manager').eq('status', 'Active')
    .then(r => (r.data || []).map((p: any) => String(p.email || '').trim()).filter(Boolean), () => [] as string[]);
  if (managers.length === 0) return 0;

  const keyFor = (email: string) => `${DIGEST_EVENT}|${today}|${email.toLowerCase()}`;
  const sent = await alreadySent(managers.map(keyFor));
  const pending = managers.filter(m => !sent.has(keyFor(m)));
  if (pending.length === 0) return 0;

  const [sites, maintenance, compliance, escalations, dispersals, evictions, housekeepingLogs, registerRooms, assignments] = await Promise.all([
    loadRows('sites'), loadRows('maintenance_records'), loadRows('compliance_records'), loadRows('escalations'),
    loadRows('dispersal_records'), loadRows('eviction_records'), loadRows('housekeeping_logs'), loadRows('daily_register_rooms'),
    admin.from('property_user_assignments').select('property_name, user_email').then(r => r.data || [], () => [] as any[])
  ]);
  const src: DigestSource = { sites, maintenance, compliance, escalations, dispersals, evictions, housekeepingLogs, registerRooms };

  let delivered = 0;
  for (const email of pending) {
    try {
      const mine = (assignments as any[]).filter(a => String(a.user_email || '').trim().toLowerCase() === email.toLowerCase()).map(a => String(a.property_name || ''));
      const digest = buildDigest(src, scopeFor(mine, sites), now);
      const out = await dispatchNotification({
        eventCode: DIGEST_EVENT,
        payload: { date: today, overdueCount: digest.overdue.length, dueSoonCount: digest.dueSoon.length, upcomingCount: digest.upcoming.length },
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
      console.warn(`[Digest] ${email} failed: ${err?.message || err}`);
    }
  }
  return delivered;
}

export function startReminderScheduler() {
  if (timer || process.env.REMINDERS === 'off') return;
  const tick = () => {
    if (running) return;
    running = true;
    runReminderCycle()
      .then(n => { if (n > 0) console.log(`[Reminders] Sent ${n} reminder email(s).`); })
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
