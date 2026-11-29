# SystemVerse — System Architecture (`ARCHITECTURE.md`)

## 1. Architectural Style

SystemVerse is a **modular monolith** built on **Next.js App Router** with strict internal module boundaries. All domain concerns live in one repository and deployable unit, while enforcing clean dependency directions so the simulation engine, 3D renderer, educational content, UI, and backend persistence remain independently testable and replaceable.

## 2. High-Level System Architecture

```mermaid
flowchart TB
  subgraph Browser["Browser Client (Zero Real Sim Network Traffic)"]
    UI["Next.js Client UI\n(Tailwind + shadcn/ui + Motion + Recharts)"]
    Store["Zustand Playback & UI Store"]
    Scene["3D Renderer\n(Three.js + R3F v9 + Drei v10)\nRead-Only View"]
    Worker["Web Worker\nSimulation Host"]
    Engine["Pure TS Simulation Engine\n(Deterministic DES Core)"]

    UI -->|Commands / Params / Faults| Store
    Store -->|Typed Worker Messages| Worker
    Worker --> Engine
    Engine -->|Immutable State Snapshots + Metrics| Worker
    Worker -->|Throttled Frames + Telemetry| Store
    Store -->|Read-Only Snapshot| Scene
    Store -->|Telemetry Series| UI
  end

  subgraph Server["Next.js Server (App Router + Route Handlers + Server Actions)"]
    Auth["Auth.js (NextAuth v5)"]
    API["Validated Server Layer (Zod)"]
    Services["Domain Services\n(Progress, Quizzes, Experiments)"]
    Prisma["Prisma ORM"]
    Content["Data-Driven Content Registry\n(Labs, Case Studies, i18n)"]
  end

  DB[("PostgreSQL")]

  UI <-->|HTTPS / App Data Only| API
  UI <-->|Session / OAuth| Auth
  Auth --> Prisma
  API --> Services
  Services --> Prisma
  Services --> Content
  Prisma <--> DB
```

## 3. Strict Dependency Boundaries

| Module | Allowed Imports | Forbidden Imports |
| :--- | :--- | :--- |
| `src/engine/` | Pure TypeScript, `src/lib/` pure math/types | `react`, `next/*`, `three`, `@react-three/*`, `window`, `document`, `fetch`, `prisma` |
| `src/workers/` | `src/engine/`, Web Worker globals, typed protocol | `react`, `next/*`, `three`, DOM APIs, `prisma` |
| `src/scene/` | `three`, `@react-three/*`, `react`, `src/stores/` (read-only selectors), shared snapshot types | `src/engine/` mutation internals, `src/server/`, `prisma`, direct network calls |
| `src/content/` | Schema types (`zod` / TS types), pure data | `react` components (except thin MDX/registry adapters outside data files), `src/server/`, `prisma` |
| `src/components/` | `react`, UI libs, `src/stores/`, `src/lib/` | `src/server/`, `prisma`, server secrets |
| `src/server/` | `prisma`, `auth`, `zod`, `src/content/`, `src/lib/` | Client-only modules (`src/scene/`, `src/workers/`, `src/stores/`) |

> Enforcement: ESLint import boundary rules + TypeScript path aliases + `server-only` package markers on `src/server/*` modules (configured in Phase 01).

## 4. Planned Directory Structure

```text
SystemVerse/
├── .github/
│   └── workflows/
│       └── ci.yml                  # Lint, typecheck, unit, build, E2E gates
├── AGENTS.md                       # Canonical engineering & agent rules
├── GEMINI.md                       # Gemini model routing & startup pointer
├── README.md                       # Project overview
├── docs/                           # Architecture, specs, standards, ADRs, handoffs
├── prisma/
│   ├── schema.prisma               # PostgreSQL schema (User, Account, Session, Progress, QuizAttempt, Experiment)
│   ├── migrations/                 # Versioned SQL migrations
│   └── seed.ts                     # Deterministic dev/test seed
├── public/
│   └── assets/                     # Static icons, optional compressed textures
├── src/
│   ├── app/                        # Next.js App Router
│   │   ├── (marketing)/            # Landing page, catalog previews
│   │   ├── (platform)/             # Tracks, labs/[slug], case-studies/[slug], sandbox, dashboard
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/ # Auth.js route handler
│   │   │   ├── health/             # Healthcheck endpoint
│   │   │   └── v1/                 # Validated JSON APIs (progress, quizzes, experiments)
│   │   ├── layout.tsx
│   │   └── globals.css             # Tailwind CSS v4 (@import "tailwindcss"; @theme ...)
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   ├── layout/                 # Navbar, sidebar, theme/locale switchers
│   │   ├── lab/                    # Controls, fault injector, objectives, quiz panel
│   │   └── telemetry/              # Recharts time-series & KPI cards
│   ├── content/
│   │   ├── schemas/                # Zod schemas for Track, Lab, CaseStudy, Quiz
│   │   ├── tracks/                 # Track definitions (T1..T8)
│   │   ├── labs/                   # Data-driven lab definitions (up to 96)
│   │   ├── case-studies/           # Real-world case studies (up to 12)
│   │   └── i18n/                   # en/ and vi/ dictionaries
│   ├── engine/
│   │   ├── core/                   # EventQueue (binary heap), Clock, SeededPRNG (Mulberry32/PCG)
│   │   ├── models/                 # Node behaviors (Client, LB, Service, Cache, DB, Queue, Broker)
│   │   ├── faults/                 # Fault injectors (latency, drop, crash, partition, burst)
│   │   ├── metrics/                # Sliding-window latency histograms (p50/p95/p99), RPS, errors
│   │   ├── objectives/             # Deterministic lab objective evaluator
│   │   └── index.ts                # Public engine facade
│   ├── workers/
│   │   ├── protocol.ts             # Discriminated union request/response messages
│   │   └── simulation.worker.ts    # Worker loop & throttled snapshot publisher
│   ├── scene/
│   │   ├── CanvasShell.tsx         # Client-only R3F Canvas (loaded via next/dynamic ssr:false)
│   │   ├── nodes/                  # Instanced/reusable 3D node meshes & status shaders
│   │   ├── edges/                  # Network links, partition barriers, packet particle pools
│   │   ├── camera/                 # Camera presets & OrbitControls rig
│   │   └── adapters/               # Snapshot -> renderable transform/color mappers
│   ├── stores/
│   │   ├── simulationStore.ts      # Playback state, latest snapshot, rolling metrics buffer
│   │   └── uiStore.ts              # Selected node, drawer state, reduced motion, locale
│   ├── server/
│   │   ├── env.ts                  # Zod-validated server environment variables (server-only)
│   │   ├── db.ts                   # Singleton Prisma client (server-only)
│   │   ├── auth.ts                 # Auth.js v5 configuration (server-only)
│   │   └── services/               # ProgressService, QuizService, ExperimentService
│   └── lib/
│       ├── i18n.ts                 # Translation helpers & locale types
│       ├── format.ts               # Pure number/latency/unit formatters
│       └── utils.ts                # Tailwind `cn()` and pure helpers
└── tests/
    ├── unit/                       # Vitest unit & engine determinism tests
    ├── integration/                # Server service & schema validation tests
    └── e2e/                        # Playwright browser journeys
```

