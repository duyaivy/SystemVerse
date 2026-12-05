# SystemVerse — Phase 11 Security Audit Report (`SECURITY_AUDIT.md`)

> **Audit Scope:** Auth.js v5 / Session Handling, Server Actions & REST API (`src/app/api/**`, `src/server/**`), Schema & Untrusted JSON Validation (`src/lib/backendContracts.ts`, `src/server/validation/**`), Client Bundle Secret Isolation, HTTP Security Headers / CSP, Rate Limiting, Resource Quotas, and `pnpm audit` Dependencies.  
> **Track Executed:** Track A — Targeted security fixes without breaking auth/DB schema rewrites or forced incompatible major package upgrades.

---

## 1. Executive Summary

- **Verified Security Findings Fixed:** All **11** actionable findings (`SEC-01..SEC-10`, `T-SEC-01`) identified by the independent Backend Security Auditor (`9d6bd2a9`) and Lead (Neon) review were remediated and covered by automated regression tests (`tests/unit/audit/securityHardeningRegression.test.ts` + `tests/e2e/audit-security-perf.spec.ts`).
- **Client Secret Scan (`pnpm build`):** Scanning all `98` built JavaScript chunks in `.next/static/chunks/` found `0` server secret values or database connection strings (the `4` string matches in `8718-*.js` and `signin/page-*.js` are bilingual UI instructions mentioning env variable names `DATABASE_URL` and `AUTH_SECRET`).
- **Dependency Audit (`pnpm audit`):** `23` npm advisories (`6 Critical`, `9 High`, `7 Moderate`, `1 Low`) verified empirically; upstream Auth.js beta / Zod / Vitest major upgrades are cataloged in Section 5 (Track B) with concrete upgrade guidance so we avoid unverified major breaking changes in Track A.

---

## 2. Verified Findings Fixed in Phase 11 (`SEC-01..SEC-10`, `T-SEC-01`)

