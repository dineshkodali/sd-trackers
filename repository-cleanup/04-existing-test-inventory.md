# 04 - Test inventory

| Suite | Location | Runner | Status |
|---|---|---|---|
| Business-rule unit tests (528 tests, 48 files) | `tests/*.test.ts`, `server/*.test.ts`, `src/services/legacyLocalDataMigration.test.ts` | `npm run test:unit` (`tsx --test`) | CURRENT. 528 pass (with LF line endings) |
| Document-builder API test | `tests/documentBuilderApi.test.ts` | `npm run test:integration` | CURRENT but needs a live server and database: cannot run in CI. Kept; fails locally without a server |
| Component and hook tests | `tests/components`, `tests/unit` (`*.vitest.ts(x)`) | Vitest | CURRENT, 9 pass |
| API contract tests | `tests/integration/api-contract.test.mjs` | `node --test` | CURRENT, 16 pass |
| Database and RLS tests | `tests/database/` | `node --test` (PGlite) | CURRENT, 7 pass |
| E2E and accessibility | `tests/e2e/` | Playwright | CURRENT, 10 pass, 2 skipped; axe 2 fail (real findings) |
| Security probes | `tests/security/` | node | CURRENT |
| Performance | `tests/performance/k6-smoke.js` | k6 | CURRENT |
| Legacy live-environment procedures | `.testing/procedures/01..06`, `run_all.ts` | `tsx` | CURRENT for owners with credentials; git-ignored; use Ruflo browser automation. Not duplicated by the new suites (they test the live system, the new ones test an isolated copy) |
| Legacy QA scripts | `scripts/qa/*` | `tsx` | Unverified; kept |

Conflicting or duplicate frameworks: none. Vitest covers React only; `node:test` keeps the existing logic tests; Playwright is the single E2E tool (the `.testing/` procedures use a different runner and are not Playwright specs). **Obsolete tests removed: 0.**

Not present: `supabase/` project and pgTAP tests, role-matrix tests for Engineer and Customer (these roles do not exist in the code).
