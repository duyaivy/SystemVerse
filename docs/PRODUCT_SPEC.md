# SystemVerse — Product Specification (`PRODUCT_SPEC.md`)

## 1. Product Vision

**SystemVerse** — *Learn Systems. Build Systems. Break Systems.*

SystemVerse is a premium interactive 3D educational platform for mastering Backend Engineering, System Design, and Distributed Systems. Instead of passive diagrams or static articles, learners inspect live 3D system topologies, adjust real engineering parameters (concurrency, timeouts, replication factor, queue depth, cache TTL, consistency quorum), inject faults (latency spikes, packet drops, partitions, cascading failures), observe deterministic telemetry, and validate understanding through structured quizzes and architecture challenges.

## 2. Target Audience & Personas

1. **Mid-Level Backend Engineer ("Minh")**
   - Knows CRUD APIs and relational basics; wants deep intuition for distributed failure modes, tail latency (p95/p99), backpressure, and consensus before senior interviews or production incidents.
2. **CS Student / Junior Engineer ("Alex")**
   - Struggles to bridge textbook theory (CAP, Raft, B-Trees, TCP congestion) with how requests actually flow through real systems. Needs visual mental models and step-by-step guided labs.
3. **Senior / Staff Engineer ("Elena")**
   - Uses real-world case studies and the Architecture Experiment Sandbox to review trade-offs, stress-test failure scenarios, and onboard teammates.

## 3. Core Learning Loop

Every learning module follows the **Learn → Build → Break → Verify** loop:

1. **Learn:** Concise mental model, key trade-offs, and explicit simulation assumptions/limitations.
2. **Build:** Inspect or configure a 3D topology (nodes, links, policies, parameters) inside the Lab Workspace.
3. **Break:** Inject controlled faults (node crash, network partition, hot-key traffic burst, cache eviction, slow downstream) and observe packet flow in 3D + synchronized time-series charts (throughput, p50/p95/p99 latency, error rate, queue depth).
4. **Verify:** Complete scenario-based objectives (e.g., *"Keep p99 latency < 120ms and error rate < 1% under 2x traffic spike"*), conceptual quizzes, and post-lab reflections saved to the learner's profile.

## 4. Curriculum Architecture (Target Scale: 96 Labs + 12 Case Studies)

### 4.1 Eight Curriculum Tracks (12 Labs Each = 96 Labs)

| Track | Code | Focus Areas | Labs |
| :--- | :--- | :--- | :---: |
| 1. Networking & Request Lifecycle | `T1` | DNS, TCP/TLS, HTTP/1.1–3, Reverse Proxy, Load Balancing, Connection Pooling, Timeouts | 12 |
| 2. API & Service Architecture | `T2` | Rate Limiting, Pagination, Idempotency, Webhooks, Auth/JWT, API Gateway, Circuit Breakers | 12 |
| 3. Caching & Content Delivery | `T3` | Cache-Aside, Write-Through/Back, LRU/LFU, Stampede/Singleflight, CDN Edge, Consistency | 12 |
| 4. Databases & Storage Internals | `T4` | B-Tree vs LSM-Tree, WAL, Indexing, Transactions & Isolation, MVCC, Sharding, Read Replicas | 12 |
| 5. Messaging, Queues & Streaming | `T5` | Message Brokers, Consumer Groups, Backpressure, Dead-Letter Queues, Outbox, Event Sourcing | 12 |
| 6. Distributed Systems & Consensus | `T6` | Clocks & Ordering, Heartbeats, Leader Election, Raft/Log Replication, Quorums, Split-Brain | 12 |
| 7. Observability & Performance | `T7` | Metrics/Logs/Traces, Tail Latency Amplification, Load Shedding, Autoscaling, Profiling | 12 |
| 8. Resilience & Chaos Engineering | `T8` | Retry Storms, Bulkheads, Graceful Degradation, Multi-Region Failover, Thundering Herds | 12 |

### 4.2 Twelve Real-World Case Studies

