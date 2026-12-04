# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-12-05 (End of Phase 08 — Architecture Playground)  
> **Active Phase:** Phase 08 Complete — **Awaiting User Approval for Phase 09+**

## 1. Current Repository State

- **Git Branch:** `main` (Phases 00–08 implemented & verified; uncommitted Phase 07/08 changes awaiting review/commit).
- **Pure DES Engine Extensions (`src/engine/`):**
  - `src/engine/types.ts` & `src/engine/engine.ts`: Added `routing_loop_detected` failure reason + hop-count cycle guard (`>= 32` hops), optional `strategy` routing on `app_server` and `message_queue`, and FIFO-bounded `recentTraces` (`RequestTraceSnapshot[]` with per-hop `queueWaitMs` & `serviceMs`). Engine & Web Workers remain 100% pure TypeScript.
- **Playground Domain Core (`src/lib/playground/`):**
  - `catalog.ts`: Canonical registry of 19 concrete component types (`client`, `dns`, `cdn`, `reverse_proxy`, `load_balancer`, `api_gateway`, `app_server`, `microservice`, `sql_database`, `nosql_database`, `database_replica`, `cache`, `message_broker`, `worker`, `object_storage`, `search_service`, `rate_limiter`, `circuit_breaker`, `external_service`) + `region`/`cluster` groups, with validated config sections and honest modeling assumptions.
  - `commands.ts`: Command-based editing engine (`MAX_HISTORY_DEPTH = 100`, `GRID_SNAP_STEP = 5`, deterministic `AUTO_LAYOUT`, duplicate preserving internal edges, group management, undo/redo).
  - `serialization.ts`: Untrusted JSON import/export (`256 KB` cap, prototype-pollution protection, `v0 -> v1 -> v2` schema migrations, `MAX_ARCHITECTURE_NODES = 64`, `MAX_ARCHITECTURE_CONNECTIONS = 160`, `MAX_TOTAL_SIM_RPS = 10_000`).
  - `validator.ts`: Separates blocking simulation errors from educational architecture suggestions (SPOF, unreachable nodes, direct Client-to-DB, unprotected external services, etc.).
  - `compiler.ts`: Compiles all 19 concrete components + edge QoS + faults into `SimulationEngine`, provides deterministic `runDeterministicBenchmark` for Baseline vs Modified comparison, and `analyzeBottlenecksAndPropagation`.
  - `templates.ts`: 6 curated bilingual starter & reference architectures.
- **Backend & Schema v2 (`src/lib/backendContracts.ts`, `src/server/`, `src/app/api/`):**
  - `ArchitectureDocumentSchema` upgraded to `schemaVersion: 2` while retaining full `v1` and legacy node-kind alias compatibility.
  - Optimistic concurrency (`expectedVersion` -> `409 ConflictError`) in `PATCH /api/v1/architectures/[id]`, `PrismaArchitectureRepository`, and `InMemoryArchitectureRepository`.
  - Authenticated fork/duplication endpoint `POST /api/v1/shared/[token]/duplicate` enforcing `allowFork` (`403`) and share availability (`404`).
  - `/api/health` updated to `phase: "08"`.
- **Bilingual 3D/2D Playground UI (`src/components/playground/`, `src/stores/playgroundStore.ts`):**
  - `/playground` (`ArchitecturePlaygroundClient.tsx`): Full interactive workspace with Component Palette, 3D (`Playground3DCanvas`) / 2D (`Playground2DCanvas`) / Text modes, Node & Connection Inspectors, Validation Panel, Live Metrics & Sparklines, Request Trace Waterfall, Baseline Compare, Event Log, JSON Import/Export, PNG Export (3D & 2D), Guest Draft Persistence (`localStorage` hydrated in `useEffect`), Cloud Save/Autosave with 409 conflict resolution, Version History/Restore, and Share Links.
  - `/shared/[token]` (`SharedArchitectureViewClient.tsx`): Interactive read-only 2D preview, validation summary, JSON export, and **Duplicate to Playground** (cloud copy when signed in, local guest draft copy when unauthenticated).
- **Tests (`tests/`):**
  - Vitest: **211 tests across 26 files** (adds `commands.test.ts` [4], `serialization.test.ts` [4], `validatorAndCompiler.test.ts` [4], `playground-persistence-auth.test.ts` [2]).
  - Playwright E2E: **30 tests across 5 specs** (adds `tests/e2e/playground-editor.spec.ts`).
- **Last Verified State (2026-12-05):**
  - `prisma validate`: **Pass** (with placeholder `DATABASE_URL`)
  - `pnpm lint`: **Pass** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Pass** (0 errors)
  - `pnpm test`: **Pass** — **211/211** (26/26 test files)
  - `pnpm build`: **Pass** — **246/246** static/SSG pages (`/playground` remains static) + dynamic `/shared/[token]`, `/api/*`, **0** server env refs in `.next/static/chunks/`
  - `pnpm test:e2e` (`BypassSandbox: true` for `127.0.0.1:3000` loopback): **Pass** — **30/30** Chromium tests (0 page/hydration errors)

## 2. Intentionally Deferred Items (Post-Phase 08)

- **12 Real-World System Case Studies:** Case study curriculum track and interactive deep-dives.
- **Live Client Learning Player Auto-Sync & Challenge Replay Hook:** Automatic live sync from `LessonPlayerClient` / `DesLessonLabEmbed` to `/api/v1/progress`, `/api/v1/quizzes`, and `/api/v1/challenges`.
- **Live PostgreSQL CI Service Container:** Running `prisma migrate deploy` + DB roundtrips directly against a live PostgreSQL service container in CI.

## 3. Recommended Next Phase Entry Checklist

1. Re-read `AGENTS.md`, `docs/API.md`, `docs/SECURITY.md`, and this `docs/HANDOFF.md`.
2. Confirm Phase 09 scope with the user (e.g., 12 Real-World System Case Studies or Live Learning DB Auto-Sync).
3. Keep `src/engine/` and `src/workers/` completely pure and free of UI/i18n/server imports; keep `@/server/*` isolated from client bundles.
4. Maintain 100% Vietnamese (`vi`, default) + English (`en`) parity and `auditLessonViOverlayCoverage` = `0` gaps.
