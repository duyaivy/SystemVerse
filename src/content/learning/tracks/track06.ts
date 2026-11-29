import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_06_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 41. Database Replication (Multi-Region & Lag/Partition Trade-offs)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-41-database-replication",
    slug: "database-replication",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 41,
    order: 1,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t4-32-read-replicas"],
    tags: ["replication", "multi-region", "replica-lag", "failover", "wal"],
    title: "Database Replication",
    subtitle: "Multi-region WAL replication, cross-region lag, and partition failover ceilings",
    summary:
      "Extend single-leader WAL replication across geographic regions in a live DES topology, quantifying how replication lag drives stale reads and how cross-region link partitions collapse capacity onto the primary.",
    learningObjectives: [
      "Compare single-leader, multi-leader, and leaderless replication topologies across write latency, conflict complexity, and failover behavior.",
      "Measure how cross-region asynchronous WAL replication lag (`replicaLagMs`) drives stale read frequency on `pg-replica-eu` without inflating query execution latency.",
      "Observe how a cross-region link partition or replica crash forces all traffic onto `pg-primary`, exposing primary slot saturation ceilings.",
    ],
    theorySections: [
      {
        id: "dist-rep-topologies",
        heading: "Single-Leader, Multi-Leader, and Leaderless Replication",
        summary:
          "Distributed replication trades write locality and fault tolerance against conflict-resolution complexity and replication lag.",
        body: "In **single-leader (primary-replica) replication**, all writes pass through one authoritative primary (`pg-primary`), which orders mutations in its Write-Ahead Log (WAL) and ships log records to followers (`pg-replica-eu`). Because every write passes through one leader, write conflicts are avoided natively. **Multi-leader replication** places writable primaries in multiple regions so local users enjoy low write RTT, at the cost of asynchronous write-write conflicts (requiring Last-Write-Wins, CRDTs, or application merge hooks). **Leaderless replication** (Dynamo-style) lets clients send writes directly to multiple replicas using read/write quorums without a single leader bottleneck.",
        keyPoints: [
          "Single-leader replication keeps write ordering simple and prevents concurrent write-write anomalies on the same row.",
          "Cross-region read replicas reduce read latency for distant users (`pg-replica-eu`) while still funneling writes back to `pg-primary`.",
          "Failover from a dead primary to an async replica risks losing committed transactions whose WAL frames had not yet arrived, or creating split-brain if the old primary recovers without fencing.",
        ],
      },
      {
        id: "dist-rep-lag-and-partitions",
        heading: "Cross-Region Lag, Link Partitions, and Failback Saturation",
        summary:
          "Wide-area network (WAN) links introduce both persistent replication lag and sudden partition events that collapse read offload.",
        body: "In our `dist-db-replication` topology, `rw-router` uses weighted routing (weight 1 to `pg-primary`, weight 3 to `pg-replica-eu`) so 75% of reads offload onto the 8-slot `pg-replica-eu` node (~12 ms local query execution) while preserving `pg-primary`'s 4 slots (~20 ms mean execution). However, `pg-replica-eu` defaults to `320 ms` of asynchronous replication lag across the WAN, causing roughly ~32% of replica reads to observe stale state in the DES model. Worse, if a cross-region link partition disables the link between `rw-router` and `pg-replica-eu`—or if `pg-replica-eu` crashes—100% of traffic collapses onto the 4-slot `pg-primary`, which saturates above ~200 RPS.",
        keyPoints: [
          "WAN RTT and apply backlog mean cross-region async replicas often lag tens to hundreds of milliseconds behind the primary.",
          "A link partition isolating `pg-replica-eu` protects consistency if reads fall back to `pg-primary`, but cuts total cluster read capacity by two-thirds.",
          "Bounding stale reads requires lowering replication lag, routing lag-sensitive reads to `pg-primary`, or enforcing session read-your-own-writes tokens.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "dist-db-replication",
      defaultSeed: 5041,
      initialRps: 160,
      controls: {
        rpsRange: [60, 240, 20],
        presetsRps: [80, 120, 160, 220],
        allowReplicaLagControl: true,
        allowLinkPartitionToggle: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 90,
        maxStaleReads: 12,
      },
      accentMetricLabel: "Replication Lag & Stale Reads",
    },
    guidedSteps: [
      {
        id: "dist-rep-step-1",
        title: "Observe Default 320 ms Cross-Region Lag",
        instruction:
          "Run the `dist-db-replication` simulation at the default 160 RPS and 320 ms replica lag until at least 30 requests settle.",
        recommendedAction:
          "Start the simulation with default controls and monitor both p95 latency and the Stale Reads counter.",
        observationPrompt:
          "Notice that `pg-replica-eu` handles ~75% of traffic quickly (~12 ms mean), keeping p95 well below 90 ms, yet 320 ms replication lag drives stale reads well above 12.",
      },
      {
        id: "dist-rep-step-2",
        title: "Inject a Cross-Region Link Partition or Node Crash",
        instruction:
          "Toggle Link Partition (or crash `pg-replica-eu`) at 160–220 RPS to observe `rw-router` shifting all traffic to `pg-primary`.",
        recommendedAction:
          "Enable the link partition toggle, watch `pg-primary` queue depth and p95 latency climb, then heal the link partition.",
        observationPrompt:
          "Observe that removing `pg-replica-eu` eliminates stale reads from the replica, but leaves `pg-primary` (4 slots) dangerously close to saturation at 160–220 RPS.",
      },
      {
        id: "dist-rep-step-3",
        title: "Tune Lag Below SLA Without Losing Read Offload",
        instruction:
          "Restore the link to `pg-replica-eu`, reduce Replica Lag below ~100 ms (e.g., 40–60 ms), reset metrics, and let 30+ requests settle.",
        recommendedAction:
          "Adjust Replica Lag down to <= 60 ms, click Reset, and run until >= 30 requests settle with p95 <= 90 ms and Stale Reads <= 12.",
        observationPrompt:
          "Confirm that keeping cross-region lag tight preserves horizontal read offload (low p95) while bounding stale reads within target criteria.",
      },
    ],
    experiments: [
      {
        id: "dist-rep-exp-lag-sweep",
        title: "WAN Lag vs. Stale-Read Accumulation",
        hypothesis:
          "Increasing Replica Lag from 40 ms to 400 ms at 160 RPS will raise stale reads by roughly an order of magnitude while leaving response p95 nearly unchanged.",
        controlsToAdjust: [
          "RPS -> 160",
          "Replica Lag -> compare 40 ms vs. 400 ms (reset metrics between runs)",
        ],
        expectedObservation:
          "Query latency p95 stays low (~35–55 ms) in both runs because `pg-replica-eu` executes local reads in ~12 ms, yet stale reads jump dramatically at 400 ms lag.",
        takeaway:
          "Application HTTP latency metrics cannot detect replication lag; monitor WAL replay lag directly.",
      },
      {
        id: "dist-rep-exp-partition-collapse",
        title: "Link Partition Capacity Collapse at High RPS",
        hypothesis:
          "At 220 RPS, toggling the link partition to isolate `pg-replica-eu` will push `pg-primary` past its 4-slot capacity (~200 RPS theoretical ceiling) and spike p95 latency.",
        controlsToAdjust: [
          "RPS -> 220",
          "Link Partition Toggle -> partition link to pg-replica-eu",
        ],
        expectedObservation:
          "Once `pg-replica-eu` is unreachable, `pg-primary` queues requests deeply and p95 latency exceeds 90 ms (or requests time out).",
        takeaway:
          "Always provision primary headroom—or enable graceful load shedding—for regional link partitions when replicas carry most read traffic.",
      },
    ],
    challenge: {
      id: "dist-rep-challenge",
      title: "Balance Multi-Region Offload and Freshness",
      prompt:
        "Keep traffic flowing cleanly in `dist-db-replication` so at least 30 requests settle with p95 latency <= 90 ms and Stale Reads <= 12.",
      hints: [
        "Lowering Replica Lag below ~80 ms dramatically reduces `REPLICA_LAG_STALE_READ` events while keeping `pg-replica-eu` active.",
        "Reset simulation metrics after changing lag or healing a link partition so previously accumulated stale reads clear.",
      ],
      successMessage:
        "Replication balance achieved! Bounded lag kept stale reads <= 12 while replica offload held p95 <= 90 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "rw-router",
        label: "Region Router",
        role: "Routes incoming database requests across `pg-primary` (weight 1) and `pg-replica-eu` (weight 3) while respecting link partition health.",
        healthyBehavior:
          "Offloads 75% of read-mix requests to `pg-replica-eu` so `pg-primary` maintains ample headroom for writes and strong reads.",
        failureMode:
          "When `dr3` is partitioned or `pg-replica-eu` crashes, routes 100% of traffic to `pg-primary`, risking primary saturation at >= 200 RPS.",
        tuningTip:
          "Combine replica-lag health checks with session read-your-own-writes pinning so stale replicas are bypassed automatically when lag spikes.",
      },
      {
        nodeId: "pg-primary",
        label: "Primary Region DB",
        role: "Authoritative read/write leader (4 concurrent slots, ~20 ms mean latency, 0 ms lag) committing transactions and emitting WAL.",
        healthyBehavior:
          "Processes writes and strict-consistency reads with zero stale-read risk when replicas carry most read traffic.",
        failureMode:
          "Becomes a CPU/connection bottleneck if traffic exceeds ~200 RPS during a replica outage or cross-region partition.",
        tuningTip:
          "Protect primary slots with connection pooling and load shedding so regional failback never causes cascading lockups.",
      },
      {
        nodeId: "pg-replica-eu",
        label: "Async Replica (EU)",
        role: "Cross-region read replica (8 concurrent slots, ~12 ms mean latency) applying async WAL from `pg-primary` with configurable `replicaLagMs`.",
        healthyBehavior:
          "Serves local regional reads fast with low lag (<80 ms) and relieves 75% of read pressure from `pg-primary`.",
        failureMode:
          "Elevated WAN lag (320+ ms) silently serves stale versions; link partition cuts it off from `rw-router` entirely.",
        tuningTip:
          "Monitor `replay_lag` continuously and route critical post-write reads to `pg-primary` rather than trusting lagging replicas.",
      },
    ],
    quiz: [
      {
        id: "dist-rep-q1",
        conceptTag: "multi-leader-conflicts",
        question:
          "Why do multi-region teams often accept cross-region read lag with a single-leader topology instead of immediately deploying writable multi-leader primaries in every region?",
        options: [
          {
            id: "a",
            text: "Single-leader replication serializes all writes on one primary, avoiding concurrent write-write conflicts across regions that otherwise require CRDTs, LWW, or custom merge logic.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Single-leader replication automatically eliminates all read staleness on async replicas.",
            whyWrong: "Async followers still lag behind the primary and can serve stale reads.",
          },
          {
            id: "c",
            text: "Multi-leader databases cannot replicate data over TCP/IP networks.",
            whyWrong: "Multi-leader systems replicate asynchronously over WAN links; the issue is concurrent conflicting writes, not transport.",
          },
          {
            id: "d",
            text: "Single-leader replication allows unlimited write throughput simply by adding more read replicas.",
            whyWrong: "Adding read replicas scales reads, not writes, because every replica must apply the primary's full write stream.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Multi-leader setups reduce local write latency, but two regions modifying the same row concurrently produce write conflicts that cannot be resolved safely without extra conflict-resolution semantics.",
      },
      {
        id: "dist-rep-q2",
        conceptTag: "failover-risks",
        question:
          "If `pg-primary` suffers a sudden hardware crash under asynchronous replication and `pg-replica-eu` (320 ms behind) is promoted to primary, what risk occurs?",
        options: [
          {
            id: "a",
            text: "Committed writes made on `pg-primary` in the last ~320 ms that had not yet shipped to `pg-replica-eu` may be lost—and if the old primary recovers unfenced, split-brain writes can diverge.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The promoted replica immediately replays missing WAL blocks from client browser caches.",
            whyWrong: "Clients do not hold database WAL logs for recovery.",
          },
          {
            id: "c",
            text: "Existing rows already committed hours ago on both nodes are deleted automatically.",
            whyWrong: "Previously replicated durable WAL state remains intact on the replica; only the replication lag window is at risk.",
          },
          {
            id: "d",
            text: "Replication lag becomes negative and speeds up future writes.",
            whyWrong: "Lag is a non-negative delay measure; promotion does not invert time.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Promoting an asynchronous replica trades potential loss of the unreplicated tail window for fast recovery, and requires STONITH/fencing so a zombie primary cannot keep accepting writes.",
      },
      {
        id: "dist-rep-q3",
        conceptTag: "partition-capacity",
        question:
          "In the `dist-db-replication` topology at 220 RPS, toggling the link partition to `pg-replica-eu` causes p95 latency to spike. Why?",
        options: [
          {
            id: "a",
            text: "All 220 RPS fall back onto `pg-primary`, which only has 4 slots at ~20 ms mean service time (~200 RPS max capacity).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`rw-router` switches into a 2PC blocking coordinator mode that freezes TCP sockets.",
            whyWrong: "`rw-router` is a weighted router, not a 2PC transaction coordinator.",
          },
          {
            id: "c",
            text: "`pg-primary` deliberately throttles writes whenever replication lag hits zero.",
            whyWrong: "Zero lag on the primary is its normal state, not a throttle condition.",
          },
          {
            id: "d",
            text: "Network partitions double the byte size of every SQL `SELECT` query.",
            whyWrong: "Partitions drop or isolate traffic paths; they do not inflate query payloads.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "With 4 concurrent slots and ~20 ms average execution, `pg-primary` saturates around ~200 RPS. Losing the 8-slot replica dumps 100% of load onto `pg-primary`.",
      },
      {
        id: "dist-rep-q4",
        conceptTag: "sync-vs-async",
        question:
          "Why do most multi-region systems avoid strict synchronous replication to every distant replica on every write?",
        options: [
          {
            id: "a",
            text: "Waiting for cross-region WAN acknowledgments adds full round-trip latency to every commit and stalls all writes if any synchronous replica goes unreachable.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Synchronous replication forbids creating B-Tree indexes on primary tables.",
            whyWrong: "Indexes work normally regardless of synchronous or asynchronous WAL shipping.",
          },
          {
            id: "c",
            text: "Synchronous replication compresses WAL logs too aggressively for crash recovery.",
            whyWrong: "WAL durability is preserved or strengthened in sync mode; the cost is write latency and availability.",
          },
          {
            id: "d",
            text: "Synchronous replication only supports NoSQL key-value pairs.",
            whyWrong: "PostgreSQL, MySQL, and Spanner-like SQL engines all support synchronous replication modes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Strict sync across regions couples every write's latency and liveness to the slowest or partitioned replica; many systems compromise with semi-synchronous quorum within nearby availability zones and async replication to distant regions.",
      },
      {
        id: "dist-rep-q5",
        conceptTag: "stale-read-detection",
        question:
          "During a simulation run with `replicaLagMs = 320`, `pg-replica-eu` serves responses in ~12 ms yet stale reads climb rapidly. What architectural lesson does this illustrate?",
        options: [
          {
            id: "a",
            text: "Replica query latency only measures local execution speed; it is completely blind to how outdated the replica's WAL state is relative to `pg-primary`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Faster NVMe SSDs on `pg-replica-eu` automatically force `pg-primary` to wait before committing.",
            whyWrong: "Faster replica disks help apply WAL quicker, but do not alter asynchronous commit semantics.",
          },
          {
            id: "c",
            text: "Stale reads only occur when query latency exceeds 1000 ms.",
            whyWrong: "Staleness depends on replication lag (`replicaLagMs`) relative to recent writes, not slow local query execution.",
          },
          {
            id: "d",
            text: "Weighted routing guarantees zero stale reads as long as weight >= 3.",
            whyWrong: "Higher replica weight sends *more* reads to the lagging replica, increasing exposure to lag if lag is high.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A fast replica can cheerfully return stale rows in 12 ms. Freshness must be tracked via WAL LSN/timestamp lag and enforced via routing or session guarantees.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Amazon Aurora Global Database",
        scenario:
          "Places a primary writer cluster in one AWS region and low-latency read replicas across distant regions via storage-level replication.",
        whyItFits:
          "Regional readers get single-digit millisecond local reads while accepting sub-second cross-region replication lag and optional write forwarding.",
      },
      {
        system: "PostgreSQL Semi-Sync + Async DR Replica",
        scenario:
          "Uses synchronous replication to one in-region standby for zero-data-loss failover and asynchronous streaming to an out-of-region disaster-recovery replica.",
        whyItFits:
          "Balances low commit RTT within local availability zones against geographic resilience without paying WAN latency on every write.",
      },
    ],
    tradeOffs: {
      pros: [
        "Scales read QPS horizontally across regions while preserving single-leader write conflict freedom.",
        "Asynchronous WAL streaming keeps primary commit latency independent of WAN round-trip delays.",
      ],
      cons: [
        "Async replicas serve stale reads whenever WAL apply lags behind primary commits and risk losing the unreplicated tail on ungraceful primary loss.",
        "Losing replicas during a link partition can abruptly overload the primary if failback capacity is unprovisioned.",
      ],
      useWhen:
        "Workloads are read-heavy and geographically distributed, and most reads can tolerate brief replication lag or use primary pinning for post-write flows.",
      avoidWhen:
        "Write throughput itself exceeds a single primary machine's ceiling, or every global read requires strict linearizability without quorum/primary routing.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "This DES topology is an educational approximation—not a real distributed PostgreSQL or WAL-streaming engine—modeling stale read rate probabilistically from `replicaLagMs`.",
        "Models single-leader routing with binary link connectivity (`linkPartitioned`) rather than partial packet loss or multi-leader CRDT merges.",
      ],
      limitations: [
        "Does not simulate WAL disk retention bloat, replication slot exhaustion, or split-brain STONITH fencing during automated leader election.",
        "Assumes homogeneous request mix rather than separating explicit SQL `INSERT/UPDATE` statements from `SELECT` statements.",
      ],
      disclaimer:
        "Educational DES approximation only; always validate real database failover, RPO/RTO, and replication slot behavior under production load.",
    },
    glossaryTermIds: ["replica-lag", "wal", "eventual-consistency", "tail-latency"],
    references: [
      {
        id: "ref-ddia-ch5",
        title: "Designing Data-Intensive Applications — Chapter 5: Replication",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Authoritative treatment of single-leader, multi-leader, and leaderless replication, replication lag anomalies, and failover hazards.",
      },
      {
        id: "ref-pg-streaming-rep",
        title: "PostgreSQL Documentation: High Availability, Load Balancing, and Replication",
        source: "The PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/high-availability.html",
        kind: "documentation",
        note: "Covers asynchronous vs. synchronous WAL streaming, hot standby replicas, and replication lag monitoring.",
      },
    ],
  },

  // =========================================================================
  // 42. Database Sharding
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-42-database-sharding",
    slug: "database-sharding",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 42,
    order: 2,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t4-25-relational-vs-nosql-databases", "t6-41-database-replication"],
    tags: ["sharding", "horizontal-scaling", "hot-shard", "scatter-gather", "partition-key"],
    title: "Database Sharding",
    subtitle: "Scaling writes horizontally across independent shards while avoiding hot keys and scatter-gather scans",
    summary:
      "Explore how horizontal sharding splits data and write load across independent shard primaries, why celebrity hot keys defeat naive shard counts, and how shard-key alignment prevents costly scatter-gather fan-out.",
    learningObjectives: [
      "Explain why horizontal sharding is required when write throughput or dataset size exceeds a single primary server.",
      "Diagnose hot-shard skew (`skewRatio = max / avg`) caused by uneven tenant or celebrity key distributions.",
      "Contrast 1-shard direct point lookups (`crossShardQueryCost = 1`) against full-cluster scatter-gather queries.",
    ],
    theorySections: [
      {
        id: "sharding-scaling-writes",
        heading: "Why Sharding Exists: Breaking the Single-Writer Ceiling",
        summary:
          "Read replicas only scale reads; scaling writes and working-set memory horizontally requires partitioning data across independent shards.",
        body: "Every single-leader database hits an eventual hardware ceiling: one machine can only process so many `WAL fsync`s, B-Tree page dirtyings, and row locks per second. **Horizontal sharding** splits a logical table across `N` independent database instances (shards), each owning a disjoint subset of keys and acting as its own primary writer. When a request includes the **shard key** (for example, `tenant_id` or `user_id`), the shard router hashes or looks up the owning shard and sends the query directly to 1 shard (`crossShardQueryCost = 1`), giving near-linear write and storage scaling.",
        keyPoints: [
          "Unlike read replicas, each shard stores only `~1/N` of the dataset and handles `~1/N` of total write IOPS.",
          "Adding shards increases aggregate write capacity only if incoming requests spread evenly across shard keys.",
          "Sharding complicates cross-shard joins, global secondary indexes, and multi-shard transactions.",
        ],
      },
      {
        id: "sharding-hot-keys-scatter-gather",
        heading: "Hot Shards and the Scatter-Gather Penalty",
        summary:
          "Choosing the wrong shard key—or querying without the shard key—turns horizontal sharding into a bottlenecked fan-out system.",
        body: "Two failure modes dominate sharded architectures. First, **hot-shard skew** happens when one tenant or celebrity ID receives massive traffic (`celebrity-vip-001` in our visualizer): even if you scale from 2 shards to 6 shards, hash routing still sends 100% of that celebrity's requests to the single shard owning `hash('celebrity-vip-001')`, keeping `skewRatio` dangerously high. Second, **scatter-gather queries** occur when a query filters on a non-shard-key column (such as `WHERE email = ...` when sharded by `user_id`) or runs an unbounded range scan: the router must fan out to all `N` shards and merge results, multiplying cluster work and inflating tail latency to the slowest shard.",
        keyPoints: [
          "Scaling shard count alone cannot fix a single hot key; hot tenants require key salting (e.g., `vip-001#0..3`), dedicated shard isolation, or caching.",
          "Queries aligned with the shard key touch `1 / N` shards; unaligned queries pay `N / N` scatter-gather cost.",
          "Tail latency under scatter-gather degrades toward the slowest shard's p99.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "database-sharding",
      stepLabels: [
        "Observe Hot-Shard Skew",
        "Scale to >= 4 Shards",
        "Verify Single-Key Routing",
      ],
      challengeTargetSummary:
        "Scale to >= 4 shards with Uniform Tenants and Single-Key Lookup (crossShardQueryCost = 1)",
      challengeValidationKey: "sharding-uniform-point",
    },
    guidedSteps: [
      {
        id: "shard-step-1",
        title: "Observe Celebrity Hot-Key Skew & Scatter-Gather",
        instruction:
          "Start in the default state (`Shard Count: 2`, `Celebrity Hot Key`, `Scatter-Gather Range`) and inspect the Skew Ratio and Cross-Shard Query Cost.",
        recommendedAction:
          "Try increasing Shard Count to 4 or 6 while keeping `Celebrity Hot Key` selected to see if adding shards rescues the hot shard.",
        observationPrompt:
          "Notice that even with 6 shards, `celebrity-vip-001` concentrates traffic onto one `HOT SHARD`, leaving `Skew Ratio` elevated and `Scatter-Gather Range` fanning out to every shard.",
      },
      {
        id: "shard-step-2",
        title: "Switch to Uniform Tenants and >= 4 Shards",
        instruction:
          "Select `Uniform Tenants` under Workload Skew while keeping `Shard Count` at `4` or `6`.",
        recommendedAction:
          "Click `Uniform Tenants` and `4` (or `6`) shards, then observe the per-shard key distribution bars.",
        observationPrompt:
          "Notice that keys balance cleanly across all shards (`Skew Ratio < 2.00x`, `Hot Shard ID: none`), though `Scatter-Gather Range` still queries all shards.",
      },
      {
        id: "shard-step-3",
        title: "Verify Single-Key Lookup Routing",
        instruction:
          "Switch Query Pattern to `Single-Key Lookup` so queries route directly using the shard key.",
        recommendedAction:
          "Click `Single-Key Lookup` and confirm `Cross-Shard Query Cost` drops to `1 / N shard(s)`.",
        observationPrompt:
          "Confirm that combining even shard-key distribution with shard-key-aligned lookups gives balanced scale and 1-shard routing.",
      },
    ],
    experiments: [
      {
        id: "shard-exp-celebrity-scale",
        title: "Does Adding Shards Cure a Hot Key?",
        hypothesis:
          "Increasing Shard Count from 2 to 6 under `Celebrity Hot Key` will reduce average keys on cold shards, actually *increasing* or maintaining severe relative skew on the single shard holding `celebrity-vip-001`.",
        controlsToAdjust: [
          "Workload Skew -> Celebrity Hot Key",
          "Shard Count -> toggle 2 -> 4 -> 6",
        ],
        expectedObservation:
          "All 28 requests for `celebrity-vip-001` stay pinned to a single shard regardless of shard count, keeping that shard flagged as `HOT SHARD`.",
        takeaway:
          "Hash sharding distributes *distinct keys*, not *traffic volume per key*; hot keys require salting, dedicated partitioning, or caching.",
      },
      {
        id: "shard-exp-query-alignment",
        title: "Point Lookup vs. Scatter-Gather Cost",
        hypothesis:
          "At 6 shards with `Uniform Tenants`, switching from `Single-Key Lookup` to `Scatter-Gather Range` multiplies touched shards by 6x.",
        controlsToAdjust: [
          "Shard Count -> 6",
          "Workload Skew -> Uniform Tenants",
          "Query Pattern -> compare Single-Key Lookup vs. Scatter-Gather Range",
        ],
        expectedObservation:
          "Cross-Shard Query Cost jumps from `1 / 6 shard(s)` (`Direct`) to `6 / 6 shard(s)` (`Fan-out`).",
        takeaway:
          "Pick a shard key that matches your dominant high-QPS query predicate so hot paths never scatter-gather.",
      },
    ],
    challenge: {
      id: "shard-challenge-uniform-point",
      title: "Achieve Balanced Single-Shard Scaling",
      prompt:
        "Configure the sharding explorer to scale to 4 or more shards with `Uniform Tenants` (`skewRatio < 2`) and `Single-Key Lookup` (`crossShardQueryCost = 1`).",
      hints: [
        "Set Shard Count to `4` or `6`.",
        "Select `Uniform Tenants` for Workload Skew and `Single-Key Lookup` for Query Pattern.",
      ],
      successMessage:
        "Balanced sharding verified! Uniform key distribution and shard-key point lookups scale capacity with 1-shard query cost.",
    },
    nodeExplanations: [
      {
        nodeId: "shard-router",
        label: "Shard Routing Proxy",
        role: "Inspects query predicates, hashes the shard key to the owning shard on point lookups, or fans out scatter-gather queries across all shards.",
        healthyBehavior:
          "Routes high-QPS lookups directly to 1 owning shard (`crossShardQueryCost = 1`) with sub-millisecond routing overhead.",
        failureMode:
          "Queries missing the shard key force scatter-gather fan-out to every shard, saturating connection pools and inflating tail latency.",
        tuningTip:
          "Embed the shard key (`tenant_id`, `account_id`) into primary API routes and tokens so core OLTP endpoints always route to 1 shard.",
      },
      {
        nodeId: "shard-bucket-node",
        label: "Independent Database Shard",
        role: "Stores a disjoint slice (`~1/N`) of partitioned rows and executes local writes and transactions independently of sibling shards.",
        healthyBehavior:
          "Carries balanced key and QPS load (`skewRatio < 2`) alongside neighboring shards.",
        failureMode:
          "Overloads into a `HOT SHARD` when one celebrity key receives disproportionate writes or reads.",
        tuningTip:
          "Detect hot keys early and split them with composite salted keys (e.g., `vip_id + hash_suffix`) or isolate whale tenants onto dedicated shards.",
      },
    ],
    quiz: [
      {
        id: "shard-q1",
        conceptTag: "hot-keys",
        question:
          "A multi-tenant SaaS database is hash-sharded by `tenant_id` across 8 shards. One enterprise customer generates 45% of all API writes. Will doubling the cluster from 8 to 16 shards fix that shard's CPU bottleneck?",
        options: [
          {
            id: "a",
            text: "No—all writes for that single `tenant_id` hash to exactly one shard regardless of whether there are 8 or 16 shards.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—hash sharding automatically splits rows with identical `tenant_id` values evenly across all 16 shards.",
            whyWrong: "A deterministic hash of the same `tenant_id` always maps to the same single shard unless you compound/salt the key.",
          },
          {
            id: "c",
            text: "Yes—because 16 shards convert every write into a single-shard read.",
            whyWrong: "Shard count does not change writes into reads.",
          },
          {
            id: "d",
            text: "No—because hash sharding only works when shard count is an odd prime number.",
            whyWrong: "Power-of-two or arbitrary shard counts work fine with hash rings; the issue is single-key concentration.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A single hot partition key concentrates all its load onto one shard. Fixes include compound keys like `(tenant_id, user_id)`, write salting, or dedicated shard isolation.",
      },
      {
        id: "shard-q2",
        conceptTag: "scatter-gather",
        question:
          "Suppose an orders table is sharded by `order_id`, and a customer support page runs `SELECT * FROM orders WHERE customer_email = ?` across 16 shards. What happens?",
        options: [
          {
            id: "a",
            text: "The router must execute a scatter-gather fan-out across all 16 shards, multiplying total query load and exposing p99 latency to the slowest shard.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The router inspects the `order_id` hash to hit only 1 shard.",
            whyWrong: "Without `order_id` in the query predicate, the router does not know which shard holds `customer_email`.",
          },
          {
            id: "c",
            text: "The database silently drops rows whose email does not match shard 0.",
            whyWrong: "Correctness requires querying all shards or maintaining a global secondary lookup index.",
          },
          {
            id: "d",
            text: "Cross-shard query cost equals `1 / 16`.",
            whyWrong: "It touches `16 / 16` shards—full fan-out.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Non-shard-key predicates require either scatter-gather across all shards or an asynchronous secondary lookup table mapping `customer_email -> order_id` (or sharding by `customer_id`).",
      },
      {
        id: "shard-q3",
        conceptTag: "resharding",
        question:
          "Why is choosing an immutable, well-distributed shard key early so important in distributed databases?",
        options: [
          {
            id: "a",
            text: "Changing the shard key later requires migrating massive volumes of rows across physical shards while keeping live reads and writes consistent.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Shard keys cannot contain alphanumeric characters.",
            whyWrong: "Strings, UUIDs, and composite keys are standard shard keys.",
          },
          {
            id: "c",
            text: "Databases forbid backing up sharded tables.",
            whyWrong: "Each shard can be backed up independently, though global point-in-time snapshots require coordination.",
          },
          {
            id: "d",
            text: "Sharding disables local primary keys inside each shard.",
            whyWrong: "Each shard still maintains local primary keys and B-Tree indexes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Live resharding or changing partition keys at terabyte scale requires dual-writes, backfills, verification, and cutover orchestration.",
      },
      {
        id: "shard-q4",
        conceptTag: "joins-across-shards",
        question:
          "What happens to an arbitrary SQL `JOIN` between two tables sharded on *different* keys (e.g., `users` sharded by `user_id` and `merchants` sharded by `merchant_id`)?",
        options: [
          {
            id: "a",
            text: "Related rows live on different physical machines, turning a fast local join into expensive cross-network data shuffling or application-level fan-out.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It executes faster than on a single-node database because two CPUs share RAM automatically.",
            whyWrong: "Shared-nothing shards do not share RAM; network round-trips dominate cross-shard joins.",
          },
          {
            id: "c",
            text: "Foreign key constraints enforce referential integrity without any network communication.",
            whyWrong: "Cross-shard foreign keys generally aren't supported natively without distributed coordination.",
          },
          {
            id: "d",
            text: "Both tables automatically merge onto shard 0 at query time.",
            whyWrong: "Data remains partitioned across shards unless explicitly co-located or replicated.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "To keep joins fast in sharded SQL (like Citus or Vitess), co-locate child tables on the same shard key (`tenant_id`) or replicate small reference tables to every shard.",
      },
      {
        id: "shard-q5",
        conceptTag: "tail-latency-fanout",
        question:
          "If each of 10 shards has a 99% chance of responding within 15 ms (`p99 = 15 ms`), what happens to the p99 latency of a scatter-gather query waiting for all 10 shards?",
        options: [
          {
            id: "a",
            text: "The probability that *all 10* finish within 15 ms drops to `0.99^10 ≈ 90.4%`, so tail latency amplifies sharply compared to single-shard lookups.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The overall latency becomes `15 ms / 10 = 1.5 ms` through parallelism.",
            whyWrong: "Waiting for the *slowest* of 10 parallel RPCs makes latency worse than 1 RPC, not 10x faster.",
          },
          {
            id: "c",
            text: "Scatter-gather p99 remains identical to single-shard p99.",
            whyWrong: "Tail amplification (`1 - (1 - p)^N`) increases the probability that at least one shard hits a GC pause or slow I/O.",
          },
          {
            id: "d",
            text: "Shards skip returning results if any sibling responds faster.",
            whyWrong: "Scatter-gather requires responses from all queried shards to produce complete results.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Jeff Dean's 'Tail at Scale' effect shows that fan-out queries amplify individual node tail spikes across the whole request.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Slack / Vitess MySQL Sharding",
        scenario:
          "Shards workspace data by workspace/enterprise ID across Vitess-managed MySQL clusters as storage and write volume outgrows single primaries.",
        whyItFits:
          "Workspace-scoped queries route directly to one shard (`crossShardQueryCost = 1`) while large enterprise workspaces can be isolated.",
      },
      {
        system: "Instagram User & Media Sharding",
        scenario:
          "Generates shard-encoded IDs (embedding logical shard ID inside 64-bit IDs) to spread billions of photos across thousands of logical PostgreSQL shards.",
        whyItFits:
          "Point lookups decode the logical shard directly from the ID without an external directory hop.",
      },
    ],
    tradeOffs: {
      pros: [
        "Scales both write throughput and total storage capacity horizontally beyond a single server's hardware ceiling.",
        "Isolates blast radius: one overloaded or failed shard affects only `~1/N` of keys rather than the whole fleet.",
      ],
      cons: [
        "Cross-shard queries trigger scatter-gather fan-out, and cross-shard transactions require heavy 2PC or async Saga workflows.",
        "Hot partition keys and live resharding require careful key design, salting, or consistent-hash rebalancing.",
      ],
      useWhen:
        "Write IOPS, lock contention, or active dataset size outgrows the largest practical primary machine even after indexing and read-replica offload.",
      avoidWhen:
        "A single well-indexed primary plus read replicas and caching comfortably handles your write volume—sharding prematurely adds huge operational complexity.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational shard-router approximation: models hash bucket counts and query fan-out deterministically across fixed sample key sets (`UNIFORM_TENANT_KEYS` vs. `CELEBRITY_SKEWED_KEYS`).",
        "Assumes homogeneous shard hardware and zero cross-shard network jitter.",
      ],
      limitations: [
        "Does not model live data migration streams, shard splitting downtime, or distributed secondary index maintenance.",
        "Measures key count per shard rather than variable payload byte sizes or secondary B-Tree write amplification.",
      ],
      disclaimer:
        "Educational approximation only, not a real sharded database engine; validate partition-key cardinality and hot-tenant skew against real production traces.",
    },
    glossaryTermIds: ["sharding", "horizontal-scaling", "tail-latency"],
    references: [
      {
        id: "ref-ddia-ch6",
        title: "Designing Data-Intensive Applications — Chapter 6: Partitioning",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Explains key-range vs. hash partitioning, hot spots, secondary index strategies, and rebalancing.",
      },
      {
        id: "ref-tail-at-scale",
        title: "The Tail at Scale",
        source: "Jeffrey Dean and Luiz André Barroso, Communications of the ACM 56(2) (2013)",
        kind: "paper",
        note: "Quantifies why fan-out/scatter-gather queries amplify p99 latency across distributed shard backends.",
      },
    ],
  },

  // =========================================================================
  // 43. Partitioning Strategies (Range vs Hash vs Consistent Hash vs Directory)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-43-partitioning-strategies",
    slug: "partitioning-strategies",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 43,
    order: 3,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t6-42-database-sharding", "t2-15-consistent-hashing"],
    tags: ["partitioning", "range-sharding", "hash-sharding", "consistent-hashing", "hot-spot"],
    title: "Partitioning Strategies",
    subtitle: "Comparing Range, Hash, Consistent Hash, and Directory partitioning under sequential vs. random keys",
    summary:
      "Contrast four core partitioning schemes across write hot-spotting, key skew, range-scan efficiency, and rebalancing cost when handling sequential timestamps versus random UUIDs.",
    learningObjectives: [
      "Diagnose why Range partitioning creates severe write hot-spots on monotonically increasing timestamps or auto-increment IDs.",
      "Compare Hash (`hash(key) % N`) and Consistent Hashing (`ring + vnodes`) across load balance (`skewRatio <= 1.8x`) and cluster resize churn.",
      "Evaluate the trade-off between contiguous range-scan locality and uniform write distribution, plus Directory-based routing flexibility.",
    ],
    theorySections: [
      {
        id: "part-range-vs-hash",
        heading: "Range Partitioning vs. Hash Partitioning",
        summary:
          "Range partitioning keeps ordered keys adjacent for fast scans, whereas hash partitioning scatters sequential keys to eliminate write hot-spots.",
        body: "**Range partitioning** assigns contiguous key intervals (such as `0..4`, `4..8`, `8..c`, `c..z`) to each shard. Keeping sorted order allows efficient range queries (`WHERE created_at BETWEEN t1 AND t2`) to hit only 1 or 2 shards. However, if keys arrive monotonically—like `ts-2026-11-29T00:01Z`, `00:02Z`, ...—100% of active writes land on the single trailing partition (`shard-3`), creating a classic **write hot-spot** while older shards sit idle. **Hash partitioning** applies a uniform hash function to scatter even sequential keys across all 4 shards (`skewRatio <= 1.8x`), at the cost of destroying sort order so every range scan fans out to all 4 shards.",
        keyPoints: [
          "Range partitioning excels at ordered range scans but collapses under sequential write ingestion unless prefixed by a high-cardinality dimension (e.g., `(sensor_id, timestamp)`).",
          "Hash partitioning distributes sequential keys evenly across shards, sacrificing contiguous range-scan locality (`Range Scan Cost = N / N`).",
          "Simple modulo hashing (`hash(k) % N`) remaps nearly all keys when `N` changes; Consistent Hashing moves only `~1/N` of keys.",
        ],
      },
      {
        id: "part-consistent-hash-and-directory",
        heading: "Consistent Hashing and Directory-Based Partitioning",
        summary:
          "Consistent hashing minimizes rebalancing churn when shards scale, while Directory lookup tables decouple logical keys from physical placement.",
        body: "**Consistent Hashing** places virtual nodes (`vnodes`) for each shard onto a circular hash ring. When keys are hashed onto the ring, sequential time-series keys scatter uniformly (`skewRatio <= 1.8x`), and adding or removing a shard only transfers `~1/N` of adjacent ring segments instead of reshuffling the whole cluster. **Directory-based partitioning** maintains an explicit lookup table mapping each key or tenant to a chosen shard ID—allowing dynamic per-tenant rebalancing or pinning VIPs to dedicated hardware—at the cost of an extra lookup hop and making the directory service itself a critical availability and caching concern.",
        keyPoints: [
          "Consistent hashing with virtual nodes balances load cleanly and limits key movement on scaling events.",
          "Directory partitioning offers maximum placement flexibility (e.g., moving one noisy tenant without touching others) but adds lookup latency and coordination state.",
          "Hybrid designs (e.g., Cassandra/Dynamo-style composite keys) hash on `partition_key` for distribution and sort by `clustering_key` within that shard for fast time-range scans.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "partitioning-strategies",
      stepLabels: [
        "Inspect Range Hot-Spot",
        "Switch to Hash / Consistent Hash",
        "Verify Balanced Skew <= 1.8x",
      ],
      challengeTargetSummary:
        "Observe Range hot-spotting on sequential keys, then switch to Hash or Consistent Hash (skew <= 1.8)",
      challengeValidationKey: "partitioning-balanced",
    },
    guidedSteps: [
      {
        id: "part-step-1",
        title: "Inspect Range Hot-Spot on Sequential Time-Series Keys",
        instruction:
          "Leave Strategy set to `Range` and Key Pattern set to `Sequential Time-Series Keys` to examine how `ts-2026-11-29T00:xxZ` keys map across the 4 shards.",
        recommendedAction:
          "Observe the `WRITE HOT-SPOT` badge on `shard-3`, the Skew Ratio (`> 2.0x`), and the Range Scan Cost (`1 / 4 shard(s)`).",
        observationPrompt:
          "Notice the sharp paradox: Range partitioning keeps `Range Scan Cost` at `1 / 4`, yet dumps every sequential timestamp write onto `shard-3` while `shard-0..2` stay empty.",
      },
      {
        id: "part-step-2",
        title: "Switch to Hash or Consistent Hash",
        instruction:
          "Click `Hash` or `Consistent Hash` while keeping `Sequential Time-Series Keys` active.",
        recommendedAction:
          "Toggle between `Hash` and `Consistent Hash` and compare Skew Ratio and Range Scan Cost against `Range`.",
        observationPrompt:
          "Observe how hashing breaks sequential correlation so all 24 sequential keys spread evenly across the 4 shards, eliminating the write hot-spot.",
      },
      {
        id: "part-step-3",
        title: "Verify Skew <= 1.8x and Compare Random UUIDs",
        instruction:
          "Confirm `Skew Ratio <= 1.8x` under `Hash` or `Consistent Hash`, and optionally test `Random UUID Keys` and `Directory` to compare trade-offs.",
        recommendedAction:
          "Verify Skew Ratio is green (`<= 1.80x`) on `Hash` or `Consistent Hash`, then inspect `Range Scan Cost` (`4 / 4 shard(s)`).",
        observationPrompt:
          "Notice that `Random UUID Keys` also prevent Range hot-spots (at the cost of losing time ordering), whereas `Hash` / `Consistent Hash` evenly distributes *any* key pattern.",
      },
    ],
    experiments: [
      {
        id: "part-exp-uuid-vs-sequential",
        title: "Sequential Timestamps vs. Random UUIDs Under Range Partitioning",
        hypothesis:
          "Keeping `Range` partitioning and switching Key Pattern from `Sequential Time-Series Keys` to `Random UUID Keys` will eliminate the `shard-3` write hot-spot.",
        controlsToAdjust: [
          "Strategy -> Range",
          "Key Pattern -> toggle Sequential Time-Series Keys vs. Random UUID Keys",
        ],
        expectedObservation:
          "Random UUID hex prefixes (`0a4f..`, `51a9..`, `90f1..`, `e1b3..`) spread naturally across `shard-0..3`, dropping Skew Ratio well below 1.8x.",
        takeaway:
          "If you want Range partitioning without write hot-spots, do not make raw timestamp the leading key—use composite `(tenant_id, timestamp)` or hashed/UUID prefixes.",
      },
      {
        id: "part-exp-range-cost",
        title: "Write Balance vs. Range Scan Locality",
        hypothesis:
          "Moving from `Range` to `Hash` on sequential keys cuts Skew Ratio drastically while increasing `Range Scan Cost` from 1 shard to all 4 shards.",
        controlsToAdjust: [
          "Key Pattern -> Sequential Time-Series Keys",
          "Strategy -> compare Range vs. Hash vs. Consistent Hash vs. Directory",
        ],
        expectedObservation:
          "`Range` gives `1 / 4` range scan cost with severe skew; `Hash` and `Consistent Hash` give `<= 1.8x` skew with `4 / 4` range scan cost.",
        takeaway:
          "Every partitioning strategy trades write distribution against range-scan locality and rebalancing cost.",
      },
    ],
    challenge: {
      id: "part-challenge-balanced",
      title: "Eliminate Sequential Write Hot-Spotting",
      prompt:
        "First observe Range partitioning hot-spotting on Sequential Time-Series Keys, then switch Strategy to `Hash` or `Consistent Hash` to bring Skew Ratio down to `<= 1.8`.",
      hints: [
        "Ensure you inspect `Range` with `Sequential Time-Series Keys` first (default starting state).",
        "Click `Hash` or `Consistent Hash` and verify Skew Ratio drops to `<= 1.80x`.",
      ],
      successMessage:
        "Hot-spot resolved! Hash and Consistent Hash scatter sequential keys cleanly across all shards (skew <= 1.8x).",
    },
    nodeExplanations: [
      {
        nodeId: "partition-router",
        label: "Partitioning Strategy Engine",
        role: "Determines target shard IDs via lexicographical boundary comparison (Range), hash modulo, consistent-hash ring, or lookup directory.",
        healthyBehavior:
          "Spreads incoming writes evenly across available shards (`skewRatio <= 1.8x`) while matching the dominant query pattern.",
        failureMode:
          "Range partitioning on monotonic keys routes all new writes into the highest range bucket (`shard-3`), leaving siblings idle.",
        tuningTip:
          "Use composite partition + sort keys (hash by `device_id`, sort locally by `timestamp`) to get balanced writes *and* fast per-device range scans.",
      },
      {
        nodeId: "range-shard-tail",
        label: "Trailing Range Shard (`shard-3`)",
        role: "Holds the upper key interval (keys `>= 'c'`) under Range partitioning or acts as a general hash bucket under Hash/Consistent Hash.",
        healthyBehavior:
          "Receives ~25% of keys across a 4-shard cluster when keys are uniformly hashed or randomized.",
        failureMode:
          "Becomes a `WRITE HOT-SPOT` absorbing 100% of sequential `ts-...` writes under Range partitioning.",
        tuningTip:
          "Pre-split ranges or hash-prefix monotonic IDs before ingesting high-velocity time-series workloads.",
      },
    ],
    quiz: [
      {
        id: "part-q1",
        conceptTag: "range-hotspot",
        question:
          "An IoT ingestion pipeline writes sensor readings keyed purely by ISO-8601 `timestamp` into a Range-partitioned cluster. Why does write throughput stall far below total cluster capacity?",
        options: [
          {
            id: "a",
            text: "Every new timestamp falls into the highest open-ended range partition, funneling 100% of live writes onto a single trailing shard.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Range partitioning refuses to store string keys longer than 8 bytes.",
            whyWrong: "Range partitioning supports arbitrary comparable string/byte keys.",
          },
          {
            id: "c",
            text: "ISO-8601 timestamps automatically trigger 2PC coordinator crashes.",
            whyWrong: "Key order causes single-shard hot-spotting, not 2PC coordinator crashes.",
          },
          {
            id: "d",
            text: "Range partitions delete older shards whenever a new minute starts.",
            whyWrong: "Older shards remain mounted and readable, just idle for incoming writes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Monotonically increasing keys always land at the right edge of a sorted keyspace, concentrating all inserts on one partition at a time.",
      },
      {
        id: "part-q2",
        conceptTag: "consistent-hashing-vs-modulo",
        question:
          "Both `hash(key) % N` and Consistent Hashing balance sequential keys evenly across 4 shards. What advantage does Consistent Hashing provide when scaling from 4 to 5 shards?",
        options: [
          {
            id: "a",
            text: "Consistent Hashing moves only ~1/5 of keys to the new shard instead of reshuffling nearly ~4/5 of keys as `hash(key) % N` does.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Consistent Hashing turns arbitrary hash lookups into 1-shard global range scans.",
            whyWrong: "Consistent hashing still scrambles key sort order and cannot serve contiguous range scans on a single shard.",
          },
          {
            id: "c",
            text: "Consistent Hashing eliminates the need for network connections between clients and shards.",
            whyWrong: "Clients/routers still communicate with shards over the network.",
          },
          {
            id: "d",
            text: "Consistent Hashing guarantees zero stale reads on async replicas.",
            whyWrong: "Partitioning determines *where* keys live, not replication consistency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Changing `N` in `hash(key) % N` shifts almost every key's remainder, causing massive data migration; consistent hashing limits movement to adjacent ring intervals.",
      },
      {
        id: "part-q3",
        conceptTag: "range-scan-tradeoff",
        question:
          "Why does switching from `Range` to `Hash` partitioning increase `Range Scan Cost` from `1 / 4` to `4 / 4` shards in the explorer?",
        options: [
          {
            id: "a",
            text: "Hashing destroys lexicographical ordering, scattering adjacent timestamps across all 4 shards so range queries must scan every shard.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Hash partitioning copies every record onto all 4 shards simultaneously.",
            whyWrong: "Each key still lives on 1 primary shard (ignoring replication factor); adjacent keys just land on different shards.",
          },
          {
            id: "c",
            text: "Hash functions run 4 times slower than string comparisons.",
            whyWrong: "Hash computation takes nanoseconds; the cost is cross-shard query fan-out.",
          },
          {
            id: "d",
            text: "Hash shards disable B-Tree indexes inside each shard.",
            whyWrong: "Shards still maintain local indexes; the router must still ask all 4 shards.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because `hash('ts-01')` and `hash('ts-02')` land on different shards, a query for `ts-01..ts-05` cannot prune shards by key range.",
      },
      {
        id: "part-q4",
        conceptTag: "directory-partitioning",
        question:
          "When is a Directory-based partitioning scheme preferred despite adding an extra lookup step?",
        options: [
          {
            id: "a",
            text: "When you need explicit per-tenant placement control—such as migrating a single noisy tenant onto a dedicated shard without altering a global hash formula.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When you want zero metadata state anywhere in the cluster.",
            whyWrong: "Directory partitioning explicitly relies on storing and caching a key-to-shard mapping table.",
          },
          {
            id: "c",
            text: "When every key is an immutable random UUID with uniform QPS and zero tenant isolation needs.",
            whyWrong: "Pure consistent hashing handles uniform UUIDs without needing a central directory table.",
          },
          {
            id: "d",
            text: "When you want to avoid having any single lookup bottleneck or directory cache.",
            whyWrong: "The directory lookup table *is* the central routing dependency you must cache and replicate for high availability.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Lookup directories decouple logical tenant IDs from physical shards, making targeted tenant migrations straightforward at the expense of lookup metadata management.",
      },
      {
        id: "part-q5",
        conceptTag: "composite-keys",
        question:
          "How do wide-column systems like Cassandra or DynamoDB achieve BOTH balanced ingestion across shards AND fast per-device time-range queries?",
        options: [
          {
            id: "a",
            text: "They hash a partition key (e.g., `device_id`) to spread writes evenly across shards, while sorting rows locally within each partition by a clustering/sort key (`timestamp`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "They broadcast every single write to every node in the cluster using 2PC.",
            whyWrong: "Broadcasting all writes destroys horizontal write scalability.",
          },
          {
            id: "c",
            text: "They disallow timestamps in database schemas.",
            whyWrong: "Timestamps are standard clustering/sort keys.",
          },
          {
            id: "d",
            text: "They force every read to execute a full-cluster scatter-gather scan.",
            whyWrong: "Scoping reads to `(device_id, start_ts..end_ts)` hits only the owning partition(s).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Composite `(partition_key, sort_key)` modeling combines hash distribution across nodes with ordered B-Tree/SSTable range scans inside a partition.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Apache Cassandra / Amazon DynamoDB",
        scenario:
          "Partitions data across nodes using consistent hashing on the partition key while clustering items locally by sort key.",
        whyItFits:
          "Prevents range hot-spots across nodes while preserving efficient single-entity time-range scans.",
      },
      {
        system: "CockroachDB / TiKV (Range-Partitioned with Dynamic Splits)",
        scenario:
          "Stores sorted key ranges (`64 MiB` chunks) distributed across nodes via Raft groups, automatically splitting and rebalancing hot ranges.",
        whyItFits:
          "Supports ordered SQL scans natively while mitigating hot-spots through automated range splitting or hash-sharded indexes.",
      },
    ],
    tradeOffs: {
      pros: [
        "Range partitioning enables single-shard ordered scans; Hash/Consistent Hash guarantees balanced write distribution on sequential keys.",
        "Directory partitioning unlocks arbitrary per-tenant migration and isolation without global key reshuffling.",
      ],
      cons: [
        "Range partitioning suffers severe tail hot-spots on monotonic keys; Hash partitioning forces full scatter-gather on range queries.",
        "Directory routing introduces an extra metadata dependency that must be cached, replicated, and kept consistent.",
      ],
      useWhen:
        "Designing the physical keyspace layout of a sharded store based on whether writes are monotonic and whether queries need ordered range scans.",
      avoidWhen:
        "Assuming one partitioning strategy optimizes everything—always check both write-key distribution and primary query predicates together.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational partitioning model—not a real distributed storage engine—evaluating a fixed 24-key sample across 4 static shards (`shard-0` to `shard-3`).",
        "Uses simplified range boundaries (`['4', '8', 'c']`) and deterministic string hashing without dynamic range splitting.",
      ],
      limitations: [
        "Does not simulate automated range splitting (as in Spanner/CockroachDB) or virtual-node ring rebalancing transfer throughput.",
        "Assumes equal cost per key without modeling variable row widths or compaction overhead.",
      ],
      disclaimer:
        "Educational approximation only; real distributed engines combine consistent hashing, automated range splits, and composite partition/clustering keys.",
    },
    glossaryTermIds: ["sharding", "consistent-hashing", "horizontal-scaling"],
    references: [
      {
        id: "ref-karger-consistent-hashing",
        title: "Consistent Hashing and Random Trees: Distributed Caching Protocols",
        source: "Karger et al., ACM STOC (1997)",
        kind: "paper",
        note: "Original formulation of consistent hashing minimizing key remapping during node joins and departures.",
      },
      {
        id: "ref-ddia-ch6-part",
        title: "Designing Data-Intensive Applications — Chapter 6: Partitioning Key-Value Data",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Deep dive into range vs. hash partitioning, skewed workloads, and request routing directories.",
      },
    ],
  },

  // =========================================================================
  // 44. CAP Theorem (Explicitly Debunking "Pick Any 2" Oversimplification)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-44-cap-theorem",
    slug: "cap-theorem",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 44,
    order: 4,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t6-41-database-replication"],
    tags: ["cap-theorem", "linearizability", "availability", "network-partition", "split-brain"],
    title: "CAP Theorem",
    subtitle: "Why CAP only forces a Consistency vs. Availability choice during a network partition",
    summary:
      "Dissect Brewer and Gilbert–Lynch's CAP Theorem accurately: debunk the misleading 'pick any two of C, A, P' slogan, and test how CP and AP behave differently only after network regions disconnect.",
    learningObjectives: [
      "Explain why 'pick any two of C, A, and P' is misleading—network partitions (`P`) are involuntary faults, not an optional feature you can turn off.",
      "Demonstrate that in a healthy unpartitioned network (`NO P`), a distributed data store can satisfy both Consistency (`C`) and Availability (`A`).",
      "Contrast `CP` (rejecting minority writes/reads to prevent split-brain) against `AP` (accepting potentially divergent writes on both sides) during an active partition.",
    ],
    theorySections: [
      {
        id: "cap-debunking-pick-two",
        heading: "Debunking the 'Pick Any Two of C, A, P' Oversimplification",
        summary:
          "You cannot choose 'CA' and opt out of partitions—real networks drop links involuntarily, so CAP is strictly a conditional trade-off when a partition occurs.",
        body: "CAP is frequently misrepresented as a triangle where architects 'pick any 2 of Consistency, Availability, and Partition Tolerance.' That framing is technically wrong because **Partition Tolerance (`P`) is not optional** in any multi-node network: switches fail, fibers get cut, and GC pauses drop heartbeats regardless of what your database config says. Thus, a 'CA' distributed system cannot exist as a partition-immune choice; if a partition happens, the system *must* either block/reject requests on at least one side (`CP`) or serve potentially stale/divergent responses (`AP`). Equally important: **when no partition exists (`LINK HEALTHY`), both `C` and `A` hold simultaneously (`C+A`)**.",
        keyPoints: [
          "Partitions (`P`) are involuntary network faults, never a tunable configuration checkbox.",
          "In healthy, unpartitioned operation, systems provide both linearizable Consistency and Availability (`C+A`).",
          "CAP's 'C' specifically means **linearizability** (atomic consistency—every read returns the most recent completed write or later), NOT ACID's 'C' (schema/invariant consistency).",
        ],
      },
      {
        id: "cap-cp-vs-ap-under-partition",
        heading: "CP vs. AP Under an Active Network Partition",
        summary:
          "When `US-East (Majority)` and `EU-West (Minority)` cannot communicate, a system must choose between refusing minority requests (CP) or risking split-brain divergence (AP).",
        body: "Suppose a 3-node cluster splits into `US-East (Majority · 2 nodes)` and `EU-West (Minority · 1 node)` while a client sends a write to `EU-West`. Under **CP (Consistency over Availability)**—used by ZooKeeper, etcd, and Raft/Paxos quorum stores—`EU-West` cannot reach a majority quorum and therefore **blocks or rejects (`503 Blocked`)** the write (and non-leader reads), sacrificing availability on the minority side so split-brain divergence is impossible. Under **AP (Availability over Consistency)**—used by Dynamo-style stores—`EU-West` accepts the write locally (`v2'`), keeping every non-failing node available while creating **divergent state** that must later be reconciled via Last-Write-Wins, vector clocks, or CRDTs once the partition heals.",
        keyPoints: [
          "CAP's 'A' is strict: *every* request received by a non-failing node must receive a non-error response (no 503 timeouts).",
          "CP preserves single-copy linearizability by fencing the minority partition; the majority partition (`2/3` nodes) can still remain writable.",
          "AP keeps both `US-East` and `EU-West` writable during a split, shifting conflict resolution to post-partition reconciliation.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "cap-theorem",
      stepLabels: [
        "Healthy C+A Baseline",
        "Disconnect Network Regions",
        "Compare CP vs AP Under Partition",
      ],
      challengeTargetSummary:
        "Disconnect network regions (P) and test both CP and AP behaviors",
      challengeValidationKey: "cap-partition-tradeoff",
    },
    guidedSteps: [
      {
        id: "cap-step-1",
        title: "Verify Healthy C+A Baseline (No Partition)",
        instruction:
          "Inspect the initial state before disconnecting regions (`LINK HEALTHY (NO P)`), noting Active Mode: `C+A (No Partition)`.",
        recommendedAction:
          "Toggle between `CP` and `AP` while the link is still healthy and read the Core Principle banner.",
        observationPrompt:
          "Notice that while the network is unpartitioned, both `US-East` and `EU-West` remain synced and writable—CAP forces no trade-off between C and A until a partition happens.",
      },
      {
        id: "cap-step-2",
        title: "Inject Network Partition (P) and Test CP",
        instruction:
          "Click `Disconnect Network Regions (Inject Partition P)` with `CP — Preserve Consistency` selected.",
        recommendedAction:
          "Inject Partition P and inspect `EU-West (Minority · 1 node)`, `writeOutcomeOnMinority`, and `readConsistency`.",
        observationPrompt:
          "Notice `EU-West` transitions to `503 Blocked`—it refuses minority writes to prevent split-brain, preserving linearizability (`CP`).",
      },
      {
        id: "cap-step-3",
        title: "Switch to AP Under Active Partition",
        instruction:
          "While `PARTITION P ACTIVE` remains enabled, click `AP — Preserve Availability` and compare the minority region's behavior.",
        recommendedAction:
          "Select `AP — Preserve Availability` and observe `EU-West` switch from `503 Blocked` to `Divergent Write`.",
        observationPrompt:
          "Observe how `EU-West` stays available by accepting local `v2'` writes, creating split-brain divergence with `US-East` (`v2`) that must be reconciled after healing.",
      },
    ],
    experiments: [
      {
        id: "cap-exp-healthy-vs-partitioned",
        title: "Healthy C+A vs. Partitioned CP/AP",
        hypothesis:
          "Toggling `CP` vs. `AP` while `LINK HEALTHY (NO P)` keeps `Active Mode: C+A (No Partition)` on both regions, whereas the split only forces `503 Blocked` vs. `Divergent Write` once `PARTITION P ACTIVE` is triggered.",
        controlsToAdjust: [
          "Toggle CP vs. AP while Link Healthy",
          "Click Disconnect Network Regions (Inject Partition P) -> compare CP vs. AP",
        ],
        expectedObservation:
          "Only under `PARTITION P ACTIVE` do `writeOutcomeOnMinority` and `EU-West` diverge between `503 Blocked` and `Divergent Write`.",
        takeaway:
          "CAP never forces you to sacrifice Consistency or Availability when the network is healthy—the trade-off exists exclusively during partitions.",
      },
      {
        id: "cap-exp-majority-vs-minority",
        title: "Asymmetric Availability in Majority vs. Minority Quorums",
        hypothesis:
          "Under `CP` during a partition of a 3-node cluster (`2` in US-East, `1` in EU-West), `US-East` continues serving writes while only `EU-West` blocks.",
        controlsToAdjust: [
          "Inject Partition P -> select CP — Preserve Consistency",
          "Compare US-East (Majority · 2 nodes) vs. EU-West (Minority · 1 node)",
        ],
        expectedObservation:
          "`US-East` shows `Write OK` (quorum `2/3` reachable), while `EU-West` shows `503 Blocked`—which still violates strict CAP Availability because a non-failing node in EU-West returned an error.",
        takeaway:
          "Even when a majority quorum stays online, a CP system is not 'CAP-Available' because minority non-failing nodes must reject requests.",
      },
    ],
    challenge: {
      id: "cap-challenge-partition-tradeoff",
      title: "Exercise Both Sides of CAP Under Partition",
      prompt:
        "Disconnect the network regions to inject partition `P`, then test both `CP — Preserve Consistency` and `AP — Preserve Availability` while the partition is active.",
      hints: [
        "Click `Disconnect Network Regions (Inject Partition P)` so the status badge reads `PARTITION P ACTIVE`.",
        "Click both `CP — Preserve Consistency` and `AP — Preserve Availability` while partitioned until both checkmarks (`✓`) appear.",
      ],
      successMessage:
        "CAP trade-off verified! You tested both CP minority fencing and AP divergent availability under an active network partition.",
    },
    nodeExplanations: [
      {
        nodeId: "us-east-majority",
        label: "US-East (Majority · 2 nodes)",
        role: "Holds 2 of 3 cluster nodes (quorum majority), allowing consensus progress even when isolated from EU-West.",
        healthyBehavior:
          "Replicates writes synchronously or via quorum to EU-West so both C and A hold across regions (`C+A`).",
        failureMode:
          "Under an AP partition, accepts writes (`v2`) unaware of concurrent conflicting updates (`v2'`) happening in EU-West.",
        tuningTip:
          "Place odd numbers of consensus voters (e.g., 3 or 5) across 3 availability zones or regions so one region loss still leaves a writable majority.",
      },
      {
        nodeId: "eu-west-minority",
        label: "EU-West (Minority · 1 node)",
        role: "Holds 1 of 3 cluster nodes; becomes the isolated minority side when the cross-region link fails.",
        healthyBehavior:
          "Stays synced with US-East while connected, serving consistent reads and participating in commits.",
        failureMode:
          "Under CP partition, returns `503 Blocked` to avoid split-brain; under AP partition, accepts local writes (`v2'`) causing state divergence.",
        tuningTip:
          "Route minority-region clients to the majority region for CP writes, or choose AP/CRDT data models only where merge semantics are well-defined.",
      },
    ],
    quiz: [
      {
        id: "cap-q1",
        conceptTag: "pick-two-myth",
        question:
          "Why do distributed systems researchers warn against saying 'CAP lets you pick any two of Consistency, Availability, and Partition Tolerance (such as CA)'?",
        options: [
          {
            id: "a",
            text: "Because network partitions (`P`) are involuntary faults rather than an optional mode you can disable—so whenever a partition occurs, you must choose between C and A.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because no database can ever be both Consistent and Available even when the network is completely healthy.",
            whyWrong: "When there is no partition, healthy distributed systems can satisfy both linearizable C and A.",
          },
          {
            id: "c",
            text: "Because CAP only applies to single-node SQLite files on one laptop.",
            whyWrong: "CAP applies to distributed, replicated shared-data systems communicating over an asynchronous network.",
          },
          {
            id: "d",
            text: "Because 'P' in CAP stands for Persistence on SSDs rather than Partition Tolerance.",
            whyWrong: "P stands for Partition Tolerance—continuing to operate despite arbitrary message loss/delays between nodes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Gilbert and Lynch's formalization proves that in an asynchronous network that can drop messages (P), no algorithm can guarantee both linearizability (C) and total availability (A) *when a partition occurs*.",
      },
      {
        id: "cap-q2",
        conceptTag: "cap-c-meaning",
        question:
          "In the CAP Theorem, what does Consistency (`C`) strictly refer to?",
        options: [
          {
            id: "a",
            text: "Linearizability (atomic consistency): every read returns the value of the most recent completed write (or a newer concurrent write), behaving like a single shared copy.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "SQL foreign-key and `CHECK` constraint validation (ACID Consistency).",
            whyWrong: "ACID 'C' refers to application/schema invariants, which is distinct from CAP's linearizability.",
          },
          {
            id: "c",
            text: "Ensuring every shard holds the exact same number of bytes on disk.",
            whyWrong: "Data balance is partitioning skew, not CAP consistency.",
          },
          {
            id: "d",
            text: "Eventual convergence after 30 minutes of quiescence.",
            whyWrong: "Eventual convergence is eventual consistency, which AP systems provide—not CAP's linearizability.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Confusing ACID Consistency with CAP Linearizability is a common pitfall; CAP 'C' means single-copy atomic read/write ordering.",
      },
      {
        id: "cap-q3",
        conceptTag: "cp-behavior",
        question:
          "During a network partition separating `EU-West (1 node)` from `US-East (2 nodes)`, a CP store like etcd receives a write request at `EU-West`. What must it do?",
        options: [
          {
            id: "a",
            text: "Reject or error the request (`503 Blocked`) because `EU-West` cannot reach a majority quorum to linearize the write.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Commit the write locally on `EU-West` anyway and reconcile later.",
            whyWrong: "Committing on an isolated minority violates linearizability if US-East simultaneously reads old state or writes a conflicting value—that is AP behavior.",
          },
          {
            id: "c",
            text: "Delete the key from `US-East` so neither side has stale data.",
            whyWrong: "Partitioned nodes cannot instruct the isolated majority to delete keys across a broken link.",
          },
          {
            id: "d",
            text: "Disable `P` temporarily so the packets jump across the disconnected link.",
            whyWrong: "Software cannot disable physical link outages.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "CP systems fence the minority side from accepting writes or linearizable reads so that the majority side maintains a single uncorrupted timeline.",
      },
      {
        id: "cap-q4",
        conceptTag: "ap-behavior",
        question:
          "What is the unavoidable cost of choosing `AP` when `US-East` and `EU-West` are partitioned?",
        options: [
          {
            id: "a",
            text: "Both sides accept writes independently (`v2` vs. `v2'`), creating divergent split-brain replicas and stale reads until conflict resolution runs after healing.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Both sides refuse all client requests until an operator restarts the routers.",
            whyWrong: "Refusing requests on failure is CP, not AP.",
          },
          {
            id: "c",
            text: "Write latency increases by 10x because every write waits for the unreachable region.",
            whyWrong: "AP responds immediately using reachable local nodes rather than waiting across the broken link.",
          },
          {
            id: "d",
            text: "Linearizability is preserved automatically on both sides despite divergent writes.",
            whyWrong: "Divergent concurrent timelines directly violate linearizability.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "AP maximizes uptime during splits, meaning applications must tolerate stale reads and reconcile conflicting updates via LWW, vector clocks, or CRDTs.",
      },
      {
        id: "cap-q5",
        conceptTag: "real-world-nuance",
        question:
          "Even when a network link is healthy (no partition), why might a database engineer *still* choose weak/eventual consistency over linearizability?",
        options: [
          {
            id: "a",
            text: "For lower normal-operation latency (avoiding cross-region quorum RTT)—the exact gap that the PACELC theorem explains beyond CAP.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because CAP forbids linearizability in unpartitioned networks.",
            whyWrong: "CAP permits both C and A when no partition exists; the non-partition trade-off is latency vs. consistency (PACELC).",
          },
          {
            id: "c",
            text: "Because linearizable databases cannot run over HTTPS.",
            whyWrong: "Transport encryption is orthogonal to consensus consistency.",
          },
          {
            id: "d",
            text: "Because eventual consistency consumes zero disk space.",
            whyWrong: "Replicas still store full datasets (and sometimes tombstones/version vectors).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "CAP focuses solely on availability vs. consistency during partitions; in healthy networks, teams frequently trade consistency for *latency*, which motivates PACELC.",
      },
    ],
    realWorldUseCases: [
      {
        system: "etcd / ZooKeeper (CP Coordination Store)",
        scenario:
          "Stores Kubernetes cluster state, leader leases, and distributed locks where two nodes thinking they hold the same lock would corrupt data.",
        whyItFits:
          "Sacrificing minority availability (`503 Blocked`) during a partition guarantees linearizable leader leases and prevents split-brain.",
      },
      {
        system: "Shopping Cart / Social Like Counters (AP Availability)",
        scenario:
          "Allows users in disconnected edge regions to keep adding items to carts or liking posts even when cross-region links flap.",
        whyItFits:
          "Using AP availability with CRDTs or set-union merges lets both sides stay writable and reconcile cleanly after healing.",
      },
    ],
    tradeOffs: {
      pros: [
        "CP prevents split-brain anomalies and preserves single-copy linearizability for financial balances, inventory locks, and metadata.",
        "AP keeps services writable and responsive on both sides of a network split for high-uptime user experiences.",
      ],
      cons: [
        "CP refuses requests on isolated minority nodes even though those nodes are otherwise healthy.",
        "AP exposes users to stale reads and conflicting writes that require explicit merge semantics (CRDTs, LWW, or manual resolution).",
      ],
      useWhen:
        "Choosing CP for correctness-critical coordination/ledgers vs. AP for partition-resilient counters, carts, or telemetry.",
      avoidWhen:
        "Treating CAP as a static 'CA vs CP vs AP' checkbox—real systems sit on a tunable per-operation spectrum and must also consider healthy-mode latency (PACELC).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational CAP state machine approximation—not a real Raft/Paxos or Dynamo gossip implementation—abstracting a 3-node split into a 2-node majority and 1-node minority.",
        "Models binary partition state (`connected` vs. `partitioned`) rather than asymmetric one-way packet loss or fluctuating link jitter.",
      ],
      limitations: [
        "Does not simulate post-partition anti-entropy repair, Merkle trees, or CRDT conflict merge execution.",
        "Does not distinguish serializability from linearizability or model read-only stale-read leases.",
      ],
      disclaimer:
        "Educational approximation only; real systems often offer tunable consistency per request (e.g., Cassandra `LOCAL_QUORUM` vs `ONE`, MongoDB `writeConcern`).",
    },
    glossaryTermIds: ["cap-theorem", "pacelc-theorem", "eventual-consistency"],
    references: [
      {
        id: "ref-gilbert-lynch-cap",
        title: "Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services",
        source: "Seth Gilbert and Nancy Lynch, ACM SIGACT News 33(2) (2002)",
        kind: "paper",
        note: "Formal proof of CAP defining atomic consistency (linearizability), total availability, and network partitions.",
      },
      {
        id: "ref-kleppmann-cap-critique",
        title: "A Critique of the CAP Theorem",
        source: "Martin Kleppmann, arXiv:1509.05393 (2015)",
        kind: "paper",
        note: "Clarifies why 'pick two of three' is misleading and distinguishes CAP linearizability from practical latency trade-offs.",
      },
    ],
  },

  // =========================================================================
  // 45. PACELC Theorem
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-45-pacelc-theorem",
    slug: "pacelc-theorem",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 45,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t6-44-cap-theorem"],
    tags: ["pacelc-theorem", "latency", "consistency", "spanner", "dynamodb"],
    title: "PACELC Theorem",
    subtitle: "Why distributed databases trade Consistency for Latency even when no network partition exists",
    summary:
      "Go beyond CAP with Daniel Abadi's PACELC theorem: examine how systems like DynamoDB and Cassandra (`PA/EL`) optimize healthy-mode latency while Spanner and CockroachDB (`PC/EC`) pay quorum RTT for strong consistency.",
    learningObjectives: [
      "Read and classify the two halves of PACELC: `if Partition (P) -> A vs. C; Else (E) -> L vs. C`.",
      "Explain why CAP misses the everyday 99.9% healthy-network design choice between low Latency (`L`) and strong Consistency (`C`).",
      "Map real distributed databases (`PA/EL`, `PC/EC`, `PA/EC`, `PC/EL`) to their operational latency tiers and read consistency guarantees.",
    ],
    theorySections: [
      {
        id: "pacelc-why-cap-incomplete",
        heading: "What CAP Leaves Out: The 'Else (E)' Normal-Operation Trade-Off",
        summary:
          "Network partitions are rare, yet replication creates a constant everyday tension between cross-node RTT latency and strong consistency.",
        body: "CAP only describes what happens *during a partition (`P`)*. Yet in production, networks are healthy 99.9%+ of the time. In 2012, Daniel Abadi formulated **PACELC** to capture the complete design space: **If there is a Partition (`P`), how does the system trade off Availability (`A`) and Consistency (`C`); Else (`E`), when the network is running normally, how does it trade off Latency (`L`) and Consistency (`C`)?** Even with zero partitions, replicating every write synchronously across availability zones or continents imposes physical speed-of-light RTT delays (`E → C`), whereas acknowledging locally and replicating asynchronously yields low latency (`E → L`) at the cost of temporary staleness.",
        keyPoints: [
          "PACELC separates rare partition behavior (`P → A | C`) from everyday healthy-network behavior (`E → L | C`).",
          "Replicating synchronously for strong consistency (`E → C`) adds cross-AZ or cross-region RTT to normal writes and/or reads.",
          "Returning immediately from one local node (`E → L`) cuts latency dramatically but allows async lag between replicas.",
        ],
      },
      {
        id: "pacelc-archetypes",
        heading: "PA/EL vs. PC/EC vs. Hybrid Profiles (PA/EC, PC/EL)",
        summary:
          "Most real databases cluster into PA/EL (Dynamo-style) or PC/EC (Spanner-style), though tunable stores span PA/EC and PC/EL combinations.",
        body: "**PA/EL** systems (such as Amazon DynamoDB in default eventual mode and Apache Cassandra with `ONE` consistency) optimize for uptime during partitions (`P → A`) and ultra-low local latency during healthy operation (`E → L`). **PC/EC** systems (such as Google Spanner, CockroachDB, and etcd) enforce strict linearizability in both regimes: they pay consensus quorum RTT on every write (`E → C`) and block minority partitions (`P → C`). Hybrid configurations also exist: **PA/EC** (e.g., MongoDB with majority write concern or Yahoo PNUTS) favors strong consistency when healthy (`E → C`) yet can fall back to local availability under certain splits (`P → A`), while **PC/EL** prioritizes consistency during splits but optimizes read latency in normal operation.",
        keyPoints: [
          "PA/EL: Lowest normal latency and maximum partition uptime, at the cost of stale reads and conflict resolution.",
          "PC/EC: Linearizable guarantees across both healthy and partitioned states, paying consensus RTT and minority unavailability.",
          "Many modern cloud databases expose per-query consistency flags (`StrongRead` vs. `EventualRead`), letting one platform behave as `PA/EL` for feeds and `PC/EC` for billing.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "pacelc-theorem",
      stepLabels: [
        "Inspect PA/EL (Dynamo-style)",
        "Toggle Normal Operation (Else)",
        "Select PC/EC Consistency Mode",
      ],
      challengeTargetSummary:
        "Inspect PA/EL then configure PC/EC in Healthy (Else) mode",
      challengeValidationKey: "pacelc-classification",
    },
    guidedSteps: [
      {
        id: "pacelc-step-1",
        title: "Inspect the PA/EL Default Archetype",
        instruction:
          "Review the default configuration (`Healthy (Else)`, `If Partition -> A`, `Else Normal -> L`) showing `Classification: PA/EL`.",
        recommendedAction:
          "Check the Latency Tier, Read Consistency, and Real-World Match (`Amazon DynamoDB (eventual mode), Apache Cassandra`), then briefly toggle `Partitioned (P)` and back to `Healthy (Else)`.",
        observationPrompt:
          "Notice how `PA/EL` chooses low local latency when healthy and preserves availability if partitioned—at the expense of potential stale reads.",
      },
      {
        id: "pacelc-step-2",
        title: "Verify Normal Operation (Else) Latency vs. Consistency",
        instruction:
          "Ensure Network State is `Healthy (Else)` and toggle `Else Normal (E →)` between `L — Low Latency` and `C — Strong Consistency`.",
        recommendedAction:
          "Compare `Latency Tier` and `Read Consistency` between `E → L` and `E → C` while Network State stays `Healthy (Else)`.",
        observationPrompt:
          "Observe that even with zero network partitions, switching `E → L` to `E → C` trades fast local response times for cross-node quorum coordination.",
      },
      {
        id: "pacelc-step-3",
        title: "Configure PC/EC in Healthy (Else) Mode",
        instruction:
          "Set `If Partition (P →)` to `C (Consistency)` and `Else Normal (E →)` to `C — Strong Consistency` while Network State is `Healthy (Else)`.",
        recommendedAction:
          "Verify `PACELC Profile: PC/EC`, highlighted `PC/EC Archetype (Spanner / CockroachDB)`, and challenge completion.",
        observationPrompt:
          "Notice that `PC/EC` prioritizes linearizability in both regimes—paying consensus RTT during healthy operation and fencing minorities during partitions.",
      },
    ],
    experiments: [
      {
        id: "pacelc-exp-hybrids",
        title: "Exploring PA/EC and PC/EL Hybrids",
        hypothesis:
          "Combining `P → A` with `E → C` produces `PA/EC` (strong consistency during normal health, availability fallback during splits), showing the two axes are independent.",
        controlsToAdjust: [
          "Network State -> Healthy (Else)",
          "If Partition (P ->) -> A vs. C",
          "Else Normal (E ->) -> L vs. C",
        ],
        expectedObservation:
          "The Real-World Match updates across all four quadrants (`PA/EL`, `PC/EC`, `PA/EC`, `PC/EL`), highlighting different latency tiers and consistency modes.",
        takeaway:
          "A system's partition policy does not strictly force its normal-operation latency policy—though most products align around PA/EL or PC/EC.",
      },
      {
        id: "pacelc-exp-normal-latency",
        title: "Quantifying the Healthy-Mode Latency Penalty",
        hypothesis:
          "Switching `Else Normal (E →)` from `L` to `C` while keeping `Network State = Healthy (Else)` changes the Latency Tier even though no partition exists.",
        controlsToAdjust: [
          "Network State -> Healthy (Else)",
          "Else Normal (E ->) -> toggle L vs. C",
        ],
        expectedObservation:
          "`E → L` serves fast local acknowledgments, whereas `E → C` incurs cross-AZ/region quorum RTT to guarantee fresh linearizable reads.",
        takeaway:
          "Because partitions are rare, the `E → L vs. C` axis governs your everyday p95/p99 latency budget.",
      },
    ],
    challenge: {
      id: "pacelc-challenge-classification",
      title: "Compare PA/EL and PC/EC Profiles",
      prompt:
        "Inspect the `PA/EL` archetype first, then configure `PC/EC` (`If Partition -> C` and `Else Normal -> C`) while Network State is set to `Healthy (Else)`.",
      hints: [
        "Make sure `Healthy (Else)` is selected under Network State.",
        "Set `If Partition (P ->)` to `C (Consistency)` and `Else Normal (E ->)` to `C — Strong Consistency`.",
      ],
      successMessage:
        "PACELC classification mastered! You contrasted Dynamo-style PA/EL latency optimization against Spanner-style PC/EC consistency.",
    },
    nodeExplanations: [
      {
        nodeId: "pacelc-healthy-path",
        label: "Normal Operation Path (`E` — Else)",
        role: "Determines everyday request execution when all regions/zones are reachable: either fast local ack (`L`) or cross-node quorum coordination (`C`).",
        healthyBehavior:
          "Controls your baseline p50/p95 write and read latency across 99.9% of operational uptime.",
        failureMode:
          "Choosing `E → C` across distant geographic regions inflates every write by WAN RTT; choosing `E → L` permits replication lag staleness.",
        tuningTip:
          "Co-locate consensus replicas within low-RTT regions (<2 ms across AZs) if using `PC/EC`, or offer opt-in strong reads only on critical endpoints.",
      },
      {
        nodeId: "pacelc-partition-path",
        label: "Partition Fallback Path (`P` — If Partition)",
        role: "Governs behavior during the rare moments when network links break between replicas: reject minority (`C`) or stay writable (`A`).",
        healthyBehavior:
          "Remains dormant while network links are healthy, ensuring normal-path SLOs govern throughput.",
        failureMode:
          "Misaligned `P` choice either causes unexpected regional downtime (`P → C`) or silent conflicting writes (`P → A`).",
        tuningTip:
          "Document explicit per-service SLAs for both regimes so product teams know whether an endpoint prefers errors or stale/conflicting data during a split.",
      },
    ],
    quiz: [
      {
        id: "pacelc-q1",
        conceptTag: "pacelc-motivation",
        question:
          "Why did Daniel Abadi propose the PACELC theorem as an extension to CAP?",
        options: [
          {
            id: "a",
            text: "CAP says nothing about latency vs. consistency during normal, unpartitioned network operation (`Else`), which represents >99% of system runtime.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "CAP proved that latency cannot be measured in milliseconds.",
            whyWrong: "CAP deals with feasibility under asynchronous message loss, not measurement units.",
          },
          {
            id: "c",
            text: "PACELC replaces partition tolerance with relational foreign keys.",
            whyWrong: "PACELC preserves CAP's partition trade-off (`PA` or `PC`) and adds `EL` vs `EC`.",
          },
          {
            id: "d",
            text: "PACELC proves that cross-region synchronous writes have zero latency overhead.",
            whyWrong: "PACELC specifically highlights that `E → C` pays cross-node replication latency.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Even if a network never partitions all week, replication still forces a choice between paying synchronous coordination RTT (`EC`) and serving fast local async responses (`EL`).",
      },
      {
        id: "pacelc-q2",
        conceptTag: "pa-el-mapping",
        question:
          "Which system profile corresponds to `PA/EL`?",
        options: [
          {
            id: "a",
            text: "Amazon DynamoDB (eventual consistency mode) and Apache Cassandra (with low quorum like `ONE`): available during partitions and low-latency when healthy.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Google Spanner and CockroachDB: linearizable quorum coordination in both partitioned and healthy modes.",
            whyWrong: "Spanner and CockroachDB are classic `PC/EC` systems.",
          },
          {
            id: "c",
            text: "A single-node un-replicated SQLite database on one disk.",
            whyWrong: "Single-node databases do not undergo inter-node replication trade-offs.",
          },
          {
            id: "d",
            text: "etcd enforcing Raft majority quorum on every read and write.",
            whyWrong: "etcd is `PC/EC` (linearizable Raft quorum).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Dynamo-inspired stores prioritize low local response latency in normal operation (`EL`) and availability during splits (`PA`).",
      },
      {
        id: "pacelc-q3",
        conceptTag: "pc-ec-mapping",
        question:
          "What price does a `PC/EC` database such as CockroachDB or Google Spanner pay during completely healthy network operation (`Else`)?",
        options: [
          {
            id: "a",
            text: "Every write (and linearizable read) incurs consensus/quorum network RTT across replicas instead of returning after touching just one local node.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It must reject 50% of writes even when zero partitions exist.",
            whyWrong: "Healthy `PC/EC` systems remain available (`C+A`); the penalty is latency (`L`), not errors.",
          },
          {
            id: "c",
            text: "It cannot support SQL transactions or indexes.",
            whyWrong: "Spanner and CockroachDB specialize in distributed ACID SQL transactions.",
          },
          {
            id: "d",
            text: "It loses committed writes whenever any replica restarts cleanly.",
            whyWrong: "Consensus quorums persist committed writes across a majority of nodes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Physics (speed of light in fiber) dictates that coordinating a quorum across availability zones or regions takes extra milliseconds on the critical write path.",
      },
      {
        id: "pacelc-q4",
        conceptTag: "tunable-pacelc",
        question:
          "Suppose a multi-region store lets callers pass `consistency=STRONG` on billing writes (`PC/EC`) and `consistency=EVENTUAL` on view counters (`PA/EL`). What does this show?",
        options: [
          {
            id: "a",
            text: "PACELC classifications often describe *per-operation configuration modes* rather than rigid all-or-nothing hardware limits.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "View counters automatically become linearizable without paying network latency.",
            whyWrong: "`EVENTUAL` reads still risk staleness in exchange for lower latency.",
          },
          {
            id: "c",
            text: "The PACELC theorem is false whenever APIs take query flags.",
            whyWrong: "Each individual operation mode still obeys PACELC's trade-off between `L` and `C` (and `A` vs `C`).",
          },
          {
            id: "d",
            text: "Billing writes stop using replication entirely.",
            whyWrong: "Strong writes rely *more* heavily on synchronous quorum replication, not less.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Modern distributed databases let engineers choose `PC/EC` where invariants matter and `PA/EL` where latency and uptime matter most.",
      },
      {
        id: "pacelc-q5",
        conceptTag: "pa-ec-example",
        question:
          "What does the classification `PA/EC` mean?",
        options: [
          {
            id: "a",
            text: "During a partition, choose Availability (`P → A`); during normal healthy operation, choose strong Consistency over minimum latency (`E → C`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "During a partition, shut down all nodes (`P → A`); during normal operation, ignore durability.",
            whyWrong: "`A` means Availability (staying writable/readable), not shutting down.",
          },
          {
            id: "c",
            text: "Partition tolerance is disabled during normal operation.",
            whyWrong: "P and E are mutually exclusive condition branches ('If Partition' vs 'Else Normal').",
          },
          {
            id: "d",
            text: "Latency is always lower than `PA/EL`.",
            whyWrong: "`EC` pays consistency coordination latency in normal operation, making it slower than `EL`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Reading PACELC left-to-right: `P[A|C] / E[L|C]`. Thus `PA/EC` means Partition->Availability, Else->Consistency.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Google Spanner (`PC/EC`)",
        scenario:
          "Provides globally distributed externally consistent transactions across continents using Paxos quorums and TrueTime synchronized clocks.",
        whyItFits:
          "Accepts cross-region/cross-AZ commit latency (`E → C`) and minority blocking (`P → C`) so financial and ads ledgers never observe anomalies.",
      },
      {
        system: "Apache Cassandra (`PA/EL` by default, tunable)",
        scenario:
          "High-ingest time-series and user-activity stores operating across multiple data centers with local `ONE` or `LOCAL_QUORUM` tuning.",
        whyItFits:
          "Optimizes fast local acknowledgments (`E → L`) and continuous write availability (`P → A`) for high-throughput telemetry.",
      },
    ],
    tradeOffs: {
      pros: [
        "Frames real-world database trade-offs accurately by capturing normal-operation latency vs. consistency (`E → L | C`).",
        "Helps architects match per-endpoint latency budgets against correctness requirements rather than over-paying quorum RTT globally.",
      ],
      cons: [
        "Real engines expose nuanced middle grounds (e.g., bounded staleness, causal consistency, read-your-own-writes) beyond binary `L` vs. `C`.",
        "Tunable multi-mode clusters require engineers to explicitly configure per-query read/write concerns correctly.",
      ],
      useWhen:
        "Evaluating distributed storage engines or tuning per-operation consistency flags across normal and degraded network conditions.",
      avoidWhen:
        "Assuming a single label (`PA/EL` or `PC/EC`) captures every configuration knob of a tunable database without checking write/read quorum settings.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational PACELC classification evaluator—not a real distributed consensus simulator—mapping `[P→A|C, E→L|C]` toggles to qualitative latency tiers and real-world archetypes.",
        "Treats `Else` consistency vs. latency as a binary choice rather than continuous bounded staleness.",
      ],
      limitations: [
        "Does not simulate TrueTime clock uncertainty intervals, Paxos/Raft heartbeats, or tail-latency percentiles in milliseconds.",
        "Real systems like MongoDB or DynamoDB can shift quadrants depending on client `readConcern`/`writeConcern` or `ConsistentRead` flags.",
      ],
      disclaimer:
        "Educational approximation only; always inspect actual client consistency flags and cross-AZ/cross-region RTT benchmarks on target engines.",
    },
    glossaryTermIds: ["pacelc-theorem", "cap-theorem", "tail-latency"],
    references: [
      {
        id: "ref-abadi-pacelc",
        title: "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story",
        source: "Daniel J. Abadi, IEEE Computer 45(2):37–42 (2012)",
        kind: "paper",
        note: "Introduces the PACELC formulation and classifies Dynamo, Cassandra, PNUTS, and Megastore/Spanner-like architectures.",
      },
      {
        id: "ref-spanner-osdi",
        title: "Spanner: Google's Globally-Distributed Database",
        source: "Corbett et al., OSDI (2012)",
        kind: "paper",
        note: "Classic PC/EC design leveraging Paxos quorums and TrueTime for external consistency.",
      },
    ],
  },

  // =========================================================================
  // 46. Strong vs Eventual Consistency (Distinguishing Stale Reads vs Data Loss)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-46-strong-vs-eventual-consistency",
    slug: "strong-vs-eventual-consistency",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 46,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    prerequisites: ["t6-44-cap-theorem"],
    tags: ["consistency", "eventual-consistency", "stale-reads", "data-loss", "ryow"],
    title: "Strong vs Eventual Consistency",
    subtitle: "Distinguishing temporary stale reads from permanent data loss—and enforcing Read-Your-Own-Writes",
    summary:
      "Use a deterministic primary-replica cluster clock to separate temporary `stale_replica_lag` reads (which heal as time advances) from `permanent_data_loss` (when an async primary crashes before replicating), then eliminate session staleness with Sync replication or Read-Your-Own-Writes.",
    learningObjectives: [
      "Explicitly distinguish temporary **stale reads** (eventual consistency convergence after `replicaLagMs`) from **permanent data loss** (unreplicated primary crash under async mode).",
      "Measure the write-latency vs. durability/freshness trade-off between `ASYNC` and `SYNC` primary-replica replication.",
      "Apply **Session Read-Your-Own-Writes (RYOW)** version pinning to route post-write reads to the primary only when a replica lags behind the user's own session version.",
    ],
    theorySections: [
      {
        id: "cons-stale-vs-loss",
        heading: "Temporary Stale Reads vs. Permanent Data Loss",
        summary:
          "Eventual consistency means replicas converge once lag drains; permanent data loss only occurs if un-replicated primary state is destroyed.",
        body: "Learners frequently confuse **eventual consistency** with **data loss**, yet they are fundamentally different phenomena. When a write commits on a primary under **asynchronous (`ASYNC`) replication** with `replicaLagMs = 150`, the write is safely queued for delivery. Reading from the replica at `t + 10 ms` returns **`stale_replica_lag`** (an older value)—this is *temporary staleness*, not lost data: advancing `SimClock` past `150 ms` drains the replication queue and the replica converges to the latest version (`fresh`). **Permanent data loss (`permanent_data_loss`)** happens only if the primary crashes *while* acknowledged writes are still sitting in the unreplicated async queue (or if a disconnected async primary is permanently lost before shipping WAL). Under **synchronous (`SYNC`) replication**, the primary waits for the replica before returning success, preventing both stale reads and single-node crash data loss—at the cost of higher write latency and blocking writes if the replica is partitioned.",
        keyPoints: [
          "Temporary Stale Read (`stale_replica_lag`): data exists safely on primary and converges on replicas once `SimClock >= commitTime + replicaLagMs`.",
          "Permanent Data Loss (`permanent_data_loss`): primary crashes while `Pending Async Queue > 0`, permanently losing acknowledged async writes.",
          "`SYNC` mode eliminates the unreplicated async window (`Pending Async Queue = 0`) and guarantees fresh replica reads, but stalls writes when regions disconnect.",
        ],
      },
      {
        id: "cons-ryow-and-models",
        heading: "Consistency Spectrum and Session Read-Your-Own-Writes (RYOW)",
        summary:
          "Between raw eventual consistency and global linearizability sit practical session guarantees like Read-Your-Own-Writes and monotonic reads.",
        body: "Waiting for global `SYNC` replication on every write can add hundreds of milliseconds across regions. A common middle ground is **Read-Your-Own-Writes (RYOW)** consistency: when a user updates `user:42:balance`, the client or session cookie records the returned `Session Version` (`v1`, `v2`, ...). On subsequent reads, if the chosen replica's applied version is older than `Session Version`, the router automatically pins that read to `primary` (`primary (RYOW session pin)`), returning `fresh` data immediately while other users continue reading cheaply from fast replicas.",
        keyPoints: [
          "Strong / Linearizable consistency: every reader sees the newest completed write globally.",
          "Read-Your-Own-Writes (RYOW): a writer always sees their own updates, even if other users briefly observe eventual consistency.",
          "Monotonic reads: pinning a user to a specific replica or checking version floors prevents time from appearing to move backward across refreshes.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "strong-vs-eventual-consistency",
      stepLabels: [
        "Trigger Stale Replica Read",
        "Contrast Crash Data Loss",
        "Enable Read-Your-Own-Writes / Sync",
      ],
      challengeTargetSummary:
        "Observe a temporary stale_replica_lag read under async lag, then achieve a fresh read via Read-Your-Own-Writes or Sync",
      challengeValidationKey: "consistency-stale-vs-loss",
    },
    guidedSteps: [
      {
        id: "cons-step-1",
        title: "Trigger and Heal a Temporary Stale Replica Read",
        instruction:
          "In default `ASYNC` mode with `150ms` Replica Lag, click `Write Key (user:42:balance)` and immediately click `Read From Replica`.",
        recommendedAction:
          "Observe `Stale Read (Temporary Lag)`, then click `Advance Time (+200ms)` and `Read From Replica` again.",
        observationPrompt:
          "Notice that before `+200ms`, the replica returned an older version (`stale_replica_lag`), and after `SimClock` passed `150 ms`, the pending queue drained and the replica converged to `Fresh Read`—proving no data was lost.",
      },
      {
        id: "cons-step-2",
        title: "Contrast Temporary Lag With Permanent Crash Data Loss",
        instruction:
          "Perform another `Write Key` in `ASYNC` mode (`150ms` lag) so `Pending Async Queue` shows `1 write(s)`, then immediately click `Crash Primary` and `Read From Replica`.",
        recommendedAction:
          "Click `Write Key`, click `Crash Primary` before advancing time, then click `Read From Replica` and `Reset` afterward.",
        observationPrompt:
          "Observe `Lost Writes (Crash)` increment and the diagnosis switch to `Permanent Data Loss (Unreplicated Crash)`—unlike temporary lag, advancing time can never recover writes lost before replication.",
      },
      {
        id: "cons-step-3",
        title: "Eliminate Stale Reads via RYOW or Sync Mode",
        instruction:
          "After clicking `Reset`, either toggle `Session Read-Your-Own-Writes: ON` (in `ASYNC` mode) OR switch Mode to `SYNC`, then `Write Key` and `Read From Replica` immediately.",
        recommendedAction:
          "Enable `Session Read-Your-Own-Writes: ON` (or `SYNC`), click `Write Key`, and immediately click `Read From Replica`.",
        observationPrompt:
          "Observe `Fresh Read` right after writing—either via `primary (RYOW session pin)` keeping async write speed or via `SYNC` replication updating the replica inline.",
      },
    ],
    experiments: [
      {
        id: "cons-exp-sync-partition-block",
        title: "Sync Durability vs. Partition Availability",
        hypothesis:
          "Switching to `SYNC` mode and clicking `Disconnect Network Regions` will cause `Write Key` to fail/reject because the primary cannot obtain synchronous acknowledgment across the broken link.",
        controlsToAdjust: [
          "Click Reset -> Mode -> SYNC",
          "Click Disconnect Network Regions -> click Write Key",
        ],
        expectedObservation:
          "Latest Write Outcome rejects the write under `SYNC` + partition (CP behavior), whereas `ASYNC` + partition keeps accepting primary writes while queuing them.",
        takeaway:
          "Synchronous replication prevents both stale reads and crash data loss, at the direct cost of write availability when replicas disconnect.",
      },
      {
        id: "cons-exp-ryow-vs-sync-latency",
        title: "RYOW vs. Global Sync Write Latency",
        hypothesis:
          "With `Replica Lag = 500ms`, `ASYNC` + `Session Read-Your-Own-Writes: ON` keeps `modeledWriteLatencyMs` low while still delivering a `Fresh Read` to the writing session.",
        controlsToAdjust: [
          "Click Reset -> Mode -> ASYNC -> Replica Lag -> 500ms",
          "Session Read-Your-Own-Writes -> ON -> Write Key -> Read From Replica",
        ],
        expectedObservation:
          "Write returns quickly in `ASYNC` mode, and `Read From Replica` detects `Session Version > replicaVersion`, transparently routing to `primary (RYOW session pin)` for a `Fresh Read`.",
        takeaway:
          "RYOW gives the writer the illusion of strong consistency without paying synchronous cross-region RTT on every write.",
      },
    ],
    challenge: {
      id: "cons-challenge-stale-vs-loss",
      title: "Observe Stale Lag, Then Guarantee a Fresh Read",
      prompt:
        "First observe a temporary `Stale Read (Temporary Lag)` in `ASYNC` mode (`>= 150ms` lag), then achieve a `Fresh Read` immediately after writing by enabling `Session Read-Your-Own-Writes` or switching to `SYNC` mode.",
      hints: [
        "In `ASYNC` mode (`150ms` lag), click `Write Key` and immediately `Read From Replica` (while RYOW is OFF) to record the stale read.",
        "Then turn `Session Read-Your-Own-Writes: ON` (or switch to `SYNC` + `Write Key`) and click `Read From Replica` to achieve `Fresh Read`.",
      ],
      successMessage:
        "Consistency mastery confirmed! You separated temporary replica lag from crash data loss and verified fresh post-write reads.",
    },
    nodeExplanations: [
      {
        nodeId: "replication-primary",
        label: "Primary Node (`SimClock` Writer)",
        role: "Commits versioned writes (`v1`, `v2`, ...) and either flushes immediately in `ASYNC` mode or blocks for replica acknowledgment in `SYNC` mode.",
        healthyBehavior:
          "Assigns monotonic versions to every write and drains pending WAL updates to replicas within `replicaLagMs`.",
        failureMode:
          "If it crashes while `Pending Async Queue > 0`, un-replicated acknowledged writes are permanently lost (`permanent_data_loss`).",
        tuningTip:
          "Use semi-sync replication to at least one local standby for durability while letting Read-Your-Own-Writes protect user UX across async read replicas.",
      },
      {
        nodeId: "replication-replica",
        label: "Read Replica & RYOW Gate",
        role: "Applies WAL updates after `replicaLagMs`; serves cheap reads, or defers to `primary (RYOW session pin)` if lagging behind the caller's `Session Version`.",
        healthyBehavior:
          "Converges cleanly to primary state once `SimClock` advances past `replicaLagMs`, serving `Fresh Read` responses.",
        failureMode:
          "Returns `Stale Read (Temporary Lag)` when queried inside the `replicaLagMs` window without RYOW pinning.",
        tuningTip:
          "Track the highest version written per user session (or LSN watermark) so only writers reading immediately after their own mutations hit the primary.",
      },
    ],
    quiz: [
      {
        id: "cons-q1",
        conceptTag: "stale-vs-data-loss",
        question:
          "A user updates their bio in `ASYNC` mode (`replicaLagMs = 150 ms`) and refreshes 10 ms later, hitting a replica that still shows the old bio. Why is this NOT permanent data loss?",
        options: [
          {
            id: "a",
            text: "Because the new bio is safely committed on the primary and queued for replication; once 150 ms elapses, the replica applies it and converges to the latest value.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because replicas never store data permanently anyway.",
            whyWrong: "Replicas persist replicated state durably once WAL frames arrive and apply.",
          },
          {
            id: "c",
            text: "Because eventual consistency automatically deletes conflicting writes on the primary.",
            whyWrong: "Single-leader async replication does not delete primary writes on lag; the replica simply catches up.",
          },
          {
            id: "d",
            text: "Because refreshing the browser forces the client to commit directly to the replica.",
            whyWrong: "Browser refreshes only issue reads; the primary ships WAL to the replica.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Eventual consistency causes temporary visibility delay (`stale_replica_lag`), whereas permanent data loss only happens if un-replicated primary commits are destroyed before shipping.",
      },
      {
        id: "cons-q2",
        conceptTag: "crash-data-loss",
        question:
          "Under what exact condition in our primary-replica model does `permanent_data_loss` occur?",
        options: [
          {
            id: "a",
            text: "In `ASYNC` mode, when the primary acknowledges a write and crashes before that queued write finishes replicating to the replica.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Whenever `replicaLagMs` is greater than 100 ms, even if the primary never crashes.",
            whyWrong: "Lag alone only causes temporary stale reads; replicas still catch up if the primary stays alive.",
          },
          {
            id: "c",
            text: "Whenever `Session Read-Your-Own-Writes` is enabled.",
            whyWrong: "RYOW routes reads to the primary when needed; it never drops writes.",
          },
          {
            id: "d",
            text: "Whenever a reader advances `SimClock` by 200 ms.",
            whyWrong: "Advancing time allows pending replication events to arrive and heal lag.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Async commits return success before replicas have the WAL entry; if the primary suffers unrecoverable failure during that lag window, the client got an ACK for data no surviving node holds.",
      },
      {
        id: "cons-q3",
        conceptTag: "ryow-mechanism",
        question:
          "How does **Read-Your-Own-Writes (RYOW)** prevent a user from seeing stale data right after editing their profile without forcing all reads onto the primary?",
        options: [
          {
            id: "a",
            text: "The session tracks the last write's version (`Session Version`); subsequent reads check whether the replica has reached that version and pin to the primary only if the replica is behind.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It turns off replication completely and stores edits inside CSS local styles.",
            whyWrong: "Data is still stored and replicated in the database cluster.",
          },
          {
            id: "c",
            text: "It forces every other user in the world to pause reading for 10 seconds.",
            whyWrong: "Other users continue reading normally from replicas; only the writing session pins when needed.",
          },
          {
            id: "d",
            text: "It sets `replicaLagMs` to negative values.",
            whyWrong: "Replication lag cannot be negative.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Session version/LSN pinning preserves cheap replica scaling for general traffic while protecting each writer's immediate post-write consistency.",
      },
      {
        id: "cons-q4",
        conceptTag: "sync-tradeoff",
        question:
          "What happens if you switch to `SYNC` replication to eliminate crash data loss and stale reads, and then the network link to the synchronous replica disconnects?",
        options: [
          {
            id: "a",
            text: "The primary cannot receive the replica's synchronous commit ACK, so new writes block or fail until the link recovers (or the cluster reconfigures).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The replica automatically accepts writes with zero network traffic.",
            whyWrong: "The primary cannot synchronize writes across a broken link.",
          },
          {
            id: "c",
            text: "Pending async queue grows to 1,000 items.",
            whyWrong: "In `SYNC` mode, writes are not committed asynchronously into a pending queue.",
          },
          {
            id: "d",
            text: "Read-Your-Own-Writes silently converts the system into NoSQL.",
            whyWrong: "Consistency mode does not alter the storage schema model.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Strict `SYNC` replication chooses consistency/durability over write availability when the synchronous partner is unreachable (a classic CP trade-off).",
      },
      {
        id: "cons-q5",
        conceptTag: "monotonic-reads",
        question:
          "Suppose a user refreshes a dashboard twice: the first read hits a caught-up replica (`v5`) and the second hits a lagging replica (`v3`), making an update seem to disappear. Which consistency property was violated?",
        options: [
          {
            id: "a",
            text: "Monotonic Reads—once a session observes version `v5`, subsequent reads for that session should never return an older version like `v3`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Atomicity of a single-row SQL `DELETE`.",
            whyWrong: "The anomaly comes from load-balancing across replicas at different lag points, not partial delete commits.",
          },
          {
            id: "c",
            text: "Consistent hashing virtual node placement.",
            whyWrong: "This is a replica-lag consistency anomaly, not hash-ring placement.",
          },
          {
            id: "d",
            text: "2PC coordinator crash recovery.",
            whyWrong: "No distributed multi-shard 2PC coordinator is involved.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Monotonic-read consistency can be enforced by sticky routing a user to the same replica or rejecting replicas whose applied version is below the user's highest-seen version.",
      },
    ],
    realWorldUseCases: [
      {
        system: "GitHub / Rails Multi-DB Read-Your-Own-Writes",
        scenario:
          "After a user pushes a commit or edits an issue, their session cookie stores a brief write timestamp/LSN marker so immediate follow-up `GET` requests read from primary.",
        whyItFits:
          "Keeps heavy read traffic on async replicas while preventing confusing 'where did my edit go?' bug reports.",
      },
      {
        system: "AWS Aurora / Banking Core (Sync Quorum Durability)",
        scenario:
          "Requires writes to commit durably across multiple storage nodes/AZs before returning ACK to payment callers.",
        whyItFits:
          "Eliminates the async crash data-loss window so committed ledger entries survive single-node or single-AZ destruction.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eventual (`ASYNC`) consistency achieves fast local write commits and resilient primary uptime even if replicas lag or disconnect.",
        "Strong (`SYNC`) consistency and RYOW session pinning eliminate confusing stale post-write anomalies.",
      ],
      cons: [
        "Raw `ASYNC` exposes readers to stale reads and risks losing the unreplicated tail if the primary is permanently lost.",
        "Global `SYNC` couples write latency and write availability to replica RTT and liveness.",
      ],
      useWhen:
        "Use `ASYNC` + RYOW for social/content/profile apps; use `SYNC` quorum replication for payments, auth credentials, and inventory ledgers.",
      avoidWhen:
        "Assuming 'eventual consistency' means data is casually dropped, or deploying `SYNC` across continents without budgeting WAN write RTT.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational primary-replica clock model (`ReplicationClusterModel`)—not a real database WAL engine—advancing deterministic `SimClock` ticks explicitly.",
        "Assumes crash destroys un-replicated primary memory/disk completely rather than modeling partial disk recovery.",
      ],
      limitations: [
        "Models a single key (`user:42:balance`) and uniform lag delay rather than concurrent multi-key transactions or variable WAN jitter.",
        "Does not simulate multi-replica lag divergence between two different read replicas (monotonic-read jitter).",
      ],
      disclaimer:
        "Educational simulation only; always verify RPO (`Lost Writes`), failover fencing, and WAL retention policies on production database clusters.",
    },
    glossaryTermIds: ["eventual-consistency", "replica-lag", "wal", "acid"],
    references: [
      {
        id: "ref-vogels-eventually-consistent",
        title: "Eventually Consistent",
        source: "Werner Vogels, ACM Queue 6(6) (2008)",
        kind: "paper",
        note: "Defines strong vs. weak/eventual consistency, read-your-writes, monotonic reads, and session guarantees.",
      },
      {
        id: "ref-ddia-ch5-lag",
        title: "Designing Data-Intensive Applications — Chapter 5: Problems with Replication Lag",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Covers reading your own writes, monotonic reads, and consistent prefix reads.",
      },
    ],
  },

  // =========================================================================
  // 47. Quorum Reads & Writes (N, W, R, W + R > N)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-47-quorum-reads-and-writes",
    slug: "quorum-reads-and-writes",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 47,
    order: 7,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t6-46-strong-vs-eventual-consistency"],
    tags: ["quorum", "leaderless", "dynamo", "consistency", "fault-tolerance"],
    title: "Quorum Reads and Writes",
    subtitle: "Guaranteeing read/write overlap via W + R > N and balancing node-failure tolerance",
    summary:
      "Tune replication factor `N`, write quorum `W`, and read quorum `R` in a leaderless quorum model to see how pigeonhole overlap (`W + R > N`) guarantees at least one queried node holds the latest version—and how `W` and `R` trade latency against fault tolerance.",
    learningObjectives: [
      "Apply the quorum intersection rule (`W + R > N`) using the pigeonhole principle to prove read and write replica sets overlap by at least `W + R - N` nodes.",
      "Analyze how `W` and `R` dictate fault tolerance (`N - W` failed nodes tolerated for writes; `N - R` for reads) and tail latency.",
      "Identify edge cases where `W + R > N` alone is insufficient without version comparison/read repair, sloppy-quorum caution, or conflict resolution.",
    ],
    theorySections: [
      {
        id: "quorum-pigeonhole-overlap",
        heading: "The Quorum Intersection Rule: Why W + R > N Guarantees Overlap",
        summary:
          "Requiring `W` write acknowledgments and `R` read responses out of `N` replicas forces at least `W + R - N` nodes to appear in both sets.",
        body: "In leaderless Dynamo-style clusters (used in Cassandra, DynamoDB, and Riak), there is no single primary bottleneck: a coordinator fans out writes to `N` replicas and waits for **`W` acknowledgments**, and fans out reads to `N` replicas and waits for **`R` responses**. By the pigeonhole principle, whenever **`W + R > N`**, the set of `W` updated nodes and the set of `R` queried nodes **must overlap by at least `W + R - N` node(s)**. Assuming monotonic version numbers (and no sloppy quorums), the read coordinator compares the versions returned by all `R` nodes, picks the highest version (`v2`), and returns it—triggering **read repair** on any stale node in the read set. Conversely, if `W + R <= N` (such as `N=3, W=2, R=1`), a read can hit the single idle node holding `v1` and silently serve stale data.",
        keyPoints: [
          "Strict overlap condition: `W + R > N` guarantees `Guaranteed Overlap = W + R - N >= 1` node.",
          "Common balanced quorum for `N=3`: `W=2, R=2` (overlap = 1, tolerates 1 failed node for both reads and writes).",
          "Asymmetric quorums let you bias latency: read-heavy workloads often pick `N=3, W=3, R=1` (fast reads, but any 1 dead node blocks writes) or write-heavy `W=1, R=3`.",
        ],
      },
      {
        id: "quorum-fault-tolerance-and-caveats",
        heading: "Fault Tolerance Limits and Practical Quorum Caveats",
        summary:
          "Higher `W` or `R` shrinks the number of dead nodes a cluster can tolerate, and quorum math requires versioning plus anti-entropy to hold in practice.",
        body: "Setting `W` and `R` directly bounds availability under node failures: writes remain available only while `Healthy Nodes >= W` (tolerating `N - W` failures), and reads remain available only while `Healthy Nodes >= R` (tolerating `N - R` failures). With `N=5, W=3, R=3`, the cluster tolerates 2 simultaneous node crashes for both reads and writes. Engineers must also remember three real-world caveats: (1) if **sloppy quorums** (hinted handoff) write to temporary stand-in nodes outside the `N` home replicas during a partition, `W + R > N` can still return stale reads; (2) concurrent writes to the same key can create conflicting sibling versions requiring LWW timestamps or vector clocks; and (3) background **read repair** and anti-entropy Merkle trees are still needed so idle nodes don't stay stale indefinitely.",
        keyPoints: [
          "Write fault tolerance = `N - W` failed nodes; Read fault tolerance = `N - R` failed nodes.",
          "If `W = N` (e.g., `N=3, W=3, R=1`), losing just *one* replica blocks all writes (`Write Availability: BLOCKED`).",
          "Even with `W + R > N`, linearizability is not automatic during concurrent writes or sloppy quorums without careful coordination.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "quorum-reads-and-writes",
      stepLabels: [
        "Inspect Stale W+R<=N",
        "Configure W+R>N Overlap",
        "Verify Fault Tolerance",
      ],
      challengeTargetSummary:
        "Configure N=3 or N=5 with W+R > N while keeping both reads and writes available",
      challengeValidationKey: "quorum-overlap-valid",
    },
    guidedSteps: [
      {
        id: "quorum-step-1",
        title: "Inspect Disjoint Stale Read Risk (W + R <= N)",
        instruction:
          "Inspect the initial configuration (`N=3`, `W=2`, `R=1`, `Healthy Nodes: 3/3`), where `W (2) + R (1) = 3 <= N (3)`.",
        recommendedAction:
          "Check `Guaranteed Overlap: 0 node(s)`, `Stale Read Risk: YES (Disjoint)`, and the Worst-Case Subset Simulation cards.",
        observationPrompt:
          "Notice that `node-0` and `node-1` received `Write (v2)`, yet `R=1` allowed the worst-case read to hit `node-2` (`Idle (v1)`), returning stale state with zero overlap.",
      },
      {
        id: "quorum-step-2",
        title: "Configure Strict Overlap (W + R > N)",
        instruction:
          "Increase `R (Read)` to `2` (so `N=3, W=2, R=2`), or switch `N` to `5` with `W=3, R=3`.",
        recommendedAction:
          "Click `R = 2` (or configure `N=5, W=3, R=3`) and confirm `W + R > N`, `Guaranteed Overlap >= 1`, and `Stale Read Risk: NO (Overlap)`.",
        observationPrompt:
          "Observe the green `Overlap` badge on at least one node in the worst-case subset—no matter which 2 nodes a read queries, at least one overlaps with the write set.",
      },
      {
        id: "quorum-step-3",
        title: "Verify Fault Tolerance by Dropping Healthy Nodes",
        instruction:
          "Click `Healthy Nodes` down to `2/3` (for `N=3, W=2, R=2`) or `3/5` (for `N=5, W=3, R=3`), then test `1/3` or `W=3`.",
        recommendedAction:
          "Lower Healthy Nodes to `2/3` to confirm both `AVAILABLE`, then test `1/3` (or `W=3, Healthy=2/3`) to see `BLOCKED`.",
        observationPrompt:
          "Confirm that `N=3, W=2, R=2` tolerates 1 crashed node cleanly (`2/3`), whereas dropping to `1/3`—or setting `W=3`—blocks writes whenever fewer than `W` nodes remain UP.",
      },
    ],
    experiments: [
      {
        id: "quorum-exp-asymmetric",
        title: "Asymmetric Read-Heavy Quorum (`W=3, R=1`) Fragility",
        hypothesis:
          "With `N=3, W=3, R=1`, `W + R > N` holds (`4 > 3`) for fast single-node reads, but failing just 1 node (`Healthy = 2/3`) immediately blocks all writes.",
        controlsToAdjust: [
          "N -> 3, W -> 3, R -> 1",
          "Healthy Nodes -> toggle 3/3 down to 2/3",
        ],
        expectedObservation:
          "`Stale Read Risk` stays `NO (Overlap)` at `3/3`, yet as soon as 1 node goes down (`2/3`), `Write Availability` flips to `BLOCKED` while `Read Availability` stays `AVAILABLE`.",
        takeaway:
          "`W = N` gives zero write fault tolerance; balanced majority quorums (`W=2, R=2` for `N=3` or `W=3, R=3` for `N=5`) tolerate `floor((N-1)/2)` failures.",
      },
      {
        id: "quorum-exp-five-node-tolerance",
        title: "Scaling From N=3 to N=5 for Two-Node Fault Tolerance",
        hypothesis:
          "Moving from `N=3 (W=2, R=2)` to `N=5 (W=3, R=3)` doubles tolerable simultaneous node failures from 1 to 2 while keeping `W + R > N`.",
        controlsToAdjust: [
          "N -> 5, W -> 3, R -> 3",
          "Healthy Nodes -> 3/5",
        ],
        expectedObservation:
          "With 2 nodes down (`3/5` healthy), both `Write Availability` and `Read Availability` remain `AVAILABLE`, and `Guaranteed Overlap` equals `1 node(s)`.",
        takeaway:
          "5-replica quorums let teams take one node down for rolling maintenance and still survive an unexpected crash on a second node.",
      },
    ],
    challenge: {
      id: "quorum-challenge-overlap",
      title: "Configure Available Strict Quorum Overlap",
      prompt:
        "Configure `W` and `R` for `N=3` or `N=5` so `W + R > N` (`Guaranteed Overlap >= 1`) while keeping both `Write Availability` and `Read Availability` set to `AVAILABLE`.",
      hints: [
        "For `N=3`, try `W=2, R=2` with `Healthy Nodes >= 2/3`.",
        "For `N=5`, try `W=3, R=3` with `Healthy Nodes >= 3/5` (or `W=4, R=2` with `Healthy >= 4/5`).",
      ],
      successMessage:
        "Quorum overlap verified! W + R > N guarantees read/write intersection while preserving cluster availability.",
    },
    nodeExplanations: [
      {
        nodeId: "quorum-replica-node",
        label: "Replica Node (`node-0..4`)",
        role: "Stores versioned values locally and responds to write/read coordinator requests when `UP`.",
        healthyBehavior:
          "Participates in write or read quorums; any node in the `Overlap` intersection supplies the newest committed version (`v2`) during reads.",
        failureMode:
          "When `DOWN`, reduces available healthy nodes; if `Healthy Nodes < W` or `< R`, corresponding operations become `BLOCKED`.",
        tuningTip:
          "Use odd replication factors (`N=3` or `N=5`) with majority quorums (`floor(N/2) + 1`) to maximize simultaneous fault tolerance without over-paying storage cost.",
      },
      {
        nodeId: "quorum-coordinator",
        label: "Quorum Coordinator",
        role: "Fans out writes to `N` replicas waiting for `W` ACKs, and fans out reads to `N` waiting for `R` responses, selecting the highest version.",
        healthyBehavior:
          "Returns fresh data whenever `W + R > N` and triggers background read repair if one of the `R` responses lagged at `v1`.",
        failureMode:
          "If `W + R <= N`, reads can inspect only non-overlapping `v1` nodes and silently serve stale state.",
        tuningTip:
          "Pair `W + R > N` with read repair and anti-entropy repair so slow or temporarily crashed replicas catch up before becoming permanent stale islands.",
      },
    ],
    quiz: [
      {
        id: "quorum-q1",
        conceptTag: "quorum-math",
        question:
          "In a 5-replica cluster (`N = 5`) configured with `W = 2` and `R = 3`, is the latest write guaranteed to overlap with every read?",
        options: [
          {
            id: "a",
            text: "No—`W + R = 5` is NOT strictly greater than `N = 5` (`5 <= 5`), so a read of 3 nodes could hit the exact 3 nodes that missed the 2-node write.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—because `R = 3` is a majority of 5 nodes.",
            whyWrong: "A majority read (`R=3`) only guarantees overlap if `W` is also at least 3 (`3 + 3 > 5`); with `W=2`, the remaining 3 nodes can all be stale.",
          },
          {
            id: "c",
            text: "Yes—because `W = 2` always updates `node-0` and `node-1` first.",
            whyWrong: "Even if writes hit any 2 nodes, a disjoint read set of size 3 exists (`5 - 2 = 3`).",
          },
          {
            id: "d",
            text: "No—because `N = 5` requires `W = 5` and `R = 5` to overlap.",
            whyWrong: "`W=3, R=3` (or `W=4, R=2`, etc.) satisfies `W + R > 5` with `Overlap >= 1`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "The strict inequality `W + R > N` is required; when `W + R = N`, the complement of `W` has size `N - W = R`, allowing completely disjoint read/write sets.",
      },
      {
        id: "quorum-q2",
        conceptTag: "fault-tolerance",
        question:
          "A team configures `N = 3, W = 3, R = 1` for ultra-fast reads (`R = 1`) while maintaining `W + R > N`. What major operational risk does this create?",
        options: [
          {
            id: "a",
            text: "If even a single replica reboots or crashes (`Healthy = 2/3`), all writes immediately fail (`BLOCKED`) because `W = 3` requires every replica to acknowledge.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Reads return stale data when all 3 nodes are healthy.",
            whyWrong: "Because `W = 3` updates all 3 nodes synchronously, `R = 1` sees fresh data while all 3 nodes stay up.",
          },
          {
            id: "c",
            text: "It requires 5 physical data centers.",
            whyWrong: "`N = 3` only uses 3 replicas.",
          },
          {
            id: "d",
            text: "Guaranteed Overlap drops to zero.",
            whyWrong: "`3 + 1 - 3 = 1` node overlap holds whenever writes succeed.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Setting `W = N` eliminates write fault tolerance (`N - W = 0`), making routine rolling restarts break writes.",
      },
      {
        id: "quorum-q3",
        conceptTag: "sloppy-quorum",
        question:
          "Even when `W + R > N` is configured (e.g., `N=3, W=2, R=2`), what Dynamo feature can temporarily break strict overlap during a network partition?",
        options: [
          {
            id: "a",
            text: "Sloppy quorums / hinted handoff, where writes temporarily succeed on stand-in nodes outside the key's `N` home replicas.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Using odd values for `N` such as 3 or 5.",
            whyWrong: "Odd `N` is standard best practice for majority quorums.",
          },
          {
            id: "c",
            text: "Enabling B-Tree primary keys on each replica.",
            whyWrong: "Local storage indexes do not break quorum overlap.",
          },
          {
            id: "d",
            text: "Comparing version timestamps across the `R` read responses.",
            whyWrong: "Comparing versions across `R` responses is *required* for quorum reads to return the newest version.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A sloppy quorum prioritizes write availability by accepting writes on non-home nodes temporarily, meaning a subsequent strict read of the `N` home nodes might not see the hinted write until handoff completes.",
      },
      {
        id: "quorum-q4",
        conceptTag: "read-repair",
        question:
          "With `N=3, W=2, R=2`, a read queries `node-0` (returning `v2`) and `node-2` (returning `v1`). What should the quorum coordinator do?",
        options: [
          {
            id: "a",
            text: "Return the higher version `v2` to the client and asynchronously send `v2` to `node-2` via read repair.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Return `v1` to the client because `node-2` responded faster.",
            whyWrong: "Returning the lower version wastes the quorum overlap and serves stale data.",
          },
          {
            id: "c",
            text: "Abort the read with HTTP 500 because the two replicas differed.",
            whyWrong: "Replicas routinely differ temporarily under `W < N`; version comparison resolves the read cleanly.",
          },
          {
            id: "d",
            text: "Overwrite `node-0` back down to `v1`.",
            whyWrong: "Rolling back newer writes to stale values causes silent data loss.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Read repair heals out-of-date replicas opportunistically on the read path without blocking client progress.",
      },
      {
        id: "quorum-q5",
        conceptTag: "five-node-quorum",
        question:
          "You want a distributed KV store to tolerate up to **2 simultaneous node failures** for both reads and writes while preserving `W + R > N`. Which configuration works?",
        options: [
          {
            id: "a",
            text: "`N = 5, W = 3, R = 3` (tolerates `5 - 3 = 2` down nodes for both reads and writes, with `3 + 3 = 6 > 5`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`N = 3, W = 2, R = 2` (tolerates 2 down nodes).",
            whyWrong: "`N=3, W=2, R=2` only tolerates `3 - 2 = 1` down node.",
          },
          {
            id: "c",
            text: "`N = 5, W = 4, R = 2` (tolerates 2 down nodes for writes).",
            whyWrong: "`W = 4` only tolerates `5 - 4 = 1` down node for writes.",
          },
          {
            id: "d",
            text: "`N = 5, W = 2, R = 2` (guarantees strict overlap).",
            whyWrong: "`2 + 2 = 4 <= 5`, violating `W + R > N`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Tolerating `f` failures on both reads and writes while maintaining majority overlap requires `N = 2f + 1` and `W = R = f + 1` (for `f = 2`, `N = 5, W = 3, R = 3`).",
      },
    ],
    realWorldUseCases: [
      {
        system: "Apache Cassandra (`LOCAL_QUORUM`)",
        scenario:
          "Runs `N=3` replicas per data center with `W = R = 2` (`LOCAL_QUORUM`) for consistent reads and writes without cross-WAN RTT.",
        whyItFits:
          "Tolerates 1 node failure or rolling upgrade per rack/AZ while guaranteeing read/write replica overlap within the region.",
      },
      {
        system: "Amazon Dynamo / Riak Tunable Quorums",
        scenario:
          "Lets workloads tune `(N, W, R)` per bucket—using `(3, 2, 2)` for balanced overlap or `(3, 1, 1)` for ultra-low-latency non-critical counters.",
        whyItFits:
          "Explicitly exposes the triangle between quorum overlap, node failure tolerance, and tail latency.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates single-leader write bottlenecks while guaranteeing latest-version visibility whenever `W + R > N` and versions are ordered.",
        "Allows fine-grained tuning between write tolerance (`N - W`), read tolerance (`N - R`), and operation latency.",
      ],
      cons: [
        "Concurrent writes without a leader can still race and create conflicting sibling versions requiring LWW or CRDTs/vector clocks.",
        "Increasing `W` or `R` raises tail latency (waiting for the `W`-th or `R`-th slowest node) and reduces node failure tolerance.",
      ],
      useWhen:
        "Operating leaderless or multi-DC key-value stores where workloads benefit from tunable `(N, W, R)` overlap and failure tolerance.",
      avoidWhen:
        "Assuming `W + R > N` alone guarantees linearizable multi-key ACID transactions (quorums operate per key and require extra coordination for edge cases).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational quorum-intersection evaluator (`QuorumSystemModel`)—not a real Cassandra/Dynamo network engine—demonstrating worst-case subset overlap deterministically.",
        "Assumes strict home-replica quorums (no sloppy quorums/hinted handoff) and monotonic single-writer version ordering.",
      ],
      limitations: [
        "Does not simulate concurrent conflicting writes, clock-skew LWW anomalies, vector clock siblings, or background Merkle-tree anti-entropy.",
        "Models identical healthy node latency rather than heterogeneous cross-AZ tail latency.",
      ],
      disclaimer:
        "Educational approximation only; in real leaderless databases, linearizability requires stronger protocols (e.g., Paxos LWT / Raft) beyond static `W + R > N`.",
    },
    glossaryTermIds: ["quorum", "eventual-consistency", "tail-latency"],
    references: [
      {
        id: "ref-dynamo-sosp",
        title: "Dynamo: Amazon's Highly Available Key-value Store",
        source: "DeCandia et al., ACM SOSP (2007)",
        kind: "paper",
        note: "Foundational paper popularizing `(N, W, R)` quorums, sloppy quorums, hinted handoff, and vector clocks.",
      },
      {
        id: "ref-ddia-ch5-quorums",
        title: "Designing Data-Intensive Applications — Chapter 5: Quorums for Reading and Writing",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Explains `W + R > N` overlap and subtle edge cases where strict linearizability still breaks.",
      },
    ],
  },

  // =========================================================================
  // 48. Distributed Transactions & Two-Phase Commit (2PC)
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t6-48-distributed-transactions-and-two-phase-commit",
    slug: "distributed-transactions-and-two-phase-commit",
    trackId: "track-06",
    trackSlug: "distributed-data",
    number: 48,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    prerequisites: ["t4-28-acid-transactions", "t6-42-database-sharding"],
    tags: ["two-phase-commit", "2pc", "distributed-transactions", "blocking", "locks"],
    title: "Distributed Transactions & Two-Phase Commit",
    subtitle: "Atomic cross-shard commits via Prepare/Commit voting—and the 2PC coordinator-crash blocking hazard",
    summary:
      "Step through the Two-Phase Commit (2PC) state machine across a coordinator and three sharded databases (`orders-db`, `inventory-db`, `ledger-db`) to understand how `NO` votes safely abort and why a coordinator crash after `PREPARED` leaves participant row locks stuck indefinitely.",
    learningObjectives: [
      "Trace Phase 1 (Prepare voting + lock acquisition + durable WAL promise) and Phase 2 (Commit or Abort decision) across multiple shard participants.",
      "Explain why a single `NO` vote in Phase 1 aborts the entire distributed transaction safely before any side effect commits.",
      "Demonstrate why 2PC is a **blocking protocol**: if the coordinator crashes after participants enter `PREPARED` (having voted `YES`), participants cannot unilaterally commit or abort and hold row locks indefinitely.",
    ],
    theorySections: [
      {
        id: "tpc-protocol-phases",
        heading: "How Two-Phase Commit (2PC) Achieves Cross-Shard Atomicity",
        summary:
          "A coordinator splits atomic commitment into a Prepare voting round and a Commit/Abort decision round so all shards decide identically.",
        body: "When an atomic transaction spans independent shards—such as `orders-db`, `inventory-db`, and `ledger-db`—a single shard cannot unilaterally commit without risking partial updates. **Two-Phase Commit (2PC)** introduces a **Coordinator** running two phases: in **Phase 1 (`PREPARING`)**, the coordinator asks every participant if it can guarantee commit durability. Each participant acquires its local row locks, writes undo/redo records to its local WAL, and replies `YES` (entering **`PREPARED`**) or `NO`. Once a participant votes `YES`, it *surrenders its right to unilaterally abort*. In **Phase 2**, if every participant voted `YES`, the coordinator logs `COMMIT` to its own durable log and sends `Commit` to all participants (which apply changes and release locks); if *any* participant voted `NO` (or timed out), the coordinator sends `Abort` so all participants roll back and release locks.",
        keyPoints: [
          "Phase 1 (`Prepare`): participants acquire locks, flush WAL (`PREPARED`), and promise they *can* commit if told to.",
          "Phase 2 (`Commit / Abort`): unanimous `YES` leads to `COMMITTED`; any single `NO` leads to `ABORTED` across all shards.",
          "Latency penalty: 2PC requires multiple sequential network round-trips plus synchronous WAL flushes on both coordinator and all participants.",
        ],
      },
      {
        id: "tpc-blocking-hazard",
        heading: "Why 2PC Is a Blocking Protocol Under Coordinator Crash",
        summary:
          "If the coordinator crashes after participants vote `YES` (`PREPARED`), participants hold row locks in limbo until the coordinator recovers or an operator intervenes.",
        body: "The fatal operational weakness of classic 2PC is **blocking (`BLOCKED_COORDINATOR_CRASH`)**. Consider what happens after `orders-db`, `inventory-db`, and `ledger-db` all vote `YES` and enter `PREPARED`: the coordinator may have already logged `COMMIT` and told one shard to commit before crashing—or it may have decided `ABORT` before crashing. An isolated participant in `PREPARED` **cannot safely guess**: committing unilaterally could conflict with an `ABORT` decision elsewhere, while aborting unilaterally violates its `YES` promise if another shard committed. Consequently, all three participants remain **stuck holding row locks (`Row Lock HELD`)**, blocking every other concurrent transaction touching those rows until the coordinator recovers from its durable log. This blocking hazard, along with multi-RTT latency, explains why high-scale microservices often prefer asynchronous **Sagas** or replicate the coordinator itself via Paxos/Raft (as in Spanner).",
        keyPoints: [
          "Participants in `PREPARED` cannot release row locks or unilaterally decide `COMMIT`/`ABORT` when the coordinator disappears.",
          "Held row locks during `BLOCKED_COORDINATOR_CRASH` cause cascading contention across unrelated queries hitting the same rows.",
          "Modern distributed SQL engines (e.g., Spanner, CockroachDB) replicate the transaction coordinator inside a Raft/Paxos quorum so a single machine crash does not block Phase 2.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_data",
      scenarioKey: "two-phase-commit",
      stepLabels: [
        "Start Prepare Voting",
        "Enter PREPARED Locks",
        "Trigger Coordinator Crash Blocking",
      ],
      challengeTargetSummary:
        "Reach PREPARED and click Crash Coordinator After Prepare to observe 2PC blocking",
      challengeValidationKey: "two-phase-commit-blocking",
    },
    guidedSteps: [
      {
        id: "tpc-step-1",
        title: "Run a Happy-Path Commit and a Phase-1 Abort",
        instruction:
          "Click `Start Tx`, then test `Vote NO (Inventory)` -> `Advance Phase` to observe clean `ABORTED` rollback; then `Start Tx` -> `Vote YES (All)` -> `Advance Phase` twice to reach `COMMITTED`.",
        recommendedAction:
          "Watch how row locks are held during `PREPARING`/`PREPARED` and released cleanly once `COMMITTED` or `ABORTED` completes.",
        observationPrompt:
          "Notice that a single `NO` vote from `inventory-db` aborts all 3 databases cleanly before any commit occurs, while unanimous `YES` commits atomically.",
      },
      {
        id: "tpc-step-2",
        title: "Enter PREPARED With Held Row Locks",
        instruction:
          "Click `Start Tx`, click `Vote YES (All)`, and click `Advance Phase` once to enter the `PREPARED` state.",
        recommendedAction:
          "Inspect `Held Locks: 3 / 3` and the `Row Lock HELD` indicators on `orders-db`, `inventory-db`, and `ledger-db`.",
        observationPrompt:
          "Observe that all three participants have promised durability (`Vote: YES`) and are actively holding exclusive row locks while awaiting the Coordinator's Phase-2 decision.",
      },
      {
        id: "tpc-step-3",
        title: "Trigger Coordinator Crash Blocking",
        instruction:
          "While in `PREPARED` (or right after `Vote YES (All)`), click `Crash Coordinator After Prepare`.",
        recommendedAction:
          "Click `Crash Coordinator After Prepare` and inspect the Coordinator (`CRASHED`, `Blocked: YES (Stuck)`) and all 3 participants.",
        observationPrompt:
          "Notice `BLOCKED_COORDINATOR_CRASH`: all 3 shards stay stuck with `Row Lock HELD` indefinitely because none can safely commit or abort without the coordinator.",
      },
    ],
    experiments: [
      {
        id: "tpc-exp-single-no-abort",
        title: "Unanimous Requirement: Single Participant Veto",
        hypothesis:
          "Even when `orders-db` and `ledger-db` vote `YES`, a single `NO` vote from `inventory-db` will transition the entire transaction to `ABORTED` and release all locks.",
        controlsToAdjust: [
          "Click Start Tx -> Vote NO (Inventory) -> Advance Phase",
        ],
        expectedObservation:
          "Phase transitions to `ABORTED`, `Held Locks` drops to `0 / 3`, and every participant shows `Lock Released`.",
        takeaway:
          "2PC guarantees atomic all-or-nothing outcomes: one failure vetoes the whole transaction before Phase 2 commits.",
      },
      {
        id: "tpc-exp-blocking-window",
        title: "Inspecting the Uncertainty Window in PREPARED",
        hypothesis:
          "Crashing the coordinator once participants are `PREPARED` traps `3 / 3` locks indefinitely (`Blocked: YES (Stuck)`), whereas resetting restores normal state.",
        controlsToAdjust: [
          "Click Start Tx -> Vote YES (All) -> Advance Phase (to PREPARED)",
          "Click Crash Coordinator After Prepare -> inspect lock badges -> click Reset",
        ],
        expectedObservation:
          "Every participant stays highlighted with `Row Lock HELD` and `Advance Phase` is disabled because the protocol cannot safely make progress.",
        takeaway:
          "Single-point-of-failure coordinators make classic 2PC fragile across flaky networks or process crashes; replicate the coordinator via consensus or use Sagas where blocking is unacceptable.",
      },
    ],
    challenge: {
      id: "tpc-challenge-blocking",
      title: "Observe the 2PC Coordinator Crash Blocking State",
      prompt:
        "Start a transaction, have all participants vote `YES` to enter `PREPARED`, and trigger `Crash Coordinator After Prepare` to observe `BLOCKED_COORDINATOR_CRASH`.",
      hints: [
        "Click `Start Tx`, then click `Vote YES (All)`.",
        "Either advance once to `PREPARED` or immediately click the red `Crash Coordinator After Prepare` button.",
      ],
      successMessage:
        "2PC blocking hazard observed! Participants hold locks in limbo whenever a classic 2PC coordinator crashes after Prepare.",
    },
    nodeExplanations: [
      {
        nodeId: "tpc-coordinator",
        label: "2PC Transaction Coordinator",
        role: "Orchestrates Phase 1 (`Prepare`) vote collection and writes the durable Phase 2 (`Commit` / `Abort`) decision.",
        healthyBehavior:
          "Collects unanimous `YES` votes (or aborts on any `NO`), notifies all participants, and cleans up locks swiftly.",
        failureMode:
          "If it crashes while participants are `PREPARED`, leaves all shards in `BLOCKED_COORDINATOR_CRASH` until the coordinator recovers.",
        tuningTip:
          "Avoid single-node coordinators in production: replicate coordinator state via Raft/Paxos (like Spanner) or replace cross-service 2PC with Sagas + Transactional Outbox.",
      },
      {
        nodeId: "tpc-participants",
        label: "Shard Participants (`orders-db`, `inventory-db`, `ledger-db`)",
        role: "Execute local transaction work, acquire row locks, write `PREPARED` records to local WAL, and obey the coordinator's final decision.",
        healthyBehavior:
          "Hold row locks briefly during `PREPARING` -> `PREPARED` -> `COMMITTED`/`ABORTED` and release them promptly.",
        failureMode:
          "Hold exclusive row locks indefinitely (`Row Lock HELD`) during `BLOCKED_COORDINATOR_CRASH`, stalling unrelated queries on those rows.",
        tuningTip:
          "Keep distributed transactions small and fast, or partition data so most transactions stay local to one shard without needing 2PC.",
      },
    ],
    quiz: [
      {
        id: "tpc-q1",
        conceptTag: "blocking-protocol",
        question:
          "Why is classic Two-Phase Commit (2PC) classified as a **blocking** protocol?",
        options: [
          {
            id: "a",
            text: "Once participants vote `YES` (`PREPARED`), they cannot unilaterally commit or abort if the coordinator crashes, leaving their row locks held indefinitely until the coordinator recovers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because participants automatically delete their tables if any vote takes longer than 10 ms.",
            whyWrong: "Participants hold locks and preserve WAL state rather than deleting tables.",
          },
          {
            id: "c",
            text: "Because 2PC forbids more than two shards from ever joining a cluster.",
            whyWrong: "'Two-Phase' refers to Prepare and Commit phases, not a limit of two shards.",
          },
          {
            id: "d",
            text: "Because a `NO` vote in Phase 1 freezes the cluster forever.",
            whyWrong: "A `NO` vote lets the coordinator and participants abort and release locks cleanly.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A `PREPARED` participant does not know whether the coordinator logged `COMMIT` or `ABORT` before crashing (or already told another shard to commit), so guessing risks breaking atomicity.",
      },
      {
        id: "tpc-q2",
        conceptTag: "yes-promise",
        question:
          "What promise does a participant (e.g., `orders-db`) make when it votes `YES` in Phase 1 of 2PC?",
        options: [
          {
            id: "a",
            text: "It guarantees it has flushed its prepared state to durable WAL and can definitely commit later if told `COMMIT`—surrendering its ability to abort unilaterally.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It releases all row locks immediately before Phase 2 starts.",
            whyWrong: "Releasing locks before Phase 2 would let concurrent transactions overwrite or read uncommitted changes, violating isolation.",
          },
          {
            id: "c",
            text: "It commits immediately without waiting for the other shards.",
            whyWrong: "Committing in Phase 1 breaks atomicity if `inventory-db` votes `NO`.",
          },
          {
            id: "d",
            text: "It bypasses its local disk WAL to save time.",
            whyWrong: "Participants *must* flush `PREPARED` records to durable WAL before voting `YES` so they survive their own restart.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Voting `YES` is a binding durability promise: even if the participant reboots afterward, it must recover its `PREPARED` locks and await the coordinator's decision.",
      },
      {
        id: "tpc-q3",
        conceptTag: "phase1-abort",
        question:
          "During `PREPARING`, `orders-db` and `ledger-db` vote `YES`, while `inventory-db` votes `NO` (out of stock). What happens next?",
        options: [
          {
            id: "a",
            text: "The coordinator transitions the transaction to `ABORTED` and instructs all three participants to roll back and release locks.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`orders-db` and `ledger-db` commit anyway, while `inventory-db` aborts.",
            whyWrong: "Partial commit would violate atomicity—creating an order and charging the ledger without reserving inventory.",
          },
          {
            id: "c",
            text: "The system immediately enters `BLOCKED_COORDINATOR_CRASH`.",
            whyWrong: "A `NO` vote is a normal Phase-1 veto, not a coordinator crash.",
          },
          {
            id: "d",
            text: "The coordinator promotes `inventory-db` to coordinator.",
            whyWrong: "Participant `NO` votes trigger abort, not coordinator election.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "All-or-nothing atomicity requires unanimous `YES` in Phase 1; a single `NO` safely aborts every participant.",
      },
      {
        id: "tpc-q4",
        conceptTag: "2pc-vs-consensus-vs-saga",
        question:
          "How do systems like Google Spanner or CockroachDB avoid classic 2PC's single-coordinator crash blocking, and what alternative do decoupled microservices often use instead?",
        options: [
          {
            id: "a",
            text: "Spanner/CockroachDB replicate the transaction coordinator record across a Raft/Paxos quorum so no single node crash blocks Phase 2; decoupled microservices often use asynchronous **Sagas** with compensating actions.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Spanner disables WAL flushing; microservices use browser cookies as coordinators.",
            whyWrong: "Spanner relies heavily on durable Paxos WAL logs, and browser cookies cannot coordinate backend transactions.",
          },
          {
            id: "c",
            text: "Both approaches delete `PREPARED` locks after 1 ms regardless of transaction outcome.",
            whyWrong: "Arbitrarily dropping `PREPARED` locks causes split-brain partial commits.",
          },
          {
            id: "d",
            text: "Both approaches require putting all shards on a single CPU core.",
            whyWrong: "Distributed SQL and microservices run across many independent nodes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Layering 2PC over consensus-replicated groups removes the single-coordinator SPOF (at consensus RTT cost), whereas Sagas avoid cross-service locking altogether via eventual compensating transactions.",
      },
      {
        id: "tpc-q5",
        conceptTag: "2pc-latency-availability",
        question:
          "Why do many high-throughput architectures avoid running 2PC across independent microservice databases on every user request?",
        options: [
          {
            id: "a",
            text: "2PC holds exclusive locks across multiple network RTTs and synchronous WAL flushes, multiplying tail latency and failing whenever any single participant is unavailable in Phase 1.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "2PC only supports reading data, never writing data.",
            whyWrong: "2PC exists specifically for atomic distributed *writes*.",
          },
          {
            id: "c",
            text: "2PC requires every shard to use identical table names.",
            whyWrong: "Participants only need to speak the XA/2PC transaction protocol.",
          },
          {
            id: "d",
            text: "2PC prevents local single-shard ACID transactions from working.",
            whyWrong: "Local single-shard ACID transactions continue working normally.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Availability in Phase 1 requires *all* participants to be reachable (`P_all = P_1 * P_2 * ... * P_k`), while held locks degrade concurrency under network latency.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Google Spanner / CockroachDB (2PC over Paxos/Raft)",
        scenario:
          "Executes atomic cross-shard SQL transactions across partitioned ranges by layering 2PC on top of Paxos/Raft-replicated participant and coordinator groups.",
        whyItFits:
          "Replicating the coordinator inside a consensus group eliminates classic single-node coordinator crash blocking while preserving strict cross-shard ACID.",
      },
      {
        system: "XA Distributed Transactions in Legacy Banking / Enterprise Middleware",
        scenario:
          "Coordinates atomic commits across separate relational databases or JMS queues via the X/Open XA two-phase commit specification.",
        whyItFits:
          "Provides strong cross-resource atomicity for low-concurrency administrative workflows where occasional manual heuristic resolution is acceptable.",
      },
    ],
    tradeOffs: {
      pros: [
        "Guarantees strict all-or-nothing atomic commits across multiple independent databases or shards.",
        "Cleanly aborts all participants if any shard fails validation or votes `NO` during Phase 1.",
      ],
      cons: [
        "Classic single-node 2PC is a blocking protocol: a coordinator crash after `PREPARED` traps participant row locks indefinitely.",
        "Requires unanimous participant availability in Phase 1 and adds multi-RTT + multi-`fsync` latency while holding locks.",
      ],
      useWhen:
        "Cross-shard strict ACID atomicity is non-negotiable and either the coordinator is consensus-replicated (NewSQL) or lock durations are tightly bounded.",
      avoidWhen:
        "Coordinating across loosely coupled microservices or external HTTP APIs—prefer Transactional Outbox + Saga compensating workflows instead.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Educational 2PC state machine (`TwoPhaseCommitModel`)—not a real XA/Raft transaction engine—modeling deterministic phases (`IDLE`, `PREPARING`, `PREPARED`, `COMMITTED`, `ABORTED`, `BLOCKED_COORDINATOR_CRASH`).",
        "Models an un-replicated single coordinator so learners can observe the classic blocking hazard directly.",
      ],
      limitations: [
        "Does not simulate participant crashes, heuristic manual commit/abort overrides, or Paxos/Raft-replicated coordinators (e.g., 2PC + consensus hybrids).",
        "Models boolean row locks per shard rather than fine-grained MVCC intent records.",
      ],
      disclaimer:
        "Educational approximation only, not a real distributed transaction engine; evaluate NewSQL consensus-backed 2PC vs. Saga patterns for production multi-shard workflows.",
    },
    glossaryTermIds: ["two-phase-commit", "acid", "wal", "sharding"],
    references: [
      {
        id: "ref-gray-notes-db-os",
        title: "Notes on Data Base Operating Systems (Two-Phase Commit)",
        source: "Jim Gray, Lecture Notes in Computer Science 60 (1978)",
        kind: "paper",
        note: "Classic formalization of Two-Phase Commit, durability logging, and coordinator failure blocking.",
      },
      {
        id: "ref-ddia-ch9-2pc",
        title: "Designing Data-Intensive Applications — Chapter 9: Atomic Commit and Two-Phase Commit (2PC)",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Detailed walkthrough of 2PC Prepare/Commit phases, coordinator crash blocking, and consensus-backed 2PC.",
      },
    ],
  },
];
