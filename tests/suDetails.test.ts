import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeContacts, mergeContactsBySu, contactAfterArrivalEdit, fillContactBlanks } from '../src/utils/suContactSync';
import { suDetailSections } from '../src/utils/suDetails';

const row = (id: string, updatedAt: string, extra: any = {}) => ({ id, suId: 'su1', mobile: '', email: '', updatedAt, ...extra });

test('a blank contact row never hides the phone and email saved on another row', () => {
  const merged = mergeContacts([
    row('random-1', '2026-01-01', { mobile: '07700 900111', email: 'a@b.com' }),
    row('ct-su1', '2026-02-01', { emergencyContactName: 'Kin' }),
  ])!;
  assert.deepEqual([merged.id, merged.mobile, merged.email, merged.emergencyContactName], ['ct-su1', '07700 900111', 'a@b.com', 'Kin']);
  assert.equal(mergeContacts([]), null);
});

test('the newest value wins, and rows are merged per Service User', () => {
  const merged = mergeContactsBySu([row('a', '2026-01-01', { mobile: '1' }), row('b', '2026-03-01', { mobile: '2' }), { ...row('c', '2026-01-01', { mobile: '9' }), suId: 'su2' }]);
  assert.deepEqual(merged.map(c => [c.suId, c.mobile]).sort(), [['su1', '2'], ['su2', '9']]);
});

test('correcting the phone or email on an arrival updates the profile; unchanged values do not', () => {
  const existing = row('ct-su1', '2026-01-01', { mobile: '111', email: 'old@x.com' });
  const next = contactAfterArrivalEdit('su1', existing, { contactNumber: '111', email: 'old@x.com' }, { contactNumber: '222', email: 'old@x.com' })!;
  assert.deepEqual([next.mobile, next.email], ['222', 'old@x.com']);
  assert.equal(contactAfterArrivalEdit('su1', existing, { contactNumber: '111' }, { contactNumber: '111' }), null);
});

test('blank phone and email on the profile are shown from the arrival or register', () => {
  const shown = fillContactBlanks('su1', null, [{ mobile: '', email: '' }, { mobile: '333' }, { email: 'r@x.com', mobile: '444' }])!;
  assert.deepEqual([shown.mobile, shown.email], ['333', 'r@x.com']);
  assert.equal(fillContactBlanks('su1', null, [{}]), null);
});

test('the profile lists arrival, register, checklist and health details, masking the NHS number when not allowed', () => {
  const sections = suDetailSections({
    arrival: { aspenCard: 'AC1', contactNumber: '111', checkInDate: '2026-01-05' } as any,
    register: [{ roomNo: '12', checkInDate: '2026-01-05', suComments: 'note' } as any],
    onboarding: { values: { inductionPack: 'Yes' }, custom: [{ id: 'x', title: 'Key issued', kind: 'text', value: 'Yes' } as any] },
    gp: { gpPractice: 'Old Road', pharmacy: 'Boots', nhsNumber: '9434765919' } as any,
    needs: { vulnerabilityFlags: '', medicalConditions: ['Asthma'], dietaryNeeds: ['Halal'], mobilityNeeds: '' },
    showNhs: false,
  });
  const value = (title: string, label: string) => sections.find(s => s.title === title)?.items.find(i => i.label === label)?.value;
  assert.equal(value('Arrival details', 'Aspen card'), 'AC1');
  assert.equal(value('Daily register', 'Room'), '12');
  assert.equal(value('Onboarding checklist', 'Induction pack given'), 'Yes');
  assert.equal(value('Onboarding checklist', 'Key issued'), 'Yes');
  assert.equal(value('Health & needs', 'NHS number'), '••• ••• 5919');
  assert.equal(value('Health & needs', 'Dietary needs'), 'Halal');
  assert.equal(value('Arrival details', 'Email'), '—');
});
