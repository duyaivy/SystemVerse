# SystemVerse

**Learn Systems. Build Systems. Break Systems.**

SystemVerse is an interactive 3D educational platform for mastering Backend Engineering, System Design, and Distributed Systems through deterministic discrete-event simulations, visual architecture labs, fault-injection experiments, quizzes, and real-world case studies.

## Project Status

- **Current Phase:** Phase 00 — Project Initialization & Architecture Specification (Complete; awaiting approval for Phase 01)
- **Progress Log:** [`docs/PROGRESS.md`](./docs/PROGRESS.md)
- **Latest Handoff:** [`docs/HANDOFF.md`](./docs/HANDOFF.md)

## Core Capabilities (Planned)

- **96 Interactive Learning Labs** across 8 curriculum tracks (from HTTP/Networking fundamentals to Distributed Consensus, Storage Internals, and Resilience Engineering).
- **12 Real-World Case Studies** (e.g., URL shortener, global feed fan-out, payment ledger, distributed rate limiter, ride-matching dispatch, video streaming pipeline).
- **Deterministic 3D Architecture Sandbox** powered by a pure TypeScript discrete-event simulation (DES) engine running in Web Workers and visualized with Three.js / React Three Fiber.
- **Fault Injection & Chaos Controls** to break topologies (latency spikes, packet loss, node crashes, network partitions, thundering herds, cache stampedes) and observe real-time telemetry via Recharts.
- **Progress, Quizzes & Experiment Persistence** backed by PostgreSQL, Prisma, and Auth.js.
- **Internationalization-Ready** starting in English (`en`) with structured support for Vietnamese (`vi`).

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| Full-Stack Framework | Next.js (App Router), React 19, TypeScript (strict) |
| Package Manager | `pnpm` |
| UI & Styling | Tailwind CSS v4, shadcn/ui, Motion (`motion/react`), Recharts |
| Client State | Zustand v5 |
| 3D Rendering | Three.js, React Three Fiber (`@react-three/fiber` v9), Drei (`@react-three/drei` v10) |
| Simulation Runtime | Pure TypeScript Discrete-Event Engine + Web Workers |
| Database & Auth | PostgreSQL, Prisma ORM, Auth.js (NextAuth v5), Zod |
| Testing & CI | Vitest, Playwright, GitHub Actions |

## Planned Directory Structure

```text
SystemVerse/
├── AGENTS.md                   # Canonical engineering & agent rules
├── GEMINI.md                   # Gemini model routing & startup pointer
├── README.md                   # Project overview
├── docs/                       # Specifications, architecture, ADRs, handoffs
├── prisma/                     # Prisma schema, migrations, seed scripts (Phase 02+)
├── public/                     # Static assets, 3D textures/models if needed
├── src/
│   ├── app/                    # Next.js App Router pages, layouts, API routes
│   ├── components/             # Reusable UI components (ui/, layout/, lab/, charts/)
│   ├── content/                # Data-driven curriculum, 96 labs, 12 case studies, i18n
│   ├── engine/                 # Pure TS deterministic discrete-event simulation engine
│   ├── workers/                # Web Worker entrypoints and typed message protocol
│   ├── scene/                  # Three.js / R3F 3D scene components (read-only view)
│   ├── stores/                 # Zustand UI & simulation playback stores
│   ├── server/                 # Server-only modules (db, auth, services, repositories)
│   └── lib/                    # Shared pure utilities, Zod schemas, i18n helpers
└── tests/                      # Unit, integration, simulation determinism, and E2E tests
```

## Documentation Index

- **Canonical Rules:** [`AGENTS.md`](./AGENTS.md)
- **Product Specification:** [`docs/PRODUCT_SPEC.md`](./docs/PRODUCT_SPEC.md)
- **System Architecture & Risks:** [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- **Development Roadmap:** [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- **Agent Orchestration:** [`docs/AGENT_WORKFLOW.md`](./docs/AGENT_WORKFLOW.md)
- **Coding Standards:** [`docs/CODING_STANDARDS.md`](./docs/CODING_STANDARDS.md)
- **Lesson & Lab Standard:** [`docs/LESSON_STANDARD.md`](./docs/LESSON_STANDARD.md)
- **Simulation Model:** [`docs/SIMULATION_MODEL.md`](./docs/SIMULATION_MODEL.md)
- **Testing Strategy:** [`docs/TESTING_STRATEGY.md`](./docs/TESTING_STRATEGY.md)
- **Security Architecture:** [`docs/SECURITY.md`](./docs/SECURITY.md)
- **Architecture Decisions (ADRs):** [`docs/DECISIONS.md`](./docs/DECISIONS.md)

## Local Development (Available Starting Phase 01)

> The application scaffold (`package.json`, Next.js app, Prisma schema, and test runners) will be created in **Phase 01**. Prerequisites for local setup: Node.js `>= 22` (verified locally on `v24.18.0`), `pnpm >= 10` (verified locally on `11.24.0`), and PostgreSQL 16+ (or Docker).
