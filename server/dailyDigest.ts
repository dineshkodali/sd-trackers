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
import { londonNow } from '../src/utils/operationsRules.js';

export const DIGEST_HOUR = '09:00';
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
}

export interface DigestRow { type: string; task: string; property: string; due: string; status: string }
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
  const wanted = new Set(assignedPropertyNames.map(n => n.trim().toLowerCase()).filter(Boolean));
  if (wanted.size === 0) return { allowedSiteIds: 'all', siteId: 'all' };
  const ids = sites.filter(s => wanted.has(s.name.trim().toLowerCase()) || wanted.has(s.id.trim().toLowerCase())).map(s => s.id);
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
  const overdue = tasks.filter(t => t.bucket === 'overdue');
  const dueSoon = tasks.filter(t => t.bucket === 'today' || t.bucket === 'tomorrow' || t.bucket === 'week');
  const upcoming = tasks.filter(t => t.bucket === 'upcoming');
  return { date: londonNow(now).date, overdue: overdue.map(row), dueSoon: dueSoon.map(row), upcoming: upcoming.map(row), total: overdue.length + dueSoon.length + upcoming.length };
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

/** True from 09:00 London time. */
export const isDigestTime = (now: Date = new Date()) => londonNow(now).time >= DIGEST_HOUR;
