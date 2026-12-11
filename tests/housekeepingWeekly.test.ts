import test from 'node:test';
import assert from 'node:assert/strict';
import { weekStartOf, weekEndOf, weekRow, outstandingWeeks, propertyRoomNumbers } from '../src/utils/housekeepingWeekly.ts';

const rooms = [
  { hotel: 'Brit Hotel', roomNo: '101' }, { hotel: 'Brit Hotel', roomNo: '102' }, { hotel: 'Brit Hotel', roomNo: '101' },
  { hotel: 'Pier Avenue', roomNo: '1' }
];

test('week runs Monday to Sunday', () => {
  assert.equal(weekStartOf('2026-12-11'), '2026-12-07'); // Friday -> Monday
  assert.equal(weekStartOf('2026-12-07'), '2026-12-07');
  assert.equal(weekStartOf('2026-12-13'), '2026-12-07'); // Sunday
  assert.equal(weekEndOf('2026-12-07'), '2026-12-13');
});

test('room numbers are de-duplicated per property', () => {
  assert.deepEqual(propertyRoomNumbers('Brit Hotel', rooms), ['101', '102']);
});

test('a week is complete only when every room is logged', () => {
  const part = [{ site: 'Brit Hotel', date: '2026-12-08', roomLogs: [{ roomNo: '101' }] }];
  const r = weekRow('Brit Hotel', '2026-12-07', part, rooms, '2026-12-09');
  assert.equal(r.status, 'in-progress'); assert.deepEqual(r.missingRooms, ['102']);
  const full = [...part, { site: 'Brit Hotel', date: '2026-12-10', roomLogs: [{ roomNo: ' 102 ' }] }];
  assert.equal(weekRow('Brit Hotel', '2026-12-07', full, rooms, '2026-12-11').status, 'complete');
});

test('a finished week with rooms outstanding is overdue; a missing log counts too', () => {
  assert.equal(weekRow('Brit Hotel', '2026-12-07', [], rooms, '2026-12-14').status, 'overdue');
  const out = outstandingWeeks(['Brit Hotel', 'Pier Avenue'], [{ site: 'Pier Avenue', date: '2026-12-08', roomLogs: [{ roomNo: '1' }] }], rooms, '2026-12-14');
  assert.ok(out.some(o => o.site === 'Brit Hotel' && o.status === 'overdue' && o.weekStart === '2026-12-07'));
  assert.ok(!out.some(o => o.site === 'Pier Avenue' && o.weekStart === '2026-12-07'));
});

test('properties with no registered rooms are not chased', () => {
  assert.equal(outstandingWeeks(['Nowhere'], [], rooms, '2026-12-14').length, 0);
});
