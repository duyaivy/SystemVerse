import {
  CHALLENGES,
  CHAOS_SCENARIOS,
  INTERVIEW_PROMPTS,
  LABS,
  LESSONS,
  TRACKS,
  type ChallengeFixture,
  type ChaosScenarioFixture,
  type InterviewPromptFixture,
  type LabFixture,
  type LessonFixture,
  type TrackFixture,
} from "@/content/fixtures/curriculum";
import type { Locale } from "@/lib/i18n";

export const TRACKS_VI: readonly TrackFixture[] = [
  {
    id: "T1",
    code: "T1",
    slug: "networking-request-lifecycle",
    title: "Mạng máy tính & Vòng đời Request",
    description:
      "Theo dõi phân giải DNS, bắt tay TCP/TLS, reverse proxy, thuật toán Load Balancing và connection pooling dưới tải cao.",
    difficulty: "beginner",
    targetLabCount: 12,
    previewLessonsCount: 2,
    progressPct: 35,
  },
  {
    id: "T2",
    code: "T2",
    slug: "api-service-architecture",
    title: "Kiến trúc API & Service",
    description:
      "Thiết kế API Gateway chịu lỗi, Rate Limiter, Idempotency Key, Circuit Breaker và ranh giới Backpressure.",
    difficulty: "beginner",
    targetLabCount: 12,
    previewLessonsCount: 2,
    progressPct: 15,
  },
  {
    id: "T3",
    code: "T3",
    slug: "caching-content-delivery",
    title: "Caching & Phân phối nội dung",
    description:
      "Phân tích Cache-Aside, Write-Through, cơ chế loại bỏ LRU/LFU, chống cache stampede và CDN invalidation đa tầng.",
    difficulty: "intermediate",
    targetLabCount: 12,
    previewLessonsCount: 2,
    progressPct: 50,
  },
  {
    id: "T4",
    code: "T4",
    slug: "databases-storage-internals",
    title: "Cơ sở dữ liệu & Lưu trữ chuyên sâu",
    description:
      "So sánh engine B-Tree và LSM-Tree, độ bền WAL, các mức cô lập MVCC, sharding và độ trễ read-replica.",
    difficulty: "intermediate",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T5",
    code: "T5",
    slug: "messaging-queues-streaming",
    title: "Messaging, Queue & Streaming",
    description:
      "Mô hình hóa consumer group, partitioned log, Outbox Pattern, Dead Letter Queue và điều hòa tải dựa trên hàng đợi.",
    difficulty: "intermediate",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T6",
    code: "T6",
    slug: "distributed-systems-consensus",
    title: "Hệ thống phân tán & Đồng thuận",
    description:
      "Khám phá đồng hồ logic, bầu chọn Leader, nhân bản log Raft, đọc/ghi Quorum và phân mảnh split-brain.",
    difficulty: "advanced",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T7",
    code: "T7",
    slug: "observability-performance",
    title: "Observability & Hiệu năng",
    description:
      "Chẩn đoán khuếch đại độ trễ đuôi (p95/p99), đường cong bão hòa, Định luật Little và Adaptive Load Shedding.",
    difficulty: "advanced",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
  {
    id: "T8",
    code: "T8",
    slug: "resilience-chaos-engineering",
    title: "Khả năng chịu lỗi & Chaos Engineering",
    description:
      "Kiểm soát bão retry, Bulkhead, thundering herd, suy giảm có kiểm soát và chuyển đổi dự phòng đa vùng (multi-region failover).",
    difficulty: "advanced",
    targetLabCount: 12,
    previewLessonsCount: 1,
    progressPct: 0,
  },
];

export const LESSONS_VI: readonly LessonFixture[] = [
  {
    slug: "load-balancing-algorithms",
    trackSlug: "networking-request-lifecycle",
    order: 1,
    title: "Load Balancing: Round-Robin vs Least-Connections",
    summary:
      "Quan sát cách thời gian phản hồi không đồng nhất của backend gây lệch hàng đợi dưới Round-Robin đơn giản và cách Least-Connections ổn định độ trễ p99.",
    difficulty: "beginner",
    estimatedMinutes: 15,
    labSlug: "load-balancer-tail-latency",
    keyTakeaways: [
      "Round-Robin giả định chi phí xử lý mọi request và tốc độ các server là đồng nhất.",
      "Least-Connections tự thích ứng với node chậm và thời lượng request biến thiên.",
      "Health check chủ động ngăn việc đẩy traffic vào các instance đã sập (black-hole).",
    ],
    conceptSections: [
      {
        heading: "Vì sao phân phối đều thất bại khi tải bị lệch",
        body: "Khi một upstream instance gặp tạm dừng GC hoặc bị noisy-neighbor bóp băng thông CPU, Load Balancer Round-Robin không trạng thái vẫn tiếp tục chia đều RPS cho nó, gây tích tụ hàng đợi không giới hạn và làm độ trễ p99 tăng vọt.",
      },
      {
        heading: "Định tuyến nhận biết kết nối (Connection-Aware Routing)",
        body: "Least-Connections theo dõi số request đang xử lý (in-flight) trên từng backend và điều hướng request mới tới instance có ít kết nối hoạt động nhất, tự nhiên giảm tải cho các node đang suy giảm.",
      },
    ],
    modelLimitations: [
      "Mô hình hóa tổng hợp thời gian xử lý request bằng phân phối giải tích thay vì mô phỏng buffer socket TCP cấp kernel.",
      "Phase 01 hiển thị các fixture topology tĩnh có kiểu dữ liệu rõ ràng; thực thi mô phỏng sự kiện rời rạc (DES) trực tiếp sẽ có ở Phase 03.",
    ],
  },
  {
    slug: "connection-pooling-timeouts",
    trackSlug: "networking-request-lifecycle",
    order: 2,
    title: "Connection Pooling & Timeout dây chuyền",
    summary:
      "Hiểu cách connection pool cơ sở dữ liệu quá nhỏ và thiếu timeout phía client làm cạn kiệt worker thread trên các service upstream.",
    difficulty: "beginner",
    estimatedMinutes: 18,
    labSlug: "load-balancer-tail-latency",
    keyTakeaways: [
      "Chờ đợi không giới hạn biến một dependency chậm thành sự cố sập toàn bộ service.",
      "Timeout phải tạo thành ngân sách giảm dần từ lớp biên (edge) đến các dependency ở tầng lá.",
    ],
    conceptSections: [
      {
        heading: "Cạn kiệt Thread & Pool",
        body: "Nếu mỗi request đến đều giữ một worker thread trong khi chờ vô thời hạn một connection pool bị treo, thông lượng sẽ sụp đổ về 0 ngay cả với các endpoint còn khỏe mạnh.",
      },
    ],
    modelLimitations: [
      "Trừu tượng hóa hiện tượng cạn kiệt ephemeral port của hệ điều hành và cơ chế nối lại phiên TLS.",
    ],
  },
  {
    slug: "rate-limiting-token-bucket",
    trackSlug: "api-service-architecture",
    order: 1,
    title: "Rate Limiting: Token Bucket vs Sliding Window",
    summary:
      "Bảo vệ các service downstream khỏi lưu lượng đột biến đồng thời giảm thiểu từ chối nhầm mã 429 đối với client hợp lệ.",
    difficulty: "beginner",
    estimatedMinutes: 20,
    labSlug: "api-gateway-rate-limiter",
    keyTakeaways: [
      "Token Bucket cho phép các đợt tăng đột biến (burst) có giới hạn trong khi vẫn thực thi tốc độ ổn định.",
      "Rate Limiter phân tán phải đánh đổi giữa độ chính xác tuyệt đối và độ trễ đồng bộ.",
    ],
    conceptSections: [
      {
        heading: "Chịu tải Burst vs Làm phẳng nghiêm ngặt",
        body: "Một Token Bucket nạp token theo tốc độ cố định lên đến ngưỡng dung lượng burst, cho phép các đợt tăng ngắn hạn hợp lệ đi qua mà không làm bão hòa tầng lưu trữ downstream.",
      },
    ],
    modelLimitations: [
      "Không mô phỏng độ lệch đồng hồ (clock skew) giữa các cụm Redis đa vùng trong bài học nhập môn này.",
    ],
  },
  {
    slug: "circuit-breakers-bulkheads",
    trackSlug: "api-service-architecture",
    order: 2,
    title: "Circuit Breaker & Cô lập Bulkhead",
    summary:
      "Chặn đứng bão retry khuếch đại lỗi cục bộ bằng cách ngắt mạch nhanh và cô lập các pool tài nguyên trọng yếu.",
    difficulty: "intermediate",
    estimatedMinutes: 22,
    labSlug: "api-gateway-rate-limiter",
    keyTakeaways: [
      "Phản hồi fail-fast giúp bảo toàn năng lực upstream khi downstream gặp suy giảm (brownout).",
      "Trạng thái Half-Open thăm dò phục hồi an toàn mà không kích hoạt thundering herd.",
    ],
    conceptSections: [
      {
        heading: "Máy trạng thái: Closed → Open → Half-Open",
        body: "Khi tỷ lệ lỗi trong cửa sổ trượt vượt ngưỡng, Circuit Breaker chuyển sang Open và ngắt mạch ngay lập tức cho đến hết thời gian chờ để cho phép một lượng nhỏ traffic thăm dò.",
      },
    ],
    modelLimitations: [
      "Sử dụng ngưỡng lỗi cửa sổ trượt đơn giản hóa, chưa bao gồm điều khiển đồng thời thích ứng (adaptive concurrency).",
    ],
  },
  {
    slug: "cache-aside-and-stampedes",
    trackSlug: "caching-content-delivery",
    order: 1,
    title: "Cache-Aside & Bão Thundering Herd (Cache Stampede)",
    summary:
      "Kích hoạt hết hạn TTL đồng bộ trên một hot key và so sánh Cache-Aside thông thường với gộp request Singleflight.",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    labSlug: "cache-stampede-singleflight",
    keyTakeaways: [
      "Một hot key hết hạn có thể nhân tải lên database gấp 100 lần ngay tức thì.",
      "Gộp request (Singleflight) và TTL có jitter giúp làm phẳng đỉnh tải về origin.",
    ],
    conceptSections: [
      {
        heading: "Giải phẫu một đợt Cache Stampede",
        body: "Khi một key phổ biến hết hạn, hàng trăm app worker đồng thời gặp cache miss và thực thi cùng một truy vấn tốn kém xuống cơ sở dữ liệu chính.",
      },
    ],
    modelLimitations: [
      "Mô hình hóa một phân vùng hot-key đơn lẻ thay vì toàn bộ phân mảnh bộ nhớ theo phân phối Zipfian.",
    ],
  },
  {
    slug: "lru-eviction-and-hot-keys",
    trackSlug: "caching-content-delivery",
    order: 2,
    title: "Loại bỏ LRU & Định cỡ Working Set",
    summary:
      "Quan sát hiện tượng cache thrashing khi tập dữ liệu đang hoạt động (working set) vượt quá dung lượng bộ nhớ khả dụng.",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    labSlug: "cache-stampede-singleflight",
    keyTakeaways: [
      "Các tác vụ quét tuần tự có thể đẩy hot key ra khỏi cache dưới chính sách LRU nghiêm ngặt.",
      "Theo dõi tỷ lệ hit song song với độ trễ p99 origin giúp phát hiện thrashing âm thầm.",
    ],
    conceptSections: [
      {
        heading: "Vực thẳm Working Set",
        body: "Tỷ lệ cache hit thường sụt giảm phi tuyến tính ngay khi số key hoạt động vượt dung lượng cache, biến mức hit 98% thành tình trạng bão hòa database kéo dài.",
      },
    ],
    modelLimitations: [
      "Trừu tượng hóa chi phí cấp phát slab allocator và chi phí serialize đối tượng.",
    ],
  },
  {
    slug: "read-replicas-and-replication-lag",
    trackSlug: "databases-storage-internals",
    order: 1,
    title: "Độ trễ Primary-Replica & Read-Your-Writes",
    summary:
      "Kiểm tra cách gửi WAL bất đồng bộ gây ra dữ liệu cũ (stale reads) khi ghi tăng vọt và cách ghim phiên (session pinning) giảm thiểu bất thường.",
    difficulty: "intermediate",
    estimatedMinutes: 25,
    labSlug: "cache-stampede-singleflight",
    keyTakeaways: [
      "Replica bất đồng bộ giúp mở rộng khả năng đọc nhưng không đảm bảo tính tươi mới tuyến tính (linearizable).",
      "Điều hướng người dùng vừa ghi dữ liệu về Primary giúp tránh trạng thái cũ hiển thị cho chính họ.",
    ],
    conceptSections: [
      {
        heading: "Replication Lag dưới tải ghi cao",
        body: "Khi thông lượng ghi trên Primary vượt quá tốc độ phát lại (replay) của Replica, độ trễ nhân bản tăng đơn điệu và người dùng có thể không thấy các cập nhật vừa commit của mình.",
      },
    ],
    modelLimitations: [
      "Mô hình hóa độ trễ nhân bản như một độ trễ hàng đợi thay vì chu kỳ fsync đĩa và đẩy page-cache.",
    ],
  },
  {
    slug: "queue-backpressure-load-leveling",
    trackSlug: "messaging-queues-streaming",
    order: 1,
    title: "Điều hòa tải bằng Queue & Backpressure",
    summary:
      "Tách rời các producer phát tải đột biến khỏi consumer có giới hạn năng lực bằng hàng đợi hữu hạn và tín hiệu Backpressure rõ ràng.",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    labSlug: "api-gateway-rate-limiter",
    keyTakeaways: [
      "Hàng đợi hấp thụ các đợt tăng ngắn nhưng không thể bù đắp cho việc thiếu năng lực kéo dài.",
      "Hàng đợi giới hạn + Dead Letter Queue bảo vệ broker khỏi sự cố sập OOM.",
    ],
    conceptSections: [
      {
        heading: "Queue làm mượt Spike, không giải quyết quá tải kéo dài",
        body: "Nếu tốc độ đến vượt quá năng lực tiêu thụ lâu hơn cửa sổ đệm, độ sâu hàng đợi sẽ chạm trần và producer buộc phải giảm tốc hoặc cắt bớt việc.",
      },
    ],
    modelLimitations: [
      "Không mô phỏng nén segment đĩa của broker hoặc thu hẹp tập ISR.",
    ],
  },
  {
    slug: "raft-leader-election-partitions",
    trackSlug: "distributed-systems-consensus",
    order: 1,
    title: "Bầu chọn Leader Raft & Phân mảnh Split-Brain",
    summary:
      "Chia tách cụm đồng thuận 5 node thành hai nhóm 3+2 và quan sát khả năng hoạt động của Quorum so với sự đình trệ ở phía thiểu số.",
    difficulty: "advanced",
    estimatedMinutes: 30,
    labSlug: "raft-quorum-partition",
    keyTakeaways: [
      "Quorum đa số (N/2 + 1) ngăn hai Leader cùng lúc commit các log xung đột.",
      "Nhóm thiểu số dừng commit lệnh ghi thay vì hy sinh tính an toàn dữ liệu.",
    ],
    conceptSections: [
      {
        heading: "Vì sao giao điểm Quorum đảm bảo tính an toàn",
        body: "Hai tập đa số bất kỳ trong cụm 5 node luôn giao nhau ít nhất 1 node, đảm bảo Leader mới được bầu luôn nhìn thấy term và index đã commit cao nhất.",
      },
    ],
    modelLimitations: [
      "Tập trung vào các term bầu chọn, heartbeat và commit theo Quorum; lược bỏ snapshot nén log.",
    ],
  },
  {
    slug: "tail-latency-amplification",
    trackSlug: "observability-performance",
    order: 1,
    title: "Khuếch đại độ trễ đuôi trong dịch vụ Fan-Out",
    summary:
      "Lý giải vì sao 1% backend chậm lại trở thành 10% suy giảm p99 khi một aggregator gọi song song (fan-out) tới 10 leaf service.",
    difficulty: "advanced",
    estimatedMinutes: 22,
    labSlug: "load-balancer-tail-latency",
    keyTakeaways: [
      "Độ trễ fan-out bị chi phối bởi lời gọi chậm nhất ở tầng lá, không phải giá trị trung vị.",
      "Hedged request có thể cắt giảm độ trễ đuôi nhưng đánh đổi bằng tải phụ trội.",
    ],
    conceptSections: [
      {
        heading: "Toán học của Fan-Out song song",
        body: "Ngay cả khi mỗi leaf service đạt SLA 99% thời gian, việc gọi 10 leaf độc lập mang lại xác suất 1 - 0.99^10 ≈ 9.6% gặp phải một phản hồi chậm.",
      },
    ],
    modelLimitations: [
      "Giả định phân phối độ trễ các tầng lá độc lập trừ khi bật chế độ tiêm lỗi tương quan.",
    ],
  },
  {
    slug: "retry-storms-and-backoff",
    trackSlug: "resilience-chaos-engineering",
    order: 1,
    title: "Bão Retry, Exponential Backoff & Jitter",
    summary:
      "Theo dõi các lần retry đồng bộ của client ghim chặt CPU service đang phục hồi ở mức 100% cho đến khi áp dụng backoff có jitter và ngân sách retry.",
    difficulty: "advanced",
    estimatedMinutes: 25,
    labSlug: "raft-quorum-partition",
    keyTakeaways: [
      "Retry tức thì có thể nhân lưu lượng lên 3x–5x đúng lúc dependency đang yếu nhất.",
      "Full jitter phân tán các đợt sóng retry và giúp hàng đợi có thời gian xả tải.",
    ],
    conceptSections: [
      {
        heading: "Lỗi siêu ổn định (Metastable Failure) do khuếch đại Retry",
        body: "Một khi đợt tăng đột biến thoáng qua gây timeout, các retry dồn dập sẽ duy trì trạng thái quá tải rất lâu sau khi nguyên nhân ban đầu kết thúc — một trạng thái lỗi siêu ổn định kinh điển.",
      },
    ],
    modelLimitations: [
      "Mô hình hóa hệ số nhân retry tổng hợp theo từng tầng thay vì máy trạng thái TCP của từng client riêng lẻ.",
    ],
  },
];

export const LABS_VI: readonly LabFixture[] = [
  {
    slug: "load-balancer-tail-latency",
    title: "Độ trễ đuôi Load Balancer & Health Check",
    trackSlug: "networking-request-lifecycle",
    trackCode: "T1",
    difficulty: "beginner",
    estimatedMinutes: 15,
    summary:
      "Kiểm tra cụm API phi trạng thái 3 node phía sau L7 Load Balancer. So sánh Round-Robin và Least-Connections khi một node bị suy giảm hiệu năng.",
    defaultSeed: 4201,
    nodes: [
      {
        id: "client-edge",
        label: "Traffic Generator (Bộ tạo tải)",
        kind: "client",
        status: "healthy",
        x: 12,
        y: 50,
        metrics: { rps: 1200, p95LatencyMs: 42, cpuPct: 18, queueDepth: 0, errorRatePct: 0.2 },
        config: { maxConcurrency: 500, timeoutMs: 1000, replicas: 1 },
      },
      {
        id: "lb-primary",
        label: "L7 Load Balancer",
        kind: "load-balancer",
        status: "healthy",
        x: 36,
        y: 50,
        metrics: { rps: 1200, p95LatencyMs: 6, cpuPct: 34, queueDepth: 4, errorRatePct: 0.2 },
        config: { maxConcurrency: 2000, timeoutMs: 800, replicas: 2 },
      },
      {
        id: "api-1",
        label: "API Node A",
        kind: "service",
        status: "healthy",
        x: 68,
        y: 22,
        metrics: { rps: 450, p95LatencyMs: 28, cpuPct: 52, queueDepth: 2, errorRatePct: 0.0 },
        config: { maxConcurrency: 128, timeoutMs: 500, replicas: 1 },
      },
      {
        id: "api-2",
        label: "API Node B (Tạm dừng GC)",
        kind: "service",
        status: "degraded",
        x: 68,
        y: 50,
        metrics: { rps: 300, p95LatencyMs: 214, cpuPct: 91, queueDepth: 48, errorRatePct: 0.8 },
        config: { maxConcurrency: 128, timeoutMs: 500, replicas: 1 },
      },
      {
        id: "api-3",
        label: "API Node C",
        kind: "service",
        status: "healthy",
        x: 68,
        y: 78,
        metrics: { rps: 450, p95LatencyMs: 31, cpuPct: 55, queueDepth: 3, errorRatePct: 0.0 },
        config: { maxConcurrency: 128, timeoutMs: 500, replicas: 1 },
      },
    ],
    edges: [
      { id: "e1", from: "client-edge", to: "lb-primary", latencyMs: 4, status: "healthy" },
      { id: "e2", from: "lb-primary", to: "api-1", latencyMs: 2, status: "healthy" },
      { id: "e3", from: "lb-primary", to: "api-2", latencyMs: 18, status: "degraded" },
      { id: "e4", from: "lb-primary", to: "api-3", latencyMs: 2, status: "healthy" },
    ],
    objectives: [
      { id: "obj-1", label: "Giữ độ trễ p95 của cụm dưới 80ms", target: "p95 <= 80ms", met: true },
      { id: "obj-2", label: "Giữ tỷ lệ lỗi 5xx dưới 1.0%", target: "err < 1.0%", met: true },
      { id: "obj-3", label: "Cô lập node suy giảm bằng health check", target: "queue <= 10", met: false },
    ],
    limitations: [
      "Xem trước Phase 01: Telemetry và trạng thái node hiển thị ở đây là các fixture tất định có kiểu dữ liệu rõ ràng. Nhịp DES trên Web Worker và trực quan hóa 3D R3F dự kiến ra mắt ở Phase 03–04.",
      "Mô hình L7 đơn giản hóa lược bỏ chi phí bắt tay TLS và hàng đợi backlog của kernel hệ điều hành.",
    ],
  },
  {
    slug: "cache-stampede-singleflight",
    title: "Cache Stampede & Gộp request Singleflight",
    trackSlug: "caching-content-delivery",
    trackCode: "T3",
    difficulty: "intermediate",
    estimatedMinutes: 20,
    summary:
      "Mô phỏng sự cố hết hạn TTL của hot key trong service đọc nhiều và quan sát tình trạng bão hòa CPU database khi có và không có gộp request.",
    defaultSeed: 8810,
    nodes: [
      {
        id: "client-read",
        label: "Read Traffic (Hot Key)",
        kind: "client",
        status: "healthy",
        x: 10,
        y: 50,
        metrics: { rps: 3400, p95LatencyMs: 148, cpuPct: 22, queueDepth: 0, errorRatePct: 1.4 },
        config: { maxConcurrency: 1000, timeoutMs: 1200, replicas: 1 },
      },
      {
        id: "app-tier",
        label: "App Fleet (Cụm ứng dụng)",
        kind: "service",
        status: "healthy",
        x: 38,
        y: 50,
        metrics: { rps: 3400, p95LatencyMs: 142, cpuPct: 68, queueDepth: 19, errorRatePct: 1.4 },
        config: { maxConcurrency: 512, timeoutMs: 1000, replicas: 4 },
      },
      {
        id: "redis-cache",
        label: "Redis Cache",
        kind: "cache",
        status: "degraded",
        x: 70,
        y: 26,
        metrics: { rps: 3400, p95LatencyMs: 3, cpuPct: 44, queueDepth: 0, errorRatePct: 0.0 },
        config: { maxConcurrency: 4000, timeoutMs: 50, replicas: 1 },
      },
      {
        id: "pg-primary",
        label: "PostgreSQL Primary",
        kind: "database",
        status: "failed",
        x: 70,
        y: 74,
        metrics: { rps: 890, p95LatencyMs: 640, cpuPct: 99, queueDepth: 128, errorRatePct: 5.2 },
        config: { maxConcurrency: 64, timeoutMs: 800, replicas: 1 },
      },
    ],
    edges: [
      { id: "c1", from: "client-read", to: "app-tier", latencyMs: 5, status: "healthy" },
      { id: "c2", from: "app-tier", to: "redis-cache", latencyMs: 1, status: "healthy" },
      { id: "c3", from: "app-tier", to: "pg-primary", latencyMs: 12, status: "degraded" },
    ],
    objectives: [
      { id: "obj-c1", label: "Ngăn CPU database bão hòa (< 80%)", target: "db.cpu < 80%", met: false },
      { id: "obj-c2", label: "Duy trì tỷ lệ cache hit >= 92%", target: "hit >= 92%", met: false },
    ],
    limitations: [
      "Xem trước Phase 01: Snapshot tĩnh mô tả sự kiện hết hạn hot key.",
      "Trừu tượng hóa nhiễu loại bỏ (eviction jitter) của Redis và tranh chấp khóa buffer pool PostgreSQL.",
    ],
  },
  {
    slug: "api-gateway-rate-limiter",
    title: "API Gateway Token Bucket & Điều hòa Queue",
    trackSlug: "api-service-architecture",
    trackCode: "T2",
    difficulty: "beginner",
    estimatedMinutes: 18,
    summary:
      "Tinh chỉnh giới hạn burst của Token Bucket và hàng đợi worker hữu hạn để hấp thụ các đợt tăng tải gấp 3 lần mà không làm sập service downstream.",
    defaultSeed: 3104,
    nodes: [
      {
        id: "clients",
        label: "External Clients (Client ngoài)",
        kind: "client",
        status: "healthy",
        x: 12,
        y: 50,
        metrics: { rps: 2400, p95LatencyMs: 35, cpuPct: 12, queueDepth: 0, errorRatePct: 8.5 },
        config: { maxConcurrency: 1000, timeoutMs: 1000, replicas: 1 },
      },
      {
        id: "gateway",
        label: "API Gateway (Rate Limit)",
        kind: "load-balancer",
        status: "healthy",
        x: 40,
        y: 50,
        metrics: { rps: 1800, p95LatencyMs: 5, cpuPct: 41, queueDepth: 6, errorRatePct: 0.0 },
        config: { maxConcurrency: 1500, timeoutMs: 600, replicas: 2 },
      },
      {
        id: "ingest-queue",
        label: "Bounded Queue (Hàng đợi hữu hạn)",
        kind: "queue",
        status: "degraded",
        x: 68,
        y: 50,
        metrics: { rps: 1800, p95LatencyMs: 24, cpuPct: 58, queueDepth: 64, errorRatePct: 0.0 },
        config: { maxConcurrency: 256, timeoutMs: 2000, replicas: 1 },
      },
    ],
    edges: [
      { id: "r1", from: "clients", to: "gateway", latencyMs: 6, status: "healthy" },
      { id: "r2", from: "gateway", to: "ingest-queue", latencyMs: 2, status: "healthy" },
    ],
    objectives: [
      { id: "obj-r1", label: "Giữ độ sâu hàng đợi dưới 80% dung lượng", target: "queue < 80", met: true },
      { id: "obj-r2", label: "Không có lỗi sập 5xx trên worker downstream", target: "5xx == 0%", met: true },
    ],
    limitations: [
      "Xem trước Phase 01: Trạng thái fixture tĩnh. Mô phỏng nạp token trực tiếp sẽ có ở Phase 03.",
    ],
  },
  {
    slug: "raft-quorum-partition",
    title: "Bầu chọn Leader Raft & Phân mảnh mạng",
    trackSlug: "distributed-systems-consensus",
    trackCode: "T6",
    difficulty: "advanced",
    estimatedMinutes: 30,
    summary:
      "Chia tách cụm Raft 5 node qua một sự cố phân mảnh mạng và quan sát tiến trình term, commit theo Quorum cũng như cô lập nhóm thiểu số.",
    defaultSeed: 9001,
    nodes: [
      {
        id: "raft-1",
        label: "Node 1 (Leader · T4)",
        kind: "database",
        status: "healthy",
        x: 24,
        y: 25,
        metrics: { rps: 420, p95LatencyMs: 19, cpuPct: 48, queueDepth: 3, errorRatePct: 0.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-2",
        label: "Node 2 (Follower · T4)",
        kind: "database",
        status: "healthy",
        x: 24,
        y: 55,
        metrics: { rps: 420, p95LatencyMs: 14, cpuPct: 38, queueDepth: 1, errorRatePct: 0.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-3",
        label: "Node 3 (Follower · T4)",
        kind: "database",
        status: "healthy",
        x: 24,
        y: 82,
        metrics: { rps: 420, p95LatencyMs: 16, cpuPct: 39, queueDepth: 2, errorRatePct: 0.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-4",
        label: "Node 4 (Bị cô lập · T3)",
        kind: "database",
        status: "failed",
        x: 74,
        y: 35,
        metrics: { rps: 0, p95LatencyMs: 0, cpuPct: 12, queueDepth: 0, errorRatePct: 100.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
      {
        id: "raft-5",
        label: "Node 5 (Bị cô lập · T3)",
        kind: "database",
        status: "failed",
        x: 74,
        y: 68,
        metrics: { rps: 0, p95LatencyMs: 0, cpuPct: 14, queueDepth: 0, errorRatePct: 100.0 },
        config: { maxConcurrency: 200, timeoutMs: 300, replicas: 1 },
      },
    ],
    edges: [
      { id: "q1", from: "raft-1", to: "raft-2", latencyMs: 3, status: "healthy" },
      { id: "q2", from: "raft-1", to: "raft-3", latencyMs: 4, status: "healthy" },
      { id: "q3", from: "raft-1", to: "raft-4", latencyMs: 999, status: "partitioned" },
      { id: "q4", from: "raft-1", to: "raft-5", latencyMs: 999, status: "partitioned" },
    ],
    objectives: [
      { id: "obj-q1", label: "Nhóm đa số commit các lệnh ghi ổn định", target: "quorum >= 3/5", met: true },
      { id: "obj-q2", label: "Không có commit split-brain ở phía thiểu số", target: "conflicts == 0", met: true },
    ],
    limitations: [
      "Xem trước Phase 01: Fixture phân mảnh tĩnh. Engine đồng thuận Raft tất định sẽ ra mắt ở Phase 07.",
      "Mô hình Raft đơn giản hóa lược bỏ snapshot nén log và thay đổi thành viên cụm.",
    ],
  },
];

export const CHALLENGES_VI: readonly ChallengeFixture[] = [
  {
    id: "ch-01",
    title: "Sống sót qua đợt tăng tải Flash Sale gấp 5 lần",
    category: "Caching & Hàng đợi",
    difficulty: "intermediate",
    slaTarget: "p99 < 150ms · err < 0.5%",
    labSlug: "cache-stampede-singleflight",
    status: "preview",
  },
  {
    id: "ch-02",
    title: "Triệt tiêu độ trễ đuôi dưới tác động Noisy Neighbor",
    category: "Mạng máy tính",
    difficulty: "beginner",
    slaTarget: "p95 < 60ms · 0 timeout",
    labSlug: "load-balancer-tail-latency",
    status: "preview",
  },
  {
    id: "ch-03",
    title: "Không xảy ra Split-Brain khi phân mảnh đa vùng",
    category: "Đồng thuận phân tán",
    difficulty: "advanced",
    slaTarget: "0 stale commit · RPO = 0",
    labSlug: "raft-quorum-partition",
    status: "locked-phase-03",
  },
];

export const CHAOS_SCENARIOS_VI: readonly ChaosScenarioFixture[] = [
  {
    id: "chaos-01",
    title: "Phân mảnh mạng bất đối xứng (Cô lập AZ-East)",
    faultType: "network-partition",
    severity: "critical",
    description:
      "Đánh rơi 100% gói tin liên vùng (inter-AZ) giữa Quorum chính và 2 replica bị cô lập trong 45 giây ảo.",
    targetLabSlug: "raft-quorum-partition",
  },
  {
    id: "chaos-02",
    title: "Xóa đồng bộ Hot-Key Cache",
    faultType: "cache-flush",
    severity: "high",
    description:
      "Vô hiệu hóa đồng thời nhóm 1% key nóng nhất dưới lưu lượng đọc 3,400 RPS để kiểm thử lớp bảo vệ origin shield.",
    targetLabSlug: "cache-stampede-singleflight",
  },
  {
    id: "chaos-03",
    title: "Tiêm độ trễ đuôi 400ms ở tầng Downstream",
    faultType: "latency-spike",
    severity: "medium",
    description:
      "Tiêm các đợt tạm dừng GC 400ms hai đỉnh (bimodal) lên 33% API node để quan sát khuếch đại hàng đợi dưới Round-Robin.",
    targetLabSlug: "load-balancer-tail-latency",
  },
];

export const INTERVIEW_PROMPTS_VI: readonly InterviewPromptFixture[] = [
  {
    id: "int-01",
    title: "Thiết kế hệ thống rút gọn URL toàn cầu (100k Read RPS)",
    level: "L4 / Mid",
    durationMinutes: 45,
    focusAreas: ["Sinh mã định danh (ID Generation)", "Caching thiên đọc", "Giảm thiểu Hot-Key"],
    prompt:
      "Thiết kế hệ thống rút gọn URL độ trễ thấp hỗ trợ bí danh tùy chỉnh, bộ đếm phân tích và độ sẵn sàng đọc 99.99%.",
  },
  {
    id: "int-02",
    title: "Thiết kế Rate Limiter phân tán",
    level: "L5 / Senior",
    durationMinutes: 45,
    focusAreas: ["Token Bucket", "Race Condition", "Fail-Open vs Fail-Closed"],
    prompt:
      "Xây dựng bộ giới hạn tốc độ cho API Gateway thực thi hạn mức theo từng tenant trên 12 edge PoP với độ trễ phụ trội dưới 5ms.",
  },
  {
    id: "int-03",
    title: "Thiết kế sổ cái thanh toán nhất quán mạnh",
    level: "L6 / Staff",
    durationMinutes: 60,
    focusAreas: ["Sổ cái ghi sổ kép (Double-Entry)", "Idempotency Key", "Outbox / Saga"],
    prompt:
      "Kiến trúc một sổ cái đa tiền tệ đảm bảo không bao giờ trừ tiền hai lần khi xảy ra retry và lỗi một phần ở các hệ thống downstream.",
  },
];

export function getTracks(locale: Locale): readonly TrackFixture[] {
  return locale === "vi" ? TRACKS_VI : TRACKS;
}

export function getLessons(locale: Locale): readonly LessonFixture[] {
  return locale === "vi" ? LESSONS_VI : LESSONS;
}

export function getLabs(locale: Locale): readonly LabFixture[] {
  return locale === "vi" ? LABS_VI : LABS;
}

export function getChallenges(locale: Locale): readonly ChallengeFixture[] {
  return locale === "vi" ? CHALLENGES_VI : CHALLENGES;
}

export function getChaosScenarios(locale: Locale): readonly ChaosScenarioFixture[] {
  return locale === "vi" ? CHAOS_SCENARIOS_VI : CHAOS_SCENARIOS;
}

export function getInterviewPrompts(locale: Locale): readonly InterviewPromptFixture[] {
  return locale === "vi" ? INTERVIEW_PROMPTS_VI : INTERVIEW_PROMPTS;
}

export function getLocalizedTrackBySlug(
  slug: string,
  locale: Locale,
): TrackFixture | undefined {
  return getTracks(locale).find((t) => t.slug === slug);
}

export function getLocalizedLessonsByTrackSlug(
  trackSlug: string,
  locale: Locale,
): readonly LessonFixture[] {
  return getLessons(locale)
    .filter((l) => l.trackSlug === trackSlug)
    .sort((a, b) => a.order - b.order);
}

export function getLocalizedLessonBySlugs(
  trackSlug: string,
  lessonSlug: string,
  locale: Locale,
): LessonFixture | undefined {
  return getLessons(locale).find(
    (l) => l.trackSlug === trackSlug && l.slug === lessonSlug,
  );
}

export function getLocalizedLabBySlug(
  slug: string,
  locale: Locale,
): LabFixture | undefined {
  return getLabs(locale).find((l) => l.slug === slug);
}
