import { useEffect } from 'react';

/**
 * Makes every data table readable on phones without touching each page.
 *
 * On screens under 768px the CSS in index.css turns a table marked `data-stack` into a list of compact cards
 * (one card per row, each cell shown as "LABEL  value", the Actions cell kept at the bottom of the card).
 * This hook marks the eligible tables and copies each column heading onto its cells as `data-label`, and keeps
 * doing so as rows are added (pagination, filters, live updates).
 *
 * A table opts out with `data-no-stack` on it or any ancestor (grids, calendars and print previews stay as they are
 * and scroll sideways). Tables with merged headings or very many columns are left alone automatically.
 */
const MAX_STACK_COLUMNS = 16;
/** Columns shown on a phone card before "Show more details". */
const CARD_FIELDS = 4;
const SERIAL = /^(s\.?\s?no\.?|sr\.?\s?no\.?|#)$/i;

const textOf = (el: Element) => (el.textContent || '').replace(/\s+/g, ' ').trim();

export function labelTable(table: HTMLTableElement): void {
  if (table.closest('[data-no-stack]')) { table.removeAttribute('data-stack'); return; }
  const headRows = table.tHead ? Array.from(table.tHead.rows) : [];
  if (headRows.length !== 1) { table.removeAttribute('data-stack'); return; }
  const ths = Array.from(headRows[0].cells);
  if (ths.length < 2 || ths.length > MAX_STACK_COLUMNS || ths.some(th => th.colSpan > 1 || th.rowSpan > 1)) {
    table.removeAttribute('data-stack');
    return;
  }
  const labels = ths.map(textOf);
  if (table.getAttribute('data-stack') !== '1') table.setAttribute('data-stack', '1');

  const actionsIndex = labels.findIndex(l => /^actions?$/i.test(l));
  for (const body of Array.from(table.tBodies)) {
    for (const row of Array.from(body.rows)) {
      const cells = Array.from(row.cells);
      // Empty / loading / expanded-detail rows use one merged cell: leave it as a plain block.
      if (cells.length !== ths.length) continue;
      let shown = 0;
      let hasExtra = false;
      cells.forEach((td, i) => {
        const label = labels[i] || '';
        if (td.getAttribute('data-label') !== label) td.setAttribute('data-label', label);
        const kind = i === actionsIndex ? 'actions'
          : (i === 0 && !label ? 'select'
          : (SERIAL.test(label) ? 'serial' : ''));
        if (kind) { if (td.getAttribute('data-cell') !== kind) td.setAttribute('data-cell', kind); return; }
        // Simple card: the first few columns show; the rest open with "Show more details".
        shown += 1;
        const extra = shown > CARD_FIELDS;
        if (extra) hasExtra = true;
        if (extra !== td.hasAttribute('data-extra')) td.toggleAttribute('data-extra', extra);
      });
      if (hasExtra !== row.hasAttribute('data-more')) row.toggleAttribute('data-more', hasExtra);
    }
  }
}

export function labelAllTables(root: ParentNode = document): void {
  root.querySelectorAll('table').forEach(t => labelTable(t as HTMLTableElement));
}

export function useResponsiveTables(): void {
  useEffect(() => {
    // Tapping a card (outside its buttons and links) expands or collapses the extra details.
    const onClick = (e: MouseEvent) => {
      if (!window.matchMedia('(max-width: 767px)').matches) return;
      const target = e.target as HTMLElement;
      if (target.closest('button, a, input, select, textarea, label, [role="button"]')) return;
      const row = target.closest('table[data-stack] > tbody > tr[data-more]');
      if (row) row.toggleAttribute('data-open');
    };
    document.addEventListener('click', onClick);
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        labelAllTables();
      });
    };
    labelAllTables();
    // Only child additions/removals are watched; setting attributes above never re-triggers this.
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('click', onClick);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}
