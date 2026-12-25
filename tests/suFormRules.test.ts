import test from 'node:test';
import assert from 'node:assert/strict';
import { suFormProblems } from '../src/utils/suFormRules.ts';

const full = {
  firstName: 'Jane', lastName: 'Doe', dateOfBirth: '1990-01-01', gender: 'Female', nationality: 'Sudanese', preferredLanguage: 'Arabic',
  externalReference: 'MST/1', arrivalDate: '2026-12-01', mobile: '07123 456789', email: 'a@b.co', siteId: 's1'
};

test('a complete profile can be saved', () => {
  assert.deepEqual(suFormProblems(full, '2026-12-24'), []);
});
test('missing name, phone and email are each reported on their tab', () => {
  const out = suFormProblems({ ...full, firstName: ' ', mobile: '', email: '' }, '2026-12-24');
  assert.deepEqual(out.map(p => p.tab), ['personal', 'contact', 'contact']);
});
test('"Not Specified" gender and a malformed email are not accepted', () => {
  assert.equal(suFormProblems({ ...full, gender: 'Not Specified', email: 'nope' }, '2026-12-24').length, 2);
});
