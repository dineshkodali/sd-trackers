# 03 - Duplicate and obsolete files

## Duplicates (by content hash)

| Files | Verdict |
|---|---|
| `public/fonts/*`, `status/fonts/*`, `src/fonts/*` (same woff2 and `fonts.css`) | **Kept.** The app imports `src/fonts`, the Vite build serves `public/fonts`, and the status portal is served standalone from `status/`. Removing any copy breaks one of them. A shared build step could unify them later |
| `scratch/sample_unzipped/*` vs `scratch/template_unzipped/*` vs `public/templates/incident/*` | Experiment copies; `scratch/` moved to review folder |
| `docs/README.md` vs root `README.md` | Different roles (documentation index vs entry point); kept |

## Obsolete or unreferenced

| File(s) | Evidence | Action |
|---|---|---|
| `scripts/db/test_finance_probe.ts`, `test_from_db.ts`, `test_pooler.ts`, `test_pooler2.ts`, `test_transport_status.ts`, `test_two_way_custom_sync.ts` | grep across `package.json`, `src`, `server`, `scripts`, `tests`, `docs`, `.github`: 0 references | Moved (git mv) to `repository-cleanup/review-before-deletion/scripts-db/`; excluded from tsc and ESLint; not deleted |
| `scratch/` | 0 references | Moved to `review-before-deletion/scratch/` (git-ignored) |
| 9 zero-byte root files | untracked, created by this session's shell commands | Deleted |
| `supabase/tests/` (empty folder created earlier) | no content | Deleted |

## Not removed

No tests were removed. No build outputs, logs or backups were deleted: `dist/`, `coverage/` and `test-results/` are already ignored and regenerate. Nothing in `server/data/`, `local/` or `db/` was touched.
