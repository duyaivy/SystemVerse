# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-11-29 (End of Phase 04)  
> **Active Phase:** Phase 04 Complete — **Stopped After Phase 04 Awaiting Next Phase Direction**

## 1. Current Repository State

- **Git Branch:** `main` (Phases 00–03 committed cleanly; Phase 04 auto-committed on completion).
- **Learning Engine & 32 Fundamental Labs (`src/content/`):**
  - Zod v1 Curriculum Schema (`LEARNING_SCHEMA_VERSION = 1`): `src/content/schemas/lesson.ts`
  - Central Technical Glossary (27 terms): `src/content/glossary.ts`
  - 4 Fundamental Tracks (`internet-and-networking`, `scaling-and-load-balancing`, `caching`, `database-fundamentals`) + 32 published lessons: `src/content/learning/tracks.ts`, `src/content/learning/tracks/track0{1..4}.ts`, `src/content/learning/registry.ts`, `src/content/learning/navIndex.ts`
  - 18 Live DES Presets & Challenge Evaluator: `src/content/learning/desPresets.ts`
- **Extended Deterministic Simulation Engine (`src/engine/`):**
  - Pure TS modules added: `algorithms/consistentHashing.ts` (FNV-1a + Murmur3 `fmix32`), `models/cacheStore.ts` (`DeterministicCacheStore` LRU/LFU/FIFO/TTL/Write-Through/Write-Back/Singleflight/Penetration), `models/dnsModel.ts`, `models/connectionModel.ts`, `models/databaseModel.ts`.
  - Wired into `SimulationEngine` (`src/engine/engine.ts`), `types.ts`, and `useSimulationStore` (`src/stores/simulationStore.ts`).
- **Interactive Lesson Workspace & Step Visualizers (`src/components/learn/`):**
  - `CurriculumCatalogClient.tsx`, `TrackLessonsListClient.tsx`, `LessonPlayerClient.tsx`, `DesLessonLabEmbed.tsx`, `InteractiveQuizCard.tsx`
  - Specialized Step Visualizers (`src/components/learn/visualizers/`): `StepVisualizerHost.tsx`, `ProtocolTimelineVisualizer.tsx`, `ConsistentHashRingVisualizer.tsx`, `StorageIndexVisualizer.tsx`, `TransactionConcurrencyVisualizer.tsx`.
  - Guest Local Progress (`localStorage`): `src/stores/learningProgressStore.ts`
  - Static-generated App Router routes (`/learn`, `/learn/[track]`, `/learn/[track]/[lesson]`, `/labs`, `/labs/[slug]`): `104/104` pages build cleanly.
- **Tests (`tests/`):**
  - Vitest: **100 tests across 15 files** (`learningRegistry.test.ts`, `learningModels.test.ts`, `learningProgressStore.test.ts`, plus all Phases 01–03 suites).
  - Playwright E2E: **22 tests across 3 specs** (`tests/e2e/navigation.spec.ts` [17], `tests/e2e/lab-3d-simulation.spec.ts` [1], `tests/e2e/learning-engine.spec.ts` [4]).
- **Last Verified State (2026-11-29):**
  - `eslint .`: **Pass** (0 errors, 0 warnings)
  - `tsc --noEmit`: **Pass** (0 errors)
  - `vitest run`: **Pass** — **100/100** (15/15 test files)
  - `next build`: **Pass** (`104/104` static/SSG pages + `/api/health`)
  - `npm run test:e2e`: **Pass** — **22/22** Chromium tests (0 page/hydration errors)

## 2. Intentionally Deferred Items (Post-Phase 04)

- **Database, Auth & Persistence (`src/server/`, `prisma/`):** PostgreSQL + Prisma schema, Auth.js v5 (`next-auth`), Zod-validated `/api/v1/*` endpoints to sync learner progress, quizzes, and saved playground architectures beyond `localStorage`.
- **Recharts Telemetry Panels & Motion Transitions:** Synchronized `recharts` time-series telemetry charts inside live DES workspaces and `motion/react` polish.
- **Remaining Tracks (Tracks 05–08) & 12 Real-World Case Studies:** Raft consensus, message queues, sharding, chaos/interview drills, expanding from 32 fundamental labs toward the 96-lab / 12-case-study target.
- **Full Vietnamese (`vi`) Localization:** Active dictionary scaffold in `src/lib/i18n.ts`; translations arrive in launch hardening.

## 3. Recommended Next Phase Entry Checklist

1. Re-read `AGENTS.md`, `docs/SECURITY.md` / `docs/ARCHITECTURE.md`, and this `docs/HANDOFF.md`.
2. Confirm next phase scope with the user (e.g., Phase 05: Database/Auth & Sync OR Recharts Telemetry & Remaining Distributed Tracks / Case Studies).
3. Keep `src/content/learning/navIndex.ts` in parity with `PUBLISHED_FUNDAMENTAL_LESSONS` (enforced automatically by `tests/unit/learningRegistry.test.ts`).
4. Keep strict ESLint import isolation across `src/engine/`, `src/workers/`, `src/scene/`, and `src/server/`.
