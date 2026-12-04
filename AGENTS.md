# SystemVerse — Canonical Project Instructions (`AGENTS.md`)

> **Canonical Source of Truth:** This file is the authoritative instruction set for all human contributors and AI agents working on SystemVerse. Other tool-specific instruction files (such as `GEMINI.md`) must reference this document rather than duplicate or contradict it.

## 1. Product Identity

- **Name:** SystemVerse
- **Tagline:** *Learn Systems. Build Systems. Break Systems.*
- **Mission:** A premium interactive 3D educational platform for learning Backend Engineering, System Design, and Distributed Systems through deterministic visual simulations, architecture experiments, quizzes, and real-world challenges.
- **Target Scale:** 96 interactive learning labs and 12 real-world system case studies.
- **Localization:** **Vietnamese (`vi`) is the default language** (`DEFAULT_LOCALE = "vi"`, `<html lang="vi">`) with **full live-switchable English (`en`) parity** across all UI, visualizers, curriculum content, and documentation-facing copy.

## 2. Core Architectural Principles

1. **Modular Monolith First:** Build a clean, strongly bounded modular monolith inside Next.js App Router. Do not introduce premature microservices.
2. **Strict Separation of Concerns:** Keep five domains strictly decoupled:
   - `src/engine/` — Pure TypeScript discrete-event simulation engine (zero React, Three.js, DOM, or Next.js imports).
   - `src/workers/` — Web Worker bridge executing simulation ticks off the main thread.
   - `src/scene/` — 3D rendering layer (Three.js, React Three Fiber, Drei) that **only** visualizes simulation state snapshots.
   - `src/content/` — Data-driven lesson, lab, quiz, and case-study definitions + i18n copy.
   - `src/server/` & `src/app/` — Backend persistence (PostgreSQL + Prisma), authentication (Auth.js), validation (Zod), and UI (Tailwind CSS, shadcn/ui, Motion, Recharts, Zustand).
3. **Deterministic Simulation:** Given the same topology, parameters, fault schedule, and PRNG seed, the simulation engine must produce identical events, metrics, and final state across runs and platforms.
4. **Renderer Never Owns Truth:** The 3D renderer must never compute simulation outcomes, drop packets, decide consensus, or mutate engine state. It consumes immutable state snapshots/frames.
5. **Zero Real Network Traffic in Simulations:** Browser simulations are purely in-memory mathematical/event models. They must never issue real HTTP/TCP/WebSocket requests to external targets or fake network traffic.
6. **Strict Secret Isolation:** Server-side secrets (`DATABASE_URL`, `AUTH_SECRET`, OAuth secrets, etc.) must never enter client bundles, client components, or `NEXT_PUBLIC_*` variables.
7. **Data-Driven & Reusable:** Labs and case studies must be defined as validated data schemas rendered by reusable visualizers, controls, and grading components.
8. **Intellectual Honesty:**
   - Never fabricate technical metrics or present mock/synthetic data as real production telemetry.
   - Every simplified simulation model must explicitly document its assumptions and limitations in both code/schema metadata and learner-facing documentation.
9. **Bilingual-First (`vi` Default + `en` Parity):**
   - Every new route, UI component, 3D viewport control, visualizer, lesson, case study, glossary term, and metadata must automatically include **both Vietnamese (`vi`, default) and English (`en`)** from creation—never ship single-language user-facing features.

## 3. Technology Stack Baseline

- **Framework:** Next.js (App Router, full-stack), React 19
- **Language:** TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Package Manager:** `pnpm`
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, Motion (`motion/react`), Recharts
- **State Management:** Zustand v5
- **3D Rendering:** Three.js, `@react-three/fiber` v9, `@react-three/drei` v10
- **Simulation:** Pure TypeScript discrete-event simulation (DES) engine + Web Workers
- **Database & ORM:** PostgreSQL + Prisma
- **Authentication:** Auth.js (NextAuth v5 + `@auth/prisma-adapter`)
- **Validation:** Zod
- **Testing:** Vitest (unit/integration), Playwright (E2E)
- **CI/CD:** GitHub Actions

> Verify official documentation and peer-dependency compatibility before installing or upgrading any dependency. See `docs/DECISIONS.md` for version pinning rationale.

## 4. Non-Negotiable Engineering Rules

