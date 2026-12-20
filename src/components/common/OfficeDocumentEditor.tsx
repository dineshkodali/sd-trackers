import React, { useEffect, useRef, useState } from 'react';
import { IconDeviceFloppy as Save, IconLoader2 as Loader, IconPencil as Pencil } from '@tabler/icons-react';
import {
  readWorkbook, writeWorkbook, readWordAsHtml, writeWordFromHtml, blobToDataUrl, type SheetGrid
} from '../../utils/officeDocuments';

interface Props {
  kind: 'excel' | 'word';
  bytes: ArrayBuffer;
  fileName: string;
  /** Present when the file belongs to a record that can take a new file. */
  onSave?: (edited: { dataUrl: string; fileName: string; size: number; type: string }) => void;
}

const editedName = (name: string, ext: string) => `${name.replace(/\.[^.]+$/, '')} (edited).${ext}`;

/** Shows a Word or Excel file on the page and lets the user change it, without downloading. */
export const OfficeDocumentEditor: React.FC<Props> = ({ kind, bytes, fileName, onSave }) => {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [sheets, setSheets] = useState<SheetGrid[]>([]);
  const [active, setActive] = useState(0);
  const [html, setHtml] = useState('');
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    (async () => {
      try {
        if (kind === 'excel') { const s = await readWorkbook(bytes); if (!cancelled) setSheets(s); }
        else { const h = await readWordAsHtml(bytes); if (!cancelled) setHtml(h); }
        if (!cancelled) setState('ready');
      } catch { if (!cancelled) setState('error'); }
    })();
    return () => { cancelled = true; };
  }, [kind, bytes]);

  // Word: put the text in once (React must not re-render it while the user types)
  useEffect(() => {
    if (kind === 'word' && state === 'ready' && pageRef.current) pageRef.current.innerHTML = html;
  }, [kind, state, html]);

  const setCell = (r: number, c: number, v: string) => {
    setDirty(true); setSaved(false);
    setSheets(prev => prev.map((s, i) => i !== active ? s : { ...s, rows: s.rows.map((row, ri) => ri !== r ? row : row.map((cell, ci) => ci === c ? v : cell)) }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const blob = kind === 'excel'
        ? await writeWorkbook(sheets)
        : await writeWordFromHtml(pageRef.current?.innerHTML || '');
      const ext = kind === 'excel' ? 'xlsx' : 'docx';
      const dataUrl = await blobToDataUrl(blob);
      const out = { dataUrl, fileName: editedName(fileName, ext), size: blob.size, type: blob.type };
      if (onSave) onSave(out);
      else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = out.fileName; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      }
      setDirty(false); setSaved(true);
    } finally { setSaving(false); }
  };

  if (state === 'loading') return <div className="flex items-center gap-2 text-xs text-[#605e5c]"><Loader className="w-4 h-4 animate-spin" /> Opening document...</div>;
  if (state === 'error') return <p className="text-sm text-[#605e5c] p-8">This file could not be read. Use Download to open it on your device.</p>;

  const sheet = sheets[active];
  return (
    <div className="w-full h-full flex flex-col bg-white">
      <div className="px-3 py-1.5 border-b border-[#e1dfdd] bg-[#faf9f8] flex items-center gap-2 text-xs">
        {kind === 'word' && (
          <button type="button" onClick={() => setEditing(e => !e)} className={`flex items-center gap-1 px-2 py-1 border rounded-xs font-semibold ${editing ? 'bg-teal-50 border-teal-300 text-teal-800' : 'bg-white border-[#d1d1d1] text-[#323130]'}`}>
            <Pencil className="w-3.5 h-3.5" /> {editing ? 'Editing' : 'Edit'}
          </button>
        )}
        {(kind === 'excel' || editing) && (
          <button type="button" disabled={!dirty || saving} onClick={() => void save()} className="flex items-center gap-1 px-2 py-1 bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-40 text-white rounded-xs font-semibold">
            {saving ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} {onSave ? 'Save as edited copy' : 'Save a copy'}
          </button>
        )}
        <span className="text-[#605e5c]">
          {saved ? 'Saved: the original file is kept and the edited copy is added next to it.' : kind === 'excel' ? 'Click a cell to change it. Colours and formulas are saved as plain values.' : editing ? 'Type to change the text. Pictures and complex layout are simplified when saved.' : 'Click Edit to change this document.'}
        </span>
      </div>
      {kind === 'excel' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="border-collapse text-xs">
              <tbody>
                {sheet?.rows.map((row, r) => (
                  <tr key={r}>
                    <th className="sticky left-0 bg-[#f3f2f1] border border-[#e1dfdd] px-1.5 text-[10px] text-[#605e5c] font-normal">{r + 1}</th>
                    {row.map((cell, c) => (
                      <td key={c} className="border border-[#e1dfdd] p-0">
                        <input value={cell} onChange={e => setCell(r, c, e.target.value)} aria-label={`Row ${r + 1} column ${c + 1}`} className="min-w-[90px] w-full px-1.5 py-1 bg-transparent outline-none focus:bg-teal-50" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sheets.length > 1 && (
            <div className="flex gap-1 px-2 py-1 border-t border-[#e1dfdd] bg-[#faf9f8] overflow-x-auto">
              {sheets.map((s, i) => (
                <button key={s.name} type="button" onClick={() => setActive(i)} className={`px-2.5 py-1 text-xs rounded-xs border ${i === active ? 'bg-white border-teal-500 font-semibold text-teal-800' : 'border-transparent text-[#323130] hover:bg-[#edebe9]'}`}>{s.name}</button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto bg-[#f0f2f5] p-4">
          <div
            ref={pageRef}
            contentEditable={editing}
            suppressContentEditableWarning
            onInput={() => { setDirty(true); setSaved(false); }}
            className={`max-w-3xl mx-auto bg-white shadow-sm border border-[#e1dfdd] p-8 min-h-full text-sm text-[#242424] leading-relaxed outline-none [&_table]:border-collapse [&_td]:border [&_td]:border-[#d1d1d1] [&_td]:px-2 [&_th]:border [&_th]:border-[#d1d1d1] [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-2 ${editing ? 'ring-2 ring-teal-300' : ''}`}
          />
        </div>
      )}
    </div>
  );
};
