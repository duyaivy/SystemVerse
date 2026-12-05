# SystemVerse — Architecture Decision Records (`DECISIONS.md`)

This log records significant architectural and technical decisions, their context, alternatives considered, and consequences.

---

## ADR-001: Modular Monolith with Next.js App Router

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** SystemVerse requires a rich client-side 3D simulation experience alongside server-side auth, progress persistence, quizzes, and content delivery.
- **Decision:** Build a single modular monolith using Next.js App Router (full-stack) with strict directory and ESLint import boundaries between `engine/`, `workers/`, `scene/`, `content/`, `components/`, and `server/`.
- **Alternatives Considered:** Separate Go/Node backend service + SPA frontend; microservices per domain.
- **Consequences:** Faster iteration, end-to-end TypeScript type safety, single deployment pipeline, and zero network overhead between UI and server data layers. Discipline is required to keep `src/engine/` and `src/server/` strictly decoupled.

---

## ADR-002: Pure TypeScript Discrete-Event Simulation (DES) Engine in Web Workers

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** Real-time frame-delta simulations coupled to `requestAnimationFrame` drift across devices, fail determinism tests, and block the UI thread under heavy packet load.
- **Decision:** Implement a framework-independent, deterministic discrete-event simulation engine in `src/engine/` using a seeded PRNG and virtual clock, executed inside a browser Web Worker (`src/workers/`).
- **Alternatives Considered:** Main-thread simulation inside React hooks or R3F `useFrame`; server-side simulation over WebSockets; Rust/WASM engine.
- **Consequences:** 100% deterministic replay, fast Vitest unit testing in Node without a browser, zero server compute cost for simulations, and smooth 60 FPS UI/3D rendering. TypeScript keeps a single language across the entire team; WASM remains a future optimization path if ever needed.

---

## ADR-003: React 19 + R3F v9 + Drei v10 + Strict Client-Only 3D Boundary

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** Next.js 15/16 runs on React 19. `@react-three/fiber` v8 only supports React 18, while R3F v9 and `@react-three/drei` v10 target React 19. Additionally, Three.js requires browser WebGL APIs unavailable during SSR.
- **Decision:** Standardize on React 19, `@react-three/fiber` v9, `@react-three/drei` v10, and `three` (`^0.170.0+`). Configure `transpilePackages` in `next.config.ts` and load all `<Canvas>` entrypoints exclusively via `next/dynamic(..., { ssr: false })` inside `'use client'` modules.
- **Alternatives Considered:** Downgrading to React 18 / Next.js 14; raw imperative Three.js without R3F.
- **Consequences:** Full compatibility with modern Next.js App Router and React 19 while leveraging declarative R3F scene composition and instancing. Verified Phase 03 pins in `package.json`: `three ^0.187.0` (`@types/three ^0.187.0`), `@react-three/fiber ^9.5.0` (resolved `9.8.2`), and `@react-three/drei ^10.7.0` (resolved `10.7.9`). `transpilePackages: ["three"]` enabled in `next.config.ts`.

---

## ADR-004: Data-Driven Curriculum Architecture for 96 Labs & 12 Case Studies

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** Hand-coding bespoke React pages and 3D scenes for 96 labs and 12 case studies would create unsustainable maintenance overhead and inconsistent quality.
- **Decision:** Define every track, lab, quiz, and case study as a Zod-validated data specification (`src/content/`) rendered by reusable Lab Workspace, 3D Topology, Fault Injector, and Telemetry components.
- **Alternatives Considered:** Hardcoded TSX pages per lab; external headless CMS from day one.
- **Consequences:** Rapid, consistent authoring, Git-versioned curriculum, automated CI schema validation, and straightforward `en`/`vi` localization. Custom one-off visualizers are only introduced as reusable primitives when multiple labs need them.

---

## ADR-005: PostgreSQL + Prisma + Auth.js v5 for Persistence & Authentication

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** Learner progress, quiz scores, and saved sandbox experiments require relational integrity and secure authentication without vendor lock-in.
- **Decision:** Use PostgreSQL with Prisma ORM and Auth.js (NextAuth v5 + `@auth/prisma-adapter`), encapsulated behind `src/server/db.ts` and `src/server/auth.ts`.
- **Alternatives Considered:** Managed BaaS auth/DB; raw SQL without ORM.
- **Consequences:** Type-safe database queries, versioned migrations, portable PostgreSQL hosting, and clean isolation of auth logic. Because NextAuth v5 uses beta/v5 release tags, exact versions will be pinned and wrapped behind an internal `getCurrentUser()` helper.

