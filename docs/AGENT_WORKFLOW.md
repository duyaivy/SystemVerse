# SystemVerse — Multi-Agent Orchestration Workflow (`AGENT_WORKFLOW.md`)

## 1. Orchestration Model

SystemVerse uses a **Lead-and-Specialist** orchestration model:

- **Lead Agent (Preferred: Gemini 4 Neon):** Principal Architect, Planner, Integrator, and Final Reviewer.
  - Plans each phase, defines disjoint file ownership, delegates independent tasks, integrates outputs, runs verification (`lint`, `typecheck`, `test`, `build`), reviews security/architecture compliance, and updates `docs/PROGRESS.md` and `docs/HANDOFF.md`.
- **Specialist Subagents (Preferred: Gemini 4 Hydrogen):** Focused execution agents assigned to clearly bounded domain tasks.
  - Execute strictly within their assigned file ownership, adhere to `AGENTS.md` and `docs/CODING_STANDARDS.md`, run targeted checks where possible, and return concise completion reports to the Lead Agent.

> **Runtime Honesty:** Only invoke subagents and model tiers genuinely supported by the active runtime. If a preferred model alias is unavailable, map to the closest available runtime tier and document the actual routing used in `docs/PROGRESS.md`. Never claim a task was delegated if it was executed directly by the Lead Agent.

## 2. Specialist Roles & Ownership Matrix

| Specialist Role | Primary File Ownership | Core Responsibilities | Typical Read-Only Dependencies |
| :--- | :--- | :--- | :--- |
| **Architecture Agent** | `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, boundary configs | Module boundaries, schemas/contracts, ADRs, dependency compatibility audits | All `src/` interfaces, `package.json` |
| **Frontend Agent** | `src/app/`, `src/components/`, `src/stores/`, `src/lib/i18n.ts` | Next.js pages/layouts, shadcn/ui, Tailwind v4, Motion, Recharts, Zustand, accessibility, i18n UI | `src/content/schemas/`, `src/workers/protocol.ts`, `src/scene/CanvasShell.tsx` |
| **3D Rendering Agent** | `src/scene/`, `public/assets/` | Three.js, R3F v9, Drei v10, instanced meshes, shaders, camera rig, WebGL fallback | `src/engine/` snapshot types (read-only), `src/stores/simulationStore.ts` |
| **Simulation Engine Agent** | `src/engine/`, `src/workers/` | Pure TS DES core, seeded PRNG, node/fault models, metrics histograms, worker protocol | `src/content/schemas/` |
| **Backend Agent** | `prisma/`, `src/server/`, `src/app/api/` | PostgreSQL schema, Prisma migrations/seed, Auth.js v5, Zod APIs, domain services | `src/content/schemas/`, `docs/SECURITY.md` |
| **Education Content Agent** | `src/content/` | Track/lab/quiz/case-study data definitions, `en`/`vi` dictionaries, model limitations copy | `src/engine/` supported model catalog, `docs/LESSON_STANDARD.md` |
| **Testing Agent** | `tests/`, `vitest.config.ts`, `playwright.config.ts` | Unit, determinism, contract, integration, and Playwright E2E tests | All `src/` modules (read-only unless fixing test hooks) |
| **Security Agent** | `docs/SECURITY.md`, security middleware/headers/audits | Threat reviews, secret isolation checks, auth/RBAC verification, dependency audits | `src/server/`, `src/app/api/`, `next.config.ts`, `package.json` |
| **DevOps Agent** | `.github/`, `Dockerfile` / compose (if added), tooling configs | GitHub Actions CI pipelines, pnpm caching, build/lint/test gates, local Postgres compose | `package.json`, `prisma/`, `tests/` |

## 3. Concurrency & Safety Rules

1. **Disjoint Write Sets Only:** Two agents may run in parallel **only** when their assigned file ownership sets have zero overlap.
2. **Shared Contract Files Are Lead-Owned:** Shared files (`package.json`, `tsconfig.json`, `next.config.ts`, `src/workers/protocol.ts`, `src/content/schemas/*`) are either edited by the Lead Agent before fan-out or owned by a single designated agent per wave.
3. **No Silent Scope Creep:** If a specialist discovers a required change outside its assigned files, it must stop and report the dependency to the Lead Agent rather than editing unowned files.
4. **Sequential Integration:** After parallel specialist waves finish, the Lead Agent reviews diffs, resolves cross-domain wiring, and runs the full verification suite.

## 4. Standard Delegation Brief Template

Every task delegated by the Lead Agent must include:

```markdown
### Task: <Concise Title>
- **Specialist Role:** <e.g., Simulation Engine Agent>
- **Model Tier:** <e.g., Gemini 4 Hydrogen / runtime equivalent>
- **File Ownership (Write Allowed):**
  - `src/engine/core/*`
- **Read-Only Dependencies (Do Not Modify):**
  - `AGENTS.md`, `docs/SIMULATION_MODEL.md`, `src/workers/protocol.ts`
- **Deliverables:**
  1. ...
- **Acceptance Criteria:**
  1. ...
  2. Relevant tests pass with zero TypeScript/ESLint errors.
- **Explicit Out-of-Scope:**
  - Do not modify `package.json` or UI components.
```

## 5. Phase Handoff Rules

At the end of every phase:
1. Update `docs/PROGRESS.md` with actual verification command outputs (pass/fail, counts, build result) and actual agent routing used.
2. Update `docs/HANDOFF.md` with current repo state, known limitations/deferred items, and the exact entry checklist for the next phase.
3. Propose an atomic Conventional Commit message and **stop** for user approval.
