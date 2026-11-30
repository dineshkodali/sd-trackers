// Writes Lighthouse lab metrics to the GitHub job summary. Lab data from a CI runner, not field data.
import fs from 'node:fs';

const r = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const a = r.audits;
const score = (k) => Math.round((r.categories[k]?.score ?? 0) * 100);
const md = [
  `### Lighthouse ${r.lighthouseVersion} - ${r.finalDisplayedUrl}`,
  '',
  '| Performance | Accessibility | Best practices | SEO |',
  '|---:|---:|---:|---:|',
  `| ${score('performance')} | ${score('accessibility')} | ${score('best-practices')} | ${score('seo')} |`,
  '',
  '| FCP | LCP | CLS | TBT | Server response | Total transfer |',
  '|---:|---:|---:|---:|---:|---:|',
  `| ${a['first-contentful-paint'].displayValue} | ${a['largest-contentful-paint'].displayValue} | ${a['cumulative-layout-shift'].displayValue} | ${a['total-blocking-time'].displayValue} | ${a['server-response-time'].displayValue} | ${a['total-byte-weight'].displayValue} |`,
  '',
  `Text compression: ${a['uses-text-compression'].displayValue || 'ok'}. Unused JavaScript: ${a['unused-javascript'].displayValue || 'ok'}. Default Lighthouse mobile throttling applies.`,
  '',
].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
