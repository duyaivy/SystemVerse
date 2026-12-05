# SystemVerse — Project Progress Log (`PROGRESS.md`)

## Phase Summary

| Phase | Title | Status | Completed On | Verification |
| :---: | :--- | :---: | :---: | :--- |
| **00** | Project Initialization & Architecture Specification | **Complete** | 2026-11-28 | Documentation-only phase; all 15 required files created and verified |
| **01** | Next.js Foundation & Design System | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest 27/27 pass, `next build` pass (36/36 static pages), Playwright 17/17 pass |
| **02** | Deterministic Simulation Engine | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest 66/66 pass (8/8 files), `next build` pass, Playwright 17/17 pass |
| **03** | Interactive 3D Rendering Engine | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest 88/88 pass (12/12 files), `next build` pass, Playwright 18/18 pass |
| **04** | Learning Engine and 32 Fundamental Labs | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest **100/100 pass (15/15 files)**, `next build` pass (104/104 static/SSG pages), Playwright **22/22 pass** |
| **05** | 32 Distributed Systems Labs | **Complete** | 2026-11-29 | `lint` pass, `typecheck` pass, Vitest **121/121 pass (16/16 files)**, `next build` pass (172/172 static/SSG pages), Playwright **23/23 pass** |
| **06** | 32 Advanced Architecture Labs | **Complete** | 2026-11-30 | `lint` pass, `typecheck` pass, Vitest **152/152 pass (17/17 files)**, `next build` pass (**240/240** static/SSG pages), Playwright **23/23 pass** |
| **06B** | Full Vietnamese (`vi` Default) + Bilingual (`en` Switchable) Localization | **Complete** | 2026-12-04 | `lint` pass, `typecheck` pass, Vitest **168/168 pass (18/18 files)**, `next build` pass (**240/240** static/SSG pages), Playwright **24/24 pass** |
| **07** | Full-Stack Backend and Persistence (PostgreSQL, Prisma, Auth.js v5) | **Complete** | 2026-12-04 | `prisma validate` pass, `lint` pass, `typecheck` pass, Vitest **197/197 pass (22/22 files)**, `next build` pass (**246/246** static/SSG pages + API/dynamic), Playwright **29/29 pass** |
| **08** | Interactive Architecture Playground (3D/2D Sandbox, Validation, Traces & Sharing) | **Complete** | 2026-12-05 | `prisma validate` pass, `lint` pass, `typecheck` pass, Vitest **211/211 pass (26/26 files)**, `next build` pass (**246/246** static/SSG pages + API/dynamic), Playwright **30/30 pass** |
| **09** | 12 Real-World System Design Case Studies (Comparison Mode & Multi-Solution Challenges) | **Complete** | 2026-12-05 | `prisma validate` pass, `lint` pass, `typecheck` pass, Vitest **216/216 pass (27/27 files)**, `next build` pass (**259/259** static/SSG pages + API/dynamic), Playwright **33/33 pass** |
| **10** | Chaos Engineering Lab (17 Fault Modes, 12 Scenarios) & System Design Interview Mode (20 Exercises, Transparent Rubric) | **Complete** | 2026-12-05 | `prisma validate` pass, `lint` pass, `typecheck` pass, Vitest **225/225 pass (29/29 files)**, `next build` pass (**291/291** static/SSG pages + API/dynamic), Playwright **36/36 pass** |
| **11** | Performance, Security & Quality Audit (Track A Targeted Hardening) | **Complete** | 2026-12-05 | `prisma validate` pass, `lint` pass, `typecheck` pass, Vitest **242/242 pass (32/32 files)**, `next build` pass (**291/291** SSG + API/dynamic; -63.6% lesson bundle), Playwright **38/38 pass** (CSP + Chromium rAF telemetry) |
| **12** | Production Readiness & `v1.0.0` Public Release Preparation | **Complete** | 2026-12-05 | `db:validate` + `db:generate` pass, `lint` pass, `typecheck` pass, Vitest **248/248 pass (33/33 files)**, `next build` pass (**295/295** SSG + API/dynamic; `0` client secret leaks), Playwright **41/41 pass** (SEO, `/privacy`, headers, `58.4` avg FPS) |
| **12+** | Track B Roadmap: InstancedMesh 3D Nodes, Live Learning DB Auto-Sync, Auth.js GA / Zod v4 Upgrades & Redis Rate Limiting | Pending | — | Queued next pending user approval |

---

## Phase 12 — Production Readiness & `v1.0.0` Public Release

- **Date:** 2026-12-05
- **Execution Mode & Model Routing Honesty:**
  - Executed via Two-Phase Planning/Execution session (`Gemini 4 Neon` planning & review; fast execution turn carrying out approved plan; zero subagents invoked).
- **Key Deliverables Completed:**
  - **Deployment & Connection Pooling:** Added [`vercel.json`](../vercel.json), bumped [`package.json`](../package.json) to `1.0.0` with `test:unit`, `test:integration`, and `audit:deps` scripts, added `directUrl = env("DIRECT_URL")` in [`prisma/schema.prisma`](../prisma/schema.prisma), expanded [`.env.example`](../.env.example), and added `DIRECT_URL`, `LOG_LEVEL`, `ERROR_MONITORING_DSN`, and `getProductionReadinessChecks` in [`src/server/env.ts`](../src/server/env.ts).
  - **Observability, Security & Health Hardening:** Created [`src/server/logger.ts`](../src/server/logger.ts), [`src/server/errorMonitoring.ts`](../src/server/errorMonitoring.ts), [`src/lib/clientErrorReporting.ts`](../src/lib/clientErrorReporting.ts); wired `reportServerError` in [`src/server/errors.ts`](../src/server/errors.ts); added `RateLimitStore` interface + `setRateLimitStore` in [`src/server/rateLimit.ts`](../src/server/rateLimit.ts); hardened [`src/app/api/health/route.ts`](../src/app/api/health/route.ts) to return strictly `{ status, service, timestamp }` with `Cache-Control: no-store`; added `X-DNS-Prefetch-Control: off` and `Cross-Origin-Opener-Policy: same-origin-allow-popups` in [`next.config.ts`](../next.config.ts).
  - **Error Boundaries, Privacy, Accessibility & SEO:** Created [`src/app/global-error.tsx`](../src/app/global-error.tsx), [`src/app/(platform)/privacy/page.tsx`](../src/app/(platform)/privacy/page.tsx), [`src/components/platform/PrivacyViewClient.tsx`](../src/components/platform/PrivacyViewClient.tsx), [`src/lib/siteConfig.ts`](../src/lib/siteConfig.ts), [`src/app/opengraph-image.tsx`](../src/app/opengraph-image.tsx), [`src/app/robots.ts`](../src/app/robots.ts), [`src/app/sitemap.ts`](../src/app/sitemap.ts); added skip-to-content links in `AppShell.tsx` and `LandingPageClient.tsx`; updated `v1.0.0` branding and `robots: noindex` on `/signin`, `/settings`, `/shared/[token]`.
  - **CI/CD & Security Workflows:** Upgraded [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) and added [`.github/workflows/security.yml`](../.github/workflows/security.yml).
  - **Screenshots, Portfolio & Release Docs:** Captured 6 `1440x900` production screenshots (`docs/screenshots/*.png`), rewrote [`README.md`](../README.md), and authored `docs/DEPLOYMENT.md`, `docs/PORTFOLIO_CASE_STUDY.md`, `docs/ARCHITECTURE_WALKTHROUGH.md`, `docs/DEMO_SCRIPT.md`, `docs/INTERVIEW_TALKING_POINTS.md`, `docs/RELEASE_NOTES_v1.0.0.md`, `docs/PRODUCTION_READINESS_REPORT.md`, and `ADR-011` (`docs/DECISIONS.md`).
