# SystemVerse — Portfolio Engineering Case Study (`PORTFOLIO_CASE_STUDY.md`)

> **Project:** SystemVerse (`v1.0.0`) — *Learn Systems. Build Systems. Break Systems.*  
> **Domain:** Full-Stack Interactive 3D Educational Platform for Backend Engineering, System Design & Distributed Systems  
> **Scope Note:** All counts, architectural invariants, and benchmark numbers below are drawn directly from the repository and Phase 11/12 verification runs. No user counts, production traffic, or synthetic external telemetry are fabricated.

---

## 1. Problem Statement

Learning backend architecture and distributed systems is traditionally fragmented across static blog diagrams, passive videos, and disconnected toy scripts:

1. **Static diagrams hide dynamics:** A diagram of a load balancer, cache, and database cannot show queue saturation, GC pause tail amplification (`p95/p99`), cache stampedes, or Raft split-brain behavior over time.
2. **Frame-coupled animations lie:** Naive UI animations tied to `requestAnimationFrame` drift across CPU speeds and cannot deterministically reproduce an exact failure cascade.
3. **Backend trust & privacy risks:** Educational platforms that grade quizzes or verify architecture challenges on the client can be trivially spoofed, while platforms requiring mandatory accounts create friction for learners.

**Goal:** Build a production-grade, bilingual (`vi` default + `en` parity) interactive 3D platform where learners inspect live deterministic simulations, build and break custom topologies, practice real-world case studies and interview prompts, and optionally sync verified progress to PostgreSQL.

---

## 2. Architecture & Engineering Decisions

### 2.1 Five Strictly Decoupled Domains (`ADR-001`..`ADR-011`)

Enforced via ESLint `no-restricted-imports` and `no-restricted-properties` rules in [`eslint.config.mjs`](../eslint.config.mjs):

1. **Pure Simulation Engine (`src/engine/`):** Zero React, Three.js, DOM, or Next.js imports; forbids `Math.random()` and `Date.now()`. Uses a binary min-heap `EventQueue`, seeded Mulberry32 PRNG, and virtual clock (`SimClock`).
2. **Web Worker Runtime (`src/workers/`):** Runs DES ticks off the main thread via a typed `postMessage` protocol (`simulationWorkerCore.ts`) so UI interactions and 3D rendering remain responsive under high packet load.
3. **Read-Only 3D Renderer (`src/scene/`):** Three.js / React Three Fiber v9 / Drei v10 consumes immutable snapshots. Never decides routing, drops packets, or mutates simulation state. Uses procedural `CanvasTexture` sprites instead of DOM `<Html>` portals (`ADR-008`) to eliminate React 19 portal unmount races and external font requests.
4. **Data-Driven Content (`src/content/`):** Zod-validated schemas defining **96 labs (12 tracks)**, **34 DES presets**, **12 case studies**, **12 chaos scenarios**, **20 interview exercises**, and **96 glossary terms** with 100% Vietnamese (`vi`) + English (`en`) parity.
5. **Server & Persistence (`src/server/`, `src/app/api/`):** Modular monolith backed by PostgreSQL + Prisma ORM (13 relational models, pooled `DATABASE_URL` + `DIRECT_URL`) and Auth.js v5 (GitHub/Google OAuth + Guest Mode).

### 2.2 Trust & Security Boundaries

- **Server-Side Grading & Replay:** Quizzes are graded exclusively on the server against `PUBLISHED_FUNDAMENTAL_LESSONS`. DES challenge claims sent with `mode: "des_replay"` are re-executed deterministically on the server (bounded at `<= 1,500 RPS` and `<= 8,000 ms` virtual duration to prevent replay DoS), whereas browser-claimed challenges are explicitly stored as `UNVERIFIED`.
- **Defense-in-Depth:** Same-origin CSRF checks (`assertSameOriginRequest`) on all 11 mutating `/api/v1/*` routes, streaming byte-capped JSON parsing (`readRequestTextWithinLimit`), recursive prototype-pollution guards (`depth <= 16` + `Object.getOwnPropertyNames`), per-user resource quotas (`50` architectures, `20` shares, `100` versions), baseline CSP & security headers, and minimal non-sensitive `/api/health`.

---

## 3. Delivered Scope (Phases 00–12)

