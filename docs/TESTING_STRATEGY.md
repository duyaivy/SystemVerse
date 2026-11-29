# SystemVerse — Testing & Quality Strategy (`TESTING_STRATEGY.md`)

## 1. Testing Pyramid

| Layer | Tool | Scope | Run Frequency |
| :--- | :--- | :--- | :--- |
| **Static Analysis** | TypeScript (`tsc --noEmit`), ESLint | Type safety, strict module import boundaries, banned engine APIs | Every commit / PR |
| **Unit & Determinism** | Vitest | `src/engine/` DES core, PRNG, fault models, metrics, Zod schemas, pure utils | Every commit / PR |
| **Content Integrity** | Vitest | All tracks, labs, case studies parse cleanly & reference solutions pass objectives | Every PR |
| **Integration** | Vitest | `src/server/services/`, Prisma repository contracts, Auth/RBAC guards | Every PR |
| **End-to-End (E2E)** | Playwright | Core user journeys: browse tracks, run lab simulation, inject fault, submit quiz, auth flow | Every PR / Release |
| **Production Build** | `pnpm build` | Verifies Next.js RSC/Client boundaries, R3F dynamic imports, bundle compilation | Every Phase & PR |

## 2. Engine Determinism & Golden-Seed Tests

The simulation engine (`src/engine/`) is the heart of SystemVerse and requires strict mathematical verification:
- **Byte-for-Byte Replay:** Running the same `(Lab, Params, Faults, Seed)` twice must produce deep-equal final `MetricsSummary` and event hashes.
- **Seed Sensitivity:** Changing the seed must produce distinct stochastic samples while preserving expected statistical invariants (e.g., configured cache hit rate within tolerance).
- **Fault Invariants:** Injecting a 100% network partition must yield 0 successful cross-partition deliveries; crashing a node must route 0 new completions through it.
- **Bounded Memory Stress Test:** Running a high-RPS burst with a crashed downstream must enforce queue caps and terminate cleanly without unbounded memory growth.

## 3. 3D Scene & WebGL Testing Strategy

Headless CI environments often lack hardware GPUs:
- **Adapter Unit Tests:** Test `src/scene/adapters/` (mapping `SimulationSnapshot -> node colors, scale, packet transforms`) in pure Vitest without WebGL.
- **Playwright E2E:** Run Chromium with software WebGL flags (`--use-gl=angle`, `--use-angle=swiftshader`) where supported, and explicitly test the graceful **WebGL fallback state** so learners on unsupported devices still get a usable experience.
- **No Flaky Pixel Diffs Early:** Assert structural DOM state, canvas presence/fallback, telemetry updates, and objective pass/fail indicators rather than brittle full-frame screenshot pixel hashes.

## 4. Verification Gate Before Every Phase Completion

Per `AGENTS.md`, no phase may be marked complete until these commands are executed and their actual outputs are reported in `docs/PROGRESS.md`:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e   # Once Playwright is configured in Phase 01+
pnpm build
```

> **Zero Suppression Policy:** Failing tests, type errors, or lint errors must never be silenced with `.skip`, `@ts-ignore`, or disabled ESLint rules. If an environmental blocker prevents a check (e.g., no local Postgres during an offline run), report it explicitly as an unresolved check in `docs/PROGRESS.md` and `docs/HANDOFF.md`.
