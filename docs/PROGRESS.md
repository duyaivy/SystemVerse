# SystemVerse — Project Progress Log (`PROGRESS.md`)

## Phase Summary

| Phase | Title | Status | Completed On | Verification |
| :---: | :--- | :---: | :---: | :--- |
| **00** | Project Initialization & Architecture Specification | **Complete** | 2026-11-28 | Documentation-only phase; all 15 required files created and verified |
| **01** | Next.js Foundation & Design System | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest 27/27 pass, `next build` pass (36/36 static pages), Playwright 17/17 pass |
| **02** | Deterministic Simulation Engine | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest 66/66 pass (8/8 files), `next build` pass, Playwright 17/17 pass |
| **03** | Interactive 3D Rendering Engine | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest 88/88 pass (12/12 files), `next build` pass, Playwright 18/18 pass |
| **04** | Learning Engine and 32 Fundamental Labs *(Active Phase)* | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest **100/100 pass (15/15 files)**, `next build` pass (104/104 static/SSG pages), Playwright **22/22 pass** |
| **05+** | Database/Auth, Remaining Labs, Case Studies & Recharts | Pending | — | Queued next pending user phase direction |

---

## Phase 04 — Learning Engine and 32 Fundamental Labs

- **Date:** 2026-11-29
- **Execution Mode & Model Routing Honesty:**
  - **Lead Engine & Architecture Owner (`inherit` — Gemini 4 Hydrogen):** Designed & implemented Zod v1 learning schemas (`src/content/schemas/lesson.ts`), pure DES & domain model extensions (`src/engine/`), 18 DES topology presets + objective evaluator (`src/content/learning/desPresets.ts`), track & lesson registry (`src/content/learning/registry.ts`), lightweight navigation index (`src/content/learning/navIndex.ts`), central glossary (`src/content/glossary.ts`), local guest progress store (`src/stores/learningProgressStore.ts`), specialized step-based visualizers (`src/components/learn/visualizers/`), `DesLessonLabEmbed`, `InteractiveQuizCard`, `LessonPlayerClient`, `CurriculumCatalogClient`, routing updates, and E2E tests.
  - **Track Authoring Specialists (4 Hydrogen Subagents, `Model: inherit` — Gemini 4 Hydrogen):**
    - Track 01 Author (`1d730141`): Authored Lessons #01–#08 (`src/content/learning/tracks/track01.ts`).
    - Track 02 Author (`81f5caa5`): Authored Lessons #09–#16 (`src/content/learning/tracks/track02.ts`).
    - Track 03 Author (`895ec323`): Authored Lessons #17–#24 (`src/content/learning/tracks/track03.ts`).
    - Track 04 Author (`95b89c9d`): Authored Lessons #25–#32 (`src/content/learning/tracks/track04.ts`).
  - **Technical Content & Integration Reviewer:** Initially invoked `research` (`Model: "pro"` — `35df5e98`), which stopped due to upstream quota limit (`HTTP 429 RESOURCE_EXHAUSTED`). Per `GEMINI.md` Environment Honesty Rule, fell back cleanly to `research` (`Model: "inherit"` — Gemini 4 Hydrogen, `703d7530`), which surfaced 8 concrete simulation-to-copy discrepancies—every single one was fixed at root cause and verified by new Vitest calibration assertions.

### Key Deliverables Completed

- **Zod-Validated Learning Engine (`src/content/schemas/lesson.ts`, `src/content/learning/registry.ts`, `src/content/glossary.ts`):**
  - `LEARNING_SCHEMA_VERSION = 1` validating metadata, prerequisites DAG (cycle-checked), learning objectives (`>= 3`), theory sections (`>= 2`), guided walkthrough steps, configurable experiments (`>= 2`), contextual component explanations (`>= 2`), practical challenge, quiz questions (`>= 5` with per-distractor `whyWrong` and detailed explanations), real-world use cases (`>= 2`), explicit trade-offs, documented assumptions/limitations, valid glossary references (27 central terms), and verified authentic technical references (`RFC` / specs / official docs / textbooks).
