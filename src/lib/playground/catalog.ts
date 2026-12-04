import type {
  ArchitectureNodeConfig,
  ArchitectureNodeKind,
  PlaygroundComponentKind,
} from "@/lib/backendContracts";
import type { SceneNodeKind } from "@/scene/types";

export type ComponentCategoryId =
  | "edge"
  | "compute"
  | "data"
  | "async"
  | "resilience"
  | "external"
  | "organization";

export type InspectorSectionId =
  | "traffic"
  | "capacity"
  | "latency"
  | "routing"
  | "healthCheck"
  | "cache"
  | "database"
  | "replica"
  | "broker"
  | "rateLimit"
  | "circuitBreaker"
  | "retry"
  | "loadShedding"
  | "externalFailure";

export interface ComponentCatalogItem {
  readonly kind: PlaygroundComponentKind;
  readonly category: Exclude<ComponentCategoryId, "organization">;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly shortDescVi: string;
  readonly shortDescEn: string;
  readonly assumptionsVi: string;
  readonly assumptionsEn: string;
  readonly sceneKind: SceneNodeKind;
  readonly accentHex: string;
  readonly shortCode: string;
  readonly defaultLabelVi: string;
  readonly defaultLabelEn: string;
  readonly defaultConfig: ArchitectureNodeConfig;
  readonly supportedSections: ReadonlyArray<InspectorSectionId>;
}

export interface GroupCatalogItem {
  readonly kind: "region" | "cluster";
  readonly category: "organization";
  readonly labelVi: string;
  readonly labelEn: string;
  readonly shortDescVi: string;
  readonly shortDescEn: string;
  readonly defaultLabelVi: string;
  readonly defaultLabelEn: string;
  readonly defaultColorHex: string;
}

export const COMPONENT_CATEGORY_LABELS: Readonly<
  Record<ComponentCategoryId, { readonly vi: string; readonly en: string }>
> = {
  edge: { vi: "Biên & Định tuyến", en: "Edge & Routing" },
  compute: { vi: "Xử lý & Dịch vụ", en: "Compute & Services" },
  data: { vi: "Dữ liệu & Lưu trữ", en: "Data & Storage" },
  async: { vi: "Hàng đợi & Bất đồng bộ", en: "Async & Messaging" },
  resilience: { vi: "Ổn định & Bảo vệ", en: "Resilience & Traffic" },
  external: { vi: "Tích hợp Ngoài", en: "External Integrations" },
  organization: { vi: "Vùng & Cụm (Nhóm)", en: "Regions & Clusters" },
};

