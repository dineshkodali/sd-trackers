import test from 'node:test';
import assert from 'node:assert/strict';
import { ONBOARDING_CHECKLIST, isOnboardingComplete, allocationBlockedReason, finishOnboarding, needsOnboarding, onboardingProgress } from '../src/utils/arrivalOnboarding.ts';

const allTicked = Object.fromEntries(ONBOARDING_CHECKLIST.map(i => [i.key, true]));

test('a new arrival cannot be allocated a room until the checklist is finished', () => {
  assert.match(allocationBlockedReason({ name: 'A', status: 'Arrived' })!, /onboarding checklist/);
  assert.match(allocationBlockedReason({ name: 'A', status: 'Arrived', onboarding: { checklist: { identityChecked: true } } })!, /left/);
  assert.equal(allocationBlockedReason({ name: 'A', status: 'Arrived', onboarding: { checklist: allTicked, completedAt: '2026-12-11T09:00:00Z' } }), null);
});

test('arrivals already in a room are not asked to onboard', () => {
  assert.equal(needsOnboarding({ status: 'Checked In' }, false), false);
  assert.equal(needsOnboarding({ status: 'Arrived' }, true), false);
  assert.equal(needsOnboarding({ status: 'Arrived' }, false), true);
});

test('all ticked but never stamped is not complete', () => {
  assert.equal(isOnboardingComplete({ onboarding: { checklist: allTicked } }), false);
});

test('finishing needs every item and an emergency contact', () => {
  const bad = finishOnboarding({ checklist: { identityChecked: true } }, 'Sam', '2026-12-11T09:00:00Z');
  assert.equal(bad.ok, false);
  const noContact = finishOnboarding({ checklist: allTicked }, 'Sam', '2026-12-11T09:00:00Z');
  assert.equal(noContact.ok, false);
  const ok = finishOnboarding({ checklist: allTicked, emergencyContactName: 'None provided', emergencyContactPhone: 'None provided' }, 'Sam', '2026-12-11T09:00:00Z');
  assert.equal(ok.ok, true);
  if (ok.ok) { assert.equal(isOnboardingComplete({ onboarding: ok.value }), true); assert.equal(ok.value.completedBy, 'Sam'); }
});

test('progress counts ticked items', () => {
  assert.deepEqual(onboardingProgress({ checklist: { identityChecked: true, aspenCardChecked: true } }), { done: 2, total: ONBOARDING_CHECKLIST.length });
});
