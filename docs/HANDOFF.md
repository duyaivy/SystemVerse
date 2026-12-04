# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-12-04 (End of Phase 06B — Full Vietnamese & Bilingual Localization)  
> **Active Phase:** Phase 06 + Bilingual `vi`/`en` Localization Complete — **Awaiting User Approval for Phase 07+**

## 1. Current Repository State

- **Git Branch:** `main` (Phases 00–06 + Full Vietnamese/English Localization complete).
- **Bilingual Core (`src/lib/`, `src/stores/`, `src/content/i18n/`):**
  - `DEFAULT_LOCALE = "vi"` (`src/lib/i18n.ts`), `useLocaleStore` / `useLocale` (`src/stores/localeStore.ts`), `LocaleProvider` + `LocaleToggle` (`src/components/layout/`), `getUiDictionary` (`src/content/i18n/ui.ts`).
  - Live switching between **Tiếng Việt (`vi`, default)** and **English (`en`)** in header toggle & `/settings`, persisted via `localStorage` (`systemverse:locale:v1`) with SSR-safe hydration.
- **Complete 96-Lab Curriculum in Both `vi` and `en` (`src/content/`):**
  - `src/content/learning/vi/`: `types.ts`, `track01.ts`..`track12.ts`, `tracksMeta.ts`, `glossary.ts`, `index.ts` — 100% coverage (`auditLessonViOverlayCoverage` = `[]`) across all **96 lessons**, **12 tracks**, and **96 glossary terms**, validated via Zod v1.
  - `src/content/learning/navIndex.ts`: 1:1 parity for both `title` (`en`) and `titleVi` (`vi`).
  - `src/content/learning/summary.ts`: `LocalizedLessonCardSummary` keeps `/learn` and `/labs` RSC payloads lightweight.
  - `src/content/fixtures/curriculumVi.ts`: Complete Vietnamese counterparts for flagship tracks, lessons, labs, challenges, chaos scenarios, and interview prompts.
- **Pure Simulation Engine & 3D Renderer (`src/engine/`, `src/workers/`, `src/scene/`):**
  - `src/engine/` and `src/workers/` remain 100% pure TypeScript with zero UI/i18n imports.
  - `src/scene/SceneViewportShell.tsx`, `src/scene/TextTopologyFallback.tsx`, `src/components/lab/*`, `src/components/learn/*`, all **11 domain visualizers**, and all **12 routes** are fully bilingual (`vi` default).
- **Tests (`tests/`):**
  - Vitest: **168 tests across 18 files** (`tests/unit/localeStore.test.ts` [5], `tests/unit/learningRegistry.test.ts` [8], `tests/unit/curriculum.test.ts` [19], `tests/unit/components.test.tsx` [10], `tests/unit/env.test.ts` [8], plus Phases 02–06 engine/worker/scene/store suites).
  - Playwright E2E: **24 tests across 3 specs** (`tests/e2e/navigation.spec.ts` [18 including bilingual `/settings` reload persistence], `tests/e2e/lab-3d-simulation.spec.ts` [1], `tests/e2e/learning-engine.spec.ts` [5]).
- **Last Verified State (2026-12-04):**
  - `pnpm lint`: **Pass** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Pass** (0 errors)
  - `pnpm test`: **Pass** — **168/168** (18/18 test files)
  - `pnpm build`: **Pass** (`240/240` static/SSG pages + `/api/health`)
  - `pnpm test:e2e`: **Pass** — **24/24** Chromium tests (0 page/hydration errors)

## 2. Intentionally Deferred Items (Post-Phase 06B)

- **12 Real-World System Case Studies:** Case study curriculum track and interactive deep-dives.
- **Database, Auth & Persistence (`src/server/`, `prisma/`):** PostgreSQL + Prisma schema, Auth.js v5 (`next-auth`), Zod-validated `/api/v1/*` endpoints to sync learner progress, quizzes, and saved playground architectures beyond `localStorage`.
- **Recharts Telemetry Panels & Motion Transitions:** Synchronized `recharts` time-series telemetry charts inside live DES workspaces and `motion/react` polish.

## 3. Recommended Next Phase Entry Checklist

1. Re-read `AGENTS.md`, `docs/SECURITY.md` / `docs/ARCHITECTURE.md`, and this `docs/HANDOFF.md`.
2. Confirm Phase 07 scope with the user (e.g., 12 Real-World System Case Studies, OR PostgreSQL/Prisma + Auth.js v5 Persistence + Recharts Telemetry).
3. Keep `src/content/learning/navIndex.ts` in strict 1:1 parity with `PUBLISHED_FUNDAMENTAL_LESSONS` & `PUBLISHED_FUNDAMENTAL_LESSONS_VI` (`tests/unit/learningRegistry.test.ts`).
4. Keep `auditLessonViOverlayCoverage` at 0 gaps whenever new lessons or tracks are added, and follow `.agents/rules/bilingual-vi-en.md` + `AGENTS.md` §2.9 & §4 so all future UI, visualizers, lessons, and case studies ship with `vi` (default) + `en` parity.
5. Keep strict ESLint import isolation across `src/engine/`, `src/workers/`, `src/scene/`, and `src/server/`.
