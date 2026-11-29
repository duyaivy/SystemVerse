export type DifficultyLevel = "beginner" | "intermediate" | "advanced";

export type FeatureMaturity = "interactive-preview" | "fixture-data" | "planned";

export interface TopologyNodeFixture {
  readonly id: string;
  readonly label: string;
  readonly kind: "client" | "load-balancer" | "service" | "cache" | "database" | "queue";
  readonly status: "healthy" | "degraded" | "failed";
  readonly x: number; // percentage 0..100 for 2D preview canvas
  readonly y: number; // percentage 0..100 for 2D preview canvas
  readonly metrics: {
    readonly rps: number;
    readonly p95LatencyMs: number;
    readonly cpuPct: number;
    readonly queueDepth: number;
    readonly errorRatePct: number;
  };
  readonly config: {
    readonly maxConcurrency: number;
    readonly timeoutMs: number;
    readonly replicas: number;
  };
}

export interface TopologyEdgeFixture {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly latencyMs: number;
  readonly status: "healthy" | "degraded" | "partitioned";
}

export interface LessonFixture {
  readonly slug: string;
  readonly trackSlug: string;
  readonly order: number;
  readonly title: string;
  readonly summary: string;
  readonly difficulty: DifficultyLevel;
  readonly estimatedMinutes: number;
  readonly labSlug: string;
  readonly keyTakeaways: readonly string[];
  readonly conceptSections: readonly {
    readonly heading: string;
    readonly body: string;
  }[];
  readonly modelLimitations: readonly string[];
}

export interface TrackFixture {
  readonly id: string;
  readonly code: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly difficulty: DifficultyLevel;
  readonly targetLabCount: number;
  readonly previewLessonsCount: number;
  readonly progressPct: number; // Fixture preview value only
}

export interface LabFixture {
  readonly slug: string;
  readonly title: string;
  readonly trackSlug: string;
  readonly trackCode: string;
  readonly difficulty: DifficultyLevel;
  readonly estimatedMinutes: number;
  readonly summary: string;
  readonly defaultSeed: number;
  readonly nodes: readonly TopologyNodeFixture[];
  readonly edges: readonly TopologyEdgeFixture[];
  readonly objectives: readonly {
    readonly id: string;
    readonly label: string;
    readonly target: string;
    readonly met: boolean;
  }[];
  readonly limitations: readonly string[];
}

export interface ChallengeFixture {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly difficulty: DifficultyLevel;
  readonly slaTarget: string;
  readonly labSlug: string;
  readonly status: "preview" | "locked-phase-03";
}

export interface ChaosScenarioFixture {
  readonly id: string;
  readonly title: string;
  readonly faultType: "network-partition" | "latency-spike" | "node-crash" | "cache-flush";
  readonly severity: "medium" | "high" | "critical";
  readonly description: string;
  readonly targetLabSlug: string;
}

export interface InterviewPromptFixture {
  readonly id: string;
  readonly title: string;
  readonly level: "L4 / Mid" | "L5 / Senior" | "L6 / Staff";
  readonly durationMinutes: number;
  readonly focusAreas: readonly string[];
  readonly prompt: string;
}

