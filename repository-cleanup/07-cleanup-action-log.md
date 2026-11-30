# 07 - Cleanup action log

| # | Action | Type | Result |
|---|---|---|---|
| 1 | Created branch `chore/repo-cleanup` from `ci/testing-infrastructure`; 44 uncommitted changes carried over untouched | git | done |
| 2 | Deleted 9 zero-byte untracked root files created earlier by shell mishaps in this session | remove | done |
| 3 | `git mv` of 6 unreferenced probe scripts `scripts/db/test_*.ts` to `repository-cleanup/review-before-deletion/scripts-db/` | move | done; history kept |
| 4 | Copied `scratch/` to `review-before-deletion/scratch/`, verified identical with `diff -rq`, then removed the original | move | done; nothing lost |
| 5 | Removed empty `supabase/tests` and `supabase/` | remove | done |
| 6 | `tsconfig.json` exclude and `eslint.config.js` ignores extended to skip `review-before-deletion/` (the moved probes had relative imports that no longer resolve) | fix reference | done; tsc was briefly failing because of the move, now passes |
| 7 | `.gitignore`: appended `.env.*` (with `!.env.example`, `!.env.template`), `*.p12 *.pfx *.crt *.cer *.keystore`, `secrets/ credentials/ private/`, `logs/`, `*.old`, `playwright/.cache/`, `.nyc_output/`, `.lighthouseci/`, `artifacts/`, sandbox folders, `review-before-deletion/scratch/`. Existing rules untouched | edit | done (file is currently hidden from Git by `.git/info/exclude`) |
| 8 | `.dockerignore` rewritten: keeps all earlier exclusions and adds `.github`, `*.pem *.key *.p12 *.pfx`, `.mcp.json`, `server/data`, `local`, `security-assessment`, `repository-cleanup`, `*.log`, `.document-pack`, `.claude-flow`, `.swarm`, `.sandbox` | edit | done; build inputs (src, server, public, db, status) still included |
| 9 | `README.md` rewritten | docs | done |
| 10 | Generated `09-final-directory-tree.txt` | docs | done |

| 11 | With your approval: removed the entries `.gitignore`, `Dockerfile`, `docker-compose.yml`, `.dockerignore` from the local `.git/info/exclude`. They now show as untracked and can be committed. The `.env*` and `Dockerfile.*` variants stay excluded | git config | done; `.env` still ignored |

## Not done (needs approval)

- Purging `server/data` from Git history.
- Disabling or configuring `.github/workflows/sonarcloud.yml`.
- Archiving or removing `design/ios` (40 MB).
- Moving the 48 legacy unit tests into `tests/unit/`, or `db/` into `supabase/`.
- Deleting anything in `review-before-deletion/`.
