/** One resident's meals as a month of days. Pure: the dates come from the attendance calendar so both line up. */
import { buildMonth } from './attendanceCalendar';
import { MEAL_PERIODS } from './suEnhancementsLogic';
import { isMealTaken } from './attendanceAutomation';

export interface MealEntry { suId: string; mealDate: string; mealPeriod: string; status: string; notes?: string | null; recordedBy?: string; updatedBy?: string; createdAt?: string; updatedAt?: string }

export interface MealDay<R extends MealEntry = MealEntry> {
  date: string; day: number; inMonth: boolean; isToday: boolean; isFuture: boolean;
  byPeriod: Record<string, R | undefined>;
  taken: number; declined: number;
}

export function buildMealMonth<R extends MealEntry>(month: string, records: R[], suId: string, today: string): MealDay<R>[] {
  const mine = new Map<string, R>();
  for (const r of records) if (r.suId === suId) mine.set(`${String(r.mealDate).slice(0, 10)}|${r.mealPeriod}`, r);
  return buildMonth(month, [], suId, today).map(d => {
    const byPeriod: Record<string, R | undefined> = {};
    for (const p of MEAL_PERIODS) byPeriod[p] = mine.get(`${d.date}|${p}`);
    const all = Object.values(byPeriod).filter(Boolean) as R[];
    return {
      date: d.date, day: d.day, inMonth: d.inMonth, isToday: d.isToday, isFuture: d.isFuture, byPeriod,
      taken: all.filter(r => isMealTaken(r.status)).length,
      declined: all.filter(r => r.status === 'Declined').length
    };
  });
}

/** Totals for the month shown. The percentage is meals taken out of meals answered, so unlogged meals are not counted against anyone. */
export function summariseMeals(days: MealDay[]) {
  const month = days.filter(d => d.inMonth);
  const taken = month.reduce((n, d) => n + d.taken, 0);
  const declined = month.reduce((n, d) => n + d.declined, 0);
  return {
    daysLogged: month.filter(d => d.taken + d.declined > 0).length,
    taken, declined,
    percent: taken + declined ? Math.round((taken / (taken + declined)) * 100) : null
  };
}
