/**
 * Weekly housekeeping - pure rules (no React, no I/O).
 *
 * Housekeeping is done ONCE A WEEK per property (week = Monday to Sunday) and must cover EVERY room of the property.
 * A week is:
 *   complete     every room has been logged in the week's housekeeping log
 *   in-progress  the week is still running and rooms are outstanding
 *   overdue      the week has ended (or it is a past week) and a log is missing or rooms are outstanding
 * Rooms still to do are the "follow-up" list shown for that property.
 */

export interface HkRoomLike { roomNo?: string | null }
export interface HkLogLike { id?: string; site?: string | null; date?: string | null; roomLogs?: HkRoomLike[] | null }
export interface HkRegisterRoomLike { hotel?: string | null; roomNo?: string | null }

export type HkWeekStatus = 'complete' | 'in-progress' | 'overdue';

export interface HkWeekRow {
  site: string;
  weekStart: string;
  weekEnd: string;
  totalRooms: number;
  checkedRooms: number;
  missingRooms: string[];
  /** the single log for this property and week, when one exists */
  log: HkLogLike | null;
  status: HkWeekStatus;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fromIso = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
};

/** Monday of the week containing `iso` (YYYY-MM-DD). */
export function weekStartOf(iso: string): string {
  const d = fromIso(iso);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return toIso(d);
}

export function weekEndOf(weekStart: string): string {
  const d = fromIso(weekStart);
  d.setUTCDate(d.getUTCDate() + 6);
  return toIso(d);
}

export function addWeeks(weekStart: string, n: number): string {
  const d = fromIso(weekStart);
  d.setUTCDate(d.getUTCDate() + 7 * n);
  return toIso(d);
}

const normRoom = (r?: string | null) => String(r ?? '').trim().toLowerCase();
const normSite = (s?: string | null) => String(s ?? '').trim().toLowerCase();

/** Room numbers of a property from the room register, de-duplicated, in a natural order. */
export function propertyRoomNumbers(site: string, rooms: HkRegisterRoomLike[]): string[] {
  const seen = new Map<string, string>();
  for (const r of rooms) {
    if (normSite(r.hotel) !== normSite(site)) continue;
    const key = normRoom(r.roomNo);
    if (key && !seen.has(key)) seen.set(key, String(r.roomNo).trim());
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function logsForWeek(site: string, weekStart: string, logs: HkLogLike[]): HkLogLike[] {
  const end = weekEndOf(weekStart);
  return logs.filter(l => normSite(l.site) === normSite(site) && !!l.date && l.date.slice(0, 10) >= weekStart && l.date.slice(0, 10) <= end);
}

export function weekRow(site: string, weekStart: string, logs: HkLogLike[], rooms: HkRegisterRoomLike[], today: string): HkWeekRow {
  const weekEnd = weekEndOf(weekStart);
  const all = propertyRoomNumbers(site, rooms);
  const inWeek = logsForWeek(site, weekStart, logs);
  const done = new Set<string>();
  for (const l of inWeek) for (const r of l.roomLogs || []) { const k = normRoom(r.roomNo); if (k) done.add(k); }
  const missing = all.filter(r => !done.has(normRoom(r)));
  const complete = inWeek.length > 0 && missing.length === 0;
  const status: HkWeekStatus = complete ? 'complete' : today > weekEnd ? 'overdue' : 'in-progress';
  return {
    site, weekStart, weekEnd,
    totalRooms: all.length,
    checkedRooms: all.length - missing.length,
    missingRooms: missing,
    log: inWeek[0] || null,
    status,
  };
}

/** One row per property for the given week. */
export function weeklyBoard(sites: string[], weekStart: string, logs: HkLogLike[], rooms: HkRegisterRoomLike[], today: string): HkWeekRow[] {
  return sites.map(s => weekRow(s, weekStart, logs, rooms, today));
}

/**
 * Properties that still owe housekeeping: this week's incomplete rows plus the previous
 * `lookbackWeeks` weeks that ended without being completed (those are overdue).
 */
export function outstandingWeeks(sites: string[], logs: HkLogLike[], rooms: HkRegisterRoomLike[], today: string, lookbackWeeks = 1): HkWeekRow[] {
  const current = weekStartOf(today);
  const out: HkWeekRow[] = [];
  for (let i = lookbackWeeks; i >= 0; i--) {
    for (const row of weeklyBoard(sites, addWeeks(current, -i), logs, rooms, today)) {
      if (row.totalRooms === 0) continue; // no rooms registered: nothing to check
      if (row.status !== 'complete') out.push(row);
    }
  }
  return out;
}
