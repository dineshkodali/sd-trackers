# 01 - Root directory inventory (scanned 2026-11-30)

1,956 files scanned (excluding `node_modules/` and `.git/`); 872 are tracked by Git. Starting state: branch `ci/testing-infrastructure` with uncommitted work from the CI/CD and security phases. Cleanup branch `chore/repo-cleanup` was created from it; **no uncommitted change was discarded**.

| Entry | Git status | Size / files | Purpose |
|---|---|---|---|
| `src/` | tracked | 336 | React frontend |
| `server/` | tracked (`server/data/` ignored) | 50 | Express API; `data/` is runtime business data |
| `db/` | tracked | 44 | `schema.sql`, 40 migrations, `enable-direct-supabase-rls.sql`, `proposed/` |
| `public/`, `status/` | tracked | 21, 16 | Static assets, report templates, status portal |
| `tests/` | tracked + new untracked | 63+ | Existing `node:test` suites plus the new Vitest, Playwright, database, security, performance suites |
| `scripts/` | tracked + new | 31 | CI helpers, security audit, DB maintenance, QA scripts |
| `docs/` | tracked + `CI-CD/` new | 24 | Architecture, hosting, design documents |
| `design/` | tracked | 312 files, 40 MB | iOS design pack, not part of the web app |
| `deploy/` | tracked | 2 | nginx example |
| `.github/` | tracked (`sonarcloud.yml`) + 14 new workflows + dependabot | 16 | CI |
| `security-assessment/` | new, untracked | 25 | Security assessment reports and evidence |
| `repository-cleanup/` | new | - | This audit |
| `application-map/` | ignored | 17 MB, 156 | Application discovery package (local only) |
| `.testing/` | ignored | 7.5 MB, 27 | Legacy live-test procedures and result HTML (referenced by `npm run test:auth/api/db/security/uat/all`) |
| `local/` | ignored | 8 KB | Local seed material (confidential, never push) |
| `.agents/`, `.claude/`, `.claude-flow/`, `.swarm/`, `.codex/`, `.md/`, `.document-pack/`, `sdtracker-skill/` | ignored | various | AI-tooling and local documentation |
| `dist/`, `coverage/`, `test-results/` | ignored | generated | Build and test output |
| `scratch/` | ignored | 70 | Experiment files; **moved** to `review-before-deletion/` |
| `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.gitignore` | **hidden by `.git/info/exclude`, so NOT tracked** | 1 each | See 05 and the final report |
| root config | tracked | 8 | `package.json`, lockfile, `vite.config.ts`, `tsconfig.json`, `index.html`, `amplify.yml`, `.env.example`, `README.md` |
| root config | new, untracked | 6 | `eslint.config.js`, `playwright.config.ts`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore`, `.gitattributes` |
| `.env`, `.mcp.json` | ignored | 1 each | Local secrets and tooling; contents not read |

Stray files: nine zero-byte files in the root (names like `0)`, `f`, `{const`) were created by shell mishaps in earlier steps of this session, were untracked, and were removed. The map's AF-002 "13 stray tracked files" no longer exist in the tracked tree (zero-byte tracked files: none).
