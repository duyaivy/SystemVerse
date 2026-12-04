import { GlossaryTermSchema, type GlossaryTerm } from "@/content/schemas/lesson";
import { GLOSSARY_VI_OVERLAYS } from "@/content/learning/vi/glossary";
import { applyGlossaryViOverlay } from "@/content/learning/vi/types";
import type { Locale } from "@/lib/i18n";

const RAW_GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    id: "rtt",
    term: "Round-Trip Time (RTT)",
    category: "networking",
    definition:
      "Total elapsed time for a signal or packet to travel from source to destination and back to the source.",
    analogyOrExample: "A New York to London fiber packet takes roughly ~70ms RTT due to speed of light in glass (~200 km/ms).",
  },
  {
    id: "dns-ttl",
    term: "DNS Time-to-Live (TTL)",
    category: "networking",
    definition:
      "Duration in seconds that a recursive resolver or client may cache a DNS record before re-querying authoritative nameservers.",
    analogyOrExample: "Low TTL (30s) speeds up IP failover but increases query load on authoritative DNS servers.",
  },
  {
    id: "tcp-handshake",
    term: "Three-Way Handshake",
    category: "networking",
    definition:
      "TCP connection setup exchange (SYN -> SYN-ACK -> ACK) synchronizing initial sequence numbers in both directions before payload transfer.",
    analogyOrExample: "Costs 1 full RTT before an HTTP request can even depart on a cold TCP socket.",
  },
  {
    id: "hol-blocking",
    term: "Head-of-Line (HoL) Blocking",
    category: "networking",
    definition:
      "Delay caused when a lost or slow packet at the front of an ordered stream prevents subsequent buffered packets from being delivered to the application.",
    analogyOrExample: "A single dropped TCP packet stalls all multiplexed HTTP/2 streams sharing that socket; QUIC/HTTP/3 isolates streams over UDP.",
  },
  {
    id: "tls-handshake",
    term: "TLS Handshake",
    category: "networking",
    definition:
      "Cryptographic negotiation authenticating server identity via X.509 certificates and deriving symmetric session keys using ephemeral key exchange.",
    analogyOrExample: "TLS 1.3 cuts cryptographic setup from 2 RTTs (TLS 1.2) down to 1 RTT.",
  },
  {
    id: "idempotency",
    term: "Idempotency",
    category: "networking",
    definition:
      "Property where executing an operation multiple times produces the exact same system state as executing it once.",
    analogyOrExample: "HTTP PUT and DELETE are designed to be idempotent; POST requires an idempotency key to prevent duplicate charges on retries.",
  },
  {
    id: "sse",
    term: "Server-Sent Events (SSE)",
    category: "networking",
    definition:
      "Unidirectional server-to-client streaming protocol over standard HTTP using text/event-stream framing with automatic browser reconnect.",
    analogyOrExample: "Commonly used for AI token streaming and live notification feeds without full-duplex WebSocket complexity.",
  },
  {
    id: "vertical-scaling",
    term: "Vertical Scaling (Scale Up)",
    category: "scaling",
    definition:
      "Adding more CPU cores, RAM, or faster NVMe IOPS to a single machine rather than adding more instances.",
    analogyOrExample: "Simple to deploy initially because zero distributed coordination is required, but hits hardware cost cliffs and single-point-of-failure limits.",
  },
  {
    id: "horizontal-scaling",
    term: "Horizontal Scaling (Scale Out)",
    category: "scaling",
    definition:
      "Running multiple independent server instances behind a router or load balancer so aggregate throughput grows with instance count.",
    analogyOrExample: "Requires stateless app instances so any replica can handle any incoming request.",
  },
  {
    id: "tail-latency",
    term: "Tail Latency (p95 / p99)",
    category: "reliability",
    definition:
      "Upper percentile response times experienced by the slowest 5% (p95) or 1% (p99) of requests rather than the average.",
    analogyOrExample: "A single GC-stalled backend can leave average latency looking normal at 30ms while pushing p99 past 500ms.",
  },
  {
    id: "health-check",
    term: "Active Health Check",
    category: "scaling",
    definition:
      "Periodic probe sent by a load balancer to verify backend readiness before removing unhealthy targets from the routing pool.",
    analogyOrExample: "Consecutive failure thresholds prevent flapping on single transient packet hiccups.",
  },
  {
    id: "consistent-hashing",
    term: "Consistent Hashing",
    category: "scaling",
    definition:
      "Partitioning scheme mapping both cache shards and keys onto a circular ring so adding or removing a node only remaps ~1/N of keys.",
    analogyOrExample: "Using virtual nodes (vnodes) eliminates hot shards when physical server counts are small.",
  },
  {
    id: "cooldown-window",
    term: "Autoscaling Cooldown & Cold Start",
    category: "scaling",
    definition:
      "Minimum waiting period between scaling actions combined with image pull/warmup delay before a newly launched instance serves traffic.",
    analogyOrExample: "If provisioning takes 60s and no cooldown is enforced, rapid bursts cause thrashing and wasted capacity.",
  },
  {
    id: "cache-hit-ratio",
    term: "Cache Hit Ratio",
    category: "caching",
    definition:
      "Fraction of lookups satisfied directly from cache without calling the slower origin store.",
    analogyOrExample: "Dropping from 98% to 90% hit ratio multiplies database origin traffic by 5x (from 2% misses to 10% misses).",
  },
  {
    id: "cache-aside",
    term: "Cache-Aside (Lazy Loading)",
    category: "caching",
    definition:
      "Application explicitly checks cache first, queries origin DB on miss, and populates the cache afterwards.",
    analogyOrExample: "Keeps cache resilient to node failure, though initial cold misses incur an extra hop.",
  },
  {
    id: "write-through",
    term: "Write-Through Caching",
    category: "caching",
    definition:
      "Writes synchronously update both the cache and the backing database before returning success to the caller.",
    analogyOrExample: "Eliminates stale writes at the expense of higher write latency.",
  },
  {
    id: "write-back",
    term: "Write-Back (Write-Behind) Caching",
    category: "caching",
    definition:
      "Writes commit into fast cache memory immediately and flush asynchronously to durable storage later.",
    analogyOrExample: "Dramatically lowers p99 write latency for counters/telemetry, but dirty buffers can be lost on ungraceful node crashes.",
  },
  {
    id: "lru-lfu",
    term: "LRU vs LFU Eviction",
    category: "caching",
    definition:
      "Cache replacement policies choosing victims either by longest idle recency (LRU) or lowest historical access frequency (LFU).",
    analogyOrExample: "One-off batch scans pollute strict LRU caches, whereas LFU shields consistently popular keys.",
  },
  {
    id: "cache-stampede",
    term: "Cache Stampede (Thundering Herd)",
    category: "caching",
    definition:
      "Surge of concurrent origin queries triggered when a popular key expires or is invalidated simultaneously across many workers.",
    analogyOrExample: "Mitigated via singleflight request coalescing, randomized TTL jitter, or probabilistic early refresh.",
  },
  {
    id: "cache-penetration",
    term: "Cache Penetration",
    category: "caching",
    definition:
      "Repeated lookups for nonexistent keys that bypass the cache on every request and hammer the database.",
    analogyOrExample: "Mitigated by Bloom filters or short-TTL negative (null) sentinel caching.",
  },
  {
    id: "acid",
    term: "ACID Properties",
    category: "databases",
    definition:
      "Database transaction guarantees: Atomicity (all-or-nothing), Consistency (valid invariants), Isolation (concurrent safety), Durability (survives crash via WAL).",
    analogyOrExample: "Transferring $100 between accounts relies on Atomicity and WAL Durability so half a transfer never persists.",
  },
  {
    id: "wal",
    term: "Write-Ahead Log (WAL)",
    category: "databases",
    definition:
      "Append-only sequential disk log recording state mutations before applying them to heap pages, enabling crash recovery and replication.",
    analogyOrExample: "Sequential log appends are orders of magnitude faster than random in-place B-Tree page flushes.",
  },
  {
    id: "btree-index",
    term: "B-Tree Index",
    category: "databases",
    definition:
      "Self-balancing multi-way search tree keeping keys sorted for O(log N) point lookups and efficient sequential range scans.",
    analogyOrExample: "High fanout (~200–500 children/node) indexes millions of rows in just 3–4 disk/buffer hops.",
  },
  {
    id: "isolation-level",
    term: "Transaction Isolation Level",
    category: "databases",
    definition:
      "Contract specifying which concurrent read/write phenomena (Dirty Read, Non-Repeatable Read, Phantom Read, Write Skew) a transaction may observe.",
    analogyOrExample: "Higher isolation prevents subtle anomalies but increases lock contention or serialization aborts.",
  },
  {
    id: "connection-pool",
    term: "Database Connection Pool",
    category: "databases",
    definition:
      "Bounded pool of persistent pre-authenticated database sockets shared across app workers to prevent connection storm exhaustion.",
    analogyOrExample: "Hundreds of workers funneling through a bounded pool (e.g., 20–50 sockets) prevents DB context-switch collapse.",
  },
  {
    id: "optimistic-locking",
    term: "Optimistic Concurrency Control",
    category: "databases",
    definition:
      "Assumes rare conflicts: reads a version/timestamp without locking and verifies `WHERE version = expected` on commit, retrying on conflict.",
    analogyOrExample: "Excels under low contention; thrashes under heavy hot-row updates where pessimistic locking wins.",
  },
  {
    id: "replica-lag",
    term: "Replication Lag",
    category: "databases",
    definition:
      "Delay between when a write commits on a primary database and when asynchronous replicas finish applying that WAL mutation.",
    analogyOrExample: "Creates temporary read-after-write staleness unless user sessions pin recent writes to the primary.",
  },
  {
    id: "message-queue",
    term: "Message Queue",
    category: "messaging",
    definition:
      "Asynchronous FIFO/buffered intermediary decoupling producers from consumers to absorb traffic spikes (load leveling) and tolerate worker restarts.",
    analogyOrExample: "If checkout traffic spikes 5x, an order queue buffers jobs so email/PDF workers drain at a steady safe rate.",
  },
  {
    id: "pub-sub",
    term: "Publish–Subscribe (Pub/Sub)",
    category: "messaging",
    definition:
      "Messaging model where publishers emit events to a topic and every independent subscriber group receives its own copy rather than competing for single deliveries.",
    analogyOrExample: "An OrderPlaced event fans out simultaneously to Billing, Inventory, and Analytics subscriber groups.",
  },
  {
    id: "kafka-partition",
    term: "Log Partition",
    category: "messaging",
    definition:
      "Ordered, immutable append-only sequence within a topic providing strict per-partition ordering and horizontal parallelism across brokers and consumers.",
    analogyOrExample: "Hashing by order_id routes all events for order-42 to Partition 2 so status updates stay strictly ordered.",
  },
  {
    id: "consumer-group",
    term: "Consumer Group & Offsets",
    category: "messaging",
    definition:
      "Set of cooperating consumers sharing a topic where each partition is owned by at most one consumer in the group, tracking progress via committed offsets.",
    analogyOrExample: "With 4 partitions and 6 consumers in one group, 4 consumers read 1 partition each and 2 remain idle.",
  },
  {
    id: "consumer-lag",
    term: "Consumer Lag",
    category: "messaging",
    definition:
      "Offset difference between the latest produced record in a partition (high-water mark) and the consumer group's latest committed offset.",
    analogyOrExample: "If producers are at offset 12,400 and consumers committed 11,900, consumer lag is 500 messages.",
  },
  {
    id: "delivery-semantics",
    term: "Delivery Semantics",
    category: "messaging",
    definition:
      "Guarantee describing message loss vs duplication under failure: at-most-once (may drop), at-least-once (may duplicate), or scoped effectively-once within a bounded transactional pipeline.",
    analogyOrExample: "At-least-once delivery paired with consumer idempotency keys gives safe end-to-end state without cross-system 2PC.",
  },
  {
    id: "dead-letter-queue",
    term: "Dead Letter Queue (DLQ)",
    category: "messaging",
    definition:
      "Quarantine queue receiving poison-pill messages that exceed max delivery attempts so they stop blocking healthy queue consumers.",
    analogyOrExample: "A malformed webhook payload fails 3 retries and routes to orders.dlq for inspection instead of starving the main queue.",
  },
  {
    id: "sharding",
    term: "Horizontal Sharding",
    category: "distributed_data",
    definition:
      "Splitting a dataset across independent database instances (shards) using a partition key so storage and write throughput scale horizontally.",
    analogyOrExample: "Sharding users by hash(user_id) % 8 spreads writes across 8 primaries, though cross-shard JOINs become scatter-gather queries.",
  },
  {
    id: "cap-theorem",
    term: "CAP Theorem",
    category: "distributed_data",
    definition:
      "In an asynchronous network subject to partitions (P), a distributed data store must choose between linearizable Consistency (C) and total Availability (A) during a partition.",
    analogyOrExample: "Without a partition, a healthy system can provide both C and A; during a split, CP rejects minority writes while AP accepts potentially divergent writes.",
  },
  {
    id: "pacelc-theorem",
    term: "PACELC Theorem",
    category: "distributed_data",
    definition:
      "Extension of CAP: if there is a Partition (P), trade off Availability (A) vs Consistency (C); Else (E) during normal operation, trade off Latency (L) vs Consistency (C).",
    analogyOrExample: "Dynamo-style PA/EL favors low latency in normal mode and availability during partitions; Spanner-style PC/EC favors strong consistency in both.",
  },
  {
    id: "eventual-consistency",
    term: "Eventual Consistency",
    category: "distributed_data",
    definition:
      "Weak consistency guarantee that if no new updates arrive for a key, all replicas will eventually converge to the same value—distinct from permanent data loss.",
    analogyOrExample: "Async followers serve stale reads for 200ms after a write, then converge—unlike crashing an un-replicated primary which loses data.",
  },
  {
    id: "quorum",
    term: "Read / Write Quorum (N, W, R)",
    category: "distributed_data",
    definition:
      "Replication rule requiring W acknowledgments for writes and R responses for reads out of N replicas; setting W + R > N guarantees read/write replica overlap.",
    analogyOrExample: "With N=3, W=2, R=2, at least one queried node in R holds the latest write from W.",
  },
  {
    id: "two-phase-commit",
    term: "Two-Phase Commit (2PC)",
    category: "distributed_data",
    definition:
      "Atomic commitment protocol using a Prepare voting phase followed by Commit/Abort decision; a blocking protocol if the coordinator crashes after participants vote YES.",
    analogyOrExample: "Participants hold row locks in PREPARED state until the crashed coordinator recovers or an operator intervenes.",
  },
  {
    id: "api-gateway",
    term: "API Gateway",
    category: "microservices",
    definition:
      "Edge reverse-proxy entrypoint handling authentication, TLS termination, rate limiting, request routing, and protocol translation for backend microservices.",
    analogyOrExample: "Prevents every microservice from re-implementing JWT verification and token-bucket rate limiting.",
  },
  {
    id: "service-discovery",
    term: "Service Discovery",
    category: "microservices",
    definition:
      "Dynamic registry mapping logical service names to healthy network endpoints via heartbeats, health checks, and TTL-cached resolution.",
    analogyOrExample: "Consul, Eureka, or Kubernetes CoreDNS/Endpoints update routing tables as ephemeral pods autoscale.",
  },
  {
    id: "grpc",
    term: "gRPC & Protobuf",
    category: "microservices",
    definition:
      "High-performance RPC framework using binary Protocol Buffers contracts over multiplexed HTTP/2 streams for low-latency service-to-service calls.",
    analogyOrExample: "Avoids HTTP/1.1 head-of-line socket stalls and verbose JSON parsing for internal microservice meshes.",
  },
  {
    id: "saga-pattern",
    term: "Saga Pattern",
    category: "microservices",
    definition:
      "Long-lived distributed workflow composed of local ACID transactions per service paired with explicit compensating transactions to semantically undo prior steps on failure.",
    analogyOrExample: "If shipping fails after charging a card, the saga executes RefundPayment; if RefundPayment itself fails, retries/DLQ recovery is required.",
  },
  {
    id: "transactional-outbox",
    term: "Transactional Outbox",
    category: "microservices",
    definition:
      "Pattern writing domain state and an outbox event row inside the same local ACID database transaction, then relaying events to a broker reliably via polling or CDC.",
    analogyOrExample: "Eliminates the dual-write crash window where a DB commit succeeds but publishing to Kafka crashes.",
  },
  {
    id: "cqrs-event-sourcing",
    term: "CQRS & Event Sourcing",
    category: "microservices",
    definition:
      "Separating write commands from read query models (CQRS), optionally persisting every state transition as an immutable append-only event log (Event Sourcing).",
    analogyOrExample: "Bank ledgers append Debit/Credit events and materialize balance projections asynchronously.",
  },
  {
    id: "rate-limiting",
    term: "Rate Limiting",
    category: "reliability",
    definition:
      "Traffic admission policy capping request rates per tenant, IP, or route using algorithms such as Fixed Window, Sliding Window, Token Bucket, or Leaky Bucket.",
    analogyOrExample: "Returning HTTP 429 with Retry-After protects downstream databases from abusive or runaway client loops.",
  },
  {
    id: "leaky-bucket",
    term: "Token Bucket vs Leaky Bucket",
    category: "reliability",
    definition:
      "Token Bucket allows controlled bursts up to bucket capacity, while Leaky Bucket smooths bursty inflows into a constant-rate outflow queue and drops overflows.",
    analogyOrExample: "Token Bucket fits bursty API clients; Leaky Bucket shapes steady packet/job pacing to fragile downstreams.",
  },
  {
    id: "circuit-breaker",
    term: "Circuit Breaker",
    category: "reliability",
    definition:
      "Resilience state machine (Closed -> Open -> Half-Open) that detects sustained downstream failure and fails fast without waiting for slow timeouts, probing recovery periodically.",
    analogyOrExample: "Tripping Open turns 1,500ms hanging timeouts into 2ms fast fallbacks while giving a crashing dependency room to recover.",
  },
  {
    id: "exponential-backoff-jitter",
    term: "Exponential Backoff & Jitter",
    category: "reliability",
    definition:
      "Retry scheduling that doubles wait intervals per failed attempt and adds bounded randomness (jitter) to desynchronize retry waves across clients.",
    analogyOrExample: "Full jitter prevents 10,000 failed callers from waking up at the exact same millisecond to re-crush a recovering server.",
  },
  {
    id: "bulkhead",
    term: "Bulkhead Pattern",
    category: "reliability",
    definition:
      "Resource isolation partitioning thread pools, connection pools, or queues by dependency/tenant so one failing subsystem cannot exhaust shared capacity.",
    analogyOrExample: "Separating Payment worker pools from Catalog pools keeps browsing fast even if the payment gateway stalls.",
  },
  {
    id: "load-shedding",
    term: "Backpressure & Load Shedding",
    category: "reliability",
    definition:
      "Backpressure signals upstream congestion when buffers fill; load shedding intentionally drops excess or low-priority requests early so admitted requests meet latency SLOs.",
    analogyOrExample: "Rejecting 20% excess requests immediately preserves 40ms p95 for the remaining 80% instead of timing out 100%.",
  },
  {
    id: "leader-election",
    term: "Leader Election",
    category: "distributed_algorithms",
    definition:
      "Coordination protocol selecting a single active coordinator among cluster peers so scheduled tasks, lock leases, or write routing avoid duplicate execution—not equivalent to replicated log consensus by itself.",
    analogyOrExample: "Electing one cron-scheduler leader avoids billing every customer twice, though consensus or fencing is still needed for state durability.",
  },
  {
    id: "raft-consensus",
    term: "Raft Consensus",
    category: "distributed_algorithms",
    definition:
      "Understandable replicated state machine consensus algorithm using monotonic terms, randomized election timeouts, majority quorums, and leader-driven AppendEntries log replication.",
    analogyOrExample: "etcd, Consul, and CockroachDB ranges use Raft groups so a 5-node cluster commits writes once at least 3 nodes persist the log entry.",
  },
  {
    id: "quorum-term",
    term: "Election Term",
    category: "distributed_algorithms",
    definition:
      "Monotonically increasing logical epoch in Raft (and Paxos ballot numbers) acting as a logical clock to detect stale leaders and enforce at most one leader per term.",
    analogyOrExample: "If a partitioned Term 2 leader sends AppendEntries to a follower already in Term 3, the follower rejects the stale RPC immediately.",
  },
  {
    id: "split-brain",
    term: "Split-Brain",
    category: "distributed_algorithms",
    definition:
      "Failure condition where a network partition causes two disjoint subsets of nodes to each believe they hold the active leader or lock, risking divergent writes and data corruption.",
    analogyOrExample: "Without majority quorum rules, a 2-node cluster split across a broken switch produces two self-proclaimed primaries.",
  },
  {
    id: "phi-accrual",
    term: "Phi Accrual Failure Detector",
    category: "distributed_algorithms",
    definition:
      "Adaptive failure detector outputting a continuous suspicion level (phi) derived from recent heartbeat inter-arrival distributions instead of a rigid binary timeout.",
    analogyOrExample: "Cassandra and Akka raise suspicion gradually during WAN jitter and mark a peer unreachable only when phi exceeds the configured threshold.",
  },
  {
    id: "vector-clock",
    term: "Vector Clock",
    category: "distributed_algorithms",
    definition:
      "Array of per-node logical counters attached to events and messages that captures partial causal ordering and detects concurrent conflicting updates without synchronized wall clocks.",
    analogyOrExample: "If replica A has [2,1,0] and replica B has [1,2,0], neither dominates, proving the writes happened concurrently.",
  },
  {
    id: "happens-before",
    term: "Happens-Before Relation (→)",
    category: "distributed_algorithms",
    definition:
      "Lamport's strict partial order across distributed events: local program order, message send before receipt, and transitive closure; events unordered by → are concurrent (||).",
    analogyOrExample: "A reply message always happens-after the question message, whereas two independent mobile checkouts with no message chain are concurrent.",
  },
  {
    id: "fencing-token",
    term: "Fencing Token",
    category: "distributed_algorithms",
    definition:
      "Monotonically increasing number issued by a lock service on each lock acquisition and validated by the storage server so stale clients returning from GC pauses cannot overwrite newer writes.",
    analogyOrExample: "If Client B acquires token #2 and writes to storage, Client A waking up late with token #1 is rejected because 1 < 2.",
  },
  {
    id: "bloom-filter",
    term: "Bloom Filter",
    category: "databases",
    definition:
      "Space-efficient probabilistic bit-array data structure testing set membership using k hash functions; yields zero false negatives (assuming static inserts and no uncounted deletes) with tunable false-positive rate.",
    analogyOrExample: "RocksDB checks an SSTable's Bloom filter in RAM before issuing an SSD read, skipping 99% of non-existent key lookups.",
  },
  {
    id: "lsm-tree",
    term: "Log-Structured Merge-Tree (LSM-Tree)",
    category: "databases",
    definition:
      "Write-optimized storage engine buffering inserts in an in-memory MemTable (backed by WAL) and flushing immutable sorted SSTables merged asynchronously via background compaction.",
    analogyOrExample: "RocksDB, Cassandra, and LevelDB convert random writes into sequential appends, trading read/write amplification for high ingest speed.",
  },
  {
    id: "write-amplification",
    term: "Write Amplification",
    category: "databases",
    definition:
      "Ratio of physical bytes written to storage (including WAL, MemTable flushes, and repeated background compactions) divided by logical bytes written by the application.",
    analogyOrExample: "Leveled compaction can rewrite hot data multiple times across L0->L1->L2, producing write amplification of 10x or more.",
  },
  {
    id: "sstable",
    term: "SSTable (Sorted String Table)",
    category: "databases",
    definition:
      "Immutable on-disk file storing key-value entries sorted by key along with sparse index offsets and optional Bloom filters for fast point lookups and range scans.",
    analogyOrExample: "Because SSTables are never mutated in place, overwrites and tombstone deletes create newer entries resolved during reads or compaction.",
  },
  {
    id: "fsync-durability",
    term: "fsync() Durability",
    category: "databases",
    definition:
      "Operating system call flushing dirty page-cache buffers to physical non-volatile disk media (subject to disk controller write-cache honesty) so committed WAL frames survive power loss.",
    analogyOrExample: "Disabling fsync boosts commit throughput dramatically, but an unexpected power loss erases acknowledged writes still sitting in OS RAM.",
  },
  {
    id: "session-cookie",
    term: "Opaque Session Cookie",
    category: "security",
    definition:
      "Random unguessable identifier stored in a browser cookie (`HttpOnly`, `Secure`, `SameSite`) referencing authoritative authentication state inside a server-side session store.",
    analogyOrExample: "Revoking a compromised session in Redis logs the attacker out on the very next HTTP request.",
  },
  {
    id: "jwt",
    term: "JSON Web Token (JWT / JWS)",
    category: "security",
    definition:
      "Compact signed token (`header.payload.signature`) carrying verifiable claims (`iss`, `sub`, `aud`, `exp`); payload is base64url-encoded (cleartext readable, NOT encrypted unless JWE is used).",
    analogyOrExample: "Anyone can decode a standard JWT payload on jwt.io—signatures prove integrity and authenticity, not confidentiality.",
  },
  {
    id: "refresh-token-rotation",
    term: "Refresh Token Rotation",
    category: "security",
    definition:
      "Security pattern issuing a new single-use refresh token on every refresh call and immediately revoking the entire token family if a spent refresh token is replayed.",
    analogyOrExample: "If an attacker steals `rt-1` and replays it after the legitimate app already rotated to `rt-2`, the server revokes the whole family.",
  },
  {
    id: "oauth2-vs-oidc",
    term: "OAuth 2.0 vs OpenID Connect (OIDC)",
    category: "security",
    definition:
      "OAuth 2.0 is a delegated *authorization* framework issuing scoped Access Tokens for APIs; OpenID Connect builds an *authentication* identity layer on top via signed `id_token` JWTs.",
    analogyOrExample: "OAuth lets a calendar app read your Google Drive (`access_token`); OIDC proves 'Sign in with Google' identity (`id_token`).",
  },
  {
    id: "pkce",
    term: "PKCE (Proof Key for Code Exchange)",
    category: "security",
    definition:
      "OAuth 2.0 extension binding an authorization code to a client-held cryptographic `code_verifier` via a `code_challenge` hash so intercepted auth codes cannot be exchanged by attackers.",
    analogyOrExample: "Mandatory in OAuth 2.1 for SPAs, mobile apps, and confidential clients alike to block code-interception attacks.",
  },
  {
    id: "rbac-vs-abac",
    term: "RBAC vs ABAC",
    category: "security",
    definition:
      "Role-Based Access Control maps permissions to static roles (admin, editor); Attribute-Based Access Control evaluates dynamic subject, resource, action, and environment attributes.",
    analogyOrExample: "RBAC grants 'editor' write access everywhere; ABAC adds 'only if subject.dept === doc.dept and mfaVerified === true'.",
  },
  {
    id: "cors",
    term: "CORS (Cross-Origin Resource Sharing)",
    category: "security",
    definition:
      "Browser Same-Origin Policy relaxation protocol using Access-Control-Allow-* headers to control which web origins may read responses via client JS; ignored by non-browser HTTP clients like curl.",
    analogyOrExample: "CORS never replaces server authentication—it only governs cross-origin browser JavaScript reads.",
  },
  {
    id: "csrf",
    term: "CSRF (Cross-Site Request Forgery)",
    category: "security",
    definition:
      "Attack tricking a victim's browser into sending an authenticated state-changing cross-site request where the browser auto-attaches ambient session cookies.",
    analogyOrExample: "Defeated via SameSite=Lax/Strict cookies and secret anti-CSRF tokens validated server-side.",
  },
  {
    id: "xss",
    term: "XSS (Cross-Site Scripting)",
    category: "security",
    definition:
      "Injection vulnerability where untrusted input executes as JavaScript inside a victim's origin, allowing DOM manipulation, same-origin API calls, and theft of non-HttpOnly tokens.",
    analogyOrExample: "Prevented primarily by context-aware output escaping/encoding and strict Content Security Policy (CSP).",
  },
  {
    id: "zero-trust",
    term: "Zero Trust Architecture",
    category: "security",
    definition:
      "Security model assuming the internal network may already be compromised ('never trust, always verify'), requiring strong cryptographic identity and least-privilege authorization on every hop.",
    analogyOrExample: "Replaces trusted VPC subnets with per-request identity verification, mTLS, and service-level authorization.",
  },
  {
    id: "mtls",
    term: "Mutual TLS (mTLS)",
    category: "security",
    definition:
      "Two-way TLS handshake where both server and client present X.509 certificates signed by a trusted CA, establishing encrypted transport and strong workload-to-workload identity.",
    analogyOrExample: "Service meshes like Istio/Linkerd automate short-lived SPIFFE mTLS certificates between microservices.",
  },
  {
    id: "observability-pillars",
    term: "Logs, Metrics, and Traces",
    category: "observability",
    definition:
      "Complementary telemetry signals: Metrics track cheap numeric aggregations over time, Traces map end-to-end causal execution across services, and Logs capture rich discrete event details.",
    analogyOrExample: "Metrics alert that p99 spiked; Traces reveal payment-db stalled; Logs explain the exact SQL deadlock error.",
  },
  {
    id: "distributed-tracing",
    term: "Distributed Tracing & Spans",
    category: "observability",
    definition:
      "Technique assigning a shared traceId across microservice hops where each operation emits a timed Span linked via parentSpanId to form a causal waterfall.",
    analogyOrExample: "W3C traceparent headers propagate trace context across HTTP and message queues.",
  },
  {
    id: "sli-slo-sla",
    term: "SLI, SLO, and SLA",
    category: "observability",
    definition:
      "Service Level Indicator (measured ratio like good/total), Service Level Objective (internal engineering reliability target), and Service Level Agreement (external legal/financial contract).",
    analogyOrExample: "Set internal SLO (99.9%) tighter than customer SLA (99.5%) so teams act before SLA credits trigger.",
  },
  {
    id: "error-budget",
    term: "Error Budget",
    category: "observability",
    definition:
      "Allowable unreliability (`1 - SLO`) over a rolling window balancing feature velocity against operational stability.",
    analogyOrExample: "At 99.9% SLO over 10,000 requests, the error budget is 10 failed requests before freezing risky releases.",
  },
  {
    id: "cardinality-explosion",
    term: "Metric Cardinality Explosion",
    category: "observability",
    definition:
      "Rapid memory/storage exhaustion in a time-series database caused by placing unbounded values (user_id, UUID, full URL) into metric label dimensions.",
    analogyOrExample: "Put user_id inside structured logs/traces—never inside Prometheus metric labels.",
  },
  {
    id: "oci-image",
    term: "OCI Container Image vs Container",
    category: "infrastructure",
    definition:
      "An OCI image is an immutable layered filesystem + metadata template stored in a registry; a container is a live isolated process running from that image with a thin writable layer, namespaces, and cgroups.",
    analogyOrExample: "Multiple running containers share the same read-only image layers on host disk via OverlayFS.",
  },
  {
    id: "kubernetes-control-plane",
    term: "Kubernetes Control Plane vs Worker Nodes",
    category: "infrastructure",
    definition:
      "The Control Plane (kube-apiserver, etcd, kube-scheduler, controller-manager) manages cluster desired state, while Worker Nodes (kubelet, kube-proxy, container runtime) execute Pod workloads.",
    analogyOrExample: "If the Control Plane goes down briefly, running Pods on Workers continue serving traffic until rescheduling is needed.",
  },
  {
    id: "blue-green-deployment",
    term: "Blue-Green Deployment",
    category: "infrastructure",
    definition:
      "Zero-downtime release strategy running a full parallel Green environment alongside active Blue, validating Green offline, and flipping router traffic atomically (requiring 2x peak compute).",
    analogyOrExample: "Enables sub-second rollback by flipping the load balancer back to Blue if schemas stay backward-compatible.",
  },
  {
    id: "canary-release",
    term: "Canary Release",
    category: "infrastructure",
    definition:
      "Progressive binary deployment routing a small percentage of live traffic (e.g., 5% -> 25% -> 100%) to a new version while monitoring error/latency SLIs for automated rollback.",
    analogyOrExample: "Contains faulty release blast radius to 5% of requests instead of 100%.",
  },
  {
    id: "feature-flag",
    term: "Feature Flag (Feature Toggle)",
    category: "infrastructure",
    definition:
      "Runtime configuration mechanism decoupling code deployment from feature exposure, enabling targeted user rollouts and instant kill-switches without redeploying binaries.",
    analogyOrExample: "Disable a buggy recommendation widget in 100 ms via config flag without rolling back the entire release.",
  },
  {
    id: "cdn-edge-cache",
    term: "CDN Edge PoP & Origin Shield",
    category: "large_scale",
    definition:
      "Globally distributed Point-of-Presence proxy caches serving content near end users, optionally backed by a regional Origin Shield tier that collapses duplicate edge misses.",
    analogyOrExample: "Serving a 2 MB bundle from Singapore Edge (18 ms) avoids hauling bytes across the ocean from US-East Origin (213 ms).",
  },
  {
    id: "object-storage",
    term: "Object Storage & Multipart Upload",
    category: "large_scale",
    definition:
      "Flat key-value blob store (`bucket/key`) storing immutable versioned objects over HTTP APIs—distinct from POSIX filesystems—with Multipart Upload enabling parallel part transfer and atomic assembly.",
    analogyOrExample: "S3 treats `photos/2026/cat.jpg` as one flat key string, not nested inode directories.",
  },
  {
    id: "inverted-index",
    term: "Inverted Index",
    category: "large_scale",
    definition:
      "Search data structure mapping normalized terms (`consensus`, `raft`) to sorted posting lists of document IDs and term frequencies for fast sub-second full-text queries.",
    analogyOrExample: "Like a book's back-of-page index turning O(N) full scans into O(1) term lookups + posting intersections.",
  },
  {
    id: "url-frontier",
    term: "URL Frontier & Crawl Politeness",
    category: "large_scale",
    definition:
      "Scheduler queue inside a web crawler separating priority ordering (front queues) from per-host rate limiting (back queues) so a single target domain is never flooded.",
    analogyOrExample: "Enforces delays between consecutive fetches to the same domain while keeping thousands of other hosts busy.",
  },
  {
    id: "crawl-budget",
    term: "Crawl Budget & Crawler Traps",
    category: "large_scale",
    definition:
      "Finite fetch quota allocated by a crawler across hosts/paths alongside defenses against infinite generated URL spaces (calendars, session parameters) and robots.txt rules.",
    analogyOrExample: "Rejecting `?y=2099&m=99` calendar loops prevents wasting crawl budget on unbounded duplicate pages.",
  },
  {
    id: "partition-offset",
    term: "Stream Partition & Consumer Offset",
    category: "large_scale",
    definition:
      "An ordered, append-only partition log shard inside a streaming broker paired with the consumer group's monotonically tracked read offset—computing `consumerLag = logEndOffset - committedOffset`.",
    analogyOrExample: "Partition key `order-42` guarantees strict per-order ordering inside Partition 1 while 3 consumers parallelize across Partitions 0, 1, and 2.",
  },
  {
    id: "multi-region-failover",
    term: "Multi-Region Replication & Failover",
    category: "large_scale",
    definition:
      "Geo-distributed deployment routing users to nearby regional stacks with either single-primary async replication (Active-Passive) or multi-primary writable regions (Active-Active).",
    analogyOrExample: "EU users read locally in 15 ms, while regional failover promotes EU-West if US-East suffers an outage.",
  },
  {
    id: "rpo-rto",
    term: "RPO (Recovery Point Objective) & RTO (Recovery Time Objective)",
    category: "large_scale",
    definition:
      "Disaster recovery targets: RPO measures maximum acceptable data loss in time (e.g., 5 minutes since last replica flush), whereas RTO measures maximum acceptable downtime to restore service.",
    analogyOrExample: "Hourly snapshots give RPO=60 min; synchronous multi-region writes push RPO -> 0 at much higher cross-region latency and cost.",
  },
  {
    id: "noisy-neighbor",
    term: "Noisy Neighbor & Tenant Isolation",
    category: "large_scale",
    definition:
      "Shared-infrastructure degradation where one high-volume tenant exhausts shared DB connections, queues, or CPU, starving co-located tenants unless mitigated by bulkheads, quotas, or Silo separation.",
    analogyOrExample: "Tenant A running a 10x traffic spike stalls Tenant B's p99 latency until per-tenant worker pools and rate quotas isolate them.",
  },
  {
    id: "row-level-security",
    term: "Row-Level Security (RLS) & BOLA Prevention",
    category: "security",
    definition:
      "Database and authorization-layer policy filtering every multi-tenant query with `WHERE tenant_id = authenticated_tenant` so buggy app endpoints cannot leak cross-tenant rows.",
    analogyOrExample: "Even if `/api/invoices/99` omits an app check, PostgreSQL RLS rejects cross-tenant reads at the DB boundary.",
  },
];

export const GLOSSARY: ReadonlyArray<GlossaryTerm> = RAW_GLOSSARY_TERMS.map((term) =>
  GlossaryTermSchema.parse(term),
);

export const GLOSSARY_VI: ReadonlyArray<GlossaryTerm> = GLOSSARY.map((term) =>
  GlossaryTermSchema.parse(
    applyGlossaryViOverlay(term, GLOSSARY_VI_OVERLAYS[term.id]),
  ),
);

export const GLOSSARY_MAP: ReadonlyMap<string, GlossaryTerm> = new Map(
  GLOSSARY.map((term) => [term.id, term]),
);

export const GLOSSARY_MAP_VI: ReadonlyMap<string, GlossaryTerm> = new Map(
  GLOSSARY_VI.map((term) => [term.id, term]),
);

export function getGlossaryTermsByIds(
  ids: ReadonlyArray<string>,
  locale: Locale = "en",
): readonly GlossaryTerm[] {
  const map = locale === "vi" ? GLOSSARY_MAP_VI : GLOSSARY_MAP;
  return ids
    .map((id) => map.get(id))
    .filter((t): t is GlossaryTerm => t !== undefined);
}