export const TRACKS: readonly TrackFixture[] = [
  {
    id: "T1",
    code: "T1",
    slug: "networking-request-lifecycle",
    title: "Networking & Request Lifecycle",
    description:
      "Trace DNS resolution, TCP/TLS handshakes, reverse proxies, load balancing algorithms, and connection pooling under load.",
    difficulty: "beginner",
    targetLabCount: 12,
    previewLessonsCount: 2,
    progressPct: 35,
  },
  {
    id: "T2",
    code: "T2",
    slug: "api-service-architecture",
    title: "API & Service Architecture",
    description:
      "Design resilient API gateways, rate limiters, idempotency keys, circuit breakers, and backpressure boundaries.",
    difficulty: "beginner",
    targetLabCount: 12,
    previewLessonsCount: 2,
    progressPct: 15,
  },
  {
    id: "T3",
    code: "T3",
    slug: "caching-content-delivery",
    title: "Caching & Content Delivery",
    description:
      "Analyze cache-aside, write-through, LRU/LFU eviction, stampede protection, and multi-tier CDN invalidation.",
    difficulty: "intermediate",
    targetLabCount: 12,
    previewLessonsCount: 2,
    progressPct: 50,
  },
  {
    id: "T4",
    code: "T4",
    slug: "databases-storage-internals",
    title: "Databases & Storage Internals",
    description:
      "Compare B-Tree vs LSM-Tree engines, WAL durability, MVCC isolation levels, sharding, and read-replica lag.",
    difficulty: "intermediate",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T5",
    code: "T5",
    slug: "messaging-queues-streaming",
    title: "Messaging, Queues & Streaming",
    description:
      "Model consumer groups, partitioned logs, outbox patterns, dead-letter queues, and queue-based load leveling.",
    difficulty: "intermediate",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T6",
    code: "T6",
    slug: "distributed-systems-consensus",
    title: "Distributed Systems & Consensus",
    description:
      "Explore logical clocks, leader election, Raft log replication, quorum reads/writes, and split-brain partitions.",
    difficulty: "advanced",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T7",
    code: "T7",
    slug: "observability-performance",
    title: "Observability & Performance",
    description:
      "Diagnose tail-latency amplification (p95/p99), saturation curves, Little's Law, and adaptive load shedding.",
    difficulty: "advanced",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T8",
    code: "T8",
    slug: "resilience-chaos-engineering",
    title: "Resilience & Chaos Engineering",
    description:
      "Contain retry storms, bulkheads, thundering herds, graceful degradation, and multi-region failover.",
    difficulty: "advanced",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
];

export const LESSONS: readonly LessonFixture[] = [
  {
    slug: "load-balancing-algorithms",
    trackSlug: "networking-request-lifecycle",
    order: 1,
    title: "Load Balancing: Round-Robin vs Least-Connections",
    summary:
      "Observe how heterogeneous backend response times cause queue skew under naive Round-Robin and how Least-Connections stabilizes p99 latency.",
    difficulty: "beginner",
    estimatedMinutes: 15,
    labSlug: "load-balancer-tail-latency",
    keyTakeaways: [
      "Round-Robin assumes homogeneous request cost and server speed.",
      "Least-Connections adapts to slow nodes and variable request durations.",
      "Active health checks prevent black-holing traffic to crashed instances.",
    ],
    conceptSections: [
      {
        heading: "Why Uniform Distribution Fails Under Skew",
        body: "When one upstream instance experiences GC pauses or noisy-neighbor CPU throttling, a stateless Round-Robin balancer continues dispatching equal RPS to it, causing unbounded queue buildup and p99 latency spikes.",
      },
      {
        heading: "Connection-Aware Routing",
        body: "Least-Connections tracks in-flight requests per backend and routes new arrivals to the instance with the fewest active connections, naturally shedding load away from degraded nodes.",
      },
    ],
    modelLimitations: [
      "Models aggregate request processing times using analytical distributions rather than kernel TCP socket buffers.",
      "Phase 01 displays static typed topology fixtures; live discrete-event execution arrives in Phase 03.",
    ],
  },
  {
    slug: "connection-pooling-timeouts",
    trackSlug: "networking-request-lifecycle",
    order: 2,
    title: "Connection Pooling & Cascading Timeouts",
    summary:
      "Understand how undersized database connection pools and missing client timeouts exhaust worker threads across upstream services.",
    difficulty: "beginner",
    estimatedMinutes: 18,
    labSlug: "load-balancer-tail-latency",
    keyTakeaways: [
      "Unbounded waits turn a slow dependency into a full service outage.",
      "Timeouts must form a decreasing budget from edge to leaf dependencies.",
    ],
    conceptSections: [
      {
        heading: "Thread & Pool Exhaustion",
        body: "If every incoming request holds a worker thread while waiting indefinitely on a stalled connection pool, throughput collapses to zero even for healthy endpoints.",
      },
    ],
    modelLimitations: [
      "Abstracts OS ephemeral port exhaustion and TLS session resumption.",
    ],
  },
  {
    slug: "rate-limiting-token-bucket",
    trackSlug: "api-service-architecture",
    order: 1,
    title: "Rate Limiting: Token Bucket vs Sliding Window",
    summary:
      "Protect downstream services from burst traffic while minimizing false-positive 429 rejections for legitimate clients.",
    difficulty: "beginner",
    estimatedMinutes: 20,
    labSlug: "api-gateway-rate-limiter",
    keyTakeaways: [
      "Token buckets permit bounded short bursts while enforcing a steady-state rate.",
      "Distributed limiters must trade off strict accuracy against coordination latency.",
    ],
    conceptSections: [
      {
        heading: "Burst Tolerance vs Strict Smoothing",
        body: "A token bucket refills at a fixed rate up to a burst capacity, allowing brief legitimate spikes without saturating downstream storage.",
      },
    ],
    modelLimitations: [
      "Does not simulate clock skew across multi-region Redis clusters in this introductory lesson.",
    ],
  },
  {
    slug: "circuit-breakers-bulkheads",
    trackSlug: "api-service-architecture",
    order: 2,
    title: "Circuit Breakers & Bulkhead Isolation",
    summary:
      "Stop retry storms from amplifying partial failures by opening circuits fast and isolating critical resource pools.",
    difficulty: "intermediate",
    estimatedMinutes: 22,
    labSlug: "api-gateway-rate-limiter",
    keyTakeaways: [
      "Fail-fast responses preserve upstream capacity during downstream brownouts.",
      "Half-open probes safely test recovery without unleashing a thundering herd.",
    ],
    conceptSections: [
      {
        heading: "State Machine: Closed → Open → Half-Open",
        body: "When rolling error rates breach a threshold, the breaker trips to Open and short-circuits calls immediately until a cooldown window allows limited probe traffic.",
      },
    ],
    modelLimitations: [
      "Uses simplified rolling window error thresholds without adaptive concurrency control.",
    ],
  },
  {
    slug: "cache-aside-and-stampedes",
    trackSlug: "caching-content-delivery",
    order: 1,
    title: "Cache-Aside & Thundering Herd Stampedes",
    summary:
      "Trigger a synchronized TTL expiry on a hot key and compare naive cache-aside against singleflight request coalescing.",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    labSlug: "cache-stampede-singleflight",
    keyTakeaways: [
      "A single expired hot key can multiply database load by 100x instantaneously.",
      "Request coalescing (singleflight) and jittered TTLs flatten origin spikes.",
    ],
    conceptSections: [
      {
        heading: "Anatomy of a Cache Stampede",
        body: "When a popular key expires, hundreds of concurrent app workers observe a cache miss simultaneously and execute identical expensive origin queries against the primary database.",
      },
    ],
    modelLimitations: [
      "Models a single hot-key partition rather than full Zipfian keyspace memory fragmentation.",
    ],
  },
  {
    slug: "lru-eviction-and-hot-keys",
    trackSlug: "caching-content-delivery",
    order: 2,
    title: "LRU Eviction & Working Set Sizing",
    summary:
      "Observe cache thrashing when the active working set exceeds available memory capacity.",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    labSlug: "cache-stampede-singleflight",
    keyTakeaways: [
      "Sequential scans can evict hot keys under strict LRU.",
      "Monitoring hit ratio alongside p99 origin latency exposes silent thrashing.",
    ],
    conceptSections: [
      {
        heading: "Working Set Cliffs",
        body: "Hit ratios often drop non-linearly once active keys exceed cache capacity, turning a 98% hit rate into sustained database saturation.",
      },
    ],
    modelLimitations: [
      "Abstracts slab allocator overhead and object serialization costs.",
    ],
  },
  {
    slug: "read-replicas-and-replication-lag",
    trackSlug: "databases-storage-internals",
    order: 1,
    title: "Primary-Replica Lag & Read-Your-Writes",
    summary:
      "Inspect how asynchronous WAL shipping introduces stale reads under write bursts and how session pinning mitigates anomalies.",
    difficulty: "intermediate",
    estimatedMinutes: 25,
    labSlug: "cache-stampede-singleflight",
    keyTakeaways: [
      "Asynchronous replicas scale reads but cannot guarantee linearizable freshness.",
      "Routing recent writers to the primary prevents user-visible stale state.",
    ],
    conceptSections: [
      {
        heading: "Replication Lag Under Heavy Writes",
        body: "When primary write throughput outpaces replica replay speed, replication lag grows monotonically and users may not see their own committed updates.",
      },
    ],
    modelLimitations: [
      "Models replication lag as a queue delay rather than disk fsync/page-cache flush cycles.",
    ],
  },
  {
    slug: "queue-backpressure-load-leveling",
    trackSlug: "messaging-queues-streaming",
    order: 1,
    title: "Queue-Based Load Leveling & Backpressure",
    summary:
      "Decouple bursty producers from bounded downstream consumers using finite queues and explicit backpressure signals.",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    labSlug: "api-gateway-rate-limiter",
    keyTakeaways: [
      "Queues absorb short spikes but cannot fix chronic under-provisioning.",
      "Bounded queues + dead-letter routing protect brokers from OOM crashes.",
    ],
    conceptSections: [
      {
        heading: "Queues Smooth Bursts, Not Sustained Overload",
        body: "If arrival rate exceeds consumer capacity for longer than the buffer window, queue depth hits its ceiling and producers must throttle or shed work.",
      },
    ],
    modelLimitations: [
      "Does not simulate broker disk segment compaction or ISR shrinking.",
    ],
  },
  {
    slug: "raft-leader-election-partitions",
    trackSlug: "distributed-systems-consensus",
    order: 1,
    title: "Raft Leader Election & Split-Brain Partitions",
    summary:
      "Partition a 5-node consensus cluster into 3+2 groups and observe quorum liveness vs minority stall.",
    difficulty: "advanced",
    estimatedMinutes: 30,
    labSlug: "raft-quorum-partition",
    keyTakeaways: [
      "A majority quorum (N/2 + 1) prevents two leaders from committing conflicting logs.",
      "The minority partition stops committing writes rather than sacrificing safety.",
    ],
    conceptSections: [
      {
        heading: "Why Quorum Intersection Guarantees Safety",
        body: "Any two majorities in a 5-node cluster overlap in at least one node, ensuring a newly elected leader always sees the highest committed term and index.",
      },
    ],
    modelLimitations: [
      "Focuses on election terms, heartbeats, and quorum commits; omits log compaction snapshots.",
    ],
  },
  {
    slug: "tail-latency-amplification",
    trackSlug: "observability-performance",
    order: 1,
    title: "Tail Latency Amplification in Fan-Out Services",
    summary:
      "See why a 1% slow backend becomes a 10% p99 degradation when an aggregator fans out to 10 parallel leaf services.",
    difficulty: "advanced",
    estimatedMinutes: 22,
    labSlug: "load-balancer-tail-latency",
    keyTakeaways: [
      "Fan-out latency is governed by the slowest leaf call, not the median.",
      "Hedged requests can cut tail latency at the cost of extra load.",
    ],
    conceptSections: [
      {
        heading: "The Math of Parallel Fan-Out",
        body: "Even if each leaf responds within SLA 99% of the time, calling 10 independent leaves yields a 1 - 0.99^10 ≈ 9.6% probability of hitting a slow response.",
      },
    ],
    modelLimitations: [
      "Assumes independent leaf latency distributions unless correlated fault injection is enabled.",
    ],
  },
  {
    slug: "retry-storms-and-backoff",
    trackSlug: "resilience-chaos-engineering",
    order: 1,
    title: "Retry Storms, Exponential Backoff & Jitter",
    summary:
      "Watch synchronized client retries keep a recovering service pinned at 100% CPU until jittered backoff and retry budgets are applied.",
    difficulty: "advanced",
    estimatedMinutes: 25,
    labSlug: "raft-quorum-partition",
    keyTakeaways: [
      "Immediate retries can multiply traffic by 3x–5x exactly when a dependency is weakest.",
      "Full jitter spreads retry waves and allows queues to drain.",
    ],
    conceptSections: [
      {
        heading: "Metastable Failures from Retry Amplification",
        body: "Once a transient spike triggers timeouts, aggressive retries sustain overload long after the original trigger ends—a classic metastable failure state.",
      },
    ],
    modelLimitations: [
      "Models aggregate retry multipliers per tier rather than individual client TCP state machines.",
    ],
  },
];

export const LABS: readonly LabFixture[] = [
  {
    slug: "load-balancer-tail-latency",
    title: "Load Balancer Tail Latency & Health Checks",
    trackSlug: "networking-request-lifecycle",
    trackCode: "T1",
    difficulty: "beginner",
    estimatedMinutes: 15,
    summary:
      "Inspect a 3-node stateless API cluster behind an L7 load balancer. Compare Round-Robin vs Least-Connections when one node degrades.",
    defaultSeed: 4201,
    nodes: [
      {
        id: "client-edge",
        label: "Traffic Generator",
        kind: "client",
        status: "healthy",
        x: 12,
        y: 50,
        metrics: { rps: 1200, p95LatencyMs: 42, cpuPct: 18, queueDepth: 0, errorRatePct: 0.2 },
        config: { maxConcurrency: 500, timeoutMs: 1000, replicas: 1 },
      },
      {
        id: "lb-primary",
        label: "L7 Load Balancer",
        kind: "load-balancer",
        status: "healthy",
        x: 36,
        y: 50,
        metrics: { rps: 1200, p95LatencyMs: 6, cpuPct: 34, queueDepth: 4, errorRatePct: 0.2 },
        config: { maxConcurrency: 2000, timeoutMs: 800, replicas: 2 },
      },
      {
        id: "api-1",
        label: "API Node A",
        kind: "service",
        status: "healthy",
        x: 68,
        y: 22,
        metrics: { rps: 450, p95LatencyMs: 28, cpuPct: 52, queueDepth: 2, errorRatePct: 0.0 },
        config: { maxConcurrency: 128, timeoutMs: 500, replicas: 1 },
      },
      {
        id: "api-2",
        label: "API Node B (GC Pause)",
        kind: "service",
        status: "degraded",
        x: 68,
        y: 50,
        metrics: { rps: 300, p95LatencyMs: 214, cpuPct: 91, queueDepth: 48, errorRatePct: 0.8 },
        config: { maxConcurrency: 128, timeoutMs: 500, replicas: 1 },
      },
      {
        id: "api-3",
        label: "API Node C",
        kind: "service",
        status: "healthy",
        x: 68,
        y: 78,
        metrics: { rps: 450, p95LatencyMs: 31, cpuPct: 55, queueDepth: 3, errorRatePct: 0.0 },
        config: { maxConcurrency: 128, timeoutMs: 500, replicas: 1 },
      },
    ],
    edges: [
      { id: "e1", from: "client-edge", to: "lb-primary", latencyMs: 4, status: "healthy" },
      { id: "e2", from: "lb-primary", to: "api-1", latencyMs: 2, status: "healthy" },
      { id: "e3", from: "lb-primary", to: "api-2", latencyMs: 18, status: "degraded" },
      { id: "e4", from: "lb-primary", to: "api-3", latencyMs: 2, status: "healthy" },
    ],
    objectives: [
      { id: "obj-1", label: "Keep cluster p95 latency under 80ms", target: "p95 <= 80ms", met: true },
      { id: "obj-2", label: "Keep 5xx error rate under 1.0%", target: "err < 1.0%", met: true },
      { id: "obj-3", label: "Isolate degraded node via health check", target: "queue <= 10", met: false },
    ],
    limitations: [
      "Phase 01 Preview: Telemetry and node states shown here are deterministic typed fixtures. Live Web Worker DES ticks and 3D R3F visualization are scheduled for Phases 03–04.",
      "Simplified L7 model omits TLS handshake overhead and OS kernel backlog queues.",
    ],
  },
  {
    slug: "cache-stampede-singleflight",
    title: "Cache Stampede & Singleflight Coalescing",
    trackSlug: "caching-content-delivery",
    trackCode: "T3",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    summary:
      "Simulate hot-key TTL expiration in a read-heavy service and observe database CPU saturation with and without request coalescing.",
    defaultSeed: 8810,
    nodes: [
      {
        id: "client-read",
        label: "Read Traffic (Hot Key)",
        kind: "client",
        status: "healthy",
        x: 10,
        y: 50,
        metrics: { rps: 3400, p95LatencyMs: 148, cpuPct: 22, queueDepth: 0, errorRatePct: 1.4 },
        config: { maxConcurrency: 1000, timeoutMs: 1200, replicas: 1 },
      },
      {
        id: "app-tier",
        label: "App Fleet",
        kind: "service",
        status: "healthy",
        x: 38,
        y: 50,
        metrics: { rps: 3400, p95LatencyMs: 142, cpuPct: 68, queueDepth: 19, errorRatePct: 1.4 },
        config: { maxConcurrency: 512, timeoutMs: 1000, replicas: 4 },
      },
      {
        id: "redis-cache",
        label: "Redis Cache",
        kind: "cache",
        status: "degraded",
        x: 70,
        y: 26,
        metrics: { rps: 3400, p95LatencyMs: 3, cpuPct: 44, queueDepth: 0, errorRatePct: 0.0 },
        config: { maxConcurrency: 4000, timeoutMs: 50, replicas: 1 },
      },
      {
        id: "pg-primary",
        label: "PostgreSQL Primary",
        kind: "database",
        status: "failed",
        x: 70,
        y: 74,
        metrics: { rps: 890, p95LatencyMs: 640, cpuPct: 99, queueDepth: 128, errorRatePct: 5.2 },
        config: { maxConcurrency: 64, timeoutMs: 800, replicas: 1 },
      },
    ],
    edges: [
      { id: "c1", from: "client-read", to: "app-tier", latencyMs: 5, status: "healthy" },
      { id: "c2", from: "app-tier", to: "redis-cache", latencyMs: 1, status: "healthy" },
      { id: "c3", from: "app-tier", to: "pg-primary", latencyMs: 12, status: "degraded" },
    ],
    objectives: [
      { id: "obj-c1", label: "Prevent DB CPU saturation (< 80%)", target: "db.cpu < 80%", met: false },
      { id: "obj-c2", label: "Maintain cache hit ratio >= 92%", target: "hit >= 92%", met: false },
    ],
    limitations: [
      "Phase 01 Preview: Static typed snapshot representing a hot-key expiry event.",
      "Abstracts Redis eviction jitter and PostgreSQL buffer pool lock contention.",
    ],
  },
  {
    slug: "api-gateway-rate-limiter",
    title: "API Gateway Token Bucket & Queue Leveling",
    trackSlug: "api-service-architecture",
    trackCode: "T2",
    difficulty: "beginner",
    estimatedMinutes: 18,
    summary:
      "Tune token bucket burst limits and bounded worker queues to absorb 3x traffic spikes without crashing downstream services.",
    defaultSeed: 3104,
    nodes: [
      {
        id: "clients",
        label: "External Clients",
        kind: "client",
        status: "healthy",
        x: 12,
        y: 50,
        metrics: { rps: 2400, p95LatencyMs: 35, cpuPct: 12, queueDepth: 0, errorRatePct: 8.5 },
        config: { maxConcurrency: 1000, timeoutMs: 1000, replicas: 1 },
      },
      {
        id: "gateway",
        label: "API Gateway (Rate Limit)",
        kind: "load-balancer",
        status: "healthy",
        x: 40,
        y: 50,
        metrics: { rps: 1800, p95LatencyMs: 5, cpuPct: 41, queueDepth: 6, errorRatePct: 0.0 },
        config: { maxConcurrency: 1500, timeoutMs: 600, replicas: 2 },
      },
      {
        id: "ingest-queue",
        label: "Bounded Queue",
        kind: "queue",
        status: "degraded",
        x: 68,
        y: 50,
        metrics: { rps: 1800, p95LatencyMs: 24, cpuPct: 58, queueDepth: 64, errorRatePct: 0.0 },
        config: { maxConcurrency: 256, timeoutMs: 2000, replicas: 1 },
      },
    ],
    edges: [
      { id: "r1", from: "clients", to: "gateway", latencyMs: 6, status: "healthy" },
      { id: "r2", from: "gateway", to: "ingest-queue", latencyMs: 2, status: "healthy" },
    ],
    objectives: [
      { id: "obj-r1", label: "Keep queue depth below 80% capacity", target: "queue < 80", met: true },
      { id: "obj-r2", label: "Zero 5xx crashes on downstream workers", target: "5xx == 0%", met: true },
    ],
    limitations: [
      "Phase 01 Preview: Static fixture state. Live token refill simulation ships in Phase 03.",
    ],
  },
  {
    slug: "raft-quorum-partition",
    title: "Raft Leader Election & Network Partition",
    trackSlug: "distributed-systems-consensus",
    trackCode: "T6",
    difficulty: "advanced",
    estimatedMinutes: 30,
    summary:
      "Split a 5-node Raft cluster across a network partition and inspect term progression, quorum commits, and minority isolation.",
    defaultSeed: 9001,
    nodes: [
      {
        id: "raft-1",
        label: "Node 1 (Leader · T4)",
        kind: "database",
        status: "healthy",
        x: 24,
        y: 25,
        metrics: { rps: 420, p95LatencyMs: 19, cpuPct: 48, queueDepth: 3, errorRatePct: 0.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-2",
        label: "Node 2 (Follower · T4)",
        kind: "database",
        status: "healthy",
        x: 24,
        y: 55,
        metrics: { rps: 420, p95LatencyMs: 14, cpuPct: 38, queueDepth: 1, errorRatePct: 0.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-3",
        label: "Node 3 (Follower · T4)",
        kind: "database",
        status: "healthy",
        x: 24,
        y: 82,
        metrics: { rps: 420, p95LatencyMs: 16, cpuPct: 39, queueDepth: 2, errorRatePct: 0.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-4",
        label: "Node 4 (Isolated · T3)",
        kind: "database",
        status: "failed",
        x: 74,
        y: 35,
        metrics: { rps: 0, p95LatencyMs: 0, cpuPct: 12, queueDepth: 0, errorRatePct: 100.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-5",
        label: "Node 5 (Isolated · T3)",
        kind: "database",
        status: "failed",
        x: 74,
        y: 68,
        metrics: { rps: 0, p95LatencyMs: 0, cpuPct: 14, queueDepth: 0, errorRatePct: 100.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
    ],
    edges: [
      { id: "q1", from: "raft-1", to: "raft-2", latencyMs: 3, status: "healthy" },
      { id: "q2", from: "raft-1", to: "raft-3", latencyMs: 4, status: "healthy" },
      { id: "q3", from: "raft-1", to: "raft-4", latencyMs: 999, status: "partitioned" },
      { id: "q4", from: "raft-1", to: "raft-5", latencyMs: 999, status: "partitioned" },
    ],
    objectives: [
      { id: "obj-q1", label: "Majority partition commits writes cleanly", target: "quorum >= 3/5", met: true },
      { id: "obj-q2", label: "Zero split-brain commits on minority side", target: "conflicts == 0", met: true },
    ],
    limitations: [
      "Phase 01 Preview: Static partition fixture. Deterministic Raft consensus engine arrives in Phase 07.",
      "Simplified Raft model omits log compaction snapshots and membership changes.",
    ],
  },
];

export const CHALLENGES: readonly ChallengeFixture[] = [
  {
    id: "ch-01",
    title: "Survive a 5x Flash Sale Spike",
    category: "Caching & Queues",
    difficulty: "intermediate",
    slaTarget: "p99 < 150ms · err < 0.5%",
    labSlug: "cache-stampede-singleflight",
    status: "preview",
  },
  {
    id: "ch-02",
    title: "Eliminate Tail Latency Under Noisy Neighbor",
    category: "Networking",
    difficulty: "beginner",
    slaTarget: "p95 < 60ms · 0 timeouts",
    labSlug: "load-balancer-tail-latency",
    status: "preview",
  },
  {
    id: "ch-03",
    title: "Zero Split-Brain During Regional Partition",
    category: "Distributed Consensus",
    difficulty: "advanced",
    slaTarget: "0 stale commits · RPO = 0",
    labSlug: "raft-quorum-partition",
    status: "locked-phase-03",
  },
];

export const CHAOS_SCENARIOS: readonly ChaosScenarioFixture[] = [
  {
    id: "chaos-01",
    title: "Asymmetric Network Partition (AZ-East Isolated)",
    faultType: "network-partition",
    severity: "critical",
    description:
      "Drop 100% of inter-AZ packets between primary quorum and 2 isolated replicas for 45 virtual seconds.",
    targetLabSlug: "raft-quorum-partition",
  },
  {
    id: "chaos-02",
    title: "Synchronized Hot-Key Cache Flush",
    faultType: "cache-flush",
    severity: "high",
    description:
      "Invalidate top 1% hottest keys simultaneously under 3,400 RPS read traffic to test origin shield protection.",
    targetLabSlug: "cache-stampede-singleflight",
  },
  {
    id: "chaos-03",
    title: "Downstream 400ms Tail Latency Injection",
    faultType: "latency-spike",
    severity: "medium",
    description:
      "Inject bimodal 400ms GC pauses on 33% of API nodes to observe Round-Robin queue amplification.",
    targetLabSlug: "load-balancer-tail-latency",
  },
];

export const INTERVIEW_PROMPTS: readonly InterviewPromptFixture[] = [
  {
    id: "int-01",
    title: "Design a Global URL Shortener (100k Read RPS)",
    level: "L4 / Mid",
    durationMinutes: 45,
    focusAreas: ["ID Generation", "Read-Heavy Caching", "Hot-Key Mitigation"],
    prompt:
      "Design a low-latency URL shortener with custom aliases, analytics counters, and 99.99% read availability.",
  },
  {
    id: "int-02",
    title: "Design a Distributed Rate Limiter",
    level: "L5 / Senior",
    durationMinutes: 45,
    focusAreas: ["Token Bucket", "Race Conditions", "Fail-Open vs Fail-Closed"],
    prompt:
      "Build an API gateway rate limiter enforcing per-tenant quotas across 12 edge PoPs with sub-5ms overhead.",
  },
  {
    id: "int-03",
    title: "Design a Strongly Consistent Payment Ledger",
    level: "L6 / Staff",
    durationMinutes: 60,
    focusAreas: ["Double-Entry Ledger", "Idempotency Keys", "Outbox / Saga"],
    prompt:
      "Architect a multi-currency ledger guaranteeing zero double-charges under retries and partial downstream failures.",
  },
];

export function getTrackBySlug(slug: string): TrackFixture | undefined {
  return TRACKS.find((t) => t.slug === slug);
}

export function getLessonsByTrackSlug(trackSlug: string): readonly LessonFixture[] {
  return LESSONS.filter((l) => l.trackSlug === trackSlug).sort((a, b) => a.order - b.order);
}

export function getLessonBySlugs(
  trackSlug: string,
  lessonSlug: string,
): LessonFixture | undefined {
  return LESSONS.find((l) => l.trackSlug === trackSlug && l.slug === lessonSlug);
}

export function getLabBySlug(slug: string): LabFixture | undefined {
  return LABS.find((l) => l.slug === slug);
}