| Capability | Delivered Artifacts | Verification |
| :--- | :--- | :--- |
| **Curriculum** | **96 published labs** across **12 tracks** + **96 glossary terms** (`vi` default + `en`) | `learningRegistry.test.ts` + `curriculum.test.ts` (`0` VI overlay gaps) |
| **DES Engine & Chaos** | Pure TS DES engine, **34 DES presets**, **12 Chaos scenarios** covering **17 fault modes** | `determinism.test.ts`, `chaosEngine.test.ts`, `engineReliabilityRegression.test.ts` |
| **3D/2D/Text Playground** | **19 component types + 2 region/cluster groups**, undo/redo, validator, traces, compare, `/shared/[token]` | `commands.test.ts`, `serialization.test.ts`, `validatorAndCompiler.test.ts`, `playground-editor.spec.ts` |
| **Case Studies & Interview** | **12 Case Studies** (multi-solution challenges + comparison mode) + **20 Interview Exercises** (8-category rubric) | `caseStudyFramework.test.ts`, `interviewFramework.test.ts` (**20/20** model solutions score **100/100**) |
| **Full-Stack Persistence** | 13 Prisma models, Auth.js v5, `/api/v1/*` CRUD, guest migration, self-service account deletion | `backend-auth-idor.test.ts`, `backend-services-crud.test.ts`, `backend-validation.test.ts` |
| **Production Readiness** | Vercel + pooled/direct Postgres config, JSON logging with secret redaction, error monitoring hooks, `/privacy`, SEO/OG/sitemap/robots, CI + security workflows | `productionReadiness.test.ts`, `production-readiness.spec.ts`, `npm run build` (`295/295`) |

---

## 4. Measurable Engineering Results

Measured locally on **Apple M3 Pro (`11` cores, `36 GB` RAM, `macOS 26.5.1`, `Node v24.18.0`)** in Phase 11 & Phase 12 audits:

- **Simulation Engine Speedup:**
  - `LongRun-12n-200rps-120s` (stepped): **`4,074.22 ms -> 983.62 ms`** (**`-75.9%` / `4.1x` speedup**) after adding `latenciesDirty` histogram caching, caching consistent-hash rings, eliminating unbounded `completedRequestIds` growth, and fixing `EventQueue` active-sequence tracking (`SIM-01..SIM-09`).
  - `Challenge-MaxAllowed-5000rps-15s-100msStep` (stepped): **`1,029.71 ms -> 312.37 ms`** (**`-69.7%` / `3.3x` speedup**).
  - High-timeout leak test (`2,125` requests / `1,881` timeouts): stale `cancelledSeqIds` reduced from `627+` unbounded entries to **`1`**.
- **Client Bundle Reduction:**
  - Dynamic code-splitting (`next/dynamic`) across 11 visualizers and lightweight DTO projections reduced `/learn/[track]/[lesson]` raw JS from **`1,251.0 KB` to `455.7 KB`** (**`-63.6%` / `-795.3 KB`**) and `/labs/[slug]` from **`1,322.2 KB` to `695.3 KB`** (**`-47.4%` / `-626.9 KB`**).
- **Rendering & E2E Telemetry:**
  - Phase 12 Playwright suite: **`41/41` Chromium E2E tests passed** (`0` page, hydration, or CSP errors), sampling `/playground` at **`58.4 avg FPS`** (`16.7 ms` p50) and `/labs/load-balancer-tail-latency` at **`58.4 avg FPS`** (`16.7 ms` p50).
- **Automated Quality Gates:**
  - **248/248 Vitest tests** (`220` unit across 28 files + `28` integration across 5 files)
  - **295/295 Next.js build routes** with **`0` leaked server secrets** across client chunks.

---

## 5. Key Trade-Offs & Lessons Learned

1. **Deterministic Simplicity Over Black-Box Realism:** Keeping the simulation engine pure TypeScript without external physics or real sockets made bit-identical replay and server verification trivial, while requiring explicit `assumptionsAndLimitations` disclosures so learners never mistake modeled simulations for kernel telemetry.
2. **Audit-Driven Hardening Pays Off:** Running structured performance, security, and content quality audits (Phase 11) caught subtle real defects—such as `EventQueue` stale cancellation leaks, 95% quiz answer-key bias at index `0` (fixed via FNV-1a + Mulberry32 deterministic shuffling), and DES replay CPU DoS budgets—before release.
3. **SSR-Safe Localization Discipline:** Enforcing `"vi"` initial render without reading `localStorage` during render prevented React 19 hydration mismatches across all 295 routes while supporting instant live switching to English.

---

## 6. Disclosed Limitations & Next Steps

- Default rate limiting uses a bounded in-memory sliding window (`setRateLimitStore` provides the Redis seam for multi-replica deployments).
- `next-auth@5.0.0-beta.30`, `zod@3.25.x`, and `vitest@3.x` upgrades (`23` lockfile advisories) are deferred to a dedicated Track B dependency upgrade window.
- `/learn`, `/chaos`, and `/interview` persist progress locally first with explicit guest migration in `/settings` rather than auto-syncing every step live.
- `InfraNodeMesh` renders per-node groups (capped cleanly at `64` nodes); `InstancedMesh` batching for `100+` node graphs is queued for Track B.
