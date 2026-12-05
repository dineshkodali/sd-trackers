import test from 'node:test';
import assert from 'node:assert/strict';
import { recordChangeTime, changedByMe, isUnread, countUnread, lastSeenFor } from '../src/utils/unreadBadges.ts';

const T = (iso: string) => Date.parse(iso);

test('a record counts from its newest of updated / created time', () => {
  assert.equal(recordChangeTime({ createdAt: '2026-01-01T10:00:00Z', updatedAt: '2026-01-03T10:00:00Z' }), T('2026-01-03T10:00:00Z'));
  assert.equal(recordChangeTime({ createdAt: '2026-01-01T10:00:00Z' }), T('2026-01-01T10:00:00Z'));
  assert.equal(recordChangeTime({ id: 'x' }), null);
  assert.equal(recordChangeTime({ updatedAt: 'not a date' }), null);
});

test('new and modified records are unread; ones already seen are not', () => {
  const seen = T('2026-01-02T00:00:00Z');
  const oldRec = { createdAt: '2026-01-01T00:00:00Z' };
  const newRec = { createdAt: '2026-01-03T00:00:00Z' };
  const modified = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-04T00:00:00Z' };
  assert.equal(countUnread([oldRec, newRec, modified], seen), 2);
  assert.equal(countUnread([], seen), 0);
  assert.equal(countUnread(undefined, seen), 0);
});

test('records with no timestamp never badge, because nobody can tell when they changed', () => {
  assert.equal(countUnread([{ id: 'a' }, { id: 'b' }], 0), 0);
});

test('your own changes do not badge you; other people\'s do', () => {
  const me = ['Dinesh Kodali', 'dinesh@example.com', 'u-1'];
  const mine = { updatedAt: '2026-01-05T00:00:00Z', updatedBy: 'Dinesh Kodali' };
  const mineById = { createdAt: '2026-01-05T00:00:00Z', createdBy: 'u-1' };
  const theirs = { updatedAt: '2026-01-05T00:00:00Z', updatedBy: 'Sam Staff' };
  const unknownAuthor = { updatedAt: '2026-01-05T00:00:00Z' };
  assert.equal(changedByMe(mine, me), true);
  assert.equal(changedByMe(mineById, me), true);
  assert.equal(countUnread([mine, mineById, theirs, unknownAuthor], 0, me), 2);
});

test('the last editor decides: someone else editing my record makes it unread for me', () => {
  const me = ['Dinesh Kodali'];
  assert.equal(isUnread({ updatedAt: '2026-01-05T00:00:00Z', updatedBy: 'Sam Staff', createdBy: 'Dinesh Kodali' }, 0, me), true);
});

test('a page never opened counts from first use of the menu, so existing records are not all "new"', () => {
  const seen = { __since: '2026-02-01T00:00:00Z' };
  assert.equal(lastSeenFor(seen, 'referrals'), T('2026-02-01T00:00:00Z'));
  assert.equal(lastSeenFor({ ...seen, referrals: '2026-02-05T00:00:00Z' }, 'referrals'), T('2026-02-05T00:00:00Z'));
  const records = [{ createdAt: '2026-01-15T00:00:00Z' }, { createdAt: '2026-02-03T00:00:00Z' }];
  assert.equal(countUnread(records, lastSeenFor(seen, 'referrals')), 1);
});

test('opening a page clears its badge: after reading, only later changes count', () => {
  const records = [{ createdAt: '2026-02-03T00:00:00Z' }, { createdAt: '2026-02-04T00:00:00Z' }];
  assert.equal(countUnread(records, T('2026-02-01T00:00:00Z')), 2);
  assert.equal(countUnread(records, T('2026-02-05T00:00:00Z')), 0);
  assert.equal(countUnread([...records, { createdAt: '2026-02-06T00:00:00Z' }], T('2026-02-05T00:00:00Z')), 1);
});
