import React, { useEffect, useMemo, useRef, useState } from 'react';
import { openStoredDocument } from '../../utils/openStoredDocument';
import { IconCloudUpload as UploadCloud, IconTrash as Trash2, IconCircleCheck as Check, IconPlus as Plus } from '@tabler/icons-react';
import {
  YES, NO, fieldProblem, isSkipped, newCustomItem, customItemProblem,
  type ArrivalOnboarding, type OnboardingAttachment, type OnboardingField, type CustomOnboardingItem
} from '../../utils/arrivalOnboarding';

export const inputCls = 'w-full px-2.5 py-1.5 border border-[#cbd5e1] rounded-xs text-xs bg-white focus:border-[#0d9488] outline-hidden disabled:bg-[#f1f5f9]';
const MAX_FILE_BYTES = 8 * 1024 * 1024;

/** Opens an uploaded file in the app. A plain link to its data: URL is blocked by the browser. */
export const AttachmentLink: React.FC<{ file: OnboardingAttachment; className?: string }> = ({ file, className }) => (
  <button type="button" onClick={() => openStoredDocument(file.dataUrl || file.url, file.name)} className={`text-left cursor-pointer ${className || ''}`} title="Open file">
    {file.name}
  </button>
);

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
          <AttachmentLink file={f} className="text-[#0d9488] font-medium truncate hover:underline" />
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


interface FieldsProps {
  fields: OnboardingField[];
  draft: ArrivalOnboarding;
  onChange: (next: ArrivalOnboarding) => void;
  actorName: string;
  gpPractices: string[];
  /** No longer used: the welfare officer is the logged-in user. */
  welfareOfficers?: string[];
  showProblems: boolean;
  /** The name on the Service User profile; the "Service User name" item is locked to it. */
  profileName?: string;
  /** Show the "add your own item" section (title + text, or title + files). */
  allowCustom?: boolean;
}

/** The checklist items grouped by section: yes/no, choices, typed details and file uploads. Controlled by `draft`. */
export const OnboardingFormFields: React.FC<FieldsProps> = ({ fields, draft, onChange, actorName, gpPractices, showProblems, profileName, allowCustom = true }) => {
  const setValue = (key: string, v: string) => onChange({ ...draft, values: { ...(draft.values || {}), [key]: v } });
  const setFiles = (key: string, f: OnboardingAttachment[]) => onChange({ ...draft, files: { ...(draft.files || {}), [key]: f } });

  const sections = useMemo(() => {
    const order: string[] = [];
    fields.forEach(f => { if (!order.includes(f.section)) order.push(f.section); });
    return order.map(sec => ({ title: sec, fields: fields.filter(f => f.section === sec) }));
  }, [fields]);

  // The welfare officer is the logged-in user, locked
  useEffect(() => {
    if (fields.some(f => f.lockedToUser) && draft.values?.welfareOfficerName !== actorName) setValue('welfareOfficerName', actorName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actorName, fields]);

  useEffect(() => {
    if (profileName && fields.some(f => f.lockedToProfile) && draft.values?.suName !== profileName) setValue('suName', profileName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileName, fields]);

  const choices = (f: OnboardingField): string[] => {
    const base = f.dynamic === 'gpSurgery' ? gpPractices : (f.options || []);
    const current = String(draft.values?.[f.key] || '');
    return current && !base.includes(current) ? [current, ...base] : base;
  };

  const renderInput = (f: OnboardingField) => {
    const v = String(draft.values?.[f.key] || '');
    if (f.lockedToProfile && profileName) return <input className={inputCls} value={profileName} disabled readOnly aria-label={f.label} />;
    if (f.lockedToUser) return <input className={inputCls} value={actorName} disabled readOnly aria-label={f.label} />;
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
    <div className="space-y-5 text-xs">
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
      {allowCustom && (
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569] mb-2 border-b border-[#e2e8f0] pb-1">Extra items (optional)</h3>
          <div className="space-y-3">
            {(draft.custom || []).map(item => {
              const problem = customItemProblem(item);
              const update = (patch: Partial<CustomOnboardingItem>) => onChange({ ...draft, custom: (draft.custom || []).map(i => i.id === item.id ? { ...i, ...patch } : i) });
              return (
                <div key={item.id} className="border border-[#e2e8f0] rounded-xs p-3 space-y-2 bg-[#faf9f8]">
                  <div className="flex gap-2">
                    <input className={inputCls} value={item.title} onChange={e => update({ title: e.target.value })} placeholder={item.kind === 'file' ? 'Title of the document, e.g. Proof of address' : 'Title, e.g. Allergy details'} aria-label="Extra item title" />
                    <button type="button" onClick={() => onChange({ ...draft, custom: (draft.custom || []).filter(i => i.id !== item.id) })} className="px-2 text-rose-600 hover:text-rose-800" aria-label="Remove extra item"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  {item.kind === 'file'
                    ? <FileField files={item.files || []} disabled={false} actor={actorName} onChange={files => update({ files })} />
                    : <textarea className={inputCls} rows={2} value={item.text || ''} onChange={e => update({ text: e.target.value })} placeholder="Text" aria-label="Extra item text" />}
                  {showProblems && problem && <p className="text-rose-700">{problem}</p>}
                </div>
              );
            })}
            <div className="flex gap-2">
              <button type="button" onClick={() => onChange({ ...draft, custom: [...(draft.custom || []), newCustomItem('text')] })} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-dashed border-[#0d9488] text-[#0d9488] rounded-xs font-semibold hover:bg-teal-50"><Plus className="w-3.5 h-3.5" /> Add text field</button>
              <button type="button" onClick={() => onChange({ ...draft, custom: [...(draft.custom || []), newCustomItem('file')] })} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-dashed border-[#0d9488] text-[#0d9488] rounded-xs font-semibold hover:bg-teal-50"><Plus className="w-3.5 h-3.5" /> Add file upload</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
