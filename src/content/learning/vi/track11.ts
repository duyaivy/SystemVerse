import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_11_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 81. Logging, Metrics and Tracing
  // =========================================================================
  "t11-81-logging-metrics-and-tracing": {
    title: "Logging, Metrics và Tracing",
    subtitle:
      "Phân tách ba trụ cột telemetry, correlation ID và an toàn cardinality của label",
    summary:
      "Phát ra structured JSON log, metric có bounded label và sự kiện lỗi liên kết trace—đồng thời quan sát cách đưa user ID hoặc request ID không giới hạn vào metric label làm bùng nổ bộ nhớ time-series.",
    learningObjectives: [
      "Phân biệt vai trò và hồ sơ chi phí riêng biệt của Logs (ngữ cảnh rời rạc), Metrics (số liệu có thể tổng hợp) và Traces (đường đi nhân quả của request).",
      "Giải thích vì sao structured JSON logs gắn `traceId` giúp tăng tốc điều tra sự cố vượt trội so với văn bản thuần không có cấu trúc.",
      "Nhận diện lý do label cardinality không giới hạn (`user_id`, `request_id`) làm sập time-series database trong khi bounded label (`service`, `status_code`) giữ mức bộ nhớ ổn định.",
    ],
    theorySections: {
      "obs-three-pillars": {
        heading:
          "Logs vs. Metrics vs. Traces: Câu hỏi khác nhau, Chi phí khác nhau",
        summary:
          "Metrics cảnh báo với chi phí rẻ ('bao nhiêu?'), Traces cô lập điểm nghẽn ('ở đâu?'), và Logs giải thích lỗi ('tại sao?').",
        body: "**Metrics** là các chuỗi thời gian số gọn nhẹ (`http_requests_total`, latency histogram buckets) giữ chi phí không đổi bất kể RPS—lý tưởng cho dashboard và cảnh báo SLO. **Distributed Traces** ghi lại biểu đồ lời gọi nhân quả đầu-cuối cho các request được lấy mẫu xuyên qua các microservice, chỉ rõ *chính xác* RPC hay truy vấn DB nào bị treo. **Structured Logs** phát ra các bản ghi JSON (`ts`, `level`, `service`, `traceId`, `errorCode`) giải thích *vì sao* một thao tác đơn lẻ thất bại. Chỉ dùng logs ở mức 50k RPS sẽ tạo ra hóa đơn lưu trữ hàng terabyte; chỉ dùng metrics chỉ cho bạn biết lỗi 5xx tăng vọt mà không tiết lộ nguyên nhân gốc rễ.",
        keyPoints: [
          "Luôn nhúng `traceId` / correlation ID vào bên trong structured JSON logs để dashboard cảnh báo liên kết thẳng tới các trace và dòng log gặp lỗi.",
          "Giữ metrics ở mức low-cardinality và lấy mẫu trace thông minh (ví dụ: 1–5% baseline + 100% tail/error sampling).",
          "Tránh ghi log dữ liệu PII thô, JWT, mật khẩu hoặc số thẻ tín dụng vào application logs.",
        ],
      },
      "obs-cardinality-explosion": {
        heading:
          "Bẫy Cardinality & Đánh đổi khi Telemetry ở lưu lượng cao",
        summary:
          "Mỗi tổ hợp giá trị metric label duy nhất sẽ cấp phát một time series hoàn toàn mới trong RAM của Prometheus/TSDB.",
        body: "Time-series database đánh chỉ mục mọi bộ `(metric_name, label_key=label_value)` duy nhất thành một active series trong bộ nhớ. Nếu bạn gắn `status_code=200|504` (`2` giá trị) và `route=/checkout` (`1` giá trị), bạn chỉ lưu `2` active series ngay cả ở mức 1,000,000 RPS. Nếu một lập trình viên vô tình thêm `user_id` hoặc `request_id` làm metric label, mỗi request sẽ tạo ra một series mới tinh—gây ra **cardinality explosion** làm OOM hệ thống giám sát ngay giữa lúc lưu lượng tăng đột biến! Hãy đặt các ID có cardinality cao vào **structured logs** và **trace span attributes**, tuyệt đối không đặt vào metric labels.",
        keyPoints: [
          "Nhãn metric giới hạn giá trị (bounded): `service`, `method`, `route_template` (`/orders/:id`), `status_class` (`2xx`/`5xx`).",
          "Các metric label bị cấm: `user_id`, `request_id`, chuỗi query URL thô, địa chỉ IP, thông báo lỗi không giới hạn.",
          "Khi chịu tải cao, việc ghi log đồng bộ không đệm ra đĩa/stdout có thể block luồng ứng dụng—hãy dùng cơ chế đẩy log bất đồng bộ không chặn (async non-blocking).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Phát request khỏe mạnh với bounded labels",
        "Kích hoạt bùng nổ cardinality từ Unbounded label",
        "Khôi phục bounded labels & phát sự cố 504",
        "Xác minh liên kết traceId xuyên suốt logs",
      ],
      challengeTargetSummary:
        "Kích hoạt bùng nổ cardinality của metric (>8 series) bằng Unbounded labels, sau đó chuyển về Bounded labels với traceId Correlation ON và phát một Failure Incident.",
    },
    guidedSteps: {
      "obs-step-1": {
        title: "Quan sát Telemetry Bounded khỏe mạnh",
        instruction:
          "Giữ `traceId Correlation: ON` và `Labels: Bounded (status)` rồi nhấn `Emit Healthy Batch (+5 reqs)`.",
        recommendedAction: "Nhấn `Emit Healthy Batch (+5 reqs)`.",
        observationPrompt:
          "Số lượng request tăng thêm 5 trong khi `Active TSDB Series` vẫn giữ nguyên ở `1` (`route=/checkout,status=200`).",
      },
      "obs-step-2": {
        title: "Kích hoạt Cardinality Explosion",
        instruction:
          "Chuyển `Labels` sang `Unbounded (user_id)` và phát hai đợt request.",
        recommendedAction:
          "Chuyển `Labels: Unbounded (user_id)` và nhấn `Emit Healthy Batch` hai lần.",
        observationPrompt:
          "`Active TSDB Series` tăng vọt vượt quá 8 (`EXPLODED!`) vì mỗi `user_id`/`req_id` tạo ra một time series riêng biệt.",
      },
      "obs-step-3": {
        title: "Khôi phục & Liên kết Log sự cố",
        instruction:
          "Chuyển `Labels` về `Bounded (status)` với `traceId Correlation: ON` và nhấn `Emit Failure Incident (+5 reqs w/ 504s)`.",
        recommendedAction:
          "Chọn `Bounded (status)` và nhấn `Emit Failure Incident`.",
        observationPrompt:
          "Bộ đếm lỗi tăng lên và các structured JSON log mức `ERROR` xuất hiện mang theo liên kết `traceId` chính xác.",
      },
    },
    experiments: {
      "obs-exp-no-correlation": {
        title: "Gỡ lỗi mù mờ khi thiếu Correlation ID",
        hypothesis:
          "Chuyển `traceId Correlation: OFF` và phát sự cố sẽ loại bỏ `traceId` khỏi logs (`\"traceId\":\"none\"`), làm đứt gãy khả năng ghép nối log xuyên service.",
        controlsToAdjust: [
          "traceId Correlation -> OFF",
          "Emit Failure Incident",
        ],
        expectedObservation:
          "Lỗi vẫn xuất hiện trong metrics và logs, nhưng bạn không thể đối chiếu timeout của `payment-svc` với từng request cụ thể tại `api-gateway`.",
        takeaway:
          "Lan truyền và ghi log một `traceId` thống nhất là cải tiến observability rẻ nhất nhưng mang lại đòn bẩy cao nhất.",
      },
      "obs-exp-bounded-flat": {
        title: "Bounded Series giữ nguyên kích thước bất chấp lưu lượng request",
        hypothesis:
          "Ở chế độ `Bounded (status)`, việc phát 10+ đợt request vẫn giữ `Active TSDB Series` bị chặn ở mức <= 2 (`200` và `504`).",
        controlsToAdjust: [
          "Reset",
          "Bounded (status)",
          "Phát lặp lại các đợt Healthy + Incident",
        ],
        expectedObservation:
          "`Reqs` tăng không giới hạn trong khi `Active TSDB Series` giữ nguyên ở mức `2`.",
        takeaway:
          "Tách biệt sản lượng (giá trị bộ đếm) khỏi số chiều (tập label có giới hạn) giúp hệ thống giám sát ổn định khi tải tăng vọt.",
      },
    },
    failureScenarios: {
      "obs-fail-cardinality-oom": {
        title: "Prometheus sập vì OOM trong đợt tăng đột biến lưu lượng",
        trigger:
          "Bản deploy mới thêm `user_id` hoặc `request_path` thô (`/users/12345`) làm metric label của Prometheus.",
        impact:
          "Số active series trong TSDB tăng vọt từ 10k lên 10M+, làm sập hệ thống giám sát đúng lúc cần cảnh báo nhất.",
        mitigation:
          "Chuẩn hóa route template (`/users/:id`), kiểm tra lint metric label trong CI và giữ các ID ở logs/traces.",
      },
      "obs-fail-pii-leak": {
        title: "Rò rỉ thông tin xác thực & PII trong Structured Logs chưa lọc",
        trigger:
          "Service đổ nguyên HTTP request headers (`Authorization`, `Cookie`) hoặc payload body vào log JSON `INFO`/`ERROR`.",
        impact:
          "Bearer token dạng plaintext và dữ liệu PII lọt vào hệ thống tổng hợp log bên thứ ba mà nhiều nhóm đều truy cập được.",
        mitigation:
          "Ẩn/xóa tập trung các khóa nhạy cảm (`authorization`, `password`, `token`, `ssn`) ngay trong bộ serialize của logger.",
      },
    },
    challenge: {
      title: "Kiểm soát Cardinality & Liên kết Telemetry sự cố",
      prompt:
        "Minh họa hiện tượng bùng nổ cardinality (`Unbounded` labels > 8 series), sau đó chuyển lại `Bounded (status)` với `traceId Correlation: ON` và phát một Failure Incident.",
      hints: [
        "1) Chuyển Labels sang `Unbounded (user_id)` và phát 2 đợt request.",
        "2) Chuyển Labels về `Bounded (status)`, giữ `traceId Correlation: ON`, rồi nhấn `Emit Failure Incident`.",
      ],
      successMessage:
        "Đã xác minh ba trụ cột Observability! Bounded metric labels bảo vệ sức khỏe TSDB trong khi traceId liên kết log sự cố.",
    },
    nodeExplanations: {
      "metrics-tsdb": {
        label: "Metrics Collector (TSDB)",
        role: "Tổng hợp các bộ đếm số lượng request/lỗi được đánh khóa theo từng bộ label.",
        healthyBehavior:
          "Theo dõi hàng triệu request chỉ trong vài bounded series (`status=200|504`).",
        failureMode:
          "Bộ nhớ phình to tuyến tính theo số tổ hợp label duy nhất nếu ID không giới hạn lọt vào label.",
        tuningTip:
          "Sử dụng OpenTelemetry metric Views hoặc Prometheus `relabel_configs` để loại bỏ/giới hạn các label có cardinality cao.",
      },
      "structured-logs": {
        label: "Structured JSON Logger",
        role: "Phát ra bản ghi log máy có thể phân tích được, làm giàu với `service`, `level` và `traceId`.",
        healthyBehavior:
          "Liên kết gọn gàng chi tiết từng lỗi cụ thể với traces mà không làm phình chỉ mục metric.",
        failureMode:
          "Thiếu `traceId` biến việc gỡ lỗi sự cố đa service thành trò đoán mò theo timestamp.",
        tuningTip:
          "Tự động chèn `traceId` và `spanId` thông qua thư viện instrumentation logging của OpenTelemetry.",
      },
    },
    quiz: {
      "obs-q1": {
        conceptTag: "three-pillars",
        question:
          "Tín hiệu telemetry nào phù hợp nhất cho cảnh báo SLO liên tục với chi phí rẻ ở mức 50,000 RPS?",
        explanation:
          "Metrics tóm tắt sức khỏe toàn cụm trong không gian bộ nhớ hằng số, kích hoạt cảnh báo liên kết tới các trace được lấy mẫu và log lỗi có cấu trúc.",
        options: {
          a: {
            text: "Metrics (bộ đếm số và latency histogram với bounded labels).",
          },
          b: {
            text: "Log `DEBUG` đầy đủ stack-trace không nén trên mọi request `200 OK`.",
            whyWrong:
              "Ghi log debug đầy đủ ở mức 50k RPS làm bùng nổ chi phí đĩa và mạng.",
          },
          c: {
            text: "Bắt 100% toàn bộ gói tin không lấy mẫu trong Wireshark.",
            whyWrong:
              "Lưu toàn bộ dump gói tin không khả thi để làm telemetry cảnh báo liên tục.",
          },
          d: {
            text: "SSH thủ công chạy `tail -f` trên một pod.",
            whyWrong:
              "Không thể tổng hợp SLI toàn cụm hay bắn cảnh báo tự động.",
          },
        },
      },
      "obs-q2": {
        conceptTag: "cardinality",
        question:
          "Vì sao bạn KHÔNG BAO GIỜ nên đặt `user_id`, `uuid` hoặc `order_id` làm label trên một bộ đếm Prometheus/metrics?",
        explanation:
          "Hãy giữ các định danh có cardinality cao bên trong structured logs và thuộc tính span của distributed trace thay vì metric labels.",
        options: {
          a: {
            text: "Mỗi tổ hợp label duy nhất tạo ra một time series riêng trong bộ nhớ TSDB, gây bùng nổ cardinality và sập OOM.",
          },
          b: {
            text: "Các database metric từ chối chuỗi dạng số.",
            whyWrong:
              "TSDB vẫn nhận chuỗi; vấn đề nằm ở số lượng series phân biệt tăng không giới hạn.",
          },
          c: {
            text: "Thêm `user_id` sẽ vô hiệu hóa HTTPS.",
            whyWrong: "Metric labels không ảnh hưởng tới tầng truyền tải TLS.",
          },
          d: {
            text: "Nó làm chậm dự đoán nhánh CPU đi 1000 lần.",
            whyWrong: "Lỗi thực sự là phình chỉ mục/bộ nhớ của TSDB.",
          },
        },
      },
      "obs-q3": {
        conceptTag: "correlation",
        question:
          "Làm thế nào các đội ngũ nhảy liền mạch từ một trace chậm trong Jaeger/Tempo tới đúng các log lỗi trong Loki/Elasticsearch?",
        explanation:
          "Liên kết trace-log hợp nhất ba trụ cột observability trong quá trình xử lý sự cố production.",
        options: {
          a: {
            text: "Bằng cách chèn `traceId` (và `spanId`) đang hoạt động vào mọi bản ghi structured JSON log phát ra trong request đó.",
          },
          b: {
            text: "Bằng cách đoán dựa trên đồng hồ wall clock làm tròn tới giây gần nhất giữa các VM chưa đồng bộ.",
            whyWrong:
              "Hàng trăm request đồng thời dùng chung một giây; chỉ dựa vào timestamp sẽ gây nhập nhằng.",
          },
          c: {
            text: "Bằng cách ghi logs vào bên trong payload JWT.",
            whyWrong: "JWT là token xác thực client, không phải nơi chứa log.",
          },
          d: {
            text: "Bằng cách tắt xử lý request đồng thời trên load balancer.",
            whyWrong: "Tuần tự hóa toàn bộ lưu lượng sẽ phá hủy thông lượng.",
          },
        },
      },
      "obs-q4": {
        conceptTag: "url-cardinality",
        question:
          "Một HTTP server ghi `http_requests_total{path=\"...\"}` dùng `req.url` thô (`/users/9812/profile`) thay vì route template (`/users/:id/profile`). Điều gì xảy ra?",
        explanation:
          "Luôn chuẩn hóa các đường dẫn có tham số và gom các đường dẫn 404 không khớp vào một nhóm duy nhất `route=\"unmatched\"`.",
        options: {
          a: {
            text: "Cardinality đường dẫn không giới hạn tạo ra hàng triệu time series riêng biệt (đặc biệt khi bị bot quét lỗi 404).",
          },
          b: {
            text: "Cơ chế HTTP caching bị tắt trên toàn cục.",
            whyWrong: "Metrics phía server không điều khiển CDN caching.",
          },
          c: {
            text: "Trình duyệt tự động cắt bỏ header `path`.",
            whyWrong: "Đây là phần đo đạc metric phía server.",
          },
          d: {
            text: "Độ trễ giảm xuống 0 ms.",
            whyWrong:
              "Bùng nổ series thực chất làm tăng CPU của scraper và nguy cơ OOM.",
          },
        },
      },
      "obs-q5": {
        conceptTag: "structured-logs",
        question:
          "Vì sao structured JSON logs (`{\"level\":\"ERROR\",\"traceId\":\"...\",\"latencyMs\":1200}`) được ưu tiên hơn hẳn chuỗi văn bản tự do trong hệ thống phân tán?",
        explanation:
          "Structured logs giúp việc lọc theo `traceId`, `service`, `tenantId` và độ trễ dạng số diễn ra nhanh và đáng tin cậy.",
        options: {
          a: {
            text: "Bộ thu thập log có thể đánh chỉ mục, lọc và tổng hợp chính xác các trường có kiểu dữ liệu mà không cần phân tích regex mong manh.",
          },
          b: {
            text: "Log JSON tự động mã hóa trên đĩa mà không cần khóa.",
            whyWrong: "JSON là định dạng có cấu trúc, không phải cơ chế mã hóa.",
          },
          c: {
            text: "Văn bản tự do không thể ghi ra stdout.",
            whyWrong:
              "Cả hai đều ghi ra stdout; structured JSON mở rộng khả năng truy vấn tốt hơn.",
          },
          d: {
            text: "JSON loại bỏ nhu cầu xử lý lỗi.",
            whyWrong: "Bạn vẫn phải xử lý và ghi log lỗi cẩn thận.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "OpenTelemetry + Prometheus + Tempo + Loki (LGTM Stack)",
        scenario:
          "Ứng dụng phát ra một luồng OpenTelemetry SDK thống nhất: Prometheus metrics có giới hạn + Exemplars liên kết thẳng tới Tempo traces và Loki JSON logs qua `traceId`.",
        whyItFits:
          "Mang lại cảnh báo SLO nhanh, rẻ kèm thao tác nhấp chuột truy sâu ngay tới đúng span nhân quả và ngữ cảnh lỗi.",
      },
      {
        system: "Datadog / Honeycomb High-Cardinality Wide Events",
        scenario:
          "Phát ra các wide event dạng trace/log giàu thông tin cho mỗi request chứa `user_id` và `tenant_id` để phân tách tùy biến mà không làm quá tải chỉ mục metric TSDB.",
        whyItFits:
          "Cân bằng giữa cảnh báo low-cardinality và khả năng gỡ lỗi chuyên sâu theo từng khách hàng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Kết hợp metrics, traces và structured logs có liên kết giúp xóa bỏ điểm mù trong các sự cố phân tán.",
        "Bounded metric labels giữ việc cảnh báo nhanh và chi phí dự đoán được khi lưu lượng tăng vọt.",
      ],
      cons: [
        "Tracing 100% không lấy mẫu và ghi debug log chi tiết ở RPS cao tạo ra gánh nặng lớn về mạng, lưu trữ và CPU.",
        "Đòi hỏi kỷ luật kỹ thuật chặt chẽ để ngăn rò rỉ label cardinality cao và ghi nhầm PII vào log.",
      ],
      useWhen:
        "Vận hành bất kỳ hệ thống backend production đa service hoặc có trạng thái nào.",
      avoidWhen:
        "Không bao giờ đổ định danh không giới hạn vào metric labels hoặc ghi log thông tin xác thực chưa được lọc.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Nếu thu thập 100% log chi tiết từ mọi service thì không cần metrics hay tracing nữa.",
        reality:
          "Quét hàng terabyte log để cảnh báo p99 toàn cụm rất chậm và đắt đỏ, còn các log rời rạc không thể tái dựng đường găng xuyên service.",
      },
      {
        misconception:
          "Thêm `user_id` vào Prometheus metric giúp gỡ lỗi cho người dùng miễn phí.",
        reality:
          "Nó gây ra bùng nổ cardinality TSDB và làm sập hệ thống giám sát; hãy đặt `user_id` vào traces và logs.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa pipeline thanh toán 3 service phát ra JSON logs tổng hợp và khóa TSDB bounded so với unbounded (ngưỡng `>8` đánh dấu bùng nổ trực quan).",
        "Giả định việc đẩy structured JSON log không làm nghẽn event loop của ứng dụng dưới khối lượng batch bình thường.",
      ],
      limitations: [
        "Không mô phỏng bộ đệm tail-based sampling của OpenTelemetry, liên kết Prometheus exemplar hay áp lực ngược (backpressure) khi đẩy log.",
        "Mọi telemetry đều nằm trong bộ nhớ bên trong sandbox bài học.",
      ],
      disclaimer:
        "Sandbox học tập về observability; pipeline production đặt giới hạn TSDB series ở mức hàng trăm nghìn và áp dụng lấy mẫu trace.",
    },
    keyTakeaways: [
      "Metrics = tổng hợp rẻ có giới hạn ('bao nhiêu?'); Traces = đường đi nhân quả ('ở đâu?'); Logs = ngữ cảnh chi tiết ('tại sao?').",
      "Liên kết logs và traces bằng một `traceId` chung được lan truyền qua mọi chặng service.",
      "Không bao giờ đưa các ID không giới hạn (`user_id`, `request_id`, URL thô) vào metric labels.",
    ],
    references: {
      "ref-otel-concepts": {
        title: "OpenTelemetry Documentation: Signals (Traces, Metrics, Logs)",
        note: "Đặc tả trung lập với nhà cung cấp nhằm thống nhất traces, metrics và structured logs có liên kết.",
      },
      "ref-prom-best-practices": {
        title: "Prometheus Best Practices: Metric and Label Naming (Cardinality)",
        note: "Giải thích giới hạn label cardinality và vì sao user/request ID không giới hạn phải tách khỏi metric labels.",
      },
    },
  },

  // =========================================================================
  // 82. Distributed Tracing
  // =========================================================================
  "t11-82-distributed-tracing": {
    title: "Distributed Tracing",
    subtitle:
      "Trace ID, phân cấp span cha-con, lan truyền W3C traceparent và phân tích waterfall",
    summary:
      "Kiểm tra biểu đồ waterfall của một distributed trace đi qua gateway, auth, inventory, DB và async receipt worker—làm đứt gãy lan truyền W3C `traceparent` để quan sát orphaned spans, và cô lập điểm nghẽn DB trên đường găng.",
    learningObjectives: [
      "Giải thích mối quan hệ giữa `traceId` (toàn bộ hành trình request), `spanId` (một đơn vị công việc) và `parentSpanId` (cha nhân quả).",
      "Theo dõi cách header W3C `traceparent` lan truyền ngữ cảnh qua ranh giới HTTP và hàng đợi bất đồng bộ.",
      "Sử dụng span waterfall để phân biệt các child span song song/không chặn với **đường găng (critical path)** đồng bộ.",
    ],
    theorySections: {
      "dt-context-propagation": {
        heading:
          "Trace ID, Span ID, Cây cha-con & W3C `traceparent`",
        summary:
          "Distributed tracing ghép nối các span từ những service độc lập thành một cây nhân quả duy nhất nhờ header ngữ cảnh được lan truyền.",
        body: "Khi một request đi vào `api-gateway`, tracer tạo ra một **`traceId`** 128-bit duy nhất toàn cầu và một **`spanId`** gốc (`sp-100`, `parentSpanId=null`). Mỗi khi `api-gateway` gọi `auth-svc` hoặc `inventory-svc`, nó chèn header W3C Trace Context `traceparent: 00-<traceId>-<parentSpanId>-01`. Các service phía sau trích xuất header đó, giữ nguyên chính xác `traceId`, tự tạo `spanId` riêng (`sp-101`, `sp-102`) và đặt `parentSpanId = sp-100`. Nếu một async queue producer hoặc worker thread làm rớt header `traceparent`, worker sẽ khởi tạo một `traceId` hoàn toàn mới không liên quan, tạo ra các **orphaned spans** làm gãy khả năng gỡ lỗi đầu-cuối.",
        keyPoints: [
          "`traceId` giữ nguyên xuyên suốt luồng xử lý phân tán; mỗi chặng tạo một `spanId` mới trỏ về `parentSpanId` của bên gọi.",
          "Hàng đợi tin nhắn bất đồng bộ (Kafka/RabbitMQ) phải nhúng `traceparent` vào message headers và trích xuất nó ở phía consumer.",
          "Luôn lan truyền ngữ cảnh qua thread pool/tác vụ bất đồng bộ—thread-local storage ngầm định sẽ bị gãy trong Go goroutine hoặc JS callback nếu không truyền tường minh.",
        ],
      },
      "dt-waterfall-critical-path": {
        heading: "Đọc Trace Waterfall & Tìm Đường găng (Critical Path)",
        summary:
          "Tối ưu hóa một span nằm ngoài đường găng mang lại mức cải thiện bằng không cho độ trễ người dùng.",
        body: "Một **Trace Span Waterfall** vẽ `startMs` và `durationMs` của mọi span trên cùng một trục thời gian ngang. Chú ý `auth-svc` (`12 ms`) chạy ngắn ở đầu, trong khi `inventory-svc` chờ đồng bộ `inventory-db` (`35 ms` bình thường, `210 ms` khi bị làm chậm). Chuỗi đồng bộ đó (`api-gateway -> inventory-svc -> inventory-db`) chính là **Critical Path (Đường găng)**—mọi sự chậm trễ tại đây đều kéo dài phản hồi tới client từng mili-giây một. Trong khi đó, tác vụ bất đồng bộ `receipt-worker` chạy *sau* hoặc song song với phản hồi HTTP (`onCriticalPath: false`), nên tăng tốc việc render email sẽ không cải thiện p95 latency của checkout!",
        keyPoints: [
          "Tập trung tối ưu độ trễ nghiêm ngặt vào các span nằm trên đường găng đồng bộ.",
          "Tail-based sampling đệm ngắn hạn các trace hoàn chỉnh (ví dụ 10–30s) để giữ lại 100% trace chậm (`p99`) hoặc lỗi, trong khi các trace `200` nhanh chỉ lấy mẫu 1%.",
          "Cảnh giác độ lệch đồng hồ (clock skew) giữa các VM: đồng hồ wall clock của child span có thể hiển thị hơi sớm hơn lúc bắt đầu của parent nếu không được trình xem trace hiệu chỉnh.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra waterfall cha-con khỏe mạnh",
        "Làm rớt traceparent để quan sát orphaned span",
        "Khôi phục lan truyền traceparent",
        "Tiêm độ trễ inventory-db trên đường găng",
      ],
      challengeTargetSummary:
        "Phá vỡ lan truyền `traceparent` để quan sát một worker span mồ côi, sau đó khôi phục lan truyền và tiêm chậm DB để kiểm tra đường găng.",
    },
    guidedSteps: {
      "dt-step-1": {
        title: "Khám phá Phân cấp Span khỏe mạnh",
        instruction:
          "Kiểm tra 5 span (`sp-100..sp-104`) dưới cùng một `traceId` với `traceparent: PROPAGATED`.",
        recommendedAction:
          "Quan sát độ thụt lề thể hiện chiều sâu (`sp-100 -> sp-102 -> sp-103`) và các thanh nhấn mạnh đường găng.",
        observationPrompt:
          "`inventory-db` nằm ở độ sâu 2 lồng bên trong `inventory-svc`.",
      },
      "dt-step-2": {
        title: "Phá vỡ Lan truyền Ngữ cảnh",
        instruction:
          "Nhấn `traceparent: PROPAGATED` để chuyển trạng thái sang `DROPPED`.",
        recommendedAction:
          "Chuyển `traceparent` sang `DROPPED` và quan sát `receipt-worker` (`sp-104`).",
        observationPrompt:
          "`receipt-worker` chuyển màu vàng (`orphaned`) với `depth=0` và một ID `orphan-trace-*` bị tách rời.",
      },
      "dt-step-3": {
        title: "Chẩn đoán Điểm nghẽn Database trên Đường găng",
        instruction:
          "Khôi phục `traceparent: PROPAGATED`, sau đó bật `DB Slowdown: ON (+175ms)`.",
        recommendedAction:
          "Khôi phục `traceparent`, bật `DB Slowdown: ON` và quan sát waterfall.",
        observationPrompt:
          "`inventory-db` kéo dài thành `210 ms`, kéo theo `inventory-svc` (`225 ms`) và gốc `api-gateway` (`270 ms`) dọc theo đường găng.",
      },
    },
    experiments: {
      "dt-exp-non-critical": {
        title: "Span trên Đường găng vs. Ngoài Đường găng",
        hypothesis:
          "Khi bật `DB Slowdown`, tổng độ trễ trace tăng thêm +175 ms vì `inventory-db` nằm trên đường găng, trong khi `auth-svc` (12 ms) không đáng kể.",
        controlsToAdjust: [
          "traceparent: PROPAGATED",
          "So sánh DB Slowdown OFF và ON",
        ],
        expectedObservation:
          "Tổng thời lượng nhảy từ `95 ms` lên `270 ms`, khớp trực tiếp với mức tăng +175 ms của DB.",
        takeaway:
          "Waterfall giúp các đội ngũ tránh lãng phí hàng tuần tối ưu những microservice nhanh vốn nằm ngoài đường găng.",
      },
      "dt-exp-async-linkage": {
        title: "Bảo toàn Ngữ cảnh xuyên Hàng đợi Tin nhắn Bất đồng bộ",
        hypothesis:
          "Khi `traceparent` được lan truyền vào metadata tin nhắn của `receipt-worker`, `sp-104` vẫn liên kết làm con của `sp-100` dù hoàn thành bất đồng bộ.",
        controlsToAdjust: ["Chuyển đổi traceparent DROPPED và PROPAGATED"],
        expectedObservation:
          "Khi bật lan truyền, số lượng `Orphaned Span` quay về `0`.",
        takeaway:
          "Luôn chèn W3C trace context vào header của Kafka/RabbitMQ và trích xuất trước khi chạy handler của consumer.",
      },
    },
    failureScenarios: {
      "dt-fail-broken-propagation": {
        title: "Orphaned Traces xuyên Thread Pool hoặc Message Queue",
        trigger:
          "Service khởi tạo một goroutine/thread nền hoặc publish lên Kafka mà không tuần tự hóa `traceparent`.",
        impact:
          "Trace waterfall dừng lại ở bước đẩy vào hàng đợi; các consumer chậm hoặc lỗi phía sau biến mất vào những orphan trace tách rời.",
        mitigation:
          "Lan truyền `Context` tường minh qua các ranh giới bất đồng bộ và chèn/trích xuất W3C headers trong các wrapper của queue client.",
      },
      "dt-fail-head-sampling-blindspot": {
        title: "Lấy mẫu Head-Based 1% bỏ sót sự cố P99 hiếm gặp",
        trigger:
          "Gateway quyết định `sampled=false` tại t=0 cho 99% request trước khi biết liệu `inventory-db` có bị treo 200 ms sau đó hay không.",
        impact:
          "Chỉ 1% trace lỗi hiếm gặp được ghi nhận, làm chậm quá trình tìm nguyên nhân gốc rễ.",
        mitigation:
          "Dùng Tail-Based Sampling trong OpenTelemetry Collector (đệm ngắn hạn các span và giữ lại 100% trace lỗi/độ trễ cao).",
      },
    },
    challenge: {
      title: "Chẩn đoán Mất ngữ cảnh & Độ trễ Đường găng",
      prompt:
        "Phá vỡ lan truyền `traceparent` để quan sát một orphaned span, sau đó khôi phục `traceparent: PROPAGATED` và bật `DB Slowdown: ON` để kiểm tra nút thắt trên đường găng.",
      hints: [
        "1) Nhấn `traceparent: PROPAGATED` một lần -> `DROPPED`.",
        "2) Nhấn lại lần nữa -> `PROPAGATED`, rồi nhấn `DB Slowdown: OFF` -> `ON (+175ms)`.",
      ],
      successMessage:
        "Đã xác minh Tracing waterfall! Bạn đã cô lập thành công cả lỗi mất lan truyền ngữ cảnh lẫn điểm nghẽn trên đường găng.",
    },
    nodeExplanations: {
      "api-gateway": {
        label: "Root Span (api-gateway)",
        role: "Sinh ra `traceId` gốc và `sp-100`, lan truyền W3C `traceparent` xuống các tầng sau.",
        healthyBehavior:
          "Ghi nhận đầy đủ thời lượng đầu-cuối xuyên suốt các span con.",
        failureMode:
          "Bỏ sót việc chèn header sẽ làm đứt toàn bộ liên kết cha-con phía sau.",
        tuningTip:
          "Tự động đính kèm `traceparent` (và `tracestate`) trong middleware HTTP client chuẩn.",
      },
      "inventory-db": {
        label: "Nested Critical-Path Span (inventory-db)",
        role: "SQL leaf span (`sp-103`, `parentSpanId=sp-102`) thực thi khóa hàng (row locks).",
        healthyBehavior:
          "Hoàn thành trong ~35 ms bên trong `inventory-svc`.",
        failureMode:
          "Tranh chấp khóa cộng thêm +175 ms, trực tiếp kéo dài thời lượng của `inventory-svc` và gốc `api-gateway`.",
        tuningTip:
          "Làm sạch câu truy vấn SQL (`UPDATE stock WHERE id = ?`) trước khi gắn thuộc tính `db.statement` để không bao giờ lộ PII.",
      },
    },
    quiz: {
      "dt-q1": {
        conceptTag: "span-hierarchy",
        question:
          "Trong một distributed trace, các span tái dựng cây lời gọi cha-con qua nhiều máy tách biệt bằng cách nào?",
        explanation:
          "Cùng `traceId` + `spanId` duy nhất + liên kết `parentSpanId` tạo thành Đồ thị có hướng không chu trình (DAG) hiển thị trong trace waterfalls.",
        options: {
          a: {
            text: "Mỗi chặng dùng chung `traceId`, tự tạo `spanId` riêng và đặt `parentSpanId` bằng `spanId` của bên gọi truyền qua `traceparent`.",
          },
          b: {
            text: "Mỗi máy tự sinh một `traceId` ngẫu nhiên hoàn toàn không liên quan.",
            whyWrong:
              "Các `traceId` khác nhau sẽ tạo ra các mảnh mồ côi thay vì một trace thống nhất.",
          },
          c: {
            text: "Các span dùng chung giá trị `spanId` giống hệt nhau trên mọi service.",
            whyWrong:
              "Mỗi thao tác phải có `spanId` duy nhất để thời gian và lỗi của từng con tách biệt.",
          },
          d: {
            text: "Bằng cách chạy bầu chọn Raft phân tán cho mỗi HTTP request.",
            whyWrong:
              "Tracing dùng cơ chế lan truyền header gọn nhẹ, không tốn chi phí đồng thuận.",
          },
        },
      },
      "dt-q2": {
        conceptTag: "w3c-traceparent",
        question:
          "Header chuẩn W3C `traceparent` (`00-<traceId>-<parentId>-<flags>`) giúp ngăn chặn vấn đề gì?",
        explanation:
          "W3C Trace Context chuẩn hóa `traceparent` xuyên suốt Envoy, NGINX, OpenTelemetry, AWS và trình duyệt RUM.",
        options: {
          a: {
            text: "Các trace header độc quyền không tương thích giữa proxy, ngôn ngữ và cloud gateway, giúp ghép nối trace xuyên nhà cung cấp liền mạch.",
          },
          b: {
            text: "Tự động ngăn chặn mọi cuộc tấn công SQL injection.",
            whyWrong:
              "Truy vấn tham số hóa chống SQLi; `traceparent` chỉ lan truyền ngữ cảnh trace.",
          },
          c: {
            text: "Bỏ qua quá trình bắt tay ba bước TCP.",
            whyWrong:
              "`traceparent` là một HTTP/message header, không phải cơ chế bỏ qua tầng vận chuyển.",
          },
          d: {
            text: "Hiện tượng trôi đồng hồ NTP giữa các máy chủ.",
            whyWrong:
              "Trình xem trace xử lý độ lệch đồng hồ nhỏ; `traceparent` không đồng bộ đồng hồ phần cứng.",
          },
        },
      },
      "dt-q3": {
        conceptTag: "orphan-spans",
        question:
          "Vì sao các async background worker thường xuất hiện dưới dạng 'orphan traces' bị đứt kết nối trong công cụ observability?",
        explanation:
          "Lan truyền tường minh các trace header qua metadata tin nhắn giúp bảo toàn tầm nhìn đầu-cuối qua bước tách rời bất đồng bộ.",
        options: {
          a: {
            text: "Producer không chèn `traceparent` vào header của message queue, hoặc consumer bỏ qua nó khi tạo span.",
          },
          b: {
            text: "Message queue tự động xóa JSON body.",
            whyWrong:
              "Queue vẫn chuyển payload/header bình thường; bước bị thiếu là chèn và trích xuất ngữ cảnh.",
          },
          c: {
            text: "Tracing chỉ hoạt động trên HTTP `GET` request.",
            whyWrong:
              "Tracing hoạt động xuyên suốt `POST`, gRPC, Kafka, RabbitMQ và driver DB.",
          },
          d: {
            text: "Async worker chạy với độ trễ âm.",
            whyWrong:
              "Async job bắt đầu muộn hơn; chúng chỉ cần ngữ cảnh parent span/link.",
          },
        },
      },
      "dt-q4": {
        conceptTag: "critical-path",
        question:
          "Nếu `auth-svc` mất 12 ms chạy song song trong khi `inventory-db` đồng bộ mất 210 ms, việc tối ưu `auth-svc` xuống 2 ms sẽ:",
        explanation:
          "Luôn nhắm vào các span nằm trên đường găng đồng bộ khi tối ưu tail latency.",
        options: {
          a: {
            text: "Hầu như không thay đổi độ trễ checkout đầu-cuối nếu `auth-svc` KHÔNG chi phối đường găng; tối ưu `inventory-db` mới đem lại kết quả thực sự.",
          },
          b: {
            text: "Tự động cắt giảm một nửa tổng độ trễ.",
            whyWrong:
              "Giảm 10 ms trên đường 270 ms (hoặc nhánh song song ngoài đường găng) hầu như không ảnh hưởng tổng độ trễ.",
          },
          c: {
            text: "Làm `inventory-db` chạy nhanh hơn 10 lần.",
            whyWrong: "Độ trễ DB phía sau độc lập với `auth-svc`.",
          },
          d: {
            text: "Làm hỏng header `traceparent`.",
            whyWrong:
              "Tăng tốc một service không làm hỏng việc lan truyền ngữ cảnh.",
          },
        },
      },
      "dt-q5": {
        conceptTag: "sampling-tradeoff",
        question:
          "Vì sao các hệ thống lưu lượng cao kết hợp Head Sampling (ví dụ 1%) với Tail-Based Sampling trong OpenTelemetry Collector?",
        explanation:
          "Tail sampling đánh đổi bộ nhớ đệm của collector để lấy độ phủ chẩn đoán cao vượt trội cho các lỗi và đỉnh trễ đuôi.",
        options: {
          a: {
            text: "Tail sampling kiểm tra các trace đã hoàn chỉnh để giữ lại 100% lỗi hiếm gặp và các điểm ngoại lai p99 chậm mà không tốn chi phí lưu 100% request bình thường nhanh.",
          },
          b: {
            text: "Head sampling đảm bảo mọi lỗi database trong tương lai đều được biết trước khi request bắt đầu.",
            whyWrong:
              "Tại t=0 (head), gateway không thể đoán trước liệu deadlock DB có xảy ra 50 ms sau đó không.",
          },
          c: {
            text: "Tail sampling tắt toàn bộ span trên mọi microservice.",
            whyWrong: "Tail sampling chọn *những* trace hoàn chỉnh nào cần xuất ra.",
          },
          d: {
            text: "Để tăng chi phí lưu trữ lên gấp 100 lần.",
            whyWrong:
              "Lấy mẫu thông minh giúp *giảm* chi phí lưu trữ trace trong khi vẫn giữ tín hiệu cao.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "OpenTelemetry + Jaeger / Grafana Tempo",
        scenario:
          "Tự động instrument các thư viện HTTP, gRPC, PostgreSQL và Kafka bằng header W3C `traceparent` và xuất span sang Tempo/Jaeger.",
        whyItFits:
          "Trực quan hóa waterfall xuyên service và điểm nghẽn đường găng mà không cần viết code liên kết thủ công.",
      },
      {
        system: "Uber Jaeger / Meta Canopy",
        scenario:
          "Theo dõi các cây RPC fan-out xuyên qua hàng trăm microservice với cơ chế lấy mẫu thích ứng theo tail/error.",
        whyItFits:
          "Cho phép kỹ sư gỡ lỗi suy giảm tail-latency đa chặng trên các cấu trúc microservice thay đổi liên tục.",
      },
    ],
    tradeOffs: {
      pros: [
        "Chỉ chính xác microservice chậm, thời gian chờ khóa và truy vấn N+1 DB dọc theo đường găng đồng bộ.",
        "Chuẩn W3C `traceparent` liên kết liền mạch các ngôn ngữ, proxy và hàng đợi bất đồng bộ khác nhau.",
      ],
      cons: [
        "Tracing 100% ở RPS cao làm tăng chi phí tuần tự hóa CPU, băng thông collector và lưu trữ—đòi hỏi phải lấy mẫu.",
        "Lan truyền ngữ cảnh dễ bị đứt qua các queue tùy biến hoặc thread pool nếu wrapper quên chèn header.",
      ],
      useWhen:
        "Vận hành microservice đa chặng, pipeline sự kiện bất đồng bộ hoặc gỡ lỗi tail latency qua ranh giới mạng/DB.",
      avoidWhen:
        "Xuất 100% trace của health-check `/healthz` nhanh—hãy loại trừ các probe kiểm tra sức khỏe gây nhiễu khỏi tracing.",
    },
    commonMisconceptions: [
      {
        misconception: "Distributed tracing thay thế cho metrics và logs.",
        reality:
          "Traces là dòng thời gian theo từng request được lấy mẫu; bạn vẫn cần low-cardinality metrics để cảnh báo SLO liên tục và structured logs cho trạng thái chi tiết.",
      },
      {
        misconception:
          "Nếu HTTP service lan truyền `traceparent` thì hàng đợi Kafka/RabbitMQ cũng tự động lan truyền theo.",
        reality:
          "Message broker chỉ chuyển tiếp byte/header thô—bạn phải chèn và trích xuất tường minh ngữ cảnh trace trong wrapper của producer và consumer.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa một waterfall checkout 5 span (`api-gateway`, `auth-svc`, `inventory-svc`, `inventory-db`, `receipt-worker`) với thời lượng xác định.",
        "Giả định thời lượng span đơn điệu đồng bộ tương đối so với mốc bắt đầu của `api-gateway` gốc.",
      ],
      limitations: [
        "Không mô phỏng hiệu chỉnh độ lệch đồng hồ phân tán, span links (`Link` vs `parentSpanId` cho batch gộp) hay bộ nhớ đệm tail-sampling của OpenTelemetry.",
        "Mọi phân cấp span đại diện cho một lần thực thi checkout tổng hợp đơn lẻ mà không có tranh chấp tải nền đồng thời.",
      ],
      disclaimer:
        "Trình khám phá trace-waterfall phục vụ học tập; OpenTelemetry collector trong production phải làm sạch thuộc tính SQL/HTTP nhạy cảm và áp dụng lấy mẫu.",
    },
    keyTakeaways: [
      "`traceId` định danh request đầu-cuối; `spanId` + `parentSpanId` dựng nên cây waterfall nhân quả.",
      "W3C `traceparent` phải được lan truyền qua cả HTTP RPC lẫn header của message queue bất đồng bộ.",
      "Tối ưu các span trên đường găng đồng bộ—và dùng tail-based sampling để thu giữ 100% trace chậm/lỗi.",
    ],
    references: {
      "ref-w3c-trace-context": {
        title: "W3C Trace Context Recommendation (`traceparent` / `tracestate`)",
        note: "Đặc tả tiêu chuẩn cho các header lan truyền ngữ cảnh distributed trace qua HTTP xuyên nhà cung cấp.",
      },
      "ref-otel-tracing": {
        title: "OpenTelemetry Documentation: Tracing Concepts & Sampling",
        note: "Bao gồm spans, lan truyền ngữ cảnh cha-con, span links và head vs tail sampling.",
      },
    },
  },

  // =========================================================================
  // 83. SLI, SLO and SLA
  // =========================================================================
  "t11-83-sli-slo-and-sla": {
    title: "SLI, SLO và SLA",
    subtitle:
      "Đo lường độ tin cậy phía người dùng, thiết lập mục tiêu nội bộ và quản trị error budget",
    summary:
      "Mô phỏng lưu lượng khỏe mạnh, lỗi canary deploy và sự cố diện rộng để phân biệt Service Level Indicator (SLI), Service Level Objective (SLO) nội bộ, SLA hợp đồng và Error Budget đóng băng phát hành.",
    learningObjectives: [
      "Phân biệt rõ ràng SLI (tỷ lệ đo đạc), SLO (mục tiêu kỹ thuật nội bộ), SLA (cam kết hợp đồng bên ngoài) và Error Budget (`1 - SLO`).",
      "Giải thích vì sao SLO nội bộ luôn phải khắt khe hơn SLA bên ngoài nhằm tạo vùng đệm cảnh báo vận hành.",
      "Áp dụng quản trị error-budget để cân bằng tốc độ ra mắt tính năng với công việc gia cố độ tin cậy.",
    ],
    theorySections: {
      "sre-sli-slo-sla": {
        heading: "SLI vs. SLO vs. SLA: Ba tầng tách biệt",
        summary:
          "SLI là thứ bạn đo; SLO là mục tiêu nội bộ bạn hướng tới; SLA là khoản bạn phải bồi thường khách hàng nếu vi phạm.",
        body: "Một **SLI (Service Level Indicator)** là tỷ lệ định lượng đo độ tin cậy theo cảm nhận của người dùng—thường là `good_events / valid_events` (ví dụ: các request thành công không phải 5xx dưới 200 ms chia cho tổng request hợp lệ). Một **SLO (Service Level Objective)** là mục tiêu độ tin cậy kỹ thuật nội bộ trên một cửa sổ trượt (ví dụ `99.9%` trong 28 ngày). Một **SLA (Service Level Agreement)** là hợp đồng pháp lý/kinh doanh với khách hàng bên ngoài quy định khoản tín dụng tài chính hoặc tiền phạt nếu độ tin cậy rớt xuống dưới ngưỡng nới lỏng hơn (ví dụ `99.5%`). Luôn đặt **SLO khắt khe hơn SLA** để đội kỹ thuật nhận cảnh báo và đóng băng phát hành *trước khi* kích hoạt điều khoản phạt pháp lý!",
        keyPoints: [
          "SLI tốt đo lường nỗi đau người dùng (tính sẵn sàng, độ trễ, độ mới dữ liệu)—không phải % CPU gây nhiễu hay thời gian bật máy chủ.",
          "Độ tin cậy 100% hầu như không bao giờ là SLO đúng: theo đuổi 0.01% cuối cùng tiêu tốn công sức tăng theo cấp số nhân và làm tê liệt tốc độ phát triển tính năng.",
          "Không bao giờ lấy thẳng SLO kỹ thuật nội bộ làm SLA hợp đồng—hãy chừa biên độ an toàn cho những sự cố bất khả kháng.",
        ],
      },
      "sre-error-budgets": {
        heading: "Error Budgets & Cảnh báo Burn Rate",
        summary:
          "Error budget (`1 - SLO`) biến các cuộc tranh luận về độ tin cậy giữa Product và SRE thành dữ liệu khách quan.",
        body: "Nếu SLO của bạn là `99.9%` trên `10,000` request, **Error Budget** của bạn là `0.1% × 10,000 = 10` request lỗi. Chừng nào error budget còn dương, đội sản phẩm có thể đẩy tính năng, chạy thử nghiệm chaos và deploy nhanh chóng. Khi các bản deploy lỗi đốt cháy budget xuống `0%`, chính sách sẽ kích hoạt **đóng băng phát hành (release freeze)**: tạm dừng ra mắt tính năng mới để tập trung hoàn toàn vào sửa lỗi độ tin cậy, rollback tự động và khả năng chịu tải. Trong SRE thực tế, **cảnh báo multi-window burn-rate** chỉ gọi kỹ sư trực khi tốc độ đốt budget nhanh gấp 14 lần mức bền vững—tránh đánh thức ồn ào vì những lỗi thoáng qua đơn lẻ.",
        keyPoints: [
          "`99.9%` ('ba số chín') trong 30 ngày chỉ cho phép tổng thời gian gián đoạn `~43.2 phút`; `99.99%` chỉ cho phép `~4.3 phút`!",
          "Error budget điều chỉnh lợi ích chung: SRE chấp nhận rủi ro có kiểm soát trong phạm vi budget, và đội sản phẩm tôn trọng lệnh đóng băng khi budget cạn.",
          "Loại trừ các lỗi `4xx` dự kiến phía client (dữ liệu đầu vào sai từ người dùng) khỏi SLI tính sẵn sàng trừ khi đo riêng lỗi suy giảm auth/rate-limit.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra SLI nền (99.98%) vs 99.9% SLO / 99.5% SLA",
        "Mô phỏng lỗi canary đốt cháy error budget",
        "Kích hoạt Release Freeze SLO nội bộ trước khi vi phạm SLA",
        "So sánh sự cố lớn làm vi phạm SLA bên ngoài",
      ],
      challengeTargetSummary:
        "Đốt cháy Error Budget của SLO 99.9% nội bộ xuống 0% (RELEASE FREEZE) trong khi vẫn giữ SLA 99.5% bên ngoài ở trạng thái SAFE.",
    },
    guidedSteps: {
      "sre-step-1": {
        title: "Xem xét Vùng đệm Error Budget ban đầu",
        instruction:
          "Kiểm tra `SLO 99.9%` đang được chọn (`Budget: 10 errs` trên `10,000`) trong khi `External SLA Contract` ở mức `99.5%`.",
        recommendedAction:
          "Quan sát 4 thẻ telemetry ở trạng thái nền.",
        observationPrompt:
          "Observed SLI khởi đầu ở `99.980%` với `80.0%` error budget còn lại (`8 errs left`).",
      },
      "sre-step-2": {
        title: "Kích hoạt Release Freeze trước khi vi phạm SLA",
        instruction:
          "Nhấn `+2k Canary Bug (8 errs)` hai lần để đẩy tổng số lỗi vượt quá budget của SLO 99.9%.",
        recommendedAction: "Nhấn `+2k Canary Bug (8 errs)` hai lần.",
        observationPrompt:
          "Remaining Error Budget chạm `0.0% (RELEASE FREEZE)`, nhưng Observed SLI (`~99.87%`) vẫn nằm an toàn trên mức SLA hợp đồng `99.5%`!",
      },
    },
    experiments: {
      "sre-exp-major-outage": {
        title: "Sự cố lớn vi phạm cả SLO lẫn SLA hợp đồng",
        hypothesis:
          "Mô phỏng hai đợt `+2k Major Outage (45 errs)` đẩy Observed SLI xuống dưới `99.5%`, chuyển External SLA Contract thành `BREACHED`.",
        controlsToAdjust: [
          "Reset",
          "Nhấn +2k Major Outage (45 errs) hai lần",
        ],
        expectedObservation:
          "92 lỗi trên 14,000 request cho ra SLI `99.34%` < SLA `99.5%`.",
        takeaway:
          "Cảnh báo burn-rate gắn với SLO khắt khe hơn (99.9%) cảnh báo đội ngũ sớm trước khi sự cố phình to thành vi phạm SLA.",
      },
      "sre-exp-healthy-dilution": {
        title: "Phục hồi Error Budget nhờ lưu lượng khỏe mạnh duy trì",
        hypothesis:
          "Thêm nhiều đợt `+2k Healthy Reqs (1 err)` sẽ dần tăng mẫu số và bổ sung lại tỷ lệ phần trăm error budget.",
        controlsToAdjust: [
          "Sau trạng thái đóng băng Canary Bug, nhấn +2k Healthy Reqs (1 err) 5+ lần",
        ],
        expectedObservation:
          "Khi tổng request hợp lệ tăng nhanh hơn lỗi, `SLI` leo ngược lên trên `99.9%`.",
        takeaway:
          "Cửa sổ trượt 28 ngày tự nhiên phục hồi budget khi bản deploy lỗi được rollback và lưu lượng khỏe mạnh chiếm ưu thế.",
      },
    },
    failureScenarios: {
      "sre-fail-slo-equals-sla": {
        title: "Đặt SLA bên ngoài bằng đúng SLO nội bộ (Không có vùng đệm)",
        trigger:
          "Hợp đồng bán hàng cam kết SLA `99.99%` trong khi kỹ thuật vận hành theo SLO `99.99%`.",
        impact:
          "Ngay khi một trục trặc nhỏ 5 phút dùng hết budget kỹ thuật, điều khoản bồi thường SLA pháp lý kích hoạt lập tức mà không có biên độ cảnh báo.",
        mitigation:
          "Giữ SLO nội bộ khắt khe hơn SLA hợp đồng (ví dụ: SLO 99.95% so với SLA 99.9%).",
      },
      "sre-fail-alert-fatigue": {
        title: "Đánh thức trực đêm vì các lỗi 500 thoáng qua thay vì Burn Rate",
        trigger:
          "Quy tắc cảnh báo gọi PagerDuty bất cứ khi nào tỷ lệ lỗi trong 1 phút > 0.1%.",
        impact:
          "Kỹ sư bị gọi dậy 10 lần mỗi tuần vì những trục trặc vô hại kéo dài 5 giây hầu như không ảnh hưởng tới 0.5% budget tháng.",
        mitigation:
          "Áp dụng cảnh báo SLO đa cửa sổ, đa tốc độ đốt (multi-window, multi-burn-rate) của Google SRE để chỉ báo động khi tốc độ đốt kéo dài đe dọa budget tháng.",
      },
    },
    challenge: {
      title: "Chứng minh Vùng đệm An toàn SLO-Trước-SLA",
      prompt:
        "Giữ SLO ở mức `99.9%` (`SLA 99.5%`) và làm cạn kiệt Error Budget nội bộ (`RELEASE FREEZE`) trong khi vẫn giữ External SLA ở trạng thái `SAFE`.",
      hints: [
        "Nhấn `+2k Canary Bug (8 errs)` hai lần từ trạng thái reset `99.9%`.",
      ],
      successMessage:
        "Đã xác minh quản trị SRE! Lệnh đóng băng SLO nội bộ đã chặn đứng sự suy giảm từ sớm trước khi vi phạm SLA khách hàng.",
    },
    nodeExplanations: {
      "sli-meter": {
        label: "SLI Ratio (Good / Total)",
        role: "Đo tỷ lệ thành công thực tế phía người dùng từ các request hợp lệ (`good / total`).",
        healthyBehavior: "Duy trì trên mục tiêu SLO nội bộ (`>= 99.9%`).",
        failureMode:
          "Tụt mạnh khi gặp canary deploy lỗi hoặc sự cố dịch vụ phía sau.",
        tuningTip:
          "Định nghĩa rõ các ngoại lệ SLI ngay từ đầu (ví dụ: loại trừ lỗi `400`/`404` phía client, tính các timeout `5xx` tại gateway).",
      },
      "error-budget": {
        label: "Error Budget Policy Gate",
        role: "Theo dõi `allowedBadBudget - badRequests` đối chiếu với SLO nội bộ.",
        healthyBehavior:
          "Cho phép ra mắt tính năng nhanh và thử nghiệm có kiểm soát khi còn dương.",
        failureMode:
          "Chạm mức `0%` sẽ đóng băng việc tung tính năng mới cho tới khi công tác cải thiện độ tin cậy khôi phục lại biên độ.",
        tuningTip:
          "Kết hợp error budgets với cổng rollback canary tự động (Bài 88) để chặn deploy lỗi chỉ trong vài phút.",
      },
    },
    quiz: {
      "sre-q1": {
        conceptTag: "sli-slo-sla-diff",
        question: "Phát biểu nào phân biệt chính xác SLI, SLO và SLA?",
        explanation:
          "SLI = phép đo thực tế; SLO = mục tiêu nội bộ; SLA = cam kết kinh doanh với bên ngoài.",
        options: {
          a: {
            text: "SLI là tỷ lệ metric đo được, SLO là mục tiêu độ tin cậy nội bộ, và SLA là hợp đồng pháp lý bên ngoài có điều khoản phạt.",
          },
          b: {
            text: "SLA khắt khe hơn SLO để khách hàng nhận bồi thường trước khi kỹ sư kịp phát hiện.",
            whyWrong:
              "SLO nội bộ luôn phải *khắt khe hơn* SLA dành cho khách hàng.",
          },
          c: {
            text: "SLI và SLA là cách viết khác nhau của mức tải CPU trung bình.",
            whyWrong:
              "SLI đo sức khỏe dịch vụ theo cảm nhận người dùng, không đo CPU thô của host.",
          },
          d: {
            text: "SLO nghĩa là không bao giờ cho phép bất kỳ lỗi nào xảy ra trong mọi hoàn cảnh.",
            whyWrong:
              "SLO định nghĩa tường minh một Error Budget khác không được phép xảy ra (`1 - SLO`).",
          },
        },
      },
      "sre-q2": {
        conceptTag: "error-budget-math",
        question:
          "API của bạn xử lý `1,000,000` request hợp lệ trong 28 ngày với SLO tính sẵn sàng là `99.9%`. Tổng Error Budget là bao nhiêu?",
        explanation:
          "Error Budget = `(1 - 0.999) × 1,000,000 = 1,000` request lỗi.",
        options: {
          a: {
            text: "`1,000` request thất bại (`0.1%` của `1,000,000`).",
          },
          b: {
            text: "`100,000` request thất bại.",
            whyWrong: "Con số đó ứng với SLO `90%`, không phải `99.9%`.",
          },
          c: {
            text: "`0` request thất bại.",
            whyWrong:
              "Error budget `0` tương ứng với SLO `100%` phi thực tế.",
          },
          d: {
            text: "`10` request thất bại.",
            whyWrong: "`0.001 × 1,000,000 = 1,000`.",
          },
        },
      },
      "sre-q3": {
        conceptTag: "why-not-100",
        question:
          "Vì sao Google SRE khuyên không nên đặt SLO độ tin cậy `100%` cho hầu hết mọi sản phẩm?",
        explanation:
          "Mỗi 'số chín' tăng thêm tốn chi phí dự phòng, độ phức tạp và tốc độ lặp chậm lại khoảng gấp 10 lần.",
        options: {
          a: {
            text: "Phần trăm lẻ cuối cùng mang lại giá trị suy giảm cho người dùng (vốn bị che khuất bởi mạng di động thiếu ổn định của client) trong khi làm đóng băng mọi tốc độ ra mắt tính năng và đội chi phí đa vùng theo cấp số nhân.",
          },
          b: {
            text: "Vì số dấu phẩy động không thể biểu diễn giá trị `100.0`.",
            whyWrong:
              "Rào cản nằm ở lỗi phần cứng/mạng thực tế và chi phí tốc độ, không phải toán học IEEE 754.",
          },
          c: {
            text: "Vì Prometheus cấm các mục tiêu trên `99%`.",
            whyWrong: "Prometheus hỗ trợ bất kỳ ngưỡng số nào.",
          },
          d: {
            text: "Vì `100%` đòi hỏi phải tắt sao lưu.",
            whyWrong:
              "Độ tin cậy cao đòi hỏi thêm dự phòng, làm tăng chi phí và gánh nặng điều phối.",
          },
        },
      },
      "sre-q4": {
        conceptTag: "good-sli",
        question:
          "Metric nào là SLI tính sẵn sàng hướng người dùng TỐT NHẤT cho một API thanh toán?",
        explanation:
          "SLI tốt đo lường kết quả mà bên gọi trải nghiệm trực tiếp tại ranh giới service.",
        options: {
          a: {
            text: "Tỷ lệ phần trăm các HTTP request `/checkout` hợp lệ trả về mã không phải 5xx trong ngưỡng độ trễ cho phép (`good / valid`).",
          },
          b: {
            text: "Mức sử dụng CPU trung bình trên các node Kubernetes.",
            whyWrong:
              "CPU có thể chỉ 20% trong khi DB pool bị deadlock khiến 100% lượt thanh toán của người dùng thất bại.",
          },
          c: {
            text: "Số dòng code được deploy mỗi tuần.",
            whyWrong:
              "Số lần deploy đo lường hoạt động, không đo độ tin cậy phía người dùng.",
          },
          d: {
            text: "Tổng RAM gắn trên load balancer.",
            whyWrong:
              "Năng lực phần cứng không phải là chỉ số trải nghiệm người dùng.",
          },
        },
      },
      "sre-q5": {
        conceptTag: "release-freeze",
        question:
          "Khi error budget chạm mức `0%` vào giữa tháng, chính sách Error Budget lành mạnh quy định điều gì?",
        explanation:
          "Error budget tạo ra một bản giao kèo kỹ thuật minh bạch, không đổ lỗi để cân bằng giữa tốc độ và sự ổn định.",
        options: {
          a: {
            text: "Tạm dừng ra mắt các tính năng rủi ro và ưu tiên cải thiện độ tin cậy (kiểm thử, rollback, khả năng phục hồi) cho đến khi budget phục hồi.",
          },
          b: {
            text: "Xóa dashboard giám sát để đội ngũ deploy nhanh hơn.",
            whyWrong:
              "Che giấu telemetry sẽ dẫn thẳng tới thảm họa vi phạm SLA.",
          },
          c: {
            text: "Tự ý hạ thấp SLA khách hàng cho quá khứ.",
            whyWrong:
              "Không thể âm thầm hạ cam kết SLA hợp đồng giữa chu kỳ thanh toán.",
          },
          d: {
            text: "Vô hiệu hóa các health check tự động.",
            whyWrong:
              "Tắt health check làm độ tin cậy suy giảm nghiêm trọng hơn.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Google SRE Production Services (Search, Gmail, Cloud)",
        scenario:
          "Định nghĩa SLI/SLO về tính sẵn sàng & độ trễ cho từng service kèm cảnh báo burn-rate đa cửa sổ và chính sách phát hành theo error-budget.",
        whyItFits:
          "Xóa bỏ xung đột cảm tính giữa tốc độ ra mắt sản phẩm và sự ổn định vận hành.",
      },
      {
        system: "Stripe / AWS Managed Service SLAs vs Internal SLOs",
        scenario:
          "Công bố SLA bên ngoài ở mức 99.9%–99.99% trong khi các đội kỹ thuật bám sát SLO nội bộ khắt khe hơn ở mức 99.95%–99.995%.",
        whyItFits:
          "Bảo vệ niềm tin khách hàng và ngăn chặn việc phải hoàn tiền phạt SLA nhờ can thiệp error-budget sớm.",
      },
    ],
    tradeOffs: {
      pros: [
        "Gắn kết đội ngũ sản phẩm và kỹ thuật xoay quanh độ tin cậy hướng người dùng đo lường được thay vì cảm tính.",
        "Error budget cho phép thử nghiệm an toàn khi còn dương và tự động ổn định lại hệ thống khi độ tin cậy trượt dốc.",
      ],
      cons: [
        "Đòi hỏi đo đạc sạch sẽ (loại trừ gọn gàng lỗi client/bot không hợp lệ) và sự đồng thuận tổ chức để tôn trọng lệnh đóng băng phát hành.",
        "Các SLI đa tầng quá phức tạp sẽ gây bối rối cho người ứng cứu giữa sự cố áp lực cao.",
      ],
      useWhen:
        "Vận hành bất kỳ service production hướng người dùng hoặc đối tác nào có lịch trình deploy liên tục.",
      avoidWhen:
        "Đặt SLO nội bộ bằng với SLA bên ngoài, hoặc cấu hình cảnh báo theo CPU thô thay vì SLI hướng người dùng.",
    },
    commonMisconceptions: [
      {
        misconception: "SLO và SLA là hai thuật ngữ thay thế cho nhau.",
        reality:
          "SLO là mục tiêu kỹ thuật nội bộ đi kèm error budget; SLA là hợp đồng pháp lý bên ngoài kèm chế tài phạt và luôn phải nới lỏng hơn SLO.",
      },
      {
        misconception:
          "Hướng tới 100% uptime là tiêu chuẩn vàng của kỹ thuật.",
        reality:
          "100% không chừa bất kỳ dư địa nào cho deploy hay nâng cấp và lãng phí nguồn lực khổng lồ vào những biên độ vô hình với người dùng cuối.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng tỷ lệ request good/bad tích lũy trên cửa sổ mở rộng bắt đầu từ `10,000` request.",
        "Giả định toàn bộ request mô phỏng đều là lưu lượng hợp lệ tính vào SLI (đã loại trừ lỗi lạm dụng 4xx phía client).",
      ],
      limitations: [
        "Mô hình hóa budget dựa trên tổng đếm tích lũy thay vì cửa sổ trượt 28 ngày hay cặp cảnh báo burn-rate đa cửa sổ (5m/1h + 6h/3d).",
        "Không tách riêng error budget cho latency-SLO song song với availability SLI.",
      ],
      disclaimer:
        "Mô hình error-budget SRE phục vụ học tập; hãy tham khảo hướng dẫn Google SRE Workbook cho công thức cửa sổ trượt và cảnh báo multi-burn-rate.",
    },
    keyTakeaways: [
      "SLI = tỷ lệ đo được (`good / valid`); SLO = mục tiêu độ tin cậy nội bộ; SLA = hợp đồng pháp lý bên ngoài.",
      "Luôn đặt SLO nội bộ khắt khe hơn SLA bên ngoài để lệnh đóng băng error-budget bảo vệ khách hàng trước khi xảy ra phạt hợp đồng.",
      "Error budget (`1 - SLO`) biến tranh luận tốc độ-vs-độ tin cậy thành quyết định kỹ thuật khách quan.",
    ],
    references: {
      "ref-google-sre-slo": {
        title: "Google SRE Book — Chapter 4: Service Level Objectives",
        note: "Định nghĩa chuẩn mực về SLI, SLO, SLA và cách lựa chọn mục tiêu độ tin cậy.",
      },
      "ref-google-sre-workbook-alerting": {
        title: "The Site Reliability Workbook — Chapter 5: Alerting on SLOs",
        note: "Trình bày chi tiết về tốc độ đốt error budget và cảnh báo đa cửa sổ.",
      },
    },
  },

  // =========================================================================
  // 84. Latency Percentiles
  // =========================================================================
  "t11-84-latency-percentiles": {
    title: "Latency Percentiles",
    subtitle:
      "Tính p50/p95/p99 từ dữ liệu quan sát thực tế, ngụy biện trung bình cộng và khuếch đại đuôi khi fan-out",
    summary:
      "Sinh động 1,000 quan sát độ trễ request có seed, chứng kiến `mean` và `p50` vẫn êm đềm đánh lừa trong khi `p99` bùng nổ dưới fan-out microservice song song, và hiểu vì sao lấy trung bình cộng các percentile là sai lầm.",
    learningObjectives: [
      "Tính `p50`, `p95`, `p99` và `p99.9` từ phân phối mẫu quan sát thực tế thay vì giả định đường cong chuẩn đối xứng Gaussian.",
      "Chứng minh cả về mặt toán học lẫn thực nghiệm vì sao fan-out microservice song song (`K` lời gọi) khuếch đại xác suất độ trễ đuôi (`1 - (1 - p)^K`).",
      "Giải thích vì sao lấy trung bình cộng percentile giữa các máy chủ bị sai về mặt toán học—và vì sao histogram HDR/DDSketch/Prometheus phải gộp số đếm thô trước.",
    ],
    theorySections: {
      "lp-why-averages-lie": {
        heading:
          "Vì sao Trung bình & Trung vị che giấu nỗi đau người dùng (Và Percentiles mới quan trọng)",
        summary:
          "Phân phối độ trễ thực tế lệch phải rất mạnh và đa đỉnh do tạm dừng GC, trượt cache và hàng đợi khóa.",
        body: "Hãy tưởng tượng 97% request hoàn thành trong `16 ms` trong khi 3% gặp phải đợt tạm dừng GC hoặc trượt cache mất `250 ms`. Giá trị **mean (trung bình)** nằm yên bình quanh `~23 ms` và **p50 (trung vị)** giữ ở `16 ms`, khiến dashboard trông xanh mượt—nhưng **p99** đã lên tới `250+ ms`! Tệ hơn, trong các ứng dụng web nơi việc tải một trang phát ra **10–25 lời gọi API/shard song song** (fan-out `K`), trang web phải chờ lời gọi **chậm nhất** (`max(call_1..call_K)`). Với tỷ lệ đỉnh đuôi mỗi lời gọi là `3%` và `K=25`, xác suất *ít nhất một* lời gọi con rơi vào đuôi nhảy lên `1 - 0.97^25 = 53.3%`—biến một 'trục trặc hiếm 3%' thành sự chậm chạp cho đa số người dùng (*The Tail at Scale*, Dean & Barroso 2013).",
        keyPoints: [
          "Mọi percentile trong bài lab này (`p50`, `p95`, `p99`, `p99.9`) đều được tính trực tiếp bằng nội suy tuyến tính NIST R-7 từ 1,000 quan sát mô phỏng—không bao giờ hardcode.",
          "Khuếch đại fan-out: `P(ít nhất một lời gọi con chậm) = 1 - (1 - p_slow)^K`.",
          "Giảm thiểu khuếch đại đuôi bằng hedged requests, timeouts + fallbacks và cắt giảm các chặng fan-out không cần thiết.",
        ],
      },
      "lp-merging-and-coordinated-omission": {
        heading:
          "Vì sao không thể lấy trung bình cộng Percentiles & Coordinated Omission",
        summary:
          "Lấy trung bình p99 trên 10 máy chủ tạo ra con số vô nghĩa; hãy gộp histograms hoặc sketches.",
        body: "Một sai lầm telemetry tai tiếng là tính `p99` cục bộ trên 10 API pod rồi lấy `AVG(p99)` trên dashboard! Nếu Pod 1 nhận 10 request (`p99 = 500 ms`) và Pods 2–10 nhận 10,000 request (`p99 = 20 ms`), việc lấy trung bình cộng ra `68 ms`—hoàn toàn vô giá trị! Percentiles là đại lượng **không cộng tính (non-additive)**; bạn phải tổng hợp **latency histograms** (hàm `histogram_quantile()` của Prometheus trên các bộ đếm `_bucket` tích lũy) hoặc các quantile sketch có thể gộp (`DDSketch`, `HdrHistogram`). Đồng thời hãy cảnh giác **Coordinated Omission** trong các công cụ tạo tải: nếu benchmark tạm dừng gửi request tiếp theo cho đến khi request chậm trước đó xong, nó sẽ lấy mẫu thiếu nghiêm trọng các đợt treo hệ thống.",
        keyPoints: [
          "Không bao giờ lấy trung bình cộng `p95`/`p99` qua các host hoặc cửa sổ thời gian; luôn gộp các bộ đếm theo bucket hoặc quantile sketches trước.",
          "Trong kiểm thử tải open-loop, hãy lập lịch thời điểm gửi request độc lập với thời điểm hoàn thành phản hồi để tránh Coordinated Omission.",
          "Theo dõi đồng thời `p50` (trải nghiệm điển hình), `p95`/`p99` (đuôi SLO) và `p99.9` (điểm treo ngoại lai).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra phân phối quan sát K=1",
        "Quét tỷ lệ tail spike (1% -> 8%)",
        "Tăng Parallel Fan-Out lên K=10 hoặc K=25",
        "So sánh độ phân kỳ Mean/p50 vs p99",
      ],
      challengeTargetSummary:
        "Tăng Parallel Fan-Out Calls lên K >= 10 (với tỷ lệ tail spike >= 3%) và quan sát giá trị p99 tính được vọt qua 180 ms.",
    },
    guidedSteps: {
      "lp-step-1": {
        title: "Kiểm tra Phân phối Lời gọi Đơn (K=1)",
        instruction:
          "Quan sát 1,000 mẫu độ trễ có seed ở mức `K=1` và tỷ lệ tail spike `3%`.",
        recommendedAction:
          "So sánh `Mean`, `p50`, `p95` và `p99` trên các thẻ KPI.",
        observationPrompt:
          "`p50` giữ quanh ~16 ms và `Mean` trông êm dịu (~25 ms), dù `p99` đã vươn tới ~300+ ms do phần đuôi 3%.",
      },
      "lp-step-2": {
        title: "Khuếch đại Tail Latency qua Parallel Fan-Out (K=10 / K=25)",
        instruction:
          "Nhấn `K=10` và `K=25` trong khi giữ nguyên tỷ lệ tail spike `3%`.",
        recommendedAction:
          "Nhấn `K=10` (hoặc `K=25`) và quan sát các cột histogram dịch chuyển sang phải.",
        observationPrompt:
          "Chú ý `Fan-Out Tail Hit %` vọt lên ~26% tại `K=10` và ~53% tại `K=25`, kéo `p95` và `p99` tăng vọt mạnh mẽ!",
      },
    },
    experiments: {
      "lp-exp-tail-sweep": {
        title: "Vì sao ngay cả 1% Tail cũng trở nên phổ biến ở K=25",
        hypothesis:
          "Hạ tỷ lệ tail spike mỗi lời gọi xuống `1%` tại `K=25` vẫn cho xác suất `1 - 0.99^25 ≈ 22.2%` dính phải một lời gọi chậm, giữ `p95`/`p99` ở mức cao.",
        controlsToAdjust: ["K -> 25", "Tail Spike Rate -> 1%"],
        expectedObservation:
          "`Fan-Out Tail Hit %` hiển thị `22.2%`, tức hơn 1 trên 5 request fan-out gặp phải tail spike.",
        takeaway:
          "Trong kiến trúc fan-out rộng, bạn phải triệt tiêu `p99.9` ở mọi service lá để bảo vệ `p95` tại bộ tổng hợp.",
      },
      "lp-exp-median-vs-p99": {
        title: "Độ trơ của Trung vị trước các Tail Spike 3%",
        hypothesis:
          "Tại `K=1`, tăng tỷ lệ tail spike từ `1%` lên `8%` chỉ làm `p50` đổi ~1 ms trong khi làm `p95` và `p99` nhảy vọt dữ dội.",
        controlsToAdjust: [
          "K -> 1",
          "So sánh Tail Spike Rate 1% và 8%",
        ],
        expectedObservation:
          "`p50` vẫn neo ở bucket `0–20ms` trong khi `p95` nhảy vọt sang vùng đuôi `150–350ms`.",
        takeaway:
          "Chỉ giám sát `p50` hoặc độ trễ trung bình khiến đội ngũ mù mờ trước các suy giảm đuôi nghiêm trọng ảnh hưởng người dùng thật.",
      },
    },
    failureScenarios: {
      "lp-fail-avg-p99": {
        title: "Quyết định năng lực sai lầm do lấy trung bình p99 đã tính sẵn",
        trigger:
          "Dashboard chạy `AVG(pod_p99)` trên 50 Kubernetes pod có lưu lượng lệch nhau.",
        impact:
          "Che giấu vụ nổ độ trễ đuôi của hot-shard (`1500 ms` trên shard bận) đằng sau 49 pod nhàn rỗi.",
        mitigation:
          "Xuất các bucket histogram độ trễ tích lũy (`le=...`) và tính giá trị toàn cụm bằng `histogram_quantile(0.99, sum by (le) (rate(...)))`.",
      },
      "lp-fail-coordinated-omission": {
        title: "Coordinated Omission che giấu các đợt treo GC trong Load Benchmark",
        trigger:
          "Benchmark closed-loop chờ từng request hoàn tất trước khi gửi request kế tiếp.",
        impact:
          "Khi server bị treo trong 2 giây, benchmark gửi 0 request trong suốt lúc treo và báo cáo thấp giả tạo giá trị `p99`.",
        mitigation:
          "Sử dụng lịch gửi request tốc độ không đổi dạng open-loop (`wrk2`, `k6 constant-arrival-rate`) để đo độ trễ từ thời điểm gửi dự kiến.",
      },
    },
    challenge: {
      title: "Chứng minh Khuếch đại Tail Latency khi Fan-Out",
      prompt:
        "Cấu hình `K >= 10` lời gọi fan-out song song với tỷ lệ tail spike mỗi lời gọi `>= 3%` sao cho `p99` tính được vượt quá `180 ms`.",
      hints: [
        "Nhấn `K=10` hoặc `K=25` trong khi vẫn giữ mức tail spike `3%` (hoặc `8%`).",
      ],
      successMessage:
        "Đã xác minh khuếch đại đuôi! Các percentile tính từ 1,000 lần chạy đã chứng minh fan-out song song phóng đại các đỉnh đuôi ở tầng lá như thế nào.",
    },
    nodeExplanations: {
      "sample-generator": {
        label: "Seeded Observation Generator",
        role: "Rút ra 1,000 độ trễ `max(K calls)` xác định bằng `SeededPRNG` theo nền log-normal + các tail spike hàm mũ.",
        healthyBehavior:
          "Tụ cụm chặt chẽ trong các bucket `0–20ms` và `20–50ms` khi `K=1`.",
        failureMode:
          "Khối lượng mẫu dồn sang các bucket `150–350ms+` khi độ rộng fan-out song song `K` tăng lên.",
        tuningTip:
          "Dùng hedged requests (gửi bản sao dự phòng sau thời gian chờ `p95` nếu thao tác có tính idempotent) để cắt mạnh `p99` khi fan-out.",
      },
      "percentile-calc": {
        label: "NIST R-7 Percentile Calculator",
        role: "Sắp xếp 1,000 mẫu quan sát và tính chính xác `p50`, `p95`, `p99` và `p99.9`.",
        healthyBehavior:
          "Phản ánh đúng độ lệch hai đỉnh phi Gaussian mà không hardcode số liệu.",
        failureMode:
          "Không bao giờ thay thế việc tổng hợp mẫu thô/histogram bằng trung bình cộng của các giá trị trung bình.",
        tuningTip:
          "Trong production, hãy dùng Prometheus native histograms hoặc `DDSketch` để tính các quantile gộp được với sai số bị chặn.",
      },
    },
    quiz: {
      "lp-q1": {
        conceptTag: "averaging-fallacy",
        question:
          "Vì sao `AVG(p99)` trên 20 microservice pod lại sai về mặt toán học?",
        explanation:
          "Cộng dồn các bucket histogram tích lũy giúp bảo toàn chính xác trọng số toàn cụm trước khi nội suy phân vị thứ 99.",
        options: {
          a: {
            text: "Percentiles là thống kê thứ hạng không cộng tính; bạn phải gộp bộ đếm bucket histogram thô hoặc quantile sketches (`DDSketch`) trước, rồi mới lấy phân vị thứ 99.",
          },
          b: {
            text: "Vì `p99` luôn bằng `p50` trên Linux.",
            whyWrong:
              "Trong các phân phối lệch, `p99` thường cao hơn `p50` từ 5x–50x.",
          },
          c: {
            text: "Vì phép chia cho 20 gây tràn số nguyên.",
            whyWrong:
              "Sai sót nằm ở tính hợp lệ thống kê, không phải lỗi tràn số học.",
          },
          d: {
            text: "Vì Prometheus cấm dùng `p99`.",
            whyWrong:
              "Prometheus tính quantile toàn cụm hợp lệ qua `histogram_quantile` trên các chuỗi `_bucket` đã tính tổng.",
          },
        },
      },
      "lp-q2": {
        conceptTag: "fan-out-math",
        question:
          "Một request người dùng tạo ra `20` backend RPC song song, và mỗi RPC có xác suất độc lập `2%` mất > 300 ms. Khoảng bao nhiêu phần trăm request người dùng vượt quá 300 ms?",
        explanation:
          "Kết quả kinh điển *Tail at Scale* của Dean & Barroso giải thích vì sao độ trễ đuôi thống trị các hệ thống fan-out phân tán.",
        options: {
          a: {
            text: "`1 - (0.98)^20 ≈ 33.2%` — xấp xỉ một phần ba tổng số request của người dùng!",
          },
          b: {
            text: "`2%` — các lời gọi song song không bao giờ ảnh hưởng tỷ lệ đuôi đầu-cuối.",
            whyWrong:
              "Việc phải chờ *tất cả* 20 phản hồi đồng nghĩa lời gọi *chậm nhất* trong 20 lời gọi quyết định độ trễ người dùng.",
          },
          c: {
            text: "`0.1%` — các lời gọi song song tự triệt tiêu lẫn nhau.",
            whyWrong:
              "Độ trễ lấy hàm `max()`, không lấy `mean()`, qua các lời gọi con song song.",
          },
          d: {
            text: "Tự động là `100%`.",
            whyWrong:
              "Với 20 lời gọi ở mức 2%, `(0.98)^20 ≈ 66.8%` vẫn giữ được tốc độ nhanh.",
          },
        },
      },
      "lp-q3": {
        conceptTag: "coordinated-omission",
        question:
          "'Coordinated Omission' trong đo kiểm độ trễ (latency benchmarking) là gì?",
        explanation:
          "Luôn đo kiểm tail latency bằng lịch đến open-loop nhằm đo cả thời gian phục vụ lẫn thời gian chờ hàng đợi tính từ lúc dự kiến gửi.",
        options: {
          a: {
            text: "Trình tạo tải closed-loop chờ phản hồi chậm hoàn tất rồi mới gửi request tiếp theo, khiến các đợt treo bị lấy mẫu thiếu và làm `p99` trông đẹp giả tạo.",
          },
          b: {
            text: "Khi hai node Raft bỏ qua việc gửi heartbeat.",
            whyWrong:
              "Coordinated omission là sai sót phương pháp đo độ trễ, không liên quan tới Raft.",
          },
          c: {
            text: "Loại bỏ các phản hồi `404` khỏi HTTP logs.",
            whyWrong: "Lọc 404 là cấu hình log bình thường.",
          },
          d: {
            text: "Nén JSON payload bằng Brotli.",
            whyWrong: "Nén dữ liệu không liên quan tới lịch trình đo đạc.",
          },
        },
      },
      "lp-q4": {
        conceptTag: "hedged-requests",
        question:
          "Các hệ thống lưu trữ phân tán lớn (như Bigtable/Dynamo) giảm thiểu các đỉnh đuôi `p99` hiếm gặp trên thao tác đọc idempotent bằng cách nào?",
        explanation:
          "Trì hoãn lời gọi dự phòng cho đến mốc `p95` chỉ tăng tối đa ~5% lưu lượng đọc trong khi cắt giảm đáng kể tail latency `p99.9`.",
        options: {
          a: {
            text: "Hedged requests: nếu replica đầu tiên chưa trả lời sau thời gian chờ `p95` kỳ vọng, gửi thêm một yêu cầu đọc trùng lặp tới replica thứ hai và dùng kết quả nào về trước.",
          },
          b: {
            text: "Gửi `100` lệnh ghi trùng lặp cho mỗi giao dịch trừ tiền.",
            whyWrong:
              "Hedged requests CHỈ dành cho các lệnh đọc idempotent an toàn và được giới hạn chặt (ví dụ sau `p95`) để tránh nhân đôi tải.",
          },
          c: {
            text: "Xóa các bucket histogram trên mốc 50 ms.",
            whyWrong:
              "Ẩn các bucket chậm không làm các request thực tế nhanh hơn.",
          },
          d: {
            text: "Chuyển sang dùng session `Single-Node RAM`.",
            whyWrong: "Không liên quan tới kỹ thuật hedging cho lệnh đọc đuôi.",
          },
        },
      },
      "lp-q5": {
        conceptTag: "mean-vs-p99",
        question:
          "Vì sao chỉ số độ trễ trung bình (`mean`) có thể trông hoàn toàn khỏe mạnh trong khi 1% khách hàng thanh toán giá trị cao phải đợi hơn 2 giây?",
        explanation:
          "Percentiles nắm bắt đúng trải nghiệm của 5% (`p95`) và 1% (`p99`) request chậm nhất mà không bị pha loãng.",
        options: {
          a: {
            text: "99% phản hồi nhanh 15 ms chi phối giá trị trung bình số học, làm pha loãng hoàn toàn 1% các điểm ngoại lai 2,000 ms (`mean ≈ 35 ms`, `p99 >= 2,000 ms`).",
          },
          b: {
            text: "Trung bình số học bỏ qua các giá trị lớn hơn 100 ms.",
            whyWrong:
              "Giá trị trung bình vẫn tính cả các điểm ngoại lai, chỉ là bị pha loãng theo tỷ lệ 99-trên-1.",
          },
          c: {
            text: "`p99` luôn bằng một nửa giá trị trung bình.",
            whyWrong:
              "`p99 >= p50` luôn đúng, và với độ trễ lệch phải thì `p99 >> mean`.",
          },
          d: {
            text: "Trình duyệt làm tròn mọi phản hồi xuống `15 ms`.",
            whyWrong: "Người dùng thực sự phải chịu thời gian chờ 2 giây.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Google Search Fan-Out & *The Tail at Scale*",
        scenario:
          "Các truy vấn fan-out qua hàng trăm shard chỉ mục, nơi việc chờ đợi shard chậm nhất quyết định tổng độ trễ truy vấn.",
        whyItFits:
          "Sử dụng hedged requests, tied requests và canary timeouts dựa trên các histogram `p95`/`p99` quan sát được.",
      },
      {
        system: "Datadog DDSketch & Prometheus Native Histograms",
        scenario:
          "Tổng hợp gọn gàng các bản phác thảo độ trễ service phân tán xuyên suốt cụm Kubernetes với sai số tương đối bị chặn.",
        whyItFits:
          "Tạo ra các metric `p99` toàn cụm hợp lệ về mặt toán học mà không cần lưu mảng mẫu thô cho từng request.",
      },
    ],
    tradeOffs: {
      pros: [
        "Nắm bắt chính xác tail latency hướng người dùng thực tế (`p95`/`p99`/`p99.9`) vốn bị che khuất bởi giá trị trung bình.",
        "Histogram/sketch có thể gộp cho phép tổng hợp percentile hợp lệ toàn cụm trên các pod phân tán.",
      ],
      cons: [
        "Quá nhiều bucket histogram cố định làm phình cardinality của TSDB (`series × buckets`); sketch hoặc native histogram giúp giảm nhẹ điều này.",
        "Khắc phục `p99.9` thường đòi hỏi thêm kiến trúc hedging, circuit breaker hoặc giảm độ sâu fan-out.",
      ],
      useWhen:
        "Đo lường SLO của API, độ trễ truy vấn database và các đường dẫn microservice fan-out.",
      avoidWhen:
        "Không bao giờ lấy trung bình cộng các percentile đã tính sẵn giữa các node hoặc chỉ dựa vào `mean`/`p50` cho SLO.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Nếu độ trễ trung bình là 25 ms thì người dùng không gặp phải request chậm.",
        reality:
          "Độ trễ hai đỉnh đuôi nặng có thể giữ `mean=25 ms` trong khi `p99` vượt quá 300+ ms, nhất là khi có fan-out song song.",
      },
      {
        misconception:
          "Lấy trung bình cộng `p99` của từng máy chủ sẽ ra `p99` của toàn cụm.",
        reality:
          "Không thể lấy trung bình cộng các percentile—bạn phải gộp bucketed histograms hoặc quantile sketches trước khi tính `p99`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Tính chính xác các percentile NIST R-7 từ 1,000 quan sát `SeededPRNG` xác định (`logNormal(16, 0.3)` + tail spikes hàm mũ).",
        "Mô hình hóa độ trễ các lời gọi con song song độc lập (`max(K calls)`) thay vì tranh chấp DB dùng chung có tương quan giữa `K` lời gọi đó.",
      ],
      limitations: [
        "Không mô phỏng biên sai số nén của `HdrHistogram` / `DDSketch` hay sự sai khác giữa bộ tạo tải open-loop và closed-loop.",
        "Mô hình hóa các đợt 1,000 quan sát tổng hợp cho mỗi lần đổi tham số thay vì luồng cửa sổ thời gian liên tục.",
      ],
      disclaimer:
        "Trình mô phỏng phân phối độ trễ phục vụ học tập; các percentile được tính trực tiếp từ tập quan sát sinh ra, không bao giờ là hằng số bịa đặt.",
    },
    keyTakeaways: [
      "Tính percentile từ quan sát thực tế hoặc histogram có thể gộp—không bao giờ lấy trung bình cộng các percentile đã tính sẵn.",
      "Fan-out song song nhân xác suất đuôi (`1 - (1 - p)^K`), khiến `p99.9` ở tầng lá trở nên sống còn.",
      "Dùng kiểm thử tải open-loop để tránh Coordinated Omission che giấu các đợt treo của server.",
    ],
    references: {
      "ref-dean-barroso-2013": {
        title: "The Tail at Scale",
        note: "Bài báo nền tảng giải thích hiện tượng khuếch đại đuôi fan-out, hedged requests và các kiến trúc chịu lỗi đuôi.",
      },
      "ref-prom-histograms": {
        title: "Prometheus Documentation: Histograms and Summaries",
        note: "Giải thích vì sao các bucket histogram tích lũy tổng hợp chuẩn xác xuyên máy chủ trong khi summary/quantile không thể lấy trung bình.",
      },
    },
  },

  // =========================================================================
  // 85. Docker and Container Architecture
  // =========================================================================
  "t11-85-docker-and-container-architecture": {
    title: "Kiến trúc Docker và Container",
    subtitle:
      "Phân biệt registry, OCI image, container runtime và cơ chế cô lập ở mức kernel",
    summary:
      "Pull một OCI image bất biến từ registry, khởi tạo nhiều container dùng chung các layer OverlayFS chỉ đọc trên cùng một host kernel, và kích hoạt một cgroup OOMKill để thấy khả năng khoanh vùng lỗi cô lập.",
    learningObjectives: [
      "Phân biệt rõ ràng Container Registries, OCI Images (các layer chỉ đọc), Container Runtimes (`containerd`/`runc`) và Running Containers.",
      "Giải thích cách Linux Namespaces (cô lập tầm nhìn) và Control Groups / cgroups (giới hạn tài nguyên CPU/bộ nhớ) thay thế cho ảo hóa toàn bộ hệ điều hành khách.",
      "Minh họa cách OverlayFS chia sẻ các lower layer chỉ đọc giữa các container trong khi cô lập upper layer ghi mỏng và trần bộ nhớ cgroup của từng container.",
    ],
    theorySections: {
      "docker-four-concepts": {
        heading: "So sánh Registry, OCI Image, Container Runtime và Container",
        summary:
          "Container KHÔNG phải là một VM nhẹ—nó là một tiến trình Linux được cô lập dùng chung host kernel.",
        body: "Sự chính xác kỹ thuật bắt đầu bằng việc tách bạch bốn khái niệm thường bị đánh đồng: (1) **Container Registry** (Docker Hub, ECR, GHCR) là dịch vụ phân phối blob & manifest qua HTTP/OCI lưu trữ các layer định địa chỉ theo nội dung (`sha256:...`). (2) **OCI Image** là một hệ thống tệp phân tầng tar bất biến + cấu hình JSON (`ENTRYPOINT`, `ENV`) được cache cục bộ. (3) **Container Runtime** gồm một daemon bậc cao (`containerd`) thực hiện pull image và ủy quyền cho runtime OCI bậc thấp (`runc`) gọi các syscall của Linux kernel (`clone`, `unshare`, `pivot_root`). (4) **Container** là một tiến trình đang chạy sống trên host với một upper layer OverlayFS cho phép ghi mỏng của riêng nó.",
        keyPoints: [
          "Mười container sinh ra từ một image 84 MB KHÔNG hề sao chép thành 840 MB trên đĩa—chúng dùng chung các lower layer chỉ đọc 84 MB!",
          "Container khởi động trong vài chục mili-giây vì không cần boot guest BIOS/hypervisor/OS kernel nào.",
          "Vì các container dùng chung Linux kernel của host, một lỗi kernel panic hoặc lỗ hổng CVE thoát container có thể ảnh hưởng tới host trừ khi được cô lập qua gVisor/Firecracker microVMs.",
        ],
      },
      "docker-namespaces-cgroups": {
        heading: "Namespaces (Cô lập) & Cgroups (Trần tài nguyên)",
        summary:
          "Namespaces ẩn đi những gì một container có thể *nhìn thấy*; cgroups giới hạn lượng CPU/RAM nó có thể *tiêu thụ*.",
        body: "Hai tính năng của Linux kernel tạo nên container: **Namespaces** (`pid`, `net`, `mnt`, `ipc`, `uts`, `user`) cấp cho mỗi container cây tiến trình riêng (`PID 1`), giao diện mạng và gốc mount riêng nên `ctr-1` không thể soi các tiến trình của `ctr-2`. **Control Groups (cgroups v2)** áp đặt hạn mức phần cứng nghiêm ngặt (`memory.max`, `cpu.max`). Nếu một lỗi rò rỉ bộ nhớ đẩy `ctr-1` vượt ngưỡng 256 MB `memory.max`, Linux cgroup OOM killer chỉ chấm dứt **duy nhất `ctr-1`** (`Exit 137 / OOMKilled`) trong khi giữ an toàn cho các container anh em và hệ điều hành host.",
        keyPoints: [
          "Nếu thiếu giới hạn bộ nhớ cgroup, một container bị rò rỉ có thể ăn cạn RAM của host và kích hoạt OOM kill trên toàn host nhắm vào các dịch vụ láng giềng khỏe mạnh.",
          "Layer ghi của container mang tính tạm thời—hãy lưu trữ trạng thái database trên volume/storage bên ngoài thay vì bên trong layer của container.",
          "Sử dụng multi-stage `Dockerfile` build và base image tối giản distroless/alpine để thu nhỏ độ trễ pull từ registry và bề mặt tấn công CVE.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Pull OCI image bất biến từ Registry",
        "Khởi tạo nhiều container dùng chung layer chỉ đọc",
        "Kiểm tra PID namespaces & lưu trữ OverlayFS",
        "Kích hoạt cgroup OOMKill cô lập (Exit 137)",
      ],
      challengeTargetSummary:
        "Khởi tạo ít nhất 2 container từ OCI image đã cache và kích hoạt thoát OOMKilled cô lập trên một container trong khi giữ một container anh em vẫn Running.",
    },
    guidedSteps: {
      "doc-step-1": {
        title: "Pull OCI Image & Khởi tạo Hai Container",
        instruction:
          "Nhấn `1. Pull Image from Registry`, sau đó nhấn `2. Spawn Container (256MB cgroup)` hai lần.",
        recommendedAction: "Pull image và khởi tạo `ctr-2` và `ctr-3`.",
        observationPrompt:
          "Chú ý `Total host disk` chỉ tăng thêm `2 MB` writable layer cho mỗi container vì các image layer `84 MB` được dùng chung!",
      },
      "doc-step-2": {
        title: "Kích hoạt Cgroup OOMKill Cô lập",
        instruction:
          "Nhấn `Trigger +220MB Memory Leak` trên một container trong khi để nguyên container anh em còn lại.",
        recommendedAction: "Kích hoạt rò rỉ bộ nhớ trên container đầu tiên.",
        observationPrompt:
          "Container đó rơi vào `oom_killed` (`256/256 MB`, Exit 137) trong khi container anh em vẫn duy trì `running` an toàn.",
      },
    },
    experiments: {
      "doc-exp-shared-layers": {
        title: "Hiệu quả lưu trữ OverlayFS qua các Replica",
        hypothesis:
          "Khởi tạo 4 container từ cùng một image 84 MB chỉ tiêu tốn ~92 MB đĩa tổng cộng (`84 + 4*2`) thay vì `4 * 84 = 336 MB`.",
        controlsToAdjust: [
          "Reset",
          "Spawn Container x4",
          "Kiểm tra Total host disk",
        ],
        expectedObservation:
          "Dung lượng lưu trữ image trên host giữ gọn nhẹ vì các lower layer bất biến được gắn ở chế độ chỉ đọc và chia sẻ chung.",
        takeaway:
          "Cơ chế cache layer của base-image giúp tăng tốc vượt bậc việc mở rộng node Kubernetes khi các layer phổ biến đã có sẵn trên đĩa của host.",
      },
      "doc-exp-auto-pull": {
        title: "Pull-Through Caching của Runtime",
        hypothesis:
          "Khởi tạo một container trước khi nhấn Pull tường minh sẽ kích hoạt `containerd` tải các layer còn thiếu từ registry trước.",
        controlsToAdjust: ["Reset", "Nhấn trực tiếp 2. Spawn Container"],
        expectedObservation:
          "Nhật ký sự kiện hiển thị bước pull image ngay sau đó là quá trình khởi tạo namespace bởi `runc`.",
        takeaway:
          "Hãy giữ kích thước image nhỏ gọn để các đợt pull khi autoscale lạnh không làm vỡ ngân sách thời gian khởi động pod.",
      },
    },
    failureScenarios: {
      "doc-fail-missing-cgroup-limit": {
        title: "Bộ nhớ Container không giới hạn làm sập các Service láng giềng",
        trigger:
          "Container chạy mà không có `-m` / `resources.limits.memory` gặp lỗi cấp phát heap mất kiểm soát.",
        impact:
          "Linux kernel của host rơi vào trạng thái cạn kiệt bộ nhớ toàn cục và OOM-kill các daemon hệ thống trọng yếu hoặc database anh em.",
        mitigation:
          "Luôn đặt giới hạn bộ nhớ/CPU cgroup tường minh và kết hợp giới hạn runtime với trần heap của JVM/Node (`-XX:MaxRAMPercentage`).",
      },
      "doc-fail-ephemeral-write-loss": {
        title: "Mất dữ liệu do ghi tệp trạng thái vào Writable Layer của Container",
        trigger:
          "Ứng dụng ghi tệp upload hoặc dữ liệu SQLite vào `/app/data` mà không gắn persistent volume; container khởi động lại sau OOMKill.",
        impact:
          "Upper layer ghi mỏng của OverlayFS bị hủy khi tái tạo container, xóa sạch toàn bộ dữ liệu.",
        mitigation:
          "Giữ các container ở trạng thái stateless và gắn volume ngoài hoặc object storage cho dữ liệu bền vững.",
      },
    },
    challenge: {
      title: "Chứng minh Chia sẻ Image Layer & Cô lập OOM của Cgroup",
      prompt:
        "Khởi tạo ít nhất 2 container từ image dùng chung, sau đó kích hoạt trạng thái thoát `oom_killed` cô lập trên một container trong khi giữ ít nhất 1 container anh em ở trạng thái `running`.",
      hints: [
        "Nhấn `2. Spawn Container (256MB cgroup)` hai lần.",
        "Nhấn `Trigger +220MB Memory Leak` chỉ trên một container.",
      ],
      successMessage:
        "Đã xác minh cô lập Container! OverlayFS đã chia sẻ các layer chỉ đọc và cgroups đã khoanh vùng lỗi OOM gọn gàng.",
    },
    nodeExplanations: {
      "oci-registry": {
        label: "OCI Registry & Image Layers",
        role: "Lưu trữ các layer chỉ đọc định địa chỉ theo nội dung được `containerd` pull một lần cho mỗi host.",
        healthyBehavior:
          "Chia sẻ các layer bất biến giữa bất kỳ số lượng container đang chạy nào.",
        failureMode:
          "Image cồng kềnh 2 GB làm chậm quá trình autoscale lạnh và tốn băng thông egress từ registry.",
        tuningTip:
          "Sắp xếp các lệnh `Dockerfile` từ ít thay đổi nhất (OS/thư viện phụ thuộc) đến thay đổi thường xuyên nhất (code ứng dụng) để tối đa hóa cache hit cho layer.",
      },
      "container-runtime": {
        label: "Runtime (`containerd` + `runc`)",
        role: "Cấu hình Linux Namespaces và cgroups v2 bao quanh từng tiến trình container.",
        healthyBehavior:
          "Khởi chạy các tiến trình cô lập trong vài mili-giây và chỉ kết liễu những container vi phạm OOM.",
        failureMode:
          "Dùng chung host kernel đồng nghĩa mã nguồn đa người thuê không đáng tin cậy cần cơ chế sandbox mạnh hơn (gVisor / Firecracker).",
        tuningTip:
          "Chạy container dưới quyền non-root (`USER 1000`) và loại bỏ các Linux capability không cần thiết (`--cap-drop=ALL`).",
      },
    },
    quiz: {
      "doc-q1": {
        conceptTag: "image-vs-container",
        question:
          "Mối quan hệ chính xác giữa một OCI Docker Image và một Running Container là gì?",
        explanation:
          "Tách biệt các image bất biến khỏi các live container tạm thời cho phép triển khai nhanh, tái lập nhất quán và chia sẻ layer.",
        options: {
          a: {
            text: "Image là một khuôn mẫu phân tầng chỉ đọc bất biến; container là một tiến trình sống trên host chạy từ image đó kèm một layer OverlayFS ghi mỏng, các namespace và cgroups.",
          },
          b: {
            text: "Mỗi container tự boot một Linux kernel độc lập bên trong ảo hóa phần cứng.",
            whyWrong:
              "Container dùng chung kernel hệ điều hành host (khác với VM).",
          },
          c: {
            text: "Container registry chạy trực tiếp lưu lượng production ngay bên trong các tệp tar.",
            whyWrong:
              "Registry chỉ lưu trữ và phân phối các blob/manifest của image.",
          },
          d: {
            text: "Image bị xóa ngay sau khi một container khởi động.",
            whyWrong:
              "Các layer image bất biến vẫn được cache và chia sẻ qua nhiều container.",
          },
        },
      },
      "doc-q2": {
        conceptTag: "namespaces-vs-cgroups",
        question:
          "Cơ chế Linux kernel nào giới hạn RAM tối đa của container ở 256 MB so với cơ chế ẩn các process ID khác của host?",
        explanation:
          "Namespaces = cô lập những gì tiến trình nhìn thấy; cgroups = đo đạc và chặn trần những gì tiến trình tiêu thụ.",
        options: {
          a: {
            text: "**cgroups** áp đặt giới hạn CPU/RAM (`OOMKill` tại 256 MB), còn **Namespaces** (`pid`, `net`, `mnt`) cô lập tầm nhìn tài nguyên.",
          },
          b: {
            text: "Namespaces áp đặt giới hạn RAM còn cgroups mã hóa DNS.",
            whyWrong:
              "Phương án này đảo ngược cgroups/namespaces và nói sai về DNS.",
          },
          c: {
            text: "OverlayFS áp đặt giới hạn CPU.",
            whyWrong:
              "OverlayFS là union filesystem cho các tệp phân tầng, không phải bộ lập lịch CPU.",
          },
          d: {
            text: "Cả hai đều được xử lý bên trong `localStorage` của JavaScript.",
            whyWrong: "Container dựa vào các cơ chế nguyên thủy của Linux kernel.",
          },
        },
      },
      "doc-q3": {
        conceptTag: "runtime-stack",
        question:
          "Trong các container engine hiện đại (Docker / Kubernetes), vai trò riêng biệt của `containerd` và `runc` là gì?",
        explanation:
          "Kubernetes giao tiếp với `containerd` qua CRI (Container Runtime Interface), sau đó `containerd` ủy quyền việc tạo tiến trình OCI cho `runc` (hoặc `kata`/`gVisor`).",
        options: {
          a: {
            text: "`containerd` quản lý việc pull image, snapshot và vòng đời container; `runc` là OCI runtime bậc thấp gọi các syscall namespace/cgroup của kernel để sinh tiến trình container.",
          },
          b: {
            text: "`runc` là một SQL database còn `containerd` là trình đóng gói CSS.",
            whyWrong: "Cả hai đều là các thành phần của container runtime.",
          },
          c: {
            text: "`containerd` chạy bên trong trình duyệt.",
            whyWrong: "`containerd` là một daemon trên hệ điều hành host.",
          },
          d: {
            text: "Chúng thay thế TCP/IP bằng bộ nhớ chia sẻ.",
            whyWrong: "Mạng sử dụng Linux `net` namespaces và các cặp veth.",
          },
        },
      },
      "doc-q4": {
        conceptTag: "shared-kernel-security",
        question:
          "Vì sao các nền tảng serverless đa người thuê (như AWS Lambda / Fly.io) thường dùng Firecracker microVMs hoặc gVisor thay cho container `runc` thuần khi chạy mã người dùng không đáng tin cậy?",
        explanation:
          "Thực thi đa người thuê không đáng tin cậy đòi hỏi độ cô lập mạnh hơn bằng cách bổ sung ảo hóa phần cứng (microVMs) hoặc chặn syscall (gVisor) bên trên namespaces/cgroups.",
        options: {
          a: {
            text: "Container `runc` chuẩn dùng chung trực tiếp Linux kernel của host; microVMs hoặc user-space kernel thu hẹp bán kính ảnh hưởng nếu xảy ra lỗ hổng thoát qua kernel.",
          },
          b: {
            text: "Vì container `runc` không thể chạy Python hoặc Node.js.",
            whyWrong:
              "`runc` chạy mọi file nhị phân Linux; động lực ở đây là cô lập kernel đa người thuê.",
          },
          c: {
            text: "Vì microVM không chia sẻ bộ nhớ với guest và mất 10 phút để khởi động.",
            whyWrong:
              "Firecracker microVMs khởi động trong ~125 ms được thiết kế riêng cho cô lập serverless tốc độ cao.",
          },
          d: {
            text: "Vì Docker image không thể lưu trong registry.",
            whyWrong:
              "Các nền tảng Firecracker/gVisor vẫn sử dụng chuẩn OCI images bình thường.",
          },
        },
      },
      "doc-q5": {
        conceptTag: "exit-137",
        question:
          "Khi Kubernetes báo một Pod thoát với mã `137` (`OOMKilled`), chuyện gì đã thực sự xảy ra?",
        explanation:
          "Mã thoát Unix `128 + signal_number(9 = SIGKILL) = 137` báo hiệu việc cưỡng chế OOM của cgroup hoặc lệnh kill bắt buộc.",
        options: {
          a: {
            text: "Mức dùng bộ nhớ của container đã vượt ngưỡng `memory.max` của cgroup, khiến Linux kernel gửi tín hiệu `SIGKILL` (`128 + 9 = 137`).",
          },
          b: {
            text: "Docker Registry đã xóa image giữa chừng khi đang phục vụ request.",
            whyWrong:
              "Container đang chạy dùng các layer đã cache cục bộ; Exit 137 (`SIGKILL`) là chấm dứt do cgroup OOM.",
          },
          c: {
            text: "Ứng dụng trả về HTTP `200 OK` một cách êm đẹp.",
            whyWrong: "Exit 0 là thoát sạch; 137 là `SIGKILL` đột ngột.",
          },
          d: {
            text: "Xung nhịp CPU tăng gấp đôi.",
            whyWrong:
              "Exit 137 báo hiệu chấm dứt do vượt giới hạn bộ nhớ (`SIGKILL`).",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Cloud-Native Microservices (Docker + AWS ECR + containerd)",
        scenario:
          "Build các OCI image bất biến một lần trong CI, đẩy các digest có chữ ký lên ECR và triển khai đồng nhất qua dev, staging và production.",
        whyItFits:
          "Loại bỏ sai lệch phụ thuộc kiểu 'chạy được trên máy tôi' trong khi khởi động các replica trong thời gian dưới một giây.",
      },
      {
        system: "AWS Firecracker & gVisor Sandboxed Containers",
        scenario:
          "Đóng gói workload dưới dạng OCI image chuẩn trong khi hoán đổi `runc` sang cơ chế cô lập microVM/user-space kernel trên đám mây đa người thuê.",
        whyItFits:
          "Giữ nguyên sự tiện lợi của OCI cho lập trình viên cùng ranh giới kernel giữa các tenant đạt chuẩn phần cứng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Khởi động trong mili-giây, mật độ đóng gói cao và môi trường runtime bất biến tái lập được nhờ OCI image.",
        "OverlayFS chia sẻ các base layer giữa các container trong khi cgroups + namespaces khoanh vùng rò rỉ tài nguyên gây nhiễu.",
      ],
      cons: [
        "Dùng chung host kernel làm suy yếu khả năng cô lập trước các lỗ hổng kernel so với VM đầy đủ/microVM đối với mã nguồn đa người thuê không đáng tin cậy.",
        "Các writable layer tạm thời mất trạng thái khi crash/khởi động lại trừ khi được gắn vào bộ nhớ bền vững bên ngoài.",
      ],
      useWhen:
        "Đóng gói và cô lập các microservice tin cậy hoặc nội bộ, CI runner và các workload stateless có thể mở rộng theo chiều ngang.",
      avoidWhen:
        "Thực thi mã tùy ý không đáng tin cậy của bên thứ ba mà không có sandbox microVM (`Firecracker`/`Kata`) hoặc gVisor.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Docker container là các Máy ảo (VM) thu nhỏ có OS kernel riêng.",
        reality:
          "Container là các tiến trình Linux được cô lập dùng chung host kernel thông qua namespaces và cgroups.",
      },
      {
        misconception:
          "Khởi tạo 10 container từ một image 100 MB sẽ tốn 1 GB dung lượng đĩa cho image.",
        reality:
          "OverlayFS chia sẻ các lower layer chỉ đọc 100 MB cho cả 10 container; chỉ có phần chênh lệch ghi nhỏ bé của từng container được cộng thêm.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa một OCI image chỉ đọc dùng chung 84 MB với các layer OverlayFS ghi 2 MB cho mỗi container và trần bộ nhớ cgroup 256 MB.",
        "Giả định ngữ nghĩa của Linux host kernel (`containerd` + `runc`).",
      ],
      limitations: [
        "Không mô phỏng điều tiết hạn mức CPU CFS, định tuyến cầu mạng `veth` hay tính toán sai khác layer khi build multi-stage.",
        "Sử dụng mô hình vùng nhớ một host đơn lẻ không tính đến chi tiết swap hay page-cache.",
      ],
      disclaimer:
        "Mô hình kiến trúc container phục vụ học tập; các host production áp dụng user non-root, hồ sơ seccomp/AppArmor và giới hạn cgroup tường minh.",
    },
    keyTakeaways: [
      "Registries lưu trữ image; OCI Images là các layer bất biến; Runtimes (`containerd`/`runc`) khởi tạo các Containers cô lập.",
      "Namespaces cô lập tầm nhìn (`pid`, `net`, `mnt`); cgroups áp đặt giới hạn tài nguyên (`memory.max`, `OOMKill`).",
      "Container dùng chung host kernel và mất writable layer tạm thời khi khởi động lại—hãy tách trạng thái bền vững ra ngoài.",
    ],
    references: {
      "ref-docker-overview": {
        title: "Docker Documentation: Docker Architecture & OverlayFS Storage",
        note: "Giải thích Docker daemon/containerd/runc, registries, images, containers và union filesystems.",
      },
      "ref-oci-spec": {
        title: "Open Container Initiative (OCI) Image & Runtime Specifications",
        note: "Các tiêu chuẩn trung lập định nghĩa OCI image manifest, các layer và vòng đời container runtime.",
      },
    },
  },

  // =========================================================================
  // 86. Kubernetes Architecture
  // =========================================================================
  "t11-86-kubernetes-architecture": {
    title: "Kiến trúc Kubernetes",
    subtitle:
      "Control plane vs worker nodes, đối chiếu khai báo (reconciliation) và ranh giới miền lỗi",
    summary:
      "Vận hành một cụm Kubernetes tương tác: tách biệt các thành phần Control Plane (`apiserver`, `etcd`, `scheduler`, `controller-manager`) khỏi Worker Nodes (`kubelet`, `kube-proxy`, Pods), đánh sập một worker để xem tự động lập lịch lại, và kiểm chứng tầng dữ liệu vẫn sống sót khi control-plane gặp sự cố.",
    learningObjectives: [
      "Phân biệt các thành phần Control Plane (`kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`) với tác nhân trên Worker Node (`kubelet`, `kube-proxy`, container runtime) và Workloads (`Pod`, `Deployment`, `Service`).",
      "Giải thích vòng lặp đối chiếu level-triggered mang tính khai báo của Kubernetes (`trạng thái mong muốn` trong `etcd` -> `trạng thái thực tế` trên workers).",
      "Minh họa những gì bị gián đoạn—và những gì vẫn tiếp tục chạy—khi xảy ra sự cố Control Plane so với sự cố sập Worker Node.",
    ],
    theorySections: {
      "k8s-planes-and-components": {
        heading: "Phân tách Control Plane, Worker Nodes và Workloads",
        summary:
          "Control Plane quản lý trạng thái cụm và lập lịch; Worker Nodes chạy Pods và chuyển tiếp lưu lượng data-plane.",
        body: "Một cụm Kubernetes phân tách rạch ròi ba tầng: (1) **Control Plane**: `kube-apiserver` (cổng duy nhất xác thực & phục vụ trạng thái cụm), `etcd` (kho KV phân tán chạy Raft lưu mọi đối tượng cụm), `kube-scheduler` (gắn các Pod chưa lập lịch vào các Worker Node khả thi) và `kube-controller-manager` (chạy các vòng lặp đối chiếu như đảm bảo số lượng replica của `Deployment` khớp mong muốn). (2) **Worker Nodes**: `kubelet` (tác nhân trên node theo dõi `apiserver` và chỉ thị `containerd` chạy Pods), `kube-proxy` (duy trì quy tắc iptables/IPVS cho địa chỉ IP ảo của `Service`) và container runtime. (3) **Workloads**: `Pod` (đơn vị triển khai nhỏ nhất gồm các container đồng vị trí), `ReplicaSet`/`Deployment` (quản lý replica/rollout theo khai báo) và `Service` (điểm đầu cuối ảo ổn định).",
        keyPoints: [
          "Chỉ `kube-apiserver` giao tiếp trực tiếp với `etcd`—các controller, scheduler và `kubelet` đều giao tiếp thông qua `apiserver`.",
          "Vì `etcd` sử dụng đồng thuận Raft, hãy chạy 3 hoặc 5 node Control Plane trải qua các availability zone để đạt HA.",
          "Pod mang tính tạm thời với IP thay đổi liên tục; các đối tượng `Service` theo dõi động các endpoint Pod khỏe mạnh.",
        ],
      },
      "k8s-reconciliation-failures": {
        heading: "Đối chiếu Khai báo (Declarative Reconciliation) & Cô lập Lỗi giữa các Tầng",
        summary:
          "Tách Control Plane khỏi Data Plane giúp các dịch vụ đang chạy vẫn trực tuyến ngay cả khi `apiserver` tạm ngừng hoạt động.",
        body: "Khác với các script mệnh lệnh ('chạy container X trên host Y'), Kubernetes sử dụng **đối chiếu khai báo (declarative reconciliation)**: bạn khai báo `replicas: 4` trong `etcd`, và các controller liên tục so sánh trạng thái mong muốn với trạng thái thực tế. Nếu `worker-1` sập, `controller-manager` phát hiện các Pod bị mất và `scheduler` lập lịch các bản thay thế lên `worker-2`. Điểm cốt lõi là nếu **Control Plane** tạm ngừng hoạt động, **các Running Pod hiện có và quy tắc định tuyến `kube-proxy` trên các Worker Node khỏe mạnh VẪN TIẾP TỤC phục vụ lưu lượng production bình thường!** Chỉ các thao tác thuộc control-plane (mở rộng lên 4 replica, rolling deploy, lập lịch lại Pod bị sập) mới tạm dừng cho tới khi `apiserver` và `etcd` phục hồi.",
        keyPoints: [
          "Sự cố Control Plane = suy giảm *khả năng quản lý/mở rộng*, KHÔNG gây gián đoạn data-plane ngay lập tức.",
          "Sập Worker Node khi Control Plane khỏe mạnh = tự động lập lịch lại Pod sang năng lực còn sống (giả định còn dư CPU/RAM).",
          "Làm quá tải `etcd` bằng các secret/configmap khổng lồ hoặc controller list-watch không phân trang sẽ làm suy giảm toàn bộ Control Plane.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra Control Plane, Workers & 3 Running Pods",
        "Đánh sập Control Plane & xác minh Data Plane vẫn sống",
        "Thử scale lên 4 khi Control Plane đang sập",
        "Khôi phục Control Plane để kích hoạt đối chiếu",
      ],
      challengeTargetSummary:
        "Đánh sập Control Plane để xác minh Data Plane tiếp tục phục vụ, thử mở rộng lên Replicas=4, sau đó khôi phục Control Plane để 4/4 Pods chạy.",
    },
    guidedSteps: {
      "k8s-step-1": {
        title: "Kiểm tra Trạng thái nền Control Plane & Worker",
        instruction:
          "Kiểm tra Control Plane (`apiserver`, `etcd`, `scheduler`, `controller-manager`) và `worker-1`/`worker-2` đang giữ 3 Running Pods.",
        recommendedAction: "Xem xét vị trí các thành phần và các thẻ Pod.",
        observationPrompt:
          "`Desired vs Running Pods` hiển thị `3/3` và `Data Plane Traffic: SERVING NORMALLY`.",
      },
      "k8s-step-2": {
        title: "Mô phỏng Sự cố Control Plane",
        instruction:
          "Nhấn `Kill Control Plane`, sau đó nhấn `Replicas=4` trong lúc Control Plane đang ngừng.",
        recommendedAction: "Đánh sập Control Plane và nhấn `Replicas=4`.",
        observationPrompt:
          "Các Pod hiện có vẫn tiếp tục phục vụ lưu lượng (`SERVING NORMALLY`), trong khi việc mở rộng lên 4 tạm dừng vì không kết nối được tới `apiserver`/`etcd`.",
      },
      "k8s-step-3": {
        title: "Khôi phục Control Plane & Quan sát Tự động Đối chiếu",
        instruction:
          "Nhấn `Recover Control Plane` để tiếp tục chu trình đối chiếu của controller.",
        recommendedAction: "Nhấn `Recover Control Plane`.",
        observationPrompt:
          "Các controller ngay lập tức đối chiếu trạng thái mong muốn (`4`) với thực tế (`3`) và lập lịch `api-pod-4` (`4/4 Running`).",
      },
    },
    experiments: {
      "k8s-exp-worker-failover": {
        title: "Tự động Lập lịch lại Pod khi Worker Node Sập",
        hypothesis:
          "Đánh sập `worker-1` khi Control Plane khỏe mạnh khiến `controller-manager` và `scheduler` tạo lại các Pod bị mất lên `worker-2`.",
        controlsToAdjust: ["Reset", "Nhấn Crash Worker Node trên worker-1"],
        expectedObservation:
          "Toàn bộ 3 Pod mong muốn hội tụ gọn gàng sang `worker-2` mà không cần người vận hành can thiệp.",
        takeaway:
          "Các controller khai báo tự động phục hồi lỗi phần cứng của worker chừng nào các node còn sống vẫn còn dư tài nguyên.",
      },
      "k8s-exp-double-worker-loss": {
        title: "Pod rơi vào trạng thái Pending khi mọi Worker đều Sập",
        hypothesis:
          "Đánh sập cả `worker-1` lẫn `worker-2` khiến Control Plane không thể đặt Pod, đưa chúng vào trạng thái `Pending`.",
        controlsToAdjust: ["Đánh sập worker-1", "Đánh sập worker-2"],
        expectedObservation:
          "Các Pod chuyển sang `Pending` cho đến khi có một worker node phục hồi.",
        takeaway:
          "`Pending` thường báo hiệu thiếu tài nguyên tính toán của cụm/không có worker khả dụng hơn là lỗi crash của code ứng dụng.",
      },
    },
    failureScenarios: {
      "k8s-fail-etcd-quorum-loss": {
        title: "Mất Quorum của etcd làm Đóng băng Lập lịch Cụm",
        trigger:
          "Hai trong ba node Control Plane mất kết nối đĩa hoặc mạng đồng thời.",
        impact:
          "Các lệnh ghi API và lập lịch lại pod bị treo (`apiserver` trả về timeout), mặc dù các Worker Pod khỏe mạnh vẫn tiếp tục phục vụ lưu lượng sống.",
        mitigation:
          "Chạy 3 hoặc 5 node Control Plane trên các AZ tách biệt dùng SSD tốc độ cao và chụp bản sao lưu `etcd` tự động.",
      },
      "k8s-fail-no-headroom": {
        title: "Thu hồi Pod dây chuyền khi Cụm thiếu Dự phòng N+1 Node",
        trigger:
          "Các worker chạy ở mức 95% bộ nhớ và một worker node gặp sự cố phần cứng.",
        impact:
          "Các Pod được lập lịch lại bị kẹt ở `Pending` hoặc kích hoạt thu hồi OOM trên các worker chật chội còn lại.",
        mitigation:
          "Trang bị cluster autoscaler + biên độ năng lực dự phòng N+1 và cấu hình PodDisruptionBudgets (PDBs).",
      },
    },
    challenge: {
      title: "Chứng minh Cô lập Control-Plane & Đối chiếu Khai báo",
      prompt:
        "Đánh sập Control Plane để xác minh Data Plane tiếp tục phục vụ, yêu cầu `Replicas=4`, sau đó khôi phục Control Plane để cụm đối chiếu đạt `4/4 Running` Pods.",
      hints: [
        "1) Nhấn `Kill Control Plane`.",
        "2) Nhấn `Replicas=4`.",
        "3) Nhấn `Recover Control Plane`.",
      ],
      successMessage:
        "Đã xác minh Kubernetes! Data plane sống sót qua sự cố control-plane và các controller đã đối chiếu lại trạng thái ngay khi phục hồi.",
    },
    nodeExplanations: {
      "control-plane": {
        label: "Control Plane (`apiserver` + `etcd` + `scheduler`)",
        role: "Lưu trạng thái khai báo trong `etcd` chạy Raft, lập lịch Pod và vận hành các controller đối chiếu.",
        healthyBehavior:
          "Hội tụ nhanh chóng số lượng Pod thực tế mỗi khi worker hỏng hoặc số lượng replica thay đổi.",
        failureMode:
          "Sự cố tạm dừng các thao tác scale/deploy/lập lịch lại mà không làm chết các worker Pod đang chạy sẵn.",
        tuningTip:
          "Cấp riêng đĩa NVMe độ trễ thấp cho `etcd` để lệnh fsync của Raft không bao giờ làm nghẽn API watch.",
      },
      "worker-nodes": {
        label: "Worker Nodes (`kubelet` + `kube-proxy` + `containerd`)",
        role: "Chạy các container Pod được giao và duy trì quy tắc cân bằng tải Service.",
        healthyBehavior:
          "Thực thi workload một cách tự chủ ngay cả khi Control Plane chập chờn tạm thời.",
        failureMode:
          "Sập node giết chết các Pod cục bộ, đòi hỏi Control Plane lập lịch lại sang các worker còn sống.",
        tuningTip:
          "Thiết lập hợp lý `requests` và `limits` đồng thời cấu hình readiness/liveness probe cho mỗi container.",
      },
    },
    quiz: {
      "k8s-q1": {
        conceptTag: "control-vs-worker",
        question:
          "Những thành phần nào thuộc về Kubernetes Control Plane so với Worker Nodes?",
        explanation:
          "Hiểu chính xác ranh giới thành phần giúp tránh nhầm lẫn sự cố tầng quản lý với quá trình thực thi tầng dữ liệu trên worker.",
        options: {
          a: {
            text: "Control Plane: `kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`. Worker Nodes: `kubelet`, `kube-proxy`, container runtime.",
          },
          b: {
            text: "`kubelet` và `kube-proxy` lưu nhật ký Raft trực tiếp vào `etcd` mà không qua `apiserver`.",
            whyWrong: "Chỉ `kube-apiserver` giao tiếp trực tiếp với `etcd`.",
          },
          c: {
            text: "Mọi Pod ứng dụng của người dùng phải chạy độc quyền bên trong `etcd`.",
            whyWrong:
              "`etcd` chỉ lưu metadata của cụm; Pods chạy trên Worker Nodes.",
          },
          d: {
            text: "`kube-scheduler` chạy bên trong mọi tab trình duyệt.",
            whyWrong:
              "`kube-scheduler` là một thành phần máy chủ của Control Plane.",
          },
        },
      },
      "k8s-q2": {
        conceptTag: "control-plane-outage",
        question:
          "Nếu Kubernetes Control Plane (`apiserver` + `etcd`) mất kết nối trong 2 phút, điều gì xảy ra với các Pod khỏe mạnh đang phục vụ lưu lượng HTTP trên Worker Nodes?",
        explanation:
          "Khả năng chống chịu của data-plane trong lúc control-plane gián đoạn ngắn là một thế mạnh kiến trúc có chủ đích của Kubernetes.",
        options: {
          a: {
            text: "Các Running Pod hiện có và quy tắc `kube-proxy` vẫn phục vụ lưu lượng data-plane sống bình thường; chỉ việc scale, deploy và lập lịch lại bị tạm dừng.",
          },
          b: {
            text: "Mọi Pod đang chạy đều sập trong vòng 1 mili-giây.",
            whyWrong:
              "Worker thực thi container cục bộ và tự chủ thông qua `kubelet`/`containerd`.",
          },
          c: {
            text: "Kubernetes tự động xóa sạch mọi database.",
            whyWrong:
              "Persistent volume và các workload đang chạy vẫn giữ nguyên vẹn.",
          },
          d: {
            text: "`kube-proxy` chuyển toàn bộ lưu lượng sang `alg:none`.",
            whyWrong:
              "Các bảng định tuyến service hiện có vẫn tiếp tục hoạt động trên worker nodes.",
          },
        },
      },
      "k8s-q3": {
        conceptTag: "reconciliation",
        question:
          "Vì sao Kubernetes sử dụng các vòng lặp đối chiếu khai báo thay vì các lệnh mệnh lệnh kiểu 'hãy khởi chạy 3 container ngay bây giờ'?",
        explanation:
          "Đối chiếu level-triggered xử lý tự nhiên các sự cố sập node và rớt sự kiện mà không cần máy trạng thái mong manh.",
        options: {
          a: {
            text: "Các controller level-triggered liên tục quan sát trạng thái cụm thực tế và tự động hội tụ nó về trạng thái mong muốn sau khi crash, khởi động lại hoặc gặp lỗi thoáng qua.",
          },
          b: {
            text: "Vì tệp YAML cấm dùng chữ số.",
            whyWrong: "Manifest khai báo các giá trị số `replicas: 3`.",
          },
          c: {
            text: "Để tránh lưu bất kỳ trạng thái nào trong `etcd`.",
            whyWrong:
              "Trạng thái mong muốn theo khai báo được lưu bền vững trong `etcd`.",
          },
          d: {
            text: "Vì các script mệnh lệnh chạy quá nhanh.",
            whyWrong:
              "Script mệnh lệnh thất bại âm thầm khi gặp lỗi cục bộ theo sự kiện (edge-triggered); đối chiếu level-triggered tự phục hồi được.",
          },
        },
      },
      "k8s-q4": {
        conceptTag: "etcd-role",
        question:
          "Vì sao `etcd` được hậu thuẫn bởi thuật toán đồng thuận Raft bên trong Kubernetes?",
        explanation:
          "Tình trạng split-brain trong metadata cụm sẽ dẫn tới lập lịch trùng lặp các workload đơn bản hoặc làm sai lệch định tuyến service.",
        options: {
          a: {
            text: "Để lưu trữ nhất quán cấu hình cụm chuẩn mực, phân công Pod và leader lease mà không xảy ra split-brain qua các lỗi của Control Plane HA.",
          },
          b: {
            text: "Để đóng vai trò CDN edge cache công cộng cho ảnh JPEG.",
            whyWrong:
              "`etcd` là kho KV lưu metadata kích thước nhỏ có tính nhất quán mạnh, tuyệt đối không phải cache tài sản dung lượng lớn.",
          },
          c: {
            text: "Để thay thế `containerd` trên các worker node.",
            whyWrong: "`containerd` chạy container; `etcd` lưu metadata.",
          },
          d: {
            text: "Để vô hiệu hóa các health check.",
            whyWrong: "Không liên quan tới việc tắt health check.",
          },
        },
      },
      "k8s-q5": {
        conceptTag: "pod-vs-deployment",
        question:
          "Điều gì xảy ra nếu bạn tạo một `Pod` đứng độc lập không có `Deployment`/`ReplicaSet` và Worker Node chứa nó bị sập?",
        explanation:
          "Luôn bọc các workload production bên trong các controller (`Deployment`, `StatefulSet`, `DaemonSet`, `Job`).",
        options: {
          a: {
            text: "Không có gì tạo lại Pod đã mất—chỉ các controller như `Deployment`/`ReplicaSet`/`StatefulSet` mới theo dõi và thay thế các Pod bị hỏng.",
          },
          b: {
            text: "`kube-proxy` tự động tạo lại Pod.",
            whyWrong:
              "`kube-proxy` chỉ định tuyến lưu lượng mạng tới các endpoint sẵn sàng.",
          },
          c: {
            text: "Pod di trú trực tiếp trạng thái bộ nhớ RAM qua giao thức UDP.",
            whyWrong:
              "Kubernetes không di trú sống RAM của container; các controller lập lịch một Pod thay thế mới tinh.",
          },
          d: {
            text: "Docker Hub tự động khởi động lại Pod.",
            whyWrong: "Registry chỉ là kho lưu trữ thụ động.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Managed Kubernetes (EKS / GKE / AKS)",
        scenario:
          "Nhà cung cấp đám mây vận hành Control Plane HA (`apiserver` + `etcd` đa AZ) trong khi các workload người dùng mở rộng động qua các nhóm Worker Node.",
        whyItFits:
          "Tách biệt rõ ràng việc quản trị Control Plane khỏi các nhóm tài nguyên tính toán Worker Node co giãn linh hoạt.",
      },
      {
        system: "Kubernetes Operator Pattern (Custom Controllers)",
        scenario:
          "Mở rộng vòng lặp đối chiếu của Kubernetes thông qua CRD để tự động hóa vòng đời của Postgres, Kafka và chứng chỉ bảo mật.",
        whyItFits:
          "Tái sử dụng chính xác kiến trúc watch/reconcile của `apiserver` + `etcd` cho hạ tầng có trạng thái.",
      },
    ],
    tradeOffs: {
      pros: [
        "Lập lịch khai báo tự phục hồi, điều phối rolling/canary và khám phá dịch vụ xuyên suốt các nhóm tài nguyên tính toán không đồng nhất.",
        "Cô lập rõ ràng giữa tầng quản lý Control Plane và thời gian hoạt động data-plane của Worker.",
      ],
      cons: [
        "Độ phức tạp vận hành lớn (mạng CNI, ingress, RBAC, sao lưu etcd, nâng cấp phiên bản, tinh chỉnh tài nguyên).",
        "Quá cồng kềnh cho các ứng dụng đơn dịch vụ nhỏ gọn nơi PaaS quản lý sẵn hoặc container đơn giản là đủ.",
      ],
      useWhen:
        "Vận hành nhiều microservice, nền tảng triển khai đa đội ngũ hoặc các workload tự động mở rộng linh hoạt cần khả năng tự phục hồi theo khai báo.",
      avoidWhen:
        "Chạy một ứng dụng web nhỏ + database đơn lẻ, nơi container serverless được quản lý hoặc một PaaS đơn giản cho tốc độ phát triển nhanh hơn.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Nếu Kubernetes Control Plane bị sập, mọi container production đang chạy đều dừng ngay lập tức.",
        reality:
          "Các Running Pod hiện có và quy tắc `kube-proxy` trên Worker Nodes vẫn tiếp tục phục vụ lưu lượng; chỉ có việc lập lịch/scale mới bị tạm dừng.",
      },
      {
        misconception:
          "Kubernetes chỉ là một container runtime thay thế cho Docker.",
        reality:
          "Kubernetes là một *trình điều phối (orchestrator)* cụm vẫn ủy quyền việc thực thi container thực tế cho một OCI runtime như `containerd`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa 1 cụm Control Plane tổng hợp (`apiserver`, `etcd`, `scheduler`, `controller-manager`) và 2 Worker Nodes (`worker-1`, `worker-2`).",
        "Giả định không giới hạn CPU/RAM dư thừa trên mỗi worker khỏe mạnh khi lập lịch lại tối đa 4 replica.",
      ],
      limitations: [
        "Không mô phỏng Pod Disruption Budgets (PDBs), affinity/taints, mạng CNI của Pod hay tình trạng split-brain của `etcd`.",
        "Mô hình hóa việc lập lịch Pod tức thời thay vì độ trễ pull container image và thời gian khởi động của readiness-probe.",
      ],
      disclaimer:
        "Mô hình kiến trúc Kubernetes phục vụ học tập; hãy kiểm chứng PDBs, readiness probes và cấu hình HA cho `etcd` trên cụm thực tế.",
    },
    keyTakeaways: [
      "Control Plane (`apiserver`, `etcd`, `scheduler`, `controller-manager`) quản lý trạng thái; Workers (`kubelet`, `kube-proxy`, runtime) thực thi Pods.",
      "Các controller khai báo liên tục đối chiếu trạng thái thực tế tiến về trạng thái mong muốn trong `etcd`.",
      "Data plane của Worker vẫn tiếp tục phục vụ lưu lượng hiện có trong thời gian Control Plane bị gián đoạn ngắn.",
    ],
    references: {
      "ref-k8s-arch": {
        title: "Kubernetes Documentation: Cluster Architecture",
        note: "Tổng quan chuẩn mực về các thành phần Control Plane, thành phần Node (`kubelet`, `kube-proxy`) và CRI runtimes.",
      },
      "ref-k8s-deployments": {
        title: "Kubernetes Documentation: Deployments & Reconciliation",
        note: "Trình bày chi tiết việc quản lý ReplicaSet theo khai báo, rolling updates và ngữ nghĩa rollback.",
      },
    },
  },

  // =========================================================================
  // 87. Rolling vs Blue-Green Deployment
  // =========================================================================
  "t11-87-rolling-vs-blue-green-deployment": {
    title: "Triển khai Rolling vs Blue-Green",
    subtitle:
      "So sánh thay thế pod tăng dần với chuyển mạch song song 2x, kiểm tra sức khỏe và an toàn schema",
    summary:
      "Đi qua từng bước phát hành Rolling Update so với Blue-Green song song: kiểm tra phân chia lưu lượng, chi phí tài nguyên 1.25x vs 2x, cổng sức khỏe readiness chặn bản v2 lỗi và rollback tức thời tại bộ định tuyến.",
    learningObjectives: [
      "So sánh Rolling Updates và Blue-Green Deployments qua chi phí tài nguyên đỉnh, sự tồn tại song song nhiều phiên bản, kiểm tra readiness và tốc độ rollback.",
      "Giải thích vì sao cả hai chiến lược đều đòi hỏi database migration tương thích ngược (`expand-and-contract`) để đạt rollback không gián đoạn.",
      "Minh họa cách các readiness health check ngăn chặn các bản v2 bị hỏng nhận lưu lượng khách hàng thực tế.",
    ],
    theorySections: {
      "dep-rolling-vs-bg": {
        heading: "Rolling Updates vs. Môi trường Blue-Green",
        summary:
          "Rolling update tối ưu chi phí hạ tầng nhưng trộn lẫn các phiên bản; Blue-Green trả chi phí tài nguyên đỉnh 2x để kiểm chứng sạch sẽ trước chuyển mạch và rollback tức thời.",
        body: "**Rolling Update** thay thế các instance tăng dần (`maxSurge=1`, `maxUnavailable=0`), mở rộng tạm thời từ 4 -> 5 instance trong khi dịch chuyển lưu lượng `25% -> 50% -> 75% -> 100%` sang `v2`. Cách này tiết kiệm tiền (`~1.25x` đỉnh), nhưng **cả `v1` và `v2` cùng chạy đồng thời**, và việc rollback đòi hỏi phải khởi tạo lại các pod `v1`. Ngược lại, **Blue-Green Deployment** cấp phát toàn bộ một đội `Green (v2)` song song (`2x = 8` instance) ở chế độ ngoại tuyến, chạy kiểm tra khói (smoke) & readiness với `0%` phơi nhiễm khách hàng, rồi lật load balancer một cách nguyên tử `100% Blue -> 100% Green`. Giữ môi trường Blue ấm trong 15 phút mang lại khả năng **rollback dưới một giây** chỉ bằng một lần lật bộ định tuyến.",
        keyPoints: [
          "Rolling Update: tốn ít tài nguyên phụ thêm (`+1` surge), chạy lẫn phiên bản `v1+v2` trực tiếp, rollback dần dần.",
          "Blue-Green: tốn `2x` tài nguyên tạm thời, không trộn phiên bản ở tầng web, rollback tức thời tại bộ định tuyến.",
          "Readiness probes phải vượt qua trên `v2` *trước khi* rút lưu lượng khỏi `v1` hoặc lật bộ định tuyến Blue-Green—nếu không người dùng sẽ gặp lỗi 502/500.",
        ],
      },
      "dep-schema-compatibility": {
        heading: "Cái bẫy ẩn: Tương thích Schema Database & Rút kết nối êm ái",
        summary:
          "Rollback tức thời tại bộ định tuyến sẽ sụp đổ thảm khốc nếu `v2` đã xóa mất một cột mà `v1` vẫn truy vấn.",
        body: "Triển khai không gián đoạn rất dễ với các HTTP server stateless nhưng đầy cạm bẫy với trạng thái dùng chung! Ngay cả trong Blue-Green, nếu `v2` chạy một lệnh SQL migration phá hủy (`ALTER TABLE users DROP COLUMN full_name`) khi khởi động, việc rollback load balancer về `v1` sẽ làm sập `v1` ngay lập tức! Hãy luôn áp dụng mẫu **Expand-and-Contract**: (1) *Expand*: thêm cột mới cho phép null và ghi kép (dual-write) trong `v2`; (2) Deploy `v2` (an toàn để rollback về `v1`); (3) Backfill dữ liệu; (4) *Contract*: chỉ xóa cột cũ ở một bản phát hành sau khi `v1` đã biến mất hoàn toàn. Tương tự, hãy rút các kết nối HTTP/WebSocket đang chạy (`preStop` + `terminationGracePeriodSeconds`) trước khi giết các pod `v1`.",
        keyPoints: [
          "Không bao giờ ghép các DB migration phá hủy (`DROP COLUMN` / `RENAME`) vào cùng bản deploy ngừng sử dụng chúng.",
          "Kiểm tra cả định dạng tuần tự hóa của cache/session: nếu `v2` ghi các trường JSON mới vào Redis dùng chung, `v1` phải bỏ qua các trường lạ một cách an toàn.",
          "Cấu hình tắt kết nối êm ái (`SIGTERM` drain) để không một request đang xử lý nào bị ngắt kết nối giữa chừng khi chuyển mạch.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "So sánh tài nguyên Rolling (1.25x) vs Blue-Green (2x)",
        "Tiêm lỗi Broken v2 Health Check",
        "Xác minh Blue-Green chặn chuyển mạch với 0% ảnh hưởng",
        "Sửa health check & hoàn tất chuyển mạch 100% v2",
      ],
      challengeTargetSummary:
        "Ở chế độ Blue-Green, chặn một bản v2 hỏng tại Step 2 với 0% ảnh hưởng lưu lượng người dùng, sau đó xóa lỗi sức khỏe và chuyển mạch 100% sang v2.",
    },
    guidedSteps: {
      "dep-step-1": {
        title: "Kiểm thử Trộn phiên bản trong Rolling Update",
        instruction:
          "Ở chế độ `Rolling Update`, nhấn `Advance Rollout Step` hai lần và kiểm tra `Mixed Versions Live` cùng `Active Compute Fleet`.",
        recommendedAction: "Đưa Rolling Update lên Step 2/4.",
        observationPrompt:
          "`Traffic Split` hiển thị `50% / 50%` với `Mixed Versions Live: YES` và chỉ dùng `5 instances (1.25x)`.",
      },
      "dep-step-2": {
        title: "Chặn bản Phát hành Lỗi Ngoại tuyến trong Blue-Green",
        instruction:
          "Chuyển sang `Blue-Green`, bật `Broken v2 Health Check: ON` và tiến thêm 2 bước.",
        recommendedAction:
          "Chọn `Blue-Green`, bật `Broken v2 Health Check: ON` và nhấn tiến bước hai lần.",
        observationPrompt:
          "`8 instances (2x)` chạy Green ngoại tuyến, Green thất bại ở kiểm tra khói, và `Traffic Split` giữ nguyên `100% / 0%` (không ảnh hưởng khách hàng!).",
      },
      "dep-step-3": {
        title: "Sửa Health Check & Chuyển mạch Gọn gàng",
        instruction:
          "Chuyển `Broken v2 Health Check: OFF`, Reset hoặc tiến tới Step 3+ để Green nhận `100%` lưu lượng.",
        recommendedAction:
          "Tắt `Broken v2 Health Check` và tiến tới Step 3+.",
        observationPrompt:
          "Lưu lượng lật nguyên tử `0% / 100%` với `Downtime: 0s`.",
      },
    },
    experiments: {
      "dep-exp-instant-rollback": {
        title: "Rollback Tức thời tại Router sau khi Chuyển mạch Blue-Green",
        hypothesis:
          "Sau khi chuyển mạch sang `100%` Green ở chế độ Blue-Green, nhấn `Rollback to v1` lập tức lật lưu lượng quay lại `100% v1`.",
        controlsToAdjust: [
          "Blue-Green",
          "Tiến tới Step 3 (100% v2)",
          "Nhấn Rollback to v1",
        ],
        expectedObservation:
          "Lưu lượng quay trở lại ngay lập tức mức `100% / 0%` chừng nào Blue vẫn giữ ấm và schema DB vẫn tương thích.",
        takeaway:
          "Hãy giữ môi trường Blue cũ ở trạng thái ấm trong một khoảng thời gian chờ hạ nhiệt trước khi chấm dứt các instance.",
      },
      "dep-exp-rolling-pause": {
        title: "Readiness Probe Dừng bản Rolling Update Lỗi",
        hypothesis:
          "Bật `Broken v2 Health Check: ON` trong khi Rolling Update sẽ đóng băng tiến trình rollout tại Step 2 (`25% v2`) thay vì thay thế toàn bộ 4 pod `v1` khỏe mạnh.",
        controlsToAdjust: [
          "Rolling Update",
          "Broken v2 Health Check: ON",
          "Advance Rollout Step x3",
        ],
        expectedObservation:
          "Quá trình rollout bị đóng băng thay vì đánh sập 100% năng lực production.",
        takeaway:
          "Readiness probes + `maxUnavailable=0` ngăn các bản binary lỗi xóa sạch năng lực khỏe mạnh trong lúc rolling deploy.",
      },
    },
    failureScenarios: {
      "dep-fail-destructive-migration": {
        title: "Sập hệ thống khi Rollback do DB Migration không tương thích ngược",
        trigger:
          "`v2` thực thi `ALTER TABLE orders RENAME COLUMN total TO amount_cents`, sau đó `v2` lộ lỗi rò rỉ bộ nhớ và rollback về `v1`.",
        impact:
          "`v1` truy vấn cột `total` đã biến mất và trả về 100% lỗi 500 ngay cả sau khi rollback Blue-Green tức thời.",
        mitigation:
          "Áp dụng các schema migration theo mẫu Expand-and-Contract tách rời qua các lần phát hành.",
      },
      "dep-fail-missing-readiness": {
        title: "Lỗi 502 trong lúc Rollout do thiếu Readiness Probes hoặc Graceful Drain",
        trigger:
          "Load balancer định tuyến lưu lượng vào các pod `v2` đang khởi động trước khi DB pool kịp làm ấm, hoặc giết socket `v1` giữa chừng khi đang xử lý request.",
        impact:
          "Người dùng gặp các lỗi 502/đứt kết nối thoáng qua ở mọi lần triển khai.",
        mitigation:
          "Cấu hình HTTP readiness probes, hook `preStop` ngủ/rút kết nối và `maxUnavailable=0`.",
      },
    },
    challenge: {
      title: "Chặn bản Build Lỗi & Thực thi Chuyển mạch Blue-Green Sạch sẽ",
      prompt:
        "Ở chế độ `Blue-Green`, xác minh `Broken v2 Health Check: ON` chặn chuyển mạch tại Step 2 (`0% v2`), sau đó tắt lỗi đi và tiến tới `100% v2`.",
      hints: [
        "1) Chọn `Blue-Green`, bật `Broken v2 Health Check: ON`, nhấn `Advance Rollout Step` hai lần.",
        "2) Nhấn `Broken v2 Health Check: ON` -> `OFF`, sau đó nhấn `Advance Rollout Step` tới Step 3+.",
      ],
      successMessage:
        "Đã xác minh Deployment! Các cổng kiểm tra sức khỏe đã bảo vệ khách hàng trước khi chuyển mạch Blue-Green nguyên tử.",
    },
    nodeExplanations: {
      "lb-router": {
        label: "Traffic Router / Ingress",
        role: "Dịch chuyển tỷ trọng lưu lượng tăng dần (Rolling) hoặc lật nguyên tử `Blue -> Green` (Blue-Green).",
        healthyBehavior:
          "Chỉ định tuyến lưu lượng tới các endpoint vượt qua kiểm tra readiness kèm rút kết nối êm ái.",
        failureMode:
          "Chuyển mạch trước khi readiness check đạt sẽ đẩy khách hàng vào bản build đang khởi động lạnh hoặc bị hỏng.",
        tuningTip:
          "Rút sạch các kết nối HTTP keep-alive hiện có trước khi chấm dứt các instance cũ.",
      },
      "green-fleet": {
        label: "Target v2 Environment",
        role: "Đội hình binary mới nhận kiểm thử khói trước chuyển mạch (Blue-Green) hoặc năng lực mở rộng tăng dần (Rolling).",
        healthyBehavior:
          "Vượt qua các kiểm tra readiness và tương thích DB trước khi gánh 100% lưu lượng production.",
        failureMode:
          "Nhân đôi nhu cầu tính toán tạm thời trong mô hình Blue-Green (năng lực `2x`).",
        tuningTip:
          "Đảm bảo hạn mức đám mây và giới hạn connection pool của RDS (`max_connections`) chịu được kết nối của đội hình song song 2x trong lúc Blue-Green!",
      },
    },
    quiz: {
      "dep-q1": {
        conceptTag: "blue-green-cost",
        question:
          "Đâu là sự đánh đổi chính về tài nguyên và rollback giữa Rolling Update và Blue-Green Deployment?",
        explanation:
          "Lựa chọn giữa Rolling và Blue-Green là bài toán cân bằng giữa dư địa hạ tầng với tính nguyên tử khi chuyển mạch và tốc độ rollback.",
        options: {
          a: {
            text: "Rolling Update dùng rất ít tài nguyên phụ thêm (~1 surge pod) nhưng chạy lẫn v1/v2 trực tiếp và rollback dần; Blue-Green đòi hỏi năng lực đỉnh 2x nhưng cho phép kiểm chứng ngoại tuyến và rollback tức thời tại router.",
          },
          b: {
            text: "Rolling Update đòi hỏi tài nguyên 10x trong khi Blue-Green chạy trên 0 máy chủ.",
            whyWrong:
              "Blue-Green chạy hai môi trường đầy đủ (2x) trong giai đoạn chuyển tiếp; Rolling thay thế từng phần tăng dần.",
          },
          c: {
            text: "Blue-Green xóa database trước mỗi lần deploy.",
            whyWrong:
              "Cả hai môi trường thông thường dùng chung database nền phía sau (với schema tương thích).",
          },
          d: {
            text: "Rolling Updates gây ra 1 giờ gián đoạn theo kế hoạch.",
            whyWrong:
              "Rolling update cấu hình đúng với readiness probes đạt mức không gián đoạn (zero downtime).",
          },
        },
      },
      "dep-q2": {
        conceptTag: "expand-contract",
        question:
          "Vì sao rollback tức thời tại bộ định tuyến Blue-Green VẪN có thể gây sập toàn hệ thống nếu `v2` đã xóa một cột database mà `v1` vẫn dùng?",
        explanation:
          "Luôn dùng các migration dạng Expand-and-Contract để cả `v1` và `v2` đều chạy trơn tru trên cùng database trong cửa sổ rollback.",
        options: {
          a: {
            text: "Cả Blue (`v1`) và Green (`v2`) dùng chung một database; đưa lưu lượng ứng dụng quay về `v1` sẽ hỏng vì cột đã bị xóa mất.",
          },
          b: {
            text: "Vì các SQL database lưu trữ bản ghi DNS.",
            whyWrong:
              "Lỗi đến từ kỳ vọng schema không tương thích giữa `v1` và database đã bị thay đổi.",
          },
          c: {
            text: "Vì các máy chủ Blue xóa CPU của chúng khi nhàn rỗi.",
            whyWrong:
              "Blue vẫn giữ ấm; các câu truy vấn SQL của nó thất bại trên schema đã bị sửa.",
          },
          d: {
            text: "Vì `v1` từ chối kết nối HTTPS sau 5 phút.",
            whyWrong: "Nguyên nhân đổ vỡ là sự lệch pha schema.",
          },
        },
      },
      "dep-q3": {
        conceptTag: "readiness-probes",
        question:
          "Readiness Probe đóng vai trò gì trong quá trình Rolling Update?",
        explanation:
          "Kết hợp readiness probes với `maxUnavailable=0` để các bản build lỗi bị chặn an toàn mà không ăn mòn năng lực `v1` khỏe mạnh.",
        options: {
          a: {
            text: "Nó báo hiệu khi nào một pod `v2` mới khởi chạy đã sẵn sàng nhận lưu lượng—ngăn load balancer gửi request vào pod đang khởi động/lỗi và dừng rollout nếu `v2` hỏng.",
          },
          b: {
            text: "Nó mã hóa container image trên Docker Hub.",
            whyWrong:
              "Readiness probes là kiểm tra HTTP/TCP/exec lúc chạy, không phải mã hóa image.",
          },
          c: {
            text: "Nó bỏ qua việc tắt êm ái các pod `v1`.",
            whyWrong: "Tắt êm ái sử dụng cơ chế rút kết nối `preStop` / `SIGTERM`.",
          },
          d: {
            text: "Nó xóa các Prometheus metrics cũ.",
            whyWrong: "Không liên quan tới lưu trữ Prometheus.",
          },
        },
      },
      "dep-q4": {
        conceptTag: "db-connections-2x",
        question:
          "Trong một đợt Blue-Green deployment, giới hạn hạ tầng nào ngoài CPU/RAM có thể bất ngờ vỡ khi Green (v2) khởi chạy ở quy mô 100% song song với Blue (v1)?",
        explanation:
          "Luôn tính kích thước connection pool của PgBouncer/DB đủ cho mức chồng lấn đỉnh `2x` của Blue-Green!",
        options: {
          a: {
            text: "Giới hạn `max_connections` của Database—vì số lượng application pod chạy gấp 2 lần sẽ mở lượng kết nối DB từ pool nhiều gấp đôi đồng thời.",
          },
          b: {
            text: "Giới hạn ký tự ASCII trong URL.",
            whyWrong: "Độ dài URL không thay đổi theo số lượng pod.",
          },
          c: {
            text: "Số lượng hàm băm `k` của Bloom filter.",
            whyWrong: "Không liên quan tới quy mô đội hình triển khai.",
          },
          d: {
            text: "Các quy tắc `SameSite` của trình duyệt.",
            whyWrong: "Cookie không bị ảnh hưởng bởi số lượng môi trường backend.",
          },
        },
      },
      "dep-q5": {
        conceptTag: "graceful-drain",
        question:
          "Vì sao các hệ thống triển khai không gián đoạn kết hợp độ trễ rút kết nối `preStop` với xử lý `SIGTERM`?",
        explanation:
          "Quá trình lan truyền gỡ bỏ endpoint bất đồng bộ qua các proxy đòi hỏi một khoảng chờ `preStop` ngắn trước khi đóng listener của server.",
        options: {
          a: {
            text: "Việc gỡ bỏ endpoint trên Load balancer / `kube-proxy` diễn ra bất đồng bộ song song với `SIGTERM`; một cửa sổ chờ ngắn ngăn việc gửi request mới tới socket sắp chết trong khi hoàn tất các request đang xử lý.",
          },
          b: {
            text: "Để ép buộc `SIGKILL` (`Exit 137`) ngay lập tức lên các lượt thanh toán đang chạy.",
            whyWrong:
              "`SIGKILL` tức thời làm đứt các HTTP request đang bay với lỗi 502.",
          },
          c: {
            text: "Để bỏ qua các readiness check.",
            whyWrong:
              "Readiness dừng định tuyến mới trong khi graceful drain hoàn tất các request hiện tại.",
          },
          d: {
            text: "Để nhân đôi số vòng bắt tay TLS.",
            whyWrong: "Việc rút kết nối bảo toàn quá trình kết thúc HTTP/TLS sạch sẽ.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system:
          "Kubernetes `RollingUpdate` Strategy (`maxSurge: 25%`, `maxUnavailable: 0`)",
        scenario:
          "Chiến lược rollout không gián đoạn mặc định cho các API stateless nơi việc giữ dư 2x năng lực cụm nhàn rỗi là quá đắt đỏ.",
        whyItFits:
          "Dịch chuyển dần lưu lượng theo từng pod trong khi tuân thủ readiness probes và PodDisruptionBudgets.",
      },
      {
        system: "AWS ECS / ALB Blue-Green Target Groups",
        scenario:
          "Khởi tạo Green target group, chạy các kiểm thử khói tự động trên một cổng listener thử nghiệm và tráo quy tắc listener ALB production một cách nguyên tử.",
        whyItFits:
          "Loại bỏ lệch phiên bản frontend/backend `v1`/`v2` và hỗ trợ rollback trong 1 giây.",
      },
    ],
    tradeOffs: {
      pros: [
        "Rolling update giảm thiểu tài nguyên đám mây phụ thêm (`~1.25x` đỉnh) mà không có thời gian chết.",
        "Blue-Green loại bỏ lưu lượng trộn lẫn phiên bản và mang lại rollback tức thời tại router một cách nguyên tử.",
      ],
      cons: [
        "Rolling update phơi nhiễm đồng thời cả `v1`+`v2` và rollback chậm.",
        "Blue-Green tốn năng lực tính toán đỉnh `2x` và dư địa connection pool của DB `2x` trong giai đoạn chuyển tiếp.",
      ],
      useWhen:
        "Dùng Rolling cho các đợt deploy stateless tiết kiệm chi phí hàng ngày; dùng Blue-Green cho các đợt chuyển mạch quan trọng cần kiểm chứng khói trước khi lên sóng và rollback tức thời.",
      avoidWhen:
        "Thực thi các lệnh xóa schema DB mang tính phá hủy chưa backfill trong cả hai chiến lược—luôn dùng Expand-and-Contract.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Blue-Green cho phép rollback tức thời với mọi thay đổi, bao gồm cả các SQL migration phá hủy.",
        reality:
          "Nếu `v2` đã xóa hoặc biến đổi các bảng DB dùng chung một cách phá hủy, việc rollback về `v1` sẽ hỏng ngay lập tức.",
      },
      {
        misconception:
          "Rolling Update đồng nghĩa không có các phiên bản chạy lẫn nhau trên production.",
        reality:
          "Trong lúc rolling update, `v1` và `v2` phục vụ request song song cho đến khi rollout đạt 100%.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa một đội hình cơ sở 4 instance với 4 bước rollout rời rạc và các readiness check xác định.",
        "Giả định tính tương thích schema database dùng chung giữa `v1` và `v2`.",
      ],
      limitations: [
        "Không mô hình hóa tranh chấp rút kết nối `preStop`, bão hòa PgBouncer pool ở mức `2x` hay việc tắt có thứ tự của StatefulSet.",
        "Giả định việc hoán đổi trọng số load-balancer diễn ra tức thời thay vì có độ trễ DNS TTL hoặc cache sticky-session.",
      ],
      disclaimer:
        "Trình so sánh chiến lược triển khai phục vụ học tập; hãy kiểm chứng kỹ DB migrations và cơ chế rút kết nối `SIGTERM` êm ái trên môi trường staging.",
    },
    keyTakeaways: [
      "Rolling updates đánh đổi sự tồn tại song song nhiều phiên bản và tốc độ rollback chậm hơn để lấy hiệu quả tài nguyên ~1.25x.",
      "Blue-Green đánh đổi năng lực đội hình tạm thời 2x để lấy khả năng kiểm thử khói ngoại tuyến và rollback tức thời tại router.",
      "Readiness probes + DB migrations dạng Expand-and-Contract + rút kết nối `SIGTERM` êm ái là bắt buộc cho phát hành không gián đoạn.",
    ],
    references: {
      "ref-fowler-blue-green": {
        title: "BlueGreenDeployment",
        note: "Bài viết kiến trúc kinh điển về chuyển mạch Blue-Green, rollback tức thời và các thách thức đồng bộ schema database.",
      },
      "ref-k8s-rolling": {
        title:
          "Kubernetes Documentation: Rolling Update Strategy (`maxSurge`, `maxUnavailable`)",
        note: "Hướng dẫn chính thức về rolling updates có cổng readiness và cơ chế tạm dừng/hoàn tác rollout.",
      },
    },
  },

  // =========================================================================
  // 88. Canary Releases and Feature Flags
  // =========================================================================
  "t11-88-canary-releases-and-feature-flags": {
    title: "Canary Releases và Feature Flags",
    subtitle:
      "Dịch chuyển lưu lượng lũy tiến kèm rollback theo SLI vs công tắc tính năng độc lập lúc runtime",
    summary:
      "Phân biệt các chiến lược triển khai binary (Canary dịch chuyển lưu lượng 5% -> 100% kèm tự động rollback khi gặp 5xx) với Feature Flags lúc runtime (nhắm nhóm đối tượng và kill-switch tức thời không cần deploy lại pod).",
    learningObjectives: [
      "Phân biệt **Canary Releases** (chiến lược triển khai định tuyến từng lát lưu lượng sống tới một bản binary mới) với **Feature Flags** (logic ứng dụng lúc runtime tách rời việc triển khai code khỏi việc phát hành tính năng).",
      "Minh họa cách phân tích canary tự động so sánh SLI lỗi/độ trễ của canary với bản nền để kích hoạt rollback nhanh ở bán kính ảnh hưởng 5%.",
      "Áp dụng kill-switch của feature-flag, nhắm mục tiêu nhóm beta và kỷ luật dọn dẹp để tránh nợ kỹ thuật.",
    ],
    theorySections: {
      "cf-canary-deployments": {
        heading:
          "Canary Releases: Giới hạn Bán kính Ảnh hưởng Binary qua Lưu lượng Lũy tiến",
        summary:
          "Triển khai Canary định tuyến một tỷ lệ phần trăm nhỏ request sống tới binary mới và chỉ thăng cấp nếu các SLI vẫn khỏe mạnh.",
        body: "Ngay cả những bài test kỹ lưỡng trên staging cũng có thể bỏ sót các trường hợp biên hiếm gặp trên production (hình dạng lưu lượng, hot key, header thực từ client). **Canary Release** triển khai binary mới song song với bản nền `v1` và chỉ chuyển `5%` lưu lượng production (hoặc cho nhân viên nội bộ trước). Một bộ phân tích canary tự động (ví dụ: Argo Rollouts + Prometheus, Kayenta) so sánh tỷ lệ lỗi, độ trễ `p99` và độ bão hòa của canary với nhóm nền `95%`. Nếu lỗi `5xx` tăng vọt (`8.5%` so với mức nền `0.05%`), bộ định tuyến tự động rollback lưu lượng canary về `0%`—khoanh vùng thiệt hại ở một lát cắt nhỏ trước khi nâng dần `25% -> 50% -> 100%`.",
        keyPoints: [
          "Canary là một **chiến lược triển khai (deployment strategy)** vận hành trên các binary/pod thông qua trọng số lưu lượng của ingress hoặc service-mesh.",
          "Các route lưu lượng thấp cần cửa sổ ngâm canary dài hơn để các phép so sánh thống kê có đủ kích thước mẫu.",
          "Luôn chạy các cổng SLI/SLO tự động thay vì chờ con người ngồi canh dashboard thủ công.",
        ],
      },
      "cf-feature-flags": {
        heading: "Feature Flags: Tách rời Triển khai (Deployment) khỏi Phát hành (Release)",
        summary:
          "Feature flags nằm bên trong code ứng dụng và đánh giá các quy tắc động trong vài mili-giây mà không cần deploy lại binary.",
        body: "Điểm cốt lõi là **Feature Flags KHÔNG phải là một chiến lược triển khai**—chúng là một **cơ chế phát hành & thử nghiệm lúc runtime** được đánh giá bên trong code đã deploy sẵn (`if (flags.isEnabled('new_checkout_ui', user))`). Deploy code an toàn đằng sau một flag đang `OFF` cho phép phát triển theo mô hình trunk-based mà không cần các nhánh merge kéo dài. Đội sản phẩm có thể bật tính năng riêng cho `beta-testers`, mở dần `10% -> 50% -> 100%` một cách xác định theo hàm băm `user_id` (trải nghiệm nhất quán qua các lần tải lại trang!), hoặc gạt ngay một **kill-switch** trong <1 giây nếu tính năng gặp sự cố—mà không cần đụng tới các Kubernetes pod hay rollback các bản sửa lỗi không liên quan khác.",
        keyPoints: [
          "Deployment = đẩy một binary mới lên máy chủ (`Canary`/`Rolling`/`Blue-Green`); Release = mở ra một khả năng cho người dùng (`Feature Flag`).",
          "Luôn dùng hàm băm nhất quán cố định theo người dùng (`hash(flagKey + userId) % 100`) cho các flag theo phần trăm để người dùng không bị chớp nháy qua lại giữa giao diện cũ và mới khi refresh.",
          "Đặt hạn và xóa bỏ kịp thời các release flag tạm thời sau khi mở 100%—các flag tồn đọng tạo ra số nhánh code chưa được kiểm thử tăng theo cấp số nhân!",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Dịch chuyển Canary binary sang 5% lưu lượng",
        "Tiêm lỗi 5xx & quan sát tự động rollback",
        "Bật/tắt Feature Flag lúc runtime độc lập với deploy",
        "Nhắm mục tiêu Beta Cohort vs mở theo tỷ lệ %",
      ],
      challengeTargetSummary:
        "Kích hoạt tự động rollback Canary từ một lỗi suy giảm 5% VÀ bật Feature Flag `new_checkout_ui` một cách độc lập.",
    },
    guidedSteps: {
      "cf-step-1": {
        title: "Kiểm thử Rollout Canary Lũy tiến & Tự động Rollback",
        instruction:
          "Trong bảng 1 (`Canary Binary Routing`), nhấn `5%`, sau đó nhấn `Inject 5xx Regression in Canary`.",
        recommendedAction:
          "Chọn `5%` lưu lượng Canary, rồi nhấn `Inject 5xx Regression in Canary`.",
        observationPrompt:
          "SLI lỗi tăng vọt lên `8.5%`, kích hoạt tự động rollback canary quay về `0%` trước khi kịp chạm tới 25%–100%.",
      },
      "cf-step-2": {
        title: "Vận hành Feature Flag lúc Runtime Độc lập",
        instruction:
          "Trong bảng 2 (`Runtime Feature Flag`), nhấn `Toggle Kill-Switch` để bật `new_checkout_ui` sang ON và thử nghiệm `Target: Beta Cohort` so với `% All Users`.",
        recommendedAction:
          "Bật Feature Flag và chuyển đổi nhóm đối tượng mục tiêu.",
        observationPrompt:
          "Phạm vi tiếp cận tính năng cập nhật ngay lập tức mà không cần khởi động lại pod hay deploy lại binary.",
      },
    },
    experiments: {
      "cf-exp-promotion-blocked": {
        title: "Cổng Tự động Chặn việc Thăng cấp Canary không An toàn",
        hypothesis:
          "Khi `Canary Bug` đang kích hoạt, việc cố gắng đẩy lưu lượng lên `25%` hoặc `50%` sẽ lập tức hủy bỏ và quay về `0%`.",
        controlsToAdjust: [
          "Inject 5xx Regression in Canary",
          "Nhấn 25% hoặc 50%",
        ],
        expectedObservation:
          "Nhật ký sự kiện hiển thị `CANARY AUTO-ROLLBACK!` giữ lưu lượng Canary ở mức `0%`.",
        takeaway:
          "Các cổng SLI tự động ngăn chặn việc thăng cấp thủ công ngoài ý muốn khi đang có suy giảm hoạt động.",
      },
      "cf-exp-killswitch": {
        title: "Feature Kill-Switch Tức thời vs Rollback Toàn bộ Binary",
        hypothesis:
          "Chuyển một Feature Flag sang `OFF` sẽ vô hiệu hóa một UI/thuật toán bị lỗi trong vài mili-giây mà không cần rollback 100 commit khác đóng gói cùng trong binary.",
        controlsToAdjust: ["Chuyển Toggle Kill-Switch từ ON -> OFF"],
        expectedObservation:
          "Feature flag chuyển sạch sẽ sang `FLAG OFF` trong khi các pod binary vẫn trực tuyến bình thường.",
        takeaway:
          "Kết hợp Canary deploy (an toàn ở mức binary) với Feature Flags (kill-switch ở mức tính năng và phân phối trunk-based).",
      },
    },
    failureScenarios: {
      "cf-fail-flag-debt": {
        title:
          "Bùng nổ Tổ hợp Flag & Sự cố Dead-Code (Bài học Knight Capital)",
        trigger:
          "Đội ngũ để lại hàng trăm feature flag cũ chưa dọn dẹp trong code và vô tình gạt nhầm một flag lỗi thời trong lúc deploy.",
        impact:
          "Nhánh code ngủ yên chưa được kiểm thử chạy trên production gây ra hành vi thảm khốc ngoài ý muốn.",
        mitigation:
          "Gắn chủ sở hữu + ngày hết hạn cho mọi release flag tạm thời, kiểm thử cả hai trạng thái `ON`/`OFF` trong CI và xóa các flag cũ sau khi ra mắt 100%.",
      },
      "cf-fail-low-sample-canary": {
        title:
          "Tự tin sai lầm từ Canary 2 phút trên Endpoint Lưu lượng Thấp",
        trigger:
          "Endpoint chỉ nhận 0.5 RPS; canary 5% chỉ nhận vỏn vẹn 3 request trong 2 phút trước khi tự động thăng cấp lên 100%.",
        impact:
          "Lỗi suy giảm hiếm gặp lọt qua vòng canary mà không bị phát hiện và đánh thẳng vào 100% lưu lượng.",
        mitigation:
          "Yêu cầu số lượng mẫu tối thiểu (`N >= 200` canary requests) hoặc dùng lưu lượng thăm dò tổng hợp (synthetic probes) trước khi thăng cấp.",
      },
    },
    challenge: {
      title: "Làm chủ Tự động Rollback Canary & Tách rời Feature Flag",
      prompt:
        "Kích hoạt một lần tự động rollback Canary (bằng cách chuyển sang `5%` và tiêm lỗi 5xx) VÀ bật Feature Flag `new_checkout_ui` một cách độc lập.",
      hints: [
        "1) Nhấn `5%` dưới mục Canary Traffic Shift, rồi nhấn `Inject 5xx Regression in Canary`.",
        "2) Nhấn `Toggle Kill-Switch (OFF)` dưới mục Feature Flag để nó hiển thị `FLAG ON`.",
      ],
      successMessage:
        "Đã xác minh phân phối lũy tiến! Bạn đã tách biệt thành công việc rollback Canary ở mức binary khỏi điều khiển Feature Flag lúc runtime.",
    },
    nodeExplanations: {
      "canary-router": {
        label: "Canary Traffic Splitter (Argo / Envoy)",
        role: "Định tuyến `0%..100%` request tới binary canary và dừng/hoàn tác nếu các SLI của canary vi phạm so với bản nền.",
        healthyBehavior:
          "Thăng cấp dần các binary sạch (`5% -> 25% -> 50% -> 100%`) với bán kính ảnh hưởng tối thiểu.",
        failureMode:
          "Lưu lượng quá ít trong cửa sổ canary có thể che lấp các lỗi có tần suất xuất hiện thấp.",
        tuningTip:
          "Đảm bảo các pod canary và bản nền dùng cùng phần cứng và cửa sổ làm ấm cache giống nhau (bỏ qua 60s đầu khởi động lạnh JIT/cache).",
      },
      "flag-sdk": {
        label: "Runtime Feature Flag Evaluator",
        role: "Đánh giá các quy tắc nhắm mục tiêu (`beta-testers`, `% rollout`, kill-switch) cục bộ ngay trong tiến trình qua cấu hình đã cache.",
        healthyBehavior:
          "Đảo trạng thái tính năng trong <1s mà không cần khởi động lại container; tự lùi về giá trị mặc định an toàn nếu mất kết nối dịch vụ flag.",
        failureMode:
          "Các flag cũ tích tụ không giới hạn làm phình độ phức tạp code và gây rủi ro vô tình kích hoạt các nhánh chết.",
        tuningTip:
          "Nhúng SDK streaming cục bộ kèm giá trị mặc định dự phòng an toàn để sự cố của nhà cung cấp flag không bao giờ làm hỏng request ứng dụng.",
      },
    },
    quiz: {
      "cf-q1": {
        conceptTag: "deployment-vs-flag",
        question:
          "Một Feature Flag khác biệt căn bản với Canary Deployment như thế nào?",
        explanation:
          "Triển khai binary và phát hành tính năng là hai khía cạnh trực giao nhưng phối hợp cực kỳ ăn ý với nhau.",
        options: {
          a: {
            text: "Canary là chiến lược triển khai hạ tầng dịch chuyển lưu lượng qua *các bản binary khác nhau*; Feature Flags đánh giá cấu hình lúc runtime *bên trong code đã deploy sẵn* mà không cần deploy lại.",
          },
          b: {
            text: "Feature flags đòi hỏi build lại Docker image và chạy `kubectl apply` mỗi khi bật/tắt cho từng người dùng.",
            whyWrong:
              "Feature flags cập nhật cấu hình runtime mà không cần build lại hay khởi động lại binary.",
          },
          c: {
            text: "Canary releases không thể đo lường lỗi HTTP 5xx.",
            whyWrong:
              "Phân tích canary dựa trực tiếp vào các SLI lỗi/độ trễ HTTP.",
          },
          d: {
            text: "Feature flags chỉ hoạt động trên hệ thống monolith một máy chủ.",
            whyWrong:
              "Các microservice phân tán đánh giá feature flags tập trung/streamed thông qua các SDK.",
          },
        },
      },
      "cf-q2": {
        conceptTag: "consistent-hashing-flag",
        question:
          "Vì sao một bản mở rộng Feature Flag `10%` nên băm theo `hash(flagName + userId) % 100 < 10` thay vì dùng `Math.random() < 0.1`?",
        explanation:
          "Đưa `flagName` vào làm salt cho hàm băm cũng giúp tránh tình trạng mọi đợt mở rộng `10%` đều rơi trúng cùng một nhóm 10% người dùng kém may mắn!",
        options: {
          a: {
            text: "Hàm băm xác định mang lại cho mỗi người dùng trải nghiệm nhất quán qua các lần tải lại trang và gọi API thay vì nhấp nháy giao diện ngẫu nhiên ở mỗi lần bấm.",
          },
          b: {
            text: "Vì `Math.random()` luôn trả về `0` trên trình duyệt.",
            whyWrong:
              "`Math.random()` thay đổi ở mọi lần gọi—chính điều đó mới làm giao diện bị nhấp nháy ngẫu nhiên!",
          },
          c: {
            text: "Hàm băm tự động xóa các bảng SQL cũ.",
            whyWrong:
              "Phân nhóm nhất quán chỉ xác định quyền thuộc về nhóm (cohort) của người dùng.",
          },
          d: {
            text: "Hàm băm mã hóa toàn bộ HTTP body.",
            whyWrong:
              "Các hàm băm chia nhóm là bộ chọn cohort phi mật mã học.",
          },
        },
      },
      "cf-q3": {
        conceptTag: "flag-outage-resilience",
        question:
          "Điều gì xảy ra nếu nhà cung cấp Feature Flag SaaS bên ngoài bị mất kết nối trong 5 phút?",
        explanation:
          "Cache quy tắc streaming cục bộ + giá trị mặc định an toàn đảm bảo độ sẵn sàng không bị phụ thuộc chéo vào nhà cung cấp flag.",
        options: {
          a: {
            text: "Các SDK thiết kế tốt sẽ đánh giá các quy tắc cục bộ đã cache trong RAM và lùi về giá trị mặc định an toàn (`false`) với độ trễ cộng thêm bằng không cho request.",
          },
          b: {
            text: "API của bạn nên trả lỗi `500` cho mọi lượt thanh toán của người dùng cho tới khi SaaS phục hồi.",
            whyWrong:
              "Không bao giờ tạo phụ thuộc mạng đồng bộ cho mỗi request tới một API flag bên ngoài.",
          },
          c: {
            text: "Mọi flag tự động chuyển thành `true` cho admin.",
            whyWrong:
              "Giá trị mặc định dự phòng phải fail-safe (`false`/nền ổn định).",
          },
          d: {
            text: "Kubernetes xóa bỏ Ingress.",
            whyWrong:
              "Sự cố SaaS flag bên ngoài phải được cô lập bên trong cơ chế dự phòng của SDK cục bộ.",
          },
        },
      },
      "cf-q4": {
        conceptTag: "canary-math",
        question:
          "Vì sao một đợt Canary `5%` chỉ chạy trong 60 giây có thể bỏ lọt lỗi trên một endpoint B2B lưu lượng thấp (`1 req/sec`)?",
        explanation:
          "Các cổng thăng cấp canary phải kiểm tra ngưỡng số lượng mẫu tối thiểu hoặc dùng lưu lượng bóng/thăm dò tổng hợp trên các route QPS thấp.",
        options: {
          a: {
            text: "Trong 60 giây, 5% của `1 req/s` chỉ khoảng ~3 request—kích thước mẫu thống kê quá nhỏ để phát hiện tin cậy tỷ lệ lỗi 5–10%.",
          },
          b: {
            text: "Vì Envoy không thể đếm dưới mức 100 RPS.",
            whyWrong:
              "Envoy định tuyến chính xác mức 5%; giới hạn nằm ở kích thước mẫu thống kê.",
          },
          c: {
            text: "Vì các pod canary tắt TCP socket trong phút đầu tiên.",
            whyWrong:
              "Các pod canary phục vụ bình thường ngay khi vượt qua readiness.",
          },
          d: {
            text: "Vì `5%` định tuyến sang `v1` thay vì `v2`.",
            whyWrong:
              "5% đi sang `v2`, tạo ra quá ít mẫu trong vòng 60 giây.",
          },
        },
      },
      "cf-q5": {
        conceptTag: "flag-hygiene",
        question:
          "Mối nguy kỹ thuật dài hạn lớn nhất của các Feature Flags không được dọn dẹp là gì?",
        explanation:
          "Hãy xem các release flag tạm thời như giàn giáo ngắn hạn đi kèm ticket dọn dẹp tường minh.",
        options: {
          a: {
            text: "Nợ flag tạo ra số tổ hợp code chưa kiểm thử tăng theo cấp số nhân, các nhánh chết gây rối và rủi ro vô tình gạt nhầm các flag lỗi thời (như sự cố $440M của Knight Capital).",
          },
          b: {
            text: "Flag làm giảm thời gian chạy unit test xuống 0 ms.",
            whyWrong: "Nhiều tổ hợp flag hơn làm tăng gánh nặng kiểm thử.",
          },
          c: {
            text: "Flag làm hỏng mã băm `git commit`.",
            whyWrong:
              "Mối nguy nằm ở độ phức tạp nhánh lúc runtime và việc kích hoạt nhầm flag cũ.",
          },
          d: {
            text: "Flag tự động nhân đôi số lượng node Kubernetes.",
            whyWrong: "Flag nằm trong code/cấu hình ứng dụng, không tốn thêm node.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Argo Rollouts + Prometheus Canary Analysis",
        scenario:
          "Tự động hóa tiến trình dịch chuyển lưu lượng trên Kubernetes (`5% -> 25% -> 50% -> 100%`) qua Istio/Nginx trong khi thăm dò truy vấn lỗi/độ trễ Prometheus để tự động rollback.",
        whyItFits:
          "Bắt được các lỗi suy giảm cấp binary (rò rỉ bộ nhớ, thư viện phụ thuộc hỏng, vòng lặp crash) một cách tự động trên những lát lưu lượng nhỏ.",
      },
      {
        system: "LaunchDarkly / OpenFeature / Unleash",
        scenario:
          "Truyền luồng các quy tắc nhắm mục tiêu dạng JSON tới SDK trong bộ nhớ ứng dụng để mở rộng theo nhóm dưới một mili-giây, thử nghiệm A/B và kill-switch tức thời.",
        whyItFits:
          "Tách rời nhịp độ triển khai của kỹ thuật khỏi lịch trình ra mắt sản phẩm và xử lý ứng cứu khẩn cấp tức thì.",
      },
    ],
    tradeOffs: {
      pros: [
        "Canary giới hạn bán kính ảnh hưởng của lỗi binary một cách tự động thông qua phản hồi SLI trực tiếp.",
        "Feature Flags cho phép phát triển trunk-based, mở tính năng theo nhóm beta có mục tiêu và kill-switch tức thời không cần deploy lại.",
      ],
      cons: [
        "Canary làm tăng thời gian rollout và đòi hỏi đủ sản lượng lưu lượng + các metric so sánh sạch sẽ giữa bản nền và canary.",
        "Feature Flags tích tụ nợ kỹ thuật và các hoán vị nhánh code chưa được kiểm thử nếu các flag cũ không được cắt tỉa.",
      ],
      useWhen:
        "Dùng triển khai Canary để đảm bảo an toàn hạ tầng/binary; dùng Feature Flags cho việc mở tính năng tăng dần tới người dùng, thử nghiệm và kill-switch lúc runtime.",
      avoidWhen:
        "Để các release flag tạm thời nằm vô thời hạn trong code production hoặc đẩy binary thẳng 100% không có cổng kiểm soát.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Feature flags và canary deployments là cùng một thứ.",
        reality:
          "Canary deploy định tuyến lưu lượng qua *các phiên bản binary*; feature flags đánh giá cấu hình lúc runtime *bên trong* một binary mà không cần deploy lại.",
      },
      {
        misconception:
          "Nếu một feature flag đang `OFF`, code bên trong nó không cần kiểm thử hay dọn dẹp.",
        reality:
          "Các flag cũ/chưa kiểm thử bị mục rữa theo thời gian và có thể gây sự cố thảm khốc nếu vô tình bị bật lại.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa các bước trọng số lưu lượng canary rời rạc (`0%..100%`) kèm cơ chế phát hiện đỉnh 5xx 8.5% tổng hợp kích hoạt tự động rollback.",
        "Mô hình hóa việc đánh giá feature flag tức thời trong bộ nhớ độc lập với quá trình khởi động lại pod.",
      ],
      limitations: [
        "Không tính toán các kiểm định ý nghĩa thống kê Mann-Whitney U qua các histogram độ trễ giữa canary và bản nền.",
        "Không mô phỏng hàm băm phiên dính (sticky session hashing) qua 10,000 user ID tổng hợp riêng lẻ.",
      ],
      disclaimer:
        "Mô hình phân phối lũy tiến phục vụ học tập; các pipeline canary production đòi hỏi ngưỡng mẫu tối thiểu và dọn dẹp kịp thời các flag lỗi thời.",
    },
    keyTakeaways: [
      "Canary Releases dịch chuyển dần lưu lượng qua các phiên bản binary bằng cổng rollback SLI tự động.",
      "Feature Flags tách rời việc triển khai code khỏi phát hành tính năng thông qua nhắm mục tiêu lúc runtime và kill-switch tức thời.",
      "Băm nhất quán user ID cho các đợt mở theo %, giữ cơ chế dự phòng SDK cục bộ và dọn dẹp nhanh các flag đã hết hạn.",
    ],
    references: {
      "ref-fowler-feature-toggles": {
        title: "Feature Toggles (aka Feature Flags)",
        note: "Phân loại các toggle Release, Experiment, Ops và Permission cùng các thực hành giữ vệ sinh flag.",
      },
      "ref-sre-canarying": {
        title: "The Site Reliability Workbook — Chapter 16: Canarying Releases",
        note: "Giải thích cách định cỡ canary lũy tiến, so sánh bản nền vs canary và các metric rollback tự động.",
      },
    },
  },
};
