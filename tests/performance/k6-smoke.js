// k6 performance profiles. Usage:  k6 run -e PROFILE=smoke|baseline|load|stress -e BASE_URL=http://host:3020 tests/performance/k6-smoke.js
// Only anonymous, read-only, non-destructive endpoints are exercised, against an isolated test instance.
// Thresholds are deliberately loose placeholders until a measured baseline exists (docs/CI-CD/testing-strategy.md).
import http from 'k6/http';
import { check, sleep } from 'k6';

const PROFILES = {
  smoke: { vus: 3, duration: '30s' },
  baseline: {
    stages: [
      { duration: '30s', target: 15 },
      { duration: '1m', target: 25 },
      { duration: '15s', target: 0 },
    ],
  },
  load: {
    stages: [
      { duration: '1m', target: 50 },
      { duration: '3m', target: 100 },
      { duration: '30s', target: 0 },
    ],
  },
  stress: {
    stages: [
      { duration: '2m', target: 200 },
      { duration: '3m', target: 400 },
      { duration: '1m', target: 0 },
    ],
  },
};
const profile = __ENV.PROFILE || 'smoke';
if (profile === 'stress' && __ENV.I_UNDERSTAND_THIS_IS_NOT_PRODUCTION !== 'yes') {
  throw new Error('stress profile is manual-only: set -e I_UNDERSTAND_THIS_IS_NOT_PRODUCTION=yes and target a test instance');
}

export const options = {
  ...PROFILES[profile],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500', 'p(99)<3000'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const BASE = __ENV.BASE_URL || 'http://127.0.0.1:3020';

export default function () {
  const health = http.get(`${BASE}/api/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const home = http.get(`${BASE}/`);
  check(home, { 'app shell 200': (r) => r.status === 200, 'is html': (r) => String(r.headers['Content-Type']).includes('text/html') });

  const deep = http.get(`${BASE}/su-users`);
  check(deep, { 'deep link served by SPA fallback': (r) => r.status === 200 });

  const guarded = http.get(`${BASE}/api/db/service_users`, { responseCallback: http.expectedStatuses(401, 403) });
  check(guarded, { 'protected API rejects anonymous': (r) => r.status === 401 || r.status === 403 });

  sleep(1);
}

export function handleSummary(data) {
  return { 'test-results/k6-summary.json': JSON.stringify(data, null, 2) };
}