- **Verification Results (2026-12-05):**
  - `DATABASE_URL=... DIRECT_URL=... npm run db:validate && npm run db:generate`: **Passed**
  - `npm run lint`: **Passed** (`0` errors, `0` warnings)
  - `npm run typecheck`: **Passed** (`0` errors)
  - `npm run test:unit`: **Passed** — **28/28 files, 220/220 tests passed**
  - `npm run test:integration`: **Passed** — **5/5 files, 28/28 tests passed** (Combined Vitest: **33/33 files, 248/248 tests**)
  - `npm run build`: **Passed** — **295/295** static/SSG + API/dynamic routes, `ZERO_SECRET_LEAKS` in `.next/static/chunks/`
  - `npm run test:e2e` (`BypassSandbox: true`): **Passed** — **41/41 Chromium E2E tests passed** (`0` page/hydration/CSP errors; `/playground` `58.4 avg FPS`, `/labs/load-balancer-tail-latency` `58.4 avg FPS`, `16.7 ms` p50)

---

## Phase 11 — Performance, Security & Quality Audit (Track A)

- **Date:** 2026-12-05
- **Hardware & Browser:** Apple M3 Pro (`11` cores, `36 GB` RAM / `38,654,705,664` bytes), `macOS 26.5.1 (25F80)`, `Node v24.18.0`, `pnpm 11.24.0`, `Playwright 1.65.1` (`chromium-1255`).
- **Execution Mode & Model Routing Honesty:**
  - **Independent Read-Only Audit Subagents (`research`, `Model: flash`, mapped as Hydrogen specialists per `GEMINI.md`):**
    - `fc48138a` (`Simulation & Worker Performance Auditor`): audited `src/engine/`, `src/workers/`, Chaos/Case Study runners (`SIM-01..09`).
    - `9d6bd2a9` (`Backend Security Auditor`): audited Auth.js, API routes, Zod validation, CSRF, quotas, headers, and secrets (`SEC-01..10`, `T-SEC-01`).
    - `312ddc93` (`Frontend & 3D Performance Auditor`): audited App Router bundles, client components, accessibility, and R3F/Three.js GPU lifecycle (`FE-01..11`).
    - `8963ab06` (`Content Quality & Localization Auditor`): audited all 96 labs, 34 presets, 12 case studies, 12 chaos scenarios, 20 interview exercises, and `vi`/`en` parity (`CON-01..07`).
  - **Lead Planner, Execution & Final Verification (Two-phase Neon Planning + Execution turns):** Reproduced baseline defects empirically, gained user approval for **Track A** (targeted high-impact safe fixes), implemented and verified every fix, captured post-fix DES/bundle/Chromium benchmarks, added 17 unit regression tests + security/FPS E2E spec, and authored `docs/PERFORMANCE_REPORT.md`, `docs/SECURITY_AUDIT.md`, and `docs/QUALITY_REPORT.md`.

### Key Deliverables Completed

- **Audit & Compliance Documentation:**
  - [`docs/PERFORMANCE_REPORT.md`](./PERFORMANCE_REPORT.md) — Empirical pre/post DES benchmarks, route JS chunk drops (`-63.6%` on `/learn/[track]/[lesson]`, `-47.4%` on `/labs/[slug]`), Chromium frame-time telemetry, 3D/FE optimizations, and Track B backlog.
  - [`docs/SECURITY_AUDIT.md`](./SECURITY_AUDIT.md) — Remediation log (`SEC-01..SEC-10`, `T-SEC-01`), CSRF/CSP/validation/quota/replay-DoS hardening, `pnpm audit` analysis, and Track B upgrade queue.
  - [`docs/QUALITY_REPORT.md`](./QUALITY_REPORT.md) — Lesson #12/#17 calibration, unbiased FNV-1a+Mulberry32 MCQ shuffling (`src/lib/shuffleOptions.ts`), 20/20 interview `modelSolution` `100/100` calibration, Dashboard migration to 12 real tracks, Chaos/Case-Study/VI copy fixes, and full verification matrix.
- **Verification Results (2026-12-05):**
  - `DATABASE_URL="postgresql://..." pnpm exec prisma validate`: **Passed** (`Prisma 6.19.3`)
  - `pnpm lint`: **Passed** (`0` errors, `0` warnings)
  - `pnpm typecheck`: **Passed** (`0` errors)
  - `pnpm test`: **Passed** — **32/32 test files, 242/242 tests passed** (adds `tests/unit/audit/{engineReliabilityRegression.test.ts,securityHardeningRegression.test.ts,contentAndUiRegression.test.tsx}`)
  - `pnpm build`: **Passed** — **291/291** static/SSG pages + API/dynamic routes, `0` leaked server secret values or connection strings across `98` client chunks
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback `127.0.0.1:3000`): **Passed** — **38/38 Chromium E2E tests passed** (adds `tests/e2e/audit-security-perf.spec.ts` checking CSP/security headers + sampling `/playground` at `43.6 avg FPS` / `16.70 ms p50` and `/labs/load-balancer-tail-latency` at `42.7 avg FPS` / `16.70 ms p50` under headless software WebGL)

---

## Phase 10 — Chaos Engineering Lab & System Design Interview Mode

- **Date:** 2026-12-05
- **Execution Mode & Model Routing Honesty:**
  - Executed directly in the two-phase Planning/Execution session on Gemini 4 Neon (zero subagents invoked): pure DES fault-injection extensions, chaos experiment runner/replay, 12 bilingual guided incident scenarios, interview domain core (timer, capacity calculator, transparent 8-category rubric, offline tutor interface), 20 bilingual interview exercises, Zustand client persistence stores, Chaos & Interview UI routes (`/chaos`, 12 `/chaos/[slug]`, `/interview`, 20 `/interview/[slug]`), navigation/dashboard/health integration, Vitest unit/determinism tests, and Playwright E2E tests.

### Key Deliverables Completed

