import test from 'node:test';
import assert from 'node:assert/strict';
import { checklistOnlyFields, mergeArrivalFormIntoOnboarding, onboardingFromRow, ONBOARDING_FIELDS, YES, NO, isOnboardingComplete, isDraftArrival, saveOnboarding, onboardingProgress, onboardingPrefill, fieldProblem } from '../src/utils/arrivalOnboarding.ts';

const file = (n: string) => [{ id: n, name: n + '.pdf', size: 1, type: 'application/pdf', dataUrl: 'data:', uploadedBy: 'x', uploadedAt: '2026-12-11' }];
function full() {
  const values: Record<string, string> = {}; const files: Record<string, any[]> = {};
  for (const f of ONBOARDING_FIELDS) {
    if (f.kind === 'file') files[f.key] = file(f.key);
    else if (f.kind === 'yesno') values[f.key] = YES;
    else if (f.kind === 'select') values[f.key] = f.options ? f.options[0] : 'Dr A Surgery';
    else values[f.key] = 'x';
  }
  values.gpRegistrationWanted = YES; values.contactNumber = '07123 456789'; values.email = 'a@b.co';
  return { values, files };
}

test('every item is mandatory: a fresh checklist is 0% and the person is a draft', () => {
  const o = { values: {}, files: {} };
  assert.equal(onboardingProgress(o).percent, 0);
  assert.equal(isDraftArrival({ onboarding: o }), true);
  assert.equal(isOnboardingComplete({ onboarding: o }), false);
});

test('saving a 100% checklist stamps it and the person is onboarded', () => {
  const res = saveOnboarding(full(), 'Sam', '2026-12-11T09:00:00Z');
  assert.equal(res.complete, true);
  assert.equal(res.value.completedBy, 'Sam');
  assert.equal(isOnboardingComplete({ onboarding: res.value }), true);
  assert.equal(isDraftArrival({ onboarding: res.value }), false);
  assert.equal(onboardingProgress(res.value).percent, 100);
});

test('a missing file, a "No" answer or a bad email keeps the person in draft and lists the problem', () => {
  const o = full();
  delete (o.files as any).occupancyAgreement;
  o.values.foodScheduleInformed = NO;
  o.values.email = 'nope';
  const res = saveOnboarding(o, 'Sam', '2026-12-11T09:00:00Z');
  assert.equal(res.complete, false);
  assert.equal(res.value.completedAt, undefined);
  assert.equal(res.problems.length, 3);
  assert.ok(onboardingProgress(res.value).percent < 100);
});

test('un-completing: editing a stamped checklist so it is no longer complete removes the stamp', () => {
  const stamped = saveOnboarding(full(), 'Sam', '2026-12-11T09:00:00Z').value;
  const edited = { ...stamped, values: { ...stamped.values, inductionPack: NO } };
  const res = saveOnboarding(edited, 'Sam', '2026-12-12T09:00:00Z');
  assert.equal(res.complete, false);
  assert.equal(isOnboardingComplete({ onboarding: res.value }), false);
});

test('GP surgery is not needed when no GP registration is wanted', () => {
  const o = full();
  o.values.gpRegistrationWanted = NO; delete o.values.gpSurgery;
  assert.equal(saveOnboarding(o, 'Sam', '2026-12-11T09:00:00Z').complete, true);
  o.values.gpRegistrationWanted = YES;
  assert.match(fieldProblem(ONBOARDING_FIELDS.find(f => f.key === 'gpSurgery')!, o)!, /required/);
});

test('records from before the checklist existed are not drafts; prefill never overwrites typed answers', () => {
  assert.equal(isDraftArrival({} as any), false);
  assert.equal(isDraftArrival(null), false);
  const v = onboardingPrefill({ email: 'a@b.co', name: 'Amina', contactNumber: '0700' }, { values: { email: 'typed@x.co' } });
  assert.equal(v.email, 'typed@x.co'); assert.equal(v.suName, 'Amina'); assert.equal(v.contactNumber, '0700');
});

test('the arrival form answers the overlapping checklist items, so the checklist there only asks the rest', () => {
  const asked = checklistOnlyFields().map(f => f.key);
  for (const k of ['aspenCard', 'contactNumber', 'email', 'dietaryNeeds', 'suName', 'gpRegistrationWanted', 'gpSurgery']) assert.ok(!asked.includes(k), k);
  const rest = full();
  const onlyChecklist = { values: Object.fromEntries(Object.entries(rest.values).filter(([k]) => asked.includes(k))), files: rest.files };
  const merged = mergeArrivalFormIntoOnboarding({ name: 'Amina Khan', contactNumber: '07123 456789', email: 'a@b.co', aspenCard: 'ASP1', dietaryRequirements: 'Halal', gpRegistered: 'Yes', gpPractice: 'Dr A Surgery' }, onlyChecklist);
  assert.equal(saveOnboarding(merged, 'Sam', '2026-12-12T09:00:00Z').complete, true);
  const noGp = mergeArrivalFormIntoOnboarding({ name: 'A', contactNumber: '07123 456789', email: 'a@b.co', aspenCard: 'ASP1', dietaryRequirements: 'None', gpRegistered: 'Yes', gpPractice: '' }, onlyChecklist);
  assert.equal(saveOnboarding(noGp, 'Sam', '2026-12-12T09:00:00Z').complete, false);
});

test('a stored row converts to the form state and back', () => {
  const o = onboardingFromRow({ answers: { email: 'a@b.co' }, documents: {}, completedAt: '2026-12-12', completedBy: 'Sam' })!;
  assert.equal(o.values!.email, 'a@b.co'); assert.equal(o.completedAt, '2026-12-12');
  assert.equal(onboardingFromRow(null), null);
});

test('the welfare officer is the person who saves it; signatures are no longer asked', () => {
  const keys = ONBOARDING_FIELDS.map(f => f.key);
  assert.ok(!keys.includes('suSignature') && !keys.includes('welfareOfficerSignature'));
  const o: any = full();
  delete o.values.welfareOfficerName;
  const res = saveOnboarding(o, 'Sam Officer', '2026-12-12T09:00:00Z');
  assert.equal(res.complete, true);
  assert.equal(res.value.values!.welfareOfficerName, 'Sam Officer');
});

test('extra items: a title needs its text or file; blank items are dropped; they are kept when saved', () => {
  const o: any = full();
  o.custom = [{ id: 'c1', title: 'Allergy', kind: 'text', text: '' }];
  const bad = saveOnboarding(o, 'Sam', '2026-12-12T09:00:00Z');
  assert.equal(bad.complete, false);
  assert.match(bad.problems[0], /Allergy/);
  o.custom = [{ id: 'c1', title: 'Allergy', kind: 'text', text: 'Nuts' }, { id: 'c2', title: 'Proof of address', kind: 'file', files: file('poa') }, { id: 'c3', title: '', kind: 'text', text: '' }];
  const ok = saveOnboarding(o, 'Sam', '2026-12-12T09:00:00Z');
  assert.equal(ok.complete, true);
  assert.deepEqual(ok.value.custom!.map(i => i.title), ['Allergy', 'Proof of address']);
  assert.equal(onboardingFromRow({ customItems: ok.value.custom })!.custom!.length, 2);
});
