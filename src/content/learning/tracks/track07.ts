import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_07_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 49. Monolith vs Microservices
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-49-monolith-vs-microservices",
    slug: "monolith-vs-microservices",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 49,
    order: 1,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: [
      "t1-01-client-server-architecture",
      "t2-10-horizontal-scaling",
    ],
    tags: ["microservices", "modular-monolith", "latency-amplification", "rpc", "conways-law"],
    title: "Monolith vs Microservices",
    subtitle: "In-process function calls vs. multi-hop RPC chains and independent failure domains",
    summary:
      "Compare modular monoliths against distributed microservices by measuring how serial network hops, per-hop tail latency, and downstream slowdowns compound across multi-service call graphs.",
    learningObjectives: [
      "Contrast in-memory method calls inside a modular monolith against serialized network RPC hops across service boundaries.",
      "Measure how a single degraded downstream microservice (`inventory-svc`) inflates end-to-end p95 latency and queues upstream callers (`orders-svc`, `gateway-mesh`).",
      "Evaluate organizational scaling (Conway's Law), deployment independence, and operational overhead before splitting a monolith.",
    ],
    theorySections: [
      {
        id: "ms-monolith-vs-distributed-boundaries",
        heading: "In-Process Calls vs. Networked Service Boundaries",
        summary:
          "A modular monolith keeps domain boundaries in memory (~nanoseconds), whereas microservices turn module calls into fallible RPCs (~milliseconds).",
        body: "In a well-structured **modular monolith**, Orders, Inventory, and Ledger modules share a single deployable process and communicate via strongly typed in-memory calls and local database transactions. Latency between modules is nanoseconds, partial network failure between modules is impossible, and refactoring across domains happens inside one IDE and repository. Splitting those modules into **microservices** grants each team an independent release pipeline, runtime stack, and bounded database (`ledger-db`), but replaces reliable local function calls with network serialization, connection pools, service discovery, and distributed failure modes. Every hop (`client-edge -> gateway-mesh -> orders-svc -> inventory-svc -> ledger-db`) adds wire latency, queuing delay, and another potential bottleneck.",
        keyPoints: [
          "Modular monoliths enforce logical domain separation without paying distributed-systems tax on day one.",
          "Microservices trade low-latency in-process reliability for independent deployment cadence, fault isolation, and per-service scaling.",
          "Crossing a network boundary introduces serialization overhead, timeouts, partial failures, and eventual consistency across separate databases.",
        ],
      },
      {
        id: "ms-tail-latency-compounding",
        heading: "Serial Hop Compounding and Cascading Slowdowns",
        summary:
          "When services call each other synchronously in sequence, downstream tail latency cascades backward through every upstream thread pool.",
        body: "In a 4-hop synchronous request chain (`gateway-mesh -> orders-svc -> inventory-svc -> ledger-db`), total response time equals the sum of every hop's network transit, queue wait, and service processing time. If `inventory-svc` degrades from 14 ms to 95 ms mean latency (with 8 concurrency slots, dropping its effective capacity from ~570 RPS down to ~84 RPS), incoming 120 RPS traffic quickly saturates `inventory-svc`, backs up `orders-svc`, and pushes end-to-end p95 latency well above 90 ms—eventually causing timeouts even though `gateway-mesh` and `ledger-db` themselves are healthy. Worse, if one node crashes in a rigid synchronous chain without fallbacks or async decoupling, end-to-end availability multiplies downward (`A_total = A_1 * A_2 * ... * A_n`).",
        keyPoints: [
          "Serial synchronous chains multiply failure probability and add latency across every hop.",
          "Upstream services waiting on a slow downstream (`inventory-svc`) hold concurrency slots idle, risking cascading saturation.",
          "Start with a modular monolith until team coordination bottlenecks, asymmetric scaling, or strict isolation justify splitting.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "ms-monolith-vs-microservices",
      defaultSeed: 5049,
      initialRps: 120,
      controls: {
        rpsRange: [40, 200, 20],
        presetsRps: [60, 120, 180],
        allowDownstreamFailureToggle: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 90,
        maxErrorRate: 0.03,
      },
      accentMetricLabel: "Multi-Hop p95 Latency",
    },
    guidedSteps: [
      {
        id: "ms-step-1",
        title: "Observe Downstream Degradation Across the Call Chain",
        instruction:
          "Start the simulation at the default 120 RPS with Downstream Failure set to INJECTED (`inventory-svc` running at ~95 ms mean latency).",
        recommendedAction:
          "Run the simulation and watch `inventory-svc` queue depth climb while Multi-Hop p95 Latency spikes well past 90 ms.",
        observationPrompt:
          "Notice that `orders-svc` and `ledger-db` look healthy individually, yet `inventory-svc` (8 slots / 95 ms ≈ 84 RPS capacity) bottlenecks the entire 120 RPS chain.",
      },
      {
        id: "ms-step-2",
        title: "Restore Healthy Downstream Latency",
        instruction:
          "Toggle Downstream Failure from INJECTED to HEALTHY so `inventory-svc` returns to ~14 ms mean latency, then reset metrics.",
        recommendedAction:
          "Click Downstream Failure -> HEALTHY, click Reset, and let 30+ requests settle at 120 RPS.",
        observationPrompt:
          "Observe Multi-Hop p95 Latency drop comfortably below 90 ms with near-zero errors across all four hops.",
      },
      {
        id: "ms-step-3",
        title: "Test Single-Hop Crash Blast Radius",
        instruction:
          "Crash `inventory-svc` using the Node Crash toggle to observe how a single failed synchronous dependency affects the entire request path.",
        recommendedAction:
          "Toggle Node Crash on `inventory-svc`, observe error rate jump to 100%, then recover it.",
        observationPrompt:
          "Every synchronous hop without redundancy or asynchronous fallback acts as a single point of failure for the end-to-end call.",
      },
    ],
    experiments: [
      {
        id: "ms-exp-saturation-knee",
        title: "Comparing 60 RPS vs 120 RPS Under Degraded Inventory",
        hypothesis:
          "With Downstream Failure INJECTED (`inventory-svc` capacity ~84 RPS), 60 RPS stays below saturation while 120 RPS triggers sustained queue buildup and timeouts.",
        controlsToAdjust: [
          "Downstream Failure -> INJECTED",
          "Compare RPS -> 60 vs 120",
        ],
        expectedObservation:
          "At 60 RPS requests trickle through with ~130 ms latency (still above a 90 ms SLA), whereas 120 RPS overflows `inventory-svc` queue capacity.",
        takeaway:
          "Even when a degraded microservice does not crash outright, higher per-request service time lowers its RPS capacity proportionally (`Capacity = Concurrency / MeanLatency`).",
      },
      {
        id: "ms-exp-healthy-ceiling",
        title: "End-to-End Headroom When Every Hop Is Healthy",
        hypothesis:
          "With Downstream Failure set to HEALTHY, raising traffic from 120 RPS to 180 RPS keeps p95 latency under 90 ms because every hop has >400 RPS capacity.",
        controlsToAdjust: [
          "Downstream Failure -> HEALTHY",
          "Compare RPS -> 120 vs 180",
        ],
        expectedObservation:
          "All four hops maintain shallow queues and sub-90 ms p95 latency at both 120 and 180 RPS.",
        takeaway:
          "Healthy microservices scale smoothly when each hop stays fast, but every added synchronous hop narrows your total latency budget.",
      },
    ],
    challenge: {
      id: "ms-challenge-multi-hop-sla",
      title: "Restore Multi-Hop Microservice SLA",
      prompt:
        "Resolve the downstream degradation on `inventory-svc` and keep all services online so at least 30 requests settle with Multi-Hop p95 Latency <= 90 ms and Error Rate <= 3%.",
      hints: [
        "Toggle Downstream Failure from INJECTED to HEALTHY so `inventory-svc` recovers from 95 ms to 14 ms latency.",
        "Ensure no node (`gateway-mesh`, `orders-svc`, `inventory-svc`, `ledger-db`) is crashed, and reset metrics after fixing the fault.",
      ],
      successMessage:
        "Multi-hop SLA restored! With `inventory-svc` healthy, the 4-hop service chain settles smoothly below 90 ms p95.",
    },
    nodeExplanations: [
      {
        nodeId: "gateway-mesh",
        label: "Edge Proxy",
        role: "Entry proxy (`api_gateway`, 16 slots, 5 ms fixed overhead) terminating external traffic and forwarding requests to `orders-svc`.",
        healthyBehavior:
          "Forwards incoming 120 RPS smoothly with minimal queueing (~5 ms overhead).",
        failureMode:
          "If crashed or exhausted by slow upstream connections, all client traffic fails immediately at the edge.",
        tuningTip:
          "Enforce tight edge request deadlines (`requestTimeoutMs`) so stalled downstream chains do not pin gateway connections indefinitely.",
      },
      {
        nodeId: "orders-svc",
        label: "Orders Svc",
        role: "Upstream domain service (8 slots, ~12 ms mean latency) orchestrating order validation before calling `inventory-svc` synchronously.",
        healthyBehavior:
          "Processes order validation rapidly (~660 RPS theoretical ceiling) and dispatches downstream inventory checks without backing up.",
        failureMode:
          "In a synchronous architecture, any crash or latency spike in `inventory-svc` directly stalls or fails `orders-svc` requests.",
        tuningTip:
          "Keep synchronous call chains shallow (1–2 hops max) and move non-critical work to asynchronous queues.",
      },
      {
        nodeId: "inventory-svc",
        label: "Inventory Svc",
        role: "Downstream stock service (8 slots, 14 ms healthy vs. 95 ms degraded) sitting on the critical checkout path before `ledger-db`.",
        healthyBehavior:
          "Verifies and reserves inventory in ~14 ms, keeping end-to-end p95 latency well below 90 ms.",
        failureMode:
          "When Downstream Failure is INJECTED (95 ms latency), capacity drops to ~84 RPS, overflowing its 32-slot queue and causing cascading tail latency.",
        tuningTip:
          "Avoid deep synchronous dependencies on volatile downstream services—use local read caches, bulkheads, or event-driven reservations.",
      },
      {
        nodeId: "ledger-db",
        label: "Service DB",
        role: "Dedicated per-service database (8 slots, 8 ms constant latency) enforcing bounded data ownership for inventory/order state.",
        healthyBehavior:
          "Commits localized ACID writes in ~8 ms without sharing tables across external services.",
        failureMode:
          "If crashed, `inventory-svc` cannot commit state, failing upstream calls; in microservices, cross-service joins cannot fall back to this DB.",
        tuningTip:
          "Keep each service's database strictly private (`database-per-service`) so schema changes never break another team's deploys.",
      },
    ],
    quiz: [
      {
        id: "ms-q1",
        conceptTag: "monolith-vs-microservices",
        question:
          "Why does splitting a single-process modular monolith into 4 chained microservices often *increase* p95 latency even when each service runs fast code?",
        options: [
          {
            id: "a",
            text: "In-process function calls (~nanoseconds) are replaced by network hops, serialization/deserialization, proxy routing, and compounded per-hop queueing delays.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Microservices are prohibited from using persistent TCP connection pools.",
            whyWrong: "Microservices routinely use persistent HTTP/2 or gRPC connection pools, yet network transit and serialization remain orders of magnitude slower than memory calls.",
          },
          {
            id: "c",
            text: "Relational databases refuse SQL queries originating from containers.",
            whyWrong: "Databases treat local and containerized TCP clients identically.",
          },
          {
            id: "d",
            text: "Microservices always eliminate the need for database indexes.",
            whyWrong: "Every service's database still depends on proper indexing for query performance.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Crossing process and network boundaries adds serialization, network RTT, proxy hops, and independent queue variance that stack along synchronous call paths.",
      },
      {
        id: "ms-q2",
        conceptTag: "availability-math",
        question:
          "If a checkout request calls 4 independent microservices synchronously in sequence, and each service has 99.9% availability, what happens to end-to-end availability?",
        options: [
          {
            id: "a",
            text: "End-to-end availability drops to 0.999^4 ≈ 99.6%, meaning 4x more monthly downtime budget is consumed unless fallbacks or async decoupling are used.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Availability rises to 99.99% because four services share the workload.",
            whyWrong: "Serial dependencies multiply failure probabilities rather than adding redundancy.",
          },
          {
            id: "c",
            text: "Availability stays strictly at 99.9% regardless of chain depth.",
            whyWrong: "Only parallel redundant replicas raise availability; serial mandatory hops lower it.",
          },
          {
            id: "d",
            text: "Availability becomes 0% unless Two-Phase Commit is enabled.",
            whyWrong: "2PC is an atomic commit protocol and actually lowers availability further by blocking on coordinator crashes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "For serial mandatory dependencies, total availability is the product of each hop's availability (`0.999^4 ≈ 0.996`), turning three-nines components into roughly two-and-a-half-nines end-to-end.",
      },
      {
        id: "ms-q3",
        conceptTag: "modular-monolith",
        question:
          "When is a **modular monolith** strongly preferable to starting with 12 microservices on day one?",
        options: [
          {
            id: "a",
            text: "When a small team is still discovering domain boundaries and needs fast cross-module refactoring, local ACID transactions, and low operational overhead.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When two teams actively need different programming languages and independent 50-deploys-per-day pipelines for isolated high-scale subsystems.",
            whyWrong: "Organizational autonomy and asymmetric scaling are precisely where microservices shine.",
          },
          {
            id: "c",
            text: "When the team wants to prevent any module from ever using SQL transactions.",
            whyWrong: "Modular monoliths make local ACID transactions effortless compared to distributed microservices.",
          },
          {
            id: "d",
            text: "When every endpoint requires 15 separate Kubernetes deployments to render one HTML page.",
            whyWrong: "Unnecessary deployment fragmentation is an anti-pattern, not a monolith benefit.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Extracting the wrong microservice boundaries early locks in expensive network APIs and distributed data headaches; a clean modular monolith lets boundaries stabilize first.",
      },
      {
        id: "ms-q4",
        conceptTag: "capacity-math",
        question:
          "In the simulation, `inventory-svc` has 8 concurrency slots. When a downstream fault raises its mean latency from 14 ms to 95 ms, what happens to its sustainable RPS ceiling?",
        options: [
          {
            id: "a",
            text: "By Little's Law (`RPS = Concurrency / Latency`), capacity plunges from ~571 RPS (`8 / 0.014s`) to ~84 RPS (`8 / 0.095s`), saturating at 120 RPS.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Capacity doubles because slow requests give TCP buffers more time to batch.",
            whyWrong: "Holding concurrency slots longer reduces throughput proportionally.",
          },
          {
            id: "c",
            text: "Capacity stays fixed at 1,000 RPS regardless of service processing time.",
            whyWrong: "Bounded concurrency (`maxConcurrency = 8`) directly ties throughput ceiling to service time.",
          },
          {
            id: "d",
            text: "`orders-svc` automatically executes `inventory-svc` SQL queries locally instead.",
            whyWrong: "Upstream services do not bypass service boundaries to query another service's private DB.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Little's Law (`L = λW`) explains why latency spikes trigger capacity collapse: 8 slots taking 95 ms each can finish at most `8 / 0.095 ≈ 84` requests per second.",
      },
      {
        id: "ms-q5",
        conceptTag: "database-per-service",
        question:
          "Why is sharing a single database schema with cross-service foreign-key joins between `orders-svc` and `inventory-svc` considered a microservices anti-pattern?",
        options: [
          {
            id: "a",
            text: "It creates a 'distributed monolith': teams cannot deploy schema changes or scale databases independently without breaking another service's queries.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "SQL databases forbid more than one application server from opening TCP connections.",
            whyWrong: "Databases allow multiple clients; the issue is tight schema coupling across service ownership.",
          },
          {
            id: "c",
            text: "Foreign keys disable B-Tree index usage on primary keys.",
            whyWrong: "Foreign keys do not disable primary key indexes.",
          },
          {
            id: "d",
            text: "Shared tables automatically convert REST calls into gRPC streams.",
            whyWrong: "Shared DB tables have nothing to do with RPC transport protocols.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Independent deployability—the central promise of microservices—breaks down immediately if two services remain tightly coupled to the same database tables.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Shopify Core (Modular Monolith)",
        scenario:
          "Shopify intentionally keeps its massive Rails commerce core inside a strictly modularized monolith enforced by Packwerk boundaries rather than hundreds of tiny RPC services.",
        whyItFits:
          "Checkout, cart, and merchant admin workflows benefit from fast in-process calls, shared ACID transactions, and unified tooling while maintaining clear team boundaries.",
      },
      {
        system: "Amazon & Netflix Domain Extraction",
        scenario:
          "High-growth teams split video encoding, recommendations, billing, and streaming playback into autonomous microservices owned by two-pizza teams.",
        whyItFits:
          "Different subsystems have wildly different compute profiles (GPU transcoding vs. edge metadata reads) and independent release velocities.",
      },
    ],
    tradeOffs: {
      pros: [
        "Microservices enable independent team deployments, polyglot runtimes, granular scaling of hot services, and isolated fault/security boundaries.",
        "Modular monoliths avoid network serialization overhead, distributed transactions, and multi-repo deployment complexity.",
      ],
      cons: [
        "Microservices multiply operational complexity (tracing, service discovery, schema contracts, distributed sagas) and compound tail latency across RPC hops.",
        "Monoliths eventually suffer blast-radius coupling, build/deploy contention at large org scale (50+ engineers), and coarse whole-app scaling.",
      ],
      useWhen:
        "Adopt microservices when organizational scaling, independent release cadence, or sharply divergent resource profiles outweigh distributed-systems complexity.",
      avoidWhen:
        "Splitting a small early-stage product into dozens of services before domain boundaries are clear—build a modular monolith first.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model represents a 4-hop synchronous chain (`gateway-mesh -> orders-svc -> inventory-svc -> ledger-db`) with constant 3–4 ms per-link network transit.",
        "Fault injection directly toggles `inventory-svc` processing mean from 14 ms to 95 ms without modeling adaptive client-side circuit breakers.",
      ],
      limitations: [
        "Does not simulate parallel fan-out scatter-gather calls (where total latency equals `max(hop_i)` rather than `sum(hop_i)`) or distributed tracing overhead.",
        "Monolith baseline is contrasted conceptually rather than simulated as a separate collapsible single-node topology in this preset.",
      ],
      disclaimer:
        "Real microservice latency depends heavily on payload size, TLS/HTTP2 reuse, cross-AZ hops, and whether calls run sequentially or concurrently.",
    },
    glossaryTermIds: ["tail-latency", "api-gateway", "service-discovery"],
    references: [
      {
        id: "ref-fowler-monolith-first",
        title: "MonolithFirst & Microservices Trade-Offs",
        source: "Martin Fowler, martinfowler.com (2015)",
        url: "https://martinfowler.com/bliki/MonolithFirst.html",
        kind: "documentation",
        note: "Explains why successful microservice architectures almost always evolve out of a well-bounded monolith rather than starting fragmented.",
      },
      {
        id: "ref-newman-building-microservices",
        title: "Building Microservices (2nd Edition) — Chapter 1 & 2",
        source: "Sam Newman, O'Reilly Media (2021)",
        kind: "book",
        note: "Authoritative guide on independent deployability, modular monoliths, Conway's Law, and database-per-service ownership.",
      },
    ],
  },

  // =========================================================================
  // 50. API Gateway
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-50-api-gateway",
    slug: "api-gateway",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 50,
    order: 2,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t7-49-monolith-vs-microservices"],
    tags: ["api-gateway", "reverse-proxy", "rate-limiting", "edge-routing", "cross-cutting"],
    title: "API Gateway",
    subtitle: "Centralized edge admission, rate limiting, and path routing for backend services",
    summary:
      "Inspect how an API Gateway centralizes cross-cutting edge concerns—TLS termination, authentication, rate limiting, and backend routing—so internal microservices stay focused on domain logic while avoiding edge bottlenecks.",
    learningObjectives: [
      "Identify cross-cutting concerns best terminated at an API Gateway (TLS, JWT auth, rate limiting, request routing) vs. domain logic owned by microservices.",
      "Observe how a 130 RPS gateway rate limiter (`edge-gateway`) sheds excess 180 RPS load via HTTP 429 before it saturates `catalog-svc` and `checkout-svc`.",
      "Compare rate-limiter algorithms (`token_bucket`, `leaky_bucket`, `fixed_window`, `sliding_window`) and backend routing policies at the gateway.",
    ],
    theorySections: [
      {
        id: "gw-edge-responsibilities",
        heading: "Why Place an API Gateway at the Edge?",
        summary:
          "An API Gateway provides a single unified entrypoint that enforces security, rate limits, and routing without duplicating boilerplate in every service.",
        body: "If mobile apps and web clients called 30 internal microservices directly, every service would have to expose public TLS endpoints, parse JWT/OAuth tokens identically, enforce per-tenant rate limits, handle CORS, and break clients whenever internal service topologies changed. Placing an **API Gateway** (`edge-gateway`) at the perimeter solves this cleanly: external clients send requests to one stable host, and the gateway terminates TLS, authenticates callers, enforces rate-limit quotas, and routes paths (`/catalog/* -> catalog-svc`, `/checkout/* -> checkout-svc`) over private networking. In Backend-for-Frontend (BFF) variants, separate gateways tailor payloads specifically for mobile vs. web clients.",
        keyPoints: [
          "Centralizes cross-cutting edge policies (auth, rate limiting, WAF, TLS, telemetry) once at the perimeter.",
          "Decouples public client API contracts from internal service refactoring and instance scaling.",
          "Protects fragile downstream services (`catalog-svc`, `checkout-svc`) from unauthenticated or abusive traffic bursts.",
        ],
      },
      {
        id: "gw-rate-limiting-and-bottleneck-risk",
        heading: "Admission Control vs. Gateway Sprawl Anti-Patterns",
        summary:
          "Gateway rate limiters preserve downstream p95 latency during surges, provided the gateway itself does not become a bloated monolith.",
        body: "In the simulation topology, `edge-gateway` enforces an admission limit of ~130 RPS (configurable as Token Bucket, Leaky Bucket, Fixed Window, or Sliding Window) in front of `catalog-svc` and `checkout-svc` (6 concurrency slots each). When clients send 180 RPS, the gateway admits ~130 RPS and rejects ~50 RPS cleanly at the edge with HTTP 429—keeping backend p95 latency low (~30 ms) even though error rate rises to ~28% due to rate-limit rejections. Once offered load returns within quota (<= 120 RPS), error rate drops to ~0% and p95 stays well below 90 ms. Crucially, keep heavy business logic *out* of the gateway: turning an API Gateway into an orchestration monolith reintroduces tight coupling and a single point of failure.",
        keyPoints: [
          "Token Bucket allows short bursts up to bucket capacity (`50`) while sustaining a `130 RPS` refill rate; Leaky Bucket smooths outflow (`35` queue capacity, `130 RPS` drain).",
          "Rejecting excess requests cheaply at the gateway preserves healthy p95 latency for admitted requests.",
          "Keep gateways stateless, horizontally scaled (active-active behind L4 LB), and free of domain business logic.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "ms-api-gateway",
      defaultSeed: 5050,
      initialRps: 180,
      controls: {
        rpsRange: [60, 240, 20],
        presetsRps: [90, 120, 180, 220],
        allowRateLimitStrategy: true,
        allowRoutingStrategy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 90,
        maxErrorRate: 0.04,
      },
      accentMetricLabel: "Gateway Admission & p95",
    },
    guidedSteps: [
      {
        id: "gw-step-1",
        title: "Observe Edge Rate Limiting at 180 RPS",
        instruction:
          "Run the simulation at the default 180 RPS with `token_bucket` rate limiting enabled on `edge-gateway` (130 RPS limit).",
        recommendedAction:
          "Start the simulation and compare gateway admission/429 error rate (~25–30%) against backend service latency.",
        observationPrompt:
          "Notice that `edge-gateway` keeps `catalog-svc` and `checkout-svc` p95 latency fast (~30–40 ms) by shedding the excess ~50 RPS at the edge.",
      },
      {
        id: "gw-step-2",
        title: "Bring Offered Load Within Gateway Admission Quota",
        instruction:
          "Lower traffic from 180 RPS to 120 RPS (or 90 RPS) and reset metrics so incoming traffic sits safely below the 130 RPS gateway cap.",
        recommendedAction:
          "Click the 120 RPS preset, click Reset, and let 30+ requests settle.",
        observationPrompt:
          "Error rate drops below 4% (near 0%) while Gateway Admission & p95 stays well below 90 ms.",
      },
      {
        id: "gw-step-3",
        title: "Test Backend Failover & Gateway Single-Point Risk",
        instruction:
          "Experiment with crashing `catalog-svc` (gateway routes remaining capacity or fails 50% of calls) vs. crashing `edge-gateway` (total outage).",
        recommendedAction:
          "Toggle Node Crash on `catalog-svc` briefly, recover it, then observe what happens if `edge-gateway` itself crashes.",
        observationPrompt:
          "Losing one backend impacts only that route, whereas a single un-replicated gateway failing drops 100% of external traffic.",
      },
    ],
    experiments: [
      {
        id: "gw-exp-rate-limiters",
        title: "Token Bucket vs. Leaky Bucket at 180 RPS",
        hypothesis:
          "Switching Rate Limiter between `token_bucket` and `leaky_bucket` at 180 RPS changes burst acceptance and queueing delay at `edge-gateway` while capping sustained outflow at 130 RPS.",
        controlsToAdjust: [
          "RPS -> 180",
          "Compare Rate Limiter -> Token Bucket vs. Leaky Bucket",
        ],
        expectedObservation:
          "Token Bucket admits an initial burst of 50 tokens immediately before throttling to 130 RPS; Leaky Bucket paces requests steadily through a 35-slot buffer, adding queue wait.",
        takeaway:
          "Choose Token Bucket for user-facing APIs tolerant of brief bursts, and Leaky Bucket when downstream services require smooth, constant-rate pacing.",
      },
      {
        id: "gw-exp-routing-strategies",
        title: "Gateway Load Distribution Across Services",
        hypothesis:
          "At 220 RPS, `least_connections` balances `catalog-svc` (14 ms) and `checkout-svc` (16 ms) evenly with lower queue variance than `random`.",
        controlsToAdjust: [
          "RPS -> 120 or 220",
          "Compare Routing -> least_connections vs. random",
        ],
        expectedObservation:
          "Random routing exhibits transient bursts on one backend while `least_connections` steers traffic away from whichever service currently has deeper in-flight work.",
        takeaway:
          "Smart gateway routing minimizes tail latency skew when backend response times differ.",
      },
    ],
    challenge: {
      id: "gw-challenge-healthy-admission",
      title: "Achieve Healthy Gateway Admission Within SLA",
      prompt:
        "Keep `edge-gateway` and both backend services healthy, and tune traffic/admission parameters so at least 30 requests settle with p95 latency <= 90 ms and Error Rate <= 4%.",
      hints: [
        "`edge-gateway` enforces a 130 RPS rate limit across all algorithms (`token_bucket`, `leaky_bucket`, `fixed_window`, `sliding_window`).",
        "Lower RPS from 180 to 120 or 90, verify no node is crashed, and click Reset to clear prior 429 errors.",
      ],
      successMessage:
        "Gateway admission stabilized! Offered load aligns cleanly with gateway quota, delivering sub-90 ms p95 latency and <= 4% errors.",
    },
    nodeExplanations: [
      {
        nodeId: "edge-gateway",
        label: "API Gateway",
        role: "Edge reverse proxy (`api_gateway`, 16 slots, 5 ms overhead) applying 130 RPS rate limiting and routing traffic to downstream services.",
        healthyBehavior:
          "Authenticates, shapes, and routes traffic within quota (~130 RPS ceiling) while shielding backends from surges.",
        failureMode:
          "Rejects traffic > 130 RPS with HTTP 429; if the gateway itself crashes without multi-instance redundancy, external access fails completely.",
        tuningTip:
          "Always deploy redundant stateless gateway instances behind an L4 load balancer and avoid embedding complex domain logic inside gateway filters.",
      },
      {
        nodeId: "catalog-svc",
        label: "Catalog Service",
        role: "Backend read-heavy service (6 slots, ~14 ms mean latency) handling product catalog lookups routed through `edge-gateway`.",
        healthyBehavior:
          "Serves ~420 RPS theoretical capacity cleanly when gateway admission caps total burst overload.",
        failureMode:
          "If crashed, requests routed to `catalog-svc` fail even though `checkout-svc` remains operational.",
        tuningTip:
          "Pair catalog routes with short gateway response caching or CDN caching to absorb read bursts before hitting service pods.",
      },
      {
        nodeId: "checkout-svc",
        label: "Checkout Service",
        role: "Backend transactional service (6 slots, ~16 ms mean latency) handling cart and checkout workflows behind `edge-gateway`.",
        healthyBehavior:
          "Processes admitted checkout requests within ~16 ms while protected by edge rate limits.",
        failureMode:
          "If overloaded by misconfigured limits or crashed, checkout requests fail or queue past timeout.",
        tuningTip:
          "Apply stricter per-user rate limits on expensive checkout/mutation routes than on cheap catalog reads.",
      },
    ],
    quiz: [
      {
        id: "gw-q1",
        conceptTag: "gateway-responsibilities",
        question:
          "Which responsibility belongs cleanly inside an **API Gateway** rather than inside individual domain microservices?",
        options: [
          {
            id: "a",
            text: "TLS termination, JWT signature verification, edge rate limiting, and path-based routing to internal services.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Executing multi-step SQL inventory reservations and double-entry billing ledger writes.",
            whyWrong: "Putting domain state mutations into the gateway turns it into an anti-pattern orchestration monolith.",
          },
          {
            id: "c",
            text: "Replacing every microservice's private database with an in-memory proxy cache.",
            whyWrong: "Gateways do not replace durable domain storage.",
          },
          {
            id: "d",
            text: "Running long-lived batch ML model training jobs inside HTTP request filters.",
            whyWrong: "Edge proxies must stay lightweight and non-blocking.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Cross-cutting edge concerns (TLS, auth validation, rate limiting, routing, observability headers) are ideal gateway duties; domain rules belong in microservices.",
      },
      {
        id: "gw-q2",
        conceptTag: "rate-limiting-behavior",
        question:
          "At 180 RPS, why does `edge-gateway` (configured at 130 RPS) show ~28% errors even though `catalog-svc` and `checkout-svc` have plenty of CPU headroom?",
        options: [
          {
            id: "a",
            text: "The gateway intentionally rejects ~50 excess RPS at the edge (HTTP 429) to enforce admission quotas before overload reaches downstream services.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The gateway's TCP connections cannot exceed 6 concurrent sockets.",
            whyWrong: "Server-side reverse proxies maintain large connection pools; 130 RPS is the configured rate-limit policy.",
          },
          {
            id: "c",
            text: "Both backend services crashed automatically when RPS crossed 150.",
            whyWrong: "Both backends have >375 RPS capacity and remain healthy.",
          },
          {
            id: "d",
            text: "Round-robin routing drops every third request by design.",
            whyWrong: "Round-robin alternates targets without dropping requests.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Admission control sheds excess load early at the gateway so admitted requests enjoy stable, low-latency backend processing.",
      },
      {
        id: "gw-q3",
        conceptTag: "single-point-of-failure",
        question:
          "How do production architectures prevent an API Gateway from becoming a single point of failure or performance bottleneck?",
        options: [
          {
            id: "a",
            text: "Keep the gateway stateless, run multiple active-active replicas across availability zones behind DNS/L4 load balancing, and avoid heavy business logic.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Store user shopping carts exclusively in a single gateway instance's local RAM.",
            whyWrong: "Stateful gateways cannot scale horizontally or survive instance crashes cleanly.",
          },
          {
            id: "c",
            text: "Disable all health checks and timeouts on upstream calls.",
            whyWrong: "Missing timeouts cause slow backends to exhaust gateway worker slots.",
          },
          {
            id: "d",
            text: "Route internal service-to-service East-West calls back out through the public Internet API Gateway.",
            whyWrong: "Internal service-to-service traffic should stay on internal service discovery/mesh rather than hairpinning through the public edge gateway.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Stateless horizontal scaling behind an L4 LB eliminates single-instance risk, while keeping business logic out prevents gateway bloat.",
      },
      {
        id: "gw-q4",
        conceptTag: "bff-pattern",
        question:
          "What problem does the **Backend for Frontend (BFF)** API Gateway variant solve?",
        options: [
          {
            id: "a",
            text: "Different client platforms (e.g., low-bandwidth mobile vs. rich web dashboard) get tailored aggregated responses without bloating one universal gateway.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It removes the need for databases in backend services.",
            whyWrong: "BFF shapes API responses; backend services still persist domain data.",
          },
          {
            id: "c",
            text: "It forces mobile clients to parse raw Protobuf over raw UDP sockets.",
            whyWrong: "BFFs typically serve compact REST/GraphQL/gRPC-Web payloads appropriate for each client.",
          },
          {
            id: "d",
            text: "It merges all backend teams into a single database table.",
            whyWrong: "BFF aggregates read/write APIs without merging backend databases.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A BFF gives each client experience (iOS/Android, Web, Partner API) an optimized facade owned by that frontend/experience team.",
      },
      {
        id: "gw-q5",
        conceptTag: "gateway-anti-pattern",
        question:
          "Which symptom indicates your API Gateway has degraded into a **Gateway Monolith anti-pattern**?",
        options: [
          {
            id: "a",
            text: "Every new product feature requires editing and redeploying complex domain workflows inside the central gateway codebase.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The gateway strips internal debug headers and enforces a 1,400 ms edge timeout.",
            whyWrong: "Header hygiene and timeout enforcement are standard gateway responsibilities.",
          },
          {
            id: "c",
            text: "The gateway terminates TLS 1.3 and forwards JWT claims via signed headers.",
            whyWrong: "TLS termination and auth propagation are core edge duties.",
          },
          {
            id: "d",
            text: "The gateway emits standardized latency and HTTP status metrics per route.",
            whyWrong: "Uniform edge telemetry is a key benefit of an API Gateway.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "If feature teams constantly queue behind gateway deploys to ship business rules, domain logic has leaked into the edge proxy.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kong / Envoy Edge Gateway & AWS API Gateway",
        scenario:
          "SaaS platforms enforce per-API-key token-bucket quotas, OAuth2/JWT verification, and path routing before requests enter Kubernetes clusters.",
        whyItFits:
          "Keeps security posture and traffic throttling uniform across dozens of polyglot backend services.",
      },
      {
        system: "Netflix Zuul / BFF Edge Layer",
        scenario:
          "Smart TV, mobile, and web clients hit edge gateways that apply coarse-grained routing, load shedding, and device-specific response shaping.",
        whyItFits:
          "Protects internal microservices from noisy external clients and isolates external API contracts from internal refactors.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates duplicated auth, TLS, rate-limiting, and observability boilerplate across every microservice.",
        "Hides internal service refactors behind stable external routes and sheds abusive traffic at the edge.",
      ],
      cons: [
        "Adds an extra network hop (~1–5 ms) and becomes a critical availability dependency requiring redundant active-active deployment.",
        "Tempts teams to centralize business orchestration in the edge layer (Gateway Monolith anti-pattern).",
      ],
      useWhen:
        "Exposing multiple internal microservices to external web, mobile, or third-party API consumers.",
      avoidWhen:
        "Routing internal service-to-service East-West calls unnecessarily through a public edge gateway instead of direct service discovery or an internal mesh.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model configures `edge-gateway` with a 130 RPS rate limit (`token_bucket` capacity 50, `leaky_bucket` capacity 35, or 1,000 ms windows) and 5 ms constant proxy overhead.",
        "Traffic is split across `catalog-svc` and `checkout-svc` by the selected gateway routing policy rather than path-specific URL matchers.",
      ],
      limitations: [
        "Does not model JWT cryptographic verification CPU cost, response aggregation/fan-out inside a BFF, or distributed Redis-backed rate-limit state sync across multiple gateway replicas.",
        "Gateway node is modeled as a single logical node rather than an auto-scaled active-active cluster.",
      ],
      disclaimer:
        "Production API Gateways run in multi-node HA clusters and synchronize distributed rate-limit counters (e.g., Redis) or use local approximations.",
    },
    glossaryTermIds: ["api-gateway", "health-check", "tail-latency"],
    references: [
      {
        id: "ref-richardson-api-gateway",
        title: "Microservices Pattern: API Gateway / Backends for Frontends",
        source: "Chris Richardson, microservices.io",
        url: "https://microservices.io/patterns/apigateway.html",
        kind: "documentation",
        note: "Canonical pattern guide covering edge routing, protocol translation, BFF partitioning, and gateway coupling risks.",
      },
      {
        id: "ref-envoy-architecture",
        title: "Envoy Proxy Architecture & Rate Limiting Overview",
        source: "Cloud Native Computing Foundation (CNCF)",
        url: "https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting",
        kind: "documentation",
        note: "Details edge proxy filters, local vs. global rate limiting, and connection pool isolation.",
      },
    ],
  },

  // =========================================================================
  // 51. Service Discovery
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-51-service-discovery",
    slug: "service-discovery",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 51,
    order: 3,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t7-50-api-gateway"],
    tags: ["service-discovery", "health-checks", "heartbeats", "client-side-cache", "kubernetes-dns"],
    title: "Service Discovery",
    subtitle: "Client-side cached resolution vs. server-side active health eviction in dynamic pools",
    summary:
      "Explore how ephemeral service instances register with heartbeat leases, why client-side discovery caches cause stale routing after sudden crashes, and how server-side active health probes or TTL expiration restore clean traffic.",
    learningObjectives: [
      "Explain why hardcoded IP addresses fail in autoscaling container/VM environments and how registries track ephemeral endpoints via heartbeats and lease TTLs.",
      "Demonstrate the stale-cache window in Client-Side Discovery when `instance-2` crashes abruptly without deregistering.",
      "Contrast Client-Side (cached, extra client SDK logic) vs. Server-Side Discovery (router/LB with active health probes) across latency, staleness, and polyglot support.",
    ],
    theorySections: [
      {
        id: "sd-dynamic-registries-and-leases",
        heading: "Ephemeral Endpoints, Heartbeats, and Registry Leases",
        summary:
          "Dynamic infrastructure replaces static IPs with a service registry where instances renew short-lived leases via periodic heartbeats.",
        body: "In cloud and Kubernetes environments, service pods autoscale up, crash, and reschedule across hosts with new IP addresses every minute. **Service Discovery** replaces static IP config with a dynamic registry (such as Consul, etcd, Eureka, or Kubernetes Endpoints/EndpointSlices) mapping a logical service name (`orders-api`) to active endpoints (`10.0.1.11:8080`, `10.0.1.12:8080`, `10.0.1.13:8080`). Healthy instances send periodic heartbeats to renew a lease TTL (for example `6s`). If an instance terminates gracefully, it deregisters immediately; if it crashes abruptly (`kill -9` or power loss), it stops sending heartbeats and stays in the registry until either its lease TTL expires or an active health probe detects the dead socket.",
        keyPoints: [
          "Logical names decouple callers from ephemeral pod/VM IP churn.",
          "Abrupt crashes skip graceful deregistration, creating a detection window bounded by heartbeat lease TTL or active probe intervals.",
          "Registries must balance fast failure detection against false-positive evictions caused by brief GC pauses or transient packet loss.",
        ],
      },
      {
        id: "sd-client-vs-server-side",
        heading: "Client-Side Discovery Cache vs. Server-Side Active Probing",
        summary:
          "Client-side caching cuts a proxy hop but risks routing to dead cached IPs until TTL expiry; server-side routers centralize active probing.",
        body: "In **Client-Side Discovery**, the caller queries the registry, caches the endpoint list locally (for example `clientCacheTtlMs = 5000 ms`), and runs round-robin selection in-process. While fast and decentralized, that local cache creates a second staleness layer: even if the registry notices `instance-2` is unhealthy, clients keep hitting `instance-2` until their local 5,000 ms cache expires (or passive circuit-breaking ejects it). In **Server-Side Discovery** (such as an Envoy/ALB/kube-proxy router), clients call one virtual IP or DNS name, and the load balancer executes continuous active health checks against the pool—evicting crashed `instance-2` immediately without waiting for client caches or long registry lease TTLs.",
        keyPoints: [
          "Client-Side Discovery saves a network proxy hop but requires per-language discovery SDKs and careful cache TTL tuning.",
          "Server-Side Discovery keeps callers language-agnostic and lets centralized routers evict crashed pods rapidly via active health probes.",
          "Setting DNS TTL or client cache TTL too high prolongs stale routing after crashes; setting it to `0 ms` adds registry lookup load on every request.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "microservices_pattern",
      scenarioKey: "service-discovery",
      stepLabels: [
        "Crash Instance-2",
        "Observe Stale Client Cache",
        "Switch to Server-Side / Fresh Route",
      ],
      challengeTargetSummary:
        "Crash Instance-2 and resolve a healthy instance with zero stale routing",
      challengeValidationKey: "service-discovery-healthy",
    },
    guidedSteps: [
      {
        id: "sd-step-1",
        title: "Crash Instance-2 Under Cached Client-Side Discovery",
        instruction:
          "Keep Discovery Mode on `Client-Side (Cached)` with `5000ms` Client Cache TTL, then click `Crash Instance-2`.",
        recommendedAction:
          "Click `Crash Instance-2` and click `Resolve Route` a couple of times.",
        observationPrompt:
          "Observe `staleHit: true (Crashed Target!)`: the client cache at `t = 0.0s` still contains `instance-2` (`10.0.1.12:8080`) because the 5000 ms client cache has not expired yet.",
      },
      {
        id: "sd-step-2",
        title: "Observe Lease Expiration vs. Cache Staleness",
        instruction:
          "Click `Advance Clock (+2s)` repeatedly while staying in `Client-Side (Cached)` mode to see when cache TTL (`5s`) and registry lease TTL (`6s`) expire.",
        recommendedAction:
          "Advance clock from 0s -> 2s -> 4s -> 6s and watch `instance-2` transition from HEALTHY (stale cache) to EXPIRED.",
        observationPrompt:
          "Notice that until BOTH the client cache expires AND the registry lease TTL (`6s`) expires, client-side lookups can still return the dead endpoint.",
      },
      {
        id: "sd-step-3",
        title: "Eliminate Stale Routing via Server-Side Active Probes",
        instruction:
          "Click `Reset`, click `Crash Instance-2`, and switch Discovery Mode to `Server-Side (Active Probe)`.",
        recommendedAction:
          "Switch to `Server-Side (Active Probe)` (or advance clock past 6s with 0ms client cache) so `staleHit: false`.",
        observationPrompt:
          "Server-Side Active Probe immediately detects `instance-2` as crashed, evicts it from the live pool, and routes exclusively to healthy `instance-1` / `instance-3`.",
      },
    ],
    experiments: [
      {
        id: "sd-exp-cache-ttl-window",
        title: "Comparing 5000ms vs 0ms Client Cache TTL",
        hypothesis:
          "Even with Client Cache TTL set to `0ms` (bypassing client cache), crashing `instance-2` at `t=0s` still leaves it in the registry until `t=6.0s` lease expiration in Client-Side mode.",
        controlsToAdjust: [
          "Reset -> set Client Cache TTL to 0ms -> Crash Instance-2 -> Resolve Route",
          "Then Advance Clock (+2s) three times to t = 6.0s",
        ],
        expectedObservation:
          "At `t=0s`–`4s`, the registry itself hasn't expired `instance-2`'s 6s lease yet (`staleHit: true`); once `t=6.0s` is reached, `instance-2` flips to EXPIRED and routes clear.",
        takeaway:
          "Staleness has two independent timers in Client-Side Discovery: local client cache TTL *and* registry heartbeat lease TTL.",
      },
      {
        id: "sd-exp-server-side-immediate",
        title: "Immediate Eviction With Server-Side Active Probing",
        hypothesis:
          "Switching to `Server-Side (Active Probe)` immediately after crashing `instance-2` at `t=0s` removes the dead target without waiting 6 seconds for lease expiry.",
        controlsToAdjust: [
          "Reset -> Crash Instance-2 -> Switch to Server-Side (Active Probe)",
        ],
        expectedObservation:
          "`instance-2` is flagged CRASHED and evicted by active health probes immediately, keeping `staleHit: false` across subsequent resolutions.",
        takeaway:
          "Active health checks at the server-side router/proxy bridge the gap between abrupt crashes and slow lease TTL expiration.",
      },
    ],
    challenge: {
      id: "sd-challenge-healthy-resolution",
      title: "Evict Crashed Instance With Zero Stale Routing",
      prompt:
        "Simulate an abrupt crash on `instance-2`, then resolve a healthy `orders-api` endpoint with `staleHit: false` and zero crashed instances in the returned pool.",
      hints: [
        "First click `Crash Instance-2` while observing Client-Side stale cache behavior.",
        "Switch Discovery Mode to `Server-Side (Active Probe)`—or advance the clock past the 6s lease TTL with expired/0ms client cache—so `Resolve Route` selects only healthy instances.",
      ],
      successMessage:
        "Clean discovery resolution! Crashed `instance-2` was evicted from routing, leaving only healthy targets with zero stale hits.",
    },
    nodeExplanations: [
      {
        nodeId: "client-side-cache",
        label: "Client-Side Discovery Cache",
        role: "In-process endpoint list cached by the calling service (`0ms` or `5000ms` TTL) to avoid querying the registry on every RPC.",
        healthyBehavior:
          "Serves fast local round-robin picks with zero extra network proxy hops while instances remain healthy.",
        failureMode:
          "Continues routing requests to crashed `instance-2` (`staleHit: true`) until local cache TTL expires or passive outlier ejection triggers.",
        tuningTip:
          "Combine short cache TTLs or push-based watch streams (xDS/Consul watch) with client-side outlier detection to drop failing endpoints immediately.",
      },
      {
        nodeId: "service-registry",
        label: "Service Registry (6s Lease TTL)",
        role: "Stores registered `orders-api` instances (`instance-1`, `instance-2`, `instance-3`) and expires records whose heartbeats miss the 6s lease window.",
        healthyBehavior:
          "Tracks live pods accurately as instances renew heartbeats every 2s and deregister cleanly on graceful shutdown.",
        failureMode:
          "Retains an abruptly crashed instance as `healthy` until its 6s lease TTL elapses unless active health checks override it.",
        tuningTip:
          "Always send explicit deregistration hooks on `SIGTERM` during rolling deploys so graceful restarts never wait on lease timeouts.",
      },
      {
        nodeId: "server-side-probe",
        label: "Server-Side Router & Active Probe",
        role: "Centralized discovery proxy/LB that bypasses client caches and runs active liveness probes against pool endpoints.",
        healthyBehavior:
          "Detects crashed `instance-2` immediately on probe failure and restricts routing strictly to healthy instances.",
        failureMode:
          "Adds an extra network proxy hop and can reject healthy pods if probe thresholds are set too aggressively during GC pauses.",
        tuningTip:
          "Use consecutive failure/success thresholds (e.g., 2–3 failed probes to eject) and fast lightweight `/healthz` endpoints.",
      },
    ],
    quiz: [
      {
        id: "sd-q1",
        conceptTag: "stale-cache",
        question:
          "Why did `Client-Side (Cached)` mode continue selecting `instance-2` right after `instance-2` crashed abruptly?",
        options: [
          {
            id: "a",
            text: "An abrupt crash skips graceful deregistration, and the caller keeps hitting its local 5000 ms endpoint cache until TTL expiry or outlier ejection.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Service registries refuse to delete crashed instances forever.",
            whyWrong: "Registries expire crashed instances once their heartbeat lease TTL elapses.",
          },
          {
            id: "c",
            text: "Round-robin load balancers deliberately send 100% of traffic to dead nodes for debugging.",
            whyWrong: "Round-robin cycles blindly over whatever candidate list it currently holds.",
          },
          {
            id: "d",
            text: "TCP sockets automatically migrate to `instance-3` without changing IP addresses.",
            whyWrong: "TCP connections terminate on crash; traffic must be re-resolved to another endpoint.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without graceful shutdown deregistration or active probing, both the client's local cache and the registry's heartbeat lease temporarily treat the crashed node as alive.",
      },
      {
        id: "sd-q2",
        conceptTag: "discovery-patterns",
        question:
          "What is the primary trade-off between **Client-Side Discovery** and **Server-Side Discovery**?",
        options: [
          {
            id: "a",
            text: "Client-Side eliminates the central proxy hop but embeds discovery/LB logic into every service language; Server-Side keeps clients simple behind a router at the cost of one extra hop.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Server-Side Discovery requires clients to compile C++ discovery libraries into browser JavaScript.",
            whyWrong: "Server-Side Discovery hides registry lookups behind a standard proxy/VIP so clients need zero discovery SDKs.",
          },
          {
            id: "c",
            text: "Client-Side Discovery cannot work with TCP or HTTP.",
            whyWrong: "Client-Side Discovery works with any RPC/HTTP client (e.g., gRPC client-side LB, Eureka).",
          },
          {
            id: "d",
            text: "Server-Side Discovery guarantees zero network latency between microservices.",
            whyWrong: "Server-Side Discovery adds a router/proxy hop rather than eliminating network latency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Polyglot microservice stacks often prefer Server-Side Discovery (Kubernetes Services, Envoy, ALB) so each language doesn't re-implement discovery, retries, and health probing.",
      },
      {
        id: "sd-q3",
        conceptTag: "dns-pitfalls",
        question:
          "Why is plain **DNS A-record resolution** alone often problematic for fast microservice discovery?",
        options: [
          {
            id: "a",
            text: "Many language runtimes and HTTP clients ignore or aggressively cache DNS TTLs indefinitely, routing to stale pod IPs after deployments or crashes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "DNS records cannot store IPv4 addresses.",
            whyWrong: "DNS A records specifically store IPv4 addresses.",
          },
          {
            id: "c",
            text: "DNS automatically encrypts every microservice payload with Protobuf.",
            whyWrong: "DNS handles name-to-IP resolution, not payload serialization.",
          },
          {
            id: "d",
            text: "DNS prohibits returning more than one IP address for a hostname.",
            whyWrong: "DNS supports multi-value A records, though DNS lacks real-time active health-aware client selection.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Stale DNS caching in JVM/Node/OS resolvers and lack of instant push invalidation explain why Kubernetes pairs DNS with ClusterIP/kube-proxy or Envoy xDS.",
      },
      {
        id: "sd-q4",
        conceptTag: "graceful-shutdown",
        question:
          "During a rolling deployment, how do teams minimize failed requests while replacing healthy microservice pods?",
        options: [
          {
            id: "a",
            text: "Deregister the pod from the registry/Service first on `SIGTERM`, wait a brief drain delay for in-flight caches/probes to clear, then close listening sockets.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Immediately send `SIGKILL` (`kill -9`) before updating the service registry.",
            whyWrong: "`SIGKILL` drops in-flight requests and forces callers to hit stale endpoints until TTL/probe expiry.",
          },
          {
            id: "c",
            text: "Increase registry lease TTL from 6s to 300s.",
            whyWrong: "Longer lease TTLs worsen stale-routing windows after crashes.",
          },
          {
            id: "d",
            text: "Disable health checks during all deployments.",
            whyWrong: "Health checks are needed to verify new pods are ready and stop routing to draining pods.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Graceful `SIGTERM` deregistration + `preStop` drain gives kube-proxy/load balancers time to remove the endpoint before the process stops accepting connections.",
      },
      {
        id: "sd-q5",
        conceptTag: "health-checks",
        question:
          "What is the danger of making a service's `/healthz` liveness endpoint query every downstream database and third-party API on every probe?",
        options: [
          {
            id: "a",
            text: "A transient third-party slowdown marks *all* healthy instances of your service down simultaneously, turning a partial dependency hiccup into a full self-inflicted outage.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Probing downstream databases makes DNS TTL drop to zero automatically.",
            whyWrong: "Health check endpoints do not alter DNS TTL configuration.",
          },
          {
            id: "c",
            text: "It turns Server-Side Discovery into Client-Side Discovery.",
            whyWrong: "Discovery mode depends on where resolution occurs, not health endpoint depth.",
          },
          {
            id: "d",
            text: "It enables Protobuf binary compression over HTTP/1.1.",
            whyWrong: "Health probes have no effect on RPC serialization formats.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Keep `/healthz` liveness checks local (process health) and separate `/readyz` readiness checks carefully so a flaky external dependency doesn't kill your entire pod fleet.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kubernetes CoreDNS + EndpointSlices / kube-proxy",
        scenario:
          "A single stable ClusterIP (`orders-api.svc.cluster.local`) fronts dozens of rolling Pods whose IPs change on every deploy or crash.",
        whyItFits:
          "Combines logical DNS naming with active readiness probes and server-side iptables/IPVS or Envoy routing to evict unready Pods quickly.",
      },
      {
        system: "HashiCorp Consul & Envoy xDS Service Mesh",
        scenario:
          "Multi-VM and container microservices register with Consul agents running local active health checks and stream healthy endpoint updates via xDS.",
        whyItFits:
          "Gives Envoy sidecars near-instant push updates rather than waiting on multi-second polling caches.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates brittle hardcoded host/IP lists and enables seamless autoscaling, rolling updates, and self-healing replacement.",
        "Active probing and push watches shrink the dead-instance blackhole window compared to passive DNS TTLs.",
      ],
      cons: [
        "Introduces a critical control-plane dependency (the registry itself must be highly available, e.g., Raft-backed etcd/Consul).",
        "Improper cache TTLs or overly sensitive health probes cause either stale blackhole routing or thundering-herd eviction flapping.",
      ],
      useWhen:
        "Running elastic fleets of microservices across containers, VMs, or autoscaling groups where endpoints appear and disappear dynamically.",
      avoidWhen:
        "Deploying a single static monolith behind one fixed managed load balancer where platform DNS/LB targets suffice.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Deterministic `ServiceDiscoveryRegistry` models three `orders-api` instances with a 6,000 ms heartbeat lease TTL and optional `clientCacheTtlMs` (`0 ms` or `5000 ms`).",
        "Server-side mode performs instant active health probing that detects `crashed` instances in a single `resolve()` call.",
      ],
      limitations: [
        "Models one shared client cache per service name rather than N independent client hosts with staggered cache expiry times.",
        "Does not simulate passive outlier detection (circuit-breaking a dead IP after N consecutive 502/connection-refused errors) or push-based xDS streams.",
      ],
      disclaimer:
        "In production, hybrid setups (push-based xDS watches + local active/passive health checks) avoid relying solely on fixed TTL polling.",
    },
    glossaryTermIds: ["service-discovery", "health-check", "api-gateway"],
    references: [
      {
        id: "ref-richardson-discovery",
        title: "Client-Side & Server-Side Service Discovery Patterns",
        source: "Chris Richardson, microservices.io",
        url: "https://microservices.io/patterns/client-side-discovery.html",
        kind: "documentation",
        note: "Compares client-side registry lookup vs. server-side router discovery trade-offs.",
      },
      {
        id: "ref-k8s-service-discovery",
        title: "Kubernetes Services, EndpointSlices, and Probes",
        source: "Kubernetes Documentation",
        url: "https://kubernetes.io/docs/concepts/services-networking/service/",
        kind: "documentation",
        note: "Explains virtual IPs, readiness vs. liveness probes, and graceful endpoint draining.",
      },
    ],
  },

  // =========================================================================
  // 52. Synchronous vs Asynchronous Communication
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-52-synchronous-vs-asynchronous-communication",
    slug: "synchronous-vs-asynchronous-communication",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 52,
    order: 4,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: [
      "t5-33-message-queue-fundamentals",
      "t7-49-monolith-vs-microservices",
    ],
    tags: ["async-messaging", "temporal-decoupling", "worker-pool", "backpressure", "checkout"],
    title: "Synchronous vs Asynchronous Communication",
    subtitle: "Blocking RPC chains vs. buffered async event handoffs and worker pool sizing",
    summary:
      "Compare tight synchronous request/response coupling against asynchronous queue handoffs (`checkout-api -> async-handoff -> email-worker`), and observe how worker pool concurrency and downstream slowdowns affect end-to-end drain.",
    learningObjectives: [
      "Distinguish temporal coupling (caller waits on downstream completion) from asynchronous event handoffs via a message broker.",
      "Calculate required downstream worker concurrency (`Concurrency >= RPS * WorkerLatency`) to prevent unbounded queue backlog and drops.",
      "Decide which checkout steps belong on the synchronous critical path (payment auth) versus asynchronous background workers (emails, invoices, analytics).",
    ],
    theorySections: [
      {
        id: "sync-vs-async-temporal-coupling",
        heading: "Temporal Coupling vs. Asynchronous Decoupling",
        summary:
          "Synchronous RPC ties caller latency and availability to every downstream hop, while asynchronous handoffs isolate non-critical side effects.",
        body: "When `checkout-api` calls `email-worker` **synchronously** over HTTP/gRPC during checkout, the user's `POST /checkout` response blocks until the SMTP/template provider responds—and fails if the email service restarts. Moving side effects (receipt emails, PDF invoicing, loyalty points, analytics) onto an **asynchronous event bus** (`async-handoff`) decouples them temporally: `checkout-api` commits the order, publishes `OrderPlaced`, and returns `202 Accepted` / `200 OK` to the user in ~15 ms. Downstream `email-worker` instances pull from `async-handoff` at their own pace, surviving transient worker restarts without failing checkout.",
        keyPoints: [
          "Reserve synchronous calls for steps the user must immediately see succeed or fail (auth, fraud gate, payment capture).",
          "Offload slow, failure-prone, or non-blocking side effects (emails, webhooks, search indexing) to asynchronous queues.",
          "Async decoupling converts transient downstream outages into temporary queue lag instead of 500 errors at checkout.",
        ],
      },
      {
        id: "sync-async-worker-drain-math",
        heading: "Queue Drain Capacity and Worker Pool Sizing",
        summary:
          "An async queue absorbs short bursts, but sustained arrival rates exceeding worker drain capacity still fill the buffer and drop jobs.",
        body: "Asynchronous queues are not infinite magic—if `checkout-api` enqueues 140 events/sec into `async-handoff` while `email-worker` only has `poolConcurrency = 4` and is slowed down by a downstream SMTP failure (`58 ms` mean latency), worker drain ceiling is just `4 / 0.058 ≈ 69 RPS`. Because 140 > 69, queue depth climbs rapidly until `async-handoff`'s 48-slot buffer overflows (`errorRate` spikes!). Either restoring `email-worker` health (`16 ms` -> `4 / 0.016 = 250 RPS` capacity) or scaling `poolConcurrency` up to match arrival rate (`12 / 0.058 ≈ 207 RPS`) restores smooth end-to-end drain.",
        keyPoints: [
          "Sustained drain throughput requires `poolConcurrency / workerLatency >= arrivalRPS`.",
          "In this DES preset, end-to-end trace measures full pipeline completion (`checkout-api -> async-handoff -> email-worker`), exposing worker bottlenecks directly.",
          "Pair async consumers with bounded queues, idempotency keys, and Dead Letter Queues (DLQs) for poison messages.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "ms-sync-vs-async",
      defaultSeed: 5052,
      initialRps: 140,
      controls: {
        rpsRange: [40, 220, 20],
        presetsRps: [60, 100, 140, 200],
        allowPoolSizing: true,
        allowDownstreamFailureToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 110,
        maxErrorRate: 0.03,
      },
      accentMetricLabel: "Async Worker Drain",
    },
    guidedSteps: [
      {
        id: "sa-step-1",
        title: "Observe Worker Saturation Under Downstream Slowdown",
        instruction:
          "Run the simulation at the default 140 RPS with `Concurrency/Pool: 4` and `Downstream Failure: INJECTED` (`58 ms` worker latency).",
        recommendedAction:
          "Start the simulation and watch `async-handoff` queue depth fill up as `email-worker` drains at only ~69 RPS.",
        observationPrompt:
          "Notice that `checkout-api` (10 slots, 10 ms) is fast, yet the 4-worker `email-worker` pool backs up `async-handoff` and pushes latency/drops way past SLA.",
      },
      {
        id: "sa-step-2",
        title: "Scale Worker Pool Concurrency Against Slow Downstream",
        instruction:
          "While keeping `Downstream Failure: INJECTED` at 140 RPS, increase `Concurrency/Pool` from `4` up to `12` and reset metrics.",
        recommendedAction:
          "Click `12` under Concurrency/Pool, click Reset, and observe whether queue backlog clears.",
        observationPrompt:
          "With 12 concurrent workers (`12 / 0.058s ≈ 207 RPS`), the queue drains steadily without overflow, though mean pipeline latency still reflects the 58 ms SMTP slowdown.",
      },
      {
        id: "sa-step-3",
        title: "Restore Healthy Downstream Processing for Fast Drain",
        instruction:
          "Toggle `Downstream Failure` to `HEALTHY` (16 ms worker latency) and verify Async Worker Drain comfortably clears p95 <= 110 ms and Error Rate <= 3%.",
        recommendedAction:
          "Set Downstream Failure -> HEALTHY (with Pool 4, 8, or 12), click Reset, and let 30+ requests settle.",
        observationPrompt:
          "Healthy downstream processing (`16 ms`) plus balanced worker concurrency keeps queue depth near zero and total pipeline p95 well under 110 ms.",
      },
    ],
    experiments: [
      {
        id: "sa-exp-pool-math",
        title: "Validating Little's Law on Worker Pool Sizing",
        hypothesis:
          "At 200 RPS with healthy workers (`16 ms`), `Concurrency/Pool: 2` (`~125 RPS` max) overflows while `Concurrency/Pool: 8` (`~500 RPS` max) drains cleanly.",
        controlsToAdjust: [
          "Downstream Failure -> HEALTHY",
          "RPS -> 200",
          "Compare Concurrency/Pool -> 2 vs 8",
        ],
        expectedObservation:
          "Pool size 2 saturates `async-handoff` rapidly at 200 RPS; bumping to Pool size 8 drops queue backlog and error rate to near zero.",
        takeaway:
          "Async queues hide brief spikes, not permanent under-provisioning—size consumer concurrency for steady-state arrival rate plus catch-up headroom.",
      },
      {
        id: "sa-exp-rps-relief",
        title: "Load Shedding / Lower Arrival Rate vs. Pool Scaling",
        hypothesis:
          "With `Downstream Failure: INJECTED` (58 ms) and Pool 4 (~69 RPS ceiling), dropping arrival RPS from 140 to 60 eliminates queue drops.",
        controlsToAdjust: [
          "Downstream Failure -> INJECTED",
          "Concurrency/Pool -> 4",
          "Compare RPS -> 140 vs 60",
        ],
        expectedObservation:
          "At 60 RPS (< 69 RPS ceiling), drops vanish, though total pipeline p95 stays near ~90–100 ms due to the 58 ms downstream stall.",
        takeaway:
          "When an external SMTP/webhook provider slows down, async queues absorb the latency cleanly without making the user's synchronous checkout wait.",
      },
    ],
    challenge: {
      id: "sa-challenge-async-drain",
      title: "Stabilize Asynchronous Worker Drain",
      prompt:
        "Eliminate queue saturation in the async checkout-to-notification pipeline so at least 30 items settle with Async Worker Drain p95 <= 110 ms and Error Rate <= 3%.",
      hints: [
        "At default 140 RPS with `Downstream Failure: INJECTED` (58 ms), 4 workers only handle ~69 RPS.",
        "Toggle `Downstream Failure` to `HEALTHY` (16 ms) and/or increase `Concurrency/Pool` to `8` or `12`, then click Reset.",
      ],
      successMessage:
        "Async drain stabilized! Worker capacity matches arrival rate, keeping queue backlog shallow and pipeline p95 <= 110 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "checkout-api",
        label: "Checkout API",
        role: "Synchronous edge producer (10 slots, ~10 ms latency) committing core order state and handing off notification jobs to `async-handoff`.",
        healthyBehavior:
          "Accepts 140+ RPS smoothly and enqueues events quickly without waiting on downstream email rendering.",
        failureMode:
          "If `async-handoff` fills up due to stalled workers, enqueue calls hit backpressure/rejection and raise `checkout-api` error rates.",
        tuningTip:
          "Pair `checkout-api` with a Transactional Outbox when publishing events so broker hiccups never lose committed orders.",
      },
      {
        nodeId: "async-handoff",
        label: "Async Event Bus",
        role: "Bounded message queue (12 dispatch slots, max depth 48, 3 ms transit) buffering `OrderPlaced` events between `checkout-api` and `email-worker`.",
        healthyBehavior:
          "Absorbs transient bursts gracefully while `email-worker` drains events at steady throughput.",
        failureMode:
          "When worker capacity falls below arrival RPS, the 48-slot queue fills completely and rejects new enqueues.",
        tuningTip:
          "Alert on consumer lag / queue depth *before* reaching buffer limits, and separate fast/critical queues from slow bulk email queues.",
      },
      {
        nodeId: "email-worker",
        label: "Notification Pool",
        role: "Asynchronous consumer pool (configurable 2–12 slots; 16 ms healthy vs. 58 ms degraded) executing non-blocking side effects.",
        healthyBehavior:
          "Drains queued notification jobs faster than arrival RPS (`poolSize / latency > RPS`) with minimal queue buildup.",
        failureMode:
          "Under `Downstream Failure: INJECTED` (58 ms) with only 4 workers (~69 RPS), worker capacity collapses below 140 RPS and backs up the bus.",
        tuningTip:
          "Autoscale worker pools on queue lag rather than CPU alone, since external SMTP/API I/O waits leave CPU utilization low.",
      },
    ],
    quiz: [
      {
        id: "sa-q1",
        conceptTag: "critical-path-design",
        question:
          "During e-commerce checkout, which operation MUST generally stay synchronous (or interactive) while the user waits, versus moving to an async queue?",
        options: [
          {
            id: "a",
            text: "Keep payment authorization & stock check synchronous; offload confirmation emails, PDF receipts, and analytics updates to an async queue.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Make confirmation email SMTP delivery synchronous and put fraud/payment authorization into a nightly batch queue.",
            whyWrong: "Users need immediate payment confirmation before seeing 'Order Confirmed', whereas emails can arrive seconds later.",
          },
          {
            id: "c",
            text: "Move every HTTP GET product page read onto an async Kafka topic with zero response payload.",
            whyWrong: "Interactive read queries require immediate synchronous responses.",
          },
          {
            id: "d",
            text: "Wait synchronously for all 14 downstream warehouse printers before returning HTTP 200 to the browser.",
            whyWrong: "Coupling checkout UX to slow peripheral hardware destroys availability and latency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Put only hard user-visible invariants on the synchronous critical path; move slow or non-blocking side effects onto async queues.",
      },
      {
        id: "sa-q2",
        conceptTag: "async-capacity",
        question:
          "An async queue sits in front of an `email-worker` pool of 4 threads, and each email API call takes 58 ms. What happens if 140 orders/sec arrive continuously for 10 minutes?",
        options: [
          {
            id: "a",
            text: "Since worker drain ceiling (`4 / 0.058 ≈ 69/s`) is less than arrival rate (`140/s`), queue lag grows unboundedly until memory/disk caps overflow or messages drop.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The queue automatically doubles each thread's network speed to 29 ms.",
            whyWrong: "Queues buffer messages; they do not accelerate downstream SMTP latency.",
          },
          {
            id: "c",
            text: "Async queues compress 140 events into 1 email automatically.",
            whyWrong: "Standard per-order notifications still execute 1 job per order unless explicitly coalesced.",
          },
          {
            id: "d",
            text: "The queue runs in zero RAM and never fills regardless of lag.",
            whyWrong: "Every broker has bounded memory/disk limits and retention thresholds.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Queues level *temporary* spikes (`peak > capacity` briefly); sustained traffic above consumer drain rate requires scaling workers or shedding load.",
      },
      {
        id: "sa-q3",
        conceptTag: "async-tradeoffs",
        question:
          "What new complexities do teams inherit when replacing a synchronous REST call with an asynchronous message queue?",
        options: [
          {
            id: "a",
            text: "Eventual consistency, duplicate delivery handling (idempotency), dead-letter queues (DLQs), and distributed trace correlation across async hops.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The database loses all support for B-Tree indexes.",
            whyWrong: "Messaging choice does not affect local database indexing.",
          },
          {
            id: "c",
            text: "Clients can no longer use HTTPS at the API Gateway.",
            whyWrong: "External APIs still use HTTPS while internal services communicate asynchronously.",
          },
          {
            id: "d",
            text: "Worker crashes automatically delete committed orders in `checkout-api`.",
            whyWrong: "Queue isolation ensures worker crashes do *not* roll back already-committed upstream orders.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Async communication trades simple request/response control flow for temporal decoupling, requiring correlation IDs, idempotent consumers, and DLQ monitoring.",
      },
      {
        id: "sa-q4",
        conceptTag: "request-reply-async",
        question:
          "If a client needs the result of a slow 12-second video-export job triggered via an async queue, what is the standard HTTP API pattern?",
        options: [
          {
            id: "a",
            text: "Return `202 Accepted` with a `job_id` / status URL immediately, and let the client poll, use SSE, or receive a WebSocket/webhook completion event.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Hold the API Gateway HTTP connection open for 12 seconds on every thread.",
            whyWrong: "Long blocking HTTP calls tie up gateway connections and hit proxy timeouts.",
          },
          {
            id: "c",
            text: "Return `404 Not Found` until the worker finishes.",
            whyWrong: "404 indicates missing resources, not accepted background jobs.",
          },
          {
            id: "d",
            text: "Force the browser to connect directly to the internal message broker TCP port.",
            whyWrong: "Browsers never connect directly to internal message brokers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "`202 Accepted` + status polling/SSE/webhook avoids holding edge threads open while giving users clear progress feedback.",
      },
      {
        id: "sa-q5",
        conceptTag: "poison-pill",
        question:
          "In an asynchronous worker pool, what happens if one malformed payload throws an unhandled exception on every retry without a Dead Letter Queue (DLQ)?",
        options: [
          {
            id: "a",
            text: "That 'poison pill' message loops endlessly, wasting worker concurrency slots and blocking healthy queued jobs behind it.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The broker automatically repairs malformed JSON fields after 3 attempts.",
            whyWrong: "Message brokers transport opaque payloads and cannot fix application schema bugs.",
          },
          {
            id: "c",
            text: "The producer's database immediately rolls back transactions from yesterday.",
            whyWrong: "Committed producer transactions are independent of downstream async consumer retries.",
          },
          {
            id: "d",
            text: "Worker latency drops to 0 ms.",
            whyWrong: "Retry loops consume worker slots and inflate backlog latency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Every async consumer pipeline needs bounded retry counts plus a DLQ so unprocessable messages are quarantined without starving healthy traffic.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stripe Webhooks & Receipt Dispatch",
        scenario:
          "Payment authorization returns synchronously in milliseconds, while receipt emails, analytics rollups, and merchant webhook retries run asynchronously.",
        whyItFits:
          "Slow or offline merchant webhook endpoints must never stall checkout conversions at the POS terminal.",
      },
      {
        system: "Uber Trip Completion Pipeline",
        scenario:
          "Ending a trip confirms immediately in the driver app while asynchronous consumers calculate surge receipts, send notifications, and update driver payouts.",
        whyItFits:
          "Isolates user-facing responsiveness from dozens of downstream billing, fraud, and reporting fan-out consumers.",
      },
    ],
    tradeOffs: {
      pros: [
        "Decouples caller latency and availability from slow downstream consumers and absorbs traffic bursts.",
        "Allows independent scaling of producer APIs vs. background worker pools.",
      ],
      cons: [
        "Introduces eventual consistency, broker operational overhead, duplicate-delivery handling, and harder end-to-end debugging.",
        "Not suitable for operations where the user immediately needs a synchronous pass/fail answer unless paired with `202` + status polling/SSE.",
      ],
      useWhen:
        "Work is non-blocking for the immediate response (notifications, indexing, webhooks, ETL) or takes longer than interactive HTTP budgets.",
      avoidWhen:
        "The caller needs immediate authoritative confirmation (login auth, real-time inventory lock, synchronous search query) with minimal infrastructure.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model measures total end-to-end trace latency from `checkout-api` through `async-handoff` and `email-worker` so learners directly observe async drain saturation.",
        "`email-worker` runs with configurable `poolConcurrency` (`2, 4, 8, 12`) and mean latency (`16 ms` healthy vs. `58 ms` degraded).",
      ],
      limitations: [
        "Does not separate the user-facing `202 Accepted` latency of `checkout-api` from background `email-worker` completion latency in the aggregate p95 metric.",
        "Does not simulate DLQ quarantine or multi-consumer Pub/Sub fan-out (covered in Track 05).",
      ],
      disclaimer:
        "In production, user-facing checkout latency reflects only up to the durable queue/outbox commit, while worker drain lag is tracked as a separate consumer-lag SLI.",
    },
    glossaryTermIds: ["message-queue", "tail-latency", "idempotency"],
    references: [
      {
        id: "ref-hohpe-eip",
        title: "Enterprise Integration Patterns — Asynchronous Messaging",
        source: "Gregor Hohpe & Bobby Woolf, Addison-Wesley (2003)",
        kind: "book",
        note: "Foundational patterns for asynchronous request-reply, competing consumers, and temporal decoupling.",
      },
      {
        id: "ref-richardson-async-messaging",
        title: "Microservices Pattern: Asynchronous Messaging",
        source: "Chris Richardson, microservices.io",
        url: "https://microservices.io/patterns/communication-style/messaging.html",
        kind: "documentation",
        note: "Contrasts synchronous R/R vs. async broker communication across availability, coupling, and failure recovery.",
      },
    ],
  },

  // =========================================================================
  // 53. gRPC vs REST
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-53-grpc-vs-rest",
    slug: "grpc-vs-rest",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 53,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t1-07-rest-apis", "t7-49-monolith-vs-microservices"],
    tags: ["grpc", "protobuf", "http2", "rest", "multiplexing", "hol-blocking"],
    title: "gRPC vs REST",
    subtitle: "HTTP/2 multiplexed Protobuf contracts vs. human-readable HTTP/1.1 JSON APIs",
    summary:
      "Compare REST (HTTP/1.1 + JSON) against gRPC (HTTP/2 + Protocol Buffers) across wire payload size, connection pooling, application Head-of-Line blocking, bidirectional streaming, and browser proxy constraints.",
    learningObjectives: [
      "Quantify wire-byte and serialization savings of binary Protobuf framing + HPACK headers compared to text JSON + uncompressed HTTP/1.1 headers.",
      "Explain how HTTP/2 stream multiplexing eliminates HTTP/1.1's 6-connection application Head-of-Line stalls—while still sharing single-TCP transport HoL risk.",
      "Select REST/JSON for public/browser-direct APIs and gRPC for high-concurrency internal service meshes or native bidirectional streaming.",
    ],
    theorySections: [
      {
        id: "grpc-wire-and-contracts",
        heading: "Binary Protobuf Contracts vs. Textual JSON Payloads",
        summary:
          "Protobuf replaces verbose JSON field names with compact numeric wire tags and strict `.proto` schema codegen, slashing wire bytes and CPU parse time.",
        body: "REST over HTTP/1.1 + JSON excels at openness: any browser, curl command, or third-party developer can inspect human-readable payloads with zero code generation. However, JSON repeats string field names on every object and encodes numbers as ASCII text (~1.4x expansion in our model, plus ~380 B of uncompressed HTTP/1.1 headers per call). **gRPC** pairs **Protocol Buffers (Protobuf)**—where `.proto` IDL files compile into strongly typed client/server stubs and encode fields by compact numeric tags (~0.55x logical size)—with **HTTP/2 HPACK** header compression (~46 B per-call framing after an 80 B table warmup). On high-QPS internal microservice links, this cuts bandwidth and JSON parsing CPU substantially.",
        keyPoints: [
          "Protobuf enforces strict backward/forward schema compatibility via numbered fields (`= 1`, `= 2`) rather than ad-hoc JSON shapes.",
          "HPACK header compression avoids re-sending repetitive HTTP headers (`Authorization`, `User-Agent`) on every RPC.",
          "Because binary Protobuf frames are not directly human-readable, internal gRPC ecosystems rely on `grpcurl`, Postman/Evans, or typed codegen.",
        ],
      },
      {
        id: "grpc-http2-multiplexing-and-browser",
        heading: "HTTP/2 Multiplexing, Streaming, and the Browser Boundary",
        summary:
          "gRPC multiplexes dozens of concurrent streams onto 1 TCP connection and supports bidirectional streaming, but browsers require a proxy (`grpc-web` / Envoy).",
        body: "In HTTP/1.1, a single connection handles one active request-response at a time, so clients open a bounded pool (capped at 6 TCP connections here). Sending 10 or 40 concurrent calls stalls extra requests in application-layer Head-of-Line (HoL) queues (`10 - 6 = 4` stalls; `40 - 6 = 34` stalls). **HTTP/2** multiplexes all 40 concurrent streams over **1 persistent TCP connection** (`0` application HoL stalls) and natively supports unary, server-streaming, client-streaming, and **bidirectional streaming** RPCs. Note two crucial nuances: (1) a dropped packet on that single shared TCP socket can still stall all HTTP/2 streams at the *transport* layer (TCP HoL blocking, solved only by HTTP/3/QUIC), and (2) browser `fetch` APIs do not expose raw HTTP/2 framing/trailers, so **browser-direct gRPC** requires an Envoy/`grpc-web` translation proxy.",
        keyPoints: [
          "HTTP/2 eliminates application-layer HoL stalls across 6+ concurrent calls using 1 multiplexed TCP socket.",
          "Shared single-TCP HTTP/2 still carries transport-level TCP HoL risk under packet loss.",
          "Use REST/JSON (or GraphQL/REST transcoding) at the public browser boundary unless `grpc-web` streaming justifies a proxy.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "microservices_pattern",
      scenarioKey: "grpc-vs-rest",
      stepLabels: [
        "Inspect Browser REST Mode",
        "Switch to Internal Service Mesh",
        "Enable Concurrent Streaming",
      ],
      challengeTargetSummary:
        "Disable Browser Direct, set Concurrent Calls >= 10, and enable Streaming for HTTP/2 Protobuf efficiency",
      challengeValidationKey: "grpc-mesh-streaming",
    },
    guidedSteps: [
      {
        id: "grpc-step-1",
        title: "Inspect Direct Browser Workload (REST Favored)",
        instruction:
          "Observe the initial state: `Browser Direct: ON (Browser Client)`, `Concurrent Calls: 1`, `Streaming: OFF`, `Payload Size: 4KB`.",
        recommendedAction:
          "Check the Recommendation badge and Browser Gateway notes for both REST and gRPC.",
        observationPrompt:
          "With a single non-streaming browser call, REST wins (`Recommended: REST`) because browsers call HTTP/1.1 + JSON natively while gRPC would require a `grpc-web`/Envoy proxy hop (+6 ms).",
      },
      {
        id: "grpc-step-2",
        title: "Move to Internal Service Mesh and Increase Concurrency",
        instruction:
          "Switch `Browser Direct` to `OFF (Service Mesh)` and raise `Concurrent Calls` to `10` or `40`.",
        recommendedAction:
          "Click `OFF (Service Mesh)` and select `10` (or `40`) under Concurrent Calls.",
        observationPrompt:
          "Notice REST's `HoL Stalls` jump to `4` (at 10 calls) or `34` (at 40 calls) across its 6-connection cap, whereas gRPC multiplexes all streams on 1 TCP connection with `0` application HoL stalls.",
      },
      {
        id: "grpc-step-3",
        title: "Enable Bidirectional Streaming",
        instruction:
          "Toggle `Streaming` to `ON (Bidirectional)` to compare native HTTP/2 streaming against REST polling/SSE workarounds.",
        recommendedAction:
          "Click `ON (Bidirectional)` while keeping `Browser Direct: OFF` and `Concurrent Calls >= 10`.",
        observationPrompt:
          "gRPC achieves ~60% wire-byte savings, native bidirectional streaming, and noticeably lower modeled latency—completing the challenge.",
      },
    ],
    experiments: [
      {
        id: "grpc-exp-payload-scaling",
        title: "Wire Savings From 512B to 32KB Payloads",
        hypothesis:
          "Comparing 512B vs. 32KB payloads shows both Protobuf tag compactness and HPACK header compression saving ~60%+ total wire bytes.",
        controlsToAdjust: [
          "Browser Direct -> OFF (Service Mesh)",
          "Compare Payload Size -> 512B vs 4KB vs 32KB",
        ],
        expectedObservation:
          "At 512B, HTTP/1.1 header overhead (380B) dominates JSON payload size; at 32KB, JSON's 1.4x text expansion vs. Protobuf's 0.55x encoding produces huge KB-level savings per call.",
        takeaway:
          "gRPC saves both fixed header overhead on tiny RPCs and payload encoding size on large internal messages.",
      },
      {
        id: "grpc-exp-tcp-hol-nuance",
        title: "Recognizing Single-TCP Transport HoL Risk",
        hypothesis:
          "Raising Concurrent Calls from 1 to 10 or 40 on gRPC removes application HoL stalls (`0`) while surfacing the `Shared TCP Transport HoL Risk` indicator.",
        controlsToAdjust: [
          "Compare Concurrent Calls -> 1 vs 10 vs 40",
        ],
        expectedObservation:
          "At 10+ concurrent streams over 1 TCP connection, gRPC eliminates HTTP/1.1 pool queuing yet flags `Shared TCP Transport HoL Risk`.",
        takeaway:
          "HTTP/2 solves *application* HoL blocking, not kernel *TCP* packet-loss HoL blocking—over lossy WANs, HTTP/3 (QUIC) or multiple gRPC channels are needed.",
      },
    ],
    challenge: {
      id: "grpc-challenge-mesh-streaming",
      title: "Optimize Internal Service Mesh Streaming",
      prompt:
        "Configure the RPC comparator for an internal microservice mesh (`Browser Direct: OFF`) handling high concurrency (`Concurrent Calls >= 10`) with native bidirectional streaming (`Streaming: ON`).",
      hints: [
        "Set `Browser Direct` to `OFF (Service Mesh)`.",
        "Select `10` or `40` under `Concurrent Calls` and toggle `Streaming` to `ON (Bidirectional)`.",
      ],
      successMessage:
        "Service mesh RPC optimized! gRPC multiplexes concurrent streams over HTTP/2 with compact Protobuf framing and native bidirectional streaming.",
    },
    nodeExplanations: [
      {
        nodeId: "rest-http1-json",
        label: "REST (HTTP/1.1 + JSON)",
        role: "Text-based resource API using HTTP/1.1 connections (capped at 6 pooled sockets) and JSON serialization.",
        healthyBehavior:
          "Ideal for low-concurrency browser requests, public developer APIs, and effortless curl/DevTools debugging.",
        failureMode:
          "Hits application Head-of-Line queueing above 6 concurrent calls (`HoL Stalls = calls - 6`) and wastes bandwidth on repeated text headers and field names.",
        tuningTip:
          "Enable HTTP/2 or HTTP/3 on public REST CDNs/gateways and gzip/brotli compression for large JSON responses while keeping public contracts human-readable.",
      },
      {
        nodeId: "grpc-http2-protobuf",
        label: "gRPC (HTTP/2 + Protobuf)",
        role: "Binary RPC framework compiling `.proto` schemas into strongly typed stubs over multiplexed HTTP/2 streams with HPACK header compression.",
        healthyBehavior:
          "Multiplexes 10–40+ concurrent calls onto 1 TCP socket with zero app-level HoL stalls, compact wire bytes, and bidirectional streaming.",
        failureMode:
          "Cannot be called directly from browser `fetch` without an Envoy/`grpc-web` proxy, and a single TCP connection can suffer transport HoL stalling under packet loss.",
        tuningTip:
          "Use gRPC for East-West internal microservices, and keep REST/JSON or GraphQL at the browser edge (with Envoy JSON-to-gRPC transcoding if desired).",
      },
    ],
    quiz: [
      {
        id: "grpc-q1",
        conceptTag: "http2-multiplexing",
        question:
          "Why does gRPC show `0` application-level Head-of-Line stalls at 40 concurrent calls while HTTP/1.1 REST shows `34` stalls across a 6-connection pool?",
        options: [
          {
            id: "a",
            text: "HTTP/2 interleaves frames from all 40 logical streams concurrently over a single TCP connection instead of serializing one in-flight request per HTTP/1.1 socket.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "gRPC automatically opens 400 UDP sockets per call.",
            whyWrong: "gRPC runs over multiplexed HTTP/2 over TCP, not 400 UDP sockets.",
          },
          {
            id: "c",
            text: "Protobuf payloads bypass the OS network interface card completely.",
            whyWrong: "Protobuf still travels across OS TCP/IP stacks.",
          },
          {
            id: "d",
            text: "HTTP/1.1 forbids sending JSON objects larger than 100 bytes.",
            whyWrong: "HTTP/1.1 has no 100-byte JSON limit; its bottleneck is concurrency per socket.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "HTTP/2 binary framing assigns a Stream ID to each RPC so dozens of concurrent calls share one socket without waiting behind one another at the application layer.",
      },
      {
        id: "grpc-q2",
        conceptTag: "tcp-hol-nuance",
        question:
          "Even though gRPC eliminates *application-layer* HoL blocking over HTTP/2, what transport-level caveat remains when running 40 streams on 1 TCP connection?",
        options: [
          {
            id: "a",
            text: "If a single TCP packet is lost on a lossy network, TCP's strict in-order byte-stream delivery stalls *all* 40 multiplexed HTTP/2 streams until retransmission completes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP/2 forbids TLS encryption on internal networks.",
            whyWrong: "gRPC over HTTP/2 standardly uses TLS / mTLS.",
          },
          {
            id: "c",
            text: "HPACK compression corrupts integer fields whenever concurrency exceeds 10.",
            whyWrong: "HPACK compresses headers deterministically without corrupting payloads.",
          },
          {
            id: "d",
            text: "gRPC switches back to HTTP/1.0 automatically after 10 requests.",
            whyWrong: "HTTP/2 connections persist for multiplexed streams.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "TCP guarantees ordered byte delivery across the whole socket, so one lost TCP segment stalls every HTTP/2 stream sharing that socket (unlike QUIC/HTTP/3).",
      },
      {
        id: "grpc-q3",
        conceptTag: "browser-proxy",
        question:
          "Why do public web browsers usually consume REST/JSON (or require an Envoy `grpc-web` proxy) rather than talking raw gRPC directly?",
        options: [
          {
            id: "a",
            text: "Browser `fetch`/`XHR` sandboxes do not expose low-level HTTP/2 framing and trailing status headers (`grpc-status`) required by native gRPC.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Browsers cannot parse binary ArrayBuffers in JavaScript.",
            whyWrong: "Browsers support `ArrayBuffer` and `Uint8Array`; the missing piece is raw HTTP/2 trailer and frame control.",
          },
          {
            id: "c",
            text: "gRPC only works on ARM64 Linux servers.",
            whyWrong: "gRPC is cross-platform across architectures and operating systems.",
          },
          {
            id: "d",
            text: "REST/JSON cannot return HTTP status codes like 200 or 404.",
            whyWrong: "REST relies directly on standard HTTP status codes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Native gRPC depends on HTTP/2 DATA framing and trailing headers (`END_STREAM` trailers), which browser JS APIs abstract away—requiring `grpc-web` or REST transcoding at the edge.",
      },
      {
        id: "grpc-q4",
        conceptTag: "protobuf-evolution",
        question:
          "How do Protobuf `.proto` schemas support safe backward/forward compatibility as microservices evolve independently?",
        options: [
          {
            id: "a",
            text: "Fields are identified on the wire by immutable numeric tags (`= 1`, `= 2`), so new optional tags can be added and unknown tags safely skipped without breaking older clients.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Protobuf requires all clients and servers worldwide to redeploy simultaneously in lockstep.",
            whyWrong: "Independent deployability via tag evolution is one of Protobuf's primary design goals.",
          },
          {
            id: "c",
            text: "Protobuf sends the entire `.proto` source file inside every RPC message.",
            whyWrong: "Wire payloads carry compact numeric tag numbers rather than full field names or `.proto` schemas.",
          },
          {
            id: "d",
            text: "By reusing old deleted tag numbers for different data types every release.",
            whyWrong: "Reusing deleted tag numbers breaks wire decoding; deprecated tags must be marked `reserved`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Never reuse or renumber existing Protobuf field tags (`reserved` deleted tags instead), and adding new fields stays backward- and forward-compatible.",
      },
      {
        id: "grpc-q5",
        conceptTag: "load-balancing-grpc",
        question:
          "What subtle load-balancing pitfall occurs if you place a plain **L4 TCP load balancer** in front of gRPC servers?",
        options: [
          {
            id: "a",
            text: "Because HTTP/2 multiplexes thousands of RPCs onto one long-lived TCP connection, an L4 balancer pins all RPCs from a client onto a single backend pod until the socket closes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "L4 load balancers convert Protobuf payloads into XML automatically.",
            whyWrong: "L4 balancers forward raw TCP segments without inspecting or rewriting payloads.",
          },
          {
            id: "c",
            text: "gRPC drops all calls whenever two servers run behind a load balancer.",
            whyWrong: "gRPC scales cleanly behind L7-aware balancers or client-side load balancing.",
          },
          {
            id: "d",
            text: "L4 balancers double the number of HTTP/1.1 connection pools.",
            whyWrong: "gRPC uses single/few persistent HTTP/2 connections rather than HTTP/1.1 pools.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Long-lived multiplexed HTTP/2 sockets defeat connection-level L4 load balancing; gRPC needs L7 HTTP/2 proxies (Envoy/Linkerd) or client-side lookaside load balancing.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Google Stubby / Cloud gRPC Internal Mesh",
        scenario:
          "Millions of internal microservice RPCs per second exchange strictly typed telemetry, search shards, and auth checks across data centers.",
        whyItFits:
          "Protobuf codegen enforces strict multi-language contracts while compact wire framing and HTTP/2 multiplexing save CPU and bandwidth at massive scale.",
      },
      {
        system: "Stripe & GitHub Public REST/JSON APIs",
        scenario:
          "Third-party developers integrate billing webhooks and repo automation directly from browsers, curl, and lightweight scripts.",
        whyItFits:
          "REST + JSON optimizes ecosystem accessibility, HTTP caching, and effortless debugging without requiring `.proto` build toolchains.",
      },
    ],
    tradeOffs: {
      pros: [
        "gRPC cuts wire bytes and serialization CPU via binary Protobuf, multiplexes concurrent calls over HTTP/2, and provides native streaming + strict `.proto` contracts.",
        "REST + JSON works universally in browsers and developer tooling with zero codegen and human-readable payloads.",
      ],
      cons: [
        "gRPC requires `.proto` build pipelines, `grpc-web`/Envoy proxies for browsers, and L7-aware load balancing for HTTP/2 sockets.",
        "HTTP/1.1 + JSON suffers connection-pool HoL queueing under high concurrency, verbose wire overhead, and no native bidirectional streams.",
      ],
      useWhen:
        "Use gRPC for high-throughput internal microservice-to-microservice meshes and streaming pipelines; use REST/JSON at public and browser edges.",
      avoidWhen:
        "Forcing raw gRPC onto simple external CRUD endpoints where browser native compatibility and rapid debugging outweigh wire efficiency.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "REST model assumes 1.4x JSON text overhead + 380B HTTP/1.1 headers (420B for streaming workarounds) and a 6-connection pool cap.",
        "gRPC model assumes 0.55x Protobuf binary encoding + 46B per-call HTTP/2 HPACK/DATA/gRPC framing + 80B initial HPACK warmup over 1 TCP connection.",
      ],
      limitations: [
        "Analytical comparison model does not simulate packet loss recovery, gzip/brotli JSON compression, or HTTP/3 (QUIC) transport.",
        "Latency estimates represent idealized 20 ms RTT + 4 ms server work + deterministic serialization multipliers.",
      ],
      disclaimer:
        "Measure real compression, serialization CPU, and L7 proxy overhead on your exact message schemas—gzipped JSON can narrow raw wire-byte gaps while Protobuf still wins CPU parse speed.",
    },
    glossaryTermIds: ["grpc", "hol-blocking", "tail-latency"],
    references: [
      {
        id: "ref-grpc-core-concepts",
        title: "gRPC Core Concepts, Architecture, and Lifecycle",
        source: "Cloud Native Computing Foundation (gRPC Docs)",
        url: "https://grpc.io/docs/what-is-grpc/core-concepts/",
        kind: "documentation",
        note: "Covers unary/streaming RPCs, Protobuf IDL contracts, deadlines, and HTTP/2 framing.",
      },
      {
        id: "ref-rfc-9113",
        title: "RFC 9113: HTTP/2 Specification",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9113",
        kind: "rfc",
        note: "Defines multiplexed binary streams, flow control, and HPACK header compression underlying gRPC.",
      },
    ],
  },

  // =========================================================================
  // 54. Saga Pattern
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-54-saga-pattern",
    slug: "saga-pattern",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 54,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 19,
    prerequisites: [
      "t6-48-distributed-transactions-and-two-phase-commit",
      "t7-52-synchronous-vs-asynchronous-communication",
    ],
    tags: ["saga-pattern", "compensating-transactions", "orchestration", "choreography", "dirty-state"],
    title: "Saga Pattern",
    subtitle: "Backward semantic compensation, orchestration vs. choreography, and compensation failure",
    summary:
      "Model distributed multi-service workflows as sequential local ACID transactions paired with reverse compensating actions, compare Orchestration against Choreography, and inspect what happens when a compensation itself fails (`COMPENSATION_FAILED`).",
    learningObjectives: [
      "Replace blocking Two-Phase Commit (2PC) across microservices with a sequence of local ACID transactions (`reserve_inventory -> charge_payment -> schedule_shipping`) and reverse compensations.",
      "Contrast Orchestration (central `SagaOrchestrator` state machine) vs. Choreography (`DomainEventBus` event reactions) across coupling, visibility, and cyclic-dependency risks.",
      "Explain why Sagas lack ACID Isolation (dirty partial reads) and how a failed compensation (`COMPENSATION_FAILED`) requires idempotent retry, DLQ handling, and manual reconciliation.",
    ],
    theorySections: [
      {
        id: "saga-local-tx-and-compensations",
        heading: "Local ACID Transactions and Reverse Compensating Actions",
        summary:
          "Because microservices own private databases, Sagas undo prior committed steps semantically in reverse order rather than holding cross-service locks.",
        body: "Holding distributed row locks across multiple microservices with Two-Phase Commit (2PC) destroys availability and breaks across heterogeneous services (e.g., an external payment gateway API). The **Saga Pattern** splits a distributed workflow (`inventory-service.reserve_inventory` -> `payment-service.charge_payment` -> `shipping-service.schedule_shipping`) into independent **local ACID transactions**. If Step 3 (`schedule_shipping`) fails after Steps 1 and 2 have already committed locally, the Saga cannot magically rewind time—instead it executes explicit **compensating transactions** in reverse order: first `refund_payment` on `payment-service`, then `release_inventory` on `inventory-service`. Crucially, compensations must be **semantic** undos (issuing a refund ledger entry, not deleting history) and **idempotent**.",
        keyPoints: [
          "Each forward step commits locally immediately; there is no global cross-service `I` (Isolation) while the Saga is in flight.",
          "Steps are classified as compensatable (before pivot), pivot (point of no return, e.g., non-refundable capture), and retriable (must eventually succeed after pivot).",
          "In Choreography, services react to domain events (`reserve_inventory_completed`); in Orchestration, a central `SagaOrchestrator` commands each step and compensation.",
        ],
      },
      {
        id: "saga-compensation-failure",
        heading: "When Compensation Fails: `COMPENSATION_FAILED` & Recovery",
        summary:
          "Compensating transactions are network calls too—if `refund_payment` fails mid-rollback, the system enters dirty partial state requiring retries, DLQ, or reconciliation.",
        body: "A dangerous misconception is treating Saga rollback as guaranteed atomic undo. In reality, backward compensations can fail due to downstream outages, expired tokens, or bugs. If Step 3 (`schedule_shipping`) fails forward, the Saga initiates reverse rollback (`refund_payment` -> `release_inventory`). If `refund_payment` itself fails under `halt_on_failure` policy, rollback halts immediately: `payment-service` remains in `failed` compensation state, `inventory-service` remains `pending_reconciliation`, and the workflow enters **`COMPENSATION_FAILED`** with **dirty partial state** across both services. Production Saga engines must persist Saga state durably, retry compensations idempotently with exponential backoff, route exhausted failures to a **Dead Letter Queue (DLQ)**, and trigger manual ops reconciliation.",
        keyPoints: [
          "Orchestration makes complex multi-step compensation logic and `COMPENSATION_FAILED` alerts far easier to inspect and retry than decentralized Choreography.",
          "Every compensating endpoint (`refund_payment`, `release_inventory`) must be strictly **idempotent** so retries never double-refund a customer.",
          "Because intermediate local commits are visible before rollback completes, design UI/workflows around eventual state (`PENDING`, `CANCELLING`, `FAILED`) using semantic countermeasures (e.g., Reservation/Pending Hold).",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "microservices_pattern",
      scenarioKey: "saga-pattern",
      stepLabels: [
        "Trigger Forward Failure",
        "Run Reverse Compensations",
        "Observe Compensation Failure",
      ],
      challengeTargetSummary:
        "Fail Step 3 (Shipping) and inject Compensation Failure on refund_payment to observe COMPENSATION_FAILED",
      challengeValidationKey: "saga-compensation-failure",
    },
    guidedSteps: [
      {
        id: "saga-step-1",
        title: "Trigger Forward Failure and Observe Clean Semantic Rollback",
        instruction:
          "Leave `Inject Compensation Failure` OFF and click `Fail Step 3 (Shipping)` to watch reverse-order compensations execute.",
        recommendedAction:
          "Select `Fail Step 3 (Shipping)` and read the Execution Trace for steps #1–#5.",
        observationPrompt:
          "Steps 1 (`reserve_inventory`) and 2 (`charge_payment`) succeeded forward; when Step 3 fails, the Saga runs `refund_payment` then `release_inventory`, ending in `COMPENSATED`.",
      },
      {
        id: "saga-step-2",
        title: "Compare Orchestration vs. Choreography Trace",
        instruction:
          "Toggle Coordination Mode between `Orchestration` and `Choreography` while keeping Step 3 failed.",
        recommendedAction:
          "Switch between Orchestration and Choreography and inspect the coordinator labels in the Execution Trace.",
        observationPrompt:
          "Notice Orchestration centralizes state transitions in `SagaOrchestrator`, whereas Choreography relies on `DomainEventBus` event chaining across decoupled services.",
      },
      {
        id: "saga-step-3",
        title: "Inject Compensation Failure to Observe Dirty Partial State",
        instruction:
          "With `Fail Step 3 (Shipping)` still active, toggle `Inject Compensation Failure (refund_payment)` to `ON`.",
        recommendedAction:
          "Click `ON` next to `Inject Compensation Failure (refund_payment)` and examine the alert banner and trace.",
        observationPrompt:
          "The Saga halts in `COMPENSATION_FAILED`: `payment-service` failed `refund_payment`, `inventory-service` stays `pending_reconciliation`, and both appear as dirty services requiring idempotent retry/DLQ/manual ops.",
      },
    ],
    experiments: [
      {
        id: "saga-exp-step2-vs-step3",
        title: "Why Failing Step 2 Does Not Trigger `refund_payment`",
        hypothesis:
          "Setting Forward Failure to `Fail Step 2 (Payment)` with `Inject Compensation Failure: ON` still ends cleanly in `COMPENSATED` because `charge_payment` never succeeded.",
        controlsToAdjust: [
          "Inject Forward Failure -> Fail Step 2 (Payment)",
          "Inject Compensation Failure -> ON",
        ],
        expectedObservation:
          "A warning banner explains that Step 2 failed forward, so only Step 1 (`release_inventory`) runs in reverse—`refund_payment` is skipped.",
        takeaway:
          "Backward compensation only runs for steps strictly prior to the failed forward step (`i < failedStepIndex`).",
      },
      {
        id: "saga-exp-choreography-visibility",
        title: "Tracing Failure Recovery Across Coordination Modes",
        hypothesis:
          "Both Orchestration and Choreography enter `COMPENSATION_FAILED` when Step 3 and `refund_payment` fail, but Orchestration provides a single authoritative state owner for DLQ alerting.",
        controlsToAdjust: [
          "Fail Step 3 (Shipping) + Compensation Failure ON",
          "Toggle Coordination Mode -> Orchestration vs. Choreography",
        ],
        expectedObservation:
          "Both modes emit the `saga-dlq-reconciler` alert event and list `payment-service, inventory-service` as dirty partial state.",
        takeaway:
          "Use Choreography for simple 2–3 step event notifications, and Orchestration when multi-step error handling, retries, and compensation audits matter.",
      },
    ],
    challenge: {
      id: "saga-challenge-compensation-failed",
      title: "Expose Compensation Failure & Dirty State Recovery",
      prompt:
        "Trigger a forward failure at Step 3 (`shipping-service`) after Steps 1 and 2 have committed, and inject a compensation failure on `refund_payment` so the Saga enters `COMPENSATION_FAILED`.",
      hints: [
        "Click `Fail Step 3 (Shipping)` under Inject Forward Failure.",
        "Click `ON` under `Inject Compensation Failure (refund_payment)`.",
      ],
      successMessage:
        "Compensation failure observed! You saw firsthand why Sagas require durable state, idempotent compensation retries, DLQs, and reconciliation for dirty partial state.",
    },
    nodeExplanations: [
      {
        nodeId: "saga-coordinator",
        label: "Saga Coordinator (Orchestrator / Event Bus)",
        role: "Executes sequential local ACID steps (`reserve_inventory`, `charge_payment`, `schedule_shipping`) and triggers reverse compensations on failure.",
        healthyBehavior:
          "Completes all forward steps (`COMPLETED`) or cleanly compensates prior commits (`COMPENSATED`) on forward failure.",
        failureMode:
          "Enters `COMPENSATION_FAILED` if a backward compensating transaction fails, requiring persistent retry loops or DLQ intervention.",
        tuningTip:
          "Persist every Saga transition in a durable state machine log (Temporal, Step Functions, or DB state table) so coordinator crashes resume cleanly.",
      },
      {
        nodeId: "payment-inventory-participants",
        label: "Participant Services & Dirty State",
        role: "Autonomous microservices (`inventory-service`, `payment-service`, `shipping-service`) committing local database transactions independently.",
        healthyBehavior:
          "Commits forward steps atomically locally and exposes idempotent compensating APIs (`release_inventory`, `refund_payment`).",
        failureMode:
          "Because Sagas lack global Isolation, intermediate commits stay visible until compensated; if `refund_payment` fails, both `payment-service` and `inventory-service` retain dirty partial state.",
        tuningTip:
          "Use semantic holds/pending states (`PENDING_REFUND`, `RESERVED`) to prevent external anomalies while compensations execute or retry.",
      },
    ],
    quiz: [
      {
        id: "saga-q1",
        conceptTag: "saga-vs-2pc",
        question:
          "Why do microservice architectures generally prefer **Sagas** over **Two-Phase Commit (2PC)** for workflows like Order -> Payment -> Shipping?",
        options: [
          {
            id: "a",
            text: "2PC holds locks across services and blocks indefinitely if the coordinator crashes after Prepare, whereas Sagas commit short local transactions and recover via asynchronous compensations.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sagas provide strict global Serializable isolation across all microservices automatically.",
            whyWrong: "Sagas sacrifice global Isolation (the 'I' in ACID) because intermediate local commits are visible immediately.",
          },
          {
            id: "c",
            text: "2PC cannot commit rows inside a single PostgreSQL database.",
            whyWrong: "2PC coordinates across multiple participants; single-DB transactions don't even need 2PC.",
          },
          {
            id: "d",
            text: "Sagas delete the need for any compensating logic when Step 3 fails.",
            whyWrong: "Compensating transactions are the core rollback mechanism of Sagas.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Sagas avoid distributed lock holding and cross-service coordinator blocking—especially vital when calling external APIs (like Stripe or FedEx) that don't speak XA/2PC.",
      },
      {
        id: "saga-q2",
        conceptTag: "compensation-failure",
        question:
          "If Step 3 (`schedule_shipping`) fails and then Step 2's backward compensation (`refund_payment`) ALSO fails (`COMPENSATION_FAILED`), what state is the system in?",
        options: [
          {
            id: "a",
            text: "Dirty partial state: `payment-service` still holds the charge and `inventory-service` still holds the reservation (`pending_reconciliation`), requiring idempotent retry, DLQ routing, or ops reconciliation.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All three services automatically revert via hardware memory snapshots.",
            whyWrong: "Committed local DB transactions cannot revert automatically once committed.",
          },
          {
            id: "c",
            text: "Step 3 (`schedule_shipping`) is promoted to `COMPLETED` to keep things consistent.",
            whyWrong: "Failed forward steps remain failed; the system must safely retry compensation.",
          },
          {
            id: "d",
            text: "Only `shipping-service` is dirty; Steps 1 and 2 never committed.",
            whyWrong: "Steps 1 and 2 already committed locally during forward execution.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Compensations are not immune to failure. Production Sagas treat compensations as retriable operations backed by idempotency keys, DLQs, and alerting.",
      },
      {
        id: "saga-q3",
        conceptTag: "idempotency-in-saga",
        question:
          "Why MUST every Saga forward and compensating action (such as `refund_payment`) be **idempotent**?",
        options: [
          {
            id: "a",
            text: "Because network timeouts and coordinator restarts retry failed/ambiguous calls at-least-once—without idempotency keys, retrying `refund_payment` could refund the customer twice.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because idempotency converts Choreography into 2PC automatically.",
            whyWrong: "Idempotency makes retries safe; it does not turn a Saga into 2PC.",
          },
          {
            id: "c",
            text: "Because SQL databases forbid executing `UPDATE` statements without an idempotency key.",
            whyWrong: "Idempotency is an application/API design guarantee, not a SQL syntax constraint.",
          },
          {
            id: "d",
            text: "So that Step 1 executes after Step 3.",
            whyWrong: "Step ordering is governed by the Saga definition, not idempotency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "When `refund_payment` times out, the orchestrator cannot distinguish 'server never got it' from 'refund succeeded but ACK was lost'—only idempotent retry guarantees exact-once financial impact.",
      },
      {
        id: "saga-q4",
        conceptTag: "orchestration-vs-choreography",
        question:
          "When does **Saga Orchestration** usually beat **Saga Choreography**?",
        options: [
          {
            id: "a",
            text: "When a workflow spans 4+ steps with conditional branching, timeouts, and complex compensation tracking where a single visible state machine avoids spaghetti event cycles.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When you want zero services to know anything about workflow progress or compensation failures.",
            whyWrong: "Orchestration specifically gives one component explicit visibility and control over workflow state.",
          },
          {
            id: "c",
            text: "When you want to eliminate all databases across microservices.",
            whyWrong: "Orchestrators themselves persist workflow state in a durable database.",
          },
          {
            id: "d",
            text: "When choreography services already communicate strictly via synchronous HTTP/1.1 polling.",
            whyWrong: "Choreography is event-driven via a domain event bus, not synchronous polling.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Choreography shines for simple 2–3 service event reactions; once workflows grow complex, Orchestration (e.g., Temporal, Step Functions) keeps state and failure recovery intelligible.",
      },
      {
        id: "saga-q5",
        conceptTag: "lack-of-isolation",
        question:
          "What concurrency anomaly can occur in a Saga because each service commits locally before the whole Saga finishes?",
        options: [
          {
            id: "a",
            text: "Dirty reads / lost updates across sagas—for example, another customer sees temporarily reserved stock or an uncommitted credit limit before compensation finishes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "DNS records expire every 1 millisecond.",
            whyWrong: "Saga isolation anomalies affect domain data visibility, not DNS TTLs.",
          },
          {
            id: "c",
            text: "Every service automatically escalates to `SERIALIZABLE` isolation globally.",
            whyWrong: "Local `SERIALIZABLE` inside each DB does not isolate across separate service transactions.",
          },
          {
            id: "d",
            text: "The Outbox table deletes all historical events.",
            whyWrong: "Outbox tables remain unaffected by Saga isolation behavior.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without global Isolation, designers apply countermeasures like semantic locks (`PENDING` status), commutative operations, or version checks.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Uber / Airbnb Booking & Ride Workflows (Cadence / Temporal)",
        scenario:
          "Multi-step trip/booking orchestration coordinates payment holds, host/driver assignment, calendar locks, and notifications across separate services.",
        whyItFits:
          "Durable orchestration logs replay exact Saga state after worker crashes and drive reliable idempotent compensations if any step fails.",
      },
      {
        system: "AWS Step Functions E-Commerce Order Pipelines",
        scenario:
          "Order processing orchestrates inventory reservation, fraud scoring, payment capture, and shipping label creation with explicit Catch/Retry compensation states.",
        whyItFits:
          "Provides clear visual state transitions, bounded retry backoff, and DLQ/SNS alerting when any compensation hits `COMPENSATION_FAILED`.",
      },
    ],
    tradeOffs: {
      pros: [
        "Maintains eventual cross-service consistency without distributed 2PC lock blocking and works with external third-party APIs.",
        "Each service retains strict autonomy over its own local database and ACID transactions.",
      ],
      cons: [
        "No global ACID Isolation—intermediate states are observable, requiring semantic countermeasures (`PENDING` flags, semantic locks).",
        "Requires designing idempotent compensating transactions and operating DLQ/reconciliation tooling for `COMPENSATION_FAILED` edge cases.",
      ],
      useWhen:
        "Coordinating business workflows spanning multiple independent microservice databases or external APIs where blocking 2PC is unacceptable.",
      avoidWhen:
        "All involved tables live inside one database or modular monolith where a single local ACID transaction (`BEGIN ... COMMIT`) solves it cleanly.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "`SagaOrchestratorModel` executes 3 fixed steps (`inventory-service`, `payment-service`, `shipping-service`) using `halt_on_failure` compensation policy.",
        "Injection flags deterministically fail one chosen forward step and/or `refund_payment` during reverse rollback.",
      ],
      limitations: [
        "Does not simulate automated retry backoff recovery inside the visualizer—`COMPENSATION_FAILED` stops immediately to highlight dirty partial state and DLQ escalation.",
        "Does not simulate concurrent overlapping Sagas competing on the same SKU row (no semantic lock contention modeled).",
      ],
      disclaimer:
        "In production orchestration engines (such as Temporal or Durable Functions), compensations retry with backoff before alerting operators or routing to a DLQ.",
    },
    glossaryTermIds: ["saga-pattern", "two-phase-commit", "idempotency"],
    references: [
      {
        id: "ref-garcia-molina-sagas",
        title: "Sagas (Original Paper)",
        source: "Hector Garcia-Molina & Kenneth Salem, ACM SIGMOD (1987)",
        kind: "paper",
        note: "Original paper introducing long-lived transactions decomposed into sub-transactions with semantic compensations.",
      },
      {
        id: "ref-richardson-saga",
        title: "Microservices Pattern: Saga (Orchestration & Choreography)",
        source: "Chris Richardson, microservices.io",
        url: "https://microservices.io/patterns/data/saga.html",
        kind: "documentation",
        note: "Practical guide to compensatable vs. pivot vs. retriable transactions and isolation countermeasures.",
      },
    ],
  },

  // =========================================================================
  // 55. Transactional Outbox Pattern
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-55-transactional-outbox-pattern",
    slug: "transactional-outbox-pattern",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 55,
    order: 7,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t4-28-acid-transactions", "t7-54-saga-pattern"],
    tags: ["transactional-outbox", "dual-write", "cdc", "idempotency", "at-least-once"],
    title: "Transactional Outbox Pattern",
    subtitle: "Eliminating dual-write event loss via atomic DB outbox commits and idempotent consumers",
    summary:
      "Diagnose why writing to a database and publishing to a message broker separately (dual-write) loses events on crash, then pair the Transactional Outbox + Relay with Idempotent Consumers for zero lost events and zero duplicate side effects.",
    learningObjectives: [
      "Demonstrate the **dual-write crash window**: committing an order in SQL and crashing before publishing `OrderCreated` permanently leaves downstream services out of sync.",
      "Implement the **Transactional Outbox** by committing the domain row (`orders`) and an event row (`outbox_events`) inside one atomic local ACID transaction.",
      "Explain why an Outbox Relay (polling or Debezium CDC) provides **at-least-once** delivery—and why **consumer idempotency** (`processed_events`) is mandatory to prevent duplicate side effects after relay restarts.",
    ],
    theorySections: [
      {
        id: "outbox-dual-write-flaw",
        heading: "Why Dual-Writing DB + Broker Fails Under Crashes",
        summary:
          "Without distributed 2PC across your database and Kafka/RabbitMQ, two separate network writes cannot be made atomic—creating silent lost events or phantom events.",
        body: "Services routinely need to update their database *and* emit a domain event (`OrderCreated`) to a message broker. A naive **Dual-Write** either: (a) commits the `orders` row first, then calls `broker.publish(OrderCreated)`—if the process crashes or the broker is unreachable right between those two lines, the order exists in the database forever while downstream billing/shipping never hear about it (`lostEvents = 1`); or (b) publishes to the broker *before* committing the DB transaction—if the DB transaction rolls back or fails a constraint, downstream consumers act on a phantom order that never existed. Wrapping a DB and a message broker in 2PC is unsupported or painfully slow, so dual-write inevitably drifts out of sync.",
        keyPoints: [
          "Dual-writing across two distinct systems (SQL DB + Broker) always has a crash or partition window.",
          "Committing DB first loses events on crash (`lostEvents > 0`); publishing to broker first creates phantom events on DB rollback.",
          "Reversing the order never fixes the fundamental lack of cross-system atomicity.",
        ],
      },
      {
        id: "outbox-atomic-plus-idempotent",
        heading: "Atomic Outbox Commit + Relay + Idempotent Consumer",
        summary:
          "Storing events inside the same ACID database transaction guarantees durability; pairing at-least-once relay retries with consumer deduplication achieves safe end-to-end consistency.",
        body: "The **Transactional Outbox Pattern** eliminates dual-write by writing *only* to one transactional store during the request: inside a single `BEGIN ... COMMIT` block, `orders-service` inserts the `orders` row *and* inserts an `outbox_events` row (`status = 'pending'`). Either both commit or both roll back atomically! Afterward, an asynchronous **Outbox Relay** (either a periodic `SELECT ... WHERE status = 'pending'` poller or a low-latency **Change Data Capture (CDC)** reader like Debezium tailing PostgreSQL WAL) publishes pending rows to the broker and marks them `sent`. Notice the subtle catch modeled in our lab: if the relay publishes `OrderCreated` to the broker and crashes *before* marking `status = 'sent'`, it restarts and republishes the same event (`duplicateDeliveries = 1`, **at-least-once**). Therefore, downstream consumers MUST record processed `event_id`s (`processed_events` table) to skip duplicates idempotently (`0` duplicate side effects!).",
        keyPoints: [
          "Single local ACID transaction guarantees `dbOrderCommitted === outboxRowCommitted` (`0` lost events).",
          "Relay crashes after broker ACK produce duplicate deliveries (at-least-once semantics).",
          "Transactional Outbox + Relay Retries + Consumer Idempotency = **0 lost events** AND **0 duplicate side effects**.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "microservices_pattern",
      scenarioKey: "transactional-outbox",
      stepLabels: [
        "Observe Dual-Write Lost Event",
        "Enable Transactional Outbox",
        "Enable Consumer Idempotency",
      ],
      challengeTargetSummary:
        "Run Crash After DB Commit under Transactional Outbox with Consumer Idempotency ON (0 lost, 0 duplicate side effects)",
      challengeValidationKey: "outbox-safe-relay",
    },
    guidedSteps: [
      {
        id: "outbox-step-1",
        title: "Observe Dual-Write Data Loss on Crash",
        instruction:
          "Start at the default state (`Dual-Write (Anti-Pattern)` + `Crash After DB Commit: ON`) and inspect the Execution Step Trace and metrics.",
        recommendedAction:
          "Review `lostEvents: 1` and the `Inconsistent State!` badge on `order-1`.",
        observationPrompt:
          "Notice step #1 committed `order-1` to `local_db`, then step #2 crashed before broker publish—leaving `outbox_events Status: NONE` and `1` permanently lost event.",
      },
      {
        id: "outbox-step-2",
        title: "Switch to Transactional Outbox (Observe At-Least-Once Duplicate)",
        instruction:
          "Click `Transactional Outbox` while keeping `Crash After DB Commit: ON`, `Relay Retries: ON`, and `Consumer Idempotent: OFF`.",
        recommendedAction:
          "Switch Pattern to `Transactional Outbox` and inspect steps #1–#7 in the Execution Trace.",
        observationPrompt:
          "`lostEvents` drops to `0` because `outbox_events` survived the crash! However, when the relay crashed right after delivery #1 and retried, the non-idempotent consumer applied `1` duplicate side effect!",
      },
      {
        id: "outbox-step-3",
        title: "Enable Consumer Idempotency for End-to-End Safety",
        instruction:
          "Click `ON` under `Consumer Idempotent` while keeping `Transactional Outbox`, `Crash After DB Commit: ON`, and `Relay Retries: ON`.",
        recommendedAction:
          "Toggle `Consumer Idempotent: ON` and verify `DB & Broker Consistent`.",
        observationPrompt:
          "Delivery #2 still happens at the broker (`duplicateDeliveries: 1`), but the consumer checks `processed_events`, logs `IDEMPOTENT_DEDUP_SKIP`, and ends with `0` lost events and `0` duplicate side effects.",
      },
    ],
    experiments: [
      {
        id: "outbox-exp-relay-disabled",
        title: "What Happens If the Outbox Relay Never Runs?",
        hypothesis:
          "With `Transactional Outbox`, `Crash After DB Commit: ON`, and `Relay Retries: OFF`, events are NOT lost (`lostEvents: 0`) yet remain stuck in `PENDING` until a relay recovers.",
        controlsToAdjust: [
          "Pattern -> Transactional Outbox",
          "Crash After DB Commit -> ON",
          "Relay Retries -> OFF",
        ],
        expectedObservation:
          "`outbox_events Status` stays `PENDING`, `lostEvents` is `0`, and `stateConsistent` flags inconsistent until Relay Retries are re-enabled.",
        takeaway:
          "The Outbox table guarantees durability on disk, while an active, monitored Relay/CDC process guarantees eventual delivery.",
      },
      {
        id: "outbox-exp-happy-path-illusion",
        title: "Why Dual-Write Looks 'Fine' in Local Testing",
        hypothesis:
          "Turning `Crash After DB Commit` OFF under `Dual-Write` produces `DB & Broker Consistent`, hiding the race condition until production crashes happen.",
        controlsToAdjust: [
          "Pattern -> Dual-Write (Anti-Pattern)",
          "Crash After DB Commit -> OFF",
        ],
        expectedObservation:
          "Steps #1–#3 succeed cleanly with `0` lost events, giving false confidence that dual-write works.",
        takeaway:
          "Dual-write bugs rarely appear on a developer laptop—they surface silently under OOM kills, pod evictions, and broker timeouts in production.",
      },
    ],
    challenge: {
      id: "outbox-challenge-safe-relay",
      title: "Achieve Crash-Safe Event Publishing",
      prompt:
        "Survive a `Crash After DB Commit: ON` under `Transactional Outbox` with `Relay Retries: ON` and `Consumer Idempotent: ON` so `lostEvents === 0`, `Duplicate Side Effects === 0`, and state stays consistent.",
      hints: [
        "Select `Transactional Outbox` under Pattern and ensure `Crash After DB Commit` is `ON` and `Relay Retries` is `ON`.",
        "Toggle `Consumer Idempotent` to `ON` so the relay's at-least-once redelivery is deduplicated cleanly.",
      ],
      successMessage:
        "Crash-safe publishing verified! Atomic outbox commit prevented event loss, and consumer idempotency prevented duplicate side effects on relay retry.",
    },
    nodeExplanations: [
      {
        nodeId: "local-acid-outbox",
        label: "Local DB + `outbox_events` Table",
        role: "Commits both the business entity (`orders`) and its serialized domain event (`outbox_events`, `status='pending'`) in one local ACID transaction.",
        healthyBehavior:
          "Guarantees zero lost events and zero phantom events because business state and outbox row share the same WAL commit.",
        failureMode:
          "Without an Outbox (Dual-Write), crashing after committing `orders` loses the event permanently; if outbox rows aren't cleaned up, table bloat slows polling.",
        tuningTip:
          "Index `outbox_events(status, created_at)` for polling relays, or delete/partition old `sent` rows regularly (or use CDC so no status update is needed).",
      },
      {
        nodeId: "outbox-relay-consumer",
        label: "Outbox Relay / CDC + Idempotent Consumer",
        role: "Reads committed `outbox_events` (via polling or WAL CDC), publishes at-least-once to the broker, and pairs with consumer-side `processed_events` deduplication.",
        healthyBehavior:
          "Recovers from relay crashes automatically and deduplicates redeliveries via unique `eventId` tracking (`IDEMPOTENT_DEDUP_SKIP`).",
        failureMode:
          "If `Consumer Idempotent` is OFF, a relay crash between publishing and marking `sent` causes duplicate downstream side effects (e.g., double emails or double wallet credits).",
        tuningTip:
          "Store consumer `processed_events` inside the *same* local database transaction as the consumer's business update for true atomic deduplication.",
      },
    ],
    quiz: [
      {
        id: "outbox-q1",
        conceptTag: "dual-write-flaw",
        question:
          "Suppose a developer changes Dual-Write to publish to Kafka *first*, and only commit the PostgreSQL `orders` row *second*. Does this solve the dual-write problem?",
        options: [
          {
            id: "a",
            text: "No—it merely flips the failure mode: if PostgreSQL rolls back or crashes after the Kafka publish, consumers receive a phantom `OrderCreated` event for an order that never persisted.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—Kafka automatically rolls back already-published topic offsets if PostgreSQL fails.",
            whyWrong: "Brokers do not subscribe to downstream PostgreSQL transaction rollbacks.",
          },
          {
            id: "c",
            text: "Yes—because publishing to Kafka first runs inside PostgreSQL's WAL.",
            whyWrong: "Kafka and PostgreSQL maintain completely separate logs.",
          },
          {
            id: "d",
            text: "No—only because Kafka rejects messages sent before SQL commits.",
            whyWrong: "Kafka accepts messages normally without knowing about pending SQL commits.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Reordering two non-atomic writes across separate systems only trades 'lost events' for 'phantom events'; true atomicity requires writing to one ACID store first (Transactional Outbox).",
      },
      {
        id: "outbox-q2",
        conceptTag: "relay-at-least-once",
        question:
          "Why does the Transactional Outbox Relay guarantee **at-least-once** delivery rather than pure exactly-once broker delivery?",
        options: [
          {
            id: "a",
            text: "If the relay publishes an event to the broker and crashes right before marking `outbox_events.status = 'sent'`, the restarted relay sees the row still `pending` and republishes it.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because SQL `BEGIN ... COMMIT` duplicates every row twice by default.",
            whyWrong: "ACID commits insert each row once; duplication comes from the separate relay-to-broker + mark-sent boundary.",
          },
          {
            id: "c",
            text: "Because message brokers drop every second message intentionally.",
            whyWrong: "Brokers preserve messages; relay crash recovery triggers re-reads.",
          },
          {
            id: "d",
            text: "Because `outbox_events` uses `READ UNCOMMITTED` isolation.",
            whyWrong: "Relays only read committed outbox rows.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Notice the relay itself does a two-step transition (broker publish -> update `sent` or advance CDC offset), making at-least-once redelivery unavoidable and consumer idempotency essential.",
      },
      {
        id: "outbox-q3",
        conceptTag: "polling-vs-cdc",
        question:
          "How does a **CDC-based Outbox Relay** (e.g., Debezium tailing PostgreSQL WAL) improve upon a periodic `SELECT ... WHERE status = 'pending'` poller?",
        options: [
          {
            id: "a",
            text: "CDC streams committed WAL changes in near real-time with minimal extra `SELECT`/`UPDATE` query load on the primary DB and preserves commit order cleanly.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "CDC eliminates the need for the `outbox_events` table or consumer idempotency.",
            whyWrong: "You still insert into `outbox_events` inside the ACID tx, and CDC relays still deliver at-least-once.",
          },
          {
            id: "c",
            text: "CDC turns PostgreSQL into a client-side browser cache.",
            whyWrong: "CDC tails server-side database transaction logs.",
          },
          {
            id: "d",
            text: "Polling cannot read rows committed inside ACID transactions.",
            whyWrong: "Polling reads committed rows fine; its trade-offs are polling interval latency and extra DB queries.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Polling is simple to start with, while WAL-based CDC avoids repetitive `SELECT` polling overhead and lowers relay latency from seconds to milliseconds.",
      },
      {
        id: "outbox-q4",
        conceptTag: "consumer-deduplication",
        question:
          "Where should a downstream consumer record `processed_events(event_id)` to guarantee safe deduplication under crashes?",
        options: [
          {
            id: "a",
            text: "Inside the same local ACID database transaction as the consumer's business table update (with a `PRIMARY KEY` / `UNIQUE` constraint on `event_id`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Only inside a volatile JavaScript `Set` in the consumer container's RAM.",
            whyWrong: "An in-memory `Set` wipes out on pod restart, breaking deduplication.",
          },
          {
            id: "c",
            text: "Inside the producer's browser `localStorage`.",
            whyWrong: "Backend async consumers cannot query end-user browser storage.",
          },
          {
            id: "d",
            text: "Nowhere—disabling Relay Retries is safer than storing `event_id`.",
            whyWrong: "Disabling retries loses delivery guarantees whenever the relay restarts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Combining the business mutation and `INSERT INTO processed_events(event_id)` in one local DB transaction makes consumer deduplication atomic and crash-safe.",
      },
      {
        id: "outbox-q5",
        conceptTag: "outbox-retention",
        question:
          "What operational maintenance issue occurs if a high-throughput service writes millions of rows to `outbox_events` using a polling relay without cleanup?",
        options: [
          {
            id: "a",
            text: "Unbounded `outbox_events` table bloat slows index scans for `status = 'pending'`, degrades vacuuming, and wastes disk IOPS.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "PostgreSQL automatically converts the outbox table into a Protobuf schema.",
            whyWrong: "Table growth never converts SQL schemas into Protobuf.",
          },
          {
            id: "c",
            text: "Consumers stop checking `processed_events` once the table hits 10,000 rows.",
            whyWrong: "Consumer deduplication operates independently of producer outbox size.",
          },
          {
            id: "d",
            text: "Dual-write atomicity becomes supported without an outbox.",
            whyWrong: "Table size never creates cross-system atomicity.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Periodically purge/archive `sent` rows (or delete immediately in CDC-based pipelines—WAL still captures the `INSERT` even if the row is deleted right after).",
      },
    ],
    realWorldUseCases: [
      {
        system: "Debezium + PostgreSQL Outbox Event Router",
        scenario:
          "Microservices insert business rows and an `outbox` row in one Postgres transaction while Debezium tails the WAL and publishes cleanly to Kafka topics.",
        whyItFits:
          "Guarantees zero lost order/payment events during container crashes without polling queries hammering the primary DB.",
      },
      {
        system: "Shopify / Financial Ledger Event Publishing",
        scenario:
          "Ledger mutations commit alongside outbox job rows, ensuring downstream webhooks, search indexes, and fraud checks never miss a committed state change.",
        whyItFits:
          "Couples strict ACID financial durability with reliable asynchronous fan-out.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates dual-write lost events and phantom events using standard single-database ACID transactions (no 2PC needed).",
        "Preserves per-aggregate event commit ordering when tailed via WAL CDC or ordered sequence columns.",
      ],
      cons: [
        "Requires extra `outbox_events` schema, relay/CDC infrastructure, and periodic table compaction/cleanup.",
        "Delivers at-least-once semantics, requiring idempotent consumers (`processed_events`) downstream.",
      ],
      useWhen:
        "Any microservice must atomically mutate its own database AND reliably emit domain events to a message broker.",
      avoidWhen:
        "Using an Event-Sourced store directly as the source of truth (where the event log itself *is* the primary database) or for non-critical fire-and-forget metrics.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "`OutboxRelayModel` simulates relay recovery by forcing a relay crash right after delivery #1 (`simulateRelayCrashBeforeMarkSent = true`) when `crashAfterDbCommit && relayRetriesEnabled`, demonstrating at-least-once redelivery.",
        "Idempotent consumer tracks `eventId` in an in-memory `Set` representing a durable `processed_events` unique table.",
      ],
      limitations: [
        "Does not model polling latency vs. Debezium WAL CDC lag, outbox table bloat/vacuuming, or multi-partition ordering across parallel relays.",
        "Models single-order writes sequentially rather than concurrent worker contention on `SKIP LOCKED` outbox polling.",
      ],
      disclaimer:
        "Production outbox consumers must persist deduplication IDs in a durable database table (or transactional store) inside the same local transaction as the side effect.",
    },
    glossaryTermIds: ["transactional-outbox", "acid", "idempotency"],
    references: [
      {
        id: "ref-richardson-outbox",
        title: "Microservices Pattern: Transactional Outbox",
        source: "Chris Richardson, microservices.io",
        url: "https://microservices.io/patterns/data/transactional-outbox.html",
        kind: "documentation",
        note: "Defines atomic outbox persistence alongside Polling Publisher and Transaction Log Tailing (CDC) variants.",
      },
      {
        id: "ref-debezium-outbox",
        title: "Debezium Outbox Event Router Documentation",
        source: "Debezium / Red Hat",
        url: "https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html",
        kind: "documentation",
        note: "Production WAL-based CDC architecture transforming transactional outbox inserts directly into broker events.",
      },
    ],
  },

  // =========================================================================
  // 56. CQRS and Event Sourcing
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t7-56-cqrs-and-event-sourcing",
    slug: "cqrs-and-event-sourcing",
    trackId: "track-07",
    trackSlug: "microservices",
    number: 56,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 19,
    prerequisites: [
      "t5-37-kafka-partitions",
      "t7-55-transactional-outbox-pattern",
    ],
    tags: ["cqrs", "event-sourcing", "read-projections", "event-replay", "eventual-consistency"],
    title: "CQRS and Event Sourcing",
    subtitle: "Separating write-side immutable event logs from rebuildable read-side projections",
    summary:
      "Separate write commands from optimized read views (CQRS) backed by an append-only Event Log (Event Sourcing), observe eventual-consistency lag on materialized projections, and deterministically rebuild read views from offset 0.",
    learningObjectives: [
      "Distinguish **CQRS** (Command Query Responsibility Segregation) from **Event Sourcing** (persisting immutable facts like `OrderCreated`, `ItemAdded`, `PaymentAuthorized` instead of overwriting mutable rows).",
      "Observe how asynchronous projection lag (`lagEvents > 0`) causes the materialized read view to temporarily trail the write-side event log.",
      "Demonstrate **deterministic replay from offset 0**: dropping a corrupted or outdated read model and rebuilding exact state + checksum directly from the append-only log.",
    ],
    theorySections: [
      {
        id: "cqrs-vs-event-sourcing-distinction",
        heading: "CQRS vs. Event Sourcing: Complementary but Distinct",
        summary:
          "CQRS separates write and read models; Event Sourcing replaces mutable state overwrites with an immutable append-only log of domain facts.",
        body: "**CQRS (Command Query Responsibility Segregation)** simply states that write models (commands enforcing business invariants) and read models (denormalized query projections) do not have to share the same schema or database—for example, writing normalized orders to PostgreSQL while querying a denormalized Elasticsearch/Redis view. **Event Sourcing** goes a step further on the write side: instead of running `UPDATE orders SET status = 'SHIPPED'` and destroying prior history, you append immutable past-tense domain events (`@0 OrderCreated`, `@1 ItemAdded`, `@2 PaymentAuthorized`, `@3 OrderShipped`) to an append-only log. Current state is derived by folding those events from offset 0—giving a complete audit trail, temporal debugging, and the freedom to spin up brand-new read projections retroactively.",
        keyPoints: [
          "You can use CQRS without Event Sourcing (e.g., PostgreSQL primary + async Elastic read view), and Event Sourcing usually pairs with CQRS because querying raw event streams directly is slow.",
          "Event Sourcing treats the append-only event log as the single source of truth; materialized views are disposable caches derived from it.",
          "Writing immutable events is append-only (`O(1)` sequential writes) and preserves rich business intent (`ItemRemoved` vs. overwriting `total`).",
        ],
      },
      {
        id: "cqrs-lag-and-replay-from-zero",
        heading: "Eventual-Consistency Projection Lag and Replay From Offset 0",
        summary:
          "Async read projections exhibit temporary lag behind the write log, yet any view can be dropped and deterministically replayed from offset 0.",
        body: "Because read-side projections consume the write-side event log asynchronously, a projection lagging by 1 or 2 events (`lagEvents > 0`) temporarily shows stale totals or statuses (`Order Status: CREATED` in the read view even though `@2 PaymentAuthorized` and `@3 OrderShipped` are already committed in the event log). Catching up advances the projection cursor to the log tail (`lagEvents = 0`). Even more powerfully, if a bug corrupted a read projection or product teams need a brand-new analytics dashboard view, you can drop the read table completely and call **`Rebuild Read Model from Offset 0`**: replaying every event deterministically reconstructs identical totals, items, tracking numbers, and checksums. Over years of growth, periodic **snapshots** (saving state at offset 100,000) bound replay time.",
        keyPoints: [
          "Read views lag behind the write log whenever asynchronous projection workers trail recent appends (`lagEvents = logLength - appliedEventCount`).",
          "Replaying from offset 0 requires **pure, deterministic** projection handlers (no `Date.now()`, random UUIDs, or live external HTTP calls during replay!).",
          "Event schema evolution (upcasting old event versions) and periodic snapshots are critical operational disciplines in long-lived event-sourced systems.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "microservices_pattern",
      scenarioKey: "cqrs-event-sourcing",
      stepLabels: [
        "Append Events With Lag",
        "Observe Stale Read Projection",
        "Rebuild Read Model From Offset 0",
      ],
      challengeTargetSummary:
        "Append >= 3 events with projection lag > 0, then rebuild/catch up read model to 0 lag",
      challengeValidationKey: "cqrs-replay-rebuild",
    },
    guidedSteps: [
      {
        id: "cqrs-step-1",
        title: "Append Domain Events With Projection Lag > 0",
        instruction:
          "Keep `Projection Lag` set to `2 events` (default), then append at least 3 events in order: `+ OrderCreated`, `+ ItemAdded`, `+ PaymentAuthorized` (and optionally `+ OrderShipped`).",
        recommendedAction:
          "Click `+ OrderCreated`, `+ ItemAdded`, `+ ItemAdded` or `+ PaymentAuthorized` while Projection Lag is `2 events`.",
        observationPrompt:
          "Notice the Write Side shows 3+ committed events (`@0`, `@1`, `@2`), while the Read Side only projected `@0`, leaving `@1` and `@2` marked `lagging` (`lagEvents: 2`).",
      },
      {
        id: "cqrs-step-2",
        title: "Inspect Stale Materialized Read View vs. Authoritative Log",
        instruction:
          "Compare the Read Side fields (`Order Status`, `Order Total`, `Authorized`, `Items projected`) against the lagging events on the Write Side.",
        recommendedAction:
          "Inspect how `Order Total` or `Order Status` in the Materialized Order View omits the unprojected lagging events.",
        observationPrompt:
          "Eventual consistency in CQRS is visible right here: writes never blocked on projections, so reads temporarily reflect an earlier offset.",
      },
      {
        id: "cqrs-step-3",
        title: "Rebuild Read Model Deterministically From Offset 0",
        instruction:
          "Click `Rebuild Read Model from Offset 0` to drop the stale view and replay every event from `@0` through the tail.",
        recommendedAction:
          "Click `Rebuild Read Model from Offset 0` (or `Advance Projection` until `lagEvents: 0`).",
        observationPrompt:
          "All events flip to `projected`, `lagEvents` becomes `0`, and the rebuilt banner confirms exact deterministic replay with a reproducible checksum.",
      },
    ],
    experiments: [
      {
        id: "cqrs-exp-checksum-determinism",
        title: "Verifying Deterministic Checksum Across Multiple Rebuilds",
        hypothesis:
          "Clicking `Rebuild Read Model from Offset 0` repeatedly after appending events always produces the exact same `deterministicChecksum` and totals.",
        controlsToAdjust: [
          "Append 4 events -> Rebuild Read Model from Offset 0",
          "Click Rebuild Read Model from Offset 0 again",
        ],
        expectedObservation:
          "Both rebuilds report identical `replayedEventsCount` and `deterministicChecksum`, proving projections are pure functions of the event log.",
        takeaway:
          "Never embed non-deterministic calls (`Math.random()`, `Date.now()`, external API fetches) inside event projection handlers.",
      },
      {
        id: "cqrs-exp-zero-lag-mode",
        title: "Synchronous-Style Catch-Up vs. Asynchronous Lag",
        hypothesis:
          "Setting `Projection Lag` to `0 events` before appending updates the Materialized Order View immediately on every append.",
        controlsToAdjust: [
          "Reset -> Set Projection Lag to 0 events -> Append OrderCreated, ItemAdded, PaymentAuthorized",
        ],
        expectedObservation:
          "Every appended event immediately shows `projected` (`lagEvents: 0`), simulating inline synchronous read-model updates (at the cost of coupling write latency to projection updates).",
        takeaway:
          "Inline projections inside the same DB transaction give read-your-own-writes consistency, while async projections scale read models independently.",
      },
    ],
    challenge: {
      id: "cqrs-challenge-replay-rebuild",
      title: "Observe Projection Lag & Rebuild From Offset 0",
      prompt:
        "Build an immutable write log of at least 3 events while `lagEvents > 0` to observe stale CQRS read-model lag, then replay/catch up the read projection until `lagEvents === 0`.",
      hints: [
        "Ensure `Projection Lag` is set to `1 event` or `2 events` first, then append 3+ events (`+ OrderCreated`, `+ ItemAdded`, `+ PaymentAuthorized`, `+ OrderShipped`).",
        "Once you see `lagEvents > 0` with >= 3 events, click `Rebuild Read Model from Offset 0` (or `Advance Projection` repeatedly) until `lagEvents: 0`.",
      ],
      successMessage:
        "CQRS replay mastered! You observed eventual projection lag on the read side and deterministically rebuilt the view from offset 0.",
    },
    nodeExplanations: [
      {
        nodeId: "write-event-log",
        label: "Write Side: Immutable Event Log",
        role: "Append-only sequence of versioned domain events (`@0`, `@1`, `@2`, ...) acting as the authoritative system of record.",
        healthyBehavior:
          "Appends valid domain events sequentially with monotonic offsets, preserving a full lossless audit history.",
        failureMode:
          "Mutating or deleting past events breaks replay determinism; breaking event schema compatibility without upcasters crashes projection rebuilds.",
        tuningTip:
          "Enforce optimistic concurrency checks (`expectedVersion`) on aggregate streams so concurrent commands don't emit conflicting events.",
      },
      {
        nodeId: "read-materialized-view",
        label: "Read Side: Materialized Order View",
        role: "Query-optimized projection folded from the write log, tracking `appliedOffset` and `lagEvents`.",
        healthyBehavior:
          "Serves fast denormalized queries without joins and rebuilds cleanly from offset 0 whenever new view schemas are deployed.",
        failureMode:
          "Displays stale order status or totals whenever `lagEvents > 0`, or produces corrupted views if projection handlers contain non-deterministic side effects.",
        tuningTip:
          "Track `appliedOffset` idempotently in the read store and persist periodic snapshots on massive streams so rebuilds don't replay billions of events from `@0`.",
      },
    ],
    quiz: [
      {
        id: "cqrs-q1",
        conceptTag: "cqrs-vs-es",
        question:
          "How does **CQRS** relate to **Event Sourcing**?",
        options: [
          {
            id: "a",
            text: "CQRS separates write/command models from read/query models; Event Sourcing persists state as an append-only event log—they pair naturally, though CQRS can also use a regular mutable SQL write DB.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "CQRS and Event Sourcing are two identical names for HTTP/2 Protobuf streaming.",
            whyWrong: "HTTP/2 Protobuf is gRPC transport, unrelated to CQRS or Event Sourcing.",
          },
          {
            id: "c",
            text: "Event Sourcing forbids creating any read-side materialized views.",
            whyWrong: "Read-side projections are essential in Event Sourcing because scanning raw event logs for every UI query is impractical.",
          },
          {
            id: "d",
            text: "CQRS requires dropping all SQL `SELECT` queries in favor of UDP broadcasts.",
            whyWrong: "CQRS read sides often use optimized SQL views, Elasticsearch, or Redis.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Understanding the separation prevents over-engineering: adopt CQRS alone when read/write query shapes diverge, and add Event Sourcing only when full audit/temporal replay value justifies the complexity.",
      },
      {
        id: "cqrs-q2",
        conceptTag: "replay-determinism",
        question:
          "Why MUST Event Sourcing projection handlers be pure, deterministic functions without live external API calls or `Date.now()`?",
        options: [
          {
            id: "a",
            text: "Replaying historical events from offset 0 months later would compute completely different totals/timestamps or re-trigger external side effects like emails and charges.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because calling `Date.now()` deletes all Kafka partitions.",
            whyWrong: "Non-determinism corrupts replayed state rather than deleting partitions.",
          },
          {
            id: "c",
            text: "Because JSON payloads cannot serialize integer numbers.",
            whyWrong: "JSON serializes numbers cleanly.",
          },
          {
            id: "d",
            text: "So that `lagEvents` stays permanently stuck above zero.",
            whyWrong: "Deterministic handlers allow catch-up to `lagEvents === 0` cleanly.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "All timestamps, prices, and external outputs must be captured inside the immutable event payload at command time so replays rely solely on the log.",
      },
      {
        id: "cqrs-q3",
        conceptTag: "eventual-consistency-ux",
        question:
          "In an async CQRS architecture, a user adds an item (`+ ItemAdded`), immediately refreshes the page, and the Read Model still lags by 1 event (`lagEvents = 1`). How can the UI handle this gracefully?",
        options: [
          {
            id: "a",
            text: "Return the new version/offset from the write command so the UI displays optimistic local state or waits briefly until `readModel.appliedOffset >= writeOffset`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Delete the user's event from the immutable event log.",
            whyWrong: "Event logs are immutable and should never be deleted to hide normal async lag.",
          },
          {
            id: "c",
            text: "Force every read user worldwide to replay from offset 0 on every HTTP GET.",
            whyWrong: "Replaying the whole log on every GET defeats the performance purpose of CQRS.",
          },
          {
            id: "d",
            text: "Switch the API Gateway to `READ UNCOMMITTED`.",
            whyWrong: "API Gateways do not have SQL isolation levels.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Passing the committed stream version/offset back on command ACK lets clients poll or wait briefly for read-your-own-writes consistency without stalling all reads.",
      },
      {
        id: "cqrs-q4",
        conceptTag: "snapshotting",
        question:
          "If a bank account has accumulated 2,000,000 ledger events over 10 years, how does Event Sourcing avoid slow multi-minute replays from offset 0?",
        options: [
          {
            id: "a",
            text: "Save periodic **snapshots** (e.g., serialized aggregate state at offset 1,999,000) and replay only the remaining 1,000 delta events forward from the snapshot.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Truncate and permanently destroy all events older than 24 hours.",
            whyWrong: "Deleting old events destroys the audit log and breaks full projection rebuilds.",
          },
          {
            id: "c",
            text: "Disable optimistic concurrency version numbers.",
            whyWrong: "Version numbers prevent write conflicts and do not speed up replays.",
          },
          {
            id: "d",
            text: "Convert all events into HTTP/1.1 polling loops.",
            whyWrong: "Transport polling does not reduce aggregate event replay count.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Snapshotting is strictly a performance optimization: the event log remains the canonical truth, while snapshots accelerate aggregate hydration and rebuilds.",
      },
      {
        id: "cqrs-q5",
        conceptTag: "schema-evolution",
        question:
          "Suppose v1 `OrderCreated` events stored `amountDollars: 79`, while v2 changed the schema to `amountCents: 7900`. Since old events in the log are immutable, how do you replay from offset 0?",
        options: [
          {
            id: "a",
            text: "Write an **event upcaster** (version adapter) in the projection reader that translates v1 events into v2 shape on the fly during replay.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Discard all v1 events and pretend historical orders cost $0.",
            whyWrong: "Ignoring old events corrupts financial and order totals.",
          },
          {
            id: "c",
            text: "Require every historical customer to re-submit their checkout form.",
            whyWrong: "Past events are historical facts that cannot be re-submitted by users.",
          },
          {
            id: "d",
            text: "Change the API Gateway rate limiter from Token Bucket to Fixed Window.",
            whyWrong: "Gateway rate limiting has nothing to do with event schema versioning.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Event schema evolution is one of Event Sourcing's biggest long-term costs—upcasters or weak/additive event contracts keep historical replays valid indefinitely.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Banking & Double-Entry Accounting Ledgers",
        scenario:
          "Every deposit, fee, hold, and reversal is recorded as an immutable journal event, while customer balance summaries and monthly statements are materialized views.",
        whyItFits:
          "Auditors require complete immutable provenance (`why` a balance is $X), and new reporting views can be built retroactively from historical ledger events.",
      },
      {
        system: "Git / Version Control & Collaborative Audit Systems",
        scenario:
          "Every commit is an immutable delta in a directed log, and working-tree checkouts or blame views are projections computed from commit history.",
        whyItFits:
          "Preserves exact state at any point in time (`time travel`) and guarantees deterministic state reconstruction.",
      },
    ],
    tradeOffs: {
      pros: [
        "Independently optimizes write throughput and diverse read query models (SQL, search, analytics) without schema compromises.",
        "Event Sourcing provides a complete immutable audit log, temporal debugging, and disposable read views rebuildable from offset 0.",
      ],
      cons: [
        "Introduces eventual consistency (`lagEvents > 0`) between commands and read views, plus higher mental/architectural complexity.",
        "Immutable event logs make schema versioning (upcasters), GDPR erasure (crypto-shredding), and snapshotting non-trivial over years.",
      ],
      useWhen:
        "Auditability, regulatory compliance, temporal replay, or sharply diverging read/write workloads justify the added modeling discipline.",
      avoidWhen:
        "Building standard CRUD entities where a single relational table with `created_at`/`updated_at` and read replicas meets all product needs.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "`EventSourcedOrderProjection` models a single `order-101` aggregate stream with deterministic `offset`, `version`, and `timestampMs = offset * 100`.",
        "Configurable `projectionLag` (`0, 1, 2` events) pauses projection advancement ahead of the log tail to make eventual consistency directly observable.",
      ],
      limitations: [
        "Does not model multi-aggregate cross-order queries, event schema upcasters, snapshotting checkpoints, or command-side optimistic concurrency rejections.",
        "Rebuilds run synchronously in memory rather than streaming from Kafka/EventStoreDB over network partitions.",
      ],
      disclaimer:
        "Do not adopt full Event Sourcing globally across every CRUD service—apply it selectively to core domains (ledgers, orders, workflows) where an immutable history has high business value.",
    },
    glossaryTermIds: ["cqrs-event-sourcing", "acid", "message-queue"],
    references: [
      {
        id: "ref-fowler-cqrs",
        title: "CQRS (Command Query Responsibility Segregation)",
        source: "Martin Fowler, martinfowler.com (2011)",
        url: "https://martinfowler.com/bliki/CQRS.html",
        kind: "documentation",
        note: "Clarifies CQRS boundaries, read/write model divergence, and why CQRS should be applied cautiously to bounded contexts.",
      },
      {
        id: "ref-young-cqrs-es",
        title: "CQRS Documents & Event Sourcing",
        source: "Greg Young (2010)",
        kind: "documentation",
        note: "Foundational writeup on task-based commands, append-only event stores, projections, and snapshotting.",
      },
    ],
  },
];
