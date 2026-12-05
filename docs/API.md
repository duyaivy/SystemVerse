# SystemVerse — Backend & Persistence API Documentation (`API.md`)

> **Phase:** Phase 07 — Full-Stack Backend and Persistence  
> **Architecture:** Modular Monolith inside Next.js App Router (`src/server/`, `src/app/api/`, `prisma/`)

---

## 1. Authentication & Session Model

SystemVerse uses **Auth.js v5 (`next-auth`) + `@auth/prisma-adapter`** backed by PostgreSQL:

- **OAuth Providers:**
  - **GitHub:** Enabled when `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` are set.
  - **Google:** Enabled when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.
- **Guest Mode:** Unauthenticated learners can freely browse all 96 lessons, labs, visualizers, and local simulations (`localStorage`) without creating an account.
- **Local Development Fallback (`Credentials`):** Strictly disabled in `NODE_ENV=production` (enforced via Zod env validation in `src/server/env.ts`). Only enabled in non-production environments when `AUTH_DEV_CREDENTIALS_ENABLED=true` and `DATABASE_URL` is set.
- **Server Authorization Helpers (`src/server/auth.ts`):**
  - `getCurrentUser()` — returns `AuthenticatedUserSummary | null` cleanly without throwing.
  - `requireUser()` — throws `UnauthorizedError` (HTTP `401`) if unauthenticated.
  - Server Components (`/signin`, `/settings`, `/shared/[token]`) call services/auth directly rather than making redundant HTTP calls to localhost.

---

## 2. Trust Model & Security Invariants

1. **Zero Client-Trusted Scores or Achievements:**
   - `POST /api/v1/quizzes` accepts `{ lessonId, answers: Record<string, string> }` strictly (`SubmitQuizAttemptSchema`). Any spoofed `score` or `passed` field triggers HTTP `400`. Scores are computed on the server from `PUBLISHED_FUNDAMENTAL_LESSONS`.
   - `PUT /api/v1/progress/[lessonId]` rejects client attempts to set `bestQuizScore`, `challengeVerified`, or `achievements`.
   - `UserAchievement` unlocks are exclusively computed server-side by `AchievementService.evaluateAndAwardForUser(userId)`.
2. **Verified vs. Unverified Challenge Attempts:**
   - `POST /api/v1/challenges` with `mode: "des_replay"` runs the pure TypeScript `SimulationEngine` deterministically on the server (`durationMs <= 15_000`) and evaluates `evaluateDesChallenge(...)`, storing `VERIFIED_PASS` or `VERIFIED_FAIL`.
   - Client-reported simulation telemetry or browser guest claims are explicitly persisted with `verificationStatus: "UNVERIFIED"` and `serverVerifiedPass: false`.
3. **IDOR Prevention & Ownership Enforcement:**
   - Every private read/write on `SavedArchitecture`, `ArchitectureVersion`, and `SharedArchitecture` checks `ownerId === session.user.id`, throwing HTTP `403 Forbidden` on cross-user access.
   - Public share tokens resolve via `resolveSharedArchitecture(token)` which omits `email`, `userId`, and internal IDs, and returns `404` for `PRIVATE`, revoked, or expired shares.
4. **Payload Limits & Rate Limiting:**
   - `DEFAULT_BYTES`: `32 KB`
   - `ARCHITECTURE_BYTES`: `128 KB` (`<= 64` nodes, `<= 160` connections, no self-loops or dangling edges, validated by `ArchitectureDocumentSchema`)
   - `GUEST_MIGRATION_BYTES`: `256 KB`
   - Oversized JSON bodies return HTTP `413 Payload Too Large`. Write routes apply bounded sliding-window rate limits (HTTP `429` with `Retry-After`).

---

## 3. Error Envelope Format

All API error responses return JSON:

```json
{
  "error": {
    "code": "UNAUTHORIZED | FORBIDDEN | NOT_FOUND | VALIDATION_ERROR | CONFLICT | PAYLOAD_TOO_LARGE | RATE_LIMITED | SERVICE_UNAVAILABLE | INTERNAL_ERROR",
    "message": "Human-readable message without internal stack traces or secrets",
    "details": ["Optional field-level validation issues"]
  }
}
```

---

## 4. API Endpoints

