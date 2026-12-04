import {
  CASE_STUDY_SCHEMA_VERSION,
  type CaseStudyDefinition,
} from "@/content/schemas/caseStudy";

export const CASE_STUDIES_BATCH_02: ReadonlyArray<CaseStudyDefinition> = [
  // =========================================================================
  // Case Study #4: Notification System
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-04-notification-system",
    number: 4,
    slug: "notification-system",
    category: "messaging-realtime",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    title: {
      vi: "Hệ thống Gửi Thông báo Đa kênh (Notification System)",
      en: "Notification System",
    },
    subtitle: {
      vi: "Tách kênh qua hàng đợi, xử lý consumer lag, retry backoff và Dead Letter Queue.",
      en: "Multi-channel async decoupling, consumer lag mitigation, backoff retries, and DLQs.",
    },
    summary: {
      vi: "Thiết kế nền tảng gửi thông báo đa kênh (Push APNs/FCM, SMS, Email) có khả năng tách tải bất đồng bộ qua Message Broker, cô lập sự cố nhà cung cấp bên thứ ba bằng Circuit Breaker và xử lý lỗi bền vững với Exponential Backoff + Dead Letter Queue (DLQ).",
      en: "Design a multi-channel notification platform (Push APNs/FCM, SMS, Email) featuring asynchronous Message Broker decoupling, third-party provider isolation via Circuit Breakers, and durable failure handling with Exponential Backoff and Dead Letter Queues (DLQs).",
    },
    tags: ["notifications", "message-broker", "dlq", "circuit-breaker"],
    relatedLessonSlugs: [
      "message-queue-fundamentals",
      "producer-consumer-pattern",
      "dead-letter-queues-and-retries",
      "exponential-backoff-and-jitter",
      "circuit-breaker",
    ],
    defaultSeed: 4042,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 110,
      burstRps: 240,
      burstEveryMs: 1800,
      burstDurationMs: 600,
      requestTimeoutMs: 4500,
    },
    problemStatement: {
      vi: "Một nền tảng thương mại điện tử và tài chính cần gửi hàng chục triệu thông báo mỗi ngày qua ba kênh chính: Push Notification (iOS/Android), SMS (OTP và cảnh báo giao dịch), và Email (biên lai, bản tin). Nếu các dịch vụ nghiệp vụ gọi trực tiếp tới nhà cung cấp bên thứ ba (APNs, FCM, Twilio, SES), bất kỳ đợt chậm mạng hay lỗi từ một nhà cung cấp sẽ làm nghẽn luồng chính, gây timeout hàng loạt và mất thông báo quan trọng. Hệ thống cần tiếp nhận sự kiện nhanh, xếp hàng tách kênh độc lập, giới hạn tốc độ theo hạn mức từng đối tác, thử lại thông minh và đẩy thông điệp hỏng vào DLQ để kiểm tra.",
      en: "An e-commerce and fintech platform must deliver tens of millions of daily notifications across three channels: Push (APNs/FCM), SMS (OTP and transaction alerts), and Email (receipts and digests). If core services call third-party providers synchronously, any provider latency spike or outage blocks upstream request threads, causing cascading timeouts and lost alerts. The system must ingest events quickly, decouple channels into independent queues, respect per-provider rate limits, retry transient failures with backoff, and route poison messages to a DLQ.",
    },
    functionalRequirements: [
      {
        vi: "Hỗ trợ gửi thông báo đa kênh (Push, SMS, Email) qua một API thống nhất kèm mẫu nội dung (template) và tham số cá nhân hóa.",
        en: "Support multi-channel delivery (Push, SMS, Email) through a unified ingestion API with localized templates and payload variables.",
      },
      {
        vi: "Tách luồng theo mức độ ưu tiên: thông báo giao dịch/OTP (critical) không bị chặn bởi chiến dịch quảng bá hàng loạt (bulk).",
        en: "Isolate traffic by priority tier so time-sensitive OTP/transactional alerts are never starved by bulk marketing campaigns.",
      },
      {
        vi: "Tôn trọng tùy chọn không làm phiền (user opt-out / quiet hours) và chống gửi trùng lặp bằng idempotency key.",
        en: "Enforce user notification preferences (opt-out / quiet hours) and prevent duplicate sends via idempotency keys.",
      },
      {
        vi: "Cung cấp cơ chế thử lại có Exponential Backoff + Jitter, chuyển thông điệp vượt quá số lần thử vào Dead Letter Queue (DLQ) và ghi nhận trạng thái giao nhận.",
        en: "Provide Exponential Backoff + Jitter retries, route exhausted messages to a Dead Letter Queue (DLQ), and persist delivery status logs.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ trễ API tiếp nhận (ingestion) p95 <= 50 ms do chỉ xác thực, ghi log và đẩy sự kiện vào broker.",
        en: "Ingestion API p95 latency <= 50 ms by validating, recording intent, and enqueueing asynchronously.",
      },
      {
        vi: "Thông báo ưu tiên cao (OTP/bảo mật) được chuyển tới nhà cung cấp trong vòng <= 2 giây ở điều kiện bình thường.",
        en: "High-priority notifications (OTP/security) dispatched to downstream providers within <= 2 seconds under normal operation.",
      },
      {
        vi: "Đảm bảo ngữ nghĩa at-least-once kết hợp khóa chống trùng ở worker để không mất thông báo khi worker khởi động lại.",
        en: "At-least-once delivery durability paired with worker-side deduplication so alerts survive worker restarts.",
      },
      {
        vi: "Cô lập lỗi giữa các kênh (Bulkhead): sự cố cổng SMS không làm tăng consumer lag ở kênh Push hay Email.",
        en: "Cross-channel fault isolation (Bulkhead): an SMS gateway outage must not degrade Push or Email consumer lag.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-notif-dau",
        metric: { vi: "Người dùng hoạt động hàng ngày (DAU)", en: "Daily Active Users (DAU)" },
        value: "15M users",
        rationale: {
          vi: "Trung bình mỗi người dùng nhận ~3 thông báo/ngày (giao dịch + tương tác + chiến dịch).",
          en: "Average of ~3 notifications per active user per day across transactional and engagement events.",
        },
      },
      {
        id: "ta-notif-daily",
        metric: { vi: "Tổng sản lượng thông báo/ngày", en: "Total Daily Notification Volume" },
        value: "45M notifications/day",
        rationale: {
          vi: "Phân bổ khoảng 70% Push (~31.5M), 20% Email (~9M) và 10% SMS (~4.5M).",
          en: "Split roughly 70% Push (~31.5M), 20% Email (~9M), and 10% SMS (~4.5M).",
        },
      },
      {
        id: "ta-notif-peak",
        metric: { vi: "Hệ số đỉnh (Peak-to-Average)", en: "Peak-to-Average Burst Ratio" },
        value: "6x during flash campaigns",
        rationale: {
          vi: "Các sự kiện khuyến mãi giờ vàng hoặc thông báo đồng loạt tạo lưu lượng đột biến trong vài phút.",
          en: "Flash promotions or breaking broadcasts trigger sudden multi-minute fan-out spikes.",
        },
      },
      {
        id: "ta-notif-payload",
        metric: { vi: "Kích thước trung bình 1 thông điệp", en: "Average Notification Event Payload" },
        value: "1.5 KB",
        rationale: {
          vi: "Chứa user_id, template_id, biến thay thế JSON, metadata kênh và khóa idempotency.",
          en: "Contains user_id, template_id, JSON substitution variables, channel metadata, and idempotency key.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "ce-notif-avg-qps",
        category: "qps",
        label: { vi: "Thông lượng trung bình & đỉnh (QPS)", en: "Average & Peak Ingestion QPS" },
        formula: "45,000,000 / 86,400 ≈ 521 msg/s; Peak = 521 × 6",
        result: "~521 avg QPS | ~3,125 peak QPS",
        note: {
          vi: "Trong bài mô phỏng DES, lưu lượng được chuẩn hóa về 110–240 RPS để quan sát rõ hàng đợi và độ trễ.",
          en: "Scaled proportionally to 110–240 RPS inside DES so queue growth and consumer lag remain crisp and observable.",
        },
      },
      {
        id: "ce-notif-bandwidth",
        category: "bandwidth",
        label: { vi: "Băng thông vào Message Broker", en: "Broker Ingress Bandwidth" },
        formula: "3,125 msg/s × 1.5 KB",
        result: "~4.7 MB/s (~37.5 Mbps)",
        note: {
          vi: "Với hệ số nhân bản Kafka RF=3, băng thông cụm nội bộ đạt ~14.1 MB/s lúc cao điểm.",
          en: "With Kafka Replication Factor = 3, aggregate cluster replication traffic reaches ~14.1 MB/s at peak.",
        },
      },
      {
        id: "ce-notif-storage",
        category: "storage",
        label: { vi: "Dung lượng log trạng thái (30 ngày)", en: "Delivery Log Storage (30-Day Hot)" },
        formula: "45M/day × 500 bytes × 30 days",
        result: "~675 GB/month",
        note: {
          vi: "Lưu metadata giao nhận (sent, delivered, failed, dlq) trong NoSQL phân vùng theo ngày.",
          en: "Delivery receipts and audit records stored in time-partitioned NoSQL tables before cold archival.",
        },
      },
      {
        id: "ce-notif-workers",
        category: "compute",
        label: { vi: "Số lượng Worker đồng thời lúc đỉnh", en: "Peak Worker Concurrency Slots" },
        formula: "3,125 msg/s × 0.045s provider RTT ≈ 141 active slots (×2 safety)",
        result: "~280 concurrent worker slots",
        note: {
          vi: "Cần dự phòng gấp đôi khi nhà cung cấp bên thứ ba bị chậm gấp 2–3 lần bình thường.",
          en: "2x headroom absorbs 2–3x downstream provider latency spikes before broker backlog accumulates.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-notif-send",
        method: "POST",
        path: "/v1/notifications/send",
        summary: {
          vi: "Tiếp nhận yêu cầu gửi thông báo (trả về 202 Accepted ngay sau khi đẩy vào broker).",
          en: "Enqueues a notification request and immediately returns 202 Accepted upon broker acknowledgement.",
        },
        requestSummary: "{ idempotencyKey, userId, channels: ['push','sms'], priority: 'high'|'bulk', templateId, params }",
        responseSummary: "202 Accepted { notificationId, status: 'queued', acceptedAt }",
        idempotencyOrAuthNote: {
          vi: "Bắt buộc Service JWT + header Idempotency-Key (TTL 24h trong Redis) để chống lặp từ producer.",
          en: "Requires internal Service JWT plus Idempotency-Key (24h Redis TTL) to prevent duplicate enqueueing.",
        },
      },
      {
        id: "api-notif-status",
        method: "GET",
        path: "/v1/notifications/{notificationId}",
        summary: {
          vi: "Truy vấn trạng thái giao nhận theo từng kênh (queued, sent, retrying, dlq).",
          en: "Retrieves per-channel delivery state (queued, sent, retrying, or dlq).",
        },
        requestSummary: "Path param notificationId + optional ?channel=sms",
        responseSummary: "200 OK { notificationId, deliveries: [{ channel, state, attemptCount, updatedAt }] }",
        idempotencyOrAuthNote: {
          vi: "Đọc từ cache trạng thái hoặc NoSQL delivery log theo partition key notificationId.",
          en: "Reads from delivery status cache or NoSQL partition keyed by notificationId.",
        },
      },
      {
        id: "api-notif-prefs",
        method: "PUT",
        path: "/v1/users/{userId}/notification-preferences",
        summary: {
          vi: "Cập nhật cấu hình nhận thông báo và khung giờ yên tĩnh của người dùng.",
          en: "Updates per-user channel opt-in settings and quiet-hours windows.",
        },
        requestSummary: "{ pushEnabled, smsEnabled, emailMarketingEnabled, quietHoursUtc: { start, end } }",
        responseSummary: "200 OK { userId, updatedAt }",
        idempotencyOrAuthNote: {
          vi: "Cập nhật DB rồi vô hiệu hóa cache preference của user để worker đọc chính sách mới nhất.",
          en: "Writes to persistent profile store and invalidates user preference cache.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-notif-log",
        name: "notification_deliveries",
        storageEngine: "NoSQL Wide-Column / Document Store (Cassandra / DynamoDB)",
        partitionOrIndexKey: "PK: (user_id, created_bucket), CK: notification_id",
        fields: [
          { name: "notification_id", type: "UUID", constraint: "NOT NULL, UNIQUE INDEX" },
          { name: "user_id", type: "BIGINT", constraint: "PARTITION KEY" },
          { name: "channel", type: "ENUM('push','sms','email')", constraint: "NOT NULL" },
          { name: "priority", type: "ENUM('critical','normal','bulk')", constraint: "NOT NULL" },
          { name: "status", type: "VARCHAR(24)", constraint: "queued|sent|retrying|dlq" },
          { name: "attempt_count", type: "SMALLINT", constraint: "DEFAULT 0" },
        ],
        accessPattern: {
          vi: "Ghi append-only tốc độ cao theo trạng thái worker và truy vấn lịch sử thông báo gần nhất theo user_id.",
          en: "High-throughput append-only status updates from workers and recent notification history lookups per user_id.",
        },
      },
      {
        id: "dm-notif-prefs",
        name: "user_notification_preferences",
        storageEngine: "SQL Primary + Redis Read Cache",
        partitionOrIndexKey: "PRIMARY KEY (user_id)",
        fields: [
          { name: "user_id", type: "BIGINT", constraint: "PRIMARY KEY" },
          { name: "device_tokens", type: "JSONB", constraint: "APNs/FCM active tokens" },
          { name: "channel_opt_in", type: "JSONB", constraint: "push/sms/email flags" },
          { name: "updated_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Đọc cực nhiều từ worker trước khi gửi (~95% hit qua Redis cache), cập nhật ít khi người dùng đổi cài đặt.",
          en: "Read-heavy lookup on every dispatch (~95% served from Redis cache); infrequent writes when users edit settings.",
        },
      },
    ],
    baselineArchitecture: {
      id: "cs04-baseline",
      kind: "baseline",
      name: {
        vi: "Gọi Đồng bộ Trực tiếp (Synchronous Coupled Sender)",
        en: "Synchronous Coupled Sender",
      },
      summary: {
        vi: "API Gateway chuyển request tới App Server gọi đồng bộ trực tiếp tới External Provider mà không có hàng đợi trung gian.",
        en: "API Gateway routes to an App Server that calls the external notification provider synchronously without an async broker.",
      },
      architecturalHighlights: [
        {
          vi: "Đơn giản, ít thành phần vận hành ở quy mô nhỏ.",
          en: "Minimal moving parts for early prototypes.",
        },
        {
          vi: "Không cô lập được độ trễ: khi provider bên thứ ba chậm, toàn bộ thread pool của App Server bị giữ chặt và timeout dây chuyền.",
          en: "No latency isolation: third-party provider slowdowns pin App Server worker threads and trigger cascading timeouts.",
        },
      ],
      tradeOffSummary: {
        vi: "Chi phí hạ tầng thấp nhưng sụp đổ nhanh khi provider gặp sự cố hoặc lưu lượng chiến dịch tăng vọt.",
        en: "Low baseline cost, but fragile under provider slowdowns or campaign traffic bursts.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "c4-base-client",
            kind: "client",
            label: "Producer Services",
            position: { x: 12, y: 50 },
            config: { arrivalKind: "burst", rps: 110, burstRps: 240, burstEveryMs: 1800, burstDurationMs: 600, requestTimeoutMs: 4500 },
          },
          {
            id: "c4-base-gw",
            kind: "api_gateway",
            label: "Notification API",
            position: { x: 36, y: 50 },
            config: { maxConcurrency: 36, maxQueueDepth: 160, processingLatencyMs: 4, latencyDistribution: "constant" },
          },
          {
            id: "c4-base-app",
            kind: "app_server",
            label: "Sync Dispatcher",
            position: { x: 60, y: 50 },
            config: { maxConcurrency: 8, maxQueueDepth: 120, processingLatencyMs: 24, latencyDistribution: "normal", latencyJitterMs: 5, retryEnabled: false },
          },
          {
            id: "c4-base-ext",
            kind: "external_service",
            label: "Shared SMS/Push Gateway",
            position: { x: 84, y: 50 },
            config: { maxConcurrency: 10, maxQueueDepth: 60, processingLatencyMs: 55, latencyDistribution: "normal", latencyJitterMs: 12, failureProbability: 0.08, isTerminal: true },
          },
        ],
        connections: [
          { id: "c4-b-e1", sourceId: "c4-base-client", targetId: "c4-base-gw", baseLatencyMs: 4, protocol: "http" },
          { id: "c4-b-e2", sourceId: "c4-base-gw", targetId: "c4-base-app", baseLatencyMs: 2, protocol: "http" },
          { id: "c4-b-e3", sourceId: "c4-base-app", targetId: "c4-base-ext", baseLatencyMs: 12, protocol: "http" },
        ],
      },
    },
    scaledArchitecture: {
      id: "cs04-scaled",
      kind: "scaled",
      name: {
        vi: "Tách Kênh Bất đồng bộ qua Broker + Worker Pool + DLQ",
        en: "Async Multi-Channel Broker + Worker Pools + DLQ",
      },
      summary: {
        vi: "API Gateway kiểm soát tải đầu vào, App Server đẩy sự kiện vào Message Broker đa phân vùng, sau đó 3 cụm Worker chuyên biệt xử lý song song cho Push, SMS và Email.",
        en: "Rate-limited API Gateway and ingestion tier publish events to a partitioned Message Broker consumed by dedicated Push, SMS, and Email worker pools.",
      },
      architecturalHighlights: [
        {
          vi: "Ingestion tách rời hoàn toàn khỏi thời gian phản hồi của nhà cung cấp ngoài, san phẳng các đợt burst 240 RPS.",
          en: "Decouples ingestion latency from external provider RTT, smoothing 240 RPS campaign bursts.",
        },
        {
          vi: "Ba cụm Worker độc lập (Push/SMS/Email) cô lập lỗi từng kênh và hỗ trợ retry + DLQ.",
          en: "Three independent channel worker pools isolate channel failures with broker-backed retries and DLQ routing.",
        },
      ],
      tradeOffSummary: {
        vi: "Tăng nhẹ độ trễ end-to-end vài chục ms qua hàng đợi và tăng chi phí vận hành cụm broker, đổi lại khả năng chịu burst và độ bền cực cao.",
        en: "Adds small queuing overhead and broker cluster complexity in exchange for high burst absorption and durability.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "c4-sc-client",
            kind: "client",
            label: "Producer Services",
            position: { x: 10, y: 50 },
            config: { arrivalKind: "burst", rps: 110, burstRps: 240, burstEveryMs: 1800, burstDurationMs: 600, requestTimeoutMs: 4500 },
          },
          {
            id: "c4-sc-gw",
            kind: "api_gateway",
            label: "Ingest API Gateway",
            position: { x: 26, y: 50 },
            config: { maxConcurrency: 60, maxQueueDepth: 250, processingLatencyMs: 3, rateLimitEnabled: true, rateLimitStrategy: "token_bucket", rateLimitCapacity: 280, rateLimitRefillPerSec: 220, idempotencyEnabled: true },
          },
          {
            id: "c4-sc-app",
            kind: "app_server",
            label: "Event Validator",
            position: { x: 42, y: 50 },
            config: { maxConcurrency: 28, maxQueueDepth: 160, processingLatencyMs: 6, latencyDistribution: "normal", latencyJitterMs: 2, idempotencyEnabled: true },
          },
          {
            id: "c4-sc-mq",
            kind: "message_broker",
            label: "Notification Broker",
            position: { x: 58, y: 50 },
            config: { maxConcurrency: 40, maxQueueDepth: 600, processingLatencyMs: 4, strategy: "round_robin", partitionCount: 8, consumerCount: 6, deliverySemantics: "at_least_once", maxDeliveryAttempts: 3, dlqEnabled: true },
          },
          {
            id: "c4-sc-wpush",
            kind: "worker",
            label: "Push Workers",
            position: { x: 74, y: 24 },
            config: { maxConcurrency: 12, maxQueueDepth: 180, processingLatencyMs: 18, latencyDistribution: "normal", latencyJitterMs: 4 },
          },
          {
            id: "c4-sc-wsms",
            kind: "worker",
            label: "SMS Workers",
            position: { x: 74, y: 50 },
            config: { maxConcurrency: 12, maxQueueDepth: 180, processingLatencyMs: 22, latencyDistribution: "normal", latencyJitterMs: 5 },
          },
          {
            id: "c4-sc-wemail",
            kind: "worker",
            label: "Email Workers",
            position: { x: 74, y: 76 },
            config: { maxConcurrency: 12, maxQueueDepth: 180, processingLatencyMs: 24, latencyDistribution: "normal", latencyJitterMs: 5 },
          },
          {
            id: "c4-sc-epush",
            kind: "external_service",
            label: "APNs / FCM",
            position: { x: 90, y: 24 },
            config: { maxConcurrency: 24, maxQueueDepth: 100, processingLatencyMs: 20, failureProbability: 0.02, isTerminal: true },
          },
          {
            id: "c4-sc-esms",
            kind: "external_service",
            label: "SMS Provider",
            position: { x: 90, y: 50 },
            config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 28, failureProbability: 0.04, isTerminal: true },
          },
          {
            id: "c4-sc-eemail",
            kind: "external_service",
            label: "Email SMTP/SES",
            position: { x: 90, y: 76 },
            config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 30, failureProbability: 0.02, isTerminal: true },
          },
        ],
        connections: [
          { id: "c4-s-e1", sourceId: "c4-sc-client", targetId: "c4-sc-gw", baseLatencyMs: 3, protocol: "http" },
          { id: "c4-s-e2", sourceId: "c4-sc-gw", targetId: "c4-sc-app", baseLatencyMs: 2, protocol: "grpc" },
          { id: "c4-s-e3", sourceId: "c4-sc-app", targetId: "c4-sc-mq", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c4-s-e4", sourceId: "c4-sc-mq", targetId: "c4-sc-wpush", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c4-s-e5", sourceId: "c4-sc-mq", targetId: "c4-sc-wsms", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c4-s-e6", sourceId: "c4-sc-mq", targetId: "c4-sc-wemail", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c4-s-e7", sourceId: "c4-sc-wpush", targetId: "c4-sc-epush", baseLatencyMs: 10, protocol: "http" },
          { id: "c4-s-e8", sourceId: "c4-sc-wsms", targetId: "c4-sc-esms", baseLatencyMs: 12, protocol: "http" },
          { id: "c4-s-e9", sourceId: "c4-sc-wemail", targetId: "c4-sc-eemail", baseLatencyMs: 12, protocol: "http" },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "cs04-alt-priority-cb",
        kind: "alternative",
        name: {
          vi: "Làn Ưu tiên (Priority Lanes) + Circuit Breaker Bảo vệ Kênh",
          en: "Priority Lanes + Per-Channel Circuit Breakers",
        },
        summary: {
          vi: "Phân tách làn Critical (OTP/Bảo mật) và làn Bulk (Marketing) qua Weighted Routing vào hai Broker riêng biệt, gắn Circuit Breaker trước đối tác để ngắt nhanh khi nhà cung cấp sập.",
          en: "Separates Critical (OTP/Security) and Bulk (Marketing) traffic via weighted routing into isolated brokers guarded by per-channel Circuit Breakers.",
        },
        architecturalHighlights: [
          {
            vi: "Đảm bảo làn OTP có SLA thấp ngay cả khi chiến dịch marketing đẩy hàng triệu thông báo.",
            en: "Guarantees low SLA latency on critical OTP lanes even during massive marketing blasts.",
          },
          {
            vi: "Circuit Breaker ngăn worker lặp vô ích vào đối tác đang lỗi và chuyển sang trạng thái Half-Open thăm dò phục hồi.",
            en: "Circuit Breakers fail fast when a provider degrades and probe recovery in Half-Open state.",
          },
        ],
        tradeOffSummary: {
          vi: "Tăng số lượng topic/broker và cấu hình ngưỡng ngắt mạch, nhưng bảo vệ tuyệt đối luồng thông báo tối quan trọng.",
          en: "Requires managing separate priority queues and breaker tuning, in return for strict critical-lane SLA protection.",
        },
        document: {
          schemaVersion: 2,
          nodes: [
            {
              id: "c4-alt-client",
              kind: "client",
              label: "Mixed Priority Producers",
              position: { x: 10, y: 50 },
              config: { arrivalKind: "burst", rps: 110, burstRps: 240, burstEveryMs: 1800, burstDurationMs: 600, requestTimeoutMs: 4500 },
            },
            {
              id: "c4-alt-gw",
              kind: "api_gateway",
              label: "Priority Classifier GW",
              position: { x: 26, y: 50 },
              config: { maxConcurrency: 56, maxQueueDepth: 240, processingLatencyMs: 3, strategy: "weighted_round_robin", loadSheddingEnabled: true, loadShedMaxQueueRatio: 0.9 },
            },
            {
              id: "c4-alt-mq-crit",
              kind: "message_broker",
              label: "Critical Lane Broker",
              position: { x: 44, y: 30 },
              config: { maxConcurrency: 28, maxQueueDepth: 300, processingLatencyMs: 3, partitionCount: 4, consumerCount: 4, maxDeliveryAttempts: 3, dlqEnabled: true },
            },
            {
              id: "c4-alt-mq-bulk",
              kind: "message_broker",
              label: "Bulk Campaign Broker",
              position: { x: 44, y: 70 },
              config: { maxConcurrency: 28, maxQueueDepth: 500, processingLatencyMs: 5, partitionCount: 4, consumerCount: 3, maxDeliveryAttempts: 3, dlqEnabled: true },
            },
            {
              id: "c4-alt-w-crit",
              kind: "worker",
              label: "Critical Workers",
              position: { x: 60, y: 30 },
              config: { maxConcurrency: 16, maxQueueDepth: 150, processingLatencyMs: 14, weight: 2 },
            },
            {
              id: "c4-alt-w-bulk",
              kind: "worker",
              label: "Bulk Workers",
              position: { x: 60, y: 70 },
              config: { maxConcurrency: 12, maxQueueDepth: 250, processingLatencyMs: 22, weight: 1 },
            },
            {
              id: "c4-alt-cb-crit",
              kind: "circuit_breaker",
              label: "OTP Circuit Breaker",
              position: { x: 75, y: 30 },
              config: { circuitBreakerEnabled: true, cbFailureThreshold: 5, cbOpenDurationMs: 1500, cbHalfOpenSuccessThreshold: 2, retryEnabled: true, retryMaxRetries: 2, retryBaseDelayMs: 15, retryBackoff: "exponential_jitter" },
            },
            {
              id: "c4-alt-cb-bulk",
              kind: "circuit_breaker",
              label: "Bulk Circuit Breaker",
              position: { x: 75, y: 70 },
              config: { circuitBreakerEnabled: true, cbFailureThreshold: 3, cbOpenDurationMs: 2500, cbHalfOpenSuccessThreshold: 2, retryEnabled: true, retryMaxRetries: 1, retryBaseDelayMs: 30 },
            },
            {
              id: "c4-alt-ext-crit",
              kind: "external_service",
              label: "Primary OTP Gateway",
              position: { x: 90, y: 30 },
              config: { maxConcurrency: 24, maxQueueDepth: 80, processingLatencyMs: 18, failureProbability: 0.02, isTerminal: true },
            },
            {
              id: "c4-alt-ext-bulk",
              kind: "external_service",
              label: "Bulk Push/Email Vendor",
              position: { x: 90, y: 70 },
              config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 26, failureProbability: 0.05, isTerminal: true },
            },
          ],
          connections: [
            { id: "c4-a-e1", sourceId: "c4-alt-client", targetId: "c4-alt-gw", baseLatencyMs: 3, protocol: "http" },
            { id: "c4-a-e2", sourceId: "c4-alt-gw", targetId: "c4-alt-mq-crit", baseLatencyMs: 2, weight: 2, protocol: "amqp" },
            { id: "c4-a-e3", sourceId: "c4-alt-gw", targetId: "c4-alt-mq-bulk", baseLatencyMs: 2, weight: 1, protocol: "amqp" },
            { id: "c4-a-e4", sourceId: "c4-alt-mq-crit", targetId: "c4-alt-w-crit", baseLatencyMs: 2, protocol: "amqp" },
            { id: "c4-a-e5", sourceId: "c4-alt-mq-bulk", targetId: "c4-alt-w-bulk", baseLatencyMs: 2, protocol: "amqp" },
            { id: "c4-a-e6", sourceId: "c4-alt-w-crit", targetId: "c4-alt-cb-crit", baseLatencyMs: 1, protocol: "http" },
            { id: "c4-a-e7", sourceId: "c4-alt-w-bulk", targetId: "c4-alt-cb-bulk", baseLatencyMs: 1, protocol: "http" },
            { id: "c4-a-e8", sourceId: "c4-alt-cb-crit", targetId: "c4-alt-ext-crit", baseLatencyMs: 10, protocol: "http" },
            { id: "c4-a-e9", sourceId: "c4-alt-cb-bulk", targetId: "c4-alt-ext-bulk", baseLatencyMs: 12, protocol: "http" },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-notif-lag",
        component: { vi: "Consumer Worker Pool & Kafka Partitions", en: "Consumer Worker Pool & Broker Partitions" },
        symptom: {
          vi: "Consumer lag tăng tuyến tính trong khi CPU máy chủ API vẫn rảnh.",
          en: "Consumer lag grows linearly while ingestion API CPU remains low.",
        },
        rootCause: {
          vi: "Số lượng worker concurrency hoặc số partition của topic ít hơn thông lượng đến, đặc biệt khi provider ngoài chậm lại.",
          en: "Worker concurrency slots or topic partitions are lower than arrival rate, amplified when external providers slow down.",
        },
        mitigation: {
          vi: "Tăng số partition tương ứng với consumer group, mở rộng concurrency pool hoặc tách thêm cụm worker song song theo kênh.",
          en: "Increase broker partitions aligned with consumer count and horizontally scale channel-specific worker pools.",
        },
      },
      {
        id: "bn-notif-retry-storm",
        component: { vi: "Chính sách Retry không Jitter", en: "Unjittered Fixed-Interval Retries" },
        symptom: {
          vi: "Nhà cung cấp bên thứ ba vừa hồi phục lại bị đánh sập tiếp bởi làn sóng retry đồng loạt.",
          en: "Third-party provider repeatedly collapses immediately after recovery due to synchronized retry waves.",
        },
        rootCause: {
          vi: "Hàng ngàn worker thử lại cùng chu kỳ cố định tạo hiệu ứng thundering herd.",
          en: "Thousands of workers retry on identical fixed timers, producing a thundering herd.",
        },
        mitigation: {
          vi: "Bật Exponential Backoff + Full Jitter, giới hạn maxDeliveryAttempts trước khi chuyển sang DLQ và gắn Circuit Breaker.",
          en: "Use Exponential Backoff with Full Jitter, cap maxDeliveryAttempts before DLQ routing, and add Circuit Breakers.",
        },
      },
      {
        id: "bn-notif-poison",
        component: { vi: "Thông điệp lỗi vĩnh viễn (Poison Pill)", en: "Poison Pill Messages" },
        symptom: {
          vi: "Một thông điệp có device token hỏng hoặc payload sai định dạng bị xử lý lặp đi lặp lại làm tắc nghẽn phân vùng.",
          en: "Malformed payloads or invalid device tokens block partition progress through endless retries.",
        },
        rootCause: {
          vi: "Không phân biệt lỗi tạm thời (429/5xx) với lỗi vĩnh viễn (400/InvalidToken) và thiếu DLQ.",
          en: "Retrying non-transient 4xx errors indefinitely without routing exhausted messages to a DLQ.",
        },
        mitigation: {
          vi: "Định tuyến sang Dead Letter Queue sau tối đa 3–5 lần thử thất bại và cảnh báo đội vận hành xử lý ngoại tuyến.",
          en: "Route failed messages to a DLQ after 3–5 failed attempts and alert operators for offline inspection.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-notif-provider-slowdown",
        title: {
          vi: "Nhà cung cấp Downstream Tăng độ trễ Gấp 3x",
          en: "Downstream Provider 3x Latency Spike",
        },
        description: {
          vi: "Cổng đối tác SMS/Push đột ngột phản hồi chậm gấp 3 lần bình thường tại t = 1200ms.",
          en: "Downstream worker/provider latency spikes 3x starting at t = 1200ms.",
        },
        expectedImpact: {
          vi: "Theo định luật Little (L = λ × W), thời gian giữ slot tăng gấp 3 làm hàng đợi worker phình to nếu concurrency không đủ dư.",
          en: "By Little's Law (L = λ × W), tripled service time triples active slot occupancy and builds deep consumer lag without spare worker concurrency.",
        },
        mitigationStrategy: {
          vi: "Dự phòng concurrency worker, tách worker song song và áp dụng retry backoff + DLQ có kiểm soát.",
          en: "Provision headroom concurrency, parallelize channel workers, and bound retries with DLQ fallback.",
        },
        faults: [
          {
            id: "f4-lat-spike",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "worker", index: 0 },
            startAtMs: 1200,
            magnitude: 3,
          },
        ],
      },
      {
        id: "fs-notif-worker-crash",
        title: {
          vi: "Sập Một Cụm Worker Tiêu thụ",
          en: "Consumer Worker Pool Crash",
        },
        description: {
          vi: "Một cụm worker gặp sự cố OOM và sập tại t = 1600ms trong lúc tải burst đang diễn ra.",
          en: "A worker pool crashes due to OOM at t = 1600ms during an active traffic burst.",
        },
        expectedImpact: {
          vi: "Thông lượng tiêu thụ giảm một nửa và độ sâu hàng đợi ở Message Broker tăng nhanh nếu thiếu worker dự phòng.",
          en: "Consumption capacity drops abruptly and broker backlog climbs unless healthy peer workers absorb rebalanced partitions.",
        },
        mitigationStrategy: {
          vi: "Duy trì nhiều cụm worker độc lập nối với Message Broker có health check để tái cân bằng consumer group.",
          en: "Run redundant worker pools behind a health-checked Message Broker for automatic consumer-group rebalancing.",
        },
        faults: [
          {
            id: "f4-worker-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "worker", index: 0 },
            startAtMs: 1600,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-notif-pii",
        threat: {
          vi: "Lộ thông tin nhạy cảm (OTP, email, số điện thoại) trong hàng đợi hoặc DLQ",
          en: "Exposure of PII or OTP codes inside message broker logs and DLQs",
        },
        impact: {
          vi: "Kẻ tấn công hoặc nhân sự nội bộ không có quyền có thể đọc mã OTP hoặc dữ liệu cá nhân.",
          en: "Unauthorized access to broker storage or DLQs leaks OTP codes and user contact details.",
        },
        defense: {
          vi: "Mã hóa payload đầu cuối (envelope encryption), ẩn OTP trong log/metrics và giới hạn TTL lưu trữ trong DLQ.",
          en: "Encrypt sensitive payloads at rest, redact OTP fields from observability logs, and enforce short DLQ retention TTLs.",
        },
      },
      {
        id: "sec-notif-spam",
        threat: {
          vi: "Lạm dụng API gửi thông báo (SMS Pumping / Bombing)",
          en: "API abuse and SMS pumping / bombing attacks",
        },
        impact: {
          vi: "Thiệt hại tài chính lớn do phí cước SMS quốc tế và ảnh hưởng uy tín thương hiệu.",
          en: "Severe financial billing spikes from fraudulent SMS traffic and degraded sender reputation.",
        },
        defense: {
          vi: "Áp dụng xác thực mTLS/JWT nội bộ, rate limit theo userId/IP/số điện thoại và kiểm tra bất thường đầu số.",
          en: "Enforce internal mTLS/JWT auth, per-recipient rate limiting, and destination country anomaly checks.",
        },
      },
      {
        id: "sec-notif-webhook",
        threat: {
          vi: "Giả mạo Webhook phản hồi trạng thái từ nhà cung cấp ngoài",
          en: "Spoofed delivery receipt webhooks from untrusted callers",
        },
        impact: {
          vi: "Ghi sai trạng thái giao nhận hoặc kích hoạt quy trình chuyển kênh dự phòng giả.",
          en: "Corrupts delivery telemetry or triggers bogus fallback channel dispatches.",
        },
        defense: {
          vi: "Xác minh chữ ký HMAC-SHA256 của webhook kèm timestamp chống phát lại (replay window).",
          en: "Verify HMAC-SHA256 signatures and timestamp replay windows on all provider callback webhooks.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Chi phí cước gọi bên thứ ba (đặc biệt SMS cao gấp 20–50 lần Push/Email) là khoản chi lớn nhất.",
          en: "Third-party delivery fees (especially SMS, often 20–50x costlier than Push/Email) dominate total cost.",
        },
        {
          vi: "Chi phí cụm Message Broker (phân vùng, lưu trữ đĩa) và Worker pool luôn trực sẵn để hấp thụ burst.",
          en: "Message Broker partitions/storage and over-provisioned worker headroom kept warm for traffic bursts.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Cần quy trình tái xử lý (replay) thông điệp từ DLQ có kiểm soát để tránh gửi trùng lặp cho người dùng cuối.",
          en: "Requires controlled DLQ replay tooling paired with idempotency checks so replayed alerts never duplicate.",
        },
        {
          vi: "Quản trị nhiều hạn mức tốc độ (rate limit) khác nhau cho từng nhà cung cấp APNs, FCM, Twilio và SES.",
          en: "Managing heterogeneous vendor rate limits and error semantics across APNs, FCM, SMS, and SMTP providers.",
        },
      ],
      sizingGuidance: {
        vi: "Ưu tiên Push trước khi fallback sang SMS để tối ưu chi phí; tách tối thiểu 2 làn (Critical vs Bulk) và cấp số partition bằng hoặc là bội số của số consumer tối đa.",
        en: "Prefer Push before SMS fallback for cost efficiency; maintain at least two priority lanes (Critical vs Bulk) and size partitions as a multiple of max consumers.",
      },
      pricingAssumptionNote: {
        vi: "Chi phí hạ tầng mô phỏng tập trung vào compute, broker partitions và worker pool trong mô hình giáo dục, chưa tính phí tin nhắn SMS thực tế theo nhà mạng.",
        en: "Modeled infrastructure costs reflect compute, broker partitions, and worker pools only; per-SMS carrier tariffs are excluded.",
      },
    },
    practiceChallenge: {
      id: "ch-04-notification-lag",
      title: {
        vi: "Xử lý Consumer Lag & Nhà cung cấp Downstream Chậm",
        en: "Handle Consumer Lag & Downstream Provider Slowdown",
      },
      prompt: {
        vi: "Hệ thống thông báo đang nhận đều 110 RPS nhưng tại t = 1200ms, Worker xử lý bị chậm gấp 3 lần (latency spike). Hãy mở rộng Worker/Broker hoặc bổ sung làn Worker song song + Circuit Breaker để giữ độ sâu hàng đợi <= 35, độ trễ p95 <= 220 ms và thông lượng >= 100 RPS.",
        en: "The notification pipeline receives 110 RPS steady load, and at t = 1200ms the primary worker encounters a 3x downstream latency spike. Scale worker concurrency/partitions or add a parallel channel worker + circuit breaker isolation to keep peak queue depth <= 35, p95 latency <= 220 ms, and completed throughput >= 100 RPS.",
      },
      scenarioDescription: {
        vi: "Cấu hình khởi đầu chỉ có 1 cụm Worker thiếu tài nguyên (maxConcurrency = 3, processingLatencyMs = 32ms) nên ngay trước sự cố đã sát ngưỡng bão hòa, và khi độ trễ tăng gấp 3x sẽ tạo consumer lag khổng lồ.",
        en: "The starter topology provisions a single under-sized worker pool (maxConcurrency = 3, processingLatencyMs = 32ms) that overflows into deep consumer lag as soon as the 3x slowdown hits at t = 1200ms.",
      },
      seed: 4049,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "constant",
        rps: 110,
        requestTimeoutMs: 4500,
      },
      faultRules: [
        {
          id: "ch4-worker-spike",
          kind: "latency_spike",
          targetSelector: { by: "node_id", id: "wrk-primary" },
          startAtMs: 1200,
          magnitude: 3,
        },
      ],
      starterDocument: {
        schemaVersion: 2,
        nodes: [
          {
            id: "ch4-client",
            kind: "client",
            label: "Notification Producers",
            position: { x: 10, y: 50 },
            config: { arrivalKind: "constant", rps: 110, requestTimeoutMs: 4500 },
          },
          {
            id: "gw-ingest",
            kind: "api_gateway",
            label: "Ingest Gateway",
            position: { x: 28, y: 50 },
            config: { maxConcurrency: 40, maxQueueDepth: 200, processingLatencyMs: 4, latencyDistribution: "constant" },
          },
          {
            id: "mq-notify",
            kind: "message_broker",
            label: "Notification Broker",
            position: { x: 48, y: 50 },
            config: { maxConcurrency: 28, maxQueueDepth: 600, processingLatencyMs: 5, latencyDistribution: "constant", strategy: "round_robin", partitionCount: 2, consumerCount: 2, deliverySemantics: "at_least_once", maxDeliveryAttempts: 1, dlqEnabled: true },
          },
          {
            id: "wrk-primary",
            kind: "worker",
            label: "Primary Channel Worker",
            position: { x: 68, y: 36 },
            config: { maxConcurrency: 3, maxQueueDepth: 500, processingLatencyMs: 32, latencyDistribution: "normal", latencyJitterMs: 5 },
          },
          {
            id: "ext-provider",
            kind: "external_service",
            label: "External Provider API",
            position: { x: 88, y: 50 },
            config: { maxConcurrency: 32, maxQueueDepth: 120, processingLatencyMs: 14, latencyDistribution: "normal", latencyJitterMs: 3, failureProbability: 0.03, isTerminal: true },
          },
        ],
        connections: [
          { id: "ch4-c1", sourceId: "ch4-client", targetId: "gw-ingest", baseLatencyMs: 3, protocol: "http" },
          { id: "ch4-c2", sourceId: "gw-ingest", targetId: "mq-notify", baseLatencyMs: 2, protocol: "amqp" },
          { id: "ch4-c3", sourceId: "mq-notify", targetId: "wrk-primary", baseLatencyMs: 2, protocol: "amqp" },
          { id: "ch4-c4", sourceId: "wrk-primary", targetId: "ext-provider", baseLatencyMs: 8, protocol: "http" },
        ],
      },
      optionalModules: [
        {
          id: "mod-parallel-worker",
          label: {
            vi: "Thêm Cụm Worker Kênh Song song (Channel Bulkhead)",
            en: "Add Parallel Channel Worker Pool",
          },
          description: {
            vi: "Bổ sung cụm worker thứ hai tiêu thụ song song từ Notification Broker, chia đôi tải và cô lập ảnh hưởng khi một nhánh gặp chậm trễ.",
            en: "Adds a second parallel worker pool consuming from the Notification Broker to split load and isolate slowdowns.",
          },
          tradeOffNote: {
            vi: "Tăng chi phí thêm một nhóm compute worker nhưng giảm mạnh rủi ro tắc nghẽn đơn điểm.",
            en: "Adds compute cost for a second worker pool while cutting single-pool congestion risk in half.",
          },
          addNodes: [
            {
              id: "wrk-secondary",
              kind: "worker",
              label: "Secondary Channel Worker",
              position: { x: 68, y: 68 },
              config: { maxConcurrency: 12, maxQueueDepth: 250, processingLatencyMs: 20, latencyDistribution: "normal", latencyJitterMs: 4 },
            },
          ],
          addConnections: [
            { id: "ch4-c5", sourceId: "mq-notify", targetId: "wrk-secondary", baseLatencyMs: 2, protocol: "amqp" },
            { id: "ch4-c6", sourceId: "wrk-secondary", targetId: "ext-provider", baseLatencyMs: 8, protocol: "http" },
          ],
        },
        {
          id: "mod-cb-isolation",
          label: {
            vi: "Circuit Breaker & Retry Có Backoff Bảo vệ Provider",
            en: "Circuit Breaker & Backoff Retry Guard",
          },
          description: {
            vi: "Chèn Circuit Breaker có chính sách Retry Exponential Backoff trước External Provider API để xử lý lỗi thoáng qua (3%) và bảo vệ kết nối.",
            en: "Inserts a Circuit Breaker with Exponential Backoff retries in front of the External Provider API to absorb transient errors.",
          },
          tradeOffNote: {
            vi: "Thêm 1 bước kiểm tra nhỏ (~1ms) và chi phí sidecar nhưng giảm tỷ lệ lỗi rớt thông điệp đáng kể.",
            en: "Adds minimal sidecar latency (~1ms) and cost while sharply lowering dropped-notification error rates.",
          },
          removeConnectionIds: ["ch4-c4"],
          addNodes: [
            {
              id: "cb-provider",
              kind: "circuit_breaker",
              label: "Provider Circuit Breaker",
              position: { x: 78, y: 36 },
              config: {
                circuitBreakerEnabled: true,
                cbFailureThreshold: 5,
                cbOpenDurationMs: 1500,
                cbHalfOpenSuccessThreshold: 2,
                retryEnabled: true,
                retryMaxRetries: 2,
                retryBaseDelayMs: 15,
                retryBackoff: "exponential_jitter",
              },
            },
          ],
          addConnections: [
            { id: "ch4-c7", sourceId: "wrk-primary", targetId: "cb-provider", baseLatencyMs: 1, protocol: "http" },
            { id: "ch4-c8", sourceId: "cb-provider", targetId: "ext-provider", baseLatencyMs: 7, protocol: "http" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-worker-concurrency",
          label: { vi: "Độ đồng thời Primary Worker", en: "Primary Worker Concurrency" },
          description: {
            vi: "Số tác vụ gửi thông báo xử lý song song tại Primary Worker.",
            en: "Maximum concurrent notification jobs handled by the Primary Worker.",
          },
          controlType: "range",
          targetNodeId: "wrk-primary",
          configKey: "maxConcurrency",
          defaultValue: 3,
          min: 2,
          max: 24,
          step: 1,
          unit: "slots",
        },
        {
          id: "lever-broker-partitions",
          label: { vi: "Số Partition trên Broker", en: "Broker Partition Count" },
          description: {
            vi: "Mức độ chia tách phân vùng dữ liệu song song trên Message Broker.",
            en: "Number of parallel partitions configured on the Message Broker.",
          },
          controlType: "range",
          targetNodeId: "mq-notify",
          configKey: "partitionCount",
          defaultValue: 2,
          min: 2,
          max: 16,
          step: 2,
        },
        {
          id: "lever-broker-consumers",
          label: { vi: "Số Consumer của Broker", en: "Broker Consumer Count" },
          description: {
            vi: "Số consumer được gán đọc song song từ các partition của Broker.",
            en: "Number of active consumers assigned across broker partitions.",
          },
          controlType: "range",
          targetNodeId: "mq-notify",
          configKey: "consumerCount",
          defaultValue: 2,
          min: 1,
          max: 16,
          step: 1,
        },
        {
          id: "lever-broker-retries",
          label: { vi: "Số lần thử lại tối đa (DLQ)", en: "Max Delivery Attempts (DLQ)" },
          description: {
            vi: "Số lần thử lại tối đa bằng Exponential Backoff trước khi đẩy thông điệp sang DLQ.",
            en: "Maximum broker delivery attempts with exponential backoff before routing to DLQ.",
          },
          controlType: "range",
          targetNodeId: "mq-notify",
          configKey: "maxDeliveryAttempts",
          defaultValue: 1,
          min: 1,
          max: 5,
          step: 1,
        },
      ],
      criteria: {
        minSettledRequests: 420,
        minCompletedRps: 100,
        maxP95LatencyMs: 220,
        maxErrorRate: 0.04,
        maxPeakQueueDepth: 35,
      },
      verifiedSolutions: [
        {
          id: "sol-04-pool-scale",
          name: {
            vi: "Phương án A: Mở rộng Worker Pool + Broker Partitions & Retry",
            en: "Solution A: Scale Primary Worker Pool + Broker Partitions & Retries",
          },
          summary: {
            vi: "Tăng độ đồng thời của Primary Worker lên 18 slot kết hợp 8 partition / 8 consumer và 3 lần thử lại DLQ để tự hấp thụ cú sốc chậm 3x mà không cần cụm worker thứ hai.",
            en: "Scales Primary Worker concurrency to 18 slots alongside 8 partitions, 8 consumers, and 3 delivery attempts to absorb the 3x latency spike inside a single pool.",
          },
          tradeOffAnalysis: {
            vi: "Kiến trúc gọn hơn và dễ quản trị 1 nhóm consumer, nhưng phụ thuộc hoàn toàn vào sức chứa dự phòng của một cụm worker duy nhất.",
            en: "Simpler single-pool operations, though resilience relies on vertical concurrency headroom rather than multi-pool isolation.",
          },
          activeModuleIds: [],
          leverValues: {
            "lever-worker-concurrency": 18,
            "lever-broker-partitions": 8,
            "lever-broker-consumers": 8,
            "lever-broker-retries": 3,
          },
        },
        {
          id: "sol-04-parallel-cb",
          name: {
            vi: "Phương án B: Worker Song song + Circuit Breaker & Backoff",
            en: "Solution B: Parallel Channel Worker + Circuit Breaker Guard",
          },
          summary: {
            vi: "Bật cụm Secondary Worker song song để chia tải và cô lập cú sốc ở Primary Worker (chỉ cần 10 slot), đồng thời thêm Circuit Breaker có backoff trước provider.",
            en: "Enables the Parallel Channel Worker to offload half of traffic (keeping Primary Worker at 10 slots) and adds the Circuit Breaker retry guard.",
          },
          tradeOffAnalysis: {
            vi: "Chi phí hàng tháng cao hơn nhẹ do có thêm worker và sidecar, nhưng đạt độ bền cô lập lỗi vượt trội khi một nhánh gặp sự cố.",
            en: "Slightly higher modeled monthly cost for dual workers and circuit-breaker guard, providing superior channel fault isolation.",
          },
          activeModuleIds: ["mod-parallel-worker", "mod-cb-isolation"],
          leverValues: {
            "lever-worker-concurrency": 10,
            "lever-broker-partitions": 6,
            "lever-broker-consumers": 6,
            "lever-broker-retries": 3,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Không có giải pháp duy nhất tối ưu cho mọi bối cảnh: mở rộng chiều rộng concurrency pool trong 1 cụm worker tiết kiệm chi phí hơn khi mọi kênh dùng chung hạ tầng, trong khi tách nhiều worker song song kèm Circuit Breaker tạo vách ngăn (Bulkhead) chống lan truyền lỗi chéo giữa các nhà cung cấp.",
        en: "Both horizontal concurrency scaling and multi-pool bulkhead isolation solve consumer lag differently: scaling one pool keeps topology lean, while parallel channel workers with Circuit Breakers prevent a degraded vendor from starving healthy channels.",
      },
    },
    quiz: [
      {
        id: "q4-1",
        question: {
          vi: "Tại sao hệ thống thông báo quy mô lớn luôn đặt Message Broker giữa API tiếp nhận và các Worker gửi ra ngoài?",
          en: "Why do large-scale notification systems place a Message Broker between the ingestion API and outbound Workers?",
        },
        conceptTag: "async-decoupling",
        options: [
          {
            id: "a",
            text: {
              vi: "Để tách rời độ trễ tiếp nhận khỏi tốc độ phản hồi của nhà cung cấp ngoài và san phẳng lưu lượng đỉnh (burst).",
              en: "To decouple ingestion latency from external provider RTT and absorb traffic bursts.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Để thay thế hoàn toàn nhu cầu dùng cơ sở dữ liệu lưu lịch sử thông báo.",
              en: "To eliminate the need for any persistent notification delivery database.",
            },
            whyWrong: {
              vi: "Broker chỉ giữ sự kiện tạm thời theo retention; trạng thái giao nhận lâu dài vẫn cần DB.",
              en: "Brokers provide bounded retention; long-term delivery audit logs still require a database.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Để bỏ qua bước kiểm tra quyền chọn (opt-out) của người dùng.",
              en: "To bypass user opt-out preference checks.",
            },
            whyWrong: {
              vi: "Worker hoặc tầng validation vẫn phải kiểm tra opt-out trước khi gửi ra ngoài.",
              en: "Validation or workers still enforce user opt-out preferences prior to dispatch.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Message Broker giúp API trả 202 Accepted cực nhanh, đồng thời giữ hàng đợi đệm bền vững khi lưu lượng tăng vọt hoặc nhà cung cấp ngoài bị chậm.",
          en: "A Message Broker lets ingestion return 202 Accepted immediately while buffering bursts and insulating callers from slow external providers.",
        },
      },
      {
        id: "q4-2",
        question: {
          vi: "Hậu quả phổ biến nhất khi dùng Retry chu kỳ cố định không có Jitter đối với một cổng SMS đang quá tải là gì?",
          en: "What is the primary danger of fixed-interval retries without jitter against an overloaded SMS gateway?",
        },
        conceptTag: "exponential-backoff-jitter",
        options: [
          {
            id: "a",
            text: {
              vi: "Hiệu ứng Thundering Herd — các worker thử lại đồng bộ thành từng đợt lớn tiếp tục đánh sập cổng đối tác.",
              en: "A Thundering Herd where synchronized retry waves repeatedly overwhelm the recovering provider.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Thông điệp tự động chuyển sang kênh Email.",
              en: "Messages silently reroute to the Email channel.",
            },
            whyWrong: {
              vi: "Retry chỉ gửi lại theo chính sách cấu hình, không tự đổi kênh trừ khi có logic fallback riêng.",
              en: "Retries repeat the same operation unless explicit cross-channel fallback logic exists.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Giảm độ trễ trung bình xuống 0 ms.",
              en: "It reduces average latency to 0 ms.",
            },
            whyWrong: {
              vi: "Nghẽn hàng đợi retry thực tế làm tăng mạnh độ trễ đuôi.",
              en: "Synchronized retry congestion dramatically increases tail latency.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Exponential Backoff kết hợp Full Jitter giúp giãn cách ngẫu nhiên thời điểm thử lại, tránh các đỉnh sóng đồng bộ.",
          en: "Exponential Backoff with Full Jitter spreads retry attempts across time, preventing synchronized load spikes.",
        },
      },
      {
        id: "q4-3",
        question: {
          vi: "Vai trò của Dead Letter Queue (DLQ) trong kiến trúc gửi thông báo là gì?",
          en: "What role does a Dead Letter Queue (DLQ) play in notification architectures?",
        },
        conceptTag: "dlq",
        options: [
          {
            id: "a",
            text: {
              vi: "Chứa các thông điệp đã hết số lần retry hợp lệ để không làm tắc nghẽn hàng đợi chính và phục vụ phân tích/replay sau.",
              en: "Captures messages that exhausted retry attempts so they do not block the main queue and can be inspected or replayed later.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Xóa vĩnh viễn mọi thông báo ưu tiên thấp vào ban đêm.",
              en: "Deletes all low-priority notifications overnight.",
            },
            whyWrong: {
              vi: "DLQ lưu giữ để điều tra sự cố chứ không phải cơ chế xóa bỏ thông báo.",
              en: "DLQs preserve failed messages for debugging and replay rather than discarding them silently.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tăng tốc độ phân giải DNS cho API Gateway.",
              en: "Accelerates DNS resolution on the API Gateway.",
            },
            whyWrong: {
              vi: "DLQ nằm ở tầng bất đồng bộ phía sau broker, không liên quan DNS.",
              en: "DLQs operate on async message consumers, unrelated to DNS resolution.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "DLQ cách ly các poison-pill hoặc lỗi kéo dài khỏi luồng chính, giữ consumer lag của hàng đợi khỏe mạnh ở mức thấp.",
          en: "DLQs quarantine poison-pill or persistently failing messages so healthy traffic keeps flowing smoothly.",
        },
      },
      {
        id: "q4-4",
        question: {
          vi: "Tại sao nên tách Topic/Worker riêng cho thông báo OTP (Critical) và thông báo Khuyến mãi (Bulk)?",
          en: "Why should Critical OTP notifications and Bulk Marketing campaigns use separate topics and worker pools?",
        },
        conceptTag: "bulkhead-priority",
        options: [
          {
            id: "a",
            text: {
              vi: "Áp dụng mẫu Bulkhead chống hiệu ứng 'noisy neighbor': hàng triệu tin khuyến mãi không thể làm chậm mã OTP.",
              en: "Implements the Bulkhead pattern against noisy neighbors so millions of promo sends never delay OTP codes.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Để buộc cả hai loại thông báo dùng chung 1 thread pool cho dễ theo dõi.",
              en: "To force both workloads onto one shared thread pool.",
            },
            whyWrong: {
              vi: "Dùng chung 1 thread pool/queue chính là nguyên nhân gây head-of-line blocking.",
              en: "Sharing one queue/pool is precisely what causes head-of-line blocking.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Để vô hiệu hóa tính năng idempotency trên thông báo OTP.",
              en: "To disable idempotency on OTP notifications.",
            },
            whyWrong: {
              vi: "Thông báo OTP vẫn cần chống lặp và kiểm soát tốc độ nghiêm ngặt.",
              en: "OTP messages still need strict deduplication and abuse rate limiting.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Priority Lanes + Bulkhead đảm bảo tài nguyên tối thiểu cho làn ưu tiên cao bất chấp lưu lượng đột biến ở làn thấp.",
          en: "Priority Lanes and Bulkheads reserve dedicated capacity for time-critical alerts regardless of bulk campaign volume.",
        },
      },
      {
        id: "q4-5",
        question: {
          vi: "Nếu một nhà cung cấp bên thứ ba bị tăng độ trễ gấp 3 lần (W tăng 3x) ở tải không đổi λ, điều gì xảy ra với số slot worker đang bận theo định luật Little (L = λ × W)?",
          en: "If an external provider experiences a 3x latency spike (W triples) under steady arrival rate λ, what happens to active worker slot occupancy by Little's Law (L = λ × W)?",
        },
        conceptTag: "littles-law",
        options: [
          {
            id: "a",
            text: {
              vi: "Số slot bận cần thiết tăng gấp 3 lần; nếu maxConcurrency nhỏ hơn mức đó, hàng đợi consumer lag sẽ tích tụ nhanh chóng.",
              en: "Required concurrent slots triple; if maxConcurrency is below that demand, consumer queue lag builds rapidly.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Số slot bận giảm đi 3 lần vì worker nghỉ chờ.",
              en: "Active slot usage drops 3x while workers wait.",
            },
            whyWrong: {
              vi: "Worker đang chờ I/O đồng bộ vẫn chiếm giữ concurrency slot cho tới khi request kết thúc hoặc timeout.",
              en: "Workers awaiting I/O continue holding concurrency slots until completion or timeout.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Không ảnh hưởng gì đến hàng đợi miễn là API Gateway có rate limiter.",
              en: "Queue depth is unaffected as long as the API Gateway has a rate limiter.",
            },
            whyWrong: {
              vi: "Nếu tải bình thường đã vượt năng lực sau khi bị chậm 3x, hàng đợi vẫn đầy dù không có burst.",
              en: "If steady-state traffic exceeds the degraded worker throughput, queues still accumulate.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Định luật Little cho thấy L tỉ lệ thuận trực tiếp với W: độ trễ phục vụ tăng 3x đòi hỏi năng lực đồng thời tăng tương ứng 3x để tránh ứ đọng.",
          en: "By Little's Law, L scales linearly with W: tripling service time requires 3x concurrency headroom to prevent queue buildup.",
        },
      },
    ],
    references: [
      {
        id: "ref-04-aws-backoff",
        title: "Exponential Backoff And Jitter",
        source: "AWS Architecture Blog (Marc Brooker)",
        url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/",
        kind: "documentation",
        note: {
          vi: "Phân tích toán học vì sao Full Jitter vượt trội so với Exponential Backoff thuần khi chống thundering herd.",
          en: "Mathematical analysis showing why Full Jitter outperforms unjittered exponential backoff under contention.",
        },
      },
      {
        id: "ref-04-ddia",
        title: "Designing Data-Intensive Applications — Stream Processing & Messaging",
        source: "O'Reilly Media (Martin Kleppmann)",
        kind: "book",
        note: {
          vi: "Chương 11 trình bày nền tảng log-based message broker, consumer groups, offsets và xử lý lỗi.",
          en: "Chapter 11 covers partitioned log-based brokers, consumer groups, offsets, and fault tolerance.",
        },
      },
      {
        id: "ref-04-patterns",
        title: "Cloud Design Patterns: Circuit Breaker & Queue-Based Load Leveling",
        source: "Microsoft Azure Architecture Center",
        url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker",
        kind: "documentation",
        note: {
          vi: "Mô tả mẫu thiết kế Circuit Breaker và tách tải bất đồng bộ bảo vệ dịch vụ downstream.",
          en: "Reference patterns for Circuit Breakers and Queue-Based Load Leveling protecting external dependencies.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Các kênh Push, SMS, Email được mô hình hóa bằng Worker pool và External Service với xác suất lỗi và độ trễ chuẩn hóa.",
          en: "Push, SMS, and Email delivery channels are modeled via Worker pools and External Services with parameterized latency and failure rates.",
        },
        {
          vi: "Phân vùng (partition) và nhóm consumer của Message Broker được trừu tượng hóa bằng độ sâu hàng đợi, số lần thử lại và bộ đếm DLQ xác định.",
          en: "Broker partitions and consumer groups are abstracted as deterministic queue capacity, retry attempts, and DLQ counters rather than Raft ISR logs.",
        },
        {
          vi: "Lưu lượng burst và độ trễ spike được điều chỉnh về thang 110–240 RPS trong cửa sổ mô phỏng 4.5 giây để quan sát rõ tác động.",
          en: "Traffic rates (110–240 RPS) and 4.5s simulation windows scale down production QPS proportionally for crisp DES visualization.",
        },
      ],
      limitations: [
        {
          vi: "Không mô phỏng kết nối HTTP/2 đa luồng thực tế tới APNs/FCM hay cơ chế quay vòng certificate bảo mật.",
          en: "Does not simulate persistent HTTP/2 multiplexed APNs connections or TLS certificate rotation.",
        },
        {
          vi: "Chưa mô hình hóa thuật toán chọn lọc khung giờ yên tĩnh (timezone scheduling) theo từng quốc gia.",
          en: "Per-timezone quiet-hours scheduling delays are omitted from the DES timing path.",
        },
        {
          vi: "Thông số nhà cung cấp ngoài là giá trị tổng hợp phục vụ học tập, không phải SLA cam kết của bất kỳ nhà mạng nào.",
          en: "External provider parameters represent synthetic educational values rather than SLA guarantees of any specific vendor.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ mục đích giáo dục trên SystemVerse, KHÔNG phải tuyên bố hay mô tả triển khai nội bộ của bất kỳ công ty cụ thể nào.",
        en: "This is an educational reference architecture created for SystemVerse learning simulations and is NOT a claim about the internal implementation of any named company.",
      },
    },
  },

  // =========================================================================
  // Case Study #5: Real-time Chat Application
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-05-realtime-chat-application",
    number: 5,
    slug: "realtime-chat-application",
    category: "messaging-realtime",
    difficulty: "intermediate",
    estimatedMinutes: 45,
    title: {
      vi: "Ứng dụng Nhắn tin Thời gian thực (Real-time Chat)",
      en: "Real-time Chat Application",
    },
    subtitle: {
      vi: "Gateway WebSocket có trạng thái, pub/sub fan-out và lưu trữ tin nhắn.",
      en: "Stateful WebSocket gateways, pub/sub fan-out routing, presence, and message storage.",
    },
    summary: {
      vi: "Thiết kế hệ thống nhắn tin thời gian thực hỗ trợ trò chuyện 1-1 và nhóm nhỏ với cụm WebSocket Gateway có trạng thái, cân bằng tải Least Connections / Consistent Hashing, định tuyến Pub/Sub giữa các gateway, Presence Cache và lưu trữ tin nhắn trên NoSQL.",
      en: "Architect a real-time 1-to-1 and group chat platform using stateful WebSocket Gateways, Least Connections / Consistent Hashing load balancing, cross-gateway Pub/Sub fan-out, Presence Caching, and NoSQL message persistence.",
    },
    tags: ["chat", "websocket", "pub-sub", "consistent-hashing"],
    relatedLessonSlugs: [
      "websocket-sse-polling",
      "publish-subscribe",
      "consistent-hashing",
      "least-connections",
      "relational-vs-nosql-databases",
    ],
    defaultSeed: 5051,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 90,
      burstRps: 200,
      burstEveryMs: 1600,
      burstDurationMs: 600,
      requestTimeoutMs: 4000,
    },
    problemStatement: {
      vi: "Ứng dụng nhắn tin thời gian thực phải duy trì hàng triệu kết nối song công (full-duplex) liên tục từ thiết bị di động và web để giao nhận tin nhắn trong vài chục mili-giây. Khác với REST API phi trạng thái, mỗi WebSocket Gateway giữ trạng thái socket của hàng chục nghìn người dùng đang kết nối vào chính node đó. Khi người dùng A kết nối tới Gateway 1 gửi tin nhắn cho người dùng B đang kết nối tới Gateway 2 (hoặc vào nhóm chat 200 người), hệ thống cần lớp Pub/Sub chuyển tiếp nhanh, đồng bộ trạng thái online/offline (Presence), lưu trữ lịch sử tin nhắn bền vững theo thứ tự thời gian và tự động chuyển hướng nhanh nếu một Gateway sập.",
      en: "A real-time chat system maintains millions of persistent full-duplex connections from mobile and web clients for sub-100ms message delivery. Unlike stateless REST APIs, each WebSocket Gateway holds live socket state for tens of thousands of connected users. When User A on Gateway 1 messages User B on Gateway 2—or broadcasts to a 200-member group—the backend must route frames across gateways via Pub/Sub, serve low-latency online/offline presence, persist ordered chat history in high-write storage, and fail over gracefully when a gateway node crashes.",
    },
    functionalRequirements: [
      {
        vi: "Nhắn tin 1-1 và trò chuyện nhóm theo thời gian thực với xác nhận đã gửi / đã nhận / đã xem.",
        en: "Real-time 1-to-1 and group messaging with sent, delivered, and read receipt states.",
      },
      {
        vi: "Hiển thị trạng thái trực tuyến (Presence: online, last seen, typing indicator) cập nhật theo nhịp tim (heartbeat).",
        en: "Online presence indicators (online, last seen, typing) maintained via periodic heartbeats.",
      },
      {
        vi: "Đồng bộ tin nhắn ngoại tuyến (offline catch-up) và tải lịch sử trò chuyện theo thứ tự khi thiết bị kết nối lại.",
        en: "Offline message queueing and ordered history synchronization when clients reconnect.",
      },
      {
        vi: "Hỗ trợ đa thiết bị cho cùng một tài khoản và thông báo đẩy khi mọi phiên WebSocket đều ngoại tuyến.",
        en: "Multi-device synchronization per user account and fallback push notifications when all sockets are offline.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ trễ chuyển tiếp tin nhắn trực tuyến p95 <= 120 ms trong cùng vùng địa lý.",
        en: "Online message delivery p95 latency <= 120 ms within a region.",
      },
      {
        vi: "Tính sẵn sàng cao: khi một WebSocket Gateway gặp sự cố, người dùng tự kết nối lại sang node dự phòng và giữ được >= 80% tính khả dụng trong cửa sổ lỗi.",
        en: "High availability: when a WebSocket Gateway crashes, healthy peer gateways absorb traffic and preserve >= 80% availability across the failure window.",
      },
      {
        vi: "Đảm bảo thứ tự nhân quả tương đối trong từng cuộc hội thoại bằng ID tăng dần đơn điệu (Snowflake / ULID).",
        en: "Per-conversation message ordering guaranteed using monotonically sortable message IDs (Snowflake / ULID).",
      },
      {
        vi: "Tối ưu chi phí ghi lớn: hệ thống lưu trữ chịu được tỷ lệ ghi cao (write-heavy) hơn hẳn so với ứng dụng web đọc nặng truyền thống.",
        en: "Write-optimized persistence capable of sustaining high-throughput append-only chat writes.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-chat-dau",
        metric: { vi: "Người dùng hoạt động hàng ngày & kết nối đồng thời", en: "DAU & Peak Concurrent Sockets" },
        value: "25M DAU / 5M concurrent sockets",
        rationale: {
          vi: "Khoảng 20% DAU giữ kết nối WebSocket mở đồng thời vào giờ cao điểm buổi tối.",
          en: "Roughly 20% of DAU maintain concurrent persistent WebSocket connections during evening peaks.",
        },
      },
      {
        id: "ta-chat-msgs",
        metric: { vi: "Sản lượng tin nhắn gửi mỗi ngày", en: "Daily Message Volume" },
        value: "1.5B messages/day",
        rationale: {
          vi: "Trung bình 60 tin nhắn gửi đi mỗi người dùng hoạt động trong ngày.",
          en: "Average of 60 outbound messages per daily active user.",
        },
      },
      {
        id: "ta-chat-fanout",
        metric: { vi: "Hệ số Fan-out trung bình (1-1 + Nhóm)", en: "Average Delivery Fan-out Factor" },
        value: "2.2x recipients/message",
        rationale: {
          vi: "Kết hợp chat 1-1 đa thiết bị và các nhóm nhỏ khiến mỗi tin gửi đi trung bình tới ~2.2 đích nhận.",
          en: "Multi-device 1-to-1 sessions plus small group chats yield ~2.2 target deliveries per sent message.",
        },
      },
      {
        id: "ta-chat-size",
        metric: { vi: "Kích thước bản ghi tin nhắn trung bình", en: "Average Stored Message Size" },
        value: "400 bytes",
        rationale: {
          vi: "Gồm conversation_id, message_id, sender_id, timestamp và nội dung văn bản ngắn (media lưu ở Object Storage).",
          en: "Includes conversation_id, message_id, sender_id, timestamp, and short text body (attachments live in Object Storage).",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "ce-chat-qps",
        category: "qps",
        label: { vi: "Thông lượng gửi & phát tán tin nhắn (QPS)", en: "Send & Fan-out Delivery QPS" },
        formula: "1.5B / 86,400 ≈ 17.4K write QPS; Peak (3x) ≈ 52K QPS; Fan-out ≈ 114K deliveries/s",
        result: "~17.4K avg | ~52K peak write QPS",
        note: {
          vi: "Mô phỏng DES chuẩn hóa ở 90–200 RPS với các đợt fan-out burst để kiểm thử tắc nghẽn gateway và DB.",
          en: "DES scenarios normalize arrival rates to 90–200 RPS with fan-out bursts to expose gateway and storage saturation.",
        },
      },
      {
        id: "ce-chat-storage",
        category: "storage",
        label: { vi: "Lưu trữ lịch sử tin nhắn mỗi năm", en: "Annual Message Storage" },
        formula: "1.5B/day × 400 bytes × 365 days",
        result: "~219 TB/year",
        note: {
          vi: "Phù hợp mô hình Wide-Column NoSQL (Cassandra/ScyllaDB) phân mảnh theo conversation_id.",
          en: "Suited to Wide-Column NoSQL (Cassandra/ScyllaDB) partitioned by conversation_id for sequential disk writes.",
        },
      },
      {
        id: "ce-chat-presence",
        category: "memory",
        label: { vi: "Bộ nhớ Presence Cache (Redis)", en: "Presence Cache Memory Footprint" },
        formula: "5M online users × ~128 bytes (user_id, gateway_id, last_heartbeat)",
        result: "~640 MB hot working set (~2 GB w/ overhead)",
        note: {
          vi: "Nhẹ và cực nhanh khi dùng Redis Hash/String kèm TTL ngắn (30–60 giây) gia hạn qua heartbeat.",
          en: "Compact Redis working set using short-TTL keys (30–60s) refreshed by client heartbeats.",
        },
      },
      {
        id: "ce-chat-gw-nodes",
        category: "compute",
        label: { vi: "Số lượng WebSocket Gateway cho 5M kết nối", en: "WebSocket Gateway Count for 5M Sockets" },
        formula: "5,000,000 sockets / 50,000 sockets per node",
        result: "~100–120 stateful gateway nodes",
        note: {
          vi: "Mỗi kết nối WebSocket tiêu tốn ~10–20 KB RAM cho socket buffer và descriptor nhân hệ điều hành.",
          en: "Each idle WebSocket consumes ~10–20 KB of kernel socket buffers and application state.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-chat-ws",
        method: "WS",
        path: "/v1/ws/connect",
        summary: {
          vi: "Nâng cấp kết nối song công WebSocket cho khung tin nhắn, ACK và tín hiệu Presence.",
          en: "Persistent full-duplex WebSocket stream carrying chat frames, delivery ACKs, and heartbeats.",
        },
        requestSummary: "Upgrade: websocket + ?token=<JWT> + frame { clientMsgId, conversationId, body }",
        responseSummary: "WS frames: { type: 'ack'|'message'|'presence', serverMsgId, seqTimestamp }",
        idempotencyOrAuthNote: {
          vi: "Client gửi kèm clientMsgId (UUID) để gateway/DB khử trùng lặp khi mạng di động chập chờn.",
          en: "Clients attach clientMsgId (UUID) so retries across flaky mobile networks are deduplicated idempotently.",
        },
      },
      {
        id: "api-chat-history",
        method: "GET",
        path: "/v1/conversations/{conversationId}/messages",
        summary: {
          vi: "Tải lịch sử tin nhắn phân trang theo con trỏ (cursor pagination) theo chiều thời gian.",
          en: "Fetches cursor-paginated message history ordered by monotonic messageId.",
        },
        requestSummary: "?beforeMessageId=<snowflakeId>&limit=50",
        responseSummary: "200 OK { messages: [...], nextCursor, hasMore }",
        idempotencyOrAuthNote: {
          vi: "Kiểm tra thành viên hội thoại (RBAC) trước khi truy vấn NoSQL theo partition conversation_id.",
          en: "Authorizes conversation membership before issuing range scan on conversation_id partition.",
        },
      },
      {
        id: "api-chat-presence",
        method: "POST",
        path: "/v1/presence/batch",
        summary: {
          vi: "Truy vấn trạng thái online của danh sách bạn bè từ Presence Cache.",
          en: "Batch-queries online/last-seen status for a contact list from Presence Cache.",
        },
        requestSummary: "{ userIds: ['u1', 'u2', ...] } (max 200)",
        responseSummary: "200 OK { statuses: [{ userId, online, lastSeenAt }] }",
        idempotencyOrAuthNote: {
          vi: "Đọc trực tiếp từ Redis Presence Cache với fallback về bảng user_presence khi miss.",
          en: "Served primarily from Redis Presence Cache with read-through fallback on miss.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-chat-messages",
        name: "messages_by_conversation",
        storageEngine: "Wide-Column NoSQL (Cassandra / ScyllaDB)",
        partitionOrIndexKey: "PK: (conversation_id, bucket_month), CK: message_id DESC",
        fields: [
          { name: "conversation_id", type: "UUID", constraint: "PARTITION KEY" },
          { name: "bucket_month", type: "INT", constraint: "PARTITION KEY (YYYYMM)" },
          { name: "message_id", type: "BIGINT", constraint: "CLUSTERING KEY DESC (Snowflake)" },
          { name: "sender_id", type: "BIGINT", constraint: "NOT NULL" },
          { name: "client_msg_id", type: "UUID", constraint: "IDEMPOTENCY DEDUP" },
          { name: "payload", type: "TEXT", constraint: "ENCRYPTED BODY" },
        ],
        accessPattern: {
          vi: "Ghi nối đuôi siêu nhanh và đọc tuần tự 50 tin nhắn mới nhất chỉ trong 1 partition scan (bucket_month tránh phình partition vô hạn).",
          en: "Fast sequential appends and single-partition range reads for the latest 50 messages; monthly buckets bound partition size.",
        },
      },
      {
        id: "dm-chat-inbox",
        name: "user_conversations_inbox",
        storageEngine: "NoSQL / Sharded SQL",
        partitionOrIndexKey: "PK: user_id, CK: last_message_at DESC",
        fields: [
          { name: "user_id", type: "BIGINT", constraint: "PARTITION KEY" },
          { name: "conversation_id", type: "UUID", constraint: "NOT NULL" },
          { name: "last_read_msg_id", type: "BIGINT", constraint: "UNREAD COUNTER TRACKING" },
          { name: "last_message_at", type: "BIGINT", constraint: "CLUSTERING KEY DESC" },
        ],
        accessPattern: {
          vi: "Truy vấn danh sách hội thoại ở màn hình chính và đếm số tin chưa đọc khi người dùng mở ứng dụng.",
          en: "Powers the home inbox conversation list and unread badge counts on app launch.",
        },
      },
    ],
    baselineArchitecture: {
      id: "cs05-baseline",
      kind: "baseline",
      name: {
        vi: "WebSocket Gateway Đơn lẻ + SQL Database",
        en: "Single Stateful Gateway + SQL Database",
      },
      summary: {
        vi: "Mọi kết nối đi qua Load Balancer tới một WebSocket Gateway duy nhất rồi ghi trực tiếp vào SQL Database.",
        en: "Traffic passes through a Load Balancer to a single stateful WebSocket Gateway backed by one SQL Database.",
      },
      architecturalHighlights: [
        {
          vi: "Không cần đồng bộ chéo giữa các gateway vì mọi người dùng đều nằm trên cùng 1 node.",
          en: "Requires no cross-gateway Pub/Sub since every user terminates on a single node.",
        },
        {
          vi: "Điểm lỗi đơn nghiêm trọng (SPOF): khi gateway sập hoặc khởi động lại, toàn bộ 100% kết nối bị rớt đồng loạt.",
          en: "Severe Single Point of Failure: a single gateway crash drops 100% of real-time chat traffic.",
        },
      ],
      tradeOffSummary: {
        vi: "Triển khai tối giản nhưng không thể mở rộng vượt ngưỡng file descriptor của 1 máy chủ và mất sạch kết nối khi node sập.",
        en: "Trivial topology that hits single-node socket limits and suffers total outages on gateway failure.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "c5-base-client",
            kind: "client",
            label: "Mobile & Web Chat Clients",
            position: { x: 10, y: 50 },
            config: { arrivalKind: "burst", rps: 90, burstRps: 200, burstEveryMs: 1600, burstDurationMs: 600, requestTimeoutMs: 4000 },
          },
          {
            id: "c5-base-lb",
            kind: "load_balancer",
            label: "Edge Load Balancer",
            position: { x: 32, y: 50 },
            config: { strategy: "round_robin", healthCheckEnabled: false },
          },
          {
            id: "c5-base-gw",
            kind: "app_server",
            label: "Single WS Gateway",
            position: { x: 58, y: 50 },
            config: { maxConcurrency: 18, maxQueueDepth: 120, processingLatencyMs: 16, latencyDistribution: "normal", latencyJitterMs: 4 },
          },
          {
            id: "c5-base-db",
            kind: "sql_database",
            label: "Monolith Chat SQL DB",
            position: { x: 84, y: 50 },
            config: { maxConcurrency: 6, connectionPoolSize: 6, maxQueueDepth: 120, processingLatencyMs: 18, writeRatio: 0.7, writeLatencyMs: 30 },
          },
        ],
        connections: [
          { id: "c5-b-e1", sourceId: "c5-base-client", targetId: "c5-base-lb", baseLatencyMs: 4, protocol: "http" },
          { id: "c5-b-e2", sourceId: "c5-base-lb", targetId: "c5-base-gw", baseLatencyMs: 2, protocol: "tcp" },
          { id: "c5-b-e3", sourceId: "c5-base-gw", targetId: "c5-base-db", baseLatencyMs: 3, protocol: "sql" },
        ],
      },
    },
    scaledArchitecture: {
      id: "cs05-scaled",
      kind: "scaled",
      name: {
        vi: "Cụm WS Gateway Dự phòng + Pub/Sub Fan-out + Presence Cache + NoSQL",
        en: "Redundant WS Gateways + Pub/Sub Fan-out + Presence Cache + NoSQL",
      },
      summary: {
        vi: "Load Balancer Least Connections có health check nhanh cân bằng tải giữa nhiều WS Gateway, phối hợp Pub/Sub Broker, Presence Cache và NoSQL Store thông lượng cao.",
        en: "Health-checked Least Connections LB distributes traffic across redundant WS Gateways backed by a Pub/Sub fan-out broker, Presence Cache, and high-write NoSQL store.",
      },
      architecturalHighlights: [
        {
          vi: "Least Connections cân bằng đều số socket sống thay vì chỉ đếm số request, tránh dồn kết nối dài hạn vào 1 node.",
          en: "Least Connections balances live connection pressure rather than naive request counts.",
        },
        {
          vi: "Pub/Sub Broker + Fan-out Worker tách luồng phát tán tin nhắn nhóm ra khỏi luồng socket chính, lưu bền vững vào NoSQL.",
          en: "Pub/Sub Broker + Fan-out Worker decouples group fan-out bursts while persisting messages into NoSQL.",
        },
      ],
      tradeOffSummary: {
        vi: "Cần quản lý thêm lớp Pub/Sub và đồng bộ trạng thái presence phân tán, nhưng chịu được sập gateway và bão fan-out.",
        en: "Requires distributed Pub/Sub and presence state management, delivering high resilience against gateway crashes and fan-out spikes.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "c5-sc-client",
            kind: "client",
            label: "Mobile & Web Clients",
            position: { x: 8, y: 50 },
            config: { arrivalKind: "burst", rps: 90, burstRps: 200, burstEveryMs: 1600, burstDurationMs: 600, requestTimeoutMs: 4000 },
          },
          {
            id: "c5-sc-lb",
            kind: "load_balancer",
            label: "Least-Conn Edge LB",
            position: { x: 24, y: 50 },
            config: { strategy: "least_connections", healthCheckEnabled: true, healthCheckIntervalMs: 200, unhealthyThreshold: 1, healthyThreshold: 1 },
          },
          {
            id: "c5-sc-gw1",
            kind: "app_server",
            label: "WS Gateway 1",
            position: { x: 42, y: 32 },
            config: { maxConcurrency: 24, maxQueueDepth: 150, processingLatencyMs: 10, strategy: "round_robin" },
          },
          {
            id: "c5-sc-gw2",
            kind: "app_server",
            label: "WS Gateway 2",
            position: { x: 42, y: 68 },
            config: { maxConcurrency: 24, maxQueueDepth: 150, processingLatencyMs: 10, strategy: "round_robin" },
          },
          {
            id: "c5-sc-cache",
            kind: "cache",
            label: "Redis Presence Cache",
            position: { x: 62, y: 26 },
            config: { hitRate: 0.9, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 10000, evictionPolicy: "lru", writePolicy: "cache_aside", singleflightEnabled: true, missTargetNodeId: "c5-sc-nosql" },
          },
          {
            id: "c5-sc-mq",
            kind: "message_broker",
            label: "Pub/Sub Fan-out Broker",
            position: { x: 62, y: 66 },
            config: { maxConcurrency: 40, maxQueueDepth: 500, processingLatencyMs: 4, partitionCount: 8, consumerCount: 6, dlqEnabled: true },
          },
          {
            id: "c5-sc-wrk",
            kind: "worker",
            label: "Fan-out Delivery Workers",
            position: { x: 78, y: 66 },
            config: { maxConcurrency: 24, maxQueueDepth: 200, processingLatencyMs: 10 },
          },
          {
            id: "c5-sc-nosql",
            kind: "nosql_database",
            label: "Cassandra Message Store",
            position: { x: 91, y: 46 },
            config: { maxConcurrency: 36, connectionPoolSize: 36, maxQueueDepth: 250, processingLatencyMs: 7, writeRatio: 0.7, writeLatencyMs: 10 },
          },
        ],
        connections: [
          { id: "c5-s-e1", sourceId: "c5-sc-client", targetId: "c5-sc-lb", baseLatencyMs: 4, protocol: "http" },
          { id: "c5-s-e2", sourceId: "c5-sc-lb", targetId: "c5-sc-gw1", baseLatencyMs: 2, protocol: "tcp" },
          { id: "c5-s-e3", sourceId: "c5-sc-lb", targetId: "c5-sc-gw2", baseLatencyMs: 2, protocol: "tcp" },
          { id: "c5-s-e4", sourceId: "c5-sc-gw1", targetId: "c5-sc-cache", baseLatencyMs: 2, protocol: "cache" },
          { id: "c5-s-e5", sourceId: "c5-sc-gw1", targetId: "c5-sc-mq", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c5-s-e6", sourceId: "c5-sc-gw2", targetId: "c5-sc-cache", baseLatencyMs: 2, protocol: "cache" },
          { id: "c5-s-e7", sourceId: "c5-sc-gw2", targetId: "c5-sc-mq", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c5-s-e8", sourceId: "c5-sc-cache", targetId: "c5-sc-nosql", baseLatencyMs: 3, protocol: "sql" },
          { id: "c5-s-e9", sourceId: "c5-sc-mq", targetId: "c5-sc-wrk", baseLatencyMs: 2, protocol: "amqp" },
          { id: "c5-s-e10", sourceId: "c5-sc-wrk", targetId: "c5-sc-nosql", baseLatencyMs: 3, protocol: "sql" },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "cs05-alt-consistent-hash",
        kind: "alternative",
        name: {
          vi: "Consistent Hashing Định tuyến Theo Phòng Chat + Bộ đệm Gần",
          en: "Consistent-Hash Room Affinity + Local Session Cache",
        },
        summary: {
          vi: "Load Balancer dùng Consistent Hashing giữ người dùng cùng phòng chat trên cùng một nhóm Gateway nhằm giảm số lần nhảy qua Pub/Sub trung tâm.",
          en: "Load Balancer applies Consistent Hashing to co-locate chat rooms onto affinity gateways, reducing cross-node Pub/Sub traffic.",
        },
        architecturalHighlights: [
          {
            vi: "Tối ưu locality: phần lớn tin nhắn trong phòng cùng node được phát trực tiếp trong RAM mà không cần vòng qua broker.",
            en: "High room locality allows intra-node fan-out in memory without extra broker hops.",
          },
          {
            vi: "Kết hợp 3 gateway giúp vòng băm phân bổ đều lại khi một node rớt mạng.",
            en: "Three-gateway ring limits key remapping to ~1/3 of rooms during a single gateway failure.",
          },
        ],
        tradeOffSummary: {
          vi: "Giảm tải Pub/Sub chéo node, nhưng phòng chat siêu lớn có thể gây lệch tải (hot-shard) lên một gateway trên vòng băm.",
          en: "Cuts cross-node Pub/Sub bandwidth, though mega-rooms can create hot-shard imbalance on a single ring node.",
        },
        document: {
          schemaVersion: 2,
          nodes: [
            {
              id: "c5-alt-client",
              kind: "client",
              label: "Chat Room Clients",
              position: { x: 10, y: 50 },
              config: { arrivalKind: "burst", rps: 90, burstRps: 200, burstEveryMs: 1600, burstDurationMs: 600, requestTimeoutMs: 4000 },
            },
            {
              id: "c5-alt-lb",
              kind: "load_balancer",
              label: "Consistent Hash LB",
              position: { x: 28, y: 50 },
              config: { strategy: "consistent_hash", healthCheckEnabled: true, healthCheckIntervalMs: 250, unhealthyThreshold: 1, healthyThreshold: 1 },
            },
            {
              id: "c5-alt-gw1",
              kind: "app_server",
              label: "Affinity GW A",
              position: { x: 50, y: 24 },
              config: { maxConcurrency: 20, maxQueueDepth: 140, processingLatencyMs: 9, strategy: "round_robin" },
            },
            {
              id: "c5-alt-gw2",
              kind: "app_server",
              label: "Affinity GW B",
              position: { x: 50, y: 50 },
              config: { maxConcurrency: 20, maxQueueDepth: 140, processingLatencyMs: 9, strategy: "round_robin" },
            },
            {
              id: "c5-alt-gw3",
              kind: "app_server",
              label: "Affinity GW C",
              position: { x: 50, y: 76 },
              config: { maxConcurrency: 20, maxQueueDepth: 140, processingLatencyMs: 9, strategy: "round_robin" },
            },
            {
              id: "c5-alt-cache",
              kind: "cache",
              label: "Session & Presence Cache",
              position: { x: 70, y: 36 },
              config: { hitRate: 0.92, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 8000, missTargetNodeId: "c5-alt-db" },
            },
            {
              id: "c5-alt-db",
              kind: "nosql_database",
              label: "NoSQL Message Store",
              position: { x: 88, y: 50 },
              config: { maxConcurrency: 36, connectionPoolSize: 36, maxQueueDepth: 220, processingLatencyMs: 7, writeRatio: 0.7, writeLatencyMs: 10 },
            },
          ],
          connections: [
            { id: "c5-a-e1", sourceId: "c5-alt-client", targetId: "c5-alt-lb", baseLatencyMs: 4, protocol: "http" },
            { id: "c5-a-e2", sourceId: "c5-alt-lb", targetId: "c5-alt-gw1", baseLatencyMs: 2, protocol: "tcp" },
            { id: "c5-a-e3", sourceId: "c5-alt-lb", targetId: "c5-alt-gw2", baseLatencyMs: 2, protocol: "tcp" },
            { id: "c5-a-e4", sourceId: "c5-alt-lb", targetId: "c5-alt-gw3", baseLatencyMs: 2, protocol: "tcp" },
            { id: "c5-a-e5", sourceId: "c5-alt-gw1", targetId: "c5-alt-cache", baseLatencyMs: 2, protocol: "cache" },
            { id: "c5-a-e6", sourceId: "c5-alt-gw2", targetId: "c5-alt-cache", baseLatencyMs: 2, protocol: "cache" },
            { id: "c5-a-e7", sourceId: "c5-alt-gw3", targetId: "c5-alt-cache", baseLatencyMs: 2, protocol: "cache" },
            { id: "c5-a-e8", sourceId: "c5-alt-gw1", targetId: "c5-alt-db", baseLatencyMs: 3, protocol: "sql" },
            { id: "c5-a-e9", sourceId: "c5-alt-gw2", targetId: "c5-alt-db", baseLatencyMs: 3, protocol: "sql" },
            { id: "c5-a-e10", sourceId: "c5-alt-gw3", targetId: "c5-alt-db", baseLatencyMs: 3, protocol: "sql" },
            { id: "c5-a-e11", sourceId: "c5-alt-cache", targetId: "c5-alt-db", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-chat-spof",
        component: { vi: "WebSocket Gateway Đơn lẻ & Chu kỳ Health Check chậm", en: "Single WS Gateway & Slow Health Check" },
        symptom: {
          vi: "Khi một node gateway sập, lưu lượng vẫn bị gửi vào node chết hàng giây trước khi Load Balancer nhận ra.",
          en: "After a gateway crash, the Load Balancer keeps routing traffic to the dead node for seconds until probes fail.",
        },
        rootCause: {
          vi: "Thiếu gateway dự phòng (SPOF) hoặc chu kỳ healthCheckIntervalMs quá dài.",
          en: "Lack of redundant gateway instances or overly conservative healthCheckIntervalMs.",
        },
        mitigation: {
          vi: "Chạy ít nhất 2–3 WS Gateway sau LB hỗ trợ Least Connections/Consistent Hash và rút ngắn healthCheckIntervalMs xuống ~150–250ms.",
          en: "Deploy redundant WS Gateways behind Least-Connections/Consistent-Hash LB with fast ~150–250ms health probes.",
        },
      },
      {
        id: "bn-chat-thundering-reconnect",
        component: { vi: "Bão kết nối lại (Reconnect Storm)", en: "Client Reconnect Storm" },
        symptom: {
          vi: "Sau khi 1 gateway sập, hàng chục nghìn client đồng loạt gửi handshake kết nối lại trong 1 giây làm quá tải các gateway còn sống.",
          en: "Tens of thousands of disconnected clients reconnect simultaneously, saturating surviving gateways.",
        },
        rootCause: {
          vi: "Client kết nối lại ngay lập tức không có Exponential Backoff + Jitter.",
          en: "Immediate unjittered client reconnect loops.",
        },
        mitigation: {
          vi: "Áp dụng client-side reconnect jitter, tăng concurrency gateway còn lại và đệm fan-out qua Pub/Sub Broker.",
          en: "Apply client-side reconnect jitter, keep spare gateway capacity, and absorb fan-out via Pub/Sub Broker.",
        },
      },
      {
        id: "bn-chat-presence-db",
        component: { vi: "Truy vấn Presence & Lịch sử đánh thẳng xuống DB", en: "Uncached Presence Lookups Hitting Primary DB" },
        symptom: {
          vi: "DB bị bão hòa kết nối khi người dùng liên tục hỏi trạng thái online của bạn bè mỗi lần mở app.",
          en: "Database connection pools saturate from constant contact-list online status reads.",
        },
        rootCause: {
          vi: "Đọc/ghi trạng thái heartbeat trực tiếp trên đĩa thay vì In-Memory Cache.",
          en: "Serving ephemeral heartbeat presence lookups from disk-backed storage instead of Redis.",
        },
        mitigation: {
          vi: "Đặt Redis Presence Cache với TTL ngắn phía trước kho lưu trữ để gánh >= 85% lượt đọc.",
          en: "Place a short-TTL Redis Presence Cache in front of persistent storage to absorb >= 85% of presence reads.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-chat-gw-crash",
        title: {
          vi: "Sập Node WebSocket Gateway Chính Giữa Đợt Burst",
          en: "Primary WebSocket Gateway Crash During Fan-Out Burst",
        },
        description: {
          vi: "Node ws-gw-1 sập đột ngột tại t = 1500ms ngay sát đợt bùng nổ tin nhắn 200 RPS.",
          en: "Primary gateway ws-gw-1 crashes at t = 1500ms right as a 200 RPS fan-out burst begins.",
        },
        expectedImpact: {
          vi: "Nếu chỉ có 1 gateway, tính khả dụng sau lỗi rớt về gần 0%. Nếu có gateway dự phòng và health check nhanh, lưu lượng nhanh chóng chuyển sang node khỏe.",
          en: "A single-gateway topology drops near 0% post-failure availability, whereas redundant gateways with fast health checks fail over smoothly.",
        },
        mitigationStrategy: {
          vi: "Bổ sung gateway dự phòng, tinh chỉnh healthCheckIntervalMs và dùng Least Connections hoặc Consistent Hashing.",
          en: "Add redundant gateways, tune health check intervals, and balance connections with Least Connections or Consistent Hashing.",
        },
        faults: [
          {
            id: "f5-gw-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "app_server", index: 0 },
            startAtMs: 1500,
          },
        ],
      },
      {
        id: "fs-chat-db-spike",
        title: {
          vi: "Nghẽn Lưu trữ NoSQL trong Giờ Cao điểm",
          en: "Message Persistence Latency Spike",
        },
        description: {
          vi: "Cụm lưu trữ tin nhắn gặp chậm compaction/GC gấp 3 lần tại t = 1800ms.",
          en: "Message database experiences a 3x compaction latency spike at t = 1800ms.",
        },
        expectedImpact: {
          vi: "Connection pool cạn kiệt nếu không có Presence Cache giảm tải đọc và Pub/Sub Broker đệm ghi bất đồng bộ.",
          en: "Connection pools exhaust unless Presence Cache offloads reads and Pub/Sub buffering absorbs write bursts.",
        },
        mitigationStrategy: {
          vi: "Mở rộng connection pool NoSQL, thêm Presence Cache và tách ghi bất đồng bộ qua Pub/Sub Worker.",
          en: "Expand NoSQL connection pools, cache presence reads, and buffer persistence through Pub/Sub workers.",
        },
        faults: [
          {
            id: "f5-db-spike",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "nosql_database", index: 0 },
            startAtMs: 1800,
            magnitude: 3,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-chat-e2ee",
        threat: {
          vi: "Nghe lén tin nhắn trên đường truyền hoặc tại máy chủ trung gian",
          en: "Message eavesdropping in transit or at intermediary brokers",
        },
        impact: {
          vi: "Lộ nội dung hội thoại riêng tư nếu hạ tầng bị xâm nhập.",
          en: "Exposure of private conversation contents if transport or broker storage is compromised.",
        },
        defense: {
          vi: "Bắt buộc WSS (TLS 1.3) cho toàn bộ socket và hỗ trợ mã hóa đầu cuối (E2EE) với khóa lưu tại thiết bị.",
          en: "Mandate WSS (TLS 1.3) on all sockets and support client-side End-to-End Encryption (E2EE).",
        },
      },
      {
        id: "sec-chat-authz",
        threat: {
          vi: "Gửi tin hoặc đọc lịch sử trái phép vào conversation_id không phải thành viên (IDOR)",
          en: "Unauthorized message injection or history reads on arbitrary conversation_id (IDOR)",
        },
        impact: {
          vi: "Người dùng lạ có thể đọc trộm hoặc spam vào nhóm chat riêng tư.",
          en: "Attackers can read or spam private group conversations.",
        },
        defense: {
          vi: "Kiểm tra danh sách thành viên (membership ACL) ở Gateway trước khi publish vào topic Pub/Sub hoặc truy vấn NoSQL.",
          en: "Verify conversation membership ACLs at the Gateway before publishing to Pub/Sub or querying NoSQL.",
        },
      },
      {
        id: "sec-chat-dos",
        threat: {
          vi: "Tấn công làm cạn kiệt socket (Slowloris / Flood kết nối WebSocket)",
          en: "WebSocket connection exhaustion and frame flooding DoS",
        },
        impact: {
          vi: "Hết file descriptor trên Gateway khiến người dùng hợp lệ không thể kết nối.",
          en: "Exhausts Gateway file descriptors, locking out legitimate users.",
        },
        defense: {
          vi: "Giới hạn số kết nối tối đa theo IP/User, ngắt kết nối không gửi JWT hợp lệ sau handshake và áp dụng per-socket message rate limit.",
          en: "Enforce per-IP/user connection caps, short auth timeouts post-handshake, and per-socket frame rate limits.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "RAM trên cụm WebSocket Gateway để duy trì hàng triệu kết nối TCP mở liên tục.",
          en: "Memory footprint across stateful WebSocket Gateways holding millions of open TCP descriptors.",
        },
        {
          vi: "Dung lượng lưu trữ NoSQL tăng liên tục theo thời gian cho lịch sử tin nhắn và chỉ mục hộp thư.",
          en: "Continuously growing NoSQL disk storage for immutable message history and inbox indexes.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Triển khai nâng cấp không gián đoạn (zero-downtime deploy) cho gateway có trạng thái đòi hỏi rút kết nối từng phần (connection draining) có kiểm soát.",
          en: "Zero-downtime deployments on stateful gateways require phased connection draining to avoid reconnect storms.",
        },
        {
          vi: "Gỡ lỗi thứ tự tin nhắn hoặc mất tin nhắn chéo giữa Gateway, Pub/Sub và NoSQL yêu cầu tracing phân tán theo message_id.",
          en: "Tracing lost or out-of-order messages across gateways, Pub/Sub, and NoSQL requires end-to-end correlation IDs.",
        },
      ],
      sizingGuidance: {
        vi: "Dùng Least Connections cho cụm gateway đa mục đích và rút ngắn health check để thu hẹp thời gian rớt kết nối; tách tin nhắn media sang Object Storage để giữ bản ghi NoSQL nhỏ gọn.",
        en: "Use Least Connections with fast health checks on general gateway fleets, and offload media blobs to Object Storage to keep NoSQL rows compact.",
      },
      pricingAssumptionNote: {
        vi: "Chi phí mô hình hóa tính theo số node gateway, cache, broker và NoSQL pool trong sandbox; chưa gồm chi phí truyền tải dữ liệu liên vùng (egress bandwidth).",
        en: "Modeled costs cover sandbox gateway nodes, cache, broker, and NoSQL pool capacity; cross-region egress bandwidth charges are excluded.",
      },
    },
    practiceChallenge: {
      id: "ch-05-realtime-chat-resilience",
      title: {
        vi: "Duy trì Độ trễ Thấp khi Bùng nổ Fan-Out & Sập Node Gateway",
        en: "Maintain Low Delivery Latency During Fan-Out Burst & Gateway Node Crash",
      },
      prompt: {
        vi: "Hệ thống chat đang chịu tải nền 90 RPS xen kẽ các đợt bùng nổ fan-out 200 RPS, và tại t = 1500ms node WebSocket Gateway chính (ws-gw-1) bị sập. Hãy bổ sung dự phòng Gateway, chọn chiến lược định tuyến & health check phù hợp, cùng với Pub/Sub Fan-out hoặc Presence Cache để đạt độ khả dụng trong cửa sổ lỗi >= 82%, p95 <= 130 ms và tải DB <= 60%.",
        en: "The chat backend handles 90 RPS baseline traffic with 200 RPS fan-out bursts when primary gateway ws-gw-1 crashes at t = 1500ms. Add gateway redundancy, tune LB routing & health checks, and add Pub/Sub Fan-out or Presence Caching to achieve >= 82% failure-window availability, <= 130 ms p95 latency, and <= 60% primary DB load ratio.",
      },
      scenarioDescription: {
        vi: "Kiến trúc khởi đầu chỉ có duy nhất một node ws-gw-1 sau Load Balancer (SPOF), chu kỳ health check chậm (500ms) và mọi truy vấn đều đánh thẳng vào NoSQL DB có pool nhỏ (12 kết nối).",
        en: "The starter topology places a single ws-gw-1 behind the Load Balancer (SPOF) with slow 500ms health probes and routes all reads/writes straight into a small 12-connection NoSQL pool.",
      },
      seed: 5059,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 90,
        burstRps: 200,
        burstEveryMs: 1600,
        burstDurationMs: 600,
        requestTimeoutMs: 3500,
      },
      faultRules: [
        {
          id: "ch5-gw1-crash",
          kind: "node_crash",
          targetSelector: { by: "node_id", id: "ws-gw-1" },
          startAtMs: 1500,
        },
      ],
      starterDocument: {
        schemaVersion: 2,
        nodes: [
          {
            id: "ch5-client",
            kind: "client",
            label: "Chat App Clients",
            position: { x: 8, y: 50 },
            config: { arrivalKind: "burst", rps: 90, burstRps: 200, burstEveryMs: 1600, burstDurationMs: 600, requestTimeoutMs: 3500 },
          },
          {
            id: "lb-chat",
            kind: "load_balancer",
            label: "Edge Chat LB",
            position: { x: 24, y: 50 },
            config: { strategy: "round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 500, unhealthyThreshold: 2, healthyThreshold: 2 },
          },
          {
            id: "ws-gw-1",
            kind: "app_server",
            label: "WS Gateway 1",
            position: { x: 42, y: 34 },
            config: { maxConcurrency: 16, maxQueueDepth: 120, processingLatencyMs: 14, latencyDistribution: "normal", latencyJitterMs: 3 },
          },
          {
            id: "msg-router",
            kind: "reverse_proxy",
            label: "Message Routing Bus",
            position: { x: 60, y: 50 },
            config: { maxConcurrency: 64, maxQueueDepth: 256, processingLatencyMs: 2, strategy: "weighted_round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 250, unhealthyThreshold: 1, healthyThreshold: 1 },
          },
          {
            id: "msg-db",
            kind: "nosql_database",
            label: "Message NoSQL DB",
            position: { x: 88, y: 50 },
            config: { maxConcurrency: 12, connectionPoolSize: 12, maxQueueDepth: 140, processingLatencyMs: 14, latencyDistribution: "normal", latencyJitterMs: 3, writeRatio: 0.65, writeLatencyMs: 20 },
          },
        ],
        connections: [
          { id: "ch5-c1", sourceId: "ch5-client", targetId: "lb-chat", baseLatencyMs: 3, protocol: "http" },
          { id: "ch5-c2", sourceId: "lb-chat", targetId: "ws-gw-1", baseLatencyMs: 2, protocol: "tcp" },
          { id: "ch5-c3", sourceId: "ws-gw-1", targetId: "msg-router", baseLatencyMs: 2, protocol: "grpc" },
          { id: "ch5-c4", sourceId: "msg-router", targetId: "msg-db", baseLatencyMs: 3, protocol: "sql" },
        ],
      },
      optionalModules: [
        {
          id: "mod-redundant-gateway",
          label: {
            vi: "Bổ sung WebSocket Gateway Dự phòng (ws-gw-2)",
            en: "Add Redundant WebSocket Gateway (ws-gw-2)",
          },
          description: {
            vi: "Thêm node WS Gateway 2 song song sau Edge Chat LB để tiếp nhận toàn bộ lưu lượng khi ws-gw-1 gặp sự cố.",
            en: "Adds a second WS Gateway instance behind the Edge Chat LB so healthy capacity takes over when ws-gw-1 crashes.",
          },
          tradeOffNote: {
            vi: "Tăng chi phí thêm một node compute gateway nhưng loại bỏ điểm lỗi đơn (SPOF) ở tầng kết nối.",
            en: "Adds compute cost for a second gateway instance while eliminating the ingress SPOF.",
          },
          addNodes: [
            {
              id: "ws-gw-2",
              kind: "app_server",
              label: "WS Gateway 2",
              position: { x: 42, y: 68 },
              config: { maxConcurrency: 16, maxQueueDepth: 160, processingLatencyMs: 11, latencyDistribution: "normal", latencyJitterMs: 3 },
            },
          ],
          addConnections: [
            { id: "ch5-c5", sourceId: "lb-chat", targetId: "ws-gw-2", baseLatencyMs: 2, protocol: "tcp" },
            { id: "ch5-c6", sourceId: "ws-gw-2", targetId: "msg-router", baseLatencyMs: 2, protocol: "grpc" },
          ],
        },
        {
          id: "mod-presence-cache",
          label: {
            vi: "Thêm Redis Presence & Hot-History Cache",
            en: "Add Redis Presence & Hot-History Cache",
          },
          description: {
            vi: "Đặt Redis Cache trước NoSQL DB để phục vụ ~90% truy vấn Presence và tin nhắn nóng mà không đánh xuống DB.",
            en: "Places a Redis Cache ahead of the NoSQL DB to absorb ~90% of presence and hot-history lookups before falling through on misses.",
          },
          tradeOffNote: {
            vi: "Giảm mạnh tỷ lệ đọc chạm vào DB và cải thiện p95, đổi lại cần duy trì cơ chế TTL/invalidation nhất quán.",
            en: "Sharply lowers DB load ratio and p95 latency while introducing cache TTL and invalidation overhead.",
          },
          removeConnectionIds: ["ch5-c4"],
          addNodes: [
            {
              id: "presence-cache",
              kind: "cache",
              label: "Presence & Hot Cache",
              position: { x: 74, y: 28 },
              config: { hitRate: 0.9, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 8000, evictionPolicy: "lru", writePolicy: "cache_aside", singleflightEnabled: true, keySpaceSize: 40, missTargetNodeId: "msg-db" },
            },
          ],
          addConnections: [
            { id: "ch5-c7", sourceId: "msg-router", targetId: "presence-cache", baseLatencyMs: 1, weight: 2, protocol: "cache" },
            { id: "ch5-c8", sourceId: "presence-cache", targetId: "msg-db", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
        {
          id: "mod-pubsub-broker",
          label: {
            vi: "Thêm Pub/Sub Broker & Fan-out Worker",
            en: "Add Pub/Sub Broker & Fan-out Worker",
          },
          description: {
            vi: "Bổ sung nhánh Pub/Sub Broker + Fan-out Worker đệm các đợt bùng nổ tin nhắn nhóm 200 RPS trước khi chạm tầng DB.",
            en: "Adds a Pub/Sub Broker + Fan-out Worker path to buffer 200 RPS group fan-out bursts ahead of persistence.",
          },
          tradeOffNote: {
            vi: "Hấp thụ burst rất tốt và tăng tính bền vững cho luồng ghi, đổi lại thêm chi phí broker + worker.",
            en: "Absorbs burst spikes cleanly at the cost of additional broker and worker infrastructure.",
          },
          addNodes: [
            {
              id: "pubsub-broker",
              kind: "message_broker",
              label: "Chat Pub/Sub Broker",
              position: { x: 68, y: 74 },
              config: { maxConcurrency: 36, maxQueueDepth: 500, processingLatencyMs: 4, partitionCount: 8, consumerCount: 6, dlqEnabled: true },
            },
            {
              id: "fanout-worker",
              kind: "worker",
              label: "Fan-out Delivery Worker",
              position: { x: 80, y: 74 },
              config: { maxConcurrency: 24, maxQueueDepth: 200, processingLatencyMs: 8, latencyDistribution: "normal", latencyJitterMs: 2 },
            },
          ],
          addConnections: [
            { id: "ch5-c9", sourceId: "msg-router", targetId: "pubsub-broker", baseLatencyMs: 2, protocol: "amqp" },
            { id: "ch5-c10", sourceId: "pubsub-broker", targetId: "fanout-worker", baseLatencyMs: 2, protocol: "amqp" },
            { id: "ch5-c11", sourceId: "fanout-worker", targetId: "msg-db", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-lb-strategy",
          label: { vi: "Thuật toán Edge Load Balancer", en: "Edge LB Routing Strategy" },
          description: {
            vi: "Chọn chiến lược phân phối kết nối giữa các WebSocket Gateway.",
            en: "Selects how connections are balanced across WebSocket Gateways.",
          },
          controlType: "select",
          targetNodeId: "lb-chat",
          configKey: "strategy",
          defaultValue: "round_robin",
          options: [
            { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
            { value: "least_connections", label: { vi: "Least Connections (Ít kết nối nhất)", en: "Least Connections" } },
            { value: "consistent_hash", label: { vi: "Consistent Hash (Băm nhất quán)", en: "Consistent Hash" } },
          ],
        },
        {
          id: "lever-hc-interval",
          label: { vi: "Chu kỳ Health Check trên LB", en: "LB Health Check Interval" },
          description: {
            vi: "Chu kỳ thăm dò sức khỏe gateway (càng ngắn càng phát hiện sập node nhanh hơn).",
            en: "Health probe frequency on Edge LB (shorter intervals detect gateway crashes faster).",
          },
          controlType: "range",
          targetNodeId: "lb-chat",
          configKey: "healthCheckIntervalMs",
          defaultValue: 500,
          min: 100,
          max: 1000,
          step: 50,
          unit: "ms",
        },
        {
          id: "lever-gw-concurrency",
          label: { vi: "Độ đồng thời mỗi WS Gateway", en: "Per-Gateway Concurrency" },
          description: {
            vi: "Số luồng xử lý khung tin nhắn đồng thời trên mỗi node WebSocket Gateway.",
            en: "Concurrent frame processing slots on each WebSocket Gateway instance.",
          },
          controlType: "range",
          targetNodeKind: "app_server",
          configKey: "maxConcurrency",
          defaultValue: 16,
          min: 8,
          max: 40,
          step: 4,
          unit: "slots",
        },
        {
          id: "lever-db-pool",
          label: { vi: "Connection Pool NoSQL DB", en: "NoSQL DB Connection Pool" },
          description: {
            vi: "Số kết nối tối đa mở tới kho lưu trữ tin nhắn NoSQL.",
            en: "Maximum concurrent connection slots on the NoSQL Message DB.",
          },
          controlType: "range",
          targetNodeId: "msg-db",
          configKey: "connectionPoolSize",
          defaultValue: 12,
          min: 8,
          max: 40,
          step: 4,
          unit: "conns",
        },
      ],
      criteria: {
        minSettledRequests: 380,
        minFailureWindowAvailabilityPct: 82,
        maxP95LatencyMs: 130,
        maxErrorRate: 0.14,
        maxPrimaryDbLoadRatio: 0.6,
      },
      verifiedSolutions: [
        {
          id: "sol-05-least-conn-cache",
          name: {
            vi: "Phương án A: Gateway Dự phòng + Least Connections + Presence Cache",
            en: "Solution A: Redundant Gateway + Least Connections + Presence Cache",
          },
          summary: {
            vi: "Bật WS Gateway 2, chuyển LB sang Least Connections với chu kỳ health check 150ms và gắn Presence Cache để giảm tải đọc DB xuống dưới 60%.",
            en: "Enables WS Gateway 2, switches Edge LB to Least Connections with 150ms health probes, and adds Presence Cache to keep DB load ratio below 60%.",
          },
          tradeOffAnalysis: {
            vi: "Đạt độ trễ p95 thấp nhất nhờ cache hit nhanh và chi phí gọn hơn so với việc thêm toàn bộ tầng Pub/Sub + Worker.",
            en: "Achieves lower p95 latency via fast cache hits and lower monthly cost than operating an extra Pub/Sub + worker tier.",
          },
          activeModuleIds: ["mod-redundant-gateway", "mod-presence-cache"],
          leverValues: {
            "lever-lb-strategy": "least_connections",
            "lever-hc-interval": 150,
            "lever-gw-concurrency": 28,
            "lever-db-pool": 28,
          },
        },
        {
          id: "sol-05-consistent-hash-pubsub",
          name: {
            vi: "Phương án B: Consistent Hash + Redundant Gateway + Presence Cache + Pub/Sub",
            en: "Solution B: Consistent Hash + Redundant Gateway + Presence Cache + Pub/Sub",
          },
          summary: {
            vi: "Kết hợp định tuyến Consistent Hash, Gateway dự phòng, Presence Cache và Pub/Sub Fan-out Broker để san phẳng các đợt bùng nổ 200 RPS.",
            en: "Combines Consistent Hashing, Gateway redundancy, Presence Cache, and the Pub/Sub Fan-out Broker to smooth 200 RPS bursts.",
          },
          tradeOffAnalysis: {
            vi: "Vận hành phức tạp hơn và chi phí cao hơn, nhưng sẵn sàng cho fan-out nhóm lớn và giữ tải DB cân bằng lâu dài.",
            en: "Higher infrastructure footprint and operational complexity, while supporting heavy group fan-out and durable async delivery.",
          },
          activeModuleIds: ["mod-redundant-gateway", "mod-presence-cache", "mod-pubsub-broker"],
          leverValues: {
            "lever-lb-strategy": "consistent_hash",
            "lever-hc-interval": 150,
            "lever-gw-concurrency": 24,
            "lever-db-pool": 24,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Khi một gateway có trạng thái sập, yếu tố quyết định độ khả dụng trong cửa sổ lỗi là có gateway dự phòng và tốc độ phát hiện lỗi (healthCheckIntervalMs). Trong khi đó, Presence Cache giúp cắt giảm tải đọc cho DB còn Pub/Sub giúp làm mượt các đợt fan-out nhóm.",
        en: "During a stateful gateway crash, failure-window availability depends directly on gateway redundancy and fast health-check detection. Presence Caching slashes read pressure on storage, while Pub/Sub brokers cushion group fan-out bursts.",
      },
    },
    quiz: [
      {
        id: "q5-1",
        question: {
          vi: "Vì sao giao thức WebSocket thường được ưu tiên hơn Short Polling cho ứng dụng chat thời gian thực?",
          en: "Why is WebSocket generally preferred over HTTP Short Polling for real-time chat?",
        },
        conceptTag: "websocket-vs-polling",
        options: [
          {
            id: "a",
            text: {
              vi: "Cho phép truyền tin nhắn hai chiều tức thì qua một kết nối TCP duy trì liên tục, loại bỏ header HTTP lặp và độ trễ chờ chu kỳ poll.",
              en: "Enables immediate bidirectional push over a persistent TCP connection, eliminating repeated HTTP headers and poll-interval lag.",
            },
          },
          {
            id: "b",
            text: {
              vi: "WebSocket hoàn toàn phi trạng thái (stateless) nên không tiêu tốn RAM trên Gateway.",
              en: "WebSockets are completely stateless and consume zero Gateway RAM.",
            },
            whyWrong: {
              vi: "Ngược lại, WebSocket là kết nối có trạng thái giữ descriptor và buffer trong bộ nhớ Gateway.",
              en: "WebSockets are stateful and consume socket memory on each Gateway node.",
            },
          },
          {
            id: "c",
            text: {
              vi: "WebSocket không cần dùng TLS khi chạy qua mạng công cộng.",
              en: "WebSockets do not require TLS over public networks.",
            },
            whyWrong: {
              vi: "Ứng dụng thực tế luôn bắt buộc WSS (WebSocket over TLS).",
              en: "Production chat always requires WSS (WebSocket over TLS).",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "WebSocket duy trì kênh song công (full-duplex) nhẹ nhàng sau bước bắt tay ban đầu, giúp server đẩy tin nhắn tới client ngay lập tức.",
          en: "WebSocket maintains a lightweight full-duplex channel after initial handshake so servers can push messages instantaneously.",
        },
      },
      {
        id: "q5-2",
        question: {
          vi: "Tại sao Load Balancer ở tầng WebSocket thường chọn Least Connections hoặc Consistent Hashing thay vì Round Robin thuần túy?",
          en: "Why do WebSocket Load Balancers prefer Least Connections or Consistent Hashing over naive Round Robin?",
        },
        conceptTag: "load-balancing-stateful",
        options: [
          {
            id: "a",
            text: {
              vi: "Vì thời lượng sống của mỗi socket rất khác nhau; Least Connections cân bằng đúng số kết nối đang mở, còn Consistent Hashing giúp giữ locality theo phòng/user.",
              en: "Socket lifetimes vary widely; Least Connections balances active open sockets, while Consistent Hashing preserves room/user locality.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì Round Robin không hỗ trợ giao thức TCP.",
              en: "Because Round Robin cannot forward TCP connections.",
            },
            whyWrong: {
              vi: "Round Robin vẫn chuyển tiếp TCP được, nhưng dễ gây lệch số kết nối sống sau khi khởi động lại từng node.",
              en: "Round Robin works over TCP, but causes uneven live-socket counts after rolling restarts.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì Least Connections tự động mã hóa nội dung tin nhắn.",
              en: "Because Least Connections automatically encrypts chat payloads.",
            },
            whyWrong: {
              vi: "Thuật toán định tuyến chỉ quyết định chọn backend node, không thực hiện mã hóa E2EE.",
              en: "Routing strategies select backend nodes and do not perform message encryption.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Sau khi một gateway mới khởi động lại, Round Robin chia đều lượt kết nối mới nhưng bỏ qua hàng chục nghìn socket cũ đang nằm ở node khác; Least Connections khắc phục sự lệch tải này.",
          en: "When a gateway restarts with 0 sockets, Round Robin still sends equal new connections to older loaded nodes, whereas Least Connections rebalances active sockets naturally.",
        },
      },
      {
        id: "q5-3",
        question: {
          vi: "Khi người dùng A trên Gateway 1 nhắn cho người dùng B trên Gateway 2, thành phần nào giúp chuyển tiếp thông điệp chính xác tới Gateway 2?",
          en: "When User A on Gateway 1 messages User B on Gateway 2, what enables routing the frame to Gateway 2?",
        },
        conceptTag: "pubsub-fanout",
        options: [
          {
            id: "a",
            text: {
              vi: "Tầng Pub/Sub Broker kết hợp bảng ánh xạ user_id -> gateway_id trong Presence/Session Cache.",
              en: "A Pub/Sub Broker paired with user_id -> gateway_id session lookups in Presence Cache.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Client A tự dò địa chỉ IP riêng của điện thoại B để kết nối P2P qua SQL DB.",
              en: "Client A probes Client B's private IP via the SQL database.",
            },
            whyWrong: {
              vi: "Thiết bị di động nằm sau NAT/firewall và không lộ socket trực tiếp cho client khác.",
              en: "Mobile clients sit behind carrier NATs and firewalls and rely on gateway relay.",
            },
          },
          {
            id: "c",
            text: {
              vi: "DNS Resolver lưu vị trí socket của từng user.",
              en: "The public DNS Resolver stores every user's socket mapping.",
            },
            whyWrong: {
              vi: "DNS phân giải tên miền sang IP máy chủ, không quản lý trạng thái phiên chat.",
              en: "DNS resolves domain names, not ephemeral user socket sessions.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Pub/Sub phân phối sự kiện giữa các gateway theo channel user/room hoặc định tuyến trực tiếp qua gateway_id lấy từ Presence Cache.",
          en: "Gateways subscribe to user/room Pub/Sub channels or look up target gateway_id from the Presence Cache to relay frames.",
        },
      },
      {
        id: "q5-4",
        question: {
          vi: "Vì sao Wide-Column NoSQL (như Cassandra/ScyllaDB) thường phù hợp để lưu lịch sử tin nhắn chat hơn một SQL node đơn lẻ?",
          en: "Why are Wide-Column NoSQL stores (e.g., Cassandra/ScyllaDB) commonly chosen over a single SQL node for chat message history?",
        },
        conceptTag: "nosql-write-heavy",
        options: [
          {
            id: "a",
            text: {
              vi: "Tối ưu ghi append-only thông lượng cực cao (nhờ LSM-Tree) và phân mảnh ngang tự nhiên theo conversation_id.",
              en: "Optimized for high-throughput append-only writes (via LSM-Trees) and horizontal partitioning by conversation_id.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì NoSQL không cần đánh chỉ mục hay thiết kế partition key.",
              en: "Because NoSQL eliminates the need to design partition keys.",
            },
            whyWrong: {
              vi: "Thiết kế partition key (như conversation_id + bucket_month) là yếu tố sống còn trong NoSQL.",
              en: "Careful partition key design (e.g., conversation_id + bucket_month) is critical in Wide-Column NoSQL.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì NoSQL lưu toàn bộ lịch sử tin nhắn vĩnh viễn trong RAM.",
              en: "Because NoSQL keeps all multi-year chat history strictly in RAM.",
            },
            whyWrong: {
              vi: "NoSQL lưu bền vững trên đĩa SSD/NVMe thông qua WAL và SSTables.",
              en: "Wide-Column NoSQL persists data durably to disk via WAL and SSTables.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Chat có tỷ lệ ghi tin nhắn mới liên tục rất lớn và truy vấn đọc theo lát cắt thời gian của từng hội thoại, khớp hoàn hảo với mô hình phân mảnh Wide-Column.",
          en: "Chat workloads are heavily write-oriented with sequential per-conversation range reads, matching Wide-Column LSM partitioning.",
        },
      },
      {
        id: "q5-5",
        question: {
          vi: "Giảm chu kỳ healthCheckIntervalMs trên Edge Load Balancer từ 500 ms xuống 150 ms giúp ích gì khi một WebSocket Gateway sập?",
          en: "How does lowering the Edge Load Balancer's healthCheckIntervalMs from 500 ms to 150 ms help when a WebSocket Gateway crashes?",
        },
        conceptTag: "health-check-failover",
        options: [
          {
            id: "a",
            text: {
              vi: "Rút ngắn thời gian phát hiện node chết và loại bỏ khỏi danh sách định tuyến, giảm số request/kết nối bị lỗi trong cửa sổ sự cố.",
              en: "Shortens dead-node detection and removal time, reducing failed requests during the crash window.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Ngăn không cho node gateway bị sập phần cứng.",
              en: "Prevents the gateway hardware from crashing.",
            },
            whyWrong: {
              vi: "Health check chỉ phát hiện và định tuyến vòng qua lỗi, không ngăn sự cố xảy ra.",
              en: "Health checks detect failures faster; they do not prevent hardware or OOM crashes.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tăng dung lượng ổ cứng của NoSQL Database.",
              en: "Increases disk capacity on the NoSQL Database.",
            },
            whyWrong: {
              vi: "Chu kỳ thăm dò LB không liên quan tới dung lượng lưu trữ cơ sở dữ liệu.",
              en: "LB health check intervals have no effect on database disk storage.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Rút ngắn health check giảm cửa sổ mù (blackhole window) mà LB vẫn gửi nhầm traffic tới node đã chết.",
          en: "Faster health probes shrink the blackhole window during which the LB continues forwarding requests to a crashed gateway.",
        },
      },
    ],
    references: [
      {
        id: "ref-05-sdi",
        title: "System Design Interview Vol. 1 — Design a Chat System",
        source: "ByteByteGo (Alex Xu)",
        kind: "book",
        note: {
          vi: "Tổng quan kiến trúc Stateful WebSocket Gateways, Presence servers và Key-Value message store.",
          en: "Covers Stateful WebSocket Gateways, Presence services, and partitioned key-value message storage.",
        },
      },
      {
        id: "ref-05-rfc6455",
        title: "RFC 6455: The WebSocket Protocol",
        source: "IETF",
        url: "https://datatracker.ietf.org/doc/html/rfc6455",
        kind: "rfc",
        note: {
          vi: "Đặc tả chuẩn giao thức WebSocket song công, framing và ping/pong heartbeat.",
          en: "Protocol specification for full-duplex WebSocket framing, masking, and ping/pong heartbeats.",
        },
      },
      {
        id: "ref-05-discord-msg",
        title: "How Discord Stores Trillions of Messages",
        source: "Discord Engineering Blog",
        url: "https://discord.com/blog/how-discord-stores-trillions-of-messages",
        kind: "documentation",
        note: {
          vi: "Bài học thực tế về hot-partition trong Cassandra/ScyllaDB và kỹ thuật gộp bucket thời gian.",
          en: "Engineering lessons on hot partitions, bucketed storage keys, and ScyllaDB migration.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Trong mô hình DES rời rạc, mỗi luồng gửi/nhận tin nhắn và tín hiệu presence được đại diện bằng request đi qua WebSocket Gateway.",
          en: "Inside the discrete-event simulator, message frames and presence checks are modeled as discrete requests traversing WebSocket Gateways.",
        },
        {
          vi: "Sự cố sập node ws-gw-1 đánh dấu node ở trạng thái failed và kiểm tra khả năng phát hiện chuyển hướng của Load Balancer.",
          en: "The ws-gw-1 crash fault transitions the gateway to failed status so Load Balancer health probes and failover timing can be measured.",
        },
        {
          vi: "Các thông số RPS (90–200 RPS) được thu nhỏ tỷ lệ để giữ độ chính xác của hàng đợi và thời gian chạy mô phỏng 4.5 giây.",
          en: "Arrival rates (90–200 RPS) are scaled proportionally for deterministic 4.5s simulation runs.",
        },
      ],
      limitations: [
        {
          vi: "Không mô phỏng bắt tay TLS, giữ kết nối TCP idle kéo dài nhiều phút hay cơ chế backpressure từng khung WebSocket.",
          en: "Long-lived idle TCP socket memory pressure and per-frame TCP window backpressure are abstracted away.",
        },
        {
          vi: "Chưa mô phỏng đồng bộ trạng thái giữa nhiều phòng chat siêu lớn (>10,000 thành viên) với phân cấp fan-out riêng.",
          en: "Mega-channel fan-out hierarchies (>10,000 members) are abstracted as broker worker throughput.",
        },
        {
          vi: "Không mô hình hóa thuật toán mật mã E2EE (Signal Protocol Double Ratchet).",
          en: "Cryptographic E2EE key exchange protocols (e.g., Double Ratchet) are out of scope.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ mục đích giáo dục trên SystemVerse, KHÔNG phải tuyên bố hay mô tả triển khai nội bộ của bất kỳ công ty cụ thể nào.",
        en: "This is an educational reference architecture created for SystemVerse learning simulations and is NOT a claim about the internal implementation of any named company.",
      },
    },
  },

  // =========================================================================
  // Case Study #6: E-commerce Flash Sale
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-06-ecommerce-flash-sale",
    number: 6,
    slug: "ecommerce-flash-sale",
    category: "commerce-fintech",
    difficulty: "advanced",
    estimatedMinutes: 45,
    title: {
      vi: "Hệ thống Flash Sale Thương mại Điện tử",
      en: "E-commerce Flash Sale",
    },
    subtitle: {
      vi: "San phẳng tải qua hàng đợi, chống bán quá tồn kho và bảo vệ idempotency.",
      en: "Queue-based load leveling, overselling prevention, and idempotent checkout.",
    },
    summary: {
      vi: "Thiết kế hệ thống Flash Sale chịu được đột biến lưu lượng gấp 5–10 lần trong vài giây đầu mở bán: sử dụng Rate Limiting ở biên, bộ đếm tồn kho nguyên tử trên Redis, san phẳng tải qua hàng đợi (Queue-Based Load Leveling), khóa phân tán và Idempotency Key để không bán quá tồn kho hay trừ tiền kép.",
      en: "Design a Flash Sale checkout architecture resilient to 5–10x traffic spikes at launch: combining edge Rate Limiting, atomic Redis inventory counters, Queue-Based Load Leveling, distributed locking, and Idempotency Keys to prevent overselling and duplicate charges.",
    },
    tags: ["flash-sale", "inventory", "idempotency", "load-leveling"],
    relatedLessonSlugs: [
      "optimistic-vs-pessimistic-locking",
      "distributed-locks-and-fencing-tokens",
      "idempotency",
      "backpressure-and-load-shedding",
      "rate-limiting",
    ],
    defaultSeed: 6061,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 85,
      burstRps: 220,
      burstEveryMs: 1400,
      burstDurationMs: 600,
      requestTimeoutMs: 4000,
    },
    problemStatement: {
      vi: "Trong một chiến dịch Flash Sale (ví dụ bán 10.000 sản phẩm giá sốc đúng 12:00 trưa), lưu lượng truy cập có thể vọt lên gấp 5–10 lần bình thường chỉ trong 3 giây đầu tiên. Nếu mọi yêu cầu đặt mua chọc thẳng vào bảng tồn kho trên SQL Database bằng khóa bi quan (SELECT FOR UPDATE), tranh chấp khóa trên cùng một dòng dữ liệu (hot row contention) sẽ làm nghẽn toàn bộ connection pool và kéo sập cả trang chủ. Nghiêm trọng hơn, khi người dùng bấm thanh toán lại hoặc app tự retry lúc cổng thanh toán lỗi tạm thời, thiếu khóa lũy đẳng (Idempotency Key) sẽ gây trừ tiền hoặc trừ kho hai lần.",
      en: "During a Flash Sale (e.g., 10,000 discounted units dropping at 12:00 sharp), request volume spikes 5–10x within seconds. Routing every checkout directly to a relational database row lock (SELECT FOR UPDATE) creates severe hot-row lock contention that exhausts connection pools and collapses unrelated storefront traffic. Worse, when clients double-click or services retry transient payment gateway timeouts without an Idempotency Key, the platform suffers duplicate charges and inventory overselling.",
    },
    functionalRequirements: [
      {
        vi: "Hiển thị trang sản phẩm Flash Sale và số lượng tồn kho còn lại gần thời gian thực với độ trễ cực thấp.",
        en: "Serve Flash Sale product pages and near-real-time remaining stock badges at very low latency.",
      },
      {
        vi: "Giữ chỗ tồn kho nguyên tử (atomic inventory reservation) đảm bảo tuyệt đối không bán quá số lượng thực có (zero overselling).",
        en: "Perform atomic inventory reservation guaranteeing strictly zero overselling beyond available stock.",
      },
      {
        vi: "Thanh toán và xác nhận đơn hàng lũy đẳng (idempotent checkout): mọi lần retry với cùng khóa chỉ trừ tiền và tạo đơn đúng 1 lần.",
        en: "Enforce idempotent checkout and payment capture so retries never double-charge or double-deduct stock.",
      },
      {
        vi: "Tự động nhả tồn kho (reservation expiry / TTL) nếu người dùng giữ hàng nhưng không hoàn tất thanh toán sau 10 phút.",
        en: "Automatically release reserved inventory (TTL expiry) if checkout is not completed within 10 minutes.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ chính xác tồn kho tuyệt đối (Strong Consistency cho trạng thái trừ kho cuối cùng) — 0 đơn vượt tồn kho.",
        en: "Strict inventory correctness — zero units sold beyond allocated campaign quota.",
      },
      {
        vi: "Không phát sinh tác dụng phụ trùng lặp (duplicateSideEffects = 0) khi hệ thống retry lỗi cổng thanh toán.",
        en: "Zero duplicate payment or inventory side effects under transient downstream retries.",
      },
      {
        vi: "Xả tải (Load Shedding) và giới hạn tốc độ (Rate Limiting) văn minh ở biên để phần lõi ổn định trong suốt đợt spike 220+ RPS.",
        en: "Graceful edge Rate Limiting and Load Shedding so core checkout stays responsive throughout 220+ RPS spikes.",
      },
      {
        vi: "Độ trễ p95 giữ chỗ & đặt hàng <= 180 ms ngay cả trong đợt burst mở bán.",
        en: "Reservation and checkout p95 latency <= 180 ms even during launch-window traffic bursts.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-fs-users",
        metric: { vi: "Người dùng canh giờ mở bán đồng thời", en: "Concurrent Launch-Window Shoppers" },
        value: "1.2M concurrent users",
        rationale: {
          vi: "Hàng trăm nghìn người dùng đồng loạt làm mới trang và nhấn 'Mua ngay' vào giây 00.",
          en: "Hundreds of thousands of shoppers hit refresh and click 'Buy Now' at T=00s.",
        },
      },
      {
        id: "ta-fs-read-write",
        metric: { vi: "Tỷ lệ Đọc / Đặt mua trong Flash Sale", en: "Browse-to-Checkout Ratio" },
        value: "20:1 (browse vs checkout attempts)",
        rationale: {
          vi: "Phần lớn lưu lượng là xem trang sản phẩm (có thể cache tại CDN/Redis), khoảng 5% chuyển thành yêu cầu trừ kho.",
          en: "Most traffic reads product/stock views (CDN/Redis cacheable), while ~5% converts into inventory reservation attempts.",
        },
      },
      {
        id: "ta-fs-burst",
        metric: { vi: "Độ dốc bùng nổ lưu lượng (Spike Profile)", en: "Spike Slope Profile" },
        value: "5x–10x in < 3 seconds",
        rationale: {
          vi: "Lưu lượng đột biến dồn nén cực ngắn, vượt xa thông lượng ghi tối đa của một bảng SQL đơn lẻ.",
          en: "Extreme compressed burst far exceeding single-table SQL write lock throughput.",
        },
      },
      {
        id: "ta-fs-psp-err",
        metric: { vi: "Tỷ lệ lỗi thoáng qua ở cổng thanh toán", en: "Transient Payment PSP Failure Rate" },
        value: "12%–18% during peak load",
        rationale: {
          vi: "Cổng thanh toán bên thứ ba thường tăng tỷ lệ lỗi/timeout khi toàn bộ các sàn cùng đẩy đơn vào giờ vàng.",
          en: "External PSPs exhibit elevated timeout/5xx rates during nationwide shopping peaks, triggering client/server retries.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "ce-fs-qps",
        category: "qps",
        label: { vi: "Lưu lượng đặt mua tại giây mở bán (QPS)", en: "Launch-Second Checkout Attempt QPS" },
        formula: "1,200,000 × 5% / 3s ≈ 20K raw checkout QPS (capped at 5K admitted/s)",
        result: "~20K raw QPS -> ~5K leveled QPS",
        note: {
          vi: "Bộ đếm Redis + Waiting Room/Queue san phẳng tải xuống năng lực xử lý bền vững của DB; DES mô phỏng ở 85–220 RPS.",
          en: "Redis gating and Queue Leveling smooth spikes to sustainable DB throughput; DES normalizes load to 85–220 RPS.",
        },
      },
      {
        id: "ce-fs-redis",
        category: "memory",
        label: { vi: "Bộ nhớ Redis Atomic Counter & Idempotency", en: "Redis Counter & Idempotency Memory" },
        formula: "100K SKUs × 256B + 2M Idempotency Keys × 512B (24h TTL)",
        result: "~1.1 GB active RAM",
        note: {
          vi: "Hoàn toàn nằm gọn trong một cụm Redis nhỏ (Lua script DECRBY nguyên tử dưới 1ms).",
          en: "Fits comfortably in a compact Redis cluster executing sub-millisecond atomic Lua DECRBY scripts.",
        },
      },
      {
        id: "ce-fs-db-locks",
        category: "compute",
        label: { vi: "Giới hạn khóa dòng SQL (Hot-Row Ceiling)", en: "SQL Hot-Row Lock Ceiling" },
        formula: "1 row lock / 5ms commit ≈ max 200 serial writes/sec per SKU",
        result: "~200–400 serial commits/s per hot SKU",
        note: {
          vi: "Đây là lý do tuyệt đối không được để 20.000 RPS đánh trực tiếp vào cùng 1 dòng SKU trong SQL DB.",
          en: "Explains why 20,000 RPS cannot hit a single SQL inventory row directly without collapsing the pool.",
        },
      },
      {
        id: "ce-fs-storage",
        category: "storage",
        label: { vi: "Dung lượng đơn hàng sinh ra trong 1 chiến dịch", en: "Campaign Order & Ledger Storage" },
        formula: "500,000 orders × 2 KB (order + items + idempotency record)",
        result: "~1 GB per campaign",
        note: {
          vi: "Dung lượng đĩa nhỏ nhưng tập trung ghi rất gắt trong vài phút đầu tiên.",
          en: "Modest total disk size, but intensely write-concentrated within the opening minutes.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-fs-reserve",
        method: "POST",
        path: "/v1/flash-sales/{campaignId}/reserve",
        summary: {
          vi: "Giữ chỗ sản phẩm Flash Sale qua bộ đếm nguyên tử Redis và đẩy yêu cầu vào hàng đợi tạo đơn.",
          en: "Atomically decrements Redis campaign stock via Lua script and enqueues order creation.",
        },
        requestSummary: "{ skuId, quantity: 1, idempotencyKey }",
        responseSummary: "202 Accepted { reservationToken, expiresAt, queuePosition }",
        idempotencyOrAuthNote: {
          vi: "Bắt buộc JWT người dùng + token chống bot + Idempotency-Key theo (userId, campaignId, skuId) để mỗi user chỉ giữ 1 suất.",
          en: "Requires user JWT, anti-bot token, and scoped Idempotency-Key per (userId, campaignId, skuId).",
        },
      },
      {
        id: "api-fs-checkout",
        method: "POST",
        path: "/v1/orders/checkout",
        summary: {
          vi: "Xác nhận thanh toán cho reservationToken hợp lệ với bảo vệ lũy đẳng đầu cuối.",
          en: "Captures payment for a valid reservationToken with end-to-end idempotency protection.",
        },
        requestSummary: "{ reservationToken, paymentMethodId, idempotencyKey }",
        responseSummary: "200 OK { orderId, paymentStatus: 'captured', amount }",
        idempotencyOrAuthNote: {
          vi: "Lưu khóa idempotency ở cả tầng Order Service (Redis/SQL UNIQUE) và truyền tiếp sang PSP bên ngoài.",
          en: "Persists idempotency key in Order Service (Redis/SQL UNIQUE) and forwards it to the external PSP.",
        },
      },
      {
        id: "api-fs-stock",
        method: "GET",
        path: "/v1/flash-sales/{campaignId}/stock",
        summary: {
          vi: "Đọc trạng thái còn hàng / hết hàng từ tầng Cache biên để chặn lưu lượng thừa sớm.",
          en: "Reads campaign stock status from edge/Redis cache for fast sold-out short-circuiting.",
        },
        requestSummary: "Query ?skuId=...",
        responseSummary: "200 OK { skuId, remainingBucket: 'available'|'low'|'sold_out', cachedAt }",
        idempotencyOrAuthNote: {
          vi: "Trả trạng thái gộp (cached 1–2s với Singleflight) để tránh Cache Stampede lên Redis/DB.",
          en: "Served with 1–2s TTL and Singleflight coalescing to prevent cache stampedes.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-fs-inventory",
        name: "flash_sale_inventory",
        storageEngine: "SQL Primary (PostgreSQL) + Redis Atomic Stock Mirror",
        partitionOrIndexKey: "PRIMARY KEY (campaign_id, sku_id)",
        fields: [
          { name: "campaign_id", type: "BIGINT", constraint: "COMPOSITE PK" },
          { name: "sku_id", type: "BIGINT", constraint: "COMPOSITE PK" },
          { name: "total_quota", type: "INT", constraint: "CHECK >= 0" },
          { name: "remaining_qty", type: "INT", constraint: "CHECK >= 0" },
          { name: "version", type: "BIGINT", constraint: "OPTIMISTIC LOCK / FENCING" },
        ],
        accessPattern: {
          vi: "Redis giữ số lượng sẵn có qua Lua script nguyên tử; SQL cập nhật xác nhận cuối cùng với CHECK (remaining_qty >= 0) và cột version chống ghi đè.",
          en: "Redis handles atomic high-speed decrements; SQL performs durable final settlement with CHECK (remaining_qty >= 0) and optimistic version fencing.",
        },
      },
      {
        id: "dm-fs-orders",
        name: "flash_orders",
        storageEngine: "SQL Primary (PostgreSQL)",
        partitionOrIndexKey: "UNIQUE INDEX (idempotency_key), INDEX (user_id, created_at)",
        fields: [
          { name: "order_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "idempotency_key", type: "VARCHAR(128)", constraint: "UNIQUE NOT NULL" },
          { name: "user_id", type: "BIGINT", constraint: "NOT NULL" },
          { name: "status", type: "ENUM('reserved','paid','cancelled')", constraint: "NOT NULL" },
          { name: "fencing_token", type: "BIGINT", constraint: "MONOTONIC LOCK TOKEN" },
        ],
        accessPattern: {
          vi: "Ràng buộc UNIQUE trên idempotency_key bảo đảm ngay cả khi hai worker cùng chạy song song cũng chỉ có đúng 1 đơn hàng được cam kết.",
          en: "UNIQUE constraint on idempotency_key guarantees at most one committed order even under concurrent duplicate retries.",
        },
      },
    ],
    baselineArchitecture: {
      id: "cs06-baseline",
      kind: "baseline",
      name: {
        vi: "Đặt hàng Trực tiếp lên SQL + Retry Không Idempotency",
        en: "Direct-to-SQL Checkout + Non-Idempotent Retries",
      },
      summary: {
        vi: "Client đi qua Load Balancer tới App Server chọc thẳng xuống SQL Database và cổng thanh toán ngoài với retry bật sẵn nhưng không có idempotency key hay hàng đợi san tải.",
        en: "Clients hit App Server directly backed by SQL Database and an External Payment API with retries enabled but no idempotency key, cache, or queue leveling.",
      },
      architecturalHighlights: [
        {
          vi: "Đợt spike 220 RPS dồn toàn bộ tranh chấp xuống SQL Database có connection pool nhỏ.",
          en: "220 RPS spikes slam directly into a small SQL connection pool.",
        },
        {
          vi: "Retry khi cổng thanh toán lỗi mà thiếu Idempotency Key gây trừ tiền/tạo đơn trùng lặp.",
          en: "Retrying transient payment failures without idempotency keys creates duplicate side effects.",
        },
      ],
      tradeOffSummary: {
        vi: "Phù hợp lưu lượng thấp hằng ngày, nhưng sụp đổ và sai lệch tài chính nghiêm trọng khi chạy Flash Sale.",
        en: "Acceptable for everyday low traffic, but fails catastrophically with DB collapse and duplicate charges in Flash Sales.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "c6-base-client",
            kind: "client",
            label: "Flash Sale Shoppers",
            position: { x: 10, y: 50 },
            config: { arrivalKind: "burst", rps: 85, burstRps: 220, burstEveryMs: 1400, burstDurationMs: 600, requestTimeoutMs: 4000 },
          },
          {
            id: "c6-base-lb",
            kind: "load_balancer",
            label: "Checkout LB",
            position: { x: 30, y: 50 },
            config: { strategy: "round_robin", healthCheckEnabled: true },
          },
          {
            id: "c6-base-app",
            kind: "app_server",
            label: "Order Checkout API",
            position: { x: 56, y: 50 },
            config: { maxConcurrency: 14, maxQueueDepth: 160, processingLatencyMs: 14, strategy: "round_robin", retryEnabled: true, retryMaxRetries: 2, retryBaseDelayMs: 25, retryBackoff: "exponential_jitter", idempotencyEnabled: false },
          },
          {
            id: "c6-base-db",
            kind: "sql_database",
            label: "Inventory SQL DB",
            position: { x: 84, y: 30 },
            config: { maxConcurrency: 10, connectionPoolSize: 10, maxQueueDepth: 120, processingLatencyMs: 18, writeRatio: 0.65, writeLatencyMs: 28 },
          },
          {
            id: "c6-base-psp",
            kind: "external_service",
            label: "Payment Gateway PSP",
            position: { x: 84, y: 70 },
            config: { maxConcurrency: 24, maxQueueDepth: 120, processingLatencyMs: 24, failureProbability: 0.18, isTerminal: true },
          },
        ],
        connections: [
          { id: "c6-b-e1", sourceId: "c6-base-client", targetId: "c6-base-lb", baseLatencyMs: 4, protocol: "http" },
          { id: "c6-b-e2", sourceId: "c6-base-lb", targetId: "c6-base-app", baseLatencyMs: 2, protocol: "http" },
          { id: "c6-b-e3", sourceId: "c6-base-app", targetId: "c6-base-db", baseLatencyMs: 3, protocol: "sql" },
          { id: "c6-b-e4", sourceId: "c6-base-app", targetId: "c6-base-psp", baseLatencyMs: 8, protocol: "http" },
        ],
      },
    },
    scaledArchitecture: {
      id: "cs06-scaled",
      kind: "scaled",
      name: {
        vi: "Rate Limiter Biên + Redis Atomic Stock + Hàng đợi San tải + Idempotency",
        en: "Edge Rate Limiter + Redis Stock Cache + Queue Leveling + Idempotency",
      },
      summary: {
        vi: "Chặn bot/quá tải tại Rate Limiter, xả tải chủ động ở API Gateway, dùng Redis Cache giảm tải tồn kho trước SQL DB, và bật Idempotency + Circuit Breaker khi gọi cổng thanh toán.",
        en: "Enforces token-bucket admission at the edge, shed excess load at the API Gateway, absorbs stock reads via Redis Cache, and executes idempotent, circuit-broken payment calls.",
      },
      architecturalHighlights: [
        {
          vi: "Redis Cache (singleflightEnabled) gánh ~88% truy vấn kiểm tra/giữ tồn kho, bảo vệ SQL DB khỏi nghẽn hot-row.",
          en: "Singleflight-enabled Redis Cache absorbs ~88% of stock reads/checks, shielding SQL from hot-row lock collapse.",
        },
        {
          vi: "Idempotency Key kết hợp Circuit Breaker loại bỏ 100% tác dụng phụ thanh toán kép khi retry PSP.",
          en: "Idempotency Keys paired with Circuit Breakers eliminate duplicate payment side effects under PSP retries.",
        },
      ],
      tradeOffSummary: {
        vi: "Cần cơ chế đồng bộ/đối soát tồn kho giữa Redis và SQL khi hủy giữ chỗ hết hạn, nhưng đảm bảo hệ thống đứng vững và không bán quá số lượng.",
        en: "Requires Redis-to-SQL reconciliation for expired reservations, delivering rock-solid stability and zero overselling.",
      },
      document: {
        schemaVersion: 2,
        nodes: [
          {
            id: "c6-sc-client",
            kind: "client",
            label: "Flash Sale Shoppers",
            position: { x: 8, y: 50 },
            config: { arrivalKind: "burst", rps: 85, burstRps: 220, burstEveryMs: 1400, burstDurationMs: 600, requestTimeoutMs: 4000 },
          },
          {
            id: "c6-sc-rl",
            kind: "rate_limiter",
            label: "Edge Token Bucket RL",
            position: { x: 22, y: 50 },
            config: { rateLimitEnabled: true, rateLimitStrategy: "token_bucket", rateLimitCapacity: 260, rateLimitRefillPerSec: 195 },
          },
          {
            id: "c6-sc-gw",
            kind: "api_gateway",
            label: "Checkout API Gateway",
            position: { x: 38, y: 50 },
            config: { maxConcurrency: 48, maxQueueDepth: 220, processingLatencyMs: 3, loadSheddingEnabled: true, loadShedMaxQueueRatio: 0.85 },
          },
          {
            id: "c6-sc-app",
            kind: "app_server",
            label: "Idempotent Order Service",
            position: { x: 56, y: 50 },
            config: { maxConcurrency: 28, maxQueueDepth: 200, processingLatencyMs: 10, strategy: "round_robin", retryEnabled: true, retryMaxRetries: 2, retryBaseDelayMs: 20, retryBackoff: "exponential_jitter", idempotencyEnabled: true },
          },
          {
            id: "c6-sc-cache",
            kind: "cache",
            label: "Redis Atomic Stock",
            position: { x: 74, y: 26 },
            config: { hitRate: 0.88, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 5000, singleflightEnabled: true, missTargetNodeId: "c6-sc-db" },
          },
          {
            id: "c6-sc-db",
            kind: "sql_database",
            label: "Inventory & Order SQL",
            position: { x: 90, y: 26 },
            config: { maxConcurrency: 20, connectionPoolSize: 20, maxQueueDepth: 160, processingLatencyMs: 12, writeRatio: 0.6, writeLatencyMs: 18 },
          },
          {
            id: "c6-sc-cb",
            kind: "circuit_breaker",
            label: "PSP Circuit Breaker",
            position: { x: 74, y: 74 },
            config: { circuitBreakerEnabled: true, cbFailureThreshold: 8, cbOpenDurationMs: 1200, cbHalfOpenSuccessThreshold: 2 },
          },
          {
            id: "c6-sc-psp",
            kind: "external_service",
            label: "Payment Gateway PSP",
            position: { x: 90, y: 74 },
            config: { maxConcurrency: 28, maxQueueDepth: 120, processingLatencyMs: 20, failureProbability: 0.14, isTerminal: true },
          },
        ],
        connections: [
          { id: "c6-s-e1", sourceId: "c6-sc-client", targetId: "c6-sc-rl", baseLatencyMs: 3, protocol: "http" },
          { id: "c6-s-e2", sourceId: "c6-sc-rl", targetId: "c6-sc-gw", baseLatencyMs: 2, protocol: "http" },
          { id: "c6-s-e3", sourceId: "c6-sc-gw", targetId: "c6-sc-app", baseLatencyMs: 2, protocol: "grpc" },
          { id: "c6-s-e4", sourceId: "c6-sc-app", targetId: "c6-sc-cache", baseLatencyMs: 2, protocol: "cache" },
          { id: "c6-s-e5", sourceId: "c6-sc-cache", targetId: "c6-sc-db", baseLatencyMs: 3, protocol: "sql" },
          { id: "c6-s-e6", sourceId: "c6-sc-app", targetId: "c6-sc-cb", baseLatencyMs: 2, protocol: "http" },
          { id: "c6-s-e7", sourceId: "c6-sc-cb", targetId: "c6-sc-psp", baseLatencyMs: 7, protocol: "http" },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "cs06-alt-waiting-room",
        kind: "alternative",
        name: {
          vi: "Phòng Chờ Ảo (Virtual Waiting Room) + San Phẳng Tải Hàng Đợi",
          en: "Virtual Waiting Room + Queue-Based Load Leveling",
        },
        summary: {
          vi: "Dùng Leaky Bucket ở biên kết hợp Message Broker đóng vai trò phòng chờ ảo xếp lượt tuần tự vào Worker thanh toán, tránh dùng bộ đếm tồn kho phân tán ở Redis.",
          en: "Uses a Leaky Bucket admission gate plus a Message Broker virtual waiting room feeding bounded checkout workers straight into SQL with idempotency.",
        },
        architecturalHighlights: [
          {
            vi: "Đảm bảo công bằng (FIFO ticket) và không cần đồng bộ hai nguồn sự thật tồn kho giữa Redis và SQL.",
            en: "Preserves FIFO waiting-room fairness and keeps SQL as the single source of truth for inventory.",
          },
          {
            vi: "San phẳng 220 RPS burst thành dòng đều đặn chảy vào worker và database.",
            en: "Levels 220 RPS bursts into a steady, predictable flow across checkout workers and SQL.",
          },
        ],
        tradeOffSummary: {
          vi: "Người dùng phải chờ trong phòng chờ ảo vài giây khi mở bán, nhưng kiến trúc dữ liệu đơn giản và tránh sai lệch đồng bộ Redis-SQL.",
          en: "Shoppers experience slight waiting-room queuing at launch, in exchange for simpler single-source-of-truth SQL inventory.",
        },
        document: {
          schemaVersion: 2,
          nodes: [
            {
              id: "c6-alt-client",
              kind: "client",
              label: "Flash Sale Shoppers",
              position: { x: 8, y: 50 },
              config: { arrivalKind: "burst", rps: 85, burstRps: 220, burstEveryMs: 1400, burstDurationMs: 600, requestTimeoutMs: 4000 },
            },
            {
              id: "c6-alt-rl",
              kind: "rate_limiter",
              label: "Leaky Bucket Gate",
              position: { x: 22, y: 50 },
              config: { rateLimitEnabled: true, rateLimitStrategy: "leaky_bucket", rateLimitCapacity: 200, rateLimitRefillPerSec: 150 },
            },
            {
              id: "c6-alt-mq",
              kind: "message_broker",
              label: "Waiting Room Queue",
              position: { x: 38, y: 50 },
              config: { maxConcurrency: 36, maxQueueDepth: 700, processingLatencyMs: 4, partitionCount: 8, consumerCount: 6, dlqEnabled: true },
            },
            {
              id: "c6-alt-wrk",
              kind: "worker",
              label: "Checkout Admission Worker",
              position: { x: 54, y: 50 },
              config: { maxConcurrency: 24, maxQueueDepth: 250, processingLatencyMs: 10 },
            },
            {
              id: "c6-alt-app",
              kind: "app_server",
              label: "Idempotent Checkout Core",
              position: { x: 70, y: 50 },
              config: { maxConcurrency: 26, maxQueueDepth: 160, processingLatencyMs: 10, strategy: "round_robin", retryEnabled: true, retryMaxRetries: 2, retryBaseDelayMs: 20, idempotencyEnabled: true },
            },
            {
              id: "c6-alt-db",
              kind: "sql_database",
              label: "Single-Source SQL DB",
              position: { x: 88, y: 30 },
              config: { maxConcurrency: 26, connectionPoolSize: 26, maxQueueDepth: 180, processingLatencyMs: 13, writeRatio: 0.65, writeLatencyMs: 18 },
            },
            {
              id: "c6-alt-psp",
              kind: "external_service",
              label: "Payment Gateway PSP",
              position: { x: 88, y: 70 },
              config: { maxConcurrency: 28, maxQueueDepth: 120, processingLatencyMs: 20, failureProbability: 0.14, isTerminal: true },
            },
          ],
          connections: [
            { id: "c6-a-e1", sourceId: "c6-alt-client", targetId: "c6-alt-rl", baseLatencyMs: 3, protocol: "http" },
            { id: "c6-a-e2", sourceId: "c6-alt-rl", targetId: "c6-alt-mq", baseLatencyMs: 2, protocol: "amqp" },
            { id: "c6-a-e3", sourceId: "c6-alt-mq", targetId: "c6-alt-wrk", baseLatencyMs: 2, protocol: "amqp" },
            { id: "c6-a-e4", sourceId: "c6-alt-wrk", targetId: "c6-alt-app", baseLatencyMs: 2, protocol: "grpc" },
            { id: "c6-a-e5", sourceId: "c6-alt-app", targetId: "c6-alt-db", baseLatencyMs: 3, protocol: "sql" },
            { id: "c6-a-e6", sourceId: "c6-alt-app", targetId: "c6-alt-psp", baseLatencyMs: 8, protocol: "http" },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-fs-hot-row",
        component: { vi: "Khóa dòng nóng trên SQL Database (Hot-Row Contention)", en: "SQL Hot-Row Lock Contention" },
        symptom: {
          vi: "Connection pool của SQL DB chạm ngưỡng 100% và độ trễ p95 vọt lên hàng giây chỉ vì 1–2 mã SKU khuyến mãi.",
          en: "SQL connection pool hits 100% utilization and p95 latency spikes into seconds around a few hot campaign SKUs.",
        },
        rootCause: {
          vi: "Nhiều transaction đồng thời giành giật khóa bi quan (SELECT FOR UPDATE) trên cùng 1 dòng dữ liệu.",
          en: "Thousands of concurrent transactions contend for pessimistic row locks on identical SKU rows.",
        },
        mitigation: {
          vi: "Chuyển kiểm tra/trừ giữ chỗ nhanh sang Redis Atomic Counter + Cache Singleflight, hoặc san tải qua Queue Worker và chia nhỏ tồn kho thành nhiều bucket (inventory sharding).",
          en: "Offload stock checks/reservations to Redis Atomic Counters + Cache, level load via Queue Workers, or shard hot SKU rows into sub-buckets.",
        },
      },
      {
        id: "bn-fs-dup-charge",
        component: { vi: "Thanh toán Kép do Retry Thiếu Idempotency", en: "Duplicate Charges from Non-Idempotent Retries" },
        symptom: {
          vi: "Khách hàng bị trừ tiền hai lần khi mạng chập chờn hoặc cổng PSP phản hồi chậm khiến service thử lại.",
          en: "Customers get double-charged when transient PSP errors trigger automatic service retries.",
        },
        rootCause: {
          vi: "Yêu cầu thanh toán không mang Idempotency Key nên mỗi lần thử lại được xử lý như một giao dịch mới.",
          en: "Payment requests lack an Idempotency Key, causing every retry attempt to execute a fresh charge.",
        },
        mitigation: {
          vi: "Bật idempotencyEnabled ở Order Service và áp dụng ràng buộc UNIQUE trên idempotency_key tại tầng lưu trữ.",
          en: "Enable Idempotency Key deduplication at the Order Service and enforce UNIQUE constraints on idempotency_key in storage.",
        },
      },
      {
        id: "bn-fs-stampede",
        component: { vi: "Bão Cache Stampede ngay khi Mở bán", en: "Launch-Second Cache Stampede" },
        symptom: {
          vi: "Khi key thông tin sản phẩm hết hạn đúng giờ mở bán, hàng nghìn request đồng loạt lọt xuống DB.",
          en: "When product/stock cache TTL expires at launch, thousands of misses simultaneously strike the SQL database.",
        },
        rootCause: {
          vi: "Thiếu cơ chế gộp yêu cầu trùng (Singleflight / Request Coalescing) khi cache miss.",
          en: "Absence of Singleflight request coalescing on concurrent cache misses.",
        },
        mitigation: {
          vi: "Bật singleflightEnabled trên Redis Cache, làm ấm cache (cache pre-warming) trước giờ G và áp dụng Rate Limiter tại biên.",
          en: "Enable singleflightEnabled on Redis Cache, pre-warm hot campaign keys ahead of launch, and enforce edge Rate Limiting.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-fs-spike-psp",
        title: {
          vi: "Đỉnh Lưu lượng 220 RPS Kết hợp Lỗi Cổng Thanh toán 18%",
          en: "220 RPS Flash-Sale Spike + 18% Payment Gateway Failures",
        },
        description: {
          vi: "Mỗi 1400ms xuất hiện đợt burst 220 RPS kéo dài 600ms trong khi cổng thanh toán ngoài có xác suất lỗi 18%, buộc App Server thực hiện retry.",
          en: "Every 1400ms, 220 RPS bursts hit for 600ms while the external PSP fails 18% of requests, triggering App Server retries.",
        },
        expectedImpact: {
          vi: "Hệ thống không có Idempotency phát sinh hàng loạt duplicateSideEffects, đồng thời SQL DB cạn pool đẩy p95 lên cao.",
          en: "Without idempotency, retries generate duplicate side effects while unbuffered SQL writes saturate the database pool.",
        },
        mitigationStrategy: {
          vi: "Bật Idempotency Key trên App Server, kết hợp Queue Load Leveling hoặc Redis Inventory Cache + Edge Rate Limiter.",
          en: "Enable Idempotency Keys on the checkout server and combine either Queue Leveling or Redis Stock Caching + Edge Rate Limiting.",
        },
        faults: [
          {
            id: "f6-burst-spike",
            kind: "traffic_burst",
            targetSelector: { by: "node_kind", nodeKind: "client", index: 0 },
            startAtMs: 1400,
            magnitude: 2,
          },
        ],
      },
      {
        id: "fs-fs-db-slowdown",
        title: {
          vi: "SQL Database Bị Chậm Gấp 2.5x Do Khóa Giao dịch",
          en: "SQL Database 2.5x Lock Contention Slowdown",
        },
        description: {
          vi: "Tranh chấp khóa dòng khiến độ trễ xử lý tại SQL DB tăng 2.5 lần tại t = 1500ms.",
          en: "Hot-row lock contention multiplies SQL processing latency by 2.5x at t = 1500ms.",
        },
        expectedImpact: {
          vi: "Nếu tỷ lệ tải đánh thẳng DB (primaryDbLoadRatio) cao, toàn bộ hàng đợi tầng ứng dụng sẽ tràn và timeout.",
          en: "High primaryDbLoadRatio rapidly overflows upstream application queues and causes widespread timeouts.",
        },
        mitigationStrategy: {
          vi: "Dùng Redis Cache giảm tải đọc/kiểm tra tồn kho hoặc dùng Load Shedding + Queue Leveling để điều tiết tốc độ vào DB.",
          en: "Use Redis Cache to slash DB request ratio or apply Load Shedding + Queue Leveling to pace DB writes.",
        },
        faults: [
          {
            id: "f6-db-spike",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "sql_database", index: 0 },
            startAtMs: 1500,
            magnitude: 2.5,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-fs-bots",
        threat: {
          vi: "Bot tự động (Scalper Bots) gom sạch tồn kho trong vài trăm mili-giây",
          en: "Automated scalper bots draining entire inventory within milliseconds",
        },
        impact: {
          vi: "Người dùng thật không mua được hàng, ảnh hưởng nghiêm trọng trải nghiệm và mục tiêu truyền thông.",
          en: "Legitimate shoppers are locked out, damaging customer trust and campaign ROI.",
        },
        defense: {
          vi: "Rate Limit theo tài khoản/thiết bị/IP, yêu cầu thử thách chống bot trước khi phát reservation token và giới hạn mỗi tài khoản tối đa 1–2 sản phẩm.",
          en: "Apply per-account/IP rate limits, anti-bot challenge tokens before reservation, and strict per-user purchase quotas.",
        },
      },
      {
        id: "sec-fs-fencing",
        threat: {
          vi: "Khóa phân tán hết hạn giữa chừng (GC pause) gây ghi đè sai tồn kho",
          en: "Expired distributed lock under GC pause causing split-brain inventory writes",
        },
        impact: {
          vi: "Hai worker cùng giữ khóa ảo tưởng có thể trừ âm tồn kho dẫn đến bán quá số lượng.",
          en: "Two workers believing they hold the lock concurrently decrement inventory into negative balance.",
        },
        defense: {
          vi: "Dùng Fencing Token tăng đơn điệu kèm mọi lệnh ghi xuống DB (WHERE version < new_fencing_token) và ràng buộc CHECK (remaining_qty >= 0).",
          en: "Attach monotonic Fencing Tokens to every DB write and enforce database-level CHECK (remaining_qty >= 0) constraints.",
        },
      },
      {
        id: "sec-fs-replay",
        threat: {
          vi: "Giả mạo hoặc tái sử dụng khóa thanh toán để tạo đơn giá 0 đồng",
          en: "Tampering with reservation prices or replaying checkout payloads",
        },
        impact: {
          vi: "Thất thoát doanh thu trực tiếp từ gian lận đơn hàng.",
          en: "Direct financial loss via price manipulation or replay fraud.",
        },
        defense: {
          vi: "Ký HMAC cho reservationToken tại server, tính lại giá ở backend trước khi gửi sang PSP và gắn phạm vi idempotencyKey theo userId.",
          en: "HMAC-sign reservation tokens server-side, recompute order totals on the backend, and scope idempotency keys to userId.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Hạ tầng dự phòng đỉnh (Edge Rate Limiter, Redis Cluster, Worker Pool) chỉ chạy hết công suất trong vài phút mở bán.",
          en: "Peak-capacity infrastructure (Edge Limiters, Redis Cluster, Worker Pools) only fully utilized during short flash windows.",
        },
        {
          vi: "Chi phí đồng bộ, đối soát và tự động hoàn trả tồn kho cho các giỏ hàng bỏ dở.",
          en: "Background reconciliation and TTL reservation-expiry cleanup jobs.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Cần kịch bản diễn tập tải (load testing / chaos drill) trước chiến dịch lớn vì lỗi cấu hình idempotency hay hot-row chỉ lộ ra ở tải đỉnh.",
          en: "Pre-campaign load tests and chaos drills are essential because lock contention and retry storms only manifest under peak spikes.",
        },
        {
          vi: "Giám sát chênh lệch giữa bộ đếm Redis và bảng SQL để kịp thời điều chỉnh khi có timeout nửa chừng.",
          en: "Continuous drift monitoring between Redis atomic counters and durable SQL inventory rows.",
        },
      ],
      sizingGuidance: {
        vi: "Luôn bật Idempotency trước khi bật Retry; kết hợp Redis Cache (khi tỷ lệ đọc/kiểm tra cao) hoặc Queue Leveling (khi muốn giữ SQL làm nguồn chân lý duy nhất) cùng Edge Rate Limiting.",
        en: "Never enable retries without Idempotency Keys; pair either Redis Stock Caching (for high check ratios) or Queue Leveling (for single-source SQL simplicity) with Edge Rate Limiting.",
      },
      pricingAssumptionNote: {
        vi: "Ước tính chi phí trong sandbox phản ánh các thành phần compute, cache, broker và SQL pool mô hình hóa; không bao gồm phí giao dịch % của cổng thanh toán.",
        en: "Modeled sandbox costs reflect compute, cache, broker, and SQL pool components; payment processor percentage fees are excluded.",
      },
    },
    practiceChallenge: {
      id: "ch-06-flash-sale-resilience",
      title: {
        vi: "Ngăn Tác dụng phụ Thanh toán Kép & Sập DB khi Flash Sale Bùng nổ",
        en: "Prevent Duplicate Checkout Side Effects & DB Collapse Under Flash-Sale Spike",
      },
      prompt: {
        vi: "Hệ thống Flash Sale hứng các đợt bùng nổ 220 RPS mỗi 1400ms trong khi cổng thanh toán ngoài có tỷ lệ lỗi 18% kích hoạt Retry từ Order Service. Hãy kích hoạt Idempotency và lựa chọn giữa Queue-Based Load Leveling hoặc Redis Inventory Cache + Edge Rate Limiter để đạt duplicateSideEffects = 0, idempotencyHits >= 1, p95 <= 180 ms và mức bão hòa node đỉnh <= 90%.",
        en: "The Flash Sale checkout faces 220 RPS bursts every 1400ms while an 18% external payment failure rate triggers Order Service retries. Enable Idempotency and combine either Queue-Based Load Leveling or Redis Inventory Cache + Edge Rate Limiter to achieve 0 duplicate side effects, >= 1 idempotency hit, <= 180 ms p95 latency, and <= 90% peak node utilization.",
      },
      scenarioDescription: {
        vi: "Kiến trúc khởi đầu tắt Idempotency (gây trừ tiền kép khi retry), thiếu hàng đợi san tải và thiếu cache/rate-limiter khiến SQL DB quá tải trong các đợt burst.",
        en: "The starter setup leaves Idempotency disabled (causing duplicate side effects on retry) and lacks load leveling, caching, or rate limiting, driving the SQL DB into saturation during bursts.",
      },
      seed: 6069,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 85,
        burstRps: 220,
        burstEveryMs: 1400,
        burstDurationMs: 600,
        requestTimeoutMs: 4000,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        nodes: [
          {
            id: "ch6-client",
            kind: "client",
            label: "Flash Sale Shoppers",
            position: { x: 8, y: 50 },
            config: { arrivalKind: "burst", rps: 85, burstRps: 220, burstEveryMs: 1400, burstDurationMs: 600, requestTimeoutMs: 4000 },
          },
          {
            id: "lb-edge",
            kind: "load_balancer",
            label: "Edge Checkout LB",
            position: { x: 26, y: 50 },
            config: { strategy: "round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 300, unhealthyThreshold: 2, healthyThreshold: 2 },
          },
          {
            id: "app-checkout",
            kind: "app_server",
            label: "Order Checkout Service",
            position: { x: 48, y: 50 },
            config: {
              maxConcurrency: 14,
              maxQueueDepth: 220,
              processingLatencyMs: 14,
              latencyDistribution: "normal",
              latencyJitterMs: 3,
              strategy: "round_robin",
              retryEnabled: true,
              retryMaxRetries: 2,
              retryBaseDelayMs: 25,
              retryBackoff: "exponential_jitter",
              idempotencyEnabled: false,
              loadSheddingEnabled: false,
              loadShedMaxQueueRatio: 0.85,
            },
          },
          {
            id: "db-inventory",
            kind: "sql_database",
            label: "Inventory SQL DB",
            position: { x: 86, y: 30 },
            config: { maxConcurrency: 3, connectionPoolSize: 3, maxQueueDepth: 160, processingLatencyMs: 22, latencyDistribution: "normal", latencyJitterMs: 4, writeRatio: 0.65, writeLatencyMs: 34 },
          },
          {
            id: "ext-payment",
            kind: "external_service",
            label: "Payment Gateway PSP",
            position: { x: 86, y: 70 },
            config: { maxConcurrency: 28, maxQueueDepth: 120, processingLatencyMs: 20, latencyDistribution: "normal", latencyJitterMs: 4, failureProbability: 0.18, isTerminal: true },
          },
        ],
        connections: [
          { id: "conn-client-lb", sourceId: "ch6-client", targetId: "lb-edge", baseLatencyMs: 3, protocol: "http" },
          { id: "conn-lb-app", sourceId: "lb-edge", targetId: "app-checkout", baseLatencyMs: 2, protocol: "http" },
          { id: "conn-app-db", sourceId: "app-checkout", targetId: "db-inventory", baseLatencyMs: 3, protocol: "sql" },
          { id: "conn-app-psp", sourceId: "app-checkout", targetId: "ext-payment", baseLatencyMs: 7, protocol: "http" },
        ],
      },
      optionalModules: [
        {
          id: "mod-queue-leveling",
          label: {
            vi: "San phẳng tải qua Hàng đợi (Queue-Based Load Leveling)",
            en: "Add Queue-Based Load Leveling (Waiting Room)",
          },
          description: {
            vi: "Chèn Message Broker + Admission Worker giữa Order Service và Inventory SQL DB để biến các đợt burst ghi kho thành dòng xử lý ổn định.",
            en: "Inserts a Message Broker + Order Worker between the Order Service and Inventory SQL DB to level inventory write bursts.",
          },
          tradeOffNote: {
            vi: "Thêm độ trễ xếp hàng nhẹ lúc cao điểm nhưng giữ nguyên SQL làm nguồn dữ liệu duy nhất mà không cần Redis đồng bộ kho.",
            en: "Adds slight queuing delay at peak while keeping SQL as the single inventory source of truth.",
          },
          removeConnectionIds: ["conn-app-db"],
          addNodes: [
            {
              id: "mq-checkout",
              kind: "message_broker",
              label: "Order Fulfillment Broker",
              position: { x: 64, y: 24 },
              config: { maxConcurrency: 36, maxQueueDepth: 600, processingLatencyMs: 4, partitionCount: 8, consumerCount: 6, dlqEnabled: true },
            },
            {
              id: "wrk-order",
              kind: "worker",
              label: "Order Leveling Worker",
              position: { x: 75, y: 24 },
              config: { maxConcurrency: 24, maxQueueDepth: 250, processingLatencyMs: 8, latencyDistribution: "normal", latencyJitterMs: 2 },
            },
          ],
          addConnections: [
            { id: "conn-app-mq", sourceId: "app-checkout", targetId: "mq-checkout", baseLatencyMs: 2, protocol: "amqp" },
            { id: "conn-mq-wrk", sourceId: "mq-checkout", targetId: "wrk-order", baseLatencyMs: 2, protocol: "amqp" },
            { id: "conn-wrk-db", sourceId: "wrk-order", targetId: "db-inventory", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
        {
          id: "mod-inventory-cache",
          label: {
            vi: "Thêm Redis Inventory Cache (Singleflight)",
            en: "Add Redis Inventory Cache (Singleflight)",
          },
          description: {
            vi: "Đặt Redis Cache với Singleflight trước Inventory SQL DB để gánh ~85% lượt kiểm tra tồn kho và bảo vệ DB pool.",
            en: "Places a Singleflight-enabled Redis Cache ahead of the Inventory SQL DB to absorb ~85% of stock checks.",
          },
          tradeOffNote: {
            vi: "Giảm mạnh tải chạm xuống SQL và hạ độ trễ p95, đổi lại cần đối soát TTL tồn kho giữa Redis và SQL.",
            en: "Cuts SQL request ratio and p95 latency dramatically, requiring Redis-to-SQL stock reconciliation.",
          },
          removeConnectionIds: ["conn-app-db"],
          addNodes: [
            {
              id: "cache-inventory",
              kind: "cache",
              label: "Redis Inventory Cache",
              position: { x: 70, y: 38 },
              config: { hitRate: 0.85, hitLatencyMs: 2, missLatencyMs: 8, capacity: 128, ttlMs: 4000, evictionPolicy: "lru", writePolicy: "cache_aside", singleflightEnabled: true, keySpaceSize: 32, missTargetNodeId: "db-inventory" },
            },
          ],
          addConnections: [
            { id: "conn-app-cache", sourceId: "app-checkout", targetId: "cache-inventory", baseLatencyMs: 2, protocol: "cache" },
            { id: "conn-cache-db", sourceId: "cache-inventory", targetId: "db-inventory", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
        {
          id: "mod-edge-rate-limiter",
          label: {
            vi: "Thêm Edge Token-Bucket Rate Limiter",
            en: "Add Edge Token-Bucket Rate Limiter",
          },
          description: {
            vi: "Chèn Rate Limiter tại biên trước Edge Checkout LB để cắt bớt lưu lượng dư thừa vượt ngưỡng an toàn.",
            en: "Inserts an edge Token Bucket Rate Limiter ahead of the Edge Checkout LB to cap runaway burst surges.",
          },
          tradeOffNote: {
            vi: "Từ chối sớm một phần request vượt ngưỡng trong đợt spike, giúp bảo vệ toàn bộ phần lõi phía sau không bị bão hòa.",
            en: "Rejects excess spike arrivals early at the edge so downstream services stay comfortably below saturation.",
          },
          removeConnectionIds: ["conn-client-lb"],
          addNodes: [
            {
              id: "rl-edge",
              kind: "rate_limiter",
              label: "Edge Rate Limiter",
              position: { x: 17, y: 50 },
              config: { rateLimitEnabled: true, rateLimitStrategy: "token_bucket", rateLimitCapacity: 240, rateLimitRefillPerSec: 170 },
            },
          ],
          addConnections: [
            { id: "conn-client-rl", sourceId: "ch6-client", targetId: "rl-edge", baseLatencyMs: 2, protocol: "http" },
            { id: "conn-rl-lb", sourceId: "rl-edge", targetId: "lb-edge", baseLatencyMs: 2, protocol: "http" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-idempotency",
          label: { vi: "Bật Idempotency Key (Order Service)", en: "Enable Idempotency Keys" },
          description: {
            vi: "Chống trừ tiền và ghi nhận tác dụng phụ trùng lặp khi Order Service retry lỗi cổng thanh toán.",
            en: "Deduplicates payment and checkout side effects across Order Service retries.",
          },
          controlType: "boolean",
          targetNodeId: "app-checkout",
          configKey: "idempotencyEnabled",
          defaultValue: false,
        },
        {
          id: "lever-db-pool",
          label: { vi: "Connection Pool Inventory DB", en: "Inventory DB Connection Pool" },
          description: {
            vi: "Số kết nối tối đa mở vào Inventory SQL Database.",
            en: "Maximum connection pool slots on the Inventory SQL Database.",
          },
          controlType: "range",
          targetNodeId: "db-inventory",
          configKey: "connectionPoolSize",
          defaultValue: 3,
          min: 3,
          max: 36,
          step: 1,
          unit: "conns",
        },
        {
          id: "lever-app-concurrency",
          label: { vi: "Độ đồng thời Order Service", en: "Order Service Concurrency" },
          description: {
            vi: "Số request đặt hàng xử lý song song tại Order Checkout Service.",
            en: "Maximum concurrent checkout requests handled by the Order Service.",
          },
          controlType: "range",
          targetNodeId: "app-checkout",
          configKey: "maxConcurrency",
          defaultValue: 14,
          min: 8,
          max: 40,
          step: 4,
          unit: "slots",
        },
        {
          id: "lever-load-shedding",
          label: { vi: "Xả tải Chủ động tại Order Service", en: "Order Service Load Shedding" },
          description: {
            vi: "Tự động từ chối sớm khi hàng đợi Order Service vượt ngưỡng an toàn.",
            en: "Rejects excess requests early when Order Service queue saturation exceeds threshold.",
          },
          controlType: "boolean",
          targetNodeId: "app-checkout",
          configKey: "loadSheddingEnabled",
          defaultValue: false,
        },
      ],
      criteria: {
        minSettledRequests: 350,
        maxP95LatencyMs: 180,
        maxErrorRate: 0.14,
        maxDuplicateSideEffects: 0,
        minIdempotencyHits: 1,
        maxPeakNodeUtilization: 0.9,
      },
      verifiedSolutions: [
        {
          id: "sol-06-queue-leveling",
          name: {
            vi: "Phương án A: Queue Load Leveling + Idempotency + Mở rộng DB Pool",
            en: "Solution A: Queue Load Leveling + Idempotency + Scaled DB Pool",
          },
          summary: {
            vi: "Dùng hàng đợi Waiting Room san phẳng đợt burst, bật Idempotency Key và tăng DB pool lên 28 kết nối cùng Order Service 28 slot để giữ SQL làm nguồn sự thật duy nhất.",
            en: "Levels bursts via the Waiting Room queue, enables Idempotency Keys, and tunes DB pool & Order concurrency to 28 slots without introducing an inventory cache.",
          },
          tradeOffAnalysis: {
            vi: "Kiến trúc dữ liệu đơn giản vì chỉ có một nguồn chân lý SQL, nhưng đòi hỏi chi phí DB connection pool lớn hơn và thêm độ trễ xếp hàng.",
            en: "Simpler single-source SQL consistency at the cost of a larger SQL connection pool and slight queue waiting overhead.",
          },
          activeModuleIds: ["mod-queue-leveling"],
          leverValues: {
            "lever-idempotency": true,
            "lever-db-pool": 28,
            "lever-app-concurrency": 28,
            "lever-load-shedding": false,
          },
        },
        {
          id: "sol-06-cache-ratelimit",
          name: {
            vi: "Phương án B: Redis Inventory Cache + Edge Rate Limiter + Idempotency",
            en: "Solution B: Redis Inventory Cache + Edge Rate Limiter + Idempotency",
          },
          summary: {
            vi: "Kết hợp Redis Inventory Cache giảm tải SQL (chỉ cần pool 14), Edge Rate Limiter, Load Shedding và Idempotency Key để giữ p95 cực thấp.",
            en: "Pairs Redis Inventory Cache (requiring only a 14-slot SQL pool) with Edge Rate Limiting, Gateway Load Shedding, and Idempotency Keys.",
          },
          tradeOffAnalysis: {
            vi: "Giảm mạnh độ trễ p95 và tải đánh vào SQL DB, nhưng phải vận hành thêm Redis Cache và chấp nhận từ chối sớm một phần tải vượt biên.",
            en: "Delivers lower p95 latency and much lighter SQL load while adding Redis reconciliation complexity and edge rate-limit rejections.",
          },
          activeModuleIds: ["mod-inventory-cache", "mod-edge-rate-limiter"],
          leverValues: {
            "lever-idempotency": true,
            "lever-db-pool": 14,
            "lever-app-concurrency": 24,
            "lever-load-shedding": true,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Chống bán quá tồn kho và thanh toán kép luôn cần Idempotency Key làm nền tảng bất biến. Để bảo vệ SQL DB trước đợt burst 5x, đội ngũ có thể chọn san phẳng tải bằng hàng đợi (Queue Leveling — đơn giản hóa đồng bộ dữ liệu) hoặc đặt bộ nhớ đệm tồn kho + giới hạn tốc độ ở biên (Redis Cache + Rate Limiter — tối ưu độ trễ và tải DB).",
        en: "Idempotency Keys are non-negotiable whenever retries exist on checkout paths. To protect the SQL database from 5x bursts, teams trade off between Queue-Based Load Leveling (simpler single-source consistency) and Redis Caching + Edge Rate Limiting (lower latency and lighter DB pool requirements).",
      },
    },
    quiz: [
      {
        id: "q6-1",
        question: {
          vi: "Điều gì xảy ra nếu bật Retry tự động khi gọi cổng thanh toán PSP mà KHÔNG bật Idempotency Key?",
          en: "What happens when automatic retries are enabled against a flaky Payment PSP WITHOUT an Idempotency Key?",
        },
        conceptTag: "idempotency",
        options: [
          {
            id: "a",
            text: {
              vi: "Nếu lần gọi đầu đã ghi nhận bên PSP nhưng gói ACK bị mất/timeout, lần thử lại sẽ tạo ra tác dụng phụ trùng lặp (trừ tiền hai lần).",
              en: "If the first attempt succeeded at the PSP before an ACK timeout, retries trigger duplicate side effects (double-charging).",
            },
          },
          {
            id: "b",
            text: {
              vi: "PSP tự động hoàn tiền ngay lập tức mà không cần mã giao dịch.",
              en: "The PSP automatically refunds duplicates without any transaction key.",
            },
            whyWrong: {
              vi: "Không có khóa lũy đẳng do caller truyền vào, PSP không thể phân biệt hai request giống nhau là retry hay hai đơn mua mới.",
              en: "Without a client-supplied idempotency key, the PSP cannot distinguish a retry from a second purchase.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tốc độ ghi vào SQL DB tăng gấp đôi.",
              en: "SQL database write throughput doubles.",
            },
            whyWrong: {
              vi: "Retry thừa thực chất làm tăng tải và gây tắc nghẽn nặng hơn.",
              en: "Extra retries amplify write load and worsen contention.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Trong hệ thống phân tán, timeout không đồng nghĩa giao dịch thất bại; Idempotency Key đảm bảo thực thi nhiều lần chỉ tạo ra đúng một kết quả.",
          en: "In distributed systems, timeouts are ambiguous; Idempotency Keys ensure at-least-once retries produce at-most-once financial side effects.",
        },
      },
      {
        id: "q6-2",
        question: {
          vi: "Vì sao câu lệnh SQL `SELECT * FROM inventory WHERE sku_id = 1 FOR UPDATE` thường làm sập hệ thống trong Flash Sale?",
          en: "Why does `SELECT * FROM inventory WHERE sku_id = 1 FOR UPDATE` commonly collapse Flash Sale databases?",
        },
        conceptTag: "lock-contention",
        options: [
          {
            id: "a",
            text: {
              vi: "Nó tuần tự hóa mọi transaction tranh chấp khóa bi quan trên cùng 1 dòng SKU nóng, làm cạn kiệt connection pool của toàn bộ cụm DB.",
              en: "It serializes thousands of concurrent transactions onto one hot-row pessimistic lock, exhausting the entire DB connection pool.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì SQL không hỗ trợ số nguyên dương.",
              en: "Because SQL does not support positive integers.",
            },
            whyWrong: {
              vi: "Vấn đề nằm ở tranh chấp khóa đồng thời (lock contention), không phải kiểu dữ liệu.",
              en: "The bottleneck is lock contention under concurrency, not numeric types.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì khóa bi quan xóa bảng dữ liệu khi bị timeout.",
              en: "Because pessimistic locks drop the table on timeout.",
            },
            whyWrong: {
              vi: "Lock timeout hủy transaction đang chờ chứ không xóa bảng.",
              en: "Lock timeouts abort waiting transactions rather than dropping tables.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Khóa bi quan trên 1 dòng nóng biến năng lực song song của DB thành xử lý tuần tự, giữ kết nối treo cho tới khi pool cạn sạch.",
          en: "Pessimistic row locking serializes concurrent checkouts on a hot SKU, pinning connections until the entire pool stalls.",
        },
      },
      {
        id: "q6-3",
        question: {
          vi: "Fencing Token giải quyết rủi ro nào khi sử dụng khóa phân tán (Distributed Lock) trong quy trình trừ kho?",
          en: "What distributed locking hazard do Fencing Tokens solve during inventory reservation?",
        },
        conceptTag: "fencing-tokens",
        options: [
          {
            id: "a",
            text: {
              vi: "Ngăn một worker cũ (tạm dừng do GC khiến lease khóa hết hạn) ghi đè dữ liệu lên worker mới đã nhận khóa sau đó.",
              en: "Prevents a stalled worker (whose lock lease expired during a GC pause) from overwriting data after a newer worker acquired the lock.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Thay thế hoàn toàn TLS trên API Gateway.",
              en: "Replaces TLS encryption on the API Gateway.",
            },
            whyWrong: {
              vi: "Fencing token là số thứ tự logic bảo vệ tính đúng đắn lưu trữ, không phải mật mã mạng.",
              en: "Fencing tokens are monotonic concurrency versions, not network transport encryption.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tăng thời gian TTL của CDN lên vô hạn.",
              en: "Extends CDN TTL to infinity.",
            },
            whyWrong: {
              vi: "Fencing token không liên quan tới cấu hình TTL của CDN.",
              en: "Fencing tokens are unrelated to CDN cache expiration.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Kho lưu trữ từ chối mọi thao tác mang token nhỏ hơn phiên bản mới nhất đã ghi nhận, đảm bảo an toàn ngay cả khi có pause mạng/GC.",
          en: "Storage rejects any write carrying an older fencing token than the highest seen token, preventing stale-lock corruption.",
        },
      },
      {
        id: "q6-4",
        question: {
          vi: "Đâu là đánh đổi chính giữa Queue-Based Load Leveling (Virtual Waiting Room) và Redis Atomic Stock Cache?",
          en: "What is the key architectural trade-off between Queue-Based Load Leveling and Redis Atomic Stock Caching?",
        },
        conceptTag: "load-leveling-vs-cache",
        options: [
          {
            id: "a",
            text: {
              vi: "Queue Leveling giữ SQL là nguồn sự thật duy nhất nhưng thêm độ trễ xếp hàng; Redis Cache trả kết quả giữ chỗ cực nhanh nhưng đòi hỏi đồng bộ/đối soát hai tầng.",
              en: "Queue Leveling keeps SQL as the single source of truth at the cost of queue wait; Redis Caching gives ultra-fast checks but requires cross-store stock reconciliation.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Queue Leveling không cần DB còn Redis Cache không cần mạng.",
              en: "Queue Leveling requires no DB while Redis Cache requires no network.",
            },
            whyWrong: {
              vi: "Cả hai vẫn cần DB bền vững cho đơn hàng cuối cùng và giao tiếp qua mạng.",
              en: "Both rely on durable order storage and networked service hops.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Cả hai đều cấm sử dụng Idempotency Key.",
              en: "Both forbid the use of Idempotency Keys.",
            },
            whyWrong: {
              vi: "Idempotency Key vẫn bắt buộc trong cả hai kiến trúc.",
              en: "Idempotency Keys remain essential in both designs.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Queue Leveling ưu tiên sự đơn giản về nhất quán dữ liệu và công bằng FIFO; Redis Cache ưu tiên thông lượng giữ chỗ tức thời và giảm tải đọc/kiểm tra xuống SQL.",
          en: "Queue Leveling favors single-source consistency and FIFO fairness, whereas Redis Caching optimizes instant stock responsiveness and DB offload.",
        },
      },
      {
        id: "q6-5",
        question: {
          vi: "Lợi ích của việc đặt Rate Limiter + Load Shedding ở tầng biên trước khi request tới Order Service trong Flash Sale là gì?",
          en: "What is the benefit of placing Rate Limiting and Load Shedding at the edge ahead of the Order Service during a Flash Sale?",
        },
        conceptTag: "backpressure-load-shedding",
        options: [
          {
            id: "a",
            text: {
              vi: "Từ chối nhanh (fail-fast) phần lưu lượng vượt quá năng lực xử lý của lõi, giữ cho các request được chấp nhận hoàn tất với độ trễ thấp thay vì sập toàn bộ.",
              en: "Fails fast on excess load so admitted requests complete quickly instead of letting the entire backend collapse under queue bloat.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Tăng gấp đôi số lượng hàng tồn kho thực tế trong kho.",
              en: "Doubles the physical inventory available in the warehouse.",
            },
            whyWrong: {
              vi: "Điều tiết lưu lượng không làm thay đổi số lượng hàng hóa thực tế.",
              en: "Traffic shaping protects infrastructure; it does not alter physical stock.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Giúp cổng thanh toán ngoài không bao giờ trả lỗi 5xx.",
              en: "Guarantees the third-party PSP never returns 5xx errors.",
            },
            whyWrong: {
              vi: "Lỗi từ nhà cung cấp ngoài vẫn có thể xảy ra nên vẫn cần Idempotency và Circuit Breaker.",
              en: "External PSPs can still fail independently, requiring Idempotency and Circuit Breakers.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Goodput (thông lượng thành công hữu ích) sẽ sụp đổ nếu hàng đợi phình quá thời gian timeout; xả tải sớm ở biên bảo vệ goodput cho các giao dịch hợp lệ.",
          en: "Goodput collapses once queues exceed client timeouts; shedding excess load at the edge preserves fast, successful checkouts for admitted shoppers.",
        },
      },
    ],
    references: [
      {
        id: "ref-06-stripe-idem",
        title: "Designing Robust and Predictable APIs with Idempotency",
        source: "Stripe Engineering Blog",
        url: "https://stripe.com/blog/idempotency",
        kind: "documentation",
        note: {
          vi: "Cách triển khai Idempotency Key và xử lý trạng thái phục hồi khi xảy ra lỗi nửa chừng trong thanh toán.",
          en: "Practical patterns for Idempotency Keys and atomic recovery points in payment checkout flows.",
        },
      },
      {
        id: "ref-06-kleppmann-locks",
        title: "How to Do Distributed Locking (Fencing Tokens)",
        source: "Martin Kleppmann",
        url: "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html",
        kind: "documentation",
        note: {
          vi: "Phân tích chuẩn mực về lý do khóa phân tán cần Fencing Token khi đối mặt với GC pause hoặc độ trễ mạng.",
          en: "Canonical analysis explaining why distributed locks require monotonic Fencing Tokens for safety.",
        },
      },
      {
        id: "ref-06-azure-leveling",
        title: "Queue-Based Load Leveling Pattern",
        source: "Microsoft Azure Architecture Center",
        url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling",
        kind: "documentation",
        note: {
          vi: "Mẫu hàng đợi san phẳng tải giúp bảo vệ dịch vụ đích (DB/API) trước các đợt đột biến lưu lượng.",
          en: "Architectural blueprint for using queues as a shock absorber between sudden spikes and steady-state workers.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Trong DES, Idempotency Key được mô hình hóa trên Order Checkout Service (`idempotencyEnabled`) và kích hoạt khi cổng thanh toán ngoài lỗi khiến caller thử lại.",
          en: "Inside DES, Idempotency Keys are tracked on the Order Checkout Service (`idempotencyEnabled`) and exercised when external PSP failures trigger retries.",
        },
        {
          vi: "Cạnh tranh khóa tồn kho được trừu tượng hóa qua giới hạn connection pool, tỷ lệ ghi (writeRatio) và độ trễ ghi (writeLatencyMs) của SQL Database.",
          en: "Inventory lock contention is abstracted via SQL Database connectionPoolSize, writeRatio, and writeLatencyMs rather than row-level deadlock graphs.",
        },
        {
          vi: "Tỷ lệ lỗi 18% ở cổng thanh toán sử dụng lấy mẫu xác suất tất định theo PRNG seed của thử thách.",
          en: "The 18% external payment failure rate uses deterministic PRNG sampling seeded by the challenge configuration.",
        },
      ],
      limitations: [
        {
          vi: "Không mô phỏng chi tiết tập lệnh Redis Lua atomic DECRBY hay quy trình cron hoàn trả tồn kho hết hạn sau 10 phút.",
          en: "Does not execute actual Redis Lua DECRBY scripts or 10-minute reservation expiration cron sweeps.",
        },
        {
          vi: "Chưa mô phỏng cơ chế chống bot (CAPTCHA, fingerprinting trình duyệt) và xác thực 3-D Secure trên cổng thanh toán.",
          en: "Anti-bot CAPTCHA challenges and multi-step 3-D Secure payment redirects are omitted.",
        },
        {
          vi: "Số liệu lỗi và tải DB là giá trị mô phỏng phục vụ giáo dục để minh họa đánh đổi kiến trúc.",
          en: "Error rates and DB load ratios are synthetic educational telemetry designed to highlight architectural trade-offs.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ mục đích giáo dục trên SystemVerse, KHÔNG phải tuyên bố hay mô tả triển khai nội bộ của bất kỳ công ty cụ thể nào.",
        en: "This is an educational reference architecture created for SystemVerse learning simulations and is NOT a claim about the internal implementation of any named company.",
      },
    },
  },
];
