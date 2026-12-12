/**
 * Finding the records that belong to one Service User, whichever page they come from.
 *
 * Pages link a record to a resident in different ways: by the resident's id (attendance, PEEP), by Port reference
 * (referrals, welfare checks, escalations...) or only by typed name. A record belongs to a resident when ANY of those
 * agree, so an individual report is complete even for older records that carry only a name.
 */

export interface SuLike {
  id: string;
  firstName?: string;
  lastName?: string;
  suReference?: string;
  externalReference?: string;
  caseReference?: string;
}

const ID_KEYS = ['suId', 'serviceUserId', 'residentId'];
const ID_LIST_KEYS = ['suIds'];
const REF_KEYS = ['portRef', 'portReference', 'suPortReference', 'suPortNassRef', 'portNumber', 'nassRef', 'externalReference', 'suReference', 'caseReference', 'portNassRef'];
const REF_LIST_KEYS = ['portRefs'];
const NAME_KEYS = ['suName', 'serviceUserName', 'residentName', 'guestName', 'visitingSuName', 'visitingPersonName'];
const NAME_LIST_KEYS = ['suNames'];

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

export interface SuLinks { ids: string[]; refs: string[]; names: string[] }

const collect = (source: any, keys: string[], listKeys: string[], into: string[]) => {
  if (!source || typeof source !== 'object') return;
  for (const k of keys) { const v = norm(source[k]); if (v) into.push(v); }
  for (const k of listKeys) {
    const list = source[k];
    if (Array.isArray(list)) for (const x of list) { const v = norm(x); if (v) into.push(v); }
    else if (typeof list === 'string') for (const x of list.split(/[,;]/)) { const v = norm(x); if (v) into.push(v); }
  }
};

/** Every resident identifier a record carries (top level, and inside `data`). */
export function recordSuLinks(record: any): SuLinks {
  const ids: string[] = [], refs: string[] = [], names: string[] = [];
  for (const src of [record, record?.data]) {
    collect(src, ID_KEYS, ID_LIST_KEYS, ids);
    collect(src, REF_KEYS, REF_LIST_KEYS, refs);
    collect(src, NAME_KEYS, NAME_LIST_KEYS, names);
  }
  return { ids, refs, names };
}

export const hasSuLink = (record: any): boolean => {
  const l = recordSuLinks(record);
  return l.ids.length + l.refs.length + l.names.length > 0;
};

/** True when the page's records are linked to residents at all (used to decide whether to offer an individual report). */
export const recordsHaveSuLink = (records: any[] | undefined, sample = 60): boolean =>
  Array.isArray(records) && records.slice(0, sample).some(hasSuLink);

export const suFullName = (su: SuLike) => norm(`${su.firstName || ''} ${su.lastName || ''}`);

export interface SuRecordIndex {
  byId: Map<string, any[]>;
  byRef: Map<string, any[]>;
  byName: Map<string, any[]>;
}

const push = (m: Map<string, any[]>, key: string, rec: any) => {
  const list = m.get(key);
  if (list) { if (list[list.length - 1] !== rec) list.push(rec); } else m.set(key, [rec]);
};

export function buildSuRecordIndex(records: any[]): SuRecordIndex {
  const idx: SuRecordIndex = { byId: new Map(), byRef: new Map(), byName: new Map() };
  for (const r of records || []) {
    const l = recordSuLinks(r);
    l.ids.forEach(k => push(idx.byId, k, r));
    l.refs.forEach(k => push(idx.byRef, k, r));
    l.names.forEach(k => push(idx.byName, k, r));
  }
  return idx;
}

/** The records for one resident: matched by id, Port reference or name, each record once. */
export function recordsForSu(index: SuRecordIndex, su: SuLike): any[] {
  const found = new Set<any>();
  const add = (list?: any[]) => list?.forEach(r => found.add(r));
  add(index.byId.get(norm(su.id)));
  for (const ref of [su.externalReference, su.suReference, su.caseReference]) { const k = norm(ref); if (k) add(index.byRef.get(k)); }
  const name = suFullName(su);
  if (name) add(index.byName.get(name));
  return Array.from(found);
}

const DATE_KEYS = [
  'attendanceDate', 'date', 'incidentDate', 'dateOfIncident', 'appointmentDate', 'checkDate', 'checkedAt', 'dateReferred', 'referralDate',
  'reportedDate', 'dateReported', 'dateRaised', 'visitDate', 'planDate', 'receivedDate', 'requestDate', 'createdAt'
];

/** The date a record is filed under (for the date range), as YYYY-MM-DD, or '' when it has none. */
export function recordDateOf(record: any, preferredKey?: string): string {
  const keys = preferredKey ? [preferredKey, ...DATE_KEYS] : DATE_KEYS;
  for (const src of [record, record?.data]) {
    if (!src) continue;
    for (const k of keys) {
      const v = src[k];
      if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    }
  }
  return '';
}

export function filterByDateRange(records: any[], from: string, to: string, preferredKey?: string): any[] {
  if (!from && !to) return records;
  return records.filter(r => {
    const d = recordDateOf(r, preferredKey);
    if (!d) return false;
    return (!from || d >= from) && (!to || d <= to);
  });
}

/** Free-text fields in which a meeting, audit or action plan can name a resident. */
const MENTION_KEYS = ['attendees', 'minutes', 'notes', 'decisions', 'actionsAgreed', 'reason', 'issue', 'actionRequired', 'meetingTitle'];

/**
 * Records that concern one resident: linked by id, Port reference or name, or (for meetings and the like) naming the
 * resident in their notes. A single first name is too common to count as a mention, so the full name is needed.
 */
export function recordsConcerningSu(records: any[], su: SuLike): any[] {
  const linked = new Set(recordsForSu(buildSuRecordIndex(records), su));
  const full = suFullName(su);
  const mentioned = full.includes(' ')
    ? (records || []).filter(r => MENTION_KEYS.some(k => norm(r?.[k]).includes(full)))
    : [];
  mentioned.forEach(r => linked.add(r));
  return (records || []).filter(r => linked.has(r));
}
