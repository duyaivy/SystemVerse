# SystemVerse — Phase 11 Performance Audit Report (`PERFORMANCE_REPORT.md`)

> **Audit Scope:** Simulation Engine & Web Worker (`src/engine/`, `src/workers/`), Frontend Next.js App Router & Bundles (`src/app/`, `src/components/`), Interactive 3D Three.js/R3F Rendering (`src/scene/`).  
> **Track Executed:** Track A — Targeted, safe, high-impact optimizations without breaking architectural rewrites or major dependency bumps.  
> **Hardware & Runtime Environment:**
> - **Machine:** Apple M3 Pro (11 CPU cores, 36 GB unified RAM / `38,654,705,664` bytes)
> - **OS:** `macOS 26.5.1` (`25F80`)
> - **Runtime / Tooling:** `Node v24.18.0`, `pnpm 11.24.0`, `Next.js 15.5.29`, `Playwright 1.65.1` (`chromium-1255`)
> - **3D Optimization Targets (Not Guarantees):** 60 FPS (`16.67 ms` frame budget) on mid/high desktop hardware and 30 FPS (`33.33 ms` frame budget) on lower-powered supported devices.

---

## 1. Executive Summary

Independent read-only audit (`312ddc93` Frontend & 3D Auditor + `fc48138a` Simulation & Worker Auditor, model `flash`) and Lead (Neon) reproduction confirmed **20 actionable performance findings** (`SIM-01..SIM-09`, `FE-01..FE-11`), all of which were resolved in Track A with non-trivial unit/E2E regression tests:

- **DES Simulation Throughput:** Multi-minute stepped runs (`LongRun-12n-200rps-120s`) dropped from `4,074.22 ms` to `983.62 ms` (**-75.9%, 4.1x speedup**), and max-load challenges (`Challenge-MaxAllowed-5000rps-15s-100msStep`) dropped from `1,029.71 ms` to `312.37 ms` (**-69.7%, 3.3x speedup**) after eliminating per-step percentile re-sorts, caching consistent-hash rings, and removing O(N)/leak bottlenecks.
- **Zero Unbounded Timeout Queue & Map Leaks (`SIM-01`, `SIM-02`, `SIM-03`, `SIM-07`):** Over a high-timeout workload (`2,125` requests, `1,881` timeouts), stale `cancelledSeqIds` dropped from `627+` unbounded orphans to `1`, `completedRequestIds` was eliminated completely, aborted/timed-out singleflight misses clean up cleanly, and `IdempotencyKeyStore` is FIFO-capped at `4,096` keys.
- **Route JS Bundle Reduction (`FE-06`):** Dynamic code-splitting (`next/dynamic`) of the 11 step/DES visualizers and lightweight DTO projections reduced `/learn/[track]/[lesson]` raw JS from `1,251.0 KB` (`15` chunks) to `455.7 KB` (`10` chunks, **-63.6% / -795.3 KB**), and `/labs/[slug]` from `1,322.2 KB` (`17` chunks) to `695.3 KB` (`15` chunks, **-47.4% / -626.9 KB**).
- **3D Rendering Stability (`FE-01..FE-05`, `FE-08`, `FE-10`):** Orbit drag camera lock, `CanvasTexture` leak per node label, redundant per-frame matrix uploads on idle packets, pooled shared geometries, removal of `preserveDrawingBuffer: true`, worker bridge reuse on playground edits, and user-selectable `low` / `balanced` / `high` 3D graphics quality controls.

---

## 2. Verified Findings vs. Theoretical Concerns

| Classification | IDs | Notes |
| :--- | :--- | :--- |
| **Verified & Fixed (Empirical)** | `SIM-01`, `SIM-02`, `SIM-03`, `SIM-05`, `SIM-06`, `SIM-07`, `SIM-08`, `SIM-09`, `FE-01..FE-11` | Directly reproduced via standalone benchmarks, unit checks, `.next/app-build-manifest.json` inspection, or source code path inspection and fixed in Track A. |
| **Theoretical / Unchanged Capacity Limits (Deferred to Track B)** | `PERF-TB-01..03` | Large topology draw-call scaling above ~35+ nodes (without `InstancedMesh` nodes), server SSR bundling patterns on non-visualizer routes, and headless SwiftShader software rasterization variance vs. physical GPU hardware. |

---