---

## ADR-006: Tailwind CSS v4 + shadcn/ui + Motion + Recharts + Zustand v5

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** The platform needs a polished, accessible, responsive UI with crisp charts and smooth micro-interactions while keeping high-frequency simulation state cleanly separated from UI chrome.
- **Decision:** Use Tailwind CSS v4 (CSS-first `@theme`), shadcn/ui (owned source components in `src/components/ui/`), Motion (`motion/react`), Recharts v3, and Zustand v5.
- **Consequences:** Full ownership of UI primitives, high performance, React 19 compatibility, and fine-grained Zustand selectors (`zustand ^5.0.0`, resolved `5.1.0`) to prevent unnecessary React re-renders during live simulations.

---

## ADR-008: Pure WebGL CanvasTexture Sprites Over DOM `<Html>` Portals Inside R3F

- **Status:** Accepted
- **Date:** 2026-11-29
- **Context:** Under React 19 + Next.js App Router dynamic unmounting/mode-switching (`3D` ↔ `2D` ↔ `Text`), Drei `<Html>` DOM portals can trigger `removeChild` unmount race exceptions against R3F's container cleanup, while Drei Troika `<Text>` fetches external WOFF fonts over HTTPS by default.
- **Decision:** Render 3D node labels, region tier badges, and status glyph badges inside `<Canvas>` using procedural in-memory `CanvasTexture` `<sprite>` billboards with explicit `texture.dispose()` lifecycle cleanup. Keep structured DOM views cleanly isolated in `2D` and `TextTopologyFallback` panels.
- **Consequences:** Zero external font requests, zero React 19 portal unmount errors, clean WebGL disposal, and instant accessibility parity via dedicated non-WebGL fallbacks.

---

## ADR-007: Canonical Instruction File (`AGENTS.md`) + Thin `GEMINI.md`

- **Status:** Accepted
- **Date:** 2026-11-28
- **Context:** Multiple agent instruction files frequently drift and contradict each other over time.
- **Decision:** Keep all project rules, architecture principles, and phase protocols exclusively in `AGENTS.md`. Keep `GEMINI.md` strictly as a pointer to `AGENTS.md` plus Gemini-specific model routing policy (Gemini 4 Neon for lead planning/review; Gemini 4 Hydrogen for specialist execution).
- **Consequences:** Single source of truth for both humans and AI agents with zero rule duplication.

---

## ADR-009: Phase 07 Prisma v6 + Auth.js v5 + Server-Verified Challenge & Quiz Trust Model

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Phase 07 introduces PostgreSQL persistence and Auth.js v5 authentication inside the existing Next.js 15 App Router monolith while preserving static/SSG prerendering for all 240 educational curriculum/lab routes and preventing client score/achievement tampering.
- **Decision:**
  - Pin `@prisma/client@^6.19.0`, `prisma@^6.19.0`, `next-auth@5.0.0-beta.30`, and `@auth/prisma-adapter@^2.11.0` for verified zero-friction compatibility with Next.js 15 and React 19.
  - Keep curriculum content version-controlled in `src/content/learning/` and store only `lessonId`, `lessonSchemaVersion`, user progress, attempts, saved architecture JSON documents, and achievement unlocks in PostgreSQL.
  - Isolate auth session checks to dynamic routes (`/signin`, `/settings`, `/api/v1/*`) instead of root/platform layouts so static curriculum routes remain statically generated.
  - Grade quizzes and evaluate achievements exclusively on the server; replay DES challenges deterministically in `ChallengeService` (`des_replay`) while tagging unverified client telemetry and guest migration challenge claims as `UNVERIFIED`.
- **Consequences:** Strict defense against client score/achievement spoofing and IDOR, seamless Guest Mode offline fallback, and decoupled service/repository interfaces testable both with live PostgreSQL and deterministic integration repositories.

---

## ADR-010: Phase 08 Architecture Playground Schema v2, Bounded Command Model & Honest DES Compilation

- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Phase 08 upgrades `/playground` from a read-only preset preview into a full interactive 3D/2D architecture sandbox supporting 20 component/group types, command-based undo/redo, untrusted JSON import migrations, deterministic baseline comparison, optimistic concurrency autosave, and shared architecture duplication—without breaking Phase 07 `v1` documents or adding heavy charting/diagram dependencies.
- **Decision:**
  - Extend `ArchitectureDocumentSchema` (`src/lib/backendContracts.ts`) to `schemaVersion: 2` (retaining `schemaVersion: 1` union compatibility and legacy aliases `"database"` and `"message_queue"`), adding `groups` (`region`/`cluster`), rich node `config`, and edge QoS fields (`jitterMs`, `maxInFlight`, `packetLossRate`, `weight`, `enabled`, `protocol`).
  - Implement a pure command-based editing model (`src/lib/playground/commands.ts`, capped at `MAX_HISTORY_DEPTH = 100`) and a pure schema migration/sanitization pipeline (`src/lib/playground/serialization.ts`) treating imported JSON as untrusted (`256 KB` cap, prototype-pollution key rejection, `v0 -> v1 -> v2` migration, `MAX_ARCHITECTURE_NODES`, `MAX_ARCHITECTURE_CONNECTIONS`, `MAX_TOTAL_SIM_RPS`).
  - Map all 19 concrete node types honestly onto `SimulationEngine` (`src/lib/playground/compiler.ts`), documenting educational abstractions per component in `src/lib/playground/catalog.ts` (`assumptionsVi`/`assumptionsEn`) and exposing only validated parameters actually executed by the DES engine.
  - Add bounded `recentTraces` (`RequestTraceSnapshot[]`) and a hop-count loop guard (`routing_loop_detected` at 32 hops) inside `src/engine/engine.ts` while preserving 100% framework purity in `src/engine/` and `src/workers/`.
  - Add optimistic concurrency via optional `expectedVersion` (`409 CONFLICT`) on `PATCH /api/v1/architectures/[id]` and authenticated duplication via `POST /api/v1/shared/[token]/duplicate`.
- **Consequences:** Zero breaking changes to Phase 07 persistence or Phases 01–06 curriculum labs, zero external charting/diagram bundle bloat, deterministic baseline-vs-modified comparisons, and full Vietnamese (`vi`) + English (`en`) parity.

---

## ADR-011: Phase 12 Production Deployment, Connection Pooling, Minimal Health/Observability & Release Hardening

- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Preparing SystemVerse `v1.0.0` for Vercel + Managed PostgreSQL deployment and public portfolio presentation requires serverless database connection pooling, zero internal health leakage, structured logging with secret redaction, vendor-neutral error monitoring hooks, SEO/OG/sitemap coverage, privacy disclosure, and strict CI/security gates without introducing unnecessary paid infrastructure.
- **Decision:**
  - Configure `vercel.json` (`pnpm install --frozen-lockfile`, `pnpm db:generate && pnpm build`) and add `directUrl = env("DIRECT_URL")` in `prisma/schema.prisma` so serverless queries use pooled `DATABASE_URL` while `prisma migrate deploy` and logical backups use unpooled `DIRECT_URL`.
  - Harden `GET /api/health` to return strictly `{ status: "ok", service: "systemverse", timestamp }` with `Cache-Control: no-store`, omitting internal environment, database, auth, and phase metadata.
  - Add zero-dependency `src/server/logger.ts` (single-line JSON + recursive key redaction), `src/server/errorMonitoring.ts`, `src/lib/clientErrorReporting.ts`, and `RateLimitStore` adapter seam in `src/server/rateLimit.ts`.
  - Add root `src/app/global-error.tsx`, bilingual `/privacy` route, `metadataBase`/OG/Twitter SEO metadata, `noindex` on `/signin`, `/settings`, and `/shared/[token]`, dynamic `/opengraph-image`, `/robots.txt`, and `/sitemap.xml`.
  - Upgrade `.github/workflows/ci.yml` (split `quality` and `build-and-e2e` jobs with zero `continue-on-error`) and add `.github/workflows/security.yml` (tracked secret check + `pnpm audit`).
- **Consequences:** Ready for free/low-cost Vercel + Managed PostgreSQL deployment with clean extension seams for Redis rate limiting and external APM/Sentry if scaled horizontally later.
