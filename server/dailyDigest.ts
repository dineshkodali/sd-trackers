/**
 * Daily 09:00 digest for General Managers: the "Operations & deadlines" list as a simple table.
 *
 * Pure builders only (no I/O): the scheduler loads the rows, calls buildDigest for each manager's properties and mails
 * the HTML. The rows come from the SAME function as the Operations Dashboard (selectUnifiedTasks), so the email and the
 * dashboard can never disagree. Sources the server can read directly are included: maintenance, compliance expiries,
 * escalations, dispersals and evictions, and the weekly housekeeping for every room.
 */
import { selectUnifiedTasks, type TaskInput, type UnifiedTask, type TaskModule } from '../src/utils/operationsTasks.js';
import type { OpsScope } from '../src/utils/operationsSelectors.js';
import { londonNow, addDaysIso } from '../src/utils/operationsRules.js';
import { SITE_REGISTER_BY_KEY, REGISTER_OVERDUE_EVENTS, isRegisterItemOverdue, registerDueDate, registerItemSummary } from '../src/config/siteRegisters.js';

/** The General Managers' operations digest goes out twice a day, London time. */
export const DIGEST_SLOTS = ['09:00', '17:00'] as const;
export type DigestSlot = typeof DIGEST_SLOTS[number];
/** How long after a slot a late tick (or a restart) may still send it; later than this the slot is skipped. */
export const DIGEST_GRACE_MINUTES = 30;
export const DIGEST_EVENT = 'ops.daily_digest';

export interface DigestSource {
  sites: Array<{ id: string; name: string }>;
  maintenance: any[];
  compliance: any[];
  escalations: any[];
  dispersals: any[];
  evictions: any[];
  housekeepingLogs: any[];
  registerRooms: any[];
  /** Rows of the site-register tables that can become overdue (defects, action plans, orders), by table name. */
  registers?: Record<string, any[]>;
}

export interface DigestRow { type: string; task: string; property: string; due: string; status: string }

const siteNameAllowed = (scope: OpsScope, name: string, sites: DigestSource['sites']) => {
  if (scope.allowedSiteIds === 'all') return true;
  const hit = sites.find(x => String(x.name ?? '').trim().toLowerCase() === String(name || '').trim().toLowerCase());
  return !!hit && (scope.allowedSiteIds as Set<string>).has(hit.id);
};
export interface Digest {
  date: string;
  overdue: DigestRow[];
  dueSoon: DigestRow[];
  upcoming: DigestRow[];
  total: number;
}

const MODULES: TaskModule[] = ['Maintenance', 'Compliance', 'Escalations', 'Dispersal', 'Eviction', 'Housekeeping'];

/** Site ids a manager is responsible for, from their property assignments; empty = every property. */
export function scopeFor(assignedPropertyNames: string[], sites: DigestSource['sites']): OpsScope {
  const wanted = new Set(assignedPropertyNames.map(n => String(n ?? '').trim().toLowerCase()).filter(Boolean));
  if (wanted.size === 0) return { allowedSiteIds: 'all', siteId: 'all' };
  const ids = sites.filter(s => wanted.has(String(s.name ?? '').trim().toLowerCase()) || wanted.has(String(s.id ?? '').trim().toLowerCase())).map(s => s.id);
  return { allowedSiteIds: new Set(ids), siteId: 'all' };
}

const row = (t: UnifiedTask): DigestRow => ({
  type: t.module,
  task: t.task,
  property: t.siteName + (t.location ? ` · ${t.location}` : ''),
  due: t.due ? t.due.replace(/ 23:59$/, '') : 'No deadline',
  status: t.bucket === 'overdue' ? `Overdue (${t.remaining})` : t.remaining
});

