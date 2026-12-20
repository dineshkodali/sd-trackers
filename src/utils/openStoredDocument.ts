/**
 * Open a stored document (a data URL saved with the record, or a remote link) safely.
 *
 * The previous viewers wrote the URL into a same-origin popup with document.write, so a crafted fileUrl could
 * inject script that ran with the app's origin (and read the session token). Inline files are decoded into a
 * Blob and only an allow-listed, non-scriptable type is ever opened in the browser; everything else (Word, Excel,
 * CSV, unknown types) is downloaded instead, so every file the upload boxes accept can be opened.
 */
import { officeKindOf } from './officeDocuments.ts';
import { requestDocumentPreview, type DocumentPreviewRequest } from './documentPreview.ts';

const DATA_URL = /^data:([^;,]*)((?:;[^;,]*)*?);base64,([\s\S]*)$/i;

/** Types the browser may render itself. Never HTML, SVG or anything else that can run script. */
const VIEWABLE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf', 'text/plain']);

const TYPE_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain',
};

function resolveType(declared: string, fileName?: string): string {
  const mime = declared.trim().toLowerCase().replace('image/jpg', 'image/jpeg');
  if (VIEWABLE_TYPES.has(mime)) return mime;
  // Browsers report "" or application/octet-stream for types they do not know; the file name is the better hint.
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';
  if (!mime || mime === 'application/octet-stream') return TYPE_BY_EXTENSION[ext] || mime || 'application/octet-stream';
  return mime;
}

function download(href: string, fileName: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function decodeBase64(payload: string): Uint8Array | null {
  try {
    const binary = atob(payload.replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** True when the value can be opened: a base64 data URL or an http(s) link. */
export function isOpenableDocument(fileUrl?: string | null): boolean {
  if (!fileUrl) return false;
  return DATA_URL.test(fileUrl) || /^https?:\/\//i.test(fileUrl);
}

/** A short link worth copying: only real http(s) links. A saved file's base64 content is not a shareable link. */
export function isShareableLink(fileUrl?: string | null): boolean {
  return !!fileUrl && /^https?:\/\//i.test(fileUrl);
}

export function openStoredDocument(fileUrl: string | undefined | null, fileName?: string, onSave?: DocumentPreviewRequest['onSave']): void {
  if (!fileUrl) return;
  // Show it on the same page when the app shell's preview is mounted
  if (requestDocumentPreview(fileUrl, fileName || 'Document', onSave)) return;
  openOutsideApp(fileUrl, fileName);
}

/** Old behaviour: a viewable file opens in a new tab, anything else downloads. */
function openOutsideApp(fileUrl: string, fileName?: string): void {

  const inline = DATA_URL.exec(fileUrl);
  if (inline) {
    const bytes = decodeBase64(inline[3]);
    if (!bytes) return;
    const type = resolveType(inline[1], fileName);
    const viewable = VIEWABLE_TYPES.has(type);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: viewable ? type : 'application/octet-stream' }));
    if (viewable) {
      const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      // A blocked pop-up must not leave the user with a dead button: save the file instead.
      if (!opened) download(blobUrl, fileName || 'Document');
    } else {
      download(blobUrl, fileName || 'Document');
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(fileUrl, window.location.href);
  } catch {
    return;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
  // Open in a new tab: a cross-origin link ignores the download attribute and would replace the app page.
  const opened = window.open(parsed.href, '_blank', 'noopener,noreferrer');
  if (!opened) download(parsed.href, fileName || 'Document');
}

export interface PreparedDocument {
  kind: 'image' | 'pdf' | 'text' | 'excel' | 'word' | 'other';
  /** Blob URL the preview can show; revoke it with URL.revokeObjectURL when done. */
  objectUrl: string;
  mime: string;
  text?: string;
  /** Original file bytes (Word / Excel), read by the in-app editors. */
  bytes?: ArrayBuffer;
}

/** Turns a stored file (data URL or http(s) link) into something the in-app preview can show. */
export async function prepareDocumentForPreview(fileUrl: string, fileName?: string): Promise<PreparedDocument | null> {
  let bytes: Uint8Array | ArrayBuffer | null = null;
  let declared = '';
  const inline = DATA_URL.exec(fileUrl);
  if (inline) {
    bytes = decodeBase64(inline[3]);
    declared = inline[1];
  } else if (/^https?:\/\//i.test(fileUrl)) {
    try {
      const res = await fetch(fileUrl);
      if (!res.ok) return null;
      declared = res.headers.get('content-type')?.split(';')[0] || '';
      bytes = await res.arrayBuffer();
    } catch {
      return null; // blocked by the browser (CORS): the caller falls back to a new tab
    }
  }
  if (!bytes) return null;

  const mime = resolveType(declared, fileName);
  const viewable = VIEWABLE_TYPES.has(mime);
  const blob = new Blob([bytes as BlobPart], { type: viewable ? mime : 'application/octet-stream' });
  const objectUrl = URL.createObjectURL(blob);
  if (mime.startsWith('image/') && viewable) return { kind: 'image', objectUrl, mime };
  if (mime === 'application/pdf') return { kind: 'pdf', objectUrl, mime };
  if (mime === 'text/plain') {
    const text = (await blob.text()).slice(0, 200_000);
    return { kind: 'text', objectUrl, mime, text };
  }
  const office = officeKindOf(fileName, declared);
  if (office) return { kind: office, objectUrl, mime, bytes: await blob.arrayBuffer() };
  return { kind: 'other', objectUrl, mime };
}

/** Saves a stored file to the device (used by the preview's Download button). */
export async function downloadStoredDocument(fileUrl: string, fileName?: string): Promise<void> {
  const name = fileName || 'Document';
  if (DATA_URL.test(fileUrl)) {
    const prepared = await prepareDocumentForPreview(fileUrl, name);
    if (!prepared) return;
    download(prepared.objectUrl, name);
    setTimeout(() => URL.revokeObjectURL(prepared.objectUrl), 60_000);
    return;
  }
  const prepared = await prepareDocumentForPreview(fileUrl, name);
  if (prepared) {
    download(prepared.objectUrl, name);
    setTimeout(() => URL.revokeObjectURL(prepared.objectUrl), 60_000);
  } else {
    window.open(fileUrl, '_blank', 'noopener,noreferrer');
  }
}
