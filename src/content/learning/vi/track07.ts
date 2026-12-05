import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_07_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 49. Monolith vs Microservices
  // =========================================================================
  "t7-49-monolith-vs-microservices": {
    title: "Monolith vs Microservices",
    subtitle:
      "Lời gọi hàm nội bộ tiến trình vs. chuỗi RPC đa chặng và các miền lỗi độc lập",
    summary:
      "So sánh Modular Monolith với kiến trúc Microservices phân tán bằng cách đo lường cách các chặng mạng nối tiếp (serial network hops), tail latency trên từng chặng và sự suy giảm dịch vụ tầng dưới cộng dồn qua đồ thị lời gọi đa dịch vụ.",
    learningObjectives: [
      "Đối chiếu lời gọi phương thức trong bộ nhớ (in-memory) bên trong Modular Monolith với các chặng RPC tuần tự hóa qua mạng giữa các ranh giới dịch vụ.",
      "Đo lường cách một microservice tầng dưới bị suy giảm (`inventory-svc`) làm phình to p95 latency đầu-cuối và dồn hàng đợi ở các service gọi lên (`orders-svc`, `gateway-mesh`).",
      "Đánh giá bài toán mở rộng tổ chức (Conway's Law), tính độc lập khi triển khai và chi phí vận hành trước khi tách một Monolith.",
    ],
    theorySections: {
      "ms-monolith-vs-distributed-boundaries": {
        heading: "Lời gọi nội bộ tiến trình vs. Ranh giới dịch vụ qua mạng",
        summary:
          "Modular Monolith giữ ranh giới domain trong bộ nhớ (~nano-giây), trong khi Microservices biến lời gọi module thành các RPC có thể lỗi qua mạng (~mili-giây).",
        body: "Trong một **Modular Monolith** được tổ chức tốt, các module Orders, Inventory và Ledger dùng chung một tiến trình triển khai duy nhất và giao tiếp thông qua lời gọi hàm in-memory định kiểu chặt cùng giao dịch database cục bộ. Độ trễ giữa các module chỉ tính bằng nano-giây, không thể xảy ra lỗi mạng một phần giữa các module, và việc refactor xuyên suốt các domain diễn ra gọn trong một IDE và repository. Khi tách các module đó thành **Microservices**, mỗi team có được pipeline phát hành độc lập, runtime riêng và database tách biệt (`ledger-db`), nhưng đổi lại lời gọi hàm cục bộ đáng tin cậy bị thay thế bằng serialization qua mạng, connection pool, Service Discovery và các chế độ lỗi phân tán. Mỗi chặng (`client-edge -> gateway-mesh -> orders-svc -> inventory-svc -> ledger-db`) đều cộng thêm độ trễ đường truyền, thời gian chờ hàng đợi và thêm một nút cổ chai tiềm ẩn.",
        keyPoints: [
          "Modular Monolith thực thi phân tách domain về mặt logic mà không phải trả 'thuế hệ thống phân tán' ngay từ ngày đầu.",
          "Microservices đánh đổi độ tin cậy và độ trễ thấp nội bộ tiến trình lấy nhịp độ deploy độc lập, cô lập lỗi và mở rộng theo từng dịch vụ.",
          "Vượt qua ranh giới mạng kéo theo chi phí serialization, timeout, lỗi một phần (partial failures) và eventual consistency giữa các database tách rời.",
        ],
      },
      "ms-tail-latency-compounding": {
        heading: "Cộng dồn chặng nối tiếp và Suy giảm dây chuyền",
        summary:
          "Khi các dịch vụ gọi nhau đồng bộ theo chuỗi, tail latency ở tầng dưới sẽ dội ngược lại xuyên qua mọi thread pool ở tầng trên.",
        body: "Trong chuỗi request đồng bộ 4 chặng (`gateway-mesh -> orders-svc -> inventory-svc -> ledger-db`), tổng thời gian phản hồi bằng tổng thời gian truyền mạng, chờ hàng đợi và xử lý của mọi chặng. Nếu `inventory-svc` suy giảm từ độ trễ trung bình 14 ms lên 95 ms (với 8 slot concurrency, kéo năng lực hiệu dụng từ ~570 RPS tụt xuống chỉ còn ~84 RPS), lưu lượng đến 120 RPS sẽ nhanh chóng làm bão hòa `inventory-svc`, dồn ứ `orders-svc` và đẩy p95 latency đầu-cuối vượt xa mốc 90 ms—cuối cùng gây timeout dù bản thân `gateway-mesh` và `ledger-db` vẫn hoàn toàn khỏe mạnh. Tệ hơn nữa, nếu một node bị crash trong chuỗi đồng bộ cứng thiếu fallback hoặc tách bất đồng bộ, độ sẵn sàng đầu-cuối bị nhân giảm dần (`A_total = A_1 * A_2 * ... * A_n`).",
        keyPoints: [
          "Chuỗi đồng bộ nối tiếp nhân xác suất lỗi và cộng dồn độ trễ qua từng chặng.",
          "Các dịch vụ tầng trên khi chờ tầng dưới chậm (`inventory-svc`) sẽ giữ slot concurrency ở trạng thái rảnh chờ, gây nguy cơ bão hòa dây chuyền.",
          "Hãy bắt đầu bằng Modular Monolith cho tới khi nút thắt phối hợp giữa các team, nhu cầu scale bất đối xứng hoặc yêu cầu cô lập nghiêm ngặt đủ thuyết phục để tách dịch vụ.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "p95 Latency đa chặng",
    },
    guidedSteps: {
      "ms-step-1": {
        title: "Quan sát suy giảm tầng dưới xuyên suốt chuỗi lời gọi",
        instruction:
          "Khởi chạy mô phỏng ở mức mặc định 120 RPS với Downstream Failure đặt ở `INJECTED` (`inventory-svc` chạy ở độ trễ trung bình ~95 ms).",
        recommendedAction:
          "Chạy mô phỏng và theo dõi độ sâu hàng đợi của `inventory-svc` tăng vọt trong khi p95 Latency đa chặng vượt xa 90 ms.",
        observationPrompt:
          "Chú ý rằng `orders-svc` và `ledger-db` trông vẫn khỏe mạnh khi xét riêng lẻ, nhưng `inventory-svc` (8 slot / 95 ms ≈ năng lực 84 RPS) đang bóp nghẹt toàn bộ chuỗi 120 RPS.",
      },
      "ms-step-2": {
        title: "Khôi phục độ trễ khỏe mạnh cho tầng dưới",
        instruction:
          "Chuyển Downstream Failure từ `INJECTED` sang `HEALTHY` để `inventory-svc` quay về độ trễ trung bình ~14 ms, sau đó reset các chỉ số.",
        recommendedAction:
          "Nhấn Downstream Failure -> `HEALTHY`, nhấn Reset và để hơn 30 request hoàn tất ở mức 120 RPS.",
        observationPrompt:
          "Quan sát p95 Latency đa chặng giảm xuống dưới ngưỡng 90 ms một cách ổn định với tỷ lệ lỗi gần như bằng 0 qua cả bốn chặng.",
      },
      "ms-step-3": {
        title: "Kiểm thử bán kính ảnh hưởng khi sập một chặng đơn lẻ",
        instruction:
          "Đánh sập `inventory-svc` bằng công tắc Node Crash để quan sát cách một dependency đồng bộ bị lỗi ảnh hưởng đến toàn bộ đường đi request.",
        recommendedAction:
          "Bật Node Crash trên `inventory-svc`, quan sát tỷ lệ lỗi nhảy lên 100%, sau đó khôi phục lại node.",
        observationPrompt:
          "Mỗi chặng đồng bộ không có dự phòng hoặc fallback bất đồng bộ đều đóng vai trò là điểm lỗi đơn lẻ (single point of failure) cho lời gọi đầu-cuối.",
      },
    },
    experiments: {
      "ms-exp-saturation-knee": {
        title: "So sánh 60 RPS vs 120 RPS khi Inventory bị suy giảm",
        hypothesis:
          "Khi Downstream Failure ở trạng thái `INJECTED` (năng lực `inventory-svc` ~84 RPS), mức 60 RPS vẫn nằm dưới điểm bão hòa trong khi 120 RPS kích hoạt tích tụ hàng đợi kéo dài và timeout.",
        controlsToAdjust: [
          "Downstream Failure -> INJECTED",
          "So sánh RPS -> 60 vs 120",
        ],
        expectedObservation:
          "Ở 60 RPS các request vẫn đi qua được với độ trễ ~130 ms (vẫn vượt SLA 90 ms), trong khi 120 RPS làm tràn sức chứa hàng đợi của `inventory-svc`.",
        takeaway:
          "Ngay cả khi một microservice suy giảm không crash hẳn, thời gian xử lý mỗi request tăng lên sẽ làm giảm tỷ lệ thuận năng lực RPS của nó (`Capacity = Concurrency / MeanLatency`).",
      },
      "ms-exp-healthy-ceiling": {
        title: "Khoảng dự phòng đầu-cuối khi mọi chặng đều khỏe mạnh",
        hypothesis:
          "Khi Downstream Failure đặt ở `HEALTHY`, tăng lưu lượng từ 120 RPS lên 180 RPS vẫn giữ p95 latency dưới 90 ms vì mỗi chặng đều có năng lực >400 RPS.",
        controlsToAdjust: [
          "Downstream Failure -> HEALTHY",
          "So sánh RPS -> 120 vs 180",
        ],
        expectedObservation:
          "Cả bốn chặng đều duy trì hàng đợi nông và p95 latency dưới 90 ms ở cả hai mức 120 và 180 RPS.",
        takeaway:
          "Microservices khỏe mạnh mở rộng trơn tru khi từng chặng giữ được tốc độ nhanh, nhưng mỗi chặng đồng bộ thêm vào đều thu hẹp tổng ngân sách độ trễ của bạn.",
      },
    },
    challenge: {
      title: "Khôi phục SLA cho Microservices đa chặng",
      prompt:
        "Xử lý tình trạng suy giảm tầng dưới trên `inventory-svc` và giữ tất cả các dịch vụ trực tuyến để ít nhất 30 request hoàn tất với p95 Latency đa chặng <= 90 ms và Tỷ lệ lỗi <= 3%.",
      hints: [
        "Chuyển Downstream Failure từ `INJECTED` sang `HEALTHY` để `inventory-svc` hồi phục từ 95 ms về 14 ms độ trễ.",
        "Đảm bảo không có node nào (`gateway-mesh`, `orders-svc`, `inventory-svc`, `ledger-db`) bị crash, và nhấn Reset chỉ số sau khi khắc phục sự cố.",
      ],
      successMessage:
        "SLA đa chặng đã được khôi phục! Khi `inventory-svc` khỏe mạnh, chuỗi dịch vụ 4 chặng xử lý trơn tru dưới ngưỡng 90 ms p95.",
    },
    nodeExplanations: {
      "gateway-mesh": {
        label: "Edge Proxy",
        role: "Proxy đầu vào (`api_gateway`, 16 slot, chi phí cố định 5 ms) tiếp nhận lưu lượng bên ngoài và chuyển tiếp request tới `orders-svc`.",
        healthyBehavior:
          "Chuyển tiếp mượt mà 120 RPS đi vào với độ trễ hàng đợi tối thiểu (~5 ms overhead).",
        failureMode:
          "Nếu bị crash hoặc cạn kiệt kết nối do tầng trên chậm, mọi lưu lượng client sẽ thất bại ngay lập tức tại biên.",
        tuningTip:
          "Áp dụng hạn mức thời gian request chặt chẽ tại biên (`requestTimeoutMs`) để các chuỗi tầng dưới bị kẹt không ghim giữ kết nối gateway vô thời hạn.",
      },
      "orders-svc": {
        label: "Orders Svc",
        role: "Dịch vụ domain tầng trên (8 slot, độ trễ trung bình ~12 ms) điều phối kiểm tra đơn hàng trước khi gọi đồng bộ tới `inventory-svc`.",
        healthyBehavior:
          "Xử lý xác thực đơn hàng nhanh chóng (trần lý thuyết ~660 RPS) và gửi các bước kiểm tra tồn kho xuống tầng dưới mà không bị dồn ứ.",
        failureMode:
          "Trong kiến trúc đồng bộ, bất kỳ sự cố crash hay tăng vọt độ trễ nào ở `inventory-svc` đều trực tiếp làm treo hoặc hỏng các request của `orders-svc`.",
        tuningTip:
          "Giữ chuỗi lời gọi đồng bộ thật nông (tối đa 1–2 chặng) và đẩy các tác vụ không thiết yếu sang hàng đợi bất đồng bộ.",
      },
      "inventory-svc": {
        label: "Inventory Svc",
        role: "Dịch vụ tồn kho tầng dưới (8 slot, 14 ms khi khỏe mạnh vs. 95 ms khi suy giảm) nằm trên đường dẫn checkout quan trọng trước `ledger-db`.",
        healthyBehavior:
          "Xác minh và giữ chỗ tồn kho trong ~14 ms, giữ p95 latency đầu-cuối thấp hơn nhiều so với 90 ms.",
        failureMode:
          "Khi Downstream Failure ở trạng thái `INJECTED` (độ trễ 95 ms), năng lực tụt xuống ~84 RPS, làm tràn hàng đợi 32 slot và gây tail latency dây chuyền.",
        tuningTip:
          "Tránh phụ thuộc đồng bộ sâu vào các dịch vụ tầng dưới dễ biến động—hãy dùng read cache cục bộ, bulkhead hoặc giữ chỗ hướng sự kiện (event-driven reservations).",
      },
      "ledger-db": {
        label: "Service DB",
        role: "Database chuyên biệt cho từng dịch vụ (8 slot, độ trễ cố định 8 ms) thực thi quyền sở hữu dữ liệu độc lập cho trạng thái tồn kho/đơn hàng.",
        healthyBehavior:
          "Commit các thao tác ghi ACID cục bộ trong ~8 ms mà không chia sẻ bảng với các dịch vụ bên ngoài.",
        failureMode:
          "Nếu bị crash, `inventory-svc` không thể commit trạng thái khiến các lời gọi tầng trên thất bại; trong microservices, các phép join xuyên dịch vụ không thể fallback vào DB này.",
        tuningTip:
          "Giữ database của mỗi dịch vụ hoàn toàn riêng tư (`database-per-service`) để thay đổi schema không bao giờ làm gãy bản deploy của team khác.",
      },
    },
    quiz: {
      "ms-q1": {
        conceptTag: "monolith-vs-microservices",
        question:
          "Tại sao việc tách một Modular Monolith đơn tiến trình thành 4 microservice nối tiếp nhau thường làm *tăng* p95 latency ngay cả khi mỗi service đều chạy code rất nhanh?",
        options: {
          a: {
            text: "Lời gọi hàm nội bộ tiến trình (~nano-giây) bị thay thế bằng các chặng mạng, serialization/deserialization, định tuyến qua proxy và độ trễ hàng đợi cộng dồn trên từng chặng.",
          },
          b: {
            text: "Microservices bị cấm sử dụng TCP connection pool dài hạn.",
            whyWrong:
              "Microservices thường xuyên dùng HTTP/2 hoặc gRPC connection pool dài hạn, nhưng việc truyền qua mạng và serialization vẫn chậm hơn hàng bậc độ lớn so với lời gọi bộ nhớ.",
          },
          c: {
            text: "Database quan hệ từ chối các truy vấn SQL xuất phát từ container.",
            whyWrong:
              "Database xử lý các TCP client chạy cục bộ và trong container hoàn toàn giống nhau.",
          },
          d: {
            text: "Microservices luôn loại bỏ nhu cầu đánh index cho database.",
            whyWrong:
              "Database của từng service vẫn hoàn toàn phụ thuộc vào việc đánh index hợp lý để đạt hiệu năng truy vấn.",
          },
        },
        explanation:
          "Vượt qua ranh giới tiến trình và mạng sẽ cộng thêm serialization, network RTT, các chặng proxy và biến thiên hàng đợi độc lập chồng chất lên nhau dọc theo đường gọi đồng bộ.",
      },
      "ms-q2": {
        conceptTag: "availability-math",
        question:
          "Nếu một request checkout gọi đồng bộ 4 microservice độc lập theo trình tự, và mỗi service có độ sẵn sàng 99.9%, điều gì xảy ra với độ sẵn sàng đầu-cuối?",
        options: {
          a: {
            text: "Độ sẵn sàng đầu-cuối giảm xuống 0.999^4 ≈ 99.6%, tức là tiêu tốn ngân sách downtime hằng tháng gấp 4 lần trừ khi có fallback hoặc tách bất đồng bộ.",
          },
          b: {
            text: "Độ sẵn sàng tăng lên 99.99% vì bốn service chia sẻ khối lượng công việc.",
            whyWrong:
              "Các phụ thuộc nối tiếp nhân xác suất lỗi chứ không tạo thêm dự phòng.",
          },
          c: {
            text: "Độ sẵn sàng giữ nguyên tuyệt đối ở mức 99.9% bất kể độ sâu chuỗi.",
            whyWrong:
              "Chỉ các bản sao dự phòng song song mới nâng độ sẵn sàng; các chặng bắt buộc nối tiếp luôn làm giảm nó.",
          },
          d: {
            text: "Độ sẵn sàng trở thành 0% trừ khi bật Two-Phase Commit.",
            whyWrong:
              "2PC là giao thức commit nguyên tử và thực tế còn làm giảm độ sẵn sàng thêm nữa do bị block khi coordinator crash.",
          },
        },
        explanation:
          "Với các phụ thuộc bắt buộc nối tiếp, tổng độ sẵn sàng bằng tích độ sẵn sàng của từng chặng (`0.999^4 ≈ 0.996`), biến các thành phần 'ba số chín' thành xấp xỉ 'hai rưỡi số chín' ở đầu-cuối.",
      },
      "ms-q3": {
        conceptTag: "modular-monolith",
        question:
          "Khi nào một **Modular Monolith** vượt trội rõ rệt so với việc bắt đầu ngay với 12 microservices từ ngày đầu?",
        options: {
          a: {
            text: "Khi một team nhỏ vẫn đang khám phá ranh giới domain và cần refactor xuyên module nhanh, dùng giao dịch ACID cục bộ và chi phí vận hành thấp.",
          },
          b: {
            text: "Khi hai team thực sự cần ngôn ngữ lập trình khác nhau và pipeline 50 bản deploy mỗi ngày độc lập cho các phân hệ tải cao tách biệt.",
            whyWrong:
              "Tính tự chủ tổ chức và mở rộng bất đối xứng chính là nơi microservices tỏa sáng.",
          },
          c: {
            text: "Khi team muốn ngăn mọi module sử dụng giao dịch SQL.",
            whyWrong:
              "Modular Monolith giúp thực hiện giao dịch ACID cục bộ cực kỳ dễ dàng so với microservices phân tán.",
          },
          d: {
            text: "Khi mỗi endpoint đòi hỏi 15 bản triển khai Kubernetes riêng chỉ để render một trang HTML.",
            whyWrong:
              "Phân mảnh triển khai không cần thiết là một anti-pattern, không phải lợi ích của monolith.",
          },
        },
        explanation:
          "Tách sai ranh giới microservice quá sớm sẽ khóa chặt hệ thống vào các API mạng đắt đỏ và rắc rối dữ liệu phân tán; một Modular Monolith sạch giúp ranh giới domain ổn định trước.",
      },
      "ms-q4": {
        conceptTag: "capacity-math",
        question:
          "Trong mô phỏng, `inventory-svc` có 8 slot concurrency. Khi một lỗi tầng dưới đẩy độ trễ trung bình từ 14 ms lên 95 ms, điều gì xảy ra với trần RPS bền vững của nó?",
        options: {
          a: {
            text: "Theo Định luật Little (`RPS = Concurrency / Latency`), năng lực tụt mạnh từ ~571 RPS (`8 / 0.014s`) xuống ~84 RPS (`8 / 0.095s`), gây bão hòa ở mức 120 RPS.",
          },
          b: {
            text: "Năng lực tăng gấp đôi vì request chậm giúp TCP buffer có thêm thời gian gộp gói.",
            whyWrong:
              "Giữ slot concurrency lâu hơn làm giảm thông lượng theo tỷ lệ nghịch.",
          },
          c: {
            text: "Năng lực giữ cố định ở 1,000 RPS bất kể thời gian xử lý của service.",
            whyWrong:
              "Concurrency giới hạn (`maxConcurrency = 8`) gắn trực tiếp trần thông lượng với thời gian phục vụ.",
          },
          d: {
            text: "`orders-svc` tự động chạy truy vấn SQL của `inventory-svc` cục bộ để thay thế.",
            whyWrong:
              "Service tầng trên không bao giờ vượt ranh giới dịch vụ để truy vấn trực tiếp DB riêng của service khác.",
          },
        },
        explanation:
          "Định luật Little (`L = λW`) giải thích vì sao đột biến độ trễ gây sụp đổ năng lực: 8 slot mỗi slot mất 95 ms chỉ có thể hoàn thành tối đa `8 / 0.095 ≈ 84` request mỗi giây.",
      },
      "ms-q5": {
        conceptTag: "database-per-service",
        question:
          "Vì sao chia sẻ chung một database schema với các phép join khóa ngoại xuyên dịch vụ giữa `orders-svc` và `inventory-svc` bị coi là anti-pattern trong microservices?",
        options: {
          a: {
            text: "Nó tạo ra một 'distributed monolith': các team không thể deploy thay đổi schema hay scale database độc lập mà không làm hỏng truy vấn của service khác.",
          },
          b: {
            text: "SQL database cấm nhiều hơn một application server mở kết nối TCP.",
            whyWrong:
              "Database cho phép nhiều client kết nối; vấn đề nằm ở sự ràng buộc chặt chẽ schema xuyên suốt quyền sở hữu dịch vụ.",
          },
          c: {
            text: "Khóa ngoại làm vô hiệu hóa việc dùng B-Tree index trên khóa chính.",
            whyWrong:
              "Khóa ngoại không làm vô hiệu hóa index của khóa chính.",
          },
          d: {
            text: "Bảng dùng chung tự động chuyển các lời gọi REST thành gRPC stream.",
            whyWrong:
              "Bảng DB dùng chung không liên quan đến giao thức truyền tải RPC.",
          },
        },
        explanation:
          "Khả năng triển khai độc lập—lời hứa cốt lõi của microservices—sụp đổ ngay lập tức nếu hai dịch vụ vẫn bị trói chặt vào cùng các bảng database.",
      },
    },
    realWorldUseCases: [
      {
        system: "Shopify Core (Modular Monolith)",
        scenario:
          "Shopify chủ đích giữ lõi thương mại điện tử Rails khổng lồ bên trong một monolith được module hóa nghiêm ngặt bằng ranh giới Packwerk thay vì hàng trăm RPC service nhỏ lẻ.",
        whyItFits:
          "Các luồng checkout, giỏ hàng và quản trị người bán hưởng lợi từ lời gọi in-process nhanh, giao dịch ACID dùng chung và công cụ thống nhất trong khi vẫn giữ ranh giới team rõ ràng.",
      },
      {
        system: "Tách Domain tại Amazon & Netflix",
        scenario:
          "Các team tăng trưởng nhanh tách mã hóa video, gợi ý, thanh toán và phát trực tuyến thành các microservice tự chủ được sở hữu bởi các two-pizza team.",
        whyItFits:
          "Các phân hệ khác nhau có đặc thù tính toán hoàn toàn khác biệt (chuyển mã GPU vs. đọc metadata tại biên) và tốc độ phát hành độc lập.",
      },
    ],
    tradeOffs: {
      pros: [
        "Microservices cho phép team triển khai độc lập, dùng đa ngôn ngữ (polyglot), scale chi tiết các service nóng và cô lập ranh giới lỗi/bảo mật.",
        "Modular Monolith tránh được chi phí serialization qua mạng, giao dịch phân tán và sự phức tạp khi triển khai đa repo.",
      ],
      cons: [
        "Microservices nhân lên chi phí vận hành (tracing, Service Discovery, hợp đồng schema, Saga phân tán) và cộng dồn tail latency qua các chặng RPC.",
        "Monolith đến một lúc sẽ gặp ràng buộc bán kính ảnh hưởng, xung đột build/deploy ở quy mô tổ chức lớn (50+ kỹ sư) và chỉ scale thô theo toàn ứng dụng.",
      ],
      useWhen:
        "Áp dụng Microservices khi quy mô tổ chức, nhịp phát hành độc lập hoặc đặc thù tài nguyên khác biệt rõ rệt vượt qua cái giá của độ phức tạp hệ thống phân tán.",
      avoidWhen:
        "Chia nhỏ một sản phẩm giai đoạn đầu ít người thành hàng tá dịch vụ trước khi ranh giới domain rõ ràng—hãy xây Modular Monolith trước.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES biểu diễn một chuỗi đồng bộ 4 chặng (`gateway-mesh -> orders-svc -> inventory-svc -> ledger-db`) với độ trễ truyền mạng cố định 3–4 ms mỗi liên kết.",
        "Tiêm lỗi (fault injection) chuyển trực tiếp độ trễ xử lý trung bình của `inventory-svc` từ 14 ms lên 95 ms mà không mô phỏng Circuit Breaker thích ứng phía client.",
      ],
      limitations: [
        "Không mô phỏng lời gọi fan-out scatter-gather song song (nơi tổng độ trễ bằng `max(hop_i)` thay vì `sum(hop_i)`) hay chi phí distributed tracing.",
        "Mốc đối chiếu Monolith được phân tích về mặt khái niệm thay vì mô phỏng thành một topology đơn node riêng trong preset này.",
      ],
      disclaimer:
        "Độ trễ microservice thực tế phụ thuộc nhiều vào kích thước payload, tái sử dụng kết nối TLS/HTTP2, chặng xuyên AZ và việc các lời gọi chạy tuần tự hay đồng thời.",
    },
    references: {
      "ref-fowler-monolith-first": {
        title: "MonolithFirst & Đánh đổi của Microservices",
        note: "Giải thích lý do vì sao các kiến trúc microservice thành công hầu như luôn tiến hóa từ một monolith có ranh giới tốt thay vì bắt đầu phân mảnh ngay.",
      },
      "ref-newman-building-microservices": {
        title: "Building Microservices (Ấn bản thứ 2) — Chương 1 & 2",
        note: "Tài liệu chuẩn mực về khả năng triển khai độc lập, Modular Monolith, Conway's Law và quyền sở hữu database-per-service.",
      },
    },
  },

  // =========================================================================
  // 50. API Gateway
  // =========================================================================
  "t7-50-api-gateway": {
    title: "API Gateway",
    subtitle:
      "Tiếp nhận tập trung tại biên, rate limiting và định tuyến đường dẫn cho các dịch vụ backend",
    summary:
      "Khảo sát cách API Gateway tập trung các mối quan tâm xuyên suốt tại biên—kết thúc TLS, xác thực, rate limiting và định tuyến backend—giúp các microservice nội bộ tập trung vào logic domain mà vẫn tránh được nút cổ chai tại biên.",
    learningObjectives: [
      "Xác định các mối quan tâm xuyên suốt nên xử lý ở API Gateway (TLS, xác thực JWT, rate limiting, định tuyến request) so với logic domain thuộc về microservices.",
      "Quan sát cách bộ giới hạn tốc độ 130 RPS tại gateway (`edge-gateway`) xả bớt tải dư thừa 180 RPS bằng HTTP 429 trước khi làm bão hòa `catalog-svc` và `checkout-svc`.",
      "So sánh các thuật toán rate limiter (`token_bucket`, `leaky_bucket`, `fixed_window`, `sliding_window`) và chính sách định tuyến backend tại gateway.",
    ],
    theorySections: {
      "gw-edge-responsibilities": {
        heading: "Tại sao cần đặt API Gateway tại biên?",
        summary:
          "API Gateway cung cấp một điểm vào thống nhất duy nhất để thực thi bảo mật, rate limit và định tuyến mà không phải lặp lại mã nguồn boilerplate ở mọi service.",
        body: "Nếu ứng dụng di động và trình duyệt web gọi trực tiếp tới 30 microservice nội bộ, mọi service đều phải mở endpoint TLS công khai, phân tích JWT/OAuth token giống hệt nhau, thực thi rate limit theo từng tenant, xử lý CORS và làm gãy client bất cứ khi nào topology dịch vụ nội bộ thay đổi. Đặt một **API Gateway** (`edge-gateway`) tại vùng biên giải quyết gọn gàng vấn đề này: client bên ngoài gửi request tới một host ổn định duy nhất, còn gateway kết thúc TLS, xác thực caller, áp dụng hạn mức rate limit và định tuyến đường dẫn (`/catalog/* -> catalog-svc`, `/checkout/* -> checkout-svc`) qua mạng riêng. Trong biến thể Backend-for-Frontend (BFF), các gateway tách biệt tùy biến payload riêng cho mobile vs. web client.",
        keyPoints: [
          "Tập trung các chính sách xuyên suốt tại biên (auth, rate limiting, WAF, TLS, telemetry) một lần duy nhất ở vòng ngoài.",
          "Tách rời hợp đồng API công khai cho client khỏi việc refactor và scale instance của dịch vụ nội bộ.",
          "Bảo vệ các dịch vụ tầng dưới mong manh (`catalog-svc`, `checkout-svc`) khỏi các đợt bùng nổ lưu lượng chưa xác thực hoặc lạm dụng.",
        ],
      },
      "gw-rate-limiting-and-bottleneck-risk": {
        heading: "Kiểm soát tiếp nhận vs. Anti-pattern phình to Gateway",
        summary:
          "Rate limiter tại gateway bảo toàn p95 latency tầng dưới trong các đợt tăng tải, miễn là bản thân gateway không biến thành một monolith cồng kềnh.",
        body: "Trong topology mô phỏng, `edge-gateway` thực thi giới hạn tiếp nhận ~130 RPS (có thể cấu hình theo Token Bucket, Leaky Bucket, Fixed Window hoặc Sliding Window) phía trước `catalog-svc` và `checkout-svc` (mỗi dịch vụ có 6 slot concurrency). Khi client gửi 180 RPS, gateway tiếp nhận ~130 RPS và từ chối gọn ~50 RPS ngay tại biên với HTTP 429—giữ p95 latency của backend luôn thấp (~30 ms) dù tỷ lệ lỗi tăng lên ~28% do các phản hồi từ chối rate-limit. Khi tải gửi vào quay về trong hạn mức (<= 120 RPS), tỷ lệ lỗi tụt xuống ~0% và p95 giữ rất thấp dưới 90 ms. Điểm tối quan trọng là giữ logic nghiệp vụ nặng *ra khỏi* gateway: biến API Gateway thành một monolith điều phối sẽ tái lập sự ràng buộc chặt chẽ và tạo điểm lỗi đơn lẻ.",
        keyPoints: [
          "Token Bucket cho phép bùng nổ ngắn hạn tối đa bằng dung lượng xô (`50`) trong khi duy trì tốc độ nạp `130 RPS`; Leaky Bucket làm mượt luồng ra (`35` sức chứa hàng đợi, xả `130 RPS`).",
          "Từ chối rẻ các request vượt ngưỡng ngay tại gateway giúp bảo toàn p95 latency khỏe mạnh cho các request được chấp nhận.",
          "Giữ gateway phi trạng thái (stateless), mở rộng ngang (active-active sau L4 LB) và hoàn toàn sạch bóng logic nghiệp vụ domain.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Tiếp nhận Gateway & p95",
    },
    guidedSteps: {
      "gw-step-1": {
        title: "Quan sát Rate Limiting tại biên ở 180 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 180 RPS với chế độ rate limit `token_bucket` được bật trên `edge-gateway` (giới hạn 130 RPS).",
        recommendedAction:
          "Bắt đầu mô phỏng và so sánh tỷ lệ tiếp nhận/lỗi 429 tại gateway (~25–30%) với độ trễ của các dịch vụ backend.",
        observationPrompt:
          "Chú ý rằng `edge-gateway` giữ cho p95 latency của `catalog-svc` và `checkout-svc` rất nhanh (~30–40 ms) bằng cách xả bỏ ~50 RPS dư thừa ngay tại biên.",
      },
      "gw-step-2": {
        title: "Đưa tải đầu vào về trong hạn mức tiếp nhận của Gateway",
        instruction:
          "Giảm lưu lượng từ 180 RPS xuống 120 RPS (hoặc 90 RPS) và reset chỉ số để lưu lượng đi vào nằm an toàn dưới ngưỡng 130 RPS của gateway.",
        recommendedAction:
          "Nhấn preset 120 RPS, nhấn Reset và để hơn 30 request hoàn tất.",
        observationPrompt:
          "Tỷ lệ lỗi giảm xuống dưới 4% (gần 0%) trong khi Tiếp nhận Gateway & p95 duy trì ổn định dưới 90 ms.",
      },
      "gw-step-3": {
        title: "Kiểm thử Failover Backend & Rủi ro điểm đơn lẻ của Gateway",
        instruction:
          "Thử nghiệm đánh sập `catalog-svc` (gateway định tuyến phần năng lực còn lại hoặc làm hỏng 50% lời gọi) so với việc đánh sập chính `edge-gateway` (sập toàn bộ hệ thống).",
        recommendedAction:
          "Bật Node Crash trên `catalog-svc` một lúc, khôi phục lại, rồi quan sát điều gì xảy ra nếu chính `edge-gateway` bị crash.",
        observationPrompt:
          "Mất một backend chỉ ảnh hưởng đến route đó, trong khi một gateway đơn không có bản sao dự phòng bị lỗi sẽ đánh sập 100% lưu lượng bên ngoài.",
      },
    },
    experiments: {
      "gw-exp-rate-limiters": {
        title: "Token Bucket vs. Leaky Bucket ở mức 180 RPS",
        hypothesis:
          "Chuyển Rate Limiter giữa `token_bucket` và `leaky_bucket` ở 180 RPS làm thay đổi khả năng chấp nhận burst và độ trễ hàng đợi tại `edge-gateway` trong khi vẫn chặn luồng ra duy trì ở 130 RPS.",
        controlsToAdjust: [
          "RPS -> 180",
          "So sánh Rate Limiter -> Token Bucket vs. Leaky Bucket",
        ],
        expectedObservation:
          "Token Bucket cho phép đợt burst ban đầu 50 token đi qua ngay lập tức trước khi siết về 130 RPS; Leaky Bucket điều tiết request đều đặn qua bộ đệm 35 slot, làm tăng thời gian chờ hàng đợi.",
        takeaway:
          "Chọn Token Bucket cho các API hướng người dùng chấp nhận burst ngắn, và chọn Leaky Bucket khi các service tầng dưới cần nhịp độ lưu lượng mượt mà, ổn định.",
      },
      "gw-exp-routing-strategies": {
        title: "Phân phối tải của Gateway qua các dịch vụ",
        hypothesis:
          "Ở mức 220 RPS, `least_connections` cân bằng `catalog-svc` (14 ms) và `checkout-svc` (16 ms) đồng đều với phương sai hàng đợi thấp hơn so với `random`.",
        controlsToAdjust: [
          "RPS -> 120 hoặc 220",
          "So sánh Routing -> least_connections vs. random",
        ],
        expectedObservation:
          "Định tuyến ngẫu nhiên xuất hiện các đợt dồn tải thoáng qua trên một backend, trong khi `least_connections` điều hướng lưu lượng tránh khỏi service đang có nhiều request đang xử lý hơn.",
        takeaway:
          "Định tuyến thông minh tại gateway giảm thiểu độ lệch tail latency khi thời gian phản hồi của các backend khác nhau.",
      },
    },
    challenge: {
      title: "Đạt tiếp nhận Gateway khỏe mạnh trong ngưỡng SLA",
      prompt:
        "Giữ `edge-gateway` và cả hai dịch vụ backend khỏe mạnh, đồng thời tinh chỉnh lưu lượng/tham số tiếp nhận để ít nhất 30 request hoàn tất với p95 latency <= 90 ms và Tỷ lệ lỗi <= 4%.",
      hints: [
        "`edge-gateway` áp dụng giới hạn 130 RPS trên mọi thuật toán (`token_bucket`, `leaky_bucket`, `fixed_window`, `sliding_window`).",
        "Giảm RPS từ 180 xuống 120 hoặc 90, đảm bảo không có node nào bị crash và nhấn Reset để xóa các lỗi 429 trước đó.",
      ],
      successMessage:
        "Tiếp nhận Gateway đã ổn định! Tải gửi vào khớp gọn với hạn mức của gateway, mang lại p95 latency dưới 90 ms và tỷ lệ lỗi <= 4%.",
    },
    nodeExplanations: {
      "edge-gateway": {
        label: "API Gateway",
        role: "Reverse proxy tại biên (`api_gateway`, 16 slot, chi phí 5 ms) áp dụng rate limit 130 RPS và định tuyến lưu lượng tới các dịch vụ tầng dưới.",
        healthyBehavior:
          "Xác thực, định hình và định tuyến lưu lượng trong hạn mức (trần ~130 RPS) đồng thời che chắn cho backend khỏi các đợt tăng tải đột biến.",
        failureMode:
          "Từ chối lưu lượng > 130 RPS bằng HTTP 429; nếu chính gateway bị crash mà không có dự phòng đa instance, toàn bộ truy cập từ bên ngoài sẽ thất bại hoàn toàn.",
        tuningTip:
          "Luôn triển khai nhiều instance gateway phi trạng thái dự phòng phía sau một L4 Load Balancer và tránh nhúng logic domain phức tạp vào các bộ lọc của gateway.",
      },
      "catalog-svc": {
        label: "Catalog Service",
        role: "Dịch vụ backend thiên về đọc (6 slot, độ trễ trung bình ~14 ms) xử lý tra cứu danh mục sản phẩm được định tuyến qua `edge-gateway`.",
        healthyBehavior:
          "Phục vụ mượt mà năng lực lý thuyết ~420 RPS khi việc tiếp nhận tại gateway chặn được tình trạng quá tải burst.",
        failureMode:
          "Nếu bị crash, các request định tuyến tới `catalog-svc` thất bại dù `checkout-svc` vẫn hoạt động bình thường.",
        tuningTip:
          "Kết hợp các route danh mục với caching phản hồi ngắn hạn tại gateway hoặc CDN caching để hấp thụ burst đọc trước khi chạm tới pod dịch vụ.",
      },
      "checkout-svc": {
        label: "Checkout Service",
        role: "Dịch vụ backend giao dịch (6 slot, độ trễ trung bình ~16 ms) xử lý luồng giỏ hàng và thanh toán phía sau `edge-gateway`.",
        healthyBehavior:
          "Xử lý các request checkout được chấp nhận trong ~16 ms khi được bảo vệ bởi rate limit tại biên.",
        failureMode:
          "Nếu bị quá tải do cấu hình sai hạn mức hoặc bị crash, các request checkout sẽ thất bại hoặc xếp hàng quá timeout.",
        tuningTip:
          "Áp dụng rate limit theo từng người dùng chặt chẽ hơn đối với các route checkout/ghi tốn kém so với các lượt đọc danh mục nhẹ nhàng.",
      },
    },
    quiz: {
      "gw-q1": {
        conceptTag: "gateway-responsibilities",
        question:
          "Trách nhiệm nào thuộc về **API Gateway** một cách hợp lý thay vì nằm bên trong từng microservice domain riêng lẻ?",
        options: {
          a: {
            text: "Kết thúc TLS, kiểm tra chữ ký JWT, rate limiting tại biên và định tuyến theo đường dẫn tới các dịch vụ nội bộ.",
          },
          b: {
            text: "Thực thi các bước giữ chỗ tồn kho SQL nhiều chặng và ghi sổ cái thanh toán kép.",
            whyWrong:
              "Đưa các thao tác thay đổi trạng thái domain vào gateway sẽ biến nó thành một anti-pattern monolith điều phối.",
          },
          c: {
            text: "Thay thế database riêng của mọi microservice bằng cache trong bộ nhớ của proxy.",
            whyWrong:
              "Gateway không thay thế hệ thống lưu trữ domain bền vững.",
          },
          d: {
            text: "Chạy các tác vụ huấn luyện mô hình ML dài hạn ngay trong bộ lọc HTTP request.",
            whyWrong:
              "Edge proxy phải luôn gọn nhẹ và không bị chặn (non-blocking).",
          },
        },
        explanation:
          "Các mối quan tâm xuyên suốt tại biên (TLS, xác thực auth, rate limiting, định tuyến, header quan sát) là nhiệm vụ lý tưởng của gateway; quy tắc domain thuộc về microservices.",
      },
      "gw-q2": {
        conceptTag: "rate-limiting-behavior",
        question:
          "Ở mức 180 RPS, tại sao `edge-gateway` (cấu hình ở 130 RPS) hiển thị ~28% lỗi dù `catalog-svc` và `checkout-svc` vẫn còn rất nhiều khoảng trống CPU?",
        options: {
          a: {
            text: "Gateway chủ đích từ chối ~50 RPS dư thừa ngay tại biên (HTTP 429) để thực thi hạn mức tiếp nhận trước khi quá tải chạm tới các dịch vụ tầng dưới.",
          },
          b: {
            text: "Kết nối TCP của gateway không thể vượt quá 6 socket đồng thời.",
            whyWrong:
              "Reverse proxy phía server duy trì các connection pool lớn; 130 RPS là chính sách rate limit được cấu hình.",
          },
          c: {
            text: "Cả hai dịch vụ backend tự động crash khi RPS vượt qua 150.",
            whyWrong:
              "Cả hai backend đều có năng lực >375 RPS và vẫn khỏe mạnh.",
          },
          d: {
            text: "Định tuyến Round-robin chủ đích đánh rơi một trong ba request theo thiết kế.",
            whyWrong:
              "Round-robin luân phiên các đích đến mà không tự đánh rơi request.",
          },
        },
        explanation:
          "Kiểm soát tiếp nhận (admission control) xả bớt tải dư sớm tại gateway để các request được chấp nhận tận hưởng quá trình xử lý ổn định, độ trễ thấp ở backend.",
      },
      "gw-q3": {
        conceptTag: "single-point-of-failure",
        question:
          "Các kiến trúc production ngăn API Gateway trở thành điểm lỗi đơn lẻ hoặc nút cổ chai hiệu năng bằng cách nào?",
        options: {
          a: {
            text: "Giữ gateway phi trạng thái, chạy nhiều bản sao active-active xuyên suốt các availability zone phía sau DNS/L4 Load Balancing và tránh nhúng logic nghiệp vụ nặng.",
          },
          b: {
            text: "Lưu giỏ hàng của người dùng hoàn toàn trong RAM cục bộ của một instance gateway duy nhất.",
            whyWrong:
              "Gateway có trạng thái không thể mở rộng ngang hay sống sót gọn gàng khi instance crash.",
          },
          c: {
            text: "Tắt toàn bộ health check và timeout trên các lời gọi tầng trên.",
            whyWrong:
              "Thiếu timeout khiến các backend chậm làm cạn kiệt slot worker của gateway.",
          },
          d: {
            text: "Định tuyến các lời gọi nội bộ giữa các service (East-West) vòng ngược ra ngoài qua API Gateway Internet công khai.",
            whyWrong:
              "Lưu lượng nội bộ giữa các service nên ở lại trên Service Discovery/mesh nội bộ thay vì đi vòng (hairpinning) qua gateway biên công khai.",
          },
        },
        explanation:
          "Mở rộng ngang phi trạng thái phía sau L4 LB loại bỏ rủi ro đơn instance, trong khi giữ logic nghiệp vụ bên ngoài giúp tránh phình to gateway.",
      },
      "gw-q4": {
        conceptTag: "bff-pattern",
        question:
          "Biến thể API Gateway dạng **Backend for Frontend (BFF)** giải quyết vấn đề gì?",
        options: {
          a: {
            text: "Các nền tảng client khác nhau (ví dụ mobile băng thông thấp vs. web dashboard giàu dữ liệu) nhận được phản hồi tổng hợp riêng biệt mà không làm phình to một gateway dùng chung duy nhất.",
          },
          b: {
            text: "Nó loại bỏ nhu cầu sử dụng database trong các dịch vụ backend.",
            whyWrong:
              "BFF định hình phản hồi API; các dịch vụ backend vẫn lưu trữ dữ liệu domain.",
          },
          c: {
            text: "Nó ép ứng dụng di động phải phân tích dữ liệu Protobuf thô qua raw UDP socket.",
            whyWrong:
              "BFF thường phục vụ các payload REST/GraphQL/gRPC-Web gọn nhẹ phù hợp cho từng client.",
          },
          d: {
            text: "Nó gộp toàn bộ các team backend vào một bảng database duy nhất.",
            whyWrong:
              "BFF tổng hợp các API đọc/ghi mà không gộp các database backend.",
          },
        },
        explanation:
          "Một BFF cung cấp cho từng trải nghiệm client (iOS/Android, Web, Partner API) một lớp mặt tiền tối ưu do chính team frontend/trải nghiệm đó sở hữu.",
      },
      "gw-q5": {
        conceptTag: "gateway-anti-pattern",
        question:
          "Dấu hiệu nào cho thấy API Gateway của bạn đã suy thoái thành **anti-pattern Gateway Monolith**?",
        options: {
          a: {
            text: "Mỗi tính năng sản phẩm mới đều đòi hỏi chỉnh sửa và deploy lại các luồng domain phức tạp bên trong mã nguồn gateway trung tâm.",
          },
          b: {
            text: "Gateway loại bỏ các header debug nội bộ và áp dụng timeout biên 1,400 ms.",
            whyWrong:
              "Làm sạch header và áp đặt timeout là các trách nhiệm tiêu chuẩn của gateway.",
          },
          c: {
            text: "Gateway kết thúc TLS 1.3 và chuyển tiếp các claim JWT thông qua header có chữ ký.",
            whyWrong:
              "Kết thúc TLS và lan truyền thông tin xác thực là nhiệm vụ cốt lõi tại biên.",
          },
          d: {
            text: "Gateway phát ra các chỉ số độ trễ và mã trạng thái HTTP chuẩn hóa cho từng route.",
            whyWrong:
              "Telemetry đồng nhất tại biên là một lợi ích chính của API Gateway.",
          },
        },
        explanation:
          "Nếu các team tính năng liên tục phải xếp hàng chờ deploy gateway để ra mắt quy tắc nghiệp vụ, thì logic domain đã rò rỉ vào proxy biên.",
      },
    },
    realWorldUseCases: [
      {
        system: "Kong / Envoy Edge Gateway & AWS API Gateway",
        scenario:
          "Các nền tảng SaaS áp dụng hạn mức Token Bucket theo từng API key, xác minh OAuth2/JWT và định tuyến đường dẫn trước khi request đi vào các cụm Kubernetes.",
        whyItFits:
          "Giữ tư thế bảo mật và điều tiết lưu lượng đồng nhất xuyên suốt hàng tá dịch vụ backend đa ngôn ngữ.",
      },
      {
        system: "Tầng biên Netflix Zuul / BFF",
        scenario:
          "Smart TV, thiết bị di động và trình duyệt web đi qua các gateway biên áp dụng định tuyến thô, xả tải (load shedding) và định hình phản hồi riêng theo thiết bị.",
        whyItFits:
          "Bảo vệ các microservice nội bộ khỏi các client bên ngoài gây nhiễu và cô lập hợp đồng API công khai khỏi các đợt refactor nội bộ.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ mã boilerplate trùng lặp về auth, TLS, rate limiting và observability ở mọi microservice.",
        "Che giấu các đợt refactor dịch vụ nội bộ sau các route công khai ổn định và xả bớt lưu lượng lạm dụng tại biên.",
      ],
      cons: [
        "Cộng thêm một chặng mạng (~1–5 ms) và trở thành điểm phụ thuộc độ sẵn sàng quan trọng đòi hỏi triển khai active-active dự phòng.",
        "Dễ cám dỗ các team tập trung điều phối nghiệp vụ vào tầng biên (anti-pattern Gateway Monolith).",
      ],
      useWhen:
        "Cần mở nhiều microservice nội bộ ra cho người dùng web, mobile hoặc API đối tác bên thứ ba.",
      avoidWhen:
        "Định tuyến không cần thiết các lời gọi nội bộ giữa các service (East-West) đi qua gateway biên công khai thay vì dùng Service Discovery trực tiếp hoặc mesh nội bộ.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES cấu hình `edge-gateway` với rate limit 130 RPS (dung lượng `token_bucket` là 50, `leaky_bucket` là 35, hoặc các cửa sổ 1,000 ms) và chi phí proxy cố định 5 ms.",
        "Lưu lượng được chia qua `catalog-svc` và `checkout-svc` theo chính sách định tuyến gateway đã chọn thay vì bộ khớp URL theo đường dẫn cụ thể.",
      ],
      limitations: [
        "Không mô phỏng chi phí CPU xác minh mật mã JWT, tổng hợp/fan-out phản hồi bên trong BFF, hay đồng bộ trạng thái rate limit phân tán qua Redis giữa nhiều bản sao gateway.",
        "Node gateway được mô hình hóa như một node logic đơn thay vì một cụm active-active tự động co giãn.",
      ],
      disclaimer:
        "API Gateway production chạy trong các cụm HA đa node và đồng bộ bộ đếm rate-limit phân tán (ví dụ Redis) hoặc dùng cơ chế xấp xỉ cục bộ.",
    },
    references: {
      "ref-richardson-api-gateway": {
        title: "Microservices Pattern: API Gateway / Backends for Frontends",
        note: "Tài liệu mẫu chuẩn mực bao gồm định tuyến biên, chuyển đổi giao thức, phân mảnh BFF và rủi ro ràng buộc gateway.",
      },
      "ref-envoy-architecture": {
        title: "Tổng quan Kiến trúc & Rate Limiting của Envoy Proxy",
        note: "Trình bày chi tiết bộ lọc proxy biên, rate limiting cục bộ vs. toàn cục và cô lập connection pool.",
      },
    },
  },

  // =========================================================================
  // 51. Service Discovery
  // =========================================================================
  "t7-51-service-discovery": {
    title: "Service Discovery",
    subtitle:
      "Phân giải cache phía client vs. loại bỏ chủ động qua health probe phía server trong các pool động",
    summary:
      "Khám phá cách các instance dịch vụ ngắn hạn đăng ký bằng hợp đồng thuê (lease) theo heartbeat, lý do cache discovery phía client gây định tuyến lỗi thời (stale routing) sau khi sập đột ngột, và cách health probe chủ động phía server hoặc hết hạn TTL khôi phục luồng lưu lượng sạch.",
    learningObjectives: [
      "Giải thích vì sao các địa chỉ IP gán cứng thất bại trong môi trường container/VM tự động mở rộng và cách registry theo dõi các endpoint ngắn hạn qua heartbeat và lease TTL.",
      "Minh họa khoảng thời gian cache lỗi thời trong Client-Side Discovery khi `instance-2` bị crash đột ngột mà không kịp hủy đăng ký.",
      "Đối chiếu Client-Side (có cache, thêm logic SDK phía client) với Server-Side Discovery (router/LB có health probe chủ động) về độ trễ, độ cũ dữ liệu và hỗ trợ đa ngôn ngữ.",
    ],
    theorySections: {
      "sd-dynamic-registries-and-leases": {
        heading: "Endpoint ngắn hạn, Heartbeat và Registry Leases",
        summary:
          "Hạ tầng động thay thế IP tĩnh bằng một service registry nơi các instance gia hạn lease ngắn hạn thông qua các heartbeat định kỳ.",
        body: "Trong môi trường đám mây và Kubernetes, các pod dịch vụ tự động scale lên, bị crash và lập lịch lại qua các host với địa chỉ IP mới mỗi phút. **Service Discovery** thay thế cấu hình IP tĩnh bằng một registry động (như Consul, etcd, Eureka hoặc Kubernetes Endpoints/EndpointSlices) ánh xạ tên dịch vụ logic (`orders-api`) tới các endpoint đang hoạt động (`10.0.1.11:8080`, `10.0.1.12:8080`, `10.0.1.13:8080`). Các instance khỏe mạnh gửi heartbeat định kỳ để gia hạn lease TTL (ví dụ `6s`). Nếu một instance tắt êm ái (graceful shutdown), nó tự hủy đăng ký ngay lập tức; nếu nó crash đột ngột (`kill -9` hoặc mất điện), nó ngừng gửi heartbeat và vẫn tồn tại trong registry cho đến khi lease TTL hết hạn hoặc một health probe chủ động phát hiện socket đã chết.",
        keyPoints: [
          "Tên logic tách rời bên gọi khỏi sự thay đổi IP liên tục của các pod/VM ngắn hạn.",
          "Crash đột ngột bỏ qua bước hủy đăng ký êm ái, tạo ra một cửa sổ phát hiện bị giới hạn bởi lease TTL của heartbeat hoặc chu kỳ probe chủ động.",
          "Registry phải cân bằng giữa phát hiện lỗi nhanh với việc loại bỏ nhầm (false-positive) do tạm dừng GC ngắn hoặc mất gói tin thoáng qua.",
        ],
      },
      "sd-client-vs-server-side": {
        heading: "Cache Discovery phía Client vs. Kiểm tra Chủ động phía Server",
        summary:
          "Cache phía client cắt giảm một chặng proxy nhưng có rủi ro định tuyến tới IP chết trong cache đến khi hết TTL; router phía server tập trung việc probe chủ động.",
        body: "Trong **Client-Side Discovery**, bên gọi truy vấn registry, cache danh sách endpoint cục bộ (ví dụ `clientCacheTtlMs = 5000 ms`) và tự chạy thuật toán chọn round-robin trong tiến trình. Tuy nhanh và phi tập trung, lớp cache cục bộ đó tạo ra tầng dữ liệu cũ thứ hai: ngay cả khi registry nhận ra `instance-2` không khỏe mạnh, các client vẫn tiếp tục gọi vào `instance-2` cho tới khi cache 5,000 ms cục bộ hết hạn (hoặc cơ chế passive circuit-breaking đẩy nó ra). Trong **Server-Side Discovery** (như router Envoy/ALB/kube-proxy), client gọi tới một IP ảo hoặc tên DNS duy nhất, và Load Balancer thực hiện các kiểm tra sức khỏe chủ động liên tục với pool—loại bỏ `instance-2` đã crash ngay lập tức mà không cần chờ cache của client hay lease TTL kéo dài của registry.",
        keyPoints: [
          "Client-Side Discovery tiết kiệm được một chặng proxy mạng nhưng đòi hỏi SDK discovery cho từng ngôn ngữ và tinh chỉnh cache TTL cẩn thận.",
          "Server-Side Discovery giữ bên gọi không phụ thuộc ngôn ngữ và cho phép các router tập trung loại bỏ pod crash nhanh chóng qua health probe chủ động.",
          "Đặt DNS TTL hoặc client cache TTL quá cao kéo dài tình trạng định tuyến lỗi thời sau crash; đặt bằng `0 ms` lại dồn tải truy vấn registry lên mọi request.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Đánh sập Instance-2",
        "Quan sát Cache Client lỗi thời",
        "Chuyển sang Server-Side / Route sạch",
      ],
      challengeTargetSummary:
        "Đánh sập Instance-2 và phân giải một instance khỏe mạnh với 0 lượt định tuyến lỗi thời",
    },
    guidedSteps: {
      "sd-step-1": {
        title: "Đánh sập Instance-2 dưới chế độ Client-Side Discovery có cache",
        instruction:
          "Giữ Discovery Mode ở `Client-Side (Cached)` với Client Cache TTL `5000ms`, sau đó nhấn `Crash Instance-2`.",
        recommendedAction:
          "Nhấn `Crash Instance-2` và nhấn `Resolve Route` vài lần.",
        observationPrompt:
          "Quan sát `staleHit: true (Crashed Target!)`: cache của client tại `t = 0.0s` vẫn chứa `instance-2` (`10.0.1.12:8080`) vì client cache 5000 ms chưa hết hạn.",
      },
      "sd-step-2": {
        title: "Quan sát hết hạn Lease vs. Độ cũ của Cache",
        instruction:
          "Nhấn `Advance Clock (+2s)` liên tục trong khi vẫn ở chế độ `Client-Side (Cached)` để xem khi nào cache TTL (`5s`) và registry lease TTL (`6s`) hết hạn.",
        recommendedAction:
          "Tăng đồng hồ từ 0s -> 2s -> 4s -> 6s và theo dõi `instance-2` chuyển từ HEALTHY (cache cũ) sang EXPIRED.",
        observationPrompt:
          "Lưu ý rằng cho đến khi CẢ client cache hết hạn VÀ registry lease TTL (`6s`) hết hạn, các lượt tra cứu phía client vẫn có thể trả về endpoint đã chết.",
      },
      "sd-step-3": {
        title: "Loại bỏ định tuyến lỗi thời qua Probe chủ động phía Server",
        instruction:
          "Nhấn `Reset`, nhấn `Crash Instance-2` và chuyển Discovery Mode sang `Server-Side (Active Probe)`.",
        recommendedAction:
          "Chuyển sang `Server-Side (Active Probe)` (hoặc tăng đồng hồ quá 6s với client cache 0ms) để `staleHit: false`.",
        observationPrompt:
          "Server-Side Active Probe lập tức phát hiện `instance-2` đã crash, loại bỏ nó khỏi pool đang chạy và chỉ định tuyến đến các `instance-1` / `instance-3` khỏe mạnh.",
      },
    },
    experiments: {
      "sd-exp-cache-ttl-window": {
        title: "So sánh Client Cache TTL 5000ms vs 0ms",
        hypothesis:
          "Ngay cả khi đặt Client Cache TTL về `0ms` (bỏ qua cache phía client), việc đánh sập `instance-2` tại `t=0s` vẫn để nó tồn tại trong registry đến khi hết lease `t=6.0s` ở chế độ Client-Side.",
        controlsToAdjust: [
          "Reset -> đặt Client Cache TTL thành 0ms -> Crash Instance-2 -> Resolve Route",
          "Sau đó nhấn Advance Clock (+2s) ba lần tới t = 6.0s",
        ],
        expectedObservation:
          "Trong khoảng `t=0s`–`4s`, bản thân registry chưa cho hết hạn lease 6s của `instance-2` (`staleHit: true`); khi chạm `t=6.0s`, `instance-2` chuyển sang EXPIRED và các route được làm sạch.",
        takeaway:
          "Tình trạng lỗi thời có hai bộ đếm thời gian độc lập trong Client-Side Discovery: TTL của cache cục bộ phía client *và* TTL của heartbeat lease trên registry.",
      },
      "sd-exp-server-side-immediate": {
        title: "Loại bỏ tức thì với Server-Side Active Probing",
        hypothesis:
          "Chuyển sang `Server-Side (Active Probe)` ngay sau khi đánh sập `instance-2` tại `t=0s` sẽ gỡ bỏ đích chết mà không cần chờ 6 giây hết hạn lease.",
        controlsToAdjust: [
          "Reset -> Crash Instance-2 -> Chuyển sang Server-Side (Active Probe)",
        ],
        expectedObservation:
          "`instance-2` bị gắn cờ CRASHED và bị loại bỏ ngay lập tức bởi các health probe chủ động, giữ `staleHit: false` qua các lần phân giải tiếp theo.",
        takeaway:
          "Kiểm tra sức khỏe chủ động tại router/proxy phía server thu hẹp khoảng trống giữa sự cố crash đột ngột và thời gian chờ hết hạn lease TTL chậm chạp.",
      },
    },
    challenge: {
      title: "Loại bỏ Instance bị Crash với 0 lượt định tuyến lỗi thời",
      prompt:
        "Mô phỏng một sự cố crash đột ngột trên `instance-2`, sau đó phân giải một endpoint `orders-api` khỏe mạnh với `staleHit: false` và không còn instance bị crash nào trong pool trả về.",
      hints: [
        "Đầu tiên nhấn `Crash Instance-2` trong lúc quan sát hành vi stale cache ở chế độ Client-Side.",
        "Chuyển Discovery Mode sang `Server-Side (Active Probe)`—hoặc tăng đồng hồ vượt qua lease TTL 6s với client cache đã hết hạn/0ms—để `Resolve Route` chỉ chọn các instance khỏe mạnh.",
      ],
      successMessage:
        "Phân giải discovery sạch sẽ! `instance-2` bị crash đã bị loại bỏ khỏi định tuyến, chỉ giữ lại các đích khỏe mạnh với zero stale hits.",
    },
    nodeExplanations: {
      "client-side-cache": {
        label: "Client-Side Discovery Cache",
        role: "Danh sách endpoint được cache trong tiến trình bởi dịch vụ gọi (`0ms` hoặc `5000ms` TTL) nhằm tránh truy vấn registry trên mỗi RPC.",
        healthyBehavior:
          "Phục vụ chọn lựa round-robin cục bộ nhanh chóng với 0 chặng proxy mạng thừa khi các instance vẫn khỏe mạnh.",
        failureMode:
          "Tiếp tục định tuyến request tới `instance-2` đã crash (`staleHit: true`) cho đến khi TTL cache cục bộ hết hạn hoặc kích hoạt passive outlier ejection.",
        tuningTip:
          "Kết hợp cache TTL ngắn hoặc luồng theo dõi dạng push (xDS/Consul watch) cùng phát hiện ngoại lệ phía client để loại bỏ endpoint lỗi ngay lập tức.",
      },
      "service-registry": {
        label: "Service Registry (Lease TTL 6s)",
        role: "Lưu trữ các instance `orders-api` đã đăng ký (`instance-1`, `instance-2`, `instance-3`) và cho hết hạn các bản ghi có heartbeat lỡ cửa sổ lease 6s.",
        healthyBehavior:
          "Theo dõi chính xác các pod đang sống khi các instance gia hạn heartbeat mỗi 2s và hủy đăng ký gọn khi tắt êm ái.",
        failureMode:
          "Vẫn giữ một instance bị crash đột ngột ở trạng thái `healthy` cho đến khi hết 6s lease TTL trừ khi health check chủ động ghi đè.",
        tuningTip:
          "Luôn gửi hook hủy đăng ký tường minh khi nhận `SIGTERM` trong lúc rolling deploy để các lần khởi động lại êm ái không bao giờ phải chờ lease timeout.",
      },
      "server-side-probe": {
        label: "Server-Side Router & Active Probe",
        role: "Proxy/LB discovery tập trung bỏ qua cache phía client và chạy các liveness probe chủ động kiểm tra các endpoint trong pool.",
        healthyBehavior:
          "Phát hiện ngay `instance-2` bị crash khi probe thất bại và giới hạn định tuyến nghiêm ngặt tới các instance khỏe mạnh.",
        failureMode:
          "Cộng thêm một chặng proxy mạng và có thể từ chối nhầm các pod khỏe mạnh nếu ngưỡng probe đặt quá nhạy trong lúc tạm dừng GC.",
        tuningTip:
          "Dùng ngưỡng thất bại/thành công liên tiếp (ví dụ 2–3 lần probe hỏng mới loại bỏ) và endpoint `/healthz` gọn nhẹ, phản hồi nhanh.",
      },
    },
    quiz: {
      "sd-q1": {
        conceptTag: "stale-cache",
        question:
          "Tại sao chế độ `Client-Side (Cached)` vẫn tiếp tục chọn `instance-2` ngay sau khi `instance-2` bị crash đột ngột?",
        options: {
          a: {
            text: "Crash đột ngột bỏ qua bước hủy đăng ký êm ái, và bên gọi vẫn tiếp tục đánh vào cache endpoint 5000 ms cục bộ cho đến khi hết TTL hoặc bị loại trừ ngoại lệ.",
          },
          b: {
            text: "Các service registry từ chối xóa vĩnh viễn các instance đã crash.",
            whyWrong:
              "Registry sẽ cho hết hạn các instance bị crash ngay khi heartbeat lease TTL trôi qua.",
          },
          c: {
            text: "Load Balancer round-robin cố tình gửi 100% lưu lượng vào các node chết để phục vụ debug.",
            whyWrong:
              "Round-robin xoay vòng mù quáng qua bất kỳ danh sách ứng viên nào nó đang giữ.",
          },
          d: {
            text: "Các TCP socket tự động di trú sang `instance-3` mà không cần đổi địa chỉ IP.",
            whyWrong:
              "Kết nối TCP bị ngắt khi crash; lưu lượng phải được phân giải lại tới một endpoint khác.",
          },
        },
        explanation:
          "Khi không có bước hủy đăng ký lúc tắt êm ái hoặc probe chủ động, cả cache cục bộ của client lẫn heartbeat lease của registry đều tạm thời coi node bị crash là còn sống.",
      },
      "sd-q2": {
        conceptTag: "discovery-patterns",
        question:
          "Sự đánh đổi chính giữa **Client-Side Discovery** và **Server-Side Discovery** là gì?",
        options: {
          a: {
            text: "Client-Side loại bỏ được chặng proxy trung tâm nhưng nhúng logic discovery/LB vào từng ngôn ngữ lập trình của service; Server-Side giữ client đơn giản sau một router với cái giá là thêm một chặng mạng.",
          },
          b: {
            text: "Server-Side Discovery bắt buộc client phải biên dịch thư viện discovery C++ vào JavaScript trình duyệt.",
            whyWrong:
              "Server-Side Discovery ẩn hoàn toàn việc tra cứu registry sau một proxy/VIP chuẩn nên client không cần bất kỳ SDK discovery nào.",
          },
          c: {
            text: "Client-Side Discovery không thể hoạt động với TCP hoặc HTTP.",
            whyWrong:
              "Client-Side Discovery hoạt động với mọi RPC/HTTP client (ví dụ gRPC client-side LB, Eureka).",
          },
          d: {
            text: "Server-Side Discovery đảm bảo độ trễ mạng bằng 0 giữa các microservices.",
            whyWrong:
              "Server-Side Discovery cộng thêm một chặng router/proxy chứ không triệt tiêu độ trễ mạng.",
          },
        },
        explanation:
          "Các hệ thống microservice đa ngôn ngữ (polyglot) thường chuộng Server-Side Discovery (Kubernetes Services, Envoy, ALB) để mỗi ngôn ngữ không phải tự cài đặt lại discovery, retry và health probing.",
      },
      "sd-q3": {
        conceptTag: "dns-pitfalls",
        question:
          "Tại sao chỉ dùng phân giải **DNS A-record** thuần túy thường gây rắc rối cho microservice discovery tốc độ cao?",
        options: {
          a: {
            text: "Nhiều runtime ngôn ngữ và HTTP client bỏ qua hoặc cache quá mức DNS TTL vô thời hạn, dẫn tới định tuyến vào IP pod đã cũ sau các đợt deploy hoặc crash.",
          },
          b: {
            text: "Bản ghi DNS không thể lưu trữ địa chỉ IPv4.",
            whyWrong:
              "Bản ghi DNS A sinh ra chuyên biệt để lưu địa chỉ IPv4.",
          },
          c: {
            text: "DNS tự động mã hóa mọi payload microservice bằng Protobuf.",
            whyWrong:
              "DNS xử lý phân giải tên miền sang IP, không liên quan đến serialization payload.",
          },
          d: {
            text: "DNS cấm trả về nhiều hơn một địa chỉ IP cho một hostname.",
            whyWrong:
              "DNS hỗ trợ trả về nhiều bản ghi A, nhưng DNS thiếu khả năng lựa chọn ở client dựa trên tình trạng sức khỏe theo thời gian thực.",
          },
        },
        explanation:
          "Việc cache DNS cũ trong các trình phân giải JVM/Node/OS và thiếu cơ chế push hủy bỏ tức thì giải thích vì sao Kubernetes kết hợp DNS với ClusterIP/kube-proxy hoặc Envoy xDS.",
      },
      "sd-q4": {
        conceptTag: "graceful-shutdown",
        question:
          "Trong quá trình rolling deployment, các team giảm thiểu request lỗi như thế nào khi thay thế các pod microservice khỏe mạnh?",
        options: {
          a: {
            text: "Hủy đăng ký pod khỏi registry/Service trước khi nhận `SIGTERM`, đợi một khoảng thời gian xả ngắn để các cache/probe đang chạy dọn sạch, sau đó mới đóng socket lắng nghe.",
          },
          b: {
            text: "Gửi ngay lập tức `SIGKILL` (`kill -9`) trước khi cập nhật service registry.",
            whyWrong:
              "`SIGKILL` đánh rơi các request đang xử lý và ép bên gọi đâm vào endpoint cũ cho tới khi hết hạn TTL/probe.",
          },
          c: {
            text: "Tăng lease TTL của registry từ 6s lên 300s.",
            whyWrong:
              "Lease TTL dài hơn làm trầm trọng thêm khoảng thời gian định tuyến lỗi thời sau crash.",
          },
          d: {
            text: "Tắt hết toàn bộ health check trong suốt mọi đợt triển khai.",
            whyWrong:
              "Health check rất cần thiết để xác minh pod mới đã sẵn sàng và ngừng định tuyến tới các pod đang rút tải (draining).",
          },
        },
        explanation:
          "Hủy đăng ký êm ái khi nhận `SIGTERM` + thời gian chờ xả `preStop` giúp kube-proxy/Load Balancer kịp thời gỡ bỏ endpoint trước khi tiến trình ngừng nhận kết nối.",
      },
      "sd-q5": {
        conceptTag: "health-checks",
        question:
          "Mối nguy hiểm khi thiết kế endpoint liveness `/healthz` của một service truy vấn xuống mọi database và API bên thứ ba trong mỗi lần probe là gì?",
        options: {
          a: {
            text: "Một sự chậm trễ thoáng qua của bên thứ ba sẽ đánh dấu *tất cả* các instance khỏe mạnh của service bạn là hỏng cùng lúc, biến lỗi phụ thuộc một phần thành sập toàn hệ thống tự gây ra.",
          },
          b: {
            text: "Probe các database tầng dưới tự động làm DNS TTL tụt xuống bằng 0.",
            whyWrong:
              "Endpoint kiểm tra sức khỏe không làm thay đổi cấu hình DNS TTL.",
          },
          c: {
            text: "Nó biến Server-Side Discovery thành Client-Side Discovery.",
            whyWrong:
              "Chế độ discovery phụ thuộc vào nơi diễn ra phân giải, không phải độ sâu của endpoint kiểm tra sức khỏe.",
          },
          d: {
            text: "Nó bật nén nhị phân Protobuf trên HTTP/1.1.",
            whyWrong:
              "Health probe không ảnh hưởng đến định dạng serialization của RPC.",
          },
        },
        explanation:
          "Hãy giữ kiểm tra liveness `/healthz` mang tính cục bộ (sức khỏe tiến trình) và tách bạch cẩn thận các kiểm tra readiness `/readyz` để một dependency bên ngoài chập chờn không tiêu diệt cả dàn pod của bạn.",
      },
    },
    realWorldUseCases: [
      {
        system: "Kubernetes CoreDNS + EndpointSlices / kube-proxy",
        scenario:
          "Một ClusterIP ổn định duy nhất (`orders-api.svc.cluster.local`) đứng trước hàng tá Pod thay đổi liên tục có IP biến đổi sau mỗi lần deploy hoặc crash.",
        whyItFits:
          "Kết hợp đặt tên DNS logic với readiness probe chủ động và định tuyến phía server bằng iptables/IPVS hoặc Envoy để loại bỏ nhanh các Pod chưa sẵn sàng.",
      },
      {
        system: "HashiCorp Consul & Envoy xDS Service Mesh",
        scenario:
          "Các microservice đa VM và container đăng ký với agent Consul chạy health check chủ động cục bộ và đẩy cập nhật endpoint khỏe mạnh qua xDS.",
        whyItFits:
          "Cung cấp cho sidecar Envoy các cập nhật push gần như tức thì thay vì phải chờ đợi các cache polling nhiều giây.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ các danh sách host/IP gán cứng mong manh và cho phép autoscaling, rolling updates và thay thế tự phục hồi trơn tru.",
        "Probe chủ động và cơ chế theo dõi push thu hẹp khoảng thời gian blackhole tới instance chết so với DNS TTL thụ động.",
      ],
      cons: [
        "Tạo ra một điểm phụ thuộc control-plane tối quan trọng (bản thân registry phải có độ sẵn sàng cao, ví dụ etcd/Consul chạy trên Raft).",
        "Cache TTL không hợp lý hoặc health probe quá nhạy có thể gây ra định tuyến blackhole lỗi thời hoặc bùng nổ đảo trạng thái loại bỏ hàng loạt (eviction flapping).",
      ],
      useWhen:
        "Vận hành các dàn microservice co giãn linh hoạt trên container, VM hoặc autoscaling group nơi các endpoint xuất hiện và biến mất liên tục.",
      avoidWhen:
        "Triển khai một monolith tĩnh duy nhất sau một Load Balancer được quản lý cố định nơi mục tiêu DNS/LB nền tảng đã đủ đáp ứng.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Bộ mô hình tất định `ServiceDiscoveryRegistry` mô phỏng ba instance `orders-api` với heartbeat lease TTL 6,000 ms và `clientCacheTtlMs` tùy chọn (`0 ms` hoặc `5000 ms`).",
        "Chế độ Server-side thực hiện active health probing tức thì giúp phát hiện các instance `crashed` chỉ trong một lời gọi `resolve()`.",
      ],
      limitations: [
        "Mô hình hóa một client cache dùng chung cho mỗi tên dịch vụ thay vì N host client độc lập với thời điểm hết hạn cache lệch pha nhau.",
        "Không mô phỏng passive outlier detection (ngắt mạch một IP chết sau N lỗi 502/connection-refused liên tiếp) hay các luồng xDS dạng push.",
      ],
      disclaimer:
        "Trong production, các thiết lập lai (luồng theo dõi push xDS + kiểm tra sức khỏe chủ động/thụ động cục bộ) tránh phụ thuộc hoàn toàn vào polling theo TTL cố định.",
    },
    references: {
      "ref-richardson-discovery": {
        title: "Mẫu Client-Side & Server-Side Service Discovery",
        note: "So sánh đánh đổi giữa việc tra cứu registry phía client với discovery qua router phía server.",
      },
      "ref-k8s-service-discovery": {
        title: "Kubernetes Services, EndpointSlices và Probes",
        note: "Giải thích virtual IP, readiness vs. liveness probe và xả endpoint êm ái (graceful draining).",
      },
    },
  },

  // =========================================================================
  // 52. Synchronous vs Asynchronous Communication
  // =========================================================================
  "t7-52-synchronous-vs-asynchronous-communication": {
    title: "Giao tiếp Đồng bộ vs Bất đồng bộ",
    subtitle:
      "Chuỗi RPC chặn luồng vs. bàn giao sự kiện qua bộ đệm bất đồng bộ và định cỡ worker pool",
    summary:
      "So sánh sự ràng buộc chặt chẽ của request/response đồng bộ với cơ chế bàn giao qua hàng đợi bất đồng bộ (`checkout-api -> async-handoff -> email-worker`), và quan sát cách concurrency của worker pool cùng sự suy giảm tầng dưới ảnh hưởng đến tốc độ xả đầu-cuối.",
    learningObjectives: [
      "Phân biệt ràng buộc theo thời gian (temporal coupling: bên gọi chờ tầng dưới hoàn tất) với bàn giao sự kiện bất đồng bộ qua message broker.",
      "Tính toán mức concurrency cần thiết của worker tầng dưới (`Concurrency >= RPS * WorkerLatency`) để ngăn tồn đọng hàng đợi vô hạn và đánh rơi job.",
      "Quyết định các bước thanh toán nào thuộc về đường dẫn đồng bộ quan trọng (xác thực thanh toán) so với các worker chạy nền bất đồng bộ (email, hóa đơn, phân tích dữ liệu).",
    ],
    theorySections: {
      "sync-vs-async-temporal-coupling": {
        heading: "Ràng buộc theo thời gian vs. Tách rời bất đồng bộ",
        summary:
          "RPC đồng bộ trói chặt độ trễ và độ sẵn sàng của bên gọi vào mọi chặng tầng dưới, trong khi bàn giao bất đồng bộ cô lập các tác vụ phụ không thiết yếu.",
        body: "Khi `checkout-api` gọi `email-worker` **đồng bộ** qua HTTP/gRPC trong lúc checkout, phản hồi `POST /checkout` của người dùng bị chặn cho tới khi nhà cung cấp SMTP/template trả lời—và sẽ thất bại nếu dịch vụ email khởi động lại. Việc chuyển các tác vụ phụ (email biên nhận, xuất hóa đơn PDF, điểm thưởng, phân tích) sang một **async event bus** (`async-handoff`) giúp tách rời chúng về mặt thời gian: `checkout-api` commit đơn hàng, phát sự kiện `OrderPlaced` và trả ngay `202 Accepted` / `200 OK` cho người dùng trong ~15 ms. Các instance `email-worker` tầng dưới rút sự kiện từ `async-handoff` theo nhịp riêng của chúng, sống sót qua các lần khởi động lại worker thoáng qua mà không làm hỏng checkout.",
        keyPoints: [
          "Chỉ dành lời gọi đồng bộ cho các bước người dùng bắt buộc phải thấy thành công hoặc thất bại ngay lập tức (xác thực, kiểm tra gian lận, thu tiền).",
          "Đẩy các tác vụ phụ chậm, dễ lỗi hoặc không chặn luồng (email, webhook, đánh chỉ mục tìm kiếm) sang hàng đợi bất đồng bộ.",
          "Tách rời bất đồng bộ biến các sự cố gián đoạn tầng dưới thoáng qua thành độ trễ hàng đợi tạm thời thay vì lỗi 500 lúc checkout.",
        ],
      },
      "sync-async-worker-drain-math": {
        heading: "Năng lực xả hàng đợi và Định cỡ Worker Pool",
        summary:
          "Hàng đợi bất đồng bộ hấp thụ các đợt tăng tải ngắn, nhưng tốc độ đến kéo dài vượt quá năng lực xả của worker vẫn sẽ làm đầy bộ đệm và đánh rơi job.",
        body: "Hàng đợi bất đồng bộ không phải phép màu vô hạn—nếu `checkout-api` đẩy 140 sự kiện/giây vào `async-handoff` trong khi `email-worker` chỉ có `poolConcurrency = 4` và bị làm chậm bởi lỗi SMTP tầng dưới (độ trễ trung bình `58 ms`), trần xả của worker chỉ đạt `4 / 0.058 ≈ 69 RPS`. Vì 140 > 69, độ sâu hàng đợi leo thang nhanh chóng cho tới khi bộ đệm 48 slot của `async-handoff` tràn (`errorRate` tăng vọt!). Chỉ cần khôi phục sức khỏe `email-worker` (`16 ms` -> năng lực `4 / 0.016 = 250 RPS`) hoặc mở rộng `poolConcurrency` khớp với tốc độ đến (`12 / 0.058 ≈ 207 RPS`) thì quá trình xả đầu-cuối sẽ trơn tru trở lại.",
        keyPoints: [
          "Thông lượng xả bền vững đòi hỏi `poolConcurrency / workerLatency >= arrivalRPS`.",
          "Trong preset DES này, truy vết đầu-cuối đo toàn bộ thời gian hoàn tất pipeline (`checkout-api -> async-handoff -> email-worker`), giúp bộc lộ trực tiếp nút cổ chai ở worker.",
          "Kết hợp consumer bất đồng bộ với hàng đợi có giới hạn, idempotency key và Dead Letter Queue (DLQ) cho các thông điệp lỗi độc hại (poison messages).",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Xả Worker Bất đồng bộ",
    },
    guidedSteps: {
      "sa-step-1": {
        title: "Quan sát bão hòa Worker khi tầng dưới chậm",
        instruction:
          "Chạy mô phỏng ở mức mặc định 140 RPS với `Concurrency/Pool: 4` và `Downstream Failure: INJECTED` (độ trễ worker `58 ms`).",
        recommendedAction:
          "Khởi chạy mô phỏng và theo dõi độ sâu hàng đợi `async-handoff` đầy lên khi `email-worker` chỉ xả ở tốc độ ~69 RPS.",
        observationPrompt:
          "Lưu ý rằng `checkout-api` (10 slot, 10 ms) rất nhanh, nhưng pool 4 worker của `email-worker` làm ứ đọng `async-handoff` và đẩy độ trễ/tỷ lệ rớt vượt xa SLA.",
      },
      "sa-step-2": {
        title: "Mở rộng Concurrency của Worker Pool trước tầng dưới chậm",
        instruction:
          "Trong khi giữ `Downstream Failure: INJECTED` ở 140 RPS, tăng `Concurrency/Pool` từ `4` lên `12` và reset các chỉ số.",
        recommendedAction:
          "Nhấn `12` dưới mục Concurrency/Pool, nhấn Reset và quan sát xem tồn đọng hàng đợi có được dọn sạch không.",
        observationPrompt:
          "Với 12 worker đồng thời (`12 / 0.058s ≈ 207 RPS`), hàng đợi xả đều đặn không bị tràn, dù độ trễ trung bình toàn pipeline vẫn phản ánh sự chậm trễ 58 ms của SMTP.",
      },
      "sa-step-3": {
        title: "Khôi phục xử lý tầng dưới khỏe mạnh để xả nhanh",
        instruction:
          "Chuyển `Downstream Failure` sang `HEALTHY` (độ trễ worker 16 ms) và xác minh Xả Worker Bất đồng bộ đạt gọn p95 <= 110 ms và Tỷ lệ lỗi <= 3%.",
        recommendedAction:
          "Đặt Downstream Failure -> `HEALTHY` (với Pool 4, 8 hoặc 12), nhấn Reset và để hơn 30 request hoàn tất.",
        observationPrompt:
          "Xử lý tầng dưới khỏe mạnh (`16 ms`) cộng với concurrency worker cân đối giữ độ sâu hàng đợi gần bằng 0 và tổng p95 pipeline thấp hơn nhiều so với 110 ms.",
      },
    },
    experiments: {
      "sa-exp-pool-math": {
        title: "Kiểm chứng Định luật Little khi định cỡ Worker Pool",
        hypothesis:
          "Ở mức 200 RPS với các worker khỏe mạnh (`16 ms`), `Concurrency/Pool: 2` (tối đa `~125 RPS`) sẽ tràn trong khi `Concurrency/Pool: 8` (tối đa `~500 RPS`) xả sạch gọn.",
        controlsToAdjust: [
          "Downstream Failure -> HEALTHY",
          "RPS -> 200",
          "So sánh Concurrency/Pool -> 2 vs 8",
        ],
        expectedObservation:
          "Kích thước pool 2 làm bão hòa `async-handoff` nhanh chóng ở 200 RPS; tăng lên Pool 8 kéo tồn đọng hàng đợi và tỷ lệ lỗi về gần 0.",
        takeaway:
          "Hàng đợi bất đồng bộ chỉ che được các đợt tăng vọt ngắn hạn, không thể bù cho việc thiếu hụt tài nguyên kéo dài—hãy định cỡ concurrency consumer cho tốc độ đến ổn định cộng thêm dự phòng bắt kịp tải.",
      },
      "sa-exp-rps-relief": {
        title: "Xả tải / Giảm tốc độ đến vs. Mở rộng Pool",
        hypothesis:
          "Với `Downstream Failure: INJECTED` (58 ms) và Pool 4 (trần ~69 RPS), giảm RPS đến từ 140 xuống 60 sẽ triệt tiêu các lượt rớt hàng đợi.",
        controlsToAdjust: [
          "Downstream Failure -> INJECTED",
          "Concurrency/Pool -> 4",
          "So sánh RPS -> 140 vs 60",
        ],
        expectedObservation:
          "Ở 60 RPS (< trần 69 RPS), các lượt rớt biến mất, dù p95 tổng pipeline vẫn quanh ~90–100 ms do tắc nghẽn 58 ms ở tầng dưới.",
        takeaway:
          "Khi một nhà cung cấp SMTP/webhook bên ngoài chậm lại, hàng đợi bất đồng bộ hấp thụ gọn độ trễ đó mà không bắt luồng checkout đồng bộ của người dùng phải chờ.",
      },
    },
    challenge: {
      title: "Ổn định quá trình xả Worker bất đồng bộ",
      prompt:
        "Loại bỏ tình trạng bão hòa hàng đợi trong pipeline bất đồng bộ từ checkout sang thông báo để ít nhất 30 mục hoàn tất với p95 Xả Worker Bất đồng bộ <= 110 ms và Tỷ lệ lỗi <= 3%.",
      hints: [
        "Ở mức mặc định 140 RPS với `Downstream Failure: INJECTED` (58 ms), 4 worker chỉ xử lý được ~69 RPS.",
        "Chuyển `Downstream Failure` sang `HEALTHY` (16 ms) và/hoặc tăng `Concurrency/Pool` lên `8` hoặc `12`, sau đó nhấn Reset.",
      ],
      successMessage:
        "Quá trình xả bất đồng bộ đã ổn định! Năng lực worker khớp với tốc độ đến, giữ tồn đọng hàng đợi nông và p95 pipeline <= 110 ms.",
    },
    nodeExplanations: {
      "checkout-api": {
        label: "Checkout API",
        role: "Producer đồng bộ tại biên (10 slot, độ trễ ~10 ms) commit trạng thái đơn hàng lõi và bàn giao tác vụ thông báo tới `async-handoff`.",
        healthyBehavior:
          "Tiếp nhận mượt mà 140+ RPS và đẩy sự kiện vào hàng đợi nhanh chóng mà không phải chờ khâu render email tầng dưới.",
        failureMode:
          "Nếu `async-handoff` bị đầy do worker đình trệ, lời gọi enqueue sẽ gặp backpressure/từ chối và làm tăng tỷ lệ lỗi của `checkout-api`.",
        tuningTip:
          "Kết hợp `checkout-api` với mẫu Transactional Outbox khi phát sự kiện để sự cố broker không bao giờ làm mất các đơn hàng đã commit.",
      },
      "async-handoff": {
        label: "Async Event Bus",
        role: "Hàng đợi thông điệp có giới hạn (12 slot điều phối, độ sâu tối đa 48, truyền dẫn 3 ms) đệm các sự kiện `OrderPlaced` giữa `checkout-api` và `email-worker`.",
        healthyBehavior:
          "Hấp thụ êm ái các đợt bùng nổ ngắn hạn trong khi `email-worker` xả sự kiện với thông lượng ổn định.",
        failureMode:
          "Khi năng lực worker tụt xuống dưới RPS đến, hàng đợi 48 slot đầy hoàn toàn và từ chối các lượt enqueue mới.",
        tuningTip:
          "Cảnh báo theo consumer lag / độ sâu hàng đợi *trước khi* chạm giới hạn bộ đệm, và tách các hàng đợi nhanh/quan trọng khỏi các hàng đợi email hàng loạt chậm chạp.",
      },
      "email-worker": {
        label: "Notification Pool",
        role: "Pool consumer bất đồng bộ (cấu hình 2–12 slot; 16 ms khi khỏe mạnh vs. 58 ms khi suy giảm) thực thi các tác vụ phụ không chặn luồng.",
        healthyBehavior:
          "Xả các tác vụ thông báo đang xếp hàng nhanh hơn RPS đến (`poolSize / latency > RPS`) với tích tụ hàng đợi tối thiểu.",
        failureMode:
          "Dưới `Downstream Failure: INJECTED` (58 ms) với chỉ 4 worker (~69 RPS), năng lực worker tụt xuống dưới 140 RPS và gây ứ ngược lên bus.",
        tuningTip:
          "Tự động mở rộng worker pool dựa trên độ trễ hàng đợi (queue lag) thay vì chỉ nhìn CPU, vì chờ I/O từ SMTP/API bên ngoài khiến mức sử dụng CPU vẫn thấp.",
      },
    },
    quiz: {
      "sa-q1": {
        conceptTag: "critical-path-design",
        question:
          "Trong quy trình checkout thương mại điện tử, thao tác nào nhìn chung BẮT BUỘC phải giữ đồng bộ (hoặc tương tác trực tiếp) trong lúc người dùng chờ, thay vì đẩy sang hàng đợi bất đồng bộ?",
        options: {
          a: {
            text: "Giữ bước xác thực thanh toán & kiểm tra tồn kho đồng bộ; đẩy email xác nhận, hóa đơn PDF và cập nhật phân tích dữ liệu sang hàng đợi bất đồng bộ.",
          },
          b: {
            text: "Biến việc gửi email xác nhận qua SMTP thành đồng bộ và đưa bước kiểm tra gian lận/thanh toán vào hàng đợi chạy theo lô ban đêm.",
            whyWrong:
              "Người dùng cần xác nhận thanh toán ngay lập tức trước khi thấy 'Đặt hàng thành công', trong khi email có thể tới chậm hơn vài giây.",
          },
          c: {
            text: "Đẩy mọi lượt đọc trang sản phẩm HTTP GET lên một topic Kafka bất đồng bộ với payload phản hồi rỗng.",
            whyWrong:
              "Các truy vấn đọc tương tác đòi hỏi phản hồi đồng bộ ngay lập tức.",
          },
          d: {
            text: "Chờ đồng bộ cả 14 máy in kho hàng tầng dưới in xong mới trả HTTP 200 cho trình duyệt.",
            whyWrong:
              "Trói chặt trải nghiệm checkout vào phần cứng ngoại vi chậm chạp sẽ phá hủy độ sẵn sàng và độ trễ.",
          },
        },
        explanation:
          "Chỉ đặt các bất biến cứng hiển thị trực tiếp cho người dùng lên đường dẫn đồng bộ quan trọng; đẩy các tác vụ phụ chậm hoặc không chặn luồng vào hàng đợi bất đồng bộ.",
      },
      "sa-q2": {
        conceptTag: "async-capacity",
        question:
          "Một hàng đợi bất đồng bộ đặt trước pool `email-worker` gồm 4 thread, và mỗi lời gọi API email mất 58 ms. Điều gì xảy ra nếu 140 đơn hàng/giây đến liên tục trong 10 phút?",
        options: {
          a: {
            text: "Vì trần xả của worker (`4 / 0.058 ≈ 69/s`) nhỏ hơn tốc độ đến (`140/s`), độ trễ hàng đợi (queue lag) tăng không giới hạn cho tới khi tràn RAM/đĩa hoặc rớt thông điệp.",
          },
          b: {
            text: "Hàng đợi tự động tăng gấp đôi tốc độ mạng của từng thread xuống còn 29 ms.",
            whyWrong:
              "Hàng đợi chỉ đệm thông điệp; chúng không thể tăng tốc độ trễ SMTP ở tầng dưới.",
          },
          c: {
            text: "Hàng đợi bất đồng bộ tự động nén 140 sự kiện thành 1 email.",
            whyWrong:
              "Các thông báo tiêu chuẩn theo từng đơn hàng vẫn thực thi 1 job mỗi đơn trừ khi được gộp tường minh.",
          },
          d: {
            text: "Hàng đợi chạy với 0 RAM và không bao giờ đầy bất kể độ trễ.",
            whyWrong:
              "Mọi broker đều có giới hạn bộ nhớ/ổ đĩa hữu hạn và ngưỡng lưu giữ (retention).",
          },
        },
        explanation:
          "Hàng đợi san phẳng các đợt tăng tải *tạm thời* (`peak > capacity` trong thời gian ngắn); lưu lượng duy trì vượt quá tốc độ xả của consumer đòi hỏi phải mở rộng worker hoặc xả tải.",
      },
      "sa-q3": {
        conceptTag: "async-tradeoffs",
        question:
          "Các team phải kế thừa những độ phức tạp mới nào khi thay thế một lời gọi REST đồng bộ bằng hàng đợi thông điệp bất đồng bộ?",
        options: {
          a: {
            text: "Eventual consistency, xử lý gửi trùng lặp (idempotency), Dead Letter Queue (DLQ) và tương quan dấu vết phân tán (trace correlation) qua các chặng bất đồng bộ.",
          },
          b: {
            text: "Database mất toàn bộ khả năng hỗ trợ B-Tree index.",
            whyWrong:
              "Lựa chọn cơ chế nhắn tin không ảnh hưởng tới việc đánh index cục bộ của database.",
          },
          c: {
            text: "Client không thể dùng HTTPS tại API Gateway được nữa.",
            whyWrong:
              "API bên ngoài vẫn dùng HTTPS trong khi các dịch vụ nội bộ giao tiếp bất đồng bộ.",
          },
          d: {
            text: "Sự cố crash ở worker tự động xóa các đơn hàng đã commit trong `checkout-api`.",
            whyWrong:
              "Sự cô lập của hàng đợi đảm bảo việc crash ở worker *không* rollback các đơn hàng đã commit ở tầng trên.",
          },
        },
        explanation:
          "Giao tiếp bất đồng bộ đánh đổi luồng điều khiển request/response đơn giản lấy sự tách rời theo thời gian, đòi hỏi correlation ID, consumer mang tính idempotent và giám sát DLQ.",
      },
      "sa-q4": {
        conceptTag: "request-reply-async",
        question:
          "Nếu client cần kết quả của một tác vụ xuất video chậm mất 12 giây được kích hoạt qua hàng đợi bất đồng bộ, mẫu HTTP API chuẩn là gì?",
        options: {
          a: {
            text: "Trả về ngay `202 Accepted` kèm `job_id` / URL trạng thái, và để client thực hiện polling, dùng SSE hoặc nhận sự kiện hoàn tất qua WebSocket/webhook.",
          },
          b: {
            text: "Giữ kết nối HTTP của API Gateway mở suốt 12 giây trên mọi thread.",
            whyWrong:
              "Các lời gọi HTTP chặn lâu sẽ trói kết nối gateway và đụng ngưỡng timeout của proxy.",
          },
          c: {
            text: "Trả về `404 Not Found` cho đến khi worker chạy xong.",
            whyWrong:
              "404 báo hiệu tài nguyên không tồn tại, không phải tác vụ nền đã được tiếp nhận.",
          },
          d: {
            text: "Ép trình duyệt kết nối trực tiếp tới cổng TCP của message broker nội bộ.",
            whyWrong:
              "Trình duyệt không bao giờ được phép kết nối trực tiếp vào các message broker nội bộ.",
          },
        },
        explanation:
          "`202 Accepted` + polling trạng thái/SSE/webhook tránh giữ mở các thread tại biên đồng thời mang lại phản hồi tiến độ rõ ràng cho người dùng.",
      },
      "sa-q5": {
        conceptTag: "poison-pill",
        question:
          "Trong một worker pool bất đồng bộ, điều gì xảy ra nếu một payload sai định dạng ném ra ngoại lệ không được bắt ở mọi lần retry mà không có Dead Letter Queue (DLQ)?",
        options: {
          a: {
            text: "Thông điệp 'poison pill' đó lặp vô tận, lãng phí slot concurrency của worker và chặn các tác vụ khỏe mạnh đang xếp hàng phía sau nó.",
          },
          b: {
            text: "Broker tự động sửa các trường JSON bị lỗi sau 3 lần thử.",
            whyWrong:
              "Message broker vận chuyển các payload mờ (opaque) và không thể tự sửa lỗi schema ứng dụng.",
          },
          c: {
            text: "Database của producer lập tức rollback toàn bộ giao dịch từ ngày hôm qua.",
            whyWrong:
              "Các giao dịch đã commit của producer độc lập với việc retry của async consumer tầng dưới.",
          },
          d: {
            text: "Độ trễ worker tụt xuống 0 ms.",
            whyWrong:
              "Vòng lặp retry tiêu tốn slot của worker và làm phình to độ trễ tồn đọng.",
          },
        },
        explanation:
          "Mọi pipeline consumer bất đồng bộ đều cần số lần retry hữu hạn cộng với DLQ để các thông điệp không thể xử lý được cách ly mà không làm đói lưu lượng khỏe mạnh.",
      },
    },
    realWorldUseCases: [
      {
        system: "Stripe Webhooks & Gửi biên nhận",
        scenario:
          "Xác thực thanh toán trả về đồng bộ trong vài mili-giây, trong khi email biên nhận, tổng hợp phân tích và retry webhook tới merchant chạy bất đồng bộ.",
        whyItFits:
          "Các endpoint webhook của merchant bị chậm hoặc ngoại tuyến không bao giờ được phép làm đình trệ tỷ lệ chuyển đổi checkout tại máy POS.",
      },
      {
        system: "Pipeline Hoàn tất Chuyến đi của Uber",
        scenario:
          "Kết thúc chuyến đi xác nhận ngay lập tức trên ứng dụng tài xế trong khi các consumer bất đồng bộ tính biên lai giá tăng (surge), gửi thông báo và cập nhật thanh toán cho tài xế.",
        whyItFits:
          "Cô lập độ phản hồi trước mắt người dùng khỏi hàng tá consumer fan-out xử lý hóa đơn, gian lận và báo cáo ở tầng dưới.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tách rời độ trễ và độ sẵn sàng của bên gọi khỏi các consumer tầng dưới chậm chạp và hấp thụ các đợt bùng nổ lưu lượng.",
        "Cho phép mở rộng độc lập giữa API producer và các pool worker chạy nền.",
      ],
      cons: [
        "Đem lại eventual consistency, chi phí vận hành broker, xử lý gửi trùng lặp và khó debug đầu-cuối hơn.",
        "Không phù hợp cho các thao tác người dùng cần câu trả lời đậu/trượt đồng bộ ngay lập tức trừ khi kết hợp với `202` + polling trạng thái/SSE.",
      ],
      useWhen:
        "Công việc không chặn luồng phản hồi tức thì (thông báo, đánh chỉ mục, webhook, ETL) hoặc mất thời gian lâu hơn ngân sách HTTP tương tác.",
      avoidWhen:
        "Bên gọi cần xác nhận có thẩm quyền ngay lập tức (xác thực đăng nhập, khóa tồn kho thời gian thực, truy vấn tìm kiếm đồng bộ) với hạ tầng tối giản.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES đo tổng độ trễ truy vết đầu-cuối từ `checkout-api` xuyên qua `async-handoff` và `email-worker` để người học quan sát trực tiếp tình trạng bão hòa xả bất đồng bộ.",
        "`email-worker` chạy với `poolConcurrency` có thể cấu hình (`2, 4, 8, 12`) và độ trễ trung bình (`16 ms` khỏe mạnh vs. `58 ms` suy giảm).",
      ],
      limitations: [
        "Không tách riêng độ trễ `202 Accepted` hướng người dùng của `checkout-api` khỏi độ trễ hoàn tất nền của `email-worker` trong chỉ số p95 tổng hợp.",
        "Không mô phỏng cách ly DLQ hay fan-out Pub/Sub đa consumer (được trình bày ở Track 05).",
      ],
      disclaimer:
        "Trong production, độ trễ checkout hướng người dùng chỉ tính tới bước commit vào hàng đợi bền vững/outbox, trong khi độ trễ xả của worker được theo dõi như một SLI consumer-lag riêng.",
    },
    references: {
      "ref-hohpe-eip": {
        title: "Enterprise Integration Patterns — Nhắn tin Bất đồng bộ",
        note: "Các mẫu nền tảng cho request-reply bất đồng bộ, competing consumers và tách rời theo thời gian.",
      },
      "ref-richardson-async-messaging": {
        title: "Microservices Pattern: Giao tiếp Bất đồng bộ (Messaging)",
        note: "Đối chiếu R/R đồng bộ với giao tiếp broker bất đồng bộ về độ sẵn sàng, sự ràng buộc và phục hồi sự cố.",
      },
    },
  },

  // =========================================================================
  // 53. gRPC vs REST
  // =========================================================================
  "t7-53-grpc-vs-rest": {
    title: "gRPC vs REST",
    subtitle:
      "Hợp đồng Protobuf đa luồng trên HTTP/2 vs. HTTP/1.1 JSON API dễ đọc cho con người",
    summary:
      "So sánh REST (HTTP/1.1 + JSON) với gRPC (HTTP/2 + Protocol Buffers) về kích thước payload qua dây mạng, connection pooling, tắc nghẽn Head-of-Line (HoL) tầng ứng dụng, streaming hai chiều và ràng buộc proxy trên trình duyệt.",
    learningObjectives: [
      "Định lượng mức tiết kiệm byte truyền tải và serialization của khung nhị phân Protobuf + header HPACK so với văn bản JSON + header HTTP/1.1 không nén.",
      "Giải thích cách ghép kênh luồng (stream multiplexing) của HTTP/2 triệt tiêu tắc nghẽn Head-of-Line tầng ứng dụng trên 6 kết nối của HTTP/1.1—trong khi vẫn chia sẻ rủi ro HoL ở tầng vận chuyển TCP đơn lẻ.",
      "Lựa chọn REST/JSON cho các API công khai/trình duyệt trực tiếp và gRPC cho service mesh nội bộ concurrency cao hoặc streaming hai chiều nguyên bản.",
    ],
    theorySections: {
      "grpc-wire-and-contracts": {
        heading: "Hợp đồng Protobuf nhị phân vs. Payload JSON dạng văn bản",
        summary:
          "Protobuf thay thế tên trường JSON dài dòng bằng thẻ số nhỏ gọn trên đường truyền và sinh mã schema `.proto` chặt chẽ, cắt giảm mạnh byte mạng và CPU phân tích.",
        body: "REST trên HTTP/1.1 + JSON nổi bật ở tính cởi mở: mọi trình duyệt, lệnh curl hay lập trình viên bên thứ ba đều có thể đọc trực tiếp payload dễ hiểu mà không cần sinh mã. Tuy nhiên, JSON lặp lại tên trường chuỗi trên mọi đối tượng và mã hóa số dưới dạng văn bản ASCII (mức phình ~1.4x trong mô hình của chúng ta, cộng thêm ~380 B header HTTP/1.1 không nén mỗi lần gọi). **gRPC** kết hợp **Protocol Buffers (Protobuf)**—nơi các file IDL `.proto` biên dịch thành stub client/server định kiểu chặt và mã hóa trường bằng thẻ số gọn (~0.55x kích thước logic)—với nén header **HTTP/2 HPACK** (~46 B khung mỗi lần gọi sau 80 B khởi tạo bảng). Trên các liên kết microservice nội bộ QPS cao, điều này giảm đáng kể băng thông và CPU parse JSON.",
        keyPoints: [
          "Protobuf đảm bảo tương thích schema tiến/lùi chặt chẽ qua các trường đánh số (`= 1`, `= 2`) thay vì cấu trúc JSON tùy tiện.",
          "Nén header HPACK tránh gửi lại các HTTP header lặp đi lặp lại (`Authorization`, `User-Agent`) trên mọi RPC.",
          "Vì khung nhị phân Protobuf không thể đọc trực tiếp bằng mắt thường, hệ sinh thái gRPC nội bộ dựa vào `grpcurl`, Postman/Evans hoặc codegen định kiểu.",
        ],
      },
      "grpc-http2-multiplexing-and-browser": {
        heading: "Ghép kênh HTTP/2, Streaming và Ranh giới Trình duyệt",
        summary:
          "gRPC ghép kênh hàng tá luồng đồng thời trên 1 kết nối TCP và hỗ trợ streaming hai chiều, nhưng trình duyệt đòi hỏi một proxy (`grpc-web` / Envoy).",
        body: "Trong HTTP/1.1, một kết nối chỉ xử lý một cặp request-response tại một thời điểm, nên client phải mở một pool có giới hạn (chặn ở 6 kết nối TCP tại đây). Gửi 10 hoặc 40 lời gọi đồng thời làm các request dư bị kẹt trong hàng đợi Head-of-Line (HoL) tầng ứng dụng (`10 - 6 = 4` tắc nghẽn; `40 - 6 = 34` tắc nghẽn). **HTTP/2** ghép kênh toàn bộ 40 luồng đồng thời trên **1 kết nối TCP bền vững** (`0` tắc nghẽn HoL tầng ứng dụng) và hỗ trợ nguyên bản unary, server-streaming, client-streaming và **bidirectional streaming** RPC. Lưu ý hai sắc thái quan trọng: (1) một gói tin bị rơi trên socket TCP dùng chung duy nhất đó vẫn có thể làm kẹt toàn bộ các luồng HTTP/2 ở tầng *vận chuyển* (TCP HoL blocking, chỉ được giải quyết bởi HTTP/3/QUIC), và (2) API `fetch` của trình duyệt không phơi bày khung/trailer HTTP/2 thô, nên **gRPC trực tiếp từ trình duyệt** đòi hỏi một proxy chuyển dịch Envoy/`grpc-web`.",
        keyPoints: [
          "HTTP/2 triệt tiêu tắc nghẽn HoL tầng ứng dụng qua hơn 6 lời gọi đồng thời bằng 1 socket TCP ghép kênh.",
          "HTTP/2 dùng chung một TCP duy nhất vẫn mang rủi ro TCP HoL ở tầng vận chuyển khi mất gói tin.",
          "Dùng REST/JSON (hoặc chuyển mã GraphQL/REST) tại biên trình duyệt công khai trừ khi nhu cầu streaming `grpc-web` đủ lớn để biện minh cho một proxy.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra chế độ REST trình duyệt",
        "Chuyển sang Service Mesh nội bộ",
        "Bật Streaming đồng thời",
      ],
      challengeTargetSummary:
        "Tắt Browser Direct, đặt Concurrent Calls >= 10 và bật Streaming để tối ưu hiệu quả HTTP/2 Protobuf",
    },
    guidedSteps: {
      "grpc-step-1": {
        title: "Kiểm tra workload trình duyệt trực tiếp (Ưu thế REST)",
        instruction:
          "Quan sát trạng thái ban đầu: `Browser Direct: ON (Browser Client)`, `Concurrent Calls: 1`, `Streaming: OFF`, `Payload Size: 4KB`.",
        recommendedAction:
          "Kiểm tra huy hiệu Recommendation và ghi chú Browser Gateway cho cả REST lẫn gRPC.",
        observationPrompt:
          "Với một lời gọi trình duyệt đơn lẻ không streaming, REST thắng (`Recommended: REST`) vì trình duyệt gọi HTTP/1.1 + JSON nguyên bản trong khi gRPC cần một chặng proxy `grpc-web`/Envoy (+6 ms).",
      },
      "grpc-step-2": {
        title: "Chuyển sang Service Mesh nội bộ và tăng Concurrency",
        instruction:
          "Chuyển `Browser Direct` sang `OFF (Service Mesh)` và nâng `Concurrent Calls` lên `10` hoặc `40`.",
        recommendedAction:
          "Nhấn `OFF (Service Mesh)` và chọn `10` (hoặc `40`) ở mục Concurrent Calls.",
        observationPrompt:
          "Chú ý `HoL Stalls` của REST nhảy lên `4` (ở 10 lời gọi) hoặc `34` (ở 40 lời gọi) qua giới hạn 6 kết nối, trong khi gRPC ghép kênh mọi luồng trên 1 kết nối TCP với `0` tắc nghẽn HoL tầng ứng dụng.",
      },
      "grpc-step-3": {
        title: "Bật Bidirectional Streaming",
        instruction:
          "Chuyển `Streaming` sang `ON (Bidirectional)` để so sánh streaming HTTP/2 nguyên bản với các giải pháp vòng qua polling/SSE của REST.",
        recommendedAction:
          "Nhấn `ON (Bidirectional)` trong khi giữ `Browser Direct: OFF` và `Concurrent Calls >= 10`.",
        observationPrompt:
          "gRPC đạt mức tiết kiệm ~60% byte truyền tải, hỗ trợ bidirectional streaming nguyên bản và độ trễ mô hình hóa thấp hơn rõ rệt—hoàn thành thử thách.",
      },
    },
    experiments: {
      "grpc-exp-payload-scaling": {
        title: "Mức tiết kiệm đường truyền từ Payload 512B tới 32KB",
        hypothesis:
          "So sánh payload 512B vs. 32KB cho thấy cả độ gọn thẻ Protobuf và nén header HPACK giúp tiết kiệm ~60%+ tổng số byte trên dây mạng.",
        controlsToAdjust: [
          "Browser Direct -> OFF (Service Mesh)",
          "So sánh Payload Size -> 512B vs 4KB vs 32KB",
        ],
        expectedObservation:
          "Ở mức 512B, chi phí header HTTP/1.1 (380B) áp đảo kích thước payload JSON; ở mức 32KB, độ phình văn bản 1.4x của JSON so với mã hóa 0.55x của Protobuf tạo ra mức tiết kiệm cỡ KB khổng lồ trên mỗi lời gọi.",
        takeaway:
          "gRPC tiết kiệm cả chi phí header cố định trên các RPC siêu nhỏ lẫn kích thước mã hóa payload trên các thông điệp nội bộ lớn.",
      },
      "grpc-exp-tcp-hol-nuance": {
        title: "Nhận diện rủi ro Transport HoL trên TCP đơn lẻ",
        hypothesis:
          "Nâng Concurrent Calls từ 1 lên 10 hoặc 40 trên gRPC xóa bỏ tắc nghẽn HoL ứng dụng (`0`) trong khi làm nổi bật chỉ báo `Shared TCP Transport HoL Risk`.",
        controlsToAdjust: [
          "So sánh Concurrent Calls -> 1 vs 10 vs 40",
        ],
        expectedObservation:
          "Ở mức 10+ luồng đồng thời trên 1 kết nối TCP, gRPC triệt tiêu hàng đợi pool của HTTP/1.1 nhưng vẫn gắn cảnh báo `Shared TCP Transport HoL Risk`.",
        takeaway:
          "HTTP/2 giải quyết HoL blocking ở *tầng ứng dụng*, không phải HoL blocking khi mất gói *TCP* trong kernel—trên các mạng WAN dễ mất gói, cần tới HTTP/3 (QUIC) hoặc nhiều kênh gRPC.",
      },
    },
    challenge: {
      title: "Tối ưu Streaming trong Service Mesh nội bộ",
      prompt:
        "Cấu hình bộ so sánh RPC cho một microservice mesh nội bộ (`Browser Direct: OFF`) xử lý concurrency cao (`Concurrent Calls >= 10`) với bidirectional streaming nguyên bản (`Streaming: ON`).",
      hints: [
        "Đặt `Browser Direct` thành `OFF (Service Mesh)`.",
        "Chọn `10` hoặc `40` dưới `Concurrent Calls` và bật `Streaming` sang `ON (Bidirectional)`.",
      ],
      successMessage:
        "RPC cho Service Mesh đã được tối ưu! gRPC ghép kênh các luồng đồng thời qua HTTP/2 với khung Protobuf gọn nhẹ và bidirectional streaming nguyên bản.",
    },
    nodeExplanations: {
      "rest-http1-json": {
        label: "REST (HTTP/1.1 + JSON)",
        role: "API tài nguyên dạng văn bản sử dụng các kết nối HTTP/1.1 (giới hạn pool 6 socket) và serialization JSON.",
        healthyBehavior:
          "Lý tưởng cho các request trình duyệt concurrency thấp, API công khai cho lập trình viên và debug cực kỳ dễ dàng bằng curl/DevTools.",
        failureMode:
          "Gặp hàng đợi Head-of-Line tầng ứng dụng khi vượt quá 6 lời gọi đồng thời (`HoL Stalls = calls - 6`) và lãng phí băng thông cho các header văn bản và tên trường lặp lại.",
        tuningTip:
          "Bật HTTP/2 hoặc HTTP/3 trên các CDN/gateway REST công khai và nén gzip/brotli cho phản hồi JSON lớn trong khi vẫn giữ hợp đồng công khai dễ đọc cho con người.",
      },
      "grpc-http2-protobuf": {
        label: "gRPC (HTTP/2 + Protobuf)",
        role: "Framework RPC nhị phân biên dịch schema `.proto` thành stub định kiểu chặt qua các luồng HTTP/2 ghép kênh với nén header HPACK.",
        healthyBehavior:
          "Ghép kênh 10–40+ lời gọi đồng thời lên 1 socket TCP với 0 tắc nghẽn HoL tầng ứng dụng, lượng byte truyền tải gọn và hỗ trợ bidirectional streaming.",
        failureMode:
          "Không thể gọi trực tiếp từ `fetch` của trình duyệt nếu thiếu proxy Envoy/`grpc-web`, và một kết nối TCP duy nhất có thể bị nghẽn transport HoL khi mất gói tin.",
        tuningTip:
          "Dùng gRPC cho giao tiếp nội bộ giữa các microservice (East-West), và giữ REST/JSON hoặc GraphQL tại biên trình duyệt (kèm chuyển mã JSON-sang-gRPC của Envoy nếu muốn).",
      },
    },
    quiz: {
      "grpc-q1": {
        conceptTag: "http2-multiplexing",
        question:
          "Tại sao gRPC hiển thị `0` tắc nghẽn Head-of-Line tầng ứng dụng ở 40 lời gọi đồng thời trong khi HTTP/1.1 REST hiển thị `34` tắc nghẽn qua pool 6 kết nối?",
        options: {
          a: {
            text: "HTTP/2 xen kẽ các khung (frame) từ toàn bộ 40 luồng logic đồng thời trên một kết nối TCP duy nhất thay vì tuần tự hóa mỗi socket HTTP/1.1 chỉ phục vụ một request đang chạy.",
          },
          b: {
            text: "gRPC tự động mở 400 socket UDP cho mỗi lời gọi.",
            whyWrong:
              "gRPC chạy qua HTTP/2 ghép kênh trên nền TCP, không phải 400 socket UDP.",
          },
          c: {
            text: "Payload Protobuf bỏ qua hoàn toàn card mạng của hệ điều hành.",
            whyWrong:
              "Protobuf vẫn truyền qua ngăn xếp TCP/IP của hệ điều hành.",
          },
          d: {
            text: "HTTP/1.1 cấm gửi các đối tượng JSON lớn hơn 100 byte.",
            whyWrong:
              "HTTP/1.1 không có giới hạn JSON 100 byte; nút cổ chai của nó là concurrency trên mỗi socket.",
          },
        },
        explanation:
          "Khung nhị phân HTTP/2 gán một Stream ID cho từng RPC để hàng tá lời gọi đồng thời chia sẻ chung một socket mà không phải chờ nhau ở tầng ứng dụng.",
      },
      "grpc-q2": {
        conceptTag: "tcp-hol-nuance",
        question:
          "Mặc dù gRPC triệt tiêu HoL blocking ở *tầng ứng dụng* qua HTTP/2, lưu ý quan trọng nào ở tầng vận chuyển vẫn còn khi chạy 40 luồng trên 1 kết nối TCP?",
        options: {
          a: {
            text: "Nếu chỉ một gói TCP bị mất trên mạng hay rớt gói, cơ chế phân phối luồng byte đúng thứ tự nghiêm ngặt của TCP sẽ làm kẹt *tất cả* 40 luồng HTTP/2 ghép kênh cho tới khi truyền lại xong.",
          },
          b: {
            text: "HTTP/2 cấm mã hóa TLS trên các mạng nội bộ.",
            whyWrong:
              "gRPC trên HTTP/2 tiêu chuẩn vẫn sử dụng TLS / mTLS.",
          },
          c: {
            text: "Nén HPACK làm hỏng các trường số nguyên bất cứ khi nào concurrency vượt quá 10.",
            whyWrong:
              "HPACK nén header một cách tất định mà không làm hỏng payload.",
          },
          d: {
            text: "gRPC tự động quay ngược về HTTP/1.0 sau 10 request.",
            whyWrong:
              "Các kết nối HTTP/2 duy trì bền vững cho các luồng ghép kênh.",
          },
        },
        explanation:
          "TCP đảm bảo phân phối byte đúng thứ tự trên toàn bộ socket, nên một segment TCP bị mất sẽ làm đình trệ mọi luồng HTTP/2 dùng chung socket đó (khác với QUIC/HTTP/3).",
      },
      "grpc-q3": {
        conceptTag: "browser-proxy",
        question:
          "Tại sao trình duyệt web công khai thường tiêu thụ REST/JSON (hoặc cần proxy Envoy `grpc-web`) thay vì nói chuyện trực tiếp bằng gRPC thô?",
        options: {
          a: {
            text: "Sandbox `fetch`/`XHR` của trình duyệt không phơi bày khả năng kiểm soát khung HTTP/2 mức thấp và trailing status header (`grpc-status`) mà gRPC nguyên bản yêu cầu.",
          },
          b: {
            text: "Trình duyệt không thể phân tích các ArrayBuffer nhị phân trong JavaScript.",
            whyWrong:
              "Trình duyệt hỗ trợ `ArrayBuffer` và `Uint8Array`; phần còn thiếu là quyền điều khiển HTTP/2 trailer và frame thô.",
          },
          c: {
            text: "gRPC chỉ hoạt động trên máy chủ Linux ARM64.",
            whyWrong:
              "gRPC hoạt động đa nền tảng xuyên suốt các kiến trúc và hệ điều hành.",
          },
          d: {
            text: "REST/JSON không thể trả về mã trạng thái HTTP như 200 hay 404.",
            whyWrong:
              "REST dựa trực tiếp vào các mã trạng thái HTTP chuẩn.",
          },
        },
        explanation:
          "gRPC nguyên bản phụ thuộc vào khung HTTP/2 DATA và các header kết thúc (`END_STREAM` trailers), những thứ bị API JS của trình duyệt trừu tượng hóa ẩn đi—nên cần `grpc-web` hoặc chuyển mã REST tại biên.",
      },
      "grpc-q4": {
        conceptTag: "protobuf-evolution",
        question:
          "Các schema `.proto` của Protobuf hỗ trợ tương thích tiến/lùi an toàn như thế nào khi các microservice tiến hóa độc lập?",
        options: {
          a: {
            text: "Các trường được nhận diện trên đường truyền bằng thẻ số bất biến (`= 1`, `= 2`), nên các thẻ tùy chọn mới có thể được thêm vào và các thẻ chưa biết được bỏ qua an toàn mà không làm hỏng client cũ.",
          },
          b: {
            text: "Protobuf bắt buộc mọi client và server trên toàn thế giới phải deploy lại đồng thời cùng lúc.",
            whyWrong:
              "Khả năng triển khai độc lập thông qua tiến hóa thẻ số là một trong những mục tiêu thiết kế chính của Protobuf.",
          },
          c: {
            text: "Protobuf gửi toàn bộ file mã nguồn `.proto` bên trong mọi thông điệp RPC.",
            whyWrong:
              "Payload đường truyền chỉ mang các số thẻ gọn nhẹ chứ không gửi đầy đủ tên trường hay schema `.proto`.",
          },
          d: {
            text: "Bằng cách tái sử dụng các số thẻ cũ đã xóa cho các kiểu dữ liệu khác nhau ở mỗi bản phát hành.",
            whyWrong:
              "Tái sử dụng số thẻ đã xóa sẽ làm hỏng giải mã đường truyền; các thẻ lỗi thời phải được đánh dấu `reserved`.",
          },
        },
        explanation:
          "Không bao giờ tái sử dụng hoặc đánh số lại các thẻ trường Protobuf hiện có (hãy `reserved` các thẻ đã xóa), khi đó việc thêm trường mới sẽ giữ được tương thích tiến và lùi.",
      },
      "grpc-q5": {
        conceptTag: "load-balancing-grpc",
        question:
          "Bẫy cân bằng tải tinh vi nào xảy ra nếu bạn đặt một **L4 TCP Load Balancer** thuần túy phía trước các máy chủ gRPC?",
        options: {
          a: {
            text: "Vì HTTP/2 ghép kênh hàng nghìn RPC lên một kết nối TCP sống lâu, L4 balancer sẽ ghim toàn bộ RPC từ một client vào đúng một pod backend duy nhất cho tới khi socket đóng.",
          },
          b: {
            text: "L4 Load Balancer tự động chuyển đổi payload Protobuf sang XML.",
            whyWrong:
              "L4 balancer chỉ chuyển tiếp các segment TCP thô mà không kiểm tra hay viết lại payload.",
          },
          c: {
            text: "gRPC đánh rơi toàn bộ lời gọi mỗi khi có hai server chạy sau Load Balancer.",
            whyWrong:
              "gRPC mở rộng trơn tru phía sau các balancer nhận biết L7 hoặc cân bằng tải phía client.",
          },
          d: {
            text: "L4 balancer nhân đôi số lượng pool kết nối HTTP/1.1.",
            whyWrong:
              "gRPC dùng một/vài kết nối HTTP/2 bền vững thay vì các pool HTTP/1.1.",
          },
        },
        explanation:
          "Socket HTTP/2 ghép kênh sống lâu vô hiệu hóa cân bằng tải mức kết nối của L4; gRPC cần proxy L7 hiểu HTTP/2 (Envoy/Linkerd) hoặc client-side lookaside load balancing.",
      },
    },
    realWorldUseCases: [
      {
        system: "Google Stubby / Cloud gRPC Internal Mesh",
        scenario:
          "Hàng triệu RPC microservice nội bộ mỗi giây trao đổi telemetry định kiểu chặt, các shard tìm kiếm và kiểm tra xác thực xuyên suốt các trung tâm dữ liệu.",
        whyItFits:
          "Codegen Protobuf thực thi hợp đồng đa ngôn ngữ chặt chẽ trong khi khung truyền tải gọn nhẹ và ghép kênh HTTP/2 tiết kiệm CPU và băng thông ở quy mô khổng lồ.",
      },
      {
        system: "API công khai REST/JSON của Stripe & GitHub",
        scenario:
          "Lập trình viên bên thứ ba tích hợp webhook thanh toán và tự động hóa repo trực tiếp từ trình duyệt, curl và các script gọn nhẹ.",
        whyItFits:
          "REST + JSON tối ưu hóa khả năng tiếp cận của hệ sinh thái, HTTP caching và debug dễ dàng mà không đòi hỏi toolchain build `.proto`.",
      },
    ],
    tradeOffs: {
      pros: [
        "gRPC cắt giảm byte mạng và CPU serialization qua Protobuf nhị phân, ghép kênh lời gọi đồng thời qua HTTP/2 và cung cấp streaming nguyên bản + hợp đồng `.proto` chặt chẽ.",
        "REST + JSON hoạt động phổ quát trên trình duyệt và công cụ lập trình với zero codegen cùng payload dễ đọc cho con người.",
      ],
      cons: [
        "gRPC đòi hỏi pipeline build `.proto`, proxy `grpc-web`/Envoy cho trình duyệt và cân bằng tải hiểu L7 cho socket HTTP/2.",
        "HTTP/1.1 + JSON chịu tắc nghẽn hàng đợi HoL của pool kết nối dưới concurrency cao, chi phí đường truyền dài dòng và không có stream hai chiều nguyên bản.",
      ],
      useWhen:
        "Dùng gRPC cho các mesh giao tiếp nội bộ giữa microservice thông lượng cao và các pipeline streaming; dùng REST/JSON tại các biên công khai và trình duyệt.",
      avoidWhen:
        "Ép buộc gRPC thô lên các endpoint CRUD bên ngoài đơn giản nơi tương thích nguyên bản với trình duyệt và debug nhanh quan trọng hơn hiệu quả byte mạng.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình REST giả định chi phí văn bản JSON 1.4x + 380B header HTTP/1.1 (420B cho giải pháp streaming thay thế) và giới hạn pool 6 kết nối.",
        "Mô hình gRPC giả định mã hóa nhị phân Protobuf 0.55x + 46B khung HTTP/2 HPACK/DATA/gRPC mỗi lần gọi + 80B khởi tạo HPACK ban đầu trên 1 kết nối TCP.",
      ],
      limitations: [
        "Mô hình so sánh giải tích không mô phỏng phục hồi mất gói tin, nén JSON gzip/brotli hay tầng vận chuyển HTTP/3 (QUIC).",
        "Ước tính độ trễ đại diện cho 20 ms RTT lý tưởng + 4 ms xử lý server + hệ số nhân serialization tất định.",
      ],
      disclaimer:
        "Hãy đo lường mức nén thực tế, CPU serialization và chi phí proxy L7 trên chính schema thông điệp của bạn—JSON nén gzip có thể thu hẹp khoảng cách byte mạng thô nhưng Protobuf vẫn thắng về tốc độ CPU parse.",
    },
    references: {
      "ref-grpc-core-concepts": {
        title: "Các khái niệm cốt lõi, Kiến trúc và Vòng đời của gRPC",
        note: "Trình bày RPC unary/streaming, hợp đồng Protobuf IDL, deadline và khung HTTP/2.",
      },
      "ref-rfc-9113": {
        title: "RFC 9113: Đặc tả HTTP/2",
        note: "Định nghĩa luồng nhị phân ghép kênh, điều khiển luồng và nén header HPACK làm nền tảng cho gRPC.",
      },
    },
  },

  // =========================================================================
  // 54. Saga Pattern
  // =========================================================================
  "t7-54-saga-pattern": {
    title: "Saga Pattern",
    subtitle:
      "Bù trừ ngữ nghĩa theo chiều ngược, Orchestration vs. Choreography và lỗi khi bù trừ",
    summary:
      "Mô hình hóa các luồng nghiệp vụ phân tán đa dịch vụ thành chuỗi giao dịch ACID cục bộ nối tiếp ghép đôi với các hành động bù trừ ngược (compensating actions), so sánh Orchestration với Choreography và khảo sát điều gì xảy ra khi chính bước bù trừ cũng thất bại (`COMPENSATION_FAILED`).",
    learningObjectives: [
      "Thay thế Two-Phase Commit (2PC) gây chặn xuyên suốt các microservice bằng chuỗi giao dịch ACID cục bộ (`reserve_inventory -> charge_payment -> schedule_shipping`) và các bước bù trừ ngược.",
      "Đối chiếu Orchestration (máy trạng thái `SagaOrchestrator` tập trung) với Choreography (phản ứng sự kiện qua `DomainEventBus`) về sự ràng buộc, khả năng quan sát và rủi ro phụ thuộc vòng.",
      "Giải thích vì sao Saga thiếu tính Isolation của ACID (đọc bẩn trạng thái trung gian) và cách một bước bù trừ thất bại (`COMPENSATION_FAILED`) đòi hỏi retry idempotent, xử lý DLQ và đối soát thủ công.",
    ],
    theorySections: {
      "saga-local-tx-and-compensations": {
        heading: "Giao dịch ACID cục bộ và Hành động bù trừ ngược",
        summary:
          "Vì các microservice sở hữu database riêng, Saga hoàn tác các bước đã commit trước đó về mặt ngữ nghĩa theo thứ tự đảo ngược thay vì giữ khóa xuyên dịch vụ.",
        body: "Giữ khóa dòng phân tán xuyên suốt nhiều microservice bằng Two-Phase Commit (2PC) sẽ phá hủy độ sẵn sàng và gãy khi làm việc với các dịch vụ không đồng nhất (ví dụ API cổng thanh toán bên ngoài). **Saga Pattern** chia một luồng công việc phân tán (`inventory-service.reserve_inventory` -> `payment-service.charge_payment` -> `shipping-service.schedule_shipping`) thành các **giao dịch ACID cục bộ** độc lập. Nếu Bước 3 (`schedule_shipping`) thất bại sau khi Bước 1 và Bước 2 đã commit cục bộ, Saga không thể quay ngược thời gian—thay vào đó nó thực thi tường minh các **giao dịch bù trừ (compensating transactions)** theo thứ tự ngược lại: đầu tiên `refund_payment` trên `payment-service`, sau đó `release_inventory` trên `inventory-service`. Điểm cốt lõi là các bước bù trừ phải mang tính hoàn tác **ngữ nghĩa** (ghi một bút toán hoàn tiền vào sổ cái, không xóa lịch sử) và phải **idempotent**.",
        keyPoints: [
          "Mỗi bước tiến tới (forward step) commit cục bộ ngay lập tức; không có tính 'I' (Isolation) toàn cục xuyên dịch vụ trong lúc Saga đang chạy.",
          "Các bước được phân loại thành: có thể bù trừ (trước điểm pivot), pivot (điểm không thể quay đầu, ví dụ thu tiền không hoàn lại), và có thể retry (buộc phải thành công sau pivot).",
          "Trong Choreography, các dịch vụ phản ứng với domain event (`reserve_inventory_completed`); trong Orchestration, một `SagaOrchestrator` trung tâm ra lệnh từng bước và từng bước bù trừ.",
        ],
      },
      "saga-compensation-failure": {
        heading: "Khi Bù trừ Thất bại: `COMPENSATION_FAILED` & Phục hồi",
        summary:
          "Giao dịch bù trừ cũng là lời gọi mạng—nếu `refund_payment` lỗi giữa lúc rollback, hệ thống rơi vào trạng thái bẩn một phần đòi hỏi retry, DLQ hoặc đối soát.",
        body: "Một ngộ nhận nguy hiểm là coi việc rollback của Saga giống như hoàn tác nguyên tử được đảm bảo. Trên thực tế, các bước bù trừ ngược vẫn có thể lỗi do sập tầng dưới, token hết hạn hoặc lỗi code. Nếu Bước 3 (`schedule_shipping`) lỗi ở chiều đi tới, Saga kích hoạt rollback ngược (`refund_payment` -> `release_inventory`). Nếu chính `refund_payment` cũng thất bại dưới chính sách `halt_on_failure`, quá trình rollback dừng ngay lập tức: `payment-service` kẹt ở trạng thái bù trừ `failed`, `inventory-service` kẹt ở `pending_reconciliation`, và luồng công việc rơi vào **`COMPENSATION_FAILED`** với **trạng thái bẩn một phần (dirty partial state)** trên cả hai dịch vụ. Các engine Saga trong production phải lưu bền vững trạng thái Saga, retry bù trừ mang tính idempotent với exponential backoff, chuyển các lỗi cạn lượt thử vào **Dead Letter Queue (DLQ)** và kích hoạt đối soát vận hành thủ công.",
        keyPoints: [
          "Orchestration giúp việc kiểm tra và retry logic bù trừ đa bước phức tạp cùng cảnh báo `COMPENSATION_FAILED` dễ dàng hơn nhiều so với Choreography phi tập trung.",
          "Mọi endpoint bù trừ (`refund_payment`, `release_inventory`) đều phải tuyệt đối **idempotent** để việc retry không bao giờ hoàn tiền hai lần cho khách hàng.",
          "Vì các commit cục bộ trung gian có thể nhìn thấy trước khi rollback xong, hãy thiết kế UI/luồng nghiệp vụ quanh trạng thái cuối cùng (`PENDING`, `CANCELLING`, `FAILED`) bằng các biện pháp đối phó ngữ nghĩa (ví dụ Reservation/Pending Hold).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kích hoạt lỗi chiều đi tới",
        "Chạy bù trừ ngược",
        "Quan sát lỗi bước bù trừ",
      ],
      challengeTargetSummary:
        "Làm hỏng Bước 3 (Shipping) và tiêm lỗi Bù trừ lên refund_payment để quan sát COMPENSATION_FAILED",
    },
    guidedSteps: {
      "saga-step-1": {
        title: "Kích hoạt lỗi chiều đi tới và quan sát Rollback ngữ nghĩa sạch",
        instruction:
          "Để `Inject Compensation Failure` ở OFF và nhấn `Fail Step 3 (Shipping)` để xem các bước bù trừ theo thứ tự ngược thực thi.",
        recommendedAction:
          "Chọn `Fail Step 3 (Shipping)` và đọc Execution Trace cho các bước #1–#5.",
        observationPrompt:
          "Bước 1 (`reserve_inventory`) và Bước 2 (`charge_payment`) đã thành công ở chiều đi tới; khi Bước 3 thất bại, Saga chạy `refund_payment` rồi `release_inventory`, kết thúc ở `COMPENSATED`.",
      },
      "saga-step-2": {
        title: "So sánh dấu vết Orchestration vs. Choreography",
        instruction:
          "Chuyển đổi Coordination Mode giữa `Orchestration` và `Choreography` trong khi vẫn giữ Bước 3 ở trạng thái lỗi.",
        recommendedAction:
          "Chuyển qua lại giữa Orchestration và Choreography rồi quan sát nhãn điều phối viên trong Execution Trace.",
        observationPrompt:
          "Chú ý Orchestration tập trung chuyển đổi trạng thái tại `SagaOrchestrator`, trong khi Choreography dựa vào chuỗi sự kiện `DomainEventBus` giữa các dịch vụ tách rời.",
      },
      "saga-step-3": {
        title: "Tiêm lỗi bù trừ để quan sát trạng thái bẩn một phần",
        instruction:
          "Trong khi `Fail Step 3 (Shipping)` vẫn đang bật, chuyển `Inject Compensation Failure (refund_payment)` sang `ON`.",
        recommendedAction:
          "Nhấn `ON` bên cạnh `Inject Compensation Failure (refund_payment)` và kiểm tra biểu ngữ cảnh báo cùng trace.",
        observationPrompt:
          "Saga dừng khẩn cấp ở `COMPENSATION_FAILED`: `payment-service` lỗi `refund_payment`, `inventory-service` kẹt ở `pending_reconciliation`, và cả hai đều hiện diện là dịch vụ mang trạng thái bẩn đòi hỏi retry idempotent/DLQ/đối soát thủ công.",
      },
    },
    experiments: {
      "saga-exp-step2-vs-step3": {
        title: "Tại sao làm hỏng Bước 2 không kích hoạt `refund_payment`",
        hypothesis:
          "Đặt Forward Failure thành `Fail Step 2 (Payment)` với `Inject Compensation Failure: ON` vẫn kết thúc sạch ở `COMPENSATED` vì `charge_payment` chưa từng thành công.",
        controlsToAdjust: [
          "Inject Forward Failure -> Fail Step 2 (Payment)",
          "Inject Compensation Failure -> ON",
        ],
        expectedObservation:
          "Một biểu ngữ cảnh báo giải thích rằng Bước 2 đã lỗi ở chiều đi tới, nên chỉ có Bước 1 (`release_inventory`) chạy theo chiều ngược—`refund_payment` được bỏ qua.",
        takeaway:
          "Bù trừ ngược chỉ chạy cho các bước nằm chặt trước bước đi tới bị lỗi (`i < failedStepIndex`).",
      },
      "saga-exp-choreography-visibility": {
        title: "Truy vết phục hồi lỗi qua các chế độ điều phối",
        hypothesis:
          "Cả Orchestration và Choreography đều rơi vào `COMPENSATION_FAILED` khi Bước 3 và `refund_payment` lỗi, nhưng Orchestration cung cấp một chủ sở hữu trạng thái có thẩm quyền duy nhất để cảnh báo DLQ.",
        controlsToAdjust: [
          "Fail Step 3 (Shipping) + Compensation Failure ON",
          "Chuyển đổi Coordination Mode -> Orchestration vs. Choreography",
        ],
        expectedObservation:
          "Cả hai chế độ đều phát ra sự kiện cảnh báo `saga-dlq-reconciler` và liệt kê `payment-service, inventory-service` ở trạng thái bẩn một phần.",
        takeaway:
          "Dùng Choreography cho các phản ứng sự kiện đơn giản 2–3 bước, và dùng Orchestration khi việc xử lý lỗi đa bước, retry và kiểm toán bù trừ trở nên quan trọng.",
      },
    },
    challenge: {
      title: "Phơi bày lỗi Bù trừ & Phục hồi trạng thái bẩn",
      prompt:
        "Kích hoạt lỗi chiều đi tới ở Bước 3 (`shipping-service`) sau khi Bước 1 và Bước 2 đã commit, đồng thời tiêm một lỗi bù trừ lên `refund_payment` để Saga rơi vào trạng thái `COMPENSATION_FAILED`.",
      hints: [
        "Nhấn `Fail Step 3 (Shipping)` dưới mục Inject Forward Failure.",
        "Nhấn `ON` dưới mục `Inject Compensation Failure (refund_payment)`.",
      ],
      successMessage:
        "Đã quan sát thành công lỗi bù trừ! Bạn đã thấy tận mắt vì sao Saga đòi hỏi trạng thái bền vững, retry bù trừ mang tính idempotent, DLQ và đối soát cho trạng thái bẩn một phần.",
    },
    nodeExplanations: {
      "saga-coordinator": {
        label: "Saga Coordinator (Orchestrator / Event Bus)",
        role: "Thực thi tuần tự các bước ACID cục bộ (`reserve_inventory`, `charge_payment`, `schedule_shipping`) và kích hoạt các bước bù trừ ngược khi gặp lỗi.",
        healthyBehavior:
          "Hoàn tất toàn bộ các bước đi tới (`COMPLETED`) hoặc bù trừ sạch sẽ các commit trước đó (`COMPENSATED`) khi có lỗi chiều đi tới.",
        failureMode:
          "Rơi vào `COMPENSATION_FAILED` nếu một giao dịch bù trừ ngược bị lỗi, đòi hỏi vòng lặp retry bền vững hoặc can thiệp qua DLQ.",
        tuningTip:
          "Lưu bền vững mọi bước chuyển trạng thái của Saga vào nhật ký máy trạng thái bền vững (Temporal, Step Functions hoặc bảng trạng thái DB) để sự cố crash coordinator có thể tiếp tục chạy gọn.",
      },
      "payment-inventory-participants": {
        label: "Các dịch vụ thành viên & Trạng thái bẩn",
        role: "Các microservice tự chủ (`inventory-service`, `payment-service`, `shipping-service`) tự commit các giao dịch database cục bộ độc lập.",
        healthyBehavior:
          "Commit nguyên tử các bước đi tới tại cục bộ và cung cấp các API bù trừ mang tính idempotent (`release_inventory`, `refund_payment`).",
        failureMode:
          "Vì Saga thiếu Isolation toàn cục, các commit trung gian vẫn hiển thị cho tới khi được bù trừ; nếu `refund_payment` lỗi, cả `payment-service` và `inventory-service` đều giữ lại trạng thái bẩn một phần.",
        tuningTip:
          "Dùng các trạng thái giữ chỗ/đang chờ về mặt ngữ nghĩa (`PENDING_REFUND`, `RESERVED`) để ngăn bất thường bên ngoài trong lúc các bước bù trừ thực thi hoặc retry.",
      },
    },
    quiz: {
      "saga-q1": {
        conceptTag: "saga-vs-2pc",
        question:
          "Vì sao các kiến trúc microservice thường ưu tiên **Saga** hơn **Two-Phase Commit (2PC)** cho các quy trình như Order -> Payment -> Shipping?",
        options: {
          a: {
            text: "2PC giữ khóa xuyên dịch vụ và chặn vô thời hạn nếu coordinator crash sau bước Prepare, trong khi Saga commit các giao dịch cục bộ ngắn và phục hồi qua bù trừ bất đồng bộ.",
          },
          b: {
            text: "Saga tự động cung cấp mức cô lập Serializable toàn cục nghiêm ngặt xuyên suốt mọi microservice.",
            whyWrong:
              "Saga hy sinh tính Isolation toàn cục (chữ 'I' trong ACID) vì các commit cục bộ trung gian hiển thị ngay lập tức.",
          },
          c: {
            text: "2PC không thể commit các dòng dữ liệu bên trong một database PostgreSQL đơn lẻ.",
            whyWrong:
              "2PC điều phối xuyên suốt nhiều thành viên; giao dịch trong một DB đơn thậm chí không cần 2PC.",
          },
          d: {
            text: "Saga xóa bỏ nhu cầu viết bất kỳ logic bù trừ nào khi Bước 3 thất bại.",
            whyWrong:
              "Giao dịch bù trừ chính là cơ chế rollback cốt lõi của Saga.",
          },
        },
        explanation:
          "Saga tránh được việc giữ khóa phân tán và tình trạng coordinator chặn xuyên dịch vụ—đặc biệt sống còn khi gọi các API bên ngoài (như Stripe hay FedEx) không hỗ trợ XA/2PC.",
      },
      "saga-q2": {
        conceptTag: "compensation-failure",
        question:
          "Nếu Bước 3 (`schedule_shipping`) lỗi và sau đó bước bù trừ ngược của Bước 2 (`refund_payment`) CŨNG lỗi (`COMPENSATION_FAILED`), hệ thống đang ở trạng thái gì?",
        options: {
          a: {
            text: "Trạng thái bẩn một phần: `payment-service` vẫn giữ khoản thu tiền và `inventory-service` vẫn giữ lượt đặt chỗ (`pending_reconciliation`), đòi hỏi retry idempotent, chuyển DLQ hoặc đối soát vận hành.",
          },
          b: {
            text: "Cả ba dịch vụ tự động khôi phục lại nhờ snapshot bộ nhớ phần cứng.",
            whyWrong:
              "Các giao dịch DB cục bộ đã commit không thể tự động hoàn tác một khi đã commit.",
          },
          c: {
            text: "Bước 3 (`schedule_shipping`) được thăng cấp thành `COMPLETED` để giữ mọi thứ nhất quán.",
            whyWrong:
              "Các bước đi tới đã lỗi vẫn là lỗi; hệ thống phải retry bù trừ một cách an toàn.",
          },
          d: {
            text: "Chỉ có `shipping-service` bị bẩn; Bước 1 và Bước 2 chưa từng commit.",
            whyWrong:
              "Bước 1 và Bước 2 đã commit cục bộ trong quá trình thực thi chiều đi tới.",
          },
        },
        explanation:
          "Các bước bù trừ không miễn nhiễm với lỗi. Hệ thống Saga production coi bù trừ như các thao tác có thể retry được hậu thuẫn bởi idempotency key, DLQ và cảnh báo.",
      },
      "saga-q3": {
        conceptTag: "idempotency-in-saga",
        question:
          "Tại sao MỌI hành động đi tới và bù trừ của Saga (như `refund_payment`) BẮT BUỘC phải mang tính **idempotent**?",
        options: {
          a: {
            text: "Vì timeout mạng và sự cố khởi động lại coordinator sẽ retry các lời gọi lỗi/mập mờ theo cơ chế at-least-once—nếu thiếu idempotency key, retry `refund_payment` có thể hoàn tiền hai lần cho khách hàng.",
          },
          b: {
            text: "Vì idempotency tự động chuyển đổi Choreography thành 2PC.",
            whyWrong:
              "Idempotency giúp retry an toàn; nó không biến Saga thành 2PC.",
          },
          c: {
            text: "Vì các SQL database cấm thực thi câu lệnh `UPDATE` nếu không có idempotency key.",
            whyWrong:
              "Idempotency là một đảm bảo ở thiết kế ứng dụng/API, không phải ràng buộc cú pháp SQL.",
          },
          d: {
            text: "Để Bước 1 thực thi sau Bước 3.",
            whyWrong:
              "Thứ tự các bước được quy định bởi định nghĩa Saga, không phải idempotency.",
          },
        },
        explanation:
          "Khi `refund_payment` bị timeout, orchestrator không thể phân biệt giữa 'server chưa từng nhận được' với 'hoàn tiền thành công nhưng ACK bị mất'—chỉ retry idempotent mới đảm bảo tác động tài chính đúng một lần.",
      },
      "saga-q4": {
        conceptTag: "orchestration-vs-choreography",
        question:
          "Khi nào **Saga Orchestration** thường vượt trội hơn **Saga Choreography**?",
        options: {
          a: {
            text: "Khi một quy trình kéo dài 4+ bước với rẽ nhánh điều kiện, timeout và theo dõi bù trừ phức tạp, nơi một máy trạng thái tập trung dễ thấy giúp tránh vòng lặp sự kiện rối như mì spaghetti.",
          },
          b: {
            text: "Khi bạn muốn không một dịch vụ nào biết gì về tiến trình luồng việc hoặc lỗi bù trừ.",
            whyWrong:
              "Orchestration đặc biệt trao cho một thành phần khả năng quan sát và kiểm soát tường minh trạng thái luồng việc.",
          },
          c: {
            text: "Khi bạn muốn xóa bỏ toàn bộ database ở các microservice.",
            whyWrong:
              "Bản thân các orchestrator cũng lưu bền vững trạng thái luồng việc vào một database bền vững.",
          },
          d: {
            text: "Khi các dịch vụ choreography vốn đã giao tiếp thuần túy qua polling HTTP/1.1 đồng bộ.",
            whyWrong:
              "Choreography vận hành hướng sự kiện qua domain event bus, không phải polling đồng bộ.",
          },
        },
        explanation:
          "Choreography tỏa sáng cho các phản ứng sự kiện đơn giản giữa 2–3 dịch vụ; khi luồng việc phức tạp dần, Orchestration (ví dụ Temporal, Step Functions) giữ trạng thái và phục hồi lỗi luôn tường minh.",
      },
      "saga-q5": {
        conceptTag: "lack-of-isolation",
        question:
          "Bất thường concurrency nào có thể xảy ra trong một Saga bởi vì mỗi dịch vụ commit cục bộ trước khi toàn bộ Saga kết thúc?",
        options: {
          a: {
            text: "Đọc bẩn / mất cập nhật giữa các saga—ví dụ, một khách hàng khác nhìn thấy tồn kho tạm giữ hoặc hạn mức tín dụng chưa chốt trước khi bước bù trừ hoàn tất.",
          },
          b: {
            text: "Các bản ghi DNS hết hạn mỗi 1 mili-giây.",
            whyWrong:
              "Bất thường cô lập của Saga ảnh hưởng tới khả năng hiển thị dữ liệu domain, không liên quan DNS TTL.",
          },
          c: {
            text: "Mọi dịch vụ tự động leo thang lên mức cô lập `SERIALIZABLE` trên toàn cục.",
            whyWrong:
              "`SERIALIZABLE` cục bộ bên trong từng DB không cô lập xuyên suốt các giao dịch của các dịch vụ tách biệt.",
          },
          d: {
            text: "Bảng Outbox xóa sạch mọi sự kiện lịch sử.",
            whyWrong:
              "Bảng Outbox không bị ảnh hưởng bởi hành vi cô lập của Saga.",
          },
        },
        explanation:
          "Khi thiếu Isolation toàn cục, người thiết kế phải áp dụng các biện pháp đối phó như khóa ngữ nghĩa (trạng thái `PENDING`), phép toán giao hoán hoặc kiểm tra phiên bản (version checks).",
      },
    },
    realWorldUseCases: [
      {
        system: "Luồng Đặt chỗ & Chuyến đi tại Uber / Airbnb (Cadence / Temporal)",
        scenario:
          "Điều phối đặt chỗ/chuyến đi nhiều bước phối hợp giữ tiền thanh toán, gán tài xế/chủ nhà, khóa lịch và gửi thông báo xuyên suốt các dịch vụ tách biệt.",
        whyItFits:
          "Nhật ký điều phối bền vững phát lại (replay) chính xác trạng thái Saga sau sự cố crash worker và điều khiển bù trừ idempotent đáng tin cậy nếu bất kỳ bước nào lỗi.",
      },
      {
        system: "Pipeline Đơn hàng Thương mại điện tử với AWS Step Functions",
        scenario:
          "Xử lý đơn hàng điều phối giữ chỗ tồn kho, chấm điểm gian lận, thu tiền thanh toán và tạo vận đơn với các trạng thái bù trừ Catch/Retry tường minh.",
        whyItFits:
          "Cung cấp chuyển đổi trạng thái trực quan rõ ràng, retry backoff có giới hạn và cảnh báo DLQ/SNS khi bất kỳ bước bù trừ nào chạm `COMPENSATION_FAILED`.",
      },
    ],
    tradeOffs: {
      pros: [
        "Duy trì nhất quán cuối cùng (eventual consistency) xuyên dịch vụ mà không gây chặn khóa phân tán 2PC và hoạt động tốt với các API bên thứ ba.",
        "Mỗi dịch vụ giữ quyền tự chủ tuyệt đối đối với database cục bộ và các giao dịch ACID của riêng mình.",
      ],
      cons: [
        "Không có ACID Isolation toàn cục—các trạng thái trung gian có thể bị quan sát thấy, đòi hỏi các biện pháp đối phó ngữ nghĩa (cờ `PENDING`, semantic locks).",
        "Đòi hỏi thiết kế các giao dịch bù trừ mang tính idempotent và vận hành công cụ DLQ/đối soát cho các trường hợp biên `COMPENSATION_FAILED`.",
      ],
      useWhen:
        "Điều phối các quy trình nghiệp vụ trải dài qua nhiều database microservice độc lập hoặc API bên ngoài nơi việc 2PC gây chặn là không thể chấp nhận.",
      avoidWhen:
        "Tất cả các bảng liên quan đều nằm trong cùng một database hoặc Modular Monolith nơi một giao dịch ACID cục bộ duy nhất (`BEGIN ... COMMIT`) giải quyết gọn gàng.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "`SagaOrchestratorModel` thực thi 3 bước cố định (`inventory-service`, `payment-service`, `shipping-service`) sử dụng chính sách bù trừ `halt_on_failure`.",
        "Các cờ tiêm lỗi làm hỏng một cách tất định một bước đi tới được chọn và/hoặc `refund_payment` trong lúc rollback ngược.",
      ],
      limitations: [
        "Không mô phỏng tự động phục hồi qua retry backoff bên trong bộ trực quan hóa—`COMPENSATION_FAILED` dừng ngay để làm nổi bật trạng thái bẩn một phần và leo thang lên DLQ.",
        "Không mô phỏng các Saga trùng lặp chạy đồng thời cạnh tranh trên cùng một dòng SKU (không mô hình hóa tranh chấp semantic lock).",
      ],
      disclaimer:
        "Trong các engine điều phối production (như Temporal hoặc Durable Functions), các bước bù trừ được retry với backoff trước khi cảnh báo người vận hành hoặc đẩy vào DLQ.",
    },
    references: {
      "ref-garcia-molina-sagas": {
        title: "Sagas (Bài báo gốc)",
        note: "Bài báo kinh điển giới thiệu các giao dịch dài hạn được phân rã thành các giao dịch con kèm bù trừ ngữ nghĩa.",
      },
      "ref-richardson-saga": {
        title: "Microservices Pattern: Saga (Orchestration & Choreography)",
        note: "Hướng dẫn thực tiễn về giao dịch có thể bù trừ vs. pivot vs. có thể retry và các biện pháp đối phó thiếu cô lập.",
      },
    },
  },

  // =========================================================================
  // 55. Transactional Outbox Pattern
  // =========================================================================
  "t7-55-transactional-outbox-pattern": {
    title: "Transactional Outbox Pattern",
    subtitle:
      "Loại bỏ mất sự kiện do dual-write thông qua commit outbox nguyên tử trong DB và consumer idempotent",
    summary:
      "Chẩn đoán lý do vì sao ghi vào database và xuất bản lên message broker riêng rẽ (dual-write) làm mất sự kiện khi crash, sau đó ghép đôi Transactional Outbox + Relay với Idempotent Consumers để đạt 0 sự kiện bị mất và 0 tác dụng phụ trùng lặp.",
    learningObjectives: [
      "Minh họa **cửa sổ crash dual-write**: commit một đơn hàng trong SQL rồi bị crash trước khi publish `OrderCreated` sẽ vĩnh viễn khiến các dịch vụ tầng dưới mất đồng bộ.",
      "Triển khai **Transactional Outbox** bằng cách commit dòng domain (`orders`) và dòng sự kiện (`outbox_events`) bên trong cùng một giao dịch ACID cục bộ nguyên tử.",
      "Giải thích vì sao Outbox Relay (polling hoặc Debezium CDC) cung cấp ngữ nghĩa phân phối **at-least-once**—và tại sao **consumer idempotency** (`processed_events`) là bắt buộc để ngăn tác dụng phụ trùng lặp sau khi relay khởi động lại.",
    ],
    theorySections: {
      "outbox-dual-write-flaw": {
        heading: "Vì sao Dual-Write DB + Broker thất bại khi gặp Crash",
        summary:
          "Nếu không có 2PC phân tán giữa database và Kafka/RabbitMQ, hai thao tác ghi qua mạng tách biệt không thể trở thành nguyên tử—tạo ra sự kiện bị mất âm thầm hoặc sự kiện ma.",
        body: "Các dịch vụ thường xuyên cần cập nhật database của mình *đồng thời* phát một domain event (`OrderCreated`) tới message broker. Cách làm **Dual-Write** ngây thơ sẽ hoặc là: (a) commit dòng `orders` trước, rồi gọi `broker.publish(OrderCreated)`—nếu tiến trình crash hoặc broker mất kết nối ngay giữa hai dòng code đó, đơn hàng tồn tại mãi trong database trong khi bộ phận thanh toán/vận chuyển tầng dưới không bao giờ biết tới (`lostEvents = 1`); hoặc (b) publish lên broker *trước khi* commit giao dịch DB—nếu giao dịch DB rollback hoặc lỗi ràng buộc, các consumer tầng dưới lại hành động dựa trên một đơn hàng ma chưa từng tồn tại. Việc bọc một DB và một message broker vào 2PC thường không được hỗ trợ hoặc chậm đến mức đau đớn, nên dual-write chắc chắn sẽ trôi lệch mất đồng bộ.",
        keyPoints: [
          "Ghi kép (dual-write) qua hai hệ thống tách biệt (SQL DB + Broker) luôn tồn tại một cửa sổ crash hoặc chia cắt mạng.",
          "Commit DB trước sẽ mất sự kiện khi crash (`lostEvents > 0`); publish lên broker trước sẽ tạo sự kiện ma khi DB rollback.",
          "Đảo ngược thứ tự thực hiện không bao giờ khắc phục được sự thiếu hụt tính nguyên tử xuyên hệ thống.",
        ],
      },
      "outbox-atomic-plus-idempotent": {
        heading: "Commit Outbox nguyên tử + Relay + Consumer Idempotent",
        summary:
          "Lưu sự kiện bên trong cùng một giao dịch ACID database đảm bảo tính bền vững; kết hợp retry at-least-once của relay với khử trùng lặp tại consumer mang lại nhất quán đầu-cuối an toàn.",
        body: "**Transactional Outbox Pattern** loại bỏ dual-write bằng cách chỉ ghi vào *một* kho lưu trữ giao dịch duy nhất trong suốt request: bên trong một khối `BEGIN ... COMMIT`, `orders-service` chèn dòng `orders` *và* chèn một dòng `outbox_events` (`status = 'pending'`). Hoặc cả hai cùng commit hoặc cả hai cùng rollback một cách nguyên tử! Sau đó, một **Outbox Relay** bất đồng bộ (hoặc một trình polling định kỳ `SELECT ... WHERE status = 'pending'`, hoặc trình đọc **Change Data Capture (CDC)** độ trễ thấp như Debezium bám theo PostgreSQL WAL) sẽ publish các dòng pending lên broker và đánh dấu chúng là `sent`. Hãy chú ý điểm tinh tế được mô hình hóa trong bài lab này: nếu relay publish `OrderCreated` lên broker và bị crash *trước khi* kịp đánh dấu `status = 'sent'`, nó khởi động lại và publish lại chính sự kiện đó (`duplicateDeliveries = 1`, **at-least-once**). Do đó, các consumer tầng dưới BẮT BUỘC phải ghi lại các `event_id` đã xử lý (bảng `processed_events`) để bỏ qua các bản sao một cách idempotent (`0` tác dụng phụ trùng lặp!).",
        keyPoints: [
          "Một giao dịch ACID cục bộ duy nhất đảm bảo `dbOrderCommitted === outboxRowCommitted` (`0` sự kiện bị mất).",
          "Sự cố crash relay sau khi nhận ACK từ broker tạo ra các lượt gửi trùng lặp (ngữ nghĩa at-least-once).",
          "Transactional Outbox + Relay Retries + Consumer Idempotency = **0 sự kiện bị mất** VÀ **0 tác dụng phụ trùng lặp**.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quan sát mất sự kiện Dual-Write",
        "Bật Transactional Outbox",
        "Bật Consumer Idempotency",
      ],
      challengeTargetSummary:
        "Chạy Crash After DB Commit dưới Transactional Outbox với Consumer Idempotency ON (0 mất, 0 tác dụng phụ trùng)",
    },
    guidedSteps: {
      "outbox-step-1": {
        title: "Quan sát mất dữ liệu của Dual-Write khi Crash",
        instruction:
          "Bắt đầu ở trạng thái mặc định (`Dual-Write (Anti-Pattern)` + `Crash After DB Commit: ON`) và kiểm tra Execution Step Trace cùng các chỉ số.",
        recommendedAction:
          "Xem xét `lostEvents: 1` và huy hiệu `Inconsistent State!` trên `order-1`.",
        observationPrompt:
          "Chú ý bước #1 đã commit `order-1` vào `local_db`, sau đó bước #2 bị crash trước khi publish lên broker—để lại `outbox_events Status: NONE` và `1` sự kiện bị mất vĩnh viễn.",
      },
      "outbox-step-2": {
        title: "Chuyển sang Transactional Outbox (Quan sát trùng lặp At-Least-Once)",
        instruction:
          "Nhấn `Transactional Outbox` trong khi giữ `Crash After DB Commit: ON`, `Relay Retries: ON` và `Consumer Idempotent: OFF`.",
        recommendedAction:
          "Chuyển Pattern sang `Transactional Outbox` và kiểm tra các bước #1–#7 trong Execution Trace.",
        observationPrompt:
          "`lostEvents` giảm xuống `0` vì `outbox_events` sống sót qua sự cố crash! Tuy nhiên, khi relay bị crash ngay sau lần gửi #1 và retry lại, consumer không idempotent đã áp dụng `1` tác dụng phụ trùng lặp!",
      },
      "outbox-step-3": {
        title: "Bật Consumer Idempotency để đạt an toàn đầu-cuối",
        instruction:
          "Nhấn `ON` dưới mục `Consumer Idempotent` trong khi giữ `Transactional Outbox`, `Crash After DB Commit: ON` và `Relay Retries: ON`.",
        recommendedAction:
          "Chuyển `Consumer Idempotent: ON` và xác minh `DB & Broker Consistent`.",
        observationPrompt:
          "Lần gửi #2 vẫn xảy ra tại broker (`duplicateDeliveries: 1`), nhưng consumer kiểm tra `processed_events`, ghi log `IDEMPOTENT_DEDUP_SKIP` và kết thúc với `0` sự kiện bị mất và `0` tác dụng phụ trùng lặp.",
      },
    },
    experiments: {
      "outbox-exp-relay-disabled": {
        title: "Điều gì xảy ra nếu Outbox Relay không bao giờ chạy?",
        hypothesis:
          "Với `Transactional Outbox`, `Crash After DB Commit: ON` và `Relay Retries: OFF`, sự kiện KHÔNG bị mất (`lostEvents: 0`) nhưng vẫn kẹt ở `PENDING` cho tới khi relay phục hồi.",
        controlsToAdjust: [
          "Pattern -> Transactional Outbox",
          "Crash After DB Commit -> ON",
          "Relay Retries -> OFF",
        ],
        expectedObservation:
          "`outbox_events Status` giữ nguyên `PENDING`, `lostEvents` bằng `0` và `stateConsistent` gắn cờ không nhất quán cho đến khi bật lại Relay Retries.",
        takeaway:
          "Bảng Outbox đảm bảo độ bền vững trên đĩa, trong khi tiến trình Relay/CDC hoạt động liên tục và được giám sát đảm bảo phân phối cuối cùng.",
      },
      "outbox-exp-happy-path-illusion": {
        title: "Tại sao Dual-Write trông có vẻ 'Ổn' khi test ở Local",
        hypothesis:
          "Tắt `Crash After DB Commit` về OFF dưới chế độ `Dual-Write` tạo ra `DB & Broker Consistent`, che giấu race condition cho tới khi các vụ crash trên production xảy ra.",
        controlsToAdjust: [
          "Pattern -> Dual-Write (Anti-Pattern)",
          "Crash After DB Commit -> OFF",
        ],
        expectedObservation:
          "Các bước #1–#3 thành công gọn gàng với `0` sự kiện bị mất, tạo ra cảm giác tự tin giả tạo rằng dual-write hoạt động tốt.",
        takeaway:
          "Lỗi dual-write hiếm khi lộ diện trên laptop lập trình viên—chúng bộc phát âm thầm dưới các vụ OOM kill, thu hồi pod và timeout broker trên production.",
      },
    },
    challenge: {
      title: "Đạt khả năng phát sự kiện an toàn trước sự cố Crash",
      prompt:
        "Sống sót qua kịch bản `Crash After DB Commit: ON` dưới `Transactional Outbox` với `Relay Retries: ON` và `Consumer Idempotent: ON` để `lostEvents === 0`, `Duplicate Side Effects === 0` và trạng thái luôn nhất quán.",
      hints: [
        "Chọn `Transactional Outbox` dưới mục Pattern và đảm bảo `Crash After DB Commit` là `ON` cùng `Relay Retries` là `ON`.",
        "Chuyển `Consumer Idempotent` sang `ON` để lượt gửi lại at-least-once của relay được khử trùng lặp gọn gàng.",
      ],
      successMessage:
        "Đã xác minh phát sự kiện an toàn trước crash! Commit outbox nguyên tử đã ngăn mất sự kiện, và consumer idempotency đã ngăn tác dụng phụ trùng lặp khi relay retry.",
    },
    nodeExplanations: {
      "local-acid-outbox": {
        label: "Local DB + Bảng `outbox_events`",
        role: "Commit cả thực thể nghiệp vụ (`orders`) và domain event đã tuần tự hóa của nó (`outbox_events`, `status='pending'`) trong cùng một giao dịch ACID cục bộ.",
        healthyBehavior:
          "Đảm bảo 0 sự kiện bị mất và 0 sự kiện ma vì trạng thái nghiệp vụ và dòng outbox dùng chung một bản commit WAL.",
        failureMode:
          "Nếu thiếu Outbox (Dual-Write), crash sau khi commit `orders` sẽ làm mất sự kiện vĩnh viễn; nếu không dọn dẹp các dòng outbox, bảng phình to sẽ làm chậm quá trình polling.",
        tuningTip:
          "Đánh index `outbox_events(status, created_at)` cho các relay dạng polling, hoặc xóa/phân vùng định kỳ các dòng `sent` cũ (hoặc dùng CDC để không cần cập nhật trạng thái).",
      },
      "outbox-relay-consumer": {
        label: "Outbox Relay / CDC + Idempotent Consumer",
        role: "Đọc các dòng `outbox_events` đã commit (qua polling hoặc WAL CDC), publish theo kiểu at-least-once lên broker và ghép đôi với khử trùng lặp `processed_events` phía consumer.",
        healthyBehavior:
          "Tự động phục hồi sau sự cố crash relay và khử trùng lặp các lần gửi lại thông qua theo dõi `eventId` duy nhất (`IDEMPOTENT_DEDUP_SKIP`).",
        failureMode:
          "Nếu `Consumer Idempotent` là OFF, một vụ crash relay giữa lúc publish và đánh dấu `sent` sẽ gây ra các tác dụng phụ trùng lặp tầng dưới (ví dụ gửi đúp email hoặc cộng đúp tiền ví).",
        tuningTip:
          "Lưu `processed_events` của consumer bên trong *chính* giao dịch database cục bộ cùng với cập nhật nghiệp vụ của consumer để đạt khử trùng lặp nguyên tử thực sự.",
      },
    },
    quiz: {
      "outbox-q1": {
        conceptTag: "dual-write-flaw",
        question:
          "Giả sử một lập trình viên sửa Dual-Write thành publish lên Kafka *trước*, rồi mới commit dòng `orders` vào PostgreSQL *sau*. Liệu điều này có giải quyết được bài toán dual-write không?",
        options: {
          a: {
            text: "Không—nó chỉ đảo ngược chế độ lỗi: nếu PostgreSQL rollback hoặc crash sau khi publish Kafka, các consumer sẽ nhận được sự kiện ma `OrderCreated` cho một đơn hàng chưa từng được lưu.",
          },
          b: {
            text: "Có—Kafka tự động rollback các topic offset đã publish nếu PostgreSQL thất bại.",
            whyWrong:
              "Broker không đăng ký theo dõi các lượt rollback giao dịch của PostgreSQL tầng dưới.",
          },
          c: {
            text: "Có—vì publish lên Kafka trước được chạy bên trong WAL của PostgreSQL.",
            whyWrong:
              "Kafka và PostgreSQL duy trì các nhật ký hoàn toàn tách biệt nhau.",
          },
          d: {
            text: "Không—chỉ bởi vì Kafka từ chối các thông điệp được gửi trước khi SQL commit.",
            whyWrong:
              "Kafka chấp nhận thông điệp bình thường mà không hề hay biết về các commit SQL đang chờ.",
          },
        },
        explanation:
          "Đổi thứ tự hai thao tác ghi không nguyên tử qua các hệ thống tách biệt chỉ đánh đổi 'sự kiện bị mất' lấy 'sự kiện ma'; tính nguyên tử thực sự đòi hỏi ghi vào một kho ACID duy nhất trước (Transactional Outbox).",
      },
      "outbox-q2": {
        conceptTag: "relay-at-least-once",
        question:
          "Tại sao Transactional Outbox Relay đảm bảo phân phối **at-least-once** thay vì phân phối thuần túy exactly-once tới broker?",
        options: {
          a: {
            text: "Nếu relay publish một sự kiện lên broker và bị crash ngay trước khi kịp đánh dấu `outbox_events.status = 'sent'`, relay khởi động lại vẫn thấy dòng đó ở trạng thái `pending` và publish lại.",
          },
          b: {
            text: "Vì SQL `BEGIN ... COMMIT` mặc định nhân đôi mọi dòng thành hai bản.",
            whyWrong:
              "Commit ACID chỉ chèn mỗi dòng một lần; sự trùng lặp phát sinh từ ranh giới tách rời giữa relay-tới-broker và đánh dấu đã gửi.",
          },
          c: {
            text: "Vì message broker cố tình đánh rơi mỗi thông điệp thứ hai.",
            whyWrong:
              "Broker bảo toàn thông điệp; quá trình phục hồi sau crash của relay mới là nguyên nhân kích hoạt đọc lại.",
          },
          d: {
            text: "Vì `outbox_events` sử dụng mức cô lập `READ UNCOMMITTED`.",
            whyWrong:
              "Relay chỉ đọc các dòng outbox đã được commit.",
          },
        },
        explanation:
          "Chú ý bản thân relay thực hiện một chuyển đổi hai bước (publish lên broker -> cập nhật `sent` hoặc đẩy tiến offset CDC), khiến việc gửi lại at-least-once là không thể tránh khỏi và consumer idempotency là thiết yếu.",
      },
      "outbox-q3": {
        conceptTag: "polling-vs-cdc",
        question:
          "Một **Outbox Relay dựa trên CDC** (ví dụ Debezium bám đuôi PostgreSQL WAL) cải thiện điều gì so với trình polling định kỳ `SELECT ... WHERE status = 'pending'`?",
        options: {
          a: {
            text: "CDC truyền các thay đổi WAL đã commit gần như theo thời gian thực với tải truy vấn `SELECT`/`UPDATE` thừa lên DB chính ở mức tối thiểu và bảo toàn gọn gàng thứ tự commit.",
          },
          b: {
            text: "CDC loại bỏ nhu cầu dùng bảng `outbox_events` hoặc consumer idempotency.",
            whyWrong:
              "Bạn vẫn phải chèn vào `outbox_events` bên trong giao dịch ACID, và relay CDC vẫn phân phối theo kiểu at-least-once.",
          },
          c: {
            text: "CDC biến PostgreSQL thành một cache phía trình duyệt của client.",
            whyWrong:
              "CDC bám theo nhật ký giao dịch database phía server.",
          },
          d: {
            text: "Polling không thể đọc được các dòng đã commit bên trong giao dịch ACID.",
            whyWrong:
              "Polling đọc bình thường các dòng đã commit; đánh đổi của nó là độ trễ theo chu kỳ polling và tải truy vấn DB phát sinh thêm.",
          },
        },
        explanation:
          "Polling rất đơn giản để khởi đầu, trong khi CDC dựa trên WAL tránh được chi phí lặp lại các câu `SELECT` polling và hạ độ trễ relay từ hàng giây xuống hàng mili-giây.",
      },
      "outbox-q4": {
        conceptTag: "consumer-deduplication",
        question:
          "Một consumer tầng dưới nên ghi lại `processed_events(event_id)` ở đâu để đảm bảo khử trùng lặp an toàn trước sự cố crash?",
        options: {
          a: {
            text: "Bên trong cùng một giao dịch database ACID cục bộ với thao tác cập nhật bảng nghiệp vụ của consumer (với ràng buộc `PRIMARY KEY` / `UNIQUE` trên `event_id`).",
          },
          b: {
            text: "Chỉ bên trong một `Set` JavaScript dễ bay hơi trong RAM của container consumer.",
            whyWrong:
              "Một `Set` trong bộ nhớ sẽ bị xóa trắng khi pod khởi động lại, làm gãy cơ chế khử trùng lặp.",
          },
          c: {
            text: "Bên trong `localStorage` trình duyệt của producer.",
            whyWrong:
              "Các consumer bất đồng bộ ở backend không thể truy vấn bộ nhớ trình duyệt của người dùng cuối.",
          },
          d: {
            text: "Không lưu ở đâu cả—tắt Relay Retries an toàn hơn là lưu `event_id`.",
            whyWrong:
              "Tắt retry sẽ đánh mất đảm bảo phân phối bất cứ khi nào relay khởi động lại.",
          },
        },
        explanation:
          "Gộp thay đổi nghiệp vụ và `INSERT INTO processed_events(event_id)` vào một giao dịch DB cục bộ giúp việc khử trùng lặp tại consumer mang tính nguyên tử và an toàn trước crash.",
      },
      "outbox-q5": {
        conceptTag: "outbox-retention",
        question:
          "Vấn đề bảo trì vận hành nào xảy ra nếu một dịch vụ thông lượng cao ghi hàng triệu dòng vào `outbox_events` bằng polling relay mà không dọn dẹp?",
        options: {
          a: {
            text: "Sự phình to không giới hạn của bảng `outbox_events` làm chậm quá trình quét index cho `status = 'pending'`, suy giảm vacuum và lãng phí IOPS đĩa.",
          },
          b: {
            text: "PostgreSQL tự động chuyển đổi bảng outbox thành một schema Protobuf.",
            whyWrong:
              "Kích thước bảng tăng lên không bao giờ chuyển đổi schema SQL thành Protobuf.",
          },
          c: {
            text: "Các consumer ngừng kiểm tra `processed_events` một khi bảng chạm 10,000 dòng.",
            whyWrong:
              "Cơ chế khử trùng lặp ở consumer vận hành độc lập với kích thước outbox của producer.",
          },
          d: {
            text: "Tính nguyên tử của dual-write tự động được hỗ trợ mà không cần outbox.",
            whyWrong:
              "Kích thước bảng không bao giờ tạo ra tính nguyên tử xuyên hệ thống.",
          },
        },
        explanation:
          "Hãy dọn dẹp/lưu trữ định kỳ các dòng `sent` (hoặc xóa ngay lập tức trong pipeline dựa trên CDC—WAL vẫn ghi nhận thao tác `INSERT` ngay cả khi dòng đó bị xóa ngay sau đó).",
      },
    },
    realWorldUseCases: [
      {
        system: "Debezium + PostgreSQL Outbox Event Router",
        scenario:
          "Các microservice chèn dòng nghiệp vụ và một dòng `outbox` trong cùng một giao dịch Postgres trong khi Debezium bám đuôi WAL và publish sạch sẽ lên các topic Kafka.",
        whyItFits:
          "Đảm bảo 0 sự kiện đơn hàng/thanh toán bị mất khi container crash mà không cần các truy vấn polling dội liên tục vào DB chính.",
      },
      {
        system: "Phát sự kiện Sổ cái Tài chính tại Shopify",
        scenario:
          "Các thay đổi sổ cái commit song song với các dòng tác vụ outbox, đảm bảo webhook, chỉ mục tìm kiếm và kiểm tra gian lận tầng dưới không bao giờ bỏ lỡ một thay đổi trạng thái đã commit.",
        whyItFits:
          "Ghép nối độ bền vững tài chính ACID nghiêm ngặt với khả năng fan-out bất đồng bộ đáng tin cậy.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ sự kiện bị mất và sự kiện ma của dual-write bằng giao dịch ACID trên một database chuẩn mực (không cần 2PC).",
        "Bảo toàn thứ tự commit sự kiện theo từng aggregate khi bám đuôi qua WAL CDC hoặc cột sequence có thứ tự.",
      ],
      cons: [
        "Đòi hỏi thêm schema `outbox_events`, hạ tầng relay/CDC và quy trình nén/dọn dẹp bảng định kỳ.",
        "Cung cấp ngữ nghĩa at-least-once, đòi hỏi các consumer mang tính idempotent (`processed_events`) ở tầng dưới.",
      ],
      useWhen:
        "Bất kỳ microservice nào bắt buộc phải thay đổi database của mình một cách nguyên tử VÀ phát domain event đáng tin cậy tới message broker.",
      avoidWhen:
        "Sử dụng trực tiếp kho lưu trữ Event-Sourced làm nguồn chân lý (nơi bản thân nhật ký sự kiện *chính là* database gốc) hoặc cho các metric fire-and-forget không quan trọng.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "`OutboxRelayModel` mô phỏng phục hồi relay bằng cách ép một vụ crash relay ngay sau lần gửi #1 (`simulateRelayCrashBeforeMarkSent = true`) khi `crashAfterDbCommit && relayRetriesEnabled`, minh họa việc gửi lại at-least-once.",
        "Idempotent consumer theo dõi `eventId` trong một `Set` trong bộ nhớ đại diện cho bảng `processed_events` có ràng buộc duy nhất bền vững.",
      ],
      limitations: [
        "Không mô hình hóa độ trễ polling so với độ trễ Debezium WAL CDC, phình bảng/vacuum của outbox, hay thứ tự đa phân vùng qua các relay song song.",
        "Mô hình hóa các lượt ghi đơn hàng đơn lẻ tuần tự thay vì sự tranh chấp của các worker đồng thời khi polling outbox với `SKIP LOCKED`.",
      ],
      disclaimer:
        "Các outbox consumer trong production bắt buộc phải lưu bền vững ID khử trùng lặp vào một bảng database bền vững (hoặc kho lưu trữ có giao dịch) bên trong cùng giao dịch cục bộ với tác dụng phụ.",
    },
    references: {
      "ref-richardson-outbox": {
        title: "Microservices Pattern: Transactional Outbox",
        note: "Định nghĩa cơ chế lưu trữ outbox nguyên tử cùng với các biến thể Polling Publisher và Transaction Log Tailing (CDC).",
      },
      "ref-debezium-outbox": {
        title: "Tài liệu Debezium Outbox Event Router",
        note: "Kiến trúc CDC dựa trên WAL trong production biến đổi trực tiếp các lượt chèn vào transactional outbox thành sự kiện trên broker.",
      },
    },
  },

  // =========================================================================
  // 56. CQRS and Event Sourcing
  // =========================================================================
  "t7-56-cqrs-and-event-sourcing": {
    title: "CQRS và Event Sourcing",
    subtitle:
      "Tách biệt nhật ký sự kiện bất biến phía ghi khỏi các projection có thể dựng lại phía đọc",
    summary:
      "Tách rời lệnh ghi (commands) khỏi các góc nhìn đọc tối ưu (CQRS) được hậu thuẫn bởi một Event Log chỉ nối thêm (Event Sourcing), quan sát độ trễ eventual consistency trên các materialized projection và dựng lại (rebuild) góc nhìn đọc một cách tất định từ offset 0.",
    learningObjectives: [
      "Phân biệt **CQRS** (Command Query Responsibility Segregation) với **Event Sourcing** (lưu trữ các sự thật bất biến như `OrderCreated`, `ItemAdded`, `PaymentAuthorized` thay vì ghi đè các dòng khả biến).",
      "Quan sát cách độ trễ projection bất đồng bộ (`lagEvents > 0`) khiến materialized read view tạm thời đi sau nhật ký sự kiện phía ghi.",
      "Minh họa **tái phát tất định từ offset 0**: xóa bỏ một read model bị hỏng hoặc lỗi thời và dựng lại chính xác trạng thái + checksum trực tiếp từ nhật ký chỉ nối thêm.",
    ],
    theorySections: {
      "cqrs-vs-event-sourcing-distinction": {
        heading: "CQRS vs. Event Sourcing: Bổ trợ nhưng Tách biệt",
        summary:
          "CQRS tách rời mô hình ghi và đọc; Event Sourcing thay thế việc ghi đè trạng thái khả biến bằng một nhật ký chỉ nối thêm bất biến gồm các sự thật domain.",
        body: "**CQRS (Command Query Responsibility Segregation)** đơn giản phát biểu rằng mô hình ghi (các command thực thi bất biến nghiệp vụ) và mô hình đọc (các projection truy vấn đã phi chuẩn hóa) không nhất thiết phải dùng chung một schema hay database—ví dụ, ghi các đơn hàng đã chuẩn hóa vào PostgreSQL trong khi truy vấn một góc nhìn Elasticsearch/Redis đã phi chuẩn hóa. **Event Sourcing** tiến thêm một bước ở phía ghi: thay vì chạy `UPDATE orders SET status = 'SHIPPED'` và phá hủy lịch sử trước đó, bạn nối thêm các domain event ở thì quá khứ bất biến (`@0 OrderCreated`, `@1 ItemAdded`, `@2 PaymentAuthorized`, `@3 OrderShipped`) vào một nhật ký chỉ nối thêm (append-only log). Trạng thái hiện tại được dẫn xuất bằng cách gấp (fold) các sự kiện đó từ offset 0—mang lại dấu vết kiểm toán đầy đủ, debug theo dòng thời gian và tự do dựng thêm các read projection hoàn toàn mới cho dữ liệu quá khứ.",
        keyPoints: [
          "Bạn có thể dùng CQRS mà không cần Event Sourcing (ví dụ PostgreSQL chính + góc nhìn đọc Elastic bất đồng bộ), và Event Sourcing thường đi cùng CQRS vì truy vấn trực tiếp luồng sự kiện thô rất chậm.",
          "Event Sourcing coi nhật ký sự kiện chỉ nối thêm là nguồn chân lý duy nhất; các materialized view chỉ là cache có thể bỏ đi và dựng lại từ nó.",
          "Ghi sự kiện bất biến là thao tác chỉ nối thêm (`O(1)` ghi tuần tự) và bảo toàn ý nghĩa nghiệp vụ phong phú (`ItemRemoved` thay vì ghi đè `total`).",
        ],
      },
      "cqrs-lag-and-replay-from-zero": {
        heading: "Độ trễ Projection Eventual-Consistency và Replay từ Offset 0",
        summary:
          "Các read projection bất đồng bộ bộc lộ độ trễ tạm thời sau nhật ký ghi, nhưng mọi góc nhìn đều có thể bị xóa và replay tất định từ offset 0.",
        body: "Vì các projection phía đọc tiêu thụ nhật ký sự kiện phía ghi một cách bất đồng bộ, một projection bị trễ 1 hoặc 2 sự kiện (`lagEvents > 0`) sẽ tạm thời hiển thị tổng tiền hoặc trạng thái cũ (`Order Status: CREATED` trong read view dù `@2 PaymentAuthorized` và `@3 OrderShipped` đã commit xong trong event log). Khi bắt kịp, con trỏ projection tiến tới đuôi nhật ký (`lagEvents = 0`). Mạnh mẽ hơn nữa, nếu một lỗi code làm hỏng read projection hoặc team sản phẩm cần một góc nhìn dashboard phân tích mới toanh, bạn có thể xóa sạch bảng đọc và gọi **`Rebuild Read Model from Offset 0`**: phát lại từng sự kiện một cách tất định sẽ tái tạo chính xác y hệt tổng tiền, món hàng, mã vận đơn và checksum. Qua nhiều năm tăng trưởng, các **snapshot** định kỳ (lưu trạng thái tại offset 100,000) giúp giới hạn thời gian replay.",
        keyPoints: [
          "Read view đi sau nhật ký ghi bất cứ khi nào các worker projection bất đồng bộ bám theo sau các lượt nối thêm gần nhất (`lagEvents = logLength - appliedEventCount`).",
          "Replay từ offset 0 đòi hỏi các trình xử lý projection **thuần khiết, tất định** (không `Date.now()`, UUID ngẫu nhiên hay gọi HTTP ra ngoài trực tiếp trong lúc replay!).",
          "Tiến hóa schema sự kiện (upcasting các phiên bản sự kiện cũ) và snapshot định kỳ là hai kỷ luật vận hành sống còn trong các hệ thống event-sourced sống lâu.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Nối thêm sự kiện có độ trễ",
        "Quan sát Read Projection lỗi thời",
        "Dựng lại Read Model từ Offset 0",
      ],
      challengeTargetSummary:
        "Nối thêm >= 3 sự kiện với độ trễ projection > 0, sau đó dựng lại/bắt kịp read model về 0 độ trễ",
    },
    guidedSteps: {
      "cqrs-step-1": {
        title: "Nối thêm Domain Event với Projection Lag > 0",
        instruction:
          "Giữ `Projection Lag` ở `2 events` (mặc định), sau đó nối thêm ít nhất 3 sự kiện theo thứ tự: `+ OrderCreated`, `+ ItemAdded`, `+ PaymentAuthorized` (và tùy chọn `+ OrderShipped`).",
        recommendedAction:
          "Nhấn `+ OrderCreated`, `+ ItemAdded`, `+ ItemAdded` hoặc `+ PaymentAuthorized` khi Projection Lag đang là `2 events`.",
        observationPrompt:
          "Chú ý phía Write Side hiển thị 3+ sự kiện đã commit (`@0`, `@1`, `@2`), trong khi phía Read Side mới chỉ chiếu tới `@0`, để lại `@1` và `@2` gắn nhãn `lagging` (`lagEvents: 2`).",
      },
      "cqrs-step-2": {
        title: "Đối chiếu Materialized Read View cũ với Nhật ký gốc",
        instruction:
          "So sánh các trường ở Read Side (`Order Status`, `Order Total`, `Authorized`, `Items projected`) với các sự kiện đang bị trễ ở Write Side.",
        recommendedAction:
          "Kiểm tra cách `Order Total` hoặc `Order Status` trong Materialized Order View bỏ sót các sự kiện đang trễ chưa được chiếu.",
        observationPrompt:
          "Eventual consistency trong CQRS hiện hữu rõ ràng ngay tại đây: thao tác ghi không bao giờ bị chặn bởi projection, nên thao tác đọc tạm thời phản ánh một offset sớm hơn.",
      },
      "cqrs-step-3": {
        title: "Dựng lại Read Model một cách tất định từ Offset 0",
        instruction:
          "Nhấn `Rebuild Read Model from Offset 0` để xóa góc nhìn cũ và phát lại mọi sự kiện từ `@0` tới tận đuôi.",
        recommendedAction:
          "Nhấn `Rebuild Read Model from Offset 0` (hoặc `Advance Projection` cho tới khi `lagEvents: 0`).",
        observationPrompt:
          "Tất cả sự kiện chuyển sang `projected`, `lagEvents` trở thành `0`, và biểu ngữ đã dựng lại xác nhận quá trình replay tất định chính xác với checksum có thể tái lập.",
      },
    },
    experiments: {
      "cqrs-exp-checksum-determinism": {
        title: "Xác minh tính tất định của Checksum qua nhiều lần Rebuild",
        hypothesis:
          "Nhấn `Rebuild Read Model from Offset 0` lặp đi lặp lại sau khi nối thêm sự kiện luôn tạo ra chính xác cùng một `deterministicChecksum` và các tổng số liệu.",
        controlsToAdjust: [
          "Nối thêm 4 sự kiện -> Rebuild Read Model from Offset 0",
          "Nhấn Rebuild Read Model from Offset 0 một lần nữa",
        ],
        expectedObservation:
          "Cả hai lần dựng lại đều báo cáo `replayedEventsCount` và `deterministicChecksum` giống hệt nhau, chứng minh projection là hàm thuần khiết của nhật ký sự kiện.",
        takeaway:
          "Không bao giờ nhúng các lời gọi bất định (`Math.random()`, `Date.now()`, gọi API bên ngoài) vào bên trong các trình xử lý projection sự kiện.",
      },
      "cqrs-exp-zero-lag-mode": {
        title: "Cập nhật kiểu đồng bộ vs. Độ trễ bất đồng bộ",
        hypothesis:
          "Đặt `Projection Lag` thành `0 events` trước khi nối thêm sẽ cập nhật Materialized Order View ngay lập tức sau mỗi lần nối.",
        controlsToAdjust: [
          "Reset -> Đặt Projection Lag thành 0 events -> Nối thêm OrderCreated, ItemAdded, PaymentAuthorized",
        ],
        expectedObservation:
          "Mọi sự kiện được nối thêm lập tức hiển thị `projected` (`lagEvents: 0`), mô phỏng cập nhật read-model đồng bộ nội tuyến (với cái giá là trói độ trễ ghi vào cập nhật projection).",
        takeaway:
          "Projection nội tuyến trong cùng giao dịch DB mang lại tính nhất quán đọc-ngay-thứ-mình-vừa-ghi (read-your-own-writes), trong khi projection bất đồng bộ mở rộng read model độc lập.",
      },
    },
    challenge: {
      title: "Quan sát độ trễ Projection & Dựng lại từ Offset 0",
      prompt:
        "Xây dựng một nhật ký ghi bất biến gồm ít nhất 3 sự kiện trong khi `lagEvents > 0` để quan sát độ trễ read-model của CQRS, sau đó replay/bắt kịp read projection cho tới khi `lagEvents === 0`.",
      hints: [
        "Đảm bảo `Projection Lag` được đặt thành `1 event` hoặc `2 events` trước, rồi nối thêm 3+ sự kiện (`+ OrderCreated`, `+ ItemAdded`, `+ PaymentAuthorized`, `+ OrderShipped`).",
        "Một khi bạn thấy `lagEvents > 0` với >= 3 sự kiện, nhấn `Rebuild Read Model from Offset 0` (hoặc `Advance Projection` liên tục) cho tới khi `lagEvents: 0`.",
      ],
      successMessage:
        "Đã làm chủ replay CQRS! Bạn đã quan sát được độ trễ projection cuối cùng ở phía đọc và dựng lại góc nhìn một cách tất định từ offset 0.",
    },
    nodeExplanations: {
      "write-event-log": {
        label: "Write Side: Nhật ký Sự kiện Bất biến",
        role: "Chuỗi các domain event có phiên bản nối thêm nối tiếp (`@0`, `@1`, `@2`, ...) đóng vai trò hệ thống lưu trữ gốc có thẩm quyền.",
        healthyBehavior:
          "Nối thêm các domain event hợp lệ theo trình tự với offset đơn điệu tăng, bảo toàn lịch sử kiểm toán đầy đủ không mất mát.",
        failureMode:
          "Thay đổi hoặc xóa các sự kiện quá khứ làm gãy tính tất định khi replay; phá vỡ tương thích schema sự kiện mà thiếu upcaster sẽ làm sập quá trình dựng lại projection.",
        tuningTip:
          "Áp dụng kiểm tra optimistic concurrency (`expectedVersion`) trên các luồng aggregate để các command đồng thời không phát ra các sự kiện xung đột nhau.",
      },
      "read-materialized-view": {
        label: "Read Side: Materialized Order View",
        role: "Projection tối ưu cho truy vấn được gấp lại từ nhật ký ghi, theo dõi `appliedOffset` và `lagEvents`.",
        healthyBehavior:
          "Phục vụ các truy vấn phi chuẩn hóa tốc độ cao không cần phép join và dựng lại gọn gàng từ offset 0 bất cứ khi nào triển khai schema góc nhìn mới.",
        failureMode:
          "Hiển thị trạng thái đơn hàng hoặc tổng tiền cũ bất cứ khi nào `lagEvents > 0`, hoặc sinh ra góc nhìn hỏng nếu trình xử lý projection chứa tác dụng phụ bất định.",
        tuningTip:
          "Theo dõi `appliedOffset` một cách idempotent trong kho lưu trữ đọc và lưu bền vững các snapshot định kỳ trên những luồng khổng lồ để việc dựng lại không phải replay hàng tỷ sự kiện từ `@0`.",
      },
    },
    quiz: {
      "cqrs-q1": {
        conceptTag: "cqrs-vs-es",
        question:
          "**CQRS** liên hệ như thế nào với **Event Sourcing**?",
        options: {
          a: {
            text: "CQRS tách biệt mô hình ghi/command khỏi mô hình đọc/query; Event Sourcing lưu trữ trạng thái dưới dạng nhật ký sự kiện chỉ nối thêm—chúng kết hợp rất tự nhiên, dù CQRS vẫn có thể dùng với một DB ghi SQL khả biến thông thường.",
          },
          b: {
            text: "CQRS và Event Sourcing là hai tên gọi giống hệt nhau cho streaming Protobuf trên HTTP/2.",
            whyWrong:
              "Protobuf trên HTTP/2 là phương thức vận chuyển gRPC, không liên quan đến CQRS hay Event Sourcing.",
          },
          c: {
            text: "Event Sourcing cấm tạo bất kỳ materialized view nào ở phía đọc.",
            whyWrong:
              "Các projection phía đọc là thiết yếu trong Event Sourcing vì việc quét nhật ký sự kiện thô cho mọi truy vấn UI là bất khả thi.",
          },
          d: {
            text: "CQRS bắt buộc loại bỏ mọi câu truy vấn `SELECT` SQL để chuyển sang broadcast UDP.",
            whyWrong:
              "Phía đọc của CQRS thường xuyên sử dụng các view SQL tối ưu, Elasticsearch hoặc Redis.",
          },
        },
        explanation:
          "Hiểu rõ sự tách biệt giúp tránh kỹ thuật hóa quá mức (over-engineering): chỉ áp dụng CQRS đơn thuần khi hình dạng truy vấn đọc/ghi phân kỳ, và chỉ thêm Event Sourcing khi giá trị kiểm toán đầy đủ/replay theo thời gian xứng đáng với độ phức tạp.",
      },
      "cqrs-q2": {
        conceptTag: "replay-determinism",
        question:
          "Tại sao các trình xử lý projection của Event Sourcing BẮT BUỘC phải là các hàm thuần khiết, tất định và không có lời gọi API bên ngoài trực tiếp hay `Date.now()`?",
        options: {
          a: {
            text: "Việc phát lại các sự kiện lịch sử từ offset 0 nhiều tháng sau đó sẽ tính ra tổng tiền/mốc thời gian hoàn toàn khác biệt hoặc kích hoạt lại các tác dụng phụ bên ngoài như gửi email và thu tiền.",
          },
          b: {
            text: "Vì gọi `Date.now()` sẽ xóa sạch mọi phân vùng Kafka.",
            whyWrong:
              "Tính bất định làm hỏng trạng thái được phát lại chứ không xóa phân vùng.",
          },
          c: {
            text: "Vì payload JSON không thể tuần tự hóa các số nguyên.",
            whyWrong:
              "JSON tuần tự hóa các con số hoàn toàn bình thường.",
          },
          d: {
            text: "Để `lagEvents` luôn bị kẹt vĩnh viễn lớn hơn 0.",
            whyWrong:
              "Trình xử lý tất định cho phép bắt kịp về `lagEvents === 0` gọn gàng.",
          },
        },
        explanation:
          "Mọi dấu thời gian, mức giá và đầu ra bên ngoài phải được ghi nhận bên trong payload sự kiện bất biến ngay tại thời điểm thực thi command để các lượt replay chỉ dựa duy nhất vào nhật ký.",
      },
      "cqrs-q3": {
        conceptTag: "eventual-consistency-ux",
        question:
          "Trong kiến trúc CQRS bất đồng bộ, một người dùng thêm món hàng (`+ ItemAdded`), tải lại trang ngay lập tức và Read Model vẫn bị trễ 1 sự kiện (`lagEvents = 1`). UI có thể xử lý tình huống này một cách khéo léo như thế nào?",
        options: {
          a: {
            text: "Trả về version/offset mới từ command ghi để UI hiển thị trạng thái lạc quan cục bộ hoặc chờ một nhịp ngắn cho tới khi `readModel.appliedOffset >= writeOffset`.",
          },
          b: {
            text: "Xóa sự kiện của người dùng khỏi nhật ký sự kiện bất biến.",
            whyWrong:
              "Nhật ký sự kiện là bất biến và không bao giờ được xóa để che giấu độ trễ bất đồng bộ bình thường.",
          },
          c: {
            text: "Ép mọi người dùng đọc trên toàn thế giới phải replay lại từ offset 0 trên mỗi HTTP GET.",
            whyWrong:
              "Replay lại toàn bộ nhật ký trên mỗi GET đi ngược lại mục đích hiệu năng của CQRS.",
          },
          d: {
            text: "Chuyển API Gateway sang mức cô lập `READ UNCOMMITTED`.",
            whyWrong:
              "API Gateway không có các mức cô lập giao dịch SQL.",
          },
        },
        explanation:
          "Truyền ngược stream version/offset đã commit trong ACK của command cho phép client poll hoặc chờ ngắn để đạt read-your-own-writes consistency mà không làm đình trệ mọi thao tác đọc.",
      },
      "cqrs-q4": {
        conceptTag: "snapshotting",
        question:
          "Nếu một tài khoản ngân hàng đã tích lũy 2,000,000 sự kiện sổ cái qua 10 năm, Event Sourcing tránh việc replay chậm chạp kéo dài nhiều phút từ offset 0 bằng cách nào?",
        options: {
          a: {
            text: "Lưu các **snapshot** định kỳ (ví dụ trạng thái aggregate đã tuần tự hóa tại offset 1,999,000) và chỉ replay 1,000 sự kiện chênh lệch còn lại tính từ snapshot.",
          },
          b: {
            text: "Cắt cụt và tiêu hủy vĩnh viễn mọi sự kiện cũ hơn 24 giờ.",
            whyWrong:
              "Xóa bỏ các sự kiện cũ phá hủy nhật ký kiểm toán và làm hỏng khả năng dựng lại toàn bộ projection.",
          },
          c: {
            text: "Tắt các số phiên bản optimistic concurrency.",
            whyWrong:
              "Số phiên bản ngăn xung đột ghi chứ không giúp tăng tốc replay.",
          },
          d: {
            text: "Chuyển đổi toàn bộ sự kiện sang các vòng lặp polling HTTP/1.1.",
            whyWrong:
              "Polling truyền tải không làm giảm số lượng sự kiện aggregate cần replay.",
          },
        },
        explanation:
          "Snapshotting thuần túy là một tối ưu hiệu năng: nhật ký sự kiện vẫn là chân lý chuẩn mực, trong khi snapshot tăng tốc quá trình khôi phục aggregate và dựng lại projection.",
      },
      "cqrs-q5": {
        conceptTag: "schema-evolution",
        question:
          "Giả sử các sự kiện `OrderCreated` v1 lưu `amountDollars: 79`, trong khi v2 đổi schema thành `amountCents: 7900`. Vì các sự kiện cũ trong nhật ký là bất biến, làm sao bạn replay từ offset 0?",
        options: {
          a: {
            text: "Viết một **event upcaster** (bộ chuyển đổi phiên bản) trong trình đọc projection để dịch trực tiếp các sự kiện v1 sang cấu trúc v2 ngay khi đang replay.",
          },
          b: {
            text: "Loại bỏ toàn bộ sự kiện v1 và coi như các đơn hàng lịch sử có giá $0.",
            whyWrong:
              "Bỏ qua các sự kiện cũ làm sai lệch số liệu tài chính và tổng giá trị đơn hàng.",
          },
          c: {
            text: "Yêu cầu mọi khách hàng trong quá khứ phải gửi lại biểu mẫu thanh toán của họ.",
            whyWrong:
              "Sự kiện quá khứ là sự thật lịch sử không thể để người dùng gửi lại.",
          },
          d: {
            text: "Đổi bộ rate limiter của API Gateway từ Token Bucket sang Fixed Window.",
            whyWrong:
              "Rate limiting tại gateway không liên quan gì đến quản lý phiên bản schema sự kiện.",
          },
        },
        explanation:
          "Tiến hóa schema sự kiện là một trong những chi phí dài hạn lớn nhất của Event Sourcing—upcaster hoặc hợp đồng sự kiện chỉ mở rộng/mềm dẻo giúp các lượt replay lịch sử luôn hợp lệ vô thời hạn.",
      },
    },
    realWorldUseCases: [
      {
        system: "Sổ cái Ngân hàng & Kế toán Kép",
        scenario:
          "Mọi khoản nạp, phí, giữ tiền và hoàn tác đều được ghi thành sự kiện nhật ký bất biến, trong khi tóm tắt số dư khách hàng và sao kê hằng tháng là các materialized view.",
        whyItFits:
          "Kiểm toán viên đòi hỏi nguồn gốc xuất xứ bất biến đầy đủ (`vì sao` số dư là $X), và các góc nhìn báo cáo mới có thể được dựng bổ sung từ dữ liệu sổ cái lịch sử.",
      },
      {
        system: "Git / Quản lý Phiên bản & Hệ thống Kiểm toán Cộng tác",
        scenario:
          "Mỗi commit là một delta bất biến trong một nhật ký có hướng, còn working-tree checkout hay góc nhìn blame là các projection được tính toán từ lịch sử commit.",
        whyItFits:
          "Bảo toàn chính xác trạng thái tại bất kỳ thời điểm nào (`time travel`) và đảm bảo tái dựng trạng thái mang tính tất định.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tối ưu độc lập thông lượng ghi và các mô hình truy vấn đọc đa dạng (SQL, tìm kiếm, phân tích) mà không phải thỏa hiệp schema.",
        "Event Sourcing cung cấp nhật ký kiểm toán bất biến hoàn chỉnh, debug theo thời gian và các read view dùng-xong-bỏ có thể dựng lại từ offset 0.",
      ],
      cons: [
        "Đem lại eventual consistency (`lagEvents > 0`) giữa các command và read view, cộng thêm độ phức tạp tư duy/kiến trúc cao hơn.",
        "Nhật ký sự kiện bất biến khiến việc quản lý phiên bản schema (upcaster), quyền xóa dữ liệu GDPR (crypto-shredding) và snapshotting trở nên phức tạp qua nhiều năm.",
      ],
      useWhen:
        "Khả năng kiểm toán, tuân thủ quy định, replay theo thời gian hoặc workload đọc/ghi phân kỳ mạnh đủ xứng đáng với kỷ luật mô hình hóa tăng thêm.",
      avoidWhen:
        "Xây dựng các thực thể CRUD tiêu chuẩn nơi một bảng quan hệ đơn lẻ với `created_at`/`updated_at` và các read replica đã đáp ứng mọi nhu cầu sản phẩm.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "`EventSourcedOrderProjection` mô hình hóa một luồng aggregate `order-101` duy nhất với `offset`, `version` và `timestampMs = offset * 100` mang tính tất định.",
        "Tham số cấu hình `projectionLag` (`0, 1, 2` sự kiện) tạm dừng tiến trình projection trước đuôi nhật ký để làm cho eventual consistency có thể quan sát trực tiếp.",
      ],
      limitations: [
        "Không mô hình hóa truy vấn đa aggregate xuyên đơn hàng, event schema upcaster, điểm kiểm tra snapshot hay từ chối optimistic concurrency phía command.",
        "Quá trình dựng lại chạy đồng bộ trong bộ nhớ thay vì stream từ Kafka/EventStoreDB qua các phân vùng mạng.",
      ],
      disclaimer:
        "Đừng áp dụng toàn bộ Event Sourcing tràn lan cho mọi dịch vụ CRUD—hãy áp dụng có chọn lọc cho các domain cốt lõi (sổ cái, đơn hàng, quy trình) nơi lịch sử bất biến mang lại giá trị nghiệp vụ cao.",
    },
    references: {
      "ref-fowler-cqrs": {
        title: "CQRS (Command Query Responsibility Segregation)",
        note: "Làm rõ ranh giới CQRS, sự phân kỳ mô hình đọc/ghi và lý do nên áp dụng CQRS thận trọng cho các bounded context.",
      },
      "ref-young-cqrs-es": {
        title: "Tài liệu CQRS & Event Sourcing",
        note: "Bài viết nền tảng về command hướng tác vụ, kho sự kiện chỉ nối thêm, projection và snapshotting.",
      },
    },
  },
};
