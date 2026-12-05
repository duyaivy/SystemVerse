# SystemVerse

**Learn Systems. Build Systems. Break Systems.**

SystemVerse is an interactive 3D educational platform for mastering **Backend Engineering**, **System Design**, and **Distributed Systems** through deterministic discrete-event simulations (DES), visual architecture labs, fault-injection chaos drills, real-world case studies, and structured interview practice.

It ships with **Vietnamese (`vi`) as the default language** (`<html lang="vi">`) and **full live-switchable English (`en`) parity** across all routes, 3D controls, visualizers, curriculum content, and documentation.

---

## Screenshots

| Landing Page (`/` — VI Default) | 3D/2D Architecture Playground (`/playground`) |
| :---: | :---: |
| ![SystemVerse Landing Page](./docs/screenshots/landing.png) | ![SystemVerse Architecture Playground](./docs/screenshots/playground-sandbox.png) |

| Interactive 3D Lab Workspace (`/labs/load-balancer-tail-latency`) | 12-Track Learning Catalog (`/learn`) |
| :---: | :---: |
| ![SystemVerse 3D Lab Workspace](./docs/screenshots/lab-3d-simulation.png) | ![SystemVerse Learning Catalog](./docs/screenshots/learn-curriculum.png) |

| Real-World Case Study (`/case-studies/url-shortener`) | Chaos Engineering Lab (`/chaos`) |
| :---: | :---: |
| ![SystemVerse Case Study](./docs/screenshots/case-study.png) | ![SystemVerse Chaos Engineering Lab](./docs/screenshots/chaos-lab.png) |

---

## Feature Highlights

- **96 Interactive Learning Labs across 12 Tracks:** Guided theory, interactive step/DES visualizers, parameter experiments, 5-question server/deterministic quizzes (with unbiased deterministic option shuffling), prerequisite DAGs, glossary definitions, and explicit model assumptions.
- **Deterministic Discrete-Event Simulation (DES) Engine:** Pure TypeScript binary min-heap priority queue, seeded Mulberry32 PRNG, virtual simulation clock, and Web Worker execution (`src/engine/`, `src/workers/`) guaranteeing bit-identical replay for the same topology, parameters, fault schedule, and seed.
- **Interactive 3D, 2D & Text Architecture Playground (`/playground`):** 19 concrete infrastructure node types + 2 grouping boundaries (`region`, `cluster`), command-based undo/redo (`MAX_HISTORY_DEPTH = 100`), live architectural validation (errors vs. advisory warnings), per-request hop trace waterfalls, Baseline vs. Modified deterministic comparison, untrusted JSON import/export (`v0 -> v1 -> v2`), optimistic-concurrency cloud saving (`409` conflict guard), and public read-only `/shared/[token]` links with duplication.
- **12 Real-World System Design Case Studies (`/case-studies`):** Bilingual 19-section architectural breakdowns, modeled monthly USD cost estimators with explicit unit assumptions, Side-by-Side Comparison Mode (matched traffic, seed, and faults), and Multi-Solution Practice Challenges (`>= 2` valid engineering solutions per problem).
- **12 Chaos Engineering Scenarios Covering 17 Fault Modes (`/chaos`):** Guided 8-step incident workflow, custom fault injector (crashes, asymmetric partitions, replica lag, cache flushes, retry storms, cascading failures, region outages), recovery window metrics (`TTD`, `TTR`, availability), and deterministic replay verification.
- **20 System Design Interview Exercises (`/interview`):** Optional countdown/untimed modes, back-of-the-envelope capacity estimator, transparent 8-category rubric (evaluating strictly objective architecture/API/SLO criteria while isolating subjective trade-offs into self-review checklists with `freeTextAutoGraded: false`), and an offline deterministic guide adapter.
- **Guest Mode + Optional PostgreSQL / Auth.js v5 Cloud Sync:** All educational modules work immediately without sign-in (`localStorage`). Signing in via GitHub or Google OAuth unlocks server-graded quiz persistence, server-replayed DES challenge verification (`VERIFIED_PASS` / `VERIFIED_FAIL` vs. `UNVERIFIED`), versioned cloud architecture storage, explicit guest progress migration (`/api/v1/guest/migrate`), and self-service cascade account deletion (`/settings`).
- **Accessible & Hardened by Default:** Keyboard-accessible Text/2D topology fallbacks alongside WebGL 3D, `prefers-reduced-motion` support, skip-to-content navigation, CSP & strict security headers, CSRF same-origin enforcement, rate limiting, and zero outbound network traffic from simulations.

