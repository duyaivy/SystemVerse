import {
  INTERVIEW_SCHEMA_VERSION,
  type CapacityInputs,
  type InterviewExerciseDefinition,
} from "@/content/schemas/interview";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "./navIndex";
import {
  buildDomainSelfReviewChecklist,
  buildReferenceBoundsFromDefaults,
} from "./sharedTemplates";

interface LessonExerciseBlueprint {
  readonly navIndex: number;
  readonly relatedLessonSlugs: ReadonlyArray<string>;
  readonly promptStatement: { readonly vi: string; readonly en: string };
  readonly defaultCapacity: CapacityInputs;
  readonly clarifications: InterviewExerciseDefinition["clarificationQuestions"];
  readonly functional: InterviewExerciseDefinition["requirementOptions"]["functional"];
  readonly nonFunctional: InterviewExerciseDefinition["requirementOptions"]["nonFunctional"];
  readonly starterDocument: InterviewExerciseDefinition["architectureSpec"]["starterDocument"];
  readonly modelDocument: InterviewExerciseDefinition["modelSolution"]["document"];
  readonly benchmarkRps: number;
  readonly objectiveRequirements: InterviewExerciseDefinition["architectureSpec"]["objectiveRequirements"];
  readonly referenceEndpoints: InterviewExerciseDefinition["apiAndDataSpec"]["referenceEndpoints"];
  readonly referenceEntities: InterviewExerciseDefinition["apiAndDataSpec"]["referenceEntities"];
  readonly requiredMethods: InterviewExerciseDefinition["apiAndDataSpec"]["requiredMethods"];
  readonly tradeOffQuestions: InterviewExerciseDefinition["tradeOffQuestions"];
  readonly modelSummary: {
    readonly name: { readonly vi: string; readonly en: string };
    readonly summary: { readonly vi: string; readonly en: string };
    readonly keyDecisions: ReadonlyArray<{ readonly vi: string; readonly en: string }>;
    readonly tradeOffs: { readonly vi: string; readonly en: string };
  };
  readonly alternativeSolutions: InterviewExerciseDefinition["alternativeSolutions"];
}

function buildFromBlueprint(
  bp: LessonExerciseBlueprint,
): InterviewExerciseDefinition {
  const nav = INTERVIEW_EXERCISE_NAV_INDEX[bp.navIndex]!;
  return {
    schemaVersion: INTERVIEW_SCHEMA_VERSION,
    id: nav.id,
    number: nav.number,
    slug: nav.slug,
    difficulty: nav.difficulty,
    category: nav.category,
    defaultDurationMinutes: nav.defaultDurationMinutes,
    title: { vi: nav.titleVi, en: nav.titleEn },
    subtitle: { vi: nav.subtitleVi, en: nav.subtitleEn },
    promptStatement: bp.promptStatement,
    relatedLessonSlugs: [...bp.relatedLessonSlugs],
    tags: [...nav.tags],
    clarificationQuestions: bp.clarifications,
    requirementOptions: {
      functional: bp.functional,
      nonFunctional: bp.nonFunctional,
    },
    capacitySpec: {
      promptHints: {
        vi: "Tính QPS đọc/ghi trung bình & đỉnh, dung lượng lưu trữ theo chu kỳ giữ dữ liệu và bộ nhớ cache 20% hot keys.",
        en: "Calculate avg/peak read & write QPS, multi-year storage footprint, and 20% hot-set cache memory.",
      },
      defaultInputs: bp.defaultCapacity,
      referenceBounds: buildReferenceBoundsFromDefaults(bp.defaultCapacity),
      referenceBreakdown: [
        {
          vi: `DAU ${bp.defaultCapacity.dau.toLocaleString("en-US")} × ${bp.defaultCapacity.requestsPerUserPerDay} req/ngày ÷ 86,400 giây`,
          en: `${bp.defaultCapacity.dau.toLocaleString("en-US")} DAU × ${bp.defaultCapacity.requestsPerUserPerDay} req/day ÷ 86,400 sec`,
        },
        {
          vi: `Hệ số đỉnh ${bp.defaultCapacity.peakMultiplier}x; kích thước payload ~${bp.defaultCapacity.payloadKb} KB.`,
          en: `Peak multiplier ${bp.defaultCapacity.peakMultiplier}x; average payload ~${bp.defaultCapacity.payloadKb} KB.`,
        },
      ],
    },
    architectureSpec: {
      starterDocument: bp.starterDocument,
      benchmarkTraffic: {
        arrivalKind: "poisson",
        rps: bp.benchmarkRps,
        requestTimeoutMs: 2500,
      },
      failureDrillFaults: [],
      defaultSeed: 4000 + nav.number * 101,
      durationMs: 4000,
      objectiveRequirements: bp.objectiveRequirements,
    },
    apiAndDataSpec: {
      minEndpoints: 2,
      requiredMethods: bp.requiredMethods,
      requireIdempotencyOrAuthNote: true,
      minEntities: 1,
      requirePartitionOrIndexKey: true,
      referenceEndpoints: bp.referenceEndpoints,
      referenceEntities: bp.referenceEntities,
    },
    tradeOffQuestions: bp.tradeOffQuestions,
    selfReviewChecklists: buildDomainSelfReviewChecklist(nav.titleVi, nav.titleEn),
    modelSolution: {
      name: bp.modelSummary.name,
      summary: bp.modelSummary.summary,
      document: bp.modelDocument,
      keyDecisions: [...bp.modelSummary.keyDecisions],
      tradeOffs: bp.modelSummary.tradeOffs,
    },
    alternativeSolutions: bp.alternativeSolutions,
    limitations: [
      {
        vi: "Sử dụng mô hình DES trong bộ nhớ; tiêu chí chấm tự động chỉ đánh giá các thông số khách quan đo được.",
        en: "Backed by in-memory DES simulation; automated scoring covers strictly measurable criteria.",
      },
      {
        vi: "Không dùng AI bên ngoài để chấm điểm tự luận; ghi chú văn bản dùng cho tự kiểm tra.",
        en: "No external AI grades free-text reasoning; written notes remain purely for self-review.",
      },
    ],
  };
}

