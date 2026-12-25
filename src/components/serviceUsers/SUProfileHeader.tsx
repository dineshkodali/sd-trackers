import React from 'react';
import {
  IconBuilding as Building2, IconDoorEnter as DoorOpen, IconEdit as Edit3, IconArrowsLeftRight as Move, IconFileText as FileText,
  IconUserMinus as UserMinus, IconTrash as Trash2, IconDownload as Download
} from '@tabler/icons-react';
import { OnboardingRing } from '../onboarding/OnboardingRing';

export interface SUProfileHeaderProps {
  reference: string;
  firstName: string;
  fullName: string;
  lastName: string;
  status: string;
  site: string;
  property?: string;
  room?: string;
  dateOfBirth?: string;
  nationality?: string;
  interpreterRequired?: boolean;
  /** Left out when no checklist has been started. */
  onboarding?: { draft: boolean; percent: number };
  onOpenChecklist: () => void;
  /** An action is shown only when its handler is given. */
  onEdit?: () => void;
  onMove?: () => void;
  onExport?: () => void;
  exportDisabled?: boolean;
  onUpload: () => void;
  onDischarge?: () => void;
  onDelete?: () => void;
}

const badge = 'inline-flex items-center gap-1 px-1.5 py-px rounded-xs text-[10px] font-bold border';
const button = 'px-2.5 py-1 rounded-xs text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const plain = `${button} bg-white border-[#d1d1d1] text-neutral-700 hover:bg-[#edebe9]`;

export const SUProfileHeader: React.FC<SUProfileHeaderProps> = p => (
  <div className="px-4 py-2.5 border-b border-[#e5e5e5] bg-[#faf9f8] flex flex-wrap items-center gap-x-4 gap-y-2">
    <OnboardingRing percent={p.onboarding?.percent ?? 0} onClick={p.onOpenChecklist} title={p.onboarding ? undefined : 'Onboarding checklist: not started'} />

    <div className="flex-1 min-w-[22rem]">
      <div className="flex flex-wrap items-center gap-1.5">
        <h1 className="text-base font-bold text-[#242424] tracking-tight">{p.fullName}</h1>
        <span className={`${badge} font-mono bg-[#f0fdfa] text-[#0f766e] border-[#99f6e4]`}>{p.reference}</span>
        <span className={`${badge} ${p.status === 'Active' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-neutral-100 text-neutral-700 border-neutral-300'}`}>{p.status}</span>
        {p.onboarding && (
          <span className={`${badge} ${p.onboarding.draft ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
            {p.onboarding.draft ? `DRAFT · onboarding ${p.onboarding.percent}%` : 'Onboarded'}
          </span>
        )}
        {p.interpreterRequired && <span className={`${badge} bg-amber-50 text-amber-800 border-amber-200`}>Interpreter needed</span>}
      </div>
      <p className="text-[11px] text-neutral-500 mt-0.5 flex flex-wrap items-center gap-x-3">
        <span className="flex items-center gap-1 text-[#242424] font-medium"><Building2 className="w-3 h-3 text-[#0d9488]" />{p.site}</span>
        <span className="flex items-center gap-1 text-[#242424] font-medium"><DoorOpen className="w-3 h-3 text-[#0d9488]" />{p.property ? `${p.property}${p.room ? ` · Room ${p.room}` : ''}` : 'No property'}</span>
        {p.dateOfBirth && <span>DOB <strong>{p.dateOfBirth}</strong></span>}
        {p.nationality && <span>Nationality <strong>{p.nationality}</strong></span>}
      </p>
    </div>

    <div className="flex flex-wrap items-center gap-1.5">
      {p.onEdit && (
        <button type="button" onClick={p.onEdit} className={`${button} bg-[#0d9488] border-[#0d9488] text-white hover:bg-[#0f766e]`}>
          <Edit3 className="w-3.5 h-3.5" /> Edit
        </button>
      )}
      {p.onMove && <button type="button" onClick={p.onMove} className={plain}><Move className="w-3.5 h-3.5 text-teal-700" /> Move Room</button>}
      <button type="button" onClick={p.onUpload} className={plain}><FileText className="w-3.5 h-3.5 text-teal-700" /> Upload</button>
      {p.onExport && (
        <button type="button" onClick={p.onExport} disabled={p.exportDisabled} className={plain}>
          <Download className="w-3.5 h-3.5 text-teal-700" /> Export
        </button>
      )}
      {p.onDischarge && (
        <button type="button" onClick={p.onDischarge} title="Discharge resident and release room" className={`${button} bg-white border-amber-300 text-amber-700 hover:bg-amber-50`}>
          <UserMinus className="w-3.5 h-3.5" /> Discharge
        </button>
      )}
      {p.onDelete && (
        <button type="button" onClick={p.onDelete} title="Delete the Service User record and everything linked to it" className={`${button} bg-white border-rose-300 text-rose-700 hover:bg-rose-50`}>
          <Trash2 className="w-3.5 h-3.5" /> Delete
        </button>
      )}
    </div>
  </div>
);
