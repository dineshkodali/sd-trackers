import React from 'react';
import { IconCheck as Check } from '@tabler/icons-react';

interface Props {
  percent: number;
  onClick?: () => void;
  size?: number;
  title?: string;
}

/**
 * Circular onboarding status for the Service User profile header: a ring that fills with the percentage while the checklist
 * is incomplete (amber), and a full green ring with a tick at 100%. Click to open the checklist.
 */
export const OnboardingRing: React.FC<Props> = ({ percent, onClick, size = 44, title }) => {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const done = pct >= 100;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const colour = done ? '#059669' : '#d97706';
  const label = title || (done ? 'Onboarded: checklist 100% complete' : `Onboarding checklist ${pct}% complete`);
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="relative shrink-0 rounded-full bg-white hover:bg-[#f8fafc] shadow-xs cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#0d9488]"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold" style={{ color: colour }}>
        {done ? <Check className="w-5 h-5" stroke={3} /> : `${pct}%`}
      </span>
    </button>
  );
};