export function buildDigest(src: DigestSource, scope: OpsScope, now: Date = new Date()): Digest {
  const visible = Object.fromEntries(
    (['Maintenance', 'Compliance', 'Escalations', 'PEEP', 'Absence follow-up', 'Room inspection', 'Room issue', 'Room check', 'Welfare check', 'Dispersal', 'Eviction', 'Finance', 'Transport', 'Housekeeping'] as TaskModule[])
      .map(m => [m, MODULES.includes(m)])
  ) as Record<TaskModule, boolean>;
  const input: TaskInput = {
    sites: src.sites, maintenance: src.maintenance, compliance: src.compliance, escalations: src.escalations,
    properties: [], rooms: [], placements: [], roomIssues: [], peepPlans: [], followUps: [],
    newArrivals: [], dispersals: src.dispersals, evictions: src.evictions,
    roomRows: [], welfareRows: [], bills: [], transport: [],
    housekeepingLogs: src.housekeepingLogs, registerRooms: src.registerRooms,
    visible
  } as TaskInput;
  const { tasks } = selectUnifiedTasks(input, scope, now);
  const overdue = tasks.filter(t => t.bucket === 'overdue').map(row);
  const dueSoon = tasks.filter(t => t.bucket === 'today' || t.bucket === 'tomorrow' || t.bucket === 'week').map(row);
  const upcoming = tasks.filter(t => t.bucket === 'upcoming').map(row);
  // Defects, action plans and orders from the site registers
  const today = londonNow(now).date;
  for (const item of registerOverdueItems(src, today)) {
    if (siteNameAllowed(scope, item.site, src.sites)) overdue.push(item.row);
  }
  return { date: today, overdue, dueSoon, upcoming, total: overdue.length + dueSoon.length + upcoming.length };
}

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const table = (title: string, tone: string, rows: DigestRow[]) => rows.length === 0 ? '' : `
  <h3 style="margin:18px 0 6px;font-size:14px;color:${tone}">${esc(title)} (${rows.length})</h3>
  <table style="border-collapse:collapse;width:100%;font-size:12px">
    <thead><tr style="background:#f3f4f6;text-align:left">
      <th style="padding:6px 8px;border:1px solid #e5e7eb">Type</th><th style="padding:6px 8px;border:1px solid #e5e7eb">What</th>
      <th style="padding:6px 8px;border:1px solid #e5e7eb">Property</th><th style="padding:6px 8px;border:1px solid #e5e7eb">Due</th>
      <th style="padding:6px 8px;border:1px solid #e5e7eb">Status</th>
    </tr></thead>
    <tbody>${rows.map(r => `<tr>
      <td style="padding:6px 8px;border:1px solid #e5e7eb;white-space:nowrap">${esc(r.type)}</td>
      <td style="padding:6px 8px;border:1px solid #e5e7eb">${esc(r.task)}</td>
      <td style="padding:6px 8px;border:1px solid #e5e7eb">${esc(r.property)}</td>
      <td style="padding:6px 8px;border:1px solid #e5e7eb;white-space:nowrap">${esc(r.due)}</td>
      <td style="padding:6px 8px;border:1px solid #e5e7eb;white-space:nowrap">${esc(r.status)}</td>
    </tr>`).join('')}</tbody>
  </table>`;

/** HTML fragment placed inside the notification email. Every value is escaped. */
export function digestHtml(d: Digest, maxRowsPerSection = 60): string {
  const cap = (rows: DigestRow[]) => rows.slice(0, maxRowsPerSection);
  const more = (rows: DigestRow[]) => rows.length > maxRowsPerSection ? `<p style="font-size:12px;color:#6b7280">+${rows.length - maxRowsPerSection} more. Open the Operations Dashboard for the full list.</p>` : '';
  if (d.total === 0) return `<p style="font-size:13px">Nothing is overdue or coming up in the next 30 days. ${esc(d.date)}</p>`;
  return [
    table('Overdue', '#b91c1c', cap(d.overdue)), more(d.overdue),
    table('Due today and this week', '#c2410c', cap(d.dueSoon)), more(d.dueSoon),
    table('Upcoming expiries and deadlines (next 30 days)', '#0369a1', cap(d.upcoming)), more(d.upcoming)
  ].join('');
}

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** The digest slot ('09:00' or '17:00') that is due right now in London time, or null. Due from the slot time until the grace period ends. */
export function activeDigestSlot(now: Date = new Date()): DigestSlot | null {
  const t = toMinutes(londonNow(now).time);
  return DIGEST_SLOTS.find(s => t >= toMinutes(s) && t < toMinutes(s) + DIGEST_GRACE_MINUTES) || null;
}


