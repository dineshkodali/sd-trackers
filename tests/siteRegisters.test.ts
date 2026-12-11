import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SITE_REGISTERS, HOST_GROUPS, PROFILE_GROUPS, SITE_REGISTER_BY_KEY, toSnake, registerRuleViolation, defectStatusOf } from '../src/config/siteRegisters.ts';
import { APP_PAGES_REGISTRY } from '../src/config/pageRegistry.ts';
import { toDatabaseRow, fromDatabaseRow, TABLE_COLUMNS } from '../server/schemaAdapter.ts';
import { ENTITY_REGISTRY, TABLE_SITE_COLUMN } from '../server/routes/db.ts';
import { TABLE_PAGE_MAP } from '../src/config/pagePermissionsConfig.ts';
import { KNOWN_TABLES } from '../server/liveSchema.ts';

const reg = (k: string) => SITE_REGISTER_BY_KEY[k];
const pageIds = new Set(APP_PAGES_REGISTRY.map(p => p.id));

test('every register is sound: unique keys and columns, real host page, date key exists', () => {
  const keys = new Set<string>();
  for (const r of SITE_REGISTERS) {
    assert.ok(!keys.has(r.key), `duplicate ${r.key}`); keys.add(r.key);
    assert.ok(pageIds.has(r.hostPage), `${r.key}: unknown page ${r.hostPage}`);
    assert.ok(r.fields.some(f => f.key === r.dateKey), `${r.key}: dateKey`);
    const cols = r.fields.map(f => toSnake(f.key));
    assert.equal(new Set(cols).size, cols.length, `${r.key}: duplicate column`);
    for (const c of cols) assert.ok(!['id', 'site', 'data', 'attachments', 'created_at', 'updated_at', 'created_by'].includes(c), `${r.key}: reserved ${c}`);
    for (const f of r.fields) if (f.type === 'select') assert.ok(f.options?.length, `${r.key}.${f.key} needs options`);
  }
});

test('all 25 requested registers exist', () => {
  assert.equal(SITE_REGISTERS.length, 25);
  for (const k of ['order_booker', 'order_milk', 'order_water', 'order_fruit_snacks', 'inventory_bedding', 'order_amazon', 'inventory_cutlery',
    'visit_nhs', 'visit_police', 'visit_ambulance', 'visit_social_worker', 'visit_contractors', 'visit_routine_service', 'visit_occupational_therapist', 'visit_other',
    'crh_visits', 'crh_maintenance_defects', 'site_activities', 'ukvi_audits', 'council_audits', 'other_vcs_visits', 'action_plans',
    'meeting_staff', 'meeting_residential', 'meeting_mdt']) assert.ok(reg(k), k);
});

test('dropdown contents match the specification', () => {
  const opts = (k: string, f: string) => reg(k).fields.find(x => x.key === f)!.options;
  assert.deepEqual(opts('order_milk', 'item'), ['Brown bread', 'White bread', 'Whole milk', 'Semi-skimmed milk']);
  assert.deepEqual(opts('order_fruit_snacks', 'itemName'), ['Oranges', 'Apples', 'Pears', 'Bananas', 'Cakes', 'Olives', 'Yogurts', 'Ayran drinks']);
  assert.deepEqual(opts('crh_visits', 'visitType'), ['Assurance Audit', 'Inspection', 'BAU Audit']);
  assert.deepEqual(opts('action_plans', 'status'), ['Open', 'In Progress', 'Completed']);
  assert.equal(opts('action_plans', 'category')!.length, 7);
  assert.deepEqual(opts('order_booker', 'receivedStatus'), ['Received', 'Not Received']);
});

test('police and ambulance visits carry the CAD reference; contractors need a company', () => {
  assert.ok(reg('visit_police').fields.some(f => f.key === 'cadReference'));
  assert.ok(reg('visit_ambulance').fields.some(f => f.key === 'cadReference'));
  assert.ok(reg('visit_contractors').fields.some(f => f.key === 'companyName' && f.required));
});

