import * as XLSX from 'xlsx';

/**
 * Table export. Every export in the app downloads an Excel workbook (.xlsx), never CSV.
 * The function keeps its historical name (`exportTableToCsv`) so older call sites keep working;
 * new code should call `exportTableToXlsx`.
 */
export interface CsvExportOptions {
  filename: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
  /** Worksheet tab name (max 31 characters, no \ / ? * [ ] :). */
  sheetName?: string;
}

export type XlsxExportOptions = CsvExportOptions;

/** File name with any .csv / .xls extension replaced by .xlsx. */
export function toXlsxFilename(filename: string): string {
  const base = (filename || 'export').replace(/\.(csv|xls|xlsx)$/i, '');
  return `${base}.xlsx`;
}

const safeSheetName = (name?: string) => (name || 'Export').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Export';

/** Builds the worksheet: header row + text cells (so NHS numbers, phone numbers and refs keep leading zeros). */
export function buildXlsxSheet(headers: string[], rows: XlsxExportOptions['rows']): XLSX.WorkSheet {
  const text = (v: string | number | boolean | null | undefined) => (v === null || v === undefined ? '' : String(v));
  const aoa = [headers.map(text), ...rows.map(r => r.map(text))];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const widths = headers.map((_, col) => {
    const longest = aoa.reduce((max, row) => {
      const longestLine = (row[col] || '').split(/\r?\n/).reduce((m, l) => Math.max(m, l.length), 0);
      return Math.max(max, longestLine);
    }, 0);
    return { wch: Math.min(60, Math.max(10, longest + 2)) };
  });
  ws['!cols'] = widths;
  if (aoa.length > 1) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: aoa.length - 1, c: Math.max(0, headers.length - 1) } }) };
  return ws;
}

export function exportTableToXlsx(options: XlsxExportOptions): void {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildXlsxSheet(options.headers, options.rows), safeSheetName(options.sheetName));
  XLSX.writeFile(wb, toXlsxFilename(options.filename));
}

/** @deprecated Name kept for existing call sites. Downloads .xlsx, not CSV. */
export const exportTableToCsv = exportTableToXlsx;
