import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_05_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 33. Message Queue Fundamentals
  // =========================================================================
  "t5-33-message-queue-fundamentals": {
    title: "Nền tảng Message Queue",
    subtitle:
      "Tách rời theo thời gian (temporal decoupling) và san bằng tải dựa trên hàng đợi cho workload đột biến",
    summary:
      "Tách rời các producer tạo đơn hàng đột biến khỏi nhóm consumer worker có năng lực cố định bằng một message queue bất đồng bộ, làm mượt các đỉnh lưu lượng thành thông lượng database ổn định đồng thời chịu được việc khởi động lại worker.",
    learningObjectives: [
      "Giải thích cách message queue cung cấp khả năng tách rời theo thời gian (temporal decoupling) để producer phản hồi thành công nhanh chóng mà không cần chờ các tác vụ phụ chậm ở tầng dưới.",
      "Minh họa cơ chế san bằng tải dựa trên hàng đợi (queue-based load leveling) bằng cách đệm các đợt lưu lượng tăng vọt ngắn trong `order-queue` thay vì làm sập `worker-pool` hay `db-orders`.",
      "Định cỡ concurrency cho `worker-pool` tương ứng với tốc độ đến trung bình để các đỉnh tồn đọng được xả mượt mà mà không vượt quá timeout budget hay p95 SLO.",
    ],
    theorySections: {
      "mq-temporal-decoupling": {
        heading: "Ghép nối đồng bộ vs. Tách rời bất đồng bộ qua hàng đợi",
        summary:
          "Đặt một bộ đệm FIFO bền vững giữa producer và worker giúp chuyển đổi các chuỗi RPC đồng bộ mong manh thành pipeline bất đồng bộ có khả năng phục hồi.",
        body: "Trong luồng checkout đồng bộ ngây thơ, API server chặn toàn bộ HTTP thread của client cho đến khi việc tạo hóa đơn PDF, chấm điểm gian lận và ghi xuống `db-orders` ở tầng dưới đều hoàn tất. Nếu lưu lượng tăng đột biến gấp 2 lần hoặc một worker khởi động lại, các kết nối client sẽ dồn ứ và gây ra lỗi 504 timeout dây chuyền. Khi chèn `order-queue` vào giữa, sự phụ thuộc thời gian đó bị phá vỡ: producer ghi một gói tin công việc gọn nhẹ vào hàng đợi trong ~3 ms và lập tức xác nhận đã tiếp nhận (`202 Accepted`), trong khi `worker-pool` kéo thông điệp ra xử lý theo mức concurrency bền vững của riêng nó.",
        keyPoints: [
          "Producer và consumer không còn cần phải trực tuyến cùng một mili-giây hay mở rộng theo tỷ lệ giống hệt nhau.",
          "Khi worker gặp sự cố, quá trình xử lý chỉ tạm dừng trong lúc thông điệp vẫn được đệm an toàn trong `order-queue` thay vì biến mất giữa chừng HTTP request.",
          "Tách rời bất đồng bộ phù hợp với các tác vụ phụ không chặn luồng chính (email, hóa đơn, webhook, lập chỉ mục theo lô) hơn là các thao tác đọc đồng bộ nghiêm ngặt.",
        ],
      },
      "mq-load-leveling-math": {
        heading: "San bằng tải dựa trên hàng đợi và Năng lực xả (Drain Capacity)",
        summary:
          "Hàng đợi chỉ hấp thụ được các đợt lưu lượng đến đột biến khi tốc độ xả trung bình của worker vượt quá tốc độ gửi trung bình của producer theo thời gian.",
        body: "Trong topology `mq-fundamentals-load-leveling`, `client-edge` phát ra các đợt tăng tải định kỳ (gấp 1.5 lần base RPS cứ mỗi 900 ms trong 250 ms) vào `order-queue` (sức chứa 64). Với mặc định 4 worker có thời gian xử lý trung bình ~24 ms mỗi tác vụ (~41.6 tác vụ/s mỗi worker, tức tổng ~166 tác vụ/s), workload trung bình 160 RPS nằm sát ngưỡng giới hạn: các đợt burst đẩy độ sâu hàng đợi tăng lên và thổi phồng p95 tail latency. Tăng concurrency của `worker-pool` cao hơn tốc độ đến trung bình giúp hệ thống có đủ khoảng dự phòng (headroom) để xả hết tồn đọng trước khi đợt tăng tải tiếp theo ập tới, giữ p95 latency thấp và ngăn tràn hàng đợi.",
        keyPoints: [
          "Hàng đợi chỉ hấp thụ được các đợt tăng tải *tạm thời*; nếu tốc độ đến duy trì vượt quá tốc độ xả của worker, độ sâu hàng đợi sẽ phình to cho đến khi tràn hoặc timeout.",
          "Tail latency (p95) bằng thời gian chờ trong hàng đợi cộng thời gian phục vụ của worker và `db-orders`—tồn đọng sâu làm tăng thời gian hoàn tất công việc đầu-cuối.",
          "Định cỡ `worker-pool` còn giúp bảo vệ `db-orders` (8 slot đồng thời) khỏi concurrency đột biến không kiểm soát.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Độ sâu Queue & p95",
    },
    guidedSteps: {
      "mq-fund-step-1": {
        title: "Quan sát xếp hàng khi burst với mặc định 4 Worker",
        instruction:
          "Chạy mô phỏng ở mức mặc định 160 RPS với concurrency của `worker-pool` = 4 và quan sát độ sâu `order-queue` dao động trong các đợt burst lưu lượng.",
        recommendedAction:
          "Khởi chạy mô phỏng và quan sát các đỉnh độ sâu hàng đợi cùng p95 latency đầu-cuối qua 20–30 request.",
        observationPrompt:
          "Lưu ý cách `order-queue` đệm các đợt tăng vọt 1.5x thay vì đánh rơi request ngay lập tức, dù 4 worker (~166 RPS tối đa) xả tồn đọng khá chậm.",
      },
      "mq-fund-step-2": {
        title: "Mở rộng Consumer Worker để tạo Drain Headroom",
        instruction:
          "Tăng concurrency của `worker-pool` bằng điều khiển Pool Sizing (ví dụ lên 6 hoặc 8 worker) trong khi giữ nguyên mức 160 RPS.",
        recommendedAction:
          "Tăng kích thước worker pool lên 6–8, đặt lại các chỉ số (reset metrics) và chờ ít nhất 30 request hoàn tất.",
        observationPrompt:
          "Theo dõi các đợt tồn đọng được xả nhanh chóng sau mỗi đỉnh tải, đưa p95 latency xuống gọn dưới 110 ms với tỷ lệ lỗi <= 3%.",
      },
      "mq-fund-step-3": {
        title: "Kiểm thử sập Worker Pool khi có bộ đệm hàng đợi",
        instruction:
          "Bật tắt nhanh Node Crash trên `worker-pool` (hoặc đẩy RPS lên 220 với 4 worker) để quan sát độ sâu hàng đợi tăng lên thế nào khi consumer không theo kịp.",
        recommendedAction:
          "Đánh sập `worker-pool`, xem `order-queue` hấp thụ thông điệp lên đến độ sâu 64, sau đó khôi phục `worker-pool` để xả tồn đọng.",
        observationPrompt:
          "Trong lúc `worker-pool` ngoại tuyến, `order-queue` hấp thụ công việc đi vào tới mức sức chứa giới hạn trước khi từ chối các lượt đến dư thừa.",
      },
    },
    experiments: {
      "mq-fund-exp-burst-vs-drain": {
        title: "Hấp thụ Burst vs. Quá tải kéo dài",
        hypothesis:
          "Ở 160 RPS, 4 worker tiệm cận ngưỡng bão hòa và có p95 queueing latency cao, trong khi 6–8 worker giữ cho burst ngắn ngủi; đẩy RPS lên 220 với 4 worker sẽ gây bão hòa hàng đợi kéo dài.",
        controlsToAdjust: [
          "RPS -> 160 vs. 220",
          "Worker Pool Concurrency -> 4 vs. 8",
        ],
        expectedObservation:
          "Với 4 worker ở 220 RPS, `order-queue` đầy tiến về giới hạn 64 thông điệp và lỗi/timeout tăng vọt; mở rộng lên 8 worker giúp khôi phục khả năng xả mượt mà.",
        takeaway:
          "Hàng đợi không thể tự sinh ra năng lực vô hạn—thông lượng consumer trung bình bắt buộc phải lớn hơn hẳn thông lượng producer trung bình.",
      },
      "mq-fund-exp-db-shielding": {
        title: "Che chắn Orders DB khỏi các đỉnh Burst không giới hạn",
        hypothesis:
          "Ngay cả khi `client-edge` burst lên 240 RPS trong 250 ms, `worker-pool` vẫn giới hạn số lượt ghi đồng thời chạm tới `db-orders` (8 slot).",
        controlsToAdjust: ["RPS -> 160", "Worker Pool Concurrency -> 6"],
        expectedObservation:
          "`db-orders` duy trì mức sử dụng ổn định mà không bị sập dưới concurrency đột biến thô nhờ `worker-pool` điều tiết nhịp thực thi.",
        takeaway:
          "San bằng tải bằng hàng đợi bảo vệ các database và API bên thứ ba nhạy cảm khỏi các đợt tăng đột biến bất ngờ.",
      },
    },
    challenge: {
      title: "San bằng tải đơn hàng đột biến dưới ngưỡng 110 ms p95",
      prompt:
        "Giữ pipeline đơn hàng khỏe mạnh dưới tải đột biến 160+ RPS: tinh chỉnh concurrency của `worker-pool` để ít nhất 30 thông điệp hoàn tất với p95 latency <= 110 ms và tỷ lệ lỗi <= 3%.",
      hints: [
        "Mỗi worker mất trung bình ~24 ms (~41.6 msg/s), vì vậy 4 worker bão hòa ngay quanh mức ~166 msg/s trong các đợt burst.",
        "Tăng Pool Sizing của `worker-pool` lên 6 hoặc 8 worker rồi đặt lại các chỉ số để burst xả nhanh mà không vượt quá năng lực `db-orders`.",
      ],
      successMessage:
        "Đã kiểm chứng san bằng tải! Tăng headroom cho `worker-pool` giúp giữ đợt ứ đọng nông, p95 <= 110 ms và tỷ lệ lỗi <= 3%.",
    },
    nodeExplanations: {
      "order-queue": {
        label: "Order Queue",
        role: "Bộ đệm FIFO có giới hạn (`maxQueueDepth = 64`, chi phí enqueue `3 ms`) tách rời các producer đột biến khỏi quá trình xử lý của worker tầng dưới.",
        healthyBehavior:
          "Phình ra tạm thời trong các đợt burst lưu lượng 250 ms rồi xả về gần bằng 0 giữa các đợt mà không làm mất thông điệp.",
        failureMode:
          "Đầy lên ngưỡng sức chứa (`64`) và từ chối các job mới đến khi tốc độ xả của consumer thấp hơn tốc độ đến kéo dài hoặc `worker-pool` bị sập.",
        tuningTip:
          "Theo dõi độ sâu hàng đợi (queue depth) và tuổi của thông điệp cũ nhất; đặt cảnh báo khi độ sâu duy trì ở mức cao qua nhiều chu kỳ burst.",
      },
      "worker-pool": {
        label: "Consumer Workers",
        role: "Nhóm worker có thể cấu hình để kéo thông điệp từ `order-queue` (thời gian xử lý trung bình `~24 ms`) và ghi kết quả vào `db-orders`.",
        healthyBehavior:
          "Xả nhanh các đợt ứ đọng từ hàng đợi trong khi điều tiết các lượt ghi đồng thời nằm gọn trong giới hạn của `db-orders`.",
        failureMode:
          "Cấp phát thiếu concurrency tạo ra độ trễ chờ hàng đợi tăng dần; đánh sập pool sẽ làm ngừng xả hoàn toàn.",
        tuningTip:
          "Cấp phát worker concurrency cao hơn RPS đến trung bình (với 160 RPS ở mức ~24 ms thời gian phục vụ, >= 6 worker tạo khoảng dự phòng an toàn cho burst).",
      },
      "db-orders": {
        label: "Orders DB",
        role: "Kho lưu trữ quan hệ đầu cuối (`8` slot đồng thời, độ trễ ghi trung bình `~10 ms`) lưu bền vững các bản ghi đơn hàng đã xử lý.",
        healthyBehavior:
          "Nhận concurrency ghi đều đặn, có giới hạn từ `worker-pool` với thời gian commit ổn định dưới 15 ms.",
        failureMode:
          "Xếp hàng và timeout ghi xảy ra nếu nâng worker concurrency vượt quá nhiều so với sức chứa slot của `db-orders` mà không mở rộng DB.",
        tuningTip:
          "Không bao giờ mở rộng số lượng consumer worker vượt quá mức connection pool của database tầng dưới có thể phục vụ an toàn.",
      },
    },
    quiz: {
      "mq-fund-q1": {
        conceptTag: "load-leveling",
        question:
          "Một API checkout thương mại điện tử bình thường nhận 100 đơn/giây, nhưng đợt flash-sale tăng vọt lên 400 đơn/giây trong 3 giây trong khi các worker tạo hóa đơn ở tầng dưới chỉ xử lý được 150 đơn/giây. Message queue ngăn mất đơn hàng bằng cách nào?",
        explanation:
          "Cơ chế san bằng tải bằng hàng đợi hấp thụ các đỉnh ngắn vượt quá năng lực worker (`(400 - 150) * 3 = 750` job xếp hàng) và để worker xả dần đều trong các khoảng thời gian êm ả hơn.",
        options: {
          a: {
            text: "Nó đệm phần dư thừa trong 3 giây (~750 thông điệp) trên bộ nhớ/đĩa để các worker xả dần đỉnh tải này trong các giây yên ắng tiếp theo ở mức 150/giây.",
          },
          b: {
            text: "Nó ép mỗi nhân CPU của worker phải thực thi 400 đơn/giây trong 0 mili-giây.",
            whyWrong:
              "Hàng đợi dùng để đệm công việc chứ không làm tăng tốc độ thực thi của từng worker riêng lẻ.",
          },
          c: {
            text: "Nó âm thầm xóa mọi thông điệp đến nhanh hơn ngưỡng 150/giây.",
            whyWrong:
              "Xóa âm thầm vi phạm độ tin cậy; san bằng tải giữ lại thông điệp burst cho đến khi worker theo kịp.",
          },
          d: {
            text: "Nó chuyển đổi các lượt ghi bất đồng bộ thành các lần bắt tay TCP đồng bộ gây chặn.",
            whyWrong:
              "Hàng đợi tách rời producer bất đồng bộ chứ không chặn chúng đồng bộ.",
          },
        },
      },
      "mq-fund-q2": {
        conceptTag: "drain-rate-math",
        question:
          "Điều gì xảy ra nếu producer gửi *liên tục* 220 thông điệp/giây trong 10 phút vào một hàng đợi được xả bởi 4 worker mất trung bình 25 ms/thông điệp (năng lực tối đa 160 thông điệp/giây)?",
        explanation:
          "Theo Định luật Little và lý thuyết hàng đợi cơ bản, bất cứ khi nào tốc độ đến vượt quá năng lực phục vụ (`lambda > mu`), hàng đợi sẽ tăng không giới hạn cho tới khi chạm giới hạn bộ đệm hoặc timeout.",
        options: {
          a: {
            text: "Độ sâu hàng đợi tăng liên tục ở mức +60 thông điệp/giây cho đến khi hàng đợi có giới hạn bị tràn hoặc thông điệp chạm TTL/timeout.",
          },
          b: {
            text: "Độ sâu hàng đợi ổn định vĩnh viễn quanh mức 10 thông điệp.",
            whyWrong:
              "Hàng đợi chỉ ổn định khi năng lực xả bằng hoặc lớn hơn tốc độ đến trung bình.",
          },
          c: {
            text: "Thời gian xử lý của worker tự động co từ 25 ms xuống còn 5 ms.",
            whyWrong:
              "Tranh chấp tài nguyên thực tế làm tăng hoặc giữ nguyên chi phí mỗi tác vụ chứ không thu nhỏ lại.",
          },
          d: {
            text: "Hàng đợi tự biến đổi thành một read replica.",
            whyWrong:
              "Message queue không tự biến thành bản sao cơ sở dữ liệu.",
          },
        },
      },
      "mq-fund-q3": {
        conceptTag: "temporal-decoupling",
        question:
          "Tại sao đặt `order-queue` trước `worker-pool` lại cải thiện độ khả dụng trong đợt rolling restart kéo dài 15 giây của các consumer worker?",
        explanation:
          "Tách rời theo thời gian cô lập uptime của producer khỏi quá trình khởi động lại của consumer—miễn là broker vẫn truy cập được và bộ nhớ hàng đợi chứa đủ tồn đọng.",
        options: {
          a: {
            text: "Producer vẫn tiếp tục đẩy đơn hàng vào hàng đợi thành công (`202 Accepted`) trong lúc worker khởi động lại, và worker sẽ xả phần tồn đọng tích lũy ngay khi trực tuyến trở lại.",
          },
          b: {
            text: "Hàng đợi tự biên dịch mã nhị phân ứng dụng mới trong lúc khởi động lại.",
            whyWrong:
              "Broker chỉ lưu trữ/chuyển tiếp thông điệp và không thực hiện việc biên dịch mã nguồn.",
          },
          c: {
            text: "Trình duyệt của client thực thi trực tiếp các câu lệnh SQL lên `db-orders` trong lúc worker khởi động lại.",
            whyWrong:
              "Phơi bày database nội bộ ra trình duyệt là mất an toàn và không liên quan tới bộ đệm hàng đợi.",
          },
          d: {
            text: "Hàng đợi tự động tắt mọi bước kiểm tra xác thực.",
            whyWrong:
              "Chính sách bảo mật hoàn toàn độc lập với việc đệm hàng đợi.",
          },
        },
      },
      "mq-fund-q4": {
        conceptTag: "downstream-protection",
        question:
          "Tại sao việc tăng mù quáng concurrency của `worker-pool` từ 6 lên 200 thường gây hại khi tất cả worker cùng ghi vào một instance `db-orders` chỉ có 8 slot?",
        explanation:
          "Định cỡ worker pool đóng vai trò bộ điều tốc concurrency cho các thành phần phụ thuộc phía dưới; khớp độ song song của worker với năng lực database giúp ngăn cạn kiệt kết nối.",
        options: {
          a: {
            text: "200 worker đồng thời sẽ làm quá tải giới hạn 8 slot kết nối của `db-orders`, đẩy trực tiếp sự xếp hàng và tranh chấp khóa vào bên trong database.",
          },
          b: {
            text: "Message queue bị sập bất cứ khi nào có hơn 10 consumer đăng ký.",
            whyWrong:
              "Broker xử lý được rất nhiều consumer; nút thắt cổ chai ở đây nằm tại database tầng dưới.",
          },
          c: {
            text: "Worker ngừng đọc từ hàng đợi nếu concurrency vượt quá 50.",
            whyWrong:
              "Worker không tự động điều tiết giảm tải trừ khi được cấu hình chủ động.",
          },
          d: {
            text: "Tăng số thread của worker buộc hàng đợi FIFO phải sắp xếp lại thông điệp theo bảng chữ cái.",
            whyWrong:
              "Concurrency ảnh hưởng đến việc xen kẽ xử lý chứ không sắp xếp theo bảng chữ cái.",
          },
        },
      },
      "mq-fund-q5": {
        conceptTag: "use-case-fit",
        question:
          "Tác vụ nào là ứng cử viên *kém* phù hợp để đẩy ra sau một message queue bất đồng bộ mà không chờ đồng bộ?",
        explanation:
          "Xác thực đăng nhập đòi hỏi kết quả đồng bộ tức thì cho bên gọi; hàng đợi bất đồng bộ tỏa sáng khi bên gọi chỉ cần xác nhận rằng công việc đã được tiếp nhận.",
        options: {
          a: {
            text: "Kiểm tra mật khẩu người dùng và trả về ngay một JWT token đăng nhập trong phản hồi HTTP.",
          },
          b: {
            text: "Gửi email chào mừng sau đăng ký và tạo file PDF hướng dẫn.",
            whyWrong:
              "Email và PDF là những tác vụ nền kinh điển rất lý tưởng cho hàng đợi bất đồng bộ.",
          },
          c: {
            text: "Gửi các thông báo webhook đi ra tới endpoint của đối tác bán hàng.",
            whyWrong:
              "Webhook đi ra thường chậm/kém tin cậy và nên chạy bất đồng bộ qua hàng đợi.",
          },
          d: {
            text: "Cập nhật tài liệu chỉ mục tìm kiếm vài trăm mili-giây sau khi chỉnh sửa sản phẩm.",
            whyWrong:
              "Lập chỉ mục lại bất đồng bộ giúp tách rời thao tác ghi chính khỏi độ trễ cụm tìm kiếm.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Pipeline hậu đơn hàng của Shopify / Stripe Checkout",
        scenario:
          "Sau khi trừ tiền thẻ đồng bộ, hệ thống checkout đẩy tác vụ gửi email biên nhận, xuất sổ cái thuế và gửi webhook cho merchant vào các hàng đợi worker bền vững.",
        whyItFits:
          "Giữ độ trễ thanh toán cho người mua luôn nhanh (~150 ms) ngay cả trong đỉnh tải Black Friday trong khi các tác vụ tầng dưới xả dần đều.",
      },
      {
        system: "Tác vụ chuyển mã video của YouTube / Cloud",
        scenario:
          "Luồng tải video lên lưu các chunk thô vào object storage và đẩy job chuyển mã vào các worker queue có giới hạn.",
        whyItFits:
          "Upload API phản hồi tức thì trong khi cụm GPU/CPU chuyển mã tự mở rộng độc lập để xả dần các job đang xếp hàng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Hấp thụ các đợt tăng tải đột biến mà không cần cấp phát dư thừa database tầng dưới chỉ cho tải đỉnh.",
        "Cải thiện cô lập lỗi để việc sập hay deploy consumer không làm rơi các request đã tiếp nhận từ producer.",
      ],
      cons: [
        "Tăng độ phức tạp vận hành (cụm broker, giám sát độ sâu hàng đợi, cảnh báo độ trễ consumer) và tạo nhất quán cuối cùng (eventual consistency) cho bên gọi.",
        "Độ trễ hoàn tất đầu-cuối tăng lên bất cứ khi nào hàng đợi tích tụ tồn đọng.",
      ],
      useWhen:
        "Lưu lượng đến theo từng đợt đột biến, công việc tầng dưới tốn từ hàng chục mili-giây đến vài phút và bên gọi không cần kết quả thực thi tức thì.",
      avoidWhen:
        "Bên gọi đòi hỏi phản hồi read-after-write đồng bộ nghiêm ngặt trong cùng một round-trip HTTP hoặc dung lượng hàng đợi vượt quá ngân sách lưu trữ bền vững.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES cấu hình `client-edge` với các đợt burst 1.5x định kỳ (`250 ms` mỗi `900 ms`), độ sâu `order-queue` bằng `64` và độ trễ chuẩn của `worker-pool` (`trung bình 24 ms`).",
        "Giả định worker xác nhận (ack) thông điệp ngay khi `db-orders` hoàn tất mà không mô hình hóa cơ chế sao chép `fsync` ra đĩa của broker.",
      ],
      limitations: [
        "Không mô hình hóa sao chép cụm đa broker, visibility timeout của thông điệp hay cửa sổ prefetch của consumer.",
        "Mô hình FIFO một `order-queue` đơn giản hóa các topology thực tế vốn tách riêng các làn ưu tiên (ví dụ giao dịch tức thời vs. xử lý lô).",
      ],
      disclaimer:
        "Mô hình DES giáo dục minh họa động lực học xếp hàng san bằng tải; hãy đo đạc độ trễ broker và disk IOPS thực tế dưới tải đột biến sát với production.",
    },
    references: {
      "ref-azure-queue-load-leveling": {
        title: "Mẫu Queue-Based Load Leveling",
        note: "Giải thích chuẩn mực về việc tách rời producer đột biến khỏi các service tầng dưới bằng hàng đợi đệm.",
      },
      "ref-eip-ch2": {
        title:
          "Enterprise Integration Patterns — Hệ thống Messaging & Kênh thông điệp",
        note: "Các mẫu nền tảng bao gồm Kênh Point-to-Point, tách rời bất đồng bộ và các worker cạnh tranh (competing workers).",
      },
    },
  },

  // =========================================================================
  // 34. Producer–Consumer Pattern & Backpressure
  // =========================================================================
  "t5-34-producer-consumer-pattern": {
    title: "Mẫu Producer–Consumer",
    subtitle:
      "Bộ đệm có giới hạn, nút thắt consumer chậm và cơ chế backpressure tường minh",
    summary:
      "Khảo sát điều gì xảy ra khi producer nhanh vượt mặt consumer chậm qua một bộ đệm có giới hạn (`maxQueueDepth = 16`), đồng thời tinh chỉnh năng lực consumer và tốc độ gửi để kiểm soát độ sâu hàng đợi mà không sập OOM.",
    learningObjectives: [
      "Đối chiếu bộ đệm không giới hạn (tiềm ẩn nguy cơ sập do Out-Of-Memory) với hàng đợi có giới hạn thực thi backpressure hoặc từ chối tường minh.",
      "Chẩn đoán cách một đợt tăng đột biến độ trễ ở consumer chậm làm ứ đầy `bounded-queue` ngay lập tức và kích hoạt lỗi ở phía producer.",
      "Cân bằng RPS của producer và concurrency của `consumer-pool` để giữ độ sâu hàng đợi ở trạng thái ổn định thấp (`<= 8`) với tỷ lệ rơi gần bằng 0.",
    ],
    theorySections: {
      "pc-bounded-buffers-oom": {
        heading: "Tại sao hàng đợi trên Production bắt buộc phải có giới hạn",
        summary:
          "Bộ đệm trong bộ nhớ không giới hạn che giấu consumer chậm cho đến khi cạn kiệt heap làm sập toàn bộ tiến trình broker hoặc ứng dụng.",
        body: "Khi các producer nhanh phát sự kiện nhanh hơn tốc độ xả của consumer, một hàng đợi **không giới hạn (unbounded)** sẽ âm thầm tích tụ hàng megabyte rồi hàng gigabyte tồn đọng cho đến khi tiến trình bị hệ điều hành giết do Out-Of-Memory (OOM)—làm mất sạch mọi thông điệp đang đệm cùng một lúc. Một **hàng đợi có giới hạn (bounded queue)** (như `bounded-queue` với `maxQueueDepth = 16` trong bài lab này) đặt một mức trần cứng cho tồn đọng đang xử lý. Khi đầy, hàng đợi buộc hệ thống phải đưa ra quyết định điều tiết luồng tường minh: hoặc **áp dụng backpressure** (chặn producer, thu hẹp cửa sổ `recv()` của TCP hoặc trả về `429 Too Many Requests` / `NACK`), hoặc **xả tải (shed load)** theo chính sách (bỏ tin mới nhất hoặc bỏ tin cũ nhất).",
        keyPoints: [
          "Bộ đệm có giới hạn chuyển đổi thảm họa sập OOM muộn màng thành các tín hiệu backpressure tức thì, quan sát được.",
          "Với `bounded-queue` bị chặn trần ở 16 và mặc định 2 consumer (~90 RPS tối đa ở mức 22 ms/msg), một producer chạy đều 160 RPS sẽ làm tràn hàng đợi chỉ trong tích tắc.",
          "Backpressure lan truyền ngược lên thượng nguồn: `sink-db` chậm -> bão hòa `consumer-pool` -> `bounded-queue` đầy -> điều tiết/báo lỗi tại `client-edge`.",
        ],
      },
      "pc-slow-consumer-mitigation": {
        heading: "Consumer chậm, Đỉnh độ trễ và Khớp năng lực",
        summary:
          "Ngay cả hàng đợi khỏe mạnh cũng bão hòa ngay lập tức nếu độ trễ xử lý của consumer tầng dưới tăng vọt mà không có concurrency tương xứng hoặc kiểm soát tốc độ từ thượng nguồn.",
        body: "Trong các pipeline thực tế, consumer bị chậm lại khi `sink-db` gặp tranh chấp khóa (lock contention), GC pause làm đóng băng các worker thread hoặc một dịch vụ phụ thuộc bên ngoài suy giảm hiệu năng. Hãy chú ý cách `allowLatencySpike` làm tăng thời gian xử lý trung bình của `consumer-pool` từ `22 ms` lên `55 ms`: năng lực mỗi consumer giảm 2.5 lần (từ ~45 msg/s xuống còn ~18 msg/s). Để giữ độ sâu `bounded-queue` `<= 8` và tỷ lệ lỗi `<= 3%`, bạn phải hoặc **mở rộng concurrency của `consumer-pool`** để tổng tốc độ xả vượt quá RPS của producer, hoặc **giảm nhịp RPS của producer** thông qua backpressure cho tới khi consumer phục hồi.",
        keyPoints: [
          "Tốc độ xả của consumer bằng `poolConcurrency / meanServiceTimeSec`—tăng gấp đôi độ trễ sẽ làm giảm một nửa thông lượng hiệu dụng.",
          "Reactive Streams, điều tiết luồng của gRPC và co giãn cửa sổ TCP chuẩn hóa backpressure bằng cách cho phép consumer chỉ kéo đúng số lượng mục (`request(n)`) mà nó đủ sức đệm.",
          "Luôn gắn các hàng đợi có giới hạn với bộ chỉ số về `queueDepth`, `dropCount` và `consumerProcessingMs`.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Backpressure & Độ sâu Queue",
    },
    guidedSteps: {
      "pc-step-1": {
        title: "Kích hoạt tràn Bounded-Queue bằng Producer nhanh",
        instruction:
          "Chạy kịch bản cơ sở ở 160 RPS với concurrency của `consumer-pool` = 2 (mỗi consumer xử lý ~45 msg/s, tổng ~90 msg/s).",
        recommendedAction:
          "Khởi chạy mô phỏng và quan sát `bounded-queue` nhanh chóng chạm ngưỡng độ sâu 16 và từ chối các thông điệp dư thừa.",
        observationPrompt:
          "Do 160 RPS > ~90 RPS năng lực consumer, `bounded-queue` đầy lên mức trần 16 và lỗi backpressure tăng vọt.",
      },
      "pc-step-2": {
        title: "Mở rộng Consumer và/hoặc Giảm nhịp Producer để khôi phục luồng",
        instruction:
          "Tăng concurrency của `consumer-pool` (ví dụ lên 6–8 worker) hoặc giảm RPS của producer (ví dụ xuống 60–100 RPS), sau đó đặt lại chỉ số và chờ 30+ request hoàn tất.",
        recommendedAction:
          "Nâng concurrency của `consumer-pool` lên 6+ (ở 160 RPS) hoặc hạ RPS xuống 60–80, đặt lại chỉ số và kiểm chứng độ sâu hàng đợi <= 8 cùng tỷ lệ lỗi <= 3%.",
        observationPrompt:
          "Một khi tổng năng lực xả vượt xa RPS đến, độ sâu `bounded-queue` giữ ở mức thấp (`<= 8`) với số lượt rơi gần bằng 0.",
      },
      "pc-step-3": {
        title: "Tiêm một đợt tăng độ trễ (Latency Spike) vào Consumer",
        instruction:
          "Bật công tắc Latency Spike trên `consumer-pool` (nâng thời gian xử lý trung bình từ 22 ms lên 55 ms) và quan sát tốc độ backpressure quay trở lại.",
        recommendedAction:
          "Bật Latency Spike, quan sát độ sâu hàng đợi vọt lên hướng 16, sau đó thêm consumer hoặc bóp giảm RPS của producer để phục hồi.",
        observationPrompt:
          "Consumer chậm đi 2.5 lần khiến thông lượng worker sụp đổ ngay lập tức, chứng minh vì sao hàng đợi có giới hạn cần cả khoảng dự phòng lẫn backpressure ngược lên thượng nguồn.",
      },
    },
    experiments: {
      "pc-exp-capacity-balance": {
        title: "Tìm điểm cân bằng chính xác giữa Producer và Consumer",
        hypothesis:
          "Ở 160 RPS khi không có latency spike, 2 consumer (~90 RPS) làm tràn `bounded-queue`, 4 consumer (~181 RPS) nằm sát ngưỡng cân bằng, còn 6+ consumer (~272 RPS) giữ độ sâu hàng đợi thấp hơn hẳn mức 8.",
        controlsToAdjust: [
          "RPS -> 160",
          "Consumer Pool Concurrency -> 2 vs. 4 vs. 6",
        ],
        expectedObservation:
          "Độ sâu hàng đợi giảm từ mức bão hòa `16` (2 consumer) xuống dao động thoáng qua nhỏ (4 consumer) và về gần bằng 0 `0–2` (6 consumer).",
        takeaway:
          "Vận hành ngay ở mức sử dụng consumer 100% vẫn tạo ra các đỉnh xếp hàng do biến thiên tự nhiên; hãy nhắm tới mức sử dụng ổn định <= 70–75%.",
      },
      "pc-exp-slow-consumer-spike": {
        title: "Lan truyền Backpressure khi Consumer chậm",
        hypothesis:
          "Bật latency spike cho consumer (55 ms/msg) cắt giảm năng lực mỗi worker từ ~45 RPS xuống ~18 RPS, khiến ngay cả 6 consumer (~109 RPS) cũng bị dồn ứ ở mức 160 RPS.",
        controlsToAdjust: [
          "Bật Latency Spike",
          "So sánh RPS -> 160 vs. 80 (điều tiết backpressure)",
        ],
        expectedObservation:
          "Giảm nhịp producer xuống 80 RPS (mô phỏng backpressure ngược lên thượng nguồn) giúp giải tỏa ngay độ sâu `bounded-queue` mà không cần đánh rơi thông điệp.",
        takeaway:
          "Khi consumer không thể mở rộng đủ nhanh trong sự cố suy giảm tầng dưới, việc giới hạn tốc độ / áp dụng backpressure lên thượng nguồn là bắt buộc để ổn định bộ đệm.",
      },
    },
    challenge: {
      title: "Ổn định độ sâu Bounded Queue dưới các Producer nhanh",
      prompt:
        "Loại bỏ tình trạng tràn hàng đợi có giới hạn! Tinh chỉnh kích thước `consumer-pool` và/hoặc RPS của producer để ít nhất 30 thông điệp hoàn tất với độ sâu hàng đợi tối đa <= 8 và tỷ lệ lỗi <= 3%.",
      hints: [
        "Ở mức mặc định 160 RPS với 2 consumer (`~22 ms` mỗi cái), tốc độ đến (~160/s) vượt quá năng lực xả (~90/s).",
        "Tăng Pool Sizing của `consumer-pool` (ví dụ 6+ worker) hoặc hạ RPS của producer (ví dụ 60–80 RPS), tắt Latency Spike nếu đang bật và đặt lại chỉ số.",
      ],
      successMessage:
        "Backpressure đã ổn định! Tốc độ đến của producer và năng lực xả của consumer đã cân bằng, giữ độ sâu `bounded-queue` <= 8.",
    },
    nodeExplanations: {
      "bounded-queue": {
        label: "Bounded Buffer (16)",
        role: "Bộ đệm vòng/FIFO dung lượng cố định (`maxQueueDepth = 16`, độ trễ truyền qua `3 ms`) kết nối các producer nhanh với nhóm consumer.",
        healthyBehavior:
          "Chỉ giữ lượng đệm thoáng qua nông (`0–8` phần tử) trong lúc consumer xả liên tục mà không từ chối producer.",
        failureMode:
          "Chạm ngưỡng sức chứa `16/16` bất cứ khi nào tốc độ xả của consumer tụt lại sau RPS của producer, ép hệ thống phải từ chối hoặc phát tín hiệu backpressure lên thượng nguồn.",
        tuningTip:
          "Định cỡ bộ đệm có giới hạn cho các đợt micro-burst ngắn chứ không phải cho sự cố sập hàng giờ; hãy để bộ đệm đầy phát tín hiệu giảm tải lên thượng nguồn từ sớm.",
      },
      "consumer-pool": {
        label: "Consumers",
        role: "Nhóm worker xả `bounded-queue` (độ trễ trung bình bình thường `22 ms`, tăng lên `55 ms` khi có Latency Spike) trước khi ghi vào `sink-db`.",
        healthyBehavior:
          "Duy trì tổng thông lượng cao hơn thoải mái so với RPS của producer để bộ đệm có giới hạn không bao giờ bão hòa.",
        failureMode:
          "Sự suy giảm tốc độ (GC pause, bóp CPU, phụ thuộc chậm) làm sụt giảm mạnh thông lượng và lập tức làm ứ đầy `bounded-queue`.",
        tuningTip:
          "Dùng giới hạn prefetch theo cơ chế kéo (ví dụ `basic.qos(prefetch)` trong AMQP hay `max.poll.records` trong Kafka) để các worker chậm không ôm giữ quá nhiều thông điệp.",
      },
      "sink-db": {
        label: "Storage Sink",
        role: "Đích lưu trữ bền vững đầu cuối (`8` slot, độ trễ ghi hằng số `6 ms`) nhận các bản ghi đã xả từ `consumer-pool`.",
        healthyBehavior:
          "Tiếp nhận các lượt ghi gom lô/điều tiết nhịp đều đặn từ consumer với mức xếp hàng tối thiểu.",
        failureMode:
          "Nếu thao tác ghi lưu trữ bị đứng lại trên production, backpressure sẽ gợn sóng ngược qua consumer về lại hàng đợi có giới hạn.",
        tuningTip:
          "Gom lô nhiều thông điệp đã xả vào một lệnh bulk insert duy nhất khi latency SLO cho phép để nhân bội thông lượng ghi của sink.",
      },
    },
    quiz: {
      "pc-q1": {
        conceptTag: "bounded-vs-unbounded",
        question:
          "Tại sao một hàng đợi producer–consumer trong bộ nhớ không giới hạn lại nguy hiểm trong các service production?",
        explanation:
          "Bộ đệm có giới hạn thất bại rõ ràng và dự đoán được (qua backpressure hoặc xả tải có kiểm soát), trong khi bộ đệm không giới hạn che giấu quá tải cho đến lúc sập toàn bộ do OOM.",
        options: {
          a: {
            text: "Nếu consumer bị treo hoặc tụt hậu sau producer, bộ nhớ sẽ tăng không giới hạn cho tới khi tiến trình JVM/Node/Go sập vì OOM, làm mất toàn bộ công việc đang đệm.",
          },
          b: {
            text: "Hàng đợi không giới hạn từ chối tiếp nhận nhiều hơn một kết nối producer.",
            whyWrong:
              "Giới hạn kết nối không liên quan đến giới hạn sức chứa của hàng đợi.",
          },
          c: {
            text: "Hàng đợi không giới hạn tự động loại bỏ mọi thông điệp mang số thứ tự lẻ.",
            whyWrong:
              "Hàng đợi không giới hạn giữ lại mọi thứ cho tới khi cạn kiệt bộ nhớ.",
          },
          d: {
            text: "Hàng đợi không giới hạn vô hiệu hóa bộ lập lịch CPU trên mọi nhân.",
            whyWrong:
              "Cạn kiệt bộ nhớ, chứ không phải vô hiệu hóa bộ lập lịch CPU, mới là mối nguy cốt lõi.",
          },
        },
      },
      "pc-q2": {
        conceptTag: "backpressure-definition",
        question:
          "*Backpressure* có nghĩa là gì trong một pipeline streaming producer–consumer?",
        explanation:
          "Backpressure lan truyền giới hạn năng lực lên thượng nguồn (ví dụ qua cơ chế chặn, token nhu cầu kiểu kéo `request(n)`, TCP zero-window hoặc HTTP 429) để giữ bộ đệm nằm trong giới hạn.",
        options: {
          a: {
            text: "Consumer tầng dưới hoặc bộ đệm có giới hạn đã đầy phát tín hiệu cho producer tầng trên chậm lại, tạm dừng phát hoặc xả bớt công việc dư thừa thay vì để tràn.",
          },
          b: {
            text: "Consumer đẩy ngược các dòng dữ liệu đã xử lý trong database vào bộ nhớ đệm trình duyệt của client.",
            whyWrong:
              "Backpressure là tín hiệu điều tiết luồng, không phải cơ chế lưu trữ dữ liệu ngược chiều.",
          },
          c: {
            text: "Producer tăng gấp đôi tốc độ gửi mỗi khi độ sâu hàng đợi tăng lên.",
            whyWrong:
              "Tăng gấp đôi tốc độ gửi làm tắc nghẽn nặng hơn; backpressure làm chậm hoặc giới hạn lượng phát ở thượng nguồn.",
          },
          d: {
            text: "Xóa các bảng database cũ bất cứ khi nào RAM chạm mức 50%.",
            whyWrong:
              "Xóa dữ liệu bền vững không liên quan đến điều tiết luồng pipeline.",
          },
        },
      },
      "pc-q3": {
        conceptTag: "throughput-math",
        question:
          "Giả sử 4 consumer mỗi cái mất trung bình 50 ms để xử lý một thông điệp. Tốc độ producer ổn định tối đa mà nhóm consumer này có thể gánh mà không làm tràn `bounded-queue` là bao nhiêu?",
        explanation:
          "Mỗi worker hoàn tất `1 / 0.050 = 20 msg/s`, vậy 4 worker đạt tối đa lý thuyết `80 msg/s`; biến thiên thực tế đòi hỏi tải ổn định phải nằm dưới ngưỡng `80 msg/s` một cách an toàn.",
        options: {
          a: {
            text: "80 thông điệp/giây (`4 / 0.050s`), dù triển khai thực tế thường nhắm tới ~60–65 msg/s để hấp thụ dao động nhịp đến.",
          },
          b: {
            text: "200 thông điệp/giây (`4 * 50`).",
            whyWrong:
              "Thông lượng tính bằng `concurrency / serviceTimeSec`, không phải `concurrency * serviceTimeMs`.",
          },
          c: {
            text: "20 thông điệp/giây (`1 / 0.050s`).",
            whyWrong:
              "20 msg/s là tốc độ của một consumer đơn lẻ, bỏ qua 4 worker chạy song song.",
          },
          d: {
            text: "Vô hạn thông điệp/giây vì hàng đợi hấp thụ mọi tải vĩnh viễn.",
            whyWrong:
              "Hàng đợi có giới hạn sẽ tràn bất cứ khi nào tốc độ đến kéo dài vượt quá tốc độ xả.",
          },
        },
      },
      "pc-q4": {
        conceptTag: "prefetch-qos",
        question:
          "Trong RabbitMQ/AMQP hoặc các hàng đợi dạng đẩy (push-based) tương tự, tại sao consumer nên cấu hình số lượng prefetch có giới hạn (ví dụ `prefetch = 10`) thay vì prefetch không giới hạn?",
        explanation:
          "Prefetch có giới hạn đóng vai trò hạn mức kéo (pull credit) cho từng consumer: broker tạm ngừng đẩy tới một worker khi nó đang giữ `N` thông điệp chưa ack, định tuyến việc mới cho các worker rảnh.",
        options: {
          a: {
            text: "Prefetch không giới hạn sẽ đổ toàn bộ hàng đợi vào RAM cục bộ của một consumer đọc nhanh, làm đói các worker đang rảnh và gây lệch lag hoặc OOM.",
          },
          b: {
            text: "Đặt `prefetch = 10` sẽ tự động mã hóa thông điệp bằng AES-256.",
            whyWrong:
              "Prefetch kiểm soát kích thước bộ đệm đang xử lý chưa xác nhận, không liên quan đến mã hóa.",
          },
          c: {
            text: "Prefetch biến một hàng đợi có giới hạn thành một topic phát tán Pub/Sub.",
            whyWrong:
              "Prefetch chi phối cửa sổ/hạn mức trên mỗi consumer của một hàng đợi.",
          },
          d: {
            text: "Prefetch không giới hạn ngăn producer mở các socket TCP.",
            whyWrong:
              "Prefetch ảnh hưởng đến việc giao nhận từ broker tới consumer, không ảnh hưởng kết nối TCP của producer.",
          },
        },
      },
      "pc-q5": {
        conceptTag: "overload-policy",
        question:
          "Nếu một producer thu thập metrics thời gian thực không thể bị chặn (ví dụ bộ thu thập telemetry nội bộ tiến trình) và đụng phải một hàng đợi có giới hạn đã đầy, đánh đổi nào là chuẩn mực?",
        explanation:
          "Khi việc chặn thượng nguồn gây hại cho các đường dẫn độ trễ trọng yếu, hàng đợi có giới hạn kết hợp với xả tải tường minh (drop-oldest để giữ trạng thái mới nhất, drop-newest để từ chối rẻ nhất) kèm cảnh báo tỷ lệ rơi.",
        options: {
          a: {
            text: "Chủ động bỏ bớt các metric mới nhất hoặc cũ nhất đang đệm và tăng bộ đếm `dropped_events` thay vì chặn các thread xử lý request hay làm OOM ứng dụng.",
          },
          b: {
            text: "Chặn vô thời hạn toàn bộ HTTP thread checkout của người dùng để chờ telemetry.",
            whyWrong:
              "Telemetry không trọng yếu tuyệt đối không bao giờ được làm treo các thread xử lý request người dùng.",
          },
          c: {
            text: "Tắt giới hạn hàng đợi để RAM phình to cho tới khi nhân hệ điều hành giết ứng dụng.",
            whyWrong:
              "Làm sập toàn bộ service chỉ vì tràn telemetry tệ hại hơn nhiều so với việc xả bớt telemetry.",
          },
          d: {
            text: "Gửi các payload telemetry qua các truy vấn DNS TXT.",
            whyWrong:
              "DNS không phải là kênh thu thập dữ liệu telemetry hàng loạt.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Reactive Streams / Akka Streams / Project Reactor",
        scenario:
          "Các pipeline sự kiện JVM thông lượng cao kết nối trình đọc database, bộ biến đổi dữ liệu và các network sink.",
        whyItFits:
          "Consumer gửi các tín hiệu nhu cầu `request(n)` tường minh ngược lên thượng nguồn để producer không bao giờ phát nhanh hơn khả năng tuần tự hóa của sink tầng dưới.",
      },
      {
        system: "Go Buffered Channels (`make(chan Job, 64)`) & Worker Pools",
        scenario:
          "Các API handler đẩy job nền vào một channel có giới hạn được xả bởi `N` goroutine.",
        whyItFits:
          "Câu lệnh `select` kèm timeout hoặc nhánh `default:` rơi ngay với mã 429 thực thi backpressure sắc nét thay vì tạo ra vô hạn goroutine.",
      },
    ],
    tradeOffs: {
      pros: [
        "Bảo vệ bộ nhớ và độ trễ tầng dưới bằng cách làm lộ tình trạng quá tải ngay lập tức thay vì âm thầm tích tụ tồn đọng hàng gigabyte.",
        "Biến sự lệch pha thông lượng thành các chỉ số đo lường được thông qua độ bão hòa hàng đợi và bộ đếm từ chối.",
      ],
      cons: [
        "Đòi hỏi phải lựa chọn chính sách quá tải (chặn thượng nguồn, trả 429/retry-after hoặc bỏ thông điệp) khi bộ đệm đầy.",
        "Hàng đợi có giới hạn chặt chẽ chỉ hấp thụ được các đợt tăng tải nhỏ trước khi kích hoạt backpressure.",
      ],
      useWhen:
        "Các producer nhanh cấp dữ liệu cho các consumer có tốc độ biến thiên và bạn cần mức tiêu thụ bộ nhớ dự đoán được cùng hành vi xử lý quá tải tường minh.",
      avoidWhen:
        "Bạn thực sự cần đệm đĩa bền vững nhiều giờ cho các consumer ngoại tuyến (hãy dùng log phân mảnh lưu đĩa hoặc broker bền vững thay vì bộ đệm nhỏ trong RAM).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES giới hạn `bounded-queue` ở `maxQueueDepth = 16` và đánh rơi các lượt đến mới một cách gọn gàng khi đầy mà không mô hình hóa tình trạng nghẽn backpressure trên socket TCP.",
        "Công tắc Consumer Latency Spike chuyển dịch cố định thời gian worker trung bình từ `22 ms` lên `55 ms` để minh họa sự sụp đổ năng lực.",
      ],
      limitations: [
        "Không mô phỏng các broker tràn ra đĩa (như Kafka hay RabbitMQ lazy queue) vốn lưu được hàng gigabyte trên NVMe trước khi từ chối producer.",
        "Không mô hình hóa độ trễ auto-scaling động khi khởi tạo thêm các container consumer.",
      ],
      disclaimer:
        "Mô hình DES giáo dục về hàng đợi có giới hạn; các hệ thống thực tế kết hợp bộ đệm có giới hạn trong RAM với điều tiết luồng kiểu kéo (`request(n)` / `prefetch`) và log bền vững trên đĩa.",
    },
    references: {
      "ref-reactive-streams-spec": {
        title:
          "Đặc tả Reactive Streams (Xử lý luồng bất đồng bộ với Non-Blocking Backpressure)",
        note: "Định nghĩa cơ chế báo hiệu nhu cầu kiểu kéo chuẩn hóa (`Subscription.request(n)`) giữa producer và consumer.",
      },
      "ref-ferd-backpressure": {
        title: "Hàng đợi không giải quyết quá tải — Backpressure và Load Shedding",
        note: "Giải thích lý do hàng đợi không giới hạn làm trầm trọng thêm dây chuyền độ trễ và cách bộ đệm có giới hạn mang lại sự ổn định.",
      },
    },
  },

  // =========================================================================
  // 35. Publish–Subscribe (Pub/Sub)
  // =========================================================================
  "t5-35-publish-subscribe": {
    title: "Publish–Subscribe (Pub/Sub)",
    subtitle:
      "Hàng đợi cạnh tranh Point-to-Point vs. phát tán sự kiện đa nhóm (multi-group fan-out)",
    summary:
      "Đối chiếu một hàng đợi consumer cạnh tranh dùng chung duy nhất với cơ chế Pub/Sub fan-out theo topic, nơi các nhóm thuê bao Billing, Inventory và Analytics đều nhận được mọi sự kiện một cách độc lập với offset tách biệt.",
    learningObjectives: [
      "Phân biệt hàng đợi consumer cạnh tranh point-to-point (tổng cộng 1 lượt giao cho mỗi thông điệp) với Pub/Sub fan-out (`G` lượt giao qua `G` nhóm thuê bao).",
      "Giải thích vì sao việc bổ sung consumer tầng dưới mới trong Pub/Sub không đòi hỏi bất kỳ thay đổi mã nguồn nào ở service phát tin.",
      "Xác định cách các offset độc lập theo từng nhóm cho phép một nhóm thuê bao (ví dụ Analytics) phát lại (replay) các sự kiện lịch sử mà không làm xáo trộn Billing hay Inventory.",
    ],
    theorySections: {
      "pubsub-competing-vs-fanout": {
        heading: "Consumer cạnh tranh vs. Các nhóm thuê bao độc lập",
        summary:
          "Một hàng đợi công việc đơn lẻ chia nhỏ thông điệp cho các worker để mỗi job chỉ chạy một lần; Pub/Sub phát tán mọi sự kiện tới tất cả các nhóm đã đăng ký.",
        body: "Khi nhiều worker cùng poll từ một hàng đợi dùng chung (`order-tasks-q`), chúng đóng vai trò **consumer cạnh tranh (competing consumers)**: thông điệp #1 vào Worker 1, thông điệp #2 vào Worker 2. Mô hình đó mở rộng thông lượng cho *một* tác vụ logic, nhưng thất bại nếu cả Billing, Inventory và Analytics đều cần phản ứng trước mỗi sự kiện `OrderPlaced`—vì nhóm nào poll nhanh hơn sẽ lấy mất thông điệp của các nhóm còn lại. Trong **Publish–Subscribe (Pub/Sub)**, publisher phát sự kiện một lần lên một topic logic, và broker phát tán (fan out) một bản sao độc lập (hoặc con trỏ đọc độc lập) tới mọi nhóm thuê bao đã đăng ký (`fanoutAmplification = G`). Bên trong mỗi nhóm, nhiều worker vẫn có thể cạnh tranh với nhau để song song hóa tải công việc của riêng nhóm đó.",
        keyPoints: [
          "Hàng đợi point-to-point: `N` thông điệp được publish -> tổng `N` lượt giao chia sẻ giữa các worker trong 1 nhóm.",
          "Pub/Sub với `G` nhóm thuê bao: `N` thông điệp được publish -> tổng `N * G` lượt giao (`N` lượt cho mỗi nhóm).",
          "Các lệnh ('ChargeCard') thường hợp với hàng đợi point-to-point; các sự kiện miền ('OrderPlaced') hợp với Pub/Sub topic.",
        ],
      },
      "pubsub-loose-coupling-replay": {
        heading: "Tính ẩn danh của Publisher và Offset độc lập theo nhóm",
        summary:
          "Publisher chỉ biết hợp đồng của topic, trong khi các nhóm thuê bao tự quản lý nhịp tiêu thụ và con trỏ replay của riêng mình.",
        body: "Với REST đồng bộ hoặc tự fan-out point-to-point trực tiếp, service Checkout sẽ phải gọi tường minh `billing.post()`, `inventory.post()` và `analytics.post()`—tạo ra sự gắn kết triển khai chặt chẽ và rắc rối khi lỗi cục bộ mỗi khi có đội ngũ mới tham gia. Với Pub/Sub, Checkout chỉ publish `OrderPlaced` một lần lên topic và hoàn toàn không biết ai đang lắng nghe. Hơn nữa, vì mỗi nhóm thuê bao theo dõi offset/hàng đợi đăng ký riêng độc lập, Analytics có thể tạm dừng bảo trì hoặc replay lại từ offset 0 để bù dữ liệu cho dashboard mới mà không kích hoạt tính tiền lại bên Billing.",
        keyPoints: [
          "Đưa thêm một nhóm thuê bao Fraud-Detection mới vào hệ thống không cần sửa bất kỳ dòng code nào ở producer.",
          "Mỗi nhóm giữ offset/con trỏ riêng, cô lập các thuê bao chậm (batch job Analytics) khỏi các thuê bao khẩn cấp (giữ chỗ Inventory).",
          "Lưu ý hệ số khuếch đại fan-out: 10,000 sự kiện/giây đi qua 10 nhóm sẽ tạo ra 100,000 lượt giao xuống tầng dưới mỗi giây.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "So sánh Competing Queue",
        "Bật Pub/Sub Fan-Out",
        "Giao tới mọi nhóm",
      ],
      challengeTargetSummary:
        "Chuyển sang Pub/Sub Fan-Out với 3 nhóm thuê bao và giao một lô thông điệp",
    },
    guidedSteps: {
      "pubsub-step-1": {
        title: "Giao một lô trong chế độ Competing Queue",
        instruction:
          "Giữ Topology Mode ở `Competing Queue (1 Group)` và bấm `Publish & Deliver Batch`.",
        recommendedAction:
          "Bấm Publish & Deliver Batch một lần với 4 thông điệp và kiểm tra Deliveries / Batch cùng Fan-Out Amplification.",
        observationPrompt:
          "Chỉ có tổng cộng 4 lượt giao xảy ra (khuếch đại 1x) trên 3 worker dùng chung—các service tầng dưới khác bỏ lỡ hoàn toàn sự kiện.",
      },
      "pubsub-step-2": {
        title: "Chuyển Topology Mode sang Pub/Sub Fan-Out",
        instruction:
          "Bấm `Pub/Sub Fan-Out (3 Groups)` để đăng ký Billing, Inventory và Analytics làm các nhóm thuê bao độc lập.",
        recommendedAction:
          "Chọn Pub/Sub Fan-Out (3 Groups) và ghi nhận sự thay đổi ở Total Consumers và Fan-Out Amplification (3x).",
        observationPrompt:
          "Mỗi nhóm trong 3 nhóm giờ đây duy trì bộ đếm offset độc lập riêng và 2 worker cạnh tranh nội bộ.",
      },
      "pubsub-step-3": {
        title: "Publish một lô và thử nghiệm Replay theo từng nhóm",
        instruction:
          "Bấm `Publish & Deliver Batch` ở chế độ Pub/Sub, sau đó thử `Replay from Offset 0` trên một nhóm (ví dụ Analytics).",
        recommendedAction:
          "Giao lô tin (ví dụ 4 msg -> tổng 12 lượt giao) và đặt lại offset của Analytics về 0 để kiểm chứng tính cô lập giữa các nhóm.",
        observationPrompt:
          "Cả 3 nhóm đều nhận được mọi thông điệp (khuếch đại `3x`), và việc đặt lại offset của Analytics hoàn toàn không đụng chạm tới offset của Billing và Inventory.",
      },
    },
    experiments: {
      "pubsub-exp-amplification": {
        title: "Đo lường hệ số khuếch đại giao tin Fan-Out",
        hypothesis:
          "Publish một lô 12 thông điệp tạo ra 12 lượt giao ở chế độ Competing Queue (`1x`) so với tổng 36 lượt giao ở chế độ Pub/Sub Fan-Out (`3x`) qua Billing, Inventory và Analytics.",
        controlsToAdjust: [
          "Producer Batch -> 12 msgs",
          "Chuyển đổi Competing Queue vs. Pub/Sub Fan-Out -> Publish & Deliver Batch",
        ],
        expectedObservation:
          "Deliveries / Batch nhảy từ `12` lên `36`, minh họa tổng lượng công việc mạng/tính toán bằng `G * batchSize`.",
        takeaway:
          "Pub/Sub mở rộng tính tự chủ của thuê bao rất gọn gàng, nhưng hoạch định năng lực phải tính đến `fanoutFactor * publishRate` trên toàn broker.",
      },
      "pubsub-exp-replay-isolation": {
        title: "Cô lập Replay Offset độc lập theo nhóm",
        hypothesis:
          "Bấm `Replay from Offset 0` trên Analytics chỉ đặt lại con trỏ của riêng Analytics trong khi Billing và Inventory giữ nguyên offset đã commit.",
        controlsToAdjust: [
          "Pub/Sub Fan-Out -> Publish & Deliver Batch",
          "Bấm Replay from Offset 0 trên nhóm Analytics",
        ],
        expectedObservation:
          "Offset của Analytics quay về `0` trong khi Billing và Inventory vẫn ở `4` (hoặc `8`/`12`), chứng minh tiến trình trạng thái được tách rời.",
        takeaway:
          "Cô lập offset theo từng nhóm cho phép các pipeline analytics/ML xử lý lại các luồng lịch sử an toàn mà không chạy lại các tác vụ phụ tính tiền.",
      },
    },
    challenge: {
      title: "Kích hoạt giao nhận Pub/Sub Fan-Out 3 nhóm",
      prompt:
        "Chuyển từ một hàng đợi cạnh tranh đơn lẻ sang Pub/Sub Fan-Out qua Billing, Inventory và Analytics, sau đó publish và giao một lô tin để cả 3 nhóm độc lập cùng tăng offset của mình.",
      hints: [
        "Bấm `Pub/Sub Fan-Out (3 Groups)` trong mục Topology Mode.",
        "Bấm `Publish & Deliver Batch` để giao lô thông điệp ở mức khuếch đại fan-out 3x.",
      ],
      successMessage:
        "Đã kiểm chứng Pub/Sub fan-out! Billing, Inventory và Analytics mỗi nhóm đều nhận đủ cả lô với offset độc lập theo từng nhóm.",
    },
    nodeExplanations: {
      "topic-fanout-broker": {
        label: "Topic Fan-Out Broker",
        role: "Tiếp nhận các sự kiện được publish một lần từ producer và sao chép/cung cấp độc lập từng sự kiện tới mọi nhóm thuê bao đã đăng ký.",
        healthyBehavior:
          "Giao mọi sự kiện tới toàn bộ `G` nhóm thuê bao (`G * batchSize` lượt giao) mà không đòi hỏi publisher phải biết danh tính của thuê bao.",
        failureMode:
          "Lưu trữ của broker hoặc mạng đầu ra bị bão hòa nếu hàng chục nhóm thuê bao cùng gắn vào các topic lưu lượng khổng lồ mà không lọc.",
        tuningTip:
          "Sử dụng lọc topic (ví dụ SNS filter policy hoặc phân mảnh Kafka topic theo miền) để các nhóm chỉ đánh thức khi có sự kiện liên quan.",
      },
      "subscriber-group-cursor": {
        label: "Nhóm thuê bao & Offset",
        role: "Đại diện cho một service tầng dưới độc lập (Billing, Inventory, Analytics) có con trỏ offset riêng và các worker cạnh tranh nội bộ.",
        healthyBehavior:
          "Xử lý mọi sự kiện một lần trong nội bộ nhóm đồng thời mở rộng độ song song của worker nội bộ độc lập với các nhóm khác.",
        failureMode:
          "Nếu một nhóm tụt hậu quá xa giới hạn lưu giữ (ở log broker) hoặc tràn hàng đợi riêng của nhóm (ở push broker), các sự kiện cũ chưa tiêu thụ có thể hết hạn.",
        tuningTip:
          "Giám sát độ trễ (lag) riêng cho từng nhóm thuê bao để một consumer analytics bị nghẽn phát cảnh báo mà không chặn các luồng billing trọng yếu.",
      },
    },
    quiz: {
      "pubsub-q1": {
        conceptTag: "competing-vs-pubsub",
        question:
          "Ba service—Billing, Inventory và Analytics—đều đăng ký theo dõi `order-events`. Trong một hàng đợi consumer cạnh tranh dùng chung duy nhất (không có Pub/Sub), điều gì bị sai lệch?",
        explanation:
          "Hàng đợi cạnh tranh point-to-point dùng để chia sẻ tải cho một công việc logic; Pub/Sub là bắt buộc bất cứ khi nào nhiều miền độc lập đều cần mọi sự kiện.",
        options: {
          a: {
            text: "Mỗi thông điệp chỉ được giao cho DUY NHẤT MỘT worker trong ba service đó, vì vậy Billing có thể thấy đơn #1 trong khi Analytics không bao giờ nhận được nó.",
          },
          b: {
            text: "Mỗi thông điệp tự động được giao 9 lần cho mọi service.",
            whyWrong:
              "Consumer cạnh tranh chia thông điệp theo kiểu 1-trong-N chứ không phát tán rộng rãi.",
          },
          c: {
            text: "Producer phải chuyển từ JSON sang các SQL stored procedure.",
            whyWrong:
              "Định dạng tuần tự hóa không giải quyết ngữ nghĩa point-to-point vs. phát tán.",
          },
          d: {
            text: "Hàng đợi cạnh tranh từ chối thông điệp bất cứ khi nào có nhiều hơn 1 thuê bao.",
            whyWrong:
              "Nhiều consumer chỉ đơn giản là cạnh tranh lấy các thông điệp khác nhau từ cùng một luồng.",
          },
        },
      },
      "pubsub-q2": {
        conceptTag: "fanout-amplification",
        question:
          "Một topic nhận 5,000 sự kiện/giây và có 4 nhóm thuê bao độc lập, mỗi nhóm chạy 3 worker cạnh tranh. Tổng cộng có bao nhiêu lượt giao sự kiện mỗi giây rời khỏi broker?",
        explanation:
          "Pub/Sub phát tán qua các nhóm (`4 * 5,000 = 20,000`), trong khi các consumer bên trong mỗi nhóm chia nhau luồng 5,000/s của riêng nhóm đó (~1,667/s mỗi worker).",
        options: {
          a: {
            text: "20,000 lượt giao/giây (5,000 sự kiện/giây x 4 nhóm; 3 worker trong mỗi nhóm chia nhau luồng 5,000/giây của nhóm đó).",
          },
          b: {
            text: "60,000 lượt giao/giây (5,000 x 4 x 3).",
            whyWrong:
              "Các worker *bên trong* cùng một nhóm thuê bao cạnh tranh với nhau chứ không nhân bản giữa chúng.",
          },
          c: {
            text: "Tổng cộng 5,000 lượt giao/giây trên cả 4 nhóm.",
            whyWrong:
              "Tổng 5,000 là hành vi của hàng đợi point-to-point, không phải Pub/Sub fan-out 4 nhóm.",
          },
          d: {
            text: "1,250 lượt giao/giây cho mỗi nhóm.",
            whyWrong:
              "Mỗi nhóm nhận toàn bộ luồng 5,000 sự kiện/giây chứ không phải 1/4 luồng.",
          },
        },
      },
      "pubsub-q3": {
        conceptTag: "publisher-decoupling",
        question:
          "Đội ngũ sản phẩm của bạn thêm một service `FraudScoring` hoàn toàn mới cần nhận mọi sự kiện `OrderPlaced`. Khi đã có sẵn Pub/Sub, điều gì thay đổi trong producer `Checkout`?",
        explanation:
          "Pub/Sub tách rời producer khỏi topology của thuê bao, cho phép các consumer mới đăng ký nhận sự kiện miền mà không cần đụng tới các service thượng nguồn.",
        options: {
          a: {
            text: "Không có gì trong `Checkout` thay đổi—`FraudScoring` chỉ cần đăng ký một nhóm thuê bao/hàng đợi mới gắn với topic `OrderPlaced`.",
          },
          b: {
            text: "`Checkout` phải thêm một lời gọi HTTP đồng bộ tới `FraudScoring` sau khi publish.",
            whyWrong:
              "Thêm lời gọi đồng bộ sẽ phá hỏng khả năng tách rời của Pub/Sub.",
          },
          c: {
            text: "`Checkout` phải tự nhân bản thủ công mọi thông điệp vào một producer topic thứ hai.",
            whyWrong:
              "Broker tự động xử lý việc fan-out qua các nhóm thuê bao.",
          },
          d: {
            text: "Billing và Inventory phải tạm dừng hoạt động để FraudScoring có thể tham gia.",
            whyWrong:
              "Các nhóm thuê bao tham gia và tiêu thụ độc lập mà không làm gián đoạn các nhóm hiện có.",
          },
        },
      },
      "pubsub-q4": {
        conceptTag: "sns-sqs-pattern",
        question:
          "Tại sao các kiến trúc cloud thường kết hợp một Pub/Sub topic (như AWS SNS) với các hàng đợi bền vững riêng theo từng service (như AWS SQS) thay vì đẩy trực tiếp tới các HTTP endpoint?",
        explanation:
          "Mẫu Topic -> Queue -> Worker ('fan-out to queues') kết hợp khả năng phát tán của Pub/Sub với việc san bằng tải và cô lập lỗi riêng theo từng service.",
        options: {
          a: {
            text: "Topic đảm nhiệm fan-out 1-tới-N trong khi mỗi hàng đợi riêng của service tự đệm tải đột biến độc lập, cô lập retry/DLQ và hỗ trợ các worker cạnh tranh.",
          },
          b: {
            text: "Các HTTP endpoint không thể phân tích payload JSON.",
            whyWrong:
              "HTTP endpoint phân tích JSON bình thường; vấn đề ở đây là khả năng đệm, retry và backpressure.",
          },
          c: {
            text: "Đặt các hàng đợi sau topic sẽ triệt tiêu fan-out để chỉ 1 service nhận mỗi sự kiện.",
            whyWrong:
              "Mỗi hàng đợi đã đăng ký vẫn nhận một bản sao riêng của mọi sự kiện được publish.",
          },
          d: {
            text: "Nó loại bỏ nhu cầu kết nối mạng giữa các service.",
            whyWrong:
              "Các service vẫn giao tiếp qua mạng thông qua broker.",
          },
        },
      },
      "pubsub-q5": {
        conceptTag: "replay-isolation",
        question:
          "Analytics muốn đọc lại các sự kiện ngày hôm qua từ offset 0 để sửa một bảng tổng hợp bị lỗi. Điều gì ngăn việc phát lại này trừ tiền hai lần của khách hàng bên Billing?",
        explanation:
          "Cô lập offset theo từng nhóm đảm bảo việc tua lại hoặc tạm dừng của một nhóm thuê bao không gây ra bất kỳ ảnh hưởng nào lên tiến trình đã commit của các nhóm anh em.",
        options: {
          a: {
            text: "Analytics duy trì offset/subscription nhóm consumer độc lập của riêng mình, nên việc đặt lại Analytics không hề tua ngược offset của Billing.",
          },
          b: {
            text: "Analytics tự động xóa hàng đợi của Billing trước khi phát lại.",
            whyWrong:
              "Xóa hàng đợi của Billing sẽ làm mất đơn hàng thật chứ không bảo vệ chúng.",
          },
          c: {
            text: "Pub/Sub topic tự động xóa bỏ mọi trường tài chính khỏi các thông điệp đã lưu.",
            whyWrong:
              "Broker giao nguyên vẹn payload sự kiện tới các nhóm được cấp quyền.",
          },
          d: {
            text: "Producer thực thi lại thao tác trừ thẻ tín dụng khách hàng bất cứ khi nào có nhóm đặt lại offset.",
            whyWrong:
              "Việc đặt lại offset consumer mang tính cục bộ trong nhóm consumer và không bao giờ gọi lại producer.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "AWS SNS -> Nhiều hàng đợi SQS (Event Fan-Out)",
        scenario:
          "Một sự kiện miền `OrderCreated` phát tán tới các hàng đợi SQS độc lập thuộc sở hữu của Fulfillment, Email Notifications và Data Warehouse ETL.",
        whyItFits:
          "Kết hợp phát tán topic không ràng buộc với khả năng đệm riêng theo từng service, DLQ và các consumer cạnh tranh tự mở rộng.",
      },
      {
        system: "Google Cloud Pub/Sub Multi-Subscription Topics",
        scenario:
          "Các luồng telemetry IoT publish vào một topic được tiêu thụ đồng thời bởi bộ phát hiện bất thường thời gian thực và pipeline lưu trữ lạnh BigQuery.",
        whyItFits:
          "Các subscription tách biệt duy trì tồn đọng ack độc lập để độ trễ lưu trữ không bao giờ làm kẹt cảnh báo thời gian thực.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tách rời hoàn toàn publisher khỏi consumer tầng dưới, giúp việc gắn thêm service mới về sau trở nên đơn giản.",
        "Cô lập nhịp tiêu thụ, retry và khả năng replay offset giữa các nhóm thuê bao độc lập.",
      ],
      cons: [
        "Khuếch đại fan-out nhân bội băng thông ra của broker và tài nguyên tính toán tầng dưới (`G * publishRate`).",
        "Các luồng hướng sự kiện phân tán khó truy vết và gỡ lỗi đầu-cuối hơn so với ngăn xếp lời gọi đồng bộ đơn lẻ.",
      ],
      useWhen:
        "Nhiều bounded context hoặc service độc lập cần phản ứng với cùng một sự kiện miền theo nhịp độ riêng của chúng.",
      avoidWhen:
        "Chính xác một nhóm worker cần xử lý mỗi lệnh đúng một lần (hãy dùng hàng đợi consumer cạnh tranh thay thế).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Bộ tính toán Pub/Sub giáo dục mô hình hóa các nhóm đối xứng (3 nhóm x 2 consumer trong chế độ fan-out vs. 1 nhóm x 3 consumer trong chế độ cạnh tranh).",
        "Giả định giao nhận trong bộ nhớ không mất mát và cập nhật offset tức thì theo từng lô đã giao.",
      ],
      limitations: [
        "Không mô phỏng hết hạn lưu giữ thông điệp theo nhóm, backoff đẩy qua HTTP webhook hay nhân bản topic đa vùng.",
        "Các broker thực tế (nhóm consumer Kafka vs. SNS+SQS vs. Redis Pub/Sub) khác biệt lớn ở việc thuê bao ngoại tuyến có giữ lại được thông điệp bị lỡ hay không.",
      ],
      disclaimer:
        "Mô hình giáo dục đối chiếu hàng đợi cạnh tranh vs. Pub/Sub fan-out; hãy kiểm tra xem broker thực tế cung cấp lưu trữ bền vững theo từng subscription (Kafka/SQS) hay phát tán bộ nhớ kiểu fire-and-forget (Redis Pub/Sub).",
    },
    references: {
      "ref-eip-pubsub": {
        title: "Enterprise Integration Patterns — Kênh Publish-Subscribe",
        note: "Định nghĩa sự phân biệt chuẩn mực giữa Kênh Publish-Subscribe và Kênh Point-to-Point.",
      },
      "ref-aws-sns-fanout": {
        title: "Các kịch bản Fanout của Amazon SNS tới các hàng đợi Amazon SQS",
        note: "Kiến trúc tham chiếu chuẩn công nghiệp ghép cặp các Pub/Sub topic với các hàng đợi bền vững theo từng service.",
      },
    },
  },

  // =========================================================================
  // 36. RabbitMQ Routing & Exchanges
  // =========================================================================
  "t5-36-rabbitmq-routing": {
    title: "Định tuyến & Exchange trong RabbitMQ",
    subtitle:
      "Quy tắc khớp exchange kiểu Direct, Fanout, Topic (* và #) và Headers",
    summary:
      "Khám phá cách các exchange kiểu AMQP tách rời publisher khỏi tên hàng đợi bằng cách đối chiếu routing key và headers với các queue binding qua các chế độ Direct, Fanout, Topic và Headers.",
    learningObjectives: [
      "Giải thích lý do producer AMQP publish tới một *exchange* kèm routing key hoặc headers thay vì ghi trực tiếp vào tên hàng đợi.",
      "Phân biệt định tuyến khớp chính xác Direct, phát tán Fanout (bỏ qua routing key), khớp ký tự đại diện phân tách bằng dấu chấm Topic (`*` vs. `#`) và khớp theo Headers.",
      "Dự đoán hành vi thông điệp không định tuyến được (unroutable) khi không có queue binding nào khớp với routing key đi vào.",
    ],
    theorySections: {
      "rmq-exchange-indirection": {
        heading: "Tầng gián tiếp Exchange và Quy tắc Binding",
        summary:
          "Exchange kiểm tra siêu dữ liệu định tuyến của thông điệp và sao chép các thông điệp khớp vào không, một hoặc nhiều hàng đợi được ràng buộc.",
        body: "Trong các broker kiểu AMQP (như RabbitMQ), producer không bao giờ publish trực tiếp tới một hàng đợi đích; thay vào đó, chúng publish tới một **exchange** cùng với `routingKey` (như `order.eu.created`) hoặc siêu dữ liệu `headers`. Các hàng đợi gắn vào exchange thông qua **bindings**. Exchange **Direct** chỉ giao tới các hàng đợi có `bindingKey` khớp từng byte với `routingKey`. Exchange **Fanout** bỏ qua hoàn toàn `routingKey` và phát tán bản sao tới mọi hàng đợi đã gắn kết. Exchange **Headers** bỏ qua chuỗi routing key và đánh giá các thuộc tính khóa-giá trị (`x-match: all` vs. `any`).",
        keyPoints: [
          "Nếu không có binding nào khớp với thông điệp (ví dụ Direct exchange với `order.eu.created` khi các binding là `order.eu.*` và `order.#`), thông điệp trở thành *unroutable* và bị đánh rơi trừ khi cấu hình Alternate Exchange hoặc cờ `mandatory`.",
          "Fanout mang lại tốc độ định tuyến phát tán thuần nhanh nhất vì nó bỏ qua việc phân tích chuỗi routing key.",
          "Direct exchange cho phép nhiều hàng đợi dùng chung đúng một binding key để thực hiện multicast chọn lọc.",
        ],
      },
      "rmq-topic-wildcards": {
        heading: "Topic Exchange: Token phân tách bởi dấu chấm với `*` và `#`",
        summary:
          "Topic exchange khớp các từ định tuyến phân tách bằng dấu chấm sử dụng `*` cho chính xác một từ và `#` cho không hoặc nhiều từ.",
        body: "Exchange **Topic** biến các routing key phân cấp bằng dấu chấm (`<domain>.<region>.<event>`, ví dụ `order.eu.created`) thành Pub/Sub chọn lọc linh hoạt. Ký tự đại diện `*` khớp **chính xác một từ** nằm giữa các dấu chấm, trong khi `#` khớp **không hoặc nhiều từ**. Chẳng hạn, `order.eu.created` khớp cả `eu-orders-q` (ràng buộc bởi `order.eu.*`) lẫn `all-orders-q` (ràng buộc bởi `order.#`), trong khi `us-paid-q` (`order.us.paid`) và `*.failed` bỏ qua nó. Ngược lại, `payment.failed` khớp `*.failed`, còn `order.eu.failed` sẽ khớp `order.eu.*`, `order.#` và KHÔNG khớp `*.failed` vì `*.failed` đòi hỏi đúng hai từ.",
        keyPoints: [
          "`*` (dấu sao) thay thế cho chính xác 1 từ phân tách bởi dấu chấm; `order.eu.*` khớp `order.eu.created` nhưng KHÔNG khớp `order.eu` hay `order.eu.v2.created`.",
          "`#` (dấu thăng) thay thế cho 0 hoặc nhiều từ; `order.#` khớp cả `order`, `order.eu` và `order.eu.created`.",
          "Routing key trong AMQP giới hạn ở 255 byte các từ phân tách bằng dấu chấm để đối khớp cây trie gọn nhẹ.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Thử Direct Exchange",
        "So sánh Fanout",
        "Định tuyến Topic Wildcard",
      ],
      challengeTargetSummary:
        "Chọn Topic exchange và định tuyến order.eu.created để khớp cả hai wildcard",
    },
    guidedSteps: {
      "rmq-step-1": {
        title: "Quan sát Khớp chính xác vs. Unroutable trên Direct",
        instruction:
          "Bắt đầu ở `DIRECT` exchange: thử `order.us.paid` (khớp `us-paid-q`), sau đó chuyển Routing Key sang `order.eu.created`.",
        recommendedAction:
          "Bấm `order.eu.created` khi `DIRECT` đang bật và kiểm tra Router Verdict.",
        observationPrompt:
          "Dưới `DIRECT`, `order.eu.created` trở thành Unroutable (0 Queues) vì `*` và `#` bị coi là ký tự văn bản thuần túy chứ không phải ký tự đại diện!",
      },
      "rmq-step-2": {
        title: "So sánh hành vi phát tán Fanout",
        instruction:
          "Chuyển Exchange Type sang `FANOUT` và bấm qua lại giữa các Routing Key khác nhau.",
        recommendedAction:
          "Chọn `FANOUT` và quan sát thấy toàn bộ 5 hàng đợi đều hiện ROUTED bất kể routing key là gì.",
        observationPrompt:
          "Fanout bỏ qua hoàn toàn routing key và binding, phát tán mọi thông điệp tới tất cả hàng đợi đã gắn kết.",
      },
      "rmq-step-3": {
        title: "Định tuyến `order.eu.created` bằng Topic Wildcard",
        instruction:
          "Chuyển Exchange Type sang `TOPIC` và đảm bảo Routing Key `order.eu.created` đang được chọn.",
        recommendedAction:
          "Bấm `TOPIC` và `order.eu.created`, sau đó xác nhận cả `eu-orders-q` (`order.eu.*`) lẫn `all-orders-q` (`order.#`) đều chuyển màu xanh (`ROUTED`).",
        observationPrompt:
          "Lưu ý cách `order.eu.*` khớp sự kiện đơn hàng EU 3 từ trong khi `order.#` hứng toàn bộ các tầng phân cấp `order.*` cùng lúc.",
      },
    },
    experiments: {
      "rmq-exp-star-vs-hash": {
        title: "Đối chiếu `*.failed` vs. `order.#` dưới chế độ Topic",
        hypothesis:
          "Ở chế độ `TOPIC`, `payment.failed` khớp `failed-alerts-q` (`*.failed`) vì nó có hai từ, trong khi `order.us.paid` khớp cả `all-orders-q` (`order.#`) và `us-paid-q` (`order.us.paid`).",
        controlsToAdjust: [
          "Exchange Type -> TOPIC",
          "Thử các Routing Key -> payment.failed, order.us.paid, audit.login",
        ],
        expectedObservation:
          "`payment.failed` chỉ định tuyến tới `failed-alerts-q`; `order.us.paid` định tuyến tới 2 hàng đợi; `audit.login` chỉ định tuyến tới `audit-login-q`.",
        takeaway:
          "Đếm kỹ số đoạn phân tách bởi dấu chấm khi chọn `*` vs. `#` để các bổ sung schema sau này không âm thầm biến thông điệp thành unroutable.",
      },
      "rmq-exp-headers-routing": {
        title: "Định tuyến dựa trên thuộc tính với Headers Exchange",
        hypothesis:
          "Chuyển sang `HEADERS` sẽ đánh giá các thuộc tính khóa-giá trị (`region=eu, kind=order`) thay cho các routing key phân tách bằng dấu chấm.",
        controlsToAdjust: [
          "Exchange Type -> HEADERS",
          "Thử các mẫu Message Headers có sẵn",
        ],
        expectedObservation:
          "`region=eu, kind=order` khớp cả `eu-orders-q` (đòi hỏi `region=eu` & `kind=order`) lẫn `all-orders-q` (đòi hỏi `kind=order`).",
        takeaway:
          "Headers exchange biểu đạt gọn gàng các điều kiện đa thuộc tính khi phân cấp đơn thuần không mô tả hết quy tắc định tuyến, với chi phí đối khớp cao hơn một chút so với direct/topic.",
      },
    },
    challenge: {
      title: "Khớp đồng thời hai Topic Wildcard cho đơn hàng EU",
      prompt:
        "Cấu hình bộ định tuyến kiểu AMQP dùng exchange `topic` và định tuyến `order.eu.created` sao cho nó khớp cả `eu-orders-q` (`order.eu.*`) lẫn `all-orders-q` (`order.#`).",
      hints: [
        "Bấm `TOPIC` dưới mục Exchange Type (trong `DIRECT`, `*` và `#` chỉ là chuỗi ký tự thông thường và không khớp được).",
        "Chọn `order.eu.created` dưới mục Routing Key.",
      ],
      successMessage:
        "Định tuyến Topic wildcard thành công! Cả `order.eu.*` và `order.#` đều khớp gọn gàng với `order.eu.created`.",
    },
    nodeExplanations: {
      "amqp-exchange-router": {
        label: "Bộ định tuyến Exchange kiểu AMQP",
        role: "Bảng định tuyến phi trạng thái đánh giá `routingKey` hoặc `headers` đi vào đối chiếu với các queue binding đã đăng ký theo loại exchange.",
        healthyBehavior:
          "Định tuyến các thông điệp khớp một cách tất định vào không hoặc nhiều hàng đợi đã gắn kết chỉ trong vài micro-giây mà không chạm vào payload thông điệp.",
        failureMode:
          "Cấu hình sai loại exchange hoặc gõ nhầm binding key khiến thông điệp trở thành unroutable và biến mất âm thầm trừ khi bật Alternate Exchange hoặc trả về `mandatory`.",
        tuningTip:
          "Gắn thêm một Alternate Exchange (`alternate-exchange`) để bắt và ghi log các thông điệp unroutable phục vụ quan sát hệ thống.",
      },
      "bound-queue-binding": {
        label: "Hàng đợi gắn kết & Binding Key",
        role: "Hàng đợi có tên (`eu-orders-q`, `all-orders-q`, v.v.) liên kết với exchange bằng một binding key hoặc quy tắc header.",
        healthyBehavior:
          "Nhận các bản sao của mọi thông điệp khớp quy tắc binding của nó trong khi cô lập việc ack và retry của consumer khỏi các hàng đợi anh em.",
        failureMode:
          "Các wildcard binding quá rộng (như `#`) hút vào lượng lớn sự kiện ngoài ý muốn, làm quá tải các nhóm consumer nhỏ.",
        tuningTip:
          "Giữ binding key cụ thể nhất có thể theo logic nghiệp vụ và áp đặt độ dài hàng đợi có giới hạn (`x-max-length`) hoặc DLQ.",
      },
    },
    quiz: {
      "rmq-q1": {
        conceptTag: "topic-wildcards",
        question:
          "Trên một Topic exchange, những routing key nào khớp với mẫu binding `orders.*.created`?",
        explanation:
          "Trong định tuyến Topic AMQP, `*` khớp chính xác một từ phân tách bởi dấu chấm trong khi `#` khớp không hoặc nhiều từ.",
        options: {
          a: {
            text: "`orders.eu.created` và `orders.us.created` (chính xác một từ nằm giữa `orders` và `created`), nhưng KHÔNG khớp `orders.created` hay `orders.eu.v2.created`.",
          },
          b: {
            text: "Mọi routing key bắt đầu bằng `orders.`, bao gồm cả `orders.eu.v2.created`.",
            whyWrong:
              "`*` chỉ khớp đúng một từ; cần dùng `#` cho không hoặc nhiều từ.",
          },
          c: {
            text: "Chỉ duy nhất chuỗi ký tự nguyên văn `orders.*.created`.",
            whyWrong:
              "Khớp nguyên văn xảy ra ở Direct exchange; Topic exchange diễn giải `*` như một wildcard đơn từ.",
          },
          d: {
            text: "Chỉ duy nhất `orders.created`.",
            whyWrong:
              "`*` đòi hỏi một từ không rỗng giữa hai dấu chấm, không phải không từ.",
          },
        },
      },
      "rmq-q2": {
        conceptTag: "direct-vs-topic",
        question:
          "Một lập trình viên gắn hàng đợi bằng `order.#` vào một **Direct** exchange và publish thông điệp với routing key `order.eu.created`. Chuyện gì xảy ra?",
        explanation:
          "Direct exchange thực hiện so khớp bằng tuyệt đối trên chuỗi routing key; các wildcard chỉ có tác dụng trên Topic exchange.",
        options: {
          a: {
            text: "Thông điệp KHÔNG khớp vì Direct exchange so sánh binding key theo nghĩa đen (`'order.#' !== 'order.eu.created'`); thông điệp trở thành unroutable.",
          },
          b: {
            text: "Hàng đợi nhận được thông điệp vì `#` luôn hoạt động trên mọi loại exchange.",
            whyWrong:
              "Các wildcard (`*`, `#`) chỉ được đánh giá bởi Topic exchange.",
          },
          c: {
            text: "Broker tự động nâng cấp exchange từ Direct lên Topic.",
            whyWrong:
              "Exchange giữ nguyên loại đã khai báo và không bao giờ tự biến đổi.",
          },
          d: {
            text: "Tất cả các hàng đợi gắn với broker đều nhận một bản sao bất kể binding key.",
            whyWrong:
              "Hành vi đó mô tả Fanout exchange chứ không phải Direct exchange.",
          },
        },
      },
      "rmq-q3": {
        conceptTag: "fanout-exchange",
        question:
          "Khi nào bạn nên chọn **Fanout** exchange thay vì **Topic** exchange?",
        explanation:
          "Fanout exchange phát tán vô điều kiện tới tất cả các hàng đợi đã gắn kết với chi phí CPU định tuyến tối thiểu.",
        options: {
          a: {
            text: "Khi mọi hàng đợi đã gắn kết phải nhận 100% thông điệp được publish tới exchange và không cần lọc theo routing key.",
          },
          b: {
            text: "Khi thông điệp cần đối khớp header đa thuộc tính phức tạp (`region=eu AND tier=vip`).",
            whyWrong:
              "Đối khớp đa thuộc tính thuộc về Headers exchange chứ không phải Fanout.",
          },
          c: {
            text: "Khi chỉ một worker cạnh tranh trong số năm worker được nhận mỗi sự kiện.",
            whyWrong:
              "Fanout sao chép tới mọi hàng đợi gắn kết; các worker cạnh tranh dùng chung một hàng đợi.",
          },
          d: {
            text: "Khi bạn muốn khớp wildcard không-từ thông qua `#`.",
            whyWrong: "Fanout bỏ qua hoàn toàn các routing key.",
          },
        },
      },
      "rmq-q4": {
        conceptTag: "unroutable-messages",
        question:
          "Hành vi mặc định là gì nếu một thông điệp publish tới exchange không khớp với bất kỳ queue binding nào và không có cờ `mandatory` hay Alternate Exchange được cấu hình?",
        explanation:
          "Exchange làm nhiệm vụ định tuyến chứ không lưu trữ; nếu thiếu `alternate-exchange` hoặc trả về `mandatory`, các thông điệp unroutable sẽ bị loại bỏ ngay lập tức.",
        options: {
          a: {
            text: "Exchange âm thầm đánh rơi/loại bỏ thông điệp unroutable vì bản thân exchange không lưu trữ thông điệp.",
          },
          b: {
            text: "Exchange giữ thông điệp mãi mãi cho tới khi có một hàng đợi gắn vào vào tuần sau.",
            whyWrong:
              "Exchange là bộ định tuyến phi trạng thái; chỉ hàng đợi mới đệm thông điệp.",
          },
          c: {
            text: "Broker bị sập và khởi động lại toàn bộ các node Erlang.",
            whyWrong:
              "Thông điệp unroutable là tình huống bình thường theo quy tắc AMQP và không làm sập broker.",
          },
          d: {
            text: "Thông điệp được chuyển hướng sang DNS.",
            whyWrong: "Broker không bao giờ chuyển hướng thông điệp sang DNS.",
          },
        },
      },
      "rmq-q5": {
        conceptTag: "hash-wildcard",
        question:
          "Những routing key nào khớp với Topic binding `order.#`?",
        explanation:
          "Trong đối khớp AMQP Topic, `#` khớp không hoặc nhiều từ phân tách bởi dấu chấm, giúp `order.#` khớp cả chính `order` lẫn các khóa nhiều đoạn như `order.eu.v2.created`.",
        options: {
          a: {
            text: "`order`, `order.created` và `order.eu.v2.created` (không hoặc nhiều từ đứng sau `order`).",
          },
          b: {
            text: "Chỉ `order.created` (chính xác một từ bổ sung).",
            whyWrong:
              "Chính xác một từ bổ sung mô tả `order.*`, còn `#` khớp không hoặc nhiều từ.",
          },
          c: {
            text: "Chỉ `payment.order.created`.",
            whyWrong: "`order.#` neo chặt tại từ mở đầu là `order`.",
          },
          d: {
            text: "Chỉ các thông điệp có HTTP header `x-match: any`.",
            whyWrong:
              "`x-match` thuộc về Headers exchange, không phải routing key của Topic.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Bus Đơn hàng & Thông báo đa vùng của RabbitMQ",
        scenario:
          "Các sự kiện đơn hàng mang khóa như `order.eu.created` hay `order.us.refunded` đi vào một Topic exchange.",
        whyItFits:
          "Các kho hàng khu vực đăng ký `order.eu.*`, hệ thống chống gian lận toàn cầu đăng ký `order.#` và bộ giám sát cảnh báo gắn `*.failed` mà không cần sửa gì ở producer.",
      },
      {
        system: "Định tuyến Telemetry & Audit Log",
        scenario:
          "Các service phát log `audit.auth.login` và `audit.billing.refund` tới một exchange trung tâm.",
        whyItFits:
          "Hệ thống lưu trữ tuân thủ gắn `audit.#` trong khi đội bảo mật gắn `audit.auth.*` để kích hoạt cảnh báo bất thường tức thì.",
      },
    ],
    tradeOffs: {
      pros: [
        "Định tuyến phong phú phía broker tách rời producer khỏi việc phải biết topology hàng đợi hay các đội ngũ tầng dưới.",
        "Hỗ trợ tự nhiên cả định tuyến chính xác, phát tán, ký tự đại diện phân cấp và lọc dựa trên header trong cùng một mô hình.",
      ],
      cons: [
        "Các binding wildcard/header phức tạp làm tăng chi phí CPU đối khớp ở tốc độ thông điệp rất cao so với log phân mảnh thô.",
        "Các hàng đợi RabbitMQ truyền thống bật thông điệp đi ngay khi ack thay vì giữ một log lưu giữ lâu dài để phát lại (ngoại trừ RabbitMQ Streams mới hơn).",
      ],
      useWhen:
        "Bạn cần quy tắc định tuyến linh hoạt theo từng thông điệp, multicast chọn lọc, hàng đợi ưu tiên hoặc luồng tác vụ AMQP phức tạp.",
      avoidWhen:
        "Bạn cần lưu giữ sự kiện bất biến hàng terabyte, thông lượng hàng triệu sự kiện/giây và phát lại offset tùy ý cho consumer (hãy ưu tiên partitioned log).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình xấp xỉ định tuyến AMQP giáo dục—KHÔNG phải RabbitMQ Erlang/OTP broker thật—cài đặt đối khớp Direct, Fanout, Topic (`*`, `#`) và Headers với 5 queue binding cố định.",
        "Giả định chế độ `Headers` sử dụng `x-match: all` (`matchAllHeaders: true`) trên các thuộc tính thông điệp mẫu có sẵn.",
      ],
      limitations: [
        "Không mô phỏng mailbox của Erlang actor, publisher confirm, trả về unroutable `mandatory`, Alternate Exchange hay mã hóa frame TCP AMQP 0-9-1.",
        "Không mô hình hóa lưu trữ hàng đợi thực tế, prefetch của consumer (`basic.qos`) hay sao chép Raft của Quorum Queue.",
      ],
      disclaimer:
        "Trình trực quan hóa này là bản mô phỏng xấp xỉ định tuyến exchange AMQP có tính tất định cho mục đích giáo dục, không phải RabbitMQ Erlang broker thật; hãy kiểm chứng bảng định tuyến và chính sách alternate-exchange trên broker thật khi lên production.",
    },
    references: {
      "ref-rmq-tutorials-topics": {
        title: "Hướng dẫn RabbitMQ — Exchanges, Bindings và Topics",
        note: "Tài liệu chính thống về ngữ nghĩa định tuyến exchange Direct, Fanout và Topic (`*` và `#`).",
      },
      "ref-amqp-091-spec": {
        title: "Giải thích mô hình AMQP 0-9-1 (Exchanges, Bindings, Queues)",
        note: "Đặc tả chính thức về các loại exchange, đối khớp binding và hành vi thông điệp unroutable.",
      },
    },
  },

  // =========================================================================
  // 37. Kafka Partitions & Ordering
  // =========================================================================
  "t5-37-kafka-partitions": {
    title: "Kafka Partitions & Thứ tự thông điệp",
    subtitle:
      "Log phân mảnh chỉ nối thêm (append-only), băm khóa và thứ tự nghiêm ngặt theo từng partition",
    summary:
      "Mở rộng một topic theo chiều ngang qua nhiều partition chỉ nối thêm bằng hàm băm khóa FNV-1a tất định, và quan sát lý do vì sao log phân mảnh chỉ đảm bảo thứ tự FIFO nghiêm ngặt *bên trong* từng partition thay vì toàn cục giữa các partition.",
    learningObjectives: [
      "Giải thích cách chia một topic logic thành nhiều partition chỉ nối thêm cho phép ghi song song và mở rộng consumer theo chiều ngang.",
      "Minh họa cách băm khóa tất định (`hash(key) % P`) ghim mọi sự kiện của cùng một thực thể (ví dụ `order-A`) vào chính xác cùng một partition.",
      "Phân biệt **thứ tự FIFO nghiêm ngặt theo từng partition** với việc không có thứ tự toàn cục giữa các partition khi có nhiều partition.",
    ],
    theorySections: {
      "kp-append-only-partitions": {
        heading: "Topic dưới dạng các Commit Log chỉ nối thêm được phân mảnh",
        summary:
          "Chia nhỏ một topic thành `P` partition chỉ nối thêm độc lập giúp phá vỡ nút thắt cổ chai I/O trên một node đơn đồng thời gán cho mỗi bản ghi một offset đơn điệu.",
        body: "Khác với các hàng đợi truyền thống xóa thông điệp ngay khi có xác nhận, broker dạng log phân mảnh lưu trữ một topic thành `P` **partition log chỉ nối thêm (append-only)** bất biến có thứ tự (`Partition 0`, `Partition 1`, ...). Mỗi bản ghi được nối vào sẽ nhận một số nguyên `offset` tăng nghiêm ngặt (`0, 1, 2, ...`) mang tính cục bộ trong partition của nó. Với `1` partition, thông lượng bị chặn bởi băng thông đĩa/mạng của một partition leader đơn lẻ và tối đa một consumer trên mỗi nhóm có thể đọc song song. Mở rộng lên `3` hoặc `4` partition giúp dàn trải lượt ghi và đọc qua nhiều shard cùng lúc.",
        keyPoints: [
          "Mỗi partition là một log tuần tự độc lập có chuỗi offset cục bộ riêng bắt đầu từ `0`.",
          "Số lượng partition quyết định độ song song tối đa cho bất kỳ một nhóm consumer đơn lẻ nào.",
          "Nối tuần tự ra đĩa kết hợp đọc zero-copy qua page-cache của hệ điều hành giúp log phân mảnh duy trì thông lượng cao.",
        ],
      },
      "kp-key-routing-and-ordering-scope": {
        heading:
          "Định tuyến dựa trên khóa và Phạm vi thứ tự theo Partition (không toàn cục)",
        summary:
          "Băm một message key giúp ghim các sự kiện liên quan vào một partition để giữ đúng thứ tự FIFO cho từng thực thể, trong khi các khóa không liên quan xen kẽ nhau qua các partition.",
        body: "Do các partition nằm trên những log tách biệt (và trong cụm thật là trên các máy broker khác nhau), **log phân mảnh KHÔNG đảm bảo thứ tự toàn cục giữa các partition khác nhau**. Trong vết đến toàn cục, `order-A` trên `P1@0` và `order-B` trên `P2@0` có thể được tiêu thụ theo thứ tự khác nhau bởi các trình đọc partition độc lập. Thay vào đó, mô hình đảm bảo **thứ tự FIFO nghiêm ngặt theo từng partition**: bằng cách băm khóa thực thể miền (`fnv1a32(key) % partitionCount`), mọi sự kiện của `order-A` (`Created -> Paid -> Shipped`) đều rơi vào đúng một partition theo đúng thứ tự nối thêm. Cũng cần nhớ một quy tắc vận hành quan trọng: tăng số lượng partition (`1 -> 3`) làm thay đổi `hash(key) % P`, nên các sự kiện mới publish cho một khóa sẵn có có thể bị định tuyến sang một partition khác với các sự kiện trước khi thay đổi kích thước!",
        keyPoints: [
          "Thứ tự nghiêm ngặt chỉ được đảm bảo **bên trong từng partition**—không bao giờ đảm bảo toàn cục qua nhiều partition.",
          "Chọn một partition key có độ phân giải (cardinality) cao (`order_id`, `account_id`, `tenant_id`) khớp với mức độ chi tiết nơi thứ tự FIFO thực sự quan trọng.",
          "Các hot key bị lệch tải (ví dụ gửi 80% lưu lượng bằng một khóa người nổi tiếng) sẽ làm quá tải một partition duy nhất bất kể tổng số partition là bao nhiêu.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Gửi sự kiện có khóa",
        "Mở rộng Partitions >= 3",
        "Kiểm chứng thứ tự theo Partition",
      ],
      challengeTargetSummary:
        "Mở rộng lên >= 3 partition và publish >= 6 sự kiện có khóa trong khi kiểm chứng thứ tự FIFO theo từng partition",
    },
    guidedSteps: {
      "kp-step-1": {
        title: "Quan sát nút thắt một Partition ở P = 1",
        instruction:
          "Bắt đầu ở Partition Count = `1` và publish vài sự kiện có khóa (`+ order-A`, `+ order-B`, hoặc `Send Batch (Keyed)`).",
        recommendedAction:
          "Gửi các sự kiện có khóa ở mức `1` partition và kiểm tra log của Partition 0.",
        observationPrompt:
          "Với 1 partition, mọi khóa đều băm về `P0` (`hash % 1 = 0`), bảo toàn thứ tự toàn cục nhưng phải đánh đổi bằng việc không có độ song song theo chiều ngang.",
      },
      "kp-step-2": {
        title: "Mở rộng số lượng Partition của Topic lên >= 3",
        instruction:
          "Bấm `Reset` (để quan sát định tuyến sạch sau khi đổi kích thước) và chọn Partition Count là `3` hoặc `4`.",
        recommendedAction:
          "Đặt Partition Count thành `3` hoặc `4` và nhìn vào bản xem trước partition `(P?)` bên trong các nút `+ order-A / order-B / order-C`.",
        observationPrompt:
          "Hàm băm tất định `fnv1a32(key) % partitionCount` dàn trải `order-A`, `order-B` và `order-C` ra nhiều partition khác nhau.",
      },
      "kp-step-3": {
        title:
          "Publish >= 6 sự kiện có khóa và kiểm tra thứ tự theo từng Partition",
        instruction:
          "Bấm `Send Batch (Keyed)` (hoặc publish từng khóa riêng lẻ) cho tới khi có ít nhất 6 thông điệp trải trên >= 2 partition.",
        recommendedAction:
          "Bấm `Send Batch (Keyed)` và đối chiếu Global Publish Arrival Sequence với log `off:0, off:1, ...` của từng Partition.",
        observationPrompt:
          "Lưu ý rằng dù thứ tự đến toàn cục xen kẽ giữa các partition, mọi sự kiện lặp lại cho cùng một khóa (`order-A`) đều rơi vào chính xác cùng một partition theo đúng thứ tự offset FIFO.",
      },
    },
    experiments: {
      "kp-exp-key-affinity": {
        title: "Ái lực khóa tất định khi gửi lặp lại",
        hypothesis:
          "Bấm `+ order-A` năm lần liên tiếp ở mức Partition Count `3` luôn nối vào cùng một partition (`off:0, 1, 2, 3, 4`) mà không bao giờ nhảy sang partition khác.",
        controlsToAdjust: [
          "Partition Count -> 3",
          "Bấm + order-A năm lần",
        ],
        expectedObservation:
          "Cả 5 bản ghi `order-A` đều hạ cánh tuần tự vào đúng một chỉ số partition được tính bởi `fnv1a32('order-A') % 3`.",
        takeaway:
          "Băm khóa đảm bảo thứ tự nhân quả theo từng thực thể (`OrderCreated` trước `OrderCancelled`) ngay cả trong các topic đa partition.",
      },
      "kp-exp-repartition-shift": {
        title: "Vì sao đổi kích thước Partition làm dịch chuyển khóa tương lai",
        hypothesis:
          "Đổi Partition Count từ `3` lên `4` làm thay đổi mẫu số phép chia lấy dư, khiến các sự kiện `order-A` hoặc `order-B` tiếp theo định tuyến tới một chỉ số partition khác.",
        controlsToAdjust: [
          "Publish ở Partition Count -> 3",
          "Đổi Partition Count -> 4 và publish lại đúng các khóa đó",
        ],
        expectedObservation:
          "Các sự kiện cũ nằm yên tại partition ban đầu trong khi các sự kiện mới của cùng khóa có thể nhảy sang partition mới, tạm thời phá vỡ thứ tự theo khóa qua ranh giới đổi kích thước.",
        takeaway:
          "Hãy dự phòng kỹ số lượng partition ngay từ đầu (trong giới hạn cho phép của broker) vì mở rộng partition về sau sẽ làm xê dịch `hash(key) % P`.",
      },
    },
    challenge: {
      title: "Mở rộng Partitioned Log và kiểm chứng FIFO theo Partition",
      prompt:
        "Mở rộng topic lên ít nhất 3 partition và publish ít nhất 6 sự kiện có khóa được phân bố qua nhiều partition trong khi kiểm chứng thứ tự FIFO nghiêm ngặt theo từng partition.",
      hints: [
        "Chọn `3` hoặc `4` ở mục Partition Count.",
        "Bấm `Send Batch (Keyed)` (lệnh này publish 6 sự kiện có khóa: `order-A`, `order-B`, `order-C` mỗi khóa hai lần).",
      ],
      successMessage:
        "Đã kiểm chứng thứ tự phân mảnh! Các sự kiện được dàn trải qua >= 3 partition trong khi vẫn giữ nguyên thứ tự offset FIFO nghiêm ngặt theo từng partition cho mỗi khóa.",
    },
    nodeExplanations: {
      "partition-key-hasher": {
        label: "Bộ định tuyến khóa Partition FNV-1a",
        role: "Băm tất định `key` của từng thông điệp (`fnv1a32(key) % partitionCount`) để chọn partition đích; khóa rỗng sẽ chia xoay vòng (round-robin).",
        healthyBehavior:
          "Dàn trải đều các khóa có cardinality cao qua các partition trong khi ghim các khóa giống hệt nhau vào cùng một partition.",
        failureMode:
          "Các khóa có cardinality thấp hoặc lệch tải (ví dụ khóa hằng số `\"default\"` hay một mega-tenant duy nhất) làm quá tải một hot partition trong khi các partition khác nhàn rỗi.",
        tuningTip:
          "Chọn khóa có cardinality cao (`user_id`, `order_id`), hoặc chỉ thêm hậu tố muối (salt) có giới hạn khi không đòi hỏi thứ tự nghiêm ngặt theo từng thực thể.",
      },
      "append-only-partition-log": {
        label: "Partition Log chỉ nối thêm",
        role: "Chuỗi bất biến có thứ tự (`offset 0, 1, 2, ...`) lưu các bản ghi được nối thêm cho tập con khóa được phân công.",
        healthyBehavior:
          "Đảm bảo thứ tự FIFO nghiêm ngặt cho mọi bản ghi bên trong partition đó và cho phép đọc tuần tự theo offset.",
        failureMode:
          "Không bao giờ cung cấp thứ tự toàn cục xuyên partition; các consumer đọc P0 và P1 độc lập có thể quan sát thấy P1@0 trước P0@0.",
        tuningTip:
          "Nếu quy tắc nghiệp vụ của bạn thực sự đòi hỏi thứ tự tổng thể toàn cục trên *tất cả* thực thể, bạn bị giới hạn ở 1 partition (kèm trần thông lượng của nó).",
      },
    },
    quiz: {
      "kp-q1": {
        conceptTag: "ordering-guarantee",
        question:
          "Một topic `orders-events` có 4 partition (`P0–P3`) và các sự kiện được gán khóa bằng `order_id`. Log phân mảnh cung cấp đảm bảo thứ tự nào?",
        explanation:
          "Log phân mảnh đánh đổi thứ tự toàn cục xuyên topic để mở khóa khả năng mở rộng ngang trong khi vẫn giữ nguyên thứ tự FIFO nghiêm ngặt theo từng partition (và qua đó theo từng partition key).",
        options: {
          a: {
            text: "Thứ tự FIFO nghiêm ngặt *bên trong từng partition* (nên mọi sự kiện của cùng một `order_id` giữ đúng thứ tự), nhưng KHÔNG có thứ tự toàn cục giữa `order-A` trên `P1` và `order-B` trên `P2`.",
          },
          b: {
            text: "Thứ tự đồng hồ thực toàn cục nghiêm ngặt trên cả 4 partition và mọi consumer.",
            whyWrong:
              "Nhiều partition không thể ép thứ tự tiêu thụ toàn cục xuyên partition nếu không tuần tự hóa vào 1 partition.",
          },
          c: {
            text: "Không có bất kỳ thứ tự nào ngay cả trong một partition đơn lẻ.",
            whyWrong:
              "Mỗi partition riêng lẻ là một log FIFO chỉ nối thêm nghiêm ngặt.",
          },
          d: {
            text: "Sắp xếp theo thứ tự bảng chữ cái của payload thông điệp.",
            whyWrong:
              "Log sắp xếp theo trình tự nối thêm (offset), không theo bảng chữ cái.",
          },
        },
      },
      "kp-q2": {
        conceptTag: "key-selection",
        question:
          "Một pipeline kiểm toán publish các sự kiện `InvoiceCreated`, `InvoicePaid` và `InvoiceVoided`. Partition key nào đảm bảo các bước chuyển trạng thái vòng đời này không bao giờ đến sai thứ tự đối với một hóa đơn cụ thể?",
        explanation:
          "Sử dụng `invoice_id` làm partition key định tuyến mọi chuyển đổi của một hóa đơn tới cùng một partition tất định, bảo toàn thứ tự nhân quả vòng đời.",
        options: {
          a: {
            text: "`invoice_id`, vì việc băm `invoice_id` ghim mọi sự kiện vòng đời của hóa đơn đó vào đúng một partition duy nhất.",
          },
          b: {
            text: "Một UUID ngẫu nhiên cho mỗi sự kiện (`uuidv4()`).",
            whyWrong:
              "Khóa ngẫu nhiên làm phân tán `InvoiceCreated` và `InvoicePaid` sang các partition khác nhau, dẫn tới việc tiêu thụ sai thứ tự.",
          },
          c: {
            text: "Một khóa rỗng (`\"\"`) sử dụng phân mảnh xoay vòng (round-robin).",
            whyWrong:
              "Round-robin phân phối các sự kiện liên tiếp của cùng một hóa đơn qua các partition khác nhau.",
          },
          d: {
            text: "Tên máy chủ (hostname) của consumer.",
            whyWrong:
              "Định tuyến khóa của producer nên phụ thuộc vào định danh thực thể miền chứ không phải hostname của consumer.",
          },
        },
      },
      "kp-q3": {
        conceptTag: "hot-partition",
        question:
          "Bạn mở rộng một topic từ 1 lên 16 partition, nhưng Partition 3 gánh tới 92% toàn bộ lưu lượng và bị tụt hậu nặng trong khi 15 partition còn lại gần như nhàn rỗi. Nguyên nhân khả dĩ nhất là gì?",
        explanation:
          "Thêm partition không thể chữa được tình trạng lệch khóa nóng (hot-key skew) vì các khóa giống hệt nhau luôn băm về chính xác cùng một partition.",
        options: {
          a: {
            text: "Lệch khóa (key skew)—một tenant áp đảo hoặc một hot key (hoặc một chuỗi rỗng/hằng số trong bộ phân mảnh tùy chỉnh) băm toàn bộ lưu lượng của nó dồn vào Partition 3.",
          },
          b: {
            text: "Hàm băm FNV-1a chỉ hỗ trợ tối đa 4 partition.",
            whyWrong:
              "FNV-1a 32-bit ánh xạ gọn gàng qua bất kỳ số lượng partition thực tế nào.",
          },
          c: {
            text: "Các partition 0–15 tự động chuyển tiếp toàn bộ lưu lượng sang Partition 3.",
            whyWrong:
              "Các partition là những log độc lập và không bao giờ chuyển tiếp thông điệp sang partition anh em.",
          },
          d: {
            text: "Có 16 partition sẽ vô hiệu hóa các offset chỉ nối thêm.",
            whyWrong:
              "Mỗi partition giữ các offset độc lập bất kể số lượng partition.",
          },
        },
      },
      "kp-q4": {
        conceptTag: "partition-expansion",
        question:
          "Tại sao tăng số lượng partition của một topic từ `4` lên `8` lại rủi ro đối với một consumer có trạng thái đang kỳ vọng thứ tự nghiêm ngặt theo từng khóa?",
        explanation:
          "Thay đổi `P` làm dịch chuyển phép gán băm chia dư cho các bản ghi mới trong khi bản ghi cũ vẫn nằm trong partition gốc, tiềm ẩn rủi ro đọc sai thứ tự trong giai đoạn chuyển tiếp.",
        options: {
          a: {
            text: "`hash(key) % 8` gửi các sự kiện mới của một khóa tới một partition khác với các sự kiện trước đó đang lưu dưới `hash(key) % 4`, tạo ra một sự chia tách thứ tự tạm thời.",
          },
          b: {
            text: "Mở rộng partition xóa sạch toàn bộ các offset đã commit trong ZooKeeper/KRaft.",
            whyWrong:
              "Các partition hiện có giữ nguyên dữ liệu và offset; vấn đề nằm ở phép ánh xạ chia dư cho khóa mới.",
          },
          c: {
            text: "Tăng partition buộc các producer phải hạ cấp xuống At-Most-Once.",
            whyWrong:
              "Mở rộng partition không làm thay đổi cài đặt ack của producer.",
          },
          d: {
            text: "Kafka giới hạn các topic ở mức tối đa 4 partition trên toàn cầu.",
            whyWrong:
              "Các topic production thường xuyên có hàng chục hoặc hàng trăm partition.",
          },
        },
      },
      "kp-q5": {
        conceptTag: "model-honesty",
        question:
          "Mô hình log phân mảnh giáo dục này khác gì so với một cụm Apache Kafka trên production?",
        explanation:
          "Trình mô phỏng giáo dục nắm bắt gọn gàng ngữ nghĩa cốt lõi về log/offset/băm khóa trong khi lược bỏ sao chép ISR đa broker, nén đoạn đĩa và gom lô qua mạng.",
        options: {
          a: {
            text: "Nó chạy các partition log tất định trong bộ nhớ trên một broker ảo duy nhất mà không có segment đĩa, sao chép leader/follower ISR, quorum KRaft hay nén lô qua TCP.",
          },
          b: {
            text: "Apache Kafka thật tự động đảm bảo thứ tự toàn cục xuyên partition trong khi trình mô phỏng này thì không.",
            whyWrong:
              "Apache Kafka thật cũng CHỈ đảm bảo thứ tự bên trong từng partition, không bao giờ toàn cục xuyên partition.",
          },
          c: {
            text: "Apache Kafka thật xóa bản ghi ngay lập tức khi consumer đầu tiên đọc chúng.",
            whyWrong:
              "Kafka thật lưu giữ các log segment theo chính sách thời gian/dung lượng, cho phép nhiều nhóm đọc và phát lại.",
          },
          d: {
            text: "Apache Kafka thật không thể định tuyến thông điệp theo khóa.",
            whyWrong:
              "Định tuyến partition theo khóa là tính năng cốt lõi của các Kafka producer thật.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Luồng sự kiện hoạt động & chuyến đi của LinkedIn / Uber",
        scenario:
          "Hàng triệu tín hiệu GPS tài xế và các bước chuyển trạng thái chuyến đi (`TripRequested -> Started -> Completed`) truyền phát liên tục.",
        whyItFits:
          "Phân mảnh theo `trip_id` đảm bảo chính xác thứ tự trạng thái từng chuyến đi trong khi mở rộng thông lượng qua hàng trăm partition.",
      },
      {
        system: "Change-Data-Capture (CDC) sổ cái ngân hàng",
        scenario:
          "Debezium truyền phát các thay đổi dòng từ bảng PostgreSQL vào các topic phân mảnh có khóa là `account_id`.",
        whyItFits:
          "Các hệ thống chống gian lận và tính số dư tầng dưới xử lý mọi biến đổi của từng tài khoản theo đúng thứ tự commit mà không cần khóa toàn cục.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mở khóa thông lượng ghi và đọc theo chiều ngang qua nhiều partition mà không hy sinh thứ tự FIFO theo từng thực thể.",
        "Các log bất biến đánh chỉ mục bằng offset hỗ trợ phát lại tất định và đọc đa consumer độc lập.",
      ],
      cons: [
        "Không có thứ tự toàn cục qua các partition khác nhau; thứ tự đa thực thể xuyên partition đòi hỏi tuần tự hóa về 1 partition hoặc dùng timestamp ứng dụng.",
        "Quá nhiều partition làm tăng metadata của broker, số lượng file handle đang mở và chi phí rebalance; quá ít lại chặn trần độ song song của consumer.",
      ],
      useWhen:
        "Bạn cần truyền phát sự kiện bền vững thông lượng cao với thứ tự nghiêm ngặt theo từng thực thể (`order_id`, `user_id`) và khả năng phát lại.",
      avoidWhen:
        "Bạn bắt buộc phải có thứ tự tổng thể toàn cục trên mọi thông điệp ở quy mô khổng lồ (về bản chất xung đột với tính song song đa shard) hoặc cần hàng đợi ưu tiên theo từng thông điệp.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình log phân mảnh giáo dục—KHÔNG phải Apache Kafka thật—dùng hàm băm khóa FNV-1a 32-bit tất định (`fnv1a32(key) % partitionCount`) và xoay vòng cho khóa rỗng.",
        "Giả định lưu trữ trên một broker đơn trong bộ nhớ (`maxPartitionQueueDepth = 200`) với thao tác nối thêm tức thì.",
      ],
      limitations: [
        "Lược bỏ sao chép leader/follower ISR đa broker, độ bền vững `acks=all`, đồng thuận controller KRaft, nén log (log compaction) và lưu giữ segment trên đĩa.",
        "Hàm băm mặc định murmur2 và sticky partitioner cho các lô không khóa của Kafka thật có đôi chút khác biệt về chi tiết phân phối so với FNV-1a.",
      ],
      disclaimer:
        "Mô hình log phân mảnh trong bộ nhớ phục vụ giáo dục, KHÔNG phải Apache Kafka thật; thứ tự chỉ nghiêm ngặt trong phạm vi từng partition, không bao giờ toàn cục xuyên partition.",
    },
    references: {
      "ref-kafka-design-docs": {
        title: "Tài liệu Apache Kafka: Thiết kế & Phân mảnh Log",
        note: "Giải thích partition log, đảm bảo thứ tự (chỉ nghiêm ngặt theo từng partition), truyền tải zero-copy và lưu giữ.",
      },
      "ref-kreps-the-log": {
        title:
          "The Log: Điều mọi kỹ sư phần mềm cần biết về lớp trừu tượng hợp nhất của dữ liệu thời gian thực",
        note: "Bài luận kinh điển giải thích partitioned log chỉ nối thêm, offset và xử lý luồng tách rời.",
      },
    },
  },

  // =========================================================================
  // 38. Consumer Groups & Offsets
  // =========================================================================
  "t5-38-consumer-groups-and-offsets": {
    title: "Consumer Groups & Offsets",
    subtitle:
      "Quyền sở hữu partition độc quyền, trần consumer nhàn rỗi và xả hết độ trễ (lag)",
    summary:
      "Cân bằng số lượng instance consumer với số partition của topic bên trong một consumer group duy nhất, quan sát vì sao các consumer dư thừa ngồi nhàn rỗi khi `consumers > partitions` và theo dõi các offset đã commit để xả consumer lag về 0.",
    learningObjectives: [
      "Phát biểu bất biến phân công partition nền tảng: bên trong một consumer group đơn lẻ, mỗi partition được sở hữu bởi tối đa MỘT consumer tại một thời điểm.",
      "Giải thích vì sao thêm nhiều consumer hơn số partition (`consumers > partitions`) khiến các consumer dư thừa hoàn toàn nhàn rỗi.",
      "Đo lường consumer lag (`producedOffset - committedOffset`) và chẩn đoán cách các consumer chậm tạo tồn đọng cho tới khi concurrency khớp với số partition.",
    ],
    theorySections: {
      "cg-ownership-and-rebalance": {
        heading: "Bất biến sở hữu 1:1 và Lý do Consumer dư thừa bị nhàn rỗi",
        summary:
          "Do thứ tự theo từng partition đòi hỏi một trình đọc tuần tự duy nhất trên mỗi nhóm, độ song song của consumer bị chặn trần gọn gàng ở số lượng partition của topic.",
        body: "Bên trong một **Consumer Group**, các instance hợp tác tự động chia nhau các partition của topic thông qua quá trình **tái cân bằng nhóm (group rebalance)**. Để bảo toàn thứ tự FIFO theo từng partition và tránh xử lý trùng lặp trong nhóm đó, broker thực thi một quy tắc cứng: **mỗi partition chỉ có thể được giao cho tối đa một consumer trong nhóm**. Nếu một topic có `3` partition (`P0, P1, P2`) và `4` consumer (trạng thái khởi đầu của bài lab này!), ba consumer nhận mỗi cái một partition và `consumer-4` ngồi **IDLE** không làm gì cả. Ngược lại, nếu `2` consumer đọc `3` partition, `consumer-1` xử lý `P0, P2` trong khi `consumer-2` xử lý `P1`.",
        keyPoints: [
          "Số consumer hoạt động tối đa mỗi nhóm bằng `partitionCount` (độ song song tối ưu `1:1`).",
          "Thêm consumer thứ 4 hoặc thứ 5 vào một topic 3 partition chỉ cung cấp năng lực dự phòng nóng (warm standby) cho failover—không tăng thêm chút thông lượng nào.",
          "Bất cứ khi nào một consumer gia nhập hoặc bị sập, một đợt rebalance sẽ phân công lại các partition qua các thành viên còn sống.",
        ],
      },
      "cg-offsets-and-lag": {
        heading: "Offset đã Commit và Giám sát Consumer Lag",
        summary:
          "Consumer lag đo lường khoảng cách mà offset đã commit của một nhóm tụt lại sau offset mới nhất đã được produce của partition.",
        body: "Mỗi consumer poll các bản ghi tuần tự từ (các) partition được giao và định kỳ commit **offset** cao nhất đã xử lý ngược về broker (`committedOffset`). **Consumer Lag** trên một partition bằng `producedOffset - committedOffset`, và `totalLag` là tổng lag trên tất cả các partition. Khi producer vượt mặt các consumer `slow`, lag leo thang liên tục. Khôi phục quyền sở hữu cân bằng 1:1 (`consumers === partitions`), chuyển consumer về tốc độ xử lý khỏe mạnh và poll cho đến khi `committedOffset === producedOffset` sẽ xả `totalLag` trở về `0`.",
        keyPoints: [
          "Offset đã commit tồn tại qua các lần khởi động lại của consumer—một worker khởi động lại sẽ tiếp tục từ offset đã commit gần nhất thay vì đọc lại từ 0.",
          "Chỉ số `totalLag` tăng lên là chỉ báo sức khỏe vận hành hàng đầu cho các pipeline streaming (`producedOffset - committedOffset`).",
          "Các consumer group khác nhau duy trì các offset đã commit tách biệt trên cùng một topic mà không gây nhiễu lẫn nhau.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quan sát Consumer Lag",
        "Khớp Consumer với Partition",
        "Xả hết Committed Offsets",
      ],
      challengeTargetSummary:
        "Khớp số lượng consumer với số lượng partition (>=3) và xả tổng consumer lag về 0",
    },
    guidedSteps: {
      "cg-step-1": {
        title: "Quan sát Consumer nhàn rỗi ở cấu hình 3 Partition / 4 Consumer",
        instruction:
          "Kiểm tra trạng thái ban đầu (`3` Partitions, `4` Consumers) và bấm `+6 Msgs (Produce)` để tạo consumer lag ban đầu.",
        recommendedAction:
          "Bấm `+6 Msgs (Produce)` rồi xem xét các Consumer Ownership Card và bộ đếm Lag.",
        observationPrompt:
          "Chú ý `1 Idle Consumer(s)`: `consumer-4` mang nhãn `IDLE` và không sở hữu partition nào trong khi `totalLag` tăng lên 6.",
      },
      "cg-step-2": {
        title: "Khớp Consumers trong Group với số lượng Partition",
        instruction:
          "Đặt `Consumers in Group` thành `3` (khớp `3` Partitions) hoặc mở rộng Partitions lên `4` để khớp `4` Consumers.",
        recommendedAction:
          "Bấm `3` dưới Consumers in Group (hoặc `4` dưới Partitions) và xác nhận không còn consumer nào nhàn rỗi (0 idle).",
        observationPrompt:
          "Mỗi consumer giờ đây sở hữu chính xác một partition (`P0 -> consumer-1`, `P1 -> consumer-2`, `P2 -> consumer-3`) mà không lãng phí instance nào.",
      },
      "cg-step-3": {
        title: "Xả các Committed Offset về mức Zero Lag",
        instruction:
          "Bấm `Poll Next` hoặc `Drain All Lag` cho đến khi offset `Committed` của mọi partition bằng `Produced` và `Total Lag` chạm `0`.",
        recommendedAction:
          "Xả toàn bộ thông điệp còn lại (`Drain All Lag`) để `Total Lag` chuyển xanh ở mức `0`.",
        observationPrompt:
          "Với quyền sở hữu partition 1:1 và polling nhanh, các offset đã commit bắt kịp gọn gàng các offset đã produce (`Total Lag = 0`).",
      },
    },
    experiments: {
      "cg-exp-slow-vs-fast": {
        title: "Xả Lag của Consumer Chậm vs. Nhanh",
        hypothesis:
          "Ở chế độ consumer `slow`, bấm `Poll Next` chỉ xả 1 thông điệp trên toàn nhóm mỗi bước, trong khi chế độ `fast` xả đồng loạt trên mọi consumer đang hoạt động song song.",
        controlsToAdjust: [
          "Bấm +6 Msgs (Produce) hai lần (12 msgs)",
          "Chuyển đổi Consumer Speed -> slow vs. fast và bấm Poll Next",
        ],
        expectedObservation:
          "Lag giảm 1 đơn vị mỗi bước ở chế độ `slow` so với bước giảm song song đa partition ở chế độ `fast`.",
        takeaway:
          "Độ song song của partition chỉ cải thiện tổng thông lượng xả khi mọi consumer đang hoạt động đều thông suốt và khỏe mạnh.",
      },
      "cg-exp-rebalance-scaling": {
        title: "Tái cân bằng qua 1, 2, 3 và 5 Consumer",
        hypothesis:
          "Thay đổi `Consumers in Group` từ `2` sang `3` sang `5` trên một topic 3 partition sẽ tái phân bổ động các partition, nhưng `5` consumer luôn để lại 2 con nhàn rỗi.",
        controlsToAdjust: [
          "Partitions -> 3",
          "Luân chuyển Consumers in Group -> 1, 2, 3, 5",
        ],
        expectedObservation:
          "Ở `1` consumer, `consumer-1` sở hữu `P0, P1, P2`; ở `3`, mỗi con sở hữu 1; ở `5`, `consumer-4` và `consumer-5` hiển thị `IDLE`.",
        takeaway:
          "Không bao giờ auto-scale số replica consumer vượt quá số partition của topic—hãy mở rộng partition trước hoặc tối ưu gom lô trên từng consumer.",
      },
    },
    challenge: {
      title: "Đạt quyền sở hữu Partition 1:1 và Zero Lag",
      prompt:
        "Loại bỏ các consumer nhàn rỗi bằng cách khớp `Consumers in Group` với `Partitions` (>= 3), produce ít nhất 6 thông điệp (`+6 Msgs`) và xả `Total Lag` xuống 0.",
      hints: [
        "Đặt Partitions thành `3` (hoặc `4`) và đặt Consumers in Group khớp theo (`3` hoặc `4`) để 0 consumer ở trạng thái IDLE.",
        "Bấm `+6 Msgs (Produce)` (nếu `Produced < 6`), sau đó bấm `Drain All Lag` (hoặc `Poll Next` liên tiếp) cho tới khi `Total Lag` bằng `0`.",
      ],
      successMessage:
        "Consumer group đã cân bằng! Quyền sở hữu partition 1:1 đã loại bỏ worker nhàn rỗi và xả hết offset đã commit về mức zero lag.",
    },
    nodeExplanations: {
      "group-rebalance-coordinator": {
        label: "Bộ điều phối Rebalance nhóm",
        role: "Phân công tất định các partition của topic qua các consumer đang hoạt động trong nhóm bất cứ khi nào số lượng partition hoặc số thành viên thay đổi.",
        healthyBehavior:
          "Cân bằng đều các partition (`1:1` khi `consumers === partitions`) mà không có quyền sở hữu partition trùng lặp.",
        failureMode:
          "Consumer sập thường xuyên hoặc vòng lặp poll quá chậm (vượt quá `max.poll.interval.ms`) kích hoạt các cơn bão rebalance 'stop-the-world' trong các giao thức eager.",
        tuningTip:
          "Giữ lô xử lý thông điệp đủ nhỏ để poll gọn bên trong ngưỡng heartbeat/poll timeout, hoặc sử dụng chiến lược phân công cooperative sticky.",
      },
      "partition-offset-tracker": {
        label: "Bộ theo dõi Partition Offset & Lag",
        role: "Theo dõi `producedOffset` (mốc cao nhất) so với `committedOffset` của nhóm trên mỗi partition để tính lag theo thời gian thực.",
        healthyBehavior:
          "Các offset đã commit tiến sát ngay phía sau các offset đã produce, giữ lag gần bằng 0 trong vận hành bình thường.",
        failureMode:
          "Lag tăng không kiểm soát báo hiệu lượt ghi tầng dưới chậm, consumer thiếu quy mô hoặc chủ sở hữu partition bị kẹt.",
        tuningTip:
          "Đặt cảnh báo dựa trên *tốc độ tăng trưởng lag* và *thời gian trễ* (tụt hậu bao nhiêu giây) thay vì chỉ nhìn vào số đếm thông điệp thô.",
      },
    },
    quiz: {
      "cg-q1": {
        conceptTag: "idle-consumers",
        question:
          "Một topic kiểu Kafka có 6 partition. Bạn triển khai 10 instance consumer cùng chia sẻ `group.id = 'billing-workers'`. Có bao nhiêu consumer thực sự đọc thông điệp?",
        explanation:
          "Phân công partition mang tính độc quyền trong từng consumer group: 1 partition -> tối đa 1 consumer trong nhóm đó, chặn trần concurrency hoạt động tại `partitionCount`.",
        options: {
          a: {
            text: "Tối đa 6 consumer (mỗi cái 1 partition), trong khi 4 consumer ngồi hoàn toàn nhàn rỗi trừ khi một trong 6 cái kia gặp sự cố.",
          },
          b: {
            text: "Cả 10 consumer cùng chia nhau đọc 6 partition đồng thời thông qua khóa đa trình đọc.",
            whyWrong:
              "Một partition không thể được giao cho nhiều consumer trong cùng một consumer group.",
          },
          c: {
            text: "Chỉ 1 consumer đọc cả 6 partition trong khi 9 cái còn lại nhàn rỗi.",
            whyWrong: "6 consumer có thể đọc song song mỗi cái 1 partition.",
          },
          d: {
            text: "Broker tự động tạo thêm 4 partition dự phòng để khớp với 10 consumer.",
            whyWrong:
              "Broker không tự động tạo thêm partition khi có consumer tham gia.",
          },
        },
      },
      "cg-q2": {
        conceptTag: "lag-calculation",
        question:
          "Partition 0 có `producedOffset = 4,500` và `committedOffset = 4,120`, trong khi Partition 1 có `producedOffset = 4,600` và `committedOffset = 4,550`. Tổng consumer lag của nhóm là bao nhiêu?",
        explanation:
          "Lag của mỗi partition bằng `producedOffset - committedOffset`: `(4500 - 4120) + (4600 - 4550) = 380 + 50 = 430`.",
        options: {
          a: {
            text: "430 thông điệp (`380` trên P0 + `50` trên P1).",
          },
          b: {
            text: "50 thông điệp (mức lag nhỏ nhất giữa các partition).",
            whyWrong:
              "Tổng lag cộng dồn các offset chưa đọc trên tất cả các partition trong topic.",
          },
          c: {
            text: "8,670 thông điệp (tổng các offset đã commit).",
            whyWrong:
              "Offset đã commit đại diện cho phần việc đã hoàn thành chứ không phải lag còn lại.",
          },
          d: {
            text: "0 thông điệp vì cả hai partition đều không rỗng.",
            whyWrong:
              "Lag chỉ bằng 0 khi committedOffset bằng producedOffset trên mọi partition.",
          },
        },
      },
      "cg-q3": {
        conceptTag: "commit-timing",
        question:
          "Tại sao việc một consumer commit offset *ngay sau khi `poll()`* trước khi hoàn tất thao tác ghi database lại nguy hiểm?",
        explanation:
          "Luôn commit offset *sau* khi quá trình xử lý bền vững ở tầng dưới hoàn tất (nếu hướng tới At-Least-Once) thay vì commit trước khi xử lý.",
        options: {
          a: {
            text: "Nếu consumer bị sập trước khi ghi database xong, offset đã commit sẽ nhảy qua thông điệp đó khi khởi động lại—gây mất thông điệp âm thầm (At-Most-Once).",
          },
          b: {
            text: "Commit trước khi xử lý gây ra nhân bản thông điệp vô tận.",
            whyWrong:
              "Commit sớm tiềm ẩn rủi ro *mất* thông điệp (giao thiếu), trong khi commit muộn tiềm ẩn rủi ro *trùng lặp* (giao thừa).",
          },
          c: {
            text: "Broker từ chối các lệnh commit offset trừ khi `totalLag` bằng đúng 0.",
            whyWrong:
              "Consumer commit các offset tăng dần liên tục ngay cả khi lag > 0.",
          },
          d: {
            text: "Việc đó kích hoạt giảm số lượng partition trên broker.",
            whyWrong:
              "Các lệnh commit offset không bao giờ làm thay đổi số lượng partition của topic.",
          },
        },
      },
      "cg-q4": {
        conceptTag: "multi-group-behavior",
        question:
          "Giả sử `billing-group` (3 consumer) và `analytics-group` (2 consumer) cùng đăng ký một topic 3 partition. Chúng ảnh hưởng tới offset của nhau như thế nào?",
        explanation:
          "Các giá trị `group.id` khác nhau đóng vai trò các nhóm thuê bao Pub/Sub, còn nhiều instance dùng chung cùng một `group.id` đóng vai trò các consumer cạnh tranh.",
        options: {
          a: {
            text: "Chúng không gây nhiễu nhau—mỗi nhóm có phân công partition riêng và offset đã commit độc lập, nên cả hai nhóm đều đọc mọi sự kiện.",
          },
          b: {
            text: "Chúng cạnh tranh nhau 3 partition giống nhau, khiến `analytics-group` không nhận được thông điệp nào.",
            whyWrong:
              "Sự cạnh tranh chỉ diễn ra *bên trong* cùng một `group.id`, không phải giữa các nhóm khác nhau.",
          },
          c: {
            text: "`analytics-group` tự động đẩy tiến trình các offset đã commit của `billing-group`.",
            whyWrong:
              "Offset được định khóa độc lập theo bộ `(group.id, topic, partition)`.",
          },
          d: {
            text: "Broker giới hạn mỗi topic chỉ có duy nhất một consumer group.",
            whyWrong:
              "Nhiều consumer group độc lập trên cùng một topic chính là cách log phân mảnh thực hiện Pub/Sub.",
          },
        },
      },
      "cg-q5": {
        conceptTag: "rebalance-storm",
        question:
          "Điều gì xảy ra trên production nếu một consumer đơn lẻ mất 10 phút để xử lý một lô trong khi poll-interval timeout của nhóm là 5 phút?",
        explanation:
          "Vượt quá `max.poll.interval.ms` kích hoạt các đợt rebalance nhóm không mong muốn và xử lý trùng lặp; hãy giới hạn `max.poll.records` để mỗi lô kết thúc gọn trong giới hạn timeout.",
        options: {
          a: {
            text: "Bộ điều phối cho rằng consumer đã chết, trục xuất nó và kích hoạt một đợt rebalance—khiến một consumer khác đọc lại và nhân bản lô chưa commit đó.",
          },
          b: {
            text: "Bộ điều phối tạm dừng toàn bộ producer trên toàn cầu trong 10 phút.",
            whyWrong:
              "Producer vẫn tiếp tục nối dữ liệu độc lập với các timeout rebalance của consumer.",
          },
          c: {
            text: "Broker xóa vĩnh viễn partition đang bị lag.",
            whyWrong:
              "Partition vẫn còn nguyên vẹn; chỉ có quyền sở hữu bị luân chuyển.",
          },
          d: {
            text: "Consumer tự động chia một partition qua 5 CPU thread bên trong broker.",
            whyWrong: "Broker không chèn thread vào các client worker.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Thu thập Clickstream & Telemetry thời gian thực",
        scenario:
          "12 partition của topic cấp dữ liệu cho một Kubernetes Deployment gồm 12 consumer pod (`group.id = 'clickhouse-sink'`).",
        whyItFits:
          "Mỗi pod sở hữu 1 partition với khả năng mở rộng ngang; HPA cảnh báo dựa trên consumer lag (`producedOffset - committedOffset`) lên tới trần 12 pod.",
      },
      {
        system: "Bus sự kiện đa đội ngũ (Billing + Search + Fraud)",
        scenario:
          "Ba microservice độc lập cùng đăng ký `orders-v1` bằng ba consumer group ID tách biệt.",
        whyItFits:
          "Mỗi service tự mở rộng số lượng consumer riêng (`<= partitionCount`) và replay/commit offset mà không cần phối hợp với các đội ngũ anh em.",
      },
    ],
    tradeOffs: {
      pros: [
        "Hợp nhất Pub/Sub (giữa các nhóm khác nhau) và mở rộng consumer cạnh tranh (bên trong một nhóm) trong cùng một lớp trừu tượng offset-log.",
        "Theo dõi offset tất định giúp khôi phục sau sự cố nhanh chóng và phát lại lịch sử.",
      ],
      cons: [
        "Concurrency mỗi nhóm bị chặn trần nghiêm ngặt bởi số lượng partition trừ khi worker cẩn thận đẩy việc sang các pool bất đồng bộ theo khóa.",
        "Các đợt rebalance có thể tạm ngừng việc tiêu thụ của partition và gây ra giao lại trùng lặp cho các offset chưa commit.",
      ],
      useWhen:
        "Bạn muốn mở rộng worker theo chiều ngang linh hoạt lên tới số partition, fan-out đa nhóm và khả năng quan sát lag tường minh.",
      avoidWhen:
        "Thời lượng từng job dao động cực lớn từ 10 ms đến 30 phút trên cùng một partition (tắc nghẽn đầu hàng—head-of-line blocking—sẽ làm treo toàn bộ các offset phía sau trong partition đó; hãy cân nhắc hàng đợi công việc có ACK từng thông điệp).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình consumer-group trên một broker đơn giáo dục—KHÔNG phải Apache Kafka thật—cài đặt phân công partition xoay vòng tất định và rebalance đồng bộ tức thì.",
        "Giả định `ack(messageId)` tiến offset đã commit ngay lập tức trên từng bản ghi được poll mà không có chu kỳ gom commit theo lô.",
      ],
      limitations: [
        "Không mô phỏng giao thức rebalance cooperative-sticky của Kafka, nhịp tim consumer, trục xuất theo `max.poll.interval.ms` hay nén log `__consumer_offsets`.",
        "Mô hình hóa lag thuần túy bằng số đếm thông điệp thay vì theo byte hoặc độ trễ thời gian đầu-cuối.",
      ],
      disclaimer:
        "Mô hình log phân mảnh & consumer-group trong bộ nhớ cho giáo dục, KHÔNG phải Apache Kafka thật; rebalance trên Kafka thật liên quan tới các giao thức heartbeat bất đồng bộ và phân công hợp tác.",
    },
    references: {
      "ref-kafka-consumers-docs": {
        title: "Tài liệu Apache Kafka: Consumer Groups & Quản lý Offset",
        note: "Bao gồm quyền sở hữu partition của consumer group, các bất biến rebalance và theo dõi offset đã commit.",
      },
      "ref-confluent-lag-monitoring": {
        title: "Giám sát Consumer Lag trong các luồng sự kiện phân mảnh",
        note: "Giải thích high-water mark, committed offset và lý do cảnh báo consumer lag phát hiện sớm tình trạng tắc nghẽn pipeline.",
      },
    },
  },

  // =========================================================================
  // 39. Delivery Semantics & Scoped Effectively-Once
  // =========================================================================
  "t5-39-delivery-semantics": {
    title: "Ngữ nghĩa giao nhận (Delivery Semantics)",
    subtitle:
      "Mất tin ở At-Most-Once, trùng lặp ở At-Least-Once và ranh giới Scoped Effectively-Once",
    summary:
      "Mô phỏng sự cố sập consumer giữa chừng qua các chế độ At-Most-Once, At-Least-Once và Scoped Effectively-Once, đồng thời xác định ranh giới kiến trúc chính xác nơi hiệu lực effectively-once dừng lại.",
    learningObjectives: [
      "Đối chiếu **At-Most-Once** (commit trước khi xử lý -> tiềm ẩn mất thông điệp) với **At-Least-Once** (xử lý rồi mới ack -> tiềm ẩn giao trùng lặp khi sập).",
      "Giải thích cách số thứ tự producer bất biến (idempotent) kết hợp với commit offset/trạng thái nguyên tử tạo nên **Scoped Effectively-Once** *nghiêm ngặt bên trong* ranh giới broker + kho trạng thái giao dịch.",
      "Chứng minh lý do 'exactly-once' KHÔNG THỂ tự động mở rộng tới các HTTP webhook bên ngoài, email hay API thanh toán bên thứ ba nếu thiếu idempotency key phía consumer.",
    ],
    theorySections: {
      "ds-at-most-vs-at-least": {
        heading: "Tiến thoái lưỡng nan về thứ tự Commit: Mất tin vs. Trùng lặp",
        summary:
          "Vì các ack mạng và trạng thái cục bộ của worker không thể dùng chung tính nguyên tử thần kỳ qua các máy tách biệt, việc sập giữa quá trình giao buộc phải chọn giữa mất thông điệp hoặc lặp lại chúng.",
        body: "Khi `worker-1` poll `charge-1` và bị sập trước khi hoàn tất, điều gì xảy ra phụ thuộc hoàn toàn vào *thời điểm* offset được commit. Trong **At-Most-Once** (`at_most_once`), offset được commit ngay khi giao tin *trước khi* công việc hoàn thành: nếu worker sập giữa chừng, broker lướt qua thông điệp đó (`lostMessages` tăng lên) và không bao giờ giao lại. Trong **At-Least-Once** (`at_least_once`), worker xử lý trước rồi mới gửi `ACK` sau: nếu worker sập ngay trước khi `ACK`, broker giữ lại thông điệp và giao lại (`duplicateDeliveries >= 1`), đồng nghĩa các tác vụ phụ tầng dưới có thể thực thi hai lần trừ khi được thiết kế bất biến (idempotent).",
        keyPoints: [
          "At-Most-Once = không trùng lặp, có thể mất dữ liệu (chấp nhận được cho metrics/log có thể rơi rớt, không thể chấp nhận cho thanh toán).",
          "At-Least-Once = không mất tin âm thầm (cho tới khi chạm max retry/DLQ), có thể giao trùng lặp khi sập hoặc timeout.",
          "Trong hệ thống messaging phân tán thực tế, At-Least-Once + Idempotent Consumer là mặc định phổ quát.",
        ],
      },
      "ds-scoped-effectively-once": {
        heading: "Scoped Effectively-Once và Ranh giới chính xác của nó",
        summary:
          "Ngữ nghĩa 'exactly-once' (effectively-once) do broker quản lý chỉ đứng vững nghiêm ngặt trong một ranh giới khép kín gồm broker + kho trạng thái giao dịch—không bao giờ vượt qua các API bên ngoài tùy ý.",
        body: "Tại sao việc 'giao chính xác một lần' toàn cục trên mạng bất kỳ là bất khả thi (Bài toán Hai vị tướng - Two Generals' Problem)? Bởi vì một broker không thể ép một HTTP webhook bên thứ ba hay Stripe API bên ngoài tham gia vào lệnh commit nguyên tử nội bộ của nó. Do đó, các hệ thống như Kafka EOS (`effectively_once_scoped` ở đây) đạt được **Scoped Effectively-Once** nghiêm ngặt *bên trong* một ranh giới khép kín: (1) ID chuỗi producer bất biến loại bỏ trùng lặp các lần thử lại ghi lên broker, và (2) consumer đọc từ broker rồi ghi trạng thái cập nhật + offset đã commit một cách nguyên tử bên trong *cùng* ranh giới log/store giao dịch đó. Khoảnh khắc consumer của bạn thực hiện một **lời gọi HTTP ra ngoài, gửi một email hoặc cập nhật một database bên ngoài**, bạn lập tức quay lại **At-Least-Once** và BẮT BUỘC phải đính kèm một **idempotency key** ở bên nhận.",
        keyPoints: [
          "Phạm vi chính xác: broker (loại trùng `producerId + producerSeq`) + kho trạng thái giao dịch + commit offset nguyên tử.",
          "Bên ngoài ranh giới đó (webhook ngoài, email SMTP, API SaaS bên thứ ba), việc giao trùng lặp VẪN có thể xảy ra sau sự cố sập.",
          "Không bao giờ tiếp thị hay thiết kế 'exactly-once' như một viên đạn bạc xóa bỏ nhu cầu dùng idempotency key phía consumer.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Thử sập ở At-Least-Once",
        "Quan sát giao trùng lặp",
        "Kiểm chứng Scoped Effectively-Once",
      ],
      challengeTargetSummary:
        "Quan sát >= 1 bản trùng lặp khi sập ở At-Least-Once, sau đó hoàn tất một lượt giao có ack ở Scoped Effectively-Once",
    },
    guidedSteps: {
      "ds-step-1": {
        title: "Mô phỏng sập giữa chừng dưới chế độ At-Least-Once",
        instruction:
          "Giữ Delivery Semantics ở `At-Least-Once`, bấm `Produce & Deliver`, rồi bấm `Simulate Consumer Crash Before Ack`.",
        recommendedAction:
          "Giao một thông điệp, sau đó bấm `Simulate Consumer Crash Before Ack`.",
        observationPrompt:
          "Vì worker sập trước khi gửi ACK, broker không làm mất thông điệp—nó xếp hàng lại để giao lại (redelivery).",
      },
      "ds-step-2": {
        title: "Quan sát giao lại và bộ đếm trùng lặp tăng lên",
        instruction:
          "Bấm `Produce & Deliver` lần nữa trong khi vẫn ở chế độ `At-Least-Once`, sau đó bấm `Ack Delivery`.",
        recommendedAction:
          "Bấm `Produce & Deliver` để nhận thông điệp được giao lại, sau đó bấm `Ack Delivery`.",
        observationPrompt:
          "`duplicateDeliveries` tăng lên `1`, chứng minh rằng At-Least-Once đánh đổi sự trùng lặp tạm thời để ngăn chặn mất thông điệp.",
      },
      "ds-step-3": {
        title:
          "Xem xét cảnh báo phạm vi và hoàn tất Scoped Effectively-Once",
        instruction:
          "Chuyển Delivery Semantics sang `Effectively-Once (Scoped)`, đọc kỹ Scope Boundary Warning màu vàng, rồi bấm `Produce & Deliver` tiếp theo là `Ack Delivery`.",
        recommendedAction:
          "Chọn `Effectively-Once (Scoped)`, giao một thông điệp và bấm `Ack Delivery` để `ackCount >= 1`.",
        observationPrompt:
          "Trong ranh giới khép kín broker + kho trạng thái giao dịch, việc khử trùng lặp và commit offset nguyên tử loại bỏ trùng lặp trạng thái—trong khi cảnh báo nhắc bạn các HTTP API bên ngoài vẫn cần idempotency key.",
      },
    },
    experiments: {
      "ds-exp-at-most-once-loss": {
        title: "Quan sát mất tin âm thầm dưới At-Most-Once",
        hypothesis:
          "Chuyển sang `At-Most-Once`, giao một thông điệp và bấm `Simulate Consumer Crash Before Ack` sẽ làm tăng vĩnh viễn `lostMessages` mà không giao lại.",
        controlsToAdjust: [
          "Delivery Semantics -> At-Most-Once",
          "Produce & Deliver -> Simulate Consumer Crash Before Ack",
        ],
        expectedObservation:
          "`lostMessages` tăng lên `1` và bấm `Produce & Deliver` sẽ tạo ra một thông điệp hoàn toàn mới (`charge-2`) thay vì khôi phục `charge-1`.",
        takeaway:
          "At-Most-Once nhanh và không trùng lặp, nhưng bất kỳ sự cố sập worker nào cũng âm thầm đánh rơi vĩnh viễn các sự kiện đang xử lý.",
      },
      "ds-exp-poison-dlq": {
        title: "Sập lặp lại dưới At-Least-Once định tuyến sang DLQ",
        hypothesis:
          "Sập `maxDeliveryAttempts` (3) lần trên cùng một thông điệp ở chế độ `At-Least-Once` sẽ định tuyến nó sang `dlqMessages` thay vì lặp vô tận.",
        controlsToAdjust: [
          "Delivery Semantics -> At-Least-Once",
          "Lặp lại (Produce & Deliver -> Simulate Consumer Crash Before Ack) 3 lần",
        ],
        expectedObservation:
          "Ở lần sập thứ 3, `dlqMessages` tăng lên `1` và chấm dứt vòng lặp giao lại poison-pill vô tận.",
        takeaway:
          "Việc giao lại At-Least-Once luôn phải bị chặn trần bởi một ranh giới `maxDeliveryAttempts` -> DLQ.",
      },
    },
    challenge: {
      title: "Chứng minh hành vi trùng lặp vs. Scoped Effectively-Once",
      prompt:
        "Trước tiên quan sát ít nhất 1 bản trùng lặp giao lại (`duplicateDeliveries >= 1`) bằng cách làm sập trước ACK ở chế độ `At-Least-Once`; sau đó chuyển sang `Effectively-Once (Scoped)` và hoàn tất một lượt giao có xác nhận.",
      hints: [
        "Ở `At-Least-Once`: bấm `Produce & Deliver`, bấm `Simulate Consumer Crash Before Ack`, rồi bấm `Produce & Deliver` lần nữa để `duplicateDeliveries` đạt 1.",
        "Chuyển sang `Effectively-Once (Scoped)`, bấm `Produce & Deliver`, rồi bấm `Ack Delivery`.",
      ],
      successMessage:
        "Đã làm chủ ngữ nghĩa giao nhận! Bạn đã quan sát trùng lặp giao lại ở At-Least-Once và kiểm chứng Scoped Effectively-Once bên trong ranh giới giao dịch chính xác của nó.",
    },
    nodeExplanations: {
      "broker-ack-state-machine": {
        label: "Máy trạng thái Ack & Giao nhận của Broker",
        role: "Quản lý tiến trình offset commit trước vs. sau ack và các hàng đợi giao lại (`maxDeliveryAttempts = 3`) qua ba chế độ ngữ nghĩa.",
        healthyBehavior:
          "Đẩy offset tiến lên gọn gàng khi `Ack Delivery` mà không mất hay trùng lặp bản ghi trong vận hành không sự cố.",
        failureMode:
          "Khi sập giữa chừng, `at_most_once` đánh rơi các bản ghi chưa ack (`lostMessages`), trong khi `at_least_once` kích hoạt giao lại (`duplicateDeliveries`).",
        tuningTip:
          "Đặt mặc định là `at_least_once` cho các sự kiện nghiệp vụ trọng yếu và ghép mỗi handler của consumer với thao tác ghi bất biến (idempotent).",
      },
      "transactional-idempotency-boundary": {
        label: "Ranh giới Scoped Effectively-Once",
        role: "Kết hợp khử trùng lặp chuỗi producer (`producerId + producerSeq`) với commit nguyên tử offset + trạng thái nội bộ nghiêm ngặt bên trong ranh giới broker/store.",
        healthyBehavior:
          "Ngăn chặn các bước chuyển trạng thái trùng lặp bên trong các pipeline stream-to-stream nội bộ (ví dụ Kafka topic -> trạng thái giao dịch -> Kafka topic).",
        failureMode:
          "Thất bại nếu kỹ sư nhầm tưởng đảm bảo này bao trùm luôn các lời gọi HTTP ngoài, email hay các database phi giao dịch tách biệt.",
        tuningTip:
          "Bất cứ khi nào đi ra ngoài tới các API bên ngoài hoặc DB tách biệt, hãy dùng Transactional Outbox + khử trùng lặp `Idempotency-Key` ở tầng dưới.",
      },
    },
    quiz: {
      "ds-q1": {
        conceptTag: "scoped-effectively-once",
        question:
          "Một nhóm bật giao dịch Kafka / `effectively_once_scoped` trong một consumer đọc `PaymentRequested` và gọi HTTP API bên ngoài của Stripe để trừ tiền thẻ. Khách hàng vẫn có thể bị trừ tiền hai lần khi xảy ra sập hay không?",
        explanation:
          "Scoped effectively-once chỉ bao phủ log của broker và trạng thái giao dịch đồng vị trí; các tác vụ phụ HTTP/email bên ngoài luôn trải nghiệm thực thi At-Least-Once qua các sự cố sập và đòi hỏi idempotency key.",
        options: {
          a: {
            text: "CÓ—scoped effectively-once CHỈ áp dụng bên trong ranh giới broker + kho trạng thái giao dịch; các lời gọi HTTP bên ngoài nằm ngoài giao dịch đó và vẫn cần `Idempotency-Key` của Stripe.",
          },
          b: {
            text: "KHÔNG—giao dịch Kafka tự động hoàn tác (rollback) các lời gọi HTTP API bên thứ ba qua Internet.",
            whyWrong:
              "Broker không thể hoàn tác các tác vụ phụ HTTP ở xa nằm ngoài bộ điều phối giao dịch của nó.",
          },
          c: {
            text: "KHÔNG—vì bật giao dịch sẽ biến HTTP bên ngoài thành At-Most-Once.",
            whyWrong:
              "Nếu worker sập sau khi Stripe thành công nhưng trước khi giao dịch Kafka commit, giao dịch sẽ hủy bỏ và thử gọi lại Stripe.",
          },
          d: {
            text: "CÓ, nhưng chỉ khi payload JSON vượt quá 1 KB.",
            whyWrong:
              "Kích thước payload không định nghĩa ranh giới giao dịch phân tán.",
          },
        },
      },
      "ds-q2": {
        conceptTag: "at-most-once",
        question:
          "Khi nào giao nhận **At-Most-Once** là một lựa chọn kỹ thuật có chủ đích và bảo vệ được?",
        explanation:
          "At-Most-Once tiết kiệm độ trễ ack/retry và đảm bảo không trùng lặp, nên chỉ phù hợp khi việc đánh mất thỉnh thoảng vài thông điệp khi có sự cố là chấp nhận được.",
        options: {
          a: {
            text: "Telemetry lưu lượng lớn, không trọng yếu (ví dụ các metric heartbeat CPU hay bản đồ nhiệt chuột thời gian thực) nơi việc rơi rớt vài mẫu thỉnh thoảng là ổn và chi phí retry là không mong muốn.",
          },
          b: {
            text: "Thanh toán chuyển khoản cho khách hàng và hạch toán sổ cái ngân hàng.",
            whyWrong:
              "Thanh toán tài chính không bao giờ có thể dung thứ việc mất thông điệp âm thầm.",
          },
          c: {
            text: "Lưu trữ hóa đơn thuế phục vụ tuân thủ pháp lý.",
            whyWrong:
              "Bản ghi kiểm toán/tuân thủ đòi hỏi không mất mát âm thầm.",
          },
          d: {
            text: "Bất cứ khi nào bạn muốn không bị rơi thông điệp nào khi worker sập.",
            whyWrong:
              "At-Most-Once chủ động đánh đổi việc không trùng lặp lấy nguy cơ mất tin khi sập.",
          },
        },
      },
      "ds-q3": {
        conceptTag: "at-least-once-pattern",
        question:
          "Tại sao **At-Least-Once + Idempotent Consumer** lại là mẫu kiến trúc chủ lực tiêu chuẩn trong các hệ thống phân tán?",
        explanation:
          "Tách biệt vận chuyển tin cậy (At-Least-Once) khỏi thực thi an toàn trước trùng lặp (tính bất biến của consumer) giúp đạt trạng thái đầu-cuối an toàn qua mọi database và API bên ngoài.",
        options: {
          a: {
            text: "At-Least-Once đảm bảo không mất tin âm thầm qua các lần sập, trong khi tính bất biến của consumer (ví dụ `INSERT ... ON CONFLICT DO NOTHING` trên `event_id`) vô hiệu hóa an toàn các lần giao lại trùng lặp.",
          },
          b: {
            text: "Nó loại bỏ nhu cầu xác nhận (acknowledgment) qua mạng.",
            whyWrong:
              "At-Least-Once phụ thuộc trực tiếp vào các ACK tường minh sau xử lý.",
          },
          c: {
            text: "Nó ép toàn bộ các SaaS API bên ngoài phải chạy Two-Phase Commit.",
            whyWrong:
              "Các API bên ngoài không chạy 2PC; idempotency key tránh hoàn toàn việc dùng 2PC.",
          },
          d: {
            text: "Nó nén payload thông điệp đi 90%.",
            whyWrong:
              "Ngữ nghĩa giao nhận chi phối độ tin cậy chứ không phải tỷ lệ nén.",
          },
        },
      },
      "ds-q4": {
        conceptTag: "producer-idempotence",
        question:
          "`producerId` + số thứ tự đơn điệu `producerSeq` giải quyết vấn đề cụ thể nào trên chặng *từ producer tới broker*?",
        explanation:
          "Producer bất biến (idempotent producer) ngăn chặn bản ghi trùng lặp trong log của broker phát sinh từ việc gọi lại `produce()` khi các gói ACK mạng bị thất lạc.",
        options: {
          a: {
            text: "Nếu broker đã nối thông điệp vào log nhưng gói `ACK` của nó bị rơi trên mạng và producer thử lại, broker nhận ra cặp `(producerId, producerSeq)` trùng lặp và bỏ qua việc ghi đúp vào log.",
          },
          b: {
            text: "Chúng tự động mở rộng số lượng partition của topic trong các đợt tăng lưu lượng.",
            whyWrong:
              "Số thứ tự dùng để khử trùng lặp retry chứ không mở rộng partition.",
          },
          c: {
            text: "Chúng đảm bảo consumer không bao giờ cần phân tích schema thông điệp.",
            whyWrong:
              "Siêu dữ liệu chuỗi thứ tự không thay thế việc phân tích schema.",
          },
          d: {
            text: "Chúng đảm bảo các HTTP webhook bên ngoài chỉ thực thi duy nhất một lần.",
            whyWrong:
              "ID chuỗi của producer dừng ở log của broker và không chi phối các lời gọi HTTP ngoài ở tầng dưới.",
          },
        },
      },
      "ds-q5": {
        conceptTag: "two-generals-reality",
        question:
          "Trong mô hình giáo dục này, `worker-1` xử lý `charge-1` và bị sập *sau khi* cập nhật một billing API bên ngoài nhưng *trước khi* gọi `ack()`. Dưới chế độ `at_least_once`, chuyện gì xảy ra tiếp theo?",
        explanation:
          "Sập ngay trong khoảng trống giữa tác vụ phụ bên ngoài và lệnh ACK tới broker chính là lý do vì sao các consumer At-Least-Once bắt buộc phải bất biến (idempotent).",
        options: {
          a: {
            text: "Broker giao lại `charge-1` (`duplicateDeliveries` tăng lên); trừ khi billing API khử trùng lặp qua idempotency key, tác vụ phụ sẽ chạy hai lần.",
          },
          b: {
            text: "Broker phát hiện lời gọi API bên ngoài qua TCP và tự động commit `charge-1`.",
            whyWrong:
              "Broker hoàn toàn không có khả năng quan sát các lời gọi API bên ngoài của worker trước khi nhận ACK.",
          },
          c: {
            text: "Broker tăng `lostMessages` và bỏ qua `charge-1`.",
            whyWrong:
              "Bỏ qua khi chưa có ACK xảy ra ở `at_most_once`, không phải `at_least_once`.",
          },
          d: {
            text: "Consumer tạm dừng mãi mãi cho tới khi người vận hành sửa thủ công file offset.",
            whyWrong:
              "Sau khi phát hiện hết hạn thuê/sập, broker xếp hàng lại để giao lại tối đa tới `maxDeliveryAttempts`.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Các pipeline Read-Process-Write của Kafka Streams",
        scenario:
          "Một job tổng hợp đọc các lượt click thô từ `clicks-topic`, cập nhật trạng thái RocksDB và ghi số đếm theo cửa sổ thời gian vào `hourly-stats-topic`.",
        whyItFits:
          "Mọi thứ nằm trọn trong ranh giới giao dịch của Kafka (producer bất biến + offset nguyên tử + kho trạng thái changelog), giúp Scoped Effectively-Once thực sự phát huy hiệu lực.",
      },
      {
        system: "Bộ điều phối Webhook của Stripe / Adyen",
        scenario:
          "Các worker thanh toán kéo sự kiện qua các hàng đợi At-Least-Once và gọi API của đối tác bên ngoài kèm theo header `Idempotency-Key`.",
        whyItFits:
          "Các HTTP endpoint bên ngoài nằm ngoài giao dịch của broker, vì vậy At-Least-Once + idempotency key tường minh giúp ngăn chặn xử lý kép một cách an toàn.",
      },
    ],
    tradeOffs: {
      pros: [
        "Scoped Effectively-Once loại bỏ gọn gàng tình trạng trùng lặp kho trạng thái trong các pipeline stream-to-stream khép kín.",
        "Tách bạch tường minh At-Most-Once vs. At-Least-Once cho phép các đội ngũ khớp chi phí độ tin cậy với mức độ trọng yếu nghiệp vụ.",
      ],
      cons: [
        "Giao dịch của broker làm tăng độ trễ vòng lặp tới bộ điều phối và chi phí đệm cho consumer `read_committed`.",
        "Hiểu sai ranh giới của 'exactly-once' dẫn tới các lỗi nghiêm trọng khi gọi HTTP API bên ngoài mà thiếu idempotency.",
      ],
      useWhen:
        "Dùng `at_least_once` + tính bất biến của consumer ở mọi nơi theo mặc định; bật `effectively_once_scoped` cho các bộ xử lý luồng thuần broker-to-broker.",
      avoidWhen:
        "Không bao giờ chỉ dựa vào giao dịch của broker để bảo vệ các API bên ngoài phi giao dịch, email hay cổng SMS.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Máy trạng thái ngữ nghĩa giao nhận giáo dục—KHÔNG phải Apache Kafka thật—mô hình hóa một partition đơn với `at_most_once`, `at_least_once` và `effectively_once_scoped` cùng `maxDeliveryAttempts = 3`.",
        "`effectively_once_scoped` mô hình hóa khử trùng lặp `(producerId, producerSeq)` và commit nguyên tử offset/trạng thái nghiêm ngặt bên trong ranh giới broker + kho trạng thái giao dịch.",
      ],
      limitations: [
        "KHÔNG cung cấp giao nhận chính xác một lần toàn cục qua các HTTP webhook bên ngoài tùy ý, email hay các API bên thứ ba phi giao dịch.",
        "Không mô phỏng các đánh dấu two-phase commit của Kafka Transaction Coordinator (`ABORT`/`COMMIT`), `isolation.level=read_committed` hay phân tách split-brain qua mạng (`epoch`).",
      ],
      disclaimer:
        "Mô phỏng giáo dục: 'effectively_once_scoped' CHỈ giữ nguyên hiệu lực bên trong ranh giới broker + kho trạng thái giao dịch; các tác vụ phụ bên ngoài vẫn đòi hỏi idempotency key phía consumer.",
    },
    references: {
      "ref-confluent-eos": {
        title:
          "Ngữ nghĩa Exactly-Once là khả thi: Cách Apache Kafka thực hiện điều đó",
        note: "Chi tiết về producer bất biến, commit offset giao dịch và phạm vi chính xác của EOS dạng read-process-write.",
      },
      "ref-ddia-ch11": {
        title:
          "Designing Data-Intensive Applications — Chương 11: Xử lý luồng (Chịu lỗi & Tính bất biến)",
        note: "Giải thích chặt chẽ lý do tại sao exactly-once toàn cục qua các tác vụ phụ bên ngoài là bất khả thi nếu không có tính bất biến.",
      },
    },
  },

  // =========================================================================
  // 40. Dead Letter Queues & Retries
  // =========================================================================
  "t5-40-dead-letter-queues-and-retries": {
    title: "Dead Letter Queues & Retries",
    subtitle:
      "Cách ly các lỗi poison-pill để việc thử lại có giới hạn không bao giờ làm đói các job khỏe mạnh",
    summary:
      "Ngăn chặn các webhook tầng dưới bị lỗi và thông điệp poison-pill làm kẹt vĩnh viễn hàng đợi chính của bạn bằng cách đặt giới hạn số lần thử giao và chuyển các lỗi cạn lượt thử vào một Dead Letter Queue (DLQ).",
    learningObjectives: [
      "Nhận diện **bài toán poison-pill**, nơi một thông điệp lỗi vĩnh viễn tự xếp hàng lại vô tận và làm đói thông lượng của hàng đợi khỏe mạnh.",
      "Minh họa cách đặt giới hạn retry (`maxDeliveryAttempts = 3`) và bật **Dead Letter Queue (`dlqEnabled = true`)** giúp cách ly gọn gàng các lỗi dai dẳng.",
      "Thiết kế quy trình vận hành DLQ an toàn: cảnh báo, kiểm tra nguyên nhân gốc rễ, sửa payload và bơm lại (redrive) về hàng đợi chính.",
    ],
    theorySections: {
      "dlq-poison-pill-starvation": {
        heading: "Retry có giới hạn và Chế độ lỗi Poison-Pill",
        summary:
          "Thử lại các lỗi thoáng qua giúp chữa lành những trục trặc nhất thời, nhưng thử lại không giới hạn với các lỗi vĩnh viễn sẽ biến một job hỏng thành sự cố sập toàn bộ hàng đợi.",
        body: "Khi `worker-dispatch` gửi webhook tới một `webhook-target` thiếu ổn định (`failureProbability = 0.55` khi bật lỗi tầng dưới), các lỗi thoáng qua thường có thể thành công ở lần thử thứ 2 hoặc thứ 3. Tuy nhiên, nếu một payload gây ra lỗi schema 400 tất định hoặc `webhook-target` tiếp tục lỗi liên tiếp, việc **thử lại không giới hạn** (hoặc tắt cách ly DLQ) sẽ khiến đúng cái job lỗi đó quay vòng trở lại `jobs-queue` mãi mãi. Đây chính là **bài toán poison-pill**: các thông điệp lỗi chiếm dụng slot của worker, làm phình độ sâu `jobs-queue`, nhân bội tải tầng dưới (khuếch đại `3x` dưới 3 lần thử) và làm đói các job khỏe mạnh.",
        keyPoints: [
          "Lỗi thoáng qua (503, network timeout) hưởng lợi từ retry có giới hạn kèm exponential backoff + jitter.",
          "Lỗi tất định (400 Bad Request, JSON sai định dạng, thiếu khóa ngoại) nên fail-fast thẳng sang DLQ thay vì lãng phí các lượt thử lại.",
          "Với `retriesEnabled = true`, `jobs-queue` cho phép tối đa `maxDeliveryAttempts = 3` lần thử trước khi bỏ cuộc.",
        ],
      },
      "dlq-quarantine-and-redrive": {
        heading: "Cách ly bằng Dead Letter Queue và Redrive an toàn",
        summary:
          "Bật DLQ giúp chuyển các lỗi đã cạn lượt thử ra khỏi đường dẫn nóng chính vào một hàng đợi kiểm tra cô lập mà không làm mất dữ liệu âm thầm.",
        body: "Khi `dlqEnabled` được BẬT trong `jobs-queue`, bất kỳ thông điệp nào vượt quá `maxDeliveryAttempts` đều bị trục xuất khỏi hàng đợi chính và chuyển hướng vào **Dead Letter Queue** (`dlqRouted` tăng lên). Trong khi đó, `jobs-queue` vẫn thông thoáng và `worker-dispatch` tiếp tục giao các webhook khỏe mạnh. Khác với việc đơn giản vứt bỏ các job lỗi, DLQ bảo tồn nguyên vẹn payload gốc, lý do lỗi, số lần thử và dấu thời gian để kỹ sư kiểm tra sự cố, sửa lỗi hoặc chờ `webhook-target` phục hồi, rồi **redrive** các thông điệp đã cách ly quay trở lại `jobs-queue`.",
        keyPoints: [
          "DLQ cô lập các job bị lỗi *mà không* âm thầm xóa mất các sự kiện không thể tự phục hồi của khách hàng.",
          "Luôn đính kèm siêu dữ liệu (`firstFailureAt`, `lastErrorCode`, `attemptCount`) vào các gói tin DLQ để phục vụ gỡ lỗi.",
          "Không bao giờ tự động redrive một DLQ một cách mù quáng theo vòng lặp vô tận—chỉ redrive sau khi xác nhận nguyên nhân gốc rễ đã được giải quyết.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "DLQ & Retries",
    },
    guidedSteps: {
      "dlq-step-1": {
        title: "Quan sát Poison-Pill Retries khi tắt DLQ",
        instruction:
          "Chạy kịch bản cơ sở (`90 RPS`, `retriesEnabled = true`, `downstreamFailureEnabled = true`, `dlqEnabled = false`) và quan sát `jobs-queue`.",
        recommendedAction:
          "Khởi chạy mô phỏng với DLQ đang tắt và quan sát các lượt giao webhook lỗi thử lại tới 3 lần mà không được cách ly.",
        observationPrompt:
          "Với `dlqEnabled = false`, các lỗi cạn lượt thử bị đánh rơi hoặc quay vòng mà không đi vào Dead Letter Queue để kiểm tra, và `dlqRouted` giữ nguyên ở `0`.",
      },
      "dlq-step-2": {
        title: "Bật cách ly DLQ cho các lượt Retry đã cạn",
        instruction:
          "Bật công tắc `DLQ` (`dlqEnabled = true`) trong khi vẫn giữ Downstream Failure hoạt động, sau đó đặt lại chỉ số và chờ 25+ request hoàn tất.",
        recommendedAction:
          "Bật DLQ, đặt lại chỉ số và quan sát `dlqRouted` tăng lên >= 3 khi các thông điệp thất bại cả 3 lần thử được cách ly gọn gàng.",
        observationPrompt:
          "Các request khỏe mạnh hoàn tất bình thường trong khi các lỗi dai dẳng đủ 3 lần trượt chuyển gọn sang DLQ (`dlqRouted >= 3`) thay vì làm nghẽn `jobs-queue`.",
      },
      "dlq-step-3": {
        title: "So sánh Retries ON vs. Retries OFF và chữa lành tầng dưới",
        instruction:
          "Thử tắt `Retries` (`maxDeliveryAttempts = 1`) so với bật (`3`), sau đó tắt Downstream Failure để mô phỏng webhook phục hồi.",
        recommendedAction:
          "So sánh tốc độ tăng `dlqRouted` khi Retries OFF vs. ON, rồi tắt Downstream Failure để kiểm chứng trạng thái ổn định không còn DLQ mới.",
        observationPrompt:
          "Tắt retry đẩy mọi lỗi xác suất 55% thoáng qua thẳng vào DLQ ngay lập tức, trong khi 3 lần thử cứu được ~83% (`1 - 0.55^3`) các lỗi thoáng qua trước khi cách ly ~16.6% còn lại!",
      },
    },
    experiments: {
      "dlq-exp-retry-rescue-math": {
        title: "Hiệu ứng giải cứu xác suất của Retry có giới hạn",
        hypothesis:
          "Trước tỷ lệ lỗi độc lập 55%, `retriesEnabled = false` (1 lần thử) chuyển ~55% lưu lượng sang DLQ, trong khi `retriesEnabled = true` (3 lần thử) giảm tỷ lệ chuyển sang DLQ xuống `0.55^3 ≈ 16.6%`.",
        controlsToAdjust: [
          "DLQ -> ON, Downstream Failure -> ON",
          "So sánh Retries -> OFF (1 lần thử) vs. ON (3 lần thử)",
        ],
        expectedObservation:
          "`dlqRouted` tăng nhanh hơn 3 lần khi Retries OFF, chứng minh retry có giới hạn giải cứu sự chập chờn thoáng qua trong khi DLQ bắt lấy các lỗi dai dẳng.",
        takeaway:
          "Kết hợp số lần retry ngắn có giới hạn (`2–3` lần kèm backoff+jitter) cho các trục trặc nhất thời với một DLQ để hứng các lỗi kéo dài.",
      },
      "dlq-exp-downstream-recovery": {
        title: "Phục hồi tầng dưới giúp chấm dứt dòng chảy vào DLQ",
        hypothesis:
          "Tắt `Downstream Failure` hạ xác suất lỗi của `webhook-target` từ `0.55` xuống `0`, chặn đứng ngay lập tức mọi lượt định tuyến mới vào DLQ.",
        controlsToAdjust: ["DLQ -> ON", "Chuyển Downstream Failure -> OFF"],
        expectedObservation:
          "`dlqRouted` ngừng tăng và tỷ lệ thành công hoàn tất tiến về 100%, biểu thị thời điểm an toàn để redrive các thông điệp đã cách ly trước đó từ DLQ.",
        takeaway:
          "Chỉ redrive các mục trong DLQ sau khi xác nhận sức khỏe tầng dưới đã ổn hoặc đã triển khai bản vá schema từng gây ra các lần từ chối ban đầu.",
      },
    },
    challenge: {
      title: "Cách ly các lỗi Webhook cạn lượt thử vào DLQ",
      prompt:
        "Bật Dead Letter Queue (`dlqEnabled = true`) trong lúc `webhook-target` gặp sự cố và để ít nhất 25 request hoàn tất với tối thiểu 3 thông điệp được định tuyến an toàn sang DLQ.",
      hints: [
        "Bật công tắc `DLQ` (`dlqEnabled = true`) và giữ `Downstream Failure` đang kích hoạt.",
        "Chờ cho đến khi có ít nhất 25 request hoàn tất và `dlqRouted >= 3` (nếu muốn tích lũy DLQ nhanh hơn, bạn có thể thử tắt Retries hoặc đợi vài giây khi bật Retries).",
      ],
      successMessage:
        "Đã kiểm chứng cách ly DLQ! Các lỗi cạn lượt thử đã được chuyển gọn sang Dead Letter Queue mà không làm đình trệ lưu lượng khỏe mạnh của hàng đợi.",
    },
    nodeExplanations: {
      "jobs-queue": {
        label: "Hàng đợi chính / Queue + DLQ",
        role: "Hàng đợi thông điệp có giới hạn (`maxQueueDepth = 48`) thực thi `maxDeliveryAttempts` (`3` khi bật retry, `1` khi tắt retry) và tùy chọn trục xuất sang DLQ.",
        healthyBehavior:
          "Xếp hàng lại các lỗi thoáng qua tối đa tới `maxDeliveryAttempts` và cách ly các thông điệp cạn lượt thử vào DLQ (`dlqEnabled = true`) để bảo vệ độ trễ hàng đợi chính.",
        failureMode:
          "Nếu thiếu DLQ hoặc trần số lần thử, các thông điệp poison-pill sẽ tái chế vô tận hoặc biến mất âm thầm không thể kiểm toán.",
        tuningTip:
          "Ghép định tuyến DLQ với một cảnh báo PagerDuty/Slack tức thì khi `dlq_depth > 0` để các lỗi không bao giờ bị lãng quên trong kho lưu trữ lạnh.",
      },
      "worker-dispatch": {
        label: "Webhook Workers",
        role: "Nhóm 6 worker (chi phí điều phối `8 ms`) kéo job từ `jobs-queue` và gọi tới `webhook-target`.",
        healthyBehavior:
          "Duy trì mượt mà 90+ RPS khi các lỗi thoáng qua hoặc thành công khi thử lại hoặc thoát nhanh sang DLQ.",
        failureMode:
          "Toàn bộ 6 slot worker bị chiếm sạch bởi các vòng lặp retry nếu trần thử lại đặt quá cao hoặc các lời gọi tầng dưới bị treo vì thiếu timeout chặt.",
        tuningTip:
          "Tách các hàng đợi thử lần đầu nhanh khỏi các topic/hàng đợi retry có độ trễ để các lần thử lại chờ backoff chậm không chặn đường các lượt đến mới tinh.",
      },
      "webhook-target": {
        label: "Webhook bên ngoài",
        role: "HTTP endpoint bên thứ ba thiếu ổn định (độ trễ `~12 ms`, xác suất lỗi `55%` khi bật Downstream Failure).",
        healthyBehavior:
          "Trả về phản hồi `2xx` đều đặn khi đã khỏe mạnh, cho phép thông lượng bình thường và không tích tụ DLQ.",
        failureMode:
          "Sự cố 5xx/4xx kéo dài kích hoạt khuếch đại retry (`lên tới 3x`) trên các worker trừ khi có retry giới hạn và circuit breaker/DLQ chặn phạm vi ảnh hưởng.",
        tuningTip:
          "Đính kèm một header `Idempotency-Key` trên mọi lần gửi webhook để việc thử lại sau một read timeout không bao giờ gây ra hành động trùng lặp phía merchant.",
      },
    },
    quiz: {
      "dlq-q1": {
        conceptTag: "poison-pill",
        question:
          "**Thông điệp poison-pill** trong một pipeline hàng đợi bất đồng bộ là gì, và tại sao nó nguy hiểm nếu thiếu DLQ?",
        explanation:
          "Nếu thiếu giới hạn số lần thử và cách ly sang DLQ, một thông điệp poison-pill đơn lẻ có thể quay các worker ở mức 100% CPU mãi mãi và làm nghẽn lưu lượng khỏe mạnh của hàng đợi.",
        options: {
          a: {
            text: "Một thông điệp sai định dạng hoặc không thể xử lý vĩnh viễn bị thất bại ở mọi lần thử giao, ngốn vô tận năng lực worker và chặn đứng các job khỏe mạnh phía sau nó.",
          },
          b: {
            text: "Một thông điệp được mã hóa bằng TLS 1.3.",
            whyWrong:
              "TLS bảo vệ an toàn đường truyền và không liên quan tới các payload job bị lỗi hay không xử lý được.",
          },
          c: {
            text: "Bất kỳ thông điệp nào lớn hơn 512 byte.",
            whyWrong:
              "Các thông điệp lớn bình thường vẫn xử lý trơn tru; poison pill đặc trưng là những thông điệp thất bại lặp đi lặp lại.",
          },
          d: {
            text: "Một thông điệp đến khi `totalLag` bằng 0.",
            whyWrong:
              "Poison pill gây ra tăng số lần retry và tăng lag chứ không phải chỉ xuất hiện lúc lag bằng 0.",
          },
        },
      },
      "dlq-q2": {
        conceptTag: "retry-vs-nonretryable",
        question:
          "Một webhook worker nhận được mã HTTP `400 Bad Request: missing customer_id` từ `webhook-target`. Nó nên thử lại 5 lần với exponential backoff hay chuyển thẳng sang DLQ?",
        explanation:
          "Hãy phân loại lỗi cẩn thận: thử lại các lỗi thoáng qua (`503`, `429`, timeout) tới một giới hạn trần, và đẩy thẳng các lỗi kiểm tra dữ liệu `4xx` vĩnh viễn sang DLQ.",
        options: {
          a: {
            text: "Chuyển thẳng sang DLQ—lỗi kiểm tra schema 400 mang tính tất định và sẽ thất bại giống hệt nhau ở mọi lần thử lại, gây lãng phí năng lực worker.",
          },
          b: {
            text: "Thử lại 50 lần vì mọi mã trạng thái HTTP đều chỉ mang tính thoáng qua.",
            whyWrong:
              "Các lỗi 4xx từ phía client/schema (ngoại trừ 408/429) là lỗi tất định mà việc thử lại không thể sửa được.",
          },
          c: {
            text: "Xác nhận thông điệp là `200 OK` và âm thầm vứt bỏ payload đó đi.",
            whyWrong:
              "Âm thầm bỏ qua các sự kiện lỗi phá vỡ khả năng kiểm toán; DLQ bảo tồn chúng để sửa chữa.",
          },
          d: {
            text: "Xóa hàng đợi chính và tạo lại nó.",
            whyWrong:
              "Tạo lại hàng đợi chính sẽ phá hủy các thông điệp khỏe mạnh không liên quan.",
          },
        },
      },
      "dlq-q3": {
        conceptTag: "retry-amplification",
        question:
          "Tại sao việc đặt mù quáng `maxDeliveryAttempts = 20` trên một webhook tầng dưới vốn đang quá tải lại làm sự cố sập tệ hại hơn?",
        explanation:
          "Giữ trần retry khiêm tốn (`2–5`), thêm exponential backoff + jitter, và ngắt mạch (circuit breaker) hoặc cách ly sang DLQ trong các sự cố kéo dài.",
        options: {
          a: {
            text: "Mỗi request lỗi biến thành tối đa 20 lần thử lại, tạo ra sự khuếch đại retry gấp 20 lần đè bẹp hệ thống tầng dưới đang vật lộn lâu hơn nữa.",
          },
          b: {
            text: "Nó làm giảm tải CPU trên server tầng dưới đi 20 lần.",
            whyWrong:
              "Các lượt retry *nhân bội* tốc độ request đi vào mục tiêu tầng dưới.",
          },
          c: {
            text: "Nó tự động sửa các payload JSON sai định dạng ở lần thử thứ #10.",
            whyWrong:
              "Việc thử lại không làm biến đổi hay sửa chữa các payload bị hỏng.",
          },
          d: {
            text: "Nó biến At-Least-Once thành At-Most-Once.",
            whyWrong:
              "Trần retry cao vẫn giữ nguyên là At-Least-Once đồng thời phóng đại cực độ các cơn bão retry.",
          },
        },
      },
      "dlq-q4": {
        conceptTag: "dlq-operations",
        question:
          "Bảng điều khiển trực chiến của bạn cảnh báo có 420 thông điệp đã rơi vào `orders.dlq` trong 10 phút qua do một đối tác tầng dưới gặp lỗi schema ngắn hạn (nay đã được sửa). Bước khôi phục nào an toàn nhất?",
        explanation:
          "DLQ là khu vực cách ly tạm thời chứ không phải thùng rác: kiểm tra nguyên nhân gốc rễ, xác minh tính bất biến, sửa lỗi tầng dưới và bơm lại từ từ.",
        options: {
          a: {
            text: "Kiểm tra các lỗi mẫu trong DLQ để xác nhận bản vá đã có hiệu lực, sau đó redrive có giới hạn tốc độ 420 thông điệp đó về hàng đợi chính đồng thời kiểm chứng tính bất biến của consumer.",
          },
          b: {
            text: "Xóa sạch vĩnh viễn `orders.dlq` mà không cần đọc.",
            whyWrong:
              "Xóa bỏ các thông điệp DLQ chưa được kiểm tra gây mất dữ liệu khách hàng vĩnh viễn.",
          },
          c: {
            text: "Bắn đồng loạt toàn bộ 420 thông điệp cộng thêm 100k log lịch sử cùng lúc mà không giới hạn tốc độ.",
            whyWrong:
              "Redrive không điều tiết có thể gây ra một đợt quá tải thứ cấp lên service vừa mới phục hồi.",
          },
          d: {
            text: "Để mặc `orders.dlq` không giám sát mãi mãi.",
            whyWrong:
              "Một DLQ thiếu cảnh báo và quy trình redrive chẳng qua chỉ là cách làm mất dữ liệu âm thầm chậm hơn.",
          },
        },
      },
      "dlq-q5": {
        conceptTag: "partitioned-log-dlq",
        question:
          "Trong một log một partition có thứ tự nghiêm ngặt (như Kafka), đánh đổi tinh tế nào phát sinh khi bạn chuyển hướng một thông điệp bị lỗi sang DLQ?",
        explanation:
          "Trong các log có thứ tự, bạn phải chọn giữa **chặn partition** (tạm dừng #6 cho tới khi #5 thành công, giữ thứ tự nghiêm ngặt theo khóa nhưng chịu tắc nghẽn đầu hàng) hoặc **chuyển hướng sang DLQ** (giữ thông lượng tiếp tục chạy trong khi đánh dấu các khóa bị sai thứ tự).",
        options: {
          a: {
            text: "Đẩy thông điệp #5 sang DLQ cho phép thông điệp #6 (ví dụ `OrderShipped` của cùng một khóa) tiến lên trước #5 (`OrderCreated`), làm vỡ thứ tự theo khóa trừ khi được xử lý cẩn thận.",
          },
          b: {
            text: "Gửi một thông điệp sang DLQ sẽ format toàn bộ đĩa của broker.",
            whyWrong:
              "DLQ là các topic/hàng đợi bình thường và không bao giờ format đĩa.",
          },
          c: {
            text: "Log phân mảnh cấm consumer ghi sang bất kỳ topic thứ hai nào.",
            whyWrong:
              "Consumer thường xuyên produce các bản ghi thất bại sang một DLQ topic.",
          },
          d: {
            text: "Chuyển hướng #5 tự động xóa các thông điệp #1–#4.",
            whyWrong: "Các offset đã commit trước đó không bị ảnh hưởng.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Chính sách Redrive của AWS SQS (`maxReceiveCount` -> DLQ)",
        scenario:
          "Sau `maxReceiveCount = 3` lần xử lý thất bại, SQS tự động di chuyển thông điệp sang một hàng đợi `*-dlq` được chỉ định.",
        whyItFits:
          "Ngăn chặn poison pill vắt kiệt concurrency của Lambda/ECS worker trong khi bảo tồn payload lỗi để kiểm tra qua cảnh báo CloudWatch và redrive chỉ với một cú nhấp trên console.",
      },
      {
        system: "Retry Topic không chặn + DLQ của Uber / Confluent Kafka",
        scenario:
          "Các sự kiện lỗi đi qua các topic thử lại có độ trễ lũy tiến (`retry-30s -> retry-5m -> dlq`) trước khi đáp xuống khu cách ly lạnh.",
        whyItFits:
          "Tránh làm nghẽn các partition khỏe mạnh trong các sự cố gián đoạn thoáng qua đồng thời thực thi số lần thử có giới hạn và khả năng kiểm toán đầy đủ.",
      },
    ],
    tradeOffs: {
      pros: [
        "Bảo vệ thông lượng hàng đợi khỏe mạnh và nhóm worker khỏi các vòng lặp retry poison-pill vô tận.",
        "Bảo tồn các payload bị lỗi và siêu dữ liệu lỗi phục vụ gỡ lỗi sau sự cố và phát lại an toàn.",
      ],
      cons: [
        "Có thể làm vỡ thứ tự nghiêm ngặt theo từng thực thể khi các sự kiện sau của cùng khóa đi tiếp trong lúc sự kiện trước còn nằm trong DLQ.",
        "Đòi hỏi kỷ luật vận hành (giám sát, chính sách lưu giữ, công cụ redrive) nếu không DLQ sẽ âm thầm biến thành nghĩa địa dữ liệu.",
      ],
      useWhen:
        "Bất kỳ pipeline hàng đợi production nào xử lý các API bên ngoài, schema đang tiến hóa hoặc đầu vào người dùng không đáng tin cậy nơi từng thông điệp đơn lẻ có thể lỗi lặp lại.",
      avoidWhen:
        "Thứ tự toàn cục/theo từng khóa nghiêm ngặt cấm bỏ qua bất kỳ một bản ghi lỗi đơn lẻ nào (nơi việc tạm dừng/ngắt mạch partition được ưu tiên hơn nhảy cóc sang DLQ).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES cấu hình `jobs-queue` (`maxQueueDepth = 48`) với `maxDeliveryAttempts = 3` khi bật retry (`1` khi tắt) và xác suất lỗi của `webhook-target` là `0.55` khi kích hoạt Downstream Failure.",
        "Giả định xếp hàng lại ngay lập tức khi lỗi mà không mô hình hóa các hàng đợi chờ exponential backoff giữa các lần thử lại.",
      ],
      limitations: [
        "Không mô hình hóa các retry topic có độ trễ tách biệt (`retry-5s`, `retry-60s`), bộ đếm ngủ `backoff + jitter` hay thao tác redrive của người vận hành từ DLQ ngược về `jobs-queue`.",
        "Không phân biệt các lỗi 4xx tất định với các timeout 5xx thoáng qua ở `webhook-target`.",
      ],
      disclaimer:
        "Mô hình DES giáo dục minh họa retry có giới hạn và cách ly DLQ; các hệ thống production kết hợp DLQ với exponential backoff + jitter và các quy trình redrive tường minh.",
    },
    references: {
      "ref-aws-sqs-dlq": {
        title: "Dead-Letter Queues & Chính sách Redrive của Amazon SQS",
        note: "Bao gồm `maxReceiveCount`, cô lập poison-pill và các quy trình redrive DLQ an toàn.",
      },
      "ref-eip-dead-letter": {
        title: "Enterprise Integration Patterns — Kênh Dead Letter",
        note: "Mẫu messaging chuẩn mực định nghĩa các kênh cách ly cho thông điệp không thể giao hoặc không hợp lệ.",
      },
    },
  },
};
