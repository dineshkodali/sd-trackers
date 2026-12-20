import React, { useEffect, useState } from 'react';
import { IconX as X, IconDownload as Download, IconFileText as FileText, IconLoader2 as Loader } from '@tabler/icons-react';
import { subscribeToDocumentPreview, type DocumentPreviewRequest } from '../../utils/documentPreview';
import { OfficeDocumentEditor } from './OfficeDocumentEditor';
import { prepareDocumentForPreview, downloadStoredDocument, type PreparedDocument } from '../../utils/openStoredDocument';

/**
 * Shows any uploaded document on the same page. Mounted once in the app shell: every file
 * button that calls openStoredDocument() lands here instead of opening a new tab / downloading.
 * Never displays the file's link.
 */
export const DocumentPreviewHost: React.FC = () => {
  const [request, setRequest] = useState<DocumentPreviewRequest | null>(null);
  const [doc, setDoc] = useState<PreparedDocument | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  useEffect(() => subscribeToDocumentPreview(r => setRequest(r)), []);

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    let created: PreparedDocument | null = null;
    setState('loading');
    setDoc(null);
    prepareDocumentForPreview(request.url, request.name).then(prepared => {
      if (cancelled) {
        if (prepared) URL.revokeObjectURL(prepared.objectUrl);
        return;
      }
      created = prepared;
      if (prepared) {
        setDoc(prepared);
        setState('idle');
      } else {
        setState('error');
      }
    });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created.objectUrl);
    };
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRequest(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request]);

  if (!request) return null;
  const close = () => setRequest(null);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-2 sm:p-4"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${request.name}`}
    >
      <div
        className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 border-b border-[#e1dfdd] bg-[#f8f9fa] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#0d9488] shrink-0" />
            <h3 className="text-sm font-semibold text-[#242424] truncate">{request.name}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void downloadStoredDocument(request.url, request.name)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white hover:bg-[#edebe9] text-[#323130] border border-[#d1d1d1] rounded-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
            <button type="button" onClick={close} className="p-1 text-neutral-500 hover:text-neutral-800 rounded" aria-label="Close preview">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 bg-[#f0f2f5] flex items-center justify-center overflow-auto">
          {state === 'loading' && (
            <div className="flex items-center gap-2 text-xs text-[#605e5c]">
              <Loader className="w-4 h-4 animate-spin" /> Loading preview...
            </div>
          )}
          {state === 'error' && (
            <div className="text-center p-8 max-w-sm">
              <FileText className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#242424]">This file cannot be shown here</p>
              <p className="text-xs text-[#605e5c] mt-1 mb-4">Use Download to open it on your device.</p>
              <button
                type="button"
                onClick={() => void downloadStoredDocument(request.url, request.name)}
                className="px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold"
              >
                Download
              </button>
            </div>
          )}
          {state === 'idle' && doc?.kind === 'image' && (
            <img src={doc.objectUrl} alt={request.name} className="max-w-full max-h-full object-contain p-3" />
          )}
          {state === 'idle' && doc?.kind === 'pdf' && (
            <iframe src={doc.objectUrl} title={request.name} className="w-full h-full bg-white border-0" />
          )}
          {state === 'idle' && doc?.kind === 'text' && (
            <pre className="w-full h-full overflow-auto bg-white p-4 text-xs text-[#242424] whitespace-pre-wrap break-words">{doc.text}</pre>
          )}
          {state === 'idle' && (doc?.kind === 'excel' || doc?.kind === 'word') && doc.bytes && (
            <OfficeDocumentEditor kind={doc.kind} bytes={doc.bytes} fileName={request.name} onSave={request.onSave} />
          )}
          {state === 'idle' && doc?.kind === 'other' && (
            <div className="text-center p-8 max-w-sm">
              <FileText className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#242424]">No preview for this file type</p>
              <p className="text-xs text-[#605e5c] mt-1 mb-4">This file type cannot be displayed in the browser.</p>
              <button
                type="button"
                onClick={() => void downloadStoredDocument(request.url, request.name)}
                className="px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold"
              >
                Download
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
