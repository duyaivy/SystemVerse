import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_09_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 65. Leader Election
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-65-leader-election",
    slug: "leader-election",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 65,
    order: 1,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t6-41-database-replication", "t6-44-cap-theorem"],
    tags: ["leader-election", "bully-algorithm", "split-brain", "quorum", "coordination"],
    title: "Leader Election",
    subtitle: "Coordinator selection, partition split-brain, and why election alone is not consensus",
    summary:
      "Compare Bully and Quorum-Term leader election across a 5-node cluster, inject a 2|3 network partition to expose split-brain, and understand why leader election without consensus/fencing cannot guarantee state safety.",
    learningObjectives: [
      "Explain why distributed systems use leader election to avoid duplicate cron jobs, conflicting shard owners, or multi-writer corruption.",
      "Demonstrate how naive highest-ID algorithms (such as Bully without quorum) elect two leaders during a 2|3 network partition.",
      "Distinguish leader election (choosing a single coordinator) from full distributed consensus (agreeing on an ordered replicated state log).",
    ],
    theorySections: [
      {
        id: "le-why-and-algorithms",
        heading: "Why Leader Election Exists & Classical Algorithms",
        summary:
          "Selecting a single active coordinator eliminates redundant work and serializes control decisions across peers.",
        body: "Many subsystems—cluster schedulers, partition leaders, primary failover controllers, and singleton batch dispatchers—need one active coordinator at a time. Classic **Bully Election** lets any peer detecting a dead leader challenge higher-ID peers and crown the highest reachable alive node. **Ring Election** circulates candidate IDs around a logical ring. **Quorum-Term Election** (used in ZooKeeper Zab and Raft) requires a candidate to gather votes from a strict majority (`floor(N/2) + 1`) within an increasing logical term. In system design interviews, always check whether the workload needs a lightweight ephemeral coordinator or durable replicated consensus.",
        keyPoints: [
          "Use leader election for singleton coordination (cron dispatch, shard assignment, controller ownership) where losing ephemeral state is acceptable.",
          "Avoid building custom ad-hoc election over plain heartbeats or naive Bully broadcasts; rely on consensus-backed coordinators (etcd, ZooKeeper, Consul).",
          "Under load or asymmetric partitions, frequent leader flapping can pause task scheduling—add jittered election timers and cooldowns.",
        ],
      },
      {
        id: "le-not-consensus",
        heading: "Why Leader Election Is NOT Equivalent to Consensus",
        summary:
          "Electing a leader chooses *who* acts, whereas consensus agrees on *what* durable state transitions were committed.",
        body: "A common architectural error is treating leader election as synonymous with distributed consensus. Even when a single leader is validly elected, two hazards remain: (1) **Stale-leader / split-brain writes**—if an old leader pauses in GC or sits on the minority side of a partition before noticing a higher term, it can still send writes to downstream databases unless paired with **fencing tokens** or quorum commit checks; (2) **Unreplicated state**—electing `node-4` after `node-5` crashes does not automatically transfer `node-5`'s in-memory queue or unshipped writes. Full consensus protocols (Raft, Paxos) bind leader election directly to **replicated log commit safety**.",
        keyPoints: [
          "Leader election solves coordinator uniqueness (liveness/ownership), not replicated state agreement.",
          "Without a majority quorum check (`>= floor(N/2) + 1`), a 2|3 partition creates split-brain with two active leaders.",
          "Production leaders must pair leases with monotonically increasing epoch/term fencing tokens at storage boundaries.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "leader-election",
      stepLabels: [
        "Baseline 5-node cluster",
        "Inject 2|3 partition under Bully",
        "Observe Split-Brain",
        "Enforce Quorum-Term safety",
      ],
      challengeTargetSummary:
        "Observe Split-Brain under Bully during a 2|3 partition, then switch to Quorum-Term to enforce 1 leader in the majority.",
      challengeValidationKey: "leader-election-quorum",
    },
    guidedSteps: [
      {
        id: "le-step-1",
        title: "Verify Healthy Single-Leader Baseline",
        instruction:
          "Inspect the 5-node cluster (`node-1..node-5`) in connected mode under Bully strategy.",
        recommendedAction: "Click Step once and verify `node-5` holds sole leadership.",
        observationPrompt:
          "Notice Zone A (2 nodes) and Zone B (3 nodes) share one reachable network, so only `node-5` leads.",
      },
      {
        id: "le-step-2",
        title: "Inject 2|3 Network Partition Under Bully",
        instruction:
          "Click `Inject 2|3 Partition` while `Bully` mode is active to isolate Zone A from Zone B.",
        recommendedAction: "Click `Inject 2|3 Partition` and watch the health badge and event log.",
        observationPrompt:
          "Zone A elects `node-2` while Zone B keeps `node-5`, producing a red SPLIT-BRAIN alert with 2 active leaders.",
      },
      {
        id: "le-step-3",
        title: "Switch to Quorum-Term Election",
        instruction:
          "Keep the 2|3 partition active and switch strategy to `Quorum-Term (Majority >= 3)`.",
        recommendedAction: "Click `Quorum-Term (Majority >= 3)` and inspect Zone A vs Zone B.",
        observationPrompt:
          "Zone A (2 nodes < 3) remains leaderless candidates while Zone B (3 nodes >= 3) safely maintains a single majority leader.",
      },
    ],
    experiments: [
      {
        id: "le-exp-bully-crash",
        title: "Leader Crash & Priority Takeover",
        hypothesis:
          "Crashing `node-5` in connected Bully mode causes `node-4` to assume leadership within one round.",
        controlsToAdjust: ["Heal partition", "Bully mode", "Crash node-5"],
        expectedObservation:
          "`node-4` becomes leader immediately; recovering `node-5` reclaims leadership because Bully favors highest ID.",
        takeaway:
          "Highest-ID preemption causes extra leadership churn whenever a flaky high-ID node flaps up and down.",
      },
      {
        id: "le-exp-majority-loss",
        title: "Quorum Unavailability Under Double Failure",
        hypothesis:
          "In Quorum-Term mode during a 2|3 partition, crashing one node in Zone B drops Zone B below 3 alive nodes and halts leadership everywhere.",
        controlsToAdjust: ["Quorum-Term", "Inject 2|3 Partition", "Crash node-5 in Zone B"],
        expectedObservation:
          "Alive count in Zone B falls to 2 (< 3), so neither partition side can elect a leader.",
        takeaway:
          "Quorum election prioritizes safety (zero split-brain) over availability when fewer than a majority remain connected.",
      },
    ],
    failureScenarios: [
      {
        id: "le-fail-split-brain",
        title: "Asymmetric Network Split-Brain",
        trigger: "Router ACL or switch outage separates Zone A (2 nodes) from Zone B (3 nodes) without quorum enforcement.",
        impact: "Both partitions crown a coordinator, causing duplicate cron runs, conflicting lock grants, or diverging writes.",
        mitigation: "Require strict majority quorum (`>= floor(N/2) + 1`) for election and reject downstream writes lacking current-term fencing tokens.",
      },
      {
        id: "le-fail-flapping",
        title: "Preemption Storm from Flapping High-ID Node",
        trigger: "Highest-ID node repeatedly OOM-restarts every few seconds under Bully election.",
        impact: "Cluster wastes capacity constantly re-electing and re-initializing coordinator state.",
        mitigation: "Avoid rigid ID preemption; use term-based leases (Raft/Zab) where an existing healthy leader retains leadership until timeout/failure.",
      },
    ],
    challenge: {
      id: "le-challenge",
      title: "Eliminate Split-Brain via Majority Quorum",
      prompt:
        "Demonstrate split-brain by injecting the 2|3 partition in Bully mode, then switch to Quorum-Term while partitioned so only 1 leader exists.",
      hints: [
        "First click `Inject 2|3 Partition` while `Bully` is selected so `SPLIT-BRAIN` triggers.",
        "Next click `Quorum-Term (Majority >= 3)` without healing the partition.",
      ],
      successMessage:
        "Verified! Majority quorum prevented the 2-node minority from electing a competing leader.",
    },
    nodeExplanations: [
      {
        nodeId: "node-5",
        label: "Zone B Coordinator (node-5)",
        role: "Highest-priority peer sitting inside the 3-node Zone B majority.",
        healthyBehavior: "Holds sole leadership in Term 1 and sends periodic coordinator heartbeats.",
        failureMode: "If partitioned from Zone A under Bully mode, `node-2` also crowns itself, causing split-brain.",
        tuningTip: "Never trust coordinator status alone at storage layers; pass term/epoch fencing tokens on every write.",
      },
      {
        nodeId: "node-2",
        label: "Zone A Peer (node-2)",
        role: "Highest-priority peer inside the 2-node Zone A minority.",
        healthyBehavior: "Remains a follower deferring to Zone B's majority leader.",
        failureMode: "Erroneously becomes a second leader during a partition if the algorithm lacks majority quorum checks.",
        tuningTip: "With Quorum-Term enabled, Zone A (2 < 3) safely refuses to promote `node-2`.",
      },
    ],
    quiz: [
      {
        id: "le-q1",
        conceptTag: "election-vs-consensus",
        question: "Why is leader election NOT equivalent to full distributed consensus?",
        options: [
          {
            id: "a",
            text: "Leader election only picks a coordinator; it does not replicate an ordered state log or guarantee committed writes survive failover.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Leader election always requires at least 100 nodes while consensus works with 3.",
            whyWrong: "Both typically run on small odd-sized ensembles like 3 or 5 nodes.",
          },
          {
            id: "c",
            text: "Leader election encrypts TLS traffic whereas consensus disables TLS.",
            whyWrong: "Transport encryption is orthogonal to coordination and consensus protocols.",
          },
          {
            id: "d",
            text: "Leader election guarantees zero stale reads on async replicas automatically.",
            whyWrong: "Read freshness requires quorum/linearizable read protocols, not mere coordinator selection.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Consensus algorithms like Raft combine leader election with replicated log safety and majority commit rules; election alone only selects a temporary leader.",
      },
      {
        id: "le-q2",
        conceptTag: "quorum-math",
        question: "In a 5-node cluster split into 2 nodes and 3 nodes, how many leaders can a majority-quorum election produce?",
        options: [
          {
            id: "a",
            text: "At most 1 leader (only in the 3-node majority side).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "2 leaders—one per partition side.",
            whyWrong: "The 2-node side cannot reach majority quorum (floor(5/2) + 1 = 3).",
          },
          {
            id: "c",
            text: "0 leaders because any partition disables all 5 nodes.",
            whyWrong: "The 3-node majority side retains quorum and remains available.",
          },
          {
            id: "d",
            text: "5 leaders so every node handles local requests.",
            whyWrong: "Multi-leader local writes violate single-leader exclusivity.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because any two majorities of N nodes must intersect in at least one node, at most one partition component can hold >= 3 votes.",
      },
      {
        id: "le-q3",
        conceptTag: "bully-hazard",
        question: "What happens if a 5-node cluster runs classic highest-ID Bully election without quorum checks during a 2|3 partition?",
        options: [
          {
            id: "a",
            text: "Both sides elect their local highest-ID node (`node-2` and `node-5`), resulting in split-brain.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Zone A automatically powers off its network card.",
            whyWrong: "Nodes cannot reliably know whether peers crashed or are merely partitioned.",
          },
          {
            id: "c",
            text: "The cluster switches to consistent hashing automatically.",
            whyWrong: "Consistent hashing is a data placement scheme, not an election safety mechanism.",
          },
          {
            id: "d",
            text: "Only `node-1` can ever become leader.",
            whyWrong: "Bully favors the highest reachable ID, not the lowest.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without a quorum threshold, each isolated subgroup mistakes unreachable peers for dead nodes and elects its own local leader.",
      },
      {
        id: "le-q4",
        conceptTag: "even-cluster",
        question: "Why do production coordination clusters (etcd, ZooKeeper) prefer 3 or 5 nodes instead of 4 nodes?",
        options: [
          {
            id: "a",
            text: "Both 3 and 4 nodes have a quorum of 3, so 4 nodes tolerate only 1 failure (4-3=1)—worse fault tolerance than 3 nodes (3-2=1) at higher cost.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "TCP sockets refuse connections to even numbers of servers.",
            whyWrong: "TCP has no restriction on server counts; the constraint is quorum intersection math.",
          },
          {
            id: "c",
            text: "4-node clusters cannot compute hashes.",
            whyWrong: "Hashing has nothing to do with odd vs even consensus ensembles.",
          },
          {
            id: "d",
            text: "5-node clusters require 5/5 votes to elect a leader.",
            whyWrong: "A 5-node cluster requires only 3/5 votes, tolerating 2 failures.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "For N=4, majority is floor(4/2)+1 = 3, tolerating 4-3 = 1 failure—identical fault tolerance to N=3 (majority 2, tolerates 1 failure), while increasing replication overhead and split-vote odds.",
      },
      {
        id: "le-q5",
        conceptTag: "stale-leader",
        question: "Even with majority-quorum election, why can a paused old leader still corrupt a downstream database if not fenced?",
        options: [
          {
            id: "a",
            text: "A long GC pause or asymmetric packet delay can leave the old leader unaware a new leader was elected until its delayed writes reach the database.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Databases reject all writes from newly elected leaders.",
            whyWrong: "Databases accept writes unless configured to validate monotonic epoch/fencing tokens.",
          },
          {
            id: "c",
            text: "Quorum elections delete the database schema upon every term change.",
            whyWrong: "Elections only increment terms and select leaders.",
          },
          {
            id: "d",
            text: "Wall-clock NTP synchronization freezes TCP buffers during elections.",
            whyWrong: "NTP does not freeze kernel TCP buffers or guarantee GC-free process scheduling.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Process pauses happen after a leader checks its local lease clock; monotonic fencing tokens checked at the storage layer reject late writes from deposed leaders.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kubernetes Controller Manager (`lease` election)",
        scenario:
          "Runs multiple replicas of `kube-controller-manager` in HA clusters while using Kubernetes Lease objects backed by etcd so only one active leader runs reconciliation loops.",
        whyItFits:
          "Prevents duplicate Pod creation/deletion races while guaranteeing warm standby failover within seconds if the active replica crashes.",
      },
      {
        system: "Apache Kafka Controller Election (KRaft / ZooKeeper)",
        scenario:
          "Elects a single cluster controller responsible for broker liveness tracking and partition leader assignments across thousands of topic partitions.",
        whyItFits:
          "Centralizes metadata state transitions in one authoritative controller backed by a consensus quorum.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates duplicate execution of singleton control tasks and simplifies write coordination.",
        "Majority-quorum elections remain safe against split-brain under arbitrary network partitions.",
      ],
      cons: [
        "Introduces brief unavailability windows during failover while timeouts expire and votes complete.",
        "Single coordinator can become a control-plane bottleneck if too much data-plane work routes through it.",
      ],
      useWhen:
        "You need a single active controller for task scheduling, partition assignment, or serialized metadata updates.",
      avoidWhen:
        "Stateless HTTP services can run active-active behind a load balancer without needing a single coordinator.",
    },
    commonMisconceptions: [
      {
        misconception: "Adding leader election to two servers makes the system fault-tolerant and strongly consistent.",
        reality: "With 2 nodes, majority quorum is 2—losing 1 node breaks availability; without quorum, splitting them causes split-brain. You need >= 3 nodes and consensus/fencing.",
      },
      {
        misconception: "Once a node wins an election, it is guaranteed to be the only node sending requests downstream.",
        reality: "A deposed leader stalled in a GC pause may still hold stale sockets/requests in flight; storage fencing tokens are required for strict safety.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Simulates a fixed 5-node cluster (`node-1..node-5`) with instant round steps and binary partition connectivity (`connected` vs `split_2_3`).",
        "Models coordinator role assignment only—does not simulate replicated WAL logs or storage fencing (covered in Lessons 66 and 69).",
      ],
      limitations: [
        "Does not model asymmetric partial partitions (where A reaches B, B reaches C, but A cannot reach C) or randomized sub-millisecond RPC jitter.",
        "Simplified Bully mode immediately converges within one step round rather than animating individual `ELECTION`/`OK`/`COORDINATOR` packet hops.",
      ],
      disclaimer:
        "Educational model illustrating split-brain vs quorum safety; production systems should use battle-tested Raft/Paxos coordinators (etcd, ZooKeeper, Consul) rather than custom election code.",
    },
    keyTakeaways: [
      "Leader election picks one coordinator, whereas distributed consensus agrees on a durable replicated log.",
      "Without a majority quorum (`floor(N/2) + 1`), network partitions cause split-brain with multiple simultaneous leaders.",
      "Odd cluster sizes (3, 5) maximize fault tolerance per node compared to even sizes (2, 4).",
    ],
    glossaryTermIds: ["leader-election", "split-brain", "quorum", "quorum-term"],
    references: [
      {
        id: "ref-garcia-molina-1982",
        title: "Elections in a Distributed Computing System",
        source: "Hector Garcia-Molina, IEEE Transactions on Computers (1982)",
        kind: "paper",
        note: "Foundational paper defining the Bully and Invitation leader election algorithms and partition behavior.",
      },
      {
        id: "ref-zk-recipes-election",
        title: "Apache ZooKeeper Recipes and Solutions — Leader Election",
        source: "Apache Software Foundation",
        url: "https://zookeeper.apache.org/doc/current/recipes.html#sc_leaderElection",
        kind: "documentation",
        note: "Production pattern using ephemeral sequential znodes and watches to elect a coordinator safely.",
      },
    ],
  },

  // =========================================================================
  // 66. Raft Consensus
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-66-raft-consensus",
    slug: "raft-consensus",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 66,
    order: 2,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 25,
    prerequisites: ["t9-65-leader-election", "t6-47-quorum-reads-and-writes"],
    tags: ["raft", "consensus", "terms", "log-replication", "commit-safety"],
    title: "Raft Consensus",
    subtitle: "Election terms, randomized timeouts, majority voting, log replication, and commit safety",
    summary:
      "Simulate a 5-node Raft cluster end-to-end: watch followers race randomized election timeouts, observe split votes recover in higher terms, replicate entries via AppendEntries, and verify commit safety across a 3|2 network partition.",
    learningObjectives: [
      "Trace Raft's three node roles (Follower, Candidate, Leader) and how monotonic Terms act as a logical clock.",
      "Explain how randomized election timeouts break symmetric split votes without external coordination.",
      "Verify Raft's log replication and commit safety rules—including why a leader only commits entries from its current term once replicated on a majority.",
    ],
    theorySections: [
      {
        id: "raft-terms-and-elections",
        heading: "Election Terms, Randomized Timeouts & Majority Voting",
        summary:
          "Raft decomposes consensus into Leader Election, Log Replication, and Safety using monotonic logical terms.",
        body: "Time in Raft is divided into numbered **Terms** (`1, 2, 3...`). Every node starts as a **Follower** with a randomized election timeout (e.g., `180–320 ms`). If a follower receives no `AppendEntries` heartbeat from a valid leader before its timeout expires, it increments `currentTerm`, transitions to **Candidate**, votes for itself, and broadcasts `RequestVote` RPCs. Voters grant at most one vote per term (first-come, first-served) AND only if the candidate's log is at least as up-to-date as the voter's log (Election Restriction). Collecting `floor(N/2) + 1` votes (`3/5`) promotes the candidate to **Leader**. If two candidates split the vote (e.g., 2 votes each), neither wins; their randomized timeouts expire at different instants in the next term to break symmetry.",
        keyPoints: [
          "At most one leader can be elected in any given term because every voter casts at most one vote per term and two majorities must overlap.",
          "If a candidate or leader discovers any peer with a higher `currentTerm`, it immediately steps down to Follower.",
          "Randomized election timeouts prevent perpetual livelock during split votes without needing synchronized wall clocks.",
        ],
      },
      {
        id: "raft-replication-and-safety",
        heading: "Log Replication, Commit Safety & Omitted Production Features",
        summary:
          "A Raft leader appends client commands locally, replicates them via AppendEntries, and advances commitIndex only on majority current-term replication.",
        body: "Clients send mutations exclusively to the **Leader**, which appends `(index, term, command)` to its WAL log and sends `AppendEntries` RPCs to followers. Followers validate `prevLogIndex` and `prevLogTerm` (the Log Matching Property) and overwrite any conflicting uncommitted suffix from a crashed old leader. Once a **majority** (`>= 3/5`) persists an entry **from the leader's `currentTerm`**, the leader advances `commitIndex` and applies it to the state machine. Crucially, Raft never commits entries from *older* terms purely by counting replicas—only indirectly by committing a current-term entry after them (Figure 8 safety rule in the Raft paper). This guarantees **Leader Completeness**: any future leader is guaranteed to contain every committed entry.",
        keyPoints: [
          "Uncommitted entries on an isolated old leader are safely overwritten when the partition heals and the higher-term leader replicates its log.",
          "Minority partitions (2/5 nodes) can never reach quorum (`3`), preserving linearizability by refusing writes until healed.",
          "Our educational simulation explicitly omits production Raft mechanisms: log compaction/snapshotting (`InstallSnapshot`), dynamic membership reconfiguration (`joint consensus`), `PreVote`, and `ReadIndex`/lease reads.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "raft-consensus",
      stepLabels: [
        "Wait for randomized election timeout",
        "Elect Leader in Term 2",
        "Append & commit client writes",
        "Test split vote & 3|2 partition",
      ],
      challengeTargetSummary:
        "Elect a Raft leader, commit at least 2 log entries, and observe 3|2 partition behavior.",
      challengeValidationKey: "raft-commit-safety",
    },
    guidedSteps: [
      {
        id: "raft-step-1",
        title: "Watch Randomized Timeouts Elect a Leader",
        instruction:
          "Click `Play` (or `Step` repeatedly) until one follower's election timer expires first and wins 3+/5 votes.",
        recommendedAction: "Click `Play`, wait ~300 ms virtual time until a node turns Leader, then `Pause`.",
        observationPrompt:
          "Observe how all nodes advance to Term 2 and the new Leader resets follower timeout bars every 50 ms via AppendEntries heartbeats.",
      },
      {
        id: "raft-step-2",
        title: "Replicate & Commit Log Entries",
        instruction:
          "Click `Append Client Write` twice to append commands and replicate them to a majority.",
        recommendedAction: "Click `Append Client Write` twice and inspect the green `#1 T2`, `#2 T2` badges across nodes.",
        observationPrompt:
          "Entries turn green once replicated on >= 3/5 nodes and `Commit #2` advances.",
      },
      {
        id: "raft-step-3",
        title: "Test Split Votes and 3|2 Partitioning",
        instruction:
          "Click `Trigger Split Vote` and step forward to watch randomized timeouts recover in the next term; then toggle `Partition 3|2`.",
        recommendedAction: "Click `Trigger Split Vote`, step until a leader wins, then click `Partition 3|2` and append a write.",
        observationPrompt:
          "The 3-node majority side (`raft-1..3`) keeps committing writes while the 2-node minority (`raft-4..5`) lags behind until healed.",
      },
    ],
    experiments: [
      {
        id: "raft-exp-leader-crash",
        title: "Leader Crash & Log Preservation",
        hypothesis:
          "Crashing the current Raft leader after committing `#2` causes the remaining 4 nodes to elect a new leader that retains `#1` and `#2`.",
        controlsToAdjust: ["Commit >= 2 entries", "Crash the Leader node", "Play/Step 400 ms"],
        expectedObservation:
          "One of the surviving followers times out, increments term, wins 3+/4 remaining votes (because its log is up-to-date), and preserves `Commit #2`.",
        takeaway:
          "Raft's Election Restriction guarantees voters only elect candidates holding all committed entries.",
      },
      {
        id: "raft-exp-partition-heal",
        title: "Minority Divergence & Partition Heal",
        hypothesis:
          "Appending writes during a `3|2` partition advances the majority log while leaving the minority behind; healing syncs the minority via AppendEntries.",
        controlsToAdjust: ["Partition 3|2", "Append Client Write x2", "Heal 3|2 Partition", "Step 100 ms"],
        expectedObservation:
          "Once healed, `raft-4` and `raft-5` immediately catch up to the leader's latest log index and `commitIndex`.",
        takeaway:
          "Raft followers do not vote independently on past history—the leader's log is the single source of truth on healing.",
      },
    ],
    failureScenarios: [
      {
        id: "raft-fail-split-vote",
        title: "Symmetric Split Vote",
        trigger: "Two followers time out simultaneously and each wins 2/5 votes in the same term.",
        impact: "No candidate secures 3 votes; election stalls for one timeout period (~180–320 ms).",
        mitigation: "Each candidate draws a fresh randomized timeout so one restarts the next term earlier and wins cleanly.",
      },
      {
        id: "raft-fail-quorum-loss",
        title: "Loss of Majority Quorum (3 Crashed Nodes)",
        trigger: "Three of five Raft nodes crash or become unreachable simultaneously.",
        impact: "Surviving 2 nodes cannot elect a leader or commit any new writes (CP safety over availability).",
        mitigation: "Keep nodes across independent failure domains (3 or 5 AZs) and restore failed nodes from durable WAL storage.",
      },
    ],
    challenge: {
      id: "raft-challenge",
      title: "Prove Raft Election & Majority Commit Safety",
      prompt:
        "Elect a Raft leader in Term >= 2, commit at least 2 replicated client writes (`Commit #2`), and test a `3|2` partition.",
      hints: [
        "Press `Play` (or `Step`) until a node transitions to `LEADER`.",
        "Click `Append Client Write` twice, then click `Partition 3|2`.",
      ],
      successMessage:
        "Raft verified! Leader election, AppendEntries replication, and majority commit safety succeeded.",
    },
    nodeExplanations: [
      {
        nodeId: "raft-1",
        label: "Majority Side Node (raft-1)",
        role: "Consensus peer residing in the 3-node majority partition (`raft-1..3`).",
        healthyBehavior: "Votes once per term, appends leader entries, and advances `commitIndex` on majority replication.",
        failureMode: "If its timeout fires concurrently with another peer, causes a temporary split vote resolved next term.",
        tuningTip: "Ensure heartbeat interval (`50 ms`) is several times smaller than minimum election timeout (`180 ms`) to prevent spurious elections.",
      },
      {
        nodeId: "raft-4",
        label: "Minority Side Node (raft-4)",
        role: "Consensus peer placed on the 2-node minority side when `Partition 3|2` is active.",
        healthyBehavior: "Receives AppendEntries heartbeats and replicates every committed command.",
        failureMode: "During a partition, cannot win an election (max 2 votes < 3) and misses new writes until reconnected.",
        tuningTip: "In production, enable `PreVote` so isolated minority nodes do not bump `currentTerm` repeatedly before rejoining.",
      },
    ],
    quiz: [
      {
        id: "raft-q1",
        conceptTag: "randomized-timeouts",
        question: "How does Raft resolve repeated split votes when two candidates start elections simultaneously?",
        options: [
          {
            id: "a",
            text: "Each node draws a randomized election timeout so one candidate times out earlier in the next term and gathers a majority before peers start.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It asks an external centralized ZooKeeper node to pick the winner.",
            whyWrong: "Raft is self-contained and requires no external coordinator.",
          },
          {
            id: "c",
            text: "Both candidates remain simultaneous leaders and merge conflicting writes later.",
            whyWrong: "Raft enforces at most one leader per term and linearizable log order.",
          },
          {
            id: "d",
            text: "It lowers the quorum requirement from majority to 1 vote.",
            whyWrong: "Reducing quorum below majority breaks safety and allows split-brain.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Randomized election timeouts make split-vote ties transient and probabilistically break symmetry within one or two terms.",
      },
      {
        id: "raft-q2",
        conceptTag: "commit-safety",
        question: "When is a Raft leader allowed to mark a log entry from its `currentTerm` as committed?",
        options: [
          {
            id: "a",
            text: "Once the entry has been replicated onto a majority of nodes in the cluster (including the leader itself).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Immediately upon receiving the client's TCP packet before replicating to any follower.",
            whyWrong: "If the leader crashed right after, a new leader would lack the entry, losing committed data.",
          },
          {
            id: "c",
            text: "Only after 100% of all nodes—including crashed ones—acknowledge it.",
            whyWrong: "Requiring 100% availability would stall the entire cluster whenever a single node reboots.",
          },
          {
            id: "d",
            text: "After waiting a fixed 5-second wall-clock delay regardless of acknowledgments.",
            whyWrong: "Wall-clock delays cannot prove replication across asynchronous networks.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Majority replication ensures any future majority election overlaps with at least one node storing the committed entry.",
      },
      {
        id: "raft-q3",
        conceptTag: "election-restriction",
        question: "Why does a Raft voter reject `RequestVote` from a candidate whose log is less up-to-date than the voter's own log?",
        options: [
          {
            id: "a",
            text: "To guarantee the elected leader already holds every previously committed entry without needing to pull entries backward from followers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To force all nodes to delete their logs after every election.",
            whyWrong: "Raft preserves committed log prefixes across term transitions.",
          },
          {
            id: "c",
            text: "To maximize network bandwidth usage during partitions.",
            whyWrong: "Up-to-date checks actually avoid wasteful backward log transfers.",
          },
          {
            id: "d",
            text: "Because Raft forbids leaders from overwriting uncommitted follower entries.",
            whyWrong: "Leaders DO overwrite conflicting uncommitted follower suffixes via AppendEntries.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Raft's Election Restriction guarantees Leader Completeness: log entries only flow from Leader -> Followers.",
      },
      {
        id: "raft-q4",
        conceptTag: "stale-leader-term",
        question: "What happens if an isolated Term 2 leader reconnects to a cluster that has already elected a new leader in Term 4?",
        options: [
          {
            id: "a",
            text: "The Term 2 node sees Term 4 in an RPC/reply, immediately steps down to Follower, and overwrites any conflicting uncommitted tail with the Term 4 leader's log.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The Term 4 leader automatically resigns in favor of the older Term 2 leader.",
            whyWrong: "Higher terms always supersede lower terms.",
          },
          {
            id: "c",
            text: "Both leaders permanently split the keyspace in half.",
            whyWrong: "Raft maintains a single replicated log per consensus group.",
          },
          {
            id: "d",
            text: "The Term 2 leader forces all Term 4 committed entries to roll back.",
            whyWrong: "Committed entries in Raft are durable and never rolled back.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Higher terms act as a fencing epoch: any peer seeing a higher term transitions to Follower immediately.",
      },
      {
        id: "raft-q5",
        conceptTag: "omitted-production",
        question: "Which production Raft mechanism prevents the replicated append-only log from growing infinitely on disk?",
        options: [
          {
            id: "a",
            text: "Log Compaction & Snapshotting (`InstallSnapshot` RPC), which captures state-machine state up to an index and discards older log entries.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Deleting random entries from the middle of the log every hour.",
            whyWrong: "Deleting arbitrary log entries breaks state machine replay.",
          },
          {
            id: "c",
            text: "Switching to UDP broadcasts after 1,000 writes.",
            whyWrong: "Transport protocol does not compact disk logs.",
          },
          {
            id: "d",
            text: "Setting `commitIndex` back to 0 every midnight.",
            whyWrong: "Resetting commitIndex would re-expose uncommitted or stale indices.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Production implementations (etcd, CockroachDB, TiKV) periodically snapshot the state machine and compact earlier log prefixes using `InstallSnapshot`.",
      },
    ],
    realWorldUseCases: [
      {
        system: "etcd (Kubernetes Backing Store)",
        scenario:
          "Stores cluster state, pod schedules, config maps, and leader leases across a 3- or 5-node Raft consensus group.",
        whyItFits:
          "Requires linearizable metadata writes and strict split-brain immunity across control-plane failures.",
      },
      {
        system: "CockroachDB & TiKV (Multi-Raft Range Replication)",
        scenario:
          "Splits tables into 64 MiB sorted key ranges, where each range runs an independent Raft group across 3+ storage nodes.",
        whyItFits:
          "Combines strong serializable consistency per shard with horizontal throughput across thousands of Raft groups.",
      },
    ],
    tradeOffs: {
      pros: [
        "Provides linearizable, split-brain-safe consensus with strong Leader Completeness and clear understandability.",
        "Tolerates up to `floor((N-1)/2)` node crashes or minority network partitions with zero data loss of committed entries.",
      ],
      cons: [
        "Every write requires at least 1 WAN/AZ round trip to a majority quorum, raising write latency across distant regions.",
        "All writes funnel through a single leader per Raft group, capping write throughput to one leader's I/O and CPU unless sharded (Multi-Raft).",
      ],
      useWhen:
        "Correctness, linearizable coordination, metadata durability, or strongly consistent key-range replication is non-negotiable.",
      avoidWhen:
        "High-volume telemetry, caches, or AP multi-region active-active workloads where cross-AZ quorum RTT is unacceptable.",
    },
    commonMisconceptions: [
      {
        misconception: "Raft guarantees zero downtime during leader failures.",
        reality: "While the leader is down and election timeouts are running (hundreds of ms to seconds), writes pause until a new leader wins majority votes.",
      },
      {
        misconception: "Reading from the Raft leader locally in memory is always linearizable without checking peers.",
        reality: "A partitioned old leader might not know it was deposed; linearizable reads require `ReadIndex` quorum heartbeat confirmation or strict time-bounded leases.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Uses a fixed 5-node cluster (`raft-1..raft-5`) with seeded randomized timeouts (`180–320 ms`) and `50 ms` heartbeat ticks.",
        "Models synchronous single-step RPC convergence per `50 ms` simulation slice rather than per-packet WAN propagation queues.",
      ],
      limitations: [
        "Explicitly omits production Raft features: log compaction/snapshotting (`InstallSnapshot`), dynamic membership (`C_old,new` joint consensus), `PreVote`, and `ReadIndex`/lease reads.",
        "Assumes crash-recovery nodes retain persistent term/log state across crashes in memory without modeling disk `fsync` corruption.",
      ],
      disclaimer:
        "Simplified educational Raft state machine for learning elections, terms, and commit safety—not a drop-in production consensus library.",
    },
    keyTakeaways: [
      "Raft guarantees safety via monotonic Terms, randomized timeouts, majority quorums, and Leader Completeness.",
      "A Raft leader only commits entries from its `currentTerm` once replicated to a majority (`>= floor(N/2) + 1`).",
      "Production Raft systems extend the core protocol with `InstallSnapshot`, `PreVote`, `ReadIndex`, and dynamic membership reconfiguration.",
    ],
    glossaryTermIds: ["raft-consensus", "quorum-term", "quorum", "split-brain"],
    references: [
      {
        id: "ref-raft-paper-2014",
        title: "In Search of an Understandable Consensus Algorithm (Extended Version)",
        source: "Diego Ongaro & John Ousterhout, USENIX ATC (2014)",
        url: "https://raft.github.io/raft.pdf",
        kind: "paper",
        note: "Canonical Raft specification detailing leader election, AppendEntries log replication, Figure 8 commit safety, and snapshotting.",
      },
      {
        id: "ref-raft-site",
        title: "The Raft Consensus Algorithm Reference & Implementations",
        source: "raft.github.io",
        url: "https://raft.github.io/",
        kind: "documentation",
        note: "Official landing page linking to the Raft TLA+ spec, PhD dissertation, and production implementations.",
      },
    ],
  },

  // =========================================================================
  // 67. Heartbeat and Failure Detection
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-67-heartbeat-and-failure-detection",
    slug: "heartbeat-and-failure-detection",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 67,
    order: 3,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t2-11-load-balancer-fundamentals", "t9-65-leader-election"],
    tags: ["heartbeat", "failure-detection", "phi-accrual", "gc-pause", "suspicion"],
    title: "Heartbeat and Failure Detection",
    subtitle: "Distinguishing suspected pauses from confirmed crashes without premature failovers",
    summary:
      "Simulate periodic heartbeats, stop-the-world GC pauses, and Phi suspicion scores to see why production failure detectors separate SUSPECTED from CONFIRMED_DEAD states.",
    learningObjectives: [
      "Distinguish soft suspicion (`SUSPECTED`) from hard eviction (`CONFIRMED_DEAD`) in asynchronous networks.",
      "Explain how Stop-The-World GC pauses and WAN jitter trigger false positives when heartbeat timeouts are set too aggressively.",
      "Compare fixed binary timeouts with adaptive suspicion metrics like the Phi Accrual Failure Detector.",
    ],
    theorySections: [
      {
        id: "fd-flp-and-impossibility",
        heading: "Why Perfect Failure Detection Is Impossible in Async Networks",
        summary:
          "A silent peer looks identical from the outside whether it crashed permanently, froze in a GC pause, or suffered packet drops.",
        body: "In an asynchronous network with unbounded message delays and unpredictable OS/GC scheduling pauses, no observer can distinguish with 100% certainty between a crashed process and a slow one (**FLP impossibility context**). If a detector declares a node dead too quickly (`aggressive timeouts`), a transient 350 ms JVM/Go GC pause triggers unnecessary shard rebalancing, cache cold-starts, or split-brain failovers. Conversely, waiting too long (`60s+`) leaves dead nodes receiving traffic and stalls failover recovery. Production clusters solve this trade-off with **staged suspicion**: `ALIVE -> SUSPECTED -> CONFIRMED_DEAD`.",
        keyPoints: [
          "`SUSPECTED` halts routing new work or starts warning alerts without tearing down durable state or re-sharding partitions.",
          "`CONFIRMED_DEAD` only triggers after sustained silence or quorum/gossip agreement, authorizing failover and fencing.",
          "Under load, queueing delays on the network or receiver can delay heartbeat processing—separate control-plane heartbeat lanes from saturated data queues.",
        ],
      },
      {
        id: "fd-phi-accrual",
        heading: "Fixed Timeouts vs. Phi Accrual Failure Detection",
        summary:
          "Adaptive detectors output a continuous suspicion score (φ) calibrated to observed heartbeat arrival distributions.",
        body: "Instead of a single rigid millisecond cutoff, the **Phi Accrual Failure Detector** (used in Apache Cassandra and Akka Cluster) records a sliding window of recent heartbeat inter-arrival times and computes `φ(t_now)`—a continuous likelihood score measuring how anomalous the current silence is relative to recent network jitter. During smooth LAN operation, `φ` climbs sharply on a real crash; during noisy cross-AZ jitter, the wider variance keeps `φ` moderate until a genuine outage occurs. Application layers can then react progressively (e.g., stop speculative retries at `φ = 3`, mark `SUSPECTED` at `φ = 4`, evict at `φ = 8`).",
        keyPoints: [
          "Separating `SUSPECTED` (soft) from `CONFIRMED_DEAD` (hard) absorbs brief GC pauses without cascading rebalances.",
          "Gossip-based detectors (SWIM) combine direct probes with indirect peer-ping checks to avoid single-link false positives.",
          "Never use process-level heartbeats alone to prove a peer cannot write to storage—pair failure detection with fencing/leases.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "heartbeat-failure-detection",
      stepLabels: [
        "Observe healthy heartbeats",
        "Inject 350 ms GC pause",
        "Verify SUSPECTED -> ALIVE recovery",
        "Crash worker -> CONFIRMED_DEAD",
      ],
      challengeTargetSummary:
        "Survive a 350 ms GC pause via SUSPECTED -> ALIVE recovery (0 false confirmations), then confirm a real crash as CONFIRMED_DEAD.",
      challengeValidationKey: "fd-suspicion-vs-crash",
    },
    guidedSteps: [
      {
        id: "fd-step-1",
        title: "Establish Healthy Heartbeat Baseline",
        instruction:
          "Ensure `Safe Timeouts (250/650 ms)` are active and press `Play` for ~300 ms.",
        recommendedAction: "Click `Play` and watch green `heartbeat` samples arrive every ~100 ms with `φ = 0`.",
        observationPrompt:
          "Normal jitter keeps silence well below the 250 ms suspicion threshold.",
      },
      {
        id: "fd-step-2",
        title: "Survive a 350 ms GC Pause Without False Eviction",
        instruction:
          "Click `Inject 350 ms GC Pause` while playing and watch `worker-1` transition `ALIVE -> SUSPECTED -> ALIVE`.",
        recommendedAction: "Click `Inject 350 ms GC Pause` and wait ~500 ms virtual time.",
        observationPrompt:
          "`worker-1` enters `SUSPECTED` at 250 ms, but resumes heartbeats at 350 ms before reaching `650 ms`, keeping False Confirmations at `0`.",
      },
      {
        id: "fd-step-3",
        title: "Confirm a Real Process Crash",
        instruction:
          "Click `Crash Worker` and let silence exceed `650 ms` until `CONFIRMED_DEAD` triggers.",
        recommendedAction: "Click `Crash Worker` and watch `ALIVE -> SUSPECTED -> CONFIRMED_DEAD`.",
        observationPrompt:
          "Confirmed Crashes increments to `1`, showing reliable detection once silence outlasts transient pause windows.",
      },
    ],
    experiments: [
      {
        id: "fd-exp-aggressive-false-positive",
        title: "False Eviction Under Aggressive Timeouts",
        hypothesis:
          "Switching to `Aggressive Timeouts (150/300 ms)` and injecting a 350 ms GC pause will cause a false `CONFIRMED_DEAD` eviction on a living worker.",
        controlsToAdjust: ["Reset", "Select Aggressive Timeouts (150/300 ms)", "Inject 350 ms GC Pause", "Play"],
        expectedObservation:
          "At `300 ms`, `False Confirmations` increments to `1` right before the worker wakes up at `350 ms`.",
        takeaway:
          "Setting dead timeouts shorter than worst-case GC/scheduler pauses triggers self-inflicted failovers under load.",
      },
      {
        id: "fd-exp-recovery-after-crash",
        title: "Worker Restart & Phi Reset",
        hypothesis:
          "Restarting a `CONFIRMED_DEAD` worker resets its silence timer and returns `φ` to `0.00` once fresh heartbeats arrive.",
        controlsToAdjust: ["Crash Worker until CONFIRMED_DEAD", "Click Restart Worker", "Step 200 ms"],
        expectedObservation:
          "State transitions back to `ALIVE` and `φ` drops immediately to `0.00`.",
        takeaway:
          "Recovered nodes should re-register with a fresh incarnation/epoch ID so old gossip suspicions do not linger.",
      },
    ],
    failureScenarios: [
      {
        id: "fd-fail-gc-storm",
        title: "GC Pause Cascade False Positives",
        trigger: "Heavy allocation pressure triggers 400 ms Stop-The-World GC pauses across JVM/Go workers while dead timeout is 300 ms.",
        impact: "Cluster falsely declares healthy workers dead, shifting load onto remaining nodes and causing cascading OOMs.",
        mitigation: "Separate `SUSPECTED` from `CONFIRMED_DEAD`, widen confirmation timeouts beyond p99.9 pause durations, and use indirect gossip probes (SWIM).",
      },
      {
        id: "fd-fail-gray-failure",
        title: "Gray Failure (Heartbeats Succeed While Data Path Hangs)",
        trigger: "Worker heartbeat thread remains alive on a separate goroutine/thread while database connection pool is deadlocked.",
        impact: "Heartbeat detector keeps reporting `ALIVE`, hiding a broken service from load balancers.",
        mitigation: "Couple liveness probes with readiness checks that verify critical dependency health and tail-latency SLIs.",
      },
    ],
    challenge: {
      id: "fd-challenge",
      title: "Separate Transient Suspicion from Confirmed Crash",
      prompt:
        "Prove safe failure detection: trigger a `SUSPECTED -> ALIVE` recovery during a 350 ms GC pause (0 false confirmations), then trigger a genuine `CONFIRMED_DEAD` via `Crash Worker`.",
      hints: [
        "Keep `Safe Timeouts (250/650 ms)` selected so `350 ms` triggers `SUSPECTED` without crossing `650 ms`.",
        "After `worker-1` recovers back to `ALIVE`, click `Crash Worker` and let `Play`/`Step` advance past `650 ms`.",
      ],
      successMessage:
        "Verified! Transient pauses were absorbed as soft suspicion while a true crash was cleanly confirmed.",
    },
    nodeExplanations: [
      {
        nodeId: "worker-1",
        label: "Monitored Worker (worker-1)",
        role: "Target process emitting periodic 100 ms heartbeats subject to jitter, GC pauses, or crashes.",
        healthyBehavior: "Delivers steady heartbeats keeping `φ` near `0` and state `ALIVE`.",
        failureMode: "Stops heartbeats temporarily (GC pause) or permanently (process crash).",
        tuningTip: "Emit heartbeats from a lightweight health loop, while separately exporting readiness metrics to catch gray failures.",
      },
      {
        nodeId: "detector",
        label: "Failure Detector State Machine",
        role: "Evaluates silence duration and Phi suspicion score against `suspicionThresholdMs` and `confirmDeadTimeoutMs`.",
        healthyBehavior: "Transitions `ALIVE -> SUSPECTED` on brief silence and heals cleanly if heartbeats resume.",
        failureMode: "Prematurely fires `CONFIRMED_DEAD` when timeouts are tuned shorter than expected GC pauses or WAN blips.",
        tuningTip: "Tune `confirmDeadTimeoutMs` above realistic p99.9 pause + jitter windows, or use SWIM indirect probes.",
      },
    ],
    quiz: [
      {
        id: "fd-q1",
        conceptTag: "suspected-vs-confirmed",
        question: "Why do distributed systems like SWIM and Cassandra separate `SUSPECTED` from `CONFIRMED_DEAD`?",
        options: [
          {
            id: "a",
            text: "To avoid triggering expensive shard rebalances or failovers on brief GC pauses or transient packet drops while still pausing risky work quickly.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because TCP prevents sending heartbeats more than once per minute.",
            whyWrong: "Heartbeats commonly run every 100 ms to 1 s.",
          },
          {
            id: "c",
            text: "So crashed nodes automatically resurrect themselves without restarting.",
            whyWrong: "Suspicion windows absorb transient stalls; permanently crashed processes still require restart/failover.",
          },
          {
            id: "d",
            text: "To eliminate the need for network timeouts completely.",
            whyWrong: "Suspicion itself relies on latency/timeout thresholds.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Staged suspicion gives peers a chance to prove liveness (or answer indirect probes) before paying the heavy cost of cluster reconfiguration.",
      },
      {
        id: "fd-q2",
        conceptTag: "phi-accrual",
        question: "How does a Phi Accrual Failure Detector differ from a fixed binary heartbeat timeout?",
        options: [
          {
            id: "a",
            text: "It outputs a continuous suspicion score (`φ`) derived from historical heartbeat inter-arrival distributions instead of a rigid hard cutoff.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It replaces heartbeats with cryptographic zero-knowledge proofs.",
            whyWrong: "Phi Accrual still monitors periodic heartbeats; it changes the statistical scoring model.",
          },
          {
            id: "c",
            text: "It guarantees 0 ms detection latency with zero false positives.",
            whyWrong: "No asynchronous detector can achieve zero latency and zero false positives simultaneously.",
          },
          {
            id: "d",
            text: "It requires synchronized atomic GPS clocks on every microservice.",
            whyWrong: "It measures local inter-arrival intervals on the receiver, needing no synchronized cross-node clocks.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Phi Accrual adapts to varying network jitter and lets different subsystems pick action thresholds matching their risk tolerance.",
      },
      {
        id: "fd-q3",
        conceptTag: "gc-pause",
        question: "Suppose `confirmDeadTimeoutMs = 300 ms` and a healthy worker experiences a `350 ms` Stop-The-World GC pause. What happens?",
        options: [
          {
            id: "a",
            text: "The detector fires a false-positive `CONFIRMED_DEAD` eviction at 300 ms just before the worker resumes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The worker stays `ALIVE` with `φ = 0` throughout the entire 350 ms pause.",
            whyWrong: "A paused worker cannot transmit heartbeats, so silence climbs to 350 ms.",
          },
          {
            id: "c",
            text: "The detector automatically increases `confirmDeadTimeoutMs` to 10 seconds before 300 ms passes.",
            whyWrong: "Fixed thresholds do not auto-stretch mid-pause.",
          },
          {
            id: "d",
            text: "The GC pause cancels all client TCP connections on the load balancer.",
            whyWrong: "The false eviction comes from the failure detector threshold being shorter than the pause.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "False confirmations happen whenever hard eviction timeouts are tighter than realistic worst-case pause + jitter tails.",
      },
      {
        id: "fd-q4",
        conceptTag: "gray-failure",
        question: "What is a 'gray failure' that basic heartbeat pings often miss?",
        options: [
          {
            id: "a",
            text: "A node's heartbeat thread keeps replying `200 OK` while its application request path (e.g., DB pool or disk I/O) is wedged or dropping traffic.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "A server whose chassis LED turns gray instead of green.",
            whyWrong: "Gray failure refers to partial/asymmetric degradation, not physical LEDs.",
          },
          {
            id: "c",
            text: "A planned rolling deployment with zero errors.",
            whyWrong: "Planned deployments are healthy lifecycle transitions.",
          },
          {
            id: "d",
            text: "A complete power outage on an entire rack.",
            whyWrong: "Total power loss is a clean fail-stop crash, easily caught by heartbeats.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Checking only shallow ping/heartbeat endpoints misses partial subsystem hangs; pair liveness with dependency-aware readiness and SLI monitoring.",
      },
      {
        id: "fd-q5",
        conceptTag: "swim-indirect",
        question: "How does the SWIM protocol reduce false suspicions caused by a single congested network link between Node A and Node B?",
        options: [
          {
            id: "a",
            text: "When Node A's direct ping to B times out, A asks `k` random peer nodes to send indirect `ping-req` probes to B before marking B suspected.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Node A broadcasts full database snapshots to every peer every 10 ms.",
            whyWrong: "SWIM gossips compact membership updates, not full snapshots.",
          },
          {
            id: "c",
            text: "Node A disables failure detection permanently on first timeout.",
            whyWrong: "Disabling detection leaves dead nodes in the pool.",
          },
          {
            id: "d",
            text: "Node A reboots Node B's kernel via SSH immediately.",
            whyWrong: "Indirect probing verifies reachability without destructive reboots.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Indirect probing bypasses point-to-point asymmetric link glitches and requires independent corroboration.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Apache Cassandra & Akka Cluster",
        scenario:
          "Uses Phi Accrual Failure Detectors over gossip heartbeats so nodes tolerate transient JVM GC pauses and WAN jitter without flapping ring ownership.",
        whyItFits:
          "Continuous `φ` thresholds avoid brittle hardcoded timeouts across diverse cloud network conditions.",
      },
      {
        system: "HashiCorp Serf / Consul (SWIM Gossip)",
        scenario:
          "Combines direct probes, indirect peer `ping-req` probes, and a `Suspect` refutation period before declaring a cluster member `Dead`.",
        whyItFits:
          "Gives a falsely suspected node a brief window to broadcast an `Alive` refutation message before service discovery evicts it.",
      },
    ],
    tradeOffs: {
      pros: [
        "Staged suspicion (`ALIVE -> SUSPECTED -> CONFIRMED_DEAD`) cuts false-positive rebalances during GC pauses and transient jitter.",
        "Adaptive Phi scoring adjusts naturally to noisy networks without manual per-link tuning.",
      ],
      cons: [
        "Longer confirmation windows delay true-crash detection and failover recovery time (higher RTO).",
        "Gossip and heartbeat traffic consumes background bandwidth and CPU at large cluster scales (thousands of nodes).",
      ],
      useWhen:
        "Cluster membership, service discovery, or consensus groups must detect crashed peers reliably across imperfect networks.",
      avoidWhen:
        "Relying exclusively on shallow heartbeats as proof of end-to-end health without checking readiness/SLIs or storage fencing.",
    },
    commonMisconceptions: [
      {
        misconception: "If a heartbeat times out after 200 ms, the remote process has definitely crashed.",
        reality: "Network congestion, packet loss, CPU starvation, or a GC pause can silence heartbeats temporarily while the process is still alive.",
      },
      {
        misconception: "Making heartbeat intervals and timeouts as tiny as possible (e.g., 10 ms) always improves reliability.",
        reality: "Hyper-aggressive timeouts explode false-positive evictions and can trigger cluster-wide cascading failure storms.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models a single monitored worker (`100 ms` heartbeat cadence) with configurable suspicion and dead confirmation thresholds plus deterministic seeded jitter.",
        "Uses a linear scaled Phi approximation (`silenceMs / (interval + 0.5 * jitter)`) rather than full Gaussian/exponential CDF integration.",
      ],
      limitations: [
        "Does not model multi-peer SWIM indirect `ping-req` gossip refutations or gray-failure deadlock separation.",
        "Assumes monotonic local timer ticks on the observer without observer-side clock stalls.",
      ],
      disclaimer:
        "Educational failure-detector simulation; validate heartbeat intervals against real p99.9 pause profiles and dependency readiness probes in production.",
    },
    keyTakeaways: [
      "Asynchrony makes perfect failure detection impossible—every detector balances detection speed against false positives.",
      "Separating `SUSPECTED` from `CONFIRMED_DEAD` absorbs transient GC pauses and packet jitter without premature failovers.",
      "Pair failure detection with readiness checks (for gray failures) and fencing tokens (for stale processes).",
    ],
    glossaryTermIds: ["phi-accrual", "health-check", "split-brain", "tail-latency"],
    references: [
      {
        id: "ref-phi-accrual-2004",
        title: "The φ Accrual Failure Detector",
        source: "N. Hayashibara, X. Défago, R. Yared, T. Katayama — IEEE SRDS (2004)",
        kind: "paper",
        note: "Introduces continuous suspicion levels (`φ`) computed from sampled heartbeat inter-arrival histories.",
      },
      {
        id: "ref-chandra-toueg-1996",
        title: "Unreliable Failure Detectors for Reliable Distributed Systems",
        source: "T. D. Chandra & S. Toueg — Journal of the ACM (1996)",
        kind: "paper",
        note: "Formalizes completeness and accuracy properties of unreliable failure detectors in asynchronous systems.",
      },
    ],
  },

  // =========================================================================
  // 68. Vector Clocks
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-68-vector-clocks",
    slug: "vector-clocks",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 68,
    order: 4,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t6-46-strong-vs-eventual-consistency", "t6-44-cap-theorem"],
    tags: ["vector-clocks", "causality", "happens-before", "concurrent-events", "crdt"],
    title: "Vector Clocks",
    subtitle: "Capturing causal history and detecting concurrent conflicts without synchronized wall clocks",
    summary:
      "Trigger local writes and out-of-order async messages across a 3-replica cluster to watch vector clocks merge element-wise maxes, prove happens-before chains, and flag concurrent conflicting updates.",
    learningObjectives: [
      "Apply the three vector clock update rules (local increment, send attach, receive element-wise max + increment).",
      "Distinguish causal dominance (`VC(A) -> VC(B)`) from concurrent conflicting events (`VC(A) || VC(B)`).",
      "Explain why physical wall clocks (NTP) and scalar Lamport clocks cannot detect concurrency accurately on their own.",
    ],
    theorySections: [
      {
        id: "vc-why-wall-clocks-fail",
        heading: "Why Wall Clocks & Scalar Lamport Clocks Are Not Enough",
        summary:
          "Physical clocks drift across machines, and scalar Lamport timestamps cannot tell causality apart from concurrency.",
        body: "Relying on wall-clock timestamps (`Last-Write-Wins` via `Date.now()` / NTP) to order writes across distributed replicas is hazardous: NTP clock skew of even tens of milliseconds can cause a causally *older* write on a fast clock to overwrite a causally *newer* write on a slow clock—silently losing data. Scalar **Lamport Clocks** fix clock drift (`A -> B` implies `L(A) < L(B)`), but the converse is **false**: seeing `L(A) = 3` and `L(B) = 5` does NOT tell you whether `A` caused `B` or `A` and `B` happened concurrently! **Vector Clocks** extend this to an array of `N` counters—one per node—so `VC(A) < VC(B)` **if and only if** `A` causally precedes `B` (`A -> B`).",
        keyPoints: [
          "Physical wall clocks drift; using raw timestamps for LWW silently discards concurrent or causally newer updates.",
          "Vector clocks capture the exact **happens-before** partial order: `A -> B` iff `∀i, VC(A)[i] <= VC(B)[i]` and `VC(A) != VC(B)`.",
          "If neither vector dominates (`VC(A)[i] > VC(B)[i]` for some `i` and `VC(A)[j] < VC(B)[j]` for some `j`), the events are **concurrent** (`A || B`).",
        ],
      },
      {
        id: "vc-rules-and-scaling",
        heading: "Update Rules, Conflict Detection & Metadata Growth Trade-Offs",
        summary:
          "Vector clocks detect exact conflicts in AP/leaderless stores, at the cost of O(N) vector metadata per writer.",
        body: "Each replica `i` maintains `VC[0..N-1]`: (1) On a **local event**, increment `VC[i] += 1`; (2) On **send**, increment `VC[i] += 1` and attach `VC` to the message; (3) On **receive** of message `m`, merge `VC[k] = max(VC[k], m.VC[k])` for all `k`, then increment `VC[i] += 1`. In AP systems like Amazon Dynamo or Riak, storing a vector clock alongside each object version lets the database safely overwrite causally older versions while surfacing **concurrent siblings** (`A || B`) for application merge or CRDT resolution. The major caveat is metadata growth: if client IDs rather than bounded replica IDs enter the vector, vectors grow unboundedly and require pruning or Dotted Version Vectors (DVVs).",
        keyPoints: [
          "Always merge element-wise max before incrementing the receiver's own counter on message delivery.",
          "Concurrent siblings (`A || B`) expose write conflicts cleanly instead of silently clobbering user data.",
          "In systems with millions of ephemeral clients, use server/replica-keyed Version Vectors or Dotted Version Vectors rather than per-client vectors.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "vector-clocks",
      stepLabels: [
        "Trigger local writes on Replicas A & B",
        "Send & deliver async sync message",
        "Create independent concurrent writes",
        "Compare events for -> vs ||",
      ],
      challengeTargetSummary:
        "Produce a delivered message and two concurrent events, then verify `|| (CONCURRENT CONFLICT)` in the causal comparator.",
      challengeValidationKey: "vc-concurrent-conflict",
    },
    guidedSteps: [
      {
        id: "vc-step-1",
        title: "Build a Causal Chain via Message Delivery",
        instruction:
          "Trigger a local event on Replica `A`, click `Send -> B`, and deliver the in-flight message to `B`.",
        recommendedAction: "Click `+ Local Event` on A, `Send -> B`, then click the `Deliver A->B` button.",
        observationPrompt:
          "Notice `B` takes element-wise max with `A`'s vector and increments slot B (`[2, 1, 0]`), strictly dominating `A`'s earlier events (`->`).",
      },
      {
        id: "vc-step-2",
        title: "Create Divergent Concurrent Writes",
        instruction:
          "Without sending another message between `A` and `B`, click `+ Local Event` on `A` and `+ Local Event` on `B` (or click `Load Concurrent Conflict Demo`).",
        recommendedAction: "Click `+ Local Event` on both `A` and `B` independently.",
        observationPrompt:
          "`A`'s slot advances while `B`'s slot advances independently (e.g., `[3,0,0]` vs `[2,2,0]`), raising the concurrent pairs counter.",
      },
      {
        id: "vc-step-3",
        title: "Inspect Causal vs. Concurrent Comparisons",
        instruction:
          "Select the two independent writes in the Causal Order Comparator dropdowns.",
        recommendedAction: "Choose the concurrent events on `A` and `B` in `Event 1` and `Event 2`.",
        observationPrompt:
          "The comparator flags `|| (CONCURRENT CONFLICT)` because neither vector dominates in all positions.",
      },
    ],
    experiments: [
      {
        id: "vc-exp-out-of-order",
        title: "Out-of-Order Message Delivery Still Preserves Causality",
        hypothesis:
          "Sending two messages (`A -> C` and `B -> C`) and delivering the second message before the first preserves true causal ancestry on `C`.",
        controlsToAdjust: ["Reset", "Send A->C", "Local B", "Send B->C", "Deliver B->C first, then A->C"],
        expectedObservation:
          "Element-wise `max` merges both histories cleanly without losing earlier slots regardless of network arrival order.",
        takeaway:
          "Vector clocks rely on monotonic per-slot maxima, making causal merging associative and commutative.",
      },
      {
        id: "vc-exp-transitive",
        title: "Transitive Causality Across Three Replicas (A → B → C)",
        hypothesis:
          "If `A` sends to `B` and `B` later sends to `C`, `A`'s original event causally precedes `C`'s receive event (`happens-before`) even though `A` never talked to `C` directly.",
        controlsToAdjust: ["Reset", "Local A", "Send A->B & Deliver", "Send B->C & Deliver", "Compare first A event vs last C event"],
        expectedObservation:
          "Comparator displays `→ (happens-before)` because `C`'s vector holds `A`'s counter transitively.",
        takeaway:
          "Transitivity (`A -> B` and `B -> C` implies `A -> C`) falls naturally out of element-wise max propagation.",
      },
    ],
    failureScenarios: [
      {
        id: "vc-fail-lww-silent-loss",
        title: "Silent Overwrite Under Physical Wall-Clock LWW",
        trigger: "Replica B's NTP clock drifts 50 ms behind Replica A; B writes after reading A's item, yet carries a smaller wall timestamp.",
        impact: "Last-Write-Wins discards B's causally newer edit silently, causing lost shopping-cart items or stale permissions.",
        mitigation: "Track causality with Vector Clocks / Version Vectors so causally newer writes always win and truly concurrent writes surface for merge.",
      },
      {
        id: "vc-fail-vector-explosion",
        title: "Unbounded Vector Growth from Ephemeral Client IDs",
        trigger: "System adds a unique vector slot per mobile client ID instead of per storage replica.",
        impact: "Object metadata swells to kilobytes per row, exhausting memory and network bandwidth.",
        mitigation: "Key version vectors by bounded storage server/shard IDs (and use Dotted Version Vectors) with periodic pruning of retired entries.",
      },
    ],
    challenge: {
      id: "vc-challenge",
      title: "Detect a Concurrent Conflict via Vector Clocks",
      prompt:
        "Demonstrate both causal message merging and conflict detection: ensure at least one message has been delivered, create concurrent events, and select a concurrent pair (`||`) in the comparator.",
      hints: [
        "You can click `Load Concurrent Conflict Demo` to generate a delivered sync plus two concurrent offline writes.",
        "Then select the final `A` write and final `B` write in Event 1 / Event 2 so `|| (CONCURRENT CONFLICT)` appears.",
      ],
      successMessage:
        "Causality verified! You distinguished transitive happens-before order from concurrent conflicting updates.",
    },
    nodeExplanations: [
      {
        nodeId: "A",
        label: "Replica A",
        role: "Maintains counter index 0 (`[A, B, C]`), incrementing slot 0 on every local write or message send.",
        healthyBehavior: "Merges incoming peer vectors cleanly and exposes causal history to downstream readers.",
        failureMode: "Offline writes during a partition advance slot 0 independently, creating concurrent conflicts with Replica B.",
        tuningTip: "Return the latest vector clock context token to clients on reads so subsequent writes carry causal ancestry.",
      },
      {
        nodeId: "B",
        label: "Replica B",
        role: "Maintains counter index 1 (`[A, B, C]`), incrementing slot 1 on local events and message deliveries.",
        healthyBehavior: "Updates `[max(a), max(b)+1, max(c)]` when receiving async messages from A or C.",
        failureMode: "If a write happens before receiving A's latest sync, produces incomparable vectors `[2,1,0] || [1,2,0]`.",
        tuningTip: "Resolve concurrent siblings semantically (e.g., set union for shopping carts / CRDTs) rather than arbitrary LWW drops.",
      },
    ],
    quiz: [
      {
        id: "vc-q1",
        conceptTag: "concurrent-comparison",
        question: "Given Event X with vector `[2, 1, 0]` and Event Y with vector `[1, 2, 0]`, what is their causal relationship?",
        options: [
          {
            id: "a",
            text: "Concurrent (`X || Y`): neither vector is <= the other in every coordinate.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "X happens-before Y because `1 < 2` in the second slot.",
            whyWrong: "Slot 0 has `2 > 1`, so X does NOT precede Y.",
          },
          {
            id: "c",
            text: "Y happens-before X because Y comes alphabetically later.",
            whyWrong: "Event labels have no bearing on vector dominance.",
          },
          {
            id: "d",
            text: "Equal (`X = Y`) because both vectors sum to 3.",
            whyWrong: "Vector comparison is coordinate-wise, not by element sum.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "`X[0] > Y[0]` (`2 > 1`) while `X[1] < Y[1]` (`1 < 2`), proving neither event causally knew about the other.",
      },
      {
        id: "vc-q2",
        conceptTag: "merge-rule",
        question: "Replica B (`VC = [1, 2, 0]`) receives a message from Replica A carrying `VC = [3, 1, 2]`. What is Replica B's new vector clock?",
        options: [
          {
            id: "a",
            text: "`[3, 3, 2]` — element-wise max `[3, 2, 2]` plus `+1` on B's own index (1).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`[4, 3, 2]` — adding both vectors component by component.",
            whyWrong: "Vector clocks take element-wise `max`, never addition across peer slots.",
          },
          {
            id: "c",
            text: "`[3, 1, 2]` — overwriting B's clock directly with A's clock.",
            whyWrong: "Overwriting would erase B's own prior event (`2 > 1`) and omit the receive increment.",
          },
          {
            id: "d",
            text: "`[3, 2, 2]` — element-wise max without incrementing B's index.",
            whyWrong: "The receive event itself must increment the receiver's own index by 1.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Taking `max([1,2,0], [3,1,2]) = [3,2,2]` and incrementing B's slot `1` yields `[3,3,2]`.",
      },
      {
        id: "vc-q3",
        conceptTag: "lamport-limitation",
        question: "Why can a Vector Clock detect concurrent events whereas a single scalar Lamport Clock cannot?",
        options: [
          {
            id: "a",
            text: "A scalar Lamport clock enforces `A -> B => L(A) < L(B)` but not the converse; incomparable branches collapse onto total scalar numbers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Lamport clocks only work when all nodes run on the same CPU core.",
            whyWrong: "Lamport clocks work across distributed processes; they simply capture a weaker guarantee than vector clocks.",
          },
          {
            id: "c",
            text: "Vector clocks synchronize atomic hardware oscillators over fiber.",
            whyWrong: "Vector clocks are purely logical counters requiring no physical clock sync.",
          },
          {
            id: "d",
            text: "Lamport clocks always decrease backward on network partitions.",
            whyWrong: "Lamport clocks are monotonically increasing.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Vector clocks provide an if-and-only-if isomorphism (`A -> B <=> VC(A) < VC(B)`), enabling exact conflict detection.",
      },
      {
        id: "vc-q4",
        conceptTag: "metadata-growth",
        question: "What happens if an API attaches a vector clock entry for every unique client device ID instead of storage replica IDs?",
        options: [
          {
            id: "a",
            text: "Vector metadata grows linearly with millions of clients (`O(clients)`), bloating storage and payloads.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Causality detection stops working for 3-node clusters.",
            whyWrong: "The math still works, but vector size becomes operationally unmanageable.",
          },
          {
            id: "c",
            text: "The database automatically converts into a strict CP Raft store.",
            whyWrong: "Metadata keying does not transform AP eventual consistency into CP Raft.",
          },
          {
            id: "d",
            text: "Each client's browser clock becomes synchronized to 1 nanosecond.",
            whyWrong: "Logical vectors do not alter physical clock accuracy.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "This was a famous lesson in early Dynamo/Riak deployments, leading to server-keyed Version Vectors and Dotted Version Vectors (DVVs).",
      },
      {
        id: "vc-q5",
        conceptTag: "sibling-resolution",
        question: "When a vector-clock-backed store detects two concurrent sibling writes (`A || B`), what should the system or application do?",
        options: [
          {
            id: "a",
            text: "Merge the concurrent siblings using domain-specific conflict resolution (e.g., CRDTs or union of cart items) and write back a new version dominating both vectors.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Delete the entire key permanently so neither value survives.",
            whyWrong: "Deleting data destroys both valid updates.",
          },
          {
            id: "c",
            text: "Keep returning both siblings forever without ever merging vectors.",
            whyWrong: "Sibling explosion degrades reads; merging writes a resolved successor dominating both parent vectors.",
          },
          {
            id: "d",
            text: "Reject all future reads across every unrelated shard.",
            whyWrong: "Conflicts are scoped to that specific key's concurrent versions.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Read-repair or application merge creates a causally descendant version whose vector clock dominates both conflicting siblings.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Amazon Dynamo & Riak KV",
        scenario:
          "Maintains version vectors / dotted version vectors on shopping cart and user objects across AP multi-master replicas.",
        whyItFits:
          "Allows writes to remain available during partitions while accurately flagging concurrent sibling versions for merge instead of silent LWW loss.",
      },
      {
        system: "Voldemort & Conflict-Free Replicated Data Types (CRDTs)",
        scenario:
          "Pairs causal vector summaries with deterministic state-based or delta-state CRDTs across geo-distributed edge nodes.",
        whyItFits:
          "Guarantees eventual convergence without a central coordinator while tracking causal readiness.",
      },
    ],
    tradeOffs: {
      pros: [
        "Accurately distinguishes causal ancestry (`->`) from true concurrent conflicts (`||`) without relying on synchronized wall clocks.",
        "Enables high write availability in AP/leaderless replication while preventing silent data overwrites.",
      ],
      cons: [
        "Requires `O(N)` vector size per object version (where `N` is the number of replicas/actors) and garbage collection/pruning.",
        "Applications must implement conflict-merge semantics (CRDTs or sibling reconciliation) when `||` occurs.",
      ],
      useWhen:
        "Building leaderless, multi-leader, or offline-first AP replication where write conflicts must be detected accurately rather than silently dropped.",
      avoidWhen:
        "A single-leader or Raft/Paxos linearizable store already serializes all writes on one authoritative log.",
    },
    commonMisconceptions: [
      {
        misconception: "Vector clocks automatically resolve write conflicts.",
        reality: "Vector clocks only *detect* whether two versions are causally ordered or concurrent; resolving concurrent siblings still requires CRDTs or merge logic.",
      },
      {
        misconception: "Checking `VC(A)[0] < VC(B)[0]` is enough to say A happened before B.",
        reality: "You must check *every* index (`∀i, VC(A)[i] <= VC(B)[i]` and `VC(A) != VC(B)`); otherwise concurrent events look ordered.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Fixed 3-process cluster (`A`, `B`, `C`) with explicit manual local events and point-to-point message delivery.",
        "Assumes static actor set (`N = 3`) so vector dimensionality never changes mid-run.",
      ],
      limitations: [
        "Does not simulate Dotted Version Vectors (DVVs), sibling garbage collection, or dynamic membership pruning.",
        "Models causality over explicit messages rather than quorum read-repair workflows.",
      ],
      disclaimer:
        "Educational causal-ordering sandbox; production AP stores typically implement server-side Dotted Version Vectors or Hybrid Logical Clocks.",
    },
    keyTakeaways: [
      "Vector clocks track per-node logical counters so `A -> B` holds if and only if `VC(A) < VC(B)` across all positions.",
      "Incomparable vectors (`A || B`) identify concurrent updates that require semantic merge or CRDT resolution.",
      "Key vectors by bounded storage replicas (not unbounded clients) to avoid metadata explosion.",
    ],
    glossaryTermIds: ["vector-clock", "happens-before", "eventual-consistency", "cap-theorem"],
    references: [
      {
        id: "ref-lamport-1978",
        title: "Time, Clocks, and the Ordering of Events in a Distributed System",
        source: "Leslie Lamport, Communications of the ACM (1978)",
        kind: "paper",
        note: "Defines the formal happens-before partial order (→) and scalar logical clocks.",
      },
      {
        id: "ref-dynamo-2007",
        title: "Dynamo: Amazon's Highly Available Key-value Store",
        source: "DeCandia et al., ACM SOSP (2007)",
        kind: "paper",
        note: "Demonstrates real-world vector clock usage for shopping cart conflict detection and discusses vector size pruning.",
      },
    ],
  },

  // =========================================================================
  // 69. Distributed Locks and Fencing Tokens
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-69-distributed-locks-and-fencing-tokens",
    slug: "distributed-locks-and-fencing-tokens",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 69,
    order: 5,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t4-31-optimistic-vs-pessimistic-locking", "t9-66-raft-consensus"],
    tags: ["distributed-locks", "fencing-tokens", "leases", "gc-pause", "correctness"],
    title: "Distributed Locks and Fencing Tokens",
    subtitle: "Lease expiration hazards, GC-paused stale clients, and monotonic storage fencing",
    summary:
      "Simulate a client holding a lock lease that pauses in Stop-The-World GC past its TTL, letting a second client acquire the lock—and prove why only storage-checked fencing tokens prevent silent data corruption.",
    learningObjectives: [
      "Distinguish efficiency locks (avoiding duplicate work) from correctness locks (preventing concurrent data corruption).",
      "Trace how lease expiration plus a Stop-The-World GC pause or packet delay creates two clients believing they both hold the lock.",
      "Demonstrate how monotonic fencing tokens validated by the storage layer reject late writes from stale lock holders.",
    ],
    theorySections: [
      {
        id: "dl-leases-are-not-enough",
        heading: "Why Lease-Based Locks Alone Fail Under Process Pauses",
        summary:
          "Checking a local lease timer before sending a network write still leaves a race window between check and storage arrival.",
        body: "Distributed locks are typically implemented with time-bounded **leases** (TTLs) so a crashed client does not hold a mutex forever. However, leases solve liveness at the cost of safety if you rely on the client alone: suppose `client-a` acquires a 400 ms lease, checks its local clock (`OK, valid!`), and immediately hits a 450 ms Stop-The-World GC pause (or OS scheduling swap / asymmetric TCP delay) before its write packet leaves. Meanwhile, the lock service expires `client-a`'s lease at 400 ms and grants the lock to `client-b`. `client-b` writes safely. Then `client-a` wakes up unaware its lease expired and sends its queued write, **clobbering `client-b`'s update**.",
        keyPoints: [
          "Use locks for **efficiency** (preventing duplicate email/invoice runs) when occasional races are benign, or add **fencing** for **correctness**.",
          "Even if a lock service uses Raft or Redlock quorums, the lock client's own process pause happens *outside* the lock service.",
          "Avoid ultra-short TTLs without lease-renewal heartbeats and downstream token checks.",
        ],
      },
      {
        id: "dl-fencing-tokens",
        heading: "Monotonic Fencing Tokens at the Storage Boundary",
        summary:
          "True mutual exclusion requires the shared resource itself to reject writes carrying obsolete monotonic tokens.",
        body: "To turn a lease into a **correctness lock**, the consensus-backed lock service (such as ZooKeeper `zxid` or etcd `mod_revision`) returns a strictly increasing **fencing token** every time a lock is granted (`#1`, `#2`, `#3`...). The client must pass this token with every write to the storage server. The storage server remembers `storageHighestToken` (`#2`) and atomically rejects any request whose token is smaller (`#1 < #2`). When `client-a` wakes up from GC pause and sends its stale write with token `#1`, storage drops it cleanly, preserving `client-b`'s work.",
        keyPoints: [
          "Fencing tokens require storage/API cooperation (`WHERE last_fencing_token < :new_token`); a dumb S3/KV overwrite without conditional checks cannot enforce fencing.",
          "Under heavy contention or GC pressure, rejected stale clients must re-acquire a fresh lease and re-read state before retrying.",
          "In system design interviews, always ask: 'Does your storage target enforce optimistic compare-and-set or monotonic fencing tokens?'",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "distributed-locks-fencing",
      stepLabels: [
        "Client A acquires Lease + Token #1",
        "Client A hits 450 ms GC pause (lease expires)",
        "Client B acquires Token #2 & writes storage",
        "Stale Client A write blocked by Fencing",
      ],
      challengeTargetSummary:
        "Trigger a lease expiration via GC pause on client-a, let client-b write Token #2, and verify Fencing blocks client-a's stale write.",
      challengeValidationKey: "fencing-token-block",
    },
    guidedSteps: [
      {
        id: "dl-step-1",
        title: "Grant Lock Lease #1 to Client A",
        instruction: "Click `Acquire Lock` on `client-a` to receive Fencing Token `#1`.",
        recommendedAction: "Click `Acquire Lock` in the `client-a` card.",
        observationPrompt: "`Lease Owner` shows `client-a` with 400 ms TTL and Token `#1`.",
      },
      {
        id: "dl-step-2",
        title: "Stall Client A in GC Pause & Let Client B Write",
        instruction:
          "Click `Inject GC Pause (450ms)` on `client-a`, then click `Acquire Lock` and `Write Storage` on `client-b`.",
        recommendedAction:
          "Pause `client-a`, then Acquire Lock + Write Storage on `client-b` (`Token #2`).",
        observationPrompt:
          "Storage updates to `B:order-v2` with `Highest Seen Token: #2`.",
      },
      {
        id: "dl-step-3",
        title: "Verify Fencing Blocks Stale Client A",
        instruction:
          "Ensure `Fencing: ON` is active and click `Write Storage` on `client-a`.",
        recommendedAction: "Click `Write Storage` on `client-a`.",
        observationPrompt:
          "Storage rejects Token `#1 < #2`, increments `Blocked Stale: 1`, and leaves `Corruptions: 0`.",
      },
    ],
    experiments: [
      {
        id: "dl-exp-no-fencing",
        title: "Silent Corruption When Fencing Is Disabled",
        hypothesis:
          "Repeating the exact same GC pause scenario with `Fencing: OFF` allows stale `client-a` (Token `#1`) to overwrite `client-b` (Token `#2`).",
        controlsToAdjust: ["Reset", "Toggle Fencing: OFF", "Acquire A -> GC Pause A -> Acquire & Write B -> Write A"],
        expectedObservation:
          "`Storage Value` reverts to `A:order-v1` and `Corruptions` jumps to `1`.",
        takeaway:
          "Distributed locks without storage-enforced fencing or CAS checks are only advisory.",
      },
      {
        id: "dl-exp-mutual-exclusion-active",
        title: "Active Lease Prevents Concurrent Acquisition",
        hypothesis:
          "Attempting to acquire the lock on `client-b` immediately after `client-a` acquires it (before lease expiry) is denied.",
        controlsToAdjust: ["Reset", "Acquire Lock on client-a", "Acquire Lock on client-b immediately"],
        expectedObservation:
          "Lock service denies `client-b` while `client-a`'s 400 ms lease remains active.",
        takeaway:
          "Lock mutual exclusion holds only as long as the holder does not pause past the lease TTL.",
      },
    ],
    failureScenarios: [
      {
        id: "dl-fail-gc-stale-write",
        title: "GC Pause Outlasting Lease TTL",
        trigger: "Holder `client-a` freezes in GC or kernel paging for 450 ms while lease TTL is 400 ms, and storage omits token checks.",
        impact: "Two clients execute inside the critical section concurrently, corrupting shared account or file state.",
        mitigation: "Issue monotonic fencing tokens from a consensus lock service and validate `token > lastToken` atomically at storage.",
      },
      {
        id: "dl-fail-clock-jump",
        title: "Wall-Clock Jump Expiring Redis Single-Node Lock",
        trigger: "NTP step forward or VM migration jumps wall clock forward on a single lock server.",
        impact: "Leases expire early relative to monotonic time, accelerating overlapping acquisitions.",
        mitigation: "Use monotonic clock sources (`CLOCK_MONOTONIC`) for lease TTLs and enforce fencing tokens downstream.",
      },
    ],
    challenge: {
      id: "dl-challenge",
      title: "Block a Stale Lock Holder via Fencing Tokens",
      prompt:
        "Simulate a stale write race (`client-a` acquires Token #1, pauses in GC, `client-b` acquires Token #2 and writes) with Fencing ON so storage blocks `client-a`.",
      hints: [
        "Sequence: `client-a Acquire` -> `client-a Inject GC Pause (450ms)` -> `client-b Acquire` -> `client-b Write Storage` -> `client-a Write Storage`.",
      ],
      successMessage:
        "Fencing verified! Monotonic tokens stopped the stale GC-paused client from corrupting storage.",
    },
    nodeExplanations: [
      {
        nodeId: "client-a",
        label: "Client A (GC-Paused Holder)",
        role: "Worker that acquires Token #1 and experiences a 450 ms Stop-The-World GC pause exceeding the 400 ms lease TTL.",
        healthyBehavior: "Completes write and releases lease well before TTL expires.",
        failureMode: "Wakes up believing it still owns the lock and attempts a delayed write with stale Token #1.",
        tuningTip: "Treat local lease checks as optimistic hints; always attach the monotonic token to downstream storage mutations.",
      },
      {
        nodeId: "storage",
        label: "Fenced Storage Server",
        role: "Authoritative data store tracking `storageHighestToken` and rejecting writes with smaller tokens.",
        healthyBehavior: "Commits Token #2 from `client-b` and rejects Token #1 from `client-a` when fencing is ON.",
        failureMode: "When fencing is OFF, blindly overwrites newer state with stale `client-a` data.",
        tuningTip: "Implement fencing via SQL `UPDATE ... WHERE fencing_token < $1` or DynamoDB/etcd conditional compare-and-swap.",
      },
    ],
    quiz: [
      {
        id: "dl-q1",
        conceptTag: "fencing-purpose",
        question: "Why can a distributed lock using Raft/ZooKeeper STILL suffer stale overwrites if the storage layer ignores fencing tokens?",
        options: [
          {
            id: "a",
            text: "The lock holder can pause (e.g., GC or network delay) AFTER checking its lease and send a delayed write after the lease expired and another client wrote.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Raft forgets committed values every 100 ms.",
            whyWrong: "Raft preserves committed entries reliably; the hazard is at the paused client and storage boundary.",
          },
          {
            id: "c",
            text: "Fencing tokens encrypt TCP packets against TLS downgrade.",
            whyWrong: "Fencing tokens are monotonic integers for causal write ordering, not encryption keys.",
          },
          {
            id: "d",
            text: "Storage servers automatically pause all clients during garbage collection.",
            whyWrong: "Storage servers cannot see client JVM/Go runtime pauses.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Consensus at the lock service cannot prevent a slow client already holding an old token from sending a delayed packet later; storage must reject old tokens.",
      },
      {
        id: "dl-q2",
        conceptTag: "efficiency-vs-correctness",
        question: "When is a simple best-effort lease lock (without strict storage fencing) acceptable?",
        options: [
          {
            id: "a",
            text: "Efficiency-only cases like avoiding duplicate background cache warming or duplicate report emails where a rare overlap is safe or idempotent.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Preventing financial double-debits on an unfenced legacy balance table.",
            whyWrong: "Correctness-critical mutations require fencing tokens, DB transactions, or idempotency keys.",
          },
          {
            id: "c",
            text: "Guaranteeing linearizable primary selection without storage checks.",
            whyWrong: "Unfenced leases can overlap under process pauses.",
          },
          {
            id: "d",
            text: "Replacing database ACID transactions altogether.",
            whyWrong: "Distributed leases do not provide multi-row rollback or isolation.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Efficiency locks save wasted compute on the happy path; correctness locks demand fencing tokens or storage-level conditional writes.",
      },
      {
        id: "dl-q3",
        conceptTag: "monotonic-token",
        question: "What property MUST fencing tokens satisfy to protect storage safely?",
        options: [
          {
            id: "a",
            text: "Strictly monotonically increasing across lock grants (`1, 2, 3...`), enforced by a fault-tolerant consensus lock service.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Random UUIDv4 strings so storage cannot compare order.",
            whyWrong: "Random UUIDs have no total order (`<`), so storage cannot distinguish older from newer grants.",
          },
          {
            id: "c",
            text: "Decreasing integers starting from 100 down to 0.",
            whyWrong: "Monotonic increasing epochs let storage keep one simple `highestSeenToken` integer.",
          },
          {
            id: "d",
            text: "Generated by each client's local unsynchronized clock.",
            whyWrong: "Client clocks drift and can mint larger numbers on stale clients.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Only a globally ordered monotonic counter issued by the consensus lock service lets storage reject obsolete tokens with `token < highestSeenToken`.",
      },
      {
        id: "dl-q4",
        conceptTag: "storage-check",
        question: "How is fencing typically enforced in a relational database or object store?",
        options: [
          {
            id: "a",
            text: "Conditional update / compare-and-set such as `WHERE fencing_token < :newToken` (or version preconditions like `If-Match`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Putting the token only in an application debug log.",
            whyWrong: "Logs are passive; storage must reject the write atomically.",
          },
          {
            id: "c",
            text: "Using DNS TTL caching on the client.",
            whyWrong: "DNS caching does not validate write ordering.",
          },
          {
            id: "d",
            text: "Disabling WAL checkpoints.",
            whyWrong: "WAL checkpoints manage crash recovery, not distributed lock fencing.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Storage must verify and update the highest seen token atomically as part of the write operation.",
      },
      {
        id: "dl-q5",
        conceptTag: "redlock-critique",
        question: "What fundamental assumption does multi-node Redlock rely on for safety that breaks during long process pauses or clock jumps?",
        options: [
          {
            id: "a",
            text: "Bounded timing assumptions (process pauses, network delays, and clock drift stay smaller than lease validity).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Infinite disk storage on Redis nodes.",
            whyWrong: "The timing critique concerns clock/pause bounds, not disk size.",
          },
          {
            id: "c",
            text: "Synchronous SQL joins across Redis keys.",
            whyWrong: "Redis does not perform SQL joins.",
          },
          {
            id: "d",
            text: "Zero network traffic between clients and Redis.",
            whyWrong: "Clients communicate with Redis nodes over TCP.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without fencing tokens, any timing-dependent lease can be violated by unpredictable process pauses or clock jumps.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Google Chubby (Sequencer Tokens)",
        scenario:
          "Issues a 64-bit monotonic sequencer token with every lock acquisition so GFS/Bigtable servers reject delayed RPCs from paused lock holders.",
        whyItFits:
          "Storage servers enforce fencing directly, guaranteeing mutual exclusion even across long client stalls.",
      },
      {
        system: "etcd Leases + Transactions (`mod_revision`)",
        scenario:
          "Pairs an etcd Lease with `Txn().If(Compare(CreateRevision))` or `mod_revision` fencing tokens passed to downstream workers.",
        whyItFits:
          "Combines Raft-backed monotonic revisions with automatic lease cleanup on client crash.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates silent stale-client overwrites even under arbitrary GC pauses and network delays.",
        "Time-bounded leases still recover automatically when a lock holder crashes permanently.",
      ],
      cons: [
        "Requires modifying downstream storage/APIs to accept, persist, and validate monotonic fencing tokens.",
        "Adds extra consensus round-trips on lock acquisition and renewal compared to lock-free optimistic CAS.",
      ],
      useWhen:
        "Multiple distributed workers must serialize multi-step mutations on a shared resource and correctness cannot tolerate overlapping writers.",
      avoidWhen:
        "A single database optimistic version check (`WHERE version = :expected`) or idempotent state machine already suffices without a separate lock service.",
    },
    commonMisconceptions: [
      {
        misconception: "Using Redis `SET key value NX PX 5000` guarantees only one worker writes to S3/DB at a time.",
        reality: "If Worker A pauses for 6s after acquiring the lock, Worker B acquires a fresh lock at 5s and both write concurrently unless storage enforces fencing/CAS.",
      },
      {
        misconception: "Adding more Redis/etcd replicas eliminates the GC-pause stale write problem.",
        reality: "The pause happens inside the client process *after* acquiring the lock, so storage-side fencing is still required.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models two competing clients (`client-a`, `client-b`), a `400 ms` lock lease, and an idealized atomic storage token check.",
        "GC pause is injected as a deterministic `450 ms` time jump triggering lease expiry.",
      ],
      limitations: [
        "Does not model background lease-renewal heartbeats (watchdogs) or multi-key distributed lock ordering deadlocks.",
        "Storage server is single-node here rather than replicated across Raft shards.",
      ],
      disclaimer:
        "Educational concurrency model; in production, always pair distributed locks with storage-enforced fencing tokens or optimistic compare-and-set.",
    },
    keyTakeaways: [
      "Leases alone provide liveness on crash, NOT strict mutual exclusion across GC pauses or network delays.",
      "Monotonic fencing tokens checked atomically at the storage layer reject late writes from stale lock holders.",
      "Distinguish efficiency locks (best-effort deduplication) from correctness locks (fenced/CAS-enforced).",
    ],
    glossaryTermIds: ["fencing-token", "raft-consensus", "idempotency"],
    references: [
      {
        id: "ref-kleppmann-locks-2016",
        title: "How to do distributed locking",
        source: "Martin Kleppmann (2016)",
        url: "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html",
        kind: "documentation",
        note: "Classic analysis demonstrating GC-pause stale writes under lease locks and how fencing tokens solve them.",
      },
      {
        id: "ref-ddia-ch8",
        title: "Designing Data-Intensive Applications — Chapter 8: The Trouble with Distributed Systems",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Covers process pauses, unreliable clocks, and fencing tokens in distributed locking.",
      },
    ],
  },

  // =========================================================================
  // 70. Bloom Filters
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-70-bloom-filters",
    slug: "bloom-filters",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 70,
    order: 6,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t4-27-btree-vs-hash-index", "t3-24-cache-stampede-and-penetration"],
    tags: ["bloom-filter", "probabilistic", "false-positive", "hashing", "storage"],
    title: "Bloom Filters",
    subtitle: "Space-efficient membership testing, false-positive math, and zero-false-negative assumptions",
    summary:
      "Insert and probe keys across an interactive bit array powered by deterministic double hashing, trigger a false positive collision, and tune bit width (m) and hash count (k) to bound error rates.",
    learningObjectives: [
      "Explain how a Bloom filter achieves `O(k)` membership checks in tiny fixed RAM using bit arrays and `k` independent hashes.",
      "Demonstrate false positives when unrelated keys collide on the same bit indices, and explain why false negatives are impossible under standard assumptions.",
      "Analyze how `m` (bits), `n` (inserted items), and `k` (hash functions) trade memory against false-positive probability `(1 - e^(-kn/m))^k`.",
    ],
    theorySections: [
      {
        id: "bf-mechanics",
        heading: "How Bloom Filters Work & Zero-False-Negative Assumptions",
        summary:
          "Setting k hashed bits on insert guarantees every inserted key matches all k bits later, while unseen keys may collide.",
        body: "A **Bloom filter** stores no keys—only an `m`-bit array initialized to `0` and `k` deterministic hash functions (`h_1..h_k`). Inserting key `x` sets bits `h_1(x) mod m ... h_k(x) mod m` to `1`. Querying `y` checks those `k` bit positions: if **any bit is `0`**, `y` is **definitely not** in the set (`100%` true negative). If **all `k` bits are `1`**, `y` is **probably** in the set—either truly present or a **false positive** caused by overlapping bits from other inserted keys. Crucially, the famous **zero-false-negative** guarantee holds ONLY under three assumptions: (1) the key was actually inserted before querying, (2) hashes are deterministic and identical on insert and query, and (3) bits are never cleared (standard Bloom filters do NOT support deletions).",
        keyPoints: [
          "Return `0` bit -> **Definitely NOT in set** (save expensive disk/DB read).",
          "All `k` bits `1` -> **Probably in set** (verify against SSTable/database).",
          "Standard Bloom filters forbid deletions because clearing a bit could break membership for another colliding key—use Counting Bloom Filters or Cuckoo Filters when deletes are required.",
        ],
      },
      {
        id: "bf-sizing-and-tradeoffs",
        heading: "Tuning Bit Width (m), Hash Count (k), and Optimal Sizing",
        summary:
          "Too few bits saturate the filter with 1s; too many hashes waste CPU and saturate bits faster.",
        body: "The theoretical false-positive probability after inserting `n` distinct items into `m` bits with `k` hashes is approximately `p ≈ (1 - e^(-kn/m))^k`. For a target false-positive rate `p` (e.g., `1%` = `0.01`), optimal sizing requires `m ≈ -n * ln(p) / (ln 2)^2` (~`9.6 bits per key` for `1%` FP!) and optimal hash count `k ≈ (m/n) * ln 2` (~`7` hashes). Notice that increasing `k` past the optimum *raises* false positives because every insert flips more bits to `1`. In practice, **double hashing** (`h_i = (h1 + i * h2) mod m`) computes `k` indices from just two 32/64-bit hashes with negligible CPU overhead.",
        keyPoints: [
          "~10 bits per key gives ~1% false positive rate regardless of whether keys are 20-byte URLs or 1 KB strings!",
          "Under growing `n`, if `m` is fixed too small, fill ratio approaches 100% and the filter degrades into returning `true` for everything.",
          "In interviews, pair Bloom filters with LSM-tree SSTables (skip missing key seeks) and cache penetration defense (reject bogus IDs).",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "bloom-filters",
      stepLabels: [
        "Insert keys & watch bits flip to 1",
        "Observe True Negative (0 bit found)",
        "Trigger False Positive collision",
        "Increase m to reduce FP below 15%",
      ],
      challengeTargetSummary:
        "Demonstrate a False Positive collision, then scale bit array width m >= 48 with >= 4 keys so theoretical FP < 15%.",
      challengeValidationKey: "bloom-filter-tuning",
    },
    guidedSteps: [
      {
        id: "bf-step-1",
        title: "Insert Keys & Inspect Bit Positions",
        instruction: "Insert `user:alice` and `user:bob` on the default `m=24, k=3` bit array.",
        recommendedAction: "Click `Insert Key` for `user:alice`, change input to `user:bob` and click `Insert Key`.",
        observationPrompt: "Notice up to `3` bit slots turn green (`1`) per key and remain permanently set.",
      },
      {
        id: "bf-step-2",
        title: "Trigger a False Positive Collision",
        instruction:
          "Click `Demo False Positive Collision` on `m=24` to insert 6 keys and probe until an unseen key hits all `1`s.",
        recommendedAction: "Click `Demo False Positive Collision` and inspect the `FALSE POSITIVE` event log entry.",
        observationPrompt:
          "All `k=3` probed indices were already set to `1` by the 6 inserted keys even though the probe key was never inserted.",
      },
      {
        id: "bf-step-3",
        title: "Tune Bit Width m to Cut False Positives",
        instruction:
          "Click `m=48` or `m=64` to rehash the existing keys into a larger bit array and check theoretical FP.",
        recommendedAction: "Click `m=48` (or `m=64`) and verify Theoretical FP drops well below 15%.",
        observationPrompt:
          "Doubling/tripling `m` drops bit saturation sharply, cutting false-positive probability dramatically.",
      },
    ],
    experiments: [
      {
        id: "bf-exp-k-sweep",
        title: "Effect of Too Many Hash Functions (k=5 vs k=3 on m=16)",
        hypothesis:
          "On a tight `m=16` bit array with 6 keys, raising `k` from `2` to `5` increases bit saturation and actually raises the false-positive rate.",
        controlsToAdjust: ["Insert 6 keys", "Set m=16", "Compare k=2 vs k=5 Theoretical FP"],
        expectedObservation:
          "At `k=5`, almost every bit in the 16-bit array turns `1`, pushing theoretical FP higher than `k=2`.",
        takeaway:
          "More hash functions are not free—each extra hash consumes bit budget and accelerates saturation.",
      },
      {
        id: "bf-exp-zero-fn",
        title: "Verifying Zero False Negatives",
        hypothesis:
          "Querying any previously inserted key across any `m` and `k` always reports `TRUE POSITIVE`.",
        controlsToAdjust: ["Insert 'vip:key'", "Reconfigure m or k", "Query 'vip:key'"],
        expectedObservation:
          "Every inserted key consistently matches all `k` indices and never reports negative.",
        takeaway:
          "Zero false negatives hold strictly because bits are append-only (`0 -> 1`) during inserts.",
      },
    ],
    failureScenarios: [
      {
        id: "bf-fail-undersized",
        title: "Saturated Filter from Underestimated Cardinality (n >> m)",
        trigger: "Team sizes a Bloom filter for 100k keys, then inserts 5M keys without resizing.",
        impact: "Bit array fills near 100% ones; false-positive rate approaches ~100%, sending every negative lookup to disk/DB anyway.",
        mitigation: "Size `m` from peak cardinality + headroom (`~10 bits/key` for 1% FP) or use Scalable Bloom Filters that chain new slices.",
      },
      {
        id: "bf-fail-naive-delete",
        title: "Corrupted Zero-FN Property from Bit Clearing on Delete",
        trigger: "Developer implements `delete(key)` by flipping `k` bits back to `0`.",
        impact: "Clears bits shared with other valid keys, causing silent **false negatives** (missing existing data!).",
        mitigation: "Never clear bits in a standard Bloom filter; use a Counting Bloom Filter (4-bit counters) or Cuckoo Filter if deletions are required.",
      },
    ],
    challenge: {
      id: "bf-challenge",
      title: "Observe Collision & Tune Bloom Filter Sizing",
      prompt:
        "Demonstrate a False Positive collision, then configure `m >= 48` with `>= 4` inserted keys so theoretical FP drops below 15%.",
      hints: [
        "Click `Demo False Positive Collision` first on `m=24` or `m=16`.",
        "Then click `m=48` or `m=64` (your inserted keys are automatically re-hashed into the larger bit array).",
      ],
      successMessage:
        "Bloom filter calibrated! You observed both collision mechanics and `m/n` capacity tuning.",
    },
    nodeExplanations: [
      {
        nodeId: "bit-array",
        label: "Bit Array (m bits)",
        role: "Compact fixed-size bitset storing probabilistic presence fingerprints without storing raw keys.",
        healthyBehavior: "Stays around ~50% fill ratio (`ln 2` fraction), keeping false positives low.",
        failureMode: "Approaching 100% 1-bits causes frequent collisions and false positives.",
        tuningTip: "Allocate ~9.6 bits per expected element for a 1% false-positive rate, or ~14.4 bits for 0.1%.",
      },
      {
        nodeId: "double-hash",
        label: "Double Hashing (k probes)",
        role: "Computes `k` bit indices `(fnv1a(key) + i * murmurMix(key)) % m` deterministically.",
        healthyBehavior: "Spreads bits uniformly across `m` slots in `O(k)` CPU time.",
        failureMode: "Setting `k` far above `(m/n) * ln 2` wastes CPU and over-fills the bitset.",
        tuningTip: "Keep `k ≈ 0.693 * (m / n)` rounded to the nearest integer.",
      },
    ],
    quiz: [
      {
        id: "bf-q1",
        conceptTag: "fp-vs-fn",
        question: "What does a standard Bloom filter guarantee when a membership query returns `false` (at least one probed bit is `0`)?",
        options: [
          {
            id: "a",
            text: "The key is 100% definitely NOT in the set (zero false negatives under standard assumptions).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The key might still be in the set with probability `p`.",
            whyWrong: "Uncertainty applies to positive answers (false positives), not negative answers.",
          },
          {
            id: "c",
            text: "The key was deleted 5 minutes ago.",
            whyWrong: "Standard Bloom filters do not track deletions or timestamps.",
          },
          {
            id: "d",
            text: "The hash functions produced an arithmetic overflow error.",
            whyWrong: "Finding a `0` bit is normal true-negative behavior.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because inserting a key sets all `k` of its bits to `1` and bits are never cleared, any key with a `0` bit could never have been inserted.",
      },
      {
        id: "bf-q2",
        conceptTag: "deletion-hazard",
        question: "Why can you NOT delete a key from a standard Bloom filter by resetting its `k` bits back to `0`?",
        options: [
          {
            id: "a",
            text: "Those bits may also belong to other inserted keys; clearing them introduces false negatives for still-present keys.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "CPU instructions cannot write `0` to bit arrays in RAM.",
            whyWrong: "Clearing bits is trivial in hardware; the issue is algorithmic bit aliasing.",
          },
          {
            id: "c",
            text: "Clearing bits increases the false positive rate to 100%.",
            whyWrong: "Clearing bits reduces 1s (causing false *negatives*), not false positives.",
          },
          {
            id: "d",
            text: "Hashes become non-deterministic when bits are zero.",
            whyWrong: "Hash functions depend only on the input key, not array contents.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Bit collisions mean multiple keys share indices; deletions require Counting Bloom Filters, Cuckoo Filters, or rebuilding the filter (e.g., on LSM compaction).",
      },
      {
        id: "bf-q3",
        conceptTag: "zero-fn-assumptions",
        question: "Which assumption is REQUIRED for a Bloom filter's zero-false-negative property to hold?",
        options: [
          {
            id: "a",
            text: "Deterministic identical hash functions on insert and query, no uncounted bit deletions, and the queried key was actually inserted.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The bit array size `m` must be larger than the square of all 64-bit integers.",
            whyWrong: "`m` scales with expected item count `n`, not total keyspace size.",
          },
          {
            id: "c",
            text: "Keys must be sorted alphabetically before insertion.",
            whyWrong: "Bloom filters are order-independent hash structures.",
          },
          {
            id: "d",
            text: "Every inserted key must be at most 8 bytes long.",
            whyWrong: "Hash functions accept arbitrary-length keys.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Changing hash seeds across restarts or clearing bits breaks zero-false-negative guarantees.",
      },
      {
        id: "bf-q4",
        conceptTag: "parameter-tuning",
        question: "With `n` inserted items and bit array width `m` held constant, what happens if you keep increasing hash count `k` way beyond `(m/n) * ln 2`?",
        options: [
          {
            id: "a",
            text: "Each insert flips more bits to `1`, saturating the array faster and *increasing* both CPU cost and false-positive probability.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "False positives drop linearly to 0.000%.",
            whyWrong: "Past the optimal `k`, saturation worsens false positives.",
          },
          {
            id: "c",
            text: "Memory size `m` automatically doubles.",
            whyWrong: "`m` and `k` are independent parameters.",
          },
          {
            id: "d",
            text: "Inserted keys can now be retrieved verbatim from the bit array.",
            whyWrong: "Bloom filters never store original keys.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "The false-positive curve is U-shaped in `k`, reaching its minimum when roughly 50% of bits are set (`k ≈ (m/n) ln 2`).",
      },
      {
        id: "bf-q5",
        conceptTag: "use-cases",
        question: "Why do RocksDB and Cassandra attach a per-SSTable Bloom filter in memory?",
        options: [
          {
            id: "a",
            text: "To skip reading cold SSTable files from SSD/disk when a queried key is definitely absent from that SSTable.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To replace the SSTable file completely so no data ever hits disk.",
            whyWrong: "Bloom filters only test key presence; they do not store values.",
          },
          {
            id: "c",
            text: "To execute SQL `ORDER BY` range scans.",
            whyWrong: "Hash-based Bloom filters do not preserve key ordering for range scans (though prefix Bloom filters help bounded prefixes).",
          },
          {
            id: "d",
            text: "To elect a Raft leader across storage nodes.",
            whyWrong: "Consensus is unrelated to SSTable membership filtering.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Point lookups in LSM trees may otherwise inspect many non-overlapping/overlapping SSTables; Bloom filters eliminate ~99% of wasted negative disk I/Os.",
      },
    ],
    realWorldUseCases: [
      {
        system: "RocksDB / LevelDB / Apache Cassandra",
        scenario:
          "Stores ~10-bit-per-key Bloom filters inside each immutable SSTable footer/block cache.",
        whyItFits:
          "SSTables are immutable (so no deletions needed per file!) and point reads skip absent SSTables without SSD I/O.",
      },
      {
        system: "CDN One-Hit-Wonder & Web Crawler URL Dedup",
        scenario:
          "Akamai/CDNs require a key to pass a Bloom filter before caching it to disk, avoiding SSD churn from single-request URLs.",
        whyItFits:
          "Uses tiny RAM to filter billions of long-tail keys with zero false negatives.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tiny memory footprint (~10 bits/key for 1% FP) independent of key or value byte length.",
        "Deterministic `O(k)` constant-time insert and membership test with zero false negatives.",
      ],
      cons: [
        "Cannot return the stored value, list keys, support range scans, or delete elements in standard form.",
        "Fixed `m` degrades toward 100% false positives if cardinality `n` outgrows initial estimates.",
      ],
      useWhen:
        "You need fast in-memory negative filtering before an expensive SSD read, network RPC, or cache penetration probe.",
      avoidWhen:
        "Exact membership with zero false positives is required, frequent item deletions occur without rebuilding, or range queries dominate.",
    },
    commonMisconceptions: [
      {
        misconception: "Bloom filters can tell you 'Definitely Yes' or 'Probably No'.",
        reality: "It is the exact opposite: Bloom filters return 'Definitely No' (true negative) or 'Probably Yes' (possible false positive).",
      },
      {
        misconception: "Adding more hash functions (`k=20`) always makes a Bloom filter more accurate.",
        reality: "Exceeding `k = (m/n) * ln 2` packs too many `1` bits into the array and raises false positives.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Uses deterministic 32-bit FNV-1a + Murmur mix double hashing across `m in [8..128]` bits for visual clarity.",
        "Assumes static bit width `m` per run (reconfiguring rehashes the currently inserted key list).",
      ],
      limitations: [
        "Does not implement Counting Bloom Filters, Ribbon filters, or Blocked/SIMD cache-line Bloom filters used in modern RocksDB.",
        "Small interactive `m` values (16–64 bits) intentionally surface collisions quickly for educational inspection.",
      ],
      disclaimer:
        "Educational Bloom filter visualizer; production engines tune `10+` bits/key across millions of entries and rebuild filters during compaction.",
    },
    keyTakeaways: [
      "Bloom filters guarantee zero false negatives (if bits are never cleared and hashes match) while bounding false positives via `m/n` and optimal `k`.",
      "~9.6 bits per key yields ~1% false-positive rate regardless of raw key size.",
      "Immutable SSTables pair naturally with Bloom filters because entries are never deleted in place.",
    ],
    glossaryTermIds: ["bloom-filter", "sstable", "lsm-tree"],
    references: [
      {
        id: "ref-bloom-1970",
        title: "Space/Time Trade-offs in Hash Coding with Allowable Errors",
        source: "Burton H. Bloom, Communications of the ACM (1970)",
        kind: "paper",
        note: "Original paper introducing Bloom filters and deriving false-positive bounds.",
      },
      {
        id: "ref-rocksdb-bloom",
        title: "RocksDB Wiki — RocksDB Bloom Filter",
        source: "Meta / RocksDB Engineering Documentation",
        url: "https://github.com/facebook/rocksdb/wiki/RocksDB-Bloom-Filter",
        kind: "documentation",
        note: "Details practical bits-per-key sizing, cache-line locality, and SSTable read-path integration.",
      },
    ],
  },

  // =========================================================================
  // 71. LSM Trees and Compaction
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-71-lsm-trees-and-compaction",
    slug: "lsm-trees-and-compaction",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 71,
    order: 7,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t4-26-database-indexing", "t9-70-bloom-filters"],
    tags: ["lsm-tree", "sstable", "compaction", "memtable", "write-amplification"],
    title: "LSM Trees and Compaction",
    subtitle: "MemTables, immutable SSTables, tombstone deletes, compaction strategies, and write amplification",
    summary:
      "Write and delete keys through an interactive LSM-Tree: watch sorted MemTables flush into immutable L0 SSTables, run Leveled vs Size-Tiered compaction, and measure write vs read amplification.",
    learningObjectives: [
      "Trace the write path (WAL -> sorted MemTable -> immutable L0 SSTable flush) and why sequential I/O accelerates write-heavy workloads.",
      "Explain why deletes append Tombstones rather than erasing old SSTables in place.",
      "Compare Leveled vs. Size-Tiered compaction across Write Amplification, Read Amplification, and Space Amplification (RUM conjecture).",
    ],
    theorySections: [
      {
        id: "lsm-write-and-read-paths",
        heading: "MemTables, Immutable SSTables & Tombstone Deletes",
        summary:
          "LSM-Trees convert random disk overwrites into sequential memory-buffered flushes and immutable sorted files.",
        body: "Traditional B-Trees update 4–16 KB pages in place on disk, causing random write amplification when keys arrive out of order. **Log-Structured Merge-Trees (LSM-Trees)** absorb writes into an append-only WAL (for crash safety) and an in-memory sorted structure (**MemTable**, e.g., SkipList or Red-Black tree). Once the MemTable hits capacity, it freezes and flushes sequentially to disk as an immutable **L0 SSTable** (Sorted String Table). Because SSTables are immutable, updating an existing key simply writes a newer version, and **deleting** a key writes a **Tombstone** marker! Reads check the active MemTable first, then L0 newest-to-oldest (since L0 key ranges overlap), then deeper levels L1/L2.",
        keyPoints: [
          "L0 SSTables come directly from MemTable flushes, so multiple L0 files can contain overlapping keys.",
          "Deletes only reclaim disk space later once compaction merges the tombstone down through older levels.",
          "Without Bloom filters and periodic compaction, read latency degrades as unmerged L0 files pile up.",
        ],
      },
      {
        id: "lsm-compaction-amplification",
        heading: "Compaction Strategies & The Read–Write–Space Amplification Trade-off",
        summary:
          "Background compaction merges SSTables to restore read speed and reclaim space—at the cost of Write Amplification.",
        body: "Because overwrites and tombstones accumulate across SSTables, background **compaction** merge-sorts files together, discarding shadowed older versions and expired tombstones. **Size-Tiered Compaction (STCS)** merges similarly sized SSTables lazily, keeping **Write Amplification** lower (`physical bytes written / logical bytes written`) at the cost of higher temporary **Space Amplification** (up to ~50% overhead) and more files to probe on reads. **Leveled Compaction (LCS)** (RocksDB/LevelDB default) bounds each level L1, L2, L3... by a 10x size ratio with *non-overlapping* key ranges per level, minimizing **Read Amplification** and space overhead while rewriting data more often (higher Write Amplification, often 10x–30x).",
        keyPoints: [
          "Write Amplification = `physicalBytesWritten / logicalBytesWritten` (includes WAL + MemTable flush + compaction rewrites).",
          "Compaction bursts can compete with foreground queries for SSD IOPS and CPU—production engines rate-limit compaction bandwidth.",
          "Choose LSM-Trees over B-Trees for high-ingest time-series, telemetry, and write-heavy KV workloads; choose B-Trees for predictable low-latency point/range reads.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "lsm-trees-compaction",
      stepLabels: [
        "Buffer writes in RAM MemTable",
        "Auto-flush into overlapping L0 SSTables",
        "Compact L0 runs into L1",
        "Inspect Write Amplification vs Read Amp",
      ],
      challengeTargetSummary:
        "Generate multiple L0 SSTables and run compaction into L1 while observing Write Amplification > 1x.",
      challengeValidationKey: "lsm-compaction-wa",
    },
    guidedSteps: [
      {
        id: "lsm-step-1",
        title: "Fill & Flush MemTable Twice",
        instruction:
          "Click `Write 4-Key Batch (Auto-Flush)` twice to push two overlapping L0 SSTables onto disk.",
        recommendedAction: "Click `Write 4-Key Batch (Auto-Flush)` twice.",
        observationPrompt:
          "Notice two L0 SSTables (`SST-L0-1` and `SST-L0-2`) appear on disk with duplicate keys (`k:alpha..k:delta`), and Read Amp Estimate rises.",
      },
      {
        id: "lsm-step-2",
        title: "Append a Tombstone Delete",
        instruction: "Click `DELETE (Tombstone)` for `user:42` or `k:alpha` and observe MemTable state.",
        recommendedAction: "Enter `k:alpha`, click `DELETE (Tombstone)`, then click `Read Key`.",
        observationPrompt:
          "The read immediately stops at `<TOMBSTONE>` without letting older `v1` values resurrect.",
      },
      {
        id: "lsm-step-3",
        title: "Run Compaction & Inspect Write Amplification",
        instruction: "Click `Run Compaction` to merge L0 SSTables into a clean L1 SSTable.",
        recommendedAction: "Click `Run Compaction` and inspect Write Amplification and Read Amp Estimate.",
        observationPrompt:
          "Duplicate shadowed entries collapse down to live keys in `L1`, lowering Read Amp while increasing `Physical Bytes Written` and `Write Amplification`.",
      },
    ],
    experiments: [
      {
        id: "lsm-exp-read-amp",
        title: "Uncompacted L0 Pileup vs. Post-Compaction Reads",
        hypothesis:
          "Flushing 3 batches without compacting raises Read Amp Estimate to 3+ SSTables, whereas running Leveled compaction collapses Read Amp back down.",
        controlsToAdjust: ["Reset", "Write 4-Key Batch x3", "Observe Read Amp", "Run Compaction"],
        expectedObservation:
          "Before compaction, `SST-L0-1..3` accumulate; compaction merges them into a single clean `L1` run.",
        takeaway:
          "When compaction falls behind heavy ingest (L0 stall), both read latency and disk usage degrade rapidly.",
      },
      {
        id: "lsm-exp-write-amp",
        title: "Measuring Write Amplification Across Repeated Overwrites",
        hypothesis:
          "Repeatedly overwriting the same 4 keys across flushes and compactions drives `Write Amplification` well above `2.0x`.",
        controlsToAdjust: ["Write 4-Key Batch x2", "Run Compaction", "Write 4-Key Batch", "Run Compaction"],
        expectedObservation:
          "`Physical Bytes Written` exceeds `Logical Bytes Written` with WAL + flushes + compaction rewrites.",
        takeaway:
          "High write amplification shortens SSD wear life and consumes disk bandwidth under heavy background compaction.",
      },
    ],
    failureScenarios: [
      {
        id: "lsm-fail-l0-stall",
        title: "Write Stall from Compaction Falling Behind Ingest",
        trigger: "Sustained write burst generates L0 SSTables faster than background compaction threads can merge them into L1.",
        impact: "L0 file count hits stall threshold; database throttles or blocks foreground client writes, spiking p99 latency.",
        mitigation: "Monitor compaction pending bytes, provision NVMe IOPS headroom, tune `level0_slowdown_writes_trigger`, or switch write-heavy CFs to Size-Tiered/FIFO compaction.",
      },
      {
        id: "lsm-fail-tombstone-scan",
        title: "Tombstone Accumulation Degrading Range Scans",
        trigger: "Queue-like workload inserts and deletes millions of keys sequentially before tombstones compact to the bottommost level.",
        impact: "Range scans (`SELECT ... WHERE k > X LIMIT 10`) must skip thousands of tombstones, spiking scan latency.",
        mitigation: "Avoid anti-pattern queue tables on LSM-trees, or run periodic TTL/single-delete compactions.",
      },
    ],
    challenge: {
      id: "lsm-challenge",
      title: "Compact Overlapping SSTables & Measure Write Amplification",
      prompt:
        "Produce overlapping L0 SSTables via `Write 4-Key Batch (Auto-Flush)` and run `Run Compaction` so an L1 SSTable is produced with `Write Amplification > 1.00x`.",
      hints: [
        "Click `Write 4-Key Batch (Auto-Flush)` at least twice so `>= 2` L0 SSTables exist.",
        "Then click `Run Compaction`.",
      ],
      successMessage:
        "Compaction verified! You observed MemTable flushes, L0 -> L1 merge-sort, and physical write amplification.",
    },
    nodeExplanations: [
      {
        nodeId: "memtable",
        label: "RAM MemTable",
        role: "In-memory sorted write buffer (`capacity = 4` here) absorbing puts and tombstone deletes sequentially.",
        healthyBehavior: "Flushes smoothly to L0 SSTables whenever capacity fills.",
        failureMode: "Stalls client writes if immutable MemTables pile up waiting on slow disk compaction.",
        tuningTip: "Larger MemTables absorb more overwrites in RAM before flushing, cutting write amplification at the cost of longer WAL recovery time.",
      },
      {
        nodeId: "sstables",
        label: "Immutable SSTables (L0/L1/L2)",
        role: "Sorted on-disk files produced by flushes and background compaction merges.",
        healthyBehavior: "L1+ levels remain non-overlapping and compact, keeping point/range reads fast.",
        failureMode: "Uncompacted L0 files and stale tombstones inflate read and space amplification.",
        tuningTip: "Attach Bloom filters per SSTable to avoid disk reads for keys not present in L0/L1.",
      },
    ],
    quiz: [
      {
        id: "lsm-q1",
        conceptTag: "write-path",
        question: "Why can an LSM-Tree absorb high random-key insert throughput faster than a classic in-place B-Tree?",
        options: [
          {
            id: "a",
            text: "Writes append sequentially to a WAL and insert into an in-memory sorted MemTable, batching sorted SSTable flushes to disk sequentially instead of random page overwrites.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "LSM-Trees skip writing to disk completely and keep all data in volatile RAM forever.",
            whyWrong: "LSM-Trees write both WAL and SSTables to disk for durability.",
          },
          {
            id: "c",
            text: "LSM-Trees forbid keys longer than 4 bytes.",
            whyWrong: "LSM-Trees handle arbitrary byte keys.",
          },
          {
            id: "d",
            text: "LSM-Trees execute zero background disk I/O after flushing.",
            whyWrong: "Background compaction performs substantial disk I/O over time.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Sequential WAL appends + batched sorted flushes eliminate random 4–16 KB B-Tree page read-modify-writes on ingest.",
      },
      {
        id: "lsm-q2",
        conceptTag: "tombstones",
        question: "How does an LSM-Tree delete an existing key stored inside an immutable L1 SSTable?",
        options: [
          {
            id: "a",
            text: "By appending a Tombstone marker into the MemTable; older SSTable entries are shadowed on read and physically removed later during compaction.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "By opening the L1 SSTable file in place and truncating the middle bytes.",
            whyWrong: "SSTables are strictly immutable once written.",
          },
          {
            id: "c",
            text: "By clearing a bit in the global Bloom filter.",
            whyWrong: "Clearing Bloom bits causes false negatives for other keys.",
          },
          {
            id: "d",
            text: "By rebooting the database server.",
            whyWrong: "Reboots do not delete rows.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Append-only tombstones preserve immutability and sequential writes until compaction merges down to the bottom level.",
      },
      {
        id: "lsm-q3",
        conceptTag: "compaction-strategies",
        question: "How does Leveled Compaction compare to Size-Tiered Compaction?",
        options: [
          {
            id: "a",
            text: "Leveled Compaction keeps tighter space and read amplification via non-overlapping levels at higher write amplification; Size-Tiered lowers write amplification at higher space/read amplification.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Size-Tiered Compaction eliminates write amplification to 0.0x.",
            whyWrong: "Even Size-Tiered compaction still rewrites files across tiers (WA > 1x).",
          },
          {
            id: "c",
            text: "Leveled Compaction stores data unsorted without keys.",
            whyWrong: "Every SSTable in both strategies is sorted by key.",
          },
          {
            id: "d",
            text: "Size-Tiered Compaction cannot handle deletes.",
            whyWrong: "Both handle tombstones during merges; STCS simply retains space longer before merging large tiers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "This embodies the RUM Conjecture: storage engines trade off Read, Update (Write), and Memory/Space amplification.",
      },
      {
        id: "lsm-q4",
        conceptTag: "write-amplification",
        question: "An application writes 100 MB of logical keys, and the storage engine writes 100 MB to WAL, 100 MB on L0 flush, and 600 MB across compactions. What is the Write Amplification?",
        options: [
          {
            id: "a",
            text: "`8.0x` (`800 MB physical / 100 MB logical`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`0.125x` (`100 MB / 800 MB`).",
            whyWrong: "Write amplification is physical bytes divided by logical bytes, so it is >= 1.",
          },
          {
            id: "c",
            text: "`1.0x` because WAL bytes don't count.",
            whyWrong: "All physical storage writes (WAL, flushes, compactions) contribute to SSD wear and I/O consumption.",
          },
          {
            id: "d",
            text: "`6.0x` excluding flushes.",
            whyWrong: "Total physical writes equal 100 + 100 + 600 = 800 MB.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Write amplification = total physical disk bytes written / logical user bytes written = 800 / 100 = 8.0x.",
      },
      {
        id: "lsm-q5",
        conceptTag: "l0-stalls",
        question: "Why must a read query potentially check *all* L0 SSTables even when Bloom filters pass, whereas it checks at most one file in L1?",
        options: [
          {
            id: "a",
            text: "L0 SSTables come from independent MemTable flushes and have overlapping key ranges, while L1 files are compacted into disjoint non-overlapping key ranges.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "L1 SSTables are kept unsorted.",
            whyWrong: "All SSTables are sorted.",
          },
          {
            id: "c",
            text: "L0 files use UDP instead of file descriptors.",
            whyWrong: "Local storage reads are file I/O, not UDP.",
          },
          {
            id: "d",
            text: "L1 ignores tombstones.",
            whyWrong: "L1 preserves tombstones until bottommost compaction.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Non-overlapping ranges in L1+ let binary search pick the single candidate SSTable covering the target key.",
      },
    ],
    realWorldUseCases: [
      {
        system: "RocksDB (Meta / CockroachDB / Kafka Streams)",
        scenario:
          "Powers high-throughput embedded key-value state stores and distributed storage engines with Leveled Compaction + per-SSTable Bloom filters.",
        whyItFits:
          "Sustains high sequential ingest and compressed sorted storage while keeping point reads fast.",
      },
      {
        system: "Apache Cassandra & ScyllaDB",
        scenario:
          "Offers Size-Tiered, Leveled, and Time-Window Compaction Strategies across distributed partitions.",
        whyItFits:
          "Time-series append workloads use Time-Window Compaction to expire whole SSTables cleanly without tombstone storms.",
      },
    ],
    tradeOffs: {
      pros: [
        "Converts random writes into sequential WAL + MemTable + batched SSTable flushes for superior write throughput.",
        "Sorted immutable SSTables compress densely with low space fragmentation compared to partially filled B-Tree pages.",
      ],
      cons: [
        "Background compaction creates Write Amplification and periodic SSD/CPU I/O spikes (compaction stalls).",
        "Point reads and range scans may inspect multiple SSTables and tombstones unless mitigated by Bloom filters and tuning.",
      ],
      useWhen:
        "Workloads are write-heavy, append/time-series oriented, or store large compressed KV datasets on SSDs.",
      avoidWhen:
        "Strict predictable read tail latency on heavily mutated small datasets favors B-Tree stability without background compaction spikes.",
    },
    commonMisconceptions: [
      {
        misconception: "Deleting rows in an LSM-Tree frees disk space immediately.",
        reality: "Deletes actually *consume* extra disk space initially by writing a tombstone until compaction reaches the oldest level.",
      },
      {
        misconception: "LSM-Trees always have lower write amplification than B-Trees.",
        reality: "Aggressive Leveled Compaction on small random updates across deep levels can exhibit substantial write amplification (10x–30x).",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 4-entry MemTable, 64-byte synthetic entries, and simplified 3-level (`L0/L1/L2`) SSTable storage.",
        "Tombstones are dropped when all runs at L2 or below are absent (simplified bottommost-level rule).",
      ],
      limitations: [
        "Does not model SSTable block indexes, zstd/LZ4 compression ratios, or background compaction rate-limiting threads.",
        "Read path simulates table probe counts rather than sub-microsecond page-cache vs NVMe latency.",
      ],
      disclaimer:
        "Educational LSM-Tree simulator illustrating MemTables, SSTables, tombstones, and amplification trade-offs.",
    },
    keyTakeaways: [
      "LSM-Trees buffer writes in WAL + sorted RAM MemTables and flush immutable sorted SSTables.",
      "Deletes append tombstones; space is reclaimed asynchronously during background compaction.",
      "Leveled compaction favors read/space efficiency; Size-Tiered favors lower write amplification.",
    ],
    glossaryTermIds: ["lsm-tree", "sstable", "write-amplification", "bloom-filter"],
    references: [
      {
        id: "ref-lsm-1996",
        title: "The Log-Structured Merge-Tree (LSM-Tree)",
        source: "O'Neil, Cheng, Gawlick, O'Neil — Acta Informatica (1996)",
        kind: "paper",
        note: "Foundational paper introducing multi-component log-structured merge trees and I/O cost analysis.",
      },
      {
        id: "ref-rocksdb-leveled",
        title: "RocksDB Wiki — Leveled Compaction",
        source: "Meta / RocksDB Documentation",
        url: "https://github.com/facebook/rocksdb/wiki/Leveled-Compaction",
        kind: "documentation",
        note: "Explains L0 overlaps, 10x level sizing ratios, write amplification, and read/space trade-offs.",
      },
    ],
  },

  // =========================================================================
  // 72. Write-Ahead Logging
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t9-72-write-ahead-logging",
    slug: "write-ahead-logging",
    trackId: "track-09",
    trackSlug: "distributed-algorithms-and-storage",
    number: 72,
    order: 8,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t4-28-acid-transactions", "t9-71-lsm-trees-and-compaction"],
    tags: ["wal", "durability", "fsync", "checkpoint", "crash-recovery"],
    title: "Write-Ahead Logging",
    subtitle: "Sequential durability, checkpointing, ARIES-style crash recovery, and fsync assumptions",
    summary:
      "Execute committed and uncommitted mutations across a RAM buffer pool and disk WAL, simulate sudden power loss with `fsync` ON vs OFF, and replay WAL records past the latest checkpoint.",
    learningObjectives: [
      "Explain why databases append sequentially to a Write-Ahead Log before flushing random dirty data pages.",
      "Trace how checkpoints bound recovery replay time and how Redo recovery replays committed WAL records while excluding uncommitted edits.",
      "Articulate explicit persistence assumptions behind `fsync()` (OS page cache bypass, disk write-cache honesty, and checksums).",
    ],
    theorySections: [
      {
        id: "wal-rule-and-checkpoints",
        heading: "The Write-Ahead Rule, Dirty Pages & Checkpointing",
        summary:
          "Sequential WAL appends deliver ACID durability without paying random data-page flush latency on every commit.",
        body: "Updating B-Tree data pages randomly across disk on every transaction commit would destroy throughput. Instead, storage engines follow the **Write-Ahead Rule**: before modifying a page in the RAM **Buffer Pool** (or before acknowledging `COMMIT`), the engine appends a redo/undo log record sequentially to the **Write-Ahead Log (WAL)** on disk. Data pages stay dirty in RAM and flush asynchronously in the background. Periodically, a **Checkpoint** flushes dirty buffer pages to data files and records `checkpointLsn`—guaranteeing that after a crash, recovery only needs to replay WAL records with `LSN > checkpointLsn`.",
        keyPoints: [
          "Committed records (`COMMIT`) in WAL after `checkpointLsn` are **Redone** on restart so zero committed data is lost.",
          "Uncommitted records (`UNCOMMITTED`) are rolled back / excluded so partial transactions never corrupt persistent state.",
          "Checkpoints trade background write I/O for bounded crash-recovery restart times.",
        ],
      },
      {
        id: "wal-fsync-assumptions",
        heading: "Persistence Assumptions: Why `fsync()` Matters (And Can Still Be Fooled)",
        summary:
          "Durability relies on OS page cache flushes, honest storage firmware, and CRC checksums.",
        body: "Writing to a file via `write()` only copies bytes into the OS kernel's volatile **page cache** in RAM! If `fsyncOnCommit` is disabled (`fsync=off`), commits appear ultra-fast, yet a power outage evaporates the OS page cache—silently losing acknowledged commits (`lostCommittedCount > 0`). Even with `fsync()` enabled, true durability relies on explicit hardware assumptions: (1) the OS honors `fsync` / `F_FULLFSYNC` by flushing volatile SSD/HDD controller caches to NAND/platter, (2) torn partial page writes are protected via **full-page writes** or copy-on-write, and (3) WAL frames carry **CRC32C checksums** to detect silent bit-rot or truncated tails on crash.",
        keyPoints: [
          "`write()` != durable; `fsync()` (or `fdatasync()` / `O_DIRECT`) is required to cross from OS RAM to non-volatile media.",
          "Group Commit batches multiple concurrent transactions into a single `fsync()` call to amortize disk flush latency.",
          "Consumer-grade SSDs with dishonest volatile write caches can lose acknowledged `fsync` data on sudden power loss without power-loss protection capacitors.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "distributed_algorithms_storage",
      scenarioKey: "write-ahead-logging",
      stepLabels: [
        "Commit & uncommitted writes to RAM + WAL",
        "Inspect fsync ON vs OFF durability",
        "Simulate Power Loss Crash",
        "Replay WAL after Checkpoint LSN",
      ],
      challengeTargetSummary:
        "With fsync ON, execute a committed write, trigger a Power Loss Crash, and recover exact committed state via WAL replay.",
      challengeValidationKey: "wal-crash-recovery",
    },
    guidedSteps: [
      {
        id: "wal-step-1",
        title: "Execute Committed & Uncommitted Writes",
        instruction:
          "Ensure `fsync: ON` is enabled, click `Commit Write (acct-1=$150)` and `Uncommitted Write (acct-2=$999)`.",
        recommendedAction:
          "Click both write buttons while keeping `fsync: ON`.",
        observationPrompt:
          "Both pages become `(dirty)` in the RAM Buffer Pool while `Disk Data Pages` still hold `$100` and `$200`; `Durable WAL entries` rises to `2`.",
      },
      {
        id: "wal-step-2",
        title: "Simulate Sudden Power Loss",
        instruction:
          "Click `Simulate Power Loss Crash` before running a checkpoint.",
        recommendedAction: "Click `Simulate Power Loss Crash`.",
        observationPrompt:
          "The Volatile RAM Buffer Pool vanishes completely, yet `Lost TXs` stays `0` because the WAL was fsynced.",
      },
      {
        id: "wal-step-3",
        title: "Restart & Replay WAL",
        instruction:
          "Click `Restart & Replay WAL` to reconstruct disk pages from durable WAL records.",
        recommendedAction: "Click `Restart & Replay WAL` and check `Disk Data Pages`.",
        observationPrompt:
          "`page:acct-1` recovers to `$150` (Redo of committed tx), while uncommitted `$999` on `page:acct-2` is NOT applied (`$200`).",
      },
    ],
    experiments: [
      {
        id: "wal-exp-fsync-off",
        title: "Acknowledged Data Loss When fsync Is OFF",
        hypothesis:
          "Setting `fsync: OFF`, executing a Committed Write, and crashing before Checkpoint will permanently lose the committed write.",
        controlsToAdjust: ["Reset", "Toggle fsync: OFF", "Commit Write", "Simulate Power Loss Crash", "Restart & Replay WAL"],
        expectedObservation:
          "The committed record sat in `Volatile OS cache` and evaporated on crash (`Lost TXs: 1`); `page:acct-1` reverts to `$100`!",
        takeaway:
          "Disabling `fsync` trades ACID durability for raw write speed—acceptable only when data can be rebuilt or replicated elsewhere.",
      },
      {
        id: "wal-exp-checkpoint",
        title: "Checkpointing Bounds WAL Replay Work",
        hypothesis:
          "Running `Run Checkpoint` before a crash flushes dirty RAM pages cleanly to disk and advances `Checkpoint LSN` so future recovery replays zero old records.",
        controlsToAdjust: ["Commit Write", "Run Checkpoint", "Simulate Power Loss Crash", "Restart & Replay WAL"],
        expectedObservation:
          "Disk data pages already hold `$150` prior to crash, and replay processes 0 pre-checkpoint records.",
        takeaway:
          "Frequent checkpoints cut database restart RTO after crashes at the cost of periodic background disk writes.",
      },
    ],
    failureScenarios: [
      {
        id: "wal-fail-unfsynced-loss",
        title: "Volatile Page-Cache Data Loss on Power Failure",
        trigger: "`fsync=off` (or disk controller lies about cache flush) followed by sudden kernel panic or power cut.",
        impact: "Client-acknowledged transactions vanish permanently after restart, violating ACID Durability.",
        mitigation: "Keep `fsync=on` (`fullfsync` on macOS/battery-backed RAID/NVMe PLP) and use Group Commit to keep throughput high.",
      },
      {
        id: "wal-fail-disk-full",
        title: "WAL Volume Exhaustion Blocking Checkpoints & Writes",
        trigger: "Stalled replication slot or disabled checkpointing prevents old WAL segments from recycling.",
        impact: "WAL disk fills 100%, halting all database writes and risking ungraceful shutdown.",
        mitigation: "Monitor WAL disk usage, cap replication slot retention (`max_slot_wal_keep_size`), and tune checkpoint intervals.",
      },
    ],
    challenge: {
      id: "wal-challenge",
      title: "Prove WAL Durability & Crash Recovery",
      prompt:
        "Keep `fsync: ON`, execute a Committed Write, simulate a Power Loss Crash, and run `Restart & Replay WAL` so committed data recovers cleanly.",
      hints: [
        "Verify `fsync: ON` is active before clicking `Commit Write (acct-1=$150)`.",
        "Click `Simulate Power Loss Crash`, then `Restart & Replay WAL`.",
      ],
      successMessage:
        "WAL recovery verified! Committed transactions survived RAM loss while uncommitted edits stayed excluded.",
    },
    nodeExplanations: [
      {
        nodeId: "wal-log",
        label: "Sequential Disk WAL",
        role: "Append-only log storing ordered `(LSN, txId, key, afterValue, committed)` frames.",
        healthyBehavior: "Persists committed frames via `fsync()` before acknowledging callers.",
        failureMode: "If `fsync` is disabled, records sit in volatile OS cache and evaporate on power loss.",
        tuningTip: "Use Group Commit (`commit_delay`) to amortize one `fsync()` across dozens of concurrent commits.",
      },
      {
        nodeId: "buffer-pool",
        label: "RAM Buffer Pool",
        role: "In-memory page cache holding hot data pages and marking modified pages `(dirty)` until checkpoint.",
        healthyBehavior: "Serves fast RAM reads/writes and flushes dirty pages asynchronously at checkpoints.",
        failureMode: "Entire buffer pool disappears instantaneously on sudden power loss or `SIGKILL`.",
        tuningTip: "Pair `shared_buffers` sizing with checkpoint spread (`checkpoint_completion_target`) to avoid I/O stalls.",
      },
    ],
    quiz: [
      {
        id: "wal-q1",
        conceptTag: "write-ahead-rule",
        question: "What does the 'Write-Ahead' rule require before a dirty data page may be flushed—or before a commit is acknowledged?",
        options: [
          {
            id: "a",
            text: "The corresponding log record describing the change must be durably written (`fsync`) to the WAL first.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All B-Tree index pages must be rewritten alphabetically on every write.",
            whyWrong: "Rewriting entire indexes per write would defeat the purpose of sequential WAL.",
          },
          {
            id: "c",
            text: "The OS page cache must be disabled globally for all applications.",
            whyWrong: "Databases manage durability via targeted `fsync`/`O_DIRECT` on WAL and data files.",
          },
          {
            id: "d",
            text: "The client must keep a copy of the database page in browser `localStorage`.",
            whyWrong: "Durability is enforced by server-side storage WAL.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Ensuring the WAL record is durable before dirty-page overwrite or commit ACK allows both Redo (for committed changes) and Undo (for uncommitted changes).",
      },
      {
        id: "wal-q2",
        conceptTag: "fsync-vs-write",
        question: "Why can disabling `fsync()` cause acknowledged transactions to vanish on a power outage even though `write()` succeeded?",
        options: [
          {
            id: "a",
            text: "Standard `write()` only copies data into volatile kernel RAM (OS page cache); without `fsync()`, dirty buffers may not reach physical disk before power cuts.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`write()` encrypts data using keys that expire every second.",
            whyWrong: "It is volatile OS buffering, not key expiration.",
          },
          {
            id: "c",
            text: "Power cuts reverse the direction of LSN sequence numbers.",
            whyWrong: "LSNs remain monotonic; un-flushed RAM buffers simply disappear.",
          },
          {
            id: "d",
            text: "Checkpoints automatically delete disk data files when `fsync=off`.",
            whyWrong: "Checkpoints flush data, though un-fsynced writes remain vulnerable until flushed.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Only an explicit flush (`fsync`/`fdatasync`) instructs the OS and disk controller to persist buffered writes to non-volatile media.",
      },
      {
        id: "wal-q3",
        conceptTag: "checkpoint-role",
        question: "What is the primary purpose of periodic WAL Checkpoints?",
        options: [
          {
            id: "a",
            text: "Flushing dirty buffer-pool pages to data files so crash recovery only replays WAL records after `checkpointLsn` and old WAL files can be recycled.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Eliminating the need for a WAL altogether.",
            whyWrong: "Checkpoints happen periodically (e.g., every few minutes); WAL protects every commit in between.",
          },
          {
            id: "c",
            text: "Converting committed transactions back into uncommitted state.",
            whyWrong: "Checkpoints persist committed dirty pages durably.",
          },
          {
            id: "d",
            text: "Running leader election across HTTP load balancers.",
            whyWrong: "Checkpoints are a local storage-engine recovery boundary.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without checkpoints, replaying years of WAL on restart would take hours and exhaust disk space.",
      },
      {
        id: "wal-q4",
        conceptTag: "uncommitted-recovery",
        question: "During crash recovery, if an uncommitted transaction (`tx-2`) modified a buffer page before the crash, what must recovery guarantee?",
        options: [
          {
            id: "a",
            text: "Changes from `tx-2` are excluded / rolled back (Undo) so partial uncommitted writes never become durable.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`tx-2` is forcibly committed so no work is wasted.",
            whyWrong: "Auto-committing aborted/in-flight transactions violates Atomicity.",
          },
          {
            id: "c",
            text: "All previously committed transactions are also erased.",
            whyWrong: "Committed transactions remain durable via Redo.",
          },
          {
            id: "d",
            text: "The database stays read-only permanently.",
            whyWrong: "Once Redo/Undo finishes, normal read/write service resumes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "ARIES recovery ensures Atomicity (no uncommitted partial writes survive) and Durability (all committed writes survive).",
      },
      {
        id: "wal-q5",
        conceptTag: "group-commit",
        question: "How do PostgreSQL, RocksDB, and MySQL achieve high commit throughput without disabling `fsync()`?",
        options: [
          {
            id: "a",
            text: "Group Commit: batching multiple concurrent threads' WAL records into a single sequential write + `fsync()` syscall.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Running `fsync()` only once per month.",
            whyWrong: "Monthly flushes would lose weeks of committed data on crash.",
          },
          {
            id: "c",
            text: "Storing WAL inside DNS TXT records.",
            whyWrong: "WAL lives on fast local/replicated block storage.",
          },
          {
            id: "d",
            text: "Disabling all database indexes.",
            whyWrong: "Indexes do not determine `fsync` batching.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Amortizing one `fsync()` across dozens of concurrent writers preserves strict durability while scaling TPS.",
      },
    ],
    realWorldUseCases: [
      {
        system: "PostgreSQL WAL (`pg_wal`) & Streaming Replication",
        scenario:
          "Uses sequential WAL segments for local ARIES-style crash recovery, point-in-time recovery (PITR), and streaming replication to standbys.",
        whyItFits:
          "One unified sequential log guarantees ACID durability locally and ships identical physical page changes to replicas.",
      },
      {
        system: "SQLite WAL Mode (`PRAGMA journal_mode=WAL`)",
        scenario:
          "Appends writes to a separate `-wal` file so concurrent readers read consistent snapshots without blocking writers.",
        whyItFits:
          "Improves concurrency and sequential write speed while preserving full crash safety.",
      },
    ],
    tradeOffs: {
      pros: [
        "Converts random data-page flushes into fast sequential WAL appends while preserving ACID Durability and Atomicity.",
        "Enables bounded crash-recovery RTO via periodic checkpoints and supports replication/PITR.",
      ],
      cons: [
        "Every durable commit must wait for `fsync()` latency unless batched via Group Commit.",
        "WAL segments consume extra disk space and write bandwidth until checkpoints recycle old logs.",
      ],
      useWhen:
        "Any transactional database, consensus state machine (Raft log), or durable broker that must survive sudden process/power crashes.",
      avoidWhen:
        "Pure ephemeral caches (e.g., volatile Redis cache tier) where rebuilding lost RAM from an origin database is faster and cheaper than disk logging.",
    },
    commonMisconceptions: [
      {
        misconception: "Calling `write()` to a file means the data is safe on disk if power cuts 10 ms later.",
        reality: "`write()` places bytes into the OS RAM page cache; without `fsync()`, power loss wipes un-flushed buffers.",
      },
      {
        misconception: "WAL makes databases slow because it doubles writes.",
        reality: "Appending sequentially to WAL is orders of magnitude faster than flushing random 8 KB B-Tree pages synchronously on every commit.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Assumes `fsyncOnCommit = true` genuinely flushes disk controller caches (no dishonest hardware write-back cache without battery/PLP) and WAL records suffer no silent checksum corruption.",
        "Models simplified Redo-only recovery of uncommitted-excluded records rather than full STEAL/NO-FORCE ARIES Undo CLRs.",
      ],
      limitations: [
        "Does not simulate Group Commit batching, torn 16 KB page recovery (`full_page_writes`), or CRC32C checksum validation.",
        "Buffer pool models 2 logical pages rather than LRU clock-sweep page eviction.",
      ],
      disclaimer:
        "Educational WAL recovery simulator; real databases also guard against torn pages, disk cache lying, and WAL segment corruption.",
    },
    keyTakeaways: [
      "The Write-Ahead Rule guarantees durable sequential WAL appends precede dirty data-page flushes and commit acknowledgments.",
      "Checkpoints flush dirty RAM pages cleanly to disk to bound post-crash WAL replay time.",
      "True durability depends on `fsync()` crossing the OS page cache plus honest hardware persistence assumptions.",
    ],
    glossaryTermIds: ["wal", "fsync-durability", "acid"],
    references: [
      {
        id: "ref-aries-1992",
        title: "ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging",
        source: "C. Mohan, D. Haderle, B. Lindsay, H. Pirahesh, P. Schwarz — ACM TODS (1992)",
        kind: "paper",
        note: "Foundational ARIES recovery paper defining Analysis, Redo, and Undo phases with LSNs and checkpoints.",
      },
      {
        id: "ref-pg-wal-docs",
        title: "PostgreSQL Documentation: Reliability and the Write-Ahead Log",
        source: "The PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/wal-intro.html",
        kind: "documentation",
        note: "Explains WAL segments, checkpoints, fsync durability guarantees, and full-page writes.",
      },
    ],
  },
];