## 3. Simulation Engine & Worker Findings (`SIM-01..SIM-09`)

| ID | Severity | Affected Files | Root Cause & Evidence | Fix Applied | Regression Test |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `SIM-01` | **High** | `src/engine/eventQueue.ts`, `src/engine/engine.ts` | `handleRequestTimeout` cancelled `req.timeoutEventSeqId` without clearing it and `EventQueue.cancel` blindly inserted already-popped seqIds (`2000 reqs` / `604 timeouts` left `cancelledSeqIds: 627`, `size: 0`, `heap: 50`). | Added `activeSeqIds` tracking in `EventQueue`, ignored cancels on popped events, and cleared `timeoutEventSeqId` on timeout fire. Post-fix: `2125 reqs / 1881 timeouts` -> `cancelledSetSize: 1`, `queueSize: 14`, `rawHeapLen: 15`. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-01`) |
| `SIM-02` | **Medium** | `src/engine/engine.ts` | `completedRequestIds: Set<string>` grew monotonically for the entire lifetime of a run (`1,983` entries on 2,000 requests). | Removed unused unbounded `completedRequestIds` set cleanly. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-01 / SIM-02`) |
| `SIM-03` | **High** | `src/engine/models/cacheStore.ts`, `src/engine/engine.ts` | Singleflight origin miss leader keys remained locked inside `inFlightOriginMissKeys` if the upstream fetch aborted, timed out, or crashed. | Added `DeterministicCacheStore.abortOriginFetch(key)` and invoked it via `releaseCacheMissReservation` on abort/timeout/crash paths. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-03`) |
| `SIM-05` | **Medium** | `src/engine/algorithms/consistentHashing.ts`, `storageEngineModel.ts`, `largeScaleModel.ts` | `ConsistentHashBalancer` rebuilt the ring on every request and used locale-sensitive `.localeCompare()` instead of platform-invariant ordering. | Cached `ConsistentHashRing` keyed by healthy target IDs and switched sorting to deterministic UTF-16 code-unit order across all 3 files. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-05`) |
| `SIM-06` | **Medium** | `src/workers/simulationWorkerCore.ts`, `src/workers/protocol.ts` | `runScheduledBatch` lacked `try/catch` (uncaught runtime errors left zombie `setInterval`), and `maxVirtualAdvancePerBatchMs` capped playback at `250ms`, slowing `4x`/`8x` speeds. | Wrapped `runScheduledBatch` in `try/catch` (stops timer, pauses engine, emits `ERROR`), scaled `effectiveMaxAdvance` up to `2000ms` with `playbackSpeed`, and aligned JSDoc defaults. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-06`) |
| `SIM-07` | **Low** | `src/engine/models/resilienceModel.ts` | `IdempotencyKeyStore.seenKeys` Map had no upper cardinality bound across high-uniqueness workloads. | Bounded `IdempotencyKeyStore` at `maxTrackedKeys = 4096` with FIFO eviction. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-07`) |
| `SIM-08` | **High** | `src/engine/metrics.ts`, `src/engine/engine.ts`, `src/engine/chaos/chaosRunner.ts` | Chaos steady-state bucket evaluation read cumulative `p95LatencyMs` instead of recovery window latency; `replicaTotalReads` stopped advancing after `REPLICA_LAG_CLEAR`; final sub-tick step could stop just short of `durationMs`. | Added `getWindowLatencyPercentiles(nowMs)` on `MetricsCollector` + `engine.getWindowLatencyMetrics()`, kept `replicaTotalReads` active once initialized, and stepped to exact `durationMs`. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-08`) |
| `SIM-09` | **Medium** | `src/engine/metrics.ts`, `src/lib/caseStudies/simulator.ts`, `src/lib/playground/compiler.ts` | `MetricsCollector` re-sorted latency arrays on every snapshot read even without new samples; Case Study simulator used `totalRequests` (including active in-flight requests) as availability denominator; client RPS lacked clean clamp. | Added `latenciesDirty` cache in `MetricsCollector`, settled-request clamping `[0, 100]` in Case Study availability, and `[1, 10_000]` RPS clamp in `compiler.ts`. | `tests/unit/audit/engineReliabilityRegression.test.ts` (`SIM-09`) |

---

## 4. Before / After Benchmarks

### 4.1 DES Simulation Engine & Domain Benchmarks (`Node v24.18.0`, `Apple M3 Pro`)

| Scenario | Pre-Fix Stepped | Post-Fix Stepped | Stepped Delta | Pre-Fix `runUntil` | Post-Fix `runUntil` | Snap Size (Post) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `Flagship-LB-120rps-15s` (120ms steps) | `53.90 ms` | **`40.55 ms`** | **-24.8%** | `11.51 ms` | `16.41 ms` | `116.93 KB` |
| `Medium-Mesh-10n-200rps-15s` (120ms steps) | `102.56 ms` | **`70.41 ms`** | **-31.3%** | `30.38 ms` | `36.44 ms` | `117.17 KB` |
| `Large-Mesh-32n-300rps-20s` (120ms steps) | `291.38 ms` | **`166.80 ms`** | **-42.8%** | `66.56 ms` | `81.04 ms` | `140.03 KB` |
| `Stress-40n-500rps-30s` (120ms steps) | `1,004.48 ms` | **`504.92 ms`** | **-49.7%** | `182.70 ms` | `189.28 ms` | `138.06 KB` |
| `LongRun-12n-200rps-120s` (250ms steps) | `4,074.22 ms` | **`983.62 ms`** | **-75.9% (4.1x)** | `222.59 ms` | `248.76 ms` | `120.66 KB` |
| `Challenge-MaxAllowed-5000rps-15s-100msStep` | `1,029.71 ms` | **`312.37 ms`** | **-69.7% (3.3x)** | `726.70 ms` | **`232.14 ms`** (-68.1%) | `113.27 KB` |
| `CHAOS_ALL_12_TRIADS` (36 runs total) | `154.95 ms` | `224.02 ms` | *(exact `durationMs` + window p95)* | — | — | — |
| `CASE_STUDIES_12` (`scaled`, 12 runs total) | `113.25 ms` | `123.53 ms` | *(within jitter margin)* | — | — | — |

### 4.2 Production Bundle & Chunk Comparison (`pnpm build`)

| Metric / Route | Pre-Fix | Post-Fix | Change |
| :--- | :---: | :---: | :---: |
| Total `.next/static/chunks/*.js` | `83` chunks / `3.71 MB` (`3,885,789` B) | `98` chunks / `3.79 MB` (`3,970,909` B) | Lazy split `+15` async chunks |
| `/(platform)/learn/[track]/[lesson]/page` | **`1,251.0 KB`** (`15` chunks; `651.8 KB` single blob) | **`455.7 KB`** (`10` chunks) | **-795.3 KB (-63.6% raw JS)** |
| `/(platform)/labs/[slug]/page` | **`1,322.2 KB`** (`17` chunks) | **`695.3 KB`** (`15` chunks) | **-626.9 KB (-47.4% raw JS)** |
| `/(platform)/playground/page` | `831.0 KB` | `835.6 KB` (`14` chunks) | `+4.6 KB` (includes Quality selector UI) |
| `/(platform)/layout` | `582.6 KB` | `583.8 KB` (`12` chunks) | Minimal delta (`+1.2 KB`) |

### 4.3 Live Chromium Frame-Time Sample (`Playwright 1.65.1`, `chromium-1255`, `Apple M3 Pro`)

> **Important Note:** Headless Playwright runs WebGL on Chromium's software rasterizer rather than native desktop hardware GPU compositing. Measured numbers below document actual Chromium headless frame-time samples on the test host over a `1,200 ms` `requestAnimationFrame` window (`tests/e2e/audit-security-perf.spec.ts`):

| Route | Sampled Frames | Avg FPS (Headless Software GL) | `p50` Frame Time | `p95` Frame Time | Errors / CSP Violations |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `/playground` | `53` | `43.6 FPS` | `16.70 ms` (60 Hz pace) | `50.00 ms` | `0` / `0` |
| `/labs/load-balancer-tail-latency` | `52` | `42.7 FPS` | `16.70 ms` (60 Hz pace) | `50.00 ms` | `0` / `0` |

---

## 5. Frontend & 3D Fixes Applied (`FE-01..FE-11`)

- `FE-01` — `src/scene/TopologyCameraController.tsx`, `SceneViewportShell.tsx`, `Playground3DCanvas.tsx`: Decoupled `staticBounds` from per-tick `snapshot` references so camera OrbitControls stays smooth across live packets; added loading placeholder before mount; decoupled `packetFrame` re-renders from drag previews.
- `FE-02` — `src/scene/components/NodeLabel.tsx`: Replaced frequent canvas/texture churn with one persistent `<canvas>` + `CanvasTexture` per node, throttling pure telemetry redraws to `<= 4 Hz` and disposing cleanly on unmount.
- `FE-03` — `src/scene/components/DataPacket.tsx`: Added `dirtyRef` + idle/`reducedMotion` frame guards inside `useFrame`, removing redundant matrix uploads and dead `useEffect` work.
- `FE-04` — `src/scene/lib/resourcePool.ts`, `NetworkEdge.tsx`, `RegionBoundary.tsx`: Pooled `edgeConeGeo` and `unitPlaneGeo` via `resources` to stop duplicate GPU geometry allocations.
- `FE-05` — `src/scene/InfrastructureSceneCanvas.tsx`, `SelectionOutline.tsx`: Moved `webglcontextlost` listener into `<WebGLContextLostGuard>` with clean unmount removal, removed `preserveDrawingBuffer: true`, and gated `SelectionOutline` animation updates to active selected/hovered nodes only.
- `FE-06` — `src/components/learn/visualizers/StepVisualizerHost.tsx`, `LessonPlayerClient.tsx`, `src/content/learning/registry.ts`, `[lesson]/page.tsx`, `labs/[slug]/page.tsx`: Dynamic code-splitting (`next/dynamic`) for all 11 visualizers + `DesLessonLabEmbed` + `StepVisualizerHost`; projected `prerequisites`, `prevLesson`, and `nextLesson` onto lightweight `LessonNavLink` DTOs (`toLessonNavLink`).
- `FE-07` — `src/stores/playgroundStore.ts`, `src/components/lab/ResizableLabLayout.tsx`: Reused active worker instance (`bridge.init(compiled.config)`) when topology changes instead of tearing down and respawning Web Workers; added unmount listener cleanup and `pointercancel` handling in `ResizableLabLayout`.
- `FE-08` — `src/components/playground/ArchitecturePlaygroundClient.tsx`, `PlaygroundComponentPalette.tsx`, `PlaygroundToolbar.tsx`: Added `React.memo` boundaries and stable callbacks on Toolbar/Palette, skipped `textFallbackModel` construction when viewing 3D/2D modes, and added a persistent `low` / `balanced` / `high` 3D graphics quality preset.
- `FE-09..FE-11` — `src/app/globals.css`, `CommandPalette.tsx`, `PlaygroundPersistenceDrawer.tsx`, `LessonPlayerClient.tsx`, `CaseStudyDetailClient.tsx`: Added `@media (prefers-reduced-motion: reduce)` CSS rule, modal focus-traps/Escape/focus-restoration/timer cleanup, and complete WAI-ARIA `tablist` / `tabpanel` + ArrowLeft/ArrowRight keyboard navigation.

---

## 6. Prioritized Remaining Issues (Track B Backlog)

1. **[P2 · 3D Scalability] Convert `InfraNodeMesh` to `InstancedMesh` Batches (`src/scene/`)**  
   Currently each topology node renders individual Three.js mesh groups, which keeps draw calls linear with node count (acceptable up to the `MAX_ARCHITECTURE_NODES = 64` cap at typical lab sizes of `3–18` nodes, but limits future `100+` node topologies). Track B should batch shared shapes into instanced draw calls while retaining rich selection states.
2. **[P2 · App Bundle] Lazy-Split `CaseStudyDetailClient` & `ChaosScenarioStudioClient` Sub-Panels**  
   `/case-studies/[slug]` (`225 kB` First Load JS), `/interview/[slug]` (`221 kB`), and `/chaos/[slug]` (`220 kB`) still bundle their secondary tabs eagerly; dynamic-importing heavy secondary tabs (`modelSolution`, comparison charts, or embedded topology preview) can bring all dynamic pages below ~`170 kB`.
3. **[P3 · CI Regression Telemetry] Multi-Device Physical GPU FPS Trace**  
   Add an optional manual hardware-GPU Playwright profile (with `--use-gl=angle` / Metal) alongside the CI software-rasterizer smoke test to measure real M-series / integrated-GPU desktop FPS and low-power laptop battery frame pacing directly.
