import React from 'react';
import type { DetailSection } from '../../utils/suDetails';
import { AttachmentLink } from '../onboarding/OnboardingFormFields';

export const SUAllDetails: React.FC<{ sections: DetailSection[] }> = ({ sections }) => (
  <div className="space-y-4">
    {sections.map(section => (
      <div key={section.title} className="bg-white p-4 rounded-xs border border-neutral-200 space-y-3">
        <h3 className="font-bold text-xs text-neutral-800 border-b pb-2">{section.title}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          {section.items.map((i, n) => (
            <div key={`${i.label}-${n}`} className="min-w-0">
              <span className="text-neutral-400 block text-[10px]">{i.label}</span>
              {i.value && <strong className="text-neutral-800 break-words">{i.value}</strong>}
              {i.files?.map(f => <AttachmentLink key={f.id} file={f} className="block text-[#0d9488] font-medium truncate hover:underline max-w-full" />)}
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);
