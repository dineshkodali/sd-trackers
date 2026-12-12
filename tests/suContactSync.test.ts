import test from 'node:test';
import assert from 'node:assert/strict';
import { planContactWrite } from '../src/utils/suContactSync.ts';
import { peepFromDisability, mergeArrivalFormIntoOnboarding, checklistOnlyFields } from '../src/utils/arrivalOnboarding.ts';

const ids = () => 'new-id';

test('no contact row yet: one is created from the typed phone and email', () => {
  const w = planContactWrite('su1', null, { mobile: ' 07700 900123 ', email: 'a@b.com' }, ids, 'T')!;
  assert.equal(w.id, 'new-id'); assert.equal(w.suId, 'su1'); assert.equal(w.mobile, '07700 900123'); assert.equal(w.email, 'a@b.com');
});

test('existing contact row: only blanks are filled, nothing is overwritten or erased', () => {
  const ex: any = { id: 'c1', suId: 'su1', mobile: '', email: 'old@x.com', emergencyContactName: 'Kin' };
  const w = planContactWrite('su1', ex, { mobile: '0777', email: 'new@x.com' }, ids, 'T')!;
  assert.deepEqual([w.id, w.mobile, w.email, w.emergencyContactName], ['c1', '0777', 'old@x.com', 'Kin']);
  assert.equal(planContactWrite('su1', { ...ex, mobile: '0111' }, { mobile: '0777', email: '' }, ids), null);
  assert.equal(planContactWrite('su1', null, { mobile: '', email: ' ' }, ids), null);
});

test('PEEP is worked out from the disability, so the checklist does not ask it again', () => {
  assert.equal(peepFromDisability('None'), 'Not required');
  assert.equal(peepFromDisability(''), 'Not required');
  assert.equal(peepFromDisability('Sensory Impairment'), 'Requested - to be completed');
  assert.ok(!checklistOnlyFields().some(f => f.key === 'peep'));
  assert.equal(mergeArrivalFormIntoOnboarding({ disabilityCategory: 'Mobility' }, null).values!.peep, 'Requested - to be completed');
  assert.equal(mergeArrivalFormIntoOnboarding({ disabilityCategory: 'Mobility' }, { values: { peep: 'Completed' } }).values!.peep, 'Completed');
});
