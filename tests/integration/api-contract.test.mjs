// API contract/authorisation tests against the REAL production bundle (dist/server.cjs), no database needed.
// Boots the server on a random port with placeholder Supabase values, then checks anonymous behaviour only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
let child, base;

const freePort = () =>
  new Promise((res) => {
    const s = net.createServer().listen(0, () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });

before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['scripts/ci/start-isolated.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
      SUPABASE_ANON_KEY: 'placeholder',
      // Blank on purpose: dotenv never overrides variables already set, so a developer's real .env cannot leak in.
      DATABASE_URL: '',
      SUPABASE_POOLER_URL: '',
      DIRECT_URL: '',
      SUPABASE_DB_URL: '',
      SUPABASE_SECRET_KEY: '',
      SUPABASE_PUBLISHABLE_KEY: '',
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
      VITE_SUPABASE_PUBLISHABLE_KEY: '',
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('server did not start (run `npm run build` first)');
});
after(() => child?.kill());

test('GET /api/health returns the documented JSON shape', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(typeof body.service, 'string');
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
});

const PROTECTED = [
  '/api/db/service_users',
  '/api/db/profiles',
  '/api/su/archive-requests',
  '/api/oyster/cards',
  '/api/page-access',
  '/api/dashboards',
  '/api/lifecycle/history',
  '/api/finance/summary',
  '/api/report-history',
  '/api/transport-funding/requests',
];
for (const p of PROTECTED) {
  test(`anonymous GET ${p} is rejected with 401/403 and no data`, async () => {
    const res = await fetch(base + p);
    assert.ok([401, 403].includes(res.status), `status ${res.status}`);
    assert.notEqual(res.status, 200);
  });
}

test('an invalid bearer token is rejected, not treated as anonymous-allowed', async () => {
  const res = await fetch(`${base}/api/db/service_users`, { headers: { Authorization: 'Bearer not-a-real-token' } });
  assert.ok([401, 403].includes(res.status), `status ${res.status}`);
});

test('anonymous write attempts are rejected', async () => {
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const res = await fetch(`${base}/api/db/service_users`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: method === 'DELETE' ? undefined : '{}',
    });
    assert.ok([401, 403].includes(res.status), `${method} -> ${res.status}`);
  }
});

test('malformed JSON body gets a 4xx, not a 500', async () => {
  const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad json' });
  assert.ok(res.status >= 400 && res.status < 500, `status ${res.status}`);
});

test('responses carry baseline security headers', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(res.headers.get('content-security-policy'), 'CSP missing');
  assert.ok(!res.headers.get('x-powered-by'), 'x-powered-by should be disabled');
});

test('the SPA shell is served for deep links (refresh works)', async () => {
  for (const p of ['/', '/su-users', '/room-checks']) {
    const res = await fetch(base + p);
    assert.equal(res.status, 200, p);
    assert.match(res.headers.get('content-type'), /text\/html/);
  }
});
