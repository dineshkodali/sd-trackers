import React, { useState } from 'react';
import { IconX as X, IconClipboardCheck as ClipboardCheck } from '@tabler/icons-react';
import {
  ONBOARDING_FIELDS, emptyOnboarding, onboardingPrefill, onboardingProgress, saveOnboarding, type ArrivalOnboarding
} from '../../utils/arrivalOnboarding';
import { OnboardingFormFields } from './OnboardingFormFields';

export interface OnboardingPerson {
  name: string; portReference?: string; hotel?: string; room?: string;
  aspenCard?: string; contactNumber?: string; email?: string; dietary?: string; peep?: string;
}

interface Props {
  person: OnboardingPerson;
  onboarding?: ArrivalOnboarding | null;
  actorName: string;
  /** Known GP practices and active staff, offered as choices. */
  gpPractices: string[];
  welfareOfficers: string[];
  onClose: () => void;
  /** Saves the form. `complete` is true only when the checklist is 100% done. */
  onSave: (onboarding: ArrivalOnboarding, complete: boolean) => void | Promise<void>;
}

/**
 * The checklist as a stand-alone form, for Service Users whose checklist is still open (older arrivals) or has to be
 * corrected later. New arrivals fill the same checklist inside the New Arrival form itself.
 */
export const ArrivalOnboardingModal: React.FC<Props> = ({ person, onboarding, actorName, gpPractices, welfareOfficers, onClose, onSave }) => {
  const [draft, setDraft] = useState<ArrivalOnboarding>(() => {
    const base = { ...emptyOnboarding(), ...(onboarding || {}) };
    return {
      ...base,
      values: onboardingPrefill({ aspenCard: person.aspenCard, contactNumber: person.contactNumber, email: person.email, dietary: person.dietary, name: person.name, peep: person.peep }, base),
      files: { ...(base.files || {}) }
    };
  });
  const [saving, setSaving] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const progress = onboardingProgress(draft);
  const done = !!draft.completedAt;

  const save = async () => {
    const res = saveOnboarding({ ...draft, values: { ...(draft.values || {}), ...(person.name ? { suName: person.name } : {}) } }, actorName, new Date().toISOString());
    setShowProblems(true);
    setSaving(true);
    try { await onSave(res.value, res.complete); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Onboarding checklist">
      <div className="bg-white rounded-xs shadow-xl border border-[#cbd5e1] max-w-3xl w-full max-h-[94vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#e2e8f0] bg-[#faf9f8]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1e293b] flex items-center gap-2"><ClipboardCheck className="w-4 h-4 text-[#0d9488]" /> Onboarding checklist</h2>
              <p className="text-[11px] text-[#64748b] mt-0.5">{person.name}{person.portReference ? ` · ${person.portReference}` : ''}{person.hotel ? ` · ${person.hotel}` : ''}{person.room ? ` · Room ${person.room}` : ''}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="text-[#64748b] hover:text-[#1e293b]"><X className="w-4 h-4" /></button>
          </div>
          <div className="mt-2.5" aria-label={`Progress ${progress.percent}%`}>
            <div className="flex justify-between text-[11px] font-semibold mb-1">
              <span className={done ? 'text-emerald-700' : 'text-amber-800'}>{done ? 'Onboarded' : 'Draft: not onboarded until 100%'}</span>
              <span>{progress.done} of {progress.total} done · {progress.percent}%</span>
            </div>
            <div className="h-2 bg-[#e2e8f0] rounded-full overflow-hidden"><div className={`h-full ${done ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${progress.percent}%` }} /></div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <OnboardingFormFields fields={ONBOARDING_FIELDS} draft={draft} onChange={setDraft} actorName={actorName} profileName={person.name} gpPractices={gpPractices} welfareOfficers={welfareOfficers} showProblems={showProblems} />
        </div>

        <div className="px-5 py-3 border-t border-[#e2e8f0] flex items-center justify-between gap-2 bg-[#faf9f8]">
          <span className="text-[11px] text-[#64748b]">{done ? 'Complete. Changing an item so it is incomplete returns the Service User to Draft.' : 'Save progress any time. The Service User is onboarded when every item is complete.'}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-[#cbd5e1] rounded-xs text-xs font-semibold text-[#475569] hover:bg-white">Cancel</button>
            <button type="button" onClick={save} disabled={saving} className="px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold disabled:opacity-60">{saving ? 'Saving...' : 'Save checklist'}</button>
          </div>
        </div>
      </div>
    </div>
  );
};
