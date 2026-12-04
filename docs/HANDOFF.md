# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-12-04 (End of Phase 07 — Full-Stack Backend and Persistence)  
> **Active Phase:** Phase 07 Complete — **Awaiting User Approval for Phase 08+**

## 1. Current Repository State

- **Git Branch:** `main` (Phases 00–07 implemented & verified; uncommitted Phase 07 changes awaiting review/commit).
- **Database & Migrations (`prisma/`, `docker-compose.yml`, `.env.example`):**
  - `prisma/schema.prisma`: 13 PostgreSQL models (`User`, `Account`, `Session`, `VerificationToken`, `UserPreferences`, `LessonProgress`, `QuizAttempt`, `SavedArchitecture`, `ArchitectureVersion`, `ChallengeAttempt`, `Achievement`, `UserAchievement`, `SharedArchitecture`) with `onDelete: Cascade`, unique constraints, and composite indexes.
  - `prisma/migrations/20261204000000_init_phase07_backend/migration.sql` + `migration_lock.toml` + `prisma/seed.ts`.
  - `docker-compose.yml`: Optional local PostgreSQL 16 Alpine container (`systemverse_postgres` on port `5432`).
- **Backend Architecture (`src/server/`, `src/lib/backendContracts.ts`, `src/app/api/`):**
  - **Core (`src/server/`):** `env.ts` (Zod startup validation forbidding `AUTH_DEV_CREDENTIALS_ENABLED=true` in production), `errors.ts`, `http.ts` (`parseJsonBodyWithLimit`, `32 KB` / `128 KB` / `256 KB` bounds), `rateLimit.ts`, `db.ts`, `auth.ts` (Auth.js v5 + `@auth/prisma-adapter` + GitHub/Google OAuth + dev-only fallback + Guest Mode).
  - **Repositories & Domain Services:** `userRepository.ts`, `learningRepository.ts`, `challengeRepository.ts`, `architectureRepository.ts`, `achievementRepository.ts`; `accountService.ts`, `learningService.ts` (server-side quiz grading), `challengeService.ts` (deterministic server DES replay vs `UNVERIFIED` telemetry), `architectureService.ts` (ownership checks, SHA-256 versions, non-destructive restore, sanitized `/shared/[token]`), `achievementService.ts`, `guestMigrationService.ts`.
  - **API Endpoints & Server Actions:** `/api/health` (`phase: "07"`), `/api/auth/[...nextauth]`, `/api/v1/account`, `/api/v1/progress`, `/api/v1/progress/[lessonId]`, `/api/v1/quizzes`, `/api/v1/challenges`, `/api/v1/architectures` (`/[id]`, `/versions`, `/restore`, `/shares`), `/api/v1/shares/[shareId]`, `/api/v1/shared/[token]`, `/api/v1/achievements`, `/api/v1/guest/migrate`, and `src/server/actions/accountActions.ts`.
- **Bilingual UI (`vi` default + `en` parity):**
  - `/signin` (`SignInClient.tsx`), updated `/settings` (`AccountSettingsPanel.tsx` + preference sync), `/shared/[token]` (`SharedArchitectureViewClient.tsx`), `SavedArchitecturesPanel.tsx` in `/playground`, and Account link in `AppShell.tsx`.
  - Zero `cookies()`/`auth()` calls in `src/app/layout.tsx` or `src/app/(platform)/layout.tsx`; all 240+ curriculum/lab routes remain statically generated (`246/246`).
- **Tests (`tests/`):**
  - Vitest: **197 tests across 22 files** (`tests/unit/env.test.ts` [11], `tests/integration/prisma-schema.test.ts` [15], `tests/integration/backend-validation.test.ts` [4], `tests/integration/backend-auth-idor.test.ts` [3], `tests/integration/backend-services-crud.test.ts` [4], plus Phases 01–06 suites).
  - Playwright E2E: **29 tests across 4 specs** (`navigation.spec.ts`, `lab-3d-simulation.spec.ts`, `learning-engine.spec.ts`, `backend-auth.spec.ts`).
- **Last Verified State (2026-12-04):**
  - `prisma validate`: **Pass**
  - `pnpm lint`: **Pass** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Pass** (0 errors)
  - `pnpm test`: **Pass** — **197/197** (22/22 test files)
  - `pnpm build`: **Pass** (**246/246** static/SSG pages + dynamic `/signin`, `/settings`, `/shared/[token]`, `/api/*`; 0 server secrets in `.next/static/chunks/`)
  - `pnpm test:e2e` (`BypassSandbox: true` for `127.0.0.1:3000` loopback): **Pass** — **29/29** Chromium tests (0 page/hydration errors)

## 2. Intentionally Deferred Items (Post-Phase 07)

- **Live Client Learning Player Auto-Sync & Challenge Replay Hook:** `LessonPlayerClient` and `DesLessonLabEmbed` currently persist guest state locally and migrate cleanly via `/settings` (`POST /api/v1/guest/migrate`); automatic live sync when signed in can be wired onto the verified `/api/v1/progress`, `/api/v1/quizzes`, and `/api/v1/challenges` endpoints in Phase 08+.
- **12 Real-World System Case Studies:** Case study curriculum track and interactive deep-dives.
- **Custom Free-Form Drag-and-Drop Topology Builder & Recharts Telemetry Panels:** Interactive canvas authoring & time-series Recharts charts.
- **Live PostgreSQL CI Service Container:** Integration tests currently verify `prisma/schema.prisma` DDL + domain/route/IDOR behavior via in-memory repository implementations and NextAuth boundary mocks; an optional PostgreSQL service step in `.github/workflows/ci.yml` can exercise `prisma migrate deploy` + DB roundtrips directly against Docker PostgreSQL.

## 3. Recommended Next Phase Entry Checklist

1. Re-read `AGENTS.md`, `.agents/rules/bilingual-vi-en.md`, `docs/API.md`, `docs/SECURITY.md`, and this `docs/HANDOFF.md`.
2. Confirm Phase 08 scope with the user (e.g., 12 Real-World Case Studies, Recharts telemetry + live lesson DB auto-sync, or Custom Topology Builder).
3. Keep `src/engine/` and `src/workers/` completely pure and free of UI/i18n/server imports; keep `@/server/*` isolated from client components and stores.
4. Always author every new route, UI component, lesson, and case study with **Vietnamese (`vi`, default) + English (`en`) parity** and maintain `auditLessonViOverlayCoverage` = `0` gaps.
