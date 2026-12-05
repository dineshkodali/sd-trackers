import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INITIAL_ROLE_PERMISSIONS } from '../src/data/initialData.ts';

test('SU Users full control is on for every role by default, Staff included', () => {
  for (const [role, perms] of Object.entries(INITIAL_ROLE_PERMISSIONS)) {
    assert.equal(perms.canManageSuUsers, true, `${role} should have SU Users control by default`);
  }
});

test('Service Users Master tables are governed by the suMaster policy (writes and deletes)', () => {
  const src = readFileSync(new URL('../server/routes/db.ts', import.meta.url), 'utf8');
  for (const table of ['service_users', 'service_user_contacts', 'service_user_household', 'service_user_support', 'service_user_documents']) {
    const line = src.split('\n').find(l => l.includes(`table: '${table}'`) && l.includes('alias: true'));
    assert.ok(line, `${table} alias entry exists`);
    assert.match(line!, /write: 'suMaster'/, `${table} write policy`);
    assert.match(line!, /remove: 'suMaster'/, `${table} remove policy`);
  }
});

test('the role_permissions column exists in schema.sql, the adapter and a migration', () => {
  const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
  const adapter = readFileSync(new URL('../server/schemaAdapter.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../db/migrations/041_rbac_su_users_permission.sql', import.meta.url), 'utf8');
  assert.match(schema, /can_manage_su_users BOOLEAN DEFAULT TRUE/);
  assert.match(adapter, /'canManageSuUsers', 'can_manage_su_users'/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS can_manage_su_users/);
});
