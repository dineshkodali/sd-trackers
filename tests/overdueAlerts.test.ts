import test from 'node:test';
import assert from 'node:assert/strict';
import { registerOverdueItems, overdueAlerts } from '../server/dailyDigest.ts';
import { isRegisterItemOverdue, SITE_REGISTER_BY_KEY } from '../src/config/siteRegisters.ts';

const base = { sites: [], maintenance: [], compliance: [], escalations: [], dispersals: [], evictions: [], housekeepingLogs: [], registerRooms: [] };
const now = new Date('2026-12-11T10:00:00Z');

test('defects, action plans and orders are overdue only while still open', () => {
  const defect = SITE_REGISTER_BY_KEY.crh_maintenance_defects;
  assert.equal(isRegisterItemOverdue(defect, { closeDueDate: '2026-12-01' }, '2026-12-11'), true);
  assert.equal(isRegisterItemOverdue(defect, { closeDueDate: '2026-12-01', closedDate: '2026-12-05' }, '2026-12-11'), false);
  const plan = SITE_REGISTER_BY_KEY.action_plans;
  assert.equal(isRegisterItemOverdue(plan, { targetDate: '2026-12-01', status: 'Open' }, '2026-12-11'), true);
  assert.equal(isRegisterItemOverdue(plan, { targetDate: '2026-12-01', status: 'Completed' }, '2026-12-11'), false);
  assert.equal(isRegisterItemOverdue(plan, { targetDate: '2026-12-20', status: 'Open' }, '2026-12-11'), false);
  const order = SITE_REGISTER_BY_KEY.order_milk;
  assert.equal(isRegisterItemOverdue(order, { requestedDeliveryDate: '2026-12-10', receivedStatus: 'Not Received' }, '2026-12-11'), true);
  assert.equal(isRegisterItemOverdue(order, { requestedDeliveryDate: '2026-12-10', receivedStatus: 'Received' }, '2026-12-11'), false);
});

test('overdue register items become alerts with a per-item, per-due-date key; very old ones stay in the digest only', () => {
  const src = { ...base, registers: {
    action_plans: [
      { id: 'p1', site: 'Alpha House', category: 'Legionella', issue: 'Flush taps', targetDate: '2026-12-09', status: 'Open' },
      { id: 'p2', site: 'Alpha House', category: 'Legionella', issue: 'Old', targetDate: '2026-10-01', status: 'Open' }
    ],
    order_milk: [{ id: 'o1', site: 'Beta House', requestedDeliveryDate: '2026-12-10', receivedStatus: 'Not Received', supplierName: 'Dairy Co' }]
  } };
  assert.equal(registerOverdueItems(src as any, '2026-12-11').length, 3);
  const alerts = overdueAlerts(src as any, now);
  assert.deepEqual(alerts.map(a => a.kind).sort(), ['action_plan.overdue', 'order.not_received_overdue']);
  assert.equal(alerts.find(a => a.kind === 'action_plan.overdue')!.dedupeKey, 'action_plan.overdue|action_plans:p1|2026-12-09');
  assert.equal(alerts.find(a => a.kind === 'order.not_received_overdue')!.site, 'Beta House');
});

import { scopeFor, buildDigest } from '../server/dailyDigest.ts';
test('the digest copes with sites or assignments that have no name or id', () => {
  const sites: any[] = [{ id: 's1', name: 'Alpha' }, { id: 's2' }, { name: 'No id' }];
  assert.doesNotThrow(() => scopeFor(['Alpha', undefined as any, ''], sites));
  const src: any = { ...base, sites, registers: { action_plans: [{ id: 'p', site: 'Alpha', targetDate: '2026-12-01', status: 'Open' }] } };
  assert.doesNotThrow(() => buildDigest(src, scopeFor(['Alpha'], sites), now));
});
