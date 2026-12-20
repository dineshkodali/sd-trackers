import React, { useState, useRef } from 'react';
import { IconPaperclip as Paperclip, IconCloudUpload as UploadCloud, IconFileText as FileText, IconPhoto as ImageIcon, IconDownload as Download, IconTrash as Trash2, IconEye as Eye, IconFileSpreadsheet as FileSpreadsheet } from '@tabler/icons-react';
import { RecordAttachment } from '../../types';
import { useApp } from '../../context/AppContext';
import { openStoredDocument, downloadStoredDocument } from '../../utils/openStoredDocument';

interface AttachmentsSectionProps {
  attachments?: RecordAttachment[];
  onChange?: (attachments: RecordAttachment[]) => void;
  readOnly?: boolean;
  title?: string;
  entityName?: string;
  allowUpload?: boolean;
}

export const AttachmentsSection: React.FC<AttachmentsSectionProps> = ({
  attachments = [],
  onChange,
  readOnly = false,
  title = 'Proof & Document Attachments',
  entityName = 'Record',
  allowUpload = true
}) => {
  const { currentUserRole, currentUserName, canManageFiles, requestConfirmation, closeConfirmation } = useApp();
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasFullCrud = canManageFiles();
  // If allowUpload is true (e.g. form modals), users can attach and manage files in the active form.
  const canUpload = !readOnly && !!onChange && (allowUpload || hasFullCrud);
  const canDelete = !readOnly && !!onChange && (allowUpload || hasFullCrud);

  const handleProcessFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || !onChange) return;

    // Files travel inside the saved record, so very large ones would make the save fail. Say so up front.
    const MAX_FILE_BYTES = 8 * 1024 * 1024;
    const allFiles = Array.from(files);
    const tooBig = allFiles.filter(f => f.size > MAX_FILE_BYTES);
    if (tooBig.length > 0) {
      alert(`These files are over 8 MB and were not attached: ${tooBig.map(f => f.name).join(', ')}. Please compress them or split them into smaller files.`);
    }
    const filesArr = allFiles.filter(f => f.size <= MAX_FILE_BYTES);
    if (filesArr.length === 0) return;
    let pendingCount = filesArr.length;
    const added: RecordAttachment[] = [];

    filesArr.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const fileContent = reader.result as string;
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          dataUrl: fileContent,
          uploadedBy: currentUserName || currentUserRole,
          uploadedAt: new Date().toISOString()
        });
        pendingCount -= 1;
        if (pendingCount === 0) {
          onChange([...attachments, ...added]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!canUpload) return;
    handleProcessFiles(e.dataTransfer.files);
  };

  const handleDownload = (att: RecordAttachment) => {
    const source = att.dataUrl || att.url;
    if (source) void downloadStoredDocument(source, att.name);
  };

  const handleDelete = (attId: string, attName: string) => {
    if (!canDelete || !onChange) return;
    requestConfirmation({
      title: 'Remove Attachment',
      message: `Are you sure you want to delete the file "${attName}" from this ${entityName}? This action cannot be undone.`,
      confirmLabel: 'Delete File',
      isDanger: true,
      onConfirm: () => {
        onChange(attachments.filter(a => a.id !== attId));
        closeConfirmation();
      }
    });
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const isImage = (type: string, name: string) => {
    return type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(name);
  };

  const getFileBadge = (type: string, name: string) => {
    const lower = name.toLowerCase();
    if (isImage(type, name)) return { label: 'IMAGE', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    if (lower.endsWith('.pdf') || type.includes('pdf')) return { label: 'PDF', color: 'bg-red-50 text-red-700 border-red-200' };
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || type.includes('spreadsheet') || type.includes('excel')) return { label: 'EXCEL', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    if (lower.endsWith('.docx') || lower.endsWith('.doc') || type.includes('word')) return { label: 'WORD', color: 'bg-blue-50 text-blue-700 border-blue-200' };
    return { label: 'DOC', color: 'bg-neutral-50 text-neutral-700 border-neutral-200' };
  };

  return (
    <div className="space-y-3 bg-white border border-[#e1dfdd] rounded-xs p-4 shadow-xs">
      <div className="flex items-center justify-between border-b border-[#edebe9] pb-2.5">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-[#0d9488]" />
          <h4 className="text-xs font-semibold text-[#242424]">{title}</h4>
          <span className="text-[10px] bg-[#f3f8fd] text-[#0f766e] font-bold px-1.5 py-0.5 rounded">
            {attachments.length} {attachments.length === 1 ? 'file' : 'files'}
          </span>
        </div>
        <div className="text-[11px] text-[#605e5c]">
          {hasFullCrud ? (
            <span className="text-emerald-700 font-medium">Full File Management (Admins & RMs)</span>
          ) : (
            <span className="text-neutral-500">File Attachment Permitted</span>
          )}
        </div>
      </div>

      {/* Upload Zone (if user has permission to upload) */}
      {canUpload && (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xs p-3 text-center cursor-pointer transition-colors ${
            dragOver ? 'border-[#0d9488] bg-[#f3f8fd]' : 'border-[#c8c6c4] hover:border-[#0d9488] bg-[#faf9f8]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.xlsx,.xls,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/msword,application/vnd.ms-excel"
            className="hidden"
            onChange={e => handleProcessFiles(e.target.files)}
          />
          <div className="flex flex-col items-center justify-center gap-1">
            <UploadCloud className="w-5 h-5 text-[#0d9488]" />
            <div className="text-xs font-medium text-[#242424]">
              Click or drag & drop files (single or multiple)
            </div>
            <div className="text-[10px] text-neutral-500 font-medium">
              Accepts: PDF (.pdf), Word (.docx), Excel (.xlsx), Images (.png, .jpeg)
            </div>
          </div>
        </div>
      )}

      {/* Attachments List */}
      {attachments.length === 0 ? (
        <div className="text-center py-4 text-xs text-neutral-400 italic">
          No files or proofs attached to this record yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {attachments.map(att => {
            const isImg = isImage(att.type, att.name);
            const badge = getFileBadge(att.type, att.name);
            return (
              <div
                key={att.id}
                className="flex items-center justify-between p-2.5 bg-[#faf9f8] border border-[#edebe9] rounded-xs hover:border-[#8a8886] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isImg ? (
                    <div className="w-8 h-8 rounded shrink-0 overflow-hidden bg-neutral-200 border border-neutral-300 flex items-center justify-center">
                      {att.dataUrl ? (
                        <img src={att.dataUrl} alt={att.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-neutral-500" />
                      )}
                    </div>
                  ) : badge.label === 'PDF' ? (
                    <div className="w-8 h-8 rounded shrink-0 bg-red-50 text-red-700 flex items-center justify-center border border-red-200">
                      <FileText className="w-4 h-4" />
                    </div>
                  ) : badge.label === 'EXCEL' ? (
                    <div className="w-8 h-8 rounded shrink-0 bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded shrink-0 bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-[#242424] truncate" title={att.name}>
                        {att.name}
                      </p>
                      <span className={`text-[9px] font-bold px-1 py-0.2 rounded border ${badge.color}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#605e5c]">
                      {formatFileSize(att.size)} • {att.uploadedBy} • {att.uploadedAt ? att.uploadedAt.slice(0, 10) : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {/* View on Same Page */}
                  <button
                    type="button"
                    onClick={() => openStoredDocument(att.dataUrl || att.url, att.name, canUpload ? (edited => onChange!([...attachments, {
                      id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                      name: edited.fileName, size: edited.size, type: edited.type, dataUrl: edited.dataUrl,
                      uploadedBy: currentUserName || currentUserRole, uploadedAt: new Date().toISOString()
                    }])) : undefined)}
                    className="p-1.5 text-[#0d9488] hover:bg-[#edebe9] rounded"
                    title="Preview"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>

                  {/* Download */}
                  <button
                    type="button"
                    onClick={() => handleDownload(att)}
                    className="p-1.5 text-neutral-600 hover:bg-[#edebe9] rounded"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>

                  {/* Delete (Admins & RMs only) */}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        handleDelete(att.id, att.name);
                      }}
                      className="p-1.5 text-[#a4262c] hover:bg-red-50 rounded transition-colors"
                      title="Delete File"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};
