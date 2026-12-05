# SystemVerse — Technical Architecture Walkthrough (`ARCHITECTURE_WALKTHROUGH.md`)

This document provides an engineering walkthrough of how SystemVerse's five decoupled layers collaborate across simulation, 3D rendering, curriculum delivery, backend persistence, and production hardening.

---

## 1. Enforced Domain Boundaries (`eslint.config.mjs`)

SystemVerse enforces architectural boundaries mechanically via ESLint (`eslint.config.mjs`):

- `src/engine/**/*.ts`: Cannot import `react`, `react-*`, `next`, `next/*`, `three`, `@react-three/*`, or `@/server/*`. Forbids `Math.random()` and `Date.now()`.
- `src/workers/**/*.ts`: Cannot import `react`, `next`, `three`, `@react-three/*`, or `@/server/*`.
- `src/components/**`, `src/scene/**`, `src/stores/**`: Cannot import `@/server/*`.

This guarantees the simulation engine runs identically in Node (Vitest unit tests and server DES replay) and in browser Web Workers.

---

## 2. Deterministic Discrete-Event Simulation (`src/engine/`)

### 2.1 Virtual Time, Event Queue & PRNG

- **`SimClock` & `EventQueue` (`src/engine/eventQueue.ts`):** Events carry `(timestampMs, seqId)` and are stored in a binary min-heap. `activeSeqIds` tracks queued IDs so cancelling an already-popped timeout never leaves orphan entries in `cancelledSeqIds` (`SIM-01` fix).
- **`SeededPRNG` (`src/engine/prng.ts`):** Uses Mulberry32 seeded deterministically from `topology.seed`.
- **`SimulationEngine` (`src/engine/engine.ts`):** Processes requests through concrete node behaviors (DNS TTLs, CDN origin shields, Load Balancer algorithms including cached `ConsistentHashRing` in `src/engine/algorithms/consistentHashing.ts`, Rate Limiters, Circuit Breakers, Singleflight cache misses with `abortOriginFetch` cleanup, Queues/Workers, Replication Lag, and 32-hop routing loop protection).
- **`MetricsCollector` (`src/engine/metrics.ts`):** Tracks conservation counters (`arrived = completed + failed + rejected + inFlight`) and uses `latenciesDirty` caching + sliding window percentile buckets (`getWindowLatencyPercentiles`) for Chaos recovery detection (`SIM-08`, `SIM-09`).

### 2.2 Chaos Runner & Case Study / Playground Compilers

- **`src/engine/chaos/chaosRunner.ts`:** Executes matched Baseline, Faulted, and Hardened runs across all **17 `CHAOS_FAULT_CATEGORIES`**, computing `timeToDetectBreachMs`, `timeToRecoverMs`, `degradedWindowDurationMs`, and `availabilityDuringIncidentPct`.
- **`src/lib/playground/compiler.ts`:** Maps all 19 concrete component node types and edge QoS fields onto `SimulationConfig`, enforcing `[1, 10_000]` RPS bounds and producing `runDeterministicBenchmark` Baseline vs. Modified comparisons.

---

## 3. Off-Thread Worker & 3D Rendering Pipeline (`src/workers/`, `src/scene/`)

1. **Web Worker Bridge (`src/workers/simulationWorkerCore.ts`):** Receives typed `INIT`, `PLAY`, `PAUSE`, `STEP`, `SEEK`, `SET_SPEED`, `INJECT_FAULT`, and `RESET` commands. Runs `runScheduledBatch` inside a `try/catch` guard (so errors pause cleanly and emit `ERROR`) with `effectiveMaxAdvance` scaling cleanly for `4x`/`8x` playback.
2. **Zustand Playback Store (`src/stores/`):** Holds latest immutable `SimulationSnapshot` and `packetFrame` slices; `/playground` reuses the live worker bridge via `bridge.init(compiled.config)` instead of respawning workers on every topology edit.
3. **Three.js / R3F Scene (`src/scene/`):**
   - Loaded strictly via `next/dynamic(..., { ssr: false })` inside client viewports.
   - `NodeLabel.tsx` maintains one persistent `<canvas>` + `CanvasTexture` per node (`<= 4 Hz` telemetry redraw throttling + `.dispose()` cleanup on unmount) instead of React portals (`ADR-008`).
   - `resourcePool.ts` shares geometries (`edgeConeGeo`, `unitPlaneGeo`) across edges and region boundaries.
   - `DataPacket.tsx` gates `useFrame` matrix uploads behind `dirtyRef` and `reducedMotion` guards, while `SceneViewportShell` exposes `low` / `balanced` / `high` quality presets alongside accessible 2D and Text Topology views.

---

## 4. Data-Driven Curriculum & Bilingual Architecture (`src/content/`, `src/lib/`)

- **Lightweight Nav Indexes vs. Heavy Payloads:** Shared shell components (`Breadcrumbs.tsx`, `CommandPalette.tsx`) import tiny metadata arrays (`FUNDAMENTAL_LESSON_NAV_INDEX`, `CASE_STUDY_NAV_INDEX`, `CHAOS_SCENARIO_NAV_INDEX`, `INTERVIEW_EXERCISE_NAV_INDEX`) rather than full lesson/quiz/topology bundles.
- **Dynamic Visualizer Splitting (`FE-06`):** `LessonPlayerClient` and `StepVisualizerHost` lazy-load all 11 specialized visualizers and `DesLessonLabEmbed` via `next/dynamic`, cutting `/learn/[track]/[lesson]` JS by `63.6%`.
- **Unbiased Deterministic Shuffling (`src/lib/shuffleOptions.ts`):** Uses FNV-1a + Mulberry32 keyed by item ID so MCQ option order is balanced (`15%–45%` index-0 distribution) while matching identically between SSR and browser hydration.
- **Vietnamese-Default SSR Hygiene:** `useLocale()` defaults to `"vi"` during SSR and initial client render; `LocaleProvider` hydrates `systemverse:locale:v1` from `localStorage` inside `useEffect` and syncs `<html lang>`.

---

## 5. Backend Persistence, Security & Production Hardening (`src/server/`, `src/app/api/`)

- **Static-Friendly Auth Boundary:** Root and platform layouts never call `auth()` or `cookies()`, preserving static SSG generation for 290+ educational pages. Only `/signin`, `/settings`, `/shared/[token]`, and `/api/*` inspect session state.
- **Pooled + Direct PostgreSQL (`prisma/schema.prisma`):** `DATABASE_URL` handles pooled runtime traffic across 13 models; `DIRECT_URL` handles `prisma migrate deploy` and logical backups.
- **Request Hardening (`src/server/http.ts`, `src/server/errors.ts`, `src/server/rateLimit.ts`):**
  - `assertSameOriginRequest` validates `Origin`/`Host` and `Sec-Fetch-Site` on all 11 mutating `/api/v1/*` handlers.
  - `readRequestTextWithinLimit` aborts oversized streams early without buffering unbounded payloads.
  - `RateLimitStore` interface wraps `InMemoryRateLimitStore` with a clean Redis swap seam (`setRateLimitStore`).
  - `logger.ts` and `errorMonitoring.ts` emit redacted structured JSON logs and provide `registerErrorMonitoringReporter` for external APM integration.
  - `/api/health` returns strictly `{ status: "ok", service: "systemverse", timestamp }` with `Cache-Control: no-store`.
