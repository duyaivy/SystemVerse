# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-12-05 (End of Phase 09 — 12 Real-World System Design Case Studies)  
> **Active Phase:** Phase 09 Complete — **Awaiting User Approval for Phase 10+**

## 1. Current Repository State

- **Git Branch:** `main` (Phases 00–09 implemented & verified; uncommitted Phase 07/08/09 changes awaiting review/commit).
- **Pure DES Engine & Workers (`src/engine/`, `src/workers/`):**
  - Untouched in Phase 09; remain 100% pure TypeScript with zero UI/i18n/server imports.
- **Case Study Framework & Domain Core (`src/content/schemas/caseStudy.ts`, `src/lib/caseStudies/`):**
  - `caseStudy.ts`: Zod schema enforcing all 19 mandatory sections (`problemStatement`, `functionalRequirements`, `nonFunctionalRequirements`, `trafficAssumptions`, `capacityEstimation`, `apiDesign`, `dataModel`, `baselineArchitecture`, `scaledArchitecture`, interactive 3D/2D topology, `bottleneckAnalysis`, `failureScenarios`, `securityConsiderations`, `costAndComplexity`, `alternativeArchitectures`, `practiceChallenge`, `quiz`, `references`, `limitations`) with 100% bilingual (`vi` + `en`) parity and explicit educational non-company disclaimer.
  - `costModel.ts`: Deterministic modeled monthly USD cost estimator (`USD/month`) with explicit unit assumptions and non-live-cloud-pricing disclaimer.
  - `challengeTransform.ts` & `simulator.ts`: Pure deterministic `SimulationEngine` comparison (`runCaseStudyComparison` under identical traffic, PRNG seed, and fault schedule across Throughput, Latency p50/p95/p99, Error rate, Queue depth, Failure-window Availability, Resource utilization, and Modeled USD Cost) plus `evaluateCaseStudyChallenge`.
- **12 Bilingual Case Studies (`src/content/caseStudies/`):**
  - `batch01.ts`..`batch04.ts`, `registry.ts`, `navIndex.ts`: All 12 case studies (`url-shortener`, `pastebin`, `distributed-rate-limiting-service`, `notification-system`, `realtime-chat-application`, `ecommerce-flash-sale`, `food-delivery-platform`, `ride-hailing-system`, `social-media-news-feed`, `video-streaming-platform`, `payment-processing-system`, `cloud-file-storage`) validated 1:1 against `CASE_STUDY_NAV_INDEX`, `FUNDAMENTAL_LESSON_NAV_INDEX`, and `validateArchitecture`, each with `>= 2` verified passing challenge approaches and an unoptimized failing starter.
- **Bilingual UI & Curriculum Navigation (`src/components/caseStudies/`, `src/stores/caseStudyProgressStore.ts`):**
  - `/case-studies` catalog + 12 SSG `/case-studies/[slug]` detail pages (`CaseStudyDetailClient`, `CaseStudyTopologyExplorer`, `CaseStudyComparisonPanel`, `CaseStudyChallengeLab`, `CaseStudiesCatalogClient`).
  - Integrated into `CollapsibleSidebar`, `Breadcrumbs`, `CommandPalette`, `/learn` capstone highlight, `/dashboard` KPI card, and `/api/health` (`phase: "09"`).
- **Tests (`tests/`):**
  - Vitest: **216 tests across 27 files** (adds `tests/unit/caseStudies/caseStudyFramework.test.ts` [5]).
  - Playwright E2E: **33 tests across 6 specs** (adds `tests/e2e/case-studies.spec.ts` [3]).
- **Last Verified State (2026-12-05):**
  - `prisma validate`: **Pass** (with placeholder `DATABASE_URL`)
  - `pnpm lint`: **Pass** (0 errors, 0 warnings)
  - `pnpm typecheck`: **Pass** (0 errors)
  - `pnpm test`: **Pass** — **216/216** (27/27 test files)
  - `pnpm build`: **Pass** — **259/259** static/SSG pages (`/case-studies` + 12 `/case-studies/[slug]` SSG pages) + dynamic `/shared/[token]`, `/api/*`, **0** server env secrets leaked in `.next/static/chunks/`
  - `pnpm test:e2e` (`BypassSandbox: true` for `127.0.0.1:3000` loopback): **Pass** — **33/33** Chromium tests (0 page/hydration errors)
  - `graphify update .`: **Pass** (3032 nodes, 9514 edges, 104 communities)

## 2. Intentionally Deferred Items (Post-Phase 09)

- **Live Client Learning Player Auto-Sync & Challenge Replay Hook:** Automatic live sync from `LessonPlayerClient` / `DesLessonLabEmbed` / `CaseStudyChallengeLab` to `/api/v1/progress`, `/api/v1/quizzes`, and `/api/v1/challenges`.
- **Live PostgreSQL CI Service Container:** Running `prisma migrate deploy` + DB roundtrips directly against a live PostgreSQL service container in CI.

## 3. Recommended Next Phase Entry Checklist

1. Re-read `AGENTS.md`, `docs/API.md`, `docs/SECURITY.md`, and this `docs/HANDOFF.md`.
2. Confirm Phase 10 scope with the user (e.g., Live Learning DB Auto-Sync & PostgreSQL CI integration).
3. Keep `src/engine/` and `src/workers/` completely pure and free of UI/i18n/server imports; keep `@/server/*` isolated from client bundles.
4. Maintain 100% Vietnamese (`vi`, default) + English (`en`) parity across all curriculum and case study routes.
