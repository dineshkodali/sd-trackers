/**
 * Individual-record export support.
 *
 * The export dialog lets the user tick specific records ("Individual records"
 * scope). The ticked ids are parked here so each view's existing export-data
 * function can narrow its list without every call signature changing.
 */

let selectedIds: string[] = [];

export function setExportSelectedIds(ids: string[]): void {
  selectedIds = ids;
}

/** Keeps only the records the user ticked in the export dialog. */
export function filterBySelectedExportIds<T>(list: T[]): T[] {
  const wanted = new Set(selectedIds);
  return list.filter(r => wanted.has(String((r as any)?.id)));
}

/** For `scope === 'selected'` returns only the ticked records, otherwise the list unchanged. */
export function pickExportRecords<T>(scope: string | undefined, list: T[]): T[] {
  return scope === 'selected' ? filterBySelectedExportIds(list) : list;
}

const TITLE_KEYS = [
  'name', 'suName', 'serviceUserName', 'residentName', 'resident', 'fullName', 'title',
  'subject', 'agencyName', 'propertyName', 'vendorName', 'merchant', 'item',
];
const DETAIL_KEYS = [
  'siteName', 'hotel', 'site', 'roomNumber', 'room', 'flatNumber', 'portReference', 'portRef',
  'suReference', 'category', 'type', 'status',
];
const DATE_KEYS = [
  'inspectionDate', 'checkDatetime', 'date', 'reviewDate', 'dateReferred', 'billDate',
  'startDate', 'createdAt',
];

function clean(v: unknown): string {
  if (v === null || v === undefined || typeof v === 'object') return '';
  const s = String(v).trim();
  if (!s || /^(https?:|data:)/i.test(s)) return '';
  // ISO timestamps -> readable date
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toLocaleDateString('en-GB');
  }
  return s;
}

/** A short human label for a record, built from whichever common fields it has. */
export function describeRecord(record: any): { title: string; detail: string } {
  const pick = (keys: string[], max: number) =>
    keys.map(k => clean(record?.[k])).filter(Boolean).slice(0, max);
  const titles = pick(TITLE_KEYS, 1);
  const details = pick(DETAIL_KEYS, 3);
  const dates = pick(DATE_KEYS, 1);
  const title = titles[0] || details.shift() || 'Record';
  return { title, detail: [...details, ...dates].join(' • ') };
}
