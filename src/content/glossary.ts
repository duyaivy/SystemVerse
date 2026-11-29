import { GlossaryTermSchema, type GlossaryTerm } from "@/content/schemas/lesson";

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
];

export const GLOSSARY: ReadonlyArray<GlossaryTerm> = RAW_GLOSSARY_TERMS.map((term) =>
  GlossaryTermSchema.parse(term),
);

export const GLOSSARY_MAP: ReadonlyMap<string, GlossaryTerm> = new Map(
  GLOSSARY.map((term) => [term.id, term]),
);

export function getGlossaryTermsByIds(ids: ReadonlyArray<string>): readonly GlossaryTerm[] {
  return ids
    .map((id) => GLOSSARY_MAP.get(id))
    .filter((t): t is GlossaryTerm => t !== undefined);
}