test('rules: defect cannot close without both pictures; received needs a date; completed plan needs a completion date', () => {
  const pic = [{ id: 'a', name: 'x.jpg' }];
  assert.match(registerRuleViolation(reg('crh_maintenance_defects'), { closedDate: '2026-01-02', beforePictures: pic })!, /before picture and an after/);
  assert.equal(registerRuleViolation(reg('crh_maintenance_defects'), { closedDate: '2026-01-02', beforePictures: pic, afterPictures: pic }), null);
  assert.equal(registerRuleViolation(reg('crh_maintenance_defects'), { dateRaised: '2026-01-01' }), null);
  assert.ok(registerRuleViolation(reg('order_milk'), { receivedStatus: 'Received' }));
  assert.equal(registerRuleViolation(reg('order_milk'), { receivedStatus: 'Received', receivedDate: '2026-01-02' }), null);
  assert.ok(registerRuleViolation(reg('action_plans'), { status: 'Completed' }));
  assert.equal(defectStatusOf({ closeDueDate: '2026-01-01' }, '2026-02-01'), 'Overdue');
  assert.equal(defectStatusOf({ closeDueDate: '2026-01-01', closedDate: '2026-01-05' }, '2026-02-01'), 'Closed');
});

test('every register is placed on an existing page and on the property profile', () => {
  const placed = new Set<string>();
  for (const [page, groups] of Object.entries(HOST_GROUPS)) {
    assert.ok(pageIds.has(page), page);
    for (const g of groups) for (const v of g.views) { placed.add(v.register); assert.ok(reg(v.register)); }
  }
  const onProfile = new Set(PROFILE_GROUPS.flatMap(g => g.views.map(v => v.register)));
  for (const r of SITE_REGISTERS) { assert.ok(placed.has(r.key), `${r.key} not on a page`); assert.ok(onProfile.has(r.key), `${r.key} not on profile`); }
});

test('server wiring: entity, site column, page permission, known table, columns', () => {
  for (const r of SITE_REGISTERS) {
    assert.equal(ENTITY_REGISTRY[r.key]?.table, r.key);
    assert.equal(TABLE_SITE_COLUMN[r.key], 'site');
    assert.equal(TABLE_PAGE_MAP[r.key], r.hostPage);
    assert.ok(KNOWN_TABLES.includes(r.key));
    for (const f of r.fields) assert.ok(TABLE_COLUMNS[r.key].has(toSnake(f.key)), `${r.key}.${f.key}`);
  }
});

test('saving and reading a milk delivery keeps every field and the uploaded delivery note', () => {
  const note = [{ id: 'f1', name: 'note.pdf', size: 10, type: 'application/pdf', dataUrl: 'data:application/pdf;base64,AAAA' }];
  const rec = { id: 'order_milk-1', site: 'Alpha House', orderedDate: '2026-03-01', supplierName: 'Dairy Co', item: 'Whole milk', orderedQuantity: 40,
    receivedQuantity: 38, requestedDeliveryDate: '2026-03-02', receivedDate: '2026-03-02', receivedStatus: 'Received', deliveryNote: note };
  const row: any = toDatabaseRow('order_milk', rec);
  assert.equal(row.site, 'Alpha House'); assert.equal(row.ordered_quantity, 40); assert.equal(row.item, 'Whole milk');
  assert.equal(row.delivery_note[0].dataUrl, note[0].dataUrl);
  assert.equal(row.data.deliveryNote[0].dataUrl, undefined, 'the upload is stored once');
  const back: any = fromDatabaseRow('order_milk', row);
  assert.equal(back.orderedQuantity, 40); assert.equal(back.receivedStatus, 'Received'); assert.equal(back.deliveryNote[0].name, 'note.pdf');
});

test('migration file is in step with the register definitions', () => {
  const sql = fs.readFileSync('db/migrations/044_site_registers.sql', 'utf8');
  const schema = fs.readFileSync('db/schema.sql', 'utf8');
  for (const r of SITE_REGISTERS) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${r.key} \\(`));
    assert.ok(schema.includes(`CREATE TABLE IF NOT EXISTS public.${r.key} (`), `${r.key} missing from schema.sql`);
    for (const f of r.fields) assert.ok(sql.includes(`ADD COLUMN IF NOT EXISTS ${toSnake(f.key)} `), `${r.key}.${f.key}`);
  }
});
