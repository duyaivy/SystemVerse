import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_03_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 17. Caching Fundamentals
  // =========================================================================
  "t3-17-caching-fundamentals": {
    title: "Nguyên lý Caching",
    subtitle: "Khai thác tính cục bộ theo thời gian trong bộ nhớ nhanh để bảo vệ tầng lưu trữ gốc chậm",
    summary:
      "Hiểu lý do phục vụ các lượt đọc lặp lại từ RAM giúp giảm mạnh độ trễ p95 và nhân bội thông lượng hiệu dụng của hệ thống, cũng như vì sao chỉ một mức giảm nhỏ ở cache hit ratio lại gây bùng nổ tải lên database.",
    learningObjectives: [
      "Tính được độ trễ trung bình hiệu dụng và mức giảm tải cho origin từ một cache hit ratio và miss penalty cho trước.",
      "Giải thích được vì sao tính cục bộ theo thời gian (temporal locality) và phân phối truy cập lệch Zipfian giúp một cache RAM nhỏ đạt hiệu quả vượt trội.",
      "Chứng minh được việc mất tầng cache sẽ phơi bày ngưỡng chịu tải đồng thời thấp hơn của database gốc dưới lưu lượng đọc ổn định như thế nào.",
    ],
    theorySections: {
      "cf-locality-and-speed": {
        heading: "Phân cấp bộ nhớ và Tính cục bộ theo thời gian",
        summary:
          "Caching đặt một tầng bộ nhớ nhỏ có độ trễ thấp phía trước tầng lưu trữ bền vững vì workload thực tế liên tục đọc lặp lại cùng một tập key nóng.",
        body: "Phục vụ một bản ghi từ cache trong bộ nhớ như Redis (`redis-cache`, thời gian xử lý ~2 ms) nhanh hơn hàng chục lần so với truy vấn database lưu trên đĩa (`pg-primary`, thời gian xử lý trung bình ~42 ms với 4 slot đồng thời). Caching phát huy tác dụng vì traffic thực tế hiếm khi truy cập các key một cách đồng đều: dưới phân phối lệch Zipfian hoặc Pareto, một phần rất nhỏ các mục phổ biến—trang sản phẩm, phiên người dùng, bài đăng xu hướng—chiếm đại đa số lượt đọc (tính cục bộ theo thời gian). Trong bài lab này, `pg-primary` tự thân chỉ chịu được tối đa ~95 RPS (4 slot / 42 ms). Đặt `redis-cache` phía trước với hit ratio ~85% sẽ giảm lưu lượng về origin xuống còn ~27 RPS ở mức tải tổng 180 RPS, giữ độ trễ p95 thoải mái dưới 65 ms.",
        keyPoints: [
          "Độ trễ hiệu dụng tuân theo công thức: T_avg = H × T_hit + (1 - H) × T_miss, trong đó H là cache hit ratio.",
          "Caching đánh đổi một lượng dung lượng RAM vừa phải và tính nhất quán cuối cùng (eventual consistency) để đổi lấy bước nhảy vọt về thông lượng đọc và tail latency.",
          "Độ lệch hot-key (ví dụ 85% lượt đọc nhắm vào 25% không gian key) giúp một cache nhỏ che chắn hiệu quả cho database lớn hơn nhiều.",
        ],
      },
      "cf-miss-amplification": {
        heading: "Vì sao sụt giảm Hit Ratio khuếch đại tải Database phi tuyến",
        summary:
          "Tải trên database tỷ lệ thuận với tỷ lệ miss (1 - H), nghĩa là mức giảm tưởng chừng nhỏ ở hit ratio có thể nhân lên nhiều lần lưu lượng về origin.",
        body: "Các kỹ sư thường hiểu nhầm rằng hit ratio giảm từ 95% xuống 85% chỉ là suy giảm nhẹ 10%. Thực tế, tải về origin phụ thuộc vào miss ratio `(1 - H)`: tăng từ 5% miss lên 15% miss đồng nghĩa số truy vấn vào database tăng gấp ba lần (3x tải origin!). Ở mức 360 RPS, hit ratio 85% chỉ gửi ~54 RPS tới `pg-primary`—vẫn hoàn toàn khỏe mạnh—trong khi một cache lạnh hoặc bị crash sẽ đẩy toàn bộ 360 RPS thẳng vào `pg-primary` (ngưỡng ~95 RPS), lập tức lấp đầy hàng đợi 16 slot và kéo theo timeout cùng lỗi HTTP 503.",
        keyPoints: [
          "Origin RPS = Tổng Read RPS × (1 - Hit Ratio): mỗi điểm phần trăm bị mất ở vùng hit ratio cao đều gây tác động lớn bất cân xứng.",
          "Sự cố mất cache biến một workload 180 RPS bình thường thành kịch bản bão hòa origin ngay lập tức nếu DB không được cấp phát dư cho 100% miss traffic.",
          "Luôn theo dõi song song cả cache hit ratio lẫn mức độ bão hòa của origin phía sau thay vì nhìn chỉ số cache một cách cô lập.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Hit Ratio >= 70%",
    },
    guidedSteps: {
      "cf-step-1": {
        title: "Quan sát trạng thái ổn định khi cache ấm ở 180 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 180 RPS và quan sát request đi từ `app-tier` vào `redis-cache`, chỉ những cache miss mới đi tiếp tới `pg-primary`.",
        recommendedAction: "Để ít nhất 25 request hoàn tất ở 180 RPS và kiểm tra cache hit ratio cùng độ trễ p95.",
        observationPrompt:
          "Sau khi khởi động lạnh nạp xong tập dữ liệu nóng (working set), hit ratio vượt ngưỡng 70–80%, giữ `pg-primary` tải nhẹ và p95 dưới 65 ms.",
      },
      "cf-step-2": {
        title: "Tăng tải lên 360 RPS khi Cache khỏe mạnh",
        instruction:
          "Nâng lưu lượng lên 360 RPS—gần gấp 4 lần công suất thô của `pg-primary`—và kiểm chứng cách cache hấp thụ phần lớn tải đọc.",
        recommendedAction: "Chọn mức preset 360 RPS và quan sát mức sử dụng `pg-primary` so với hit ratio của `redis-cache`.",
        observationPrompt:
          "Vì ~80%+ lượt đọc kết thúc tại `redis-cache` chỉ trong tổng ~10 ms, `pg-primary` chỉ phải xử lý phần miss còn lại mà không bị tràn hàng đợi.",
      },
      "cf-step-3": {
        title: "Mô phỏng sự cố sập node Cache",
        instruction:
          "Kích hoạt crash trên node `redis-cache` ở mức 180 RPS để quan sát tác động khi mất tầng cache, sau đó khôi phục lại để vượt qua thử thách.",
        recommendedAction: "Crash `redis-cache`, theo dõi tỷ lệ lỗi tăng vọt, rồi khôi phục `redis-cache` và reset để làm ấm lại cache.",
        observationPrompt:
          "Khi `redis-cache` ngoại tuyến, request bị lỗi hoặc dồn thẳng vào origin quá tải; khôi phục cache sẽ đưa p95 trở lại dưới 65 ms.",
      },
    },
    experiments: {
      "cf-exp-hit-ratio-headroom": {
        title: "Biên độ tải vượt ngưỡng Origin nhờ Cache",
        hypothesis:
          "Tăng gấp đôi lưu lượng từ 180 RPS lên 360 RPS khi cache đã ấm sẽ giữ tỷ lệ lỗi gần 0% dù `pg-primary` đứng một mình chỉ chịu tối đa ~95 RPS.",
        controlsToAdjust: ["RPS -> 180, sau đó 360"],
        expectedObservation:
          "Hit ratio duy trì trên 75%, hàng đợi `pg-primary` vẫn nông và độ trễ p95 thấp hơn rất nhiều so với ngưỡng bão hòa DB khi không có cache.",
        takeaway:
          "Caching trong bộ nhớ nhân bội năng lực đọc hiệu dụng mà không cần nâng cấp phần cứng database.",
      },
      "cf-exp-cold-vs-warm": {
        title: "Chi phí làm ấm Cold-Cache",
        hypothesis:
          "Reset mô phỏng sẽ đẩy một đợt miss ban đầu vào `pg-primary` trước khi các key nóng lấp đầy `redis-cache` và kéo hit ratio tích lũy vượt 70%.",
        controlsToAdjust: ["Reset mô phỏng ở 180 RPS", "Theo dõi 10 vs. 40 request hoàn tất đầu tiên"],
        expectedObservation:
          "Những request đầu tiên chịu độ trễ miss ~60 ms+ khi key đang được nạp; các hit tiếp theo giảm xuống ~10 ms và kéo p95 đi xuống rõ rệt.",
        takeaway:
          "Cache mới khởi động hoặc vừa bị flush sẽ dồn tải nóng xuống DB gốc trong giai đoạn warmup—pre-warming các key trọng yếu giúp tránh sự cố ngay lúc mở tải.",
      },
    },
    challenge: {
      title: "Duy trì Hit Ratio >= 70% dưới tải 180+ RPS",
      prompt:
        "Giữ `redis-cache` khỏe mạnh và ấm ở lưu lượng đọc vận hành (180 RPS trở lên) cho đến khi ít nhất 25 request hoàn tất với cache hit ratio >= 70% và độ trễ p95 <= 65 ms.",
      hints: [
        "Đảm bảo `redis-cache` không ở trạng thái crash và cho hệ thống chạy đủ lâu sau khi reset để tập key nóng được làm ấm.",
        "Nếu bạn vừa thử 360 hoặc 480 RPS và thấy nghẽn hàng đợi, hãy quay về 180 RPS rồi reset để các lượt cold miss đầu không kéo lệch trung bình.",
      ],
      successMessage:
        "Hoàn thành thử thách! Cache ấm của bạn đã hấp thụ phần lớn lượt đọc ở mức 2 ms, giữ p95 <= 65 ms và bảo vệ `pg-primary`.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Tạo lưu lượng đọc ổn định theo mức RPS đã cấu hình với ngân sách timeout phía client là 1800 ms.",
        healthyBehavior:
          "Nhận phản hồi nhanh ~10 ms khi cache hit và ~60 ms khi cache miss.",
        failureMode:
          "Gặp độ trễ p95 tăng cao trong lúc làm ấm cold cache hoặc lỗi HTTP 5xx nếu `redis-cache` bị crash.",
        tuningTip:
          "Theo dõi p95 phía client song song với hit ratio; hit ratio cao vẫn gây trải nghiệm tệ nếu độ trễ ở nhánh miss tăng vọt.",
      },
      "app-tier": {
        label: "App Server",
        role: "Tầng API stateless (16 slot đồng thời, 3 ms xử lý) chuyển tiếp các lượt tra cứu tới `redis-cache`.",
        healthyBehavior:
          "Điều phối các lượt tra cứu mượt mà với mức xếp hàng tối thiểu trên 16 worker slot.",
        failureMode:
          "Có thể cạn kiệt worker thread nếu các truy vấn miss phía sau bị treo hàng trăm millisecond.",
        tuningTip:
          "Giữ timeout tới cache client thật chặt (ví dụ 50–100 ms) để cache chết thì fail-fast thay vì làm kẹt toàn bộ app worker.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Kho key-value trong RAM (sức chứa 32 key, TTL 8000 ms, xử lý hit 2 ms / miss 4 ms) chắn trước database.",
        healthyBehavior:
          "Phục vụ lượt đọc hot-key lặp lại trong 2 ms và chỉ chuyển các miss lạnh/hết hạn qua đường truyền 6 ms tới `pg-primary`.",
        failureMode:
          "Khi bị crash hoặc flush, hit ratio rơi về 0 và tải về origin tăng vọt ngay lập tức.",
        tuningTip:
          "Cấp phát dung lượng RAM đủ chứa tối thiểu tập working set nóng đang hoạt động (20–25% số key sinh ra 80%+ lượt đọc).",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Database gốc lưu trữ trên đĩa (4 slot đồng thời, độ trễ truy vấn trung bình ~42 ms).",
        healthyBehavior:
          "Chỉ phục vụ phần đuôi cache-miss 15–25%, nằm thoải mái dưới ngưỡng bão hòa ~95 RPS.",
        failureMode:
          "Hàng đợi sâu (16) bị tràn rất nhanh nếu cache hit ratio sụp đổ dưới lưu lượng đọc cao.",
        tuningTip:
          "Đừng bao giờ mặc định cache sẽ giữ hit rate 99% mãi mãi—hãy dự phòng headroom cho DB hoặc dùng Circuit Breaker cho các đợt bùng nổ cold-start.",
      },
    },
    quiz: {
      "cf-q1": {
        conceptTag: "Tính độ trễ hiệu dụng",
        question:
          "Một dịch vụ có đường dẫn cache hit mất 2 ms, đường dẫn cache miss mất 62 ms (bao gồm truy vấn DB gốc) và cache hit ratio đạt 80%. Độ trễ trung bình kỳ vọng là bao nhiêu?",
        options: {
          a: {
            text: "14.0 ms",
          },
          b: {
            text: "32.0 ms",
            whyWrong: "32.0 ms là trung bình cộng không trọng số (2 + 62)/2, bỏ qua việc 80% request đi qua nhánh nhanh 2 ms.",
          },
          c: {
            text: "50.0 ms",
            whyWrong: "50.0 ms đã đảo ngược trọng số giữa hit và miss (0.2 × 2 + 0.8 × 62).",
          },
          d: {
            text: "2.0 ms",
            whyWrong: "2.0 ms chỉ là nhánh hit; 20% lượt miss còn lại vẫn kéo độ trễ trung bình lên cao hơn 2 ms.",
          },
        },
        explanation:
          "Độ trễ trung bình = 0.80 × 2 ms + 0.20 × 62 ms = 1.6 ms + 12.4 ms = 14.0 ms.",
      },
      "cf-q2": {
        conceptTag: "Khuếch đại tỷ lệ miss",
        question:
          "Cache hit ratio giảm từ 98% xuống 90% ở lưu lượng cố định 1,000 RPS. Tải đọc lên origin database thay đổi thế nào?",
        options: {
          a: {
            text: "Tải origin tăng thêm 8%.",
            whyWrong: "Mức giảm 8 điểm phần trăm của hit ratio không phải là mức thay đổi tương đối 8% của số lượt miss.",
          },
          b: {
            text: "Tải origin tăng gấp 5 lần (từ 20 RPS lên 100 RPS).",
          },
          c: {
            text: "Tải origin giảm xuống vì có ít key được cache hơn.",
            whyWrong: "Ít cache hit hơn đồng nghĩa có nhiều miss hơn dội về origin, làm tăng tải database.",
          },
          d: {
            text: "Tải origin giữ nguyên ở mức 1,000 RPS.",
            whyWrong: "Chỉ các lượt miss mới chạm tới origin; ở hit ratio 98% chỉ có 20 RPS đi vào DB.",
          },
        },
        explanation:
          "Số truy vấn vào origin bằng RPS × (1 - Hit Ratio). Chuyển từ 2% miss (20 RPS) sang 10% miss (100 RPS) là mức tăng vọt gấp 5 lần lưu lượng database.",
      },
      "cf-q3": {
        conceptTag: "Tính cục bộ thời gian",
        question:
          "Vì sao một cache RAM dung lượng 32 mục hoặc 10 GB có thể tăng tốc vượt bậc cho một database chứa hàng triệu bản ghi?",
        options: {
          a: {
            text: "Vì thuật toán nén giúp thu gọn hàng triệu bản ghi vào 10 GB mà không mất dữ liệu.",
            whyWrong: "Caching dựa trên việc lưu một tập con các key đang hoạt động chứ không phải nén toàn bộ database.",
          },
          b: {
            text: "Vì mẫu truy cập lệch (tính cục bộ theo thời gian) tập trung phần lớn lượt đọc vào một tập working set nóng kích thước nhỏ.",
          },
          c: {
            text: "Vì cache bỏ qua hoàn toàn tầng mạng TCP/IP.",
            whyWrong: "Cache từ xa như Redis vẫn giao tiếp qua TCP/IP trên mạng; tốc độ đến từ tra cứu RAM và tránh truy xuất đĩa hay thực thi truy vấn.",
          },
          d: {
            text: "Vì database từ chối cache các trang index trong RAM.",
            whyWrong: "Database có buffer pool nội bộ, nhưng application cache giúp tránh luôn chi phí parse SQL, join và serialize.",
          },
        },
        explanation:
          "Phân phối đọc thực tế thường lệch rất mạnh: chỉ cần cache 10–25% số key nóng nhất thường đã đáp ứng được 75–95% tổng lượng đọc đầu vào.",
      },
      "cf-q4": {
        conceptTag: "Rủi ro cache lạnh",
        question:
          "Trong mô phỏng, vì sao độ trễ p95 ban đầu cao hơn một chút ngay sau khi reset rồi mới ổn định dưới 65 ms?",
        options: {
          a: {
            text: "Vì `redis-cache` khởi đầu trống rỗng (cold), buộc các lượt tra cứu đầu tiên cho mỗi key phải miss và truy vấn `pg-primary`.",
          },
          b: {
            text: "Vì `app-tier` chạy biên dịch JIT trong 30 giây đầu tiên.",
            whyWrong: "Mô hình DES dùng thời gian xử lý cố định 3 ms cho `app-tier`; độ trễ ban đầu đến từ cold cache miss chạm vào DB 42 ms.",
          },
          c: {
            text: "Vì `pg-primary` cố tình bóp băng thông 20 kết nối đầu tiên.",
            whyWrong: "Database không bóp kết nối lạnh; độ trễ miss đơn giản là ~42 ms so với 2 ms khi cache hit.",
          },
          d: {
            text: "Vì `client-read` phải chờ bắt tay TLS 3 bước trên mọi request.",
            whyWrong: "Topology mô phỏng luồng request ổn định mà không cộng thêm độ trễ TLS handshake theo từng request.",
          },
        },
        explanation:
          "Một cache trống sẽ hứng các lượt cold-start miss cho đến khi những lượt đọc lặp lại nạp đầy tập key nóng vào RAM.",
      },
      "cf-q5": {
        conceptTag: "Quy tắc định cỡ cache",
        question:
          "Origin database của bạn chịu tối đa 100 RPS, còn lưu lượng đỉnh là 500 RPS. Hit ratio tối thiểu cần đạt là bao nhiêu chỉ để giữ database dưới ngưỡng bão hòa 100%?",
        options: {
          a: {
            text: "20%",
            whyWrong: "Ở hit ratio 20%, có tới 80% (400 RPS) đánh vào DB—gấp 4 lần giới hạn 100 RPS.",
          },
          b: {
            text: "50%",
            whyWrong: "Ở mức 50%, 250 RPS vẫn đi vào DB và làm bão hòa công suất 100 RPS.",
          },
          c: {
            text: "80%",
          },
          d: {
            text: "99%",
            whyWrong: "99% tạo khoảng đệm rất rộng (5 RPS), nhưng ngưỡng tối thiểu để giữ dưới 100 RPS là 80%.",
          },
        },
        explanation:
          "Để giữ 500 × (1 - H) <= 100 RPS, ta cần (1 - H) <= 0.20, nghĩa là Hit Ratio H >= 80%.",
      },
    },
    realWorldUseCases: [
      {
        system: "Cache đồ thị xã hội Facebook (Memcached / TAO)",
        scenario:
          "Phục vụ hàng tỷ lượt đọc hồ sơ, news feed và quan hệ mỗi giây mà không làm sập các shard MySQL phía sau.",
        whyItFits:
          "Lượt đọc đồ thị xã hội vượt xa lượt ghi và có độ lệch hot-key cực lớn quanh người dùng tích cực và bài viết viral.",
      },
      {
        system: "Trang danh mục & giá sản phẩm thương mại điện tử",
        scenario:
          "Các hệ thống bán lẻ lưu lượng cao cache metadata SKU đã dựng sẵn và mô tả sản phẩm trong Redis.",
        whyItFits:
          "Hàng nghìn người mua cùng xem các SKU phổ biến mỗi giây trong khi thông tin danh mục ít khi bị chỉnh sửa.",
      },
    ],
    tradeOffs: {
      pros: [
        "Cải thiện độ trễ theo cấp số nhân (từ hàng chục ms truy vấn DB xuống dưới mili-giây hoặc vài ms đọc RAM).",
        "Hấp thụ các đợt bùng nổ lượt đọc mà không phải chia shard ngang tốn kém ngay cho database chính.",
      ],
      cons: [
        "Phát sinh eventual consistency / khoảng thời gian dữ liệu cũ giữa thời điểm ghi origin và cập nhật cache.",
        "Thêm các kịch bản lỗi vận hành mới: thundering herd lúc cold-start và giới hạn bộ nhớ tầng cache.",
      ],
      useWhen:
        "Workload thiên về đọc với độ lệch phổ biến của key và chấp nhận được độ trễ cập nhật ngắn hoặc có cơ chế invalidation rõ ràng.",
      avoidWhen:
        "Mọi lượt đọc đều là duy nhất (không có locality), lượt ghi áp đảo lượt đọc, hoặc bắt buộc tính tươi mới linearizable nghiêm ngặt trên mọi truy vấn.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Workload đọc có độ phổ biến lệch (`hotKeyFraction: 0.85` trên 25% của không gian `36` key) nên cache 32 mục chứa vừa tập nóng.",
        "Độ trễ origin database (~42 ms trung bình) chậm hơn đáng kể so với tra cứu cache trong RAM (2 ms).",
      ],
      limitations: [
        "Mô hình hóa bộ nhớ cache một node thay vì cụm Redis đa shard hay chi phí CPU/mạng khi serialize payload lớn.",
        "Giả định lưu lượng tra cứu chỉ đọc trong preset cơ sở này trước khi đưa các chính sách ghi vào những bài sau.",
      ],
      disclaimer:
        "Mô hình DES mang tính giáo dục minh họa toán học hit-ratio và giảm tải origin; triển khai thực tế cần tính thêm băng thông mạng, serialize đối tượng và tinh chỉnh eviction.",
    },
    references: {
      "ref-nishtala-memcache-2013": {
        title: "Scaling Memcache at Facebook",
        note: "Công trình kinh điển mô tả cách Memcache hấp thụ sự khuếch đại lượt đọc khổng lồ phía trước các cụm MySQL.",
      },
      "ref-ddia-ch1-cache": {
        title: "Designing Data-Intensive Applications — Chương 1 & Chương 5",
        note: "Trình bày về mở rộng năng lực đọc (read-scaling fan-out), các tầng caching và sự đánh đổi giữa độ tươi mới và độ trễ.",
      },
    },
  },

  // =========================================================================
  // 18. Cache Aside
  // =========================================================================
  "t3-18-cache-aside": {
    title: "Cache-Aside (Tải lười)",
    subtitle: "Ứng dụng tự điều phối lazy loading và xóa cache khi có thao tác ghi",
    summary:
      "Làm chủ mẫu caching phổ biến nhất trong thực tế—Cache-Aside (Lazy Loading)—nơi ứng dụng tự điều phối việc đọc cache, fallback xuống database khi miss, nạp lại cache và xóa key (invalidate) khi ghi.",
    learningObjectives: [
      "Lần theo chính xác luồng đọc 3 bước và luồng vô hiệu hóa khi ghi 2 bước của mẫu Cache-Aside.",
      "Giải thích được vì sao Cache-Aside chỉ nạp những key thực sự được yêu cầu (lazy loading) và vẫn sống sót uyển chuyển khi cache ngừng hoạt động.",
      "Nhận diện được race condition giữa các lượt đọc và ghi đồng thời có thể tạm thời để lại giá trị cũ trong Cache-Aside.",
    ],
    theorySections: {
      "ca-lazy-loading-flow": {
        heading: "Cơ chế hoạt động của Cache-Aside (Lazy Loading)",
        summary:
          "Trong Cache-Aside, cache nằm 'bên cạnh' database: mã nguồn ứng dụng chủ động giao tiếp với cả hai kho lưu trữ.",
        body: "Khác với proxy nội tuyến trong suốt, cache trong mô hình Cache-Aside hoàn toàn không biết gì về database phía sau. Khi đọc, `app-tier` hỏi `redis-cache` trước (`GET key`). Nếu hit, `app-tier` trả về payload chỉ trong ~10 ms mà không chạm tới `pg-primary`. Nếu miss, `app-tier` truy vấn `pg-primary` (~42 ms), ghi bản ghi vừa lấy vào `redis-cache` (`SET key value EX ttl`), rồi trả kết quả. Vì dữ liệu chỉ vào `redis-cache` khi có người hỏi, các dòng chưa từng được đọc sẽ không lãng phí RAM đắt đỏ. Hơn nữa, nếu `redis-cache` sập, một ứng dụng viết tốt có thể coi mọi lần tra cứu là miss và hạ cấp trực tiếp về `pg-primary` (với điều kiện DB đủ tải).",
        keyPoints: [
          "Luồng đọc: App kiểm tra Cache -> Hit trả về nhanh; Miss truy vấn DB -> App ghi vào Cache -> Trả phản hồi.",
          "Nạp lười (lazy population) đảm bảo RAM cache chỉ lưu những key thuộc working set thực sự được truy cập.",
          "Cache và DB tách rời nhau: cache không cần driver hay connector đặc thù gắn vào database.",
        ],
      },
      "ca-write-invalidation-and-races": {
        heading: "Xóa key khi ghi và Race Condition đồng thời",
        summary:
          "Cập nhật database rồi xóa (thay vì ghi đè) key trong cache giúp tránh lỗi tranh chấp ghi đè chéo nhau giữa nhiều tác vụ ghi.",
        body: "Khi cập nhật bản ghi trong Cache-Aside, kỹ sư đứng trước lựa chọn kinh điển: cập nhật giá trị mới vào cache hay xóa (`DEL`) key đó sau khi commit vào `pg-primary`. Xóa key được ưu tiên hơn hẳn vì hai writer đồng thời (`W1` rồi `W2`) cập nhật cache bất đồng bộ có thể ghi đè dữ liệu cũ lên dữ liệu mới (`W2` commit DB sau cùng, nhưng lệnh `SET` của `W1` lại tới cache sau cùng). Xóa key buộc reader tiếp theo tự tải lại trạng thái mới nhất một cách lười biếng. Ngay cả khi dùng `DEL`, vẫn tồn tại một khe hẹp tranh chấp nếu một reader chậm bị miss, đọc giá trị cũ `V1` từ `pg-primary`, bị tạm dừng trong khi một writer commit `V2` và xóa key, rồi reader chậm kia mới tỉnh dậy ghi `V1` cũ vào `redis-cache`—đó là lý do Cache-Aside luôn ghép cặp invalidation với một TTL giới hạn làm lưới an toàn.",
        keyPoints: [
          "Ưu tiên `DB Write -> Cache DEL` thay vì `DB Write -> Cache SET` để ngăn các writer đồng thời ghi đè ngược thứ tự.",
          "Luôn gắn TTL cho các mục Cache-Aside để những bất thường hiếm gặp do race giữa đọc và ghi có thể tự phục hồi.",
          "Các request lạnh đầu tiên chịu một chút phụ phí độ trễ (miss + ghi cache) trước khi các hit sau tăng tốc.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Cache-Aside đang bật",
    },
    guidedSteps: {
      "ca-step-1": {
        title: "Kiểm tra chính sách Cache-Aside và quá trình làm ấm",
        instruction:
          "Đảm bảo `Write Policy:` đang đặt là `Cache-Aside` và chạy mô phỏng ở 180 RPS để lazy loading nạp dần các key nóng vào `redis-cache`.",
        recommendedAction: "Xác nhận Write Policy = Cache-Aside, chạy >= 25 request ở 180 RPS.",
        observationPrompt:
          "Lượt request đầu tiên cho một key bị miss về `pg-primary`, nạp vào `redis-cache`, và biến các lượt tra cứu kế tiếp thành cache hit 2 ms.",
      },
      "ca-step-2": {
        title: "So sánh với chính sách Write-Through",
        instruction:
          "Chuyển tạm `Write Policy:` sang `Write-Through` để quan sát cách thao tác ghi thay đổi lưu lượng giữa cache và DB, rồi chuyển lại về `Cache-Aside`.",
        recommendedAction: "Đổi Write Policy sang Write-Through vài giây, quan sát p95, sau đó khôi phục Cache-Aside.",
        observationPrompt:
          "Lưu ý rằng Cache-Aside giữ việc nạp cache ở trạng thái lười khi read miss, trong khi Write-Through ép ghi đồng bộ xuống origin ở mọi thao tác sửa đổi.",
      },
    },
    experiments: {
      "ca-exp-lazy-load-burst": {
        title: "Mở rộng thông lượng nhờ Lazy-Loading",
        hypothesis:
          "Tăng tải từ 80 RPS lên 340 RPS dưới Cache-Aside vẫn giữ hit ratio >= 70% một khi các key nóng đã được nạp lười.",
        controlsToAdjust: ["Write Policy -> Cache-Aside", "RPS -> 80, sau đó 340"],
        expectedObservation:
          "Các lượt miss tập trung chủ yếu trong giai đoạn làm ấm ban đầu; sau khi nạp đủ, mức 340 RPS ổn định mượt mà với hit ratio cao.",
        takeaway:
          "Lazy loading giúp mở rộng các endpoint thiên về đọc một cách tự nhiên mà không cần nạp trước những key không dùng.",
      },
      "ca-exp-cache-crash-recovery": {
        title: "Sự cố Cache và phục hồi từ trạng thái lạnh",
        hypothesis:
          "Crash rồi khôi phục `redis-cache` sẽ xóa sạch trạng thái trong RAM, buộc Cache-Aside tự động nạp lười lại các key từ `pg-primary`.",
        controlsToAdjust: ["Crash `redis-cache`", "Recover `redis-cache`"],
        expectedObservation:
          "Lỗi phát sinh trong lúc sập node; sau khi khôi phục, một làn sóng miss ngắn sẽ làm ấm lại cache vượt trên 70% hit ratio.",
        takeaway:
          "Cache-Aside xem dữ liệu cache chỉ là bản sao phái sinh có thể bỏ đi của database, giúp quá trình khôi phục rất đơn giản.",
      },
    },
    challenge: {
      title: "Vận hành Cache-Aside ở mức Hit Ratio >= 70%",
      prompt:
        "Cấu hình `Write Policy` thành `Cache-Aside` và chạy lưu lượng cho đến khi ít nhất 25 request hoàn tất với cache hit ratio từ 70% trở lên.",
      hints: [
        "Chọn `Cache-Aside` trong danh sách thả xuống `Write Policy:`.",
        "Reset và chạy ở 180 RPS với `redis-cache` khỏe mạnh để lazy loading làm ấm working set vượt 70%.",
      ],
      successMessage:
        "Thành công! Cache-Aside đã nạp lười các key nóng theo nhu cầu và đạt hit ratio >= 70%.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Gửi các request đọc ứng dụng mà không cần biết dữ liệu đến từ `redis-cache` hay `pg-primary`.",
        healthyBehavior:
          "Nhận phản hồi nhanh ngay sau khi `app-tier` nạp lười xong các key phổ biến.",
        failureMode:
          "Gặp độ trễ miss tăng cao khi cache khởi động lạnh hoặc khi node vừa khởi động lại.",
        tuningTip:
          "Chỉ dùng retry có jitter phía client cho các thao tác đọc idempotent khi node cache chuyển đổi dự phòng.",
      },
      "app-tier": {
        label: "App Server",
        role: "Điều phối mẫu Cache-Aside: kiểm tra `redis-cache` trước, fallback sang `pg-primary` khi miss và nạp lại vào cache.",
        healthyBehavior:
          "Giữ logic nạp cache tường minh trong service ứng dụng với cơ chế fallback gọn gàng.",
        failureMode:
          "Lỗi trong luồng vô hiệu hóa (quên gọi `DEL` khi ghi) khiến dữ liệu cũ tồn tại dai dẳng đến khi TTL hết hạn.",
        tuningTip:
          "Đóng gói logic đọc/xóa Cache-Aside vào một lớp repository dùng chung để mọi luồng ghi không bao giờ quên bước invalidation.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Kho key-value bị động trong RAM chỉ chứa các mục được nạp lười kèm TTL.",
        healthyBehavior:
          "Phục vụ hit trong 2 ms và chỉ giữ những key thực sự có người hỏi mà không lãng phí RAM cho dữ liệu nguội.",
        failureMode:
          "Mất toàn bộ dữ liệu khi crash/khởi động lại, tạo ra đợt cold-start miss khi phục hồi.",
        tuningTip:
          "Đặt TTL hợp lý làm lưới an toàn chống lại lỗi quên invalidation hoặc race condition giữa đọc và ghi.",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Nguồn dữ liệu chuẩn (system of record) được `app-tier` truy vấn trực tiếp mỗi khi tra cứu Cache-Aside bị miss.",
        healthyBehavior:
          "Xử lý các cold miss ban đầu và giao dịch ghi với áp lực đồng thời thấp.",
        failureMode:
          "Có thể bị quá tải nếu một lệnh flush cache đột ngột đẩy 100% lượt nạp lười vào cùng một lúc.",
        tuningTip:
          "Kết hợp Cache-Aside với Singleflight hoặc script pre-warming trước khi đưa cụm cache trống vào chạy thật.",
      },
    },
    quiz: {
      "ca-q1": {
        conceptTag: "Luồng Cache-Aside",
        question:
          "Trong mẫu Cache-Aside, thành phần nào chịu trách nhiệm truy vấn database khi cache miss và ghi kết quả ngược vào cache?",
        options: {
          a: {
            text: "Chính node Redis cache thông qua một plugin SQL nội bộ",
            whyWrong: "Cache tự động lấy dữ liệu từ database là Read-Through, không phải Cache-Aside.",
          },
          b: {
            text: "Application server (`app-tier`)",
          },
          c: {
            text: "Engine trigger của database đẩy cập nhật sau mỗi lệnh `SELECT`",
            whyWrong: "Truy vấn `SELECT` trong database không kích hoạt trigger để nạp cache ngoài trong Cache-Aside.",
          },
          d: {
            text: "Trình duyệt phía client thông qua các header HTTP `Cache-Control`",
            whyWrong: "Cache trình duyệt là HTTP caching phía client, còn Cache-Aside là sự điều phối ở tầng ứng dụng phía server.",
          },
        },
        explanation:
          "Trong Cache-Aside, ứng dụng chủ động điều phối cả hai kho lưu trữ: đọc cache -> nếu miss thì đọc DB -> nạp vào cache.",
      },
      "ca-q2": {
        conceptTag: "Xóa hay ghi đè khi ghi",
        question:
          "Vì sao xóa (`DEL`) key trong cache sau khi ghi database thường an toàn hơn cập nhật (`SET`) key đó trong Cache-Aside?",
        options: {
          a: {
            text: "Xóa giúp giảm độ trễ ghi database nhờ bỏ qua index khóa chính.",
            whyWrong: "Lệnh `DEL` trên cache không ảnh hưởng gì tới việc cập nhật index trong database.",
          },
          b: {
            text: "Xóa ngăn hai tác vụ ghi đồng thời để lại giá trị của tác vụ cũ trong cache sau khi commit DB mới hơn đã thắng.",
          },
          c: {
            text: "Redis không hỗ trợ `SET` nếu key đó đã tồn tại từ trước.",
            whyWrong: "Lệnh `SET` của Redis ghi đè các key đang tồn tại hoàn toàn bình thường.",
          },
          d: {
            text: "Xóa đảm bảo đạt cache hit ratio 100% ngay lập tức sau đó.",
            whyWrong: "Xóa thực chất khiến lượt đọc tiếp theo bị miss một lần để tải lại dữ liệu tươi mới.",
          },
        },
        explanation:
          "Các lệnh `SET` đồng thời có thể tới cache sai thứ tự so với thứ tự commit trong DB; vô hiệu hóa bằng `DEL` buộc lượt đọc kế tiếp tải trạng thái đã commit mới nhất.",
      },
      "ca-q3": {
        conceptTag: "Tính bền bỉ Cache-Aside",
        question:
          "Ưu điểm vận hành lớn của Cache-Aside khi cache những dữ liệu không quá tối quan trọng hoặc có thể fallback là gì?",
        options: {
          a: {
            text: "Chỉ những key được yêu cầu mới tốn RAM (lazy loading), và ứng dụng có thể fallback về DB nếu cache mất kết nối.",
          },
          b: {
            text: "Nó triệt tiêu hoàn toàn việc đọc dữ liệu cũ mà không cần tới TTL.",
            whyWrong: "Cache-Aside vẫn có khoảng dữ liệu cũ nếu invalidation thất bại hoặc xảy ra race với lượt đọc đồng thời.",
          },
          c: {
            text: "Nó gom ghi theo lô bất đồng bộ để giảm IOPS cho DB khi sửa đổi dữ liệu.",
            whyWrong: "Gom trì hoãn thao tác ghi trong RAM cache là Write-Back, không phải Cache-Aside.",
          },
          d: {
            text: "Nó giúp mã nguồn ứng dụng hoàn toàn không cần biết tới sự tồn tại của cache.",
            whyWrong: "Mã nguồn ứng dụng phải cài đặt tường minh luồng get/miss/set của Cache-Aside.",
          },
        },
        explanation:
          "Lazy loading tránh lãng phí RAM cho các bản ghi nguội và tách rời sự phụ thuộc vào cache để ứng dụng vẫn vận hành được khi bảo trì cache.",
      },
      "ca-q4": {
        conceptTag: "Race đọc-ghi đồng thời",
        question:
          "Reader R1 bị miss cache và đọc giá trị cũ `V1` từ DB. Trước khi R1 kịp ghi `V1` vào cache, Writer W2 cập nhật DB thành `V2` và xóa key cache. Sau đó R1 chạy tiếp và ghi `V1` vào cache. Hệ thống thực tế giảm thiểu tàn dư dữ liệu cũ này bằng cách nào?",
        options: {
          a: {
            text: "Không bao giờ đặt TTL để `V1` nằm lại trong cache vĩnh viễn.",
            whyWrong: "Bỏ qua TTL sẽ khiến bản ghi cũ `V1` tồn tại vô thời hạn!",
          },
          b: {
            text: "Luôn gắn kèm TTL giới hạn cho các mục Cache-Aside (hoặc dùng xóa kép có trễ / key đánh phiên bản) để giá trị cũ tự hết hạn.",
          },
          c: {
            text: "Chuyển database sang mức cô lập `READ UNCOMMITTED`.",
            whyWrong: "`READ UNCOMMITTED` cho phép dirty read và làm tính nhất quán dữ liệu tệ hơn nữa.",
          },
          d: {
            text: "Tắt hoàn toàn cơ chế xóa cache khi ghi.",
            whyWrong: "Bỏ qua invalidation biến dữ liệu cũ thành trạng thái mặc định thay vì chỉ là một race hiếm gặp.",
          },
        },
        explanation:
          "Đặt TTL hữu hạn đảm bảo mọi race hiếm gặp giữa đọc trước và ghi sau đều tự hết hạn; các luồng tối quan trọng có thể kết hợp thêm xóa kép có trễ (delayed double-delete) hoặc kiểm tra version tăng đơn điệu.",
      },
      "ca-q5": {
        conceptTag: "Chi phí lượt miss lạnh",
        question:
          "Phát biểu nào mô tả chính xác độ trễ của một lượt cache miss trong Cache-Aside?",
        options: {
          a: {
            text: "Nó chậm hơn một chút so với truy vấn DB không cache vì bao gồm thêm bước tra cứu cache thất bại cộng chi phí nạp lại cache.",
          },
          b: {
            text: "Nó giống hệt độ trễ của một cache hit.",
            whyWrong: "Một lượt miss bắt buộc phải đi qua tầng database gốc chậm hơn.",
          },
          c: {
            text: "Nó tránh được việc truy vấn database bằng cách trả về một giá trị rỗng tạm thời.",
            whyWrong: "Cache-Aside phải lấy dữ liệu thật từ DB gốc khi bị miss.",
          },
          d: {
            text: "Nó ghi vào database hai lần trước khi trả kết quả.",
            whyWrong: "Một lượt read miss chỉ thực hiện một lần đọc DB và một lần ghi cache.",
          },
        },
        explanation:
          "Mỗi lượt miss đều phải trả thêm một chặng kiểm tra cache (~2 ms) và chi phí nạp cache ngoài thời gian truy vấn DB, vì vậy hit ratio cao rất quan trọng.",
      },
    },
    realWorldUseCases: [
      {
        system: "Dịch vụ hồ sơ người dùng Redis + PostgreSQL",
        scenario:
          "Các microservice kiểm tra `user:{id}` trong Redis trước khi truy vấn PostgreSQL lúc miss, và gọi `DEL user:{id}` khi người dùng sửa tiểu sử.",
        whyItFits:
          "Đơn giản khi triển khai bằng bất kỳ SDK ngôn ngữ nào, chỉ lưu người dùng đang hoạt động trong RAM và hạ cấp gọn gàng nếu Redis khởi động lại.",
      },
      {
        system: "Cache quyền hạn và metadata kho mã nguồn (GitHub / SaaS)",
        scenario:
          "API server nạp lười cấu hình repository và danh sách thành viên nhóm vào Memcached/Redis kèm TTL dự phòng.",
        whyItFits:
          "Hàng triệu repository ngủ đông không hề chiếm bộ nhớ cache trong khi các repository đang hoạt động được tra cứu chỉ trong vài mili-giây.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mô hình tư duy cực kỳ đơn giản, không đòi hỏi plugin DB chuyên biệt từ phía nhà cung cấp cache.",
        "Hiệu quả RAM tối ưu: chỉ những key nóng thực sự có truy vấn mới được đưa vào bộ nhớ.",
      ],
      cons: [
        "Logic cache rò rỉ vào mã nguồn ứng dụng ở mọi service đọc hoặc sửa đổi thực thể đó.",
        "Lượt cold miss chịu 3 chặng (kiểm tra cache, đọc DB, nạp cache) và các race đọc/ghi hiếm gặp đòi hỏi lưới an toàn TTL.",
      ],
      useWhen:
        "Xây dựng các microservice thiên về đọc phổ thông dùng Redis hoặc Memcached tiêu chuẩn nơi bạn kiểm soát toàn bộ mã nguồn ứng dụng.",
      avoidWhen:
        "Có nhiều ứng dụng cũ cùng sửa thẳng một DB mà không chia sẻ code invalidation, hoặc bạn cần một lớp trừu tượng cache nội tuyến hoàn toàn trong suốt.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Application server (`app-tier`) điều phối trơn tru việc tra cứu cache và fallback khi miss.",
        "Lưu lượng thiên về đọc (`hotKeyFraction: 0.85`) làm ấm nhanh cache 32 mục.",
      ],
      limitations: [
        "Mô hình DES gộp các vòng lặp `GET`/`SET` tường minh thành một bước kiểm tra cache-node + chuyển tiếp miss cho trực quan.",
        "Chưa tiêm trực tiếp các lỗi race đọc-vs-ghi đồng thời vào dữ liệu Cache-Aside.",
      ],
      disclaimer:
        "Mô hình giáo dục về cơ chế nạp lười Cache-Aside; hệ thống thực tế cần cài đặt thêm invalidation trên mọi luồng ghi và TTL giới hạn.",
    },
    references: {
      "ref-nishtala-ca-2013": {
        title: "Scaling Memcache at Facebook (Phần 3: Look-aside Cache & Leases)",
        note: "Trình bày chi tiết các race condition invalidation thực tế trong Cache-Aside và cách Facebook dùng cơ chế lease để ngăn ghi đè dữ liệu cũ.",
      },
      "ref-aws-caching-patterns": {
        title: "Chiến lược Caching Database với Redis — Cache-Aside",
        note: "Tài liệu chuẩn mực phân tích luồng lazy-loading, xóa khi ghi (delete-on-write) và việc ghép cặp với TTL.",
      },
    },
  },

  // =========================================================================
  // 19. Read Through
  // =========================================================================
  "t3-19-read-through": {
    title: "Read-Through (Đọc xuyên tầng)",
    subtitle: "Ủy thác việc nạp dữ liệu khi cache miss trực tiếp cho một cache provider nội tuyến",
    summary:
      "So sánh Read-Through với Cache-Aside: thay vì ứng dụng phải tự xoay xở hai kết nối khi bị miss, nhà cung cấp cache nằm nội tuyến (inline) và tự động kéo dữ liệu từ database gốc một cách trong suốt.",
    learningObjectives: [
      "Phân biệt Read-Through với Cache-Aside bằng cách xác định tầng nào sở hữu trách nhiệm fallback về origin database khi miss.",
      "Giải thích vì sao Read-Through giúp đơn giản hóa mã ứng dụng và thúc đẩy gom yêu cầu (coalescing), tuần tự hóa và chuẩn hóa schema tập trung.",
      "Đánh giá được vì sao Read-Through tạo ra sự gắn kết chặt hơn và một điểm phụ thuộc nội tuyến tối quan trọng so với Cache-Aside.",
    ],
    theorySections: {
      "rt-inline-abstraction": {
        heading: "Chuyển trách nhiệm xử lý Miss vào tầng Cache",
        summary:
          "Trong Read-Through, ứng dụng coi cache là giao diện đọc duy nhất; chính cache tự truy vấn origin khi bị miss.",
        body: "Với Cache-Aside, mọi microservice đọc thông tin người dùng hay sản phẩm đều phải biết cách gọi cả `redis-cache` lẫn `pg-primary`, chuyển đổi định dạng dòng và nạp key nhất quán. Read-Through chuyển trách nhiệm đó vào bên trong cache provider (hoặc một proxy/thư viện caching chuyên trách nằm nội tuyến). Khi `app-tier` yêu cầu key `k-7`, nó chỉ nói chuyện với `redis-cache`. Nếu `k-7` có mặt, `redis-cache` trả về trong 2 ms. Nếu `k-7` bị miss, bản thân `redis-cache` tự gọi `pg-primary`, tự lưu kết quả vào bộ nhớ nội bộ rồi trả về cho `app-tier`. Ở tầng mạng và độ trễ, Read-Through có hit ratio và chi phí miss gần như tương đồng với Cache-Aside—khác biệt cốt lõi nằm ở quyền sở hữu kiến trúc.",
        keyPoints: [
          "Mã ứng dụng chỉ phát một lệnh gọi duy nhất (`cache.get(key)`) thay vì rẽ nhánh theo hit hay miss.",
          "Vì mọi lượt miss đều đi qua cache provider, Read-Through tự nhiên tập trung hóa được cơ chế gom request (coalescing) và định dạng key thống nhất.",
          "CDN (Cloudflare, CloudFront) và Hibernate/JCache/DynamoDB Accelerator (DAX) là những ví dụ kinh điển của Read-Through.",
        ],
      },
      "rt-coupling-and-availability": {
        heading: "Sự gắn kết, ràng buộc mô hình dữ liệu và vùng ảnh hưởng nội tuyến",
        summary:
          "Đặt cache trực tiếp trên đường dẫn tới hạn giúp client gọn nhẹ nhưng khiến tính sẵn sàng của tầng cache và plugin kết nối trở thành điều kiện bắt buộc.",
        body: "Read-Through đi kèm những đánh đổi kiến trúc rất thực tế. Thứ nhất, cache provider phải hiểu cách truy vấn kho lưu trữ phía sau—việc này dễ với HTTP origin (CDN) hoặc kho key-value một bảng (DynamoDB DAX), nhưng khó với các câu lệnh SQL join phức tạp nhiều bảng. Thứ hai, Read-Through cache thường lưu các đối tượng đã serialize đồng nhất theo loader của origin, giảm sự linh hoạt cho các góc nhìn dữ liệu dẫn xuất riêng của từng app. Thứ ba, do `app-tier` không còn giữ kết nối fallback trực tiếp tới `pg-primary`, việc `redis-cache` bị crash sẽ cắt đứt hoàn toàn đường đọc nội tuyến trừ khi có Circuit Breaker bỏ qua cache.",
        keyPoints: [
          "Phù hợp nhất cho tra cứu đồng nhất theo key/ID, object storage và edge caching HTTP/CDN.",
          "Các phép tổng hợp nhiều bảng phức tạp hay truy vấn SQL tùy biến vẫn khá gượng ép trong các loader Read-Through tổng quát.",
          "Nếu cache/proxy Read-Through sập, lưu lượng không thể chạm tới origin trừ khi client cài đặt cơ chế bypass khẩn cấp.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Read-Through đang bật",
    },
    guidedSteps: {
      "rt-step-1": {
        title: "Kích hoạt chính sách Read-Through",
        instruction:
          "Xác minh `Write Policy:` đang chọn `Read-Through` và quan sát cách `app-tier` ủy thác toàn bộ lượt đọc cho `redis-cache`, còn `redis-cache` tự chuyển tiếp các miss nội tuyến tới `pg-primary`.",
        recommendedAction: "Đảm bảo Write Policy = Read-Through và để >= 25 request hoàn tất ở 180 RPS.",
        observationPrompt:
          "Độ trễ và hit ratio bám sát Cache-Aside (hit >= 70%), nhưng tầng cache nắm quyền tự chủ xử lý miss một cách trong suốt.",
      },
      "rt-step-2": {
        title: "Kiểm thử sự phụ thuộc nội tuyến bằng Crash Node",
        instruction:
          "Làm sập node `redis-cache` khi `Read-Through` đang bật để thấy lỗi của tầng cache nội tuyến chặn đứng toàn bộ luồng đọc phía sau như thế nào.",
        recommendedAction: "Crash `redis-cache`, ghi nhận tỷ lệ lỗi tăng lên 100%, sau đó khôi phục và reset.",
        observationPrompt:
          "Vì Read-Through đặt cache nối tiếp trực tiếp giữa `app-tier` và `pg-primary`, sự cố mất cache làm gián đoạn việc đọc ngay lập tức nếu không có đường bypass.",
      },
    },
    experiments: {
      "rt-exp-throughput-comparison": {
        title: "Hiệu năng ổn định: Read-Through vs. Cache-Aside",
        hypothesis:
          "Dưới cùng lưu lượng đọc 180 RPS và 340 RPS, Read-Through đạt hit ratio và độ trễ p95 gần như giống hệt Cache-Aside.",
        controlsToAdjust: ["Write Policy -> Read-Through so sánh với Cache-Aside", "RPS -> 180, sau đó 340"],
        expectedObservation:
          "Cả hai chiến lược lazy-loading đều ổn định ở mức hit ratio >75% và p95 dưới 40 ms khi các key nóng đã nạp xong.",
        takeaway:
          "Chọn Read-Through thay vì Cache-Aside chủ yếu là quyết định về quyền sở hữu kiến trúc và mức độ gắn kết, chứ không phải để tăng tỷ lệ hit thuần túy.",
      },
      "rt-exp-inline-blast-radius": {
        title: "Độ nhạy về tính sẵn sàng của Cache nội tuyến",
        hypothesis:
          "Crash `redis-cache` trong chế độ Read-Through làm tê liệt việc hoàn tất request cho tới khi node cache nội tuyến phục hồi.",
        controlsToAdjust: ["Write Policy -> Read-Through", "Crash `redis-cache`"],
        expectedObservation:
          "Tỷ lệ lỗi vọt lên ngay lập tức vì `app-tier` phụ thuộc vào proxy cache nội tuyến để vươn tới `pg-primary`.",
        takeaway:
          "Các tầng Read-Through thực tế (như DAX hay CDN) bắt buộc phải triển khai sẵn sàng cao (HA) đa vùng kèm cơ chế chuyển đổi dự phòng có health-check.",
      },
    },
    challenge: {
      title: "Vận hành Read-Through nội tuyến ở mức Hit Ratio >= 70%",
      prompt:
        "Giữ `Write Policy` đặt ở `Read-Through` và xử lý ít nhất 25 request hoàn tất trong khi duy trì cache hit ratio >= 70%.",
      hints: [
        "Xác nhận `Write Policy:` đang là `Read-Through`.",
        "Giữ `redis-cache` khỏe mạnh ở 180 RPS để lazy loading nội tuyến làm ấm working set nóng vượt 70%.",
      ],
      successMessage:
        "Làm tốt lắm! Read-Through đã đáp ứng trong suốt >= 70% lượt đọc ngay tại tầng nội tuyến và giảm tải cho `pg-primary`.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Gửi lưu lượng đọc và kỳ vọng phản hồi nhất quán qua một API duy nhất bất kể cache hit hay miss.",
        healthyBehavior:
          "Nhận phản hồi đồng nhất ở mức ~10 ms khi hit và ~60 ms khi miss.",
        failureMode:
          "Gặp lỗi ngay lập tức nếu tầng cache nội tuyến ngoại tuyến.",
        tuningTip:
          "Dùng Read-Through sau API gateway hoặc CDN khi cơ chế TTL đồng nhất phù hợp với mọi consumer.",
      },
      "app-tier": {
        label: "App Server",
        role: "Tầng stateless tinh gọn chỉ gửi lệnh đọc tới `redis-cache` mà không phải tự quản lý logic fallback về DB khi miss.",
        healthyBehavior:
          "Giữ mã nguồn gọn nhẹ và tránh lặp lại boilerplate nạp cache ở khắp các service.",
        failureMode:
          "Không thể tự động định tuyến vòng qua một node Read-Through đã chết trừ khi viết thêm logic bypass tường minh.",
        tuningTip:
          "Giữ các loader Read-Through tập trung vào ngữ nghĩa `getById` rõ ràng thay vì chuỗi truy vấn tùy ý.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Provider/proxy Read-Through nội tuyến thực thi tra cứu, lấy từ origin khi miss và lưu cache một cách trong suốt.",
        healthyBehavior:
          "Xử lý hit trong 2 ms và tự động ủy thác các lượt miss qua liên kết 6 ms tới `pg-primary`.",
        failureMode:
          "Trở thành điểm nghẽn đơn nội tuyến nếu triển khai không có bản sao hay dự phòng multi-AZ.",
        tuningTip:
          "Ghép cặp Read-Through với Write-Through hoặc các hook invalidation tường minh để đối tượng trong cache không bị cũ lệch.",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Kho lưu trữ gốc được loader của Read-Through cache gọi trực tiếp khi gặp miss lạnh hoặc hết hạn.",
        healthyBehavior:
          "Nhận lưu lượng miss thấp, dễ dự đoán mà không bị gắn kết trực tiếp với từng microservice phía trên.",
        failureMode:
          "Bị bão hòa nếu TTL của các key nóng hết hạn đồng loạt mà không có cơ chế gom request Singleflight.",
        tuningTip:
          "Theo dõi chặt chẽ connection pool của origin vì proxy cache—chứ không phải từng pod app—mới là bên giữ kết nối tới DB gốc.",
      },
    },
    quiz: {
      "rt-q1": {
        conceptTag: "Read-Through vs Cache-Aside",
        question:
          "Đâu là điểm khác biệt kiến trúc cốt lõi giữa Read-Through và Cache-Aside?",
        options: {
          a: {
            text: "Trong Read-Through, chính cache provider tự lấy dữ liệu thiếu từ origin DB; trong Cache-Aside, ứng dụng làm việc đó.",
          },
          b: {
            text: "Read-Through nạp trước toàn bộ database lúc khởi động; Cache-Aside nạp lười.",
            whyWrong: "Cả Read-Through và Cache-Aside đều là chiến lược lazy-loading chỉ nạp key ở lần miss đầu tiên.",
          },
          c: {
            text: "Read-Through không bao giờ sử dụng TTL hay chính sách eviction.",
            whyWrong: "Read-Through cache vẫn phụ thuộc nhiều vào TTL và thuật toán eviction LRU/LFU giống hệt Cache-Aside.",
          },
          d: {
            text: "Cache-Aside nằm nội tuyến trước DB còn Read-Through nằm tách ra bên cạnh.",
            whyWrong: "Điều đó đảo ngược hai topology: Read-Through là nội tuyến; Cache-Aside nằm bên cạnh.",
          },
        },
        explanation:
          "Cả hai mẫu đều nạp lười khi miss, nhưng Read-Through đóng gói bước fallback về DB vào bên trong tầng cache/proxy thay vì để trong mã nguồn ứng dụng.",
      },
      "rt-q2": {
        conceptTag: "Ví dụ Read-Through thực tế",
        question:
          "Thành phần hạ tầng thực tế nào là ví dụ kinh điển nhất cho Read-Through caching?",
        options: {
          a: {
            text: "Một edge PoP của Content Delivery Network (CDN) tự động kéo tệp `/assets/logo.png` bị thiếu từ S3 origin",
          },
          b: {
            text: "Một controller ứng dụng tự gọi thủ công `redis.get()`, `pg.query()` và `redis.set()`",
            whyWrong: "Tự gọi `get -> query -> set` trong mã ứng dụng là Cache-Aside.",
          },
          c: {
            text: "Một cron job chạy ban đêm xuất báo cáo CSV sang kho lưu trữ lạnh",
            whyWrong: "Xuất dữ liệu theo lô định kỳ không phải là Read-Through caching nội tuyến.",
          },
          d: {
            text: "Write-Ahead Log (WAL) của database truyền dòng thay đổi sang một replica",
            whyWrong: "WAL replication duy trì các bản sao database bền vững, không phải proxy tra cứu Read-Through nội tuyến.",
          },
        },
        explanation:
          "CDN và các cache nội tuyến được quản lý như AWS DynamoDB Accelerator (DAX) nằm trên đường đi chính: bên gọi gửi một request, và cache tự động kéo từ origin khi miss.",
      },
      "rt-q3": {
        conceptTag: "Đánh đổi Read-Through",
        question:
          "Vì sao nhiều đội kỹ thuật vẫn gắn bó với Cache-Aside hơn Read-Through khi dùng Redis tiêu chuẩn cùng database SQL quan hệ?",
        options: {
          a: {
            text: "Redis tiêu chuẩn không hỗ trợ sẵn việc thực thi các truy vấn SQL hay ORM join tùy ý khi bị cache miss.",
          },
          b: {
            text: "Read-Through về mặt vật lý không thể đạt hit ratio quá 50%.",
            whyWrong: "Hit ratio phụ thuộc vào tính cục bộ của working set và dung lượng, không phụ thuộc việc nạp nội tuyến hay do app điều phối.",
          },
          c: {
            text: "Cache-Aside không tốn bước nhảy mạng nào để chạm tới Redis.",
            whyWrong: "Cache-Aside vẫn giao tiếp với Redis qua mạng bình thường.",
          },
          d: {
            text: "Read-Through ép mọi lượt đọc phải bỏ qua RAM và đọc thẳng từ đĩa.",
            whyWrong: "Read-Through phục vụ các lượt cache hit trực tiếp từ RAM tốc độ cao.",
          },
        },
        explanation:
          "Redis thuần là một server cấu trúc dữ liệu chứ không phải SQL proxy; tự xây loader Read-Through chỉ xứng đáng khi một proxy/thư viện đồng nhất (như DAX, CDN, Hibernate L2) khớp với mô hình dữ liệu.",
      },
      "rt-q4": {
        conceptTag: "Tính sẵn sàng nội tuyến",
        question:
          "Nếu một proxy Read-Through nằm nối tiếp trực tiếp giữa `app-tier` và `pg-primary` mà không có cơ chế bypass fallback, điều gì xảy ra khi tầng cache bị crash?",
        options: {
          a: {
            text: "Các lượt đọc lỗi ngay lập tức vì `app-tier` không có đường kết nối trực tiếp tới `pg-primary`.",
          },
          b: {
            text: "Các lượt đọc tăng tốc mượt mà hơn vì bớt được một chặng mạng.",
            whyWrong: "Mất đi một proxy nội tuyến bắt buộc sẽ làm đứt kết nối chứ không giúp request chạy nhanh hơn.",
          },
          c: {
            text: "`pg-primary` tự phát phản hồi trực tiếp tới `client-read`.",
            whyWrong: "Database không bao giờ bỏ qua tầng ứng dụng để giao tiếp thẳng với người dùng cuối.",
          },
          d: {
            text: "Hit ratio tự động tăng lên 100%.",
            whyWrong: "Một cache đã crash có tỷ lệ hit bằng 0%.",
          },
        },
        explanation:
          "Read-Through nội tuyến tạo ra sự phụ thuộc cứng về tính sẵn sàng vào tầng cache, trừ khi được triển khai cụm HA có nhân bản hoặc cấu hình mạch bypass phía client.",
      },
      "rt-q5": {
        conceptTag: "Gom yêu cầu tập trung",
        question:
          "Read-Through mang lại lợi ích tinh tế nào so với Cache-Aside tự phát khi có 10 microservice khác nhau cùng đọc chung thực thể `Product`?",
        options: {
          a: {
            text: "Quy ước đặt tên key, định dạng serialize, chính sách TTL và gom miss (coalescing) được áp đặt nhất quán tại một nơi thay vì nhân bản ở 10 nơi.",
          },
          b: {
            text: "Mỗi microservice được tự do sáng tạo định dạng JSON không tương thích cho cùng một key Redis.",
            whyWrong: "Định dạng không tương thích giữa các service là lỗi của Cache-Aside thiếu phối hợp, điều mà Read-Through tập trung giúp ngăn chặn.",
          },
          c: {
            text: "Các microservice không còn cần xác thực hay giới hạn tốc độ (rate limiting) nữa.",
            whyWrong: "Các mẫu caching không thay thế hay loại bỏ các lớp kiểm soát bảo mật API.",
          },
          d: {
            text: "Nó loại bỏ hoàn toàn nhu cầu sử dụng database phía sau.",
            whyWrong: "Read-Through vẫn phụ thuộc vào origin database làm nguồn chân lý bền vững.",
          },
        },
        explanation:
          "Tập trung hóa việc nạp miss sau một tầng Read-Through duy nhất giúp ngăn tình trạng trôi lệch định dạng key và giảm gánh nặng bảo trì liên nhóm.",
      },
    },
    realWorldUseCases: [
      {
        system: "Cloudflare / CloudFront Origin-Pull CDN",
        scenario:
          "Các edge PoP chặn các HTTP GET; cache hit trả về ngay từ RAM/NVMe tại biên, còn miss tự động kích hoạt origin pull.",
        whyItFits:
          "Origin HTTP có khóa URL đồng nhất và ngữ nghĩa `Cache-Control` chuẩn rất lý tưởng cho các proxy Read-Through nội tuyến.",
      },
      {
        system: "Amazon DynamoDB Accelerator (DAX)",
        scenario:
          "Ứng dụng trỏ các lệnh gọi SDK DynamoDB vào endpoint của cụm DAX; DAX phục vụ hit trong vài micro-giây hoặc tự truy vấn DynamoDB khi miss.",
        whyItFits:
          "API dạng key-value và item-level của DynamoDB ánh xạ gọn gàng lên cache Read-Through nội tuyến mà không cần viết lại ứng dụng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Giữ logic nghiệp vụ ứng dụng sạch sẽ bằng cách tách phần nạp dữ liệu khi cache miss ra khỏi bên gọi.",
        "Chuẩn hóa định dạng serialize, TTL và gom lượt miss trên nhiều service tiêu thụ khác nhau.",
      ],
      cons: [
        "Yêu cầu plugin cache/proxy hoặc một service nội tuyến biết cách truy vấn kho lưu trữ gốc.",
        "Tạo sự phụ thuộc trên đường dẫn tới hạn vào tính sẵn sàng của cache nếu không có đường bypass hoặc triển khai multi-AZ.",
      ],
      useWhen:
        "Mẫu truy cập là tra cứu đồng nhất theo key (CDN, object store, key-value DB, L2 cache của ORM) được chia sẻ qua nhiều consumer.",
      avoidWhen:
        "Bạn chạy Redis thuần trên các truy vấn SQL phức tạp hoặc cần cơ chế fallback thẳng xuống DB an toàn khi cache gặp sự cố.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Cache nội tuyến (`redis-cache`) biết cách tự kéo các key bị thiếu trực tiếp từ `pg-primary`.",
        "Thao tác ghi trong kịch bản này vô hiệu hóa key đã cache thay vì giữ đệm ghi bẩn (dirty writes).",
      ],
      limitations: [
        "Topology DES dùng chung bố cục đường truyền vật lý (`app-tier -> redis-cache -> pg-primary`) để mô hình hóa rõ ràng việc chuyển tiếp miss nội tuyến.",
        "Không mô phỏng hệ thống phân tầng origin shielding đa vùng của CDN.",
      ],
      disclaimer:
        "Mô hình Read-Through nội tuyến mang tính khái niệm; triển khai thực tế như DAX hay CDN còn bổ sung nhân bản cụm và tùy chọn origin-shielding.",
    },
    references: {
      "ref-rfc9111-rt": {
        title: "RFC 9111: HTTP Caching",
        note: "Định nghĩa ngữ nghĩa caching chuẩn cho proxy/CDN Read-Through HTTP nội tuyến, thời gian tươi mới và xác thực lại.",
      },
      "ref-aws-dax-rt": {
        title: "Chiến lược Caching Database với Redis — Read-Through",
        note: "Đối chiếu kiến trúc provider Read-Through nội tuyến với Cache-Aside do ứng dụng tự điều khiển.",
      },
    },
  },

  // =========================================================================
  // 20. Write Through
  // =========================================================================
  "t3-20-write-through": {
    title: "Write-Through (Ghi xuyên tầng)",
    subtitle: "Cập nhật đồng bộ cả cache và database để đảm bảo độ tươi mới và tính bền vững cao",
    summary:
      "Khám phá cơ chế Write-Through caching, nơi mọi thao tác ghi đều cập nhật đồng bộ cả cache lẫn database bền vững trước khi trả về thành công—loại bỏ chi phí cold-read ngay sau khi ghi nhưng đánh đổi bằng độ trễ ghi cao hơn.",
    learningObjectives: [
      "Lần theo luồng ghi đồng bộ của Write-Through caching và đối chiếu hồ sơ độ trễ của nó với Cache-Aside và Write-Back.",
      "Giải thích vì sao Write-Through đảm bảo lưu trữ bền vững trong database gốc và giữ cho cache ấm ngay lập tức sau mỗi lần ghi.",
      "Nhận diện vì sao Write-Through gây lãng phí RAM cho dữ liệu ghi một lần nhưng không bao giờ đọc lại trừ khi đi kèm eviction hoặc TTL, cũng như vì sao tính nguyên tử ghi kép cần được xử lý cẩn thận.",
    ],
    theorySections: {
      "wt-synchronous-durability": {
        heading: "Cập nhật kép đồng bộ: Ưu tiên nhất quán hơn tốc độ ghi thuần",
        summary:
          "Write-Through cập nhật cache và chờ database gốc commit xong mới xác nhận hoàn tất thao tác ghi cho client.",
        body: "Khi ứng dụng sửa đổi một bản ghi theo Cache-Aside, nó xóa key đó đi, khiến người đọc tiếp theo chịu ngay một lượt cold cache miss (~60 ms). Write-Through giải quyết chi phí cold-read và rủi ro cache cũ này bằng cách định tuyến mọi lệnh ghi đồng bộ qua tầng cache: `redis-cache` cập nhật bản ghi trong RAM của mình VÀ lập tức chuyển tiếp lệnh ghi tới `pg-primary`, chỉ trả thành công cho `app-tier` sau khi `pg-primary` lưu trữ bền vững thay đổi đó. Trong mô phỏng này (với 25% lưu lượng là thao tác ghi), mọi lệnh ghi đều chịu trọn độ trễ ~42 ms của `pg-primary`, khiến p95 cao hơn so với workload thuần hit khi đọc—nhưng đổi lại mọi lượt đọc kế tiếp vào key vừa ghi đều hit ngay trong 2 ms với độ trễ cũ bằng không.",
        keyPoints: [
          "Luồng ghi: App -> Cache cập nhật mục -> Cache ghi DB đồng bộ -> Trả ACK sau khi DB đã commit.",
          "Không có rủi ro mất dữ liệu bẩn (dirty-data loss) khi cache sập vì `pg-primary` bền vững đã lưu mọi lệnh ghi được xác nhận.",
          "Kết hợp tự nhiên với Read-Through để các đối tượng mới ghi lập tức nóng và tươi mới cho người đọc.",
        ],
      },
      "wt-pitfalls-and-churn": {
        heading: "Thuế độ trễ ghi, ô nhiễm Cache và lỗi một phần",
        summary:
          "Write-Through phải trả đủ độ trễ database trên từng lần ghi và lưu vào cache cả những mục có thể chẳng bao giờ được đọc lại.",
        body: "Write-Through không bao giờ miễn phí. Thứ nhất, thông lượng ghi và tail latency vẫn bị giới hạn bởi `pg-primary` (`maxConcurrency: 4`, trần ghi ~95 RPS)—nếu lượng ghi vọt quá năng lực origin, các lệnh ghi đồng bộ sẽ xếp hàng và lỗi hệt như ghi thẳng vào DB không cache. Thứ hai, đưa những dữ liệu ít được đọc (như nhật ký kiểm toán hay hóa đơn hiếm khi mở lại) đi qua cache sẽ lấp đầy RAM hữu hạn bằng các mục nguội, đẩy những key đọc nóng thực sự bị evict ra ngoài trừ khi có quy tắc admission/eviction bảo vệ. Thứ ba, nếu thiếu bộ điều phối hoặc thứ tự chặt chẽ, trường hợp ghi DB thành công nhưng cập nhật cache thất bại (hoặc ngược lại) có thể gây lệch nhất quán ngắn—các hệ thống thực tế xử lý bằng cách commit DB trước, gắn TTL hoặc đồng bộ qua CDC (Change Data Capture).",
        keyPoints: [
          "Độ trễ p95 của thao tác ghi bằng chặng Cache + độ trễ ghi DB (~60 ms+); caching KHÔNG tăng tốc các lệnh ghi Write-Through đồng bộ.",
          "Ô nhiễm cache (cache pollution) xảy ra khi các key ghi nhiều nhưng hiếm đọc chiếm hết dung lượng RAM quý giá.",
          "Vượt quá công suất ghi của origin DB sẽ làm bão hòa trực tiếp `pg-primary` vì không có lệnh ghi nào được đệm hay gộp lại.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Write-Through đồng bộ",
    },
    guidedSteps: {
      "wt-step-1": {
        title: "Quan sát Write-Through đồng bộ ở 160 RPS",
        instruction:
          "Kiểm tra `Write Policy:` đã đặt thành `Write-Through` và chạy ở 160 RPS (25% ghi, 75% đọc). Quan sát phần lưu lượng ghi đi xuyên suốt tới `pg-primary`.",
        recommendedAction: "Để >= 25 request hoàn tất ở 160 RPS với Write Policy = Write-Through.",
        observationPrompt:
          "Ở 160 RPS (~40 ghi/giây + ~15 read miss/giây = ~55 thao tác DB/giây), `pg-primary` xử lý luồng ghi đồng bộ gọn gàng với tỷ lệ lỗi <= 2%.",
      },
      "wt-step-2": {
        title: "Đẩy tải lên 300–400 RPS để lộ ngưỡng ghi DB",
        instruction:
          "Tăng lưu lượng lên 300 hoặc 400 RPS trong khi giữ nguyên `Write-Through` và theo dõi mức sử dụng cùng độ sâu hàng đợi của `pg-primary`.",
        recommendedAction: "Chuyển RPS sang 300 hoặc 400 và quan sát tình trạng xếp hàng ở DB cùng tail latency.",
        observationPrompt:
          "Vì mọi thao tác ghi đều chặn đồng bộ chờ `pg-primary`, mức RPS ghi cao sẽ làm bão hòa origin DB 4-slot sớm hơn nhiều so với workload chỉ đọc.",
      },
    },
    experiments: {
      "wt-exp-write-latency-vs-write-back": {
        title: "Tail Latency: Write-Through vs. Write-Back",
        hypothesis:
          "Dưới cùng một workload 160 RPS (25% ghi), `Write-Through` có độ trễ p95 cao hơn rõ rệt so với `Write-Back` vì các lệnh ghi phải đợi `pg-primary`.",
        controlsToAdjust: ["RPS -> 160", "Write Policy -> Write-Through, sau đó Write-Back"],
        expectedObservation:
          "Trong Write-Through, 25% lệnh ghi đồng bộ đẩy p95 lên vùng DB ~55–80 ms; chuyển sang Write-Back làm p95 rơi xuống rất nhanh.",
        takeaway:
          "Write-Through chủ động trả chi phí độ trễ commit DB khi ghi để đảm bảo tuyệt đối không mất dữ liệu bẩn trong cache.",
      },
      "wt-exp-crash-zero-data-loss": {
        title: "Sập Cache không mất dữ liệu bẩn",
        hypothesis:
          "Crash `redis-cache` dưới chế độ `Write-Through` không làm mất bất kỳ lệnh ghi đã xác nhận nào vì mọi lệnh ghi đã commit vào `pg-primary`.",
        controlsToAdjust: ["Write Policy -> Write-Through", "Crash và Recover `redis-cache`"],
        expectedObservation:
          "Dù sự cố làm gián đoạn các request đang bay, `dataLossEvents` vẫn giữ bằng 0—khác hẳn Write-Back nơi các key bẩn đang đệm bị mất.",
        takeaway:
          "Write-Through là lựa chọn an toàn nhất khi tính bền vững của mọi thay đổi đã xác nhận là yêu cầu bất khả xâm phạm.",
      },
    },
    challenge: {
      title: "Vận hành Write-Through đồng bộ khỏe mạnh",
      prompt:
        "Giữ `Write Policy` đặt là `Write-Through` và cho ít nhất 25 request hoàn tất với tỷ lệ lỗi <= 2%.",
      hints: [
        "Đảm bảo `Write Policy:` là `Write-Through` và `redis-cache` đang khỏe mạnh.",
        "Nếu bạn vừa thử 400 RPS và làm bão hòa `pg-primary`, hãy quay lại 160 RPS (hoặc 80 RPS) rồi reset.",
      ],
      successMessage:
        "Đã vượt qua! Mọi lệnh ghi được xác nhận đều đã lưu đồng bộ xuống `pg-primary` và làm ấm trong `redis-cache` với tỷ lệ lỗi <= 2%.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Gửi workload hỗn hợp 75% đọc / 25% ghi, đòi hỏi độ bền vững tức thì khi ghi và hit nhanh khi đọc.",
        healthyBehavior:
          "Lượt đọc trả về trong ~10 ms khi cache hit; lượt ghi đồng bộ hoàn tất trong ~60 ms sau khi `pg-primary` commit.",
        failureMode:
          "Timeout và lỗi 503 tăng nhanh nếu lưu lượng ghi vượt quá trần ~95 ops/s của `pg-primary`.",
        tuningTip:
          "Tính toán IOPS và concurrency cho `pg-primary` theo đỉnh RPS ghi—Write-Through không thể che chắn DB trước thao tác ghi.",
      },
      "app-tier": {
        label: "App Server",
        role: "Chuyển tiếp lệnh đọc và ghi vào tầng cache Write-Through và chờ xác nhận commit đồng bộ.",
        healthyBehavior:
          "Giữ request mở lâu hơn một chút cho các thao tác ghi nhưng không đánh mất bảo đảm bền vững.",
        failureMode:
          "Các worker slot bị lấp đầy nếu thao tác ghi DB chậm gây áp lực ngược (back-pressure) lên kết nối phía trên.",
        tuningTip:
          "Tách riêng timeout đọc với timeout ghi chặt chẽ hơn hoặc dùng worker pool riêng cho luồng ghi dưới tải mutation nặng.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Lưu các bản ghi sạch (`dirty: false`) trong cache và chuyển tiếp mọi lệnh ghi đồng bộ tới `pg-primary`.",
        healthyBehavior:
          "Duy trì `dirtyEntries = 0` và làm ấm ngay các key vừa ghi cho những lượt đọc tiếp theo.",
        failureMode:
          "Nếu RAM đầy các key ghi một lần/không bao giờ đọc, các key đọc nóng hữu ích sẽ bị evict sớm.",
        tuningTip:
          "Đặt TTL ngắn hoặc tính toán dung lượng cẩn thận khi các key ghi nhiều hiếm khi được đọc lại.",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Commit đồng bộ mọi thao tác sửa đổi Write-Through trước khi trả về xác nhận thành công.",
        healthyBehavior:
          "Luôn giữ trạng thái chuẩn xác 100% với rủi ro mất đệm cache bẩn bằng không.",
        failureMode:
          "Bị bão hòa khi tổng lượt đọc cache-miss cộng với lượt ghi đồng bộ vượt quá ~95 ops/s.",
        tuningTip:
          "Dùng Write-Through cho dữ liệu tài chính, cấu hình hoặc phiên xác thực nơi việc mất dù chỉ một lệnh ghi đã ACK là không thể chấp nhận.",
      },
    },
    quiz: {
      "wt-q1": {
        conceptTag: "Cơ chế Write-Through",
        question:
          "Điều gì định nghĩa chính sách Write-Through caching khi ứng dụng cập nhật một key?",
        options: {
          a: {
            text: "Cả cache và database bền vững đều được cập nhật đồng bộ trước khi trả thành công cho bên gọi.",
          },
          b: {
            text: "Chỉ cache được cập nhật ngay; database được cập nhật theo lô vài phút sau đó.",
            whyWrong: "Trì hoãn ghi database bất đồng bộ trong bộ nhớ là Write-Back (Write-Behind), không phải Write-Through.",
          },
          c: {
            text: "Key trong cache bị xóa đi và không bao giờ nạp lại cho tới khi có lượt đọc tương lai.",
            whyWrong: "Xóa key khi ghi là cơ chế vô hiệu hóa của Cache-Aside.",
          },
          d: {
            text: "Database chỉ được cập nhật bất đồng bộ khi node cache tắt máy nhẹ nhàng.",
            whyWrong: "Write-Through lưu mọi lệnh ghi đồng bộ xuống DB ngay lập tức.",
          },
        },
        explanation:
          "Write-Through giữ cache và database đồng bộ ngay trên đường dẫn ghi tới hạn bằng cách đợi cả hai cập nhật cùng thành công.",
      },
      "wt-q2": {
        conceptTag: "Độ trễ Write-Through",
        question:
          "Vì sao Write-Through có độ trễ p95 cao hơn Write-Back khi 25% request là thao tác ghi?",
        options: {
          a: {
            text: "Vì mọi thao tác ghi phải chờ lệnh commit chậm ~42 ms của `pg-primary` thay vì trả về trong 2 ms từ RAM cache.",
          },
          b: {
            text: "Vì Write-Through mã hóa key bằng RSA 4096-bit trên mỗi lượt đọc.",
            whyWrong: "Write-Through không đòi hỏi mã hóa bất đối xứng cho từng lượt đọc.",
          },
          c: {
            text: "Vì Write-Through tắt tính năng cache hit ở các lượt đọc.",
            whyWrong: "Lượt đọc vẫn hit trong 2 ms; chỉ các lệnh ghi mới phải đợi origin DB.",
          },
          d: {
            text: "Vì Write-Through cố tình đánh rơi 25% gói tin.",
            whyWrong: "Write-Through không đánh rơi gói tin; độ trễ tăng thêm là thời gian lưu bền vững đồng bộ xuống DB.",
          },
        },
        explanation:
          "Vì 25% request đi xuyên qua `pg-primary` (~42 ms+), nhóm 5% chậm nhất (p95) phản ánh độ trễ ghi database chứ không phải tốc độ 2 ms của cache.",
      },
      "wt-q3": {
        conceptTag: "Độ bền vững khi crash",
        question:
          "Một node cache Write-Through đột ngột mất điện. Có bao nhiêu lệnh ghi đã được xác nhận trước đó bị mất?",
        options: {
          a: {
            text: "Bằng không, vì mọi lệnh ghi đã xác nhận đều đã được commit đồng bộ vào `pg-primary`.",
          },
          b: {
            text: "Toàn bộ lệnh ghi trong cửa sổ flush 500 ms vừa qua bị mất vĩnh viễn.",
            whyWrong: "Mất các lệnh ghi đệm trong cửa sổ flush là kịch bản lỗi của Write-Back, không phải Write-Through.",
          },
          c: {
            text: "Một nửa số lệnh ghi, tùy vào việc đang bật LRU hay LFU.",
            whyWrong: "Chính sách eviction không quyết định độ bền vững của các commit Write-Through đã được xác nhận.",
          },
          d: {
            text: "Tất cả các key chỉ đọc trong database gốc đều bị hỏng.",
            whyWrong: "Sự cố sập cache không bao giờ làm hỏng các dòng đã commit bên trong `pg-primary`.",
          },
        },
        explanation:
          "Write-Through đảm bảo không mất dữ liệu bẩn khi cache crash vì database phía sau luôn được cập nhật trước khi trả về thành công.",
      },
      "wt-q4": {
        conceptTag: "Ô nhiễm Write-Through",
        question:
          "Dịch vụ của bạn ghi 10,000 hóa đơn dùng một lần mỗi phút và người dùng hiếm khi mở lại chúng. Điều gì xảy ra nếu bạn cho mọi lệnh ghi hóa đơn đi qua một cache Write-Through nhỏ?",
        options: {
          a: {
            text: "Các bản ghi hóa đơn nguội tràn qua RAM và đẩy các key đọc nóng thực sự bị evict (ô nhiễm cache), kéo tụt hit ratio tổng thể.",
          },
          b: {
            text: "IOPS ghi của database giảm xuống bằng không.",
            whyWrong: "Write-Through vẫn ghi đồng bộ từng hóa đơn một xuống DB.",
          },
          c: {
            text: "Tỷ lệ hit khi đọc tự động tăng lên 100%.",
            whyWrong: "Việc đẩy mất các key nóng để nhường chỗ cho dữ liệu ghi một lần làm giảm tỷ lệ hit khi đọc.",
          },
          d: {
            text: "Database ngừng kiểm tra ràng buộc khóa chính duy nhất.",
            whyWrong: "Chính sách caching không bao giờ vô hiệu hóa các ràng buộc của database quan hệ.",
          },
        },
        explanation:
          "Write-Through háo hức cache mọi mục được ghi; với các key ghi một lần/hiếm đọc, nó gây lãng phí RAM quý giá và làm suy giảm hit rate của key nóng.",
      },
      "wt-q5": {
        conceptTag: "Tươi mới sau khi ghi",
        question:
          "Ưu thế lớn nhất của Write-Through (khi ghép với Read-Through) so với Cache-Aside ngay sau khi người dùng cập nhật hồ sơ của họ là gì?",
        options: {
          a: {
            text: "Hồ sơ vừa cập nhật đã ấm và tươi mới sẵn trong cache, tránh được cả lượt cold miss lẫn khoảng thời gian dữ liệu cũ.",
          },
          b: {
            text: "Nó giảm độ trễ ghi xuống thấp hơn tốc độ truy cập bộ nhớ.",
            whyWrong: "Write-Through làm tăng độ trễ ghi vì phải chờ lưu bền vững đồng bộ vào DB.",
          },
          c: {
            text: "Nó bỏ qua nhu cầu dùng khóa chính trong database.",
            whyWrong: "Database vẫn cần khóa chính và schema bình thường.",
          },
          d: {
            text: "Nó ngăn mọi người dùng khác đọc hồ sơ đó trong vòng 60 giây.",
            whyWrong: "Write-Through phục vụ ngay lập tức giá trị mới trong cache cho các lượt đọc kế tiếp.",
          },
        },
        explanation:
          "Do Write-Through nạp cache đồng thời với lệnh ghi DB, lượt đọc ngay sau đó sẽ hit tức thì với dữ liệu mới nhất.",
      },
    },
    realWorldUseCases: [
      {
        system: "Cache phần cứng CPU L1/L2 (chế độ Write-Through) & Bộ điều khiển lưu trữ",
        scenario:
          "Các hệ thống lưu trữ doanh nghiệp cấu hình Write-Through ghi block dữ liệu vào cả cache bộ điều khiển lẫn ổ lưu trữ bất khả biến trước khi trả ACK cho host.",
        whyItFits:
          "Đảm bảo không mất lệnh ghi đã ACK khi mất điện bộ điều khiển đồng thời tăng tốc các lượt đọc lại ngay sau đó.",
      },
      {
        system: "Control Plane quản lý Feature Flag & Cấu hình",
        scenario:
          "Thao tác chỉnh sửa của admin cập nhật đồng bộ PostgreSQL và Redis qua một config service trung tâm, giữ các lượt kiểm tra cờ đọc nhiều luôn nóng và nhất quán.",
        whyItFits:
          "Thay đổi cấu hình xảy ra thưa (chịu được độ trễ ghi) và phải xuất hiện tươi mới ngay lập tức trên mọi đầu đọc.",
      },
    ],
    tradeOffs: {
      pros: [
        "Không mất dữ liệu bẩn nếu node cache sập; tầng lưu trữ bền vững luôn được cập nhật mới nhất.",
        "Các bản ghi vừa ghi lập tức ấm và nhất quán trong cache cho những lượt đọc tiếp theo.",
      ],
      cons: [
        "Độ trễ ghi cao hơn: mọi lệnh ghi phải đợi lưu bền vững đồng bộ xuống database gốc.",
        "Có thể làm ô nhiễm bộ nhớ cache hữu hạn bằng các mục ghi một lần nhưng hiếm khi được đọc lại.",
      ],
      useWhen:
        "Tính bền vững dữ liệu và độ tươi mới ngay sau khi ghi (read-after-write) quan trọng hơn độ trễ ghi cực thấp, và dữ liệu vừa ghi có khả năng cao sẽ sớm được đọc.",
      avoidWhen:
        "Phải hứng chịu các đợt bùng nổ ghi tần suất cao (metrics, bộ đếm, thu thập IoT) hoặc chủ yếu ghi các bản ghi lưu trữ nguội.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Workload mô phỏng phát ra ~25% request ghi cùng 75% đọc (`cacheWritePolicy: 'write_through'`).",
        "Cập nhật cache và DB hoàn tất trọn vẹn mà không xảy ra lỗi chia tách cục bộ khi cả hai node đều khỏe mạnh.",
      ],
      limitations: [
        "Mô hình hóa chi phí ghi đồng bộ bằng việc đi xuyên qua `pg-primary`; không mô phỏng giao thức two-phase commit (2PC) phân tán giữa hai cụm cache và SQL độc lập.",
        "Không tách riêng phân phối độ phổ biến khác nhau giữa key đọc và key ghi.",
      ],
      disclaimer:
        "Mô hình Write-Through mang tính giáo dục; hệ thống thực tế cập nhật hai cụm cache và DB tách rời phải xử lý tình huống lỗi một phần (ví dụ DB commit thành công nhưng ghi cache bị timeout).",
    },
    references: {
      "ref-hennessy-patterson-wt": {
        title: "Computer Architecture: A Quantitative Approach — Cache Write Policies",
        note: "Đối chiếu nền tảng cả về phần cứng lẫn hệ thống giữa Write-Through và Write-Back về độ trễ, băng thông và tính nhất quán.",
      },
      "ref-aws-write-through": {
        title: "Chiến lược Caching Database với Redis — Write-Through",
        note: "Trình bày cách kết hợp Write-Through với Read-Through, đánh đổi xáo trộn cache (churn) và cách giảm nhẹ bằng TTL.",
      },
    },
  },

  // =========================================================================
  // 21. Write Back
  // =========================================================================
  "t3-21-write-back": {
    title: "Write-Back (Ghi trả sau)",
    subtitle: "Đệm ghi dưới mili-giây kèm xả dữ liệu bất đồng bộ—và bài toán đánh đổi mất dữ liệu",
    summary:
      "Khám phá cách Write-Back (Write-Behind) caching hấp thụ các đợt ghi dồn dập ngay trên RAM nhanh để đạt độ trễ p95 dưới 35 ms và gộp lệnh ghi, đồng thời làm lộ rõ cửa sổ rủi ro khi node crash trước lúc kịp xả bộ đệm bẩn.",
    learningObjectives: [
      "Giải thích cách Write-Back đệm các mục bẩn (dirty entries) trong bộ nhớ cache và xả bất đồng bộ chúng xuống tầng lưu trữ bền vững.",
      "Chứng minh cách Write-Back gộp các cập nhật lặp lại trên cùng hot key và giữ độ trễ ghi p95 tiệm cận độ trễ read-hit.",
      "Định lượng được rủi ro mất dữ liệu của các mục bẩn chưa kịp flush khi một node cache Write-Back bị crash.",
    ],
    theorySections: {
      "wb-async-buffering": {
        heading: "Đệm lệnh ghi trong bộ nhớ để đạt tốc độ cao và gộp ghi",
        summary:
          "Write-Back xác nhận lệnh ghi ngay khi RAM cache tiếp nhận, rồi xả các key bẩn theo lô một cách bất đồng bộ.",
        body: "Khi ứng dụng phải nạp hàng nghìn lượt tăng bộ đếm lượt xem, tín hiệu heartbeat telemetry hay trạng thái game mỗi giây, việc chờ 42 ms mỗi lần ghi vào `pg-primary` lập tức tạo cổ chai. Write-Back (còn gọi là Write-Behind) đảo ngược cam kết đó: `redis-cache` ghi bản cập nhật vào RAM, đánh dấu mục là `dirty: true`, và trả thành công ngay trong ~2 ms (`~10 ms` tổng độ trễ phía client). Định kỳ (mỗi `500 ms` trong mô phỏng này, hoặc khi một mục bẩn bị evict), `redis-cache` xả bất đồng bộ các mục bẩn tích lũy xuống `pg-primary`. Tuyệt vời hơn nữa, nếu key `k-3` bị cập nhật 50 lần trong vòng 500 ms, Write-Back gộp (coalesce) cả 50 thay đổi đó thành một lần flush DB cuối cùng duy nhất—cắt giảm mạnh IOPS ghi của database.",
        keyPoints: [
          "Độ trễ ghi ngang bằng tốc độ RAM (~2 ms thời gian xử lý cache) thay vì độ trễ commit đĩa/SQL (~42 ms).",
          "Gộp ghi (write coalescing) hấp thụ các cập nhật lặp đi lặp lại vào hot key, giảm mạnh khuếch đại ghi (write amplification) xuống database.",
          "Làm phẳng các đỉnh ghi đột biến thành các đợt xả nền đều đặn theo lô.",
        ],
      },
      "wb-dirty-data-loss-risk": {
        heading: "Đánh đổi độ bền vững: Bộ đệm bẩn và cửa sổ sự cố",
        summary:
          "Bất kỳ lệnh ghi đã ACK nào còn nằm ở trạng thái dirty trong RAM cache khả biến sẽ mất vĩnh viễn nếu node cache sập trước khi xả xuống DB.",
        body: "Write-Back đánh đổi tính bền vững nghiêm ngặt để lấy hiệu năng ghi cực hạn. Vì `app-tier` đã báo với client là '200 OK — đã lưu!' trong khi giá trị mới vẫn chỉ nằm trong `redis-cache` (`dirtyEntries > 0`), một sự cố kernel panic, OOM-kill hay mất điện đột ngột trên `redis-cache` sẽ xóa sạch các cập nhật chưa xả đó trước khi `pg-primary` kịp nhìn thấy (`dataLossEvents`). Các kiến trúc Write-Back thực tế—như OS page cache, cơ chế dirty-page writeback của Linux hay pipeline Kafka/Redis AOF—thu hẹp vùng rủi ro này bằng NVRAM có pin dự phòng, nhân bản đa node trước khi ACK hoặc chu kỳ xả ngắn, chấp nhận rằng mất vài mili-giây cuối cùng của telemetry hay trạng thái phi tài chính là sự đánh đổi hợp lý.",
        keyPoints: [
          "Không bao giờ dùng Write-Back đơn node trên RAM khả biến cho sổ cái tài chính, giữ chỗ tồn kho hay commit thanh toán.",
          "Khôi phục sau sự cố phải đối soát khoảng mất mát dữ liệu bẩn (`dataLossEvents`) hoặc nhân bản bộ đệm bẩn qua các miền lỗi độc lập.",
          "Cảnh giác áp lực ngược khi xả (flush back-pressure): nếu tốc độ ghi mới kéo dài vượt quá công suất xả, bộ đệm bẩn sẽ phình to không giới hạn cho tới khi eviction bị kẹt.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Write-Back p95 <= 35ms",
    },
    guidedSteps: {
      "wb-step-1": {
        title: "So sánh độ trễ Write-Through vs. Write-Back ở 200 RPS",
        instruction:
          "Thử nhanh `Write-Through` ở 200 RPS để thấy p95 vượt mốc 60 ms, sau đó chuyển `Write Policy:` sang `Write-Back` rồi reset và chạy lại.",
        recommendedAction: "Chuyển Write Policy sang Write-Back ở 200 RPS và để >= 30 request hoàn tất.",
        observationPrompt:
          "Vì 25% luồng ghi xử lý ngay trong bộ nhớ `redis-cache` (tổng ~10 ms), p95 giảm mạnh xuống dưới 35 ms ngay khi tập working set nóng ấm lên.",
      },
      "wb-step-2": {
        title: "Quan sát mất bộ đệm bẩn khi Cache bị crash",
        instruction:
          "Khi `Write-Back` đang bật, quan sát chỉ số `dirtyEntries` trong thống kê cache, rồi crash `redis-cache` để chứng kiến `dataLossEvents` tăng lên cho các lệnh ghi chưa kịp xả.",
        recommendedAction: "Crash `redis-cache` giữa lúc đang có lệnh ghi, kiểm tra thống kê mất dữ liệu, sau đó khôi phục và reset để hoàn thành thử thách.",
        observationPrompt:
          "Làm sập `redis-cache` lập tức làm mất sạch mọi mục bẩn đang chờ chu kỳ xả bất đồng bộ 500 ms.",
      },
    },
    experiments: {
      "wb-exp-burst-absorption": {
        title: "Hấp thụ đợt bùng nổ ghi ở RPS cao",
        hypothesis:
          "Ở 400 RPS (25% ghi = 100 lệnh ghi/s), `Write-Back` duy trì độ trễ thấp và lỗi gần như bằng không trong khi `Write-Through` làm quá tải `pg-primary`.",
        controlsToAdjust: ["RPS -> 400", "Write Policy -> Write-Back so sánh với Write-Through"],
        expectedObservation:
          "Write-Through bị nghẽn cổ chai ở `pg-primary` (giới hạn ~95 ops/s), còn Write-Back giữ độ trễ phía client nhanh bằng cách đệm lệnh ghi trong RAM.",
        takeaway:
          "Write-Back tách rời độ trễ ghi phía người dùng khỏi điểm nghẽn lưu trữ bền vững chậm hơn.",
      },
      "wb-exp-dirty-window-crash": {
        title: "Định lượng mất dữ liệu từ bộ đệm bẩn",
        hypothesis:
          "Crash `redis-cache` khi `Write-Back` đang bật ghi nhận `dataLossEvents > 0`, trong khi `Write-Through` ghi nhận `0`.",
        controlsToAdjust: ["Write Policy -> Write-Back", "Crash `redis-cache`"],
        expectedObservation:
          "Mọi key bẩn chưa kịp xả nằm trong cache tại thời điểm crash đều trở thành các thay đổi đã ACK nhưng bị thất thoát.",
        takeaway:
          "Ghi đệm tốc độ cao luôn mang theo một cửa sổ rủi ro bền vững trừ khi được bảo chứng bởi log nhân bản hoặc bộ nhớ có nguồn dự phòng.",
      },
    },
    challenge: {
      title: "Đạt p95 <= 35 ms với Write-Back",
      prompt:
        "Chọn `Write-Back` ở mục `Write Policy`, giữ `redis-cache` khỏe mạnh và để ít nhất 30 request hoàn tất với độ trễ p95 <= 35 ms.",
      hints: [
        "Đặt `Write Policy:` thành `Write-Back`.",
        "Reset và chạy ở 200 RPS cho tới khi tỷ lệ cold read miss giảm xuống dưới 5% tổng request hoàn tất để p95 hạ <= 35 ms.",
      ],
      successMessage:
        "Đạt yêu cầu! Write-Back đã đệm các thao tác ghi trong RAM và đưa độ trễ p95 xuống dưới 35 ms.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Gửi hỗn hợp 75% đọc và 25% ghi ở mức 200–400 RPS.",
        healthyBehavior:
          "Nhận phản hồi p95 dưới 35 ms cho cả lượt đọc trúng cache lẫn lượt ghi đệm trong RAM.",
        failureMode:
          "Tin rằng các lệnh ghi đã ACK đều an toàn dù các mục bẩn thực chất chưa hề chạm tới `pg-primary`.",
        tuningTip:
          "Chỉ dùng Write-Back khi client chấp nhận mất dữ liệu trong khoảng một chu kỳ flush gần nhất (ví dụ 500 ms đếm lượt xem).",
      },
      "app-tier": {
        label: "App Server",
        role: "Đẩy thẳng lệnh ghi vào `redis-cache` và trả về ngay lập tức mà không chờ `pg-primary`.",
        healthyBehavior:
          "Duy trì tỷ lệ chiếm dụng worker rất thấp vì các thao tác ghi kết thúc chỉ trong vài mili-giây.",
        failureMode:
          "Không thể phát hiện đồng bộ lỗi xả database xảy ra sau thời điểm đã trả ACK.",
        tuningTip:
          "Phát cảnh báo dead-letter nếu các worker xả nền liên tục thất bại khi ghi xuống origin database.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Đệm lệnh ghi thành các mục `dirty: true` trong RAM và xả bất đồng bộ các key bẩn mỗi 500 ms (hoặc khi bị evict).",
        healthyBehavior:
          "Hấp thụ các đợt bùng nổ ghi và gộp nhiều cập nhật lên cùng một key trước khi xả một lần duy nhất.",
        failureMode:
          "Bất kỳ cú crash đột ngột nào cũng làm mất toàn bộ `dirtyEntries` chưa kịp xả (`dataLossEvents`).",
        tuningTip:
          "Tinh chỉnh chu kỳ flush cẩn thận: chu kỳ ngắn giảm cửa sổ mất mát; chu kỳ dài tăng hiệu quả gộp ghi.",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Nhận các đợt xả bất đồng bộ đã được gộp và thỉnh thoảng các lượt read miss thay vì từng lệnh ghi thô từ client.",
        healthyBehavior:
          "Vận hành êm ái với IOPS ghi giảm mạnh nhờ cơ chế gộp trong bộ nhớ.",
        failureMode:
          "Bị tụt lại phía sau nếu tốc độ ghi key mới duy nhất kéo dài vượt quá công suất xả lô bất đồng bộ.",
        tuningTip:
          "Đảm bảo các tiến trình xả nền sử dụng câu lệnh lô `UPSERT` / `INSERT ... ON CONFLICT` để tối đa hóa thông lượng DB.",
      },
    },
    quiz: {
      "wb-q1": {
        conceptTag: "Cơ chế Write-Back",
        question:
          "Vì sao Write-Back caching giảm mạnh độ trễ ghi p95 so với Write-Through?",
        options: {
          a: {
            text: "Lệnh ghi trả về ngay sau khi cập nhật RAM cache nhanh, đẩy việc ghi xuống database chậm hơn sang một tiến trình xả bất đồng bộ.",
          },
          b: {
            text: "Write-Back xóa vĩnh viễn database gốc để lệnh ghi không bao giờ chạm đĩa.",
            whyWrong: "Write-Back vẫn xả các mục bẩn xuống database gốc một cách bất đồng bộ.",
          },
          c: {
            text: "Write-Back nén gói tin TCP xuống còn 0 byte.",
            whyWrong: "Nén gói tin mạng không loại bỏ được độ trễ đĩa/truy vấn đồng bộ của DB.",
          },
          d: {
            text: "Write-Back từ chối mọi request ghi trên ngưỡng 50 RPS.",
            whyWrong: "Write-Back hấp thụ mức RPS ghi cao chứ không từ chối chúng.",
          },
        },
        explanation:
          "Loại bỏ bước lưu database đồng bộ khỏi đường dẫn request tới hạn giúp lệnh ghi hoàn tất ở tốc độ RAM cache (~2 ms).",
      },
      "wb-q2": {
        conceptTag: "Gộp lệnh ghi",
        question:
          "Một bộ đếm livestream đang viral tăng giá trị key `view:991` lên 500 lần trong một cửa sổ xả Write-Back 500 ms. Lý tưởng nhất thì Write-Back sẽ xả bao nhiêu bản cập nhật database cho `view:991`?",
        options: {
          a: {
            text: "1 bản cập nhật đã gộp chứa giá trị tổng hợp mới nhất",
          },
          b: {
            text: "500 câu lệnh SQL `UPDATE` tuần tự riêng lẻ",
            whyWrong: "Phát đi 500 lệnh ghi tách biệt nghĩa là không có gộp ghi xảy ra (giống Write-Through).",
          },
          c: {
            text: "0 bản cập nhật mãi mãi, vì bộ đếm không bao giờ lưu trữ bền vững",
            whyWrong: "Các mục bẩn vẫn xả xuống DB khi kết thúc chu kỳ hoặc khi bị evict.",
          },
          d: {
            text: "1,000 bản cập nhật (mỗi lần đọc và ghi cache một lần)",
            whyWrong: "Thao tác đọc không làm bẩn mục cache hay kích hoạt lệnh ghi DB.",
          },
        },
        explanation:
          "Cơ chế gộp ghi (write coalescing) thu gọn hàng chục đến hàng nghìn lần ghi đè trung gian trên cùng một hot key thành một lần xả DB cuối cùng.",
      },
      "wb-q3": {
        conceptTag: "Mất dữ liệu bẩn",
        question:
          "Workload nào KHÔNG BAO GIỜ nên sử dụng Write-Back caching một node trên bộ nhớ khả biến?",
        options: {
          a: {
            text: "Xác thực thanh toán tài chính và chuyển khoản số dư ngân hàng",
          },
          b: {
            text: "Bộ đếm lượt xem video không tối quan trọng và thống kê lượt hiển thị quảng cáo",
            whyWrong: "Bộ đếm chấp nhận sai số nhỏ trong cửa sổ crash và hưởng lợi cực lớn từ gộp ghi.",
          },
          c: {
            text: "Cập nhật vị trí con trỏ chuột tức thời trong ứng dụng bảng trắng cộng tác",
            whyWrong: "Dữ liệu trạng thái tạm thời rất phù hợp với đệm trong bộ nhớ tốc độ cao.",
          },
          d: {
            text: "Cache trang bẩn cấp hệ điều hành cho các tệp dựng tạm thời (scratch build artifacts)",
            whyWrong: "Các bản build tạm sẵn sàng đánh đổi độ bền vững khi sập nguồn để lấy tốc độ.",
          },
        },
        explanation:
          "Vì các mục bẩn chưa kịp flush sẽ biến mất nếu node cache crash, hệ thống đòi hỏi độ bền vững ACID nghiêm ngặt không bao giờ được ACK thanh toán từ bộ nhớ Write-Back khả biến.",
      },
      "wb-q4": {
        conceptTag: "Xả bẩn khi Eviction",
        question:
          "Trong một Write-Back cache cài đặt đúng chuẩn, điều gì bắt buộc phải xảy ra trước khi chính sách eviction gỡ bỏ một mục đang `dirty` để lấy chỗ cho key mới?",
        options: {
          a: {
            text: "Mục bẩn đó phải được xả xuống database gốc trước để các cập nhật đang chờ không bị âm thầm vứt bỏ.",
          },
          b: {
            text: "Mục bẩn bị xóa âm thầm còn database gốc được rollback lại.",
            whyWrong: "Vứt bỏ mục bẩn khi evict sẽ gây mất dữ liệu âm thầm ngay trong vận hành bình thường!",
          },
          c: {
            text: "Cache đóng băng vĩnh viễn và từ chối mọi lượt đọc.",
            whyWrong: "Cache xả các mục bẩn bị chọn làm nạn nhân rồi tiếp tục phục vụ lưu lượng bình thường.",
          },
          d: {
            text: "Cache tự động đổi mục đó sang FIFO mà không cần xả.",
            whyWrong: "Thay đổi thứ tự eviction không giúp lưu trạng thái bẩn xuống database.",
          },
        },
        explanation:
          "Evict một mục bẩn chưa xả đòi hỏi phải ghi ngược nó xuống tầng lưu trữ bền vững trước—đó là một lý do áp lực cache khi ghi nặng vẫn có thể bị khựng vì chờ DB flush.",
      },
      "wb-q5": {
        conceptTag: "Ví dụ OS Page Cache",
        question:
          "Kỹ sư backend chạm trán Write-Back caching mỗi ngày ở đâu ngay cả khi chưa từng triển khai Redis?",
        options: {
          a: {
            text: "OS Page Cache của Linux, nơi đánh dấu các trang tệp vừa ghi là dirty trong RAM và xả bất đồng bộ qua luồng kernel `pdflush`/`flush` trừ khi gọi `fsync()`.",
          },
          b: {
            text: "Các DNS recursive resolver trả lời truy vấn bản ghi `A`.",
            whyWrong: "DNS resolver là Read-Through cache, không phải bộ đệm Write-Back cho thay đổi tại origin.",
          },
          c: {
            text: "Cơ chế ghim chứng chỉ TLS X.509 tĩnh trên trình duyệt.",
            whyWrong: "Ghim chứng chỉ là kiểm tra mật mã học, không phải bộ đệm lưu trữ Write-Back.",
          },
          d: {
            text: "HTTP Load Balancer stateless chạy Round-Robin.",
            whyWrong: "Load Balancer định tuyến lưu lượng chứ không đệm các thay đổi lưu trữ bẩn.",
          },
        },
        explanation:
          "OS page cache và buffer pool của database (như `shared_buffers` của PostgreSQL đi kèm WAL) chính là các hệ thống Write-Back kinh điển.",
      },
    },
    realWorldUseCases: [
      {
        system: "Linux Page Cache & PostgreSQL Buffer Pool (Checkpoint Write-Back)",
        scenario:
          "Các sửa đổi chạm vào trang RAM ngay lập tức (bộ đệm `dirty`) và xả bất đồng bộ xuống đĩa theo các checkpoint gom lô, được bảo vệ độ bền bởi WAL ghi tuần tự.",
        whyItFits:
          "Gộp các thao tác ghi trang ngẫu nhiên thành I/O tuần tự trong khi WAL loại bỏ rủi ro mất dữ liệu của RAM khả biến.",
      },
      {
        system: "Hệ thống phân tích lưu lượng lớn & Bộ đếm Like/View",
        scenario:
          "Các nền tảng mạng xã hội cộng dồn `INCR` ngay trong RAM Redis và đồng bộ theo lô phần chênh lệch (delta) sang PostgreSQL/ClickHouse sau mỗi vài giây.",
        whyItFits:
          "Biến 10,000 lượt tăng/giây thành 1 bản cập nhật lô/giây giúp tránh tranh chấp khóa (lock contention) trên database chính.",
      },
    ],
    tradeOffs: {
      pros: [
        "Độ trễ ghi cực thấp (tốc độ bộ nhớ) và hấp thụ mượt mà các đợt tăng đột biến lưu lượng ghi.",
        "Gộp lệnh ghi cắt giảm mạnh IOPS của database phía sau khi các hot key cập nhật liên tục.",
      ],
      cons: [
        "Rủi ro mất dữ liệu vĩnh viễn nếu node cache sập trước khi các mục bẩn kịp xả xuống kho bền vững.",
        "Độ phức tạp vận hành cao hơn: cần lập lịch flush, writeback khi evict và giám sát độ trễ đồng bộ xuống DB.",
      ],
      useWhen:
        "Thu nhận các cập nhật tần suất cao lên hot key (bộ đếm, telemetry, trạng thái phiên) nơi mất mát dưới một giây khi crash có thể chấp nhận hoặc được giảm thiểu qua replication/WAL.",
      avoidWhen:
        "Mọi lệnh ghi đã ACK đều đòi hỏi độ bền vững ACID tức thì (giao dịch tài chính, thanh toán đơn hàng, thông tin xác thực).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Cache đệm các key bẩn trong RAM (`dirty: true`) và chạy chu kỳ xả định kỳ tất định mỗi `500 ms`.",
        "Evict một mục bẩn làm tăng `dirtyFlushedCount` để biểu thị việc xả trước khi xóa khỏi RAM.",
      ],
      limitations: [
        "Không vẽ tường minh các gói tin flush mô phỏng qua cạnh `redis-cache -> pg-primary` để trực quan hóa đường đi của client tập trung vào độ trễ request.",
        "Mô hình hóa lỗi cache một node thay vì xác nhận đồng bộ từ replica trong Redis Sentinel/Cluster.",
      ],
      disclaimer:
        "Mô hình giáo dục về độ trễ và độ bền vững của Write-Back; các pipeline Write-Back thực tế còn phải giới hạn mức tăng hàng đợi nếu DB gốc bị chậm lại.",
    },
    references: {
      "ref-pg-shared-buffers": {
        title: "Tài liệu PostgreSQL: Quản lý Buffer & Checkpoints",
        note: "Giải thích cách PostgreSQL đánh dấu trang `shared_buffers` bẩn trong RAM và xả bất đồng bộ qua background writer/checkpointer trong khi dựa vào WAL.",
      },
      "ref-hennessy-patterson-wb": {
        title: "Computer Architecture: A Quantitative Approach — Write-Back Caches",
        note: "Chuẩn hóa khái niệm dirty bit, gộp ghi và ngữ nghĩa write-allocate.",
      },
    },
  },

  // =========================================================================
  // 22. TTL and Cache Invalidation
  // =========================================================================
  "t3-22-ttl-and-cache-invalidation": {
    title: "TTL và Vô hiệu hóa Cache",
    subtitle: "Giới hạn khoảng dữ liệu cũ bằng Time-to-Live, hết hạn lười vs. chủ động và invalidation",
    summary:
      "Chinh phục bài toán khó nổi tiếng của Phil Karlton—cache invalidation—bằng cách cân bằng thời gian sống TTL, xóa theo sự kiện tường minh, dọn dẹp lười vs. chủ động và TTL jitter để tránh các đợt hết hạn đồng loạt.",
    learningObjectives: [
      "Giải thích được sự đánh đổi nghịch đảo giữa thời lượng TTL, khoảng cửa sổ dữ liệu cũ và tỷ lệ miss về origin database.",
      "So sánh cơ chế hết hạn lười (khi đọc) với chủ động (lấy mẫu định kỳ) và giải thích vì sao Redis kết hợp cả hai.",
      "Nhận diện được vì sao các TTL cố định đồng loạt tạo ra các đỉnh hết hạn định kỳ và cách TTL jitter làm phẳng lưu lượng về origin.",
    ],
    theorySections: {
      "ttl-staleness-vs-misses": {
        heading: "Time-to-Live (TTL): Hợp đồng giới hạn độ cũ của dữ liệu",
        summary:
          "TTL chốt tuổi đời tối đa của dữ liệu cũ trong cache, đánh đổi độ tươi mới với các lượt miss nạp lại định kỳ trên origin database.",
        body: "Phil Karlton từng nói đùa nổi tiếng rằng chỉ có hai thứ khó trong Khoa học Máy tính: vô hiệu hóa cache (cache invalidation) và đặt tên. Mọi giá trị trong cache đều là ảnh chụp của sự thật trong quá khứ. Đặt Time-to-Live (`ttlMs`) thiết lập một hợp đồng tươi mới rõ ràng: không mục nào ở lại `redis-cache` quá mốc `expiresAtMs`. Trong mô phỏng này (`ttlMs: 1200 ms`, `capacity: 24`), các mục hết hạn nhanh hơn hẳn các bài 8000 ms trước đó. TTL ngắn giữ độ trễ cũ thật chặt (tối đa 1.2 giây) mà không cần hệ thống hook phức tạp trên luồng ghi, nhưng lại làm tăng tỷ lệ miss ở trạng thái ổn định vì key liên tục hết hạn và truy vấn lại `pg-primary`. TTL dài tối đa hóa hit ratio, song đòi hỏi cơ chế invalidation tường minh (`DEL` hoặc sự kiện CDC) mỗi khi bản ghi gốc thay đổi.",
        keyPoints: [
          "TTL ngắn ưu tiên tính tươi mới mà không cần hạ tầng invalidation, đổi lại là tần suất nạp lại từ origin cao hơn.",
          "TTL dài tối đa hóa hit ratio và che chắn DB, nhưng bắt buộc phải có invalidation theo sự kiện đáng tin cậy khi dữ liệu đổi.",
          "Thực hành tốt nhất trong production là kết hợp `DEL` tường minh khi ghi cùng một TTL hữu hạn làm lưới an toàn.",
        ],
      },
      "ttl-expiry-mechanics-and-jitter": {
        heading: "Hết hạn lười vs. chủ động và Làn sóng hết hạn đồng bộ",
        summary:
          "Cache kết hợp hết hạn lười khi đọc với lấy mẫu chủ động ở nền—và thêm TTL jitter ngẫu nhiên để ngăn các key hết hạn cùng lúc.",
        body: "Cache thực sự cưỡng chế hàng triệu TTL như thế nào mà không tạo một timer riêng cho từng key? Redis dùng cơ chế lai hai lớp: (1) Hết hạn lười (lazy expiration) kiểm tra `now >= expiresAtMs` ngay lúc tra cứu (`GET`) và xóa mục hết hạn tại chỗ, đảm bảo client không bao giờ đọc phải trạng thái quá hạn; (2) Hết hạn chủ động định kỳ (active periodic expiration) lấy mẫu ngẫu nhiên một tập con các key có TTL mỗi 100 ms để những key không bao giờ được đọc lại không gây rò rỉ RAM vĩnh viễn. Quan trọng không kém là TTL jitter: nếu một batch job nạp ấm 10,000 key lúc `12:00:00` với cùng `TTL = 3600s`, toàn bộ 10,000 key sẽ hết hạn đúng lúc `13:00:00`, dội xuống `pg-primary` một cơn bão miss đồng bộ. Cộng thêm jitter ngẫu nhiên `±10–20%` (`ttl + rand(-jitter, +jitter)`) giúp rải đều các lần hết hạn theo thời gian.",
        keyPoints: [
          "Hết hạn lười đảm bảo tính tươi mới lúc đọc mà không tốn CPU nền cho các key đang hoạt động.",
          "Lấy mẫu ngẫu nhiên chủ động thu hồi bộ nhớ từ các key lạnh đã hết hạn nhưng không còn lượt đọc nào tới nữa.",
          "TTL jitter (`baseTTL ± 15%`) ngăn chặn hiện tượng sập vách hết hạn tương quan (correlated expiry cliffs) sau các đợt làm ấm cache hàng loạt.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Độ trễ hết hạn có giới hạn",
    },
    guidedSteps: {
      "ttl-step-1": {
        title: "Quan sát hết hạn định kỳ ở 180 RPS",
        instruction:
          "Chạy mô phỏng ở 180 RPS với TTL chặt `1200 ms` và theo dõi chỉ số `expirations` tăng đều trong telemetry của cache khi các key trôi qua mốc 1.2 giây.",
        recommendedAction: "Để >= 30 request hoàn tất ở 180 RPS và giám sát số lần hết hạn, hit ratio và độ trễ p95.",
        observationPrompt:
          "Khác với mốc nền TTL 8000 ms, các key nóng hết hạn mỗi 1.2 giây và kích hoạt các lượt làm mới định kỳ tới `pg-primary`, đẩy p95 nhích lên nhưng vẫn <= 95 ms.",
      },
      "ttl-step-2": {
        title: "Thử tải làm mới khi hết hạn ở 340–480 RPS",
        instruction:
          "Tăng RPS lên 340 rồi 480 để xem các lần hết hạn TTL định kỳ cộng hưởng với lưu lượng cao đẩy `pg-primary` sát ngưỡng bão hòa thế nào.",
        recommendedAction: "Thử mức 340 RPS và 480 RPS, quan sát độ sâu hàng đợi DB và tỷ lệ lỗi, sau đó quay về 180 RPS để giữ lỗi <= 2%.",
        observationPrompt:
          "TTL ngắn nhân lên tải làm mới origin khi RPS cao—buộc kỹ sư phải cân bằng khéo léo giữa tính tươi mới và công suất DB.",
      },
    },
    experiments: {
      "ttl-exp-expiry-refresh-rate": {
        title: "Tải Origin từ sự xáo trộn TTL ngắn",
        hypothesis:
          "Với `ttlMs = 1200 ms` và `capacity = 24`, p95 ở trạng thái ổn định sẽ cao hơn so với TTL `8000 ms` vì các key nóng hết hạn buộc phải truy vấn lại DB định kỳ.",
        controlsToAdjust: ["RPS -> 80, sau đó 180, sau đó 340"],
        expectedObservation:
          "Ngay cả sau giai đoạn làm ấm, `expirations` vẫn tăng liên tục và gửi các truy vấn làm mới định kỳ tới `pg-primary`, giữ p95 quanh ~45–80 ms.",
        takeaway:
          "Mỗi lần cắt giảm TTL đều đánh đổi trực tiếp độ cũ thấp hơn lấy tỷ lệ miss về origin ở trạng thái ổn định cao hơn.",
      },
      "ttl-exp-crash-flush": {
        title: "Vô hiệu hóa khẩn cấp bằng Flush / Khởi động lại Cache",
        hypothesis:
          "Crash và khôi phục `redis-cache` mô phỏng một đợt flush cụm khẩn cấp, xóa sạch toàn bộ TTL và buộc xác thực lại ngay lập tức với origin.",
        controlsToAdjust: ["Crash `redis-cache`", "Recover `redis-cache`"],
        expectedObservation:
          "Mọi mục được dọn sạch; các lượt miss sau phục hồi nạp lại giá trị tươi mới từ DB với cái giá là một nhịp tăng nhẹ độ trễ tạm thời.",
        takeaway:
          "Hãy giữ tiền tố phiên bản namespace (ví dụ `v2:product:42`) làm lối thoát invalidation tức thì không downtime thay vì phải flush toàn bộ cụm.",
      },
    },
    challenge: {
      title: "Giữ các đợt làm mới TTL chặt trong ngưỡng p95 <= 95 ms",
      prompt:
        "Duy trì cơ chế invalidation cache khỏe mạnh dưới chính sách TTL 1200 ms cho tới khi ít nhất 30 request hoàn tất với tỷ lệ lỗi <= 2% và độ trễ p95 <= 95 ms.",
      hints: [
        "Chạy ở 180 RPS (hoặc 80 RPS nếu bạn vừa làm bão hòa DB ở 480 RPS) với `redis-cache` khỏe mạnh.",
        "Reset nếu bạn vừa kích hoạt crash node để các lỗi ban đầu không làm vượt ngưỡng 2%.",
      ],
      successMessage:
        "Làm tốt lắm! Bạn đã giữ các lượt làm mới origin do TTL trong giới hạn p95 <= 95 ms và tỷ lệ lỗi <= 2%.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Gửi lưu lượng đọc ổn định với chỉ số p95 phản ánh cả các lượt làm mới định kỳ khi TTL hết hạn.",
        healthyBehavior:
          "Nhận phần lớn hit 10 ms xen kẽ với các lượt miss làm mới giới hạn ~60 ms mỗi khi TTL 1200 ms trôi qua.",
        failureMode:
          "Gặp các đợt timeout nếu quá nhiều key hết hạn cùng một thời điểm dưới RPS cao.",
        tuningTip:
          "Kết hợp ngữ nghĩa `stale-while-revalidate` với TTL để client nhận phản hồi nhanh hơi cũ một chút trong lúc làm mới ở nền.",
      },
      "app-tier": {
        label: "App Server",
        role: "Đọc xuyên qua `redis-cache` mà không cần tự theo dõi tuổi đời của từng key.",
        healthyBehavior:
          "Dựa vào TTL của cache và các bước invalidation trên luồng ghi để giới hạn tuổi dữ liệu tối đa.",
        failureMode:
          "Dùng TTL cố định không jitter trong lúc nạp ấm hàng loạt sẽ gây bão hết hạn đồng bộ phía sau.",
        tuningTip:
          "Thêm jitter ngẫu nhiên `±10–20%` vào mọi lệnh ghi TTL `EX` / `PX`, hoặc dùng tiền tố phiên bản key để invalidation logic tức thời.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Theo dõi `expiresAtMs` (`1200 ms` TTL, sức chứa `24`) và dọn key hết hạn một cách lười lúc đọc và lúc chèn mới.",
        healthyBehavior:
          "Giới hạn độ cũ tối đa ở mức 1.2 giây trong khi giữ RAM gọn gàng không rò rỉ các mục lạnh.",
        failureMode:
          "TTL quá ngắn làm tụt hit ratio hiệu dụng và tăng lưu lượng làm mới về `pg-primary`.",
        tuningTip:
          "Dùng invalidation theo sự kiện (CDC / sự kiện miền -> `DEL`) khi vừa cần TTL dài (hàng giờ) vừa cần độ tươi mới nhanh (vài giây).",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Phục vụ lại các key hết hạn theo chu kỳ mỗi khi `redis-cache` đẩy hoặc cho hết hạn một key.",
        healthyBehavior:
          "Hấp thụ nhịp làm mới nền ổn định mà không vượt quá hàng đợi 4 slot.",
        failureMode:
          "Tràn hàng đợi nếu TTL ngắn kết hợp RPS cao đẩy tổng tốc độ làm mới vượt quá ~95 RPS.",
        tuningTip:
          "Trước khi cắt đôi một TTL trong production, hãy tính toán mức tăng gấp 2 lần của số truy vấn DB do hết hạn kéo theo.",
      },
    },
    quiz: {
      "ttl-q1": {
        conceptTag: "TTL Jitter",
        question:
          "Một batch script làm ấm sẵn 50,000 key sản phẩm trong Redis lúc 02:00 UTC với cùng một mức `TTL = 3600s`. Sự cố gì xảy ra vào lúc 03:00 UTC?",
        options: {
          a: {
            text: "Toàn bộ 50,000 key hết hạn cùng một lúc, giải phóng một cơn bão miss đồng bộ khổng lồ đánh vào origin database.",
          },
          b: {
            text: "Redis từ chối cho hết hạn các key nếu có hơn 1,000 key trùng dấu thời gian.",
            whyWrong: "Redis cho hết hạn các key chính xác theo mốc thời gian hết hạn của chúng.",
          },
          c: {
            text: "Toàn bộ 50,000 key tự động nhân đôi TTL lên 7200s.",
            whyWrong: "TTL tiêu chuẩn không tự gia hạn khi hết hạn trừ khi logic ứng dụng chủ động làm mới.",
          },
          d: {
            text: "Database tự lưu tạm các key đó vào bên trong header TCP.",
            whyWrong: "Header TCP không thể chứa payload cache tùy ý của ứng dụng.",
          },
        },
        explanation:
          "Việc hết hạn đồng bộ tạo ra các đỉnh tải định kỳ trên DB gốc. Thêm jitter ngẫu nhiên (ví dụ `3600s ± 300s`) giúp làm phẳng các lượt làm mới.",
      },
      "ttl-q2": {
        conceptTag: "Hết hạn lười vs chủ động",
        question:
          "Vì sao Redis ghép cặp hết hạn lười (kiểm tra TTL lúc `GET`) với lấy mẫu ngẫu nhiên chủ động định kỳ?",
        options: {
          a: {
            text: "Hết hạn lười đảm bảo key hết hạn không bao giờ bị trả về khi đọc, còn lấy mẫu chủ động giải phóng RAM khỏi những key hết hạn nhưng không bao giờ được đọc lại.",
          },
          b: {
            text: "Lấy mẫu chủ động quét 100% toàn bộ key mỗi mili-giây để đảm bảo RAM dùng bằng không.",
            whyWrong: "Quét 100% key mỗi mili-giây sẽ làm treo event loop đơn luồng của Redis; Redis chỉ lấy mẫu các lô ngẫu nhiên nhỏ.",
          },
          c: {
            text: "Hết hạn lười gửi lệnh SQL `DELETE` xuống database gốc.",
            whyWrong: "Hết hạn cache chỉ xóa bản sao trong cache, không bao giờ xóa dòng dữ liệu chuẩn trong database.",
          },
          d: {
            text: "Lấy mẫu chủ động tắt vĩnh viễn cơ chế eviction LRU/LFU.",
            whyWrong: "Hết hạn chủ động bổ trợ cho eviction `maxmemory` chứ không thay thế nó.",
          },
        },
        explanation:
          "Kiểm tra lười tốn O(1) khi đọc, còn hết hạn chủ động ngẫu nhiên giúp các key có TTL đã chết nhưng không ai truy vấn nữa không rò rỉ bộ nhớ vô thời hạn.",
      },
      "ttl-q3": {
        conceptTag: "Đánh phiên bản Key",
        question:
          "Bạn cần vô hiệu hóa tức thì 10 triệu trang kết quả tìm kiếm đã cache ngay sau một đợt migrate schema mà không chạy lệnh quét chậm `KEYS *` hay làm sập Redis. Kỹ thuật nào xử lý gọn trong O(1)?",
        options: {
          a: {
            text: "Nhúng tiền tố phiên bản namespace vào key (ví dụ `v4:search:{hash}`) và tăng `v4` -> `v5` trong cấu hình, để các key `v4` cũ tự trôi đi theo TTL/LRU.",
          },
          b: {
            text: "Chạy đồng bộ `KEYS *` và `DEL` ngay trên Redis primary đơn luồng giữa giờ cao điểm.",
            whyWrong: "`KEYS *` làm treo toàn bộ server Redis hàng giây với hàng triệu key, gây sập hệ thống ngay lập tức.",
          },
          c: {
            text: "Khởi động lại đồng loạt tất cả read replica của database.",
            whyWrong: "Khởi động lại DB replica không làm vô hiệu hóa các key cũ bên trong Redis.",
          },
          d: {
            text: "Đặt TTL bằng 0 giây cho mọi lệnh ghi tương lai.",
            whyWrong: "Đặt TTL = 0 làm tắt caching cho dữ liệu mới nhưng vẫn để lại các key cũ tồn tại tới khi bị đọc hoặc evict.",
          },
        },
        explanation:
          "Đánh phiên bản key logic đạt hiệu quả vô hiệu hóa toàn cục tức thì trong O(1) trong khi các cơ chế eviction/TTL sẵn có tự dọn dẹp phiên bản cũ một cách êm ái.",
      },
      "ttl-q4": {
        conceptTag: "Invalidation qua CDC",
        question:
          "Có năm service cũ độc lập ghi thẳng vào PostgreSQL mà không gọi thư viện cache của bạn. Làm sao đạt được vô hiệu hóa cache gần thời gian thực bên cạnh một TTL dự phòng dài?",
        options: {
          a: {
            text: "Stream các thay đổi từ WAL của database qua Change Data Capture (ví dụ Debezium) tới một worker phát lệnh `DEL` lên các khóa chính bị sửa.",
          },
          b: {
            text: "Tăng TTL từ 1 giờ lên 30 ngày.",
            whyWrong: "TTL dài hơn chỉ làm tăng độ cũ dữ liệu chứ không vô hiệu hóa kịp thời các dòng bị sửa.",
          },
          c: {
            text: "Tắt khóa chính trong PostgreSQL để không thể cập nhật dòng nữa.",
            whyWrong: "Tắt khóa chính phá vỡ tính toàn vẹn quan hệ và không ngăn được việc cập nhật.",
          },
          d: {
            text: "Chạy `FLUSHALL` mỗi 5 giây một lần.",
            whyWrong: "Xóa trắng toàn bộ cache mỗi 5 giây phá hủy hoàn toàn hit ratio và làm quá tải DB.",
          },
        },
        explanation:
          "Đọc đuôi WAL của database (CDC) bắt được mọi thay đổi đã commit bất kể writer nào thực hiện, tách rời hoàn toàn logic invalidation khỏi từng service riêng lẻ.",
      },
      "ttl-q5": {
        conceptTag: "Đánh đổi của TTL",
        question:
          "Trong mô phỏng (`ttlMs: 1200`), vì sao rút ngắn TTL từ 8000 ms xuống 1200 ms lại làm tăng mức sử dụng `pg-primary` ở cùng 180 RPS?",
        options: {
          a: {
            text: "Mỗi hot key hết hạn thường xuyên hơn ~6.7 lần, biến các cache hit trước đây thành những lượt truy vấn lại origin định kỳ.",
          },
          b: {
            text: "TTL ngắn ép `app-tier` bỏ qua `redis-cache` hoàn toàn.",
            whyWrong: "Lượt tra cứu vẫn kiểm tra `redis-cache` trước; chỉ các key hết hạn mới miss về `pg-primary`.",
          },
          c: {
            text: "TTL ngắn làm chậm tốc độ đĩa của `pg-primary`.",
            whyWrong: "Độ trễ xử lý mỗi truy vấn của DB vẫn giữ nguyên; chỉ tốc độ đến của các truy vấn miss là tăng lên.",
          },
          d: {
            text: "TTL ngắn biến các lượt đọc thành các thao tác sửa đổi Write-Back.",
            whyWrong: "TTL kiểm soát vòng đời key, không liên quan đến chính sách đệm ghi.",
          },
        },
        explanation:
          "TTL ngắn hơn thu hẹp thời gian cư trú hoạt động của mỗi key trong cache, làm tăng tỷ lệ miss do hết hạn gửi xuống database gốc.",
      },
    },
    realWorldUseCases: [
      {
        system: "Engine hết hạn lai lười + chủ động `EXPIRE` của Redis",
        scenario:
          "Các cụm Redis production lưu hàng triệu key session/API có TTL mà không làm nghẽn event loop đơn luồng.",
        whyItFits:
          "Kiểm tra lười O(1) khi đọc cộng với lấy mẫu chủ động ngẫu nhiên có giới hạn giúp cân bằng giữa tính tươi mới và thu hồi bộ nhớ.",
      },
      {
        system: "HTTP `Cache-Control: max-age=60, stale-while-revalidate=300`",
        scenario:
          "Các API hiện đại và CDN trả về tức thì phản hồi hơi cũ trong lúc làm mới ngầm các mục hết hạn ở nền.",
        whyItFits:
          "Che giấu độ trễ làm mới từ origin khỏi người dùng cuối nhưng vẫn giới hạn chặt độ cũ tối đa.",
      },
    ],
    tradeOffs: {
      pros: [
        "Cung cấp một cận trên cứng, tự phục hồi cho dữ liệu cũ ngay cả khi các lệnh invalidation trên luồng ghi bị lỗi hoặc rơi rớt.",
        "Đơn giản khi triển khai mà không cần event bus liên service hay pipeline CDC nếu chấp nhận độ cũ ngắn.",
      ],
      cons: [
        "TTL quá ngắn kích hoạt các lượt làm mới origin không cần thiết và làm tăng tail latency.",
        "TTL cố định không jitter gây ra các đỉnh hết hạn tương quan đánh vào database.",
      ],
      useWhen:
        "Luôn luôn—mọi cache key (trừ dữ liệu bất biến định địa chỉ theo nội dung) đều cần một TTL hữu hạn, dùng độc lập hoặc làm lưới an toàn sau invalidation tường minh.",
      avoidWhen:
        "Số dư tài chính yêu cầu độ cũ bằng không hoặc distributed lock nơi chỉ 1 giây dữ liệu cũ cũng vi phạm tính đúng đắn.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Đồng hồ mô phỏng ảo tiến bước tất định để `ttlMs: 1200` kích hoạt các chu kỳ hết hạn lặp lại được.",
        "Cache dọn key hết hạn cả một cách lười khi `get` lẫn chủ động trước khi chèn mục mới lúc `put`.",
      ],
      limitations: [
        "Sử dụng một `ttlMs` đồng nhất cho các key thay vì mô phỏng TTL jitter ngẫu nhiên theo từng key hay làm mới nền `stale-while-revalidate`.",
        "Chưa mô phỏng các sự kiện `DEL` vô hiệu hóa do luồng ghi bên ngoài phát ra từ các worker độc lập.",
      ],
      disclaimer:
        "Mô hình hết hạn TTL mang tính giáo dục; kiến trúc thực tế thường kết hợp TTL jitter ngẫu nhiên với `DEL` theo sự kiện hoặc đánh phiên bản key.",
    },
    references: {
      "ref-redis-expire-docs": {
        title: "Tài liệu Redis: EXPIRE (Cách Redis cho hết hạn Key)",
        note: "Mô tả thuật toán hết hạn bị động (lười) và lấy mẫu ngẫu nhiên chủ động của Redis.",
      },
      "ref-rfc9111-freshness": {
        title: "RFC 9111: HTTP Caching — Mô hình Freshness & Expiration",
        note: "Chuẩn hóa `max-age`, thời gian tươi mới và các quy tắc xác thực khi phục vụ dữ liệu cũ.",
      },
    },
  },

  // =========================================================================
  // 23. LRU vs LFU Eviction
  // =========================================================================
  "t3-23-lru-vs-lfu-eviction": {
    title: "Eviction: LRU vs. LFU",
    subtitle: "Chọn key nào để loại bỏ khi RAM đầy dưới tác động của scan pollution và phân phối lệch",
    summary:
      "So sánh các chính sách eviction FIFO, LRU (Least Recently Used) và LFU (Least Frequently Used) khi dung lượng cache bị giới hạn, đồng thời khám phá vì sao các đợt quét một lần làm ô nhiễm LRU trong khi LFU bảo toàn tốt các key nóng dài hạn.",
    learningObjectives: [
      "Đối chiếu metadata chọn nạn nhân và các cấu trúc dữ liệu O(1) đứng sau FIFO, LRU và LFU.",
      "Giải thích được vì sao các đợt quét tuần tự phần đuôi hoặc đọc lô một lần lại đẩy mất các key working-set nóng dưới LRU chặt chẽ (scan pollution).",
      "Nhận diện được điểm yếu 'tần suất ma' của LFU khi độ phổ biến thay đổi nhanh và cách các cache hiện đại (Redis LFU / W-TinyLFU) làm suy giảm bộ đếm.",
    ],
    theorySections: {
      "ev-capacity-and-policies": {
        heading: "RAM hữu hạn: Cơ chế FIFO, LRU và LFU",
        summary:
          "Vì RAM có giới hạn và đắt đỏ, một cache đã đầy bắt buộc phải đẩy bớt một key cũ mỗi khi có key mới đến.",
        body: "Trong kịch bản này, `redis-cache` chỉ chứa tối đa `16` mục (`capacity: 16`) trước một không gian `48` key (`keySpaceSize: 48`, `hotKeyFraction: 0.65`). Do 48 key không thể cùng nằm gọn trong 16 slot, quá trình eviction diễn ra liên tục. FIFO (First-In, First-Out) mù quáng đẩy key nào vào sớm nhất, kể cả khi nó vừa được đọc cách đó một mili-giây. LRU (Least Recently Used, kinh điển cài đặt bằng hash map + danh sách liên kết đôi) đưa bất kỳ key nào vừa truy cập lên đầu và loại bỏ phần đuôi—đặt cược rằng key mới đọc gần đây sẽ sớm được đọc lại. LFU (Least Frequently Used) theo dõi số lần truy cập lịch sử (`frequency`, dùng mức độ gần đây để phân thắng bại khi bằng nhau) và loại bỏ key có tổng số lần truy cập ít nhất.",
        keyPoints: [
          "FIFO bỏ qua hoàn toàn mẫu truy cập—các key nóng bị đẩy ra ngay khi tuổi chèn của chúng chạm giới hạn dung lượng.",
          "LRU tối ưu cho tính gần đây theo thời gian ngắn hạn: tuyệt vời khi tập working set đang hoạt động dịch chuyển đột ngột theo thời gian.",
          "LFU tối ưu cho độ lệch tần suất dài hạn: bảo vệ những key phổ biến ổn định ngay cả khi gặp nhiễu tạm thời từ các key lạnh.",
        ],
      },
      "ev-scan-pollution-and-decay": {
        heading: "Ô nhiễm quét (Scan Pollution) vs. Lão hóa tần suất (Aging)",
        summary:
          "Những lượt truy cập đuôi một lần đẩy các key nóng xuống và văng khỏi LRU, trong khi LFU ngây thơ có thể bám víu các key từng nổi tiếng trong quá khứ nếu thiếu lão hóa.",
        body: "Hãy quan sát kỹ chuyện gì xảy ra khi 35% request (`1 - 0.65`) lấy mẫu đều trên toàn bộ 48 key trong khi sức chứa chỉ là 16: một đợt các key đuôi lạnh ùa vào `redis-cache`, đẩy những key thực sự nóng (từ nhóm `k-1..k-12`) xuống đuôi LRU rồi evict mất chúng! Hiện tượng đó gọi là **ô nhiễm quét cache (cache scan pollution)**. Dưới **LFU**, mỗi hot key tích lũy điểm `frequency` cao từ nhiều lượt hit lặp lại, nên một key lạnh ghé qua một lần với `frequency = 1` sẽ tự trở thành nạn nhân eviction kế tiếp thay vì hất văng một key đã được hit 40 lần. Ngược lại, LFU ngây thơ có một khuyết điểm kinh điển: nếu một meme viral hôm qua đạt `frequency = 1,000,000` rồi hôm nay không còn ai xem, nó vẫn chiếm RAM mãi mãi trừ khi tần suất suy giảm theo thời gian—đó là lý do LFU của Redis (`volatile-lfu` / `allkeys-lfu`) dùng bộ đếm xác suất Morris có suy giảm theo thời gian, còn các cache hiện đại như Caffeine dùng W-TinyLFU.",
        keyPoints: [
          "Scan pollution: các key chỉ xuất hiện một lần đẩy văng những mục thuộc working set nóng khỏi LRU chặt chẽ khi dung lượng hẹp.",
          "LFU che chắn key nóng bằng điểm tần suất tích lũy để các lượt truy cập đuôi lạnh tự đào thải nhau qua các slot `frequency = 1`.",
          "LFU trong production đòi hỏi suy giảm tần suất (aging) để các key viral hôm qua cuối cùng phải nhường chỗ cho các key đang lên hôm nay.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Chính sách = LFU",
    },
    guidedSteps: {
      "ev-step-1": {
        title: "Lấy mốc nền dưới LRU và FIFO",
        instruction:
          "Chạy mô phỏng ở 180 RPS với `Eviction:` đặt là `LRU` (và có thể thử `FIFO`) rồi quan sát hit ratio và độ trễ p95 khi 35% lưu lượng đuôi lạnh khuấy đảo cache 16 slot.",
        recommendedAction: "Để ~30 request hoàn tất dưới LRU và ghi nhận hit ratio, số lượt eviction và độ trễ p95.",
        observationPrompt:
          "Các lượt truy cập đuôi lạnh liên tục hất văng key nóng khỏi cache 16 mục dưới LRU/FIFO, làm tăng tỷ lệ miss và tải trên `pg-primary`.",
      },
      "ev-step-2": {
        title: "Chuyển chính sách Eviction sang LFU",
        instruction:
          "Đổi `Eviction:` sang `LFU`, reset và quan sát cách theo dõi tần suất khóa chặt 12 key nóng nhất ở lại RAM trong khi các key đuôi lạnh tự đẩy lẫn nhau.",
        recommendedAction: "Chọn Eviction = LFU, reset và để >= 30 request hoàn tất ở 180 RPS.",
        observationPrompt:
          "Hit ratio cải thiện và p95 ổn định thoải mái <= 90 ms vì các key nóng tần suất cao trụ vững trước các đợt key lạnh.",
      },
    },
    experiments: {
      "ev-exp-fifo-lru-lfu": {
        title: "Đối đầu có kiểm soát: FIFO vs. LRU vs. LFU",
        hypothesis:
          "Sử dụng chính xác cùng một seed (`3023`) ở 180 RPS, `LFU` cho cache hit ratio cao hơn và độ trễ p95 thấp hơn `LRU` và `FIFO`.",
        controlsToAdjust: ["Eviction -> FIFO, rồi LRU, rồi LFU (reset giữa các lần chạy)"],
        expectedObservation:
          "FIFO cho hit ratio thấp nhất, LRU chịu ô nhiễm quét mức vừa từ 35% key đuôi, còn LFU bảo toàn working set nóng tốt nhất.",
        takeaway:
          "Mô phỏng tất định cho phép bạn benchmark các chính sách eviction trên cùng một dòng key giống hệt nhau trước khi tinh chỉnh `maxmemory-policy` của Redis thực tế.",
      },
      "ev-exp-capacity-pressure": {
        title: "Tác động lên Tail-Latency dưới RPS cao hơn",
        hypothesis:
          "Ở 320 RPS, sự chênh lệch tỷ lệ miss giữa LRU/FIFO và LFU quyết định trực tiếp việc `pg-primary` giữ bình tĩnh hay rơi vào xếp hàng nghẽn.",
        controlsToAdjust: ["RPS -> 320", "Eviction -> FIFO so với LFU"],
        expectedObservation:
          "Tỷ lệ miss thấp hơn dưới LFU giữ `pg-primary` dưới ngưỡng bão hòa, trong khi eviction quá mức dưới FIFO dồn thêm nhiều miss xuống DB.",
        takeaway:
          "Hiệu quả eviction bảo vệ trực tiếp khoảng đệm tải cho database phía sau khi RAM cache bị bó hẹp.",
      },
    },
    challenge: {
      title: "Bảo vệ Working Set nóng với LFU",
      prompt:
        "Chuyển `Eviction` sang `LFU` và chạy ít nhất 30 request hoàn tất trong khi giữ độ trễ p95 <= 90 ms.",
      hints: [
        "Đổi danh sách thả xuống `Eviction:` từ `LRU` sang `LFU`.",
        "Reset sau khi chuyển sang LFU và để ít nhất 30 request hoàn tất ở 180 RPS với `redis-cache` khỏe mạnh.",
      ],
      successMessage:
        "Hoàn tất! LFU đã che chắn các key tần suất cao khỏi sự ô nhiễm quét đuôi lạnh và giữ p95 <= 90 ms.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Sinh luồng key lệch nơi 65% lượt đọc chạm các hot key (`k-1..k-12`) và 35% rải ra vùng đuôi rộng 48 key.",
        healthyBehavior:
          "Ghi nhận p95 thấp hơn khi `redis-cache` giữ lại được 12 key nóng nhất thay vì bị xáo trộn bởi các miss ở phần đuôi.",
        failureMode:
          "Chịu độ trễ miss tăng cao mỗi khi các lượt quét lạnh đẩy văng mục thuộc working set nóng.",
        tuningTip:
          "Đo đạc phân phối tần suất key thực tế (ví dụ `redis-cli --hotkeys`) trước khi quyết định chọn `allkeys-lru` hay `allkeys-lfu`.",
      },
      "app-tier": {
        label: "App Server",
        role: "Định tuyến các lượt tra cứu đọc vào tầng cache bị giới hạn bộ nhớ.",
        healthyBehavior:
          "Duy trì thông lượng nhất quán mà không phát sinh thêm tranh chấp worker.",
        failureMode:
          "Bão miss gây ra do xáo trộn cache (cache thrashing) dội ngược lại thành thời gian chờ dài hơn ở `app-tier`.",
        tuningTip:
          "Tránh nạp các payload xuất dữ liệu hàng loạt khổng lồ vào chung một cache LRU đa năng đang phục vụ các endpoint nhạy độ trễ.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Áp đặt giới hạn `capacity: 16` theo chính sách eviction đã chọn (`LRU`, `LFU` hoặc `FIFO`) khi đầy.",
        healthyBehavior:
          "Dưới LFU, giữ lại các key nóng tần suất cao và evict các mục đuôi lạnh `frequency = 1`.",
        failureMode:
          "Dưới FIFO hoặc LRU ngây thơ khi có lưu lượng quét, evict nhầm các key nóng sớm và lãng phí vòng lặp DB đi lấy lại.",
        tuningTip:
          "Trong Redis, ưu tiên `allkeys-lfu` cho các cache đọc lệch có xen kẽ lượt quét, hoặc `allkeys-lru` khi tập key nóng thay đổi liên tục.",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Hấp thụ mọi lượt miss sinh ra do eviction giới hạn dung lượng trên không gian 48 key.",
        healthyBehavior:
          "Chỉ xử lý các lượt miss đuôi lạnh thực sự khi LFU giữ được các key nóng ghim trong cache.",
        failureMode:
          "Nhận vô số truy vấn lặp lại không cần thiết cho các key nóng nếu chính sách eviction kém làm xáo trộn cache.",
        tuningTip:
          "Theo dõi chỉ số `evicted_keys` của cache cùng với hit ratio—eviction tăng kèm hit ratio giảm báo hiệu thiếu RAM hoặc ô nhiễm quét.",
      },
    },
    quiz: {
      "ev-q1": {
        conceptTag: "Ô nhiễm quét LRU",
        question:
          "Một script phân tích chạy ban đêm đọc tuần tự 20,000 key lưu trữ lạnh đi qua một cache LRU chặt chẽ có 10,000 slot. Chuyện gì xảy ra với các key nóng đang phục vụ người dùng?",
        options: {
          a: {
            text: "Chúng bị đẩy về đuôi và bị evict bởi đợt quét lưu trữ một lần kia, làm sụp đổ hit ratio phía người dùng (scan pollution).",
          },
          b: {
            text: "LRU tự động phát hiện lượt quét và từ chối chèn bất kỳ key lưu trữ nào.",
            whyWrong: "LRU chặt chẽ vô điều kiện đưa mọi mục vừa đọc lên đầu MRU bất kể tần suất.",
          },
          c: {
            text: "LRU tự động mở rộng dung lượng RAM lên 30,000 slot.",
            whyWrong: "Chính sách eviction luôn vận hành trong giới hạn cố định của `maxmemory`.",
          },
          d: {
            text: "Các key nóng tự động di cư vào DNS cache của client.",
            whyWrong: "Key cache ứng dụng không thể di cư vào DNS resolver.",
          },
        },
        explanation:
          "LRU chặt chẽ chỉ theo dõi mức độ gần đây; một lượt quét tuần tự lớn hơn dung lượng cache sẽ thổi bay toàn bộ working set nóng trước đó.",
      },
      "ev-q2": {
        conceptTag: "Lão hóa tần suất LFU",
        question:
          "Vấn đề kinh điển nào ảnh hưởng tới một LFU cache ngây thơ cứ tăng mãi bộ đếm truy cập mà không có cơ chế suy giảm hay lão hóa?",
        options: {
          a: {
            text: "Các key cũ từng viral tháng trước tích lũy bộ đếm khổng lồ và chặn các key mới nổi khỏi việc được giữ lại trong cache.",
          },
          b: {
            text: "LFU ngây thơ hoạt động giống hệt FIFO trên mọi workload.",
            whyWrong: "LFU sắp xếp theo số lần truy cập, còn FIFO chỉ sắp xếp theo thứ tự chèn vào.",
          },
          c: {
            text: "LFU ngây thơ xóa key sau mỗi một lần hit.",
            whyWrong: "Hit làm tăng tần suất; chúng không xóa key.",
          },
          d: {
            text: "LFU ngây thơ đòi hỏi quét toàn bộ database SQL gốc trên mỗi lượt hit.",
            whyWrong: "Cache hit được phục vụ trực tiếp từ bộ nhớ cache.",
          },
        },
        explanation:
          "Nếu không có suy giảm tần suất (như `lfu-decay-time` của Redis hay cơ chế chia đôi của TinyLFU), các key từng nặng ký trong quá khứ sẽ đầu độc quyền vào cache của những mục mới đang lên.",
      },
      "ev-q3": {
        conceptTag: "Điểm yếu của FIFO",
        question:
          "Vì sao eviction theo FIFO thường cho hiệu quả kém hơn cả LRU lẫn LFU trên các workload đọc thực tế?",
        options: {
          a: {
            text: "FIFO bỏ qua cả mức độ gần đây lẫn tần suất hit, evict một key nóng được dùng rất nhiều chỉ vì nó được chèn vào đầu tiên.",
          },
          b: {
            text: "FIFO tiêu tốn CPU mỗi lượt tra cứu gấp 100 lần LFU.",
            whyWrong: "FIFO thực tế cực kỳ nhẹ (một ring buffer/hàng đợi); điểm yếu của nó là hit ratio kém chứ không phải chi phí CPU.",
          },
          c: {
            text: "FIFO từ chối lưu trữ các key có TTL.",
            whyWrong: "FIFO vẫn có thể cưỡng chế TTL song song với eviction theo thứ tự chèn.",
          },
          d: {
            text: "FIFO ghi đồng bộ mọi lượt hit ngược về database.",
            whyWrong: "Chính sách eviction độc lập với chính sách ghi Write-Through/Write-Back.",
          },
        },
        explanation:
          "FIFO không bao giờ thăng hạng một key khi có cache hit, nên key nóng nhất trong hệ thống vẫn bị đá ra ngay khi có đủ số key mới hơn tràn vào.",
      },
      "ev-q4": {
        conceptTag: "Chọn LRU vs LFU",
        question:
          "Một trang tin nóng chứng kiến các bài viết hoàn toàn khác nhau lên xu hướng mỗi 15 phút (tính gần đây ngắn hạn rất mạnh, tập key nóng xoay vòng nhanh) và hầu như không có quét nền. Chính sách nào thường phù hợp hơn?",
        options: {
          a: {
            text: "LRU (hoặc W-TinyLFU có khả năng thích nghi độ gần đây nhanh), vì các tin nóng ngày hôm qua mất giá trị ngay lập tức.",
          },
          b: {
            text: "LFU chặt chẽ không suy giảm, vì các tin top tháng trước không bao giờ nên rời khỏi RAM.",
            whyWrong: "LFU không suy giảm sẽ bám chặt vào các bài báo cũ rích rất lâu sau khi người đọc đã chuyển sang tin mới.",
          },
          c: {
            text: "Eviction ngẫu nhiên không có TTL.",
            whyWrong: "Eviction ngẫu nhiên có thể vứt bỏ tùy tiện những bài báo mới vừa lên xu hướng.",
          },
          d: {
            text: "Không evict (`noeviction`), từ chối toàn bộ bài viết mới bằng lỗi OOM.",
            whyWrong: "`noeviction` khiến hệ thống ngừng cache các tin nóng mới ngay khi RAM đầy.",
          },
        },
        explanation:
          "Khi độ phổ biến xoay chuyển nhanh và ít nhiễu quét, các chính sách nhạy với độ gần đây như LRU thích ứng rất nhanh với working set mới.",
      },
      "ev-q5": {
        conceptTag: "LRU/LFU xấp xỉ của Redis",
        question:
          "Vì sao Redis cài đặt *LRU/LFU xấp xỉ* bằng cách lấy mẫu N key ngẫu nhiên (mặc định `maxmemory-samples 5`) thay vì duy trì một danh sách liên kết đôi toàn cục trên mọi key?",
        options: {
          a: {
            text: "Để tiết kiệm đáng kể bộ nhớ con trỏ trên từng key trong khi đạt hit ratio gần như tương đương với LRU/LFU chính xác.",
          },
          b: {
            text: "Vì danh sách liên kết đôi không thể chạy trong ngôn ngữ C.",
            whyWrong: "Danh sách liên kết cực kỳ cơ bản trong C; Redis tránh dùng nó trên hàng triệu key để tiết kiệm chi phí RAM cho con trỏ.",
          },
          c: {
            text: "Vì lấy mẫu đảm bảo đạt 100% cache hit ratio trên các workload đồng đều.",
            whyWrong: "Không chính sách eviction nào đạt được 100% hit ratio khi không gian key lớn hơn dung lượng.",
          },
          d: {
            text: "Để ép Redis chỉ evict key theo đúng thứ tự bảng chữ cái.",
            whyWrong: "Lấy mẫu ngẫu nhiên ước lượng độ gần đây/tần suất, không phải sắp xếp theo bảng chữ cái.",
          },
        },
        explanation:
          "Lưu hai con trỏ 64-bit cho danh sách liên kết trên mỗi key tốn tới 16 byte mỗi mục; lấy mẫu một nhóm nhỏ các ứng viên eviction cho độ chính xác ngang ngửa LRU/LFU chuẩn với chi phí RAM nhỏ hơn nhiều.",
      },
    },
    realWorldUseCases: [
      {
        system: "Redis `allkeys-lfu` cho các cache API & gợi ý bị lệch phân phối",
        scenario:
          "Các dịch vụ lưu hàng triệu mục danh mục trong bộ nhớ Redis giới hạn nơi 1% mục dẫn dắt phần lớn lượt đọc bên cạnh các crawler bot quét đuôi dài.",
        whyItFits:
          "LFU giữ các mục thực sự phổ biến ở lại bộ nhớ ngay cả khi crawler quét xuyên qua các trang lạnh.",
      },
      {
        system: "Cache nội tiến trình JVM Caffeine / W-TinyLFU",
        scenario:
          "Các microservice Java thông lượng cao kết hợp một cửa sổ LRU cache với bộ lọc nạp dựa trên tần suất Count-Min Sketch.",
        whyItFits:
          "Đạt hit ratio tiệm cận tối ưu bằng cách từ chối những mục quét xuất hiện một lần ngay lúc nạp vào cache trong khi vẫn thích nghi với xu hướng mới.",
      },
    ],
    tradeOffs: {
      pros: [
        "LFU chống chịu tốt trước scan pollution và bảo vệ các key nóng bền bỉ trong ngân sách RAM eo hẹp.",
        "LRU thích nghi nhanh khi tập working set đang hoạt động dịch chuyển theo thời gian và dễ cài đặt gọn.",
      ],
      cons: [
        "LRU chặt chẽ suy giảm mạnh dưới các đợt quét tuần tự một lần hoặc các đợt bot crawl.",
        "LFU ngây thơ không có suy giảm tần suất sẽ giữ lại các key từng phổ biến trong quá khứ quá lâu.",
      ],
      useWhen:
        "Dùng LFU (có suy giảm) cho độ phổ biến dài hạn bị lệch kèm nhiễu đuôi; dùng LRU khi tính gần đây chi phối và tập working set luân chuyển sạch.",
      avoidWhen:
        "Để `maxmemory-policy` ở mức `noeviction` cho một cache thuần túy—gây ra lỗi ghi thay vì thay thế êm đẹp khi RAM đầy.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Sức chứa (`16`) cố tình nhỏ hơn `keySpaceSize` (`48`) với `hotKeyFraction: 0.65` để các đánh đổi eviction bộc lộ nhanh chóng.",
        "Các chỉ số trong bộ nhớ `lastAccessedSeq` (LRU), `frequency` (LFU) và `insertedSeq` (FIFO) được theo dõi chính xác và tất định.",
      ],
      limitations: [
        "Cài đặt LFU thuần túy không có suy giảm theo thời gian, giả định độ phổ biến hot-key giữ ổn định trong cửa sổ mô phỏng ngắn.",
        "Mô hình hóa kích thước mục đồng nhất 1 đơn vị thay vì eviction theo slab nhiều kích thước byte (như Memcached slabs).",
      ],
      disclaimer:
        "Mô hình so sánh eviction mang tính giáo dục; Redis thực tế dùng lấy mẫu xấp xỉ và bộ đếm LFU Morris có thể cấu hình tốc độ suy giảm.",
    },
    references: {
      "ref-redis-eviction": {
        title: "Tài liệu Redis: Key Eviction (Dùng Redis như LRU/LFU Cache)",
        note: "Giải thích các chính sách `allkeys-lru`, `allkeys-lfu`, `volatile-*` và cơ chế lấy mẫu xấp xỉ của Redis.",
      },
      "ref-tinylfu-2017": {
        title: "TinyLFU: A Highly Efficient Cache Admission Policy",
        note: "Phân tích hiện tượng scan pollution trong LRU và chứng minh cách bộ lọc nạp frequency-sketch kèm aging giải quyết nó.",
      },
    },
  },

  // =========================================================================
  // 24. Cache Stampede and Penetration
  // =========================================================================
  "t3-24-cache-stampede-and-penetration": {
    title: "Cache Stampede & Penetration",
    subtitle: "Bảo vệ origin database khỏi bão miss bầy đàn (Thundering Herd) và lũ key không tồn tại",
    summary:
      "Chẩn đoán hai thảm họa caching khét tiếng trong production—Cache Stampede (Thundering Herd) khi hot key hết hạn và Cache Penetration khi truy vấn key không tồn tại—cùng cách vô hiệu hóa chúng bằng Singleflight request coalescing, làm mới xác suất, negative caching và Bloom filter.",
    learningObjectives: [
      "Phân biệt được Cache Stampede (nhiều lượt miss đồng thời trên một hot key hợp lệ) với Cache Penetration (miss lặp đi lặp lại cho các key hoàn toàn không tồn tại).",
      "Giải thích được cách Singleflight request coalescing thu gọn N lượt miss đồng thời cho cùng một key thành duy nhất 1 truy vấn origin database.",
      "Thiết kế được lớp phòng thủ đa tầng kết hợp Singleflight, làm mới sớm xác suất (XFetch), negative null-sentinel caching và Bloom filter.",
    ],
    theorySections: {
      "csp-stampede-and-singleflight": {
        heading: "Cache Stampede (Thundering Herd) và Gom yêu cầu Singleflight",
        summary:
          "Khi một key phổ biến hết hạn dưới mức đồng thời cao, hàng trăm worker cùng bị miss một lúc và giẫm đạp lên database trừ khi được gom lại.",
        body: "Hãy hình dung một key cấu hình trang chủ đang gánh 320+ RPS đúng lúc TTL 1200 ms của nó hết hạn. Trong một phần triệu giây ngay sau khi hết hạn, hàng chục request đồng thời kiểm tra `redis-cache`, tất cả đều thấy cache miss và đồng loạt bắn các truy vấn `SELECT` y hệt nhau vào `pg-primary` (`maxConcurrency: 4`). Làn sóng đột ngột đó—một **Cache Stampede** (hay Thundering Herd)—làm bão hòa kết nối DB, đẩy vọt độ trễ p95/p99 quá 100 ms và có thể kích hoạt chuỗi timeout dây chuyền khắp `app-tier`. **Singleflight** (được phổ biến bởi gói `golang.org/x/sync/singleflight` của Go và cơ chế lease của Memcache) xử lý triệt để vấn đề này: lượt miss đầu tiên cho key `k` giữ một slot leader đang bay và truy vấn `pg-primary`, trong khi mọi lượt miss đồng thời khác cho `k` đều ghép vào cùng một promise đang chạy đó (`coalescedWaiter: true`) thay vì đánh xuống `pg-primary`. Chỉ một truy vấn DB duy nhất nạp lại cache và trả kết quả cho toàn bộ các bên đang chờ.",
        keyPoints: [
          "Singleflight hạ mức đồng thời về origin trên một hot key hết hạn từ N truy vấn trùng lặp xuống chỉ còn 1.",
          "Các biện pháp chống stampede khác bao gồm khóa mutex theo từng key, TTL jitter ngẫu nhiên và làm mới sớm xác suất (XFetch) trước khi hết hạn.",
          "Trong preset tải cao này (320 RPS, TTL 1200 ms), bật `Singleflight: ON` sẽ ngăn các đợt hết hạn key làm nghẽn hàng đợi `pg-primary`.",
        ],
      },
      "csp-penetration-and-bloom": {
        heading: "Cache Penetration: Đòn tấn công bằng Key không tồn tại",
        summary:
          "Các request hỏi những ID không tồn tại trong database đi xuyên qua cache trên mọi lượt tra cứu trừ khi bị chặn bởi negative caching hoặc Bloom filter.",
        body: "Ngay cả khi đã bật Singleflight, một kịch bản lỗi khác vẫn tấn công khi client (hoặc scraper độc hại) liên tục truy vấn các key không tồn tại như `user:-9999` hoặc UUID ngẫu nhiên. Vì bản ghi không có trong `pg-primary`, một ứng dụng Cache-Aside ngây thơ không ghi gì vào `redis-cache`—nghĩa là từng lượt tra cứu một đều miss cache và nện thẳng vào `pg-primary`. Đây là **Cache Penetration**. Hai lớp phòng thủ production chặn đứng nó: (1) **Negative (Null-Sentinel) Caching** lưu một giá trị đánh dấu `NULL` gọn nhẹ vào `redis-cache` với TTL ngắn (ví dụ 30–60 giây) để các lượt hỏi lại cùng ID thiếu đó trở thành cache hit nhanh; (2) một **Bloom Filter** đặt trước `redis-cache` duy trì mảng bit kiểm tra tập hợp nhỏ gọn cho toàn bộ các key hợp lệ—nếu Bloom filter báo 'chắc chắn không có trong DB' (tỷ lệ âm tính giả `0%`), ứng dụng từ chối lượt tra cứu trong vài micro-giây mà không chạm vào RAM cache hay `pg-primary` (tránh làm ô nhiễm cache bởi hàng triệu ID giả ngẫu nhiên).",
        keyPoints: [
          "Negative caching (cờ `NULL` + TTL ngắn) chặn đứng các đợt flood lặp lại lên một tập nhỏ các key không tồn tại.",
          "Bloom filter bảo vệ RAM cache khỏi các cuộc tấn công ID ngẫu nhiên vì key không tồn tại bị loại bỏ trước khi chiếm slot eviction.",
          "Lưu ý đánh đổi kinh điển: Bloom filter có tỷ lệ âm tính giả bằng không (an toàn cho luồng đọc) nhưng có một tỷ lệ dương tính giả nhỏ tinh chỉnh được (những ca đó chỉ đi xuyên qua kiểm tra bình thường).",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Singleflight Coalescing đang bật",
    },
    guidedSteps: {
      "csp-step-1": {
        title: "Quan sát áp lực Stampede ở 320–480 RPS (Singleflight OFF)",
        instruction:
          "Chạy mô phỏng ở 320 RPS (và thử 480 RPS) với `Singleflight: OFF` rồi quan sát điều gì xảy ra mỗi khi TTL 1200 ms làm nhiều key hết hạn đồng thời.",
        recommendedAction: "Để ~35 request chạy ở 320 RPS (hoặc 480 RPS) với Singleflight: OFF, ghi nhận p95 và tình trạng xếp hàng ở `pg-primary`.",
        observationPrompt:
          "Các lượt miss đồng thời cho các hot key vừa hết hạn dồn ứ vào 4 worker slot của `pg-primary`, thổi phồng độ trễ p95 và đe dọa tràn hàng đợi.",
      },
      "csp-step-2": {
        title: "Bật Singleflight Coalescing (và thử bộ lọc Null/Bloom)",
        instruction:
          "Chuyển `Singleflight: ON` (và tùy chọn bật `Null/Bloom Filter: ON`), reset rồi quan sát chỉ số `coalesced` che chắn `pg-primary` ở 320–480 RPS.",
        recommendedAction: "Nhấn chọn `Singleflight: ON`, reset và để >= 35 request hoàn tất ở 320 RPS.",
        observationPrompt:
          "Các request chờ được gộp (coalesced waiters) bỏ qua việc thực thi trùng lặp trên `pg-primary`, kéo độ sâu hàng đợi origin xuống và ổn định p95 <= 90 ms.",
      },
    },
    experiments: {
      "csp-exp-singleflight-480rps": {
        title: "Gom yêu cầu dưới cơn bão Stampede nặng 480 RPS",
        hypothesis:
          "Ở 480 RPS với TTL 1200 ms, bật `Singleflight: ON` triệt tiêu các truy vấn trùng lặp về origin khi key hết hạn và giữ p95 thấp hơn hẳn so với `Singleflight: OFF`.",
        controlsToAdjust: ["RPS -> 480", "Singleflight -> OFF, rồi ON (reset giữa hai lần chạy)"],
        expectedObservation:
          "Khi Singleflight OFF, các đợt hết hạn đồng thời làm bão hòa `pg-primary`; khi Singleflight ON, số lượng `coalesced` tăng lên và áp lực hàng đợi DB dịu hẳn.",
        takeaway:
          "Request coalescing giới hạn mức độ đồng thời xuống origin cho mỗi key tối đa bằng 1 bất kể có bao nhiêu client cùng bị miss một lúc.",
      },
      "csp-exp-null-bloom-toggle": {
        title: "Phòng thủ Penetration đa tầng",
        hypothesis:
          "Bật `Null/Bloom Filter: ON` song hành với `Singleflight: ON` sẽ chặn các lượt tra cứu key không tồn tại mà không để chúng chiếm mất worker slot của DB.",
        controlsToAdjust: ["Singleflight -> ON", "Null/Bloom Filter -> ON"],
        expectedObservation:
          "Mọi key không tồn tại đã đăng ký đều bị vô hiệu hóa ngay tại ranh giới cache (`penetrationBlocked`), dành trọn `pg-primary` cho dữ liệu thật.",
        takeaway:
          "Các luồng đọc production xếp chồng Singleflight (cho hot key hợp lệ hết hạn) cùng bộ lọc Null/Bloom (cho lũ key không tồn tại).",
      },
    },
    challenge: {
      title: "Thuần hóa cơn bão Stampede 320 RPS bằng Singleflight",
      prompt:
        "Bật `Singleflight: ON` để gộp các lượt miss hết hạn đồng thời và cho ít nhất 35 request hoàn tất với độ trễ p95 <= 90 ms.",
      hints: [
        "Nhấn vào `Singleflight: OFF` để chuyển sang trạng thái `Singleflight: ON`.",
        "Reset và chạy ở 320 RPS (với `redis-cache` và `pg-primary` khỏe mạnh) cho tới khi ít nhất 35 request hoàn tất.",
      ],
      successMessage:
        "Đã hóa giải stampede! Singleflight đã gộp các lượt miss đồng thời thành một truy vấn origin duy nhất cho mỗi key và giữ p95 <= 90 ms.",
    },
    nodeExplanations: {
      "client-read": {
        label: "Client Requests",
        role: "Đẩy lưu lượng đồng thời cao 320–600 RPS đánh vào các hot key trên biên TTL chặt 1200 ms.",
        healthyBehavior:
          "Duy trì độ trễ p95 <= 90 ms ổn định ngay cả ngay tại thời điểm chuyển giao hết hạn TTL khi Singleflight hoạt động.",
        failureMode:
          "Gặp các cú nhảy vọt tail-latency nghiêm trọng và timeout trong các đợt bùng nổ stampede chưa được gom.",
        tuningTip:
          "Đảm bảo cơ chế retry phía client có exponential backoff + jitter để các lượt stampede bị timeout không lập tức nhân đôi lưu lượng.",
      },
      "app-tier": {
        label: "App Server",
        role: "Chuyển tiếp các lượt tra cứu đồng thời cao vào tầng cache; trong thực tế thường đặt các nhóm Singleflight cục bộ ngay trong tiến trình.",
        healthyBehavior:
          "Giữ nhẹ các bên đang chờ mà không dội hàng loạt truy vấn giống hệt nhau vào `pg-primary`.",
        failureMode:
          "Singleflight cục bộ theo tiến trình vẫn cho phép 1 truy vấn origin trên mỗi app pod (N pod = N truy vấn) trừ khi dùng khóa phân tán hoặc consistent hashing định tuyến theo key.",
        tuningTip:
          "Định tuyến request qua Consistent Hashing tới các cache proxy hoặc chia shard leader Singleflight khi đội hình lên tới hàng trăm pod.",
      },
      "redis-cache": {
        label: "Cache Node",
        role: "Điều phối theo dõi lượt miss đang chạy của Singleflight (`coalesced`) và tùy chọn bộ lọc chống penetration Null/Bloom.",
        healthyBehavior:
          "Chỉ gửi 1 lượt miss cho mỗi key hết hạn tới `pg-primary` trong khi gộp toàn bộ các bên chờ đồng thời.",
        failureMode:
          "Nếu thiếu Singleflight hoặc bộ lọc penetration, sẽ để lọt các làn sóng stampede trùng lặp và lũ key không tồn tại xuyên thẳng qua.",
        tuningTip:
          "Kết hợp Singleflight với làm mới sớm xác suất (XFetch) để các hot key tự làm mới ngầm ở nền trước khi TTL chạm số không.",
      },
      "pg-primary": {
        label: "Origin DB",
        role: "Database đích được bảo vệ (`maxConcurrency: 4`) vốn rất dễ bị vắt kiệt bởi thundering-herd.",
        healthyBehavior:
          "Thực thi tối đa 1 truy vấn làm mới cho mỗi key hết hạn trong một chu kỳ.",
        failureMode:
          "Hàng đợi bị tràn rất nhanh khi 20+ truy vấn giống hệt nhau cho cùng một key hết hạn cùng ập tới trong cửa sổ truy vấn 42 ms.",
        tuningTip:
          "Luôn đặt thêm một semaphore / Circuit Breaker cứng ở tầng DB làm tuyến phòng thủ cuối cùng sau các lớp bảo vệ cache.",
      },
    },
    quiz: {
      "csp-q1": {
        conceptTag: "Stampede vs Penetration",
        question:
          "**Cache Penetration** khác về bản chất với **Cache Stampede** như thế nào?",
        options: {
          a: {
            text: "Cache Stampede xảy ra khi một hot key hợp lệ hết hạn và nhiều bên gọi cùng miss một lúc; Cache Penetration xảy ra khi các bên gọi liên tục truy vấn những key hoàn toàn không tồn tại trong DB.",
          },
          b: {
            text: "Cache Penetration chỉ xảy ra trên cache Write-Back; Cache Stampede chỉ xảy ra trên cache Write-Through.",
            whyWrong: "Cả hai hiện tượng đều xảy ra trên luồng đọc bị miss bất kể chính sách Write-Back hay Write-Through.",
          },
          c: {
            text: "Cache Stampede do Bloom filter gây ra, còn Cache Penetration được sửa bằng cách nâng TTL lên vô cực.",
            whyWrong: "Bloom filter ngăn penetration (chứ không gây stampede), và TTL vô cực gây dữ liệu cũ chứ không chặn được truy vấn các key không tồn tại.",
          },
          d: {
            text: "Đó là hai tên gọi giống hệt nhau cho cơ chế eviction LRU.",
            whyWrong: "Chúng là hai kịch bản lỗi hoàn toàn tách biệt với nguyên nhân và cách khắc phục khác nhau.",
          },
        },
        explanation:
          "Stampede đánh vào một key *hợp lệ* một cách đồng thời khi hết hạn hoặc khởi động lạnh; penetration đi xuyên qua cache liên tục đối với các key *không tồn tại*.",
      },
      "csp-q2": {
        conceptTag: "Gom yêu cầu Singleflight",
        question:
          "Năm mươi request đồng thời cùng ập tới trong một mili-giây cho key đã hết hạn `homepage:feed`. Khi đã bật Singleflight trên node đó, có bao nhiêu truy vấn chạm tới `pg-primary`?",
        options: {
          a: {
            text: "1 truy vấn (leader đi lấy dữ liệu từ `pg-primary`, và 49 request còn lại ghép vào chờ kết quả đang chạy của nó).",
          },
          b: {
            text: "50 truy vấn, vì Singleflight chỉ khử trùng lặp cho thao tác ghi.",
            whyWrong: "Singleflight được thiết kế chuyên biệt để khử trùng lặp các lần đọc/tải đồng thời theo key.",
          },
          c: {
            text: "0 truy vấn, vì Singleflight tự bịa ra dữ liệu giả lập.",
            whyWrong: "Vẫn phải có một truy vấn leader đi lấy giá trị thật từ origin DB.",
          },
          d: {
            text: "25 truy vấn, chia tải 50/50.",
            whyWrong: "Singleflight thu gọn toàn bộ các bên chờ đồng thời về đúng 1 chuyến bay leader.",
          },
        },
        explanation:
          "Singleflight theo dõi các lượt tra cứu key đang thực thi dở (in-flight) sao cho chỉ bên gọi đầu tiên chạy truy vấn origin còn các bên đồng thời chia sẻ chung kết quả trả về.",
      },
      "csp-q3": {
        conceptTag: "Tấn công bằng Bloom Filter",
        question:
          "Kẻ tấn công dội vào endpoint `/users/{random_uuid}` của bạn 50 triệu UUID ngẫu nhiên không tồn tại. Vì sao **Bloom Filter** vượt trội hơn so với chỉ dùng mỗi negative (`NULL`) caching ở đây?",
        options: {
          a: {
            text: "Negative caching 50 triệu UUID giả ngẫu nhiên sẽ làm nổ RAM cache và đẩy mất người dùng thật, trong khi Bloom filter nhỏ gọn từ chối các ID không tồn tại trong bộ nhớ mảng bit hằng số.",
          },
          b: {
            text: "Bloom filter lưu toàn bộ hồ sơ JSON của mỗi người dùng chỉ trong 1 bit.",
            whyWrong: "Bloom filter chỉ kiểm tra tư cách thành viên tập hợp (`có thể có` vs. `chắc chắn không`); nó không lưu dữ liệu payload.",
          },
          c: {
            text: "Bloom filter có 0% dương tính giả và 50% âm tính giả.",
            whyWrong: "Ngược lại hoàn toàn: Bloom filter có **0% âm tính giả** và một tỷ lệ dương tính giả nhỏ có thể tinh chỉnh được.",
          },
          d: {
            text: "Negative caching bị cấm trong chuẩn HTTP RFC 9111.",
            whyWrong: "RFC 9111 hỗ trợ tường minh việc cache các phản hồi phủ định như 404.",
          },
        },
        explanation:
          "Trước các cuộc tấn công penetration bằng key ngẫu nhiên, việc cache 50M mục `NULL` sẽ làm ô nhiễm RAM; một Bloom filter (~10 bit cho mỗi người dùng thật) chặn đứng các miss ngẫu nhiên trước khi chúng chạm tới RAM cache hay DB.",
      },
      "csp-q4": {
        conceptTag: "Làm mới sớm xác suất",
        question:
          "**Probabilistic Early Expiration (XFetch)** ngăn chặn Cache Stampede như thế nào mà không cần chặn các đầu đọc đồng thời trên một khóa mutex?",
        options: {
          a: {
            text: "Khi một hot key tiến sát hạn TTL, một đầu đọc may mắn sẽ làm mới nó sớm theo xác suất ở nền trong lúc những người khác vẫn nhận giá trị cache còn hợp lệ.",
          },
          b: {
            text: "Nó tắt server cache trước khi TTL hết hạn 5 giây.",
            whyWrong: "Tắt server cache sẽ gây sập hệ thống diện rộng.",
          },
          c: {
            text: "Nó xóa sạch mọi key khác mỗi khi có một key sắp hết hạn.",
            whyWrong: "Xóa các key khác sẽ kích hoạt một cơn bão stampede đa key khổng lồ.",
          },
          d: {
            text: "Nó chuyển thẳng các key hết hạn tới `client-read` mà không cần lấy dữ liệu.",
            whyWrong: "XFetch kích hoạt việc tính toán lại dữ liệu thật từ origin trước khi hết hạn.",
          },
        },
        explanation:
          "XFetch dùng thời gian TTL còn lại và thời gian tính lại `delta` (`now - delta * beta * ln(rand) >= expiry`) để các key QPS cao tự động làm mới êm ái ngay trước lúc hết hạn.",
      },
      "csp-q5": {
        conceptTag: "Giới hạn Singleflight phân tán",
        question:
          "Bạn bật Singleflight trong bộ nhớ bên trong từng pod trong số 100 Go API pod stateless. Khi key `hot-1` hết hạn trong Redis, tối đa bao nhiêu truy vấn trùng lặp vẫn có thể đánh vào PostgreSQL?",
        options: {
          a: {
            text: "Tối đa 100 truy vấn (1 leader trên mỗi API pod), trừ khi request được định tuyến consistent hashing theo key hoặc điều phối qua lease/lock phân tán.",
          },
          b: {
            text: "Chính xác 1 truy vấn trên toàn cục, vì `singleflight.Group` của Go tự động phát quảng bá qua TCP giữa các server riêng lẻ.",
            whyWrong: "`golang.org/x/sync/singleflight` thuần túy là đồng bộ hóa trong RAM cục bộ của một tiến trình, không phải RPC liên máy chủ.",
          },
          c: {
            text: "10,000 truy vấn, vì Singleflight nhân số miss theo số lượng pod.",
            whyWrong: "Mỗi pod gom mức đồng thời cục bộ của riêng nó xuống 1, chặn số miss ở mức tối đa 1 trên mỗi pod.",
          },
          d: {
            text: "0 truy vấn, vì Go từ chối truy vấn PostgreSQL trong lúc TTL hết hạn.",
            whyWrong: "Ít nhất một lượt tải phải truy vấn PostgreSQL để nạp lại Redis.",
          },
        },
        explanation:
          "Singleflight cục bộ theo tiến trình cắt giảm hàng nghìn goroutine mỗi pod xuống còn 1 mỗi pod—vẫn tiết kiệm rất lớn—và khi ghép với định tuyến consistent-hash hoặc lease trên Redis thì thu gọn tiếp xuống còn 1 trên toàn cụm.",
      },
    },
    realWorldUseCases: [
      {
        system: "Gói `golang.org/x/sync/singleflight` trong các API Gateway QPS cao",
        scenario:
          "Các dịch vụ proxy và BFF bọc hàm tải origin/cache-miss trong `group.Do(key, ...)` để các đợt thundering herd tự gom gọn trong bộ nhớ.",
        whyItFits:
          "Thu gọn hàng nghìn cache miss đồng thời giống hệt nhau thành một lệnh gọi RPC backend duy nhất mà không cần hạ tầng lock bên ngoài.",
      },
      {
        system: "Google Bigtable / RocksDB / Bloom Filter ở lớp biên API",
        scenario:
          "Các storage engine và edge gateway hỏi một Bloom filter gọn nhẹ trước khi phát ra các thao tác tìm kiếm đĩa hoặc truy vấn database đắt đỏ cho key lạ.",
        whyItFits:
          "Đảm bảo 0% âm tính giả trong khi đẩy lùi các lượt quét key không tồn tại chỉ trong vài nano-giây.",
      },
    ],
    tradeOffs: {
      pros: [
        "Singleflight bảo vệ database gốc khỏi các đợt tăng vọt đồng thời theo cấp số nhân trong lúc hot key hết hạn.",
        "Negative caching và Bloom filter loại bỏ các truy vấn DB lãng phí cho những key không tồn tại.",
      ],
      cons: [
        "Singleflight mang lại rủi ro ở đuôi nếu request leader duy nhất bị treo hoặc lỗi—mọi bên chờ được gộp đều cùng chịu độ trễ đó nếu thiếu context timeout độc lập.",
        "Bloom filter đòi hỏi xây dựng lại định kỳ hoặc dùng biến thể Counting/Cuckoo khi các key thường xuyên bị xóa.",
      ],
      useWhen:
        "Vận hành các cache hot-key mức đồng thời cao (rủi ro stampede) hoặc các endpoint tra cứu ID công khai dễ bị scraper và ID sai nhắm tới (rủi ro penetration).",
      avoidWhen:
        "Đừng bao giờ bỏ qua cô lập timeout trên leader Singleflight—luôn tách việc hủy ngữ cảnh (cancellation) của leader hoặc giới hạn thời gian chờ để một client hủy ngang không làm chết oan 500 bên chờ khác.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng mô hình hóa việc gom Singleflight theo từng key (`inFlightOriginMissKeys`) tại `redis-cache` và theo dõi các hit được gộp (`coalesced`).",
        "Bộ lọc penetration mô phỏng negative caching `NULL`-sentinel (`isNullSentinel: true`) cho các key không tồn tại đã đăng ký.",
      ],
      limitations: [
        "Chưa mô phỏng tranh chấp lease phân tán liên pod hay bài toán chọn kích thước mảng bit cho tỷ lệ dương tính giả của Bloom filter.",
        "Hiệu ứng dây chuyền khi hủy leader (một bẫy kinh điển của Singleflight khi bên gọi đầu tiên hủy HTTP request) được bàn ở phần lý thuyết thay vì tiêm thành lỗi.",
      ],
      disclaimer:
        "Mô phỏng giáo dục về stampede & penetration; các dịch vụ Go/Java thực tế còn phải phòng ngừa lan truyền hủy context từ leader (`DoChan` + timeout tách rời).",
    },
    references: {
      "ref-go-singleflight": {
        title: "Tài liệu gói Go `golang.org/x/sync/singleflight`",
        note: "API chuẩn mực và ngữ nghĩa đồng thời cho việc triệt tiêu gọi hàm trùng lặp (request coalescing).",
      },
      "ref-xfetch-vldb-2015": {
        title: "Optimal Probabilistic Cache Stampede Prevention",
        note: "Giới thiệu thuật toán XFetch không khóa để tính toán lại cache sớm theo xác suất.",
      },
      "ref-bloom-1970": {
        title: "Space/Time Trade-offs in Hash Coding with Allowable Errors",
        note: "Bài báo gốc định nghĩa Bloom filter cho bài toán kiểm tra tư cách thành viên tập hợp tiết kiệm không gian với 0% âm tính giả.",
      },
    },
  },
};
