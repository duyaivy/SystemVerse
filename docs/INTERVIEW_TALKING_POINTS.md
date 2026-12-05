# SystemVerse — Interview Talking Points (`INTERVIEW_TALKING_POINTS.md`)

Grounded directly in SystemVerse's implemented code, ADRs (`ADR-001`–`ADR-011`), and Phase 11/12 audit measurements.

---

## 1. Architecture & System Boundaries

- **Q: Why a Modular Monolith in Next.js App Router instead of microservices?**
  - **Answer:** SystemVerse's domain boundaries (`engine/`, `workers/`, `scene/`, `content/`, `server/`) are enforced statically via ESLint `no-restricted-imports` (`eslint.config.mjs`) rather than network hops. That preserves single-command deploys, end-to-end TypeScript types, and zero serialization latency between Next.js Server Components and PostgreSQL services, while keeping `src/engine/` completely portable (`ADR-001`).
- **Q: How do you keep static SSG performance while supporting authenticated PostgreSQL persistence?**
  - **Answer:** Root and platform layouts never read `cookies()` or `auth()` (`ADR-009`). Only dynamic account/share routes (`/signin`, `/settings`, `/shared/[token]`, `/api/*`) touch session state, allowing **290+ curriculum, lab, case-study, chaos, and interview pages** to stay statically prerendered.

---

## 2. Deterministic Simulation Engine

- **Q: How do you guarantee identical simulation results across browsers and Node?**
  - **Answer:** `src/engine/` forbids `Math.random()` and `Date.now()` via ESLint `no-restricted-properties`. All randomness comes from a seeded Mulberry32 PRNG (`src/engine/prng.ts`), all time advances on a discrete virtual clock via a binary min-heap `EventQueue` ordered by `(timestampMs, seqId)`, and consistent-hash rings sort targets using UTF-16 code-unit ordering instead of locale-sensitive `localeCompare` (`SIM-05`).
- **Q: What real performance bugs did you diagnose and fix in the engine?**
  - **Answer:** During Phase 11 benchmarking, `LongRun-12n-200rps-120s` (stepped) took `4,074 ms`. Profiling showed three culprits: `MetricsCollector` re-sorted the full latency array on every snapshot tick (`SIM-09`), `ConsistentHashBalancer` rebuilt and locale-sorted its ring per request (`SIM-05`), and `EventQueue.cancel` retained stale seqIds for already-popped timeouts (`SIM-01`: `627+` orphans on `2,000` requests). Fixing those plus removing an unused `completedRequestIds` set cut runtime to `984 ms` (`-75.9%` / `4.1x` speedup) and reduced stale `cancelledSeqIds` to `1`.

---

## 3. 3D Rendering & Frontend Performance

- **Q: What challenges did React 19 + React Three Fiber present, and how did you solve them?**
  - **Answer:** Under React 19 mode switching (`3D` ↔ `2D` ↔ `Text`), Drei `<Html>` portals risked `removeChild` unmount races, and Drei `<Text>` fetches external WOFF fonts (`ADR-008`). We replaced `<Html>` with procedural in-memory `CanvasTexture` `<sprite>` billboards (`NodeLabel.tsx`), throttled pure telemetry redraws to `<= 4 Hz`, pooled shared geometries (`resourcePool.ts`), and decoupled camera bounds from per-tick packet snapshots (`FE-01..FE-05`).
- **Q: How did you shrink client bundle sizes without sacrificing features?**
  - **Answer:** Shared layout chrome (`Breadcrumbs`, `CommandPalette`) reads lightweight `*NavIndex` arrays rather than full curriculum/case-study schemas, and `LessonPlayerClient` / `StepVisualizerHost` dynamically import all 11 specialized visualizers via `next/dynamic` (`FE-06`), cutting `/learn/[track]/[lesson]` raw JS by `63.6%` (`1,251.0 KB -> 455.7 KB`).

---

## 4. Security, Trust Boundaries & Production Readiness

- **Q: How do you prevent learners from spoofing quiz scores, achievements, or DES challenge passes?**
  - **Answer:** `POST /api/v1/quizzes` accepts only `{ lessonId, answers }` and grades server-side; `AchievementService` computes unlocks strictly on the server; `POST /api/v1/challenges` distinguishes server-executed `des_replay` (`VERIFIED_PASS` / `VERIFIED_FAIL`) from browser-reported claims (`UNVERIFIED`, never granting verified completion on `des_topology` lessons — `SEC-09`).
- **Q: How did you prevent DES replay on the server from becoming a CPU DoS vector?**
  - **Answer:** `DesReplayOverridesSchema` caps `rps <= 1,500`, `durationMs <= 8,000`, and `rps * durationSec <= 12,000`, restricts `reportedMetrics` to `<= 64` non-prototype keys, runs `engine.runUntil(...)` without step snapshots, and rate-limits `challenges:post` to `15/min` (`SEC-02`).
- **Q: How is the application prepared for serverless deployment on Vercel + Managed PostgreSQL?**
  - **Answer:** `prisma/schema.prisma` separates pooled `DATABASE_URL` from unpooled `DIRECT_URL` (`prisma migrate deploy` and `pg_dump`), `/api/health` exposes only `{ status, service, timestamp }` with `Cache-Control: no-store`, `src/server/logger.ts` redacts sensitive keys recursively, and `src/server/rateLimit.ts` / `errorMonitoring.ts` expose clean interfaces for Redis and external APM without forcing paid infrastructure upfront.

---

## 5. Honest Engineering Trade-Offs

- **In-memory rate limiting & local-first sync for secondary modules:** Chosen to avoid paid Redis dependencies and frictionless Guest Mode at launch, with explicit documentation (`RateLimitStore` interface and `/settings` migration) for multi-instance scaling.
- **Pinned `next-auth@5.0.0-beta.30` & `zod@3.25.x`:** Kept for React 19 / Next 15 stability while tracking `23` lockfile advisories transparently in `docs/SECURITY_AUDIT.md` and `.github/workflows/security.yml` for a controlled Track B upgrade window.