---

## Learning Curriculum (12 Tracks · 96 Labs)

| Track | Title | Difficulty | Labs | Core Topics |
| :---: | :--- | :---: | :---: | :--- |
| **01** | Internet and Networking | Beginner | 8 | Client–Server, DNS, TCP vs UDP, 3-Way Handshake, HTTP, TLS, REST, WebSocket/SSE |
| **02** | Scaling and Load Balancing | Beginner | 8 | Vertical/Horizontal Scaling, Load Balancers, Round Robin, WRR, Least Connections, Consistent Hashing, Autoscaling |
| **03** | Caching | Intermediate | 8 | Caching Fundamentals, Cache-Aside, Read-Through, Write-Through, Write-Back, Eviction (LRU/LFU), TTL/Invalidation, Stampede & Singleflight |
| **04** | Database Fundamentals | Intermediate | 8 | Relational vs NoSQL, B-Tree vs Hash Indexes, ACID & WAL, Isolation Levels, Connection Pooling, Locking, Read Replicas |
| **05** | Messaging & Event Streaming | Intermediate | 8 | Message Queues, Producer–Consumer Backpressure, Pub/Sub, RabbitMQ Routing, Kafka Partitions, Consumer Offsets, Delivery Semantics, DLQ |
| **06** | Distributed Data | Intermediate | 8 | Replication, Sharding, Partitioning Strategies, CAP Theorem, PACELC, Strong vs Eventual Consistency, Quorums (`N/W/R`), 2PC |
| **07** | Microservices | Intermediate | 8 | Monolith vs Microservices, API Gateway, Service Discovery, Sync vs Async, gRPC vs REST, Saga Pattern, Transactional Outbox, CQRS & Event Sourcing |
| **08** | Reliability & Resilience | Intermediate | 8 | Rate Limiting, Token/Leaky Bucket, Circuit Breaker, Retries & Jitter, Bulkhead, Idempotency, Load Shedding |
| **09** | Distributed Algorithms & Storage | Advanced | 8 | Leader Election, Raft Consensus, Failure Detectors, Vector Clocks, Distributed Locks & Fencing, Bloom Filters, LSM-Trees, WAL Recovery |
| **10** | Security & Authentication | Advanced | 8 | Stateful Sessions, JWT, Token Rotation, OAuth 2.0 & OIDC, RBAC vs ABAC, CORS/CSRF/XSS, API Security, Zero Trust mTLS |
| **11** | Observability & Infrastructure | Advanced | 8 | Logs/Metrics/Traces, W3C Distributed Tracing, SLI/SLO/Error Budgets, Tail Latency Histograms, Containers, Kubernetes, Progressive Delivery |
| **12** | Large-Scale Architecture | Advanced | 8 | Global CDN & Origin Shield, Object Storage, Inverted Index Search, Web Crawlers, Realtime Streaming, Multi-Region, Disaster Recovery, Multi-Tenancy |

---

## Architecture Diagram

SystemVerse is built as a **strictly decoupled modular monolith** inside Next.js App Router (`eslint.config.mjs` enforces import boundaries at build/lint time):

