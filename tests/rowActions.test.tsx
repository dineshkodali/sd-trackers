import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { splitActions } from '../src/components/common/RowActions.tsx';

const b = (title: string) => React.createElement('button', { key: title, title });

test('three or fewer actions all stay inline', () => {
  const r = splitActions([b('View'), b('Edit'), b('Delete')]);
  assert.equal(r.menu.length, 0);
});

test('more than three: View and Edit stay, the rest go to the menu', () => {
  const items = [b('Export record'), b('Delete Record'), b('View Details'), b('Copy'), b('Edit Record')];
  const r = splitActions(items);
  assert.deepEqual(r.inline.map(e => (e.props as any).title), ['View Details', 'Edit Record']);
  assert.equal(r.menu.length, 3);
});

test('without view/edit titles the first two stay', () => {
  const r = splitActions([b('A'), b('B'), b('C'), b('D')]);
  assert.equal(r.inline.length, 2);
  assert.equal(r.menu.length, 2);
});