- **Module A — Pure DES Fault Injection Framework & Chaos Lab (`src/engine/`, `src/lib/chaos/`, `src/content/chaos/`, `src/components/chaos/`):**
  - Extended `src/engine/types.ts` & `src/engine/engine.ts` with 13 new `FaultAction` variants (`RANDOM_NODE_CRASH`, `NETWORK_PARTITION`, `NETWORK_PARTITION_HEAL`, `REPLICA_LAG_INJECT`, `REPLICA_LAG_CLEAR`, `CACHE_FLUSH`, `CACHE_WARM`, `RETRY_STORM`, `RETRY_POLICY_RESTORE`, `CASCADING_FAILURE`, `REGION_OUTAGE`, `REGION_RECOVER`, `PARTIAL_RECOVERY`) and 5 new `DomainEventKind` values, keeping `src/engine/` 100% pure TypeScript.
  - Created `src/engine/chaos/chaosRunner.ts` supporting all 17 chaos fault modes (`CHAOS_FAULT_CATEGORIES`), deterministic `runChaosExperiment` / `replayChaosExperiment`, steady-state evaluation, incident markers, recovery metrics (`timeToDetectBreachMs`, `timeToRecoverMs`, `degradedWindowDurationMs`, `availabilityDuringIncidentPct`), and `compareChaosRuns`.
  - Created `src/content/schemas/chaos.ts`, `src/lib/chaos/faultCatalog.ts`, `scenarioTransform.ts`, `runner.ts`, `src/content/chaos/navIndex.ts`, `batch01.ts`..`batch03.ts`, and `registry.ts` delivering **12 calibrated bilingual incident scenarios** covering all 17 fault modes.
  - Created SSR-safe `useChaosProgressStore`, `ChaosLabCatalogClient`, `ChaosTopologyViewport`, and `ChaosScenarioStudioClient` (8-step Chaos workflow, custom 17-fault injector, SVG telemetry chart with incident markers, Open in Playground handoff, and bit-identical replay verification) at `/chaos` and `/chaos/[slug]`.
