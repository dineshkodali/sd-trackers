# SD Operations Platform (SDTracker)

Safeguarding and accommodation-compliance management for people placed in contracted hotel accommodation: service users, placements, rooms, welfare checks, maintenance, finance, incident reports and Home Office reporting.

## Technology

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS 4, TypeScript 5.8 |
| API | Express 4 (`server/`), bundled to `dist/server.cjs` with esbuild |
| Database and auth | PostgreSQL on Supabase (Supabase Auth, Row Level Security) |
| Hosting | AWS Amplify (static frontend) today; or Docker (see below) |
| Tests | `node:test` (business rules), Vitest + Testing Library (components), Playwright (E2E, axe), PGlite (database), k6 (performance) |
| CI | GitHub Actions |

## Repository layout

| Path | Contents |
|---|---|
| `src/` | React app: `components/` (by module), `context/`, `services/`, `hooks/`, `utils/` (pure business rules), `config/`, `types/` |
| `server/` | Express API: routes, auth middleware, schema adapter, mailer |
| `db/` | `schema.sql` (idempotent full schema, RLS, triggers) and numbered `migrations/` |
| `tests/` | Unit (`*.test.ts`), `components/`, `unit/` (Vitest), `integration/`, `database/`, `e2e/` (incl. `accessibility/`), `security/`, `performance/` |
| `scripts/` | `ci/` (CI helpers), `security/`, `db/` (migration and maintenance), `qa/` |
| `.github/workflows/` | CI, test, security, performance, accessibility and Cloudflare audit workflows |
| `docs/` | Architecture, hosting and design documents; `docs/CI-CD/` for testing and pipeline guides |
| `security-assessment/` | (local only, not published) security assessment reports and evidence |
| `deploy/`, `amplify.yml`, `Dockerfile`, `docker-compose.yml` | Deployment configuration |
| `public/`, `status/` | Static assets, report templates, status portal |
| `design/` | iOS design pack (not part of the web app) |

Local-only, git-ignored folders may also exist: `application-map/`, `local/`, `.testing/`, `server/data/`.

## Local development

Requires Node.js 20+ (22 recommended) and a Supabase project **that is not production**.

```bash
npm ci
cp .env.example .env     # fill in your own non-production Supabase values; SMTP is optional
npm run dev              # app and API on http://localhost:3020
```

> **Warning:** starting the server runs schema migration and reference-data seeding against the database named in `.env`. Never point `.env` at production on a developer machine. For tests, always start the server with `node scripts/ci/start-isolated.mjs`, which uses a sandbox with no `.env`.

### Environment

Variable names are listed in `.env.example` (placeholders only). Never commit `.env`, keys or connection strings. The browser bundle only ever needs the Supabase URL and publishable (anon) key.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build (`dist/`) / run it |
| `npm run lint` | Type check (`tsc --noEmit`) |
| `npm run lint:eslint`, `npm run format:check` | ESLint, Prettier (toolchain files) |
| `npm run test:unit` | Existing business-rule tests (`node:test`) |
| `npm run test:components` | Vitest component and hook tests with coverage |
| `npm run test:database` | Schema, migrations and RLS checks on a throwaway in-process Postgres |
| `npm run test:integration:api` | API contract and authorisation tests against the production bundle |
| `npm run test:e2e` | Playwright (build first) |
| `npm run test:perf:smoke` | k6 smoke profile |
| `node tests/generate-report.mjs` | Builds the single-file `tests/report.html` from existing results |
| `npm run db:migrate` | Apply outstanding migrations to the database in `.env` |

## Testing

Run `npm run build` once, then the commands above. No test uses production data or credentials. Authenticated E2E journeys and per-role tests need a dedicated test Supabase project and are reported as NOT CONFIGURED until `E2E_*` values exist; see `docs/CI-CD/testing-strategy.md`.

There is no `supabase/` CLI project: database tests apply `db/schema.sql` and the migrations to an in-process PostgreSQL (PGlite) with stubbed Supabase schemas.

## CI/CD

`.github/workflows/ci.yml` runs on every push and pull request and calls the reusable test workflows (unit, integration, database, E2E, Docker, security), then writes a release-gate summary. Security, accessibility, performance, Supabase and Cloudflare audits run on a schedule or on demand. See `docs/CI-CD/github-actions-guide.md`. Nothing deploys automatically.

## Docker

No API key is built into the image. The server reads them from `.env` at run time, and the browser reaches the database only through the server, so keys do not appear in the network tab.

`.env` needs at least `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `AUTH_TOKEN_SECRET` and `APP_URL=https://your.domain` (plus the SMTP settings for email). Add `DOMAIN=your.domain` for the built-in HTTPS proxy.

```bash
docker compose --profile https up -d --build   # app + HTTPS on ports 80/443 (Caddy, automatic certificate)
docker compose up -d --build                    # app only, on 127.0.0.1:3020, behind your own HTTPS proxy
```

HTTPS is forced by default (`FORCE_HTTPS=true`), so your own proxy must send `X-Forwarded-Proto` (see `deploy/nginx.conf.example`). Multi-stage build, non-root, health check on `/api/health`; runtime files are kept in the `app-data` volume.

## Database access

The publishable key is public by design, so the database rules are what protect the data. Run these in the Supabase SQL Editor:

1. `db/security/01_close_anonymous_access.sql`: nobody can read or write without signing in.
2. `db/security/02_server_only_access.sql`: server or Docker hosting only; all data then goes through the server's role and site checks.

Also turn off public sign-ups (Authentication > Sign In / Providers).

## Security and confidentiality

- `.env`, keys, `local/`, `server/data/` (runtime business records) and generated reports are git-ignored. Do not commit real resident, employee or financial data; use synthetic data in tests.
- Report vulnerabilities privately to the repository owner, not in public issues.
- Open security findings are tracked privately by the maintainers until fixed.
