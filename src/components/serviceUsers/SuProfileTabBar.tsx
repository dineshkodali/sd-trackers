import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconDotsVertical as MoreIcon, IconChevronDown as Chevron } from '@tabler/icons-react';
import { splitTabs, type ProfileTab } from '../../utils/suProfileTabs';

interface Props {
  tabs: ProfileTab[];
  active: string;
  onChange: (id: string) => void;
}

/**
 * Service User profile tab strip: the most important tabs in order, and a "⋯ More" menu for the rest so the strip never
 * runs off the page. When a tab from the menu is open, the menu button shows its name and stays highlighted.
 */
export const SuProfileTabBar: React.FC<Props> = ({ tabs, active, onChange }) => {
  const { strip, more } = splitTabs(tabs);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // The menu is drawn on the page itself (not inside the profile card), so the card can never clip it
  useLayoutEffect(() => {
    if (!open || !wrap.current) return;
    const place = () => {
      const r = wrap.current!.getBoundingClientRect();
      const width = 240;
      setPos({ top: r.bottom + 2, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  const activeInMore = more.find(t => t.id === active);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { const t = e.target as Node; if (!wrap.current?.contains(t) && !pop.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const tabCls = (on: boolean) => `px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors border-b-2 cursor-pointer ${on ? 'border-[#0d9488] text-[#0d9488] bg-white rounded-t-xs' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`;

  return (
    <div className="flex items-center gap-1 px-4 border-b border-[#e5e5e5] bg-[#faf9f8] flex-wrap" role="tablist" aria-label="Service User profile sections">
      {strip.map(tab => (
        <button key={tab.id} role="tab" aria-selected={active === tab.id} onClick={() => { setOpen(false); onChange(tab.id); }} className={tabCls(active === tab.id)}>
          {tab.label}
        </button>
      ))}
      {more.length > 0 && (
        <div className="relative" ref={wrap}>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen(o => !o)}
            className={`${tabCls(!!activeInMore)} inline-flex items-center gap-1`}
            title="More sections"
          >
            <MoreIcon className="w-4 h-4" />
            <span>{activeInMore ? activeInMore.label : 'More'}</span>
            <Chevron className="w-3 h-3" />
          </button>
          {open && pos && createPortal(
            <div ref={pop} role="menu" style={{ position: 'fixed', top: pos.top, left: pos.left, width: 240 }} className="z-[1000] max-h-[70vh] overflow-y-auto bg-white border border-[#e1dfdd] rounded-xs shadow-lg py-1">
              {more.map(tab => (
                <button
                  key={tab.id}
                  role="menuitem"
                  onClick={() => { setOpen(false); onChange(tab.id); }}
                  className={`w-full text-left px-3 py-2 text-xs font-medium hover:bg-[#f3f8fd] cursor-pointer ${active === tab.id ? 'text-[#0d9488] bg-teal-50 font-semibold' : 'text-[#323130]'}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>,
            document.body
          )}
        </div>
      )}
    </div>
  );
};
