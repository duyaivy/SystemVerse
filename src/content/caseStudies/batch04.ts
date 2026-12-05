import type { CaseStudyDefinition } from "@/content/schemas/caseStudy";

export const CASE_STUDIES_BATCH_04: ReadonlyArray<CaseStudyDefinition> = [
  // =========================================================================
  // CASE STUDY 10: Video Streaming Platform
  // =========================================================================
  {
    schemaVersion: 1,
    id: "cs-10-video-streaming-platform",
    number: 10,
    slug: "video-streaming-platform",
    category: "media-storage",
    difficulty: "advanced",
    estimatedMinutes: 45,
    title: {
      vi: "Nền tảng Phát Video Trực tuyến (Video Streaming)",
      en: "Video Streaming Platform",
    },
    subtitle: {
      vi: "Tải lên phân mảnh, transcoding DAG bất đồng bộ và CDN Origin Shield.",
      en: "Chunked uploads, async transcoding DAG, adaptive bitrate, and CDN origin shielding.",
    },
    summary: {
      vi: "Thiết kế nền tảng lưu trữ, mã hóa đa độ phân giải (ABR HLS/DASH) và phân phối video quy mô lớn với CDN biên, Origin Shield dùng Singleflight và hàng đợi transcode bất đồng bộ để bảo vệ Object Storage khỏi bão truy cập.",
      en: "Design a large-scale video ingestion, adaptive-bitrate (HLS/DASH) transcoding, and delivery platform using edge CDN PoPs, Singleflight Origin Shielding, and async transcoding DAGs to protect origin object storage during viral spikes.",
    },
    tags: ["video-streaming", "cdn", "object-storage", "transcoding"],
    relatedLessonSlugs: [
      "cdn-and-edge-caching",
      "object-storage-and-multipart-upload",
      "cache-stampede-and-penetration",
      "producer-consumer-pattern",
      "backpressure-and-load-shedding",
    ],
    defaultSeed: 1010,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 110,
      burstRps: 250,
      burstEveryMs: 1400,
      burstDurationMs: 650,
      requestTimeoutMs: 4000,
    },
    problemStatement: {
      vi: "Một nền tảng video theo yêu cầu (VOD) cho phép nhà sáng tạo tải lên tệp video gốc dung lượng hàng gigabyte và người xem phát trực tuyến mượt mà trên nhiều băng thông mạng khác nhau. Khi một video bất ngờ trở thành xu hướng (viral), hàng trăm nghìn trình phát đồng loạt yêu cầu các phân đoạn video (.ts/.m4s) và manifest (.m3u8/.mpd). Nếu lưu lượng cache-miss hoặc yêu cầu phát xuyên thẳng về Object Storage gốc qua tầng Origin server, băng thông đầu ra (egress), kết nối đồng thời và độ trễ byte đầu tiên (TTFB) sẽ tăng vọt gây giật hình (rebuffering).",
      en: "A Video-on-Demand (VOD) platform enables creators to upload multi-gigabyte source videos and viewers to stream smoothly across varying network conditions. During a viral traffic spike, hundreds of thousands of players concurrently fetch media segments (.ts/.m4s) and manifests (.m3u8/.mpd). If cache misses or unshielded requests hit the origin servers and Object Storage directly, origin egress bandwidth saturates and Time-To-First-Byte (TTFB) spikes, triggering widespread player rebuffering.",
    },
    functionalRequirements: [
      {
        vi: "Hỗ trợ tải lên video kích thước lớn (tối đa 10 GB) theo cơ chế phân mảnh (Multipart / Chunked Upload) và tiếp tục lại khi rớt mạng (resumable).",
        en: "Support large video ingestion (up to 10 GB) using resumable multipart chunked uploads directly toward object storage via pre-signed URLs.",
      },
      {
        vi: "Chuyển mã bất đồng bộ thành nhiều bậc chất lượng Adaptive Bitrate (ABR: 360p, 720p, 1080p, 4K) và đóng gói theo chuẩn HLS/DASH.",
        en: "Asynchronously transcode uploaded raw videos into Adaptive Bitrate (ABR: 360p, 720p, 1080p, 4K) renditions packaged as HLS/DASH segments.",
      },
      {
        vi: "Phát trực tuyến độ trễ khởi phát thấp thông qua CDN biên, chuyển đổi bitrate linh hoạt theo băng thông người xem.",
        en: "Deliver low startup-latency playback via edge CDN caching with seamless client-side ABR bitrate switching.",
      },
      {
        vi: "Lưu trữ và truy vấn siêu dữ liệu video (tiêu đề, trạng thái transcode, độ dài, URL manifest) tách biệt hoàn toàn với luồng byte nhị phân.",
        en: "Persist and query video metadata (title, transcode state, duration, manifest URI) independently from binary media chunk storage.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Độ trễ khởi phát video (startup TTFB) p95 <= 120 ms tại biên trong điều kiện tải đỉnh viral.",
        en: "Edge segment/manifest startup TTFB p95 <= 120 ms even during viral traffic bursts.",
      },
      {
        vi: "Tỷ lệ Cache Hit tổng hợp (CDN + Origin Shield) >= 80% để bảo vệ Object Storage gốc và giảm chi phí egress.",
        en: "Combined edge CDN + Origin Shield cache hit ratio >= 80% to protect origin object storage and minimize egress cost.",
      },
      {
        vi: "Tính bền vững dữ liệu (durability) cho video gốc và phân đoạn đạt 99.999999999% trên Object Storage phân tán.",
        en: "High durability (11 nines modeled on distributed object storage) for raw source assets and encoded renditions.",
      },
      {
        vi: "Tác vụ transcode không được chặn luồng phát video và phải cô lập tài nguyên qua hàng đợi có backpressure.",
        en: "Heavy CPU/GPU transcoding pipelines must never block playback paths and must remain isolated via bounded queues.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-10-dau",
        metric: {
          vi: "Người xem hoạt động hàng ngày (DAU)",
          en: "Daily Active Viewers (DAU)",
        },
        value: "10M DAU",
        rationale: {
          vi: "Quy mô nền tảng VOD tầm trung với tỷ lệ xem/tải lên áp đảo (~200:1).",
          en: "Mid-to-large VOD workload dominated by a ~200:1 playback-to-upload request ratio.",
        },
      },
      {
        id: "ta-10-playback-rps",
        metric: {
          vi: "Tải yêu cầu segment khi bình thường / viral burst",
          en: "Baseline / Viral Burst Segment Request Rate",
        },
        value: "50,000 RPS baseline / 150,000 RPS peak",
        rationale: {
          vi: "Mỗi người xem tải 1 phân đoạn 4 giây mỗi chu kỳ; nội dung viral tạo đỉnh gấp 2.5-3 lần.",
          en: "Players fetch 4-second media segments continuously; viral premieres trigger 2.5-3x burst amplification.",
        },
      },
      {
        id: "ta-10-uploads",
        metric: {
          vi: "Lượt tải lên video mới mỗi ngày",
          en: "Daily Video Uploads",
        },
        value: "100,000 uploads/day",
        rationale: {
          vi: "Trung bình ~1.15 video/giây nhưng mỗi video cần chia nhỏ thành hàng chục chunk và qua nhiều bước transcode.",
          en: "Averages ~1.15 videos/sec, fanned out into multipart chunk uploads and multi-rendition transcoding DAG jobs.",
        },
      },
      {
        id: "ta-10-avg-size",
        metric: {
          vi: "Dung lượng gốc trung bình & hệ số khuếch đại ABR",
          en: "Average Raw Video Size & ABR Amplification",
        },
        value: "300 MB raw -> ~750 MB encoded (4 renditions)",
        rationale: {
          vi: "Mã hóa đa độ phân giải (360p/720p/1080p/4K) tạo bộ phân đoạn gấp ~2.5x dung lượng gốc.",
          en: "Encoding 4 ABR bitrates plus audio tracks expands total stored bytes by ~2.5x over raw upload size.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "ce-10-storage",
        category: "storage",
        label: {
          vi: "Dung lượng lưu trữ tăng thêm mỗi ngày",
          en: "Daily Incremental Media Storage",
        },
        formula: "100,000 videos × (300 MB raw + 750 MB ABR)",
        result: "~105 TB / day (~3.15 PB / month)",
        note: {
          vi: "Áp dụng lifecycle policy chuyển video cũ ít xem sang cold tier sau 90 ngày.",
          en: "Lifecycle rules transition cold raw masters and low-view archives to infrequent-access storage after 90 days.",
        },
      },
      {
        id: "ce-10-bandwidth",
        category: "bandwidth",
        label: {
          vi: "Băng thông phát biên đỉnh (Edge Egress)",
          en: "Peak Edge Playback Egress Bandwidth",
        },
        formula: "150,000 segment req/s × 1.5 MB avg segment × 8 bits",
        result: "~1.8 Tbps aggregate edge egress",
        note: {
          vi: "CDN PoP gánh >85% lưu lượng; Origin Shield giảm miss về Object Storage xuống <15%.",
          en: "Edge CDN absorbs >85% of bytes; Origin Shield coalesces concurrent misses so origin egress stays <15%.",
        },
      },
      {
        id: "ce-10-compute",
        category: "compute",
        label: {
          vi: "Năng lực Worker Transcode song song",
          en: "Concurrent Transcoding Worker Pool",
        },
        formula: "100,000 videos/day × 120s GOP-parallel encode / 86,400s",
        result: "~140 active encode slots (300+ peak)",
        note: {
          vi: "Chia video theo từng GOP (Group of Pictures) để transcode song song trên cụm worker.",
          en: "Splitting raw masters by GOP boundaries allows parallel chunk encoding across stateless worker nodes.",
        },
      },
      {
        id: "ce-10-qps",
        category: "qps",
        label: {
          vi: "Tốc độ truy vấn Metadata API",
          en: "Metadata Read/Write QPS",
        },
        formula: "~833 starts/s × ~3x peak × ~3 metadata/manifest calls",
        result: "~8,000 QPS peak (95% reads)",
        note: {
          vi: "Dễ dàng phục vụ bằng Read-Through Cache kết hợp SQL Primary + Read Replica.",
          en: "Easily absorbed by Redis read-through caching backed by primary SQL and read replicas.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-10-init-upload",
        method: "POST",
        path: "/v1/videos/uploads",
        summary: {
          vi: "Khởi tạo phiên tải lên phân mảnh (Multipart Upload) và trả về danh sách pre-signed URL.",
          en: "Initialize a multipart video upload session and return pre-signed object storage URLs.",
        },
        requestSummary:
          "{ title, totalBytes, chunkCount, contentSha256, idempotencyKey }",
        responseSummary:
          "201 Created { videoId, uploadId, presignedParts: [{ partNumber, url }] }",
        idempotencyOrAuthNote: {
          vi: "Yêu cầu JWT Creator; sử dụng idempotencyKey để tránh tạo trùng videoId khi client retry.",
          en: "Requires Creator JWT; idempotencyKey prevents duplicate upload sessions across client retries.",
        },
      },
      {
        id: "api-10-complete-upload",
        method: "POST",
        path: "/v1/videos/{videoId}/complete",
        summary: {
          vi: "Xác nhận hoàn tất ghép chunk trên Object Storage và đẩy sự kiện vào hàng đợi Transcode DAG.",
          en: "Commit multipart ETags on object storage and enqueue an async transcoding DAG job.",
        },
        requestSummary: "{ uploadId, parts: [{ partNumber, etag }] }",
        responseSummary: "202 Accepted { videoId, transcodeStatus: 'QUEUED' }",
        idempotencyOrAuthNote: {
          vi: "Ghi trạng thái + Outbox event trong cùng transaction SQL để đảm bảo không mất job transcode.",
          en: "Updates video status and inserts an outbox transcode event atomically within one SQL transaction.",
        },
      },
      {
        id: "api-10-manifest",
        method: "GET",
        path: "/v1/videos/{videoId}/master.m3u8",
        summary: {
          vi: "Lấy HLS master manifest chứa danh sách các bậc chất lượng ABR và đường dẫn segment CDN.",
          en: "Fetch the HLS master playlist listing available ABR bitrate variants and CDN segment paths.",
        },
        requestSummary: "Query: ?region=ap-southeast&codec=h264",
        responseSummary:
          "200 OK (application/vnd.apple.mpegurl) Cache-Control: public, max-age=3600",
        idempotencyOrAuthNote: {
          vi: "Chỉ đọc, gắn signed cookie/token ngắn hạn tại CDN biên nếu nội dung trả phí.",
          en: "Read-only cacheable manifest; optionally gated by signed CDN URLs/cookies for premium content.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-10-videos",
        name: "videos",
        storageEngine: "PostgreSQL (Primary + Read Replicas)",
        partitionOrIndexKey: "PRIMARY KEY (video_id), INDEX (creator_id, created_at DESC)",
        fields: [
          { name: "video_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "creator_id", type: "UUID", constraint: "NOT NULL, FK" },
          { name: "status", type: "ENUM('UPLOADING','TRANSCODING','READY','FAILED')", constraint: "NOT NULL" },
          { name: "manifest_uri", type: "TEXT", constraint: "NULLABLE" },
          { name: "duration_ms", type: "INTEGER", constraint: "NOT NULL DEFAULT 0" },
        ],
        accessPattern: {
          vi: "Cập nhật khi hoàn tất upload/transcode; truy vấn đọc nhiều bởi trang xem video và kiểm tra trạng thái.",
          en: "Updated on upload/transcode transitions; read-heavy on watch page loads and playback state checks.",
        },
      },
      {
        id: "dm-10-transcode-jobs",
        name: "transcode_tasks",
        storageEngine: "PostgreSQL + Kafka DAG Topic",
        partitionOrIndexKey: "PRIMARY KEY (task_id), UNIQUE (video_id, gop_index, rendition)",
        fields: [
          { name: "task_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "video_id", type: "UUID", constraint: "NOT NULL, INDEX" },
          { name: "gop_index", type: "INTEGER", constraint: "NOT NULL" },
          { name: "rendition", type: "VARCHAR(16)", constraint: "NOT NULL (360p/720p/1080p)" },
          { name: "attempt_count", type: "SMALLINT", constraint: "NOT NULL DEFAULT 0" },
        ],
        accessPattern: {
          vi: "Ghi khi tách GOP; cập nhật lũy đẳng theo (video_id, gop_index, rendition) để worker retry an toàn.",
          en: "Inserted during DAG split; updated idempotently by composite key so worker retries never corrupt manifests.",
        },
      },
    ],
    baselineArchitecture: {
      id: "var-10-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Cơ sở: Origin Trực tiếp không CDN",
        en: "Baseline: Unshielded Direct Origin Streaming",
      },
      summary: {
        vi: "Mọi yêu cầu tải segment đi qua API Gateway rồi vào một App Origin đơn lẻ đọc thẳng Object Storage gốc.",
        en: "All playback segment requests traverse an API Gateway straight into a single Origin App Server reading directly from Object Storage.",
      },
      architecturalHighlights: [
        {
          vi: "Không có tầng CDN biên và Origin Shield, nên mọi lượt xem cùng một phân đoạn đều đọc lại từ Object Storage.",
          en: "Lacks edge CDN and Origin Shield caching, forcing every viewer's segment fetch down to Object Storage.",
        },
        {
          vi: "App Origin xử lý đồng bộ cả luồng phát lẫn đọc luồng byte nặng với concurrency giới hạn (8 slots).",
          en: "A single Origin App Server handles heavy byte streaming with low concurrency (8 slots), saturating rapidly during bursts.",
        },
      ],
      tradeOffSummary: {
        vi: "Đơn giản để triển khai ban đầu và luôn phục vụ dữ liệu mới nhất, nhưng hoàn toàn sụp đổ về độ trễ p95 và nghẽn băng thông khi có viral spike.",
        en: "Simple to deploy with zero cache invalidation complexity, but collapses under viral traffic bursts with severe tail latency and origin saturation.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs10-baseline",
        nodes: [
          {
            id: "client-viewer",
            kind: "client",
            label: "Video Players",
            position: { x: 12, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 110,
              burstRps: 250,
              burstEveryMs: 1400,
              burstDurationMs: 650,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "gw-media",
            kind: "api_gateway",
            label: "Media Gateway",
            position: { x: 36, y: 50 },
            config: {
              maxConcurrency: 36,
              maxQueueDepth: 150,
              processingLatencyMs: 5,
              strategy: "round_robin",
            },
          },
          {
            id: "app-origin",
            kind: "app_server",
            label: "Media Origin Server",
            position: { x: 60, y: 50 },
            config: {
              maxConcurrency: 8,
              maxQueueDepth: 100,
              processingLatencyMs: 36,
              latencyDistribution: "normal",
              latencyJitterMs: 6,
              strategy: "round_robin",
            },
          },
          {
            id: "obj-segments",
            kind: "object_storage",
            label: "Origin Object Storage",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 16,
              maxQueueDepth: 90,
              processingLatencyMs: 40,
              latencyDistribution: "lognormal",
              latencyJitterMs: 10,
              isTerminal: true,
            },
          },
        ],
        connections: [
          {
            id: "c-10b-1",
            sourceId: "client-viewer",
            targetId: "gw-media",
            baseLatencyMs: 6,
            protocol: "http",
          },
          {
            id: "c-10b-2",
            sourceId: "gw-media",
            targetId: "app-origin",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-10b-3",
            sourceId: "app-origin",
            targetId: "obj-segments",
            baseLatencyMs: 6,
            protocol: "http",
          },
        ],
      },
    },
    scaledArchitecture: {
      id: "var-10-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng: CDN Biên + Singleflight Origin Shield + Transcode Bất đồng bộ",
        en: "Scaled: Edge CDN + Singleflight Origin Shield + Scaled Origin",
      },
      summary: {
        vi: "Kết hợp CDN Edge PoP gánh 85%+ lưu lượng xem, tầng Origin Shield bật Singleflight gộp cache miss đồng thời, và cụm Origin mở rộng ngang trước Object Storage.",
        en: "Combines Edge CDN PoPs absorbing 85%+ of playback reads, a Singleflight Origin Shield coalescing concurrent cache misses, and horizontally scaled Origin servers in front of Object Storage.",
      },
      architecturalHighlights: [
        {
          vi: "CDN Edge PoP phục vụ phân đoạn gần người dùng với độ trễ ~3ms và chống thundering herd bằng Singleflight.",
          en: "Edge CDN PoPs serve hot segments locally at ~3ms hit latency with request coalescing.",
        },
        {
          vi: "Origin Shield Cache hấp thụ miss từ nhiều PoP khu vực trước khi chạm tới Load Balancer & cụm Origin.",
          en: "Origin Shield Cache absorbs regional PoP misses before requests reach the Origin Load Balancer.",
        },
        {
          vi: "Cụm Origin kết nối tách biệt Object Storage cho segment và SQL Metadata DB cho trạng thái manifest.",
          en: "Origin cluster separates high-throughput Object Storage segment reads from SQL metadata lookups.",
        },
      ],
      tradeOffSummary: {
        vi: "Giảm mạnh độ trễ p95 và bảo vệ triệt để Object Storage khi viral burst, đổi lại tốn thêm chi phí CDN/Cache và cần quản lý TTL khi thu hồi video vi phạm.",
        en: "Dramatically lowers p95 latency and protects Object Storage during viral bursts, at the cost of CDN/cache infrastructure and explicit cache-purge workflows for content takedowns.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs10-scaled",
        nodes: [
          {
            id: "client-viewer",
            kind: "client",
            label: "Video Players",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 110,
              burstRps: 250,
              burstEveryMs: 1400,
              burstDurationMs: 650,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "cdn-edge",
            kind: "cdn",
            label: "CDN Edge PoPs",
            position: { x: 25, y: 50 },
            config: {
              hitRate: 0.86,
              hitLatencyMs: 3,
              missLatencyMs: 15,
              capacity: 512,
              ttlMs: 18000,
              evictionPolicy: "lru",
              writePolicy: "read_through",
              singleflightEnabled: true,
              missTargetNodeId: "cache-shield",
              keySpaceSize: 48,
            },
          },
          {
            id: "cache-shield",
            kind: "cache",
            label: "Origin Shield Cache",
            position: { x: 42, y: 50 },
            config: {
              hitRate: 0.82,
              hitLatencyMs: 3,
              missLatencyMs: 10,
              capacity: 256,
              ttlMs: 14000,
              evictionPolicy: "lru",
              writePolicy: "read_through",
              singleflightEnabled: true,
              missTargetNodeId: "lb-origin",
              keySpaceSize: 48,
            },
          },
          {
            id: "lb-origin",
            kind: "load_balancer",
            label: "Origin Load Balancer",
            position: { x: 56, y: 50 },
            config: {
              strategy: "least_connections",
              healthCheckEnabled: true,
            },
          },
          {
            id: "app-origin-1",
            kind: "app_server",
            label: "Origin Packager A",
            position: { x: 70, y: 32 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              strategy: "round_robin",
              loadSheddingEnabled: true,
            },
          },
          {
            id: "app-origin-2",
            kind: "app_server",
            label: "Origin Packager B",
            position: { x: 70, y: 68 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              strategy: "round_robin",
              loadSheddingEnabled: true,
            },
          },
          {
            id: "obj-segments",
            kind: "object_storage",
            label: "Segment Object Store",
            position: { x: 88, y: 35 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 180,
              processingLatencyMs: 28,
              latencyDistribution: "lognormal",
              latencyJitterMs: 6,
              isTerminal: true,
            },
          },
          {
            id: "db-meta",
            kind: "sql_database",
            label: "Video Metadata SQL",
            position: { x: 88, y: 70 },
            config: {
              maxConcurrency: 16,
              connectionPoolSize: 16,
              processingLatencyMs: 10,
              writeRatio: 0.1,
              writeLatencyMs: 20,
            },
          },
        ],
        connections: [
          {
            id: "c-10s-1",
            sourceId: "client-viewer",
            targetId: "cdn-edge",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-10s-2",
            sourceId: "cdn-edge",
            targetId: "cache-shield",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-10s-3",
            sourceId: "cache-shield",
            targetId: "lb-origin",
            baseLatencyMs: 2,
            protocol: "http",
          },
          {
            id: "c-10s-4",
            sourceId: "lb-origin",
            targetId: "app-origin-1",
            baseLatencyMs: 2,
            protocol: "http",
          },
          {
            id: "c-10s-5",
            sourceId: "lb-origin",
            targetId: "app-origin-2",
            baseLatencyMs: 2,
            protocol: "http",
          },
          {
            id: "c-10s-6",
            sourceId: "app-origin-1",
            targetId: "obj-segments",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-10s-7",
            sourceId: "app-origin-1",
            targetId: "db-meta",
            baseLatencyMs: 3,
            protocol: "sql",
          },
          {
            id: "c-10s-8",
            sourceId: "app-origin-2",
            targetId: "obj-segments",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-10s-9",
            sourceId: "app-origin-2",
            targetId: "db-meta",
            baseLatencyMs: 3,
            protocol: "sql",
          },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "var-10-alt-multi-origin",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Multi-Origin Mirror + Pre-Warming Queue",
          en: "Alternative: Multi-Origin Mirror + Async Pre-Warming Mesh",
        },
        summary: {
          vi: "Thay vì phụ thuộc hoàn toàn vào bên thứ ba CDN PoP, dùng Reverse Proxy phân phối qua Origin Cache, Mirror Storage đa cụm và Worker pre-warm phân đoạn mới xuất bản.",
          en: "Uses an edge Reverse Proxy routing across an Origin Shield Cache, dual Object Storage mirrors, and async pre-warming workers after transcode completion.",
        },
        architecturalHighlights: [
          {
            vi: "Tự chủ kiểm soát chi phí băng thông bằng hạ tầng Reverse Proxy + Origin Cache riêng kết hợp Object Storage nhân bản.",
            en: "Maintains tighter egress cost control via self-managed Reverse Proxy + Origin Cache tiers and replicated object stores.",
          },
          {
            vi: "Hàng đợi Pre-warm chủ động nạp sẵn các giây đầu tiên của video mới vào cache trước khi người xem bấm phát.",
            en: "Async pre-warming workers proactively populate initial video segments into cache immediately after transcoding finishes.",
          },
        ],
        tradeOffSummary: {
          vi: "Giảm lệ thuộc vào nhà cung cấp CDN ngoài và kiểm soát routing tốt hơn, nhưng độ trễ vật lý đến người dùng xa PoP vẫn cao hơn CDN toàn cầu và phải tự vận hành storage replication.",
          en: "Reduces external CDN vendor lock-in and egress fees, but suffers higher geographic RTT for distant viewers and adds multi-mirror storage operational complexity.",
        },
        document: {
          schemaVersion: 2,
          presetKey: "cs10-alt-mirror",
          nodes: [
            {
              id: "client-viewer",
              kind: "client",
              label: "Video Players",
              position: { x: 10, y: 50 },
              config: {
                arrivalKind: "burst",
                rps: 110,
                burstRps: 250,
                burstEveryMs: 1400,
                burstDurationMs: 650,
                requestTimeoutMs: 4000,
              },
            },
            {
              id: "rpx-edge",
              kind: "reverse_proxy",
              label: "Edge Reverse Proxy",
              position: { x: 28, y: 50 },
              config: {
                maxConcurrency: 64,
                maxQueueDepth: 256,
                processingLatencyMs: 3,
                strategy: "round_robin",
              },
            },
            {
              id: "cache-origin",
              kind: "cache",
              label: "Regional Origin Cache",
              position: { x: 46, y: 32 },
              config: {
                hitRate: 0.82,
                hitLatencyMs: 3,
                missLatencyMs: 11,
                capacity: 320,
                ttlMs: 14000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                missTargetNodeId: "app-origin-a",
                keySpaceSize: 48,
              },
            },
            {
              id: "app-origin-a",
              kind: "app_server",
              label: "Origin Node A",
              position: { x: 66, y: 32 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 120,
                processingLatencyMs: 15,
              },
            },
            {
              id: "obj-primary",
              kind: "object_storage",
              label: "Primary Object Store",
              position: { x: 86, y: 28 },
              config: {
                maxConcurrency: 36,
                processingLatencyMs: 28,
                isTerminal: true,
              },
            },
            {
              id: "mq-prewarm",
              kind: "message_broker",
              label: "Transcode & Warm Queue",
              position: { x: 48, y: 72 },
              config: {
                maxConcurrency: 28,
                maxQueueDepth: 300,
                processingLatencyMs: 4,
                partitionCount: 4,
                consumerCount: 3,
                dlqEnabled: true,
              },
            },
            {
              id: "wrk-prewarm",
              kind: "worker",
              label: "Segment Warm Worker",
              position: { x: 68, y: 72 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 140,
                processingLatencyMs: 14,
              },
            },
            {
              id: "obj-mirror",
              kind: "object_storage",
              label: "Mirror Object Store",
              position: { x: 86, y: 72 },
              config: {
                maxConcurrency: 36,
                processingLatencyMs: 24,
                isTerminal: true,
              },
            },
          ],
          connections: [
            {
              id: "c-10a-1",
              sourceId: "client-viewer",
              targetId: "rpx-edge",
              baseLatencyMs: 4,
              protocol: "http",
            },
            {
              id: "c-10a-2",
              sourceId: "rpx-edge",
              targetId: "cache-origin",
              baseLatencyMs: 2,
              protocol: "cache",
            },
            {
              id: "c-10a-3",
              sourceId: "cache-origin",
              targetId: "app-origin-a",
              baseLatencyMs: 3,
              protocol: "http",
            },
            {
              id: "c-10a-4",
              sourceId: "app-origin-a",
              targetId: "obj-primary",
              baseLatencyMs: 4,
              protocol: "http",
            },
            {
              id: "c-10a-5",
              sourceId: "rpx-edge",
              targetId: "mq-prewarm",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-10a-6",
              sourceId: "mq-prewarm",
              targetId: "wrk-prewarm",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-10a-7",
              sourceId: "wrk-prewarm",
              targetId: "obj-mirror",
              baseLatencyMs: 4,
              protocol: "http",
            },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-10-origin-egress",
        component: {
          vi: "Tầng Origin Server & Object Storage",
          en: "Origin Server & Object Storage Tier",
        },
        symptom: {
          vi: "Độ trễ p95 tăng vọt lên >180 ms và mức bão hòa node chạm 100% trong đợt burst 250 RPS.",
          en: "p95 latency spikes above 180 ms and node utilization hits 100% during 250 RPS bursts.",
        },
        rootCause: {
          vi: "Mọi request đọc phân đoạn video đều xuyên thẳng tới Origin có concurrency thấp (8 slots) và độ trễ đọc byte đầu cao từ Object Storage.",
          en: "Every segment fetch hits a narrow Origin server pool (8 slots) followed by high-latency Object Storage reads without caching.",
        },
        mitigation: {
          vi: "Đặt CDN Edge PoP phía trước, bổ sung Origin Shield Cache có Singleflight để gộp cache miss trùng khóa và mở rộng ngang Origin.",
          en: "Front playback with Edge CDN PoPs, insert a Singleflight Origin Shield Cache to coalesce concurrent misses, and scale origin servers.",
        },
      },
      {
        id: "bn-10-thundering-herd",
        component: {
          vi: "Cache Miss đồng thời khi video vừa lên sóng (Premiere)",
          en: "Concurrent Cache Misses on Video Premiere",
        },
        symptom: {
          vi: "Hàng trăm kết nối cùng bị miss một segment vừa hết TTL, tạo sóng đẩy thẳng về Origin.",
          en: "Hundreds of players miss the same newly expired segment key simultaneously, flooding the origin.",
        },
        rootCause: {
          vi: "Thiếu cơ chế request coalescing (Singleflight) tại tầng cache biên/shield.",
          en: "Missing request coalescing (Singleflight) on edge and origin shield cache layers.",
        },
        mitigation: {
          vi: "Bật `singleflightEnabled` trên CDN/Origin Shield để chỉ 1 leader request gọi về origin và chia sẻ kết quả cho các request chờ.",
          en: "Enable `singleflightEnabled` on CDN and Origin Shield caches so only one leader fetch hits origin per cold/expired key.",
        },
      },
      {
        id: "bn-10-transcode-head-of-line",
        component: {
          vi: "Tác vụ Transcode nặng tranh chấp CPU",
          en: "Heavy Transcode Jobs Contending with Playback",
        },
        symptom: {
          vi: "Upload hàng loạt làm nghẽn CPU của máy chủ ứng dụng chung, kéo chậm cả API manifest.",
          en: "Batch creator uploads exhaust shared compute CPU and degrade manifest/playback APIs.",
        },
        rootCause: {
          vi: "Xử lý mã hóa video đồng bộ hoặc dùng chung pool tài nguyên với đường dẫn phát (read path).",
          en: "Running CPU-intensive encoding synchronously or on the same compute pool as the read playback path.",
        },
        mitigation: {
          vi: "Tách luồng upload sang pre-signed URL và đẩy job transcode theo GOP qua Message Broker tới cụm Worker riêng biệt.",
          en: "Offload uploads via pre-signed URLs and dispatch GOP-chunked transcode jobs through a Message Broker to isolated Worker pools.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-10-cdn-burst",
        title: {
          vi: "Bão truy cập gấp 2.2x vào phân đoạn mới (Cold Cache Burst)",
          en: "2.2x Viral Premiere Burst Hitting Edge Tier",
        },
        description: {
          vi: "Tăng đột biến lưu lượng lên client phát video tại t=1200ms khi một video lớn vừa công chiếu.",
          en: "Simulates a 2.2x traffic surge on the viewer traffic emitter at t=1200ms during a major premiere.",
        },
        expectedImpact: {
          vi: "Kiến trúc cơ sở bị tràn hàng đợi Origin và p95 vượt ngưỡng timeout; kiến trúc có CDN + Singleflight Shield hấp thụ phần lớn tải tại biên.",
          en: "Baseline saturates the Origin queue and spikes tail latency; CDN + Singleflight Shield absorbs most traffic at the edge.",
        },
        mitigationStrategy: {
          vi: "Kết hợp CDN PoP, Origin Shield Singleflight và Load Shedding trên Origin Gateway.",
          en: "Combine Edge CDN, Origin Shield Singleflight coalescing, and Origin Gateway load shedding.",
        },
        faults: [
          {
            id: "flt-10-burst",
            kind: "traffic_burst",
            targetSelector: { by: "node_kind", nodeKind: "client", index: 0 },
            startAtMs: 1200,
            magnitude: 2.2,
          },
        ],
      },
      {
        id: "fs-10-origin-latency-spike",
        title: {
          vi: "Object Storage suy giảm tốc độ đọc (4x Latency Spike)",
          en: "Object Storage Tail Latency Degradation (4x Spike)",
        },
        description: {
          vi: "Kho lưu trữ đối tượng gặp chậm trễ đĩa/mạng gấp 4 lần từ t=1500ms.",
          en: "Origin Object Storage experiences a 4x read latency spike starting at t=1500ms.",
        },
        expectedImpact: {
          vi: "Các kiến trúc không có cache rơi vào tắc nghẽn dây chuyền (backpressure); kiến trúc có CDN/Origin Shield vẫn giữ được p95 ổn định cho >80% cache hit.",
          en: "Uncached topologies suffer severe upstream backpressure; CDN/Shield architectures preserve low latency for >80% cached hits.",
        },
        mitigationStrategy: {
          vi: "Tăng TTL phân đoạn bất biến (immutable segments), bật Origin Shield và cô lập timeout.",
          en: "Serve immutable segments with generous TTLs, enable Origin Shielding, and enforce bounded origin timeouts.",
        },
        faults: [
          {
            id: "flt-10-obj-slow",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "object_storage", index: 0 },
            startAtMs: 1500,
            magnitude: 4,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-10-signed-urls",
        threat: {
          vi: "Đánh cắp đường dẫn video (Hotlinking / Unauthorized Scraping)",
          en: "Hotlinking & Unauthorized Segment Scraping",
        },
        impact: {
          vi: "Website bên ngoài nhúng trực tiếp URL CDN gây thất thoát băng thông egress và vi phạm bản quyền.",
          en: "External sites embed CDN segment URLs directly, inflating egress bills and leaking paid media.",
        },
        defense: {
          vi: "Sử dụng Signed Cookies / Signed URL ngắn hạn gắn với IP/Session tại CDN biên và mã hóa AES-128 / DRM (Widevine/FairPlay) cho segment.",
          en: "Enforce short-lived CDN Signed Cookies/URLs scoped to viewer sessions and encrypt segments using DRM (Widevine/FairPlay) or AES-128.",
        },
      },
      {
        id: "sec-10-upload-abuse",
        threat: {
          vi: "Tải lên tệp độc hại hoặc giả mạo kích thước tệp (Malicious Payload / Zip Bomb)",
          en: "Malicious Media Payloads & Transcoder Exploits",
        },
        impact: {
          vi: "Khai thác lỗ hổng giải mã trong FFmpeg hoặc làm cạn đĩa của worker transcode.",
          en: "Crafted media containers can exploit FFmpeg parser vulnerabilities or exhaust worker scratch disks.",
        },
        defense: {
          vi: "Giới hạn kích thước pre-signed URL ở mức byte chính xác, chạy worker transcode trong sandbox container không quyền mạng ngoài (ephemeral read-only rootfs).",
          en: "Enforce strict Content-Length ranges on pre-signed upload policies and isolate transcode workers inside locked-down ephemeral sandboxes.",
        },
      },
      {
        id: "sec-10-ddos-miss",
        threat: {
          vi: "Tấn công Cache Penetration nhắm vào key video không tồn tại",
          en: "Cache Penetration Attacks on Random Non-Existent Segment Keys",
        },
        impact: {
          vi: "Kẻ tấn công gửi hàng loạt request với segment ID ngẫu nhiên làm xuyên thủng CDN về Origin.",
          en: "Attackers flood random invalid segment paths to bypass CDN caches and overwhelm origin servers.",
        },
        defense: {
          vi: "Chuẩn hóa chữ ký token ngay tại CDN Edge/WAF trước khi chuyển tiếp miss và cache kết quả 404 ngắn hạn (negative caching).",
          en: "Validate signed tokens at the CDN edge prior to origin forwarding and apply short-TTL negative caching for 404 responses.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Chi phí băng thông phát ra (Egress) từ CDN biên và dữ liệu Cache-Miss kéo từ Origin Object Storage.",
          en: "Edge CDN egress bandwidth and origin-to-CDN cache-fill transfer charges.",
        },
        {
          vi: "Chi phí tính toán GPU/CPU cho cụm Transcoding đa bậc ABR (đặc biệt độ phân giải 4K/HEVC) và lưu trữ Object Storage đa phiên bản.",
          en: "CPU/GPU compute cost for multi-rendition ABR transcoding (especially 4K/HEVC) and multi-tier Object Storage retention.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Vận hành pipeline Transcode DAG đòi hỏi theo dõi trạng thái từng GOP, xử lý job kẹt (poison pills) qua DLQ và đồng bộ manifest cuối cùng.",
          en: "Operating a GOP-parallel transcoding DAG requires tracking partial task completion, DLQ poison-pill handling, and atomic manifest publication.",
        },
        {
          vi: "Quản trị nhiều tầng cache (CDN Edge + Origin Shield) cần chính sách Cache-Control chuẩn xác cho file bất biến (.ts/.m4s) so với file cập nhật (.m3u8 live).",
          en: "Multi-tier caching requires strict differentiation between immutable segment TTLs (.ts/.m4s) and short-lived or versioned playlists (.m3u8).",
        },
      ],
      sizingGuidance: {
        vi: "Đặt Origin Shield nằm cùng vùng địa lý với Object Storage để gom cache miss từ hàng chục PoP biên; ưu tiên scale worker transcode bằng spot/preemptible instances có checkpoint theo GOP.",
        en: "Co-locate the Origin Shield in the same region as Object Storage to collapse misses across global edge PoPs; run GOP-checkpointed transcoding on preemptible/spot compute pools.",
      },
      pricingAssumptionNote: {
        vi: "Các con số chi phí trong mô phỏng dùng mô hình đơn vị giáo dục của SystemVerse (base instance + concurrency + cache units), không phản ánh bảng giá CDN hay Cloud Object Storage thực tế.",
        en: "Simulated monthly USD figures use SystemVerse's educational unit cost model and do not represent live CDN or Cloud Object Storage vendor pricing.",
      },
    },
    practiceChallenge: {
      id: "ch-10-protect-origin",
      title: {
        vi: "Thử thách: Bảo vệ Origin Storage & Giữ độ trễ phát thấp khi Viral Burst",
        en: "Challenge: Protect Origin Storage & Keep Streaming Latency Low During Viral Spike",
      },
      prompt: {
        vi: "Khi video bùng nổ đạt đỉnh 250 RPS, cụm Origin hiện tại (chạy thẳng vào Object Storage với 8 slots, 36ms) bị bão hòa và đẩy p95 lên ~196 ms. Hãy lắp đặt các tầng đệm/mở rộng phù hợp và tinh chỉnh tham số sao cho p95 <= 110 ms, Cache Hit >= 55% và mức bão hòa đỉnh <= 75%.",
        en: "During a 250 RPS viral spike, the starter architecture routes directly through an 8-slot Origin Server into Object Storage, spiking p95 latency to ~196 ms and saturating the origin. Enable caching/scaling modules and tune parameters to achieve p95 <= 110 ms, cache hit ratio >= 55%, and peak node utilization <= 75%.",
      },
      scenarioDescription: {
        vi: "Lưu lượng burst chu kỳ 110 -> 250 RPS trong 4.5 giây mô phỏng cảnh người xem đổ xô mở phân đoạn video hot.",
        en: "Periodic burst traffic surging from 110 to 250 RPS over 4.5 seconds simulating viewers flooding hot media segments.",
      },
      seed: 1010,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 110,
        burstRps: 250,
        burstEveryMs: 1400,
        burstDurationMs: 650,
        requestTimeoutMs: 4000,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        presetKey: "cs10-challenge-starter",
        nodes: [
          {
            id: "client-stream",
            kind: "client",
            label: "Viewers",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 110,
              burstRps: 250,
              burstEveryMs: 1400,
              burstDurationMs: 650,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "gw-stream",
            kind: "api_gateway",
            label: "Stream Gateway",
            position: { x: 34, y: 50 },
            config: {
              maxConcurrency: 40,
              maxQueueDepth: 160,
              processingLatencyMs: 4,
              strategy: "round_robin",
              loadSheddingEnabled: false,
            },
          },
          {
            id: "app-origin",
            kind: "app_server",
            label: "Origin Server",
            position: { x: 60, y: 50 },
            config: {
              maxConcurrency: 8,
              maxQueueDepth: 100,
              processingLatencyMs: 36,
              latencyDistribution: "normal",
              latencyJitterMs: 6,
              strategy: "round_robin",
            },
          },
          {
            id: "obj-origin",
            kind: "object_storage",
            label: "Object Storage",
            position: { x: 86, y: 50 },
            config: {
              maxConcurrency: 12,
              maxQueueDepth: 80,
              processingLatencyMs: 42,
              latencyDistribution: "lognormal",
              latencyJitterMs: 10,
              isTerminal: true,
            },
          },
        ],
        connections: [
          {
            id: "c-client-gw",
            sourceId: "client-stream",
            targetId: "gw-stream",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-gw-app",
            sourceId: "gw-stream",
            targetId: "app-origin",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-app-obj",
            sourceId: "app-origin",
            targetId: "obj-origin",
            baseLatencyMs: 6,
            protocol: "http",
          },
        ],
      },
      optionalModules: [
        {
          id: "mod-cdn-edge",
          label: {
            vi: "CDN Edge Cache (PoP Biên)",
            en: "CDN Edge PoP Cache",
          },
          description: {
            vi: "Đặt tầng CDN biên trước Stream Gateway với Singleflight để phục vụ phân đoạn phổ biến gần người xem.",
            en: "Insert an Edge CDN PoP tier ahead of Stream Gateway with Singleflight request coalescing.",
          },
          tradeOffNote: {
            vi: "Hấp thụ phần lớn lưu lượng đọc với chi phí CDN theo dung lượng cache, cần quản lý purge khi gỡ nội dung.",
            en: "Absorbs most segment reads at edge CDN capacity cost; requires explicit cache purge workflows.",
          },
          removeConnectionIds: ["c-client-gw"],
          addNodes: [
            {
              id: "cdn-edge",
              kind: "cdn",
              label: "CDN Edge PoP",
              position: { x: 22, y: 50 },
              config: {
                hitRate: 0.85,
                hitLatencyMs: 4,
                missLatencyMs: 16,
                capacity: 512,
                ttlMs: 15000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                missTargetNodeId: "gw-stream",
                keySpaceSize: 48,
              },
            },
          ],
          addConnections: [
            {
              id: "c-cl-cdn",
              sourceId: "client-stream",
              targetId: "cdn-edge",
              baseLatencyMs: 3,
              protocol: "http",
            },
            {
              id: "c-cdn-gw",
              sourceId: "cdn-edge",
              targetId: "gw-stream",
              baseLatencyMs: 4,
              protocol: "http",
            },
          ],
        },
        {
          id: "mod-origin-shield",
          label: {
            vi: "Origin Shield Cache (Singleflight)",
            en: "Origin Shield Cache (Singleflight)",
          },
          description: {
            vi: "Chèn bộ nhớ đệm Origin Shield giữa Stream Gateway và Origin Server để gộp các cache miss đồng thời.",
            en: "Place an Origin Shield Redis/Varnish cache between Stream Gateway and Origin Server to collapse concurrent misses.",
          },
          tradeOffNote: {
            vi: "Thêm một hop bộ nhớ đệm trung gian nhưng bảo vệ Origin Server và Object Storage khỏi bão miss.",
            en: "Adds an intermediate cache hop while shielding Origin Compute and Object Storage from miss storms.",
          },
          removeConnectionIds: ["c-gw-app"],
          addNodes: [
            {
              id: "cache-shield",
              kind: "cache",
              label: "Origin Shield Cache",
              position: { x: 48, y: 36 },
              config: {
                hitRate: 0.82,
                hitLatencyMs: 3,
                missLatencyMs: 10,
                capacity: 256,
                ttlMs: 12000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                missTargetNodeId: "app-origin",
                keySpaceSize: 48,
              },
            },
          ],
          addConnections: [
            {
              id: "c-gw-shield",
              sourceId: "gw-stream",
              targetId: "cache-shield",
              baseLatencyMs: 2,
              protocol: "cache",
            },
            {
              id: "c-shield-app",
              sourceId: "cache-shield",
              targetId: "app-origin",
              baseLatencyMs: 3,
              protocol: "http",
            },
          ],
        },
        {
          id: "mod-origin-scale-mirror",
          label: {
            vi: "Cụm Origin Song song & Object Mirror",
            en: "Scaled Origin Replica & Object Storage Mirror",
          },
          description: {
            vi: "Bổ sung Origin Mirror thứ hai và Object Storage Mirror để chia tải và giảm độ trễ đóng gói xuống 16 ms.",
            en: "Add a second Origin Packager and Object Storage Mirror behind the gateway while cutting origin packaging latency to 16 ms.",
          },
          tradeOffNote: {
            vi: "Tăng chi phí lưu trữ nhân bản và compute cố định, bù lại tăng gấp đôi băng thông origin khi cache miss.",
            en: "Increases baseline compute and replicated storage cost while doubling uncached origin throughput.",
          },
          addNodes: [
            {
              id: "app-mirror",
              kind: "app_server",
              label: "Origin Mirror Server",
              position: { x: 60, y: 72 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 120,
                processingLatencyMs: 16,
                latencyDistribution: "normal",
                latencyJitterMs: 4,
              },
            },
            {
              id: "obj-mirror",
              kind: "object_storage",
              label: "Object Storage Mirror",
              position: { x: 86, y: 72 },
              config: {
                maxConcurrency: 32,
                maxQueueDepth: 120,
                processingLatencyMs: 24,
                latencyDistribution: "lognormal",
                latencyJitterMs: 6,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            {
              id: "c-gw-mirror",
              sourceId: "gw-stream",
              targetId: "app-mirror",
              baseLatencyMs: 3,
              protocol: "http",
            },
            {
              id: "c-mirror-obj",
              sourceId: "app-mirror",
              targetId: "obj-mirror",
              baseLatencyMs: 4,
              protocol: "http",
            },
          ],
          patchNodes: [
            {
              nodeId: "app-origin",
              configPatch: {
                processingLatencyMs: 16,
                maxConcurrency: 20,
              },
            },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-10-app-conc",
          label: {
            vi: "Concurrency của Origin Server",
            en: "Origin Server Max Concurrency",
          },
          description: {
            vi: "Số slot xử lý đồng thời trên Origin Server chính khi phục vụ cache miss.",
            en: "Concurrent worker slots on the primary Origin Server handling cache misses.",
          },
          controlType: "range",
          targetNodeId: "app-origin",
          configKey: "maxConcurrency",
          defaultValue: 8,
          min: 6,
          max: 32,
          step: 2,
          unit: "slots",
        },
        {
          id: "lever-10-singleflight",
          label: {
            vi: "Bật Singleflight trên Origin Shield",
            en: "Origin Shield Singleflight Coalescing",
          },
          description: {
            vi: "Gộp nhiều request cùng miss một key thành một lượt đọc Origin duy nhất.",
            en: "Coalesce concurrent cache misses for the same segment key into a single origin fetch.",
          },
          controlType: "boolean",
          targetNodeKind: "cache",
          configKey: "singleflightEnabled",
          defaultValue: true,
        },
        {
          id: "lever-10-cache-ttl",
          label: {
            vi: "TTL phân đoạn trên Origin Shield (ms)",
            en: "Origin Shield Segment TTL (ms)",
          },
          description: {
            vi: "Thời gian lưu giữ phân đoạn video trong Origin Shield trước khi hết hạn.",
            en: "Time-to-live for cached video segments in the Origin Shield layer.",
          },
          controlType: "range",
          targetNodeKind: "cache",
          configKey: "ttlMs",
          defaultValue: 12000,
          min: 2000,
          max: 30000,
          step: 2000,
          unit: "ms",
        },
      ],
      criteria: {
        minSettledRequests: 250,
        maxP95LatencyMs: 110,
        maxErrorRate: 0.02,
        minCacheHitRatio: 0.55,
        maxPeakNodeUtilization: 0.75,
        minCompletedRps: 150,
      },
      verifiedSolutions: [
        {
          id: "sol-10-cdn-shield",
          name: {
            vi: "Giải pháp A: CDN Edge Cache + Origin Shield Singleflight + Tăng Origin Concurrency",
            en: "Solution A: Edge CDN + Singleflight Origin Shield + Tuned Origin Concurrency",
          },
          summary: {
            vi: "Chặn >80% lưu lượng đọc tại CDN biên và Origin Shield, giảm áp lực lên Object Storage và đưa p95 xuống ~88 ms.",
            en: "Absorbs >80% of playback traffic across Edge CDN and Singleflight Origin Shield, protecting Object Storage and lowering p95 to ~88 ms.",
          },
          tradeOffAnalysis: {
            vi: "Tối ưu độ trễ biên và giảm mạnh egress từ Object Storage gốc, phù hợp với lưu lượng phân tán toàn cầu dù cần vận hành thêm CDN purge.",
            en: "Delivers the lowest edge latency and minimal origin egress, ideal for global audiences while requiring explicit CDN invalidation workflows.",
          },
          activeModuleIds: ["mod-cdn-edge", "mod-origin-shield"],
          leverValues: {
            "lever-10-app-conc": 20,
            "lever-10-singleflight": true,
            "lever-10-cache-ttl": 14000,
          },
        },
        {
          id: "sol-10-shield-mirror",
          name: {
            vi: "Giải pháp B: Origin Shield + Cụm Origin Song song & Object Mirror",
            en: "Solution B: Origin Shield + Scaled Origin Cluster & Object Mirror",
          },
          summary: {
            vi: "Không dùng CDN ngoài mà kết hợp Origin Shield Singleflight với nhân đôi cụm Origin Server + Object Storage Mirror.",
            en: "Forgoes external CDN by pairing a Singleflight Origin Shield with horizontally scaled Origin servers and an Object Storage Mirror.",
          },
          tradeOffAnalysis: {
            vi: "Tránh phụ thuộc nhà cung cấp CDN thứ ba và tăng gấp đôi băng thông miss về storage, nhưng chi phí nhân bản storage/compute nội bộ cao hơn.",
            en: "Avoids third-party CDN lock-in and doubles origin miss throughput, at higher internal compute and storage replication cost.",
          },
          activeModuleIds: ["mod-origin-shield", "mod-origin-scale-mirror"],
          leverValues: {
            "lever-10-app-conc": 20,
            "lever-10-singleflight": true,
            "lever-10-cache-ttl": 14000,
          },
        },
      ],
      tradeOffReflection: {
        vi: "So sánh hai hướng: Giải pháp A ưu tiên hấp thụ đọc gần người dùng qua CDN biên (chi phí egress biên thấp hơn, ít bản sao storage); Giải pháp B đầu tư mở rộng Origin và nhân bản Object Storage nội bộ để giảm phụ thuộc CDN ngoài.",
        en: "Compare both patterns: Solution A pushes reads to edge CDN PoPs (minimizing origin hits and storage duplication), whereas Solution B scales origin compute and object mirrors internally to retain full traffic control without external CDN dependencies.",
      },
    },
    quiz: [
      {
        id: "q-10-1",
        conceptTag: "cdn-origin-shield",
        question: {
          vi: "Vai trò chính của Origin Shield nằm giữa các CDN Edge PoP và Object Storage là gì?",
          en: "What is the primary role of an Origin Shield positioned between CDN Edge PoPs and Object Storage?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Thay thế hoàn toàn quá trình transcoding video thành HLS/DASH.",
              en: "To replace video transcoding into HLS/DASH segments entirely.",
            },
            whyWrong: {
              vi: "Origin Shield chỉ là tầng cache trung gian chứ không thực hiện mã hóa đa độ phân giải.",
              en: "Origin Shield is an intermediate caching layer and does not perform ABR media encoding.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Gom các cache miss từ nhiều PoP biên về một tầng đệm tập trung để bảo vệ Origin khỏi bão truy cập.",
              en: "To collapse cache misses from multiple edge PoPs into one shared cache tier, shielding Origin Storage.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Lưu trữ vĩnh viễn video gốc thay thế cho Object Storage.",
              en: "To serve as durable permanent storage replacing Object Storage.",
            },
            whyWrong: {
              vi: "Cache trong Origin Shield là tạm thời (ephemeral/LRU) và có thể bị evict bất kỳ lúc nào.",
              en: "Origin Shield storage is ephemeral and subject to TTL/LRU eviction, not durable master storage.",
            },
          },
        ],
        correctOptionId: "b",
        explanation: {
          vi: "Khi nhiều PoP biên đồng loạt bị cache miss cùng một phân đoạn, Origin Shield gom tất cả yêu cầu đó lại (đặc biệt khi kết hợp Singleflight) để chỉ gửi một lượt đọc về Origin Object Storage.",
          en: "When multiple regional edge PoPs miss the same segment simultaneously, Origin Shield consolidates those misses (especially with Singleflight) so Origin Object Storage handles only a single fetch.",
        },
      },
      {
        id: "q-10-2",
        conceptTag: "singleflight",
        question: {
          vi: "Tại sao bật Singleflight (request coalescing) trên Origin Shield lại quan trọng khi video vừa công chiếu?",
          en: "Why is enabling Singleflight (request coalescing) on the Origin Shield critical during a video premiere?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Nó nén dung lượng tệp .ts nhỏ đi một nửa bằng thuật toán lossless.",
              en: "It losslessly compresses .ts segments to half their original byte size.",
            },
            whyWrong: {
              vi: "Singleflight gộp các yêu cầu mạng trùng khóa chứ không nén dữ liệu media.",
              en: "Singleflight deduplicates concurrent network fetches rather than compressing media payloads.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Nó gộp hàng trăm miss đồng thời trên cùng key lạnh/hết hạn thành một truy vấn duy nhất tới Origin.",
              en: "It merges hundreds of concurrent misses on the same cold or expired key into a single origin fetch.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Nó tự động chuyển đổi giao thức TCP sang UDP QUIC cho người dùng.",
              en: "It automatically upgrades client TCP connections to UDP QUIC.",
            },
            whyWrong: {
              vi: "Singleflight là cơ chế điều phối cache, không liên quan đến tầng giao vận QUIC.",
              en: "Singleflight is a cache miss-coalescing pattern, unrelated to transport protocol negotiation.",
            },
          },
        ],
        correctOptionId: "b",
        explanation: {
          vi: "Singleflight ngăn chặn hiệu ứng thundering herd (cache stampede) bằng cách giữ các request trùng key chờ kết quả từ request đầu tiên (leader) đang kéo từ Origin.",
          en: "Singleflight prevents cache stampedes by holding concurrent duplicate miss requests until the first leader request populates the cache from origin.",
        },
      },
      {
        id: "q-10-3",
        conceptTag: "multipart-upload",
        question: {
          vi: "Tại sao nên cấp Pre-signed URL cho Client tải chunk trực tiếp lên Object Storage thay vì đẩy toàn bộ byte qua App Server?",
          en: "Why should clients receive pre-signed URLs to upload chunks directly to Object Storage instead of proxying all bytes through App Servers?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Để tránh nghẽn băng thông, bộ nhớ đệm và pool kết nối trên tầng App Server khi nhiều creator tải file nhiều GB.",
              en: "To avoid saturating App Server network bandwidth, memory buffers, and connection pools during multi-GB uploads.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì Object Storage không hỗ trợ xác thực JWT qua App Server.",
              en: "Because Object Storage forbids App Servers from validating creator JWT tokens.",
            },
            whyWrong: {
              vi: "App Server vẫn xác thực JWT trước khi ký và cấp pre-signed URL giới hạn quyền/thời gian.",
              en: "App Servers still authenticate JWTs prior to issuing short-lived, scoped pre-signed upload URLs.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Vì Pre-signed URL tự động thực hiện transcoding ngay trên trình duyệt người dùng.",
              en: "Because pre-signed URLs execute ABR transcoding directly inside the user's browser.",
            },
            whyWrong: {
              vi: "Transcoding vẫn chạy bất đồng bộ ở cụm Worker phía server sau khi upload hoàn tất.",
              en: "Transcoding runs asynchronously on backend worker clusters after upload completion.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Đưa dữ liệu nhị phân khổng lồ đi thẳng từ client tới Object Storage giúp tầng App Server giữ trạng thái nhẹ (control plane), chỉ xử lý metadata và tạo DAG job.",
          en: "Routing multi-gigabyte media bytes directly from client to Object Storage keeps the App tier focused on lightweight control-plane metadata and DAG orchestration.",
        },
      },
      {
        id: "q-10-4",
        conceptTag: "abr-gop-transcoding",
        question: {
          vi: "Lợi ích của việc cắt video theo biên GOP (Group of Pictures) trước khi đẩy vào hàng đợi Transcode DAG là gì?",
          en: "What is the main advantage of splitting a source video at GOP (Group of Pictures) boundaries before enqueueing Transcode DAG jobs?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Cho phép hàng chục Worker mã hóa song song nhiều đoạn cùng lúc, rút ngắn thời gian chờ video sẵn sàng phát.",
              en: "Enables dozens of Workers to encode independent segments in parallel, drastically reducing time-to-publish.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Loại bỏ hoàn toàn nhu cầu lưu trữ manifest .m3u8.",
              en: "Eliminates the need to generate HLS .m3u8 manifest files.",
            },
            whyWrong: {
              vi: "Hệ thống vẫn cần tổng hợp danh sách phân đoạn vào manifest HLS/DASH sau khi các GOP hoàn tất.",
              en: "An assembler step still generates the HLS/DASH manifests once all GOP tasks finish.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Biến mọi video thành một tệp MP4 đơn duy nhất không cần phân đoạn.",
              en: "Merges all bitrates into a single progressive MP4 file without segments.",
            },
            whyWrong: {
              vi: "ABR streaming dựa trên các phân đoạn nhỏ độc lập theo từng mức bitrate.",
              en: "Adaptive Bitrate streaming relies on discrete time-aligned segments per bitrate.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Mỗi GOP bắt đầu bằng một I-frame độc lập nên có thể giải mã/mã hóa song song trên nhiều worker rồi ghép lại thành các segment HLS/DASH căn chỉnh thời gian chuẩn xác.",
          en: "Because each GOP begins with an independent keyframe (I-frame), workers can encode chunks concurrently and align segment boundaries cleanly across ABR bitrates.",
        },
      },
      {
        id: "q-10-5",
        conceptTag: "abr-playback",
        question: {
          vi: "Vì sao trình phát HLS/DASH có thể chuyển mượt từ 1080p xuống 480p khi mạng người dùng yếu đột ngột?",
          en: "How does an HLS/DASH player switch smoothly from 1080p down to 480p when a viewer's bandwidth suddenly drops?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Origin Server tự động sửa nội dung tệp đang tải dở bằng kết nối WebSocket.",
              en: "The Origin Server mutates the in-flight TCP byte stream over WebSockets.",
            },
            whyWrong: {
              vi: "Giao thức ABR chạy qua các yêu cầu HTTP GET độc lập do trình phát chủ động chọn.",
              en: "ABR relies on client-driven HTTP GET requests for discrete segment URLs.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Các bậc bitrate được chia theo cùng ranh giới thời gian và I-frame, nên ở segment kế tiếp trình phát chỉ cần xin URL của bậc thấp hơn.",
              en: "All bitrate renditions share aligned segment durations and keyframes, so the player simply fetches the next time-aligned segment from the 480p playlist.",
            },
          },
          {
            id: "c",
            text: {
              vi: "CDN tự động giảm độ phân giải video theo thời gian thực ngay tại PoP.",
              en: "CDN edge PoPs transcode video down to 480p on the fly per packet.",
            },
            whyWrong: {
              vi: "CDN chỉ phục vụ sẵn các bậc đã được transcode từ trước chứ không chạy encoder nặng theo từng người xem.",
              en: "Edge PoPs serve pre-encoded ABR segments rather than running heavy per-viewer transcoders.",
            },
          },
        ],
        correctOptionId: "b",
        explanation: {
          vi: "Nhờ các phân đoạn (ví dụ 4 giây) ở mọi độ phân giải đều bắt đầu tại đúng mốc thời gian và keyframe khớp nhau, client có thể đổi playlist sang 480p ở ranh giới segment kế tiếp mà không bị gián đoạn khung hình.",
          en: "Aligned segment timestamps and IDR keyframes across every ABR rendition allow the player to pick the next segment from a lower-bitrate playlist without decoding glitches.",
        },
      },
    ],
    references: [
      {
        id: "ref-10-hls-rfc",
        title: "RFC 8216: HTTP Live Streaming (HLS)",
        source: "IETF",
        url: "https://datatracker.ietf.org/doc/html/rfc8216",
        kind: "rfc",
        note: {
          vi: "Đặc tả chuẩn giao thức playlist .m3u8 và phân đoạn media thích ứng theo băng thông.",
          en: "Official specification for HTTP Live Streaming playlists and adaptive bitrate media segments.",
        },
      },
      {
        id: "ref-10-dash-spec",
        title: "MPEG-DASH (ISO/IEC 23009-1) Overview",
        source: "MPEG / DASH-IF",
        url: "https://dashif.org/guidelines/",
        kind: "spec",
        note: {
          vi: "Chuẩn quốc tế về truyền phát thích ứng động qua HTTP (MPD manifests & CMAF segments).",
          en: "Industry implementation guidelines for Dynamic Adaptive Streaming over HTTP (DASH) and CMAF.",
        },
      },
      {
        id: "ref-10-s3-perf",
        title: "Best Practices Design Patterns: Optimizing Amazon S3 Performance",
        source: "AWS Documentation",
        url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html",
        kind: "documentation",
        note: {
          vi: "Hướng dẫn thiết kế phân mảnh multipart upload, prefix partitioning và kết hợp CDN/caching trước Object Storage.",
          en: "Reference patterns for multipart uploads, parallel byte-range fetches, and CDN caching ahead of object storage.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Mô phỏng xem mỗi yêu cầu như một lượt tải phân đoạn hoặc manifest đại diện với phân phối độ trễ chuẩn hóa, không mô phỏng dung lượng payload tính bằng megabyte từng gói TCP.",
          en: "Requests represent normalized segment/manifest fetches with modeled latency distributions rather than byte-level TCP windowing or megabyte stream transfers.",
        },
        {
          vi: "CDN Edge và Origin Shield được mô hình hóa như các lớp cache xác định theo dung lượng key space và TTL thay vì cụm PoP phân tán địa lý thực.",
          en: "Edge CDN and Origin Shield are modeled as deterministic LRU/TTL cache layers over a modeled segment key space rather than geo-distributed PoP meshes.",
        },
        {
          vi: "Tốc độ transcoding được tách ra khỏi luồng phát đọc trong thử thách để cô lập bài toán bảo vệ Origin Storage khi viral spike.",
          en: "Transcoding jobs are decoupled from the challenge's read-burst simulation to isolate Origin Storage protection under viral playback spikes.",
        },
      ],
      limitations: [
        {
          vi: "Không mô phỏng bộ đệm phát phía client (player buffer seconds), thuật toán chọn bitrate ABR (BOLA/BBA) hay chi phí khởi tạo DRM license.",
          en: "Does not simulate client-side playback buffer fullness, ABR bitrate selection algorithms (e.g., BOLA), or DRM license exchange latency.",
        },
        {
          vi: "Chi phí hàng tháng hiển thị dựa trên công thức giáo dục của SystemVerse, không phải bảng giá egress theo GB của các nhà cung cấp CDN thương mại.",
          en: "Monthly cost outputs rely on SystemVerse's educational unit formula rather than commercial per-GB CDN egress pricing.",
        },
        {
          vi: "Không mô phỏng lỗi checksum một mảnh multipart hay quá trình tái ghép manifest HLS sau transcoding thất bại cục bộ.",
          en: "Omits per-part ETag checksum verification failures and partial GOP manifest re-assembly edge cases.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ mục đích giáo dục trên SystemVerse; KHÔNG phải là tài liệu mô tả hay khẳng định về kiến trúc nội bộ thực tế của YouTube, Netflix, TikTok hay bất kỳ công ty cụ thể nào.",
        en: "This is an educational reference architecture created for SystemVerse learning simulations and is NOT a claim about the internal production implementation of YouTube, Netflix, TikTok, or any named company.",
      },
    },
  },

  // =========================================================================
  // CASE STUDY 11: Payment Processing System
  // =========================================================================
  {
    schemaVersion: 1,
    id: "cs-11-payment-processing-system",
    number: 11,
    slug: "payment-processing-system",
    category: "commerce-fintech",
    difficulty: "advanced",
    estimatedMinutes: 50,
    title: {
      vi: "Hệ thống Xử lý Thanh toán (Payment Processing)",
      en: "Payment Processing System",
    },
    subtitle: {
      vi: "Sổ cái kép (double-entry), khóa lũy đẳng, Outbox và ngắt mạch cổng thanh toán.",
      en: "Double-entry ledger, idempotency keys, transactional outbox, and PSP circuit breakers.",
    },
    summary: {
      vi: "Thiết kế hệ thống thanh toán có tính nhất quán tài chính cao với Sổ cái kép (Double-entry Ledger), khóa Idempotency chống trừ tiền kép khi retry qua mạng lỗi, Transactional Outbox và Circuit Breaker bảo vệ trước cổng thanh toán ngoài (PSP) không ổn định.",
      en: "Architect a financially consistent payment system featuring a Double-Entry Ledger, Idempotency Keys to eliminate duplicate charges during retries, Transactional Outbox eventing, and Circuit Breakers guarding flaky external Payment Service Providers (PSPs).",
    },
    tags: ["payments", "idempotency", "ledger", "circuit-breaker"],
    relatedLessonSlugs: [
      "idempotency",
      "acid-transactions",
      "saga-pattern",
      "transactional-outbox-pattern",
      "circuit-breaker",
    ],
    defaultSeed: 1111,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "poisson",
      rps: 60,
      requestTimeoutMs: 5000,
    },
    problemStatement: {
      vi: "Trong hệ thống thanh toán thương mại, một giao dịch thu tiền phải giao tiếp qua mạng với Payment Service Provider (PSP) bên thứ ba — vốn có thể gặp lỗi chập chờn hoặc mất gói tin phản hồi (ACK loss) sau khi đã trừ tiền thẻ khách hàng. Nếu dịch vụ thanh toán thực hiện retry mù quáng với fixed backoff và không có khóa Idempotency, khách hàng sẽ bị trừ tiền nhiều lần (duplicate side effects). Đồng thời, sổ cái kế toán (Ledger) phải đảm bảo bất biến tổng Nợ = Có trong giao dịch ACID và đồng bộ trạng thái tới hệ thống đơn hàng mà không mất sự kiện.",
      en: "A payment service must call external Payment Service Providers (PSPs) over unreliable networks where timeouts or response losses can occur after the PSP has already captured the card. Blind retries with fixed backoff and missing idempotency keys cause catastrophic duplicate charges. Meanwhile, the internal accounting ledger must preserve strict ACID double-entry invariants (debits equal credits) and reliably emit payment outcome events to downstream order services without dual-write inconsistencies.",
    },
    functionalRequirements: [
      {
        vi: "Tiếp nhận yêu cầu thanh toán (`pay-in`) kèm `Idempotency-Key` duy nhất theo từng đơn hàng/lần thanh toán để đảm bảo chạy lại trả về đúng kết quả cũ.",
        en: "Accept payment execution requests with client-supplied `Idempotency-Key` headers so retries return cached outcomes without duplicate PSP captures.",
      },
      {
        vi: "Ghi nhận bút toán Sổ cái kép (Double-entry Ledger) bất biến: mỗi giao dịch tạo cặp dòng Debit và Credit cân bằng bằng 0 trong transaction ACID.",
        en: "Persist immutable Double-Entry Ledger entries inside ACID transactions ensuring every debit entry balances its corresponding credit entry.",
      },
      {
        vi: "Tích hợp cổng thanh toán ngoài (PSP) có cơ chế Retry an toàn (Exponential Backoff + Jitter) và Circuit Breaker ngắt nhanh khi PSP suy giảm.",
        en: "Integrate external PSP gateways with safe Exponential-Jitter Retries and Circuit Breakers to fail fast during sustained PSP outages.",
      },
      {
        vi: "Phát sự kiện kết quả thanh toán (PaymentSucceeded/Failed) sang hệ thống đơn hàng thông qua mẫu Transactional Outbox.",
        en: "Publish reliable payment outcome events (PaymentSucceeded/Failed) to downstream fulfillment services via the Transactional Outbox pattern.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Không chấp nhận tác dụng phụ trùng lặp: `duplicateSideEffects == 0` ngay cả khi PSP có xác suất lỗi phản hồi 25%.",
        en: "Zero duplicate side effects (`duplicateSideEffects == 0`) even under 25% transient PSP failure/timeout rates.",
      },
      {
        vi: "Tính nhất quán mạnh (Strong Consistency / Serializable hoặc Repeatable Read + Row Lock) trên tài khoản sổ cái; tuyệt đối không mất bản ghi tiền.",
        en: "Strong ACID consistency on ledger balances with zero lost financial records or double-write divergence.",
      },
      {
        vi: "Độ trễ p95 xử lý giao dịch thanh toán <= 205 ms dưới tải giao dịch chuẩn và có chiến lược graceful degradation khi PSP chập chờn.",
        en: "Checkout payment p95 latency <= 205 ms under normal load with bounded failure propagation during PSP instability.",
      },
      {
        vi: "Kiểm toán được toàn bộ lịch sử thay đổi trạng thái (append-only ledger + audit trail).",
        en: "Full auditability via append-only ledger rows and monotonic payment state machine transitions.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-11-tps",
        metric: {
          vi: "Lưu lượng giao dịch thanh toán (TPS)",
          en: "Payment Transaction Rate (TPS)",
        },
        value: "500 TPS average / 2,000 TPS peak",
        rationale: {
          vi: "Quy mô sàn thương mại điện tử lớn giờ cao điểm; thấp hơn nhiều so với tải đọc trang chủ nhưng đòi hỏi độ tin cậy tuyệt đối.",
          en: "Large e-commerce checkout throughput; far lower than read traffic but demands strict correctness and zero duplicate charges.",
        },
      },
      {
        id: "ta-11-psp-fail",
        metric: {
          vi: "Tỷ lệ lỗi nhất thời từ PSP bên ngoài",
          en: "Transient External PSP Failure / Timeout Rate",
        },
        value: "1–5% normal / up to 25% degraded window",
        rationale: {
          vi: "Cổng ngân hàng và mạng thẻ quốc tế thường xuyên phát sinh độ trễ đuôi hoặc mất gói phản hồi.",
          en: "Card networks and banking gateways periodically suffer transient 5xx responses and dropped acknowledgments.",
        },
      },
      {
        id: "ta-11-ledger-ratio",
        metric: {
          vi: "Tỷ lệ ghi/đọc trên Ledger DB",
          en: "Ledger Write-to-Read Ratio",
        },
        value: "80% writes / 20% reads",
        rationale: {
          vi: "Mỗi giao dịch thành công ghi thêm bản ghi Payment, 2 dòng Ledger (Debit/Credit) và 1 bản ghi Outbox.",
          en: "Each payment inserts a payment state transition, two append-only ledger rows, and an outbox event row.",
        },
      },
      {
        id: "ta-11-retention",
        metric: {
          vi: "Thời gian lưu giữ dữ liệu kiểm toán",
          en: "Financial Audit Retention",
        },
        value: "7–10 years (compliance)",
        rationale: {
          vi: "Quy định kế toán và PCI-DSS yêu cầu lưu lịch sử giao dịch bất biến dài hạn.",
          en: "Regulatory accounting and PCI-DSS obligations mandate multi-year immutable transaction retention.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "ce-11-qps",
        category: "qps",
        label: {
          vi: "Tải ghi SQL Transaction mỗi giây",
          en: "Peak SQL Transaction Rate",
        },
        formula: "2,000 TPS × (1 idempotency check + 1 payment + 2 ledger + 1 outbox)",
        result: "~10,000 SQL operations/sec",
        note: {
          vi: "Cần shard theo `merchant_id` hoặc `account_id` khi vượt quá ngưỡng IOPS một node SQL.",
          en: "Partition or shard ledger tables by account/merchant key once single-node write IOPS approaches ceiling.",
        },
      },
      {
        id: "ce-11-storage",
        category: "storage",
        label: {
          vi: "Tăng trưởng dung lượng Sổ cái hàng năm",
          en: "Annual Ledger Storage Growth",
        },
        formula: "500 TPS × 86,400s × 365 × ~1.5 KB per double-entry tx",
        result: "~23.6 TB / year",
        note: {
          vi: "Dữ liệu bảng nóng giữ trên SSD NVMe; phân vùng theo tháng để archive các kỳ đã quyết toán.",
          en: "Time-partition ledger tables monthly so settled periods move cleanly to encrypted archival tiers.",
        },
      },
      {
        id: "ce-11-memory",
        category: "memory",
        label: {
          vi: "Bộ nhớ khóa Idempotency hoạt động (24h TTL)",
          en: "Active Idempotency Key Store (24h Window)",
        },
        formula: "43.2M tx/day × 512 bytes (key + response hash)",
        result: "~22 GB RAM",
        note: {
          vi: "Khóa gần nhất nằm trên Redis/DB index; khóa >24h hết hạn hoặc rơi về kiểm tra ràng buộc UNIQUE trên DB.",
          en: "Hot keys sit in Redis or indexed DB table with 24h TTL backed by a permanent DB UNIQUE constraint.",
        },
      },
      {
        id: "ce-11-compute",
        category: "compute",
        label: {
          vi: "Pool kết nối giữ chờ PSP (Blocking I/O)",
          en: "Outbound PSP Worker Concurrency",
        },
        formula: "2,000 TPS × 0.08s avg PSP RTT",
        result: "~160–320 concurrent outbound slots",
        note: {
          vi: "Phải giới hạn bulkhead và không giữ lock row DB trong lúc đang gọi mạng ra PSP.",
          en: "Never hold SQL row locks while awaiting external PSP HTTP calls; isolate pools via bulkheads.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-11-execute",
        method: "POST",
        path: "/v1/payments",
        summary: {
          vi: "Thực thi thanh toán cho đơn hàng với khóa Idempotency bắt buộc.",
          en: "Create and execute a payment intent protected by a mandatory Idempotency-Key header.",
        },
        requestSummary:
          "Header: Idempotency-Key: uuid-v4 | Body: { orderId, amountCents, currency, paymentMethodToken }",
        responseSummary:
          "200/201 { paymentId, status: 'CAPTURED' | 'PENDING' | 'FAILED', pspRef }",
        idempotencyOrAuthNote: {
          vi: "Kiểm tra Idempotency Key trước khi gọi PSP; nếu khóa đang IN_PROGRESS trả 409/Retry-After, nếu COMPLETED trả lại payload cũ.",
          en: "Checks Idempotency Key prior to PSP dispatch; returns 409 if IN_PROGRESS or replays stored response if COMPLETED.",
        },
      },
      {
        id: "api-11-refund",
        method: "POST",
        path: "/v1/payments/{paymentId}/refunds",
        summary: {
          vi: "Hoàn tiền một phần hoặc toàn bộ bằng cách ghi bút toán đối ứng mới (không sửa/xóa sổ cái cũ).",
          en: "Issue a partial or full refund by appending compensating ledger entries without mutating historical rows.",
        },
        requestSummary:
          "Header: Idempotency-Key: uuid-v4 | Body: { amountCents, reason }",
        responseSummary: "201 Created { refundId, paymentId, status: 'REFUNDED' }",
        idempotencyOrAuthNote: {
          vi: "Kiểm tra tổng tiền đã hoàn <= số tiền đã thu trong transaction có khóa hàng (pessimistic lock) theo paymentId.",
          en: "Enforces cumulative refunded amount <= captured amount using a row-locked SQL transaction on paymentId.",
        },
      },
      {
        id: "api-11-ledger",
        method: "GET",
        path: "/v1/accounts/{accountId}/ledger",
        summary: {
          vi: "Tra cứu lịch sử bút toán và số dư khả dụng của tài khoản người bán/nền tảng.",
          en: "Query paginated double-entry ledger entries and settled balance for a merchant or platform account.",
        },
        requestSummary: "Query: ?cursor=...&limit=50",
        responseSummary: "200 OK { availableCents, pendingCents, entries: [...] }",
        idempotencyOrAuthNote: {
          vi: "Xác thực RBAC theo merchantId; đọc từ bản sao nhất quán hoặc ledger snapshot.",
          en: "Scoped by merchant RBAC; reads from consistent ledger views or cached settled checkpoints.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-11-payments",
        name: "payments",
        storageEngine: "PostgreSQL (ACID Primary)",
        partitionOrIndexKey: "PRIMARY KEY (payment_id), UNIQUE (merchant_id, idempotency_key)",
        fields: [
          { name: "payment_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "idempotency_key", type: "VARCHAR(128)", constraint: "NOT NULL, UNIQUE" },
          { name: "amount_cents", type: "BIGINT", constraint: "NOT NULL CHECK (amount_cents > 0)" },
          { name: "status", type: "ENUM('INIT','PROCESSING','CAPTURED','FAILED')", constraint: "NOT NULL" },
          { name: "psp_tx_id", type: "VARCHAR(128)", constraint: "NULLABLE" },
        ],
        accessPattern: {
          vi: "Chèn bằng UNIQUE (merchant_id, idempotency_key) để chặn race condition ở mức cơ sở dữ liệu.",
          en: "Inserted with a composite UNIQUE constraint on (merchant_id, idempotency_key) to prevent concurrent duplicate execution.",
        },
      },
      {
        id: "dm-11-ledger-entries",
        name: "ledger_entries",
        storageEngine: "PostgreSQL (Append-Only)",
        partitionOrIndexKey: "PRIMARY KEY (entry_id), INDEX (account_id, created_at DESC)",
        fields: [
          { name: "entry_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "tx_group_id", type: "UUID", constraint: "NOT NULL, INDEX" },
          { name: "account_id", type: "UUID", constraint: "NOT NULL" },
          { name: "direction", type: "ENUM('DEBIT','CREDIT')", constraint: "NOT NULL" },
          { name: "amount_cents", type: "BIGINT", constraint: "NOT NULL CHECK (amount_cents > 0)" },
        ],
        accessPattern: {
          vi: "Chỉ thêm mới (append-only); mỗi `tx_group_id` có tổng DEBIT == tổng CREDIT.",
          en: "Strictly append-only; every `tx_group_id` enforces SUM(DEBIT) == SUM(CREDIT) within the committing ACID transaction.",
        },
      },
      {
        id: "dm-11-outbox",
        name: "outbox_events",
        storageEngine: "PostgreSQL + CDC/Poller Relay",
        partitionOrIndexKey: "PRIMARY KEY (event_id), INDEX (published_at, created_at)",
        fields: [
          { name: "event_id", type: "UUID", constraint: "PRIMARY KEY" },
          { name: "aggregate_id", type: "UUID", constraint: "NOT NULL" },
          { name: "event_type", type: "VARCHAR(64)", constraint: "NOT NULL" },
          { name: "payload_json", type: "JSONB", constraint: "NOT NULL" },
          { name: "published_at", type: "TIMESTAMPTZ", constraint: "NULLABLE" },
        ],
        accessPattern: {
          vi: "Ghi cùng transaction với `payments` & `ledger_entries`; Relay Worker đọc và đẩy sang Message Broker.",
          en: "Written atomically alongside `payments` and `ledger_entries`; polled or tailed via CDC by the relay into the message broker.",
        },
      },
    ],
    baselineArchitecture: {
      id: "var-11-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Cơ sở: Retry mù quáng không Idempotency",
        en: "Baseline: Non-Idempotent Retries & Unprotected PSP",
      },
      summary: {
        vi: "Dịch vụ thanh toán bật retry cố định 2 lần khi PSP lỗi 25%, nhưng thiếu Idempotency Key và Circuit Breaker.",
        en: "Payment Service retries failed PSP calls with fixed backoff up to 2 times, but lacks Idempotency Keys and a Circuit Breaker.",
      },
      architecturalHighlights: [
        {
          vi: "Khi PSP mất gói phản hồi sau khi trừ tiền, lượt retry của Payment Service tạo ra tác dụng phụ trùng lặp (trừ tiền hai lần).",
          en: "When the PSP drops an ACK after capturing funds, Payment Service retries trigger duplicate side effects (double charges).",
        },
        {
          vi: "Fixed backoff không có jitter và không có Circuit Breaker làm dồn ứ hàng đợi khi PSP chập chờn.",
          en: "Fixed-delay retries without jitter or circuit breaking amplify tail latency and queue pressure against the degraded PSP.",
        },
      ],
      tradeOffSummary: {
        vi: "Luồng gọi thẳng dễ viết lúc đầu nhưng vi phạm nghiêm trọng tính đúng đắn tài chính ngay khi mạng hoặc PSP phát sinh lỗi tạm thời.",
        en: "Straightforward synchronous flow to prototype, but violates financial correctness immediately under transient network or PSP failures.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs11-baseline",
        nodes: [
          {
            id: "client-checkout",
            kind: "client",
            label: "Checkout Clients",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 60,
              requestTimeoutMs: 5000,
            },
          },
          {
            id: "lb-payment",
            kind: "load_balancer",
            label: "Payment LB",
            position: { x: 30, y: 50 },
            config: {
              strategy: "round_robin",
            },
          },
          {
            id: "app-payment",
            kind: "app_server",
            label: "Payment Service",
            position: { x: 52, y: 50 },
            config: {
              maxConcurrency: 16,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              retryEnabled: true,
              retryMaxRetries: 2,
              retryBaseDelayMs: 30,
              retryBackoff: "fixed",
              idempotencyEnabled: false,
            },
          },
          {
            id: "psp-ext",
            kind: "external_service",
            label: "External PSP API",
            position: { x: 74, y: 50 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 80,
              processingLatencyMs: 35,
              latencyDistribution: "normal",
              latencyJitterMs: 8,
              failureProbability: 0.25,
              isTerminal: false,
            },
          },
          {
            id: "db-ledger",
            kind: "sql_database",
            label: "Ledger SQL DB",
            position: { x: 90, y: 50 },
            config: {
              maxConcurrency: 12,
              connectionPoolSize: 12,
              maxQueueDepth: 100,
              processingLatencyMs: 12,
              writeRatio: 0.8,
              writeLatencyMs: 20,
            },
          },
        ],
        connections: [
          {
            id: "c-11b-1",
            sourceId: "client-checkout",
            targetId: "lb-payment",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-11b-2",
            sourceId: "lb-payment",
            targetId: "app-payment",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-11b-3",
            sourceId: "app-payment",
            targetId: "psp-ext",
            baseLatencyMs: 8,
            protocol: "http",
          },
          {
            id: "c-11b-4",
            sourceId: "psp-ext",
            targetId: "db-ledger",
            baseLatencyMs: 4,
            protocol: "sql",
          },
        ],
      },
    },
    scaledArchitecture: {
      id: "var-11-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Chuẩn: Idempotency + Exponential Jitter + Circuit Breaker + Ledger Pool",
        en: "Scaled: Idempotent Payment Service + Exponential-Jitter Retry + Circuit Breaker",
      },
      summary: {
        vi: "Bật Idempotency Key trên Payment Service để triệt tiêu trừ tiền kép, dùng Exponential Backoff + Jitter, chèn Circuit Breaker trước PSP và nới connection pool cho Ledger DB.",
        en: "Enables Idempotency Keys on the Payment Service to guarantee zero duplicate charges, pairs Exponential-Jitter retries with a PSP Circuit Breaker, and tunes the Ledger SQL pool.",
      },
      architecturalHighlights: [
        {
          vi: "`idempotencyEnabled: true` bảo đảm mọi lượt retry sau mất ACK đều phát lại kết quả đã lưu (`idempotencyHits > 0`, `duplicateSideEffects == 0`).",
          en: "`idempotencyEnabled: true` replays cached outcomes across retries (`idempotencyHits > 0`, `duplicateSideEffects == 0`).",
        },
        {
          vi: "Circuit Breaker cô lập khi PSP sập kéo dài, tránh làm kẹt thread pool của toàn bộ hệ thống thanh toán.",
          en: "Circuit Breaker isolates sustained PSP outages before retry backlogs exhaust upstream payment worker pools.",
        },
        {
          vi: "Exponential Backoff + Full Jitter giãn đều thời điểm thử lại, giảm áp lực đồng thời lên PSP và Ledger DB.",
          en: "Exponential Backoff with Full Jitter desynchronizes retry storms against both the PSP and Ledger SQL.",
        },
      ],
      tradeOffSummary: {
        vi: "Giữ mô hình phản hồi đồng bộ nhanh gọn cho checkout với độ an toàn tài chính tuyệt đối, nhưng cần quản lý vòng đời lưu trữ khóa Idempotency (24h) và xử lý trạng thái PENDING khi Circuit Breaker mở.",
        en: "Preserves low-latency synchronous checkout UX with strict financial safety, while requiring 24h idempotency key lifecycle management and fallback handling when the circuit breaker opens.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs11-scaled",
        nodes: [
          {
            id: "client-checkout",
            kind: "client",
            label: "Checkout Clients",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 60,
              requestTimeoutMs: 5000,
            },
          },
          {
            id: "lb-payment",
            kind: "load_balancer",
            label: "Payment LB",
            position: { x: 26, y: 50 },
            config: {
              strategy: "least_connections",
            },
          },
          {
            id: "app-payment",
            kind: "app_server",
            label: "Idempotent Payment Service",
            position: { x: 46, y: 50 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 140,
              processingLatencyMs: 14,
              retryEnabled: true,
              retryMaxRetries: 2,
              retryBaseDelayMs: 25,
              retryBackoff: "exponential_jitter",
              idempotencyEnabled: true,
            },
          },
          {
            id: "cb-psp",
            kind: "circuit_breaker",
            label: "PSP Circuit Breaker",
            position: { x: 63, y: 50 },
            config: {
              circuitBreakerEnabled: true,
              cbFailureThreshold: 8,
              cbOpenDurationMs: 1200,
              cbHalfOpenSuccessThreshold: 2,
            },
          },
          {
            id: "psp-ext",
            kind: "external_service",
            label: "External PSP API",
            position: { x: 78, y: 50 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 80,
              processingLatencyMs: 35,
              latencyDistribution: "normal",
              latencyJitterMs: 8,
              failureProbability: 0.25,
              isTerminal: false,
            },
          },
          {
            id: "db-ledger",
            kind: "sql_database",
            label: "Ledger SQL DB",
            position: { x: 92, y: 50 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              maxQueueDepth: 120,
              processingLatencyMs: 12,
              writeRatio: 0.8,
              writeLatencyMs: 20,
            },
          },
        ],
        connections: [
          {
            id: "c-11s-1",
            sourceId: "client-checkout",
            targetId: "lb-payment",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-11s-2",
            sourceId: "lb-payment",
            targetId: "app-payment",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-11s-3",
            sourceId: "app-payment",
            targetId: "cb-psp",
            baseLatencyMs: 2,
            protocol: "http",
          },
          {
            id: "c-11s-4",
            sourceId: "cb-psp",
            targetId: "psp-ext",
            baseLatencyMs: 6,
            protocol: "http",
          },
          {
            id: "c-11s-5",
            sourceId: "psp-ext",
            targetId: "db-ledger",
            baseLatencyMs: 4,
            protocol: "sql",
          },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "var-11-alt-async-outbox",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Async Outbox Queue + Worker Tiêu thụ (At-Least-Once)",
          en: "Alternative: Async Transactional Outbox Queue + Payment Workers",
        },
        summary: {
          vi: "Tách bước gọi PSP ra khỏi kết nối đồng bộ bằng Message Broker có Dead Letter Queue (DLQ) và Worker pool kết hợp khóa Idempotency.",
          en: "Decouples external PSP calls using an Outbox Message Broker with DLQ protection and dedicated Payment Workers backed by Idempotency Keys.",
        },
        architecturalHighlights: [
          {
            vi: "San phẳng đỉnh tải trước PSP thông qua hàng đợi phân vùng, không để PSP chậm làm nghẽn trực tiếp luồng nhận đơn.",
            en: "Levels burst traffic ahead of external PSP limits via partitioned broker queues.",
          },
          {
            vi: "Các giao dịch thất bại sau tối đa số lần thử được đẩy vào Dead Letter Queue (DLQ) để đối soát thủ công hoặc hoàn trạng thái an toàn.",
            en: "Messages exhausting delivery attempts route cleanly to a DLQ for automated reconciliation or safe refund compensation.",
          },
        ],
        tradeOffSummary: {
          vi: "Bền bỉ vượt trội khi PSP gián đoạn dài (eventual completion qua queue + DLQ), nhưng đổi lấy trải nghiệm người dùng dạng bất đồng bộ (PENDING -> Webhook/SSE) và thêm chi phí vận hành Broker.",
          en: "Superior resilience during extended PSP brownouts via buffered retries and DLQ isolation, at the trade-off of asynchronous checkout UX (PENDING -> Webhook/SSE) and broker operational overhead.",
        },
        document: {
          schemaVersion: 2,
          presetKey: "cs11-alt-async",
          nodes: [
            {
              id: "client-checkout",
              kind: "client",
              label: "Checkout Clients",
              position: { x: 10, y: 50 },
              config: {
                arrivalKind: "poisson",
                rps: 60,
                requestTimeoutMs: 5000,
              },
            },
            {
              id: "lb-payment",
              kind: "load_balancer",
              label: "Payment LB",
              position: { x: 24, y: 50 },
              config: {
                strategy: "round_robin",
              },
            },
            {
              id: "app-payment",
              kind: "app_server",
              label: "Idempotent Ingest Service",
              position: { x: 40, y: 50 },
              config: {
                maxConcurrency: 24,
                maxQueueDepth: 140,
                processingLatencyMs: 12,
                retryEnabled: true,
                retryMaxRetries: 2,
                retryBaseDelayMs: 25,
                retryBackoff: "exponential_jitter",
                idempotencyEnabled: true,
              },
            },
            {
              id: "mq-outbox",
              kind: "message_broker",
              label: "Outbox Payment Queue",
              position: { x: 56, y: 35 },
              config: {
                maxConcurrency: 32,
                maxQueueDepth: 400,
                processingLatencyMs: 4,
                partitionCount: 6,
                consumerCount: 4,
                deliverySemantics: "at_least_once",
                maxDeliveryAttempts: 3,
                dlqEnabled: true,
              },
            },
            {
              id: "wrk-payment",
              kind: "worker",
              label: "Payment Relay Workers",
              position: { x: 66, y: 66 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 150,
                processingLatencyMs: 10,
              },
            },
            {
              id: "psp-ext",
              kind: "external_service",
              label: "External PSP API",
              position: { x: 80, y: 50 },
              config: {
                maxConcurrency: 24,
                maxQueueDepth: 80,
                processingLatencyMs: 35,
                latencyDistribution: "normal",
                latencyJitterMs: 8,
                failureProbability: 0.25,
                isTerminal: false,
              },
            },
            {
              id: "db-ledger",
              kind: "sql_database",
              label: "Ledger SQL DB",
              position: { x: 92, y: 50 },
              config: {
                maxConcurrency: 20,
                connectionPoolSize: 20,
                maxQueueDepth: 120,
                processingLatencyMs: 12,
                writeRatio: 0.8,
                writeLatencyMs: 20,
              },
            },
          ],
          connections: [
            {
              id: "c-11a-1",
              sourceId: "client-checkout",
              targetId: "lb-payment",
              baseLatencyMs: 4,
              protocol: "http",
            },
            {
              id: "c-11a-2",
              sourceId: "lb-payment",
              targetId: "app-payment",
              baseLatencyMs: 3,
              protocol: "http",
            },
            {
              id: "c-11a-3",
              sourceId: "app-payment",
              targetId: "mq-outbox",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-11a-4",
              sourceId: "mq-outbox",
              targetId: "wrk-payment",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-11a-5",
              sourceId: "wrk-payment",
              targetId: "psp-ext",
              baseLatencyMs: 5,
              protocol: "http",
            },
            {
              id: "c-11a-6",
              sourceId: "psp-ext",
              targetId: "db-ledger",
              baseLatencyMs: 4,
              protocol: "sql",
            },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-11-duplicate-retries",
        component: {
          vi: "Chính sách Retry trên Payment Service",
          en: "Payment Service Retry Policy",
        },
        symptom: {
          vi: "Phát sinh hàng chục tác dụng phụ trùng lặp (`duplicateSideEffects > 50`) khi PSP gặp 25% lỗi.",
          en: "Generates dozens of duplicate payment charges (`duplicateSideEffects > 50`) under 25% PSP transient failures.",
        },
        rootCause: {
          vi: "Bật `retryEnabled: true` nhưng thiếu khóa `idempotencyEnabled: true` để gắn cùng mã giao dịch duy nhất giữa các lần thử lại.",
          en: "Retries are enabled without `idempotencyEnabled: true`, causing retried calls to execute non-idempotent charges repeatedly.",
        },
        mitigation: {
          vi: "Bật Idempotency Key ở cả tầng Payment Service lẫn payload gửi sang PSP (`Idempotency-Key`), kết hợp ràng buộc UNIQUE trong SQL.",
          en: "Enable Idempotency Keys at both the Payment Service and outbound PSP headers backed by SQL UNIQUE constraints.",
        },
      },
      {
        id: "bn-11-retry-storm",
        component: {
          vi: "Đuôi độ trễ khi PSP chập chờn (Fixed Backoff)",
          en: "Retry Amplification with Fixed Backoff",
        },
        symptom: {
          vi: "Độ trễ p95 vượt quá 215 ms do nhiều request thất bại thử lại đồng thời tại cùng mốc 30 ms.",
          en: "p95 latency exceeds 215 ms as failed attempts collide synchronously at fixed 30 ms intervals.",
        },
        rootCause: {
          vi: "Sử dụng `retryBackoff: 'fixed'` không có jitter và thiếu Circuit Breaker ngắt mạch bảo vệ.",
          en: "Using `fixed` backoff without random jitter or circuit breaking concentrates retry load on the struggling PSP.",
        },
        mitigation: {
          vi: "Chuyển sang `exponential_jitter`, bổ sung Circuit Breaker hoặc đẩy qua hàng đợi bất đồng bộ có backoff.",
          en: "Switch to `exponential_jitter` backoff and front the PSP with a Circuit Breaker or async outbox queue.",
        },
      },
      {
        id: "bn-11-ledger-lock",
        component: {
          vi: "Tranh chấp Pool & Row Lock trên Ledger SQL",
          en: "Ledger SQL Connection Pool & Hot Account Lock Contention",
        },
        symptom: {
          vi: "Hàng đợi SQL tăng khi nhiều giao dịch ghi đồng thời vào cùng tài khoản tổng (platform merchant pool).",
          en: "SQL pool queues build up when concurrent writes contend on shared platform ledger accounts.",
        },
        rootCause: {
          vi: "Kích thước connection pool nhỏ và khóa hàng đơn trên các tài khoản tổng hợp lưu lượng cao.",
          en: "Undersized SQL connection pool and single-row contention on high-volume settlement accounts.",
        },
        mitigation: {
          vi: "Tăng kích thước pool hợp lý, tách tài khoản nóng thành nhiều sub-bucket (sharded ledger accounts) và giữ transaction thật ngắn.",
          en: "Right-size the SQL connection pool, shard hot platform accounts into sub-buckets, and keep external PSP HTTP calls strictly outside DB transactions.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-11-psp-crash",
        title: {
          vi: "Cổng thanh toán ngoài (PSP) sập hoàn toàn tại t=1800ms",
          en: "External PSP Complete Outage at t=1800ms",
        },
        description: {
          vi: "Node `psp-ext` gặp sự cố `node_crash` từ t=1800ms khiến toàn bộ kết nối thanh toán thất bại.",
          en: "Simulates a hard `node_crash` on the external PSP gateway at t=1800ms.",
        },
        expectedImpact: {
          vi: "Không có Circuit Breaker, mọi worker tiếp tục thử lại vô ích gây cạn pool; khi có Circuit Breaker, mạch mở nhanh (fail-fast) bảo vệ tài nguyên nội bộ.",
          en: "Without a Circuit Breaker, retries waste worker slots; with a Circuit Breaker, requests fail fast and preserve internal service health.",
        },
        mitigationStrategy: {
          vi: "Kết hợp Circuit Breaker + hàng đợi Outbox/DLQ hoặc chuyển sang PSP dự phòng (Multi-PSP failover).",
          en: "Use Circuit Breakers with Outbox/DLQ buffering or automatic failover to a secondary PSP.",
        },
        faults: [
          {
            id: "flt-11-psp-crash",
            kind: "node_crash",
            targetSelector: { by: "node_kind", nodeKind: "external_service", index: 0 },
            startAtMs: 1800,
          },
        ],
      },
      {
        id: "fs-11-ledger-slow",
        title: {
          vi: "Ledger SQL DB bị chậm I/O gấp 3.5x",
          en: "Ledger SQL Database 3.5x Write Latency Spike",
        },
        description: {
          vi: "Ổ đĩa WAL của cơ sở dữ liệu sổ cái gặp nghẽn I/O từ t=1500ms.",
          en: "Primary Ledger SQL experiences a 3.5x WAL fsync latency spike starting at t=1500ms.",
        },
        expectedImpact: {
          vi: "Connection pool nhanh chóng bị chiếm giữ, làm tăng độ trễ đầu cuối và gây áp lực ngược lên tầng Payment Service.",
          en: "Connection pool slots fill rapidly, raising end-to-end latency and applying backpressure onto the Payment Service.",
        },
        mitigationStrategy: {
          vi: "Tách HTTP call ra ngoài DB transaction, tối ưu connection pool và dùng load shedding tại API edge khi hàng đợi vượt ngưỡng.",
          en: "Keep network I/O outside SQL transactions, tune pool sizing, and enable edge load shedding if queue depth exceeds thresholds.",
        },
        faults: [
          {
            id: "flt-11-db-slow",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "sql_database", index: 0 },
            startAtMs: 1500,
            magnitude: 3.5,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-11-pci-dss",
        threat: {
          vi: "Rò rỉ số thẻ thanh toán (PAN / CVV) trong log hoặc database nội bộ",
          en: "Cardholder Data (PAN/CVV) Exposure in Internal Logs or Databases",
        },
        impact: {
          vi: "Vi phạm chuẩn PCI-DSS, rò rỉ dữ liệu tài chính và thiệt hại pháp lý nghiêm trọng.",
          en: "Severe PCI-DSS compliance breach, financial fraud liability, and regulatory penalties.",
        },
        defense: {
          vi: "Token hóa thẻ trực tiếp từ SDK trình duyệt sang vault của PSP để hệ thống backend chỉ lưu payment token vô hại và tuyệt đối không lưu CVV.",
          en: "Tokenize raw card details directly from client SDKs to a PCI-compliant PSP vault so internal services handle only opaque tokens.",
        },
      },
      {
        id: "sec-11-webhook-spoof",
        threat: {
          vi: "Giả mạo Webhook xác nhận thanh toán thành công từ bên ngoài",
          en: "Forged PSP Payment-Confirmation Webhooks",
        },
        impact: {
          vi: "Kẻ tấn công gửi webhook giả mạo khiến hệ thống đánh dấu đơn hàng đã thanh toán dù chưa thu tiền.",
          en: "Attackers forge webhook callbacks to mark unpaid orders as CAPTURED and trigger free fulfillment.",
        },
        defense: {
          vi: "Xác minh chữ ký HMAC-SHA256 + timestamp replay window trên mọi webhook đến và đối soát chéo trạng thái qua API PSP.",
          en: "Verify HMAC-SHA256 signatures with tight timestamp anti-replay windows and confirm status via direct PSP API queries for high-value orders.",
        },
      },
      {
        id: "sec-11-tamper-amount",
        threat: {
          vi: "Thao túng số tiền hoặc đơn vị tiền tệ trên payload thanh toán",
          en: "Client-Side Amount or Currency Tampering",
        },
        impact: {
          vi: "Người dùng sửa `amountCents` thành 1 xu trước khi gửi yêu cầu thanh toán.",
          en: "Malicious clients alter `amountCents` in the checkout request to pay pennies for high-value orders.",
        },
        defense: {
          vi: "Backend tự tính toán lại tổng tiền từ danh mục sản phẩm/đơn hàng đáng tin cậy và kiểm tra khớp `amount + currency` khi hoàn tất.",
          en: "Always compute authoritative totals server-side from catalog pricing and verify exact `amount` and `currency` matches on PSP capture.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Phí giao dịch cổng thanh toán ngoài (PSP percentage + fixed fee) và chi phí gọi API dự phòng khi chuyển đổi đa PSP.",
          en: "External PSP per-transaction fees and multi-PSP routing integration overhead.",
        },
        {
          vi: "Cơ sở dữ liệu ACID hiệu năng cao (Multi-AZ Synchronous Replication) cho Ledger và lưu trữ kiểm toán dài hạn 7–10 năm.",
          en: "High-IOPS Multi-AZ synchronous SQL clusters for the financial ledger plus 7–10 year immutable audit retention.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Đối soát tự động (Reconciliation) hàng ngày giữa Sổ cái nội bộ và báo cáo quyết toán (settlement file) từ PSP là bắt buộc để phát hiện sai lệch ngầm.",
          en: "Daily automated reconciliation comparing internal ledger entries against PSP settlement reports is mandatory to catch silent drift.",
        },
        {
          vi: "Vận hành Transactional Outbox và Dead Letter Queue đòi hỏi kịch bản replay an toàn (idempotent consumers) và cảnh báo SLA nghiêm ngặt.",
          en: "Operating Transactional Outbox relays and DLQs requires idempotent downstream consumers and strict alert thresholds for stuck events.",
        },
      ],
      sizingGuidance: {
        vi: "Luôn cô lập tài nguyên cho luồng thanh toán (`Bulkhead`) tách khỏi dịch vụ duyệt hàng; ưu tiên IOPS ổ đĩa và kết nối đồng bộ an toàn hơn là tối ưu chi phí bằng DB yếu.",
        en: "Isolate payment compute and SQL instances from general storefront traffic via bulkheads; prioritize synchronous Multi-AZ durability and disk IOPS over minimal compute spend.",
      },
      pricingAssumptionNote: {
        vi: "Ước tính chi phí hạ tầng trong mô phỏng dùng mô hình đơn vị giáo dục của SystemVerse, không bao gồm phí phần trăm giao dịch của PSP thực tế.",
        en: "Simulated monthly USD estimates reflect SystemVerse's educational infrastructure model and exclude live PSP percentage/interchange fees.",
      },
    },
    practiceChallenge: {
      id: "ch-11-idempotent-payment",
      title: {
        vi: "Thử thách: Triệt tiêu Trừ tiền Kép khi PSP Lỗi Chập chờn",
        en: "Challenge: Prevent Duplicate Payment Side Effects Under Transient PSP Failures",
      },
      prompt: {
        vi: "Hệ thống thanh toán đang bật `retryEnabled: true` (Fixed Backoff) và gọi tới PSP có xác suất lỗi 25% nhưng chưa bật Idempotency, gây ra 71 lần tác dụng phụ trùng lặp và p95 ~216 ms. Hãy kích hoạt Idempotency, điều chỉnh chính sách retry/hạ tầng sao cho `duplicateSideEffects == 0`, `idempotencyHits >= 1`, p95 <= 205 ms và tỷ lệ lỗi <= 15%.",
        en: "The starter payment service enables fixed retries against a 25%-flaky PSP without Idempotency, causing 71 duplicate side effects and ~216 ms p95 latency. Enable idempotency and add resilience/async modules so duplicateSideEffects == 0, idempotencyHits >= 1, p95 <= 205 ms, and error rate <= 15%.",
      },
      scenarioDescription: {
        vi: "60 TPS giao dịch thanh toán Poisson trong 4.5 giây đánh vào PSP có `failureProbability: 0.25`.",
        en: "60 TPS Poisson payment requests over 4.5 seconds hitting an external PSP configured with a 25% transient failure probability.",
      },
      seed: 1111,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "poisson",
        rps: 60,
        requestTimeoutMs: 5000,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        presetKey: "cs11-challenge-starter",
        nodes: [
          {
            id: "client-pay",
            kind: "client",
            label: "Checkout Client",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "poisson",
              rps: 60,
              requestTimeoutMs: 5000,
            },
          },
          {
            id: "lb-pay",
            kind: "load_balancer",
            label: "Payment LB",
            position: { x: 28, y: 50 },
            config: {
              strategy: "round_robin",
            },
          },
          {
            id: "app-payment",
            kind: "app_server",
            label: "Payment Service",
            position: { x: 48, y: 50 },
            config: {
              maxConcurrency: 16,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              retryEnabled: true,
              retryMaxRetries: 2,
              retryBaseDelayMs: 30,
              retryBackoff: "fixed",
              idempotencyEnabled: false,
            },
          },
          {
            id: "psp-ext",
            kind: "external_service",
            label: "PSP Gateway",
            position: { x: 74, y: 50 },
            config: {
              maxConcurrency: 24,
              maxQueueDepth: 80,
              processingLatencyMs: 35,
              latencyDistribution: "normal",
              latencyJitterMs: 8,
              failureProbability: 0.25,
              isTerminal: false,
            },
          },
          {
            id: "db-ledger",
            kind: "sql_database",
            label: "Ledger SQL DB",
            position: { x: 90, y: 50 },
            config: {
              maxConcurrency: 12,
              connectionPoolSize: 12,
              maxQueueDepth: 100,
              processingLatencyMs: 12,
              writeRatio: 0.8,
              writeLatencyMs: 20,
            },
          },
        ],
        connections: [
          {
            id: "c-cl-lb",
            sourceId: "client-pay",
            targetId: "lb-pay",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-lb-app",
            sourceId: "lb-pay",
            targetId: "app-payment",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-app-psp",
            sourceId: "app-payment",
            targetId: "psp-ext",
            baseLatencyMs: 8,
            protocol: "http",
          },
          {
            id: "c-psp-db",
            sourceId: "psp-ext",
            targetId: "db-ledger",
            baseLatencyMs: 4,
            protocol: "sql",
          },
        ],
      },
      optionalModules: [
        {
          id: "mod-psp-circuit-breaker",
          label: {
            vi: "Circuit Breaker bảo vệ PSP",
            en: "PSP Circuit Breaker",
          },
          description: {
            vi: "Chèn Circuit Breaker giữa Payment Service và PSP Gateway để theo dõi chuỗi lỗi liên tiếp và bảo vệ hệ thống khi PSP suy giảm.",
            en: "Insert a Circuit Breaker between Payment Service and PSP Gateway to trip on consecutive PSP errors and guard upstream capacity.",
          },
          tradeOffNote: {
            vi: "Chi phí sidecar rất thấp nhưng khi mạch mở sẽ chủ động từ chối nhanh thay vì đợi timeout.",
            en: "Very low sidecar cost; trades temporary fast rejections during open intervals for upstream stability.",
          },
          removeConnectionIds: ["c-app-psp"],
          addNodes: [
            {
              id: "cb-psp",
              kind: "circuit_breaker",
              label: "PSP Circuit Breaker",
              position: { x: 62, y: 50 },
              config: {
                circuitBreakerEnabled: true,
                cbFailureThreshold: 8,
                cbOpenDurationMs: 1200,
                cbHalfOpenSuccessThreshold: 2,
              },
            },
          ],
          addConnections: [
            {
              id: "c-app-cb",
              sourceId: "app-payment",
              targetId: "cb-psp",
              baseLatencyMs: 2,
              protocol: "http",
            },
            {
              id: "c-cb-psp",
              sourceId: "cb-psp",
              targetId: "psp-ext",
              baseLatencyMs: 6,
              protocol: "http",
            },
          ],
        },
        {
          id: "mod-async-outbox-workers",
          label: {
            vi: "Hàng đợi Outbox & Payment Worker",
            en: "Async Outbox Queue & Payment Workers",
          },
          description: {
            vi: "Chuyển luồng gọi PSP qua Message Broker có DLQ và Worker chuyên biệt, giúp san phẳng tải và tăng độ bền bỉ.",
            en: "Route outbound PSP calls through a DLQ-backed Message Broker and dedicated Payment Workers for buffered execution.",
          },
          tradeOffNote: {
            vi: "Tăng độ trễ tổng thể nhẹ và đòi hỏi xử lý bất đồng bộ, nhưng cô lập hoàn toàn sự cố PSP qua hàng đợi và DLQ.",
            en: "Adds queueing hops and async status semantics, while isolating PSP instability behind durable queues and DLQs.",
          },
          removeConnectionIds: ["c-app-psp"],
          addNodes: [
            {
              id: "mq-outbox",
              kind: "message_broker",
              label: "Outbox Queue",
              position: { x: 58, y: 34 },
              config: {
                maxConcurrency: 32,
                maxQueueDepth: 400,
                processingLatencyMs: 4,
                partitionCount: 6,
                consumerCount: 4,
                deliverySemantics: "at_least_once",
                maxDeliveryAttempts: 3,
                dlqEnabled: true,
              },
            },
            {
              id: "wrk-pay",
              kind: "worker",
              label: "Payment Workers",
              position: { x: 66, y: 66 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 150,
                processingLatencyMs: 10,
              },
            },
          ],
          addConnections: [
            {
              id: "c-app-mq",
              sourceId: "app-payment",
              targetId: "mq-outbox",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-mq-wrk",
              sourceId: "mq-outbox",
              targetId: "wrk-pay",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-wrk-psp",
              sourceId: "wrk-pay",
              targetId: "psp-ext",
              baseLatencyMs: 5,
              protocol: "http",
            },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-11-idempotency",
          label: {
            vi: "Bật Khóa Idempotency trên Payment Service",
            en: "Enable Idempotency Keys on Payment Service",
          },
          description: {
            vi: "Lưu vết khóa Idempotency cho mỗi giao dịch để phát lại kết quả khi retry thay vì trừ tiền lại.",
            en: "Track request idempotency keys so retried attempts replay cached outcomes instead of triggering duplicate side effects.",
          },
          controlType: "boolean",
          targetNodeId: "app-payment",
          configKey: "idempotencyEnabled",
          defaultValue: false,
        },
        {
          id: "lever-11-backoff",
          label: {
            vi: "Thuật toán Retry Backoff",
            en: "Retry Backoff Strategy",
          },
          description: {
            vi: "Chiến lược giãn cách thời gian giữa các lần thử lại khi PSP trả lỗi.",
            en: "Delay strategy applied between failed PSP retry attempts.",
          },
          controlType: "select",
          targetNodeId: "app-payment",
          configKey: "retryBackoff",
          defaultValue: "fixed",
          options: [
            { value: "fixed", label: { vi: "Fixed (Cố định)", en: "Fixed Delay" } },
            { value: "exponential", label: { vi: "Exponential", en: "Exponential" } },
            {
              value: "exponential_jitter",
              label: { vi: "Exponential + Full Jitter", en: "Exponential + Full Jitter" },
            },
          ],
        },
        {
          id: "lever-11-app-conc",
          label: {
            vi: "Concurrency của Payment Service",
            en: "Payment Service Concurrency",
          },
          description: {
            vi: "Số worker xử lý đồng thời trên Payment Service.",
            en: "Concurrent execution slots available on Payment Service.",
          },
          controlType: "range",
          targetNodeId: "app-payment",
          configKey: "maxConcurrency",
          defaultValue: 16,
          min: 8,
          max: 32,
          step: 4,
          unit: "slots",
        },
        {
          id: "lever-11-db-pool",
          label: {
            vi: "Connection Pool của Ledger SQL DB",
            en: "Ledger SQL Connection Pool Size",
          },
          description: {
            vi: "Số kết nối đồng thời vào cơ sở dữ liệu sổ cái.",
            en: "Maximum concurrent database connections on Ledger SQL DB.",
          },
          controlType: "range",
          targetNodeId: "db-ledger",
          configKey: "connectionPoolSize",
          defaultValue: 12,
          min: 8,
          max: 28,
          step: 4,
          unit: "conns",
        },
      ],
      criteria: {
        minSettledRequests: 200,
        maxDuplicateSideEffects: 0,
        minIdempotencyHits: 1,
        maxP95LatencyMs: 205,
        maxErrorRate: 0.15,
      },
      verifiedSolutions: [
        {
          id: "sol-11-sync-cb",
          name: {
            vi: "Giải pháp A: Idempotency + Exponential-Jitter + Circuit Breaker + Ledger Pool",
            en: "Solution A: Idempotency + Exponential-Jitter + PSP Circuit Breaker + Tuned Pool",
          },
          summary: {
            vi: "Giữ luồng đồng bộ nhưng bật khóa Idempotency, đổi sang exponential_jitter, lắp Circuit Breaker bảo vệ PSP và tăng pool Ledger lên 20.",
            en: "Maintains synchronous checkout while enabling Idempotency Keys, switching to exponential_jitter backoff, guarding the PSP with a Circuit Breaker, and scaling Ledger DB pool to 20.",
          },
          tradeOffAnalysis: {
            vi: "Đạt p95 thấp nhất (~178 ms) và tỷ lệ lỗi rất thấp (~0.4%) nhờ phản hồi đồng bộ trực tiếp, nhưng phụ thuộc vào ngưỡng mở mạch khi PSP chết kéo dài.",
            en: "Achieves the lowest p95 latency (~178 ms) and minimal errors (~0.4%) with direct synchronous confirmation, though long PSP outages will trip fast rejections.",
          },
          activeModuleIds: ["mod-psp-circuit-breaker"],
          leverValues: {
            "lever-11-idempotency": true,
            "lever-11-backoff": "exponential_jitter",
            "lever-11-app-conc": 24,
            "lever-11-db-pool": 20,
          },
        },
        {
          id: "sol-11-async-outbox",
          name: {
            vi: "Giải pháp B: Idempotency + Hàng đợi Outbox & Payment Worker",
            en: "Solution B: Idempotency + Async Outbox Queue & Payment Workers",
          },
          summary: {
            vi: "Bật khóa Idempotency kết hợp tách gọi PSP qua Message Broker có DLQ và cụm Worker chuyên trách.",
            en: "Combines Idempotency Keys with an Async Outbox Message Broker (with DLQ) and dedicated Payment Workers.",
          },
          tradeOffAnalysis: {
            vi: "Độ trễ đầu cuối cao hơn một chút (~191 ms) và một số ca quá số lần thử đi vào DLQ an toàn, nhưng cô lập cực tốt đỉnh tải và sự cố PSP kéo dài.",
            en: "Incurs slightly higher end-to-end latency (~191 ms) and routes exhausted messages to a DLQ, but provides superior buffering against traffic bursts and prolonged PSP brownouts.",
          },
          activeModuleIds: ["mod-async-outbox-workers"],
          leverValues: {
            "lever-11-idempotency": true,
            "lever-11-backoff": "exponential_jitter",
            "lever-11-app-conc": 24,
            "lever-11-db-pool": 20,
          },
        },
      ],
      tradeOffReflection: {
        vi: "Cả hai giải pháp đều bắt buộc phải có khóa Idempotency để triệt tiêu trừ tiền kép (0 duplicate side effects). Giải pháp A tối ưu độ trễ tức thời bằng Circuit Breaker đồng bộ; Giải pháp B ưu tiên khả năng đệm tải và truy vết lỗi bất đồng bộ qua Outbox Broker + DLQ.",
        en: "Both solutions rely fundamentally on Idempotency Keys to eliminate duplicate charges. Solution A optimizes immediate checkout latency with a synchronous Circuit Breaker, whereas Solution B prioritizes durable load leveling and poison-pill isolation via an Outbox Broker and DLQ.",
      },
    },
    quiz: [
      {
        id: "q-11-1",
        conceptTag: "idempotency",
        question: {
          vi: "Tình huống nào khiến hệ thống không bật Idempotency Key gây trừ tiền khách hàng hai lần dù client chỉ bấm thanh toán một lần?",
          en: "Which scenario causes a non-idempotent payment service to double-charge a customer even when the user clicked Pay only once?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "PSP đã thu tiền thành công nhưng gói tin phản hồi (ACK) bị rớt/timeout trên mạng, khiến dịch vụ thanh toán thực hiện retry với yêu cầu mới.",
              en: "The PSP captured the charge successfully, but the network response timed out/dropped, causing the service to retry as an unlinked new request.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Hệ thống sử dụng quá nhiều Read Replica cho bảng sản phẩm.",
              en: "The storefront uses too many Read Replicas for product catalog queries.",
            },
            whyWrong: {
              vi: "Read Replica cho danh mục sản phẩm không tạo giao dịch trừ tiền trên PSP.",
              en: "Catalog read replicas do not trigger outbound PSP payment mutations.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Database bật chế độ Append-only cho bảng Ledger.",
              en: "The database enforces append-only inserts on the ledger table.",
            },
            whyWrong: {
              vi: "Append-only là thiết kế đúng của sổ cái kế toán, không phải nguyên nhân trừ tiền kép.",
              en: "Append-only ledger rows are an accounting best practice, not the cause of duplicate PSP charges.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Trong mạng phân tán, caller không thể phân biệt giữa 'PSP chưa nhận được request' và 'PSP đã xử lý xong nhưng response bị mất'. Khóa Idempotency giúp PSP và Payment Service nhận diện các lượt retry thuộc cùng một giao dịch.",
          en: "In distributed networks, callers cannot distinguish a lost request from a lost ACK after capture. Idempotency keys allow both the Payment Service and PSP to deduplicate retries safely.",
        },
      },
      {
        id: "q-11-2",
        conceptTag: "double-entry-ledger",
        question: {
          vi: "Trong Sổ cái kép (Double-Entry Ledger), khi khách hàng hoàn tiền (refund) một giao dịch đã quyết toán, hệ thống nên xử lý bảng `ledger_entries` thế nào?",
          en: "In a Double-Entry Ledger, how should a refund of a settled transaction be recorded in `ledger_entries`?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Thực hiện câu lệnh SQL `DELETE` hoặc `UPDATE` sửa số tiền về 0 trên dòng ghi cũ.",
              en: "Execute an SQL `DELETE` or `UPDATE` overwriting the original entry amount to zero.",
            },
            whyWrong: {
              vi: "Sửa/xóa lịch sử làm phá vỡ dấu vết kiểm toán (audit trail) và đối soát tài chính.",
              en: "Mutating or deleting historical entries destroys financial auditability and reconciliation integrity.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Giữ nguyên bút toán gốc và thêm một cặp bút toán bù trừ mới (Credit/Debit đảo chiều) có tổng cân bằng bằng 0.",
              en: "Leave historical entries immutable and append new compensating Debit/Credit entries that balance to zero.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Chỉ lưu trạng thái hoàn tiền trong bộ nhớ Redis mà không ghi vào SQL.",
              en: "Store the refund state solely in Redis cache without persisting to SQL.",
            },
            whyWrong: {
              vi: "Bộ nhớ đệm Redis không đảm bảo độ bền vững ACID cho dữ liệu tiền tệ.",
              en: "Ephemeral cache storage cannot guarantee ACID durability for financial balances.",
            },
          },
        ],
        correctOptionId: "b",
        explanation: {
          vi: "Sổ cái kế toán luôn mang tính bất biến (append-only). Mọi điều chỉnh hoặc hoàn tiền phải được ghi bằng bút toán đảo chiều mới để bảo toàn lịch sử kiểm toán.",
          en: "Financial ledgers are strictly append-only; reversals and refunds are modeled as new compensating entries so audit trails remain intact.",
        },
      },
      {
        id: "q-11-3",
        conceptTag: "transactional-outbox",
        question: {
          vi: "Mẫu Transactional Outbox giải quyết vấn đề gì giữa Ledger SQL Database và Message Broker?",
          en: "What reliability problem does the Transactional Outbox pattern solve between the Ledger SQL Database and Message Broker?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Loại bỏ lỗi Dual-Write (ghi DB thành công nhưng sập trước khi kịp gửi message, hoặc gửi message rồi mới rollback DB).",
              en: "Eliminates the dual-write anomaly where either the DB commits without publishing an event or an event is published before a DB rollback.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Cho phép xóa bỏ hoàn toàn giao thức HTTP khi gọi PSP.",
              en: "Eliminates HTTP networking when communicating with external PSPs.",
            },
            whyWrong: {
              vi: "Outbox đồng bộ sự kiện nội bộ giữa DB và Broker, không thay thế giao thức HTTP tới PSP.",
              en: "Outbox ensures atomic DB-to-broker event emission; external PSP integration still uses HTTP/TLS.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Biến kết nối bất đồng bộ thành khóa bi quan toàn cục trên tất cả các bảng.",
              en: "Converts asynchronous messaging into global pessimistic locks across all microservices.",
            },
            whyWrong: {
              vi: "Outbox giữ giao dịch DB gọn nhẹ trong một cơ sở dữ liệu thay vì khóa phân tán 2PC liên dịch vụ.",
              en: "Outbox avoids cross-service distributed locks by keeping the transaction local to one SQL database.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Bằng cách ghi bản ghi `outbox_events` trong cùng transaction ACID với `payments` và `ledger_entries`, sự kiện chắc chắn tồn tại nếu và chỉ nếu giao dịch DB commit thành công.",
          en: "Inserting into `outbox_events` inside the same ACID transaction as `payments` and `ledger_entries` guarantees at-least-once event emission without two-phase commit.",
        },
      },
      {
        id: "q-11-4",
        conceptTag: "psp-lock-isolation",
        question: {
          vi: "Vì sao tuyệt đối không nên giữ mở một SQL transaction (`BEGIN ... COMMIT`) trong suốt thời gian chờ HTTP request gọi ra PSP ngoài?",
          en: "Why should a payment service never hold an open SQL database transaction (`BEGIN ... COMMIT`) while awaiting an external PSP HTTP call?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Độ trễ mạng ngoài (50–2000ms) sẽ giữ kết nối pool và khóa hàng (row lock) quá lâu, làm cạn kiệt connection pool của DB.",
              en: "External network latency (50–2000ms) holds SQL connections and row locks open far too long, exhausting the DB connection pool.",
            },
          },
          {
            id: "b",
            text: {
              vi: "PostgreSQL tự động hủy mọi HTTP request nếu có SQL transaction đang mở.",
              en: "PostgreSQL automatically aborts outbound HTTP sockets whenever a transaction is active.",
            },
            whyWrong: {
              vi: "Cơ sở dữ liệu không can thiệp vào socket HTTP của app server, vấn đề nằm ở cạn kiệt pool và lock contention.",
              en: "Databases do not intercept application HTTP sockets; the danger is connection pool exhaustion and lock contention.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Gọi HTTP ngoài trong transaction sẽ tự động chuyển mức cô lập thành Read Uncommitted.",
              en: "External HTTP calls silently downgrade SQL isolation to Read Uncommitted.",
            },
            whyWrong: {
              vi: "Isolation level do cấu hình transaction quy định, không bị thay đổi bởi HTTP I/O.",
              en: "Transaction isolation levels are fixed by the session/transaction configuration, not by application I/O.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Mô hình đúng là: (1) Transaction ngắn ghi trạng thái `PROCESSING` + kiểm tra Idempotency và commit ngay; (2) Gọi PSP qua mạng; (3) Transaction ngắn thứ hai cập nhật `CAPTURED`/`FAILED` + Ledger + Outbox.",
          en: "The safe pattern splits persistence into two micro-transactions: first commit `PROCESSING` + idempotency reservation, call the PSP outside any DB transaction, then commit `CAPTURED`/`FAILED` + Ledger + Outbox.",
        },
      },
      {
        id: "q-11-5",
        conceptTag: "backoff-jitter",
        question: {
          vi: "So với `fixed` backoff, tại sao `exponential_jitter` lại tốt hơn khi thực hiện retry tới cổng thanh toán bị suy giảm?",
          en: "Why is `exponential_jitter` backoff preferable to `fixed` backoff when retrying calls to a degraded PSP?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Nó giảm dần thời gian chờ về 0 ms để gửi nhiều request hơn mỗi giây.",
              en: "It shrinks retry delays toward 0 ms to maximize request throughput against the PSP.",
            },
            whyWrong: {
              vi: "Exponential backoff tăng dần thời gian chờ theo cấp số nhân chứ không giảm về 0.",
              en: "Exponential backoff increases delay durations across attempts to give the downstream service breathing room.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Nó tăng dần khoảng nghỉ cho PSP hồi phục và dùng jitter ngẫu nhiên để tránh các luồng retry đánh dồn vào cùng một thời điểm.",
              en: "It backs off exponentially so the PSP can recover while adding randomness (jitter) to spread out synchronized retry spikes.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Nó thay thế hoàn toàn nhu cầu dùng khóa Idempotency.",
              en: "It eliminates the need for Idempotency Keys completely.",
            },
            whyWrong: {
              vi: "Backoff chỉ điều tiết thời điểm retry; Idempotency mới ngăn trùng lặp tác dụng phụ.",
              en: "Backoff only spaces out timing; Idempotency Keys are still mandatory to prevent duplicate charges.",
            },
          },
        ],
        correctOptionId: "b",
        explanation: {
          vi: "Exponential Backoff giảm tải tức thời lên hệ thống đang lỗi, còn Full Jitter phá vỡ sự đồng bộ hóa (thundering herd) giữa hàng trăm request cùng lỗi tại một giây.",
          en: "Exponential Backoff eases load on a struggling dependency, while random jitter prevents synchronized retry waves from hammering the PSP simultaneously.",
        },
      },
    ],
    references: [
      {
        id: "ref-11-stripe-idem",
        title: "Designing Robust and Predictable APIs with Idempotency",
        source: "Stripe Engineering Blog",
        url: "https://stripe.com/blog/idempotency",
        kind: "documentation",
        note: {
          vi: "Bài viết kinh điển về thiết kế khóa Idempotency, trạng thái in-flight và xử lý lỗi mạng trong thanh toán.",
          en: "Canonical engineering guide on idempotency keys, atomic recovery points, and retry safety in payment APIs.",
        },
      },
      {
        id: "ref-11-aws-backoff",
        title: "Exponential Backoff And Jitter",
        source: "AWS Architecture Blog",
        url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/",
        kind: "documentation",
        note: {
          vi: "Phân tích toán học và mô phỏng chứng minh Full Jitter giảm thiểu xung đột retry tốt hơn fixed/exponential thuần.",
          en: "Quantitative comparison showing how Full Jitter dramatically reduces retry contention compared to fixed or pure exponential delays.",
        },
      },
      {
        id: "ref-11-ddia",
        title: "Designing Data-Intensive Applications (Chapter 7 & 9)",
        source: "Martin Kleppmann (O'Reilly)",
        kind: "book",
        note: {
          vi: "Phân tích sâu về Transaction ACID, Write Skew, Idempotency và sự đồng thuận trong hệ thống phân tán.",
          en: "Deep analysis of ACID isolation levels, serializability, idempotency, and distributed transaction pitfalls.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Xác suất lỗi 25% của PSP đại diện cho sự cố mất ACK hoặc lỗi 5xx sau bước xử lý, kích hoạt cơ chế đối chiếu Idempotency Key trong DES.",
          en: "The PSP's 25% failure probability models transient ACK loss or post-execution faults that trigger retry and idempotency checks in DES.",
        },
        {
          vi: "IdempotencyKeyStore trong mô phỏng lưu các khóa trong bộ nhớ per-node không giới hạn kích thước nhằm minh họa rõ cơ chế chống trùng lặp vs duplicate side effects.",
          en: "The DES IdempotencyKeyStore tracks keys in an unbounded per-node map to isolate replay deduplication from duplicate side effects, omitting distributed TTL expiry.",
        },
        {
          vi: "Bút toán sổ cái kép và Outbox relay được trừu tượng hóa qua bước ghi `sql_database` và tùy chọn `message_broker`/`worker`.",
          en: "Double-entry SQL locking and Outbox CDC relays are abstracted through `sql_database` write ratios and `message_broker`/`worker` topologies.",
        },
      ],
      limitations: [
        {
          vi: "Không mô phỏng quy trình 3D Secure (3DS), xác thực thẻ PCI-DSS Vault hay đối soát file T+1 với mạng lưới Visa/Mastercard.",
          en: "Does not simulate 3D Secure (3DS) user redirects, PCI-DSS card vault tokenization, or T+1 card-network clearing/settlement files.",
        },
        {
          vi: "Mô hình không mô phỏng tranh chấp deadlock SQL ở cấp từng hàng tài khoản khi có nhiều merchant dùng chung một pool.",
          en: "Abstracts row-level SQL lock graphs and deadlock detection across shared platform settlement accounts.",
        },
        {
          vi: "Chi phí mô hình hóa chỉ tính tài nguyên máy chủ/DB/hàng đợi giáo dục, không bao gồm phí phần trăm mỗi giao dịch của PSP.",
          en: "Modeled cost covers educational infrastructure units only and omits external PSP interchange or per-transaction percentage fees.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ mục đích giáo dục trên SystemVerse; KHÔNG phải là tài liệu mô tả hay khẳng định về kiến trúc nội bộ thực tế của Stripe, Adyen, PayPal, MoMo hay bất kỳ tổ chức tài chính cụ thể nào.",
        en: "This is an educational reference architecture created for SystemVerse learning simulations and is NOT a claim about the internal production implementation of Stripe, Adyen, PayPal, or any named financial institution.",
      },
    },
  },

  // =========================================================================
  // CASE STUDY 12: Cloud File Storage
  // =========================================================================
  {
    schemaVersion: 1,
    id: "cs-12-cloud-file-storage",
    number: 12,
    slug: "cloud-file-storage",
    category: "media-storage",
    difficulty: "advanced",
    estimatedMinutes: 45,
    title: {
      vi: "Hệ thống Lưu trữ Tập tin Đám mây (Cloud File Storage)",
      en: "Cloud File Storage",
    },
    subtitle: {
      vi: "Phân mảnh chống trùng lặp, tách metadata/blob và đồng bộ delta đa thiết bị.",
      en: "Content-addressed chunk deduplication, metadata/blob split, and delta sync.",
    },
    summary: {
      vi: "Thiết kế hệ thống lưu trữ và đồng bộ tập tin đám mây (kiểu Dropbox/Drive) bằng kỹ thuật cắt khối cố định/CDC, chống trùng lặp theo mã băm (Content-Addressed Deduplication), tách rạch ròi Metadata SQL (cache + read replica) khỏi Blob Object Storage và thông báo đồng bộ Delta Sync đa thiết bị.",
      en: "Design a cloud file storage and multi-device sync platform using content-addressed chunk deduplication, strict separation of SQL metadata (backed by Redis caching and read replicas) from Blob Object Storage, and async delta-sync notification queues.",
    },
    tags: ["cloud-storage", "deduplication", "delta-sync", "metadata"],
    relatedLessonSlugs: [
      "object-storage-and-multipart-upload",
      "database-sharding",
      "read-replicas",
      "strong-vs-eventual-consistency",
      "vector-clocks",
    ],
    defaultSeed: 1212,
    defaultDurationMs: 4500,
    comparisonTrafficProfile: {
      arrivalKind: "burst",
      rps: 100,
      burstRps: 210,
      burstEveryMs: 1500,
      burstDurationMs: 600,
      requestTimeoutMs: 4000,
    },
    problemStatement: {
      vi: "Khi hàng triệu người dùng chỉnh sửa tài liệu và đồng bộ thư mục trên nhiều thiết bị (laptop, điện thoại, web), hệ thống phải vừa lưu trữ an toàn hàng petabyte dữ liệu nhị phân, vừa phản hồi nhanh hàng trăm nghìn truy vấn cây thư mục và lịch sử phiên bản mỗi giây. Nếu gửi lại toàn bộ tệp mỗi khi chỉ sửa vài dòng, hoặc dồn cả tải đồng bộ chunk lẫn tải đọc metadata vào một Primary SQL Database đơn lẻ, Primary DB sẽ nghẽn kết nối và kéo độ trễ đồng bộ tăng vọt trong giờ cao điểm.",
      en: "When millions of users edit documents and sync folders across laptops, phones, and web clients, the backend must durably store petabytes of binary data while serving high-QPS directory trees and version histories. Re-uploading entire files on tiny edits wastes bandwidth, and routing both chunk coordination and metadata reads onto a single Primary SQL Database causes severe pool saturation and sluggish sync latency during bursts.",
    },
    functionalRequirements: [
      {
        vi: "Chia nhỏ tệp phía Client thành các chunk (~4 MB hoặc Content-Defined Chunking), băm SHA-256 để chỉ tải lên các chunk chưa từng tồn tại (Deduplication + Delta Sync).",
        en: "Split files client-side into chunks (~4 MB or Content-Defined Chunking), compute SHA-256 hashes, and upload only unseen chunks (deduplication & delta sync).",
      },
      {
        vi: "Tách biệt hoàn toàn Metadata Namespace (cây thư mục, phân quyền, danh sách hash chunk theo phiên bản) khỏi kho lưu trữ Blob Object Storage.",
        en: "Strictly separate Metadata Namespaces (folders, ACLs, ordered chunk manifests) from immutable Blob Object Storage.",
      },
      {
        vi: "Đồng bộ thời gian thực (long-polling/WebSocket + Delta Sync Queue) để các thiết bị khác nhận thông báo ngay khi một phiên bản tệp mới được commit.",
        en: "Deliver near real-time sync notifications via async Delta Sync brokers so linked devices pull updated manifests promptly.",
      },
      {
        vi: "Quản lý lịch sử phiên bản tệp và phát hiện xung đột sửa đồng thời (conflict resolution bằng version vector / optimistic concurrency).",
        en: "Maintain file revision history and detect concurrent offline edits cleanly using optimistic version checks or vector clocks.",
      },
    ],
    nonFunctionalRequirements: [
      {
        vi: "Giảm tải Primary SQL DB: `primaryDbLoadRatio <= 0.35` nhờ tách chunk sang Object Storage và giảm tải đọc bằng Metadata Cache / Read Replica.",
        en: "Protect Primary SQL DB (`primaryDbLoadRatio <= 0.35`) by offloading blobs to Object Storage and absorbing metadata reads via Cache or Read Replicas.",
      },
      {
        vi: "Độ trễ p95 phản hồi kiểm tra metadata / delta sync <= 90 ms kể cả khi lưu lượng nhảy vọt 2.1x (210 RPS burst).",
        en: "Metadata lookup and delta sync p95 latency <= 90 ms even under 2.1x burst spikes (210 RPS).",
      },
      {
        vi: "Mức bão hòa đỉnh tại từng node <= 75% và độ tin cậy dữ liệu khối (chunk durability) đạt mức Object Storage phân tán.",
        en: "Peak single-node utilization <= 75% with high chunk durability across distributed Object Storage.",
      },
      {
        vi: "Tính nhất quán tuyến tính trên Metadata phiên bản của một tệp để không bị ghi đè âm thầm (lost update).",
        en: "Linearizable optimistic concurrency on per-file revision commits to prevent silent lost updates.",
      },
    ],
    trafficAssumptions: [
      {
        id: "ta-12-users",
        metric: {
          vi: "Người dùng hoạt động hàng ngày & thiết bị liên kết",
          en: "Daily Active Users & Syncing Devices",
        },
        value: "20M DAU (~2.2 devices/user)",
        rationale: {
          vi: "Mỗi lần chỉnh sửa một tệp sẽ kích hoạt thông báo đồng bộ delta tới 1–2 thiết bị còn lại.",
          en: "Each committed file revision fans out delta-sync notifications to an average of 1–2 sibling devices.",
        },
      },
      {
        id: "ta-12-meta-qps",
        metric: {
          vi: "Tỷ lệ truy vấn Metadata so với Upload Chunk",
          en: "Metadata / Delta Poll vs Chunk Upload Ratio",
        },
        value: "80% metadata & delta checks / 20% chunk writes",
        rationale: {
          vi: "Desktop sync daemon kiểm tra thay đổi và duyệt thư mục thường xuyên hơn nhiều so với số chunk mới thực sự cần ghi.",
          en: "Desktop sync clients poll cursor deltas and inspect directory trees far more frequently than they upload novel binary chunks.",
        },
      },
      {
        id: "ta-12-dedup-rate",
        metric: {
          vi: "Tỷ lệ trùng lặp chunk (Deduplication Hit Rate)",
          en: "Cross-Revision & Cross-User Chunk Dedup Ratio",
        },
        value: "~40–60% chunks skipped",
        rationale: {
          vi: "Sửa nhỏ trên tệp lớn giữ nguyên phần lớn chunk cũ; tệp phổ biến chia sẻ lại cùng SHA-256 hash.",
          en: "Small edits reuse most existing file chunks, and shared media/attachments match pre-existing SHA-256 blocks.",
        },
      },
      {
        id: "ta-12-burst",
        metric: {
          vi: "Đỉnh tải giờ làm việc (Morning Sync Storm)",
          en: "Morning Workstation Sync Burst",
        },
        value: "2.1x baseline burst",
        rationale: {
          vi: "Khi người dùng đồng loạt mở máy tính buổi sáng, hàng loạt client cùng gọi `/delta` và `/metadata`.",
          en: "Morning workstation wake-ups create synchronized bursts of `/delta` cursor fetches and chunk hash checks.",
        },
      },
    ],
    capacityEstimation: [
      {
        id: "ce-12-storage",
        category: "storage",
        label: {
          vi: "Dung lượng Object Storage thực tế sau Deduplication",
          en: "Deduplicated Blob Object Storage Footprint",
        },
        formula: "10M uploads/day × 5 MB avg × 0.5 dedup factor",
        result: "~25 TB net new blocks / day",
        note: {
          vi: "Phải có tiến trình Garbage Collection tham chiếu ngược (reference counting / mark-and-sweep) để dọn chunk mồ côi.",
          en: "Requires safe background Garbage Collection (mark-and-sweep) before deleting unreferenced content-addressed blocks.",
        },
      },
      {
        id: "ce-12-qps",
        category: "qps",
        label: {
          vi: "Tải đọc/ghi Metadata Namespace",
          en: "Metadata Namespace QPS",
        },
        formula: "20M DAU × ~40 sync checks/day -> peak ~30,000 QPS",
        result: "~24,000 read QPS / ~6,000 write QPS",
        note: {
          vi: "Primary SQL đơn lẻ không chịu nổi 24k read QPS; cần Redis Metadata Cache + Read Replicas + Sharding theo `namespace_id`.",
          en: "Exceeds single-SQL capacity; requires Redis metadata caching, Read Replicas, and `namespace_id` sharding.",
        },
      },
      {
        id: "ce-12-memory",
        category: "memory",
        label: {
          vi: "Bộ nhớ đệm Metadata & Chunk Index nóng",
          en: "Hot Metadata & Chunk Existence Cache",
        },
        formula: "20M active namespaces × 4 KB hot cursor + tree cache",
        result: "~80 GB distributed Redis cluster",
        note: {
          vi: "Giảm ~75–80% lượt đọc rơi xuống Read Replica và Primary SQL.",
          en: "Absorbs ~75–80% of repetitive metadata tree lookups and delta-cursor checks.",
        },
      },
      {
        id: "ce-12-bandwidth",
        category: "bandwidth",
        label: {
          vi: "Tiết kiệm băng thông nhờ Delta Sync",
          en: "Delta-Sync Bandwidth Savings",
        },
        formula: "Only dirty 4 MB chunks transferred instead of full 100 MB file",
        result: ">85% egress/ingress reduction on edits",
        note: {
          vi: "Chỉ truyền lại các chunk có hash thay đổi; phần còn lại chỉ tham chiếu lại hash trong manifest JSON.",
          en: "Clients transfer only modified 4 MB chunks and commit a lightweight updated chunk-hash list.",
        },
      },
    ],
    apiDesign: [
      {
        id: "api-12-chunk-check",
        method: "POST",
        path: "/v1/blocks/exists",
        summary: {
          vi: "Kiểm tra danh sách mã băm SHA-256 xem chunk nào đã có trên hệ thống và xin pre-signed URL cho các chunk còn thiếu.",
          en: "Check which SHA-256 chunk hashes already exist and issue pre-signed Object Storage URLs for missing blocks.",
        },
        requestSummary: "{ namespaceId, chunkHashes: ['sha256:...'] }",
        responseSummary:
          "200 OK { existingHashes: [...], uploadUrls: [{ hash, presignedPutUrl }] }",
        idempotencyOrAuthNote: {
          vi: "Cho phép bỏ qua bước upload cho mọi chunk đã tồn tại (client-side deduplication); đọc từ Block Index / Cache.",
          en: "Enables instant deduplication of existing blocks; backed by Block Index Cache + Read Replicas.",
        },
      },
      {
        id: "api-12-commit",
        method: "POST",
        path: "/v1/files/commit",
        summary: {
          vi: "Ghi nhận phiên bản tệp mới với kiểm tra lạc quan `parentRevisionId` và đẩy sự kiện vào Delta Sync Queue.",
          en: "Commit a new file revision with optimistic `parentRevisionId` concurrency check and emit a Delta Sync event.",
        },
        requestSummary:
          "{ namespaceId, path, parentRevisionId, orderedChunkHashes: [...], clientClock }",
        responseSummary:
          "201 Created { fileId, revisionId } | 409 Conflict { serverRevisionId }",
        idempotencyOrAuthNote: {
          vi: "Nếu `parentRevisionId` không khớp phiên bản mới nhất trên Primary SQL, trả 409 để client tạo bản conflict copy.",
          en: "If `parentRevisionId` is stale on Primary SQL, returns 409 Conflict so the client resolves or forks a conflicted copy.",
        },
      },
      {
        id: "api-12-delta",
        method: "GET",
        path: "/v1/sync/delta",
        summary: {
          vi: "Lấy danh sách các thay đổi metadata tăng dần (delta feed) tính từ `cursor` gần nhất của thiết bị.",
          en: "Fetch incremental metadata changes since the device's last acknowledged sync `cursor`.",
        },
        requestSummary: "Query: ?namespaceId=...&cursor=seq_98421",
        responseSummary:
          "200 OK { entries: [...], nextCursor, hasMore }",
        idempotencyOrAuthNote: {
          vi: "Đọc nặng; ưu tiên phục vụ qua Metadata Cache và Read Replicas với chi phí truy vấn thấp.",
          en: "Read-heavy endpoint; served primarily by Metadata Redis Cache and Read Replicas.",
        },
      },
    ],
    dataModel: [
      {
        id: "dm-12-file-revisions",
        name: "file_revisions",
        storageEngine: "Sharded PostgreSQL (Shard by namespace_id) + Read Replicas",
        partitionOrIndexKey: "PRIMARY KEY (namespace_id, file_id, revision_id), INDEX (namespace_id, sync_seq)",
        fields: [
          { name: "namespace_id", type: "UUID", constraint: "PARTITION KEY" },
          { name: "file_id", type: "UUID", constraint: "NOT NULL" },
          { name: "revision_id", type: "BIGINT", constraint: "NOT NULL" },
          { name: "sync_seq", type: "BIGINT", constraint: "NOT NULL, MONOTONIC" },
          { name: "chunk_hashes_json", type: "JSONB", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Đọc delta theo `(namespace_id, sync_seq > cursor)` từ Read Replica; ghi kiểm tra `revision_id` lạc quan trên Primary.",
          en: "Delta reads scan `(namespace_id, sync_seq > cursor)` on Replicas; commits enforce monotonic `revision_id` on Primary.",
        },
      },
      {
        id: "dm-12-block-index",
        name: "block_objects",
        storageEngine: "Distributed Key-Value / SQL Index + Object Storage",
        partitionOrIndexKey: "PRIMARY KEY (sha256_hash)",
        fields: [
          { name: "sha256_hash", type: "CHAR(64)", constraint: "PRIMARY KEY" },
          { name: "byte_size", type: "INTEGER", constraint: "NOT NULL" },
          { name: "storage_bucket_uri", type: "TEXT", constraint: "NOT NULL" },
          { name: "ref_count", type: "INTEGER", constraint: "NOT NULL DEFAULT 1" },
          { name: "created_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
        ],
        accessPattern: {
          vi: "Tra cứu sự tồn tại theo khóa `sha256_hash` O(1); đối tượng blob bất biến nằm trên Object Storage.",
          en: "O(1) existence lookup by `sha256_hash`; immutable binary chunks reside in Object Storage.",
        },
      },
    ],
    baselineArchitecture: {
      id: "var-12-baseline",
      kind: "baseline",
      name: {
        vi: "Kiến trúc Cơ sở: App & Primary SQL Gánh Toàn bộ",
        en: "Baseline: Monolithic Sync Server & Single Primary SQL",
      },
      summary: {
        vi: "Mọi truy vấn metadata, kiểm tra chunk và đồng bộ delta đều đi qua một Sync Server hẹp (6 slots) đánh thẳng vào một Primary SQL DB đơn lẻ.",
        en: "All metadata lookups, chunk checks, and delta sync traffic route through a narrow 6-slot Sync Server straight into a single Primary SQL Database.",
      },
      architecturalHighlights: [
        {
          vi: "Không có Metadata Cache hay Read Replica khiến ~99% tổng lưu lượng đè thẳng lên Primary SQL DB.",
          en: "Lacks Metadata Cache and Read Replicas, forcing ~99% of all requests onto the single Primary SQL instance.",
        },
        {
          vi: "Không tách luồng nhị phân sang Object Storage và thiếu hàng đợi đồng bộ bất đồng bộ nên burst 210 RPS gây bão hòa nhanh.",
          en: "Mixes blob coordination with metadata queries without Object Storage or async brokers, saturating during 210 RPS bursts.",
        },
      ],
      tradeOffSummary: {
        vi: "Nhất quán đơn giản trong một CSDL duy nhất nhưng tắc nghẽn ngay khi nhiều thiết bị cùng đồng bộ buổi sáng.",
        en: "Trivial single-database consistency, but bottlenecks immediately when multiple devices synchronize concurrently.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs12-baseline",
        nodes: [
          {
            id: "client-sync",
            kind: "client",
            label: "Sync Devices",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 100,
              burstRps: 210,
              burstEveryMs: 1500,
              burstDurationMs: 600,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "gw-sync",
            kind: "api_gateway",
            label: "Sync Gateway",
            position: { x: 32, y: 50 },
            config: {
              maxConcurrency: 40,
              maxQueueDepth: 160,
              processingLatencyMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "app-sync",
            kind: "app_server",
            label: "Sync & Metadata Service",
            position: { x: 56, y: 50 },
            config: {
              maxConcurrency: 6,
              maxQueueDepth: 120,
              processingLatencyMs: 24,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "db-metadata",
            kind: "sql_database",
            label: "Metadata SQL Primary",
            position: { x: 82, y: 50 },
            config: {
              maxConcurrency: 5,
              connectionPoolSize: 5,
              maxQueueDepth: 100,
              processingLatencyMs: 22,
              writeRatio: 0.4,
              writeLatencyMs: 42,
            },
          },
        ],
        connections: [
          {
            id: "c-12b-1",
            sourceId: "client-sync",
            targetId: "gw-sync",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-12b-2",
            sourceId: "gw-sync",
            targetId: "app-sync",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-12b-3",
            sourceId: "app-sync",
            targetId: "db-metadata",
            baseLatencyMs: 4,
            protocol: "sql",
          },
        ],
      },
    },
    scaledArchitecture: {
      id: "var-12-scaled",
      kind: "scaled",
      name: {
        vi: "Kiến trúc Mở rộng: Metadata Redis Cache + Read Replica + Object Storage Tách Biệt",
        en: "Scaled: Metadata Redis Cache + Read Replica + Dedicated Chunk Object Storage",
      },
      summary: {
        vi: "Tách luồng nhị phân chunk sang Object Storage qua Sync Service, đồng thời đưa Metadata Cache (Singleflight) + Read Replica gánh hầu hết truy vấn đọc metadata.",
        en: "Separates binary chunk persistence onto Object Storage while serving metadata reads through a Singleflight Redis Cache backed by a weighted Read Replica router.",
      },
      architecturalHighlights: [
        {
          vi: "Redis Metadata Cache hấp thụ ~80% truy vấn cây thư mục và delta cursor, cắt giảm tải Primary DB xuống dưới 10%.",
          en: "Redis Metadata Cache absorbs ~80% of tree and delta cursor queries, dropping Primary DB load ratio below 10%.",
        },
        {
          vi: "Load Balancer định tuyến có trọng số (3:1) ưu tiên đẩy các miss đọc về Metadata Read Replica thay vì Primary SQL.",
          en: "Weighted routing (3:1) directs cache-miss reads predominantly to the Metadata Read Replica.",
        },
        {
          vi: "Dữ liệu khối nhị phân (chunks) được cô lập hoàn toàn sang tầng Object Storage thông lượng cao.",
          en: "Chunk binary data is isolated cleanly onto high-concurrency Object Storage.",
        },
      ],
      tradeOffSummary: {
        vi: "Giảm cực mạnh tải Primary DB và độ trễ p95, nhưng phải chấp nhận độ trễ nhân bản replica lag (~120 ms) khiến một số lần đọc delta ngay sau khi ghi có thể hơi trễ (stale reads).",
        en: "Slashes Primary DB utilization and p95 latency, while introducing bounded replica lag (~120 ms) that requires pinning read-your-own-writes onto Primary when committing.",
      },
      document: {
        schemaVersion: 2,
        presetKey: "cs12-scaled",
        nodes: [
          {
            id: "client-sync",
            kind: "client",
            label: "Sync Devices",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 100,
              burstRps: 210,
              burstEveryMs: 1500,
              burstDurationMs: 600,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "gw-sync",
            kind: "api_gateway",
            label: "Sync Gateway",
            position: { x: 28, y: 50 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 180,
              processingLatencyMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "cache-meta",
            kind: "cache",
            label: "Metadata Redis Cache",
            position: { x: 48, y: 30 },
            config: {
              hitRate: 0.8,
              hitLatencyMs: 2,
              missLatencyMs: 10,
              capacity: 256,
              ttlMs: 12000,
              evictionPolicy: "lru",
              writePolicy: "read_through",
              singleflightEnabled: true,
              missTargetNodeId: "lb-meta-db",
              keySpaceSize: 48,
            },
          },
          {
            id: "lb-meta-db",
            kind: "load_balancer",
            label: "Metadata DB Router",
            position: { x: 66, y: 30 },
            config: {
              strategy: "weighted_round_robin",
            },
          },
          {
            id: "db-metadata",
            kind: "sql_database",
            label: "Metadata SQL Primary",
            position: { x: 86, y: 18 },
            config: {
              maxConcurrency: 16,
              connectionPoolSize: 16,
              maxQueueDepth: 120,
              processingLatencyMs: 14,
              writeRatio: 0.4,
              writeLatencyMs: 26,
              weight: 1,
            },
          },
          {
            id: "db-replica",
            kind: "database_replica",
            label: "Metadata Read Replica",
            position: { x: 86, y: 44 },
            config: {
              maxConcurrency: 20,
              connectionPoolSize: 20,
              processingLatencyMs: 9,
              replicaLagMs: 120,
              weight: 3,
              isTerminal: true,
            },
          },
          {
            id: "app-sync",
            kind: "app_server",
            label: "Chunk Block Service",
            position: { x: 52, y: 74 },
            config: {
              maxConcurrency: 20,
              maxQueueDepth: 140,
              processingLatencyMs: 12,
              strategy: "round_robin",
            },
          },
          {
            id: "obj-chunks",
            kind: "object_storage",
            label: "Chunk Object Storage",
            position: { x: 86, y: 74 },
            config: {
              maxConcurrency: 40,
              maxQueueDepth: 180,
              processingLatencyMs: 20,
              latencyDistribution: "lognormal",
              latencyJitterMs: 5,
              isTerminal: true,
            },
          },
        ],
        connections: [
          {
            id: "c-12s-1",
            sourceId: "client-sync",
            targetId: "gw-sync",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-12s-2",
            sourceId: "gw-sync",
            targetId: "cache-meta",
            baseLatencyMs: 2,
            protocol: "cache",
          },
          {
            id: "c-12s-3",
            sourceId: "cache-meta",
            targetId: "lb-meta-db",
            baseLatencyMs: 2,
            protocol: "sql",
          },
          {
            id: "c-12s-4",
            sourceId: "lb-meta-db",
            targetId: "db-metadata",
            baseLatencyMs: 3,
            protocol: "sql",
            weight: 1,
          },
          {
            id: "c-12s-5",
            sourceId: "lb-meta-db",
            targetId: "db-replica",
            baseLatencyMs: 3,
            protocol: "sql",
            weight: 3,
          },
          {
            id: "c-12s-6",
            sourceId: "gw-sync",
            targetId: "app-sync",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-12s-7",
            sourceId: "app-sync",
            targetId: "obj-chunks",
            baseLatencyMs: 4,
            protocol: "http",
          },
        ],
      },
    },
    alternativeArchitectures: [
      {
        id: "var-12-alt-async-broker",
        kind: "alternative",
        name: {
          vi: "Phương án thay thế: Async Delta Sync Broker + Sync Workers + Read Replica",
          en: "Alternative: Async Delta Sync Broker + Dedicated Workers + Read Replica",
        },
        summary: {
          vi: "Dùng Message Broker và cụm Sync Workers xử lý bất đồng bộ việc phát tán thay đổi delta và kiểm tra trùng lặp chunk tới Object Storage, kết hợp Metadata Read Replica chia tải đọc SQL.",
          en: "Uses an async Delta Sync Message Broker and Worker pool to offload chunk deduplication and fanout notifications toward Object Storage, paired with a Metadata Read Replica.",
        },
        architecturalHighlights: [
          {
            vi: "Không phụ thuộc tầng Redis Cache (giảm nỗi lo cache invalidation phức tạp khi chia sẻ thư mục nhiều người).",
            en: "Eliminates complex shared-folder cache invalidation logic by leaning on Read Replicas and async queues.",
          },
          {
            vi: "Delta Sync Broker san phẳng đỉnh tải buổi sáng và kích hoạt xử lý nền bất đồng bộ qua Worker.",
            en: "Delta Sync Broker absorbs morning bursts and dispatches background deduplication and notification work to Workers.",
          },
        ],
        tradeOffSummary: {
          vi: "Đơn giản hóa đồng bộ nhất quán cây thư mục chia sẻ do không phải xóa cache đa khóa, nhưng tải trên Read Replica cao hơn và cần theo dõi consumer lag trên Broker.",
          en: "Simplifies shared-folder consistency without multi-key cache invalidation, at the cost of higher Read Replica query volume and broker consumer lag monitoring.",
        },
        document: {
          schemaVersion: 2,
          presetKey: "cs12-alt-broker",
          nodes: [
            {
              id: "client-sync",
              kind: "client",
              label: "Sync Devices",
              position: { x: 10, y: 50 },
              config: {
                arrivalKind: "burst",
                rps: 100,
                burstRps: 210,
                burstEveryMs: 1500,
                burstDurationMs: 600,
                requestTimeoutMs: 4000,
              },
            },
            {
              id: "gw-sync",
              kind: "api_gateway",
              label: "Sync Gateway",
              position: { x: 28, y: 50 },
              config: {
                maxConcurrency: 48,
                maxQueueDepth: 180,
                processingLatencyMs: 4,
                strategy: "round_robin",
              },
            },
            {
              id: "app-sync",
              kind: "app_server",
              label: "Metadata Service",
              position: { x: 52, y: 28 },
              config: {
                maxConcurrency: 20,
                maxQueueDepth: 140,
                processingLatencyMs: 12,
                strategy: "round_robin",
              },
            },
            {
              id: "db-metadata",
              kind: "sql_database",
              label: "Metadata SQL Primary",
              position: { x: 84, y: 18 },
              config: {
                maxConcurrency: 16,
                connectionPoolSize: 16,
                maxQueueDepth: 120,
                processingLatencyMs: 14,
                writeRatio: 0.4,
                writeLatencyMs: 26,
              },
            },
            {
              id: "db-replica",
              kind: "database_replica",
              label: "Metadata Read Replica",
              position: { x: 84, y: 44 },
              config: {
                maxConcurrency: 20,
                connectionPoolSize: 20,
                processingLatencyMs: 9,
                replicaLagMs: 120,
                isTerminal: true,
              },
            },
            {
              id: "mq-delta",
              kind: "message_broker",
              label: "Delta Sync Broker",
              position: { x: 48, y: 76 },
              config: {
                maxConcurrency: 32,
                maxQueueDepth: 400,
                processingLatencyMs: 4,
                partitionCount: 6,
                consumerCount: 4,
                deliverySemantics: "at_least_once",
                maxDeliveryAttempts: 3,
                dlqEnabled: true,
              },
            },
            {
              id: "wrk-sync",
              kind: "worker",
              label: "Dedup & Fanout Workers",
              position: { x: 68, y: 76 },
              config: {
                maxConcurrency: 24,
                maxQueueDepth: 160,
                processingLatencyMs: 14,
              },
            },
            {
              id: "obj-chunks",
              kind: "object_storage",
              label: "Chunk Object Storage",
              position: { x: 88, y: 76 },
              config: {
                maxConcurrency: 40,
                maxQueueDepth: 180,
                processingLatencyMs: 20,
                isTerminal: true,
              },
            },
          ],
          connections: [
            {
              id: "c-12a-1",
              sourceId: "client-sync",
              targetId: "gw-sync",
              baseLatencyMs: 4,
              protocol: "http",
            },
            {
              id: "c-12a-2",
              sourceId: "gw-sync",
              targetId: "app-sync",
              baseLatencyMs: 3,
              protocol: "http",
            },
            {
              id: "c-12a-3",
              sourceId: "app-sync",
              targetId: "db-metadata",
              baseLatencyMs: 3,
              protocol: "sql",
            },
            {
              id: "c-12a-4",
              sourceId: "app-sync",
              targetId: "db-replica",
              baseLatencyMs: 3,
              protocol: "sql",
            },
            {
              id: "c-12a-5",
              sourceId: "gw-sync",
              targetId: "mq-delta",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-12a-6",
              sourceId: "mq-delta",
              targetId: "wrk-sync",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-12a-7",
              sourceId: "wrk-sync",
              targetId: "obj-chunks",
              baseLatencyMs: 4,
              protocol: "http",
            },
          ],
        },
      },
    ],
    bottleneckAnalysis: [
      {
        id: "bn-12-primary-db",
        component: {
          vi: "Primary Metadata SQL Database",
          en: "Primary Metadata SQL Database",
        },
        symptom: {
          vi: "Tỷ lệ tải dồn vào Primary DB đạt ~99% (`primaryDbLoadRatio ~ 0.99`) và hàng đợi SQL tăng cao khi burst 210 RPS.",
          en: "Primary DB load ratio sits near 99% (`primaryDbLoadRatio ~ 0.99`) with heavy queuing during 210 RPS bursts.",
        },
        rootCause: {
          vi: "Toàn bộ lưu lượng đọc delta, kiểm tra hash tồn tại và ghi metadata đều đi qua một node Primary SQL có pool hẹp (5 connections).",
          en: "Every delta check, hash lookup, and revision commit hits a single Primary SQL instance with a tight 5-connection pool.",
        },
        mitigation: {
          vi: "Đưa Redis Metadata Cache + Read Replica vào gánh tải đọc và tách luồng chunk sang Object Storage.",
          en: "Offload reads to a Redis Metadata Cache and Read Replica while routing binary chunk flows to Object Storage.",
        },
      },
      {
        id: "bn-12-sync-server-pool",
        component: {
          vi: "Sync & Metadata Service Concurrency",
          en: "Sync & Metadata Service Thread Pool",
        },
        symptom: {
          vi: "Độ trễ p95 vượt quá 140 ms trong pha burst 600 ms vì `app-sync` chỉ có 6 slots và xử lý mất 24 ms.",
          en: "p95 latency climbs above 140 ms during 600 ms burst windows due to a 6-slot, 24 ms `app-sync` bottleneck.",
        },
        rootCause: {
          vi: "Một node ứng dụng duy nhất làm cả điều phối chunk lẫn xử lý metadata đồng bộ.",
          en: "A single under-provisioned app tier handles both heavy chunk coordination and synchronous metadata queries.",
        },
        mitigation: {
          vi: "Tăng concurrency trên `app-sync`, tách chunk sang Object Storage hoặc đẩy thông báo delta qua Message Broker + Worker.",
          en: "Scale `app-sync` concurrency, separate chunk storage onto Object Storage, or offload delta fanout via a Message Broker + Worker pool.",
        },
      },
      {
        id: "bn-12-hot-namespace",
        component: {
          vi: "Thư mục Doanh nghiệp Lớn (Shared Enterprise Namespace)",
          en: "High-Fanout Shared Enterprise Folders",
        },
        symptom: {
          vi: "Một sự kiện sửa tệp trong thư mục chung của 1,000 nhân viên kích hoạt 1,000 yêu cầu `/delta` đồng thời.",
          en: "One edit inside a 1,000-member shared enterprise folder triggers 1,000 simultaneous `/delta` pulls.",
        },
        rootCause: {
          vi: "Shard SQL theo `namespace_id` dẫn tới hot shard nếu không có cache cho feed delta.",
          en: "Sharding strictly by `namespace_id` concentrates fanout reads onto a single shard unless cached.",
        },
        mitigation: {
          vi: "Cache phản hồi `/delta` theo `(namespace_id, cursor)` trên Redis kết hợp Singleflight và gửi thông báo theo batch có jitter.",
          en: "Cache `(namespace_id, cursor)` responses in Redis with Singleflight and jitter push notifications across subscribed clients.",
        },
      },
    ],
    failureScenarios: [
      {
        id: "fs-12-morning-burst",
        title: {
          vi: "Bão Đồng bộ Buổi sáng (2.2x Traffic Burst)",
          en: "Morning Workstation Sync Burst (2.2x Multiplier)",
        },
        description: {
          vi: "Lưu lượng đồng bộ tăng đột ngột gấp 2.2 lần tại t=1400ms khi hàng loạt máy tính thức dậy kết nối lại.",
          en: "Applies a 2.2x traffic multiplier on client devices at t=1400ms simulating morning workstation wake-ups.",
        },
        expectedImpact: {
          vi: "Kiến trúc cơ sở bị tràn hàng đợi tại Sync Service và Primary DB; các kiến trúc tách lớp giữ p95 ổn định và không làm sập DB chính.",
          en: "Baseline saturates Sync Service and Primary DB queues; decoupled topologies sustain throughput without overloading Primary SQL.",
        },
        mitigationStrategy: {
          vi: "Dùng Metadata Cache, Read Replica và hàng đợi Delta Broker để hấp thụ xung nhịp đồng bộ.",
          en: "Use Metadata Caching, Read Replicas, and Delta Brokers to absorb synchronized client reconnect bursts.",
        },
        faults: [
          {
            id: "flt-12-burst",
            kind: "traffic_burst",
            targetSelector: { by: "node_kind", nodeKind: "client", index: 0 },
            startAtMs: 1400,
            magnitude: 2.2,
          },
        ],
      },
      {
        id: "fs-12-replica-lag",
        title: {
          vi: "Read Replica Chậm Đồng bộ (4x Latency Spike)",
          en: "Metadata Read Replica 4x Latency & Lag Spike",
        },
        description: {
          vi: "Bản sao đọc Metadata gặp chậm trễ gấp 4 lần từ t=1600ms làm tăng xác suất stale read.",
          en: "Metadata Read Replica suffers a 4x latency spike starting at t=1600ms, elevating replication lag and stale reads.",
        },
        expectedImpact: {
          vi: "Thiết bị khác có thể nhận chậm danh sách tệp mới vài trăm ms (eventual consistency), nhưng các phiên ghi vẫn an toàn trên Primary SQL.",
          en: "Sibling devices experience brief eventual-consistency lag on delta polls while primary revision commits remain strongly consistent.",
        },
        mitigationStrategy: {
          vi: "Gắn Read-Your-Own-Writes token cho thiết bị vừa ghi để đọc thẳng từ Primary/Cache nóng khi cần dữ liệu mới nhất.",
          en: "Pass a monotonic `minSyncSeq` token so a writing client routes read-your-own-writes queries to Primary or an updated cache until replicas catch up.",
        },
        faults: [
          {
            id: "flt-12-rep-slow",
            kind: "latency_spike",
            targetSelector: { by: "node_kind", nodeKind: "database_replica", index: 0 },
            startAtMs: 1600,
            magnitude: 4,
          },
        ],
      },
    ],
    securityConsiderations: [
      {
        id: "sec-12-dedup-oracle",
        threat: {
          vi: "Lỗ hổng Side-Channel từ Deduplication Toàn cục (Cross-Tenant Hash Oracle)",
          en: "Cross-Tenant Deduplication Side-Channel (Hash Probing Oracle)",
        },
        impact: {
          vi: "Kẻ tấn công thử gửi SHA-256 của một tài liệu nhạy cảm để kiểm tra xem người dùng khác có từng tải lên chưa.",
          en: "An attacker probes `/blocks/exists` with a known SHA-256 hash to infer whether another tenant possesses a confidential file.",
        },
        defense: {
          vi: "Phân vùng phạm vi deduplication theo từng `tenant_id` / `namespace_id` (scoped dedup) hoặc yêu cầu Proof-of-Ownership trước khi bỏ qua upload.",
          en: "Scope deduplication strictly within a `tenant_id`/`namespace_id` boundary or enforce cryptographic Proof-of-Ownership challenges.",
        },
      },
      {
        id: "sec-12-at-rest-encryption",
        threat: {
          vi: "Lộ nội dung chunk khi Object Storage bị rò rỉ",
          en: "Unauthorized Object Storage Dump Exposing File Contents",
        },
        impact: {
          vi: "Toàn bộ khối nhị phân của khách hàng có thể bị đọc nếu bucket bị cấu hình sai quyền.",
          en: "Misconfigured object storage buckets could expose raw user file chunks.",
        },
        defense: {
          vi: "Mã hóa Envelope Encryption (AES-256-GCM) theo khóa riêng của từng tệp/tenant được quản lý trong KMS trước khi ghi xuống Object Storage.",
          en: "Encrypt blocks using Envelope Encryption (AES-256-GCM) with per-tenant/per-file keys managed inside a dedicated KMS.",
        },
      },
      {
        id: "sec-12-acl-sync",
        threat: {
          vi: "Rò rỉ metadata sau khi bị thu hồi quyền chia sẻ thư mục",
          en: "Stale Access Control Lists on Cached Shared Folders",
        },
        impact: {
          vi: "Thành viên đã bị xóa khỏi thư mục vẫn đọc được delta feed từ cache cũ.",
          en: "Revoked collaborators continue reading folder delta feeds from stale cached ACLs.",
        },
        defense: {
          vi: "Kiểm tra ACL từ nguồn đáng tin cậy (hoặc push invalidation đồng bộ tức thì theo `acl_version`) trước khi trả dữ liệu `/delta` và khóa pre-signed URL.",
          en: "Validate permissions against versioned ACL checks (`acl_version` invalidation) prior to issuing delta entries or chunk download URLs.",
        },
      },
    ],
    costAndComplexity: {
      costDrivers: [
        {
          vi: "Dung lượng Object Storage tăng tuyến tính theo lịch sử phiên bản tệp (versioning) ngay cả khi bật deduplication.",
          en: "Object Storage capacity scaling with multi-version retention even after chunk deduplication.",
        },
        {
          vi: "Cụm SQL Sharded + Read Replicas và cụm Redis Metadata Cache để giữ độ trễ duyệt thư mục dưới ngưỡng tương tác.",
          en: "Sharded SQL clusters, Read Replicas, and distributed Redis clusters sustaining low-latency metadata tree operations.",
        },
      ],
      operationalComplexityNotes: [
        {
          vi: "Thu hồi rác (Garbage Collection) cho chunk hết tham chiếu phải chạy cực kỳ cẩn thận để tránh xóa nhầm chunk đang có người vừa tái sử dụng (race condition với dedup).",
          en: "Garbage Collection of unreferenced chunks must guard against race conditions where a concurrent upload re-references a block mid-sweep.",
        },
        {
          vi: "Giải quyết xung đột sửa tệp đồng thời (conflict copy vs merge) và giữ thứ tự `sync_seq` nhất quán khi shard SQL đòi hỏi thiết kế khóa phân vùng chuẩn.",
          en: "Handling concurrent edit conflicts (conflicted copies vs OT/CRDT merges) and monotonic `sync_seq` ordering per namespace adds substantial client/server state complexity.",
        },
      ],
      sizingGuidance: {
        vi: "Đặt kích thước chunk ở mức 4 MB để cân bằng giữa hiệu quả deduplication/delta sync và chi phí kích thước bản ghi `chunk_hashes_json` trên Metadata SQL.",
        en: "Size chunks around 4 MB to balance delta-sync granularity against metadata row bloat in `chunk_hashes_json`.",
      },
      pricingAssumptionNote: {
        vi: "Các con số USD/tháng trong mô phỏng sử dụng công thức đơn vị giáo dục của SystemVerse để so sánh đánh đổi kiến trúc, không phải bảng giá Cloud thực tế.",
        en: "Monthly USD figures are produced by SystemVerse's educational unit cost model for trade-off comparison and do not reflect live cloud vendor pricing.",
      },
    },
    practiceChallenge: {
      id: "ch-12-sustain-metadata-sync",
      title: {
        vi: "Thử thách: Giữ Độ trễ Metadata & Thông lượng Đồng bộ dưới Burst 210 RPS",
        en: "Challenge: Sustain Metadata Latency & Sync Throughput Under Burst",
      },
      prompt: {
        vi: "Kiến trúc khởi điểm đang dồn ~99% tải vào một Primary SQL DB (5 connections) qua Sync Server hẹp (6 slots), làm p95 vượt ~140 ms khi burst 210 RPS. Hãy bổ sung các thành phần giảm tải đọc (Metadata Cache / Read Replica / Async Delta Broker + Object Storage) và điều chỉnh tham số sao cho `primaryDbLoadRatio <= 0.35`, `p95LatencyMs <= 90 ms` và `peakNodeUtilization <= 0.75`.",
        en: "The starter architecture forces ~99% of requests through a narrow 6-slot Sync Server into a 5-connection Primary SQL DB, pushing p95 above ~140 ms during 210 RPS bursts. Add caching/replica or async broker + object storage modules and tune parameters to achieve primaryDbLoadRatio <= 0.35, p95LatencyMs <= 90 ms, and peakNodeUtilization <= 0.75.",
      },
      scenarioDescription: {
        vi: "Lưu lượng burst chu kỳ 100 -> 210 RPS trong 4.5 giây mô phỏng đợt đồng bộ tập tin đồng loạt buổi sáng.",
        en: "Periodic burst traffic surging from 100 to 210 RPS over 4.5 seconds simulating morning device sync waves.",
      },
      seed: 1212,
      durationMs: 4500,
      trafficOverride: {
        arrivalKind: "burst",
        rps: 100,
        burstRps: 210,
        burstEveryMs: 1500,
        burstDurationMs: 600,
        requestTimeoutMs: 4000,
      },
      faultRules: [],
      starterDocument: {
        schemaVersion: 2,
        presetKey: "cs12-challenge-starter",
        nodes: [
          {
            id: "client-sync",
            kind: "client",
            label: "Sync Clients",
            position: { x: 10, y: 50 },
            config: {
              arrivalKind: "burst",
              rps: 100,
              burstRps: 210,
              burstEveryMs: 1500,
              burstDurationMs: 600,
              requestTimeoutMs: 4000,
            },
          },
          {
            id: "gw-sync",
            kind: "api_gateway",
            label: "Sync Gateway",
            position: { x: 30, y: 50 },
            config: {
              maxConcurrency: 48,
              maxQueueDepth: 180,
              processingLatencyMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "app-sync",
            kind: "app_server",
            label: "Sync & Metadata Service",
            position: { x: 56, y: 50 },
            config: {
              maxConcurrency: 6,
              maxQueueDepth: 120,
              processingLatencyMs: 24,
              latencyDistribution: "normal",
              latencyJitterMs: 4,
              strategy: "round_robin",
            },
          },
          {
            id: "db-metadata",
            kind: "sql_database",
            label: "Metadata SQL Primary",
            position: { x: 84, y: 50 },
            config: {
              maxConcurrency: 5,
              connectionPoolSize: 5,
              maxQueueDepth: 100,
              processingLatencyMs: 22,
              writeRatio: 0.4,
              writeLatencyMs: 42,
            },
          },
        ],
        connections: [
          {
            id: "c-cl-gw",
            sourceId: "client-sync",
            targetId: "gw-sync",
            baseLatencyMs: 4,
            protocol: "http",
          },
          {
            id: "c-gw-app",
            sourceId: "gw-sync",
            targetId: "app-sync",
            baseLatencyMs: 3,
            protocol: "http",
          },
          {
            id: "c-app-db",
            sourceId: "app-sync",
            targetId: "db-metadata",
            baseLatencyMs: 4,
            protocol: "sql",
          },
        ],
      },
      optionalModules: [
        {
          id: "mod-meta-cache-obj",
          label: {
            vi: "Metadata Redis Cache + Tách Chunk Object Storage",
            en: "Metadata Redis Cache + Dedicated Chunk Object Storage",
          },
          description: {
            vi: "Chèn Redis Cache (80% hit rate, Singleflight) phía trước Router DB và tách luồng chunk trên `app-sync` sang Object Storage thay vì Primary SQL.",
            en: "Add an 80%-hit Singleflight Redis Metadata Cache ahead of the DB tier and redirect `app-sync` chunk operations to dedicated Object Storage.",
          },
          tradeOffNote: {
            vi: "Cắt giảm tức thì phần lớn truy vấn đọc và luồng blob khỏi Primary SQL, đổi lại cần cơ chế vô hiệu hóa cache khi ghi tệp mới.",
            en: "Immediately removes most reads and blob traffic from Primary SQL while requiring cache invalidation on new file commits.",
          },
          removeConnectionIds: ["c-app-db"],
          addNodes: [
            {
              id: "cache-meta",
              kind: "cache",
              label: "Metadata Redis Cache",
              position: { x: 48, y: 26 },
              config: {
                hitRate: 0.8,
                hitLatencyMs: 2,
                missLatencyMs: 10,
                capacity: 256,
                ttlMs: 12000,
                evictionPolicy: "lru",
                writePolicy: "read_through",
                singleflightEnabled: true,
                missTargetNodeId: "db-metadata",
                keySpaceSize: 48,
              },
            },
            {
              id: "obj-chunks",
              kind: "object_storage",
              label: "Chunk Object Storage",
              position: { x: 84, y: 76 },
              config: {
                maxConcurrency: 40,
                maxQueueDepth: 180,
                processingLatencyMs: 20,
                latencyDistribution: "lognormal",
                latencyJitterMs: 5,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            {
              id: "c-gw-cache",
              sourceId: "gw-sync",
              targetId: "cache-meta",
              baseLatencyMs: 2,
              protocol: "cache",
            },
            {
              id: "c-cache-db",
              sourceId: "cache-meta",
              targetId: "db-metadata",
              baseLatencyMs: 3,
              protocol: "sql",
            },
            {
              id: "c-app-obj",
              sourceId: "app-sync",
              targetId: "obj-chunks",
              baseLatencyMs: 4,
              protocol: "http",
            },
          ],
        },
        {
          id: "mod-meta-read-replica",
          label: {
            vi: "Metadata Read Replica (Chia tải Đọc SQL)",
            en: "Metadata Read Replica",
          },
          description: {
            vi: "Thêm bản sao chỉ đọc (Read Replica) nhận truy vấn đọc metadata từ `app-sync` để giảm 50% tải đánh trực tiếp vào Primary SQL.",
            en: "Add a Metadata Read Replica attached to `app-sync` to offload half of direct metadata SQL queries from Primary SQL.",
          },
          tradeOffNote: {
            vi: "Giảm áp lực đọc trên Primary SQL với chi phí 1 bản sao SQL, nhưng có thể xuất hiện replica lag nhỏ (~120 ms).",
            en: "Relieves Primary SQL read pressure at the cost of a replica instance and ~120 ms eventual replication lag.",
          },
          addNodes: [
            {
              id: "db-replica",
              kind: "database_replica",
              label: "Metadata Read Replica",
              position: { x: 84, y: 26 },
              config: {
                maxConcurrency: 20,
                connectionPoolSize: 20,
                processingLatencyMs: 9,
                replicaLagMs: 120,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            {
              id: "c-app-rep",
              sourceId: "app-sync",
              targetId: "db-replica",
              baseLatencyMs: 3,
              protocol: "sql",
            },
          ],
        },
        {
          id: "mod-async-sync-broker",
          label: {
            vi: "Hàng đợi Delta Sync Broker & Sync Workers",
            en: "Async Delta Sync Broker & Workers",
          },
          description: {
            vi: "Tách luồng đồng bộ delta và kiểm tra block sang Message Broker + Worker + Object Storage để giải phóng hoàn toàn đường dẫn SQL chính.",
            en: "Offload delta fanout and block deduplication checks to a Message Broker, Sync Worker pool, and Object Storage.",
          },
          tradeOffNote: {
            vi: "Chấp nhận mô hình xử lý bất đồng bộ cho thông báo đồng bộ và thêm chi phí Broker/Worker, đổi lại khả năng đệm burst tuyệt vời.",
            en: "Adopts async event-driven sync delivery with Broker/Worker overhead in exchange for strong burst absorption.",
          },
          addNodes: [
            {
              id: "mq-delta",
              kind: "message_broker",
              label: "Delta Sync Broker",
              position: { x: 48, y: 76 },
              config: {
                maxConcurrency: 32,
                maxQueueDepth: 400,
                processingLatencyMs: 4,
                partitionCount: 6,
                consumerCount: 4,
                deliverySemantics: "at_least_once",
                maxDeliveryAttempts: 3,
                dlqEnabled: true,
              },
            },
            {
              id: "wrk-sync",
              kind: "worker",
              label: "Sync & Dedup Workers",
              position: { x: 66, y: 76 },
              config: {
                maxConcurrency: 24,
                maxQueueDepth: 160,
                processingLatencyMs: 14,
              },
            },
            {
              id: "obj-broker-chunks",
              kind: "object_storage",
              label: "Chunk Blob Storage",
              position: { x: 84, y: 76 },
              config: {
                maxConcurrency: 40,
                maxQueueDepth: 180,
                processingLatencyMs: 20,
                isTerminal: true,
              },
            },
          ],
          addConnections: [
            {
              id: "c-gw-mq",
              sourceId: "gw-sync",
              targetId: "mq-delta",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-mq-wrk",
              sourceId: "mq-delta",
              targetId: "wrk-sync",
              baseLatencyMs: 2,
              protocol: "amqp",
            },
            {
              id: "c-wrk-obj",
              sourceId: "wrk-sync",
              targetId: "obj-broker-chunks",
              baseLatencyMs: 4,
              protocol: "http",
            },
          ],
        },
      ],
      parameterLevers: [
        {
          id: "lever-12-app-conc",
          label: {
            vi: "Concurrency của Sync Service",
            en: "Sync Service Max Concurrency",
          },
          description: {
            vi: "Số slot xử lý đồng thời trên Sync & Metadata Service.",
            en: "Concurrent request slots on Sync & Metadata Service.",
          },
          controlType: "range",
          targetNodeId: "app-sync",
          configKey: "maxConcurrency",
          defaultValue: 6,
          min: 6,
          max: 28,
          step: 2,
          unit: "slots",
        },
        {
          id: "lever-12-app-lat",
          label: {
            vi: "Tối ưu thời gian xử lý Sync Service (ms)",
            en: "Sync Service Processing Latency (ms)",
          },
          description: {
            vi: "Giảm độ trễ xử lý khi tách logic đóng gói chunk nặng ra khỏi Sync API.",
            en: "Effective service latency after separating heavy chunk hashing from Sync API handlers.",
          },
          controlType: "range",
          targetNodeId: "app-sync",
          configKey: "processingLatencyMs",
          defaultValue: 24,
          min: 10,
          max: 24,
          step: 2,
          unit: "ms",
        },
        {
          id: "lever-12-db-pool",
          label: {
            vi: "Connection Pool của Metadata SQL Primary",
            en: "Primary Metadata SQL Connection Pool",
          },
          description: {
            vi: "Số kết nối tối đa vào Primary SQL Database.",
            en: "Maximum concurrent database connections on Primary Metadata SQL.",
          },
          controlType: "range",
          targetNodeId: "db-metadata",
          configKey: "connectionPoolSize",
          defaultValue: 5,
          min: 5,
          max: 24,
          step: 1,
          unit: "conns",
        },
      ],
      criteria: {
        minSettledRequests: 250,
        maxPrimaryDbLoadRatio: 0.35,
        maxP95LatencyMs: 90,
        maxErrorRate: 0.02,
        maxPeakNodeUtilization: 0.75,
        minCompletedRps: 120,
      },
      verifiedSolutions: [
        {
          id: "sol-12-cache-obj",
          name: {
            vi: "Giải pháp A: Metadata Redis Cache + Object Storage + Tinh chỉnh Sync Pool",
            en: "Solution A: Metadata Redis Cache + Object Storage + Tuned Sync Concurrency",
          },
          summary: {
            vi: "Dùng Redis Metadata Cache gánh ~80% đọc metadata, tách chunk sang Object Storage và tăng concurrency/pool, đẩy `primaryDbLoadRatio` xuống ~0.10.",
            en: "Adds a Redis Metadata Cache absorbing ~80% of reads, routes chunk operations to Object Storage, and scales Sync/DB pools, dropping `primaryDbLoadRatio` to ~0.10.",
          },
          tradeOffAnalysis: {
            vi: "Giảm tải Primary SQL sâu nhất (~10% tổng request) và giữ hạ tầng gọn, nhưng cần quản lý vô hiệu hóa khóa cache khi có commit tệp mới.",
            en: "Achieves the lowest Primary DB load (~10% of requests) with a compact footprint, while requiring explicit cache invalidation on file revisions.",
          },
          activeModuleIds: ["mod-meta-cache-obj"],
          leverValues: {
            "lever-12-app-conc": 20,
            "lever-12-app-lat": 12,
            "lever-12-db-pool": 16,
          },
        },
        {
          id: "sol-12-broker-replica",
          name: {
            vi: "Giải pháp B: Async Delta Sync Broker + Sync Workers + Metadata Read Replica",
            en: "Solution B: Async Delta Sync Broker + Workers + Metadata Read Replica",
          },
          summary: {
            vi: "Tách luồng đồng bộ & dedup chunk sang Message Broker + Worker + Object Storage và gắn Read Replica chia đôi tải đọc cho Primary SQL.",
            en: "Offloads delta sync and chunk checks to a Message Broker + Worker + Object Storage pipeline while pairing a Metadata Read Replica to halve Primary SQL reads.",
          },
          tradeOffAnalysis: {
            vi: "Tránh hoàn toàn phức tạp của cache invalidation trên thư mục chia sẻ và đạt p95 rất thấp (~60 ms), nhưng thêm chi phí vận hành Broker/Worker và chấp nhận replica lag ~120 ms.",
            en: "Avoids shared-folder cache invalidation complexity and achieves low p95 (~60 ms), at the trade-off of Broker/Worker operational complexity and ~120 ms replica lag.",
          },
          activeModuleIds: ["mod-meta-read-replica", "mod-async-sync-broker"],
          leverValues: {
            "lever-12-app-conc": 20,
            "lever-12-app-lat": 12,
            "lever-12-db-pool": 16,
          },
        },
      ],
      tradeOffReflection: {
        vi: "So sánh hai hướng tiếp cận: Giải pháp A ưu tiên Redis Metadata Cache (cắt ~90% tải DB chính, ít thành phần bất đồng bộ hơn); Giải pháp B ưu tiên Read Replica + Async Sync Broker để san phẳng burst mà không phải giải bài toán cache invalidation cho cây thư mục chia sẻ.",
        en: "Compare both designs: Solution A uses Redis Metadata Caching to slash Primary DB traffic by ~90% with fewer moving parts, whereas Solution B combines Read Replicas with an Async Sync Broker to absorb bursts without complex shared-folder cache invalidation.",
      },
    },
    quiz: [
      {
        id: "q-12-1",
        conceptTag: "chunk-deduplication",
        question: {
          vi: "Cơ chế Content-Addressed Deduplication trong Cloud File Storage hoạt động dựa trên nguyên lý nào?",
          en: "How does Content-Addressed Deduplication work in a Cloud File Storage architecture?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Định danh mỗi phân đoạn (chunk) bằng mã băm nội dung (như SHA-256); nếu mã băm đã tồn tại trên Block Index thì không cần tải lên lại byte của chunk đó.",
              en: "Each chunk is addressed by its cryptographic content hash (e.g., SHA-256); if the hash already exists in the Block Index, re-uploading those chunk bytes is skipped.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Xóa các tệp trùng tên trên máy người dùng mà không kiểm tra nội dung.",
              en: "Deletes files with duplicate filenames on the user's disk without inspecting content.",
            },
            whyWrong: {
              vi: "Tên tệp giống nhau hoàn toàn có thể chứa nội dung khác nhau.",
              en: "Identical filenames across folders or users frequently contain completely different bytes.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Lưu toàn bộ nội dung nhị phân của tệp trực tiếp vào cột BLOB trong bảng Metadata SQL.",
              en: "Stores raw binary file chunks inside BLOB columns of the Metadata SQL table.",
            },
            whyWrong: {
              vi: "Lưu blob vào SQL làm phình database và mất khả năng mở rộng tách biệt Metadata/Blob.",
              en: "Storing binary blobs inside SQL breaks metadata/storage separation and bottlenecks relational IOPS.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Băm nội dung biến chunk thành đối tượng bất biến gắn với SHA-256; nhờ đó cả nhiều phiên bản tệp lẫn nhiều tệp giống nhau chỉ cần lưu 1 bản sao vật lý trên Object Storage.",
          en: "Addressing chunks by SHA-256 makes blocks immutable and shareable, allowing edits and duplicate files to reference existing blocks on Object Storage.",
        },
      },
      {
        id: "q-12-2",
        conceptTag: "delta-sync",
        question: {
          vi: "Khi người dùng chỉ sửa 1 trang trong tài liệu PDF/Word dung lượng 80 MB, kỹ thuật Delta Sync giúp tiết kiệm băng thông như thế nào?",
          en: "When a user edits just 1 page of an 80 MB document, how does chunk-based Delta Sync save upload bandwidth?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Client chỉ tải lên các chunk (~4 MB) bị thay đổi hash cùng danh sách hash mới, còn các chunk không đổi vẫn tham chiếu lại bản cũ.",
              en: "The client uploads only the modified ~4 MB chunks plus the updated manifest hash list, reusing all unchanged chunks.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Server tải ngược 80 MB về trình duyệt rồi nén lại thành file ZIP.",
              en: "The server downloads the 80 MB file back to the browser and re-zips it.",
            },
            whyWrong: {
              vi: "Làm vậy còn tốn gấp đôi băng thông thay vì truyền phần chênh lệch.",
              en: "Re-downloading the full file would waste bandwidth rather than transmitting only deltas.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Tắt đồng bộ cho mọi tệp có kích thước lớn hơn 10 MB.",
              en: "Disables synchronization for any file exceeding 10 MB.",
            },
            whyWrong: {
              vi: "Delta sync được sinh ra chính để đồng bộ hiệu quả các tệp lớn.",
              en: "Delta sync exists specifically to keep large file updates fast and lightweight.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Bằng cách chia tệp thành các chunk nhỏ (hoặc Content-Defined Chunking chống lệch offset khi chèn dữ liệu), phần lớn chunk giữ nguyên mã băm cũ và không phải truyền lại qua mạng.",
          en: "Splitting files into small chunks (especially with Content-Defined Chunking to resist byte-shift) leaves untouched blocks with identical hashes, avoiding re-transmission.",
        },
      },
      {
        id: "q-12-3",
        conceptTag: "metadata-blob-split",
        question: {
          vi: "Vì sao kiến trúc Cloud File Storage luôn tách Metadata SQL ra khỏi Blob Object Storage?",
          en: "Why do Cloud File Storage systems strictly decouple Metadata SQL Databases from Blob Object Storage?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Metadata cần giao dịch ACID, đánh chỉ mục cây thư mục và độ trễ thấp, còn Blob cần băng thông lưu trữ hàng petabyte với chi phí thấp.",
              en: "Metadata requires low-latency ACID indexing for directory trees and revisions, whereas Blob storage optimizes for cheap petabyte durability and parallel throughput.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Vì Object Storage không thể lưu quá 1,000 đối tượng trong một bucket.",
              en: "Because Object Storage cannot store more than 1,000 objects per bucket.",
            },
            whyWrong: {
              vi: "Object Storage lưu hàng tỷ đối tượng, nhưng không phù hợp cho các truy vấn quan hệ/ACID cây thư mục.",
              en: "Object storage scales to billions of objects, but lacks relational ACID transactions for hierarchical folder trees.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Để bắt buộc mọi chunk phải đi qua Primary SQL trước khi xuống đĩa.",
              en: "To force every binary chunk through Primary SQL before hitting storage.",
            },
            whyWrong: {
              vi: "Mục tiêu chính là giữ dữ liệu nhị phân đi thẳng tới Object Storage, không qua SQL.",
              en: "The goal is the exact opposite: keeping heavy binary chunks off the relational database.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Đặc tính tải của hai lớp đối lập nhau: Metadata là dữ liệu nhỏ nhưng truy vấn có cấu trúc và cần ACID; Blob là dữ liệu lớn bất biến cần thông lượng cao và giá thành trên GB thấp.",
          en: "Their workload profiles are opposites: metadata demands structured ACID queries at low latency, while immutable chunks demand massive capacity and cheap GB/month storage.",
        },
      },
      {
        id: "q-12-4",
        conceptTag: "conflict-resolution",
        question: {
          vi: "Khi hai thiết bị offline cùng sửa một tệp rồi kết nối lại mạng đồng thời, cơ chế `parentRevisionId` / Vector Clock giúp hệ thống làm gì?",
          en: "When two offline devices edit the same file and reconnect simultaneously, what does an optimistic `parentRevisionId` check or Vector Clock enable?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Phát hiện xung đột thay vì ghi đè âm thầm (lost update), cho phép giữ bản ghi trước và tạo bản 'conflicted copy' cho nhánh còn lại.",
              en: "Detects the concurrent conflict instead of silently overwriting changes (lost update), preserving one revision and creating a conflicted copy for the other.",
            },
          },
          {
            id: "b",
            text: {
              vi: "Tự động xóa tài khoản của thiết bị gửi sau.",
              en: "Automatically deletes the account of the second device.",
            },
            whyWrong: {
              vi: "Mục tiêu là bảo toàn dữ liệu của cả hai thiết bị để người dùng không mất công sức chỉnh sửa.",
              en: "Conflict handling preserves both users' edits rather than discarding work.",
            },
          },
          {
            id: "c",
            text: {
              vi: "Khóa vĩnh viễn toàn bộ Object Storage của hệ thống.",
              en: "Globally locks the entire Object Storage cluster.",
            },
            whyWrong: {
              vi: "Optimistic concurrency chỉ kiểm tra revision của đúng `file_id` đó khi commit.",
              en: "Optimistic concurrency checks only the targeted `file_id` revision row at commit time.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Kiểm tra `parentRevisionId` trên Primary SQL đảm bảo thiết bị thứ hai nhận lỗi 409 Conflict khi bản gốc đã tiến lên, từ đó lưu thành bản conflicted copy hoặc hợp nhất an toàn.",
          en: "Comparing `parentRevisionId` on Primary SQL catches stale bases with a 409 Conflict, allowing clients to fork a conflicted copy rather than losing edits.",
        },
      },
      {
        id: "q-12-5",
        conceptTag: "dedup-gc-safety",
        question: {
          vi: "Rủi ro lớn nhất nếu chạy tiến trình xóa rác (Garbage Collection) các chunk có `ref_count == 0` một cách bất cẩn là gì?",
          en: "What is the biggest correctness risk when running naive Garbage Collection on unreferenced chunks (`ref_count == 0`)?",
        },
        options: [
          {
            id: "a",
            text: {
              vi: "Một phiên upload mới vừa kiểm tra thấy hash tồn tại (dedup skip) nhưng chưa kịp commit metadata thì GC đã xóa mất chunk trên Object Storage.",
              en: "A concurrent upload passes the dedup existence check before committing its manifest, while GC deletes the chunk mid-flight (dangling manifest).",
            },
          },
          {
            id: "b",
            text: {
              vi: "GC làm tăng gấp đôi tốc độ truyền tải của CDN biên.",
              en: "GC doubles the network bandwidth of edge CDN nodes.",
            },
            whyWrong: {
              vi: "GC dọn khối lưu trữ phía backend, không làm tăng băng thông CDN.",
              en: "GC reclaims backend storage blocks and does not accelerate CDN bandwidth.",
            },
          },
          {
            id: "c",
            text: {
              vi: "GC tự động đổi mã băm SHA-256 của tệp đang mở.",
              en: "GC mutates the SHA-256 hashes of active files.",
            },
            whyWrong: {
              vi: "SHA-256 là hàm băm tất định từ nội dung chunk, không bị thay đổi bởi GC.",
              en: "Cryptographic hashes depend solely on chunk bytes and are immutable.",
            },
          },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "Để tránh race condition giữa dedup và GC, hệ thống thường giữ khoảng trễ ân hạn (grace period, ví dụ 24-72h) sau khi `ref_count` về 0 hoặc dùng khóa lease trước khi xóa vật lý chunk.",
          en: "To prevent dedup-vs-GC races, storage engines enforce a soft-delete grace period (e.g., 24–72h) or lease validation before physically purging unreferenced blocks.",
        },
      },
    ],
    references: [
      {
        id: "ref-12-dropbox-magic",
        title: "Streaming File Synchronization & Magic Pocket Architecture Notes",
        source: "Dropbox Tech Blog",
        url: "https://dropbox.tech/infrastructure/inside-the-magic-pocket",
        kind: "documentation",
        note: {
          vi: "Tài liệu kỹ thuật tham khảo về kiến trúc tách Metadata khỏi Block Storage bất biến và kiểm chứng toàn vẹn dữ liệu.",
          en: "Public engineering overview of separating hierarchical metadata from immutable block storage and integrity verification.",
        },
      },
      {
        id: "ref-12-rabin-cdc",
        title: "A Low-Bandwidth Network File System (LBFS / Content-Defined Chunking)",
        source: "Muthitacharoen et al., SOSP",
        kind: "paper",
        note: {
          vi: "Nghiên cứu nền tảng về Content-Defined Chunking (Rabin fingerprinting) giúp chống lệch biên chunk khi chèn dữ liệu.",
          en: "Foundational systems paper introducing Rabin-fingerprint Content-Defined Chunking for resilient delta deduplication.",
        },
      },
      {
        id: "ref-12-ddia-replicas",
        title: "Designing Data-Intensive Applications (Chapter 5: Replication & Read-Your-Writes)",
        source: "Martin Kleppmann (O'Reilly)",
        kind: "book",
        note: {
          vi: "Phân tích đánh đổi giữa Read Replicas, độ trễ nhân bản (replication lag) và tính nhất quán Read-Your-Own-Writes.",
          en: "Detailed analysis of read replicas, replication lag anomalies, and monotonic read/write guarantees.",
        },
      },
    ],
    limitations: {
      assumptions: [
        {
          vi: "Các yêu cầu trong mô phỏng đại diện cho lưu lượng hỗn hợp giữa kiểm tra metadata/delta sync và điều phối chunk upload trong một phiên 4.5 giây.",
          en: "Simulated requests represent a normalized mix of metadata/delta-sync lookups and chunk coordination calls over a 4.5-second window.",
        },
        {
          vi: "Hiệu quả deduplication và tách tải blob được phản ánh qua việc điều hướng lưu lượng khỏi Primary SQL sang Object Storage, Metadata Cache và Read Replica.",
          en: "Deduplication and blob separation benefits are modeled by offloading request volume away from Primary SQL onto Object Storage, Redis Cache, and Read Replicas.",
        },
        {
          vi: "Độ trễ nhân bản của `database_replica` (`replicaLagMs: 120`) được dùng để tính xác suất stale read một cách tất định theo PRNG seed.",
          en: "Configured `replicaLagMs` (120 ms) drives deterministic seeded stale-read probability inside the DES replica model.",
        },
      ],
      limitations: [
        {
          vi: "Không mô phỏng thuật toán băm trượt Rabin fingerprinting từng byte hay bảng ref-counting Garbage Collection phân tán.",
          en: "Does not execute byte-level Rabin-fingerprint chunking or distributed mark-and-sweep block garbage collection.",
        },
        {
          vi: "Mô hình không mô phỏng chi tiết quá trình hợp nhất xung đột (conflicted copy UI) hay trạng thái offline kéo dài nhiều giờ trên client.",
          en: "Omits multi-hour offline device divergence and client-side conflicted-copy merge flows.",
        },
        {
          vi: "Chi phí mô hình hóa chỉ dùng để so sánh đánh đổi giữa Cache, Read Replica, Broker và Object Storage theo đơn vị giáo dục của SystemVerse.",
          en: "Modeled cost estimates serve purely for educational trade-off comparison across Cache, Replica, Broker, and Object Storage tiers.",
        },
      ],
      educationalDisclaimer: {
        vi: "Đây là kiến trúc tham khảo phục vụ mục đích giáo dục trên SystemVerse; KHÔNG phải là tài liệu mô tả hay khẳng định về kiến trúc nội bộ thực tế của Dropbox, Google Drive, OneDrive, iCloud hay bất kỳ công ty cụ thể nào.",
        en: "This is an educational reference architecture created for SystemVerse learning simulations and is NOT a claim about the internal production implementation of Dropbox, Google Drive, OneDrive, iCloud, or any named company.",
      },
    },
  },
];
