#!/usr/bin/env node
// Builds ONE self-contained HTML file with everything the test work produced: tests\report.html
// Run:  node tests/generate-report.mjs   (reads existing evidence and result files; it does not run the tests itself)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return null; } };
const json = (p) => { const t = read(p); try { return t ? JSON.parse(t) : null; } catch { return null; } };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const badge = (r) => `<span class="b ${String(r).toLowerCase().replace(/[^a-z]+/g, '-')}">${esc(r)}</span>`;

// ---- counts from the latest result files
const nodeLog = (p) => { const t = read(p); if (!t) return null; const n = (k) => [...t.matchAll(new RegExp(`^ℹ ${k} ([0-9]+)`, 'gm'))].reduce((a, m) => a + Number(m[1]), 0); return { pass: n('pass'), fail: n('fail'), skip: n('skipped') }; };
const junit = (p) => { const t = read(p); if (!t) return null; const h = t.match(/<testsuites[^>]*>/)?.[0] || ''; const g = (a) => Number(h.match(new RegExp(`${a}="([0-9]+)"`))?.[1] ?? 0); const tests = g('tests'); return { pass: tests - g('failures') - g('errors') - g('skipped'), fail: g('failures') + g('errors'), skip: g('skipped') }; };
const pw = json('test-results/playwright-results.json');
const k6 = json('test-results/k6-summary.json');
const probe = json('security-assessment/testing-evidence/http-probe.json');
const rls = json('security-assessment/testing-evidence/rls-matrix.json');
const lh = json('security-assessment/testing-evidence/lighthouse-signin.report.json');
const axe = ['sign-in', 'reset-password'].map((n) => ({ n, d: json(`security-assessment/testing-evidence/axe-${n}.json`) }));

const suites = [
  ['Unit tests (node:test, existing)', nodeLog('test-results/unit.log')],
  ['Component tests (Vitest)', junit('test-results/vitest-junit.xml')],
  ['API integration (anonymous)', nodeLog('test-results/integration.log')],
  ['Database + RLS ratchet (PGlite)', nodeLog('test-results/database.log')],
  ['Playwright E2E', pw ? { pass: pw.stats.expected, fail: pw.stats.unexpected, skip: pw.stats.skipped } : null],
  ['HTTP security probe', probe ? { pass: probe.pass, fail: probe.fail, skip: 0 } : null],
];
const suiteRows = suites.map(([n, c]) => `<tr><td>${esc(n)}</td><td>${c ? badge(c.fail ? 'FAIL' : 'PASS') : badge('NOT RUN')}</td><td class=n>${c?.pass ?? '-'}</td><td class=n>${c?.fail ?? '-'}</td><td class=n>${c?.skip ?? '-'}</td></tr>`).join('');

const notRun = [
  ['Cloudflare DNS / TLS / WAF / cache / Access / Security Insights', 'BLOCKED', 'No Cloudflare MCP or API token; production hostname not yet supplied'],
  ['Role matrix, JWT, session expiry, IDOR', 'BLOCKED', 'Needs an isolated Supabase test project with a synthetic user per role'],
  ['File upload and storage buckets', 'NOT RUN', 'Same test project needed'],
  ['Authenticated E2E journeys (admin, manager, ...)', 'NOT CONFIGURED', 'Skipped until E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD exist'],
  ['Docker build, run and Trivy image scan', 'NOT RUN', 'Docker not installed locally; runs in GitHub Actions'],
  ['Semgrep, Trivy, CodeQL, gitleaks, OWASP ZAP', 'NOT RUN', 'Not installed locally; workflows prepared, not yet executed on GitHub'],
  ['Load (50-100 VUs) and stress tests', 'NOT RUN', 'Isolated environment and your approval needed'],
  ['Engineer / Customer role tests', 'N/A', 'These roles do not exist in the code'],
];

