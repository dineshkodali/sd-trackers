# 06 - Proposed folder structure and what was adopted

The suggested pattern was adapted, not applied wholesale: tooling and imports fix several locations.

| Suggested | Decision |
|---|---|
| `src/{pages,layouts,integrations,contexts,assets,styles}` | **Not created.** The app is organised by module under `components/` with `context/`, `services/`, `hooks/`, `utils/`; aliases and 336 files depend on it |
| `tests/{unit,integration,e2e,api,security,performance,accessibility}` | **Adopted** where real content exists: `unit`, `components`, `integration`, `database`, `e2e` (with `accessibility/`), `security`, `performance`. `api/` is covered by `integration/`. The 48 legacy `tests/*.test.ts` stay at `tests/` root (see 02) |
| `supabase/{migrations,tests,config.toml}` | **Not created.** The project has no Supabase CLI setup; migrations are in `db/migrations` and are applied by `scripts/db/db-migrate.ts`. Moving them would break that script, `schema.sql` consistency tests and docs. An empty `supabase/` folder was removed |
| `.github/workflows/` | In place |
| `docs/{architecture,development,deployment,testing,operations}` | **Not restructured.** `docs/CI-CD/` added; 24 existing documents are cross-referenced by name |
| `application-map/{diagrams,...}` | Unchanged: local-only, git-ignored |
| `security-assessment/{reports,evidence,remediation}` | Unchanged (flat reports plus `testing-evidence/`); generator and workflows write to these paths |
| `repository-cleanup/` | Created, with `review-before-deletion/` |

Final root: `src server db public status tests scripts docs deploy design security-assessment repository-cleanup .github`, plus `README.md package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts playwright.config.ts eslint.config.js .prettierrc.json .prettierignore .gitattributes .gitignore .dockerignore Dockerfile docker-compose.yml amplify.yml index.html .env.example`.
