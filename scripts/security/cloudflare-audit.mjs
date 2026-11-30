#!/usr/bin/env node
// READ-ONLY Cloudflare / DNS / TLS / header audit. Only HTTP GET and DNS/TLS lookups. Never modifies anything.
// Env: AUDIT_HOSTNAME (required; a host YOU own), CLOUDFLARE_API_TOKEN (read-only token; optional), CLOUDFLARE_ZONE_ID (optional).
// Output: security-assessment/testing-evidence/cloudflare-audit.json and a GitHub job summary. The token is never printed.
import dns from 'node:dns/promises';
import fs from 'node:fs';
import tls from 'node:tls';

const host = process.env.AUDIT_HOSTNAME;
const token = process.env.CLOUDFLARE_API_TOKEN;
let zoneId = process.env.CLOUDFLARE_ZONE_ID;
if (!host || !/^[a-z0-9.-]+$/i.test(host)) { console.error('AUDIT_HOSTNAME is required (hostname only, no scheme).'); process.exit(2); }

const cats = {}; // category -> { result, findings: [] }
const set = (cat, result, finding) => { cats[cat] ??= { result: 'PASS', findings: [] }; if (finding) cats[cat].findings.push(finding); const rank = ['PASS', 'FINDINGS', 'FAIL']; if (result && rank.indexOf(result) > rank.indexOf(cats[cat].result)) cats[cat].result = result; };
const notConfigured = (cat, why) => { cats[cat] = { result: 'NOT CONFIGURED', findings: [why] }; };

// --- DNS (resolver view, no zone access needed)
try {
  const [a, aaaa, cname, txt] = await Promise.all([dns.resolve4(host).catch(() => []), dns.resolve6(host).catch(() => []), dns.resolveCname(host).catch(() => []), dns.resolveTxt(host).catch(() => [])]);
  cats['Cloudflare DNS'] = { result: 'PASS', findings: [] };
  set('Cloudflare DNS', null, `A=${a.join(',') || '-'} AAAA=${aaaa.join(',') || '-'} CNAME=${cname.join(',') || '-'} TXT records=${txt.length}`);
  const cfRanges = /^(104\.(1[6-9]|2[0-9]|3[01])\.|172\.(6[4-9]|7[01])\.|173\.245\.|103\.2[12]\.|141\.101\.|108\.162\.|190\.93\.|188\.114\.|197\.234\.|198\.41\.|162\.15[89]\.|131\.0\.7[2-5]\.)/;
  if (a.length && !a.every((ip) => cfRanges.test(ip))) set('Cloudflare DNS', 'FINDINGS', 'Resolved address is not in a known Cloudflare range: the origin may be directly exposed or the record is not proxied.');
  if (!txt.flat().some((t) => /v=spf1/.test(t))) set('Cloudflare DNS', 'FINDINGS', 'No SPF TXT record on this host (relevant if it sends mail).');
} catch (e) { cats['Cloudflare DNS'] = { result: 'BLOCKED', findings: [e.message] }; }

// --- TLS. rejectUnauthorized:false is deliberate and safe here: no request is sent, we only READ the certificate and report whether it is trusted (s.authorized).
await new Promise((resolve) => {
  const s = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 10000 }, () => {
    const cert = s.getPeerCertificate(); const days = Math.floor((new Date(cert.valid_to) - Date.now()) / 86400000);
    cats['Cloudflare SSL/TLS'] = { result: 'PASS', findings: [`protocol=${s.getProtocol()} issuer=${cert.issuer?.O || cert.issuer?.CN} expires_in_days=${days} chain_authorized=${s.authorized}`] };
    if (!s.authorized) set('Cloudflare SSL/TLS', 'FAIL', `Certificate not trusted: ${s.authorizationError}`);
    if (days < 21) set('Cloudflare SSL/TLS', 'FINDINGS', `Certificate expires in ${days} days.`);
    if (!/TLSv1\.[23]/.test(s.getProtocol())) set('Cloudflare SSL/TLS', 'FAIL', `Negotiated ${s.getProtocol()}.`);
    s.end(); resolve();
  });
  s.on('error', (e) => { cats['Cloudflare SSL/TLS'] = { result: 'BLOCKED', findings: [e.message] }; resolve(); });
  s.on('timeout', () => { s.destroy(); cats['Cloudflare SSL/TLS'] ??= { result: 'BLOCKED', findings: ['timeout'] }; resolve(); });
});
// Old protocol must be refused
await new Promise((resolve) => {
  const s = tls.connect({ host, port: 443, servername: host, maxVersion: 'TLSv1.1', minVersion: 'TLSv1', rejectUnauthorized: false, timeout: 8000 }, () => { set('Cloudflare SSL/TLS', 'FAIL', 'Server accepted TLS 1.1 or older.'); s.end(); resolve(); });
  s.on('error', () => resolve()); s.on('timeout', () => { s.destroy(); resolve(); });
});