```mermaid
flowchart LR
  subgraph Client["Browser Client (App Router UI + State)"]
    UI["src/app/ & src/components/\n(Tailwind v4, shadcn/ui, Motion)"]
    Stores["src/stores/\n(Zustand v5 · Locale & Playback)"]
    Scene["src/scene/\n(Three.js / R3F v9 · Read-Only View)"]
    Worker["src/workers/\n(Web Worker Off-Thread Tick Loop)"]
    Engine["src/engine/\n(Pure TS DES Engine + Seeded PRNG)"]
  end

  subgraph Content["Data-Driven Curriculum"]
    Schemas["src/content/\n(96 Labs, 12 Case Studies,\n12 Chaos, 20 Interviews, VI/EN)"]
  end

  subgraph Server["Server Boundary (server-only)"]
    API["src/app/api/\n(Auth.js v5, REST /api/v1/*, /api/health)"]
    Services["src/server/\n(Zod Validation, Services, Repos,\nServer DES Replay, Logger)"]
    DB[("Managed PostgreSQL\n(Prisma ORM · Pooled + Direct URL)")]
  end

  UI --> Stores
  Stores <-->|"Typed PostMessage Protocol"| Worker
  Worker -->|"Runs Virtual Clock Ticks"| Engine
  Engine -->|"Immutable Snapshots"| Scene
  Schemas --> UI
  Schemas --> API
  UI <-->|"Same-Origin JSON + CSRF Guard"| API
  API --> Services
  Services -->|"Server Replay Verification"| Engine
  Services <-->|"Parameterized Queries"| DB
```

---

## Technology Stack

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Framework & Language** | Next.js `15.5.x` (App Router), React `19.1`, TypeScript `5.8` | `strict: true`, `noUncheckedIndexedAccess: true` |
| **Package Manager** | `pnpm` (`11.x`, lockfile v9) | Frozen lockfile installs in CI & Vercel |
| **Styling & UI** | Tailwind CSS `4.1`, shadcn/ui primitives, Lucide React | Dark-first precision theme, responsive & WCAG-oriented |
| **State Management** | Zustand `5.1` | Fine-grained selectors + SSR-safe `localStorage` hydration |
| **3D Rendering** | Three.js `0.187`, `@react-three/fiber` `9.8`, `@react-three/drei` `10.7` | Procedural `CanvasTexture` sprites, pooled geometries, `ssr: false` |
| **Simulation Engine** | Pure TypeScript DES + Web Workers | Zero React/DOM/Next imports; deterministic Mulberry32 PRNG |
| **Database & ORM** | PostgreSQL + Prisma `6.19.3` | 13 relational models, pooled `DATABASE_URL` + `DIRECT_URL` |
| **Authentication & Validation** | Auth.js v5 (`next-auth@5.0.0-beta.30`), `@auth/prisma-adapter`, Zod `3.25` | GitHub/Google OAuth + Guest Mode |
| **Testing & CI** | Vitest `3.x`, Testing Library, Playwright `1.52+` (`chromium`), GitHub Actions | Unit, integration, determinism, security, and E2E gates |

---

## Repository Structure

