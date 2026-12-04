import {
  CASE_STUDY_SCHEMA_VERSION,
  type CaseStudyDefinition,
} from "@/content/schemas/caseStudy";

export const CASE_STUDIES_BATCH_03: ReadonlyArray<CaseStudyDefinition> = [
  // =========================================================================
  // CASE STUDY #7: FOOD DELIVERY PLATFORM
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-07-food-delivery-platform",
    number: 7,
    slug: "food-delivery-platform",
    category: "geo-logistics",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    title: {
      vi: "Nền tảng Giao đồ ăn (Food Delivery Platform)",
      en: "Food Delivery Platform",
    },
    subtitle: {
      vi: "Đọc thực đơn nhà hàng, máy trạng thái đơn hàng, thu nhận GPS tài xế và giảm tải đỉnh giờ ăn tối",
      en: "Restaurant menu reads, order state machines, courier GPS ingestion, and dinner-peak spike mitigation",
    },
    summary: {
      vi: "Thiết kế kiến trúc tham chiếu cho nền tảng giao đồ ăn phục vụ hàng trăm nghìn đơn giờ cao điểm: tách luồng đọc thực đơn nặng qua Redis Cache & Read Replica, quản lý vòng đời đơn hàng nhất quán bằng State Machine và Outbox, đồng thời đệm luồng cập nhật GPS tài xế qua Message Broker.",
      en: "Reference architecture for a food delivery platform serving dinner-peak order spikes: offloading heavy menu reads via Redis Cache and Read Replicas, enforcing a consistent order state machine with transactional outbox, and buffering high-frequency courier GPS telemetry through a message broker.",
    },
    tags: [
      "food-delivery",
      "geo-logistics",
      "cache-aside",
      "state-machine",
      "gps-ingestion",
      "dinner-peak",
    ],
    relatedLessonSlugs: [
      "api-gateway",
      "read-replicas",
      "cache-aside",
      "message-queue-fundamentals",
      "monolith-vs-microservices",
    ],
    defaultSeed: 7007,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 95,
      burstRps: 210,
      burstEveryMs: 1400,
      burstDurationMs: 650,
      requestTimeoutMs: 3500,
    },
    problemStatement: {
      vi: "Một nền tảng giao đồ ăn kết nối ba nhóm tác nhân theo thời gian thực: thực khách duyệt thực đơn và đặt món, nhà hàng xác nhận/chuẩn bị đơn, và tài xế phát tọa độ GPS liên tục để điều phối giao hàng. Đặc thù nghiệp vụ nằm ở sự lệch pha lưu lượng cực đoan vào khung giờ trưa (11:30–13:00) và giờ ăn tối (18:00–20:00), khi lượt duyệt thực đơn tăng gấp 3–4 lần đồng thời hàng loạt đơn hàng chuyển trạng thái liên tục. Nếu toàn bộ truy vấn thực đơn, tạo đơn và cập nhật vị trí tài xế cùng đánh thẳng vào một Primary SQL Database, connection pool sẽ nhanh chóng cạn kiệt và kéo theo timeout dây chuyền.",
      en: "A food delivery platform coordinates three real-time actors: diners browsing restaurant menus and placing orders, merchants accepting and preparing meals, and couriers streaming GPS telemetry for dispatch and live tracking. Traffic exhibits sharp lunch (11:30–13:00) and dinner (18:00–20:00) spikes where menu reads surge 3–4x alongside dense order state transitions. Routing uncached menu reads, transactional order writes, and courier GPS updates into a single Primary SQL Database exhausts its connection pool and causes cascading timeouts.",
    },
    functionalRequirements: [
      {
        vi: "Tìm kiếm và xem thực đơn nhà hàng theo bán kính địa lý với danh mục món, giá và trạng thái còn hàng.",
        en: "Discover nearby restaurants and read menus with item pricing, modifiers, and availability status.",
      },
      {
        vi: "Tạo đơn hàng và điều chuyển máy trạng thái (CREATED -> MERCHANT_ACCEPTED -> PREPARING -> PICKED_UP -> DELIVERED / CANCELLED) có kiểm tra chuyển trạng thái hợp lệ.",
        en: "Place orders and advance a deterministic order state machine (CREATED -> MERCHANT_ACCEPTED -> PREPARING -> PICKED_UP -> DELIVERED / CANCELLED) with guarded transitions.",
      },
      {
        vi: "Tiếp nhận tọa độ GPS định kỳ từ ứng dụng tài xế (mỗi 3–5 giây) để gán đơn tối ưu và phát trạng thái trực tiếp cho khách hàng.",
        en: "Ingest periodic courier GPS pings (every 3–5 seconds) for dispatch matching and live customer ETA tracking.",
      },
      {
        vi: "Phát thông báo đẩy bất đồng bộ tới nhà hàng, tài xế và khách hàng khi đơn chuyển trạng thái hoặc quá hạn xác nhận.",
        en: "Emit asynchronous notifications to merchants, couriers, and diners upon order transitions or acceptance timeouts.",
      },
      {
        vi: "Đảm bảo tính lũy đẳng (idempotency) khi thực khách bấm thanh toán/đặt đơn nhiều lần trong lúc mạng di động chập chờn.",
        en: "Guarantee idempotent order placement so flaky mobile retries never create duplicate orders or double charges.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ trễ p95 đọc thực đơn < 80 ms ngay cả trong các đợt tăng tải đột biến giờ ăn tối.",
        en: "Menu read p95 latency < 80 ms even during sharp dinner-peak traffic bursts.",
      },
      {
        vi: "Độ khả dụng >= 99.95% cho luồng đặt đơn cốt lõi; sự cố ở hệ thống thông báo hoặc analytics không được làm sập quy trình checkout.",
        en: ">= 99.95% availability for core checkout and order tracking; notification or analytics degradation must never block order placement.",
      },
      {
        vi: "Tính nhất quán mạnh (strong consistency) cho chuyển trạng thái đơn hàng và thanh toán; chấp nhận eventual consistency ngắn hạn cho vị trí GPS trên bản đồ.",
        en: "Strong consistency for order state transitions and payment capture; short-lived eventual consistency is acceptable for courier map coordinates.",
      },
      {
        vi: "Hệ thống hấp thụ được xung lưu lượng gấp 2–3 lần bình thường mà không gây tràn hàng đợi hoặc sập Primary DB.",
        en: "Absorb 2–3x dinner-peak traffic bursts without unbounded queue growth or Primary DB saturation.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-dau",
        metric: { vi: "Người dùng hoạt động hàng ngày (DAU)", en: "Daily Active Users (DAU)" },
        value: "1.5M diners, 45K merchants, 80K couriers",
        rationale: {
          vi: "Quy mô tham chiếu của một nền tảng giao đồ ăn cấp đô thị lớn.",
          en: "Reference metropolitan-scale food delivery marketplace footprint.",
        },
      },
      {
        id: "ta-read-write",
        metric: { vi: "Tỷ lệ Đọc / Ghi tổng thể", en: "Aggregate Read / Write Ratio" },
        value: "18 : 1 (menu & tracking vs order writes)",
        rationale: {
          vi: "Thực khách xem nhiều quán và thực đơn trước khi chốt một đơn hàng.",
          en: "Diners browse multiple restaurants and menus before placing a single order.",
        },
      },
      {
        id: "ta-dinner-peak",
        metric: { vi: "Hệ số đỉnh giờ ăn tối (Dinner-Peak Factor)", en: "Dinner-Peak Burst Factor" },
        value: "2.2x – 3.5x baseline RPS",
        rationale: {
          vi: "Lưu lượng tập trung dày đặc từ 18:00 đến 19:30 tạo các xung request ngắn nhưng rất gắt.",
          en: "Concentrated ordering between 18:00 and 19:30 creates sharp short-window traffic spikes.",
        },
      },
      {
        id: "ta-gps-cadence",
        metric: { vi: "Tần suất gửi GPS của tài xế", en: "Courier GPS Ping Cadence" },
        value: "1 ping / 4 sec per active courier",
        rationale: {
          vi: "30K tài xế đang trực tuyến tạo dòng ghi tọa độ liên tục không cần lưu toàn bộ vào SQL giao dịch.",
          en: "30K concurrently online couriers emit continuous coordinate writes unsuitable for transactional SQL.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "cap-menu-qps",
        category: "qps",
        label: { vi: "QPS đọc thực đơn giờ cao điểm", en: "Peak Menu Read QPS" },
        formula: "1,500,000 * 6 views / 86,400s * 3.5 peak",
        result: "~365 QPS (burst ~1,200 QPS)",
        note: {
          vi: "Phần lớn là khóa lặp lại theo quán phổ biến — rất phù hợp cho Redis Cache-Aside và Read Replica.",
          en: "Highly skewed toward popular restaurants — ideal for Redis Cache-Aside and Read Replicas.",
        },
      },
      {
        id: "cap-order-qps",
        category: "qps",
        label: { vi: "QPS tạo & cập nhật đơn hàng", en: "Order Write & Transition QPS" },
        formula: "400,000 orders/day * 6 state changes / 86,400s * 3.5",
        result: "~97 writes/sec at peak",
        note: {
          vi: "Ít hơn lượt đọc nhưng đòi hỏi transaction ACID và khóa trạng thái nhất quán.",
          en: "Lower volume than menu reads, but each write requires ACID state-transition checks.",
        },
      },
      {
        id: "cap-gps-qps",
        category: "qps",
        label: { vi: "Lưu lượng tiếp nhận GPS tài xế", en: "Courier GPS Ingestion Rate" },
        formula: "30,000 active couriers / 4s",
        result: "~7,500 pings/sec",
        note: {
          vi: "Cần tách khỏi Primary SQL DB, ghi vào Redis Geo / Broker để tránh làm nghẽn đơn hàng.",
          en: "Must be decoupled from Primary SQL DB via Redis Geo and a partitioned Message Broker.",
        },
      },
      {
        id: "cap-cache-mem",
        category: "memory",
        label: { vi: "RAM cho Menu & Geo Redis Cache", en: "Menu & Geo Redis Memory" },
        formula: "45K restaurants * 35 KB menu + 80K couriers * 128 B",
        result: "~1.6 GB hot working set",
        note: {
          vi: "Dễ dàng nằm trọn trong một cụm Redis nhỏ với tỷ lệ hit > 90% cho thực đơn.",
          en: "Fits comfortably inside a compact Redis cluster with > 90% menu cache hit rate.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-menu",
        method: "GET",
        path: "/v1/restaurants/{restaurantId}/menu",
        summary: {
          vi: "Lấy thực đơn chi tiết của nhà hàng (ưu tiên phục vụ từ Redis Cache-Aside).",
          en: "Fetch detailed restaurant menu (served primarily from Redis Cache-Aside).",
        },
        requestSummary: "Path: restaurantId; Query: locale, lat, lng; Header: If-None-Match",
        responseSummary: "200 OK { menuVersion, categories[], items[], etaMinutes } (ETag cached)",
        idempotencyOrAuthNote: {
          vi: "Endpoint công khai có Rate Limit theo IP/User và hỗ trợ ETag để giảm tải băng thông.",
          en: "Public read endpoint protected by per-IP/user rate limits and ETag conditional caching.",
        },
      },
      {
        id: "api-create-order",
        method: "POST",
        path: "/v1/orders",
        summary: {
          vi: "Tạo đơn hàng mới với khóa Idempotency và khởi tạo máy trạng thái ở CREATED.",
          en: "Create a new order with an Idempotency-Key and initialize state to CREATED.",
        },
        requestSummary: "Header: Idempotency-Key; Body: { restaurantId, items[], deliveryAddress, paymentMethodId }",
        responseSummary: "201 Created { orderId, status: 'CREATED', totalCents, estimatedDeliveryAt }",
        idempotencyOrAuthNote: {
          vi: "Bắt buộc JWT xác thực và Idempotency-Key nhằm chống tạo trùng đơn khi client retry.",
          en: "Requires authenticated JWT and Idempotency-Key to prevent duplicate orders on mobile retries.",
        },
      },
      {
        id: "api-order-transition",
        method: "PATCH",
        path: "/v1/orders/{orderId}/status",
        summary: {
          vi: "Chuyển trạng thái đơn hàng có kiểm tra điều kiện hợp lệ và phiên bản lạc quan (version).",
          en: "Advance order state with guarded transition rules and optimistic version check.",
        },
        requestSummary: "Body: { targetStatus, expectedVersion, actorRole, reason? }",
        responseSummary: "200 OK { orderId, status, version, updatedAt } | 409 Conflict",
        idempotencyOrAuthNote: {
          vi: "Kiểm tra RBAC (chỉ Merchant mới chuyển PREPARING, chỉ Courier mới chuyển PICKED_UP).",
          en: "Enforces role-based authorization and optimistic locking (expectedVersion) against race conditions.",
        },
      },
      {
        id: "api-gps-ping",
        method: "POST",
        path: "/v1/couriers/me/location",
        summary: {
          vi: "Đẩy tọa độ GPS hiện tại của tài xế vào luồng bất đồng bộ cho điều phối và theo dõi.",
          en: "Publish courier live GPS coordinates into the async dispatch and tracking pipeline.",
        },
        requestSummary: "Body: { lat, lng, heading, speedMps, recordedAtMs }",
        responseSummary: "202 Accepted { nextPingIntervalMs: 4000 }",
        idempotencyOrAuthNote: {
          vi: "Trả về 202 ngay sau khi đẩy vào Broker/Redis Geo; bỏ qua gói tin cũ hơn timestamp mới nhất.",
          en: "Returns 202 immediately after broker/Redis Geo ingest; discards out-of-order stale timestamps.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-orders",
        name: "orders",
        storageEngine: "PostgreSQL (Primary + Read Replica)",
        partitionOrIndexKey: "PK (order_id); Index (customer_id, created_at DESC); Index (restaurant_id, status)",
        fields: [
          { name: "order_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "restaurant_id", type: "UUID", constraint: "NOT NULL" },
          { name: "customer_id", type: "UUID", constraint: "NOT NULL" },
          { name: "courier_id", type: "UUID", constraint: "NULLABLE" },
          { name: "status", type: "VARCHAR(32)", constraint: "NOT NULL (State Machine)" },
          { name: "version", type: "BIGINT", constraint: "NOT NULL DEFAULT 1" },
          { name: "idempotency_key", type: "VARCHAR(128)", constraint: "UNIQUE NOT NULL" },
          { name: "total_cents", type: "INTEGER", constraint: "NOT NULL CHECK >= 0" },
        ],
        accessPattern: {
          vi: "Ghi giao dịch theo order_id với optimistic locking (WHERE version = ?); đọc lịch sử đơn của khách qua Read Replica.",
          en: "Transactional updates by order_id with optimistic version locking; order history queries routed to Read Replica.",
        },
      },
      {
        id: "dm-menus",
        name: "restaurant_menus",
        storageEngine: "PostgreSQL + Redis Cache-Aside",
        partitionOrIndexKey: "PK (restaurant_id); Redis Key menu:v1:{restaurant_id}",
        fields: [
          { name: "restaurant_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "menu_json", type: "JSONB", constraint: "NOT NULL" },
          { name: "menu_version", type: "INTEGER", constraint: "NOT NULL" },
          { name: "is_open", type: "BOOLEAN", constraint: "NOT NULL DEFAULT true" },
          { name: "updated_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Đọc tần suất cực cao theo restaurant_id từ Redis (TTL 60–300s, invalidate khi nhà hàng sửa món).",
          en: "Ultra-high read volume by restaurant_id served from Redis (TTL 60–300s, explicitly invalidated on menu edits).",
        },
      },
      {
        id: "dm-courier-geo",
        name: "courier_live_location",
        storageEngine: "Redis Geo (GEOADD) + Kafka/Broker Stream",
        partitionOrIndexKey: "Key geo:couriers:{city_id}; Stream partition by courier_id",
        fields: [
          { name: "courier_id", type: "STRING", constraint: "MEMBER KEY" },
          { name: "lat_lng", type: "GEOPOINT", constraint: "NOT NULL" },
          { name: "availability", type: "ENUM", constraint: "IDLE | BUSY | OFFLINE" },
          { name: "last_ping_ms", type: "INT64", constraint: "TTL 30s" },
        ],
        accessPattern: {
          vi: "Ghi đè liên tục theo courier_id và truy vấn bán kính (GEORADIUS) cho thuật toán gán đơn.",
          en: "High-frequency overwrites by courier_id paired with radius queries (GEORADIUS) for dispatch matching.",
        },
      },
    ],
    baselineArchitecture: {
      id: "cs07-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Khởi đầu (Monolith + Primary SQL đơn lẻ)",
        en: "Baseline (Single App + Single Primary SQL)",
      },
      summary: {
        vi: "Mọi yêu cầu xem thực đơn, đặt đơn và GPS đi qua API Gateway tới một App Server và một Primary SQL DB duy nhất.",
        en: "All menu reads, order writes, and GPS updates flow through an API Gateway into a single App Server and Primary SQL Database.",
      },
      architecturalHighlights: [
        {
          vi: "Đơn giản, triển khai nhanh, đảm bảo ACID trực tiếp tại một nơi cho máy trạng thái đơn hàng.",
          en: "Simple deployment footprint with direct ACID guarantees on a single relational database.",
        },
        {
          vi: "Không phải xử lý đồng bộ cache invalidation hay độ trễ replica lag.",
          en: "Zero cache invalidation or replication lag complexity during early MVP stage.",
        },
      ],
      tradeOffSummary: {
        vi: "Rất dễ nghẽn cổ chai tại Primary SQL DB trong xung lưu lượng giờ ăn tối vì đọc thực đơn chiếm dụng hết connection pool.",
        en: "Severely bottlenecks at the Primary SQL DB during dinner-peak bursts as heavy menu reads starve transactional writes.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs07-baseline",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Diners & Couriers",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 95,
              burstRps: 210,
              burstEveryMs: 1400,
              burstDurationMs: 650,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "gateway",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 34, y: 50 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 200,
              processingLatencyMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "app-monolith",
            kind: "app_server",
            label: "Delivery Monolith",
            position: { x: 58, y: 50 },
            config: {
              maxConcurrency: 12,
              maxQueueDepth: 120,
              processingLatencyMs: 18,
              latencyDistribution: "normal",
              latencyJitterMs: 5,
              strategy: "round_robin",
            },
          },
          {
            id: "sql-primary",
            kind: "sql_database",
            label: "Primary SQL DB",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 6,
              connectionPoolSize: 6,
              maxQueueDepth: 90,
              processingLatencyMs: 22,
              latencyDistribution: "normal",
              latencyJitterMs: 5,
              writeRatio: 0.25,
              writeLatencyMs: 36,
            },
          },
        ],
        connections: [
          { id: "e-c-gw", sourceId: "client", targetId: "gateway", baseLatencyMs: 8, protocol: "http" },
          { id: "e-gw-app", sourceId: "gateway", targetId: "app-monolith", baseLatencyMs: 3, protocol: "http" },
          { id: "e-app-db", sourceId: "app-monolith", targetId: "sql-primary", baseLatencyMs: 4, protocol: "sql" },
        ],
      },
    },
    scaledArchitecture: {
      id: "cs07-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng (Redis Cache + Read Replica + Async Dispatch Broker)",
        en: "Scaled (Menu Cache + Read Replica + Async Dispatch Broker)",
      },
      summary: {
        vi: "Tách tải đọc thực đơn vào Redis Cache & Read Replica, đồng thời đưa xử lý điều phối/GPS sang Message Broker + Worker để giữ Primary SQL thông thoáng cho giao dịch đơn hàng.",
        en: "Offloads menu reads to Redis Cache and a Read Replica while routing dispatch/GPS telemetry through a Message Broker and Worker pool so Primary SQL serves order transactions smoothly.",
      },
      architecturalHighlights: [
        {
          vi: "Redis Cache-Aside với Singleflight chặn bão truy vấn thực đơn khi hết hạn TTL đúng giờ cao điểm.",
          en: "Redis Cache-Aside with Singleflight prevents cache stampedes when popular restaurant menus expire at dinner peak.",
        },
        {
          vi: "Message Broker + Worker đệm các tác vụ thông báo và điều phối tài xế bất đồng bộ.",
          en: "Message Broker and Workers decouple courier dispatch matching and push notifications from synchronous checkout.",
        },
      ],
      tradeOffSummary: {
        vi: "Giảm mạnh p95 latency và tải Primary DB, đổi lại cần quản lý TTL invalidation khi quán đổi món và theo dõi replica lag.",
        en: "Slashes p95 latency and Primary DB load at the expense of menu cache invalidation logic and replica lag monitoring.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs07-scaled",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Diners & Couriers",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 95,
              burstRps: 210,
              burstEveryMs: 1400,
              burstDurationMs: 650,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "gateway",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 26, y: 50 },
            config: {
              maxConcurrency: 64,
              maxQueueDepth: 240,
              processingLatencyMs: 3,
              strategy: "round_robin",
              rateLimitEnabled: true,
              rateLimitStrategy: "token_bucket",
              rateLimitCapacity: 260,
              rateLimitRefillPerSec: 220,
            },
          },
          {
            id: "lb-app",
            kind: "load_balancer",
            label: "Service LB",
            position: { x: 40, y: 50 },
            config: {
              strategy: "least_connections",
              healthCheckEnabled: true,
              healthCheckIntervalMs: 300,
              unhealthyThreshold: 2,
              healthyThreshold: 2,
            },
          },
          {
            id: "svc-menu",
            kind: "microservice",
            label: "Menu Service",
            position: { x: 56, y: 24 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 140,
              processingLatencyMs: 8,
              strategy: "round_robin",
            },
          },
          {
            id: "svc-order",
            kind: "microservice",
            label: "Order & Dispatch Svc",
            position: { x: 56, y: 74 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 140,
              processingLatencyMs: 12,
              strategy: "round_robin",
              idempotencyEnabled: true,
            },
          },
          {
            id: "menu-cache",
            kind: "cache",
            label: "Menu Redis Cache",
            position: { x: 74, y: 20 },
            config: {
              hitRate: 0.9,
              hitLatencyMs: 2,
              missLatencyMs: 8,
              capacity: 96,
              ttlMs: 10000,
              evictionPolicy: "lru",
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              keySpaceSize: 32,
              missTargetNodeId: "sql-replica",
            },
          },
          {
            id: "sql-replica",
            kind: "database_replica",
            label: "SQL Read Replica",
            position: { x: 88, y: 34 },
            config: {
              maxConcurrency: 16,
              connectionPoolSize: 16,
              maxQueueDepth: 120,
              processingLatencyMs: 9,
              replicaLagMs: 120,
              isTerminal: true,
            },
          },
          {
            id: "sql-primary",
            kind: "sql_database",
            label: "Order Primary SQL",
            position: { x: 88, y: 60 },
            config: {
              maxConcurrency: 14,
              connectionPoolSize: 14,
              maxQueueDepth: 100,
              processingLatencyMs: 12,
              writeRatio: 0.45,
              writeLatencyMs: 20,
            },
          },
          {
            id: "dispatch-broker",
            kind: "message_broker",
            label: "Dispatch Broker",
            position: { x: 72, y: 84 },
            config: {
              maxConcurrency: 32,
              maxQueueDepth: 400,
              processingLatencyMs: 4,
              partitionCount: 6,
              consumerCount: 4,
              dlqEnabled: true,
              strategy: "round_robin",
            },
          },
          {
            id: "courier-worker",
            kind: "worker",
            label: "Dispatch & GPS Worker",
            position: { x: 88, y: 84 },
            config: {
              maxConcurrency: 18,
              maxQueueDepth: 140,
              processingLatencyMs: 14,
            },
          },
        ],
        connections: [
          { id: "e-c-gw", sourceId: "client", targetId: "gateway", baseLatencyMs: 8, protocol: "http" },
          { id: "e-gw-lb", sourceId: "gateway", targetId: "lb-app", baseLatencyMs: 2, protocol: "http" },
          { id: "e-lb-menu", sourceId: "lb-app", targetId: "svc-menu", baseLatencyMs: 2, protocol: "grpc" },
          { id: "e-lb-order", sourceId: "lb-app", targetId: "svc-order", baseLatencyMs: 2, protocol: "grpc" },
          { id: "e-menu-cache", sourceId: "svc-menu", targetId: "menu-cache", baseLatencyMs: 2, protocol: "cache" },
          { id: "e-cache-rep", sourceId: "menu-cache", targetId: "sql-replica", baseLatencyMs: 3, protocol: "sql" },
          { id: "e-order-db", sourceId: "svc-order", targetId: "sql-primary", baseLatencyMs: 3, protocol: "sql" },
          { id: "e-order-mq", sourceId: "svc-order", targetId: "dispatch-broker", baseLatencyMs: 2, protocol: "amqp" },
          { id: "e-mq-wrk", sourceId: "dispatch-broker", targetId: "courier-worker", baseLatencyMs: 2, protocol: "amqp" },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "cs07-alt-cqrs-nosql",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Modular Monolith + NoSQL Menu Store + Write-Through Cache",
          en: "Alternative: Modular Monolith + NoSQL Catalog + Write-Through Cache",
        },
        summary: {
          vi: "Giữ tầng compute gọn nhẹ bằng Modular Monolith nhân bản ngang sau LB, dùng NoSQL chuyên biệt cho thực đơn & vị trí thay vì tách nhiều microservice sớm.",
          en: "Keeps compute lean with horizontally scaled Modular Monolith nodes behind an LB while delegating menu catalogs to a fast NoSQL store and Write-Through cache.",
        },
        architecturalHighlights: [
          {
            vi: "Tránh chi phí vận hành RPC và service mesh của microservices ở quy mô vừa.",
            en: "Avoids cross-service RPC overhead and distributed deployment sprawl at medium scale.",
          },
          {
            vi: "Write-Through cache tự động cập nhật ngay khi nhà hàng chỉnh giá/hết món.",
            en: "Write-Through caching keeps merchant menu updates consistent without manual invalidation hooks.",
          },
        ],
        tradeOffSummary: {
          vi: "Triển khai đơn giản hơn microservice nhưng giới hạn khả năng scale độc lập từng miền nghiệp vụ khi đội ngũ phình to.",
          en: "Simpler operations than microservices, though independent per-domain scaling and release isolation remain coarser.",
        },
        document: {
          schemaVersion: 2,
          presetKey: "cs07-alt-modular",
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Diners & Couriers",
              position: { x: 10, y: 50 },
              config: {
                arrivalKind: "burst",
                rps: 95,
                burstRps: 210,
                burstEveryMs: 1400,
                burstDurationMs: 650,
                requestTimeoutMs: 3500,
              },
            },
            {
              id: "lb",
              kind: "load_balancer",
              label: "Edge Load Balancer",
              position: { x: 28, y: 50 },
              config: { strategy: "least_connections", healthCheckEnabled: true },
            },
            {
              id: "app-1",
              kind: "app_server",
              label: "Modular Monolith A",
              position: { x: 48, y: 32 },
              config: { maxConcurrency: 20, maxQueueDepth: 120, processingLatencyMs: 12, strategy: "round_robin" },
            },
            {
              id: "app-2",
              kind: "app_server",
              label: "Modular Monolith B",
              position: { x: 48, y: 68 },
              config: { maxConcurrency: 20, maxQueueDepth: 120, processingLatencyMs: 12, strategy: "round_robin" },
            },
            {
              id: "menu-cache",
              kind: "cache",
              label: "Write-Through Cache",
              position: { x: 70, y: 26 },
              config: {
                hitRate: 0.88,
                hitLatencyMs: 2,
                missLatencyMs: 10,
                capacity: 96,
                ttlMs: 12000,
                evictionPolicy: "lru",
                writePolicy: "write_through",
                keySpaceSize: 32,
                missTargetNodeId: "nosql-menu",
              },
            },
            {
              id: "nosql-menu",
              kind: "nosql_database",
              label: "NoSQL Menu & Geo",
              position: { x: 88, y: 26 },
              config: { maxConcurrency: 28, connectionPoolSize: 28, processingLatencyMs: 7, writeRatio: 0.2 },
            },
            {
              id: "sql-primary",
              kind: "sql_database",
              label: "Order SQL Primary",
              position: { x: 78, y: 72 },
              config: { maxConcurrency: 16, connectionPoolSize: 16, processingLatencyMs: 12, writeRatio: 0.4, writeLatencyMs: 20 },
            },
          ],
          connections: [
            { id: "e-c-lb", sourceId: "client", targetId: "lb", baseLatencyMs: 8, protocol: "http" },
            { id: "e-lb-a1", sourceId: "lb", targetId: "app-1", baseLatencyMs: 3, protocol: "http" },
            { id: "e-lb-a2", sourceId: "lb", targetId: "app-2", baseLatencyMs: 3, protocol: "http" },
            { id: "e-a1-cache", sourceId: "app-1", targetId: "menu-cache", baseLatencyMs: 2, protocol: "cache" },
            { id: "e-a1-sql", sourceId: "app-1", targetId: "sql-primary", baseLatencyMs: 3, protocol: "sql" },
            { id: "e-a2-cache", sourceId: "app-2", targetId: "menu-cache", baseLatencyMs: 2, protocol: "cache" },
            { id: "e-a2-sql", sourceId: "app-2", targetId: "sql-primary", baseLatencyMs: 3, protocol: "sql" },
            { id: "e-cache-nosql", sourceId: "menu-cache", targetId: "nosql-menu", baseLatencyMs: 3, protocol: "tcp" },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-menu-db",
        component: { vi: "Primary SQL DB khi đọc thực đơn", en: "Primary SQL DB on Menu Reads" },
        symptom: {
          vi: "Độ trễ p95 vọt lên hàng trăm mili-giây và hàng đợi SQL tăng đột biến vào các đợt xung 18:00–19:30.",
          en: "p95 latency surges into hundreds of milliseconds and SQL queue depth balloons during 18:00–19:30 bursts.",
        },
        rootCause: {
          vi: "Các truy vấn JOIN danh mục thực đơn lặp lại chiếm hết connection pool hữu hạn của Primary DB, chèn ép cả giao dịch đặt đơn.",
          en: "Repetitive menu JOIN queries monopolize the bounded Primary DB connection pool, starving transactional order writes.",
        },
        mitigation: {
          vi: "Đặt Redis Cache-Aside với Singleflight phía trước và chuyển phần miss đọc sang Read Replica.",
          en: "Introduce Redis Cache-Aside with Singleflight in front and route cache-miss reads to a dedicated Read Replica.",
        },
      },
      {
        id: "bn-gps-storm",
        component: { vi: "Cập nhật vị trí GPS tài xế", en: "Courier GPS Write Amplification" },
        symptom: {
          vi: "IOPS ghi tăng cao liên tục ngay cả khi lượng đơn đặt mới chưa đạt đỉnh.",
          en: "Database write IOPS stays saturated even when new order checkout volume is moderate.",
        },
        rootCause: {
          vi: "Cập nhật tọa độ mỗi 4 giây cho hàng chục nghìn tài xế bằng câu lệnh SQL UPDATE gây khóa index và WAL bloat.",
          en: "Executing transactional SQL UPDATE statements every 4 seconds for tens of thousands of couriers causes index contention and WAL bloat.",
        },
        mitigation: {
          vi: "Lưu tọa độ nóng trong Redis Geo (in-memory) và đẩy sự kiện hành trình qua Message Broker để gom lô lưu kho lạnh.",
          en: "Store hot coordinates in Redis Geo and stream telemetry through a Message Broker for batched cold archival.",
        },
      },
      {
        id: "bn-hot-merchant",
        component: { vi: "Nhà hàng nổi tiếng (Hot Key / Flash Promo)", en: "Hot Restaurant / Flash Promo Stampede" },
        symptom: {
          vi: "Khi mã giảm giá giờ vàng mở ra hoặc TTL thực đơn hết hạn, hàng trăm request miss đồng thời đánh sập replica.",
          en: "When a flash promo opens or a popular menu TTL expires, concurrent cache misses overwhelm the origin replica.",
        },
        rootCause: {
          vi: "Thiếu cơ chế gộp request trùng khóa (Singleflight) và TTL jitter.",
          en: "Absence of request coalescing (Singleflight) and randomized TTL jitter.",
        },
        mitigation: {
          vi: "Bật Singleflight trên lớp cache và thêm jitter ngẫu nhiên ±15% vào TTL thực đơn.",
          en: "Enable Singleflight coalescing in the cache tier and add ±15% random jitter to menu TTLs.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-db-latency-spike",
        title: {
          vi: "Giả lập tắc nghẽn Primary SQL trong giờ cao điểm",
          en: "Primary SQL Latency Spike During Dinner Peak",
        },
        description: {
          vi: "Primary SQL DB bất ngờ chậm gấp 4 lần từ mốc 1200ms do lock contention hoặc checkpoint I/O.",
          en: "Primary SQL DB experiences a 4x latency spike starting at 1200ms due to lock contention or checkpoint I/O.",
        },
        expectedImpact: {
          vi: "Kiến trúc Baseline tắc nghẽn toàn bộ luồng đọc lẫn ghi; kiến trúc Scaled vẫn phục vụ mượt các yêu cầu đọc thực đơn từ Redis Cache.",
          en: "Baseline stalls both reads and writes; Scaled continues serving menu reads cleanly from Redis Cache without outage.",
        },
        mitigationStrategy: {
          vi: "Cách ly tầng đọc qua Redis Cache + Read Replica và áp dụng load shedding ở API Gateway khi hàng đợi vượt ngưỡng.",
          en: "Isolate read traffic via Redis Cache + Read Replica and apply API Gateway load shedding if write queues saturate.",
        },
        faults: [
          {
            id: "f-sql-spike",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "sql_database", index: 0 },
            startAtMs: 1200,
            magnitude: 4,
          },
        ],
      },
      {
        id: "fs-app-crash",
        title: {
          vi: "Một nút xử lý ứng dụng gặp sự cố sập đột ngột",
          en: "Application Node Crash Under Load",
        },
        description: {
          vi: "Nút compute đầu tiên bị ngắt kết nối (node_crash) tại thời điểm 1500ms giữa đợt xung lưu lượng.",
          en: "The primary application server crashes abruptly at 1500ms mid-burst.",
        },
        expectedImpact: {
          vi: "Kiến trúc đơn nút mất hoàn toàn khả năng phục vụ; kiến trúc có Load Balancer + nhiều microservice/app tự động chuyển tải sang nút còn lại.",
          en: "Single-node baseline drops to 0% availability; multi-node architectures behind health-checked LB reroute traffic cleanly.",
        },
        mitigationStrategy: {
          vi: "Triển khai tối thiểu 2 instance stateless sau Load Balancer có health check định kỳ.",
          en: "Run at least two stateless instances behind a health-checked Load Balancer.",
        },
        faults: [
          {
            id: "f-app-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "app_server", index: 0 },
            startAtMs: 1500,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-order-tampering",
        threat: {
          vi: "Sửa giá món hoặc giả mạo trạng thái đơn hàng từ client",
          en: "Client-side Price Tampering & Unauthorized State Transitions",
        },
        impact: {
          vi: "Kẻ tấn công có thể đặt đơn giá 0 đồng hoặc tự chuyển trạng thái đơn sang DELIVERED để trục lợi.",
          en: "Attackers could submit zero-priced items or spoof merchant/courier state transitions.",
        },
        defense: {
          vi: "Luôn tính lại tổng tiền phía server từ bảng giá chính thức và kiểm tra RBAC theo từng bước chuyển của Order State Machine.",
          en: "Recompute totals server-side from authoritative menu records and enforce strict role-based guards on every state transition.",
        },
      },
      {
        id: "sec-pii-privacy",
        threat: {
          vi: "Lộ số điện thoại và địa chỉ nhà riêng giữa thực khách & tài xế",
          en: "Exposure of Diner Home Address & Phone PII",
        },
        impact: {
          vi: "Rò rỉ thông tin cá nhân sau khi đơn hàng đã kết thúc.",
          en: "Post-delivery privacy leakage or harassment via retained customer contact details.",
        },
        defense: {
          vi: "Sử dụng số điện thoại ẩn danh (number masking) và thu hồi quyền xem tọa độ/địa chỉ chi tiết ngay khi đơn chuyển trạng thái DELIVERED.",
          en: "Use masked call/chat relays and revoke granular address visibility once an order reaches DELIVERED.",
        },
      },
      {
        id: "sec-gps-spoofing",
        threat: {
          vi: "Giả mạo tọa độ GPS tài xế để gian lận thưởng chuyến",
          en: "Courier GPS Spoofing for Incentive Fraud",
        },
        impact: {
          vi: "Sai lệch khoảng cách điều phối và thất thoát chi phí khuyến mãi.",
          en: "Skewed dispatch ETA accuracy and fraudulent distance-based payouts.",
        },
        defense: {
          vi: "Kiểm tra vận tốc hợp lý (velocity checks) giữa hai ping liên tiếp và đối chiếu tín hiệu Wi-Fi/Cell hoặc chữ ký thiết bị.",
          en: "Apply physical velocity sanity checks across consecutive pings and corroborate with device attestation signals.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Dung lượng cụm Redis giữ thực đơn nóng và chỉ mục Redis Geo cho tài xế đang hoạt động.",
          en: "In-memory Redis footprint for hot restaurant menus and active courier Geo indexes.",
        },
        {
          vi: "Chi phí duy trì Read Replica cho Primary SQL và băng thông Message Broker cho luồng GPS/thông báo.",
          en: "Provisioning SQL Read Replicas plus partitioned Message Broker throughput for GPS and dispatch events.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Phải đồng bộ cache invalidation khi nhà hàng đánh dấu 'hết món' để tránh khách đặt nhầm món hết.",
          en: "Menu cache invalidation must propagate rapidly when merchants mark items out of stock to avoid order cancellations.",
        },
        {
          vi: "Cần giám sát độ trễ nhân bản (replica lag) để thực khách vừa tạo đơn xong đọc lại lịch sử không bị thiếu đơn mới.",
          en: "Read-your-own-writes routing or replica lag monitoring is needed so newly created orders appear immediately in user history.",
        },
      ],
      sizingGuidance: {
        vi: "Bắt đầu với Monolith + Redis Cache-Aside + 1 Read Replica; chỉ tách Order/Menu/Dispatch Microservices và Kafka/Broker riêng khi lưu lượng vượt ngưỡng hàng trăm QPS ghi hoặc số đội phát triển tăng lớn.",
        en: "Start with a Modular Monolith + Redis Cache-Aside + 1 Read Replica; split dedicated Order/Menu/Dispatch services and a Message Broker once write QPS or team boundaries demand isolation.",
      },
      pricingAssumptionNote: {
        vi: "Chi phí mô hình hóa trong mô phỏng tính theo đơn vị giáo dục (base instance + pool/concurrency + cache capacity) nhằm minh họa đánh đổi, không phải bảng giá cloud thực tế.",
        en: "Modeled costs in the simulator use educational unit rates (base instance + concurrency/pool + cache units) for comparison, not live cloud billing.",
      },
    },
    practiceChallenge: {
      id: "ch-07-dinner-peak",
      title: {
        vi: "Giữ độ trễ ổn định trong đợt tăng tải đột biến giờ ăn tối",
        en: "Maintain Acceptable Latency During Dinner-Peak Spike",
      },
      prompt: {
        vi: "Hệ thống khởi đầu chỉ có một Delivery App Server đánh thẳng vào một Primary SQL DB (connection pool = 4). Khi xung lưu lượng giờ ăn tối đạt 210 RPS, hàng đợi phình to và p95 vượt ngưỡng. Hãy nâng cấp kiến trúc bằng ít nhất một trong các hướng hợp lệ (ví dụ: Cache + Read Replica, hoặc tách Microservices + Read Replica + Dispatch Broker) để đáp ứng mọi chỉ số mục tiêu và chi phí.",
        en: "The starter topology routes all traffic through one Delivery App Server directly into a Primary SQL DB (pool = 4). During 210 RPS dinner-peak bursts, queues swell and p95 latency spikes. Upgrade the architecture via one of multiple valid strategies (e.g., Menu Cache + Read Replica, or Split Microservices + Read Replica + Async Dispatch Broker) within the cost ceiling.",
      },
      scenarioDescription: {
        vi: "Lưu lượng nền 95 RPS xen kẽ các đợt xung 210 RPS kéo dài 650ms mỗi 1400ms trong 4.5 giây mô phỏng.",
        en: "95 RPS baseline traffic punctuated by 210 RPS bursts lasting 650ms every 1400ms over 4.5 simulated seconds.",
      },
      seed: 7007,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 95,
        burstRps: 210,
        burstEveryMs: 1400,
        burstDurationMs: 650,
        requestTimeoutMs: 3500,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        presetKey: "cs07-challenge-starter",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Dinner Traffic",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 95,
              burstRps: 210,
              burstEveryMs: 1400,
              burstDurationMs: 650,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "gateway",
            kind: "api_gateway",
            label: "API Gateway",
            position: { x: 32, y: 50 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 240,
              processingLatencyMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "app-monolith",
            kind: "app_server",
            label: "Delivery App",
            position: { x: 56, y: 50 },
            config: {
              maxConcurrency: 10,
              maxQueueDepth: 150,
              processingLatencyMs: 18,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "sql-primary",
            kind: "sql_database",
            label: "Primary SQL DB",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 4,
              connectionPoolSize: 4,
              maxQueueDepth: 150,
              processingLatencyMs: 24,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              writeRatio: 0.3,
              writeLatencyMs: 42,
            },
          },
        ],
        connections: [
          { id: "c-client-gw", sourceId: "client", targetId: "gateway", baseLatencyMs: 6, protocol: "http" },
          { id: "c-gw-app", sourceId: "gateway", targetId: "app-monolith", baseLatencyMs: 3, protocol: "http" },
          { id: "c-app-db", sourceId: "app-monolith", targetId: "sql-primary", baseLatencyMs: 4, protocol: "sql" },
        ],
      },
      optionalModules: [
        {
          id: "mod-menu-cache",
          label: {
            vi: "Thêm Redis Menu Cache (Cache-Aside + Singleflight)",
            en: "Add Redis Menu Cache (Cache-Aside + Singleflight)",
          },
          description: {
            vi: "Chuyển hướng truy vấn từ App sang Redis Cache trước khi chạm tới Primary SQL khi miss.",
            en: "Routes requests from App through a Redis Cache before hitting Primary SQL on cache misses.",
          },
          tradeOffNote: {
            vi: "Giảm tải Primary DB và độ trễ đọc cực nhanh, nhưng cần cơ chế vô hiệu hóa cache khi thực đơn thay đổi.",
            en: "Sharply reduces Primary DB load and latency, at the cost of cache invalidation complexity.",
          },
          removeConnectionIds: ["c-app-db"],
          addNodes: [
            {
              id: "menu-cache",
              kind: "cache",
              label: "Menu Redis Cache",
              position: { x: 70, y: 24 },
              config: {
                hitRate: 0.88,
                hitLatencyMs: 2,
                missLatencyMs: 8,
                capacity: 96,
                ttlMs: 8000,
                evictionPolicy: "lru",
                writePolicy: "cache_aside",
                singleflightEnabled: true,
                keySpaceSize: 32,
                missTargetNodeId: "sql-primary",
              },
            },
          ],
          addConnections: [
            { id: "c-app-cache", sourceId: "app-monolith", targetId: "menu-cache", baseLatencyMs: 2, protocol: "cache" },
            { id: "c-cache-db", sourceId: "menu-cache", targetId: "sql-primary", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
        {
          id: "mod-read-replica",
          label: {
            vi: "Thêm SQL Read Replica cho luồng đọc",
            en: "Add SQL Read Replica for Read Traffic",
          },
          description: {
            vi: "Bổ sung một bản sao chỉ đọc để chia sẻ các truy vấn đọc từ tầng App.",
            en: "Adds a read-only database replica to offload read queries from the Primary SQL instance.",
          },
          tradeOffNote: {
            vi: "Giảm tắc nghẽn Primary DB mà không phải sửa logic cache, nhưng tồn tại độ trễ đồng bộ (replica lag).",
            en: "Relieves Primary DB without cache invalidation code, while introducing bounded replication lag.",
          },
          addNodes: [
            {
              id: "sql-replica",
              kind: "database_replica",
              label: "SQL Read Replica",
              position: { x: 84, y: 24 },
              config: {
                maxConcurrency: 14,
                connectionPoolSize: 14,
                maxQueueDepth: 120,
                processingLatencyMs: 10,
                replicaLagMs: 140,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            { id: "c-app-replica", sourceId: "app-monolith", targetId: "sql-replica", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
        {
          id: "mod-split-microservices",
          label: {
            vi: "Tách Order & Menu Microservices sau Load Balancer",
            en: "Split Order & Menu Microservices behind LB",
          },
          description: {
            vi: "Phân tải từ API Gateway qua Load Balancer tới các dịch vụ Order và Menu riêng biệt để tăng năng lực xử lý đồng thời.",
            en: "Distributes gateway traffic via a Load Balancer across separate Order and Menu microservices.",
          },
          tradeOffNote: {
            vi: "Tăng thông lượng tầng compute và cô lập lỗi, nhưng tăng chi phí hạ tầng và số bước nhảy mạng.",
            en: "Scales compute throughput and fault isolation at higher monthly compute cost and network hops.",
          },
          removeConnectionIds: ["c-gw-app"],
          addNodes: [
            {
              id: "lb-services",
              kind: "load_balancer",
              label: "Service LB",
              position: { x: 44, y: 50 },
              config: { strategy: "least_connections", healthCheckEnabled: true },
            },
            {
              id: "svc-order",
              kind: "microservice",
              label: "Order Service",
              position: { x: 56, y: 24 },
              config: { maxConcurrency: 12, maxQueueDepth: 120, processingLatencyMs: 12, strategy: "round_robin" },
            },
            {
              id: "svc-menu",
              kind: "microservice",
              label: "Menu Service",
              position: { x: 56, y: 76 },
              config: { maxConcurrency: 12, maxQueueDepth: 120, processingLatencyMs: 9, strategy: "round_robin" },
            },
          ],
          addConnections: [
            { id: "c-gw-lb", sourceId: "gateway", targetId: "lb-services", baseLatencyMs: 2, protocol: "http" },
            { id: "c-lb-mono", sourceId: "lb-services", targetId: "app-monolith", baseLatencyMs: 2, protocol: "grpc" },
            { id: "c-lb-ord", sourceId: "lb-services", targetId: "svc-order", baseLatencyMs: 2, protocol: "grpc" },
            { id: "c-lb-menu", sourceId: "lb-services", targetId: "svc-menu", baseLatencyMs: 2, protocol: "grpc" },
            { id: "c-ord-db", sourceId: "svc-order", targetId: "sql-primary", baseLatencyMs: 3, protocol: "sql" },
            { id: "c-menu-db", sourceId: "svc-menu", targetId: "sql-primary", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
        {
          id: "mod-async-dispatch",
          label: {
            vi: "Thêm Async Dispatch Broker & Courier Worker",
            en: "Add Async Dispatch Broker & Courier Worker",
          },
          description: {
            vi: "Đẩy tác vụ điều phối tài xế và thông báo qua Message Broker tới Worker bất đồng bộ thay vì đánh trực tiếp Primary DB.",
            en: "Offloads courier dispatch matching and GPS fan-out through a Message Broker and Worker pool.",
          },
          tradeOffNote: {
            vi: "Hấp thụ xung giờ cao điểm rất tốt và giải phóng Primary DB, nhưng cần xử lý giao nhận ít nhất một lần (at-least-once) và DLQ.",
            en: "Absorbs peak bursts cleanly and relieves Primary DB, requiring idempotent consumers and DLQ handling.",
          },
          addNodes: [
            {
              id: "dispatch-broker",
              kind: "message_broker",
              label: "Dispatch Broker",
              position: { x: 70, y: 76 },
              config: {
                maxConcurrency: 18,
                maxQueueDepth: 400,
                processingLatencyMs: 4,
                partitionCount: 4,
                consumerCount: 3,
                dlqEnabled: true,
                strategy: "round_robin",
              },
            },
            {
              id: "courier-worker",
              kind: "worker",
              label: "Courier Worker",
              position: { x: 86, y: 76 },
              config: {
                maxConcurrency: 10,
                maxQueueDepth: 120,
                processingLatencyMs: 14,
              },
            },
          ],
          addConnections: [
            { id: "c-app-mq", sourceId: "app-monolith", targetId: "dispatch-broker", baseLatencyMs: 2, protocol: "amqp" },
            { id: "c-mq-wrk", sourceId: "dispatch-broker", targetId: "courier-worker", baseLatencyMs: 2, protocol: "amqp" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-app-concurrency",
          label: { vi: "Concurrency tầng App Server", en: "App Server Max Concurrency" },
          description: {
            vi: "Số luồng/worker xử lý đồng thời trên Delivery App Server.",
            en: "Concurrent worker slots available on Delivery App Server instances.",
          },
          controlType: "range",
          targetNodeKind: "app_server",
          configKey: "maxConcurrency",
          defaultValue: 10,
          min: 6,
          max: 32,
          step: 2,
          unit: "workers",
        },
        {
          id: "lever-db-pool",
          label: { vi: "Connection Pool của Primary SQL", en: "Primary SQL Connection Pool" },
          description: {
            vi: "Kích thước connection pool trên Primary SQL Database.",
            en: "Maximum concurrent database connections on Primary SQL.",
          },
          controlType: "range",
          targetNodeKind: "sql_database",
          configKey: "connectionPoolSize",
          defaultValue: 4,
          min: 4,
          max: 20,
          step: 2,
          unit: "conns",
        },
        {
          id: "lever-cache-ttl",
          label: { vi: "TTL của Menu Redis Cache", en: "Menu Redis Cache TTL" },
          description: {
            vi: "Thời gian sống (TTL) của dữ liệu thực đơn trong Redis Cache.",
            en: "Time-to-live (ms) for cached restaurant menus in Redis.",
          },
          controlType: "range",
          targetNodeKind: "cache",
          configKey: "ttlMs",
          defaultValue: 8000,
          min: 500,
          max: 20000,
          step: 500,
          unit: "ms",
        },
        {
          id: "lever-app-routing",
          label: { vi: "Chiến lược định tuyến App", en: "App Routing Strategy" },
          description: {
            vi: "Thuật toán phân phối request từ App tới các tầng dữ liệu/broker.",
            en: "Algorithm used by App tier to distribute outbound calls across targets.",
          },
          controlType: "select",
          targetNodeKind: "app_server",
          configKey: "strategy",
          defaultValue: "round_robin",
          options: [
            { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
            { value: "least_connections", label: { vi: "Least Connections", en: "Least Connections" } },
          ],
        },
      ],
      criteria: {
        minSettledRequests: 400,
        maxP95LatencyMs: 95,
        maxErrorRate: 0.02,
        maxPeakQueueDepth: 25,
        maxPrimaryDbLoadRatio: 0.68,
        maxModeledMonthlyCostUsd: 960,
      },
      verifiedSolutions: [
        {
          id: "sol-cache-replica",
          name: {
            vi: "Phương án A: Menu Redis Cache + SQL Read Replica",
            en: "Approach A: Menu Redis Cache + SQL Read Replica",
          },
          summary: {
            vi: "Giữ kiến trúc gọn gàng bằng cách chặn hầu hết lượt đọc thực đơn ở Redis Cache và san tải miss sang Read Replica, kết hợp mở rộng nhẹ App & DB pool.",
            en: "Keeps topology compact by absorbing menu reads in Redis Cache, routing misses/reads to a Read Replica, and right-sizing App and DB pools.",
          },
          tradeOffAnalysis: {
            vi: "Chi phí thấp hơn và độ trễ đọc cực thấp nhờ Redis hit, nhưng không có tầng đệm bất đồng bộ riêng cho tác vụ điều phối nặng.",
            en: "Lower monthly cost and ultra-fast read latency via Redis hits, though heavy dispatch fan-out remains synchronous with App.",
          },
          activeModuleIds: ["mod-menu-cache", "mod-read-replica"],
          leverValues: {
            "lever-app-concurrency": 18,
            "lever-db-pool": 10,
            "lever-cache-ttl": 10000,
            "lever-app-routing": "least_connections",
          },
        },
        {
          id: "sol-microservices-async",
          name: {
            vi: "Phương án B: Split Microservices + Read Replica + Async Dispatch Broker",
            en: "Approach B: Split Microservices + Read Replica + Async Dispatch Broker",
          },
          summary: {
            vi: "Tách Order & Menu Microservices sau Load Balancer, chia tải đọc qua Read Replica và đẩy điều phối tài xế qua Message Broker + Worker.",
            en: "Splits Order and Menu Microservices behind a Load Balancer, offloads reads to a Read Replica, and routes courier dispatch asynchronously through a Broker + Worker.",
          },
          tradeOffAnalysis: {
            vi: "Chịu xung lưu lượng giờ ăn tối và cô lập lỗi tốt hơn, đổi lại chi phí mô hình hóa hàng tháng cao hơn và nhiều thành phần vận hành hơn.",
            en: "Provides stronger burst absorption and fault isolation across domains, at higher modeled monthly cost and operational surface.",
          },
          activeModuleIds: [
            "mod-split-microservices",
            "mod-read-replica",
            "mod-async-dispatch",
          ],
          leverValues: {
            "lever-app-concurrency": 16,
            "lever-db-pool": 12,
            "lever-cache-ttl": 8000,
            "lever-app-routing": "least_connections",
          },
        },
      ],
      tradeOffReflection: {
        vi: "Cả hai phương án đều giải quyết nghẽn Primary DB khi xung giờ ăn tối đạt 210 RPS: Phương án A ưu tiên tối giản chi phí và độ trễ đọc bằng Cache + Replica, trong khi Phương án B ưu tiên khả năng mở rộng độc lập theo miền dịch vụ và đệm bất đồng bộ cho điều phối.",
        en: "Both architectures eliminate the Primary DB bottleneck under 210 RPS dinner bursts: Approach A optimizes cost and read speed via Cache + Replica, while Approach B favors domain isolation and asynchronous dispatch buffering.",
      },
    },
    quiz: [
      {
        id: "q7-1",
        question: {
          vi: "Tại sao việc ghi liên tục tọa độ GPS của hàng chục nghìn tài xế trực tiếp vào Primary SQL DB lại nguy hiểm vào giờ ăn tối?",
          en: "Why is writing continuous GPS pings from tens of thousands of couriers directly into Primary SQL DB dangerous at dinner peak?",
        },
        conceptTag: "write-amplification",
        options: [
          {
            id: "a",
            text: {
              vi: "Vì làm cạn connection pool, tăng tranh chấp khóa/IOPS và chèn ép các giao dịch tạo/chuyển trạng thái đơn hàng.",
              en: "It exhausts connection pools and write IOPS, starving transactional order creation and state-transition writes.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì SQL Database không hỗ trợ lưu kiểu số thực cho kinh độ và vĩ độ.",
              en: "Because SQL databases cannot store floating-point latitude and longitude values.",
            },
            whyWrong: {
              vi: "SQL hoàn toàn hỗ trợ kiểu số thực và cả PostGIS; vấn đề nằm ở chi phí ACID/WAL và tranh chấp ghi tần suất cao.",
              en: "SQL easily stores coordinates (and supports PostGIS); the bottleneck is ACID/WAL write amplification under high-frequency updates.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì các giao dịch đặt đơn luôn chạy trên giao thức UDP không tương thích với GPS.",
              en: "Because order transactions use UDP which conflicts with GPS payloads.",
            },
            whyWrong: {
              vi: "Đặt đơn dùng HTTP/TCP qua TLS, không phải UDP.",
              en: "Order placement runs over HTTP/TCP, not UDP.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Tọa độ GPS mang tính nhất thời và thay đổi liên tục mỗi vài giây, nên lưu trong Redis Geo và phát qua Message Broker sẽ tránh làm quá tải Primary SQL.",
          en: "Courier GPS positions are ephemeral and overwritten every few seconds; routing them to Redis Geo and an async broker protects transactional SQL capacity.",
        },
      },
      {
        id: "q7-2",
        question: {
          vi: "Vai trò chính của Singleflight trên Redis Menu Cache trong kịch bản mã giảm giá giờ vàng là gì?",
          en: "What is the primary role of Singleflight on the Redis Menu Cache during a dinner flash-promo spike?",
        },
        conceptTag: "cache-stampede",
        options: [
          {
            id: "a",
            text: {
              vi: "Nén ảnh món ăn xuống kích thước nhỏ hơn để tiết kiệm RAM.",
              en: "Compresses food photos in Redis to save memory.",
            },
            whyWrong: {
              vi: "Ảnh món ăn phục vụ qua CDN/Object Storage, không nén bằng Singleflight.",
              en: "Food images belong in Object Storage/CDN; Singleflight is for request coalescing.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Gộp các yêu cầu cache miss trùng cùng restaurantId thành một truy vấn duy nhất xuống Origin DB.",
              en: "Coalesces concurrent cache misses for the same restaurantId into a single origin database fetch.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tự động tăng số lượng kết nối đồng thời tối đa của Primary SQL DB.",
              en: "Automatically increases the Primary SQL max connection limit.",
            },
            whyWrong: {
              vi: "Singleflight bảo vệ DB bằng cách giảm số truy vấn gửi xuống chứ không thay đổi cấu hình pool DB.",
              en: "Singleflight reduces inbound queries to the DB rather than scaling DB pool limits.",
            },
          },
        ],
        correctOptionId: "b",
        explanation: {
          vi: "Khi một khóa nóng hết TTL, Singleflight chỉ cho phép một leader request đi lấy dữ liệu từ DB và chia sẻ kết quả cho các request đang chờ cùng khóa.",
          en: "When a hot key expires, Singleflight allows only one in-flight fetch to the origin DB and shares the result across concurrent waiters.",
        },
      },
      {
        id: "q7-3",
        question: {
          vi: "Cơ chế nào giúp ngăn lỗi bấm nút 'Đặt món' hai lần khi mạng 4G của thực khách chập chờn?",
          en: "Which mechanism prevents duplicate orders when a diner taps 'Place Order' twice on flaky 4G connectivity?",
        },
        conceptTag: "idempotency",
        options: [
          {
            id: "a",
            text: {
              vi: "Dùng Idempotency-Key do client sinh ra kèm ràng buộc UNIQUE ở server/DB.",
              en: "Client-generated Idempotency-Key enforced with a server/DB uniqueness constraint.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Chuyển endpoint tạo đơn từ POST sang GET.",
              en: "Switching the order creation endpoint from POST to GET.",
            },
            whyWrong: {
              vi: "GET không nên dùng cho thao tác thay đổi trạng thái và vẫn có thể gây lỗi nếu server xử lý ghi.",
              en: "GET must not mutate state and breaks REST semantics for order creation.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tắt cơ chế retry ở API Gateway và ứng dụng di động.",
              en: "Disabling retries on mobile clients and gateways.",
            },
            whyWrong: {
              vi: "Tắt retry khiến tỷ lệ lỗi tăng mạnh trên mạng di động; đúng là giữ retry an toàn nhờ idempotency.",
              en: "Disabling retries hurts mobile reliability; safe retries require idempotency.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Idempotency-Key giúp server nhận diện các lần thử lại của cùng một ý định đặt đơn và trả về kết quả đơn đã tạo ban đầu.",
          en: "An Idempotency-Key lets the backend detect retried requests for the same checkout intent and return the original order response.",
        },
      },
      {
        id: "q7-4",
        question: {
          vi: "Để tránh lỗi cập nhật đè trạng thái đơn (ví dụ tài xế bấm PICKED_UP cùng lúc nhà hàng bấm CANCELLED), hệ thống nên áp dụng kỹ thuật nào?",
          en: "To prevent conflicting order state transitions (e.g., courier marks PICKED_UP while merchant marks CANCELLED), what should the backend enforce?",
        },
        conceptTag: "optimistic-locking",
        options: [
          {
            id: "a",
            text: {
              vi: "Kiểm tra bảng chuyển trạng thái hợp lệ kết hợp Optimistic Locking (cột version) trong transaction.",
              en: "State-machine transition guards combined with Optimistic Locking (version column) inside a DB transaction.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Lưu trạng thái đơn trong DNS Resolver TTL cache.",
              en: "Store order status inside a DNS Resolver TTL cache.",
            },
            whyWrong: {
              vi: "DNS cache chỉ phục vụ phân giải tên miền, không dùng cho dữ liệu giao dịch.",
              en: "DNS caches resolve hostnames and are completely unsuitable for transactional state.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Luôn ghi đè trạng thái theo timestamp đồng hồ điện thoại gửi lên.",
              en: "Always accept last-write-wins based on client phone timestamps.",
            },
            whyWrong: {
              vi: "Đồng hồ thiết bị có thể lệch và last-write-wins cho phép chuyển trạng thái phi logic như DELIVERED -> CANCELLED.",
              en: "Client clocks drift and naive LWW permits illegal transitions like DELIVERED -> CANCELLED.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Kiểm tra chuyển trạng thái hợp lệ + `WHERE order_id = ? AND version = ?` đảm bảo chỉ một giao dịch hợp lệ thắng cuộc và giao dịch còn lại nhận 409 Conflict.",
          en: "Guarded state-machine checks plus conditional updates (`WHERE version = ?`) guarantee atomic, valid transitions and reject stale writes with 409 Conflict.",
        },
      },
      {
        id: "q7-5",
        question: {
          vi: "Khi bổ sung Read Replica để chia tải đọc thực đơn và lịch sử đơn, nhược điểm đánh đổi nào cần lưu ý?",
          en: "When adding a Read Replica to offload menu and order-history reads, what trade-off must be managed?",
        },
        conceptTag: "read-replicas",
        options: [
          {
            id: "a",
            text: {
              vi: "Replica lag có thể khiến người dùng vừa đặt đơn xong chưa thấy ngay trên lịch sử nếu đọc từ replica.",
              en: "Replication lag can cause stale reads right after a user places an order if history queries hit the replica.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Read Replica làm tăng số lượng write transaction trên Primary SQL gấp đôi.",
              en: "Read Replicas double the number of write transactions required on the Primary SQL.",
            },
            whyWrong: {
              vi: "Replica nhận WAL stream từ Primary để giảm tải đọc, không nhân đôi write transaction của ứng dụng.",
              en: "Replicas replay WAL streams asynchronously and do not double application write transactions.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Read Replica bắt buộc phải tắt toàn bộ index để đồng bộ nhanh.",
              en: "Read Replicas must drop all database indexes to stay synchronized.",
            },
            whyWrong: {
              vi: "Read Replica vẫn duy trì index (thậm chí có thể thêm index riêng cho truy vấn đọc).",
              en: "Read Replicas retain indexes and can even carry read-specialized indexes.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Vì nhân bản thường là bất đồng bộ, cần áp dụng read-your-own-writes routing (đọc Primary hoặc cache trong vài giây đầu sau khi ghi) cho màn hình theo dõi đơn vừa tạo.",
          en: "Because replication is typically asynchronous, newly placed orders should use read-your-own-writes routing (Primary or short-lived cache) to avoid missing-order glitches.",
        },
      },
    ],
    references: [
      {
        id: "ref-ddia",
        title: "Designing Data-Intensive Applications",
        source: "O'Reilly Media — Martin Kleppmann",
        kind: "book",
        note: {
          vi: "Nền tảng về replication lag, optimistic concurrency control và tách luồng đọc/ghi.",
          en: "Foundational patterns on replication lag, optimistic concurrency control, and read/write separation.",
        },
      },
      {
        id: "ref-redis-geo",
        title: "Redis Geospatial Indexes Documentation",
        source: "Redis Documentation",
        url: "https://redis.io/docs/latest/develop/data-types/geospatial/",
        kind: "documentation",
        note: {
          vi: "Tài liệu tham chiếu cách lưu và truy vấn tọa độ tài xế theo bán kính bằng GEOADD/GEOSEARCH.",
          en: "Reference on storing and querying live courier coordinates via GEOADD and GEOSEARCH.",
        },
      },
      {
        id: "ref-outbox",
        title: "Pattern: Transactional Outbox",
        source: "Microservices.io — Chris Richardson",
        url: "https://microservices.io/patterns/data/transactional-outbox.html",
        kind: "spec",
        note: {
          vi: "Mẫu thiết kế đảm bảo ghi đơn hàng vào SQL và phát sự kiện sang Message Broker không bị lệch trạng thái.",
          en: "Pattern ensuring atomic order persistence alongside reliable asynchronous dispatch event publishing.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Mô phỏng DES gộp các loại request (đọc thực đơn, tạo đơn, GPS ping) thành một luồng tải tổng hợp có tỷ lệ ghi và cache key-space đại diện.",
          en: "The DES model aggregates menu reads, order writes, and GPS pings into a single unified traffic stream with representative write ratios and cache key spaces.",
        },
        {
          vi: "Không mô phỏng thuật toán tối ưu ghép đơn đa chặng (batching/VRP) hay định tuyến bản đồ theo mạng lưới đường phố thực tế.",
          en: "Does not simulate multi-stop vehicle routing optimization (VRP) or real-world road-network travel-time graphs.",
        },
        {
          vi: "Chi phí mô hình hóa USD/tháng được tính theo quy tắc cố định của SystemVerse để so sánh tương đối giữa các phương án kiến trúc.",
          en: "Modeled monthly USD figures use SystemVerse's fixed educational unit model for relative comparison across topologies.",
        },
      ],
      limitations: [
        {
          vi: "Chưa mô phỏng cơ chế vô hiệu hóa cache theo từng món hết hàng (item-level invalidation events) theo thời gian thực.",
          en: "Item-level real-time cache invalidation bursts from merchant inventory edits are abstracted into TTL and hit-rate dynamics.",
        },
        {
          vi: "Độ trễ thanh toán từ cổng bên thứ ba được gộp vào thời gian xử lý tầng Order/DB thay vì tách chuỗi external callback bất đồng bộ đầy đủ.",
          en: "Third-party payment gateway webhook latency is folded into service processing time rather than full multi-step callback orchestration.",
        },
        {
          vi: "Các thông số RPS trong sandbox (95–210 RPS) được thu nhỏ tỷ lệ để mô phỏng xác định mượt mà trong trình duyệt.",
          en: "Sandbox RPS values (95–210 RPS) are proportionally scaled for smooth deterministic in-browser discrete-event simulation.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham chiếu mang tính giáo dục (Educational Reference Architecture) phục vụ học tập thiết kế hệ thống phân tán, KHÔNG phải mô tả hay khẳng định về triển khai nội bộ của bất kỳ công ty giao đồ ăn cụ thể nào.",
        en: "This case study is an educational reference architecture for learning distributed systems design and does NOT claim or represent the internal implementation of any named food delivery company.",
      },
    },
  },

  // =========================================================================
  // CASE STUDY #8: RIDE-HAILING SYSTEM
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-08-ride-hailing-system",
    number: 8,
    slug: "ride-hailing-system",
    category: "geo-logistics",
    difficulty: "advanced",
    estimatedMinutes: 45,
    title: {
      vi: "Hệ thống Đặt xe Công nghệ (Ride-hailing System)",
      en: "Ride-hailing System",
    },
    subtitle: {
      vi: "Chỉ mục không gian Geohash/H3, máy trạng thái ghép cặp tài xế–hành khách, cập nhật vị trí tần suất cao và chuyển vùng Multi-Region Failover",
      en: "Geospatial indexing (Geohash/H3/QuadTree), driver-rider matching state machine, high-frequency location updates, and multi-region failover",
    },
    summary: {
      vi: "Kiến trúc tham chiếu cho nền tảng gọi xe thời gian thực: phân vùng chỉ mục không gian theo H3/Geohash để tìm tài xế gần nhất trong vài mili-giây, giữ máy trạng thái chuyến đi nhất quán chống double-dispatch và duy trì độ khả dụng cao qua Active-Active Multi-Region Failover.",
      en: "Reference architecture for a real-time ride-hailing platform: sharding spatial indexes with H3/Geohash for millisecond nearby-driver lookups, enforcing an exclusive trip-matching state machine to avoid double-dispatch, and sustaining availability across regional outages via multi-region failover.",
    },
    tags: [
      "ride-hailing",
      "geospatial-h3",
      "multi-region",
      "failover",
      "state-machine",
      "circuit-breaker",
    ],
    relatedLessonSlugs: [
      "multi-region-architecture",
      "disaster-recovery-rpo-and-rto",
      "database-sharding",
      "load-balancer-fundamentals",
      "circuit-breaker",
    ],
    defaultSeed: 8008,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "poisson",
      rps: 95,
      requestTimeoutMs: 3500,
    },
    problemStatement: {
      vi: "Một hệ thống đặt xe công nghệ phải liên tục cập nhật vị trí của hàng trăm nghìn tài xế đang di chuyển, tìm kiếm và khóa (lock) đúng một tài xế phù hợp cho mỗi yêu cầu đặt chuyến trong thời gian dưới một giây, đồng thời theo dõi xuyên suốt hành trình từ lúc đón đến khi trả khách. Khác với thương mại điện tử thông thường, sự cố sập toàn bộ một Region hoặc một cụm dịch vụ điều phối tại một thành phố sẽ làm tê liệt giao thông tức thì. Hệ thống vừa cần chỉ mục không gian (Geohash / H3 / QuadTree) tốc độ cao trong bộ nhớ, vừa cần kiến trúc đa vùng (Multi-Region) hoặc cụm dự phòng sẵn sàng chuyển tải tự động trong vài trăm mili-giây.",
      en: "A ride-hailing platform continuously ingests live coordinates from hundreds of thousands of moving drivers, matches and atomically locks a single available driver per ride request within sub-second budgets, and orchestrates the full trip lifecycle. Unlike batch e-commerce, a regional compute or dispatch outage immediately halts urban mobility. The architecture requires memory-resident geospatial indexing (Geohash / H3 / QuadTree) partitioned by city cell alongside automated multi-region failover or hot-standby dispatch pools.",
    },
    functionalRequirements: [
      {
        vi: "Tìm kiếm tài xế khả dụng trong bán kính lân cận bằng chỉ mục không gian (H3 hex grid / Geohash) và ước tính giá cước động (surge pricing).",
        en: "Discover nearby available drivers using spatial cell indexing (H3 / Geohash) and compute dynamic fare/ETA quotes.",
      },
      {
        vi: "Ghép cặp tài xế – hành khách với khóa độc quyền (exclusive lock) đảm bảo một tài xế không bị gán đồng thời cho hai chuyến xe.",
        en: "Match riders and drivers with an exclusive lease/lock so one driver is never double-dispatched to two trips.",
      },
      {
        vi: "Thu nhận dòng vị trí GPS qua kết nối bền vững (WebSocket/gRPC stream) mỗi 2–4 giây từ ứng dụng tài xế.",
        en: "Ingest continuous driver GPS updates every 2–4 seconds over persistent WebSocket/gRPC connections.",
      },
      {
        vi: "Vận hành máy trạng thái chuyến đi (REQUESTED -> OFFERED -> MATCHED -> ARRIVED -> IN_TRIP -> COMPLETED) kèm luồng hoàn tác khi tài xế từ chối.",
        en: "Execute a trip state machine (REQUESTED -> OFFERED -> MATCHED -> ARRIVED -> IN_TRIP -> COMPLETED) with deterministic offer-timeout fallback.",
      },
      {
        vi: "Tự động chuyển hướng lưu lượng sang Region B hoặc cụm dự phòng khi một Region gặp sự cố (Regional Failover) mà không mất trạng thái chuyến đang chạy.",
        en: "Fail over traffic automatically to Region B or a standby pool during a regional crash while preserving active trip state.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ trễ tìm tài xế & phản hồi ghép cặp p95 < 150 ms; cập nhật vị trí < 50 ms.",
        en: "Nearby-driver lookup and dispatch offer p95 latency < 150 ms; location ingest < 50 ms.",
      },
      {
        vi: "Độ khả dụng >= 99.99% và giữ khả dụng cao ngay trong cửa sổ sự cố (failure-window availability) khi một Region bị sập.",
        en: ">= 99.99% target availability with rapid health-checked failover sustaining traffic during a regional outage window.",
      },
      {
        vi: "Nhất quán mạnh tại điểm khóa ghép tài xế (atomic driver lock / distributed lock) nhưng ưu tiên tính khả dụng (AP) cho luồng đọc vị trí hiển thị bản đồ.",
        en: "Strong atomicity on driver-trip assignment locks, paired with AP high availability for map location telemetry.",
      },
      {
        vi: "Phân vùng dữ liệu theo thành phố / ô địa lý (Cell-based / City Sharding) để cô lập bán kính ảnh hưởng sự cố.",
        en: "Shard state by city or spatial cell to bound failure blast radius.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-drivers",
        metric: { vi: "Số tài xế trực tuyến đồng thời", en: "Concurrent Online Drivers" },
        value: "250,000 drivers across 12 metro regions",
        rationale: {
          vi: "Mỗi thành phố lớn vận hành như một shard địa lý độc lập giúp truy vấn lân cận nội bộ vùng.",
          en: "Each metro operates as a self-contained geographic shard keeping spatial lookups local.",
        },
      },
      {
        id: "ta-loc-rate",
        metric: { vi: "Tần suất cập nhật vị trí toàn hệ thống", en: "Aggregate Location Update Rate" },
        value: "~80,000 updates/sec (1 ping / 3s)",
        rationale: {
          vi: "Lưu lượng ghi cực cao nhưng chỉ cần giữ trạng thái vị trí mới nhất trong RAM (Redis / in-memory QuadTree/H3).",
          en: "High write throughput where only the latest coordinate per driver needs to reside in RAM.",
        },
      },
      {
        id: "ta-trip-match",
        metric: { vi: "Tỷ lệ yêu cầu đặt chuyến giờ cao điểm", en: "Peak Ride Match Requests" },
        value: "4,500 ride requests/sec",
        rationale: {
          vi: "Mỗi yêu cầu quét 1 ô H3 trung tâm + 6 ô lân cận (k-ring 1) để lấy top ứng viên gần nhất.",
          en: "Each ride request queries the origin H3 cell plus 6 adjacent k-ring neighbors for nearest candidates.",
        },
      },
      {
        id: "ta-failover-rto",
        metric: { vi: "Mục tiêu RTO khi mất Region", en: "Regional Failover RTO Target" },
        value: "< 1–5 seconds automated LB/DNS shift",
        rationale: {
          vi: "Health check chu kỳ ngắn kết hợp Active-Active giúp lưu lượng chuyển sang vùng lành trước khi khách hàng timeout.",
          en: "Short-interval health probes with Active-Active standby shift traffic before mobile requests time out.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "cap-loc-qps",
        category: "qps",
        label: { vi: "QPS cập nhật vị trí GPS", en: "GPS Location Ingestion QPS" },
        formula: "250,000 drivers / 3 sec",
        result: "~83,333 pings/sec",
        note: {
          vi: "Phân tán qua Consistent Hashing theo city/cell_id tới cụm Location Ingest trong bộ nhớ.",
          en: "Partitioned via Consistent Hashing by city/cell_id into in-memory Location Ingest nodes.",
        },
      },
      {
        id: "cap-ram-index",
        category: "memory",
        label: { vi: "Bộ nhớ chỉ mục không gian H3/QuadTree", en: "In-Memory H3/QuadTree Index Footprint" },
        formula: "250,000 drivers * (64B struct + 32B cell index)",
        result: "~24 MB active index (plus replication)",
        note: {
          vi: "Rất nhỏ gọn trong RAM — yếu tố giới hạn thực sự là CPU khóa/quét và băng thông mạng.",
          en: "Compact memory footprint — real bottlenecks are lock contention and network I/O, not RAM volume.",
        },
      },
      {
        id: "cap-trip-storage",
        category: "storage",
        label: { vi: "Lưu trữ lịch sử chuyến đi theo năm", en: "Annual Trip Ledger Storage" },
        formula: "15M trips/day * 2 KB * 365 days",
        result: "~11 TB / year",
        note: {
          vi: "Phân mảnh (sharding) theo city_id + tháng hoặc lưu NoSQL phân tán kết hợp S3 cold archive.",
          en: "Sharded by city_id + time partition or distributed NoSQL with object storage cold archival.",
        },
      },
      {
        id: "cap-bw-ws",
        category: "bandwidth",
        label: { vi: "Băng thông kết nối GPS hai chiều", en: "Bidirectional GPS Stream Bandwidth" },
        formula: "83,333 pings/s * 180 bytes (protobuf/gRPC)",
        result: "~15 MB/s (~120 Mbps) raw ingress",
        note: {
          vi: "Dùng Protobuf nhị phân thay vì JSON giúp giảm 60–70% băng thông mạng di động.",
          en: "Binary Protobuf framing saves 60–70% mobile bandwidth compared to verbose JSON payloads.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-driver-loc",
        method: "WS",
        path: "/ws/v1/drivers/location-stream",
        summary: {
          vi: "Kênh WebSocket/gRPC liên tục đẩy tọa độ GPS, tốc độ và trạng thái sẵn sàng của tài xế.",
          en: "Persistent WebSocket/gRPC stream emitting driver GPS coordinates, heading, and availability.",
        },
        requestSummary: "Frame: { driverId, lat, lng, h3CellId, status, seqTsMs }",
        responseSummary: "Server Push: { offerId?, pickupLatLng?, expiresAtMs? }",
        idempotencyOrAuthNote: {
          vi: "Xác thực mTLS/JWT khi handshake; bỏ qua frame có seqTsMs cũ hơn frame đã lưu.",
          en: "Authenticated via JWT/mTLS on handshake; drops stale out-of-order seqTsMs frames.",
        },
      },
      {
        id: "api-request-ride",
        method: "POST",
        path: "/v1/rides",
        summary: {
          vi: "Khởi tạo yêu cầu đặt xe, tính toán giá ước lượng và kích hoạt vòng ghép cặp tài xế.",
          en: "Submit a ride request, lock dynamic quote, and initiate nearby driver offer matching.",
        },
        requestSummary: "Header: Idempotency-Key; Body: { pickupLatLng, dropoffLatLng, vehicleTier, quoteToken }",
        responseSummary: "202 Accepted { tripId, status: 'SEARCHING', pollIntervalMs }",
        idempotencyOrAuthNote: {
          vi: "Idempotency-Key ngăn tạo hai chuyến song song nếu app hành khách tự retry khi mất sóng.",
          en: "Idempotency-Key ensures mobile network retries return the active searching trip rather than creating two rides.",
        },
      },
      {
        id: "api-accept-offer",
        method: "POST",
        path: "/v1/dispatch/offers/{offerId}/accept",
        summary: {
          vi: "Tài xế chấp nhận cuốc xe — thực hiện khóa nguyên tử để chốt cặp tài xế–hành khách.",
          en: "Driver accepts a dispatch offer — executes atomic lock to finalize driver-rider match.",
        },
        requestSummary: "Body: { driverId, tripId, offerVersion }",
        responseSummary: "200 OK { tripId, status: 'MATCHED', riderMaskPhone } | 409 Offer Expired/Claimed",
        idempotencyOrAuthNote: {
          vi: "Dùng atomic CAS (Redis Lua / conditional SQL update) với TTL ngắn cho offer.",
          en: "Protected by atomic Compare-And-Swap (Redis Lua or DB conditional update) with short offer TTL.",
        },
      },
      {
        id: "api-trip-state",
        method: "GET",
        path: "/v1/rides/{tripId}",
        summary: {
          vi: "Truy vấn trạng thái hiện tại của chuyến xe và vị trí tài xế theo vùng đang hoạt động.",
          en: "Fetch current trip state and live matched driver coordinates across active regions.",
        },
        requestSummary: "Path: tripId; Header: Authorization",
        responseSummary: "200 OK { tripId, status, driverLocation, etaSec, regionOrigin }",
        idempotencyOrAuthNote: {
          vi: "Chỉ hành khách hoặc tài xế gắn với tripId mới được phép truy cập.",
          en: "Strictly scoped authorization verifying caller is the matched rider or driver.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-driver-index",
        name: "driver_spatial_index",
        storageEngine: "Sharded Redis / In-Memory H3 Cell Store",
        partitionOrIndexKey: "Shard by city_id; Hash Key h3:{resolution7_cell_id}",
        fields: [
          { name: "driver_id", type: "STRING", constraint: "PRIMARY MEMBER" },
          { name: "h3_cell_id", type: "UINT64", constraint: "INDEXED (Res 7/8)" },
          { name: "lat_lng", type: "FLOAT64[2]", constraint: "NOT NULL" },
          { name: "state", type: "ENUM", constraint: "AVAILABLE | OFFERED | ON_TRIP" },
          { name: "lease_expires_ms", type: "INT64", constraint: "TTL 15s on OFFERED" },
        ],
        accessPattern: {
          vi: "Ghi O(1) khi tài xế di chuyển sang ô H3 mới; đọc k-ring(cell, 1) khi hành khách tìm xe.",
          en: "O(1) cell re-bucket when a driver crosses an H3 boundary; k-ring(cell, 1) reads during rider matching.",
        },
      },
      {
        id: "dm-trips",
        name: "trips",
        storageEngine: "Multi-Region Distributed NoSQL / Sharded SQL",
        partitionOrIndexKey: "Partition Key: city_id; Clustering/PK: trip_id",
        fields: [
          { name: "trip_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "city_id", type: "VARCHAR(32)", constraint: "SHARD KEY NOT NULL" },
          { name: "rider_id", type: "UUID", constraint: "NOT NULL" },
          { name: "driver_id", type: "UUID", constraint: "NULLABLE" },
          { name: "status", type: "VARCHAR(24)", constraint: "NOT NULL" },
          { name: "home_region", type: "VARCHAR(24)", constraint: "NOT NULL" },
          { name: "updated_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Ghi mỗi bước chuyển trạng thái chuyến và nhân bản bất đồng bộ/quorum sang Region dự phòng.",
          en: "Updated on trip state transitions and replicated to standby/peer regions for failover continuity.",
        },
      },
    ],
    baselineArchitecture: {
      id: "cs08-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Đơn vùng (Single Region A — Có SPOF)",
        en: "Baseline (Single Region A Deployment — SPOF)",
      },
      summary: {
        vi: "Global Load Balancer chỉ trỏ về một cụm Dispatch tại Region A và một SQL Database đơn lẻ — toàn bộ khu vực mất kết nối ngay khi Region A gặp sự cố.",
        en: "Global Load Balancer routes all traffic to a single Region A Dispatch App and SQL Database — creating a single point of failure upon regional outage.",
      },
      architecturalHighlights: [
        {
          vi: "Chi phí thấp và không có độ trễ nhân bản liên vùng (cross-region replication).",
          en: "Minimal infrastructure cost and zero cross-region replication latency.",
        },
        {
          vi: "Toàn bộ khóa ghép cặp nằm cục bộ trên một nút dữ liệu duy nhất.",
          en: "Driver matching locks remain strictly local within a single datastore.",
        },
      ],
      tradeOffSummary: {
        vi: "Khi Region A sập (node_crash), độ khả dụng rớt về 0% cho đến khi khởi động lại thủ công.",
        en: "If Region A crashes, availability drops to 0% until manual recovery completes.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs08-baseline",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Riders & Drivers",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 95,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "global-lb",
            kind: "load_balancer",
            label: "Global Edge LB",
            position: { x: 34, y: 50 },
            config: {
              strategy: "round_robin",
              healthCheckEnabled: true,
              healthCheckIntervalMs: 300,
              unhealthyThreshold: 1,
              healthyThreshold: 2,
            },
          },
          {
            id: "app-region-a",
            kind: "app_server",
            label: "Dispatch App (Region A)",
            position: { x: 58, y: 50 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              strategy: "round_robin",
            },
          },
          {
            id: "db-region-a",
            kind: "sql_database",
            label: "Trip DB (Region A)",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 10,
              writeRatio: 0.4,
              writeLatencyMs: 16,
            },
          },
        ],
        connections: [
          { id: "e-c-lb", sourceId: "client", targetId: "global-lb", baseLatencyMs: 6, protocol: "http" },
          { id: "e-lb-a", sourceId: "global-lb", targetId: "app-region-a", baseLatencyMs: 4, protocol: "http" },
          { id: "e-a-db", sourceId: "app-region-a", targetId: "db-region-a", baseLatencyMs: 3, protocol: "sql" },
        ],
        groups: [
          {
            id: "region-a",
            kind: "region",
            label: "Region A (Primary)",
            colorHex: "#38bdf8",
            memberNodeIds: ["app-region-a", "db-region-a"],
          },
        ],
      },
    },
    scaledArchitecture: {
      id: "cs08-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Multi-Region Active-Active + Geo Redis H3 Index",
        en: "Scaled (Multi-Region Active-Active + Geo Redis H3 Index)",
      },
      summary: {
        vi: "Triển khai hai Region A & B song song sau Global Load Balancer có health check chu kỳ ngắn, mỗi vùng sở hữu cụm Dispatch, H3 Geo Cache và lớp dữ liệu dự phòng.",
        en: "Runs parallel Region A and Region B stacks behind a fast health-checked Global Load Balancer, pairing H3 Geo Redis caches with regional trip databases for seamless regional failover.",
      },
      architecturalHighlights: [
        {
          vi: "Global LB phát hiện Region A sập trong ~200ms và dồn 100% lưu lượng sang Region B mà không gián đoạn dịch vụ.",
          en: "Global LB detects Region A failure within ~200ms and shifts 100% of traffic to Region B automatically.",
        },
        {
          vi: "Geo Redis Cache giữ chỉ mục H3/Geohash nóng trong RAM để tìm tài xế trong < 5ms.",
          en: "Geo Redis Cache serves hot H3/Geohash driver cells from RAM in < 5ms.",
        },
      ],
      tradeOffSummary: {
        vi: "Chi phí hạ tầng tăng do nhân đôi compute/dữ liệu và phát sinh phụ phí đồng bộ liên vùng (multi-region overhead), nhưng đổi lại khả dụng cao khi mất cả một Region.",
        en: "Higher infrastructure and cross-region replication cost, justified by continuous availability during full regional outages.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs08-scaled-multiregion",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Riders & Drivers",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 95,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "global-lb",
            kind: "load_balancer",
            label: "Global Anycast LB",
            position: { x: 26, y: 50 },
            config: {
              strategy: "least_connections",
              healthCheckEnabled: true,
              healthCheckIntervalMs: 200,
              unhealthyThreshold: 1,
              healthyThreshold: 2,
            },
          },
          {
            id: "app-region-a",
            kind: "app_server",
            label: "Dispatch App (Region A)",
            position: { x: 48, y: 26 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 120,
              processingLatencyMs: 12,
              strategy: "round_robin",
              retryEnabled: true,
              retryMaxRetries: 1,
              retryBaseDelayMs: 20,
            },
          },
          {
            id: "geo-cache-a",
            kind: "cache",
            label: "H3 Geo Redis A",
            position: { x: 68, y: 20 },
            config: {
              hitRate: 0.85,
              hitLatencyMs: 2,
              missLatencyMs: 8,
              capacity: 96,
              ttlMs: 4000,
              evictionPolicy: "lru",
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              keySpaceSize: 32,
              missTargetNodeId: "db-region-a",
            },
          },
          {
            id: "db-region-a",
            kind: "sql_database",
            label: "Trip Primary (Region A)",
            position: { x: 86, y: 28 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 10,
              writeRatio: 0.4,
              writeLatencyMs: 16,
            },
          },
          {
            id: "app-region-b",
            kind: "app_server",
            label: "Dispatch App (Region B)",
            position: { x: 48, y: 74 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              strategy: "round_robin",
              retryEnabled: true,
              retryMaxRetries: 1,
              retryBaseDelayMs: 20,
            },
          },
          {
            id: "geo-cache-b",
            kind: "cache",
            label: "H3 Geo Redis B",
            position: { x: 68, y: 80 },
            config: {
              hitRate: 0.85,
              hitLatencyMs: 2,
              missLatencyMs: 8,
              capacity: 96,
              ttlMs: 4000,
              evictionPolicy: "lru",
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              keySpaceSize: 32,
              missTargetNodeId: "db-region-b",
            },
          },
          {
            id: "db-region-b",
            kind: "database_replica",
            label: "Trip Standby DB (Region B)",
            position: { x: 86, y: 72 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 11,
              replicaLagMs: 120,
              isTerminal: true,
            },
          },
        ],
        connections: [
          { id: "e-c-lb", sourceId: "client", targetId: "global-lb", baseLatencyMs: 6, protocol: "http" },
          { id: "e-lb-a", sourceId: "global-lb", targetId: "app-region-a", baseLatencyMs: 4, protocol: "http" },
          { id: "e-lb-b", sourceId: "global-lb", targetId: "app-region-b", baseLatencyMs: 8, protocol: "http" },
          { id: "e-a-ca", sourceId: "app-region-a", targetId: "geo-cache-a", baseLatencyMs: 2, protocol: "cache" },
          { id: "e-ca-dba", sourceId: "geo-cache-a", targetId: "db-region-a", baseLatencyMs: 3, protocol: "sql" },
          { id: "e-b-cb", sourceId: "app-region-b", targetId: "geo-cache-b", baseLatencyMs: 2, protocol: "cache" },
          { id: "e-cb-dbb", sourceId: "geo-cache-b", targetId: "db-region-b", baseLatencyMs: 3, protocol: "sql" },
        ],
        groups: [
          {
            id: "region-a",
            kind: "region",
            label: "Region A (Primary)",
            colorHex: "#38bdf8",
            memberNodeIds: ["app-region-a", "geo-cache-a", "db-region-a"],
          },
          {
            id: "region-b",
            kind: "region",
            label: "Region B (Failover)",
            colorHex: "#a78bfa",
            memberNodeIds: ["app-region-b", "geo-cache-b", "db-region-b"],
          },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "cs08-alt-cell-az-pool",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Multi-AZ Standby Pool + Circuit Breaker + NoSQL Sharded",
          en: "Alternative: Multi-AZ Standby Dispatch Pool + Circuit Breaker + Sharded NoSQL",
        },
        summary: {
          vi: "Thay vì nhân đôi hạ tầng qua hai Region địa lý xa nhau, sử dụng hai Availability Zone trong cùng một khu vực (Multi-AZ) với Circuit Breaker & NoSQL phân tán.",
          en: "Instead of full cross-region duplication, deploys a Multi-AZ standby Dispatch Pool protected by a Circuit Breaker on top of a sharded NoSQL trip store.",
        },
        architecturalHighlights: [
          {
            vi: "Tránh phụ phí đồng bộ liên vùng và giữ độ trễ giữa các AZ cực thấp (< 2ms).",
            en: "Avoids wide-area cross-region replication lag and multi-region egress surcharges while keeping inter-AZ latency < 2ms.",
          },
          {
            vi: "Circuit Breaker + Retry tự động cô lập cụm lỗi nhanh trước khi đầy hàng đợi.",
            en: "Circuit Breaker and Retries rapidly isolate degraded dispatch nodes before queues overflow.",
          },
        ],
        tradeOffSummary: {
          vi: "Chi phí thấp hơn và đồng bộ dữ liệu chặt chẽ hơn Multi-Region, nhưng không chống chịu được thảm họa mất điện/mạng toàn bộ một Region lớn.",
          en: "Lower cost and tighter consistency than Multi-Region, though vulnerable if an entire geographic cloud region goes offline.",
        },
        document: {
          schemaVersion: 2,
          presetKey: "cs08-alt-multiaz",
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Riders & Drivers",
              position: { x: 10, y: 50 },
              config: { arrivalKind: "poisson", rps: 95, requestTimeoutMs: 3500 },
            },
            {
              id: "global-lb",
              kind: "load_balancer",
              label: "AZ-Aware LB",
              position: { x: 28, y: 50 },
              config: {
                strategy: "least_connections",
                healthCheckEnabled: true,
                healthCheckIntervalMs: 200,
                unhealthyThreshold: 1,
                healthyThreshold: 2,
              },
            },
            {
              id: "app-region-a",
              kind: "app_server",
              label: "Dispatch Pool (AZ-1)",
              position: { x: 50, y: 28 },
              config: { maxConcurrency: 24, maxQueueDepth: 120, processingLatencyMs: 12, strategy: "round_robin" },
            },
            {
              id: "cb-standby",
              kind: "circuit_breaker",
              label: "Dispatch Circuit Breaker",
              position: { x: 46, y: 72 },
              config: {
                circuitBreakerEnabled: true,
                cbFailureThreshold: 3,
                cbOpenDurationMs: 2000,
                cbHalfOpenSuccessThreshold: 2,
                retryEnabled: true,
                retryMaxRetries: 2,
                retryBaseDelayMs: 20,
                strategy: "round_robin",
              },
            },
            {
              id: "app-standby",
              kind: "microservice",
              label: "Standby Pool (AZ-2)",
              position: { x: 64, y: 72 },
              config: { maxConcurrency: 24, maxQueueDepth: 120, processingLatencyMs: 13, strategy: "round_robin" },
            },
            {
              id: "nosql-trips",
              kind: "nosql_database",
              label: "Sharded NoSQL Trips",
              position: { x: 86, y: 50 },
              config: { maxConcurrency: 32, connectionPoolSize: 32, processingLatencyMs: 8, writeRatio: 0.45, writeLatencyMs: 12 },
            },
          ],
          connections: [
            { id: "e-c-lb", sourceId: "client", targetId: "global-lb", baseLatencyMs: 5, protocol: "http" },
            { id: "e-lb-az1", sourceId: "global-lb", targetId: "app-region-a", baseLatencyMs: 2, protocol: "http" },
            { id: "e-lb-cb", sourceId: "global-lb", targetId: "cb-standby", baseLatencyMs: 2, protocol: "http" },
            { id: "e-cb-az2", sourceId: "cb-standby", targetId: "app-standby", baseLatencyMs: 2, protocol: "grpc" },
            { id: "e-az1-db", sourceId: "app-region-a", targetId: "nosql-trips", baseLatencyMs: 3, protocol: "tcp" },
            { id: "e-az2-db", sourceId: "app-standby", targetId: "nosql-trips", baseLatencyMs: 3, protocol: "tcp" },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-spof-region",
        component: { vi: "Điểm lỗi đơn (SPOF) đơn Region", en: "Single-Region Dispatch SPOF" },
        symptom: {
          vi: "Khi nút điều phối Region A bị sập, 100% yêu cầu đặt xe sau đó thất bại hoàn toàn.",
          en: "When the Region A dispatch cluster crashes, 100% of subsequent ride requests fail immediately.",
        },
        rootCause: {
          vi: "Global LB không có target dự phòng ở Region/AZ khác để chuyển lưu lượng sang.",
          en: "The Global Load Balancer has no secondary healthy backend pool to fail over to.",
        },
        mitigation: {
          vi: "Triển khai cụm dự phòng (Region B hoặc Standby AZ Pool) sau Load Balancer có health check chu kỳ nhanh (100–300ms).",
          en: "Provision a secondary failover pool (Region B or Standby Pool) behind a fast-probing health-checked Load Balancer.",
        },
      },
      {
        id: "bn-double-dispatch",
        component: { vi: "Tranh chấp khóa ghép tài xế (Double Dispatch)", en: "Driver Lock Contention & Double Dispatch" },
        symptom: {
          vi: "Hai yêu cầu đặt xe gần nhau cùng gửi offer tới một tài xế dẫn tới hủy chuyến hàng loạt.",
          en: "Concurrent nearby ride requests offer the same driver simultaneously, triggering acceptance races and cancellations.",
        },
        rootCause: {
          vi: "Đọc danh sách tài xế rảnh rồi cập nhật trạng thái không nằm trong một thao tác nguyên tử.",
          en: "Non-atomic read-then-update sequences across candidate driver state.",
        },
        mitigation: {
          vi: "Dùng Redis Lua script / conditional update khóa tài xế ở trạng thái OFFERED với TTL ngắn 10–15 giây trước khi đẩy offer.",
          en: "Acquire an atomic TTL-bounded OFFERED lease (via Redis Lua or CAS) before dispatching the trip offer.",
        },
      },
      {
        id: "bn-geo-hotcell",
        component: { vi: "Điểm nóng ô H3 (Sân bay / Sân vận động tan tầm)", en: "H3 Hot-Cell Saturation (Airports & Stadiums)" },
        symptom: {
          vi: "Một ô H3 chứa hàng nghìn hành khách đặt xe cùng lúc làm nghẽn một shard Redis Geo.",
          en: "A single H3 cell covering an airport or concert exit overwhelms one spatial shard.",
        },
        rootCause: {
          vi: "Phân mảnh theo ô H3 cố định khiến toàn bộ tải điểm nóng dồn vào một partition duy nhất.",
          en: "Fixed spatial cell sharding concentrates extreme localized demand onto a single partition.",
        },
        mitigation: {
          vi: "Chia nhỏ độ phân giải H3 tại các vùng mật độ cao (adaptive cell splitting) và áp dụng hàng đợi ảo (virtual queue) ở sân bay.",
          en: "Use finer H3 resolution cells in dense hotspots and route airport pickups through dedicated FIFO dispatch queues.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-region-a-crash",
        title: {
          vi: "Mất kết nối hoàn toàn Region A giữa giờ cao điểm",
          en: "Complete Region A Compute Outage",
        },
        description: {
          vi: "Node app-region-a gặp sự cố sập hoàn toàn (node_crash) tại thời điểm 1200ms.",
          en: "The primary regional dispatch node (app-region-a) crashes completely at 1200ms.",
        },
        expectedImpact: {
          vi: "Kiến trúc Baseline đơn Region mất toàn bộ khả dụng sau mốc 1200ms; kiến trúc Scaled chuyển toàn bộ sang Region B trong một chu kỳ health check.",
          en: "Single-region Baseline drops to ~0% availability after 1200ms; Scaled automatically shifts traffic to Region B within one health-check interval.",
        },
        mitigationStrategy: {
          vi: "Active-Active Multi-Region hoặc Standby Pool kết hợp health check chu kỳ ngắn (200ms) và retry có giới hạn.",
          en: "Active-Active Multi-Region or Standby Pool with short health-check intervals (200ms) and bounded retries.",
        },
        faults: [
          {
            id: "f-crash-region-a",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "app_server", index: 0 },
            startAtMs: 1200,
          },
        ],
      },
      {
        id: "fs-edge-packet-drop",
        title: {
          vi: "Suy giảm kết nối mạng (Packet Loss 25%) từ LB tới cụm chính",
          en: "25% Packet Loss on Primary Upstream Link",
        },
        description: {
          vi: "Đường truyền từ Load Balancer tới cụm Dispatch đầu tiên bị rớt gói 25% tại 1000ms.",
          en: "The network link from the Load Balancer to the primary dispatch upstream suffers 25% packet loss at 1000ms.",
        },
        expectedImpact: {
          vi: "Yêu cầu qua kết nối lỗi bị rớt nếu không có retry; với Least Connections + Retry trên App/CB, tỷ lệ hoàn tất vẫn giữ ở mức cao.",
          en: "Requests across the degraded link fail without retries; combining Least Connections with bounded retries preserves high completion rate.",
        },
        mitigationStrategy: {
          vi: "Bật Exponential Backoff Retry kèm Idempotency-Key và theo dõi lỗi mạng để cách ly nhánh suy giảm.",
          en: "Enable bounded Exponential Backoff Retries with Idempotency-Keys and circuit-break degraded upstream links.",
        },
        faults: [
          {
            id: "f-lb-drop",
            kind: "packet_drop",
            targetSelector: { by: "edge_from_kind", sourceKind: "load_balancer", index: 0 },
            startAtMs: 1000,
            magnitude: 0.25,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-fare-manipulation",
        threat: {
          vi: "Giả mạo báo giá cước hoặc lộ trình để trả tiền thấp hơn",
          en: "Fare Quote Manipulation & Route Spoofing",
        },
        impact: {
          vi: "Thất thoát doanh thu nền tảng và thu nhập tài xế.",
          en: "Direct revenue leakage and driver payout disputes.",
        },
        defense: {
          vi: "Ký số quoteToken (HMAC/JWT có TTL ngắn 2 phút) tại server khi báo giá và đối chiếu khoảng cách thực tế khi kết thúc chuyến.",
          en: "Sign fare quotes server-side with a short-lived HMAC/JWT token and reconcile final fare against server-verified GPS distance.",
        },
      },
      {
        id: "sec-ws-hijack",
        threat: {
          vi: "Lạm dụng luồng WebSocket đẩy GPS giả hoặc làm ngập kết nối",
          en: "WebSocket Location Stream Spoofing & Connection Flooding",
        },
        impact: {
          vi: "Làm sai lệch vị trí xe hiển thị trên bản đồ toàn thành phố hoặc cạn kiệt file descriptor ở Edge.",
          en: "Corrupts live city-wide supply maps or exhausts edge connection descriptors.",
        },
        defense: {
          vi: "Giới hạn tốc độ frame theo mỗi driver_id, bắt buộc chứng thực JWT/mTLS khi mở socket và kiểm tra tính liên tục vật lý của tọa độ.",
          en: "Enforce per-driver frame rate limits, require JWT/mTLS on socket upgrade, and validate physical coordinate continuity.",
        },
      },
      {
        id: "sec-rider-safety",
        threat: {
          vi: "Truy cập trái phép lịch sử di chuyển và điểm đón/trả nhạy cảm",
          en: "Unauthorized Access to Rider Trip & Location History",
        },
        impact: {
          vi: "Vi phạm quyền riêng tư vị trí nghiêm trọng của người dùng.",
          en: "Severe personal location tracking and privacy breach.",
        },
        defense: {
          vi: "Mã hóa dữ liệu tĩnh (at-rest), áp dụng ABAC kiểm tra quyền sở hữu chuyến đi và tách PII khỏi bảng phân tích lộ trình ẩn danh.",
          en: "Encrypt trip stores at rest, enforce strict trip-ownership authorization, and strip PII from anonymized analytics streams.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Chi phí nhân đôi cụm Compute & DB dự phòng ở Region B cộng thêm phụ phí điều phối/nhân bản liên vùng.",
          en: "Active-Active redundant Compute and Standby DB capacity in Region B plus cross-region replication overhead.",
        },
        {
          vi: "Kết nối WebSocket bền vững liên tục từ hàng trăm nghìn thiết bị tài xế đòi hỏi tầng Edge/LB chịu tải kết nối đồng thời lớn.",
          en: "Long-lived WebSocket connections from hundreds of thousands of drivers requiring high-connection-count Edge capacity.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Xung đột dữ liệu (split-brain) nếu hai Region cùng cho phép khóa một tài xế khi đứt cáp liên vùng — cần định tuyến mỗi thành phố về một Home Region ưu tiên.",
          en: "Split-brain risk if two regions independently lock the same driver during a partition — pin each city shard to an authoritative Home Region with ordered failover.",
        },
        {
          vi: "Phải liên tục diễn tập GameDay tắt Region (chaos testing) để chắc chắn DNS/LB và standby DB thật sự tiếp nhận tải trơn tru.",
          en: "Requires regular regional GameDay chaos drills to verify that health checks, failover routing, and standby DB promotion actually work under load.",
        },
      ],
      sizingGuidance: {
        vi: "Các thành phố nhỏ có thể khởi đầu bằng Multi-AZ Standby Pool để tiết kiệm chi phí liên vùng; các đô thị trọng điểm cần Multi-Region Active-Active hoặc Regional Failover tự động.",
        en: "Smaller markets can start with Multi-AZ Standby Pools to avoid cross-region surcharges, reserving full Multi-Region Active-Active failover for tier-1 metro hubs.",
      },
      pricingAssumptionNote: {
        vi: "Ước tính chi phí trong mô phỏng bao gồm phụ phí +$120/tháng cho mỗi vùng Region bổ sung theo quy ước giáo dục của SystemVerse, không đại diện bảng giá cloud thực tế.",
        en: "Modeled simulation estimates include a fixed +$120/month multi-region educational overhead per extra region group and do not represent live cloud provider pricing.",
      },
    },
    practiceChallenge: {
      id: "ch-08-regional-failover",
      title: {
        vi: "Phục hồi sau sự cố sập Region/Node mà không làm gián đoạn dịch vụ",
        en: "Recover from a Regional/Node Outage Without Losing Availability",
      },
      prompt: {
        vi: "Hệ thống khởi đầu chỉ có một nút Dispatch (`app-region-a`) đứng sau Global Load Balancer. Tại mốc 1200ms, sự cố `node_crash` làm sập hoàn toàn `app-region-a`, khiến độ khả dụng trong cửa sổ sự cố rơi về ~0%. Hãy thiết kế cơ chế chịu lỗi (chuyển vùng sang Region B hoặc dựng Standby Pool có Circuit Breaker + Retry) và tinh chỉnh health check để giữ độ khả dụng cửa sổ sự cố >= 80% trong giới hạn ngân sách.",
        en: "The starter topology places a single Dispatch node (`app-region-a`) behind the Global Load Balancer. At 1200ms, a `node_crash` fault terminates `app-region-a`, collapsing failure-window availability near 0%. Add redundancy (Multi-Region Region B failover OR a Standby Dispatch Pool with Circuit Breaker + Retries) and tune health checks to keep failure-window availability >= 80% within budget.",
      },
      scenarioDescription: {
        vi: "Tải Poisson ổn định 95 RPS trong 4.5 giây; nút `app-region-a` bị crash hoàn toàn tại 1200ms.",
        en: "Steady 95 RPS Poisson ride-matching load over 4.5s; `app-region-a` experiences a hard `node_crash` at 1200ms.",
      },
      seed: 8008,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "poisson",
        rps: 95,
        requestTimeoutMs: 3500,
      },
      faultRules: [
        {
          id: "fault-region-a-crash",
          kind: "node_crash",
          targetSelector: { by: "node_id", id: "app-region-a" },
          startAtMs: 1200,
        },
      ],
      starterDocument: {
        schemaVersion: 2,
        presetKey: "cs08-challenge-starter",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Riders & Drivers",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 95,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "global-lb",
            kind: "load_balancer",
            label: "Global Edge LB",
            position: { x: 32, y: 50 },
            config: {
              strategy: "round_robin",
              healthCheckEnabled: true,
              healthCheckIntervalMs: 800,
              unhealthyThreshold: 1,
              healthyThreshold: 2,
            },
          },
          {
            id: "app-region-a",
            kind: "app_server",
            label: "Dispatch App (Region A)",
            position: { x: 56, y: 30 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              strategy: "round_robin",
              retryEnabled: false,
            },
          },
          {
            id: "db-region-a",
            kind: "sql_database",
            label: "Trip DB (Region A)",
            position: { x: 84, y: 30 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 10,
              writeRatio: 0.4,
              writeLatencyMs: 16,
            },
          },
        ],
        connections: [
          { id: "c-client-lb", sourceId: "client", targetId: "global-lb", baseLatencyMs: 6, protocol: "http" },
          { id: "c-lb-a", sourceId: "global-lb", targetId: "app-region-a", baseLatencyMs: 4, protocol: "http" },
          { id: "c-a-db", sourceId: "app-region-a", targetId: "db-region-a", baseLatencyMs: 3, protocol: "sql" },
        ],
        groups: [
          {
            id: "region-a",
            kind: "region",
            label: "Region A (Primary)",
            colorHex: "#38bdf8",
            memberNodeIds: ["app-region-a", "db-region-a"],
          },
        ],
      },
      optionalModules: [
        {
          id: "mod-region-b-failover",
          label: {
            vi: "Triển khai Region B Active-Active Failover (App + DB Replica)",
            en: "Deploy Region B Active-Active Failover (App + DB Replica)",
          },
          description: {
            vi: "Bổ sung cụm Dispatch App và Database Replica ở Region B để Global LB tự động chuyển toàn bộ tải khi Region A sập.",
            en: "Adds a second regional Dispatch App and DB Replica in Region B so Global LB reroutes traffic upon Region A failure.",
          },
          tradeOffNote: {
            vi: "Kháng được sự cố mất cả một Region địa lý hoàn toàn, nhưng chịu phụ phí đa vùng và độ trễ mạng xa hơn một chút.",
            en: "Survives full regional outages cleanly, at higher multi-region infrastructure cost and slightly higher cross-region latency.",
          },
          addNodes: [
            {
              id: "app-region-b",
              kind: "app_server",
              label: "Dispatch App (Region B)",
              position: { x: 56, y: 74 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 120,
                processingLatencyMs: 15,
                strategy: "round_robin",
              },
            },
            {
              id: "db-region-b",
              kind: "database_replica",
              label: "Trip DB Replica (Region B)",
              position: { x: 84, y: 74 },
              config: {
                maxConcurrency: 20,
                connectionPoolSize: 20,
                maxQueueDepth: 120,
                processingLatencyMs: 11,
                replicaLagMs: 120,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            { id: "c-lb-b", sourceId: "global-lb", targetId: "app-region-b", baseLatencyMs: 8, protocol: "http" },
            { id: "c-b-dbb", sourceId: "app-region-b", targetId: "db-region-b", baseLatencyMs: 3, protocol: "sql" },
          ],
          addGroups: [
            {
              id: "region-b",
              kind: "region",
              label: "Region B (Failover)",
              colorHex: "#a78bfa",
              memberNodeIds: ["app-region-b", "db-region-b"],
            },
          ],
        },
        {
          id: "mod-secondary-dispatch-pool",
          label: {
            vi: "Thêm Standby Dispatch Pool + Circuit Breaker nội vùng",
            en: "Add Secondary Standby Dispatch Pool + Circuit Breaker",
          },
          description: {
            vi: "Bổ sung một cụm microservice điều phối dự phòng bảo vệ bởi Circuit Breaker + Retry, dùng chung Trip DB.",
            en: "Adds a standby Dispatch Microservice pool shielded by a Circuit Breaker + Retry policy sharing the Trip DB.",
          },
          tradeOffNote: {
            vi: "Tiết kiệm chi phí hơn nhân đôi cả Region + DB mới, nhưng không bảo vệ được nếu toàn bộ Data Center Region A mất điện.",
            en: "More cost-efficient than duplicating an entire region + DB, though it shares Trip DB fate if the whole region loses power.",
          },
          addNodes: [
            {
              id: "cb-dispatch",
              kind: "circuit_breaker",
              label: "Dispatch Circuit Breaker",
              position: { x: 45, y: 74 },
              config: {
                circuitBreakerEnabled: true,
                cbFailureThreshold: 3,
                cbOpenDurationMs: 2000,
                cbHalfOpenSuccessThreshold: 2,
                retryEnabled: true,
                retryMaxRetries: 2,
                retryBaseDelayMs: 20,
                strategy: "round_robin",
              },
            },
            {
              id: "app-standby",
              kind: "microservice",
              label: "Standby Dispatch Pool",
              position: { x: 64, y: 74 },
              config: {
                maxConcurrency: 24,
                maxQueueDepth: 140,
                processingLatencyMs: 14,
                strategy: "round_robin",
              },
            },
          ],
          addConnections: [
            { id: "c-lb-cb", sourceId: "global-lb", targetId: "cb-dispatch", baseLatencyMs: 3, protocol: "http" },
            { id: "c-cb-std", sourceId: "cb-dispatch", targetId: "app-standby", baseLatencyMs: 2, protocol: "grpc" },
            { id: "c-std-db", sourceId: "app-standby", targetId: "db-region-a", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
        {
          id: "mod-geo-redis-index",
          label: {
            vi: "Thêm H3 Geo Redis Cache giảm tải truy vấn vị trí",
            en: "Add H3 Geo Redis Cache for Spatial Lookups",
          },
          description: {
            vi: "Đặt Redis Cache phục vụ chỉ mục ô H3 trước Trip DB của Region A.",
            en: "Places an in-memory Redis cache for hot H3 cells ahead of the Region A Trip DB.",
          },
          tradeOffNote: {
            vi: "Giảm độ trễ đọc và tải SQL, nhưng bản thân cache đơn lẻ không giải quyết được sập nút App.",
            en: "Lowers read latency and DB pressure, though caching alone cannot mitigate an App node crash.",
          },
          removeConnectionIds: ["c-a-db"],
          addNodes: [
            {
              id: "geo-redis",
              kind: "cache",
              label: "H3 Geo Redis",
              position: { x: 70, y: 16 },
              config: {
                hitRate: 0.85,
                hitLatencyMs: 2,
                missLatencyMs: 8,
                capacity: 96,
                ttlMs: 4000,
                evictionPolicy: "lru",
                writePolicy: "cache_aside",
                singleflightEnabled: true,
                keySpaceSize: 32,
                missTargetNodeId: "db-region-a",
              },
            },
          ],
          addConnections: [
            { id: "c-a-geo", sourceId: "app-region-a", targetId: "geo-redis", baseLatencyMs: 2, protocol: "cache" },
            { id: "c-geo-db", sourceId: "geo-redis", targetId: "db-region-a", baseLatencyMs: 2, protocol: "sql" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-hc-interval",
          label: { vi: "Chu kỳ Health Check của Global LB", en: "Global LB Health Check Interval" },
          description: {
            vi: "Khoảng thời gian giữa các lần kiểm tra sức khỏe cụm Dispatch (ms). Chu kỳ ngắn giúp phát hiện sập nhanh hơn.",
            en: "Probe interval (ms) used by Global LB to detect crashed upstreams faster.",
          },
          controlType: "range",
          targetNodeKind: "load_balancer",
          configKey: "healthCheckIntervalMs",
          defaultValue: 800,
          min: 100,
          max: 1500,
          step: 100,
          unit: "ms",
        },
        {
          id: "lever-lb-strategy",
          label: { vi: "Thuật toán cân bằng tải Global LB", en: "Global LB Routing Strategy" },
          description: {
            vi: "Chiến lược phân phối tải giữa các vùng hoặc cụm dự phòng.",
            en: "Routing algorithm across healthy regional/standby dispatch pools.",
          },
          controlType: "select",
          targetNodeKind: "load_balancer",
          configKey: "strategy",
          defaultValue: "round_robin",
          options: [
            { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
            { value: "least_connections", label: { vi: "Least Connections", en: "Least Connections" } },
            { value: "weighted_round_robin", label: { vi: "Weighted Round Robin", en: "Weighted Round Robin" } },
          ],
        },
        {
          id: "lever-app-concurrency",
          label: { vi: "Concurrency mỗi nút Dispatch App", en: "Dispatch App Concurrency" },
          description: {
            vi: "Số luồng xử lý đồng thời trên mỗi App Server (cần đủ lớn khi một vùng gánh 100% tải).",
            en: "Worker concurrency per App Server so a surviving region can absorb 100% failover load.",
          },
          controlType: "range",
          targetNodeKind: "app_server",
          configKey: "maxConcurrency",
          defaultValue: 20,
          min: 10,
          max: 40,
          step: 2,
          unit: "workers",
        },
        {
          id: "lever-retry-enabled",
          label: { vi: "Bật Retry trên App Server", en: "Enable App Retry Policy" },
          description: {
            vi: "Cho phép App thử lại các lỗi nhất thời xuống tầng dữ liệu.",
            en: "Enables bounded retries on transient downstream failures.",
          },
          controlType: "boolean",
          targetNodeKind: "app_server",
          configKey: "retryEnabled",
          defaultValue: false,
        },
      ],
      criteria: {
        minSettledRequests: 350,
        minFailureWindowAvailabilityPct: 80,
        maxP95LatencyMs: 110,
        maxErrorRate: 0.15,
        maxModeledMonthlyCostUsd: 820,
      },
      verifiedSolutions: [
        {
          id: "sol-multi-region-active-active",
          name: {
            vi: "Phương án A: Multi-Region Active-Active Failover (Region A + Region B)",
            en: "Approach A: Multi-Region Active-Active Failover (Region A + Region B)",
          },
          summary: {
            vi: "Chạy song song Region A & Region B với chu kỳ Health Check 200ms và tăng sức chứa App lên 24 để Region B gánh trọn 95 RPS khi Region A sập.",
            en: "Runs active-active Region A and Region B behind a 200ms health-checked LB with App concurrency tuned to 24 so Region B seamlessly absorbs all 95 RPS.",
          },
          tradeOffAnalysis: {
            vi: "Chịu được thảm họa mất cả Region (kể cả database vùng đó), nhưng tốn phụ phí đa vùng và độ trễ mạng liên vùng cao hơn.",
            en: "Provides true regional disaster resilience including DB redundancy, at higher modeled monthly cost and cross-region network latency.",
          },
          activeModuleIds: ["mod-region-b-failover"],
          leverValues: {
            "lever-hc-interval": 200,
            "lever-lb-strategy": "least_connections",
            "lever-app-concurrency": 24,
            "lever-retry-enabled": true,
          },
        },
        {
          id: "sol-standby-pool-cb",
          name: {
            vi: "Phương án B: Standby Dispatch Pool + Circuit Breaker + Health Check 200ms",
            en: "Approach B: Secondary Standby Pool + Circuit Breaker + 200ms Health Check",
          },
          summary: {
            vi: "Kết hợp cụm Standby Dispatch Pool bảo vệ bằng Circuit Breaker/Retry với Global LB kiểm tra sức khỏe 200ms để nhanh chóng gánh tải thay nút hỏng.",
            en: "Pairs a secondary Standby Dispatch Pool behind a Circuit Breaker + Retry wrapper with 200ms LB health probes for rapid in-region failover.",
          },
          tradeOffAnalysis: {
            vi: "Chi phí hàng tháng rẻ hơn rõ rệt so với Multi-Region đầy đủ, đổi lại không có bản sao DB ở Region khác nếu thảm họa xảy ra ở cấp độ khu vực địa lý.",
            en: "Substantially cheaper monthly footprint than full Multi-Region, trading off geographical DB independence during full regional blackouts.",
          },
          activeModuleIds: ["mod-secondary-dispatch-pool"],
          leverValues: {
            "lever-hc-interval": 200,
            "lever-lb-strategy": "least_connections",
            "lever-app-concurrency": 24,
            "lever-retry-enabled": true,
          },
        },
      ],
      tradeOffReflection: {
        vi: "So sánh hai lời giải hợp lệ cho thấy rõ bài toán đánh đổi Kinh tế vs Phạm vi chịu lỗi (Blast Radius): Phương án A (Multi-Region) bảo vệ được cả trường hợp đứt cáp/mất điện toàn vùng với chi phí cao hơn, còn Phương án B (Standby Pool + Circuit Breaker) tối ưu chi phí để chống sập cụm compute nội vùng.",
        en: "Comparing these two passing topologies highlights the Cost vs. Blast-Radius trade-off: Approach A (Multi-Region) survives full geographic region loss at higher cost, while Approach B (Standby Pool + Circuit Breaker) protects against compute-node outages economically.",
      },
    },
    quiz: [
      {
        id: "q8-1",
        question: {
          vi: "Tại sao hệ thống gọi xe thường chia chỉ mục vị trí tài xế theo ô H3 hoặc Geohash thay vì quét toàn bảng SQL bằng công thức Haversine?",
          en: "Why do ride-hailing backends index drivers by H3 cells or Geohash prefixes instead of scanning SQL tables with Haversine distance?",
        },
        conceptTag: "geospatial-indexing",
        options: [
          {
            id: "a",
            text: {
              vi: "Vì ô H3/Geohash biến bài toán tìm kiếm 2D thành tra cứu khóa 1D O(1) trên tập ô lân cận (k-ring).",
              en: "H3/Geohash converts 2D proximity searches into O(1) 1D hash lookups across a bounded k-ring of neighbor cells.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì H3 tự động tính luôn cước phí khuyến mãi và thuế VAT.",
              en: "Because H3 automatically computes surge fares and VAT taxes.",
            },
            whyWrong: {
              vi: "H3 chỉ là chỉ mục không gian hình lục giác, không liên quan đến logic tính giá.",
              en: "H3 is purely a hexagonal spatial indexing grid, unrelated to pricing rules.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì H3 không cần cập nhật khi tài xế di chuyển trên đường.",
              en: "Because H3 never needs updates while a driver is moving.",
            },
            whyWrong: {
              vi: "Hệ thống vẫn phải cập nhật khi tài xế di chuyển, nhất là lúc chuyển sang ô H3 kế tiếp.",
              en: "Driver coordinates and cell memberships still update continuously as drivers move.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Chia bề mặt thành các ô lưới (như H3 lục giác đều khoảng cách tâm) giúp chỉ cần truy vấn ô trung tâm và 6 ô xung quanh thay vì tính khoảng cách tới hàng trăm nghìn tài xế.",
          en: "Tessellating cities into uniform hexagonal H3 cells lets matching query only the origin cell and its 6 k-ring neighbors instead of scanning every driver.",
        },
      },
      {
        id: "q8-2",
        question: {
          vi: "Chu kỳ Health Check của Global Load Balancer ảnh hưởng thế nào khi `app-region-a` bị crash đột ngột?",
          en: "How does the Global Load Balancer's health-check interval affect availability when `app-region-a` crashes abruptly?",
        },
        conceptTag: "health-check-failover",
        options: [
          {
            id: "a",
            text: {
              vi: "Chu kỳ dài làm LB tiếp tục định tuyến nhiều request vào nút đã chết trước khi rút nút khỏi pool dự phòng.",
              en: "A long interval causes the LB to keep sending requests to the dead node for longer before draining it.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Chu kỳ càng dài thì khả dụng khi xảy ra lỗi càng cao vì giảm tải probe.",
              en: "Longer intervals always maximize failure-window availability by saving probe bandwidth.",
            },
            whyWrong: {
              vi: "Giảm một ít bandwidth probe không bù lại được hàng trăm request lỗi bị gửi vào node đã sập trong lúc chờ phát hiện.",
              en: "Minor probe savings are dwarfed by failed user requests routed into an undetected crashed node.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Health check chỉ kiểm tra Database chứ không kiểm tra App Server.",
              en: "Health checks only inspect databases and never target App Servers.",
            },
            whyWrong: {
              vi: "Load Balancer kiểm tra trực tiếp sức khỏe của các upstream App Server/Gateway đứng ngay sau nó.",
              en: "Load Balancers actively probe their immediate upstream App Server targets.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Thời gian phát hiện lỗi tỷ lệ thuận với `healthCheckIntervalMs * unhealthyThreshold`; giảm chu kỳ kiểm tra giúp rút ngắn đáng kể cửa sổ mất dịch vụ.",
          en: "Detection latency scales with `healthCheckIntervalMs * unhealthyThreshold`; shorter probe intervals sharply shrink the outage window.",
        },
      },
      {
        id: "q8-3",
        question: {
          vi: "Tại sao hệ thống cần cấp phát 'offer lease' có TTL ngắn cho tài xế trong bước ghép cặp?",
          en: "Why should the dispatch engine acquire a short-TTL 'offer lease' on a driver during trip matching?",
        },
        conceptTag: "atomic-matching",
        options: [
          {
            id: "a",
            text: {
              vi: "Để tránh gửi cùng một tài xế cho hai hành khách cùng lúc, nhưng vẫn tự động giải phóng tài xế nếu tài xế không phản hồi.",
              en: "To prevent offering the same driver to two riders simultaneously while auto-releasing the driver if the offer times out.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Để giữ kết nối WebSocket mở vĩnh viễn không cần ping.",
              en: "To keep WebSocket connections alive forever without heartbeats.",
            },
            whyWrong: {
              vi: "Offer lease là khóa nghiệp vụ trên trạng thái tài xế, không thay thế heartbeat mạng.",
              en: "An offer lease is a domain-level state lock, not a transport-level keepalive.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Để xóa lịch sử chuyến đi cũ của tài xế.",
              en: "To purge historical trips completed by the driver.",
            },
            whyWrong: {
              vi: "Lịch sử chuyến đi được lưu bền vững để đối soát và kế toán.",
              en: "Historical trip records are persisted for auditing and payouts.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Khóa nguyên tử kèm TTL (ví dụ 12 giây) ngăn double-dispatch đồng thời bảo đảm tài xế không bị kẹt ở trạng thái OFFERED mãi mãi nếu app tài xế mất mạng.",
          en: "An atomic TTL-bounded lock (e.g., 12 seconds) prevents double-dispatch while ensuring a disconnected driver app never remains stuck in OFFERED forever.",
        },
      },
      {
        id: "q8-4",
        question: {
          vi: "Đánh đổi chính giữa Multi-Region Active-Active và Multi-AZ Standby Pool cùng một Region là gì?",
          en: "What is the core trade-off between Multi-Region Active-Active and a single-region Multi-AZ Standby Pool?",
        },
        conceptTag: "multi-region-tradeoffs",
        options: [
          {
            id: "a",
            text: {
              vi: "Multi-Region chống chịu được thảm họa mất cả vùng địa lý nhưng chi phí cao hơn và phức tạp hơn về đồng bộ dữ liệu.",
              en: "Multi-Region survives full geographic region blackouts at higher cost and cross-region data-sync complexity.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Multi-AZ Standby Pool luôn có độ trễ tới người dùng ở châu lục khác thấp hơn Multi-Region.",
              en: "A single-region Multi-AZ pool always gives lower latency to users on distant continents.",
            },
            whyWrong: {
              vi: "Multi-Region giúp đặt compute gần người dùng ở nhiều khu vực địa lý khác nhau nên độ trễ liên lục địa thấp hơn.",
              en: "Multi-Region places compute closer to dispersed users, lowering wide-area latency.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Multi-Region không bao giờ cần Load Balancer hay Health Check.",
              en: "Multi-Region architectures eliminate the need for Load Balancers and Health Checks.",
            },
            whyWrong: {
              vi: "Multi-Region phụ thuộc chặt chẽ vào Global DNS/Anycast LB và health checks để định tuyến chuyển vùng.",
              en: "Multi-Region relies heavily on Global DNS/Anycast Load Balancers and health checks for failover.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Multi-Region nâng cấp phạm vi chịu lỗi lên mức thảm họa toàn vùng, đổi lấy chi phí hạ tầng, chi phí truyền liên vùng và bài toán nhất quán phân tán.",
          en: "Multi-Region expands fault tolerance to regional disasters while introducing extra compute/egress cost and cross-region consistency complexity.",
        },
      },
      {
        id: "q8-5",
        question: {
          vi: "Vì sao các vùng còn sống (surviving Region) phải có dư công suất (headroom) ngay cả ở trạng thái bình thường?",
          en: "Why must surviving regions maintain spare capacity headroom during normal operation?",
        },
        conceptTag: "failover-headroom",
        options: [
          {
            id: "a",
            text: {
              vi: "Nếu chạy 90% tải bình thường, khi Region kia sập và dồn tải sang, Region còn lại sẽ quá tải dây chuyền (cascading overload).",
              en: "If regions run near 90% utilization normally, absorbing failover traffic from a crashed peer triggers cascading overload.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Để trình duyệt web không hiển thị biểu đồutilization.",
              en: "To prevent monitoring dashboards from displaying utilization charts.",
            },
            whyWrong: {
              vi: "Headroom là yêu cầu kỹ thuật chống sập dây chuyền khi failover, không liên quan giao diện giám sát.",
              en: "Headroom is a capacity-engineering requirement against failover cascading, not a dashboard quirk.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì thuật toán Round Robin bắt buộc số luồng phải lớn hơn 100.",
              en: "Because Round Robin requires concurrency > 100 to initialize.",
            },
            whyWrong: {
              vi: "Round Robin hoạt động với mọi mức concurrency hợp lệ.",
              en: "Round Robin works regardless of pool concurrency.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Trong cấu hình Active-Active N=2 vùng, mỗi vùng lý tưởng nên vận hành <= 40–45% công suất đỉnh để khi 1 vùng mất hoàn toàn, vùng còn lại gánh 100% tải mà vẫn giữ SLO độ trễ.",
          en: "In a 2-region Active-Active setup, running each region below ~45% peak capacity ensures the survivor can absorb 100% of total traffic without breaching latency SLOs.",
        },
      },
    ],
    references: [
      {
        id: "ref-h3",
        title: "H3: Uber's Hexagonal Hierarchical Spatial Index",
        source: "H3 Open Source Documentation",
        url: "https://h3geo.org/docs/",
        kind: "documentation",
        note: {
          vi: "Tài liệu chính thức về hệ thống lưới lục giác H3 và các phép toán k-ring lân cận.",
          en: "Official documentation on the H3 hexagonal hierarchical spatial grid and k-ring neighbor operations.",
        },
      },
      {
        id: "ref-aws-multiregion",
        title: "Multi-Region Application Architecture & Failover Patterns",
        source: "AWS Architecture Center",
        url: "https://docs.aws.amazon.com/whitepapers/latest/aws-multi-region-fundamentals/aws-multi-region-fundamentals.html",
        kind: "documentation",
        note: {
          vi: "Phân tích mô hình Active-Active, Pilot Light, RPO/RTO và chuyển vùng DNS/Anycast.",
          en: "Reference covering Active-Active, standby strategies, RPO/RTO targets, and global routing failover.",
        },
      },
      {
        id: "ref-sre-book",
        title: "Site Reliability Engineering — Handling Overload & Cascading Failures",
        source: "Google SRE Book",
        url: "https://sre.google/sre-book/addressing-cascading-failures/",
        kind: "book",
        note: {
          vi: "Nguyên lý giữ headroom dự phòng, circuit breaking và chống quá tải dây chuyền khi failover.",
          en: "Principles on failover capacity headroom, circuit breaking, and preventing cascading overload.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Mô phỏng xem mỗi yêu cầu đặt xe và tìm tài xế là một đơn vị lưu lượng đồng nhất, bỏ qua sự khác biệt gói tin WebSocket dài hạn với REST API ngắn hạn.",
          en: "The simulation models matching and location queries as uniform discrete requests rather than separate long-lived WebSocket streams and short REST calls.",
        },
        {
          vi: "Chuyển vùng Multi-Region trong mô phỏng được điều phối qua Global Load Balancer health check ở cấp độ mili-giây thay vì độ trễ TTL DNS thực tế (có thể kéo dài hàng chục giây).",
          en: "Multi-region failover is driven by sub-second Load Balancer health checks rather than real-world DNS TTL propagation delays.",
        },
        {
          vi: "Không mô phỏng giao thức đồng thuận Raft/Paxos chi tiết cho việc nhân bản dữ liệu xuyên lục địa.",
          en: "Cross-region data replication and consensus protocols (Raft/Paxos) are abstracted into replica lag and multi-region cost overhead.",
        },
      ],
      limitations: [
        {
          vi: "Khi Region A sập hoàn toàn, các chuyến đi đang trong bộ nhớ của nút lỗi nếu chưa đồng bộ kịp sang Region B sẽ bị mất hoặc cần cơ chế khôi phục từ nhật ký giao dịch.",
          en: "In-flight requests held inside a crashed node fail immediately; durable cross-region trip recovery relies on persistent replicated storage not modeled per-field in DES.",
        },
        {
          vi: "Thuật toán ghép cặp H3 k-ring và đấu giá tài xế theo bán kính chỉ được mô hình hóa thông qua độ trễ dịch vụ và tỷ lệ hit của Geo Cache.",
          en: "H3 k-ring spatial scanning and driver dispatch auctions are represented via service latency distributions and Geo cache hit rates.",
        },
        {
          vi: "Các thông số tải (95 RPS) được thu nhỏ phục vụ thí nghiệm tương tác trong trình duyệt.",
          en: "Traffic rates (95 RPS) are scaled down for deterministic interactive browser simulation.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham chiếu mang tính giáo dục (Educational Reference Architecture) minh họa các nguyên lý thiết kế hệ thống gọi xe và chuyển vùng chịu lỗi; KHÔNG phải mô tả kiến trúc nội bộ của bất kỳ doanh nghiệp gọi xe nào.",
        en: "This is an educational reference architecture illustrating geospatial indexing and multi-region failover principles; it does NOT claim or describe the internal implementation of any named ride-hailing company.",
      },
    },
  },

  // =========================================================================
  // CASE STUDY #9: SOCIAL MEDIA NEWS FEED
  // =========================================================================
  {
    schemaVersion: CASE_STUDY_SCHEMA_VERSION,
    id: "cs-09-social-media-news-feed",
    number: 9,
    slug: "social-media-news-feed",
    category: "web-scale",
    difficulty: "advanced",
    estimatedMinutes: 45,
    title: {
      vi: "Hệ thống Bảng tin Mạng xã hội (News Feed)",
      en: "Social Media News Feed",
    },
    subtitle: {
      vi: "Fan-out on Write vs Fan-out on Read, mô hình lai cho Celebrity, Redis Timeline Cache và Singleflight chống bão Hot-Key",
      en: "Fan-out on write vs fan-out on read, hybrid celebrity model, Redis timeline cache, and singleflight hot-key protection",
    },
    summary: {
      vi: "Phân tích kiến trúc bảng tin quy mô lớn với độ chênh lệch đọc/ghi khổng lồ: kết hợp Redis Timeline Cache + Singleflight chống stampede khi người nổi tiếng đăng bài, sử dụng Message Broker/Worker cho Fan-out bất đồng bộ (Push) cho tài khoản thường và trộn động (Pull) cho tài khoản triệu follower.",
      en: "Large-scale social news feed architecture under extreme read-heavy skew: pairing a Redis Timeline Cache with Singleflight against celebrity hot-key stampedes, async Broker/Worker fan-out-on-write for regular authors, and dynamic fan-out-on-read merging for mega-celebrities.",
    },
    tags: [
      "news-feed",
      "fan-out",
      "celebrity-problem",
      "redis-timeline",
      "singleflight",
      "cqrs",
    ],
    relatedLessonSlugs: [
      "cache-stampede-and-penetration",
      "publish-subscribe",
      "cqrs-and-event-sourcing",
      "read-replicas",
      "kafka-partitions",
    ],
    defaultSeed: 9009,
    defaultDurationMs: 4000,
    comparisonTrafficProfile: {
      arrivalKind: "poisson",
      rps: 130,
      requestTimeoutMs: 3500,
    },
    problemStatement: {
      vi: "Hệ thống Bảng tin Mạng xã hội (News Feed) phải tổng hợp hàng trăm triệu bài đăng mỗi ngày thành danh sách cá nhân hóa cho hàng chục triệu người dùng đang lướt ứng dụng liên tục. Thách thức cốt lõi nằm ở 'Bài toán Celebrity' (bất đối xứng bậc đồ thị theo dõi): nếu dùng thuần Fan-out on Write (đẩy trước ID bài đăng vào hộp thư Redis của từng follower), một ngôi sao có 50 triệu follower đăng một bài sẽ kích hoạt 50 triệu lượt ghi gây tắc nghẽn broker hàng giờ; ngược lại nếu dùng thuần Fan-out on Read (JOIN trực tiếp các tài khoản đang theo dõi trên SQL khi mở app), Primary DB sẽ sụp đổ tức thì dưới hàng trăm nghìn QPS đọc. Giải pháp chuẩn công nghiệp là mô hình lai (Hybrid Push/Pull), Redis Timeline Cache có Singleflight và Read Replica.",
      en: "A Social Media News Feed aggregates millions of daily posts into personalized timelines for tens of millions of scrolling users. The defining challenge is the 'Celebrity Problem' (power-law follower skew): pure Fan-out on Write (pushing post IDs into every follower's Redis inbox) triggers 50M writes when a mega-celebrity posts, choking async workers; pure Fan-out on Read (JOINing followed authors in SQL on every feed refresh) instantly melts the Primary DB under massive read QPS. Production systems combine a Hybrid Push/Pull pipeline with Redis Timeline Caches, Singleflight hot-key coalescing, and Read Replicas.",
    },
    functionalRequirements: [
      {
        vi: "Đăng bài viết mới (văn bản, đính kèm media URL từ Object Storage/CDN) và kích hoạt phân phối bảng tin theo thời gian thực.",
        en: "Publish new posts (text + Object Storage/CDN media pointers) and trigger near-real-time timeline distribution.",
      },
      {
        vi: "Lấy trang bảng tin cá nhân hóa (home feed pagination theo cursor) trộn bài viết từ bạn bè thông thường và tài khoản nổi tiếng.",
        en: "Fetch cursor-paginated personalized home timelines merging regular followee timelines and mega-celebrity posts.",
      },
      {
        vi: "Quản lý quan hệ theo dõi (Follow / Unfollow) và phân loại tự động tác giả thường vs Celebrity theo ngưỡng follower.",
        en: "Manage Follow/Unfollow graph edges and automatically classify regular authors vs. mega-celebrities by follower threshold.",
      },
      {
        vi: "Chống bão truy vấn (Cache Stampede) khi hàng loạt người dùng cùng tải bài viết nóng vừa đăng của Celebrity.",
        en: "Prevent cache stampedes when millions of followers simultaneously fetch a newly published celebrity post.",
      },
      {
        vi: "Ẩn/xóa bài viết hoặc hủy theo dõi phản ánh nhanh trên bảng tin mà không cần quét lại toàn bộ cơ sở dữ liệu.",
        en: "Propagate post deletions, privacy changes, and unfollows without expensive full-table scans.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ trễ tải bảng tin p99 < 150 ms ngay cả trong lưu lượng đỉnh điểm sau sự kiện nóng.",
        en: "Feed fetch p99 latency < 150 ms even under celebrity viral traffic spikes.",
      },
      {
        vi: "Giảm tỷ lệ tải đọc/ghi đánh thẳng vào Primary SQL DB xuống dưới 25% tổng lượng request thông qua Cache, CDN và Replica.",
        en: "Keep Primary SQL DB request load ratio below 25% of total traffic via Timeline Cache, CDN, and Read Replicas.",
      },
      {
        vi: "Chấp nhận eventual consistency vài giây cho thời điểm bài mới xuất hiện trên bảng tin follower (P95 fan-out lag < 5s).",
        en: "Eventual consistency of a few seconds is acceptable for follower feed appearance (p95 fan-out propagation < 5s).",
      },
      {
        vi: "Tính sẵn sàng cao: nếu Timeline Redis bị miss một phần hoặc một shard worker chậm, vẫn có thể fallback về Read Replica hoặc kết quả cũ.",
        en: "High availability: partial Redis misses or slow fan-out shards gracefully fall back to Read Replicas or slightly stale caches.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-read-write",
        metric: { vi: "Tỷ lệ Đọc / Tạo bài viết", en: "Feed Read / Post Write Ratio" },
        value: "100 : 1 (cực kỳ lệch về đọc)",
        rationale: {
          vi: "Người dùng mở bảng tin hàng chục lần mỗi ngày nhưng chỉ đăng trung bình vài bài một tuần.",
          en: "Users refresh their home feed dozens of times daily while authoring relatively few posts.",
        },
      },
      {
        id: "ta-fanout-skew",
        metric: { vi: "Phân phối số lượng Follower", en: "Follower Distribution Skew" },
        value: "99.9% users < 5K followers; 0.1% > 1M followers",
        rationale: {
          vi: "Quy luật lũy thừa (Power-law) khiến chi phí Fan-out on Write cho 0.1% tài khoản lớn hơn 99.9% phần còn lại cộng lại.",
          en: "Power-law skew makes push fan-out for the top 0.1% costlier than the remaining 99.9% combined.",
        },
      },
      {
        id: "ta-feed-size",
        metric: { vi: "Số lượng ID bài viết giữ trong mỗi Redis Timeline", en: "Cached Timeline Window Size" },
        value: "500 post_ids per active user",
        rationale: {
          vi: "Hơn 95% phiên lướt tin không vượt quá vài trăm bài đầu tiên; phần sâu hơn đọc thẳng DB Replica.",
          en: "Over 95% of browsing sessions stay within the top few hundred posts; deeper scroll falls back to DB Replicas.",
        },
      },
      {
        id: "ta-hotkey",
        metric: { vi: "Xung truy vấn Hot-Key Celebrity", en: "Celebrity Hot-Key Concurrency" },
        value: "10,000+ concurrent fetches on viral post_id",
        rationale: {
          vi: "Đòi hỏi Singleflight tại tầng Redis/App và Edge CDN cho nội dung media công khai.",
          en: "Requires Singleflight coalescing at the Redis/App tier plus CDN edge caching for public media/post payloads.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "cap-feed-qps",
        category: "qps",
        label: { vi: "QPS đọc Bảng tin giờ cao điểm", en: "Peak Feed Read QPS" },
        formula: "10M DAU * 15 refreshes / 86,400s * 3 peak",
        result: "~5,200 QPS (each pulling ~20 hydrated posts)",
        note: {
          vi: "Nếu mỗi feed read chạm SQL JOIN, tải thực tế lên DB sẽ vượt 100K queries/s — bắt buộc phải có Redis Timeline Cache.",
          en: "Un-cached SQL JOINs at 5,200 QPS would trigger >100K DB queries/s — making Redis Timeline Caching mandatory.",
        },
      },
      {
        id: "cap-redis-ram",
        category: "memory",
        label: { vi: "RAM cụm Redis Timeline Cache", en: "Redis Timeline Cache RAM" },
        formula: "10M active users * 500 post_ids * 16 bytes (ID + score)",
        result: "~80 GB across sharded Redis cluster",
        note: {
          vi: "Chỉ lưu post_id + timestamp score trong Redis Sorted Set (ZSET), nội dung bài viết (hydration) cache tách biệt theo post_id.",
          en: "Only stores post_id + timestamp score in Redis Sorted Sets (ZSET); post payloads hydrate from a separate post cache.",
        },
      },
      {
        id: "cap-fanout-tps",
        category: "compute",
        label: { vi: "Lưu lượng Fan-out Worker (Hybrid)", en: "Hybrid Fan-out Worker Throughput" },
        formula: "1,000 normal posts/s * 300 avg followers (excluding celebs)",
        result: "~300,000 ZADD ops/sec async",
        note: {
          vi: "Loại bỏ các Celebrity khỏi luồng Push giúp công việc của Fan-out Worker giảm đi hàng chục lần.",
          en: "Excluding mega-celebrities from push fan-out cuts async worker ZADD volume by orders of magnitude.",
        },
      },
      {
        id: "cap-media-bw",
        category: "bandwidth",
        label: { vi: "Băng thông ảnh/video trên bảng tin", en: "Feed Media Delivery Bandwidth" },
        formula: "5,200 feeds/s * 500 KB media thumbnails",
        result: "~2.6 GB/s (~20.8 Gbps) via CDN",
        note: {
          vi: "90%+ băng thông này phải do CDN Edge phục vụ trực tiếp từ Object Storage.",
          en: "90%+ of media payload traffic must offload to Edge CDN backed by Object Storage.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-get-feed",
        method: "GET",
        path: "/v1/feed/home",
        summary: {
          vi: "Lấy danh sách bài viết đã trộn sẵn (Hybrid Push Timeline + Celebrity Pull) theo cursor.",
          en: "Retrieve cursor-paginated home timeline combining precomputed Redis inbox and live celebrity pulls.",
        },
        requestSummary: "Query: cursor?, limit=20; Header: Authorization",
        responseSummary: "200 OK { items: HydratedPost[], nextCursor, cacheSource }",
        idempotencyOrAuthNote: {
          vi: "Sử dụng keyset cursor pagination (created_at, post_id) thay cho OFFSET để tránh lệch trang khi có bài mới.",
          en: "Uses keyset cursor pagination rather than OFFSET to prevent duplicate/skipped items when new posts arrive.",
        },
      },
      {
        id: "api-create-post",
        method: "POST",
        path: "/v1/posts",
        summary: {
          vi: "Lưu bài đăng mới vào Primary DB và đẩy sự kiện vào Fan-out Broker nếu không phải tài khoản Celebrity.",
          en: "Persist a new post to Primary DB and publish a fan-out event to the Message Broker for non-celebrity authors.",
        },
        requestSummary: "Header: Idempotency-Key; Body: { content, mediaKeys[], visibility }",
        responseSummary: "201 Created { postId, createdAt, fanoutMode: 'PUSH' | 'PULL_ONLY' }",
        idempotencyOrAuthNote: {
          vi: "Idempotency-Key tránh đăng trùng bài viết khi mạng di động retry.",
          en: "Idempotency-Key prevents duplicate post publication during mobile retries.",
        },
      },
      {
        id: "api-get-post-batch",
        method: "GET",
        path: "/v1/posts/batch",
        summary: {
          vi: "Hydrate chi tiết nội dung và số lượt thích/bình luận cho tập post_id có bảo vệ Singleflight.",
          en: "Batch-hydrate post content and engagement counters for a list of post IDs with Singleflight coalescing.",
        },
        requestSummary: "Query: ids=p1,p2,...,p20",
        responseSummary: "200 OK { postsById: Record<string, PostDto> }",
        idempotencyOrAuthNote: {
          vi: "Đọc ưu tiên Post Redis Cache / CDN; miss mới fallback về Read Replica.",
          en: "Reads Post Redis Cache / Edge CDN first, falling back to Read Replicas only on cache miss.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-posts",
        name: "posts",
        storageEngine: "Sharded SQL / Distributed NoSQL + Post Redis Cache",
        partitionOrIndexKey: "PK (post_id — Snowflake ID); Index (author_id, created_at DESC)",
        fields: [
          { name: "post_id", type: "BIGINT (Snowflake)", constraint: "PRIMARY KEY" },
          { name: "author_id", type: "BIGINT", constraint: "NOT NULL INDEXED" },
          { name: "body", type: "TEXT", constraint: "NOT NULL" },
          { name: "media_urls", type: "JSONB", constraint: "NULLABLE" },
          { name: "is_celebrity_author", type: "BOOLEAN", constraint: "NOT NULL DEFAULT false" },
          { name: "created_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Ghi mới tại Primary DB theo Snowflake ID tăng dần; đọc đa số từ Post Cache và Celebrity Pull Replica.",
          en: "Time-ordered Snowflake ID writes hit Primary DB; reads serve primarily from Post Cache and Celebrity Pull Replicas.",
        },
      },
      {
        id: "dm-timeline-zset",
        name: "user_timeline_inbox",
        storageEngine: "Sharded Redis Sorted Set (ZSET)",
        partitionOrIndexKey: "Key timeline:{user_id}; Score = created_at_ms; Member = post_id",
        fields: [
          { name: "user_id", type: "BIGINT", constraint: "SHARD KEY" },
          { name: "post_id", type: "BIGINT", constraint: "ZSET MEMBER" },
          { name: "score_ms", type: "FLOAT64", constraint: "ZSET SCORE" },
        ],
        accessPattern: {
          vi: "ZREVRANGE theo trang lấy 20 post_id mới nhất trong < 2ms; Fan-out Worker gọi ZADD + ZREMRANGEBYRANK giữ tối đa 500 bài.",
          en: "ZREVRANGE reads top 20 post IDs in < 2ms; Fan-out Workers execute ZADD + ZREMRANGEBYRANK capping at 500 items.",
        },
      },
      {
        id: "dm-follow-graph",
        name: "follow_edges",
        storageEngine: "Graph/Relational Store + Redis Set",
        partitionOrIndexKey: "PK (follower_id, followee_id); Reverse Index (followee_id)",
        fields: [
          { name: "follower_id", type: "BIGINT", constraint: "NOT NULL" },
          { name: "followee_id", type: "BIGINT", constraint: "NOT NULL" },
          { name: "followee_is_celeb", type: "BOOLEAN", constraint: "NOT NULL" },
          { name: "created_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Fan-out Worker đọc tập follower của tác giả thường; Feed Service chỉ pull danh sách rất nhỏ các followee_is_celeb = true.",
          en: "Fan-out Workers query follower lists for normal authors; Feed Service queries only the small subset of followee_is_celeb = true per user.",
        },
      },
    ],
    baselineArchitecture: {
      id: "cs09-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Khởi đầu (Fan-out on Read trực tiếp từ Primary SQL)",
        en: "Baseline (Pure Fan-out on Read hitting Primary SQL)",
      },
      summary: {
        vi: "Mỗi lần người dùng mở bảng tin, Feed App gọi thẳng vào Primary SQL DB để JOIN bài viết và đồ thị theo dõi — nhanh chóng sụp đổ dưới lưu lượng Celebrity.",
        en: "Every home feed fetch queries Primary SQL DB directly for follower-post JOINs — saturating the database immediately under celebrity read traffic.",
      },
      architecturalHighlights: [
        {
          vi: "Không tốn bộ nhớ Redis Timeline hay worker bất đồng bộ; bài mới hiển thị ngay tức thì (zero fan-out lag).",
          en: "Requires no timeline cache memory or background fan-out workers; posts appear immediately on read.",
        },
        {
          vi: "Dễ xử lý khi người dùng follow hoặc unfollow tài khoản lớn.",
          en: "Follow/unfollow mutations require zero inbox backfill or cleanup.",
        },
      ],
      tradeOffSummary: {
        vi: "Primary SQL DB chịu 100% tải đọc lẫn ghi, đẩy p99 latency lên rất cao và nghẽn queue ngay ở tải vừa phải.",
        en: "Primary SQL absorbs 100% of read and write traffic, spiking p99 latency and queue depth under modest load.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs09-baseline",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Feed Readers & Posters",
            position: { x: 12, y: 50 },
            config: { arrivalKind: "poisson", rps: 130, requestTimeoutMs: 3500 },
          },
          {
            id: "feed-gw",
            kind: "api_gateway",
            label: "Feed Gateway",
            position: { x: 34, y: 50 },
            config: { maxConcurrency: 60, maxQueueDepth: 250, processingLatencyMs: 3, strategy: "round_robin" },
          },
          {
            id: "feed-app",
            kind: "app_server",
            label: "Feed Service",
            position: { x: 58, y: 50 },
            config: { maxConcurrency: 16, maxQueueDepth: 150, processingLatencyMs: 14, strategy: "round_robin" },
          },
          {
            id: "feed-primary-db",
            kind: "sql_database",
            label: "Primary Social SQL",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 4,
              connectionPoolSize: 4,
              maxQueueDepth: 150,
              processingLatencyMs: 30,
              latencyDistribution: "lognormal",
              latencyJitterMs: 8,
              writeRatio: 0.25,
              writeLatencyMs: 44,
            },
          },
        ],
        connections: [
          { id: "e-c-gw", sourceId: "client", targetId: "feed-gw", baseLatencyMs: 6, protocol: "http" },
          { id: "e-gw-app", sourceId: "feed-gw", targetId: "feed-app", baseLatencyMs: 3, protocol: "http" },
          { id: "e-app-db", sourceId: "feed-app", targetId: "feed-primary-db", baseLatencyMs: 4, protocol: "sql" },
        ],
      },
    },
    scaledArchitecture: {
      id: "cs09-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng (Hybrid Push/Pull: Redis Timeline + Singleflight + Fan-out Broker + Replica)",
        en: "Scaled (Hybrid Push/Pull: Redis Timeline + Singleflight + Fan-out Broker + Replica)",
      },
      summary: {
        vi: "Kết hợp Redis Timeline Cache bật Singleflight chống hot-key stampede, Read Replica phục vụ Celebrity pull & cache miss, cùng Kafka/Broker + Worker đẩy tin bất đồng bộ.",
        en: "Combines a Singleflight-enabled Redis Timeline Cache, a Read Replica for celebrity pulls and cache misses, and a partitioned Message Broker + Worker pool for asynchronous push fan-out.",
      },
      architecturalHighlights: [
        {
          vi: "Singleflight gộp hàng nghìn yêu cầu miss cùng bài Celebrity thành 1 lần truy vấn gốc.",
          en: "Singleflight coalesces concurrent celebrity hot-key misses into a single origin query.",
        },
        {
          vi: "Tách hoàn toàn luồng đọc (Timeline Redis + Read Replica) khỏi Primary Social SQL.",
          en: "Completely shields Primary Social SQL from feed-read pressure via Timeline Redis and Read Replicas.",
        },
      ],
      tradeOffSummary: {
        vi: "Đạt p99 thấp và tải Primary DB cực nhỏ, đổi lại cần quản lý ngưỡng phân loại Celebrity và chi phí RAM cụm Redis Timeline.",
        en: "Delivers low p99 latency and minimal Primary DB load, trading off celebrity classification logic and sharded Redis memory cost.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs09-scaled-hybrid",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Feed Readers & Posters",
            position: { x: 10, y: 50 },
            config: { arrivalKind: "poisson", rps: 130, requestTimeoutMs: 3500 },
          },
          {
            id: "feed-gw",
            kind: "api_gateway",
            label: "Feed Gateway",
            position: { x: 26, y: 50 },
            config: { maxConcurrency: 72, maxQueueDepth: 280, processingLatencyMs: 3, strategy: "round_robin" },
          },
          {
            id: "feed-app",
            kind: "app_server",
            label: "Hybrid Feed Service",
            position: { x: 46, y: 50 },
            config: { maxConcurrency: 28, maxQueueDepth: 160, processingLatencyMs: 10, strategy: "round_robin" },
          },
          {
            id: "timeline-redis",
            kind: "cache",
            label: "Timeline Redis (Singleflight)",
            position: { x: 68, y: 24 },
            config: {
              hitRate: 0.9,
              hitLatencyMs: 2,
              missLatencyMs: 8,
              capacity: 96,
              ttlMs: 10000,
              evictionPolicy: "lru",
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              keySpaceSize: 32,
              missTargetNodeId: "feed-replica",
            },
          },
          {
            id: "feed-replica",
            kind: "database_replica",
            label: "Celebrity Pull Replica",
            position: { x: 88, y: 24 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              maxQueueDepth: 140,
              processingLatencyMs: 9,
              replicaLagMs: 140,
              isTerminal: true,
            },
          },
          {
            id: "feed-primary-db",
            kind: "sql_database",
            label: "Primary Social SQL",
            position: { x: 68, y: 54 },
            config: {
              maxConcurrency: 12,
              connectionPoolSize: 12,
              maxQueueDepth: 120,
              processingLatencyMs: 12,
              writeRatio: 0.5,
              writeLatencyMs: 20,
            },
          },
          {
            id: "fanout-broker",
            kind: "message_broker",
            label: "Fan-out Broker",
            position: { x: 68, y: 82 },
            config: {
              maxConcurrency: 32,
              maxQueueDepth: 500,
              processingLatencyMs: 4,
              partitionCount: 8,
              consumerCount: 4,
              dlqEnabled: true,
              strategy: "round_robin",
            },
          },
          {
            id: "fanout-worker",
            kind: "worker",
            label: "Fan-out Push Workers",
            position: { x: 88, y: 82 },
            config: { maxConcurrency: 20, maxQueueDepth: 160, processingLatencyMs: 12 },
          },
        ],
        connections: [
          { id: "e-c-gw", sourceId: "client", targetId: "feed-gw", baseLatencyMs: 6, protocol: "http" },
          { id: "e-gw-app", sourceId: "feed-gw", targetId: "feed-app", baseLatencyMs: 2, protocol: "http" },
          { id: "e-app-redis", sourceId: "feed-app", targetId: "timeline-redis", baseLatencyMs: 2, protocol: "cache" },
          { id: "e-redis-rep", sourceId: "timeline-redis", targetId: "feed-replica", baseLatencyMs: 3, protocol: "sql" },
          { id: "e-app-db", sourceId: "feed-app", targetId: "feed-primary-db", baseLatencyMs: 3, protocol: "sql" },
          { id: "e-app-mq", sourceId: "feed-app", targetId: "fanout-broker", baseLatencyMs: 2, protocol: "amqp" },
          { id: "e-mq-wrk", sourceId: "fanout-broker", targetId: "fanout-worker", baseLatencyMs: 2, protocol: "amqp" },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "cs09-alt-cdn-read-replica",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Fan-out on Read + CDN Edge Cache + Read Replicas",
          en: "Alternative: Fan-out on Read + CDN Edge Cache + Read Replicas",
        },
        summary: {
          vi: "Không xây dựng hạ tầng Fan-out Push Broker cồng kềnh; thay vào đó hấp thụ phần lớn tải đọc công khai/trending ở CDN Edge và mở rộng tầng đọc qua SQL Read Replica.",
          en: "Avoids maintaining an async push fan-out broker pipeline by offloading public/celebrity reads at an Edge CDN and scaling timeline pulls across Read Replicas.",
        },
        architecturalHighlights: [
          {
            vi: "Không bao giờ gặp lỗi kẹt hàng đợi fan-out khi Celebrity hàng chục triệu follower đăng bài.",
            en: "Completely immune to write-amplification queues when mega-celebrities publish posts.",
          },
          {
            vi: "Kiến trúc vận hành đơn giản hơn, nhất quán bài viết nhanh hơn.",
            en: "Simpler operational topology with fresher post visibility without inbox backfill lag.",
          },
        ],
        tradeOffSummary: {
          vi: "Tốn chi phí băng thông/hit CDN và độ trễ cá nhân hóa sâu phụ thuộc nhiều vào hiệu năng Read Replica.",
          en: "Higher CDN dependency and personalized timeline merges remain heavier on Read Replicas for long-tail users.",
        },
        document: {
          schemaVersion: 2,
          presetKey: "cs09-alt-pull-cdn",
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Feed Readers & Posters",
              position: { x: 10, y: 50 },
              config: { arrivalKind: "poisson", rps: 130, requestTimeoutMs: 3500 },
            },
            {
              id: "media-cdn",
              kind: "cdn",
              label: "Edge Feed & Media CDN",
              position: { x: 28, y: 50 },
              config: {
                hitRate: 0.82,
                hitLatencyMs: 3,
                missLatencyMs: 12,
                capacity: 128,
                ttlMs: 12000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                keySpaceSize: 32,
                missTargetNodeId: "feed-gw",
              },
            },
            {
              id: "feed-gw",
              kind: "api_gateway",
              label: "Feed Gateway",
              position: { x: 46, y: 50 },
              config: { maxConcurrency: 60, maxQueueDepth: 240, processingLatencyMs: 3, strategy: "round_robin" },
            },
            {
              id: "feed-app",
              kind: "app_server",
              label: "Pull Feed Service",
              position: { x: 64, y: 50 },
              config: { maxConcurrency: 24, maxQueueDepth: 140, processingLatencyMs: 10, strategy: "round_robin" },
            },
            {
              id: "feed-replica",
              kind: "database_replica",
              label: "Feed Read Replica",
              position: { x: 86, y: 30 },
              config: { maxConcurrency: 20, connectionPoolSize: 20, processingLatencyMs: 9, replicaLagMs: 140, isTerminal: true },
            },
            {
              id: "feed-primary-db",
              kind: "sql_database",
              label: "Primary Social SQL",
              position: { x: 86, y: 70 },
              config: { maxConcurrency: 12, connectionPoolSize: 12, processingLatencyMs: 14, writeRatio: 0.4, writeLatencyMs: 22 },
            },
          ],
          connections: [
            { id: "e-c-cdn", sourceId: "client", targetId: "media-cdn", baseLatencyMs: 5, protocol: "http" },
            { id: "e-cdn-gw", sourceId: "media-cdn", targetId: "feed-gw", baseLatencyMs: 4, protocol: "http" },
            { id: "e-gw-app", sourceId: "feed-gw", targetId: "feed-app", baseLatencyMs: 2, protocol: "http" },
            { id: "e-app-rep", sourceId: "feed-app", targetId: "feed-replica", baseLatencyMs: 3, protocol: "sql" },
            { id: "e-app-db", sourceId: "feed-app", targetId: "feed-primary-db", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-celeb-fanout",
        component: { vi: "Khuếch đại ghi (Fan-out Write Amplification)", en: "Celebrity Fan-out Write Amplification" },
        symptom: {
          vi: "Mỗi khi tài khoản hàng chục triệu follower đăng bài, hàng đợi Broker tăng vọt và người dùng thường bị trễ tin hàng chục phút.",
          en: "Whenever a mega-celebrity posts, async broker queues explode and regular authors suffer multi-minute timeline delays.",
        },
        rootCause: {
          vi: "Áp dụng đồng nhất chiến lược Push cho mọi tác giả bất kể số lượng follower.",
          en: "Uniformly applying fan-out-on-write regardless of author follower count.",
        },
        mitigation: {
          vi: "Chuyển sang mô hình lai (Hybrid): Push cho tài khoản thường, bỏ qua Push và thực hiện Pull + Cache đối với Celebrity.",
          en: "Adopt Hybrid fan-out: push asynchronously for regular users and bypass push for celebrities via cached pull merging.",
        },
      },
      {
        id: "bn-hotkey-stampede",
        component: { vi: "Bão Cache Hot-Key khi bài viết lan truyền (Viral)", en: "Hot-Key Stampede on Viral Celebrity Posts" },
        symptom: {
          vi: "Đột biến tải CPU/Pool trên Read Replica khi khóa cache bài viết nổi tiếng hết hạn hoặc mới phát hành.",
          en: "Sudden Read Replica saturation whenever a viral post cache key expires or cold-starts.",
        },
        rootCause: {
          vi: "Hàng nghìn App Server đồng thời nhận cache miss và cùng chọc thẳng xuống DB.",
          en: "Thousands of concurrent misses punching straight through to the database simultaneously.",
        },
        mitigation: {
          vi: "Bật Singleflight trên Redis/App để gộp các lượt miss trùng khóa và nhân bản cache nóng theo nhiều shard.",
          en: "Enable Singleflight request coalescing and replicate ultra-hot post keys across cache shards.",
        },
      },
      {
        id: "bn-primary-db-reads",
        component: { vi: "Primary SQL DB bị nghẽn bởi truy vấn bảng tin", en: "Primary SQL Saturated by Feed Reads" },
        symptom: {
          vi: "Tỷ lệ tải Primary DB tiến gần 100%, p99 latency vượt xa 300ms và request timeout.",
          en: "Primary DB request load ratio approaches 100%, driving p99 latency past 300ms and timeouts.",
        },
        rootCause: {
          vi: "Không có tầng Redis Timeline Cache, CDN hoặc Read Replica ngăn cách luồng đọc khổng lồ.",
          en: "Absence of Timeline Redis Cache, Edge CDN, or Read Replicas isolating heavy read traffic.",
        },
        mitigation: {
          vi: "Đặt Redis Timeline Cache trước luồng đọc và chuyển các lượt cache miss/pull sang Read Replica.",
          en: "Front reads with a Redis Timeline Cache and route misses/celebrity pulls to Read Replicas.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-redis-crash",
        title: {
          vi: "Sự cố một nút Redis Cache khiến toàn bộ miss dồn về DB",
          en: "Timeline Redis Cache Outage (Thundering Herd to Origin)",
        },
        description: {
          vi: "Nút Cache bị lỗi hoặc khởi động lại trắng (cold cache) tại 1200ms.",
          en: "The timeline cache experiences a failure/cold-eviction event at 1200ms.",
        },
        expectedImpact: {
          vi: "Nếu thiếu Read Replica và Singleflight, lưu lượng dội thẳng vào Primary SQL gây quá tải; khi có Replica + Singleflight, DB gốc vẫn trụ vững.",
          en: "Without Read Replicas and Singleflight, origin traffic overwhelms Primary SQL; with Replicas and Singleflight, impact stays bounded.",
        },
        mitigationStrategy: {
          vi: "Duy trì Read Replica tách biệt, bật Singleflight và áp dụng Rate Limiting/Load Shedding bảo vệ DB.",
          en: "Route cache misses to Read Replicas, enable Singleflight, and enforce protective Load Shedding on DB tiers.",
        },
        faults: [
          {
            id: "f-cache-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "cache", index: 0 },
            startAtMs: 1200,
          },
        ],
      },
      {
        id: "fs-db-latency",
        title: {
          vi: "Tắc nghẽn độ trễ trên Primary Social SQL",
          en: "Primary Social SQL Latency Degradation",
        },
        description: {
          vi: "Primary SQL DB chậm gấp 4 lần từ mốc 1000ms do lượng ghi bình luận/thích tăng đột biến.",
          en: "Primary SQL experiences a 4x latency spike starting at 1000ms under heavy write bursts.",
        },
        expectedImpact: {
          vi: "Kiến trúc Baseline mất khả năng tải bảng tin hoàn toàn; kiến trúc Scaled giữ cho người dùng lướt tin bình thường từ Redis Timeline & CDN.",
          en: "Baseline stalls feed browsing completely; Scaled continues serving home timelines smoothly via Redis and CDN.",
        },
        mitigationStrategy: {
          vi: "Tách đọc/ghi theo CQRS để sự cố chậm ghi không làm nghẽn trải nghiệm đọc bảng tin.",
          en: "Separate read and write paths (CQRS) so write-side database degradation never blocks feed reading.",
        },
        faults: [
          {
            id: "f-db-spike",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "sql_database", index: 0 },
            startAtMs: 1000,
            magnitude: 4,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-private-post-leak",
        threat: {
          vi: "Rò rỉ bài viết riêng tư (Friends-only) qua bộ nhớ đệm dùng chung",
          en: "Private Post Leakage via Shared Cache Keys",
        },
        impact: {
          vi: "Người lạ có thể đọc nội dung giới hạn quyền xem khi truy cập qua CDN hoặc cache.",
          en: "Unauthorized viewers see private or friends-only posts served from shared caches.",
        },
        defense: {
          vi: "Chỉ cache ở CDN đối với bài viết công khai (public); luôn kiểm tra quan hệ block/privacy tại Feed Service trước khi trả bài viết riêng tư.",
          en: "Restrict Edge CDN caching strictly to public posts and re-verify block/visibility ACLs inside the Feed Service on hydration.",
        },
      },
      {
        id: "sec-bot-spam",
        threat: {
          vi: "Bot tự động spam đăng bài hàng loạt kích hoạt bão Fan-out",
          en: "Automated Bot Spam Triggering Fan-out Storms",
        },
        impact: {
          vi: "Chiếm dụng tài nguyên Fan-out Worker và làm ngập bảng tin người dùng thật.",
          en: "Exhausts Fan-out Worker queues and degrades real user feed quality.",
        },
        defense: {
          vi: "Đặt Rate Limiter theo tài khoản tại API Gateway (Token Bucket) và kiểm tra chống spam trước khi đẩy vào Fan-out Broker.",
          en: "Enforce per-account Token Bucket rate limits at the API Gateway and screen suspicious posts before fan-out enqueue.",
        },
      },
      {
        id: "sec-idor-feed",
        threat: {
          vi: "Khai thác ID tuần tự (IDOR) để quét toàn bộ bài viết ẩn danh",
          en: "Sequential ID Enumeration (IDOR) Scraping",
        },
        impact: {
          vi: "Lộ quy mô tăng trưởng và bị thu thập dữ liệu trái phép.",
          en: "Exposes platform post volume and enables unauthorized bulk scraping.",
        },
        defense: {
          vi: "Sử dụng Snowflake 64-bit ID hoặc UUID kết hợp kiểm tra quyền truy cập ở tầng hydration.",
          en: "Use non-sequential opaque/Snowflake IDs alongside strict per-post authorization checks.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Dung lượng RAM lớn cho cụm Redis Timeline (ZSET) và Redis Post Hydration Cache.",
          en: "High-memory sharded Redis clusters holding user timeline ZSETs and hydrated post caches.",
        },
        {
          vi: "Băng thông CDN Edge cho ảnh/video và số partition + consumer của Fan-out Broker.",
          en: "Edge CDN media egress and partitioned Fan-out Broker + Worker compute tiers.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Khi người dùng bấm Unfollow hoặc tác giả xóa bài, phải xử lý xóa ngầm hoặc lọc khi đọc (tombstone filtering).",
          en: "Unfollows and post deletions require either lazy read-time filtering or async inbox pruning.",
        },
        {
          vi: "Cần theo dõi tỷ lệ Celebrity động: một tài khoản mới nổi đột ngột vượt ngưỡng follower cần chuyển từ chế độ Push sang Pull mượt mà.",
          en: "Dynamic celebrity promotion: rapidly growing accounts crossing the follower threshold must transition smoothly from Push to Pull.",
        },
      ],
      sizingGuidance: {
        vi: "Các mạng xã hội nhỏ có thể dùng Fan-out on Read + Read Replica + CDN; chỉ chuyển sang Hybrid Push/Pull với Redis Timeline khi tải đọc vượt khả năng chịu đựng của SQL Replica.",
        en: "Small networks can run Fan-out on Read + Read Replicas + CDN; introduce Hybrid Push/Pull with Redis Timeline Caches once SQL JOIN reads saturate replicas.",
      },
      pricingAssumptionNote: {
        vi: "Số liệu chi phí USD/tháng là mô hình hóa giáo dục của SystemVerse nhằm cân đo đánh đổi giữa Cache, Broker và Replica, không phải báo giá hạ tầng thực.",
        en: "Monthly USD costs are SystemVerse's modeled educational estimates for comparing Cache, Broker, and Replica trade-offs, not vendor pricing.",
      },
    },
    practiceChallenge: {
      id: "ch-09-celebrity-feed",
      title: {
        vi: "Giảm tải Primary DB và giữ độ trễ bảng tin thấp dưới lưu lượng Celebrity",
        en: "Reduce Primary DB Read Load & Keep Feed Latency Low Under Celebrity Traffic",
      },
      prompt: {
        vi: "Kiến trúc khởi đầu chuyển toàn bộ 130 RPS tải bảng tin qua một Feed App Server đánh thẳng xuống Primary Social SQL (`connectionPoolSize = 4`). Kết quả là Primary DB chịu ~100% tải và p99 vọt cao. Hãy áp dụng một trong các hướng kiến trúc hợp lệ (ví dụ: Timeline Redis Cache + Singleflight + Fan-out Broker, HOẶC CDN Edge Cache + Read Replica + Scaled Feed Service) để đưa tải Primary DB <= 40%, cache hit >= 70% và p99 <= 140ms.",
        en: "The starter topology sends all 130 RPS of feed traffic straight from one Feed App Server into Primary Social SQL (`connectionPoolSize = 4`), pushing Primary DB load to ~100% and spiking p99 latency. Implement one of the valid architectural strategies (e.g., Timeline Redis Cache + Singleflight + Async Fan-out Broker, OR CDN Edge Cache + Read Replica + Scaled Feed Service) to keep Primary DB load <= 40%, cache hit >= 70%, and p99 <= 140ms.",
      },
      scenarioDescription: {
        vi: "Lưu lượng Poisson 130 RPS mô phỏng bão đọc bảng tin và cập nhật bài viết Celebrity trong 4.0 giây.",
        en: "130 RPS Poisson feed traffic modeling celebrity hot-key reads and post updates over 4.0 simulated seconds.",
      },
      seed: 9009,
      durationMs: 4000,
      trafficOverride: {
        arrivalKind: "poisson",
        rps: 130,
        requestTimeoutMs: 3500,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        presetKey: "cs09-challenge-starter",
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Feed Readers & Posters",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 130,
              requestTimeoutMs: 3500,
            },
          },
          {
            id: "feed-gw",
            kind: "api_gateway",
            label: "Feed Gateway",
            position: { x: 32, y: 50 },
            config: {
              maxConcurrency: 60,
              maxQueueDepth: 250,
              processingLatencyMs: 3,
              strategy: "round_robin",
            },
          },
          {
            id: "feed-app",
            kind: "app_server",
            label: "Feed Service",
            position: { x: 56, y: 50 },
            config: {
              maxConcurrency: 16,
              maxQueueDepth: 150,
              processingLatencyMs: 14,
              strategy: "round_robin",
            },
          },
          {
            id: "feed-primary-db",
            kind: "sql_database",
            label: "Primary Social SQL",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 4,
              connectionPoolSize: 4,
              maxQueueDepth: 150,
              processingLatencyMs: 30,
              latencyDistribution: "lognormal",
              latencyJitterMs: 8,
              writeRatio: 0.25,
              writeLatencyMs: 44,
            },
          },
        ],
        connections: [
          { id: "c-client-gw", sourceId: "client", targetId: "feed-gw", baseLatencyMs: 6, protocol: "http" },
          { id: "c-gw-app", sourceId: "feed-gw", targetId: "feed-app", baseLatencyMs: 3, protocol: "http" },
          { id: "c-app-db", sourceId: "feed-app", targetId: "feed-primary-db", baseLatencyMs: 4, protocol: "sql" },
        ],
      },
      optionalModules: [
        {
          id: "mod-timeline-redis",
          label: {
            vi: "Thêm Timeline Redis Cache (chặn tải đọc trước Primary DB)",
            en: "Add Timeline Redis Cache (Buffer Feed Reads Before Primary DB)",
          },
          description: {
            vi: "Đưa yêu cầu từ Feed Service qua Redis Timeline Cache trước khi gọi xuống Primary SQL khi miss.",
            en: "Places a Redis Timeline Cache in front of Primary SQL so cache hits bypass database execution.",
          },
          tradeOffNote: {
            vi: "Giảm mạnh tải đọc Primary DB và tăng tốc phản hồi; cần bật Singleflight và dung lượng đủ lớn để tránh stampede.",
            en: "Drastically lowers Primary DB load and latency; requires Singleflight and adequate capacity to avoid stampedes.",
          },
          removeConnectionIds: ["c-app-db"],
          addNodes: [
            {
              id: "timeline-redis",
              kind: "cache",
              label: "Timeline Redis Cache",
              position: { x: 70, y: 24 },
              config: {
                hitRate: 0.9,
                hitLatencyMs: 2,
                missLatencyMs: 8,
                capacity: 24,
                ttlMs: 8000,
                evictionPolicy: "lru",
                writePolicy: "cache_aside",
                singleflightEnabled: false,
                keySpaceSize: 32,
                missTargetNodeId: "feed-primary-db",
              },
            },
          ],
          addConnections: [
            { id: "c-app-redis", sourceId: "feed-app", targetId: "timeline-redis", baseLatencyMs: 2, protocol: "cache" },
            { id: "c-redis-db", sourceId: "timeline-redis", targetId: "feed-primary-db", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
        {
          id: "mod-fanout-broker",
          label: {
            vi: "Thêm Async Fan-out Broker & Worker",
            en: "Add Async Fan-out Broker & Worker",
          },
          description: {
            vi: "Tách luồng đẩy bài viết (Fan-out Push) sang Message Broker và cụm Worker bất đồng bộ.",
            en: "Offloads asynchronous timeline fan-out pushes to a partitioned Message Broker and Worker pool.",
          },
          tradeOffNote: {
            vi: "Giải phóng Feed Service & Primary DB khỏi áp lực ghi fan-out, đổi lại có độ trễ nhất quán vài giây (eventual consistency).",
            en: "Shields Feed Service and Primary DB from push fan-out load at the expense of eventual timeline consistency.",
          },
          addNodes: [
            {
              id: "fanout-broker",
              kind: "message_broker",
              label: "Fan-out Broker",
              position: { x: 70, y: 78 },
              config: {
                maxConcurrency: 32,
                maxQueueDepth: 500,
                processingLatencyMs: 4,
                partitionCount: 8,
                consumerCount: 4,
                dlqEnabled: true,
                strategy: "round_robin",
              },
            },
            {
              id: "fanout-worker",
              kind: "worker",
              label: "Fan-out Workers",
              position: { x: 86, y: 78 },
              config: {
                maxConcurrency: 18,
                maxQueueDepth: 140,
                processingLatencyMs: 12,
              },
            },
          ],
          addConnections: [
            { id: "c-app-mq", sourceId: "feed-app", targetId: "fanout-broker", baseLatencyMs: 2, protocol: "amqp" },
            { id: "c-mq-wrk", sourceId: "fanout-broker", targetId: "fanout-worker", baseLatencyMs: 2, protocol: "amqp" },
          ],
        },
        {
          id: "mod-feed-replica",
          label: {
            vi: "Thêm Read Replica cho truy vấn Pull / Cache Miss",
            en: "Add Read Replica for Celebrity Pulls & Misses",
          },
          description: {
            vi: "Bổ sung SQL Read Replica tiếp nhận các truy vấn đọc từ Feed Service.",
            en: "Adds a dedicated SQL Read Replica to absorb read traffic off the Primary SQL node.",
          },
          tradeOffNote: {
            vi: "Giảm tải Primary SQL trực tiếp mà không phải duy trì logic inbox fan-out, nhưng chịu replica lag nhẹ.",
            en: "Offloads Primary SQL directly without push inbox maintenance while introducing minor replication lag.",
          },
          addNodes: [
            {
              id: "feed-read-replica",
              kind: "database_replica",
              label: "Feed Read Replica",
              position: { x: 84, y: 24 },
              config: {
                maxConcurrency: 18,
                connectionPoolSize: 18,
                maxQueueDepth: 140,
                processingLatencyMs: 9,
                replicaLagMs: 150,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            { id: "c-app-rep", sourceId: "feed-app", targetId: "feed-read-replica", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
        {
          id: "mod-cdn-and-scale-app",
          label: {
            vi: "Thêm Edge CDN (bảo vệ Hot-Key biên) + Nhân bản Feed Service",
            en: "Add Edge CDN (Hot-Key Shield) + Scaled Feed Service",
          },
          description: {
            vi: "Đặt CDN Edge Cache phía trước Gateway để phục vụ nội dung công khai/bài viết nóng và thêm một cụm Feed Microservice song song.",
            en: "Places an Edge CDN ahead of the Gateway for viral public payloads and scales Feed compute with a parallel microservice.",
          },
          tradeOffNote: {
            vi: "Hấp thụ lượng lớn hot-key tại biên trước khi vào cụm gốc, nhưng chỉ hiệu quả với nội dung công khai/có thể cache.",
            en: "Absorbs viral hot-key reads right at the edge before origin entry, though suited mainly for public/cacheable feeds.",
          },
          removeConnectionIds: ["c-client-gw"],
          addNodes: [
            {
              id: "media-cdn",
              kind: "cdn",
              label: "Edge Feed CDN",
              position: { x: 22, y: 26 },
              config: {
                hitRate: 0.85,
                hitLatencyMs: 3,
                missLatencyMs: 10,
                capacity: 128,
                ttlMs: 12000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                keySpaceSize: 32,
                missTargetNodeId: "feed-gw",
              },
            },
            {
              id: "feed-service-2",
              kind: "microservice",
              label: "Feed Service Pool B",
              position: { x: 56, y: 76 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 140,
                processingLatencyMs: 10,
                strategy: "round_robin",
              },
            },
          ],
          addConnections: [
            { id: "c-client-cdn", sourceId: "client", targetId: "media-cdn", baseLatencyMs: 4, protocol: "http" },
            { id: "c-cdn-gw", sourceId: "media-cdn", targetId: "feed-gw", baseLatencyMs: 3, protocol: "http" },
            { id: "c-gw-svc2", sourceId: "feed-gw", targetId: "feed-service-2", baseLatencyMs: 2, protocol: "grpc" },
            { id: "c-svc2-db", sourceId: "feed-service-2", targetId: "feed-primary-db", baseLatencyMs: 3, protocol: "sql" },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-singleflight",
          label: { vi: "Bật Singleflight trên Redis Cache", en: "Enable Redis Singleflight Coalescing" },
          description: {
            vi: "Gộp các yêu cầu miss trùng khóa (hot-key celebrity) thành một truy vấn gốc duy nhất.",
            en: "Coalesces concurrent cache misses on hot celebrity keys into a single origin DB fetch.",
          },
          controlType: "boolean",
          targetNodeKind: "cache",
          configKey: "singleflightEnabled",
          defaultValue: false,
        },
        {
          id: "lever-cache-capacity",
          label: { vi: "Dung lượng Timeline Redis Cache", en: "Timeline Redis Capacity" },
          description: {
            vi: "Số lượng mục nóng có thể giữ trong bộ nhớ đệm Redis trước khi bị eviction.",
            en: "Number of hot key slots retained in the Redis Timeline Cache before eviction.",
          },
          controlType: "range",
          targetNodeKind: "cache",
          configKey: "capacity",
          defaultValue: 24,
          min: 16,
          max: 128,
          step: 16,
          unit: "slots",
        },
        {
          id: "lever-app-concurrency",
          label: { vi: "Concurrency tầng Feed Service", en: "Feed Service Concurrency" },
          description: {
            vi: "Số luồng xử lý đồng thời trên Feed App Server.",
            en: "Concurrent worker capacity on the Feed App Server.",
          },
          controlType: "range",
          targetNodeKind: "app_server",
          configKey: "maxConcurrency",
          defaultValue: 16,
          min: 8,
          max: 36,
          step: 4,
          unit: "workers",
        },
        {
          id: "lever-db-pool",
          label: { vi: "Connection Pool của Primary SQL", en: "Primary SQL Connection Pool" },
          description: {
            vi: "Số lượng kết nối tối đa trên Primary Social SQL Database.",
            en: "Connection pool limit on Primary Social SQL.",
          },
          controlType: "range",
          targetNodeKind: "sql_database",
          configKey: "connectionPoolSize",
          defaultValue: 4,
          min: 4,
          max: 24,
          step: 2,
          unit: "conns",
        },
      ],
      criteria: {
        minSettledRequests: 450,
        maxP99LatencyMs: 140,
        maxErrorRate: 0.02,
        maxPrimaryDbLoadRatio: 0.4,
        minCacheHitRatio: 0.7,
        maxPeakQueueDepth: 25,
        maxModeledMonthlyCostUsd: 820,
      },
      verifiedSolutions: [
        {
          id: "sol-timeline-cache-broker",
          name: {
            vi: "Phương án A: Timeline Redis Cache + Singleflight + Async Fan-out Broker",
            en: "Approach A: Timeline Redis Cache + Singleflight + Async Fan-out Broker",
          },
          summary: {
            vi: "Dùng Redis Timeline Cache dung lượng 96 slots có Singleflight để chặn hot-key, kết hợp Fan-out Broker + Worker xử lý đẩy tin bất đồng bộ.",
            en: "Uses a 96-slot Redis Timeline Cache with Singleflight coalescing to shield Primary SQL, paired with an async Fan-out Broker and Worker pool.",
          },
          tradeOffAnalysis: {
            vi: "Mô hình Push + Cache chuẩn cho bảng tin cá nhân hóa nhanh, đòi hỏi quản trị cụm Message Broker và xử lý độ trễ đồng bộ fan-out.",
            en: "Classic Push + Cache design for fast personalized feeds, requiring async broker/worker operations and eventual consistency tolerance.",
          },
          activeModuleIds: ["mod-timeline-redis", "mod-fanout-broker"],
          leverValues: {
            "lever-singleflight": true,
            "lever-cache-capacity": 96,
            "lever-app-concurrency": 24,
            "lever-db-pool": 10,
          },
        },
        {
          id: "sol-cdn-replica-pull",
          name: {
            vi: "Phương án B: Edge CDN Cache + Read Replica + Scaled Feed Service",
            en: "Approach B: Edge CDN Cache + Read Replica + Scaled Feed Service",
          },
          summary: {
            vi: "Hấp thụ lưu lượng công khai/viral tại Edge CDN và phân tải truy vấn bảng tin giữa Read Replica và Feed Service nhân bản ngang.",
            en: "Absorbs public/viral reads at an Edge CDN and distributes timeline queries across a Read Replica and horizontally scaled Feed Services.",
          },
          tradeOffAnalysis: {
            vi: "Không phải vận hành cụm Fan-out Broker phức tạp và tránh hoàn toàn bão ghi Celebrity, nhưng kém linh hoạt hơn khi cần cá nhân hóa sâu ở biên.",
            en: "Eliminates Fan-out Broker operational overhead and celebrity write storms, while offering coarser edge personalization.",
          },
          activeModuleIds: ["mod-cdn-and-scale-app", "mod-feed-replica"],
          leverValues: {
            "lever-singleflight": true,
            "lever-cache-capacity": 96,
            "lever-app-concurrency": 24,
            "lever-db-pool": 10,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Hai phương án đạt chuẩn minh họa rõ hai trường phái thiết kế News Feed: Phương án A (Push + Timeline Redis + Singleflight) tối ưu tốc độ bảng tin cá nhân hóa phức tạp, còn Phương án B (Edge CDN + Read Replica Pull) tối ưu tính đơn giản vận hành và miễn nhiễm với bão ghi Celebrity.",
        en: "The two passing architectures showcase the core News Feed design spectrum: Approach A (Push + Timeline Redis + Singleflight) optimizes deeply personalized timelines, while Approach B (Edge CDN + Read Replica Pull) maximizes operational simplicity and immunity to celebrity write storms.",
      },
    },
    quiz: [
      {
        id: "q9-1",
        question: {
          vi: "Vì sao mô hình thuần Fan-out on Write gặp vấn đề nghiêm trọng khi một Celebrity có 50 triệu follower đăng bài?",
          en: "Why does pure Fan-out on Write struggle severely when a celebrity with 50 million followers publishes a post?",
        },
        conceptTag: "celebrity-problem",
        options: [
          {
            id: "a",
            text: {
              vi: "Vì chỉ một bài đăng tạo ra 50 triệu thao tác ghi vào Redis Timeline của từng follower, gây nghẽn hàng đợi và trễ bài của người dùng thường.",
              en: "One post triggers 50 million timeline inbox writes, saturating async workers and delaying regular users' posts.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì Redis không lưu được chuỗi ký tự dài hơn 10 chữ cái.",
              en: "Because Redis cannot store string keys longer than 10 characters.",
            },
            whyWrong: {
              vi: "Redis hỗ trợ key/value tới hàng trăm MB; vấn đề là số lượng lệnh ghi khổng lồ (write amplification).",
              en: "Redis handles large strings effortlessly; the bottleneck is 50M write amplification.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì trình duyệt không thể nhận dữ liệu JSON quá 5 follower.",
              en: "Because browsers cannot parse JSON arrays with more than 5 followers.",
            },
            whyWrong: {
              vi: "Fan-out diễn ra ở backend worker, không phải trên trình duyệt.",
              en: "Fan-out executes inside backend workers, not in client browsers.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Đồ thị xã hội có phân phối lệch cực mạnh (power-law); do đó các hệ thống thực tế bỏ qua Push đối với Celebrity và trộn bài của họ theo cơ chế Pull khi người dùng mở bảng tin.",
          en: "Power-law follower skew causes extreme write amplification for celebrities, so hybrid feeds skip push fan-out for mega-accounts and merge them on read.",
        },
      },
      {
        id: "q9-2",
        question: {
          vi: "Trong mô hình Hybrid News Feed, Singleflight giải quyết trực tiếp hiện tượng gì?",
          en: "In a Hybrid News Feed, which failure mode does Singleflight directly mitigate?",
        },
        conceptTag: "singleflight",
        options: [
          {
            id: "a",
            text: {
              vi: "Cache Stampede / Thundering Herd khi hàng nghìn người cùng tải khóa cache nóng vừa hết hạn hoặc chưa được nạp.",
              en: "Cache Stampede / Thundering Herd when thousands of users request an expired or cold hot key concurrently.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Tự động nén ảnh độ phân giải 4K xuống Full HD.",
              en: "Automatically transcoding 4K images down to Full HD.",
            },
            whyWrong: {
              vi: "Nén ảnh là nhiệm vụ của Media Transcoding Worker & CDN, không phải Singleflight.",
              en: "Media resizing is handled by media workers/CDN, not Singleflight.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Mã hóa mật khẩu người dùng bằng bcrypt.",
              en: "Hashing user passwords with bcrypt.",
            },
            whyWrong: {
              vi: "Singleflight liên quan đến gộp truy vấn cache miss, không liên quan mật mã học.",
              en: "Singleflight coalesces concurrent cache misses and is unrelated to password hashing.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Singleflight giữ các goroutine/worker đến sau chờ kết quả từ yêu cầu đầu tiên đang truy vấn Origin DB cho cùng một key.",
          en: "Singleflight deduplicates concurrent origin fetches for the same key so only one request hits the database while others share its response.",
        },
      },
      {
        id: "q9-3",
        question: {
          vi: "Tại sao phân trang bảng tin nên dùng Cursor Pagination thay vì SQL `OFFSET`?",
          en: "Why should news feed pagination use Cursor (keyset) Pagination instead of SQL `OFFSET`?",
        },
        conceptTag: "cursor-pagination",
        options: [
          {
            id: "a",
            text: {
              vi: "Để tránh trùng lặp hoặc sót bài viết khi bài mới được chèn lên đầu danh sách trong lúc người dùng đang cuộn, đồng thời tránh quét bỏ hàng chậm.",
              en: "To avoid duplicate/skipped items when new posts shift positions during scrolling, and to avoid slow large-offset scans.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì SQL chuẩn không có từ khóa `OFFSET`.",
              en: "Because standard SQL does not support an `OFFSET` clause.",
            },
            whyWrong: {
              vi: "SQL có `OFFSET`, nhưng `OFFSET N` vẫn phải duyệt qua N bản ghi trước đó và bị trượt trang trên dữ liệu động.",
              en: "SQL supports `OFFSET`, but high offsets scan discarded rows and shift whenever new posts arrive.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì Cursor Pagination luôn trả về toàn bộ cơ sở dữ liệu trong một lần gọi.",
              en: "Because Cursor Pagination downloads the entire database in one call.",
            },
            whyWrong: {
              vi: "Cursor vẫn chỉ lấy từng trang nhỏ (ví dụ 20 bài) nhưng neo vào ID/timestamp cuối cùng.",
              en: "Cursor pagination still fetches small bounded pages anchored to the last seen ID/timestamp.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Sử dụng cursor `(created_at, post_id)` neo cố định vị trí cuộn của người dùng và tận dụng trực tiếp B-Tree/Sorted Set index với độ phức tạp O(log N).",
          en: "Keyset cursors (`created_at, post_id`) anchor scroll position stably across live inserts and leverage index seeks efficiently.",
        },
      },
      {
        id: "q9-4",
        question: {
          vi: "Việc lưu chỉ `post_id` và `timestamp` trong Redis Sorted Set (ZSET) thay vì lưu nguyên văn bản bài viết mang lại lợi ích gì?",
          en: "What is the advantage of storing only `post_id` and `timestamp` inside Redis timeline ZSETs instead of full post payloads?",
        },
        conceptTag: "timeline-hydration",
        options: [
          {
            id: "a",
            text: {
              vi: "Tiết kiệm đáng kể RAM cho hàng triệu hộp thư timeline và tránh phải sửa hàng triệu bản sao khi tác giả chỉnh sửa nội dung bài viết.",
              en: "Dramatically reduces RAM across millions of timeline inboxes and avoids updating millions of copies when an author edits a post.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Để người dùng không thể đọc được nội dung bài viết.",
              en: "To prevent users from viewing post text.",
            },
            whyWrong: {
              vi: "Feed Service sẽ hydrate nội dung từ Post Cache theo batch ngay trước khi trả về client.",
              en: "Feed Service batch-hydrates full payloads from a shared Post Cache before returning the response.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Để Primary SQL DB tự động xóa bài viết sau 5 phút.",
              en: "So Primary SQL deletes posts automatically every 5 minutes.",
            },
            whyWrong: {
              vi: "Bài viết vẫn được lưu bền vững trong cơ sở dữ liệu chính.",
              en: "Posts remain durably persisted in the primary database.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Tách chỉ mục timeline (nhẹ, nhân bản theo follower) khỏi kho dữ liệu bài viết chuẩn hóa (hydration cache theo `post_id`) là mẫu chuẩn giúp tiết kiệm bộ nhớ và đảm bảo chỉnh sửa/xóa bài nhất quán.",
          en: "Separating lightweight timeline ID indexes from normalized per-post hydration caches slashes memory usage and simplifies post edits and deletes.",
        },
      },
      {
        id: "q9-5",
        question: {
          vi: "Khi nào phương án Edge CDN + Read Replica Pull có thể thay thế được hệ thống Fan-out Push Broker?",
          en: "When can an Edge CDN + Read Replica Pull topology effectively substitute for an async Fan-out Push Broker?",
        },
        conceptTag: "push-vs-pull",
        options: [
          {
            id: "a",
            text: {
              vi: "Khi phần lớn nội dung là công khai/trending có thể cache tốt tại biên CDN và lưu lượng đọc cá nhân hóa phức tạp nằm trong sức chịu của Read Replicas.",
              en: "When most consumed content is public/cacheable at the Edge CDN and personalized pull queries fit within Read Replica capacity.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Khi hệ thống yêu cầu mọi bài viết riêng tư đều phải cache công khai không kiểm tra quyền ở CDN.",
              en: "When private posts are cached publicly at the CDN without authorization checks.",
            },
            whyWrong: {
              vi: "Cache công khai bài viết riêng tư là lỗ hổng bảo mật nghiêm trọng.",
              en: "Caching private content publicly at an edge CDN is a critical security vulnerability.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Khi Primary SQL DB có connection pool = 1 và không có Replica.",
              en: "When Primary SQL has connectionPoolSize = 1 and zero Replicas.",
            },
            whyWrong: {
              vi: "Pull không có Replica và Cache sẽ làm sập Primary DB ngay lập tức.",
              en: "Pull without Replicas or Caching immediately overwhelms a single Primary DB.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "CDN Edge kết hợp Read Replica đặc biệt hiệu quả với nội dung lan truyền công khai và giúp loại bỏ hoàn toàn độ phức tạp của Fan-out Push Worker khi yêu cầu cá nhân hóa chưa quá nặng.",
          en: "Edge CDN + Read Replicas excels for public viral workloads and eliminates push fan-out complexity while personalized read volume remains within replica headroom.",
        },
      },
    ],
    references: [
      {
        id: "ref-twitter-timeline",
        title: "Timelines at Scale — Hybrid Push/Pull & Redis Architecture",
        source: "High Scalability / Engineering Conference Talks",
        kind: "spec",
        note: {
          vi: "Tổng hợp bài học công nghiệp về mô hình lai Push/Pull và bài toán Celebrity trong bảng tin mạng xã hội.",
          en: "Industry architecture patterns covering hybrid push/pull timelines and the celebrity fan-out trade-off.",
        },
      },
      {
        id: "ref-singleflight",
        title: "Go sync/singleflight — Duplicate Function Call Suppression",
        source: "Go Standard Library / x/sync Documentation",
        url: "https://pkg.go.dev/golang.org/x/sync/singleflight",
        kind: "documentation",
        note: {
          vi: "Tham chiếu cài đặt chuẩn mẫu Singleflight chống cache stampede cho các khóa nóng.",
          en: "Reference implementation pattern for Singleflight duplicate-fetch coalescing against hot-key stampedes.",
        },
      },
      {
        id: "ref-ddia-fanout",
        title: "Designing Data-Intensive Applications — Chapter 1: Fan-out Case Study",
        source: "O'Reilly Media — Martin Kleppmann",
        kind: "book",
        note: {
          vi: "Phân tích kinh điển so sánh Fan-out on Write vs Fan-out on Read trên đồ thị người dùng lệch.",
          en: "Classic analysis comparing fan-out-on-write versus fan-out-on-read under skewed follower graphs.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Mô phỏng không mô hình hóa thuật toán xếp hạng ML (Machine Learning ranking pipeline) mà tập trung vào hạ tầng cache, fan-out và cơ sở dữ liệu.",
          en: "The simulation abstracts away ML feed-ranking inference and focuses on caching, fan-out buffering, and database load isolation.",
        },
        {
          vi: "Hành vi Singleflight và Key-space trong `DeterministicCacheStore` sử dụng phân phối key nóng 80/20 đại diện cho lưu lượng Celebrity.",
          en: "Singleflight and key-space lookups in `DeterministicCacheStore` use a modeled 80/20 hot-key skew representing celebrity read patterns.",
        },
        {
          vi: "Tất cả luồng đọc bảng tin và tạo bài đăng chia sẻ chung luồng mô phỏng Poisson 130 RPS với tỷ lệ ghi cấu hình trên node DB.",
          en: "Feed reads and post writes share a unified 130 RPS Poisson arrival stream parameterized by DB write ratios.",
        },
      ],
      limitations: [
        {
          vi: "Số lượng lượt ghi khuếch đại N lần cho mỗi sự kiện Fan-out Worker (ví dụ 1 bài viết -> 300 ZADD) được mô hình hóa bằng thời gian xử lý của Worker chứ không nhân bản thành 300 gói tin rời trên canvas.",
          en: "N-way fan-out amplification per post is modeled via Worker service latency rather than spawning 300 individual packet objects per post.",
        },
        {
          vi: "Không mô phỏng việc dọn dẹp timeline khi unfollow hoặc lọc quyền riêng tư phức tạp theo danh sách chặn.",
          en: "Unfollow timeline pruning and complex block-list ACL filtering are not explicitly simulated per request.",
        },
        {
          vi: "Chi phí mô hình hóa USD/tháng là chỉ số giáo dục tương đối của SystemVerse.",
          en: "Modeled monthly USD estimates are SystemVerse's relative educational cost metrics, not live cloud quotes.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham chiếu mang tính giáo dục (Educational Reference Architecture) phục vụ phân tích đánh đổi Push/Pull và Hot-Key Caching; KHÔNG phải mô tả hay khẳng định về hệ thống nội bộ của bất kỳ mạng xã hội cụ thể nào.",
        en: "This is an educational reference architecture for studying Push/Pull fan-out and hot-key caching trade-offs; it does NOT claim or represent the internal implementation of any named social media company.",
      },
    },
  },
];
