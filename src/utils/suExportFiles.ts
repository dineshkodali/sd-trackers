/** Turns the export tables into an Excel workbook or a PDF. */
import * as XLSX from 'xlsx';
import { buildXlsxSheet } from './csvExport';
import { exportSectionsToPdf, type PdfTableExportOptions } from './pdfExport';
import type { ExportTable } from './suExport';

export interface ExportHeading {
  name: string;
  reference: string;
  period: string;
  generatedBy: string;
}

const summaryRows = (tables: ExportTable[], heading: ExportHeading): string[][] => [
  ['Service User', heading.name],
  ['Reference', heading.reference],
  ['Period', heading.period],
  ['Exported by', heading.generatedBy],
  ['Exported on', new Date().toLocaleString('en-GB')],
  ...tables.map(t => [t.title, `${t.rows.length} ${t.headers[0] === 'Field' ? 'fields' : 'records'}${t.undated ? ` (${t.undated} without a date left out)` : ''}`]),
];

const fileBase = (heading: ExportHeading) =>
  `${heading.reference || heading.name}`.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'service_user';

/** Excel sheet names: 31 characters, no \ / ? * [ ] :, and no repeats. */
export function sheetName(title: string, used: Set<string>): string {
  const base = title.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet';
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base.slice(0, 28)} ${n}`;
  used.add(name.toLowerCase());
  return name;
}

export function buildSuWorkbook(tables: ExportTable[], heading: ExportHeading): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();
  XLSX.utils.book_append_sheet(wb, buildXlsxSheet(['Item', 'Detail'], summaryRows(tables, heading)), sheetName('Summary', used));
  for (const t of tables) XLSX.utils.book_append_sheet(wb, buildXlsxSheet(t.headers, t.rows), sheetName(t.title, used));
  return wb;
}

export function downloadSuXlsx(tables: ExportTable[], heading: ExportHeading): void {
  XLSX.writeFile(buildSuWorkbook(tables, heading), `${fileBase(heading)}_export.xlsx`);
}

/** The PDF writer only has the basic Latin set: keep accented names readable rather than losing letters. */
export const pdfText = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a3/g, 'GBP ').replace(/\u2022/g, '-');

export function buildSuPdfSections(tables: ExportTable[], heading: ExportHeading): PdfTableExportOptions[] {
  const title = pdfText(`${heading.name} (${heading.reference})`);
  const subtitle = pdfText(`Period: ${heading.period}  |  Exported by ${heading.generatedBy}`);
  const make = (name: string, headers: string[], rows: string[][], asCards = false): PdfTableExportOptions => ({
    title: pdfText(`${name} - ${title}`), subtitle, filename: '', asCards,
    headers: headers.map(pdfText), rows: rows.map(r => r.map(pdfText)),
  });
  const sections = [make('Export summary', ['Item', 'Detail'], summaryRows(tables, heading))];
  for (const t of tables) {
    if (!t.rows.length) continue; // listed on the summary as having no records
    if (t.headers[0] === 'Field') {
      // One card holding every field, so long answers wrap instead of being cut off
      sections.push(make(t.title, t.rows.map(r => r[0]), [t.rows.map(r => r[1])], true));
    } else {
      const long = t.rows.some(r => r.some(cell => cell.length > 30));
      sections.push(make(t.title, t.headers, t.rows, long));
    }
  }
  return sections;
}

export function downloadSuPdf(tables: ExportTable[], heading: ExportHeading): void {
  exportSectionsToPdf(buildSuPdfSections(tables, heading), `${fileBase(heading)}_export.pdf`);
}