- **Pure DES & Domain Model Extensions (`src/engine/`):**
  - `src/engine/algorithms/consistentHashing.ts`: Deterministic FNV-1a + Murmur3 `fmix32` ring hashing (`ConsistentHashRing`, `ConsistentHashBalancer`).
  - `src/engine/models/cacheStore.ts`: `DeterministicCacheStore` supporting `LRU`, `LFU`, `FIFO`, virtual-clock `TTL` expiry, `cache_aside`, `read_through`, `write_through`, `write_back` dirty flushes & crash data loss accounting, `singleflight` miss coalescing, and null-sentinel `penetrationFilter`.
  - `src/engine/models/dnsModel.ts`: `simulateDnsResolution` modeling stub, recursive cache hit/miss, Root, TLD, and Authoritative hops plus UDP retry.
  - `src/engine/models/connectionModel.ts`: `decomposeNetworkDelay` + `simulateConnectionHandshake` (TCP 3-way handshake, UDP vs TCP HoL blocking, TLS 1.2 vs TLS 1.3, keep-alive pooling).
  - `src/engine/models/databaseModel.ts`: `estimateIndexLookupCost` (Seq Scan, B-Tree, Covering Index, Hash Index) and `evaluateIsolationAnomaly` (`READ UNCOMMITTED`, `READ COMMITTED`, `REPEATABLE READ`, `SERIALIZABLE`).
  - `src/engine/engine.ts`: Wired `DeterministicCacheStore` (with async origin completion so singleflight overlaps realistically + penetration probe traffic) and replica `replicaStats` (`staleReads`, `totalReads`, `replicaLagMs`).
- **Specialized Visualizers & Learning UI (`src/components/learn/`):**
  - `DesLessonLabEmbed` (live Web Worker DES + 3D/2D/Text viewport + dynamic challenge grader) for 18 queuing/scaling/caching/pooling/replica lessons.
  - `StepVisualizerHost` dispatching 4 purpose-built interactive explorers (`ProtocolTimelineVisualizer`, `ConsistentHashRingVisualizer`, `StorageIndexVisualizer`, `TransactionConcurrencyVisualizer`) across the 14 protocol/algorithm/storage/concurrency lessons.
  - `useLearningProgressStore` (`systemverse:learning-progress:v1` localStorage persistence with SSR-safe hydration).

### Per-Lesson Completion Matrix (32 / 32 Published & Verified)

