import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconSearch as Search, IconX as X, IconUser as User, IconLoader2 as Loader } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { suPropertyService } from '../../services/suPropertyService';
import type { ServiceUserMaster } from '../../types/masterData';
import { rankServiceUserMatches } from '../../utils/serviceUserSearch';

const CACHE_MS = 2 * 60 * 1000;

/**
 * Navbar search: type a Port / HO reference (or SU reference or name) and open that Service User's
 * profile straight away.
 */
export const GlobalSuSearch: React.FC = () => {
  const { canAccessPage, navigateWithIntent, sites, isSitePermitted } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<ServiceUserMaster[]>([]);
  const [highlight, setHighlight] = useState(0);
  const loadedAt = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const allowed = canAccessPage('suUsers');

  const ensureLoaded = async () => {
    if (Date.now() - loadedAt.current < CACHE_MS || loading) return;
    setLoading(true);
    try {
      const res = await suPropertyService.getServiceUsers(undefined, { includeArchived: true });
      if (res.success) {
        setUsers(res.data);
        loadedAt.current = Date.now();
      }
    } finally {
      setLoading(false);
    }
  };

  // Only people at properties the user may see
  const visibleUsers = useMemo(
    () =>
      users.filter(u => {
        const site = sites.find(s => s.id === u.siteId || s.name === u.siteId);
        return isSitePermitted(site?.name || u.siteId, 'all');
      }),
    [users, sites, isSitePermitted]
  );

  const results = useMemo(() => rankServiceUserMatches(visibleUsers, query), [visibleUsers, query]);

  useEffect(() => setHighlight(0), [query]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  if (!allowed) return null;

  const openProfile = (u: ServiceUserMaster) => {
    setOpen(false);
    setMobileOpen(false);
    setQuery('');
    navigateWithIntent('suUsers', { recordId: u.id });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight(h => Math.min(h + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight(h => Math.max(h - 1, 0));
    } else if (e.key === 'Enter' && results[highlight]) {
      e.preventDefault();
      openProfile(results[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setMobileOpen(false);
    }
  };

  const panel = open && query.trim().length >= 2 && (
    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#e1dfdd] shadow-xl rounded-xs z-50 max-h-[60vh] overflow-y-auto text-xs">
      {loading && users.length === 0 ? (
        <div className="p-3 flex items-center gap-2 text-[#605e5c]">
          <Loader className="w-3.5 h-3.5 animate-spin" /> Searching...
        </div>
      ) : results.length === 0 ? (
        <div className="p-3 text-[#605e5c]">No Service User found for “{query.trim()}”.</div>
      ) : (
        results.map((u, i) => {
          const site = sites.find(s => s.id === u.siteId || s.name === u.siteId);
          return (
            <button
              key={u.id}
              type="button"
              onMouseEnter={() => setHighlight(i)}
              onClick={() => openProfile(u)}
              className={`w-full text-left px-3 py-2 flex items-center gap-2.5 border-b border-[#f3f2f1] last:border-b-0 ${
                i === highlight ? 'bg-[#f0fdfa]' : 'bg-white hover:bg-[#faf9f8]'
              }`}
            >
              <User className="w-4 h-4 text-[#0d9488] shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[#242424] truncate">
                  {u.firstName} {u.lastName}
                </div>
                <div className="text-[10.5px] text-[#605e5c] truncate">
                  <span className="font-mono">{u.externalReference || u.suReference}</span>
                  {site?.name ? ` • ${site.name}` : ''}
                </div>
              </div>
              {(u.status === 'Archived' || u.archiveStatus === 'Archived') && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 border border-neutral-200">
                  ARCHIVED
                </span>
              )}
            </button>
          );
        })
      )}
    </div>
  );

  const input = (
    <div className="relative flex items-center">
      <Search className="w-3.5 h-3.5 text-[#605e5c] absolute left-2.5 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={e => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          void ensureLoaded();
        }}
        onKeyDown={onKeyDown}
        placeholder="Search Port Ref / SU name..."
        aria-label="Search service users by Port reference"
        className="w-full h-8 pl-8 pr-7 text-xs bg-[#f3f2f1] hover:bg-[#edebe9] focus:bg-white border border-transparent focus:border-[#0d9488] rounded-xs outline-none transition-colors"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            inputRef.current?.focus();
          }}
          className="absolute right-1.5 p-0.5 text-neutral-400 hover:text-neutral-700"
          aria-label="Clear search"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );

  return (
    <div ref={boxRef} className="relative">
      {/* Desktop / tablet: always-visible search box */}
      <div className="hidden md:block w-56 lg:w-72 xl:w-80 relative">
        {input}
        {panel}
      </div>

      {/* Phones: icon that opens a full-width search bar */}
      <button
        type="button"
        onClick={() => {
          setMobileOpen(true);
          setOpen(true);
          void ensureLoaded();
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
        className="md:hidden p-2 text-[#323130] hover:bg-[#edebe9] border border-[#8a8886] rounded-xs"
        aria-label="Search service users"
        title="Search by Port reference"
      >
        <Search className="w-4 h-4" />
      </button>
      {mobileOpen && (
        <div className="md:hidden fixed inset-x-0 top-0 z-50 bg-white border-b border-[#e1dfdd] p-2 shadow-lg flex items-start gap-2">
          <div className="relative flex-1">
            {input}
            {panel}
          </div>
          <button type="button" onClick={() => setMobileOpen(false)} className="p-2 text-neutral-500" aria-label="Close search">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
