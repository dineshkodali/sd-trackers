/**
 * Cleans text typed or pasted into forms (browser) and arriving at the write API (server). Plain TypeScript, no imports.
 * - control characters are removed (tab, line feed and carriage return stay)
 * - <script> and <style> elements, and inline event handlers, are removed
 * - javascript:, vbscript: and data:text/html links are emptied
 * - with `stripTags`, every HTML tag is removed (plain form fields); the server keeps ordinary markup so stored documents survive
 * - leading and trailing spaces are trimmed
 * Attachment data URLs (images, PDFs, Word, Excel) are never touched.
 */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_BLOCK = /<\s*(script|style)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;
const OPEN_SCRIPT = /<\s*(script|style)\b[^>]*>?/gi;
const EVENT_HANDLER = /\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const ANY_TAG = /<\/?[a-z][^>]*>/gi;
const UNSAFE_LINK = /^\s*(javascript|vbscript):|^\s*data:text\/html/i;

export interface SanitizeOptions { stripTags?: boolean }

export function sanitizeText(value: string, opts: SanitizeOptions = {}): string {
  if (/^data:(?!text\/html)/i.test(value)) return value;
  let out = value.replace(CONTROL, '').replace(SCRIPT_BLOCK, '').replace(OPEN_SCRIPT, '').replace(EVENT_HANDLER, '');
  if (opts.stripTags) out = out.replace(ANY_TAG, '');
  if (UNSAFE_LINK.test(out)) return '';
  return out.trim();
}

/** Cleans every string inside a record, including nested objects and lists. Returns a new value. */
export function sanitizeRecord<T>(value: T, opts: SanitizeOptions = {}): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return sanitizeText(v, opts);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
    }
    return v;
  };
  return walk(value) as T;
}