export const COMPONENT_CATALOG: ReadonlyArray<ComponentCatalogItem> = [
  {
    kind: "client",
    category: "edge",
    labelVi: "Client (Nguồn tải)",
    labelEn: "Clients",
    shortDescVi: "Phát sinh lưu lượng truy cập theo Constant, Poisson hoặc Burst.",
    shortDescEn: "Generates synthetic request traffic via Constant, Poisson, or Burst arrivals.",
    assumptionsVi: "Mô hình hóa nguồn phát request theo RPS và timeout, không mô phỏng UI/DOM trình duyệt.",
    assumptionsEn: "Models request arrival rates and client timeouts; does not model browser DOM or TLS handshakes per packet.",
    sceneKind: "client",
    accentHex: "#38bdf8",
    shortCode: "CLT",
    defaultLabelVi: "Client Nguồn tải",
    defaultLabelEn: "Traffic Client",
    defaultConfig: {
      arrivalKind: "poisson",
      rps: 80,
      burstRps: 240,
      burstEveryMs: 4000,
      burstDurationMs: 1000,
      requestTimeoutMs: 5000,
    },
    supportedSections: ["traffic"],
  },
  {
    kind: "dns",
    category: "edge",
    labelVi: "DNS Resolver",
    labelEn: "DNS",
    shortDescVi: "Phân giải tên miền có TTL cache hit/miss chuyển tiếp sang origin.",
    shortDescEn: "Models cached DNS resolution with TTL expiry and origin misses.",
    assumptionsVi: "Mô phỏng dưới dạng bộ nhớ đệm phân giải có TTL, không mô phỏng đệ quy Root/TLD từng gói UDP.",
    assumptionsEn: "Simulated as a TTL-bounded resolution cache forwarding misses to upstream targets rather than multi-step UDP recursion.",
    sceneKind: "api_gateway",
    accentHex: "#0ea5e9",
    shortCode: "DNS",
    defaultLabelVi: "DNS Resolver",
    defaultLabelEn: "DNS Resolver",
    defaultConfig: {
      hitRate: 0.9,
      hitLatencyMs: 2,
      missLatencyMs: 25,
      capacity: 256,
      ttlMs: 30000,
      evictionPolicy: "lru",
      writePolicy: "read_through",
    },
    supportedSections: ["cache"],
  },
  {
    kind: "cdn",
    category: "edge",
    labelVi: "CDN Edge Cache",
    labelEn: "CDN",
    shortDescVi: "Phục vụ nội dung tĩnh tại biên và giảm tải cho origin khi cache hit.",
    shortDescEn: "Serves cached content at the edge and forwards cache misses to origin.",
    assumptionsVi: "Mô phỏng hành vi cache hit/miss, TTL và eviction tại PoP biên.",
    assumptionsEn: "Models edge PoP hit/miss ratio, TTL expiration, and eviction; assumes single aggregated PoP tier.",
    sceneKind: "cache",
    accentHex: "#06b6d4",
    shortCode: "CDN",
    defaultLabelVi: "CDN Edge",
    defaultLabelEn: "CDN Edge",
    defaultConfig: {
      hitRate: 0.85,
      hitLatencyMs: 4,
      missLatencyMs: 24,
      capacity: 512,
      ttlMs: 15000,
      evictionPolicy: "lru",
      writePolicy: "read_through",
      singleflightEnabled: true,
    },
    supportedSections: ["cache"],
  },
  {
    kind: "reverse_proxy",
    category: "edge",
    labelVi: "Reverse Proxy",
    labelEn: "Reverse Proxy",
    shortDescVi: "Tiếp nhận kết nối, cân bằng tải và kiểm tra sức khỏe upstream.",
    shortDescEn: "Terminates inbound traffic and forwards across healthy upstreams.",
    assumptionsVi: "Mô phỏng hàng đợi, concurrency, thuật toán định tuyến và health check L7.",
    assumptionsEn: "Models concurrency, queuing, routing strategy, and active health checks; omits TLS handshakes.",
    sceneKind: "api_gateway",
    accentHex: "#0284c7",
    shortCode: "RPX",
    defaultLabelVi: "Reverse Proxy",
    defaultLabelEn: "Reverse Proxy",
    defaultConfig: {
      maxConcurrency: 64,
      maxQueueDepth: 256,
      processingLatencyMs: 3,
      latencyDistribution: "constant",
      strategy: "round_robin",
      healthCheckEnabled: true,
      healthCheckIntervalMs: 500,
      unhealthyThreshold: 2,
      healthyThreshold: 2,
    },
    supportedSections: ["capacity", "latency", "routing", "healthCheck", "rateLimit"],
  },
  {
    kind: "load_balancer",
    category: "edge",
    labelVi: "Load Balancer",
    labelEn: "Load Balancer",
    shortDescVi: "Phân phối tải đa thuật toán (RR, Weighted, Least Conn, Consistent Hash).",
    shortDescEn: "Distributes traffic across upstream targets with health checks.",
    assumptionsVi: "Định tuyến xác định theo thuật toán đã chọn và trạng thái health check.",
    assumptionsEn: "Deterministic routing via selected algorithm and periodic health probes.",
    sceneKind: "load_balancer",
    accentHex: "#22d3ee",
    shortCode: "LB",
    defaultLabelVi: "Load Balancer",
    defaultLabelEn: "Load Balancer",
    defaultConfig: {
      strategy: "round_robin",
      healthCheckEnabled: true,
      healthCheckIntervalMs: 500,
      unhealthyThreshold: 2,
      healthyThreshold: 2,
    },
    supportedSections: ["routing", "healthCheck", "capacity"],
  },
  {
    kind: "api_gateway",
    category: "edge",
    labelVi: "API Gateway",
    labelEn: "API Gateway",
    shortDescVi: "Điểm vào API hỗ trợ rate limiting, routing, retry và load shedding.",
    shortDescEn: "Central API entry point with rate limiting, routing, retries, and load shedding.",
    assumptionsVi: "Tích hợp rate limiter, routing, circuit breaker, retry và load shedding trong DES.",
    assumptionsEn: "Models concurrency, routing, rate limits, circuit breaking, retries, and load shedding.",
    sceneKind: "api_gateway",
    accentHex: "#06b6d4",
    shortCode: "GW",
    defaultLabelVi: "API Gateway",
    defaultLabelEn: "API Gateway",
    defaultConfig: {
      maxConcurrency: 48,
      maxQueueDepth: 200,
      processingLatencyMs: 4,
      latencyDistribution: "constant",
      strategy: "round_robin",
      healthCheckEnabled: true,
      healthCheckIntervalMs: 500,
      unhealthyThreshold: 2,
      healthyThreshold: 2,
      rateLimitEnabled: false,
      rateLimitStrategy: "token_bucket",
      rateLimitCapacity: 100,
      rateLimitRefillPerSec: 80,
      loadSheddingEnabled: false,
      loadShedMaxQueueRatio: 0.85,
    },
    supportedSections: [
      "capacity",
      "latency",
      "routing",
      "healthCheck",
      "rateLimit",
      "circuitBreaker",
      "retry",
      "loadShedding",
    ],
  },
  {
    kind: "app_server",
    category: "compute",
    labelVi: "Application Server",
    labelEn: "Application Servers",
    shortDescVi: "Máy chủ ứng dụng xử lý nghiệp vụ với worker pool và hàng đợi FIFO.",
    shortDescEn: "Stateless application server with bounded concurrency and FIFO queue.",
    assumptionsVi: "Mô phỏng concurrency pool, độ trễ xử lý và các chính sách retry/circuit breaker/load shedding.",
    assumptionsEn: "Models worker pool concurrency, latency distributions, and resilience policies.",
    sceneKind: "app_server",
    accentHex: "#3b82f6",
    shortCode: "APP",
    defaultLabelVi: "App Server",
    defaultLabelEn: "App Server",
    defaultConfig: {
      maxConcurrency: 16,
      maxQueueDepth: 128,
      processingLatencyMs: 18,
      latencyDistribution: "normal",
      latencyJitterMs: 4,
      weight: 1,
      strategy: "round_robin",
      retryEnabled: false,
      retryMaxRetries: 2,
      retryBaseDelayMs: 30,
      retryBackoff: "exponential_jitter",
      idempotencyEnabled: false,
      loadSheddingEnabled: false,
      loadShedMaxQueueRatio: 0.85,
    },
    supportedSections: [
      "capacity",
      "latency",
      "routing",
      "circuitBreaker",
      "retry",
      "loadShedding",
    ],
  },
  {
    kind: "microservice",
    category: "compute",
    labelVi: "Microservice",
    labelEn: "Microservices",
    shortDescVi: "Dịch vụ miền độc lập có khả năng gọi tiếp dịch vụ khác hoặc DB.",
    shortDescEn: "Bounded-context microservice forwarding to downstream dependencies.",
    assumptionsVi: "Mô phỏng chi phí RPC qua cạnh mạng + hàng đợi nội bộ + retry/CB của dịch vụ.",
    assumptionsEn: "Models service concurrency, network hop overhead, and downstream resilience patterns.",
    sceneKind: "app_server",
    accentHex: "#60a5fa",
    shortCode: "SVC",
    defaultLabelVi: "Microservice",
    defaultLabelEn: "Microservice",
    defaultConfig: {
      maxConcurrency: 12,
      maxQueueDepth: 96,
      processingLatencyMs: 15,
      latencyDistribution: "normal",
      latencyJitterMs: 3,
      weight: 1,
      strategy: "round_robin",
      circuitBreakerEnabled: false,
      cbFailureThreshold: 5,
      cbOpenDurationMs: 2500,
      cbHalfOpenSuccessThreshold: 2,
      retryEnabled: false,
      retryMaxRetries: 2,
      retryBaseDelayMs: 25,
      retryBackoff: "exponential_jitter",
      idempotencyEnabled: false,
    },
    supportedSections: [
      "capacity",
      "latency",
      "routing",
      "circuitBreaker",
      "retry",
      "loadShedding",
    ],
  },
  {
    kind: "search_service",
    category: "compute",
    labelVi: "Search Service",
    labelEn: "Search Services",
    shortDescVi: "Dịch vụ truy vấn chỉ mục tìm kiếm với độ trễ đuôi lognormal.",
    shortDescEn: "Index query service modeled with tail-heavy search latency.",
    assumptionsVi: "Mô phỏng tải truy vấn CPU/IO của cụm tìm kiếm; không lập chỉ mục văn bản thực.",
    assumptionsEn: "Models concurrent search query capacity and tail latency; does not execute live inverted index tokenization inside DES.",
    sceneKind: "cluster",
    accentHex: "#0ea5e9",
    shortCode: "SRCH",
    defaultLabelVi: "Search Cluster",
    defaultLabelEn: "Search Service",
    defaultConfig: {
      maxConcurrency: 10,
      maxQueueDepth: 80,
      processingLatencyMs: 28,
      latencyDistribution: "lognormal",
      latencyJitterMs: 8,
      weight: 1,
    },
    supportedSections: ["capacity", "latency", "routing"],
  },
  {
    kind: "sql_database",
    category: "data",
    labelVi: "SQL Database",
    labelEn: "SQL Databases",
    shortDescVi: "CSDL quan hệ với connection pool, tỉ lệ đọc/ghi và độ trễ khóa.",
    shortDescEn: "Relational database with connection pool limits and read/write latency split.",
    assumptionsVi: "Mô phỏng giới hạn connection pool, độ trễ đọc vs ghi; không mô phỏng khóa hàng SQL chi tiết.",
    assumptionsEn: "Models connection pool concurrency and read/write latency distributions without row-level lock graphs.",
    sceneKind: "database",
    accentHex: "#6366f1",
    shortCode: "SQL",
    defaultLabelVi: "SQL Primary DB",
    defaultLabelEn: "SQL Database",
    defaultConfig: {
      maxConcurrency: 12,
      connectionPoolSize: 12,
      maxQueueDepth: 100,
      processingLatencyMs: 14,
      latencyDistribution: "normal",
      latencyJitterMs: 4,
      writeRatio: 0.25,
      writeLatencyMs: 26,
    },
    supportedSections: ["capacity", "latency", "database"],
  },
  {
    kind: "nosql_database",
    category: "data",
    labelVi: "NoSQL Database",
    labelEn: "NoSQL Databases",
    shortDescVi: "CSDL phân tán thông lượng cao cho truy cập theo key/document.",
    shortDescEn: "High-throughput key/document datastore with bounded partitions.",
    assumptionsVi: "Mô phỏng thông lượng cao và độ trễ ổn định hơn SQL đơn nút; không mô phỏng gossip/tái cân bằng shard thực.",
    assumptionsEn: "Models higher concurrency and lower write latency; abstracts away shard rebalancing and quorum gossip.",
    sceneKind: "database",
    accentHex: "#818cf8",
    shortCode: "NOSQL",
    defaultLabelVi: "NoSQL Store",
    defaultLabelEn: "NoSQL Database",
    defaultConfig: {
      maxConcurrency: 28,
      connectionPoolSize: 28,
      maxQueueDepth: 200,
      processingLatencyMs: 8,
      latencyDistribution: "normal",
      latencyJitterMs: 2,
      writeRatio: 0.35,
      writeLatencyMs: 12,
    },
    supportedSections: ["capacity", "latency", "database"],
  },
  {
    kind: "database_replica",
    category: "data",
    labelVi: "Database Replica",
    labelEn: "Database Replicas",
    shortDescVi: "Bản sao chỉ đọc theo dõi độ trễ đồng bộ (replica lag & stale reads).",
    shortDescEn: "Read replica tracking replication lag and probabilistic stale reads.",
    assumptionsVi: "Mô phỏng stale read dựa trên tỉ lệ theo replicaLagMs; không mô phỏng WAL byte stream.",
    assumptionsEn: "Models stale-read probability proportional to configured replica lag; abstracts WAL replication streams.",
    sceneKind: "database",
    accentHex: "#a78bfa",
    shortCode: "REPL",
    defaultLabelVi: "Read Replica",
    defaultLabelEn: "DB Replica",
    defaultConfig: {
      maxConcurrency: 16,
      connectionPoolSize: 16,
      maxQueueDepth: 120,
      processingLatencyMs: 10,
      latencyDistribution: "normal",
      latencyJitterMs: 2,
      replicaLagMs: 180,
      isTerminal: true,
    },
    supportedSections: ["capacity", "latency", "replica"],
  },
  {
    kind: "cache",
    category: "data",
    labelVi: "In-Memory Cache",
    labelEn: "Cache",
    shortDescVi: "Bộ nhớ đệm LRU/LFU/FIFO với TTL, Write Policy và Singleflight.",
    shortDescEn: "Deterministic in-memory cache with LRU/LFU/FIFO eviction, TTL, and singleflight.",
    assumptionsVi: "Sử dụng DeterministicCacheStore thực tế trong DES cho key space mô hình hóa.",
    assumptionsEn: "Runs DeterministicCacheStore inside DES across a modeled key space with TTL, eviction, and singleflight.",
    sceneKind: "cache",
    accentHex: "#14b8a6",
    shortCode: "CACHE",
    defaultLabelVi: "Redis Cache",
    defaultLabelEn: "Redis Cache",
    defaultConfig: {
      hitRate: 0.85,
      hitLatencyMs: 2,
      missLatencyMs: 12,
      capacity: 64,
      ttlMs: 5000,
      evictionPolicy: "lru",
      writePolicy: "cache_aside",
      singleflightEnabled: false,
      penetrationFilterEnabled: false,
      keySpaceSize: 48,
    },
    supportedSections: ["cache"],
  },
  {
    kind: "object_storage",
    category: "data",
    labelVi: "Object Storage",
    labelEn: "Object Storage",
    shortDescVi: "Lưu trữ đối tượng S3-style thông lượng lớn nhưng độ trễ đầu byte cao hơn.",
    shortDescEn: "Blob/object store with high concurrency and higher tail latency.",
    assumptionsVi: "Mô phỏng băng thông đồng thời lớn và độ trễ TTFTB cao; không mô phỏng multipart commit.",
    assumptionsEn: "Models high concurrent stream slots with higher access latency; omits multipart metadata commits.",
    sceneKind: "database",
    accentHex: "#475569",
    shortCode: "OBJ",
    defaultLabelVi: "Object Storage",
    defaultLabelEn: "Object Storage",
    defaultConfig: {
      maxConcurrency: 40,
      maxQueueDepth: 200,
      processingLatencyMs: 32,
      latencyDistribution: "lognormal",
      latencyJitterMs: 8,
      isTerminal: true,
    },
    supportedSections: ["capacity", "latency"],
  },
  {
    kind: "message_broker",
    category: "async",
    labelVi: "Message Broker",
    labelEn: "Message Brokers",
    shortDescVi: "Hàng đợi/Broker phân vùng hỗ trợ Retry & Dead-Letter Queue (DLQ).",
    shortDescEn: "Partitioned broker supporting bounded buffering, retries, and DLQ routing.",
    assumptionsVi: "Mô phỏng bộ đệm FIFO, số lần thử lại và DLQ trong DES; không mô phỏng Kafka Raft ISR.",
    assumptionsEn: "Models bounded queue buffering, delivery attempts, and DLQ routing; abstracts broker Raft ISR logs.",
    sceneKind: "message_queue",
    accentHex: "#eab308",
    shortCode: "MQ",
    defaultLabelVi: "Message Broker",
    defaultLabelEn: "Message Broker",
    defaultConfig: {
      maxConcurrency: 24,
      maxQueueDepth: 500,
      processingLatencyMs: 5,
      latencyDistribution: "constant",
      strategy: "round_robin",
      partitionCount: 4,
      consumerCount: 2,
      deliverySemantics: "at_least_once",
      maxDeliveryAttempts: 3,
      dlqEnabled: true,
    },
    supportedSections: ["capacity", "latency", "routing", "broker"],
  },
  {
    kind: "worker",
    category: "async",
    labelVi: "Background Worker",
    labelEn: "Workers",
    shortDescVi: "Tiến trình tiêu thụ tác vụ bất đồng bộ từ Message Broker.",
    shortDescEn: "Asynchronous background consumer processing jobs from brokers.",
    assumptionsVi: "Xử lý công việc theo pool đồng thời và độ trễ tác vụ nền.",
    assumptionsEn: "Models asynchronous background job processing concurrency and service duration.",
    sceneKind: "worker",
    accentHex: "#8b5cf6",
    shortCode: "WRK",
    defaultLabelVi: "Background Worker",
    defaultLabelEn: "Worker Pool",
    defaultConfig: {
      maxConcurrency: 8,
      maxQueueDepth: 128,
      processingLatencyMs: 35,
      latencyDistribution: "normal",
      latencyJitterMs: 8,
      weight: 1,
    },
    supportedSections: ["capacity", "latency", "routing"],
  },
  {
    kind: "rate_limiter",
    category: "resilience",
    labelVi: "Rate Limiter",
    labelEn: "Rate Limiters",
    shortDescVi: "Chặn lưu lượng vượt ngưỡng bằng Token Bucket, Leaky Bucket hoặc Window.",
    shortDescEn: "Enforces traffic quotas via Token Bucket, Leaky Bucket, or Window algorithms.",
    assumptionsVi: "Áp dụng bộ đếm xác định tại node trong DES (Fixed/Sliding Window, Token/Leaky Bucket).",
    assumptionsEn: "Runs deterministic Fixed Window, Sliding Window, Token Bucket, or Leaky Bucket algorithms per arrival.",
    sceneKind: "api_gateway",
    accentHex: "#f59e0b",
    shortCode: "RL",
    defaultLabelVi: "Rate Limiter",
    defaultLabelEn: "Rate Limiter",
    defaultConfig: {
      maxConcurrency: 2000,
      maxQueueDepth: 500,
      processingLatencyMs: 1,
      rateLimitEnabled: true,
      rateLimitStrategy: "token_bucket",
      rateLimitCapacity: 80,
      rateLimitRefillPerSec: 60,
      rateLimitLimit: 60,
      rateLimitWindowMs: 1000,
      strategy: "round_robin",
    },
    supportedSections: ["rateLimit", "routing"],
  },
  {
    kind: "circuit_breaker",
    category: "resilience",
    labelVi: "Circuit Breaker",
    labelEn: "Circuit Breakers",
    shortDescVi: "Tự động ngắt mạch (Open/Half-Open) khi dịch vụ downstream lỗi liên tiếp.",
    shortDescEn: "Trips Open/Half-Open when downstream dependencies fail repeatedly.",
    assumptionsVi: "Theo dõi ngưỡng lỗi liên tiếp và cửa sổ hồi phục Closed -> Open -> Half-Open trong DES.",
    assumptionsEn: "Tracks consecutive downstream failures and recovery probes across Closed, Open, and Half-Open states.",
    sceneKind: "api_gateway",
    accentHex: "#f97316",
    shortCode: "CB",
    defaultLabelVi: "Circuit Breaker",
    defaultLabelEn: "Circuit Breaker",
    defaultConfig: {
      maxConcurrency: 2000,
      maxQueueDepth: 500,
      processingLatencyMs: 1,
      circuitBreakerEnabled: true,
      cbFailureThreshold: 4,
      cbOpenDurationMs: 2500,
      cbHalfOpenSuccessThreshold: 2,
      retryEnabled: false,
      retryMaxRetries: 1,
      retryBaseDelayMs: 30,
      retryBackoff: "exponential_jitter",
      strategy: "round_robin",
    },
    supportedSections: ["circuitBreaker", "retry", "routing"],
  },
  {
    kind: "external_service",
    category: "external",
    labelVi: "External Service",
    labelEn: "External Services",
    shortDescVi: "API bên thứ ba (thanh toán, OAuth, SMS) có xác suất lỗi cấu hình được.",
    shortDescEn: "Third-party dependency with configurable latency and failure probability.",
    assumptionsVi: "Xác suất lỗi được lấy mẫu tất định theo PRNG seed.",
    assumptionsEn: "Models third-party latency and deterministic seeded failure probability.",
    sceneKind: "external_service",
    accentHex: "#94a3b8",
    shortCode: "EXT",
    defaultLabelVi: "External API",
    defaultLabelEn: "External Service",
    defaultConfig: {
      maxConcurrency: 20,
      maxQueueDepth: 64,
      processingLatencyMs: 45,
      latencyDistribution: "normal",
      latencyJitterMs: 10,
      failureProbability: 0.05,
      isTerminal: true,
    },
    supportedSections: ["capacity", "latency", "externalFailure"],
  },
];

