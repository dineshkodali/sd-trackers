import React, { useState } from 'react';
import { IconX as X, IconClipboardCheck as ClipboardCheck } from '@tabler/icons-react';
import type { NewArrivalRecord } from '../../types';
import {
  ONBOARDING_CHECKLIST, emptyOnboarding, finishOnboarding, onboardingProgress, type ArrivalOnboarding
} from '../../utils/arrivalOnboarding';

interface Props {
  arrival: NewArrivalRecord;
  actorName: string;
  onClose: () => void;
  /** Saves the form. `finished` is true only when every item is ticked and the form was completed. */
  onSave: (onboarding: ArrivalOnboarding, finished: boolean) => void;
}

const inputCls = 'w-full px-2.5 py-1.5 border border-[#cbd5e1] rounded-xs text-xs bg-white focus:border-[#0d9488] outline-hidden';

/**
 * Onboarding checklist for a new arrival. The Service User stays in "Awaiting Room Allocation" until every item is
 * ticked and the form is completed; only then can a room be allocated. A half-finished form can be saved and resumed.
 */
export const ArrivalOnboardingModal: React.FC<Props> = ({ arrival, actorName, onClose, onSave }) => {
  const [draft, setDraft] = useState<ArrivalOnboarding>(() => ({ ...emptyOnboarding(), ...(arrival.onboarding || {}), checklist: { ...(arrival.onboarding?.checklist || {}) } }));
  const [problems, setProblems] = useState<string[]>([]);
  const readOnly = !!arrival.onboarding?.completedAt;
  const progress = onboardingProgress(draft);
  const set = (patch: Partial<ArrivalOnboarding>) => setDraft(d => ({ ...d, ...patch }));

  const saveProgress = () => {
    const now = new Date().toISOString();
    onSave({ ...draft, updatedAt: now, updatedBy: actorName }, false);
  };
  const finish = () => {
    const res = finishOnboarding(draft, actorName, new Date().toISOString());
    if ('problems' in res) { setProblems(res.problems); return; }
    setProblems([]);
    onSave(res.value, true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Onboarding checklist">
      <div className="bg-white rounded-xs shadow-xl border border-[#cbd5e1] max-w-2xl w-full max-h-[92vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#e2e8f0] flex items-center justify-between bg-[#faf9f8]">
          <div>
            <h2 className="text-sm font-bold text-[#1e293b] flex items-center gap-2"><ClipboardCheck className="w-4 h-4 text-[#0d9488]" /> Onboarding checklist</h2>
            <p className="text-[11px] text-[#64748b] mt-0.5">{arrival.name} &middot; {arrival.portReference} &middot; {arrival.hotel}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-[#64748b] hover:text-[#1e293b]"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="px-3 py-2 rounded-xs bg-amber-50 border border-amber-200 text-amber-900">
            {readOnly
              ? `Completed ${arrival.onboarding?.completedAt ? new Date(arrival.onboarding.completedAt).toLocaleString('en-GB') : ''} by ${arrival.onboarding?.completedBy || 'staff'}. A room can now be allocated.`
              : `A room cannot be allocated until every item below is done and the form is completed. ${progress.done} of ${progress.total} done.`}
          </div>

          <div className="space-y-1.5">
            {ONBOARDING_CHECKLIST.map(item => (
              <label key={item.key} className={`flex items-start gap-2.5 p-2 rounded-xs border ${draft.checklist[item.key] ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-[#e2e8f0]'} ${readOnly ? '' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 rounded text-[#0d9488]"
                  checked={draft.checklist[item.key] === true}
                  disabled={readOnly}
                  onChange={e => set({ checklist: { ...draft.checklist, [item.key]: e.target.checked } })}
                />
                <span>
                  <span className="font-semibold text-[#1e293b]">{item.label}</span>
                  {item.hint && <span className="block text-[11px] text-[#64748b]">{item.hint}</span>}
                </span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#475569] uppercase mb-1">Emergency contact name *</label>
              <input className={inputCls} value={draft.emergencyContactName || ''} disabled={readOnly} onChange={e => set({ emergencyContactName: e.target.value })} placeholder='Or "None provided"' />
            </div>
            <div>
              <label className="block font-bold text-[#475569] uppercase mb-1">Emergency contact phone *</label>
              <input className={inputCls} value={draft.emergencyContactPhone || ''} disabled={readOnly} onChange={e => set({ emergencyContactPhone: e.target.value })} placeholder='Or "None provided"' />
            </div>
            <div>
              <label className="block font-bold text-[#475569] uppercase mb-1">Interpreter / language used</label>
              <input className={inputCls} value={draft.interpreterUsed || ''} disabled={readOnly} onChange={e => set({ interpreterUsed: e.target.value })} placeholder={arrival.language || 'e.g. Arabic via phone interpreter'} />
            </div>
            <div>
              <label className="block font-bold text-[#475569] uppercase mb-1">Needs identified (PEEP, medical, safeguarding)</label>
              <input className={inputCls} value={draft.needsIdentified || ''} disabled={readOnly} onChange={e => set({ needsIdentified: e.target.value })} placeholder="e.g. Wheelchair user, needs ground-floor room" />
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#475569] uppercase mb-1">Notes</label>
            <textarea rows={3} className={inputCls} value={draft.notes || ''} disabled={readOnly} onChange={e => set({ notes: e.target.value })} placeholder="Anything the room-allocation team should know" />
          </div>

          {problems.length > 0 && (
            <div role="alert" className="px-3 py-2 rounded-xs bg-rose-50 border border-rose-200 text-rose-800">
              <p className="font-bold mb-1">The checklist is not complete yet:</p>
              <ul className="list-disc pl-4 space-y-0.5">{problems.map(p => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#e2e8f0] flex justify-end gap-2 bg-[#faf9f8]">
          <button type="button" onClick={onClose} className="px-4 py-2 border border-[#cbd5e1] rounded-xs text-xs font-semibold text-[#475569] hover:bg-white">{readOnly ? 'Close' : 'Cancel'}</button>
          {!readOnly && (
            <>
              <button type="button" onClick={saveProgress} className="px-4 py-2 border border-[#0d9488] rounded-xs text-xs font-semibold text-[#0d9488] hover:bg-teal-50">Save progress</button>
              <button type="button" onClick={finish} className="px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold">Finish onboarding</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