| ID | Severity | Area / Files | Vulnerability / Risk & Evidence | Track A Remediation | Verification / Test |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `SEC-01` | **High** | `next.config.ts` | Missing `Content-Security-Policy`, `Permissions-Policy`, and production `Strict-Transport-Security` headers. | Added strict `Permissions-Policy`, baseline CSP (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `worker-src 'self' blob:`, `connect-src 'self'`), and prod-only `Strict-Transport-Security`. | `tests/e2e/audit-security-perf.spec.ts` (`0` CSP violations across 6 routes) |
| `SEC-02` | **High** | `src/server/validation/challenge.ts`, `src/server/services/challengeService.ts`, `/api/v1/challenges` | High DES replay DoS budget (`5,000 RPS × 15s = 75,000` reqs across `150` loop iterations on Node main thread), unbounded `reportedMetrics` keys, and weak rate limits. | Capped `DesReplayOverridesSchema.rps <= 1500`, `durationMs <= 8000`, combined budget `rps * durationSec <= 12_000`; bounded `reportedMetrics` to `<= 64` keys blocking prototype keys; switched service to `engine.runUntil(...)`; lowered `challenges:post` limit to `15/min`. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-02`) |
| `SEC-03` | **Medium** | `src/server/services/guestMigrationService.ts`, `learningService.ts`, `achievementRepository.ts` | `/api/v1/guest/migrate` triggered N+1 achievement catalog `upsert` transactions (`96+` loops × catalog sync). | Passed `{ skipAchievementEvaluation: true }` inside migration loop (evaluating once at end) and cached `PrismaAchievementRepository.catalogSyncPromise` per process. | `tests/integration/backend-services-crud.test.ts` (`28/28` integration pass) |
| `SEC-04` | **High** | `src/server/http.ts`, `src/lib/backendContracts.ts` | `request.text()` buffered arbitrary request streams before length check; `hasForbiddenKeys` skipped depth limits and non-enumerable properties. | Implemented streaming byte-capped `readRequestTextWithinLimit`, enforced `Content-Type: application/json` when header supplied, failed closed at `depth > 16`, and checked `Object.getOwnPropertyNames`. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-04 / SEC-08`) |
| `SEC-05` | **High** | `src/server/errors.ts`, `src/server/actions/accountActions.ts` | Server Actions could return raw internal `Error.message` (e.g., Prisma/SQL diagnostics) directly to clients. | Added `sanitizeActionError(...)` mapping `AppError` / `ZodError` / known Prisma `P2002`/`P2025` codes safely and falling back to generic copy. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-05 / SEC-07`) |
| `SEC-06` | **High** | `src/server/http.ts` + all 11 mutating `/api/v1/*` handlers | State-changing JSON endpoints lacked explicit `Origin` / `Sec-Fetch-Site` validation against CSRF across custom fetch callers. | Added `assertSameOriginRequest(request)` rejecting `sec-fetch-site: cross-site`, `"null"` Origin, and mismatched `Origin` vs `Host`; wired into all 11 mutating routes (`POST`/`PUT`/`PATCH`/`DELETE`). | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-06`) |
| `SEC-07` | **High** | `src/server/auth.ts`, `src/components/auth/SignInClient.tsx` | Static hardcoded fallback string (`"systemverse-local-insecure-dev-fallback-secret-do-not-use-in-prod"`) used if `AUTH_SECRET` missing; missing `.normalize("NFC")` on dev credentials; raw `callbackUrl` allowed open-redirect vectors (`//evil.com`). | Replaced static fallback with ephemeral per-process `randomBytes(32).toString("hex")`; added ASCII email + `.normalize("NFC").toLowerCase()` check; hardened `getCurrentUser()`; added & wired `sanitizeCallbackUrl(...)`. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-05 / SEC-07`) |
| `SEC-08` | **Medium** | `src/lib/backendContracts.ts`, `src/lib/playground/serialization.ts` | Combined multi-client simulated RPS wasn't checked inside `ArchitectureDocumentSchema`; prototype keys on untrusted JSON import needed explicit rejection. | Enforced `MAX_TOTAL_SIM_RPS` sum check in `ArchitectureDocumentSchema.superRefine` alongside deep fail-closed key inspection. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-04 / SEC-08`) |
| `SEC-09` | **High** | `src/server/services/challengeService.ts`, `src/server/repositories/challengeRepository.ts` | Forged `client_reported` payloads claiming `clientClaimedPass: true` on `des_topology` lessons could influence completion tracking. | Passed `requiresServerVerification: lesson.visualization.kind === "des_topology"` into repository so unverified telemetry logs `UNVERIFIED` attempt without setting `challengePassed` or `completedAt`. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-09`) |
| `SEC-10` | **Medium** | `src/server/services/architectureService.ts`, `architectureRepository.ts`, `/api/v1/shared/[token]/route.ts` | Unbounded architectures/shares/versions per user (`DoS` storage exhaustion), no public rate limit on `/api/v1/shared/[token]`, and `duplicateSharedArchitecture` inflated original share `viewCount`. | Added `MAX_ARCHITECTURES_PER_USER = 50`, `MAX_SHARES_PER_USER = 20`, `MAX_VERSIONS_PER_ARCHITECTURE = 100`, rate-limit `60/min` on `GET /api/v1/shared/[token]`, and `{ incrementViewCount: false }` on duplication. | `tests/unit/audit/securityHardeningRegression.test.ts` (`SEC-10`) |
| `T-SEC-01` | **Low** | Same as `SEC-09` (Step-Visualizer progress trust boundary) | Step-visualizer lessons intentionally accept interactive completion, which should remain clearly separated from verified DES telemetry. | Confirmed DES lessons gate server pass on `des_replay`; documented step-visualizer trust assumption honestly. | Verified in `tests/integration/backend-services-crud.test.ts` |

---

## 3. Verified vs. Theoretical Concerns (`SSR`, `SQLi`, `XSS`, `IDOR`)

- **SQL Injection (Verified Clean):** All persistence uses parameterized Prisma Client queries (`prisma.*`); zero `$queryRawUnsafe` / `$executeRawUnsafe` calls exist.
- **IDOR / Ownership (Verified Clean):** All architecture, version, and share mutations invoke `ArchitectureService.requireOwnership(userId, architectureId)` and validate pinned version ownership; tested in `tests/integration/backend-auth-idor.test.ts` (`3/3` pass) and `playground-persistence-auth.test.ts` (`2/2` pass).
- **XSS (Verified Clean):** Zero `dangerouslySetInnerHTML` in application components; React auto-escapes rendered copy and Zod sanitizes imported node IDs and labels.
- **SSRF (Verified Clean):** Simulations are strictly in-memory (`0` outgoing HTTP/TCP calls from `src/engine/` or `src/workers/`); OAuth callbacks and NextAuth stay inside provider SDKs.
- **CSP `'unsafe-inline'` / `'unsafe-eval'` (Architectural Constraint):** Required in `next.config.ts` while Next.js emits inline hydration scripts and Three.js/dev runtime features operate cleanly; verified `0` runtime CSP errors in headless Chromium across all core routes. Tightening via cryptographic per-request Next.js nonces (`middleware.ts`) is queued for Track B.

---

## 4. Dependency Vulnerability Audit (`pnpm audit --json`, Pre-Fix Empirical Baseline)

Ran `pnpm audit --json` against the lockfile (`23` total advisories: `6 Critical`, `9 High`, `7 Moderate`, `1 Low`):

- **Production / Auth Surface:**
  - `next-auth@5.0.0-beta.30` -> pulls `@auth/core@0.41.0` (known CSRF/email-normalization/cookie advisories tracked upstream; wait for official stable Auth.js v5 GA release before upgrading across OAuth adapters).
  - `zod@3.25.76` (advisory on specific recursive transforms/error formatting; pinned cleanly on `3.x` in Track A to avoid breaking schema APIs across ~20 schema files — major `zod@4` migration queued for Track B).
- **Build / Dev Tooling Surface (`devDependencies`):**
  - `vitest` (`esbuild` / `vite` advisories -> `vitest@4` upgrade queued for Track B).
  - Transitive `postcss@8.4.31` / `cross-spawn@7.0.6` via Tailwind/build plugins (`pnpm.overrides` / lockfile refresh queued for Track B).

---

## 5. Prioritized Remaining Security Issues (Track B Backlog)

1. **[P1 · Auth / Dependencies] Auth.js v5 GA + `zod@4` + `vitest@4` Controlled Upgrade**  
   Track upstream `next-auth` v5 GA / `@auth/core` patch releases, validate `zod@4` schema parity (`safeParse` error shapes), and upgrade `vitest` + transitive build tooling (`postcss`, `cross-spawn`).
2. **[P2 · Rate Limiting] Distributed Redis/Upstash Rate Limiter Backend**  
   Currently `src/server/rateLimit.ts` uses a bounded in-memory sliding window map per serverless/Node instance (`4096` bucket limit). Multi-replica production deployments need a shared Redis store so attackers cannot spread requests across instances.
3. **[P2 · CSP] Strict Nonce-Based CSP Middleware (`unsafe-inline` Removal)**  
   Move from static `'unsafe-inline'` in `next.config.ts` to per-request Next.js `middleware.ts` nonces (`strict-dynamic`) once all client third-party/R3F scripts are nonce-verified.
4. **[P3 · CI DB Verification] Live PostgreSQL Security & Migration Smoke Job**  
   Run `prisma migrate deploy`, constraint checks, and real HTTP API auth/IDOR integration tests against a dedicated Postgres container in GitHub Actions CI.