- **Module B — System Design Interview Mode (`src/content/schemas/interview.ts`, `src/lib/interview/`, `src/content/interview/`, `src/components/interview/`):**
  - Created `src/lib/interview/timer.ts` (optional untimed/countdown modes, pause/resume/reset, `<= 5m` warning, non-destructive expiration), `capacity.ts` (QPS/storage/bandwidth/cache math & order-of-magnitude bounds), `rubric.ts` (8 transparent rubric categories evaluating strictly objective criteria while isolating subjective reasoning into self-review checklists with `freeTextAutoGraded: false`), and `tutorInterface.ts` (`InterviewTutorAdapter` extension interface + consent guard `InterviewTutorConsentError` + built-in zero-AI `OfflineDeterministicGuideAdapter`).
  - Authored **20 bilingual exercises** (`navIndex.ts`, `fromCaseStudies.ts` [#01–#12], `lessonExercises.ts` [#13–#20], `registry.ts`) across `beginner`, `intermediate`, and `advanced` difficulties linked to existing Case Studies and Lessons, each with `modelSolution` and `>= 2` `alternativeSolutions`.
  - Created SSR-safe `useInterviewSessionStore`, `InterviewCatalogClient`, `InterviewTimerBar`, `InterviewArchitectureEditor`, and 7-tab `InterviewStudioClient` at `/interview` and `/interview/[slug]`.
- **Verification Results (2026-12-05):**
  - `prisma validate`: **Passed**
  - `pnpm lint`: **Passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Passed** (0 errors)
  - `pnpm test`: **Passed** — **29/29 test files, 225/225 tests passed** (adds `tests/unit/chaos/chaosEngine.test.ts` [4] and `tests/unit/interview/interviewFramework.test.ts` [5])
  - `pnpm build`: **Passed** — **291/291** static/SSG pages (`/chaos` + 12 `/chaos/[slug]`, `/interview` + 20 `/interview/[slug]`, `/case-studies` + 12 `/case-studies/[slug]`, etc.), **0** server env secret refs in `.next/static/chunks/`
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback `127.0.0.1:3000`): **Passed** — **36/36 Chromium E2E tests passed** (adds `tests/e2e/chaos-and-interview.spec.ts` [3]; 0 page/hydration errors)
  - `graphify update .`: **Passed** (3308 nodes, 10496 edges, 127 communities)

---

## Phase 09 — 12 Real-World System Design Case Studies

- **Date:** 2026-12-05
- **Execution Mode & Model Routing Honesty:**
  - **Lead Planner, Framework Architect & Integration Reviewer (Gemini 4 Neon):** Designed and implemented Zod schemas (`src/content/schemas/caseStudy.ts`), pure cost/transform/simulation/comparison/challenge evaluators (`src/lib/caseStudies/costModel.ts`, `challengeTransform.ts`, `simulator.ts`), lightweight `CASE_STUDY_NAV_INDEX`, `registry.ts`, `useCaseStudyProgressStore`, all 5 bilingual Case Study UI components (`src/components/caseStudies/*`), `/case-studies` and `/case-studies/[slug]` App Router pages, navigation/dashboard/learn integration, `/api/health` phase `09`, Vitest (`tests/unit/caseStudies/caseStudyFramework.test.ts`), Playwright E2E (`tests/e2e/case-studies.spec.ts`), and documentation updates.
  - **Case Study Content Specialists (`case-study-author` subagents, `Model: flash`, 4 disjoint parallel batches):**
    - `161b79b6` (`Case Study Batch 01 Author`): `src/content/caseStudies/batch01.ts` (#1 URL Shortener, #2 Pastebin, #3 Distributed Rate Limiting Service)
    - `1648cd17` (`Case Study Batch 02 Author`): `src/content/caseStudies/batch02.ts` (#4 Notification System, #5 Real-time Chat Application, #6 E-commerce Flash Sale)
    - `ce4fdd12` (`Case Study Batch 03 Author`): `src/content/caseStudies/batch03.ts` (#7 Food Delivery Platform, #8 Ride-hailing System, #9 Social Media News Feed)
    - `36d275d2` (`Case Study Batch 04 Author`): `src/content/caseStudies/batch04.ts` (#10 Video Streaming Platform, #11 Payment Processing System, #12 Cloud File Storage)

### Key Deliverables Completed

- **Case Study Schema & Pure Domain Core (`src/content/schemas/caseStudy.ts`, `src/lib/caseStudies/`):**
  - Enforces all 19 mandatory sections with 100% bilingual (`vi` default + `en` parity) coverage and explicit educational disclaimers (never claiming to document internal architectures of any named company).
  - `costModel.ts`: Transparent modeled monthly USD unit cost estimator (`USD/month`) with explicit unit assumptions and non-live-cloud-pricing disclaimer.
  - `challengeTransform.ts` & `simulator.ts`: Pure deterministic `SimulationEngine` comparison (`runCaseStudyComparison` under identical traffic, PRNG seed, and fault schedule across all 7 dimensions) and deterministic challenge evaluation (`evaluateCaseStudyChallenge`).
  - Zero edits to `src/engine/` and `src/workers/` (remained 100% pure).
- **12 Bilingual Case Studies & Multi-Solution Calibration (`src/content/caseStudies/`):**
  - All 12 case studies (`baseline`, `scaled`, `>= 1` `alternative` variants, `starterDocument`, and `>= 2` distinct `verifiedSolutions` per challenge) validated against `CaseStudyDefinitionSchema`, `validateArchitecture`, and deterministic starter-fail / multi-solution-pass rules.
- **UI, Routes & Curriculum Integration (`src/components/caseStudies/`, `src/app/(platform)/case-studies/`):**
  - `/case-studies` catalog + 12 SSG `/case-studies/[slug]` detail pages with 5 tabs: Problem/Capacity/API/Data Model, Interactive 3D/2D Topology Explorer + Fault Drills + Open in Playground, Side-by-Side Comparison Mode, Multi-Solution Practice Challenge Lab, and Bilingual Quiz + References + Limitations.
  - Integrated into `CollapsibleSidebar`, `Breadcrumbs`, `CommandPalette`, `/learn` capstone banner, `/dashboard` KPI card, and `/api/health` (`phase: "09"`).

### 12 Case Studies Completion Matrix

| # | Slug | Category | Challenge Focus | Verified Valid Approaches | Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **01** | `url-shortener` | `web-scale` | Reduce primary DB read load & p99 latency | Redis Cache + Singleflight vs Edge CDN + Read Replica | `published` |
| **02** | `pastebin` | `web-scale` | Offload hot-paste reads & bound burst latency | LFU Redis Cache + Object Storage vs CDN Edge + Object Storage | `published` |
| **03** | `distributed-rate-limiting-service` | `web-scale` | Protect downstream origin during 3x burst | Distributed Token Bucket vs Gateway Load Shedding + Horizontal App | `published` |
| **04** | `notification-system` | `messaging-realtime` | Handle consumer lag & provider slowdown | Worker Pool + Partition Scaling vs Parallel Channels + Circuit Breaker | `published` |
| **05** | `realtime-chat-application` | `messaging-realtime` | Preserve delivery latency under burst & GW crash | Least-Conn LB + Presence Cache vs Consistent-Hash + Pub/Sub | `published` |
| **06** | `ecommerce-flash-sale` | `commerce-fintech` | Prevent duplicate checkout effects & DB collapse | Queue Load Leveling + Idempotency vs Edge Rate Limiter + Cache + Idempotency | `published` |
| **07** | `food-delivery-platform` | `geo-logistics` | Sustain dinner-peak latency & DB load | Menu Redis Cache + Read Replica vs Split Microservices + Async Dispatch | `published` |
| **08** | `ride-hailing-system` | `geo-logistics` | Recover from regional/node outage | Multi-Region Active-Active Failover vs Standby Pool + Circuit Breaker | `published` |
| **09** | `social-media-news-feed` | `web-scale` | Reduce DB load under hot-key celebrity traffic | Timeline Redis Cache + Singleflight + Broker vs Edge CDN + Read Replica | `published` |
| **10** | `video-streaming-platform` | `media-storage` | Protect origin storage during viral spike | CDN Edge + Singleflight Origin Shield vs Origin Cache + Pre-warm Queue + Mirror | `published` |
| **11** | `payment-processing-system` | `commerce-fintech` | Prevent duplicate payment side effects | Idempotency + Exp-Jitter + Circuit Breaker vs Idempotency + Async Outbox Workers | `published` |
| **12** | `cloud-file-storage` | `media-storage` | Sustain metadata latency & sync under burst | Metadata Redis Cache + Read Replica vs Async Sync Broker + Extra Workers | `published` |

- **Verification Results (2026-12-05):**
  - `prisma validate`: **Passed**
  - `pnpm lint`: **Passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Passed** (0 errors)
  - `pnpm test`: **Passed** — **27/27 test files, 216/216 tests passed** (adds `tests/unit/caseStudies/caseStudyFramework.test.ts` [5])
  - `pnpm build`: **Passed** — **259/259** static/SSG pages (`/case-studies` + 12 `/case-studies/[slug]` pages) + dynamic/API routes
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback `127.0.0.1:3000`): **Passed** — **33/33 Chromium E2E tests passed** (adds `tests/e2e/case-studies.spec.ts` [3]; 0 page/hydration errors)

---

## Phase 08 — Interactive Architecture Playground

- **Date:** 2026-12-05
- **Execution Mode & Model Routing Honesty:**
  - **Lead Planner, Engine/Contracts & Integration Reviewer (Gemini 4 Neon):** Designed and implemented pure DES engine extensions (`src/engine/types.ts`, `src/engine/engine.ts`), Schema v2 & backend contracts (`src/lib/backendContracts.ts`, `src/server/*`, `POST /api/v1/shared/[token]/duplicate`), playground domain core (`src/lib/playground/*`), scene hooks (`src/scene/*`, `Playground3DCanvas.tsx`), Zustand workspace store (`src/stores/playgroundStore.ts`), workspace assembly (`ArchitecturePlaygroundClient.tsx`, `/playground/page.tsx`, `SharedArchitectureViewClient.tsx`), unit/integration/E2E tests, and documentation.
  - **UI Panel Specialists (`playground-ui-specialist` subagents, `Model: flash`, 5 disjoint parallel workers):**
    - `a9ba5bef` (`2D Canvas Specialist`): `src/components/playground/Playground2DCanvas.tsx`
    - `9e784d99` (`Palette and Toolbar Specialist`): `src/components/playground/PlaygroundComponentPalette.tsx`, `src/components/playground/PlaygroundToolbar.tsx`
    - `0f4c48c6` (`Node and Connection Inspectors Specialist`): `src/components/playground/PlaygroundNodeInspector.tsx`, `src/components/playground/PlaygroundConnectionInspector.tsx`
    - `fcec2dce` (`Metrics Traces and Compare Specialist`): `src/components/playground/PlaygroundMetricsPanel.tsx`
    - `c66fbeae` (`Events Validation and Persistence Specialist`): `src/components/playground/PlaygroundEventLog.tsx`, `src/components/playground/PlaygroundValidationPanel.tsx`, `src/components/playground/PlaygroundPersistenceDrawer.tsx`

### Key Deliverables Completed

- **Pure Engine Extensions (`src/engine/`):**
  - Added `routing_loop_detected` failure reason + hop-count cycle safety guard (`>= 32` hops), optional `strategy` routing on `app_server` and `message_queue`, and FIFO-bounded `recentTraces` (`RequestTraceSnapshot[]` with per-hop `queueWaitMs` and `serviceMs`).
- **Playground Domain Core (`src/lib/playground/`):**
  - `catalog.ts`: 19 concrete component types (`client`, `dns`, `cdn`, `reverse_proxy`, `load_balancer`, `api_gateway`, `app_server`, `microservice`, `sql_database`, `nosql_database`, `database_replica`, `cache`, `message_broker`, `worker`, `object_storage`, `search_service`, `rate_limiter`, `circuit_breaker`, `external_service`) + `region` & `cluster` groups, each with validated config sections and honest simulation assumption notes.
  - `commands.ts`: Bounded command-based editing history (`MAX_HISTORY_DEPTH = 100`) supporting add/remove/move/update/duplicate nodes, connect/disconnect/update connections, group CRUD, grid snapping (`GRID_SNAP_STEP = 5`), layered `AUTO_LAYOUT`, and document replacement.
  - `validator.ts`: Separates blocking errors (`NO_TRAFFIC_SOURCE`, `INVALID_CONNECTION_INTO_CLIENT`, `UNSUPPORTED_COMBINATION`, `ROUTING_LOOP`, `MISSING_REQUIRED_CONFIG`, `INVALID_RESOURCE_VALUES`) from non-blocking educational suggestions (`UNREACHABLE_NODE`, `SINGLE_POINT_OF_FAILURE`, `DIRECT_CLIENT_TO_DATABASE`, `CACHE_WITHOUT_ORIGIN`, `BROKER_WITHOUT_WORKERS`, `UNPROTECTED_EXTERNAL_SERVICE`, `CAPACITY_SATURATION_RISK`, `SINGLE_REGION_DEPLOYMENT`).
  - `compiler.ts`: Compiles all 19 node kinds + edge QoS + faults into `SimulationEngine`, provides deterministic `runDeterministicBenchmark` for Baseline vs Modified comparison, and `analyzeBottlenecksAndPropagation`.
  - `serialization.ts` & `templates.ts`: Untrusted JSON parser (`256 KB` cap, prototype-pollution protection, `v0 -> v1 -> v2` schema migrations, graph & RPS resource ceilings) and 6 bilingual curated templates.
- **Interactive 3D/2D/Text Workspace & Persistence (`src/components/playground/`, `src/stores/playgroundStore.ts`):**
  - Full 3D (`Playground3DCanvas` with XZ drag-reposition, edge selection, trace path highlight, PNG capture) + 2D (`Playground2DCanvas` with pan/zoom, marquee multi-select, drag-wire port connections, SVG->PNG export) + Text views.
  - Local guest draft persistence (`localStorage` hydrated in `useEffect`), authenticated cloud save/autosave with `expectedVersion` optimistic concurrency (`409` conflict resolution banner), version history/restore, share link management, and `/shared/[token]` read-only preview + **Duplicate to Playground** (`POST /api/v1/shared/[token]/duplicate`).
- **Verification Results (2026-12-05):**
  - `prisma validate`: **Passed** (with placeholder `DATABASE_URL`)
  - `pnpm lint`: **Passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Passed** (0 errors)
  - `pnpm test`: **Passed** — **26/26 test files, 211/211 tests passed** (adds `commands.test.ts` [4], `serialization.test.ts` [4], `validatorAndCompiler.test.ts` [4], `playground-persistence-auth.test.ts` [2])
  - `pnpm build`: **Passed** — **246/246** static/SSG pages + dynamic routes (`/playground` static, `/shared/[token]`, `/api/v1/shared/[token]/duplicate`), **0** server env refs in `.next/static/chunks/`
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback `127.0.0.1:3000`): **Passed** — **30/30 Chromium E2E tests passed** (includes `tests/e2e/playground-editor.spec.ts`; 0 page/hydration errors)

---

## Phase 07 — Full-Stack Backend and Persistence

- **Date:** 2026-12-04
- **Architecture:** Modular monolith inside Next.js App Router (`prisma/`, `src/server/`, `src/app/api/`, `src/lib/backendContracts.ts`) backed by PostgreSQL + Prisma (`@prisma/client@^6.19.0`, `prisma@^6.19.0`) and Auth.js v5 (`next-auth@5.0.0-beta.30`, `@auth/prisma-adapter@^2.11.0`).

### Key Deliverables Completed

- **PostgreSQL Prisma Schema, Migration & Seed (`prisma/`, `docker-compose.yml`, `.env.example`):**
  - 13 relational models (`User`, `Account`, `Session`, `VerificationToken`, `UserPreferences`, `LessonProgress`, `QuizAttempt`, `SavedArchitecture`, `ArchitectureVersion`, `ChallengeAttempt`, `Achievement`, `UserAchievement`, `SharedArchitecture`) with enums (`UserRole`, `ArchitectureVisibility`, `VerificationStatus`, `AttemptSource`), indexes, unique constraints, and `onDelete: Cascade` policies.
  - Checked-in reproducible initial SQL migration (`prisma/migrations/20261204000000_init_phase07_backend/migration.sql`) and idempotent canonical bilingual achievement seed (`prisma/seed.ts`).
  - Optional local PostgreSQL 16 Docker Compose configuration (`docker-compose.yml`) and documented environment template (`.env.example`).
- **Authentication & Authorization (`src/server/auth.ts`, `src/server/env.ts`, `src/app/api/auth/[...nextauth]/route.ts`):**
  - GitHub & Google OAuth providers, Guest Mode offline support, and strictly non-production `AUTH_DEV_CREDENTIALS_ENABLED` local fallback enforced via Zod `.superRefine()`.
  - `getCurrentUser()`, `requireUser()`, and `getAuthStatus()` centralized authorization helpers; zero `cookies()`/`auth()` calls in root/platform layouts so static curriculum routes remain 100% prerendered.
- **Layered Repositories, Domain Services & Server Actions (`src/server/`):**
  - Validation modules (`src/server/validation/`), repositories (`src/server/repositories/`), domain services (`src/server/services/`), Server Actions (`src/server/actions/accountActions.ts`), HTTP byte-limit JSON parser (`src/server/http.ts`), error mapper (`src/server/errors.ts`), and bounded sliding-window rate limiter (`src/server/rateLimit.ts`).
  - **Trust Invariants:** Quizzes graded exclusively server-side against `PUBLISHED_FUNDAMENTAL_LESSONS`; achievements computed exclusively by `AchievementService`; DES challenges deterministically replayed via `SimulationEngine` (`des_replay`) while browser/guest challenge claims persist strictly as `UNVERIFIED`; `ArchitectureService` enforces resource ownership (`403 Forbidden`), SHA-256 checksummed immutable versions, non-destructive version restore, and sanitized public `/shared/[token]` resolution.
  - **Explicit Guest Migration (`GuestMigrationService` + `/api/v1/guest/migrate`):** Validates localStorage progress export, merges canonical steps/experiments idempotently, re-grades completed guest quizzes on the server, marks guest-claimed challenges `UNVERIFIED`, and merges preferences.
- **Bilingual UI Integration (`vi` default + `en` parity):**
  - `/signin` (`src/app/(platform)/signin/page.tsx`, `SignInClient.tsx`), `/settings` (`AccountSettingsPanel.tsx` with profile update, guest migration, achievements, sign out, and transactional account deletion), `/shared/[token]` (`SharedArchitectureViewClient.tsx`), `SavedArchitecturesPanel.tsx` in `/playground`, and compact Account link in `AppShell.tsx`.
- **Documentation (`docs/API.md`, `docs/DECISIONS.md` ADR-009, `docs/SECURITY.md`, `README.md`):**
  - Documented all API endpoints, Server Actions, security boundaries, local OAuth/Docker instructions, and Prisma migration workflow.
- **Verification Results (2026-12-04):**
  - `prisma validate` & `prisma generate`: **Passed**
  - `pnpm lint`: **Passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Passed** (0 errors)
  - `pnpm test`: **Passed** — **22/22 test files, 197/197 tests passed** (adds `prisma-schema.test.ts` [15], `backend-validation.test.ts` [4], `backend-auth-idor.test.ts` [3], `backend-services-crud.test.ts` [4], and expanded `env.test.ts` [11])
  - `pnpm build`: **Passed** — **246/246** static/SSG pages + dynamic routes (`/signin`, `/settings`, `/shared/[token]`, `/api/*`), **0** server secret refs in `.next/static/chunks/`
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback `127.0.0.1:3000`): **Passed** — **29/29 Chromium E2E tests passed** (includes `tests/e2e/backend-auth.spec.ts` [5])

---

## Phase 06B — Full Vietnamese (`vi` Default) & Bilingual (`en`) Localization

- **Date:** 2026-12-04
- **Execution Mode & Model Routing Honesty:**
  - **Lead Planner & Integrator (`Gemini 4 Neon`):** Designed bilingual architecture (`src/lib/i18n.ts`, `src/stores/localeStore.ts`, `LocaleProvider`, `LocaleToggle`, `src/content/i18n/ui.ts`, `src/content/learning/vi/types.ts`, `src/content/learning/summary.ts`), integrated `tracks.ts`, `glossary.ts`, `registry.ts`, `navIndex.ts`, verified build/E2E/unit gates, and updated docs.
  - **Curriculum & Glossary Translation (`vi-translator` subagents, `Model: flash`, 14 disjoint parallel workers across Batches 2A/2B/2C):** Translated 100% of all 96 lessons (`src/content/learning/vi/track01.ts`..`track12.ts`), 12 track descriptions (`tracksMeta.ts`), 96 glossary entries (`glossary.ts`), and curriculum fixtures (`src/content/fixtures/curriculumVi.ts`).
  - **UI, Pages, Lab/3D Scene & 11 Visualizers (`bilingual-ui-specialist` subagents, `Model: flash`, 8 disjoint parallel workers across Batches 3A/3B):** Localized all 12 App Router routes, landing page, layout chrome, command palette, search/filters, lab workspace, 3D viewport/text fallback UI, lesson player, quiz, DES embed, and all 11 domain visualizers with SSR-safe `vi` default and live `en` switching.
  - **Testing (`testing-specialist` subagents, `Model: flash`, 2 disjoint parallel workers):** Updated and expanded Vitest (`tests/unit/`) and Playwright E2E (`tests/e2e/`) suites for bilingual `vi`/`en` verification and 100% Vietnamese overlay coverage auditing.

### Key Deliverables Completed

- **Bilingual Core (`vi` default, `en` switchable):**
  - `src/lib/i18n.ts`: `DEFAULT_LOCALE = "vi"`, both `"vi"` and `"en"` active in `SUPPORTED_LOCALES`, plus `tBi(locale, vi, en)`.
  - `src/stores/localeStore.ts`, `src/components/layout/LocaleProvider.tsx`, `src/components/layout/LocaleToggle.tsx`: SSR-safe Zustand persistence (`systemverse:locale:v1`) synchronizing `document.documentElement.lang` with zero hydration mismatches.
  - `src/app/layout.tsx`, `src/server/env.ts`, `.env.example`, `src/content/i18n/ui.ts`: Root `<html lang="vi">`, Vietnamese metadata, and typed UI dictionary.
- **100% Curriculum & Fixture Localization (`src/content/`):**
  - `src/content/learning/vi/types.ts` + `track01.ts`..`track12.ts` + `tracksMeta.ts` + `glossary.ts` + `index.ts`: Verified **96/96 lessons**, **12/12 tracks**, and **96/96 glossary terms** pass `LessonDefinitionSchema` / `CurriculumTrackSchema` / `GlossaryTermSchema` and `auditLessonViOverlayCoverage` with **0 coverage gaps**.
  - `src/content/fixtures/curriculumVi.ts`: 1:1 Vietnamese counterparts for flagship tracks, lessons, labs, challenges, chaos scenarios, and interview prompts.
  - `src/content/learning/navIndex.ts` & `src/content/learning/summary.ts`: Lightweight `titleVi` and `LocalizedLessonCardSummary` keeping `/learn` and `/labs` RSC bundles compact.
- **Full UI, App Routes, 3D Viewport & 11 Visualizers:**
  - All 12 routes, error/not-found boundaries, `AppShell`, `CommandPalette` (searches both Vietnamese and English titles), `SettingsControlsClient` (live `Tiếng Việt` ↔ `English` buttons), `LabWorkspaceClient`, `SceneViewportShell`, `TextTopologyFallback`, `LessonPlayerClient`, `InteractiveQuizCard`, `DesLessonLabEmbed`, and all 11 specialized visualizers switch live between Vietnamese and English.
- **Verification Results (2026-12-04):**
  - `pnpm lint`: **Passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Passed** (0 errors)
  - `pnpm test`: **Passed** — **18/18 test files, 168/168 tests passed** (including `localeStore.test.ts` [5], `learningRegistry.test.ts` [8], `curriculum.test.ts` [19], `components.test.tsx` [10], `env.test.ts` [8])
  - `pnpm build` (`BypassSandbox: true` for Google Fonts fetch): **Passed** — **240/240** static/SSG pages + `/api/health`
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback `127.0.0.1:3000`): **Passed** — **24/24 Chromium E2E tests passed** (including `/settings` `vi` ↔ `en` reload persistence with 0 page/hydration errors)

---

## Phase 06 — 32 Advanced Architecture Labs (Lessons #65–#96)

- **Date:** 2026-11-30
- **Execution Mode & Model Routing Honesty:** Sole independent implementation agent (zero subagents invoked, strictly complying with Phase 06 instruction), executing sequentially across Batches 01–08.

### Key Deliverables Completed

- **Pure Deterministic Engine Models (`src/engine/`):**
  - `src/engine/models/distributedAlgorithmsModel.ts`: `LeaderElectionModel` (Bully split-brain vs Quorum-Term), `RaftConsensusModel` (terms, randomized timeouts, majority voting, log replication & commit safety), `FailureDetectorModel` (Phi-Accrual / fixed-heartbeat suspect vs confirmed state), `VectorClockClusterModel` (`compareVectorClocks`, causality vs concurrent conflict).
  - `src/engine/models/storageEngineModel.ts`: `DistributedLockFencingModel` (lease GC pause + monotonically increasing fencing tokens), `BloomFilterModel` (FNV-1a double hashing, configurable `m`/`k`, false-positive rate vs guaranteed zero false negatives while append-only), `LsmTreeStorageModel` (MemTable, immutable SSTables, compaction, write amplification), `WriteAheadLogModel` (`fsync` durability vs page-cache buffered crash recovery).
  - `src/engine/models/securityModel.ts`: `SessionAuthModel`, `JwtAuthModel` (`alg:none`/signature/exp/iss/aud checks), `TokenLifecycleModel` (refresh token rotation & reuse family revocation), `OAuthOidcFlowModel` (OAuth 2.0 authorization vs OIDC `id_token` + PKCE), `AccessControlPolicyModel` (RBAC vs ABAC), `WebSecurityThreatModel` (CORS non-CLI distinction, CSRF SameSite/tokens, XSS CSP/escaping), `ZeroTrustMtlsModel` (mTLS identity & lateral-movement containment).
  - `src/engine/models/observabilityInfraModel.ts`: `ObservabilityPillarsModel` (logs vs bounded metrics vs traceId correlation), `DistributedTracingModel` (W3C `traceparent` parent-child span waterfalls), `SloErrorBudgetModel` (SLI vs SLO error budget burn vs SLA), `LatencyHistogramModel` (observed percentiles via `calculatePercentile(sorted, q)` + tail amplification), `ContainerArchitectureModel`, `KubernetesClusterModel`, `DeploymentStrategyModel`, `CanaryFeatureFlagModel`.
  - `src/engine/models/largeScaleModel.ts`: `CdnEdgeCacheModel`, `ObjectStorageModel` (flat key namespace != POSIX FS + multipart commit), `InvertedIndexSearchModel` (`tokenizeSearchText`, postings, TF-IDF, AND/OR scatter-gather), `WebCrawlerModel`, `RealtimeStreamingModel`, `MultiRegionArchitectureModel`, `DisasterRecoveryModel` (RPO in time vs RTO & tier cost), `MultiTenancyIsolationModel` (Pool/Bridge/Silo + DB RLS + noisy-neighbor bulkheads).
- **Curriculum, Schemas, Visualizers & DES Integration (`src/content/`, `src/components/learn/`):**
  - Extended `src/content/schemas/lesson.ts` with `track-09..track-12`, `failureScenarios`, `commonMisconceptions`, `keyTakeaways`, DES preset `sec-api-gateway-ratelimit`, and 4 domain `StepVisualizerType` modes.
  - Authored all 32 lessons (`track09.ts`..`track12.ts`, bringing curriculum to **96/96 labs** across 12 tracks), updated `navIndex.ts` (`96/96` parity), extended glossary (`src/content/glossary.ts`), and rendered shared simulation controls + 4 specialized visualizers (`DistributedAlgorithmsStorageVisualizer.tsx`, `SecurityArchitectureVisualizer.tsx`, `ObservabilityInfraVisualizer.tsx`, `LargeScaleArchitectureVisualizer.tsx`, plus DES #79).
- **Verification Results (2026-11-30):**
  - `pnpm lint`: **Passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Passed** (0 errors)
  - `pnpm test`: **Passed** — 17 test files, **152/152 tests passed** (`advancedModels.test.ts` [31], `learningRegistry.test.ts` [7 including parity across 96 labs & 34 DES calibrations])
  - `pnpm build` (`BypassSandbox: true` for Google Fonts fetch): **Passed** — **240/240** static/SSG pages + `/api/health`
  - `pnpm test:e2e` (`BypassSandbox: true` for loopback): **Passed** — **23/23 Chromium E2E tests passed** (including Track 12 Multi-Tenancy interactive BOLA + noisy-neighbor flow; 0 page/hydration errors)

---

## Phase 05 — 32 Distributed Systems Labs (Lessons #33–#64)

- **Date:** 2026-11-29
- **Execution Mode & Model Routing Honesty:**
  - **Lead Planner, Contracts & Integration Reviewer (`inherit` — Gemini 4 Hydrogen):** Designed & integrated shared engine contracts (`src/engine/types.ts`, `src/engine/engine.ts`, `src/engine/algorithms/rateLimiting.ts`), Zod schema extensions (`src/content/schemas/lesson.ts`), glossary expansions (`src/content/glossary.ts`), Tracks 05–08 metadata (`src/content/learning/tracks.ts`), 15 Phase 05 DES presets & extended challenge evaluator (`src/content/learning/desPresets.ts`), `useSimulationStore` & `DesLessonLabEmbed` interactive controls, `StepVisualizerHost`, `navIndex.ts`, `learningRegistry.test.ts` (including 15 calibrated DES challenge assertions), and E2E tests.
  - **Engine & Algorithm Specialists (4 Hydrogen Subagents, `Model: inherit` — Gemini 4 Hydrogen):**
    - Messaging Specialist (`e8e52580`): `src/engine/models/messagingModel.ts` (`PartitionedTopicBroker`, `RabbitMqExchangeRouter`, `evaluatePubSubFanout`).
    - Distributed Data Specialist (`2c51bfb6`): `src/engine/models/distributedDataModel.ts` (`ReplicationClusterModel`, `ShardRouterModel`, `evaluateCapPacelcScenario`, `QuorumSystemModel`, `TwoPhaseCommitModel`).
    - Microservices Specialist (`7ddc7248`): `src/engine/models/microservicesModel.ts` (`ServiceDiscoveryRegistry`, `compareRpcProtocols`, `SagaOrchestratorModel`, `OutboxRelayModel`, `EventSourcedOrderProjection`).
    - Resilience Specialist (`21fdbbf5`): `src/engine/models/resilienceModel.ts` (`DeterministicCircuitBreaker`, `computeRetryDelayMs`, `IdempotencyKeyStore`, `shouldShedLoad`).
  - **Interactive Visualizer Specialists (3 Hydrogen Subagents, `Model: inherit` — Gemini 4 Hydrogen):**
    - Messaging Visualizer (`b67349f2`): `src/components/learn/visualizers/MessagingStreamingVisualizer.tsx`
    - Distributed Data Visualizer (`c36863cf`): `src/components/learn/visualizers/DistributedDataVisualizer.tsx`
    - Microservices Visualizer (`522c7d9f`): `src/components/learn/visualizers/MicroservicesPatternVisualizer.tsx`
  - **Track Authoring Specialists (4 Hydrogen Subagents, `Model: inherit` — Gemini 4 Hydrogen):**
    - Track 05 Author (`564aa5da`): Lessons #33–#40 (`src/content/learning/tracks/track05.ts`)
    - Track 06 Author (`bf5a6cad`): Lessons #41–#48 (`src/content/learning/tracks/track06.ts`)
    - Track 07 Author (`efaa933a`): Lessons #49–#56 (`src/content/learning/tracks/track07.ts`)
    - Track 08 Author (`1c0bf793`): Lessons #57–#64 (`src/content/learning/tracks/track08.ts`)
  - **Testing Specialist (`152cd212`, `Model: inherit` — Gemini 4 Hydrogen):** `tests/unit/engine/distributedModels.test.ts` (20 unit tests covering messaging, distributed data, microservices, resilience models, and live `SimulationEngine` integrations).

### Key Deliverables Completed

- **Pure Engine Extensions (`src/engine/`):**
  - `src/engine/algorithms/rateLimiting.ts`: Added `LeakyBucketRateLimiter` and `SlidingWindowRateLimiter` alongside `FixedWindowRateLimiter` and `TokenBucketRateLimiter`.
  - `src/engine/models/messagingModel.ts`, `distributedDataModel.ts`, `microservicesModel.ts`, `resilienceModel.ts`: Deterministic pure-TS abstractions for partitioned topics, consumer groups & offsets, ack/nack/DLQ, duplicate delivery, RabbitMQ exchange bindings, replication lag vs data loss, shard routing, CAP during network partitions, PACELC, quorums (`N, W, R`), 2PC blocking, service discovery, gRPC vs REST, Sagas (including compensation failures), transactional outbox, CQRS/Event Sourcing, circuit breakers (`closed`/`open`/`half_open`), retry backoff + jitter, idempotency keys, and load shedding.
  - `src/engine/engine.ts`: Wired `DeterministicCircuitBreaker`, `computeRetryDelayMs`, `IdempotencyKeyStore`, `shouldShedLoad`, and DLQ retry exhaustion into the live DES worker loop while preserving request conservation.
- **Technical Correctness & Calibration:**
  - During Lead review and calibration testing, `rel-bulkhead` (#62) initially failed the `<= 5%` error-rate check under `bulkheadEnabled: true` due to 50/50 split saturating `payment-pool`; calibrated `rel-bulkhead` (`weight: 3` Catalog / `weight: 1` Payment with `weighted_round_robin` when isolated, `92 ms` slow payment latency, `24` queue depth) and aligned `track08.ts` copy so all 15 Phase 05 DES challenges pass deterministically.
  - All educational models carry explicit `assumptionsAndLimitations` disclaimers distinguishing simplified educational simulations from real Kafka, RabbitMQ, or distributed database engines.

### Phase 05 Lesson Completion Matrix (32 / 32 Published & Verified — Cumulative 64 / 64)

| # | Track | Lesson ID & Slug | Visualization Mode | Preset / Scenario Key | Status | Verification |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- |
| **33** | Track 05 · Messaging & Event Streaming | `message-queue-fundamentals` | DES 3D Topology | `mq-fundamentals-load-leveling` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **34** | Track 05 · Messaging & Event Streaming | `producer-consumer-pattern` | DES 3D Topology | `mq-producer-consumer-backpressure` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **35** | Track 05 · Messaging & Event Streaming | `publish-subscribe` | Step Visualizer (`messaging_streaming`) | `publish-subscribe` | `published` | Zod v1 + `messagingModel` + 5Q + Build |
| **36** | Track 05 · Messaging & Event Streaming | `rabbitmq-routing` | Step Visualizer (`messaging_streaming`) | `rabbitmq-routing` | `published` | Zod v1 + `RabbitMqExchangeRouter` + 5Q + Build |
| **37** | Track 05 · Messaging & Event Streaming | `kafka-partitions` | Step Visualizer (`messaging_streaming`) | `kafka-partitions` | `published` | Zod v1 + `PartitionedTopicBroker` + 5Q + Playwright E2E |
| **38** | Track 05 · Messaging & Event Streaming | `consumer-groups-and-offsets` | Step Visualizer (`messaging_streaming`) | `consumer-groups-offsets` | `published` | Zod v1 + `PartitionedTopicBroker` + 5Q + Build |
| **39** | Track 05 · Messaging & Event Streaming | `delivery-semantics` | Step Visualizer (`messaging_streaming`) | `delivery-semantics` | `published` | Zod v1 + `PartitionedTopicBroker` + 5Q + Build |
| **40** | Track 05 · Messaging & Event Streaming | `dead-letter-queues-and-retries` | DES 3D Topology | `mq-dlq-retries` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **41** | Track 06 · Distributed Data | `database-replication` | DES 3D Topology | `dist-db-replication` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **42** | Track 06 · Distributed Data | `database-sharding` | Step Visualizer (`distributed_data`) | `database-sharding` | `published` | Zod v1 + `ShardRouterModel` + 5Q + Build |
| **43** | Track 06 · Distributed Data | `partitioning-strategies` | Step Visualizer (`distributed_data`) | `partitioning-strategies` | `published` | Zod v1 + `ShardRouterModel` + 5Q + Build |
| **44** | Track 06 · Distributed Data | `cap-theorem` | Step Visualizer (`distributed_data`) | `cap-theorem` | `published` | Zod v1 + `evaluateCapPacelcScenario` + 5Q + Playwright E2E |
| **45** | Track 06 · Distributed Data | `pacelc-theorem` | Step Visualizer (`distributed_data`) | `pacelc-theorem` | `published` | Zod v1 + `evaluateCapPacelcScenario` + 5Q + Build |
| **46** | Track 06 · Distributed Data | `strong-vs-eventual-consistency` | Step Visualizer (`distributed_data`) | `strong-vs-eventual-consistency` | `published` | Zod v1 + `ReplicationClusterModel` + 5Q + Build |
| **47** | Track 06 · Distributed Data | `quorum-reads-and-writes` | Step Visualizer (`distributed_data`) | `quorum-reads-and-writes` | `published` | Zod v1 + `QuorumSystemModel` + 5Q + Build |
| **48** | Track 06 · Distributed Data | `distributed-transactions-and-two-phase-commit` | Step Visualizer (`distributed_data`) | `two-phase-commit` | `published` | Zod v1 + `TwoPhaseCommitModel` + 5Q + Build |
| **49** | Track 07 · Microservices | `monolith-vs-microservices` | DES 3D Topology | `ms-monolith-vs-microservices` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **50** | Track 07 · Microservices | `api-gateway` | DES 3D Topology | `ms-api-gateway` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **51** | Track 07 · Microservices | `service-discovery` | Step Visualizer (`microservices_pattern`) | `service-discovery` | `published` | Zod v1 + `ServiceDiscoveryRegistry` + 5Q + Build |
| **52** | Track 07 · Microservices | `synchronous-vs-asynchronous-communication` | DES 3D Topology | `ms-sync-vs-async` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **53** | Track 07 · Microservices | `grpc-vs-rest` | Step Visualizer (`microservices_pattern`) | `grpc-vs-rest` | `published` | Zod v1 + `compareRpcProtocols` + 5Q + Build |
| **54** | Track 07 · Microservices | `saga-pattern` | Step Visualizer (`microservices_pattern`) | `saga-pattern` | `published` | Zod v1 + `SagaOrchestratorModel` + 5Q + Playwright E2E |
| **55** | Track 07 · Microservices | `transactional-outbox-pattern` | Step Visualizer (`microservices_pattern`) | `transactional-outbox` | `published` | Zod v1 + `OutboxRelayModel` + 5Q + Build |
| **56** | Track 07 · Microservices | `cqrs-and-event-sourcing` | Step Visualizer (`microservices_pattern`) | `cqrs-event-sourcing` | `published` | Zod v1 + `EventSourcedOrderProjection` + 5Q + Build |
| **57** | Track 08 · Reliability & Resilience | `rate-limiting` | DES 3D Topology | `rel-rate-limiting` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **58** | Track 08 · Reliability & Resilience | `token-bucket` | DES 3D Topology | `rel-token-bucket` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **59** | Track 08 · Reliability & Resilience | `leaky-bucket` | DES 3D Topology | `rel-leaky-bucket` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **60** | Track 08 · Reliability & Resilience | `circuit-breaker` | DES 3D Topology | `rel-circuit-breaker` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Playwright E2E |
| **61** | Track 08 · Reliability & Resilience | `exponential-backoff-and-jitter` | DES 3D Topology | `rel-backoff-jitter` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **62** | Track 08 · Reliability & Resilience | `bulkhead-pattern` | DES 3D Topology | `rel-bulkhead` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **63** | Track 08 · Reliability & Resilience | `idempotency` | DES 3D Topology | `rel-idempotency` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |
| **64** | Track 08 · Reliability & Resilience | `backpressure-and-load-shedding` | DES 3D Topology | `rel-backpressure-load-shedding` | `published` | Zod v1 + Calibrated DES Pass + 5Q + Build |

- **Verification Results (2026-11-29):**
  - `eslint .`: **Passed** (0 errors, 0 warnings)
  - `tsc --noEmit`: **Passed** (0 errors)
  - `vitest run`: **Passed** — 16 test files, **121/121 tests passed**
  - `next build`: **Passed** — Compiled cleanly (**172/172** static/SSG pages + `/api/health`)
  - `pnpm test:e2e`: **Passed** (`BypassSandbox: true` for local `127.0.0.1:3000` loopback) — **23/23 Chromium E2E tests passed** (0 page errors, 0 hydration errors)

---

## Phase 04 — Learning Engine and 32 Fundamental Labs (Lessons #01–#32)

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
