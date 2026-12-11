import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconDots as MoreHorizontal } from '@tabler/icons-react';

/** True while an action is being drawn inside the "more" menu, so icon-only buttons can add a text label. */
export const RowActionsMenuContext = createContext(false);
export const useInRowActionsMenu = () => useContext(RowActionsMenuContext);

const MAX_INLINE = 3;

/** Flatten fragments and drop null / false children so conditional buttons are not counted. */
function flatten(children: React.ReactNode): React.ReactElement[] {
  const out: React.ReactElement[] = [];
  React.Children.toArray(children).forEach(c => {
    if (!React.isValidElement(c)) return;
    if (c.type === React.Fragment) out.push(...flatten((c.props as any).children));
    else out.push(c);
  });
  return out;
}

const titleOf = (el: React.ReactElement): string =>
  String((el.props as any)?.title || (el.props as any)?.['aria-label'] || '');

const isView = (el: React.ReactElement) => /\b(view|details?|open|preview)\b/i.test(titleOf(el)) && !/export/i.test(titleOf(el));
const isEdit = (el: React.ReactElement) => /\bedit\b/i.test(titleOf(el));

/** Choose which actions stay visible: View and Edit when present, otherwise the first two. */
export function splitActions(items: React.ReactElement[]): { inline: React.ReactElement[]; menu: React.ReactElement[] } {
  if (items.length <= MAX_INLINE) return { inline: items, menu: [] };
  const keep = new Set<React.ReactElement>();
  const view = items.find(isView); const edit = items.find(isEdit);
  if (view) keep.add(view);
  if (edit) keep.add(edit);
  for (const it of items) { if (keep.size >= 2) break; keep.add(it); }
  return { inline: items.filter(i => keep.has(i)), menu: items.filter(i => !keep.has(i)) };
}

const MenuItem: React.FC<{ el: React.ReactElement }> = ({ el }) => {
  const label = titleOf(el);
  const props: any = el.props;
  if (typeof el.type === 'string' && el.type === 'button') {
    return React.cloneElement(el as React.ReactElement<any>, {
      className: 'flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-neutral-700 hover:bg-[#f3f2f1] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer',
      children: (<>{props.children}<span className="truncate">{label}</span></>)
    });
  }
  return el; // components such as RecordExportButton render their own labelled menu row
};

/**
 * Row action cell. Up to three actions are shown as icons; with more, only View and Edit stay visible and the rest move
 * into a "more" (...) drop-down so tables do not waste width on a long strip of icons.
 */
export const RowActions: React.FC<{ children?: React.ReactNode; className?: string; onClick?: React.MouseEventHandler }> = ({ children, className, onClick }) => {
  const items = flatten(children);
  const { inline, menu } = splitActions(items);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const width = 190; const height = Math.min(menu.length * 32 + 8, 320);
    const left = Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8));
    const top = r.bottom + height > window.innerHeight - 8 ? Math.max(8, r.top - height - 4) : r.bottom + 4;
    setPos({ top, left });
  }, [open, menu.length]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btn.current?.contains(t)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className={className || 'flex items-center justify-end gap-1'} onClick={onClick}>
      {inline}
      {menu.length > 0 && (
        <>
          <button
            ref={btn}
            type="button"
            title="More actions"
            aria-label="More actions"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={e => { e.stopPropagation(); setOpen(o => !o); }}
            className="p-1 text-neutral-500 hover:text-[#0d9488] hover:bg-[#edebe9] rounded cursor-pointer"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
          {open && pos && createPortal(
            <div
              ref={pop}
              role="menu"
              style={{ position: 'fixed', top: pos.top, left: pos.left, width: 190, zIndex: 9999 }}
              className="max-h-80 overflow-y-auto rounded border border-neutral-200 bg-white py-1 shadow-lg"
              onClick={e => { e.stopPropagation(); setOpen(false); }}
            >
              <RowActionsMenuContext.Provider value={true}>
                {menu.map((el, i) => <MenuItem key={el.key ?? i} el={el} />)}
              </RowActionsMenuContext.Provider>
            </div>,
            document.body
          )}
        </>
      )}
    </div>
  );
};
