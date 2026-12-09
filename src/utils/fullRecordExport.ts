import type { ExportColumnOption } from '../components/common/ExportModal';

/**
 * Full-record export support.
 *
 * Export dialogs historically offered only the handful of columns shown in the
 * table. These helpers append every other field a reader needs from the record
 * (including the form answers kept under `data` and the names of attached files)
 * so an export contains the complete record.
 *
 * Not exported: ids, audit stamps (created/updated/logged by/at), storage paths,
 * links / URLs and embedded file payloads, and credentials.
 */

const FULL_PREFIX = 'full:';
const ATTACHMENTS_PATH = '__attachments';

const INTERNAL_KEYS = new Set(['id', 'sortOrder', 'attachments', 'version']);

// Housekeeping / plumbing fields that mean nothing in a report.
const META_KEY_RE = new RegExp(
  [
    'Ids?$', // raisedById, siteId, reportingPersonId ...
    '^(uuid|guid)$',
    '(url|uri|link|links|href|path|storage|bucket|mime|mimetype|checksum|etag|filesize|extension)$',
    '^(created|updated|modified|deleted|synced|logged|lastupdated|lastmodified|uploaded)(at|by|byname|date|on)?$',
    '^(createdby|updatedby|loggedby|lastupdatedby|modifiedby|deletedby|uploadedby)\\w*$',
    '^(isdeleted|syncstatus|rowversion)$',
  ].join('|'),
  'i'
);

// Never export credentials / secrets even though they may sit on a record
const SENSITIVE_KEY_RE = /pass(word|code)|pwd|\bpin\b|secret|token|hash|salt|api.?key|^otp$/i;

// Links and embedded files are never shown in an export
const LINK_VALUE_RE = /^(https?:|data:|blob:|file:|\/\/)/i;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

function isMetaKey(key: string): boolean {
  return INTERNAL_KEYS.has(key) || META_KEY_RE.test(key) || SENSITIVE_KEY_RE.test(key);
}

function humanize(key: string): string {
  const spaced = key
    .replace(/[_.]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function formatObject(obj: Record<string, unknown>): string {
  return Object.entries(obj)
    .filter(([k, v]) => !isMetaKey(k) && v !== null && v !== undefined && v !== '' && typeof v !== 'function')
    .map(([k, v]) => {
      const text = formatValue(v);
      return text ? `${humanize(k)}: ${text}` : '';
    })
    .filter(Boolean)
    .join(', ');
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (LINK_VALUE_RE.test(value.trim())) return '';
    if (ISO_DATE_RE.test(value)) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        return value.length > 10 ? d.toLocaleString('en-GB') : d.toLocaleDateString('en-GB');
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .map(v => (v !== null && typeof v === 'object' ? formatObject(v as Record<string, unknown>) : formatValue(v)))
      .filter(Boolean)
      .join('; ');
  }
  if (typeof value === 'object') return formatObject(value as Record<string, unknown>);
  return String(value);
}

/** Names of the files attached to a record (names only, never links). */
function attachmentNames(record: any): string {
  let list: any = record?.attachments;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      list = null;
    }
  }
  if (!Array.isArray(list)) return '';
  return list
    .map(a => (a && typeof a === 'object' ? a.name || a.fileName || a.originalName || a.title || '' : ''))
    .filter(Boolean)
    .join('; ');
}

/** Resolve a dotted path like `data.checkPeriod` on a record. */
function getByPath(record: any, path: string): unknown {
  return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), record);
}

