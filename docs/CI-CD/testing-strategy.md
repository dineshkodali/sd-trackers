# Testing strategy

| Layer | Tool | Where | Needs |
|---|---|---|---|
| Types | `tsc --noEmit` | `npm run lint` | nothing |
| Lint | ESLint (bug-finding baseline, not style) | `npm run lint:eslint` | nothing |
| Format | Prettier, on files owned by the test/CI toolchain only (the legacy source is not reformatted) | `npm run format:check` | nothing |
| Unit (business rules) | `node:test` via `tsx` - the 528 existing tests, kept as they are | `npm run test:unit` | nothing |
| Component / hooks | Vitest + Testing Library + jsdom (`*.vitest.ts(x)`) | `npm run test:components` | nothing |
| API contract + authorisation | `node:test` booting the real `dist/server.cjs` on a random port | `npm run test:integration:api` | `npm run build` |
| Database | PGlite (real Postgres compiled to WASM) loads `db/schema.sql`, re-applies every migration, checks RLS | `npm run test:database` | nothing |
| E2E | Playwright (Chromium) against the production build | `npm run test:e2e` | `npm run build` |
| Performance | k6 profiles smoke / baseline / load / stress | `npm run test:perf:smoke` | k6 |
| Docker | build, start, probe, Trivy | `docker-tests.yml` | Docker (CI only) |
| Security | npm audit, Semgrep, Trivy, CodeQL, dependency review | `security-tests.yml` | nothing |

## Why PGlite instead of the Supabase CLI and pgTAP

The repo has no `supabase/` project; the schema is plain SQL applied by `scripts/db/db-migrate.ts`. PGlite runs the same SQL in-process, needs no Docker or network and never touches a real database. `auth` and `storage` are stubbed in `tests/database/harness.mjs`. If a `supabase/` project is adopted later, `supabase/tests/` is reserved for pgTAP.

`schema.sql` is the full schema and migrations are incremental on top of it, so migrations are tested by re-applying them on top of `schema.sql` (idempotency), not from an empty database.

## Known-broken and ratchet lists

- `KNOWN_BROKEN` (database test): migrations that fail on real Postgres. CI fails if a new one breaks, and also if a listed one starts working.
- `anon-open-baseline.json`: tables writable by `anon`. CI fails if it grows. After a fix, regenerate with `UPDATE_BASELINE=1 npm run test:database`.

## What is NOT configured (status: NOT CONFIGURED, not PASS)

| Area | Why | What is needed |
|---|---|---|
| Authenticated E2E journeys (admin, manager, role matrix, uploads, reports, dashboards, maintenance, welfare) | Needs a dedicated test Supabase project and seeded synthetic users. `tests/e2e/admin/admin-journey.spec.ts` is skipped until `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` exist | Create a separate test project, apply `db/schema.sql`, seed synthetic users per role, add the `E2E_*` repository secrets |
| Authenticated API tests (`tests/documentBuilderApi.test.ts`, `.testing/procedures/*`) | Need a live backend and database | Same test project |
| Role/permission matrix at the database level (per-role RLS queries) | Needs real `auth.users` + profile fixtures | Extend `tests/database/` with role fixtures |
| Engineer / Customer role tests | These roles do not exist in the code | Confirm the intended roles |
| Performance thresholds | Placeholders (p95 < 1500 ms, p99 < 3000 ms, errors < 1%) | Measure a baseline on staging, then tighten |

## Environments

- **Development**: feature branches; CI runs the checks above with placeholder backends only.
- **Staging**: a separate Supabase project plus the `E2E_*` secrets (GitHub Environment `staging`). Not created yet.
- **Production**: AWS Amplify, untouched. No workflow deploys, migrates or tests against production.

## Measured k6 smoke result (local, 2026-11-30)

3 virtual users, 30 s, anonymous endpoints only, production bundle on the same machine: 360 requests, 11.7 req/s, 0% errors, avg 4.2 ms, p95 11.0 ms, p99 16.8 ms. This says nothing about behaviour with a real database, auth, or network latency.
