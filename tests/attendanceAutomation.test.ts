import test from 'node:test';
import assert from 'node:assert/strict';
import { planDay, AUTO_ACTOR, welfareCheckFor, autoWelfareId } from '../src/utils/attendanceAutomation.ts';

const D = '2026-12-20';
const meal = (suId: string, mealPeriod: string, status = 'Accepted') => ({ suId, mealDate: D, mealPeriod, status });

test('any meal taken (even only a fruit box) makes the resident present', () => {
  const p = planDay(['a', 'b'], [meal('a', 'Fruit Box'), meal('b', 'Lunch')], [], D);
  assert.deepEqual(p.present.map(x => x.suId).sort(), ['a', 'b']);
  assert.equal(p.absent.length, 0);
});
test('no meal taken is absent by default; declined and pending meals do not count', () => {
  const p = planDay(['a', 'b'], [meal('a', 'Breakfast', 'Declined'), meal('a', 'Dinner', 'Pending')], [], D);
  assert.deepEqual(p.absent.map(x => x.suId).sort(), ['a', 'b']);
});
test('a day marked by a person is never changed', () => {
  const att = [{ suId: 'a', attendanceDate: D, attendanceStatus: 'Absent' as const, recordedBy: 'Sam' }];
  const p = planDay(['a'], [meal('a', 'Lunch')], att, D);
  assert.equal(p.present.length + p.absent.length, 0);
});
test('an automatic absence is corrected when a meal is recorded later', () => {
  const att = [{ suId: 'a', attendanceDate: D, attendanceStatus: 'Absent' as const, recordedBy: AUTO_ACTOR }];
  const p = planDay(['a'], [meal('a', 'Dinner')], att, D);
  assert.equal(p.present[0].correcting, true);
});
test('running again after the records exist plans nothing', () => {
  const att = [{ suId: 'a', attendanceDate: D, attendanceStatus: 'Absent' as const, recordedBy: AUTO_ACTOR }, { suId: 'b', attendanceDate: D, attendanceStatus: 'Present' as const, recordedBy: AUTO_ACTOR }];
  const p = planDay(['a', 'b'], [meal('b', 'Lunch')], att, D);
  assert.equal(p.present.length + p.absent.length, 0);
});
test('the welfare check has a fixed id and the resident details', () => {
  const w = welfareCheckFor({ suId: 's1', firstName: 'A', lastName: 'B', roomNo: '101', siteName: 'Hotel' }, D);
  assert.equal(w.id, autoWelfareId('s1', D));
  assert.equal(w.name, 'A B');
  assert.equal(w.roomOrFlatNo, '101');
});
