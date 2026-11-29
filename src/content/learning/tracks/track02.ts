import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_02_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 9. Vertical Scaling
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-09-vertical-scaling",
    slug: "vertical-scaling",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 9,
    order: 1,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t1-01-client-server-architecture"],
    tags: ["scaling", "vertical-scaling", "cpu", "queueing", "amdahls-law"],
    title: "Vertical Scaling",
    subtitle: "Scaling up CPU, memory, and storage on a single host—and hitting the hardware ceiling",
    summary:
      "Learn how vertical scaling (scaling up) relieves single-node saturation by upgrading vCPU concurrency and local I/O, why costs and Amdahl's Law bend upward nonlinearly, and why a single scaled-up host remains a single point of failure.",
    learningObjectives: [
      "Calculate how increasing single-host vCPU concurrency raises theoretical throughput according to Little's Law.",
      "Explain why vertical scaling eliminates distributed coordination overhead but hits diminishing returns (Amdahl's Law) and hardware cost cliffs.",
      "Identify why even a high-core monolith fails availability requirements when a single host crashes or requires maintenance reboots.",
    ],
    theorySections: [
      {
        id: "vs-mechanics",
        heading: "Scaling Up: More Muscle inside One Box",
        summary:
          "Vertical scaling increases capacity by upgrading CPU cores, RAM, or NVMe IOPS on an existing host without changing application topology.",
        body: "When an application outgrows its initial server—such as a 2-vCPU host saturating under 140 requests per second—the fastest operational response is vertical scaling: resizing the instance to 4, 8, or 16 vCPUs with more memory and faster local disk I/O. Because all threads still share one kernel, one memory address space, and localhost IPC, the application requires zero code changes for distributed session state, consensus, or cross-node routing. Under Little's Law (L = λ × W), expanding `Concurrency/Pool` from 2 slots to 8 slots at ~38–40 ms total service time lifts sustainable throughput roughly fourfold without adding a single network hop.",
        keyPoints: [
          "Zero distributed-systems tax: in-memory caches, local locks, and monolithic transactions keep working unchanged.",
          "Lower latency per request than multi-hop RPCs when data fits in local RAM and NVMe storage.",
          "Ideal first lever for relational databases or stateful legacy monoliths before re-architecting for sharding.",
        ],
      },
      {
        id: "vs-ceilings-and-spof",
        heading: "Hardware Cliffs, Amdahl's Law, and Single Points of Failure",
        summary:
          "Vertical scaling cannot escape physical hardware limits, lock contention, or single-host blast radius.",
        body: "Every hardware line has a hard ceiling: once you reach the largest cloud VM or bare-metal socket available, there is no larger box to buy—and top-tier instances often cost disproportionately more per core than commodity machines. Worse, Gene Amdahl's Law shows that any serial fraction of work (such as a global mutex, garbage-collection stop-the-world pause, or single-threaded disk flush) limits speedup regardless of core count: if 10% of request execution is strictly serialized, even infinite CPU cores cap speedup at 10x. Finally, scaling up never fixes availability: kernel panics, hardware failures, or OS security reboots on that single host still cause a 100% outage.",
        keyPoints: [
          "Amdahl's Law: Speedup(N) = 1 / (S + (1 - S) / N), where S is the non-parallelizable serial fraction.",
          "Instance upgrades typically require a stop/start or brief failover window, creating scheduled downtime.",
          "A 64-vCPU host with 0 replicas still has 0% fault tolerance if its motherboard, hypervisor, or NIC fails.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "vertical-scaling-ceiling",
      defaultSeed: 2009,
      initialRps: 140,
      controls: {
        rpsRange: [40, 320, 20],
        presetsRps: [60, 140, 240],
        allowPoolSizing: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 95,
        maxErrorRate: 0.02,
      },
      accentMetricLabel: "p95 <= 95ms",
    },
    guidedSteps: [
      {
        id: "vs-step-1",
        title: "Observe Saturation on the 2-vCPU Host",
        instruction:
          "Run the simulation at the default 140 RPS with `Concurrency/Pool` set to 2 and watch `monolith-box` fill its 12-slot queue.",
        recommendedAction: "Let ~25 requests run at 140 RPS and Concurrency/Pool = 2, inspecting p95 latency and error rate.",
        observationPrompt:
          "With only 2 vCPUs (~28 ms host time + 10 ms disk time), capacity is ~50–70 RPS, so 140 RPS overwhelms the queue and triggers drops.",
      },
      {
        id: "vs-step-2",
        title: "Scale Vertically to 8 vCPUs",
        instruction:
          "Click `Concurrency/Pool: 8` to simulate upgrading the VM to an 8-vCPU host while keeping traffic at 140 RPS.",
        recommendedAction: "Select Concurrency/Pool = 8 and reset/run until at least 25 requests settle.",
        observationPrompt:
          "Notice how queue depth collapses near zero and p95 latency drops sharply below 95 ms with zero topology changes.",
      },
      {
        id: "vs-step-3",
        title: "Test the Ceiling and Single-Node Crash",
        instruction:
          "Raise traffic to 240 RPS at Concurrency = 8 (or 4), and separately toggle a crash on `monolith-box` to verify availability.",
        recommendedAction: "Test 240 RPS, then crash and recover `monolith-box` to observe error rate.",
        observationPrompt:
          "Even after vertical upgrades, exceeding the new core ceiling saturates again—and crashing the single host immediately causes 100% errors.",
      },
    ],
    experiments: [
      {
        id: "vs-exp-core-upgrade",
        title: "vCPU Doubling vs. Tail Latency",
        hypothesis:
          "Upgrading `Concurrency/Pool` from 2 to 8 at 140 RPS will eliminate queue overflow and bring p95 latency from >300 ms down under 65 ms.",
        controlsToAdjust: ["RPS -> 140", "Concurrency/Pool -> 2, then 4, then 8"],
        expectedObservation:
          "At 2 vCPUs, error rate and p95 spike continuously; at 4 vCPUs, utilization stays tight near saturation; at 8 vCPUs, requests clear smoothly with minimal queueing.",
        takeaway:
          "Vertical scaling buys immediate headroom by raising parallel execution capacity without code changes.",
      },
      {
        id: "vs-exp-spof-crash",
        title: "Single-Host Blast Radius",
        hypothesis:
          "Crashing `monolith-box` even when scaled to 12 vCPUs will still produce a 100% failure rate because no standby replica exists.",
        controlsToAdjust: ["Concurrency/Pool -> 12", "Node Crash Toggle -> monolith-box"],
        expectedObservation:
          "All new and queued requests fail immediately regardless of how many vCPUs the crashed host had.",
        takeaway:
          "Vertical scaling improves capacity, never high availability; resilience requires multiple independent hosts.",
      },
    ],
    challenge: {
      id: "vs-challenge-scale-up",
      title: "Clear the 140 RPS Monolith Bottleneck",
      prompt:
        "Upgrade the single host's vCPU concurrency (without simply turning traffic down below operational load, or find a healthy balance) so at least 25 requests settle with p95 <= 95 ms and error rate <= 2%.",
      hints: [
        "At 140 RPS, 2 vCPUs can only serve ~50–70 RPS before overflowing the 12-slot queue.",
        "Use the Concurrency/Pool control to scale the host up to 8 or 12 vCPUs and ensure all nodes are healthy.",
      ],
      successMessage:
        "Scale-up succeeded! Increasing single-host vCPU concurrency cleared the queue backlog and stabilized p95 latency below 95 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "API Traffic",
        role: "Generates constant incoming API requests at the configured RPS with a 1500 ms client timeout.",
        healthyBehavior:
          "Receives timely HTTP 200 responses well below 95 ms p95.",
        failureMode:
          "Records HTTP 503 queue-overflow errors or timeouts when `monolith-box` saturates or crashes.",
        tuningTip:
          "Monitor p95 and error rate together—rising p95 warns of approaching CPU saturation before drops begin.",
      },
      {
        nodeId: "monolith-box",
        label: "Single Host",
        role: "Executes application logic (~28 ms mean) across `poolConcurrency` vCPU slots with a 12-request queue before calling storage.",
        healthyBehavior:
          "Processes requests concurrently with queue depth near 0–2 and utilization below 75%.",
        failureMode:
          "Fills its 12-slot queue rapidly once RPS exceeds `concurrency / service_time`, and represents a 100% single point of failure.",
        tuningTip:
          "Vertical scaling gives quick relief for CPU-bound monoliths, but plan horizontal scale-out before reaching top-tier instance limits.",
      },
      {
        nodeId: "disk-io",
        label: "Local Storage",
        role: "Terminal local disk/database subsystem with 10 ms deterministic latency and concurrency scaled alongside the host.",
        healthyBehavior:
          "Completes storage reads/writes predictably without becoming an artificial bottleneck.",
        failureMode:
          "If storage IOPS or lock contention does not scale with vCPU upgrades, disk wait dominates total latency (Amdahl's serial bottleneck).",
        tuningTip:
          "Always pair CPU upgrades with proportional IOPS and RAM buffer upgrades so storage does not become the new ceiling.",
      },
    ],
    quiz: [
      {
        id: "vs-q1",
        conceptTag: "vertical-scaling-definition",
        question:
          "Which engineering action is the clearest example of vertical scaling (scaling up)?",
        options: [
          {
            id: "a",
            text: "Upgrading a primary PostgreSQL server from 4 vCPUs / 16 GB RAM to 32 vCPUs / 128 GB RAM.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Adding four extra stateless API containers behind an NGINX load balancer.",
            whyWrong: "Adding more independent server instances behind a router is horizontal scaling (scaling out).",
          },
          {
            id: "c",
            text: "Partitioning user records across eight separate database shards using consistent hashing.",
            whyWrong: "Sharding across multiple machines is horizontal data partitioning, not vertical scaling.",
          },
          {
            id: "d",
            text: "Moving static assets to a globally distributed CDN edge network.",
            whyWrong: "Offloading traffic to distributed edge PoPs is caching/edge distribution rather than upgrading one host's hardware.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Vertical scaling increases the compute, memory, or I/O capacity of a single existing machine rather than adding more machines.",
      },
      {
        id: "vs-q2",
        conceptTag: "amdahls-law",
        question:
          "A monolith spends 20% of every request holding an exclusive global lock that cannot run in parallel. According to Amdahl's Law, what is the maximum theoretical speedup from adding infinite CPU cores?",
        options: [
          {
            id: "a",
            text: "2x speedup",
            whyWrong: "A 2x limit corresponds to a 50% serial fraction (1 / 0.50 = 2).",
          },
          {
            id: "b",
            text: "5x speedup",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "20x speedup",
            whyWrong: "Speedup is bounded by 1 / S (1 / 0.20 = 5), not 100 / 5.",
          },
          {
            id: "d",
            text: "Unlimited speedup as long as RAM is sufficient",
            whyWrong: "Even with infinite cores and RAM, the 20% serialized phase cannot execute faster than one core at a time.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "By Amdahl's Law, Speedup(∞) = 1 / S, where S is the serial fraction. With S = 0.20, maximum speedup is 1 / 0.20 = 5x regardless of how many vCPUs you buy.",
      },
      {
        id: "vs-q3",
        conceptTag: "fault-tolerance",
        question:
          "Your API runs on a single 64-vCPU bare-metal host running at only 15% CPU utilization. What happens to service availability when the host's power supply fails?",
        options: [
          {
            id: "a",
            text: "Only 15% of requests fail because utilization was 15%.",
            whyWrong: "Low utilization does not provide redundancy; when the sole host powers off, 100% of requests fail.",
          },
          {
            id: "b",
            text: "Availability drops to 0% because vertical scaling leaves the host as a single point of failure.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "The OS automatically migrates in-flight TCP sockets to the client's browser.",
            whyWrong: "Client browsers cannot take over server execution or TCP socket state when a server loses power.",
          },
          {
            id: "d",
            text: "Local storage continues serving HTTP responses without the CPU.",
            whyWrong: "NVMe drives cannot parse HTTP requests or execute application code without a running host OS and CPU.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Vertical scaling increases capacity on one failure domain. Without redundant instances and failover, hardware or kernel faults cause complete downtime.",
      },
      {
        id: "vs-q4",
        conceptTag: "littles-law-capacity",
        question:
          "In the simulation, `monolith-box` takes ~28 ms per request and `disk-io` takes 10 ms. At 140 RPS, why does `Concurrency/Pool = 2` fail while `Concurrency/Pool = 8` succeeds?",
        options: [
          {
            id: "a",
            text: "2 slots cap throughput near ~50–70 RPS, whereas 8 slots raise capacity above 200 RPS so queues stay near zero.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Setting Concurrency/Pool to 8 lowers the speed-of-light link delay from 4 ms to 0 ms.",
            whyWrong: "Network link propagation delay is fixed by distance and does not change when adding server vCPUs.",
          },
          {
            id: "c",
            text: "Concurrency/Pool = 2 disables FIFO queueing completely.",
            whyWrong: "The 12-slot queue is active in both configurations; it overflows at 2 slots because arrival rate exceeds drain rate.",
          },
          {
            id: "d",
            text: "At 8 slots, the host drops 50% of requests silently so p95 looks artificially low.",
            whyWrong: "Error rate must remain <= 2%; 8 slots succeed by actually completing all requests without queueing.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Total service time of ~38–40 ms means 2 concurrent slots serve at most ~50–70 RPS, causing severe backlog at 140 RPS. Eight slots yield ~200+ RPS capacity, comfortably absorbing 140 RPS.",
      },
      {
        id: "vs-q5",
        conceptTag: "when-to-scale-up",
        question:
          "When is vertical scaling often the most pragmatic first engineering decision before horizontal scaling?",
        options: [
          {
            id: "a",
            text: "When you need zero-downtime rolling OS upgrades across multiple availability zones.",
            whyWrong: "Zero-downtime rolling upgrades and multi-AZ resilience inherently require multiple hosts (horizontal scaling).",
          },
          {
            id: "b",
            text: "When a stateful database or early monolith has not yet hit hardware limits and you want immediate relief without distributed coordination.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "When traffic already exceeds the largest commercially available server instance by 10x.",
            whyWrong: "Once workload exceeds the largest single machine, vertical scaling is physically impossible.",
          },
          {
            id: "d",
            text: "When you want linear price-per-core scaling at extreme supercomputer sizes.",
            whyWrong: "High-end multi-socket machines carry steep hardware premiums compared to commodity horizontal nodes.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Scaling up avoids distributed transactions, cache coherence, and stateless refactoring while traffic still fits comfortably inside modern high-memory/multi-core VMs.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stack Overflow (Monolithic SQL Server Architecture)",
        scenario:
          "Stack Overflow famously served massive global Q&A traffic for years on a small number of heavily vertically scaled SQL Server machines with large RAM pools.",
        whyItFits:
          "Keeping hot relational data inside giant single-node RAM eliminated cross-shard joins and distributed transaction latency.",
      },
      {
        system: "Primary OLTP Relational Database (PostgreSQL / RDS)",
        scenario:
          "A growing fintech startup doubles checkout volume and upgrades its primary PostgreSQL instance from `db.m6i.large` to `db.m6i.4xlarge`.",
        whyItFits:
          "Vertical scaling boosts write throughput and buffer-pool hit ratio in minutes without invasive application sharding.",
      },
    ],
    tradeOffs: {
      pros: [
        "Zero application re-architecture: shared memory, local caches, and single-DB transactions remain intact.",
        "Minimal inter-node network latency because components communicate over memory or loopback.",
      ],
      cons: [
        "Hard physical hardware ceiling and superlinear pricing on top-tier high-core/high-RAM instances.",
        "Single point of failure with unavoidable downtime during instance resizing or hardware faults.",
      ],
      useWhen:
        "A stateful service or early monolith is hitting CPU/RAM limits well below maximum VM sizes and needs rapid headroom with minimal operational complexity.",
      avoidWhen:
        "High availability SLAs (99.99%+), zero-downtime deployments, or traffic volumes exceeding single-machine limits are required.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Upgrading `Concurrency/Pool` increases both `monolith-box` vCPUs and `disk-io` concurrency proportionally so storage does not become an unscaled bottleneck.",
        "Workload is CPU-parallelizable across worker slots with negligible cross-core lock contention.",
      ],
      limitations: [
        "Does not model NUMA memory-access penalties, garbage collection stop-the-world pauses, or nonlinear cloud VM pricing curves.",
        "Does not simulate the brief restart downtime typically incurred when resizing a live virtual machine.",
      ],
      disclaimer:
        "Educational single-host queueing model illustrating capacity scaling and single-point-of-failure limits; real vertical upgrades must also verify memory bandwidth, lock contention, and disk IOPS.",
    },
    glossaryTermIds: ["vertical-scaling", "tail-latency", "rtt"],
    references: [
      {
        id: "ref-amdahl-1967",
        title: "Validity of the Single Processor Approach to Achieving Large Scale Capabilities",
        source: "AFIPS Spring Joint Computer Conference (Gene M. Amdahl, 1967)",
        kind: "paper",
        note: "Foundational paper proving how sequential fractions bound parallel speedup on single multi-processor hosts.",
      },
      {
        id: "ref-ddia-ch1-vs",
        title: "Designing Data-Intensive Applications — Chapter 1: Approaches to Coping with Load",
        source: "O'Reilly Media (Martin Kleppmann)",
        kind: "book",
        note: "Contrasts scaling up (shared-memory) versus scaling out (shared-nothing) architectures and their cost/reliability trade-offs.",
      },
    ],
  },

  // =========================================================================
  // 10. Horizontal Scaling
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-10-horizontal-scaling",
    slug: "horizontal-scaling",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 10,
    order: 2,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 16,
    prerequisites: ["t2-09-vertical-scaling"],
    tags: ["scaling", "horizontal-scaling", "stateless", "shared-nothing", "availability"],
    title: "Horizontal Scaling",
    subtitle: "Scaling out across stateless replicas for elastic capacity and fault isolation",
    summary:
      "See how distributing traffic across three independent stateless API replicas multiplies aggregate throughput beyond single-box limits while shrinking individual node failure blast radius.",
    learningObjectives: [
      "Contrast shared-memory vertical scaling with shared-nothing horizontal scaling across multiple commodity instances.",
      "Explain why application servers must externalize session and file state before any replica can safely serve any user request.",
      "Observe how losing one node in a 3-replica horizontal cluster reduces capacity by ~33% instead of causing a 100% outage.",
    ],
    theorySections: [
      {
        id: "hs-shared-nothing",
        heading: "Scaling Out: Shared-Nothing Parallelism",
        summary:
          "Horizontal scaling adds more independent server instances behind a router so aggregate concurrency scales linearly with fleet size.",
        body: "Instead of buying one giant host, horizontal scaling runs N smaller commodity instances (`api-1`, `api-2`, `api-3`) behind a load balancer (`lb-primary`). Each replica maintains its own memory, CPU, and queue (e.g., 3 concurrent slots at ~16–18 ms service time per node = 9 total slots across the fleet, sustaining ~500 RPS). Because replicas run on separate physical hosts or availability zones, adding capacity no longer requires rebooting a monolith—and commodity instances scale near-linearly in cost per core. The trade-off is an extra network hop through the load balancer (~2–4 ms) and the operational discipline of running a fleet.",
        keyPoints: [
          "Aggregate capacity = Sum of healthy replicas' throughput (minus load-balancer overhead and shared-downstream contention).",
          "Eliminates hard single-machine ceilings: fleets can grow from 3 to 3,000 instances.",
          "Enables rolling deployments and zero-downtime maintenance by draining one replica at a time.",
        ],
      },
      {
        id: "hs-stateless-imperative",
        heading: "The Statelessness Rule & Externalized State",
        summary:
          "Any replica must be able to serve any request; local in-memory sessions or disk uploads break horizontal scale-out.",
        body: "If `api-1` stores a user's login session in local RAM and the load balancer sends the user's next HTTP request to `api-2`, `api-2` rejects the user as logged out unless state is externalized. True horizontal scaling follows the Twelve-Factor App stateless-process principle: keep app instances ephemeral and push shared mutable state into dedicated backing services—such as Redis for sessions/rate-limits, PostgreSQL for relational data, and S3-compatible object storage for uploads. Once app tiers are stateless, replacing a crashed node or adding new nodes becomes trivial.",
        keyPoints: [
          "Store sessions in signed JWTs or an external shared store (Redis), never in process-local RAM.",
          "Avoid sticky sessions unless stateful protocols require them; stickiness creates uneven load skew.",
          "Remember downstream bottlenecks: scaling stateless APIs 10x without scaling the shared database simply moves saturation into the DB.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "horizontal-scaling-stateless",
      defaultSeed: 2010,
      initialRps: 160,
      controls: {
        rpsRange: [40, 480, 20],
        presetsRps: [80, 160, 320],
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 70,
        maxErrorRate: 0.02,
      },
      accentMetricLabel: "Scale-out p95 <= 70ms",
    },
    guidedSteps: [
      {
        id: "hs-step-1",
        title: "Verify Healthy 3-Node Fleet at 160 RPS",
        instruction:
          "Run the simulation at the default 160 RPS and watch `lb-primary` spread traffic across `api-1`, `api-2`, and `api-3`.",
        recommendedAction: "Let at least 25 requests settle at 160 RPS and inspect per-node utilization and p95 latency.",
        observationPrompt:
          "With 9 aggregate worker slots across 3 nodes, each replica runs comfortably around ~30–35% utilization and p95 stays well below 70 ms.",
      },
      {
        id: "hs-step-2",
        title: "Push Cluster Throughput to 320 RPS",
        instruction:
          "Switch the traffic preset to 320 RPS—far above what the Lesson 9 single host handled—and observe the 3-node fleet.",
        recommendedAction: "Click the 320 RPS preset and observe queue depth and p95 latency.",
        observationPrompt:
          "Even at 320 RPS, the distributed cluster absorbs the load smoothly with low queueing because work spreads across three hosts.",
      },
      {
        id: "hs-step-3",
        title: "Crash One Replica Under Load",
        instruction:
          "Crash `api-2` while traffic runs at 160 RPS, wait a few ticks for active health checks to react, and observe partial degradation vs. recovery.",
        recommendedAction: "Toggle Node Crash on `api-2` at 160 RPS, then recover it.",
        observationPrompt:
          "Unlike the vertical monolith (100% outage), the fleet keeps serving via `api-1` and `api-3` once the load balancer evicts the dead node.",
      },
    ],
    experiments: [
      {
        id: "hs-exp-burst-headroom",
        title: "Linear Fleet Headroom at 320 RPS",
        hypothesis:
          "Doubling traffic from 160 RPS to 320 RPS across three healthy stateless nodes will keep p95 <= 70 ms because total fleet capacity exceeds 450 RPS.",
        controlsToAdjust: ["RPS Preset -> 160, then 320"],
        expectedObservation:
          "Per-node utilization climbs from ~35% to ~65%, yet queue depths remain shallow and p95 latency stays under 70 ms.",
        takeaway:
          "Adding stateless replicas multiplies aggregate concurrency without overloading individual queues.",
      },
      {
        id: "hs-exp-n-minus-one",
        title: "N-1 Fault Tolerance Test",
        hypothesis:
          "Crashing one backend node (`api-2`) at 160 RPS will cause only brief health-check probe failures before `api-1` and `api-3` absorb 100% of traffic.",
        controlsToAdjust: ["RPS -> 160", "Node Crash Toggle -> api-2"],
        expectedObservation:
          "A brief burst of errors occurs during the 2-probe health-check detection window (~500 ms), after which remaining nodes hold p95 below 70 ms.",
        takeaway:
          "Always provision at least N+1 capacity so losing one node never pushes the surviving fleet over 100% utilization.",
      },
    ],
    challenge: {
      id: "hs-challenge-sla",
      title: "Sustain Stateless Scale-Out Under 70 ms p95",
      prompt:
        "Operate the 3-replica stateless cluster so at least 25 requests settle with p95 <= 70 ms and error rate <= 2%.",
      hints: [
        "Keep all three API replicas healthy (or keep RPS within surviving N-1 capacity if testing a crash).",
        "At 160 RPS or 320 RPS with all three replicas healthy, aggregate capacity clears the 70 ms p95 target.",
      ],
      successMessage:
        "Horizontal scale-out verified! Three stateless replicas handled high throughput with low tail latency.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Traffic Generator",
        role: "Sends stateless HTTP requests to the load balancer endpoint at the configured RPS.",
        healthyBehavior:
          "Sees a single virtual endpoint (`lb-primary`) while benefiting from multi-node throughput and low p95.",
        failureMode:
          "Only experiences high error rates if `lb-primary` crashes or if multiple backends die simultaneously past surviving capacity.",
        tuningTip:
          "Clients remain completely unaware of backend IP addresses when traffic enters through a load balancer.",
      },
      {
        nodeId: "lb-primary",
        label: "L7 Load Balancer",
        role: "Distributes incoming requests across healthy API replicas and runs periodic health checks every 250 ms.",
        healthyBehavior:
          "Balances traffic evenly across `api-1`, `api-2`, and `api-3` with ~3 ms proxy overhead.",
        failureMode:
          "Becomes a single point of failure itself unless deployed in an active-active or active-passive HA pair in production.",
        tuningTip:
          "In real architectures, pair redundant LBs across availability zones using DNS or Anycast/BGP.",
      },
      {
        nodeId: "api-1",
        label: "API Node A",
        role: "Stateless worker instance (3 concurrency slots, ~16 ms mean service time) capable of serving any request.",
        healthyBehavior:
          "Shares roughly one-third of cluster traffic with low queue depth.",
        failureMode:
          "If crashed, stops responding until health checks remove it from rotation.",
        tuningTip:
          "Keep local memory strictly ephemeral (request-scoped) so `api-1` can be replaced at any moment.",
      },
      {
        nodeId: "api-2",
        label: "API Node B",
        role: "Stateless worker instance (3 concurrency slots, ~18 ms mean service time) providing redundant capacity.",
        healthyBehavior:
          "Executes requests interchangeably with `api-1` and `api-3`.",
        failureMode:
          "If overloaded after another node dies, queue wait rises quickly unless N+1 headroom was provisioned.",
        tuningTip:
          "Size your fleet for N+1 (or N+2) redundancy so single-node maintenance never triggers overload.",
      },
      {
        nodeId: "api-3",
        label: "API Node C",
        role: "Third stateless worker instance (3 concurrency slots, ~18 ms mean service time) completing the N=3 cluster.",
        healthyBehavior:
          "Absorbs burst load and ensures two replicas remain if either sibling fails.",
        failureMode:
          "Drops overflow requests if its 12-slot queue fills when surviving nodes carry excessive RPS.",
        tuningTip:
          "Ensure all replicas run identical container images and configuration via immutable deployments.",
      },
    ],
    quiz: [
      {
        id: "hs-q1",
        conceptTag: "stateless-design",
        question:
          "An e-commerce app stores shopping cart items inside an in-memory JavaScript `Map` on each API server. What breaks immediately after scaling horizontally from 1 server to 3 servers behind Round Robin?",
        options: [
          {
            id: "a",
            text: "Users intermittently see empty or missing carts when consecutive requests land on different replicas.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "TCP three-way handshakes stop completing on port 443.",
            whyWrong: "TCP handshakes are transport-level connections terminated at the load balancer or server and are unrelated to app-level cart storage.",
          },
          {
            id: "c",
            text: "CPU clock speed on all three nodes drops to one-third.",
            whyWrong: "Running three independent servers does not reduce individual hardware clock frequencies.",
          },
          {
            id: "d",
            text: "JSON serialization becomes non-deterministic across machines.",
            whyWrong: "Standard JSON formatting does not break across identical stateless processes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Process-local memory is invisible to sibling replicas. Externalizing session/cart state to Redis or PostgreSQL restores statelessness so any replica can serve any request.",
      },
      {
        id: "hs-q2",
        conceptTag: "n-plus-one-redundancy",
        question:
          "A cluster needs to handle 300 RPS peak load, and each stateless API replica comfortably handles 150 RPS. How many replicas are required for N+1 fault tolerance?",
        options: [
          {
            id: "a",
            text: "2 replicas",
            whyWrong: "2 replicas provide 300 RPS with zero headroom; losing 1 drops capacity to 150 RPS and collapses the service.",
          },
          {
            id: "b",
            text: "3 replicas",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "6 replicas",
            whyWrong: "6 replicas give 900 RPS (N+4), far more than N+1 redundancy requires.",
          },
          {
            id: "d",
            text: "1 vertically scaled replica",
            whyWrong: "A single replica violates fault tolerance completely—crashing it leaves 0 RPS.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "N = 2 replicas meet the 300 RPS demand, so N+1 = 3 replicas ensures that if any single node fails or restarts, the remaining 2 replicas still sustain 300 RPS.",
      },
      {
        id: "hs-q3",
        conceptTag: "downstream-bottleneck",
        question:
          "You scale a stateless Node.js API fleet from 3 instances to 30 instances, yet total throughput barely improves and p95 latency actually gets worse. What is the most likely culprit?",
        options: [
          {
            id: "a",
            text: "A shared downstream bottleneck—such as an unscaled single primary database or connection pool exhaustion.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Stateless replicas cannot run behind a load balancer when there are more than 10 nodes.",
            whyWrong: "Modern load balancers routinely route across hundreds or thousands of backend targets.",
          },
          {
            id: "c",
            text: "HTTP/1.1 forbids more than 8 servers per domain name.",
            whyWrong: "HTTP specifications impose no limit on the number of origin servers behind a domain.",
          },
          {
            id: "d",
            text: "Adding replicas automatically converts all GET requests into synchronous disk fsyncs.",
            whyWrong: "Replica count does not alter request semantics or disk flush behavior inside app handlers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Horizontal app scaling only multiplies stateless compute. If every request still contends on one database lock, unindexed query, or connection limit, scaling the app tier amplifies DB overload.",
      },
      {
        id: "hs-q4",
        conceptTag: "shared-nothing",
        question:
          "Why does a horizontal fleet of 3 smaller instances still require an extra component (`lb-primary`) compared to a single scaled-up host?",
        options: [
          {
            id: "a",
            text: "Clients need a single stable entry point that discovers healthy replicas and distributes traffic across them.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Load balancers compile JavaScript and SQL into machine code before backends run.",
            whyWrong: "Load balancers forward network/HTTP traffic; they do not compile application source code.",
          },
          {
            id: "c",
            text: "Browsers refuse to speak HTTPS unless a separate load balancer strips all headers.",
            whyWrong: "Browsers can speak HTTPS directly to an origin server; load balancers exist for routing and availability.",
          },
          {
            id: "d",
            text: "DNS cannot return IPv4 addresses without an L7 reverse proxy.",
            whyWrong: "DNS A records work with any IPv4 host regardless of whether a proxy sits behind it.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without a load balancer (or service-mesh client-side routing), external clients would not know which replica IPs are alive or how to avoid crashed nodes.",
      },
      {
        id: "hs-q5",
        conceptTag: "local-disk-pitfall",
        question:
          "A developer saves uploaded user profile avatars to `/var/uploads/` on the local filesystem of whichever API replica handled the POST request. What happens in production?",
        options: [
          {
            id: "a",
            text: "Subsequent GET requests routed to other replicas return 404 Not Found, and files vanish whenever a container restarts.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The load balancer automatically synchronizes `/var/uploads/` across all replicas every 10 ms.",
            whyWrong: "Load balancers route traffic; they do not replicate local POSIX filesystems across servers.",
          },
          {
            id: "c",
            text: "TCP automatically mirrors disk writes across all hosts in the subnet.",
            whyWrong: "TCP transports byte streams over connections and has no awareness of local filesystem writes.",
          },
          {
            id: "d",
            text: "Images render faster because three copies exist immediately.",
            whyWrong: "Only the single replica that received the upload possesses the file.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Local disk is node-bound state. Horizontally scaled services must store user uploads in shared object storage (such as Amazon S3 or GCS) rather than local container disks.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stateless REST/GraphQL API Fleets (Kubernetes Deployments)",
        scenario:
          "E-commerce checkout and catalog APIs run as dozens of identical container pods behind an Ingress / Envoy load balancer, storing session tokens in Redis and orders in PostgreSQL.",
        whyItFits:
          "Any pod can serve any request, enabling rolling zero-downtime releases and rapid scale-out during flash sales.",
      },
      {
        system: "Serverless & Containerized Microservices (AWS ECS / Cloud Run)",
        scenario:
          "Stateless worker containers process webhook events and image transforms concurrently across availability zones.",
        whyItFits:
          "Shared-nothing workers isolate single-host crashes and scale horizontally across commodity compute.",
      },
    ],
    tradeOffs: {
      pros: [
        "No hard single-machine capacity ceiling and elastic N+1 fault tolerance against host failures.",
        "Enables zero-downtime rolling deployments and canary rollouts by draining subsets of replicas.",
      ],
      cons: [
        "Requires strict stateless application design and externalized session/storage infrastructure.",
        "Introduces distributed complexity: extra load-balancer hop, multi-node log correlation, and downstream DB pooling pressure.",
      ],
      useWhen:
        "Building production web APIs, microservices, or worker fleets requiring high availability, zero-downtime deploys, and growth beyond one host.",
      avoidWhen:
        "Operating tiny internal tools where operational simplicity dominates, or workloads inherently bound to a single non-partitionable in-memory lock without externalization.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "All three API replicas are completely stateless and terminate requests locally (`isTerminal: true`) without contending on a shared single database node.",
        "The load balancer itself is modeled as reliable unless explicitly crashed.",
      ],
      limitations: [
        "Does not model cross-availability-zone network latency penalties or external Redis/DB session lookup overhead.",
        "Assumes homogeneous request cost (~16–18 ms) rather than mixed cheap/expensive endpoints.",
      ],
      disclaimer:
        "Simplified shared-nothing API cluster model; production horizontal scaling must also size downstream database connection pools and caches.",
    },
    glossaryTermIds: ["horizontal-scaling", "vertical-scaling", "tail-latency", "health-check"],
    references: [
      {
        id: "ref-sre-lb-dc",
        title: "Site Reliability Engineering — Chapter 20: Load Balancing in the Datacenter",
        source: "Google / O'Reilly Media",
        kind: "book",
        note: "Covers stateless backend fleets, N+1 capacity planning, and isolating failed backend tasks.",
      },
      {
        id: "ref-12factor-processes",
        title: "The Twelve-Factor App — VI. Processes (Stateless & Share-Nothing)",
        source: "12factor.net",
        url: "https://12factor.net/processes",
        kind: "documentation",
        note: "Canonical formulation of stateless, share-nothing execution processes backed by stateful attached resources.",
      },
    ],
  },

  // =========================================================================
  // 11. Load Balancer Fundamentals
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-11-load-balancer-fundamentals",
    slug: "load-balancer-fundamentals",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 11,
    order: 3,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 16,
    prerequisites: ["t2-10-horizontal-scaling"],
    tags: ["load-balancing", "health-checks", "failover", "l4-vs-l7", "reverse-proxy"],
    title: "Load Balancer Fundamentals",
    subtitle: "L4 vs. L7 proxying, active health checks, and eliminating blackhole routing",
    summary:
      "Understand how a load balancer fronts a backend pool, terminates or forwards connections, detects dead backends using consecutive health-check thresholds, and prevents blackhole outages during node crashes.",
    learningObjectives: [
      "Differentiate Layer 4 (TCP/UDP packet/connection forwarding) from Layer 7 (HTTP-aware reverse proxying and TLS termination).",
      "Explain how active health checks with consecutive failure and recovery thresholds prevent routing blackholes without causing flapping.",
      "Compare graceful connection draining against hard node crashes when removing backends from a live pool.",
    ],
    theorySections: [
      {
        id: "lb-l4-vs-l7",
        heading: "Layer 4 vs. Layer 7 Load Balancing",
        summary:
          "L4 balances raw transport connections at wire speed, while L7 terminates HTTP to inspect paths, headers, and per-request health.",
        body: "A Layer 4 (transport) load balancer operates on IP addresses and TCP/UDP ports (`src IP:port -> dst IP:port`). It forwards packets or NATs flows without inspecting HTTP headers or decrypting TLS, yielding ultra-low CPU overhead and millions of packets per second. However, because L4 pins an entire TCP connection to one backend, HTTP/2 or gRPC clients multiplexing thousands of requests over one long-lived TCP socket will concentrate all load onto a single backend! A Layer 7 (application) reverse proxy—such as NGINX, Envoy, or AWS ALB—terminates the client TCP/TLS connection, parses HTTP requests, and routes each request individually across pooled backend connections based on URL path, headers, or backend load.",
        keyPoints: [
          "L4 (IPVS, NLB, Maglev): fast packet/flow forwarding; blind to HTTP paths and vulnerable to long-lived HTTP/2 connection pinning.",
          "L7 (Envoy, NGINX, HAProxy HTTP mode, ALB): terminates TLS, inspects headers/URLs, supports per-request retries and rich health probes.",
          "Real production stacks often layer L4 (Maglev/Anycast) in front of a fleet of L7 proxies.",
        ],
      },
      {
        id: "lb-health-checks-blackhole",
        heading: "Health Checks, Hysteresis, and Zero Blackhole Routing",
        summary:
          "Active health probes detect crashed nodes and eject them before clients suffer endless timeouts, using thresholds to prevent flapping.",
        body: "If a backend server crashes or hangs while still listed in DNS or a static upstream list, clients suffer 'blackhole routing'—sending requests into a dead IP and waiting up to the full client timeout (e.g., 1800 ms) before failing. Active health checks solve this: the load balancer periodically probes each target (for example, `GET /healthz` every 250 ms). To avoid ejecting a healthy server over a single transient packet drop ('flapping'), load balancers apply hysteresis: requiring `unhealthyThreshold` consecutive failures (e.g., 2) before marking a node DOWN, and `healthyThreshold` consecutive successes (e.g., 2) before admitting a recovered node back into rotation.",
        keyPoints: [
          "Active health checks probe `/healthz` on a schedule; passive checks watch real client responses for 5xx spikes or TCP resets.",
          "Consecutive thresholds (`unhealthyThreshold = 2`, `healthyThreshold = 2`) balance fast failover against false-positive flapping.",
          "Graceful draining stops sending new requests before shutting down a backend so in-flight requests complete cleanly.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "lb-health-failover",
      defaultSeed: 2011,
      initialRps: 140,
      controls: {
        rpsRange: [30, 420, 30],
        presetsRps: [90, 140, 300],
        allowRoutingStrategy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 80,
        maxErrorRate: 0.03,
      },
      accentMetricLabel: "Zero Blackhole Routing",
    },
    guidedSteps: [
      {
        id: "lb-step-1",
        title: "Verify Healthy Pool Routing at 140 RPS",
        instruction:
          "Start the simulation at 140 RPS with all three API nodes healthy and observe `lb-primary` probing and routing evenly.",
        recommendedAction: "Let at least 25 requests settle at 140 RPS and note baseline p95 and error rate.",
        observationPrompt:
          "Requests traverse `client-edge -> lb-primary -> api-1/2/3` cleanly with error rate at 0% and p95 well under 80 ms.",
      },
      {
        id: "lb-step-2",
        title: "Trigger a Backend Crash and Watch Health-Check Ejection",
        instruction:
          "Toggle Node Crash on `api-1` while traffic continues at 140 RPS and watch how quickly `lb-primary` stops sending traffic to the dead node.",
        recommendedAction: "Crash `api-1` and observe the brief transient error window followed by automatic failover to `api-2` and `api-3`.",
        observationPrompt:
          "After 2 missed 250 ms health probes (~500 ms), `lb-primary` ejects `api-1` so surviving nodes handle 100% of traffic without blackhole timeouts.",
      },
      {
        id: "lb-step-3",
        title: "Recover the Node and Verify Hysteresis Re-admission",
        instruction:
          "Recover `api-1` and observe it rejoining the active pool after passing consecutive health checks.",
        recommendedAction: "Un-crash `api-1` and verify traffic resumes across all 3 backends with error rate <= 3%.",
        observationPrompt:
          "Once `api-1` passes 2 consecutive probes, traffic rebalances across all 3 nodes without overwhelming the recovered host.",
      },
    ],
    experiments: [
      {
        id: "lb-exp-single-crash-failover",
        title: "Single-Backend Crash & Failover Recovery",
        hypothesis:
          "Crashing one backend (`api-2`) at 140 RPS will trigger only a short failover transient while health checks eject it, keeping steady-state p95 <= 80 ms on the remaining two nodes.",
        controlsToAdjust: ["RPS -> 140", "Node Crash Toggle -> api-2"],
        expectedObservation:
          "Errors spike briefly during the ~500 ms detection window, then settle back toward 0% as `api-1` and `api-3` carry the full 140 RPS.",
        takeaway:
          "Active health checks turn catastrophic host crashes into brief, bounded failover events.",
      },
      {
        id: "lb-exp-multi-crash-overload",
        title: "Two-Node Outage Overload at 300 RPS",
        hypothesis:
          "Crashing two backends simultaneously while traffic is 300 RPS will leave only one node (~165 RPS capacity), causing severe queue overflow even though health checks work.",
        controlsToAdjust: ["RPS Preset -> 300", "Node Crash Toggle -> api-2 and api-3"],
        expectedObservation:
          "Health checks faithfully route all 300 RPS to `api-1`, but `api-1` saturates immediately—demonstrating that failover cannot replace sufficient surviving capacity.",
        takeaway:
          "Health checks eliminate blackhole routing, but surviving nodes still need enough capacity (or load shedding) to survive N-2 failures.",
      },
    ],
    challenge: {
      id: "lb-challenge-failover",
      title: "Maintain Healthy Failover Below 80 ms p95",
      prompt:
        "Ensure the load-balanced cluster settles at least 25 requests with p95 <= 80 ms and error rate <= 3% (0.03), even after testing a backend crash and recovery.",
      hints: [
        "When crashing a single node at 140 RPS, wait long enough after recovery (or keep 2+ nodes up) so steady-state settled error rate drops below 3%.",
        "Avoid crashing `lb-primary` itself or leaving 2+ backends crashed under high RPS.",
      ],
      successMessage:
        "Failover verified! Active health checks isolated dead nodes cleanly and kept traffic flowing within SLA.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Traffic Generator",
        role: "Sends requests to the load balancer's virtual address with an 1800 ms timeout.",
        healthyBehavior:
          "Receives sub-80 ms responses seamlessly even as backends fail and recover behind the LB.",
        failureMode:
          "Suffers instant 100% errors only if `lb-primary` itself goes down or all backends fail.",
        tuningTip:
          "Configure DNS with short TTLs pointing to redundant load balancers across availability zones.",
      },
      {
        nodeId: "lb-primary",
        label: "L7 Load Balancer",
        role: "Terminates incoming traffic, maintains the active target list via 250 ms health checks (unhealthy=2, healthy=2), and forwards requests.",
        healthyBehavior:
          "Detects crashed backends within ~500 ms and excludes them from routing decisions.",
        failureMode:
          "If health-check intervals are too slow (e.g., 30 s), dead nodes act as blackholes for thousands of client requests before ejection.",
        tuningTip:
          "Pair active probes with passive outlier detection (e.g., ejecting a host after 3 consecutive 502/503s) for sub-second failover.",
      },
      {
        nodeId: "api-1",
        label: "API Node A",
        role: "Healthy backend instance (~16 ms mean processing time) answering `/healthz` probes and user traffic.",
        healthyBehavior:
          "Responds 200 OK to health checks and carries its share of traffic.",
        failureMode:
          "When crashed, fails probes twice consecutively and is marked UNHEALTHY until recovered.",
        tuningTip:
          "Make `/healthz` verify readiness (DB/cache connectivity) rather than returning a blind hardcoded 200 OK.",
      },
      {
        nodeId: "api-2",
        label: "API Node B",
        role: "Second backend instance (~18 ms mean processing time) participating in the active target pool.",
        healthyBehavior:
          "Provides seamless failover capacity if `api-1` or `api-3` goes down.",
        failureMode:
          "During a crash, any in-flight requests already dispatched before probe detection fail unless safely retried.",
        tuningTip:
          "Send `Connection: close` or health-check failure before process exit (preStop hook) for zero-drop graceful shutdown.",
      },
      {
        nodeId: "api-3",
        label: "API Node C",
        role: "Third backend instance (~18 ms mean processing time) maintaining pool redundancy.",
        healthyBehavior:
          "Shares traffic evenly and absorbs failover load without saturating at 140 RPS.",
        failureMode:
          "Overflows if multiple siblings crash simultaneously while RPS exceeds remaining capacity.",
        tuningTip:
          "Enable slow-start warmup on freshly recovered nodes if they rely on cold JIT or local caches.",
      },
    ],
    quiz: [
      {
        id: "lb-q1",
        conceptTag: "l4-vs-l7",
        question:
          "Why does a Layer 4 (TCP) load balancer struggle to balance traffic evenly across 10 backends when clients send thousands of requests over a single persistent HTTP/2 or gRPC connection?",
        options: [
          {
            id: "a",
            text: "L4 balances once per TCP connection, so all multiplexed streams inside that connection stick to one backend.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP/2 packets cannot traverse TCP ports 80 or 443 through an L4 router.",
            whyWrong: "L4 routers forward any TCP stream on ports 80/443 transparently; the issue is connection-level granularity, not port blocking.",
          },
          {
            id: "c",
            text: "L4 load balancers forbid TLS encryption on client sockets.",
            whyWrong: "L4 load balancers pass encrypted TLS bytes transparently without needing to decrypt them.",
          },
          {
            id: "d",
            text: "gRPC automatically turns off all health checks on backend servers.",
            whyWrong: "gRPC supports health checking protocols and does not disable L4 probes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because an L4 balancer does not parse HTTP/2 frames, it routes the entire TCP socket to one chosen backend. An L7 proxy terminates the client socket and multiplexes individual requests across all backends.",
      },
      {
        id: "lb-q2",
        conceptTag: "health-check-thresholds",
        question:
          "Why do production load balancers require `unhealthyThreshold >= 2` (and `healthyThreshold >= 2`) instead of flipping node state on a single probe result?",
        options: [
          {
            id: "a",
            text: "To prevent brief transient network jitter or a single GC pause from causing rapid pool oscillation (flapping).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because TCP requires at least two SYN packets before any HTTP GET can be parsed.",
            whyWrong: "A TCP handshake uses one SYN packet; probe thresholds are an application health-policy choice.",
          },
          {
            id: "c",
            text: "To intentionally keep dead nodes in rotation for 60 seconds to save CPU.",
            whyWrong: "Thresholds aim to avoid false positives, not to delay real crash ejection for a full minute.",
          },
          {
            id: "d",
            text: "Because Round Robin cannot divide traffic among an even number of servers.",
            whyWrong: "Round Robin works identically with any positive number of healthy servers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Hysteresis via consecutive success/failure thresholds filters out one-off packet drops and ensures a recovering node is genuinely stable before receiving full traffic.",
      },
      {
        id: "lb-q3",
        conceptTag: "blackhole-routing",
        question:
          "What is 'blackhole routing' in the context of load balancing?",
        options: [
          {
            id: "a",
            text: "Continuing to forward client requests to a dead or hung backend IP, causing clients to stall until timeout.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Routing static image files to an S3 bucket instead of an application server.",
            whyWrong: "Offloading static media to object storage is a standard optimization, not a routing failure.",
          },
          {
            id: "c",
            text: "Using TLS 1.3 encryption between the load balancer and origin pool.",
            whyWrong: "Backend TLS encryption protects data in transit and does not drop traffic.",
          },
          {
            id: "d",
            text: "Draining connections gracefully before a rolling container deployment.",
            whyWrong: "Connection draining prevents dropped requests rather than causing blackholes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "When a load balancer lacks timely health checks or keeps a crashed target in its pool, every request routed to that target disappears into a dead socket until timeout.",
      },
      {
        id: "lb-q4",
        conceptTag: "lb-spof",
        question:
          "You put three stateless API servers behind a single load balancer node (`lb-primary`). Is your architecture now free of single points of failure?",
        options: [
          {
            id: "a",
            text: "No—`lb-primary` itself becomes a single point of failure unless paired with redundant load balancers across zones.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—load balancers run inside client browsers so they can never fail centrally.",
            whyWrong: "Reverse-proxy load balancers run on infrastructure servers/appliances, not inside end-user browsers.",
          },
          {
            id: "c",
            text: "Yes—because Round Robin automatically bypasses a crashed load balancer.",
            whyWrong: "Round Robin runs inside the load balancer; if the LB process dies, nothing executes that logic.",
          },
          {
            id: "d",
            text: "No—because HTTP forbids having more than one backend per load balancer.",
            whyWrong: "Load balancers routinely manage many backends; the risk is the LB instance itself being singular.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Introducing a single load balancer removes the app-tier SPOF but creates a proxy-tier SPOF. Production deployments run active-active LB fleets across availability zones.",
      },
      {
        id: "lb-q5",
        conceptTag: "graceful-draining",
        question:
          "Before terminating `api-2` for a planned deployment, what sequence minimizes dropped user requests?",
        options: [
          {
            id: "a",
            text: "Mark `api-2` draining (fail readiness probe), let existing in-flight requests finish, then terminate the process.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Send `SIGKILL` immediately so the load balancer discovers the crash via timeouts.",
            whyWrong: "Immediate `SIGKILL` severs in-flight requests and leaks blackhole traffic until health probes fail.",
          },
          {
            id: "c",
            text: "Delete DNS records first and shut down the server 1 millisecond later.",
            whyWrong: "DNS caches honor TTLs for seconds or minutes, and load balancers use target registration/health checks rather than client DNS.",
          },
          {
            id: "d",
            text: "Switch the load balancer from Round Robin to Random.",
            whyWrong: "Random routing still sends traffic to `api-2` until it is deregistered or marked unhealthy.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Graceful draining stops new dispatches while allowing active responses to finish, achieving zero-drop rolling deployments.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloud L7 Ingress Gateways (AWS ALB / Envoy / NGINX)",
        scenario:
          "Terminating TLS 1.3 at the edge, inspecting `/api/*` vs `/static/*` routes, and running `/healthz` checks every few seconds across backend target groups.",
        whyItFits:
          "Combines path-based L7 routing, connection multiplexing, and automated target ejection in one managed tier.",
      },
      {
        system: "Google Maglev / Linux IPVS (L4 Edge Tier)",
        scenario:
          "Fronting datacenter L7 proxies with high-throughput consistent-hashing L4 packet balancers.",
        whyItFits:
          "Handles massive raw packet rates at line speed before handing off TLS termination and HTTP routing to L7 Envoy fleets.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates backend single points of failure via automated active/passive health checks.",
        "Decouples clients from backend topology changes, rolling deploys, and IP churn.",
      ],
      cons: [
        "Adds an extra network hop (~2–5 ms) and potential proxy CPU cost (especially for L7 TLS termination).",
        "A misconfigured health check (too aggressive or checking external dependencies carelessly) can accidentally eject the entire fleet.",
      ],
      useWhen:
        "Fronting any horizontally scaled service with 2+ replicas that requires high availability, zero-downtime deploys, or TLS termination.",
      avoidWhen:
        "Ultra-low-latency internal RPC meshes where client-side load balancing (e.g., gRPC lookaside/xDS) removes the middle proxy hop.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Health checks run every 250 ms with `unhealthyThreshold = 2` and `healthyThreshold = 2` on `lb-primary`.",
        "Network links between LB and backends stay fast (~2–4 ms) without asymmetric partitions.",
      ],
      limitations: [
        "Models an abstract single L7 load balancer without simulating active-active LB redundancy or DNS TTL propagation.",
        "Does not differentiate L4 TCP connection pinning from L7 per-request routing inside the packet engine.",
      ],
      disclaimer:
        "Simplified L7 load-balancer model demonstrating health-check failover and blast-radius reduction; real proxies also tune keepalive pools, retries, and circuit breakers.",
    },
    glossaryTermIds: ["health-check", "horizontal-scaling", "tail-latency", "rtt"],
    references: [
      {
        id: "ref-nginx-http-lb",
        title: "NGINX Admin Guide — HTTP Load Balancing & Active Health Checks",
        source: "NGINX / F5",
        url: "https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/",
        kind: "documentation",
        note: "Explains upstream server pools, health probe thresholds, and slow-start behavior in production L7 proxies.",
      },
      {
        id: "ref-envoy-health",
        title: "Envoy Proxy Architecture — Health Checking & Outlier Detection",
        source: "Envoy Proxy (CNCF)",
        kind: "documentation",
        note: "Distinguishes active health probing from passive per-request outlier ejection in modern service proxies.",
      },
    ],
  },

  // =========================================================================
  // 12. Round Robin
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-12-round-robin",
    slug: "round-robin",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 12,
    order: 4,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t2-11-load-balancer-fundamentals"],
    tags: ["load-balancing", "round-robin", "tail-latency", "skew", "gc-pause"],
    title: "Round Robin",
    subtitle: "Cyclic fairness when backends are identical—and tail-latency skew when one node slows down",
    summary:
      "Examine classic Round Robin routing: deterministic O(1) cyclic dispatch that excels on homogeneous fleets, and see why blind equal counting spikes p95 latency when one backend suffers a GC slowdown or noisy neighbor.",
    learningObjectives: [
      "Trace how Round Robin cycles sequentially through healthy backends with zero per-backend state beyond a cursor.",
      "Demonstrate why Round Robin assumes identical hardware capacity and uniform request latency.",
      "Observe how a single degraded 'slow/GC' node receiving 1/3 of requests corrupts cluster-wide p95 and p99 latency under blind Round Robin.",
    ],
    theorySections: [
      {
        id: "rr-mechanics",
        heading: "Cyclic Dispatch: Simple, Fast, Stateless",
        summary:
          "Round Robin rotates through the healthy target list one request at a time in O(1) operations.",
        body: "Round Robin is the default load-balancing algorithm in NGINX, Kubernetes Services (iptables/IPVS), and many reverse proxies for good reason. The balancer keeps a single index pointer `i = (i + 1) mod N` over the list of N healthy servers: request 1 goes to `api-1`, request 2 to `api-2`, request 3 to `api-3`, and request 4 wraps back to `api-1`. Unlike hash-based routing or dynamic queue inspection, Round Robin requires negligible memory, incurs almost zero CPU overhead per request, and guarantees exact request-count parity across replicas.",
        keyPoints: [
          "Exact count fairness: every healthy server receives 1/N of total incoming requests.",
          "Zero feedback required from backends beyond binary UP/DOWN health checks.",
          "Ideal when backends run identical hardware and requests have uniform, low-variance execution times.",
        ],
      },
      {
        id: "rr-blindness-to-skew",
        heading: "The Blind Spot: Equal Request Counts ≠ Equal Work",
        summary:
          "Round Robin ignores backend latency, queue depth, and heterogeneous CPU capacity.",
        body: "Equality of request counts breaks down in two common production realities. First, if `api-2` experiences a JVM/Go garbage-collection slowdown, thermal throttling, or a noisy cloud neighbor—slowing from 18 ms to 115 ms—it still passes basic `/healthz` probes and still receives 33% of all traffic! At 120 RPS, sending 40 RPS to a node whose 3 slots at 115 ms can only clear ~26 RPS overflows `api-2`'s queue while fast siblings `api-1` and `api-3` sit mostly idle. Because 33% of requests hit the slow node, cluster-wide p95 latency climbs dramatically. Second, if requests vary wildly in cost (1 ms health check vs. 500 ms PDF export), one node can unluckily accumulate all expensive requests by chance.",
        keyPoints: [
          "A single slow node receiving 1/3 of traffic directly dominates p95 and p99 percentiles.",
          "Binary health checks rarely catch 'gray failures' (slow responses that still return 200 OK).",
          "Mitigations include isolating degraded nodes, switching to Weighted Round Robin for static capacity differences, or Least Connections for dynamic slowdowns.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "lb-round-robin-skew",
      defaultSeed: 2012,
      initialRps: 120,
      controls: {
        rpsRange: [30, 360, 30],
        presetsRps: [60, 120, 240],
        allowRoutingStrategy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 120,
        maxErrorRate: 0.02,
        requiredStrategy: "round_robin",
      },
      accentMetricLabel: "strategy = round_robin",
    },
    guidedSteps: [
      {
        id: "rr-step-1",
        title: "Observe Blind Round Robin Skew at 120 RPS",
        instruction:
          "Run the simulation at the default 120 RPS with Strategy = `round_robin` and watch `api-2` (API Node B Slow/GC, ~115 ms mean).",
        recommendedAction: "Watch `api-2`'s queue depth and active slots versus `api-1` and `api-3` at 120 RPS.",
        observationPrompt:
          "Round Robin keeps sending 1/3 (~40 RPS) to `api-2` even though `api-2` can only drain ~26 RPS, driving p95 well above 120 ms and causing drops.",
      },
      {
        id: "rr-step-2",
        title: "Compare Behavior with Least Connections (Experiment)",
        instruction:
          "Temporarily switch Strategy to `least_connections` at 120 RPS to see how queue-aware routing treats the slow node, then switch back to `round_robin`.",
        recommendedAction: "Toggle `least_connections` briefly, compare p95, then return to `round_robin` for the challenge.",
        observationPrompt:
          "Notice how `round_robin` lacks queue feedback, whereas dynamic strategies automatically starve the slow node.",
      },
      {
        id: "rr-step-3",
        title: "Pass the Round Robin Challenge via Isolation or Load Control",
        instruction:
          "With Strategy fixed to `round_robin`, eliminate the slow-node saturation either by isolating (crashing/draining) the gray-failing `api-2` node so fast nodes carry traffic, or lowering RPS safely.",
        recommendedAction: "Set Strategy = `round_robin`, isolate slow `api-2` (or lower RPS to 60 and inspect), and verify p95 <= 120 ms with <= 2% errors.",
        observationPrompt:
          "Once degraded `api-2` is removed from the Round Robin ring, `api-1` and `api-3` serve 120 RPS at ~20–30 ms p95!",
      },
    ],
    experiments: [
      {
        id: "rr-exp-gray-failure",
        title: "Gray Failure Amplification Under Round Robin",
        hypothesis:
          "At 120 RPS with `round_robin` and all 3 nodes active, the single slow node `api-2` (~115 ms) will saturate its 26 RPS ceiling and push fleet p95 far past 120 ms.",
        controlsToAdjust: ["Strategy -> round_robin", "RPS -> 120"],
        expectedObservation:
          "`api-1` and `api-3` remain under 30% busy, while `api-2` pins at 100% concurrency, fills its queue of 12, drops requests, and spoils p95.",
        takeaway:
          "Round Robin cannot detect gray failures (slow but alive nodes) on its own.",
      },
      {
        id: "rr-exp-isolate-slow-node",
        title: "Remediation: Removing the Degraded Node",
        hypothesis:
          "Taking degraded `api-2` out of service at 120 RPS under `round_robin` will drop steady-state p95 below 50 ms on the two healthy fast nodes.",
        controlsToAdjust: ["Strategy -> round_robin", "RPS -> 120", "Node Crash Toggle -> api-2"],
        expectedObservation:
          "After health checks eject `api-2`, `api-1` and `api-3` each handle 60 RPS (~35% utilization), driving p95 below 40 ms.",
        takeaway:
          "Oddly, losing a degraded node improves cluster latency under Round Robin—which is why outlier detection and latency-aware health checks matter.",
      },
    ],
    challenge: {
      id: "rr-challenge-skew",
      title: "Tame Round Robin Skew Under 120 ms p95",
      prompt:
        "Keep Strategy = `round_robin` and settle at least 25 requests with p95 <= 120 ms and error rate <= 2% (0.02), despite `api-2` running slowly.",
      hints: [
        "Challenge requires `strategy = round_robin`, so do not leave it on `least_connections`.",
        "If all 3 nodes stay up at 120 RPS, `api-2` receives 40 RPS (>26 RPS capacity) and breaks SLA. Either isolate/drain slow `api-2` (wait for steady state) or dial RPS down to 60 and verify!",
      ],
      successMessage:
        "Round Robin SLA achieved! You saw firsthand how a gray-failing node distorts Round Robin and how capacity/isolation restores healthy tail latency.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Traffic Generator",
        role: "Issues requests at uniform rate; experiences wide latency variance whenever 1 in 3 requests hits slow `api-2`.",
        healthyBehavior:
          "Receives fast ~22 ms responses when routed to `api-1` or `api-3`.",
        failureMode:
          "Tail percentiles (p95) explode because 33% of traffic suffers `api-2`'s 115 ms processing plus queue wait.",
        tuningTip:
          "Track per-backend p95 metrics, not just fleet averages, to spot single-node gray failures immediately.",
      },
      {
        nodeId: "lb-primary",
        label: "L7 Load Balancer",
        role: "Cycles `api-1 -> api-2 -> api-3` rigidly under Round Robin without inspecting response times or active queue depths.",
        healthyBehavior:
          "Delivers exact 1:1:1 request distribution across healthy targets with minimal CPU cost.",
        failureMode:
          "Continues feeding 1/3 of all traffic into a degraded node as long as `/healthz` returns 200 OK.",
        tuningTip:
          "Pair Round Robin with passive latency outlier detection or upgrade to Least Connections for unpredictable workloads.",
      },
      {
        nodeId: "api-1",
        label: "API Node A",
        role: "Healthy fast node (3 slots, ~16 ms mean latency) capable of ~185 RPS.",
        healthyBehavior:
          "Sits lightly loaded at 120 RPS cluster load while Round Robin restricts it to 40 RPS.",
        failureMode:
          "Cannot absorb extra work automatically under Round Robin unless `api-2` is marked unhealthy.",
        tuningTip:
          "Notice that fast nodes can sit 75% idle while a single slow sibling drops requests!",
      },
      {
        nodeId: "api-2",
        label: "API Node B (Slow/GC)",
        role: "Degraded node suffering ~115 ms mean processing latency (e.g., noisy neighbor or heavy GC pauses) with 3 slots (~26 RPS ceiling).",
        healthyBehavior:
          "Only stays unqueued when receiving <= ~20 RPS.",
        failureMode:
          "At 120+ RPS under Round Robin (40+ RPS share), its queue saturates completely, causing drops and massive p95 tail spikes.",
        tuningTip:
          "Eject gray-failing nodes from the pool automatically via circuit breaking or passive 5xx/latency outlier detection.",
      },
      {
        nodeId: "api-3",
        label: "API Node C",
        role: "Healthy fast node (3 slots, ~18 ms mean latency) matching `api-1`.",
        healthyBehavior:
          "Completes requests rapidly with near-zero queue backlog.",
        failureMode:
          "Underutilized during `api-2` overload because Round Robin has no awareness of backend speed.",
        tuningTip:
          "If backend instances permanently differ in hardware speed rather than transient GC, use Weighted Round Robin instead.",
      },
    ],
    quiz: [
      {
        id: "rr-q1",
        conceptTag: "round-robin-assumptions",
        question:
          "Under what conditions does plain Round Robin deliver near-optimal load distribution?",
        options: [
          {
            id: "a",
            text: "When all backend servers have identical hardware capacity and requests take roughly uniform processing time.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When one server has 4x more CPU cores than the others.",
            whyWrong: "With asymmetric CPU capacities, unweighted Round Robin overloads small servers while starving large ones.",
          },
          {
            id: "c",
            text: "When request costs range randomly from 2 ms cache hits to 10-second video transcodes.",
            whyWrong: "Highly skewed request durations cause uneven queue pileups under blind cyclic counting.",
          },
          {
            id: "d",
            text: "When users require local in-memory session affinity on a single backend.",
            whyWrong: "Round Robin intentionally rotates across different backends on consecutive requests, breaking local session affinity.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Equal request counts translate to equal server utilization only when backend capacities and per-request work costs are nearly homogeneous.",
      },
      {
        id: "rr-q2",
        conceptTag: "gray-failure-tail-latency",
        question:
          "In a 3-node Round Robin pool, two nodes respond in 15 ms and one degraded node (`api-2`) responds in 115 ms. Why does fleet-wide p95 latency reflect `api-2` rather than the 15 ms fast nodes?",
        options: [
          {
            id: "a",
            text: "33% of all requests still hit `api-2`, easily exceeding the slowest 5% threshold measured by p95.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Round Robin forces `api-1` and `api-3` to wait for `api-2` before replying.",
            whyWrong: "Fast nodes do not synchronize with `api-2`; p95 aggregates all request latencies across the entire fleet.",
          },
          {
            id: "c",
            text: "p95 is defined as the minimum latency of the fastest 5% of requests.",
            whyWrong: "p95 is the 95th percentile (slowest 5% threshold), not the fastest 5%.",
          },
          {
            id: "d",
            text: "Round Robin automatically doubles traffic to the slowest node.",
            whyWrong: "Round Robin sends an equal 1/3 share to every healthy target, not double to the slowest.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Sending 1/3 (33.3%) of requests to a slow node means far more than 5% of responses experience slow execution and queueing, pulling p95 and p99 straight up.",
      },
      {
        id: "rr-q3",
        conceptTag: "capacity-math-rr",
        question:
          "`api-2` has 3 concurrent worker slots and takes ~115 ms per request. What happens when a 3-node Round Robin balancer sends 120 RPS total?",
        options: [
          {
            id: "a",
            text: "`api-2` receives 40 RPS against a ~26 RPS capacity, filling its queue and dropping requests.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`api-2` receives 120 RPS while `api-1` and `api-3` stay completely idle.",
            whyWrong: "Round Robin splits 120 RPS evenly as 40 RPS per node across the 3 healthy targets.",
          },
          {
            id: "c",
            text: "`api-2` scales its capacity up automatically to 120 RPS because Round Robin expects symmetry.",
            whyWrong: "Routing strategy does not alter a server's physical CPU speed or worker concurrency.",
          },
          {
            id: "d",
            text: "All three nodes share one combined FIFO queue inside `api-2`.",
            whyWrong: "Each backend node has its own isolated process and queue.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "3 slots / 0.115 s ≈ 26.1 RPS maximum drain rate. Receiving 1/3 of 120 RPS (40 RPS) exceeds capacity by >50%, saturating `api-2`'s queue.",
      },
      {
        id: "rr-q4",
        conceptTag: "gray-failure",
        question:
          "Why didn't the load balancer's basic `/healthz` check immediately eject slow `api-2`?",
        options: [
          {
            id: "a",
            text: "A slow node can still return HTTP 200 OK to lightweight `/healthz` probes within the probe timeout ('gray failure').",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Health checks are automatically disabled whenever Round Robin is selected.",
            whyWrong: "Round Robin relies on health checks to know which nodes are in the active ring.",
          },
          {
            id: "c",
            text: "Load balancers only run health checks once per week.",
            whyWrong: "Active health checks run on sub-second or few-second intervals (250 ms in this lab).",
          },
          {
            id: "d",
            text: "HTTP 200 OK means a server has infinite queue depth.",
            whyWrong: "200 OK on `/healthz` only signals the process responded; it does not grant infinite capacity.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Gray failures (high latency due to GC, disk contention, or CPU throttling) often pass simple liveness probes. Outlier detection or queue-aware routing is needed to protect tail latency.",
      },
      {
        id: "rr-q5",
        conceptTag: "round-robin-complexity",
        question:
          "What is the per-request routing time complexity of Round Robin inside a load balancer with N healthy backends?",
        options: [
          {
            id: "a",
            text: "O(1) — incrementing a cyclic index modulo N.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "O(N log N) — sorting all backend queues on every request.",
            whyWrong: "Round Robin never inspects or sorts backend queues.",
          },
          {
            id: "c",
            text: "O(N²) — broadcasting each request to all N backends and picking the first.",
            whyWrong: "Broadcasting every request to all backends is hedged/replicated execution, not Round Robin.",
          },
          {
            id: "d",
            text: "O(log K) — binary searching a consistent hash ring of K virtual nodes.",
            whyWrong: "Searching a ring of virtual nodes describes Consistent Hashing, not Round Robin.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Round Robin simply advances a single pointer modulo the active backend count, making it O(1) time and O(1) state.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Homogeneous Kubernetes ClusterIP Services (kube-proxy / IPVS)",
        scenario:
          "Distributing internal microservice REST calls across identical Pods with uniform resource limits (`requests: 2 CPU, 4 GiB`).",
        whyItFits:
          "Identical containers with uniform RPC payloads achieve balanced utilization at near-zero routing overhead.",
      },
      {
        system: "DNS Round Robin for CDN / Edge Entrypoints",
        scenario:
          "Returning multiple A/AAAA records in rotated order to spread initial client connections across regional load-balancer IPs.",
        whyItFits:
          "Stateless DNS servers can rotate IP lists with zero awareness of live backend connection counts.",
      },
    ],
    tradeOffs: {
      pros: [
        "O(1) dispatch overhead with zero per-backend telemetry tracking needed.",
        "Guarantees deterministic, equal request counts across homogeneous backends.",
      ],
      cons: [
        "Blind to server slowdowns, GC pauses, heterogeneous hardware, and variable request cost.",
        "Lacks session or key affinity, reducing local per-node cache hit ratios.",
      ],
      useWhen:
        "Backends run on uniform hardware, request execution times are consistently short, and outlier detection handles slow nodes.",
      avoidWhen:
        "Servers have unequal CPU/RAM sizes (use Weighted Round Robin), requests have high latency variance or GC pauses (use Least Connections), or stateful cache affinity is required (use Consistent Hashing).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Node `api-2` is intentionally configured in a degraded slow-GC state (~115 ms mean) while `api-1` (~16 ms) and `api-3` (~18 ms) are fast.",
        "Traffic arrives steadily and `lb-primary` checks basic liveness without passive latency outlier ejection.",
      ],
      limitations: [
        "Does not model hedged requests or client-side speculative retries that mitigate tail latency in systems like Google Search.",
        "Assumes static service-time distributions rather than periodic short-lived GC spikes that recover on their own.",
      ],
      disclaimer:
        "Simulated gray-failure scenario highlighting why count fairness differs from latency fairness; real proxies often layer passive outlier ejection onto Round Robin.",
    },
    glossaryTermIds: ["tail-latency", "health-check", "horizontal-scaling"],
    references: [
      {
        id: "ref-dean-tail-2013",
        title: "The Tail at Scale",
        source: "Communications of the ACM (Jeffrey Dean & Luiz André Barroso, 2013)",
        kind: "paper",
        note: "Seminal paper explaining how single slow replicas amplify p95/p99 latency and how load-aware routing/hedging counters it.",
      },
      {
        id: "ref-haproxy-rr",
        title: "HAProxy Configuration Manual — Balance Algorithms (`roundrobin`)",
        source: "HAProxy Technologies",
        kind: "documentation",
        note: "Documents static and dynamic Round Robin mechanics and why heterogeneous or long-lived workloads motivate weighted or connection-based strategies.",
      },
    ],
  },

  // =========================================================================
  // 13. Weighted Round Robin
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-13-weighted-round-robin",
    slug: "weighted-round-robin",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 13,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t2-12-round-robin"],
    tags: ["load-balancing", "weighted-round-robin", "heterogeneous-fleet", "canary", "capacity"],
    title: "Weighted Round Robin",
    subtitle: "Proportional traffic scheduling across mixed instance sizes and smooth canary rollouts",
    summary:
      "Learn how Weighted Round Robin aligns traffic shares with unequal server capacities, why naive weighted bursts hurt queues compared to Smooth Weighted Round Robin (SWRR), and how weights enable safe canary deployments.",
    learningObjectives: [
      "Calculate proportional traffic allocation across heterogeneous nodes (e.g., 4:1:1 weights) so utilization equalizes across mixed hardware.",
      "Compare unweighted Round Robin saturation on smaller instances against Weighted Round Robin load matching.",
      "Explain why Smooth Weighted Round Robin (interleaved dispatch) prevents micro-bursts compared to naive sequential block dispatch.",
    ],
    theorySections: [
      {
        id: "wrr-proportional-capacity",
        heading: "Matching Traffic Ratios to Heterogeneous Hardware",
        summary:
          "Weighted Round Robin assigns static weights proportional to server concurrency so small instances are not crushed by equal-share routing.",
        body: "Production fleets are rarely uniform forever. You may mix newer 16-vCPU instances with older 4-vCPU boxes, blend bare-metal hosts with burstable VMs, or send just 5% of traffic to a newly deployed canary instance. In this lab's topology, `api-1` is a Large Node (6 concurrency slots, weight 4), while `api-2` and `api-3` are Small Nodes (2 concurrency slots each, weight 1). Under unweighted Round Robin at 280 RPS, every node receives ~93 RPS—pushing the 2-slot small nodes near saturation (~84% busy) while the 6-slot large node coasts at ~25% utilization! Switching to `weighted_round_robin` (4:1:1) sends 4/6 (~67%) to `api-1` and 1/6 (~16.7%) each to `api-2` and `api-3`, harmonizing utilization and lowering p95 latency.",
        keyPoints: [
          "Weight formula: set node weight proportional to sustainable capacity (e.g., vCPU count or measured max RPS).",
          "At 280 RPS with weights 4:1:1, `api-1` takes ~187 RPS (6 slots) and `api-2`/`api-3` take ~47 RPS each (2 slots).",
          "Also powers safe canary rollouts (e.g., 95:5) and gradual traffic shifting during blue-green migrations.",
        ],
      },
      {
        id: "wrr-smooth-vs-naive",
        heading: "Naive Block Weights vs. Smooth Weighted Round Robin (SWRR)",
        summary:
          "Sending all W requests to one server consecutively creates micro-bursts; Smooth WRR interleaves selections evenly.",
        body: "A naive implementation of Weighted Round Robin with weights `(A=4, B=1, C=1)` dispatches `{A, A, A, A, B, C}`—sending four back-to-back requests to `A` in a tight clump. With large weights like `(50, 10, 10)`, naive WRR fires 50 consecutive requests straight at `A`, creating artificial queue spikes! NGINX and Envoy avoid this using Smooth Weighted Round Robin (SWRR): on each step, every server adds its configured weight to a running `current_weight`, the highest-scoring server is chosen, and total weight is subtracted from its score. For `(4, 1, 1)`, SWRR yields `{A, B, A, C, A, A}` or `{A, A, B, A, C, A}`—spreading dispatches smoothly across time.",
        keyPoints: [
          "Naive WRR bunches consecutive requests onto high-weight nodes, inflating micro-burst queue depth.",
          "Smooth WRR interleaves selections across the cycle while preserving the exact long-run weight ratio.",
          "Limitation: static weights cannot adapt automatically if a high-weight node unexpectedly slows down due to GC or thermal throttling.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "lb-weighted-capacity",
      defaultSeed: 2013,
      initialRps: 160,
      controls: {
        rpsRange: [40, 420, 20],
        presetsRps: [80, 160, 280],
        allowRoutingStrategy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 65,
        maxErrorRate: 0.02,
        requiredStrategy: "weighted_round_robin",
      },
      accentMetricLabel: "Weighted p95 <= 65ms",
    },
    guidedSteps: [
      {
        id: "wrr-step-1",
        title: "Verify Proportional Allocation at 160 RPS",
        instruction:
          "Run the simulation with the default `weighted_round_robin` strategy at 160 RPS and watch `api-1` (Large Node w=4) carry roughly two-thirds of requests.",
        recommendedAction: "Observe active concurrency and request shares across `api-1`, `api-2`, and `api-3`.",
        observationPrompt:
          "Because `api-1` has 6 worker slots and weight 4, it absorbs ~4x the traffic of each 2-slot node while keeping all queues near zero.",
      },
      {
        id: "wrr-step-2",
        title: "Expose Small-Node Bottleneck with Unweighted Round Robin at 280 RPS",
        instruction:
          "Raise traffic to 280 RPS and switch Strategy to `round_robin` to observe what happens when a heterogeneous fleet ignores node sizes.",
        recommendedAction: "Select RPS = 280 and Strategy = `round_robin`; watch `api-2` and `api-3` saturate.",
        observationPrompt:
          "At 280 RPS, unweighted Round Robin pushes ~93 RPS onto 2-slot nodes (~111 RPS ceiling), spiking queue depth and p95 latency while `api-1` stays underloaded.",
      },
      {
        id: "wrr-step-3",
        title: "Restore SLA with Weighted Round Robin at 280 RPS",
        instruction:
          "Switch Strategy back to `weighted_round_robin` at 280 RPS (or 160 RPS) and let at least 25 requests settle.",
        recommendedAction: "Set Strategy = `weighted_round_robin` and verify p95 <= 65 ms with error rate <= 2%.",
        observationPrompt:
          "Traffic shifts proportionally onto `api-1` (~187 RPS vs 375 RPS capacity), relieving `api-2`/`api-3` (~47 RPS each) and dropping p95 under 65 ms!",
      },
    ],
    experiments: [
      {
        id: "wrr-exp-unweighted-vs-weighted",
        title: "Unweighted vs. Weighted Under 280 RPS",
        hypothesis:
          "At 280 RPS, switching from `round_robin` to `weighted_round_robin` (4:1:1) will drop small-node utilization from ~84% down to ~42% and push p95 well below 65 ms.",
        controlsToAdjust: ["RPS Preset -> 280", "Strategy -> round_robin, then weighted_round_robin"],
        expectedObservation:
          "Under `round_robin`, `api-2` and `api-3` queue deeply and spike p95; under `weighted_round_robin`, all three nodes share comfortable utilization below 55%.",
        takeaway:
          "Proportional weighting unlocks the full aggregate capacity of mixed-size fleets.",
      },
      {
        id: "wrr-exp-large-node-loss",
        title: "Losing the High-Weight Node",
        hypothesis:
          "Crashing `api-1` (w=4, 6 slots) at 280 RPS leaves only 4 total slots across `api-2` and `api-3` (~222 RPS max), causing overload even with Weighted Round Robin.",
        controlsToAdjust: ["RPS Preset -> 280", "Node Crash Toggle -> api-1"],
        expectedObservation:
          "When the 60% capacity whale node fails, remaining small nodes cannot carry 280 RPS and start dropping overflow requests.",
        takeaway:
          "Avoid placing >50% of fleet capacity into one giant instance; unbalanced weights amplify single-node blast radius.",
      },
    ],
    challenge: {
      id: "wrr-challenge-proportional",
      title: "Match Heterogeneous Capacity Below 65 ms p95",
      prompt:
        "Run the mixed-capacity fleet using `weighted_round_robin` so at least 25 requests settle with p95 <= 65 ms and error rate <= 2%.",
      hints: [
        "Verify Strategy is set to `weighted_round_robin` and all three nodes are healthy.",
        "Test 280 RPS to prove Weighted Round Robin preserves <= 65 ms p95 even where unweighted Round Robin degrades.",
      ],
      successMessage:
        "Weighted capacity balanced! Smooth proportional routing kept both the 6-slot whale node and 2-slot small nodes inside their latency budgets.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Traffic Generator",
        role: "Sends steady mixed-load traffic (default 160 RPS, peak 280 RPS) toward the heterogeneous fleet.",
        healthyBehavior:
          "Sees consistent sub-65 ms p95 latency regardless of whether requests land on large or small nodes.",
        failureMode:
          "Suffers tail-latency spikes if unweighted routing overloads `api-2` and `api-3`.",
        tuningTip:
          "Test peak traffic presets (`280 RPS`) with both strategies to see the divergence clearly.",
      },
      {
        nodeId: "lb-primary",
        label: "L7 Load Balancer",
        role: "Executes Weighted Round Robin (`4:1:1`) to send 2/3 of requests to `api-1` and 1/6 each to `api-2` and `api-3`.",
        healthyBehavior:
          "Smoothly interleaves high-weight dispatches without sending bursty blocks to `api-1`.",
        failureMode:
          "Static weights do not self-adjust if `api-1` experiences unexpected CPU throttling.",
        tuningTip:
          "Update weights via automated instance metadata (e.g., vCPU count) when running mixed instance families.",
      },
      {
        nodeId: "api-1",
        label: "Large Node (w=4)",
        role: "High-capacity instance with 6 concurrency slots (~16 ms mean, ~375 RPS capacity) configured with weight 4.",
        healthyBehavior:
          "Carries 66.7% of fleet load comfortably around ~50% utilization at 280 RPS.",
        failureMode:
          "Represents a disproportionately large blast radius if crashed because it holds 60% of total cluster slots.",
        tuningTip:
          "Pair high-weight instances with at least one identically sized sibling so losing one doesn't starve smaller peers.",
      },
      {
        nodeId: "api-2",
        label: "API Node B",
        role: "Smaller instance with 2 concurrency slots (~18 ms mean, ~111 RPS capacity) configured with weight 1.",
        healthyBehavior:
          "Stays around ~42% utilization at 280 RPS when limited to 1/6 of traffic (~47 RPS).",
        failureMode:
          "Quickly saturates and overflows under unweighted Round Robin at 280 RPS (~93 RPS).",
        tuningTip:
          "Keep weight proportional to actual measured throughput, not raw RAM size alone.",
      },
      {
        nodeId: "api-3",
        label: "Small Node (w=1)",
        role: "Second smaller instance with 2 concurrency slots (~18 ms mean, ~111 RPS capacity) configured with weight 1.",
        healthyBehavior:
          "Handles its proportional 1/6 slice cleanly with minimal queueing.",
        failureMode:
          "Queues deeply if `api-1` crashes or if weights are misconfigured above `api-3`'s slot ceiling.",
        tuningTip:
          "Small weights (like 1 out of 20) are also great for safe 5% canary deployments of new code.",
      },
    ],
    quiz: [
      {
        id: "wrr-q1",
        conceptTag: "weight-ratio-math",
        question:
          "A load balancer routes 300 RPS across three servers with weights `api-1: 4`, `api-2: 1`, `api-3: 1`. Roughly how many requests per second go to `api-1`?",
        options: [
          {
            id: "a",
            text: "100 RPS",
            whyWrong: "100 RPS would be an unweighted 1/3 split across 3 servers.",
          },
          {
            id: "b",
            text: "200 RPS",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "240 RPS",
            whyWrong: "Total weight is 4 + 1 + 1 = 6, so 4/6 (66.7%) of 300 is 200 RPS, not 80%.",
          },
          {
            id: "d",
            text: "75 RPS",
            whyWrong: "75 RPS corresponds to 1/4 of 300, not 4/6.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Total weight = 4 + 1 + 1 = 6. `api-1` receives 4 / 6 = 2/3 of 300 RPS = 200 RPS, while `api-2` and `api-3` each receive 1/6 = 50 RPS.",
      },
      {
        id: "wrr-q2",
        conceptTag: "smooth-wrr",
        question:
          "Why does NGINX implement Smooth Weighted Round Robin (SWRR) instead of sending W consecutive requests to a server before moving to the next?",
        options: [
          {
            id: "a",
            text: "To interleave dispatches evenly over time and avoid artificial micro-burst queue spikes on high-weight nodes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because TCP drops connections if two consecutive packets go to the same IP address.",
            whyWrong: "TCP routinely sends thousands of consecutive packets to the same IP; the issue is request queueing bursts.",
          },
          {
            id: "c",
            text: "To force all requests onto the lowest-weight node first.",
            whyWrong: "SWRR starts with the highest-weight node and interleaves others smoothly according to cumulative weight.",
          },
          {
            id: "d",
            text: "To eliminate the need for active health checks.",
            whyWrong: "SWRR still requires health checks to skip dead servers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "With weights (50, 1, 1), naive WRR sends 50 requests straight at Server A in a single burst. SWRR spreads Server A's 50 slots smoothly among B and C, keeping queues shallow.",
      },
      {
        id: "wrr-q3",
        conceptTag: "canary-deployment",
        question:
          "Besides mixed instance sizes, what common deployment pattern relies directly on Weighted Round Robin?",
        options: [
          {
            id: "a",
            text: "Canary releases—gradually shifting 1% -> 5% -> 25% -> 100% of live traffic onto a new version.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Encrypting database Write-Ahead Logs at rest.",
            whyWrong: "Disk encryption at rest is a storage-layer concern unrelated to load-balancer traffic weights.",
          },
          {
            id: "c",
            text: "Resolving recursive DNS CNAME chains.",
            whyWrong: "DNS resolution happens before HTTP L7 traffic enters the target pool (though weighted DNS exists separately for region steering).",
          },
          {
            id: "d",
            text: "Compressing JSON responses with Brotli.",
            whyWrong: "Payload compression depends on `Accept-Encoding` headers, not server weights.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Traffic weighting lets operators expose a new software release to a small controlled slice of users and dial weights up or down instantly based on error metrics.",
      },
      {
        id: "wrr-q4",
        conceptTag: "static-weight-limitation",
        question:
          "Suppose `api-1` (weight 4) suddenly suffers a 150 ms GC pause per request while `api-2` (weight 1) stays at 18 ms. How does static Weighted Round Robin behave?",
        options: [
          {
            id: "a",
            text: "It still sends 2/3 of all traffic to `api-1` because weights are static and blind to live latency or active connections.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It automatically sets `api-1`'s weight to 0 within 1 millisecond.",
            whyWrong: "Static WRR does not monitor response latency or dynamically recompute weights on its own.",
          },
          {
            id: "c",
            text: "It transfers `api-1`'s CPU cores over the network to `api-2`.",
            whyWrong: "Hardware CPU cores cannot be transferred across network links.",
          },
          {
            id: "d",
            text: "It switches the cluster into Write-Back caching mode.",
            whyWrong: "Load balancing algorithms do not alter caching write policies.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Static weights only reflect configured capacity, not real-time runtime latency. Handling unexpected runtime slowdowns requires dynamic algorithms like Least Connections or adaptive latency routing.",
      },
      {
        id: "wrr-q5",
        conceptTag: "blast-radius-asymmetry",
        question:
          "Why is relying on one massive weight-8 node plus two weight-1 nodes riskier for availability than running five equal weight-2 nodes?",
        options: [
          {
            id: "a",
            text: "If the single weight-8 node crashes, 80% of cluster capacity vanishes at once, easily overwhelming the remaining 20%.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Load balancers cannot represent weights greater than 5.",
            whyWrong: "Load balancers routinely support integer weights up to hundreds or thousands (e.g., 1–256 in HAProxy).",
          },
          {
            id: "c",
            text: "Five equal nodes consume zero network bandwidth.",
            whyWrong: "All nodes still consume network bandwidth proportional to requests served.",
          },
          {
            id: "d",
            text: "Weighted Round Robin only works with prime-numbered weights.",
            whyWrong: "Weights can be any positive integers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Concentrating capacity into one giant node shrinks the number of failure domains and reintroduces heavy blast radius; keeping instance sizes reasonably balanced preserves safer N+1 headroom.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kubernetes Ingress / Istio VirtualService Traffic Splitting",
        scenario:
          "Shifting 5% of production checkout requests to `v2-canary` pods and 95% to `v1-stable` pods during progressive delivery.",
        whyItFits:
          "Deterministic weighted ratios isolate blast radius during deployments and allow instant rollback to 0%.",
      },
      {
        system: "Mixed Spot / On-Demand EC2 Auto Scaling Fleets",
        scenario:
          "Combining `c6i.4xlarge` (weight 4) and `c6i.xlarge` (weight 1) instances in one target group to optimize spot-market availability.",
        whyItFits:
          "Instance-capacity weighting prevents smaller spot nodes from saturating under equal-count routing.",
      },
    ],
    tradeOffs: {
      pros: [
        "Matches traffic proportionally to heterogeneous hardware capacity with low O(1)/O(log N) proxy overhead.",
        "Enables controlled canary deployments, blue-green traffic ramps, and regional capacity draining.",
      ],
      cons: [
        "Requires manual or automated weight tuning when instance types or workload profiles change.",
        "Static weights remain blind to runtime stalls, GC pauses, and variable per-request execution costs.",
      ],
      useWhen:
        "Running mixed instance sizes, canary rollouts, or gradual migrations where relative capacity ratios are known ahead of time.",
      avoidWhen:
        "Request execution times vary wildly or backends experience unpredictable stalls—where dynamic Least Connections outperforms static weights.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Node capacities (`api-1` = 6 slots, `api-2` = 2 slots, `api-3` = 2 slots) are accurately reflected by configured weights `4:1:1`.",
        "All nodes operate at roughly ~16–18 ms mean latency without gray-failure slowdowns.",
      ],
      limitations: [
        "Does not model dynamic weight adjustments derived from live CPU/latency telemetry (such as Envoy's adaptive concurrency or NGINX Plus `least_time`).",
        "Does not isolate the subtle difference between naive block WRR and Smooth WRR at microsecond packet intervals.",
      ],
      disclaimer:
        "Model illustrates static capacity weighting; production systems often combine weighted pools with dynamic least-requests or outlier ejection.",
    },
    glossaryTermIds: ["horizontal-scaling", "vertical-scaling", "tail-latency", "health-check"],
    references: [
      {
        id: "ref-nginx-swrr",
        title: "NGINX Smooth Weighted Round-Robin Balancing Algorithm",
        source: "NGINX / F5 Documentation & Upstream Commit Spec",
        url: "https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/",
        kind: "documentation",
        note: "Covers weighted upstream server configuration and smooth interleaving across heterogeneous targets.",
      },
      {
        id: "ref-haproxy-wrr",
        title: "HAProxy Configuration Manual — Dynamic Server Weights (`roundrobin`)",
        source: "HAProxy Technologies",
        kind: "documentation",
        note: "Details proportional weight assignment (1–256) and smooth dynamic weight scheduling.",
      },
    ],
  },

  // =========================================================================
  // 14. Least Connections
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-14-least-connections",
    slug: "least-connections",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 14,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t2-12-round-robin"],
    tags: ["load-balancing", "least-connections", "tail-latency", "backpressure", "power-of-two"],
    title: "Least Connections",
    subtitle: "Dynamic load-aware routing that sheds traffic away from slow, GC-stalled backends",
    summary:
      "Discover how Least Connections uses real-time in-flight request counts as an automatic feedback loop—naturally steering traffic away from slow or overloaded nodes without manual weights.",
    learningObjectives: [
      "Explain why active in-flight concurrency is a direct proxy for backend saturation via Little's Law (L = λ × W).",
      "Demonstrate how Least Connections automatically shields a GC-slowed node (`api-2`) and rescues fleet-wide p95 latency.",
      "Understand the O(N) vs. Power of Two Choices (P2C) scaling trade-off in distributed load-balancer fleets.",
    ],
    theorySections: [
      {
        id: "lc-littles-law-feedback",
        heading: "In-Flight Concurrency as a Real-Time Feedback Signal",
        summary:
          "Least Connections tracks active requests per backend and routes new arrivals to whichever server currently holds the fewest.",
        body: "Round Robin and Weighted Round Robin are open-loop algorithms: they push requests forward blindly without checking how fast backends are draining. Least Connections closes that feedback loop. By Little's Law (L = λ × W), a node whose processing time W spikes—say `api-2` stalling from 18 ms to 115 ms due to GC or noisy neighbors—accumulates in-flight requests L much faster than fast peers `api-1` and `api-3`. When the load balancer always picks the healthy node with the lowest active + queued count, requests naturally flow to `api-1` and `api-3` while `api-2` drains its existing work at its own slower pace. No static weights or manual intervention are needed.",
        keyPoints: [
          "Closed-loop feedback: slower nodes hold connections longer -> their active count stays higher -> fewer new requests are sent to them.",
          "Handles both heterogeneous request costs (short reads vs. heavy reports) and transient server slowdowns.",
          "Can be combined with weights (Weighted Least Connections) when servers also differ in hardware size.",
        ],
      },
      {
        id: "lc-p2c-and-failure-trap",
        heading: "Power of Two Choices (P2C) & The Fast-Failure Trap",
        summary:
          "Distributed proxies avoid global O(N) scans via P2C, and guard against routing storms toward crashing nodes that fail instantly.",
        body: "Scanning every backend across 1,000 servers on every request is O(N) and breaks down when multiple independent load balancers lack shared global state—creating 'herd effects' where all LBs rush simultaneously onto whichever node just dropped to 0 connections. Modern proxies like Envoy, Linkerd, and NGINX use the **Power of Two Choices (P2C)**: pick 2 random healthy backends and route to the one with fewer active requests, achieving nearly optimal balance in O(1) time without herd oscillation. Watch out for one subtle trap: if a broken node immediately rejects requests with HTTP 500 in 0.2 ms, its active connections drop to 0 fastest—potentially attracting *more* traffic under naive Least Connections unless paired with passive error/outlier ejection!",
        keyPoints: [
          "Power of Two Choices (Mitzenmacher): sampling just 2 random targets lowers max queue load exponentially vs. pure random.",
          "Fast-failure trap: a node failing instantly with 500s frees slots fastest, so always pair Least Connections with circuit breakers / outlier ejection.",
          "Requires stateful connection/in-flight accounting at the proxy layer (standard in L7 proxies, tricky in stateless DNS).",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "lb-least-connections-tail",
      defaultSeed: 2014,
      initialRps: 180,
      controls: {
        rpsRange: [60, 480, 30],
        presetsRps: [120, 180, 360],
        allowRoutingStrategy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 90,
        maxErrorRate: 0.03,
        requiredStrategy: "least_connections",
      },
      accentMetricLabel: "Tail Shedding <= 90ms",
    },
    guidedSteps: [
      {
        id: "lc-step-1",
        title: "See Least Connections Protect Tail Latency at 180 RPS",
        instruction:
          "Run the simulation at the default 180 RPS with Strategy = `least_connections` and observe traffic distribution across `api-1`, `api-2` (Slow/GC), and `api-3`.",
        recommendedAction: "Let >= 30 requests settle at 180 RPS and inspect active/queued counts on `api-2` vs. `api-1` and `api-3`.",
        observationPrompt:
          "Notice that `api-2` stays busy with only ~1–2 requests at a time while fast `api-1` and `api-3` absorb ~90% of requests, keeping p95 well below 90 ms!",
      },
      {
        id: "lc-step-2",
        title: "Contrast Against Round Robin at 180 RPS",
        instruction:
          "Switch Strategy temporarily to `round_robin` at 180 RPS to observe what happens when the slow node gets forced 60 RPS instead of ~15 RPS.",
        recommendedAction: "Switch to `round_robin`, watch `api-2` overflow and p95 spike past 200 ms, then restore `least_connections`.",
        observationPrompt:
          "The contrast is stark: open-loop Round Robin craters SLA on the exact same hardware that Least Connections handles effortlessly.",
      },
      {
        id: "lc-step-3",
        title: "Push to 360 RPS and Verify Dynamic Headroom",
        instruction:
          "With Strategy = `least_connections`, test 360 RPS to observe how far fast nodes `api-1` and `api-3` carry the cluster.",
        recommendedAction: "Try 360 RPS with `least_connections` and observe how gracefully traffic sheds off `api-2`.",
        observationPrompt:
          "Total fast capacity (~370 RPS across `api-1` and `api-3`) nearly absorbs 360 RPS, whereas Round Robin collapses completely above 80 RPS.",
      },
    ],
    experiments: [
      {
        id: "lc-exp-rr-vs-lc",
        title: "Open-Loop vs. Closed-Loop Tail Shedding",
        hypothesis:
          "At 180 RPS with slow `api-2` (~115 ms), switching from `round_robin` to `least_connections` will drop error rate from >10% to ~0% and reduce p95 below 90 ms.",
        controlsToAdjust: ["RPS -> 180", "Strategy -> round_robin, then least_connections"],
        expectedObservation:
          "Under `round_robin`, `api-2` queues to its 12-slot cap and drops requests; under `least_connections`, `api-2` naturally receives far fewer requests and stops dropping.",
        takeaway:
          "Tracking active connections converts backend latency spikes into automatic backpressure.",
      },
      {
        id: "lc-exp-crash-recovery",
        title: "Crash One Fast Node Under Least Connections",
        hypothesis:
          "Crashing `api-1` while `api-2` is slow at 180 RPS leaves only fast `api-3` (~165 RPS) plus slow `api-2` (~26 RPS), testing the exact limit of the surviving pool.",
        controlsToAdjust: ["RPS -> 180", "Strategy -> least_connections", "Node Crash Toggle -> api-1"],
        expectedObservation:
          "Traffic shifts heavily onto `api-3`, pushing utilization near 95% and raising p95 until `api-1` recovers.",
        takeaway:
          "Least Connections extracts maximum safe throughput from surviving capacity, but still respects total physical concurrency limits.",
      },
    ],
    challenge: {
      id: "lc-challenge-tail",
      title: "Shed Tail Latency Below 90 ms Using Least Connections",
      prompt:
        "Keep Strategy = `least_connections` and settle at least 30 requests with p95 <= 90 ms and error rate <= 3% (0.03) despite `api-2`'s GC slowdown.",
      hints: [
        "Keep Strategy set to `least_connections` and leave `api-1` and `api-3` healthy.",
        "At 180 RPS (the initial preset), `least_connections` automatically routes ~90% of traffic around slow `api-2` and meets the 90 ms p95 target.",
      ],
      successMessage:
        "Tail shedding mastered! Least Connections automatically starved the GC-stalled node and kept p95 safely below 90 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Traffic Generator",
        role: "Sends 180–360 RPS; benefits from low tail latency as the LB avoids congested queues.",
        healthyBehavior:
          "Receives mostly fast ~22 ms responses with occasional ~120 ms completions from `api-2` staying within p95 <= 90 ms.",
        failureMode:
          "Only sees high p95 if fast nodes themselves saturate (e.g., >360 RPS or fast-node crash).",
        tuningTip:
          "Verify both p95 and error rate when testing 360 RPS versus 180 RPS.",
      },
      {
        nodeId: "lb-primary",
        label: "L7 Load Balancer",
        role: "Tracks active in-flight + queued requests per backend and dispatches each new request to the least-loaded healthy node.",
        healthyBehavior:
          "Steers ~90% of requests to `api-1` and `api-3` while `api-2` is busy.",
        failureMode:
          "In multi-LB production clusters without P2C randomization, independent balancers can herd onto the same newly freed backend.",
        tuningTip:
          "Use Power of Two Choices (P2C) + outlier ejection in large multi-proxy deployments.",
      },
      {
        nodeId: "api-1",
        label: "API Node A",
        role: "Healthy fast node (3 slots, ~16 ms mean) that drains slots quickly and repeatedly wins Least Connections tie-breakers.",
        healthyBehavior:
          "Absorbs high RPS smoothly because its 16 ms turnaround frees slots ~7x faster than `api-2`.",
        failureMode:
          "Saturates only when cluster arrival rate exceeds combined fast-node capacity.",
        tuningTip:
          "Keep fast nodes healthy and well-provisioned to give Least Connections room to absorb degraded peers.",
      },
      {
        nodeId: "api-2",
        label: "API Node B (Slow/GC)",
        role: "Degraded node (~115 ms mean) whose long service time holds slots occupied, automatically reducing how often `lb-primary` picks it.",
        healthyBehavior:
          "Receives only ~10–15% of traffic (~15–25 RPS) under Least Connections—staying safely inside its ~26 RPS capacity without overflowing!",
        failureMode:
          "If switched to Round Robin, immediately overloads and drives p95 into hundreds of milliseconds.",
        tuningTip:
          "Notice that Least Connections still keeps `api-2` usefully contributing ~20 RPS without dropping requests.",
      },
      {
        nodeId: "api-3",
        label: "API Node C",
        role: "Healthy fast node (3 slots, ~18 ms mean) sharing the bulk of redirected traffic alongside `api-1`.",
        healthyBehavior:
          "Drains requests rapidly and prevents `api-2`'s slowdown from cascading into user-visible timeouts.",
        failureMode:
          "Overflows only if `api-1` crashes under heavy load.",
        tuningTip:
          "Combine Least Connections with per-node circuit breakers in case a failing node starts returning 500s in <1 ms.",
      },
    ],
    quiz: [
      {
        id: "lc-q1",
        conceptTag: "littles-law-routing",
        question:
          "Why does Least Connections naturally send fewer requests to a slow server (`api-2` at 115 ms) than to a fast server (`api-1` at 16 ms)?",
        options: [
          {
            id: "a",
            text: "Slower servers keep requests in-flight ~7x longer, leaving their active connection count higher so the LB prefers faster servers whose slots free up quickly.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Least Connections runs synthetic benchmarks every millisecond to measure CPU clock speed.",
            whyWrong: "Least Connections simply counts active in-flight connections/requests without running CPU benchmarks.",
          },
          {
            id: "c",
            text: "The slow server sends a TCP RST packet rejecting all connections until `api-1` hits 100%.",
            whyWrong: "The slow server does not reject connections to coordinate routing; the LB chooses based on tracked active counts.",
          },
          {
            id: "d",
            text: "Least Connections permanently blacklists any server that takes longer than 50 ms.",
            whyWrong: "Least Connections still uses `api-2` whenever its active count drops below siblings; it throttles rather than blacklists.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "By Little's Law (L = λ × W), a slower W keeps active concurrency L elevated for the same arrival rate. Choosing the lowest L automatically matches arrival rate λ to each server's drain speed.",
      },
      {
        id: "lc-q2",
        conceptTag: "fast-failure-trap",
        question:
          "A backend server crashes its database pool and begins immediately returning HTTP 500 errors in 0.3 ms. What dangerous side effect occurs under naive Least Connections without outlier ejection?",
        options: [
          {
            id: "a",
            text: "The broken server frees connections fastest, hits 0 active connections immediately, and attracts a flood of failing traffic ('blackhole magnet').",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The broken server's active connections climb to infinity, blocking all traffic to healthy nodes.",
            whyWrong: "Immediate 500 errors close or complete requests in 0.3 ms, driving active count to zero rather than infinity.",
          },
          {
            id: "c",
            text: "Least Connections automatically converts the HTTP 500s into 200 OK cached responses.",
            whyWrong: "Load balancing strategies never fabricate 200 OK responses for backend 500 errors.",
          },
          {
            id: "d",
            text: "Healthy servers immediately shut down to match the failing server.",
            whyWrong: "Healthy nodes keep running normally; the danger is that the LB routes disproportionately to the fast-failing node.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because failed requests finish almost instantaneously, a fast-failing backend looks 'least loaded' to naive connection counting! Outlier detection (ejecting high-5xx backends) prevents this storm.",
      },
      {
        id: "lc-q3",
        conceptTag: "power-of-two-choices",
        question:
          "How does the 'Power of Two Choices' (P2C) algorithm improve upon global Least Connections in large distributed proxy fleets?",
        options: [
          {
            id: "a",
            text: "It samples 2 random healthy nodes and picks the less-loaded one in O(1) time, avoiding O(N) scans and multi-proxy herd effects.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It limits every cluster to at most 2 backend servers total.",
            whyWrong: "P2C works across clusters of hundreds or thousands of servers; 'two' refers to the sample size per request.",
          },
          {
            id: "c",
            text: "It sends every request to 2 servers simultaneously and charges the client twice.",
            whyWrong: "P2C inspects load of 2 candidates and dispatches the request to only 1 winner.",
          },
          {
            id: "d",
            text: "It ignores active connections and picks randomly between the first and last IP.",
            whyWrong: "P2C picks 2 random candidates and explicitly compares their active request counts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Mitzenmacher's Power of Two Choices proves that comparing just two random choices gives exponentially better load balance than pure random while running in O(1) and preventing thundering herds across independent proxies.",
      },
      {
        id: "lc-q4",
        conceptTag: "variable-cost-workloads",
        question:
          "Beyond GC pauses, which application workload benefits most from Least Connections over Round Robin?",
        options: [
          {
            id: "a",
            text: "WebSockets, SSE streams, or mixed APIs where request durations vary widely from 5 ms lookups to 30-second file exports.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Serving identical 1 KB static health-check strings from homogeneous nodes.",
            whyWrong: "Uniform sub-millisecond responses leave almost zero concurrency variance, so simple Round Robin suffices.",
          },
          {
            id: "c",
            text: "Partitioned stateful Redis clusters requiring deterministic key placement.",
            whyWrong: "Key-partitioned caches need Consistent Hashing, not dynamic Least Connections.",
          },
          {
            id: "d",
            text: "Offline batch scripts running on a single host with no load balancer.",
            whyWrong: "Single-host batch jobs have no load-balanced target pool.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Long-lived connections (WebSockets, gRPC streams) and highly variable request durations cause open-loop Round Robin to pile long tasks onto unlucky nodes.",
      },
      {
        id: "lc-q5",
        conceptTag: "weighted-least-connections",
        question:
          "Suppose `api-1` has 8 vCPUs and `api-2` has 2 vCPUs, and both currently have 2 active requests. What happens under unweighted Least Connections vs. Weighted Least Connections?",
        options: [
          {
            id: "a",
            text: "Unweighted treats `2 == 2` as tied, whereas Weighted Least Connections normalizes by weight (`2/8 = 0.25 < 2/2 = 1.0`) and picks `api-1`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Weighted Least Connections refuses to route to `api-1` until `api-2` hits 8 connections.",
            whyWrong: "Normalized load `active / weight` favors `api-1` because `api-1` has higher weight/capacity.",
          },
          {
            id: "c",
            text: "Unweighted Least Connections automatically crashes `api-2`.",
            whyWrong: "It does not crash `api-2`; it simply fails to account for `api-1`'s 4x larger concurrency headroom.",
          },
          {
            id: "d",
            text: "Both algorithms behave identically whenever active counts are equal.",
            whyWrong: "Dividing active connections by capacity weight breaks ties decisively in favor of larger servers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Weighted Least Connections scores each backend by `active_connections / weight`, combining real-time queue feedback with heterogeneous capacity awareness.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Envoy Proxy & Linkerd Service Mesh (`LEAST_REQUEST` / P2C)",
        scenario:
          "Routing latency-sensitive microservice RPCs across pods experiencing noisy neighbors, JIT warmups, or periodic GC pauses.",
        whyItFits:
          "Power-of-Two-Choices least-request routing adapts within milliseconds to backend slowdowns without central coordination.",
      },
      {
        system: "WebSocket & AI Streaming Gateways (HAProxy `leastconn`)",
        scenario:
          "Terminating long-lived SSE/WebSocket connections whose durations range from 5 seconds to 4 hours.",
        whyItFits:
          "New connections always land on the gateway node holding the fewest currently open streams.",
      },
    ],
    tradeOffs: {
      pros: [
        "Automatically adapts to runtime slowdowns, GC pauses, and variable request durations without manual tuning.",
        "Prevents single gray-failing nodes from destroying fleet-wide p95/p99 latency.",
      ],
      cons: [
        "Requires stateful tracking of active in-flight requests inside the load balancer (higher bookkeeping than Round Robin).",
        "Vulnerable to 'fast-failing 500 magnet' bugs unless combined with passive outlier detection.",
      ],
      useWhen:
        "Backends experience variable request costs, GC pauses, noisy cloud neighbors, or hold long-lived streaming/WebSocket connections.",
      avoidWhen:
        "Cache-key affinity is required (use Consistent Hashing), or ultra-simple stateless L4/DNS routing is needed without active connection state.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "A single centralized L7 load balancer has exact real-time visibility into every backend's active + queued request count.",
        "Slow node `api-2` still succeeds on requests (slow 200 OK) rather than fast-failing with immediate 500 errors.",
      ],
      limitations: [
        "Models exact global Least Connections rather than distributed P2C across multiple independent edge proxies.",
        "Does not include a fast-failing 500-storm fault injection mode alongside the slow-GC mode.",
      ],
      disclaimer:
        "Demonstrates closed-loop concurrency balancing against slow backends; in multi-proxy production tiers, use P2C plus passive 5xx outlier ejection.",
    },
    glossaryTermIds: ["tail-latency", "horizontal-scaling", "health-check"],
    references: [
      {
        id: "ref-mitzenmacher-p2c",
        title: "The Power of Two Choices in Randomized Load Balancing",
        source: "IEEE Transactions on Parallel and Distributed Systems (Michael Mitzenmacher, 2001)",
        kind: "paper",
        note: "Proves why sampling 2 random nodes and picking the least loaded dramatically reduces maximum queue length.",
      },
      {
        id: "ref-envoy-least-request",
        title: "Envoy Proxy Documentation — Load Balancing (`LEAST_REQUEST` & P2C)",
        source: "Envoy Proxy (CNCF)",
        kind: "documentation",
        note: "Explains Envoy's O(1) Power-of-Two-Choices least-request balancer and active-request weighting.",
      },
    ],
  },

  // =========================================================================
  // 15. Consistent Hashing
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-15-consistent-hashing",
    slug: "consistent-hashing",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 15,
    order: 7,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    prerequisites: ["t2-11-load-balancer-fundamentals"],
    tags: ["consistent-hashing", "sharding", "partitioning", "virtual-nodes", "caching"],
    title: "Consistent Hashing",
    subtitle: "Hash rings, virtual nodes, and scaling stateful shards with minimal key churn",
    summary:
      "Explore how Consistent Hashing maps both keys and shards onto a 32-bit circular ring so adding or removing a shard moves only ~1/N of keys instead of triggering a catastrophic modulo-N cache stampede.",
    learningObjectives: [
      "Contrast naive `hash(key) % N` partitioning (which remaps ~75–80%+ of keys on resize) against Consistent Hashing's ~1/N minimal movement.",
      "Trace clockwise ring lookup from a key's 32-bit FNV-1a hash to the first virtual node token on `[0, 2^32 - 1]`.",
      "Explain why virtual nodes (vnodes) eliminate hot-shard skew when physical shard counts are small and allow heterogeneous shard weighting.",
    ],
    theorySections: [
      {
        id: "ch-modulo-catastrophe",
        heading: "Why Naive `hash(key) % N` Fails on Cluster Resize",
        summary:
          "Changing N in `hash(key) % N` invalidates almost every key mapping simultaneously, causing mass cache misses and origin overload.",
        body: "Round Robin and Least Connections work great for stateless compute, but stateful caches and sharded stores (like Memcached, Redis Cluster, or Dynamo-style key-value partitions) need the same key `session:42` to land consistently on the same shard—otherwise cache hit ratio collapses. A tempting first idea is `shard = hash(key) % N`. When `N = 3`, everything maps cleanly. Now add a 4th shard (`N = 4`): almost every integer satisfies `(h % 3) != (h % 4)`! Across 120 sample keys, scaling from 3 to 4 shards via naive modulo remaps roughly **75% of all keys** at once. In production, a 75% sudden cache-key reshuffle slams the backing database with a thundering herd of cold misses.",
        keyPoints: [
          "Naive `hash(key) % N` couples key ownership directly to the total shard count N.",
          "Adding or losing 1 shard in a 10-node cluster via modulo N remaps ~90% of keys!",
          "Consistent Hashing decouples key placement from N by arranging shards and keys on a fixed `[0, 2^32 - 1]` ring.",
        ],
      },
      {
        id: "ch-ring-and-vnodes",
        heading: "Circular Ring Lookup & Virtual Nodes (VNodes)",
        summary:
          "Keys walk clockwise to the next shard token on the ring; virtual nodes smooth out uneven arc lengths across shards.",
        body: "Introduced by Karger et al. (1997) and popularized by Amazon Dynamo, Consistent Hashing hashes both shard identifiers and data keys onto the same circular space `[0, 2^32 - 1]` (using FNV-1a or Murmur3). To locate a key's owner, compute `hash(key)` and walk clockwise to the first shard token with `token >= hash(key)` (wrapping around past `2^32 - 1` to the smallest token). When a 4th shard `shard-d` joins, it only steals the clockwise arcs immediately preceding its own tokens—moving roughly `1 / N_new` (~25%) of keys instead of 75%! With only 1 token per physical shard, random hash positions can create huge skew (one shard owning 60% of the ring). Assigning multiple **virtual nodes** (`vnodes >= 16–128` per shard) interleaves tokens around the circle, shrinking `Max Shard Skew` dramatically and letting bigger machines own proportionally more vnodes.",
        keyPoints: [
          "Lookup complexity is O(log(N × V)) using binary search over a sorted array of ring tokens.",
          "Adding 1 shard to a 3-shard ring remaps only ~25% of keys (~1/4) instead of ~75% under naive modulo.",
          "Virtual nodes (`vnodes`) prevent hot shards, smooth rebalancing when a node fails, and enable heterogeneous shard capacity.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "consistent_hash_ring",
      scenarioKey: "consistent-hashing",
      stepLabels: [
        "Ring Placement (0..2^32)",
        "Virtual Nodes Rebalance",
        "Add Shard Minimal Churn",
      ],
      challengeTargetSummary: "Add 4th shard with >= 16 vnodes keeping key movement <= 35%",
      challengeValidationKey: "consistent-hash-scale",
    },
    guidedSteps: [
      {
        id: "ch-step-1",
        title: "Inspect Key Placement and Skew at 1 vs. 8 VNodes",
        instruction:
          "Start with the 3 baseline shards (`shard-a`, `shard-b`, `shard-c`), click `Virtual Nodes/Shard: 1`, and observe `Max Shard Skew` and the per-shard bar chart.",
        recommendedAction: "Click `1` vnode, inspect the shard skew %, then click `8` and `16` to watch skew drop.",
        observationPrompt:
          "With only 1 token per shard, ring arcs are wildly uneven (`Max Shard Skew` spikes). Increasing vnodes to 16 or 32 balances keys cleanly across shards.",
      },
      {
        id: "ch-step-2",
        title: "Probe Deterministic Key Ownership",
        instruction:
          "Type different lookup keys (such as `session:42`, `user:100`, `order:991`) into `Lookup Key` and watch the white ring marker resolve clockwise to its owner shard.",
        recommendedAction: "Test 2–3 keys and note which shard owns `session:42` before adding a shard.",
        observationPrompt:
          "Most keys keep their exact owner shard even after new shards join, unlike modulo hashing.",
      },
      {
        id: "ch-step-3",
        title: "Scale Out to 4 Shards and Compare Movement vs. Naive Modulo",
        instruction:
          "Set `Virtual Nodes/Shard` to `16` or `32` and click `+ Add Shard` to add `shard-d`, then compare `Ring Key Movement` against `Naive mod N Churn`.",
        recommendedAction: "Add `shard-d` with >= 16 vnodes and inspect the two churn percentages.",
        observationPrompt:
          "Naive `mod N` churns ~75% of all 120 keys, whereas Consistent Hashing moves only ~25% (`<= 35%`), preserving ~75% of warm cache state!",
      },
    ],
    experiments: [
      {
        id: "ch-exp-vnode-skew",
        title: "Virtual Nodes vs. Shard Balance",
        hypothesis:
          "Increasing Virtual Nodes/Shard from 1 to 32 across 3 shards will cut `Max Shard Skew` sharply as random arc lengths average out.",
        controlsToAdjust: ["Virtual Nodes/Shard -> 1, then 4, then 16, then 32"],
        expectedObservation:
          "At 1 vnode, one shard grabs a huge disproportionate share of the 120 keys; by 16–32 vnodes, distribution converges close to 33% per shard.",
        takeaway:
          "Virtual nodes are essential whenever physical shard counts are small (under ~50 nodes).",
      },
      {
        id: "ch-exp-churn-comparison",
        title: "3 -> 4 Shards: Consistent Ring vs. Naive Modulo",
        hypothesis:
          "Adding a 4th shard (`shard-d`) with 16+ vnodes will produce <= 35% key movement on the consistent ring while naive `hash % N` churns ~70–80%.",
        controlsToAdjust: ["Virtual Nodes/Shard -> 16", "+ Add Shard -> shard-d"],
        expectedObservation:
          "`Ring Key Movement` stays near ~20–28% (approaching theoretical 1/4 = 25%), while `Naive mod N Churn` jumps past 70%.",
        takeaway:
          "Consistent Hashing turns cluster scaling from a database-melting stampede into a bounded local migration.",
      },
    ],
    challenge: {
      id: "ch-challenge-scale",
      title: "Scale Ring to 4+ Shards with Balanced Low-Churn Distribution",
      prompt:
        "Add at least a 4th shard (`shard-d`) and configure >= 16 virtual nodes per shard so Ring Key Movement stays <= 35%.",
      hints: [
        "Click `+ Add Shard` at least once so 4+ shards (`shard-a`..`shard-d`) are active.",
        "Select `16` or `32` under `Virtual Nodes/Shard` to balance key placement and keep movement <= 35%.",
      ],
      successMessage:
        "Ring scaled cleanly! With 4+ shards and >= 16 vnodes, key churn stayed minimal compared to naive modulo hashing.",
    },
    nodeExplanations: [
      {
        nodeId: "shard-a",
        label: "Shard A",
        role: "First baseline cache/storage shard owning clockwise arcs preceding its `shard-a#<vnode>` tokens on the 32-bit ring.",
        healthyBehavior:
          "Holds roughly `1/N` of keys when enough virtual nodes (16+) are active.",
        failureMode:
          "If `shard-a` fails or is removed, its keys shift clockwise onto `shard-b`/`shard-c` tokens rather than scrambling the whole cluster.",
        tuningTip:
          "Assign more vnodes to `shard-a` only if it genuinely has larger RAM/disk capacity than sibling shards.",
      },
      {
        nodeId: "shard-b",
        label: "Shard B",
        role: "Second baseline shard storing deterministic keys mapped clockwise onto its virtual node positions.",
        healthyBehavior:
          "Maintains ~25% of keys in a balanced 4-shard ring without sudden full-cache invalidations.",
        failureMode:
          "At low vnode counts (e.g., 1), may suffer severe hot-shard imbalance or huge skew.",
        tuningTip:
          "Use `16–128` vnodes in production (Dynamo/Cassandra default up to 16–256 depending on cluster size).",
      },
      {
        nodeId: "shard-c",
        label: "Shard C",
        role: "Third baseline shard participating in consistent partitioning across `[0, 2^32 - 1]`.",
        healthyBehavior:
          "Donates only a small subset of its key arcs when `shard-d` joins the ring.",
        failureMode:
          "Excessively high vnode counts (e.g., 10,000 per node across 1,000 nodes) bloat ring metadata and binary-search memory.",
        tuningTip:
          "Balance vnode count: 16–64 per node gives tight skew control without bloated routing tables.",
      },
      {
        nodeId: "hash-ring",
        label: "Hash Ring (0 .. 2^32 - 1)",
        role: "Circular 32-bit FNV-1a token space sorting all virtual node points and resolving keys clockwise via binary search.",
        healthyBehavior:
          "Resolves any key deterministically in O(log(N × V)) time so every client/proxy agrees on key ownership.",
        failureMode:
          "If different proxies hold stale shard membership lists during scaling, split-brain reads/writes can hit different shards temporarily.",
        tuningTip:
          "Broadcast ring membership updates consistently via a coordinator (etcd/ZooKeeper/gossip) or consistent-hash-with-bounded-loads.",
      },
    ],
    quiz: [
      {
        id: "ch-q1",
        conceptTag: "minimal-key-movement",
        question:
          "You operate a 4-node Memcached cluster and add a 5th node. Roughly what fraction of cached keys must move under Consistent Hashing vs. naive `hash(key) % N`?",
        options: [
          {
            id: "a",
            text: "Consistent Hashing moves ~1/5 (20%) of keys, whereas naive `hash(key) % N` remaps ~80% of keys.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Consistent Hashing moves 80% of keys, whereas naive modulo moves 20%.",
            whyWrong: "The percentages are reversed: naive modulo remaps ~(N-1)/N keys, while consistent hashing moves ~1/N.",
          },
          {
            id: "c",
            text: "Both algorithms move exactly 50% of keys regardless of N.",
            whyWrong: "Neither moves a fixed 50%; naive modulo scales toward 100% churn as N grows while consistent hashing shrinks toward 1/N.",
          },
          {
            id: "d",
            text: "Consistent Hashing moves 0% of keys—none of the existing keys ever land on the 5th node.",
            whyWrong: "If 0% of keys moved, the 5th node would sit completely empty and serve zero keys!",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Consistent Hashing moves only ~1/N_new (~20% for 4 -> 5 nodes) to populate the new shard fairly, sparing the remaining ~80% of warm cache entries.",
      },
      {
        id: "ch-q2",
        conceptTag: "virtual-nodes-purpose",
        question:
          "Why do real systems like Dynamo, Cassandra, and Envoy assign multiple virtual nodes (vnodes) per physical shard instead of placing each shard once on the ring?",
        options: [
          {
            id: "a",
            text: "To reduce key-distribution skew when shard counts are small and spread rebalance load evenly across surviving nodes if one fails.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because 32-bit integers only allow 4 physical servers on a circle without virtual nodes.",
            whyWrong: "A 32-bit ring has 4.29 billion slots; vnodes solve statistical variance/skew, not integer exhaustion.",
          },
          {
            id: "c",
            text: "To replace FNV-1a hashing with Round Robin.",
            whyWrong: "Vnodes still use consistent hashing over ring tokens, not Round Robin.",
          },
          {
            id: "d",
            text: "To guarantee that every key is stored redundantly on all N nodes automatically.",
            whyWrong: "Replication factor is a separate walk-clockwise N-nodes rule; vnodes balance primary ownership.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "With only 1 token per node on a 3-node cluster, random arc spacing routinely leaves one shard holding 50–60% of keys. Multiple vnodes smooth arc lengths and distribute failover recovery across all remaining machines.",
      },
      {
        id: "ch-q3",
        conceptTag: "clockwise-lookup",
        question:
          "On a consistent hash ring `[0, 2^32 - 1]`, a key hashes to `4,290,000,000`, which is larger than every shard token on the ring. Which shard owns the key?",
        options: [
          {
            id: "a",
            text: "The shard owning the smallest token on the ring (wrapping clockwise past `2^32 - 1` back to `0`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The key is dropped with an out-of-bounds hash error.",
            whyWrong: "Hash rings are circular; lookups wrap modulo `2^32` to the first token.",
          },
          {
            id: "c",
            text: "The shard owning the largest token strictly less than the key.",
            whyWrong: "Standard consistent hashing walks clockwise (forward) to the next token, wrapping around to the smallest token—not backward.",
          },
          {
            id: "d",
            text: "The load balancer broadcasts the key to every shard.",
            whyWrong: "Ring ownership is always deterministic and points to one primary token.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because the ring wraps modulo 2^32, any key hashing past the highest token wraps clockwise to `ringPoints[0]` (the smallest hash position).",
      },
      {
        id: "ch-q4",
        conceptTag: "hot-key-limitation",
        question:
          "Even with 128 virtual nodes per shard, a celebrity user key (`profile:celebrity_1`) receives 50,000 RPS while other keys receive 5 RPS. Does Consistent Hashing prevent `shard-b` (its owner) from overloading?",
        options: [
          {
            id: "a",
            text: "No—Consistent Hashing balances key count across shards, not per-key request volume; one hot key still hammers its single owner shard.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—Consistent Hashing automatically splits a single hot key across all vnodes simultaneously.",
            whyWrong: "A deterministic key hashes to one primary ring position, so all requests for that exact key hit the same shard.",
          },
          {
            id: "c",
            text: "Yes—adding a 4th shard cuts traffic to `profile:celebrity_1` by 75% automatically.",
            whyWrong: "Adding shards redistributes ~25% of keys, leaving the single hot key still mapped to one shard.",
          },
          {
            id: "d",
            text: "No—because FNV-1a returns `0` for any string containing an underscore.",
            whyWrong: "FNV-1a hashes arbitrary byte sequences uniformly without special-casing underscores.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Hot keys ('celebrity problem') require secondary mitigations such as key salting (`key#0..k`), local L1 in-process caching, or Google's Consistent Hashing with Bounded Loads.",
      },
      {
        id: "ch-q5",
        conceptTag: "stateful-vs-stateless",
        question:
          "When should you prefer Consistent Hashing over Least Connections in an L7 proxy or distributed router?",
        options: [
          {
            id: "a",
            text: "When routing to partitioned in-memory caches, shard owners, or stateful sticky backends where key affinity maximizes hit ratio.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When all backends are 100% stateless and share zero local cache state.",
            whyWrong: "Stateless backends with no key-specific state gain nothing from key affinity and balance better under Least Connections.",
          },
          {
            id: "c",
            text: "When one single hot key generates 95% of cluster traffic.",
            whyWrong: "Sending 95% of traffic to one shard via key hashing causes immediate meltdown; stateless/replicated caches are needed instead.",
          },
          {
            id: "d",
            text: "When you want every request from the same user to hit a different backend every time.",
            whyWrong: "Consistent Hashing intentionally pins the same key to the same backend consistently.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Consistent Hashing shines for cache sharding (Memcached/Redis/CDN edge routing) and stateful actor partitioning where routing a key consistently to the same shard avoids duplicated state.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Amazon Dynamo & Apache Cassandra",
        scenario:
          "Partitioning petabytes of key-value records across storage nodes using virtual nodes (`num_tokens`) on a consistent ring.",
        whyItFits:
          "Nodes can join or leave clusters with bounded data streaming (~1/N of data) instead of re-sharding the entire database.",
      },
      {
        system: "Discord & Envoy Ring-Hash / Maglev Routing",
        scenario:
          "Routing real-time chat guild events or large in-memory cache shards consistently to the stateful worker owning that guild/key.",
        whyItFits:
          "Maximizes local cache warmth and single-guild state locality while minimizing disruptions during rolling deploys.",
      },
    ],
    tradeOffs: {
      pros: [
        "Adding or removing a shard remaps only ~1/N of keys, preventing cluster-wide cache stampedes.",
        "Virtual nodes achieve tight key-count balance even on small clusters and support capacity-weighted vnode counts.",
      ],
      cons: [
        "Does not protect against skewed 'hot keys'—all traffic for one viral key hits one owner shard.",
        "Requires proxies/clients to maintain synchronized cluster membership to avoid temporary split-brain routing.",
      ],
      useWhen:
        "Partitioning caches, sharded key-value stores, or stateful workers where routing a key consistently to the same shard boosts hit ratios or preserves locality.",
      avoidWhen:
        "Backends are completely stateless (use Least Connections/Round Robin) or traffic is dominated by a single hot key without salting/replication.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Uses deterministic 32-bit FNV-1a hashing (`fnv1a32`) across 120 uniform synthetic keys (`tenant-key:1..120`).",
        "Keys experience equal lookup frequency without simulating skewed Zipfian hot-key traffic.",
      ],
      limitations: [
        "Demonstrates primary shard ownership without modeling replication factor (`R=3` clockwise replica walks) or Consistent Hashing with Bounded Loads.",
        "Does not model physical data-migration bandwidth cost when keys actually move to a newly added shard.",
      ],
      disclaimer:
        "Deterministic ring-topology visualizer built on `fnv1a32`; production storage rings must also handle hinted handoffs, anti-entropy repair, and hot-key protection.",
    },
    glossaryTermIds: ["consistent-hashing", "horizontal-scaling", "cache-hit-ratio"],
    references: [
      {
        id: "ref-karger-1997",
        title: "Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web",
        source: "ACM STOC 1997 (Karger, Lehman, Leighton, Panigrahy, Levine, Lewin)",
        kind: "paper",
        note: "The original paper introducing consistent hashing and proving its ~1/N minimal key movement bound.",
      },
      {
        id: "ref-dynamo-2007",
        title: "Dynamo: Amazon's Highly Available Key-Value Store",
        source: "ACM SOSP 2007 (DeCandia et al.)",
        kind: "paper",
        note: "Detail how virtual nodes on a consistent hash ring eliminate skew and smooth node join/leave rebalancing.",
      },
    ],
  },

  // =========================================================================
  // 16. Auto Scaling
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t2-16-auto-scaling",
    slug: "auto-scaling",
    trackId: "track-02",
    trackSlug: "scaling-and-load-balancing",
    number: 16,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t2-10-horizontal-scaling"],
    tags: ["auto-scaling", "elasticity", "cold-start", "cooldown", "hpa"],
    title: "Auto Scaling",
    subtitle: "Elastic replica sizing, cold-start latency lags, and cooldown windows against thrashing",
    summary:
      "Learn how auto-scaling matches replica count to shifting traffic bursts, why cold starts create a dangerous lag window during spikes, and how target tracking plus cooldown windows prevent oscillatory thrashing.",
    learningObjectives: [
      "Size horizontal replica counts dynamically to absorb traffic surges within target p95 latency budgets.",
      "Explain why provisioning latency (VM boot, container pull, JIT warmup, connection pool pre-warming) creates a cold-start vulnerability gap during sharp bursts.",
      "Design target-tracking metrics, asymmetric cooldowns, and scale-in stabilization windows to avoid capacity oscillation (thrashing).",
    ],
    theorySections: [
      {
        id: "as-elasticity-math",
        heading: "Elastic Capacity & Target-Tracking Policies",
        summary:
          "Auto-scaling adjusts replica count N automatically so utilization stays near a safe target (e.g., 60–70% CPU or bounded concurrency) across diurnal peaks and troughs.",
        body: "Traffic rarely stays flat—e-commerce sites see 5x daytime peaks over 3 AM troughs, and ticket drops trigger sudden 10x bursts. Provisioning permanently for peak wastes huge cloud spend; provisioning for average collapses during spikes. Auto-scalers (like Kubernetes HPA or AWS Auto Scaling) evaluate a scaling formula periodically, such as `desiredReplicas = ceil(currentReplicas * (currentMetric / targetMetric))`. In this lab, each replica has 3 concurrency slots at ~25 ms mean latency (~120 RPS theoretical max, ~90–100 RPS comfortable). At the default 220 RPS burst, 2 replicas (~240 RPS ceiling) run above 90% utilization and spike p95 past 100 ms; scaling out to 3 or 4 replicas lowers per-node utilization into the 45–60% sweet spot and restores p95 <= 85 ms.",
        keyPoints: [
          "Always target 60–70% utilization (not 95%) so existing replicas have buffer headroom while new replicas boot.",
          "Prefer leading indicators (queue depth, RPS per pod, active connections) over lagging 5-minute CPU averages.",
          "Enforce `minReplicas >= 2` across availability zones so scale-in never strips away N+1 fault tolerance.",
        ],
      },
      {
        id: "as-cold-start-and-cooldown",
        heading: "Cold Starts, Cooldown Windows, and Thrashing",
        summary:
          "New instances take seconds to minutes to boot and warm caches; scaling without stabilization cooldowns causes violent oscillation.",
        body: "Auto-scaling is **never instantaneous**. Launching a new replica incurs an infrastructure cold-start delay: scheduler placement, container image pull (or VM boot), application startup, TLS/DB connection pool initialization, JIT compilation, and health-check `healthyThreshold` passes—often 20–90 seconds (or 3–5 minutes for heavy VMs). During that cold-start lag, existing replicas absorb 100% of the spike! Furthermore, if an autoscaler immediately scales out again 10 seconds later because CPU is still high while the previous node hasn't finished booting, it over-provisions wildly—and then scales back in too aggressively once load dips, causing **oscillation (thrashing)**. Production policies enforce asymmetric cooldowns: fast scale-out cooldowns (e.g., 30–60 s), slow scale-in stabilization windows (e.g., 5 minutes), and scheduled/predictive scaling ahead of known events.",
        keyPoints: [
          "Cold-start tax = provisioning time + app boot + JIT/cache warmup + LB health-check admission.",
          "Cooldown / stabilization windows prevent acting on stale utilization metrics before newly launched replicas start serving.",
          "For sudden flash bursts (e.g., Push Notifications or Super Bowl ads), reactive auto-scaling is too slow—use pre-warming or scheduled scaling.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "auto-scaling-cold-start",
      defaultSeed: 2016,
      initialRps: 220,
      controls: {
        rpsRange: [60, 540, 20],
        presetsRps: [100, 220, 400],
        allowAutoScaleReplicas: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 85,
        maxErrorRate: 0.02,
      },
      accentMetricLabel: "Autoscale p95 <= 85ms",
    },
    guidedSteps: [
      {
        id: "as-step-1",
        title: "Diagnose Under-Provisioning at 220 RPS (2 Replicas)",
        instruction:
          "Run the simulation at the default 220 RPS with `Replicas: 2x` and watch `api-1` and `api-2` run near saturation.",
        recommendedAction: "Let ~30 requests run at 220 RPS with 2x replicas and observe queue depth and p95 latency.",
        observationPrompt:
          "At 220 RPS against ~240 RPS combined capacity, utilization sits >90%, driving queues upward and pushing p95 past 85 ms.",
      },
      {
        id: "as-step-2",
        title: "Scale Out to 3x and 4x Replicas",
        instruction:
          "Click `Replicas: 3x` (or `4x`) while keeping traffic at 220 RPS and observe how adding replicas clears the queue.",
        recommendedAction: "Switch Replicas to `3x` or `4x`, let >= 30 requests settle, and check p95 <= 85 ms.",
        observationPrompt:
          "With 3–4 replicas (360–480 RPS capacity), utilization drops below 65%, queues stay near zero, and p95 stabilizes well below 85 ms.",
      },
      {
        id: "as-step-3",
        title: "Test Peak Burst (400 RPS) and Scale-In Risk (1x)",
        instruction:
          "Test `400 RPS` with `4x` replicas, and also test dropping to `1x` at `100 RPS` before spiking back to `220 RPS` to observe overload when scaled in too far.",
        recommendedAction: "Compare 400 RPS at 4x vs. 2x to see fleet saturation ceilings.",
        observationPrompt:
          "Even 4x replicas (~480 RPS max) run tightly at 400 RPS (~83% utilization)—showing why headroom buffers and minimum replica floors matter.",
      },
    ],
    experiments: [
      {
        id: "as-exp-target-headroom",
        title: "Replica Count vs. Saturation Knee",
        hypothesis:
          "Scaling from 2x to 4x replicas at 220 RPS will cut per-node utilization in half and reduce p95 latency well below 85 ms.",
        controlsToAdjust: ["RPS -> 220", "Replicas -> 2x, then 3x, then 4x"],
        expectedObservation:
          "At 2x, queues oscillate high and p95 exceeds 85 ms; at 3x and 4x, queue depth stays minimal and p95 drops below ~50–60 ms.",
        takeaway:
          "Target-tracking autoscalers keep utilization around 60–70% rather than 95% so spikes do not instantly breach p95 SLAs.",
      },
      {
        id: "as-exp-under-provisioned-crash",
        title: "Dangerous Scale-In Floor (`1x` Replica)",
        hypothesis:
          "Scaling down to `1x` replica at 100 RPS leaves zero redundancy; crashing `api-1` or receiving a sudden jump to 220 RPS causes immediate outage.",
        controlsToAdjust: ["Replicas -> 1x", "RPS -> 100, then 220 (or crash api-1)"],
        expectedObservation:
          "1x replica (~120 RPS ceiling) saturates completely at 220 RPS and suffers 100% error rate if `api-1` crashes.",
        takeaway:
          "Production autoscalers must enforce `minReplicas >= 2` across availability zones.",
      },
    ],
    challenge: {
      id: "as-challenge-autoscale",
      title: "Scale Out to Absorb the 220 RPS Burst Within 85 ms p95",
      prompt:
        "Adjust the fleet replica count so at least 30 requests settle at 220+ RPS with p95 <= 85 ms and error rate <= 2% (0.02).",
      hints: [
        "With 2x replicas, total capacity (~240 RPS) is too close to 220 RPS, causing queueing above 85 ms p95.",
        "Use the `Replicas` selector (`3x` or `4x`) to add elastic capacity while keeping all replicas healthy.",
      ],
      successMessage:
        "Autoscaling SLA achieved! Scaling out to 3x–4x replicas dropped utilization into the safe zone and kept p95 below 85 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Burst Traffic",
        role: "Simulates sudden arrival bursts (220–400 RPS) that overwhelm fixed undersized fleets.",
        healthyBehavior:
          "Receives sub-85 ms responses once enough elastic replicas are running.",
        failureMode:
          "Experiences queue-overflow drops during cold-start windows if replicas lag behind sudden traffic jumps.",
        tuningTip:
          "Pair reactive autoscaling with edge rate limiting or graceful load shedding for extreme 10x flash crowds.",
      },
      {
        nodeId: "lb-primary",
        label: "Autoscaling LB",
        role: "Balances load using `least_connections` across the dynamic pool of `api-1`..`api-N` replicas.",
        healthyBehavior:
          "Routes around newly booting or crashed nodes until `healthyThreshold = 2` passes.",
        failureMode:
          "If a newly booted pod enters rotation before its JIT/cache warms up, it can spike p95 unless slow-start warmup is enabled.",
        tuningTip:
          "Configure readiness probes separately from liveness probes so unready booting pods never receive live traffic.",
      },
      {
        nodeId: "api-1",
        label: "Replica 1",
        role: "Baseline persistent replica (3 slots, ~25 ms mean latency, ~120 RPS ceiling).",
        healthyBehavior:
          "Shares steady traffic alongside sibling replicas with low queue wait.",
        failureMode:
          "Becomes an overloaded single point of failure if scale-in shrinks the fleet down to 1x.",
        tuningTip:
          "Set `minReplicas >= 2` (or `>= 3` for multi-AZ) so `api-1` never carries production alone.",
      },
      {
        nodeId: "api-2",
        label: "Replica 2",
        role: "Second baseline replica providing N+1 availability; insufficient alone with `api-1` at 220+ RPS.",
        healthyBehavior:
          "Handles ~73 RPS at 3x or ~55 RPS at 4x comfortably under 220 RPS load.",
        failureMode:
          "At 2x under 220 RPS, runs above 90% utilization where nonlinear queueing breaks the 85 ms p95 budget.",
        tuningTip:
          "Keep target CPU/concurrency thresholds around 60–65% rather than 85–90% to leave cold-start reaction buffer.",
      },
    ],
    quiz: [
      {
        id: "as-q1",
        conceptTag: "cooldown-thrashing",
        question:
          "What failure mode occurs if an autoscaler has zero cooldown / stabilization window and evaluates metrics every 10 seconds while new containers take 45 seconds to boot?",
        options: [
          {
            id: "a",
            text: "Oscillation and over-provisioning ('thrashing'): it keeps launching redundant replicas before the first batch finishes booting, then aggressively terminates them.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The containers boot instantaneously in 0 milliseconds to match the 10-second loop.",
            whyWrong: "Controller polling frequency cannot speed up container image pulls or process initialization.",
          },
          {
            id: "c",
            text: "The load balancer switches from HTTP to UDP automatically.",
            whyWrong: "Autoscaler timing does not change application transport protocols.",
          },
          {
            id: "d",
            text: "Existing replicas double their physical CPU cores automatically.",
            whyWrong: "Horizontal autoscalers add/remove instances; they do not vertically mutate CPU silicon on running hosts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Acting on lagging metrics before prior scaling operations finish booting and absorbing load leads to stacked scale-outs followed by premature scale-ins (thrashing).",
      },
      {
        id: "as-q2",
        conceptTag: "target-utilization-headroom",
        question:
          "Why do production Kubernetes HPA / cloud autoscaling policies typically target ~60–70% CPU or concurrency utilization instead of 95%?",
        options: [
          {
            id: "a",
            text: "Queueing latency rises steeply above ~75–80%, and 30–40% headroom absorbs bursts during the cold-start boot delay of new replicas.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Linux kernels panic immediately whenever CPU usage crosses 75%.",
            whyWrong: "Linux operates fine at 100% CPU; the problem is nonlinear queueing latency and lack of burst headroom.",
          },
          {
            id: "c",
            text: "Load balancers refuse to route to servers above 70% CPU.",
            whyWrong: "Load balancers do not reject healthy servers solely for 70% CPU unless configured with custom load shedding.",
          },
          {
            id: "d",
            text: "Cloud providers charge triple per second above 70% CPU.",
            whyWrong: "Standard VM/container billing is based on allocated instance time, not CPU utilization percentage.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Targeting 60–70% gives existing replicas enough slack to absorb incoming growth while new instances pull images, start up, and pass readiness probes.",
      },
      {
        id: "as-q3",
        conceptTag: "predictive-vs-reactive",
        question:
          "You run a ticketing service expecting a 20x instant traffic spike at 10:00 AM sharp when concert tickets go on sale. Why is purely reactive autoscaling inadequate?",
        options: [
          {
            id: "a",
            text: "Reactive scaling only triggers after the 10:00 AM spike arrives; 60-second cold starts mean the site melts down before new replicas become ready.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Reactive autoscalers only scale downward and never add replicas.",
            whyWrong: "Reactive autoscalers handle both scale-out and scale-in, just too slowly for instantaneous step spikes.",
          },
          {
            id: "c",
            text: "Consistent hashing prevents more than 2 replicas from running before noon.",
            whyWrong: "Stateless web replicas do not use consistent hashing to block replica counts.",
          },
          {
            id: "d",
            text: "Scheduled scaling deletes the database before 10:00 AM.",
            whyWrong: "Scheduled scaling pre-provisions compute capacity ahead of known traffic events.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Known step-function bursts require scheduled or predictive pre-warming 10–15 minutes ahead of time so warmed replicas are already passing health checks at 10:00 AM.",
      },
      {
        id: "as-q4",
        conceptTag: "asymmetric-cooldown",
        question:
          "Why does Kubernetes HPA default to a much longer stabilization window for scale-in (e.g., 5 minutes) than for scale-out (e.g., 0–30 seconds)?",
        options: [
          {
            id: "a",
            text: "Scaling out quickly protects user availability, whereas delaying scale-in avoids dropping warm capacity during brief traffic dips.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Terminating a pod takes 5 minutes of cryptographic verification by DNS.",
            whyWrong: "Pod termination takes seconds (plus graceful drain); the 5-minute window is an intentional hysteresis policy.",
          },
          {
            id: "c",
            text: "Kubernetes forbids scaling out more than once per day.",
            whyWrong: "HPA allows rapid scale-out within seconds/minutes to protect latency SLAs.",
          },
          {
            id: "d",
            text: "Scale-in requires restarting the entire database cluster.",
            whyWrong: "Stateless pod scale-in drains individual app pods without restarting databases.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Availability loss from under-provisioning is far more expensive than paying for a few extra minutes of idle replicas during a short trough.",
      },
      {
        id: "as-q5",
        conceptTag: "hpa-formula",
        question:
          "An HPA policy targets 60% average CPU across a 4-replica fleet currently running at 90% average CPU. What replica count does `ceil(currentReplicas * (currentMetric / targetMetric))` request?",
        options: [
          {
            id: "a",
            text: "5 replicas",
            whyWrong: "4 × (90 / 60) = 4 × 1.5 = 6 replicas, not 5.",
          },
          {
            id: "b",
            text: "6 replicas",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "8 replicas",
            whyWrong: "8 replicas would bring CPU down to 45%, overshooting the 60% target.",
          },
          {
            id: "d",
            text: "2 replicas",
            whyWrong: "Scaling down when current CPU (90%) exceeds target CPU (60%) would worsen overload.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Using the standard target-tracking ratio: `ceil(4 × (90 / 60)) = ceil(6.0) = 6` replicas, bringing average CPU right back to 60%.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kubernetes Horizontal Pod Autoscaler (HPA) + KEDA",
        scenario:
          "Scaling stateless API pods on RPS/concurrency metrics and worker pods on Kafka consumer lag or SQS queue depth.",
        whyItFits:
          "Event-driven queue/RPS metrics trigger scale-out far earlier than lagging OS CPU averages.",
      },
      {
        system: "Streaming & E-Commerce Scheduled + Target-Tracking Fleets (AWS Auto Scaling)",
        scenario:
          "Pre-warming fleets ahead of live sports broadcasts or Prime Day sales, then letting target-tracking handle fine-grained variance.",
        whyItFits:
          "Combines predictive pre-warming (eliminating cold-start gaps) with reactive target-tracking.",
      },
    ],
    tradeOffs: {
      pros: [
        "Matches compute spend dynamically to real traffic curves without manual intervention.",
        "Protects p95 SLAs during unscheduled organic load growth when paired with safe utilization targets.",
      ],
      cons: [
        "Cold-start boot/warmup lag leaves a vulnerability window during sharp, unpredicted step-function spikes.",
        "Poorly tuned thresholds or missing cooldowns trigger expensive thrashing and downstream DB connection storms.",
      ],
      useWhen:
        "Running stateless workloads with predictable diurnal curves or gradual organic traffic growth where 30–90 s scale-out lag is acceptable.",
      avoidWhen:
        "Handling sudden instantaneous 10x+ flash bursts without scheduled pre-warming, or scaling stateful databases that require slow data rebalancing.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Learner manually steps replica count (`1x`–`4x`) to inspect steady-state utilization and latency across discrete fleet sizes.",
        "Each replica provides 3 concurrency slots at ~25 ms mean processing latency without external DB saturation.",
      ],
      limitations: [
        "Does not run a closed-loop timed PID/HPA controller or simulate a 45-second container image-pull cold-start delay on the timeline.",
        "Does not model DB connection-pool exhaustion caused when 40 newly booted pods suddenly open 20 DB sockets each.",
      ],
      disclaimer:
        "Interactive capacity-step model illustrating replica headroom and scaling thresholds; production auto-scaling must also budget for cold-start times, cooldowns, and downstream DB connection limits.",
    },
    glossaryTermIds: ["cooldown-window", "horizontal-scaling", "tail-latency", "health-check"],
    references: [
      {
        id: "ref-k8s-hpa",
        title: "Kubernetes Documentation — Horizontal Pod Autoscaling (Algorithm & Stabilization Window)",
        source: "Cloud Native Computing Foundation (Kubernetes)",
        url: "https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/",
        kind: "documentation",
        note: "Documents the desiredReplicas ratio formula, tolerance bands, and asymmetric scale-down stabilization windows.",
      },
      {
        id: "ref-aws-autoscaling",
        title: "Amazon EC2 Auto Scaling — Target Tracking & Scaling Cooldowns",
        source: "Amazon Web Services",
        kind: "documentation",
        note: "Explains instance warmup periods, health-check grace periods, and preventing scaling oscillation.",
      },
    ],
  },
];
