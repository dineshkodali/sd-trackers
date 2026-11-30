// Appends the Vitest coverage totals to the GitHub job summary. Honest about scope: only files listed in vitest.config.ts.
import fs from 'node:fs';

const file = 'coverage/coverage-summary.json';
let md;
if (fs.existsSync(file)) {
  const t = JSON.parse(fs.readFileSync(file, 'utf8')).total;
  md = [
    '### Coverage (only the files listed in vitest.config.ts; not whole-app coverage)',
    '',
    '| Lines | Statements | Branches | Functions |',
    '|---:|---:|---:|---:|',
    `| ${t.lines.pct}% | ${t.statements.pct}% | ${t.branches.pct}% | ${t.functions.pct}% |`,
    '',
  ].join('\n');
} else {
  md = '### Coverage: NOT RUN\n';
}
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