export const GROUP_CATALOG: ReadonlyArray<GroupCatalogItem> = [
  {
    kind: "region",
    category: "organization",
    labelVi: "Region (Vùng hạ tầng)",
    labelEn: "Region",
    shortDescVi: "Nhóm các thành phần theo vùng địa lý / Availability Zone.",
    shortDescEn: "Groups selected nodes under a cloud region or availability zone boundary.",
    defaultLabelVi: "Region Chính",
    defaultLabelEn: "Primary Region",
    defaultColorHex: "#38bdf8",
  },
  {
    kind: "cluster",
    category: "organization",
    labelVi: "Cluster (Cụm dịch vụ)",
    labelEn: "Cluster",
    shortDescVi: "Nhóm logic các microservice, worker hoặc database cùng cụm.",
    shortDescEn: "Logically groups co-located services, workers, or data nodes.",
    defaultLabelVi: "Compute Cluster",
    defaultLabelEn: "Compute Cluster",
    defaultColorHex: "#818cf8",
  },
];

const CATALOG_MAP = new Map<PlaygroundComponentKind, ComponentCatalogItem>(
  COMPONENT_CATALOG.map((item) => [item.kind, item]),
);

export function normalizeLegacyNodeKind(
  kind: ArchitectureNodeKind,
): PlaygroundComponentKind {
  if (kind === "database") return "sql_database";
  if (kind === "message_queue") return "message_broker";
  return kind;
}

export function getComponentCatalogItem(
  kind: ArchitectureNodeKind,
): ComponentCatalogItem {
  const normalized = normalizeLegacyNodeKind(kind);
  const item = CATALOG_MAP.get(normalized);
  if (!item) {
    return CATALOG_MAP.get("app_server")!;
  }
  return item;
}

export function createDefaultNodeConfig(
  kind: ArchitectureNodeKind,
): ArchitectureNodeConfig {
  const item = getComponentCatalogItem(kind);
  return { ...item.defaultConfig };
}
