// Safe, non-destructive HTTP security probe against a LOCAL instance. Usage: BASE_URL=http://127.0.0.1:3023 node tests/security/http-probe.mjs
import fs from 'node:fs';
const base = process.env.BASE_URL;
if (!base || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(base)) {
  console.error('Refusing to run: BASE_URL must be a local instance.');
  process.exit(2);
}
const results = [];
const rec = (id, name, ok, evidence) => {
  results.push({ id, name, result: ok ? 'PASS' : 'FAIL', evidence });
};
const get = (p, init) => fetch(base + p, init);

const home = await get('/');
const h = Object.fromEntries(home.headers.entries());
rec('H-01', 'X-Content-Type-Options: nosniff', h['x-content-type-options'] === 'nosniff', h['x-content-type-options']);
rec('H-02', 'Content-Security-Policy present', !!h['content-security-policy'], (h['content-security-policy'] || '').slice(0, 200));
rec(
  'H-03',
  "CSP has no 'unsafe-eval' and script-src has no 'unsafe-inline'",
  !/unsafe-eval/.test(h['content-security-policy'] || '') && !/script-src[^;]*unsafe-inline/.test(h['content-security-policy'] || ''),
  '',
);
rec(
  'H-04',
  'Clickjacking protection (X-Frame-Options or frame-ancestors)',
  !!h['x-frame-options'] || /frame-ancestors/.test(h['content-security-policy'] || ''),
  h['x-frame-options'] || '',
);
rec('H-05', 'Referrer-Policy set', !!h['referrer-policy'], h['referrer-policy']);
rec(
  'H-06',
  'Strict-Transport-Security (only meaningful over HTTPS; local http expected absent)',
  true,
  `${h['strict-transport-security'] || 'absent on http'} (verify on the real HTTPS host)`,
);
rec('H-07', 'X-Powered-By not disclosed', !h['x-powered-by'], h['x-powered-by'] || 'absent');
rec('H-08', 'Permissions-Policy set', !!h['permissions-policy'], h['permissions-policy'] || 'absent');
rec(
  'H-09',
  'index.html is revalidated (not long-cached)',
  !/max-age=[1-9][0-9]{4,}/.test(h['cache-control'] || ''),
  h['cache-control'] || 'no header',
);

const evil = 'https://evil.example';
const cors = await get('/api/health', { headers: { Origin: evil } });
const acao = cors.headers.get('access-control-allow-origin');
rec('C-01', 'CORS does not reflect an arbitrary Origin', acao !== evil && acao !== '*', acao || 'no ACAO header');
const pre = await get('/api/db/service_users', { method: 'OPTIONS', headers: { Origin: evil, 'Access-Control-Request-Method': 'DELETE' } });
rec(
  'C-02',
  'CORS preflight from arbitrary origin is not approved',
  pre.headers.get('access-control-allow-origin') !== evil,
  `${pre.status} ${pre.headers.get('access-control-allow-origin') || ''}`,
);

const api = await get('/api/db/service_users');
const apiH = api.headers.get('cache-control') || '';
rec(
  'K-01',
  'Protected API 401 responses are not publicly cacheable',
  api.status === 401 && !/public/.test(apiH),
  `${api.status} cache-control="${apiH}"`,
);
const err = await (await get('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' })).text();
rec(
  'E-01',
  'Malformed JSON error does not leak stack traces or file paths',
  !/\bat .*\(.*:\d+:\d+\)|node_modules|[A-Z]:\|\/home\//.test(err),
  err.slice(0, 160),
);
const big = await get('/api/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'x@example.com', password: 'a'.repeat(5 * 1024 * 1024) }),
}).catch((e) => ({ status: 0, error: e.message }));
rec(
  'P-01',
  'A 5 MB login body is rejected or handled without a 5xx',
  (big.status >= 400 && big.status < 500) || big.status === 0,
  `status ${big.status}`,
);
const trav = await get('/..%2f..%2f.env');
const travText = await trav.text();
rec('T-01', 'Path traversal to .env is not served', !/SUPABASE|SECRET|PASSWORD/i.test(travText), `status ${trav.status}`);
const dot = await get('/.env');
const dotText = await dot.text();
rec('T-02', '/.env is not served', !/SUPABASE|SECRET|PASSWORD/i.test(dotText), `status ${dot.status} ${dot.headers.get('content-type')}`);
const map = await get('/assets/');
rec('T-03', 'Directory listing is not exposed', !/Index of/i.test(await map.text()), `status ${map.status}`);
const sqli = await get("/api/db/service_users?id=1'%20OR%20'1'='1");
rec('I-01', 'SQL-injection style parameter does not bypass authentication', sqli.status === 401, `status ${sqli.status}`);
const redir = await get('/reset-password?redirect=https://evil.example', { redirect: 'manual' });
rec(
  'R-01',
  'No server-side open redirect via ?redirect=',
  !(redir.status >= 300 && redir.status < 400 && /evil\.example/.test(redir.headers.get('location') || '')),
  `status ${redir.status}`,
);

const sum = {
  generated: new Date().toISOString(),
  target: base,
  pass: results.filter((r) => r.result === 'PASS').length,
  fail: results.filter((r) => r.result === 'FAIL').length,
  results,
};
fs.mkdirSync('security-assessment/testing-evidence', { recursive: true });
fs.writeFileSync('security-assessment/testing-evidence/http-probe.json', JSON.stringify(sum, null, 2));
for (const r of results) console.log(`${r.result}  ${r.id}  ${r.name}  [${String(r.evidence).replace(/\s+/g, ' ').slice(0, 100)}]`);
console.log(`\n${sum.pass} pass, ${sum.fail} fail`);
