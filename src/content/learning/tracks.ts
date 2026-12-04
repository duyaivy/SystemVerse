import {
  CurriculumTrackSchema,
  LEARNING_SCHEMA_VERSION,
  type CurriculumTrack,
} from "@/content/schemas/lesson";
import { TRACKS_META_VI } from "@/content/learning/vi/tracksMeta";
import { applyTrackViOverlay } from "@/content/learning/vi/types";
import type { Locale } from "@/lib/i18n";

const RAW_FUNDAMENTAL_TRACKS: readonly CurriculumTrack[] = [
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-01",
    code: "01",
    slug: "internet-and-networking",
    order: 1,
    title: "Internet and Networking",
    description:
      "Master how requests travel across the internet: client-server topology, DNS resolution, TCP vs UDP, three-way handshakes, HTTP/TLS lifecycles, REST semantics, and real-time transports.",
    difficulty: "beginner",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-02",
    code: "02",
    slug: "scaling-and-load-balancing",
    order: 2,
    title: "Scaling and Load Balancing",
    description:
      "Compare vertical vs horizontal scaling, active health checks, Round Robin, Weighted Round Robin, Least Connections, Consistent Hashing rings, and reactive autoscaling with cold-start lag.",
    difficulty: "beginner",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-03",
    code: "03",
    slug: "caching",
    order: 3,
    title: "Caching",
    description:
      "Eliminate origin bottlenecks while managing staleness: Cache-Aside, Read-Through, Write-Through, Write-Back, TTL invalidation, LRU vs LFU eviction, singleflight stampede defense, and penetration filters.",
    difficulty: "intermediate",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-04",
    code: "04",
    slug: "database-fundamentals",
    order: 4,
    title: "Database Fundamentals",
    description:
      "Reason rigorously about data systems: Relational vs NoSQL trade-offs, B-Tree vs Hash indexes, ACID WAL recovery, SQL isolation levels, connection pooling, optimistic vs pessimistic locking, and replica lag.",
    difficulty: "intermediate",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-05",
    code: "05",
    slug: "messaging-and-event-streaming",
    order: 5,
    title: "Messaging and Event Streaming",
    description:
      "Decouple producers and consumers using bounded message queues, Pub/Sub fan-out, exchange routing, partitioned logs, consumer group offsets, delivery semantics, and dead letter queues.",
    difficulty: "intermediate",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-06",
    code: "06",
    slug: "distributed-data",
    order: 6,
    title: "Distributed Data",
    description:
      "Master distributed storage fundamentals: primary-replica synchronization, horizontal sharding, partitioning strategies, CAP during network partitions, PACELC latency-consistency trade-offs, quorums, and two-phase commit.",
    difficulty: "intermediate",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-07",
    code: "07",
    slug: "microservices",
    order: 7,
    title: "Microservices",
    description:
      "Design distributed service boundaries cleanly: monolith vs microservices trade-offs, API gateways, service discovery, sync vs async messaging, gRPC vs REST, Sagas with compensations, transactional outbox, and CQRS/Event Sourcing.",
    difficulty: "intermediate",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-08",
    code: "08",
    slug: "reliability-and-resilience",
    order: 8,
    title: "Reliability and Resilience",
    description:
      "Prevent cascading failure under overload: fixed/sliding rate limiting, token bucket, leaky bucket, circuit breakers, exponential backoff with jitter, bulkheads, idempotency keys, and adaptive load shedding.",
    difficulty: "intermediate",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-09",
    code: "09",
    slug: "distributed-algorithms-and-storage",
    order: 9,
    title: "Distributed Algorithms and Storage",
    description:
      "Reason rigorously about cluster coordination and storage internals: leader election, Raft consensus, heartbeat failure detectors, vector clocks, fencing tokens, Bloom filters, LSM-tree compaction, and WAL recovery.",
    difficulty: "advanced",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-10",
    code: "10",
    slug: "security-and-authentication",
    order: 10,
    title: "Security and Authentication",
    description:
      "Design defense-in-depth identity and access architectures: stateful sessions, JWT verification, refresh token rotation, OAuth 2.0 vs OpenID Connect, RBAC vs ABAC, browser defenses (CORS/CSRF/XSS), API security, and Zero Trust mTLS.",
    difficulty: "advanced",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-11",
    code: "11",
    slug: "observability-and-infrastructure",
    order: 11,
    title: "Observability and Infrastructure",
    description:
      "Instrument and operate production platforms reliably: logs vs metrics vs traces, W3C distributed tracing waterfalls, SLI/SLO/SLA error budgets, observed tail latency percentiles, Docker internals, Kubernetes control planes, and progressive delivery.",
    difficulty: "advanced",
    targetLessons: 8,
  },
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "track-12",
    code: "12",
    slug: "large-scale-architecture",
    order: 12,
    title: "Large-scale Architecture",
    description:
      "Design planetary-scale data delivery, indexing, and resilient multi-tenant platforms: global CDN PoPs & Origin Shield, non-POSIX object storage, inverted-index search, polite web crawlers, partitioned streaming, multi-region replication, RPO/RTO disaster recovery, and noisy-neighbor tenant isolation.",
    difficulty: "advanced",
    targetLessons: 8,
  },
];

export const FUNDAMENTAL_TRACKS: ReadonlyArray<CurriculumTrack> =
  RAW_FUNDAMENTAL_TRACKS.map((track) => CurriculumTrackSchema.parse(track));

export const FUNDAMENTAL_TRACKS_VI: ReadonlyArray<CurriculumTrack> =
  FUNDAMENTAL_TRACKS.map((track) =>
    CurriculumTrackSchema.parse(
      applyTrackViOverlay(track, TRACKS_META_VI[track.id]),
    ),
  );

export function getFundamentalTracks(
  locale: Locale = "en",
): ReadonlyArray<CurriculumTrack> {
  return locale === "vi" ? FUNDAMENTAL_TRACKS_VI : FUNDAMENTAL_TRACKS;
}
