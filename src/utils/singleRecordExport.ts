import { buildFullExportColumns, exportCellValue } from './fullRecordExport';
import { exportTableToXlsx } from './csvExport';
import type { ExportColumnOption } from '../components/common/ExportModal';

/**
 * Individual record report: one record as a two-column Excel sheet (Field | Value) with every saved field,
 * form answer and attachment name. Used by the "Export record" row action on every page.
 */
export interface SingleRecordSheet {
  headers: string[];
  rows: string[][];
}

/** Fields that identify the record come first, in this order, when the record has them. */
const LEAD_KEYS = ['portRef', 'externalReference', 'suReference', 'reference', 'referenceNumber', 'refNo', 'name', 'title', 'suName', 'residentName', 'fullName', 'site', 'hotel', 'property', 'date'];

export function buildSingleRecordSheet(record: Record<string, any>, baseColumns: ExportColumnOption[] = []): SingleRecordSheet {
  const columns = buildFullExportColumns([record], baseColumns, { defaultSelected: true });
  const lead = (c: ExportColumnOption) => {
    const id = c.id.replace(/^full:/, '');
    const i = LEAD_KEYS.indexOf(id);
    return i === -1 ? LEAD_KEYS.length : i;
  };
  const ordered = baseColumns.length ? columns : [...columns].sort((a, b) => lead(a) - lead(b));
  const rows: string[][] = [];
  for (const col of ordered) {
    const value = exportCellValue(record, col.id);
    if (value === '' || value === undefined || value === null) continue;
    rows.push([col.label, String(value)]);
  }
  return { headers: ['Field', 'Value'], rows };
}

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'record';

export function exportSingleRecord(
  record: Record<string, any>,
  moduleName: string,
  options: { baseColumns?: ExportColumnOption[]; label?: string } = {}
): void {
  const sheet = buildSingleRecordSheet(record, options.baseColumns);
  const ref = options.label || record.portRef || record.externalReference || record.reference || record.name || record.title || record.id || 'record';
  exportTableToXlsx({
    filename: `${slug(moduleName)}_${slug(String(ref))}`,
    sheetName: moduleName,
    headers: sheet.headers,
    rows: sheet.rows,
  });
}
