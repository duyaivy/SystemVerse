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
- The min-heap orders events by `(executeAtMs ASC, priority ASC, seqId ASC)`, guaranteeing deterministic tie-breaking across all JS engines.

### 2.2 Seeded Randomness
- All stochastic distributions (inter-arrival Poisson/exponential jitter, network latency log-normal spread, probabilistic packet loss, cache hit/miss sampling) draw exclusively from `SeededPRNG` (Mulberry32).
- `Math.random()` and `Date.now()` are forbidden inside `src/engine/`.

## 3. Core Building Blocks

### 3.1 Node Models (Phase 02 Baseline & Phase 07 Extensions)
- **Traffic Generator (`client`):** Emits requests following constant, Poisson, burst, or step arrival profiles with explicit timeout budgets.
- **Load Balancer (`load_balancer`):** Supports Round-Robin, Smooth Weighted Round-Robin, Seeded Random, Least-Connections (live active + queued + inbound transit load), and Consistent Hashing (`consistent_hash` over FNV-1a + Murmur3 `fmix32`) routing with configurable periodic health checks.
- **Stateless Service (`app_server`):** Finite concurrency pool (`maxConcurrency`), bounded FIFO queue (`maxQueueDepth`), service time distribution, timeout/cancellation, and optional rate limiting (`fixed_window` or `token_bucket`).
- **Cache (`cache`):** Supports either probabilistic hit/miss mode or stateful `DeterministicCacheStore` (`LRU`, `LFU`, `FIFO` eviction policies, virtual-clock `TTL` expiry, `cache_aside`, `read_through`, `write_through`, `write_back` buffered flush & crash loss tracking, `singleflight` request coalescing across overlapping misses, and null-sentinel `penetrationFilter`).
- **Database (`database`):** Read/write latency sampling, finite connection concurrency (`connectionPoolSize` modeling), bounded FIFO wait queue, and asynchronous replication lag tracking (`replicaLagMs`, `staleReads`, `REPLICA_LAG_STALE_READ` events).
- **API Gateway (`api_gateway`):** Rate limiting, concurrency/queue enforcement, and downstream routing.
- **Message Queue (`message_queue`) & Worker (`worker`):** Bounded producer buffer with backpressure signaling and downstream worker pool consumption.
- **External Service (`external_service`):** Configurable processing latency, concurrency limits, and probabilistic downstream failure injection.
- **Consensus Group (Phase 07):** Simplified Raft-style election timer, term numbers, heartbeat tracking, quorum commit rules, and split-brain partition behavior.

### 3.2 Link & Fault Models
- **Network Connection (`NetworkConnectionDefinition`):** Base propagation delay, jitter, max in-flight backpressure cap, and packet loss probability.
- **Fault Injectors (Time-Scheduled or Live-Triggered):**
  - `NODE_CRASH` / `NODE_RECOVER`
  - `LINK_PARTITION` / `LINK_RECOVER`
  - `LATENCY_SPIKE` / `CLEAR_LATENCY_SPIKE` (node or link)
  - `PACKET_LOSS` (drop rate `0..1` on link)
  - `TRAFFIC_MULTIPLIER` (runtime arrival rate scaling)

## 4. Web Worker Protocol (`src/workers/protocol.ts`)

Communication between the main thread (`SimulationWorkerClient` / UI stores) and `simulation.worker.ts` (backed by `SimulationWorkerController`) uses strongly typed discriminated unions:

- **Main → Worker (`WorkerCommand`):** `INIT`, `PLAY`, `PAUSE`, `STEP_MS`, `STEP_EVENT`, `SET_SPEED`, `RESET`, `INJECT_FAULT`, `SCHEDULE_FAULT`, `GET_SNAPSHOT`
- **Worker → Main (`WorkerEvent`):** `READY`, `SNAPSHOT_BATCH`, `EVENT_BATCH`, `STATUS_CHANGED`, `ERROR`

### Throttling, Buffering & Frame-Rate Independence
- Simulation ticks advance **pure virtual time** (`wallElapsed * speed`, capped at `maxVirtualAdvancePerBatchMs = 250ms` per batch) decoupled completely from `requestAnimationFrame` or display refresh rate.
- Outbound snapshots are throttled (`snapshotThrottleMs = 50ms`, ~20 Hz) and outbound domain events are bounded (`maxBufferedEvents = 250`, tracking dropped counts on overflow).
- Active visual packet descriptors in `SimulationSnapshot.activePackets` are capped (`maxSnapshotPackets = 500`) while metrics count every simulated request without sampling loss.

## 5. Rolling Windows, Percentiles & Conservation Invariants (`src/engine/metrics.ts`)

- **Rolling Window RPS (`rollingWindowMs`, default `5000ms`):** Incoming and completed rates count events in `[max(0, nowMs - rollingWindowMs), nowMs]` divided by `min(nowMs, rollingWindowMs) / 1000` seconds when `nowMs > 0` (`0` when `nowMs === 0`).
- **Latency Percentiles (`p50`, `p95`, `p99`):** Computed using NIST R-7 linear interpolation over a bounded FIFO sample reservoir (`maxLatencySamples = 10,000`) of successful completions.
- **Conservation of Requests:** Every emitted request transitions at most once to a terminal outcome (`succeeded`, `failed`, `rejected`, or `timed_out`), preserving `totalRequests === successfulRequests + failedRequests + rejectedRequests + timeoutCount + activeRequests` at all virtual timestamps.

## 6. Explicit Modeling Assumptions & Limitations

In accordance with SystemVerse's intellectual honesty rule, every simplified model must document its boundaries:

1. **Abstracted Protocol Stacks:** Unless a lab specifically models TCP/TLS handshakes, links model aggregate propagation + serialization delay rather than byte-level kernel socket buffers or OS context switches.
2. **Idealized Distributions:** Service times and network jitter use analytical distributions (e.g., normal, log-normal, exponential) rather than empirical hardware traces.
3. **Modeled Resource Utilization:** Node utilization (`modeledUtilization = activeRequests / maxConcurrency`) is a concurrency-occupancy estimate rather than host OS CPU/memory telemetry.
4. **Scaled Visual Packet Counts:** At high simulated RPS, the 3D scene renders a representative bounded subset of packets via instancing while telemetry reflects full simulated request counts.
5. **Simplified Consensus & Storage:** Distributed consensus (Raft) and storage (B-Tree/LSM) labs model core invariants (quorums, terms, compaction/write amplification trade-offs) without replicating full disk I/O or OS page-cache internals.
6. **Not a Production Capacity Planner:** Simulation outputs are educational tools for building mental models and comparing architectural trade-offs—never substitutes for real load testing or production benchmarking.
