import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_03_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 17. Caching Fundamentals
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-17-caching-fundamentals",
    slug: "caching-fundamentals",
    trackId: "track-03",
    trackSlug: "caching",
    number: 17,
    order: 1,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["t1-01-client-server-architecture"],
    tags: ["caching", "locality", "hit-ratio", "ram-vs-disk", "tail-latency"],
    title: "Caching Fundamentals",
    subtitle: "Exploiting temporal locality in fast memory to shield slow origin storage",
    summary:
      "Understand why serving repeated reads from in-memory RAM collapses p95 latency and multiplies effective system throughput, and why small drops in cache hit ratio trigger huge spikes in database load.",
    learningObjectives: [
      "Calculate effective average latency and origin-load reduction from a given cache hit ratio and miss penalty.",
      "Explain why temporal locality and skewed Zipfian access distributions make small RAM caches extraordinarily effective.",
      "Demonstrate how losing the cache layer exposes the backing database's lower concurrency ceiling under steady read traffic.",
    ],
    theorySections: [
      {
        id: "cf-locality-and-speed",
        heading: "Memory Hierarchy and Temporal Locality",
        summary:
          "Caching places a small, low-latency memory tier in front of durable storage because real workloads repeatedly read the same hot subset of keys.",
        body: "Serving a row from an in-memory cache like Redis (`redis-cache`, ~2 ms service time) is an order of magnitude faster than querying a disk-backed relational database (`pg-primary`, ~42 ms mean service time with 4 concurrent slots). Caching works because real traffic rarely accesses keys uniformly: under Zipfian or Pareto skew, a tiny fraction of popular items—product pages, user sessions, trending posts—absorbs the vast majority of reads (temporal locality). In this lab, `pg-primary` can sustain only ~95 RPS on its own (4 slots / 42 ms). Placing `redis-cache` in front at an ~85% hit ratio reduces origin traffic to ~27 RPS at 180 RPS total load, keeping p95 latency comfortably below 65 ms.",
        keyPoints: [
          "Effective latency follows: T_avg = H × T_hit + (1 - H) × T_miss, where H is the cache hit ratio.",
          "Caching trades a modest amount of RAM capacity and eventual consistency for massive gains in read throughput and tail latency.",
          "Hot-key skew (e.g., 85% of reads targeting 25% of the keyspace) lets a small cache shelter a much larger database.",
        ],
      },
      {
        id: "cf-miss-amplification",
        heading: "Why Hit Ratio Drops Amplify Database Load Nonlinearly",
        summary:
          "Database load scales with the miss ratio (1 - H), meaning seemingly small drops in hit ratio multiply origin traffic.",
        body: "Engineers often misread a drop from 95% to 85% cache hit ratio as a minor 10% regression. In reality, origin traffic depends on the miss ratio `(1 - H)`: moving from 5% misses to 15% misses triples database queries (3x origin load!). At 360 RPS, an 85% hit ratio sends ~54 RPS to `pg-primary`—still healthy—whereas a cold or crashed cache sends all 360 RPS straight to `pg-primary` (~95 RPS capacity), instantaneously filling its 16-slot queue and driving timeouts and HTTP 503 drops.",
        keyPoints: [
          "Origin RPS = Total Read RPS × (1 - Hit Ratio): every percentage point lost at high hit ratios hurts disproportionately.",
          "A cache failure turns a healthy 180 RPS workload into an immediate origin saturation event if the DB wasn't provisioned for 100% miss traffic.",
          "Always measure both cache hit ratio and downstream origin saturation together rather than treating cache metrics in isolation.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "cache-fundamentals-read",
      defaultSeed: 3017,
      initialRps: 180,
      controls: {
        rpsRange: [40, 480, 20],
        presetsRps: [80, 180, 360],
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 65,
        minCacheHitRatio: 0.7,
      },
      accentMetricLabel: "Hit Ratio >= 70%",
    },
    guidedSteps: [
      {
        id: "cf-step-1",
        title: "Observe Warm-Cache Steady State at 180 RPS",
        instruction:
          "Run the simulation at the default 180 RPS and watch requests flow from `app-tier` into `redis-cache`, with only cache misses continuing to `pg-primary`.",
        recommendedAction: "Let at least 25 requests settle at 180 RPS and inspect cache hit ratio and p95 latency.",
        observationPrompt:
          "After cold startup fills the hot working set, hit ratio climbs above 70–80%, keeping `pg-primary` lightly loaded and p95 under 65 ms.",
      },
      {
        id: "cf-step-2",
        title: "Scale Traffic to 360 RPS With Cache Healthy",
        instruction:
          "Raise traffic to 360 RPS—nearly 4x the raw capacity of `pg-primary`—and verify how the cache absorbs the majority of read load.",
        recommendedAction: "Click the 360 RPS preset and observe `pg-primary` utilization versus `redis-cache` hit ratio.",
        observationPrompt:
          "Because ~80%+ of reads terminate at `redis-cache` in ~10 ms total, `pg-primary` handles only the remaining misses without overflowing.",
      },
      {
        id: "cf-step-3",
        title: "Simulate Cache Node Failure",
        instruction:
          "Trigger a node crash on `redis-cache` at 180 RPS to observe the impact of losing the caching tier, then recover it to pass the challenge.",
        recommendedAction: "Crash `redis-cache`, watch error rate spike, then recover `redis-cache` and reset to re-warm.",
        observationPrompt:
          "With `redis-cache` offline, requests fail or fall back onto an overwhelmed origin; recovering the cache restores sub-65 ms p95.",
      },
    ],
    experiments: [
      {
        id: "cf-exp-hit-ratio-headroom",
        title: "Cache Headroom Beyond Origin Capacity",
        hypothesis:
          "Doubling traffic from 180 RPS to 360 RPS while the cache is warm will keep error rate near 0% even though `pg-primary` alone caps at ~95 RPS.",
        controlsToAdjust: ["RPS -> 180, then 360"],
        expectedObservation:
          "Hit ratio stays above 75%, `pg-primary` queue remains shallow, and p95 latency stays well below uncached DB saturation levels.",
        takeaway:
          "In-memory caching multiplies effective read capacity without upgrading database hardware.",
      },
      {
        id: "cf-exp-cold-vs-warm",
        title: "Cold-Cache Warmup Penalty",
        hypothesis:
          "Resetting the simulation sends an initial burst of misses to `pg-primary` before hot keys populate `redis-cache` and lift the cumulative hit ratio past 70%.",
        controlsToAdjust: ["Reset simulation at 180 RPS", "Watch first 10 vs. first 40 settled requests"],
        expectedObservation:
          "Early requests experience ~60 ms+ miss latencies as keys populate; subsequent hits drop to ~10 ms and pull p95 down sharply.",
        takeaway:
          "Newly booted or flushed caches run hot on the origin DB during warmup—pre-warming critical keys avoids launch-day outages.",
      },
    ],
    challenge: {
      id: "cf-challenge-warm-hit-ratio",
      title: "Sustain >= 70% Hit Ratio Under 180+ RPS",
      prompt:
        "Keep `redis-cache` healthy and warm at operational read traffic (180 RPS or higher) until at least 25 requests settle with cache hit ratio >= 70% and p95 latency <= 65 ms.",
      hints: [
        "Make sure `redis-cache` is not crashed and let enough requests run after reset for the hot keyspace to warm up.",
        "If you tested 360 or 480 RPS and saw queueing, return to 180 RPS and reset so early cold misses average out cleanly.",
      ],
      successMessage:
        "Challenge complete! Your warm cache absorbed most reads at 2 ms, keeping p95 <= 65 ms and protecting `pg-primary`.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Generates steady read traffic at the configured RPS with a 1800 ms client timeout budget.",
        healthyBehavior:
          "Receives fast ~10 ms responses on cache hits and ~60 ms responses on cache misses.",
        failureMode:
          "Observes elevated p95 latency during cold warmup or HTTP 5xx errors if `redis-cache` crashes.",
        tuningTip:
          "Track client-observed p95 alongside hit ratio; high hit ratios still hurt if miss latency spikes.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Stateless API layer (16 concurrent slots, 3 ms processing) forwarding lookups to `redis-cache`.",
        healthyBehavior:
          "Dispatches lookups smoothly with minimal queueing across its 16 worker slots.",
        failureMode:
          "Can exhaust worker threads if downstream miss queries stall for hundreds of milliseconds.",
        tuningTip:
          "Keep cache client timeouts tight (e.g., 50–100 ms) so a dead cache fails fast instead of wedging app workers.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "In-memory key-value store (32-key capacity, 8000 ms TTL, 2 ms hit / 4 ms miss handling) fronting the database.",
        healthyBehavior:
          "Serves repeated hot-key reads in 2 ms and forwards only cold/expired misses across the 6 ms link to `pg-primary`.",
        failureMode:
          "When crashed or flushed, hit ratio drops to zero and downstream origin load surges immediately.",
        tuningTip:
          "Size RAM capacity to hold at least the active hot working set (the 20–25% of keys generating 80%+ of reads).",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Authoritative disk-backed database (4 concurrent slots, ~42 ms mean query latency).",
        healthyBehavior:
          "Serves only the 15–25% cache-miss tail comfortably below its ~95 RPS saturation ceiling.",
        failureMode:
          "Queue depth (16) overflows rapidly if cache hit ratio collapses under high read traffic.",
        tuningTip:
          "Never assume the cache stays at 99% hit rate forever—provision DB headroom or circuit breakers for cold-start bursts.",
      },
    ],
    quiz: [
      {
        id: "cf-q1",
        conceptTag: "effective-latency-math",
        question:
          "A service has a 2 ms cache hit path, a 62 ms cache miss path (including origin DB query), and an 80% cache hit ratio. What is the expected average latency?",
        options: [
          {
            id: "a",
            text: "14.0 ms",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "32.0 ms",
            whyWrong: "32.0 ms is the unweighted midpoint (2 + 62)/2, ignoring that 80% of requests take the fast 2 ms path.",
          },
          {
            id: "c",
            text: "50.0 ms",
            whyWrong: "50.0 ms swaps the hit and miss weights (0.2 × 2 + 0.8 × 62).",
          },
          {
            id: "d",
            text: "2.0 ms",
            whyWrong: "2.0 ms is only the hit path; the remaining 20% misses still raise the average above 2 ms.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Average latency = 0.80 × 2 ms + 0.20 × 62 ms = 1.6 ms + 12.4 ms = 14.0 ms.",
      },
      {
        id: "cf-q2",
        conceptTag: "miss-ratio-amplification",
        question:
          "Your cache hit ratio drops from 98% to 90% at constant 1,000 RPS. How does read load on the origin database change?",
        options: [
          {
            id: "a",
            text: "Origin load increases by 8%.",
            whyWrong: "An 8-percentage-point drop in hit ratio is not an 8% relative change in misses.",
          },
          {
            id: "b",
            text: "Origin load multiplies by 5x (from 20 RPS to 100 RPS).",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Origin load decreases because fewer keys are cached.",
            whyWrong: "Fewer cache hits directly produce more origin misses, increasing database load.",
          },
          {
            id: "d",
            text: "Origin load stays unchanged at 1,000 RPS.",
            whyWrong: "Only misses reach the origin; at 98% hit ratio only 20 RPS hit the DB.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Origin queries equal RPS × (1 - Hit Ratio). Moving from 2% misses (20 RPS) to 10% misses (100 RPS) is a 5x surge in database traffic.",
      },
      {
        id: "cf-q3",
        conceptTag: "temporal-locality",
        question:
          "Why can a 32-entry or 10 GB RAM cache dramatically accelerate a database holding millions of rows?",
        options: [
          {
            id: "a",
            text: "Because compression shrinks millions of rows into 10 GB losslessly.",
            whyWrong: "Caching relies on storing a subset of active keys, not compressing the entire database.",
          },
          {
            id: "b",
            text: "Because skewed access patterns (temporal locality) concentrate most reads onto a small hot working set.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Because caches bypass TCP/IP networking entirely.",
            whyWrong: "Remote caches like Redis still use TCP/IP over the network; their speed comes from RAM lookup and avoiding disk/query execution.",
          },
          {
            id: "d",
            text: "Because databases refuse to cache index pages in RAM.",
            whyWrong: "Databases do have internal buffer pools, but application caches avoid SQL parsing, joins, and serialization overhead.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Real-world read distributions are heavily skewed: caching just the hottest 10–25% of keys typically satisfies 75–95% of incoming read volume.",
      },
      {
        id: "cf-q4",
        conceptTag: "cold-cache-risk",
        question:
          "In the simulation, why does p95 latency briefly start higher right after resetting before settling below 65 ms?",
        options: [
          {
            id: "a",
            text: "Because `redis-cache` starts empty (cold), forcing initial lookups for each key to miss and query `pg-primary`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because `app-tier` runs JIT compilation for the first 30 seconds.",
            whyWrong: "The DES model uses constant 3 ms `app-tier` processing; initial latency comes from cold cache misses hitting the 42 ms DB.",
          },
          {
            id: "c",
            text: "Because `pg-primary` intentionally throttles the first 20 connections.",
            whyWrong: "The database does not throttle cold connections; miss latency is simply ~42 ms versus 2 ms on a cache hit.",
          },
          {
            id: "d",
            text: "Because `client-read` waits for a 3-way TLS handshake on every request.",
            whyWrong: "The topology models steady request flows without per-request TLS handshake delays.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "An empty cache experiences cold-start misses until repeated reads populate the hot working set in RAM.",
      },
      {
        id: "cf-q5",
        conceptTag: "cache-sizing-rule",
        question:
          "Your origin database sustains at most 100 RPS, and peak traffic is 500 RPS. What minimum cache hit ratio is required just to keep the database below 100% saturation?",
        options: [
          {
            id: "a",
            text: "20%",
            whyWrong: "At a 20% hit ratio, 80% (400 RPS) hits the DB—4x over its 100 RPS limit.",
          },
          {
            id: "b",
            text: "50%",
            whyWrong: "At 50%, 250 RPS hits the DB, still saturating its 100 RPS capacity.",
          },
          {
            id: "c",
            text: "80%",
            whyWrong: undefined,
          },
          {
            id: "d",
            text: "99%",
            whyWrong: "99% leaves plenty of margin (5 RPS), but the minimum threshold to stay under 100 RPS is 80%.",
          },
        ],
        correctOptionId: "c",
        explanation:
          "To keep 500 × (1 - H) <= 100 RPS, (1 - H) must be <= 0.20, meaning Hit Ratio H >= 80%.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Facebook Social Graph Caching (Memcached / TAO)",
        scenario:
          "Serving billions of profile, feed, and relationship reads per second without melting backing MySQL shards.",
        whyItFits:
          "Social graph reads vastly outnumber writes and exhibit extreme hot-key skew around active users and viral posts.",
      },
      {
        system: "E-Commerce Product Catalog & Pricing Pages",
        scenario:
          "High-traffic retail storefronts caching rendered SKU metadata and catalog descriptions in Redis.",
        whyItFits:
          "Thousands of shoppers read the same popular SKUs every second while catalog edits happen infrequently.",
      },
    ],
    tradeOffs: {
      pros: [
        "Orders-of-magnitude latency improvement (sub-millisecond to low-ms RAM reads vs. tens of ms DB queries).",
        "Absorbs read bursts without forcing expensive horizontal sharding of the primary database.",
      ],
      cons: [
        "Introduces eventual consistency / stale data windows between origin writes and cache updates.",
        "Adds operational failure modes: cold-start thundering herds and cache-tier memory limits.",
      ],
      useWhen:
        "Workload is read-heavy with skewed key popularity and tolerates short-lived staleness or explicit invalidation.",
      avoidWhen:
        "Every read is unique (zero locality), writes dominate reads, or strict linearizable freshness is mandatory on every lookup.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Read workload exhibits skewed popularity (`hotKeyFraction: 0.85` over 25% of the `36`-key space) so a 32-entry cache fits the hot working set.",
        "Origin database latency (~42 ms mean) is significantly slower than in-memory cache lookup (2 ms).",
      ],
      limitations: [
        "Models single-node cache memory rather than multi-shard Redis clusters or CPU/network serialization overhead of large payloads.",
        "Assumes read-only lookup traffic in this baseline preset before introducing write policies in later lessons.",
      ],
      disclaimer:
        "Educational DES model demonstrating hit-ratio math and origin offloading; real deployments must also budget for network bandwidth, object serialization, and eviction tuning.",
    },
    glossaryTermIds: ["cache-hit-ratio", "tail-latency", "rtt"],
    references: [
      {
        id: "ref-nishtala-memcache-2013",
        title: "Scaling Memcache at Facebook",
        source: "USENIX NSDI 2013 (Nishtala et al.)",
        kind: "paper",
        note: "Industry landmark describing how Memcache absorbs massive read amplification in front of MySQL clusters.",
      },
      {
        id: "ref-ddia-ch1-cache",
        title: "Designing Data-Intensive Applications — Chapter 1 & Chapter 5",
        source: "O'Reilly Media (Martin Kleppmann)",
        kind: "book",
        note: "Covers read-scaling fan-out, caching layers, and freshness vs. latency trade-offs.",
      },
    ],
  },

  // =========================================================================
  // 18. Cache Aside
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-18-cache-aside",
    slug: "cache-aside",
    trackId: "track-03",
    trackSlug: "caching",
    number: 18,
    order: 2,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 16,
    prerequisites: ["t3-17-caching-fundamentals"],
    tags: ["caching", "cache-aside", "lazy-loading", "invalidation", "redis"],
    title: "Cache Aside",
    subtitle: "Application-managed lazy loading with cache deletion on writes",
    summary:
      "Master the industry's most ubiquitous caching pattern—Cache-Aside (Lazy Loading)—where the application orchestrates cache reads, database fallback on misses, cache population, and delete-on-write invalidation.",
    learningObjectives: [
      "Trace the exact 3-step read path and 2-step write-invalidation path of the Cache-Aside pattern.",
      "Explain why Cache-Aside populates only keys that are actually requested (lazy loading) and survives cache downtime gracefully.",
      "Identify the race condition between concurrent reads and writes that can briefly leave stale values in Cache-Aside.",
    ],
    theorySections: [
      {
        id: "ca-lazy-loading-flow",
        heading: "How Cache-Aside (Lazy Loading) Works",
        summary:
          "In Cache-Aside, the cache sits 'to the side' of the database: the application code talks to both stores explicitly.",
        body: "Unlike transparent inline proxies, a Cache-Aside cache has zero awareness of the backing database. On a read, `app-tier` first queries `redis-cache` (`GET key`). On a hit, `app-tier` returns the cached payload in ~10 ms total without touching `pg-primary`. On a miss, `app-tier` queries `pg-primary` (~42 ms), writes the fetched record back into `redis-cache` (`SET key value EX ttl`), and returns the result. Because entries enter `redis-cache` only when requested, unused database rows never waste expensive RAM. Even better, if `redis-cache` goes offline, a well-written application can treat every lookup as a miss and degrade directly to `pg-primary` (assuming capacity suffices).",
        keyPoints: [
          "Read path: App checks Cache -> Hit returns fast; Miss queries DB -> App writes Cache -> Returns response.",
          "Lazy population ensures cache RAM stores only actively requested working-set keys.",
          "Cache and DB remain decoupled: the cache requires no custom database driver or connector plugin.",
        ],
      },
      {
        id: "ca-write-invalidation-and-races",
        heading: "Delete-on-Write Invalidation and Concurrent Races",
        summary:
          "Updating the database and deleting (rather than updating) the cache key avoids dual-write overwrite races.",
        body: "When mutating a record under Cache-Aside, engineers face a classic choice: update the cache key or delete (`DEL`) it after committing to `pg-primary`. Deleting is strongly preferred because two concurrent writers (`W1` then `W2`) updating cache asynchronously can overwrite newer data with older data (`W2` commits DB last, but `W1`'s cache `SET` lands last). Deleting the key forces the next reader to lazily reload fresh state. Even with `DEL`, a narrow race exists if a slow reader misses, reads old value `V1` from `pg-primary`, gets preempted while a writer commits `V2` and deletes the key, and then the slow reader writes stale `V1` into `redis-cache`—which is why Cache-Aside always pairs invalidation with a bounded TTL safety net.",
        keyPoints: [
          "Prefer `DB Write -> Cache DEL` over `DB Write -> Cache SET` to prevent out-of-order concurrent writer overwrites.",
          "Always attach a TTL to Cache-Aside entries so rare read-vs-write race anomalies self-heal.",
          "Initial cold requests suffer a slight latency penalty (miss + cache-write overhead) before subsequent hits accelerate.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "cache-aside-pattern",
      defaultSeed: 3018,
      initialRps: 180,
      controls: {
        rpsRange: [40, 480, 20],
        presetsRps: [80, 180, 340],
        allowCachePolicy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        minCacheHitRatio: 0.7,
        requiredControlMatch: { writePolicy: "cache_aside" },
      },
      accentMetricLabel: "Cache-Aside Active",
    },
    guidedSteps: [
      {
        id: "ca-step-1",
        title: "Verify Cache-Aside Policy and Warmup",
        instruction:
          "Ensure `Write Policy:` is set to `Cache-Aside` and run the simulation at 180 RPS so lazy loading populates hot keys into `redis-cache`.",
        recommendedAction: "Confirm Write Policy = Cache-Aside, run >= 25 requests at 180 RPS.",
        observationPrompt:
          "First-time requests for a key miss to `pg-primary`, populate `redis-cache`, and convert subsequent lookups into 2 ms cache hits.",
      },
      {
        id: "ca-step-2",
        title: "Compare Against Write-Through Policy",
        instruction:
          "Switch `Write Policy:` temporarily to `Write-Through` and observe how write operations change cache vs. DB traffic, then switch back to `Cache-Aside`.",
        recommendedAction: "Toggle Write Policy to Write-Through for a few seconds, observe p95, then restore Cache-Aside.",
        observationPrompt:
          "Notice that Cache-Aside leaves cache management lazy on read misses, whereas Write-Through forces synchronous origin writes on every mutation.",
      },
    ],
    experiments: [
      {
        id: "ca-exp-lazy-load-burst",
        title: "Lazy-Loading Throughput Scaling",
        hypothesis:
          "Stepping load from 80 RPS to 340 RPS under Cache-Aside will preserve >= 70% hit ratio once hot keys are lazily loaded.",
        controlsToAdjust: ["Write Policy -> Cache-Aside", "RPS -> 80, then 340"],
        expectedObservation:
          "Misses occur primarily during initial warmup; once populated, 340 RPS settles smoothly with high hit ratio.",
        takeaway:
          "Lazy loading scales read-heavy endpoints naturally without pre-populating unused keys.",
      },
      {
        id: "ca-exp-cache-crash-recovery",
        title: "Cache Failure and Cold Recovery",
        hypothesis:
          "Crashing and recovering `redis-cache` flushes in-memory state, forcing Cache-Aside to lazily re-populate keys from `pg-primary`.",
        controlsToAdjust: ["Crash `redis-cache`", "Recover `redis-cache`"],
        expectedObservation:
          "Errors occur during outage; after recovery, a brief wave of misses re-warms the cache back above 70% hit ratio.",
        takeaway:
          "Cache-Aside treats cached entries as disposable derivatives of the database, making recovery straightforward.",
      },
    ],
    challenge: {
      id: "ca-challenge-lazy-load",
      title: "Operate Cache-Aside at >= 70% Hit Ratio",
      prompt:
        "Configure `Write Policy` to `Cache-Aside` and run traffic until at least 25 requests settle with a cache hit ratio of 70% or higher.",
      hints: [
        "Select `Cache-Aside` in the `Write Policy:` dropdown.",
        "Reset and run at 180 RPS with `redis-cache` healthy so lazy loading warms the working set past 70%.",
      ],
      successMessage:
        "Success! Cache-Aside lazily populated hot keys on demand and achieved >= 70% hit ratio.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Sends application read requests without knowing whether data comes from `redis-cache` or `pg-primary`.",
        healthyBehavior:
          "Sees fast responses once `app-tier` lazily warms popular keys.",
        failureMode:
          "Experiences elevated miss latency during cold cache starts or node restarts.",
        tuningTip:
          "Use client-side jittered retries only for idempotent reads when cache nodes fail over.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Orchestrates the Cache-Aside pattern: checks `redis-cache` first, falls back to `pg-primary` on miss, and populates the cache.",
        healthyBehavior:
          "Keeps cache population logic explicit in application services with clean fallback handling.",
        failureMode:
          "Bugs in invalidation paths (forgetting `DEL` on write) cause long-lived stale reads until TTL expires.",
        tuningTip:
          "Encapsulate Cache-Aside read/invalidate logic inside a single repository helper so every writer remembers invalidation.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Passive in-memory key-value store containing only lazily loaded entries and TTLs.",
        healthyBehavior:
          "Serves hits in 2 ms and holds only actively requested keys without wasting RAM on cold data.",
        failureMode:
          "Loses all entries on crash/restart, triggering a cold-start miss wave upon recovery.",
        tuningTip:
          "Set sensible TTLs as a safety net against missed invalidations or read/write race conditions.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "System of record queried directly by `app-tier` whenever a Cache-Aside lookup misses.",
        healthyBehavior:
          "Handles initial cold misses and write transactions with low concurrency pressure.",
        failureMode:
          "Can be overwhelmed if a sudden cache flush sends 100% of lazy-load misses concurrently.",
        tuningTip:
          "Combine Cache-Aside with singleflight or pre-warming scripts before deploying empty cache clusters.",
      },
    ],
    quiz: [
      {
        id: "ca-q1",
        conceptTag: "cache-aside-sequence",
        question:
          "In the Cache-Aside pattern, which component is responsible for querying the database on a cache miss and writing the result into the cache?",
        options: [
          {
            id: "a",
            text: "The Redis cache node itself via an internal SQL plugin",
            whyWrong: "A cache that fetches from the database autonomously is Read-Through, not Cache-Aside.",
          },
          {
            id: "b",
            text: "The application server (`app-tier`)",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "The database trigger engine pushing updates on every `SELECT`",
            whyWrong: "Database `SELECT` queries do not fire triggers to populate external caches in Cache-Aside.",
          },
          {
            id: "d",
            text: "The client browser via HTTP `Cache-Control` headers",
            whyWrong: "Browser caching is client-side HTTP caching, whereas Cache-Aside is server-side application orchestration.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "In Cache-Aside, the application explicitly orchestrates both stores: read cache -> on miss read DB -> populate cache.",
      },
      {
        id: "ca-q2",
        conceptTag: "delete-vs-update-on-write",
        question:
          "Why is deleting (`DEL`) the cache key after a database write usually safer than updating (`SET`) the cache key in Cache-Aside?",
        options: [
          {
            id: "a",
            text: "Deleting reduces database write latency by skipping the primary key index.",
            whyWrong: "Cache `DEL` has no effect on database index updates.",
          },
          {
            id: "b",
            text: "Deleting prevents two concurrent writers from leaving the older writer's value in cache after the newer DB commit wins.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "`SET` is unsupported in Redis once a key already exists.",
            whyWrong: "Redis `SET` overwrites existing keys normally.",
          },
          {
            id: "d",
            text: "Deleting guarantees 100% cache hit ratio immediately afterward.",
            whyWrong: "Deleting actually causes the next read to miss once so it can reload fresh data.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Concurrent `SET` operations can arrive out of order relative to DB commits; invalidating with `DEL` forces the next reader to load the latest committed state.",
      },
      {
        id: "ca-q3",
        conceptTag: "cache-aside-resilience",
        question:
          "What is a major operational advantage of Cache-Aside when caching non-critical or fallback-capable data?",
        options: [
          {
            id: "a",
            text: "Only requested keys consume RAM (lazy loading), and the app can fall back to the DB if the cache is unreachable.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It eliminates stale reads completely without needing TTLs.",
            whyWrong: "Cache-Aside still suffers stale windows if invalidation fails or races with concurrent reads.",
          },
          {
            id: "c",
            text: "It performs asynchronous batch writes to reduce DB IOPS on mutations.",
            whyWrong: "Batching deferred writes in cache memory is Write-Back, not Cache-Aside.",
          },
          {
            id: "d",
            text: "It keeps application code completely unaware of caching.",
            whyWrong: "Application code explicitly implements the Cache-Aside get/miss/set flow.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Lazy loading avoids wasting RAM on cold rows and keeps the cache decoupled so the application remains functional during cache maintenance.",
      },
      {
        id: "ca-q4",
        conceptTag: "read-write-race",
        question:
          "Reader R1 misses cache and reads old value `V1` from the DB. Before R1 writes `V1` to cache, Writer W2 updates the DB to `V2` and deletes the cache key. R1 then resumes and writes `V1` to cache. How do production systems mitigate this stale-cache residue?",
        options: [
          {
            id: "a",
            text: "Never store TTLs so `V1` stays cached permanently.",
            whyWrong: "Omitting TTL would make the stale `V1` entry persist indefinitely!",
          },
          {
            id: "b",
            text: "Always pair Cache-Aside entries with a bounded TTL (or delayed double-delete / versioned keys) so stale values self-heal.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Switch the database to `READ UNCOMMITTED` isolation.",
            whyWrong: "`READ UNCOMMITTED` allows dirty reads and worsens data consistency.",
          },
          {
            id: "d",
            text: "Disable cache invalidation on writes completely.",
            whyWrong: "Skipping invalidation makes stale data the default instead of a rare race condition.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Setting a bounded TTL guarantees any rare read-before-write race expires naturally; critical paths can also use delayed double-delete or monotonic version checks.",
      },
      {
        id: "ca-q5",
        conceptTag: "cold-miss-penalty",
        question:
          "Which statement accurately describes the latency of a Cache-Aside cache miss?",
        options: [
          {
            id: "a",
            text: "It is slightly slower than an uncached DB query because it includes a failed cache lookup plus populating the cache.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It is identical to a cache hit latency.",
            whyWrong: "A miss must traverse the slower origin database.",
          },
          {
            id: "c",
            text: "It avoids querying the database by returning an empty placeholder.",
            whyWrong: "Cache-Aside fetches real data from the origin DB on a miss.",
          },
          {
            id: "d",
            text: "It writes to the database twice before returning.",
            whyWrong: "A read miss performs one DB read and one cache write.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Every miss pays the extra cache-check hop (~2 ms) and cache population overhead in addition to the DB query, which is why high hit ratios matter.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Redis + PostgreSQL User Profile Service",
        scenario:
          "Microservices check `user:{id}` in Redis before querying PostgreSQL on miss, and `DEL user:{id}` when a user edits their bio.",
        whyItFits:
          "Simple to implement in any language SDK, stores only active users in RAM, and degrades cleanly if Redis restarts.",
      },
      {
        system: "GitHub / SaaS Permission & Repository Metadata Caching",
        scenario:
          "API servers lazily cache parsed repository settings and team membership lists in Memcached/Redis with TTL safety nets.",
        whyItFits:
          "Millions of dormant repositories never consume cache memory while active repositories enjoy millisecond lookups.",
      },
    ],
    tradeOffs: {
      pros: [
        "Dead-simple mental model with zero special cache-provider DB plugins required.",
        "Optimal RAM efficiency: only requested hot keys are loaded into memory.",
      ],
      cons: [
        "Cache logic leaks into application code across every service that reads or mutates the entity.",
        "Cold misses incur 3 hops (check cache, read DB, populate cache) and rare read/write races require TTL guardrails.",
      ],
      useWhen:
        "Building general-purpose read-heavy microservices with standard Redis or Memcached clusters where you control application repositories.",
      avoidWhen:
        "Multiple legacy apps mutate the same DB without sharing invalidation code, or strict inline cache abstraction is needed.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Application server (`app-tier`) coordinates cache lookup and miss fallback cleanly.",
        "Read-dominated traffic (`hotKeyFraction: 0.85`) warms the 32-entry cache rapidly.",
      ],
      limitations: [
        "The DES model abstracts explicit `GET`/`SET` round-trips into a single cache-node inspection + miss forwarding step for clarity.",
        "Does not explicitly inject concurrent read-vs-write race anomalies into Cache-Aside entries.",
      ],
      disclaimer:
        "Educational representation of Cache-Aside lazy loading; production systems must also implement invalidation on write paths and bounded TTLs.",
    },
    glossaryTermIds: ["cache-aside", "cache-hit-ratio", "tail-latency"],
    references: [
      {
        id: "ref-nishtala-ca-2013",
        title: "Scaling Memcache at Facebook (Section 3: Look-aside Cache & Leases)",
        source: "USENIX NSDI 2013 (Nishtala et al.)",
        kind: "paper",
        note: "Details real-world Cache-Aside invalidation races and how Facebook used leases to prevent stale overwrites.",
      },
      {
        id: "ref-aws-caching-patterns",
        title: "Database Caching Strategies Using Redis — Cache-Aside",
        source: "Amazon Web Services Whitepaper",
        kind: "documentation",
        note: "Canonical engineering breakdown of lazy-loading flow, delete-on-write invalidation, and TTL pairing.",
      },
    ],
  },

  // =========================================================================
  // 19. Read Through
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-19-read-through",
    slug: "read-through",
    trackId: "track-03",
    trackSlug: "caching",
    number: 19,
    order: 3,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 15,
    prerequisites: ["t3-18-cache-aside"],
    tags: ["caching", "read-through", "inline-cache", "cdn", "abstraction"],
    title: "Read Through",
    subtitle: "Delegating cache-miss loading directly to an inline cache provider",
    summary:
      "Compare Read-Through caching against Cache-Aside: instead of the application juggling two connections on a miss, the cache provider sits inline and transparently fetches from the origin database.",
    learningObjectives: [
      "Distinguish Read-Through from Cache-Aside by identifying which layer owns the origin database fallback on a miss.",
      "Explain why Read-Through simplifies application code and encourages centralized coalescing, serialization, and schema consistency.",
      "Evaluate why Read-Through introduces tighter coupling and a critical inline dependency compared to Cache-Aside.",
    ],
    theorySections: [
      {
        id: "rt-inline-abstraction",
        heading: "Moving Miss Handling Into the Cache Layer",
        summary:
          "In Read-Through, the application treats the cache as its sole read interface; the cache itself queries the origin on a miss.",
        body: "With Cache-Aside, every microservice reading a user or product must know how to query both `redis-cache` and `pg-primary`, convert row formats, and populate cache keys consistently. Read-Through shifts that responsibility inline into the cache provider (or a dedicated caching proxy/library). When `app-tier` requests key `k-7`, it talks only to `redis-cache`. If `k-7` is present, `redis-cache` returns it in 2 ms. If `k-7` misses, `redis-cache` itself calls `pg-primary`, caches the result internally, and returns it to `app-tier`. At the network and latency level, Read-Through exhibits nearly identical steady-state hit ratios and miss penalties to Cache-Aside—the primary difference is architectural ownership.",
        keyPoints: [
          "Application code issues one call (`cache.get(key)`) instead of branching on hit vs. miss.",
          "Because all misses funnel through the cache provider, Read-Through naturally centralizes request coalescing and consistent key formatting.",
          "CDNs (Cloudflare, CloudFront) and Hibernate/JCache/DynamoDB Accelerator (DAX) are classic Read-Through implementations.",
        ],
      },
      {
        id: "rt-coupling-and-availability",
        heading: "Coupling, Data Model Constraints, and Inline Blast Radius",
        summary:
          "Putting the cache directly on the critical path simplifies clients but makes cache-tier availability and provider plugins mandatory.",
        body: "Read-Through comes with real architectural trade-offs. First, the cache provider must understand how to query the backing store—easy for HTTP origins (CDNs) or single-table key-value stores (DynamoDB DAX), harder for complex SQL joins across multiple tables. Second, Read-Through caches generally store uniform serialized objects matching the origin loader, reducing flexibility for app-specific derived views. Third, because `app-tier` no longer holds a direct fallback path to `pg-primary`, crashing `redis-cache` cuts the inline path completely unless a bypass circuit breaker exists.",
        keyPoints: [
          "Best suited for uniform key-by-ID lookups, object storage, and HTTP/CDN edge caching.",
          "Complex multi-table aggregations or ad-hoc SQL queries remain awkward inside generic Read-Through loaders.",
          "If the Read-Through cache/proxy crashes, traffic cannot reach the origin unless the client implements an emergency bypass.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "read-through-inline",
      defaultSeed: 3019,
      initialRps: 180,
      controls: {
        rpsRange: [40, 480, 20],
        presetsRps: [80, 180, 340],
        allowCachePolicy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        minCacheHitRatio: 0.7,
        requiredControlMatch: { writePolicy: "read_through" },
      },
      accentMetricLabel: "Read-Through Active",
    },
    guidedSteps: [
      {
        id: "rt-step-1",
        title: "Activate Read-Through Policy",
        instruction:
          "Verify `Write Policy:` is set to `Read-Through` and observe how `app-tier` delegates all reads to `redis-cache`, which forwards misses inline to `pg-primary`.",
        recommendedAction: "Ensure Write Policy = Read-Through and let >= 25 requests settle at 180 RPS.",
        observationPrompt:
          "Latency and hit ratio closely mirror Cache-Aside (>= 70% hits), but the cache layer owns miss resolution transparently.",
      },
      {
        id: "rt-step-2",
        title: "Test Inline Dependency With Node Crash",
        instruction:
          "Crash `redis-cache` while `Read-Through` is active to observe how an inline cache failure blocks all downstream reads.",
        recommendedAction: "Crash `redis-cache`, note the 100% failure spike, then recover and reset.",
        observationPrompt:
          "Because Read-Through places the cache directly in series between `app-tier` and `pg-primary`, cache outage immediately disrupts reads unless bypassed.",
      },
    ],
    experiments: [
      {
        id: "rt-exp-throughput-comparison",
        title: "Read-Through vs. Cache-Aside Steady-State Performance",
        hypothesis:
          "Under identical 180 RPS and 340 RPS read traffic, Read-Through achieves virtually the same hit ratio and p95 latency as Cache-Aside.",
        controlsToAdjust: ["Write Policy -> Read-Through vs. Cache-Aside", "RPS -> 180, then 340"],
        expectedObservation:
          "Both lazy-loading strategies settle at >75% hit ratio and sub-40 ms p95 once hot keys load.",
        takeaway:
          "Choosing Read-Through over Cache-Aside is primarily an architectural ownership and coupling decision, not a raw hit-rate boost.",
      },
      {
        id: "rt-exp-inline-blast-radius",
        title: "Inline Cache Availability Sensitivity",
        hypothesis:
          "Crashing `redis-cache` under Read-Through halts request completion until the inline cache node recovers.",
        controlsToAdjust: ["Write Policy -> Read-Through", "Crash `redis-cache`"],
        expectedObservation:
          "Error rate jumps immediately because `app-tier` relies on the inline cache proxy to reach `pg-primary`.",
        takeaway:
          "Production Read-Through layers (like DAX or CDNs) must be deployed highly available across zones with health-checked failover.",
      },
    ],
    challenge: {
      id: "rt-challenge-inline-hit",
      title: "Operate Read-Through Inline at >= 70% Hit Ratio",
      prompt:
        "Keep `Write Policy` set to `Read-Through` and process at least 25 settled requests while sustaining a cache hit ratio >= 70%.",
      hints: [
        "Confirm `Write Policy:` is set to `Read-Through`.",
        "Keep `redis-cache` healthy at 180 RPS so inline lazy loading warms the hot working set past 70%.",
      ],
      successMessage:
        "Well done! Read-Through transparently satisfied >= 70% of reads inline while offloading `pg-primary`.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Sends read traffic expecting consistent single-API responses regardless of cache hit or miss.",
        healthyBehavior:
          "Receives uniform responses at ~10 ms on hits and ~60 ms on misses.",
        failureMode:
          "Suffers immediate failures if the inline cache tier drops offline.",
        tuningTip:
          "Use Read-Through behind an API gateway or CDN when uniform TTL caching works across all consumers.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Simplified stateless tier issuing reads solely to `redis-cache` without managing DB miss fallback logic.",
        healthyBehavior:
          "Remains lean and free of duplicated cache-population boilerplate across services.",
        failureMode:
          "Cannot automatically route around a dead Read-Through node unless explicit bypass fallback logic is added.",
        tuningTip:
          "Keep Read-Through loaders focused on clean `getById` semantics rather than arbitrary ad-hoc query strings.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Inline Read-Through provider/proxy executing lookup, origin fetch on miss, and cache storage transparently.",
        healthyBehavior:
          "Handles hits in 2 ms and delegates misses across the 6 ms link to `pg-primary` automatically.",
        failureMode:
          "Single inline bottleneck if deployed without replication or multi-AZ redundancy.",
        tuningTip:
          "Pair Read-Through with Write-Through or explicit invalidation hooks so cached objects do not drift stale.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Backing store invoked directly by the Read-Through cache loader on cold or expired misses.",
        healthyBehavior:
          "Receives low, predictable miss traffic without direct coupling to every upstream app microservice.",
        failureMode:
          "Saturates if TTLs expire simultaneously across hot keys without singleflight coalescing.",
        tuningTip:
          "Monitor origin connection pools carefully because the cache proxy—not each app pod—now owns origin DB connections.",
      },
    ],
    quiz: [
      {
        id: "rt-q1",
        conceptTag: "read-through-vs-cache-aside",
        question:
          "What is the defining architectural difference between Read-Through and Cache-Aside?",
        options: [
          {
            id: "a",
            text: "In Read-Through, the cache provider itself fetches missing data from the origin DB; in Cache-Aside, the application does.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Read-Through pre-loads the entire database at boot time; Cache-Aside loads lazily.",
            whyWrong: "Both Read-Through and Cache-Aside are lazy-loading strategies that populate keys on first miss.",
          },
          {
            id: "c",
            text: "Read-Through never uses TTLs or eviction policies.",
            whyWrong: "Read-Through caches rely heavily on TTLs and LRU/LFU eviction just like Cache-Aside.",
          },
          {
            id: "d",
            text: "Cache-Aside sits inline in front of the DB while Read-Through sits off to the side.",
            whyWrong: "That reverses the two topologies: Read-Through is inline; Cache-Aside sits to the side.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Both patterns lazy-load on miss, but Read-Through encapsulates the DB fallback inside the cache/proxy tier rather than inside application code.",
      },
      {
        id: "rt-q2",
        conceptTag: "real-world-read-through",
        question:
          "Which production infrastructure component is the classic example of Read-Through caching?",
        options: [
          {
            id: "a",
            text: "A Content Delivery Network (CDN) edge PoP fetching missing `/assets/logo.png` from an S3 origin automatically",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "An application controller manually running `redis.get()`, `pg.query()`, and `redis.set()`",
            whyWrong: "Manual `get -> query -> set` in app code is Cache-Aside.",
          },
          {
            id: "c",
            text: "A nightly cron job exporting CSV reports to cold object storage",
            whyWrong: "Scheduled batch exports are not inline Read-Through caching.",
          },
          {
            id: "d",
            text: "A database Write-Ahead Log (WAL) streaming changes to a replica",
            whyWrong: "WAL replication maintains durable database replicas, not inline Read-Through lookup proxies.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "CDNs and managed inline caches like AWS DynamoDB Accelerator (DAX) sit inline: callers issue one request, and the cache transparently pulls from origin on misses.",
      },
      {
        id: "rt-q3",
        conceptTag: "read-through-tradeoff",
        question:
          "Why do engineering teams often stick with Cache-Aside over Read-Through when using standard Redis with a relational SQL database?",
        options: [
          {
            id: "a",
            text: "Standard Redis does not natively execute arbitrary application SQL queries or ORM joins on a cache miss.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Read-Through is physically incapable of achieving more than a 50% hit ratio.",
            whyWrong: "Hit ratio depends on working-set locality and capacity, not whether loading is inline or app-driven.",
          },
          {
            id: "c",
            text: "Cache-Aside requires zero network hops to reach Redis.",
            whyWrong: "Cache-Aside still communicates with Redis over the network.",
          },
          {
            id: "d",
            text: "Read-Through forces every read to bypass RAM and hit disk.",
            whyWrong: "Read-Through serves cache hits directly from fast RAM.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Vanilla Redis is a data-structure server, not a SQL proxy; building custom Read-Through loaders only pays off when a uniform proxy/library (e.g., DAX, CDN, Hibernate L2) fits the data model.",
      },
      {
        id: "rt-q4",
        conceptTag: "inline-availability",
        question:
          "If a Read-Through proxy sits directly in series between `app-tier` and `pg-primary` with no fallback bypass, what happens when the cache tier crashes?",
        options: [
          {
            id: "a",
            text: "Reads fail immediately because `app-tier` has no direct path to `pg-primary`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Reads seamlessly accelerate because one network hop was removed.",
            whyWrong: "Removing a required inline proxy breaks connectivity rather than accelerating requests.",
          },
          {
            id: "c",
            text: "`pg-primary` broadcasts responses directly to `client-read`.",
            whyWrong: "Databases do not bypass the application tier to speak directly to end-user clients.",
          },
          {
            id: "d",
            text: "Hit ratio increases to 100% automatically.",
            whyWrong: "A crashed cache serves 0% hits.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Inline Read-Through creates a hard availability dependency on the cache layer unless replicated HA clusters or client bypass circuits are configured.",
      },
      {
        id: "rt-q5",
        conceptTag: "centralized-coalescing",
        question:
          "What subtle benefit does Read-Through offer over ad-hoc Cache-Aside when 10 different microservices read the same `Product` entity?",
        options: [
          {
            id: "a",
            text: "Consistent key naming, serialization format, TTL policy, and miss coalescing are enforced in one place instead of duplicated 10 times.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Each microservice gets to invent its own incompatible JSON format for the same Redis key.",
            whyWrong: "Incompatible formats across services is a bug of uncoordinated Cache-Aside, which centralized Read-Through prevents.",
          },
          {
            id: "c",
            text: "Microservices no longer need authentication or rate limiting.",
            whyWrong: "Caching patterns do not eliminate API security controls.",
          },
          {
            id: "d",
            text: "It removes the need for a backing database entirely.",
            whyWrong: "Read-Through still relies on the origin database as the durable source of truth.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Centralizing cache miss loading behind a single Read-Through layer prevents key-format drift and simplifies cross-team maintenance.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloudflare / CloudFront Origin-Pull CDN",
        scenario:
          "Edge PoPs intercept HTTP GETs; cache hits return immediately from edge RAM/NVMe while misses trigger an automatic origin pull.",
        whyItFits:
          "HTTP origins have uniform URL keys and standard `Cache-Control` semantics ideal for inline Read-Through proxies.",
      },
      {
        system: "Amazon DynamoDB Accelerator (DAX)",
        scenario:
          "Applications point DynamoDB SDK calls at the DAX cluster endpoint; DAX transparently serves hits in microseconds or queries DynamoDB on miss.",
        whyItFits:
          "Key-value and item-level DynamoDB APIs map cleanly onto an inline Read-Through cache without application rewrite.",
      },
    ],
    tradeOffs: {
      pros: [
        "Keeps application business logic clean by abstracting cache-miss population out of callers.",
        "Standardizes serialization, TTLs, and miss-coalescing across multiple consumer services.",
      ],
      cons: [
        "Requires cache/proxy plugins or an inline service that knows how to query the origin store.",
        "Creates a critical-path dependency on cache availability unless bypassed or deployed multi-AZ.",
      ],
      useWhen:
        "Access patterns are uniform key-based lookups (CDNs, object stores, key-value DBs, ORM L2 caches) shared across many consumers.",
      avoidWhen:
        "You run plain Redis over complex SQL queries or need graceful direct-to-DB fallback during cache outages.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Inline cache (`redis-cache`) knows how to fetch missing keys directly from `pg-primary`.",
        "Write mutations in this scenario invalidate cached keys rather than buffering dirty writes.",
      ],
      limitations: [
        "DES topology uses the same physical link layout (`app-tier -> redis-cache -> pg-primary`) to model inline miss forwarding cleanly.",
        "Does not model multi-region CDN origin shielding hierarchies.",
      ],
      disclaimer:
        "Conceptual inline Read-Through model; real implementations like DAX or CDNs also include cluster replication and origin-shielding options.",
    },
    glossaryTermIds: ["cache-aside", "cache-hit-ratio", "tail-latency"],
    references: [
      {
        id: "ref-rfc9111-rt",
        title: "RFC 9111: HTTP Caching",
        source: "IETF Standards Track (2022)",
        url: "https://www.rfc-editor.org/rfc/rfc9111",
        kind: "rfc",
        note: "Defines standard inline Read-Through HTTP proxy/CDN caching semantics, freshness lifetimes, and revalidation.",
      },
      {
        id: "ref-aws-dax-rt",
        title: "Database Caching Strategies Using Redis — Read-Through",
        source: "Amazon Web Services Whitepaper",
        kind: "documentation",
        note: "Contrasts inline Read-Through provider architecture against application-driven Cache-Aside.",
      },
    ],
  },

  // =========================================================================
  // 20. Write Through
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-20-write-through",
    slug: "write-through",
    trackId: "track-03",
    trackSlug: "caching",
    number: 20,
    order: 4,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t3-19-read-through"],
    tags: ["caching", "write-through", "consistency", "durability", "writes"],
    title: "Write Through",
    subtitle: "Synchronous cache-and-database updates for strong freshness and durability",
    summary:
      "Explore Write-Through caching, where every write synchronously updates both the cache and the durable database before returning success—eliminating cold-read penalties on new writes at the cost of higher write latency.",
    learningObjectives: [
      "Trace the synchronous write path of Write-Through caching and contrast its latency profile with Cache-Aside and Write-Back.",
      "Explain why Write-Through guarantees durable persistence in the backing database and keeps cache warm immediately after writes.",
      "Identify why Write-Through wastes RAM on write-once/never-read data unless paired with eviction or TTLs, and why dual-write atomicity requires care.",
    ],
    theorySections: [
      {
        id: "wt-synchronous-durability",
        heading: "Synchronous Dual Updates: Consistency Over Raw Write Speed",
        summary:
          "Write-Through updates the cache and waits for the backing database commit before acknowledging the client write.",
        body: "When an application mutates a record under Cache-Aside, it invalidates the key, forcing the very next reader to suffer a cold cache miss (~60 ms). Write-Through solves that cold-read penalty and stale-cache risk by routing writes synchronously through the cache tier: `redis-cache` updates its in-memory entry AND immediately forwards the write to `pg-primary`, returning success to `app-tier` only after `pg-primary` persists the mutation. In this simulation (where 25% of traffic represents writes), every write pays the full ~42 ms `pg-primary` latency, keeping p95 higher than pure read-hit workloads—but every subsequent read of that freshly written key hits in 2 ms with zero stale window.",
        keyPoints: [
          "Write path: App -> Cache updates entry -> Cache writes DB synchronously -> Ack returns after DB commit.",
          "Zero dirty-data loss risk on cache crash because durable `pg-primary` already holds every acknowledged write.",
          "Pairs naturally with Read-Through so newly written objects are immediately hot and fresh for readers.",
        ],
      },
      {
        id: "wt-pitfalls-and-churn",
        heading: "Write Latency Tax, Cache Pollution, and Partial Failure",
        summary:
          "Write-Through pays full database latency on every write and caches items that may never be read back.",
        body: "Write-Through is never free. First, write throughput and tail latency remain bound by `pg-primary` (`maxConcurrency: 4`, ~95 RPS write ceiling)—if write volume surges past origin capacity, synchronous writes queue and fail just like uncached DB writes. Second, writing infrequently read data (such as audit logs or rarely opened receipts) through the cache fills limited RAM with cold entries, evicting genuinely hot read keys unless eviction/admission rules protect them. Third, without a coordinator or strict ordering, if the DB write succeeds and the cache update fails (or vice versa), brief inconsistency can appear—production teams mitigate this with DB-commit-first ordering, TTLs, or CDC (Change Data Capture) synchronization.",
        keyPoints: [
          "Write p95 latency equals Cache hop + DB write latency (~60 ms+); caching does NOT accelerate synchronous Write-Through writes.",
          "Cache pollution occurs when write-heavy, read-rarely keys consume scarce RAM capacity.",
          "Exceeding origin DB write capacity saturates `pg-primary` directly because no writes are buffered or coalesced.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "write-through-sync",
      defaultSeed: 3020,
      initialRps: 160,
      controls: {
        rpsRange: [40, 400, 20],
        presetsRps: [80, 160, 300],
        allowCachePolicy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxErrorRate: 0.02,
        requiredControlMatch: { writePolicy: "write_through" },
      },
      accentMetricLabel: "Write-Through Sync",
    },
    guidedSteps: [
      {
        id: "wt-step-1",
        title: "Observe Synchronous Write-Through at 160 RPS",
        instruction:
          "Verify `Write Policy:` is set to `Write-Through` and run at 160 RPS (25% writes, 75% reads). Watch the write fraction traverse all the way to `pg-primary`.",
        recommendedAction: "Let >= 25 requests settle at 160 RPS with Write Policy = Write-Through.",
        observationPrompt:
          "At 160 RPS (~40 writes/s + ~15 read misses/s = ~55 DB ops/s), `pg-primary` handles the synchronous write stream cleanly with <= 2% error rate.",
      },
      {
        id: "wt-step-2",
        title: "Push Traffic to 300–400 RPS to Expose DB Write Ceiling",
        instruction:
          "Increase traffic to 300 or 400 RPS while keeping `Write-Through` active and watch `pg-primary` utilization and queue depth.",
        recommendedAction: "Switch RPS to 300 or 400 and observe DB queueing and tail latency.",
        observationPrompt:
          "Because every write synchronously blocks on `pg-primary`, high write RPS saturates the 4-slot origin DB much sooner than read-only workloads.",
      },
    ],
    experiments: [
      {
        id: "wt-exp-write-latency-vs-write-back",
        title: "Write-Through vs. Write-Back Tail Latency",
        hypothesis:
          "Under the exact same 160 RPS workload (25% writes), `Write-Through` exhibits noticeably higher p95 latency than `Write-Back` because writes wait for `pg-primary`.",
        controlsToAdjust: ["RPS -> 160", "Write Policy -> Write-Through, then Write-Back"],
        expectedObservation:
          "In Write-Through, the 25% synchronous writes push p95 up into the ~55–80 ms DB range; switching to Write-Back drops p95 sharply.",
        takeaway:
          "Write-Through deliberately pays DB commit latency on writes to guarantee zero dirty-cache data loss.",
      },
      {
        id: "wt-exp-crash-zero-data-loss",
        title: "Cache Crash With Zero Dirty Data Loss",
        hypothesis:
          "Crashing `redis-cache` under `Write-Through` loses zero acknowledged writes because every write already committed to `pg-primary`.",
        controlsToAdjust: ["Write Policy -> Write-Through", "Crash and recover `redis-cache`"],
        expectedObservation:
          "While outages disrupt live requests, `dataLossEvents` stays 0—unlike Write-Back where buffered dirty keys are lost.",
        takeaway:
          "Write-Through is the safest choice when durability of every acknowledged mutation is non-negotiable.",
      },
    ],
    challenge: {
      id: "wt-challenge-sync-durability",
      title: "Run Healthy Synchronous Write-Through",
      prompt:
        "Keep `Write Policy` set to `Write-Through` and settle at least 25 requests with an error rate <= 2%.",
      hints: [
        "Ensure `Write Policy:` is `Write-Through` and `redis-cache` is healthy.",
        "If you tested 400 RPS and saturated `pg-primary`, return to 160 RPS (or 80 RPS) and reset.",
      ],
      successMessage:
        "Passed! Every acknowledged write was synchronously persisted to `pg-primary` and warmed in `redis-cache` with <= 2% errors.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Sends a 75% read / 25% write workload expecting immediate durability on writes and fast hits on reads.",
        healthyBehavior:
          "Reads return in ~10 ms on cache hits; synchronous writes complete in ~60 ms once `pg-primary` commits.",
        failureMode:
          "Timeouts and 503 errors climb quickly if write volume exceeds `pg-primary`'s ~95 ops/s ceiling.",
        tuningTip:
          "Dimension `pg-primary` IOPS and concurrency for peak write RPS—Write-Through cannot shield the DB from writes.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Forwards reads and writes into the Write-Through cache layer and awaits synchronous commit confirmation.",
        healthyBehavior:
          "Holds requests open slightly longer for writes without losing durability guarantees.",
        failureMode:
          "Worker slots fill up if slow database writes back-pressure upstream connections.",
        tuningTip:
          "Separate read timeouts from stricter write timeouts or use dedicated write worker pools under heavy mutation load.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Stores clean (`dirty: false`) cached records and forwards every write synchronously to `pg-primary`.",
        healthyBehavior:
          "Maintains `dirtyEntries = 0` and immediately warms newly written keys for upcoming reads.",
        failureMode:
          "If RAM fills with write-once/read-never keys, useful hot read keys get evicted prematurely.",
        tuningTip:
          "Set aggressive TTLs or size capacity carefully when write-heavy keys are rarely read back.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Commits every Write-Through mutation synchronously before success is acknowledged.",
        healthyBehavior:
          "Remains 100% authoritative with zero risk of unpersisted dirty cache buffers.",
        failureMode:
          "Saturates when combined cache-miss reads plus synchronous writes exceed ~95 ops/s.",
        tuningTip:
          "Use Write-Through for financial, configuration, or session-authority data where losing an acknowledged write is unacceptable.",
      },
    ],
    quiz: [
      {
        id: "wt-q1",
        conceptTag: "write-through-mechanics",
        question:
          "What defines the Write-Through caching policy when an application updates a key?",
        options: [
          {
            id: "a",
            text: "Both the cache and the durable database are updated synchronously before success is returned to the caller.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Only the cache is updated immediately; the database is updated minutes later in a batch.",
            whyWrong: "Deferring database writes asynchronously in memory is Write-Back (Write-Behind), not Write-Through.",
          },
          {
            id: "c",
            text: "The cache key is deleted and never populated until a future read arrives.",
            whyWrong: "Deleting the key on write is Cache-Aside invalidation.",
          },
          {
            id: "d",
            text: "The database is updated asynchronously only when the cache node gracefully shuts down.",
            whyWrong: "Write-Through persists every write synchronously to the DB immediately.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Write-Through keeps cache and database synchronized on the critical write path by waiting for both updates to succeed.",
      },
      {
        id: "wt-q2",
        conceptTag: "write-through-latency",
        question:
          "Why does Write-Through exhibit higher p95 latency than Write-Back when 25% of requests are writes?",
        options: [
          {
            id: "a",
            text: "Because every write must wait for the slow ~42 ms `pg-primary` commit instead of returning in 2 ms from cache RAM.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because Write-Through encrypts keys with 4096-bit RSA on every read.",
            whyWrong: "Write-Through does not require per-read asymmetric encryption.",
          },
          {
            id: "c",
            text: "Because Write-Through disables cache hits on reads.",
            whyWrong: "Reads still hit in 2 ms; only writes wait on the origin DB.",
          },
          {
            id: "d",
            text: "Because Write-Through drops 25% of packets intentionally.",
            whyWrong: "Write-Through does not drop packets; the added latency is genuine synchronous DB persistence.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Since 25% of requests traverse `pg-primary` (~42 ms+), the slowest 5% (p95) reflects database write latency rather than 2 ms cache speed.",
      },
      {
        id: "wt-q3",
        conceptTag: "durability-on-crash",
        question:
          "A Write-Through cache node loses power suddenly. How many previously acknowledged writes are lost?",
        options: [
          {
            id: "a",
            text: "Zero, because every acknowledged write was already committed synchronously to `pg-primary`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All writes from the past 500 ms flush window are permanently lost.",
            whyWrong: "Losing buffered writes from a flush window is the failure mode of Write-Back, not Write-Through.",
          },
          {
            id: "c",
            text: "Half of all writes, depending on whether LRU or LFU was active.",
            whyWrong: "Eviction policies do not determine durability of acknowledged Write-Through commits.",
          },
          {
            id: "d",
            text: "All read-only keys are corrupted in the backing database.",
            whyWrong: "Cache crashes never corrupt committed rows inside `pg-primary`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Write-Through guarantees zero dirty-buffer loss on cache crash because the backing database is always updated before returning success.",
      },
      {
        id: "wt-q4",
        conceptTag: "write-through-pollution",
        question:
          "Your service writes 10,000 one-time billing invoices per minute that users rarely view afterward. What happens if you route all invoice writes through a small Write-Through cache?",
        options: [
          {
            id: "a",
            text: "Cold invoice records churn through RAM and evict genuinely hot read keys (cache pollution), lowering overall hit ratio.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Database write IOPS drop to zero.",
            whyWrong: "Write-Through still writes every single invoice synchronously to the DB.",
          },
          {
            id: "c",
            text: "Read hit ratio automatically rises to 100%.",
            whyWrong: "Evicting hot keys for write-once items reduces read hit ratio.",
          },
          {
            id: "d",
            text: "The database stops enforcing unique primary key constraints.",
            whyWrong: "Caching policies never disable relational database constraints.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Write-Through eagerly caches every written item; for write-once/read-rarely keys, it wastes scarce RAM and degrades hot-key hit rates.",
      },
      {
        id: "wt-q5",
        conceptTag: "read-after-write-freshness",
        question:
          "What key advantage does Write-Through (paired with Read-Through) hold over Cache-Aside immediately after a user updates their profile?",
        options: [
          {
            id: "a",
            text: "The updated profile is already warm and fresh in cache, avoiding both a cold miss and stale-data windows.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It reduces write latency below memory access speed.",
            whyWrong: "Write-Through increases write latency because it awaits synchronous DB persistence.",
          },
          {
            id: "c",
            text: "It removes the need for a database primary key.",
            whyWrong: "Databases still require primary keys and schemas.",
          },
          {
            id: "d",
            text: "It prevents any other user from reading the profile for 60 seconds.",
            whyWrong: "Write-Through immediately serves the fresh cached value to subsequent readers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because Write-Through populates the cache atomically alongside the DB write, the very next read hits immediately with fresh data.",
      },
    ],
    realWorldUseCases: [
      {
        system: "CPU L1/L2 Hardware Caches (Write-Through Mode) & Storage Controllers",
        scenario:
          "Enterprise storage arrays with Write-Through policy write blocks to both controller cache and non-volatile storage before host ACK.",
        whyItFits:
          "Guarantees zero acknowledged write loss on controller power failure while accelerating immediate re-reads.",
      },
      {
        system: "Feature Flag & Configuration Control Planes",
        scenario:
          "Admin edits update PostgreSQL and Redis synchronously via a central config service, keeping read-heavy flag checks hot and consistent.",
        whyItFits:
          "Config changes are infrequent (latency-tolerant) and must appear fresh immediately across all readers.",
      },
    ],
    tradeOffs: {
      pros: [
        "Zero dirty-data loss if the cache node crashes; durable storage is always up to date.",
        "Newly written records are immediately warm and consistent in cache for subsequent reads.",
      ],
      cons: [
        "Higher write latency: every write waits for synchronous backing-database persistence.",
        "Can pollute finite cache memory with write-once items that are rarely read back.",
      ],
      useWhen:
        "Data durability and read-after-write freshness matter more than ultra-low write latency, and written items are likely to be read soon.",
      avoidWhen:
        "Sustaining high-frequency write bursts (metrics, counters, IoT ingestion) or writing mostly cold archival records.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Simulated workload issues ~25% write requests alongside 75% reads (`cacheWritePolicy: 'write_through'`).",
        "Cache and DB updates complete cleanly without partial split-brain failure when both nodes are healthy.",
      ],
      limitations: [
        "Models synchronous write cost as traversing `pg-primary`; does not model distributed two-phase commit (2PC) across independent cache and SQL clusters.",
        "Does not separate distinct read vs. write key popularity distributions.",
      ],
      disclaimer:
        "Educational Write-Through model; real systems updating separate cache and DB clusters must handle partial failures (e.g., DB commit succeeds while cache write times out).",
    },
    glossaryTermIds: ["write-through", "cache-hit-ratio", "tail-latency"],
    references: [
      {
        id: "ref-hennessy-patterson-wt",
        title: "Computer Architecture: A Quantitative Approach — Cache Write Policies",
        source: "Morgan Kaufmann (Hennessy & Patterson)",
        kind: "book",
        note: "Foundational hardware and systems comparison of Write-Through vs. Write-Back latency, bandwidth, and coherence.",
      },
      {
        id: "ref-aws-write-through",
        title: "Database Caching Strategies Using Redis — Write-Through",
        source: "Amazon Web Services Whitepaper",
        kind: "documentation",
        note: "Covers pairing Write-Through with Read-Through, cache churn trade-offs, and TTL mitigation.",
      },
    ],
  },

  // =========================================================================
  // 21. Write Back
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-21-write-back",
    slug: "write-back",
    trackId: "track-03",
    trackSlug: "caching",
    number: 21,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t3-20-write-through"],
    tags: ["caching", "write-back", "write-behind", "dirty-buffer", "throughput"],
    title: "Write Back",
    subtitle: "Sub-millisecond buffered writes with asynchronous flush—and data-loss trade-offs",
    summary:
      "Discover how Write-Back (Write-Behind) caching absorbs heavy write bursts in fast RAM for sub-35 ms p95 latency and write coalescing, while exposing ungraceful crash windows where dirty buffers can be lost.",
    learningObjectives: [
      "Explain how Write-Back buffers dirty entries in cache memory and flushes them asynchronously to durable storage.",
      "Demonstrate how Write-Back coalesces repeated updates to hot keys and keeps p95 write latency near read-hit latency.",
      "Quantify the durability risk of un-flushed dirty entries when a Write-Back cache node crashes before flushing.",
    ],
    theorySections: [
      {
        id: "wb-async-buffering",
        heading: "Buffering Writes in Memory for Speed and Coalescing",
        summary:
          "Write-Back acknowledges writes as soon as cache RAM accepts them, flushing dirty keys asynchronously in batches.",
        body: "When an application must ingest thousands of view-counter increments, telemetry heartbeats, or game-state ticks per second, waiting 42 ms per write on `pg-primary` creates an immediate bottleneck. Write-Back (also called Write-Behind) flips the contract: `redis-cache` writes the update into RAM, marks the entry `dirty: true`, and returns success immediately in ~2 ms (`~10 ms` total client latency). Periodically (every `500 ms` in this simulation, or when a dirty entry is evicted), `redis-cache` flushes accumulated dirty entries asynchronously to `pg-primary`. Better still, if key `k-3` is updated 50 times within 500 ms, Write-Back coalesces all 50 mutations into a single final DB flush—cutting database write IOPS dramatically.",
        keyPoints: [
          "Write latency matches RAM speed (~2 ms cache time) instead of disk/SQL commit latency (~42 ms).",
          "Write coalescing absorbs repeated mutations to hot keys, reducing downstream database write amplification.",
          "Smooths spiky write bursts into steady, batched background flushes.",
        ],
      },
      {
        id: "wb-dirty-data-loss-risk",
        heading: "The Durability Trade-Off: Dirty Buffers and Crash Windows",
        summary:
          "Any acknowledged write sitting dirty in volatile cache RAM is permanently lost if the cache node crashes before flushing.",
        body: "Write-Back trades strict durability for extreme write performance. Because `app-tier` already told the client '200 OK — saved!' while the new value still sits only in `redis-cache` (`dirtyEntries > 0`), an ungraceful kernel panic, OOM-kill, or power loss on `redis-cache` wipes those un-flushed updates before `pg-primary` ever sees them (`dataLossEvents`). Production Write-Back architectures—like OS page caches, Linux dirty-page writeback, or Kafka/Redis AOF pipelines—shrink this blast radius using battery-backed NVRAM, multi-node replication before ACK, or bounded flush intervals, accepting that losing the last few milliseconds of telemetry or non-financial state is an acceptable trade-off.",
        keyPoints: [
          "Never use single-node volatile Write-Back for bank ledgers, inventory reservations, or payment commits.",
          "Crash recovery must reconcile lost dirty windows (`dataLossEvents`) or replicate dirty buffers across failure domains.",
          "Watch out for flush back-pressure: if sustained write arrival exceeds flush capacity, dirty buffers grow unboundedly until eviction stalls.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "write-back-buffered",
      defaultSeed: 3021,
      initialRps: 200,
      controls: {
        rpsRange: [60, 500, 20],
        presetsRps: [100, 200, 400],
        allowCachePolicy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 35,
        requiredControlMatch: { writePolicy: "write_back" },
      },
      accentMetricLabel: "Write-Back p95 <= 35ms",
    },
    guidedSteps: [
      {
        id: "wb-step-1",
        title: "Compare Write-Through vs. Write-Back Latency at 200 RPS",
        instruction:
          "Briefly test `Write-Through` at 200 RPS to see p95 climb past 60 ms, then switch `Write Policy:` to `Write-Back` and reset/run.",
        recommendedAction: "Switch Write Policy to Write-Back at 200 RPS and settle >= 30 requests.",
        observationPrompt:
          "Because the 25% write stream resolves directly in `redis-cache` memory (~10 ms total), p95 drops sharply below 35 ms once the hot working set warms.",
      },
      {
        id: "wb-step-2",
        title: "Observe Dirty Buffer Loss on Cache Crash",
        instruction:
          "With `Write-Back` active, inspect `dirtyEntries` in cache stats, then crash `redis-cache` to witness `dataLossEvents` increment for un-flushed writes.",
        recommendedAction: "Crash `redis-cache` during active writes, inspect data-loss stats, then recover and reset to pass the challenge.",
        observationPrompt:
          "Crashing `redis-cache` immediately loses any dirty entries waiting for the 500 ms async flush cycle.",
      },
    ],
    experiments: [
      {
        id: "wb-exp-burst-absorption",
        title: "High-RPS Write Burst Absorption",
        hypothesis:
          "At 400 RPS (25% writes = 100 writes/s), `Write-Back` maintains low latency and near-zero errors whereas `Write-Through` overloads `pg-primary`.",
        controlsToAdjust: ["RPS -> 400", "Write Policy -> Write-Back vs. Write-Through"],
        expectedObservation:
          "Write-Through bottlenecks on `pg-primary` (~95 ops/s limit), while Write-Back keeps client latency fast by buffering writes in RAM.",
        takeaway:
          "Write-Back decouples client-facing write latency from slow durable storage bottlenecks.",
      },
      {
        id: "wb-exp-dirty-window-crash",
        title: "Quantifying Dirty-Buffer Data Loss",
        hypothesis:
          "Crashing `redis-cache` while `Write-Back` is active registers `dataLossEvents > 0`, whereas `Write-Through` registers `0`.",
        controlsToAdjust: ["Write Policy -> Write-Back", "Crash `redis-cache`"],
        expectedObservation:
          "Every un-flushed dirty key held in cache at crash time becomes an acknowledged-but-lost mutation.",
        takeaway:
          "Fast buffered writes always carry a durability window unless backed by replicated logs or battery-backed storage.",
      },
    ],
    challenge: {
      id: "wb-challenge-low-p95",
      title: "Achieve p95 <= 35 ms Using Write-Back",
      prompt:
        "Select `Write-Back` under `Write Policy`, keep `redis-cache` healthy, and settle at least 30 requests with p95 latency <= 35 ms.",
      hints: [
        "Set `Write Policy:` to `Write-Back`.",
        "Reset and run at 200 RPS until cold read misses drop below 5% of settled requests so p95 falls <= 35 ms.",
      ],
      successMessage:
        "Achieved! Write-Back buffered writes in memory and drove p95 latency below 35 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Sends mixed reads (75%) and writes (25%) at 200–400 RPS.",
        healthyBehavior:
          "Receives sub-35 ms p95 responses for both cached reads and memory-buffered writes.",
        failureMode:
          "Believes acknowledged writes are saved even though dirty entries have not yet reached `pg-primary`.",
        tuningTip:
          "Only use Write-Back when clients can tolerate losing the most recent flush interval (e.g., 500 ms of view counts).",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Hands writes directly to `redis-cache` and returns immediately without waiting for `pg-primary`.",
        healthyBehavior:
          "Maintains very low worker occupancy because write operations finish in milliseconds.",
        failureMode:
          "Cannot detect post-ACK database flush failures synchronously.",
        tuningTip:
          "Emit dead-letter alerts if background flush workers fail repeatedly against the origin database.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Buffers writes as `dirty: true` entries in RAM and flushes dirty keys asynchronously every 500 ms (or upon eviction).",
        healthyBehavior:
          "Absorbs write bursts and coalesces multiple updates to the same key before flushing once.",
        failureMode:
          "Any ungraceful crash discards all `dirtyEntries` not yet flushed (`dataLossEvents`).",
        tuningTip:
          "Tune flush interval carefully: shorter intervals reduce loss window; longer intervals improve write coalescing.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Receives coalesced asynchronous flushes and occasional read misses instead of every raw client write.",
        healthyBehavior:
          "Operates smoothly under reduced write IOPS thanks to memory coalescing.",
        failureMode:
          "Falls behind if sustained unique-key write rate exceeds asynchronous batch flush capacity.",
        tuningTip:
          "Ensure background flushers use batch `UPSERT` / `INSERT ... ON CONFLICT` statements to maximize DB throughput.",
      },
    ],
    quiz: [
      {
        id: "wb-q1",
        conceptTag: "write-back-mechanism",
        question:
          "Why does Write-Back caching dramatically reduce p95 write latency compared to Write-Through?",
        options: [
          {
            id: "a",
            text: "Writes return immediately after updating fast cache RAM, deferring the slower database write to an asynchronous flush.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Write-Back permanently deletes the backing database so writes never touch disk.",
            whyWrong: "Write-Back still flushes dirty entries to the backing database asynchronously.",
          },
          {
            id: "c",
            text: "Write-Back compresses TCP packets to zero bytes.",
            whyWrong: "Network packet compression does not eliminate synchronous DB disk/query latency.",
          },
          {
            id: "d",
            text: "Write-Back rejects all write requests above 50 RPS.",
            whyWrong: "Write-Back absorbs high write RPS rather than rejecting them.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Removing synchronous database persistence from the critical request path lets writes complete at in-memory cache speed (~2 ms).",
      },
      {
        id: "wb-q2",
        conceptTag: "write-coalescing",
        question:
          "A viral livestream counter increments key `view:991` 500 times during a single 500 ms Write-Back flush window. How many database updates does Write-Back ideally flush for `view:991`?",
        options: [
          {
            id: "a",
            text: "1 coalesced update containing the latest aggregated value",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "500 separate sequential SQL `UPDATE` statements",
            whyWrong: "Issuing 500 separate writes would mean no coalescing occurred (similar to Write-Through).",
          },
          {
            id: "c",
            text: "0 updates forever, because counters never persist",
            whyWrong: "Dirty entries flush at the end of the interval or upon eviction.",
          },
          {
            id: "d",
            text: "1,000 updates (one per cache read and write)",
            whyWrong: "Reads do not dirty cache entries or trigger DB writes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Write coalescing collapses dozens or thousands of intermediate overwrites on the same hot key into one final database flush.",
      },
      {
        id: "wb-q3",
        conceptTag: "dirty-data-loss",
        question:
          "Which workload should NEVER use single-node volatile Write-Back caching?",
        options: [
          {
            id: "a",
            text: "Financial payment authorization and bank account balance transfers",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Non-critical video view counters and ad-impression tallies",
            whyWrong: "Counters tolerate minor crash-window approximation and benefit hugely from write coalescing.",
          },
          {
            id: "c",
            text: "Ephemeral mouse-cursor presence updates in a whiteboard app",
            whyWrong: "Ephemeral presence data is ideal for fast in-memory buffering.",
          },
          {
            id: "d",
            text: "OS dirty page caching for temporary scratch build artifacts",
            whyWrong: "Temporary build caches gladly trade crash durability for speed.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because un-flushed dirty entries vanish if the cache node crashes, systems requiring strict ACID durability must never acknowledge payments from volatile Write-Back memory.",
      },
      {
        id: "wb-q4",
        conceptTag: "eviction-dirty-flush",
        question:
          "In a properly implemented Write-Back cache, what must happen before the eviction policy removes a `dirty` cache entry to free space for a new key?",
        options: [
          {
            id: "a",
            text: "The dirty entry must be flushed to the backing database first so pending updates are not silently discarded.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The dirty entry is deleted silently and the backing database is rolled back.",
            whyWrong: "Discarding dirty entries on eviction would cause silent data loss during normal operation!",
          },
          {
            id: "c",
            text: "The cache freezes forever and rejects all reads.",
            whyWrong: "Caches flush dirty victims and continue serving traffic.",
          },
          {
            id: "d",
            text: "The cache automatically switches the entry to FIFO without flushing.",
            whyWrong: "Changing eviction order does not persist dirty state to the database.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Evicting an un-flushed dirty entry requires writing it back to durable storage first—one reason write-heavy cache pressure can still stall on DB flushes.",
      },
      {
        id: "wb-q5",
        conceptTag: "os-page-cache-analogy",
        question:
          "Where do backend engineers encounter Write-Back caching every day without even deploying Redis?",
        options: [
          {
            id: "a",
            text: "The Linux OS Page Cache, which marks written file pages dirty in RAM and flushes them asynchronously via kernel `pdflush`/`flush` threads unless `fsync()` is called.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "DNS recursive resolvers answering `A` record lookups.",
            whyWrong: "DNS resolvers are Read-Through caches, not Write-Back buffers for origin mutations.",
          },
          {
            id: "c",
            text: "Static TLS X.509 certificate pinning in browsers.",
            whyWrong: "Certificate pinning is a cryptographic check, not a Write-Back storage buffer.",
          },
          {
            id: "d",
            text: "Stateless round-robin HTTP load balancers.",
            whyWrong: "Load balancers route traffic rather than buffering dirty storage mutations.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "OS page caches and database buffer pools (like PostgreSQL `shared_buffers` paired with WAL) are textbook Write-Back systems.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Linux Page Cache & PostgreSQL Buffer Pool (Checkpoint Write-Back)",
        scenario:
          "Modifications hit RAM pages immediately (`dirty` buffers) and flush asynchronously to disk in batched checkpoints, backed by sequential WAL for durability.",
        whyItFits:
          "Coalesces random page writes into sequential I/O while WAL eliminates the data-loss risk of volatile RAM.",
      },
      {
        system: "High-Volume Analytics & Like/View Counters",
        scenario:
          "Social platforms accumulate `INCR` counts in Redis memory and batch-sync deltas to PostgreSQL/ClickHouse every few seconds.",
        whyItFits:
          "Turning 10,000 increments/sec into 1 batch row update/sec prevents primary database lock contention.",
      },
    ],
    tradeOffs: {
      pros: [
        "Ultra-low write latency (in-memory speed) and smooth absorption of spiky write bursts.",
        "Write coalescing slashes downstream database IOPS when hot keys update repeatedly.",
      ],
      cons: [
        "Risk of permanent data loss if the cache node crashes before dirty entries flush to durable storage.",
        "Higher operational complexity: requires flush scheduling, eviction-time writeback, and DB lag monitoring.",
      ],
      useWhen:
        "Ingesting high-frequency updates to hot keys (counters, telemetry, session state) where sub-second crash loss is tolerable or mitigated via replication/WAL.",
      avoidWhen:
        "Every acknowledged write requires immediate ACID durability (financial transactions, order checkouts, auth credentials).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Cache buffers dirty keys in memory (`dirty: true`) and runs deterministic periodic flushes every `500 ms`.",
        "Evicting a dirty entry increments `dirtyFlushedCount` to represent flushing before removal.",
      ],
      limitations: [
        "Does not explicitly send simulated flush packets across the `redis-cache -> pg-primary` edge so client-path visualizations stay focused on request latency.",
        "Models single-node cache failure rather than Redis Sentinel/Cluster synchronous replica acknowledgment.",
      ],
      disclaimer:
        "Educational Write-Back latency & durability model; production Write-Back pipelines must also bound queue growth if the origin DB slows down.",
    },
    glossaryTermIds: ["write-back", "wal", "tail-latency"],
    references: [
      {
        id: "ref-pg-shared-buffers",
        title: "PostgreSQL Documentation: Buffer Management & Checkpoints",
        source: "PostgreSQL Global Development Group",
        kind: "documentation",
        note: "Explains how PostgreSQL dirties shared_buffers pages in RAM and flushes them asynchronously via background writer/checkpointer while relying on WAL.",
      },
      {
        id: "ref-hennessy-patterson-wb",
        title: "Computer Architecture: A Quantitative Approach — Write-Back Caches",
        source: "Morgan Kaufmann (Hennessy & Patterson)",
        kind: "book",
        note: "Formalizes dirty bits, write coalescing, and write-allocate semantics.",
      },
    ],
  },

  // =========================================================================
  // 22. TTL and Cache Invalidation
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-22-ttl-and-cache-invalidation",
    slug: "ttl-and-cache-invalidation",
    trackId: "track-03",
    trackSlug: "caching",
    number: 22,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t3-18-cache-aside"],
    tags: ["caching", "ttl", "invalidation", "staleness", "jitter"],
    title: "TTL and Cache Invalidation",
    subtitle: "Bounding staleness windows with time-to-live, lazy vs. active expiry, and invalidation",
    summary:
      "Learn Phil Karlton's famous hard problem—cache invalidation—by balancing Time-to-Live (TTL) expiration, explicit event-driven invalidation, lazy vs. active key cleanup, and TTL jitter to avoid synchronized expiry waves.",
    learningObjectives: [
      "Explain the inverse trade-off between TTL duration, data staleness window, and origin database miss rate.",
      "Compare lazy (on-read) versus active (periodic sampling) expiration and explain why Redis combines both.",
      "Identify why uniform fixed TTLs create periodic expiration spikes and how TTL jitter smooths origin traffic.",
    ],
    theorySections: [
      {
        id: "ttl-staleness-vs-misses",
        heading: "Time-to-Live (TTL): The Bounded Staleness Contract",
        summary:
          "TTL caps the maximum age of stale cached data, trading freshness against periodic re-fetch misses on the origin database.",
        body: "Phil Karlton famously quipped that there are only two hard things in Computer Science: cache invalidation and naming things. Every cached value is a snapshot of past truth. Setting a Time-to-Live (`ttlMs`) establishes an explicit freshness contract: no entry stays in `redis-cache` past `expiresAtMs`. In this simulation (`ttlMs: 1200 ms`, `capacity: 24`), entries expire noticeably faster than in the earlier 8000 ms presets. Short TTLs keep staleness tight (at most 1.2 s) without requiring complex write hooks, but they raise steady-state miss rates because keys expire and re-query `pg-primary` periodically. Long TTLs maximize hit ratio, yet require explicit invalidation (`DEL` or CDC events) whenever the underlying row changes.",
        keyPoints: [
          "Short TTLs favor freshness with zero invalidation plumbing, at the cost of higher periodic origin re-fetches.",
          "Long TTLs maximize hit ratio and shield the DB, but demand reliable event-driven invalidation on mutations.",
          "Best-practice production design combines explicit `DEL` on write with a finite TTL safety net.",
        ],
      },
      {
        id: "ttl-expiry-mechanics-and-jitter",
        heading: "Lazy vs. Active Expiration and Synchronized Expiry Waves",
        summary:
          "Caches combine lazy expiry on read with active background sampling—and add random TTL jitter to stop keys from expiring together.",
        body: "How does a cache actually enforce millions of TTLs without spinning a timer per key? Redis uses a hybrid of two mechanisms: (1) Lazy expiration checks `now >= expiresAtMs` at lookup time (`GET`) and deletes expired entries on the spot, ensuring clients never read expired state; (2) Active periodic expiration samples random subsets of TTL-tracked keys every 100 ms so keys that are never read again don't leak RAM forever. Equally important is TTL jitter: if a batch job warms 10,000 keys at `12:00:00` with an identical `TTL = 3600s`, all 10,000 keys expire simultaneously at `13:00:00`, slamming `pg-primary` with a synchronized miss storm. Adding `±10–20%` random jitter (`ttl + rand(-jitter, +jitter)`) spreads expirations smoothly across time.",
        keyPoints: [
          "Lazy expiration guarantees freshness on read with zero background CPU for active keys.",
          "Active randomized sampling reclaims memory from expired cold keys that receive no further reads.",
          "TTL jitter (`baseTTL ± 15%`) prevents correlated expiry cliffs after batch cache warming.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "cache-ttl-invalidation",
      defaultSeed: 3022,
      initialRps: 180,
      controls: {
        rpsRange: [40, 480, 20],
        presetsRps: [80, 180, 340],
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxErrorRate: 0.02,
        maxP95LatencyMs: 95,
      },
      accentMetricLabel: "Bounded Expiry Latency",
    },
    guidedSteps: [
      {
        id: "ttl-step-1",
        title: "Watch Periodic Expirations at 180 RPS",
        instruction:
          "Run the simulation at 180 RPS with the tight `1200 ms` TTL and watch `expirations` rise steadily in cache telemetry as keys cycle past 1.2 seconds.",
        recommendedAction: "Let >= 30 requests settle at 180 RPS and monitor expirations, hit ratio, and p95 latency.",
        observationPrompt:
          "Unlike the 8000 ms TTL baseline, hot keys expire every 1.2 s and trigger periodic `pg-primary` refreshes, nudging p95 upward while staying <= 95 ms.",
      },
      {
        id: "ttl-step-2",
        title: "Stress Expiry Refresh Load at 340–480 RPS",
        instruction:
          "Increase RPS to 340 and then 480 to see how periodic TTL expirations combine with higher traffic to push `pg-primary` toward saturation.",
        recommendedAction: "Test 340 RPS and 480 RPS, watching DB queue depth and error rate, then return to 180 RPS to keep errors <= 2%.",
        observationPrompt:
          "Short TTLs multiply origin refresh load at high RPS—forcing a careful balance between freshness and DB capacity.",
      },
    ],
    experiments: [
      {
        id: "ttl-exp-expiry-refresh-rate",
        title: "Origin Load From Short-TTL Churn",
        hypothesis:
          "With `ttlMs = 1200 ms` and `capacity = 24`, steady-state p95 latency is higher than with `8000 ms` TTL because expired hot keys force periodic DB refreshes.",
        controlsToAdjust: ["RPS -> 80, then 180, then 340"],
        expectedObservation:
          "Even after initial warmup, `expirations` grows continuously and sends periodic refresh queries to `pg-primary`, keeping p95 around ~45–80 ms.",
        takeaway:
          "Every TTL reduction directly trades lower staleness for higher steady-state origin miss rate.",
      },
      {
        id: "ttl-exp-crash-flush",
        title: "Emergency Invalidation via Cache Flush / Restart",
        hypothesis:
          "Crashing and recovering `redis-cache` simulates an emergency cluster flush, resetting all TTLs and forcing immediate origin re-validation.",
        controlsToAdjust: ["Crash `redis-cache`", "Recover `redis-cache`"],
        expectedObservation:
          "All entries purge cleanly; post-recovery misses restore fresh DB values at the cost of a temporary latency bump.",
        takeaway:
          "Keep namespace version prefixes (e.g., `v2:product:42`) as an instant zero-downtime invalidation escape hatch instead of flushing entire clusters.",
      },
    ],
    challenge: {
      id: "ttl-challenge-bounded-latency",
      title: "Keep Tight-TTL Refreshes Within p95 <= 95 ms",
      prompt:
        "Maintain healthy cache invalidation under the 1200 ms TTL policy until at least 30 requests settle with error rate <= 2% and p95 latency <= 95 ms.",
      hints: [
        "Run at 180 RPS (or 80 RPS if you saturated the DB at 480 RPS) with `redis-cache` healthy.",
        "Reset if you recently triggered a node crash so early errors do not exceed the 2% threshold.",
      ],
      successMessage:
        "Nice work! You kept TTL-driven origin refreshes bounded within 95 ms p95 and <= 2% error rate.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Sends steady read traffic whose p95 captures periodic TTL expiration refreshes.",
        healthyBehavior:
          "Receives mostly 10 ms hits interspersed with bounded ~60 ms refresh misses when 1200 ms TTLs elapse.",
        failureMode:
          "Experiences timeout bursts if too many keys expire simultaneously under high RPS.",
        tuningTip:
          "Combine `stale-while-revalidate` semantics with TTLs so clients receive fast slightly-stale responses during background refresh.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Reads through `redis-cache` without manually tracking key ages.",
        healthyBehavior:
          "Relies on cache TTLs and write-path invalidations to bound maximum data age.",
        failureMode:
          "Using fixed un-jittered TTLs during batch warmups causes synchronized expiry storms downstream.",
        tuningTip:
          "Add `±10–20%` random jitter to every `EX` / `PX` TTL write, or use key-version prefixes for instant logical invalidation.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Tracks `expiresAtMs` (`1200 ms` TTL, `24` capacity) and purges expired keys lazily on read and on insert.",
        healthyBehavior:
          "Bounds maximum staleness to 1.2 s while keeping RAM tidy without leaked cold entries.",
        failureMode:
          "Aggressive TTLs reduce effective hit ratio and increase `pg-primary` refresh traffic.",
        tuningTip:
          "Use event-driven invalidation (CDC / domain events -> `DEL`) when long TTLs (hours) and fast freshness (seconds) are both required.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Re-serves expired keys periodically whenever `redis-cache` evicts or expires a key.",
        healthyBehavior:
          "Absorbs steady background refresh rate cleanly without exceeding its 4-slot queue.",
        failureMode:
          "Queue overflows if short TTLs and high RPS push aggregate refresh rate past ~95 RPS.",
        tuningTip:
          "Before cutting a production TTL in half, calculate the resulting 2x increase in expiration-driven DB queries.",
      },
    ],
    quiz: [
      {
        id: "ttl-q1",
        conceptTag: "ttl-jitter",
        question:
          "A batch script pre-warms 50,000 product keys in Redis at 02:00 UTC with an identical `TTL = 3600s`. What failure happens at 03:00 UTC?",
        options: [
          {
            id: "a",
            text: "All 50,000 keys expire simultaneously, unleashing a massive synchronized miss storm onto the origin database.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Redis refuses to expire keys if more than 1,000 share the same timestamp.",
            whyWrong: "Redis expires keys accurately according to their expiration timestamps.",
          },
          {
            id: "c",
            text: "All 50,000 keys automatically double their TTL to 7200s.",
            whyWrong: "Standard TTLs do not auto-extend on expiration unless explicitly refreshed by application logic.",
          },
          {
            id: "d",
            text: "The database caches the keys inside TCP headers instead.",
            whyWrong: "TCP headers cannot store arbitrary application cache payloads.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Synchronized expiration creates periodic load spikes on the origin DB. Adding random jitter (e.g., `3600s ± 300s`) smooths refreshes evenly.",
      },
      {
        id: "ttl-q2",
        conceptTag: "lazy-vs-active-expiry",
        question:
          "Why does Redis pair lazy expiration (checking TTL on `GET`) with periodic active random sampling?",
        options: [
          {
            id: "a",
            text: "Lazy expiry ensures expired keys are never returned on read, while active sampling frees RAM from expired keys that are never read again.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Active sampling scans 100% of all keys every millisecond to guarantee zero RAM usage.",
            whyWrong: "Scanning 100% of keys every millisecond would block Redis's single-threaded event loop; Redis samples small random batches.",
          },
          {
            id: "c",
            text: "Lazy expiry sends SQL `DELETE` statements to the backing database.",
            whyWrong: "Cache expiration deletes only the cached copy, never the authoritative database row.",
          },
          {
            id: "d",
            text: "Active sampling disables LRU/LFU eviction permanently.",
            whyWrong: "Active expiration complements maxmemory eviction; it does not replace it.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Lazy checks are O(1) on read, while randomized active expiry prevents dead, un-queried TTL keys from leaking memory indefinitely.",
      },
      {
        id: "ttl-q3",
        conceptTag: "key-versioning-invalidation",
        question:
          "You need to invalidate 10 million cached search-result pages immediately after a schema migration without running a slow `KEYS *` scan or crashing Redis. What technique works cleanly in O(1)?",
        options: [
          {
            id: "a",
            text: "Embed a namespace version prefix in keys (e.g., `v4:search:{hash}`) and bump `v4` -> `v5` in config, letting old `v4` keys age out via TTL/LRU.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Run `KEYS *` and `DEL` synchronously on the single-threaded Redis primary during peak traffic.",
            whyWrong: "`KEYS *` blocks the entire Redis server for seconds on millions of keys, causing an immediate outage.",
          },
          {
            id: "c",
            text: "Reboot all database read replicas simultaneously.",
            whyWrong: "Rebooting DB replicas does not invalidate old keys inside Redis.",
          },
          {
            id: "d",
            text: "Set TTL to 0 seconds on all future writes.",
            whyWrong: "Setting TTL to 0 disables caching for new data while still leaving old keys present until read or evicted.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Logical key versioning achieves instantaneous global invalidation in O(1) while existing eviction/TTL mechanisms clean up stale versions smoothly.",
      },
      {
        id: "ttl-q4",
        conceptTag: "cdc-invalidation",
        question:
          "Five independent legacy services write directly to PostgreSQL without calling your cache library. How can you achieve near-real-time cache invalidation alongside a long safety-net TTL?",
        options: [
          {
            id: "a",
            text: "Stream database WAL changes via Change Data Capture (e.g., Debezium) to a worker that issues `DEL` on modified primary keys.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Increase TTL from 1 hour to 30 days.",
            whyWrong: "Longer TTLs increase staleness rather than invalidating mutated rows promptly.",
          },
          {
            id: "c",
            text: "Disable primary keys in PostgreSQL so rows cannot be updated.",
            whyWrong: "Disabling primary keys breaks relational integrity and does not stop updates.",
          },
          {
            id: "d",
            text: "Run `FLUSHALL` every 5 seconds.",
            whyWrong: "Wiping the entire cache every 5 seconds destroys hit ratio and overloads the DB.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Tail-reading the database WAL (CDC) captures every committed mutation regardless of which writer executed it, decoupling invalidation from individual services.",
      },
      {
        id: "ttl-q5",
        conceptTag: "ttl-tradeoff",
        question:
          "In the simulation (`ttlMs: 1200`), why does shortening TTL from 8000 ms to 1200 ms increase `pg-primary` utilization at the same 180 RPS?",
        options: [
          {
            id: "a",
            text: "Each hot key expires ~6.7x more often, converting prior cache hits into periodic origin re-fetches.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Short TTLs force `app-tier` to bypass `redis-cache` completely.",
            whyWrong: "Lookups still check `redis-cache` first; only expired keys miss to `pg-primary`.",
          },
          {
            id: "c",
            text: "Short TTLs slow down `pg-primary` disk speed.",
            whyWrong: "DB per-query service latency stays the same; arrival rate of miss queries increases.",
          },
          {
            id: "d",
            text: "Short TTLs convert reads into Write-Back mutations.",
            whyWrong: "TTL controls key lifetime, not write buffering policies.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Shorter TTLs shorten each key's active cache residency, raising steady-state expiration misses sent to the backing database.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Redis `EXPIRE` Hybrid Lazy + Active Expiration Engine",
        scenario:
          "Production Redis clusters store millions of session/API keys with TTLs without blocking the single-threaded event loop.",
        whyItFits:
          "O(1) lazy check on read plus bounded randomized active sampling balances freshness and memory reclamation.",
      },
      {
        system: "HTTP `Cache-Control: max-age=60, stale-while-revalidate=300`",
        scenario:
          "Modern APIs and CDNs serve slightly stale responses instantaneously while refreshing expired entries asynchronously in the background.",
        whyItFits:
          "Hides origin refresh latency from users while still bounding maximum staleness.",
      },
    ],
    tradeOffs: {
      pros: [
        "Provides a hard, self-healing upper bound on stale data even if write-path invalidations fail or drop.",
        "Simple to implement without cross-service event buses or CDC pipelines when short staleness is acceptable.",
      ],
      cons: [
        "Too-short TTLs trigger unnecessary origin refreshes and higher tail latency.",
        "Un-jittered fixed TTLs cause correlated expiration spikes on the database.",
      ],
      useWhen:
        "Always—every cache key (unless static/immutable content-addressed) needs a bounded TTL, either standalone or as a safety net behind explicit invalidation.",
      avoidWhen:
        "Zero-staleness financial balances or distributed locks where even 1 second of stale state violates correctness.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Virtual simulation clock advances deterministically so `ttlMs: 1200` triggers repeatable expiration cycles.",
        "Cache purges expired keys both lazily on `get` and proactively before inserting new entries on `put`.",
      ],
      limitations: [
        "Uses a single uniform `ttlMs` across keys rather than modeling per-key randomized TTL jitter or `stale-while-revalidate` background refreshes.",
        "Does not model explicit external write-driven `DEL` invalidation events from separate mutation workers.",
      ],
      disclaimer:
        "Educational TTL expiration model; production architectures typically combine random TTL jitter with event-driven `DEL` or key versioning.",
    },
    glossaryTermIds: ["cache-hit-ratio", "cache-aside", "tail-latency"],
    references: [
      {
        id: "ref-redis-expire-docs",
        title: "Redis Documentation: EXPIRE (How Redis Expires Keys)",
        source: "Redis Ltd.",
        kind: "documentation",
        note: "Documents Redis's passive (lazy) and active randomized sampling expiration algorithm.",
      },
      {
        id: "ref-rfc9111-freshness",
        title: "RFC 9111: HTTP Caching — Freshness & Expiration Model",
        source: "IETF Standards Track (2022)",
        url: "https://www.rfc-editor.org/rfc/rfc9111",
        kind: "rfc",
        note: "Formalizes `max-age`, freshness lifetimes, and stale-serving validation rules.",
      },
    ],
  },

  // =========================================================================
  // 23. LRU vs LFU Eviction
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-23-lru-vs-lfu-eviction",
    slug: "lru-vs-lfu-eviction",
    trackId: "track-03",
    trackSlug: "caching",
    number: 23,
    order: 7,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t3-22-ttl-and-cache-invalidation"],
    tags: ["caching", "eviction", "lru", "lfu", "fifo", "cache-pollution"],
    title: "LRU vs LFU Eviction",
    subtitle: "Choosing which keys to evict when RAM fills up under scan pollution and skewed popularity",
    summary:
      "Compare FIFO, LRU (Least Recently Used), and LFU (Least Frequently Used) eviction policies under constrained cache capacity, and discover why one-off scan bursts pollute LRU while LFU preserves persistently hot keys.",
    learningObjectives: [
      "Contrast the victim-selection metadata and O(1) data structures behind FIFO, LRU, and LFU eviction.",
      "Explain why sequential tail scans or one-off batch reads evict hot working-set keys under strict LRU (scan pollution).",
      "Identify LFU's 'ghost frequency' weakness when popularity shifts rapidly and how modern caches (Redis LFU / W-TinyLFU) decay counters.",
    ],
    theorySections: [
      {
        id: "ev-capacity-and-policies",
        heading: "Bounded RAM: FIFO, LRU, and LFU Mechanics",
        summary:
          "Because RAM is finite and costly, full caches must evict an existing key whenever a new key arrives.",
        body: "In this scenario, `redis-cache` holds at most `16` entries (`capacity: 16`) in front of a `48`-key space (`keySpaceSize: 48`, `hotKeyFraction: 0.65`). Because 48 keys cannot fit into 16 slots simultaneously, eviction runs constantly. FIFO (First-In, First-Out) blindly evicts whichever key entered earliest, even if it was just read a millisecond ago. LRU (Least Recently Used, classically implemented with a hash map + doubly linked list) promotes any accessed key to the head and evicts the tail—betting that keys read recently will be read again soon. LFU (Least Frequently Used) tracks historical access counts (`frequency`, using recency as a tie-breaker) and evicts the key accessed fewest times overall.",
        keyPoints: [
          "FIFO ignores access patterns completely—hot keys get evicted as soon as their insertion age reaches capacity.",
          "LRU optimizes for short-term temporal recency: great when the active working set shifts abruptly over time.",
          "LFU optimizes for long-term frequency skew: protects consistently popular keys even during temporary cold-key noise.",
        ],
      },
      {
        id: "ev-scan-pollution-and-decay",
        heading: "Scan Pollution vs. Frequency Aging",
        summary:
          "One-off tail accesses push hot keys down and out of LRU, whereas naive LFU can cling to stale former-popular keys without aging.",
        body: "Look closely at what happens here when 35% of requests (`1 - 0.65`) sample uniformly across all 48 keys while capacity is only 16: a burst of cold tail keys enters `redis-cache`, pushing genuinely hot keys (from keys `k-1..k-12`) to the LRU tail and evicting them! That phenomenon is called **cache scan pollution**. Under **LFU**, each hot key accumulates high `frequency` counts from repeated hits, so a one-off cold key arriving with `frequency = 1` becomes the next eviction victim instead of displacing a key hit 40 times. Conversely, naive LFU has a classic flaw: if yesterday's viral meme hit `frequency = 1,000,000` and stopped getting traffic today, it can occupy RAM forever unless frequencies decay over time—which is why Redis's LFU (`volatile-lfu` / `allkeys-lfu`) uses a probabilistic Morris counter with time-based decay, and modern caches like Caffeine use W-TinyLFU.",
        keyPoints: [
          "Scan pollution: cold one-hit wonders displace hot working-set entries in strict LRU when capacity is tight.",
          "LFU shields hot keys with accumulated frequency counts so cold tail accesses churn harmlessly through `frequency = 1` slots.",
          "Production LFU requires frequency decay (aging) so yesterday's viral keys eventually yield to today's rising keys.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "cache-lru-vs-lfu",
      defaultSeed: 3023,
      initialRps: 180,
      controls: {
        rpsRange: [60, 480, 20],
        presetsRps: [100, 180, 320],
        allowEvictionPolicy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 90,
        requiredControlMatch: { evictionPolicy: "lfu" },
      },
      accentMetricLabel: "Policy = LFU",
    },
    guidedSteps: [
      {
        id: "ev-step-1",
        title: "Baseline Under LRU and FIFO",
        instruction:
          "Run the simulation at 180 RPS with `Eviction:` set to `LRU` (and optionally test `FIFO`) and observe hit ratio and p95 latency as the 35% cold-tail traffic churns the 16-slot cache.",
        recommendedAction: "Let ~30 requests settle under LRU and note hit ratio, evictions, and p95 latency.",
        observationPrompt:
          "Cold tail accesses regularly displace hot keys out of the 16-entry cache under LRU/FIFO, elevating miss rate and `pg-primary` load.",
      },
      {
        id: "ev-step-2",
        title: "Switch Eviction Policy to LFU",
        instruction:
          "Change `Eviction:` to `LFU`, reset, and observe how frequency tracking locks the 12 hottest keys in RAM while cold tail keys evict each other.",
        recommendedAction: "Select Eviction = LFU, reset, and let >= 30 requests settle at 180 RPS.",
        observationPrompt:
          "Hit ratio improves and p95 settles comfortably <= 90 ms because high-frequency hot keys survive cold-key bursts.",
      },
    ],
    experiments: [
      {
        id: "ev-exp-fifo-lru-lfu",
        title: "Controlled Policy Shootout: FIFO vs. LRU vs. LFU",
        hypothesis:
          "Using the exact same seed (`3023`) at 180 RPS, `LFU` yields a higher cache hit ratio and lower p95 latency than `LRU` and `FIFO`.",
        controlsToAdjust: ["Eviction -> FIFO, then LRU, then LFU (reset between runs)"],
        expectedObservation:
          "FIFO yields the lowest hit ratio, LRU suffers moderate scan pollution from the 35% tail keys, and LFU preserves the hot working set best.",
        takeaway:
          "Deterministic simulation lets you benchmark eviction policies on identical key streams before tuning production Redis `maxmemory-policy`.",
      },
      {
        id: "ev-exp-capacity-pressure",
        title: "Tail-Latency Impact Under Higher RPS",
        hypothesis:
          "At 320 RPS, the miss-rate difference between LRU/FIFO and LFU strongly determines whether `pg-primary` stays calm or enters queueing.",
        controlsToAdjust: ["RPS -> 320", "Eviction -> FIFO vs. LFU"],
        expectedObservation:
          "Lower miss rates under LFU keep `pg-primary` below saturation, whereas excessive evictions under FIFO push more misses onto the DB.",
        takeaway:
          "Eviction efficiency directly protects downstream database headroom when cache RAM is constrained.",
      },
    ],
    challenge: {
      id: "ev-challenge-lfu",
      title: "Protect the Hot Working Set With LFU",
      prompt:
        "Switch `Eviction` to `LFU` and run at least 30 settled requests while keeping p95 latency <= 90 ms.",
      hints: [
        "Change the `Eviction:` dropdown from `LRU` to `LFU`.",
        "Reset after switching to LFU and let at least 30 requests settle at 180 RPS with `redis-cache` healthy.",
      ],
      successMessage:
        "Complete! LFU shielded high-frequency keys from cold-tail scan pollution and kept p95 <= 90 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Generates a skewed key stream where 65% of reads hit hot keys (`k-1..k-12`) and 35% hit a wider 48-key tail.",
        healthyBehavior:
          "Sees lower p95 latency when `redis-cache` retains the 12 hottest keys instead of thrashing on tail misses.",
        failureMode:
          "Suffers elevated miss latency whenever cold scans evict hot working-set items.",
        tuningTip:
          "Profile your production key-frequency distribution (e.g., `redis-cli --hotkeys`) before choosing `allkeys-lru` vs. `allkeys-lfu`.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Routes read lookups into the memory-constrained cache tier.",
        healthyBehavior:
          "Maintains consistent throughput without extra worker contention.",
        failureMode:
          "Miss storms caused by cache thrashing ripple backward as longer `app-tier` wait times.",
        tuningTip:
          "Avoid loading giant bulk-export payloads into the same general-purpose LRU cache used by latency-critical endpoints.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Enforces `capacity: 16` using the selected eviction policy (`LRU`, `LFU`, or `FIFO`) when full.",
        healthyBehavior:
          "Under LFU, retains high-frequency hot keys and evicts `frequency = 1` cold tail entries.",
        failureMode:
          "Under FIFO or naive LRU with scan traffic, evicts hot keys prematurely and wastes DB round-trips re-fetching them.",
        tuningTip:
          "In Redis, prefer `allkeys-lfu` for skewed read caches with occasional scans, or `allkeys-lru` when working-set membership shifts rapidly.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Absorbs every miss caused by capacity evictions across the 48-key space.",
        healthyBehavior:
          "Handles only genuine cold-tail misses when LFU keeps hot keys pinned in cache.",
        failureMode:
          "Receives unnecessary repeat queries for hot keys if poor eviction choices thrash the cache.",
        tuningTip:
          "Track cache `evicted_keys` alongside hit ratio—rising evictions with dropping hit ratio signals either undersized RAM or scan pollution.",
      },
    ],
    quiz: [
      {
        id: "ev-q1",
        conceptTag: "lru-scan-pollution",
        question:
          "A nightly analytics script reads 20,000 cold archive keys sequentially through a 10,000-slot strict LRU cache. What happens to the hot user-facing keys?",
        options: [
          {
            id: "a",
            text: "They are pushed to the tail and evicted by the one-off archive scan, collapsing user-facing hit ratio (scan pollution).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "LRU automatically detects the scan and refuses to insert any archive keys.",
            whyWrong: "Strict LRU unconditionally promotes every newly read item to MRU, regardless of frequency.",
          },
          {
            id: "c",
            text: "LRU expands RAM capacity dynamically to 30,000 slots.",
            whyWrong: "Eviction policies operate within fixed `maxmemory` capacity bounds.",
          },
          {
            id: "d",
            text: "Hot keys automatically migrate into the client's DNS cache.",
            whyWrong: "Application cache keys do not migrate into DNS resolvers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Strict LRU only tracks recency; a sequential scan larger than cache capacity flushes out the entire prior hot working set.",
      },
      {
        id: "ev-q2",
        conceptTag: "lfu-frequency-aging",
        question:
          "What classic problem affects a naive LFU cache that increments access counters forever without decay or aging?",
        options: [
          {
            id: "a",
            text: "Old keys that were viral last month accumulate huge counts and block newly popular keys from staying cached.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Naive LFU behaves identically to FIFO on all workloads.",
            whyWrong: "LFU orders by access count, whereas FIFO orders solely by insertion sequence.",
          },
          {
            id: "c",
            text: "Naive LFU deletes keys after every single hit.",
            whyWrong: "Hits increment frequency; they do not delete keys.",
          },
          {
            id: "d",
            text: "Naive LFU requires scanning the entire backing SQL database on every hit.",
            whyWrong: "Cache hits are served directly from cache memory.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without frequency decay (like Redis's `lfu-decay-time` or TinyLFU's halving sketch), historical heavy hitters poison cache admission for newly trending items.",
      },
      {
        id: "ev-q3",
        conceptTag: "fifo-weakness",
        question:
          "Why does FIFO eviction typically underperform both LRU and LFU on real read workloads?",
        options: [
          {
            id: "a",
            text: "FIFO ignores both recency and frequency of hits, evicting a heavily used hot key simply because it was inserted first.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "FIFO consumes 100x more CPU per lookup than LFU.",
            whyWrong: "FIFO is actually trivial (a ring buffer/queue); its flaw is poor hit ratio, not CPU cost.",
          },
          {
            id: "c",
            text: "FIFO refuses to store keys with TTLs.",
            whyWrong: "FIFO can still enforce TTLs alongside insertion-order eviction.",
          },
          {
            id: "d",
            text: "FIFO writes every hit synchronously back to the database.",
            whyWrong: "Eviction policy is independent of Write-Through/Write-Back policies.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "FIFO never promotes a key on cache hits, so the hottest key in your system gets evicted as soon as enough newer keys arrive.",
      },
      {
        id: "ev-q4",
        conceptTag: "lru-vs-lfu-selection",
        question:
          "A breaking-news site sees completely different articles trend every 15 minutes (strong short-term recency, rapid working-set turnover) with minimal background scans. Which policy is generally preferable?",
        options: [
          {
            id: "a",
            text: "LRU (or W-TinyLFU with fast recency adaptation), because yesterday's high-frequency stories lose relevance immediately.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Un-decayed strict LFU, because last month's top stories should never leave RAM.",
            whyWrong: "Un-decayed LFU would cling to stale articles long after news traffic moved on.",
          },
          {
            id: "c",
            text: "Random eviction with zero TTL.",
            whyWrong: "Random eviction discards brand-new trending articles arbitrarily.",
          },
          {
            id: "d",
            text: "No eviction (`noeviction`), rejecting all new articles with OOM errors.",
            whyWrong: "`noeviction` stops caching new trending stories once RAM fills.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "When popularity shifts rapidly with minimal scan noise, recency-sensitive policies like LRU adapt quickly to the new working set.",
      },
      {
        id: "ev-q5",
        conceptTag: "redis-approximated-lru-lfu",
        question:
          "Why does Redis implement *approximated* LRU/LFU by sampling N random keys (default `maxmemory-samples 5`) instead of maintaining a global doubly linked list across all keys?",
        options: [
          {
            id: "a",
            text: "To save substantial per-key pointer memory while achieving nearly identical hit ratios to exact LRU/LFU.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because doubly linked lists cannot run in C.",
            whyWrong: "Linked lists are trivial in C; Redis avoids them across millions of keys to save pointer overhead.",
          },
          {
            id: "c",
            text: "Because sampling guarantees 100% cache hit ratio on uniform workloads.",
            whyWrong: "No eviction policy can achieve 100% hit ratio when keyspace exceeds capacity.",
          },
          {
            id: "d",
            text: "To force Redis to evict keys strictly in alphabetical order.",
            whyWrong: "Random sampling estimates recency/frequency, not alphabetical sorting.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Storing two 64-bit linked-list pointers per key wastes 16 bytes per entry; sampling a small eviction pool matches exact LRU/LFU accuracy at a fraction of the RAM.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Redis `allkeys-lfu` for Skewed API & Recommendation Caches",
        scenario:
          "Services storing millions of catalog items in bounded Redis memory where 1% of items drive most reads alongside long-tail crawler bots.",
        whyItFits:
          "LFU keeps truly popular items resident even when crawlers sweep through cold pages.",
      },
      {
        system: "Caffeine / W-TinyLFU In-Process JVM Caches",
        scenario:
          "High-throughput Java microservices combining an LRU window cache with a Count-Min Sketch frequency admission filter.",
        whyItFits:
          "Delivers near-optimal hit ratios by rejecting one-hit scan wonders at admission time while adapting to shifting trends.",
      },
    ],
    tradeOffs: {
      pros: [
        "LFU resists scan pollution and protects persistently hot keys in tight memory budgets.",
        "LRU adapts rapidly when the active working set shifts over time and is simple to implement cleanly.",
      ],
      cons: [
        "Strict LRU degrades sharply under one-off sequential scans or bot crawling bursts.",
        "Naive LFU without frequency decay retains stale historical heavy hitters too long.",
      ],
      useWhen:
        "Use LFU (with decay) for skewed long-term popularity with tail noise; use LRU when recency dominates and working sets rotate cleanly.",
      avoidWhen:
        "Cache `maxmemory-policy` is left at `noeviction` for pure caches—causing write errors instead of graceful replacement once RAM fills.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Capacity (`16`) is intentionally smaller than `keySpaceSize` (`48`) with `hotKeyFraction: 0.65` so eviction trade-offs surface quickly.",
        "Exact in-memory `lastAccessedSeq` (LRU), `frequency` (LFU), and `insertedSeq` (FIFO) are tracked deterministically.",
      ],
      limitations: [
        "Implements pure LFU without time-based frequency decay, assuming stationary hot-key popularity during the short simulation window.",
        "Models uniform 1-unit item sizes rather than variable-byte slab eviction (like Memcached slabs).",
      ],
      disclaimer:
        "Educational eviction comparison model; production Redis uses approximated sampling and Morris-counter LFU with configurable decay.",
    },
    glossaryTermIds: ["lru-lfu", "cache-hit-ratio", "tail-latency"],
    references: [
      {
        id: "ref-redis-eviction",
        title: "Redis Documentation: Key Eviction (Using Redis as an LRU/LFU Cache)",
        source: "Redis Ltd.",
        url: "https://redis.io/docs/latest/develop/reference/eviction/",
        kind: "documentation",
        note: "Explains Redis's `allkeys-lru`, `allkeys-lfu`, `volatile-*` policies, and approximated sampling.",
      },
      {
        id: "ref-tinylfu-2017",
        title: "TinyLFU: A Highly Efficient Cache Admission Policy",
        source: "ACM Transactions on Storage (Einziger, Friedman, Manes, 2017)",
        kind: "paper",
        note: "Analyzes scan pollution in LRU and shows how frequency-sketch admission + aging solves it.",
      },
    ],
  },

  // =========================================================================
  // 24. Cache Stampede and Penetration
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t3-24-cache-stampede-and-penetration",
    slug: "cache-stampede-and-penetration",
    trackId: "track-03",
    trackSlug: "caching",
    number: 24,
    order: 8,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t3-22-ttl-and-cache-invalidation", "t3-23-lru-vs-lfu-eviction"],
    tags: ["caching", "cache-stampede", "thundering-herd", "singleflight", "cache-penetration", "bloom-filter"],
    title: "Cache Stampede and Penetration",
    subtitle: "Defending origin databases against thundering-herd miss storms and nonexistent-key floods",
    summary:
      "Diagnose two notorious production caching meltdowns—Cache Stampede (Thundering Herd) on hot-key expiry and Cache Penetration on missing keys—and neutralize them with Singleflight request coalescing, probabilistic refresh, negative caching, and Bloom filters.",
    learningObjectives: [
      "Distinguish Cache Stampede (concurrent misses on a valid hot key) from Cache Penetration (repeated misses for keys that do not exist).",
      "Explain how Singleflight request coalescing collapses N simultaneous misses for the same key into 1 origin database query.",
      "Design layered defenses combining Singleflight, probabilistic early refresh (XFetch), negative null-sentinel caching, and Bloom filters.",
    ],
    theorySections: [
      {
        id: "csp-stampede-and-singleflight",
        heading: "Cache Stampede (Thundering Herd) and Singleflight Coalescing",
        summary:
          "When a popular key expires under heavy concurrency, hundreds of workers miss at once and stampede the database unless coalesced.",
        body: "Imagine a homepage configuration key getting 320+ RPS while its 1200 ms TTL expires. In the microsecond after expiration, dozens of concurrent requests check `redis-cache`, all see a cache miss, and all fire identical `SELECT` queries into `pg-primary` (`maxConcurrency: 4`). That sudden wave—a **Cache Stampede** (or Thundering Herd)—saturates DB connections, spikes p95/p99 latency past 100 ms, and can trigger cascading timeouts across `app-tier`. **Singleflight** (popularized by Go's `golang.org/x/sync/singleflight` and Memcache leases) fixes this cleanly: the first miss for key `k` acquires an in-flight leader slot and queries `pg-primary`, while all concurrent misses for `k` coalesce onto that single in-flight promise (`coalescedWaiter: true`) instead of hitting `pg-primary`. One DB query populates the cache and resolves all waiting callers together.",
        keyPoints: [
          "Singleflight reduces origin concurrency on an expired hot key from N duplicate queries down to 1.",
          "Other stampede defenses include mutex locks per key, randomized TTL jitter, and probabilistic early refresh (XFetch) before expiry.",
          "In this high-load preset (320 RPS, 1200 ms TTL), toggling `Singleflight: ON` prevents expired-key waves from queuing `pg-primary`.",
        ],
      },
      {
        id: "csp-penetration-and-bloom",
        heading: "Cache Penetration: The Nonexistent-Key Attack",
        summary:
          "Requests for IDs that do not exist in the database bypass the cache on every lookup unless stopped by null caching or Bloom filters.",
        body: "Even with Singleflight enabled, another failure mode strikes when clients (or malicious scrapers) repeatedly request nonexistent keys like `user:-9999` or random UUIDs. Because the row does not exist in `pg-primary`, a naive Cache-Aside app refuses to write anything into `redis-cache`—meaning every single lookup misses the cache and hammers `pg-primary` directly. This is **Cache Penetration**. Two production defenses stop it cold: (1) **Negative (Null-Sentinel) Caching** stores a lightweight `NULL` placeholder in `redis-cache` with a short TTL (e.g., 30–60 s) so repeated lookups for that missing ID become fast cache hits; (2) a **Bloom Filter** placed before `redis-cache` maintains a compact bit-array membership test of all valid keys—if the Bloom filter says 'definitely not in DB' (`0%` false negatives), the app rejects the lookup in microseconds without touching cache RAM or `pg-primary` (avoiding cache pollution from millions of random fake IDs).",
        keyPoints: [
          "Negative caching (`NULL` sentinel + short TTL) stops repeated floods on a small set of missing keys.",
          "Bloom filters protect cache RAM from random-ID attacks because nonexistent keys are rejected before consuming eviction slots.",
          "Note the classic trade-off: Bloom filters have zero false negatives (safe for reads) but small tunable false positives (which simply fall through normally).",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "cache-stampede-penetration",
      defaultSeed: 3024,
      initialRps: 320,
      controls: {
        rpsRange: [80, 600, 20],
        presetsRps: [160, 320, 480],
        allowSingleflight: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 35,
        maxP95LatencyMs: 90,
        requiredControlMatch: { singleflightEnabled: true },
      },
      accentMetricLabel: "Singleflight Coalescing ON",
    },
    guidedSteps: [
      {
        id: "csp-step-1",
        title: "Observe Stampede Pressure at 320–480 RPS (Singleflight OFF)",
        instruction:
          "Run the simulation at 320 RPS (and try 480 RPS) with `Singleflight: OFF` and watch what happens each time the 1200 ms TTL expires keys concurrently.",
        recommendedAction: "Let ~35 requests run at 320 RPS (or 480 RPS) with Singleflight: OFF, noting p95 latency and `pg-primary` queueing.",
        observationPrompt:
          "Concurrent misses for freshly expired hot keys pile into `pg-primary`'s 4 worker slots, inflating p95 latency and risking queue saturation.",
      },
      {
        id: "csp-step-2",
        title: "Enable Singleflight Coalescing (and Test Null/Bloom Filter)",
        instruction:
          "Toggle `Singleflight: ON` (and optionally `Null/Bloom Filter: ON`), reset, and observe `coalesced` hits shielding `pg-primary` at 320–480 RPS.",
        recommendedAction: "Click `Singleflight: ON`, reset, and settle >= 35 requests at 320 RPS.",
        observationPrompt:
          "Coalesced waiters bypass duplicate `pg-primary` execution, dropping origin queue depth and stabilizing p95 <= 90 ms.",
      },
    ],
    experiments: [
      {
        id: "csp-exp-singleflight-480rps",
        title: "Coalescing Under Heavy 480 RPS Stampede",
        hypothesis:
          "At 480 RPS with 1200 ms TTL, enabling `Singleflight: ON` suppresses duplicate origin queries on key expiry and keeps p95 substantially lower than `Singleflight: OFF`.",
        controlsToAdjust: ["RPS -> 480", "Singleflight -> OFF, then ON (reset between runs)"],
        expectedObservation:
          "With Singleflight OFF, concurrent expiry waves saturate `pg-primary`; with Singleflight ON, `coalesced` count rises and DB queue pressure eases.",
        takeaway:
          "Request coalescing caps origin concurrency per key to 1 regardless of how many concurrent clients miss simultaneously.",
      },
      {
        id: "csp-exp-null-bloom-toggle",
        title: "Layered Penetration Defense",
        hypothesis:
          "Enabling `Null/Bloom Filter: ON` alongside `Singleflight: ON` intercepts nonexistent-key lookups without letting them consume DB worker slots.",
        controlsToAdjust: ["Singleflight -> ON", "Null/Bloom Filter -> ON"],
        expectedObservation:
          "Any registered nonexistent keys are neutralized at the cache boundary (`penetrationBlocked`), keeping `pg-primary` reserved for real data.",
        takeaway:
          "Production read paths stack Singleflight (for valid hot expirations) with Null/Bloom filters (for nonexistent-key floods).",
      },
    ],
    challenge: {
      id: "csp-challenge-singleflight",
      title: "Tame the 320 RPS Stampede With Singleflight",
      prompt:
        "Enable `Singleflight: ON` to coalesce concurrent expiry misses and settle at least 35 requests with p95 latency <= 90 ms.",
      hints: [
        "Click `Singleflight: OFF` so it toggles to `Singleflight: ON`.",
        "Reset and run at 320 RPS (with `redis-cache` and `pg-primary` healthy) until at least 35 requests settle.",
      ],
      successMessage:
        "Stampede neutralized! Singleflight coalesced concurrent misses into one origin fetch per key and kept p95 <= 90 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "client-read",
        label: "Client Requests",
        role: "Drives 320–600 RPS high-concurrency traffic hitting hot keys on tight 1200 ms TTL boundaries.",
        healthyBehavior:
          "Experiences predictable p95 <= 90 ms even during TTL expiry boundaries when Singleflight is active.",
        failureMode:
          "Suffers severe tail-latency spikes and timeouts during un-coalesced stampede bursts.",
        tuningTip:
          "Ensure client retries include exponential backoff + jitter so timed-out stampedes don't immediately double traffic.",
      },
      {
        nodeId: "app-tier",
        label: "App Server",
        role: "Forwards high-concurrency lookups into the cache layer; in production, often hosts process-local Singleflight groups.",
        healthyBehavior:
          "Holds waiters lightly without flooding `pg-primary` with identical queries.",
        failureMode:
          "Process-local Singleflight still allows 1 origin query per app pod (N pods = N queries) unless distributed locking or consistent hashing routes by key.",
        tuningTip:
          "Route requests via Consistent Hashing to cache proxies or shard singleflight leaders when fleet size reaches hundreds of pods.",
      },
      {
        nodeId: "redis-cache",
        label: "Cache Node",
        role: "Coordinates Singleflight in-flight miss tracking (`coalesced`) and optional Null/Bloom penetration filtering.",
        healthyBehavior:
          "Sends only 1 miss per expired key to `pg-primary` while coalescing concurrent waiters.",
        failureMode:
          "Without Singleflight or penetration filtering, passes duplicate stampede waves and nonexistent-key floods straight through.",
        tuningTip:
          "Pair Singleflight with probabilistic early refresh (XFetch) so hot keys refresh in the background before TTL hits zero.",
      },
      {
        nodeId: "pg-primary",
        label: "Origin DB",
        role: "Protected terminal database (`maxConcurrency: 4`) vulnerable to thundering-herd exhaustion.",
        healthyBehavior:
          "Executes at most 1 refresh query per expired key per cycle.",
        failureMode:
          "Queue overflows rapidly when 20+ identical queries for the same expired key arrive within the 42 ms query window.",
        tuningTip:
          "Always add a hard DB semaphore / circuit breaker as a last line of defense behind cache protection layers.",
      },
    ],
    quiz: [
      {
        id: "csp-q1",
        conceptTag: "stampede-vs-penetration",
        question:
          "How does **Cache Penetration** differ fundamentally from a **Cache Stampede**?",
        options: [
          {
            id: "a",
            text: "Cache Stampede occurs when a valid hot key expires and many callers miss together; Cache Penetration occurs when callers repeatedly query keys that do not exist in the DB at all.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Cache Penetration only happens on Write-Back caches; Cache Stampede only happens on Write-Through caches.",
            whyWrong: "Both phenomena occur on read-miss paths regardless of Write-Back/Write-Through.",
          },
          {
            id: "c",
            text: "Cache Stampede is caused by Bloom filters, whereas Cache Penetration is fixed by raising TTL to infinity.",
            whyWrong: "Bloom filters prevent penetration (they don't cause stampedes), and infinite TTL causes stale data without stopping missing-key queries.",
          },
          {
            id: "d",
            text: "They are two identical names for LRU eviction.",
            whyWrong: "They are distinct failure modes with different causes and different fixes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A stampede hits a *valid* key concurrently on expiry/cold-start; penetration bypasses the cache continuously for *nonexistent* keys.",
      },
      {
        id: "csp-q2",
        conceptTag: "singleflight-coalescing",
        question:
          "Fifty concurrent requests arrive at the same millisecond for expired key `homepage:feed`. With Singleflight enabled on that node, how many queries hit `pg-primary`?",
        options: [
          {
            id: "a",
            text: "1 query (the leader fetches from `pg-primary`, and the other 49 coalesce onto its in-flight result).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "50 queries, because Singleflight only deduplicates writes.",
            whyWrong: "Singleflight is specifically designed to deduplicate concurrent read/fetch executions by key.",
          },
          {
            id: "c",
            text: "0 queries, because Singleflight invents synthetic placeholder data.",
            whyWrong: "One leader query still must fetch the real value from the origin DB.",
          },
          {
            id: "d",
            text: "25 queries, splitting traffic 50/50.",
            whyWrong: "Singleflight collapses all concurrent waiters onto 1 leader flight.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Singleflight tracks active in-flight key lookups so only the first caller executes the origin query while concurrent callers share the returned result.",
      },
      {
        id: "csp-q3",
        conceptTag: "bloom-filter-attack",
        question:
          "An attacker floods your `/users/{random_uuid}` endpoint with 50 million unique nonexistent UUIDs. Why is a **Bloom Filter** superior to pure negative (`NULL`) caching alone here?",
        options: [
          {
            id: "a",
            text: "Negative caching 50 million random fake UUIDs would blow out cache RAM and evict real users, whereas a compact Bloom filter rejects nonexistent IDs in constant bit-array memory.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Bloom filters store the full JSON profile of every user inside 1 bit.",
            whyWrong: "Bloom filters only test set membership (`possibly present` vs. `definitely absent`); they store no payload data.",
          },
          {
            id: "c",
            text: "Bloom filters have zero false positives and 50% false negatives.",
            whyWrong: "It's the opposite: Bloom filters have **zero false negatives** and a small tunable false-positive rate.",
          },
          {
            id: "d",
            text: "Negative caching is illegal in HTTP RFC 9111.",
            whyWrong: "RFC 9111 explicitly supports caching 404 negative responses.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Against random-key penetration attacks, caching 50M `NULL` entries pollutes RAM; a Bloom filter (~10 bits per real user) blocks random misses before they ever touch cache RAM or the DB.",
      },
      {
        id: "csp-q4",
        conceptTag: "probabilistic-early-refresh",
        question:
          "How does **Probabilistic Early Expiration (XFetch)** prevent a Cache Stampede without blocking concurrent readers on a mutex?",
        options: [
          {
            id: "a",
            text: "As a hot key approaches its TTL deadline, one lucky reader probabilistically refreshes it early in the background while others still receive the valid cached value.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It shuts down the cache server 5 seconds before TTL expires.",
            whyWrong: "Shutting down the cache server would create a total outage.",
          },
          {
            id: "c",
            text: "It deletes all other keys whenever one key nears expiration.",
            whyWrong: "Deleting other keys would cause a massive multi-key stampede.",
          },
          {
            id: "d",
            text: "It routes expired keys straight to `client-read` without fetching.",
            whyWrong: "XFetch triggers a real origin recomputation before expiry.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "XFetch uses remaining TTL and recomputation time `delta` (`now - delta * beta * ln(rand) >= expiry`) so high-QPS keys refresh smoothly right before expiry.",
      },
      {
        id: "csp-q5",
        conceptTag: "distributed-singleflight-caveat",
        question:
          "You enable in-memory Singleflight inside each of 100 stateless Go API pods. When key `hot-1` expires in Redis, up to how many duplicate queries can still hit PostgreSQL?",
        options: [
          {
            id: "a",
            text: "Up to 100 queries (1 leader per API pod), unless requests are consistently hashed by key or coordinated via a distributed lease/lock.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Strictly 1 query globally, because Go's `singleflight.Group` automatically broadcasts across separate servers over TCP.",
            whyWrong: "`golang.org/x/sync/singleflight` is strictly process-local RAM synchronization, not cross-host RPC.",
          },
          {
            id: "c",
            text: "10,000 queries, because Singleflight multiplies misses by pod count.",
            whyWrong: "Each pod coalesces its own local concurrency down to 1, capping pod-level misses at 1 per pod.",
          },
          {
            id: "d",
            text: "0 queries, because Go refuses to query PostgreSQL during TTL expiry.",
            whyWrong: "At least one fetch must query PostgreSQL to repopulate Redis.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Process-local Singleflight cuts thousands of per-pod goroutines down to 1 per pod—still huge savings—and pairing with consistent-hash routing or Redis leases collapses it further to 1 globally.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Go `golang.org/x/sync/singleflight` in High-QPS API Gateways",
        scenario:
          "Proxy and BFF services wrap origin/cache-miss loaders in `group.Do(key, ...)` so thundering herds coalesce cleanly in memory.",
        whyItFits:
          "Collapses thousands of identical concurrent cache misses into a single backend RPC without external lock infrastructure.",
      },
      {
        system: "Google Bigtable / RocksDB / API Edge Bloom Filters",
        scenario:
          "Storage engines and edge gateways consult a compact Bloom filter before issuing expensive disk seeks or database queries for unknown keys.",
        whyItFits:
          "Guarantees zero false negatives while deflecting nonexistent-key scans in nanoseconds.",
      },
    ],
    tradeOffs: {
      pros: [
        "Singleflight protects origin databases from multiplicative concurrency spikes during hot-key expiry.",
        "Null caching and Bloom filters eliminate wasteful DB queries for nonexistent keys.",
      ],
      cons: [
        "Singleflight introduces tail-risk if the single leader request hangs or fails—all coalesced waiters share that delay unless bounded by context timeouts.",
        "Bloom filters require periodic rebuilds or Counting/Cuckoo variants when keys are frequently deleted.",
      ],
      useWhen:
        "Running high-concurrency hot-key caches (stampede risk) or public-facing ID lookup endpoints exposed to scrapers and invalid IDs (penetration risk).",
      avoidWhen:
        "Never skip timeout isolation on Singleflight leaders—always detach leader cancellation or bound wait durations so one cancelled client doesn't abort 500 waiters.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Simulation models per-key Singleflight coalescing (`inFlightOriginMissKeys`) at `redis-cache` and tracks `coalesced` hits.",
        "Penetration filter models `NULL`-sentinel caching (`isNullSentinel: true`) for registered nonexistent keys.",
      ],
      limitations: [
        "Does not model cross-pod distributed lease contention or Bloom-filter false-positive bit-array sizing.",
        "Leader cancellation cascading (a classic Singleflight gotcha when the first caller cancels its HTTP request) is discussed in theory rather than injected as a fault.",
      ],
      disclaimer:
        "Educational stampede & penetration simulation; production Go/Java services must also guard against leader-context cancellation propagation (`DoChan` + detached timeout).",
    },
    glossaryTermIds: [
      "cache-stampede",
      "cache-penetration",
      "consistent-hashing",
      "tail-latency",
    ],
    references: [
      {
        id: "ref-go-singleflight",
        title: "Go Package `golang.org/x/sync/singleflight` Documentation",
        source: "The Go Authors",
        url: "https://pkg.go.dev/golang.org/x/sync/singleflight",
        kind: "documentation",
        note: "Canonical API and concurrency semantics for duplicate function-call suppression (request coalescing).",
      },
      {
        id: "ref-xfetch-vldb-2015",
        title: "Optimal Probabilistic Cache Stampede Prevention",
        source: "Proceedings of the VLDB Endowment (Vattani, Chierichetti, Lowenstein, 2015)",
        kind: "paper",
        note: "Introduces the lock-free XFetch algorithm for probabilistic early cache recomputation.",
      },
      {
        id: "ref-bloom-1970",
        title: "Space/Time Trade-offs in Hash Coding with Allowable Errors",
        source: "Communications of the ACM (Burton H. Bloom, 1970)",
        kind: "paper",
        note: "Original paper defining Bloom filters for space-efficient zero-false-negative set membership testing.",
      },
    ],
  },
];
