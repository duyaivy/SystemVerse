import {
  CASE_STUDY_SCHEMA_VERSION,
  type CaseStudyDefinition,
} from "@/content/schemas/caseStudy";

export const CASE_STUDIES_BATCH_01: ReadonlyArray<CaseStudyDefinition> = [
  // =========================================================================
  // CASE STUDY 1: URL SHORTENER
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-01-url-shortener",
    number: 1,
    slug: "url-shortener",
    category: "web-scale",
    difficulty: "beginner",
    estimatedMinutes: 35,
    title: {
      vi: "Hệ thống Rút gọn URL (URL Shortener)",
      en: "URL Shortener",
    },
    subtitle: {
      vi: "Sinh mã Base62, đọc nặng 100:1, cache hot-key và read replica.",
      en: "Base62 ID generation, 100:1 read-heavy redirects, hot-key caching, and read replicas.",
    },
    summary: {
      vi: "Thiết kế dịch vụ rút gọn liên kết quy mô lớn phục vụ hàng chục nghìn lượt chuyển hướng (redirect) mỗi giây với độ trễ p99 thấp, bảo vệ cơ sở dữ liệu ghi trước hiệu ứng hot-key và cache stampede.",
      en: "Design a web-scale link shortener handling tens of thousands of HTTP redirects per second at low p99 latency while shielding the primary database from hot-key spikes and cache stampedes.",
    },
    tags: ["url-shortener", "caching", "read-replicas", "base62"],
    relatedLessonSlugs: [
      "caching-fundamentals",
      "cache-aside",
      "cache-stampede-and-penetration",
      "read-replicas",
      "database-indexing",
    ],
    defaultSeed: 4201,
    defaultDurationMs: 4000,
    comparisonTrafficProfile: {
      arrivalKind: "poisson",
      rps: 140,
      requestTimeoutMs: 4000,
    },

    // 1. Problem Statement
    problemStatement: {
      vi: "Một hệ thống rút gọn URL cho phép người dùng biến đường dẫn dài (nhiều KB) thành mã ngắn 7 ký tự (ví dụ https://sv.link/aB9x2Kq) và chuyển hướng tức thì khi có người bấm vào. Đặc thù cốt lõi của bài toán là sự mất cân đối cực lớn giữa đọc và ghi (khoảng 100:1): mỗi liên kết được tạo một lần nhưng có thể nhận hàng triệu lượt truy cập dồn dập trong vài phút nếu được chia sẻ trên mạng xã hội. Nếu mọi lượt redirect đều đánh thẳng vào Primary Database, connection pool và IOPS sẽ cạn kiệt nhanh chóng.",
      en: "A URL shortener maps long target URLs into compact 7-character aliases (e.g., https://sv.link/aB9x2Kq) and redirects visitors to the original destination with minimal latency. The defining workload trait is a steep 100:1 read-to-write asymmetry: a link is written once yet can trigger millions of concurrent redirects within minutes when shared virally. Routing every redirect directly to the primary database exhausts connection pools and disk IOPS under hot-key bursts.",
    },

    // 2. Functional Requirements
    functionalRequirements: [
      {
        vi: "Tạo mã rút gọn duy nhất dài 7 ký tự từ URL gốc hợp lệ, hỗ trợ tùy chọn mã tự đặt (custom alias) và thời gian hết hạn (TTL).",
        en: "Generate a unique 7-character short code for a valid long URL, with optional custom aliases and expiration timestamps (TTL).",
      },
      {
        vi: "Chuyển hướng HTTP 301/302 từ mã ngắn sang URL đích chính xác trong vài mili-giây.",
        en: "Resolve short codes and issue HTTP 301/302 redirects to the canonical destination URL within milliseconds.",
      },
      {
        vi: "Kiểm tra tính hợp lệ của URL đầu vào và chặn liên kết độc hại hoặc vòng lặp tự trỏ về chính tên miền rút gọn.",
        en: "Validate submitted URLs and reject malformed inputs, known malicious domains, or self-referential redirect loops.",
      },
      {
        vi: "Ghi nhận thống kê lượt nhấp cơ bản (click counter) theo hướng bất đồng bộ để không làm chậm luồng chuyển hướng.",
        en: "Track aggregate click metrics asynchronously so analytics ingestion never blocks the redirect critical path.",
      },
    ],

    // 3. Non-Functional Requirements
    nonFunctionalRequirements: [
      {
        vi: "Tính sẵn sàng cao (>= 99.95% cho luồng redirect); ưu tiên Availability hơn Strong Consistency ngay tức thì khi đọc (AP theo CAP).",
        en: "High availability (>= 99.95% on redirect reads); favor availability over immediate read-after-write consistency on edge caches.",
      },
      {
        vi: "Độ trễ chuyển hướng p99 dưới 25 ms ở tầng xử lý nội bộ và tỷ lệ cache hit đạt >= 85% cho liên kết nóng.",
        en: "Keep internal redirect resolution p99 latency under 25 ms with >= 85% cache hit ratio on hot links.",
      },
      {
        vi: "Mã ngắn không được trùng lặp trên toàn cụm phân tán mà không cần khóa đồng bộ đắt đỏ trên mỗi lần tạo mới.",
        en: "Zero short-code collisions across distributed writers without expensive global synchronous locks on every insert.",
      },
      {
        vi: "Bảo vệ tầng dữ liệu trước truy vấn mã không tồn tại (cache penetration) và sự cố hết hạn hàng loạt (cache stampede).",
        en: "Protect origin databases against nonexistent-key scans (cache penetration) and synchronized expiry storms (cache stampede).",
      },
    ],

    // 4. Traffic Assumptions
    trafficAssumptions: [
      {
        id: "ta-read-write-ratio",
        metric: { vi: "Tỷ lệ Đọc : Ghi", en: "Read : Write Ratio" },
        value: "100 : 1",
        rationale: {
          vi: "Mỗi liên kết mới trung bình nhận 100 lượt chuyển hướng trong vòng đời sử dụng.",
          en: "Each newly shortened link averages 100 redirect lookups over its active lifetime.",
        },
      },
      {
        id: "ta-new-urls-month",
        metric: { vi: "Số URL tạo mới mỗi tháng", en: "New URLs Created / Month" },
        value: "100M writes/month",
        rationale: {
          vi: "Giả định quy mô hệ thống web cỡ lớn với ~38-40 yêu cầu ghi/giây trung bình.",
          en: "Educational web-scale baseline yielding roughly 38-40 write requests per second on average.",
        },
      },
      {
        id: "ta-redirect-qps",
        metric: { vi: "Lưu lượng Redirect trung bình / đỉnh", en: "Average / Peak Redirect QPS" },
        value: "3,860 avg / ~15,000 peak QPS",
        rationale: {
          vi: "Phân phối Zipfian: 20% liên kết nóng chiếm khoảng 80% tổng lưu lượng chuyển hướng.",
          en: "Zipfian skew where the hottest 20% of links drive roughly 80% of all redirect traffic.",
        },
      },
      {
        id: "ta-record-size",
        metric: { vi: "Kích thước bản ghi trung bình", en: "Average Record Payload" },
        value: "~500 bytes/record",
        rationale: {
          vi: "Bao gồm short_code (7B), long_url (~200-350B), timestamps, owner_id và metadata.",
          en: "Includes 7-byte short_code, ~200-350B destination URL, timestamps, owner_id, and metadata.",
        },
      },
    ],

    // 5. Capacity Estimation
    capacityEstimation: [
      {
        id: "cap-write-qps",
        category: "qps",
        label: { vi: "Lưu lượng Ghi (Create URL)", en: "Write QPS (URL Creation)" },
        formula: "100,000,000 / (30 × 86,400 s)",
        result: "~38.6 writes/s (peak ~120 writes/s)",
        note: {
          vi: "Tải ghi khá nhẹ, hoàn toàn nằm trong khả năng của một cụm DB chính hoặc Key Generation Service.",
          en: "Write throughput is modest and comfortably handled by a single primary shard or KGS allocator.",
        },
      },
      {
        id: "cap-read-qps",
        category: "qps",
        label: { vi: "Lưu lượng Đọc (Redirect)", en: "Read QPS (Redirects)" },
        formula: "38.6 × 100 (avg); 4× burst factor",
        result: "~3,860 avg QPS / ~15,400 peak QPS",
        note: {
          vi: "Tải đọc quá lớn nếu đánh thẳng vào ổ đĩa SQL; bắt buộc dùng Redis Cache hoặc Edge CDN.",
          en: "Too read-heavy for uncached disk queries; requires Redis caching or Edge CDN absorption.",
        },
      },
      {
        id: "cap-storage-5y",
        category: "storage",
        label: { vi: "Dung lượng lưu trữ 5 năm", en: "5-Year Storage Footprint" },
        formula: "100M/mo × 12 × 5 × 500 bytes",
        result: "~3.0 TB raw (plus ~35% indexes = ~4.1 TB)",
        note: {
          vi: "6 tỷ bản ghi trong 5 năm chỉ tốn vài TB, dễ dàng nằm trên SSD hoặc cụm sharded KV nhỏ.",
          en: "6 billion records over 5 years occupy only a few terabytes, fitting cleanly on NVMe or a small shard set.",
        },
      },
      {
        id: "cap-cache-mem",
        category: "memory",
        label: { vi: "RAM Cache cho 20% Hot Keys/ngày", en: "Cache Memory for Daily 20% Hot Keys" },
        formula: "(3,860 × 86,400) × 0.2 × 500 B / ~10 avg hits",
        result: "~6.7 GB active working set",
        note: {
          vi: "Tập nóng trong ngày nằm gọn trong một cụm Redis nhỏ (16-32 GB RAM có replication).",
          en: "Daily hot working set fits easily inside a modest 16-32 GB replicated Redis cluster.",
        },
      },
      {
        id: "cap-keyspace",
        category: "compute",
        label: { vi: "Không gian mã Base62 (7 ký tự)", en: "7-Char Base62 Keyspace" },
        formula: "62^7 = [a-zA-Z0-9]^7",
        result: "~3.52 trillion unique keys",
        note: {
          vi: "Với tốc độ 100 triệu URL/tháng, 3.52 nghìn tỷ mã đủ dùng hơn 2,900 năm.",
          en: "At 100M URLs/month, 3.52 trillion codes last over 2,900 years without wrap-around.",
        },
      },
    ],

    // 6. API Design
    apiDesign: [
      {
        id: "api-create-url",
        method: "POST",
        path: "/api/v1/urls",
        summary: {
          vi: "Tạo liên kết rút gọn mới từ URL gốc.",
          en: "Create a new shortened link from a destination URL.",
        },
        requestSummary:
          '{ "longUrl": "https://example.com/very/long/path", "customAlias"?: "launch26", "ttlSeconds"?: 2592000 }',
        responseSummary:
          '201 Created { "shortCode": "aB9x2Kq", "shortUrl": "https://sv.link/aB9x2Kq", "expiresAt": "2027-01-04T00:00:00Z" }',
        idempotencyOrAuthNote: {
          vi: "Yêu cầu API Key hoặc Bearer Token; áp dụng Rate Limit theo user/IP và Idempotency-Key tùy chọn để tránh sinh 2 mã trùng khi client retry.",
          en: "Requires API key or Bearer token; rate-limited per tenant/IP with optional Idempotency-Key to avoid duplicate aliases on client retries.",
        },
      },
      {
        id: "api-redirect",
        method: "GET",
        path: "/{shortCode}",
        summary: {
          vi: "Phân giải mã ngắn và trả về HTTP Redirect tới URL đích.",
          en: "Resolve short code and return HTTP redirect to the destination URL.",
        },
        requestSummary: "Path param: shortCode (7 Base62 chars), Optional headers: If-None-Match",
        responseSummary:
          "302 Found (Location: https://example.com/..., Cache-Control: public, max-age=60) | 404 Not Found",
        idempotencyOrAuthNote: {
          vi: "Công khai và lũy đẳng. Chọn 302 (tạm thời) nếu cần đo analytics mỗi lần nhấp hoặc cập nhật URL; chọn 301 nếu muốn trình duyệt cache vĩnh viễn.",
          en: "Public and idempotent. Use 302 Found when tracking clicks or mutable targets; use 301 Moved Permanently only when offloading to browser caches.",
        },
      },
      {
        id: "api-stats",
        method: "GET",
        path: "/api/v1/urls/{shortCode}/stats",
        summary: {
          vi: "Truy vấn thống kê lượt truy cập tổng hợp cho chủ sở hữu liên kết.",
          en: "Fetch aggregated redirect click analytics for link owners.",
        },
        requestSummary: "Path param: shortCode, Query: ?window=7d",
        responseSummary:
          '200 OK { "shortCode": "aB9x2Kq", "totalClicks": 184220, "lastUpdatedAt": "..." }',
        idempotencyOrAuthNote: {
          vi: "Xác thực quyền sở hữu (RBAC/owner check); đọc từ bảng tổng hợp cập nhật bất đồng bộ (eventual consistency).",
          en: "Authenticated owner check; reads from asynchronously aggregated rollup counters (eventually consistent).",
        },
      },
    ],

    // 7. Data Model
    dataModel: [
      {
        id: "dm-short-urls",
        name: "short_urls",
        storageEngine: "PostgreSQL (or Sharded KV Store by short_code)",
        partitionOrIndexKey: "PRIMARY KEY (short_code) + HASH/B-Tree index on short_code",
        fields: [
          { name: "short_code", type: "VARCHAR(12)", constraint: "PRIMARY KEY, NOT NULL" },
          { name: "long_url", type: "TEXT", constraint: "NOT NULL" },
          { name: "owner_id", type: "BIGINT", constraint: "INDEXED, NULLABLE" },
          { name: "created_at", type: "TIMESTAMPTZ", constraint: "NOT NULL, DEFAULT NOW()" },
          { name: "expires_at", type: "TIMESTAMPTZ", constraint: "NULLABLE, INDEXED" },
        ],
        accessPattern: {
          vi: "99% truy vấn là điểm đơn (point lookup) theo `short_code` — lý tưởng cho Hash Index hoặc phân mảnh theo key.",
          en: "99% of queries are single-row point lookups by `short_code` — ideal for hash/B-tree primary lookups or key-based sharding.",
        },
      },
      {
        id: "dm-kgs-ranges",
        name: "kgs_allocated_ranges",
        storageEngine: "PostgreSQL / ZooKeeper / etcd coordination table",
        partitionOrIndexKey: "PRIMARY KEY (range_start)",
        fields: [
          { name: "range_start", type: "BIGINT", constraint: "PRIMARY KEY" },
          { name: "range_end", type: "BIGINT", constraint: "NOT NULL" },
          { name: "allocated_to_node", type: "VARCHAR(64)", constraint: "NOT NULL" },
          { name: "status", type: "VARCHAR(16)", constraint: "IN ('ACTIVE','EXHAUSTED')" },
        ],
        accessPattern: {
          vi: "Mỗi App Server xin cấp trước một dải 100,000 ID vào bộ nhớ nội bộ để sinh mã Base62 không đụng độ và không cần hỏi DB mỗi lần ghi.",
          en: "Each App Server leases blocks of 100,000 numeric IDs in memory to encode collision-free Base62 strings without per-write DB round-trips.",
        },
      },
    ],

    // 8. Baseline Architecture
    baselineArchitecture: {
      id: "var-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Cơ bản (Un-cached Monolith + Primary SQL)",
        en: "Baseline (LB -> App Server -> Primary SQL)",
      },
      summary: {
        vi: "Mọi yêu cầu chuyển hướng đi qua Load Balancer và App Server rồi truy vấn trực tiếp vào Primary SQL Database.",
        en: "Every redirect traverses the Load Balancer and App Server directly into a single Primary SQL Database.",
      },
      architecturalHighlights: [
        {
          vi: "Đơn giản tối đa: chỉ 1 cụm App Server và 1 Primary SQL Database, dễ triển khai ở giai đoạn MVP.",
          en: "Minimal footprint with one App tier and one Primary SQL instance, simple to operate at MVP launch.",
        },
        {
          vi: "Không có độ trễ đồng bộ cache (stale data = 0) vì mọi bản ghi đọc trực tiếp từ nguồn sự thật duy nhất.",
          en: "Zero cache staleness since every lookup queries the single source of truth directly.",
        },
      ],
      tradeOffSummary: {
        vi: "Tất cả tải đọc 100:1 đánh trực tiếp vào Primary SQL làm bão hòa connection pool và đẩy độ trễ p99 lên cao khi lưu lượng tăng.",
        en: "All 100:1 read traffic hits Primary SQL directly, saturating its connection pool and inflating p99 latency under load.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "base-client",
            kind: "client",
            label: "Redirect Clients",
            position: { x: 14, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 140,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "base-lb",
            kind: "load_balancer",
            label: "L7 Load Balancer",
            position: { x: 36, y: 50 },
            config: {
              strategy: "round_robin",
              healthCheckEnabled: true,
            },
          },
          {
            id: "base-app",
            kind: "app_server",
            label: "URL Shortener API",
            position: { x: 58, y: 50 },
            config: {
              maxConcurrency: 12,
              maxQueueDepth: 96,
              processingLatencyMs: 14,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
            },
          },
          {
            id: "base-sql",
            kind: "sql_database",
            label: "Primary SQL DB",
            position: { x: 82, y: 50 },
            config: {
              maxConcurrency: 6,
              connectionPoolSize: 6,
              maxQueueDepth: 80,
              processingLatencyMs: 18,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              writeRatio: 0.05,
              writeLatencyMs: 28,
            },
          },
        ],
        connections: [
          {
            id: "e-base-1",
            sourceId: "base-client",
            targetId: "base-lb",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "e-base-2",
            sourceId: "base-lb",
            targetId: "base-app",
            baseLatencyMs: 2,
            protocol: "http",
          },
          {
            id: "e-base-3",
            sourceId: "base-app",
            targetId: "base-sql",
            baseLatencyMs: 3,
            protocol: "sql",
          },
        ],
      },
    },

    // 9. Scaled Architecture
    scaledArchitecture: {
      id: "var-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng (CDN + 2× App + Redis Singleflight + Read Replica)",
        en: "Scaled (CDN + 2x App + Redis Singleflight + Read Replica)",
      },
      summary: {
        vi: "Kết hợp tầng CDN biên, 2 App Server sau Load Balancer, Redis Cache có Singleflight để gom cache miss và Read Replica dự phòng.",
        en: "Combines Edge CDN, redundant App Servers behind an LB, Singleflight-enabled Redis Cache, and a Read Replica.",
      },
      architecturalHighlights: [
        {
          vi: "Redis Cache với `singleflightEnabled: true` và `penetrationFilterEnabled: true` hấp thụ >85% truy vấn hot-key và chặn stampede.",
          en: "Redis Cache with `singleflightEnabled` and `penetrationFilterEnabled` absorbs >85% of hot-key reads and prevents stampedes.",
        },
        {
          vi: "2 App Server song song + Read Replica loại bỏ SPOF ở tầng tính toán và giảm tải đọc xuống Primary SQL.",
          en: "Dual App Servers plus a Read Replica eliminate compute SPOFs and shield the Primary SQL instance.",
        },
      ],
      tradeOffSummary: {
        vi: "Chi phí hạ tầng và độ phức tạp vận hành tăng lên do cần quản lý TTL cache, đồng bộ replica lag và cơ chế vô hiệu hóa cache khi sửa/xóa link.",
        en: "Higher modeled infrastructure cost and operational complexity around cache TTL invalidation and replica lag.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "sc-client",
            kind: "client",
            label: "Global Users",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 140,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "sc-cdn",
            kind: "cdn",
            label: "Edge CDN",
            position: { x: 24, y: 50 },
            config: {
              hitRate: 0.45,
              hitLatencyMs: 3,
              missLatencyMs: 8,
              capacity: 24,
              ttlMs: 3000,
              evictionPolicy: "lru",
              writePolicy: "read_through",
              singleflightEnabled: true,
              keySpaceSize: 48,
              missTargetNodeId: "sc-lb",
            },
          },
          {
            id: "sc-lb",
            kind: "load_balancer",
            label: "L7 Load Balancer",
            position: { x: 38, y: 50 },
            config: {
              strategy: "least_connections",
              healthCheckEnabled: true,
            },
          },
          {
            id: "sc-app-1",
            kind: "app_server",
            label: "App Server A",
            position: { x: 54, y: 34 },
            config: {
              maxConcurrency: 16,
              maxQueueDepth: 96,
              processingLatencyMs: 8,
              latencyDistribution: "normal",
              latencyJitterMs: 2,
              strategy: "weighted_round_robin",
            },
          },
          {
            id: "sc-app-2",
            kind: "app_server",
            label: "App Server B",
            position: { x: 54, y: 66 },
            config: {
              maxConcurrency: 16,
              maxQueueDepth: 96,
              processingLatencyMs: 8,
              latencyDistribution: "normal",
              latencyJitterMs: 2,
              strategy: "weighted_round_robin",
            },
          },
          {
            id: "sc-cache",
            kind: "cache",
            label: "Redis Cache",
            position: { x: 70, y: 34 },
            config: {
              hitRate: 0.9,
              hitLatencyMs: 2,
              missLatencyMs: 6,
              capacity: 64,
              ttlMs: 8000,
              evictionPolicy: "lru",
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              penetrationFilterEnabled: true,
              keySpaceSize: 48,
              missTargetNodeId: "sc-replica",
            },
          },
          {
            id: "sc-replica",
            kind: "database_replica",
            label: "SQL Read Replica",
            position: { x: 86, y: 34 },
            config: {
              maxConcurrency: 16,
              connectionPoolSize: 16,
              maxQueueDepth: 100,
              processingLatencyMs: 10,
              latencyDistribution: "normal",
              latencyJitterMs: 2,
              replicaLagMs: 120,
              isTerminal: true,
            },
          },
          {
            id: "sc-primary",
            kind: "sql_database",
            label: "Primary SQL DB",
            position: { x: 86, y: 68 },
            config: {
              maxConcurrency: 12,
              connectionPoolSize: 12,
              maxQueueDepth: 80,
              processingLatencyMs: 14,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
              writeRatio: 0.4,
              writeLatencyMs: 22,
            },
          },
        ],
        connections: [
          { id: "e-sc-1", sourceId: "sc-client", targetId: "sc-cdn", baseLatencyMs: 3, protocol: "http" },
          { id: "e-sc-2", sourceId: "sc-cdn", targetId: "sc-lb", baseLatencyMs: 4, protocol: "http" },
          { id: "e-sc-3", sourceId: "sc-lb", targetId: "sc-app-1", baseLatencyMs: 2, protocol: "http" },
          { id: "e-sc-4", sourceId: "sc-lb", targetId: "sc-app-2", baseLatencyMs: 2, protocol: "http" },
          { id: "e-sc-5", sourceId: "sc-app-1", targetId: "sc-cache", baseLatencyMs: 1, weight: 9, protocol: "cache" },
          { id: "e-sc-6", sourceId: "sc-app-2", targetId: "sc-cache", baseLatencyMs: 1, weight: 9, protocol: "cache" },
          { id: "e-sc-7", sourceId: "sc-app-1", targetId: "sc-primary", baseLatencyMs: 3, weight: 1, protocol: "sql" },
          { id: "e-sc-8", sourceId: "sc-app-2", targetId: "sc-primary", baseLatencyMs: 3, weight: 1, protocol: "sql" },
          { id: "e-sc-9", sourceId: "sc-cache", targetId: "sc-replica", baseLatencyMs: 2, protocol: "sql" },
        ],
      },
    },

    // 10. Alternative Architectures
    alternativeArchitectures: [
      {
        id: "var-alt-nosql-edge",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Edge CDN + NoSQL KV Store",
          en: "Alternative: Edge CDN + Distributed NoSQL KV Store",
        },
        summary: {
          vi: "Thay thế SQL + Read Replica bằng NoSQL Key-Value phân tán thông lượng cao (kiểu DynamoDB/Cassandra) kết hợp Edge CDN.",
          en: "Replaces SQL + Read Replica with a horizontally partitioned NoSQL KV store paired with Edge CDN.",
        },
        architecturalHighlights: [
          {
            vi: "Truy cập thuần key-value `short_code -> long_url` không cần JOIN nên NoSQL scale ngang tự nhiên theo partition key.",
            en: "Pure `short_code -> long_url` lookups require zero relational JOINs, enabling linear NoSQL horizontal partitioning.",
          },
          {
            vi: "Đơn giản hóa topology: giảm số tầng cache/replica cần đồng bộ, phù hợp khi tốc độ ghi hoặc đa vùng tăng mạnh.",
            en: "Fewer cache/replica synchronization hops while scaling write throughput across distributed partitions.",
          },
        ],
        tradeOffSummary: {
          vi: "Mất ràng buộc toàn vẹn quan hệ (như truy vấn thống kê phức tạp theo owner/time bằng SQL) và có thể phát sinh đọc cũ tạm thời (eventual consistency) giữa các node NoSQL.",
          en: "Sacrifices ad-hoc relational queries (e.g., complex owner/date filtering) and introduces eventual consistency windows across partitions.",
        },
        document: {
          schemaVersion: 2,
          nodes: [
            {
              id: "alt1-client",
              kind: "client",
              label: "Global Users",
              position: { x: 12, y: 50 },
              config: { arrivalKind: "poisson", rps: 140, requestTimeoutMs: 4000 },
            },
            {
              id: "alt1-cdn",
              kind: "cdn",
              label: "Edge CDN Redirect",
              position: { x: 34, y: 50 },
              config: {
                hitRate: 0.75,
                hitLatencyMs: 3,
                missLatencyMs: 10,
                capacity: 48,
                ttlMs: 6000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                keySpaceSize: 48,
                missTargetNodeId: "alt1-gw",
              },
            },
            {
              id: "alt1-gw",
              kind: "api_gateway",
              label: "API Gateway",
              position: { x: 56, y: 50 },
              config: {
                maxConcurrency: 48,
                maxQueueDepth: 150,
                processingLatencyMs: 4,
                strategy: "round_robin",
              },
            },
            {
              id: "alt1-nosql",
              kind: "nosql_database",
              label: "NoSQL KV Store",
              position: { x: 82, y: 50 },
              config: {
                maxConcurrency: 32,
                connectionPoolSize: 32,
                maxQueueDepth: 200,
                processingLatencyMs: 8,
                latencyDistribution: "normal",
                latencyJitterMs: 2,
                writeRatio: 0.05,
                writeLatencyMs: 12,
              },
            },
          ],
          connections: [
            { id: "e-alt1-1", sourceId: "alt1-client", targetId: "alt1-cdn", baseLatencyMs: 3, protocol: "http" },
            { id: "e-alt1-2", sourceId: "alt1-cdn", targetId: "alt1-gw", baseLatencyMs: 4, protocol: "http" },
            { id: "e-alt1-3", sourceId: "alt1-gw", targetId: "alt1-nosql", baseLatencyMs: 3, protocol: "tcp" },
          ],
        },
      },
    ],

    // 11. Bottleneck Analysis
    bottleneckAnalysis: [
      {
        id: "bn-primary-pool",
        component: { vi: "Primary SQL Connection Pool", en: "Primary SQL Connection Pool" },
        symptom: {
          vi: "Độ trễ p99 tăng vọt lên hàng trăm ms, tỷ lệ sử dụng DB tiến sát 100% và hàng đợi tích tụ.",
          en: "p99 redirect latency climbs sharply while DB utilization hits 100% and request queues back up.",
        },
        rootCause: {
          vi: "100% lượt đọc redirect đánh trực tiếp vào pool kết nối hữu hạn của Primary DB.",
          en: "Every redirect lookup hits the bounded Primary DB connection pool instead of an in-memory tier.",
        },
        mitigation: {
          vi: "Đặt Redis Cache (Cache-Aside) phía trước DB hoặc điều hướng lưu lượng đọc qua Read Replica / Edge CDN.",
          en: "Introduce a Cache-Aside Redis tier in front of SQL or offload reads to Read Replicas and Edge CDN.",
        },
      },
      {
        id: "bn-stampede",
        component: { vi: "Hot-Key Cache Stampede", en: "Hot-Key Cache Stampede" },
        symptom: {
          vi: "Khi TTL của một liên kết viral vừa hết hạn, hàng trăm request đồng thời bị cache miss và dội thẳng xuống DB cùng lúc.",
          en: "When a viral short link expires in cache, hundreds of concurrent misses flood the origin database simultaneously.",
        },
        rootCause: {
          vi: "Thiếu cơ chế gộp yêu cầu trùng lặp (Request Coalescing / Singleflight) và jitter cho TTL.",
          en: "Absence of singleflight request coalescing and randomized TTL jitter on popular keys.",
        },
        mitigation: {
          vi: "Bật `singleflightEnabled` để chỉ 1 request đầu tiên gọi DB nạp lại cache, các request còn lại chờ kết quả dùng chung.",
          en: "Enable `singleflightEnabled` so only one leader request queries the origin while concurrent waiters share the populated value.",
        },
      },
      {
        id: "bn-penetration",
        component: { vi: "Cache Penetration (Mã không tồn tại)", en: "Cache Penetration (Nonexistent Codes)" },
        symptom: {
          vi: "Lưu lượng quét mã rác (random 7-char probes) luôn miss cache và xuyên thẳng qua xuống DB.",
          en: "Automated probes for nonexistent short codes bypass cache on every request and hammer the database.",
        },
        rootCause: {
          vi: "Cache chỉ lưu giá trị tồn tại mà không lọc sớm hoặc cache âm (negative caching).",
          en: "Cache stores only positive hits without a Bloom filter or negative TTL caching.",
        },
        mitigation: {
          vi: "Bật `penetrationFilterEnabled` (mô hình hóa Bloom Filter / Negative Cache) để chặn key không tồn tại ngay tại tầng biên/cache.",
          en: "Enable `penetrationFilterEnabled` (modeled Bloom filter / negative caching) to reject nonexistent keys before hitting SQL.",
        },
      },
    ],

    // 12. Failure Scenarios
    failureScenarios: [
      {
        id: "fs-cache-crash",
        title: {
          vi: "Sự cố sập cụm Redis Cache giữa giờ cao điểm",
          en: "Redis Cache Node Crash Under Peak Redirect Traffic",
        },
        description: {
          vi: "Node Cache ngừng phản hồi ở mốc 1.5s, buộc hoặc là rơi vào trạng thái từ chối kết nối hoặc phải fallback về DB.",
          en: "The Cache node crashes at 1.5s, abruptly stopping cache-hit absorption during active redirect traffic.",
        },
        expectedImpact: {
          vi: "Trong cấu hình chỉ có 1 Redis không dự phòng, request đi qua nhánh cache bị lỗi/từ chối đột ngột hoặc dội tải toàn phần sang Primary DB.",
          en: "Without cache redundancy or graceful origin fallback, availability drops sharply and origin load spikes.",
        },
        mitigationStrategy: {
          vi: "Triển khai Redis Sentinel/Cluster nhiều replica kết hợp CDN ở tầng ngoài và Read Replica sẵn sàng gánh tải fallback.",
          en: "Use multi-replica Redis failover paired with Edge CDN absorption and Read Replicas to survive cache outages.",
        },
        faults: [
          {
            id: "fault-cache-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "cache" },
            startAtMs: 1500,
          },
        ],
      },
      {
        id: "fs-db-latency",
        title: {
          vi: "Suy giảm hiệu năng I/O trên Primary SQL (Latency Spike 4x)",
          en: "Primary SQL I/O Latency Spike (4x Slowdown)",
        },
        description: {
          vi: "Đĩa cứng hoặc checkpoint trên Primary DB làm độ trễ truy vấn tăng gấp 4 lần kể từ giây thứ 1.2.",
          en: "Storage contention or WAL checkpoints spike Primary SQL latency by 4x starting at 1.2s.",
        },
        expectedImpact: {
          vi: "Kiến trúc Baseline tắc nghẽn toàn bộ vì mọi request đều chờ SQL; kiến trúc có Cache/CDN chỉ bị ảnh hưởng ở tỷ lệ nhỏ cache miss.",
          en: "The un-cached baseline stalls completely, whereas cached architectures only expose a tiny cache-miss slice to the spike.",
        },
        mitigationStrategy: {
          vi: "Giữ tỷ lệ hit cache cao (>= 85%), tách luồng ghi bất đồng bộ cho analytics và định tuyến đọc qua Read Replica.",
          en: "Maintain >= 85% cache hit rate, decouple write analytics asynchronously, and isolate reads onto Read Replicas.",
        },
        faults: [
          {
            id: "fault-sql-slow",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "sql_database" },
            startAtMs: 1200,
            magnitude: 4,
          },
        ],
      },
    ],

    // 13. Security Considerations
    securityConsiderations: [
      {
        id: "sec-open-redirect",
        threat: {
          vi: "Lạm dụng chuyển hướng tới trang lừa đảo / mã độc (Phishing & Malware Distribution)",
          en: "Abuse of Short Links for Phishing & Malware Distribution",
        },
        impact: {
          vi: "Tên miền rút gọn bị đánh dấu spam/blacklist, ảnh hưởng tới toàn bộ người dùng hợp lệ.",
          en: "Reputation damage and domain blocklisting that breaks legitimate links across all tenants.",
        },
        defense: {
          vi: "Quét URL đầu vào qua danh sách chặn (Safe Browsing feeds), giới hạn rate limit tạo link mới và chặn tự tham chiếu tên miền.",
          en: "Screen submitted URLs against threat feeds, rate-limit link creation per IP/account, and block self-referential loops.",
        },
      },
      {
        id: "sec-enumeration",
        threat: {
          vi: "Quét dò mã ngắn (Sequential ID Enumeration / Scraping)",
          en: "Sequential ID Enumeration & Link Scraping",
        },
        impact: {
          vi: "Kẻ tấn công đoán trước được mã ngắn tiếp theo hoặc quét toàn bộ kho URL riêng tư.",
          en: "Attackers predict upcoming short codes or scrape unlisted private links.",
        },
        defense: {
          vi: "Trộn bit (bit-shuffling / Feistel cipher) hoặc thêm salt ngẫu nhiên trước khi mã hóa Base62 để mã không có tính tuần tự.",
          en: "Obfuscate sequential KGS counters via bit permutation / Feistel bijections before Base62 encoding.",
        },
      },
      {
        id: "sec-dos-penetration",
        threat: {
          vi: "Tấn công cạn kiệt DB bằng mã giả (Cache Penetration DoS)",
          en: "Cache Penetration Resource Exhaustion",
        },
        impact: {
          vi: "Hàng loạt truy vấn 404 bỏ qua cache làm nghẽn connection pool của SQL.",
          en: "High-rate 404 probes bypass cache and saturate SQL connection pools.",
        },
        defense: {
          vi: "Áp dụng Bloom Filter trong bộ nhớ, negative caching ngắn hạn (TTL 30-60s) và rate limiting tại Edge/Gateway.",
          en: "Deploy an in-memory Bloom filter, short-TTL negative caching, and edge rate limiting on suspicious 404 bursts.",
        },
      },
    ],

    // 14. Cost & Complexity
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Dung lượng RAM Redis/CDN: tăng theo kích thước tập hot-key và thời gian lưu giữ TTL.",
          en: "Redis & CDN memory footprint: scales with active hot-key working set and configured TTL window.",
        },
        {
          vi: "Băng thông egress CDN và số lượng Read Replica SQL cần duy trì ở nhiều vùng.",
          en: "CDN edge bandwidth and number of SQL Read Replicas provisioned for failover and read scaling.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Quản lý KGS (Key Generation Service) phân phát dải ID an toàn tránh trùng mã khi server khởi động lại.",
          en: "Operating KGS range leases cleanly across server restarts without exhausting or colliding short codes.",
        },
        {
          vi: "Xử lý nhất quán tạm thời (eventual consistency) khi người dùng chỉnh sửa hoặc vô hiệu hóa một liên kết đang nằm trong CDN/Redis.",
          en: "Handling cache invalidation propagation delays when a user edits or revokes an already-cached short URL.",
        },
      ],
      sizingGuidance: {
        vi: "Với hệ thống vừa và nhỏ (<1,000 RPS), 1 cụm Redis Cache-Aside đơn giản đã giảm tới ~90% tải DB. Chỉ cần thêm Edge CDN và Read Replica khi tải tăng đa vùng hoặc cần SLA 99.99%.",
        en: "For small-to-medium workloads (<1,000 RPS), a single Cache-Aside Redis tier already eliminates ~90% of DB reads. Add Edge CDN and Read Replicas when scaling globally or targeting 99.99% availability.",
      },
      pricingAssumptionNote: {
        vi: "Chi phí USD/tháng hiển thị trong trình so sánh là ước tính mô hình hóa giáo dục dựa trên số instance, pool và dung lượng cache — không phải bảng giá cloud thực tế.",
        en: "Displayed monthly USD figures use SystemVerse's educational unit cost model based on instances, pools, and cache capacity — not live cloud vendor pricing.",
      },
    },

    // 15. Practice Challenge
    practiceChallenge: {
      id: "ch-01-url-shortener",
      title: {
        vi: "Thử thách: Giảm tải đọc Primary DB & Độ trễ Redirect p99",
        en: "Challenge: Cut Primary DB Read Load & p99 Redirect Latency",
      },
      prompt: {
        vi: "Kiến trúc khởi đầu đang gửi toàn bộ 140 RPS lượt redirect thẳng xuống Primary SQL DB (chỉ có 4 kết nối trong pool), khiến DB bão hòa gần 100% và độ trễ p99 vượt ngưỡng. Hãy nâng cấp kiến trúc để đưa tỷ lệ tải Primary DB xuống <= 35% và độ trễ p99 <= 85 ms bằng một trong nhiều hướng tiếp cận hợp lệ.",
        en: "The starter topology sends all 140 RPS of redirect traffic directly to a 4-connection Primary SQL DB, saturating the database and spiking p99 latency. Upgrade the architecture so Primary DB load ratio drops to <= 35% and p99 latency stays <= 85 ms using any valid architectural strategy.",
      },
      scenarioDescription: {
        vi: "Lưu lượng ổn định 140 RPS (Poisson) truy vấn vào tập 48 mã rút gọn mô hình hóa theo phân phối hot-key.",
        en: "Steady 140 RPS Poisson redirect workload hitting a modeled 48-key space with skewed hot-key access.",
      },
      seed: 4201,
      durationMs: 4000,
      trafficOverride: {
        arrivalKind: "poisson",
        rps: 140,
        requestTimeoutMs: 4000,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        nodes: [
          {
            id: "client-web",
            kind: "client",
            label: "Redirect Clients",
            position: { x: 12, y: 50 },
            config: { arrivalKind: "poisson", rps: 140, requestTimeoutMs: 4000 },
          },
          {
            id: "lb-ingress",
            kind: "load_balancer",
            label: "L7 Load Balancer",
            position: { x: 34, y: 50 },
            config: { strategy: "round_robin", healthCheckEnabled: true },
          },
          {
            id: "app-api",
            kind: "app_server",
            label: "Shortener API",
            position: { x: 56, y: 50 },
            config: {
              maxConcurrency: 6,
              maxQueueDepth: 96,
              processingLatencyMs: 16,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
            },
          },
          {
            id: "db-primary",
            kind: "sql_database",
            label: "Primary SQL DB",
            position: { x: 82, y: 50 },
            config: {
              maxConcurrency: 4,
              connectionPoolSize: 4,
              maxQueueDepth: 80,
              processingLatencyMs: 24,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              writeRatio: 0.05,
              writeLatencyMs: 32,
            },
          },
        ],
        connections: [
          { id: "e-client-lb", sourceId: "client-web", targetId: "lb-ingress", baseLatencyMs: 3, protocol: "http" },
          { id: "e-lb-app", sourceId: "lb-ingress", targetId: "app-api", baseLatencyMs: 2, protocol: "http" },
          { id: "e-app-db", sourceId: "app-api", targetId: "db-primary", baseLatencyMs: 3, weight: 1, protocol: "sql" },
        ],
      },
      optionalModules: [
        {
          id: "mod-redis-cache",
          label: { vi: "Thêm Redis Cache-Aside", en: "Add Redis Cache-Aside Tier" },
          description: {
            vi: "Chèn tầng Redis Cache giữa App Server và Primary DB (chuyển hướng cache miss về `db-primary`).",
            en: "Inserts an in-memory Redis Cache between App Server and Primary DB (forwarding misses to `db-primary`).",
          },
          tradeOffNote: {
            vi: "Giảm mạnh tải đọc DB và độ trễ hit (~2 ms), nhưng thêm chi phí RAM và cần kiểm soát TTL/Singleflight.",
            en: "Slashes DB read load and serves hits in ~2 ms, at the cost of cache memory and TTL/stampede tuning.",
          },
          removeConnectionIds: ["e-app-db"],
          addNodes: [
            {
              id: "cache-redis",
              kind: "cache",
              label: "Redis Cache",
              position: { x: 69, y: 30 },
              config: {
                hitRate: 0.85,
                hitLatencyMs: 2,
                missLatencyMs: 8,
                capacity: 16,
                ttlMs: 1000,
                evictionPolicy: "lru",
                writePolicy: "cache_aside",
                singleflightEnabled: false,
                keySpaceSize: 48,
                missTargetNodeId: "db-primary",
              },
            },
          ],
          addConnections: [
            { id: "e-app-cache", sourceId: "app-api", targetId: "cache-redis", baseLatencyMs: 1, weight: 4, protocol: "cache" },
            { id: "e-cache-db", sourceId: "cache-redis", targetId: "db-primary", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
        {
          id: "mod-read-replica",
          label: { vi: "Thêm SQL Read Replica", en: "Add SQL Read Replica" },
          description: {
            vi: "Bổ sung một Read Replica (weight 4:1 so với Primary) để chia tải truy vấn đọc từ App Server.",
            en: "Adds a Read Replica (weighted 4:1 over Primary) to offload read queries from the Primary DB.",
          },
          tradeOffNote: {
            vi: "Không cần quản lý tầng Redis riêng, nhưng vẫn tốn chi phí DB node và chịu replica lag nhỏ (~120 ms).",
            en: "Avoids managing a separate Redis layer, while incurring replica instance cost and ~120 ms replication lag.",
          },
          addNodes: [
            {
              id: "db-replica",
              kind: "database_replica",
              label: "SQL Read Replica",
              position: { x: 82, y: 74 },
              config: {
                maxConcurrency: 16,
                connectionPoolSize: 16,
                maxQueueDepth: 100,
                processingLatencyMs: 12,
                latencyDistribution: "normal",
                latencyJitterMs: 2,
                replicaLagMs: 120,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            { id: "e-app-replica", sourceId: "app-api", targetId: "db-replica", baseLatencyMs: 3, weight: 4, protocol: "sql" },
          ],
          patchNodes: [
            {
              nodeId: "app-api",
              configPatch: { strategy: "weighted_round_robin" },
            },
          ],
        },
        {
          id: "mod-cdn-edge",
          label: { vi: "Thêm Edge CDN phía trước LB", en: "Add Edge CDN Before Load Balancer" },
          description: {
            vi: "Đặt Edge CDN trước Load Balancer để chặn sớm các lượt chuyển hướng hot-key ngay tại PoP biên.",
            en: "Places an Edge CDN ahead of the Load Balancer to serve popular redirects straight from edge PoPs.",
          },
          tradeOffNote: {
            vi: "Giảm tải cho cả App lẫn DB, nhưng khó thu hồi tức thì nếu liên kết vừa bị thay đổi hoặc xóa.",
            en: "Shields both App and DB tiers, at the trade-off of slower invalidation when a URL target changes.",
          },
          removeConnectionIds: ["e-client-lb"],
          addNodes: [
            {
              id: "cdn-edge",
              kind: "cdn",
              label: "Edge CDN",
              position: { x: 23, y: 50 },
              config: {
                hitRate: 0.75,
                hitLatencyMs: 3,
                missLatencyMs: 10,
                capacity: 40,
                ttlMs: 5000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                keySpaceSize: 48,
                missTargetNodeId: "lb-ingress",
              },
            },
          ],
          addConnections: [
            { id: "e-client-cdn", sourceId: "client-web", targetId: "cdn-edge", baseLatencyMs: 3, protocol: "http" },
            { id: "e-cdn-lb", sourceId: "cdn-edge", targetId: "lb-ingress", baseLatencyMs: 3, protocol: "http" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-cache-capacity",
          label: { vi: "Dung lượng Redis Cache (keys)", en: "Redis Cache Capacity (keys)" },
          description: {
            vi: "Số lượng hot-key tối đa giữ trong Redis trước khi bị LRU đẩy ra.",
            en: "Maximum hot keys retained in Redis before LRU eviction.",
          },
          controlType: "range",
          targetNodeId: "cache-redis",
          configKey: "capacity",
          defaultValue: 16,
          min: 8,
          max: 96,
          step: 8,
        },
        {
          id: "lever-singleflight",
          label: { vi: "Bật Singleflight (Chống Stampede)", en: "Enable Singleflight Coalescing" },
          description: {
            vi: "Gộp các cache miss đồng thời trên cùng 1 key thành 1 truy vấn DB duy nhất.",
            en: "Coalesce concurrent cache misses for the same key into a single origin query.",
          },
          controlType: "boolean",
          targetNodeKind: "cache",
          configKey: "singleflightEnabled",
          defaultValue: false,
        },
        {
          id: "lever-app-concurrency",
          label: { vi: "Concurrency Pool của App Server", en: "App Server Max Concurrency" },
          description: {
            vi: "Số luồng xử lý đồng thời tối đa trên Shortener API.",
            en: "Maximum concurrent worker slots on the Shortener API server.",
          },
          controlType: "range",
          targetNodeId: "app-api",
          configKey: "maxConcurrency",
          defaultValue: 6,
          min: 4,
          max: 32,
          step: 2,
        },
        {
          id: "lever-cache-ttl",
          label: { vi: "Cache TTL (ms)", en: "Cache TTL (ms)" },
          description: {
            vi: "Thời gian sống của mỗi key trong Redis trước khi hết hạn.",
            en: "Time-to-live duration for entries stored in Redis.",
          },
          controlType: "range",
          targetNodeId: "cache-redis",
          configKey: "ttlMs",
          defaultValue: 1000,
          min: 500,
          max: 10000,
          step: 500,
          unit: "ms",
        },
      ],
      criteria: {
        minSettledRequests: 350,
        maxPrimaryDbLoadRatio: 0.35,
        maxP99LatencyMs: 85,
        maxErrorRate: 0.02,
        maxPeakNodeUtilization: 0.9,
      },
      verifiedSolutions: [
        {
          id: "sol-cache-singleflight",
          name: {
            vi: "Hướng 1: Redis Cache-Aside + Singleflight + Tăng Concurrency",
            en: "Approach A: Redis Cache-Aside + Singleflight + App Scaling",
          },
          summary: {
            vi: "Bật Redis Cache với dung lượng 64 keys, TTL 6000ms, Singleflight để hấp thụ ~90% truy vấn tại RAM và mở rộng App Concurrency lên 16.",
            en: "Enable Redis Cache (capacity 64, TTL 6000ms) with Singleflight to absorb ~90% of lookups in memory while scaling App concurrency to 16.",
          },
          tradeOffAnalysis: {
            vi: "Chi phí thấp hơn phương án CDN+Replica, độ trễ p99 rất thấp, nhưng App Server vẫn gánh toàn bộ lưu lượng trước khi chạm tới Redis.",
            en: "Lower modeled cost than CDN+Replica with fast p99 latency, though App Servers still terminate all 140 RPS before hitting Redis.",
          },
          activeModuleIds: ["mod-redis-cache"],
          leverValues: {
            "lever-cache-capacity": 64,
            "lever-singleflight": true,
            "lever-app-concurrency": 16,
            "lever-cache-ttl": 6000,
          },
        },
        {
          id: "sol-cdn-plus-replica",
          name: {
            vi: "Hướng 2: Edge CDN + SQL Read Replica (Không cần Redis)",
            en: "Approach B: Edge CDN + SQL Read Replica (Cache-at-Edge)",
          },
          summary: {
            vi: "Kết hợp Edge CDN chặn lưu lượng hot-key tại biên và SQL Read Replica chia 80% tải đọc còn lại khỏi Primary DB.",
            en: "Combine Edge CDN to absorb hot redirects at the edge with a Read Replica taking 80% of remaining origin reads.",
          },
          tradeOffAnalysis: {
            vi: "Giảm tải cho cả App Tier và Primary DB cùng lúc, chịu tải địa lý tốt hơn, nhưng đổi lại chi phí cao hơn và có replica lag ~120ms.",
            en: "Offloads both App and Primary DB tiers simultaneously for better edge scalability, trading higher cost and ~120ms replica lag.",
          },
          activeModuleIds: ["mod-read-replica", "mod-cdn-edge"],
          leverValues: {
            "lever-cache-capacity": 16,
            "lever-singleflight": true,
            "lever-app-concurrency": 14,
            "lever-cache-ttl": 1000,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Cả hai hướng đều đưa tải đọc Primary DB xuống dưới 35%: Redis Cache-Aside tối ưu chi phí và tốc độ cục bộ cho origin, trong khi Edge CDN + Read Replica phân tán tải ra biên và loại bỏ điểm nghẽn tính toán khi quy mô toàn cầu.",
        en: "Both strategies drop Primary DB read load below 35%: Redis Cache-Aside optimizes origin latency and cost, whereas Edge CDN + Read Replica offloads compute tiers and scales globally.",
      },
    },

    // 16. Quiz
    quiz: [
      {
        id: "q-01-read-write",
        question: {
          vi: "Đặc điểm workload nào quyết định việc bắt buộc phải có tầng Cache trong hệ thống URL Shortener?",
          en: "Which workload characteristic makes a caching tier essential in a URL Shortener?",
        },
        conceptTag: "caching-fundamentals",
        options: [
          {
            id: "a",
            text: { vi: "Tỷ lệ đọc/ghi cực kỳ lệch (~100:1) và phân phối Zipfian tập trung vào hot-key", en: "Extreme read-heavy asymmetry (~100:1) with Zipfian hot-key skew" },
          },
          {
            id: "b",
            text: { vi: "URL gốc cần mã hóa AES-256 trên mỗi lượt truy cập", en: "Original URLs require AES-256 decryption on every redirect" },
            whyWrong: {
              vi: "Chuyển hướng URL không dùng mã hóa đối xứng nặng nề trên mỗi lần đọc; nút thắt là số lượng IOPS/truy vấn DB.",
              en: "Redirects do not run heavy per-request encryption; the bottleneck is DB lookup volume.",
            },
          },
          {
            id: "c",
            text: { vi: "Bắt buộc dùng giao thức 2PC giữa client và trình duyệt", en: "Two-phase commit is required between browsers and servers" },
            whyWrong: {
              vi: "HTTP redirect chỉ là yêu cầu GET đơn giản không cần giao dịch phân tán 2PC.",
              en: "An HTTP redirect is a stateless GET lookup, not a distributed 2PC transaction.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Với tỷ lệ 100:1 và 20% liên kết nóng chiếm 80% lưu lượng, giữ tập hot-key trên RAM giúp loại bỏ phần lớn truy vấn xuống đĩa của DB.",
          en: "At 100:1 read-to-write ratio with 80/20 hot-key skew, serving hot aliases from RAM eliminates most disk-bound DB queries.",
        },
      },
      {
        id: "q-01-base62",
        question: {
          vi: "Lợi thế chính của việc dùng Key Generation Service (KGS) cấp phát theo dải ID (range leasing) kết hợp mã hóa Base62 là gì?",
          en: "What is the primary advantage of range-leased ID allocation (KGS) combined with Base62 encoding?",
        },
        conceptTag: "database-indexing",
        options: [
          {
            id: "a",
            text: { vi: "Sinh mã ngắn duy nhất ngay trong bộ nhớ mà không bị trùng lặp hay cần kiểm tra DB trước khi ghi", en: "Generates collision-free short codes in memory without per-write uniqueness checks" },
          },
          {
            id: "b",
            text: { vi: "Tự động nén kích thước URL gốc xuống dưới 7 byte không mất dữ liệu", en: "Losslessly compresses any arbitrary URL down to 7 bytes" },
            whyWrong: {
              vi: "Theo nguyên lý Dirichlet, không thể nén mọi URL dài tùy ý xuống 7 byte mà không dùng bảng ánh xạ.",
              en: "By the pigeonhole principle, arbitrary URLs cannot be losslessly compressed into 7 bytes without a lookup table.",
            },
          },
          {
            id: "c",
            text: { vi: "Loại bỏ hoàn toàn nhu cầu lưu trữ ánh xạ trong database", en: "Eliminates the need to persist the short-to-long mapping in any database" },
            whyWrong: {
              vi: "Hệ thống vẫn phải lưu ánh xạ `short_code -> long_url` trong DB để phục vụ redirect.",
              en: "The system still must store `short_code -> long_url` mappings persistently for redirects.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Mỗi App Server giữ một dải ID riêng biệt nên sinh mã Base62 cực nhanh trong RAM mà không cần vòng lặp check-and-retry chống trùng hash.",
          en: "Each server allocates from disjoint leased ranges in memory, avoiding hash-collision retries or global distributed locks.",
        },
      },
      {
        id: "q-01-singleflight",
        question: {
          vi: "Khi một liên kết viral bất ngờ hết hạn TTL trong Redis giữa lúc có 500 request/giây đổ về, cơ chế nào ngăn không cho cả 500 request đánh sập DB?",
          en: "When a viral short link's Redis TTL expires during a 500 req/s burst, which mechanism stops all 500 misses from hitting the DB?",
        },
        conceptTag: "cache-stampede-and-penetration",
        options: [
          {
            id: "a",
            text: { vi: "Singleflight / Request Coalescing — chỉ 1 request gọi DB, các request trùng chờ chung kết quả", en: "Singleflight / Request Coalescing — one leader queries the DB while concurrent misses share the result" },
          },
          {
            id: "b",
            text: { vi: "Chuyển HTTP 302 sang HTTP 301 ở tầng SQL", en: "Switching SQL queries from 302 to 301" },
            whyWrong: {
              vi: "Mã trạng thái HTTP 301/302 do tầng HTTP trả về, không ngăn được cache miss nội bộ giữa App và Redis.",
              en: "HTTP status codes govern browser caching, not server-side Redis stampede coalescing.",
            },
          },
          {
            id: "c",
            text: { vi: "Giảm connectionPoolSize của Primary DB xuống 1", en: "Shrinking Primary DB connectionPoolSize to 1" },
            whyWrong: {
              vi: "Thu nhỏ pool DB làm request xếp hàng và timeout hàng loạt thay vì giải quyết gốc rễ stampede.",
              en: "Shrinking the DB pool only worsens queuing and timeouts without stopping redundant DB queries.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Singleflight (request coalescing) hợp nhất mọi yêu cầu miss cùng khóa đang bay (in-flight) thành duy nhất một truy vấn xuống origin.",
          en: "Singleflight coalesces concurrent in-flight misses on the same key into a single origin fetch.",
        },
      },
      {
        id: "q-01-301-vs-302",
        question: {
          vi: "Vì sao nhiều hệ thống rút gọn URL chọn HTTP 302 (Found) thay vì HTTP 301 (Moved Permanently) mặc dù 301 giảm tải server nhiều hơn?",
          en: "Why do many URL shorteners prefer HTTP 302 (Found) over HTTP 301 (Moved Permanently) even though 301 reduces server load?",
        },
        conceptTag: "caching-fundamentals",
        options: [
          {
            id: "a",
            text: { vi: "HTTP 301 bị trình duyệt cache vĩnh viễn nên server mất khả năng đếm click và khó cập nhật URL đích", en: "Browsers aggressively cache 301 redirects, preventing click analytics tracking and target URL updates" },
          },
          {
            id: "b",
            text: { vi: "HTTP 301 không hỗ trợ HTTPS", en: "HTTP 301 does not support HTTPS destinations" },
            whyWrong: {
              vi: "Cả 301 và 302 đều hoạt động bình thường với header `Location: https://...`.",
              en: "Both 301 and 302 support HTTPS `Location` headers identically.",
            },
          },
          {
            id: "c",
            text: { vi: "HTTP 302 có kích thước header nhỏ hơn một nửa", en: "HTTP 302 responses have half the header size" },
            whyWrong: {
              vi: "Kích thước header giữa 301 và 302 gần như tương đương nhau.",
              en: "Header overhead between 301 and 302 is virtually identical.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "301 khiến trình duyệt nhảy thẳng tới URL đích ở các lần sau mà không hỏi lại server, làm mất dữ liệu thống kê click và khiến việc sửa link trở nên khó khăn.",
          en: "301 instructs browsers to bypass the shortener on future visits, sacrificing click telemetry and mutability.",
        },
      },
      {
        id: "q-01-penetration",
        question: {
          vi: "Biện pháp nào hiệu quả nhất để chống kẻ xấu gửi hàng nghìn mã ngẫu nhiên không tồn tại nhằm xuyên thủng tầng Cache xuống DB?",
          en: "Which defense best mitigates malicious floods of nonexistent random short codes bypassing cache to hit the database?",
        },
        conceptTag: "cache-stampede-and-penetration",
        options: [
          {
            id: "a",
            text: { vi: "Bloom Filter hoặc Negative Cache (lưu tạm trạng thái 404 với TTL ngắn)", en: "An in-memory Bloom Filter paired with short-TTL Negative Caching for 404 keys" },
          },
          {
            id: "b",
            text: { vi: "Tăng thời gian timeout của client lên 60 giây", en: "Increasing client request timeout to 60 seconds" },
            whyWrong: {
              vi: "Tăng timeout chỉ giữ request treo lâu hơn trên server và làm tình trạng cạn tài nguyên nặng thêm.",
              en: "Longer timeouts hold open sockets longer and worsen resource exhaustion.",
            },
          },
          {
            id: "c",
            text: { vi: "Tắt hết tất cả index trên bảng `short_urls`", en: "Dropping all database indexes on `short_urls`" },
            whyWrong: {
              vi: "Xóa index biến point lookup O(1)/O(log N) thành full table scan, làm DB sập nhanh hơn.",
              en: "Removing indexes degrades lookups into full table scans, crashing the DB far sooner.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Bloom Filter cho phép trả lời tức thì O(k) rằng mã chắc chắn không tồn tại; kết hợp negative caching giúp ngăn lặp lại truy vấn rỗng.",
          en: "A Bloom Filter rejects definitely-absent codes in memory, while negative caching absorbs repeated 404 probes.",
        },
      },
    ],

    // 17. References
    references: [
      {
        id: "ref-rfc-9110",
        title: "RFC 9110: HTTP Semantics — Redirection 3xx (301 vs 302)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9110#section-15.4",
        kind: "rfc",
        note: {
          vi: "Đặc tả chuẩn về ngữ nghĩa caching của mã chuyển hướng vĩnh viễn (301) và tạm thời (302).",
          en: "Authoritative specification of caching semantics for permanent (301) vs temporary (302) HTTP redirects.",
        },
      },
      {
        id: "ref-ddia",
        title: "Designing Data-Intensive Applications — Replication & Caching",
        source: "Martin Kleppmann (O'Reilly)",
        kind: "book",
        note: {
          vi: "Phân tích đánh đổi giữa Read Replicas, độ trễ đồng bộ (replication lag) và cache invalidation.",
          en: "Covers read replica lag trade-offs, read-your-own-writes consistency, and cache management.",
        },
      },
      {
        id: "ref-redis-patterns",
        title: "Redis Caching Patterns & Cache Stampede Mitigation",
        source: "Redis Documentation",
        url: "https://redis.io/glossary/cache-aside/",
        kind: "documentation",
        note: {
          vi: "Hướng dẫn triển khai Cache-Aside, TTL jitter và phòng tránh stampede trong hệ thống đọc nặng.",
          en: "Reference patterns for cache-aside, TTL jitter, and preventing cache stampedes on read-heavy systems.",
        },
      },
    ],

    // 18. Limitations
    limitations: {
      assumptions: [
        {
          vi: "Không gian khóa trong bộ mô phỏng DES được thu gọn về 48 key nóng/lạnh để tạo hiệu ứng eviction, TTL và singleflight quan sát được trong 4 giây.",
          en: "The DES key space is scaled down to 48 representative hot/cold keys so LRU eviction, TTL expiration, and singleflight effects surface clearly within 4 seconds.",
        },
        {
          vi: "Tất cả số liệu thông lượng (140 RPS mô phỏng vs 15,000 QPS thiết kế) được tỷ lệ hóa giữ nguyên tỷ số bão hòa giữa các tầng.",
          en: "Simulated RPS (140 RPS) is proportionally scaled down from the paper-design QPS (15,000 QPS) while preserving tier saturation ratios.",
        },
        {
          vi: "KGS lease trong RAM được mô hình hóa như độ trễ tạo ghi thấp trên App Server thay vì mô phỏng từng RPC xin range.",
          en: "In-memory KGS range leases are abstracted into App Server latency rather than separate periodic range-allocation RPCs.",
        },
      ],
      limitations: [
        {
          vi: "Mô phỏng chưa mô hình hóa định tuyến Anycast DNS đa châu lục hay chi tiết bắt tay TLS 1.3 trên trình duyệt thực.",
          en: "Does not simulate multi-continent BGP Anycast DNS routing or real browser TLS 1.3 handshakes.",
        },
        {
          vi: "Luồng ghi nhận click analytics bất đồng bộ qua Kafka/ClickHouse không được đưa vào sơ đồ tối giản của bài toán đọc redirect.",
          en: "Asynchronous click-analytics pipelines (Kafka/ClickHouse) are omitted from the redirect-focused topology.",
        },
        {
          vi: "Ước tính chi phí hàng tháng dùng công thức giáo dục của SystemVerse, không đại diện cho hóa đơn AWS/GCP/Cloudflare thực tế.",
          en: "Monthly cost comparisons use SystemVerse's educational cost model and do not represent live cloud billing.",
        },
      ],
      educationalDisclaimer: {
        vi: "Tài liệu này là kiến trúc tham khảo phục vụ giáo dục của SystemVerse nhằm minh họa các nguyên lý thiết kế hệ thống; đây KHÔNG phải mô tả hay khẳng định về triển khai nội bộ của Bitly, TinyURL hay bất kỳ công ty cụ thể nào.",
        en: "This case study is an educational reference architecture created by SystemVerse to illustrate system design principles; it is NOT a claim or disclosure about the internal implementation of Bitly, TinyURL, or any named company.",
      },
    },
  },

  // =========================================================================
  // CASE STUDY 2: PASTEBIN
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-02-pastebin",
    number: 2,
    slug: "pastebin",
    category: "web-scale",
    difficulty: "beginner",
    estimatedMinutes: 35,
    title: {
      vi: "Dịch vụ Lưu trữ Văn bản Pastebin",
      en: "Pastebin",
    },
    subtitle: {
      vi: "Tách metadata khỏi object storage, xử lý hot-paste burst và hết hạn TTL.",
      en: "Metadata vs object blob separation, hot-paste read bursts, and TTL expiration.",
    },
    summary: {
      vi: "Thiết kế dịch vụ chia sẻ đoạn mã/văn bản dung lượng lớn (tối đa vài MB mỗi paste) với khả năng tách bạch metadata khỏi Object Storage, chống quá tải DB khi xảy ra burst đọc và tự động dọn dẹp dữ liệu hết hạn TTL.",
      en: "Architect a text and snippet sharing service supporting multi-megabyte pastes by separating relational metadata from Object Storage blobs, surviving viral read bursts, and enforcing TTL cleanup.",
    },
    tags: ["pastebin", "object-storage", "cdn", "ttl"],
    relatedLessonSlugs: [
      "object-storage-and-multipart-upload",
      "ttl-and-cache-invalidation",
      "cache-aside",
      "rate-limiting",
    ],
    defaultSeed: 4202,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 90,
      burstRps: 220,
      burstEveryMs: 1500,
      burstDurationMs: 600,
      requestTimeoutMs: 4000,
    },

    // 1. Problem Statement
    problemStatement: {
      vi: "Khác với URL Shortener chỉ lưu vài trăm byte cho mỗi đường dẫn, dịch vụ Pastebin cho phép người dùng dán nhật ký hệ thống (logs), mã nguồn hoặc cấu hình dài từ vài KB đến 10 MB và chia sẻ qua liên kết ngắn có tùy chọn hết hạn (TTL). Nếu nhét toàn bộ nội dung văn bản lớn (CLOB/TEXT) vào chung bảng SQL metadata, bộ nhớ đệm trang (buffer pool) của database sẽ bị chiếm dụng bởi các khối text lớn, sao lưu DB trở nên chậm chạp, và mỗi đợt burst truy cập một paste nổi tiếng sẽ làm tắc nghẽn toàn bộ cơ sở dữ liệu.",
      en: "Unlike a URL shortener storing tiny links, a Pastebin service persists raw logs, source code, and config dumps ranging from kilobytes up to 10 MB under shareable URLs with optional expiration (TTL). Storing multi-megabyte blobs inside relational SQL columns bloats database buffer pools, slows backups, and causes catastrophic I/O saturation whenever a viral paste triggers a traffic burst.",
    },

    // 2. Functional Requirements
    functionalRequirements: [
      {
        vi: "Cho phép người dùng tạo paste chứa văn bản (tối đa 10 MB), sinh URL duy nhất và chọn thời gian hết hạn (10 phút, 1 ngày, 1 tháng hoặc không hết hạn).",
        en: "Allow users to submit text pastes (up to 10 MB), receive a unique link, and configure an optional TTL (10m, 1d, 30d, or never).",
      },
      {
        vi: "Truy xuất và hiển thị nội dung paste qua URL ngắn nhanh chóng; trả về 404/410 ngay khi paste hết hạn TTL.",
        en: "Fetch and render paste contents via the short key rapidly, returning 404/410 once the configured TTL expires.",
      },
      {
        vi: "Hỗ trợ chọn ngôn ngữ tô màu cú pháp (syntax highlighting) hoặc tải về dạng raw text (`GET /raw/{key}`).",
        en: "Support optional syntax highlighting metadata and raw plaintext downloads (`GET /raw/{key}`).",
      },
      {
        vi: "Tự động thu hồi không gian lưu trữ đối với các paste đã quá hạn TTL thông qua tiến trình dọn dẹp nền.",
        en: "Reclaim storage for expired pastes asynchronously via background lifecycle/TTL sweepers.",
      },
    ],

    // 3. Non-Functional Requirements
    nonFunctionalRequirements: [
      {
        vi: "Độ tin cậy cao: paste đã tạo không bị mất trước khi đến hạn TTL (durability của Object Storage).",
        en: "High durability: committed pastes must remain intact until their configured TTL expires.",
      },
      {
        vi: "Độ trễ đọc p95 dưới 95 ms ngay cả trong các đợt traffic burst gấp 2.5x lưu lượng nền.",
        en: "Maintain p95 read latency under 95 ms even across 2.5x viral read traffic bursts.",
      },
      {
        vi: "Giới hạn kích thước payload và rate limit nghiêm ngặt trên endpoint ghi để chống spam ngập đĩa.",
        en: "Enforce strict payload bounds and write rate limits to prevent storage exhaustion abuse.",
      },
      {
        vi: "Tách biệt dữ liệu có cấu trúc (metadata kích thước nhỏ) khỏi blob văn bản lớn để tối ưu chi phí lưu trữ.",
        en: "Decouple compact structured metadata from bulky text blobs for cost-effective storage scaling.",
      },
    ],

    // 4. Traffic Assumptions
    trafficAssumptions: [
      {
        id: "ta-paste-rw",
        metric: { vi: "Tỷ lệ Đọc : Ghi", en: "Read : Write Ratio" },
        value: "10 : 1 (viral spikes up to 100:1)",
        rationale: {
          vi: "Paste kỹ thuật thường được đọc bởi cả nhóm dev hoặc cộng đồng sự cố; một số paste công khai tạo burst đọc lớn.",
          en: "Engineering pastes are shared across teams or incident threads, with public viral snippets triggering sharp read bursts.",
        },
      },
      {
        id: "ta-paste-writes-day",
        metric: { vi: "Số Paste tạo mới mỗi ngày", en: "New Pastes Created / Day" },
        value: "1,000,000 pastes/day",
        rationale: {
          vi: "Lưu lượng trung bình ~11.6 writes/giây và ~116 reads/giây trên toàn hệ thống.",
          en: "Yields ~11.6 average writes/s and ~116 average reads/s across steady daily usage.",
        },
      },
      {
        id: "ta-paste-avg-size",
        metric: { vi: "Kích thước Paste trung bình", en: "Average Paste Size" },
        value: "10 KB avg (cap 10 MB)",
        rationale: {
          vi: "Đa số đoạn log/code nằm quanh 4-15 KB sau khi nén gzip, nhưng hệ thống vẫn phải chịu được tệp tới 10 MB.",
          en: "Most snippets/logs average ~10 KB (even smaller gzipped), though individual uploads can reach 10 MB.",
        },
      },
      {
        id: "ta-paste-burst",
        metric: { vi: "Hệ số Đột biến Đọc (Viral Burst)", en: "Viral Read Burst Factor" },
        value: "2.5x - 5x baseline QPS",
        rationale: {
          vi: "Khi một file log sự cố hoặc leak config lan truyền, một key đơn lẻ nhận hàng trăm lượt đọc đồng thời.",
          en: "Incident postmortems or viral code snippets cause sudden multi-fold bursts targeting a single paste key.",
        },
      },
    ],

    // 5. Capacity Estimation
    capacityEstimation: [
      {
        id: "cap-pb-storage-day",
        category: "storage",
        label: { vi: "Dung lượng Blob tăng mỗi ngày", en: "Daily Blob Storage Growth" },
        formula: "1,000,000 pastes/day × 10 KB avg",
        result: "~10 GB/day (~3.65 TB/year raw)",
        note: {
          vi: "Nếu bật nén Gzip/Brotli cho văn bản, dung lượng thực tế trên Object Storage giảm 60-75% còn ~1 TB/năm.",
          en: "Compressing plain text with Gzip/Brotli cuts Object Storage footprint by 60-75% to ~1 TB/year.",
        },
      },
      {
        id: "cap-pb-metadata-year",
        category: "storage",
        label: { vi: "Dung lượng Metadata SQL 5 năm", en: "5-Year SQL Metadata Footprint" },
        formula: "1M/day × 365 × 5 × ~200 bytes",
        result: "~365 GB metadata (fits on single/paired SSD)",
        note: {
          vi: "Vì nội dung blob đã đẩy sang Object Storage, bảng metadata cực gọn và truy vấn chỉ mục nhanh.",
          en: "Offloading blobs leaves SQL metadata lean (~200 bytes/row), keeping indexes hot in RAM.",
        },
      },
      {
        id: "cap-pb-egress",
        category: "bandwidth",
        label: { vi: "Băng thông Đọc đỉnh (Peak Egress)", en: "Peak Read Egress Bandwidth" },
        formula: "~300 peak reads/s × 10 KB",
        result: "~3 MB/s (~24 Mbps) avg, >200 Mbps on large pastes",
        note: {
          vi: "CDN hoặc Cache giảm đáng kể băng thông phải kéo lại từ Object Storage.",
          en: "CDN or Redis caching sharply reduces repeated egress pulls from Object Storage.",
        },
      },
      {
        id: "cap-pb-cache",
        category: "memory",
        label: { vi: "RAM Cache cho Paste nóng (<= 256 KB)", en: "Hot-Paste Cache Memory" },
        formula: "Top 100,000 hot small pastes × 12 KB",
        result: "~1.2 GB RAM (excluding multi-MB outliers)",
        note: {
          vi: "Chỉ nên cache trong Redis các paste nhỏ/vừa (< 256 KB); paste lớn 5-10 MB giao thẳng cho CDN hoặc pre-signed Object Storage.",
          en: "Cache only small/medium pastes (<256 KB) in Redis; serve multi-MB blobs via CDN or Object Storage directly.",
        },
      },
    ],

    // 6. API Design
    apiDesign: [
      {
        id: "api-pb-create",
        method: "POST",
        path: "/api/v1/pastes",
        summary: {
          vi: "Tạo paste mới: lưu blob vào Object Storage và ghi metadata vào SQL.",
          en: "Create a new paste: persist blob to Object Storage and commit metadata row to SQL.",
        },
        requestSummary:
          '{ "content": "stack trace...", "syntax": "typescript", "ttlSeconds": 86400, "visibility": "unlisted" }',
        responseSummary:
          '201 Created { "pasteKey": "k9Pm4Rx", "url": "https://paste.sv/k9Pm4Rx", "expiresAt": "..." }',
        idempotencyOrAuthNote: {
          vi: "Áp dụng Rate Limit theo IP/user và giới hạn kích thước Content-Length <= 10 MB ngay tại API Gateway trước khi chạm App Server.",
          en: "Enforce per-IP/tenant rate limiting and Content-Length <= 10 MB checks at the API Gateway.",
        },
      },
      {
        id: "api-pb-read",
        method: "GET",
        path: "/api/v1/pastes/{pasteKey}",
        summary: {
          vi: "Đọc metadata + nội dung văn bản (hoặc trả redirect/stream từ Object Storage / Cache).",
          en: "Fetch paste metadata and content (from Cache/CDN or Object Storage fallback).",
        },
        requestSummary: "Path param: pasteKey (Base62 7-8 chars)",
        responseSummary:
          '200 OK { "pasteKey": "k9Pm4Rx", "syntax": "typescript", "content": "...", "expiresAt": "..." } | 410 Gone',
        idempotencyOrAuthNote: {
          vi: "Kiểm tra `expires_at > NOW()` trước khi trả dữ liệu; trả về 410 Gone/404 nếu hết hạn dù tiến trình dọn nền chưa xóa blob.",
          en: "Enforce logical expiration (`expires_at > NOW()`) on read so expired pastes return 410/404 immediately before background deletion.",
        },
      },
      {
        id: "api-pb-delete",
        method: "DELETE",
        path: "/api/v1/pastes/{pasteKey}",
        summary: {
          vi: "Xóa paste thủ công bởi tác giả hoặc quản trị viên kiểm duyệt.",
          en: "Manually delete a paste by its creator or moderation admin.",
        },
        requestSummary: "Path param: pasteKey, Auth: Bearer owner/admin token",
        responseSummary: "204 No Content (metadata marked deleted + cache/CDN purged)",
        idempotencyOrAuthNote: {
          vi: "Lũy đẳng (gọi lặp lại vẫn an toàn); đánh dấu xóa mềm trong DB ngay lập tức và phát lệnh xóa cache/object bất đồng bộ.",
          en: "Idempotent; tombstones SQL metadata immediately and invalidates cache/blob asynchronously.",
        },
      },
    ],

    // 7. Data Model
    dataModel: [
      {
        id: "dm-paste-meta",
        name: "paste_metadata",
        storageEngine: "PostgreSQL (Metadata Only)",
        partitionOrIndexKey: "PRIMARY KEY (paste_key), INDEX (expires_at)",
        fields: [
          { name: "paste_key", type: "VARCHAR(12)", constraint: "PRIMARY KEY" },
          { name: "object_key", type: "VARCHAR(128)", constraint: "NOT NULL (S3/Blob path)" },
          { name: "content_bytes", type: "INT", constraint: "NOT NULL" },
          { name: "syntax", type: "VARCHAR(32)", constraint: "DEFAULT 'plaintext'" },
          { name: "expires_at", type: "TIMESTAMPTZ", constraint: "NULLABLE, INDEXED" },
          { name: "created_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Chỉ lưu metadata gọn (~200 byte/hàng) và con trỏ `object_key` sang Object Storage; chỉ mục `expires_at` giúp job dọn dẹp quét theo batch hiệu quả.",
          en: "Stores only compact metadata (~200B/row) plus an `object_key` pointer to Object Storage; indexed `expires_at` enables fast batch TTL sweeping.",
        },
      },
      {
        id: "dm-paste-blobs",
        name: "paste_blobs (Object Store)",
        storageEngine: "S3-compatible Object Storage (gzip compressed)",
        partitionOrIndexKey: "Bucket prefix by YYYY/MM/DD + paste_key",
        fields: [
          { name: "object_key", type: "STRING", constraint: "IMMUTABLE BLOB KEY" },
          { name: "body_gzip", type: "BINARY BLOB", constraint: "UP TO 10 MB" },
          { name: "content_sha256", type: "CHAR(64)", constraint: "INTEGRITY CHECKSUM" },
        ],
        accessPattern: {
          vi: "Ghi 1 lần (write-once), đọc nhiều lần (read-many). Dễ cấu hình Lifecycle Policy tự xóa theo ngày hết hạn hoặc qua background worker.",
          en: "Write-once, read-many immutable objects; supports object lifecycle expiration rules alongside async sweeper cleanup.",
        },
      },
    ],

    // 8. Baseline Architecture
    baselineArchitecture: {
      id: "var-pb-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Cơ bản (Lưu cả Text Blob trong Primary SQL)",
        en: "Baseline (Monolith Storing Blobs Inside Primary SQL)",
      },
      summary: {
        vi: "Mọi thao tác tạo và đọc paste đi qua API Gateway, App Server rồi lưu/đọc cả metadata lẫn văn bản lớn trực tiếp trên Primary SQL.",
        en: "All paste writes and reads flow through API Gateway and App Server directly into a single Primary SQL storing both metadata and large blobs.",
      },
      architecturalHighlights: [
        {
          vi: "Giao dịch ACID đơn giản trên 1 database: ghi/xóa paste là một lệnh SQL nguyên tử duy nhất.",
          en: "Single-database ACID simplicity: creating or deleting a paste is one atomic SQL statement.",
        },
        {
          vi: "Không cần quản lý nhất quán giữa SQL metadata và kho Object Storage bên ngoài.",
          en: "Avoids cross-store orphan cleanup between SQL metadata and external blob storage.",
        },
      ],
      tradeOffSummary: {
        vi: "Khi có đợt burst đọc hot-paste (220 RPS), Primary SQL bão hòa I/O và connection pool, làm tăng vọt độ trễ p95 và rớt request.",
        en: "During viral read bursts (220 RPS), Primary SQL saturates its connection pool and I/O, spiking p95 latency.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "pb-base-client",
            kind: "client",
            label: "Paste Readers & Writers",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 90,
              burstRps: 220,
              burstEveryMs: 1500,
              burstDurationMs: 600,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "pb-base-gw",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 34, y: 50 },
            config: { maxConcurrency: 48, maxQueueDepth: 200, processingLatencyMs: 4 },
          },
          {
            id: "pb-base-app",
            kind: "app_server",
            label: "Paste Service",
            position: { x: 58, y: 50 },
            config: {
              maxConcurrency: 12,
              maxQueueDepth: 80,
              processingLatencyMs: 14,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
            },
          },
          {
            id: "pb-base-sql",
            kind: "sql_database",
            label: "Monolith SQL (Meta+Blob)",
            position: { x: 82, y: 50 },
            config: {
              maxConcurrency: 6,
              connectionPoolSize: 6,
              maxQueueDepth: 60,
              processingLatencyMs: 24,
              latencyDistribution: "normal",
              latencyJitterMs: 5,
              writeRatio: 0.1,
              writeLatencyMs: 34,
            },
          },
        ],
        connections: [
          { id: "e-pb-b1", sourceId: "pb-base-client", targetId: "pb-base-gw", baseLatencyMs: 4, protocol: "http" },
          { id: "e-pb-b2", sourceId: "pb-base-gw", targetId: "pb-base-app", baseLatencyMs: 2, protocol: "http" },
          { id: "e-pb-b3", sourceId: "pb-base-app", targetId: "pb-base-sql", baseLatencyMs: 3, protocol: "sql" },
        ],
      },
    },

    // 9. Scaled Architecture
    scaledArchitecture: {
      id: "var-pb-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng (Tách Metadata SQL + Object Storage + Redis Cache + Rate Limit)",
        en: "Scaled (Metadata SQL + Object Storage + Redis Hot Cache + Rate Limiter)",
      },
      summary: {
        vi: "Tách nội dung văn bản sang Object Storage, đặt Redis Hot-Paste Cache với Singleflight trước tầng dữ liệu và bảo vệ endpoint ghi bằng Rate Limiter ở Gateway.",
        en: "Separates large text payloads into Object Storage, shields data tiers with Singleflight Redis Cache, and rate-limits abuse at the API Gateway.",
      },
      architecturalHighlights: [
        {
          vi: "Primary SQL chỉ giữ metadata gọn nhẹ; phần lớn lưu lượng đọc được Redis Cache và Object Storage hấp thụ.",
          en: "Primary SQL holds compact metadata only while Redis Cache and Object Storage absorb read bursts.",
        },
        {
          vi: "API Gateway tích hợp Rate Limiting (Token Bucket) ngăn chặn spam paste hàng loạt làm tràn dung lượng.",
          en: "Gateway Token Bucket rate limiting prevents automated paste-creation floods.",
        },
      ],
      tradeOffSummary: {
        vi: "Cần xử lý ghi 2 pha (tải blob lên Object Storage trước rồi mới commit metadata SQL) và tiến trình dọn rác nếu ghi metadata thất bại.",
        en: "Requires two-step writes (upload blob before committing SQL metadata) plus async orphan cleanup on partial failures.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "pb-sc-client",
            kind: "client",
            label: "Paste Users",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 90,
              burstRps: 220,
              burstEveryMs: 1500,
              burstDurationMs: 600,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "pb-sc-gw",
            kind: "api_gateway",
            label: "API Gateway (Rate Limit)",
            position: { x: 28, y: 50 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 200,
              processingLatencyMs: 4,
              rateLimitEnabled: true,
              rateLimitStrategy: "token_bucket",
              rateLimitCapacity: 240,
              rateLimitRefillPerSec: 220,
              strategy: "round_robin",
            },
          },
          {
            id: "pb-sc-app",
            kind: "app_server",
            label: "Paste Service",
            position: { x: 48, y: 50 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 10,
              latencyDistribution: "normal",
              latencyJitterMs: 2,
              strategy: "weighted_round_robin",
            },
          },
          {
            id: "pb-sc-cache",
            kind: "cache",
            label: "Redis Hot-Paste Cache",
            position: { x: 66, y: 30 },
            config: {
              hitRate: 0.85,
              hitLatencyMs: 2,
              missLatencyMs: 6,
              capacity: 64,
              ttlMs: 5000,
              evictionPolicy: "lfu",
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              keySpaceSize: 48,
              missTargetNodeId: "pb-sc-obj",
            },
          },
          {
            id: "pb-sc-obj",
            kind: "object_storage",
            label: "Object Storage (Blobs)",
            position: { x: 86, y: 30 },
            config: {
              maxConcurrency: 40,
              maxQueueDepth: 200,
              processingLatencyMs: 18,
              latencyDistribution: "lognormal",
              latencyJitterMs: 4,
              isTerminal: true,
            },
          },
          {
            id: "pb-sc-sql",
            kind: "sql_database",
            label: "Metadata SQL DB",
            position: { x: 82, y: 72 },
            config: {
              maxConcurrency: 14,
              connectionPoolSize: 14,
              maxQueueDepth: 100,
              processingLatencyMs: 12,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
              writeRatio: 0.2,
              writeLatencyMs: 18,
            },
          },
        ],
        connections: [
          { id: "e-pb-s1", sourceId: "pb-sc-client", targetId: "pb-sc-gw", baseLatencyMs: 3, protocol: "http" },
          { id: "e-pb-s2", sourceId: "pb-sc-gw", targetId: "pb-sc-app", baseLatencyMs: 2, protocol: "http" },
          { id: "e-pb-s3", sourceId: "pb-sc-app", targetId: "pb-sc-cache", baseLatencyMs: 1, weight: 8, protocol: "cache" },
          { id: "e-pb-s4", sourceId: "pb-sc-app", targetId: "pb-sc-sql", baseLatencyMs: 2, weight: 2, protocol: "sql" },
          { id: "e-pb-s5", sourceId: "pb-sc-cache", targetId: "pb-sc-obj", baseLatencyMs: 3, protocol: "http" },
        ],
      },
    },

    // 10. Alternative Architectures
    alternativeArchitectures: [
      {
        id: "var-pb-alt-cdn-edge",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: CDN-First Static Paste + Object Storage",
          en: "Alternative: Edge CDN-First Static Paste + Object Storage",
        },
        summary: {
          vi: "Phát hành các paste công khai như đối tượng bất biến có thể cache tại Edge CDN, đẩy thẳng phần lớn lượt đọc về PoP biên và Object Storage.",
          en: "Serves public pastes as cacheable immutable edge assets via CDN backed directly by Object Storage and a lean Metadata DB.",
        },
        architecturalHighlights: [
          {
            vi: "CDN gánh toàn bộ đợt burst 220 RPS của các paste công khai nổi tiếng trước khi request chạm tới App Server.",
            en: "Edge CDN absorbs viral 220 RPS public paste bursts before traffic ever reaches backend compute.",
          },
          {
            vi: "Không cần vận hành cụm Redis riêng cho nội dung văn bản kích thước lớn.",
            en: "Eliminates operating a large RAM-backed Redis tier for multi-KB/MB text blobs.",
          },
        ],
        tradeOffSummary: {
          vi: "Với các paste riêng tư (unlisted/password-protected) hoặc khi cần xóa khẩn cấp, việc purge CDN trên toàn cầu tốn thời gian hơn xóa 1 key trong Redis.",
          en: "Private/password-protected pastes cannot rely on public CDN caching, and global CDN purge takes longer than a Redis DEL on takedowns.",
        },
        document: {
          schemaVersion: 2,
          nodes: [
            {
              id: "pb-alt-client",
              kind: "client",
              label: "Paste Users",
              position: { x: 10, y: 50 },
              config: {
                arrivalKind: "burst",
                rps: 90,
                burstRps: 220,
                burstEveryMs: 1500,
                burstDurationMs: 600,
                requestTimeoutMs: 4000,
              },
            },
            {
              id: "pb-alt-cdn",
              kind: "cdn",
              label: "Edge CDN PoP",
              position: { x: 30, y: 50 },
              config: {
                hitRate: 0.82,
                hitLatencyMs: 3,
                missLatencyMs: 10,
                capacity: 48,
                ttlMs: 5000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                keySpaceSize: 48,
                missTargetNodeId: "pb-alt-app",
              },
            },
            {
              id: "pb-alt-app",
              kind: "app_server",
              label: "Paste Origin API",
              position: { x: 54, y: 50 },
              config: {
                maxConcurrency: 18,
                maxQueueDepth: 100,
                processingLatencyMs: 10,
                strategy: "weighted_round_robin",
              },
            },
            {
              id: "pb-alt-obj",
              kind: "object_storage",
              label: "Object Storage",
              position: { x: 80, y: 32 },
              config: {
                maxConcurrency: 40,
                maxQueueDepth: 200,
                processingLatencyMs: 18,
                isTerminal: true,
              },
            },
            {
              id: "pb-alt-sql",
              kind: "sql_database",
              label: "Metadata SQL DB",
              position: { x: 80, y: 70 },
              config: {
                maxConcurrency: 12,
                connectionPoolSize: 12,
                maxQueueDepth: 80,
                processingLatencyMs: 12,
                writeRatio: 0.25,
                writeLatencyMs: 20,
              },
            },
          ],
          connections: [
            { id: "e-pb-a1", sourceId: "pb-alt-client", targetId: "pb-alt-cdn", baseLatencyMs: 3, protocol: "http" },
            { id: "e-pb-a2", sourceId: "pb-alt-cdn", targetId: "pb-alt-app", baseLatencyMs: 4, protocol: "http" },
            { id: "e-pb-a3", sourceId: "pb-alt-app", targetId: "pb-alt-obj", baseLatencyMs: 3, weight: 4, protocol: "http" },
            { id: "e-pb-a4", sourceId: "pb-alt-app", targetId: "pb-alt-sql", baseLatencyMs: 2, weight: 1, protocol: "sql" },
          ],
        },
      },
    ],

    // 11. Bottleneck Analysis
    bottleneckAnalysis: [
      {
        id: "bn-pb-sql-blob",
        component: { vi: "Lưu Blob lớn trực tiếp trong SQL", en: "Storing Large Text Blobs Inside SQL" },
        symptom: {
          vi: "Buffer pool cache của SQL bị đẩy sạch bởi các đoạn log vài MB, khiến truy vấn metadata bình thường cũng phải đọc từ đĩa.",
          en: "Multi-megabyte text payloads evict relational indexes from the SQL buffer pool, forcing disk I/O even on small queries.",
        },
        rootCause: {
          vi: "Gộp chung dữ liệu nóng nhỏ (metadata) và blob lạnh dung lượng lớn trong cùng một trang lưu trữ B-Tree.",
          en: "Co-locating tiny indexed metadata with multi-MB unstructured text blobs in one relational storage engine.",
        },
        mitigation: {
          vi: "Tách nội dung văn bản sang Object Storage (`object_key`) và chỉ giữ metadata ~200B trong SQL.",
          en: "Externalize text blobs into Object Storage (`object_key`) while keeping SQL tables limited to ~200B metadata rows.",
        },
      },
      {
        id: "bn-pb-viral-burst",
        component: { vi: "Đợt Burst Đọc Hot-Paste", en: "Viral Hot-Paste Read Burst" },
        symptom: {
          vi: "Lưu lượng tăng đột biến gấp 2.5x trong 600ms làm hàng đợi App và DB phình to, đẩy p95 latency vượt 150 ms.",
          en: "Sudden 2.5x traffic bursts over 600ms fill App and DB queues, pushing p95 latency past 150 ms.",
        },
        rootCause: {
          vi: "Mọi request đọc đều phải chờ truy vấn DB tuần tự thay vì phục vụ từ RAM cache hoặc CDN.",
          en: "Every burst read executes a full origin DB query instead of hitting an in-memory Cache or Edge CDN.",
        },
        mitigation: {
          vi: "Dùng Redis Hot-Paste Cache với LFU/LRU + Singleflight hoặc đặt Edge CDN phía trước cho các paste công khai.",
          en: "Front origin tiers with LFU/LRU Redis caching + Singleflight or an Edge CDN for public pastes.",
        },
      },
      {
        id: "bn-pb-ttl-cleanup",
        component: { vi: "Dọn dẹp Paste Hết hạn TTL", en: "TTL Expiration & Cleanup Contention" },
        symptom: {
          vi: "Chạy lệnh `DELETE FROM pastes WHERE expires_at < NOW()` toàn bảng gây khóa bảng và tăng độ trễ ghi.",
          en: "Running unindexed bulk DELETE sweeps locks SQL pages and spikes write latency.",
        },
        rootCause: {
          vi: "Quét và xóa số lượng lớn bản ghi trong một transaction đơn lẻ thay vì đánh dấu logic + xóa lô nhỏ.",
          en: "Executing large single-transaction deletes rather than logical expiry checks plus small-batch sweeping.",
        },
        mitigation: {
          vi: "Kiểm tra `expires_at > NOW()` lúc đọc để ẩn tức thì, đồng thời chạy worker xóa theo lô nhỏ (batch 500 hàng) dựa trên index `expires_at`.",
          en: "Enforce logical expiration on read (`expires_at > NOW()`) and run throttled background batch deletes via an `expires_at` index.",
        },
      },
    ],

    // 12. Failure Scenarios
    failureScenarios: [
      {
        id: "fs-pb-burst-spike",
        title: {
          vi: "Đột biến lưu lượng 3x khi một file log sự cố lan truyền",
          en: "3x Viral Traffic Surge on Public Incident Log",
        },
        description: {
          vi: "Nguồn tải tăng đột biến ở mốc 1.2s mô phỏng hàng trăm người mở cùng một paste vừa đăng trên diễn đàn.",
          en: "A traffic multiplier at 1.2s simulates hundreds of concurrent viewers opening a trending incident paste.",
        },
        expectedImpact: {
          vi: "Kiến trúc Baseline tắc nghẽn nặng tại SQL và timeout; kiến trúc có Cache/CDN giữ vững SLA độ trễ.",
          en: "The un-cached SQL baseline queues up and times out, while Cache/CDN variants absorb the spike smoothly.",
        },
        mitigationStrategy: {
          vi: "Kết hợp Redis Hot-Paste Cache / CDN ở lớp đọc và tăng concurrency hợp lý cho Paste Service.",
          en: "Pair Redis Hot-Paste Cache or Edge CDN read absorption with adequate Paste Service concurrency.",
        },
        faults: [
          {
            id: "fault-pb-burst",
            kind: "traffic_burst",
            targetSelector: { by: "node_kind", nodeKind: "client" },
            startAtMs: 1200,
            magnitude: 2.2,
          },
        ],
      },
      {
        id: "fs-pb-obj-slow",
        title: {
          vi: "Suy giảm tốc độ đọc Object Storage (Latency Spike 3x)",
          en: "Object Storage Tail Latency Spike (3x Slowdown)",
        },
        description: {
          vi: "Độ trễ Object Storage tăng gấp 3 lần tại 1.5s do nghẽn băng thông phân vùng lưu trữ.",
          en: "Object Storage response times jump 3x at 1.5s due to storage partition throttling.",
        },
        expectedImpact: {
          vi: "Chỉ các yêu cầu cache miss kích thước lớn mới chịu độ trễ cao; đa phần hot-paste vẫn phục vụ nhanh từ Redis/CDN.",
          en: "Only cold cache misses experience elevated latency while hot pastes continue hitting Redis/CDN in milliseconds.",
        },
        mitigationStrategy: {
          vi: "Giữ hot working set trong Redis/CDN và cấu hình timeout tách biệt cho blob stream.",
          en: "Keep hot working sets warm in Redis/CDN and bound blob fetch timeouts cleanly.",
        },
        faults: [
          {
            id: "fault-pb-obj-slow",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "object_storage" },
            startAtMs: 1500,
            magnitude: 3,
          },
        ],
      },
    ],

    // 13. Security Considerations
    securityConsiderations: [
      {
        id: "sec-pb-xss",
        threat: {
          vi: "Tấn công XSS qua nội dung HTML/JS thô (Stored Cross-Site Scripting)",
          en: "Stored XSS via Raw HTML/JavaScript Pastes",
        },
        impact: {
          vi: "Kẻ tấn công dán mã `<script>` rồi gửi link `/raw/{key}` khiến trình duyệt thực thi mã độc trên cùng origin.",
          en: "Malicious HTML/JS payloads served with `text/html` execute scripts under the application's origin.",
        },
        defense: {
          vi: "Phục vụ endpoint `/raw` với `Content-Type: text/plain; charset=utf-8`, header `X-Content-Type-Options: nosniff` và tách hẳn domain sandbox (ví dụ `usercontent`) cho nội dung người dùng.",
          en: "Serve `/raw` strictly with `Content-Type: text/plain; charset=utf-8`, `X-Content-Type-Options: nosniff`, and an isolated `usercontent` sandbox domain.",
        },
      },
      {
        id: "sec-pb-secrets",
        threat: {
          vi: "Rò rỉ khóa bí mật, token và thông tin nhạy cảm (Credential Leaks)",
          en: "Accidental Secret & Credential Exposure",
        },
        impact: {
          vi: "Người dùng vô tình dán file `.env` hoặc AWS key lên paste công khai dẫn đến bị bot quét khai thác.",
          en: "Users inadvertently paste `.env` secrets or API keys publicly, exposing them to automated scrapers.",
        },
        defense: {
          vi: "Chạy bộ quét regex entropy phát hiện token/private key trước khi xuất bản, mặc định chọn `unlisted` và hỗ trợ TTL ngắn.",
          en: "Run secret-scanning heuristics on submission, default to unlisted visibility, and promote short TTL defaults.",
        },
      },
      {
        id: "sec-pb-spam",
        threat: {
          vi: "Spam tạo hàng triệu paste rác làm cạn dung lượng Object Storage",
          en: "Automated Paste-Creation Storage Exhaustion",
        },
        impact: {
          vi: "Chi phí lưu trữ tăng vọt và tên miền bị lạm dụng chứa nội dung rác/SEO bẩn.",
          en: "Runaway storage billing and platform abuse for SEO spam or payload hosting.",
        },
        defense: {
          vi: "Áp dụng Rate Limit chặt tại API Gateway theo IP/tài khoản, giới hạn payload 10 MB và yêu cầu thử thách chống bot khi phát hiện bất thường.",
          en: "Enforce per-IP/account gateway rate limits, strict 10 MB payload caps, and step-up abuse challenges on anomalous write spikes.",
        },
      },
    ],

    // 14. Cost & Complexity
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Dung lượng Object Storage & băng thông egress: giảm 60-75% nhờ nén gzip trước khi lưu.",
          en: "Object Storage capacity & egress bandwidth: cut by 60-75% via transparent gzip compression on write.",
        },
        {
          vi: "Bộ nhớ Redis/CDN: tránh lưu các paste kích thước lớn (>256 KB) vào RAM để không đội chi phí bộ nhớ.",
          en: "Redis/CDN memory footprint: exclude oversized multi-MB pastes from RAM caching to control memory costs.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Phải xử lý dọn rác bất đồng bộ (orphan blob cleanup) khi bước tải lên Object Storage thành công nhưng bước ghi SQL bị lỗi.",
          en: "Must reconcile orphaned Object Storage blobs if the subsequent SQL metadata commit fails.",
        },
        {
          vi: "Vô hiệu hóa cả Redis lẫn Edge CDN khi có yêu cầu gỡ khẩn cấp (DMCA/leak secret).",
          en: "Coordinated purge across both Redis and Edge CDN is required for immediate secret-leak takedowns.",
        },
      ],
      sizingGuidance: {
        vi: "Luôn tách blob văn bản ra khỏi SQL ngay từ giai đoạn sớm nếu cho phép paste > 64 KB. Dùng Redis Hot-Paste Cache cho paste nhỏ và Object Storage + CDN cho paste lớn.",
        en: "Separate text blobs out of SQL early whenever pastes exceed 64 KB; pair Redis hot caching for small snippets with Object Storage + CDN for larger payloads.",
      },
      pricingAssumptionNote: {
        vi: "Ước tính USD/tháng tuân theo mô hình chi phí giáo dục nội bộ của SystemVerse để so sánh tương đối giữa các phương án.",
        en: "Monthly USD numbers reflect SystemVerse's educational unit cost model for relative architecture comparison only.",
      },
    },

    // 15. Practice Challenge
    practiceChallenge: {
      id: "ch-02-pastebin",
      title: {
        vi: "Thử thách: Giảm tải đọc Burst Hot-Paste & Khống chế Độ trễ p95",
        en: "Challenge: Offload Hot-Paste Burst Reads & Bound p95 Latency",
      },
      prompt: {
        vi: "Hệ thống Pastebin khởi đầu đang chứa toàn bộ văn bản trong một Primary SQL DB (4 kết nối), khiến mỗi đợt burst 220 RPS làm DB bão hòa 100% và độ trễ p95 vọt lên cao. Hãy tái cấu trúc để giữ tỷ lệ tải Primary DB <= 35%, độ trễ p95 <= 95 ms và mức bão hòa đỉnh <= 88%.",
        en: "The starter Pastebin stores every paste in a 4-connection Primary SQL DB, saturating the database at 100% during 220 RPS read bursts and spiking p95 latency. Refactor the topology to keep Primary DB load <= 35%, p95 latency <= 95 ms, and peak node utilization <= 88%.",
      },
      scenarioDescription: {
        vi: "Lưu lượng nền 90 RPS xen kẽ các đợt burst 220 RPS kéo dài 600ms mỗi 1.5 giây.",
        en: "90 RPS baseline traffic punctuated by 220 RPS viral read bursts lasting 600ms every 1.5 seconds.",
      },
      seed: 4202,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 90,
        burstRps: 220,
        burstEveryMs: 1500,
        burstDurationMs: 600,
        requestTimeoutMs: 4000,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        nodes: [
          {
            id: "client-readers",
            kind: "client",
            label: "Paste Readers",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 90,
              burstRps: 220,
              burstEveryMs: 1500,
              burstDurationMs: 600,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "gw-api",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 34, y: 50 },
            config: { maxConcurrency: 48, maxQueueDepth: 200, processingLatencyMs: 4 },
          },
          {
            id: "app-paste",
            kind: "app_server",
            label: "Paste Service",
            position: { x: 56, y: 50 },
            config: {
              maxConcurrency: 10,
              maxQueueDepth: 80,
              processingLatencyMs: 14,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
            },
          },
          {
            id: "db-paste-sql",
            kind: "sql_database",
            label: "Primary SQL DB",
            position: { x: 82, y: 50 },
            config: {
              maxConcurrency: 4,
              connectionPoolSize: 4,
              maxQueueDepth: 60,
              processingLatencyMs: 24,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              writeRatio: 0.1,
              writeLatencyMs: 32,
            },
          },
        ],
        connections: [
          { id: "e-client-gw", sourceId: "client-readers", targetId: "gw-api", baseLatencyMs: 3, protocol: "http" },
          { id: "e-gw-app", sourceId: "gw-api", targetId: "app-paste", baseLatencyMs: 2, protocol: "http" },
          { id: "e-app-db", sourceId: "app-paste", targetId: "db-paste-sql", baseLatencyMs: 3, weight: 1, protocol: "sql" },
        ],
      },
      optionalModules: [
        {
          id: "mod-object-storage",
          label: { vi: "Tách Blob sang Object Storage", en: "Offload Blobs to Object Storage" },
          description: {
            vi: "Thêm Object Storage (trọng số đọc 4:1) để Paste Service đọc nội dung văn bản từ kho blob thay vì truy vấn hết vào SQL.",
            en: "Adds Object Storage (weighted 4:1) so Paste Service fetches text blobs externally instead of overloading SQL.",
          },
          tradeOffNote: {
            vi: "Giảm mạnh tải SQL và chi phí lưu trữ dài hạn, nhưng độ trễ đọc blob trực tiếp từ Object Storage (~18 ms) cao hơn RAM.",
            en: "Drastically reduces SQL load and long-term storage cost, though raw Object Storage reads (~18 ms) are slower than RAM.",
          },
          addNodes: [
            {
              id: "obj-blobs",
              kind: "object_storage",
              label: "Object Storage",
              position: { x: 82, y: 74 },
              config: {
                maxConcurrency: 40,
                maxQueueDepth: 200,
                processingLatencyMs: 18,
                latencyDistribution: "lognormal",
                latencyJitterMs: 4,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            { id: "e-app-obj", sourceId: "app-paste", targetId: "obj-blobs", baseLatencyMs: 3, weight: 4, protocol: "http" },
          ],
          patchNodes: [
            {
              nodeId: "app-paste",
              configPatch: { strategy: "weighted_round_robin" },
            },
          ],
        },
        {
          id: "mod-redis-hotcache",
          label: { vi: "Thêm Redis Hot-Paste Cache", en: "Add Redis Hot-Paste Cache" },
          description: {
            vi: "Chèn Redis Cache (với Singleflight) trước tầng SQL để hấp thụ phần lớn lượt đọc lặp lại trong đợt burst.",
            en: "Inserts a Singleflight-enabled Redis Cache ahead of SQL to absorb repeated hot-paste lookups during bursts.",
          },
          tradeOffNote: {
            vi: "Hấp thụ burst đọc với độ trễ ~2 ms, nhưng cần RAM và cấu hình dung lượng/TTL đủ giữ working set.",
            en: "Absorbs read bursts at ~2 ms latency, requiring RAM capacity and sufficient TTL sizing.",
          },
          removeConnectionIds: ["e-app-db"],
          addNodes: [
            {
              id: "cache-hotpastes",
              kind: "cache",
              label: "Redis Hot-Paste Cache",
              position: { x: 69, y: 28 },
              config: {
                hitRate: 0.85,
                hitLatencyMs: 2,
                missLatencyMs: 8,
                capacity: 16,
                ttlMs: 1500,
                evictionPolicy: "lfu",
                writePolicy: "cache_aside",
                singleflightEnabled: true,
                keySpaceSize: 48,
                missTargetNodeId: "db-paste-sql",
              },
            },
          ],
          addConnections: [
            { id: "e-app-cache", sourceId: "app-paste", targetId: "cache-hotpastes", baseLatencyMs: 1, weight: 4, protocol: "cache" },
            { id: "e-cache-db", sourceId: "cache-hotpastes", targetId: "db-paste-sql", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
        {
          id: "mod-cdn-edge",
          label: { vi: "Thêm Edge CDN trước Gateway", en: "Add Edge CDN Before Gateway" },
          description: {
            vi: "Đặt Edge CDN phía trước API Gateway để phục vụ các paste công khai nổi tiếng ngay tại biên.",
            en: "Places an Edge CDN ahead of the API Gateway to serve trending public pastes directly at edge PoPs.",
          },
          tradeOffNote: {
            vi: "Chặn burst ngay ngoài biên trước khi chạm App Server, nhưng kém linh hoạt với paste riêng tư hoặc xóa khẩn cấp.",
            en: "Shields backend compute from edge bursts, though less suited for private pastes or instant global purges.",
          },
          removeConnectionIds: ["e-client-gw"],
          addNodes: [
            {
              id: "cdn-pastes",
              kind: "cdn",
              label: "Edge CDN",
              position: { x: 23, y: 50 },
              config: {
                hitRate: 0.8,
                hitLatencyMs: 3,
                missLatencyMs: 10,
                capacity: 40,
                ttlMs: 5000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                keySpaceSize: 48,
                missTargetNodeId: "gw-api",
              },
            },
          ],
          addConnections: [
            { id: "e-client-cdn", sourceId: "client-readers", targetId: "cdn-pastes", baseLatencyMs: 3, protocol: "http" },
            { id: "e-cdn-gw", sourceId: "cdn-pastes", targetId: "gw-api", baseLatencyMs: 3, protocol: "http" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-app-conc",
          label: { vi: "Concurrency của Paste Service", en: "Paste Service Max Concurrency" },
          description: {
            vi: "Số request Paste Service có thể xử lý song song trong đợt burst.",
            en: "Concurrent worker slots on the Paste Service during read bursts.",
          },
          controlType: "range",
          targetNodeId: "app-paste",
          configKey: "maxConcurrency",
          defaultValue: 10,
          min: 8,
          max: 32,
          step: 2,
        },
        {
          id: "lever-cache-capacity",
          label: { vi: "Dung lượng Hot-Paste Cache (keys)", en: "Hot-Paste Cache Capacity (keys)" },
          description: {
            vi: "Số lượng paste nóng giữ trong Redis Cache.",
            en: "Number of hot paste keys retained in Redis.",
          },
          controlType: "range",
          targetNodeId: "cache-hotpastes",
          configKey: "capacity",
          defaultValue: 16,
          min: 8,
          max: 96,
          step: 8,
        },
        {
          id: "lever-cache-ttl",
          label: { vi: "Redis Cache TTL (ms)", en: "Redis Cache TTL (ms)" },
          description: {
            vi: "Thời gian lưu giữ hot-paste trong Redis trước khi hết hạn.",
            en: "Duration hot pastes remain cached in Redis before expiration.",
          },
          controlType: "range",
          targetNodeId: "cache-hotpastes",
          configKey: "ttlMs",
          defaultValue: 1500,
          min: 500,
          max: 8000,
          step: 500,
          unit: "ms",
        },
      ],
      criteria: {
        minSettledRequests: 350,
        maxPrimaryDbLoadRatio: 0.35,
        maxP95LatencyMs: 95,
        maxErrorRate: 0.02,
        maxPeakNodeUtilization: 0.88,
      },
      verifiedSolutions: [
        {
          id: "sol-pb-cache-obj",
          name: {
            vi: "Hướng 1: Object Storage + Redis Hot-Paste Cache + Tăng Concurrency",
            en: "Approach A: Object Storage + Redis Hot-Paste Cache + Concurrency",
          },
          summary: {
            vi: "Tách blob sang Object Storage đồng thời dùng Redis Hot-Paste Cache (capacity 64, TTL 5000ms) và tăng App Concurrency lên 20.",
            en: "Offload blobs to Object Storage while pairing Redis Hot-Paste Cache (capacity 64, TTL 5000ms) with 20 App worker slots.",
          },
          tradeOffAnalysis: {
            vi: "Kiểm soát hoàn toàn việc thu hồi cache (purge ngay trong Redis khi xóa paste riêng tư), đồng thời giữ độ trễ p95 cực thấp ở origin.",
            en: "Retains instant Redis invalidation control for private or deleted pastes while keeping origin p95 latency low.",
          },
          activeModuleIds: ["mod-object-storage", "mod-redis-hotcache"],
          leverValues: {
            "lever-app-conc": 20,
            "lever-cache-capacity": 64,
            "lever-cache-ttl": 5000,
          },
        },
        {
          id: "sol-pb-cdn-obj",
          name: {
            vi: "Hướng 2: Edge CDN + Object Storage (Không cần Redis)",
            en: "Approach B: Edge CDN + Object Storage (Edge Offload)",
          },
          summary: {
            vi: "Đặt Edge CDN trước Gateway để chặn burst ngay tại biên, phần miss đi qua Paste Service (conc 18) chia tải 4:1 sang Object Storage.",
            en: "Deploy Edge CDN ahead of Gateway to absorb viral bursts at PoPs, routing misses through Paste Service (conc 18) 4:1 into Object Storage.",
          },
          tradeOffAnalysis: {
            vi: "Giảm tải cho cả Gateway lẫn Paste Service ngoài biên, không cần duy trì cụm Redis riêng, nhưng khó xóa tức thì trên CDN cho nội dung nhạy cảm.",
            en: "Shields Gateway and Paste Service at the edge without operating Redis, trading slower global CDN purge on takedowns.",
          },
          activeModuleIds: ["mod-object-storage", "mod-cdn-edge"],
          leverValues: {
            "lever-app-conc": 18,
            "lever-cache-capacity": 16,
            "lever-cache-ttl": 1500,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Tách blob khỏi SQL sang Object Storage giải phóng nút thắt cơ sở dữ liệu; sau đó bạn có thể chọn Redis Cache (kiểm soát purge chính xác) hoặc Edge CDN (chặn burst ngay tại biên) tùy theo mức độ công khai/riêng tư của paste.",
        en: "Splitting blobs into Object Storage relieves SQL contention; from there, choose Redis Cache for instant private invalidation or Edge CDN for global public burst absorption.",
      },
    },

    // 16. Quiz
    quiz: [
      {
        id: "q-02-blob-split",
        question: {
          vi: "Tại sao không nên lưu các đoạn văn bản dài hàng MB trực tiếp trong cột `TEXT` của bảng metadata SQL?",
          en: "Why should multi-megabyte paste text payloads be stored in Object Storage rather than inside the SQL metadata table?",
        },
        conceptTag: "object-storage-and-multipart-upload",
        options: [
          {
            id: "a",
            text: { vi: "Blob lớn làm phình kích thước bảng, chiếm dụng buffer pool RAM của DB và làm chậm sao lưu/truy vấn chỉ mục", en: "Large blobs bloat table pages, evict hot indexes from the DB buffer pool, and slow backups" },
          },
          {
            id: "b",
            text: { vi: "SQL không hỗ trợ lưu chuỗi ký tự UTF-8", en: "SQL databases cannot store UTF-8 text" },
            whyWrong: {
              vi: "SQL hỗ trợ UTF-8 hoàn chỉnh; vấn đề là hiệu năng I/O, bộ nhớ đệm và chi phí lưu trữ.",
              en: "Relational databases support UTF-8 natively; the issue is buffer-pool pollution and storage cost.",
            },
          },
          {
            id: "c",
            text: { vi: "Object Storage hỗ trợ giao dịch ACID đa bảng tốt hơn SQL", en: "Object Storage provides stronger multi-table ACID transactions than SQL" },
            whyWrong: {
              vi: "Object Storage chỉ đảm bảo thao tác nguyên tử trên từng object đơn lẻ, không hỗ trợ JOIN hay ACID đa bảng.",
              en: "Object Storage guarantees single-object atomicity, not multi-table ACID transactions.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Giữ bảng SQL gọn (~200 byte/row) giúp chỉ mục nằm trọn trong RAM, còn Object Storage tối ưu chi phí cho các tệp blob lớn đọc/ghi tuần tự.",
          en: "Keeping SQL rows compact (~200B) keeps indexes resident in RAM while Object Storage stores large blobs cheaply.",
        },
      },
      {
        id: "q-02-ttl-read",
        question: {
          vi: "Nếu một paste đã quá `expires_at` nhưng tiến trình dọn nền (sweeper) chưa kịp xóa bản ghi, tầng API phải xử lý thế nào?",
          en: "If a paste passes its `expires_at` timestamp before the background sweeper deletes it, how must the read API behave?",
        },
        conceptTag: "ttl-and-cache-invalidation",
        options: [
          {
            id: "a",
            text: { vi: "Kiểm tra điều kiện `expires_at > NOW()` lúc đọc và trả về 404/410 ngay lập tức", en: "Check `expires_at > NOW()` on read and return 404/410 immediately" },
          },
          {
            id: "b",
            text: { vi: "Vẫn trả về nội dung bình thường cho tới khi cron job chạy xong", en: "Continue serving the expired content until the next cron job completes" },
            whyWrong: {
              vi: "Điều này vi phạm cam kết hết hạn TTL với người dùng, đặc biệt nếu paste chứa dữ liệu nhạy cảm.",
              en: "Serving expired pastes violates user TTL guarantees, risking unintended exposure.",
            },
          },
          {
            id: "c",
            text: { vi: "Chạy `VACUUM FULL` trên toàn bộ database ngay trong HTTP request", en: "Trigger a synchronous `VACUUM FULL` inside the HTTP GET handler" },
            whyWrong: {
              vi: "`VACUUM FULL` khóa độc quyền bảng và làm sập toàn bộ truy vấn đọc/ghi khác.",
              en: "`VACUUM FULL` acquires exclusive table locks and stalls all concurrent traffic.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Hết hạn logic (logical expiration) lúc đọc đảm bảo tính đúng đắn tức thì, tách biệt khỏi công việc thu hồi dung lượng vật lý (physical reclamation) chạy nền.",
          en: "Enforcing logical expiration on read guarantees immediate correctness, decoupled from asynchronous physical reclamation.",
        },
      },
      {
        id: "q-02-xss",
        question: {
          vi: "Biện pháp quan trọng nhất để ngăn lỗi Stored XSS khi người dùng tải về `/raw/{pasteKey}` chứa mã HTML/JavaScript?",
          en: "What is the primary defense against Stored XSS when serving user-submitted HTML/JS via `/raw/{pasteKey}`?",
        },
        conceptTag: "rate-limiting",
        options: [
          {
            id: "a",
            text: { vi: "Ép `Content-Type: text/plain`, `X-Content-Type-Options: nosniff` và phục vụ từ domain cô lập (sandbox domain)", en: "Enforce `Content-Type: text/plain`, `X-Content-Type-Options: nosniff`, and serve from an isolated sandbox domain" },
          },
          {
            id: "b",
            text: { vi: "Dùng Redis LFU thay cho LRU", en: "Switch Redis eviction from LRU to LFU" },
            whyWrong: {
              vi: "Thuật toán eviction chỉ quản lý bộ nhớ cache, không liên quan tới bảo mật XSS trên trình duyệt.",
              en: "Eviction policies manage cache memory, not browser script execution security.",
            },
          },
          {
            id: "c",
            text: { vi: "Tăng kích thước connection pool của SQL Database", en: "Increase the SQL Database connection pool size" },
            whyWrong: {
              vi: "Connection pool chỉ tăng khả năng xử lý đồng thời chứ không vô hiệu hóa mã độc HTML/JS.",
              en: "Connection pooling scales concurrency; it does not sanitize or isolate browser execution.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Đặt `text/plain` + `nosniff` ngăn trình duyệt tự suy đoán MIME type thành HTML, và domain riêng cô lập cookie/session khỏi ứng dụng chính.",
          en: "`text/plain` + `nosniff` disables browser MIME sniffing while an isolated origin prevents access to main-site cookies.",
        },
      },
      {
        id: "q-02-cache-size",
        question: {
          vi: "Khi chọn đối tượng để đưa vào Redis Hot-Paste Cache, chính sách nào giúp tối ưu hiệu quả RAM nhất?",
          en: "Which caching admission policy maximizes Redis RAM efficiency for a Pastebin workload?",
        },
        conceptTag: "cache-aside",
        options: [
          {
            id: "a",
            text: { vi: "Chỉ cache trong Redis các paste nóng có kích thước nhỏ/vừa (ví dụ <= 256 KB); paste nhiều MB giao cho CDN/Object Storage", en: "Admit only hot small/medium pastes (e.g. <= 256 KB) into Redis; serve multi-MB blobs via CDN or Object Storage" },
          },
          {
            id: "b",
            text: { vi: "Luôn nạp trước toàn bộ 100% paste mới tạo vào Redis với TTL vô hạn", en: "Pre-warm 100% of newly created pastes into Redis with infinite TTL" },
            whyWrong: {
              vi: "Phần lớn paste mới ít được đọc lại hoặc chỉ đọc vài lần; cache mọi paste không TTL sẽ làm tràn RAM rất nhanh.",
              en: "Most new pastes see few reads; caching everything forever quickly exhausts Redis RAM.",
            },
          },
          {
            id: "c",
            text: { vi: "Chỉ cache paste có kích thước từ 5 MB trở lên", en: "Only cache pastes larger than 5 MB" },
            whyWrong: {
              vi: "Một vài paste 10 MB sẽ đẩy hàng nghìn paste nhỏ nóng ra khỏi bộ nhớ Redis.",
              en: "A handful of 10 MB blobs will evict thousands of hot small snippets from Redis.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Giới hạn kích thước item tối đa (slab/size cap) bảo vệ tỷ lệ hit của hàng trăm nghìn paste nhỏ phổ biến.",
          en: "Enforcing a max-object size cap prevents rare multi-MB blobs from thrashing the cache for thousands of hot small pastes.",
        },
      },
      {
        id: "q-02-orphan",
        question: {
          vi: "Trong quy trình ghi 2 bước (tải blob lên Object Storage trước, commit metadata SQL sau), điều gì xảy ra nếu bước commit SQL bị lỗi?",
          en: "In a two-step write (upload blob to Object Storage first, then commit SQL metadata), what occurs if the SQL commit fails?",
        },
        conceptTag: "object-storage-and-multipart-upload",
        options: [
          {
            id: "a",
            text: { vi: "Phát sinh blob mồ côi (orphan blob) không ai trỏ tới trên Object Storage, cần tiến trình dọn rác hoặc retry xóa bù", en: "An unreferenced orphan blob remains in Object Storage, requiring compensating delete or lifecycle cleanup" },
          },
          {
            id: "b",
            text: { vi: "Object Storage tự động rollback transaction của PostgreSQL", en: "Object Storage automatically rolls back PostgreSQL transactions via 2PC" },
            whyWrong: {
              vi: "Object Storage không tham gia giao dịch XA/2PC với SQL database.",
              en: "S3-style Object Storage does not participate in distributed 2PC/XA transactions with SQL.",
            },
          },
          {
            id: "c",
            text: { vi: "Người dùng vẫn truy cập được paste bình thường qua SQL", en: "Users can still query the paste via SQL metadata" },
            whyWrong: {
              vi: "Commit SQL đã thất bại nên không có hàng metadata nào được lưu để tra cứu.",
              en: "Because the SQL commit failed, no metadata row exists to resolve the paste URL.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Tải blob lên trước đảm bảo không bao giờ có liên kết hỏng (dangling SQL pointer), và các blob mồ côi hiếm gặp được dọn sạch bằng best-effort delete hoặc bucket lifecycle rule.",
          en: "Uploading blobs first avoids dangling SQL pointers; rare orphaned blobs are cleaned up via compensating deletes or bucket lifecycle rules.",
        },
      },
    ],

    // 17. References
    references: [
      {
        id: "ref-s3-lifecycle",
        title: "Object Lifecycle Management & Expiring Objects",
        source: "Cloud Object Storage Best Practices",
        url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html",
        kind: "documentation",
        note: {
          vi: "Mẫu thiết kế tách metadata khỏi blob và cấu hình vòng đời tự động hết hạn cho đối tượng lưu trữ.",
          en: "Standard reference for decoupling blob lifecycle expiration from application-level metadata rows.",
        },
      },
      {
        id: "ref-owasp-xss",
        title: "OWASP Cross-Site Scripting Prevention & MIME Sniffing Headers",
        source: "OWASP Cheat Sheet Series",
        url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html",
        kind: "spec",
        note: {
          vi: "Hướng dẫn cô lập nội dung thô do người dùng tải lên bằng `text/plain`, `nosniff` và domain riêng.",
          en: "Security guidance on safely serving user-generated text with `nosniff` and isolated origins.",
        },
      },
      {
        id: "ref-redis-eviction",
        title: "Redis Key Eviction Policies (LRU vs LFU)",
        source: "Redis Documentation",
        url: "https://redis.io/docs/latest/develop/reference/eviction/",
        kind: "documentation",
        note: {
          vi: "So sánh chiến lược giữ hot-key theo tần suất (LFU) so với thời gian truy cập gần nhất (LRU).",
          en: "Explains LFU vs LRU cache eviction behavior under skewed hot-key read bursts.",
        },
      },
    ],

    // 18. Limitations
    limitations: {
      assumptions: [
        {
          vi: "Lưu lượng burst trong mô phỏng (90 RPS nền / 220 RPS đỉnh) tỷ lệ hóa tương ứng để quan sát sự bão hòa hàng đợi trên pool 4-10 kết nối trong 4.5 giây.",
          en: "Burst traffic (90 RPS baseline / 220 RPS burst) is proportionally scaled so queue saturation on 4-10 slot pools is clearly observable within 4.5 seconds.",
        },
        {
          vi: "Mỗi request trong mô hình đại diện cho thao tác đọc/ghi văn bản trung bình; chưa mô phỏng riêng truyền tải streaming chunk cho tệp 10 MB.",
          en: "Each simulated request models an average paste read/write operation rather than byte-level chunk streaming for 10 MB payloads.",
        },
        {
          vi: "Việc tách tỷ lệ đọc 4:1 giữa Object Storage và Metadata DB được mô phỏng qua định tuyến `weighted_round_robin`.",
          en: "The 4:1 blob-to-metadata access split is modeled via `weighted_round_robin` edge weights.",
        },
      ],
      limitations: [
        {
          vi: "Tiến trình dọn nền xóa vật lý blob quá hạn TTL không được chạy như một worker riêng trong sơ đồ thử thách đọc burst.",
          en: "Background TTL garbage-collection sweeps are discussed analytically and omitted from the burst-read challenge topology.",
        },
        {
          vi: "Chưa mô phỏng bộ lọc kiểm duyệt nội dung độc hại hoặc nén gzip theo từng CPU core.",
          en: "Content moderation pipelines and per-core gzip compression CPU overhead are abstracted into node latency.",
        },
        {
          vi: "Chi phí mô hình hóa USD/tháng chỉ dùng để so sánh kiến trúc trong phạm vi giáo dục.",
          en: "Modeled monthly USD estimates are strictly for relative educational comparison.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ giáo dục của SystemVerse nhằm minh họa tách metadata/blob và caching; tài liệu này KHÔNG đưa ra khẳng định nào về kiến trúc nội bộ của Pastebin.com, GitHub Gist hay bất kỳ dịch vụ cụ thể nào.",
        en: "This is an educational reference architecture authored by SystemVerse to teach metadata/blob separation and burst caching; it makes NO claims about the internal implementation of Pastebin.com, GitHub Gist, or any named company.",
      },
    },
  },

  // =========================================================================
  // CASE STUDY 3: DISTRIBUTED RATE LIMITING SERVICE
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-03-distributed-rate-limiting-service",
    number: 3,
    slug: "distributed-rate-limiting-service",
    category: "web-scale",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    title: {
      vi: "Dịch vụ Rate Limiting Phân tán",
      en: "Distributed Rate Limiting Service",
    },
    subtitle: {
      vi: "Token Bucket vs Sliding Window, đồng bộ Redis và đánh đổi fail-open/fail-closed.",
      en: "Token bucket vs sliding window, distributed Redis coordination, and fail-open vs fail-closed.",
    },
    summary: {
      vi: "Thiết kế dịch vụ giới hạn tốc độ phân tán tại tầng API Gateway để bảo vệ các dịch vụ lõi (origin) khỏi đột biến lưu lượng 3x và bot tấn công, cân bằng giữa độ chính xác đếm phân tán trên Redis, độ trễ kiểm tra < 2 ms và chiến lược fail-open khi kho trạng thái gặp sự cố.",
      en: "Design a distributed rate limiting layer at the API Gateway to shield downstream origin services from 3x traffic spikes and abusive bursts, balancing atomic Redis coordination, sub-2 ms check latency, and fail-open vs fail-closed resilience.",
    },
    tags: ["rate-limiting", "token-bucket", "redis", "load-shedding"],
    relatedLessonSlugs: [
      "rate-limiting",
      "token-bucket",
      "leaky-bucket",
      "api-security-and-rate-limiting",
      "backpressure-and-load-shedding",
    ],
    defaultSeed: 4203,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 80,
      burstRps: 240,
      burstEveryMs: 1500,
      burstDurationMs: 700,
      requestTimeoutMs: 3500,
    },

    // 1. Problem Statement
    problemStatement: {
      vi: "Một nền tảng API đa người thuê (multi-tenant) phục vụ nhiều cụm API Gateway song song cần ngăn chặn một vài khách hàng hoặc đợt bot tấn công làm cạn kiệt tài nguyên của các dịch vụ lõi phía sau (database, thanh toán, xử lý AI). Nếu đếm hạn mức cục bộ trong bộ nhớ từng Gateway, kẻ tấn công chỉ cần gửi phân tán qua 10 Gateway để vượt ngưỡng gấp 10 lần. Ngược lại, nếu đồng bộ chặt chẽ lên một máy chủ trạng thái trung tâm cho từng request, chính bộ đếm đó lại có nguy cơ trở thành nút thắt cổ chai hoặc điểm lỗi đơn (SPOF).",
      en: "A multi-tenant API platform fronted by horizontally scaled API Gateways must stop noisy neighbors or traffic spikes from exhausting downstream origin services and databases. Counting quotas strictly in local gateway memory lets clients multiply their quota across N nodes, whereas naively synchronizing every single request against a centralized counter risks turning the rate limiter itself into a latency bottleneck or single point of failure.",
    },

    // 2. Functional Requirements
    functionalRequirements: [
      {
        vi: "Áp dụng luật giới hạn linh hoạt theo định danh (API Key, User ID, IP, hoặc Route) với các thuật toán Token Bucket, Sliding Window và Leaky Bucket.",
        en: "Enforce configurable quota rules keyed by API Key, User ID, IP, or Route using Token Bucket, Sliding Window, or Leaky Bucket algorithms.",
      },
      {
        vi: "Trả về mã HTTP 429 Too Many Requests kèm bộ header chuẩn (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`) khi vượt ngưỡng.",
        en: "Reject excess requests with HTTP 429 Too Many Requests and standard headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`).",
      },
      {
        vi: "Cho phép cấu hình hành vi dự phòng khi kho trạng thái Redis gián đoạn: Fail-Open (cho qua để giữ dịch vụ) hoặc Fail-Closed (chặn bảo vệ lõi).",
        en: "Support per-route fallback policies during Redis state outages: Fail-Open (prioritize availability) vs Fail-Closed (strictly protect origin).",
      },
      {
        vi: "Hỗ trợ cập nhật nóng (hot-reload) cấu hình hạn mức từ Control Plane mà không cần khởi động lại Gateway.",
        en: "Hot-reload quota rules from a Control Plane without restarting live API Gateway instances.",
      },
    ],

    // 3. Non-Functional Requirements
    nonFunctionalRequirements: [
      {
        vi: "Chi phí độ trễ kiểm tra cực thấp: thêm <= 2-5 ms ở mức p99 trên đường đi của mọi API request.",
        en: "Ultra-low check overhead: add <= 2-5 ms p99 latency on the hot API request path.",
      },
      {
        vi: "Thao tác đọc-kiểm-tra-trừ token phải nguyên tử (atomic) để tránh race condition khi nhiều request cùng tới trong một mili-giây.",
        en: "Quota check-and-decrement must execute atomically to prevent race conditions under concurrent arrivals.",
      },
      {
        vi: "Khả năng bảo vệ origin: ngay cả khi tải tăng đột biến 3x, độ sử dụng tài nguyên của Origin App không được bão hòa quá 85% và độ sâu hàng đợi luôn được kiểm soát.",
        en: "Origin protection: even under 3x traffic bursts, downstream origin utilization must stay <= 85% with bounded queue depth.",
      },
      {
        vi: "Khả năng chịu lỗi cao: nếu bộ đếm phân tán sập, hệ thống không được kéo theo hiệu ứng domino làm treo toàn bộ API Gateway.",
        en: "High resilience: state-store unavailability must never hang Gateway threads or cause cascading outages.",
      },
    ],

    // 4. Traffic Assumptions
    trafficAssumptions: [
      {
        id: "ta-rl-steady",
        metric: { vi: "Lưu lượng API nền", en: "Baseline API Traffic" },
        value: "50,000 req/s (cluster-wide)",
        rationale: {
          vi: "Mỗi API request đều đi qua lớp kiểm tra hạn mức trước khi chuyển vào service xử lý nghiệp vụ.",
          en: "Every inbound API request passes through the rate-limit check before entering downstream business logic.",
        },
      },
      {
        id: "ta-rl-spike",
        metric: { vi: "Đột biến tải (Burst / Bot Spike)", en: "Traffic / Bot Spike Factor" },
        value: "3x baseline (150,000 req/s burst)",
        rationale: {
          vi: "Các đợt cron đồng loạt của khách hàng hoặc tấn công credential stuffing tạo xung tải ngắn hạn gấp 3 lần.",
          en: "Synchronized client cron jobs or abusive scrapers produce sharp 3x short-duration traffic bursts.",
        },
      },
      {
        id: "ta-rl-active-keys",
        metric: { vi: "Số định danh hoạt động đồng thời", en: "Active Rate-Limit Keys" },
        value: "5,000,000 active keys",
        rationale: {
          vi: "Gồm tổng hợp IP, API key và cặp (tenant, endpoint) trong cửa sổ hiện tại.",
          en: "Covers concurrent IPs, tenant API keys, and per-route composite buckets in active windows.",
        },
      },
      {
        id: "ta-rl-overhead",
        metric: { vi: "Ngân sách độ trễ kiểm tra hạn mức", en: "Rate-Limit Check Latency Budget" },
        value: "< 2 ms p99",
        rationale: {
          vi: "Lớp bảo vệ không được làm chậm đáng kể các request hợp lệ.",
          en: "Quota enforcement must remain nearly invisible to compliant, within-quota traffic.",
        },
      },
    ],

    // 5. Capacity Estimation
    capacityEstimation: [
      {
        id: "cap-rl-redis-mem",
        category: "memory",
        label: { vi: "RAM Redis cho 5M Token Buckets", en: "Redis Memory for 5M Token Buckets" },
        formula: "5,000,000 keys × ~120 bytes (key + tokens + timestamp + overhead)",
        result: "~600 MB active state (~2 GB with cluster overhead)",
        note: {
          vi: "Token Bucket chỉ cần lưu 2 số (số token còn lại + timestamp nạp cuối) nên tiết kiệm RAM gấp nhiều lần Sliding Window Log.",
          en: "Token Bucket stores only two numbers (tokens + last_refill_ts), consuming far less RAM than per-request Sliding Window logs.",
        },
      },
      {
        id: "cap-rl-ops",
        category: "qps",
        label: { vi: "Thông lượng lệnh Redis (Lua Script)", en: "Redis Command Throughput (Lua Atomic)" },
        formula: "150,000 peak req/s × 1 EVALSHA call",
        result: "150k atomic ops/sec (3-6 Redis shards)",
        note: {
          vi: "Dùng Lua script `EVALSHA` gộp đọc-tính-ghi thành 1 round-trip thay vì 3 lệnh `GET` + `SET` tách rời.",
          en: "Executing a cached Lua `EVALSHA` script collapses read-compute-write into one atomic network round-trip.",
        },
      },
      {
        id: "cap-rl-local-batch",
        category: "bandwidth",
        label: { vi: "Giảm RPC nhờ Local Batch Sync", en: "RPC Reduction via Local Batching" },
        formula: "Sync every 100ms or 50 tokens per Gateway node",
        result: "Up to 90% fewer Redis round-trips",
        note: {
          vi: "Đánh đổi một phần độ chính xác tuyệt đối (eventual quota accuracy) để đổi lấy hiệu năng cực cao và khả năng chịu lỗi.",
          en: "Trades a small bounded over-admission window for dramatic Redis RPC savings and sub-millisecond local checks.",
        },
      },
      {
        id: "cap-rl-rules",
        category: "storage",
        label: { vi: "Dung lượng bảng luật hạn mức (Rules)", en: "Quota Rule Configuration Size" },
        formula: "100,000 tenant rules × 512 bytes",
        result: "~50 MB (cached in local Gateway memory)",
        note: {
          vi: "Tất cả Gateway nạp sẵn bảng luật vào RAM cục bộ và lắng nghe pub/sub cập nhật.",
          en: "All Gateway nodes cache quota rule definitions in local memory via pub/sub invalidation.",
        },
      },
    ],

    // 6. API Design
    apiDesign: [
      {
        id: "api-rl-check",
        method: "POST",
        path: "/internal/v1/ratelimit/check",
        summary: {
          vi: "Kiểm tra và tiêu thụ token (dùng khi tách thành sidecar/gRPC service riêng ngoài Gateway).",
          en: "Check and consume quota tokens (used when deployed as an external gRPC/sidecar limiter).",
        },
        requestSummary: '{ "key": "tenant:42:/v1/orders", "tokens": 1, "ruleId": "tier_pro" }',
        responseSummary:
          '200 OK { "allowed": true, "remaining": 87, "resetAfterMs": 420 } | { "allowed": false, "retryAfterMs": 180 }',
        idempotencyOrAuthNote: {
          vi: "Giao tiếp nội bộ mTLS qua gRPC; không lũy đẳng tự nhiên vì mỗi lần gọi trừ 1 token (trừ phi kiểm tra `dryRun`).",
          en: "Internal mTLS gRPC endpoint; non-idempotent because each admitted call consumes a token unless `dryRun` is set.",
        },
      },
      {
        id: "api-rl-rules-put",
        method: "PUT",
        path: "/admin/v1/ratelimit/rules/{ruleId}",
        summary: {
          vi: "Cập nhật chính sách thuật toán, sức chứa burst và tốc độ nạp lại cho một tier/route.",
          en: "Update algorithm strategy, burst capacity, and refill rate for a tenant tier or route.",
        },
        requestSummary:
          '{ "strategy": "token_bucket", "capacity": 120, "refillPerSec": 100, "failureMode": "fail_open" }',
        responseSummary: '200 OK { "ruleId": "tier_pro", "version": 14, "propagatedAt": "..." }',
        idempotencyOrAuthNote: {
          vi: "Lũy đẳng theo `ruleId` + `version`; yêu cầu quyền Admin RBAC và kiểm duyệt phạm vi an toàn trước khi phát hành.",
          en: "Idempotent by `ruleId` and version; protected by Admin RBAC and bounds validation before Control Plane broadcast.",
        },
      },
      {
        id: "api-rl-gateway-resp",
        method: "GET",
        path: "/api/v1/resource (Standard Client Response)",
        summary: {
          vi: "Phản hồi chuẩn cho client khi đi qua API Gateway có bật Rate Limiter.",
          en: "Standard client-facing HTTP response headers emitted by the rate-limited API Gateway.",
        },
        requestSummary: "Authorization: Bearer <token>",
        responseSummary:
          "429 Too Many Requests (Headers: X-RateLimit-Limit: 100, X-RateLimit-Remaining: 0, Retry-After: 1)",
        idempotencyOrAuthNote: {
          vi: "Trả kèm `Retry-After` rõ ràng để client SDK áp dụng Exponential Backoff + Jitter thay vì lặp vòng tức thì.",
          en: "Includes explicit `Retry-After` guidance so client SDKs back off with jitter instead of tight retry loops.",
        },
      },
    ],

    // 7. Data Model
    dataModel: [
      {
        id: "dm-rl-rules",
        name: "rate_limit_rules",
        storageEngine: "PostgreSQL (Control Plane Source of Truth)",
        partitionOrIndexKey: "PRIMARY KEY (rule_id), INDEX (route_pattern, tier)",
        fields: [
          { name: "rule_id", type: "VARCHAR(64)", constraint: "PRIMARY KEY" },
          { name: "strategy", type: "VARCHAR(24)", constraint: "token_bucket | sliding_window | leaky_bucket" },
          { name: "capacity", type: "INT", constraint: "NOT NULL, > 0" },
          { name: "refill_per_sec", type: "INT", constraint: "NOT NULL, > 0" },
          { name: "failure_mode", type: "VARCHAR(16)", constraint: "fail_open | fail_closed" },
        ],
        accessPattern: {
          vi: "Đọc cực ít (chỉ khi khởi động hoặc nhận thông báo thay đổi luật), ghi ít bởi đội vận hành hoặc hệ thống billing.",
          en: "Infrequently written by operators/billing; cached locally inside every Gateway process.",
        },
      },
      {
        id: "dm-rl-buckets",
        name: "bucket:{tenant}:{route}",
        storageEngine: "Redis Cluster (In-Memory Hash + Lua Atomic)",
        partitionOrIndexKey: "Hash slot by {tenant}:{route}",
        fields: [
          { name: "tokens", type: "FLOAT64", constraint: "CURRENT AVAILABLE TOKENS" },
          { name: "last_refill_ms", type: "INT64", constraint: "MONOTONIC MILLISECOND TS" },
          { name: "ttl_ms", type: "INT64", constraint: "AUTO-EXPIRE IDLE KEYS" },
        ],
        accessPattern: {
          vi: "Mỗi API request thực thi 1 Lua script đọc `tokens` + `last_refill_ms`, cộng phần token nạp thêm theo thời gian trôi qua, trừ 1 nếu >= 1 và đặt TTL tự dọn.",
          en: "Every request invokes an atomic Lua script that refills tokens elapsed since `last_refill_ms`, decrements if >= 1, and refreshes idle TTL.",
        },
      },
    ],

    // 8. Baseline Architecture
    baselineArchitecture: {
      id: "var-rl-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Cơ bản (Gateway Không Bảo vệ -> Origin App Đơn)",
        en: "Baseline (Unprotected Gateway -> Single Origin App)",
      },
      summary: {
        vi: "API Gateway chuyển tiếp toàn bộ lưu lượng thẳng xuống một Origin App Server sức chứa hữu hạn mà không có Rate Limiting hay Load Shedding.",
        en: "API Gateway forwards all inbound traffic straight to a bounded Origin App Server without rate limiting or load shedding.",
      },
      architecturalHighlights: [
        {
          vi: "Không có chi phí độ trễ kiểm tra hạn mức ở trạng thái lưu lượng bình thường.",
          en: "Zero quota-evaluation overhead during normal, uncontested traffic periods.",
        },
        {
          vi: "Tất cả request hợp lệ lẫn đột biến đều đi thẳng xuống tầng xử lý nghiệp vụ.",
          en: "Every request passes straight through to application compute without rejection rules.",
        },
      ],
      tradeOffSummary: {
        vi: "Khi xảy ra đợt burst 3x (240 RPS), Origin App tràn hàng đợi ngay lập tức, bão hòa 100% và gây chậm/lỗi dây chuyền cho toàn bộ người dùng.",
        en: "Under 3x burst spikes (240 RPS), the Origin App overflows its queue immediately, hitting 100% saturation and degrading all callers.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "rl-base-client",
            kind: "client",
            label: "API Tenants (3x Burst)",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 80,
              burstRps: 240,
              burstEveryMs: 1500,
              burstDurationMs: 700,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "rl-base-gw",
            kind: "api_gateway",
            label: "Unprotected Gateway",
            position: { x: 36, y: 50 },
            config: { maxConcurrency: 48, maxQueueDepth: 200, processingLatencyMs: 4 },
          },
          {
            id: "rl-base-app",
            kind: "app_server",
            label: "Origin App Server",
            position: { x: 60, y: 50 },
            config: {
              maxConcurrency: 4,
              maxQueueDepth: 16,
              processingLatencyMs: 28,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
            },
          },
          {
            id: "rl-base-db",
            kind: "sql_database",
            label: "Origin SQL DB",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 12,
              connectionPoolSize: 12,
              maxQueueDepth: 80,
              processingLatencyMs: 10,
              writeRatio: 0.2,
              writeLatencyMs: 16,
            },
          },
        ],
        connections: [
          { id: "e-rl-b1", sourceId: "rl-base-client", targetId: "rl-base-gw", baseLatencyMs: 3, protocol: "http" },
          { id: "e-rl-b2", sourceId: "rl-base-gw", targetId: "rl-base-app", baseLatencyMs: 2, protocol: "http" },
          { id: "e-rl-b3", sourceId: "rl-base-app", targetId: "rl-base-db", baseLatencyMs: 2, protocol: "sql" },
        ],
      },
    },

    // 9. Scaled Architecture
    scaledArchitecture: {
      id: "var-rl-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng (Gateway + Distributed Token Bucket + 2× Origin App)",
        en: "Scaled (Gateway + Distributed Token Bucket + 2x Origin App)",
      },
      summary: {
        vi: "Đặt Rate Limiter Token Bucket phân tán tại tầng biên để cắt phần lưu lượng burst vượt ngưỡng trước khi vào 2 Origin App Server.",
        en: "Enforces Token Bucket rate limiting at the edge tier to shave excess burst spikes ahead of two horizontally scaled Origin App Servers.",
      },
      architecturalHighlights: [
        {
          vi: "Rate Limiter Token Bucket cho phép burst ngắn hạn có kiểm soát (`capacity`) và giữ tốc độ trung bình (`refillPerSec`) trong ngưỡng an toàn của Origin.",
          en: "Token Bucket permits bounded short bursts (`capacity`) while capping steady admission (`refillPerSec`) within safe origin headroom.",
        },
        {
          vi: "2 Origin App Server sau tầng Gateway giúp tăng gấp đôi năng lực xử lý thực tế và loại bỏ SPOF.",
          en: "Dual Origin App Servers double compute headroom and remove single-instance compute SPOFs.",
        },
      ],
      tradeOffSummary: {
        vi: "Các request vượt ngưỡng trong đợt burst bị từ chối nhanh (HTTP 429) thay vì xếp hàng chờ đợi; cần thiết kế client retry kèm `Retry-After` hợp lý.",
        en: "Excess burst requests receive fast HTTP 429 rejections instead of queuing indefinitely, requiring well-behaved client `Retry-After` backoff.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "rl-sc-client",
            kind: "client",
            label: "API Tenants (3x Burst)",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 80,
              burstRps: 240,
              burstEveryMs: 1500,
              burstDurationMs: 700,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "rl-sc-gw",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 28, y: 50 },
            config: { maxConcurrency: 48, maxQueueDepth: 200, processingLatencyMs: 4 },
          },
          {
            id: "rl-sc-rl",
            kind: "rate_limiter",
            label: "Distributed Token Bucket",
            position: { x: 46, y: 50 },
            config: {
              rateLimitEnabled: true,
              rateLimitStrategy: "token_bucket",
              rateLimitCapacity: 30,
              rateLimitRefillPerSec: 120,
              strategy: "round_robin",
            },
          },
          {
            id: "rl-sc-app1",
            kind: "app_server",
            label: "Origin App A",
            position: { x: 66, y: 34 },
            config: {
              maxConcurrency: 12,
              maxQueueDepth: 48,
              processingLatencyMs: 22,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
            },
          },
          {
            id: "rl-sc-app2",
            kind: "app_server",
            label: "Origin App B",
            position: { x: 66, y: 66 },
            config: {
              maxConcurrency: 12,
              maxQueueDepth: 48,
              processingLatencyMs: 22,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
            },
          },
          {
            id: "rl-sc-db",
            kind: "sql_database",
            label: "Origin SQL DB",
            position: { x: 86, y: 50 },
            config: {
              maxConcurrency: 16,
              connectionPoolSize: 16,
              maxQueueDepth: 100,
              processingLatencyMs: 10,
              writeRatio: 0.2,
              writeLatencyMs: 16,
            },
          },
        ],
        connections: [
          { id: "e-rl-s1", sourceId: "rl-sc-client", targetId: "rl-sc-gw", baseLatencyMs: 3, protocol: "http" },
          { id: "e-rl-s2", sourceId: "rl-sc-gw", targetId: "rl-sc-rl", baseLatencyMs: 2, protocol: "http" },
          { id: "e-rl-s3", sourceId: "rl-sc-rl", targetId: "rl-sc-app1", baseLatencyMs: 2, protocol: "http" },
          { id: "e-rl-s4", sourceId: "rl-sc-rl", targetId: "rl-sc-app2", baseLatencyMs: 2, protocol: "http" },
          { id: "e-rl-s5", sourceId: "rl-sc-app1", targetId: "rl-sc-db", baseLatencyMs: 2, protocol: "sql" },
          { id: "e-rl-s6", sourceId: "rl-sc-app2", targetId: "rl-sc-db", baseLatencyMs: 2, protocol: "sql" },
        ],
      },
    },

    // 10. Alternative Architectures
    alternativeArchitectures: [
      {
        id: "var-rl-alt-shedding",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Adaptive Load Shedding + Horizontal Compute",
          en: "Alternative: Adaptive Load Shedding + Scaled Origin Fleet",
        },
        summary: {
          vi: "Thay vì duy trì cụm Rate Limiter đếm theo tenant tập trung, sử dụng Load Shedding dựa trên độ sâu hàng đợi tại mỗi Origin App kết hợp mở rộng cụm server.",
          en: "Replaces centralized per-tenant quota state with local queue-ratio Load Shedding inside horizontally scaled Origin App nodes.",
        },
        architecturalHighlights: [
          {
            vi: "Không phụ thuộc vào kho trạng thái Redis tập trung; mọi quyết định bảo vệ diễn ra tại chỗ (< 0.1 ms).",
            en: "Zero dependency on centralized Redis state; overload protection executes locally in sub-millisecond time.",
          },
          {
            vi: "Tự động thích nghi theo sức khỏe thực tế của CPU/hàng đợi Origin thay vì một con số RPS cố định.",
            en: "Self-adapts to real-time origin queue pressure rather than static pre-configured RPS caps.",
          },
        ],
        tradeOffSummary: {
          vi: "Không cô lập công bằng theo từng tenant (noisy neighbor có thể chiếm hết hàng đợi trước khi load shedding kích hoạt cho tất cả mọi người).",
          en: "Lacks per-tenant fairness isolation: one abusive tenant can fill shared capacity and trigger load shedding for innocent callers.",
        },
        document: {
          schemaVersion: 2,
          nodes: [
            {
              id: "rl-alt-client",
              kind: "client",
              label: "API Tenants (3x Burst)",
              position: { x: 10, y: 50 },
              config: {
                arrivalKind: "burst",
                rps: 80,
                burstRps: 240,
                burstEveryMs: 1500,
                burstDurationMs: 700,
                requestTimeoutMs: 3500,
              },
            },
            {
              id: "rl-alt-gw",
              kind: "api_gateway",
              label: "Load-Shedding Gateway",
              position: { x: 32, y: 50 },
              config: {
                maxConcurrency: 48,
                maxQueueDepth: 120,
                processingLatencyMs: 4,
                strategy: "least_connections",
                loadSheddingEnabled: true,
                loadShedMaxQueueRatio: 0.75,
              },
            },
            {
              id: "rl-alt-app1",
              kind: "app_server",
              label: "Origin App A (Shed)",
              position: { x: 58, y: 34 },
              config: {
                maxConcurrency: 14,
                maxQueueDepth: 24,
                processingLatencyMs: 22,
                loadSheddingEnabled: true,
                loadShedMaxQueueRatio: 0.6,
              },
            },
            {
              id: "rl-alt-app2",
              kind: "app_server",
              label: "Origin App B (Shed)",
              position: { x: 58, y: 66 },
              config: {
                maxConcurrency: 14,
                maxQueueDepth: 24,
                processingLatencyMs: 22,
                loadSheddingEnabled: true,
                loadShedMaxQueueRatio: 0.6,
              },
            },
            {
              id: "rl-alt-db",
              kind: "sql_database",
              label: "Origin SQL DB",
              position: { x: 84, y: 50 },
              config: {
                maxConcurrency: 16,
                connectionPoolSize: 16,
                maxQueueDepth: 100,
                processingLatencyMs: 10,
                writeRatio: 0.2,
                writeLatencyMs: 16,
              },
            },
          ],
          connections: [
            { id: "e-rl-a1", sourceId: "rl-alt-client", targetId: "rl-alt-gw", baseLatencyMs: 3, protocol: "http" },
            { id: "e-rl-a2", sourceId: "rl-alt-gw", targetId: "rl-alt-app1", baseLatencyMs: 2, protocol: "http" },
            { id: "e-rl-a3", sourceId: "rl-alt-gw", targetId: "rl-alt-app2", baseLatencyMs: 2, protocol: "http" },
            { id: "e-rl-a4", sourceId: "rl-alt-app1", targetId: "rl-alt-db", baseLatencyMs: 2, protocol: "sql" },
            { id: "e-rl-a5", sourceId: "rl-alt-app2", targetId: "rl-alt-db", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
      },
    ],

    // 11. Bottleneck Analysis
    bottleneckAnalysis: [
      {
        id: "bn-rl-race-condition",
        component: { vi: "Race Condition khi Đếm Phân tán", en: "Distributed Read-Modify-Write Race Condition" },
        symptom: {
          vi: "Nhiều request đến cùng 1 mili-giây đều đọc được `tokens = 1` trước khi ghi lại `0`, làm lọt hạn mức (over-admission).",
          en: "Concurrent arrivals within the same millisecond all read `tokens = 1` before decrementing, bypassing quota limits.",
        },
        rootCause: {
          vi: "Thực hiện riêng lẻ hai lệnh mạng `GET` rồi mới `SET` lên Redis thay vì thực thi nguyên tử.",
          en: "Executing non-atomic `GET` followed by `SET` round-trips across multiple Gateway instances.",
        },
        mitigation: {
          vi: "Gom logic kiểm tra và trừ token vào một Lua script (`EVALSHA`) thực thi đơn luồng nguyên tử bên trong Redis.",
          en: "Encapsulate check-and-decrement inside a single atomic Redis Lua script (`EVALSHA`).",
        },
      },
      {
        id: "bn-rl-window-boundary",
        component: { vi: "Đột biến Ranh giới Fixed Window", en: "Fixed Window Boundary Burst (2x Spike)" },
        symptom: {
          vi: "Client gửi 100 request vào giây 0:59 và 100 request nữa vào giây 1:00, đánh 200 request trong 2 giây xuống Origin dù limit là 100/phút.",
          en: "Callers fire full quota at the end of window N and start of window N+1, doubling short-term load.",
        },
        rootCause: {
          vi: "Fixed Window đặt lại bộ đếm cứng ở mốc ranh giới thời gian thay vì làm mượt theo cửa sổ trượt hoặc Token Bucket.",
          en: "Fixed Window resets counters abruptly at epoch boundaries instead of smoothing across rolling time.",
        },
        mitigation: {
          vi: "Sử dụng Token Bucket, Leaky Bucket hoặc Sliding Window Counter để làm mượt biên giới thời gian.",
          en: "Prefer Token Bucket, Leaky Bucket, or Sliding Window Counter to eliminate boundary burst doubling.",
        },
      },
      {
        id: "bn-rl-origin-queue",
        component: { vi: "Hàng đợi Origin App Bão hòa (Queue Bloat)", en: "Downstream Origin Queue Saturation" },
        symptom: {
          vi: "Hàng đợi Origin tích tụ sâu khiến mọi request đều chậm >100 ms và timeout hàng loạt kể cả sau khi xung burst đã qua.",
          en: "Deep origin queuing inflates latency past 100 ms and triggers cascading timeouts long after a burst ends.",
        },
        rootCause: {
          vi: "Không có bước loại bỏ sớm (Rate Limiter ở biên hoặc Load Shedding ở Origin) khi tốc độ đến vượt tốc độ xử lý.",
          en: "Lack of admission control (edge rate limiting or origin load shedding) when arrivals exceed service capacity.",
        },
        mitigation: {
          vi: "Đặt Rate Limiter ngay sau Gateway kết hợp `loadSheddingEnabled` để từ chối nhanh (fail-fast) phần tải dư thừa.",
          en: "Place an edge Rate Limiter and/or enable `loadSheddingEnabled` to fail fast on unserviceable excess traffic.",
        },
      },
    ],

    // 12. Failure Scenarios
    failureScenarios: [
      {
        id: "fs-rl-burst-3x",
        title: {
          vi: "Xung tải đột biến 3x từ Bot hoặc Tenant lỗi vòng lặp",
          en: "3x Burst Traffic Spike from Retry Storm or Bot",
        },
        description: {
          vi: "Lưu lượng tăng đột ngột từ 80 RPS lên 240 RPS lặp lại theo chu kỳ 1.5s trong 700ms.",
          en: "Traffic spikes from 80 RPS to 240 RPS for 700ms every 1.5 seconds.",
        },
        expectedImpact: {
          vi: "Origin không có Rate Limiter bị đẩy lên 100% sử dụng và nghẽn hàng đợi; kiến trúc có Token Bucket giữ Origin dưới 85%.",
          en: "Unprotected origins hit 100% utilization and queue bloat; Token Bucket protection keeps origin utilization below 85%.",
        },
        mitigationStrategy: {
          vi: "Chỉnh tốc độ nạp (`refillPerSec`) bám sát công suất bền vững của cụm Origin và giữ `capacity` nhỏ để chặn burst quá lớn.",
          en: "Tune `refillPerSec` within sustainable origin capacity and bound burst `capacity`.",
        },
        faults: [
          {
            id: "fault-rl-burst",
            kind: "traffic_burst",
            targetSelector: { by: "node_kind", nodeKind: "client" },
            startAtMs: 1000,
            magnitude: 2,
          },
        ],
      },
      {
        id: "fs-rl-limiter-crash",
        title: {
          vi: "Sự cố sập nút Rate Limiter phân tán (Fail-Open vs Fail-Closed)",
          en: "Distributed Rate Limiter Node Crash (Fail-Open vs Fail-Closed)",
        },
        description: {
          vi: "Nút Rate Limiter bị crash ở giây thứ 1.5 mô phỏng mất kết nối tới cụm Redis đếm hạn mức.",
          en: "The Rate Limiter node crashes at 1.5s, modeling an outage of the distributed quota coordination tier.",
        },
        expectedImpact: {
          vi: "Nếu hệ thống chạy ở chế độ Fail-Closed cứng nhắc qua một đường đi đơn, toàn bộ API bị gián đoạn; cần có đường bypass Fail-Open hoặc Load Shedding cục bộ tại Origin.",
          en: "A single non-redundant Fail-Closed limiter halts all traffic; local Gateway fallbacks or Origin Load Shedding are needed to maintain availability.",
        },
        mitigationStrategy: {
          vi: "Cấu hình Fail-Open cho endpoint công khai kèm giới hạn dự phòng cục bộ (in-memory fallback bucket) và bật Load Shedding tại Origin làm tuyến phòng thủ cuối.",
          en: "Configure Fail-Open with local in-memory fallback quotas on public routes plus Origin Load Shedding as the last line of defense.",
        },
        faults: [
          {
            id: "fault-rl-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "rate_limiter" },
            startAtMs: 1500,
          },
        ],
      },
    ],

    // 13. Security Considerations
    securityConsiderations: [
      {
        id: "sec-rl-spoofing",
        threat: {
          vi: "Giả mạo IP nguồn qua header `X-Forwarded-For` để vượt Rate Limit",
          en: "IP Spoofing via Forged `X-Forwarded-For` Headers",
        },
        impact: {
          vi: "Kẻ tấn công đổi header ngẫu nhiên mỗi request để qua mặt bộ đếm theo IP.",
          en: "Attackers rotate spoofed `X-Forwarded-For` values on every request to bypass IP-keyed quotas.",
        },
        defense: {
          vi: "Chỉ tin cậy địa chỉ IP thực từ hop Edge/LB đáng tin cuối cùng (hoặc ưu tiên định danh bằng JWT/API Key đã xác thực chữ ký).",
          en: "Strip untrusted client-supplied forwarding headers at the edge and key quotas by authenticated API keys or verified edge IPs.",
        },
      },
      {
        id: "sec-rl-retry-storm",
        threat: {
          vi: "Bão Retry (Retry Amplification) khi client lặp ngay lập tức lúc nhận 429",
          en: "429 Retry Amplification Storm",
        },
        impact: {
          vi: "Client lỗi tự động gửi lại liên tục làm tăng tải kiểm tra tại Gateway ngay cả khi Origin đã được chặn.",
          en: "Misconfigured client retry loops flood the Gateway with 429 checks even when Origin is protected.",
        },
        defense: {
          vi: "Trả header `Retry-After` chính xác, áp dụng chặn nhanh tại CDN/WAF đối với IP vi phạm lặp lại và yêu cầu SDK dùng Exponential Backoff + Jitter.",
          en: "Emit accurate `Retry-After` headers, temporarily tarpit repeat offenders at WAF/CDN, and mandate jittered client backoff.",
        },
      },
      {
        id: "sec-rl-key-explosion",
        threat: {
          vi: "Bùng nổ số lượng key trên Redis (Cardinality Explosion Attack)",
          en: "Redis Key Cardinality Exhaustion",
        },
        impact: {
          vi: "Kẻ tấn công gửi hàng triệu đường dẫn ngẫu nhiên (`/users/rand1`, `/users/rand2`) nếu key rate limit chứa nguyên URL thô, làm tràn RAM Redis.",
          en: "Probing millions of random URL paths bloats Redis memory if rate-limit keys embed unnormalized raw paths.",
        },
        defense: {
          vi: "Chuẩn hóa tên route theo template (`/users/:id`) trước khi băm khóa và luôn gắn TTL ngắn cho mỗi bucket.",
          en: "Normalize dynamic URLs into route templates (`/users/:id`) before keying buckets and enforce short key TTLs.",
        },
      },
    ],

    // 14. Cost & Complexity
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Thông lượng mạng và số shard cụm Redis cần thiết để phục vụ `EVALSHA` ở độ trễ dưới 2 ms.",
          en: "Redis cluster shard count and network IOPS required to execute atomic `EVALSHA` checks under 2 ms.",
        },
        {
          vi: "Chi phí bổ sung Compute Origin khi chọn mở rộng cụm server (horizontal scaling) thay vì siết hạn mức đầu vào.",
          en: "Additional Origin compute replicas when choosing to absorb bursts horizontally rather than rate-limiting aggressively.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Chống trôi đồng hồ (clock skew) giữa các Gateway nếu tính thời gian cục bộ; nên lấy `TIME` ngay bên trong Redis hoặc đồng bộ NTP chuẩn.",
          en: "Mitigate clock skew across Gateways by reading timestamps inside Redis Lua scripts rather than trusting client-side clocks.",
        },
        {
          vi: "Quyết định Fail-Open (ưu tiên giữ uptime nếu Redis chết) vs Fail-Closed (bảo vệ tuyệt đối DB/thanh toán) tùy thuộc độ nhạy cảm từng endpoint.",
          en: "Choosing Fail-Open vs Fail-Closed per endpoint requires balancing availability risks against downstream overload risks.",
        },
      ],
      sizingGuidance: {
        vi: "Dùng Token Bucket làm mặc định cho hầu hết API web vì cho phép burst tự nhiên và chỉ tốn 2 trường dữ liệu mỗi key. Kết hợp thêm Load Shedding tại Origin App làm lớp bảo vệ cuối nếu Redis gặp sự cố.",
        en: "Default to Token Bucket for general APIs thanks to its natural burst allowance and minimal 2-field state; keep Origin Load Shedding enabled as a last-resort safeguard.",
      },
      pricingAssumptionNote: {
        vi: "Ước tính chi phí USD/tháng tuân theo mô hình đơn vị giáo dục của SystemVerse, phục vụ đối chiếu tương quan kiến trúc.",
        en: "Monthly USD estimates follow SystemVerse's educational unit cost model for architectural comparison.",
      },
    },

    // 15. Practice Challenge
    practiceChallenge: {
      id: "ch-03-rate-limiter",
      title: {
        vi: "Thử thách: Bảo vệ Origin App trước Xung tải Đột biến 3x",
        en: "Challenge: Shield Origin Compute During a 3x Traffic Spike",
      },
      prompt: {
        vi: "Ở kiến trúc khởi đầu, API Gateway chuyển thẳng lưu lượng burst 3x (80 RPS nền, vọt lên 240 RPS trong 700ms) xuống một Origin App chỉ có 4 slot xử lý, làm bão hòa 100%, tràn hàng đợi và độ trễ p95 tăng vọt. Hãy bảo vệ Origin bằng Rate Limiting hoặc mở rộng + Load Shedding để giữ: mức bão hòa đỉnh <= 85%, độ trễ p95 <= 75 ms, độ sâu hàng đợi đỉnh <= 12 và thông lượng hoàn thành >= 65 RPS.",
        en: "The starter topology forwards a 3x burst (80 RPS base spiking to 240 RPS for 700ms) directly into a 4-concurrency Origin App, pushing utilization to 100% and overflowing queues. Protect the origin via rate limiting or horizontal scaling + load shedding so peak utilization stays <= 85%, p95 latency <= 75 ms, peak queue depth <= 12, and completed throughput >= 65 RPS.",
      },
      scenarioDescription: {
        vi: "Lưu lượng 80 RPS với xung burst 240 RPS kéo dài 700ms lặp lại mỗi 1.5 giây; tổng thời lượng mô phỏng 3.6 giây (kết thúc ngay giữa đợt xung thứ hai).",
        en: "80 RPS steady traffic with 240 RPS bursts lasting 700ms every 1.5 seconds over a 3.6s simulation ending inside the second spike window.",
      },
      seed: 4203,
      durationMs: 3600,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 80,
        burstRps: 240,
        burstEveryMs: 1500,
        burstDurationMs: 700,
        requestTimeoutMs: 3500,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        nodes: [
          {
            id: "client-api",
            kind: "client",
            label: "API Callers (3x Burst)",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 80,
              burstRps: 240,
              burstEveryMs: 1500,
              burstDurationMs: 700,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "gw-edge",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 32, y: 50 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 200,
              processingLatencyMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "app-origin",
            kind: "app_server",
            label: "Origin App Server",
            position: { x: 58, y: 50 },
            config: {
              maxConcurrency: 4,
              maxQueueDepth: 16,
              processingLatencyMs: 28,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
            },
          },
          {
            id: "db-users",
            kind: "sql_database",
            label: "Origin SQL DB",
            position: { x: 82, y: 50 },
            config: {
              maxConcurrency: 12,
              connectionPoolSize: 12,
              maxQueueDepth: 80,
              processingLatencyMs: 10,
              latencyDistribution: "normal",
              latencyJitterMs: 2,
              writeRatio: 0.2,
              writeLatencyMs: 16,
            },
          },
        ],
        connections: [
          { id: "e-client-gw", sourceId: "client-api", targetId: "gw-edge", baseLatencyMs: 3, protocol: "http" },
          { id: "e-gw-app", sourceId: "gw-edge", targetId: "app-origin", baseLatencyMs: 2, protocol: "http" },
          { id: "e-app-db", sourceId: "app-origin", targetId: "db-users", baseLatencyMs: 2, protocol: "sql" },
        ],
      },
      optionalModules: [
        {
          id: "mod-rate-limiter",
          label: { vi: "Chèn Rate Limiter sau API Gateway", en: "Insert Edge Rate Limiter" },
          description: {
            vi: "Đặt node Rate Limiter giữa API Gateway và Origin App để cắt phần burst vượt ngưỡng trước khi chạm tới dịch vụ lõi.",
            en: "Inserts a Rate Limiter between API Gateway and Origin App to shed excess spikes before reaching origin compute.",
          },
          tradeOffNote: {
            vi: "Bảo vệ Origin ổn định với chi phí rất thấp, nhưng yêu cầu từ chối nhanh (429) các request vượt ngưỡng.",
            en: "Protects origin stability cheaply, at the trade-off of actively rejecting (429) traffic exceeding configured quotas.",
          },
          removeConnectionIds: ["e-gw-app"],
          addNodes: [
            {
              id: "rl-token-bucket",
              kind: "rate_limiter",
              label: "Distributed Rate Limiter",
              position: { x: 45, y: 50 },
              config: {
                rateLimitEnabled: true,
                rateLimitStrategy: "token_bucket",
                rateLimitCapacity: 40,
                rateLimitRefillPerSec: 110,
                rateLimitLimit: 110,
                rateLimitWindowMs: 1000,
                strategy: "round_robin",
              },
            },
          ],
          addConnections: [
            { id: "e-gw-rl", sourceId: "gw-edge", targetId: "rl-token-bucket", baseLatencyMs: 1, protocol: "http" },
            { id: "e-rl-app", sourceId: "rl-token-bucket", targetId: "app-origin", baseLatencyMs: 1, protocol: "http" },
          ],
        },
        {
          id: "mod-app-replica",
          label: { vi: "Nhân bản thêm Origin App B", en: "Add Horizontal Origin App B" },
          description: {
            vi: "Bổ sung Origin App Server thứ 2 sau API Gateway (chia tải Round Robin) để tăng gấp đôi công suất xử lý.",
            en: "Adds a second Origin App Server behind the API Gateway (Round Robin) to double compute capacity.",
          },
          tradeOffNote: {
            vi: "Phục vụ được nhiều request thành công hơn trong đợt burst, nhưng chi phí compute tăng và vẫn cần load shedding nếu burst vượt công suất mới.",
            en: "Admits more successful requests during bursts, at higher compute cost and still requiring load shedding under extreme overload.",
          },
          addNodes: [
            {
              id: "app-origin-2",
              kind: "app_server",
              label: "Origin App B",
              position: { x: 58, y: 74 },
              config: {
                maxConcurrency: 12,
                maxQueueDepth: 20,
                processingLatencyMs: 24,
                latencyDistribution: "normal",
                latencyJitterMs: 3,
                loadSheddingEnabled: true,
                loadShedMaxQueueRatio: 0.55,
              },
            },
          ],
          addConnections: [
            { id: "e-gw-app2", sourceId: "gw-edge", targetId: "app-origin-2", baseLatencyMs: 2, protocol: "http" },
            { id: "e-app2-db", sourceId: "app-origin-2", targetId: "db-users", baseLatencyMs: 2, protocol: "sql" },
          ],
          patchNodes: [
            {
              nodeId: "gw-edge",
              configPatch: { strategy: "round_robin" },
            },
          ],
        },
        {
          id: "mod-load-shedding",
          label: { vi: "Bật Load Shedding trên Origin App", en: "Enable Origin App Load Shedding" },
          description: {
            vi: "Kích hoạt xả tải (Load Shedding tại ngưỡng hàng đợi 55%) để Origin tự từ chối nhanh khi hàng đợi bắt đầu dâng cao.",
            en: "Enables queue-ratio Load Shedding (55% threshold) so Origin fails fast before queues bloat.",
          },
          tradeOffNote: {
            vi: "Không cần thêm node trung gian hay Redis state, nhưng các request vẫn tốn một hop mạng tới Origin trước khi bị từ chối.",
            en: "Requires no external Redis state, though excess requests still consume one network hop to Origin before rejection.",
          },
          addNodes: [],
          addConnections: [],
          patchNodes: [
            {
              nodeId: "app-origin",
              configPatch: {
                loadSheddingEnabled: true,
                loadShedMaxQueueRatio: 0.55,
                maxQueueDepth: 20,
              },
            },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-rl-strategy",
          label: { vi: "Thuật toán Rate Limiting", en: "Rate Limiting Algorithm" },
          description: {
            vi: "Chọn chiến lược kiểm soát lưu lượng tại nút Rate Limiter.",
            en: "Select traffic-shaping strategy on the Rate Limiter node.",
          },
          controlType: "select",
          targetNodeId: "rl-token-bucket",
          configKey: "rateLimitStrategy",
          defaultValue: "token_bucket",
          options: [
            { value: "token_bucket", label: { vi: "Token Bucket (Cho burst nhỏ)", en: "Token Bucket (Bounded Burst)" } },
            { value: "leaky_bucket", label: { vi: "Leaky Bucket (Làm phẳng đều)", en: "Leaky Bucket (Smooth Drain)" } },
            { value: "sliding_window", label: { vi: "Sliding Window (Cửa sổ trượt)", en: "Sliding Window" } },
          ],
        },
        {
          id: "lever-rl-refill",
          label: { vi: "Tốc độ nạp Token (req/s)", en: "Token Refill Rate (req/s)" },
          description: {
            vi: "Số request trung bình mỗi giây được phép đi qua Rate Limiter.",
            en: "Sustained request rate per second admitted by the Rate Limiter.",
          },
          controlType: "range",
          targetNodeId: "rl-token-bucket",
          configKey: "rateLimitRefillPerSec",
          defaultValue: 110,
          min: 60,
          max: 180,
          step: 10,
          unit: "req/s",
        },
        {
          id: "lever-rl-capacity",
          label: { vi: "Sức chứa Burst Bucket (tokens)", en: "Burst Bucket Capacity (tokens)" },
          description: {
            vi: "Số token tích lũy tối đa cho phép xung burst đi qua tức thì.",
            en: "Maximum accumulated burst tokens admitted instantaneously.",
          },
          controlType: "range",
          targetNodeId: "rl-token-bucket",
          configKey: "rateLimitCapacity",
          defaultValue: 40,
          min: 10,
          max: 100,
          step: 10,
        },
        {
          id: "lever-origin-conc",
          label: { vi: "Concurrency của Origin App", en: "Origin App Max Concurrency" },
          description: {
            vi: "Số worker xử lý đồng thời trên Origin App Server chính.",
            en: "Concurrent worker slots on the primary Origin App Server.",
          },
          controlType: "range",
          targetNodeId: "app-origin",
          configKey: "maxConcurrency",
          defaultValue: 4,
          min: 4,
          max: 20,
          step: 2,
        },
      ],
      criteria: {
        minSettledRequests: 300,
        maxPeakNodeUtilization: 0.85,
        maxP95LatencyMs: 75,
        maxPeakQueueDepth: 12,
        minCompletedRps: 65,
      },
      verifiedSolutions: [
        {
          id: "sol-rl-token-bucket",
          name: {
            vi: "Hướng 1: Edge Token Bucket Rate Limiter + Tuning Origin",
            en: "Approach A: Edge Token Bucket Rate Limiter + Origin Tuning",
          },
          summary: {
            vi: "Chèn Rate Limiter Token Bucket (refill 100 req/s, burst capacity 20) bảo vệ Origin App (concurrency 8), giữ thông lượng hoàn tất ổn định mà không tràn hàng đợi.",
            en: "Insert a Token Bucket Rate Limiter (100 req/s refill, 20-token burst) shielding an 8-slot Origin App, stabilizing throughput with near-zero queuing.",
          },
          tradeOffAnalysis: {
            vi: "Chi phí hạ tầng thấp hơn đáng kể so với nhân đôi server, chặn tải dư thừa ngay tại biên, nhưng các request vượt mức 100 req/s trong đợt burst nhận 429.",
            en: "Substantially cheaper than doubling compute servers while shedding excess spikes at the edge, returning 429s to burst traffic above 100 req/s.",
          },
          activeModuleIds: ["mod-rate-limiter"],
          leverValues: {
            "lever-rl-strategy": "token_bucket",
            "lever-rl-refill": 100,
            "lever-rl-capacity": 20,
            "lever-origin-conc": 8,
          },
        },
        {
          id: "sol-rl-horizontal-shedding",
          name: {
            vi: "Hướng 2: Nhân đôi Origin App + Adaptive Load Shedding",
            en: "Approach B: Horizontal Origin Scaling + Adaptive Load Shedding",
          },
          summary: {
            vi: "Mở rộng thêm Origin App B, tăng concurrency lên 12 và bật Load Shedding (ngưỡng hàng đợi 55%) để gánh phần lớn burst mà vẫn xả tải kịp thời khi quá giới hạn.",
            en: "Scale out Origin App B, raise concurrency to 12, and enable 55% queue-ratio Load Shedding to absorb more burst traffic while failing fast on overload.",
          },
          tradeOffAnalysis: {
            vi: "Phục vụ được nhiều request thành công hơn trong đợt burst và không phụ thuộc vào Redis state tập trung, nhưng tốn chi phí compute gấp đôi và thiếu cô lập theo tenant.",
            en: "Completes higher throughput during bursts with zero centralized Redis dependency, at higher compute cost and without per-tenant quota isolation.",
          },
          activeModuleIds: ["mod-app-replica", "mod-load-shedding"],
          leverValues: {
            "lever-rl-strategy": "token_bucket",
            "lever-rl-refill": 110,
            "lever-rl-capacity": 40,
            "lever-origin-conc": 12,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Rate Limiting tại biên giúp cô lập từng tenant và bảo vệ Origin với chi phí compute thấp, còn Horizontal Scaling + Load Shedding tối đa hóa lượng request phục vụ thành công khi không cần đếm quota theo user.",
        en: "Edge Rate Limiting isolates per-tenant quotas and shields origins cheaply, whereas Horizontal Scaling + Load Shedding maximizes burst admission without centralized quota state.",
      },
    },

    // 16. Quiz
    quiz: [
      {
        id: "q-03-fixed-window-flaw",
        question: {
          vi: "Nhược điểm kinh điển của thuật toán Fixed Window Counter ở mốc chuyển giao giữa hai cửa sổ thời gian là gì?",
          en: "What is the classic edge-case flaw of the Fixed Window Counter algorithm at window boundaries?",
        },
        conceptTag: "rate-limiting",
        options: [
          {
            id: "a",
            text: { vi: "Cho phép lưu lượng lọt qua gấp 2 lần hạn mức quanh mốc ranh giới (cuối cửa sổ cũ + đầu cửa sổ mới)", en: "Allows up to 2x the configured quota across the boundary between consecutive windows" },
          },
          {
            id: "b",
            text: { vi: "Tiêu tốn O(N) bộ nhớ theo từng timestamp request như Sliding Window Log", en: "Consumes O(N) memory per individual request timestamp" },
            whyWrong: {
              vi: "Fixed Window chỉ lưu 1 bộ đếm số nguyên mỗi cửa sổ (O(1) bộ nhớ); Sliding Window Log mới tốn O(N).",
              en: "Fixed Window stores a single integer counter O(1); Sliding Window Log consumes O(N) timestamps.",
            },
          },
          {
            id: "c",
            text: { vi: "Không thể triển khai trên Redis", en: "Cannot be implemented using Redis atomic counters" },
            whyWrong: {
              vi: "Fixed Window rất dễ triển khai bằng `INCR` + `EXPIRE` trên Redis.",
              en: "Fixed Window is trivial to implement with Redis `INCR` and `EXPIRE`.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Ví dụ giới hạn 100 req/phút: 100 request lúc 00:59 và 100 request lúc 01:01 khiến hệ thống nhận 200 request chỉ trong 2 giây.",
          en: "With a 100 req/min limit, 100 hits at 00:59 plus 100 hits at 01:01 deliver 200 requests inside a 2-second span.",
        },
      },
      {
        id: "q-03-token-vs-leaky",
        question: {
          vi: "Sự khác biệt hành vi quan trọng nhất giữa Token Bucket và Leaky Bucket khi gặp xung burst ngắn là gì?",
          en: "What is the key behavioral difference between Token Bucket and Leaky Bucket under a short traffic burst?",
        },
        conceptTag: "token-bucket",
        options: [
          {
            id: "a",
            text: { vi: "Token Bucket cho phép xung burst đi qua tức thì (tối đa bằng `capacity`), còn Leaky Bucket làm mượt đầu ra ở tốc độ cố định", en: "Token Bucket admits short bursts immediately up to `capacity`, whereas Leaky Bucket smooths outflow to a constant drain rate" },
          },
          {
            id: "b",
            text: { vi: "Leaky Bucket không bao giờ từ chối bất kỳ request nào", en: "Leaky Bucket never drops or rejects requests" },
            whyWrong: {
              vi: "Khi hàng đợi (bucket) của Leaky Bucket đầy, các request đến thêm vẫn bị từ chối/bỏ qua.",
              en: "Once the Leaky Bucket queue fills to capacity, excess arrivals are rejected.",
            },
          },
          {
            id: "c",
            text: { vi: "Token Bucket bắt buộc lưu lịch sử từng request trong SQL", en: "Token Bucket requires persisting every request row in SQL" },
            whyWrong: {
              vi: "Token Bucket chỉ cần 2 con số (`tokens` và `last_refill_ms`) trong bộ nhớ Redis.",
              en: "Token Bucket only needs two values (`tokens` and `last_refill_ms`) in memory.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Token Bucket thân thiện với lưu lượng web có xung burst tự nhiên của người dùng, trong khi Leaky Bucket bảo vệ các dịch vụ downstream nhạy cảm cần nhịp đều đặn.",
          en: "Token Bucket accommodates natural user burstiness while Leaky Bucket enforces a steady outflow pace for sensitive downstream workers.",
        },
      },
      {
        id: "q-03-lua-atomic",
        question: {
          vi: "Vì sao các hệ thống dùng Redis để làm Rate Limiter phân tán thường thực thi logic kiểm tra bằng Lua script (`EVALSHA`)?",
          en: "Why do Redis-backed distributed rate limiters execute quota logic inside Lua scripts (`EVALSHA`)?",
        },
        conceptTag: "api-security-and-rate-limiting",
        options: [
          {
            id: "a",
            text: { vi: "Đảm bảo thao tác đọc-tính-cập nhật diễn ra nguyên tử trong 1 round-trip, loại bỏ race condition giữa nhiều Gateway", en: "Guarantees atomic read-compute-update in a single round-trip, eliminating race conditions across Gateways" },
          },
          {
            id: "b",
            text: { vi: "Để biến Redis thành cơ sở dữ liệu quan hệ hỗ trợ SQL JOIN", en: "To enable relational SQL JOINs inside Redis" },
            whyWrong: {
              vi: "Lua script trong Redis dùng để thực thi logic nguyên tử trên các key tại chỗ, không phải SQL JOIN.",
              en: "Redis Lua scripts provide atomic in-memory key operations, not relational SQL JOINs.",
            },
          },
          {
            id: "c",
            text: { vi: "Để mã hóa TLS cho kết nối HTTP của trình duyệt", en: "To offload browser TLS handshakes" },
            whyWrong: {
              vi: "Lua script chạy nội bộ trên server Redis, không liên quan đến TLS ngoài trình duyệt.",
              en: "Lua runs server-side inside Redis and has nothing to do with client TLS termination.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Redis thực thi Lua script đơn luồng không bị xen ngang, ngăn lỗi hai Gateway cùng đọc một giá trị token cũ rồi cùng cho request lọt qua.",
          en: "Redis executes Lua scripts atomically without interleaving, preventing concurrent Gateways from reading stale token counts.",
        },
      },
      {
        id: "q-03-fail-open",
        question: {
          vi: "Khi cụm Redis đếm Rate Limit bất ngờ mất kết nối, lựa chọn Fail-Open phù hợp nhất trong tình huống nào?",
          en: "When the Redis quota store becomes unreachable, when is a Fail-Open fallback policy most appropriate?",
        },
        conceptTag: "backpressure-and-load-shedding",
        options: [
          {
            id: "a",
            text: { vi: "Các API cốt lõi phục vụ khách hàng hợp lệ nơi việc gián đoạn dịch vụ gây thiệt hại lớn hơn rủi ro lọt tạm thời một ít tải vượt ngưỡng", en: "Customer-facing core APIs where blocking all legitimate traffic causes worse harm than briefly relaxing strict quota checks" },
          },
          {
            id: "b",
            text: { vi: "Khi muốn đảm bảo 100% không một request nào đi tới Origin trong mọi hoàn cảnh", en: "When you must guarantee zero requests ever reach Origin during a Redis outage" },
            whyWrong: {
              vi: "Hành vi chặn toàn bộ khi Redis lỗi là Fail-Closed, trái ngược với Fail-Open.",
              en: "Blocking all traffic during a Redis failure is Fail-Closed, the opposite of Fail-Open.",
            },
          },
          {
            id: "c",
            text: { vi: "Khi hệ thống không có bất kỳ Origin Server nào phía sau Gateway", en: "When there are no Origin Servers behind the Gateway" },
            whyWrong: {
              vi: "Không có ý nghĩa kiến trúc; Fail-Open luôn gắn với quyết định cho phép traffic tiếp tục tới Origin.",
              en: "Fail-Open governs whether traffic is allowed forward to Origin services during limiter outages.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Với sản phẩm đại trà, Fail-Open (thường kèm bộ đếm cục bộ dự phòng + Load Shedding ở Origin) tránh biến sự cố phụ thuộc của Redis thành sập toàn bộ hệ thống.",
          en: "For most customer-facing APIs, Fail-Open (paired with local fallback limits and Origin Load Shedding) prevents a Redis outage from taking down the entire platform.",
        },
      },
      {
        id: "q-03-load-shedding",
        question: {
          vi: "Điểm khác biệt cốt lõi giữa Edge Rate Limiting theo tenant và Adaptive Load Shedding tại Origin là gì?",
          en: "What is the fundamental difference between per-tenant Edge Rate Limiting and Origin Adaptive Load Shedding?",
        },
        conceptTag: "leaky-bucket",
        options: [
          {
            id: "a",
            text: { vi: "Rate Limiting bảo vệ công bằng theo hạn mức từng tenant/IP; Load Shedding bảo vệ sức khỏe thực tế của server nhưng không phân biệt tenant gây nghẽn", en: "Rate Limiting enforces per-tenant/IP fairness quotas, whereas Load Shedding protects local server health without per-tenant isolation" },
          },
          {
            id: "b",
            text: { vi: "Load Shedding luôn tốn nhiều truy vấn Redis hơn Rate Limiting", en: "Load Shedding requires more Redis round-trips than distributed Rate Limiting" },
            whyWrong: {
              vi: "Load Shedding đọc trực tiếp độ sâu hàng đợi/CPU cục bộ trong RAM tiến trình mà không cần Redis.",
              en: "Load Shedding inspects local queue depth or CPU inside the process without calling Redis.",
            },
          },
          {
            id: "c",
            text: { vi: "Rate Limiting chỉ hoạt động với WebSocket, không dùng cho REST API", en: "Rate Limiting only works on WebSockets, not REST APIs" },
            whyWrong: {
              vi: "Rate Limiting là mẫu chuẩn phổ biến nhất cho REST/gRPC/GraphQL API.",
              en: "Rate Limiting is foundational across REST, gRPC, and GraphQL HTTP APIs.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Hai cơ chế bổ trợ cho nhau: Rate Limiting ngăn một người thuê xấu làm hại người khác, còn Load Shedding ngăn toàn bộ cụm Origin sập dây chuyền khi tổng tải vượt công suất thực tế.",
          en: "They complement each other: Rate Limiting prevents noisy-neighbor unfairness, while Load Shedding acts as the final overload circuit breaker for Origin compute.",
        },
      },
    ],

    // 17. References
    references: [
      {
        id: "ref-rfc-6585",
        title: "RFC 6585: Additional HTTP Status Codes — 429 Too Many Requests",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc6585#section-4",
        kind: "rfc",
        note: {
          vi: "Chuẩn hóa mã HTTP 429 và header `Retry-After` cho các hệ thống giới hạn tốc độ API.",
          en: "Defines HTTP 429 Too Many Requests and `Retry-After` semantics for API rate limiting.",
        },
      },
      {
        id: "ref-redis-ratelimit",
        title: "Redis Rate Limiting Patterns & Atomic Lua Scripts",
        source: "Redis Documentation",
        url: "https://redis.io/glossary/rate-limiting/",
        kind: "documentation",
        note: {
          vi: "Giải thích cách triển khai Token Bucket / Sliding Window nguyên tử bằng Lua trên Redis phân tán.",
          en: "Covers atomic Redis Lua patterns for distributed Token Bucket and Sliding Window rate limiters.",
        },
      },
      {
        id: "ref-sre-overload",
        title: "Google SRE Book — Handling Overload & Graceful Load Shedding",
        source: "Google SRE",
        url: "https://sre.google/sre-book/handling-overload/",
        kind: "book",
        note: {
          vi: "Phân tích sâu về kiểm soát hàng đợi, từ chối nhanh (fail-fast) và xả tải thích nghi tại backend.",
          en: "In-depth treatment of queue bounding, fail-fast overload rejection, and adaptive load shedding.",
        },
      },
    ],

    // 18. Limitations
    limitations: {
      assumptions: [
        {
          vi: "Nút `rate_limiter` trong DES thực thi thuật toán Token Bucket, Leaky Bucket, Fixed/Sliding Window xác định ở tốc độ nội bộ (~1 ms) mà không tạo thêm một node Redis vật lý riêng trên đường đi nóng.",
          en: "The DES `rate_limiter` node executes deterministic Token Bucket, Leaky Bucket, and Window checks (~1 ms) without modeling a separate Redis network hop per check.",
        },
        {
          vi: "Lưu lượng 80 RPS nền và 240 RPS burst mô hình hóa tỷ lệ xung 3x tương ứng với năng lực của Origin App 4-12 slot trong 4.5 giây.",
          en: "80 RPS baseline / 240 RPS burst preserves a 3x spike ratio scaled cleanly to 4-12 slot Origin App pools over 4.5 seconds.",
        },
        {
          vi: "Các request bị Rate Limiter hoặc Load Shedder từ chối được ghi nhận vào `rejectedRequests` (HTTP 429/503), đó là lý do tiêu chí chấm bài đánh giá bằng độ bão hòa Origin, hàng đợi và độ trễ thay vì ép `errorRate <= 2%`.",
          en: "Intentional 429/503 rejections by Rate Limiter or Load Shedding count toward `rejectedRequests`, so challenge evaluation grades origin utilization, queue depth, latency, and completed RPS instead of penalizing intentional shedding.",
        },
      ],
      limitations: [
        {
          vi: "Mô phỏng áp dụng một nhóm hạn mức tổng hợp cho nguồn traffic thay vì tách riêng 5 triệu tenant key độc lập.",
          en: "Simulates an aggregate quota rule for the modeled traffic stream rather than 5 million distinct per-tenant keys.",
        },
        {
          vi: "Chưa mô phỏng hành vi tự động giãn thời gian thử lại (exponential backoff) của client sau khi nhận mã 429.",
          en: "Client-side `Retry-After` backoff loops after receiving 429 responses are not re-injected into the arrival stream.",
        },
        {
          vi: "Chi phí mô hình hóa USD/tháng phản ánh công thức giáo dục của SystemVerse, không phải báo giá hạ tầng thực tế.",
          en: "Monthly USD estimates use SystemVerse's educational unit cost model and are not live cloud pricing.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ giáo dục của SystemVerse nhằm minh họa cơ chế Rate Limiting và Load Shedding; tài liệu này KHÔNG khẳng định hay tiết lộ thiết kế nội bộ của Cloudflare, Stripe, Kong hay bất kỳ tổ chức nào.",
        en: "This is an educational reference architecture authored by SystemVerse to teach Rate Limiting and Load Shedding; it is NOT a claim about the internal implementation of Cloudflare, Stripe, Kong, or any named company.",
      },
    },
  },
];
