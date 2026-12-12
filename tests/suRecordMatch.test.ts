import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSuRecordIndex, recordsForSu, filterByDateRange, recordDateOf, recordsHaveSuLink } from '../src/utils/suRecordMatch.ts';

const su = { id: 'su-1', firstName: 'Amina', lastName: 'Khan', suReference: 'SU-000001', externalReference: 'PORT-77' };

test('a resident\'s records are found by id, Port reference or name, each once', () => {
  const records = [
    { id: 'a', suId: 'su-1', attendanceDate: '2026-03-01' },
    { id: 'b', portRef: 'port-77 ', date: '2026-03-02' },
    { id: 'c', suName: 'amina  KHAN', date: '2026-03-03' },
    { id: 'd', suId: 'su-1', portRef: 'PORT-77', suName: 'Amina Khan', date: '2026-03-04' },
    { id: 'e', suId: 'su-2', portRef: 'PORT-88', date: '2026-03-05' },
    { id: 'f', data: { portReference: 'PORT-77' }, date: '2026-03-06' }
  ];
  const found = recordsForSu(buildSuRecordIndex(records), su).map(r => r.id).sort();
  assert.deepEqual(found, ['a', 'b', 'c', 'd', 'f']);
});

test('date range is inclusive and leaves out undated records', () => {
  const rs = [{ id: 1, date: '2026-03-01' }, { id: 2, date: '2026-03-10' }, { id: 3, date: '2026-03-20' }, { id: 4 }];
  assert.deepEqual(filterByDateRange(rs, '2026-03-10', '2026-03-20').map(r => r.id), [2, 3]);
  assert.deepEqual(filterByDateRange(rs, '', '2026-03-10').map(r => r.id), [1, 2]);
  assert.equal(filterByDateRange(rs, '', '').length, 4);
});

test('preferred date field wins, timestamps are cut to the day', () => {
  assert.equal(recordDateOf({ date: '2026-01-01', mealDate: '2026-02-02T10:00:00Z' }, 'mealDate'), '2026-02-02');
  assert.equal(recordDateOf({ note: 'x' }), '');
});

test('pages without resident links are not offered an individual report', () => {
  assert.equal(recordsHaveSuLink([{ id: 'x', amount: 4 }]), false);
  assert.equal(recordsHaveSuLink([{ id: 'x', suName: 'A B' }]), true);
  assert.equal(recordsHaveSuLink(undefined), false);
});

test('recordsConcerningSu: linked by name field, or named in meeting notes; other residents are left out', async () => {
  const { recordsConcerningSu } = await import('../src/utils/suRecordMatch.ts');
  const su = { id: 's1', firstName: 'Sam', lastName: 'Doe', suReference: 'P123' };
  const rows = [
    { id: 'a', visitingSuName: 'Sam Doe' },
    { id: 'b', attendees: 'Staff, Sam Doe, Priya Rao' },
    { id: 'c', visitingSuName: 'Sam Smith' },
    { id: 'd', minutes: 'Sam asked about the kitchen' },
    { id: 'e', portRef: 'P123' }
  ];
  assert.deepEqual(recordsConcerningSu(rows, su).map(r => r.id), ['a', 'b', 'e']);
});

test('the Service User profile lists only resident-related registers', async () => {
  const { SU_PROFILE_GROUPS, SITE_REGISTER_BY_KEY } = await import('../src/config/siteRegisters.ts');
  const keys = SU_PROFILE_GROUPS.flatMap(g => g.registers);
  assert.ok(keys.every(k => SITE_REGISTER_BY_KEY[k]));
  for (const bad of ['visit_contractors', 'visit_routine_service', 'visit_other', 'crh_visits', 'ukvi_audits', 'council_audits', 'site_activities', 'action_plans', 'meeting_staff']) assert.ok(!keys.includes(bad), bad);
});
