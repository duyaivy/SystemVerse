import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_05_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 33. Message Queue Fundamentals
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-33-message-queue-fundamentals",
    slug: "message-queue-fundamentals",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 33,
    order: 1,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 16,
    prerequisites: ["t1-01-client-server-architecture"],
    tags: ["messaging", "message-queue", "load-leveling", "async", "decoupling"],
    title: "Message Queue Fundamentals",
    subtitle: "Temporal decoupling and queue-based load leveling for bursty workloads",
    summary:
      "Decouple bursty order producers from fixed-capacity consumer workers using an asynchronous message queue, smoothing traffic spikes into steady downstream database throughput while tolerating worker restarts.",
    learningObjectives: [
      "Explain how a message queue provides temporal decoupling so producers succeed rapidly without waiting for slow downstream side effects.",
      "Demonstrate queue-based load leveling by buffering short traffic bursts inside `order-queue` rather than crashing `worker-pool` or `db-orders`.",
      "Size `worker-pool` concurrency relative to average arrival rate so queued spikes drain smoothly without exceeding timeout budgets or p95 SLOs.",
    ],
    theorySections: [
      {
        id: "mq-temporal-decoupling",
        heading: "Synchronous Coupling vs. Asynchronous Queue Decoupling",
        summary:
          "Putting a durable FIFO buffer between producers and workers converts fragile synchronous RPC chains into resilient asynchronous pipelines.",
        body: "In a naive synchronous checkout path, the API server blocks every client HTTP thread until PDF receipt generation, fraud scoring, and downstream `db-orders` writes all finish. If traffic briefly spikes 2x or a worker restarts, client connections pile up and cascade into 504 timeouts. Inserting `order-queue` breaks that temporal coupling: the producer writes a compact job envelope into the queue in ~3 ms and immediately acknowledges acceptance (`202 Accepted`), while `worker-pool` pulls messages at its own sustainable concurrency.",
        keyPoints: [
          "Producers and consumers no longer need to be online at the exact same millisecond or scale at identical ratios.",
          "Worker crashes pause processing temporarily while messages stay buffered in `order-queue` instead of vanishing mid-HTTP request.",
          "Asynchronous decoupling suits non-blocking side effects (emails, receipts, webhooks, batch indexing) more than strict synchronous reads.",
        ],
      },
      {
        id: "mq-load-leveling-math",
        heading: "Queue-Based Load Leveling and Drain Capacity",
        summary:
          "A queue absorbs bursty arrivals only when average worker drain capacity exceeds average producer arrival rate over time.",
        body: "In the `mq-fundamentals-load-leveling` topology, `client-edge` emits periodic bursts (1.5x base RPS every 900 ms for 250 ms) into `order-queue` (capacity 64). With the default 4 workers each averaging ~24 ms per task (~41.6 tasks/s per worker, or ~166 tasks/s total), a 160 RPS average workload sits right on the edge: bursts push queue depth up and inflate p95 tail latency. Increasing `worker-pool` concurrency above the mean arrival rate gives the system enough headroom to drain burst backlogs before the next spike arrives, keeping p95 latency low and preventing queue overflow.",
        keyPoints: [
          "Queues absorb *transient* bursts; if sustained arrival rate exceeds worker drain rate, queue depth grows until overflow or timeout.",
          "Tail latency (p95) equals queueing wait time plus worker and `db-orders` service time—deep backlogs inflate end-to-end job completion time.",
          "Sizing `worker-pool` also protects `db-orders` (8 concurrent slots) from unbounded burst concurrency.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "mq-fundamentals-load-leveling",
      defaultSeed: 5033,
      initialRps: 160,
      controls: {
        rpsRange: [40, 260, 20],
        presetsRps: [80, 120, 160, 220],
        allowPoolSizing: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 110,
        maxErrorRate: 0.03,
      },
      accentMetricLabel: "Queue Depth & p95",
    },
    guidedSteps: [
      {
        id: "mq-fund-step-1",
        title: "Observe Burst Queueing at Default 4 Workers",
        instruction:
          "Run the simulation at the default 160 RPS with `worker-pool` concurrency = 4 and watch `order-queue` depth oscillate during traffic bursts.",
        recommendedAction:
          "Start the simulation and observe queue depth spikes and p95 end-to-end latency across 20–30 requests.",
        observationPrompt:
          "Notice how `order-queue` buffers the 1.5x burst spikes instead of dropping requests immediately, though 4 workers (~166 RPS max) drain the backlog slowly.",
      },
      {
        id: "mq-fund-step-2",
        title: "Scale Consumer Workers to Add Drain Headroom",
        instruction:
          "Increase `worker-pool` concurrency using the Pool Sizing control (e.g., to 6 or 8 workers) while keeping RPS at 160.",
        recommendedAction:
          "Raise worker pool size to 6–8, reset metrics, and allow at least 30 requests to settle.",
        observationPrompt:
          "Watch queued bursts drain rapidly after each spike, bringing p95 latency cleanly below 110 ms with error rate <= 3%.",
      },
      {
        id: "mq-fund-step-3",
        title: "Test Worker Pool Outage With Queue Buffering",
        instruction:
          "Briefly toggle Node Crash on `worker-pool` (or push RPS to 220 with 4 workers) to observe how queue depth climbs when consumers cannot keep pace.",
        recommendedAction:
          "Crash `worker-pool`, watch `order-queue` absorb messages up to depth 64, then recover `worker-pool` to drain the backlog.",
        observationPrompt:
          "While `worker-pool` is offline, `order-queue` absorbs incoming work up to its bounded capacity before rejecting excess arrivals.",
      },
    ],
    experiments: [
      {
        id: "mq-fund-exp-burst-vs-drain",
        title: "Burst Absorption vs. Sustained Overload",
        hypothesis:
          "At 160 RPS, 4 workers hover near saturation and exhibit high p95 queueing latency, whereas 6–8 workers keep bursts short-lived; pushing RPS to 220 with 4 workers causes sustained queue saturation.",
        controlsToAdjust: [
          "RPS -> 160 vs. 220",
          "Worker Pool Concurrency -> 4 vs. 8",
        ],
        expectedObservation:
          "With 4 workers at 220 RPS, `order-queue` fills toward its 64-message limit and errors/timeouts spike; scaling workers to 8 restores smooth burst drain.",
        takeaway:
          "A queue cannot create infinite capacity—average consumer throughput must strictly exceed average producer throughput.",
      },
      {
        id: "mq-fund-exp-db-shielding",
        title: "Shielding Orders DB From Unbounded Burst Spikes",
        hypothesis:
          "Even when `client-edge` bursts to 240 RPS for 250 ms, `worker-pool` bounds concurrent writes hitting `db-orders` (8 slots).",
        controlsToAdjust: [
          "RPS -> 160",
          "Worker Pool Concurrency -> 6",
        ],
        expectedObservation:
          "`db-orders` maintains steady utilization without crashing under raw burst concurrency because `worker-pool` paces execution.",
        takeaway:
          "Queue-based load leveling protects brittle downstream databases and third-party APIs from sudden arrival spikes.",
      },
    ],
    challenge: {
      id: "mq-fund-challenge",
      title: "Level Bursty Order Traffic Under 110 ms p95",
      prompt:
        "Keep the order pipeline healthy under bursty 160+ RPS load: tune `worker-pool` concurrency so at least 30 messages settle with p95 latency <= 110 ms and error rate <= 3%.",
      hints: [
        "Each worker averages ~24 ms (~41.6 msg/s), so 4 workers saturate right around 166 msg/s during bursts.",
        "Increase Pool Sizing on `worker-pool` to 6 or 8 workers and reset metrics so bursts drain rapidly without exceeding `db-orders` capacity.",
      ],
      successMessage:
        "Load leveling verified! Scaling `worker-pool` headroom kept queue bursts shallow, p95 <= 110 ms, and error rate <= 3%.",
    },
    nodeExplanations: [
      {
        nodeId: "order-queue",
        label: "Order Queue",
        role: "Bounded FIFO buffer (`maxQueueDepth = 64`, `3 ms` enqueue overhead) decoupling bursty producers from downstream worker processing.",
        healthyBehavior:
          "Temporarily swells during 250 ms traffic bursts and drains back toward zero between bursts without dropping messages.",
        failureMode:
          "Fills to capacity (`64`) and rejects incoming jobs when consumer drain rate falls below sustained arrival rate or `worker-pool` crashes.",
        tuningTip:
          "Monitor queue depth and oldest-message age; alert when depth stays elevated across multiple burst cycles.",
      },
      {
        nodeId: "worker-pool",
        label: "Consumer Workers",
        role: "Configurable pool of workers pulling messages from `order-queue` (`~24 ms` mean processing time) and writing results to `db-orders`.",
        healthyBehavior:
          "Drains queued bursts rapidly while pacing concurrent writes safely within `db-orders` limits.",
        failureMode:
          "Under-provisioned concurrency creates growing queue wait latency; crashing the pool halts draining entirely.",
        tuningTip:
          "Provision worker concurrency above mean arrival RPS (for 160 RPS at ~24 ms service time, >= 6 workers provides safe burst headroom).",
      },
      {
        nodeId: "db-orders",
        label: "Orders DB",
        role: "Terminal relational store (`8` concurrent slots, `~10 ms` mean write latency) persisting processed order records.",
        healthyBehavior:
          "Receives smooth, bounded write concurrency from `worker-pool` with predictable sub-15 ms commit times.",
        failureMode:
          "Queueing and write timeouts occur if worker concurrency is raised far beyond `db-orders` slot capacity without DB scaling.",
        tuningTip:
          "Never scale consumer worker count higher than downstream database connection pools can safely serve.",
      },
    ],
    quiz: [
      {
        id: "mq-fund-q1",
        conceptTag: "load-leveling",
        question:
          "An e-commerce checkout API receives 100 orders/sec normally, but flash-sale bursts hit 400 orders/sec for 3 seconds while downstream receipt workers can process 150 orders/sec. How does a message queue prevent dropped orders?",
        options: [
          {
            id: "a",
            text: "It buffers the 3-second excess (~750 messages) in memory/disk so workers drain the spike over the following quiet seconds at 150/sec.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It forces each worker CPU core to execute 400 orders/sec in zero milliseconds.",
            whyWrong: "A queue buffers work; it does not speed up individual worker execution.",
          },
          {
            id: "c",
            text: "It silently deletes every message arriving faster than 150/sec.",
            whyWrong: "Silent deletion violates reliability; load leveling retains burst messages until workers catch up.",
          },
          {
            id: "d",
            text: "It converts asynchronous writes into synchronous blocking TCP handshakes.",
            whyWrong: "Queues decouple producers asynchronously rather than blocking them synchronously.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Queue-based load leveling absorbs short peaks above worker capacity (`(400 - 150) * 3 = 750` queued jobs) and lets workers drain them smoothly during calmer intervals.",
      },
      {
        id: "mq-fund-q2",
        conceptTag: "drain-rate-math",
        question:
          "What happens if producers send a *sustained* 220 messages/sec for 10 minutes into a queue drained by 4 workers averaging 25 ms/message (160 msg/sec max capacity)?",
        options: [
          {
            id: "a",
            text: "Queue depth grows continuously at +60 msg/sec until the bounded queue overflows or messages hit their TTL/timeout.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Queue depth stabilizes around 10 messages permanently.",
            whyWrong: "A queue only stabilizes when drain capacity meets or exceeds average arrival rate.",
          },
          {
            id: "c",
            text: "Worker processing time automatically shrinks from 25 ms to 5 ms.",
            whyWrong: "Contention actually increases or preserves per-task cost rather than shrinking it.",
          },
          {
            id: "d",
            text: "The queue converts itself into a read replica.",
            whyWrong: "Message queues do not turn into database replicas.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "By Little's Law and basic queueing theory, whenever arrival rate exceeds service capacity (`lambda > mu`), queues grow unboundedly until hitting buffer limits or timeouts.",
      },
      {
        id: "mq-fund-q3",
        conceptTag: "temporal-decoupling",
        question:
          "Why does putting `order-queue` before `worker-pool` improve availability during a 15-second rolling restart of consumer workers?",
        options: [
          {
            id: "a",
            text: "Producers keep enqueuing orders successfully (`202 Accepted`) while workers restart, and workers drain the accumulated backlog once back online.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The queue compiles new application binaries during restarts.",
            whyWrong: "Brokers store/forward messages and perform no compilation.",
          },
          {
            id: "c",
            text: "Client browsers execute `db-orders` SQL queries directly during worker restarts.",
            whyWrong: "Exposing internal databases to browsers is insecure and unrelated to queue buffering.",
          },
          {
            id: "d",
            text: "Queues automatically disable all authentication checks.",
            whyWrong: "Security policies remain independent of queue buffering.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Temporal decoupling isolates producer uptime from consumer restarts—as long as the broker remains reachable and queue storage holds the backlog.",
      },
      {
        id: "mq-fund-q4",
        conceptTag: "downstream-protection",
        question:
          "Why is blindly raising `worker-pool` concurrency from 6 to 200 often harmful when all workers write to an 8-slot `db-orders` instance?",
        options: [
          {
            id: "a",
            text: "200 concurrent workers overwhelm `db-orders`'s 8-slot connection limit, shifting queueing and lock contention directly into the database.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Message queues crash whenever more than 10 consumers subscribe.",
            whyWrong: "Brokers handle many consumers; the bottleneck here is the downstream database.",
          },
          {
            id: "c",
            text: "Workers stop reading from the queue if concurrency exceeds 50.",
            whyWrong: "Workers do not automatically self-throttle unless configured to do so.",
          },
          {
            id: "d",
            text: "Increasing worker threads forces FIFO queues to reorder messages alphabetically.",
            whyWrong: "Concurrency affects interleaving, not alphabetical sorting.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Worker pool sizing acts as a concurrency governor for downstream dependencies; matching worker parallelism to database capacity prevents connection exhaustion.",
      },
      {
        id: "mq-fund-q5",
        conceptTag: "use-case-fit",
        question:
          "Which operation is a *poor* candidate for offloading behind an asynchronous message queue without synchronous waiting?",
        options: [
          {
            id: "a",
            text: "Validating a user's password and returning an immediate login JWT token in the HTTP response.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sending a post-signup welcome email and generating an onboarding PDF.",
            whyWrong: "Emails and PDFs are classic background tasks ideal for async queues.",
          },
          {
            id: "c",
            text: "Dispatching outbound webhook notifications to merchant endpoints.",
            whyWrong: "Outbound webhooks are slow/unreliable and should run asynchronously via queues.",
          },
          {
            id: "d",
            text: "Updating search-index documents a few hundred milliseconds after an item edit.",
            whyWrong: "Asynchronous search re-indexing decouples primary writes from search cluster latency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Login authentication requires an immediate synchronous result for the caller; asynchronous queues shine when the caller only needs confirmation that work was accepted.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Shopify / Stripe Checkout Post-Order Pipelines",
        scenario:
          "After charging a card synchronously, checkout enqueues receipt emails, tax ledger exports, and merchant webhooks onto durable worker queues.",
        whyItFits:
          "Keeps buyer checkout latency fast (~150 ms) even during Black Friday spikes while downstream tasks drain smoothly.",
      },
      {
        system: "YouTube / Cloud Video Transcoding Jobs",
        scenario:
          "Video uploads store raw chunks in object storage and push transcoding jobs onto bounded worker queues.",
        whyItFits:
          "Upload APIs respond immediately while GPU/CPU transcoding fleets scale independently to drain queued jobs.",
      },
    ],
    tradeOffs: {
      pros: [
        "Absorbs bursty traffic spikes without over-provisioning downstream databases for peak-only load.",
        "Improves fault isolation so consumer crashes or deploys do not drop in-flight accepted producer requests.",
      ],
      cons: [
        "Adds operational complexity (broker cluster, queue depth monitoring, consumer lag alerts) and eventual consistency for callers.",
        "End-to-end completion latency increases whenever queues accumulate a backlog.",
      ],
      useWhen:
        "Traffic arrives in bursts, downstream work takes tens of milliseconds to minutes, and callers do not need immediate execution results.",
      avoidWhen:
        "Callers require strict synchronous read-after-write responses in the same HTTP round-trip or queue volume exceeds durable retention budgets.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model configures `client-edge` with periodic 1.5x bursts (`250 ms` every `900 ms`), `order-queue` depth `64`, and `worker-pool` normal latency (`mean 24 ms`).",
        "Assumes workers acknowledge messages upon `db-orders` completion without modeling explicit broker disk `fsync` replication.",
      ],
      limitations: [
        "Does not model multi-broker cluster replication, message visibility timeouts, or consumer prefetch windows.",
        "Single `order-queue` FIFO model simplifies real production topologies that separate priority lanes (e.g., transactional vs. bulk).",
      ],
      disclaimer:
        "Educational DES abstraction illustrating load-leveling queueing dynamics; measure real broker latency and disk IOPS under production-shaped bursts.",
    },
    glossaryTermIds: ["message-queue", "tail-latency", "horizontal-scaling"],
    references: [
      {
        id: "ref-azure-queue-load-leveling",
        title: "Queue-Based Load Leveling Pattern",
        source: "Microsoft Azure Architecture Center",
        url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling",
        kind: "documentation",
        note: "Canonical explanation of decoupling bursty producers from downstream services with a buffering queue.",
      },
      {
        id: "ref-eip-ch2",
        title: "Enterprise Integration Patterns — Messaging Systems & Message Channels",
        source: "Gregor Hohpe & Bobby Woolf, Addison-Wesley (2003)",
        kind: "book",
        note: "Foundational patterns covering Point-to-Point Channels, asynchronous decoupling, and competing workers.",
      },
    ],
  },

  // =========================================================================
  // 34. Producer–Consumer Pattern & Backpressure
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-34-producer-consumer-pattern",
    slug: "producer-consumer-pattern",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 34,
    order: 2,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t5-33-message-queue-fundamentals"],
    tags: ["producer-consumer", "backpressure", "bounded-queue", "slow-consumer", "flow-control"],
    title: "Producer–Consumer Pattern",
    subtitle: "Bounded buffers, slow-consumer bottlenecks, and explicit backpressure",
    summary:
      "Examine what happens when fast producers outpace slow consumers across a bounded buffer (`maxQueueDepth = 16`), and tune consumer capacity and arrival rate to contain queue depth without OOM crashes.",
    learningObjectives: [
      "Contrast unbounded buffers (which risk Out-Of-Memory crashes) against bounded queues that enforce explicit backpressure or rejection.",
      "Diagnose how a slow-consumer latency spike immediately backs up `bounded-queue` and triggers producer errors.",
      "Balance producer RPS and `consumer-pool` concurrency to keep steady-state queue depth low (`<= 8`) with near-zero drop rates.",
    ],
    theorySections: [
      {
        id: "pc-bounded-buffers-oom",
        heading: "Why Production Queues Must Be Bounded",
        summary:
          "Unbounded in-memory buffers disguise slow consumers until heap exhaustion crashes the entire broker or application process.",
        body: "When fast producers emit events faster than consumers drain them, an **unbounded** queue silently accumulates megabytes then gigabytes of backlog until the process hits an Out-Of-Memory (OOM) kill—destroying every buffered message at once. A **bounded queue** (like `bounded-queue` with `maxQueueDepth = 16` in this lab) puts a hard ceiling on in-flight backlog. Once full, the queue forces an explicit flow-control decision: either **apply backpressure** (blocking producers, slowing TCP `recv()` windows, or returning `429 Too Many Requests` / `NACK`) or **shed load** according to policy (drop newest, drop oldest).",
        keyPoints: [
          "Bounded buffers convert catastrophic late OOM crashes into immediate, observable backpressure signals.",
          "With `bounded-queue` capped at 16 and default 2 consumers (~90 RPS max at 22 ms/msg), a constant 160 RPS producer overflows the queue within fractions of a second.",
          "Backpressure propagates upstream: `sink-db` slowdown -> `consumer-pool` saturation -> `bounded-queue` full -> `client-edge` throttling/errors.",
        ],
      },
      {
        id: "pc-slow-consumer-mitigation",
        heading: "Slow Consumers, Latency Spikes, and Capacity Matching",
        summary:
          "Even a healthy queue saturates instantly if downstream consumer processing latency spikes without matching concurrency or upstream rate control.",
        body: "In real pipelines, consumers slow down when `sink-db` hits lock contention, GC pauses freeze worker threads, or an external dependency degrades. Notice how `allowLatencySpike` slows `consumer-pool` mean processing time from `22 ms` to `55 ms`: capacity per consumer drops by 2.5x (from ~45 msg/s down to ~18 msg/s). To keep `bounded-queue` depth `<= 8` and error rate `<= 3%`, you must either **scale out `consumer-pool` concurrency** so aggregate drain rate exceeds producer RPS, or **throttle producer RPS** via backpressure until consumers recover.",
        keyPoints: [
          "Consumer drain rate equals `poolConcurrency / meanServiceTimeSec`—doubling latency halves effective throughput.",
          "Reactive Streams, gRPC flow control, and TCP window scaling formalize backpressure by letting consumers pull only as many items (`request(n)`) as they can buffer.",
          "Always pair bounded queues with metrics on `queueDepth`, `dropCount`, and `consumerProcessingMs`.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "mq-producer-consumer-backpressure",
      defaultSeed: 5034,
      initialRps: 160,
      controls: {
        rpsRange: [40, 240, 20],
        presetsRps: [60, 100, 160, 220],
        allowPoolSizing: true,
        allowLatencySpike: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxQueueDepth: 8,
        maxErrorRate: 0.03,
      },
      accentMetricLabel: "Backpressure & Queue Depth",
    },
    guidedSteps: [
      {
        id: "pc-step-1",
        title: "Trigger Bounded-Queue Overflow With Fast Producers",
        instruction:
          "Run the baseline at 160 RPS with `consumer-pool` concurrency = 2 (each consumer handles ~45 msg/s, ~90 msg/s total).",
        recommendedAction:
          "Start the simulation and observe `bounded-queue` quickly hitting depth 16 and rejecting excess messages.",
        observationPrompt:
          "Because 160 RPS > ~90 RPS consumer capacity, `bounded-queue` fills to its cap of 16 and backpressure errors climb sharply.",
      },
      {
        id: "pc-step-2",
        title: "Scale Consumers and/or Throttle Producers to Restore Flow",
        instruction:
          "Increase `consumer-pool` concurrency (e.g., to 6–8 workers) or lower producer RPS (e.g., to 60–100 RPS), then reset metrics and settle 30+ requests.",
        recommendedAction:
          "Raise `consumer-pool` concurrency to 6+ (at 160 RPS) or reduce RPS to 60–80, reset metrics, and verify queue depth <= 8 and error rate <= 3%.",
        observationPrompt:
          "Once aggregate drain capacity comfortably exceeds arrival RPS, `bounded-queue` depth stays low (`<= 8`) with near-zero drops.",
      },
      {
        id: "pc-step-3",
        title: "Inject a Consumer Latency Spike",
        instruction:
          "Toggle the Latency Spike control on `consumer-pool` (raising mean processing from 22 ms to 55 ms) and observe how fast backpressure returns.",
        recommendedAction:
          "Enable Latency Spike, watch queue depth surge toward 16, then either add more consumers or throttle producer RPS to recover.",
        observationPrompt:
          "A 2.5x consumer slowdown collapses worker throughput immediately, proving why bounded queues need both headroom and upstream backpressure.",
      },
    ],
    experiments: [
      {
        id: "pc-exp-capacity-balance",
        title: "Finding the Exact Producer/Consumer Equilibrium",
        hypothesis:
          "At 160 RPS without latency spike, 2 consumers (~90 RPS) overflow `bounded-queue`, 4 consumers (~181 RPS) sit near equilibrium, and 6+ consumers (~272 RPS) keep queue depth well below 8.",
        controlsToAdjust: [
          "RPS -> 160",
          "Consumer Pool Concurrency -> 2 vs. 4 vs. 6",
        ],
        expectedObservation:
          "Queue depth drops from saturated `16` (2 consumers) to small transient fluctuations (4 consumers) to near-zero `0–2` (6 consumers).",
        takeaway:
          "Operating right at 100% consumer utilization still builds queueing spikes from normal variance; aim for <= 70–75% steady-state utilization.",
      },
      {
        id: "pc-exp-slow-consumer-spike",
        title: "Slow-Consumer Backpressure Propagation",
        hypothesis:
          "Enabling the consumer latency spike (55 ms/msg) cuts per-worker capacity from ~45 RPS to ~18 RPS, causing even 6 consumers (~109 RPS) to back up at 160 RPS.",
        controlsToAdjust: [
          "Enable Latency Spike",
          "Compare RPS -> 160 vs. 80 (backpressure throttling)",
        ],
        expectedObservation:
          "Throttling producers down to 80 RPS (simulating upstream backpressure) immediately relieves `bounded-queue` depth without dropping messages.",
        takeaway:
          "When consumers cannot scale fast enough during a downstream slowdown, upstream rate-limiting/backpressure is mandatory to stabilize the buffer.",
      },
    ],
    challenge: {
      id: "pc-challenge-backpressure",
      title: "Stabilize Bounded Queue Depth Under Fast Producers",
      prompt:
        "Eliminate bounded-queue overflow! Tune `consumer-pool` sizing and/or producer RPS so at least 30 messages settle with max queue depth <= 8 and error rate <= 3%.",
      hints: [
        "At default 160 RPS with 2 consumers (`~22 ms` each), arrival rate (~160/s) exceeds drain capacity (~90/s).",
        "Increase Pool Sizing on `consumer-pool` (e.g., 6+ workers) or lower producer RPS (e.g., 60–80 RPS), disable Latency Spike if active, and reset metrics.",
      ],
      successMessage:
        "Backpressure stabilized! Producer arrivals and consumer drain capacity are balanced, keeping `bounded-queue` depth <= 8.",
    },
    nodeExplanations: [
      {
        nodeId: "bounded-queue",
        label: "Bounded Buffer (16)",
        role: "Fixed-capacity ring/FIFO buffer (`maxQueueDepth = 16`, `3 ms` pass-through) connecting fast producers to the consumer pool.",
        healthyBehavior:
          "Holds shallow transient buffers (`0–8` items) while consumers drain continuously without rejecting producers.",
        failureMode:
          "Hits `16/16` capacity whenever consumer drain falls behind producer RPS, forcing rejections or upstream backpressure.",
        tuningTip:
          "Size bounded buffers for short micro-bursts, not multi-minute outages; let full buffers signal upstream throttling early.",
      },
      {
        nodeId: "consumer-pool",
        label: "Consumers",
        role: "Worker pool draining `bounded-queue` (`22 ms` normal mean latency, `55 ms` under Latency Spike) before writing to `sink-db`.",
        healthyBehavior:
          "Maintains aggregate throughput comfortably above producer RPS so the bounded buffer never saturates.",
        failureMode:
          "Slowdowns (GC pauses, CPU throttling, slow dependencies) slash throughput and immediately back up `bounded-queue`.",
        tuningTip:
          "Use pull-based prefetch limits (e.g., `basic.qos(prefetch)` in AMQP or `max.poll.records` in Kafka) so slow workers do not hoard messages.",
      },
      {
        nodeId: "sink-db",
        label: "Storage Sink",
        role: "Terminal persistence target (`8` slots, `6 ms` constant write latency) receiving drained records from `consumer-pool`.",
        healthyBehavior:
          "Ingests steady batched/paced writes from consumers with minimal queueing.",
        failureMode:
          "If storage writes stall in production, backpressure ripples backward through consumers into the bounded queue.",
        tuningTip:
          "Batch multiple drained messages into single bulk inserts where latency SLOs allow, multiplying sink write throughput.",
      },
    ],
    quiz: [
      {
        id: "pc-q1",
        conceptTag: "bounded-vs-unbounded",
        question:
          "Why is an unbounded in-memory producer–consumer queue dangerous in production services?",
        options: [
          {
            id: "a",
            text: "If consumers stall or lag behind producers, memory grows without limit until the JVM/Node/Go process crashes with OOM, losing all buffered work.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Unbounded queues refuse to accept more than one producer connection.",
            whyWrong: "Connection limits are unrelated to queue capacity bounds.",
          },
          {
            id: "c",
            text: "Unbounded queues automatically discard every odd-numbered message.",
            whyWrong: "Unbounded queues retain everything until memory runs out.",
          },
          {
            id: "d",
            text: "Unbounded queues disable CPU scheduling across all cores.",
            whyWrong: "Memory exhaustion, not CPU scheduler disabling, is the core danger.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Bounded buffers fail loudly and predictably (via backpressure or controlled shedding), whereas unbounded buffers hide overload until total OOM collapse.",
      },
      {
        id: "pc-q2",
        conceptTag: "backpressure-definition",
        question:
          "What does *backpressure* mean in a producer–consumer streaming pipeline?",
        options: [
          {
            id: "a",
            text: "A downstream consumer or full bounded buffer signals upstream producers to slow down, pause emission, or shed excess work instead of overflowing.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Consumers push processed database rows backward into the client's browser cache.",
            whyWrong: "Backpressure is a flow-control signal, not reverse data storage.",
          },
          {
            id: "c",
            text: "Producers double their send rate whenever queue depth rises.",
            whyWrong: "Doubling send rate worsens congestion; backpressure slows or limits upstream emission.",
          },
          {
            id: "d",
            text: "Deleting old database tables whenever RAM reaches 50%.",
            whyWrong: "Deleting persisted data is unrelated to pipeline flow control.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Backpressure propagates capacity limits upstream (e.g., via blocking, pull-based demand tokens `request(n)`, TCP zero-window, or HTTP 429) so buffers stay bounded.",
      },
      {
        id: "pc-q3",
        conceptTag: "throughput-math",
        question:
          "Suppose 4 consumers each take 50 ms on average to process one message. What is the maximum steady producer rate this consumer pool can sustain without overflowing `bounded-queue`?",
        options: [
          {
            id: "a",
            text: "80 messages/sec (`4 / 0.050s`), though real deployments target ~60–65 msg/sec to absorb arrival jitter.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "200 messages/sec (`4 * 50`).",
            whyWrong: "Throughput is `concurrency / serviceTimeSec`, not `concurrency * serviceTimeMs`.",
          },
          {
            id: "c",
            text: "20 messages/sec (`1 / 0.050s`).",
            whyWrong: "20 msg/sec is the rate of a single consumer, ignoring the 4 parallel workers.",
          },
          {
            id: "d",
            text: "Infinite messages/sec because queues absorb all load permanently.",
            whyWrong: "Bounded queues overflow whenever sustained arrival exceeds drain rate.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Each worker completes `1 / 0.050 = 20 msg/s`, so 4 workers yield `80 msg/s` theoretical max; variance means steady load must sit safely below `80 msg/s`.",
      },
      {
        id: "pc-q4",
        conceptTag: "prefetch-qos",
        question:
          "In RabbitMQ/AMQP or similar push-based queues, why should consumers configure a bounded prefetch count (e.g., `prefetch = 10`) instead of unbounded prefetch?",
        options: [
          {
            id: "a",
            text: "Unbounded prefetch dumps the entire queue into one fast-reading consumer's local RAM, starving idle workers and causing uneven lag or OOM.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Setting `prefetch = 10` encrypts messages with AES-256 automatically.",
            whyWrong: "Prefetch controls unacknowledged in-flight buffer size, not encryption.",
          },
          {
            id: "c",
            text: "Prefetch converts a bounded queue into a broadcast pub/sub topic.",
            whyWrong: "Prefetch governs per-consumer credit/windowing on a queue.",
          },
          {
            id: "d",
            text: "Unbounded prefetch prevents producers from opening TCP sockets.",
            whyWrong: "Prefetch affects broker-to-consumer delivery, not producer TCP connections.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Bounded prefetch acts as per-consumer pull credit: the broker pauses pushing to a worker once it has `N` unacked messages, routing new work to free workers.",
      },
      {
        id: "pc-q5",
        conceptTag: "overload-policy",
        question:
          "If a real-time metrics ingestion producer cannot block (e.g., in-process telemetry collector) and hits a full bounded queue, which trade-off is standard?",
        options: [
          {
            id: "a",
            text: "Explicitly drop newest or oldest buffered metrics and increment a `dropped_events` counter rather than blocking request threads or OOMing the app.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Block all user-facing checkout HTTP threads indefinitely waiting for telemetry.",
            whyWrong: "Non-critical telemetry must never stall critical user request threads.",
          },
          {
            id: "c",
            text: "Disable queue bounds so RAM grows until the host kernel kills the app.",
            whyWrong: "Crashing the entire service for telemetry overflow is far worse than shedding telemetry.",
          },
          {
            id: "d",
            text: "Send telemetry payloads over DNS TXT lookups.",
            whyWrong: "DNS is not a bulk telemetry ingestion channel.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "When upstream blocking would harm critical latency paths, bounded queues pair with explicit shedding (drop-oldest for freshest state, drop-newest for cheapest reject) plus drop-rate alerting.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Reactive Streams / Akka Streams / Project Reactor",
        scenario:
          "High-throughput JVM event pipelines connect database readers, transformers, and network sinks.",
        whyItFits:
          "Consumers send explicit `request(n)` demand signals upstream so producers never emit faster than downstream sinks can serialize.",
      },
      {
        system: "Go Buffered Channels (`make(chan Job, 64)`) & Worker Pools",
        scenario:
          "API handlers submit background jobs into a bounded channel drained by `N` goroutines.",
        whyItFits:
          "Select blocks with timeout or immediate `default:` drop-with-429 enforce crisp backpressure instead of spawning unbounded goroutines.",
      },
    ],
    tradeOffs: {
      pros: [
        "Protects memory and downstream latency by surfacing overload immediately instead of silently growing multi-gigabyte backlogs.",
        "Makes throughput mismatches measurable via queue saturation and rejection counters.",
      ],
      cons: [
        "Requires choosing an overload policy (block upstream, return 429/retry-after, or shed messages) when buffers fill.",
        "Tightly bounded queues absorb smaller traffic spikes before triggering backpressure.",
      ],
      useWhen:
        "Fast producers feed variable-speed consumers and you need predictable memory footprints and explicit overload behavior.",
      avoidWhen:
        "You explicitly need multi-hour durable disk buffering for offline consumers (use a disk-backed partitioned log or durable broker instead of small in-memory buffers).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model bounds `bounded-queue` at `maxQueueDepth = 16` and drops arrivals cleanly once full without modeling TCP socket backpressure stalls.",
        "Consumer Latency Spike toggles a fixed shift from `22 ms` to `55 ms` mean worker time to demonstrate capacity collapse.",
      ],
      limitations: [
        "Does not simulate disk-spilling brokers (such as Kafka or RabbitMQ lazy queues) that hold gigabytes on NVMe before rejecting producers.",
        "Does not model dynamic auto-scaling lag when spinning up extra consumer containers.",
      ],
      disclaimer:
        "Educational bounded-queue DES model; real systems combine bounded in-memory buffers with pull-based flow control (`request(n)` / `prefetch`) and durable disk logs.",
    },
    glossaryTermIds: ["message-queue", "load-shedding", "tail-latency"],
    references: [
      {
        id: "ref-reactive-streams-spec",
        title: "Reactive Streams Specification (Asynchronous Stream Processing with Non-Blocking Backpressure)",
        source: "Reactive Streams Special Interest Group",
        url: "https://www.reactive-streams.org/",
        kind: "spec",
        note: "Defines formal pull-based demand signaling (`Subscription.request(n)`) between producers and consumers.",
      },
      {
        id: "ref-ferd-backpressure",
        title: "Queues Don't Fix Overload — Backpressure and Load Shedding",
        source: "Fred Hebert / Fred's Systems Notes & AWS Builders' Library",
        kind: "documentation",
        note: "Explains why unbounded queues worsen latency cascades and how bounded buffers enable stability.",
      },
    ],
  },

  // =========================================================================
  // 35. Publish–Subscribe (Pub/Sub)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-35-publish-subscribe",
    slug: "publish-subscribe",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 35,
    order: 3,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 15,
    prerequisites: ["t5-33-message-queue-fundamentals"],
    tags: ["pub-sub", "fan-out", "competing-consumers", "events", "decoupling"],
    title: "Publish–Subscribe (Pub/Sub)",
    subtitle: "Point-to-point competing queues vs. multi-group event fan-out",
    summary:
      "Contrast a single shared competing-consumer queue against topic-based Pub/Sub fan-out where Billing, Inventory, and Analytics subscriber groups each receive every event independently with isolated offsets.",
    learningObjectives: [
      "Distinguish point-to-point competing-consumer queues (1 delivery total per message) from Pub/Sub fan-out (`G` deliveries across `G` subscriber groups).",
      "Explain why adding new downstream consumers in Pub/Sub requires zero code changes in the publishing service.",
      "Identify how independent per-group offsets allow one subscriber group (e.g., Analytics) to replay historical events without disturbing Billing or Inventory.",
    ],
    theorySections: [
      {
        id: "pubsub-competing-vs-fanout",
        heading: "Competing Consumers vs. Independent Subscriber Groups",
        summary:
          "A single work queue splits messages across workers so each job runs once; Pub/Sub broadcasts each event to every subscribed group.",
        body: "When multiple workers poll the same shared queue (`order-tasks-q`), they act as **competing consumers**: message #1 goes to Worker 1, message #2 goes to Worker 2. That scales throughput for *one* logical task, but fails if Billing, Inventory, and Analytics all need to react to every `OrderPlaced` event—because whichever team polls first steals the message from the others. In **Publish–Subscribe (Pub/Sub)**, the publisher emits an event once to a logical topic, and the broker fans out an independent copy (or independent cursor view) to every registered subscriber group (`fanoutAmplification = G`). Within each group, multiple workers can still compete to parallelize that group's workload.",
        keyPoints: [
          "Point-to-point queue: `N` published messages -> `N` total deliveries shared among workers in 1 group.",
          "Pub/Sub with `G` subscriber groups: `N` published messages -> `N * G` total deliveries (`N` per group).",
          "Commands ('ChargeCard') usually fit point-to-point queues; domain events ('OrderPlaced') fit Pub/Sub topics.",
        ],
      },
      {
        id: "pubsub-loose-coupling-replay",
        heading: "Publisher Blindness and Independent Group Offsets",
        summary:
          "Publishers know only the topic contract, while subscriber groups manage their own consumption pace and replay cursors.",
        body: "In synchronous REST or direct point-to-point fan-out, the Checkout service would have to call `billing.post()`, `inventory.post()`, and `analytics.post()` explicitly—creating tight deployment coupling and partial-failure headaches whenever a new team joins. With Pub/Sub, Checkout publishes `OrderPlaced` once to the topic and remains completely unaware of who subscribes. Furthermore, because each subscriber group tracks its own offset/subscription queue independently, Analytics can pause for maintenance or replay from offset 0 to backfill a new dashboard without re-triggering Billing charges.",
        keyPoints: [
          "Onboarding a new Fraud-Detection subscriber group requires zero modifications to the producer.",
          "Each group retains its own offset/cursor, isolating slow subscribers (Analytics batch job) from fast critical ones (Inventory reservation).",
          "Beware fan-out amplification: 10,000 events/sec across 10 groups generates 100,000 downstream deliveries/sec.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "messaging_streaming",
      scenarioKey: "publish-subscribe",
      stepLabels: [
        "Compare Competing Queue",
        "Enable Pub/Sub Fan-Out",
        "Deliver to All Groups",
      ],
      challengeTargetSummary:
        "Switch to Pub/Sub Fan-Out with 3 subscriber groups and deliver a batch",
      challengeValidationKey: "pub-sub-fanout",
    },
    guidedSteps: [
      {
        id: "pubsub-step-1",
        title: "Deliver a Batch in Competing Queue Mode",
        instruction:
          "Keep Topology Mode on `Competing Queue (1 Group)` and click `Publish & Deliver Batch`.",
        recommendedAction:
          "Click Publish & Deliver Batch once with 4 messages and inspect Deliveries / Batch and Fan-Out Amplification.",
        observationPrompt:
          "Only 4 total deliveries occur (1x amplification) across the 3 shared workers—other downstream services miss the event completely.",
      },
      {
        id: "pubsub-step-2",
        title: "Switch Topology Mode to Pub/Sub Fan-Out",
        instruction:
          "Click `Pub/Sub Fan-Out (3 Groups)` to register Billing, Inventory, and Analytics as independent subscriber groups.",
        recommendedAction:
          "Select Pub/Sub Fan-Out (3 Groups) and note the change in Total Consumers and Fan-Out Amplification (3x).",
        observationPrompt:
          "Each of the 3 groups now maintains its own independent offset counter and 2 internal competing workers.",
      },
      {
        id: "pubsub-step-3",
        title: "Publish a Batch and Test Per-Group Replay",
        instruction:
          "Click `Publish & Deliver Batch` in Pub/Sub mode, then test `Replay from Offset 0` on one group (e.g., Analytics).",
        recommendedAction:
          "Deliver the batch (e.g., 4 msgs -> 12 total deliveries) and reset Analytics offset to 0 to verify group isolation.",
        observationPrompt:
          "All 3 groups receive every message (`3x` amplification), and resetting Analytics's offset leaves Billing and Inventory offsets untouched.",
      },
    ],
    experiments: [
      {
        id: "pubsub-exp-amplification",
        title: "Measuring Fan-Out Delivery Amplification",
        hypothesis:
          "Publishing a 12-message batch yields 12 deliveries in Competing Queue mode (`1x`) versus 36 total deliveries in Pub/Sub Fan-Out (`3x`) across Billing, Inventory, and Analytics.",
        controlsToAdjust: [
          "Producer Batch -> 12 msgs",
          "Toggle Competing Queue vs. Pub/Sub Fan-Out -> Publish & Deliver Batch",
        ],
        expectedObservation:
          "Deliveries / Batch jumps from `12` to `36`, demonstrating `G * batchSize` total network/compute work.",
        takeaway:
          "Pub/Sub scales subscriber autonomy cleanly, but capacity planning must account for `fanoutFactor * publishRate` across the broker.",
      },
      {
        id: "pubsub-exp-replay-isolation",
        title: "Independent Group Offset Replay",
        hypothesis:
          "Clicking `Replay from Offset 0` on Analytics resets only Analytics's cursor while Billing and Inventory stay at their committed offsets.",
        controlsToAdjust: [
          "Pub/Sub Fan-Out -> Publish & Deliver Batch",
          "Click Replay from Offset 0 on Analytics Group",
        ],
        expectedObservation:
          "Analytics offset returns to `0` while Billing and Inventory remain at `4` (or `8`/`12`), proving decoupled state progression.",
        takeaway:
          "Per-group offset isolation lets analytics/ML pipelines reprocess historical streams safely without re-running billing side effects.",
      },
    ],
    challenge: {
      id: "pubsub-challenge",
      title: "Enable 3-Group Pub/Sub Fan-Out Delivery",
      prompt:
        "Switch from a single competing queue to Pub/Sub Fan-Out across Billing, Inventory, and Analytics, then publish and deliver a batch so all 3 independent groups advance their offsets.",
      hints: [
        "Click `Pub/Sub Fan-Out (3 Groups)` under Topology Mode.",
        "Click `Publish & Deliver Batch` to deliver the batch at 3x fan-out amplification.",
      ],
      successMessage:
        "Pub/Sub fan-out verified! Billing, Inventory, and Analytics each received the full batch with independent per-group offsets.",
    },
    nodeExplanations: [
      {
        nodeId: "topic-fanout-broker",
        label: "Topic Fan-Out Broker",
        role: "Accepts published events once from producers and replicates/exposes each event independently to every registered subscriber group.",
        healthyBehavior:
          "Delivers every event to all `G` subscriber groups (`G * batchSize` deliveries) without requiring publishers to know subscriber identities.",
        failureMode:
          "Broker storage or outbound network saturates if dozens of subscriber groups attach to high-volume firehose topics without filtering.",
        tuningTip:
          "Use topic filtering (e.g., SNS filter policies or Kafka topic partitioning by domain) so groups only wake up for relevant events.",
      },
      {
        nodeId: "subscriber-group-cursor",
        label: "Subscriber Group & Offset",
        role: "Represents an independent downstream service (Billing, Inventory, Analytics) with its own offset pointer and internal competing workers.",
        healthyBehavior:
          "Processes every event once within the group while scaling internal worker parallelism independently of other groups.",
        failureMode:
          "If a group falls severely behind retention limits (in log brokers) or overflows its per-group queue (in push brokers), older unconsumed events may expire.",
        tuningTip:
          "Monitor lag per subscriber group separately so a stalled analytics consumer alerts without blocking critical billing paths.",
      },
    ],
    quiz: [
      {
        id: "pubsub-q1",
        conceptTag: "competing-vs-pubsub",
        question:
          "Three services—Billing, Inventory, and Analytics—all subscribe to `order-events`. In a single shared competing-consumer queue (no Pub/Sub), what goes wrong?",
        options: [
          {
            id: "a",
            text: "Each message is delivered to only ONE worker across the three services, so Billing might see order #1 while Analytics never receives it.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Each message is delivered 9 times to every service automatically.",
            whyWrong: "Competing consumers split messages 1-of-N rather than broadcasting.",
          },
          {
            id: "c",
            text: "The producer must switch from JSON to SQL stored procedures.",
            whyWrong: "Serialization format does not solve point-to-point vs. broadcast semantics.",
          },
          {
            id: "d",
            text: "Competing queues reject messages whenever more than 1 subscriber exists.",
            whyWrong: "Multiple consumers simply compete for distinct messages from the same stream.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Point-to-point competing queues achieve load sharing for one logical job; Pub/Sub is required whenever multiple independent domains need every event.",
      },
      {
        id: "pubsub-q2",
        conceptTag: "fanout-amplification",
        question:
          "A topic receives 5,000 events/sec and has 4 independent subscriber groups, each running 3 competing workers. How many total event deliveries per second leave the broker?",
        options: [
          {
            id: "a",
            text: "20,000 deliveries/sec (5,000 events/sec x 4 groups; the 3 workers within each group share that group's 5,000/sec).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "60,000 deliveries/sec (5,000 x 4 x 3).",
            whyWrong: "Workers *within* the same subscriber group compete rather than duplicating among themselves.",
          },
          {
            id: "c",
            text: "5,000 deliveries/sec total across all 4 groups.",
            whyWrong: "5,000 total is point-to-point queue behavior, not 4-group Pub/Sub fan-out.",
          },
          {
            id: "d",
            text: "1,250 deliveries/sec per group.",
            whyWrong: "Each group receives the full 5,000 events/sec stream, not 1/4 of it.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Pub/Sub fans out across groups (`4 * 5,000 = 20,000`), while consumers inside each group split that group's 5,000/sec (~1,667/sec per worker).",
      },
      {
        id: "pubsub-q3",
        conceptTag: "publisher-decoupling",
        question:
          "Your product team adds a brand-new `FraudScoring` service that needs every `OrderPlaced` event. With Pub/Sub already in place, what changes in the `Checkout` producer?",
        options: [
          {
            id: "a",
            text: "Nothing in `Checkout` changes—`FraudScoring` simply registers a new subscriber group/queue bound to the `OrderPlaced` topic.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`Checkout` must add a synchronous HTTP call to `FraudScoring` after publishing.",
            whyWrong: "Adding synchronous calls defeats Pub/Sub decoupling.",
          },
          {
            id: "c",
            text: "`Checkout` must duplicate every message manually into a second producer topic.",
            whyWrong: "The broker handles fan-out across subscriber groups automatically.",
          },
          {
            id: "d",
            text: "Billing and Inventory must shut down so FraudScoring can join.",
            whyWrong: "Subscriber groups join and consume independently without stopping existing groups.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Pub/Sub decouples producers from subscriber topology, letting new consumers subscribe to domain events without touching upstream services.",
      },
      {
        id: "pubsub-q4",
        conceptTag: "sns-sqs-pattern",
        question:
          "Why do cloud architectures commonly combine a Pub/Sub topic (like AWS SNS) with per-service durable queues (like AWS SQS) rather than pushing directly to HTTP endpoints?",
        options: [
          {
            id: "a",
            text: "The topic handles 1-to-N fan-out while each per-service queue buffers spikes independently, isolates retries/DLQs, and supports competing workers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP endpoints cannot parse JSON payloads.",
            whyWrong: "HTTP endpoints parse JSON routinely; the issue is buffering, retries, and backpressure.",
          },
          {
            id: "c",
            text: "Putting queues behind a topic eliminates fan-out so only 1 service gets each event.",
            whyWrong: "Each subscribed queue still receives its own copy of every published event.",
          },
          {
            id: "d",
            text: "It removes the need for network connectivity between services.",
            whyWrong: "Services still communicate over the network via the broker.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "The Topic -> Queue -> Worker ('fan-out to queues') pattern marries Pub/Sub broadcasting with per-service load leveling and fault isolation.",
      },
      {
        id: "pubsub-q5",
        conceptTag: "replay-isolation",
        question:
          "Analytics wants to re-read yesterday's events from offset 0 to fix a broken aggregation table. What prevents this replay from double-charging customers in Billing?",
        options: [
          {
            id: "a",
            text: "Analytics maintains its own independent consumer group offset/subscription, so resetting Analytics does not rewind Billing's offset.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Analytics deletes Billing's queue automatically before replaying.",
            whyWrong: "Deleting Billing's queue would drop real orders, not protect them.",
          },
          {
            id: "c",
            text: "Pub/Sub topics automatically erase all financial fields from stored messages.",
            whyWrong: "Brokers deliver intact event payloads to authorized groups.",
          },
          {
            id: "d",
            text: "Producers re-execute customer credit card charges whenever any group resets.",
            whyWrong: "Consumer offset resets are local to the consumer group and never re-invoke producers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Per-group offset isolation ensures one subscriber group's rewind or pause has zero effect on the committed progress of sibling groups.",
      },
    ],
    realWorldUseCases: [
      {
        system: "AWS SNS -> Multiple SQS Queues (Event Fan-Out)",
        scenario:
          "An `OrderCreated` domain event fans out to independent SQS queues owned by Fulfillment, Email Notifications, and Data Warehouse ETL.",
        whyItFits:
          "Combines zero-coupling topic broadcast with per-service buffering, DLQs, and auto-scaled competing consumers.",
      },
      {
        system: "Google Cloud Pub/Sub Multi-Subscription Topics",
        scenario:
          "IoT telemetry streams publish to one topic consumed simultaneously by a real-time anomaly detector and a cold BigQuery archive pipeline.",
        whyItFits:
          "Separate subscriptions maintain independent ack backlogs so archive delays never stall real-time alerts.",
      },
    ],
    tradeOffs: {
      pros: [
        "Decouples publishers completely from downstream consumers, making it trivial to attach new services later.",
        "Isolates consumption pace, retries, and offset replay across independent subscriber groups.",
      ],
      cons: [
        "Fan-out amplification multiplies broker egress and downstream compute (`G * publishRate`).",
        "Distributed event-driven flows are harder to trace and debug end-to-end than single synchronous call stacks.",
      ],
      useWhen:
        "Multiple independent bounded contexts or services need to react to the same domain event at their own pace.",
      avoidWhen:
        "Exactly one worker pool should process each command once (use a competing-consumer queue instead).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational Pub/Sub calculator models symmetric groups (3 groups x 2 consumers in fan-out vs. 1 group x 3 consumers in competing mode).",
        "Assumes lossless in-memory delivery and instant offset updates per delivered batch.",
      ],
      limitations: [
        "Does not simulate per-group message retention expiration, push HTTP webhook backoff, or cross-region topic mirroring.",
        "Real brokers (Kafka consumer groups vs. SNS+SQS vs. Redis Pub/Sub) differ sharply in whether offline subscribers retain missed messages.",
      ],
      disclaimer:
        "Educational model contrasting competing queues vs. Pub/Sub fan-out; check whether a real broker provides durable per-subscription storage (Kafka/SQS) or fire-and-forget memory broadcast (Redis Pub/Sub).",
    },
    glossaryTermIds: ["pub-sub", "message-queue", "consumer-group"],
    references: [
      {
        id: "ref-eip-pubsub",
        title: "Enterprise Integration Patterns — Publish-Subscribe Channel",
        source: "Gregor Hohpe & Bobby Woolf, Addison-Wesley (2003)",
        url: "https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html",
        kind: "book",
        note: "Defines the canonical Publish-Subscribe Channel vs. Point-to-Point Channel distinction.",
      },
      {
        id: "ref-aws-sns-fanout",
        title: "Amazon SNS Fanout Scenarios to Amazon SQS Queues",
        source: "Amazon Web Services Documentation",
        url: "https://docs.aws.amazon.com/sns/latest/dg/sns-common-scenarios.html",
        kind: "documentation",
        note: "Industry-standard reference architecture pairing Pub/Sub topics with per-service durable queues.",
      },
    ],
  },

  // =========================================================================
  // 36. RabbitMQ Routing & Exchanges
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-36-rabbitmq-routing",
    slug: "rabbitmq-routing",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 36,
    order: 4,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t5-35-publish-subscribe"],
    tags: ["rabbitmq", "amqp", "exchanges", "topic-routing", "wildcards"],
    title: "RabbitMQ Routing & Exchanges",
    subtitle: "Direct, Fanout, Topic (* and #), and Headers exchange matching rules",
    summary:
      "Explore how AMQP-style exchanges decouple publishers from queue names by evaluating routing keys and headers against queue bindings across Direct, Fanout, Topic, and Headers modes.",
    learningObjectives: [
      "Explain why AMQP producers publish to an *exchange* with a routing key or headers rather than writing directly to queue names.",
      "Differentiate Direct exact-match routing, Fanout broadcast (ignoring routing keys), Topic dot-delimited wildcard matching (`*` vs. `#`), and Headers matching.",
      "Predict unroutable message behavior when zero queue bindings match an incoming routing key.",
    ],
    theorySections: [
      {
        id: "rmq-exchange-indirection",
        heading: "Exchange Indirection and Binding Rules",
        summary:
          "Exchanges inspect message routing metadata and copy matching messages into zero, one, or many bound queues.",
        body: "In AMQP-style brokers (such as RabbitMQ), producers never publish directly to a destination queue; instead, they publish to an **exchange** along with a `routingKey` (like `order.eu.created`) or metadata `headers`. Queues attach to the exchange via **bindings**. A **Direct** exchange delivers only to queues whose `bindingKey` matches `routingKey` byte-for-byte. A **Fanout** exchange ignores `routingKey` completely and broadcasts a copy to every bound queue. A **Headers** exchange ignores the routing key string and evaluates key-value attributes (`x-match: all` vs. `any`).",
        keyPoints: [
          "If zero bindings match a message (e.g., Direct exchange with `order.eu.created` when bindings are `order.eu.*` and `order.#`), the message is *unroutable* and dropped unless an Alternate Exchange or `mandatory` flag is configured.",
          "Fanout provides fastest pure broadcast routing because it skips routing-key string parsing.",
          "Direct exchanges allow multiple queues to share the exact same binding key for selective multicast.",
        ],
      },
      {
        id: "rmq-topic-wildcards",
        heading: "Topic Exchanges: Dot-Delimited Tokens With `*` and `#`",
        summary:
          "Topic exchanges match dot-separated routing words using `*` for exactly one word and `#` for zero or more words.",
        body: "A **Topic** exchange turns hierarchical dot-separated routing keys (`<domain>.<region>.<event>`, e.g., `order.eu.created`) into flexible selective Pub/Sub. Wildcard `*` matches **exactly one word** between dots, whereas `#` matches **zero or more words**. For example, `order.eu.created` matches both `eu-orders-q` (bound with `order.eu.*`) and `all-orders-q` (bound with `order.#`), while `us-paid-q` (`order.us.paid`) and `*.failed` skip it. By contrast, `payment.failed` matches `*.failed`, whereas `order.eu.failed` would match `order.eu.*`, `order.#`, and NOT `*.failed` because `*.failed` requires exactly two words.",
        keyPoints: [
          "`*` (star) substitutes for strictly 1 dot-delimited word; `order.eu.*` matches `order.eu.created` but NOT `order.eu` or `order.eu.v2.created`.",
          "`#` (hash) substitutes for 0 or more words; `order.#` matches `order`, `order.eu`, and `order.eu.created`.",
          "Routing keys in AMQP are limited to 255 bytes of dot-separated words for compact trie matching.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "messaging_streaming",
      scenarioKey: "rabbitmq-routing",
      stepLabels: [
        "Test Direct Exchange",
        "Compare Fanout",
        "Route Wildcard Topic Key",
      ],
      challengeTargetSummary:
        "Select Topic exchange and route order.eu.created to match both wildcards",
      challengeValidationKey: "rabbitmq-topic-routing",
    },
    guidedSteps: [
      {
        id: "rmq-step-1",
        title: "Observe Exact Match vs. Unroutable on Direct",
        instruction:
          "Start on `DIRECT` exchange: test `order.us.paid` (matches `us-paid-q`), then switch Routing Key to `order.eu.created`.",
        recommendedAction:
          "Click `order.eu.created` while `DIRECT` is active and check the Router Verdict.",
        observationPrompt:
          "Under `DIRECT`, `order.eu.created` becomes Unroutable (0 Queues) because `*` and `#` are treated as literal characters, not wildcards!",
      },
      {
        id: "rmq-step-2",
        title: "Compare Fanout Broadcast Behavior",
        instruction:
          "Switch Exchange Type to `FANOUT` and click through different Routing Keys.",
        recommendedAction:
          "Select `FANOUT` and observe that all 5 queues show ROUTED regardless of routing key.",
        observationPrompt:
          "Fanout ignores routing keys and bindings completely, broadcasting every message to all bound queues.",
      },
      {
        id: "rmq-step-3",
        title: "Route `order.eu.created` With Topic Wildcards",
        instruction:
          "Switch Exchange Type to `TOPIC` and ensure Routing Key `order.eu.created` is selected.",
        recommendedAction:
          "Click `TOPIC` and `order.eu.created`, then verify both `eu-orders-q` (`order.eu.*`) and `all-orders-q` (`order.#`) turn green (`ROUTED`).",
        observationPrompt:
          "Notice how `order.eu.*` matches the 3-word EU order event while `order.#` catches all `order.*` hierarchy depths simultaneously.",
      },
    ],
    experiments: [
      {
        id: "rmq-exp-star-vs-hash",
        title: "Contrast `*.failed` vs. `order.#` Under Topic Mode",
        hypothesis:
          "In `TOPIC` mode, `payment.failed` matches `failed-alerts-q` (`*.failed`) because it has two words, while `order.us.paid` matches both `all-orders-q` (`order.#`) and `us-paid-q` (`order.us.paid`).",
        controlsToAdjust: [
          "Exchange Type -> TOPIC",
          "Test Routing Keys -> payment.failed, order.us.paid, audit.login",
        ],
        expectedObservation:
          "`payment.failed` routes solely to `failed-alerts-q`; `order.us.paid` routes to 2 queues; `audit.login` routes solely to `audit-login-q`.",
        takeaway:
          "Carefully count dot-delimited segments when choosing `*` vs. `#` so future schema additions do not silently turn messages unroutable.",
      },
      {
        id: "rmq-exp-headers-routing",
        title: "Attribute-Based Routing With Headers Exchange",
        hypothesis:
          "Switching to `HEADERS` evaluates key-value attributes (`region=eu, kind=order`) instead of dot-delimited routing keys.",
        controlsToAdjust: [
          "Exchange Type -> HEADERS",
          "Test Message Headers Presets",
        ],
        expectedObservation:
          "`region=eu, kind=order` matches both `eu-orders-q` (requires `region=eu` & `kind=order`) and `all-orders-q` (requires `kind=order`).",
        takeaway:
          "Headers exchanges express multi-attribute predicates cleanly when hierarchy alone cannot capture routing rules, at slightly higher matching cost than direct/topic.",
      },
    ],
    challenge: {
      id: "rmq-challenge-topic",
      title: "Match Dual Topic Wildcards for EU Orders",
      prompt:
        "Configure the AMQP-style router to use a `topic` exchange and route `order.eu.created` so it matches both `eu-orders-q` (`order.eu.*`) and `all-orders-q` (`order.#`).",
      hints: [
        "Click `TOPIC` under Exchange Type (in `DIRECT`, `*` and `#` are literal strings and fail to match).",
        "Select `order.eu.created` under Routing Key.",
      ],
      successMessage:
        "Topic wildcard routing passed! Both `order.eu.*` and `order.#` matched `order.eu.created` cleanly.",
    },
    nodeExplanations: [
      {
        nodeId: "amqp-exchange-router",
        label: "AMQP-Style Exchange Router",
        role: "Stateless routing table evaluating incoming `routingKey` or `headers` against registered queue bindings according to exchange type.",
        healthyBehavior:
          "Routes matching messages deterministically into zero or more bound queues in microseconds without touching message payloads.",
        failureMode:
          "Misconfigured exchange types or typoed binding keys cause messages to become unroutable and disappear silently unless Alternate Exchanges or `mandatory` returns are enabled.",
        tuningTip:
          "Attach an Alternate Exchange (`alternate-exchange`) to catch and log unroutable messages for observability.",
      },
      {
        nodeId: "bound-queue-binding",
        label: "Bound Queue & Binding Key",
        role: "Named queue (`eu-orders-q`, `all-orders-q`, etc.) linked to the exchange by a binding key or header rule.",
        healthyBehavior:
          "Receives copies of every message matching its binding rule while isolating consumer acknowledgment and retries from sibling queues.",
        failureMode:
          "Overly broad wildcard bindings (like `#`) ingest huge volumes of unintended events, overwhelming small consumer pools.",
        tuningTip:
          "Keep binding keys as specific as business logic permits and enforce bounded queue lengths (`x-max-length`) or DLQs.",
      },
    ],
    quiz: [
      {
        id: "rmq-q1",
        conceptTag: "topic-wildcards",
        question:
          "On a Topic exchange, which routing keys match the binding pattern `orders.*.created`?",
        options: [
          {
            id: "a",
            text: "`orders.eu.created` and `orders.us.created` (exactly one word between `orders` and `created`), but NOT `orders.created` or `orders.eu.v2.created`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Every routing key starting with `orders.`, including `orders.eu.v2.created`.",
            whyWrong: "`*` matches strictly one word; `#` is required for zero or more words.",
          },
          {
            id: "c",
            text: "Only the literal string `orders.*.created`.",
            whyWrong: "Literal matching happens on Direct exchanges; Topic exchanges interpret `*` as a single-word wildcard.",
          },
          {
            id: "d",
            text: "`orders.created` only.",
            whyWrong: "`*` requires one non-empty word between the dots, not zero words.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "In AMQP topic routing, `*` matches exactly one dot-separated word while `#` matches zero or more words.",
      },
      {
        id: "rmq-q2",
        conceptTag: "direct-vs-topic",
        question:
          "A developer binds a queue with `order.#` to a **Direct** exchange and publishes a message with routing key `order.eu.created`. What happens?",
        options: [
          {
            id: "a",
            text: "The message does NOT match because Direct exchanges compare binding keys literally (`'order.#' !== 'order.eu.created'`); the message is unroutable.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The queue receives the message because `#` always works on every exchange type.",
            whyWrong: "Wildcards (`*`, `#`) are evaluated only by Topic exchanges.",
          },
          {
            id: "c",
            text: "The broker automatically upgrades the exchange from Direct to Topic.",
            whyWrong: "Exchanges keep their declared type and never auto-mutate.",
          },
          {
            id: "d",
            text: "All queues bound to the broker receive a copy regardless of binding key.",
            whyWrong: "That describes a Fanout exchange, not a Direct exchange.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Direct exchanges perform strict equality on the routing key string; wildcards only take effect on Topic exchanges.",
      },
      {
        id: "rmq-q3",
        conceptTag: "fanout-exchange",
        question:
          "When should you choose a **Fanout** exchange instead of a **Topic** exchange?",
        options: [
          {
            id: "a",
            text: "When every bound queue must receive 100% of messages published to the exchange and routing-key filtering is unnecessary.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When messages need complex multi-attribute header matching (`region=eu AND tier=vip`).",
            whyWrong: "Multi-attribute matching belongs to Headers exchanges, not Fanout.",
          },
          {
            id: "c",
            text: "When only one competing worker out of five should ever receive each event.",
            whyWrong: "Fanout copies to every bound queue; competing workers share a single queue.",
          },
          {
            id: "d",
            text: "When you want zero-word wildcard matching via `#`.",
            whyWrong: "Fanout ignores routing keys entirely.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Fanout exchanges broadcast unconditionally to all bound queues with minimal routing CPU overhead.",
      },
      {
        id: "rmq-q4",
        conceptTag: "unroutable-messages",
        question:
          "What is the default behavior if a message published to an exchange matches zero queue bindings and no `mandatory` flag or Alternate Exchange is configured?",
        options: [
          {
            id: "a",
            text: "The exchange silently drops/discards the unroutable message because exchanges do not store messages themselves.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The exchange holds the message forever until a queue binds next week.",
            whyWrong: "Exchanges are stateless routers; only queues buffer messages.",
          },
          {
            id: "c",
            text: "The broker crashes and restarts all Erlang nodes.",
            whyWrong: "Unroutable messages are normal under AMQP rules and do not crash the broker.",
          },
          {
            id: "d",
            text: "The message is redirected to DNS.",
            whyWrong: "Brokers never redirect messages to DNS.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Exchanges route rather than store; without an `alternate-exchange` or `mandatory` publisher return, unroutable messages are discarded immediately.",
      },
      {
        id: "rmq-q5",
        conceptTag: "hash-wildcard",
        question:
          "Which routing keys match the Topic binding `order.#`?",
        options: [
          {
            id: "a",
            text: "`order`, `order.created`, and `order.eu.v2.created` (zero or more words after `order`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Only `order.created` (strictly one extra word).",
            whyWrong: "Strictly one extra word describes `order.*`, whereas `#` matches zero or more words.",
          },
          {
            id: "c",
            text: "Only `payment.order.created`.",
            whyWrong: "`order.#` anchors at the beginning word `order`.",
          },
          {
            id: "d",
            text: "Only messages with `x-match: any` HTTP headers.",
            whyWrong: "`x-match` belongs to Headers exchanges, not Topic routing keys.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "In AMQP Topic matching, `#` matches zero or more dot-delimited words, making `order.#` match `order` itself as well as multi-segment keys like `order.eu.v2.created`.",
      },
    ],
    realWorldUseCases: [
      {
        system: "RabbitMQ Multi-Region Order & Notification Bus",
        scenario:
          "Order events carry keys like `order.eu.created` or `order.us.refunded` into a Topic exchange.",
        whyItFits:
          "Regional warehouses subscribe to `order.eu.*`, global fraud subscribes to `order.#`, and alert monitors bind `*.failed` with zero producer changes.",
      },
      {
        system: "Telemetry & Audit Log Routing",
        scenario:
          "Services emit `audit.auth.login` and `audit.billing.refund` logs to a central exchange.",
        whyItFits:
          "Compliance archives bind `audit.#` while security teams bind `audit.auth.*` to trigger immediate anomaly alerts.",
      },
    ],
    tradeOffs: {
      pros: [
        "Rich broker-side routing decouples producers from knowing queue topologies or downstream teams.",
        "Supports exact, broadcast, hierarchical wildcard, and header-based filtering natively in one model.",
      ],
      cons: [
        "Complex wildcard/header bindings add CPU matching overhead at very high message rates compared to raw partitioned logs.",
        "RabbitMQ queues historically pop messages on ack rather than keeping a long-retention replayable log (aside from newer RabbitMQ Streams).",
      ],
      useWhen:
        "You need flexible per-message routing rules, selective multicast, priority queues, or complex AMQP task workflows.",
      avoidWhen:
        "You need multi-terabyte immutable event retention, millions of events/sec throughput, and arbitrary consumer offset replay (prefer partitioned logs).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational AMQP routing approximation—NOT a real RabbitMQ Erlang/OTP broker—implementing Direct, Fanout, Topic (`*`, `#`), and Headers matching against 5 fixed queue bindings.",
        "Assumes `Headers` mode uses `x-match: all` (`matchAllHeaders: true`) across preset message attributes.",
      ],
      limitations: [
        "Does not simulate Erlang actor mailboxes, publisher confirms, `mandatory` unroutable returns, Alternate Exchanges, or AMQP 0-9-1 TCP frame encoding.",
        "Does not model actual queue storage, consumer prefetch (`basic.qos`), or Quorum Queue Raft replication.",
      ],
      disclaimer:
        "This visualizer is a deterministic educational AMQP exchange-routing approximation, not a real RabbitMQ Erlang broker; verify production routing tables and alternate-exchange policies on a real broker.",
    },
    glossaryTermIds: ["pub-sub", "message-queue"],
    references: [
      {
        id: "ref-rmq-tutorials-topics",
        title: "RabbitMQ Tutorials — Exchanges, Bindings, and Topics",
        source: "RabbitMQ / Broadcom Documentation",
        url: "https://www.rabbitmq.com/tutorials/tutorial-five-python",
        kind: "documentation",
        note: "Authoritative guide to Direct, Fanout, and Topic (`*` and `#`) exchange routing semantics.",
      },
      {
        id: "ref-amqp-091-spec",
        title: "AMQP 0-9-1 Model Explained (Exchanges, Bindings, Queues)",
        source: "RabbitMQ / AMQP Working Group",
        url: "https://www.rabbitmq.com/tutorials/amqp-concepts",
        kind: "spec",
        note: "Formal specification of exchange types, binding matching, and unroutable message behavior.",
      },
    ],
  },

  // =========================================================================
  // 37. Kafka Partitions & Ordering
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-37-kafka-partitions",
    slug: "kafka-partitions",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 37,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t5-35-publish-subscribe"],
    tags: ["kafka", "partitions", "append-only-log", "ordering", "hash-routing"],
    title: "Kafka Partitions & Ordering",
    subtitle: "Append-only partitioned logs, key hashing, and strict per-partition ordering",
    summary:
      "Scale a topic horizontally across multiple append-only partitions using deterministic FNV-1a key hashing, and observe why partitioned logs guarantee strict FIFO ordering *within* each partition rather than globally across partitions.",
    learningObjectives: [
      "Explain how splitting a logical topic into multiple append-only partitions enables parallel writes and horizontal consumer scaling.",
      "Demonstrate how deterministic key hashing (`hash(key) % P`) pins all events for the same entity (e.g., `order-A`) to the exact same partition.",
      "Distinguish **strict per-partition FIFO ordering** from the absence of global cross-partition ordering across multiple partitions.",
    ],
    theorySections: [
      {
        id: "kp-append-only-partitions",
        heading: "Topics as Sharded Append-Only Commit Logs",
        summary:
          "Splitting a topic into `P` independent append-only partitions breaks single-node I/O bottlenecks while assigning each record a monotonic offset.",
        body: "Unlike traditional queues that delete messages immediately upon acknowledgment, a partitioned log broker stores a topic as `P` ordered, immutable **append-only log partitions** (`Partition 0`, `Partition 1`, ...). Every appended record receives a strictly increasing integer `offset` (`0, 1, 2, ...`) local to its partition. With `1` partition, throughput is bounded by a single partition leader's disk/network bandwidth and at most one consumer per group can read it in parallel. Scaling to `3` or `4` partitions spreads writes and reads across multiple shards simultaneously.",
        keyPoints: [
          "Each partition is an independent sequential log with its own local offset sequence starting at `0`.",
          "Partition count determines the maximum parallelism for any single consumer group.",
          "Sequential disk appends plus OS page-cache zero-copy reads allow partitioned logs to sustain high throughput.",
        ],
      },
      {
        id: "kp-key-routing-and-ordering-scope",
        heading: "Key-Based Routing and Per-Partition (Not Global) Ordering",
        summary:
          "Hashing a message key pins related events to one partition for strict per-entity FIFO order, while unrelated keys interleave across partitions.",
        body: "Because partitions sit on separate logs (and in real clusters, separate broker machines), **partitioned logs do NOT guarantee global ordering across different partitions**. In the global arrival trace, `order-A` on `P1@0` and `order-B` on `P2@0` can be consumed in different orders by independent partition readers. Instead, the model guarantees **strict per-partition FIFO ordering**: by hashing a domain entity key (`fnv1a32(key) % partitionCount`), every event for `order-A` (`Created -> Paid -> Shipped`) lands in the exact same partition in exact append order. Note also a critical operational rule: increasing partition count (`1 -> 3`) changes `hash(key) % P`, so newly published events for an existing key may route to a different partition than pre-resize events!",
        keyPoints: [
          "Strict ordering is guaranteed **per partition**—never globally across multiple partitions.",
          "Choose a high-cardinality partition key (`order_id`, `account_id`, `tenant_id`) matching the granularity where FIFO order actually matters.",
          "Skewed hot keys (e.g., sending 80% of traffic with one celebrity key) overload a single partition regardless of total partition count.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "messaging_streaming",
      scenarioKey: "kafka-partitions",
      stepLabels: [
        "Send Keyed Events",
        "Scale Partitions >= 3",
        "Verify Per-Partition Ordering",
      ],
      challengeTargetSummary:
        "Scale to >= 3 partitions and publish >= 6 keyed events while verifying per-partition FIFO ordering",
      challengeValidationKey: "kafka-partition-ordering",
    },
    guidedSteps: [
      {
        id: "kp-step-1",
        title: "Observe Single-Partition Bottleneck at P = 1",
        instruction:
          "Start at Partition Count = `1` and publish a few keyed events (`+ order-A`, `+ order-B`, or `Send Batch (Keyed)`).",
        recommendedAction:
          "Send keyed events at `1` partition and inspect Partition 0's log.",
        observationPrompt:
          "With 1 partition, every key hashes to `P0` (`hash % 1 = 0`), preserving global ordering at the cost of zero horizontal parallelism.",
      },
      {
        id: "kp-step-2",
        title: "Scale Topic Partitions to >= 3",
        instruction:
          "Click `Reset` (to observe clean post-resize routing) and select Partition Count `3` or `4`.",
        recommendedAction:
          "Set Partition Count to `3` or `4` and look at the `(P?)` partition preview inside the `+ order-A / order-B / order-C` buttons.",
        observationPrompt:
          "Deterministic `fnv1a32(key) % partitionCount` spreads `order-A`, `order-B`, and `order-C` across multiple distinct partitions.",
      },
      {
        id: "kp-step-3",
        title: "Publish >= 6 Keyed Events and Inspect Per-Partition Order",
        instruction:
          "Click `Send Batch (Keyed)` (or publish individual keys) until at least 6 messages span >= 2 partitions.",
        recommendedAction:
          "Click `Send Batch (Keyed)` and compare the Global Publish Arrival Sequence against each Partition's `off:0, off:1, ...` log.",
        observationPrompt:
          "Notice that while global arrivals interleave across partitions, every repeated event for the same key (`order-A`) lands in the exact same partition in strict FIFO offset order.",
      },
    ],
    experiments: [
      {
        id: "kp-exp-key-affinity",
        title: "Deterministic Key Affinity Under Repeated Sends",
        hypothesis:
          "Clicking `+ order-A` five times in a row at Partition Count `3` always appends to the same partition (`off:0, 1, 2, 3, 4`) without ever jumping partitions.",
        controlsToAdjust: [
          "Partition Count -> 3",
          "Click + order-A five times",
        ],
        expectedObservation:
          "All 5 `order-A` records land sequentially in the exact same partition index computed by `fnv1a32('order-A') % 3`.",
        takeaway:
          "Key hashing guarantees per-entity causal order (`OrderCreated` before `OrderCancelled`) even in multi-partition topics.",
      },
      {
        id: "kp-exp-repartition-shift",
        title: "Why Resizing Partitions Shifts Future Key Assignments",
        hypothesis:
          "Changing Partition Count from `3` to `4` changes the modulo denominator, causing subsequent `order-A` or `order-B` events to route to a different partition index.",
        controlsToAdjust: [
          "Publish at Partition Count -> 3",
          "Change Partition Count -> 4 and publish the same keys again",
        ],
        expectedObservation:
          "Old events remain in their original partitions while new events for the same key may jump to a new partition, temporarily breaking per-key ordering across the resize boundary.",
        takeaway:
          "Over-provision partition count carefully upfront (within broker limits) because expanding partitions later alters `hash(key) % P`.",
      },
    ],
    challenge: {
      id: "kp-challenge-ordering",
      title: "Scale Partitioned Logs and Verify Per-Partition FIFO",
      prompt:
        "Scale the topic to at least 3 partitions and publish at least 6 keyed events distributed across multiple partitions while verifying strict per-partition FIFO ordering.",
      hints: [
        "Select `3` or `4` under Partition Count.",
        "Click `Send Batch (Keyed)` (which publishes 6 keyed events: `order-A`, `order-B`, `order-C` twice).",
      ],
      successMessage:
        "Partitioned ordering verified! Events fanned out across >= 3 partitions while preserving strict per-partition FIFO offset order for each key.",
    },
    nodeExplanations: [
      {
        nodeId: "partition-key-hasher",
        label: "FNV-1a Partition Key Router",
        role: "Deterministically hashes each message's `key` (`fnv1a32(key) % partitionCount`) to select the target partition; empty keys round-robin.",
        healthyBehavior:
          "Spreads high-cardinality keys evenly across partitions while pinning identical keys to the same partition.",
        failureMode:
          "Low-cardinality or skewed keys (e.g., constant key `\"default\"` or a single mega-tenant) overload one hot partition while others sit idle.",
        tuningTip:
          "Choose keys with high cardinality (`user_id`, `order_id`), or append a bounded salt suffix only when per-entity strict ordering is not required.",
      },
      {
        nodeId: "append-only-partition-log",
        label: "Append-Only Partition Log",
        role: "Ordered immutable sequence (`offset 0, 1, 2, ...`) storing records appended for its assigned key subset.",
        healthyBehavior:
          "Guarantees strict FIFO order for all records within that partition and enables sequential offset reads.",
        failureMode:
          "Never provides global cross-partition ordering; consumers reading P0 and P1 independently can observe P1@0 before P0@0.",
        tuningTip:
          "If your business rule genuinely requires global total ordering across *all* entities, you are limited to 1 partition (with its throughput ceiling).",
      },
    ],
    quiz: [
      {
        id: "kp-q1",
        conceptTag: "ordering-guarantee",
        question:
          "A topic `orders-events` has 4 partitions (`P0–P3`) and events are keyed by `order_id`. What ordering guarantee does the partitioned log provide?",
        options: [
          {
            id: "a",
            text: "Strict FIFO ordering *within each partition* (so all events for a single `order_id` stay ordered), but NO global ordering across `order-A` on `P1` and `order-B` on `P2`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Strict global wall-clock ordering across all 4 partitions and all consumers.",
            whyWrong: "Multiple partitions cannot enforce global cross-partition consumption order without serializing into 1 partition.",
          },
          {
            id: "c",
            text: "Zero ordering even within a single partition.",
            whyWrong: "Each individual partition is a strict append-only FIFO log.",
          },
          {
            id: "d",
            text: "Alphabetical ordering by message payload.",
            whyWrong: "Logs order by append sequence (offset), not alphabetically.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Partitioned logs trade away global cross-topic ordering to unlock horizontal scaling while preserving strict FIFO order per partition (and thus per partition key).",
      },
      {
        id: "kp-q2",
        conceptTag: "key-selection",
        question:
          "An audit pipeline publishes `InvoiceCreated`, `InvoicePaid`, and `InvoiceVoided` events. Which partition key ensures those lifecycle transitions never arrive out of order for a given invoice?",
        options: [
          {
            id: "a",
            text: "`invoice_id`, because hashing `invoice_id` pins every lifecycle event for that invoice to the exact same partition.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "A random UUID per event (`uuidv4()`).",
            whyWrong: "Random keys scatter `InvoiceCreated` and `InvoicePaid` onto different partitions, allowing out-of-order consumption.",
          },
          {
            id: "c",
            text: "An empty key (`\"\"`) using round-robin partitioning.",
            whyWrong: "Round-robin distributes consecutive events for the same invoice across different partitions.",
          },
          {
            id: "d",
            text: "The consumer's hostname.",
            whyWrong: "Producer key routing should depend on the domain entity identity, not consumer hostnames.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Using `invoice_id` as the partition key routes all transitions for an invoice to one deterministic partition, preserving causal lifecycle order.",
      },
      {
        id: "kp-q3",
        conceptTag: "hot-partition",
        question:
          "You scale a topic from 1 to 16 partitions, yet Partition 3 handles 92% of all traffic and lags badly while the other 15 partitions are nearly idle. What is the most likely cause?",
        options: [
          {
            id: "a",
            text: "Key skew—one dominant tenant or hot key (or an empty/constant string in a custom partitioner) hashes all its volume onto Partition 3.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "FNV-1a hashing only supports up to 4 partitions.",
            whyWrong: "32-bit FNV-1a maps cleanly across any practical partition count.",
          },
          {
            id: "c",
            text: "Partitons 0–15 automatically forward all traffic to Partition 3.",
            whyWrong: "Partitions are independent logs and never forward messages to sibling partitions.",
          },
          {
            id: "d",
            text: "Having 16 partitions disables append-only offsets.",
            whyWrong: "Every partition retains independent offsets regardless of partition count.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Adding partitions cannot cure hot-key skew because identical keys always hash to the exact same partition.",
      },
      {
        id: "kp-q4",
        conceptTag: "partition-expansion",
        question:
          "Why is increasing a topic's partition count from `4` to `8` risky for an active stateful consumer expecting strict per-key ordering?",
        options: [
          {
            id: "a",
            text: "`hash(key) % 8` sends new events for a key to a different partition than earlier events stored under `hash(key) % 4`, creating a temporary ordering split.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Expanding partitions deletes all existing committed offsets in ZooKeeper/KRaft.",
            whyWrong: "Existing partitions keep their data and offsets; the issue is new key modulo mapping.",
          },
          {
            id: "c",
            text: "Increasing partitions forces producers to downgrade to At-Most-Once.",
            whyWrong: "Partition expansion does not alter producer ack settings.",
          },
          {
            id: "d",
            text: "Kafka limits topics to a maximum of 4 partitions globally.",
            whyWrong: "Production topics routinely have tens or hundreds of partitions.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Changing `P` shifts modulo hash assignments for new records while old records remain in their original partitions, risking out-of-order reads during transition.",
      },
      {
        id: "kp-q5",
        conceptTag: "model-honesty",
        question:
          "How does this educational partitioned-log model differ from a production Apache Kafka cluster?",
        options: [
          {
            id: "a",
            text: "It runs deterministic in-memory partition logs in a single virtual broker without disk segments, ISR leader/follower replication, KRaft quorum, or TCP batch compression.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Real Apache Kafka guarantees global cross-partition ordering automatically whereas this simulator does not.",
            whyWrong: "Real Apache Kafka also guarantees ordering ONLY within each partition, never globally across partitions.",
          },
          {
            id: "c",
            text: "Real Apache Kafka deletes records immediately when the first consumer reads them.",
            whyWrong: "Real Kafka retains log segments based on time/size retention policies, allowing multi-group reads and replay.",
          },
          {
            id: "d",
            text: "Real Apache Kafka cannot route messages by key.",
            whyWrong: "Keyed partition routing is a core feature of real Kafka producers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "The educational simulator captures core log/offset/key-hashing semantics cleanly while omitting multi-broker ISR replication, disk segment compaction, and network batching.",
      },
    ],
    realWorldUseCases: [
      {
        system: "LinkedIn / Uber Activity & Trip Event Streams",
        scenario:
          "Millions of driver GPS pings and trip state transitions (`TripRequested -> Started -> Completed`) stream continuously.",
        whyItFits:
          "Partitioning by `trip_id` guarantees exact per-trip state ordering while scaling throughput across hundreds of partitions.",
      },
      {
        system: "Banking Ledger Change-Data-Capture (CDC)",
        scenario:
          "Debezium streams row changes from PostgreSQL tables into partitioned topics keyed by `account_id`.",
        whyItFits:
          "Downstream fraud and balance projections process every account's mutations in strict commit order without needing a global lock.",
      },
    ],
    tradeOffs: {
      pros: [
        "Unlocks horizontal write and read throughput across multiple partitions without sacrificing per-entity FIFO ordering.",
        "Immutable offset-indexed logs support deterministic replay and independent multi-consumer reads.",
      ],
      cons: [
        "No global ordering across distinct partitions; multi-entity cross-partition ordering requires single-partition serialization or application timestamps.",
        "Too many partitions increase broker metadata, open file handles, and rebalance overhead; too few cap consumer parallelism.",
      ],
      useWhen:
        "You need high-throughput durable event streaming with strict per-entity ordering (`order_id`, `user_id`) and replayability.",
      avoidWhen:
        "You strictly require global total ordering across every message at huge scale (which fundamentally collides with multi-shard parallelism) or per-message priority queues.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational partitioned-log model—NOT real Apache Kafka—using deterministic 32-bit FNV-1a key hashing (`fnv1a32(key) % partitionCount`) and round-robin for empty keys.",
        "Assumes single in-memory broker storage (`maxPartitionQueueDepth = 200`) with instant appends.",
      ],
      limitations: [
        "Omits multi-broker leader/follower ISR replication, `acks=all` durability, KRaft controller consensus, log compaction, and disk segment retention.",
        "Real Kafka's default murmur2 hash and sticky partitioner for unkeyed batches differ slightly in distribution details from FNV-1a.",
      ],
      disclaimer:
        "Educational in-memory partitioned-log model, NOT real Apache Kafka; ordering is strictly per-partition, never global across partitions.",
    },
    glossaryTermIds: ["kafka-partition", "horizontal-scaling", "pub-sub"],
    references: [
      {
        id: "ref-kafka-design-docs",
        title: "Apache Kafka Documentation: Design & Log Partitioning",
        source: "Apache Software Foundation",
        url: "https://kafka.apache.org/documentation/#design",
        kind: "documentation",
        note: "Explains partition logs, ordering guarantees (strictly per-partition), zero-copy transfer, and retention.",
      },
      {
        id: "ref-kreps-the-log",
        title: "The Log: What Every Software Engineer Should Know About Real-Time Data's Unifying Abstraction",
        source: "Jay Kreps (LinkedIn Engineering, 2013)",
        kind: "documentation",
        note: "Classic essay explaining append-only partitioned logs, offsets, and decoupled stream processing.",
      },
    ],
  },

  // =========================================================================
  // 38. Consumer Groups & Offsets
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-38-consumer-groups-and-offsets",
    slug: "consumer-groups-and-offsets",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 38,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t5-37-kafka-partitions"],
    tags: ["consumer-group", "offsets", "consumer-lag", "rebalancing", "parallelism"],
    title: "Consumer Groups & Offsets",
    subtitle: "Exclusive partition ownership, idle consumer ceilings, and lag drainage",
    summary:
      "Balance consumer instances against topic partitions inside a single consumer group, observe why extra consumers sit idle once `consumers > partitions`, and monitor committed offsets to drain consumer lag to zero.",
    learningObjectives: [
      "State the fundamental partition-assignment invariant: within a single consumer group, each partition is owned by at most ONE consumer at a time.",
      "Explain why adding more consumers than partitions (`consumers > partitions`) leaves surplus consumers completely idle.",
      "Measure consumer lag (`producedOffset - committedOffset`) and diagnose how slow consumers build backlog until concurrency matches partition count.",
    ],
    theorySections: [
      {
        id: "cg-ownership-and-rebalance",
        heading: "1:1 Ownership Invariant and Why Extra Consumers Go Idle",
        summary:
          "Because per-partition order requires a single sequential reader per group, consumer parallelism caps cleanly at the topic's partition count.",
        body: "Inside a single **Consumer Group**, cooperating instances split the topic's partitions automatically via a **group rebalance**. To preserve per-partition FIFO ordering and avoid duplicate processing within that group, a broker enforces one hard rule: **each partition can be assigned to at most one consumer in the group**. If a topic has `3` partitions (`P0, P1, P2`) and `4` consumers (the starting state of this lab!), three consumers take one partition each and `consumer-4` sits **IDLE** doing zero work. Conversely, if `2` consumers read `3` partitions, `consumer-1` handles `P0, P2` while `consumer-2` handles `P1`.",
        keyPoints: [
          "Max active consumers per group equals `partitionCount` (`1:1` optimal parallelism).",
          "Adding a 4th or 5th consumer to a 3-partition topic only provides warm standby capacity for failover—zero extra throughput.",
          "Whenever a consumer joins or crashes, a rebalance reassigns partitions across surviving members.",
        ],
      },
      {
        id: "cg-offsets-and-lag",
        heading: "Committed Offsets and Consumer Lag Monitoring",
        summary:
          "Consumer lag measures how far a group's committed offset trails the partition's latest produced offset.",
        body: "Each consumer polls records sequentially from its assigned partition(s) and periodically commits the highest processed **offset** back to the broker (`committedOffset`). **Consumer Lag** on a partition equals `producedOffset - committedOffset`, and `totalLag` sums lag across all partitions. When producers outpace `slow` consumers, lag climbs continuously. Restoring balanced 1:1 ownership (`consumers === partitions`), switching consumers to healthy processing speed, and polling until `committedOffset === producedOffset` drains `totalLag` back to `0`.",
        keyPoints: [
          "Committed offsets survive consumer restarts—a restarted worker resumes from the last committed offset rather than re-reading from 0.",
          "Rising `totalLag` is the primary operational health indicator for streaming pipelines (`producedOffset - committedOffset`).",
          "Different consumer groups maintain separate committed offsets on the same topic without interfering.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "messaging_streaming",
      scenarioKey: "consumer-groups-offsets",
      stepLabels: [
        "Observe Consumer Lag",
        "Match Consumers to Partitions",
        "Drain Committed Offsets",
      ],
      challengeTargetSummary:
        "Match consumer count to partition count (>=3) and drain total consumer lag to 0",
      challengeValidationKey: "consumer-group-lag-zero",
    },
    guidedSteps: [
      {
        id: "cg-step-1",
        title: "Observe the Idle Consumer at 3 Partitions / 4 Consumers",
        instruction:
          "Inspect the initial state (`3` Partitions, `4` Consumers) and click `+6 Msgs (Produce)` to build initial consumer lag.",
        recommendedAction:
          "Click `+6 Msgs (Produce)` and examine the Consumer Ownership Cards and Lag counters.",
        observationPrompt:
          "Notice `1 Idle Consumer(s)`: `consumer-4` has `IDLE` badge and owns zero partitions while `totalLag` rises to 6.",
      },
      {
        id: "cg-step-2",
        title: "Match Consumers in Group to Partition Count",
        instruction:
          "Set `Consumers in Group` to `3` (matching `3` Partitions) or scale Partitions to `4` to match `4` Consumers.",
        recommendedAction:
          "Click `3` under Consumers in Group (or `4` under Partitions) and verify 0 idle consumers remain.",
        observationPrompt:
          "Every consumer now owns exactly one partition (`P0 -> consumer-1`, `P1 -> consumer-2`, `P2 -> consumer-3`) with zero wasted instances.",
      },
      {
        id: "cg-step-3",
        title: "Drain Committed Offsets to Zero Lag",
        instruction:
          "Click `Poll Next` or `Drain All Lag` until every partition's `Committed` offset equals `Produced` and `Total Lag` reaches `0`.",
        recommendedAction:
          "Drain all remaining messages (`Drain All Lag`) so `Total Lag` turns green at `0`.",
        observationPrompt:
          "With 1:1 partition ownership and fast polling, committed offsets catch up to produced offsets cleanly (`Total Lag = 0`).",
      },
    ],
    experiments: [
      {
        id: "cg-exp-slow-vs-fast",
        title: "Slow vs. Fast Consumer Lag Drain",
        hypothesis:
          "In `slow` consumer mode, clicking `Poll Next` drains only 1 message across the group per step, whereas `fast` mode drains across all active consumers in parallel.",
        controlsToAdjust: [
          "Click +6 Msgs (Produce) twice (12 msgs)",
          "Toggle Consumer Speed -> slow vs. fast and click Poll Next",
        ],
        expectedObservation:
          "Lag drops by 1 per step in `slow` mode vs. multi-partition parallel steps in `fast` mode.",
        takeaway:
          "Partition parallelism only improves total drain throughput when every active consumer stays unblocked and healthy.",
      },
      {
        id: "cg-exp-rebalance-scaling",
        title: "Rebalancing Across 1, 2, 3, and 5 Consumers",
        hypothesis:
          "Changing `Consumers in Group` from `2` to `3` to `5` on a 3-partition topic redistributes partitions dynamically, but `5` consumers always leaves 2 idle.",
        controlsToAdjust: [
          "Partitions -> 3",
          "Cycle Consumers in Group -> 1, 2, 3, 5",
        ],
        expectedObservation:
          "At `1` consumer, `consumer-1` owns `P0, P1, P2`; at `3`, each owns 1; at `5`, `consumer-4` and `consumer-5` show `IDLE`.",
        takeaway:
          "Never auto-scale consumer replicas past the topic's partition count—scale partitions first or optimize per-consumer batching.",
      },
    ],
    challenge: {
      id: "cg-challenge-lag",
      title: "Achieve 1:1 Partition Ownership and Zero Lag",
      prompt:
        "Eliminate idle consumers by matching `Consumers in Group` to `Partitions` (>= 3), produce at least 6 messages (`+6 Msgs`), and drain `Total Lag` down to 0.",
      hints: [
        "Set Partitions to `3` (or `4`) and set Consumers in Group to match (`3` or `4`) so 0 consumers are IDLE.",
        "Click `+6 Msgs (Produce)` (if `Produced < 6`), then click `Drain All Lag` (or `Poll Next` repeatedly) until `Total Lag` is `0`.",
      ],
      successMessage:
        "Consumer group balanced! 1:1 partition ownership eliminated idle workers and drained committed offsets to zero lag.",
    },
    nodeExplanations: [
      {
        nodeId: "group-rebalance-coordinator",
        label: "Group Rebalance Coordinator",
        role: "Assigns topic partitions deterministically across active consumers in the group whenever partition count or member count changes.",
        healthyBehavior:
          "Balances partitions evenly (`1:1` when `consumers === partitions`) with zero duplicate partition ownership.",
        failureMode:
          "Frequent consumer crashes or slow poll loops (`max.poll.interval.ms` exceeded) trigger 'stop-the-world' rebalance storms in eager protocols.",
        tuningTip:
          "Keep message processing batches small enough to poll well inside heartbeat/poll timeouts, or use cooperative sticky assignment.",
      },
      {
        nodeId: "partition-offset-tracker",
        label: "Partition Offset & Lag Tracker",
        role: "Tracks `producedOffset` (high-water mark) vs. the group's `committedOffset` per partition to compute real-time lag.",
        healthyBehavior:
          "Committed offsets advance right behind produced offsets, keeping lag near zero during normal operation.",
        failureMode:
          "Unbounded lag growth indicates slow downstream writes, under-scaled consumers, or stalled partition owners.",
        tuningTip:
          "Alert on *rate of lag growth* and *lag time* (seconds behind) rather than raw message count alone.",
      },
    ],
    quiz: [
      {
        id: "cg-q1",
        conceptTag: "idle-consumers",
        question:
          "A Kafka-style topic has 6 partitions. You deploy 10 consumer instances all sharing the same `group.id = 'billing-workers'`. How many consumers actively read messages?",
        options: [
          {
            id: "a",
            text: "At most 6 consumers (1 partition each), while 4 consumers sit completely idle unless one of the 6 fails.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All 10 consumers split the 6 partitions simultaneously via multi-reader locks.",
            whyWrong: "A partition cannot be assigned to multiple consumers in the same consumer group.",
          },
          {
            id: "c",
            text: "Only 1 consumer reads all 6 partitions while 9 stay idle.",
            whyWrong: "6 consumers can read 1 partition each in parallel.",
          },
          {
            id: "d",
            text: "The broker automatically creates 4 extra partitions to match the 10 consumers.",
            whyWrong: "Brokers do not auto-create partitions when consumers join.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Partition assignment is exclusive per consumer group: 1 partition -> at most 1 consumer in that group, capping active concurrency at `partitionCount`.",
      },
      {
        id: "cg-q2",
        conceptTag: "lag-calculation",
        question:
          "Partition 0 has `producedOffset = 4,500` and `committedOffset = 4,120`, while Partition 1 has `producedOffset = 4,600` and `committedOffset = 4,550`. What is the group's total consumer lag?",
        options: [
          {
            id: "a",
            text: "430 messages (`380` on P0 + `50` on P1).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "50 messages (the minimum lag across partitions).",
            whyWrong: "Total lag sums unread offsets across every partition in the topic.",
          },
          {
            id: "c",
            text: "8,670 messages (the sum of committed offsets).",
            whyWrong: "Committed offsets represent completed work, not remaining lag.",
          },
          {
            id: "d",
            text: "0 messages because both partitions are non-empty.",
            whyWrong: "Lag is zero only when committedOffset equals producedOffset on all partitions.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Partition lag equals `producedOffset - committedOffset`: `(4500 - 4120) + (4600 - 4550) = 380 + 50 = 430`.",
      },
      {
        id: "cg-q3",
        conceptTag: "commit-timing",
        question:
          "Why is it dangerous for a consumer to commit its offset *immediately after `poll()`* before finishing the database write?",
        options: [
          {
            id: "a",
            text: "If the consumer crashes before the database write finishes, the committed offset skips past that message upon restart—causing silent message loss (At-Most-Once).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Committing before processing causes infinite message duplication.",
            whyWrong: "Early commits risk *losing* messages (under-delivery), whereas late commits risk *duplicates* (over-delivery).",
          },
          {
            id: "c",
            text: "Brokers reject offset commits unless `totalLag` is exactly zero.",
            whyWrong: "Consumers commit incremental offsets continuously even while lag > 0.",
          },
          {
            id: "d",
            text: "It triggers a partition count reduction on the broker.",
            whyWrong: "Offset commits never alter topic partition counts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always commit offsets *after* durable downstream processing completes (if aiming for At-Least-Once) rather than before processing.",
      },
      {
        id: "cg-q4",
        conceptTag: "multi-group-behavior",
        question:
          "Suppose `billing-group` (3 consumers) and `analytics-group` (2 consumers) both subscribe to the same 3-partition topic. How do they affect each other's offsets?",
        options: [
          {
            id: "a",
            text: "They do not interfere—each group has independent partition assignments and independent committed offsets, so both groups read every event.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "They compete for the same 3 partitions, leaving `analytics-group` with zero messages.",
            whyWrong: "Competition occurs only *within* the same `group.id`, not across distinct groups.",
          },
          {
            id: "c",
            text: "`analytics-group` advances `billing-group`'s committed offsets automatically.",
            whyWrong: "Offsets are keyed by `(group.id, topic, partition)` independently.",
          },
          {
            id: "d",
            text: "The broker limits a topic to strictly one consumer group.",
            whyWrong: "Multiple independent consumer groups on one topic is how partitioned logs achieve Pub/Sub.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Distinct `group.id` values act as Pub/Sub subscriber groups, while multiple instances sharing the same `group.id` act as competing consumers.",
      },
      {
        id: "cg-q5",
        conceptTag: "rebalance-storm",
        question:
          "What happens in production if a single consumer takes 10 minutes to process one batch while the group's poll-interval timeout is 5 minutes?",
        options: [
          {
            id: "a",
            text: "The coordinator assumes the consumer died, evicts it, and triggers a rebalance—causing another consumer to re-read and duplicate the uncommitted batch.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The coordinator pauses all producers globally for 10 minutes.",
            whyWrong: "Producers keep appending independently of consumer rebalance timeouts.",
          },
          {
            id: "c",
            text: "The broker deletes the lagging partition permanently.",
            whyWrong: "Partitions remain intact; only ownership moves.",
          },
          {
            id: "d",
            text: "The consumer automatically splits one partition across 5 CPU threads inside the broker.",
            whyWrong: "Brokers do not inject threads into client workers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Exceeding `max.poll.interval.ms` triggers unwanted group rebalances and duplicate processing; bound `max.poll.records` so each batch finishes well inside the timeout.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Real-Time Clickstream & Telemetry Ingestion",
        scenario:
          "12 topic partitions feed a Kubernetes Deployment of 12 consumer pods (`group.id = 'clickhouse-sink'`).",
        whyItFits:
          "Each pod owns 1 partition with horizontal scaling; HPA alerts on consumer lag (`producedOffset - committedOffset`) up to the 12-pod ceiling.",
      },
      {
        system: "Multi-Team Event Bus (Billing + Search + Fraud)",
        scenario:
          "Three independent microservices subscribe to `orders-v1` using three separate consumer group IDs.",
        whyItFits:
          "Each service scales its own consumer count (`<= partitionCount`) and replays/commits offsets without coordinating with sibling teams.",
      },
    ],
    tradeOffs: {
      pros: [
        "Unifies Pub/Sub (across distinct groups) and competing-consumer scaling (within one group) in a single offset-log abstraction.",
        "Deterministic offset tracking enables fast crash recovery and historical replay.",
      ],
      cons: [
        "Concurrency per group is strictly capped by partition count unless workers offload per-key async pools carefully.",
        "Rebalances can temporarily pause partition consumption and trigger duplicate redeliveries for uncommitted offsets.",
      ],
      useWhen:
        "You want elastic horizontal worker scaling up to partition count, multi-group fan-out, and explicit lag observability.",
      avoidWhen:
        "Individual job durations vary wildly from 10 ms to 30 minutes on the same partition (head-of-line blocking stalls all later offsets in that partition; consider work queues with per-message ACKs).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational single-broker consumer-group model—NOT real Apache Kafka—implementing deterministic round-robin partition assignment and instant synchronous rebalances.",
        "Assumes `ack(messageId)` advances committed offset immediately per polled record without batch commit intervals.",
      ],
      limitations: [
        "Does not simulate Kafka's cooperative-sticky rebalance protocol, consumer heartbeats, `max.poll.interval.ms` eviction, or `__consumer_offsets` log compaction.",
        "Models lag purely in message counts rather than bytes or end-to-end time lag.",
      ],
      disclaimer:
        "Educational in-memory partitioned-log & consumer-group model, NOT real Apache Kafka; real Kafka rebalances involve async heartbeat protocols and cooperative assignment.",
    },
    glossaryTermIds: ["consumer-group", "consumer-lag", "kafka-partition"],
    references: [
      {
        id: "ref-kafka-consumers-docs",
        title: "Apache Kafka Documentation: Consumer Groups & Offset Management",
        source: "Apache Software Foundation",
        url: "https://kafka.apache.org/documentation/#intro_consumers",
        kind: "documentation",
        note: "Covers consumer group partition ownership, rebalancing invariants, and committed offset tracking.",
      },
      {
        id: "ref-confluent-lag-monitoring",
        title: "Monitoring Consumer Lag in Partitioned Event Streams",
        source: "Confluent / Apache Kafka Engineering Guides",
        kind: "documentation",
        note: "Explains high-water marks, committed offsets, and why consumer lag alerts catch pipeline stalls early.",
      },
    ],
  },

  // =========================================================================
  // 39. Delivery Semantics & Scoped Effectively-Once
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-39-delivery-semantics",
    slug: "delivery-semantics",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 39,
    order: 7,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t5-38-consumer-groups-and-offsets"],
    tags: ["delivery-semantics", "at-least-once", "at-most-once", "idempotency", "crash-recovery"],
    title: "Delivery Semantics",
    subtitle: "At-Most-Once loss, At-Least-Once duplicates, and Scoped Effectively-Once boundaries",
    summary:
      "Simulate mid-flight consumer crashes across At-Most-Once, At-Least-Once, and Scoped Effectively-Once modes, and define the exact architectural boundary where effectively-once stops.",
    learningObjectives: [
      "Contrast **At-Most-Once** (commit before processing -> potential message loss) against **At-Least-Once** (process then ack -> potential duplicate delivery on crash).",
      "Explain how idempotent producer sequence numbers plus atomic offset/state commits yield **Scoped Effectively-Once** *strictly inside* the broker + transactional state-store boundary.",
      "Demonstrate why 'exactly-once' CANNOT extend automatically to arbitrary external HTTP webhooks, emails, or third-party payment APIs without consumer-side idempotency keys.",
    ],
    theorySections: [
      {
        id: "ds-at-most-vs-at-least",
        heading: "The Commit-Order Dilemma: Loss vs. Duplication",
        summary:
          "Because network acks and local worker state cannot share magic atomicity across separate machines, crashing mid-delivery forces a choice between losing messages or repeating them.",
        body: "When `worker-1` polls `charge-1` and crashes before finishing, what happens depends strictly on *when* the offset commits. In **At-Most-Once** (`at_most_once`), the offset commits upon delivery *before* work completes: if the worker crashes mid-flight, the broker advances past the message (`lostMessages` increments) and never redelivers it. In **At-Least-Once** (`at_least_once`), the worker processes first and sends `ACK` afterward: if the worker crashes right before `ACK`, the broker retains the message and redelivers it (`duplicateDeliveries >= 1`), meaning downstream side effects could execute twice unless made idempotent.",
        keyPoints: [
          "At-Most-Once = zero duplicates, possible data loss (acceptable for lossy metrics/logs, unacceptable for payments).",
          "At-Least-Once = zero silent loss (until max retries/DLQ), possible duplicate delivery on crash or timeout.",
          "In real distributed messaging, At-Least-Once + Idempotent Consumers is the universal default.",
        ],
      },
      {
        id: "ds-scoped-effectively-once",
        heading: "Scoped Effectively-Once and Its Exact Boundary",
        summary:
          "Broker-managed 'exactly-once' (effectively-once) holds strictly within a closed broker + transactional state-store boundary—never across arbitrary external APIs.",
        body: "Why is true global 'exactly-once delivery' across arbitrary networks impossible (the Two Generals' Problem)? Because a broker cannot force an external third-party HTTP webhook or Stripe API to participate in its internal atomic commit. Therefore, systems like Kafka EOS (`effectively_once_scoped` here) achieve **Scoped Effectively-Once** strictly *within* a closed boundary: (1) idempotent producer sequence IDs deduplicate broker write retries, and (2) the consumer reads from the broker and writes updated state + committed offsets atomically inside the *same* transactional log/store boundary. The moment your consumer makes an **external HTTP call, sends an email, or updates an external database**, you are back to **At-Least-Once** delivery and MUST attach an **idempotency key** on the receiver.",
        keyPoints: [
          "Exact scope: broker (`producerId + producerSeq` deduplication) + transactional state-store + atomic offset commit.",
          "Outside that boundary (external webhooks, SMTP emails, third-party SaaS APIs), duplicate deliveries can STILL occur after crashes.",
          "Never market or design 'exactly-once' as a silver bullet that removes the need for consumer idempotency keys.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "messaging_streaming",
      scenarioKey: "delivery-semantics",
      stepLabels: [
        "Test At-Least-Once Crash",
        "Observe Duplicate Delivery",
        "Verify Scoped Effectively-Once",
      ],
      challengeTargetSummary:
        "Observe >= 1 duplicate under At-Least-Once crash, then complete an acked Scoped Effectively-Once delivery",
      challengeValidationKey: "delivery-semantics-scope",
    },
    guidedSteps: [
      {
        id: "ds-step-1",
        title: "Simulate a Mid-Flight Crash Under At-Least-Once",
        instruction:
          "Keep Delivery Semantics on `At-Least-Once`, click `Produce & Deliver`, and then click `Simulate Consumer Crash Before Ack`.",
        recommendedAction:
          "Deliver one message, then click `Simulate Consumer Crash Before Ack`.",
        observationPrompt:
          "Because the worker crashed before sending ACK, the broker does not lose the message—it re-queues it for redelivery.",
      },
      {
        id: "ds-step-2",
        title: "Observe Redelivery and Duplicate Counter Increment",
        instruction:
          "Click `Produce & Deliver` again while still in `At-Least-Once` mode, then click `Ack Delivery`.",
        recommendedAction:
          "Click `Produce & Deliver` to receive the redelivered message, then click `Ack Delivery`.",
        observationPrompt:
          "`duplicateDeliveries` increments to `1`, proving that At-Least-Once trades temporary duplicates to prevent message loss.",
      },
      {
        id: "ds-step-3",
        title: "Inspect Scope Warning and Complete Scoped Effectively-Once",
        instruction:
          "Switch Delivery Semantics to `Effectively-Once (Scoped)`, read the yellow Scope Boundary Warning carefully, then click `Produce & Deliver` followed by `Ack Delivery`.",
        recommendedAction:
          "Select `Effectively-Once (Scoped)`, deliver one message, and click `Ack Delivery` so `ackCount >= 1`.",
        observationPrompt:
          "Within the closed broker + transactional state-store boundary, deduplication and atomic offset commits eliminate state duplicates—while the warning reminds you external HTTP APIs still require idempotency keys.",
      },
    ],
    experiments: [
      {
        id: "ds-exp-at-most-once-loss",
        title: "Observing Silent Loss Under At-Most-Once",
        hypothesis:
          "Switching to `At-Most-Once`, delivering a message, and clicking `Simulate Consumer Crash Before Ack` permanently increments `lostMessages` without redelivery.",
        controlsToAdjust: [
          "Delivery Semantics -> At-Most-Once",
          "Produce & Deliver -> Simulate Consumer Crash Before Ack",
        ],
        expectedObservation:
          "`lostMessages` rises to `1` and clicking `Produce & Deliver` produces a brand-new message (`charge-2`) instead of recovering `charge-1`.",
        takeaway:
          "At-Most-Once is fast and duplicate-free, but any worker crash silently drops in-flight events forever.",
      },
      {
        id: "ds-exp-poison-dlq",
        title: "Repeated Crashes Under At-Least-Once Route to DLQ",
        hypothesis:
          "Crashing `maxDeliveryAttempts` (3) times on the same message in `At-Least-Once` mode routes it to `dlqMessages` instead of looping forever.",
        controlsToAdjust: [
          "Delivery Semantics -> At-Least-Once",
          "Repeat (Produce & Deliver -> Simulate Consumer Crash Before Ack) 3 times",
        ],
        expectedObservation:
          "On the 3rd crash, `dlqMessages` increments to `1` and stops endless poison-pill redelivery.",
        takeaway:
          "At-Least-Once redelivery must always be capped by a `maxDeliveryAttempts` -> DLQ boundary.",
      },
    ],
    challenge: {
      id: "ds-challenge-scope",
      title: "Prove Duplicate Behavior vs. Scoped Effectively-Once",
      prompt:
        "First observe at least 1 redelivery duplicate (`duplicateDeliveries >= 1`) by crashing before ACK in `At-Least-Once` mode; then switch to `Effectively-Once (Scoped)` and complete an acknowledged delivery.",
      hints: [
        "In `At-Least-Once`: click `Produce & Deliver`, click `Simulate Consumer Crash Before Ack`, then click `Produce & Deliver` again so `duplicateDeliveries` reaches 1.",
        "Switch to `Effectively-Once (Scoped)`, click `Produce & Deliver`, then click `Ack Delivery`.",
      ],
      successMessage:
        "Delivery semantics mastered! You observed At-Least-Once redelivery duplicates and verified Scoped Effectively-Once inside its exact transactional boundary.",
    },
    nodeExplanations: [
      {
        nodeId: "broker-ack-state-machine",
        label: "Broker Ack & Delivery State Machine",
        role: "Manages pre-commit vs. post-ack offset progression and redelivery queues (`maxDeliveryAttempts = 3`) across the three semantics modes.",
        healthyBehavior:
          "Advances offsets cleanly on `Ack Delivery` with zero lost or duplicated records during normal crash-free operation.",
        failureMode:
          "Under mid-flight crashes, `at_most_once` drops unacked records (`lostMessages`), while `at_least_once` triggers redeliveries (`duplicateDeliveries`).",
        tuningTip:
          "Default to `at_least_once` for business-critical events and pair every consumer handler with idempotent writes.",
      },
      {
        nodeId: "transactional-idempotency-boundary",
        label: "Scoped Effectively-Once Boundary",
        role: "Combines producer sequence deduplication (`producerId + producerSeq`) with atomic offset + internal state commits strictly inside the broker/store boundary.",
        healthyBehavior:
          "Prevents duplicate state transitions inside internal stream-to-stream pipelines (e.g., Kafka topic -> transactional state -> Kafka topic).",
        failureMode:
          "Fails if engineers mistakenly assume the guarantee covers external HTTP calls, emails, or separate non-transactional databases.",
        tuningTip:
          "Whenever crossing out to external APIs or separate DBs, use the Transactional Outbox + downstream `Idempotency-Key` deduplication.",
      },
    ],
    quiz: [
      {
        id: "ds-q1",
        conceptTag: "scoped-effectively-once",
        question:
          "A team enables Kafka transactions / `effectively_once_scoped` in a consumer that reads `PaymentRequested` and calls Stripe's external HTTP API to charge cards. Can a customer still be charged twice on a crash?",
        options: [
          {
            id: "a",
            text: "YES—scoped effectively-once applies ONLY within the broker + transactional state-store boundary; external HTTP calls are outside that transaction and still require a Stripe `Idempotency-Key`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "NO—Kafka transactions automatically roll back external third-party HTTP API calls across the internet.",
            whyWrong: "Brokers cannot roll back remote HTTP side effects outside their transaction coordinator.",
          },
          {
            id: "c",
            text: "NO—because enabling transactions turns external HTTP into At-Most-Once.",
            whyWrong: "If the worker crashes after Stripe succeeds but before Kafka transaction commit, the transaction aborts and retries the Stripe call.",
          },
          {
            id: "d",
            text: "YES, but only if the JSON payload exceeds 1 KB.",
            whyWrong: "Payload size does not define distributed transaction boundaries.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Scoped effectively-once covers only broker logs and co-located transactional state; external HTTP/email side effects always experience At-Least-Once execution across crashes and require idempotency keys.",
      },
      {
        id: "ds-q2",
        conceptTag: "at-most-once",
        question:
          "When is **At-Most-Once** delivery an intentional, defensible engineering choice?",
        options: [
          {
            id: "a",
            text: "High-volume, non-critical telemetry (e.g., CPU heartbeat metrics or real-time mouse-heatmaps) where occasional dropped samples are fine and retry overhead is undesirable.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Customer wire-transfer settlement and bank ledger postings.",
            whyWrong: "Financial settlements can never tolerate silent message loss.",
          },
          {
            id: "c",
            text: "Tax invoice compliance archiving.",
            whyWrong: "Audit/compliance records require zero silent loss.",
          },
          {
            id: "d",
            text: "Whenever you want zero dropped messages on worker crashes.",
            whyWrong: "At-Most-Once explicitly trades zero duplicates for potential loss on crashes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "At-Most-Once saves ack/retry latency and guarantees no duplicates, making it appropriate only when losing occasional messages under failure is acceptable.",
      },
      {
        id: "ds-q3",
        conceptTag: "at-least-once-pattern",
        question:
          "Why is **At-Least-Once + Idempotent Consumer** the standard workhorse pattern in distributed systems?",
        options: [
          {
            id: "a",
            text: "At-Least-Once guarantees no silent loss across crashes, while consumer idempotency (e.g., `INSERT ... ON CONFLICT DO NOTHING` on `event_id`) neutralizes duplicate redeliveries safely.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It eliminates the need for network acknowledgments.",
            whyWrong: "At-Least-Once depends specifically on explicit post-processing ACKs.",
          },
          {
            id: "c",
            text: "It forces all external SaaS APIs to run Two-Phase Commit.",
            whyWrong: "External APIs do not run 2PC; idempotency keys avoid 2PC altogether.",
          },
          {
            id: "d",
            text: "It compresses message payloads by 90%.",
            whyWrong: "Delivery semantics govern reliability, not compression ratios.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Separating reliable transport (At-Least-Once) from duplicate-safe execution (consumer idempotency) achieves safe end-to-end state across arbitrary external databases and APIs.",
      },
      {
        id: "ds-q4",
        conceptTag: "producer-idempotence",
        question:
          "What specific problem do `producerId` + monotonic `producerSeq` numbers solve on the *producer-to-broker* leg?",
        options: [
          {
            id: "a",
            text: "If the broker appends a message but its `ACK` drops on the network and the producer retries, the broker recognizes the duplicate `(producerId, producerSeq)` and skips writing a duplicate log entry.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "They automatically scale topic partition counts during traffic spikes.",
            whyWrong: "Sequence numbers deduplicate retries, not scale partitions.",
          },
          {
            id: "c",
            text: "They ensure consumers never need to parse message schemas.",
            whyWrong: "Sequence metadata does not replace schema parsing.",
          },
          {
            id: "d",
            text: "They guarantee external HTTP webhooks execute only once.",
            whyWrong: "Producer sequence IDs stop at the broker log and do not govern downstream external HTTP calls.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Idempotent producers prevent broker-log duplicates caused by retried `produce()` requests when network ACKs are lost.",
      },
      {
        id: "ds-q5",
        conceptTag: "two-generals-reality",
        question:
          "In this educational model, `worker-1` processes `charge-1` and crashes *after* updating an external billing API but *before* calling `ack()`. Under `at_least_once`, what happens next?",
        options: [
          {
            id: "a",
            text: "The broker redelivers `charge-1` (`duplicateDeliveries` increments); unless the billing API deduplicates via an idempotency key, the side effect runs twice.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The broker detects the external API call over TCP and commits `charge-1` automatically.",
            whyWrong: "Brokers have zero visibility into workers' external API calls prior to ACK.",
          },
          {
            id: "c",
            text: "The broker increments `lostMessages` and skips `charge-1`.",
            whyWrong: "Skipping without ACK happens in `at_most_once`, not `at_least_once`.",
          },
          {
            id: "d",
            text: "The consumer pauses forever until an operator manually edits the offset file.",
            whyWrong: "After lease/crash detection, the broker re-queues for redelivery up to `maxDeliveryAttempts`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Crashing in the window between external side effect and broker ACK is precisely why At-Least-Once consumers must be idempotent.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kafka Streams Read-Process-Write Pipelines",
        scenario:
          "An aggregation job reads raw clicks from `clicks-topic`, updates RocksDB state, and writes windowed counts to `hourly-stats-topic`.",
        whyItFits:
          "Everything stays inside Kafka's transactional boundary (idempotent producer + atomic offset + changelog state store), making Scoped Effectively-Once genuinely hold.",
      },
      {
        system: "Stripe / Adyen Webhook Dispatchers",
        scenario:
          "Payment workers pull events via At-Least-Once queues and call external merchant APIs with an `Idempotency-Key` header.",
        whyItFits:
          "External HTTP endpoints sit outside broker transactions, so At-Least-Once + explicit idempotency keys prevents double-processing safely.",
      },
    ],
    tradeOffs: {
      pros: [
        "Scoped Effectively-Once eliminates state-store duplicates in closed stream-to-stream pipelines cleanly.",
        "Explicitly separating At-Most-Once vs. At-Least-Once lets teams match reliability cost to business criticality.",
      ],
      cons: [
        "Broker transactions add coordinator round-trip latency and `read_committed` consumer buffering overhead.",
        "Misunderstanding the boundary of 'exactly-once' leads to dangerous bugs when calling external HTTP APIs without idempotency.",
      ],
      useWhen:
        "Use `at_least_once` + consumer idempotency everywhere by default; enable `effectively_once_scoped` for pure broker-to-broker stream processors.",
      avoidWhen:
        "Never rely on broker transactions alone to protect non-transactional external APIs, emails, or SMS gateways.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational delivery-semantics state machine—NOT real Apache Kafka—modeling single-partition `at_most_once`, `at_least_once`, and `effectively_once_scoped` with `maxDeliveryAttempts = 3`.",
        "`effectively_once_scoped` models idempotent `(producerId, producerSeq)` deduplication and atomic offset/state commits strictly within the broker + transactional state-store boundary.",
      ],
      limitations: [
        "Does NOT provide global exactly-once delivery across arbitrary external HTTP webhooks, emails, or non-transactional third-party APIs.",
        "Does not simulate Kafka Transaction Coordinator two-phase commit markers (`ABORT`/`COMMIT`), `isolation.level=read_committed`, or network split-brain fencing (`epoch`).",
      ],
      disclaimer:
        "Educational simulation: 'effectively_once_scoped' holds ONLY inside the broker + transactional state-store boundary; external side effects still require consumer-side idempotency keys.",
    },
    glossaryTermIds: ["delivery-semantics", "idempotency", "dead-letter-queue"],
    references: [
      {
        id: "ref-confluent-eos",
        title: "Exactly-Once Semantics Are Possible: Here's How Apache Kafka Does It",
        source: "Confluent / Apache Kafka Blog (KIP-98)",
        url: "https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-kafka-does-it/",
        kind: "documentation",
        note: "Details idempotent producers, transactional offset commits, and the exact scope of read-process-write EOS.",
      },
      {
        id: "ref-ddia-ch11",
        title: "Designing Data-Intensive Applications — Chapter 11: Stream Processing (Fault Tolerance & Idempotence)",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Rigorous explanation of why global exactly-once across external side effects is impossible without idempotency.",
      },
    ],
  },

  // =========================================================================
  // 40. Dead Letter Queues & Retries
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t5-40-dead-letter-queues-and-retries",
    slug: "dead-letter-queues-and-retries",
    trackId: "track-05",
    trackSlug: "messaging-and-event-streaming",
    number: 40,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t5-39-delivery-semantics"],
    tags: ["dlq", "dead-letter-queue", "retries", "poison-pill", "resilience"],
    title: "Dead Letter Queues & Retries",
    subtitle: "Quarantining poison-pill failures so bounded retries never starve healthy jobs",
    summary:
      "Prevent failing downstream webhooks and poison-pill messages from jamming your main queue forever by bounding delivery attempts and routing exhausted failures into a Dead Letter Queue (DLQ).",
    learningObjectives: [
      "Identify the **poison-pill problem**, where a single permanently failing message re-queues infinitely and starves healthy queue throughput.",
      "Demonstrate how bounding retries (`maxDeliveryAttempts = 3`) and enabling a **Dead Letter Queue (`dlqEnabled = true`)** quarantines persistent failures cleanly.",
      "Design safe DLQ operational workflows: alerting, root-cause inspection, payload repair, and redrive back into the main queue.",
    ],
    theorySections: [
      {
        id: "dlq-poison-pill-starvation",
        heading: "Bounded Retries and the Poison-Pill Failure Mode",
        summary:
          "Retrying transient errors heals momentary hiccups, but unbounded retries on permanent failures turn one bad job into a queue-wide outage.",
        body: "When `worker-dispatch` sends webhooks to an unreliable `webhook-target` (`failureProbability = 0.55` when downstream failure is enabled), transient failures can often succeed on attempt 2 or 3. However, if a payload triggers a deterministic 400 schema error or `webhook-target` keeps failing repeatedly, **unbounded retries** (or disabling DLQ quarantine) cause that same failing job to loop back into `jobs-queue` forever. This is the **poison-pill problem**: failing messages consume worker slots, inflate `jobs-queue` depth, multiply downstream load (`3x` amplification under 3 retries), and starve healthy jobs.",
        keyPoints: [
          "Transient errors (503, network timeout) benefit from bounded retries with exponential backoff + jitter.",
          "Deterministic errors (400 Bad Request, malformed JSON, missing foreign key) should fail fast to DLQ rather than wasting retries.",
          "With `retriesEnabled = true`, `jobs-queue` allows up to `maxDeliveryAttempts = 3` attempts before giving up.",
        ],
      },
      {
        id: "dlq-quarantine-and-redrive",
        heading: "Dead Letter Queue Quarantine and Safe Redrive",
        summary:
          "Enabling a DLQ moves exhausted failures out of the main hot path into an isolated inspection queue without silent data loss.",
        body: "When `dlqEnabled` is turned ON in `jobs-queue`, any message exceeding `maxDeliveryAttempts` is evicted from the main queue and routed to the **Dead Letter Queue** (`dlqRouted` increments). Meanwhile, `jobs-queue` stays clear and `worker-dispatch` keeps delivering healthy webhooks. Unlike simply discarding failed jobs, a DLQ preserves the original payload, failure reason, attempt count, and timestamp so engineers can inspect the incident, fix the bug or wait for `webhook-target` recovery, and **redrive** quarantined messages back into `jobs-queue`.",
        keyPoints: [
          "A DLQ isolates failing jobs *without* silently deleting unrecoverable customer events.",
          "Always attach metadata (`firstFailureAt`, `lastErrorCode`, `attemptCount`) to DLQ envelopes for debugging.",
          "Never auto-redrive a DLQ blindly in an infinite loop—redrive only after confirming the root cause is resolved.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "mq-dlq-retries",
      defaultSeed: 5040,
      initialRps: 90,
      controls: {
        rpsRange: [40, 160, 20],
        presetsRps: [60, 90, 120],
        allowDlqToggle: true,
        allowRetriesToggle: true,
        allowDownstreamFailureToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        minDlqRouted: 3,
        requiredControlMatch: {
          dlqEnabled: true,
        },
      },
      accentMetricLabel: "DLQ & Retries",
    },
    guidedSteps: [
      {
        id: "dlq-step-1",
        title: "Observe Poison-Pill Retries With DLQ Disabled",
        instruction:
          "Run the baseline (`90 RPS`, `retriesEnabled = true`, `downstreamFailureEnabled = true`, `dlqEnabled = false`) and watch `jobs-queue`.",
        recommendedAction:
          "Start the simulation with DLQ disabled and observe failed webhook deliveries retrying up to 3 attempts without quarantining.",
        observationPrompt:
          "With `dlqEnabled = false`, exhausted failures drop or churn without entering a Dead Letter Queue for inspection, and `dlqRouted` stays at `0`.",
      },
      {
        id: "dlq-step-2",
        title: "Enable DLQ Quarantine for Exhausted Retries",
        instruction:
          "Toggle `DLQ` ON (`dlqEnabled = true`) while keeping Downstream Failure active, then reset metrics and let 25+ requests settle.",
        recommendedAction:
          "Enable DLQ, reset metrics, and observe `dlqRouted` climb to >= 3 as messages failing all 3 attempts quarantine cleanly.",
        observationPrompt:
          "Healthy requests settle normally while persistent 3-strike failures move cleanly into the DLQ (`dlqRouted >= 3`) instead of blocking `jobs-queue`.",
      },
      {
        id: "dlq-step-3",
        title: "Compare Retries ON vs. Retries OFF and Heal Downstream",
        instruction:
          "Test toggling `Retries` OFF (`maxDeliveryAttempts = 1`) vs. ON (`3`), then disable Downstream Failure to simulate webhook recovery.",
        recommendedAction:
          "Compare `dlqRouted` rate with Retries OFF vs. ON, then toggle Downstream Failure OFF to verify clean zero-DLQ steady state.",
        observationPrompt:
          "Disabling retries sends every single transient 55%-probability error straight to DLQ immediately, whereas 3 retries rescues ~83% (`1 - 0.55^3`) of transient failures before quarantining the remaining ~16.6%!",
      },
    ],
    experiments: [
      {
        id: "dlq-exp-retry-rescue-math",
        title: "Probability Rescue Effect of Bounded Retries",
        hypothesis:
          "Against a 55% independent failure rate, `retriesEnabled = false` (1 attempt) routes ~55% of traffic to DLQ, whereas `retriesEnabled = true` (3 attempts) reduces DLQ routing to `0.55^3 ≈ 16.6%`.",
        controlsToAdjust: [
          "DLQ -> ON, Downstream Failure -> ON",
          "Compare Retries -> OFF (1 attempt) vs. ON (3 attempts)",
        ],
        expectedObservation:
          "`dlqRouted` climbs over 3x faster with Retries OFF, proving bounded retries rescue transient flakiness while DLQ catches persistent failures.",
        takeaway:
          "Combine short bounded retries (`2–3` attempts with backoff+jitter) for transient blips with a DLQ to catch persistent failures.",
      },
      {
        id: "dlq-exp-downstream-recovery",
        title: "Downstream Recovery Eliminates New DLQ Ingress",
        hypothesis:
          "Turning `Downstream Failure` OFF drops `webhook-target` failure probability from `0.55` to `0`, halting all new DLQ routing immediately.",
        controlsToAdjust: [
          "DLQ -> ON",
          "Toggle Downstream Failure -> OFF",
        ],
        expectedObservation:
          "`dlqRouted` stops growing and settled success rate climbs toward 100%, representing the safe moment to redrive previously quarantined DLQ messages.",
        takeaway:
          "Only redrive DLQ items after confirming downstream health or deploying the schema fix that caused the original rejections.",
      },
    ],
    challenge: {
      id: "dlq-challenge-quarantine",
      title: "Quarantine Exhausted Webhook Failures in a DLQ",
      prompt:
        "Enable the Dead Letter Queue (`dlqEnabled = true`) while `webhook-target` experiences failures and let at least 25 requests settle with at least 3 messages safely routed to the DLQ.",
      hints: [
        "Turn ON the `DLQ` toggle (`dlqEnabled = true`) and keep `Downstream Failure` active.",
        "Wait until at least 25 requests settle and `dlqRouted >= 3` (if you want faster DLQ accumulation, you can also test with Retries OFF or wait a few seconds with Retries ON).",
      ],
      successMessage:
        "DLQ quarantine verified! Exhausted failures routed cleanly to the Dead Letter Queue without stalling healthy queue traffic.",
    },
    nodeExplanations: [
      {
        nodeId: "jobs-queue",
        label: "Main Queue / Queue + DLQ",
        role: "Bounded message queue (`maxQueueDepth = 48`) enforcing `maxDeliveryAttempts` (`3` with retries ON, `1` with retries OFF) and optional DLQ eviction.",
        healthyBehavior:
          "Re-queues transient errors up to `maxDeliveryAttempts` and quarantines exhausted messages into the DLQ (`dlqEnabled = true`) to protect main-queue latency.",
        failureMode:
          "Without a DLQ or max-attempt cap, poison-pill messages recycle endlessly or vanish silently without auditability.",
        tuningTip:
          "Pair DLQ routing with an immediate PagerDuty/Slack alert on `dlq_depth > 0` so failures are never forgotten in cold storage.",
      },
      {
        nodeId: "worker-dispatch",
        label: "Webhook Workers",
        role: "Pool of 6 workers (`8 ms` dispatch overhead) pulling jobs from `jobs-queue` and invoking `webhook-target`.",
        healthyBehavior:
          "Sustains 90+ RPS smoothly when transient failures either succeed on retry or drain rapidly into the DLQ.",
        failureMode:
          "All 6 worker slots get consumed by retry loops if retry caps are too high or downstream calls hang without strict timeouts.",
        tuningTip:
          "Separate fast first-attempt queues from delayed retry topics/queues so slow backoff retries do not block fresh arrivals.",
      },
      {
        nodeId: "webhook-target",
        label: "External Webhook",
        role: "Unreliable third-party HTTP endpoint (`~12 ms` latency, `55%` failure probability when Downstream Failure is enabled).",
        healthyBehavior:
          "Returns `2xx` responses consistently once healthy, allowing normal throughput and zero DLQ accumulation.",
        failureMode:
          "Sustained 5xx/4xx outages trigger retry amplification (`up to 3x`) across workers unless bounded retries and circuit breakers/DLQs cap blast radius.",
        tuningTip:
          "Include an `Idempotency-Key` header on every webhook dispatch so retrying after a read timeout never causes duplicate merchant actions.",
      },
    ],
    quiz: [
      {
        id: "dlq-q1",
        conceptTag: "poison-pill",
        question:
          "What is a **poison-pill message** in an asynchronous queue pipeline, and why is it dangerous without a DLQ?",
        options: [
          {
            id: "a",
            text: "A malformed or permanently unprocessable message that fails every delivery attempt, endlessly consuming worker capacity and blocking healthy jobs behind it.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "A message encrypted with TLS 1.3.",
            whyWrong: "TLS protects transport security and is unrelated to malformed/unhandled job payloads.",
          },
          {
            id: "c",
            text: "Any message larger than 512 bytes.",
            whyWrong: "Normal large messages process cleanly; poison pills are specifically messages that fail repeatedly.",
          },
          {
            id: "d",
            text: "A message that arrives when `totalLag` equals zero.",
            whyWrong: "Poison pills cause rising retries and lag rather than occurring only at zero lag.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without a max-attempt bound and DLQ quarantine, a single poison pill can spin workers at 100% CPU forever and stall healthy queue traffic.",
      },
      {
        id: "dlq-q2",
        conceptTag: "retry-vs-nonretryable",
        question:
          "A webhook worker receives HTTP `400 Bad Request: missing customer_id` from `webhook-target`. Should it retry 5 times with exponential backoff or route straight to the DLQ?",
        options: [
          {
            id: "a",
            text: "Route straight to the DLQ—400 schema validation errors are deterministic and will fail identically on every retry, wasting worker capacity.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Retry 50 times because every HTTP status code is transient.",
            whyWrong: "4xx client/schema errors (aside from 408/429) are deterministic bugs that retries cannot fix.",
          },
          {
            id: "c",
            text: "Acknowledge the message as `200 OK` and silently throw the payload away.",
            whyWrong: "Silently dropping failed events breaks auditability; DLQ preserves them for repair.",
          },
          {
            id: "d",
            text: "Delete the main queue and recreate it.",
            whyWrong: "Recreating the main queue destroys unrelated healthy messages.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Classify errors carefully: retry transient failures (`503`, `429`, timeouts) up to a cap, and send permanent `4xx` validation errors straight to the DLQ.",
      },
      {
        id: "dlq-q3",
        conceptTag: "retry-amplification",
        question:
          "Why does blindly setting `maxDeliveryAttempts = 20` on an already-overloaded downstream webhook make outages worse?",
        options: [
          {
            id: "a",
            text: "Every failing request turns into up to 20 retry attempts, creating 20x retry amplification that pins the struggling downstream down even longer.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It reduces CPU load on the downstream server by 20x.",
            whyWrong: "Retries *multiply* incoming request rate on the downstream target.",
          },
          {
            id: "c",
            text: "It automatically fixes malformed JSON payloads on attempt #10.",
            whyWrong: "Retries do not mutate or repair broken payloads.",
          },
          {
            id: "d",
            text: "It turns At-Least-Once into At-Most-Once.",
            whyWrong: "High retry caps stay At-Least-Once while maximizing retry storms.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Keep retry caps modest (`2–5`), add exponential backoff + jitter, and trip a circuit breaker or quarantine to DLQ during sustained outages.",
      },
      {
        id: "dlq-q4",
        conceptTag: "dlq-operations",
        question:
          "Your on-call dashboard alerts that 420 messages landed in `orders.dlq` over 10 minutes because a downstream partner had a brief schema regression (now fixed). What is the safest recovery step?",
        options: [
          {
            id: "a",
            text: "Inspect sample DLQ errors to confirm the fix applies, then rate-limited redrive those 420 messages back to the main queue while verifying consumer idempotency.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Purge `orders.dlq` permanently without reading it.",
            whyWrong: "Purging uninspected DLQ messages causes permanent customer data loss.",
          },
          {
            id: "c",
            text: "Blast all 420 messages plus 100k historical logs simultaneously without rate limits.",
            whyWrong: "Unthrottled redrives can cause a secondary overload spike on the newly recovered service.",
          },
          {
            id: "d",
            text: "Leave `orders.dlq` unmonitored forever.",
            whyWrong: "A DLQ without alerting and redrive runbooks is just a slower silent drop.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "DLQs are a quarantine staging area, not a trash can: inspect root causes, verify idempotency, fix the downstream issue, and redrive gradually.",
      },
      {
        id: "dlq-q5",
        conceptTag: "partitioned-log-dlq",
        question:
          "In a strictly ordered single-partition log (like Kafka), what subtle trade-off arises when you divert a failing message to a DLQ?",
        options: [
          {
            id: "a",
            text: "Moving message #5 to a DLQ allows message #6 (e.g., `OrderShipped` for the same key) to advance ahead of #5 (`OrderCreated`), breaking per-key ordering unless handled carefully.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sending one message to a DLQ formats the entire broker disk.",
            whyWrong: "DLQs are normal topics/queues and never format disks.",
          },
          {
            id: "c",
            text: "Partitioned logs prohibit consumers from writing to any second topic.",
            whyWrong: "Consumers routinely produce failed records to a DLQ topic.",
          },
          {
            id: "d",
            text: "Diverting #5 automatically deletes messages #1–#4.",
            whyWrong: "Prior committed offsets remain unaffected.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "In ordered logs, you must choose between **blocking the partition** (pausing #6 until #5 succeeds, preserving strict per-key order at the cost of head-of-line blocking) or **DLQ diversion** (keeping throughput moving while flagging out-of-order keys).",
      },
    ],
    realWorldUseCases: [
      {
        system: "AWS SQS Redrive Policy (`maxReceiveCount` -> DLQ)",
        scenario:
          "After `maxReceiveCount = 3` failed processing attempts, SQS automatically moves the message to a designated `*-dlq` queue.",
        whyItFits:
          "Prevents poison pills from exhausting Lambda/ECS worker concurrency while preserving failed payloads for CloudWatch-triggered inspection and one-click console redrive.",
      },
      {
        system: "Uber / Confluent Non-Blocking Kafka Retry Topics + DLQ",
        scenario:
          "Failed events move through progressive delayed retry topics (`retry-30s -> retry-5m -> dlq`) before landing in cold quarantine.",
        whyItFits:
          "Avoids blocking healthy partitions during transient outages while enforcing bounded attempts and full auditability.",
      },
    ],
    tradeOffs: {
      pros: [
        "Protects healthy queue throughput and worker pools from infinite poison-pill retry loops.",
        "Preserves failed payloads and error metadata for post-incident debugging and safe replay.",
      ],
      cons: [
        "Can break strict per-entity ordering when later events for the same key proceed while an earlier event sits in the DLQ.",
        "Requires operational discipline (monitoring, retention policies, redrive tooling) or DLQs silently turn into data graveyards.",
      ],
      useWhen:
        "Any production queue pipeline handling external APIs, evolving schemas, or untrusted user inputs where individual messages may fail repeatedly.",
      avoidWhen:
        "Strict global/per-key ordering forbids skipping any single failed record (where pausing/circuit-breaking the partition is preferred over skipping to a DLQ).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model configures `jobs-queue` (`maxQueueDepth = 48`) with `maxDeliveryAttempts = 3` when retries are enabled (`1` when disabled) and `webhook-target` failure probability `0.55` when Downstream Failure is active.",
        "Assumes immediate re-enqueue on failure without modeling exponential backoff wait queues between retry attempts.",
      ],
      limitations: [
        "Does not model separate delayed retry topics (`retry-5s`, `retry-60s`), `backoff + jitter` sleep timers, or operator redrive from DLQ back into `jobs-queue`.",
        "Does not differentiate deterministic 4xx errors from transient 5xx timeouts in `webhook-target`.",
      ],
      disclaimer:
        "Educational DES abstraction illustrating bounded retries and DLQ quarantine; production systems combine DLQs with exponential backoff + jitter and explicit redrive runbooks.",
    },
    glossaryTermIds: [
      "dead-letter-queue",
      "exponential-backoff-jitter",
      "idempotency",
    ],
    references: [
      {
        id: "ref-aws-sqs-dlq",
        title: "Amazon SQS Dead-Letter Queues & Redrive Policies",
        source: "Amazon Web Services Documentation",
        url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html",
        kind: "documentation",
        note: "Covers `maxReceiveCount`, poison-pill isolation, and safe DLQ redrive workflows.",
      },
      {
        id: "ref-eip-dead-letter",
        title: "Enterprise Integration Patterns — Dead Letter Channel",
        source: "Gregor Hohpe & Bobby Woolf, Addison-Wesley (2003)",
        url: "https://www.enterpriseintegrationpatterns.com/patterns/messaging/DeadLetterChannel.html",
        kind: "book",
        note: "Canonical messaging pattern defining quarantine channels for undeliverable or invalid messages.",
      },
    ],
  },
];