// --- HTTP behaviour (GET only)
const get = async (url, init = {}) => { try { return await fetch(url, { redirect: 'manual', ...init }); } catch (e) { return { status: 0, headers: new Headers(), error: e.message }; } };
const http = await get(`http://${host}/`);
if (!(http.status >= 300 && http.status < 400 && /^https:/.test(http.headers.get('location') || ''))) set('Cloudflare SSL/TLS', 'FAIL', `HTTP does not redirect to HTTPS (status ${http.status}).`);
const home = await get(`https://${host}/`);
const h = home.headers;
if (!/max-age=([0-9]{7,})/.test(h.get('strict-transport-security') || '')) set('Cloudflare SSL/TLS', 'FINDINGS', 'HSTS missing or max-age under about 115 days.');
if (!h.get('content-security-policy')) set('OWASP Assessment', 'FINDINGS', 'No Content-Security-Policy header.');
if (!h.get('x-content-type-options')) set('OWASP Assessment', 'FINDINGS', 'No X-Content-Type-Options header.');
if (!(h.get('x-frame-options') || /frame-ancestors/.test(h.get('content-security-policy') || ''))) set('OWASP Assessment', 'FINDINGS', 'No clickjacking protection.');
cats['Cloudflare Cache'] = { result: 'PASS', findings: [`/ cf-cache-status=${h.get('cf-cache-status') || 'n/a'} cache-control="${h.get('cache-control') || ''}"`] };
for (const p of ['/api/db/service_users', '/api/page-access', '/api/dashboards']) {
  const r = await get(`https://${host}${p}`);
  const cc = r.headers.get('cache-control') || ''; const hit = r.headers.get('cf-cache-status');
  if (/public/.test(cc) || hit === 'HIT') set('Cloudflare Cache', 'FAIL', `${p} is publicly cacheable (cache-control="${cc}", cf-cache-status=${hit}).`);
  if (r.status === 200) set('Authentication', 'FAIL', `${p} returned 200 without credentials.`);
}
if (!cats.Authentication) cats.Authentication = { result: 'PASS', findings: ['Protected API paths rejected anonymous requests.'] };

// --- Cloudflare API (read-only GET)
const api = async (path) => { const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { headers: { Authorization: `Bearer ${token}` } }); return r.json(); };
if (!token) {
  for (const c of ['Cloudflare WAF', 'Cloudflare Security Insights']) notConfigured(c, 'CLOUDFLARE_API_TOKEN (read-only) not provided.');
} else {
  try {
    if (!zoneId) { const z = await api(`/zones?name=${host.split('.').slice(-3).join('.')}`); zoneId = z.result?.[0]?.id || (await api(`/zones?name=${host.split('.').slice(-2).join('.')}`)).result?.[0]?.id; }
    if (!zoneId) throw new Error('zone not found for this token');
    const settings = Object.fromEntries(((await api(`/zones/${zoneId}/settings`)).result || []).map((s) => [s.id, s.value]));
    const want = { ssl: ['full', 'strict'], min_tls_version: ['1.2', '1.3'], always_use_https: ['on'], tls_1_3: ['on', 'zrt'], automatic_https_rewrites: ['on'] };
    for (const [k, ok] of Object.entries(want)) if (!ok.includes(settings[k])) set('Cloudflare SSL/TLS', 'FINDINGS', `Zone setting ${k}=${settings[k]} (expected ${ok.join(' or ')}).`);
    const dnssec = (await api(`/zones/${zoneId}/dnssec`)).result?.status;
    if (dnssec !== 'active') set('Cloudflare DNS', 'FINDINGS', `DNSSEC status: ${dnssec}.`);
    const recs = (await api(`/zones/${zoneId}/dns_records?per_page=200`)).result || [];
    for (const r of recs.filter((x) => ['A', 'AAAA', 'CNAME'].includes(x.type) && !x.proxied)) set('Cloudflare DNS', 'FINDINGS', `Unproxied ${r.type} record ${r.name} (origin address visible).`);
    const rulesets = (await api(`/zones/${zoneId}/rulesets`)).result || [];
    const phases = new Set(rulesets.map((r) => r.phase));
    cats['Cloudflare WAF'] = { result: 'PASS', findings: [`rulesets by phase: ${[...phases].join(', ') || 'none'}`] };
    if (!phases.has('http_ratelimit')) set('Cloudflare WAF', 'FINDINGS', 'No rate-limiting ruleset (login and API endpoints unprotected from brute force).');
    if (!phases.has('http_request_firewall_managed')) set('Cloudflare WAF', 'FINDINGS', 'No managed WAF ruleset deployed.');
    notConfigured('Cloudflare Security Insights', 'Security Insights are not exposed through this read-only API call; review them in the dashboard or via the Cloudflare MCP server.');
  } catch (e) { for (const c of ['Cloudflare WAF']) cats[c] = { result: 'BLOCKED', findings: [`Cloudflare API: ${String(e.message).replace(token, '***')}`] }; notConfigured('Cloudflare Security Insights', 'Cloudflare API unavailable.'); }
}

fs.mkdirSync('security-assessment/testing-evidence', { recursive: true });
fs.writeFileSync('security-assessment/testing-evidence/cloudflare-audit.json', JSON.stringify({ host, generated: new Date().toISOString(), categories: cats }, null, 2));
const md = ['### Cloudflare, DNS, TLS and header audit (read-only)', '', `Target: \`${host}\``, '', '| Category | Result | Findings |', '|---|---|---:|', ...Object.entries(cats).map(([k, v]) => `| ${k} | ${v.result} | ${v.findings.length} |`), '', ...Object.entries(cats).flatMap(([k, v]) => [`**${k}**`, ...v.findings.map((f) => `- ${f}`), ''])].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
process.exit(Object.values(cats).some((v) => v.result === 'FAIL') ? 1 : 0);
