# SystemVerse — Production Deployment & Operations Guide (`DEPLOYMENT.md`)

> **Release:** `v1.0.0`  
> **Target Stack:** Vercel (Next.js 15 App Router) + Managed PostgreSQL (Neon / Supabase / RDS with connection pooling)

---

## 1. Deployment Architecture

SystemVerse runs as a **single Next.js modular monolith** on Vercel paired with a **Managed PostgreSQL** database:

- **Application Hosting (Vercel):** Configured via [`vercel.json`](../vercel.json):
  - `installCommand`: `pnpm install --frozen-lockfile`
  - `buildCommand`: `pnpm db:generate && pnpm build`
  - Static curriculum/lab routes (`295` build entries including `/`, `/learn`, `/labs`, `/case-studies`, `/chaos`, `/interview`, `/privacy`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image`) are pre-rendered at build time with zero database dependency.
  - Dynamic routes (`/signin`, `/settings`, `/shared/[token]`, `/api/auth/*`, `/api/v1/*`, `/api/health`) execute on demand.
- **Database & Connection Pooling (`prisma/schema.prisma`):**
  - `DATABASE_URL` (`url = env("DATABASE_URL")`) points to the **pooled** transaction/PgBouncer endpoint (e.g., port `6543` / `-pooler` host with `?pgbouncer=true&connection_limit=1` as recommended by your PostgreSQL provider) so serverless function concurrency does not exhaust database connection limits.
  - `DIRECT_URL` (`directUrl = env("DIRECT_URL")`) points to the **direct unpooled** PostgreSQL endpoint (port `5432`) used strictly by `prisma migrate deploy` and `pg_dump` backups.
- **Environment Separation:**
  - **Local Development:** Uses [`docker-compose.yml`](../docker-compose.yml) (`postgres:16-alpine` on `localhost:5432`) with `.env.local` / `.env`.
  - **Staging / Preview:** Dedicated preview PostgreSQL database + separate OAuth callback app (never connected to production data).
  - **Production:** Isolated production PostgreSQL database, dedicated `AUTH_SECRET`, HTTPS `NEXT_PUBLIC_APP_URL`, and `AUTH_DEV_CREDENTIALS_ENABLED=false` (enforced by Zod in [`src/server/env.ts`](../src/server/env.ts)).

---

## 2. Environment Variable Matrix

| Variable | Dev / Preview | Production | Notes |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `development` / `production` | `production` | Managed automatically by Next.js / Vercel |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` (or preview URL) | `https://<prod-domain>` | Used for `metadataBase`, `sitemap.xml`, `robots.txt`, OAuth |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | `vi` | `vi` | Default language (`vi` or `en`) |
| `DATABASE_URL` | Local or preview Postgres URL | Pooled Managed Postgres URL | Runtime queries via Prisma Client |
| `DIRECT_URL` | Same as `DATABASE_URL` locally | Direct unpooled Postgres URL | Migrations (`prisma migrate deploy`) and backups |
| `AUTH_SECRET` | Local dev random secret (`>= 32` chars) | Production `openssl rand -hex 32` | Never reuse across environments |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | Optional dev OAuth app | Production OAuth app | Callback: `https://<prod-domain>/api/auth/callback/github` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional dev OAuth app | Production OAuth app | Callback: `https://<prod-domain>/api/auth/callback/google` |
| `AUTH_DEV_CREDENTIALS_ENABLED` | `"false"` (or `"true"` locally only) | **`"false"`** (enforced) | Zod throws on startup if `"true"` in `production` |
| `LOG_LEVEL` | `debug` or `info` | `info` or `warn` | Controls structured JSON log emission (`src/server/logger.ts`) |
| `ERROR_MONITORING_DSN` | Unset | Optional external DSN | Reserved hook for external error reporting adapter |

Use `getProductionReadinessChecks(getServerEnv())` (`src/server/env.ts`) to inspect configuration readiness programmatically without exposing values.

---

## 3. Database Migration Workflow

Never run `prisma db push` against staging or production databases. Follow checked-in migrations strictly:

1. **Author migrations locally:**
   ```bash
   pnpm db:migrate
   ```
   Review the generated SQL under `prisma/migrations/` and commit it to Git.
2. **Validate schema in CI:**
   ```bash
   DATABASE_URL="postgresql://ci:ci@localhost:5432/systemverse" \
   DIRECT_URL="postgresql://ci:ci@localhost:5432/systemverse" \
   pnpm db:validate
   ```
3. **Apply to Production (only with explicit release approval, before traffic hits new code):**
   ```bash
   DATABASE_URL="<PROD_POOLED_URL>" \
   DIRECT_URL="<PROD_DIRECT_URL>" \
   pnpm db:migrate:deploy
   ```
4. **Seed idempotent achievement catalog (first deploy or when new achievements are added):**
   ```bash
   DATABASE_URL="<PROD_DIRECT_URL>" pnpm db:seed
   ```
5. **Backward-Compatible Migrations:** Prefer additive columns/tables first; defer destructive `DROP COLUMN`/`DROP TABLE` steps until the previous application deployment is fully retired.

---

## 4. Backup and Restoration Strategy

1. **Automated Provider Backups / PITR:** Enable daily automated snapshots and Point-in-Time Recovery (PITR) on the Managed PostgreSQL service (7–30 day retention depending on tier).
2. **Pre-Migration Logical Snapshot (`DIRECT_URL`):** Before running any production schema migration, capture a compressed logical dump:
   ```bash
   pg_dump "$DIRECT_URL" --format=custom --no-owner --no-privileges --file="backup_$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```
3. **Restoration Drill (Verify Before Relying on Backups):**
   - Restore the `.dump` file into a disposable staging/local database—never overwrite production directly without verification:
     ```bash
     pg_restore --dbname="$STAGING_DIRECT_URL" --clean --if-exists --no-owner --no-privileges backup_*.dump
     ```
   - Verify row counts on `User`, `LessonProgress`, `QuizAttempt`, `SavedArchitecture`, `ArchitectureVersion`, and `ChallengeAttempt`, and confirm `pnpm db:validate` passes.

---

## 5. Observability, Health Checks & Error Monitoring

- **Health Endpoint (`GET /api/health`):**
  - Returns HTTP `200` with `Cache-Control: no-store, max-age=0` and minimal non-sensitive payload:
    ```json
    {
      "status": "ok",
      "service": "systemverse",
      "timestamp": "2026-12-05T07:00:00.000Z"
    }
    ```
  - Intentionally omits `NODE_ENV`, `DATABASE_URL`, `AUTH_SECRET`, `databaseConfigured`, `authConfigured`, and version/phase internals.
- **Structured Server Logging (`src/server/logger.ts`):**
  - Emits single-line JSON logs (`timestamp`, `level`, `service`, `event`, `meta`) compatible with Vercel Logs, Datadog, or Logtail.
  - `sanitizeLogMeta` recursively redacts keys matching `password`, `secret`, `token`, `authorization`, `cookie`, `database_url`, `direct_url`, `dsn`, `email`, and `session`.
- **Error Monitoring Integration Points:**
  - Server-side (`src/server/errorMonitoring.ts`): Unexpected `500` errors in `handleRouteError` call `reportServerError(error, context)`. Register a Sentry / OpenTelemetry adapter via `registerErrorMonitoringReporter(...)` if an external service is adopted later.
  - Client-side (`src/lib/clientErrorReporting.ts`): Error boundaries (`global-error.tsx`, `error.tsx`, `(platform)/error.tsx`) call `reportClientError(error, { boundary, digest })`. Register an opt-in adapter via `registerClientErrorReporter(...)` if needed.
- **Rate Limiting (`src/server/rateLimit.ts`):**
  - Defaults to bounded in-memory sliding windows (`MAX_TRACKED_KEYS = 5000`). For multi-instance horizontal scaling, wire a shared Redis/Upstash implementation via `setRateLimitStore(...)`.

---

## 6. GitHub Branch Protection Recommendations

Configure the following branch protection rules on `main` in GitHub Settings → Branches:

1. **Require a pull request before merging** (at least 1 approving review for team repos; dismiss stale reviews on new pushes).
2. **Require status checks to pass before merging** (and require branches to be up to date before merging):
   - `Lint, Typecheck & Tests` (`.github/workflows/ci.yml` → `quality`)
   - `Production Build & E2E Smoke` (`.github/workflows/ci.yml` → `build-and-e2e`)
   - `Tracked Secret Check & Dependency Audit` (`.github/workflows/security.yml` → `secret-and-dependency-audit`)
3. **Disallow force pushes and branch deletions** on `main`.
4. **Prevent bypassing rules** for administrators once CI is verified.
5. **Secret Scanning & Push Protection:** Enable GitHub Secret Scanning and Push Protection in Repository Settings → Code security and analysis.