/** Collect the leaf paths available across all records (top level + one level of `data`). */
function collectPaths(records: any[], skip: Set<string>): string[] {
  const paths: string[] = [];
  const seen = new Set<string>();
  const add = (p: string) => {
    if (!seen.has(p)) {
      seen.add(p);
      paths.push(p);
    }
  };
  const isUsable = (v: unknown) =>
    typeof v !== 'function' && !(typeof v === 'string' && LINK_VALUE_RE.test(v.trim()));

  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    if (!seen.has(ATTACHMENTS_PATH) && attachmentNames(rec)) add(ATTACHMENTS_PATH);
    for (const key of Object.keys(rec)) {
      if (isMetaKey(key) || skip.has(key)) continue;
      const val = rec[key];
      if (!isUsable(val)) continue;
      if (key === 'data' && val && typeof val === 'object' && !Array.isArray(val)) {
        for (const dk of Object.keys(val)) {
          if (isMetaKey(dk) || skip.has(`data.${dk}`) || !isUsable(val[dk])) continue;
          add(`data.${dk}`);
        }
      } else {
        add(key);
      }
    }
  }
  return paths;
}

/**
 * Returns `baseColumns` followed by a column for every other field present on
 * `records`. Fields already covered by a base column are not repeated.
 * Extra columns are selected by default so exports contain the full record.
 */
export function buildFullExportColumns(
  records: any[],
  baseColumns: ExportColumnOption[],
  options: { skipKeys?: string[]; defaultSelected?: boolean } = {}
): ExportColumnOption[] {
  // Views call this during render; reuse the result while the inputs are unchanged
  const cacheKey = `${(options.skipKeys || []).join(',')}|${options.defaultSelected ?? ''}`;
  const cached = columnCache.get(records);
  if (cached && cached.base === baseColumns && cached.key === cacheKey) return cached.result;
  const result = computeFullExportColumns(records, baseColumns, options);
  if (records && typeof records === 'object') columnCache.set(records, { base: baseColumns, key: cacheKey, result });
  return result;
}

const columnCache = new WeakMap<object, { base: ExportColumnOption[]; key: string; result: ExportColumnOption[] }>();

function computeFullExportColumns(
  records: any[],
  baseColumns: ExportColumnOption[],
  options: { skipKeys?: string[]; defaultSelected?: boolean }
): ExportColumnOption[] {
  const skip = new Set(options.skipKeys || []);
  const baseIds = new Set(baseColumns.map(c => c.id));
  // Labels compared ignoring case/spacing so "Storage Path" / "Storage path" never appear twice
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const usedLabels = new Set(baseColumns.map(c => norm(c.label)));
  const extras: ExportColumnOption[] = [];

  for (const path of collectPaths(records, skip)) {
    if (baseIds.has(path)) continue;
    const label =
      path === ATTACHMENTS_PATH ? 'Attachments' : humanize(path.startsWith('data.') ? path.slice(5) : path);
    if (usedLabels.has(norm(label))) continue;
    usedLabels.add(norm(label));
    extras.push({
      id: FULL_PREFIX + path,
      label,
      defaultSelected: options.defaultSelected ?? true,
    });
  }
  return [...baseColumns, ...extras];
}

/**
 * For views that map column ids to `{ label, getValue }`: adds an entry for every
 * full-record column in `columns` that the map does not already define.
 */
export function extendColMapWithFullColumns<T extends Record<string, { label: string; getValue: (r: any) => any }>>(
  colMap: T,
  columns: ExportColumnOption[]
): Record<string, { label: string; getValue: (r: any) => any }> {
  const out: Record<string, { label: string; getValue: (r: any) => any }> = { ...colMap };
  for (const col of columns) {
    if (!out[col.id] && col.id.startsWith(FULL_PREFIX)) {
      out[col.id] = { label: col.label, getValue: (r: any) => resolveExportValue(r, col.id) ?? '' };
    }
  }
  return out;
}

/** Cell text for any export column: full-record columns first, else the plain top-level field. */
export function exportCellValue(record: any, colId: string): string {
  const full = resolveExportValue(record, colId);
  if (full !== undefined) return full;
  return formatValue(record?.[colId]);
}

/** Value for a full-record column, or `undefined` if `colId` is not one. */
export function resolveExportValue(record: any, colId: string): string | undefined {
  if (!colId.startsWith(FULL_PREFIX)) return undefined;
  const path = colId.slice(FULL_PREFIX.length);
  if (path === ATTACHMENTS_PATH) return attachmentNames(record);
  return formatValue(getByPath(record, path));
}
