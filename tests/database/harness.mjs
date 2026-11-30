// Clean-room database harness: in-process Postgres (PGlite, no network, no Supabase project, no production data).
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
const newDb = () => new PGlite({ extensions: { uuid_ossp, pgcrypto } });

export const root = path.resolve(import.meta.dirname, '..', '..');

// The surroundings Supabase normally provides.
const SUPABASE_STUBS = `
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, raw_user_meta_data jsonb DEFAULT '{}'::jsonb);
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
  CREATE SCHEMA IF NOT EXISTS storage;
  CREATE TABLE IF NOT EXISTS storage.buckets (id text PRIMARY KEY, name text, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[]);
  CREATE TABLE IF NOT EXISTS storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb);
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
`;

export function migrationFiles() {
  const dir = path.join(root, 'db', 'migrations');
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => path.join(dir, f));
}

/** Fresh database with stubs + db/schema.sql applied. */
export async function freshFromSchema() {
  const db = newDb();
  await db.exec(SUPABASE_STUBS);
  await db.exec(fs.readFileSync(path.join(root, 'db', 'schema.sql'), 'utf8'));
  return db;
}

/** Fresh database with stubs + every migration in order (no schema.sql). */
export async function freshFromMigrations() {
  const db = newDb();
  await db.exec(SUPABASE_STUBS);
  const results = [];
  for (const f of migrationFiles()) {
    try {
      await db.exec(fs.readFileSync(f, 'utf8'));
      results.push({ file: path.basename(f), ok: true });
    } catch (e) {
      results.push({ file: path.basename(f), ok: false, error: e.message });
    }
  }
  return { db, results };
}

export async function tables(db) {
  const r = await db.query(
    `SELECT c.relname AS name, c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' ORDER BY 1`,
  );
  return r.rows;
}
