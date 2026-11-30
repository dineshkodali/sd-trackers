#!/usr/bin/env node
// Starts the production bundle in a SANDBOX working directory that has no .env, with every database/Supabase
// variable replaced by a harmless placeholder. Reason: server/index.ts calls dotenv on <cwd>/.env and runs schema
// migration + reference-data seeding at boot (audit AF-001), so starting it from the repo root on a developer machine
// can reach the REAL database. Emptying variables does not help (an empty/unset variable is refilled from .env).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'sdtracker-sandbox-'));
const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(sandbox, to), { recursive: true });
copy('dist', 'dist'); copy('db', 'db'); copy('status', 'status');
fs.mkdirSync(path.join(sandbox, 'public'), { recursive: true }); copy('public/templates', 'public/templates');
// The bundle keeps its npm packages external; link them (read-only use) instead of copying.
fs.symlinkSync(path.join(root, 'node_modules'), path.join(sandbox, 'node_modules'), 'junction');
if (fs.existsSync(path.join(sandbox, '.env'))) throw new Error('sandbox must not contain .env');

const env = {};
for (const [k, v] of Object.entries(process.env)) {
  if (/SUPABASE|DATABASE_URL|DIRECT_URL|POOLER|SMTP|BREAKGLASS|AUTH_TOKEN_SECRET/i.test(k) && !/^E2E_/.test(k)) continue; // never inherit real settings
  env[k] = v;
}
Object.assign(env, {
  NODE_ENV: 'production',
  PORT: process.env.PORT || '3021',
  SUPABASE_URL: process.env.E2E_SUPABASE_URL || 'http://127.0.0.1:9',
  SUPABASE_SERVICE_ROLE_KEY: process.env.E2E_SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-key',
  SUPABASE_ANON_KEY: process.env.E2E_SUPABASE_ANON_KEY || 'placeholder-anon-key',
});
const child = spawn(process.execPath, [path.join(sandbox, 'dist', 'server.cjs')], { cwd: sandbox, env, stdio: 'inherit' });
const stop = () => { child.kill(); try { fs.unlinkSync(path.join(sandbox, 'node_modules')); fs.rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ } };
process.on('SIGINT', stop); process.on('SIGTERM', stop); child.on('exit', (c) => { stop(); process.exit(c ?? 0); });
