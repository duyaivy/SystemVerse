# SystemVerse — Security Architecture (`SECURITY.md`)

## 1. Security Posture & Threat Model

SystemVerse runs deterministic simulations locally in the user's browser and persists learner profiles, progress, quiz attempts, and saved sandbox experiments on the server. Primary security boundaries:

1. **Browser Simulation Isolation:** Simulations must never perform real network requests or execute untrusted user JavaScript/code. All topologies and parameters are declarative JSON data validated by Zod.
2. **Secret & Server Boundary Isolation:** Database credentials, Auth.js secrets, and OAuth client secrets must exist exclusively on the server.
3. **Authentication & Authorization (IDOR Prevention):** Every mutation or private read (`LessonProgress`, `QuizAttempt`, `ChallengeAttempt`, `SavedArchitecture`, `SharedArchitecture`, `UserPreferences`, `UserAchievement`) must enforce `session.user.id` ownership on the server (`requireUser()`, plus explicit ownership assertions returning HTTP `403` on cross-user access).
4. **Zero Client-Trusted Scores & Verification:** Quizzes are graded exclusively against `src/content/learning/` on the server, achievements are computed exclusively by `AchievementService`, and client-reported simulation telemetry or guest-migrated challenge claims are persisted as `UNVERIFIED` unless deterministically replayed via `ChallengeService` (`des_replay`).
5. **Input Validation & Injection Defense:** All API Route Handlers and Server Actions must parse inputs via strict Zod schemas with byte-size payload bounds (`32 KB` default, `128 KB` architecture documents with `<= 64` nodes and `<= 160` connections, `256 KB` guest migration exports).

## 2. Secret Management Rules

- Validate all server environment variables at startup via `src/server/env.ts` (protected by `import "server-only";`).
- Required server-only secrets (never prefixed with `NEXT_PUBLIC_`):
  - `DATABASE_URL`
  - `AUTH_SECRET`
  - OAuth provider secrets (e.g., `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_SECRET`) when enabled.
- Commit `.env.example` with placeholder documentation only; `.env` and `.env.local` must be gitignored.
- Never log secrets, session tokens, or raw auth cookies.

## 3. Authentication, Sessions & RBAC

- **Auth.js (NextAuth v5) + `@auth/prisma-adapter`:** HTTP-only, `SameSite=Lax`, `Secure` (in production) cookies.
- **Authorization Helper:** Centralize `requireUser()` and `getCurrentUser()` in `src/server/auth.ts`. Never trust a `userId` supplied in a client request body.
- **Shared Sandbox Links:** If a user marks a `SavedExperiment` as `isPublic: true`, expose only the sanitized read-only topology/config and public display name—never email, internal IDs, or private metadata.

## 4. Web & Application Hardening

- **Security Headers (`next.config.ts`):** Configure `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), and a Content-Security-Policy compatible with Web Workers (`worker-src 'self' blob:`) and WebGL.
- **No `dangerouslySetInnerHTML`:** Render lesson content via structured React components or sanitized/compiled MDX—never raw unescaped HTML.
- **Rate Limiting:** Protect auth endpoints and write-heavy APIs (quiz submissions, saving experiments) against abuse before public launch.
- **SQL Safety:** Use Prisma parameterized queries exclusively; avoid `$queryRawUnsafe`.

## 5. Dependency & Supply-Chain Hygiene

- Lock all dependencies with `pnpm-lock.yaml`.
- Run `pnpm audit` in CI and review new packages before installation (per `AGENTS.md`).
- Keep Web Worker and engine dependencies minimal (zero third-party runtime dependencies inside `src/engine/`).