const findings = [
  ['SEC-001', 'HIGH', '38 tables fully open to the anon role; 12 more to any signed-in user (GP, PEEP, HC2, mental-health welfare checks, family, Home Office reports, audit trails). Core service_users is closed. Live DB not verified.', 'OPEN'],
  ['SEC-002', 'HIGH', 'npm audit: 3 high (body-parser, vite, zod) and 2 moderate (nodemailer, qs). Not upgraded.', 'OPEN'],
  ['SEC-003', 'MEDIUM', 'Starting the server loads .env and migrates/seeds the database it names. Test harness fixed (start-isolated.mjs); application still open.', 'PARTLY FIXED'],
  ['SEC-004', 'MEDIUM', 'Migration 031 fails on real Postgres (reserved word current_role); delete-protection trigger may be missing.', 'OPEN'],
  ['SEC-005', 'LOW', 'Migration 010 runs REPLICA IDENTITY on vendor_invoices, which is a view.', 'OPEN'],
  ['SEC-006', 'MEDIUM', 'Colour contrast failures on sign-in and reset-password (axe, serious, 2 elements each).', 'OPEN'],
  ['PERF-001', 'MEDIUM', 'Single 7.9 MB JavaScript bundle served uncompressed; Lighthouse FCP 40.9 s under mobile throttling.', 'OPEN'],
].map(([id, sev, d, st]) => `<tr><td>${id}</td><td>${badge(sev)}</td><td>${esc(d)}</td><td>${badge(st)}</td></tr>`).join('');

const probeRows = (probe?.results || []).map((r) => `<tr><td>${esc(r.id)}</td><td>${esc(r.name)}</td><td>${badge(r.result)}</td><td class=m>${esc(String(r.evidence).slice(0, 110))}</td></tr>`).join('');

let rlsHtml = '<p>No RLS evidence found. Run <code>node tests/security/rls-matrix.mjs</code>.</p>';
if (rls) {
  const c = rls.open_counts;
  rlsHtml = `<p>${rls.tables} public tables, RLS disabled on: ${esc(rls.rls_disabled.join(', ') || 'none')}.</p>
  <table><tr><th>Role</th><th>SELECT</th><th>INSERT</th><th>UPDATE</th><th>DELETE</th></tr>
  <tr><td>anon</td>${['SELECT', 'INSERT', 'UPDATE', 'DELETE'].map((k) => `<td class=n>${c['anon.' + k]}</td>`).join('')}</tr>
  <tr><td>authenticated</td>${['SELECT', 'INSERT', 'UPDATE', 'DELETE'].map((k) => `<td class=n>${c['authenticated.' + k]}</td>`).join('')}</tr></table>
  <h3>Live proof on a synthetic service_users row</h3><table>${rls.live_proof.map((p) => `<tr><td>${esc(p.label)}</td><td>${badge(p.outcome)}</td><td class=m>${esc(p.reason || '')}</td></tr>`).join('')}</table>
  <details><summary>Tables open to anon (${rls.open_tables['anon.SELECT'].length})</summary><p class=m>${esc(rls.open_tables['anon.SELECT'].join(', '))}</p></details>
  <details><summary>Open to any signed-in user only</summary><p class=m>${esc(rls.open_tables['authenticated.SELECT'].filter((t) => !rls.open_tables['anon.SELECT'].includes(t)).join(', '))}</p></details>
  <details><summary>Full matrix (all ${rls.matrix.length} tables)</summary><table class=small><tr><th>Table</th><th>anon S/I/U/D</th><th>authenticated S/I/U/D</th></tr>${rls.matrix.map((m) => { const f = (r) => ['SELECT', 'INSERT', 'UPDATE', 'DELETE'].map((k) => (m.access[r][k].startsWith('OPEN') ? 'Y' : m.access[r][k] === 'CONDITIONAL' ? 'c' : '-')).join(' '); return `<tr><td>${esc(m.table)}</td><td class=m>${f('anon')}</td><td class=m>${f('authenticated')}</td></tr>`; }).join('')}</table><p class=m>Y = unconditional, c = conditional, - = denied</p></details>`;
}

