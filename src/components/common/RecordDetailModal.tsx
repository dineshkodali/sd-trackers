import React, { useEffect, useMemo } from 'react';
import { IconX as X, IconEye as Eye, IconExternalLink as ExternalLink, IconPaperclip as Paperclip } from '@tabler/icons-react';
import { buildFullExportColumns, exportCellValue } from '../../utils/fullRecordExport';
import { openStoredDocument } from '../../utils/openStoredDocument';

interface ChecklistItem {
  questionText?: string;
  question?: string;
  response?: string;
  comment?: string;
  section?: string;
}

export interface RecordDetailModalProps {
  title: string;
  subtitle?: string;
  record: any;
  onClose: () => void;
  /** Optional shortcut to the record's own page (kept as a secondary action). */
  openPage?: { label: string; onClick: () => void };
}

/**
 * Read-only view of one saved record - every field the form captured, any checklist answers and attached
 * files (previewed on the page) - so a record can be read without leaving the page you are on.
 */
export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({ title, subtitle, record, onClose, openPage }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const fields = useMemo(() => {
    const cols = buildFullExportColumns([record], [], { skipKeys: ['items'] });
    return cols
      .filter(c => !c.id.endsWith('__attachments'))
      .map(c => ({ label: c.label, value: exportCellValue(record, c.id) }))
      .filter(f => f.value !== '');
  }, [record]);

  const checklist: ChecklistItem[] = Array.isArray(record?.items)
    ? record.items.filter((i: any) => i && (i.questionText || i.question))
    : [];

  let attachments: any[] = [];
  const rawAtt = record?.attachments;
  if (Array.isArray(rawAtt)) attachments = rawAtt;
  else if (typeof rawAtt === 'string' && rawAtt.trim().startsWith('[')) {
    try {
      attachments = JSON.parse(rawAtt);
    } catch {
      attachments = [];
    }
  }
  attachments = attachments.filter(a => a && typeof a === 'object' && (a.dataUrl || a.url));

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="px-4 py-3 border-b border-[#e1dfdd] bg-[#f8f9fa] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#242424] truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-[#605e5c] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {openPage && (
              <button
                type="button"
                onClick={openPage.onClick}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white hover:bg-[#edebe9] text-[#0f766e] border border-[#99f6e4] rounded-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{openPage.label}</span>
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1 text-neutral-500 hover:text-neutral-800 rounded" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {fields.length === 0 && checklist.length === 0 ? (
            <p className="text-neutral-400 italic">No details were saved on this record.</p>
          ) : (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {fields.map(f => (
                <div key={f.label} className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-[#605e5c]">{f.label}</dt>
                  <dd className="mt-0.5 text-[#242424] whitespace-pre-wrap break-words">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {checklist.length > 0 && (
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wide text-[#605e5c] mb-1.5">Checklist</h4>
              <div className="border border-[#edebe9] rounded-xs divide-y divide-[#f3f2f1]">
                {checklist.map((i, idx) => (
                  <div key={idx} className="px-3 py-2 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[#242424]">{i.questionText || i.question}</p>
                      {i.comment && <p className="text-[11px] text-[#605e5c] mt-0.5">{i.comment}</p>}
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded border ${
                        i.response === 'Yes'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : i.response === 'No'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                      }`}
                    >
                      {i.response || '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {attachments.length > 0 && (
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wide text-[#605e5c] mb-1.5 flex items-center gap-1">
                <Paperclip className="w-3 h-3" /> Attached files
              </h4>
              <div className="flex flex-wrap gap-2">
                {attachments.map((a, idx) => (
                  <button
                    key={a.id || idx}
                    type="button"
                    onClick={() => openStoredDocument(a.dataUrl || a.url, a.name || a.fileName)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-neutral-50 hover:bg-teal-50 border border-neutral-200 hover:border-teal-300 rounded text-xs text-neutral-800"
                  >
                    <span className="truncate max-w-[220px] font-medium">{a.name || a.fileName || 'File'}</span>
                    <Eye className="w-3.5 h-3.5 text-neutral-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