/** Items from the site registers that are past their due date and not done. */
export function registerOverdueItems(src: DigestSource, today: string): Array<{ kind: string; key: string; recordId: string; site: string; due: string; summary: string; row: DigestRow }> {
  const out: Array<{ kind: string; key: string; recordId: string; site: string; due: string; summary: string; row: DigestRow }> = [];
  for (const [table, rows] of Object.entries(src.registers || {})) {
    const reg = SITE_REGISTER_BY_KEY[table];
    const kind = REGISTER_OVERDUE_EVENTS[table];
    if (!reg || !kind) continue;
    for (const r of rows || []) {
      if (!isRegisterItemOverdue(reg, r, today)) continue;
      const due = registerDueDate(reg, r).slice(0, 10);
      const summary = registerItemSummary(reg, r);
      out.push({
        kind, key: `${table}:${r.id}`, recordId: String(r.id), site: String(r.site || ''), due, summary,
        row: { type: reg.title, task: summary, property: String(r.site || ''), due, status: 'Overdue' }
      });
    }
  }
  return out;
}

export interface OverdueAlert { kind: string; dedupeKey: string; recordId: string; site: string; payload: Record<string, any> }

const ALERT_KIND_BY_MODULE: Partial<Record<TaskModule, string>> = {
  Maintenance: 'maintenance.overdue', Housekeeping: 'housekeeping.weekly_overdue', Escalations: 'escalation.overdue', Compliance: 'compliance.expired'
};

/** Only items that went overdue in the last week raise an alert (older ones stay in the daily digest), so a first run is not a flood. */
export const ALERT_MAX_AGE_DAYS = 7;

/** One alert per newly overdue item, to be sent once (the dedupe key holds the due date). */
export function overdueAlerts(src: DigestSource, now: Date = new Date()): OverdueAlert[] {
  const today = londonNow(now).date;
  const oldest = addDaysIso(today, -ALERT_MAX_AGE_DAYS);
  const out: OverdueAlert[] = [];
  const visible = Object.fromEntries((['Maintenance', 'Compliance', 'Escalations', 'PEEP', 'Absence follow-up', 'Room inspection', 'Room issue', 'Room check', 'Welfare check', 'Dispersal', 'Eviction', 'Finance', 'Transport', 'Housekeeping'] as TaskModule[]).map(m => [m, MODULES.includes(m)])) as Record<TaskModule, boolean>;
  const input = {
    sites: src.sites, maintenance: src.maintenance, compliance: src.compliance, escalations: src.escalations,
    properties: [], rooms: [], placements: [], roomIssues: [], peepPlans: [], followUps: [], newArrivals: [],
    dispersals: src.dispersals, evictions: src.evictions, roomRows: [], welfareRows: [], bills: [], transport: [],
    housekeepingLogs: src.housekeepingLogs, registerRooms: src.registerRooms, visible
  } as TaskInput;
  const { tasks } = selectUnifiedTasks(input, { allowedSiteIds: 'all', siteId: 'all' }, now);
  for (const t of tasks) {
    const kind = ALERT_KIND_BY_MODULE[t.module];
    const due = (t.due || '').slice(0, 10);
    if (t.bucket !== 'overdue' || !kind || !due || due < oldest) continue;
    out.push({
      kind, dedupeKey: `${kind}|${t.key}|${due}`, recordId: t.recordId || t.key, site: t.siteName,
      payload: { site: t.siteName, task: t.task, due: t.due, remaining: t.remaining, module: t.module, location: t.location }
    });
  }
  for (const item of registerOverdueItems(src, today)) {
    if (item.due < oldest) continue;
    out.push({
      kind: item.kind, dedupeKey: `${item.kind}|${item.key}|${item.due}`, recordId: item.recordId, site: item.site,
      payload: { site: item.site, task: item.summary, due: item.due, remaining: 'overdue', module: item.row.type }
    });
  }
  return out;
}
