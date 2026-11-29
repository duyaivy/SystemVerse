export interface FundamentalLessonNavEntry {
  readonly id: string;
  readonly number: number;
  readonly slug: string;
  readonly trackSlug: string;
  readonly title: string;
  readonly estimatedMinutes: number;
}

/**
 * Lightweight client navigation index for Breadcrumbs and CommandPalette so shared
 * layout components never pull 10k+ lines of lesson schemas and quiz banks into
 * unrelated route bundles. Verified 1:1 against PUBLISHED_FUNDAMENTAL_LESSONS in tests.
 */
export const FUNDAMENTAL_LESSON_NAV_INDEX: ReadonlyArray<FundamentalLessonNavEntry> = [
  { id: "t1-01-client-server-architecture", number: 1, slug: "client-server-architecture", trackSlug: "internet-and-networking", title: "Client–Server Architecture", estimatedMinutes: 15 },
  { id: "t1-02-dns-resolution", number: 2, slug: "dns-resolution", trackSlug: "internet-and-networking", title: "DNS Resolution", estimatedMinutes: 15 },
  { id: "t1-03-tcp-vs-udp", number: 3, slug: "tcp-vs-udp", trackSlug: "internet-and-networking", title: "TCP vs UDP", estimatedMinutes: 15 },
  { id: "t1-04-tcp-three-way-handshake", number: 4, slug: "tcp-three-way-handshake", trackSlug: "internet-and-networking", title: "TCP Three-way Handshake", estimatedMinutes: 15 },
  { id: "t1-05-http-request-lifecycle", number: 5, slug: "http-request-lifecycle", trackSlug: "internet-and-networking", title: "HTTP Request Lifecycle", estimatedMinutes: 15 },
  { id: "t1-06-https-and-tls", number: 6, slug: "https-and-tls", trackSlug: "internet-and-networking", title: "HTTPS and TLS", estimatedMinutes: 18 },
  { id: "t1-07-rest-apis", number: 7, slug: "rest-apis", trackSlug: "internet-and-networking", title: "REST APIs", estimatedMinutes: 18 },
  { id: "t1-08-websocket-vs-sse-vs-polling", number: 8, slug: "websocket-sse-polling", trackSlug: "internet-and-networking", title: "WebSocket vs SSE vs Polling", estimatedMinutes: 18 },
  { id: "t2-09-vertical-scaling", number: 9, slug: "vertical-scaling", trackSlug: "scaling-and-load-balancing", title: "Vertical Scaling", estimatedMinutes: 15 },
  { id: "t2-10-horizontal-scaling", number: 10, slug: "horizontal-scaling", trackSlug: "scaling-and-load-balancing", title: "Horizontal Scaling", estimatedMinutes: 16 },
  { id: "t2-11-load-balancer-fundamentals", number: 11, slug: "load-balancer-fundamentals", trackSlug: "scaling-and-load-balancing", title: "Load Balancer Fundamentals", estimatedMinutes: 16 },
  { id: "t2-12-round-robin", number: 12, slug: "round-robin", trackSlug: "scaling-and-load-balancing", title: "Round Robin", estimatedMinutes: 15 },
  { id: "t2-13-weighted-round-robin", number: 13, slug: "weighted-round-robin", trackSlug: "scaling-and-load-balancing", title: "Weighted Round Robin", estimatedMinutes: 16 },
  { id: "t2-14-least-connections", number: 14, slug: "least-connections", trackSlug: "scaling-and-load-balancing", title: "Least Connections", estimatedMinutes: 17 },
  { id: "t2-15-consistent-hashing", number: 15, slug: "consistent-hashing", trackSlug: "scaling-and-load-balancing", title: "Consistent Hashing", estimatedMinutes: 20 },
  { id: "t2-16-auto-scaling", number: 16, slug: "auto-scaling", trackSlug: "scaling-and-load-balancing", title: "Auto Scaling", estimatedMinutes: 18 },
  { id: "t3-17-caching-fundamentals", number: 17, slug: "caching-fundamentals", trackSlug: "caching", title: "Caching Fundamentals", estimatedMinutes: 15 },
  { id: "t3-18-cache-aside", number: 18, slug: "cache-aside", trackSlug: "caching", title: "Cache Aside", estimatedMinutes: 16 },
  { id: "t3-19-read-through", number: 19, slug: "read-through", trackSlug: "caching", title: "Read Through", estimatedMinutes: 15 },
  { id: "t3-20-write-through", number: 20, slug: "write-through", trackSlug: "caching", title: "Write Through", estimatedMinutes: 16 },
  { id: "t3-21-write-back", number: 21, slug: "write-back", trackSlug: "caching", title: "Write Back", estimatedMinutes: 17 },
  { id: "t3-22-ttl-and-cache-invalidation", number: 22, slug: "ttl-and-cache-invalidation", trackSlug: "caching", title: "TTL and Cache Invalidation", estimatedMinutes: 17 },
  { id: "t3-23-lru-vs-lfu-eviction", number: 23, slug: "lru-vs-lfu-eviction", trackSlug: "caching", title: "LRU vs LFU Eviction", estimatedMinutes: 17 },
  { id: "t3-24-cache-stampede-and-penetration", number: 24, slug: "cache-stampede-and-penetration", trackSlug: "caching", title: "Cache Stampede and Penetration", estimatedMinutes: 20 },
  { id: "t4-25-relational-vs-nosql-databases", number: 25, slug: "relational-vs-nosql-databases", trackSlug: "database-fundamentals", title: "Relational vs NoSQL Databases", estimatedMinutes: 16 },
  { id: "t4-26-database-indexing", number: 26, slug: "database-indexing", trackSlug: "database-fundamentals", title: "Database Indexing", estimatedMinutes: 16 },
  { id: "t4-27-btree-vs-hash-index", number: 27, slug: "btree-vs-hash-index", trackSlug: "database-fundamentals", title: "B-Tree vs Hash Index", estimatedMinutes: 15 },
  { id: "t4-28-acid-transactions", number: 28, slug: "acid-transactions", trackSlug: "database-fundamentals", title: "ACID Transactions", estimatedMinutes: 18 },
  { id: "t4-29-transaction-isolation-levels", number: 29, slug: "transaction-isolation-levels", trackSlug: "database-fundamentals", title: "Transaction Isolation Levels", estimatedMinutes: 18 },
  { id: "t4-30-database-connection-pooling", number: 30, slug: "database-connection-pooling", trackSlug: "database-fundamentals", title: "Database Connection Pooling", estimatedMinutes: 17 },
  { id: "t4-31-optimistic-vs-pessimistic-locking", number: 31, slug: "optimistic-vs-pessimistic-locking", trackSlug: "database-fundamentals", title: "Optimistic vs Pessimistic Locking", estimatedMinutes: 18 },
  { id: "t4-32-read-replicas", number: 32, slug: "read-replicas", trackSlug: "database-fundamentals", title: "Read Replicas", estimatedMinutes: 18 },
];
