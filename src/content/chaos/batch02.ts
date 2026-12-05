import { CHAOS_SCHEMA_VERSION, type ChaosScenarioDefinition } from "@/content/schemas/chaos";

export const CHAOS_SCENARIOS_BATCH_02: ReadonlyArray<ChaosScenarioDefinition> = [
  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-05-traffic-spike",
    number: 5,
    slug: "flash-traffic-spike-collapse",
    title: {
      vi: "Đột biến Lưu lượng 5x (Flash Traffic Spike)",
      en: "5x Flash Traffic Spike Collapse",
    },
    subtitle: {
      vi: "Tăng tải gấp 5 lần làm tràn hàng đợi; kết hợp cache, auto-scale và load shedding.",
      en: "5x arrival burst saturating compute queues; mitigated with cache, scaling, and shedding.",
    },
    severity: "critical",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    primaryFaultType: "traffic_spike",
    faultTypesCovered: ["traffic_spike"],
    relatedLessonSlugs: ["auto-scaling", "backpressure-and-load-shedding", "rate-limiting"],
    relatedCaseStudySlugs: ["ecommerce-flash-sale", "distributed-rate-limiting-service"],
    tags: ["traffic-spike", "rate-limiting", "load-shedding"],
    defaultSeed: 50505,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 40,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Khi lưu lượng tăng đột biến gấp 4.5x trong 3 giây, giữ p95 dưới 150ms, queue depth <= 60 và tỉ lệ lỗi dưới 15%.",
        en: "During a 4.5x traffic burst over 3s, keep p95 <= 150ms, queue depth <= 60, and error rate <= 15%.",
      },
      hypothesis: {
        maxErrorRate: 0.15,
        maxP95LatencyMs: 150,
        maxQueueDepth: 60,
        minCompletedRps: 35,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 15%", en: "Error rate <= 15%" },
        { vi: "Độ trễ p95 <= 150ms", en: "p95 latency <= 150ms" },
        { vi: "Tổng hàng đợi <= 60", en: "Total queue depth <= 60" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Flash Sale Buyers",
          position: { x: 8, y: 50 },
          config: { arrivalKind: "constant", rps: 40, requestTimeoutMs: 1200 },
        },
        {
          id: "gw-1",
          kind: "api_gateway",
          label: "API Gateway",
          position: { x: 32, y: 50 },
          config: { maxConcurrency: 40, maxQueueDepth: 150, processingLatencyMs: 4 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "Checkout App",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 4, maxQueueDepth: 35, processingLatencyMs: 32 },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Inventory DB",
          position: { x: 85, y: 50 },
          config: { maxConcurrency: 4, maxQueueDepth: 35, processingLatencyMs: 28, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-gw", sourceId: "client-1", targetId: "gw-1", baseLatencyMs: 4 },
        { id: "e-gw-app", sourceId: "gw-1", targetId: "app-1", baseLatencyMs: 4 },
        { id: "e-app-db", sourceId: "app-1", targetId: "db-1", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-traffic-spike-5x",
        category: "traffic_spike",
        label: {
          vi: "Đột biến lưu lượng 4.5x tại Flash Sale Client",
          en: "4.5x Flash Sale Traffic Spike",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 4500,
        targetNodeId: "client-1",
        multiplier: 4.5,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Khi RPS vọt lên ~180 req/s, cả Checkout App lẫn Inventory DB (năng lực ~125 req/s tối đa nhưng chỉ có 4 slot x 32ms = 125 RPS lý thuyết? Thực tế 4/0.032 = 125 RPS và DB 4/0.028 = 142 RPS) bị tràn hàng đợi và timeout dây chuyền.",
        en: "When arrivals surge to ~180 RPS, both Checkout App and Inventory DB saturate their 4-slot concurrency pools, overflowing queues and timing out.",
      },
      diagnosticQuestion: {
        vi: "Tổ hợp cải tiến nào giúp hấp thụ đỉnh tải mà không làm quá tải Inventory DB?",
        en: "Which architectural combination absorbs the surge without collapsing the Inventory DB?",
      },
      options: [
        {
          id: "opt-scale-cache",
          text: {
            vi: "Scale ngang App Tier + chèn Redis Cache giảm tải đọc DB + bật Adaptive Load Shedding",
            en: "Horizontally scale App Tier + insert Redis Cache for DB offload + enable Load Shedding",
          },
          explanation: {
            vi: "Chính xác: mở rộng compute kết hợp cache giữ 85% lượt đọc không chạm DB và load shedding bảo vệ latency.",
            en: "Correct: horizontal scaling plus caching shields the DB from 85% of read spikes while shedding keeps p95 bounded.",
          },
        },
        {
          id: "opt-zero-queue",
          text: {
            vi: "Tăng độ trễ xử lý của DB lên 80ms",
            en: "Increase DB processing latency to 80ms",
          },
          explanation: {
            vi: "Làm giảm thông lượng DB xuống thấp hơn nữa và gây tắc nghẽn nặng hơn.",
            en: "Further reduces DB throughput and worsens queue saturation.",
          },
        },
        {
          id: "opt-disable-gw",
          text: {
            vi: "Bỏ API Gateway nối thẳng Client vào DB",
            en: "Remove API Gateway and connect Client straight to DB",
          },
          explanation: {
            vi: "Phá vỡ lớp bảo vệ và làm toàn bộ spike đập trực tiếp vào DB.",
            en: "Exposes the database directly to unbounded flash traffic.",
          },
        },
      ],
      correctOptionId: "opt-scale-cache",
      rootCauseExplanation: {
        vi: "Năng lực đơn lẻ (concurrency=4) và không có cache khiến mọi request tăng vọt đều dồn hàng đợi dài, gây queue_overflow và request_timeout.",
        en: "Low single-node concurrency (=4) and zero caching force every burst request through slow DB slots, triggering queue overflow and timeouts.",
      },
      propagationSummary: {
        vi: "Tải 4.5x -> Hàng đợi App & DB đầy -> Backpressure & Timeout -> Độ trễ p95 vọt ngưỡng.",
        en: "4.5x traffic -> App & DB queue saturation -> Backpressure & Timeouts -> p95 latency explosion.",
      },
    },
    optionalModules: [
      {
        id: "mod-scale-cache-tier",
        label: { vi: "Scale Ngang App-2 + Redis Cache (85% Hit)", en: "Scale App-2 + Redis Cache (85% Hit)" },
        description: {
          vi: "Bổ sung App-2 cân bằng tải và Redis Cache hấp thụ 85% lượt đọc trước khi xuống DB.",
          en: "Adds a second Checkout App instance and a Redis Cache tier absorbing 85% of reads.",
        },
        tradeOffNote: {
          vi: "Tăng chi phí App-2 + Redis nhưng giữ được cả thông lượng đỉnh lẫn p95 ổn định.",
          en: "Adds App-2 + Redis footprint to sustain burst throughput and low p95 latency.",
        },
        removeConnectionIds: ["e-app-db"],
        addNodes: [
          {
            id: "app-2",
            kind: "app_server",
            label: "Checkout App 2",
            position: { x: 58, y: 24 },
            config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 14 },
          },
          {
            id: "cache-1",
            kind: "cache",
            label: "Catalog & Stock Cache",
            position: { x: 72, y: 50 },
            config: {
              hitRate: 0.85,
              hitLatencyMs: 2,
              missLatencyMs: 6,
              capacity: 128,
              ttlMs: 6000,
              writePolicy: "read_through",
              singleflightEnabled: true,
              missTargetNodeId: "db-1",
            },
          },
        ],
        addConnections: [
          { id: "e-gw-app2", sourceId: "gw-1", targetId: "app-2", baseLatencyMs: 4 },
          { id: "e-app1-cache", sourceId: "app-1", targetId: "cache-1", baseLatencyMs: 2 },
          { id: "e-app2-cache", sourceId: "app-2", targetId: "cache-1", baseLatencyMs: 2 },
          { id: "e-cache-db", sourceId: "cache-1", targetId: "db-1", baseLatencyMs: 4 },
        ],
        patchNodes: [
          { nodeId: "gw-1", configPatch: { strategy: "least_connections", maxConcurrency: 64 } },
          { nodeId: "app-1", configPatch: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 14 } },
          { nodeId: "db-1", configPatch: { maxConcurrency: 12, maxQueueDepth: 80, processingLatencyMs: 14 } },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-shedding",
        label: { vi: "Bật Load Shedding trên App", en: "Enable App Load Shedding" },
        description: {
          vi: "Từ chối nhanh khi hàng đợi vượt ngưỡng thay vì để nghẽn chết toàn cụm.",
          en: "Rejects excess work early when queue utilization crosses threshold.",
        },
        controlType: "boolean",
        targetNodeKind: "app_server",
        configKey: "loadSheddingEnabled",
        defaultValue: false,
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật App-2 + Redis Cache (Singleflight) + Least Connections + Load Shedding.",
        en: "Enable App-2 + Redis Cache (Singleflight) + Least Connections + Load Shedding.",
      },
      activeModuleIds: ["mod-scale-cache-tier"],
      leverValues: {
        "lever-shedding": true,
      },
    },
    limitations: [
      {
        vi: "Hệ số traffic_spike tăng đột ngột theo bước nhảy tức thời thay vì đường cong ramp-up mượt.",
        en: "Applies a deterministic step multiplier rather than a gradual Poisson ramp curve.",
      },
      {
        vi: "Không mô phỏng warm-up container hoặc thời gian khởi tạo autoscaling pod (30–90s thực tế).",
        en: "Does not simulate cloud pod cold-start provisioning delays (30–90s in production).",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-06-database-slowdown",
    number: 6,
    slug: "database-slowdown-pool-exhaustion",
    title: {
      vi: "Chậm Database & Cạn kiệt Connection Pool",
      en: "Database Slowdown & Connection Pool Exhaustion",
    },
    subtitle: {
      vi: "Truy vấn DB chậm 8x làm nghẽn toàn bộ app server phía trước.",
      en: "8x slower DB queries exhausting upstream concurrency pools and queuing limits.",
    },
    severity: "high",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    primaryFaultType: "database_slowdown",
    faultTypesCovered: ["database_slowdown"],
    relatedLessonSlugs: ["database-connection-pooling", "database-indexing", "cache-aside"],
    relatedCaseStudySlugs: ["food-delivery-platform", "url-shortener"],
    tags: ["database", "connection-pool", "cache-aside"],
    defaultSeed: 60606,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 60,
      requestTimeoutMs: 1000,
    },
    steadyState: {
      description: {
        vi: "Giữ độ trễ p95 <= 180ms, tỉ lệ lỗi <= 5% và queue depth <= 40 khi Primary DB bị chậm.",
        en: "Hold p95 <= 180ms, error rate <= 5%, and queue depth <= 40 when Primary DB slows down.",
      },
      hypothesis: {
        maxErrorRate: 0.05,
        maxP95LatencyMs: 180,
        maxQueueDepth: 40,
        minCompletedRps: 45,
      },
      criteriaLabels: [
        { vi: "Độ trễ p95 <= 180ms", en: "p95 latency <= 180ms" },
        { vi: "Tỉ lệ lỗi <= 5%", en: "Error rate <= 5%" },
        { vi: "Hàng đợi <= 40", en: "Queue depth <= 40" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Service Client",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 60, requestTimeoutMs: 1000 },
        },
        {
          id: "gw-1",
          kind: "api_gateway",
          label: "API Gateway",
          position: { x: 34, y: 50 },
          config: { maxConcurrency: 32, maxQueueDepth: 100, processingLatencyMs: 4 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "Order API",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 8 },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Primary SQL DB",
          position: { x: 86, y: 50 },
          config: {
            maxConcurrency: 6,
            connectionPoolSize: 6,
            maxQueueDepth: 30,
            processingLatencyMs: 12,
            isTerminal: true,
          },
        },
      ],
      connections: [
        { id: "e-c-gw", sourceId: "client-1", targetId: "gw-1", baseLatencyMs: 3 },
        { id: "e-gw-app", sourceId: "gw-1", targetId: "app-1", baseLatencyMs: 4 },
        { id: "e-app-db", sourceId: "app-1", targetId: "db-1", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-db-slowdown",
        category: "database_slowdown",
        label: {
          vi: "DB Slowdown (8x độ trễ + 55ms lock wait)",
          en: "DB Slowdown (8x latency + 55ms lock wait)",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 5500,
        targetNodeId: "db-1",
        multiplier: 6,
        additiveMs: 12,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Khi truy vấn SQL tăng từ 12ms lên > 150ms, pool 6 kết nối chỉ xử lý được ~40 RPS trong khi tải vào là 60 RPS -> hàng đợi DB tràn và request timeout.",
        en: "When query latency climbs from 12ms to >150ms, the 6-connection pool caps out at ~40 RPS under 60 RPS load, overflowing the DB queue.",
      },
      diagnosticQuestion: {
        vi: "Biện pháp nào giảm áp lực truy vấn trực tiếp xuống Primary DB bị chậm hiệu quả nhất?",
        en: "Which change most effectively relieves query pressure on the degraded Primary DB?",
      },
      options: [
        {
          id: "opt-cache-pool",
          text: {
            vi: "Đặt Cache-Aside Redis (hit rate ~88%) trước DB + mở rộng Connection Pool hợp lý",
            en: "Place a Redis Cache (~88% hit rate) in front of DB + size Connection Pool cleanly",
          },
          explanation: {
            vi: "Chính xác: giảm 88% số truy vấn xuống DB đưa tải thực tế về ~7 RPS, thấp hơn nhiều ngưỡng bão hòa.",
            en: "Correct: offloading 88% of queries drops DB demand to ~7 RPS, well below saturation.",
          },
        },
        {
          id: "opt-retry",
          text: {
            vi: "Bật retry 5 lần ngay lập tức trên Order API",
            en: "Enable 5 immediate retries on Order API",
          },
          explanation: {
            vi: "Retry ngay lập tức chỉ nhân thêm tải lên DB đang chậm và gây sập nặng hơn.",
            en: "Immediate retries multiply load on the already-slow database.",
          },
        },
        {
          id: "opt-lb-random",
          text: {
            vi: "Thay API Gateway bằng Random strategy",
            en: "Switch API Gateway to Random routing",
          },
          explanation: {
            vi: "Không giảm tổng số truy vấn chạm Primary DB.",
            en: "Does not reduce query volume hitting Primary DB.",
          },
        },
      ],
      correctOptionId: "opt-cache-pool",
      rootCauseExplanation: {
        vi: "Theo định luật Little (L = λW), khi thời gian phục vụ W tăng vọt gấp 10x mà lưu lượng λ không giảm, số kết nối chiếm dụng L tăng vượt connectionPoolSize=6.",
        en: "By Little's Law (L = λW), a 10x jump in service time W without offloading arrival rate λ exhausts the 6-slot DB connection pool.",
      },
      propagationSummary: {
        vi: "DB chậm 8x -> Pool 6 kết nối bão hòa -> Hàng đợi DB tràn -> Timeout dây chuyền.",
        en: "8x DB slowdown -> 6-slot pool saturation -> DB queue overflow -> Cascading timeouts.",
      },
    },
    optionalModules: [
      {
        id: "mod-redis-shield",
        label: { vi: "Thêm Redis Cache-Aside Shield (88% Hit)", en: "Add Redis Cache-Aside Shield (88% Hit)" },
        description: {
          vi: "Hấp thụ phần lớn read queries tại Redis Cache để giải phóng connection pool DB.",
          en: "Offloads read traffic onto Redis so only cache misses reach the slow SQL DB.",
        },
        tradeOffNote: {
          vi: "Thêm chi phí vận hành Redis nhưng bảo vệ tuyệt đối tầng lưu trữ trước slow query.",
          en: "Adds Redis operational state while insulating storage from slow-query collapse.",
        },
        removeConnectionIds: ["e-app-db"],
        addNodes: [
          {
            id: "cache-1",
            kind: "cache",
            label: "Read Cache Shield",
            position: { x: 72, y: 34 },
            config: {
              hitRate: 0.88,
              hitLatencyMs: 2,
              missLatencyMs: 6,
              capacity: 128,
              ttlMs: 10_000,
              keySpaceSize: 16,
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              missTargetNodeId: "db-1",
            },
          },
        ],
        addConnections: [
          { id: "e-app-cache", sourceId: "app-1", targetId: "cache-1", baseLatencyMs: 2 },
          { id: "e-cache-db", sourceId: "cache-1", targetId: "db-1", baseLatencyMs: 4 },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-db-pool",
        label: { vi: "Kích thước Connection Pool DB", en: "DB Connection Pool Size" },
        description: {
          vi: "Tăng số kết nối đồng thời để chịu được độ trễ đuôi của các cache miss.",
          en: "Increases concurrent DB slots for remaining cache misses.",
        },
        controlType: "range",
        targetNodeId: "db-1",
        configKey: "connectionPoolSize",
        defaultValue: 6,
        min: 4,
        max: 24,
        step: 2,
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Redis Cache-Aside Shield (Singleflight) + nâng DB Connection Pool lên 12.",
        en: "Enable Redis Cache-Aside Shield (Singleflight) + size DB Connection Pool to 12.",
      },
      activeModuleIds: ["mod-redis-shield"],
      leverValues: {
        "lever-db-pool": 12,
      },
    },
    limitations: [
      {
        vi: "Mô phỏng độ trễ truy vấn tổng hợp thay vì từng khóa lock row/table PostgreSQL cụ thể.",
        en: "Models aggregate query slowdown rather than per-row lock contention graphs.",
      },
      {
        vi: "Tác động chỉ diễn ra trên SQL DB mô phỏng trong bộ nhớ.",
        en: "Effects apply solely to the in-memory simulated SQL node.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-07-database-unavailability",
    number: 7,
    slug: "primary-database-outage",
    title: {
      vi: "Mất Khả dụng Primary Database",
      en: "Primary Database Unavailability",
    },
    subtitle: {
      vi: "Primary DB ngừng hoạt động hoàn toàn và cơ chế chuyển mạch standby/cache.",
      en: "Total primary database outage mitigated by standby replica failover and read cache.",
    },
    severity: "critical",
    difficulty: "intermediate",
    estimatedMinutes: 22,
    primaryFaultType: "database_unavailability",
    faultTypesCovered: ["database_unavailability"],
    relatedLessonSlugs: ["database-replication", "read-replicas", "disaster-recovery-rpo-and-rto"],
    relatedCaseStudySlugs: ["food-delivery-platform", "ride-hailing-system"],
    tags: ["database-outage", "standby", "high-availability"],
    defaultSeed: 70707,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Giữ tỉ lệ lỗi <= 8% và khả dụng >= 92% ngay cả khi Primary DB mất khả dụng trong 4 giây.",
        en: "Keep error rate <= 8% and availability >= 92% even during a 4-second Primary DB outage.",
      },
      hypothesis: {
        maxErrorRate: 0.08,
        maxP95LatencyMs: 130,
        minCompletedRps: 40,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 8% (Availability >= 92%)", en: "Error rate <= 8% (Availability >= 92%)" },
        { vi: "Độ trễ p95 <= 130ms", en: "p95 latency <= 130ms" },
        { vi: "Throughput >= 40 RPS", en: "Completed throughput >= 40 RPS" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "App Client",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1200 },
        },
        {
          id: "lb-1",
          kind: "load_balancer",
          label: "App LB",
          position: { x: 34, y: 50 },
          config: { strategy: "round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 250 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Tier",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 12 },
        },
        {
          id: "db-primary",
          kind: "sql_database",
          label: "Primary SQL DB",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 14, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-lb", sourceId: "client-1", targetId: "lb-1", baseLatencyMs: 4 },
        { id: "e-lb-app", sourceId: "lb-1", targetId: "app-1", baseLatencyMs: 4 },
        { id: "e-app-db", sourceId: "app-1", targetId: "db-primary", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-primary-db-down",
        category: "database_unavailability",
        label: {
          vi: "Primary SQL DB ngừng hoạt động (1.5s -> 5.5s)",
          en: "Primary SQL DB Unavailable (1.5s -> 5.5s)",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 5500,
        targetNodeId: "db-primary",
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Primary SQL DB là Single Point of Failure (SPOF): mọi truy vấn đều thất bại với lỗi node_crashed trong cửa sổ 4 giây.",
        en: "Primary SQL DB is a Single Point of Failure (SPOF): 100% of queries fail with node_crashed during the 4s outage.",
      },
      diagnosticQuestion: {
        vi: "Cách loại bỏ SPOF ở tầng cơ sở dữ liệu cho các luồng đọc/dự phòng?",
        en: "How do you eliminate the storage tier SPOF for read and failover traffic?",
      },
      options: [
        {
          id: "opt-standby-db",
          text: {
            vi: "Bổ sung Standby Replica (db-standby) + Read-Through Cache để tự động chuyển hướng khi Primary sập",
            en: "Add a Standby Replica (db-standby) + Read-Through Cache for automatic failover",
          },
          explanation: {
            vi: "Chính xác: App Tier kiểm tra trạng thái lành mạnh và chuyển ngay sang Standby Replica khi Primary DB chết.",
            en: "Correct: App Tier routes around the failed Primary DB onto the Standby Replica while Cache cushions reads.",
          },
        },
        {
          id: "opt-client-retry",
          text: {
            vi: "Tăng requestTimeoutMs lên 10000ms",
            en: "Increase requestTimeoutMs to 10000ms",
          },
          explanation: {
            vi: "Không hữu ích khi DB trả về node_crashed ngay lập tức.",
            en: "Ineffective when the crashed DB fails requests immediately.",
          },
        },
        {
          id: "opt-app-weight",
          text: {
            vi: "Đặt weight của App Tier lên 100",
            en: "Set App Tier weight to 100",
          },
          explanation: {
            vi: "Không có tác dụng vì phía sau chỉ có 1 Primary DB duy nhất.",
            en: "Does not create a standby database target.",
          },
        },
      ],
      correctOptionId: "opt-standby-db",
      rootCauseExplanation: {
        vi: "Topology ban đầu thiếu hoàn toàn Standby Replica và Cache dự phòng, biến sự cố Primary DB thành downtime 100%.",
        en: "Without a Standby Replica or Cache layer, any primary database outage causes 100% downtime.",
      },
      propagationSummary: {
        vi: "Primary DB crash -> Không có DB dự phòng -> App Tier trả lỗi node_crashed toàn bộ.",
        en: "Primary DB crash -> Zero failover targets -> App Tier fails all requests.",
      },
    },
    optionalModules: [
      {
        id: "mod-standby-replica",
        label: { vi: "Thêm Standby Replica + Read Cache", en: "Add Standby Replica + Read Cache" },
        description: {
          vi: "Thêm Standby Replica nối song song từ App Tier và bật Cache để giữ read path sống sót.",
          en: "Adds a Standby Replica wired from App Tier plus a Read Cache to keep reads online.",
        },
        tradeOffNote: {
          vi: "Tăng chi phí lưu trữ x2 và có rủi ro RPO nhỏ nếu nhân bản bất đồng bộ.",
          en: "Doubles storage cost and introduces minor async RPO risk.",
        },
        addNodes: [
          {
            id: "db-standby",
            kind: "database_replica",
            label: "Standby Replica DB",
            position: { x: 86, y: 24 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 80,
              processingLatencyMs: 14,
              replicaLagMs: 25,
              isTerminal: true,
            },
          },
        ],
        addConnections: [
          { id: "e-app-standby", sourceId: "app-1", targetId: "db-standby", baseLatencyMs: 5 },
        ],
        patchNodes: [
          {
            nodeId: "app-1",
            configPatch: {
              strategy: "least_connections",
              retryEnabled: true,
              retryMaxRetries: 1,
              retryBaseDelayMs: 10,
            },
          },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-app-retries",
        label: { vi: "Số lần Retry Failover", en: "Failover Retry Attempts" },
        description: {
          vi: "Thử lại nhanh sang node dự phòng nếu request đang bay chạm đúng khoảnh khắc sập.",
          en: "Retries in-flight requests onto the healthy standby node.",
        },
        controlType: "range",
        targetNodeId: "app-1",
        configKey: "retryMaxRetries",
        defaultValue: 0,
        min: 0,
        max: 3,
        step: 1,
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Standby Replica DB + định tuyến Least Connections + 2 failover retries.",
        en: "Enable Standby Replica DB + Least Connections routing + 2 failover retries.",
      },
      activeModuleIds: ["mod-standby-replica"],
      leverValues: {
        "lever-app-retries": 2,
      },
    },
    limitations: [
      {
        vi: "Chuyển mạch standby mô phỏng failover sẵn sàng; không mô phỏng thời gian promote WAL hay split-brain fencing.",
        en: "Models warm standby failover without full WAL promotion delay or STONITH fencing.",
      },
      {
        vi: "Chỉ tác động lên node DB mô phỏng trong bộ nhớ.",
        en: "Affects only the in-memory simulated database nodes.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-08-replication-lag",
    number: 8,
    slug: "read-replica-lag-stale-reads",
    title: {
      vi: "Độ trễ Đồng bộ Replica & Đọc Dữ liệu Cũ",
      en: "Read-Replica Lag & Stale Reads",
    },
    subtitle: {
      vi: "Replica trễ +800ms làm tỉ lệ stale read tăng vọt; khắc phục bằng write-through & primary routing.",
      en: "+800ms replication lag spiking stale reads; resolved with write-through caching and primary reads.",
    },
    severity: "medium",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    primaryFaultType: "replication_lag",
    faultTypesCovered: ["replication_lag"],
    relatedLessonSlugs: ["read-replicas", "strong-vs-eventual-consistency", "write-through"],
    relatedCaseStudySlugs: ["url-shortener", "social-media-news-feed"],
    tags: ["replication-lag", "consistency", "stale-reads"],
    defaultSeed: 80808,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Giữ tỉ lệ đọc dữ liệu cũ (stale read rate) <= 20% và độ trễ p95 <= 100ms khi replica bị lag +800ms.",
        en: "Hold stale read rate <= 20% and p95 latency <= 100ms when replica lag jumps by +800ms.",
      },
      hypothesis: {
        maxErrorRate: 0.05,
        maxP95LatencyMs: 100,
        maxStaleReadRate: 0.2,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ stale read <= 20%", en: "Stale read rate <= 20%" },
        { vi: "Tỉ lệ lỗi <= 5%", en: "Error rate <= 5%" },
        { vi: "Độ trễ p95 <= 100ms", en: "p95 latency <= 100ms" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Feed Readers",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1200 },
        },
        {
          id: "lb-1",
          kind: "load_balancer",
          label: "Read LB",
          position: { x: 34, y: 50 },
          config: { strategy: "round_robin", healthCheckEnabled: true },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "Read Service",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 10 },
        },
        {
          id: "db-replica",
          kind: "database_replica",
          label: "Async Read Replica",
          position: { x: 86, y: 50 },
          config: {
            maxConcurrency: 20,
            maxQueueDepth: 80,
            processingLatencyMs: 12,
            replicaLagMs: 40,
            isTerminal: true,
          },
        },
      ],
      connections: [
        { id: "e-c-lb", sourceId: "client-1", targetId: "lb-1", baseLatencyMs: 4 },
        { id: "e-lb-app", sourceId: "lb-1", targetId: "app-1", baseLatencyMs: 4 },
        { id: "e-app-rep", sourceId: "app-1", targetId: "db-replica", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-replica-lag",
        category: "replication_lag",
        label: {
          vi: "Tiêm +800ms Replication Lag vào Read Replica",
          en: "Inject +800ms Replication Lag on Read Replica",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 6000,
        targetNodeId: "db-replica",
        extraLagMs: 800,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Độ trễ đồng bộ vượt 800ms khiến phần lớn lượt đọc từ Async Read Replica trả về dữ liệu cũ (stale reads > 50%).",
        en: "Replication lag above 800ms pushes stale-read ratios well past 50% on the Async Read Replica.",
      },
      diagnosticQuestion: {
        vi: "Giải pháp nào đảm bảo tính nhất quán đọc-sau-ghi (read-your-writes) khi replica bị trễ?",
        en: "How do you preserve read-your-writes consistency when an async replica lags?",
      },
      options: [
        {
          id: "opt-wt-primary",
          text: {
            vi: "Bổ sung Write-Through Cache + định tuyến các đọc nhạy cảm nhất quán về Primary DB",
            en: "Add a Write-Through Cache + route consistency-critical reads to Primary DB",
          },
          explanation: {
            vi: "Chính xác: Write-Through Cache phục vụ dữ liệu mới nhất tức thì và Primary DB không chịu replica lag.",
            en: "Correct: Write-Through Cache serves fresh writes immediately and Primary DB avoids async lag.",
          },
        },
        {
          id: "opt-more-replicas",
          text: {
            vi: "Thêm 3 async replica nữa giữ nguyên luồng đồng bộ chậm",
            en: "Add 3 more async replicas with the same replication lag",
          },
          explanation: {
            vi: "Tất cả async replica đều vẫn trả về dữ liệu cũ khi đường nhân bản bị trễ.",
            en: "Additional lagging async replicas still return stale data.",
          },
        },
        {
          id: "opt-jitter",
          text: {
            vi: "Tăng edge jitter lên 50ms",
            en: "Increase edge jitter to 50ms",
          },
          explanation: {
            vi: "Chỉ làm tăng độ trễ mạng chứ không giảm replication lag.",
            en: "Increases network latency without reducing replication lag.",
          },
        },
      ],
      correctOptionId: "opt-wt-primary",
      rootCauseExplanation: {
        vi: "Mọi lượt đọc đi thẳng vào Async Read Replica mà không có lớp cache nhất quán hay fallback về Primary DB sẽ hứng trọn tác động khi replication lag bùng phát.",
        en: "Routing 100% of reads straight to an async replica with no consistent cache or primary fallback exposes users directly to replication lag.",
      },
      propagationSummary: {
        vi: "Replication lag +800ms -> Stale probability ~84% -> Vi phạm ngưỡng nhất quán đọc.",
        en: "+800ms replication lag -> ~84% stale read probability -> Consistency SLO breach.",
      },
    },
    optionalModules: [
      {
        id: "mod-wt-primary-fallback",
        label: { vi: "Thêm Write-Through Cache + Primary DB", en: "Add Write-Through Cache + Primary DB" },
        description: {
          vi: "Đặt Write-Through Cache phía trước và bổ sung Primary DB nhận các lượt miss cần dữ liệu mới nhất.",
          en: "Places a Write-Through Cache in front and adds Primary DB to serve fresh misses.",
        },
        tradeOffNote: {
          vi: "Tăng tải nhẹ lên Primary DB cho miss, đổi lại triệt tiêu gần như hoàn toàn stale read.",
          en: "Shifts cache misses onto Primary DB to virtually eliminate stale reads.",
        },
        removeConnectionIds: ["e-app-rep"],
        addNodes: [
          {
            id: "cache-wt",
            kind: "cache",
            label: "Write-Through Cache",
            position: { x: 72, y: 30 },
            config: {
              hitRate: 0.9,
              hitLatencyMs: 2,
              missLatencyMs: 6,
              capacity: 128,
              ttlMs: 8000,
              writePolicy: "write_through",
              missTargetNodeId: "db-primary",
            },
          },
          {
            id: "db-primary",
            kind: "sql_database",
            label: "Primary SQL DB (Fresh)",
            position: { x: 86, y: 24 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 80,
              processingLatencyMs: 12,
              isTerminal: true,
            },
          },
        ],
        addConnections: [
          { id: "e-app-cache", sourceId: "app-1", targetId: "cache-wt", baseLatencyMs: 2 },
          { id: "e-cache-pri", sourceId: "cache-wt", targetId: "db-primary", baseLatencyMs: 4 },
          { id: "e-app-rep-low", sourceId: "app-1", targetId: "db-replica", baseLatencyMs: 5, weight: 1 },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-cache-ttl",
        label: { vi: "TTL Cache (ms)", en: "Cache TTL (ms)" },
        description: {
          vi: "Điều chỉnh TTL phù hợp với cửa sổ đồng bộ.",
          en: "Tunes cache TTL to align with freshness targets.",
        },
        controlType: "range",
        targetNodeId: "cache-wt",
        configKey: "ttlMs",
        defaultValue: 8000,
        min: 1000,
        max: 20_000,
        step: 1000,
        unit: "ms",
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Write-Through Cache + chuyển hướng miss về Primary SQL DB (độ trễ đồng bộ = 0).",
        en: "Enable Write-Through Cache + route misses to Primary SQL DB (zero replication lag).",
      },
      activeModuleIds: ["mod-wt-primary-fallback"],
      leverValues: {
        "lever-cache-ttl": 8000,
      },
    },
    limitations: [
      {
        vi: "Stale read được ước lượng theo xác suất hàm tuyến tính bị chặn trên theo replicaLagMs.",
        en: "Stale read probability is modeled deterministically as a bounded function of replicaLagMs.",
      },
      {
        vi: "Không mô phỏng WAL LSN bookmark hay MVCC snapshot timestamp.",
        en: "Does not simulate physical WAL LSN watermarks or MVCC snapshot IDs.",
      },
    ],
  },
];
