import type { ArchitectureDocument } from "@/lib/backendContracts";
import { createDefaultNodeConfig } from "./catalog";

export interface ArchitectureTemplate {
  readonly id: string;
  readonly category: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly descriptionVi: string;
  readonly descriptionEn: string;
  readonly document: ArchitectureDocument;
}

export const PLAYGROUND_TEMPLATES: ReadonlyArray<ArchitectureTemplate> = [
  {
    id: "three-tier-web",
    category: "web-architecture",
    titleVi: "Web 3 Tầng (LB + Cache + SQL)",
    titleEn: "3-Tier Web (LB + Cache + SQL)",
    descriptionVi:
      "Cấu trúc kinh điển: Client -> Load Balancer -> 2x App Server -> Cache & SQL Database.",
    descriptionEn:
      "Classic scalable web architecture: Client -> Load Balancer -> 2x App Servers -> Cache & SQL DB.",
    document: {
      schemaVersion: 2,
      presetKey: "three-tier-web",
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Web & Mobile Clients",
          position: { x: 10, y: 50 },
          config: {
            ...createDefaultNodeConfig("client"),
            arrivalKind: "poisson",
            rps: 90,
            requestTimeoutMs: 4000,
          },
        },
        {
          id: "lb-1",
          kind: "load_balancer",
          label: "Edge Load Balancer",
          position: { x: 30, y: 50 },
          config: {
            ...createDefaultNodeConfig("load_balancer"),
            strategy: "round_robin",
            healthCheckEnabled: true,
          },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Server A",
          position: { x: 52, y: 30 },
          config: {
            ...createDefaultNodeConfig("app_server"),
            maxConcurrency: 16,
            processingLatencyMs: 14,
            strategy: "round_robin",
          },
        },
        {
          id: "app-2",
          kind: "app_server",
          label: "App Server B",
          position: { x: 52, y: 70 },
          config: {
            ...createDefaultNodeConfig("app_server"),
            maxConcurrency: 16,
            processingLatencyMs: 14,
            strategy: "round_robin",
          },
        },
        {
          id: "cache-1",
          kind: "cache",
          label: "Redis Cache",
          position: { x: 72, y: 50 },
          config: {
            ...createDefaultNodeConfig("cache"),
            hitRate: 0.85,
            hitLatencyMs: 2,
            missLatencyMs: 10,
            missTargetNodeId: "sql-1",
          },
        },
        {
          id: "sql-1",
          kind: "sql_database",
          label: "Primary Postgres",
          position: { x: 90, y: 50 },
          config: {
            ...createDefaultNodeConfig("sql_database"),
            maxConcurrency: 14,
            connectionPoolSize: 14,
            processingLatencyMs: 16,
          },
        },
      ],
      connections: [
        { id: "e1", sourceId: "client-1", targetId: "lb-1", baseLatencyMs: 4, protocol: "http", enabled: true },
        { id: "e2", sourceId: "lb-1", targetId: "app-1", baseLatencyMs: 2, protocol: "http", enabled: true },
        { id: "e3", sourceId: "lb-1", targetId: "app-2", baseLatencyMs: 2, protocol: "http", enabled: true },
        { id: "e4", sourceId: "app-1", targetId: "cache-1", baseLatencyMs: 2, protocol: "cache", enabled: true },
        { id: "e5", sourceId: "app-2", targetId: "cache-1", baseLatencyMs: 2, protocol: "cache", enabled: true },
        { id: "e6", sourceId: "cache-1", targetId: "sql-1", baseLatencyMs: 4, protocol: "sql", enabled: true },
      ],
      groups: [
        {
          id: "cluster-compute",
          kind: "cluster",
          label: "App & Data Tier",
          colorHex: "#3b82f6",
          memberNodeIds: ["app-1", "app-2", "cache-1", "sql-1"],
        },
      ],
      simulationConfig: { seed: 4201, rps: 90, durationMs: 5000 },
    },
  },
  {
    id: "edge-cdn-microservices",
    category: "microservices",
    titleVi: "Edge CDN + API Gateway + Microservices",
    titleEn: "Edge CDN + API Gateway + Microservices",
    descriptionVi:
      "Phân giải DNS -> CDN -> Reverse Proxy -> API Gateway chia tải tới Microservice, Search, NoSQL và Object Storage.",
    descriptionEn:
      "DNS -> CDN -> Reverse Proxy -> API Gateway fanning out to Microservices, Search, NoSQL, and Object Storage.",
    document: {
      schemaVersion: 2,
      presetKey: "edge-cdn-microservices",
      nodes: [
        {
          id: "client-edge",
          kind: "client",
          label: "Global Users",
          position: { x: 8, y: 50 },
          config: { ...createDefaultNodeConfig("client"), rps: 110, arrivalKind: "poisson" },
        },
        {
          id: "dns-1",
          kind: "dns",
          label: "Anycast DNS",
          position: { x: 22, y: 50 },
          config: { ...createDefaultNodeConfig("dns"), missTargetNodeId: "cdn-1" },
        },
        {
          id: "cdn-1",
          kind: "cdn",
          label: "Edge CDN PoP",
          position: { x: 36, y: 50 },
          config: {
            ...createDefaultNodeConfig("cdn"),
            hitRate: 0.72,
            missTargetNodeId: "proxy-1",
          },
        },
        {
          id: "proxy-1",
          kind: "reverse_proxy",
          label: "Nginx Reverse Proxy",
          position: { x: 50, y: 50 },
          config: { ...createDefaultNodeConfig("reverse_proxy"), strategy: "round_robin" },
        },
        {
          id: "gw-1",
          kind: "api_gateway",
          label: "API Gateway",
          position: { x: 64, y: 50 },
          config: {
            ...createDefaultNodeConfig("api_gateway"),
            strategy: "weighted_round_robin",
            rateLimitEnabled: true,
            rateLimitCapacity: 150,
            rateLimitRefillPerSec: 120,
          },
        },
        {
          id: "svc-orders",
          kind: "microservice",
          label: "Orders Service",
          position: { x: 78, y: 26 },
          config: { ...createDefaultNodeConfig("microservice"), weight: 2 },
        },
        {
          id: "svc-search",
          kind: "search_service",
          label: "Search Cluster",
          position: { x: 78, y: 54 },
          config: { ...createDefaultNodeConfig("search_service") },
        },
        {
          id: "nosql-1",
          kind: "nosql_database",
          label: "Dynamo / NoSQL",
          position: { x: 92, y: 30 },
          config: { ...createDefaultNodeConfig("nosql_database") },
        },
        {
          id: "obj-1",
          kind: "object_storage",
          label: "Object Storage (S3)",
          position: { x: 92, y: 74 },
          config: { ...createDefaultNodeConfig("object_storage") },
        },
      ],
      connections: [
        { id: "e1", sourceId: "client-edge", targetId: "dns-1", baseLatencyMs: 3, protocol: "dns" },
        { id: "e2", sourceId: "dns-1", targetId: "cdn-1", baseLatencyMs: 4, protocol: "http" },
        { id: "e3", sourceId: "cdn-1", targetId: "proxy-1", baseLatencyMs: 6, protocol: "http" },
        { id: "e4", sourceId: "proxy-1", targetId: "gw-1", baseLatencyMs: 2, protocol: "http" },
        { id: "e5", sourceId: "gw-1", targetId: "svc-orders", baseLatencyMs: 3, protocol: "grpc" },
        { id: "e6", sourceId: "gw-1", targetId: "svc-search", baseLatencyMs: 3, protocol: "grpc" },
        { id: "e7", sourceId: "gw-1", targetId: "obj-1", baseLatencyMs: 5, protocol: "http" },
        { id: "e8", sourceId: "svc-orders", targetId: "nosql-1", baseLatencyMs: 4, protocol: "sql" },
      ],
      simulationConfig: { seed: 4202, rps: 110, durationMs: 5000 },
    },
  },
  {
    id: "resilient-payments",
    category: "resilience",
    titleVi: "Thanh toán Bền vững (Rate Limit + Circuit Breaker)",
    titleEn: "Resilient Payments (Rate Limit + Circuit Breaker)",
    descriptionVi:
      "Bảo vệ hệ thống thanh toán khỏi quá tải và lỗi API đối tác bằng Rate Limiter, Circuit Breaker, Retry & Read Replica.",
    descriptionEn:
      "Protects payment processing with Rate Limiter, Circuit Breaker, Retry backoff, and Read Replica.",
    document: {
      schemaVersion: 2,
      presetKey: "resilient-payments",
      nodes: [
        {
          id: "client-pay",
          kind: "client",
          label: "Checkout Clients",
          position: { x: 10, y: 50 },
          config: {
            ...createDefaultNodeConfig("client"),
            arrivalKind: "burst",
            rps: 60,
            burstRps: 180,
          },
        },
        {
          id: "rl-1",
          kind: "rate_limiter",
          label: "Token Bucket Limiter",
          position: { x: 28, y: 50 },
          config: {
            ...createDefaultNodeConfig("rate_limiter"),
            rateLimitCapacity: 90,
            rateLimitRefillPerSec: 75,
          },
        },
        {
          id: "app-pay",
          kind: "app_server",
          label: "Payment Core",
          position: { x: 48, y: 50 },
          config: {
            ...createDefaultNodeConfig("app_server"),
            maxConcurrency: 20,
            strategy: "round_robin",
            idempotencyEnabled: true,
          },
        },
        {
          id: "cb-1",
          kind: "circuit_breaker",
          label: "Partner Circuit Breaker",
          position: { x: 68, y: 30 },
          config: {
            ...createDefaultNodeConfig("circuit_breaker"),
            cbFailureThreshold: 4,
            cbOpenDurationMs: 2000,
            retryEnabled: true,
            retryMaxRetries: 2,
          },
        },
        {
          id: "ext-psp",
          kind: "external_service",
          label: "External PSP Gateway",
          position: { x: 88, y: 30 },
          config: {
            ...createDefaultNodeConfig("external_service"),
            failureProbability: 0.18,
            processingLatencyMs: 38,
          },
        },
        {
          id: "sql-ledger",
          kind: "sql_database",
          label: "Ledger Primary SQL",
          position: { x: 68, y: 72 },
          config: { ...createDefaultNodeConfig("sql_database") },
        },
        {
          id: "replica-ledger",
          kind: "database_replica",
          label: "Reporting Replica",
          position: { x: 88, y: 72 },
          config: { ...createDefaultNodeConfig("database_replica"), replicaLagMs: 140 },
        },
      ],
      connections: [
        { id: "e1", sourceId: "client-pay", targetId: "rl-1", baseLatencyMs: 4, protocol: "http" },
        { id: "e2", sourceId: "rl-1", targetId: "app-pay", baseLatencyMs: 2, protocol: "http" },
        { id: "e3", sourceId: "app-pay", targetId: "cb-1", baseLatencyMs: 2, protocol: "grpc" },
        { id: "e4", sourceId: "cb-1", targetId: "ext-psp", baseLatencyMs: 12, protocol: "http" },
        { id: "e5", sourceId: "app-pay", targetId: "sql-ledger", baseLatencyMs: 3, protocol: "sql" },
        { id: "e6", sourceId: "sql-ledger", targetId: "replica-ledger", baseLatencyMs: 8, protocol: "sql" },
      ],
      simulationConfig: { seed: 4203, rps: 60, durationMs: 5000 },
    },
  },
  {
    id: "async-event-workers",
    category: "async",
    titleVi: "Xử lý Bất đồng bộ (Broker + Workers + DLQ)",
    titleEn: "Async Event Pipeline (Broker + Workers + DLQ)",
    descriptionVi:
      "San phẳng đỉnh tải bằng Message Broker phân vùng đẩy việc sang cụm Worker và NoSQL.",
    descriptionEn:
      "Levels traffic bursts via a partitioned Message Broker feeding Worker consumers and NoSQL.",
    document: {
      schemaVersion: 2,
      presetKey: "async-event-workers",
      nodes: [
        {
          id: "client-evt",
          kind: "client",
          label: "Webhook Producers",
          position: { x: 10, y: 50 },
          config: {
            ...createDefaultNodeConfig("client"),
            arrivalKind: "burst",
            rps: 70,
            burstRps: 220,
          },
        },
        {
          id: "gw-ingest",
          kind: "api_gateway",
          label: "Ingest Gateway",
          position: { x: 30, y: 50 },
          config: { ...createDefaultNodeConfig("api_gateway"), processingLatencyMs: 4 },
        },
        {
          id: "broker-1",
          kind: "message_broker",
          label: "Kafka Event Broker",
          position: { x: 50, y: 50 },
          config: {
            ...createDefaultNodeConfig("message_broker"),
            maxQueueDepth: 600,
            dlqEnabled: true,
            strategy: "round_robin",
          },
        },
        {
          id: "wrk-1",
          kind: "worker",
          label: "Consumer Worker 1",
          position: { x: 70, y: 32 },
          config: { ...createDefaultNodeConfig("worker"), maxConcurrency: 10 },
        },
        {
          id: "wrk-2",
          kind: "worker",
          label: "Consumer Worker 2",
          position: { x: 70, y: 68 },
          config: { ...createDefaultNodeConfig("worker"), maxConcurrency: 10 },
        },
        {
          id: "nosql-events",
          kind: "nosql_database",
          label: "Event Store",
          position: { x: 90, y: 50 },
          config: { ...createDefaultNodeConfig("nosql_database") },
        },
      ],
      connections: [
        { id: "e1", sourceId: "client-evt", targetId: "gw-ingest", baseLatencyMs: 4, protocol: "http" },
        { id: "e2", sourceId: "gw-ingest", targetId: "broker-1", baseLatencyMs: 3, protocol: "amqp" },
        { id: "e3", sourceId: "broker-1", targetId: "wrk-1", baseLatencyMs: 3, protocol: "amqp" },
        { id: "e4", sourceId: "broker-1", targetId: "wrk-2", baseLatencyMs: 3, protocol: "amqp" },
        { id: "e5", sourceId: "wrk-1", targetId: "nosql-events", baseLatencyMs: 5, protocol: "sql" },
        { id: "e6", sourceId: "wrk-2", targetId: "nosql-events", baseLatencyMs: 5, protocol: "sql" },
      ],
      simulationConfig: { seed: 4204, rps: 70, durationMs: 5000 },
    },
  },
  {
    id: "multi-region-ha",
    category: "high-availability",
    titleVi: "Đa Vùng Sẵn sàng Cao (Multi-Region HA)",
    titleEn: "Multi-Region High Availability",
    descriptionVi:
      "Tổ chức thành 2 Region (US-East & EU-West) chia tải qua Global LB với Cache & Database Replica.",
    descriptionEn:
      "Multi-region active-active compute across US-East and EU-West with primary DB and cross-region replica.",
    document: {
      schemaVersion: 2,
      presetKey: "multi-region-ha",
      nodes: [
        {
          id: "client-global",
          kind: "client",
          label: "Global Traffic",
          position: { x: 10, y: 50 },
          config: { ...createDefaultNodeConfig("client"), rps: 100 },
        },
        {
          id: "glb-1",
          kind: "load_balancer",
          label: "Global Load Balancer",
          position: { x: 28, y: 50 },
          config: { ...createDefaultNodeConfig("load_balancer"), strategy: "least_connections" },
        },
        {
          id: "app-us",
          kind: "app_server",
          label: "API Cluster (US-East)",
          position: { x: 52, y: 28 },
          config: { ...createDefaultNodeConfig("app_server"), maxConcurrency: 18 },
        },
        {
          id: "app-eu",
          kind: "app_server",
          label: "API Cluster (EU-West)",
          position: { x: 52, y: 72 },
          config: { ...createDefaultNodeConfig("app_server"), maxConcurrency: 18 },
        },
        {
          id: "sql-us",
          kind: "sql_database",
          label: "Primary DB (US)",
          position: { x: 80, y: 28 },
          config: { ...createDefaultNodeConfig("sql_database"), maxConcurrency: 20 },
        },
        {
          id: "repl-eu",
          kind: "database_replica",
          label: "Read Replica (EU)",
          position: { x: 80, y: 72 },
          config: { ...createDefaultNodeConfig("database_replica"), replicaLagMs: 95 },
        },
      ],
      connections: [
        { id: "e1", sourceId: "client-global", targetId: "glb-1", baseLatencyMs: 5, protocol: "http" },
        { id: "e2", sourceId: "glb-1", targetId: "app-us", baseLatencyMs: 6, protocol: "http" },
        { id: "e3", sourceId: "glb-1", targetId: "app-eu", baseLatencyMs: 14, protocol: "http" },
        { id: "e4", sourceId: "app-us", targetId: "sql-us", baseLatencyMs: 3, protocol: "sql" },
        { id: "e5", sourceId: "app-eu", targetId: "repl-eu", baseLatencyMs: 3, protocol: "sql" },
        { id: "e6", sourceId: "sql-us", targetId: "repl-eu", baseLatencyMs: 35, protocol: "tcp" },
      ],
      groups: [
        {
          id: "region-us",
          kind: "region",
          label: "Region: US-East",
          colorHex: "#38bdf8",
          memberNodeIds: ["app-us", "sql-us"],
        },
        {
          id: "region-eu",
          kind: "region",
          label: "Region: EU-West",
          colorHex: "#22d3ee",
          memberNodeIds: ["app-eu", "repl-eu"],
        },
      ],
      simulationConfig: { seed: 4205, rps: 100, durationMs: 5000 },
    },
  },
  {
    id: "minimal-starter",
    category: "starter",
    titleVi: "Khởi đầu Tối giản (Client -> Server)",
    titleEn: "Minimal Starter (Client -> Server)",
    descriptionVi:
      "Khung vẽ sạch gồm 1 Client và 1 App Server để tự xây dựng kiến trúc từ đầu.",
    descriptionEn:
      "Clean starter canvas with a single Client and App Server to build from scratch.",
    document: {
      schemaVersion: 2,
      presetKey: "minimal-starter",
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Client",
          position: { x: 20, y: 50 },
          config: { ...createDefaultNodeConfig("client"), rps: 50 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Server",
          position: { x: 65, y: 50 },
          config: { ...createDefaultNodeConfig("app_server") },
        },
      ],
      connections: [
        { id: "e1", sourceId: "client-1", targetId: "app-1", baseLatencyMs: 5, protocol: "http" },
      ],
      simulationConfig: { seed: 4201, rps: 50, durationMs: 5000 },
    },
  },
];

export function getTemplateById(id: string): ArchitectureTemplate | undefined {
  return PLAYGROUND_TEMPLATES.find((t) => t.id === id);
}

export function cloneTemplateDocument(templateId: string): ArchitectureDocument {
  const tpl = getTemplateById(templateId) ?? PLAYGROUND_TEMPLATES[0]!;
  return JSON.parse(JSON.stringify(tpl.document)) as ArchitectureDocument;
}
