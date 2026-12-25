import React, { useState } from 'react';
import type { DetailItem, DetailSection } from '../../utils/suDetails';
import { AttachmentLink } from '../onboarding/OnboardingFormFields';
import { DetailCard, Field, FieldGrid } from './SUDetailCard';

const isFilled = (i: DetailItem) => (i.value && i.value !== '—') || !!i.files?.length;

/** One card per source. Only recorded values are listed until the person asks for the blank ones too. */
const SectionCard: React.FC<{ section: DetailSection }> = ({ section }) => {
  const [showAll, setShowAll] = useState(false);
  const filled = section.items.filter(isFilled);
  const blank = section.items.length - filled.length;
  const items = showAll ? section.items : filled;
  return (
    <DetailCard title={section.title} aside={blank > 0 && (
      <button type="button" onClick={() => setShowAll(v => !v)} className="text-[11px] font-semibold text-[#0d9488] hover:underline cursor-pointer">
        {showAll ? 'Hide blank fields' : `Show ${blank} blank field${blank === 1 ? '' : 's'}`}
      </button>
    )}>
      {items.length === 0 ? <p className="text-xs text-[#a19f9d]">Nothing recorded yet.</p> : (
        <FieldGrid wide>
          {items.map((i, n) => (
            <Field key={`${i.label}-${n}`} label={i.label} value={isFilled(i) ? <>
              {i.value !== '—' && i.value}
              {i.files?.map(f => <AttachmentLink key={f.id} file={f} className="block text-[#0d9488] font-medium truncate hover:underline max-w-full" />)}
            </> : undefined} />
          ))}
        </FieldGrid>
      )}
    </DetailCard>
  );
};

export const SUAllDetails: React.FC<{ sections: DetailSection[] }> = ({ sections }) => (
  <div className="space-y-3">{sections.map(s => <SectionCard key={s.title} section={s} />)}</div>
);