| # | Case Study | Key Architectural Themes |
| :-: | :--- | :--- |
| 01 | Global URL Shortener | ID generation, read-heavy caching, hot-key mitigation |
| 02 | Distributed Rate Limiter | Sliding window, Redis/token bucket, race conditions, failover |
| 03 | Social Media News Feed | Fan-out on write vs read, hybrid celebrity routing, cache invalidation |
| 04 | Real-Time Chat & Presence | WebSocket gateways, message ordering, fan-out, offline delivery |
| 05 | Payment Ledger & Checkout | Double-entry ledger, idempotency keys, saga/outbox, strict consistency |
| 06 | E-Commerce Flash Sale | Inventory locking, queue-based load leveling, oversell prevention |
| 07 | Ride-Sharing Dispatch Engine | Geospatial indexing, matching latency, state machines |
| 08 | Video Upload & Streaming Pipeline | Chunked upload, async transcoding DAG, CDN origin shield |
| 09 | Distributed Web Crawler | Politeness queues, deduplication (Bloom filters), frontier scheduling |
| 10 | Metrics & Alerting Platform | Time-series ingestion, downsampling, rollup storage, alert evaluation |
| 11 | Collaborative Document Sync | Operational transforms / CRDT concepts, conflict resolution, presence |
| 12 | Multi-Region SaaS Control Plane | Active-active vs active-passive, RPO/RTO, regional failover |

> **Delivery Note:** Content will ship incrementally across phases (starting with a vertical slice of core labs and 1 case study, then scaling via the data-driven schema in `docs/LESSON_STANDARD.md`).

## 5. Key Product Surfaces

1. **Landing & Curriculum Explorer (`/`, `/tracks`, `/case-studies`):**
   - High-craft interactive showcase, track progression map, difficulty filters, and live preview of a deterministic 3D simulation.
2. **Interactive 3D Lab Workspace (`/labs/[slug]`):**
   - **3D Viewport:** Interactive topology with animated request/packet flows, node utilization heat, queue buildup indicators, partition curtains, and camera presets (Isometric, Top-Down, Focus Node).
   - **Simulation Controls:** Play, Pause, Step Tick, Reset, Speed (`0.25x` – `4x`), Seed selector, Parameter sliders, and Fault Injection panel.
   - **Telemetry Drawer:** Synchronized Recharts panels (RPS, p50/p95/p99 latency, error %, saturation/queue depth) clearly marked as *Deterministic Simulation Output*.
   - **Guided Panel:** Lesson explanation, Model Limitations callout, Objective checklist (live pass/fail evaluation), and Quiz tab.
3. **Architecture Experiment Sandbox (`/sandbox`):**
   - Free-form mode (starting from templates) where authenticated users can tweak topologies, save snapshots, share read-only links, and compare two simulation runs side by side.
4. **Learner Dashboard (`/dashboard`):**
   - Track completion, mastered concepts, quiz history, saved experiments, and resume-last-lab shortcut.

## 6. Localization Strategy (`vi` Default + `en` Parity)

- Default launch language: **Vietnamese (`vi`)** (`DEFAULT_LOCALE = "vi"`, `<html lang="vi">`), with live **English (`en`)** switching persisted locally in the browser.
- Every UI component, route, visualizer, lesson, case study, quiz prompt, explanation, and simulation limitation notice must ship with **both `vi` and `en`** from creation (`tBi(locale, vi, en)`, `getUiDictionary(locale)`, and `src/content/learning/vi/`).
- Curriculum schemas and automated coverage audits enforce 0 translation gaps between `vi` and `en`.

## 7. Non-Functional Requirements

- **Performance:** 60 FPS target on modern desktop browsers; graceful degradation (reduced particle count, simplified shadows, 2D fallback notice) when WebGL is unavailable or on constrained GPUs.
- **Accessibility:** Full keyboard control for simulation playback/parameters, accessible telemetry tables/summaries alongside 3D canvas, `prefers-reduced-motion` support.
- **Integrity:** Never display synthetic or simulated numbers as real production benchmarks. Every lab must show a clear *"Simulation Assumptions & Limitations"* section.
- **Privacy & Safety:** Simulations run 100% locally in a browser Web Worker with zero outbound network requests.
