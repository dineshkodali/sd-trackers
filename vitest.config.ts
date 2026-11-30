import { defineConfig } from 'vitest/config';

// Vitest covers React hooks/components (jsdom) only. The existing node:test suites in tests/*.test.ts keep
// running through `npm run test:unit` and are deliberately not picked up here.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/components/**/*.vitest.{ts,tsx}', 'tests/unit/**/*.vitest.{ts,tsx}'],
    setupFiles: ['tests/components/setup.ts'],
    reporters: ['default', 'junit'],
    outputFile: { junit: 'test-results/vitest-junit.xml' },
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/auth/**', 'src/hooks/useTabState.ts', 'src/config/pageRoutes.ts'],
    },
  },
});