const BLUEPRINTS: ReadonlyArray<LessonExerciseBlueprint> = [
  // #13 — Scalable Web API Tier
  {
    navIndex: 12,
    relatedLessonSlugs: [
      "load-balancer-fundamentals",
      "least-connections",
      "horizontal-scaling",
      "database-connection-pooling",
    ],
    promptStatement: {
      vi: "Thiết kế tầng Web API chịu tải cao cho dịch vụ SaaS B2B có tải không đồng nhất (heavy vs light requests) và lưu trữ trên PostgreSQL.",
      en: "Design a high-throughput B2B SaaS Web API tier serving heterogeneous request durations backed by PostgreSQL.",
    },
    defaultCapacity: {
      dau: 5_000_000,
      requestsPerUserPerDay: 20,
      readWriteRatio: 0.85,
      payloadKb: 4,
      retentionYears: 3,
      peakMultiplier: 4,
    },
    clarifications: [
      {
        id: "c1",
        category: "scale",
        question: { vi: "Độ phức tạp request có đồng đều không?", en: "Are request processing latencies uniform?" },
        answer: { vi: "Không, 15% truy vấn phức tạp tốn gấp 4x thời gian.", en: "No, 15% of analytical requests take ~4x longer." },
        isKeyClarification: true,
      },
      {
        id: "c2",
        category: "latency",
        question: { vi: "Mục tiêu độ trễ p95 và khả dụng?", en: "What are the p95 latency and availability targets?" },
        answer: { vi: "p95 < 100ms, availability >= 99.9%.", en: "p95 < 100ms, availability >= 99.9%." },
        isKeyClarification: true,
      },
      {
        id: "c3",
        category: "consistency",
        question: { vi: "Kết nối tới DB có bị giới hạn không?", en: "Are database connections constrained?" },
        answer: { vi: "Có, PostgreSQL giới hạn kết nối đồng thời, cần pool hợp lý.", en: "Yes, PostgreSQL caps concurrent sessions; connection pooling is essential." },
        isKeyClarification: true,
      },
      {
        id: "c4",
        category: "security",
        question: { vi: "Có cần rate limit per tenant ở biên không?", en: "Do we need per-tenant edge rate limiting?" },
        answer: { vi: "Có, cần API Gateway với rate limiting.", en: "Yes, enforce API Gateway rate limiting." },
        isKeyClarification: false,
      },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Tiếp nhận REST API đa dạng tải nhanh/chậm", en: "Serve mixed fast/slow REST API endpoints" }, isCore: true },
      { id: "fn-2", label: { vi: "Tự động phát hiện và loại bỏ instance hỏng", en: "Automatically eject unhealthy backend instances" }, isCore: true },
      { id: "fn-3", label: { vi: "Quản lý connection pool bền vững tới DB", en: "Pool database connections cleanly" }, isCore: true },
      { id: "fn-4", label: { vi: "Xuất báo cáo PDF hàng tuần", en: "Weekly offline PDF digest" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Khả dụng >= 99.9% ngay khi 1 app node lỗi", en: "Availability >= 99.9% during single-node failure" }, metricTarget: "99.9%", isCore: true },
      { id: "nfr-2", label: { vi: "Độ trễ p95 < 100ms dưới tải 90 RPS", en: "p95 latency < 100ms under 90 RPS benchmark" }, metricTarget: "< 100ms", isCore: true },
      { id: "nfr-3", label: { vi: "Không cạn kiệt DB connection pool", en: "Prevent DB connection pool exhaustion" }, isCore: true },
      { id: "nfr-4", label: { vi: "Hỗ trợ đa ngôn ngữ UI", en: "Multi-language UI support" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "API Clients", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 90, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Single App", position: { x: 50, y: 50 }, config: { maxConcurrency: 6, maxQueueDepth: 40, processingLatencyMs: 25 } },
        { id: "db1", kind: "sql_database", label: "Postgres Primary", position: { x: 86, y: 50 }, config: { maxConcurrency: 6, connectionPoolSize: 6, maxQueueDepth: 40, processingLatencyMs: 22, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 5 },
        { id: "e2", sourceId: "app1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "API Clients", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 90, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "API Gateway", position: { x: 26, y: 50 }, config: { maxConcurrency: 64, maxQueueDepth: 150, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitCapacity: 200, rateLimitRefillPerSec: 180, strategy: "least_connections", healthCheckEnabled: true, healthCheckIntervalMs: 300 } },
        { id: "app1", kind: "app_server", label: "API Instance 1", position: { x: 48, y: 28 }, config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 12 } },
        { id: "app2", kind: "app_server", label: "API Instance 2", position: { x: 48, y: 72 }, config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 12 } },
        { id: "cache1", kind: "cache", label: "Redis Cache", position: { x: 68, y: 50 }, config: { hitRate: 0.85, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 8000, writePolicy: "cache_aside", singleflightEnabled: true, missTargetNodeId: "db1" } },
        { id: "db1", kind: "sql_database", label: "Postgres Primary", position: { x: 88, y: 50 }, config: { maxConcurrency: 18, connectionPoolSize: 18, maxQueueDepth: 100, processingLatencyMs: 14, isTerminal: true } },
      ],
      connections: [
        { id: "e-c-gw", sourceId: "c1", targetId: "gw1", baseLatencyMs: 4 },
        { id: "e-gw-a1", sourceId: "gw1", targetId: "app1", baseLatencyMs: 3 },
        { id: "e-gw-a2", sourceId: "gw1", targetId: "app2", baseLatencyMs: 3 },
        { id: "e-a1-cache", sourceId: "app1", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e-a2-cache", sourceId: "app2", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e-cache-db", sourceId: "cache1", targetId: "db1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 90,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "load_balancer"], ["app_server", "microservice"], ["sql_database", "nosql_database"]],
      requireResilienceFeature: "health_check",
      maxP95LatencyMs: 100,
      maxErrorRate: 0.05,
      minCompletedRps: 70,
      minAvailabilityPct: 95,
      maxModeledMonthlyCostUsd: 4000,
    },
    requiredMethods: ["GET", "POST"],
    referenceEndpoints: [
      { id: "ep1", method: "GET", path: "/api/v1/workspaces/{id}/items", summary: { vi: "Truy vấn danh sách có cache", en: "Fetch cached workspace items" }, requestSummary: "Query: ?cursor=...", responseSummary: "200 OK { items, nextCursor }", idempotencyOrAuthNote: { vi: "Bearer JWT + Tenant Rate Limit", en: "Bearer JWT + Tenant Rate Limit" } },
      { id: "ep2", method: "POST", path: "/api/v1/workspaces/{id}/items", summary: { vi: "Tạo bản ghi mới", en: "Create workspace item" }, requestSummary: "{ title, payload }", responseSummary: "201 Created { id }", idempotencyOrAuthNote: { vi: "Idempotency-Key + RBAC", en: "Idempotency-Key + RBAC" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "workspace_items", storageEngine: "PostgreSQL", partitionOrIndexKey: "INDEX (workspace_id, created_at DESC)", fields: [{ name: "id", type: "UUID", constraint: "PRIMARY KEY" }, { name: "workspace_id", type: "UUID", constraint: "NOT NULL, INDEXED" }, { name: "payload", type: "JSONB", constraint: "NOT NULL" }], accessPattern: { vi: "Keyset pagination theo workspace_id", en: "Keyset pagination scoped by workspace_id" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "performance", question: { vi: "Thuật toán cân bằng tải nào chống nghẽn hàng đợi tốt nhất khi request có thời lượng chênh lệch?", en: "Which LB algorithm best handles variable request durations?" }, options: [{ id: "a", text: { vi: "Least Connections", en: "Least Connections" } }, { id: "b", text: { vi: "Round Robin", en: "Round Robin" } }, { id: "c", text: { vi: "Random", en: "Random" } }], correctOptionId: "a", explanation: { vi: "Least Connections tránh gửi thêm request tới node đang giữ các tác vụ chậm.", en: "Least Connections steers traffic away from servers busy with slow requests." }, selfReflectionPrompt: { vi: "Khi nào Round Robin vẫn đủ dùng?", en: "When is stateless Round Robin still sufficient?" } },
      { id: "to2", category: "scalability", question: { vi: "Lợi ích chính của Connection Pooler (như PgBouncer) trước PostgreSQL là gì?", en: "What is the primary benefit of a connection pooler like PgBouncer?" }, options: [{ id: "a", text: { vi: "Giảm chi phí tạo process/memory mỗi kết nối TCP và giới hạn tải đồng thời xuống DB", en: "Multiplexes app sessions to bound active DB backend processes and memory" } }, { id: "b", text: { vi: "Tự động chuyển đổi SQL thành NoSQL", en: "Converts SQL queries into NoSQL" } }, { id: "c", text: { vi: "Loại bỏ hoàn toàn cần thiết phải đánh index", en: "Eliminates database indexing" } }], correctOptionId: "a", explanation: { vi: "PostgreSQL tạo process/thread riêng cho mỗi connection nên pooler bảo vệ RAM và CPU.", en: "Bounding backend connections prevents memory/context-switch thrashing on PostgreSQL." }, selfReflectionPrompt: { vi: "Transaction pooling ảnh hưởng gì tới prepared statements?", en: "How does transaction-level pooling affect prepared statements?" } },
      { id: "to3", category: "reliability", question: { vi: "Tại sao cần bật Active Health Check trên Gateway/LB?", en: "Why enable active health checks on the Gateway/LB?" }, options: [{ id: "a", text: { vi: "Phát hiện sớm node treo và dừng đẩy request vào hố đen", en: "Detect crashed backends early and stop routing into blackholes" } }, { id: "b", text: { vi: "Để mã hóa TLS", en: "To encrypt TLS traffic" } }, { id: "c", text: { vi: "Để nén JSON response", en: "To compress JSON responses" } }], correctOptionId: "a", explanation: { vi: "Health check giúp cô lập instance lỗi trong vài trăm mili-giây.", en: "Health probes eject crashed nodes within milliseconds." }, selfReflectionPrompt: { vi: "Phân biệt liveness probe và readiness probe.", en: "Contrast liveness vs readiness probes." } },
    ],
    modelSummary: {
      name: { vi: "API Gateway + Horizontal App Cluster + Redis + Pooled Postgres", en: "API Gateway + Horizontal App Cluster + Redis + Pooled Postgres" },
      summary: { vi: "Gateway định tuyến Least Connections với health check, cụm 2 App stateless, Redis cache và Postgres pooled.", en: "Least-Connections Gateway with health probes, 2 stateless app instances, Redis cache, and pooled Postgres." },
      keyDecisions: [
        { vi: "Dùng Least Connections kết hợp Health Check để tránh skew tải.", en: "Least Connections + active health checks prevent slow-node skew." },
        { vi: "Chèn Redis Cache-Aside với Singleflight giảm tải DB.", en: "Redis Cache-Aside with Singleflight cuts DB read pressure." },
        { vi: "Giới hạn concurrency DB thông qua Connection Pool hợp lý.", en: "Size DB connection pool cleanly to match CPU/IO capacity." },
      ],
      tradeOffs: { vi: "Thêm Redis và đa instance đòi hỏi stateless session và quản lý cache invalidation.", en: "Requires stateless API tiers and explicit cache invalidation." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Vertical Scaling Monolith + Read Replica", en: "Vertically Scaled Monolith + Read Replica" }, summary: { vi: "Tăng phần cứng một node lớn và tách truy vấn đọc sang replica.", en: "Scale up a single app node and offload heavy reads to a replica." }, whenToChoose: { vi: "Khi đội ngũ nhỏ và độ phức tạp phân tán chưa cần thiết.", en: "When team size is small and operational simplicity matters most." }, pros: [{ vi: "Ít hop mạng, không cần cache invalidation.", en: "Fewer network hops and no cache invalidation." }, { vi: "Triển khai đơn giản.", en: "Simpler deployment topology." }], cons: [{ vi: "Giới hạn trần phần cứng và rủi ro SPOF ở tầng app.", en: "Hard vertical ceiling and single-node app SPOF." }, { vi: "Lag đồng bộ trên read replica.", en: "Async lag on read replicas." }] },
      { id: "alt2", name: { vi: "Serverless API Functions + PgBouncer Proxy", en: "Serverless API Functions + Connection Proxy" }, summary: { vi: "Auto-scale theo từng request nhưng bắt buộc dùng DB connection proxy ở giữa.", en: "Per-request autoscaling functions fronted by an external connection pool proxy." }, whenToChoose: { vi: "Khi tải biến động mạnh giữa ngày và đêm.", en: "When traffic is spiky with long idle valleys." }, pros: [{ vi: "Co giãn tự động gần như tức thời.", en: "Elastic scaling on burst workloads." }, { vi: "Trả phí theo mức sử dụng thực tế.", en: "Pay-per-execution efficiency." }], cons: [{ vi: "Cold start ảnh hưởng p99.", en: "Cold starts impact p99 tail latency." }, { vi: "Dễ làm tràn kết nối DB nếu thiếu proxy.", en: "Can overwhelm DB connections without a proxy." }] },
    ],
  },

  // #14 — Stampede-Proof Caching Layer
  {
    navIndex: 13,
    relatedLessonSlugs: ["cache-aside", "cache-stampede-and-penetration", "lru-vs-lfu-eviction"],
    promptStatement: {
      vi: "Thiết kế tầng Cache phân tán bảo vệ cơ sở dữ liệu trước Cache Stampede (hot-key hết hạn đồng loạt) và Cache Penetration (truy vấn ID không tồn tại).",
      en: "Design a distributed caching layer protecting an origin database against Cache Stampede and Cache Penetration.",
    },
    defaultCapacity: { dau: 15_000_000, requestsPerUserPerDay: 20, readWriteRatio: 0.96, payloadKb: 1.5, retentionYears: 2, peakMultiplier: 5 },
    clarifications: [
      { id: "c1", category: "scale", question: { vi: "Phân phối khóa truy cập có bị lệch (skew) không?", en: "Is key access distribution heavily skewed?" }, answer: { vi: "Có, 5% hot keys chiếm tới 80% lưu lượng đọc.", en: "Yes, 5% hot keys drive 80% of read traffic." }, isKeyClarification: true },
      { id: "c2", category: "security", question: { vi: "Hệ thống có nguy cơ bị quét ID không tồn tại không?", en: "Could malicious or buggy clients scan nonexistent IDs?" }, answer: { vi: "Có, ~15% truy vấn nhắm vào ID chưa từng tồn tại trong DB.", en: "Yes, ~15% of probes target nonexistent keys." }, isKeyClarification: true },
      { id: "c3", category: "latency", question: { vi: "Độ trễ p95 mục tiêu khi hot key vừa hết hạn TTL?", en: "What is the p95 target when a hot key expires?" }, answer: { vi: "p95 < 80ms; không được làm sập origin DB.", en: "p95 < 80ms without overloading the origin DB." }, isKeyClarification: true },
      { id: "c4", category: "features", question: { vi: "Chiến lược xóa bộ nhớ đệm khi đầy RAM?", en: "What eviction behavior fits hot-key workloads?" }, answer: { vi: "Ưu tiên giữ các key tần suất cao (LFU hoặc LRU).", en: "Retain high-frequency hot items (LFU/LRU)." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Đọc/ghi Cache-Aside với TTL hợp lý", en: "Serve Cache-Aside reads with bounded TTL" }, isCore: true },
      { id: "fn-2", label: { vi: "Gộp truy vấn trùng lặp (Singleflight) khi miss hot-key", en: "Coalesce concurrent hot-key misses via Singleflight" }, isCore: true },
      { id: "fn-3", label: { vi: "Chặn truy vấn ID không tồn tại (Null sentinel / Bloom)", en: "Block nonexistent-key penetration (Null sentinel / Bloom)" }, isCore: true },
      { id: "fn-4", label: { vi: "Export snapshot thống kê hàng tháng", en: "Monthly cache telemetry CSV export" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Cache hit ratio cao và p95 < 80ms", en: "High cache hit ratio with p95 < 80ms" }, metricTarget: "p95 < 80ms", isCore: true },
      { id: "nfr-2", label: { vi: "Ngăn stampede dội vào origin DB", en: "Prevent miss stampedes from hitting origin DB" }, isCore: true },
      { id: "nfr-3", label: { vi: "Chống cạn kiệt DB do cache penetration", en: "Shield DB from nonexistent-key penetration" }, isCore: true },
      { id: "nfr-4", label: { vi: "Tương thích mọi trình duyệt cũ", en: "Legacy IE11 compatibility" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Readers", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 100, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Content API", position: { x: 44, y: 50 }, config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 8 } },
        { id: "db1", kind: "sql_database", label: "Origin SQL DB", position: { x: 84, y: 50 }, config: { maxConcurrency: 4, maxQueueDepth: 30, processingLatencyMs: 28, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "app1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Readers", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 100, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "Edge Gateway", position: { x: 28, y: 50 }, config: { maxConcurrency: 64, maxQueueDepth: 150, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitCapacity: 240, rateLimitRefillPerSec: 200 } },
        { id: "app1", kind: "app_server", label: "Content API", position: { x: 48, y: 50 }, config: { maxConcurrency: 24, maxQueueDepth: 100, processingLatencyMs: 6 } },
        { id: "cache1", kind: "cache", label: "Redis Cluster", position: { x: 68, y: 50 }, config: { hitRate: 0.9, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 8000, evictionPolicy: "lfu", writePolicy: "cache_aside", singleflightEnabled: true, penetrationFilterEnabled: true, keySpaceSize: 32, missTargetNodeId: "db1" } },
        { id: "db1", kind: "sql_database", label: "Origin SQL DB", position: { x: 88, y: 50 }, config: { maxConcurrency: 12, maxQueueDepth: 80, processingLatencyMs: 18, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "gw1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "gw1", targetId: "app1", baseLatencyMs: 3 },
        { id: "e3", sourceId: "app1", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e4", sourceId: "cache1", targetId: "db1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 100,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "load_balancer"], ["cache", "cdn"], ["sql_database", "nosql_database"]],
      requireResilienceFeature: "singleflight",
      maxP95LatencyMs: 80,
      maxErrorRate: 0.05,
      minCompletedRps: 80,
      minAvailabilityPct: 95,
      maxModeledMonthlyCostUsd: 4000,
    },
    requiredMethods: ["GET", "POST"],
    referenceEndpoints: [
      { id: "ep1", method: "GET", path: "/api/v1/items/{id}", summary: { vi: "Đọc mục dữ liệu qua cache", en: "Fetch item through stampede-proof cache" }, requestSummary: "Path: id", responseSummary: "200 OK | 404 Not Found (cached null sentinel)", idempotencyOrAuthNote: { vi: "Public rate-limited + Cache-Control", en: "Public rate-limited + Cache-Control" } },
      { id: "ep2", method: "POST", path: "/api/v1/items", summary: { vi: "Cập nhật và vô hiệu hóa cache", en: "Create/update item and invalidate cache" }, requestSummary: "{ id, value }", responseSummary: "200 OK", idempotencyOrAuthNote: { vi: "Bearer Auth + Cache invalidation", en: "Bearer Auth + Cache invalidation" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "cached_items", storageEngine: "Redis + PostgreSQL", partitionOrIndexKey: "HASH KEY item:{id}", fields: [{ name: "id", type: "VARCHAR(64)", constraint: "PRIMARY KEY" }, { name: "payload", type: "TEXT", constraint: "NOT NULL" }, { name: "ttl_sec", type: "INT", constraint: "DEFAULT 300 + JITTER" }], accessPattern: { vi: "Point lookup theo item:{id}; ghi null sentinel TTL ngắn cho key rỗng", en: "Point lookup by item:{id}; short-TTL null sentinel for misses" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "performance", question: { vi: "Singleflight coalescing giải quyết vấn đề gì?", en: "What problem does Singleflight request coalescing solve?" }, options: [{ id: "a", text: { vi: "Gộp nhiều request miss cùng key thành 1 truy vấn xuống DB", en: "Collapses concurrent misses for the same key into a single origin query" } }, { id: "b", text: { vi: "Tăng kích thước ổ cứng SQL", en: "Expands SQL disk capacity" } }, { id: "c", text: { vi: "Mã hóa JWT", en: "Encrypts JWT tokens" } }], correctOptionId: "a", explanation: { vi: "Ngăn hàng trăm goroutine/thread cùng đọc lại 1 hot-key vừa hết hạn.", en: "Prevents hundreds of concurrent threads from hammering the DB on a hot-key expiry." }, selfReflectionPrompt: { vi: "Rủi ro nếu leader request trong singleflight bị treo?", en: "What happens if the singleflight leader request hangs?" } },
      { id: "to2", category: "security", question: { vi: "Cách chống Cache Penetration đối với các key không tồn tại?", en: "How do you mitigate Cache Penetration from nonexistent keys?" }, options: [{ id: "a", text: { vi: "Bloom Filter hoặc cache giá trị null (null sentinel) với TTL ngắn", en: "Bloom Filter or short-TTL null sentinel caching" } }, { id: "b", text: { vi: "Xóa toàn bộ cache mỗi phút", en: "Flush the entire cache every minute" } }, { id: "c", text: { vi: "Bỏ giới hạn concurrency trên DB", en: "Remove DB concurrency limits" } }], correctOptionId: "a", explanation: { vi: "Bloom Filter chặn key chắc chắn không tồn tại; null sentinel chặn lặp lại tức thời.", en: "Bloom filters reject definitely-absent keys; null sentinels absorb repeated misses." }, selfReflectionPrompt: { vi: "Nhược điểm của Bloom Filter khi xóa dữ liệu?", en: "What is the deletion limitation of standard Bloom Filters?" } },
      { id: "to3", category: "data_consistency", question: { vi: "Vì sao nên thêm random jitter vào TTL của các key được nạp hàng loạt?", en: "Why add random jitter to cache TTLs during bulk warming?" }, options: [{ id: "a", text: { vi: "Tránh hết hạn đồng loạt (cache avalanche) tại cùng một giây", en: "Prevents synchronized mass expiration (cache avalanche)" } }, { id: "b", text: { vi: "Để giảm bộ nhớ RAM", en: "To shrink RAM footprint" } }, { id: "c", text: { vi: "Để tắt eviction", en: "To disable eviction" } }], correctOptionId: "a", explanation: { vi: "TTL + jitter rải đều thời điểm làm mới theo thời gian.", en: "Jitter spreads cache expirations evenly over time." }, selfReflectionPrompt: { vi: "Cân nhắc thêm refresh-ahead nếu key quá nóng.", en: "Consider background refresh-ahead for ultra-hot keys." } },
    ],
    modelSummary: {
      name: { vi: "LFU Cache + Singleflight + Null Sentinel + Gateway Rate Limit", en: "LFU Cache + Singleflight + Null Sentinel + Gateway Rate Limit" },
      summary: { vi: "Redis LFU bật Singleflight và bộ lọc penetration giúp bảo vệ tuyệt đối Origin SQL DB.", en: "LFU Redis with Singleflight coalescing and penetration filtering shields Origin SQL DB." },
      keyDecisions: [
        { vi: "Bật Singleflight coalescing chống cache stampede.", en: "Enable Singleflight coalescing against cache stampedes." },
        { vi: "Bật penetrationFilter chặn quét ID không tồn tại.", en: "Enable penetration filtering for nonexistent keys." },
        { vi: "Chọn LFU giữ lại tập hot keys ổn định hơn FIFO.", en: "Choose LFU eviction to protect hot working-set entries." },
      ],
      tradeOffs: { vi: "Singleflight làm nhóm request chờ leader hơi lâu hơn hit thường; null sentinel tốn ít RAM giữ giá trị rỗng.", en: "Waiters share leader miss latency; null sentinels consume minor RAM." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Write-Through + Background Refresh-Ahead", en: "Write-Through + Background Refresh-Ahead" }, summary: { vi: "Làm mới trước khi TTL hết hạn cho các khóa top-N nóng nhất.", en: "Proactively refreshes top-N hot keys before TTL expiration." }, whenToChoose: { vi: "Khi p99 hoàn toàn không chấp nhận bất kỳ lần miss đồng bộ nào.", en: "When p99 cannot tolerate even a single synchronous miss." }, pros: [{ vi: "Loại bỏ cache miss cho hot keys.", en: "Zero user-facing misses on hot keys." }, { vi: "Nhất quán ghi tốt hơn.", en: "Tighter write consistency." }], cons: [{ vi: "Lãng phí truy vấn làm mới nếu key không còn được đọc.", en: "Wastes background refreshes for cooling keys." }, { vi: "Phức tạp logic scheduler.", en: "Higher scheduler complexity." }] },
      { id: "alt2", name: { vi: "Multi-Tier L1 In-Process + L2 Redis", en: "Two-Tier L1 In-Process + L2 Redis" }, summary: { vi: "Lưu bản sao cực ngắn (1-5s) ngay trong RAM của từng App Server.", en: "Adds ultra-short (1-5s) in-process L1 cache inside each API server." }, whenToChoose: { vi: "Khi ngay cả Redis network hop cũng trở thành nút thắt.", en: "When even Redis network round-trips become a bottleneck." }, pros: [{ vi: "Độ trễ sub-millisecond.", en: "Sub-millisecond L1 lookups." }, { vi: "Giảm tải mạng lên Redis.", en: "Protects Redis from single hot-key saturation." }], cons: [{ vi: "Khó đồng bộ invalidation giữa các App Server.", en: "Harder cross-instance invalidation." }, { vi: "Tốn thêm heap RAM trên mỗi pod.", en: "Consumes extra per-pod heap memory." }] },
    ],
  },

  // #15 — Auth & Token Lifecycle Service
  {
    navIndex: 14,
    relatedLessonSlugs: [
      "jwt-authentication",
      "access-and-refresh-tokens",
      "oauth2-and-openid-connect",
      "api-security-and-rate-limiting",
    ],
    promptStatement: {
      vi: "Thiết kế dịch vụ Xác thực & Vòng đời Token (JWT Access Token + Refresh Token Rotation) chịu tải đăng nhập cao và chống brute-force/tái sử dụng token.",
      en: "Design an Authentication & Token Lifecycle Service (JWT Access + Refresh Token Rotation) with brute-force rate limiting and token-reuse revocation.",
    },
    defaultCapacity: { dau: 12_000_000, requestsPerUserPerDay: 8, readWriteRatio: 0.88, payloadKb: 1.2, retentionYears: 3, peakMultiplier: 4 },
    clarifications: [
      { id: "c1", category: "security", question: { vi: "Access Token hết hạn trong bao lâu và cần thu hồi tức thì không?", en: "What is the access token TTL and revocation expectation?" }, answer: { vi: "Access Token JWT ngắn hạn 10–15 phút; Refresh Token xoay vòng (rotation) lưu trạng thái để thu hồi gia đình token khi bị đánh cắp.", en: "10–15m short-lived JWT access tokens; stateful rotating refresh tokens with reuse-family revocation." }, isKeyClarification: true },
      { id: "c2", category: "scale", question: { vi: "Tỉ lệ xác minh token (verify) so với đăng nhập/refresh?", en: "What is the ratio of token verifications vs logins/refreshes?" }, answer: { vi: "Khoảng 90% là verify (stateless JWT/JWKS cache), 10% là login/refresh chạm DB.", en: "Roughly 90% stateless verification (JWKS cache), 10% stateful login/refresh." }, isKeyClarification: true },
      { id: "c3", category: "security", question: { vi: "Làm sao chống tấn công credential stuffing vào endpoint /login?", en: "How should we protect /login from credential stuffing?" }, answer: { vi: "Bắt buộc có Rate Limiter ở API Gateway theo IP và account.", en: "Enforce API Gateway rate limiting per IP and account." }, isKeyClarification: true },
      { id: "c4", category: "latency", question: { vi: "Độ trễ p95 cho đường xác thực?", en: "What is the p95 latency target?" }, answer: { vi: "p95 < 100ms.", en: "p95 < 100ms." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Cấp phát JWT Access Token ký bất đối xứng (RS256/EdDSA)", en: "Issue asymmetrically signed JWT access tokens" }, isCore: true },
      { id: "fn-2", label: { vi: "Xoay vòng Refresh Token & thu hồi chuỗi token khi phát hiện tái sử dụng", en: "Rotate refresh tokens & revoke token family on reuse detection" }, isCore: true },
      { id: "fn-3", label: { vi: "Giới hạn tốc độ đăng nhập chống brute-force tại biên", en: "Edge brute-force rate limiting on auth endpoints" }, isCore: true },
      { id: "fn-4", label: { vi: "Gửi email bản tin marketing", en: "Send marketing newsletter digests" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Verify token nhanh (< 10ms) không chạm DB chính mỗi request", en: "Fast token verification without DB hit per API call" }, metricTarget: "p95 < 100ms", isCore: true },
      { id: "nfr-2", label: { vi: "Bảo vệ brute-force và ngăn alg=none / token giả mạo", en: "Brute-force protection and strict signature validation" }, isCore: true },
      { id: "nfr-3", label: { vi: "Khả dụng dịch vụ >= 99.9%", en: "Service availability >= 99.9%" }, metricTarget: "99.9%", isCore: true },
      { id: "nfr-4", label: { vi: "Hỗ trợ dark mode cho màn hình admin", en: "Dark mode for admin console" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Auth Clients", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 80, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Auth Service", position: { x: 48, y: 50 }, config: { maxConcurrency: 12, maxQueueDepth: 80, processingLatencyMs: 20 } },
        { id: "db1", kind: "sql_database", label: "User & Token DB", position: { x: 86, y: 50 }, config: { maxConcurrency: 10, maxQueueDepth: 60, processingLatencyMs: 20, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 5 },
        { id: "e2", sourceId: "app1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Auth Clients", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 80, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "Auth Gateway (Rate Limit)", position: { x: 28, y: 50 }, config: { maxConcurrency: 64, maxQueueDepth: 150, processingLatencyMs: 4, rateLimitEnabled: true, rateLimitStrategy: "token_bucket", rateLimitCapacity: 200, rateLimitRefillPerSec: 160, strategy: "least_connections", healthCheckEnabled: true } },
        { id: "app1", kind: "app_server", label: "Auth Node 1", position: { x: 48, y: 30 }, config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 10 } },
        { id: "app2", kind: "app_server", label: "Auth Node 2", position: { x: 48, y: 70 }, config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 10 } },
        { id: "cache1", kind: "cache", label: "JWKS & Revocation Cache", position: { x: 68, y: 50 }, config: { hitRate: 0.88, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 8000, writePolicy: "cache_aside", missTargetNodeId: "db1" } },
        { id: "db1", kind: "sql_database", label: "Identity & Refresh Token DB", position: { x: 88, y: 50 }, config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 14, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "gw1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "gw1", targetId: "app1", baseLatencyMs: 3 },
        { id: "e3", sourceId: "gw1", targetId: "app2", baseLatencyMs: 3 },
        { id: "e4", sourceId: "app1", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e5", sourceId: "app2", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e6", sourceId: "cache1", targetId: "db1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 80,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "rate_limiter"], ["app_server", "microservice"], ["sql_database", "nosql_database"]],
      requireResilienceFeature: "rate_limit",
      maxP95LatencyMs: 100,
      maxErrorRate: 0.05,
      minCompletedRps: 65,
      minAvailabilityPct: 95,
      maxModeledMonthlyCostUsd: 4000,
    },
    requiredMethods: ["POST", "GET"],
    referenceEndpoints: [
      { id: "ep1", method: "POST", path: "/oauth/token", summary: { vi: "Cấp hoặc xoay vòng Access/Refresh Token", en: "Issue or rotate Access/Refresh token pair" }, requestSummary: "{ grant_type, refresh_token?, code_verifier? }", responseSummary: "200 OK { access_token, refresh_token, expires_in }", idempotencyOrAuthNote: { vi: "Rate-limited theo IP/account + PKCE/hash token", en: "IP/account rate-limited + hashed refresh token storage" } },
      { id: "ep2", method: "GET", path: "/.well-known/jwks.json", summary: { vi: "Công bố public key JWKS cho các service tự verify JWT", en: "Publish public JWKS keys for downstream stateless JWT verification" }, requestSummary: "Public GET", responseSummary: "200 OK { keys: [...] }", idempotencyOrAuthNote: { vi: "Cacheable via CDN/Redis với key rotation kid", en: "Cacheable via CDN/Redis with kid key rotation" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "refresh_tokens", storageEngine: "PostgreSQL", partitionOrIndexKey: "INDEX (family_id), UNIQUE (token_hash)", fields: [{ name: "token_hash", type: "CHAR(64)", constraint: "PRIMARY KEY" }, { name: "user_id", type: "UUID", constraint: "NOT NULL, INDEXED" }, { name: "family_id", type: "UUID", constraint: "NOT NULL" }, { name: "revoked_at", type: "TIMESTAMPTZ", constraint: "NULLABLE" }], accessPattern: { vi: "Tra cứu O(1) theo SHA-256 token_hash khi refresh; thu hồi cả family_id nếu phát hiện replay", en: "O(1) lookup by SHA-256 token_hash; revoke entire family_id on replay detection" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "security", question: { vi: "Khi một Refresh Token đã dùng bị gửi lại lần 2 (reuse), hệ thống nên làm gì?", en: "What should happen when an already-rotated Refresh Token is replayed?" }, options: [{ id: "a", text: { vi: "Thu hồi toàn bộ chuỗi family_id của phiên đó và buộc đăng nhập lại", en: "Revoke the entire token family and force re-authentication" } }, { id: "b", text: { vi: "Cấp lại token mới như bình thường", en: "Issue a fresh token normally" } }, { id: "c", text: { vi: "Tăng TTL lên 1 năm", en: "Extend TTL to 1 year" } }], correctOptionId: "a", explanation: { vi: "Tái sử dụng chứng tỏ kẻ tấn công hoặc người dùng giữ token cũ đã bị lộ.", en: "Token reuse indicates theft of either the prior or current refresh token." }, selfReflectionPrompt: { vi: "Cách xử lý race condition hợp pháp khi 2 tab refresh cùng lúc?", en: "How do you handle legitimate concurrent multi-tab refreshes?" } },
      { id: "to2", category: "performance", question: { vi: "Đánh đổi chính giữa Stateless JWT và Stateful Session ID lưu Redis là gì?", en: "What is the core trade-off between Stateless JWT and Stateful Redis Sessions?" }, options: [{ id: "a", text: { vi: "JWT bỏ được round-trip tới store mỗi request nhưng khó thu hồi tức thì trước khi hết hạn", en: "JWT avoids store round-trips per request but cannot be immediately revoked before expiry without a denylist" } }, { id: "b", text: { vi: "JWT tự động mã hóa toàn bộ cơ sở dữ liệu", en: "JWT automatically encrypts the entire database" } }, { id: "c", text: { vi: "Stateful session không hỗ trợ HTTPS", en: "Stateful sessions cannot use HTTPS" } }], correctOptionId: "a", explanation: { vi: "Kết hợp JWT ngắn hạn (5-15 phút) + Refresh Token stateful dung hòa cả hai ưu điểm.", en: "Short-lived JWTs paired with stateful refresh tokens balance speed and revocability." }, selfReflectionPrompt: { vi: "Khi nào nên dùng opaque session token hoàn toàn?", en: "When would you choose pure opaque session tokens instead?" } },
      { id: "to3", category: "security", question: { vi: "Tại sao luôn phải kiểm tra chặt `alg` header (từ chối `alg: none`) khi verify JWT?", en: "Why enforce an explicit algorithm allowlist (rejecting `alg: none`) during JWT verification?" }, options: [{ id: "a", text: { vi: "Ngăn kẻ tấn công bỏ chữ ký để giả mạo payload tùy ý", en: "Prevents attackers from stripping signatures and forging arbitrary claims" } }, { id: "b", text: { vi: "Giảm kích thước JSON", en: "Shrinks JSON size" } }, { id: "c", text: { vi: "Tăng số partition", en: "Increases partition count" } }], correctOptionId: "a", explanation: { vi: "Lỗ hổng alg:none hoặc RS256-to-HS256 confusion cho phép vượt qua xác thực nếu không khóa algorithm.", en: "Accepting header-controlled algorithms enables signature bypass attacks." }, selfReflectionPrompt: { vi: "Liệt kê thêm các claim cần verify (iss, aud, exp).", en: "List the other mandatory claims (iss, aud, exp) to validate." } },
    ],
    modelSummary: {
      name: { vi: "Rate-Limited Auth Gateway + Redundant Auth Nodes + JWKS Cache", en: "Rate-Limited Auth Gateway + Redundant Auth Nodes + JWKS Cache" },
      summary: { vi: "API Gateway giới hạn tốc độ brute-force, cụm Auth 2 node, cache JWKS/thu hồi và Postgres lưu family refresh tokens.", en: "Rate-limited Gateway, 2 Auth nodes, JWKS/revocation cache, and Postgres refresh-token family store." },
      keyDecisions: [
        { vi: "Rate limit tại API Gateway chặn credential stuffing.", en: "Gateway Token-Bucket rate limiting stops credential stuffing." },
        { vi: "JWT ngắn hạn + Refresh Token Rotation trong DB.", en: "Short-lived JWTs paired with stateful Refresh Token Rotation." },
        { vi: "Cache JWKS và blacklist thu hồi để giảm tải đọc DB.", en: "Cache JWKS and revocation lists to insulate Identity DB." },
      ],
      tradeOffs: { vi: "JWT ngắn hạn có cửa sổ vài phút trước khi hết hạn nếu không check denylist trên từng API.", en: "Short-lived JWTs trade a brief expiry window for zero per-call DB lookups." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Opaque Session Tokens + Redis Cluster", en: "Opaque Session Tokens + Redis Cluster" }, summary: { vi: "Lưu session ID ngẫu nhiên trên cookie HttpOnly và tra cứu Redis ở mỗi request.", en: "Stores opaque session IDs in HttpOnly cookies verified via Redis on each request." }, whenToChoose: { vi: "Khi bắt buộc thu hồi quyền truy cập ngay lập tức (zero-second revocation).", en: "When instant zero-second session revocation is a hard security mandate." }, pros: [{ vi: "Thu hồi tức thì, không lộ claims trong token.", en: "Instant revocation and zero client-readable claims." }, { vi: "Payload cookie cực nhỏ.", en: "Tiny cookie footprint." }], cons: [{ vi: "Mỗi request phải gọi mạng tới Redis.", en: "Every API request incurs a Redis lookup." }, { vi: "Redis trở thành thành phần sống còn (critical path).", en: "Redis availability sits directly on the critical path." }] },
      { id: "alt2", name: { vi: "Managed OIDC Identity Provider (IdP)", en: "Managed OIDC Identity Provider (IdP)" }, summary: { vi: "Ủy thác luồng OAuth2/OIDC + PKCE cho nhà cung cấp danh tính chuyên biệt.", en: "Delegates OAuth2/OIDC + PKCE flows to an external/dedicated IdP." }, whenToChoose: { vi: "Khi cần SSO doanh nghiệp (SAML/OIDC), MFA và giảm công bảo trì mật mã.", en: "When enterprise SSO, MFA, and compliance reduce custom auth ROI." }, pros: [{ vi: "Tích hợp sẵn MFA, SSO và chuẩn bảo mật.", en: "Built-in MFA, SSO, and audited cryptography." }, { vi: "Giảm bề mặt rủi ro tự viết auth.", en: "Shrinks custom security maintenance burden." }], cons: [{ vi: "Phụ thuộc độ trễ/SLA nhà cung cấp ngoài.", en: "Dependency on external IdP latency and SLA." }, { vi: "Chi phí theo MAU tăng cao ở quy mô lớn.", en: "Per-MAU pricing grows sharply at consumer scale." }] },
    ],
  },

  // #16 — Resilient Webhook Pipeline
  {
    navIndex: 15,
    relatedLessonSlugs: [
      "message-queue-fundamentals",
      "dead-letter-queues-and-retries",
      "exponential-backoff-and-jitter",
      "idempotency",
    ],
    promptStatement: {
      vi: "Thiết kế hệ thống giao nhận Webhook ra đối tác ngoài: chịu được endpoint đối tác chậm/lỗi tạm thời, chống retry storm và đảm bảo không mất sự kiện.",
      en: "Design a resilient outbound Webhook Delivery Pipeline that handles flaky partner endpoints without retry storms or dropped events.",
    },
    defaultCapacity: { dau: 2_000_000, requestsPerUserPerDay: 10, readWriteRatio: 0.25, payloadKb: 3, retentionYears: 1, peakMultiplier: 5 },
    clarifications: [
      { id: "c1", category: "features", question: { vi: "Endpoint webhook của khách hàng có ổn định không?", en: "Are customer webhook endpoints reliably fast?" }, answer: { vi: "Không, nhiều đối tác phản hồi chậm hoặc lỗi 5xx tạm thời (~5-15%).", en: "No, partner receivers intermittently time out or return 5xx errors." }, isKeyClarification: true },
      { id: "c2", category: "consistency", question: { vi: "Ngữ nghĩa giao nhận là gì và đối tác xử lý trùng lặp ra sao?", en: "What delivery guarantee applies and how are duplicates handled?" }, answer: { vi: "At-least-once delivery; gửi kèm event_id / HMAC signature để đối tác khử trùng (idempotency).", en: "At-least-once delivery with unique event_id and HMAC signatures for receiver idempotency." }, isKeyClarification: true },
      { id: "c3", category: "latency", question: { vi: "API phát sinh sự kiện có cần đợi đối tác trả lời xong mới trả 202 không?", en: "Should the ingestion API block waiting on partner HTTP responses?" }, answer: { vi: "Không, API phải trả 202 Accepted ngay (< 80ms) sau khi đẩy vào broker.", en: "No, ingestion returns 202 Accepted quickly (< 80ms) once queued." }, isKeyClarification: true },
      { id: "c4", category: "scale", question: { vi: "Điều gì xảy ra nếu 1 webhook liên tục lỗi quá số lần thử?", en: "What happens when a webhook exhausts all retries?" }, answer: { vi: "Đưa vào Dead Letter Queue (DLQ) để kiểm tra và replay thủ công.", en: "Route to a Dead Letter Queue (DLQ) for inspection and manual replay." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Nhận sự kiện bất đồng bộ qua Message Broker", en: "Ingest events asynchronously via Message Broker" }, isCore: true },
      { id: "fn-2", label: { vi: "Retry theo Exponential Backoff + Jitter", en: "Retry failures with Exponential Backoff + Jitter" }, isCore: true },
      { id: "fn-3", label: { vi: "Chuyển thư hỏng vào Dead Letter Queue (DLQ)", en: "Route exhausted deliveries to a Dead Letter Queue" }, isCore: true },
      { id: "fn-4", label: { vi: "Tạo ảnh avatar AI cho tài khoản", en: "Generate AI profile avatars" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Tách hoàn toàn tốc độ ingest khỏi tốc độ đối tác ngoài", en: "Decouple ingestion throughput from slow external receivers" }, isCore: true },
      { id: "nfr-2", label: { vi: "Chống bão retry dồn đồng bộ khi đối tác phục hồi", en: "Prevent synchronized retry storms on partner recovery" }, isCore: true },
      { id: "nfr-3", label: { vi: "Giữ tỉ lệ mất sự kiện = 0 trong phạm vi broker/DLQ", en: "Zero silent drops via durable broker + DLQ" }, isCore: true },
      { id: "nfr-4", label: { vi: "Render biểu đồ 3D offline", en: "Offline 3D chart rendering" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Event Producers", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 50, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Sync Webhook Caller", position: { x: 46, y: 50 }, config: { maxConcurrency: 8, maxQueueDepth: 40, processingLatencyMs: 20 } },
        { id: "ext1", kind: "external_service", label: "Partner Endpoints", position: { x: 84, y: 50 }, config: { maxConcurrency: 12, maxQueueDepth: 40, processingLatencyMs: 60, failureProbability: 0.15, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "app1", targetId: "ext1", baseLatencyMs: 12 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Event Producers", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 50, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "Ingest Gateway", position: { x: 26, y: 50 }, config: { maxConcurrency: 48, maxQueueDepth: 120, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitCapacity: 150, rateLimitRefillPerSec: 120 } },
        { id: "mq1", kind: "message_broker", label: "Webhook Broker + DLQ", position: { x: 46, y: 50 }, config: { maxConcurrency: 32, maxQueueDepth: 300, processingLatencyMs: 4, partitionCount: 8, consumerCount: 4, deliverySemantics: "at_least_once", maxDeliveryAttempts: 3, dlqEnabled: true, strategy: "least_connections" } },
        { id: "w1", kind: "worker", label: "Delivery Worker Pool", position: { x: 66, y: 50 }, config: { maxConcurrency: 24, maxQueueDepth: 120, processingLatencyMs: 15 } },
        { id: "ext1", kind: "external_service", label: "Partner Endpoints", position: { x: 88, y: 34 }, config: { maxConcurrency: 32, maxQueueDepth: 120, processingLatencyMs: 25, failureProbability: 0.04, isTerminal: true } },
        { id: "db1", kind: "sql_database", label: "Webhook Audit DB", position: { x: 88, y: 74 }, config: { maxConcurrency: 24, maxQueueDepth: 80, processingLatencyMs: 6, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "gw1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "gw1", targetId: "mq1", baseLatencyMs: 3 },
        { id: "e3", sourceId: "mq1", targetId: "w1", baseLatencyMs: 3 },
        { id: "e4", sourceId: "w1", targetId: "ext1", baseLatencyMs: 8 },
        { id: "e5", sourceId: "w1", targetId: "db1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 50,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "load_balancer"], ["message_broker"], ["worker"], ["external_service", "sql_database", "nosql_database"]],
      requireResilienceFeature: "rate_limit",
      maxP95LatencyMs: 150,
      maxErrorRate: 0.1,
      minCompletedRps: 38,
      minAvailabilityPct: 90,
      maxModeledMonthlyCostUsd: 4000,
    },
    requiredMethods: ["POST", "GET"],
    referenceEndpoints: [
      { id: "ep1", method: "POST", path: "/api/v1/webhooks/events", summary: { vi: "Đẩy sự kiện vào hàng đợi giao nhận", en: "Enqueue an outbound webhook event" }, requestSummary: "{ tenantId, eventType, eventId, payload }", responseSummary: "202 Accepted { deliveryId }", idempotencyOrAuthNote: { vi: "Internal Service Token + Idempotency eventId", en: "Service Auth + eventId deduplication" } },
      { id: "ep2", method: "GET", path: "/api/v1/webhooks/dlq", summary: { vi: "Xem các sự kiện thất bại trong DLQ", en: "List failed deliveries in Dead Letter Queue" }, requestSummary: "Query: ?tenantId=...", responseSummary: "200 OK { items: [...] }", idempotencyOrAuthNote: { vi: "Owner RBAC + HMAC signature verification notes", en: "Owner RBAC + HMAC signature verification" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "webhook_deliveries", storageEngine: "PostgreSQL / Kafka + Outbox", partitionOrIndexKey: "PARTITION BY (tenant_id), INDEX (status, next_retry_at)", fields: [{ name: "delivery_id", type: "UUID", constraint: "PRIMARY KEY" }, { name: "tenant_id", type: "UUID", constraint: "NOT NULL" }, { name: "attempt_count", type: "SMALLINT", constraint: "DEFAULT 0" }, { name: "status", type: "VARCHAR(16)", constraint: "PENDING|DELIVERED|DLQ" }], accessPattern: { vi: "Cập nhật trạng thái theo delivery_id và truy vấn lịch retry theo next_retry_at", en: "Status updates by delivery_id; retry scheduling by next_retry_at" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "reliability", question: { vi: "Tại sao phải thêm Full Jitter vào Exponential Backoff khi thử lại webhook?", en: "Why add Full Jitter to Exponential Backoff for webhook retries?" }, options: [{ id: "a", text: { vi: "Phân tán thời điểm retry để tránh thundering herd đánh sập đối tác vừa hồi phục", en: "Spreads retry timestamps to prevent synchronized thundering herds" } }, { id: "b", text: { vi: "Để xóa sạch DLQ tự động", en: "To wipe the DLQ automatically" } }, { id: "c", text: { vi: "Để biến HTTP thành UDP", en: "To switch HTTP to UDP" } }], correctOptionId: "a", explanation: { vi: "Không có jitter, mọi request lỗi cùng giây sẽ retry lại vào đúng cùng một giây.", en: "Without jitter, failed requests synchronize into repeated traffic spikes." }, selfReflectionPrompt: { vi: "Cân nhắc thêm circuit breaker riêng cho từng tenant đối tác.", en: "Consider per-partner circuit breakers to prevent noisy-neighbor queue clogging." } },
      { id: "to2", category: "data_consistency", question: { vi: "Đối tác nên làm gì để an toàn trước việc nhận trùng webhook (at-least-once)?", en: "How should webhook consumers handle at-least-once duplicate deliveries?" }, options: [{ id: "a", text: { vi: "Kiểm tra `event_id` trong bảng idempotency của họ trước khi xử lý nghiệp vụ", en: "Deduplicate using the delivered `event_id` in an idempotency store" } }, { id: "b", text: { vi: "Chặn mọi request POST", en: "Block all POST requests" } }, { id: "c", text: { vi: "Tắt kiểm tra chữ ký HMAC", en: "Disable HMAC verification" } }], correctOptionId: "a", explanation: { vi: "At-least-once có thể gửi lặp nếu ACK bị rớt; idempotency key bảo toàn tính đúng.", en: "Dropped ACKs can trigger redelivery; receiver idempotency preserves correctness." }, selfReflectionPrompt: { vi: "Cách chống replay attack bằng timestamp header + HMAC.", en: "Explain timestamp tolerance windows alongside HMAC signatures." } },
      { id: "to3", category: "operational_complexity", question: { vi: "Lợi ích của việc cô lập hàng đợi theo tenant hoặc endpoint chậm là gì?", en: "Why isolate slow partner endpoints from healthy ones in worker queues?" }, options: [{ id: "a", text: { vi: "Ngăn một đối tác chậm chiếm hết worker thread của các đối tác khác (head-of-line blocking)", en: "Prevents one slow endpoint from starving worker capacity for healthy partners" } }, { id: "b", text: { vi: "Để giảm số lượng HTTP status codes", en: "Reduces HTTP status codes" } }, { id: "c", text: { vi: "Để bỏ qua TLS", en: "Bypasses TLS" } }], correctOptionId: "a", explanation: { vi: "Bulkhead hoặc per-destination concurrency limits bảo vệ SLA toàn hệ thống.", en: "Per-destination concurrency caps or bulkheads prevent head-of-line blocking." }, selfReflectionPrompt: { vi: "Mô tả cách tổ chức tier/priority queues.", en: "Sketch how you would structure tiered or per-destination queues." } },
    ],
    modelSummary: {
      name: { vi: "Ingest Gateway + Partitioned Broker/DLQ + Worker Pool", en: "Ingest Gateway + Partitioned Broker/DLQ + Worker Pool" },
      summary: { vi: "Broker tách biệt producer khỏi endpoint đối tác chậm, retry với jitter và đẩy sự kiện hỏng quá giới hạn vào DLQ.", en: "Broker decouples producers from flaky partners, retries with jitter, and routes exhausted deliveries to DLQ." },
      keyDecisions: [
        { vi: "Message Broker buffer tải đột biến và đảm bảo độ bền.", en: "Durable Message Broker buffers spikes safely." },
        { vi: "Exponential backoff + jitter + DLQ tránh bão retry.", en: "Exponential backoff + jitter + DLQ stop retry storms." },
        { vi: "Ký HMAC-SHA256 + event_id hỗ trợ đối tác khử trùng.", en: "HMAC-SHA256 signing + event_id enable safe receiver idempotency." },
      ],
      tradeOffs: { vi: "Độ trễ giao nhận tăng thêm vài mili-giây qua hàng đợi và đòi hỏi vận hành DLQ replay.", en: "Adds minor async queue hop and requires DLQ monitoring/replay tooling." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Transactional Outbox + CDC (Debezium)", en: "Transactional Outbox + CDC Relay" }, summary: { vi: "Ghi webhook event cùng transaction DB nghiệp vụ rồi CDC đẩy ra Kafka.", en: "Writes events atomically into an Outbox table alongside business state before CDC relay." }, whenToChoose: { vi: "Khi không được phép mất hoặc sai lệch sự kiện so với state DB.", en: "When dual-write inconsistency between DB state and broker is unacceptable." }, pros: [{ vi: "Đảm bảo atomic giữa DB commit và event.", en: "Atomic consistency between DB writes and emitted events." }, { vi: "Không lo mất event nếu broker sập lúc commit.", en: "Zero lost events if broker is briefly unreachable." }], cons: [{ vi: "Thêm hạ tầng CDC connector và bảng outbox.", en: "Requires CDC infrastructure and outbox cleanup." }, { vi: "Độ phức tạp schema cao hơn.", en: "Higher operational setup." }] },
      { id: "alt2", name: { vi: "Per-Tenant Rate-Limited Priority Queues", en: "Per-Tenant Rate-Limited Priority Queues" }, summary: { vi: "Chia queue riêng cho tier trả phí / đối tác lỗi nhiều để cô lập triệt để.", en: "Separates noisy/slow partners into quarantine queues with strict concurrency caps." }, whenToChoose: { vi: "Khi nền tảng có hàng nghìn đối tác không đồng đều.", en: "At multi-tenant scale with frequent misbehaving endpoints." }, pros: [{ vi: "Cô lập noisy neighbor tuyệt đối.", en: "Complete noisy-neighbor bulkhead isolation." }, { vi: "Ưu tiên SLA cho gói Enterprise.", en: "Enforces tiered SLAs cleanly." }], cons: [{ vi: "Tăng số lượng queue cần theo dõi.", en: "More queues and routing rules to manage." }, { vi: "Phức tạp cơ chế di chuyển giữa queue.", en: "Dynamic quarantine promotion logic adds code complexity." }] },
    ],
  },

  // #17 — Distributed Web Crawler
  {
    navIndex: 16,
    relatedLessonSlugs: ["web-crawling-architecture", "bloom-filters", "dns-resolution"],
    promptStatement: {
      vi: "Thiết kế hệ thống Web Crawler phân tán thu thập hàng tỷ trang web: đảm bảo lịch sự (politeness), tránh lặp URL bằng Bloom Filter và tối ưu phân giải DNS.",
      en: "Design a Distributed Web Crawler indexing billions of pages with domain politeness, Bloom-filter URL deduplication, and local DNS caching.",
    },
    defaultCapacity: { dau: 1000, requestsPerUserPerDay: 100_000, readWriteRatio: 0.3, payloadKb: 120, retentionYears: 1, peakMultiplier: 3 },
    clarifications: [
      { id: "c1", category: "scale", question: { vi: "Quy mô trang cần thu thập mỗi tháng là bao nhiêu?", en: "How many pages should be crawled per month?" }, answer: { vi: "Khoảng 1–3 tỷ trang/tháng (~100M trang/ngày, trung bình ~1,150 pages/sec).", en: "1–3B pages/month (~100M pages/day, averaging ~1,150 pages/sec)." }, isKeyClarification: true },
      { id: "c2", category: "features", question: { vi: "Có cần tuân thủ robots.txt và giới hạn tốc độ theo domain không?", en: "Must we obey robots.txt and per-host politeness delays?" }, answer: { vi: "Bắt buộc, mỗi domain chỉ được crawl theo nhịp politeness riêng để tránh gây DoS.", en: "Mandatory: enforce per-domain politeness queues and robots.txt rules." }, isKeyClarification: true },
      { id: "c3", category: "latency", question: { vi: "Tại sao DNS resolver công cộng thường thành nút thắt của crawler?", en: "Why do public DNS resolvers bottleneck large crawlers?" }, answer: { vi: "Phân giải đồng bộ tốn 20–100ms; crawler cần bộ nhớ đệm DNS cục bộ riêng.", en: "Synchronous DNS lookups add 20–100ms; local DNS caching is critical." }, isKeyClarification: true },
      { id: "c4", category: "consistency", question: { vi: "Độ chính xác của bộ lọc trùng lặp URL?", en: "Can URL deduplication tolerate tiny false-positive rates?" }, answer: { vi: "Có, Bloom Filter chấp nhận ~0.1–1% false positive để tiết kiệm hàng chục GB RAM.", en: "Yes, a Bloom filter's ~0.1–1% false-positive rate saves massive RAM." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "URL Frontier phân tách hàng đợi ưu tiên và hàng đợi lịch sự theo host", en: "Two-stage URL Frontier (priority + per-host politeness queues)" }, isCore: true },
      { id: "fn-2", label: { vi: "Khử trùng lặp URL nhanh trong RAM bằng Bloom Filter", en: "Fast in-memory URL deduplication via Bloom Filters" }, isCore: true },
      { id: "fn-3", label: { vi: "Lưu trữ nội dung HTML đã tải xuống Object Storage", en: "Store crawled HTML blobs in Object Storage" }, isCore: true },
      { id: "fn-4", label: { vi: "Phát trực tiếp video 4K", en: "Live 4K video streaming" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Không bao giờ gửi dồn request tới cùng 1 host (Politeness)", en: "Strict per-host politeness rate limits" }, isCore: true },
      { id: "nfr-2", label: { vi: "Phân giải DNS tốc độ cao qua DNS Cache nội bộ", en: "Fast local DNS caching to avoid resolver stalls" }, isCore: true },
      { id: "nfr-3", label: { vi: "Chịu lỗi worker khi gặp bẫy crawler / timeout trang đích", en: "Fault tolerance against crawler traps and slow hosts" }, isCore: true },
      { id: "nfr-4", label: { vi: "Hỗ trợ thanh toán thẻ tín dụng", en: "Credit card checkout processing" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Frontier Seed", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 50, requestTimeoutMs: 2500 } },
        { id: "w1", kind: "worker", label: "Fetcher Worker", position: { x: 48, y: 50 }, config: { maxConcurrency: 10, maxQueueDepth: 60, processingLatencyMs: 30 } },
        { id: "db1", kind: "sql_database", label: "Page SQL DB", position: { x: 86, y: 50 }, config: { maxConcurrency: 8, maxQueueDepth: 50, processingLatencyMs: 25, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "w1", baseLatencyMs: 5 },
        { id: "e2", sourceId: "w1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Seed & Link Extractor", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 50, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "Frontier Coordinator", position: { x: 25, y: 50 }, config: { maxConcurrency: 48, maxQueueDepth: 120, processingLatencyMs: 4, rateLimitEnabled: true, rateLimitCapacity: 150, rateLimitRefillPerSec: 120 } },
        { id: "mq1", kind: "message_broker", label: "Politeness URL Frontier", position: { x: 44, y: 50 }, config: { maxConcurrency: 32, maxQueueDepth: 250, processingLatencyMs: 4, partitionCount: 16, consumerCount: 4, dlqEnabled: true } },
        { id: "w1", kind: "worker", label: "Crawler Fetcher Pool", position: { x: 64, y: 30 }, config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 14 } },
        { id: "dns1", kind: "dns", label: "Local DNS + Bloom Cache", position: { x: 64, y: 70 }, config: { hitRate: 0.92, hitLatencyMs: 2, missLatencyMs: 12, capacity: 256, ttlMs: 15_000, missTargetNodeId: "obj1" } },
        { id: "obj1", kind: "object_storage", label: "Crawled Content Store", position: { x: 86, y: 50 }, config: { maxConcurrency: 24, maxQueueDepth: 120, processingLatencyMs: 16, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "gw1", baseLatencyMs: 3 },
        { id: "e2", sourceId: "gw1", targetId: "mq1", baseLatencyMs: 3 },
        { id: "e3", sourceId: "mq1", targetId: "w1", baseLatencyMs: 3 },
        { id: "e4", sourceId: "w1", targetId: "dns1", baseLatencyMs: 2 },
        { id: "e5", sourceId: "dns1", targetId: "obj1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 50,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "load_balancer"], ["message_broker"], ["worker"], ["object_storage", "nosql_database", "sql_database"]],
      maxP95LatencyMs: 150,
      maxErrorRate: 0.08,
      minCompletedRps: 40,
      minAvailabilityPct: 92,
      maxModeledMonthlyCostUsd: 5000,
    },
    requiredMethods: ["POST", "GET"],
    referenceEndpoints: [
      { id: "ep1", method: "POST", path: "/api/v1/frontier/urls", summary: { vi: "Nạp danh sách URL mới qua Bloom Filter vào Frontier", en: "Submit discovered URLs through Bloom dedup into Frontier" }, requestSummary: "{ urls: string[], priority: number }", responseSummary: "202 Accepted { enqueuedCount }", idempotencyOrAuthNote: { vi: "Internal crawler auth + domain rate limit", en: "Internal service auth + domain politeness cap" } },
      { id: "ep2", method: "GET", path: "/api/v1/crawler/status/{domain}", summary: { vi: "Kiểm tra robots.txt cache và trạng thái crawl của domain", en: "Inspect cached robots.txt rules and crawl state for a domain" }, requestSummary: "Path: domain", responseSummary: "200 OK { allowed, nextCrawlAt }", idempotencyOrAuthNote: { vi: "Admin RBAC", en: "Admin RBAC" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "crawl_frontier_meta", storageEngine: "RocksDB / Cassandra + S3 Blobs", partitionOrIndexKey: "PARTITION KEY (domain_hash), CLUSTERING (next_allowed_at)", fields: [{ name: "url_hash", type: "BYTEA(16)", constraint: "PRIMARY KEY" }, { name: "domain_hash", type: "INT", constraint: "NOT NULL" }, { name: "next_allowed_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" }, { name: "blob_uri", type: "TEXT", constraint: "NULLABLE" }], accessPattern: { vi: "Gom URL cùng domain vào cùng worker shard để thực thi politeness lock-free", en: "Consistent-hash domain routing ensures single-worker politeness without global locks" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "scalability", question: { vi: "Làm thế nào định tuyến URL trong URL Frontier để đảm bảo lịch sự (politeness) theo từng domain?", en: "How should the URL Frontier partition URLs to enforce per-domain politeness?" }, options: [{ id: "a", text: { vi: "Hash theo hostname để mọi URL cùng domain đi vào đúng một hàng đợi/worker duy nhất", en: "Consistent-hash by hostname so one domain maps to one politeness queue" } }, { id: "b", text: { vi: "Chia ngẫu nhiên hoàn toàn giữa 100 worker", en: "Randomly scatter across 100 workers" } }, { id: "c", text: { vi: "Lưu toàn bộ HTML vào DNS cache", en: "Store HTML blobs in DNS cache" } }], correctOptionId: "a", explanation: { vi: "Gom cùng domain vào 1 hàng đợi back-queue giúp kiểm soát delay giữa 2 request dễ dàng.", en: "Per-host back-queues let a worker enforce politeness delays cleanly without distributed locks." }, selfReflectionPrompt: { vi: "Rủi ro nếu một domain cực lớn (như wikipedia.org) dồn vào 1 queue?", en: "How do you prevent huge domains from starving smaller queues?" } },
      { id: "to2", category: "performance", question: { vi: "Đặc tính quan trọng nhất của Bloom Filter khi kiểm tra URL đã crawl chưa?", en: "What is the defining accuracy property of a Bloom Filter for URL seen-sets?" }, options: [{ id: "a", text: { vi: "Không bao giờ có False Negative (khi không xóa), có thể có tỉ lệ nhỏ False Positive", en: "Zero false negatives (append-only) with a tunable small false-positive rate" } }, { id: "b", text: { vi: "Không bao giờ có False Positive", en: "Zero false positives" } }, { id: "c", text: { vi: "Lưu trữ toàn bộ nội dung HTML bên trong bit array", en: "Stores raw HTML inside its bit array" } }], correctOptionId: "a", explanation: { vi: "Bỏ qua nhầm 0.1% URL mới không nghiêm trọng, nhưng không tốn RAM lưu hàng tỷ chuỗi URL đầy đủ.", en: "Skipping 0.1% of unseen URLs is acceptable in exchange for 10x–20x memory savings." }, selfReflectionPrompt: { vi: "Cách xử lý khi cần re-crawl định kỳ (freshness)?", en: "How do you support periodic re-crawling if Bloom filters are append-only?" } },
      { id: "to3", category: "reliability", question: { vi: "Tại sao cần đặt giới hạn độ sâu URL và phát hiện chu trình nội dung (content fingerprint)?", en: "Why bound URL depth and track content fingerprints (SimHash/MD5)?" }, options: [{ id: "a", text: { vi: "Chống bẫy crawler vô hạn (infinite calendar/session URLs) và nội dung trùng lặp", en: "Avoid infinite crawler traps and duplicate content ingestion" } }, { id: "b", text: { vi: "Để tăng tốc độ quay đĩa HDD", en: "To spin HDD platters faster" } }, { id: "c", text: { vi: "Để tắt robots.txt", en: "To ignore robots.txt" } }], correctOptionId: "a", explanation: { vi: "Crawler trap có thể tạo vô hạn URL động khiến frontier phình to vô tận.", en: "Dynamic calendar or query-string traps generate unbounded fake URLs." }, selfReflectionPrompt: { vi: "Phân biệt SimHash và MD5 khi phát hiện trang gần giống nhau.", en: "Compare SimHash vs MD5 for near-duplicate page detection." } },
    ],
    modelSummary: {
      name: { vi: "Two-Stage URL Frontier + Worker Pool + Local DNS + Object Storage", en: "Two-Stage URL Frontier + Worker Pool + Local DNS + Object Storage" },
      summary: { vi: "Frontier phân hoạch lịch sự, worker fetcher song song, local DNS cache và Object Storage lưu HTML.", en: "Politeness-partitioned Frontier, parallel fetcher workers, local DNS caching, and Object Storage." },
      keyDecisions: [
        { vi: "Consistent hash domain vào queue riêng bảo toàn politeness.", en: "Host-affinity queues enforce politeness without global locks." },
        { vi: "Local DNS Cache + Bloom Filter giảm độ trễ và RAM.", en: "Local DNS cache + Bloom filter remove external bottlenecks." },
        { vi: "Object Storage thay SQL cho HTML blobs kích thước lớn.", en: "Object Storage scales cost-effectively for multi-TB HTML blobs." },
      ],
      tradeOffs: { vi: "Bloom Filter append-only đòi hỏi xoay vòng thế hệ theo chu kỳ để re-crawl.", en: "Append-only Bloom filters require periodic generational rotation for re-crawls." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Disk-Backed RocksDB Seen-Set + Partitioned Kafka", en: "Disk-Backed RocksDB Seen-Set + Partitioned Kafka" }, summary: { vi: "Thay Bloom Filter thuần RAM bằng RocksDB SSD để tránh false positive hoàn toàn.", en: "Uses NVMe-backed RocksDB for exact URL deduplication without false positives." }, whenToChoose: { vi: "Khi thu thập miền hẹp (vertical crawl) không được bỏ sót bất kỳ URL nào.", en: "For focused vertical crawls where zero false positives are required." }, pros: [{ vi: "Khử trùng lặp chính xác 100%.", en: "Exact 100% deduplication." }, { vi: "Hỗ trợ lưu timestamp lần crawl gần nhất.", en: "Stores last-crawled timestamps directly." }], cons: [{ vi: "Độ trễ I/O đĩa cao hơn RAM.", en: "Higher read/write IOPS than in-memory bitsets." }, { vi: "Chi phí NVMe SSD lớn ở quy mô hàng chục tỷ URL.", en: "Higher SSD cost at multi-billion URL scale." }] },
      { id: "alt2", name: { vi: "Headless Browser Rendering Tier (JS-heavy sites)", en: "Hybrid Static Fetcher + Headless Browser Pool" }, summary: { vi: "Đẩy riêng các trang SPA cần thực thi JS sang pool headless Chromium.", en: "Routes SPA/JS-rendered pages to an isolated headless browser worker pool." }, whenToChoose: { vi: "Khi dữ liệu mục tiêu chỉ render phía client.", en: "When target content is client-rendered via JavaScript." }, pros: [{ vi: "Thu thập được nội dung SPA/React.", en: "Extracts client-rendered SPA content." }, { vi: "Tách biệt pool nặng khỏi fetcher HTTP nhẹ.", en: "Isolates heavy browser workers from fast HTTP fetchers." }], cons: [{ vi: "Tốn CPU/RAM gấp 20–50x mỗi trang.", en: "20x–50x higher CPU/RAM per fetched page." }, { vi: "Tốc độ crawl chậm hơn nhiều.", en: "Significantly lower throughput." }] },
    ],
  },

  // #18 — Full-Text Search & Autocomplete Engine
  {
    navIndex: 17,
    relatedLessonSlugs: ["search-engines-and-inverted-indexes", "cache-aside", "database-sharding"],
    promptStatement: {
      vi: "Thiết kế hệ thống Tìm kiếm Toàn văn & Gợi ý Từ khóa (Search & Autocomplete) trên hàng trăm triệu tài liệu với độ trễ p95 dưới 90ms.",
      en: "Design a Full-Text Search & Autocomplete Engine across hundreds of millions of documents with sub-90ms p95 query latency.",
    },
    defaultCapacity: { dau: 15_000_000, requestsPerUserPerDay: 15, readWriteRatio: 0.95, payloadKb: 2, retentionYears: 3, peakMultiplier: 4 },
    clarifications: [
      { id: "c1", category: "scale", question: { vi: "Tỉ lệ tìm kiếm/gợi ý so với đánh chỉ mục tài liệu mới?", en: "What is the query-to-index ratio?" }, answer: { vi: "95% truy vấn tìm kiếm/autocomplete, 5% ghi cập nhật chỉ mục.", en: "95% search/autocomplete queries, 5% document indexing writes." }, isKeyClarification: true },
      { id: "c2", category: "latency", question: { vi: "Ngân sách độ trễ cho autocomplete vs full-text search?", en: "What are the latency SLOs for autocomplete vs full-text search?" }, answer: { vi: "Autocomplete p95 < 50ms; Full-text search p95 < 100ms.", en: "Autocomplete p95 < 50ms; Full-text search p95 < 100ms." }, isKeyClarification: true },
      { id: "c3", category: "consistency", question: { vi: "Tài liệu mới đăng có cần xuất hiện ngay trong kết quả tìm kiếm không?", en: "Must newly published documents appear immediately in search?" }, answer: { vi: "Chấp nhận Near-Real-Time (trễ 1–5 giây qua async indexing pipeline).", en: "Near-real-time (1–5s delay via async indexing pipeline) is acceptable." }, isKeyClarification: true },
      { id: "c4", category: "features", question: { vi: "Tìm kiếm đa cụm shard hoạt động thế nào?", en: "How do multi-shard search queries aggregate scores?" }, answer: { vi: "Mô hình scatter-gather, có cache tiền tố nóng phía trước.", en: "Scatter-gather across index shards fronted by hot-query/prefix caching." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Truy vấn Inverted Index phân mảnh với xếp hạng BM25/TF-IDF", en: "Sharded Inverted Index search with BM25/TF-IDF ranking" }, isCore: true },
      { id: "fn-2", label: { vi: "Gợi ý tiền tố (Prefix Autocomplete) từ bộ nhớ đệm nhanh", en: "Fast prefix autocomplete served from in-memory cache/trie" }, isCore: true },
      { id: "fn-3", label: { vi: "Pipeline đánh chỉ mục bất đồng bộ tách khỏi đường đọc", en: "Async indexing pipeline decoupled from search queries" }, isCore: true },
      { id: "fn-4", label: { vi: "Lưu trữ video livestream thô", en: "Raw livestream video archival" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Độ trễ p95 < 95ms với tỷ lệ hit cao cho truy vấn lặp", en: "p95 < 95ms with hot-query & prefix cache shielding" }, metricTarget: "< 95ms", isCore: true },
      { id: "nfr-2", label: { vi: "Đánh chỉ mục gần thời gian thực (1–5 giây)", en: "Near real-time indexing (1–5s)" }, isCore: true },
      { id: "nfr-3", label: { vi: "Khả dụng >= 99.9%", en: "Availability >= 99.9%" }, metricTarget: "99.9%", isCore: true },
      { id: "nfr-4", label: { vi: "Giao dịch tài chính ACID đa ngân hàng", en: "Cross-bank ACID settlement" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Search Users", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 85, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Search API", position: { x: 46, y: 50 }, config: { maxConcurrency: 12, maxQueueDepth: 60, processingLatencyMs: 24 } },
        { id: "db1", kind: "sql_database", label: "Monolith SQL LIKE", position: { x: 84, y: 50 }, config: { maxConcurrency: 8, maxQueueDepth: 40, processingLatencyMs: 36, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "app1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Search Users", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 85, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "Search Gateway", position: { x: 26, y: 50 }, config: { maxConcurrency: 64, maxQueueDepth: 150, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitCapacity: 200, rateLimitRefillPerSec: 180, strategy: "least_connections" } },
        { id: "cache1", kind: "cache", label: "Hot Query & Prefix Cache", position: { x: 48, y: 50 }, config: { hitRate: 0.85, hitLatencyMs: 2, missLatencyMs: 8, capacity: 256, ttlMs: 10_000, evictionPolicy: "lfu", singleflightEnabled: true, missTargetNodeId: "srch1" } },
        { id: "srch1", kind: "search_service", label: "Search Shard 1", position: { x: 70, y: 28 }, config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 18 } },
        { id: "srch2", kind: "search_service", label: "Search Shard 2", position: { x: 70, y: 72 }, config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 18 } },
        { id: "db1", kind: "nosql_database", label: "Document Source Store", position: { x: 90, y: 50 }, config: { maxConcurrency: 24, maxQueueDepth: 100, processingLatencyMs: 12, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "gw1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "gw1", targetId: "cache1", baseLatencyMs: 3 },
        { id: "e3", sourceId: "cache1", targetId: "srch1", baseLatencyMs: 3 },
        { id: "e4", sourceId: "cache1", targetId: "srch2", baseLatencyMs: 3 },
        { id: "e5", sourceId: "srch1", targetId: "db1", baseLatencyMs: 4 },
        { id: "e6", sourceId: "srch2", targetId: "db1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 85,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "load_balancer"], ["cache", "cdn"], ["search_service", "app_server"], ["nosql_database", "sql_database"]],
      maxP95LatencyMs: 95,
      maxErrorRate: 0.05,
      minCompletedRps: 70,
      minAvailabilityPct: 95,
      maxModeledMonthlyCostUsd: 5000,
    },
    requiredMethods: ["GET", "POST"],
    referenceEndpoints: [
      { id: "ep1", method: "GET", path: "/api/v1/search?q={query}&page=1", summary: { vi: "Tìm kiếm toàn văn phân trang", en: "Full-text ranked search query" }, requestSummary: "Query: q, filters, cursor", responseSummary: "200 OK { hits, totalEstimated, tookMs }", idempotencyOrAuthNote: { vi: "Public rate-limited + query cache", en: "Rate-limited + cached hot queries" } },
      { id: "ep2", method: "GET", path: "/api/v1/autocomplete?prefix={p}", summary: { vi: "Gợi ý top-10 tiền tố tức thì", en: "Top-10 prefix autocomplete suggestions" }, requestSummary: "Query: prefix (min 2 chars)", responseSummary: "200 OK { suggestions: [...] }", idempotencyOrAuthNote: { vi: "Edge/Redis LFU cache + client debounce", en: "Edge/Redis LFU cache + client debouncing" } },
      { id: "ep3", method: "POST", path: "/api/v1/documents/index", summary: { vi: "Đẩy tài liệu vào pipeline đánh chỉ mục", en: "Submit document updates for async indexing" }, requestSummary: "{ docId, title, body, updatedAt }", responseSummary: "202 Accepted { indexJobId }", idempotencyOrAuthNote: { vi: "Service JWT + monotonic docVersion upsert", en: "Service JWT + docVersion idempotency check" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "inverted_index_postings", storageEngine: "Elasticsearch / OpenSearch Segments", partitionOrIndexKey: "SHARD BY hash(doc_id) -> per-shard inverted term dictionary", fields: [{ name: "term", type: "KEYWORD", constraint: "FST INDEXED" }, { name: "postings", type: "COMPRESSED_DOC_IDS", constraint: "BM25 FREQ/POS" }, { name: "doc_id", type: "UUID", constraint: "ROUTING KEY" }], accessPattern: { vi: "Scatter-gather theo term trên các shard phân hoạch theo document_id", en: "Scatter-gather term postings across document-partitioned index shards" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "scalability", question: { vi: "So với phân mảnh theo từ khóa (term-partitioned), vì sao đa số hệ thống search lớn phân mảnh theo tài liệu (document-partitioned)?", en: "Why do most large search engines shard by document ID rather than by term?" }, options: [{ id: "a", text: { vi: "Cân bằng tải đều hơn, dễ cập nhật 1 tài liệu cục bộ và chịu lỗi mất 1 shard tốt hơn", en: "Balances query/write load evenly, keeps single-doc updates local, and degrades gracefully" } }, { id: "b", text: { vi: "Không cần tokenizing văn bản", en: "Skips text tokenization" } }, { id: "c", text: { vi: "Giảm số lượng API", en: "Reduces API endpoints" } }], correctOptionId: "a", explanation: { vi: "Phân mảnh theo từ dễ gây hot-shard cho từ phổ biến và ghi sửa toàn cụm cho 1 tài liệu.", en: "Term sharding creates severe hot-term shards and multi-shard indexing fan-out." }, selfReflectionPrompt: { vi: "Nhược điểm tail latency của scatter-gather trên nhiều shard là gì?", en: "What is the tail-latency risk of scatter-gather across N shards?" } },
      { id: "to2", category: "performance", question: { vi: "Kỹ thuật tối ưu phía client & cache nào giúp giảm 70% QPS thừa cho Autocomplete?", en: "Which client + cache optimization cuts unnecessary autocomplete QPS dramatically?" }, options: [{ id: "a", text: { vi: "Client debounce (150-250ms) + Cache tiền tố nóng LFU", en: "Client debouncing (150-250ms) + LFU prefix caching" } }, { id: "b", text: { vi: "Gửi query lên Primary SQL bằng LIKE '%prefix%' mỗi lần gõ phím", en: "Run SQL LIKE '%prefix%' on every keystroke" } }, { id: "c", text: { vi: "Tắt cache và tăng timeout", en: "Disable cache and raise timeouts" } }], correctOptionId: "a", explanation: { vi: "Debounce tránh bắn request giữa từng ký tự gõ nhanh, còn LFU giữ các tiền tố phổ biến nhất.", en: "Debouncing batches fast keystrokes while LFU caches keep popular prefixes warm." }, selfReflectionPrompt: { vi: "So sánh Trie trong RAM với FST / Redis Sorted Set cho autocomplete.", en: "Compare in-memory Trie vs FST / Redis Sorted Sets for prefix lookup." } },
      { id: "to3", category: "data_consistency", question: { vi: "Tại sao hệ thống search thường tách ghi qua hàng đợi bất đồng bộ (Near Real-Time)?", en: "Why is search indexing typically decoupled asynchronously (Near Real-Time)?" }, options: [{ id: "a", text: { vi: "Gộp batch segment refresh và giữ ổn định hiệu năng đọc tìm kiếm", en: "Batches immutable segment merges and shields search query latency" } }, { id: "b", text: { vi: "Để xóa bỏ Primary Database", en: "To delete the primary database" } }, { id: "c", text: { vi: "Để chạy giao dịch 2PC", en: "To run 2PC transactions" } }], correctOptionId: "a", explanation: { vi: "Xây inverted index theo từng batch/segment tránh khóa liên tục trên đường đọc.", en: "Batched segment commits avoid continuous write contention on read caches." }, selfReflectionPrompt: { vi: "Khi nào cần hybrid boost kết quả mới vừa tạo?", en: "When would you overlay recently created items from primary store?" } },
    ],
    modelSummary: {
      name: { vi: "Search Gateway + Prefix/Query Cache + Sharded Search + NoSQL", en: "Search Gateway + Prefix/Query Cache + Sharded Search + NoSQL" },
      summary: { vi: "Cache truy vấn nóng + tiền tố LFU phía trước cụm Search Shards giúp đạt p95 thấp ổn định.", en: "LFU query/prefix cache fronting sharded search nodes maintains consistently low p95 latency." },
      keyDecisions: [
        { vi: "Document-partitioned search shards + LFU prefix cache.", en: "Document-partitioned search shards + LFU prefix caching." },
        { vi: "Gateway Rate Limiting bảo vệ trước bot cào truy vấn nặng.", en: "Gateway rate limiting blocks expensive wildcard/bot abuse." },
        { vi: "Tách luồng đánh chỉ mục bất đồng bộ khỏi Source Store.", en: "Decoupled indexing from primary Source Store." },
      ],
      tradeOffs: { vi: "Tài liệu mới trễ vài giây mới xuất hiện trên chỉ mục tìm kiếm (NRT).", en: "Near-real-time lag (1–5s) before new documents become searchable." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "In-Memory Trie Cluster riêng cho Autocomplete", en: "Dedicated In-Memory Trie Cluster for Autocomplete" }, summary: { vi: "Tách hẳn dịch vụ Trie lưu top-k gợi ý trong RAM với snapshot định kỳ.", en: "Isolates prefix autocomplete into a dedicated read-only in-memory Trie fleet." }, whenToChoose: { vi: "Khi autocomplete chiếm > 80% tải và cần p99 < 15ms.", en: "When autocomplete dominates QPS and demands sub-15ms p99." }, pros: [{ vi: "Tra cứu O(prefix_length) cực nhanh.", en: "O(prefix_length) memory lookups." }, { vi: "Tách biệt tải gõ phím khỏi cụm search nặng.", en: "Isolates keystroke bursts from full-text shards." }], cons: [{ vi: "Tốn RAM và quy trình rebuild Trie định kỳ.", en: "RAM footprint and periodic Trie rebuild pipeline." }, { vi: "Thêm một cụm dịch vụ cần vận hành.", en: "Additional service fleet to operate." }] },
      { id: "alt2", name: { vi: "PostgreSQL GIN Full-Text + Redis Cache", en: "PostgreSQL GIN Full-Text + Redis Cache" }, summary: { vi: "Dùng tsvector/GIN index ngay trên PostgreSQL Read Replicas cho quy mô vừa.", en: "Uses PostgreSQL GIN tsvector indexes on read replicas at modest scale." }, whenToChoose: { vi: "Dưới 20 triệu bản ghi khi cần giữ hạ tầng tối giản.", en: "Under ~20M records when minimizing stack complexity." }, pros: [{ vi: "Không cần vận hành cụm Elasticsearch riêng.", en: "No separate search cluster to maintain." }, { vi: "Đồng bộ dữ liệu tức thời với SQL.", en: "Immediate transactional consistency with SQL." }], cons: [{ vi: "Khó mở rộng ranking phức tạp & phân mảnh lớn.", en: "Limited distributed BM25 ranking and shard scalability." }, { vi: "Truy vấn từ khóa phổ biến dễ gây nặng I/O DB.", en: "High-frequency terms can strain DB I/O." }] },
    ],
  },

  // #19 — Distributed Telemetry & SLO Pipeline
  {
    navIndex: 18,
    relatedLessonSlugs: ["logging-metrics-and-tracing", "sli-slo-and-sla", "realtime-data-streaming"],
    promptStatement: {
      vi: "Thiết kế Pipeline Thu thập Telemetry (Logs, Metrics, Distributed Traces) & Cảnh báo SLO Error Budget cho hàng nghìn microservice mà không làm nghẽn ứng dụng.",
      en: "Design a high-throughput Telemetry Ingestion & SLO Error-Budget Alerting Pipeline for thousands of microservices without impacting app latency.",
    },
    defaultCapacity: { dau: 5_000, requestsPerUserPerDay: 200_000, readWriteRatio: 0.05, payloadKb: 1.5, retentionYears: 1, peakMultiplier: 4 },
    clarifications: [
      { id: "c1", category: "scale", question: { vi: "Đặc thù tải ghi so với tải đọc dashboard/alerting?", en: "What is the write-to-read ratio for telemetry?" }, answer: { vi: "Ghi rất nặng (~95% writes, hàng trăm nghìn events/s), đọc chỉ ~5% cho dashboard và alert rules.", en: "Extremely write-heavy (~95% writes) with ~5% dashboard & alerting reads." }, isKeyClarification: true },
      { id: "c2", category: "consistency", question: { vi: "Nếu pipeline telemetry bị quá tải có được làm sập app chính không?", en: "Can telemetry backpressure ever block application request paths?" }, answer: { vi: "Tuyệt đối không: phải buffer bất đồng bộ, dùng load shedding hoặc tail-sampling.", en: "Never: use async buffering, bounded memory, and load shedding / sampling." }, isKeyClarification: true },
      { id: "c3", category: "features", question: { vi: "Làm sao tránh bùng nổ chuỗi thời gian (high-cardinality metrics)?", en: "How do we prevent high-cardinality metric explosions?" }, answer: { vi: "Cấm nhãn vô hạn như user_id/request_id trong metrics; đẩy chúng sang logs/traces.", en: "Forbid unbounded labels (user_id/request_id) in metrics; reserve them for traces/logs." }, isKeyClarification: true },
      { id: "c4", category: "latency", question: { vi: "Độ trễ chấp nhận từ lúc phát sinh lỗi tới khi alert SLO cháy budget?", en: "What is the acceptable alert evaluation lag?" }, answer: { vi: "Dưới 30–60 giây.", en: "Under 30–60 seconds." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Thu thập bất đồng bộ logs/metrics/traces qua Gateway & Message Broker", en: "Async ingest of logs/metrics/traces via Gateway + Broker" }, isCore: true },
      { id: "fn-2", label: { vi: "Tính toán SLI/SLO burn-rate và phát cảnh báo tự động", en: "Compute SLI/SLO burn-rate windows and trigger alerts" }, isCore: true },
      { id: "fn-3", label: { vi: "Lấy mẫu trace (head/tail sampling) và nén dữ liệu lưu trữ", en: "Apply trace sampling and store compressed telemetry" }, isCore: true },
      { id: "fn-4", label: { vi: "Đặt phòng khách sạn trực tuyến", en: "Online hotel room booking" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Chịu tải ghi cao và xả tải có kiểm soát (load shedding) khi bão log", en: "Sustain write bursts with graceful load shedding during log storms" }, isCore: true },
      { id: "nfr-2", label: { vi: "Không bao giờ block đường găng của dịch vụ phát sinh", en: "Zero blocking impact on emitting microservices" }, isCore: true },
      { id: "nfr-3", label: { vi: "Giới hạn cardinality nhãn metrics", en: "Strict metric label cardinality bounds" }, isCore: true },
      { id: "nfr-4", label: { vi: "Hỗ trợ thanh toán tiền mặt khi giao hàng", en: "Cash-on-delivery checkout" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Microservice Agents", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 100, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Collector Monolith", position: { x: 48, y: 50 }, config: { maxConcurrency: 8, maxQueueDepth: 40, processingLatencyMs: 22 } },
        { id: "db1", kind: "sql_database", label: "Single SQL Metrics", position: { x: 86, y: 50 }, config: { maxConcurrency: 6, maxQueueDepth: 35, processingLatencyMs: 25, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "app1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Microservice Agents", position: { x: 8, y: 50 }, config: { arrivalKind: "poisson", rps: 100, requestTimeoutMs: 2500 } },
        { id: "gw1", kind: "api_gateway", label: "OTel Collector Gateway", position: { x: 26, y: 50 }, config: { maxConcurrency: 64, maxQueueDepth: 200, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitCapacity: 250, rateLimitRefillPerSec: 220, loadSheddingEnabled: true } },
        { id: "mq1", kind: "message_broker", label: "Telemetry Stream (Kafka)", position: { x: 46, y: 50 }, config: { maxConcurrency: 48, maxQueueDepth: 400, processingLatencyMs: 4, partitionCount: 16, consumerCount: 6, dlqEnabled: true } },
        { id: "w1", kind: "worker", label: "SLO Aggregator Workers", position: { x: 66, y: 50 }, config: { maxConcurrency: 28, maxQueueDepth: 150, processingLatencyMs: 12 } },
        { id: "db1", kind: "nosql_database", label: "TSDB & Trace Store", position: { x: 88, y: 50 }, config: { maxConcurrency: 36, maxQueueDepth: 150, processingLatencyMs: 10, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "gw1", baseLatencyMs: 3 },
        { id: "e2", sourceId: "gw1", targetId: "mq1", baseLatencyMs: 3 },
        { id: "e3", sourceId: "mq1", targetId: "w1", baseLatencyMs: 3 },
        { id: "e4", sourceId: "w1", targetId: "db1", baseLatencyMs: 4 },
      ],
    },
    benchmarkRps: 100,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["api_gateway", "load_balancer"], ["message_broker"], ["worker"], ["nosql_database", "object_storage", "sql_database"]],
      requireResilienceFeature: "load_shedding",
      maxP95LatencyMs: 110,
      maxErrorRate: 0.05,
      minCompletedRps: 85,
      minAvailabilityPct: 95,
      maxModeledMonthlyCostUsd: 5500,
    },
    requiredMethods: ["POST", "GET"],
    referenceEndpoints: [
      { id: "ep1", method: "POST", path: "/v1/telemetry/ingest", summary: { vi: "Nạp batch OTLP metrics/logs/traces", en: "Ingest batched OTLP metrics, logs, and spans" }, requestSummary: "Protobuf batch { resourceSpans | resourceMetrics }", responseSummary: "202 Accepted", idempotencyOrAuthNote: { vi: "Service API Key + Per-tenant Rate Limit & Load Shedding", en: "Service Key + Per-tenant Rate Limit & Load Shedding" } },
      { id: "ep2", method: "GET", path: "/v1/slo/{serviceId}/budget", summary: { vi: "Truy vấn SLI và error budget còn lại", en: "Query service SLI and remaining error budget" }, requestSummary: "Query: ?window=28d", responseSummary: "200 OK { sloTarget, burnRate, remainingPct }", idempotencyOrAuthNote: { vi: "RBAC Authenticated Read", en: "RBAC Authenticated Read" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "slo_rollup_buckets", storageEngine: "Time-Series / Columnar Store (ClickHouse/TSDB)", partitionOrIndexKey: "PARTITION BY (date), ORDER BY (service_id, metric_name, bucket_ts)", fields: [{ name: "service_id", type: "VARCHAR(64)", constraint: "NOT NULL" }, { name: "bucket_ts", type: "TIMESTAMPTZ", constraint: "NOT NULL" }, { name: "good_events", type: "BIGINT", constraint: "NOT NULL" }, { name: "total_events", type: "BIGINT", constraint: "NOT NULL" }], accessPattern: { vi: "Ghi nối tiếp theo batch (LSM/columnar) và quét dải thời gian theo service_id", en: "Append-only batch ingestion and fast time-range rollups per service_id" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "scalability", question: { vi: "Tại sao gắn `request_id` hoặc `user_id` làm label trong Prometheus/TSDB metrics là sai lầm kiến trúc?", en: "Why is attaching `request_id` or `user_id` as a time-series metric label an anti-pattern?" }, options: [{ id: "a", text: { vi: "Gây bùng nổ cardinality khiến bộ nhớ index TSDB tràn và OOM", en: "Causes unbounded series cardinality explosion and TSDB OOM" } }, { id: "b", text: { vi: "Làm giảm tốc độ mạng LAN", en: "Slows down Ethernet switches" } }, { id: "c", text: { vi: "Làm mất khóa chính SQL", en: "Breaks SQL primary keys" } }], correctOptionId: "a", explanation: { vi: "Mỗi tổ hợp nhãn tạo một time series riêng; ID vô hạn phá hủy RAM của TSDB.", en: "Each unique label tuple creates a new series; unbounded IDs exhaust TSDB RAM." }, selfReflectionPrompt: { vi: "Dùng công cụ nào (traces vs logs) khi cần lọc theo user_id?", en: "Which telemetry pillar (traces vs logs) safely indexes user_id?" } },
      { id: "to2", category: "performance", question: { vi: "Ưu điểm của Tail-based Trace Sampling so với Head-based Sampling là gì?", en: "What advantage does Tail-based Trace Sampling hold over Head-based Sampling?" }, options: [{ id: "a", text: { vi: "Giữ lại được 100% các trace bị lỗi hoặc có độ trễ p99 cao sau khi request hoàn tất", en: "Retains 100% of error and high-latency traces after observing the full outcome" } }, { id: "b", text: { vi: "Không cần đệm span trong bộ nhớ", en: "Requires zero span buffering" } }, { id: "c", text: { vi: "Không cần traceparent header", en: "Eliminates W3C traceparent headers" } }], correctOptionId: "a", explanation: { vi: "Head sampling quyết định ngẫu nhiên ngay từ đầu trước khi biết request có lỗi hay chậm không.", en: "Head sampling decides at hop 1 before errors or tail latency occur." }, selfReflectionPrompt: { vi: "Chi phí bộ nhớ và định tuyến theo traceId của tail sampling là gì?", en: "Note the trace-affinity routing and RAM buffering cost of tail sampling." } },
      { id: "to3", category: "reliability", question: { vi: "Khi bão log (log storm) xảy ra từ một dịch vụ đang lỗi, collector nên làm gì?", en: "How should the collector respond to a sudden log storm from a crashing service?" }, options: [{ id: "a", text: { vi: "Kích hoạt Load Shedding / rate limit theo tenant để bảo vệ các dịch vụ khỏe mạnh khác", en: "Enforce per-tenant rate limiting and load shedding to protect healthy telemetry" } }, { id: "b", text: { vi: "Chặn ngược lại app chính đến khi ghi xong hết log", en: "Block upstream application threads until every log flushes" } }, { id: "c", text: { vi: "Tắt alert SLO", en: "Disable SLO alerting" } }], correctOptionId: "a", explanation: { vi: "Telemetry là hệ thống quan sát, không bao giờ được gây sập dây chuyền cho workload chính.", en: "Observability pipelines must shed excess load gracefully rather than blocking apps." }, selfReflectionPrompt: { vi: "Thứ tự ưu tiên giữ lại dữ liệu khi shed load (metrics/errors trước debug logs).", en: "Which telemetry signals should be prioritized over debug logs during shedding?" } },
    ],
    modelSummary: {
      name: { vi: "OTel Load-Shedding Gateway + Kafka Stream + Aggregators + TSDB", en: "OTel Load-Shedding Gateway + Kafka Stream + Aggregators + TSDB" },
      summary: { vi: "Gateway có rate limit & load shedding đẩy stream qua Kafka sang Aggregator Workers và TSDB/NoSQL ghi nhanh.", en: "Load-shedding Gateway streams through Kafka into Aggregator Workers and write-optimized TSDB storage." },
      keyDecisions: [
        { vi: "Bật Load Shedding + Rate Limit bảo vệ trước bão log.", en: "Enable load shedding and per-tenant rate limits against log storms." },
        { vi: "Buffer qua Kafka tách thu thập khỏi xử lý/lưu trữ.", en: "Kafka decouples ingestion spikes from storage writes." },
        { vi: "Dùng NoSQL/TSDB tối ưu ghi append-only thay vì SQL truyền thống.", en: "Use write-optimized TSDB/NoSQL instead of row-locked SQL." },
      ],
      tradeOffs: { vi: "Load shedding có thể rớt bớt debug logs khi quá tải; streaming thêm độ trễ tổng hợp vài giây.", en: "Shedding drops low-priority debug logs under overload; streaming adds seconds of rollup lag." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Sidecar Collector + Direct Object Storage (Parquet)", en: "Node Sidecar Agents + Direct Object Storage (Parquet)" }, summary: { vi: "Gom và nén log dạng Parquet thẳng lên S3/Object Storage để tối ưu chi phí lưu trữ dài hạn.", en: "Batches and compacts logs into Parquet files directly on Object Storage." }, whenToChoose: { vi: "Khi chi phí TSDB/Elasticsearch quá lớn cho lưu trữ audit dài hạn.", en: "For long-term cost-efficient audit and compliance retention." }, pros: [{ vi: "Chi phí lưu trữ rẻ hơn gấp 5–10x.", en: "5x–10x cheaper storage footprint." }, { vi: "Giảm vận hành cụm TSDB khổng lồ.", en: "Smaller operational footprint for cold logs." }], cons: [{ vi: "Truy vấn chậm hơn (phút thay vì mili-giây).", en: "Slower ad-hoc query latency." }, { vi: "Không phù hợp cảnh báo SLO thời gian thực.", en: "Unsuitable alone for real-time SLO burn alerts." }] },
      { id: "alt2", name: { vi: "Pull-based Metrics Scraping + Push Traces", en: "Hybrid Pull-Based Metrics + Push Traces" }, summary: { vi: "Prometheus kéo `/metrics` định kỳ còn traces đẩy qua OTLP stream.", en: "Scrapes `/metrics` via pull-model while streaming traces over OTLP push." }, whenToChoose: { vi: "Trong cụm Kubernetes nội bộ có service discovery sẵn.", en: "Inside Kubernetes clusters with native service discovery." }, pros: [{ vi: "Tự động kiểm tra sức khỏe target khi scrape.", en: "Scraping doubles as implicit liveness observation." }, { vi: "Kiểm soát nhịp thu thập tại trung tâm.", en: "Centralized scrape interval control." }], cons: [{ vi: "Khó scrape các job chạy ngắn (serverless/batch).", en: "Short-lived batch jobs require pushgateways." }, { vi: "Cần chia shard scraper khi số pod rất lớn.", en: "Requires scraper sharding at massive pod counts." }] },
    ],
  },

  // #20 — Global Multi-Tenant Active-Active SaaS
  {
    navIndex: 19,
    relatedLessonSlugs: [
      "multi-tenancy-and-tenant-isolation",
      "multi-region-architecture",
      "bulkhead-pattern",
      "disaster-recovery-rpo-and-rto",
    ],
    promptStatement: {
      vi: "Thiết kế nền tảng SaaS B2B Đa người thuê Toàn cầu (Multi-Tenant Active-Active): cô lập tenant tránh noisy neighbor, định tuyến đa vùng và đảm bảo RPO/RTO thấp.",
      en: "Design a Global Multi-Tenant Active-Active SaaS Platform isolating noisy neighbors with bulkheads/rate limits while sustaining low RPO/RTO across regions.",
    },
    defaultCapacity: { dau: 30_000_000, requestsPerUserPerDay: 18, readWriteRatio: 0.85, payloadKb: 3, retentionYears: 5, peakMultiplier: 4 },
    clarifications: [
      { id: "c1", category: "features", question: { vi: "Khách hàng gồm các gói Free/SMB lẫn Enterprise yêu cầu cô lập riêng không?", en: "Do tenants span Free/SMB tiers and Enterprise compliance tiers?" }, answer: { vi: "Có, cần mô hình lai Pool (chia sẻ cho SMB) và Silo/Bridge cho Enterprise, chống noisy neighbor.", en: "Yes: Pool isolation for SMB/Free and Silo/Bulkhead isolation for Enterprise tenants." }, isKeyClarification: true },
      { id: "c2", category: "consistency", question: { vi: "Mục tiêu RPO/RTO khi mất toàn bộ một region cloud?", en: "What are the RPO/RTO targets during a full cloud region outage?" }, answer: { vi: "RTO < 30 giây nhờ active-active multi-region failover; RPO tính bằng giây.", en: "RTO < 30s via active-active multi-region failover; RPO in seconds." }, isKeyClarification: true },
      { id: "c3", category: "security", question: { vi: "Cách chống rò rỉ dữ liệu chéo tenant (cross-tenant BOLA)?", en: "How do we prevent cross-tenant data leaks (BOLA)?" }, answer: { vi: "Ép buộc tenant_id từ token đã xác thực + PostgreSQL Row-Level Security (RLS).", en: "Derive tenant_id strictly from verified auth claims + PostgreSQL Row-Level Security (RLS)." }, isKeyClarification: true },
      { id: "c4", category: "latency", question: { vi: "Ngân sách độ trễ p95?", en: "What is the p95 latency target?" }, answer: { vi: "p95 < 110ms.", en: "p95 < 110ms." }, isKeyClarification: false },
    ],
    functional: [
      { id: "fn-1", label: { vi: "Định tuyến toàn cầu Active-Active giữa 2+ vùng địa lý", en: "Active-Active global routing across 2+ regions" }, isCore: true },
      { id: "fn-2", label: { vi: "Cô lập tài nguyên theo Tenant (Bulkhead + Per-Tenant Rate Limit)", en: "Tenant isolation via Bulkheads + Per-Tenant Rate Limits" }, isCore: true },
      { id: "fn-3", label: { vi: "Áp dụng Row-Level Security (RLS) chống truy cập chéo tenant", en: "Enforce Row-Level Security (RLS) against cross-tenant access" }, isCore: true },
      { id: "fn-4", label: { vi: "Chỉnh sửa video 3D trực tiếp", en: "In-browser 3D video transcoding" }, isCore: false },
    ],
    nonFunctional: [
      { id: "nfr-1", label: { vi: "Một tenant quá tải không làm suy giảm SLA các tenant khác", en: "Noisy neighbor burst must not degrade other tenants' SLAs" }, isCore: true },
      { id: "nfr-2", label: { vi: "RTO < 30s khi sập 1 region, p95 < 110ms", en: "Sub-30s regional failover RTO with p95 < 110ms" }, metricTarget: "p95 < 110ms", isCore: true },
      { id: "nfr-3", label: { vi: "Bảo mật cô lập dữ liệu tenant tuyệt đối", en: "Strict multi-tenant data isolation" }, isCore: true },
      { id: "nfr-4", label: { vi: "Hỗ trợ xuất file PSD", en: "Adobe PSD export" }, isCore: false },
    ],
    starterDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Global Tenants", position: { x: 10, y: 50 }, config: { arrivalKind: "poisson", rps: 90, requestTimeoutMs: 2500 } },
        { id: "app1", kind: "app_server", label: "Single-Region App", position: { x: 48, y: 50 }, config: { maxConcurrency: 10, maxQueueDepth: 50, processingLatencyMs: 20 } },
        { id: "db1", kind: "sql_database", label: "Shared Single DB", position: { x: 86, y: 50 }, config: { maxConcurrency: 8, maxQueueDepth: 50, processingLatencyMs: 22, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "app1", baseLatencyMs: 6 },
        { id: "e2", sourceId: "app1", targetId: "db1", baseLatencyMs: 5 },
      ],
    },
    modelDocument: {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Global Tenants", position: { x: 6, y: 50 }, config: { arrivalKind: "poisson", rps: 90, requestTimeoutMs: 2500 } },
        { id: "glb1", kind: "load_balancer", label: "Global Anycast LB", position: { x: 22, y: 50 }, config: { strategy: "least_connections", healthCheckEnabled: true, healthCheckIntervalMs: 250 } },
        { id: "gw1", kind: "api_gateway", label: "Tenant Rate-Limit GW", position: { x: 38, y: 50 }, config: { maxConcurrency: 64, maxQueueDepth: 160, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitCapacity: 220, rateLimitRefillPerSec: 180, strategy: "weighted_round_robin", healthCheckEnabled: true } },
        { id: "app_a", kind: "app_server", label: "Region A Pool (Standard)", position: { x: 56, y: 26 }, config: { maxConcurrency: 18, maxQueueDepth: 90, processingLatencyMs: 12, weight: 2 } },
        { id: "app_b", kind: "app_server", label: "Region B Pool (Enterprise)", position: { x: 56, y: 74 }, config: { maxConcurrency: 18, maxQueueDepth: 90, processingLatencyMs: 12, weight: 2 } },
        { id: "cache1", kind: "cache", label: "Tenant-Scoped Cache", position: { x: 74, y: 50 }, config: { hitRate: 0.85, hitLatencyMs: 2, missLatencyMs: 6, capacity: 256, ttlMs: 8000, writePolicy: "cache_aside", singleflightEnabled: true, missTargetNodeId: "db_a" } },
        { id: "db_a", kind: "sql_database", label: "Region A Postgres (RLS)", position: { x: 92, y: 28 }, config: { maxConcurrency: 20, maxQueueDepth: 90, processingLatencyMs: 12, isTerminal: true } },
        { id: "db_b", kind: "database_replica", label: "Region B Active Replica", position: { x: 92, y: 72 }, config: { maxConcurrency: 20, maxQueueDepth: 90, processingLatencyMs: 12, replicaLagMs: 35, isTerminal: true } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "glb1", baseLatencyMs: 5 },
        { id: "e2", sourceId: "glb1", targetId: "gw1", baseLatencyMs: 4 },
        { id: "e3", sourceId: "gw1", targetId: "app_a", baseLatencyMs: 4, weight: 2 },
        { id: "e4", sourceId: "gw1", targetId: "app_b", baseLatencyMs: 6, weight: 2 },
        { id: "e5", sourceId: "app_a", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e6", sourceId: "app_b", targetId: "cache1", baseLatencyMs: 2 },
        { id: "e7", sourceId: "cache1", targetId: "db_a", baseLatencyMs: 4 },
        { id: "e8", sourceId: "app_b", targetId: "db_b", baseLatencyMs: 4 },
      ],
      groups: [
        { id: "reg-a", kind: "region", label: "Region A (Primary)", memberNodeIds: ["app_a", "db_a"] },
        { id: "reg-b", kind: "region", label: "Region B (Active)", memberNodeIds: ["app_b", "db_b"] },
      ],
    },
    benchmarkRps: 90,
    objectiveRequirements: {
      requiredAnyNodeKinds: [["load_balancer", "api_gateway"], ["app_server"], ["sql_database", "nosql_database"], ["cache", "cdn"]],
      requireResilienceFeature: "multi_region",
      maxP95LatencyMs: 110,
      maxErrorRate: 0.05,
      minCompletedRps: 72,
      minAvailabilityPct: 95,
      maxModeledMonthlyCostUsd: 6000,
    },
    requiredMethods: ["GET", "POST"],
    referenceEndpoints: [
      { id: "ep1", method: "GET", path: "/api/v1/resources", summary: { vi: "Truy vấn tài nguyên theo tenant_id từ JWT", en: "Fetch tenant-scoped resources using JWT tenant claim" }, requestSummary: "Header: Authorization: Bearer <jwt>", responseSummary: "200 OK { data }", idempotencyOrAuthNote: { vi: "JWT tenant_id -> RLS session context + per-tenant rate limit", en: "JWT tenant_id -> PostgreSQL RLS context + per-tenant rate limit" } },
      { id: "ep2", method: "POST", path: "/api/v1/resources", summary: { vi: "Tạo tài nguyên với khóa cách ly tenant", en: "Create resource inside tenant isolation boundary" }, requestSummary: "{ payload }", responseSummary: "201 Created { id }", idempotencyOrAuthNote: { vi: "Idempotency-Key + RBAC + RLS policy check", en: "Idempotency-Key + RBAC + RLS check" } },
    ],
    referenceEntities: [
      { id: "dm1", name: "tenant_records", storageEngine: "PostgreSQL with RLS (Pool + Enterprise Silo)", partitionOrIndexKey: "PARTITION BY HASH (tenant_id), RLS USING (tenant_id = current_setting('app.tenant_id'))", fields: [{ name: "tenant_id", type: "UUID", constraint: "NOT NULL" }, { name: "record_id", type: "UUID", constraint: "PRIMARY KEY (tenant_id, record_id)" }, { name: "tier", type: "VARCHAR(16)", constraint: "FREE|PRO|ENTERPRISE" }], accessPattern: { vi: "Mọi truy vấn bắt buộc đi qua composite key (tenant_id, record_id) và chính sách RLS", en: "All queries scope by (tenant_id, record_id) enforced by PostgreSQL RLS" } },
    ],
    tradeOffQuestions: [
      { id: "to1", category: "operational_complexity", question: { vi: "So sánh mô hình dữ liệu Pool (dùng chung bảng + RLS), Bridge (schema riêng) và Silo (DB riêng mỗi tenant)?", en: "Compare Pool (shared table + RLS), Bridge (separate schemas), and Silo (separate DBs)?" }, options: [{ id: "a", text: { vi: "Pool rẻ và dễ vận hành nhất; Silo cô lập mạnh nhất nhưng tốn chi phí & migration phức tạp", en: "Pool maximizes cost efficiency; Silo gives strongest isolation at higher cost & migration overhead" } }, { id: "b", text: { vi: "Silo luôn rẻ hơn Pool ở 100,000 tenant", en: "Silo is always cheaper than Pool for 100k tenants" } }, { id: "c", text: { vi: "Pool không cần index theo tenant_id", en: "Pool needs no tenant_id index" } }], correctOptionId: "a", explanation: { vi: "Kết hợp Pool cho SMB + Silo cho Enterprise tối ưu cả chi phí lẫn tuân thủ bảo mật.", en: "Hybrid Pool (SMB) + Silo (Enterprise) balances cost efficiency with strict compliance." }, selfReflectionPrompt: { vi: "Cách giữ schema migration đồng bộ qua hàng trăm Silo DB.", en: "Describe how you would orchestrate schema migrations across Silo DBs." } },
      { id: "to2", category: "security", question: { vi: "Tại sao `tenant_id` nên trích xuất từ JWT đã ký thay vì tin tưởng query param `?tenantId=`?", en: "Why extract `tenant_id` from a verified JWT claim instead of trusting `?tenantId=`?" }, options: [{ id: "a", text: { vi: "Ngăn lỗ hổng BOLA/IDOR khi người dùng tự ý đổi tham số để xem dữ liệu tenant khác", en: "Prevents BOLA/IDOR attacks where users tamper with request parameters" } }, { id: "b", text: { vi: "Để bỏ qua TLS", en: "To bypass TLS" } }, { id: "c", text: { vi: "Để giảm kích thước DB", en: "To shrink DB size" } }], correctOptionId: "a", explanation: { vi: "Chứng thực danh tính từ token đã ký + ép RLS ở tầng DB tạo phòng thủ đa lớp.", en: "Signed token claims + DB RLS form defense-in-depth against cross-tenant leaks." }, selfReflectionPrompt: { vi: "Điều gì xảy ra nếu connection pool tái sử dụng session quên reset `app.tenant_id`?", en: "What happens if pooled DB connections retain stale `app.tenant_id` session variables?" } },
      { id: "to3", category: "reliability", question: { vi: "Sự khác biệt cốt lõi giữa Active-Active Multi-Region và Pilot Light Disaster Recovery là gì?", en: "What distinguishes Active-Active Multi-Region from Pilot Light DR?" }, options: [{ id: "a", text: { vi: "Active-Active phục vụ traffic thật ở nhiều vùng liên tục (RTO tính bằng giây), Pilot Light chỉ chạy lõi tối thiểu và phải scale lên khi thảm họa", en: "Active-Active serves live traffic in multiple regions (seconds RTO); Pilot Light keeps minimal standby requiring scale-up on failover" } }, { id: "b", text: { vi: "Pilot Light có RTO = 0ms", en: "Pilot Light achieves 0ms RTO" } }, { id: "c", text: { vi: "Active-Active không cần đồng bộ dữ liệu", en: "Active-Active requires zero replication" } }], correctOptionId: "a", explanation: { vi: "Active-Active đổi chi phí hạ tầng cao hơn để đạt RTO cực thấp và phục vụ người dùng gần vùng.", en: "Active-Active trades higher running cost for instant failover and geo-local reads." }, selfReflectionPrompt: { vi: "Cách giải quyết xung đột ghi đồng thời (write conflicts) giữa 2 region.", en: "How would you handle cross-region concurrent write conflicts?" } },
    ],
    modelSummary: {
      name: { vi: "Global Anycast LB + Tenant Rate-Limit GW + Dual-Region Bulkhead Pools", en: "Global Anycast LB + Tenant Rate-Limit GW + Dual-Region Bulkhead Pools" },
      summary: { vi: "Định tuyến đa vùng Active-Active kết hợp Bulkhead, per-tenant rate limit và cache/DB phân vùng RLS.", en: "Active-Active multi-region routing paired with tenant bulkheads, per-tenant rate limits, and RLS storage." },
      keyDecisions: [
        { vi: "Hai cụm vùng độc lập (Region A & B) đảm bảo RTO thấp.", en: "Dual-region stacks (Region A & B) provide fast failover RTO." },
        { vi: "Rate Limit tại Gateway + Bulkhead chặn noisy neighbor.", en: "Gateway rate limiting + compute bulkheads stop noisy neighbors." },
        { vi: "Cache prefix `tenant_id:` + PostgreSQL RLS bảo vệ đa lớp.", en: "Tenant-scoped cache keys + PostgreSQL RLS prevent data leaks." },
      ],
      tradeOffs: { vi: "Chi phí chạy song song đa vùng và quản lý đồng bộ dữ liệu giữa hai region cao hơn kiến trúc đơn vùng.", en: "Higher dual-region compute/storage spend and cross-region replication complexity." },
    },
    alternativeSolutions: [
      { id: "alt1", name: { vi: "Cell-Based Architecture (Sharded Deployment Units)", en: "Cell-Based Architecture (Self-Contained Deployment Cells)" }, summary: { vi: "Đóng gói mỗi nhóm 1,000 tenant vào một Cell độc lập hoàn toàn từ LB tới DB.", en: "Partitions tenants into isolated end-to-end deployment cells (e.g., 1k tenants/cell)." }, whenToChoose: { vi: "Ở quy mô siêu lớn khi cần giới hạn blast radius tuyệt đối (max 1 cell ảnh hưởng).", en: "At hyperscale when blast radius must be strictly capped per cell." }, pros: [{ vi: "Blast radius giới hạn trong 1 cell.", en: "Blast radius strictly contained within one cell." }, { vi: "Không còn điểm nghẽn database chung.", en: "Eliminates shared database bottlenecks." }], cons: [{ vi: "Đòi hỏi cell-router và tự động hóa triển khai phức tạp.", en: "Requires cell routing layer and heavy CI/CD automation." }, { vi: "Di chuyển tenant lớn giữa các cell khó khăn.", en: "Rebalancing large tenants across cells is complex." }] },
      { id: "alt2", name: { vi: "Warm Standby DR + Single Primary Write Region", en: "Warm Standby DR + Single Primary Write Region" }, summary: { vi: "Chỉ ghi tại Region A, giữ Region B chạy ở công suất thấp đồng bộ bất đồng bộ.", en: "Keeps all writes in Region A with a scaled-down Warm Standby in Region B." }, whenToChoose: { vi: "Khi yêu cầu nhất quán ghi chặt chẽ hơn RTO tức thì (< 5 phút chấp nhận được).", en: "When strong single-primary write consistency beats instant sub-30s failover." }, pros: [{ vi: "Không có xung đột ghi multi-master.", en: "Zero multi-master write conflicts." }, { vi: "Tiết kiệm 30–40% chi phí vận hành.", en: "Saves 30–40% standby compute cost." }], cons: [{ vi: "RTO cao hơn khi phải scale up và promote standby.", en: "Higher RTO during standby scale-up and DB promotion." }, { vi: "Đọc/ghi ở vùng xa chịu WAN RTT cao hơn.", en: "Higher cross-continent write latency for distant users." }] },
    ],
  },
];

export const LESSON_INTERVIEW_EXERCISES: ReadonlyArray<InterviewExerciseDefinition> =
  BLUEPRINTS.map(buildFromBlueprint);
