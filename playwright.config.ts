import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 3021);
const baseURL = process.env.E2E_BASE_URL || `http://127.0.0.1:${PORT}`;

// Synthetic, non-functional Supabase values: enough for the app to boot, never a real project.
// Authenticated journeys need a dedicated TEST Supabase project (see docs/CI-CD/testing-strategy.md) and are
// skipped, loudly, when E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD are not provided.
// Blank values on purpose: server/index.ts loads .env, and dotenv never overrides variables that are already set.
// Without these a developer's real .env could point a test run at the live database.
const bootEnv = {
  DATABASE_URL: '',
  SUPABASE_POOLER_URL: '',
  DIRECT_URL: '',
  SUPABASE_DB_URL: '',
  SUPABASE_SECRET_KEY: '',
  SUPABASE_PUBLISHABLE_KEY: '',
  VITE_SUPABASE_PUBLISHABLE_KEY: '',
  PORT: String(PORT),
  OPEN_BROWSER: 'false',
  DISABLE_HMR: 'true',
  SUPABASE_URL: process.env.E2E_SUPABASE_URL || 'http://127.0.0.1:54321',
  SUPABASE_SERVICE_ROLE_KEY: process.env.E2E_SUPABASE_SERVICE_ROLE_KEY || 'e2e-placeholder-service-key',
  SUPABASE_ANON_KEY: process.env.E2E_SUPABASE_ANON_KEY || 'e2e-placeholder-anon-key',
  VITE_SUPABASE_URL: process.env.E2E_SUPABASE_URL || 'http://127.0.0.1:54321',
  VITE_SUPABASE_ANON_KEY: process.env.E2E_SUPABASE_ANON_KEY || 'e2e-placeholder-anon-key',
};

export default defineConfig({
  testDir: './tests/e2e',
  // Accessibility is audited by its own workflow (accessibility-audit.yml) so a11y findings are not mixed into the functional gate.
  testIgnore: process.env.E2E_A11Y === '1' ? [] : ['**/accessibility/**'],
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/playwright-junit.xml' }],
    ['json', { outputFile: 'test-results/playwright-results.json' }],
  ],
  outputDir: 'test-results/playwright-artifacts',
  use: {
    baseURL,
    viewport: { width: 1366, height: 800 },
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 800 } } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // Serves the production build (run `npm run build` first). The Vite dev server compiles hundreds of modules
        // on first request and is too slow/flaky for deterministic tests.
        command: 'node scripts/ci/start-isolated.mjs',
        url: `http://127.0.0.1:${PORT}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: { ...bootEnv, NODE_ENV: 'production' },
      },
});
