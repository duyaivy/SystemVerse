# SystemVerse — Phase Handoff (`HANDOFF.md`)

> **Last Updated:** 2026-11-29 (End of Phase 01)  
> **Active Phase:** Phase 01 Complete — **Awaiting User Approval for Phase 02**

## 1. Current Repository State

- **Git Status:** Repository initialized on branch `main` with Phase 00 and Phase 01 commits.
- **Application Code (`src/`):**
  - **App Router Pages (12/12 Phase 01 routes):**
    - `/` (`src/app/page.tsx`) — Product landing page (hero, vision, 8-track roadmap, 4 lab previews, CTA)
    - `/dashboard` (`src/app/(platform)/dashboard/page.tsx`)
    - `/learn`, `/learn/[track]`, `/learn/[track]/[lesson]`
    - `/labs`, `/labs/[slug]`
    - `/playground`, `/challenges`, `/chaos`, `/interview`, `/settings`
    - `/api/health` (`src/app/api/health/route.ts`)
  - **Design System & Components (`src/components/`):**
    - `ui/`: `badge`, `button`, `card`, `input`, `progress`, `separator`, `skeleton`
    - `layout/`: `AppShell`, `CollapsibleSidebar`, `Breadcrumbs`, `CommandPalette`, `SearchInterface`, `ThemeProvider`, `ThemeToggle`
    - `shared/`: `CatalogFilterClient`, `DifficultyBadge`, `EmptyState`, `FeatureStatusBanner`, `LessonCard`, `MetricsCard`, `SettingsControlsClient`, `TrackNavigation`
    - `lab/`: `LabWorkspaceClient`, `NodeInspectorPanel`, `ResizableLabLayout`, `SimulationToolbar`, `TopologyCanvasPreview`
  - **Fixtures & Core Helpers:** `src/content/fixtures/curriculum.ts`, `src/lib/i18n.ts`, `src/lib/utils.ts`, `src/server/env.ts`
  - **Tooling & CI:** `eslint.config.mjs` (module boundaries), `next.config.ts` (security headers), `vitest.config.ts`, `playwright.config.ts`, `pnpm-workspace.yaml` (`allowBuilds.esbuild: true`), `.env.example`, `.github/workflows/ci.yml`
- **Tests (`tests/`):**
  - Unit & component tests (27 tests): `tests/unit/curriculum.test.ts`, `tests/unit/env.test.ts`, `tests/unit/components.test.tsx`
  - E2E tests (17 tests): `tests/e2e/navigation.spec.ts`
- **Last Verified State (2026-11-29):**
  - `eslint .`: Pass
  - `tsc --noEmit`: Pass
  - `vitest run`: 27/27 Pass
  - `next build`: Pass (36/36 pages)
  - `pnpm test:e2e`: 17/17 Pass

## 2. Intentionally Deferred Items (Post-Phase 01)

- **Database & Auth (Phase 02):** PostgreSQL connection, Prisma schema/migrations, Auth.js v5 (`next-auth`), Zod-validated `/api/v1/*` persistence endpoints.
- **Deterministic DES Engine & Worker (Phase 03):** `src/engine/`, `src/workers/`, real packet queuing, fault schedule runner, and SLA grading.
- **3D Rendering Layer (Phase 04):** `three`, `@react-three/fiber` v9, `@react-three/drei` v10 inside `src/scene/` (`ssr: false` + WebGL fallback).
- **Rich Charts & Motion (Phase 05+):** `recharts`, `motion/react`, `zustand` live simulation store.
- **Full Vietnamese (`vi`) Localization:** Active dictionary scaffolding exists in `src/lib/i18n.ts`; full translations arrive in Phase 10.

## 3. Next Phase: Phase 02 — Database, Auth & Core API

### Entry Checklist
1. Re-read `AGENTS.md`, `docs/SECURITY.md`, `docs/ARCHITECTURE.md`, and this `docs/HANDOFF.md`.
2. Confirm local PostgreSQL strategy (local PostgreSQL service vs `docker-compose.yml` container) and OAuth/dev auth providers.
3. Update `src/server/env.ts` to require `DATABASE_URL` and `AUTH_SECRET` in non-test/production or document `.env.local` setup cleanly.
4. Install and verify Prisma ORM (`prisma`, `@prisma/client`) and Auth.js v5 (`next-auth`, `@auth/prisma-adapter`).
5. Implement `prisma/schema.prisma` (`User`, `Account`, `Session`, `LabProgress`, `QuizAttempt`, `SavedExperiment`), initial migration, and deterministic `prisma/seed.ts`.
6. Implement `src/server/db.ts`, `src/server/auth.ts` (`getCurrentUser()`), `src/server/services/*`, and `/api/v1/*` validated endpoints with ownership checks and integration tests.

## 4. Suggested Atomic Commit (After `git init` if not yet initialized)

```text
feat(phase-01): scaffold Next.js foundation, design system, 12 routes, and test suites
```
