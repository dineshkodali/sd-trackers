import React from 'react';

/** The card and field used across a Service User's details, so every section reads the same way. */
export const DetailCard: React.FC<{ title: string; icon?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }> = ({ title, icon, aside, children }) => (
  <section className="bg-white border border-[#e1dfdd] rounded-md shadow-2xs overflow-hidden">
    <header className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#edebe9] bg-[#faf9f8]">
      <h3 className="flex items-center gap-2 text-xs font-bold text-[#242424]">
        {icon && <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-teal-50 text-[#0f766e]">{icon}</span>}
        {title}
      </h3>
      {aside}
    </header>
    <div className="p-4">{children}</div>
  </section>
);

export const FieldGrid: React.FC<{ children: React.ReactNode; wide?: boolean }> = ({ children, wide }) => (
  <dl className={`grid grid-cols-2 gap-x-6 gap-y-3.5 ${wide ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>{children}</dl>
);

export const Field: React.FC<{ label: string; value?: React.ReactNode; empty?: string; mono?: boolean; full?: boolean }> = ({ label, value, empty = 'Not recorded', mono, full }) => (
  <div className={`min-w-0 ${full ? 'col-span-full' : ''}`}>
    <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8886]">{label}</dt>
    <dd className={`mt-0.5 text-[13px] leading-snug break-words ${value ? 'font-semibold text-[#242424]' : 'text-[#a19f9d]'} ${mono && value ? 'font-mono' : ''}`}>{value || empty}</dd>
  </div>
);

export const Chip: React.FC<{ tone?: 'neutral' | 'good' | 'warn' | 'bad'; children: React.ReactNode }> = ({ tone = 'neutral', children }) => (
  <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
    tone === 'good' ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : tone === 'warn' ? 'bg-amber-50 text-amber-900 border-amber-300'
      : tone === 'bad' ? 'bg-rose-50 text-rose-800 border-rose-300'
      : 'bg-neutral-100 text-neutral-700 border-neutral-200'}`}>{children}</span>
);