- **No unrelated refactoring:** Keep changes strictly scoped to the active phase/task.
- **No destructive Git operations:** Never run force-push, hard reset, history rewrite, or mass file deletion without explicit user authorization.
- **No production deployment without approval:** Never deploy, publish, or run production migrations without explicit user sign-off.
- **No hardcoded secrets:** Use environment variables validated at startup via Zod; never commit `.env` files with real credentials.
- **No suppressing failures:** Never disable ESLint rules, TypeScript checks, `@ts-ignore`, or tests to hide failures. Fix root causes.
- **No uncontrolled dependency installation:** Do not add packages without verifying compatibility, bundle impact, and documenting rationale in `docs/DECISIONS.md`.
- **No placeholder features presented as complete:** Incomplete or stubbed items must be explicitly labeled as pending/deferred in `docs/PROGRESS.md` and `docs/HANDOFF.md`.
- **Review before editing:** Always read existing files before modifying them.
- **Preserve existing user changes:** Never overwrite or revert uncommitted user work.
- **Mandatory Bilingual Parity (`vi` + `en`):**
  - Never ship user-facing UI, metadata, visualizers, or educational content in English only or Vietnamese only.
  - UI components must use `useLocale()` (`@/stores/localeStore`) with `tBi(locale, vi, en)` (`@/lib/i18n`) or `getUiDictionary(locale)` (`@/content/i18n/ui`), defaulting to `"vi"` on SSR and initial client render without reading `localStorage` during render.
  - Curriculum lessons, tracks, glossary entries, and case studies must maintain 100% Vietnamese overlay coverage (`src/content/learning/vi/` + `navIndex.ts` `titleVi`) with `auditLessonViOverlayCoverage(...)` reporting `0` gaps.
  - Keep `src/engine/` and `src/workers/` completely free of UI/i18n/locale imports.

## 5. Multi-Agent Orchestration Rules

Specialist roles are defined in `docs/AGENT_WORKFLOW.md`:
- Architecture Agent
- Frontend Agent
- 3D Rendering Agent
- Simulation Engine Agent
- Backend Agent
- Education Content Agent
- Testing Agent
- Security Agent
- DevOps Agent

**Ownership & Safety Rules:**
- Delegate independent tasks in parallel only when file ownership is disjoint.
- Every delegated task must specify: **file ownership**, **deliverables**, **acceptance criteria**, and **read-only dependencies**.
- **Never** allow two agents to modify the same file concurrently.
- The **Lead Agent** owns architecture alignment, cross-domain integration, verification, and final review.
- Only use actual model-routing and delegation capabilities available in the active environment; never fabricate delegation or subagent execution.

## 6. Mandatory Phase Completion Protocol

Every development phase (Phase 01 onward) **must** execute these steps in order:

1. Read `AGENTS.md` and the latest `docs/HANDOFF.md` (plus `docs/PROGRESS.md`).
2. Inspect the current repository state (`git status`, directory structure, relevant files).
3. Produce a scoped implementation plan for the phase.
4. Delegate independent work to specialist agents where safe and appropriate.
5. Implement and integrate changes cleanly.
6. Run verification checks: lint, typecheck, unit tests (including bilingual `vi`/`en` parity & overlay coverage checks), and relevant E2E tests.
7. Run a production build (`pnpm build`).
8. Report actual command outputs and any unresolved failures honestly.
9. Update `docs/PROGRESS.md` and `docs/HANDOFF.md`.
10. Suggest an atomic Git commit message following Conventional Commits.
11. **Stop** and wait for user approval before starting the next phase.

## 7. Documentation Map

| Document | Purpose |
| :--- | :--- |
| `AGENTS.md` | Canonical engineering, architecture, and workflow rules (this file) |
| `GEMINI.md` | Gemini-specific model routing and environment orchestration pointer |
| `README.md` | Project overview, architecture summary, and local setup guide |
| `docs/PRODUCT_SPEC.md` | Product vision, personas, curriculum structure (96 labs / 12 case studies), UX |
| `docs/ARCHITECTURE.md` | System architecture, module boundaries, directory tree, data flow, risk register |
| `docs/ROADMAP.md` | Phased delivery roadmap from Phase 00 to v1.0+ |
| `docs/AGENT_WORKFLOW.md` | Specialist agent roles, ownership matrix, delegation templates, handoff rules |
| `docs/CODING_STANDARDS.md` | TypeScript, React/Next.js, R3F, CSS, naming, and i18n conventions |
| `docs/LESSON_STANDARD.md` | Data-driven lesson, lab, quiz, and case-study schema & authoring standards |
| `docs/SIMULATION_MODEL.md` | Discrete-event simulation architecture, determinism, worker protocol, limitations |
| `docs/TESTING_STRATEGY.md` | Unit, determinism, contract, visual/3D, E2E, and CI test gates |
| `docs/SECURITY.md` | Threat model, auth/RBAC, secret isolation, input validation, dependency hygiene |
| `docs/DECISIONS.md` | Architecture Decision Records (ADRs) |
| `docs/PROGRESS.md` | Phase-by-phase completion log and verification status |
| `docs/HANDOFF.md` | Current repository state, next-phase entry checklist, and open items |
