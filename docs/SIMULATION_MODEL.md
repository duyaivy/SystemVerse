# SystemVerse — Deterministic Simulation Model (`SIMULATION_MODEL.md`)

## 1. Core Design Philosophy

SystemVerse simulations are **pure mathematical discrete-event simulations (DES)** running in memory inside a browser Web Worker.

- **Deterministic:** `(Topology, Parameters, FaultSchedule, Seed) -> Identical Event Trace & Metrics`.
- **Framework-Independent:** `src/engine/` has zero dependency on React, Next.js, Three.js, or DOM APIs.
- **Zero Real Network Traffic:** Packets and requests are in-memory TypeScript structs; no HTTP, TCP, WebSocket, or DNS calls are ever issued.
- **Renderer Decoupled:** The 3D scene only visualizes immutable snapshots emitted by the worker.

## 2. Discrete-Event Simulation Architecture

```mermaid
flowchart LR
  Input["Topology + Params\n+ Faults + Seed"] --> Engine["SimulationEngine"]
  subgraph Core["src/engine/ (Pure TS)"]
    Clock["Virtual SimClock (ms)"]
    PRNG["Seeded PRNG (Mulberry32)"]
    Heap["Min-Heap EventQueue\n(ordered by timestamp, seqId)"]
    State["WorldState\n(Nodes, Queues, Links, In-Flight Packets)"]
    Metrics["Sliding-Window Metrics\n(RPS, p50/p95/p99, Errors, Utilization)"]
  end
  Engine --> Heap
  Heap --> Clock
  Clock --> State
  PRNG --> State
  State --> Metrics
  State --> Snap["Immutable SimulationSnapshot"]
  Metrics --> Snap
```

### 2.1 Virtual Time & Tie-Breaking
- Virtual time is measured in integer or fixed-precision milliseconds (`simTimeMs`).
- Every scheduled event receives a monotonically increasing `seqId`.
- The min-heap orders events by `(executeAtMs ASC, seqId ASC)`, guaranteeing deterministic tie-breaking across all JS engines.

### 2.2 Seeded Randomness
- All stochastic distributions (inter-arrival Poisson/exponential jitter, network latency log-normal spread, probabilistic packet loss, cache hit/miss sampling) draw exclusively from `SeededPRNG` (e.g., Mulberry32 or xoshiro128**).
- `Math.random()` and `Date.now()` are forbidden inside `src/engine/`.

## 3. Core Building Blocks

### 3.1 Node Models (Phase 03 Baseline & Phase 07 Extensions)
- **Traffic Generator (Client):** Emits requests following constant, Poisson, burst, or hot-key Zipfian arrival profiles.
- **Load Balancer:** Supports Round-Robin, Least-Connections, and Weighted routing with optional health checks.
- **Stateless Service:** Finite concurrency pool (`maxConcurrency`), request queue (`maxQueueDepth`), service time distribution, timeout, and optional circuit breaker / retry policy.
- **Cache (In-Memory / Distributed):** Hit ratio or key-space LRU/TTL model, fast hit latency, miss fallthrough, optional singleflight/coalescing to demonstrate cache stampedes.
- **Database / Storage Node:** Read/write service times, connection pool limits, optional primary-replica replication lag (Phase 07).
- **Message Queue / Broker:** Bounded buffer, producer backpressure, consumer pull rate, dead-letter queue routing.
- **Consensus Group (Phase 07):** Simplified Raft-style election timer, term numbers, heartbeat tracking, quorum commit rules, and split-brain partition behavior.

### 3.2 Link & Fault Models
- **Network Link:** Base propagation delay, jitter, bandwidth/in-flight cap, and packet drop probability.
- **Fault Injectors (Time-Scheduled or Live-Triggered):**
  - `NODE_CRASH` / `NODE_RECOVER`
  - `LATENCY_SPIKE` (additive or multiplicative delay on node/link)
  - `PACKET_LOSS` (drop rate `0..1` on link)
  - `NETWORK_PARTITION` (bidirectional or asymmetric drop between node groups)
  - `TRAFFIC_BURST` (temporary RPS multiplier or hot-key skew)
  - `CACHE_FLUSH` (immediate cache invalidation)

## 4. Web Worker Protocol (`src/workers/protocol.ts`)

Communication between the main thread (`simulationStore`) and `simulation.worker.ts` uses strongly typed discriminated unions:

- **Main → Worker:** `INIT_LAB`, `PLAY`, `PAUSE`, `STEP_MS`, `SET_SPEED`, `UPDATE_PARAM`, `TRIGGER_FAULT`, `CLEAR_FAULT`, `RESET`
- **Worker → Main:** `READY`, `SNAPSHOT` (throttled visual state + active packet interpolation descriptors + latest `MetricsSample`), `OBJECTIVES_UPDATED`, `ERROR`

### Throttling & Performance Budget
- Simulation ticks run in fixed virtual batches (e.g., 50ms virtual time per step, scaled by playback speed `0.25x`–`4x`).
- Worker posts snapshots at **20 Hz** (every 50ms wall-clock) for smooth 3D interpolation and **2–5 Hz** for Recharts telemetry series updates.
- Active visual packet descriptors are capped (e.g., max 500 concurrent rendered particles via sampling/aggregation under extreme RPS) while the engine still accounts for exact aggregate counts in metrics.

## 5. Explicit Modeling Assumptions & Limitations

In accordance with SystemVerse's intellectual honesty rule, every simplified model must document its boundaries:

1. **Abstracted Protocol Stacks:** Unless a lab specifically models TCP/TLS handshakes, links model aggregate propagation + serialization delay rather than byte-level kernel socket buffers or OS context switches.
2. **Idealized Distributions:** Service times and network jitter use analytical distributions (e.g., log-normal, exponential) rather than empirical hardware traces.
3. **Scaled Visual Packet Counts:** At high simulated RPS, the 3D scene renders a representative bounded subset of packets via instancing while telemetry reflects full simulated request counts.
4. **Simplified Consensus & Storage:** Distributed consensus (Raft) and storage (B-Tree/LSM) labs model core invariants (quorums, terms, compaction/write amplification trade-offs) without replicating full disk I/O or OS page-cache internals.
5. **Not a Production Capacity Planner:** Simulation outputs are educational tools for building mental models and comparing architectural trade-offs—never substitutes for real load testing or production benchmarking.
