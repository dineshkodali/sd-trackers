// Supabase/Postgres RLS test matrix on a throwaway in-process database (synthetic data only, no network).
// Output: security-assessment/testing-evidence/rls-matrix.json and rls-matrix.md
import fs from 'node:fs';
import path from 'node:path';
import { freshFromSchema, root } from '../database/harness.mjs';

const db = await freshFromSchema();
// Apply migrations on top, as a real database would have them (skip the two known-broken ones).
for (const f of fs
  .readdirSync(path.join(root, 'db', 'migrations'))
  .filter((x) => x.endsWith('.sql'))
  .sort()) {
  try {
    await db.exec(fs.readFileSync(path.join(root, 'db', 'migrations', f), 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    /* recorded by database.test.mjs */
  }
}

const tables = (
  await db.query(
    `SELECT c.relname, c.relrowsecurity rls, c.relforcerowsecurity frls FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind='r' ORDER BY 1`,
  )
).rows;
const policies = (
  await db.query(`SELECT tablename, policyname, cmd, roles::text roles, qual, with_check FROM pg_policies WHERE schemaname='public'`)
).rows;
const ROLES = ['anon', 'authenticated'];
const CMDS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];

const matrix = [];
for (const t of tables) {
  const row = { table: t.relname, rls_enabled: t.rls, access: {} };
  for (const role of ROLES) {
    row.access[role] = {};
    for (const cmd of CMDS) {
      const granted = (await db.query(`SELECT has_table_privilege($1, $2, $3) AS g`, [role, `public.${t.relname}`, cmd])).rows[0].g;
      if (!granted) {
        row.access[role][cmd] = 'DENIED (no grant)';
        continue;
      }
      if (!t.rls) {
        row.access[role][cmd] = 'OPEN (RLS off)';
        continue;
      }
      const applicable = policies.filter(
        (p) => p.tablename === t.relname && (p.cmd === 'ALL' || p.cmd === cmd) && (p.roles.includes(role) || p.roles.includes('public')),
      );
      if (!applicable.length) {
        row.access[role][cmd] = 'DENIED (no policy)';
        continue;
      }
      const open = applicable.some(
        (p) => (p.qual ?? 'true') === 'true' && (cmd === 'SELECT' || cmd === 'DELETE' || (p.with_check ?? 'true') === 'true'),
      );
      row.access[role][cmd] = open ? 'OPEN (unconditional policy)' : 'CONDITIONAL';
    }
  }
  matrix.push(row);
}

// Live proof with synthetic rows: what can the anon role actually do to service_users?
const proof = [];
const attempt = async (label, sql) => {
  try {
    const r = await db.query(sql);
    proof.push({ label, outcome: 'ALLOWED', rows: r.rows?.length ?? r.affectedRows ?? 0 });
  } catch (e) {
    proof.push({ label, outcome: 'REJECTED', reason: e.message.slice(0, 120) });
  }
};
await db
  .exec(
    `RESET ROLE; INSERT INTO public.sites (id, name) VALUES ('syn-site','Synthetic Site') ON CONFLICT DO NOTHING;
  INSERT INTO public.service_users (id, su_reference, first_name, last_name, site_id) VALUES ('syn-1','SYN-0001','Synthetic','Person','syn-site') ON CONFLICT DO NOTHING;`,
  )
  .catch((e) => proof.push({ label: 'seed synthetic row', outcome: 'ERROR', reason: e.message.slice(0, 160) }));
for (const role of ROLES) {
  await db.exec(`SET ROLE ${role}`);
  await attempt(`${role}: SELECT service_users`, `SELECT id, first_name, last_name FROM public.service_users`);
  await attempt(`${role}: UPDATE service_users`, `UPDATE public.service_users SET last_name='Tampered' WHERE id='syn-1' RETURNING id`);
  await attempt(
    `${role}: INSERT service_users`,
    `INSERT INTO public.service_users (id, su_reference, first_name, last_name) VALUES ('syn-2','SYN-0002','Injected','Row') RETURNING id`,
  );
  await attempt(`${role}: DELETE service_users`, `DELETE FROM public.service_users WHERE id='syn-1' RETURNING id`);
  await db.exec('RESET ROLE');
}

const summary = {};
for (const role of ROLES)
  for (const cmd of CMDS) summary[`${role}.${cmd}`] = matrix.filter((m) => m.access[role][cmd].startsWith('OPEN')).map((m) => m.table);
const out = {
  generated: new Date().toISOString(),
  tables: matrix.length,
  rls_disabled: matrix.filter((m) => !m.rls_enabled).map((m) => m.table),
  open_counts: Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, v.length])),
  open_tables: summary,
  live_proof: proof,
  matrix,
};
const dir = path.join(root, 'security-assessment', 'testing-evidence');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'rls-matrix.json'), JSON.stringify(out, null, 2));
const md = [
  '# RLS matrix (synthetic database built from db/schema.sql + migrations)',
  '',
  `Tables: ${out.tables}. RLS disabled on: ${out.rls_disabled.join(', ') || 'none'}.`,
  '',
  '| Role.Command | Tables with unconditional access |',
  '|---|---:|',
  ...Object.entries(out.open_counts).map(([k, v]) => `| ${k} | ${v} |`),
  '',
  '## Live proof (synthetic row)',
  '',
  '| Attempt | Outcome |',
  '|---|---|',
  ...proof.map((p) => `| ${p.label} | ${p.outcome}${p.reason ? ' - ' + p.reason : ''} |`),
].join('\n');
fs.writeFileSync(path.join(dir, 'rls-matrix.md'), md + '\n');
console.log(md);
