import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_01_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 1. Client–Server Architecture
  // =========================================================================
  "t1-01-client-server-architecture": {
    title: "Kiến trúc Client–Server",
    subtitle:
      "Ranh giới request–response, concurrency của worker và Định luật Little dưới tải cao",
    summary:
      "Khám phá cách client khởi tạo request qua liên kết mạng tới một origin server có trạng thái gắn với SQL store, và quan sát cách worker pool giới hạn tách biệt thông lượng ổn định với sụp đổ hàng đợi và tăng vọt p95 latency.",
    learningObjectives: [
      "Truy vết ngân sách độ trễ đầu-cuối (end-to-end latency budget) của một request đồng bộ client–server–database qua các chặng mạng và giai đoạn xử lý trên server.",
      "Giải thích cách concurrency giới hạn của server tạo ra hàng đợi dạng M/M/c khi tốc độ request đến tiệm cận hoặc vượt quá năng lực phục vụ.",
      "Phân biệt giữa độ trễ trung bình và độ trễ đuôi (tail latency - p95) khi origin server bão hòa hoặc đánh rơi request.",
    ],
    theorySections: {
      "cs-separation-of-roles": {
        heading: "Vai trò bất đối xứng: Bên khởi tạo vs. Bộ điều phối dùng chung",
        summary:
          "Client khởi tạo các request ngắn hạn theo nhu cầu, còn server lắng nghe liên tục để điều phối tính toán và trạng thái bền vững.",
        body: "Trong mô hình client–server, trách nhiệm được phân tách qua ranh giới mạng. Client (trình duyệt, ứng dụng di động, công cụ CLI hoặc service gọi lên) đảm nhiệm phần hiển thị và tương tác người dùng, chỉ khởi tạo request khi cần. Server luôn gắn vào các cổng xác định (well-known ports), tiếp nhận kết nối đồng thời, thực thi xác thực và các bất biến nghiệp vụ, đồng thời điều phối quyền truy cập vào tầng lưu trữ bền vững như SQL database. Tách biệt client khỏi dữ liệu giúp bảo vệ tính toàn vẹn schema, ngăn lộ thông tin xác thực trực tiếp trên thiết bị không đáng tin cậy và cho phép nhiều client dùng chung một nguồn chân lý nhất quán.",
        keyPoints: [
          "Client mang tính tạm thời và không đáng tin cậy; server thực thi validation, authorization và rate limit.",
          "Mỗi chặng mạng (network hop) đều cộng thêm độ trễ lan truyền vật lý cùng thời gian serialization và xếp hàng trước khi công việc thực sự bắt đầu.",
          "Đặt origin server và SQL store gần nhau trên các liên kết độ trễ thấp (ví dụ 3 ms) giúp round-trip tới database rẻ hơn nhiều so với chặng từ client tới edge.",
        ],
      },
      "cs-concurrency-and-littles-law": {
        heading: "Worker Concurrency, Hàng đợi và Điểm bão hòa",
        summary:
          "Thông lượng bị chặn bởi số lượng worker đồng thời chia cho thời gian phục vụ trung bình; vượt ngưỡng này sẽ làm đầy hàng đợi và tăng vọt p95 latency.",
        body: "Một origin server đơn lẻ không có khả năng song song vô hạn. Nó xử lý request bằng một pool hữu hạn các worker thread, goroutine hoặc slot của event-loop (`maxConcurrency`) và đệm các đợt tăng tải đột biến trong hàng đợi có giới hạn (`maxQueueDepth`). Theo Định luật Little (L = λ × W), nếu một request chiếm một slot trên origin khoảng 35–40 ms tổng cộng (tính toán ở origin cộng thời gian chờ SQL phía sau), thì một pool 4 worker đồng thời đạt trần ở mức ~100–115 RPS. Đẩy tốc độ request đến vượt quá năng lực này sẽ khiến hàng đợi chờ đầy rất nhanh: p95 latency tăng dựng đứng ngay cả trước khi xuất hiện lỗi, và khi `maxQueueDepth` cạn kiệt, các request mới sẽ thất bại ngay lập tức với HTTP 503 / tràn hàng đợi.",
        keyPoints: [
          "RPS bền vững tối đa ≈ Concurrency / Thời gian phục vụ trung bình (bao gồm cả thời gian chờ DB phía sau).",
          "Độ trễ hàng đợi mang tính phi tuyến: mức sử dụng (utilization) trên ~75–80% kéo theo độ trễ đuôi tăng vọt.",
          "Hàng đợi có giới hạn bảo vệ bộ nhớ server khỏi sập do OOM bằng cách xả tải dư thừa sớm (fail-fast) thay vì đệm vô hạn.",
        ],
      },
      "cs-timeouts-and-failure-domains": {
        heading: "Timeout và Ranh giới lỗi lan truyền (Cascading Failure)",
        summary:
          "Nếu thiếu timeout chặt và hàng đợi có giới hạn, một database chậm hoặc sập sẽ giam chặt các origin worker và làm tất cả client bị treo.",
        body: "Khi origin server gọi đồng bộ xuống SQL store phía sau, origin worker bị chặn (blocked) cho tới khi database phản hồi hoặc hết timeout. Nếu database bị treo hoặc sập trong khi timeout của client vẫn quá lớn (ví dụ 1200 ms), mọi request đi vào đều chiếm giữ một slot concurrency của origin chỉ để chờ một thành phần đã chết. Kiến trúc lành mạnh kết hợp worker pool có giới hạn với request timeout tường minh, health probe và phản hồi lỗi êm dịu để cô lập sự cố cục bộ.",
        keyPoints: [
          "Sự cố nghẽn ở tầng dưới sẽ lan ngược lên tầng trên mỗi khi thread gọi bị chặn đồng bộ mà không có timeout ngắn.",
          "Thử nghiệm đánh sập node giúp kiểm chứng xem client nhận được lỗi 5xx nhanh chóng hay phải treo chờ đến lúc hết client timeout.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "p95 <= 90ms",
    },
    guidedSteps: {
      "cs-step-1": {
        title: "Quan sát trạng thái ổn định cơ bản ở 80 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 80 RPS với pool concurrency = 4 và quan sát luồng request từ Browser Client -> Origin Server -> SQL Store.",
        recommendedAction:
          "Để ít nhất 20 request hoàn tất ở 80 RPS rồi kiểm tra p95 latency và độ sâu hàng đợi.",
        observationPrompt:
          "Lưu ý rằng p95 latency giữ ở mức thấp hơn nhiều so với 90 ms và tỷ lệ lỗi gần 0% vì tốc độ đến nằm dưới trần bão hòa của 4 worker.",
      },
      "cs-step-2": {
        title: "Kích hoạt bão hòa hàng đợi ở 220 RPS",
        instruction:
          "Chọn mức 220 RPS trong khi giữ Origin Server pool concurrency ở 4, rồi quan sát hàng đợi tích tụ và request bị đánh rơi.",
        recommendedAction:
          "Chuyển RPS sang 220 và theo dõi độ sâu hàng đợi của Origin Server cùng tỷ lệ lỗi tăng lên.",
        observationPrompt:
          "Xem Định luật Little tác động thế nào: thời gian phục vụ ~40 ms trên 4 worker không thể gánh nổi 220 RPS, dẫn tới tràn hàng đợi và p95 tăng vọt.",
      },
      "cs-step-3": {
        title: "Khôi phục SLA bằng cách chỉnh Worker Concurrency",
        instruction:
          "Tăng pool concurrency (hoặc giảm RPS) cho tới khi origin server hấp thụ được lưu lượng mà không làm tràn hàng đợi có giới hạn.",
        recommendedAction:
          "Điều chỉnh concurrency / RPS và xác nhận p95 <= 90 ms với tỷ lệ lỗi <= 2%.",
        observationPrompt:
          "So sánh độ sâu hàng đợi trước và sau khi tinh chỉnh: khớp concurrency với năng lực SQL phía sau giúp ổn định độ trễ đuôi.",
      },
    },
    experiments: {
      "cs-exp-overload": {
        title: "Điểm gãy quá tải & Tràn hàng đợi",
        hypothesis:
          "Tăng tốc độ đến từ 80 RPS lên 220 RPS với pool cố định 4 worker sẽ vượt năng lực phục vụ, lấp đầy hàng đợi 16 slot và đẩy tỷ lệ lỗi lên trên 20%.",
        controlsToAdjust: ["Mức RPS -> 220", "Pool Concurrency -> 4"],
        expectedObservation:
          "Mức sử dụng Origin Server chạm gần 100%, độ sâu hàng đợi chạm trần 16, p95 latency tăng dựng đứng và các request dư bị từ chối.",
        takeaway:
          "Độ trễ suy giảm phi tuyến trước khi lỗi xuất hiện; hàng đợi có giới hạn đánh đổi việc từ chối nhanh có kiểm soát để bảo toàn bộ nhớ.",
      },
      "cs-exp-node-crash": {
        title: "Phạm vi ảnh hưởng khi sập một node đơn lẻ",
        hypothesis:
          "Đánh sập Origin Server hoặc SQL Store trong topology đơn bản thể sẽ lập tức đẩy tỷ lệ lỗi tiến về 100%.",
        controlsToAdjust: [
          "Công tắc Node Crash trên app-origin hoặc db-local",
          "RPS -> 80",
        ],
        expectedObservation:
          "Mọi request đang xử lý và mới đến đều thất bại cho đến khi node sập phục hồi vì không có bản sao dự phòng hay đường failover.",
        takeaway:
          "Kiến trúc client–server cơ bản hoàn toàn không có khả năng chịu lỗi; Track 02 sẽ giải quyết vấn đề này bằng mở rộng ngang phi trạng thái (stateless horizontal scaling) và load balancing.",
      },
    },
    challenge: {
      title: "Giữ p95 <= 90 ms dưới lưu lượng duy trì",
      prompt:
        "Cấu hình topology client–server sao cho ít nhất 20 request hoàn tất với p95 latency <= 90 ms và tỷ lệ lỗi <= 2% (0.02).",
      hints: [
        "Ở 80 RPS với các node khỏe mạnh và worker concurrency đủ lớn, thời gian chờ hàng đợi sẽ rất nhỏ.",
        "Nếu thử nghiệm RPS cao (ví dụ 220 RPS), hãy tăng pool concurrency lên—hoặc kiểm tra xem SQL Store (4 slot) có trở thành nút cổ chai tiếp theo hay không!",
      ],
      successMessage:
        "Đạt SLA! Bạn đã cân bằng được tốc độ request đến và worker concurrency để request đi qua cả origin server lẫn SQL store trong ngưỡng 90 ms p95.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Browser Client",
        role: "Sinh request người dùng giả lập theo mức RPS đã cấu hình và áp dụng request timeout 1200 ms.",
        healthyBehavior:
          "Gửi request đều đặn và nhận phản hồi 200 OK trong khoảng 45–80 ms đầu-cuối.",
        failureMode:
          "Gặp lỗi từ chối HTTP 503 khi hàng đợi của origin bị tràn, hoặc lỗi timeout nếu các node phía sau treo quá 1200 ms.",
        tuningTip:
          "Trên client thực tế, hãy kết hợp timeout ngắn cho từng lần thử với cơ chế retry có jitter chỉ dành cho các thao tác idempotent.",
      },
      "app-origin": {
        label: "Origin Server",
        role: "Tiếp nhận request từ client, chạy logic ứng dụng ~18 ms và điều phối truy vấn đồng bộ tới SQL Store.",
        healthyBehavior:
          "Duy trì concurrency hoạt động dưới ngưỡng pool với độ sâu hàng đợi gần bằng 0.",
        failureMode:
          "Bão hòa khi RPS vượt quá (concurrency / tổng thời gian phục vụ), làm đầy hàng đợi 16 slot và đánh rơi request tràn.",
        tuningTip:
          "Định cỡ worker concurrency cẩn thận: quá nhỏ sẽ lãng phí CPU; lớn hơn nhiều so với pool của DB chỉ đẩy hàng đợi dồn sang database.",
      },
      "db-local": {
        label: "SQL Store",
        role: "Tầng lưu trữ dữ liệu bền vững đầu cuối thực thi truy vấn với thời gian phục vụ trung bình ~14 ms và giới hạn thực thi 4 slot.",
        healthyBehavior:
          "Hoàn tất truy vấn ổn định mà không tạo hàng đợi chờ sâu.",
        failureMode:
          "Trở thành nút cổ chai toàn hệ thống nếu concurrency của app được tăng cao hơn nhiều so với DB, hoặc gây sập toàn bộ dịch vụ nếu bị crash.",
        tuningTip:
          "Bảo vệ database bằng connection pooling, truy vấn có index và caching trước khi tăng mù quáng số lượng app worker.",
      },
    },
    quiz: {
      "cs-q1": {
        conceptTag: "Định luật Little",
        question:
          "Một origin server có 4 slot worker đồng thời, và mỗi request mất trung bình 40 ms đầu-cuối (bao gồm cả thời gian chờ SQL store). Thông lượng bền vững tối đa của nó xấp xỉ bao nhiêu?",
        options: {
          a: {
            text: "40 request mỗi giây",
            whyWrong:
              "40 RPS tương ứng với ~1.6 slot đồng thời trung bình (40 × 0.04s), bỏ phí phần lớn pool 4 worker.",
          },
          b: {
            text: "100 request mỗi giây",
          },
          c: {
            text: "160 request mỗi giây",
            whyWrong:
              "4 worker × 40 ms không phải 160 RPS; thông lượng bằng Concurrency / ServiceTime (4 / 0.04s = 100 RPS), không phải Concurrency × ServiceTimeMs.",
          },
          d: {
            text: "400 request mỗi giây",
            whyWrong:
              "400 RPS sẽ đòi hỏi 16 worker đồng thời (400 × 0.04s = 16) ở mức thời gian phục vụ 40 ms.",
          },
        },
        explanation:
          "Theo Định luật Little (L = λ × W), với L = 4 worker bận và W = 0.040 giây mỗi request, tốc độ đến tối đa λ = L / W = 4 / 0.040 = 100 RPS. Vượt quá 100 RPS sẽ đẩy request vào hàng đợi.",
      },
      "cs-q2": {
        conceptTag: "Tail Latency",
        question:
          "Vì sao p95 latency tăng vọt mạnh mẽ trước khi tỷ lệ lỗi bắt đầu leo thang khi lưu lượng tiến gần ngưỡng bão hòa của server?",
        options: {
          a: {
            text: "Request phải chờ trong hàng đợi FIFO có giới hạn khi các worker slot đều bận, cộng thêm độ trễ xếp hàng trước khi lỗi kích hoạt do đầy hàng đợi.",
          },
          b: {
            text: "Tốc độ ánh sáng trong cáp quang chậm lại tỷ lệ thuận với RPS.",
            whyWrong:
              "Tốc độ lan truyền vật lý trong cáp quang (~200 km/ms) là hằng số và độc lập với tốc độ request của ứng dụng.",
          },
          c: {
            text: "Client tự động chuyển từ TCP sang UDP khi p95 vượt quá 50 ms.",
            whyWrong:
              "HTTP client không tùy tiện chuyển sang raw UDP giữa phiên chỉ dựa trên ngưỡng độ trễ.",
          },
          d: {
            text: "Database tự động tăng gấp ba kích thước đĩa ở mức 80% utilization.",
            whyWrong:
              "Dung lượng ổ đĩa lưu trữ không thay đổi động theo tốc độ request và không giải thích được độ trễ hàng đợi.",
          },
        },
        explanation:
          "Khi mức sử dụng tiến sát 100%, biến thiên của tốc độ đến và thời gian phục vụ sẽ sinh ra hàng đợi. Request nằm chờ trong `maxQueueDepth` (thổi phồng p95 latency) cho tới khi hàng đợi đầy hẳn và lỗi tràn bắt đầu.",
      },
      "cs-q3": {
        conceptTag: "Backpressure",
        question:
          "Mục đích kỹ thuật chính của việc thiết lập `maxQueueDepth` hữu hạn trên một origin server thay vì cho phép hàng đợi request không giới hạn là gì?",
        options: {
          a: {
            text: "Để làm cho các bản ghi DNS hết hạn nhanh hơn trong các đợt tăng tải.",
            whyWrong:
              "Độ sâu hàng đợi accept/worker của server không ảnh hưởng tới việc cache DNS TTL ở client hay resolver.",
          },
          b: {
            text: "Để chặn trần mức sử dụng bộ nhớ và fail fast thay vì lãng phí tài nguyên xử lý những request kiểu gì cũng quá hạn client timeout.",
          },
          c: {
            text: "Để đảm bảo không bao giờ mất gói tin bên trong kernel của hệ điều hành.",
            whyWrong:
              "Hàng đợi ứng dụng có giới hạn chủ động xả bớt tải dư (đánh rơi/503) chứ không đảm bảo zero loss.",
          },
          d: {
            text: "Để mã hóa payload HTTP mà không cần chứng chỉ TLS.",
            whyWrong:
              "Giới hạn hàng đợi quản lý concurrency và bộ nhớ, không liên quan đến mật mã tầng truyền tải.",
          },
        },
        explanation:
          "Hàng đợi không giới hạn gây phình heap mất kiểm soát (sập OOM) và làm việc vô ích: đến lúc một request xếp hàng quá sâu được phục vụ thì client thường đã timeout và ngắt kết nối từ lâu.",
      },
      "cs-q4": {
        conceptTag: "Dịch chuyển nút cổ chai",
        question:
          "Giả sử bạn tăng worker concurrency của Origin Server từ 4 lên 32, trong khi SQL Store phía sau vẫn bị giới hạn ở 4 slot đồng thời. Điều gì xảy ra ở mức 220 RPS?",
        options: {
          a: {
            text: "Thông lượng hệ thống nhảy vọt gấp 8 lần lên 800 RPS vì origin server có 32 worker.",
            whyWrong:
              "Mỗi request vẫn phụ thuộc vào SQL Store, nơi giới hạn 4 slot concurrency chặn tổng thông lượng.",
          },
          b: {
            text: "Nút cổ chai dịch chuyển xuống tầng dưới: các origin worker giữ request mở trong khi việc xếp hàng và đánh rơi xảy ra tại SQL Store.",
          },
          c: {
            text: "SQL Store tự động tắt các giao dịch ACID để theo kịp origin.",
            whyWrong:
              "Database không tự động vô hiệu hóa đảm bảo ACID dưới áp lực concurrency.",
          },
          d: {
            text: "Độ trễ lan truyền mạng giảm xuống 0 ms.",
            whyWrong:
              "Kích thước worker pool không làm thay đổi khoảng cách mạng vật lý hay độ trễ lan truyền.",
          },
        },
        explanation:
          "Mở rộng tầng trên mà không mở rộng nút cổ chai đồng bộ ở tầng dưới chỉ đơn giản là đẩy hàng đợi từ app server xuống database—thường còn làm tranh chấp tài nguyên nặng nề hơn.",
      },
      "cs-q5": {
        conceptTag: "Khả năng chịu lỗi",
        question:
          "Trong kiến trúc cơ bản một origin và một database, điều gì xảy ra với độ sẵn sàng (availability) nếu tiến trình Origin Server bị crash?",
        options: {
          a: {
            text: "Browser Client truy vấn trực tiếp SQL Store qua HTTPS công khai.",
            whyWrong:
              "Client không bao giờ được kết nối trực tiếp tới database nội bộ riêng tư, và cũng không nắm thông tin đăng nhập hay schema DB.",
          },
          b: {
            text: "Độ sẵn sàng giảm xuống 0% (tỷ lệ lỗi 100%) vì origin là điểm lỗi đơn lẻ (single point of failure).",
          },
          c: {
            text: "Độ trễ được cải thiện vì bỏ qua được một chặng mạng.",
            whyWrong:
              "Một origin đã sập không thể trả phản hồi; mọi request đều thất bại hoặc timeout.",
          },
          d: {
            text: "SQL Store tự động thăng cấp để phục vụ HTML và JSON API.",
            whyWrong:
              "Database quan hệ lưu trữ và truy vấn dữ liệu; nó không thay thế cho application server phi trạng thái.",
          },
        },
        explanation:
          "Nếu không có các bản sao dự phòng và Load Balancer thực hiện health check, một origin server duy nhất bị crash sẽ kéo sập toàn bộ dịch vụ.",
      },
    },
    realWorldUseCases: [
      {
        system: "SaaS Monolith giai đoạn đầu (ví dụ Basecamp / Rails + PostgreSQL)",
        scenario:
          "Một web application server đơn xử lý request từ trình duyệt, kiểm tra session và truy vấn SQL giao dịch cho hàng nghìn người dùng hoạt động hằng ngày.",
        whyItFits:
          "Gọn nhẹ về mặt vận hành với chi phí điều phối phân tán bằng 0 khi lưu lượng vẫn nằm dưới trần concurrency của một node đơn.",
      },
      {
        system: "API Quản trị & Backoffice nội bộ",
        scenario:
          "Nhân viên công ty truy vấn dịch vụ REST nội bộ gắn với database sổ cái quan hệ có các quy tắc phân quyền nghiêm ngặt.",
        whyItFits:
          "Mức RPS thấp đến trung bình dễ dự đoán nằm gọn trong một worker pool giới hạn và một SQL store đơn trước khi cần mở rộng đa vùng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Độ phức tạp vận hành tối thiểu: dễ triển khai, truy vết và debug ở môi trường local hoặc production.",
        "Thẩm quyền dữ liệu tập trung đảm bảo client không bao giờ giữ thông tin đăng nhập DB thô hay vượt qua quy tắc nghiệp vụ.",
      ],
      cons: [
        "Điểm lỗi đơn lẻ (single point of failure): sập origin hoặc database đều gây gián đoạn 100% ngay lập tức.",
        "Trần thông lượng cứng bị quyết định bởi CPU của một node đơn, worker concurrency và I/O của database.",
      ],
      useWhen:
        "Xây dựng MVP sản phẩm ban đầu, công cụ nội bộ, hoặc workload lưu lượng thấp đến trung bình nơi sự đơn giản và tốc độ lặp quan trọng hơn dự phòng high-availability.",
      avoidWhen:
        "Phục vụ lưu lượng production hướng người dùng đòi hỏi triển khai zero-downtime, khả năng failover hoặc thông lượng vượt quá năng lực concurrency của một máy chủ.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Thời gian phục vụ của Origin và SQL tuân theo phân phối chuẩn bị chặn (bounded normal distribution) với độ trễ biên mạng cố định (6 ms client-tới-origin, 3 ms origin-tới-DB).",
        "Mọi request đi vào đều chạm database đồng bộ mà không có CDN hay cache bộ nhớ đệm ở giữa.",
      ],
      limitations: [
        "Không mô phỏng TCP listen backlog của OS (`somaxconn`), tạm dừng garbage-collection (GC), hay chi phí context-switch CPU ở số lượng thread cực lớn.",
        "Giả định tốc độ đến kiểu Poisson/chu kỳ đều đặn thay vì các đợt bùng nổ lưu lượng heavy-tailed theo giờ trong ngày.",
      ],
      disclaimer:
        "Mô hình hàng đợi sự kiện rời rạc được đơn giản hóa nhằm cô lập cơ chế Định luật Little và backpressure; định cỡ production thực tế còn phải tính đến bộ nhớ, GC và tranh chấp khóa (lock contention) trên DB.",
    },
    references: {
      "ref-ddia-ch1": {
        title:
          "Designing Data-Intensive Applications — Chương 1: Reliable, Scalable, and Maintainable Applications",
        note: "Tài liệu kinh điển phân tích các phân vị độ trễ đuôi (p95/p99), khuếch đại hàng đợi và các tham số tải.",
      },
      "ref-rfc9110-arch": {
        title: "RFC 9110: HTTP Semantics (Kiến trúc Client–Server & Intermediaries)",
        note: "Định nghĩa vai trò nền tảng request–response giữa client–server và các mã trạng thái như 503 Service Unavailable.",
      },
    },
  },

  // =========================================================================
  // 2. DNS Resolution
  // =========================================================================
  "t1-02-dns-resolution": {
    title: "Phân giải tên miền DNS",
    subtitle:
      "Recursive resolver, chuyển tiếp phân cấp, cơ chế cache TTL và độ trễ retry trên UDP",
    summary:
      "Theo dõi hành trình tra cứu tên miền từ stub resolver của client qua tầng cache đệ quy, root nameserver, TLD server và authoritative nameserver—và xem vì sao DNS TTL caching cắt giảm mạnh độ trễ khởi tạo.",
    learningObjectives: [
      "Truy vết chuỗi ủy quyền phân cấp: Stub Resolver -> Recursive Resolver -> Root (.) -> TLD (.dev) -> Authoritative Nameserver.",
      "Định lượng sự chênh lệch độ trễ giữa một lần dò tuần tự lạnh (~80+ ms) và một lần trúng cache đệ quy ấm (~6 ms).",
      "Đánh giá đánh đổi vận hành giữa DNS TTL dài (giảm tải và độ trễ) và TTL ngắn (failover và điều hướng lưu lượng nhanh hơn).",
    ],
    theorySections: {
      "dns-hierarchy-delegation": {
        heading: "Ủy quyền phân cấp thay cho một danh bạ tập trung",
        summary:
          "DNS mở rộng quy mô toàn cầu bằng cách ủy quyền từ Root server xuống các vùng TLD và Authoritative.",
        body: "Không một server đơn lẻ nào có thể lưu trữ hay phục vụ mọi hostname trên internet. Thay vào đó, DNS dùng một cây phân tán bắt gốc tại `.` (13 cụm root server logic, mỗi cụm được nhân bản toàn cầu qua Anycast). Khi trình duyệt hỏi `api.systemverse.dev` và recursive resolver (như DNS của nhà mạng, `1.1.1.1`, hoặc `8.8.8.8`) đang bị cold cache, resolver sẽ thực hiện một vòng dò tuần tự (iterative walk): đầu tiên hỏi một Root server để lấy bản ghi chuyển tiếp cho `.dev`, tiếp theo hỏi `.dev` TLD server để lấy bản ghi NS của `systemverse.dev`, và cuối cùng truy vấn authoritative nameserver của `systemverse.dev` để nhận địa chỉ IP `A` hoặc `AAAA`.",
        keyPoints: [
          "Client chỉ gửi một truy vấn đệ quy (recursive query) tới Recursive Resolver cục bộ/được cấu hình, và resolver này thực hiện các bước nhảy tuần tự thay cho client.",
          "Root và TLD server thường trả về bản ghi chuyển tiếp (referral gồm NS + glue records), chứ không phải câu trả lời A/AAAA cuối cùng của ứng dụng.",
          "Truy vấn DNS chuẩn chạy qua UDP port 53 phi kết nối để tránh chi phí bắt tay TCP cho mỗi lần tra cứu (và chuyển sang TCP hoặc DoH/DoT khi phản hồi vượt giới hạn hoặc cần mã hóa).",
        ],
      },
      "dns-caching-and-ttl": {
        heading: "Cache đệ quy, TTL và Mất gói tin UDP",
        summary:
          "Mỗi bản ghi DNS mang một giá trị Time-to-Live (TTL) quy định thời gian resolver được phép phục vụ kết quả cache mà không cần hỏi ngược lên tầng trên.",
        body: "Thực hiện 4 vòng round-trip (Client -> Recursive -> Root -> TLD -> Authoritative) cho mọi HTTP request sẽ cộng thêm hàng chục mili-giây độ trễ khởi tạo và đánh sập hạ tầng root/TLD. Cơ chế DNS caching giải quyết việc này: OS stub cache, cache DNS của trình duyệt và recursive resolver dùng chung lưu lại IP đã phân giải trong `TTL` giây (ví dụ 300s). Các client tiếp theo trúng cache đệ quy ấm chỉ trong một RTT cục bộ (~6 ms). Ngược lại, trong một lần cold miss qua UDP, chỉ cần rớt một datagram cũng buộc phải chờ retransmission timeout—cho thấy vì sao tỷ lệ cache hit cao cực kỳ sống còn đối với độ trễ đuôi ổn định.",
        keyPoints: [
          "Trúng cache đệ quy ấm biến một hành trình 4 chặng ~80 ms thành một lần tra cứu cục bộ ~6 ms.",
          "TTL ngắn (30–60 s) giúp chuyển đổi blue/green hoặc failover vùng nhanh chóng, trong khi TTL dài (3600+ s) tối đa hóa cache hit.",
          "Một số client hoặc resolver đôi khi phớt lờ TTL quá thấp hoặc ghim kết nối qua HTTP Keep-Alive, làm chậm quá trình lan truyền failover.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Truy vấn Client Stub",
        "Chuyển tiếp từ Root",
        "Chuyển tiếp từ TLD",
        "Phản hồi Authoritative",
      ],
      challengeTargetSummary:
        "Bật Recursive Cache Hit và bước tới kết quả IP đã phân giải",
    },
    guidedSteps: {
      "dns-step-1": {
        title: "Truy vết một vòng dò DNS tuần tự lạnh (Cold Walk)",
        instruction:
          "Giữ Recursive Cache ở trạng thái MISS (Cold) và bước qua từng mốc thời gian từ Bước 1 tới Authoritative Answer cuối cùng.",
        recommendedAction:
          "Nhấn Next Step liên tiếp cho đến khi IP đã phân giải trả về client.",
        observationPrompt:
          "Đếm số vòng round-trip mạng: Recursive -> Root -> TLD -> Authoritative cộng thêm ~80 ms ngay cả trước khi socket TCP kịp mở.",
      },
      "dns-step-2": {
        title: "Chèn lỗi mất gói UDP khi tra cứu lạnh",
        instruction:
          "Trong khi Recursive Cache đang ở MISS (Cold), bật UDP Packet Drop: ON và quan sát bước thử lại (retry).",
        recommendedAction:
          "Bật UDP Packet Drop ON và bước qua toàn bộ quá trình tra cứu.",
        observationPrompt:
          "Vì DNS truyền thống dùng UDP không lưu trạng thái kết nối, một truy vấn bị rớt sẽ chịu phạt thời gian chờ retry trước khi nhận được câu trả lời.",
      },
      "dns-step-3": {
        title: "Chuyển sang trạng thái trúng cache đệ quy ấm",
        instruction:
          "Chuyển Recursive Cache sang HIT (Warm) và bước tới kết quả phân giải.",
        recommendedAction:
          "Bật Recursive Cache: HIT (Warm) và đi tới bước cuối cùng.",
        observationPrompt:
          "Quan sát các chặng Root, TLD và Authoritative biến mất hoàn toàn—kéo thời gian phân giải xuống còn một chặng duy nhất ~6 ms.",
      },
    },
    experiments: {
      "dns-exp-cold-vs-warm": {
        title: "Dò tuần tự lạnh vs. Trúng cache ấm",
        hypothesis:
          "Bật cache của recursive resolver sẽ loại bỏ toàn bộ 3 lần chuyển tiếp lên tầng trên và cắt giảm tổng độ trễ phân giải xuống khoảng một bậc độ lớn.",
        controlsToAdjust: ["Recursive Cache: MISS -> HIT"],
        expectedObservation:
          "Tổng thời gian phân giải giảm từ ~80 ms (4 chặng) xuống ~6 ms (1 chặng từ cache) trong khi vẫn trả về cùng IP và TTL 300s.",
        takeaway:
          "Phần lớn các lần tra cứu DNS thực tế thành công chỉ trong vài mili-giây hoàn toàn nhờ các recursive resolver dùng chung cache sẵn bản ghi NS và A/AAAA.",
      },
      "dns-exp-udp-drop": {
        title: "Cold Miss dưới tác động mất gói UDP",
        hypothesis:
          "Đánh rơi một gói DNS UDP trong quá trình tra cứu chưa có cache sẽ chèn thêm một gai độ trễ do timeout-và-retry vào tổng thời gian phân giải.",
        controlsToAdjust: ["Recursive Cache: MISS", "UDP Packet Drop: ON"],
        expectedObservation:
          "Một chặng retry bổ sung xuất hiện với trạng thái error/retry, làm tổng thời gian phân giải tích lũy tăng lên đáng kể.",
        takeaway:
          "DNS qua UDP đánh đổi chi phí bắt tay để lấy truy vấn một gói tin cực nhanh, dựa vào timeout của resolver và nameserver dự phòng để đảm bảo độ bền.",
      },
    },
    challenge: {
      title: "Phân giải qua Recursive Cache ấm",
      prompt:
        "Cấu hình trình khám phá DNS ở trạng thái Recursive Cache Hit ấm và bước hết lộ trình tới câu trả lời IP đã phân giải.",
      hints: [
        "Nhấn nút điều khiển 'Recursive Cache' để hiển thị 'HIT (Warm)'.",
        "Đi tới bước cuối cùng trên timeline để kiểm tra phản hồi cache dưới 10 ms.",
      ],
      successMessage:
        "Phân giải trong một chặng! Cache đệ quy ấm đã bỏ qua gọn gàng các vòng round-trip tới Root, TLD và Authoritative.",
    },
    nodeExplanations: {
      "stub-resolver": {
        label: "Client Stub Resolver",
        role: "Thư viện DNS cấp OS (`getaddrinfo`) kiểm tra host cache cục bộ và gửi truy vấn đệ quy tới resolver được cấu hình.",
        healthyBehavior:
          "Nhận được địa chỉ IP A/AAAA từ cache hoặc phân giải mới trong vài mili-giây và bàn giao cho socket TCP/QUIC.",
        failureMode:
          "Chặn quá trình thiết lập kết nối của ứng dụng khi resolver không liên lạc được hoặc bị cấu hình sai (`/etc/resolv.conf`).",
        tuningTip:
          "Chạy một DNS cache cục bộ trên node (ví dụ `systemd-resolved` hoặc `nodelocaldns` trong Kubernetes) để tránh làm bão hòa VPC resolver phía trên.",
      },
      "recursive-resolver": {
        label: "Recursive Resolver",
        role: "Lưu cache bản ghi theo TTL của chúng và thực hiện các vòng dò tuần tự Root -> TLD -> Authoritative khi bị cache miss.",
        healthyBehavior:
          "Phục vụ >90% lượt tra cứu tên miền phổ biến trực tiếp từ RAM cache trong <10 ms.",
        failureMode:
          "Bão cold cache hoặc mất gói UDP ở tầng trên buộc phải lặp lại nhiều vòng dò tuần tự và retry sau timeout.",
        tuningTip:
          "Dùng kỹ thuật prefetching (làm mới các key phổ biến ngay trước khi hết TTL) để che chắn người dùng khỏi các đợt tăng độ trễ do cold miss.",
      },
      "authoritative-ns": {
        label: "Authoritative Nameserver",
        role: "Nắm giữ zone file chuẩn mực cho `systemverse.dev` và trả về các bản ghi A/AAAA/CNAME xác định kèm TTL.",
        healthyBehavior:
          "Phản hồi nhanh từ các điểm PoP Anycast ở biên với IP đích chính xác và định tuyến có kiểm tra sức khỏe.",
        failureMode:
          "Đặt TTL quá thấp (ví dụ 5s) sẽ làm ngập authoritative server; đặt TTL quá cao (ví dụ 24h) sẽ làm chậm việc chuyển đổi IP khẩn cấp.",
        tuningTip:
          "Giữ TTL của các bản ghi dịch vụ quan trọng ở mức 60–300s và triển khai authoritative DNS đa nhà cung cấp để dự phòng.",
      },
    },
    quiz: {
      "dns-q1": {
        conceptTag: "Phân cấp DNS",
        question:
          "Trong một lần tra cứu hoàn toàn lạnh cho `api.systemverse.dev`, server nào cung cấp cho recursive resolver địa chỉ IP cuối cùng của API?",
        options: {
          a: {
            text: "Root (.) nameserver",
            whyWrong:
              "Root server chỉ biết TLD nameserver nào quản lý `.dev`; chúng không lưu bản ghi A của từng tên miền riêng lẻ.",
          },
          b: {
            text: "`.dev` TLD nameserver",
            whyWrong:
              "TLD server ủy quyền tới bản ghi NS authoritative của `systemverse.dev`; chúng không lưu bản ghi A/AAAA của `api.systemverse.dev`.",
          },
          c: {
            text: "Authoritative nameserver của `systemverse.dev`",
          },
          d: {
            text: "HTTP reverse proxy của client",
            whyWrong:
              "HTTP reverse proxy nằm tại địa chỉ IP đã phân giải và chỉ được liên hệ sau khi DNS hoàn tất.",
          },
        },
        explanation:
          "Root chuyển tiếp resolver tới `.dev` TLD server, TLD chuyển tiếp tới authoritative nameserver của `systemverse.dev`, và authoritative nameserver trả về bản ghi IP thực tế.",
      },
      "dns-q2": {
        conceptTag: "DNS TTL",
        question:
          "Bạn cần di chuyển `api.example.com` từ IP `203.0.113.10` sang `198.51.100.20` với downtime tối thiểu, và DNS TTL hiện tại là 86,400 giây (24 giờ). Bạn nên làm gì trước tiên?",
        options: {
          a: {
            text: "Đổi IP ngay lập tức và tắt server cũ.",
            whyWrong:
              "Các resolver đang cache TTL 24 giờ sẽ tiếp tục gửi lưu lượng vào IP cũ đã chết trong suốt tối đa 24 giờ.",
          },
          b: {
            text: "Hạ TTL xuống 60 giây trước thời điểm chuyển đổi ít nhất 24 giờ, đợi cache cũ hết hạn hết rồi mới đổi IP.",
          },
          c: {
            text: "Chuyển bản ghi DNS từ UDP sang WebSocket.",
            whyWrong:
              "DNS không hoạt động trên WebSocket, và giao thức truyền tải cũng không xóa được các TTL đang được cache.",
          },
          d: {
            text: "Tăng TTL lên 172,800 giây để các resolver làm mới nhanh hơn.",
            whyWrong:
              "Tăng TTL chỉ khiến các resolver lưu cache IP cũ lâu hơn nữa.",
          },
        },
        explanation:
          "Vì các resolver hiện tại tuân thủ TTL 24h cũ cho đến khi hết hạn, việc hạ TTL trước (tối thiểu bằng khoảng thời gian TTL cũ) đảm bảo các cache sẽ nhận TTL ngắn trước khi bạn thay đổi IP.",
      },
      "dns-q3": {
        conceptTag: "Đệ quy vs. Tuần tự",
        question:
          "Sự khác biệt cốt lõi giữa truy vấn mà OS stub của trình duyệt gửi đi và các truy vấn mà recursive resolver gửi tới Root/TLD server là gì?",
        options: {
          a: {
            text: "Stub gửi truy vấn đệ quy (recursive) kỳ vọng nhận câu trả lời cuối cùng; resolver thực thi các truy vấn tuần tự (iterative) đi theo các chuyển tiếp.",
          },
          b: {
            text: "Stub truy vấn thẳng Root, trong khi recursive resolver chỉ kiểm tra `/etc/hosts`.",
            whyWrong:
              "OS stub resolver ủy thác việc phân giải cho recursive resolver chứ không tự đi dò Root/TLD server.",
          },
          c: {
            text: "Truy vấn đệ quy luôn dùng TLS 1.3; truy vấn tuần tự luôn dùng ICMP.",
            whyWrong:
              "Truy vấn DNS tuần tự tới Root/TLD chủ yếu dùng UDP/TCP port 53, không phải ICMP.",
          },
          d: {
            text: "Không có gì khác; Root server thực hiện phân giải đệ quy cho mọi laptop người dùng cuối.",
            whyWrong:
              "Root server không bao giờ thực hiện tra cứu đệ quy cho client—làm vậy sẽ đánh sập hạ tầng root toàn cầu.",
          },
        },
        explanation:
          "Stub resolver đẩy phần dò nhiều chặng bằng cách nhờ một recursive resolver trả về kết quả cuối cùng. Sau đó recursive resolver tự đi qua Root, TLD và Authoritative một cách tuần tự.",
      },
      "dns-q4": {
        conceptTag: "Truyền tải DNS",
        question:
          "Vì sao DNS cổ điển mặc định dùng UDP port 53 thay vì mở một kết nối TCP cho mỗi lần tra cứu?",
        options: {
          a: {
            text: "UDP không thể mang địa chỉ IPv4.",
            whyWrong:
              "Cả TCP và UDP đều chạy trên IPv4 và IPv6 và có thể mang bất kỳ payload bản ghi DNS nào.",
          },
          b: {
            text: "Truy vấn và phản hồi DNS thông thường nằm gọn trong một gói tin đơn, nên UDP tránh được chi phí RTT bắt tay 3 bước của TCP.",
          },
          c: {
            text: "UDP tự động mã hóa payload DNS mà không cần TLS.",
            whyWrong:
              "DNS chuẩn qua UDP port 53 là văn bản rõ (plaintext); mã hóa cần dùng DoT (TLS) hoặc DoH (HTTPS).",
          },
          d: {
            text: "TCP không hỗ trợ port 53.",
            whyWrong:
              "DNS thực tế có dùng TCP port 53 cho phản hồi kích thước lớn (cờ cắt ngắn TC), chuyển zone (AXFR) và cơ chế dự phòng.",
          },
        },
        explanation:
          "Vì một truy vấn và phản hồi DNS thường vừa khít trong một datagram, UDP hoàn tất trong 1 RTT thay vì phải trả thêm 1 RTT bắt tay TCP trước—dù DNS vẫn chuyển sang TCP khi phản hồi bị cắt ngắn hoặc khi dùng DoT/DoH.",
      },
      "dns-q5": {
        conceptTag: "Hiệu quả Cache DNS",
        question:
          "Nếu một recursive resolver phổ biến (`1.1.1.1`) cache `api.systemverse.dev` với TTL 300s, thì 10,000 client dùng chung resolver đó tác động thế nào tới authoritative nameserver?",
        options: {
          a: {
            text: "Authoritative nameserver nhận 10,000 truy vấn mỗi giây.",
            whyWrong:
              "Các lần trúng cache tại recursive resolver hấp thụ request của client mà không chuyển tiếp lên tầng trên.",
          },
          b: {
            text: "Authoritative nameserver chỉ nhận khoảng ~1 truy vấn mỗi 300 giây từ shard cache của resolver đó.",
          },
          c: {
            text: "Client bỏ qua DNS hoàn toàn và dùng chung socket TCP với nhau.",
            whyWrong:
              "Client vẫn truy vấn recursive resolver; chỉ lượt tra cứu lên authoritative phía trên mới được khấu hao.",
          },
          d: {
            text: "Authoritative nameserver phải đẩy cập nhật tới mọi trình duyệt client qua SSE.",
            whyWrong:
              "DNS hoạt động theo mô hình kéo (pull-based) với hết hạn TTL, không phải server-push qua SSE.",
          },
        },
        explanation:
          "Cache đệ quy dùng chung khuếch đại khả năng mở rộng cực mạnh: một khi đã được cache, hàng nghìn client được phục vụ từ RAM cho đến khi hết TTL 300s.",
      },
    },
    realWorldUseCases: [
      {
        system: "Cloudflare 1.1.1.1 / Google 8.8.8.8 Public Anycast Resolvers",
        scenario:
          "Hàng triệu trình duyệt gửi truy vấn đệ quy tới PoP Anycast gần nhất, chạm vào các cache khu vực dùng chung chỉ trong vài mili-giây.",
        whyItFits:
          "Anycast toàn cầu giữ RTT từ client tới resolver ở mức tối thiểu trong khi cache dùng chung hấp thụ >90% các vòng dò tuần tự lạnh.",
      },
      {
        system: "Route 53 / Failover Active-Active đa vùng",
        scenario:
          "Đội vận hành đám mây kết hợp TTL 60 giây với câu trả lời DNS có kiểm tra sức khỏe để rút lưu lượng khỏi một vùng đang gặp sự cố.",
        whyItFits:
          "DNS đóng vai trò mặt phẳng điều khiển toàn cầu ngay cả trước khi kết nối TCP hình thành, dù bắt buộc phải đặt TTL thấp để rút tải kịp thời.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tách rời hostname dễ đọc với con người khỏi địa chỉ IP có thể thay đổi mà không phải sửa code ứng dụng.",
        "Cache phân cấp mở rộng tới hàng tỷ thiết bị với tải rất nhỏ lên hạ tầng Root và TLD.",
      ],
      cons: [
        "Cache theo TTL tạo ra tính nhất quán cuối cùng (eventual consistency): thay đổi IP lan truyền dần dần chứ không tức thời.",
        "DNS UDP dạng văn bản rõ dễ bị nghe lén hoặc giả mạo nếu thiếu DNSSEC, DoT hoặc DoH.",
      ],
      useWhen:
        "Định tuyến client tới dịch vụ theo tên miền ổn định, điều hướng địa lý thô, hoặc thực hiện chuyển đổi IP blue/green có kế hoạch.",
      avoidWhen:
        "Kỳ vọng rút kết nối tức thời (<1s) chỉ bằng cập nhật DNS—hãy dùng L4/L7 Load Balancer hoặc Anycast VIP thay thế.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Trình trực quan hóa mô phỏng các mức RTT đại diện cố định (6 ms recursive, 24 ms root, 22 ms TLD, 28 ms authoritative) để dễ quan sát.",
        "Giả định truyền tải qua UDP port 53 không kèm chuỗi xác minh chữ ký DNSSEC hay thiết lập TLS cho DoH/DoT.",
      ],
      limitations: [
        "Không mô phỏng negative caching (NXDOMAIN SOA minimum TTL) hay cơ chế ghim cache đa tầng của trình duyệt/hệ điều hành.",
        "Lần thử lại khi rớt một gói UDP dùng mức phạt timeout đơn giản hóa thay vì exponential backoff đầy đủ qua nhiều bản ghi NS.",
      ],
      disclaimer:
        "Các giá trị độ trễ trong trình khám phá giao thức là mốc minh họa mang tính giáo dục; RTT DNS thực tế trên internet phụ thuộc vào khoảng cách tới Anycast PoP và độ ấm của cache resolver.",
    },
    references: {
      "ref-rfc1035": {
        title: "RFC 1035: Domain Names — Implementation and Specification",
        note: "Đặc tả cốt lõi định nghĩa các bản ghi tài nguyên DNS (A, NS, CNAME), ngữ nghĩa cache TTL và truyền tải UDP/TCP port 53.",
      },
      "ref-rfc8484": {
        title: "RFC 8484: DNS Queries over HTTPS (DoH)",
        note: "Phương thức truyền tải DNS mã hóa hiện đại đối chiếu với tra cứu UDP port 53 dạng văn bản rõ.",
      },
    },
  },

  // =========================================================================
  // 3. TCP vs UDP
  // =========================================================================
  "t1-03-tcp-vs-udp": {
    title: "TCP vs UDP",
    subtitle:
      "Luồng byte có thứ tự đáng tin cậy vs. datagram ít jitter và tắc nghẽn Head-of-Line (HoL)",
    summary:
      "So sánh luồng có thứ tự không mất dữ liệu của TCP với datagram phi kết nối của UDP khi xảy ra mất gói tin, và quan sát tận mắt cách Head-of-Line (HoL) blocking biến một gói TCP bị rơi thành gai jitter ở tầng ứng dụng.",
    learningObjectives: [
      "Đối chiếu các đảm bảo về độ tin cậy, thứ tự và kiểm soát tắc nghẽn/luồng của TCP với cấu trúc khung datagram best-effort tối giản của UDP.",
      "Giải thích vì sao một gói tin bị mất trong TCP làm kẹt các gói đến sau (out-of-order) trong bộ đệm nhận của kernel (Head-of-Line blocking).",
      "Lựa chọn đúng giữa TCP, UDP hoặc QUIC (các luồng ghép kênh trên nền UDP) cho web API, âm thanh/video trực tiếp và game nhiều người chơi.",
    ],
    theorySections: {
      "tcp-ordered-stream": {
        heading:
          "TCP: Luồng byte có thứ tự không mất dữ liệu & Head-of-Line Blocking",
        summary:
          "TCP đảm bảo mọi byte đến nguyên vẹn và đúng thứ tự, ngay cả khi điều đó buộc phải giữ chậm các gói sau trong lúc khôi phục gói mất.",
        body: "TCP cung cấp cho ứng dụng một luồng byte liên tục, đáng tin cậy và đúng thứ tự. Bên gửi gắn số thứ tự (`seq`), bên nhận gửi xác nhận (`ACK`), và các phân đoạn bị thiếu sẽ kích hoạt Fast Retransmit (qua Duplicate ACK) hoặc Retransmission Timeout (RTO). Điểm mấu chốt là: nếu Packet 2 bị mất trong khi Packet 3 đã tới an toàn, ngăn xếp TCP KHÔNG THỂ giao Packet 3 cho socket ứng dụng ngay—nó phải giữ Packet 3 trong bộ đệm kernel cho tới khi Packet 2 được truyền lại và tới nơi. Sự đình trệ này là Head-of-Line (HoL) blocking ở tầng truyền tải: độ trễ tăng vọt đột ngột chỉ vì chờ một gói cũ.",
        keyPoints: [
          "TCP đảm bảo không thiếu hụt và đúng tuyệt đối thứ tự byte, cộng thêm kiểm soát luồng (rwnd) và kiểm soát tắc nghẽn (cwnd) tích hợp.",
          "Mất một gói tin đơn lẻ sẽ làm đình trệ toàn bộ các frame sau dùng chung kết nối TCP đó cho tới khi truyền lại thành công.",
          "Rất phù hợp cho HTTP payload, tải tệp tin và giao thức database nơi thiếu một byte sẽ làm hỏng trạng thái.",
        ],
      },
      "udp-datagrams-and-quic": {
        heading: "UDP: Không bắt tay, Không xếp thứ tự, Không kẹt HoL",
        summary:
          "UDP giao các datagram độc lập ngay khi chúng tới, cho phép ứng dụng thời gian thực bỏ qua gói lỗi thời thay vì đứng chờ.",
        body: "UDP bọc payload trong một header tối giản 8 byte (port nguồn, port đích, độ dài, checksum) mà không có trạng thái kết nối, không bắt tay và không truyền lại. Nếu Datagram 2 bị rơi trên đường truyền trong khi Datagram 3 tới nơi, OS lập tức đưa Datagram 3 cho ứng dụng. Đối với gọi thoại trực tiếp, hội nghị video hoặc tick trạng thái game 60 Hz, việc chờ 100 ms để truyền lại một khung âm thanh đã lỗi thời sẽ gây khựng tiếng rõ rệt—bỏ qua datagram bị mất giữ cho luồng phát mượt mà. Các giao thức hiện đại như QUIC (HTTP/3) xây dựng độ tin cậy và ghép kênh luồng độc lập *trên nền UDP* để việc mất một gói ở Stream A không bao giờ làm kẹt Stream B.",
        keyPoints: [
          "UDP bảo toàn ranh giới thông điệp (datagram) và không tốn RTT thiết lập kết nối hay bị HoL blocking.",
          "Mọi cơ chế tin cậy, sắp thứ tự hoặc kiểm soát tắc nghẽn trên UDP phải do tầng ứng dụng hoặc giao thức tự cài đặt (ví dụ WebRTC, QUIC).",
          "Không bao giờ gửi lưu lượng tốc độ cao không giới hạn qua raw UDP mà thiếu kiểm soát tắc nghẽn—bạn có thể gây sụp đổ mạng.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Gói 1 truyền qua mạng",
        "Gói 2 mất/truyền lại vs Bỏ qua",
        "Giao Gói 3 tới ứng dụng",
      ],
      challengeTargetSummary:
        "Quan sát không có Head-of-Line blocking khi mất gói trên UDP",
    },
    guidedSteps: {
      "tu-step-1": {
        title: "Quan sát TCP Head-of-Line Blocking khi mất gói",
        instruction:
          "Đặt Transport ở TCP và bật Inject Packet Loss: ON, sau đó bước từ Frame 1 tới Frame 3.",
        recommendedAction:
          "Bước qua cả 3 sự kiện TCP và ghi nhận jitter tích lũy.",
        observationPrompt:
          "Dù Frame 3 đã sẵn sàng, TCP vẫn giữ nó trong bộ đệm nhận cho đến khi Frame 2 bị mất được truyền lại—đẩy tổng jitter lên 113 ms.",
      },
      "tu-step-2": {
        title: "Tắt Packet Loss trên TCP để xem đường cơ sở sạch",
        instruction:
          "Tắt Inject Packet Loss khi vẫn giữ TCP để kiểm chứng quá trình giao nhận tuần tự mượt mà khi mạng khỏe mạnh.",
        recommendedAction: "Tắt Inject Packet Loss OFF và bước qua TCP.",
        observationPrompt:
          "Khi không mất gói, TCP giao tuần tự Frame 1–3 trong 42 ms mà không bị kẹt HoL.",
      },
      "tu-step-3": {
        title: "Chuyển sang UDP khi đang bật Packet Loss",
        instruction:
          "Bật lại Inject Packet Loss: ON, chuyển Transport sang UDP và bước qua Datagram 1–3.",
        recommendedAction:
          "Chọn UDP với Packet Loss ON và kiểm tra Bước 3.",
        observationPrompt:
          "Datagram 2 bị rơi và được bỏ qua, cho phép Datagram 3 tới ứng dụng đúng lịch tại T+36 ms với 0 ms kẹt HoL.",
      },
    },
    experiments: {
      "tu-exp-hol-spike": {
        title: "Đo jitter truyền lại của TCP vs. Jitter của UDP",
        hypothesis:
          "Dưới cùng kịch bản mất Packet 2, TCP sẽ tích lũy khoảng thời gian giao nhận lớn hơn >3 lần so với UDP vì phải giữ Frame 3 chờ truyền lại.",
        controlsToAdjust: ["Inject Packet Loss: ON", "Transport: TCP vs UDP"],
        expectedObservation:
          "TCP chạm mức tổng jitter 113 ms với 'HoL Blocked: YES', trong khi UDP hoàn tất Datagram 3 ở 36 ms với 'HoL Blocked: No'.",
        takeaway:
          "TCP đánh đổi jitter thời gian thực ổn định lấy đảm bảo giao nhận đúng thứ tự 100% không mất dữ liệu; UDP chọn chiều đánh đổi ngược lại.",
      },
      "tu-exp-healthy-wire": {
        title: "Tương đồng truyền tải khi không mất gói",
        hypothesis:
          "Khi tắt Inject Packet Loss OFF, cả TCP và UDP đều giao gói tin mà không bị kẹt HoL.",
        controlsToAdjust: ["Inject Packet Loss: OFF", "Transport: TCP vs UDP"],
        expectedObservation:
          "TCP hoàn tất trong 42 ms và UDP trong 36 ms—nhấn mạnh rằng nỗi đau lớn nhất của TCP chỉ lộ rõ khi gói tin bị rơi hoặc đảo thứ tự.",
        takeaway:
          "Trên mạng LAN nội bộ sạch, chi phí phụ trội của TCP rất nhỏ; trên mạng di động/Wi-Fi hay mất gói, HoL blocking trở thành vấn đề chi phối.",
      },
    },
    challenge: {
      title: "Chứng minh không có HoL Blocking khi mất gói UDP",
      prompt:
        "Chuyển Transport sang UDP trong khi vẫn giữ Inject Packet Loss ON, rồi bước tới Datagram 3 để xác nhận giao nhận tức thì không bị kẹt Head-of-Line.",
      hints: [
        "Chọn nút truyền tải 'UDP' trong phần điều khiển trình trực quan hóa.",
        "Đảm bảo 'Inject Packet Loss: ON' đang bật, rồi nhấn Next Step qua Datagram 3.",
      ],
      successMessage:
        "Đã xác minh! UDP bỏ qua datagram bị rơi và giao Datagram 3 đúng lịch trình với bằng 0 kẹt HoL.",
    },
    nodeExplanations: {
      "sender-socket": {
        label: "Ngăn xếp truyền tải bên gửi",
        role: "Phân mảnh dữ liệu ứng dụng thành các TCP segment (có số thứ tự) hoặc các UDP datagram độc lập.",
        healthyBehavior:
          "Truyền gói tin đều đặn trong giới hạn cửa sổ tắc nghẽn (TCP) hoặc tốc độ điều tiết của ứng dụng (UDP).",
        failureMode:
          "TCP giữ lại các gói chưa được xác nhận để truyền lại; raw UDP không điều tiết tốc độ có thể làm nghẽn sập đường truyền.",
        tuningTip:
          "Với các giao thức tự xây trên UDP, hãy cài đặt pacing và phản hồi tắc nghẽn (như WebRTC GCC hoặc QUIC BBR/CUBIC).",
      },
      "network-wire": {
        label: "Đường truyền mạng hay mất gói",
        role: "Chuyển tiếp gói IP qua các router và liên kết không dây nơi tràn bộ đệm hoặc nhiễu sóng RF làm rơi Packet 2.",
        healthyBehavior:
          "Giao các gói tin đúng thứ tự trong khoảng ~12–14 ms truyền một chiều.",
        failureMode:
          "Đánh rơi hoặc đảo thứ tự gói tin khi tắc nghẽn, làm lộ ra điểm kẹt bộ đệm HoL của TCP.",
        tuningTip:
          "Bật Explicit Congestion Notification (ECN) và Smart Queue Management (fq_codel) trên router biên để giảm bufferbloat.",
      },
      "receiver-app": {
        label: "Kernel & Socket ứng dụng bên nhận",
        role: "Tái lắp ghép luồng byte TCP đúng tuần tự trước khi `recv()` trả về, hoặc đưa thẳng UDP datagram lên ngay.",
        healthyBehavior:
          "Đọc cạn các gói đến kịp thời để bộ đệm nhận không bao giờ bị đầy.",
        failureMode:
          "Khi mất gói trên TCP, Packet 3 hợp lệ bị mắc kẹt trong hàng đợi nhận của kernel chỉ để chờ Packet 2 bị mất.",
        tuningTip:
          "Dùng HTTP/3 (QUIC trên UDP) khi ghép kênh nhiều luồng trình duyệt độc lập qua mạng di động dễ mất gói.",
      },
    },
    quiz: {
      "tu-q1": {
        conceptTag: "HoL Blocking",
        question:
          "Các gói 1, 3 và 4 đến nơi nguyên vẹn tại bên nhận qua một kết nối TCP đơn, trong khi gói 2 bị mất trên đường truyền. Điều gì xảy ra với gói 3?",
        options: {
          a: {
            text: "OS kernel lập tức giao gói 3 và 4 cho ứng dụng, rồi vá gói 2 bù sau.",
            whyWrong:
              "TCP cung cấp luồng byte có thứ tự (`read()` không thể nhảy cóc qua một khoảng sequence còn thiếu).",
          },
          b: {
            text: "OS kernel giữ gói 3 và 4 trong bộ đệm nhận cho đến khi gói 2 được truyền lại và nhận thành công.",
          },
          c: {
            text: "TCP hủy vĩnh viễn gói 3 và 4 vì coi là bị hỏng.",
            whyWrong:
              "TCP giữ đệm các segment đến sai thứ tự (và báo lại qua SACK nếu bật) thay vì ép gửi lại không cần thiết.",
          },
          d: {
            text: "TCP tự động chuyển đổi socket sang UDP.",
            whyWrong:
              "Giao thức truyền tải của một socket được cố định lúc khởi tạo và không bao giờ biến đổi giữa chừng.",
          },
        },
        explanation:
          "Vì TCP đảm bảo giao byte đúng thứ tự, các gói đến trước thứ tự phải nằm chờ trong kernel cho đến khi khoảng trống ở gói 2 được lấp đầy—sự đình trệ này là Head-of-Line (HoL) blocking.",
      },
      "tu-q2": {
        conceptTag: "Chọn giao thức",
        question:
          "Workload nào phù hợp NHẤT với raw UDP (hoặc WebRTC trên nền UDP) thay vì TCP chuẩn?",
        options: {
          a: {
            text: "Chuyển khoản thanh toán sổ cái ngân hàng nơi mọi byte đều phải đến nguyên vẹn.",
            whyWrong:
              "Giao dịch tài chính đòi hỏi giao nhận không mất mát và tính toàn vẹn giao dịch, không thể bỏ qua gói tin.",
          },
          b: {
            text: "Cập nhật vị trí người chơi game nhiều người chơi thời gian thực ở tần số 60 Hz, nơi tọa độ mới thay thế hoàn toàn gói cũ bị rơi.",
          },
          c: {
            text: "Tải xuống bộ cài đặt phần mềm ISO dung lượng 2 GB.",
            whyWrong:
              "Chỉ cần thiếu một byte cũng làm hỏng tệp lưu trữ bộ cài; bắt buộc phải giao nhận đúng thứ tự không mất mát.",
          },
          d: {
            text: "Thực thi các truy vấn SQL nhiều dòng tới PostgreSQL.",
            whyWrong:
              "Giao thức kết nối database dựa vào khung truyền tin cậy có thứ tự của TCP.",
          },
        },
        explanation:
          "Trong game thời gian thực và gọi thoại/video, dữ liệu hết giá trị chỉ sau vài mili-giây. Nhận trễ một gói cũ còn tệ hơn bỏ qua nó vì việc chờ đợi làm trễ luôn trạng thái mới hơn.",
      },
      "tu-q3": {
        conceptTag: "Chi phí Header",
        question:
          "TCP và UDP khác nhau thế nào về cách đóng khung (framing) và kích thước header tối thiểu?",
        options: {
          a: {
            text: "UDP có header 8 byte và giữ nguyên ranh giới từng datagram; TCP có header >=20 byte và phơi bày một luồng byte không phân ranh giới.",
          },
          b: {
            text: "TCP có header 8 byte, trong khi UDP đòi hỏi header bắt tay 64 byte cho mỗi gói.",
            whyWrong:
              "Header tối thiểu của TCP là 20 byte (do có seq, ack, window, flags); của UDP chỉ là 8 byte.",
          },
          c: {
            text: "TCP đảm bảo một lời gọi `send()` luôn tương ứng đúng một lời gọi `recv()`.",
            whyWrong:
              "TCP là luồng byte: kernel có thể gộp nhiều lần ghi hoặc tách một lần ghi qua nhiều lần đọc.",
          },
          d: {
            text: "UDP không thể sử dụng số cổng (port).",
            whyWrong:
              "Cả header TCP và UDP đều chứa port nguồn và port đích 16-bit.",
          },
        },
        explanation:
          "UDP bảo toàn ranh giới thông điệp với header gọn nhẹ 8 byte, trong khi TCP mang header tối thiểu 20 byte để quản lý số thứ tự, ACK và cửa sổ luồng trên một luồng byte liên tục.",
      },
      "tu-q4": {
        conceptTag: "QUIC & HTTP/3",
        question:
          "Vì sao HTTP/3 (QUIC) được xây dựng trên nền UDP thay vì TCP?",
        options: {
          a: {
            text: "UDP cho phép QUIC mã hóa header và ghép kênh các luồng độc lập ở user space để một gói bị mất chỉ làm chậm riêng luồng của nó.",
          },
          b: {
            text: "Vì UDP tắt hoàn toàn mã hóa TLS để duyệt web nhanh hơn.",
            whyWrong:
              "QUIC thực tế bắt buộc tích hợp sẵn mã hóa TLS 1.3 trong mọi kết nối.",
          },
          c: {
            text: "Vì các router không còn chuyển tiếp gói TCP trên port 443 nữa.",
            whyWrong: "TCP port 443 vẫn được hỗ trợ rộng rãi khắp internet.",
          },
          d: {
            text: "Vì HTTP/3 chủ động bỏ rơi ngẫu nhiên hình ảnh và CSS giống như cuộc gọi thoại.",
            whyWrong:
              "HTTP/3 hoàn toàn tin cậy trên từng luồng thông qua cơ chế xác nhận và truyền lại của QUIC; nó chỉ triệt tiêu HoL blocking *xuyên luồng*.",
          },
        },
        explanation:
          "HTTP/2 ghép kênh nhiều luồng lên một socket TCP duy nhất, nên một gói bị mất làm kẹt mọi luồng. QUIC chạy các luồng tin cậy độc lập trên nền UDP, cô lập việc mất gói chỉ trong phạm vi luồng bị ảnh hưởng.",
      },
      "tu-q5": {
        conceptTag: "Kiểm soát tắc nghẽn",
        question:
          "Cơ chế an toàn sống còn nào mà TCP cung cấp sẵn, nhưng các ứng dụng chạy raw UDP phải đặc biệt cẩn thận không được bỏ qua?",
        options: {
          a: {
            text: "Tự động kiểm tra tính hợp lệ của JSON schema",
            whyWrong:
              "Giao thức tầng truyền tải vận hành trên các byte thô và không bao giờ phân tích JSON.",
          },
          b: {
            text: "Kiểm soát tắc nghẽn (congestion control) và kiểm soát luồng (flow control) tự động giảm tốc độ gửi khi mạng hoặc bên nhận bão hòa",
          },
          c: {
            text: "Cache bản ghi DNS bên trong switch mạng",
            whyWrong: "Tầng truyền tải không quản lý việc cache DNS TTL.",
          },
          d: {
            text: "Tự động song song hóa truy vấn SQL",
            whyWrong:
              "TCP không hề có thông tin gì về kế hoạch thực thi truy vấn của database.",
          },
        },
        explanation:
          "TCP chủ động dò băng thông nút thắt và điều tiết cửa sổ tắc nghẽn (`cwnd`) khi mất gói hoặc có dấu hiệu ECN; các luồng UDP gửi ồ ạt không điều tiết có thể gây sụp đổ tắc nghẽn nghiêm trọng.",
      },
    },
    realWorldUseCases: [
      {
        system: "Hội nghị thoại & video WebRTC (Zoom / Google Meet)",
        scenario:
          "Luồng media gửi các khung âm thanh/video đã mã hóa qua UDP (RTP/SRTP) kèm sửa lỗi xuôi (FEC) và NACK chọn lọc.",
        whyItFits:
          "Loại bỏ TCP HoL blocking ngăn hiện tượng đứng tiếng nhiều giây trên các kết nối Wi-Fi hoặc di động hơi chập chờn.",
      },
      {
        system: "QUIC / HTTP/3 (Cloudflare, Google, Meta Edge)",
        scenario:
          "Tài nguyên web ghép kênh và các lời gọi API đi qua các luồng QUIC trên nền UDP tích hợp sẵn TLS 1.3.",
        whyItFits:
          "Kết hợp độ tin cậy cấp luồng với zero cross-stream HoL blocking và di trú kết nối mượt mà khi chuyển giữa Wi-Fi/5G.",
      },
    ],
    tradeOffs: {
      pros: [
        "TCP: độ tin cậy, thứ tự và kiểm soát tắc nghẽn đã được kiểm chứng qua thực chiến mà không cần tự viết code khôi phục.",
        "UDP: chi phí đóng khung siêu thấp, không tốn độ trễ bắt tay và không bị HoL blocking cho datagram nhạy cảm thời gian.",
      ],
      cons: [
        "TCP: chịu thuế khởi tạo 1 RTT bắt tay và kẹt Head-of-Line blocking khi mất gói.",
        "UDP: không có sẵn độ tin cậy, thứ tự hay kiểm soát tắc nghẽn—và dễ bị tường lửa doanh nghiệp siết băng thông hoặc chặn hơn.",
      ],
      useWhen:
        "Dùng TCP cho các API tin cậy, database và truyền tải tệp; dùng UDP (hoặc QUIC/WebRTC) cho media thời gian thực nhạy cảm độ trễ, telemetry hoặc các luồng ghép kênh.",
      avoidWhen:
        "Tránh dùng raw UDP không có kiểm soát tắc nghẽn để truyền dữ liệu khối lượng lớn, và tránh ghép kênh TCP một socket trên liên kết hay mất gói khi jitter HoL làm hỏng trải nghiệm người dùng.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng cửa sổ 3 gói tin với lỗi mất Packet 2 tất định và độ trễ liên kết cố định 12–14 ms cộng thêm 85 ms đình trệ khôi phục của TCP.",
        "UDP được mô phỏng như datagram best-effort thuần túy không có FEC tầng ứng dụng hay cơ chế truyền lại luồng của QUIC.",
      ],
      limitations: [
        "Không mô tả TCP Selective Acknowledgments (SACK), phân biệt Fast Retransmit (3 DupACKs) vs. RTO, hay việc co cửa sổ tắc nghẽn.",
        "Giả định đường truyền có cùng MTU và không xảy ra nhân bản hay đảo thứ tự gói tin.",
      ],
      disclaimer:
        "Timeline này cô lập cơ chế Head-of-Line blocking; tốc độ khôi phục TCP thực tế phụ thuộc vào RTT, hỗ trợ SACK và thuật toán kiểm soát tắc nghẽn (CUBIC/BBR).",
    },
    references: {
      "ref-rfc9293-tcp": {
        title: "RFC 9293: Transmission Control Protocol (TCP)",
        note: "Đặc tả TCP hợp nhất hiện đại bao phủ luồng byte có thứ tự, truyền lại và kiểm soát luồng.",
      },
      "ref-rfc9000-quic": {
        title:
          "RFC 9000: QUIC — A UDP-Based Multiplexed and Secure Transport",
        note: "Giải thích cách ghép kênh các luồng tin cậy độc lập trên nền UDP triệt tiêu HoL blocking xuyên luồng của TCP.",
      },
    },
  },

  // =========================================================================
  // 4. TCP Three-way Handshake
  // =========================================================================
  "t1-04-tcp-three-way-handshake": {
    title: "Bắt tay 3 bước TCP (Three-way Handshake)",
    subtitle:
      "Đồng bộ số thứ tự, chuyển trạng thái TCP và khôi phục khi mất SYN-ACK",
    summary:
      "Đi qua từng bước trao đổi SYN -> SYN-ACK -> ACK của TCP, kiểm tra chính xác các bước chuyển trạng thái ở client và server (`SYN_SENT`, `SYN_RCVD`, `ESTABLISHED`), và quan sát sự khác biệt giữa bắt tay 1.5 RTT và 1 RTT tới byte ứng dụng đầu tiên.",
    learningObjectives: [
      "Truy vết ba gói tin bắt tay (`SYN`, `SYN-ACK`, `ACK`) và giải thích cách hai bên đồng bộ các Initial Sequence Number (ISN) độc lập.",
      "Ánh xạ các bước chuyển trạng thái máy hữu hạn TCP ở client và server từ `CLOSED`/`LISTEN` sang `ESTABLISHED`.",
      "Giải thích vì sao client có thể ghép dữ liệu ứng dụng ngay cùng `ACK` cuối cùng (1 RTT tới byte đầu tiên) và điều gì xảy ra khi `SYN-ACK` bị rơi.",
    ],
    theorySections: {
      "tcp-isn-sync": {
        heading: "Vì sao cần ba thông điệp? Đồng bộ số thứ tự hai chiều",
        summary:
          "Cả hai chiều của một kết nối TCP song công toàn phần (full-duplex) đều cần được xác nhận Initial Sequence Number (ISN) ngẫu nhiên riêng.",
        body: "TCP hoạt động song công toàn phần: dữ liệu chảy độc lập từ client tới server và từ server tới client. Một quy trình bắt tay 2 bước sẽ chỉ xác nhận được số thứ tự của client, khiến server không biết liệu client có nhận được số thứ tự khởi đầu của server hay chưa (hoặc liệu một gói `SYN` cũ bị trễ có đang bị phát lại hay không). Trong bắt tay 3 bước, client chọn một ISN ngẫu nhiên (ví dụ `seq=1000`) và gửi `SYN`. Server cấp phát trạng thái nửa mở (`SYN_RCVD`), chọn ISN riêng (`seq=5000`) và trả lời `SYN-ACK (seq=5000, ack=1001)`. Cuối cùng, client gửi `ACK (ack=5001)` và chuyển sang `ESTABLISHED`.",
        keyPoints: [
          "`ack = peer_seq + 1` vì bản thân cờ `SYN` tiêu thụ 1 số thứ tự logic.",
          "ISN ngẫu nhiên giúp chống lại tấn công giả mạo TCP ngoài đường truyền (off-path spoofing) và tránh đụng độ số thứ tự từ các kết nối cũ.",
          "Do client vào trạng thái `ESTABLISHED` ngay khi gửi `ACK` cuối cùng, nó có thể gửi kèm HTTP request ngay tại mốc 1.0 RTT trong khi server hoàn tất bắt tay tại 1.5 RTT.",
        ],
      },
      "tcp-syn-floods-and-drops": {
        heading: "Hàng đợi SYN, Rớt gói SYN-ACK và Retransmission Backoff",
        summary:
          "Làm mất một gói tin bắt tay sẽ kích hoạt bộ đếm thời gian chờ truyền lại tăng theo cấp số nhân trước khi bất kỳ byte ứng dụng nào kịp di chuyển.",
        body: "Các gói bắt tay không mang byte dữ liệu ứng dụng nào, nhưng việc đánh rơi một gói lại gây tốn kém bất cân xứng. Nếu `SYN-ACK` bị rơi trên đường truyền, client kẹt ở `SYN_SENT` còn server kẹt ở `SYN_RCVD` cho tới khi bộ đếm truyền lại (thường khởi điểm 1 giây RTO trên Linux hiện đại/RFC 6298) hết hạn và gửi lại. Ở quy mô lớn, kẻ tấn công còn có thể dội hàng loạt gói `SYN` giả mạo mà không bao giờ gửi `ACK` cuối, làm cạn kiệt hàng đợi `SYN` backlog của server trừ khi được phòng thủ bằng **SYN Cookies** (ISN mã hóa phi trạng thái).",
        keyPoints: [
          "RTO bắt tay mặc định ban đầu (~1000 ms) thống trị độ trễ đuôi mỗi khi `SYN` hoặc `SYN-ACK` bị rơi.",
          "TCP Fast Open (TFO) và connection pooling giúp khấu hao chi phí RTT bắt tay qua nhiều request.",
          "SYN Cookies cho phép server xác thực các `ACK` quay về mà không cần lưu trạng thái nửa mở `SYN_RCVD` khi hứng tấn công SYN flood.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "SYN (seq=1000)",
        "SYN-ACK (seq=5000, ack=1001)",
        "ACK (ack=5001) ESTABLISHED",
      ],
      challengeTargetSummary:
        "Thiết lập phiên TCP sạch sẽ trong 1.5 RTT không bị rớt SYN-ACK",
    },
    guidedSteps: {
      "twh-step-1": {
        title: "Quan sát chuyển trạng thái bắt tay 3 bước bình thường",
        instruction:
          "Đảm bảo Drop SYN-ACK đang OFF, sau đó bước qua SYN, SYN-ACK và ACK.",
        recommendedAction: "Bước từ #1 đến #3 với Drop SYN-ACK: OFF.",
        observationPrompt:
          "Quan sát Client State chuyển từ SYN_SENT -> ESTABLISHED ở 1.0 RTT trong khi Server chạm ESTABLISHED ở 1.5 RTT (60 ms với RTT 40 ms).",
      },
      "twh-step-2": {
        title: "Kiểm tra mất gói SYN-ACK & Phạt độ trễ truyền lại",
        instruction:
          "Bật Drop SYN-ACK: ON và bước qua chuỗi khôi phục.",
        recommendedAction:
          "Bật Drop SYN-ACK: ON và bước tới cuối timeline.",
        observationPrompt:
          "Lưu ý cách một gói SYN-ACK bị rơi làm phiên bị kẹt ở SYN_RCVD/SYN_SENT và cộng thêm một khoản phạt truyền lại lớn trước khi đạt ESTABLISHED.",
      },
    },
    experiments: {
      "twh-exp-clean": {
        title: "Thiết lập bắt tay sạch trong 1 RTT",
        hypothesis:
          "Khi không mất gói với RTT 40 ms, client nhận SYN-ACK tại 1.0 RTT (40 ms) và gửi ACK hoàn tất tại 1.5 RTT (60 ms).",
        controlsToAdjust: ["Drop SYN-ACK: OFF"],
        expectedObservation:
          "Bắt tay hoàn tất trong 3 bước với `Handshake RTTs: 1 RTT` và `Time to 1st App Byte: 60 ms`.",
        takeaway:
          "SYN + SYN-ACK tốn 1 RTT đầy đủ (40 ms), và chặng thứ ba ACK tới đích tại 1.5 RTT (60 ms) trừ khi dữ liệu ứng dụng được ghép gửi kèm trên ACK.",
      },
      "twh-exp-synack-drop": {
        title: "Đình trệ bắt tay khi rớt SYN-ACK",
        hypothesis:
          "Đánh rơi gói SYN-ACK của server buộc phải thêm một chu kỳ timeout/truyền lại, nhân lên độ trễ thiết lập kết nối.",
        controlsToAdjust: ["Drop SYN-ACK: ON"],
        expectedObservation:
          "Bước 2 chuyển màu đỏ (`lost`) và độ trễ tích lũy nhảy vọt trước khi gói SYN-ACK được truyền lại giúp ACK cuối cùng thành công.",
        takeaway:
          "Bắt tay TCP lạnh rất dễ tổn thương trước việc rơi một gói đơn lẻ; các persistent connection pool loại bỏ chi phí thiết lập này cho các request ấm.",
      },
    },
    challenge: {
      title: "Thiết lập kết nối TCP sạch trong 1.5 RTT",
      prompt:
        "Tắt chế độ mất gói SYN-ACK và bước qua toàn bộ quá trình bắt tay 3 bước cho tới khi cả Client và Server đều đạt `ESTABLISHED`.",
      hints: [
        "Đảm bảo nút 'Drop SYN-ACK' đang được chuyển sang OFF.",
        "Đi tới Bước #3 (`ACK`) để cả hai đầu cuối đều hiển thị `ESTABLISHED`.",
      ],
      successMessage:
        "ESTABLISHED! Hai số thứ tự đã được đồng bộ sạch sẽ trong 1.5 RTT mà không tốn độ trễ truyền lại.",
    },
    nodeExplanations: {
      "tcp-client": {
        label: "TCP Client",
        role: "Khởi tạo mở chủ động (`connect()`), sinh giá trị khởi đầu `seq=1000`, và chuyển `CLOSED -> SYN_SENT -> ESTABLISHED`.",
        healthyBehavior:
          "Nhận `SYN-ACK` trong vòng 1 RTT và gửi ngay `ACK` (thường đi kèm những byte HTTP/TLS đầu tiên).",
        failureMode:
          "Bị chặn ở trạng thái `SYN_SENT` và chờ SYN RTO backoff nếu `SYN` hoặc `SYN-ACK` bị tường lửa hay chặng mạng nghẽn đánh rơi.",
        tuningTip:
          "Tái sử dụng các socket sống lâu thông qua HTTP Keep-Alive hoặc connection pool để client không phải trả 1 RTT cho mỗi request.",
      },
      "tcp-server": {
        label: "TCP Server (Socket `LISTEN`)",
        role: "Chấp nhận mở bị động, cấp phát mục nửa mở trong SYN queue (`SYN_RCVD`), và đẩy các socket hoàn chỉnh sang hàng đợi `accept()`.",
        healthyBehavior:
          "Xác nhận `SYN` ngay lập tức bằng `SYN-ACK` và đưa socket lên `ESTABLISHED` khi nhận `ACK` cuối.",
        failureMode:
          "SYN backlog hoặc hàng đợi accept bị đầy sẽ âm thầm đánh rơi các gói `SYN` đến mới khi worker không kịp gọi `accept()`.",
        tuningTip:
          "Bật `tcp_syncookies` và tinh chỉnh `somaxconn` / `tcp_max_syn_backlog` trên các edge proxy có độ đồng thời cao.",
      },
    },
    quiz: {
      "twh-q1": {
        conceptTag: "Số thứ tự (Sequence)",
        question:
          "Nếu client gửi `SYN` với `seq=1000` và server chọn `seq=5000`, thì giá trị `seq` và `ack` nào xuất hiện trong gói `SYN-ACK` của server?",
        options: {
          a: {
            text: "`seq=5000, ack=1000`",
            whyWrong:
              "Cờ `SYN` tiêu thụ 1 số thứ tự logic, vì vậy số xác nhận phải tăng thêm 1.",
          },
          b: {
            text: "`seq=5000, ack=1001`",
          },
          c: {
            text: "`seq=1001, ack=5001`",
            whyWrong:
              "Server dùng ISN của chính nó (`5000`) cho `seq` và xác nhận ISN+1 của client (`1001`) trong `ack`.",
          },
          d: {
            text: "`seq=0, ack=0`",
            whyWrong:
              "Cần các ISN ngẫu nhiên khác không; các số tương đối bắt đầu từ 0 chỉ là hiển thị tiện lợi của Wireshark.",
          },
        },
        explanation:
          "Mỗi gói `SYN` tiêu thụ 1 số thứ tự để có thể được xác nhận một cách tin cậy. Do đó server công bố ISN của mình `seq=5000` và đặt `ack=1001`.",
      },
      "twh-q2": {
        conceptTag: "Trạng thái TCP",
        question:
          "Ngay sau khi gửi `SYN-ACK` và trước khi nhận được `ACK` từ client, server nằm ở trạng thái TCP nào?",
        options: {
          a: {
            text: "`LISTEN`",
            whyWrong:
              "`LISTEN` là trạng thái bị động trước khi có bất kỳ gói `SYN` nào tới.",
          },
          b: {
            text: "`SYN_SENT`",
            whyWrong:
              "`SYN_SENT` là trạng thái của client sau khi gửi `SYN`, không phải trạng thái của server.",
          },
          c: {
            text: "`SYN_RCVD`",
          },
          d: {
            text: "`TIME_WAIT`",
            whyWrong:
              "`TIME_WAIT` xảy ra trong quá trình đóng kết nối (`FIN`), không phải khi thiết lập kết nối.",
          },
        },
        explanation:
          "Khi nhận `SYN` và trả lời `SYN-ACK`, server chuyển vào `SYN_RCVD` (nửa mở). Nó chỉ chuyển sang `ESTABLISHED` sau khi `ACK` của client tới nơi.",
      },
      "twh-q3": {
        conceptTag: "Thời gian RTT",
        question:
          "Với Round-Trip Time (RTT) là 40 ms, sớm nhất sau bao lâu một client có thể gửi byte dữ liệu ứng dụng đầu tiên qua một kết nối TCP văn bản rõ hoàn toàn mới?",
        options: {
          a: {
            text: "0 ms (mặc định đi kèm luôn trong gói `SYN` ban đầu)",
            whyWrong:
              "TCP chuẩn cấm giao dữ liệu payload trong `SYN` trước khi bắt tay xong trừ khi đã thương lượng cookie TCP Fast Open (TFO).",
          },
          b: {
            text: "40 ms (1.0 RTT, ngay sau khi nhận `SYN-ACK` cùng lúc với `ACK`)",
          },
          c: {
            text: "120 ms (3.0 RTT)",
            whyWrong:
              "Ba chặng một chiều chỉ bằng 1.5 RTT (60 ms), và client thậm chí không phải chờ chặng thứ 3 quay lại mới được gửi dữ liệu.",
          },
          d: {
            text: "200 ms (5.0 RTT)",
            whyWrong:
              "TCP văn bản rõ chỉ cần 1 RTT trước khi client có thể bắt đầu ghi dữ liệu.",
          },
        },
        explanation:
          "Client -> Server (`SYN`, 0.5 RTT) + Server -> Client (`SYN-ACK`, 0.5 RTT) = 1.0 RTT (40 ms). Client lập tức vào `ESTABLISHED` và gửi `ACK` + dữ liệu đầu tiên cùng lúc.",
      },
      "twh-q4": {
        conceptTag: "SYN Flood",
        question:
          "SYN Cookies bảo vệ server thế nào trong một cuộc tấn công DoS dạng SYN flood?",
        options: {
          a: {
            text: "Chúng mã hóa trạng thái xác thực kết nối bằng mật mã vào ngay số thứ tự `SYN-ACK` của server thay vì lưu các mục nửa mở `SYN_RCVD` trong bộ nhớ.",
          },
          b: {
            text: "Chúng đặt một HTTP cookie trong trình duyệt người dùng qua `Set-Cookie`.",
            whyWrong:
              "HTTP cookie nằm ở Layer 7 và chưa hề tồn tại trong quá trình bắt tay TCP ở Layer 4.",
          },
          c: {
            text: "Chúng tắt TCP checksum để gói tin được xử lý nhanh hơn.",
            whyWrong:
              "Tắt checksum sẽ làm mất khả năng phát hiện lỗi dữ liệu và không ngăn được việc cạn kiệt hàng đợi SYN.",
          },
          d: {
            text: "Chúng tự động chuyển server sang UDP port 80.",
            whyWrong:
              "SYN Cookies giữ TCP hoạt động bình thường trong khi tránh cạn kiệt hàng đợi nửa mở.",
          },
        },
        explanation:
          "Với SYN Cookies, server tính một giá trị băm có khóa từ 4-tuple và timestamp làm ISN (`seq`) của mình. Nếu một client hợp lệ trả về `ACK`, server khôi phục lại trạng thái từ `ack - 1` mà không cần cấp phát bộ nhớ `SYN_RCVD` trước.",
      },
      "twh-q5": {
        conceptTag: "Vì sao bắt tay 3 bước",
        question:
          "Vì sao bắt tay 2 bước (`SYN` -> `SYN-ACK`) không đủ cho giao thức TCP song công toàn phần đáng tin cậy?",
        options: {
          a: {
            text: "Các IP router sẽ đánh rơi mọi gói tin không có đủ ba cờ.",
            whyWrong:
              "IP router chỉ kiểm tra header IP ở Layer 3 chứ không ép buộc số lượng bước bắt tay TCP.",
          },
          b: {
            text: "Nếu thiếu `ACK` thứ ba, server không thể xác nhận client đã nhận được ISN của server hay phân biệt một gói `SYN` trùng lặp bị trễ với một kết nối mở mới.",
          },
          c: {
            text: "Hai thông điệp không thể mang được số port 16-bit.",
            whyWrong:
              "Cả port nguồn và port đích đều đã nằm trong gói `SYN` đầu tiên.",
          },
          d: {
            text: "Bắt tay hai bước chỉ truyền được các ký tự ASCII viết thường.",
            whyWrong:
              "TCP truyền tải các octet nhị phân tùy ý bất kể độ dài quy trình bắt tay.",
          },
        },
        explanation:
          "Gói `ACK` thứ ba chứng minh với server rằng client đang sống, đã nhận được ISN ngẫu nhiên của server và thực sự khởi tạo một kết nối mới thay vì một gói `SYN` cũ bị nhân bản trễ trên mạng.",
      },
    },
    realWorldUseCases: [
      {
        system: "Lời gọi API xuyên lục địa (ví dụ Client Tokyo -> Origin Virginia)",
        scenario:
          "Ở mức RTT ~150 ms, mở một socket TCP mới tốn 150 ms trước khi TLS hay HTTP kịp bắt đầu.",
        whyItFits:
          "Hiểu rõ chi phí thiết lập TCP 1 RTT giải thích vì sao các edge PoP (kết thúc CDN gần người dùng hơn) cắt giảm mạnh thời gian kết nối lạnh.",
      },
      {
        system: "Linux Reverse Proxy (NGINX / Envoy) dưới tốc độ đóng/mở kết nối cao",
        scenario:
          "Proxy kết thúc hàng nghìn lượt bắt tay TCP đến từ client mỗi giây trong khi giữ các pool kết nối dài hạn tới tầng sau.",
        whyItFits:
          "Đòi hỏi tinh chỉnh `somaxconn`, SYN cookies và Keep-Alive pooling để tránh đánh rơi gói ở hàng đợi bắt tay.",
      },
    ],
    tradeOffs: {
      pros: [
        "Đồng bộ số thứ tự hai chiều và thương lượng các tùy chọn window scaling / MSS một cách gọn gàng.",
        "Ngăn các segment `SYN` trùng lặp cũ mở ra các phiên nửa mở ảo.",
      ],
      cons: [
        "Cộng thêm mức phạt bắt buộc 1.0 RTT trước khi truyền dữ liệu trên các kết nối lạnh (trước cả bước TLS).",
        "Việc cấp phát trạng thái nửa mở (`SYN_RCVD`) tạo ra lỗ hổng từ chối dịch vụ nếu tắt SYN cookies.",
      ],
      useWhen:
        "Thiết lập các phiên truyền tải TCP có trạng thái đáng tin cậy—đặc biệt khi được khấu hao qua nhiều request nhờ tái sử dụng kết nối.",
      avoidWhen:
        "Gửi các vi truy vấn đơn lẻ nơi chi phí bắt tay >=1 RTT chiếm phần lớn thời gian—hãy dùng pool dài hạn, UDP hoặc QUIC 0-RTT khi an toàn.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "RTT đối xứng cố định 40 ms (20 ms một chiều) giữa client và server.",
        "Việc đánh rơi `SYN-ACK` được mô phỏng với độ trễ truyền lại giáo dục cố định thay vì exponential backoff đầy đủ theo RFC 6298.",
      ],
      limitations: [
        "Không mô tả bước thương lượng các tùy chọn TCP (MSS, Window Scale, SACK Permitted, Timestamps) hay TCP Fast Open (TFO).",
        "Không bao gồm vòng đời đóng kết nối 4 bước `FIN` / `TIME_WAIT`.",
      ],
      disclaimer:
        "Độ trễ bắt tay thực tế biến thiên theo định tuyến bất đối xứng, cấu hình RTO ban đầu (thường là 1s) và áp lực SYN backlog của hệ điều hành.",
    },
    references: {
      "ref-rfc9293-3whs": {
        title: "RFC 9293: TCP Mục 3.5 — Establishing a Connection",
        note: "Đặc tả chuẩn mực về bắt tay 3 bước, chọn ISN và các chuyển trạng thái máy hữu hạn TCP.",
      },
      "ref-rfc4987-syn": {
        title: "RFC 4987: TCP SYN Flooding Attacks and Common Mitigations",
        note: "Ghi chép về cạn kiệt hàng đợi nửa mở `SYN_RCVD` và giải pháp phòng thủ SYN Cookie phi trạng thái.",
      },
    },
  },

  // =========================================================================
  // 5. HTTP Request Lifecycle
  // =========================================================================
  "t1-05-http-request-lifecycle": {
    title: "Vòng đời HTTP Request",
    subtitle:
      "Phân rã độ trễ mạng (lan truyền, truyền dẫn, hàng đợi, xử lý) và tái sử dụng Keep-Alive",
    summary:
      "Mổ xẻ từng mili-giây của một HTTP/2 request—từ thiết lập TCP+TLS lạnh so với tái sử dụng Keep-Alive trong pool, tới lan truyền qua 1800 km cáp quang, độ trễ serialization 64 KB, xếp hàng và xử lý ứng dụng.",
    learningObjectives: [
      "Phân rã tổng độ trễ HTTP thành bốn thành phần vật lý: độ trễ lan truyền (propagation), độ trễ truyền dẫn/serialization (transmission), độ trễ hàng đợi (queueing) và độ trễ xử lý trên server (processing).",
      "Định lượng cách tái sử dụng kết nối HTTP Keep-Alive loại bỏ các RTT bắt tay TCP+TLS lạnh khỏi đường găng (critical path).",
      "So sánh kết nối bền vững HTTP/1.1 với nén header nhị phân (HPACK) và ghép kênh luồng của HTTP/2.",
    ],
    theorySections: {
      "http-four-delays": {
        heading: "Bốn thành phần của độ trễ request đầu-cuối",
        summary:
          "Mỗi lời gọi HTTP đều tích lũy chi phí thiết lập truyền tải cộng với độ trễ lan truyền, truyền dẫn, hàng đợi và xử lý.",
        body: "Khi một API request có cảm giác chậm, kỹ sư thường đổ lỗi nhầm tầng. Tổng độ trễ mạng một chiều tách rành mạch thành bốn hạng mục: (1) **Độ trễ lan truyền (Propagation delay)** (`khoảng cách / tốc độ tín hiệu`), bị chi phối bởi tốc độ ánh sáng trong cáp quang (~200 km/ms, nên 1800 km tốn ~9 ms một chiều); (2) **Độ trễ truyền dẫn/serialization (Transmission delay)** (`số bit payload / băng thông liên kết`), là thời gian đẩy 64 KB lên đường truyền 50 Mbps (~10.2 ms); (3) **Độ trễ hàng đợi (Queueing delay)** khi chờ tại các hàng đợi router/server bị nghẽn; và (4) **Độ trễ xử lý (Processing delay)** trong lúc origin phân tích header, truy vấn lưu trữ và dựng JSON.",
        keyPoints: [
          "Độ trễ lan truyền không thể giải quyết bằng cách mua thêm băng thông—chỉ có thể bằng cách đưa hạ tầng tính toán/CDN lại gần người dùng hơn.",
          "Độ trễ truyền dẫn giảm nhờ nén (gzip/Brotli), payload nhỏ hơn hoặc băng thông đường truyền cao hơn.",
          "Độ trễ hàng đợi và xử lý nằm ngay trong hạ tầng của bạn và tăng phi tuyến dưới tải cao.",
        ],
      },
      "http-keepalive-and-http2": {
        heading: "Tái sử dụng kết nối Keep-Alive & Đóng khung HTTP/2",
        summary:
          "Đóng socket sau mỗi phản hồi HTTP buộc phải lặp lại bắt tay TCP+TLS; Keep-Alive và HTTP/2 khấu hao chi phí thiết lập qua hàng trăm lời gọi.",
        body: "Trong HTTP/1.0, mỗi request mở một TCP socket mới rồi đóng ngay sau đó, chịu đủ số RTT bắt tay và TCP Slow Start cho từng tài nguyên. HTTP/1.1 mặc định đưa vào kết nối bền vững **Keep-Alive**, cho phép các request sau tái sử dụng một socket đã thiết lập và làm ấm cửa sổ tắc nghẽn sẵn. HTTP/2 tiến xa hơn bằng cách đóng gói request thành các khung nhị phân `HEADERS` và `DATA` trên các luồng độc lập được ghép kênh lên một kết nối duy nhất—triệt tiêu HoL blocking tầng ứng dụng của HTTP/1.1 trong khi nén các header lặp lại bằng HPACK.",
        keyPoints: [
          "Keep-Alive bỏ qua hoàn toàn các bước thiết lập TCP+TLS lạnh, cắt giảm thời gian nhận phản hồi đi nhiều RTT.",
          "HTTP/2 ghép kênh các request đồng thời trên một kết nối TCP, dù vẫn chia sẻ rủi ro HoL khi mất gói TCP ở tầng dưới.",
          "Reverse proxy kết thúc các kết nối Keep-Alive/HTTP/2 công khai và duy trì các connection pool riêng tới tầng sau.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Truyền tải sẵn sàng",
        "Phân tích HTTP/2 Request",
        "Phản hồi 200 OK",
      ],
      challengeTargetSummary:
        "Bật tái sử dụng kết nối Keep-Alive để bỏ qua bước thiết lập lạnh",
    },
    guidedSteps: {
      "http-step-1": {
        title: "Kiểm tra vòng đời một HTTP/2 Request lạnh",
        instruction:
          "Với Keep-Alive Reuse: OFF (Cold Handshake), hãy đếm xem có bao nhiêu bước thiết lập kết nối đi trước `GET /v1/orders`.",
        recommendedAction:
          "Bước từ #1 qua `HTTP/2 200 OK` với Keep-Alive OFF.",
        observationPrompt:
          "Lưu ý các bước bắt tay truyền tải ngốn thời gian trước khi khung HTTP GET kịp được truyền đi, cộng thêm độ trễ lan truyền và serialization 64 KB.",
      },
      "http-step-2": {
        title: "Bật tái sử dụng kết nối Keep-Alive",
        instruction:
          "Chuyển Keep-Alive Reuse sang ON (Pooled) và bước qua lại vòng đời request.",
        recommendedAction:
          "Bật Keep-Alive Reuse ON và đi tới `HTTP/2 200 OK`.",
        observationPrompt:
          "Quan sát các bước bắt tay lạnh biến mất: kết nối bắt đầu ở trạng thái sẵn sàng, truyền ngay lập tức `GET /v1/orders`.",
      },
    },
    experiments: {
      "http-exp-cold-vs-pooled": {
        title: "Thuế bắt tay lạnh vs. Tái sử dụng Keep-Alive",
        hypothesis:
          "Bật Keep-Alive Reuse sẽ giảm tổng số chặng vòng đời và loại bỏ chi phí RTT bắt tay trước khi HTTP GET khởi hành.",
        controlsToAdjust: ["Keep-Alive Reuse: OFF -> ON"],
        expectedObservation:
          "Số chặng vòng đời giảm xuống và độ trễ tích lũy co lại đáng kể vì đã bỏ qua thiết lập TLS+TCP.",
        takeaway:
          "Kết nối Keep-Alive trong pool là bắt buộc giữa các microservice và reverse proxy để tránh đốt RTT cho mọi RPC.",
      },
      "http-exp-delay-budget": {
        title: "Kiểm tra phân rã độ trễ vật lý",
        hypothesis:
          "Ngay cả khi chi phí bắt tay bằng 0, một lời gọi HTTP 1800 km / 64 KB vẫn chịu ~9 ms lan truyền + ~10.2 ms serialization mỗi chiều cộng thêm thời gian xử lý trên server.",
        controlsToAdjust: [
          "Keep-Alive Reuse: ON",
          "Kiểm tra dải Summary Telemetry",
        ],
        expectedObservation:
          "Propagation (~9.0 ms), Serialization (~10.2 ms), Queueing (6 ms) và Server Processing (18 ms) vẫn hiện rõ trong các snapshot của từng bước.",
        takeaway:
          "Bạn không thể tối ưu để xóa bỏ độ trễ lan truyền theo tốc độ ánh sáng nếu thiếu edge caching/CDN, cũng không thể giảm serialization nếu thiếu phản hồi nhỏ hơn hoặc nén dữ liệu.",
      },
    },
    challenge: {
      title: "Bỏ qua thiết lập lạnh bằng tái sử dụng Keep-Alive",
      prompt:
        "Bật Keep-Alive Reuse để HTTP/2 request đi qua một kết nối trong pool, và bước hết tới phản hồi `200 OK` cuối cùng.",
      hints: [
        "Nhấn nút 'Keep-Alive Reuse' cho tới khi hiển thị 'ON (Pooled)'.",
        "Bước tới mục `HTTP/2 200 OK` cuối cùng trên timeline.",
      ],
      successMessage:
        "Không mất thuế bắt tay lạnh! Tái sử dụng socket bền vững đã gửi `GET /v1/orders` ngay lập tức.",
    },
    nodeExplanations: {
      "http-client": {
        label: "HTTP/2 Client Pool",
        role: "Duy trì các socket bền vững nhàn rỗi theo khóa origin `(scheme, host, port)` và ghép kênh các luồng đồng thời.",
        healthyBehavior:
          "Tái sử dụng kết nối trong pool qua các lời gọi, giữ chi phí bắt tay khấu hao gần bằng 0.",
        failureMode:
          "Khởi tạo một đối tượng `HttpClient` / `fetch` agent mới cho mỗi request sẽ vô hiệu hóa pooling và gây cạn kiệt ephemeral port (`TIME_WAIT`) kèm các gai độ trễ lớn.",
        tuningTip:
          "Khởi tạo một HTTP agent/client sống lâu cho mỗi tiến trình với kích thước idle pool có giới hạn và keep-alive timeout khớp với proxy phía trên.",
      },
      "http-server": {
        label: "Reverse Proxy & App Server",
        role: "Kết thúc các khung HTTP/2, phân tích header, xử lý logic nghiệp vụ (~18 ms) và stream trả về JSON đã nén.",
        healthyBehavior:
          "Trả về `200 OK` kèm `Content-Encoding: br/gzip` và giữ các kết nối nhàn rỗi mở sạch sẽ.",
        failureMode:
          "Lệch idle timeout (client tưởng socket vẫn mở trong khi server đã gửi `FIN`) gây ra các lỗi connection-reset ngẫu nhiên.",
        tuningTip:
          "Đặt `keepAliveTimeout` của server *cao hơn một chút* so với idle timeout của Load Balancer phía trước để ngăn lỗi tranh chấp đóng kết nối.",
      },
    },
    quiz: {
      "http-q1": {
        conceptTag: "Phân rã độ trễ",
        question:
          "Một người dùng ở Chicago gọi một server cách xa 1,800 km. Nâng cấp cáp quang gia đình của người dùng từ 50 Mbps lên 1,000 Mbps sẽ giảm MẠNH NHẤT thành phần độ trễ nào cho một phản hồi 64 KB?",
        options: {
          a: {
            text: "Độ trễ lan truyền (Propagation delay)",
            whyWrong:
              "Độ trễ lan truyền phụ thuộc vào khoảng cách vật lý và tốc độ ánh sáng trong cáp quang, không phụ thuộc băng thông đường truyền.",
          },
          b: {
            text: "Độ trễ truyền dẫn / serialization (Transmission delay)",
          },
          c: {
            text: "Độ trễ xử lý truy vấn SQL trên server",
            whyWrong:
              "Băng thông phía client không ảnh hưởng gì tới tốc độ thực thi truy vấn SQL của origin server.",
          },
          d: {
            text: "Thời lượng DNS record TTL",
            whyWrong:
              "Băng thông liên kết không làm thay đổi giá trị DNS TTL đã cấu hình.",
          },
        },
        explanation:
          "Độ trễ truyền dẫn bằng `số bit payload / băng thông`. Tăng băng thông gấp 20 lần thu hẹp thời gian serialize 64 KB từ ~10.2 ms xuống ~0.5 ms, trong khi lan truyền theo tốc độ ánh sáng (~9 ms) vẫn giữ nguyên.",
      },
      "http-q2": {
        conceptTag: "Keep-Alive",
        question:
          "Lỗi production tinh vi nào xảy ra khi Load Balancer phía trước có idle timeout 65 giây trong khi backend origin server đóng các socket Keep-Alive nhàn rỗi ở mốc 60 giây?",
        options: {
          a: {
            text: "Load Balancer có thể chuyển tiếp một request mới vào đúng socket ngay lúc origin vừa gửi `FIN`, gây ra lỗi 502 Bad Gateway / connection-reset ngẫu nhiên.",
          },
          b: {
            text: "Phản hồi HTTP tự động hạ cấp xuống HTTP/0.9.",
            whyWrong:
              "Tranh chấp idle timeout gây ra lỗi TCP reset/EOF, không gây hạ cấp phiên bản giao thức.",
          },
          c: {
            text: "Database khóa toàn bộ các bảng trong 65 giây.",
            whyWrong:
              "Idle timeout của HTTP Keep-Alive chỉ ảnh hưởng vòng đời socket giữa proxy và app.",
          },
          d: {
            text: "Các bản ghi DNS bị xóa sạch trên mọi máy client.",
            whyWrong:
              "Timeout socket ở proxy không có tương tác gì với DNS cache.",
          },
        },
        explanation:
          "Nếu backend đóng trước ở giây thứ 60 trong khi LB vẫn tin socket còn hợp lệ tới giây thứ 65, một race condition sẽ xảy ra. Luôn cấu hình idle timeout của backend *dài hơn* idle timeout của LB.",
      },
      "http-q3": {
        conceptTag: "Ghép kênh HTTP/2",
        question:
          "HTTP/2 giải quyết tình trạng Head-of-Line blocking ở tầng ứng dụng của HTTP/1.1 bằng cách nào?",
        options: {
          a: {
            text: "Bằng cách mở 50 socket TCP song song cho mỗi tab trình duyệt.",
            whyWrong:
              "Trình duyệt HTTP/1.1 dùng ~6 socket mỗi domain; HTTP/2 hướng tới việc dùng *một* kết nối TCP ghép kênh duy nhất.",
          },
          b: {
            text: "Bằng cách tách các request và response thành các khung nhị phân đan xen được định danh bằng Stream ID trên cùng một kết nối.",
          },
          c: {
            text: "Bằng cách chạy độc quyền trên các gói ICMP echo.",
            whyWrong: "HTTP/2 chạy trên TLS/TCP (RFC 9113).",
          },
          d: {
            text: "Bằng cách yêu cầu mọi phản hồi phải được cache trong bản ghi DNS TXT.",
            whyWrong: "Bản ghi DNS TXT không lưu trữ body phản hồi HTTP.",
          },
        },
        explanation:
          "HTTP/2 gắn thẻ các khung dữ liệu bằng Stream ID để một truy vấn database chậm trên Stream 1 không cản trở phản hồi đã cache trên Stream 3 đi qua cùng socket đó.",
      },
      "http-q4": {
        conceptTag: "Connection Pooling",
        question:
          "Vì sao việc tạo mới một HTTP client instance bên trong từng handler xử lý request serverless/API lại gây hại cho cả độ trễ lẫn độ ổn định của hệ điều hành?",
        options: {
          a: {
            text: "Mỗi lời gọi mất quyền tái sử dụng Keep-Alive (phải trả lại RTT của TCP+TLS) và tích tụ các socket đã đóng ở trạng thái `TIME_WAIT`, dẫn tới nguy cơ cạn kiệt ephemeral port.",
          },
          b: {
            text: "Vì HTTP client từ chối gửi request `GET` quá một lần trên mỗi tiến trình.",
            whyWrong:
              "Client có thể gửi không giới hạn số request; vấn đề nằm ở việc mất tái sử dụng socket và rò rỉ ephemeral port.",
          },
          c: {
            text: "Vì JSON payload phình to gấp 10 lần trên các client mới.",
            whyWrong:
              "Kích thước mã hóa payload không phụ thuộc vào việc tái sử dụng client instance (trừ độ ấm của bảng header HPACK).",
          },
          d: {
            text: "Vì chứng chỉ TLS hết hạn sau một lời gọi HTTP duy nhất.",
            whyWrong:
              "Chứng chỉ X.509 có hiệu lực hàng tuần hoặc hàng tháng, không phải chỉ một request.",
          },
        },
        explanation:
          "Khởi tạo client theo từng request phá hủy connection pool, buộc phải bắt tay TCP+TLS lặp đi lặp lại và chất đống các socket `TIME_WAIT` tồn tại 60 giây cho tới khi hết sạch port đầu ra.",
      },
      "http-q5": {
        conceptTag: "Vật lý lan truyền",
        question:
          "Tối ưu hóa nào trực tiếp làm giảm *độ trễ lan truyền (propagation delay)* cho người dùng phân tán toàn cầu?",
        options: {
          a: {
            text: "Tăng RAM của origin server từ 16 GB lên 128 GB",
            whyWrong:
              "RAM trên origin không làm thay đổi khoảng cách vật lý mà ánh sáng phải truyền giữa người dùng và server.",
          },
          b: {
            text: "Kết thúc kết nối và phục vụ nội dung có thể cache từ các PoP CDN biên đặt gần người dùng về mặt địa lý",
          },
          c: {
            text: "Đổi tên khóa JSON từ camelCase sang snake_case",
            whyWrong:
              "Cách đặt tên khóa ảnh hưởng rất nhỏ tới kích thước payload, không tác động tới khoảng cách lan truyền tốc độ ánh sáng.",
          },
          d: {
            text: "Tắt TCP Keep-Alive",
            whyWrong:
              "Tắt Keep-Alive còn *tăng* thêm các vòng round-trip và làm trầm trọng thêm phạt lan truyền.",
          },
        },
        explanation:
          "Do tốc độ tín hiệu trong cáp quang bị giới hạn vật lý (~200 km/ms), cắt giảm độ trễ lan truyền đòi hỏi rút ngắn khoảng cách vật lý thông qua edge PoP và triển khai đa vùng.",
      },
    },
    realWorldUseCases: [
      {
        system: "Kết thúc Edge CDN của Cloudflare / Fastly",
        scenario:
          "Người dùng kết thúc TLS và HTTP/2 tại một edge PoP gần đó (<20 ms RTT) trong khi edge duy trì các pool Keep-Alive ấm tới origin server.",
        whyItFits:
          "Loại bỏ các RTT bắt tay TCP+TLS đường dài qua internet công cộng và cô lập phần nén payload ngay tại biên.",
      },
      {
        system: "Service Mesh gRPC / HTTP/2 cho Microservice",
        scenario:
          "Các API nội bộ ghép kênh hàng nghìn RPC qua các kết nối HTTP/2 dài hạn trong pool kèm nén header HPACK.",
        whyItFits:
          "Khấu hao chi phí thiết lập kết nối về gần 0 và tránh cạn kiệt ephemeral port dưới mức RPS nội bộ (east-west) cao.",
      },
    ],
    tradeOffs: {
      pros: [
        "Keep-Alive và ghép kênh HTTP/2 cắt mạnh độ trễ và chi phí CPU trên mỗi request nhờ tái sử dụng socket ấm.",
        "Phân rã 4 thành phần độ trễ chỉ rõ giải pháp cần nằm ở CDN, nén dữ liệu, hàng đợi hay truy vấn DB.",
      ],
      cons: [
        "Các kết nối HTTP/2 sống lâu có thể bị dính vào một bản sao backend đơn lẻ sau L4 Load Balancer trừ khi xoay vòng định kỳ hoặc dùng cân bằng tải L7.",
        "Các pool socket nhàn rỗi tiêu tốn file descriptor và bộ nhớ trên các cụm worker lớn.",
      ],
      useWhen:
        "Vận hành bất kỳ web API production, luồng tải tài nguyên trình duyệt hoặc tầng RPC nội bộ nào thực hiện các lời gọi lặp lại tới cùng origin.",
      avoidWhen:
        "Chỉ dựa vào cân bằng tải L4 với các kết nối HTTP/2 sống vô hạn trong lúc autoscale—các instance mới sẽ không nhận được lưu lượng cho đến khi kết nối được cân bằng lại.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng tuyến cáp quang dài 1800 km (~200 km/ms), băng thông liên kết 50 Mbps, payload phản hồi 64 KB, độ trễ hàng đợi 6 ms và xử lý server 18 ms.",
        "Tái sử dụng Keep-Alive giả định đã có sẵn một socket TLS 1.3 + TCP được làm ấm trong pool.",
      ],
      limitations: [
        "Không mô phỏng TCP Slow Start (`initcwnd=10`) vốn giới hạn số KB mà một socket mới tinh có thể đẩy đi trong RTT đầu tiên.",
        "Không mô hình hóa quá trình làm ấm bảng động HPACK hoặc các xung đột rút kết nối (connection-draining) của L7 proxy.",
      ],
      disclaimer:
        "Phép phân rã độ trễ làm nổi bật vật lý cơ bản và toán học hàng đợi; hồ sơ HTTP/2 thực tế còn phản ánh Slow Start, đóng khung bản ghi TLS và mức độ ưu tiên của trình duyệt.",
    },
    references: {
      "ref-rfc9110-http": {
        title: "RFC 9110: HTTP Semantics",
        note: "Ngữ nghĩa thông điệp HTTP cốt lõi, quản lý kết nối và hành vi kết nối bền vững.",
      },
      "ref-rfc9113-http2": {
        title: "RFC 9113: HTTP/2",
        note: "Đặc tả đóng khung nhị phân, ghép kênh luồng và nén header HPACK.",
      },
    },
  },

  // =========================================================================
  // 6. HTTPS and TLS
  // =========================================================================
  "t1-06-https-and-tls": {
    title: "HTTPS và TLS",
    subtitle:
      "Xác thực X.509, trao đổi khóa tạm thời, tiết kiệm RTT giữa TLS 1.2 vs. TLS 1.3 và tái sử dụng phiên",
    summary:
      "So sánh bắt tay mật mã 2-RTT của TLS 1.2 với cơ chế chia sẻ khóa tinh gọn 1-RTT của TLS 1.3, xem xét cách chứng chỉ X.509 ngăn chặn tấn công MITM, và kết hợp TLS 1.3 cùng Keep-Alive pooling để tối thiểu hóa độ trễ thiết lập.",
    learningObjectives: [
      "Giải thích ba đảm bảo bảo mật của HTTPS/TLS: tính bí mật (mã hóa đối xứng AEAD), tính toàn vẹn (thẻ HMAC/AEAD) và tính xác thực (chuỗi chứng chỉ X.509).",
      "Truy vết vì sao TLS 1.2 cần 2 RTT mật mã trên nền TCP (tổng 3 RTT) trong khi TLS 1.3 hoàn tất chỉ trong 1 RTT mật mã (tổng 2 RTT).",
      "Mô tả cách Diffie-Hellman tạm thời (ECDHE) đạt được Perfect Forward Secrecy và cách Keep-Alive / khôi phục phiên cắt giảm độ trễ TLS lạnh.",
    ],
    theorySections: {
      "tls-security-pillars": {
        heading: "Xác thực + Trao đổi khóa bất đối xứng + Mã hóa khối đối xứng",
        summary:
          "TLS chỉ dùng chứng chỉ bất đối xứng để xác minh danh tính và thống nhất bí mật chung, sau đó mã hóa lưu lượng bằng khóa đối xứng tốc độ cao.",
        body: "Mật mã khóa công khai (RSA/ECDSA) quá chậm cho các luồng HTTP lớn, nên TLS dùng thiết kế lai. Đầu tiên, server xuất trình một **chứng chỉ X.509** được ký bởi Certificate Authority (CA) đáng tin cậy, chứng minh server sở hữu tên miền (`api.systemverse.dev`), và ký các tham số bắt tay bằng khóa riêng (private key) của mình. Thứ hai, client và server chạy **Ephemeral Elliptic-Curve Diffie-Hellman (ECDHE)** để sinh ra các khóa phiên đối xứng mới (như AES-GCM hoặc ChaCha20-Poly1305) cho từng kết nối—mang lại **Perfect Forward Secrecy (PFS)** để ngay cả khi khóa riêng dài hạn của server bị lộ về sau cũng không thể giải mã lưu lượng trong quá khứ.",
        keyPoints: [
          "Tính bí mật + Toàn vẹn: các bộ mã AEAD (AES-GCM, ChaCha20-Poly1305) phát hiện bất kỳ bit nào bị sửa đổi trên đường truyền.",
          "Tính xác thực: trình duyệt kiểm tra chuỗi chứng chỉ lên tới kho Root CA tin cậy của OS/trình duyệt và khớp hostname SAN.",
          "Perfect Forward Secrecy (PFS): các cặp khóa ECDHE tạm thời bị hủy bỏ ngay sau khi phiên kết thúc.",
        ],
      },
      "tls12-vs-tls13": {
        heading: "Vì sao TLS 1.3 cắt giảm một nửa độ trễ bắt tay",
        summary:
          "TLS 1.3 loại bỏ các cipher lỗi thời và gửi thẳng ECDHE KeyShare của client bên trong ClientHello, rút ngắn thiết lập từ 2 RTT xuống 1 RTT.",
        body: "Trong **TLS 1.2**, client gửi `ClientHello` (các bộ cipher được hỗ trợ), server trả lời `ServerHello + Certificate + ServerKeyExchange`, rồi client mới gửi `ClientKeyExchange + ChangeCipherSpec` và chờ `Finished` của server—tốn **2 RTT đầy đủ** sau khi TCP hoàn tất (tổng 3 RTT trước khi byte HTTP chảy). **TLS 1.3** (RFC 8446) gỡ bỏ phương thức truyền khóa RSA tĩnh kém an toàn và đoán trước đường cong elliptic phổ biến (`X25519`), đóng gói `KeyShare` ngay trong `ClientHello`. Server lập tức tính ra khóa, mã hóa `Certificate` + `Finished`, và client bắt đầu gửi dữ liệu HTTP mã hóa chỉ sau đúng **1 TLS RTT** (tổng 2 RTT, hoặc 0 TLS RTT khi tái sử dụng Keep-Alive trong pool).",
        keyPoints: [
          "TCP + TLS 1.2 lạnh = ~3 RTT trước byte HTTP mã hóa đầu tiên; TCP + TLS 1.3 lạnh = ~2 RTT.",
          "TLS 1.3 mã hóa cả Certificate của server và các phần mở rộng bắt tay, bảo vệ metadata khỏi các bên nghe lén thụ động.",
          "TLS 1.3 còn hỗ trợ khôi phục dữ liệu sớm 0-RTT, dù cơ chế này dễ bị tấn công phát lại (replay attack) nếu không giới hạn chặt chỉ cho các request idempotent.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Bắt tay TCP",
        "Chứng chỉ TLS & KeyShare",
        "Dữ liệu ứng dụng đã mã hóa",
      ],
      challengeTargetSummary:
        "Dùng TLS 1.3 + Pooled Keep-Alive để tối thiểu hóa RTT thiết lập",
    },
    guidedSteps: {
      "tls-step-1": {
        title: "Đo độ trễ thiết lập TLS 1.2 lạnh",
        instruction:
          "Chọn TLS 1.2 (2-RTT) với Pooled Keep-Alive: OFF và bước qua toàn bộ bắt tay TCP + TLS.",
        recommendedAction:
          "Chọn TLS 1.2 (2-RTT), giữ Keep-Alive OFF, và bước tới Encrypted App Data.",
        observationPrompt:
          "Lưu ý tổng số RTT tích lũy: thiết lập TCP (1 RTT) + thương lượng TLS 1.2 (2 RTT) = 3 Handshake RTT (~140 ms tích lũy tới bước dữ liệu ứng dụng mã hóa ở RTT 40 ms).",
      },
      "tls-step-2": {
        title: "Nâng cấp lên TLS 1.3 lạnh (1-RTT)",
        instruction:
          "Chuyển sang TLS 1.3 (1-RTT) trong khi vẫn tắt Pooled Keep-Alive OFF và kiểm tra bước kết hợp ClientHello + KeyShare.",
        recommendedAction:
          "Chọn TLS 1.3 (1-RTT) và bước qua toàn bộ trình tự.",
        observationPrompt:
          "Gửi kèm `KeyShare` chung với TCP ACK đã loại bỏ trọn vẹn một vòng round-trip—kéo Handshake RTT từ 3 xuống 2 (thời gian tới byte app đầu tiên giảm từ 140 ms xuống 100 ms).",
      },
      "tls-step-3": {
        title: "Bật Pooled Keep-Alive cùng với TLS 1.3",
        instruction:
          "Bật Pooled Keep-Alive: ON cùng TLS 1.3 và đi tới bước cuối cùng.",
        recommendedAction:
          "Bật Pooled Keep-Alive ON dưới chế độ TLS 1.3 và bước tới cuối.",
        observationPrompt:
          "Với một socket ấm trong pool, handshake RTT giảm xuống 0 RTT—dữ liệu HTTP mã hóa chảy đi ngay lập tức.",
      },
    },
    experiments: {
      "tls-exp-12-vs-13": {
        title: "So sánh kết nối lạnh TLS 1.2 vs. TLS 1.3",
        hypothesis:
          "Chuyển một kết nối HTTPS lạnh từ TLS 1.2 sang TLS 1.3 sẽ tiết kiệm được 1 RTT đầy đủ (40 ms ở mức RTT 40 ms) trước khi dữ liệu HTTP mã hóa bắt đầu.",
        controlsToAdjust: [
          "TLS 1.2 (2-RTT) -> TLS 1.3 (1-RTT)",
          "Pooled Keep-Alive: OFF",
        ],
        expectedObservation:
          "Handshake RTT giảm từ 3 xuống 2 và Time to 1st App Byte giảm từ 140 ms (TLS 1.2) xuống 100 ms (TLS 1.3).",
        takeaway:
          "Bật TLS 1.3 trên các edge proxy là một trong những tối ưu độ trễ có ROI cao nhất cho người dùng di động và toàn cầu khi mở socket mới.",
      },
      "tls-exp-keepalive": {
        title: "Khấu hao thiết lập TLS qua Pooled Keep-Alive",
        hypothesis:
          "Bật Pooled Keep-Alive trên TLS 1.3 sẽ loại bỏ cả bắt tay TCP lẫn TLS cho các request tiếp theo.",
        controlsToAdjust: [
          "TLS 1.3 (1-RTT)",
          "Pooled Keep-Alive: OFF -> ON",
        ],
        expectedObservation:
          "Handshake RTT giảm xuống 0 RTT và dữ liệu ứng dụng mã hóa khởi hành ngay lập tức mà không cần xác minh lại chứng chỉ.",
        takeaway:
          "Kết hợp TLS 1.3 (khởi động lạnh nhanh) với Keep-Alive connection pooling (chi phí bắt tay ấm bằng 0) để đạt hiệu năng HTTPS tối ưu.",
      },
    },
    challenge: {
      title: "Đạt RTT thiết lập tối thiểu với TLS 1.3 + Keep-Alive",
      prompt:
        "Chọn TLS 1.3 (1-RTT), bật Pooled Keep-Alive Reuse và bước qua timeline để kiểm tra quá trình giao nhận mã hóa không tốn bắt tay.",
      hints: [
        "Đảm bảo 'TLS 1.3 (1-RTT)' đang được chọn thay vì 'TLS 1.2 (2-RTT)'.",
        "Chuyển 'Pooled Keep-Alive' sang ON, rồi bước tới bước dữ liệu mã hóa cuối cùng.",
      ],
      successMessage:
        "Đạt trạng thái HTTPS tối ưu! TLS 1.3 bảo mật socket lạnh trong 1 RTT trong khi Keep-Alive trong pool đưa các request sau về 0 RTT bắt tay.",
    },
    nodeExplanations: {
      "tls-client": {
        label: "HTTPS Client",
        role: "Gửi `ClientHello` kèm SNI (`api.systemverse.dev`) và ECDHE `KeyShare` lạc quan, sau đó xác minh chuỗi X.509 của server.",
        healthyBehavior:
          "Thương lượng TLS 1.3 trong 1 RTT, kiểm tra hợp lệ hostname + chuỗi root CA và tái sử dụng phiên qua Keep-Alive.",
        failureMode:
          "Hủy kết nối ngay lập tức nếu chứng chỉ hết hạn, tự ký (self-signed) không đáng tin cậy hoặc không khớp hostname SAN.",
        tuningTip:
          "Luôn gửi SNI để các Load Balancer đa người thuê (multi-tenant) phục vụ đúng chứng chỉ trên các địa chỉ IP dùng chung.",
      },
      "tls-terminator": {
        label: "TLS Edge / Load Balancer",
        role: "Nắm giữ chứng chỉ X.509 + private key, hoàn tất thỏa thuận khóa ECDHE và giải mã lưu lượng cho các worker phía sau.",
        healthyBehavior:
          "Kết thúc TLS 1.3 hiệu quả bằng tăng tốc phần cứng AES-NI / ticket khôi phục phiên.",
        failureMode:
          "Chứng chỉ hết hạn gây sập 100% trình duyệt ngay lập tức; thiếu chứng chỉ CA trung gian làm lỗi các client khắt khe không phải trình duyệt.",
        tuningTip:
          "Tự động hóa gia hạn chứng chỉ (ACME / Let's Encrypt) kèm cảnh báo trước khi hết hạn 30 ngày, và gửi kèm đầy đủ chuỗi chứng chỉ trung gian.",
      },
    },
    quiz: {
      "tls-q1": {
        conceptTag: "TLS 1.3 RTT",
        question:
          "TLS 1.3 rút ngắn quá trình bắt tay mật mã từ 2 RTT (TLS 1.2) xuống còn 1 RTT bằng cách nào?",
        options: {
          a: {
            text: "Nó bỏ qua hoàn toàn bước xác minh chứng chỉ X.509.",
            whyWrong:
              "TLS 1.3 vẫn gửi và xác minh chứng chỉ X.509 cùng chữ ký số ngay trong 1 RTT duy nhất đó.",
          },
          b: {
            text: "Client chủ động đưa `KeyShare` tạm thời của mình vào ngay bên trong `ClientHello` thay vì chờ server chọn tham số trước.",
          },
          c: {
            text: "Nó gộp gói `SYN` của TCP vào trình phân tích HTML của trình duyệt.",
            whyWrong:
              "Bắt tay TCP diễn ra ở Layer 4 trước khi TLS 1.3 trên nền TCP bắt đầu.",
          },
          d: {
            text: "Nó dùng HTTP văn bản rõ cho request `GET` và chỉ mã hóa `POST`.",
            whyWrong:
              "TLS mã hóa mọi phương thức HTTP, header, đường dẫn và body như nhau.",
          },
        },
        explanation:
          "Do TLS 1.3 thu gọn việc trao đổi khóa về một tập nhỏ các đường cong ECDHE hiện đại, client đính kèm ngay `KeyShare` vào trong `ClientHello`, giúp server tính được khóa và hoàn tất trong 1 RTT.",
      },
      "tls-q2": {
        conceptTag: "Forward Secrecy",
        question:
          "Perfect Forward Secrecy (PFS) đảm bảo điều gì nếu kẻ tấn công ghi lại lưu lượng HTTPS đã mã hóa hôm nay và đánh cắp được private key TLS của server một năm sau?",
        options: {
          a: {
            text: "Kẻ tấn công vẫn không thể giải mã lưu lượng đã ghi trong quá khứ vì mỗi phiên sử dụng các khóa ECDHE tạm thời không bao giờ được suy ra từ mỗi private key dài hạn.",
          },
          b: {
            text: "Server tự động thu hồi các bản ghi DNS của chính nó.",
            whyWrong:
              "PFS là thuộc tính mật mã học khi trao đổi khóa, không phải cơ chế thu hồi DNS.",
          },
          c: {
            text: "Kẻ tấn công có thể giải mã lưu lượng quá khứ nếu biết địa chỉ IP của client.",
            whyWrong:
              "Địa chỉ IP là metadata định tuyến công khai và không có vai trò gì trong việc bẻ khóa bí mật ECDHE tạm thời.",
          },
          d: {
            text: "Các chứng chỉ X.509 cũ của server tự động trở nên đáng tin cậy trở lại.",
            whyWrong:
              "Private key bị đánh cắp bắt buộc phải bị thu hồi để chặn mạo danh trong tương lai; PFS bảo vệ tính bí mật trong *quá khứ*.",
          },
        },
        explanation:
          "Với ECDHE, private key của server chỉ dùng để *ký* quá trình bắt tay nhằm chống giả mạo MITM; khóa đối xứng thực sự của phiên đến từ bí mật Diffie-Hellman tạm thời được xóa sạch sau phiên.",
      },
      "tls-q3": {
        conceptTag: "Chứng chỉ X.509",
        question:
          "Trong khi bắt tay TLS, điều gì ngăn một kẻ tấn công chủ động trên đường truyền chặn `ClientHello`, gửi `KeyShare` ECDHE của chính hắn và mạo danh `api.bank.com`?",
        options: {
          a: {
            text: "Số thứ tự TCP `seq=1000`",
            whyWrong:
              "Một kẻ tấn công MITM chủ động trên đường truyền có thể quan sát và giả mạo số thứ tự TCP.",
          },
          b: {
            text: "Kẻ tấn công không có chứng chỉ X.509 hợp lệ cho `api.bank.com` được ký bởi một root CA mà client tin cậy.",
          },
          c: {
            text: "Các header HTTP Keep-Alive ngăn chặn định tuyến qua trung gian.",
            whyWrong:
              "Keep-Alive là cơ chế tái sử dụng kết nối, không phải xác thực mật mã.",
          },
          d: {
            text: "UDP port 443 chặn các trạm chuyển tiếp MITM.",
            whyWrong:
              "Bất kỳ trung gian mạng nào cũng có thể chặn các gói tin không xác thực bất kể số port.",
          },
        },
        explanation:
          "Riêng Diffie-Hellman chỉ chống nghe lén thụ động chứ không chống MITM chủ động. Việc ký bắt tay bằng chứng chỉ X.509 được CA tin cậy gắn chặt cuộc trao đổi khóa tạm thời với danh tính đã xác minh của `api.bank.com`.",
      },
      "tls-q4": {
        conceptTag: "Rủi ro TLS 0-RTT",
        question:
          "Vì sao server KHÔNG BAO GIỜ được phép cho phép các thao tác thay đổi trạng thái không idempotent (như `POST /payments`) bên trong dữ liệu sớm TLS 1.3 0-RTT?",
        options: {
          a: {
            text: "Dữ liệu sớm TLS 1.3 0-RTT là văn bản rõ không mã hóa.",
            whyWrong:
              "Dữ liệu 0-RTT *vẫn được* mã hóa bằng khóa PSK khôi phục phiên, không phải văn bản rõ.",
          },
          b: {
            text: "Dữ liệu sớm 0-RTT thiếu tính tươi mới dùng một lần từ server và có thể bị kẻ tấn công trên đường truyền phát lại (replay) qua các kết nối khác.",
          },
          c: {
            text: "0-RTT chỉ hoạt động trên IPv4 loopback.",
            whyWrong:
              "0-RTT hoạt động trên kết nối internet chuẩn khi đã có session ticket từ trước.",
          },
          d: {
            text: "0-RTT làm hỏng các ký tự UTF-8.",
            whyWrong:
              "TLS xử lý payload như các byte thuần túy và không làm biến đổi mã hóa UTF-8.",
          },
        },
        explanation:
          "Do client gửi byte ứng dụng 0-RTT trước khi nhận được một nonce mới từ server (`ServerHello`), kẻ tấn công có thể bắt và phát lại gói 0-RTT đó—khiến nó không an toàn cho các request không idempotent.",
      },
      "tls-q5": {
        conceptTag: "Kết thúc TLS (Termination)",
        question:
          "Trong kiến trúc web production, vì sao TLS thường được kết thúc tại Edge Load Balancer / Reverse Proxy thay vì bên trong từng tiến trình backend worker?",
        options: {
          a: {
            text: "Nó tập trung hóa việc xoay vòng chứng chỉ, tăng tốc phần cứng giải mã và định tuyến L7 / kiểm tra WAF tại một ranh giới duy nhất.",
          },
          b: {
            text: "Vì các ngôn ngữ backend như Go, Java và Node.js không thể giao tiếp TLS.",
            whyWrong:
              "Mọi runtime backend lớn đều có ngăn xếp TLS trưởng thành; tập trung hóa là lựa chọn về vận hành và kiến trúc.",
          },
          c: {
            text: "Vì kết thúc TLS tại Load Balancer xóa bỏ hoàn toàn nhu cầu bảo mật mạng nội bộ.",
            whyWrong:
              "Môi trường Zero-trust thường mã hóa lại các chặng nội bộ (mTLS) thay vì tin cậy mù quáng mạng nội bộ.",
          },
          d: {
            text: "Vì HTTP/2 chỉ chạy được ở dạng văn bản rõ bên trong trung tâm dữ liệu.",
            whyWrong:
              "HTTP/2 hoạt động tốt trên cả TLS (`h2`) lẫn văn bản rõ (`h2c`).",
          },
        },
        explanation:
          "Kết thúc TLS ở biên giúp đơn giản hóa quản lý vòng đời chứng chỉ (ACME/xoay vòng secret), cho phép kiểm tra L7 WAF/định tuyến và giữ việc mở rộng backend worker gọn nhẹ—trong khi mTLS tùy chọn bảo vệ các chặng nội bộ.",
      },
    },
    realWorldUseCases: [
      {
        system: "HTTPS trình duyệt với TLS 1.3 + Tự động hóa ACME Let's Encrypt",
        scenario:
          "Các website hiện đại phục vụ 100% lưu lượng qua HTTPS kèm tự động gia hạn chứng chỉ X.509 chu kỳ 90 ngày và bắt tay TLS 1.3 1-RTT.",
        whyItFits:
          "Loại bỏ nguy cơ đánh cắp thông tin đăng nhập/phiên qua đường truyền rõ và giảm thời gian tải trang trên di động đi 1 RTT đầy đủ so với TLS 1.2.",
      },
      {
        system: "Mutual TLS giữa các dịch vụ (mTLS trong Envoy / Istio)",
        scenario:
          "Cả microservice gọi và nhận đều xuất trình chứng chỉ SPIFFE X.509 ngắn hạn trên các kết nối HTTP/2 trong pool.",
        whyItFits:
          "Xác thực danh tính bên gọi bằng mật mã trong mạng cụm zero-trust trong khi Keep-Alive khấu hao chi phí bắt tay.",
      },
    ],
    tradeOffs: {
      pros: [
        "Bảo vệ tính bí mật, tính toàn vẹn và tính xác thực đầu cuối qua các mạng công cộng và mạng dùng chung không đáng tin cậy.",
        "TLS 1.3 cắt giảm một nửa RTT bắt tay lạnh và ép buộc Forward Secrecy theo mặc định.",
      ],
      cons: [
        "Cộng thêm 1–2 RTT trên các kết nối TCP lạnh trừ khi kết hợp với Keep-Alive pooling hoặc QUIC.",
        "Cấu hình sai chứng chỉ hoặc quên gia hạn gây lỗi cứng phía client ngay lập tức.",
      ],
      useWhen:
        "Luôn luôn—cho mọi endpoint web công khai, API và các chặng giao tiếp nội bộ nhạy cảm giữa các dịch vụ.",
      avoidWhen:
        "Không bao giờ tắt TLS trên lưu lượng công khai; chỉ bỏ TLS nội bộ bên trong IPC/loopback một máy chủ được cô lập chặt chẽ nếu chi phí mTLS đã được đo đạc và không cần thiết.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng RTT nền 40 ms so sánh TLS 1.2 lạnh (tổng 3 RTT), TLS 1.3 lạnh (tổng 2 RTT) và Keep-Alive ấm trong pool (0 RTT bắt tay).",
        "Giả định chứng chỉ X.509 hợp lệ đáng tin cậy mà không gặp lỗi thiếu OCSP stapling hay phải tải chứng chỉ trung gian AIA.",
      ],
      limitations: [
        "Không mô tả TLS 1.3 0-RTT PSK resumption, chứng chỉ client mTLS hoặc sự khác biệt chi phí CPU giữa các bộ mã cipher.",
        "Giả định TLS chạy trên TCP thay vì TLS 1.3 tích hợp sẵn trong QUIC.",
      ],
      disclaimer:
        "Số lượng RTT bắt tay phản ánh luồng chuẩn của RFC 5246 (TLS 1.2) và RFC 8446 (TLS 1.3); độ trễ thực tế còn phụ thuộc vào kiểm tra OCSP và bộ đệm session ticket.",
    },
    references: {
      "ref-rfc8446-tls13": {
        title: "RFC 8446: The Transport Layer Security (TLS) Protocol Version 1.3",
        note: "Đặc tả chuẩn mực của TLS 1.3 định nghĩa bắt tay KeyShare 1-RTT, các bộ mã AEAD và cảnh báo tấn công phát lại 0-RTT.",
      },
      "ref-mdn-tls": {
        title: "Transport Layer Security (TLS) — MDN Web Docs",
        note: "Hướng dẫn thực tiễn về chuỗi chứng chỉ X.509, bộ mã cipher và Forward Secrecy.",
      },
    },
  },

  // =========================================================================
  // 7. REST APIs
  // =========================================================================
  "t1-07-rest-apis": {
    title: "REST APIs",
    subtitle:
      "Mô hình hóa tài nguyên, tính an toàn & lũy đẳng của phương thức HTTP, và bảo vệ retry POST khỏi ghi trùng",
    summary:
      "Khám phá lý do timeout mạng khiến client mù mờ không biết server đã commit thay đổi hay chưa, so sánh ngữ nghĩa retry của `PUT` vs. `POST`, và bảo vệ thao tác tạo thanh toán/đơn hàng bằng header `Idempotency-Key` tường minh.",
    learningObjectives: [
      "Phân loại các phương thức HTTP (`GET`, `HEAD`, `PUT`, `DELETE`, `POST`, `PATCH`) theo đảm bảo an toàn (safety) và lũy đẳng (idempotency) theo RFC 9110.",
      "Giải thích vì sao một phản hồi `201 Created` bị rơi tạo ra cái bẫy mơ hồ khiến việc retry một `POST` thông thường thực thi trùng lặp tác dụng phụ.",
      "Triển khai khử trùng lặp `Idempotency-Key` phía server (cache theo khóa + kiểm tra nguyên tử trong DB) để giúp retry `POST` trở nên an toàn.",
    ],
    theorySections: {
      "rest-resource-semantics": {
        heading: "Tài nguyên, Phương thức thống nhất và An toàn vs. Lũy đẳng",
        summary:
          "REST mô hình hóa trạng thái như các tài nguyên có địa chỉ được thao tác thông qua các động từ HTTP chuẩn hóa với hợp đồng retry rõ ràng.",
        body: "RESTful API định danh các thực thể nghiệp vụ qua URI (như `/orders/ord-42` hoặc `/payments`) và biểu diễn hành động bằng động từ và mã trạng thái HTTP chuẩn. Hai tính chất toán học quy định cách proxy và client được phép thử lại khi lỗi: các phương thức **Safe (An toàn)** (`GET`, `HEAD`, `OPTIONS`) cam kết không làm thay đổi trạng thái; các phương thức **Idempotent (Lũy đẳng)** (`GET`, `PUT`, `DELETE`) đảm bảo việc thực thi request 1 lần hay 10 lần đều để lại server ở đúng một trạng thái cuối cùng giống hệt nhau. Mặc định `POST` không an toàn cũng không lũy đẳng—mỗi lần `POST /payments` tạo ra một tài nguyên hoặc khoản thu mới.",
        keyPoints: [
          "`PUT /orders/ord-42` thay thế toàn bộ trạng thái tại một URI đã biết, nên retry sau timeout vẫn chỉ để lại 1 đơn hàng nhất quán.",
          "`POST /payments` nối thêm một tài nguyên mới; retry mù quáng khi timeout sẽ gây tính tiền hai lần hoặc tạo dòng trùng.",
          "Các mã trạng thái có ngữ nghĩa rõ ràng (`200`, `201`, `400`, `404`, `409`, `422`, `429`, `503`) báo cho client biết khi nào việc retry có ý nghĩa.",
        ],
      },
      "rest-idempotency-keys": {
        heading: "Giải quyết sự mơ hồ khi timeout phản hồi bằng Idempotency Keys",
        summary:
          "Khi server đã commit ghi nhưng phản hồi `201` bị rơi trên đường truyền, một `Idempotency-Key` cho phép server phát lại kết quả cũ thay vì thực thi lại.",
        body: "Mạng phân tán luôn gặp lỗi từng phần (partial failure): client gửi `POST /payments`, API Gateway commit 1 khoản thu vào database, rồi gói phản hồi `201 Created` bị rơi trước khi tới được client. Client chỉ thấy một lỗi timeout—nó không thể phân biệt giữa 'server sập trước khi chạy' và 'server đã thành công nhưng phản hồi bị mất'. Bằng cách để client sinh một UUID duy nhất trong header `Idempotency-Key` trước lần thử đầu tiên và lặp lại chính xác khóa đó ở các lần retry, server lưu `(idempotency_key, request_hash, response)` một cách nguyên tử cùng giao dịch ghi DB và phát lại mã `201` đã cache khi gặp retry—giữ nguyên số lượng ghi DB ở mức 1.",
        keyPoints: [
          "Sinh một `Idempotency-Key` cho mỗi hành động logic của người dùng, KHÔNG sinh UUID mới bên trong vòng lặp retry.",
          "Kiểm tra để chắc chắn payload của lần retry khớp với mã băm (request hash) ban đầu (trả về `422`/`409` nếu ai đó tái sử dụng khóa với tham số khác).",
          "Lưu bền vững bản ghi idempotency một cách nguyên tử cùng thao tác nghiệp vụ (chung DB transaction hoặc distributed lock) để tránh kẽ hở tranh chấp.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Commit request ban đầu",
        "Rớt gói timeout phản hồi",
        "Xử lý retry lũy đẳng",
      ],
      challengeTargetSummary: "Bảo vệ retry POST bằng header Idempotency-Key",
    },
    guidedSteps: {
      "rest-step-1": {
        title: "Kích hoạt lỗi tính tiền hai lần trên POST không bảo vệ",
        instruction:
          "Giữ HTTP Method ở POST và Idempotency-Key Header ở OFF, sau đó bước qua sự cố timeout phản hồi và retry.",
        recommendedAction:
          "Bước từ #1 đến #3 với POST và Idempotency-Key OFF.",
        observationPrompt:
          "Quan sát Bước 2 làm rơi phản hồi `201` sau khi DB đã commit 1 khoản thu—sau đó Bước 3 retry mù quáng và gây ra `2 (BROKEN INVARIANT)` khoản thu.",
      },
      "rest-step-2": {
        title: "So sánh tính lũy đẳng tự nhiên với PUT",
        instruction:
          "Chuyển HTTP Method sang PUT (giữ Idempotency-Key OFF) và bước qua cùng kịch bản retry sau timeout.",
        recommendedAction: "Chọn PUT và bước tới #3.",
        observationPrompt:
          "Vì `PUT /orders/ord-42` thay thế một URI tài nguyên xác định, việc retry tạo ra đúng 1 trạng thái cuối cùng mà không gây tác dụng phụ trùng lặp.",
      },
      "rest-step-3": {
        title: "Bảo vệ các lần retry POST bằng Idempotency-Key",
        instruction:
          "Chuyển lại sang POST, bật Idempotency-Key Header: ON, và bước qua phần xử lý retry.",
        recommendedAction:
          "Chọn POST, bật Idempotency-Key Header ON, và đi tới Bước #3.",
        observationPrompt:
          "API Gateway nhận ra `Idempotency-Key: k-91`, bỏ qua bước thực thi lại khoản thu, và phát lại mã `201` đã lưu—giữ nguyên `Final DB Charges: 1 (Safe)`.",
      },
    },
    experiments: {
      "rest-exp-post-dup": {
        title: "Rủi ro retry POST không được bảo vệ",
        hypothesis:
          "Retry một request `POST /payments` sau timeout phản hồi mà thiếu `Idempotency-Key` sẽ commit hai khoản thu vào database.",
        controlsToAdjust: ["Method: POST", "Idempotency-Key Header: OFF"],
        expectedObservation:
          "Bước 3 kết thúc ở `DUPLICATE MUTATION` với `DB Final Mutations: 2 (Duplicate)`.",
        takeaway:
          "Client không bao giờ được phép retry mù quáng các request `POST` thuần túy khi chưa có cơ chế bảo vệ lũy đẳng phía server.",
      },
      "rest-exp-idempotency-key": {
        title: "Khử trùng lặp các lần retry POST bằng Idempotency-Key",
        hypothesis:
          "Đính kèm một `Idempotency-Key` nhất quán vào `POST /payments` cho phép retry an toàn sau khi mất phản hồi với đúng 1 lượt ghi database.",
        controlsToAdjust: ["Method: POST", "Idempotency-Key Header: ON"],
        expectedObservation:
          "Bước 3 hoàn tất với `SAFE RETRY`, phát lại phản hồi đã lưu và giữ `Final DB Charges: 1 (Safe)`.",
        takeaway:
          "Kết hợp header `Idempotency-Key` với retry exponential-backoff có giới hạn mang lại ngữ nghĩa ghi tối đa một lần (at-most-once) cho các API thanh toán và đơn hàng trên mạng không tin cậy.",
      },
    },
    challenge: {
      title: "Giúp retry POST an toàn với Idempotency-Key",
      prompt:
        "Giữ phương thức HTTP ở `POST`, bật header `Idempotency-Key`, và bước qua kịch bản retry khi rơi phản hồi để xác minh chỉ có 1 lượt ghi được lưu.",
      hints: [
        "Đảm bảo đang chọn 'POST' (không phải PUT).",
        "Nhấn 'Idempotency-Key Header' cho tới khi hiển thị ON, sau đó bước tới Bước #3.",
      ],
      successMessage:
        "Bảo toàn khoản thu đúng một lần! `Idempotency-Key` của bạn đã biến một sự cố timeout mạng mơ hồ thành một lần retry an toàn, được khử trùng lặp.",
    },
    nodeExplanations: {
      "rest-client": {
        label: "REST API Client",
        role: "Sinh một UUID `Idempotency-Key` cho mỗi thao tác thanh toán/hành động của người dùng và tái sử dụng đúng khóa đó qua các lần retry timeout.",
        healthyBehavior:
          "Retry các lỗi `429`/`503`/timeout bằng exponential backoff + jitter sử dụng nguyên vẹn `Idempotency-Key` đã giữ.",
        failureMode:
          "Sinh một khóa mới ở mỗi lần retry—hoặc retry các lỗi validation `400 Bad Request`—sẽ phá hỏng khử trùng lặp và lãng phí tài nguyên.",
        tuningTip:
          "Chỉ retry các lỗi mạng/timeout/`429`/`503` mang tính tạm thời; tuyệt đối không tự động retry `400`/`401`/`403`/`422`.",
      },
      "api-gateway": {
        label: "API Gateway & Idempotency Store",
        role: "Kiểm tra `(tenant_id, idempotency_key)` trước khi chạy logic nghiệp vụ và cache lại HTTP status + body cuối cùng.",
        healthyBehavior:
          "Commit bản ghi idempotency và bút toán sổ cái nghiệp vụ một cách nguyên tử, trả về `409 Conflict` nếu một request trùng vẫn đang chạy dở.",
        failureMode:
          "Lưu idempotency key chỉ trong bộ nhớ cục bộ của tiến trình sẽ làm gãy khử trùng lặp khi lần retry rơi sang một bản sao backend khác.",
        tuningTip:
          "Lưu bảng idempotency bằng ràng buộc unique của PostgreSQL hoặc Redis `SET NX` + dự phòng unique ở DB với TTL 24h.",
      },
    },
    quiz: {
      "rest-q1": {
        conceptTag: "Tính lũy đẳng HTTP",
        question:
          "Theo ngữ nghĩa HTTP trong RFC 9110, tổ hợp phương thức nào sau đây đều được định nghĩa là lũy đẳng (idempotent)?",
        options: {
          a: {
            text: "`GET`, `POST`, `PUT`",
            whyWrong:
              "`POST` được định nghĩa rõ ràng là KHÔNG lũy đẳng vì gửi lặp lại có thể tạo ra nhiều tài nguyên hoặc khoản thu.",
          },
          b: {
            text: "`GET`, `PUT`, `DELETE`",
          },
          c: {
            text: "`POST`, `PATCH`, `CONNECT`",
            whyWrong:
              "Cả `POST` và `PATCH` đều không được đảm bảo tính lũy đẳng trong ngữ nghĩa HTTP tổng quát.",
          },
          d: {
            text: "Chỉ có `GET`",
            whyWrong: "`PUT` và `DELETE` cũng được định nghĩa là lũy đẳng.",
          },
        },
        explanation:
          "`GET` (an toàn & lũy đẳng), `PUT` (thay thế trạng thái đích) và `DELETE` (xóa tài nguyên đích) đều để lại trạng thái server giống hệt nhau dù thực thi 1 lần hay N lần giống nhau.",
      },
      "rest-q2": {
        conceptTag: "Thiết kế Idempotency Key",
        question:
          "Một ứng dụng thanh toán di động retry lời gọi `POST /payments` bị timeout 3 lần. UUID của `Idempotency-Key` phải được sinh ra ở đâu?",
        options: {
          a: {
            text: "Bên trong hàm bọc HTTP retry ngay trước khi gửi mỗi lần thử",
            whyWrong:
              "Sinh một khóa mới ở mỗi lần retry khiến mọi lần thử trông như một giao dịch thanh toán mới tinh, gây trừ tiền 3 lần.",
          },
          b: {
            text: "Một lần duy nhất cho mỗi ý định thanh toán logic (ví dụ lúc người dùng chạm 'Thanh toán'), và giữ nguyên không đổi qua mọi lần retry của hành động đó",
          },
          c: {
            text: "Trên server bên trong header phản hồi `201 Created`",
            whyWrong:
              "Nếu phản hồi `201` bị rơi trên đường truyền, client sẽ không bao giờ nhận được khóa để gắn vào lần retry.",
          },
          d: {
            text: "Bên trong bản ghi DNS TXT của tên miền API",
            whyWrong:
              "Bản ghi DNS là metadata toàn cục của tên miền và không thể sinh khóa cho từng giao dịch của client.",
          },
        },
        explanation:
          "Client phải tạo `Idempotency-Key` một lần cho ý định logic của người dùng và gắn chính xác khóa đó vào lần gọi đầu tiên cũng như mọi lần retry sau đó.",
      },
      "rest-q3": {
        conceptTag: "Retry đồng thời",
        question:
          "Hai request `POST /payments` giống hệt nhau mang cùng `Idempotency-Key` đến cùng một lúc—trong khi request đầu tiên vẫn đang xử lý lời gọi ngân hàng chậm. Server nên trả về gì cho request thứ hai?",
        options: {
          a: {
            text: "`409 Conflict` (hoặc `425 Too Early`) báo hiệu một thao tác với khóa đó hiện đang được xử lý",
          },
          b: {
            text: "Thực thi lời gọi ngân hàng lần thứ hai và lấy kết quả của bên nào xong trước",
            whyWrong:
              "Thực thi cả hai đồng thời sẽ gây trừ tiền hai lần tại hệ thống xử lý thanh toán phía sau.",
          },
          c: {
            text: "`200 OK` kèm JSON rỗng dù thanh toán chưa hoàn tất",
            whyWrong:
              "Trả về `200 OK` giả trước khi xong có thể đánh lừa client giao hàng cho một giao dịch sau đó bị từ chối.",
          },
          d: {
            text: "Tắt ngay tiến trình API Gateway",
            whyWrong:
              "Làm sập gateway sẽ đánh sập dịch vụ của toàn bộ người dùng khác.",
          },
        },
        explanation:
          "Theo dõi trạng thái khóa `in_progress` cho từng `Idempotency-Key` giúp server từ chối gọn gàng các bản trùng lặp đồng thời bằng `409 Conflict` cho tới khi request đầu tiên lưu xong kết quả cuối.",
      },
      "rest-q4": {
        conceptTag: "Mã trạng thái HTTP",
        question:
          "Mã trạng thái HTTP nào từ một REST API cho biết payload request của client không vượt qua kiểm tra hợp lệ nghiệp vụ và KHÔNG nên retry mù quáng với cùng body đó?",
        options: {
          a: {
            text: "`422 Unprocessable Content` (hoặc `400 Bad Request`)",
          },
          b: {
            text: "`503 Service Unavailable`",
            whyWrong:
              "`503` báo hiệu quá tải/không sẵn sàng tạm thời và *thường* đủ điều kiện để retry có backoff.",
          },
          c: {
            text: "`504 Gateway Timeout`",
            whyWrong:
              "`504` báo hiệu timeout từ tầng sau và có thể retry được khi đã có bảo vệ lũy đẳng.",
          },
          d: {
            text: "`429 Too Many Requests`",
            whyWrong:
              "`429` yêu cầu client giảm tốc và thử lại sau khoảng thời gian `Retry-After`.",
          },
        },
        explanation:
          "Các lỗi validation mang tính tất định từ client (`400`, `422`) sẽ luôn thất bại y hệt mãi mãi trừ khi client sửa dữ liệu đầu vào; retry mù quáng các lỗi này chỉ tự tạo bão retry vô ích.",
      },
      "rest-q5": {
        conceptTag: "An toàn tái sử dụng khóa",
        question:
          "Điều gì xảy ra nếu một client có lỗi gửi `POST /payments` với `amount: 100` dùng `Idempotency-Key: k-91`, rồi vô tình dùng lại `k-91` cho một payload khác là `amount: 500`?",
        options: {
          a: {
            text: "Server nên băm các tham số request ban đầu đi kèm với `k-91` và từ chối việc dùng lại lệch tham số bằng mã `422` hoặc `400`.",
          },
          b: {
            text: "Server nên âm thầm trừ $500 và ghi đè lên biên lai $100.",
            whyWrong:
              "Âm thầm thay đổi hoặc trả về biên lai $100 cho một giao dịch $500 sẽ làm sai lệch hạch toán tài chính.",
          },
          c: {
            text: "HTTP tự động cộng gộp cả hai số tiền thành $600.",
            whyWrong: "HTTP không có cơ chế gộp ngữ nghĩa payload tích hợp sẵn.",
          },
          d: {
            text: "TCP từ chối gói tin vì kích thước payload đã thay đổi.",
            whyWrong:
              "Mỗi HTTP request độc lập ở tầng TCP và TCP không bao giờ đọc các trường JSON.",
          },
        },
        explanation:
          "Middleware idempotency chuẩn production lưu một chuỗi băm mật mã (digest) của phương thức, đường dẫn và body cùng với khóa, từ chối các lỗi dùng nhầm tham số thay vì âm thầm trả lại biên lai cũ.",
      },
    },
    realWorldUseCases: [
      {
        system: "Stripe Payments API (Chuẩn `Idempotency-Key`)",
        scenario:
          "Các đơn vị bán hàng đính kèm `Idempotency-Key: <uuid>` trên các lời gọi `POST /v1/charges` và `/v1/payment_intents` qua backend di động và web.",
        whyItFits:
          "Triệt tiêu trừ tiền hai lần khi mạng di động chập chờn, proxy timeout và retry từ webhook/worker trong khi vẫn phát lại nguyên vẹn phản hồi cũ.",
      },
      {
        system: "REST API mặt phẳng điều khiển của GitHub / Cloud",
        scenario:
          "Tạo tài nguyên và cập nhật cấu hình dùng `PUT` để thay thế tài nguyên tất định và dùng token idempotency tường minh cho các luồng `POST`.",
        whyItFits:
          "Ngữ nghĩa động từ HTTP rõ ràng cho phép các SDK chuẩn và reverse proxy suy luận chính xác khi nào retry là an toàn.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tận dụng tối đa hạ tầng HTTP caching, mã trạng thái, proxy và công cụ phổ quát mà không cần giao thức riêng.",
        "Hỗ trợ `Idempotency-Key` tường minh mang lại tác dụng phụ an toàn tối đa một lần (at-most-once) trên mạng không tin cậy.",
      ],
      cons: [
        "Đòi hỏi lưu trữ phía server, dọn dẹp hết hạn (ví dụ TTL 24h) và gắn kết giao dịch nguyên tử cho các khóa idempotency.",
        "Payload REST dạng văn bản/JSON có thể chịu chi phí serialization cao hơn gRPC nhị phân đối với các mạng microservice nội bộ dày đặc.",
      ],
      useWhen:
        "Thiết kế API công khai, tích hợp đối tác, webhook hoặc backend CRUD/giao dịch nơi sự rõ ràng, dễ debug và retry an toàn đóng vai trò quan trọng.",
      avoidWhen:
        "Streaming các khung nhị phân hai chiều tần suất cao hoặc cần schema RPC nội bộ siêu gọn—hãy cân nhắc WebSockets, SSE hoặc gRPC.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng sự cố rớt mạng chỉ xảy ra trên chặng phản hồi `201/200` sau khi API Gateway đã commit thay đổi vào database.",
        "Giả định các khóa idempotency được lưu trong một kho bền vững dùng chung mà mọi instance API gateway đều nhìn thấy.",
      ],
      limitations: [
        "Không mô tả tranh chấp khóa đang xử lý đồng thời (`409 Conflict`) hay cơ chế từ chối lệch mã băm request.",
        "Chỉ mô phỏng `POST` vs. `PUT`; không bao gồm `PATCH`, ETag (`If-Match` optimistic concurrency) hay backoff theo `429 Retry-After`.",
      ],
      disclaimer:
        "Triển khai idempotency thực tế phải xử lý cả trường hợp crash ở giữa lời gọi bên thứ ba bên ngoài và commit database cục bộ bằng các mẫu outbox/saga.",
    },
    references: {
      "ref-rfc9110-methods": {
        title:
          "RFC 9110: HTTP Semantics — Mục 9.2 (Safe & Idempotent Methods)",
        note: "Định nghĩa chính thức về tính an toàn (`GET`, `HEAD`) và tính lũy đẳng (`PUT`, `DELETE`) của các phương thức HTTP.",
      },
      "ref-ietf-idempotency-key": {
        title: "The Idempotency-Key HTTP Header Field (IETF HTTPAPI Draft)",
        note: "Chuẩn hóa việc phát lại request/response của `Idempotency-Key`, lỗi lệch dấu vân tay (fingerprint mismatch) và xử lý request trùng đang chạy.",
      },
    },
  },

  // =========================================================================
  // 8. WebSocket vs SSE vs Polling
  // =========================================================================
  "t1-08-websocket-vs-sse-vs-polling": {
    title: "WebSocket vs SSE vs Polling",
    subtitle:
      "So sánh short polling, long polling, Server-Sent Events (SSE) và WebSocket song công toàn phần",
    summary:
      "Đối chiếu bốn kiến trúc truyền tin thời gian thực—Short Polling, Long Polling, Server-Sent Events (SSE) và WebSockets—về tính chiều truyền, chi phí HTTP header, khôi phục khi mất kết nối và mức độ tương thích với proxy.",
    learningObjectives: [
      "So sánh độ trễ tin nhắn, chi phí request lãng phí và tần suất đóng/mở kết nối giữa Short Polling, Long Polling, SSE và WebSockets.",
      "Giải thích vì sao Server-Sent Events (`text/event-stream`) vượt trội cho các luồng đẩy một chiều từ server tới client (như stream token LLM) với cơ chế nối lại sẵn có `Last-Event-ID`.",
      "Xác định khi nào thực sự cần WebSocket song công toàn phần (`101 Switching Protocols`) so với khi nào SSE + HTTP `POST` chuẩn đơn giản và bền vững hơn.",
    ],
    theorySections: {
      "realtime-polling-spectrum": {
        heading:
          "Short Polling vs. Long Polling: Vì sao cơ chế kéo (Pull) gây lãng phí tài nguyên",
        summary:
          "Short polling theo chu kỳ hẹn giờ làm ngập server bằng các phản hồi rỗng; long polling cắt bỏ phản hồi rỗng nhưng vẫn tạo vòng quay đóng/mở HTTP request cho từng sự kiện.",
        body: "HTTP chuẩn hoạt động theo mô hình client khởi tạo request–response. Với **Short Polling**, client hỏi `GET /messages` mỗi 1–5 giây: phần lớn phản hồi trả về rỗng (`90%+` lời gọi lãng phí), trong khi tốc độ nhận tin thời gian thực bị trễ trung bình bằng một nửa chu kỳ polling. **Long Polling** cải thiện độ tươi mới bằng cách để server giữ mở HTTP request cho tới khi có sự kiện mới (hoặc chạm timeout 30s). Tuy nhiên, ngay khi server trả về `200 OK`, client lập tức phải mở một HTTP request mới—gây ra tình trạng đóng/mở request liên tục và tốn chi phí header trên các luồng tần suất cao.",
        keyPoints: [
          "Short Polling đánh đổi sự lãng phí băng thông/CPU cao để lấy cách triển khai backend phi trạng thái cực kỳ đơn giản.",
          "Long Polling đạt độ trễ thấp với các sự kiện thưa thớt, nhưng khi tin nhắn dồn dập sẽ gây bão kết nối lại.",
          "Cả hai kiểu polling đều lặp lại toàn bộ HTTP header và cookie trong mỗi chu kỳ.",
        ],
      },
      "realtime-sse-vs-ws": {
        heading: "SSE (Server-Sent Events) vs. WebSockets song công toàn phần",
        summary:
          "SSE truyền các sự kiện UTF-8 gọn gàng qua HTTP chuẩn; WebSockets nâng cấp TCP thành một đường ống khung nhị phân/văn bản hai chiều.",
        body: "**Server-Sent Events (SSE)** giữ mở một phản hồi HTTP chuẩn duy nhất với `Content-Type: text/event-stream`. Server đẩy các khung `data:` UTF-8 mà client không cần poll lại, và trình duyệt tự động kết nối lại kèm gửi `Last-Event-ID` để nhận tiếp các sự kiện bị lỡ—ngoài ra SSE chạy mượt mà trên ghép kênh HTTP/2. **WebSockets** (`RFC 6455`) gửi một lệnh HTTP `Upgrade: websocket` (`101 Switching Protocols`) để chuyển đổi socket TCP thành kênh **song công toàn phần (full-duplex)** với header khung siêu gọn chỉ 2–6 byte. Dùng WebSockets khi cả client và server đều phải truyền liên tục tin nhắn tần suất cao hoặc nhị phân cùng lúc (bảng trắng cộng tác, game nhiều người chơi, sổ lệnh giao dịch); dùng SSE khi dữ liệu chủ yếu chảy từ server -> client (token chat AI, dashboard trực tiếp, thông báo) và thỉnh thoảng đầu vào từ client chỉ cần dùng lệnh `POST` thông thường.",
        keyPoints: [
          "SSE truyền một chiều (server -> client), chỉ hỗ trợ văn bản UTF-8, tự động nối lại qua `EventSource` và chạy tốt trên HTTP/2.",
          "WebSockets truyền hai chiều đồng thời và hỗ trợ nhị phân, nhưng đòi hỏi tự viết heartbeat ping, logic nối lại/tiếp tục và hỗ trợ `Upgrade` có trạng thái từ L7 proxy.",
          "Cả SSE và WebSockets đều giữ mở socket lâu dài, chuyển bài toán hoạch định năng lực từ RPS sang số lượng file descriptor mở đồng thời và bộ nhớ.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Thiết lập kết nối luồng",
        "Đẩy tin thời gian thực",
        "So sánh chi phí phụ trội",
      ],
      challengeTargetSummary:
        "Chuyển sang streaming SSE và truy vết quá trình đẩy sự kiện",
    },
    guidedSteps: {
      "rt-step-1": {
        title: "So sánh chi phí phụ trội của Short Poll vs. Long Poll",
        instruction:
          "Chọn Short Poll, kiểm tra các lượt poll rỗng & khoảng trễ dữ liệu cũ, sau đó chuyển sang Long Poll để quan sát vòng quay giữ-và-kết-nối-lại.",
        recommendedAction:
          "Bước qua Short Poll và Long Poll trong mục Transport Controls.",
        observationPrompt:
          "Lưu ý Short Poll chịu khoảng trễ dữ liệu cũ lên tới 1000 ms và >90% lời gọi lãng phí, trong khi Long Poll vẫn kích hoạt 1 chu kỳ HTTP request đầy đủ cho mỗi tin nhắn được giao.",
      },
      "rt-step-2": {
        title: "Kiểm tra nâng cấp WebSocket song công toàn phần",
        instruction:
          "Chọn WebSocket và bước từ bước nâng cấp `101 Switching Protocols` tới các khung dữ liệu hai chiều đồng thời.",
        recommendedAction: "Nhấn WebSocket và kiểm tra Bước #1 và #2.",
        observationPrompt:
          "Sau một lần nâng cấp HTTP duy nhất, cả Client và Server đều truyền các khung nhị phân hoặc JSON đồng thời chỉ với header 2–6 byte.",
      },
      "rt-step-3": {
        title: "Chuyển sang SSE và truy vết luồng đẩy (Push Streaming)",
        instruction:
          "Chọn SSE (`text/event-stream`) và bước tới khung sự kiện được đẩy xuống.",
        recommendedAction: "Nhấn SSE và đi tới Bước #2 (`PUSH EVENT`).",
        observationPrompt:
          "Xem cách SSE đẩy sự kiện ngay lập tức qua HTTP/2 chuẩn mà không cần `101 Upgrade` hay client phải poll lại, đồng thời hỗ trợ nối lại qua `Last-Event-ID`.",
      },
    },
    experiments: {
      "rt-exp-polling-waste": {
        title: "So sánh độ trễ & lãng phí: Polling vs. Push",
        hypothesis:
          "Chuyển từ Short Poll sang SSE sẽ cắt độ trễ giao tin từ khoảng trống polling ~1000 ms xuống một chặng đẩy server push ~10 ms trong khi xóa bỏ toàn bộ các lượt poll HTTP rỗng.",
        controlsToAdjust: ["Transport Mode: Short Poll -> SSE"],
        expectedObservation:
          "Short Poll hiển thị `90%+ WastedCalls` và khoảng trễ `1000 ms`; SSE hiển thị `Zero Client Re-Poll` và độ trễ đẩy `10ms one-way`.",
        takeaway:
          "Không bao giờ dùng short polling 1s liên tục khi cần độ tươi mới thời gian thực—nó đốt CPU server và pin thiết bị di động phần lớn chỉ để trả về các phản hồi rỗng.",
      },
      "rt-exp-sse-vs-ws": {
        title: "SSE một chiều vs. WebSocket hai chiều",
        hypothesis:
          "SSE cung cấp push streaming qua HTTP chuẩn mà không cần nâng cấp giao thức, trong khi WebSockets đòi hỏi `101 Switching Protocols` để mở khóa luồng song công client+server.",
        controlsToAdjust: ["Transport Mode: SSE vs WebSocket"],
        expectedObservation:
          "SSE giữ nguyên trong `HTTP/2 STREAM` (`Server -> Client Only`), trong khi WebSocket chuyển sang `101 Switching Protocols` (`Full-Duplex Bidirectional`).",
        takeaway:
          "Chọn SSE khi đầu vào của client là các lệnh `POST` không thường xuyên (như prompt chat AI) và chọn WebSockets khi cả hai bên cùng stream lưu lượng nhị phân/văn bản tốc độ cao.",
      },
    },
    challenge: {
      title: "Truy vết quá trình đẩy Server-Sent Events (SSE)",
      prompt:
        "Chuyển trình khám phá thời gian thực sang SSE (`text/event-stream`) và bước qua tới khung sự kiện được server đẩy xuống.",
      hints: [
        "Nhấn nút 'SSE' trên thanh điều khiển Controls.",
        "Đi tới Bước #2 (`data: {token: 'hello'}`) để kiểm tra sự kiện được đẩy xuống.",
      ],
      successMessage:
        "Đã truy vết xong luồng SSE! Bạn đã quan sát cơ chế đẩy từ server tới client chi phí thấp qua HTTP chuẩn mà không cần độ phức tạp của nâng cấp WebSocket.",
    },
    nodeExplanations: {
      "rt-client": {
        label: "Browser / Mobile Client",
        role: "Mở `EventSource('/stream')` (SSE) hoặc `new WebSocket('wss://...')` và đồng bộ các sự kiện được đẩy xuống vào trạng thái UI.",
        healthyBehavior:
          "Duy trì một luồng bền vững cho mỗi phiên và khôi phục mượt mà bằng `Last-Event-ID` (SSE) hoặc con trỏ thứ tự (WS).",
        failureMode:
          "Nếu thiếu backoff có jitter khi kết nối lại, một sự cố chớp nhoáng của server sẽ khiến hàng nghìn client nối lại cùng lúc (hiệu ứng bầy đàn - thundering herd).",
        tuningTip:
          "Lưu ý rằng trình duyệt giới hạn kết nối SSE trên HTTP/1.1 ở mức ~6 kết nối mỗi tên miền—luôn phục vụ SSE qua HTTP/2 để các luồng được ghép kênh.",
      },
      "rt-edge-server": {
        label: "Streaming Edge / Gateway",
        role: "Giữ mở các socket đồng thời, tắt bộ đệm phản hồi của proxy (`X-Accel-Buffering: no`) và phát tán (fan out) các sự kiện pub/sub.",
        healthyBehavior:
          "Đẩy ngay lập tức từng sự kiện `data:` hoặc khung WS với độ trễ phát tán dưới 15 ms.",
        failureMode:
          "Bộ đệm mặc định của NGINX/proxy hoặc idle read timeout ngắn 60s sẽ âm thầm làm nghẽn hoặc cắt đứt các luồng SSE/WS đang yên ắng.",
        tuningTip:
          "Phát định kỳ các dòng ghi chú `: heartbeat` (SSE) hoặc khung `PING`/`PONG` của WebSocket mỗi 15–30s để các NAT gateway và proxy không ngắt socket nhàn rỗi.",
      },
    },
    quiz: {
      "rt-q1": {
        conceptTag: "SSE vs. WebSocket",
        question:
          "Bạn đang xây dựng một trợ lý chat AI nơi người dùng gửi một prompt và server stream trả về 500 token trong vòng 6 giây. Vì sao SSE thường được ưa chuộng hơn WebSockets ở bài toán này?",
        options: {
          a: {
            text: "Mô hình giao tiếp mang tính bất đối xứng tự nhiên (một `POST` từ client -> luồng token từ server), và SSE chạy qua HTTP/2 chuẩn kèm cơ chế nối lại `Last-Event-ID` có sẵn của trình duyệt.",
          },
          b: {
            text: "WebSockets không thể truyền chuỗi JSON hay văn bản UTF-8.",
            whyWrong:
              "WebSockets hỗ trợ cả văn bản UTF-8 lẫn các khung nhị phân thô.",
          },
          c: {
            text: "SSE đảm bảo không tốn chút bộ nhớ nào trên server cho các kết nối đang mở.",
            whyWrong:
              "Mỗi luồng SSE đang mở vẫn giữ một trạng thái HTTP request/response hoạt động và một file descriptor trên server.",
          },
          d: {
            text: "SSE chạy trên UDP mà không cần TLS.",
            whyWrong: "SSE chạy trên HTTP/HTTPS chuẩn (TCP hoặc QUIC).",
          },
        },
        explanation:
          "Việc stream token của LLM chỉ diễn ra một chiều trong lúc sinh câu trả lời. SSE tránh được rắc rối nâng cấp `101 Upgrade` qua proxy, ghép kênh gọn gàng trên HTTP/2 và có sẵn ngữ nghĩa tự động kết nối lại.",
      },
      "rt-q2": {
        conceptTag: "Bài toán WebSocket",
        question:
          "Ứng dụng nào thực sự xứng đáng dùng WebSockets song công toàn phần thay cho SSE?",
        options: {
          a: {
            text: "Một bảng vẽ thiết kế cộng tác trực tiếp (như Figma) truyền các thay đổi vector & con trỏ nhị phân ở tần số 30 Hz theo cả hai chiều giữa client và server.",
          },
          b: {
            text: "Huy hiệu thông báo tổng hợp email hằng đêm được làm mới mỗi 10 phút.",
            whyWrong:
              "Các cập nhật thưa thớt không cần socket bền vững hai chiều; polling đơn giản hoặc push notification là đủ.",
          },
          c: {
            text: "Phục vụ các tệp CSS tĩnh và logo thương hiệu PNG.",
            whyWrong:
              "Tài nguyên tĩnh thuộc về HTTP `GET` có cache trên CDN, không phải WebSockets.",
          },
          d: {
            text: "Gửi biểu mẫu đặt lại mật khẩu một lần.",
            whyWrong:
              "Biểu mẫu request/response đơn lẻ phù hợp với endpoint REST `POST` chuẩn.",
          },
        },
        explanation:
          "Trình soạn thảo cộng tác, bảng giao dịch thời gian thực và ứng dụng nhiều người chơi hai chiều cần các khung nhị phân chi phí thấp đồng thời theo cả hai chiều—chính là thế mạnh của WebSocket.",
      },
      "rt-q3": {
        conceptTag: "Cạm bẫy của SSE",
        question:
          "Lỗi kinh điển nào xảy ra khi một luồng SSE vô tình được phục vụ dưới HTTP/1.1 thay vì HTTP/2 trong một phiên trình duyệt mở nhiều tab?",
        options: {
          a: {
            text: "Trình duyệt áp đặt giới hạn ~6 kết nối mỗi origin trên HTTP/1.1, nên mở 6 tab có luồng SSE sẽ làm nghẹt sạch mọi lời gọi API `fetch` thông thường tới tên miền đó.",
          },
          b: {
            text: "HTTP/1.1 chuyển đổi mọi sự kiện SSE sang Protobuf nhị phân.",
            whyWrong:
              "HTTP/1.1 vẫn gửi SSE dưới dạng văn bản UTF-8 bình thường; vấn đề nằm ở việc cạn kiệt số lượng socket trên mỗi origin.",
          },
          c: {
            text: "HTTP/1.1 xóa `Last-Event-ID` khỏi bộ nhớ.",
            whyWrong:
              "Header nối lại của `EventSource` hoạt động trên cả HTTP/1.1 lẫn HTTP/2.",
          },
          d: {
            text: "Chứng chỉ TLS của server hết hạn sau 6 sự kiện.",
            whyWrong:
              "Hiệu lực chứng chỉ tính theo thời gian, không liên quan tới số lượng socket của HTTP/1.1.",
          },
        },
        explanation:
          "Dưới HTTP/1.1, trình duyệt chặn trần số socket đồng thời trên mỗi origin (~6). Mỗi luồng SSE đang mở chiếm trọn 1 socket, trong khi HTTP/2 ghép kênh ~100+ luồng lên chỉ 1 kết nối TCP.",
      },
      "rt-q4": {
        conceptTag: "Giới hạn Long Polling",
        question:
          "Vì sao Long Polling suy giảm hiệu năng so với SSE hoặc WebSockets khi một phòng chat nhận 20 tin nhắn mỗi giây?",
        options: {
          a: {
            text: "Mỗi tin nhắn được giao đều đóng HTTP request hiện tại và buộc client phải gửi một `GET` mới tinh kèm đầy đủ HTTP header.",
          },
          b: {
            text: "Long polling không thể truyền mảng JSON.",
            whyWrong:
              "Long polling dùng phản hồi HTTP thông thường và trả về được bất kỳ payload JSON nào.",
          },
          c: {
            text: "Long polling buộc phải chạy lại một vòng dò DNS tuần tự đầy đủ trước mỗi tin nhắn.",
            whyWrong:
              "Kết quả DNS vẫn được cache giữa các lần poll; chi phí phụ trội nằm ở đóng khung HTTP request và lập lịch proxy.",
          },
          d: {
            text: "Long polling chỉ chạy được trên Internet Explorer.",
            whyWrong:
              "Long polling chạy trên mọi HTTP client; nó chỉ quay vòng đóng/mở request quá nhiều khi tốc độ sự kiện cao.",
          },
        },
        explanation:
          "Long polling hoạt động tốt cho các sự kiện hiếm gặp (ví dụ 1 sự kiện mỗi 20s), nhưng khi tin nhắn dồn dập, mỗi lượt trả lời lại phá bỏ lời gọi HTTP logic và lặp lại header/xác thực ở lần poll lại.",
      },
      "rt-q5": {
        conceptTag: "Proxy Buffering & Keepalive",
        question:
          "Trong production, vì sao các kỹ sư gửi định kỳ các ghi chú `: keepalive\n\n` trên luồng SSE hoặc khung `PING`/`PONG` trên WebSockets?",
        options: {
          a: {
            text: "Để ngăn NAT router, tường lửa doanh nghiệp và reverse proxy đóng các kết nối im lặng sau idle timeout (ví dụ 60s), đồng thời phát hiện sớm các client đã chết nửa chừng.",
          },
          b: {
            text: "Để vượt qua yêu cầu mã hóa TLS trên port 443.",
            whyWrong:
              "Heartbeat đi bên trong luồng TLS đã mã hóa và không bao giờ vượt qua lớp mã hóa.",
          },
          c: {
            text: "Để kéo dài thời gian cache DNS TTL.",
            whyWrong:
              "Heartbeat ở tầng ứng dụng không tác động tới giá trị DNS TTL.",
          },
          d: {
            text: "Vì bản thân TCP tự động ngắt mọi socket sau 5 giây.",
            whyWrong:
              "Bản thân TCP giữ các socket im lặng mở vô thời hạn trừ khi tường lửa hoặc proxy trung gian áp đặt idle timeout.",
          },
        },
        explanation:
          "Các Load Balancer (AWS ALB, NGINX, Cloudflare) và NAT của nhà mạng di động thu hồi các kết nối nhàn rỗi sau 60–120s im lặng. Heartbeat nhẹ giữ kết nối sống và phơi bày các đầu cuối đã chết kịp thời.",
      },
    },
    realWorldUseCases: [
      {
        system: "Phản hồi Chat Streaming của OpenAI / Anthropic (SSE)",
        scenario:
          "Client web và API gửi một prompt qua `POST` và tiêu thụ từng phần token tăng dần qua `text/event-stream`.",
        whyItFits:
          "Truyền phát văn bản một chiều từ server tới client chạy trên HTTP/2 chuẩn, đi xuyên tường lửa doanh nghiệp sạch sẽ và tránh chi phí trạng thái của WebSocket.",
      },
      {
        system: "Trạng thái trực tuyến Slack / Discord / Multiplayer (WebSockets)",
        scenario:
          "Client duy trì một socket `wss://` bền vững để gửi chỉ báo đang gõ, tín hiệu thoại và cập nhật hiện diện trong khi nhận tin phát tán tức thì từ các kênh.",
        whyItFits:
          "Chi phí đóng khung nhị phân/JSON thấp 2–6 byte và nhắn tin hai chiều đồng thời trên một kết nối có trạng thái duy nhất.",
      },
    ],
    tradeOffs: {
      pros: [
        "SSE: tương thích HTTP/2 chuẩn, trình duyệt tự động nối lại với `Last-Event-ID`, không phức tạp chuyện nâng cấp giao thức.",
        "WebSocket: kênh song công hai chiều thực thụ, hỗ trợ khung nhị phân và chi phí header trên mỗi tin nhắn tối thiểu.",
      ],
      cons: [
        "SSE: một chiều (server -> client) và chỉ hỗ trợ văn bản UTF-8; bắt buộc dùng HTTP/2 để tránh cạn 6 socket trình duyệt theo tab.",
        "WebSocket: đòi hỏi xử lý L4/L7 proxy có trạng thái (`101 Upgrade`), tự cài đặt logic nối lại/phát lại và cân bằng tải dính (sticky) phức tạp hơn.",
      ],
      useWhen:
        "Dùng SSE cho bảng tin trực tiếp, thông báo và luồng token AI; dùng WebSockets cho ứng dụng tương tác hai chiều; chỉ dùng Long/Short Polling cho kiểm tra nền thưa thớt hoặc proxy đời cũ.",
      avoidWhen:
        "Tránh dùng WebSockets khi SSE một chiều + thỉnh thoảng gọi `POST` đã đủ, và tránh dùng Short Polling tần suất cao ở quy mô lớn.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Các độ trễ đại diện theo từng chặng (10–20 ms) và chu kỳ short-poll 1000 ms minh họa sự khác biệt cấu trúc chi phí trên đường truyền.",
        "Giả định đã bật ghép kênh HTTP/2 cho SSE và có hỗ trợ nâng cấp proxy TLS `wss://` cho WebSockets.",
      ],
      limitations: [
        "Không mô phỏng backpressure khi phát tán kết nối (rơi bộ đệm do consumer chậm) hay định tuyến gateway ngang qua Redis pub/sub.",
        "Không đo kiểm WebTransport (các luồng QUIC hai chiều của HTTP/3).",
      ],
      disclaimer:
        "Năng lực của real-time gateway phụ thuộc mạnh vào giới hạn tệp mở của OS (`ulimit -n`), bộ đệm bộ nhớ từng socket và idle timeout của proxy.",
    },
    references: {
      "ref-whatwg-sse": {
        title:
          "HTML Living Standard — Mục 9.2: Server-Sent Events (`EventSource`)",
        note: "Đặc tả chuẩn mực cho định dạng truyền `text/event-stream`, cơ chế nối lại `Last-Event-ID` và hành vi của `EventSource`.",
      },
      "ref-rfc6455-ws": {
        title: "RFC 6455: The WebSocket Protocol",
        note: "Định nghĩa bắt tay mở HTTP `101 Switching Protocols`, mã opcode khung nhị phân/văn bản, masking và các khung điều khiển `PING`/`PONG`.",
      },
    },
  },
};
