import React, { useMemo, useRef, useState } from 'react';
import { IconX as X, IconClipboardCheck as ClipboardCheck, IconCloudUpload as UploadCloud, IconTrash as Trash2, IconCircleCheck as Check } from '@tabler/icons-react';
import {
  ONBOARDING_FIELDS, YES, NO, emptyOnboarding, fieldProblem, isSkipped, onboardingPrefill, onboardingProgress, saveOnboarding,
  type ArrivalOnboarding, type OnboardingAttachment, type OnboardingField
} from '../../utils/arrivalOnboarding';

export interface OnboardingPerson {
  name: string; portReference?: string; hotel?: string; room?: string;
  aspenCard?: string; contactNumber?: string; email?: string; dietary?: string;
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

const inputCls = 'w-full px-2.5 py-1.5 border border-[#cbd5e1] rounded-xs text-xs bg-white focus:border-[#0d9488] outline-hidden disabled:bg-[#f1f5f9]';
const MAX_FILE_BYTES = 8 * 1024 * 1024;

const FileField: React.FC<{ files: OnboardingAttachment[]; disabled: boolean; actor: string; onChange: (f: OnboardingAttachment[]) => void }> = ({ files, disabled, actor, onChange }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const add = (list: FileList | null) => {
    if (!list || !list.length) return;
    const picked = Array.from(list);
    const big = picked.filter(f => f.size > MAX_FILE_BYTES);
    setError(big.length ? `Over 8 MB, not attached: ${big.map(f => f.name).join(', ')}` : '');
    const ok = picked.filter(f => f.size <= MAX_FILE_BYTES);
    Promise.all(ok.map(file => new Promise<OnboardingAttachment>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve({ id: `ob-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: file.name, size: file.size, type: file.type || 'application/octet-stream', dataUrl: String(r.result), uploadedBy: actor, uploadedAt: new Date().toISOString() });
      r.onerror = () => reject(new Error(`Could not read ${file.name}`));
      r.readAsDataURL(file);
    }))).then(added => onChange([...files, ...added])).catch(e => setError(e.message));
    if (ref.current) ref.current.value = '';
  };
  return (
    <div className="space-y-1.5">
      {files.map(f => (
        <div key={f.id} className="flex items-center justify-between gap-2 px-2 py-1 border border-[#e2e8f0] rounded-xs bg-white">
          <a href={f.dataUrl || f.url} target="_blank" rel="noreferrer" className="text-[#0d9488] font-medium truncate hover:underline">{f.name}</a>
          {!disabled && <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter(x => x.id !== f.id))} className="text-rose-600 hover:text-rose-800"><Trash2 className="w-3.5 h-3.5" /></button>}
        </div>
      ))}
      {!disabled && (
        <>
          <input ref={ref} type="file" accept="image/*,.pdf,.doc,.docx" className="hidden" onChange={e => add(e.target.files)} />
          <button type="button" onClick={() => ref.current?.click()} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-dashed border-[#0d9488] text-[#0d9488] rounded-xs font-semibold hover:bg-teal-50">
            <UploadCloud className="w-3.5 h-3.5" /> {files.length ? 'Add another file' : 'Upload file'}
          </button>
        </>
      )}
      {error && <p className="text-rose-700">{error}</p>}
    </div>
  );
};

/**
 * The new-arrival checklist as a form: yes/no checks, choices (GP surgery and welfare officer come from the app's own data),
 * typed details and file uploads. Every item is mandatory. Save keeps progress; when it is 100% the Service User is onboarded.
 */
export const ArrivalOnboardingModal: React.FC<Props> = ({ person, onboarding, actorName, gpPractices, welfareOfficers, onClose, onSave }) => {
  const [draft, setDraft] = useState<ArrivalOnboarding>(() => {
    const base = { ...emptyOnboarding(), ...(onboarding || {}) };
    return {
      ...base,
      values: onboardingPrefill({ aspenCard: person.aspenCard, contactNumber: person.contactNumber, email: person.email, dietary: person.dietary, name: person.name }, base),
      files: { ...(base.files || {}) }
    };
  });
  const [saving, setSaving] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const progress = onboardingProgress(draft);
  const done = !!draft.completedAt;
  const setValue = (key: string, v: string) => setDraft(d => ({ ...d, values: { ...(d.values || {}), [key]: v } }));
  const setFiles = (key: string, f: OnboardingAttachment[]) => setDraft(d => ({ ...d, files: { ...(d.files || {}), [key]: f } }));

  const sections = useMemo(() => {
    const order: string[] = [];
    ONBOARDING_FIELDS.forEach(f => { if (!order.includes(f.section)) order.push(f.section); });
    return order.map(s => ({ title: s, fields: ONBOARDING_FIELDS.filter(f => f.section === s) }));
  }, []);

  const choices = (f: OnboardingField): string[] => {
    const base = f.dynamic === 'gpSurgery' ? gpPractices : f.dynamic === 'welfareOfficer' ? welfareOfficers : (f.options || []);
    const current = String(draft.values?.[f.key] || '');
    return current && !base.includes(current) ? [current, ...base] : base;
  };

  const save = async () => {
    const res = saveOnboarding(draft, actorName, new Date().toISOString());
    setShowProblems(true);
    setSaving(true);
    try { await onSave(res.value, res.complete); } finally { setSaving(false); }
  };

  const renderInput = (f: OnboardingField) => {
    const v = String(draft.values?.[f.key] || '');
    if (f.kind === 'file') return <FileField files={draft.files?.[f.key] || []} disabled={false} actor={actorName} onChange={files => setFiles(f.key, files)} />;
    if (f.kind === 'yesno') {
      return (
        <div className="flex gap-2">
          {[YES, NO].map(o => (
            <label key={o} className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-xs cursor-pointer font-semibold ${v === o ? (o === YES ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800') : 'bg-white border-[#cbd5e1] text-[#475569]'}`}>
              <input type="radio" className="sr-only" name={`ob-${f.key}`} checked={v === o} onChange={() => setValue(f.key, o)} /> {o}
            </label>
          ))}
        </div>
      );
    }
    if (f.kind === 'select') {
      const list = choices(f);
      // GP surgery can also be typed when the practice is not known yet
      if (f.dynamic === 'gpSurgery') {
        const id = `ob-list-${f.key}`;
        return (<><input className={inputCls} list={id} value={v} onChange={e => setValue(f.key, e.target.value)} placeholder="Choose or type the practice" /><datalist id={id}>{list.map(o => <option key={o} value={o} />)}</datalist></>);
      }
      return (
        <select className={inputCls} value={v} onChange={e => setValue(f.key, e.target.value)}>
          <option value="">Select...</option>
          {list.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    }
    return <input className={inputCls} value={v} onChange={e => setValue(f.key, e.target.value)} />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Onboarding checklist">
      <div className="bg-white rounded-xs shadow-xl border border-[#cbd5e1] max-w-3xl w-full max-h-[94vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#e2e8f0] bg-[#faf9f8]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1e293b] flex items-center gap-2"><ClipboardCheck className="w-4 h-4 text-[#0d9488]" /> New arrival onboarding checklist</h2>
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

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {sections.map(sec => (
            <section key={sec.title}>
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569] mb-2 border-b border-[#e2e8f0] pb-1">{sec.title}</h3>
              <div className="space-y-3">
                {sec.fields.map(f => {
                  const skipped = isSkipped(f, draft);
                  const problem = fieldProblem(f, draft);
                  return (
                    <div key={f.key} className={`grid grid-cols-1 sm:grid-cols-[14rem_1fr] gap-x-4 gap-y-1 items-start ${skipped ? 'opacity-50' : ''}`}>
                      <div>
                        <div className="font-semibold text-[#1e293b] flex items-center gap-1">
                          {f.label} {!skipped && <span className="text-rose-600">*</span>}
                          {!skipped && !problem && <Check className="w-3.5 h-3.5 text-emerald-600" aria-label="Done" />}
                        </div>
                        {f.hint && <div className="text-[11px] text-[#64748b]">{f.hint}</div>}
                        {skipped && <div className="text-[11px] text-[#64748b]">Not needed (no GP registration wanted).</div>}
                      </div>
                      <div>
                        {!skipped && renderInput(f)}
                        {showProblems && problem && !skipped && <p className="mt-1 text-rose-700">{problem}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-[#e2e8f0] flex items-center justify-between gap-2 bg-[#faf9f8]">
          <span className="text-[11px] text-[#64748b]">{done ? 'This checklist is complete. Changing an item so it is incomplete returns the Service User to Draft.' : 'Save progress any time. The Service User is onboarded when every item is complete.'}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-[#cbd5e1] rounded-xs text-xs font-semibold text-[#475569] hover:bg-white">Cancel</button>
            <button type="button" onClick={save} disabled={saving} className="px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold disabled:opacity-60">{saving ? 'Saving...' : 'Save checklist'}</button>
          </div>
        </div>
      </div>
    </div>
  );
};
