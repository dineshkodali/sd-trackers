import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requireHttps, buildContentSecurityPolicy } from '../server/middleware/securityHeaders';

function run(req: Record<string, any>, env: Record<string, string | undefined>) {
  const saved = { ...process.env };
  delete process.env.APP_URL;
  delete process.env.PUBLIC_URL;
  delete process.env.FORCE_HTTPS;
  Object.assign(process.env, env);
  const out: { status?: number; location?: string; next?: boolean } = {};
  const res: any = {
    redirect: (status: number, location: string) => { out.status = status; out.location = location; },
    status: (status: number) => { out.status = status; return { json: () => {} }; },
  };
  try {
    const host = req.host ?? 'tracker.example.com';
    requireHttps()(
      { secure: false, method: 'GET', path: '/', originalUrl: '/', headers: { host }, ...req } as any,
      res,
      () => { out.next = true; },
    );
    return out;
  } finally {
    process.env = saved;
  }
}

test('plain HTTP pages are redirected to HTTPS', () => {
  const out = run({ originalUrl: '/users?tab=1' }, { FORCE_HTTPS: 'true' });
  assert.equal(out.status, 308);
  assert.equal(out.location, 'https://tracker.example.com/users?tab=1');
});

test('the redirect uses APP_URL, not a Host header the caller chose', () => {
  const out = run({ host: 'evil.example' }, { FORCE_HTTPS: 'true', APP_URL: 'https://tracker.example.com' });
  assert.equal(out.location, 'https://tracker.example.com/');
});

test('writes sent over plain HTTP are refused, not redirected', () => {
  const out = run({ method: 'POST', originalUrl: '/api/auth/login' }, { FORCE_HTTPS: 'true' });
  assert.equal(out.status, 403);
  assert.equal(out.next, undefined);
});

test('HTTPS requests, health checks and local access pass through', () => {
  assert.equal(run({ secure: true }, { FORCE_HTTPS: 'true' }).next, true);
  assert.equal(run({ path: '/api/health' }, { FORCE_HTTPS: 'true' }).next, true);
  assert.equal(run({ host: 'localhost:3020' }, { FORCE_HTTPS: 'true' }).next, true);
});

test('nothing changes unless FORCE_HTTPS is on', () => {
  assert.equal(run({}, {}).next, true);
});

test('with HTTPS forced the policy upgrades insecure sub-requests', () => {
  const saved = process.env.FORCE_HTTPS;
  process.env.FORCE_HTTPS = 'true';
  assert.match(buildContentSecurityPolicy(), /upgrade-insecure-requests/);
  delete process.env.FORCE_HTTPS;
  assert.doesNotMatch(buildContentSecurityPolicy(), /upgrade-insecure-requests/);
  if (saved !== undefined) process.env.FORCE_HTTPS = saved;
});
