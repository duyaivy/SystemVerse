# SystemVerse — Live Demo Script (`DEMO_SCRIPT.md`)

Use these two time-boxed walkthroughs when presenting SystemVerse (`v1.0.0`) to hiring managers, engineering teams, or technical reviewers.

---

## 1. Quick 5-Minute Portfolio Demo

1. **0:00 – 0:45 | Landing & Bilingual Architecture (`/`)**
   - Show the Vietnamese-default hero (`Học Hệ Thống. Xây Hệ Thống. Phá Hệ Thống.`) and toggle `VI ↔ EN` in the top bar without reload.
   - Highlight the three core promises: zero outbound network traffic, deterministic seeded replay, and transparent model limitations.
2. **0:45 – 2:00 | Live 3D DES Lab (`/labs/load-balancer-tail-latency`)**
   - Click **Run Simulation**, watch virtual time (`T+...`) and packets flow across nodes in 3D, click `API Node B (GC Pause)` to inspect per-node queue depth and `p95` latency, then switch to **2D** and **Text** topology modes to demonstrate accessibility parity and zero-portal `CanvasTexture` stability.
   - Open the **Limitations** tab to show honest modeling boundaries.
3. **2:00 – 3:15 | Interactive Architecture Playground (`/playground`)**
   - Switch between **3D**, **2D**, and **Text** views.
   - Trigger **Baseline vs. Modified** comparison or inject a fault on an App Server node, inspect **Request Traces**, and open **Validation** (showing blocking errors vs. educational suggestions like `SINGLE_POINT_OF_FAILURE`).
4. **3:15 – 4:15 | Case Studies & Chaos Lab (`/case-studies/url-shortener`, `/chaos`)**
   - Show `/case-studies/url-shortener` **Comparison Mode** (matched traffic + seed across Baseline vs. Scaled vs. Alternative) and Multi-Solution Challenge verification.
   - Open `/chaos/random-server-crash-failover` to show incident markers, recovery window metrics (`TTD`/`TTR`), and deterministic replay.
5. **4:15 – 5:00 | Interview Mode, Guest Persistence & Engineering Rigor (`/interview`, `/settings`, `/privacy`)**
   - Briefly show `/interview/design-url-shortener` (capacity calculator + 8-category transparent rubric where subjective free-text is never auto-graded) and `/settings` + `/privacy` (Guest localStorage migration + cascade account deletion).

---

## 2. Deep-Dive 12-Minute Engineering Walkthrough

1. **Minute 0–2 | Curriculum Scale & Bundle Optimization (`/learn`, `/learn/caching/cache-stampede-and-penetration`)**
   - Show 12 tracks (96 labs), `⌘K` Command Palette searching both Vietnamese and English titles, and explain how `next/dynamic` visualizer splitting + `navIndex.ts` DTOs cut `/learn/[track]/[lesson]` raw JS by `63.6%` (`1,251 KB -> 455.7 KB`).
2. **Minute 2–5 | Pure DES Engine & Determinism (`src/engine/`, `src/workers/`)**
   - Explain why `requestAnimationFrame` physics fail determinism and how `EventQueue` (binary min-heap + `activeSeqIds` cancellation) + `SeededPRNG` (Mulberry32) run identically in browser Web Workers and Node server replay.
   - Reference Phase 11 `SIM-01..09` fixes (`LongRun-12n-200rps-120s` stepped `4,074ms -> 984ms`, `-75.9%`).
3. **Minute 5–7 | 3D Rendering Hygiene (`src/scene/`)**
   - Explain `ADR-008`: replacing Drei `<Html>` DOM portals with pooled `CanvasTexture` sprites (`<= 4 Hz` telemetry redraws) and `resourcePool.ts` shared geometries (`58.4 avg FPS` in Playwright Chromium telemetry).
4. **Minute 7–9 | Playground Compiler & Untrusted JSON Pipeline (`/playground`)**
   - Demonstrate adding a node/edge, triggering a validation rule, and importing/exporting JSON (`256 KB` cap, `v0 -> v1 -> v2` migration, prototype-pollution key rejection).
5. **Minute 9–12 | Security, Trust Boundaries & Production Readiness (`/api/health`, `/settings`, `.github/workflows/`)**
   - Explain server-only quiz grading, bounded DES server replay (`<= 1,500 RPS / 8s`), same-origin CSRF checks on all 11 mutating `/api/v1/*` endpoints, `DATABASE_URL` + `DIRECT_URL` connection pooling, minimal `/api/health`, structured JSON log redaction, and GitHub Actions CI + security gates (`248/248` Vitest + `41/41` E2E).
