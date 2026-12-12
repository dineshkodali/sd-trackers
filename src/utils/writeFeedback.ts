/**
 * A delete or save that the database refused must never look as if it worked (the record would come back on reload).
 * Returns true when the write succeeded; otherwise tells the user why and returns false so the caller can stop.
 */
export function ensureDone(res: { success?: boolean; error?: string } | null | undefined, what: string): boolean {
  if (res && res.success !== false) return true;
  const why = res?.error ? `: ${res.error}` : '.';
  if (typeof window !== 'undefined') window.alert(`${what} did not go through, so nothing was changed${why}`);
  return false;
}
