import { describe, it, expect } from 'vitest';
import { buildFullExportColumns, exportCellValue } from '../../src/utils/fullRecordExport';

const records = [
  {
    id: 'r1', siteName: 'Hotel A', riskLevel: 'High', raisedById: 'u1', reportingPersonId: 'u2',
    fileUrl: 'https://x/y.pdf', storagePath: 'a/b', 'storage_path': 'a/b', filePath: 'p', attachmentUrl: 'data:application/pdf;base64,AAA',
    createdAt: '2026-12-04T10:00:00Z', updatedAt: '2026-12-05T10:00:00Z', loggedBy: 'x',
    notes: 'Needs follow up', password: 'secret',
    attachments: [{ id: 'a1', name: 'OA_185309.pdf', url: 'https://x', dataUrl: 'data:...' }],
    data: { checkPeriod: 1, answer: true },
  },
];

describe('fullRecordExport', () => {
  const cols = buildFullExportColumns(records, [{ id: 'siteName', label: 'Site' }]);
  const labels = cols.map(c => c.label);

  it('keeps useful fields and form data', () => {
    expect(labels).toEqual(expect.arrayContaining(['Risk Level', 'Notes', 'Check Period', 'Answer', 'Attachments']));
  });
  it('drops ids, audit stamps, links, storage and secrets', () => {
    for (const bad of ['Raised by id', 'Reporting person id', 'File url', 'Storage path', 'File path', 'Attachment url', 'Created at', 'Updated at', 'Logged by', 'Password']) {
      expect(labels.map(l => l.toLowerCase())).not.toContain(bad.toLowerCase());
    }
  });
  it('exports attachment file names only', () => {
    const att = cols.find(c => c.label === 'Attachments')!;
    expect(exportCellValue(records[0], att.id)).toBe('OA_185309.pdf');
  });
  it('never emits a link as a value', () => {
    expect(exportCellValue(records[0], 'fileUrl')).toBe('');
  });
});
