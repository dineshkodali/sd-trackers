import type { ExportColumnOption } from '../components/common/ExportModal';

/**
 * Full-record export support.
 *
 * Export dialogs historically offered only the handful of columns shown in the
 * table. These helpers append every other field saved on the records (including
 * the form answers kept under `data`) so an export contains the complete record.
 *
 * Usage in a view:
 *   const exportColumns = useMemo(() => buildFullExportColumns(records, baseColumns), [records]);
 *   ...
 *   cols.map(c => resolveExportValue(r, c.id) ?? myCustomHandling(r, c.id))
 */

const FULL_PREFIX = 'full:';

// Internal plumbing that is meaningless in a report
const INTERNAL_KEYS = new Set([
  'id', 'siteId', 'suId', 'propertyId', 'roomId', 'serviceUserId', 'officerId',
  'createdBy', 'lastUpdatedBy', 'roomCheckId', 'sortOrder', 'attachments',
]);

// Never export credentials / secrets even though they may sit on a record
const SENSITIVE_KEY_RE = /pass(word|code)|pwd|\bpin\b|secret|token|hash|salt|api.?key|^otp$/i;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

function humanize(key: string): string {
  const spaced = key
    .replace(/[_.]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (ISO_DATE_RE.test(value)) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        return value.length > 10 ? d.toLocaleString('en-GB') : d.toLocaleDateString('en-GB');
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    return value
      .map(v => (v !== null && typeof v === 'object' ? JSON.stringify(v) : formatValue(v)))
      .join('; ');
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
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
  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    for (const key of Object.keys(rec)) {
      if (INTERNAL_KEYS.has(key) || skip.has(key) || SENSITIVE_KEY_RE.test(key)) continue;
      const val = rec[key];
      // Embedded file payloads (base64 data URLs) are not report data
      if (typeof val === 'string' && val.startsWith('data:')) continue;
      if (key === 'data' && val && typeof val === 'object' && !Array.isArray(val)) {
        for (const dk of Object.keys(val)) {
          if (INTERNAL_KEYS.has(dk) || skip.has(`data.${dk}`) || SENSITIVE_KEY_RE.test(dk)) continue;
          if (typeof val[dk] === 'string' && val[dk].startsWith('data:')) continue;
          add(`data.${dk}`);
        }
      } else if (typeof val === 'function') {
        continue;
      } else {
        add(key);
      }
    }
  }
  return paths;
}

/**
 * Returns `baseColumns` followed by a column for every other field present on
 * `records`. Fields already covered by a base column id are not repeated.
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
  const baseLabels = new Set(baseColumns.map(c => c.label.toLowerCase()));
  const extras: ExportColumnOption[] = [];

  for (const path of collectPaths(records, skip)) {
    if (baseIds.has(path)) continue;
    const label = humanize(path.startsWith('data.') ? path.slice(5) : path);
    if (baseLabels.has(label.toLowerCase())) continue;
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
  const v = record?.[colId];
  return v === null || v === undefined ? '' : String(v);
}

/** Value for a full-record column, or `undefined` if `colId` is not one. */
export function resolveExportValue(record: any, colId: string): string | undefined {
  if (!colId.startsWith(FULL_PREFIX)) return undefined;
  return formatValue(getByPath(record, colId.slice(FULL_PREFIX.length)));
}