let perfHtml = '<p>No Lighthouse evidence found.</p>';
if (lh) {
  const a = lh.audits; const s = (k) => Math.round(lh.categories[k].score * 100);
  perfHtml = `<p>Lighthouse ${esc(lh.lighthouseVersion)}, sign-in page, local isolated build, default mobile throttling (lab data).</p>
  <table><tr><th>Performance</th><th>Accessibility</th><th>Best practices</th><th>SEO</th></tr><tr><td class=n>${s('performance')}</td><td class=n>${s('accessibility')}</td><td class=n>${s('best-practices')}</td><td class=n>${s('seo')}</td></tr></table>
  <table><tr><th>FCP</th><th>LCP</th><th>CLS</th><th>TBT</th><th>Total transfer</th><th>Compression saving</th></tr><tr><td>${esc(a['first-contentful-paint'].displayValue)}</td><td>${esc(a['largest-contentful-paint'].displayValue)}</td><td>${esc(a['cumulative-layout-shift'].displayValue)}</td><td>${esc(a['total-blocking-time'].displayValue)}</td><td>${esc(a['total-byte-weight'].displayValue)}</td><td>${esc(a['uses-text-compression'].displayValue || 'none')}</td></tr></table>`;
}
if (k6) {
  const m = k6.metrics, v = m.http_req_duration.values;
  perfHtml += `<h3>k6 smoke (3 virtual users, anonymous endpoints, local)</h3><table><tr><th>Requests</th><th>Req/s</th><th>Failed</th><th>Avg</th><th>p95</th><th>p99</th></tr><tr><td class=n>${m.http_reqs.values.count}</td><td class=n>${m.http_reqs.values.rate.toFixed(1)}</td><td class=n>${(m.http_req_failed.values.rate * 100).toFixed(2)}%</td><td class=n>${v.avg.toFixed(1)} ms</td><td class=n>${v['p(95)'].toFixed(1)} ms</td><td class=n>${v['p(99)'].toFixed(1)} ms</td></tr></table>`;
}
const axeHtml = `<table><tr><th>Page</th><th>Result</th><th>Violations</th></tr>${axe.map(({ n, d }) => `<tr><td>/${n === 'sign-in' ? '' : n}</td><td>${d ? badge(d.violations.length ? 'FAIL' : 'PASS') : badge('NOT RUN')}</td><td>${esc((d?.violations || []).map((v) => `${v.id} (${v.impact}, ${v.nodes} elements)`).join('; ') || '-')}</td></tr>`).join('')}</table>`;

