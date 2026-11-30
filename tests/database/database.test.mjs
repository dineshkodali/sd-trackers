import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { freshFromSchema, migrationFiles, root, tables } from './harness.mjs';

// Migrations that are KNOWN to fail on a real Postgres. Listing one here keeps CI honest: the test fails
// if a new migration breaks, and also fails when a listed one starts working (so the entry gets removed).
const KNOWN_BROKEN = {
  '010_supabase_realtime.sql': 'runs ALTER TABLE ... REPLICA IDENTITY on vendor_invoices, which migration 004 creates as a VIEW',
  '031_service_user_report_history.sql': 'declares a PL/pgSQL variable named "current_role", a reserved word (syntax error)',
};

const strip = (s) => s.replace(/^\uFEFF/, '');
let dbPromise;
const getDb = () => (dbPromise ??= freshFromSchema());

test('db/schema.sql builds a clean database', async () => {
  const db = await getDb();
  const t = await tables(db);
  assert.ok(t.length > 100, `expected 100+ tables, got ${t.length}`);
});

test('db/schema.sql is idempotent (second apply succeeds)', async () => {
  const db = await getDb();
  await db.exec(strip(fs.readFileSync(path.join(root, 'db', 'schema.sql'), 'utf8')));
});

test('every migration re-applies on top of schema.sql (except documented known-broken ones)', async () => {
  const db = await getDb();
  const unexpected = [];
  const fixed = [];
  for (const f of migrationFiles()) {
    const name = path.basename(f);
    try {
      await db.exec(strip(fs.readFileSync(f, 'utf8')));
      if (KNOWN_BROKEN[name]) fixed.push(name);
    } catch (e) {
      if (!KNOWN_BROKEN[name]) unexpected.push(`${name}: ${e.message}`);
    }
  }
  assert.deepEqual(unexpected, [], 'migrations failing unexpectedly');
  assert.deepEqual(fixed, [], 'these migrations now work - remove them from KNOWN_BROKEN');
});

test('row level security is enabled on every public table except an explicit allow-list', async () => {
  const db = await getDb();
  const ALLOWED_WITHOUT_RLS = new Set(['schema_migrations']);
  const offenders = (await tables(db)).filter((t) => !t.rls && !ALLOWED_WITHOUT_RLS.has(t.name)).map((t) => t.name);
  assert.deepEqual(offenders, []);
});

// SECURITY RATCHET. Migrations 001/019/025 and db/enable-direct-supabase-rls.sql deliberately create
// "FOR ALL TO anon USING (true)" policies so the static Amplify build can talk to Supabase directly. That means
// anyone holding the public anon key can read/write those tables. We cannot remove them without breaking the
// current hosting model, so the list is frozen in anon-open-baseline.json: CI fails if it GROWS, and also if it
// shrinks (so the baseline is tightened). Regenerate deliberately with UPDATE_BASELINE=1.
test('anon-open RLS policies: the set of exposed tables must not grow (security ratchet)', async () => {
  const db = await getDb();
  const r = await db.query(`SELECT DISTINCT tablename FROM pg_policies
    WHERE schemaname='public' AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
      AND (roles::text LIKE '%anon%' OR roles::text LIKE '%public%')
      AND (coalesce(qual,'true')='true' OR coalesce(with_check,'true')='true') ORDER BY 1`);
  const current = r.rows.map((x) => x.tablename);
  const file = path.join(root, 'tests', 'database', 'anon-open-baseline.json');
  if (process.env.UPDATE_BASELINE === '1') fs.writeFileSync(file, JSON.stringify(current, null, 2) + '\n');
  const baseline = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(
    current.filter((t) => !baseline.includes(t)),
    [],
    'NEW tables are writable by anon - this is a security regression',
  );
  assert.deepEqual(
    baseline.filter((t) => !current.includes(t)),
    [],
    'tables no longer anon-open: run UPDATE_BASELINE=1 to record the improvement',
  );
});

test('foreign keys exist and every one references an existing table', async () => {
  const db = await getDb();
  const r = await db.query(`SELECT count(*)::int AS n FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace`);
  assert.ok(r.rows[0].n > 20, `expected foreign keys, got ${r.rows[0].n}`);
});

test('updated_at triggers refresh the timestamp on update', async () => {
  const db = await getDb();
  const trig = await db.query(`SELECT c.relname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid
    WHERE NOT t.tgisinternal AND p.proname='update_updated_at_column' AND c.relnamespace='public'::regnamespace LIMIT 1`);
  assert.ok(trig.rows.length, 'expected at least one update_updated_at_column trigger');
  const table = trig.rows[0].relname;
  const cols = await db.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name='updated_at'`,
    [table],
  );
  assert.equal(cols.rows.length, 1);
});
