import React, { useEffect, useState } from 'react';
import { IconChevronLeft as ChevronLeft, IconChevronRight as ChevronRight, IconExternalLink as ExternalLink } from '@tabler/icons-react';
import { MEAL_PERIODS, type MealPeriod } from '../../utils/suEnhancementsLogic';
import { isMealTaken } from '../../utils/attendanceAutomation';
import { summariseMeals, type MealDay, type MealEntry } from '../../utils/mealCalendar';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const monthTitle = (m: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
const longDate = (d: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
const dot = (status?: string) => isMealTaken(status) ? 'bg-emerald-500' : status === 'Declined' ? 'bg-red-500' : 'bg-neutral-300';
const btn = 'p-1 border border-[#e1dfdd] rounded-xs bg-white hover:bg-[#f3f2f1] cursor-pointer';

export interface SUMealMonthProps {
  month: string;
  days: MealDay[];
  selected: string;
  canEdit: boolean;
  isThisMonth: boolean;
  /** "date|period" while a save is running */
  saving: string;
  onSelect: (date: string) => void;
  onMonth: (step: -1 | 1 | 0) => void;
  onSave: (date: string, period: MealPeriod, status: string, notes: string) => void;
  onOpenTracker?: () => void;
}

const MealRow: React.FC<{ period: MealPeriod; date: string; record?: MealEntry; locked: boolean; busy: boolean; onSave: SUMealMonthProps['onSave'] }> = ({ period, date, record, locked, busy, onSave }) => {
  const [note, setNote] = useState(record?.notes || '');
  useEffect(() => { setNote(record?.notes || ''); }, [record?.notes, date]);
  const status = record?.status || '';
  const by = record?.updatedBy || record?.recordedBy;
  return (
    <div className="py-2.5 border-t border-[#edebe9] first:border-t-0 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold text-[#242424]"><span className={`w-2 h-2 rounded-full ${dot(status)}`} />{period}</span>
        <div className="flex gap-1">
          {(['Accepted', 'Declined'] as const).map(s => (
            <button key={s} type="button" disabled={locked || busy} aria-pressed={status === s} onClick={() => onSave(date, period, s, note)}
              className={`px-2.5 py-1 rounded-xs border text-[11px] font-semibold cursor-pointer disabled:cursor-default disabled:opacity-60 ${
                status === s ? (s === 'Accepted' ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-red-600 border-red-600 text-white') : 'bg-white border-[#d1d1d1] text-[#323130] hover:bg-[#f3f2f1]'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <input value={note} disabled={locked || busy || !record} onChange={e => setNote(e.target.value)}
        onBlur={() => { if (record && note.trim() !== (record.notes || '').trim()) onSave(date, period, record.status, note); }}
        placeholder={record ? 'Add a note (optional)' : 'Log the meal to add a note'} aria-label={`${period} note`}
        className="w-full px-2 py-1 text-[11px] border border-[#e1dfdd] rounded-xs bg-white disabled:bg-[#faf9f8] disabled:text-[#a19f9d]" />
      {by && <p className="text-[10px] text-[#8a8886]">Logged by {by}</p>}
    </div>
  );
};

/** A month of one resident's food intake, with the chosen day's meals to log beside it. */
export const SUMealMonth: React.FC<SUMealMonthProps> = ({ month, days, selected, canEdit, isThisMonth, saving, onSelect, onMonth, onSave, onOpenTracker }) => {
  const summary = summariseMeals(days);
  const detail = days.find(d => d.date === selected);
  return (
    <div className="space-y-3" aria-label="Food intake">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onMonth(-1)} className={btn} aria-label="Previous month"><ChevronLeft className="w-4 h-4" /></button>
          <h3 className="text-sm font-semibold text-[#242424] min-w-[9.5rem] text-center">{monthTitle(month)}</h3>
          <button type="button" onClick={() => onMonth(1)} className={btn} aria-label="Next month"><ChevronRight className="w-4 h-4" /></button>
          {!isThisMonth && <button type="button" onClick={() => onMonth(0)} className="ml-1 px-2 py-1 text-xs font-semibold border border-[#e1dfdd] rounded-xs bg-white hover:bg-[#f3f2f1] cursor-pointer">This month</button>}
        </div>
        {onOpenTracker && (
          <button type="button" onClick={onOpenTracker} className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d9488] hover:underline cursor-pointer">
            Open the meals page <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Days logged', value: summary.daysLogged },
          { label: 'Meals taken', value: summary.taken, cls: 'text-emerald-800' },
          { label: 'Meals declined', value: summary.declined, cls: summary.declined ? 'text-[#a4262c]' : '' },
          { label: 'Intake', value: summary.percent === null ? '—' : `${summary.percent}%` }
        ].map(c => (
          <div key={c.label} className="bg-white border border-[#e1dfdd] rounded-xs px-2.5 py-1.5">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#605e5c]">{c.label}</span>
            <span className={`block text-lg font-semibold tabular-nums ${c.cls || 'text-[#242424]'}`}>{c.value}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
        <div className="lg:col-span-2 bg-white border border-[#e1dfdd] rounded-xs p-2">
          <div className="grid grid-cols-7 gap-1 mb-1" aria-hidden="true">
            {WEEKDAYS.map(w => <div key={w} className="text-center text-[10px] font-semibold uppercase tracking-wider text-[#605e5c]">{w}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthTitle(month)}>
            {days.map(d => {
              const label = `${longDate(d.date)}: ${d.taken} taken, ${d.declined} declined`;
              return (
                <button key={d.date} type="button" role="gridcell" aria-label={label} title={label} aria-pressed={selected === d.date} disabled={d.isFuture}
                  onClick={() => onSelect(d.date)}
                  className={`h-12 sm:h-14 text-xs tabular-nums border rounded-xs cursor-pointer disabled:cursor-default ${
                    d.declined && !d.taken ? 'bg-red-50 border-red-200' : d.taken ? 'bg-emerald-50 border-emerald-200' : 'bg-neutral-50 border-neutral-200'
                  } ${d.inMonth ? '' : 'opacity-40'} ${d.isFuture ? 'opacity-50' : ''} ${d.isToday ? 'font-bold underline underline-offset-2' : ''} ${selected === d.date ? 'outline outline-2 outline-[#323130]' : ''}`}>
                  <span className="block leading-none">{d.day}</span>
                  <span className="flex justify-center gap-0.5 mt-1.5">{MEAL_PERIODS.map(p => <span key={p} className={`w-1.5 h-1.5 rounded-full ${dot(d.byPeriod[p]?.status)}`} />)}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[#323130]">
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Taken</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />Declined</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-neutral-300" />Not logged</span>
            <span className="text-[#605e5c]">Dots in order: {MEAL_PERIODS.join(', ')}</span>
          </div>
        </div>

        <div className="bg-white border border-[#e1dfdd] rounded-xs p-3 text-xs">
          {!detail ? <p className="text-[#605e5c]">Select a date to log its meals.</p> : (
            <>
              <h4 className="font-semibold text-[#242424] pb-1">{longDate(detail.date)}</h4>
              {MEAL_PERIODS.map(p => <MealRow key={`${detail.date}-${p}`} period={p} date={detail.date} record={detail.byPeriod[p]} locked={!canEdit || detail.isFuture} busy={saving === `${detail.date}|${p}`} onSave={onSave} />)}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
