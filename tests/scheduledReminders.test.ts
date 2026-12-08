import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toIsoDate, subtractOneMonth, mhComplaintReminders, dispersalReminders, complianceReminders, gpAppointmentReminders
} from '../server/scheduledReminders.ts';
import { impliedGenderForVulnerableSelection } from '../src/config/trackerTableConfigs.ts';

test('dates: ISO and UK formats; month arithmetic clamps short months', () => {
  assert.equal(toIsoDate('2026-12-07'), '2026-12-07');
  assert.equal(toIsoDate('7/12/2026'), '2026-12-07');
  assert.equal(toIsoDate('soon'), '');
  assert.equal(subtractOneMonth('2026-03-31'), '2026-02-28');
  assert.equal(subtractOneMonth('2026-01-15'), '2025-12-15');
});

test('MH complaint: reminded inside the lead window, once open, with the responsible person', () => {
  const rows = [
    { id: 'a', dueDate: '2026-12-15', status: 'Open', mhTicketRef: 'MH-1', name: 'Sam', siteName: 'Brit', responsiblePerson: 'Pat', responsibleEmail: 'pat@example.com' },
    { id: 'b', dueDate: '2026-12-15', status: 'Closed' },
    { id: 'c', dueDate: '2026-12-15', status: 'Open', closedDate: '2026-12-01' },
    { id: 'd', dueDate: '2027-02-01', status: 'Open' },
    { id: 'e', dueDate: '2026-12-01', status: 'Open' }
  ];
  const r = mhComplaintReminders(rows, '2026-12-07', 14);
  assert.deepEqual(r.map(x => x.recordId), ['a']);
  assert.equal(r[0].payload.complaintRef, 'MH-1');
  assert.equal(r[0].payload.daysLeft, 8);
  assert.deepEqual(r[0].extraRecipients, ['pat@example.com']);
});

test('dispersal: only on the day, from 07:00, with the SU name', () => {
  const rows = [{ id: 'd1', dispersalDate: '2026-12-07', suPortNassRef: 'P123', siteName: 'Brit' }, { id: 'd2', dispersalDate: '2026-12-08' }, { id: 'd3', dispersalDate: '2026-12-07', travelled: 'Yes' }];
  const name = (ref: string) => (ref === 'P123' ? 'Sam Doe' : '');
  assert.equal(dispersalReminders(rows, '2026-12-07', '06:59', name).length, 0);
  const r = dispersalReminders(rows, '2026-12-07', '07:00', name);
  assert.deepEqual(r.map(x => x.recordId), ['d1']);
  assert.equal(r[0].payload.suName, 'Sam Doe');
  assert.equal(r[0].payload.dispersalDate, '2026-12-07');
  assert.equal(r[0].dedupeKey, 'dispersal.scheduled_today|d1|2026-12-07');
});

test('compliance: from one month before expiry until expiry, never earlier', () => {
  const rows = [{ id: 'c1', expiryDate: '2027-01-07', complianceType: 'Gas Safety', siteName: 'Brit', status: 'Valid' }];
  assert.equal(complianceReminders(rows, '2026-12-06').length, 0);
  assert.equal(complianceReminders(rows, '2026-12-07').length, 1);
  assert.equal(complianceReminders(rows, '2027-01-07').length, 1);
  assert.equal(complianceReminders(rows, '2027-01-08').length, 0);
  assert.equal(complianceReminders(rows, '2026-12-07')[0].payload.expiryDate, '2027-01-07');
});

test('GP appointment: the morning of, skipping cancelled, with time and details', () => {
  const rows = [
    { id: 'g1', appointmentDate: '2026-12-07', timeOfGp: '10:30', suName: 'Sam Doe', siteName: 'Brit', comments: 'High St Surgery' },
    { id: 'g2', appointmentDate: '2026-12-07', status: 'Cancelled' },
    { id: 'g3', appointmentDate: '2026-12-08' }
  ];
  assert.equal(gpAppointmentReminders(rows, '2026-12-07', '06:00').length, 0);
  const r = gpAppointmentReminders(rows, '2026-12-07', '08:00');
  assert.deepEqual(r.map(x => x.recordId), ['g1']);
  assert.equal(r[0].payload.appointmentTime, '10:30');
  assert.equal(r[0].payload.appointmentDetails, 'High St Surgery');
});

test('vulnerable: pregnancy selections imply Female, others imply nothing', () => {
  assert.equal(impliedGenderForVulnerableSelection('Pregnant Woman'), 'Female');
  assert.equal(impliedGenderForVulnerableSelection('Pregnancy & Newborn'), 'Female');
  assert.equal(impliedGenderForVulnerableSelection('Elderly'), undefined);
});
