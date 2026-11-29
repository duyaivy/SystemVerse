import {
  CurriculumTrackSchema,
  LEARNING_SCHEMA_VERSION,
  type CurriculumTrack,
} from "@/content/schemas/lesson";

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
];

export const FUNDAMENTAL_TRACKS: ReadonlyArray<CurriculumTrack> =
  RAW_FUNDAMENTAL_TRACKS.map((track) => CurriculumTrackSchema.parse(track));
