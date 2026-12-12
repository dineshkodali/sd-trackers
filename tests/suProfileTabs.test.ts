import test from 'node:test';
import assert from 'node:assert/strict';
import { orderTabs, splitTabs, SU_TAB_PRIORITY, SU_TABS_VISIBLE } from '../src/utils/suProfileTabs.ts';

const tab = (id: string) => ({ id, label: id });
const all = ['activity', 'reg:meetings', 'transport', 'peep', 'overview', 'reg:visits', 'support', 'onboarding', 'personal', 'welfare', 'accommodation', 'incidents', 'zzNew'].map(tab);

test('tabs are ordered by importance; an unlisted tab goes last, never lost', () => {
  const ids = orderTabs(all).map(t => t.id);
  assert.deepEqual(ids.slice(0, 4), ['overview', 'onboarding', 'personal', 'accommodation']);
  assert.ok(ids.indexOf('support') < ids.indexOf('welfare') && ids.indexOf('welfare') < ids.indexOf('incidents') && ids.indexOf('incidents') < ids.indexOf('peep'));
  assert.equal(ids[ids.length - 1], 'zzNew');
  assert.equal(ids.length, all.length);
});

test('only the most important tabs stay on the strip; the rest are in the More menu, in the same order', () => {
  const { strip, more } = splitTabs(all);
  assert.equal(strip.length, SU_TABS_VISIBLE);
  assert.equal(strip[0].id, 'overview');
  assert.equal([...strip, ...more].length, all.length);
  assert.ok(more.some(t => t.id === 'reg:visits') && more.some(t => t.id === 'activity'));
  assert.deepEqual(splitTabs(all.slice(0, 5)).more, []);
});

test('the compliance tracker groups are in the priority list', () => {
  for (const id of ['reg:visits', 'reg:audits', 'reg:actionPlans', 'reg:meetings']) assert.ok(SU_TAB_PRIORITY.includes(id), id);
});
