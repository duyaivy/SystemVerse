# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-12-05 (End of Phase 10 — Chaos Engineering Lab & System Design Interview Mode)  
> **Active Phase:** Phase 10 Complete — **Awaiting User Approval for Phase 11+**

## 1. Current Repository State

- **Git Branch:** `main` (Phases 00–10 implemented & verified).
- **Pure DES Engine & Workers (`src/engine/`, `src/workers/`):**
  - Extended in Phase 10 (`src/engine/types.ts`, `src/engine/engine.ts`, `src/engine/chaos/chaosRunner.ts`, `src/engine/index.ts`) with 13 new `FaultAction` types, 5 `DomainEventKind` values, all **17 chaos fault modes**, deterministic `runChaosExperiment` / `replayChaosExperiment`, incident markers, recovery metrics (TTD/MTTR), and `compareChaosRuns`. Remains 100% pure TypeScript with zero UI/i18n/server/network imports.
- **Module A — Chaos Engineering Lab (`src/content/schemas/chaos.ts`, `src/lib/chaos/`, `src/content/chaos/`, `src/components/chaos/`):**
  - **12 Calibrated Bilingual Incident Scenarios** (`batch01.ts`..`batch03.ts`, `navIndex.ts`, `registry.ts`) covering all 17 chaos fault modes (`CHAOS_FAULT_CATEGORIES`), each verified against `ChaosScenarioSchema`, `validateArchitecture`, baseline pass, faulted breach, hardened recovery, and bit-identical replay.
  - Interactive `/chaos` catalog (17-fault filter + strict in-memory isolation notice) and 12 SSG `/chaos/[slug]` pages (`ChaosScenarioStudioClient` 8-step workflow, custom 17-fault injector, SVG telemetry chart with incident markers, and deterministic replay verification).
- **Module B — System Design Interview Mode (`src/content/schemas/interview.ts`, `src/lib/interview/`, `src/content/interview/`, `src/components/interview/`):**
  - **20 Calibrated Bilingual Exercises** (`fromCaseStudies.ts` [#01–#12], `lessonExercises.ts` [#13–#20], `navIndex.ts`, `registry.ts`) across `beginner`, `intermediate`, and `advanced` levels linked to existing Case Studies and Lessons.
  - Pure `timer.ts` (optional untimed/countdown, pause/resume/reset, `<= 5m` warning, non-destructive expiration), `capacity.ts` (QPS/storage/bandwidth/cache math & bounds), `rubric.ts` (8 transparent rubric categories evaluating strictly objective criteria while keeping subjective reasoning in self-review checklists with `freeTextAutoGraded: false`), and `tutorInterface.ts` (consent-gated `InterviewTutorAdapter` extension boundary + built-in offline `OfflineDeterministicGuideAdapter`).
  - Interactive `/interview` catalog and 20 SSG `/interview/[slug]` pages (`InterviewStudioClient`, `InterviewTimerBar`, `InterviewArchitectureEditor`).
- **Platform Shell & Stores:**
  - `useChaosProgressStore` (`systemverse:chaos-progress:v1`) & `useInterviewSessionStore` (`systemverse:interview-sessions:v1`) with SSR-safe `useEffect` hydration.
  - Integrated into `CollapsibleSidebar`, `Breadcrumbs`, `CommandPalette`, `DashboardClient`, `src/content/i18n/ui.ts`, and `/api/health` (`phase: "10"`).
- **Tests (`tests/`):**
  - Vitest: **225 tests across 29 files** (adds `tests/unit/chaos/chaosEngine.test.ts` [4] and `tests/unit/interview/interviewFramework.test.ts` [5]).
  - Playwright E2E: **36 tests across 7 specs** (adds `tests/e2e/chaos-and-interview.spec.ts` [3]).
- **Last Verified State (2026-12-05):**
  - `prisma validate`: **Pass**
  - `pnpm lint`: **Pass** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Pass** (0 errors)
  - `pnpm test`: **Pass** — **225/225** (29/29 test files)
  - `pnpm build`: **Pass** — **291/291** static/SSG pages + dynamic `/shared/[token]`, `/api/*`, **0** server env secret refs in `.next/static/chunks/`
  - `pnpm test:e2e` (`BypassSandbox: true` for `127.0.0.1:3000` loopback): **Pass** — **36/36** Chromium tests (0 page/hydration errors)
  - `graphify update .`: **Pass** (3308 nodes, 10496 edges, 127 communities)

## 2. Intentionally Deferred Items (Post-Phase 10)

- **Live Client Learning Player Auto-Sync & Challenge Replay Hook:** Automatic live sync from `LessonPlayerClient` / `DesLessonLabEmbed` / `CaseStudyChallengeLab` / `ChaosScenarioStudioClient` / `InterviewStudioClient` to `/api/v1/progress`, `/api/v1/quizzes`, and `/api/v1/challenges`.
- **Live PostgreSQL CI Service Container:** Running `prisma migrate deploy` + DB roundtrips directly against a live PostgreSQL service container in CI.
- **Opt-In External AI Tutor Provider Adapter:** Concrete provider implementation behind `InterviewTutorAdapter` (left unimplemented intentionally so zero AI API keys or external data transmissions exist without explicit user opt-in).

## 3. Recommended Next Phase Entry Checklist

1. Re-read `AGENTS.md`, `docs/API.md`, `docs/SECURITY.md`, and this `docs/HANDOFF.md`.
2. Confirm Phase 11+ scope with the user (e.g., Live Learning DB Auto-Sync & PostgreSQL CI integration).
3. Keep `src/engine/` and `src/workers/` completely pure and free of UI/i18n/server imports; keep `@/server/*` isolated from client bundles.
4. Maintain 100% Vietnamese (`vi`, default) + English (`en`) parity across all routes, visualizers, and educational modules.
