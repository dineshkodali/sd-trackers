import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { countUnread, lastSeenFor, type SeenMap } from '../utils/unreadBadges';

const storageKey = (userKey: string) => `sd_nav_seen_${userKey}`;

function load(userKey: string): SeenMap {
  try {
    const raw = localStorage.getItem(storageKey(userKey));
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') return parsed as SeenMap;
  } catch { /* unreadable storage: start fresh */ }
  // First use on this device: everything that exists now is already "seen".
  const fresh: SeenMap = { __since: new Date().toISOString() };
  try { localStorage.setItem(storageKey(userKey), JSON.stringify(fresh)); } catch { /* private mode */ }
  return fresh;
}

/**
 * Menu badges that mean "new or changed since you last opened this page".
 * Opening a page clears its badge; so does leaving it, so records that arrive while it is open are not counted
 * as new once the person navigates away.
 */
export function useUnreadBadges(userKey: string | undefined, activePage: string, me: Array<string | undefined | null>) {
  const key = userKey || 'anonymous';
  const [seen, setSeen] = useState<SeenMap>(() => load(key));
  const keyRef = useRef(key);

  // A different person signed in on this device: use their own read state.
  useEffect(() => {
    if (keyRef.current !== key) {
      keyRef.current = key;
      setSeen(load(key));
    }
  }, [key]);

  const markSeen = useCallback((...pages: string[]) => {
    if (pages.length === 0) return;
    setSeen(prev => {
      const now = new Date().toISOString();
      const next = { ...prev };
      for (const p of pages) next[p] = now;
      try { localStorage.setItem(storageKey(keyRef.current), JSON.stringify(next)); } catch { /* storage full or blocked */ }
      return next;
    });
  }, []);

  // Opening a page reads it; leaving it reads it again, covering anything that arrived meanwhile.
  const previousPage = useRef<string | null>(null);
  useEffect(() => {
    const leaving = previousPage.current;
    previousPage.current = activePage;
    markSeen(...(leaving && leaving !== activePage ? [leaving, activePage] : [activePage]));
  }, [activePage, markSeen]);

  const meKey = me.join('|');
  const unread = useCallback(
    (page: string, records: any[] | undefined | null, filter?: (r: any) => boolean): number => {
      if (page === activePage) return 0;
      const list = filter && records ? records.filter(filter) : records;
      return countUnread(list, lastSeenFor(seen, page), me);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seen, activePage, meKey]
  );

  return useMemo(() => ({ unread, markSeen }), [unread, markSeen]);
}
