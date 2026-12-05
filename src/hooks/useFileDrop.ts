import { useCallback, useRef, useState } from 'react';
import type React from 'react';

interface Options {
  /** Ignore drops (read-only forms, uploads in progress). */
  disabled?: boolean;
  /** Take only the first dropped file. */
  single?: boolean;
}

/**
 * Drag-and-drop for any upload area. Spread `dropProps` on the element that should accept files and use `dragOver`
 * to highlight it. Dropping a file on a page area that does not accept it would otherwise make the browser navigate
 * to the file, so the default is always cancelled while files are dragged over a drop area.
 */
export function useFileDrop(onFiles: (files: File[]) => void, { disabled = false, single = false }: Options = {}) {
  const [dragOver, setDragOver] = useState(false);
  // dragenter / dragleave also fire for child elements, so count them instead of toggling on every event
  const depth = useRef(0);

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');

  const onDragEnter = useCallback((e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (disabled) return;
    depth.current += 1;
    setDragOver(true);
  }, [disabled]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
  }, [disabled]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setDragOver(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    depth.current = 0;
    setDragOver(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;
    onFiles(single ? files.slice(0, 1) : files);
  }, [disabled, single, onFiles]);

  return { dragOver, dropProps: { onDragEnter, onDragOver, onDragLeave, onDrop } };
}
