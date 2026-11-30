# Deployment guide (testing scope only)

Nothing in this change deploys, publishes an image, or runs a migration. Production stays on AWS Amplify.

## Docker (future hosting)

```powershell
docker build -t sdtracker:test .
docker run --rm -p 3020:3020 --env-file .env sdtracker:test
```

- Multi-stage; runtime installs production dependencies only and runs as the unprivileged `node` user.
- Copies `dist/` (server + SPA), `db/`, `status/` and `public/templates/` (the server reads the last two from its working directory).
- Healthcheck: `GET /api/health`.
- No secrets are baked in: `.dockerignore` excludes `.env*` (except `.env.example`). Pass configuration at run time.
- `VITE_*` values are compiled into the browser bundle; only the Supabase URL and anon key belong there, never the service-role key.
- SPA deep links (refresh on `/su-users`) are served by the Express fallback; `deploy/nginx.conf.example` shows a reverse proxy.

`docker-tests.yml` builds the image, starts it with placeholder configuration, checks health, the app shell, a static asset, a deep link, a 401 on a protected API, that dev dependencies and `.env` are absent, and scans with Trivy. **Docker is not installed on the author's machine, so this workflow has not been executed yet; its first GitHub run is the first real validation.**

## Amplify

`amplify.yml` is unchanged. Note that Amplify serves only the static frontend, so the Amplify build talks to Supabase directly. That is the origin of the anon-open RLS policies in the maintainers' private audit notes.
