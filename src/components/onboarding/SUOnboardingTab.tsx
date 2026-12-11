import React from 'react';
import { IconClipboardCheck as ClipboardCheck, IconCircleCheck as Check, IconCircle as Circle } from '@tabler/icons-react';
import type { NewArrivalRecord } from '../../types';
import { ONBOARDING_FIELDS, fieldProblem, isOnboardingComplete, isSkipped, onboardingProgress } from '../../utils/arrivalOnboarding';

/** The onboarding checklist as saved, shown in the Service User profile (edit it with the "Onboarding checklist" button). */
export const SUOnboardingTab: React.FC<{ arrival?: NewArrivalRecord | null }> = ({ arrival }) => {
  const o = arrival?.onboarding;
  if (!arrival || !o) {
    return <p className="text-xs text-[#64748b] py-6 text-center">No onboarding checklist is on record for this Service User (they were not registered through New Arrivals).</p>;
  }
  const complete = isOnboardingComplete(arrival);
  const p = onboardingProgress(o);
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-GB') : '—');
  return (
    <div className="space-y-3 text-xs">
      <div className={`px-3 py-2 rounded-xs border flex items-center gap-2 ${complete ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
        <ClipboardCheck className="w-4 h-4" />
        <span className="font-semibold">{complete ? `Onboarded: checklist 100% complete ${when(o.completedAt)} by ${o.completedBy || 'staff'}` : `Draft: onboarding ${p.percent}% (${p.done} of ${p.total}). Use "Onboarding checklist" at the top of the profile to finish it.`}</span>
      </div>
      {complete && !o.values && !o.files ? (
        <p className="text-[#64748b]">Completed with the earlier tick-box checklist.</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {ONBOARDING_FIELDS.map(f => {
            const skipped = isSkipped(f, o);
            const ok = skipped || fieldProblem(f, o) === null;
            const files = o.files?.[f.key] || [];
            return (
              <li key={f.key} className="flex items-start gap-2 p-2 border border-[#e2e8f0] rounded-xs">
                {ok ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-[#cbd5e1] shrink-0" />}
                <span className="min-w-0">
                  <span className={ok ? 'font-semibold text-[#1e293b]' : 'font-semibold text-[#94a3b8]'}>{f.label}</span>
                  {skipped ? <span className="block text-[#64748b]">Not needed</span>
                    : f.kind === 'file'
                      ? files.map(a => <a key={a.id} href={a.dataUrl || a.url} target="_blank" rel="noreferrer" className="block text-[#0d9488] truncate hover:underline">{a.name}</a>)
                      : <span className="block text-[#475569] break-words">{o.values?.[f.key] || '—'}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
