#!/usr/bin/env node
// Turns a test report into pass/fail/skip counts, a GitHub job-summary section and step outputs.
// Usage: node scripts/ci/summarize.mjs "<Label>" <node-test-log|junit|playwright-json|k6-json> <file>
// Never reports PASS for something that did not run: a missing/empty report is "NOT RUN".
import fs from 'node:fs';

const [label, kind, file] = process.argv.slice(2);
let passed = 0, failed = 0, skipped = 0, status = 'NOT RUN', detail = '';

try {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) {
    const text = fs.readFileSync(file, 'utf8');
    if (kind === 'node-test-log') {
      const n = (k) => [...text.matchAll(new RegExp(`^(?:ℹ|#) ${k} ([0-9]+)`, 'gm'))].reduce((a, m) => a + Number(m[1]), 0);
      passed = n('pass'); failed = n('fail'); skipped = n('skipped');
      const names = [...text.matchAll(/^✖ (.+?) \(\d/gm), ...text.matchAll(/^\s*not ok [0-9]+ - (.+)$/gm)].map((m) => m[1]);
      detail = [...new Set(names)].slice(0, 20).map((x) => `- ${x}`).join('\n');
      if (passed + failed + skipped > 0) status = failed ? 'FAIL' : 'PASS';
    } else if (kind === 'junit') {
      const t = text.match(/<testsuites[^>]*>/)?.[0] ?? text.match(/<testsuite [^>]*>/)?.[0] ?? '';
      const num = (a) => Number(t.match(new RegExp(`${a}="([0-9]+)"`))?.[1] ?? 0);
      const tests = num('tests'); failed = num('failures') + num('errors'); skipped = num('skipped'); passed = tests - failed - skipped;
      detail = [...text.matchAll(/<testcase [^>]*name="([^"]+)"[^>]*>\s*<failure/g)].slice(0, 20).map((m) => `- ${m[1]}`).join('\n');
      if (tests > 0) status = failed ? 'FAIL' : 'PASS';
    } else if (kind === 'playwright-json') {
      const j = JSON.parse(text); passed = j.stats.expected; failed = j.stats.unexpected + (j.stats.flaky || 0); skipped = j.stats.skipped;
      if (passed + failed + skipped > 0) status = failed ? 'FAIL' : passed === 0 ? 'BLOCKED' : 'PASS';
    } else if (kind === 'k6-json') {
      const m = JSON.parse(text).metrics; const v = m.http_req_duration.values;
      passed = Math.round(m.checks.values.passes ?? 0); failed = Math.round(m.checks.values.fails ?? 0);
      detail = `requests ${m.http_reqs.values.count}, ${m.http_reqs.values.rate.toFixed(1)}/s, error rate ${(m.http_req_failed.values.rate * 100).toFixed(2)}%, avg ${v.avg.toFixed(1)} ms, p95 ${v['p(95)'].toFixed(1)} ms, p99 ${v['p(99)'].toFixed(1)} ms`;
      status = failed ? 'FAIL' : 'PASS';
    }
  }
} catch (e) { status = 'NOT RUN'; detail = `could not read report: ${e.message}`; }

const line = `| ${label} | ${status} | ${passed} | ${failed} | ${skipped} |`;
const md = `### ${label}: ${status}\n\n| Category | Result | Passed | Failed | Skipped |\n|---|---|---:|---:|---:|\n${line}\n${detail ? `\n${detail}\n` : ''}\n`;
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `status=${status}\npassed=${passed}\nfailed=${failed}\nskipped=${skipped}\n`);
// Fail the step when tests failed so a red result can never be reported green.
process.exit(status === 'FAIL' ? 1 : 0);
