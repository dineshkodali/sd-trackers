import { describe, it, expect } from 'vitest';
import { labelTable } from '../../src/hooks/useResponsiveTables';

const build = (html: string) => {
  document.body.innerHTML = html;
  return document.querySelector('table') as HTMLTableElement;
};

describe('labelTable', () => {
  it('copies column headings onto cells and marks the Actions cell', () => {
    const t = build(`<table><thead><tr><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody><tr><td>Ann</td><td>Open</td><td><button>View</button></td></tr></tbody></table>`);
    labelTable(t);
    const cells = t.querySelectorAll('tbody td');
    expect(t.getAttribute('data-stack')).toBe('1');
    expect(cells[0].getAttribute('data-label')).toBe('Name');
    expect(cells[1].getAttribute('data-label')).toBe('Status');
    expect(cells[2].getAttribute('data-cell')).toBe('actions');
  });

  it('leaves merged empty-state rows alone', () => {
    const t = build(`<table><thead><tr><th>A</th><th>B</th></tr></thead>
      <tbody><tr><td colspan="2">No records</td></tr></tbody></table>`);
    labelTable(t);
    expect(t.querySelector('td')!.hasAttribute('data-label')).toBe(false);
  });

  it('skips tables opted out, with merged headings, or too wide', () => {
    const optOut = build(`<div data-no-stack><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody></tbody></table></div>`);
    labelTable(optOut);
    expect(optOut.hasAttribute('data-stack')).toBe(false);

    const merged = build(`<table><thead><tr><th colspan="2">A</th></tr></thead><tbody></tbody></table>`);
    labelTable(merged);
    expect(merged.hasAttribute('data-stack')).toBe(false);

    const heads = Array.from({ length: 20 }, (_, i) => `<th>C${i}</th>`).join('');
    const wide = build(`<table><thead><tr>${heads}</tr></thead><tbody></tbody></table>`);
    labelTable(wide);
    expect(wide.hasAttribute('data-stack')).toBe(false);
  });

  it('hides the serial number and folds columns beyond the first four', () => {
    const t = build(`<table><thead><tr><th>S.No.</th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th><th>Actions</th></tr></thead>
      <tbody><tr><td>1</td><td>a</td><td>b</td><td>c</td><td>d</td><td>e</td><td></td></tr></tbody></table>`);
    labelTable(t);
    const cells = t.querySelectorAll('tbody td');
    expect(cells[0].getAttribute('data-cell')).toBe('serial');
    expect(cells[4].hasAttribute('data-extra')).toBe(false);
    expect(cells[5].hasAttribute('data-extra')).toBe(true);
    expect(t.querySelector('tbody tr')!.hasAttribute('data-more')).toBe(true);
  });
});
