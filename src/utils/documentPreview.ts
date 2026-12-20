/**
 * In-app document preview bridge.
 *
 * `openStoredDocument` (and every file button that uses it) asks for a preview here instead of
 * opening a new tab or downloading. A single <DocumentPreviewHost /> mounted in the app shell listens
 * and shows the file in a modal on the same page. If no host is mounted the request is not
 * handled and callers fall back to their older open/download behaviour.
 */
export interface DocumentPreviewRequest {
  url: string;
  name: string;
  /** When given, an edited Word / Excel file can be saved back to the record (as a new file named in `fileName`). */
  onSave?: (edited: { dataUrl: string; fileName: string; size: number; type: string }) => void;
}

type Listener = (request: DocumentPreviewRequest) => void;
const listeners = new Set<Listener>();

export function subscribeToDocumentPreview(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Returns true when a preview host took the request. */
export function requestDocumentPreview(url: string, name: string, onSave?: DocumentPreviewRequest['onSave']): boolean {
  if (listeners.size === 0) return false;
  listeners.forEach(l => l({ url, name, onSave }));
  return true;
}