### Health & Auth
| Method | Path | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Minimal non-sensitive liveness response (`{ status, service, timestamp }`, `Cache-Control: no-store`) |
| `GET/POST` | `/api/auth/[...nextauth]` | Public | Auth.js v5 OAuth/session/CSRF handlers (returns `503` if DB/secret unconfigured) |

### Account & Preferences
| Method | Path | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/account` | Required | Fetch authenticated `user` summary + `UserPreferences` |
| `PATCH` | `/api/v1/account` | Required | Update display `name` (`profile`) and/or `locale`, `theme`, `reducedMotion`, `compactDensity`, `graphicsQuality` |
| `DELETE` | `/api/v1/account` | Required | Transactional cascade deletion of user & all owned records (requires `{ "confirmDelete": "DELETE_MY_ACCOUNT" }`) |

**Server Actions (`src/server/actions/accountActions.ts`):**
- `updateProfileAction`, `updatePreferencesAction`, `deleteAccountAction`, `signOutAction`.

### Learning Progress, Quizzes, Challenges & Achievements
| Method | Path | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/progress` | Required | List authenticated user's `LessonProgress` entries |
| `PUT` | `/api/v1/progress/[lessonId]` | Required | Merge canonical `visited`, `completedStepIds`, `experimentedIds` |
| `GET` | `/api/v1/quizzes` | Required | List server-graded `QuizAttempt` history (optional `?lessonId=`) |
| `POST` | `/api/v1/quizzes` | Required | Submit answers `{ lessonId, answers }` for server grading |
| `GET` | `/api/v1/challenges` | Required | List `ChallengeAttempt` history (optional `?lessonId=`) |
| `POST` | `/api/v1/challenges` | Required | Submit `des_replay` (server-verified) or `client_reported` (`UNVERIFIED`) challenge attempt |
| `GET` | `/api/v1/achievements` | Required | List achievement catalog with server-unlocked timestamps |
| `POST` | `/api/v1/guest/migrate` | Required | Explicitly merge local guest `lessons` + optional `preferences` (quizzes re-graded on server; guest challenges marked `UNVERIFIED`) |

### Saved Architectures, Version History & Sharing
| Method | Path | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/architectures` | Required | List caller's saved architectures |
| `POST` | `/api/v1/architectures` | Required | Validate & save architecture + initial `ArchitectureVersion` v1 |
| `GET` | `/api/v1/architectures/[id]` | Owner | Read saved architecture (`403` for non-owners) |
| `PATCH` | `/api/v1/architectures/[id]` | Owner | Update metadata/visibility or append immutable version if `document` changes (supports optional `expectedVersion` returning `409 CONFLICT` on stale writes) |
| `DELETE` | `/api/v1/architectures/[id]` | Owner | Delete architecture and cascade versions & shares |
| `GET` | `/api/v1/architectures/[id]/versions` | Owner | List immutable version snapshots |
| `POST` | `/api/v1/architectures/[id]/versions/[versionNumber]/restore` | Owner | Create a new version copying snapshot `versionNumber` |
| `GET` | `/api/v1/architectures/[id]/shares` | Owner | List share links for an architecture |
| `POST` | `/api/v1/architectures/[id]/shares` | Owner | Create `UNLISTED` or `PUBLIC` share token |
| `PATCH` | `/api/v1/shares/[shareId]` | Owner | Update share visibility, `allowFork`, or revoke link |
| `DELETE` | `/api/v1/shares/[shareId]` | Owner | Permanently delete share link |
| `GET` | `/api/v1/shared/[token]` | Public | Resolve sanitized read-only shared architecture (`404` if private/revoked/expired) |
| `POST` | `/api/v1/shared/[token]/duplicate` | Required | Fork a public/unlisted shared architecture into caller's private workspace (`403` if `allowFork: false`, `404` if unavailable) |

---

## 5. Local PostgreSQL & Migration Workflow

```bash
# 1. Start optional local PostgreSQL 16 container
docker compose up -d

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local and ensure AUTH_SECRET is >= 16 characters (e.g. openssl rand -hex 32)
# Optional for Prisma CLI (reads .env): export DATABASE_URL or symlink .env

# 3. Validate schema & generate Prisma Client
pnpm db:validate
pnpm db:generate

# 4. Apply migrations to local database (NEVER run reset/push on production)
pnpm db:migrate:deploy

# 5. Seed canonical achievement definitions
pnpm db:seed
```
