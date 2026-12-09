import { describe, it, expect } from 'vitest';
import { setExportSelectedIds, filterBySelectedExportIds, pickExportRecords, describeRecord } from '../../src/utils/exportSelection';

const list = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'Cy' }];

describe('exportSelection', () => {
  it('keeps only ticked records', () => {
    setExportSelectedIds(['a', 'c']);
    expect(filterBySelectedExportIds(list).map(r => r.id)).toEqual(['a', 'c']);
  });
  it('only narrows for the selected scope', () => {
    setExportSelectedIds(['b']);
    expect(pickExportRecords('selected', list)).toHaveLength(1);
    expect(pickExportRecords('filtered', list)).toHaveLength(3);
  });
  it('labels records without leaking links', () => {
    const d = describeRecord({ siteName: 'Hotel A', roomNumber: '12', fileUrl: 'https://x', suName: 'Ann' });
    expect(d.title).toBe('Ann');
    expect(d.detail).toContain('Hotel A');
    expect(d.detail).not.toContain('http');
  });
});