```text
SystemVerse/
├── .github/workflows/
│   ├── ci.yml                     # Lint, typecheck, Prisma, unit, integration, build, secret scan, E2E
│   └── security.yml               # Tracked secret check & pnpm dependency audit
├── docs/                          # Architecture, ADRs, API, deployment, audit reports, portfolio docs
├── prisma/
│   ├── schema.prisma              # PostgreSQL schema (DATABASE_URL + DIRECT_URL)
│   ├── migrations/                # Checked-in SQL migrations
│   └── seed.ts                    # Idempotent bilingual achievement catalog seed
├── src/
│   ├── app/                       # Next.js App Router pages, API routes, error boundaries, sitemap, robots, OG
│   ├── components/                # UI components (learn/, lab/, playground/, caseStudies/, chaos/, interview/, auth/, settings/)
│   ├── content/                   # Zod schemas, 96 labs (EN + VI overlays), 12 case studies, 12 chaos, 20 interviews
│   ├── engine/                    # Pure TS discrete-event simulation engine, algorithms, models, chaos runner
│   ├── workers/                   # Web Worker core & typed message protocol
│   ├── scene/                     # R3F / Three.js read-only 3D scene & resource pools
│   ├── stores/                    # Zustand stores (locale, simulation, playground, learning, chaos, interview)
│   ├── server/                    # server-only DB, Auth.js, repositories, services, logger, rateLimit, errorMonitoring
│   └── lib/                       # Pure shared helpers, backendContracts, playground compiler/validator, i18n
├── tests/
│   ├── unit/                      # Engine determinism, models, schemas, UI, security & readiness unit tests
│   ├── integration/               # Prisma schema, Zod contracts, IDOR, CRUD & service trust tests
│   └── e2e/                       # Playwright Chromium E2E specs (routes, 3D FPS, playground, auth, SEO)
├── vercel.json                    # Vercel build & frozen-lockfile install configuration
├── next.config.ts                 # Security headers, CSP, Three.js transpile config
└── .env.example                   # Documented development & production environment variables
```

---

## Installation Guide

### Prerequisites

- **Node.js** `22.x`
- **pnpm** `10+` (CI uses `11`)
- **PostgreSQL 16+** (optional for Guest Mode; required only for cloud account persistence — local container provided via `docker-compose.yml`)

### Local Setup

```bash
# 1. Clone and install dependencies
git clone <your-repo-url>
cd SystemVerse
pnpm install --frozen-lockfile

# 2. Create environment files (never commit .env or .env.local)
cp .env.example .env.local
cp .env.example .env

# 3. Generate Prisma Client
pnpm db:generate

# 4. Start local development server (Guest Mode works without DB)
pnpm dev
```

Open `http://localhost:3000`.

---

## Environment Configuration

See [`.env.example`](./.env.example) and [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) for full details.

| Variable | Required | Scope | Purpose |
| :--- | :---: | :---: | :--- |
| `NODE_ENV` | Yes | Server | `development`, `test`, or `production` |
| `NEXT_PUBLIC_APP_URL` | Yes | Public | Canonical origin (used for SEO `metadataBase`, sitemap, OG, OAuth) |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | Yes | Public | Default UI locale (`vi` by default; `en` supported) |
| `DATABASE_URL` | Cloud Auth | Server | Pooled PostgreSQL URL (PgBouncer/Neon/Supabase pooler in production) |
| `DIRECT_URL` | Migrations | Server | Direct unpooled PostgreSQL URL (`prisma migrate deploy`, `pg_dump`) |
| `AUTH_SECRET` | Cloud Auth | Server | Auth.js v5 session signing secret (`openssl rand -hex 32`) |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | Optional | Server | GitHub OAuth credentials |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional | Server | Google OAuth credentials |
| `AUTH_DEV_CREDENTIALS_ENABLED` | Local Only | Server | Local dev login fallback; **rejected in `NODE_ENV=production`** |
| `LOG_LEVEL` | Optional | Server | Structured JSON logger threshold (`debug`, `info`, `warn`, `error`) |
| `ERROR_MONITORING_DSN` | Optional | Server | Reserved DSN for external error monitoring adapter |

---

## Database Setup

To enable authenticated persistence, saved architectures, and server-verified challenges locally:

```bash
# 1. Start local PostgreSQL 16 container
docker compose up -d

# 2. Apply migrations & generate Prisma client
pnpm db:migrate
pnpm db:generate

# 3. Seed canonical bilingual achievements
pnpm db:seed
```