## 5. Runtime Data Flows

### 5.1 Simulation Tick & Render Loop
1. User clicks **Play** or adjusts a parameter/fault in React UI (`src/components/lab/`).
2. `simulationStore` posts a typed command (`START`, `SET_PARAM`, `INJECT_FAULT`, `STEP`, `RESET`) to `simulation.worker.ts`.
3. Worker advances the pure TypeScript `SimulationEngine` in fixed discrete-event time slices.
4. At a throttled visual cadence (e.g., 20–30 Hz for React telemetry, interpolated smoothly at 60 FPS in R3F `useFrame` via mutable refs without triggering React re-renders per frame), the worker emits an immutable `SimulationSnapshot` + `MetricsSample`.
5. `src/scene/` renders nodes, queue levels, link saturation, and in-flight packets strictly from the snapshot. It never mutates simulation state.

### 5.2 Persistence & Auth Flow
1. Authenticated requests pass through Auth.js (`auth()`) on the server.
2. Input payloads are parsed with Zod schemas in Server Actions or `/api/v1/*` Route Handlers.
3. Domain services verify ownership (`session.user.id`) before reading or mutating `LabProgress`, `QuizAttempt`, or `SavedExperiment` records in PostgreSQL via Prisma.
4. Anonymous visitors can run all browser simulations freely (local-only, zero DB writes required); signing in unlocks cloud progress sync and saved experiments.

## 6. Key Technical Risks & Mitigations

| ID | Risk | Severity | Likelihood | Mitigation Strategy |
| :--- | :--- | :---: | :---: | :--- |
| R1 | **React 19 / Next.js / R3F v9 / Drei v10 / Tailwind v4 peer-dependency friction** | High | Medium | Pin verified compatible versions in Phase 01 (`@react-three/fiber@9`, `@react-three/drei@10`, `three`), configure `transpilePackages`, isolate `<Canvas>` behind `next/dynamic({ ssr: false })`, and validate with `pnpm build` in CI from day one. |
| R2 | **Main-thread jank or React re-render storms during 3D simulation** | High | High | Run DES engine inside a Web Worker; throttle Zustand telemetry updates (5–10 Hz); drive high-frequency 3D packet positions via `InstancedMesh` and ref-backed buffers inside R3F `useFrame` rather than React state. |
| R3 | **Non-deterministic simulation bugs (floating-point drift, `Math.random`, `Date.now`)** | High | Medium | Ban `Math.random()` and `Date.now()` in `src/engine/` via ESLint; use seeded PRNG and integer/fixed-tick virtual clock; run golden-seed determinism tests in Vitest on every PR. |
| R4 | **WebGL unavailability in CI headless browsers or low-end devices** | Medium | High | Provide graceful WebGL error boundary + 2D schematic fallback view; test Playwright E2E with SwiftShader/software WebGL or explicit fallback assertions while testing engine/UI contracts independently. |
| R5 | **Content scaling bottleneck across 96 labs & 12 case studies** | Medium | High | Enforce strict Zod-validated data-driven lab definitions (`docs/LESSON_STANDARD.md`), reusable topology presets, and automated content-validation tests so new labs require zero custom 3D or engine boilerplate. |
| R6 | **Auth.js v5 beta API changes or Prisma adapter mismatch** | Medium | Medium | Encapsulate Auth.js behind `src/server/auth.ts` and a thin session helper; pin exact versions in `pnpm-lock.yaml`; cover auth flows with integration tests. |
| R7 | **Accidental leakage of server secrets into client bundles** | Critical | Low | Import `server-only` in all `src/server/*` files; validate env vars via `src/server/env.ts`; never prefix secrets with `NEXT_PUBLIC_`; audit client bundles in CI. |
| R8 | **Misleading learners with oversimplified models** | Medium | Medium | Require a non-empty `limitations` field in every lab schema and render a prominent *"Model Assumptions & Limitations"* panel in the Lab UI. |
