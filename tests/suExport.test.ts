import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExportTables, sectionColumns, isoDay, type ExportSection } from '../src/utils/suExport';
import { buildSuWorkbook, buildSuPdfSections } from '../src/utils/suExportFiles';

const welfare: ExportSection = {
  id: 'welfare', title: 'Welfare Checks', kind: 'records', dateKey: 'checkDatetime',
  records: [
    { id: '1', suId: 's', checkDatetime: '2026-03-10T09:00:00Z', officerName: 'Sam', status: 'Completed' },
    { id: '2', checkDatetime: '2026-01-05', officerName: 'Ali', status: 'Missed' },
    { id: '3', checkDatetime: '', officerName: 'Jo', status: 'Completed' },
  ],
};
const profile: ExportSection = {
  id: 'profile', title: 'Personal & Contact', kind: 'fields',
  items: [{ label: 'Name', value: 'Zoë Brûlé' }, { label: 'Mobile', value: '07000 000000' }, { label: 'Email', value: '—' }],
};

test('days are read from ISO and UK dates', () => {
  assert.equal(isoDay('2026-03-10T23:59:00Z'), '2026-03-10');
  assert.equal(isoDay('05/01/2026'), '2026-01-05');
  assert.equal(isoDay('soon'), '');
});

test('all records: every row, with internal ids left out', () => {
  const [t] = buildExportTables([welfare], {});
  assert.equal(t.rows.length, 3);
  assert.ok(!t.headers.some(h => /^id$/i.test(h) || /su id/i.test(h)));
  assert.equal(t.headers[0], 'Check Datetime');
});

test('a date range is inclusive and reports the undated rows it leaves out', () => {
  const [t] = buildExportTables([welfare], { range: { from: '2026-03-10', to: '2026-03-10' } });
  assert.equal(t.rows.length, 1);
  assert.equal(t.undated, 1);
});

test('profile details are never filtered by date', () => {
  const [t] = buildExportTables([profile], { range: { from: '2030-01-01' } });
  assert.deepEqual(t.headers, ['Field', 'Value']);
  assert.equal(t.rows.length, 3);
});

test('sections with no date field are kept whole in a date range', () => {
  const household: ExportSection = {
    id: 'household', title: 'Household', kind: 'records', dateKey: '',
    records: [{ name: 'A' }, { name: 'B' }],
  };
  const [t] = buildExportTables([household], { range: { from: '2030-01-01' } });
  assert.equal(t.rows.length, 2);
  assert.equal(t.undated, 0);
});

test('only chosen sections and fields are exported', () => {
  const officer = sectionColumns(welfare).find(c => c.label === 'Officer Name')!;
  const tables = buildExportTables([welfare, profile], { sectionIds: ['welfare'], fields: { welfare: [officer.id] } });
  assert.equal(tables.length, 1);
  assert.deepEqual(tables[0].headers, ['Officer Name']);
  assert.deepEqual(tables[0].rows[0], ['Sam']);

  const [p] = buildExportTables([profile], { fields: { profile: ['Mobile'] } });
  assert.deepEqual(p.rows, [['Mobile', '07000 000000']]);
});

test('the workbook has a summary sheet and one sheet per section; the PDF keeps accented names readable', () => {
  const heading = { name: 'Zoë Brûlé', reference: 'SU-1', period: 'All records', generatedBy: 'Staff' };
  const tables = buildExportTables([welfare, profile], {});
  const wb = buildSuWorkbook(tables, heading);
  assert.deepEqual(wb.SheetNames, ['Summary', 'Welfare Checks', 'Personal & Contact']);
  const pdf = buildSuPdfSections(tables, heading);
  assert.equal(pdf.length, 3);
  assert.ok(pdf[0].title.includes('Zoe Brule'));
  assert.equal(pdf[2].asCards, true);
  assert.deepEqual(pdf[2].headers, ['Name', 'Mobile', 'Email']);
});
