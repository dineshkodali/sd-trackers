import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { suEnhancementsService, type MealRecord } from '../../services/suEnhancementsService';
import { buildMealMonth } from '../../utils/mealCalendar';
import { monthKey, shiftMonth } from '../../utils/attendanceCalendar';
import { londonToday } from '../../utils/operationsRules';
import type { MealPeriod } from '../../utils/suEnhancementsLogic';
import { SUMealMonth } from './SUMealMonth';

/**
 * Food intake of ONE Service User, day by day. These are the same records as the Service User Meals page
 * (su_meal_records, one per person, day and meal), so a meal logged here appears there and the other way round.
 */
export const SUFoodIntakeTab: React.FC<{ suId: string; canEdit: boolean }> = ({ suId, canEdit }) => {
  const { currentUserName, navigateToPageWithSearch } = useApp();
  const today = londonToday();
  const [month, setMonth] = useState(monthKey(today));
  const [selected, setSelected] = useState(today);
  const [records, setRecords] = useState<MealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    const res = await suEnhancementsService.listMealsForSu(suId, 1000);
    if (mine !== seq.current) return;
    setLoading(false);
    if (!res.success) { setError(res.error || 'Meal records could not be loaded.'); return; }
    setRecords(res.data); setError('');
  }, [suId]);

  useEffect(() => { setLoading(true); setRecords([]); setSelected(today); setMonth(monthKey(today)); void load(); }, [load, today]);

  const days = useMemo(() => buildMealMonth(month, records, suId, today), [month, records, suId, today]);

  const save = async (date: string, period: MealPeriod, status: string, notes: string) => {
    if (saving) return;
    setSaving(`${date}|${period}`);
    const existing = records.find(r => r.suId === suId && String(r.mealDate).slice(0, 10) === date && r.mealPeriod === period) || null;
    const res = await suEnhancementsService.saveMeal({ suId, mealDate: date, mealPeriod: period, status, notes, existing }, currentUserName);
    if (res.success) await load(); else setError(res.error || 'The meal could not be saved.');
    setSaving('');
  };

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="px-3 py-1.5 text-xs bg-red-50 border border-red-200 rounded-xs text-red-800">{error}</p>}
      {loading && <p className="text-xs text-[#605e5c]" aria-busy="true">Loading meals…</p>}
      <SUMealMonth
        month={month} days={days} selected={selected} canEdit={canEdit && !loading} saving={saving} isThisMonth={month === monthKey(today)}
        onSelect={setSelected}
        onMonth={step => { const next = step === 0 ? monthKey(today) : shiftMonth(month, step); setMonth(next); setSelected(next === monthKey(today) ? today : `${next}-01`); }}
        onSave={save}
        onOpenTracker={() => navigateToPageWithSearch('food', '')}
      />
    </div>
  );
};