| # | Track | Lesson ID & Slug | Visualization Mode | Preset / Scenario Key | Status | Verification |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- |
| **01** | Track 01 · Internet & Networking | `client-server-architecture` | DES 3D Topology | `client-server-baseline` | `published` | Zod v1 + DES Topology + 5Q + E2E/Build |
| **02** | Track 01 · Internet & Networking | `dns-resolution` | Step Visualizer (`protocol_timeline`) | `dns-resolution` | `published` | Zod v1 + `dnsModel` + 5Q + Playwright E2E |
| **03** | Track 01 · Internet & Networking | `tcp-vs-udp` | Step Visualizer (`protocol_timeline`) | `tcp-vs-udp` | `published` | Zod v1 + Step Model + 5Q + Build |
| **04** | Track 01 · Internet & Networking | `tcp-three-way-handshake` | Step Visualizer (`protocol_timeline`) | `tcp-three-way-handshake` | `published` | Zod v1 + `connectionModel` + 5Q + Build |
| **05** | Track 01 · Internet & Networking | `http-request-lifecycle` | Step Visualizer (`protocol_timeline`) | `http-request-lifecycle` | `published` | Zod v1 + `connectionModel` + 5Q + Build |
| **06** | Track 01 · Internet & Networking | `https-and-tls` | Step Visualizer (`protocol_timeline`) | `https-and-tls` | `published` | Zod v1 + `connectionModel` + 5Q + Build |
| **07** | Track 01 · Internet & Networking | `rest-apis` | Step Visualizer (`protocol_timeline`) | `rest-apis` | `published` | Zod v1 + Step Model + 5Q + Build |
| **08** | Track 01 · Internet & Networking | `websocket-sse-polling` | Step Visualizer (`protocol_timeline`) | `websocket-sse-polling` | `published` | Zod v1 + Step Model + 5Q + Build |
| **09** | Track 02 · Scaling & Load Balancing | `vertical-scaling` | DES 3D Topology | `vertical-scaling-ceiling` | `published` | Zod v1 + DES Topology + 5Q + Build |
| **10** | Track 02 · Scaling & Load Balancing | `horizontal-scaling` | DES 3D Topology | `horizontal-scaling-stateless` | `published` | Zod v1 + DES Topology + 5Q + Build |
| **11** | Track 02 · Scaling & Load Balancing | `load-balancer-fundamentals` | DES 3D Topology | `lb-health-failover` | `published` | Zod v1 + DES Topology + 5Q + Build |
| **12** | Track 02 · Scaling & Load Balancing | `round-robin` | DES 3D Topology | `lb-round-robin-skew` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **13** | Track 02 · Scaling & Load Balancing | `weighted-round-robin` | DES 3D Topology | `lb-weighted-capacity` | `published` | Zod v1 + DES Topology + 5Q + Build |
| **14** | Track 02 · Scaling & Load Balancing | `least-connections` | DES 3D Topology | `lb-least-connections-tail` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **15** | Track 02 · Scaling & Load Balancing | `consistent-hashing` | Step Visualizer (`consistent_hash_ring`) | `consistent-hashing` | `published` | Zod v1 + Ring Unit + 5Q + Playwright E2E |
| **16** | Track 02 · Scaling & Load Balancing | `auto-scaling` | DES 3D Topology | `auto-scaling-cold-start` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **17** | Track 03 · Caching | `caching-fundamentals` | DES 3D Topology | `cache-fundamentals-read` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **18** | Track 03 · Caching | `cache-aside` | DES 3D Topology | `cache-aside-pattern` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **19** | Track 03 · Caching | `read-through` | DES 3D Topology | `read-through-inline` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **20** | Track 03 · Caching | `write-through` | DES 3D Topology | `write-through-sync` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **21** | Track 03 · Caching | `write-back` | DES 3D Topology | `write-back-buffered` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **22** | Track 03 · Caching | `ttl-and-cache-invalidation` | DES 3D Topology | `cache-ttl-invalidation` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **23** | Track 03 · Caching | `lru-vs-lfu-eviction` | DES 3D Topology | `cache-lru-vs-lfu` | `published` | Zod v1 + DES CacheStore + 5Q + Build |
| **24** | Track 03 · Caching | `cache-stampede-and-penetration` | DES 3D Topology | `cache-stampede-penetration` | `published` | Zod v1 + Calibrated DES + 5Q + Playwright E2E |
| **25** | Track 04 · Database Fundamentals | `relational-vs-nosql-databases` | Step Visualizer (`storage_index`) | `relational-vs-nosql` | `published` | Zod v1 + Storage Explorer + 5Q + Build |
| **26** | Track 04 · Database Fundamentals | `database-indexing` | Step Visualizer (`storage_index`) | `database-indexing` | `published` | Zod v1 + `databaseModel` + 5Q + Build |
| **27** | Track 04 · Database Fundamentals | `btree-vs-hash-index` | Step Visualizer (`storage_index`) | `btree-vs-hash` | `published` | Zod v1 + `databaseModel` + 5Q + Playwright E2E |
| **28** | Track 04 · Database Fundamentals | `acid-transactions` | Step Visualizer (`transaction_concurrency`) | `acid-transactions` | `published` | Zod v1 + WAL Step Explorer + 5Q + Build |
| **29** | Track 04 · Database Fundamentals | `transaction-isolation-levels` | Step Visualizer (`transaction_concurrency`) | `isolation-levels` | `published` | Zod v1 + `databaseModel` + 5Q + Build |
| **30** | Track 04 · Database Fundamentals | `database-connection-pooling` | DES 3D Topology | `db-connection-pooling` | `published` | Zod v1 + DES Topology + 5Q + Build |
| **31** | Track 04 · Database Fundamentals | `optimistic-vs-pessimistic-locking` | Step Visualizer (`transaction_concurrency`) | `optimistic-vs-pessimistic` | `published` | Zod v1 + Concurrency Explorer + 5Q + Build |
| **32** | Track 04 · Database Fundamentals | `read-replicas` | DES 3D Topology | `db-read-replicas-lag` | `published` | Zod v1 + Calibrated DES Lag + 5Q + Build |

- **Verification Results (2026-11-29):**
  - `eslint .`: **Passed** (0 errors, 0 warnings)
  - `tsc --noEmit`: **Passed** (0 errors)
  - `vitest run`: **Passed** — 15 test files, **100/100 tests passed**
  - `next build`: **Passed** — Compiled cleanly (`104/104` static/SSG pages + `/api/health`)
  - `npm run test:e2e`: **Passed** (`BypassSandbox: true` for local `127.0.0.1:3000` loopback) — **22/22 Chromium E2E tests passed** (0 page errors, 0 hydration errors)

---

## Earlier Phases Summary

- **Phase 03 — Interactive 3D Rendering Engine (2026-11-29, Commit `89c61b6`):** `eslint` pass, `tsc --noEmit` pass, Vitest 88/88 pass, `next build` pass, Playwright 18/18 pass.
- **Phase 02 — Deterministic Simulation Engine (2026-11-29, Commit `f5cfdc9`):** `eslint` pass, `tsc --noEmit` pass, Vitest 66/66 pass, `next build` pass, Playwright 17/17 pass.
- **Phase 01 — Next.js Foundation & Design System (2026-11-29, Commit `0c7b59e`):** `eslint` pass, `tsc --noEmit` pass, Vitest 27/27 pass, `next build` pass, Playwright 17/17 pass.
- **Phase 00 — Project Initialization (2026-11-28, Commit `7cc2727`):** Documentation baseline (`AGENTS.md`, `GEMINI.md`, `README.md`, 12 `docs/*.md`).
