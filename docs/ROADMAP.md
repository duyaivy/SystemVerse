# SystemVerse — Development Roadmap (`ROADMAP.md`)

> Each phase ends with full verification (`lint`, `typecheck`, `test`, `build`), updated `PROGRESS.md` and `HANDOFF.md`, an atomic commit suggestion, and explicit user approval before advancing.

## Phase Overview

| Phase | Name | Primary Goal | Key Deliverables |
| :---: | :--- | :--- | :--- |
| **00** | Project Initialization | Architecture, specs, standards, workflow, and documentation | `AGENTS.md`, `GEMINI.md`, `README.md`, 12 `docs/*.md` files |
| **01** | Core Scaffold & Quality Gates | Bootstrappable Next.js + TS strict + Tailwind v4 + shadcn/ui + Vitest + Playwright + CI | Working app shell, i18n scaffold (`en`/`vi` ready), ESLint boundary rules, GitHub Actions CI, clean build |
| **02** | Database, Auth & Core API | PostgreSQL + Prisma schema + Auth.js v5 + Zod-validated APIs | `User`, `LabProgress`, `QuizAttempt`, `SavedExperiment` models, auth flow, seed script, integration tests |
| **03** | Deterministic Simulation Engine | Pure TypeScript DES core + Web Worker bridge | Event queue, seeded PRNG, core node models (Client, LB, Service, Cache, DB, Queue), fault injectors, metrics histograms, golden determinism suite |
| **04** | 3D Visualization Layer | Reusable Three.js / R3F v9 / Drei v10 topology renderer | `CanvasShell` (`ssr: false`), instanced nodes/edges/packets, utilization heatmaps, partition visuals, camera presets, WebGL fallback |
| **05** | Lab Workspace Vertical Slice | End-to-end interactive learning experience | `/labs/[slug]` workspace: 3D canvas + playback/fault controls + Recharts telemetry + objectives + quiz + limitations panel (first 4 flagship labs) |
| **06** | Curriculum Platform & Dashboard | Track navigation, learner progress, and quiz persistence | Landing page, `/tracks`, `/dashboard`, server-persisted progress & quiz grading, search/filter |
| **07** | Advanced Distributed Models | Consensus, replication, sharding, and streaming engine modules | Raft/leader election, quorum read/write, backpressure, circuit breaker, retry storm models + 12+ additional labs |
| **08** | Architecture Experiment Sandbox | Free-form topology experimentation and comparison | `/sandbox` builder, save/load/share experiments, side-by-side run diffing |
| **09** | Case Studies & Content Scale-Up | Real-world case studies and structured expansion toward 96 labs | `/case-studies/[slug]`, first 3–4 full case studies, content authoring CLI/validators, progressive track completion |
| **10** | Localization (`vi`), Accessibility & Polish | Vietnamese localization pass, performance tuning, and launch hardening | `vi` translations for UI + flagship labs, WCAG AA audit, GPU/memory profiling, security audit, production readiness checklist |

## Milestone Definitions

- **M1 — Foundation Ready (End of Phase 02):** Full-stack Next.js app with CI, PostgreSQL, Prisma, Auth.js, and strict module boundaries verified.
- **M2 — Engine & 3D Proven (End of Phase 04):** Deterministic DES engine running in a Web Worker driving a 60 FPS R3F v9 3D topology with zero main-thread coupling.
- **M3 — Playable Vertical Slice (End of Phase 05):** A learner can open a flagship lab, run a simulation, break it with faults, inspect Recharts telemetry, pass objectives, and submit a quiz.
- **M4 — Platform Beta (End of Phase 08):** Full track explorer, learner dashboard, distributed systems models, and saveable Architecture Sandbox.
- **M5 — Production v1.0 (End of Phase 10):** Case studies, scaled lab catalog, Vietnamese localization readiness/rollout, full E2E + security + performance verification.

## Sequencing Principles

1. **Engine before Renderer:** Prove deterministic simulation behavior in pure TypeScript tests (Phase 03) before wiring 3D visuals (Phase 04).
2. **Vertical Slice before Breadth:** Build 4 diverse flagship labs end-to-end (Phase 05) to validate the schema and UX before authoring dozens of labs.
3. **Zero Unverified Dependencies:** Every major integration (Next.js + R3F v9, Prisma + Auth.js, Playwright + WebGL) is validated in CI in the phase it is introduced.
