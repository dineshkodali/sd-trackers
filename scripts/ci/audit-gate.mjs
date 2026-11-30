// Summarises `npm audit --json` into the GitHub job summary and fails on HIGH/CRITICAL.
// Known, reviewed exceptions go in scripts/ci/audit-allowlist.json as { "package-name": "reason + review date" }.
import fs from 'node:fs';

const file = process.argv[2];
let allow = {};
try { allow = JSON.parse(fs.readFileSync(new URL('./audit-allowlist.json', import.meta.url), 'utf8')); } catch { /* none */ }

let report;
try { report = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {
  console.error(`npm audit produced no readable report (${e.message}); treating as FAIL, not PASS.`);
  process.exit(1);
}
const vulns = Object.values(report.vulnerabilities || {});
const counts = { critical: 0, high: 0, moderate: 0, low: 0, info: 0 };
const blocking = [];
for (const v of vulns) {
  counts[v.severity] = (counts[v.severity] || 0) + 1;
  if ((v.severity === 'high' || v.severity === 'critical') && !allow[v.name]) blocking.push(`- **${v.severity}** ${v.name} (${v.isDirect ? 'direct' : 'transitive'}) fix: ${v.fixAvailable ? JSON.stringify(v.fixAvailable) : 'none'}`);
}
const md = [
  '### npm audit (production dependencies)',
  '',
  '| Critical | High | Moderate | Low |',
  '|---:|---:|---:|---:|',
  `| ${counts.critical} | ${counts.high} | ${counts.moderate} | ${counts.low} |`,
  '',
  blocking.length ? `**Blocking (unreviewed high/critical):**\n${blocking.join('\n')}` : 'No unreviewed high or critical findings.',
  '',
].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
process.exit(blocking.length ? 1 : 0);
