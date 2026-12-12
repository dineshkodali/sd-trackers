import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDigest, digestHtml, scopeFor, activeDigestSlot } from '../server/dailyDigest.ts';

const sites = [{ id: 's1', name: 'Alpha House' }, { id: 's2', name: 'Beta House' }];
const empty = { sites, maintenance: [], compliance: [], escalations: [], dispersals: [], evictions: [], housekeepingLogs: [], registerRooms: [] };

test('scopeFor: no assignments means all properties', () => {
  assert.equal(scopeFor([], sites).allowedSiteIds, 'all');
  const s = scopeFor(['alpha house'], sites);
  assert.ok(s.allowedSiteIds instanceof Set && s.allowedSiteIds.has('s1') && !s.allowedSiteIds.has('s2'));
});

test('digest with no data is empty and renders a calm message', () => {
  const d = buildDigest(empty, scopeFor([], sites), new Date('2026-12-11T09:00:00Z'));
  assert.equal(d.total, 0);
  assert.match(digestHtml(d), /Nothing is overdue/);
});

test('digest html escapes values', () => {
  const html = digestHtml({ date: 'x', overdue: [{ type: 'T', task: '<script>alert(1)</script>', property: 'P', due: 'd', status: 's' }], dueSoon: [], upcoming: [], total: 1 });
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('the digest goes out at 09:00 and 17:00 London time, within a 30 minute grace, and at no other time', () => {
  assert.equal(activeDigestSlot(new Date('2026-12-11T08:59:00Z')), null);
  assert.equal(activeDigestSlot(new Date('2026-12-11T09:00:00Z')), '09:00');
  assert.equal(activeDigestSlot(new Date('2026-12-11T09:29:00Z')), '09:00');
  assert.equal(activeDigestSlot(new Date('2026-12-11T09:30:00Z')), null);
  assert.equal(activeDigestSlot(new Date('2026-12-11T16:59:00Z')), null);
  assert.equal(activeDigestSlot(new Date('2026-12-11T17:00:00Z')), '17:00');
  assert.equal(activeDigestSlot(new Date('2026-12-11T17:31:00Z')), null);
  // British Summer Time: 09:00 London is 08:00 UTC
  assert.equal(activeDigestSlot(new Date('2026-07-15T08:00:00Z')), '09:00');
  assert.equal(activeDigestSlot(new Date('2026-07-15T16:00:00Z')), '17:00');
  assert.equal(activeDigestSlot(new Date('2026-07-15T09:00:00Z')), null);
});
