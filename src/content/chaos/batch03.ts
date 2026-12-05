import { CHAOS_SCHEMA_VERSION, type ChaosScenarioDefinition } from "@/content/schemas/chaos";

export const CHAOS_SCENARIOS_BATCH_03: ReadonlyArray<ChaosScenarioDefinition> = [
  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-09-cache-outage-cold-cache",
    number: 9,
    slug: "cache-outage-and-cold-start",
    title: {
      vi: "Cache Lạnh (Cold Cache) & Sập Tầng Cache",
      en: "Cold Cache Stampede & Cache Outage",
    },
    subtitle: {
      vi: "Xóa sạch cache rồi sập node Redis gây bão truy vấn vào DB gốc.",
      en: "Cold cache flush followed by cache outage slamming origin DB; mitigated via singleflight & backup cache.",
    },
    severity: "critical",
    difficulty: "advanced",
    estimatedMinutes: 25,
    primaryFaultType: "cold_cache",
    faultTypesCovered: ["cold_cache", "cache_outage"],
    relatedLessonSlugs: ["cache-stampede-and-penetration", "cache-aside", "read-replicas"],
    relatedCaseStudySlugs: ["pastebin", "social-media-news-feed"],
    tags: ["cold-cache", "stampede", "singleflight"],
    defaultSeed: 90909,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 70,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Giữ tỉ lệ lỗi <= 8%, p95 <= 140ms và queue depth <= 45 khi cache bị flush lạnh rồi sập node chính.",
        en: "Hold error rate <= 8%, p95 <= 140ms, and queue depth <= 45 during cold cache flush and primary cache outage.",
      },
      hypothesis: {
        maxErrorRate: 0.08,
        maxP95LatencyMs: 140,
        maxQueueDepth: 45,
        minCompletedRps: 50,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 8%", en: "Error rate <= 8%" },
        { vi: "Độ trễ p95 <= 140ms", en: "p95 latency <= 140ms" },
        { vi: "Hàng đợi <= 45", en: "Queue depth <= 45" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Viral Readers",
          position: { x: 8, y: 50 },
          config: { arrivalKind: "constant", rps: 70, requestTimeoutMs: 1200 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "Feed API",
          position: { x: 34, y: 50 },
          config: { maxConcurrency: 24, maxQueueDepth: 100, processingLatencyMs: 6 },
        },
        {
          id: "cache-1",
          kind: "cache",
          label: "Primary Redis Cache",
          position: { x: 60, y: 50 },
          config: {
            hitRate: 0.9,
            hitLatencyMs: 2,
            missLatencyMs: 18,
            capacity: 48,
            ttlMs: 10_000,
            writePolicy: "cache_aside",
            singleflightEnabled: false,
            missTargetNodeId: "db-1",
          },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Origin SQL DB",
          position: { x: 86, y: 50 },
          config: {
            maxConcurrency: 3,
            maxQueueDepth: 20,
            processingLatencyMs: 32,
            isTerminal: true,
          },
        },
      ],
      connections: [
        { id: "e-c-app", sourceId: "client-1", targetId: "app-1", baseLatencyMs: 3 },
        { id: "e-app-cache", sourceId: "app-1", targetId: "cache-1", baseLatencyMs: 2 },
        { id: "e-cache-db", sourceId: "cache-1", targetId: "db-1", baseLatencyMs: 4 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-cold-flush",
        category: "cold_cache",
        label: {
          vi: "Xóa sạch Primary Redis Cache (Cold Cache)",
          en: "Flush Primary Redis Cache (Cold Start)",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 3500,
        targetNodeId: "cache-1",
        temporaryHitRate: 0.05,
      },
      {
        id: "f-cache-outage",
        category: "cache_outage",
        label: {
          vi: "Sập hoàn toàn Primary Redis Cache (4.0s -> 6.0s)",
          en: "Primary Redis Cache Outage (4.0s -> 6.0s)",
        },
        triggerAtMs: 4000,
        recoveryAtMs: 6000,
        targetNodeId: "cache-1",
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Cold flush tạo ra stampede hàng loạt đánh sập DB 3-slot; sau đó cache outage cắt đứt hoàn toàn đường tới DB.",
        en: "Cold cache flush causes a stampede overwhelming the 3-slot DB, and the subsequent cache outage severs requests entirely.",
      },
      diagnosticQuestion: {
        vi: "Cách nào vừa chống Cache Stampede khi cache lạnh, vừa sống sót khi node cache chính bị sập?",
        en: "How do you prevent cold-start stampedes AND survive a primary cache outage?",
      },
      options: [
        {
          id: "opt-sf-backup",
          text: {
            vi: "Bật Singleflight coalescing + thêm Backup Cache & mở rộng DB pool",
            en: "Enable Singleflight coalescing + add Backup Cache tier & expand DB concurrency",
          },
          explanation: {
            vi: "Chính xác: Singleflight gộp miss trùng hot-key, Backup Cache giữ luồng chạy khi cache-1 chết, và DB pool lớn hơn chịu tải miss.",
            en: "Correct: Singleflight coalesces concurrent hot-key misses, Backup Cache covers cache-1 outages, and a wider DB pool absorbs origin fetches.",
          },
        },
        {
          id: "opt-smaller-ttl",
          text: {
            vi: "Giảm TTL xuống 100ms",
            en: "Lower TTL to 100ms",
          },
          explanation: {
            vi: "TTL quá ngắn gây hết hạn liên tục và tăng tỉ lệ miss dội vào DB.",
            en: "Short TTLs cause constant expirations and continuous DB pressure.",
          },
        },
        {
          id: "opt-fifo",
          text: {
            vi: "Chỉ đổi eviction sang FIFO",
            en: "Only switch eviction policy to FIFO",
          },
          explanation: {
            vi: "Không ngăn được stampede hay khắc phục cache outage.",
            en: "Neither prevents miss stampedes nor survives a cache crash.",
          },
        },
      ],
      correctOptionId: "opt-sf-backup",
      rootCauseExplanation: {
        vi: "Singleflight tránh hàng chục miss cùng key đập DB cùng lúc; đường dự phòng Backup Cache + DB pool rộng ngăn sập dây chuyền khi cache-1 ngừng hoạt động.",
        en: "Singleflight collapses duplicate in-flight misses while a standby Cache-2 and expanded DB pool eliminate single-cache-node SPOF.",
      },
      propagationSummary: {
        vi: "Cold flush -> Stampede dồn DB 3-slot -> Cache outage -> no_healthy_upstream.",
        en: "Cold flush -> 3-slot DB stampede -> Cache outage -> no_healthy_upstream.",
      },
    },
    optionalModules: [
      {
        id: "mod-backup-cache",
        label: { vi: "Thêm Backup Cache Node + Nâng DB Pool", en: "Add Backup Cache Node + Widen DB Pool" },
        description: {
          vi: "Thêm Backup Cache song song cho Feed API và tăng concurrency Origin DB lên 14.",
          en: "Adds a redundant Backup Cache node and scales Origin SQL DB concurrency to 14.",
        },
        tradeOffNote: {
          vi: "Tốn thêm RAM cache dự phòng nhưng triệt tiêu cache SPOF.",
          en: "Adds standby cache memory cost to eliminate cache-tier SPOF.",
        },
        addNodes: [
          {
            id: "cache-2",
            kind: "cache",
            label: "Backup Redis Cache",
            position: { x: 60, y: 22 },
            config: {
              hitRate: 0.9,
              hitLatencyMs: 2,
              missLatencyMs: 12,
              capacity: 64,
              ttlMs: 10_000,
              writePolicy: "cache_aside",
              singleflightEnabled: true,
              missTargetNodeId: "db-1",
            },
          },
        ],
        addConnections: [
          { id: "e-app-cache2", sourceId: "app-1", targetId: "cache-2", baseLatencyMs: 2 },
          { id: "e-cache2-db", sourceId: "cache-2", targetId: "db-1", baseLatencyMs: 4 },
        ],
        patchNodes: [
          { nodeId: "app-1", configPatch: { strategy: "least_connections" } },
          { nodeId: "db-1", configPatch: { maxConcurrency: 14, maxQueueDepth: 80, processingLatencyMs: 18 } },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-singleflight",
        label: { vi: "Bật Singleflight Miss Coalescing", en: "Enable Singleflight Coalescing" },
        description: {
          vi: "Gộp các miss đồng thời trên cùng hot-key thành 1 truy vấn xuống DB.",
          en: "Coalesces concurrent cold misses on identical keys into one origin fetch.",
        },
        controlType: "boolean",
        targetNodeKind: "cache",
        configKey: "singleflightEnabled",
        defaultValue: false,
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Singleflight Coalescing + Backup Redis Cache + nâng Origin DB concurrency lên 14.",
        en: "Enable Singleflight Coalescing + Backup Redis Cache + scale Origin DB concurrency to 14.",
      },
      activeModuleIds: ["mod-backup-cache"],
      leverValues: {
        "lever-singleflight": true,
      },
    },
    limitations: [
      {
        vi: "Key distribution dùng tập hot-key mẫu (25% key chiếm 80% truy cập) theo cấu hình DeterministicCacheStore.",
        en: "Key access skew follows DeterministicCacheStore's hot-key distribution model.",
      },
      {
        vi: "Không mô phỏng warm-up snapshot RDB/AOF từ đĩa.",
        en: "Does not model disk-based RDB/AOF snapshot reload times.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-10-broker-consumer-lag",
    number: 10,
    slug: "broker-outage-slow-consumers",
    title: {
      vi: "Chậm Consumer & Sập Message Broker",
      en: "Slow Consumer Lag & Message Broker Outage",
    },
    subtitle: {
      vi: "Worker bị chậm gây ùn ứ hàng đợi, nối tiếp bằng sự cố broker chính.",
      en: "Slow worker backpressure followed by primary broker outage; mitigated with worker pool & standby broker.",
    },
    severity: "high",
    difficulty: "advanced",
    estimatedMinutes: 22,
    primaryFaultType: "consumer_slowdown",
    faultTypesCovered: ["consumer_slowdown", "message_broker_outage"],
    relatedLessonSlugs: ["producer-consumer-pattern", "consumer-groups-and-offsets", "dead-letter-queues-and-retries"],
    relatedCaseStudySlugs: ["notification-system", "ecommerce-flash-sale"],
    tags: ["message-broker", "consumer-lag", "worker-pool"],
    defaultSeed: 101010,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1400,
    },
    steadyState: {
      description: {
        vi: "Giữ tỉ lệ lỗi <= 8%, p95 <= 160ms và queue depth <= 50 khi Worker chậm 6x và Broker chính tạm sập.",
        en: "Keep error rate <= 8%, p95 <= 160ms, and queue depth <= 50 during 6x worker slowdown and primary broker outage.",
      },
      hypothesis: {
        maxErrorRate: 0.08,
        maxP95LatencyMs: 160,
        maxQueueDepth: 50,
        minCompletedRps: 40,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 8%", en: "Error rate <= 8%" },
        { vi: "Độ trễ p95 <= 160ms", en: "p95 latency <= 160ms" },
        { vi: "Hàng đợi <= 50", en: "Queue depth <= 50" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Event Producers",
          position: { x: 8, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1400 },
        },
        {
          id: "gw-1",
          kind: "api_gateway",
          label: "Ingest Gateway",
          position: { x: 32, y: 50 },
          config: { maxConcurrency: 32, maxQueueDepth: 100, processingLatencyMs: 4 },
        },
        {
          id: "mq-1",
          kind: "message_broker",
          label: "Primary Broker",
          position: { x: 58, y: 50 },
          config: {
            maxConcurrency: 20,
            maxQueueDepth: 120,
            processingLatencyMs: 5,
            partitionCount: 4,
            consumerCount: 2,
            dlqEnabled: true,
          },
        },
        {
          id: "worker-1",
          kind: "worker",
          label: "Notification Worker 1",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 4, maxQueueDepth: 25, processingLatencyMs: 25, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-gw", sourceId: "client-1", targetId: "gw-1", baseLatencyMs: 4 },
        { id: "e-gw-mq1", sourceId: "gw-1", targetId: "mq-1", baseLatencyMs: 4 },
        { id: "e-mq1-w1", sourceId: "mq-1", targetId: "worker-1", baseLatencyMs: 4 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-worker-slow",
        category: "consumer_slowdown",
        label: {
          vi: "Worker 1 chậm 6x + 50ms (1.2s -> 3.6s)",
          en: "Worker 1 6x slowdown + 50ms (1.2s -> 3.6s)",
        },
        triggerAtMs: 1200,
        recoveryAtMs: 3600,
        targetNodeId: "worker-1",
        multiplier: 6,
        additiveMs: 50,
      },
      {
        id: "f-broker-outage",
        category: "message_broker_outage",
        label: {
          vi: "Primary Broker ngừng hoạt động (4.0s -> 6.0s)",
          en: "Primary Broker Outage (4.0s -> 6.0s)",
        },
        triggerAtMs: 4000,
        recoveryAtMs: 6000,
        targetNodeId: "mq-1",
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Worker đơn lẻ tụt tốc độ gây tràn hàng đợi (queue_overflow); tiếp đó Primary Broker sập làm ingest thất bại hoàn toàn.",
        en: "Single-worker slowdown triggers queue overflow, then primary broker failure halts ingestion completely.",
      },
      diagnosticQuestion: {
        vi: "Thiết kế nào giúp vừa giải phóng consumer lag, vừa duy trì ingest khi broker chính sập?",
        en: "Which topology improvement resolves consumer lag AND sustains ingestion during a broker outage?",
      },
      options: [
        {
          id: "opt-ha-pool",
          text: {
            vi: "Bổ sung Standby Broker + Worker Pool mở rộng với Ingest Gateway định tuyến Least Connections",
            en: "Add Standby Broker + parallel Worker Pool with Least-Connections Ingest Gateway",
          },
          explanation: {
            vi: "Chính xác: Worker 2 giảm tải ngay khi Worker 1 chậm và Standby Broker tiếp quản khi Primary Broker sập.",
            en: "Correct: Worker 2 absorbs backlog when Worker 1 slows, and Standby Broker takes over when Primary Broker crashes.",
          },
        },
        {
          id: "opt-drop-dlq",
          text: {
            vi: "Tắt Dead Letter Queue trên Broker",
            en: "Disable Dead Letter Queue on the Broker",
          },
          explanation: {
            vi: "Không tăng năng lực worker hay khả dụng broker.",
            en: "Does not improve worker throughput or broker redundancy.",
          },
        },
        {
          id: "opt-reduce-partitions",
          text: {
            vi: "Giảm số partition từ 4 xuống 1",
            en: "Reduce partition count from 4 to 1",
          },
          explanation: {
            vi: "Giảm mức độ song song của consumer group.",
            en: "Restricts consumer-group parallelism.",
          },
        },
      ],
      correctOptionId: "opt-ha-pool",
      rootCauseExplanation: {
        vi: "Thiếu worker song song khiến consumer lag khuếch đại ngay khi một worker chậm, và single-broker architecture không chịu được broker outage.",
        en: "Lack of parallel consumers amplifies single-worker slowdowns, while single-broker wiring fails during broker outages.",
      },
      propagationSummary: {
        vi: "Worker chậm -> Hàng đợi tràn -> Broker crash -> Gateway mất đường đẩy thông điệp.",
        en: "Slow worker -> Queue saturation -> Broker crash -> Gateway ingest rejection.",
      },
    },
    optionalModules: [
      {
        id: "mod-broker-worker-ha",
        label: { vi: "Thêm Standby Broker + Worker 2", en: "Add Standby Broker + Worker 2" },
        description: {
          vi: "Thêm Broker 2 và Worker 2 tạo cặp song song chịu lỗi cả hai tầng.",
          en: "Adds Standby Broker 2 and Worker 2 for dual-tier resilience.",
        },
        tradeOffNote: {
          vi: "Tăng chi phí broker & worker nhưng bảo vệ thông điệp trước sự cố từng tầng.",
          en: "Doubles broker and worker footprint to eliminate single points of congestion.",
        },
        addNodes: [
          {
            id: "mq-2",
            kind: "message_broker",
            label: "Standby Broker 2",
            position: { x: 58, y: 22 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 120,
              processingLatencyMs: 5,
              partitionCount: 4,
              consumerCount: 4,
              dlqEnabled: true,
            },
          },
          {
            id: "worker-2",
            kind: "worker",
            label: "Notification Worker 2",
            position: { x: 86, y: 22 },
            config: { maxConcurrency: 10, maxQueueDepth: 60, processingLatencyMs: 14, isTerminal: true },
          },
        ],
        addConnections: [
          { id: "e-gw-mq2", sourceId: "gw-1", targetId: "mq-2", baseLatencyMs: 4 },
          { id: "e-mq1-w2", sourceId: "mq-1", targetId: "worker-2", baseLatencyMs: 4 },
          { id: "e-mq2-w1", sourceId: "mq-2", targetId: "worker-1", baseLatencyMs: 4 },
          { id: "e-mq2-w2", sourceId: "mq-2", targetId: "worker-2", baseLatencyMs: 4 },
        ],
        patchNodes: [
          {
            nodeId: "gw-1",
            configPatch: { strategy: "least_connections", healthCheckEnabled: true, healthCheckIntervalMs: 250 },
          },
          {
            nodeId: "mq-1",
            configPatch: { strategy: "least_connections" },
          },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-mq-strategy",
        label: { vi: "Định tuyến Broker -> Worker", en: "Broker -> Worker Strategy" },
        description: {
          vi: "Least Connections đẩy việc khỏi worker đang bị chậm.",
          en: "Least Connections steers tasks away from the slowed worker.",
        },
        controlType: "select",
        targetNodeKind: "message_broker",
        configKey: "strategy",
        defaultValue: "round_robin",
        options: [
          { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
          { value: "least_connections", label: { vi: "Least Connections", en: "Least Connections" } },
        ],
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Standby Broker 2 + Worker 2 + định tuyến Least Connections trên Gateway và Broker.",
        en: "Enable Standby Broker 2 + Worker 2 + Least Connections routing on Gateway and Brokers.",
      },
      activeModuleIds: ["mod-broker-worker-ha"],
      leverValues: {
        "lever-mq-strategy": "least_connections",
      },
    },
    limitations: [
      {
        vi: "Thứ tự FIFO nghiêm ngặt theo key partition được giản lược trong chế độ cân bằng tải Least Connections.",
        en: "Strict per-key partition ordering is relaxed under Least Connections failover routing.",
      },
      {
        vi: "Mọi hàng đợi đều nằm trong bộ nhớ DES, không ghi đĩa Raft/ISR.",
        en: "All broker queues reside in DES memory rather than disk-persisted Raft/ISR logs.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-11-retry-storm-cascade",
    number: 11,
    slug: "retry-storm-cascading-failure",
    title: {
      vi: "Bão Retry & Lỗi Dây chuyền (Cascading Failures)",
      en: "Retry Storm & Cascading Failures",
    },
    subtitle: {
      vi: "Retry không jitter khuếch đại lỗi dây chuyền từ cổng ngoài lên gateway.",
      en: "Aggressive unjittered retries triggering cascading tier collapse; contained via circuit breakers.",
    },
    severity: "critical",
    difficulty: "advanced",
    estimatedMinutes: 25,
    primaryFaultType: "retry_storm",
    faultTypesCovered: ["retry_storm", "cascading_failures"],
    relatedLessonSlugs: ["circuit-breaker", "exponential-backoff-and-jitter", "bulkhead-pattern"],
    relatedCaseStudySlugs: ["payment-processing-system", "notification-system"],
    tags: ["retry-storm", "circuit-breaker", "cascading-failure"],
    defaultSeed: 111111,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Sau khi tầng phụ thuộc gặp bão retry và lỗi dây chuyền, giữ khả năng phục hồi p95 <= 160ms và error rate cuối phiên <= 35% (hoặc isolate qua fallback) thay vì sập 100%.",
        en: "Contain retry storms and cascading crashes so fallback keeps p95 <= 160ms and steady-state error rate <= 20% instead of 100% collapse.",
      },
      hypothesis: {
        maxErrorRate: 0.2,
        maxP95LatencyMs: 160,
        minCompletedRps: 35,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 20% (cách ly lỗi dây chuyền)", en: "Error rate <= 20% (cascading failure contained)" },
        { vi: "Độ trễ p95 <= 160ms", en: "p95 latency <= 160ms" },
        { vi: "Throughput >= 35 RPS", en: "Completed throughput >= 35 RPS" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Checkout Client",
          position: { x: 8, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1200 },
        },
        {
          id: "gw-1",
          kind: "api_gateway",
          label: "Payment Gateway",
          position: { x: 32, y: 50 },
          config: {
            maxConcurrency: 32,
            maxQueueDepth: 100,
            processingLatencyMs: 5,
            circuitBreakerEnabled: false,
          },
        },
        {
          id: "svc-a",
          kind: "microservice",
          label: "Primary PSP Adapter",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 12, maxQueueDepth: 50, processingLatencyMs: 15 },
        },
        {
          id: "ext-psp",
          kind: "external_service",
          label: "External PSP A",
          position: { x: 86, y: 50 },
          config: {
            maxConcurrency: 12,
            maxQueueDepth: 40,
            processingLatencyMs: 30,
            failureProbability: 0.05,
            isTerminal: true,
          },
        },
      ],
      connections: [
        { id: "e-c-gw", sourceId: "client-1", targetId: "gw-1", baseLatencyMs: 3 },
        { id: "e-gw-svca", sourceId: "gw-1", targetId: "svc-a", baseLatencyMs: 4 },
        { id: "e-svca-psp", sourceId: "svc-a", targetId: "ext-psp", baseLatencyMs: 6 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-retry-storm",
        category: "retry_storm",
        label: {
          vi: "Bão Retry (5 retries cố định 5ms) tại Gateway",
          en: "Retry Storm (5 fixed 5ms retries) on Gateway",
        },
        triggerAtMs: 1200,
        recoveryAtMs: 5500,
        targetNodeId: "gw-1",
        maxRetries: 5,
        baseDelayMs: 5,
      },
      {
        id: "f-cascade-chain",
        category: "cascading_failures",
        label: {
          vi: "Lỗi dây chuyền External PSP A -> Primary PSP Adapter",
          en: "Cascading crash: External PSP A -> Primary PSP Adapter",
        },
        triggerAtMs: 2500,
        targetNodeIds: ["ext-psp", "svc-a"],
        stepDelayMs: 600,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Retry cố định không backoff khuếch đại lưu lượng vào PSP đang lỗi 25%, sau đó sập dây chuyền làm 100% request chết hẳn.",
        en: "Unjittered retries amplify load against a failing PSP, followed by a sequential cascade wiping out the entire call path.",
      },
      diagnosticQuestion: {
        vi: "Cơ chế nào ngăn lỗi từ PSP A lan truyền lên Gateway và chuyển sang kênh dự phòng lành mạnh?",
        en: "How do you stop PSP A failures from cascading and fail over cleanly?",
      },
      options: [
        {
          id: "opt-cb-bulkhead",
          text: {
            vi: "Bật Circuit Breaker + Health Check trên Gateway và tách Bulkhead sang PSP B dự phòng",
            en: "Enable Gateway Circuit Breaker + Health Checks and isolate a Bulkhead path to Backup PSP B",
          },
          explanation: {
            vi: "Chính xác: Gateway cắt mạch kênh hỏng và cô lập traffic sang nhánh PSP B khỏe mạnh.",
            en: "Correct: Gateway trips around the failing path and isolates traffic onto healthy Backup PSP B.",
          },
        },
        {
          id: "opt-more-retries",
          text: {
            vi: "Tăng maxRetries lên 10 với delay 1ms",
            en: "Increase maxRetries to 10 with 1ms delay",
          },
          explanation: {
            vi: "Chỉ làm bão retry tồi tệ gấp đôi.",
            en: "Worsens the retry storm.",
          },
        },
        {
          id: "opt-remove-gw",
          text: {
            vi: "Cho Client gọi thẳng External PSP A",
            en: "Have Client call External PSP A directly",
          },
          explanation: {
            vi: "Mất luôn cổng kiểm soát và fallback.",
            en: "Removes gateway isolation and failover.",
          },
        },
      ],
      correctOptionId: "opt-cb-bulkhead",
      rootCauseExplanation: {
        vi: "Một đường đơn nhất kết hợp retry không kiểm soát biến lỗi cục bộ thành bão tải và sập dây chuyền.",
        en: "A single unisolated dependency path combined with aggressive retries turns partial errors into total cascading downtime.",
      },
      propagationSummary: {
        vi: "External PSP lỗi -> Bão Retry 5x -> Cascade crash svc-a -> Mất 100% thanh toán.",
        en: "External PSP errors -> 5x Retry storm -> Cascading svc-a crash -> 100% checkout outage.",
      },
    },
    optionalModules: [
      {
        id: "mod-bulkhead-psp-b",
        label: { vi: "Thêm Nhánh Bulkhead PSP B Dự phòng", en: "Add Bulkhead Backup PSP B Path" },
        description: {
          vi: "Thêm Secondary Adapter + External PSP B (tỉ lệ lỗi 0%) cô lập hoàn toàn khỏi chuỗi lỗi bên A.",
          en: "Adds a bulkhead-isolated Secondary Adapter + External PSP B path.",
        },
        tradeOffNote: {
          vi: "Tốn chi phí tích hợp multi-PSP nhưng ngăn đứt gãy toàn bộ thanh toán.",
          en: "Increases multi-PSP integration complexity while preventing total payment outage.",
        },
        addNodes: [
          {
            id: "svc-b",
            kind: "microservice",
            label: "Backup PSP Adapter B",
            position: { x: 58, y: 20 },
            config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 12, weight: 4 },
          },
          {
            id: "ext-psp-b",
            kind: "external_service",
            label: "External PSP B (Healthy)",
            position: { x: 86, y: 20 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 80,
              processingLatencyMs: 22,
              failureProbability: 0,
              isTerminal: true,
            },
          },
        ],
        addConnections: [
          { id: "e-gw-svcb", sourceId: "gw-1", targetId: "svc-b", baseLatencyMs: 4, weight: 4 },
          { id: "e-svcb-pspb", sourceId: "svc-b", targetId: "ext-psp-b", baseLatencyMs: 6 },
        ],
        patchNodes: [
          {
            nodeId: "gw-1",
            configPatch: {
              strategy: "weighted_round_robin",
              healthCheckEnabled: true,
              healthCheckIntervalMs: 200,
              unhealthyThreshold: 1,
            },
          },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-cb",
        label: { vi: "Bật Circuit Breaker trên Gateway", en: "Enable Gateway Circuit Breaker" },
        description: {
          vi: "Ngắt mạch nhanh khi phát hiện lỗi liên tiếp.",
          en: "Trips open on consecutive downstream failures.",
        },
        controlType: "boolean",
        targetNodeId: "gw-1",
        configKey: "circuitBreakerEnabled",
        defaultValue: false,
      },
      {
        id: "lever-shed",
        label: { vi: "Bật Load Shedding", en: "Enable Load Shedding" },
        description: {
          vi: "Bảo vệ bộ nhớ Gateway nếu hàng đợi tăng vọt.",
          en: "Protects Gateway queue stability under backpressure.",
        },
        controlType: "boolean",
        targetNodeId: "gw-1",
        configKey: "loadSheddingEnabled",
        defaultValue: false,
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Nhánh Bulkhead PSP B + Health Check (200ms) + Circuit Breaker & Load Shedding.",
        en: "Enable Bulkhead PSP B Path + Health Checks (200ms) + Circuit Breaker & Load Shedding.",
      },
      activeModuleIds: ["mod-bulkhead-psp-b"],
      leverValues: {
        "lever-cb": true,
        "lever-shed": true,
      },
    },
    limitations: [
      {
        vi: "RETRY_STORM ghi đè tạm thời cấu hình retry của node mục tiêu trong khoảng thời gian diễn tập.",
        en: "RETRY_STORM temporarily overrides the target node's retry policy during the fault window.",
      },
      {
        vi: "Không gửi webhook hay giao dịch tài chính thật ra bên ngoài.",
        en: "Issues zero real external webhooks or financial transactions.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-12-regional-outage-partial-recovery",
    number: 12,
    slug: "regional-outage-partial-recovery",
    title: {
      vi: "Mất Cả Vùng & Phục hồi Một phần (Partial Recovery)",
      en: "Regional Outage & Degraded Partial Recovery",
    },
    subtitle: {
      vi: "Sập toàn bộ Region A rồi phục hồi ở mức 40% năng lực; kiểm chứng active-active multi-region.",
      en: "Full Region A outage followed by 40% degraded partial recovery; mitigated with active-active Region B.",
    },
    severity: "critical",
    difficulty: "advanced",
    estimatedMinutes: 25,
    primaryFaultType: "regional_outage",
    faultTypesCovered: ["regional_outage", "partial_recovery"],
    relatedLessonSlugs: ["multi-region-architecture", "disaster-recovery-rpo-and-rto", "least-connections"],
    relatedCaseStudySlugs: ["ride-hailing-system", "cloud-file-storage"],
    tags: ["multi-region", "regional-outage", "partial-recovery"],
    defaultSeed: 121212,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Giữ tỉ lệ lỗi <= 8%, p95 <= 130ms và phục hồi ổn định ngay cả khi Region A sập hoàn toàn rồi chỉ hồi phục 40% năng lực.",
        en: "Keep error rate <= 8% and p95 <= 130ms even when Region A goes offline and then partially recovers at 40% capacity.",
      },
      hypothesis: {
        maxErrorRate: 0.08,
        maxP95LatencyMs: 130,
        minCompletedRps: 40,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 8%", en: "Error rate <= 8%" },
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
          label: "Global Users",
          position: { x: 8, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1200 },
        },
        {
          id: "glb-1",
          kind: "load_balancer",
          label: "Global Edge LB",
          position: { x: 32, y: 50 },
          config: { strategy: "round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 200 },
        },
        {
          id: "app-a",
          kind: "app_server",
          label: "App (Region A)",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 14 },
        },
        {
          id: "db-a",
          kind: "sql_database",
          label: "DB (Region A)",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 12, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-glb", sourceId: "client-1", targetId: "glb-1", baseLatencyMs: 5 },
        { id: "e-glb-appa", sourceId: "glb-1", targetId: "app-a", baseLatencyMs: 5 },
        { id: "e-appa-dba", sourceId: "app-a", targetId: "db-a", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-region-a-outage",
        category: "regional_outage",
        label: {
          vi: "Sự cố mất cả Region A (App A + DB A)",
          en: "Region A Outage (App A + DB A offline)",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 4200,
        regionId: "region-a",
        targetNodeIds: ["app-a", "db-a"],
      },
      {
        id: "f-partial-recovery-a",
        category: "partial_recovery",
        label: {
          vi: "Phục hồi một phần App A ở mức 35% năng lực & chậm 2x",
          en: "Partial recovery of App A at 35% capacity & 2x latency",
        },
        triggerAtMs: 4300,
        recoveryAtMs: 7000,
        targetNodeId: "app-a",
        capacityRatio: 0.35,
        multiplier: 2,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Trong 2.7s mất Region A toàn hệ thống sập 100%; sau khi khôi phục một phần (35% capacity, 2x latency), App A bị quá tải ngay lập tức nếu nhận lại toàn bộ lưu lượng.",
        en: "Region A outage causes 100% failure for 2.7s; after partial recovery (35% capacity, 2x latency), App A immediately saturates if all traffic returns to it.",
      },
      diagnosticQuestion: {
        vi: "Kiến trúc nào vừa chịu được mất cả Region A, vừa tránh đẩy tải dồn vào node đang ở trạng thái degraded (partial recovery)?",
        en: "Which architecture survives a full Region A outage AND avoids overloading a partially recovered degraded node?",
      },
      options: [
        {
          id: "opt-active-active",
          text: {
            vi: "Triển khai Active-Active Region B (App B + DB B) kết hợp Least Connections trên Global LB",
            en: "Deploy Active-Active Region B (App B + DB B) with Least Connections on Global Edge LB",
          },
          explanation: {
            vi: "Chính xác: Region B gánh toàn bộ tải khi Region A chết và tiếp tục gánh phần lớn tải trong lúc App A đang phục hồi suy giảm.",
            en: "Correct: Region B absorbs traffic during Region A outage and shields degraded App A during partial recovery via Least Connections.",
          },
        },
        {
          id: "opt-single-region-retry",
          text: {
            vi: "Giữ nguyên 1 Region và bật retry",
            en: "Keep single region and enable retries",
          },
          explanation: {
            vi: "Retry không thể khôi phục một region đang mất điện/mạng hoàn toàn.",
            en: "Retries cannot reach an offline region.",
          },
        },
        {
          id: "opt-increase-queue",
          text: {
            vi: "Tăng maxQueueDepth của App A lên 5000",
            en: "Raise App A maxQueueDepth to 5000",
          },
          explanation: {
            vi: "Không hoạt động khi App A bị crash ở giai đoạn regional outage.",
            en: "Ineffective while App A is offline during the outage.",
          },
        },
      ],
      correctOptionId: "opt-active-active",
      rootCauseExplanation: {
        vi: "Single-region deployment không có nơi chuyển tải khi cả vùng sập; đồng thời sau partial recovery, Round Robin vẫn chia đều 50/50 thay vì né node suy giảm.",
        en: "Single-region architecture has zero failover capacity, and naive Round-Robin overloads partially recovered nodes.",
      },
      propagationSummary: {
        vi: "Mất Region A -> 100% lỗi -> Phục hồi 35% -> Hàng đợi dồn ứ & tăng p95 nếu thiếu Least Connections + Region B.",
        en: "Region A down -> 100% failure -> 35% partial recovery -> Queue saturation without Least Connections + Region B.",
      },
    },
    optionalModules: [
      {
        id: "mod-region-b-active",
        label: { vi: "Thêm Active-Active Region B (App B + DB B)", en: "Add Active-Active Region B (App B + DB B)" },
        description: {
          vi: "Bổ sung cụm compute và database độc lập tại Region B.",
          en: "Adds an independent compute and database stack in Region B.",
        },
        tradeOffNote: {
          vi: "Tăng chi phí hạ tầng đa vùng và yêu cầu đồng bộ dữ liệu bất đồng bộ giữa Region A & B.",
          en: "Increases multi-region cost and introduces cross-region async replication complexity.",
        },
        addNodes: [
          {
            id: "app-b",
            kind: "app_server",
            label: "App (Region B)",
            position: { x: 58, y: 20 },
            config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 12 },
          },
          {
            id: "db-b",
            kind: "sql_database",
            label: "DB (Region B)",
            position: { x: 86, y: 20 },
            config: { maxConcurrency: 24, maxQueueDepth: 100, processingLatencyMs: 12, isTerminal: true },
          },
        ],
        addConnections: [
          { id: "e-glb-appb", sourceId: "glb-1", targetId: "app-b", baseLatencyMs: 8 },
          { id: "e-appb-dbb", sourceId: "app-b", targetId: "db-b", baseLatencyMs: 5 },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-glb-strategy",
        label: { vi: "Thuật toán Global Edge LB", en: "Global Edge LB Strategy" },
        description: {
          vi: "Least Connections tự động giảm tải cho Region A khi đang ở trạng thái degraded.",
          en: "Least Connections naturally shifts traffic away from degraded Region A.",
        },
        controlType: "select",
        targetNodeId: "glb-1",
        configKey: "strategy",
        defaultValue: "round_robin",
        options: [
          { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
          { value: "least_connections", label: { vi: "Least Connections", en: "Least Connections" } },
        ],
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Active-Active Region B (App B + DB B) + Least Connections trên Global Edge LB.",
        en: "Enable Active-Active Region B (App B + DB B) + Least Connections on Global Edge LB.",
      },
      activeModuleIds: ["mod-region-b-active"],
      leverValues: {
        "lever-glb-strategy": "least_connections",
      },
    },
    limitations: [
      {
        vi: "Mô phỏng active-active không tính trễ đồng bộ ghi xuyên lục địa (cross-region consensus).",
        en: "Active-active model omits cross-region synchronous write consensus latency.",
      },
      {
        vi: "Mọi tác động chỉ diễn ra trong DES sandbox, không ảnh hưởng hạ tầng cloud thật.",
        en: "All regional outages run strictly inside the in-memory DES sandbox.",
      },
    ],
  },
];
