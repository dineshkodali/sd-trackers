# GitHub Actions guide

## Workflows

| Workflow | Triggers | Notes |
|---|---|---|
| SDTracker - CI | push, pull request, manual | Entry point. Runs Code Quality and calls the five reusable workflows below, then writes the "SDTracker Test Execution Report" and the release gate |
| SDTracker - Unit Tests | called by CI, manual | node:test + Vitest, coverage |
| SDTracker - API Integration Tests | called by CI, manual | Boots `dist/server.cjs`, anonymous API checks |
| SDTracker - Database Tests | called by CI, manual | schema.sql, migrations, RLS ratchet |
| SDTracker - Playwright E2E | called by CI, manual | Chromium, HTML report, traces on retry, screenshots on failure |
| SDTracker - Docker Validation | called by CI, manual | Build, run, probe, Trivy. Nothing is pushed |
| SDTracker - Security Scan | called by CI, manual, weekly | npm audit, Semgrep, Trivy, dependency review (PRs), CodeQL |
| SDTracker - Performance Tests | manual, nightly | k6; never on push; never against production |
| SDTracker - Nightly Regression | 02:30 UTC daily, manual | Everything above plus k6 baseline |

Reusable workflows are called from CI so nothing runs twice. Each has "Run workflow" for one-off runs.

## Reading a result

1. Repository -> **Actions** -> click the run.
2. The run **Summary** page shows the "SDTracker Test Execution Report" table: category, result, passed, failed, commit, branch, run link, release eligibility. A category that did not execute shows `NOT RUN`, never `PASS`.
3. Click a job for steps; each test job also writes its own summary (failed test names, counts, k6 latency percentiles).
4. **Artifacts** (bottom of the run page): `playwright-report` (HTML report, traces, screenshots, JUnit/JSON), `unit-test-reports` (logs, JUnit, coverage), `database-test-reports`, `integration-test-reports`, `security-*` (npm audit JSON, Semgrep SARIF/JSON, Trivy), `docker-validation`, `performance-report`. Artifacts are kept 14 to 30 days.
5. To open a Playwright trace: download `playwright-report`, then `npx playwright show-trace <trace.zip>`.

## Re-running

Run page -> **Re-run failed jobs** or **Re-run all jobs**. Or Actions -> pick the workflow -> **Run workflow**.

## Repository settings to apply by hand (not enabled by this change)

I could not and did not change any GitHub setting. Please apply:

1. Settings -> Branches -> add rule for `main`: require a pull request, require 1 approval, require status checks `Code Quality`, `Unit and Component Tests / Unit and Component Tests`, `API Integration Tests / ...`, `Database Tests / ...`, `Playwright E2E / ...`, `Docker Validation / ...`, `Security Scan / ...`, `Execution Report and Release Gate`, block force pushes, include administrators. (Names appear after the first run.)
2. Settings -> Code security: enable Dependabot alerts, Dependabot security updates, secret scanning and push protection. If you enable CodeQL "default setup", remove the `codeql` job from `security-tests.yml` (the two conflict).
3. Settings -> Actions -> General: workflow permissions "Read repository contents"; "Require approval for all outside collaborators" for fork PRs.
4. Settings -> Secrets: add `E2E_*` secrets only when a dedicated test Supabase project exists. Never add production keys.
5. Decide what to do with `.github/workflows/sonarcloud.yml` (unconfigured, fails every run).

Note: this repository is stated to be public, so GitHub-hosted runner minutes and artifact storage on public repos are free at the time of writing; confirm current terms on GitHub's pricing page.
