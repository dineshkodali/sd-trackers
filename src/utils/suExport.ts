/** What a Service User export contains: sections, date range and chosen fields turned into plain tables. Pure. */
import { buildFullExportColumns, exportCellValue } from './fullRecordExport';

export type ExportSection =
  | { id: string; title: string; kind: 'records'; records: any[]; dateKey: string }
  /** Profile details: label and value pairs, not tied to a date. */
  | { id: string; title: string; kind: 'fields'; items: { label: string; value: string }[] };

export interface DateRange { from?: string; to?: string }

export interface ExportChoice {
  /** Left out = every section. */
  sectionIds?: string[];
  /** Per section, the column ids to keep. A section not listed keeps everything. */
  fields?: Record<string, string[]>;
  range?: DateRange;
}

export interface ExportTable {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
  /** Records left out of a date range because they carry no date. */
  undated: number;
}

export function isoDay(value: unknown): string {
  const text = String(value ?? '').trim();
  const iso = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const uk = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return uk ? `${uk[3]}-${uk[2].padStart(2, '0')}-${uk[1].padStart(2, '0')}` : '';
}

/** The fields that can be chosen for a section, date first. */
export function sectionColumns(section: ExportSection): { id: string; label: string }[] {
  if (section.kind === 'fields') return section.items.map(i => ({ id: i.label, label: i.label }));
  const columns = buildFullExportColumns(section.records, []);
  const isDate = (id: string) => (id === `full:${section.dateKey}` ? 0 : 1);
  return [...columns].sort((a, b) => isDate(a.id) - isDate(b.id)).map(({ id, label }) => ({ id, label }));
}

export function inRange(record: any, dateKey: string, range: DateRange): boolean {
  const day = isoDay(record?.[dateKey]);
  return !!day && (!range.from || day >= range.from) && (!range.to || day <= range.to);
}

export function buildExportTables(sections: ExportSection[], choice: ExportChoice): ExportTable[] {
  const range = choice.range && (choice.range.from || choice.range.to) ? choice.range : null;
  return sections
    .filter(s => !choice.sectionIds || choice.sectionIds.includes(s.id))
    .map(section => {
      const keep = choice.fields?.[section.id];
      const columns = sectionColumns(section).filter(c => !keep || keep.includes(c.id));
      if (section.kind === 'fields') {
        const wanted = new Set(columns.map(c => c.id));
        return {
          id: section.id, title: section.title, headers: ['Field', 'Value'], undated: 0,
          rows: section.items.filter(i => wanted.has(i.label)).map(i => [i.label, i.value]),
        };
      }
      // A section with no date field (household, family) cannot be date filtered, so it is kept whole
      const byDate = range && section.dateKey ? range : null;
      const records = byDate ? section.records.filter(r => inRange(r, section.dateKey, byDate)) : section.records;
      return {
        id: section.id,
        title: section.title,
        headers: columns.map(c => c.label),
        rows: records.map(r => columns.map(c => exportCellValue(r, c.id))),
        undated: byDate ? section.records.filter(r => !isoDay(r?.[section.dateKey])).length : 0,
      };
    });
}
