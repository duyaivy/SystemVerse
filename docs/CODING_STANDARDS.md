# SystemVerse — Coding Standards (`CODING_STANDARDS.md`)

## 1. TypeScript Discipline

- **Strictness:** Enable `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`, and `"exactOptionalPropertyTypes": true` (where library types permit).
- **No Escape Hatches:** Never use `any`, `@ts-ignore`, or `@ts-nocheck`. Use `unknown` + Zod parsing or narrow type guards. If a rare third-party typing bug requires `@ts-expect-error`, include a one-line justification and upstream issue link.
- **Explicit Public Contracts:** All exported functions, engine interfaces, worker messages, and server actions must have explicit parameter and return types.
- **Immutability:** Prefer `readonly` properties and `ReadonlyArray<T>` on simulation snapshots, configs, and content definitions.

## 2. Module & Naming Conventions

- **Files & Folders:**
  - React components & R3F scene components: `PascalCase.tsx` (e.g., `LabWorkspace.tsx`, `NodeMesh.tsx`).
  - Hooks: `useCamelCase.ts` (e.g., `useSimulationWorker.ts`).
  - Pure modules, schemas, services, utilities: `camelCase.ts` (e.g., `eventQueue.ts`, `progressService.ts`).
  - Data definitions (labs, tracks, case studies): `kebab-case.ts` or `kebab-case.json` matching the URL slug (e.g., `cache-aside-basics.ts`).
- **Path Aliases:** Use `@/*` mapped to `./src/*`. Avoid deep relative imports (`../../../`).
- **Server-Only Guard:** Every file in `src/server/` must begin with `import "server-only";`.

## 3. Next.js App Router & React 19

- **Server Components by Default:** Keep pages and layouts as React Server Components (RSC). Add `'use client'` only at leaf interactive boundaries (controls, charts, Zustand consumers, 3D canvas shell).
- **No Business Logic in Route Handlers:** Route handlers (`src/app/api/**`) and Server Actions must validate input with Zod, check auth via `getCurrentUser()`, and delegate to `src/server/services/*`.
- **Clean Effects:** Avoid `useEffect` for derived state or event-driven actions. Reserve `useEffect` strictly for external system synchronization (Web Worker lifecycle, ResizeObserver, keyboard listeners).

## 4. Three.js & React Three Fiber (`src/scene/`)

- **Zero Simulation Logic:** Scene components only read snapshots/buffers and render visuals.
- **Zero Per-Frame React State Updates:** Never call `setState` or `zustand.setState` inside `useFrame`. Mutate Three.js object transforms, `InstancedMesh` matrices, or ref-backed typed arrays directly inside `useFrame`.
- **Resource Disposal & Instancing:** Reuse geometries and materials; use `InstancedMesh` for packets/particles and repeated nodes; dispose manually created GPU resources on unmount.
- **SSR Isolation:** All `<Canvas>` entrypoints must be dynamically imported via `next/dynamic(..., { ssr: false })`.

## 5. Pure Simulation Engine (`src/engine/`)

- **Zero External Framework Imports:** No React, Next.js, Three.js, DOM, `window`, `document`, `fetch`, or Node-only APIs.
- **Deterministic Primitives Only:** Never call `Math.random()`, `Date.now()`, or `performance.now()` inside `src/engine/`. All randomness flows through the injected `SeededPRNG`, and all time flows through the virtual `SimClock`.
- **Bounded Memory:** Event queues, rolling telemetry buffers, and active packet pools must enforce explicit caps to prevent OOM during long or extreme fault runs.

## 6. Styling, UI & Motion

- **Tailwind CSS v4:** Define design tokens in `src/app/globals.css` using `@theme`. Use semantic tokens (`bg-surface`, `text-foreground`, `border-border`) rather than hardcoded hex values in components.
- **shadcn/ui:** Keep base primitives in `src/components/ui/` clean and composable; build domain widgets in `src/components/lab/` and `src/components/telemetry/`.
- **Motion (`motion/react`):** Keep animations purposeful and respect `prefers-reduced-motion` (`useReducedMotion()`).

## 7. Internationalization (`vi` Default + `en` Parity)

- **Vietnamese (`vi`) is the default language** (`DEFAULT_LOCALE = "vi"`, `<html lang="vi">`) with live **English (`en`)** switching via `useLocaleStore` (`src/stores/localeStore.ts`).
- Never ship single-language user-facing UI strings in JSX or curriculum definitions. Every new component, route, visualizer, lesson, case study, and glossary term must include both `vi` and `en` from creation.
- In Client Components, read active locale via `useLocale()` and render bilingual copy via `tBi(locale, vi, en)` (`src/lib/i18n.ts`) or `getUiDictionary(locale)` (`src/content/i18n/ui.ts`).
- Store curriculum translations in `src/content/learning/vi/` (`LessonViOverlay`, `TrackViOverlay`, `GlossaryViOverlay`) with `titleVi` in `src/content/learning/navIndex.ts` and fixture parity in `src/content/fixtures/curriculumVi.ts`.
- Keep `src/engine/` and `src/workers/` completely free of i18n or `localeStore` imports.

## 8. Git Commit Convention

Use atomic Conventional Commits:
- `feat(engine): add seeded discrete-event queue and clock`
- `fix(scene): dispose instanced packet buffers on lab unmount`
- `docs(phase-00): initialize architecture, specs, and workflow docs`
- `test(engine): add golden seed determinism regression suite`