// ---- inventory
const walk = (dir, out = []) => { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const p = `${dir}/${e.name}`; if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
const testFiles = walk('tests').filter((f) => /\.(test|spec|vitest)\.|k6-|http-probe|rls-matrix|harness/.test(f));
const groups = {}; testFiles.forEach((f) => { const g = f.split('/')[1].match(/\.(test|ts|mjs)$/) ? 'tests/ (existing unit tests)' : `tests/${f.split('/')[1]}/`; (groups[g] ||= []).push(f.replace(/^tests\//, '')); });
const inv = Object.entries(groups).map(([g, fs_]) => `<details><summary>${esc(g)} (${fs_.length} files)</summary><p class=m>${esc(fs_.join(', '))}</p></details>`).join('');
const wf = fs.readdirSync(path.join(root, '.github/workflows')).filter((f) => f.endsWith('.yml')).map((f) => { const t = read(`.github/workflows/${f}`); const name = t.match(/^name:\s*(.+)$/m)?.[1]; const trig = (t.match(/^on:\n([\s\S]*?)\n\n/m)?.[1] || '').match(/^ {2}([a-z_]+):/gm)?.map((x) => x.trim().replace(':', '')).join(', '); return `<tr><td>${esc(name)}</td><td class=m>${esc(f)}</td><td class=m>${esc(trig)}</td></tr>`; }).join('');

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SDTracker - tests and security report</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{font:14px/1.5 system-ui,Segoe UI,sans-serif;margin:0;background:#f4f6f8;color:#1b2430}
header{background:#12263f;color:#fff;padding:20px 32px}header h1{margin:0;font-size:22px}header p{margin:4px 0 0;color:#b9c7da}
nav{position:sticky;top:0;background:#fff;border-bottom:1px solid #d7dde5;padding:8px 32px;display:flex;gap:16px;flex-wrap:wrap;z-index:2}nav a{color:#12508f;text-decoration:none}
main{max-width:1150px;margin:0 auto;padding:16px 32px 60px}section{background:#fff;border:1px solid #d7dde5;border-radius:8px;padding:16px 20px;margin:16px 0}
h2{margin:0 0 10px;font-size:17px}h3{font-size:14px;margin:16px 0 6px}table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border-bottom:1px solid #e6eaef;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f0f3f7;font-weight:600}
td.n{text-align:right;font-variant-numeric:tabular-nums}.m{font:12px ui-monospace,Consolas,monospace;color:#44505f}.small td,.small th{padding:2px 8px;font-size:12px}
.b{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:600;white-space:nowrap}
.pass,.allowed{background:#d9f2e0;color:#14612b}.fail,.high,.open{background:#fbdcdc;color:#a01818}.medium,.partly-fixed{background:#fdebc8;color:#85560a}.low{background:#e3eefb;color:#164f8c}
.blocked,.not-run,.not-configured,.n-a,.rejected{background:#e8e8ee;color:#444}.rejected{background:#d9f2e0;color:#14612b}
details{margin:6px 0}summary{cursor:pointer;font-weight:600}.status{font-size:16px;margin:0}
</style></head><body>
<header><h1>SDTracker - tests, security and performance report</h1><p>Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC from local results. Branch ci/testing-infrastructure, uncommitted.</p></header>
<nav><a href="#status">Status</a><a href="#suites">Test results</a><a href="#findings">Findings</a><a href="#blocked">Not run</a><a href="#probe">HTTP probe</a><a href="#rls">RLS</a><a href="#perf">Performance</a><a href="#a11y">Accessibility</a><a href="#inv">Test files</a><a href="#wf">Workflows</a></nav>
<main>
<section id="status"><h2>Overall status</h2><p class="status">${badge('BLOCKED')} <b>INCOMPLETE - TESTING BLOCKED.</b> Within what was tested: <b>REQUIRES REMEDIATION</b>. This does not mean the application is secure.</p>
<p>Executed locally on an isolated copy with synthetic data. The GitHub workflows have been syntax-checked but have not yet run on GitHub.</p></section>
<section id="suites"><h2>Test results (latest local run)</h2><table><tr><th>Suite</th><th>Result</th><th>Passed</th><th>Failed</th><th>Skipped</th></tr>${suiteRows}</table>
<p class=m>Unit tests pass only with LF line endings; Windows checkouts convert db/schema.sql to CRLF and fail 4 migration tests (a .gitattributes now prevents that).</p></section>
<section id="findings"><h2>Findings</h2><table><tr><th>ID</th><th>Severity</th><th>Description</th><th>Status</th></tr>${findings}</table></section>
<section id="blocked"><h2>Not run, blocked or not configured</h2><table><tr><th>Area</th><th>Status</th><th>Reason</th></tr>${notRun.map(([a, s, r]) => `<tr><td>${esc(a)}</td><td>${badge(s)}</td><td>${esc(r)}</td></tr>`).join('')}</table></section>
<section id="probe"><h2>HTTP security probe (local, ${probe?.pass ?? 0} pass / ${probe?.fail ?? 0} fail)</h2><table><tr><th>ID</th><th>Check</th><th>Result</th><th>Evidence</th></tr>${probeRows}</table></section>
<section id="rls"><h2>Supabase / RLS matrix (synthetic database built from the repo SQL)</h2>${rlsHtml}</section>
<section id="perf"><h2>Performance</h2>${perfHtml}</section>
<section id="a11y"><h2>Accessibility (axe-core, WCAG 2.x A/AA)</h2>${axeHtml}</section>
<section id="inv"><h2>Test files</h2>${inv}</section>
<section id="wf"><h2>GitHub Actions workflows</h2><table><tr><th>Name</th><th>File</th><th>Triggers</th></tr>${wf}</table></section>
</main></body></html>`;
fs.writeFileSync(path.join(root, 'tests', 'report.html'), html);
console.log(`Wrote tests/report.html (${Math.round(html.length / 1024)} KB)`);
