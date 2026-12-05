import { CHAOS_SCHEMA_VERSION, type ChaosScenarioDefinition } from "@/content/schemas/chaos";

export const CHAOS_SCENARIOS_BATCH_01: ReadonlyArray<ChaosScenarioDefinition> = [
  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-01-random-server-crash",
    number: 1,
    slug: "random-server-crash-failover",
    title: {
      vi: "Sập Server Ngẫu nhiên & Tắt Node Mục tiêu",
      en: "Random Server Crash & Targeted Node Shutdown",
    },
    subtitle: {
      vi: "Kiểm chứng health check và định tuyến failover khi instance bị sập giữa lúc chạy.",
      en: "Verify active health checks and failover routing when compute nodes crash mid-flight.",
    },
    severity: "high",
    difficulty: "beginner",
    estimatedMinutes: 15,
    primaryFaultType: "random_server_failure",
    faultTypesCovered: ["random_server_failure", "targeted_node_shutdown"],
    relatedLessonSlugs: ["load-balancer-fundamentals", "least-connections", "heartbeat-and-failure-detection"],
    relatedCaseStudySlugs: ["url-shortener"],
    tags: ["failover", "health-check", "load-balancer"],
    defaultSeed: 10101,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 60,
      requestTimeoutMs: 2000,
    },
    steadyState: {
      description: {
        vi: "Hệ thống phải giữ tỉ lệ lỗi dưới 5% và p95 dưới 120ms ngay cả khi một server ứng dụng bị sập.",
        en: "System must sustain < 5% error rate and < 120ms p95 latency even when an application node crashes.",
      },
      hypothesis: {
        maxErrorRate: 0.05,
        maxP95LatencyMs: 120,
        minCompletedRps: 45,
        minAvailabilityPct: 95,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 5% (Availability >= 95%)", en: "Error rate <= 5% (Availability >= 95%)" },
        { vi: "Độ trễ p95 <= 120ms", en: "p95 latency <= 120ms" },
        { vi: "Throughput hoàn thành >= 45 RPS", en: "Completed throughput >= 45 RPS" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Traffic Client",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 60, requestTimeoutMs: 2000 },
        },
        {
          id: "lb-1",
          kind: "load_balancer",
          label: "Edge Load Balancer",
          position: { x: 34, y: 50 },
          config: { strategy: "round_robin", healthCheckEnabled: false },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Server A",
          position: { x: 60, y: 30 },
          config: { maxConcurrency: 8, maxQueueDepth: 60, processingLatencyMs: 20 },
        },
        {
          id: "app-2",
          kind: "app_server",
          label: "App Server B",
          position: { x: 60, y: 70 },
          config: { maxConcurrency: 8, maxQueueDepth: 60, processingLatencyMs: 20 },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Primary SQL DB",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 24, maxQueueDepth: 80, processingLatencyMs: 10, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-lb", sourceId: "client-1", targetId: "lb-1", baseLatencyMs: 4 },
        { id: "e-lb-a1", sourceId: "lb-1", targetId: "app-1", baseLatencyMs: 4 },
        { id: "e-lb-a2", sourceId: "lb-1", targetId: "app-2", baseLatencyMs: 4 },
        { id: "e-a1-db", sourceId: "app-1", targetId: "db-1", baseLatencyMs: 5 },
        { id: "e-a2-db", sourceId: "app-2", targetId: "db-1", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-random-app",
        category: "random_server_failure",
        label: {
          vi: "Đánh sập ngẫu nhiên 1 App Server",
          en: "Random App Server Crash",
        },
        triggerAtMs: 1500,
        targetNodeIds: ["app-1", "app-2"],
      },
      {
        id: "f-targeted-node-check",
        category: "targeted_node_shutdown",
        label: {
          vi: "Tắt mục tiêu App Server A (khôi phục sau 2.5s)",
          en: "Targeted Shutdown on App Server A (recovers after 2.5s)",
        },
        triggerAtMs: 4500,
        recoveryAtMs: 7000,
        targetNodeId: "app-1",
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Khi một app server bị sập, gần 50% tổng lưu lượng tiếp tục bị ném vào node chết.",
        en: "When an app server crashes, roughly 50% of traffic continues hitting the dead node.",
      },
      diagnosticQuestion: {
        vi: "Nguyên nhân gốc rễ khiến Load Balancer vẫn gửi request tới node đã sập là gì?",
        en: "What is the root cause of the Load Balancer still forwarding traffic to the crashed server?",
      },
      options: [
        {
          id: "opt-hc",
          text: {
            vi: "Load Balancer tắt Active Health Check và thiếu node dự phòng (N+1) đủ năng lực",
            en: "Active health checks are disabled on the Load Balancer and capacity lacks N+1 headroom",
          },
          explanation: {
            vi: "Chính xác: không có health probe chủ động, Round-Robin mù quáng định tuyến tới instance đã chết.",
            en: "Correct: without active health probes, Round-Robin keeps routing blindly into crashed instances.",
          },
        },
        {
          id: "opt-dns",
          text: {
            vi: "SQL Database không có read replica",
            en: "SQL Database lacks a read replica",
          },
          explanation: {
            vi: "Chưa đúng: DB vẫn khỏe mạnh và dư concurrency; lỗi xảy ra tại tầng LB -> App.",
            en: "Incorrect: the DB remains healthy with spare concurrency; failures happen between LB and App.",
          },
        },
        {
          id: "opt-ttl",
          text: {
            vi: "Client timeout quá lớn (2000ms)",
            en: "Client timeout is too generous (2000ms)",
          },
          explanation: {
            vi: "Chưa đúng: request thất bại ngay lập tức (node_crashed), không phải do hết hạn timeout.",
            en: "Incorrect: requests fail immediately with node_crashed rather than waiting for timeout.",
          },
        },
      ],
      correctOptionId: "opt-hc",
      rootCauseExplanation: {
        vi: "Thiếu Active Health Checks khiến LB không loại node chết khỏi vòng quay, đồng thời 1 node còn lại (concurrency 8) không đủ gánh toàn bộ 60 RPS nếu không có node dự phòng N+1.",
        en: "Missing active health checks prevent the LB from ejecting crashed instances, while a single survivor lacks N+1 concurrency headroom.",
      },
      propagationSummary: {
        vi: "Node chết -> LB không phát hiện -> Request rớt ngay tại cổng LB->App -> Vi phạm SLA khả dụng.",
        en: "Crashed node -> Undetected by LB -> Immediate upstream failures -> Availability SLA breach.",
      },
    },
    optionalModules: [
      {
        id: "mod-standby-app",
        label: { vi: "Thêm App Server C (Dự phòng N+1)", en: "Add App Server C (N+1 Redundancy)" },
        description: {
          vi: "Bổ sung node tính toán thứ 3 để gánh tải khi 1–2 node sập đồng thời.",
          en: "Adds a third compute instance to preserve capacity when nodes fail.",
        },
        tradeOffNote: {
          vi: "Tăng chi phí compute ~33% để đổi lấy khả năng chịu lỗi N+1.",
          en: "Adds ~33% compute cost in exchange for N+1 fault tolerance.",
        },
        addNodes: [
          {
            id: "app-3",
            kind: "app_server",
            label: "App Server C",
            position: { x: 60, y: 12 },
            config: { maxConcurrency: 12, maxQueueDepth: 80, processingLatencyMs: 18 },
          },
        ],
        addConnections: [
          { id: "e-lb-a3", sourceId: "lb-1", targetId: "app-3", baseLatencyMs: 4 },
          { id: "e-a3-db", sourceId: "app-3", targetId: "db-1", baseLatencyMs: 5 },
        ],
        patchNodes: [
          { nodeId: "app-1", configPatch: { maxConcurrency: 12, processingLatencyMs: 18 } },
          { nodeId: "app-2", configPatch: { maxConcurrency: 12, processingLatencyMs: 18 } },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-hc",
        label: { vi: "Bật Active Health Check trên LB", en: "Enable LB Active Health Checks" },
        description: {
          vi: "Tự động thăm dò và loại bỏ node hỏng khỏi pool định tuyến.",
          en: "Periodically probes upstreams and ejects crashed instances.",
        },
        controlType: "boolean",
        targetNodeId: "lb-1",
        configKey: "healthCheckEnabled",
        defaultValue: false,
      },
      {
        id: "lever-hc-interval",
        label: { vi: "Chu kỳ Health Check (ms)", en: "Health Check Interval (ms)" },
        description: {
          vi: "Chu kỳ kiểm tra ngắn giúp giảm thời gian blackhole.",
          en: "Shorter probe intervals minimize the failure detection window.",
        },
        controlType: "range",
        targetNodeId: "lb-1",
        configKey: "healthCheckIntervalMs",
        defaultValue: 500,
        min: 150,
        max: 1000,
        step: 50,
        unit: "ms",
      },
      {
        id: "lever-strategy",
        label: { vi: "Thuật toán Cân bằng tải", en: "Load Balancing Strategy" },
        description: {
          vi: "Chuyển sang Least Connections để tránh dồn hàng đợi.",
          en: "Switch to Least Connections to balance active work.",
        },
        controlType: "select",
        targetNodeId: "lb-1",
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
        vi: "Bật Active Health Check (200ms) + Least Connections + bổ sung App Server C (N+1).",
        en: "Enable Active Health Checks (200ms) + Least Connections + add App Server C (N+1).",
      },
      activeModuleIds: ["mod-standby-app"],
      leverValues: {
        "lever-hc": true,
        "lever-hc-interval": 200,
        "lever-strategy": "least_connections",
      },
    },
    limitations: [
      {
        vi: "Health check mô hình hóa thăm dò tức thời theo tick DES, không mô phỏng bắt tay TCP SYN/FIN thật.",
        en: "Health checks model deterministic DES probes rather than real kernel TCP SYN/FIN handshakes.",
      },
      {
        vi: "Mọi lỗi chỉ tác động lên topology mô phỏng trong bộ nhớ.",
        en: "All faults act strictly on the in-memory simulated topology.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-02-network-latency-tail",
    number: 2,
    slug: "cross-az-network-latency-tail",
    title: {
      vi: "Tiêm Độ trễ Mạng & Khuếch đại Tail Latency",
      en: "Cross-AZ Network Latency Injection & Tail Amplification",
    },
    subtitle: {
      vi: "Độ trễ đường truyền tăng đột biến vượt ngưỡng timeout và cách cache hóa giải.",
      en: "Link RTT spikes past client deadlines and how edge caching isolates tail latency.",
    },
    severity: "high",
    difficulty: "beginner",
    estimatedMinutes: 15,
    primaryFaultType: "network_latency_injection",
    faultTypesCovered: ["network_latency_injection"],
    relatedLessonSlugs: ["cache-aside", "http-request-lifecycle", "latency-percentiles"],
    relatedCaseStudySlugs: ["url-shortener", "pastebin"],
    tags: ["latency", "timeout", "caching"],
    defaultSeed: 20202,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 320,
    },
    steadyState: {
      description: {
        vi: "Giữ p95 dưới 180ms và tỉ lệ lỗi (bao gồm timeout) dưới 10% khi đường truyền liên AZ tới DB bị trễ.",
        en: "Keep p95 latency <= 180ms and total error/timeout rate <= 10% during cross-AZ DB link slowdown.",
      },
      hypothesis: {
        maxErrorRate: 0.1,
        maxP95LatencyMs: 180,
        minCompletedRps: 40,
      },
      criteriaLabels: [
        { vi: "Độ trễ p95 <= 180ms", en: "p95 latency <= 180ms" },
        { vi: "Tỉ lệ lỗi & timeout <= 10%", en: "Error & timeout rate <= 10%" },
        { vi: "Throughput hoàn thành >= 40 RPS", en: "Completed throughput >= 40 RPS" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Web Client",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 320 },
        },
        {
          id: "gw-1",
          kind: "api_gateway",
          label: "API Gateway",
          position: { x: 35, y: 50 },
          config: { maxConcurrency: 32, maxQueueDepth: 120, processingLatencyMs: 5 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Tier",
          position: { x: 60, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 100, processingLatencyMs: 12 },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Cross-AZ SQL DB",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 14, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-gw", sourceId: "client-1", targetId: "gw-1", baseLatencyMs: 6 },
        { id: "e-gw-app", sourceId: "gw-1", targetId: "app-1", baseLatencyMs: 5 },
        { id: "e-app-db", sourceId: "app-1", targetId: "db-1", baseLatencyMs: 10 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-link-latency",
        category: "network_latency_injection",
        label: {
          vi: "Tiêm độ trễ mạng x6 + 340ms trên liên kết App -> DB",
          en: "Inject x6 + 340ms network latency on App -> DB link",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 5500,
        targetEdgeId: "e-app-db",
        multiplier: 6,
        additiveMs: 340,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Mọi request đều đi qua liên kết App -> DB bị trễ, vượt ngưỡng deadline 320ms của Client.",
        en: "Every request traverses the degraded App -> DB link, exceeding the 320ms client deadline.",
      },
      diagnosticQuestion: {
        vi: "Giải pháp kiến trúc nào cắt đứt phụ thuộc vào đường truyền DB chậm cho phần lớn request đọc?",
        en: "Which architectural pattern shields most read requests from the slow cross-AZ DB link?",
      },
      options: [
        {
          id: "opt-cache",
          text: {
            vi: "Chèn tầng Redis Cache nội vùng (Read-Through) trước App->DB để xử lý 90% read hit tại chỗ",
            en: "Insert an in-AZ Read-Through Redis Cache tier serving ~90% hits locally",
          },
          explanation: {
            vi: "Chính xác: cache hit tránh hoàn toàn bước qua liên kết cross-AZ bị trễ.",
            en: "Correct: cache hits short-circuit before traversing the high-latency cross-AZ DB link.",
          },
        },
        {
          id: "opt-lb",
          text: {
            vi: "Đổi API Gateway sang Random routing",
            en: "Switch API Gateway to Random routing",
          },
          explanation: {
            vi: "Không giải quyết được vấn đề vì tất cả traffic vẫn chạm cùng một liên kết DB chậm.",
            en: "Does not help because all traffic still hits the same high-latency DB link.",
          },
        },
        {
          id: "opt-queue-size",
          text: {
            vi: "Tăng maxQueueDepth của App Tier lên 5000",
            en: "Increase App Tier maxQueueDepth to 5000",
          },
          explanation: {
            vi: "Hàng đợi lớn chỉ làm tăng thời gian chờ trước khi request hết hạn timeout.",
            en: "Larger queues only prolong wait times before client deadlines expire.",
          },
        },
      ],
      correctOptionId: "opt-cache",
      rootCauseExplanation: {
        vi: "Thiếu bộ nhớ đệm khiến 100% traffic phải đi qua liên kết mạng liên vùng. Khi RTT tăng vượt 320ms, toàn bộ request đều timeout.",
        en: "Without local caching, 100% of requests pay the cross-AZ network penalty, causing systemic deadline timeouts when RTT degrades.",
      },
      propagationSummary: {
        vi: "Chậm đường truyền App->DB -> Giữ slot concurrency lâu -> Hết hạn deadline tại Client.",
        en: "Slow App->DB link -> Elevated in-flight duration -> Client request timeouts.",
      },
    },
    optionalModules: [
      {
        id: "mod-local-cache",
        label: { vi: "Thêm Redis Cache Nội vùng (Read-Through)", en: "Add Local Redis Cache (Read-Through)" },
        description: {
          vi: "Đặt Redis Cache giữa App Tier và Cross-AZ DB, chỉ gọi DB khi cache miss.",
          en: "Places an in-AZ Redis Cache between App Tier and Cross-AZ DB for read offloading.",
        },
        tradeOffNote: {
          vi: "Đánh đổi độ tươi mới dữ liệu theo TTL để giảm mạnh độ trễ đuôi.",
          en: "Trades bounded TTL staleness for dramatic tail-latency isolation.",
        },
        removeConnectionIds: ["e-app-db"],
        addNodes: [
          {
            id: "cache-1",
            kind: "cache",
            label: "In-AZ Redis Cache",
            position: { x: 73, y: 32 },
            config: {
              hitRate: 0.9,
              hitLatencyMs: 2,
              missLatencyMs: 8,
              capacity: 64,
              ttlMs: 8000,
              writePolicy: "read_through",
              singleflightEnabled: true,
              missTargetNodeId: "db-1",
            },
          },
        ],
        addConnections: [
          { id: "e-app-cache", sourceId: "app-1", targetId: "cache-1", baseLatencyMs: 2 },
          { id: "e-cache-db", sourceId: "cache-1", targetId: "db-1", baseLatencyMs: 10 },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-timeout",
        label: { vi: "Ngân sách Timeout Client (ms)", en: "Client Timeout Budget (ms)" },
        description: {
          vi: "Điều chỉnh timeout hợp lý cho các miss còn lại vượt qua đường truyền chậm.",
          en: "Tunes timeout budget so rare cache misses can still complete during mild jitter.",
        },
        controlType: "range",
        targetNodeId: "client-1",
        configKey: "requestTimeoutMs",
        defaultValue: 320,
        min: 200,
        max: 1500,
        step: 100,
        unit: "ms",
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bổ sung In-AZ Redis Cache (Read-Through + Singleflight) và nâng timeout lên 900ms cho miss.",
        en: "Add In-AZ Redis Cache (Read-Through + Singleflight) and tune miss timeout to 900ms.",
      },
      activeModuleIds: ["mod-local-cache"],
      leverValues: {
        "lever-timeout": 900,
      },
    },
    limitations: [
      {
        vi: "Cache hit giả định tỉ lệ đọc chiếm ưu thế trên tập hot-key nội vùng.",
        en: "Assumes read-dominated hot-key workloads suitable for in-AZ caching.",
      },
      {
        vi: "Không mô phỏng TCP congestion window hay BGP re-routing thực tế.",
        en: "Does not simulate kernel TCP congestion windows or physical BGP re-routing.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-03-packet-loss",
    number: 3,
    slug: "inter-service-packet-loss",
    title: {
      vi: "Mất Gói tin & Lỗi Giao nhận Liên dịch vụ",
      en: "Inter-Service Packet Loss & Delivery Failure",
    },
    subtitle: {
      vi: "Rớt 40% gói tin trên liên kết mạng và định tuyến dự phòng đa vùng AZ.",
      en: "40% packet loss on a simulated link mitigated via multi-AZ redundant routing.",
    },
    severity: "medium",
    difficulty: "beginner",
    estimatedMinutes: 15,
    primaryFaultType: "packet_loss",
    faultTypesCovered: ["packet_loss"],
    relatedLessonSlugs: ["tcp-vs-udp", "least-connections", "bulkhead-pattern"],
    relatedCaseStudySlugs: ["ride-hailing-system"],
    tags: ["packet-loss", "redundancy", "availability"],
    defaultSeed: 30303,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1500,
    },
    steadyState: {
      description: {
        vi: "Duy trì tỉ lệ lỗi tổng thể <= 15% và độ trễ p95 <= 100ms khi một liên kết AZ gặp rớt gói tin 40%.",
        en: "Maintain cumulative error rate <= 15% and p95 <= 100ms when one AZ link suffers 40% packet loss.",
      },
      hypothesis: {
        maxErrorRate: 0.15,
        maxP95LatencyMs: 100,
        minCompletedRps: 40,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 15%", en: "Error rate <= 15%" },
        { vi: "Độ trễ p95 <= 100ms", en: "p95 latency <= 100ms" },
        { vi: "Throughput >= 40 RPS", en: "Completed throughput >= 40 RPS" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "API Client",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1500 },
        },
        {
          id: "lb-1",
          kind: "load_balancer",
          label: "Ingress LB",
          position: { x: 35, y: 50 },
          config: { strategy: "round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 250 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "Service AZ-1",
          position: { x: 60, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 14 },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Orders DB",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 24, maxQueueDepth: 80, processingLatencyMs: 10, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-lb", sourceId: "client-1", targetId: "lb-1", baseLatencyMs: 4 },
        { id: "e-lb-a1", sourceId: "lb-1", targetId: "app-1", baseLatencyMs: 5 },
        { id: "e-a1-db", sourceId: "app-1", targetId: "db-1", baseLatencyMs: 5 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-packet-loss-az1",
        category: "packet_loss",
        label: {
          vi: "Rớt 40% gói tin trên liên kết LB -> Service AZ-1",
          en: "40% packet drop on LB -> Service AZ-1 link",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 6000,
        targetEdgeId: "e-lb-a1",
        dropRate: 0.4,
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "40% gói tin bị đánh rơi trên liên kết LB -> Service AZ-1 vì chỉ có một tuyến đường duy nhất.",
        en: "40% of packets drop on LB -> Service AZ-1 because only one single-AZ network path exists.",
      },
      diagnosticQuestion: {
        vi: "Cách giảm ngay phạm vi ảnh hưởng (blast radius) của lỗi mất gói tin tại một AZ?",
        en: "How can you shrink the blast radius of single-AZ link packet loss?",
      },
      options: [
        {
          id: "opt-multiaz",
          text: {
            vi: "Triển khai thêm Service AZ-2 với trọng số định tuyến ưu tiên AZ khỏe mạnh",
            en: "Deploy Service AZ-2 on a separate link with weighted routing favoring the clean AZ",
          },
          explanation: {
            vi: "Chính xác: tách lưu lượng sang liên kết AZ-2 sạch giảm mạnh tỉ lệ mất gói tổng thể.",
            en: "Correct: shifting traffic across a clean AZ-2 link cuts aggregate packet loss dramatically.",
          },
        },
        {
          id: "opt-drop",
          text: {
            vi: "Tắt Health Check trên LB",
            en: "Disable LB health checks",
          },
          explanation: {
            vi: "Không liên quan tới việc giảm rớt gói tin trên đường truyền.",
            en: "Does not mitigate transport packet drops.",
          },
        },
        {
          id: "opt-pool",
          text: {
            vi: "Giảm concurrency của Orders DB xuống 2",
            en: "Reduce Orders DB concurrency to 2",
          },
          explanation: {
            vi: "Làm nghẽn cổ chai tại DB thay vì giải quyết mất gói ở tầng LB -> App.",
            en: "Introduces DB bottlenecks instead of mitigating link loss.",
          },
        },
      ],
      correctOptionId: "opt-multiaz",
      rootCauseExplanation: {
        vi: "Single-AZ topology biến lỗi mạng cục bộ thành mất khả dụng 40% toàn hệ thống. Đường truyền đa AZ (multi-AZ) kết hợp weighted routing cô lập vùng lỗi.",
        en: "Single-AZ wiring turns localized link loss into a 40% system-wide drop. Multi-AZ redundancy with weighted routing bounds the blast radius.",
      },
      propagationSummary: {
        vi: "Rớt gói 40% trên e-lb-a1 -> Không có tuyến dự phòng -> Request fail trực tiếp ở lớp mạng.",
        en: "40% loss on e-lb-a1 -> No alternate AZ path -> Direct network drop failures.",
      },
    },
    optionalModules: [
      {
        id: "mod-az2-path",
        label: { vi: "Thêm Tuyến Service AZ-2 (Weighted 4:1)", en: "Add Service AZ-2 Path (Weighted 4:1)" },
        description: {
          vi: "Thêm Service AZ-2 với trọng số 4 để điều hướng phần lớn tải khỏi tuyến AZ-1 đang rớt gói.",
          en: "Adds Service AZ-2 with weight 4 to steer traffic away from the lossy AZ-1 link.",
        },
        tradeOffNote: {
          vi: "Tăng nhẹ chi phí cross-AZ nhưng giảm > 75% số request dính mất gói.",
          en: "Slightly increases cross-AZ footprint while cutting packet-loss impact by > 75%.",
        },
        addNodes: [
          {
            id: "app-2",
            kind: "app_server",
            label: "Service AZ-2",
            position: { x: 60, y: 20 },
            config: { maxConcurrency: 20, maxQueueDepth: 100, processingLatencyMs: 14, weight: 4 },
          },
        ],
        addConnections: [
          { id: "e-lb-a2", sourceId: "lb-1", targetId: "app-2", baseLatencyMs: 5, weight: 4 },
          { id: "e-a2-db", sourceId: "app-2", targetId: "db-1", baseLatencyMs: 5 },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-lb-algo",
        label: { vi: "Chiến lược Định tuyến LB", en: "LB Routing Strategy" },
        description: {
          vi: "Dùng Weighted Round Robin để ưu tiên tuyến AZ-2 khỏe mạnh.",
          en: "Use Weighted Round Robin to favor the clean AZ-2 path.",
        },
        controlType: "select",
        targetNodeId: "lb-1",
        configKey: "strategy",
        defaultValue: "round_robin",
        options: [
          { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
          { value: "weighted_round_robin", label: { vi: "Weighted Round Robin", en: "Weighted Round Robin" } },
        ],
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật tuyến Service AZ-2 trọng số 4 + Weighted Round Robin trên LB.",
        en: "Enable Service AZ-2 (weight 4) + Weighted Round Robin on Ingress LB.",
      },
      activeModuleIds: ["mod-az2-path"],
      leverValues: {
        "lever-lb-algo": "weighted_round_robin",
      },
    },
    limitations: [
      {
        vi: "Packet loss được mô phỏng theo xác suất Bernoulli mỗi hop, không mô phỏng TCP retransmission window.",
        en: "Packet loss models per-hop Bernoulli drops rather than kernel TCP retransmission windows.",
      },
      {
        vi: "Tất cả liên kết đều là đối tượng bộ nhớ DES thuần túy.",
        en: "All links exist strictly inside the in-memory DES topology.",
      },
    ],
  },

  {
    schemaVersion: CHAOS_SCHEMA_VERSION,
    id: "chaos-04-network-partition",
    number: 4,
    slug: "primary-tier-network-partition",
    title: {
      vi: "Phân mảnh Mạng Tầng Cơ sở Dữ liệu",
      en: "Primary-Tier Network Partition",
    },
    subtitle: {
      vi: "Đứt liên kết mạng giữa app và DB chính, bảo toàn khả dụng bằng replica và cache.",
      en: "Severed app-to-DB links mitigated with cache isolation and partitioned standby paths.",
    },
    severity: "critical",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    primaryFaultType: "network_partition",
    faultTypesCovered: ["network_partition"],
    relatedLessonSlugs: ["cap-theorem", "pacelc-theorem", "read-replicas"],
    relatedCaseStudySlugs: ["ride-hailing-system", "url-shortener"],
    tags: ["partition", "cap-theorem", "failover"],
    defaultSeed: 40404,
    durationMs: 8000,
    tickStepMs: 250,
    trafficProfile: {
      arrivalKind: "constant",
      rps: 50,
      requestTimeoutMs: 1200,
    },
    steadyState: {
      description: {
        vi: "Duy trì khả dụng >= 85% (errorRate <= 15%) và phục hồi sau khi phân mảnh mạng giữa App -> DB xảy ra.",
        en: "Sustain >= 85% availability (errorRate <= 15%) despite a network partition cutting App -> DB.",
      },
      hypothesis: {
        maxErrorRate: 0.15,
        maxP95LatencyMs: 140,
        minCompletedRps: 40,
      },
      criteriaLabels: [
        { vi: "Tỉ lệ lỗi <= 15% (ưu tiên AP khi có phân mảnh)", en: "Error rate <= 15% (AP availability during partition)" },
        { vi: "Độ trễ p95 <= 140ms", en: "p95 latency <= 140ms" },
        { vi: "Throughput >= 40 RPS", en: "Completed throughput >= 40 RPS" },
      ],
    },
    baselineDocument: {
      schemaVersion: 2,
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Mobile Client",
          position: { x: 10, y: 50 },
          config: { arrivalKind: "constant", rps: 50, requestTimeoutMs: 1200 },
        },
        {
          id: "lb-1",
          kind: "load_balancer",
          label: "Global LB",
          position: { x: 34, y: 50 },
          config: { strategy: "round_robin", healthCheckEnabled: true, healthCheckIntervalMs: 250 },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Zone A",
          position: { x: 58, y: 50 },
          config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 12 },
        },
        {
          id: "db-1",
          kind: "sql_database",
          label: "Primary DB (Zone A)",
          position: { x: 86, y: 50 },
          config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 12, isTerminal: true },
        },
      ],
      connections: [
        { id: "e-c-lb", sourceId: "client-1", targetId: "lb-1", baseLatencyMs: 4 },
        { id: "e-lb-a1", sourceId: "lb-1", targetId: "app-1", baseLatencyMs: 4 },
        { id: "e-a1-db1", sourceId: "app-1", targetId: "db-1", baseLatencyMs: 6 },
      ],
    },
    defaultFaultRules: [
      {
        id: "f-partition-db",
        category: "network_partition",
        label: {
          vi: "Phân mảnh mạng ngắt liên kết App Zone A -> Primary DB",
          en: "Network partition severing App Zone A -> Primary DB",
        },
        triggerAtMs: 1500,
        recoveryAtMs: 5500,
        targetEdgeIds: ["e-a1-db1"],
      },
    ],
    rootCauseAnalysis: {
      symptomSummary: {
        vi: "Khi đường truyền App Zone A -> Primary DB bị chia cắt, mọi request đi qua App Zone A đều chết cứng.",
        en: "Once App Zone A -> Primary DB is partitioned, 100% of requests through Zone A fail.",
      },
      diagnosticQuestion: {
        vi: "Theo định lý CAP, làm thế nào để giữ hệ thống khả dụng (AP) khi phân mảnh xảy ra tại Zone A?",
        en: "Under CAP theorem, how do you preserve availability (AP) when Zone A's DB link partitions?",
      },
      options: [
        {
          id: "opt-ap-replica",
          text: {
            vi: "Bổ sung Read Cache + phân vùng dự phòng Zone B (App B -> Replica B) với LB health routing",
            en: "Add Read Cache + Zone B failover partition (App B -> Replica B) with LB routing",
          },
          explanation: {
            vi: "Chính xác: trong khi e-a1-db1 bị cắt, Cache hit phục vụ tại chỗ và lưu lượng mới định tuyến sang Zone B.",
            en: "Correct: cache hits resolve locally and Zone B serves read traffic across the partition.",
          },
        },
        {
          id: "opt-2pc",
          text: {
            vi: "Bật Two-Phase Commit (2PC) đồng bộ bắt buộc giữa hai phân vùng",
            en: "Enforce synchronous Two-Phase Commit (2PC) across partitions",
          },
          explanation: {
            vi: "2PC bị block hoàn toàn khi có network partition, làm giảm thêm tính khả dụng.",
            en: "Synchronous 2PC blocks during network partitions, worsening availability.",
          },
        },
        {
          id: "opt-sync-timeout",
          text: {
            vi: "Giảm timeout xuống 50ms",
            en: "Lower timeout to 50ms",
          },
          explanation: {
            vi: "Không giúp nối lại liên kết bị chia cắt.",
            en: "Does not restore connectivity across the severed link.",
          },
        },
      ],
      correctOptionId: "opt-ap-replica",
      rootCauseExplanation: {
        vi: "Kiến trúc tập trung không có cache nội vùng hay phân vùng Zone B buộc mọi request đi qua liên kết duy nhất e-a1-db1.",
        en: "A single-zone architecture with no local cache or Zone B replica leaves zero fallback routes during a partition.",
      },
      propagationSummary: {
        vi: "Ngắt liên kết e-a1-db1 -> link_disabled -> 100% lỗi trong suốt cửa sổ 4s phân mảnh.",
        en: "Link e-a1-db1 severed -> link_disabled -> 100% errors throughout the 4s partition window.",
      },
    },
    optionalModules: [
      {
        id: "mod-zone-b-cache",
        label: { vi: "Thêm Cache + Phân vùng Zone B (App B -> Replica B)", en: "Add Cache + Zone B Failover (App B -> Replica B)" },
        description: {
          vi: "Tách luồng đọc sang Redis Cache tại Zone A và bổ sung App B nối với Read Replica B.",
          en: "Serves local reads from Redis Cache and adds Zone B (App B -> Replica B) for partition resilience.",
        },
        tradeOffNote: {
          vi: "Chọn AP theo CAP: chấp nhận rủi ro stale read nhẹ ở Zone B để đổi lấy khả dụng liên tục.",
          en: "Picks AP under CAP: accepts minor replication staleness on Zone B to stay available.",
        },
        addNodes: [
          {
            id: "app-2",
            kind: "app_server",
            label: "App Zone B",
            position: { x: 58, y: 20 },
            config: { maxConcurrency: 16, maxQueueDepth: 80, processingLatencyMs: 12, weight: 4 },
          },
          {
            id: "cache-b",
            kind: "cache",
            label: "Zone B Cache",
            position: { x: 72, y: 20 },
            config: {
              hitRate: 0.85,
              hitLatencyMs: 2,
              missLatencyMs: 8,
              capacity: 64,
              ttlMs: 8000,
              writePolicy: "read_through",
              missTargetNodeId: "db-2",
            },
          },
          {
            id: "db-2",
            kind: "database_replica",
            label: "Read Replica (Zone B)",
            position: { x: 86, y: 20 },
            config: { maxConcurrency: 20, maxQueueDepth: 80, processingLatencyMs: 12, replicaLagMs: 40, isTerminal: true },
          },
        ],
        addConnections: [
          { id: "e-lb-a2", sourceId: "lb-1", targetId: "app-2", baseLatencyMs: 5, weight: 4 },
          { id: "e-a2-cacheb", sourceId: "app-2", targetId: "cache-b", baseLatencyMs: 3 },
          { id: "e-cacheb-db2", sourceId: "cache-b", targetId: "db-2", baseLatencyMs: 4 },
        ],
      },
    ],
    parameterLevers: [
      {
        id: "lever-lb-wrr",
        label: { vi: "Chiến lược Định tuyến Global LB", en: "Global LB Strategy" },
        description: {
          vi: "Dùng Weighted Round Robin để phân bổ tải ưu tiên sang phân vùng lành mạnh.",
          en: "Use Weighted Round Robin to steer traffic toward healthy zone paths.",
        },
        controlType: "select",
        targetNodeId: "lb-1",
        configKey: "strategy",
        defaultValue: "round_robin",
        options: [
          { value: "round_robin", label: { vi: "Round Robin", en: "Round Robin" } },
          { value: "weighted_round_robin", label: { vi: "Weighted Round Robin", en: "Weighted Round Robin" } },
        ],
      },
    ],
    recommendedHardening: {
      summary: {
        vi: "Bật Zone B Replica + Cache Zone A và định tuyến Weighted Round Robin trên Global LB.",
        en: "Enable Zone B Replica + Zone A Cache with Weighted Round Robin on Global LB.",
      },
      activeModuleIds: ["mod-zone-b-cache"],
      leverValues: {
        "lever-lb-wrr": "weighted_round_robin",
      },
    },
    limitations: [
      {
        vi: "Mô phỏng kịch bản phân mảnh AP cho luồng đọc; ghi nhất quán mạnh vẫn bị từ chối ở phía thiểu số.",
        en: "Models AP read availability; strongly consistent writes on the minority side would still fail.",
      },
      {
        vi: "Không mô phỏng giao thức Raft/Paxos bỏ phiếu quorum thực tế ở bước này.",
        en: "Does not simulate full Raft/Paxos quorum log election inside this topology.",
      },
    ],
  },
];
