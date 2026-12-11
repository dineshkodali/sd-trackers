import test from 'node:test';
import assert from 'node:assert/strict';
import { isMandatoryPropertyRule, effectiveRecipientRoles, resolveRoleRecipients, worksAtProperty } from '../src/utils/notificationRecipients.ts';

const profiles = [
  { email: 'sa@x.com', role: 'Super Admin', assignedSite: 'All Sites', status: 'Active' },
  { email: 'rm@x.com', role: 'Regional Manager', assignedSite: 'All Sites', status: 'Active' },
  { email: 'gm-all@x.com', role: 'General Manager', assignedSite: 'All Sites', status: 'Active' },
  { email: 'gm-b@x.com', role: 'General Manager', assignedSite: 'Beta House', status: 'Active' },
  { email: 'am-a@x.com', role: 'Area Manager', assignedSite: 'Alpha House', status: 'Active' },
  { email: 'staff-a@x.com', role: 'Staff', assignedSite: 'Alpha House', status: 'Active' },
  { email: 'staff-b@x.com', role: 'Staff', assignedSite: 'Beta House', status: 'Active' },
  { email: 'staff-multi@x.com', role: 'Staff', assignedSite: 'Beta House', status: 'Active' },
  { email: 'staff-off@x.com', role: 'Staff', assignedSite: 'Alpha House', status: 'Inactive' },
  { email: 'staff-pending@x.com', role: 'Staff', assignedSite: 'Pending Assignment', status: 'Active' }
];
const assignments = [
  { userEmail: 'staff-multi@x.com', propertyName: 'Alpha House', role: 'Staff' },
  { userEmail: 'lead@x.com', propertyName: 'Alpha House', role: 'Property Manager' }
];

test('expiry, overdue, alert and digest events are mandatory for the property team; account notices are not', () => {
  for (const code of ['compliance.expiring_month', 'compliance.expired', 'maintenance.overdue', 'mh.complaint.due_soon', 'challenging.critical', 'food.temp_breach', 'gp.dna_missed', 'dispersal.scheduled_today', 'ops.daily_digest', 'defect.overdue', 'order.not_received_overdue'])
    assert.equal(isMandatoryPropertyRule({ eventCode: code }), true, code);
  for (const code of ['referral.created', 'user.role_changed', 'change_request.created'])
    assert.equal(isMandatoryPropertyRule({ eventCode: code }), false, code);
});

test('mandatory rules always include staff, area managers and general managers, whatever is stored', () => {
  const roles = effectiveRecipientRoles({ eventCode: 'compliance.expired', recipientRoles: ['Admin'] });
  assert.deepEqual(new Set(roles), new Set(['Admin', 'Staff', 'Area Manager', 'General Manager']));
  assert.deepEqual(effectiveRecipientRoles({ eventCode: 'referral.created', recipientRoles: ['Admin'] }), ['Admin']);
});

test('property roles only reach people at that property; organisation-wide roles reach everyone', () => {
  const got = resolveRoleRecipients({ rule: { eventCode: 'compliance.expired', recipientRoles: ['Admin', 'Regional Manager', 'Super Admin'] }, site: 'Alpha House', profiles, assignments, siteManagerEmails: ['mgr@x.com'] });
  assert.deepEqual(new Set(got), new Set(['sa@x.com', 'rm@x.com', 'gm-all@x.com', 'am-a@x.com', 'staff-a@x.com', 'staff-multi@x.com', 'lead@x.com', 'mgr@x.com']));
  assert.ok(!got.includes('gm-b@x.com') && !got.includes('staff-b@x.com'), 'other properties are left out');
  assert.ok(!got.includes('staff-off@x.com') && !got.includes('staff-pending@x.com'), 'inactive and unassigned people are left out');
});

test('an optional rule sends only to the chosen roles', () => {
  const got = resolveRoleRecipients({ rule: { eventCode: 'referral.created', recipientRoles: ['Staff'] }, site: 'Beta House', profiles, assignments });
  assert.deepEqual(new Set(got), new Set(['staff-b@x.com', 'staff-multi@x.com']));
});

test('with no property, property roles fall back to everyone in the role', () => {
  const got = resolveRoleRecipients({ rule: { eventCode: 'referral.created', recipientRoles: ['General Manager'] }, site: '', profiles, assignments });
  assert.deepEqual(new Set(got), new Set(['gm-all@x.com', 'gm-b@x.com']));
});

test('worksAtProperty honours assignments and all-sites cover', () => {
  assert.equal(worksAtProperty(profiles[7], 'alpha house', assignments), true);
  assert.equal(worksAtProperty(profiles[7], 'Gamma', assignments), false);
  assert.equal(worksAtProperty(profiles[2], 'Gamma', assignments), true);
});
