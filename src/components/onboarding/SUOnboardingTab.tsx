import React from 'react';
import { IconClipboardCheck as ClipboardCheck, IconCircleCheck as Check, IconCircle as Circle } from '@tabler/icons-react';
import type { NewArrivalRecord } from '../../types';
import { ONBOARDING_CHECKLIST, isOnboardingComplete, onboardingProgress } from '../../utils/arrivalOnboarding';

/** The completed onboarding form, shown in the Service User profile. Read-only: it is filled in from New Arrivals. */
export const SUOnboardingTab: React.FC<{ arrival?: NewArrivalRecord | null }> = ({ arrival }) => {
  const o = arrival?.onboarding;
  if (!arrival || !o) {
    return <p className="text-xs text-[#64748b] py-6 text-center">No onboarding checklist is on record for this Service User (they were not registered through New Arrivals, or it has not been started).</p>;
  }
  const complete = isOnboardingComplete(arrival);
  const p = onboardingProgress(o);
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-GB') : '—');
  return (
    <div className="space-y-3 text-xs">
      <div className={`px-3 py-2 rounded-xs border flex items-center gap-2 ${complete ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
        <ClipboardCheck className="w-4 h-4" />
        <span className="font-semibold">{complete ? `Onboarding completed ${when(o.completedAt)} by ${o.completedBy || 'staff'}` : `Onboarding in progress: ${p.done} of ${p.total} done. No room can be allocated yet.`}</span>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {ONBOARDING_CHECKLIST.map(i => (
          <li key={i.key} className="flex items-start gap-2 p-2 border border-[#e2e8f0] rounded-xs">
            {o.checklist?.[i.key] ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-[#cbd5e1] shrink-0" />}
            <span className={o.checklist?.[i.key] ? 'text-[#1e293b]' : 'text-[#94a3b8]'}>{i.label}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
        {[
          ['Emergency contact', [o.emergencyContactName, o.emergencyContactPhone].filter(Boolean).join(' · ')],
          ['Interpreter / language', o.interpreterUsed],
          ['Needs identified', o.needsIdentified],
          ['Notes', o.notes],
        ].map(([k, v]) => (
          <div key={k as string}><dt className="font-semibold text-[#64748b]">{k}</dt><dd className="text-[#1e293b] whitespace-pre-wrap">{(v as string) || '—'}</dd></div>
        ))}
      </dl>
    </div>
  );
};
