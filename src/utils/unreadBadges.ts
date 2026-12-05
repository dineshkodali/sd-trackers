/**
 * Read / unread logic for the menu badges.
 *
 * A menu badge no longer shows how many records a page holds. It shows how many records were added or changed since
 * this person last opened that page, and it clears when they open it. Pure functions only, so the rules are testable;
 * storage lives in src/hooks/useUnreadBadges.ts.
 */

export type SeenMap = Record<string, string>;

/** Fields that say when a record was last added or changed, newest meaning first. */
const CHANGE_TIME_FIELDS = ['updatedAt', 'modifiedAt', 'lastUpdated', 'updated_at', 'createdAt', 'created_at', 'dateCreated'] as const;

/** Fields that say who made the last change; a person's own changes never count as unread for them. */
const CHANGED_BY_FIELDS = ['updatedBy', 'updatedByName', 'modifiedBy', 'createdBy', 'createdByName', 'reportedBy', 'uploadedBy'] as const;

/** When a record was last added or changed, in ms, or null when it carries no usable timestamp. */
export function recordChangeTime(record: any): number | null {
  if (!record || typeof record !== 'object') return null;
  let newest: number | null = null;
  for (const field of CHANGE_TIME_FIELDS) {
    const value = record[field];
    if (typeof value !== 'string' || !value) continue;
    const ms = Date.parse(value);
    if (!Number.isNaN(ms) && (newest === null || ms > newest)) newest = ms;
  }
  return newest;
}

/** True when the last change on this record was made by the signed-in person (matched on name, email or id). */
export function changedByMe(record: any, me: Array<string | undefined | null>): boolean {
  const mine = new Set(me.map(v => String(v || '').trim().toLowerCase()).filter(Boolean));
  if (mine.size === 0 || !record) return false;
  for (const field of CHANGED_BY_FIELDS) {
    const value = String(record[field] || '').trim().toLowerCase();
    if (value) return mine.has(value);
  }
  return false;
}

export function isUnread(record: any, lastSeenMs: number, me: Array<string | undefined | null> = []): boolean {
  const changed = recordChangeTime(record);
  if (changed === null || changed <= lastSeenMs) return false;
  return !changedByMe(record, me);
}

export function countUnread(records: any[] | undefined | null, lastSeenMs: number, me: Array<string | undefined | null> = []): number {
  if (!records || records.length === 0) return 0;
  let n = 0;
  for (const r of records) if (isUnread(r, lastSeenMs, me)) n++;
  return n;
}

/**
 * When this person last opened a page. A page they have never opened counts from the moment they first used the menu,
 * so the records that already exist do not all show up as new the first time.
 */
export function lastSeenFor(seen: SeenMap, page: string): number {
  const ms = Date.parse(seen[page] || seen.__since || '');
  return Number.isNaN(ms) ? Date.now() : ms;
}
