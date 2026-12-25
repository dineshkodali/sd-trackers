import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMealMonth, summariseMeals } from '../src/utils/mealCalendar';

const meal = (mealDate: string, mealPeriod: string, status: string, suId = 'su1') => ({ suId, mealDate, mealPeriod, status });

test('each day holds that person\'s four meal slots and counts taken and declined', () => {
  const days = buildMealMonth('2026-12', [meal('2026-12-03', 'Lunch', 'Accepted'), meal('2026-12-03', 'Dinner', 'Declined'), meal('2026-12-03', 'Breakfast', 'Accepted', 'other')], 'su1', '2026-12-25');
  const d = days.find(x => x.date === '2026-12-03')!;
  assert.equal(d.byPeriod.Lunch?.status, 'Accepted');
  assert.equal(d.byPeriod.Breakfast, undefined);
  assert.deepEqual([d.taken, d.declined], [1, 1]);
  assert.equal(days.find(x => x.date === '2026-12-26')!.isFuture, true);
});

test('the month summary ignores unlogged and pending meals', () => {
  const s = summariseMeals(buildMealMonth('2026-12', [meal('2026-12-01', 'Lunch', 'Accepted'), meal('2026-12-02', 'Lunch', 'Declined'), meal('2026-12-02', 'Dinner', 'Pending'), meal('2026-11-30', 'Lunch', 'Accepted')], 'su1', '2026-12-25'));
  assert.deepEqual(s, { daysLogged: 2, taken: 1, declined: 1, percent: 50 });
  assert.equal(summariseMeals(buildMealMonth('2026-12', [], 'su1', '2026-12-25')).percent, null);
});
