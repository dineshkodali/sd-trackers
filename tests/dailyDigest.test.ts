import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDigest, digestHtml, scopeFor, isDigestTime } from '../server/dailyDigest.ts';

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

test('digest is due from 09:00 London time', () => {
  assert.equal(isDigestTime(new Date('2026-12-11T08:59:00Z')), false);
  assert.equal(isDigestTime(new Date('2026-12-11T09:00:00Z')), true);
});