For production deployments, use **`pnpm db:migrate:deploy`** against `DIRECT_URL` (never `prisma db push` in production). Full backup/restore procedures are documented in [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

---

## Testing Instructions

All quality gates run locally and in GitHub Actions (`.github/workflows/ci.yml`):

```bash
# Schema validation (pass placeholder URLs when running offline without .env)
DATABASE_URL="postgresql://ci:ci@localhost:5432/systemverse" \
DIRECT_URL="postgresql://ci:ci@localhost:5432/systemverse" \
pnpm db:validate

# Static analysis
pnpm lint
pnpm typecheck

# Unit & Integration tests (Vitest: 248 tests across 33 files)
pnpm test:unit
pnpm test:integration
pnpm test

# Production build
pnpm build

# End-to-End tests (Playwright Chromium: 41 tests across 9 specs)
pnpm exec playwright install chromium
pnpm test:e2e
```

---

## Deployment Instructions (Vercel + Managed PostgreSQL)

1. Provision **separate** Managed PostgreSQL databases for **Development/Preview** and **Production** (e.g., Neon or Supabase).
2. Configure **two** connection strings per environment:
   - `DATABASE_URL`: Pooled transaction/PgBouncer URL (serverless runtime).
   - `DIRECT_URL`: Direct unpooled URL (Prisma migrations & backups).
3. Set production environment variables in Vercel (never enable `AUTH_DEV_CREDENTIALS_ENABLED=true` in production).
4. Run `DIRECT_URL="<prod-direct-url>" DATABASE_URL="<prod-pooled-url>" pnpm db:migrate:deploy` and `pnpm db:seed` as an explicit release step.
5. Deploy via Vercel Git integration using [`vercel.json`](./vercel.json) (`pnpm install --frozen-lockfile`, `pnpm db:generate && pnpm build`).

See [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) for rollback, backup drills, branch protection, and observability setup.

---

## Simulation Engine Explanation

SystemVerse models backend topologies using a **Discrete-Event Simulation (DES)** engine (`src/engine/engine.ts`) rather than `requestAnimationFrame` deltas:

1. **Binary Min-Heap Event Queue (`EventQueue`):** Future events (`REQUEST_ARRIVE`, `SERVICE_COMPLETE`, `REQUEST_TIMEOUT`, `FAULT_INJECT`, `HEALTH_CHECK`, etc.) are ordered strictly by `(timestampMs, seqId)` with `activeSeqIds` cancellation tracking so popped timeouts never linger.
2. **Seeded PRNG (`Mulberry32`):** All arrival jitter, service-time distributions, packet drops, and random node failures derive from an explicit `seed`—never `Math.random()` or `Date.now()` (enforced via ESLint `no-restricted-properties`).
3. **Web Worker Isolation (`src/workers/`):** The simulation runs off the main thread in `simulationWorkerCore.ts`, emitting bounded immutable `SimulationSnapshot` frames to Zustand and the R3F 3D scene.
4. **Honest Modeling:** Every component, lab, and case study explicitly documents its abstractions and limitations (e.g., single-process queueing approximations rather than real OS kernel TCP stacks or production cloud pricing).

---

## Technical Trade-Offs

- **Modular Monolith vs. Microservices:** Next.js App Router + strict ESLint boundary rules keep deployment, type safety, and local DX simple while preserving clean extraction seams (`src/engine/`, `src/server/rateLimit.ts`, `src/server/errorMonitoring.ts`).
- **In-Memory DES vs. Live Containers:** Client-side DES delivers instant deterministic fault playback with zero server compute cost or security risk, at the cost of idealized network/kernel models.
- **In-Memory Sliding-Window Rate Limiter vs. Redis:** Zero external service cost for single-instance/portfolio launch; multi-replica production deployments should plug a Redis/Upstash adapter into `setRateLimitStore` (`src/server/rateLimit.ts`).
- **Procedural `CanvasTexture` Sprites vs. DOM `<Html>` in R3F:** Avoids React 19 portal unmount races and external font fetches while keeping WebGL disposal clean.
- **Baseline CSP with `'unsafe-inline'` vs. Per-Request Nonces:** Next.js inline hydration scripts and R3F runtime compatibility currently rely on `'unsafe-inline'` in `next.config.ts`; strict nonce middleware is planned for Track B.

---

## Known Limitations

- **Single-Instance Rate Limiting:** Default `InMemoryRateLimitStore` does not share counters across horizontally scaled serverless instances (`RateLimitStore` interface is ready for Redis).
- **Manual Cloud Sync on Some Client Modules:** `/playground` supports cloud autosave/conflict detection and `/settings` supports explicit guest migration (`POST /api/v1/guest/migrate`), whereas `/learn`, `/chaos`, and `/interview` persist progress locally first rather than auto-posting every step to PostgreSQL.
- **3D Node Mesh Draw Calls:** `InfraNodeMesh` renders individual Three.js node groups (bounded cleanly up to `MAX_ARCHITECTURE_NODES = 64`); `InstancedMesh` batching for `100+` node graphs is queued in Track B.
- **Auth.js v5 Beta & Dependency Advisories:** `next-auth@5.0.0-beta.30` and transitive dev/schema packages (`zod@3.25.x`, `vitest@3.x`) remain pinned for React 19 / Next 15 stability (`23` lockfile advisories cataloged in [`docs/SECURITY_AUDIT.md`](./docs/SECURITY_AUDIT.md)); major GA upgrades are scheduled in Track B.
- **Educational Simulation Scope:** Telemetry metrics (`p50/p95/p99`, USD case-study cost estimates) are deterministic model outputs, not live production benchmarks.

---

## Future Roadmap

- **Track B Upgrades:** Controlled migration to `next-auth` v5 GA, `zod@4`, and `vitest@4`; distributed Redis rate limiting via `setRateLimitStore`; nonce-based strict CSP `middleware.ts`.
- **Live PostgreSQL Auto-Sync:** Automatic background persistence from `/learn`, `/chaos`, and `/interview` stores when authenticated.
- **3D InstancedMesh & Bundle Splitting:** Batched `InstancedMesh` node rendering for `100+` node topologies and lazy-splitting secondary tabs on `/case-studies/[slug]`, `/chaos/[slug]`, and `/interview/[slug]`.
- **PostgreSQL CI Container & `axe-core` Gate:** Live Postgres container job in CI and automated Playwright WCAG 2.1 AA checks.

---

## Additional Documentation

- **Deployment & Operations:** [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)
- **Portfolio Case Study:** [`docs/PORTFOLIO_CASE_STUDY.md`](./docs/PORTFOLIO_CASE_STUDY.md)
- **Architecture Walkthrough:** [`docs/ARCHITECTURE_WALKTHROUGH.md`](./docs/ARCHITECTURE_WALKTHROUGH.md)
- **Live Demo Script:** [`docs/DEMO_SCRIPT.md`](./docs/DEMO_SCRIPT.md)
- **Interview Talking Points:** [`docs/INTERVIEW_TALKING_POINTS.md`](./docs/INTERVIEW_TALKING_POINTS.md)
- **v1.0.0 Release Notes:** [`docs/RELEASE_NOTES_v1.0.0.md`](./docs/RELEASE_NOTES_v1.0.0.md)
- **Production Readiness Report:** [`docs/PRODUCTION_READINESS_REPORT.md`](./docs/PRODUCTION_READINESS_REPORT.md)
- **Audit Reports:** [`docs/PERFORMANCE_REPORT.md`](./docs/PERFORMANCE_REPORT.md) · [`docs/SECURITY_AUDIT.md`](./docs/SECURITY_AUDIT.md) · [`docs/QUALITY_REPORT.md`](./docs/QUALITY_REPORT.md)
- **Specs & ADRs:** [`docs/API.md`](./docs/API.md) · [`docs/DECISIONS.md`](./docs/DECISIONS.md) · [`docs/SIMULATION_MODEL.md`](./docs/SIMULATION_MODEL.md)
