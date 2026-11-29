import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_01_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 1. Client–Server Architecture
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-01-client-server-architecture",
    slug: "client-server-architecture",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 1,
    order: 1,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: [],
    tags: ["networking", "client-server", "queueing", "latency", "concurrency"],
    title: "Client–Server Architecture",
    subtitle: "Request–response boundaries, worker concurrency, and Little's Law under load",
    summary:
      "Explore how clients initiate requests over network links to a stateful origin server backed by a SQL store, and observe how bounded worker pools separate healthy throughput from queueing collapse and p95 latency spikes.",
    learningObjectives: [
      "Trace the end-to-end latency budget of a synchronous client–server–database request across network links and server processing stages.",
      "Explain how bounded server concurrency creates an M/M/c-like queue when arrival rate approaches or exceeds service capacity.",
      "Distinguish between average latency and tail latency (p95) when an origin server saturates or drops requests.",
    ],
    theorySections: [
      {
        id: "cs-separation-of-roles",
        heading: "Asymmetric Roles: Initiator vs. Shared Coordinator",
        summary:
          "Clients initiate ephemeral requests on demand, while servers listen continuously to coordinate compute and durable state.",
        body: "In the client–server model, responsibilities are split across a network boundary. Clients (browsers, mobile apps, CLI tools, or upstream services) own presentation and user interaction, initiating requests only when needed. Servers remain bound to well-known ports, accept concurrent connections, enforce authentication and business invariants, and mediate access to durable storage such as a SQL database. Separating clients from data protects schema integrity, prevents direct credential exposure on untrusted devices, and lets many clients share a single consistent source of truth.",
        keyPoints: [
          "Clients are ephemeral and untrusted; servers enforce validation, authorization, and rate limits.",
          "Every network hop adds physical propagation delay plus serialization and queueing time before work even starts.",
          "Co-locating the origin server and SQL store on low-latency links (e.g., 3 ms) keeps database round-trips cheaper than client-to-edge transit.",
        ],
      },
      {
        id: "cs-concurrency-and-littles-law",
        heading: "Worker Concurrency, Queueing, and Saturation",
        summary:
          "Throughput is bounded by worker concurrency divided by mean service time; exceeding that ceiling fills queues and spikes p95 latency.",
        body: "A single origin server does not possess infinite parallelism. It processes requests using a finite pool of worker threads, goroutines, or event-loop slots (`maxConcurrency`) and buffers bursts in a bounded queue (`maxQueueDepth`). By Little's Law (L = λ × W), if a request occupies an origin slot for roughly 35–40 ms total (origin compute plus downstream SQL wait), a pool of 4 concurrent workers tops out near ~100–115 requests per second. Pushing arrival rate beyond capacity causes the waiting queue to fill rapidly: p95 latency climbs steeply even before errors appear, and once `maxQueueDepth` is exhausted, new requests fail immediately with HTTP 503 / queue-overflow drops.",
        keyPoints: [
          "Maximum sustainable RPS ≈ Concurrency / Mean Service Time (including downstream DB wait).",
          "Queueing delay is nonlinear: utilization above ~75–80% drives steep tail-latency growth.",
          "Bounded queues protect server memory from OOM crashes by shedding excess load early (fail-fast) rather than buffering indefinitely.",
        ],
      },
      {
        id: "cs-timeouts-and-failure-domains",
        heading: "Timeouts and Cascading Failure Boundaries",
        summary:
          "Without tight timeouts and bounded queues, a slow or crashed database traps origin workers and starves all clients.",
        body: "When an origin server calls a downstream SQL store synchronously, the origin worker stays blocked until the database responds or times out. If the database stalls or crashes while client timeouts remain huge (e.g., 1200 ms), every incoming request ties up an origin concurrency slot waiting on a dead dependency. Healthy architectures pair bounded worker pools with explicit request timeouts, health probes, and graceful error responses so localized failures stay contained.",
        keyPoints: [
          "Downstream stalls propagate upstream whenever caller threads block synchronously without short timeouts.",
          "Crash-testing a node reveals whether clients receive fast 5xx errors or hang until client timeout expiration.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "client-server-baseline",
      defaultSeed: 1001,
      initialRps: 80,
      controls: {
        rpsRange: [20, 320, 20],
        presetsRps: [40, 80, 220],
        allowPoolSizing: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 20,
        maxP95LatencyMs: 90,
        maxErrorRate: 0.02,
      },
      accentMetricLabel: "p95 <= 90ms",
    },
    guidedSteps: [
      {
        id: "cs-step-1",
        title: "Observe Steady-State Baseline at 80 RPS",
        instruction:
          "Run the simulation at the default 80 RPS with pool concurrency = 4 and watch requests flow from Browser Client -> Origin Server -> SQL Store.",
        recommendedAction: "Let at least 20 requests settle at 80 RPS and inspect p95 latency and queue depth.",
        observationPrompt:
          "Notice that p95 latency stays well below 90 ms and error rate remains near 0% because arrival rate is below the 4-worker saturation ceiling.",
      },
      {
        id: "cs-step-2",
        title: "Trigger Queue Saturation at 220 RPS",
        instruction:
          "Select the 220 RPS preset while keeping Origin Server pool concurrency at 4, then observe queue buildup and dropped requests.",
        recommendedAction: "Switch RPS to 220 and watch Origin Server queue depth and error rate climb.",
        observationPrompt:
          "See how Little's Law bites: ~40 ms service time across 4 workers cannot sustain 220 RPS, causing queue overflow and p95 spikes.",
      },
      {
        id: "cs-step-3",
        title: "Restore SLA by Sizing Worker Concurrency",
        instruction:
          "Increase pool concurrency (or reduce RPS) until the origin server absorbs traffic without overflowing its bounded queue.",
        recommendedAction: "Adjust concurrency / RPS and verify p95 <= 90 ms with error rate <= 2%.",
        observationPrompt:
          "Compare queue depth before and after tuning: matching concurrency to downstream SQL capacity stabilizes tail latency.",
      },
    ],
    experiments: [
      {
        id: "cs-exp-overload",
        title: "Overload Knee & Queue Overflow",
        hypothesis:
          "Increasing arrival rate from 80 RPS to 220 RPS with a fixed 4-worker pool will exceed service capacity, filling the 16-slot queue and driving error rate above 20%.",
        controlsToAdjust: ["RPS Preset -> 220", "Pool Concurrency -> 4"],
        expectedObservation:
          "Origin Server utilization pins near 100%, queue depth hits its cap of 16, p95 latency spikes sharply, and excess requests are rejected.",
        takeaway:
          "Latency degrades nonlinearly before errors appear; bounded queues trade controlled fast failures for memory safety.",
      },
      {
        id: "cs-exp-node-crash",
        title: "Single-Node Failure Blast Radius",
        hypothesis:
          "Crashing either the Origin Server or SQL Store in a single-instance topology will immediately drive error rate toward 100%.",
        controlsToAdjust: ["Node Crash Toggle on app-origin or db-local", "RPS -> 80"],
        expectedObservation:
          "All in-flight and incoming requests fail until the crashed node recovers because there is no redundant replica or failover path.",
        takeaway:
          "A baseline client–server architecture has zero fault tolerance; Track 02 addresses this with stateless horizontal scaling and load balancing.",
      },
    ],
    challenge: {
      id: "cs-challenge-sla",
      title: "Hold p95 <= 90 ms Under Sustained Traffic",
      prompt:
        "Configure the client–server topology so at least 20 requests settle with p95 latency <= 90 ms and error rate <= 2% (0.02).",
      hints: [
        "At 80 RPS with healthy nodes and sufficient worker concurrency, queue wait stays minimal.",
        "If testing high RPS (e.g., 220 RPS), scale pool concurrency upward—or check whether the SQL Store (4 slots) becomes the next bottleneck!",
      ],
      successMessage:
        "SLA met! You balanced arrival rate and worker concurrency so requests clear both the origin server and SQL store within 90 ms p95.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Browser Client",
        role: "Generates synthetic user requests at the configured RPS and enforces a 1200 ms request timeout.",
        healthyBehavior:
          "Issues steady requests and receives 200 OK responses within 45–80 ms end-to-end.",
        failureMode:
          "Experiences HTTP 503 rejections when origin queues overflow, or timeout failures if downstream nodes stall past 1200 ms.",
        tuningTip:
          "In real clients, pair shorter per-attempt timeouts with jittered retries only on idempotent operations.",
      },
      {
        nodeId: "app-origin",
        label: "Origin Server",
        role: "Terminates client requests, runs ~18 ms application logic, and coordinates synchronous queries to the SQL Store.",
        healthyBehavior:
          "Maintains active concurrency below its pool limit with near-zero queue depth.",
        failureMode:
          "Saturates when RPS exceeds (concurrency / total service time), filling the 16-slot queue and dropping overflow requests.",
        tuningTip:
          "Size worker concurrency carefully: too small wastes CPU; far larger than DB pool capacity just shifts queueing into the database.",
      },
      {
        nodeId: "db-local",
        label: "SQL Store",
        role: "Terminal durable data store executing queries in ~14 ms mean service time with a bounded 4-slot execution limit.",
        healthyBehavior:
          "Completes queries predictably without deep waiting queues.",
        failureMode:
          "Becomes the system-wide bottleneck if app concurrency is scaled far higher than DB concurrency, or causes total outage if crashed.",
        tuningTip:
          "Protect the database with connection pooling, indexed queries, and caching before scaling app workers blindly.",
      },
    ],
    quiz: [
      {
        id: "cs-q1",
        conceptTag: "littles-law",
        question:
          "An origin server has 4 concurrent worker slots, and each request takes an average of 40 ms end-to-end (including waiting on the SQL store). Approximately what is its maximum sustainable throughput?",
        options: [
          {
            id: "a",
            text: "40 requests per second",
            whyWrong: "40 RPS corresponds to ~1.6 average concurrent slots (40 × 0.04s), leaving most of the 4-worker pool idle.",
          },
          {
            id: "b",
            text: "100 requests per second",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "160 requests per second",
            whyWrong: "4 workers × 40 ms is not 160 RPS; throughput is Concurrency / ServiceTime (4 / 0.04s = 100 RPS), not Concurrency × ServiceTimeMs.",
          },
          {
            id: "d",
            text: "400 requests per second",
            whyWrong: "400 RPS would require 16 concurrent workers (400 × 0.04s = 16) at 40 ms service time.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "By Little's Law (L = λ × W), with L = 4 busy workers and W = 0.040 seconds per request, maximum arrival rate λ = L / W = 4 / 0.040 = 100 RPS. Exceeding 100 RPS forces requests into the queue.",
      },
      {
        id: "cs-q2",
        conceptTag: "tail-latency",
        question:
          "Why does p95 latency rise dramatically before error rates climb as traffic approaches server saturation?",
        options: [
          {
            id: "a",
            text: "Requests wait in the bounded FIFO queue while worker slots are busy, adding queueing delay before errors trigger on full queues.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Speed of light in fiber slows down proportionally to RPS.",
            whyWrong: "Physical propagation speed in optical fiber (~200 km/ms) is constant and independent of application request rate.",
          },
          {
            id: "c",
            text: "Clients automatically switch from TCP to UDP when p95 passes 50 ms.",
            whyWrong: "HTTP clients do not arbitrarily fall back to raw UDP mid-session based on latency thresholds.",
          },
          {
            id: "d",
            text: "The database automatically triples its disk size at 80% utilization.",
            whyWrong: "Storage volume size does not change dynamically with request rate or explain queueing delay.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "As utilization approaches 100%, variance in arrival and service times creates queues. Requests sit in `maxQueueDepth` (inflating p95 latency) until the queue fills completely and overflow errors begin.",
      },
      {
        id: "cs-q3",
        conceptTag: "backpressure",
        question:
          "What is the primary engineering purpose of setting a finite `maxQueueDepth` on an origin server instead of allowing an unbounded request queue?",
        options: [
          {
            id: "a",
            text: "To make DNS records expire faster during traffic spikes.",
            whyWrong: "Server accept/worker queue depth has no effect on client or resolver DNS TTL caching.",
          },
          {
            id: "b",
            text: "To cap memory usage and fail fast rather than wasting work on requests that will exceed client timeouts anyway.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "To guarantee zero packet loss inside the operating system kernel.",
            whyWrong: "A bounded application queue intentionally sheds excess work (drops/503s) rather than guaranteeing zero loss.",
          },
          {
            id: "d",
            text: "To encrypt HTTP payloads without needing TLS certificates.",
            whyWrong: "Queue bounds manage concurrency and memory, not transport cryptography.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Unbounded queues cause runaway heap growth (OOM crashes) and pointless work: by the time a deeply queued request is served, the client has often already timed out and disconnected.",
      },
      {
        id: "cs-q4",
        conceptTag: "bottleneck-shift",
        question:
          "Suppose you raise Origin Server worker concurrency from 4 to 32, while the downstream SQL Store remains capped at 4 concurrent slots. What happens at 220 RPS?",
        options: [
          {
            id: "a",
            text: "System throughput jumps 8x to 800 RPS because the origin server has 32 workers.",
            whyWrong: "Every request still depends on the SQL Store, whose 4-slot concurrency limits total throughput.",
          },
          {
            id: "b",
            text: "The bottleneck shifts downstream: origin workers hold open requests while queueing and dropping occur at the SQL Store.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "The SQL Store automatically disables ACID transactions to match the origin.",
            whyWrong: "Databases do not disable ACID guarantees automatically under concurrency pressure.",
          },
          {
            id: "d",
            text: "Network propagation latency drops to 0 ms.",
            whyWrong: "Worker pool sizing does not alter physical network distance or propagation delay.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Scaling an upstream tier without scaling its synchronous bottleneck downstream simply moves the queue from the app server into the database—often worsening contention.",
      },
      {
        id: "cs-q5",
        conceptTag: "fault-tolerance",
        question:
          "In a single-origin, single-database client–server baseline, what happens to availability if the Origin Server process crashes?",
        options: [
          {
            id: "a",
            text: "The Browser Client queries the SQL Store directly over public HTTPS.",
            whyWrong: "Clients should never connect directly to private internal databases, nor do they hold DB credentials or schemas.",
          },
          {
            id: "b",
            text: "Availability drops to 0% (100% error rate) because the origin is a single point of failure.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Latency improves because one fewer network hop is traversed.",
            whyWrong: "A crashed origin cannot serve responses; requests fail or time out.",
          },
          {
            id: "d",
            text: "The SQL Store automatically promotes itself to serve HTML and JSON APIs.",
            whyWrong: "Relational databases store and query data; they do not replace stateless application servers.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Without redundant instances and a load balancer performing health checks, a single crashed origin server causes a total service outage.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Early-Stage SaaS Monolith (e.g., Basecamp / Rails + PostgreSQL)",
        scenario:
          "A single web application server handles browser requests, session checks, and transactional SQL queries for thousands of daily active users.",
        whyItFits:
          "Simple operational footprint with zero distributed coordination overhead while traffic stays well below single-node concurrency ceilings.",
      },
      {
        system: "Internal Admin & Backoffice API",
        scenario:
          "Company employees query an internal REST service backed by a relational ledger database with strict authorization rules.",
        whyItFits:
          "Predictable low-to-moderate RPS fits comfortably within a bounded worker pool and single SQL store before multi-region scaling is justified.",
      },
    ],
    tradeOffs: {
      pros: [
        "Minimal operational complexity: easy to deploy, trace, and debug locally or in production.",
        "Centralized data authority ensures clients never hold raw database credentials or bypass business rules.",
      ],
      cons: [
        "Single point of failure: crashing either the origin or database causes an immediate 100% outage.",
        "Hard throughput ceiling dictated by single-node CPU, worker concurrency, and database I/O.",
      ],
      useWhen:
        "Building initial product MVPs, internal tools, or low-to-moderate traffic workloads where simplicity and fast iteration outweigh high-availability redundancy.",
      avoidWhen:
        "Serving user-facing production traffic requiring zero-downtime deployments, failover resilience, or throughput beyond one host's concurrency capacity.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Origin and SQL service times follow bounded normal distributions with fixed network edge latencies (6 ms client-to-origin, 3 ms origin-to-DB).",
        "Every incoming request hits the database synchronously without an intervening CDN or in-memory cache.",
      ],
      limitations: [
        "Does not model OS TCP listen backlog (`somaxconn`), garbage-collection pauses, or CPU context-switching overhead at extreme thread counts.",
        "Assumes constant Poisson/periodic arrival rate rather than heavy-tailed diurnal traffic bursts.",
      ],
      disclaimer:
        "Simplified discrete-event queueing model built to isolate Little's Law and backpressure mechanics; production sizing must also account for memory, GC, and DB lock contention.",
    },
    glossaryTermIds: ["rtt", "tail-latency", "connection-pool"],
    references: [
      {
        id: "ref-ddia-ch1",
        title: "Designing Data-Intensive Applications — Chapter 1: Reliable, Scalable, and Maintainable Applications",
        source: "O'Reilly Media (Martin Kleppmann)",
        kind: "book",
        note: "Canonical treatment of tail latency percentiles (p95/p99), queueing amplification, and load parameters.",
      },
      {
        id: "ref-rfc9110-arch",
        title: "RFC 9110: HTTP Semantics (Client–Server Architecture & Intermediaries)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9110",
        kind: "rfc",
        note: "Defines the foundational request–response client–server roles and status codes such as 503 Service Unavailable.",
      },
    ],
  },

  // =========================================================================
  // 2. DNS Resolution
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-02-dns-resolution",
    slug: "dns-resolution",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 2,
    order: 2,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t1-01-client-server-architecture"],
    tags: ["dns", "caching", "ttl", "udp", "networking"],
    title: "DNS Resolution",
    subtitle: "Recursive resolvers, hierarchical referrals, TTL caching, and UDP retry latency",
    summary:
      "Follow a domain name lookup from the client stub resolver through recursive caching, root nameservers, TLD servers, and authoritative nameservers—and see why DNS TTL caching slashes startup latency.",
    learningObjectives: [
      "Trace the hierarchical delegation chain: Stub Resolver -> Recursive Resolver -> Root (.) -> TLD (.dev) -> Authoritative Nameserver.",
      "Quantify the latency difference between a cold iterative walk (~80+ ms) and a warm recursive cache hit (~6 ms).",
      "Evaluate the operational trade-off between long DNS TTLs (lower load and latency) and short TTLs (faster failover and traffic shifting).",
    ],
    theorySections: [
      {
        id: "dns-hierarchy-delegation",
        heading: "Hierarchical Delegation Instead of a Single Phonebook",
        summary:
          "DNS scales globally by delegating authority from Root servers down to TLD and Authoritative zones.",
        body: "No single server could store or serve every hostname on the internet. Instead, DNS uses a distributed tree rooted at `.` (13 logical root server authorities, each replicated globally via Anycast). When your browser asks for `api.systemverse.dev` and the recursive resolver (such as ISP DNS, `1.1.1.1`, or `8.8.8.8`) has a cold cache, the resolver executes an iterative walk: first asking a Root server for `.dev` referrals, next asking a `.dev` TLD server for `systemverse.dev` NS records, and finally querying `systemverse.dev`'s authoritative nameserver for the `A` or `AAAA` IP address.",
        keyPoints: [
          "Clients send one recursive query to a local/configured Recursive Resolver, which performs iterative hops on their behalf.",
          "Root and TLD servers typically return referrals (NS + glue records), not final application A/AAAA answers.",
          "Standard DNS queries run over connectionless UDP port 53 to avoid TCP handshake overhead per lookup (falling back to TCP or DoH/DoT when responses exceed limits or require encryption).",
        ],
      },
      {
        id: "dns-caching-and-ttl",
        heading: "Recursive Caching, TTL, and UDP Packet Loss",
        summary:
          "Every DNS record carries a Time-to-Live (TTL) governing how long resolvers can serve cached answers without upstream hops.",
        body: "Performing 4 round trips (Client -> Recursive -> Root -> TLD -> Authoritative) on every HTTP request would add tens of milliseconds of startup delay and crush root/TLD infrastructure. DNS caching solves this: OS stub caches, browser DNS caches, and shared recursive resolvers store the resolved IP for `TTL` seconds (e.g., 300s). Subsequent clients hit the warm recursive cache in a single local RTT (~6 ms). Conversely, on a cold miss over UDP, dropping a single datagram forces a retransmission timeout—illustrating why high cache hit ratios are vital for predictable tail latency.",
        keyPoints: [
          "Warm recursive cache hits turn a 4-hop ~80 ms walk into a single ~6 ms local lookup.",
          "Short TTLs (30–60 s) enable rapid blue/green cutovers or regional failover, whereas long TTLs (3600+ s) maximize cache hits.",
          "Clients or resolvers sometimes ignore very low TTLs or pin connections via HTTP Keep-Alive, delaying failover propagation.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "dns-resolution",
      stepLabels: [
        "Client Stub Query",
        "Root Referral",
        "TLD Referral",
        "Authoritative Answer",
      ],
      challengeTargetSummary: "Enable Recursive Cache Hit and step to resolved answer",
      challengeValidationKey: "dns-cache-hit",
    },
    guidedSteps: [
      {
        id: "dns-step-1",
        title: "Trace a Cold Iterative DNS Walk",
        instruction:
          "Keep Recursive Cache set to MISS (Cold) and step through the timeline from Step 1 to the final Authoritative Answer.",
        recommendedAction: "Click Next Step repeatedly until the resolved IP returns to the client.",
        observationPrompt:
          "Count the network round trips: Recursive -> Root -> TLD -> Authoritative adds ~80 ms before a TCP socket can even open.",
      },
      {
        id: "dns-step-2",
        title: "Inject a UDP Packet Drop on a Cold Lookup",
        instruction:
          "While Recursive Cache is MISS (Cold), enable UDP Packet Drop: ON and inspect the retry step.",
        recommendedAction: "Toggle UDP Packet Drop ON and step through the lookup.",
        observationPrompt:
          "Because classic DNS uses UDP without connection state, a lost query incurs a resolver retry penalty before receiving the answer.",
      },
      {
        id: "dns-step-3",
        title: "Switch to a Warm Recursive Cache Hit",
        instruction:
          "Toggle Recursive Cache to HIT (Warm) and step to the resolved answer.",
        recommendedAction: "Enable Recursive Cache: HIT (Warm) and advance to the final step.",
        observationPrompt:
          "Notice how Root, TLD, and Authoritative hops disappear completely—dropping resolution time to a single ~6 ms hop.",
      },
    ],
    experiments: [
      {
        id: "dns-exp-cold-vs-warm",
        title: "Cold Iterative Walk vs. Warm Cache Hit",
        hypothesis:
          "Enabling the recursive resolver cache will eliminate all 3 upstream referrals and cut total resolution latency by roughly an order of magnitude.",
        controlsToAdjust: ["Recursive Cache: MISS -> HIT"],
        expectedObservation:
          "Total resolution drops from ~80 ms (4 hops) down to ~6 ms (1 cached hop) while returning the same IP and 300s TTL.",
        takeaway:
          "Most real-world DNS lookups succeed in single-digit milliseconds solely because shared recursive resolvers cache NS and A/AAAA records.",
      },
      {
        id: "dns-exp-udp-drop",
        title: "Cold Miss Under UDP Packet Loss",
        hypothesis:
          "Dropping a UDP DNS packet during an uncached lookup will inject a timeout-and-retry spike into cumulative resolution latency.",
        controlsToAdjust: ["Recursive Cache: MISS", "UDP Packet Drop: ON"],
        expectedObservation:
          "An extra retry hop appears with error/retry status, substantially increasing cumulative resolution time.",
        takeaway:
          "DNS over UDP trades handshake overhead for fast single-packet queries, relying on resolver timeouts and secondary nameservers for resilience.",
      },
    ],
    challenge: {
      id: "dns-challenge-cache-hit",
      title: "Resolve via Warm Recursive Cache",
      prompt:
        "Configure the DNS explorer for a warm Recursive Cache Hit and step all the way to the resolved IP answer.",
      hints: [
        "Click the 'Recursive Cache' control button so it displays 'HIT (Warm)'.",
        "Advance to the final step in the timeline to inspect the sub-10 ms cached response.",
      ],
      successMessage:
        "Resolved in one hop! Warm recursive caching bypassed Root, TLD, and Authoritative round trips cleanly.",
    },
    nodeExplanations: [
      {
        nodeId: "stub-resolver",
        label: "Client Stub Resolver",
        role: "OS-level DNS library (`getaddrinfo`) that checks local host cache and sends a recursive query to the configured resolver.",
        healthyBehavior:
          "Receives a cached or resolved A/AAAA IP address within milliseconds and hands it to the TCP/QUIC socket.",
        failureMode:
          "Blocks application connection setup when resolvers are unreachable or misconfigured (`/etc/resolv.conf`).",
        tuningTip:
          "Run a local node DNS cache (e.g., `systemd-resolved` or `nodelocaldns` in Kubernetes) to avoid saturating upstream VPC resolvers.",
      },
      {
        nodeId: "recursive-resolver",
        label: "Recursive Resolver",
        role: "Caches records up to their TTL and performs iterative Root -> TLD -> Authoritative walks on cache misses.",
        healthyBehavior:
          "Serves >90% of hot domain lookups directly from RAM cache in <10 ms.",
        failureMode:
          "Cold cache storms or upstream UDP packet drops force repeated iterative walks and timeout retries.",
        tuningTip:
          "Use prefetching (refreshing popular keys slightly before TTL expiry) to shield users from cold-miss spikes.",
      },
      {
        nodeId: "authoritative-ns",
        label: "Authoritative Nameserver",
        role: "Holds the canonical DNS zone file for `systemverse.dev` and returns definitive A/AAAA/CNAME records with TTL.",
        healthyBehavior:
          "Responds rapidly from Anycast edge PoPs with accurate IP targets and health-checked routing.",
        failureMode:
          "Setting TTL too low (e.g., 5s) floods authoritative servers; setting TTL too high (e.g., 24h) slows emergency IP cutovers.",
        tuningTip:
          "Keep critical service records at 60–300s TTL and deploy multi-provider authoritative DNS for redundancy.",
      },
    ],
    quiz: [
      {
        id: "dns-q1",
        conceptTag: "dns-hierarchy",
        question:
          "During a completely cold lookup for `api.systemverse.dev`, which server gives the recursive resolver the final IP address of the API?",
        options: [
          {
            id: "a",
            text: "The Root (.) nameserver",
            whyWrong: "Root servers only know which TLD nameservers handle `.dev`; they do not store individual domain A records.",
          },
          {
            id: "b",
            text: "The `.dev` TLD nameserver",
            whyWrong: "TLD servers delegate to `systemverse.dev`'s authoritative NS records; they do not store `api.systemverse.dev` A/AAAA records.",
          },
          {
            id: "c",
            text: "The authoritative nameserver for `systemverse.dev`",
            whyWrong: undefined,
          },
          {
            id: "d",
            text: "The client's HTTP reverse proxy",
            whyWrong: "The HTTP reverse proxy resides at the resolved IP address and is contacted only after DNS finishes.",
          },
        ],
        correctOptionId: "c",
        explanation:
          "Root refers the resolver to `.dev` TLD servers, TLD refers to `systemverse.dev`'s authoritative nameservers, and the authoritative nameserver returns the actual IP record.",
      },
      {
        id: "dns-q2",
        conceptTag: "dns-ttl",
        question:
          "You need to migrate `api.example.com` from IP `203.0.113.10` to `198.51.100.20` with minimal downtime, and the current DNS TTL is 86,400 seconds (24 hours). What should you do first?",
        options: [
          {
            id: "a",
            text: "Swap the IP immediately and shut down the old server.",
            whyWrong: "Resolvers caching the 24-hour TTL will keep sending traffic to the dead old IP for up to 24 hours.",
          },
          {
            id: "b",
            text: "Lower the TTL to 60 seconds at least 24 hours before the cutover, wait for old caches to expire, then change the IP.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Switch the DNS record from UDP to WebSocket.",
            whyWrong: "DNS does not operate over WebSocket, and transport protocol does not clear cached TTLs.",
          },
          {
            id: "d",
            text: "Increase the TTL to 172,800 seconds so resolvers refresh faster.",
            whyWrong: "Increasing TTL instructs resolvers to cache the stale IP for even longer.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Because existing resolvers honor the old 24h TTL until it expires, lowering the TTL in advance (by at least the old TTL duration) ensures caches pick up the short TTL before you change the IP.",
      },
      {
        id: "dns-q3",
        conceptTag: "recursive-vs-iterative",
        question:
          "What is the key difference between the query a browser's OS stub sends and the queries a recursive resolver sends to Root/TLD servers?",
        options: [
          {
            id: "a",
            text: "The stub sends a recursive query expecting a final answer; the resolver executes iterative queries following referrals.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The stub queries Root directly, while the recursive resolver only checks `/etc/hosts`.",
            whyWrong: "OS stub resolvers delegate resolution to a recursive resolver rather than walking Root/TLD servers directly.",
          },
          {
            id: "c",
            text: "Recursive queries always use TLS 1.3; iterative queries always use ICMP.",
            whyWrong: "Iterative DNS queries to Root/TLD primarily use UDP/TCP port 53, not ICMP.",
          },
          {
            id: "d",
            text: "There is no difference; Root servers perform recursion for every end-user laptop.",
            whyWrong: "Root servers never perform recursive lookups for clients—doing so would collapse global root infrastructure.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Stub resolvers offload the multi-hop walk by asking a recursive resolver to return the final answer. The recursive resolver then walks Root, TLD, and Authoritative servers iteratively.",
      },
      {
        id: "dns-q4",
        conceptTag: "dns-transport",
        question:
          "Why does classic DNS default to UDP port 53 rather than opening a TCP connection for every single lookup?",
        options: [
          {
            id: "a",
            text: "UDP cannot carry IPv4 addresses.",
            whyWrong: "Both TCP and UDP run over IPv4 and IPv6 and can carry any DNS record payload.",
          },
          {
            id: "b",
            text: "Typical DNS queries and responses fit in a single packet, so UDP avoids TCP's 3-way handshake RTT overhead.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "UDP automatically encrypts DNS payloads without TLS.",
            whyWrong: "Standard UDP port 53 DNS is plaintext; encryption requires DoT (TLS) or DoH (HTTPS).",
          },
          {
            id: "d",
            text: "TCP does not support port 53.",
            whyWrong: "DNS actually uses TCP port 53 for large responses (TC truncation bit), zone transfers (AXFR), and fallback.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Because a DNS query and response usually fit inside one datagram, UDP finishes in 1 RTT instead of paying a TCP handshake RTT first—though DNS falls back to TCP when responses are truncated or for DoT/DoH.",
      },
      {
        id: "dns-q5",
        conceptTag: "dns-failure",
        question:
          "If a popular recursive resolver (`1.1.1.1`) caches `api.systemverse.dev` with a 300s TTL, how do 10,000 clients sharing that resolver affect the authoritative nameserver?",
        options: [
          {
            id: "a",
            text: "The authoritative nameserver receives 10,000 queries per second.",
            whyWrong: "Cache hits at the recursive resolver absorb client requests without forwarding them upstream.",
          },
          {
            id: "b",
            text: "The authoritative nameserver receives only ~1 query per 300 seconds from that resolver cache shard.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Clients bypass DNS completely and share TCP sockets with each other.",
            whyWrong: "Clients still query the recursive resolver; only the upstream authoritative lookup is amortized.",
          },
          {
            id: "d",
            text: "The authoritative nameserver must push updates to every client browser over SSE.",
            whyWrong: "DNS is pull-based with TTL expiration, not server-push over SSE.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Shared recursive caching dramatically amplifies scalability: once cached, thousands of clients are served from RAM until the 300s TTL expires.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloudflare 1.1.1.1 / Google 8.8.8.8 Public Anycast Resolvers",
        scenario:
          "Millions of browsers send recursive queries to the nearest Anycast PoP, hitting shared regional caches within milliseconds.",
        whyItFits:
          "Global Anycast keeps client-to-recursive RTT minimal while shared caching absorbs >90% of cold iterative walks.",
      },
      {
        system: "Route 53 / Multi-Region Active-Active Failover",
        scenario:
          "Cloud operators pair 60-second TTLs with health-checked DNS answers to drain traffic away from an unhealthy region.",
        whyItFits:
          "DNS acts as a global control plane before TCP connections even form, though low TTLs are mandatory for timely drain.",
      },
    ],
    tradeOffs: {
      pros: [
        "Decouples human-readable hostnames from mutable IP addresses without changing application code.",
        "Hierarchical caching scales to billions of devices with minimal load on Root and TLD infrastructure.",
      ],
      cons: [
        "TTL caching introduces eventual consistency: IP changes propagate gradually rather than instantaneously.",
        "Plaintext UDP DNS is vulnerable to eavesdropping/spoofing without DNSSEC, DoT, or DoH.",
      ],
      useWhen:
        "Routing clients to services by stable name, performing coarse-grained geo-steering, or executing planned blue/green IP cutovers.",
      avoidWhen:
        "Expecting instantaneous (<1s) connection draining solely via DNS updates—use an L4/L7 load balancer or Anycast VIP instead.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Visualizer models fixed representative RTTs (6 ms recursive, 24 ms root, 22 ms TLD, 28 ms authoritative) for clarity.",
        "Assumes UDP port 53 transport without DNSSEC signature verification chains or DoH/DoT TLS setup.",
      ],
      limitations: [
        "Does not simulate negative caching (NXDOMAIN SOA minimum TTL) or browser/OS multi-tier cache pinning.",
        "Single dropped UDP retry uses a simplified timeout penalty rather than full exponential backoff across multiple NS records.",
      ],
      disclaimer:
        "Latency values in the protocol explorer are illustrative educational baselines; actual internet DNS RTT depends on Anycast proximity and resolver cache warmth.",
    },
    glossaryTermIds: ["rtt", "dns-ttl"],
    references: [
      {
        id: "ref-rfc1035",
        title: "RFC 1035: Domain Names — Implementation and Specification",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc1035",
        kind: "rfc",
        note: "Core specification defining DNS resource records (A, NS, CNAME), TTL caching semantics, and UDP/TCP port 53 transport.",
      },
      {
        id: "ref-rfc8484",
        title: "RFC 8484: DNS Queries over HTTPS (DoH)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc8484",
        kind: "rfc",
        note: "Modern encrypted DNS transport contrasting plaintext UDP port 53 lookups.",
      },
    ],
  },

  // =========================================================================
  // 3. TCP vs UDP
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-03-tcp-vs-udp",
    slug: "tcp-vs-udp",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 3,
    order: 3,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t1-02-dns-resolution"],
    tags: ["tcp", "udp", "hol-blocking", "transport-layer", "jitter"],
    title: "TCP vs UDP",
    subtitle: "Reliable ordered byte streams vs. low-jitter datagrams and Head-of-Line blocking",
    summary:
      "Compare TCP's lossless ordered stream against UDP's connectionless datagrams under packet loss, and see firsthand how Head-of-Line (HoL) blocking turns a single dropped TCP packet into an application jitter spike.",
    learningObjectives: [
      "Contrast TCP's reliability, ordering, and congestion/flow control guarantees against UDP's minimal best-effort datagram framing.",
      "Explain why a single lost packet in TCP stalls subsequent out-of-order packets in the kernel receive buffer (Head-of-Line blocking).",
      "Select TCP, UDP, or QUIC (UDP-based multiplexed streams) appropriately for web APIs, live audio/video, and multiplayer gaming.",
    ],
    theorySections: [
      {
        id: "tcp-ordered-stream",
        heading: "TCP: Lossless Ordered Byte Stream & Head-of-Line Blocking",
        summary:
          "TCP guarantees every byte arrives intact and in order, even if that means stalling later packets during loss recovery.",
        body: "TCP presents the application with a continuous, reliable, in-order byte stream. The sender assigns sequence numbers (`seq`), the receiver sends acknowledgments (`ACK`), and missing segments trigger Fast Retransmit (via Duplicate ACKs) or a Retransmission Timeout (RTO). Crucially, if Packet 2 is lost while Packet 3 arrives safely, the TCP stack CANNOT deliver Packet 3 to the application socket yet—it must buffer Packet 3 in the kernel until Packet 2 is retransmitted and arrives. That stall is transport-layer Head-of-Line (HoL) blocking: latency spikes abruptly while waiting for one old packet.",
        keyPoints: [
          "TCP guarantees zero gaps and strict byte order, plus built-in flow control (rwnd) and congestion control (cwnd).",
          "A single packet loss stalls all subsequent frames sharing that TCP connection until retransmission succeeds.",
          "Great for HTTP payloads, file downloads, and database protocols where missing a byte corrupts state.",
        ],
      },
      {
        id: "udp-datagrams-and-quic",
        heading: "UDP: Zero Handshake, Zero Ordering, Zero HoL Stall",
        summary:
          "UDP delivers independent datagrams immediately as they arrive, letting real-time apps skip stale packets rather than stall.",
        body: "UDP wraps payloads in a minimal 8-byte header (source port, destination port, length, checksum) with no connection state, no handshake, and no retransmission. If Datagram 2 drops on the wire while Datagram 3 arrives, the OS immediately hands Datagram 3 to the application. For live voice calls, video conferencing, or 60 Hz game state ticks, waiting 100 ms to retransmit an obsolete audio frame would cause an audible glitch—skipping the lost datagram keeps playback smooth. Modern protocols like QUIC (HTTP/3) build reliability and independent stream multiplexing *on top of UDP* so losing a packet in Stream A never stalls Stream B.",
        keyPoints: [
          "UDP preserves message boundaries (datagrams) and incurs zero connection-setup RTT or HoL blocking.",
          "Any reliability, ordering, or congestion control over UDP must be implemented by the application or protocol layer (e.g., WebRTC, QUIC).",
          "Never send unbounded high-rate traffic over raw UDP without congestion control—you risk causing network collapse.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "tcp-vs-udp",
      stepLabels: [
        "Packet 1 Transit",
        "Packet 2 Loss/Retransmit vs Skip",
        "Packet 3 App Delivery",
      ],
      challengeTargetSummary: "Observe zero Head-of-Line blocking under UDP packet drop",
      challengeValidationKey: "udp-no-hol",
    },
    guidedSteps: [
      {
        id: "tu-step-1",
        title: "Observe TCP Head-of-Line Blocking Under Loss",
        instruction:
          "With Transport set to TCP and Inject Packet Loss: ON, step from Frame 1 to Frame 3.",
        recommendedAction: "Step through all 3 TCP events and note the cumulative jitter.",
        observationPrompt:
          "Even though Frame 3 was ready, TCP held it in the receive buffer until lost Frame 2 retransmitted—pushing total jitter to 113 ms.",
      },
      {
        id: "tu-step-2",
        title: "Toggle Packet Loss OFF on TCP to See Clean Baseline",
        instruction:
          "Disable Inject Packet Loss while staying on TCP to verify smooth ordered delivery when the network is healthy.",
        recommendedAction: "Toggle Inject Packet Loss OFF and step through TCP.",
        observationPrompt:
          "Under zero loss, TCP delivers Frames 1–3 sequentially in 42 ms with no HoL stall.",
      },
      {
        id: "tu-step-3",
        title: "Switch to UDP with Packet Loss Active",
        instruction:
          "Re-enable Inject Packet Loss: ON, switch Transport to UDP, and step through Datagrams 1–3.",
        recommendedAction: "Select UDP with Packet Loss ON and inspect Step 3.",
        observationPrompt:
          "Datagram 2 is dropped and skipped, allowing Datagram 3 to reach the app on schedule at T+36 ms with 0 ms HoL stall.",
      },
    ],
    experiments: [
      {
        id: "tu-exp-hol-spike",
        title: "Measuring TCP Retransmit Jitter vs. UDP Jitter",
        hypothesis:
          "Under identical Packet 2 loss, TCP will accumulate >3x the delivery span of UDP because it stalls Frame 3 waiting for retransmission.",
        controlsToAdjust: ["Inject Packet Loss: ON", "Transport: TCP vs UDP"],
        expectedObservation:
          "TCP hits 113 ms total jitter with 'HoL Blocked: YES', whereas UDP finishes Datagram 3 at 36 ms with 'HoL Blocked: No'.",
        takeaway:
          "TCP trades predictable real-time jitter for 100% lossless ordered delivery; UDP makes the opposite trade.",
      },
      {
        id: "tu-exp-healthy-wire",
        title: "Zero-Loss Transport Parity",
        hypothesis:
          "With Inject Packet Loss turned OFF, both TCP and UDP deliver packets without HoL stalls.",
        controlsToAdjust: ["Inject Packet Loss: OFF", "Transport: TCP vs UDP"],
        expectedObservation:
          "TCP completes in 42 ms and UDP in 36 ms—highlighting that TCP's extra pain emerges primarily when packets drop or reorder.",
        takeaway:
          "Over clean local LANs TCP overhead is tiny; over lossy mobile/Wi-Fi links HoL blocking becomes dominant.",
      },
    ],
    challenge: {
      id: "tu-challenge-udp-no-hol",
      title: "Prove Zero HoL Blocking Under UDP Loss",
      prompt:
        "Switch Transport to UDP while keeping Inject Packet Loss ON, then step to Datagram 3 to confirm immediate delivery without Head-of-Line stalling.",
      hints: [
        "Select the 'UDP' transport button in the visualizer controls.",
        "Ensure 'Inject Packet Loss: ON' is active, then click Next Step through Datagram 3.",
      ],
      successMessage:
        "Verified! UDP skipped the dropped datagram and delivered Datagram 3 right on schedule with zero HoL blocking.",
    },
    nodeExplanations: [
      {
        nodeId: "sender-socket",
        label: "Sender Transport Stack",
        role: "Segments application data into TCP segments (with sequence numbers) or independent UDP datagrams.",
        healthyBehavior:
          "Transmits packets smoothly within congestion window limits (TCP) or application pacing rate (UDP).",
        failureMode:
          "TCP buffers unacknowledged packets for retransmission; raw UDP without pacing can saturate congested links.",
        tuningTip:
          "For custom UDP protocols, implement pacing and congestion feedback (like WebRTC GCC or QUIC BBR/CUBIC).",
      },
      {
        nodeId: "network-wire",
        label: "Lossy Network Path",
        role: "Forwards IP packets across routers and wireless links where buffer overflows or RF interference drop Packet 2.",
        healthyBehavior:
          "Delivers packets in order within ~12–14 ms one-way transit.",
        failureMode:
          "Drops or reorders packets under congestion, exposing TCP's HoL buffer stall.",
        tuningTip:
          "Enable Explicit Congestion Notification (ECN) and Smart Queue Management (fq_codel) on edge routers to shrink bufferbloat.",
      },
      {
        nodeId: "receiver-app",
        label: "Receiver Kernel & App Socket",
        role: "Reassembles TCP byte streams in sequence before `recv()` returns, or surfaces UDP datagrams immediately.",
        healthyBehavior:
          "Drains incoming packets promptly so receive buffers never fill.",
        failureMode:
          "Under TCP loss, valid Packet 3 sits trapped in the kernel receive queue waiting for lost Packet 2.",
        tuningTip:
          "Use HTTP/3 (QUIC over UDP) when multiplexing many independent browser streams over lossy mobile networks.",
      },
    ],
    quiz: [
      {
        id: "tu-q1",
        conceptTag: "hol-blocking",
        question:
          "Packets 1, 3, and 4 arrive intact at a receiver over a single TCP connection, while Packet 2 is lost in transit. What happens to Packet 3?",
        options: [
          {
            id: "a",
            text: "The OS kernel immediately delivers Packets 3 and 4 to the app, then patches Packet 2 retroactively.",
            whyWrong: "TCP presents an ordered byte stream (`read()` cannot jump ahead past a missing sequence range).",
          },
          {
            id: "b",
            text: "The OS kernel holds Packets 3 and 4 in the receive buffer until Packet 2 is retransmitted and received.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "TCP permanently discards Packets 3 and 4 as corrupted.",
            whyWrong: "TCP buffers out-of-order segments (and advertises them via SACK if enabled) rather than forcing unnecessary resends.",
          },
          {
            id: "d",
            text: "TCP converts the socket to UDP automatically.",
            whyWrong: "A socket's transport protocol is fixed at creation and never mutates mid-connection.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Because TCP guarantees in-order byte delivery, out-of-order packets sit buffered in the kernel until the gap at Packet 2 is filled—this stall is Head-of-Line (HoL) blocking.",
      },
      {
        id: "tu-q2",
        conceptTag: "protocol-selection",
        question:
          "Which workload is the BEST fit for raw UDP (or WebRTC over UDP) rather than standard TCP?",
        options: [
          {
            id: "a",
            text: "Bank ledger settlement transfers where every byte must arrive intact.",
            whyWrong: "Financial transfers require guaranteed lossless delivery and transactional integrity, not skipped packets.",
          },
          {
            id: "b",
            text: "Real-time multiplayer player-position updates at 60 Hz where newer coordinates supersede dropped older ones.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Downloading a 2 GB software installer ISO.",
            whyWrong: "A single missing byte corrupts an installer archive; reliable ordered delivery is mandatory.",
          },
          {
            id: "d",
            text: "Executing multi-row SQL queries against PostgreSQL.",
            whyWrong: "Database wire protocols rely on TCP's reliable ordered framing.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "In real-time games and voice/video calls, data expires within milliseconds. Receiving an old packet late is worse than skipping it because stalling delays fresher state.",
      },
      {
        id: "tu-q3",
        conceptTag: "header-overhead",
        question:
          "How do TCP and UDP differ in framing and minimum header size?",
        options: [
          {
            id: "a",
            text: "UDP has an 8-byte header and preserves discrete datagram boundaries; TCP has a >=20-byte header and exposes an unframed byte stream.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "TCP has an 8-byte header, while UDP requires a 64-byte handshake header per packet.",
            whyWrong: "TCP's minimum header is 20 bytes (due to seq, ack, window, flags); UDP's is just 8 bytes.",
          },
          {
            id: "c",
            text: "TCP guarantees one `send()` call always equals one `recv()` call.",
            whyWrong: "TCP is a byte stream: the kernel may coalesce multiple writes or split one write across reads.",
          },
          {
            id: "d",
            text: "UDP cannot use port numbers.",
            whyWrong: "Both TCP and UDP headers include 16-bit source and destination ports.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "UDP preserves message boundaries with a compact 8-byte header, whereas TCP carries a minimum 20-byte header to manage sequence numbers, ACKs, and flow windows over a continuous byte stream.",
      },
      {
        id: "tu-q4",
        conceptTag: "quic-http3",
        question:
          "Why was HTTP/3 (QUIC) built on top of UDP instead of TCP?",
        options: [
          {
            id: "a",
            text: "UDP allows QUIC to encrypt headers and multiplex independent streams in user space so one lost packet only stalls its own stream.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because UDP disables TLS encryption entirely for faster web browsing.",
            whyWrong: "QUIC actually mandates TLS 1.3 encryption natively inside every connection.",
          },
          {
            id: "c",
            text: "Because routers no longer forward TCP packets on port 443.",
            whyWrong: "Port 443 TCP remains widely supported across the internet.",
          },
          {
            id: "d",
            text: "Because HTTP/3 drops images and CSS randomly like voice calls.",
            whyWrong: "HTTP/3 is completely reliable per stream via QUIC acknowledgments and retransmissions; it only eliminates *cross-stream* HoL blocking.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "HTTP/2 multiplexes streams over one TCP socket, so one lost packet stalls every stream. QUIC runs reliable, independent streams over UDP, isolating packet loss to the affected stream only.",
      },
      {
        id: "tu-q5",
        conceptTag: "congestion-control",
        question:
          "What critical safety mechanism does TCP provide out of the box that raw UDP applications must be careful not to ignore?",
        options: [
          {
            id: "a",
            text: "Automatic JSON schema validation",
            whyWrong: "Transport protocols operate on opaque bytes and never parse JSON.",
          },
          {
            id: "b",
            text: "Congestion control and flow control that back off sending rates when the network or receiver saturates",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "DNS record caching inside network switches",
            whyWrong: "Transport layers do not manage DNS TTL caching.",
          },
          {
            id: "d",
            text: "Automatic SQL query parallelization",
            whyWrong: "TCP has no visibility into database query plans.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "TCP dynamically probes bottleneck bandwidth and throttles its congestion window (`cwnd`) on packet loss or ECN marks; unthrottled UDP floods can cause severe congestion collapse.",
      },
    ],
    realWorldUseCases: [
      {
        system: "WebRTC Voice & Video Conferencing (Zoom / Google Meet)",
        scenario:
          "Media streams send encoded audio/video frames over UDP (RTP/SRTP) with forward error correction and selective NACKs.",
        whyItFits:
          "Eliminating TCP HoL blocking prevents multi-second audio freezes on slightly lossy Wi-Fi or cellular connections.",
      },
      {
        system: "QUIC / HTTP/3 (Cloudflare, Google, Meta Edge)",
        scenario:
          "Multiplexed web assets and API calls travel over UDP-backed QUIC streams with built-in TLS 1.3.",
        whyItFits:
          "Combines stream-level reliability with zero cross-stream HoL blocking and seamless connection migration across Wi-Fi/5G.",
      },
    ],
    tradeOffs: {
      pros: [
        "TCP: battle-tested reliability, ordering, and congestion control requiring zero custom recovery code.",
        "UDP: ultra-low framing overhead, no handshake latency, and zero HoL blocking for time-sensitive datagrams.",
      ],
      cons: [
        "TCP: 1 RTT handshake startup tax and Head-of-Line blocking stalls under packet loss.",
        "UDP: no built-in reliability, ordering, or congestion control—plus higher rate-limiting/blocking by strict enterprise firewalls.",
      ],
      useWhen:
        "Use TCP for reliable APIs, databases, and file transfers; use UDP (or QUIC/WebRTC) for latency-sensitive real-time media, telemetry, or multiplexed streams.",
      avoidWhen:
        "Avoid raw UDP without congestion control for bulk data transfers, and avoid single-socket TCP multiplexing over lossy links when HoL jitter breaks UX.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 3-packet window with deterministic Packet 2 loss and fixed 12–14 ms link transit plus an 85 ms TCP recovery stall.",
        "UDP is modeled as pure best-effort datagrams without application-layer FEC or QUIC stream retransmission.",
      ],
      limitations: [
        "Does not depict TCP Selective Acknowledgments (SACK), Fast Retransmit (3 DupACKs) vs. RTO differentiation, or congestion window backoff.",
        "Assumes identical path MTU and zero packet duplication or reordering.",
      ],
      disclaimer:
        "This timeline isolates Head-of-Line blocking mechanics; real TCP recovery speed depends on RTT, SACK support, and congestion-control algorithm (CUBIC/BBR).",
    },
    glossaryTermIds: ["hol-blocking", "rtt", "tail-latency"],
    references: [
      {
        id: "ref-rfc9293-tcp",
        title: "RFC 9293: Transmission Control Protocol (TCP)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9293",
        kind: "rfc",
        note: "Modern consolidated TCP specification covering ordered byte streams, retransmission, and flow control.",
      },
      {
        id: "ref-rfc9000-quic",
        title: "RFC 9000: QUIC — A UDP-Based Multiplexed and Secure Transport",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9000",
        kind: "rfc",
        note: "Explains how multiplexing independent reliable streams over UDP eliminates TCP's cross-stream HoL blocking.",
      },
    ],
  },

  // =========================================================================
  // 4. TCP Three-way Handshake
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-04-tcp-three-way-handshake",
    slug: "tcp-three-way-handshake",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 4,
    order: 4,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t1-03-tcp-vs-udp"],
    tags: ["tcp", "handshake", "syn", "rtt", "state-machine"],
    title: "TCP Three-way Handshake",
    subtitle: "Synchronizing sequence numbers, TCP state transitions, and SYN-ACK loss recovery",
    summary:
      "Step through TCP's SYN -> SYN-ACK -> ACK exchange, inspect exact client and server state transitions (`SYN_SENT`, `SYN_RCVD`, `ESTABLISHED`), and observe the 1.5 RTT handshake vs. 1 RTT to first application byte.",
    learningObjectives: [
      "Trace the three handshake packets (`SYN`, `SYN-ACK`, `ACK`) and explain how both sides synchronize independent Initial Sequence Numbers (ISNs).",
      "Map client and server TCP state machine transitions from `CLOSED`/`LISTEN` to `ESTABLISHED`.",
      "Explain why a client can pipeline application data right alongside the final `ACK` (1 RTT to first byte) and what happens when `SYN-ACK` drops.",
    ],
    theorySections: [
      {
        id: "tcp-isn-sync",
        heading: "Why Three Messages? Mutual Sequence Synchronization",
        summary:
          "Both directions of a full-duplex TCP connection need their own randomized Initial Sequence Number (ISN) verified.",
        body: "TCP is full-duplex: data flows independently from client to server and from server to client. A 2-way handshake would only confirm the client's sequence number, leaving the server unsure whether the client ever received the server's starting sequence number (or whether an old delayed `SYN` was replayed). In the 3-way handshake, the client picks a random ISN (e.g., `seq=1000`) and sends `SYN`. The server allocates half-open state (`SYN_RCVD`), picks its own ISN (`seq=5000`), and replies `SYN-ACK (seq=5000, ack=1001)`. Finally, the client sends `ACK (ack=5001)` and enters `ESTABLISHED`.",
        keyPoints: [
          "`ack = peer_seq + 1` because the `SYN` flag itself consumes 1 logical sequence number.",
          "Randomized ISNs protect against off-path TCP spoofing and sequence collisions from old connections.",
          "Because the client enters `ESTABLISHED` upon sending the final `ACK`, it can piggyback its HTTP request immediately at 1.0 RTT while the server completes the handshake at 1.5 RTT.",
        ],
      },
      {
        id: "tcp-syn-floods-and-drops",
        heading: "SYN Queues, SYN-ACK Drops, and Retransmission Backoff",
        summary:
          "Losing a handshake packet triggers exponential retransmission timeouts before any application byte can move.",
        body: "Handshake packets carry zero application data, yet losing one is disproportionately expensive. If `SYN-ACK` is dropped on the wire, the client remains stuck in `SYN_SENT` and the server remains in `SYN_RCVD` until a retransmission timer (typically 1 second initial RTO in modern Linux/RFC 6298) expires and retries. At scale, attackers can also flood a server with spoofed `SYN` packets that never send the final `ACK`, exhausting the server's `SYN` backlog unless defended with **SYN Cookies** (stateless cryptographic ISNs).",
        keyPoints: [
          "Default initial handshake RTO (~1000 ms) dominates tail latency whenever `SYN` or `SYN-ACK` drops.",
          "TCP Fast Open (TFO) and connection pooling amortize handshake RTTs across multiple requests.",
          "SYN Cookies allow servers to validate returning `ACK`s without storing half-open `SYN_RCVD` state under SYN flood attacks.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "tcp-three-way-handshake",
      stepLabels: [
        "SYN (seq=1000)",
        "SYN-ACK (seq=5000, ack=1001)",
        "ACK (ack=5001) ESTABLISHED",
      ],
      challengeTargetSummary: "Establish TCP session cleanly in 1.5 RTT without SYN-ACK drop",
      challengeValidationKey: "tcp-established",
    },
    guidedSteps: [
      {
        id: "twh-step-1",
        title: "Observe Normal 3-Way Handshake State Transitions",
        instruction:
          "Ensure Drop SYN-ACK is OFF, then step through SYN, SYN-ACK, and ACK.",
        recommendedAction: "Step from #1 to #3 with Drop SYN-ACK: OFF.",
        observationPrompt:
          "Watch Client State move SYN_SENT -> ESTABLISHED at 1.0 RTT while Server reaches ESTABLISHED at 1.5 RTT (60 ms at 40 ms RTT).",
      },
      {
        id: "twh-step-2",
        title: "Inspect SYN-ACK Packet Loss & Retransmission Penalty",
        instruction:
          "Toggle Drop SYN-ACK: ON and step through the recovery sequence.",
        recommendedAction: "Enable Drop SYN-ACK: ON and step to the end of the timeline.",
        observationPrompt:
          "Notice how a single dropped SYN-ACK stalls the session in SYN_RCVD/SYN_SENT and adds a huge retransmission penalty before ESTABLISHED.",
      },
    ],
    experiments: [
      {
        id: "twh-exp-clean",
        title: "Clean 1-RTT Handshake Setup",
        hypothesis:
          "With zero packet drops and a 40 ms RTT, the client receives SYN-ACK at 1.0 RTT (40 ms) and sends the completing ACK at 1.5 RTT (60 ms).",
        controlsToAdjust: ["Drop SYN-ACK: OFF"],
        expectedObservation:
          "Handshake completes in 3 steps with `Handshake RTTs: 1 RTT` and `Time to 1st App Byte: 60 ms`.",
        takeaway:
          "SYN + SYN-ACK takes 1 full RTT (40 ms), and the third leg ACK lands at 1.5 RTT (60 ms) unless application data is piggybacked on the ACK.",
      },
      {
        id: "twh-exp-synack-drop",
        title: "Handshake Stall Under SYN-ACK Drop",
        hypothesis:
          "Dropping the server's SYN-ACK forces an extra timeout/retransmission cycle, multiplying connection setup latency.",
        controlsToAdjust: ["Drop SYN-ACK: ON"],
        expectedObservation:
          "Step 2 turns red (`lost`) and cumulative delay jumps steeply before the retransmitted SYN-ACK allows the final ACK to succeed.",
        takeaway:
          "Cold TCP handshakes are vulnerable to single-packet drops; persistent connection pools eliminate this setup tax on warm requests.",
      },
    ],
    challenge: {
      id: "twh-challenge-established",
      title: "Establish a Clean TCP Connection in 1.5 RTT",
      prompt:
        "Turn off SYN-ACK packet loss and step through the complete 3-way handshake until both Client and Server reach `ESTABLISHED`.",
      hints: [
        "Make sure 'Drop SYN-ACK' is toggled to OFF.",
        "Advance to Step #3 (`ACK`) so both endpoints display `ESTABLISHED`.",
      ],
      successMessage:
        "ESTABLISHED! Both sequence numbers are synchronized cleanly in 1.5 RTT with zero retransmission delay.",
    },
    nodeExplanations: [
      {
        nodeId: "tcp-client",
        label: "TCP Client",
        role: "Initiates active open (`connect()`), generates initial `seq=1000`, and transitions `CLOSED -> SYN_SENT -> ESTABLISHED`.",
        healthyBehavior:
          "Receives `SYN-ACK` within 1 RTT and immediately sends `ACK` (often alongside the first HTTP/TLS bytes).",
        failureMode:
          "Stays blocked in `SYN_SENT` and waits for SYN RTO backoff if `SYN` or `SYN-ACK` is dropped by a firewall or congested hop.",
        tuningTip:
          "Reuse long-lived sockets via HTTP Keep-Alive or connection pools so clients don't pay 1 RTT per request.",
      },
      {
        nodeId: "tcp-server",
        label: "TCP Server (`LISTEN` Socket)",
        role: "Accepts passive open, allocates half-open entry in the SYN queue (`SYN_RCVD`), and moves completed sockets to the `accept()` queue.",
        healthyBehavior:
          "Acknowledges `SYN` immediately with `SYN-ACK` and promotes sockets to `ESTABLISHED` on final `ACK`.",
        failureMode:
          "Full SYN backlog or accept queue silently drops incoming `SYN` packets when worker processes fail to call `accept()` fast enough.",
        tuningTip:
          "Enable `tcp_syncookies` and tune `somaxconn` / `tcp_max_syn_backlog` on high-concurrency edge proxies.",
      },
    ],
    quiz: [
      {
        id: "twh-q1",
        conceptTag: "sequence-numbers",
        question:
          "If a client sends `SYN` with `seq=1000` and the server chooses `seq=5000`, what `seq` and `ack` values appear in the server's `SYN-ACK`?",
        options: [
          {
            id: "a",
            text: "`seq=5000, ack=1000`",
            whyWrong: "The `SYN` flag consumes 1 logical sequence number, so the acknowledgment number must increment by 1.",
          },
          {
            id: "b",
            text: "`seq=5000, ack=1001`",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "`seq=1001, ack=5001`",
            whyWrong: "The server uses its own ISN (`5000`) for `seq` and acknowledges the client's ISN+1 (`1001`) in `ack`.",
          },
          {
            id: "d",
            text: "`seq=0, ack=0`",
            whyWrong: "Random non-zero ISNs are required; relative zero numbers are only a Wireshark display convenience.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Each `SYN` consumes 1 sequence number so it can be reliably acknowledged. Thus the server advertises its own ISN `seq=5000` and sets `ack=1001`.",
      },
      {
        id: "twh-q2",
        conceptTag: "tcp-states",
        question:
          "In which TCP state does the server sit immediately after sending `SYN-ACK` and before receiving the client's `ACK`?",
        options: [
          {
            id: "a",
            text: "`LISTEN`",
            whyWrong: "`LISTEN` is the passive state before any `SYN` arrives.",
          },
          {
            id: "b",
            text: "`SYN_SENT`",
            whyWrong: "`SYN_SENT` is the client's state after sending `SYN`, not the server's state.",
          },
          {
            id: "c",
            text: "`SYN_RCVD`",
            whyWrong: undefined,
          },
          {
            id: "d",
            text: "`TIME_WAIT`",
            whyWrong: "`TIME_WAIT` occurs during connection teardown (`FIN`), not connection setup.",
          },
        ],
        correctOptionId: "c",
        explanation:
          "Upon receiving `SYN` and replying `SYN-ACK`, the server enters `SYN_RCVD` (half-open). It transitions to `ESTABLISHED` only after the client's `ACK` arrives.",
      },
      {
        id: "twh-q3",
        conceptTag: "rtt-timing",
        question:
          "At a 40 ms Round-Trip Time (RTT), how soon can a client send its first application payload byte over a brand-new plaintext TCP connection?",
        options: [
          {
            id: "a",
            text: "0 ms (bundled inside the initial `SYN` by default)",
            whyWrong: "Standard TCP forbids delivering `SYN` payload data before handshake completion unless TCP Fast Open (TFO) cookies are negotiated.",
          },
          {
            id: "b",
            text: "40 ms (1.0 RTT, right after receiving `SYN-ACK` along with the `ACK`)",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "120 ms (3.0 RTT)",
            whyWrong: "Three one-way legs equal 1.5 RTT (60 ms), and the client doesn't even wait for the 3rd leg to return before sending data.",
          },
          {
            id: "d",
            text: "200 ms (5.0 RTT)",
            whyWrong: "Plaintext TCP requires only 1 RTT before the client can start writing data.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Client -> Server (`SYN`, 0.5 RTT) + Server -> Client (`SYN-ACK`, 0.5 RTT) = 1.0 RTT (40 ms). The client immediately enters `ESTABLISHED` and sends `ACK` + first data together.",
      },
      {
        id: "twh-q4",
        conceptTag: "syn-flood",
        question:
          "How do SYN Cookies protect a server during a SYN flood DoS attack?",
        options: [
          {
            id: "a",
            text: "They encode connection validation state cryptographically into the server's `SYN-ACK` sequence number instead of storing half-open `SYN_RCVD` entries in memory.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "They set an HTTP cookie in the user's browser via `Set-Cookie`.",
            whyWrong: "HTTP cookies live at Layer 7 and do not exist during the Layer 4 TCP handshake.",
          },
          {
            id: "c",
            text: "They disable TCP checksums so packets process faster.",
            whyWrong: "Disabling checksums would break corruption detection and does not prevent SYN queue exhaustion.",
          },
          {
            id: "d",
            text: "They automatically switch the server to UDP port 80.",
            whyWrong: "SYN Cookies keep TCP functioning normally while avoiding half-open queue exhaustion.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "With SYN Cookies, the server computes a keyed hash of the 4-tuple and timestamp as its ISN (`seq`). If a legitimate client returns `ACK`, the server reconstructs state from `ack - 1` without ever allocating `SYN_RCVD` memory upfront.",
      },
      {
        id: "twh-q5",
        conceptTag: "why-three-way",
        question:
          "Why is a two-way handshake (`SYN` -> `SYN-ACK`) insufficient for reliable full-duplex TCP?",
        options: [
          {
            id: "a",
            text: "IP routers drop any packet without three flags.",
            whyWrong: "IP routers inspect Layer 3 IP headers and do not enforce TCP handshake counts.",
          },
          {
            id: "b",
            text: "Without the third `ACK`, the server cannot confirm that the client received the server's ISN or distinguish a delayed duplicate `SYN` from a live open.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Two messages cannot carry a 16-bit port number.",
            whyWrong: "Both source and destination ports are present in the very first `SYN` packet.",
          },
          {
            id: "d",
            text: "A two-way handshake can only transmit lowercase ASCII characters.",
            whyWrong: "TCP transmits arbitrary binary octets regardless of handshake length.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "The third `ACK` proves to the server that the client is alive, received the server's randomized ISN, and actually initiated a fresh connection rather than a stale duplicated `SYN`.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cross-Continent API Calls (e.g., Tokyo Client -> Virginia Origin)",
        scenario:
          "At ~150 ms RTT, opening a fresh TCP socket costs 150 ms before TLS or HTTP can even start.",
        whyItFits:
          "Understanding the 1 RTT TCP setup explains why edge PoPs (CDN termination closer to users) dramatically cut cold connection time.",
      },
      {
        system: "Linux Reverse Proxies (NGINX / Envoy) Under High Connection Churn",
        scenario:
          "Proxies terminate thousands of incoming client TCP handshakes per second while keeping persistent upstream pools.",
        whyItFits:
          "Requires tuned `somaxconn`, SYN cookies, and Keep-Alive pooling to prevent handshake backlog drops.",
      },
    ],
    tradeOffs: {
      pros: [
        "Synchronizes bidirectional sequence numbers and negotiates window scaling / MSS options cleanly.",
        "Prevents stale duplicate `SYN` segments from opening phantom half-open sessions.",
      ],
      cons: [
        "Adds a mandatory 1.0 RTT penalty before data transmission on cold connections (before TLS).",
        "Half-open state allocation (`SYN_RCVD`) creates a denial-of-service vector if SYN cookies are disabled.",
      ],
      useWhen:
        "Establishing stateful, reliable TCP transport sessions—especially when amortized across many requests via connection reuse.",
      avoidWhen:
        "Sending single-shot micro-queries where 1+ RTT handshake cost dominates—use persistent pools, UDP, or QUIC 0-RTT where safe.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Fixed symmetric 40 ms RTT (20 ms one-way) between client and server.",
        "Dropped `SYN-ACK` is modeled with a fixed educational retransmission delay rather than full RFC 6298 exponential backoff.",
      ],
      limitations: [
        "Does not depict TCP options negotiation (MSS, Window Scale, SACK Permitted, Timestamps) or TCP Fast Open (TFO).",
        "Does not include the 4-way `FIN` / `TIME_WAIT` teardown lifecycle.",
      ],
      disclaimer:
        "Real handshake latency varies with asymmetric routing, initial RTO settings (typically 1s), and OS SYN backlog pressure.",
    },
    glossaryTermIds: ["tcp-handshake", "rtt"],
    references: [
      {
        id: "ref-rfc9293-3whs",
        title: "RFC 9293: TCP Section 3.5 — Establishing a Connection",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9293#section-3.5",
        kind: "rfc",
        note: "Authoritative specification of the 3-way handshake, ISN selection, and TCP state machine transitions.",
      },
      {
        id: "ref-rfc4987-syn",
        title: "RFC 4987: TCP SYN Flooding Attacks and Common Mitigations",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc4987",
        kind: "rfc",
        note: "Documents half-open `SYN_RCVD` exhaustion and stateless SYN Cookie defense.",
      },
    ],
  },

  // =========================================================================
  // 5. HTTP Request Lifecycle
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-05-http-request-lifecycle",
    slug: "http-request-lifecycle",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 5,
    order: 5,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t1-04-tcp-three-way-handshake"],
    tags: ["http", "keep-alive", "latency", "http2", "serialization"],
    title: "HTTP Request Lifecycle",
    subtitle: "Network delay decomposition (propagation, transmission, queueing, processing) and Keep-Alive reuse",
    summary:
      "Dissect every millisecond of an HTTP/2 request—from cold TCP+TLS setup vs. pooled Keep-Alive reuse, to propagation over 1800 km of fiber, 64 KB serialization delay, queueing, and application processing.",
    learningObjectives: [
      "Decompose total HTTP latency into its four physical components: propagation delay, transmission (serialization) delay, queueing delay, and server processing delay.",
      "Quantify how HTTP Keep-Alive connection reuse removes cold TCP+TLS handshake RTTs from the critical path.",
      "Compare HTTP/1.1 persistent connections against HTTP/2 binary header compression (HPACK) and stream multiplexing.",
    ],
    theorySections: [
      {
        id: "http-four-delays",
        heading: "The Four Components of End-to-End Request Delay",
        summary:
          "Every HTTP call accumulates transport setup plus propagation, transmission, queueing, and processing delays.",
        body: "When an API request feels slow, engineers often blame the wrong layer. Total one-way network latency splits cleanly into four terms: (1) **Propagation delay** (`distance / signal_speed`), dictated by the speed of light in fiber (~200 km/ms, so 1800 km costs ~9 ms one-way); (2) **Transmission/serialization delay** (`payload_bits / link_bandwidth`), the time to clock 64 KB onto a 50 Mbps link (~10.2 ms); (3) **Queueing delay** waiting at congested router/server queues; and (4) **Processing delay** while the origin parses headers, queries storage, and builds JSON.",
        keyPoints: [
          "Propagation delay cannot be solved by buying more bandwidth—only by moving compute/CDNs closer to users.",
          "Transmission delay shrinks with compression (gzip/Brotli), smaller payloads, or higher link bandwidth.",
          "Queueing and processing delays live in your infrastructure and grow nonlinearly under load.",
        ],
      },
      {
        id: "http-keepalive-and-http2",
        heading: "Keep-Alive Connection Reuse & HTTP/2 Framing",
        summary:
          "Closing sockets after every HTTP response forces repeated TCP+TLS handshakes; Keep-Alive and HTTP/2 amortize setup across hundreds of calls.",
        body: "In HTTP/1.0, each request opened a fresh TCP socket and tore it down afterward, paying full handshake RTTs and TCP Slow Start on every asset. HTTP/1.1 introduced persistent **Keep-Alive** connections by default, letting subsequent requests reuse an already-established, congestion-warmed socket. HTTP/2 goes further by framing requests as binary `HEADERS` and `DATA` frames over independent streams multiplexed onto a single connection—eliminating application-layer HTTP/1.1 HoL blocking while compressing repetitive headers with HPACK.",
        keyPoints: [
          "Keep-Alive bypasses cold TCP+TLS setup steps completely, cutting time-to-response by multiple RTTs.",
          "HTTP/2 multiplexes concurrent requests on one TCP connection, though it still shares TCP's underlying packet-loss HoL risk.",
          "Reverse proxies terminate public Keep-Alive/HTTP/2 connections and maintain separate upstream connection pools.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "http-request-lifecycle",
      stepLabels: [
        "Transport Ready",
        "HTTP/2 Request Parsing",
        "200 OK Response",
      ],
      challengeTargetSummary: "Enable Keep-Alive connection reuse to bypass cold setup",
      challengeValidationKey: "http-keep-alive",
    },
    guidedSteps: [
      {
        id: "http-step-1",
        title: "Inspect a Cold HTTP/2 Request Lifecycle",
        instruction:
          "With Keep-Alive Reuse: OFF (Cold Handshake), count how many connection setup steps precede `GET /v1/orders`.",
        recommendedAction: "Step from #1 through `HTTP/2 200 OK` with Keep-Alive OFF.",
        observationPrompt:
          "Notice the transport handshake steps eating time before the HTTP GET frame is even transmitted, plus propagation and 64 KB serialization delays.",
      },
      {
        id: "http-step-2",
        title: "Enable Keep-Alive Connection Reuse",
        instruction:
          "Toggle Keep-Alive Reuse to ON (Pooled) and step through the lifecycle again.",
        recommendedAction: "Toggle Keep-Alive Reuse ON and advance to `HTTP/2 200 OK`.",
        observationPrompt:
          "Watch the cold handshake steps vanish: the connection starts ready, immediately transmitting `GET /v1/orders`.",
      },
    ],
    experiments: [
      {
        id: "http-exp-cold-vs-pooled",
        title: "Cold Handshake Tax vs. Keep-Alive Reuse",
        hypothesis:
          "Enabling Keep-Alive Reuse will reduce total lifecycle hops and eliminate handshake RTT overhead before the HTTP GET departs.",
        controlsToAdjust: ["Keep-Alive Reuse: OFF -> ON"],
        expectedObservation:
          "Lifecycle hops drop and cumulative latency shrinks substantially because TLS+TCP setup is bypassed.",
        takeaway:
          "Pooled Keep-Alive connections are mandatory between microservices and reverse proxies to avoid burning RTTs on every RPC.",
      },
      {
        id: "http-exp-delay-budget",
        title: "Physical Delay Decomposition Check",
        hypothesis:
          "Even with zero handshake overhead, an 1800 km / 64 KB HTTP call still incurs ~9 ms propagation + ~10.2 ms serialization per direction plus server processing.",
        controlsToAdjust: ["Keep-Alive Reuse: ON", "Inspect Summary Telemetry Strip"],
        expectedObservation:
          "Propagation (~9.0 ms), Serialization (~10.2 ms), Queueing (6 ms), and Server Processing (18 ms) remain visible in the step snapshots.",
        takeaway:
          "You cannot optimize away speed-of-light propagation without edge caching/CDNs, nor payload serialization without smaller responses or compression.",
      },
    ],
    challenge: {
      id: "http-challenge-keepalive",
      title: "Bypass Cold Setup with Keep-Alive Reuse",
      prompt:
        "Enable Keep-Alive Reuse so the HTTP/2 request travels over a pooled connection, and step through to the final `200 OK` response.",
      hints: [
        "Click 'Keep-Alive Reuse' until it displays 'ON (Pooled)'.",
        "Step to the final `HTTP/2 200 OK` entry in the timeline.",
      ],
      successMessage:
        "Zero cold-handshake tax! Reusing the persistent socket sent `GET /v1/orders` immediately.",
    },
    nodeExplanations: [
      {
        nodeId: "http-client",
        label: "HTTP/2 Client Pool",
        role: "Maintains idle persistent sockets keyed by origin `(scheme, host, port)` and multiplexes concurrent streams.",
        healthyBehavior:
          "Reuses pooled connections across calls, keeping handshake overhead amortized near zero.",
        failureMode:
          "Creating a new `HttpClient` / `fetch` agent per request disables pooling and causes ephemeral port exhaustion (`TIME_WAIT`) plus huge latency spikes.",
        tuningTip:
          "Instantiate one long-lived HTTP agent/client per process with bounded idle pool size and keep-alive timeouts matching upstream proxies.",
      },
      {
        nodeId: "http-server",
        label: "Reverse Proxy & App Server",
        role: "Terminates HTTP/2 frames, parses headers, processes business logic (~18 ms), and streams back compressed JSON.",
        healthyBehavior:
          "Returns `200 OK` with `Content-Encoding: br/gzip` and keeps idle connections open cleanly.",
        failureMode:
          "Idle timeout mismatch (client thinks socket is open while server already sent `FIN`) causes sporadic connection-reset errors.",
        tuningTip:
          "Set the server's `keepAliveTimeout` slightly *higher* than the upstream load balancer's idle timeout to prevent race-condition resets.",
      },
    ],
    quiz: [
      {
        id: "http-q1",
        conceptTag: "delay-decomposition",
        question:
          "A user in Chicago calls a server 1,800 km away. Upgrading the user's home fiber from 50 Mbps to 1,000 Mbps will MOST dramatically reduce which delay component for a 64 KB response?",
        options: [
          {
            id: "a",
            text: "Propagation delay",
            whyWrong: "Propagation delay depends on physical distance and the speed of light in fiber, not link bandwidth.",
          },
          {
            id: "b",
            text: "Transmission (serialization) delay",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Server SQL query processing delay",
            whyWrong: "Client bandwidth has no effect on how fast the origin server executes SQL queries.",
          },
          {
            id: "d",
            text: "DNS record TTL duration",
            whyWrong: "Link bandwidth does not change configured DNS TTL values.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Transmission delay equals `payload_bits / bandwidth`. Raising bandwidth 20x shrinks 64 KB serialization from ~10.2 ms to ~0.5 ms, whereas speed-of-light propagation (~9 ms) stays unchanged.",
      },
      {
        id: "http-q2",
        conceptTag: "keep-alive",
        question:
          "What subtle production bug happens when an upstream load balancer has a 65-second idle timeout while the backend origin server closes idle Keep-Alive sockets at 60 seconds?",
        options: [
          {
            id: "a",
            text: "The load balancer can forward a new request onto a socket right as the origin sends `FIN`, triggering random 502 Bad Gateway / connection-reset errors.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP responses automatically downgrade to HTTP/0.9.",
            whyWrong: "Idle timeout races cause TCP reset/EOF errors, not protocol version downgrades.",
          },
          {
            id: "c",
            text: "The database locks all tables for 65 seconds.",
            whyWrong: "HTTP Keep-Alive idle timeouts only affect socket lifecycle between proxy and app.",
          },
          {
            id: "d",
            text: "DNS records are flushed on every client machine.",
            whyWrong: "Proxy socket timeouts have no interaction with DNS caches.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "If the backend closes first at 60s while the LB still believes the socket is valid until 65s, a race condition occurs. Always configure the backend idle timeout *longer* than the LB's idle timeout.",
      },
      {
        id: "http-q3",
        conceptTag: "http2-multiplexing",
        question:
          "How does HTTP/2 solve HTTP/1.1's application-layer Head-of-Line blocking?",
        options: [
          {
            id: "a",
            text: "By opening 50 parallel TCP sockets per browser tab.",
            whyWrong: "HTTP/1.1 browsers used ~6 sockets per domain; HTTP/2 aims to use a *single* multiplexed TCP connection.",
          },
          {
            id: "b",
            text: "By splitting requests and responses into interleaved binary frames identified by Stream IDs over a single connection.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "By running exclusively over ICMP echo packets.",
            whyWrong: "HTTP/2 runs over TLS/TCP (RFC 9113).",
          },
          {
            id: "d",
            text: "By requiring all responses to be cached in DNS TXT records.",
            whyWrong: "DNS TXT records do not store HTTP response bodies.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "HTTP/2 tags frames with Stream IDs so a slow database query on Stream 1 does not stop Stream 3's cached response from being sent on the same socket.",
      },
      {
        id: "http-q4",
        conceptTag: "connection-pooling",
        question:
          "Why does creating a brand-new HTTP client instance inside every serverless/API request handler harm both latency and OS stability?",
        options: [
          {
            id: "a",
            text: "Each call forfeits Keep-Alive reuse (paying TCP+TLS RTTs again) and accumulates closed sockets in `TIME_WAIT`, risking ephemeral port exhaustion.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because HTTP clients refuse to send `GET` requests more than once per process.",
            whyWrong: "Clients can send unlimited requests; the issue is losing socket reuse and leaking ephemeral ports.",
          },
          {
            id: "c",
            text: "Because JSON payloads become 10x larger on new clients.",
            whyWrong: "Payload encoding size does not depend on client instance reuse (except HPACK header table warmth).",
          },
          {
            id: "d",
            text: "Because TLS certificates expire after a single HTTP call.",
            whyWrong: "X.509 certificates are valid for weeks or months, not one request.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Per-request client construction destroys connection pools, forcing repeated TCP+TLS handshakes and piling up 60-second `TIME_WAIT` sockets until outgoing ports run out.",
      },
      {
        id: "http-q5",
        conceptTag: "propagation-physics",
        question:
          "Which optimization directly reduces *propagation delay* for globally distributed users?",
        options: [
          {
            id: "a",
            text: "Increasing origin server RAM from 16 GB to 128 GB",
            whyWrong: "Origin RAM does not change the physical distance light travels between user and server.",
          },
          {
            id: "b",
            text: "Terminating connections and serving cacheable content from edge CDN PoPs geographically close to users",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Switching JSON keys from camelCase to snake_case",
            whyWrong: "Key naming affects payload size minimally, not speed-of-light propagation distance.",
          },
          {
            id: "d",
            text: "Disabling TCP Keep-Alive",
            whyWrong: "Disabling Keep-Alive *increases* round trips and worsens propagation penalties.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Since signal speed in optical fiber is physically capped (~200 km/ms), cutting propagation delay requires shortening physical distance via edge PoPs and regional deployments.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloudflare / Fastly Edge CDN Termination",
        scenario:
          "Users terminate TLS and HTTP/2 at a nearby edge PoP (<20 ms RTT) while the edge maintains warm Keep-Alive pools to origin servers.",
        whyItFits:
          "Eliminates long-haul TCP+TLS handshake RTTs over the public internet and isolates payload compression at the edge.",
      },
      {
        system: "Microservice gRPC / HTTP/2 Service Mesh",
        scenario:
          "Internal APIs multiplex thousands of RPCs over long-lived pooled HTTP/2 connections with HPACK header compression.",
        whyItFits:
          "Amortizes connection setup to near zero and avoids ephemeral port exhaustion under high east-west RPS.",
      },
    ],
    tradeOffs: {
      pros: [
        "Keep-Alive and HTTP/2 multiplexing slash latency and CPU cost per request by reusing warm sockets.",
        "Decomposing the 4 delay components pinpoints whether fixes belong in CDNs, compression, queues, or DB queries.",
      ],
      cons: [
        "Long-lived HTTP/2 connections can stick to a single backend replica behind L4 load balancers unless periodic rotation or L7 balancing is used.",
        "Idle socket pools consume file descriptors and memory across large worker fleets.",
      ],
      useWhen:
        "Running any production web API, browser asset pipeline, or internal RPC layer making repeated calls to the same origins.",
      avoidWhen:
        "Relying solely on L4 load balancing with infinite-lifetime HTTP/2 connections during autoscaling—new instances won't receive traffic until connections rebalance.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Models an 1800 km fiber path (~200 km/ms), 50 Mbps link bandwidth, 64 KB response payload, 6 ms queue delay, and 18 ms server processing.",
        "Keep-Alive reuse assumes an already warmed TLS 1.3 + TCP socket in the pool.",
      ],
      limitations: [
        "Does not simulate TCP Slow Start (`initcwnd=10`) limiting how many KB a brand-new socket can burst in the first RTT.",
        "Does not model HPACK dynamic table warmup or L7 proxy connection-draining races.",
      ],
      disclaimer:
        "Delay decomposition highlights fundamental physics and queueing math; real HTTP/2 profiles also reflect Slow Start, TLS record framing, and browser prioritization.",
    },
    glossaryTermIds: ["rtt", "tcp-handshake", "connection-pool"],
    references: [
      {
        id: "ref-rfc9110-http",
        title: "RFC 9110: HTTP Semantics",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9110",
        kind: "rfc",
        note: "Core HTTP message semantics, connection management, and persistent connection behavior.",
      },
      {
        id: "ref-rfc9113-http2",
        title: "RFC 9113: HTTP/2",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9113",
        kind: "rfc",
        note: "Specifies binary framing, stream multiplexing, and HPACK header compression.",
      },
    ],
  },

  // =========================================================================
  // 6. HTTPS and TLS
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-06-https-and-tls",
    slug: "https-and-tls",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 6,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t1-05-http-request-lifecycle"],
    tags: ["tls", "https", "cryptography", "certificates", "forward-secrecy"],
    title: "HTTPS and TLS",
    subtitle: "X.509 authentication, ephemeral key exchange, TLS 1.2 vs. TLS 1.3 RTT savings, and session reuse",
    summary:
      "Compare TLS 1.2's 2-RTT cryptographic handshake against TLS 1.3's streamlined 1-RTT key share, examine how X.509 certificates prevent MITM attacks, and combine TLS 1.3 with Keep-Alive pooling for minimal setup latency.",
    learningObjectives: [
      "Explain the three security guarantees of HTTPS/TLS: confidentiality (symmetric AEAD encryption), integrity (HMAC/AEAD tag), and authenticity (X.509 certificate chain).",
      "Trace why TLS 1.2 requires 2 cryptographic RTTs on top of TCP (3 RTTs total) whereas TLS 1.3 completes in 1 cryptographic RTT (2 RTTs total).",
      "Describe how ephemeral Diffie-Hellman (ECDHE) achieves Perfect Forward Secrecy and how Keep-Alive / session resumption cuts cold TLS latency.",
    ],
    theorySections: [
      {
        id: "tls-security-pillars",
        heading: "Authentication + Asymmetric Key Exchange + Symmetric Bulk Crypto",
        summary:
          "TLS uses asymmetric certificates only to verify identity and agree on a shared secret, then encrypts traffic with fast symmetric keys.",
        body: "Public-key cryptography (RSA/ECDSA) is far too slow for bulk HTTP streams, so TLS uses a hybrid design. First, the server presents an **X.509 certificate** signed by a trusted Certificate Authority (CA), proving the server owns the domain (`api.systemverse.dev`), and signs handshake parameters with its private key. Second, client and server run **Ephemeral Elliptic-Curve Diffie-Hellman (ECDHE)** to derive fresh symmetric session keys (e.g., AES-GCM or ChaCha20-Poly1305) per connection—providing **Perfect Forward Secrecy (PFS)** so leaking the server's long-term private key later cannot decrypt past traffic.",
        keyPoints: [
          "Confidentiality + Integrity: AEAD ciphers (AES-GCM, ChaCha20-Poly1305) detect any tampered bit on the wire.",
          "Authenticity: Browsers validate the certificate chain up to a trusted OS/browser root CA store and match the hostname SAN.",
          "Perfect Forward Secrecy (PFS): Ephemeral ECDHE keypairs are discarded after the session ends.",
        ],
      },
      {
        id: "tls12-vs-tls13",
        heading: "Why TLS 1.3 Cuts Handshake Latency in Half",
        summary:
          "TLS 1.3 eliminates legacy ciphers and sends the client's ECDHE KeyShare directly inside ClientHello, shrinking setup from 2 RTT to 1 RTT.",
        body: "In **TLS 1.2**, the client sends `ClientHello` (supported cipher suites), the server replies `ServerHello + Certificate + ServerKeyExchange`, and only then does the client send `ClientKeyExchange + ChangeCipherSpec` and wait for the server's `Finished`—costing **2 full RTTs** after TCP completes (3 RTTs total before HTTP bytes flow). **TLS 1.3** (RFC 8446) removes insecure static RSA key transport and guesses the common elliptic curve (`X25519`) upfront, bundling `KeyShare` right inside `ClientHello`. The server immediately derives keys, encrypts `Certificate` + `Finished`, and the client starts sending encrypted HTTP data after just **1 TLS RTT** (2 RTTs total, or 0 TLS RTTs on pooled Keep-Alive reuse).",
        keyPoints: [
          "Cold TCP + TLS 1.2 = ~3 RTTs before first encrypted HTTP byte; Cold TCP + TLS 1.3 = ~2 RTTs.",
          "TLS 1.3 encrypts the server's Certificate and handshake extensions, protecting metadata from passive observers.",
          "TLS 1.3 also supports 0-RTT early data resumption, though it is vulnerable to replay attacks unless restricted to strictly idempotent requests.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "https-and-tls",
      stepLabels: [
        "TCP Handshake",
        "TLS Certificate & KeyShare",
        "Encrypted App Data",
      ],
      challengeTargetSummary: "Use TLS 1.3 + Pooled Keep-Alive to minimize setup RTT",
      challengeValidationKey: "tls13-keepalive",
    },
    guidedSteps: [
      {
        id: "tls-step-1",
        title: "Measure Cold TLS 1.2 Setup Latency",
        instruction:
          "Select TLS 1.2 (2-RTT) with Pooled Keep-Alive: OFF and step through the full TCP + TLS handshake.",
        recommendedAction: "Choose TLS 1.2 (2-RTT), keep Keep-Alive OFF, and step to Encrypted App Data.",
        observationPrompt:
          "Notice the cumulative RTTs: TCP setup (1 RTT) + TLS 1.2 negotiation (2 RTT) = 3 Handshake RTTs (~140 ms cumulative to the encrypted application step at 40 ms RTT).",
      },
      {
        id: "tls-step-2",
        title: "Upgrade to Cold TLS 1.3 (1-RTT)",
        instruction:
          "Switch to TLS 1.3 (1-RTT) with Pooled Keep-Alive still OFF and inspect the combined ClientHello + KeyShare step.",
        recommendedAction: "Select TLS 1.3 (1-RTT) and step through the sequence.",
        observationPrompt:
          "Sending `KeyShare` piggybacked with TCP ACK eliminates an entire round trip—dropping Handshake RTTs from 3 down to 2 (time to first app byte falls from 140 ms to 100 ms).",
      },
      {
        id: "tls-step-3",
        title: "Enable Pooled Keep-Alive with TLS 1.3",
        instruction:
          "Enable Pooled Keep-Alive: ON alongside TLS 1.3 and advance to the final step.",
        recommendedAction: "Toggle Pooled Keep-Alive ON under TLS 1.3 and step to the end.",
        observationPrompt:
          "With a warm pooled socket, handshake RTT drops to 0 RTT—encrypted HTTP data flows immediately.",
      },
    ],
    experiments: [
      {
        id: "tls-exp-12-vs-13",
        title: "TLS 1.2 vs. TLS 1.3 Cold Connection Comparison",
        hypothesis:
          "Switching a cold HTTPS connection from TLS 1.2 to TLS 1.3 will save 1 full RTT (40 ms at 40 ms RTT) before encrypted HTTP data begins.",
        controlsToAdjust: ["TLS 1.2 (2-RTT) -> TLS 1.3 (1-RTT)", "Pooled Keep-Alive: OFF"],
        expectedObservation:
          "Handshake RTTs drop from 3 to 2 and Time to 1st App Byte drops from 140 ms (TLS 1.2) to 100 ms (TLS 1.3).",
        takeaway:
          "Enabling TLS 1.3 on edge proxies is one of the highest-ROI latency wins for mobile and global users opening fresh sockets.",
      },
      {
        id: "tls-exp-keepalive",
        title: "Amortizing TLS Setup via Pooled Keep-Alive",
        hypothesis:
          "Enabling Pooled Keep-Alive on TLS 1.3 eliminates both TCP and TLS handshakes for subsequent requests.",
        controlsToAdjust: ["TLS 1.3 (1-RTT)", "Pooled Keep-Alive: OFF -> ON"],
        expectedObservation:
          "Handshake RTTs drop to 0 RTT and encrypted application data departs immediately without re-verifying certificates.",
        takeaway:
          "Combine TLS 1.3 (fast cold starts) with Keep-Alive connection pooling (zero warm handshake cost) for optimal HTTPS performance.",
      },
    ],
    challenge: {
      id: "tls-challenge-13-keepalive",
      title: "Achieve Minimal Setup RTT with TLS 1.3 + Keep-Alive",
      prompt:
        "Select TLS 1.3 (1-RTT), enable Pooled Keep-Alive Reuse, and step through the timeline to inspect zero-handshake encrypted delivery.",
      hints: [
        "Ensure 'TLS 1.3 (1-RTT)' is selected rather than 'TLS 1.2 (2-RTT)'.",
        "Toggle 'Pooled Keep-Alive' to ON, then step to the final encrypted data step.",
      ],
      successMessage:
        "Optimal HTTPS posture achieved! TLS 1.3 secures cold sockets in 1 RTT while pooled Keep-Alive reduces subsequent requests to 0 handshake RTT.",
    },
    nodeExplanations: [
      {
        nodeId: "tls-client",
        label: "HTTPS Client",
        role: "Sends `ClientHello` with SNI (`api.systemverse.dev`) and optimistic ECDHE `KeyShare`, then verifies the server's X.509 chain.",
        healthyBehavior:
          "Negotiates TLS 1.3 in 1 RTT, validates hostname + root CA chain, and reuses sessions via Keep-Alive.",
        failureMode:
          "Aborts connection immediately if certificate is expired, self-signed without trust, or fails SAN hostname matching.",
        tuningTip:
          "Always send SNI so multi-tenant load balancers serve the right certificate on shared IP addresses.",
      },
      {
        nodeId: "tls-terminator",
        label: "TLS Edge / Load Balancer",
        role: "Holds the X.509 certificate + private key, completes ECDHE key agreement, and decrypts traffic for upstream workers.",
        healthyBehavior:
          "Terminates TLS 1.3 efficiently using hardware AES-NI / session resumption tickets.",
        failureMode:
          "Expired certificates cause instantaneous 100% browser outages; missing intermediate CA certs break strict non-browser clients.",
        tuningTip:
          "Automate certificate renewal (ACME / Let's Encrypt) with alerts at 30 days before expiry, and ship the full intermediate chain.",
      },
    ],
    quiz: [
      {
        id: "tls-q1",
        conceptTag: "tls-13-rtt",
        question:
          "How does TLS 1.3 reduce the cryptographic handshake from 2 RTTs (TLS 1.2) down to 1 RTT?",
        options: [
          {
            id: "a",
            text: "It skips X.509 certificate verification entirely.",
            whyWrong: "TLS 1.3 still sends and verifies X.509 certificates and digital signatures during that single RTT.",
          },
          {
            id: "b",
            text: "The client optimistically includes its ephemeral `KeyShare` inside `ClientHello` instead of waiting for the server to pick parameters first.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "It merges TCP's `SYN` into the browser's HTML parser.",
            whyWrong: "TCP handshake happens at Layer 4 before TLS 1.3 over TCP begins.",
          },
          {
            id: "d",
            text: "It uses plaintext HTTP for `GET` requests and only encrypts `POST`.",
            whyWrong: "TLS encrypts all HTTP methods, headers, paths, and bodies identically.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Because TLS 1.3 narrows key exchange to a small set of modern ECDHE curves, the client includes its `KeyShare` right inside `ClientHello`, letting the server compute keys and finish in 1 RTT.",
      },
      {
        id: "tls-q2",
        conceptTag: "forward-secrecy",
        question:
          "What does Perfect Forward Secrecy (PFS) guarantee if an attacker records encrypted HTTPS traffic today and steals the server's private TLS key a year later?",
        options: [
          {
            id: "a",
            text: "The attacker still cannot decrypt the recorded past traffic because each session used ephemeral ECDHE keys that were never derived from the long-term private key alone.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The server automatically revokes its own DNS records.",
            whyWrong: "PFS is a cryptographic key-exchange property, not a DNS revocation mechanism.",
          },
          {
            id: "c",
            text: "The attacker can decrypt past traffic if they know the client's IP address.",
            whyWrong: "IP addresses are public routing metadata and play no role in breaking ephemeral ECDHE secrets.",
          },
          {
            id: "d",
            text: "The server's past X.509 certificates retroactively become trusted.",
            whyWrong: "Stolen private keys must be revoked to stop future impersonation; PFS protects *past* confidentiality.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "With ECDHE, the server's private key only *signs* the handshake to prevent MITM tampering; the actual session symmetric key comes from ephemeral Diffie-Hellman secrets wiped after the session.",
      },
      {
        id: "tls-q3",
        conceptTag: "x509-certificates",
        question:
          "During a TLS handshake, what prevents an active on-path attacker from intercepting `ClientHello`, sending their own ECDHE `KeyShare`, and impersonating `api.bank.com`?",
        options: [
          {
            id: "a",
            text: "The TCP sequence number `seq=1000`",
            whyWrong: "An active on-path MITM can observe and forge TCP sequence numbers.",
          },
          {
            id: "b",
            text: "The attacker lacks an X.509 certificate for `api.bank.com` signed by a root CA trusted by the client.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "HTTP Keep-Alive headers prevent on-path routing.",
            whyWrong: "Keep-Alive is connection reuse framing, not cryptographic authentication.",
          },
          {
            id: "d",
            text: "UDP port 443 blocks MITM relays.",
            whyWrong: "Any network intermediary can intercept unauthenticated packets regardless of port.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Diffie-Hellman alone protects against passive eavesdropping, not active MITM. Signing the handshake with a CA-trusted X.509 certificate binds the ephemeral key exchange to `api.bank.com`'s verified identity.",
      },
      {
        id: "tls-q4",
        conceptTag: "tls-0rtt-risk",
        question:
          "Why must servers NEVER allow non-idempotent mutations (like `POST /payments`) inside TLS 1.3 0-RTT early data?",
        options: [
          {
            id: "a",
            text: "TLS 1.3 0-RTT early data is unencrypted plaintext.",
            whyWrong: "0-RTT data *is* encrypted under a resumption PSK, not plaintext.",
          },
          {
            id: "b",
            text: "0-RTT early data lacks single-use server freshness and can be replayed by an on-path attacker across connections.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "0-RTT only works over IPv4 loopback.",
            whyWrong: "0-RTT works over standard internet connections with prior session tickets.",
          },
          {
            id: "d",
            text: "0-RTT corrupts UTF-8 characters.",
            whyWrong: "TLS treats payloads as opaque bytes and does not alter UTF-8 encoding.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Because the client sends 0-RTT application bytes before receiving a fresh server nonce (`ServerHello`), an attacker can capture and replay that 0-RTT packet—making it unsafe for non-idempotent requests.",
      },
      {
        id: "tls-q5",
        conceptTag: "tls-termination",
        question:
          "In a production web architecture, why is TLS commonly terminated at the edge Load Balancer / Reverse Proxy instead of inside every backend worker process?",
        options: [
          {
            id: "a",
            text: "It centralizes certificate rotation, hardware crypto offload, and L7 routing/WAF inspection in one boundary.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because backend languages like Go, Java, and Node.js cannot speak TLS.",
            whyWrong: "All major backend runtimes have mature TLS stacks; centralization is an operational and architectural choice.",
          },
          {
            id: "c",
            text: "Because terminating TLS at the load balancer eliminates the need for internal network security.",
            whyWrong: "Zero-trust environments often re-encrypt east-west internal hops (mTLS) rather than trusting the internal network blindly.",
          },
          {
            id: "d",
            text: "Because HTTP/2 only works in plaintext inside data centers.",
            whyWrong: "HTTP/2 works over both TLS (`h2`) and cleartext (`h2c`).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Edge TLS termination simplifies certificate lifecycle management (ACME/secret rotation), enables L7 WAF/routing inspection, and keeps backend worker scaling clean—while optional mTLS secures internal hops.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Browser HTTPS with TLS 1.3 + Let's Encrypt ACME Automation",
        scenario:
          "Modern websites serve 100% of traffic over HTTPS with automated 90-day X.509 certificate renewals and TLS 1.3 1-RTT handshakes.",
        whyItFits:
          "Eliminates plaintext credential/session theft and reduces mobile page-load startup by 1 full RTT compared to TLS 1.2.",
      },
      {
        system: "Service-to-Service Mutual TLS (mTLS in Envoy / Istio)",
        scenario:
          "Both client and server microservices present short-lived SPIFFE X.509 certificates over pooled HTTP/2 connections.",
        whyItFits:
          "Authenticates caller identity cryptographically across zero-trust cluster networks while Keep-Alive amortizes handshake cost.",
      },
    ],
    tradeOffs: {
      pros: [
        "Protects confidentiality, integrity, and endpoint authenticity across untrusted public and shared networks.",
        "TLS 1.3 cuts cold handshake RTTs in half and enforces Forward Secrecy by default.",
      ],
      cons: [
        "Adds 1–2 extra RTTs on cold TCP connections unless combined with Keep-Alive pooling or QUIC.",
        "Certificate misconfiguration or missed renewals cause immediate hard client failures.",
      ],
      useWhen:
        "Always—for every public web endpoint, API, and sensitive internal service-to-service hop.",
      avoidWhen:
        "Never disable TLS on public traffic; only omit internal TLS inside strictly isolated single-host IPC/loopback if mTLS overhead is measured and unneeded.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 40 ms base RTT comparing cold TLS 1.2 (3 RTT total), cold TLS 1.3 (2 RTT total), and warm pooled Keep-Alive (0 handshake RTT).",
        "Assumes valid trusted X.509 certificates without OCSP stapling misses or intermediate AIA fetches.",
      ],
      limitations: [
        "Does not depict TLS 1.3 0-RTT PSK resumption, mTLS client certificates, or cipher-suite CPU cost differences.",
        "Assumes TLS over TCP rather than QUIC integrated TLS 1.3.",
      ],
      disclaimer:
        "Handshake RTT counts reflect standard RFC 5246 (TLS 1.2) and RFC 8446 (TLS 1.3) flows; real-world latency also depends on OCSP checks and session ticket caches.",
    },
    glossaryTermIds: ["tls-handshake", "tcp-handshake", "rtt"],
    references: [
      {
        id: "ref-rfc8446-tls13",
        title: "RFC 8446: The Transport Layer Security (TLS) Protocol Version 1.3",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc8446",
        kind: "rfc",
        note: "Authoritative TLS 1.3 specification defining 1-RTT KeyShare handshakes, AEAD ciphers, and 0-RTT replay warnings.",
      },
      {
        id: "ref-mdn-tls",
        title: "Transport Layer Security (TLS) — MDN Web Docs",
        source: "MDN Web Docs",
        url: "https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security",
        kind: "documentation",
        note: "Practical guide to X.509 certificate chains, cipher suites, and Forward Secrecy.",
      },
    ],
  },

  // =========================================================================
  // 7. REST APIs
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-07-rest-apis",
    slug: "rest-apis",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 7,
    order: 7,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 18,
    prerequisites: ["t1-05-http-request-lifecycle"],
    tags: ["rest", "http-methods", "idempotency", "retries", "api-design"],
    title: "REST APIs",
    subtitle: "Resource modeling, HTTP method safety & idempotency, and defending POST retries against duplicate mutations",
    summary:
      "Explore why network timeouts leave clients blind to whether a server committed a mutation, compare `PUT` vs. `POST` retry semantics, and protect payment/order creation using an explicit `Idempotency-Key` header.",
    learningObjectives: [
      "Classify HTTP methods (`GET`, `HEAD`, `PUT`, `DELETE`, `POST`, `PATCH`) by safety and idempotency guarantees under RFC 9110.",
      "Explain why a dropped `201 Created` response creates an ambiguity trap where retrying a plain `POST` executes duplicate side effects.",
      "Implement server-side `Idempotency-Key` deduplication (keyed cache + atomic DB ledger check) to make `POST` retries safe.",
    ],
    theorySections: [
      {
        id: "rest-resource-semantics",
        heading: "Resources, Uniform Methods, and Safety vs. Idempotency",
        summary:
          "REST models state as addressable resources manipulated through standardized HTTP methods with well-defined retry contracts.",
        body: "RESTful APIs identify domain entities via URIs (such as `/orders/ord-42` or `/payments`) and express actions using standard HTTP verbs and status codes. Two mathematical properties govern how proxies and clients may retry failures: **Safe** methods (`GET`, `HEAD`, `OPTIONS`) promise zero state mutation; **Idempotent** methods (`GET`, `PUT`, `DELETE`) guarantee that executing the request 1 time or 10 times leaves the server in the identical final state. `POST` is neither safe nor idempotent by default—each `POST /payments` creates a new resource or charge.",
        keyPoints: [
          "`PUT /orders/ord-42` replaces the full state at a known URI, so retrying after a timeout leaves 1 consistent order.",
          "`POST /payments` appends a new resource; retrying blindly on timeout causes double-charges or duplicate rows.",
          "Meaningful status codes (`200`, `201`, `400`, `404`, `409`, `422`, `429`, `503`) tell clients whether retrying makes sense.",
        ],
      },
      {
        id: "rest-idempotency-keys",
        heading: "Solving the Response-Timeout Ambiguity with Idempotency Keys",
        summary:
          "When a server commits a write but the `201` response drops in transit, an `Idempotency-Key` lets the server replay the original outcome instead of re-executing.",
        body: "Distributed networks suffer from partial failure: a client sends `POST /payments`, the API Gateway commits 1 charge to the database, and then the `201 Created` response packet drops before reaching the client. The client only sees a timeout—it cannot distinguish 'server crashed before executing' from 'server succeeded and response was lost.' By having the client generate a unique UUID in the `Idempotency-Key` header before the first attempt and repeat that exact key on retries, the server stores `(idempotency_key, request_hash, response)` atomically alongside the DB mutation and replays the cached `201` on retries—keeping DB mutations at 1.",
        keyPoints: [
          "Generate one `Idempotency-Key` per logical user action, NOT a fresh UUID inside the retry loop.",
          "Validate that the retried payload matches the original request hash (returning `422`/`409` if someone reuses a key with different parameters).",
          "Persist idempotency records atomically with the business mutation (same DB transaction or distributed lock) to avoid race windows.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "rest-apis",
      stepLabels: [
        "Initial Request Commit",
        "Response Timeout Drop",
        "Idempotent Retry Resolution",
      ],
      challengeTargetSummary: "Protect POST retry with Idempotency-Key header",
      challengeValidationKey: "rest-idempotency",
    },
    guidedSteps: [
      {
        id: "rest-step-1",
        title: "Trigger a Duplicate Charge on Unprotected POST",
        instruction:
          "Keep HTTP Method set to POST and Idempotency-Key Header set to OFF, then step through the response timeout and retry.",
        recommendedAction: "Step from #1 to #3 with POST and Idempotency-Key OFF.",
        observationPrompt:
          "Watch Step 2 drop the `201` response after the DB already committed 1 charge—then Step 3 retries blindly and causes `2 (BROKEN INVARIANT)` charges.",
      },
      {
        id: "rest-step-2",
        title: "Compare Natural Idempotency with PUT",
        instruction:
          "Switch HTTP Method to PUT (with Idempotency-Key OFF) and step through the same timeout retry.",
        recommendedAction: "Select PUT and step to #3.",
        observationPrompt:
          "Because `PUT /orders/ord-42` replaces a deterministic resource URI, retrying produces 1 final state without duplicate side effects.",
      },
      {
        id: "rest-step-3",
        title: "Protect POST Retries Using Idempotency-Key",
        instruction:
          "Switch back to POST, enable Idempotency-Key Header: ON, and step through the retry resolution.",
        recommendedAction: "Select POST, toggle Idempotency-Key Header ON, and advance to Step #3.",
        observationPrompt:
          "The API Gateway recognizes `Idempotency-Key: k-91`, skips re-executing the charge, and replays the stored `201`—preserving `Final DB Charges: 1 (Safe)`.",
      },
    ],
    experiments: [
      {
        id: "rest-exp-post-dup",
        title: "The Unprotected POST Retry Hazard",
        hypothesis:
          "Retrying a `POST /payments` request after a response timeout without an `Idempotency-Key` will commit two charges in the database.",
        controlsToAdjust: ["Method: POST", "Idempotency-Key Header: OFF"],
        expectedObservation:
          "Step 3 ends in `DUPLICATE MUTATION` with `DB Final Mutations: 2 (Duplicate)`.",
        takeaway:
          "Clients must never blindly retry plain `POST` requests without server-side idempotency protection.",
      },
      {
        id: "rest-exp-idempotency-key",
        title: "Deduplicating POST Retries with Idempotency-Key",
        hypothesis:
          "Attaching a consistent `Idempotency-Key` to `POST /payments` allows safe retry after response loss with exactly 1 database mutation.",
        controlsToAdjust: ["Method: POST", "Idempotency-Key Header: ON"],
        expectedObservation:
          "Step 3 completes as `SAFE RETRY`, replaying the stored response and keeping `Final DB Charges: 1 (Safe)`.",
        takeaway:
          "Combining `Idempotency-Key` headers with bounded exponential-backoff retries gives payment and order APIs at-most-once mutation semantics over unreliable networks.",
      },
    ],
    challenge: {
      id: "rest-challenge-idempotency",
      title: "Make POST Retries Safe with Idempotency-Key",
      prompt:
        "Keep the HTTP method on `POST`, enable the `Idempotency-Key` header, and step through the dropped-response retry to verify only 1 mutation persists.",
      hints: [
        "Ensure 'POST' is selected (not PUT).",
        "Click 'Idempotency-Key Header' until it reads ON, then step to Step #3.",
      ],
      successMessage:
        "Exactly-once charge preserved! Your `Idempotency-Key` turned an ambiguous network timeout into a safe, deduplicated retry.",
    },
    nodeExplanations: [
      {
        nodeId: "rest-client",
        label: "REST API Client",
        role: "Generates one UUID `Idempotency-Key` per user checkout/action and reuses that same key across timeout retries.",
        healthyBehavior:
          "Retries `429`/`503`/timeouts with exponential backoff + jitter using the preserved `Idempotency-Key`.",
        failureMode:
          "Generating a new key on each retry—or retrying `400 Bad Request` validation errors—defeats deduplication and wastes capacity.",
        tuningTip:
          "Only retry transient network/timeout/`429`/`503` failures; never auto-retry `400`/`401`/`403`/`422`.",
      },
      {
        nodeId: "api-gateway",
        label: "API Gateway & Idempotency Store",
        role: "Checks `(tenant_id, idempotency_key)` before executing business logic and caches the final HTTP status + body.",
        healthyBehavior:
          "Commits the idempotency record and business ledger entry atomically, returning `409 Conflict` if a duplicate is still in flight.",
        failureMode:
          "Storing the idempotency key only in local process memory breaks deduplication when retries land on a different backend replica.",
        tuningTip:
          "Back the idempotency table with PostgreSQL unique constraints or Redis `SET NX` + DB unique fallback with a 24h TTL.",
      },
    ],
    quiz: [
      {
        id: "rest-q1",
        conceptTag: "http-idempotency",
        question:
          "According to RFC 9110 HTTP semantics, which combination of methods are all defined as idempotent?",
        options: [
          {
            id: "a",
            text: "`GET`, `POST`, `PUT`",
            whyWrong: "`POST` is explicitly NOT idempotent because repeated submissions can create multiple resources or charges.",
          },
          {
            id: "b",
            text: "`GET`, `PUT`, `DELETE`",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "`POST`, `PATCH`, `CONNECT`",
            whyWrong: "Neither `POST` nor `PATCH` is guaranteed idempotent in general HTTP semantics.",
          },
          {
            id: "d",
            text: "Only `GET`",
            whyWrong: "`PUT` and `DELETE` are also defined to be idempotent.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "`GET` (safe & idempotent), `PUT` (replaces target state), and `DELETE` (deletes target resource) leave server state identical across 1 or N identical executions.",
      },
      {
        id: "rest-q2",
        conceptTag: "idempotency-key-design",
        question:
          "A mobile checkout app retries a timed-out `POST /payments` call 3 times. Where must the `Idempotency-Key` UUID be generated?",
        options: [
          {
            id: "a",
            text: "Inside the HTTP retry wrapper right before each attempt is sent",
            whyWrong: "Generating a fresh key per retry means every attempt looks like a brand-new payment, causing triple charges.",
          },
          {
            id: "b",
            text: "Once per logical checkout action (e.g., when the user taps 'Pay'), and reused unchanged across all retries of that action",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "On the server inside the `201 Created` response header",
            whyWrong: "If the `201` response is dropped on the wire, the client never receives the key to attach to its retry.",
          },
          {
            id: "d",
            text: "Inside the DNS TXT record of the API domain",
            whyWrong: "DNS records are global domain metadata and cannot generate per-transaction client keys.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "The client must mint the `Idempotency-Key` once for the logical intent and attach that exact key to the initial call and every subsequent retry.",
      },
      {
        id: "rest-q3",
        conceptTag: "concurrent-retries",
        question:
          "Two identical `POST /payments` requests carrying the same `Idempotency-Key` arrive simultaneously—while the first request is still processing a slow bank call. What should the server return to the second request?",
        options: [
          {
            id: "a",
            text: "`409 Conflict` (or `425 Too Early`) indicating an operation with that key is currently in flight",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Execute the bank call a second time and take whichever finishes first",
            whyWrong: "Executing both concurrently causes double-charges at the downstream payment processor.",
          },
          {
            id: "c",
            text: "`200 OK` with an empty JSON body even though the payment hasn't settled",
            whyWrong: "Falsely returning `200 OK` before completion can trick the client into shipping goods for a payment that later declines.",
          },
          {
            id: "d",
            text: "Shut down the API Gateway process immediately",
            whyWrong: "Crashing the gateway takes down all unrelated users.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Tracking an `in_progress` lock state per `Idempotency-Key` lets the server reject concurrent duplicates cleanly with `409 Conflict` until the first request stores its final result.",
      },
      {
        id: "rest-q4",
        conceptTag: "status-codes",
        question:
          "Which HTTP status code from a REST API indicates the client's request payload failed domain validation and should NOT be blindly retried with the same body?",
        options: [
          {
            id: "a",
            text: "`422 Unprocessable Content` (or `400 Bad Request`)",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`503 Service Unavailable`",
            whyWrong: "`503` signals temporary overload/unavailability and *is* typically eligible for backoff retry.",
          },
          {
            id: "c",
            text: "`504 Gateway Timeout`",
            whyWrong: "`504` signals an upstream timeout and is retryable when idempotency protection is present.",
          },
          {
            id: "d",
            text: "`429 Too Many Requests`",
            whyWrong: "`429` tells the client to slow down and retry after `Retry-After`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Deterministic client validation errors (`400`, `422`) will fail identically forever unless the client fixes the input; retrying them blindly only creates a self-inflicted retry storm.",
      },
      {
        id: "rest-q5",
        conceptTag: "key-reuse-safety",
        question:
          "What if a buggy client sends `POST /payments` with `amount: 100` using `Idempotency-Key: k-91`, and then accidentally reuses `k-91` for a different payload `amount: 500`?",
        options: [
          {
            id: "a",
            text: "The server should hash the original request parameters alongside `k-91` and reject the mismatched reuse with `422` or `400`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The server should silently charge $500 and overwrite the $100 receipt.",
            whyWrong: "Silently mutating or returning a $100 receipt for a $500 request corrupts financial accounting.",
          },
          {
            id: "c",
            text: "HTTP automatically merges both amounts into $600.",
            whyWrong: "HTTP has no built-in semantic payload merging.",
          },
          {
            id: "d",
            text: "TCP rejects the packet because payload size changed.",
            whyWrong: "Each HTTP request is independent at the TCP level and TCP never inspects JSON fields.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Production idempotency middleware stores a cryptographic digest of the request method, path, and body with the key, rejecting accidental parameter mismatches rather than silently returning stale receipts.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stripe Payments API (`Idempotency-Key` Standard)",
        scenario:
          "Merchants attach `Idempotency-Key: <uuid>` on `POST /v1/charges` and `/v1/payment_intents` calls across mobile and web backends.",
        whyItFits:
          "Eliminates double billing during flaky mobile networks, proxy timeouts, and webhook/worker retries while keeping exact response replay.",
      },
      {
        system: "GitHub / Cloud Control-Plane REST APIs",
        scenario:
          "Resource creation and configuration updates use `PUT` for deterministic resource replacement and explicit idempotency tokens for `POST` workflows.",
        whyItFits:
          "Clean HTTP verb semantics allow standard client SDKs and reverse proxies to reason unambiguously about safe retries.",
      },
    ],
    tradeOffs: {
      pros: [
        "Leverages universal HTTP caching, status codes, proxies, and tooling without custom wire protocols.",
        "Explicit `Idempotency-Key` support delivers safe at-most-once side effects over unreliable networks.",
      ],
      cons: [
        "Requires server-side storage, expiration cleanup (e.g., 24h TTL), and atomic transaction coupling for idempotency keys.",
        "Text/JSON REST payloads can incur higher serialization overhead than binary gRPC for dense internal microservice meshes.",
      ],
      useWhen:
        "Designing public APIs, partner integrations, webhooks, or CRUD/transactional backends where clarity, debuggability, and safe retries matter.",
      avoidWhen:
        "Streaming bidirectional high-frequency binary frames or requiring ultra-compact internal RPC schemas—consider WebSockets, SSE, or gRPC.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Simulates a network drop strictly on the `201/200` response leg after the API Gateway has already committed the mutation to the database.",
        "Assumes idempotency keys are stored in a shared durable store visible across all API gateway instances.",
      ],
      limitations: [
        "Does not depict concurrent in-flight lock races (`409 Conflict`) or request-hash mismatch rejection.",
        "Models only `POST` vs. `PUT`; does not include `PATCH`, ETags (`If-Match` optimistic concurrency), or `429 Retry-After` backoff.",
      ],
      disclaimer:
        "Real idempotency implementations must handle crashes midway between external third-party calls and local database commits using outbox/saga patterns.",
    },
    glossaryTermIds: ["idempotency", "rtt"],
    references: [
      {
        id: "ref-rfc9110-methods",
        title: "RFC 9110: HTTP Semantics — Section 9.2 (Safe & Idempotent Methods)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9110#section-9.2",
        kind: "rfc",
        note: "Formal definition of HTTP method safety (`GET`, `HEAD`) and idempotency (`PUT`, `DELETE`).",
      },
      {
        id: "ref-ietf-idempotency-key",
        title: "The Idempotency-Key HTTP Header Field (IETF HTTPAPI Draft)",
        source: "IETF HTTPAPI Working Group",
        url: "https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-idempotency-key-header",
        kind: "spec",
        note: "Standardizes `Idempotency-Key` request/response replay, fingerprint mismatch errors, and concurrent in-flight handling.",
      },
    ],
  },

  // =========================================================================
  // 8. WebSocket vs SSE vs Polling
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t1-08-websocket-vs-sse-vs-polling",
    slug: "websocket-sse-polling",
    trackId: "track-01",
    trackSlug: "internet-and-networking",
    number: 8,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t1-05-http-request-lifecycle"],
    tags: ["websocket", "sse", "long-polling", "real-time", "streaming"],
    title: "WebSocket vs SSE vs Polling",
    subtitle: "Comparing short polling, long polling, Server-Sent Events (SSE), and full-duplex WebSockets",
    summary:
      "Contrast four real-time delivery architectures—Short Polling, Long Polling, Server-Sent Events (SSE), and WebSockets—across directionality, HTTP header overhead, reconnect recovery, and proxy compatibility.",
    learningObjectives: [
      "Compare message latency, wasted request overhead, and connection churn across Short Polling, Long Polling, SSE, and WebSockets.",
      "Explain why Server-Sent Events (`text/event-stream`) excel for unidirectional server-to-client feeds (like LLM token streaming) with built-in `Last-Event-ID` resume.",
      "Identify when full-duplex WebSockets (`101 Switching Protocols`) are truly required versus when SSE + standard HTTP `POST` is simpler and more resilient.",
    ],
    theorySections: [
      {
        id: "realtime-polling-spectrum",
        heading: "Short Polling vs. Long Polling: Why Pulling Wastes Resources",
        summary:
          "Timer-based short polling floods servers with empty responses; long polling cuts empty replies but still churns HTTP requests per event.",
        body: "Standard HTTP is client-initiated request–response. In **Short Polling**, the client asks `GET /messages` every 1–5 seconds: most responses return empty (`90%+` wasted calls), while real-time delivery lags by half the polling interval on average. **Long Polling** improves freshness by having the server hold the HTTP request open until an event arrives (or a 30s timeout hits). Once the server sends `200 OK`, however, the client must immediately open a new HTTP request—creating request-teardown churn and header overhead on high-frequency streams.",
        keyPoints: [
          "Short Polling trades high bandwidth/CPU waste for trivial stateless backend implementation.",
          "Long Polling delivers low latency on sparse events, but bursts of messages cause reconnect storms.",
          "Both polling styles repeat full HTTP headers and cookies on every cycle.",
        ],
      },
      {
        id: "realtime-sse-vs-ws",
        heading: "SSE (Server-Sent Events) vs. Full-Duplex WebSockets",
        summary:
          "SSE streams UTF-8 events cleanly over standard HTTP; WebSockets upgrade TCP into a bidirectional binary/text frame pipe.",
        body: "**Server-Sent Events (SSE)** keeps one standard HTTP response open with `Content-Type: text/event-stream`. The server pushes UTF-8 `data:` frames with zero client re-poll, and browsers natively reconnect and send `Last-Event-ID` to resume missed events—plus SSE works seamlessly over HTTP/2 multiplexing. **WebSockets** (`RFC 6455`) issue an HTTP `Upgrade: websocket` (`101 Switching Protocols`) to convert the TCP socket into a persistent **full-duplex** channel with compact 2–6 byte frame headers. Use WebSockets when the client and server must both stream high-frequency or binary messages simultaneously (collaborative whiteboards, multiplayer games, trading books); use SSE when data streams primarily server -> client (AI chat tokens, live dashboards, notifications) and occasional client inputs can use ordinary `POST` calls.",
        keyPoints: [
          "SSE is unidirectional (server -> client), UTF-8 text only, natively auto-reconnects via `EventSource`, and rides cleanly over HTTP/2.",
          "WebSockets are full-duplex and binary-capable, but require manual heartbeat pings, reconnect/resume logic, and stateful L7 proxy `Upgrade` support.",
          "Both SSE and WebSockets hold long-lived open sockets, shifting capacity planning from RPS to concurrent open file descriptors and memory.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "protocol_timeline",
      scenarioKey: "websocket-sse-polling",
      stepLabels: [
        "Stream Connection Setup",
        "Real-Time Push Delivery",
        "Overhead Comparison",
      ],
      challengeTargetSummary: "Switch to SSE streaming and trace event push delivery",
      challengeValidationKey: "sse-stream",
    },
    guidedSteps: [
      {
        id: "rt-step-1",
        title: "Compare Short Poll vs. Long Poll Overhead",
        instruction:
          "Select Short Poll, inspect the empty poll & stale latency gap, then switch to Long Poll to observe hold-and-reconnect churn.",
        recommendedAction: "Step through Short Poll and Long Poll in the Transport Controls.",
        observationPrompt:
          "Notice Short Poll incurs up to 1000 ms stale gap and >90% wasted calls, while Long Poll still triggers 1 full HTTP request cycle per delivered message.",
      },
      {
        id: "rt-step-2",
        title: "Inspect Full-Duplex WebSocket Upgrade",
        instruction:
          "Select WebSocket and step from the `101 Switching Protocols` upgrade to simultaneous bidirectional frames.",
        recommendedAction: "Click WebSocket and inspect Steps #1 and #2.",
        observationPrompt:
          "After a single HTTP upgrade, both Client and Server transmit binary or JSON frames simultaneously with just 2–6 byte headers.",
      },
      {
        id: "rt-step-3",
        title: "Switch to SSE and Trace Push Streaming",
        instruction:
          "Select SSE (`text/event-stream`) and step to the pushed event frame.",
        recommendedAction: "Click SSE and advance to Step #2 (`PUSH EVENT`).",
        observationPrompt:
          "See how SSE pushes events immediately over standard HTTP/2 without `101 Upgrade` or client re-polling, and supports `Last-Event-ID` resume.",
      },
    ],
    experiments: [
      {
        id: "rt-exp-polling-waste",
        title: "Latency & Waste Comparison: Polling vs. Push",
        hypothesis:
          "Switching from Short Poll to SSE will cut delivery latency from ~1000 ms polling gaps to single-hop ~10 ms server push while eliminating empty HTTP polls.",
        controlsToAdjust: ["Transport Mode: Short Poll -> SSE"],
        expectedObservation:
          "Short Poll displays `90%+ WastedCalls` and `1000 ms` stale gap; SSE shows `Zero Client Re-Poll` and `10ms one-way` push latency.",
        takeaway:
          "Never use aggressive 1s short polling when real-time freshness matters—it burns server CPU and mobile battery mostly returning empty responses.",
      },
      {
        id: "rt-exp-sse-vs-ws",
        title: "Unidirectional SSE vs. Bidirectional WebSocket",
        hypothesis:
          "SSE provides push streaming over standard HTTP without protocol upgrades, whereas WebSockets require `101 Switching Protocols` to unlock full-duplex client+server streaming.",
        controlsToAdjust: ["Transport Mode: SSE vs WebSocket"],
        expectedObservation:
          "SSE stays within `HTTP/2 STREAM` (`Server -> Client Only`), while WebSocket transitions to `101 Switching Protocols` (`Full-Duplex Bidirectional`).",
        takeaway:
          "Choose SSE when client inputs are infrequent `POST`s (e.g., AI chat prompts) and choose WebSockets when both sides stream high-rate binary/text traffic.",
      },
    ],
    challenge: {
      id: "rt-challenge-sse",
      title: "Trace Server-Sent Events (SSE) Push Delivery",
      prompt:
        "Switch the real-time explorer to SSE (`text/event-stream`) and step through to the pushed server event frame.",
      hints: [
        "Click the 'SSE' button in the Controls bar.",
        "Advance to Step #2 (`data: {token: 'hello'}`) to inspect the pushed event.",
      ],
      successMessage:
        "SSE stream traced! You observed low-overhead server-to-client push over standard HTTP without WebSocket upgrade complexity.",
    },
    nodeExplanations: [
      {
        nodeId: "rt-client",
        label: "Browser / Mobile Client",
        role: "Opens `EventSource('/stream')` (SSE) or `new WebSocket('wss://...')` and reconciles pushed events in UI state.",
        healthyBehavior:
          "Maintains one persistent stream per session and resumes cleanly using `Last-Event-ID` (SSE) or sequence cursors (WS).",
        failureMode:
          "Without jittered reconnect backoff, a brief server blip causes thousands of clients to reconnect simultaneously (thundering herd).",
        tuningTip:
          "Note that browsers limit HTTP/1.1 SSE connections to ~6 per domain—always serve SSE over HTTP/2 so streams multiplex.",
      },
      {
        nodeId: "rt-edge-server",
        label: "Streaming Edge / Gateway",
        role: "Holds open concurrent sockets, disables proxy response buffering (`X-Accel-Buffering: no`), and fans out pub/sub events.",
        healthyBehavior:
          "Flushes each `data:` event or WS frame immediately with sub-15 ms fan-out latency.",
        failureMode:
          "Default NGINX/proxy buffering or short 60s idle read timeouts silently stall or sever idle SSE/WS streams.",
        tuningTip:
          "Emit periodic `: heartbeat` comments (SSE) or WebSocket `PING`/`PONG` frames every 15–30s so NAT gateways and proxies don't drop idle sockets.",
      },
    ],
    quiz: [
      {
        id: "rt-q1",
        conceptTag: "sse-vs-websocket",
        question:
          "You are building an AI chat assistant where the user submits one prompt and the server streams 500 response tokens back over 6 seconds. Why is SSE often preferred over WebSockets here?",
        options: [
          {
            id: "a",
            text: "The communication pattern is naturally asymmetric (one client `POST` -> server token stream), and SSE works over standard HTTP/2 with built-in browser `Last-Event-ID` reconnect.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "WebSockets cannot transmit JSON or UTF-8 text strings.",
            whyWrong: "WebSockets support both UTF-8 text and raw binary frames.",
          },
          {
            id: "c",
            text: "SSE guarantees zero memory usage on the server for open connections.",
            whyWrong: "Every open SSE stream still holds an active HTTP request/response state and file descriptor on the server.",
          },
          {
            id: "d",
            text: "SSE runs over UDP without TLS.",
            whyWrong: "SSE runs over standard HTTP/HTTPS (TCP or QUIC).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "LLM token streaming is unidirectional during generation. SSE avoids `101 Upgrade` proxy headaches, multiplexes cleanly over HTTP/2, and includes native reconnect semantics.",
      },
      {
        id: "rt-q2",
        conceptTag: "websocket-usecase",
        question:
          "Which application genuinely justifies full-duplex WebSockets over SSE?",
        options: [
          {
            id: "a",
            text: "A live collaborative design canvas (like Figma) streaming 30 Hz binary cursor & vector diffs bidirectionally between client and server.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "A nightly email digest notification badge refreshed every 10 minutes.",
            whyWrong: "Infrequent updates don't need persistent full-duplex sockets; simple polling or push notifications suffice.",
          },
          {
            id: "c",
            text: "Serving static CSS and PNG brand logos.",
            whyWrong: "Static assets belong on CDN-cached HTTP `GET`, not WebSockets.",
          },
          {
            id: "d",
            text: "A one-time password reset form submission.",
            whyWrong: "Single request/response forms fit standard `POST` REST endpoints.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Collaborative editors, real-time trading terminals, and bidirectional multiplayer apps need simultaneous low-overhead binary frames in both directions—WebSocket's exact strength.",
      },
      {
        id: "rt-q3",
        conceptTag: "sse-pitfalls",
        question:
          "What classic bug occurs when an unbuffered SSE stream is accidentally served behind HTTP/1.1 instead of HTTP/2 in a multi-tab browser session?",
        options: [
          {
            id: "a",
            text: "Browsers enforce a ~6-connection-per-origin limit on HTTP/1.1, so opening 6 tabs with SSE streams starves all normal API `fetch` calls to that domain.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP/1.1 converts all SSE events into binary Protobuf.",
            whyWrong: "HTTP/1.1 sends SSE as UTF-8 text identically; the problem is per-origin connection exhaustion.",
          },
          {
            id: "c",
            text: "HTTP/1.1 deletes `Last-Event-ID` from memory.",
            whyWrong: "`EventSource` reconnect headers work on both HTTP/1.1 and HTTP/2.",
          },
          {
            id: "d",
            text: "The server's TLS certificate expires after 6 events.",
            whyWrong: "Certificate validity is time-based, unrelated to HTTP/1.1 socket counts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Under HTTP/1.1, browsers cap concurrent sockets per origin (~6). Each open SSE stream consumes 1 entire socket, whereas HTTP/2 multiplexes ~100+ streams onto 1 TCP connection.",
      },
      {
        id: "rt-q4",
        conceptTag: "long-polling-limits",
        question:
          "Why does Long Polling degrade compared to SSE or WebSockets when a chat room receives 20 messages per second?",
        options: [
          {
            id: "a",
            text: "Every single delivered message closes the HTTP request and forces the client to send a brand-new `GET` with full HTTP headers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Long polling cannot transmit JSON arrays.",
            whyWrong: "Long polling uses ordinary HTTP responses and can return any JSON payload.",
          },
          {
            id: "c",
            text: "Long polling forces a full DNS iterative walk before every message.",
            whyWrong: "DNS results remain cached across polls; the overhead is HTTP request framing and proxy scheduling.",
          },
          {
            id: "d",
            text: "Long polling only works on Internet Explorer.",
            whyWrong: "Long polling works in every HTTP client; it simply churns requests under high event rates.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Long polling works well for rare events (e.g., 1 event per 20s), but under rapid message bursts each reply tears down the logical HTTP call and repeats headers/auth on re-poll.",
      },
      {
        id: "rt-q5",
        conceptTag: "proxy-buffering-keepalive",
        question:
          "In production, why do engineers send periodic `: keepalive\n\n` comments on SSE streams or `PING`/`PONG` frames on WebSockets?",
        options: [
          {
            id: "a",
            text: "To prevent NAT routers, corporate firewalls, and reverse proxies from closing quiet connections after idle timeouts (e.g., 60s), and to detect half-open dead clients.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To bypass TLS encryption requirements on port 443.",
            whyWrong: "Heartbeats travel inside the encrypted TLS stream and never bypass encryption.",
          },
          {
            id: "c",
            text: "To increase DNS TTL caching duration.",
            whyWrong: "Application heartbeats do not affect DNS TTL values.",
          },
          {
            id: "d",
            text: "Because TCP drops every socket automatically after 5 seconds.",
            whyWrong: "TCP itself keeps quiet sockets open indefinitely unless an intermediary firewall or proxy enforces an idle timeout.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Load balancers (AWS ALB, NGINX, Cloudflare) and mobile carrier NATs reclaim idle connections after 60–120s of silence. Lightweight heartbeats keep connections alive and expose dead peers promptly.",
      },
    ],
    realWorldUseCases: [
      {
        system: "OpenAI / Anthropic Streaming Chat Responses (SSE)",
        scenario:
          "Web and API clients send a `POST` prompt and consume incremental token chunks over `text/event-stream`.",
        whyItFits:
          "Unidirectional server-to-client text streaming rides over standard HTTP/2, traverses corporate firewalls cleanly, and avoids WebSocket state overhead.",
      },
      {
        system: "Slack / Discord / Multiplayer Live Presence (WebSockets)",
        scenario:
          "Clients maintain a persistent `wss://` socket to send typing indicators, voice signaling, and presence updates while receiving instant channel fan-out.",
        whyItFits:
          "Low 2–6 byte binary/JSON framing overhead and simultaneous bidirectional messaging over a single stateful connection.",
      },
    ],
    tradeOffs: {
      pros: [
        "SSE: standard HTTP/2 compatible, automatic browser reconnect with `Last-Event-ID`, zero protocol upgrade complexity.",
        "WebSocket: true full-duplex bidirectional channel with binary frame support and minimal per-message header overhead.",
      ],
      cons: [
        "SSE: unidirectional (server -> client) and UTF-8 text only; requires HTTP/2 to avoid 6-tab browser socket starvation.",
        "WebSocket: stateful L4/L7 proxy handling (`101 Upgrade`), manual reconnect/replay logic, and trickier sticky load balancing.",
      ],
      useWhen:
        "Use SSE for live feeds, notifications, and AI token streams; use WebSockets for interactive bidirectional apps; use Long/Short Polling only for rare background checks or legacy proxies.",
      avoidWhen:
        "Avoid WebSockets when unidirectional SSE + occasional `POST` suffices, and avoid high-frequency Short Polling at scale.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Representative per-hop latencies (10–20 ms) and 1000 ms short-poll interval illustrate structural wire overhead differences.",
        "Assumes HTTP/2 multiplexing is enabled for SSE and TLS `wss://` proxy upgrade support exists for WebSockets.",
      ],
      limitations: [
        "Does not simulate connection fan-out backpressure (slow-consumer buffer drops) or Redis pub/sub horizontal gateway routing.",
        "Does not benchmark WebTransport (HTTP/3 bidirectional QUIC streams).",
      ],
      disclaimer:
        "Real-time gateway capacity depends heavily on OS open-file limits (`ulimit -n`), per-socket memory buffers, and proxy idle timeouts.",
    },
    glossaryTermIds: ["sse", "rtt", "hol-blocking"],
    references: [
      {
        id: "ref-whatwg-sse",
        title: "HTML Living Standard — Section 9.2: Server-Sent Events (`EventSource`)",
        source: "WHATWG",
        url: "https://html.spec.whatwg.org/multipage/server-sent-events.html",
        kind: "spec",
        note: "Authoritative specification for `text/event-stream` wire format, `Last-Event-ID` reconnection, and `EventSource` behavior.",
      },
      {
        id: "ref-rfc6455-ws",
        title: "RFC 6455: The WebSocket Protocol",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc6455",
        kind: "rfc",
        note: "Defines the HTTP `101 Switching Protocols` opening handshake, binary/text frame opcodes, masking, and `PING`/`PONG` control frames.",
      },
    ],
  },
];
