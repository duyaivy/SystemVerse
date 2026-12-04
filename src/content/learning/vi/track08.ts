import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_08_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 57. Rate Limiting
  // =========================================================================
  "t8-57-rate-limiting": {
    title: "Rate Limiting (Giới hạn tốc độ)",
    subtitle:
      "Bảo vệ năng lực origin với các chính sách tiếp nhận Fixed Window và Sliding Window",
    summary:
      "Áp đặt giới hạn tiếp nhận request tại edge gateway bằng bộ giới hạn tốc độ Fixed Window và Sliding Window trong mô hình DES trực tiếp, quan sát cách phản hồi từ chối HTTP 429 che chắn cho origin database phía sau khỏi quá tải.",
    learningObjectives: [
      "Phân biệt rate limiting (áp đặt hạn mức theo từng tenant hoặc từng route) với load shedding toàn cục khi server quá tải.",
      "So sánh hiện tượng burst tại biên cửa sổ của Fixed Window (lên tới 2x giới hạn qua hai cửa sổ liền kề) với cơ chế theo dõi timestamp của Sliding Window.",
      "Điều chỉnh tốc độ request đến và chiến lược rate-limiting để `core-api` giữ trạng thái ổn định với p95 latency dưới 70 ms và tỷ lệ lỗi thấp.",
    ],
    theorySections: {
      "rl-why-throttle-at-edge": {
        heading: "Vì sao cần áp đặt Rate Limit tại Edge Gateway",
        summary:
          "Từ chối sớm lưu lượng client dư thừa với chi phí rẻ tại `rl-gateway` giúp ngăn thread pool và kết nối database của `core-api` phía sau bị sụp đổ.",
        body: "Nếu thiếu kiểm soát tiếp nhận (admission control), chỉ một vòng lặp retry webhook cấu hình sai, bot cào dữ liệu, hoặc một khách hàng multi-tenant gửi tải đột biến có thể làm bão hòa toàn bộ backend worker dùng chung và kéo tụt độ trễ cho mọi tenant khác. Đặt bộ rate limiter bên trong `rl-gateway` sẽ áp đặt ngân sách request tường minh cho mỗi API key, IP hoặc route (cấu hình ở mức 120 req/s trong preset này) trước khi các truy vấn database đắt đỏ kịp bắt đầu. Các request bị từ chối nhận ngay phản hồi HTTP `429 Too Many Requests`—lý tưởng nhất là kèm theo header `Retry-After`—chỉ tốn ~7 ms round-trip ở tầng edge thay vì xếp hàng sau 8 slot concurrency của `core-api`.",
        keyPoints: [
          "Rate limiting giới hạn lưu lượng theo danh tính/hạn mức (`429 Too Many Requests`), đảm bảo phân bổ tài nguyên công bằng giữa nhiều tenant.",
          "Trả về `Retry-After` giúp client tuân thủ quy tắc biết chính xác khi nào hạn mức được làm mới để tạm dừng thay vì dồn request liên tục.",
          "Các gateway phân tán phải định tuyến nhất quán key về từng node gateway hoặc đồng bộ bộ đếm trong một store nguyên tử như Redis (`INCR` + `EXPIRE` hoặc Lua script).",
        ],
      },
      "rl-fixed-vs-sliding-window": {
        heading: "Bộ đếm Fixed Window vs. Sliding Window Log",
        summary:
          "Bộ đếm Fixed Window tốn O(1) bộ nhớ mỗi key nhưng cho phép burst 2x tại biên cửa sổ; Sliding Window loại bỏ đỉnh nhọn tại biên với chi phí bộ nhớ cao hơn.",
        body: "Một **Fixed Window Counter** chia thời gian thành các khoảng rời rạc (`Math.floor(nowMs / windowMs)`), đặt lại bộ đếm về 0 tại mỗi ranh giới. Dù rất tiết kiệm CPU và bộ nhớ (một số nguyên cho mỗi key), nó mắc phải **lỗ hổng burst tại biên**: nếu client gửi 120 request tại `t = 0.95s` và thêm 120 request tại `t = 1.05s`, 240 request sẽ đi qua chỉ trong vòng 200 ms—gấp đôi tốc độ dự kiến! Một **Sliding Window Log** lưu timestamp chính xác của các request được chấp nhận trong khoảng `[nowMs - windowMs, nowMs]` (hoặc xấp xỉ bằng tổng có trọng số của cửa sổ cố định trước và hiện tại trong Sliding Window Counter) để không một khoảng 1,000 ms nào vượt quá hạn mức.",
        keyPoints: [
          "Fixed Window dùng O(1) bộ nhớ mỗi key và dễ shard, nhưng cho phép đợt burst lên tới 2x giới hạn vắt ngang ranh giới cửa sổ.",
          "Sliding Window Log áp đặt chính xác giới hạn trượt `[now - window, now]` với chi phí O(limit) bộ nhớ mỗi key; Sliding Window Counter xấp xỉ nó với O(1) bộ nhớ.",
          "Việc từ chối request dư thừa chủ động làm tăng tỷ lệ lỗi phía client (HTTP 429) theo đúng thiết kế—giữ tải đầu vào trong hạn mức sẽ khôi phục tỷ lệ lỗi <4% và p95 latency thấp.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Lượt từ chối Rate Limit",
    },
    guidedSteps: {
      "rl-step-1": {
        title: "Quan sát từ chối Fixed Window ở mức 180 RPS",
        instruction:
          "Khởi chạy mô phỏng ở mức mặc định 180 RPS với `fixed_window` đang bật trên `rl-gateway` (hạn mức = 120 req/s) và để hơn 30 request hoàn tất.",
        recommendedAction:
          "Chạy mô phỏng ở 180 RPS và kiểm tra Rate Limit Rejections, Error Rate và p95 latency của `core-api`.",
        observationPrompt:
          "Lưu ý rằng ~60 RPS (~33%) bị từ chối gọn gàng dưới dạng `rate_limited` tại `rl-gateway`, giữ mức sử dụng của `core-api` êm ả trong khi tổng error rate ở mức ~33%.",
      },
      "rl-step-2": {
        title: "So sánh Fixed Window vs. Sliding Window",
        instruction:
          "Chuyển Rate Limit Strategy sang `sliding_window` ở 180 RPS, nhấn Reset số liệu và quan sát cơ chế từ chối trên cửa sổ trượt 1,000 ms.",
        recommendedAction:
          "Chuyển Strategy sang `sliding_window` và theo dõi việc thực thi cửa sổ trượt ổn định.",
        observationPrompt:
          "Cả hai thuật toán đều chặn ngưỡng tiếp nhận ở 120 req/s, trong khi `sliding_window` theo dõi timestamp request chính xác trên khoảng `[nowMs - 1000, nowMs]` thay vì reset tại các mốc 1 giây cố định.",
      },
      "rl-step-3": {
        title: "Điều chỉnh tải đầu vào nằm trong hạn mức",
        instruction:
          "Hạ RPS đầu vào xuống 110 RPS (hoặc 80 RPS), reset số liệu và để ít nhất 30 request hoàn tất.",
        recommendedAction:
          "Chọn mức thiết lập sẵn 110 RPS, nhấn Reset và xác minh p95 <= 70 ms cùng Error Rate <= 4%.",
        observationPrompt:
          "Khi tốc độ request đến nằm dưới trần giới hạn 120 req/s, tỷ lệ từ chối giảm về ~0% và `core-api` duy trì p95 latency dưới 30 ms.",
      },
    },
    experiments: {
      "rl-exp-overload-shield": {
        title: "Thực thi hạn mức dưới quá tải cực đoan (220 RPS)",
        hypothesis:
          "Tăng lưu lượng đầu vào từ 110 RPS lên 220 RPS sẽ khiến `rl-gateway` từ chối ~45% số request trong khi p95 latency của `core-api` giữ phẳng dưới 70 ms.",
        controlsToAdjust: [
          "RPS -> 110 so với 220",
          "Strategy -> fixed_window hoặc sliding_window",
        ],
        expectedObservation:
          "Các lượt từ chối rate-limit hấp thụ ngay phần 100 RPS dư thừa tại gateway; `core-api` không bao giờ xếp hàng quá vài request và p95 latency hầu như không đổi.",
        takeaway:
          "Rate limiter ở tầng edge tách rời độ trễ của origin khỏi lưu lượng request lạm dụng hoặc mất kiểm soát từ phía client.",
      },
      "rl-exp-strategy-swap": {
        title: "So sánh cả bốn chế độ Limiter dưới tải ổn định",
        hypothesis:
          "Dưới tốc độ đến đều đặn 180 RPS, `fixed_window`, `sliding_window`, `token_bucket` và `leaky_bucket` đều hội tụ về cùng mức thông lượng duy trì ~120 req/s sau khi lượng dự trữ ban đầu của bucket cạn hết.",
        controlsToAdjust: [
          "RPS -> 180",
          "Chuyển lần lượt Rate Limit Strategy qua fixed_window, sliding_window, token_bucket, leaky_bucket",
        ],
        expectedObservation:
          "Token Bucket cho phép đi qua nhanh lượng 55 token khởi tạo ban đầu trước khi hội tụ về 120/s; Fixed và Sliding Window chặn chặt ở 120/s.",
        takeaway:
          "Thông lượng trung bình ở trạng thái ổn định được quyết định bởi tốc độ nạp/cửa sổ, còn khả năng chịu burst được quyết định bởi dung lượng bucket và ngữ nghĩa của cửa sổ.",
      },
    },
    challenge: {
      title: "Vận hành an toàn trong hạn mức Gateway",
      prompt:
        "Điều chỉnh tốc độ lưu lượng đầu vào và chiến lược rate-limiting sao cho có ít nhất 30 request hoàn tất với p95 latency của `core-api` <= 70 ms và tỷ lệ lỗi/từ chối tổng thể <= 4%.",
      hints: [
        "`rl-gateway` áp đặt hạn mức 120 req/s; chạy ở mức mặc định 180 RPS sẽ kích hoạt ~33% lượt từ chối `rate_limited`.",
        "Hạ RPS xuống 110 hoặc 80 (nằm trong trần 120 req/s) và reset số liệu để xóa các lượt từ chối 429 trước đó.",
      ],
      successMessage:
        "Đã đạt cân bằng hạn mức! Request đi qua `rl-gateway` tới `core-api` mượt mà với p95 <= 70 ms và <= 4% lượt từ chối.",
    },
    nodeExplanations: {
      "rl-gateway": {
        label: "API Rate-Limit Gateway",
        role: "Đánh giá từng request đi vào theo thuật toán rate-limiter xác định đang bật (mức chuẩn 120 req/s) trong 4 ms trước khi chuyển tiếp tới `core-api`.",
        healthyBehavior:
          "Chuyển tiếp ngay các request trong hạn mức đồng thời từ chối phần vượt ngưỡng với `rate_limited` (HTTP 429) trong thời gian O(1) tại tầng edge.",
        failureMode:
          "Cấu hình sai giới hạn dùng chung sẽ làm đói tài nguyên lưu lượng hợp lệ, hoặc ở chế độ Fixed Window sẽ cho phép đỉnh nhọn 2x tại thời điểm chuyển giao cửa sổ.",
        tuningTip:
          "Phân tách key rate-limit theo `(tenant_id, route_tier)` và trả kèm header `X-RateLimit-Remaining` + `Retry-After` để SDK tự lùi nhịp gọn gàng.",
      },
      "core-api": {
        label: "Origin được bảo vệ",
        role: "Dịch vụ backend đầu cuối (`maxConcurrency: 8`, độ trễ xử lý trung bình `~14 ms`) được che chắn phía sau `rl-gateway`.",
        healthyBehavior:
          "Duy trì dư địa concurrency thoải mái và tail latency chặt chẽ nhờ `rl-gateway` giới hạn tải đầu vào.",
        failureMode:
          "Nếu rate limit đặt quá cao hoặc bị bỏ qua trên các route chưa xác thực, concurrency tăng đột biến sẽ đẩy cao độ sâu hàng đợi và tail latency.",
        tuningTip:
          "Định cỡ trần rate-limit thấp hơn thông lượng bền vững của `core-api` (~70–80% năng lực bão hòa) để giữ dư địa hấp thụ burst.",
      },
    },
    quiz: {
      "rl-q1": {
        conceptTag: "Lỗ hổng Fixed Window",
        question:
          "Một bộ giới hạn Fixed Window cho phép 100 request mỗi phút 60 giây (`00:00–00:59`, `01:00–01:59`). Vì sao một client gửi theo đợt vẫn có thể đẩy 200 request đi qua chỉ trong vòng 2 giây?",
        options: {
          a: {
            text: "Gửi 100 request lúc `00:59` và 100 request tiếp theo lúc `01:01` sẽ chạm vào hai bộ đếm cửa sổ rời rạc khác nhau, làm gấp đôi tốc độ ngắn hạn qua ranh giới.",
          },
          b: {
            text: "Bộ giới hạn Fixed Window chỉ áp dụng giới hạn cho HTTP `POST` và bỏ qua `GET`.",
            whyWrong:
              "Các thuật toán cửa sổ áp dụng đồng nhất cho mọi key/route khớp quy tắc bất kể HTTP method.",
          },
          c: {
            text: "Bộ đếm Fixed Window tự động nhân đôi hạn mức mỗi khi CPU utilization dưới 50%.",
            whyWrong:
              "Fixed Window chuẩn dùng giới hạn tĩnh; nó không kiểm tra động CPU của origin.",
          },
          d: {
            text: "TLS session resumption bỏ qua middleware giới hạn tốc độ của gateway.",
            whyWrong:
              "TLS kết thúc trước khi middleware HTTP kiểm tra header và key.",
          },
        },
        explanation:
          "Việc reset bộ đếm rời rạc tại các mốc `Math.floor(t / windowMs)` cho phép các đợt burst tối đa hạn mức xuất hiện ngay trước và ngay sau thời điểm chuyển cửa sổ.",
      },
      "rl-q2": {
        conceptTag: "Bộ nhớ Sliding Window",
        question:
          "Đánh đổi chính của Sliding Window Log chính xác (lưu mọi timestamp của request được chấp nhận) so với Fixed Window Counter cho 10 triệu người dùng hoạt động là gì?",
        options: {
          a: {
            text: "Sliding Window Log đòi hỏi lưu tới `limit` timestamp cho mỗi key hoạt động (tốn RAM Redis và chi phí tỉa sorted-set), trong khi Fixed Window chỉ lưu một bộ đếm số nguyên cho mỗi key.",
          },
          b: {
            text: "Sliding Window Log không thể từ chối request dư thừa cho tới khi toàn bộ cửa sổ hết hạn.",
            whyWrong:
              "Sliding Window Log từ chối request dư thừa đồng bộ ngay khi số đếm trong `[now - window, now]` chạm ngưỡng `limit`.",
          },
          c: {
            text: "Fixed Window Counter đảm bảo độ mượt chặt chẽ hơn Sliding Window Log.",
            whyWrong:
              "Sliding Window Log mượt hơn hẳn và loại bỏ hoàn toàn burst tại biên cửa sổ.",
          },
          d: {
            text: "Sliding Window Log chỉ chạy trên UDP và không thể trả về HTTP 429.",
            whyWrong:
              "Rate limiter chạy ở tầng ứng dụng/HTTP gateway và trả về HTTP 429 bình thường.",
          },
        },
        explanation:
          "Log timestamp chính xác tiêu tốn bộ nhớ tỷ lệ theo `users * limit`; các hệ thống quy mô lớn thường dùng xấp xỉ Sliding Window Counter (tổng có trọng số của bucket hiện tại + trước đó) để đạt độ chính xác ~99% với bộ nhớ O(1).",
      },
      "rl-q3": {
        conceptTag: "Ngữ nghĩa HTTP",
        question:
          "Khi API gateway từ chối một client do vượt rate limit theo tenant, cặp status code và response header nào hướng dẫn tốt nhất cho các client chuẩn mực?",
        options: {
          a: {
            text: "`429 Too Many Requests` kèm header `Retry-After` chỉ rõ số giây hoặc mốc thời gian cho tới khi hạn mức hồi phục.",
          },
          b: {
            text: "`200 OK` với JSON body rỗng để client tiếp tục poll nhanh hơn.",
            whyWrong:
              "Trả về `200 OK` đánh lừa client rằng thao tác thành công hoặc kích thích client poll dày hơn.",
          },
          c: {
            text: "`500 Internal Server Error` để các client SDK chuẩn kích hoạt retry vòng lặp chặt ngay lập tức.",
            whyWrong:
              "`500` phân loại sai việc thực thi hạn mức chủ ý thành lỗi sập server và thường gây bão retry dữ dội.",
          },
          d: {
            text: "`301 Moved Permanently` trỏ ngược lại chính endpoint đó.",
            whyWrong:
              "`301` gây ra vòng lặp redirect thay vì điều tiết tốc độ.",
          },
        },
        explanation:
          "RFC 6585 định nghĩa riêng `429 Too Many Requests` cho rate limiting, và `Retry-After` giúp client chờ đến khi năng lực tiếp nhận được bổ sung.",
      },
      "rl-q4": {
        conceptTag: "Bộ đếm phân tán",
        question:
          "Bạn scale ngang `rl-gateway` lên 6 instance phi trạng thái phía sau L4 load balancer round-robin, mỗi instance chỉ theo dõi giới hạn 120 req/s trong RAM nội bộ của tiến trình. Điều gì xảy ra với một API key đơn lẻ?",
        options: {
          a: {
            text: "Client thực tế nhận được tới ~720 req/s (6 × 120) vì mỗi gateway theo dõi một bộ đếm cục bộ độc lập.",
          },
          b: {
            text: "Cả 6 gateway tự động chia sẻ RAM qua các header TCP keepalive.",
            whyWrong:
              "Các tiến trình phi trạng thái không chia sẻ bộ nhớ trong tiến trình nếu thiếu store bên ngoài hoặc giao thức gossip.",
          },
          c: {
            text: "Giới hạn trở thành 20 req/s tổng cộng vì các gateway tự động chia nhỏ hạn mức.",
            whyWrong:
              "Trừ khi được cấu hình tường minh dạng `global_limit / instance_count`, mỗi node sẽ áp đặt ngưỡng cục bộ đã cấu hình.",
          },
          d: {
            text: "Mọi request đều thất bại với `404 Not Found`.",
            whyWrong:
              "Bộ đếm cục bộ ảnh hưởng đến độ chính xác hạn mức chứ không ảnh hưởng khớp route.",
          },
        },
        explanation:
          "Bộ đếm cục bộ trên từng node sẽ nhân hạn mức hiệu dụng lên theo số lượng instance; việc áp đặt toàn cục đòi hỏi một store nguyên tử tập trung (Redis Lua/INCR) hoặc định tuyến consistent-hash cố định kèm hạn mức cục bộ chia nhỏ.",
      },
      "rl-q5": {
        conceptTag: "Race Condition",
        question:
          "Vì sao các rate limiter phân tán dùng Redis thực thi logic kiểm tra và tăng biến đếm bên trong một Lua script (hoặc lệnh `INCR` nguyên tử) thay vì gọi tách rời `GET` rồi `SET` từ gateway?",
        options: {
          a: {
            text: "Các gateway chạy đồng thời thực hiện đọc-rồi-ghi (`GET` rồi `SET`) sẽ dính race condition mất cập nhật, cho phép nhiều request lọt qua hạn mức.",
          },
          b: {
            text: "Lệnh `GET` của Redis không thể đọc các giá trị số nguyên lưu dưới dạng chuỗi.",
            whyWrong:
              "Redis `GET` đọc trực tiếp các số nguyên mã hóa dạng chuỗi.",
          },
          c: {
            text: "Lua script bỏ qua cơ chế persistence của Redis và lưu key vào cookie của client.",
            whyWrong:
              "Redis Lua script thực thi nguyên tử ngay trên Redis server.",
          },
          d: {
            text: "Gọi tách rời `GET`/`SET` tự động biến Fixed Window thành Leaky Bucket.",
            whyWrong:
              "Đọc/ghi không nguyên tử tạo ra race condition chứ không chuyển đổi thuật toán.",
          },
        },
        explanation:
          "Thực thi kiểm tra-và-tăng nguyên tử trong Lua script đơn luồng của Redis ngăn tình huống hai request đồng thời cùng đọc `count = 119` rồi cùng ghi tăng lên `120`.",
      },
    },
    realWorldUseCases: [
      {
        system: "Stripe API Rate Limiter",
        scenario:
          "Bảo vệ các endpoint thanh toán và sổ cái trước vòng lặp retry mất kiểm soát của client, đồng thời cấp hạn mức mỗi giây cao hơn cho các merchant bậc cao đã xác thực.",
        whyItFits:
          "Giới hạn theo tài khoản tại edge trả về `429` kèm `Retry-After` trước khi các đợt tải đột biến chưa kiểm soát chạm tới database giao dịch.",
      },
      {
        system: "GitHub REST & GraphQL Rate Limiting",
        scenario:
          "Cấp ngân sách request theo giờ và chi phí truy vấn theo từng OAuth token/IP, trả về metadata `X-RateLimit-Remaining` và `X-RateLimit-Reset`.",
        whyItFits:
          "Header hạn mức minh bạch giúp các tích hợp CI/CD điều nhịp polling mà không làm suy giảm lưu lượng git/web tương tác.",
      },
    ],
    tradeOffs: {
      pros: [
        "Bảo vệ origin database và các API trả phí phía sau khỏi vòng lặp mất kiểm soát, scraping và hiện tượng noisy-neighbor.",
        "Fail fast chỉ trong vài mili-giây tại gateway thay vì lãng phí CPU backend và kết nối database.",
      ],
      cons: [
        "Bộ đếm phân tán cộng thêm một chặng mạng tới Redis (hoặc chấp nhận lọt nhẹ hạn mức khi đồng bộ bất đồng bộ).",
        "Giới hạn tĩnh quá khắt khe có thể chặn nhầm các đợt tăng lưu lượng hợp lệ hoặc sự kiện ra mắt sản phẩm nếu thiếu dư địa burst.",
      ],
      useWhen:
        "Phơi bày public/partner API, endpoint SaaS multi-tenant, biểu mẫu login/OTP hoặc các route tính toán tốn kém cần sự công bằng theo danh tính.",
      avoidWhen:
        "Bảo vệ năng lực toàn cục của server bất kể danh tính người gọi trong sự cố hạ tầng—khi đó hãy kết hợp rate limiting với adaptive load shedding.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES đánh giá quyền tiếp nhận rate-limiter trên một node gateway logic duy nhất (`rl-gateway`, hạn mức 120 req/s) với 0 ms chặng mạng Redis ngoài.",
        "Các request bị từ chối kết thúc ngay lập tức dưới dạng lỗi `rate_limited` mà không mô phỏng vòng lặp client ngủ chờ `Retry-After` rồi gửi lại.",
      ],
      limitations: [
        "Không mô phỏng phân tách nhiều key theo từng tenant (toàn bộ lưu lượng mô phỏng dùng chung một bucket/window toàn cục).",
        "Không mô hình hóa độ trễ replication bộ đếm Redis đa vùng hoặc độ trễ thực thi Lua script.",
      ],
      disclaimer:
        "Mô hình DES phục vụ học tập minh họa phép toán tiếp nhận xác định của cửa sổ và bucket; các gateway production còn phải xử lý đồng bộ trạng thái phân tán và trích xuất key theo tenant.",
    },
    references: {
      "ref-rfc-6585": {
        title: "RFC 6585 — Additional HTTP Status Codes (429 Too Many Requests)",
        note: "Định nghĩa ngữ nghĩa HTTP 429 tiêu chuẩn và hướng dẫn Retry-After cho các client bị giới hạn tốc độ.",
      },
      "ref-stripe-rate-limiters": {
        title: "Scaling your API with rate limiters",
        note: "So sánh thực tế giữa bộ giới hạn tốc độ request, bộ giới hạn request đồng thời và cơ chế thực thi nguyên tử trên Redis.",
      },
    },
  },

  // =========================================================================
  // 58. Token Bucket
  // =========================================================================
  "t8-58-token-bucket": {
    title: "Token Bucket",
    subtitle:
      "Hấp thụ các đợt burst lưu lượng hợp lệ nhờ dự trữ token giới hạn và nạp đều đặn",
    summary:
      "Khám phá cách giới hạn tốc độ Token Bucket tách rời tốc độ nạp bền vững khỏi dung lượng burst ngắn hạn (`capacity: 55`, `refillRatePerSec: 120`) dưới lưu lượng burst định kỳ trong engine DES.",
    learningObjectives: [
      "Tính toán hành vi nạp của Token Bucket bằng công thức nạp lười liên tục (`tokens = min(capacity, tokens + elapsed * refillRate)`).",
      "Giải thích vì sao Token Bucket dung nạp tốt hơn các đợt burst ngắn do người dùng tạo ra (mở trang bắn nhiều API song song) so với cơ chế điều nhịp cứng, trong khi vẫn chặn trần thông lượng trung bình.",
      "Điều chỉnh tải burst đầu vào sao cho `token_bucket` hấp thụ gọn các micro-burst với tỷ lệ lỗi `<= 6%`.",
    ],
    theorySections: {
      "tb-mechanics-lazy-refill": {
        heading: "Dung lượng Bucket, Nạp đều đặn và Số học nạp lười (Lazy Refill)",
        summary:
          "Một Token Bucket chứa tối đa `B` token, nạp liên tục với tốc độ `R` token/giây và cho phép các đợt burst ngắn tiêu ngay số token đã tích lũy.",
        body: "Hãy hình dung một chiếc xô chứa tối đa `capacity` token (`55` trong preset này), được châm liên tục với tốc độ `refillRatePerSec` (`120` token/giây). Mỗi request đi tới tiêu thụ `cost = 1` token (hoặc chi phí cao hơn cho truy vấn GraphQL/batch nặng). Nếu `tokens >= cost`, request đi tiếp ngay lập tức mà không chịu độ trễ xếp hàng nhân tạo nào! Quan trọng hơn, triển khai thực tế **không** chạy cron timer nền cho từng người dùng; thay vào đó hệ thống dùng **lazy refill** mỗi khi có request đến: `tokens = min(capacity, tokens + (nowMs - lastRefillMs) * refillRate / 1000)`. Cách này chỉ lưu đúng hai con số (`tokens`, `lastRefillMs`) cho mỗi key trong Redis hoặc bộ nhớ.",
        keyPoints: [
          "Hai tham số chi phối mọi thứ: `refillRatePerSec` ấn định thông lượng trung bình dài hạn, còn `capacity` ấn định kích thước burst tức thời tối đa.",
          "Lazy refill loại bỏ nhu cầu timer nền theo từng tenant và thực thi chỉ bằng phép toán O(1) khi request đến.",
          "Trong bất kỳ khoảng thời gian `T` nào, số request tối đa được tiếp nhận không thể vượt quá `capacity + refillRatePerSec * T`.",
        ],
      },
      "tb-burst-absorption-vs-origin": {
        heading: "Khi nào hấp thụ Burst có lợi—và khi nào gây hại cho Origin",
        summary:
          "Token Bucket lý tưởng cho các API có tính burst thân thiện với UX, miễn là `core-api` phía sau có đủ dư địa concurrency để tiêu hóa đợt burst cỡ `capacity`.",
        body: "Người dùng thực tế hiếm khi gửi request giãn cách đều tăm tắp: mở một dashboard có thể bắn 10–20 lời gọi API song song trong 50 ms rồi im lặng 10 giây để đọc. Một cổng chặn tốc độ đều tuyệt đối sẽ từ chối phân nửa số request song song đó dù RPS trung bình cực nhỏ. Token Bucket hấp thụ đợt burst ấy tức thì bằng số token nhàn rỗi tích được giữa các cú click! Đánh đổi là cú sốc phía downstream: nếu một client rút cạn cả 55 token trong 5 mili-giây, `core-api` phải hứng 55 request đồng thời. Do đó `capacity` phải giữ nhỏ hơn ngân sách hàng đợi + concurrency của `core-api` (`8 + 24 = 32` slot trong `core-api` nếu toàn bộ burst đập vào cùng lúc, hoặc được hãm nhịp bởi tốc độ đến hữu hạn).",
        keyPoints: [
          "Khi `baseRps` giữ dưới `refillRatePerSec`, token tự hồi phục giữa các đỉnh định kỳ giúp sóng `burstRps` đi qua mà không dính HTTP 429.",
          "Nếu `initialRps` kéo dài đẩy nhu cầu trung bình vượt quá `120 req/s`, bucket luôn cạn (`tokens < 1`) và từ chối phần vượt.",
          "Trọng số theo request (`cost = batchSize`) giúp một Token Bucket duy nhất kiểm soát đồng thời cả tốc độ request lẫn trọng lượng tính toán/byte.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Hấp thụ Burst",
    },
    guidedSteps: {
      "tb-step-1": {
        title: "Quan sát các đợt Burst định kỳ làm cạn dự trữ Bucket ở 180 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 180 RPS (hồ sơ burst: nền 117 / burst 261 mỗi 900 ms) với `token_bucket` (`capacity: 55, refill: 120/s`).",
        recommendedAction:
          "Để hơn 40 request hoàn tất và theo dõi Rate Limit Rejections tăng lên sau khi 55 token ban đầu cạn sạch.",
        observationPrompt:
          "Vì tốc độ đến trung bình vượt quá 120 req/s, bucket không thể hồi phục hoàn toàn giữa các đợt burst 261 RPS, gây ra tỷ lệ từ chối ~30%+.",
      },
      "tb-step-2": {
        title: "Kiểm tra khả năng hồi phục Burst ở 110 RPS",
        instruction:
          "Hạ RPS xuống 110 RPS (nền ~72 RPS, burst định kỳ 250 ms lên ~160 RPS) trong khi giữ `token_bucket`, sau đó reset số liệu.",
        recommendedAction:
          "Nhấn mức thiết lập sẵn 110 RPS, nhấn Reset và quan sát Error Rate qua hơn 30 request hoàn tất.",
        observationPrompt:
          "Trong đợt burst 160 RPS (~40 request trong 250 ms), `token_bucket` chi ~10 token tích trữ cộng thêm 30 token nạp mới—hấp thụ trọn vẹn đợt burst với ~0% từ chối và hồi đầy lại 55 token trước đợt kế tiếp!",
      },
      "tb-step-3": {
        title: "Đối chiếu với Fixed Window ở 110 RPS",
        instruction:
          "Chuyển nhanh chiến lược sang `fixed_window` ở 110 RPS hoặc `leaky_bucket` (`capacity: 35`) ở 160 RPS để so sánh sự khác biệt về dự trữ burst.",
        recommendedAction:
          "Chuyển lại về `token_bucket` sau khi so sánh để trạng thái cuối cùng đáp ứng tiêu chí thử thách.",
        observationPrompt:
          "Token Bucket cung cấp dư địa `capacity` tường minh (`55`) cho các đợt burst tự nhiên của client mà không ép người gọi phải giãn đều từng request.",
      },
    },
    experiments: {
      "tb-exp-capacity-drain": {
        title: "Tín dụng Burst ban đầu vs. Quá tải kéo dài",
        hypothesis:
          "Ở 220 RPS, `token_bucket` ban đầu tiếp nhận một đợt burst nhanh nhờ 55 token khởi tạo trước khi ổn định ở mức từ chối đều ~45% khi token chạm mốc 0.",
        controlsToAdjust: ["RPS -> 220", "Strategy -> token_bucket"],
        expectedObservation:
          "Khoảnh khắc đầu tiên ghi nhận 0 lượt từ chối, tiếp nối bằng các lượt từ chối `rate_limited` đều đặn ngay khi lượng dự trữ 55 token ban đầu cạn.",
        takeaway:
          "Token Bucket không bao giờ tạo ra thông lượng vô hạn—nó chỉ dời thời điểm chi tiêu lượng năng lực nhàn rỗi đã tích trữ.",
      },
      "tb-exp-idle-regeneration": {
        title: "Dư địa nạp lại lúc nhàn rỗi dưới tải Burst",
        hypothesis:
          "Ở 110 RPS (72 nền / 160 burst), 650 ms lưu lượng nền dưới ngưỡng nạp thêm `(120 - 72) * 0.65 = 31` token, bù đắp dư sức phần thâm hụt `(160 - 120) * 0.25 = 10` token của đợt burst 250 ms kế tiếp.",
        controlsToAdjust: ["RPS -> 110", "Strategy -> token_bucket"],
        expectedObservation:
          "Error rate giữ gần 0% dù các đợt burst tức thời chạm tới 160 RPS (cao hơn 33% so với giới hạn ổn định 120 req/s).",
        takeaway:
          "Định cỡ `refillRate > averageRps` và `capacity > burstDeficit` giúp các client có tính burst đi qua gọn gàng mà không dính lỗi 429 giả.",
      },
    },
    challenge: {
      title: "Hấp thụ Burst định kỳ bằng Token Bucket",
      prompt:
        "Đảm bảo `token_bucket` đang kích hoạt và điều chỉnh RPS đầu vào để các đợt burst định kỳ được hấp thụ êm ái: hoàn tất ít nhất 30 request với tỷ lệ lỗi tổng thể <= 6%.",
      hints: [
        "Giữ Rate Limit Strategy ở `token_bucket` (`capacity: 55`, `refillRatePerSec: 120`).",
        "Hạ RPS từ 180 xuống 110 hoặc 80 để token kịp nạp lại giữa các đỉnh định kỳ 250 ms, rồi reset số liệu.",
      ],
      successMessage:
        "Đã hấp thụ burst thành công! Dự trữ token đã che chắn gọn các đỉnh nhọn tức thời trong khi vẫn giữ tải bền vững nằm gọn trong năng lực của `core-api`.",
    },
    nodeExplanations: {
      "rl-gateway": {
        label: "Token Bucket Gateway",
        role: "Duy trì một bucket `55` token nạp lười ở tốc độ `120 token/giây`, cho phép burst tới `55` vượt trên tốc độ ổn định khi có tín dụng nhàn rỗi.",
        healthyBehavior:
          "Hấp thụ các đợt sóng burst định kỳ từ dashboard hoặc mobile với 0 độ trễ xếp hàng cộng thêm khi còn token khả dụng.",
        failureMode:
          "Đặt `capacity` lớn hơn nhiều so với concurrency của `core-api` phía sau khiến một cú xả cạn bucket đột ngột có thể làm ngập hàng đợi backend.",
        tuningTip:
          "Đặt `refillRatePerSec` theo RPS bền vững và `capacity` bằng `burst_rps_excess * burst_duration` nhưng không vượt quá độ sâu hàng đợi backend.",
      },
      "core-api": {
        label: "Origin được bảo vệ",
        role: "Dịch vụ có kết nối database phía sau (`8` slot, độ trễ `~14 ms`) tiếp nhận các đợt burst được cấp phép từ `rl-gateway`.",
        healthyBehavior:
          "Tiêu hóa mượt mà các micro-burst ngắn `160 RPS` vì năng lực xử lý đỉnh `8 slot / 0.014s ≈ 570 RPS` gánh tốt các đỉnh tiếp nhận.",
        failureMode:
          "Sẽ xếp hàng hoặc timeout nếu nhiều tenant không bị chặn cùng xả đồng thời các đợt burst hàng nghìn token.",
        tuningTip:
          "Kết hợp Token Bucket theo từng tenant với giới hạn concurrency toàn cục hoặc cơ chế load-shedding trên `core-api`.",
      },
    },
    quiz: {
      "tb-q1": {
        conceptTag: "Toán học Token Bucket",
        question:
          "Một Token Bucket có `capacity = 50` token (ban đầu đầy) và `refillRatePerSec = 100`. Số request 1-token tối đa mà nó có thể tiếp nhận trong một đợt burst kéo dài `0.5 s` là bao nhiêu?",
        options: {
          a: {
            text: "100 request (`50` token ban đầu trong bucket + `100 * 0.5 = 50` token được nạp thêm).",
          },
          b: {
            text: "50 request, vì token không bao giờ nạp trong lúc request đang đến.",
            whyWrong:
              "Cơ chế nạp liên tục/nạp lười ghi nhận thời gian trôi qua bất kể có request đang đến hay không.",
          },
          c: {
            text: "150 request, vì dung lượng chưa dùng tự nhân đôi trong lúc burst.",
            whyWrong:
              "Tổng số token được tiếp nhận trong khoảng `T` không thể vượt quá `initial + refillRate * T`.",
          },
          d: {
            text: "25 request, vì một nửa số token được giữ riêng cho header `Retry-After`.",
            whyWrong:
              "Toàn bộ `capacity` token đều khả dụng để tiếp nhận request.",
          },
        },
        explanation:
          "Theo định lý đường bao Token Bucket, lượng công việc tiếp nhận tối đa trong thời gian `T` xuất phát từ bucket đầy là `capacity + refillRate * T = 50 + 100 * 0.5 = 100`.",
      },
      "tb-q2": {
        conceptTag: "Nạp lười (Lazy Refill)",
        question:
          "Các hệ thống triển khai Token Bucket thực tế cập nhật số token cho hàng triệu API key bằng cách nào mà không cần tạo hàng triệu background timer thread?",
        options: {
          a: {
            text: "Lazy refill: lưu `(tokens, lastRefillMs)` theo từng key và tính `min(capacity, tokens + (nowMs - lastRefillMs) * rate)` chỉ khi có request đến.",
          },
          b: {
            text: "Tạo một OS thread riêng cho mỗi API key và cho ngủ `1 / rate` mili-giây.",
            whyWrong:
              "Hàng triệu thread hoặc timer sẽ làm cạn sạch RAM hệ điều hành và CPU bộ lập lịch.",
          },
          c: {
            text: "Đặt lại bucket của mọi người dùng về 0 sau mỗi 10 mili-giây trên toàn cục.",
            whyWrong:
              "Đặt về 0 phá hủy tín dụng burst và vi phạm ngữ nghĩa Token Bucket.",
          },
          d: {
            text: "Yêu cầu trình duyệt client tự theo dõi và ký xác nhận số token còn lại của chính nó.",
            whyWrong:
              "Client không đáng tin cậy có thể giả mạo hoặc phớt lờ bộ đếm phía client.",
          },
        },
        explanation:
          "Lazy refill suy ra chính xác lượng token đã nạp theo thời gian trôi qua ngay khi có nhu cầu bằng đúng hai giá trị vô hướng lưu theo mỗi key.",
      },
      "tb-q3": {
        conceptTag: "Token tính theo trọng số chi phí",
        question:
          "API của bạn vừa có truy vấn nhẹ `GET /status` vừa có báo cáo tốn kém `POST /export-csv`. Làm sao một Token Bucket duy nhất bảo vệ tài nguyên tính toán backend một cách công bằng?",
        options: {
          a: {
            text: "Tính chi phí token theo trọng số—ví dụ `cost = 1` cho `/status` và `cost = 20` cho `/export-csv` trừ vào bucket của tenant.",
          },
          b: {
            text: "Tắt rate limiting trên `/export-csv` để các request nặng hoàn thành sớm hơn.",
            whyWrong:
              "Các endpoint nặng không bị điều tiết là con đường nhanh nhất dẫn đến cạn kiệt CPU/DB.",
          },
          c: {
            text: "Ép `capacity = 0` để không endpoint nào tiếp nhận request.",
            whyWrong: "`capacity = 0` từ chối 100% lưu lượng.",
          },
          d: {
            text: "Chuyển từ HTTP/2 sang HTTP/1.0 để TCP socket đóng nhanh hơn.",
            whyWrong:
              "Đóng socket làm tăng chi phí bắt tay chứ không giới hạn chi phí tính toán.",
          },
        },
        explanation:
          "Token Bucket dựa trên chi phí (thường dùng bởi các GraphQL và cloud API) trừ số đơn vị `cost` khả biến tỷ lệ thuận với độ phức tạp truy vấn.",
      },
      "tb-q4": {
        conceptTag: "Rủi ro từ Burst",
        question:
          "Điều gì xảy ra nếu bạn đặt Token Bucket `capacity = 5,000` với `refillRate = 100/s` phía trước một service downstream mong manh vốn bị sập mỗi khi có >200 request đồng thời ập tới?",
        options: {
          a: {
            text: "Một client nhàn rỗi tích đủ 5,000 token rồi xả tất cả trong 50 ms, đánh sập service phía sau dù RPS trung bình vẫn thấp.",
          },
          b: {
            text: "Token Bucket tự động giãn đều 5,000 request theo nhịp 10 ms.",
            whyWrong:
              "Token Bucket cho phép burst qua ngay lập tức mà không làm mịn dòng ra; giãn nhịp đòi hỏi Leaky Bucket/shaping.",
          },
          c: {
            text: "Token hết hạn sau 1 mili-giây nên `capacity` bị bỏ qua.",
            whyWrong:
              "Token trong bucket tồn tại tới mức `capacity` cho tới khi được dùng.",
          },
          d: {
            text: "Gateway chuyển đổi các phản hồi HTTP 429 thành retry `202 Accepted`.",
            whyWrong:
              "Token Bucket không xếp hàng hay biến phản hồi từ chối thành job bất đồng bộ `202`.",
          },
        },
        explanation:
          "Token Bucket cho phép burst tức thời lên tới `capacity`; nếu downstream không chịu được cú sốc xả cạn bucket, hãy giảm `capacity` hoặc ghép thêm bộ điều nhịp Leaky Bucket.",
      },
      "tb-q5": {
        conceptTag: "Token Bucket vs. Fixed Window",
        question:
          "Vì sao Token Bucket tránh được đỉnh nhọn 2x tại ranh giới 'cuối phút + đầu phút' của Fixed Window?",
        options: {
          a: {
            text: "Tiêu token làm cạn trực tiếp bucket—không có mốc reset đồng hồ nhân tạo nào tự nhiên bơm đầy lại toàn bộ `limit` token tại thời điểm `t = 60.0s`.",
          },
          b: {
            text: "Token Bucket dùng cửa sổ 24 giờ thay vì cửa sổ 1 giây.",
            whyWrong:
              "Token Bucket dùng cơ chế nạp liên tục chứ không dùng các cửa sổ reset rời rạc.",
          },
          c: {
            text: "Token Bucket đánh rơi 50% đầu của mỗi payload request.",
            whyWrong:
              "Rate limiting chấp nhận hoặc từ chối trọn vẹn từng request.",
          },
          d: {
            text: "Token Bucket đòi hỏi đồng thuận đồng bộ giữa tất cả client.",
            whyWrong:
              "Client không tham gia đồng thuận của bộ giới hạn tốc độ.",
          },
        },
        explanation:
          "Vì token được nạp mượt mà theo `refillRatePerSec` thay vì đặt lại đầy bình tại các nhịp đồng hồ, một bucket đã cạn vẫn bị kìm chặt ngay sau đợt burst.",
      },
    },
    realWorldUseCases: [
      {
        system: "AWS API Gateway & Amazon EC2 Control Plane",
        scenario:
          "Sử dụng điều tiết Token Bucket (giới hạn `rate` + `burst`) theo từng tài khoản/route để các đợt triển khai Terraform/CI có tính burst đi qua nhanh mà không làm đói lưu lượng ổn định.",
        whyItFits:
          "Cho phép các kịch bản tự động hóa hạ tầng có tính burst hoàn thành nhanh chóng trong khi vẫn áp đặt tốc độ trung bình bền vững cho mỗi tài khoản.",
      },
      {
        system: "Shopify GraphQL Admin API (Calculated Query Cost)",
        scenario:
          "Gán cho mỗi truy vấn GraphQL một chi phí độ phức tạp được tính toán và trừ vào bucket 1,000 điểm nạp với tốc độ 50 điểm/giây.",
        whyItFits:
          "Ngăn một truy vấn lồng sâu đơn lẻ tiêu tốn công việc DB ngang với hàng trăm lượt tra cứu trường đơn giản.",
      },
    ],
    tradeOffs: {
      pros: [
        "Cho phép các đợt micro-burst tự nhiên của client đi qua với độ trễ xếp hàng cộng thêm bằng 0 khi còn tín dụng token.",
        "Bộ nhớ tối thiểu O(1) mỗi key (`tokens` + `lastRefillMs`) cùng hỗ trợ tự nhiên cho trọng số chi phí.",
      ],
      cons: [
        "Cho burst đi thẳng xuống tầng dưới—không làm mịn luồng đến lồi lõm thành dòng tốc độ hằng số.",
        "Đòi hỏi tinh chỉnh `capacity` cẩn thận để một đợt xả đầy bucket không làm quá tải pool worker phía sau.",
      ],
      useWhen:
        "Phục vụ các API tương tác người dùng, dashboard web/mobile hoặc các endpoint tính phí theo trọng số nơi những đợt burst ngắn là bình thường và đáng mong muốn.",
      avoidWhen:
        "Bảo vệ một hệ thống legacy mong manh phía sau vốn đòi hỏi tốc độ dòng ra được giữ nhịp đều tuyệt đối—hãy dùng Leaky Bucket / bộ điều nhịp có đệm.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `TokenBucketRateLimiter` khởi tạo đầy (`55` token), nạp liên tục khi có request đến (`120 token/giây`) và trừ `cost = 1` cho mỗi request.",
        "Node client `client-edge` phát sóng burst định kỳ xác định (`burstEveryMs: 900`, `burstDurationMs: 250`).",
      ],
      limitations: [
        "Không mô hình hóa chi phí token khả biến theo từng endpoint (`cost > 1`) hay chi phí đồng bộ Redis đa node.",
        "Không mô phỏng cơ chế auto-scaling phía dưới phản ứng lại các đợt burst của token bucket.",
      ],
      disclaimer:
        "Khả năng hấp thụ burst mô phỏng phản ánh đúng toán học Token Bucket xác định trên các đợt burst định kỳ tổng hợp; lưu lượng production thực tế thường có các đợt burst tương quan đuôi dài.",
    },
    references: {
      "ref-token-bucket-aws": {
        title: "Amazon API Gateway: Throttle API requests for better throughput",
        note: "Giải thích giới hạn burst (dung lượng bucket) so với giới hạn tốc độ ổn định trong API gateway được quản lý.",
      },
      "ref-shopify-cost-bucket": {
        title: "Shopify API Rate Limits (Leaky/Token Bucket Cost Model)",
        note: "Ví dụ thực tế về mô hình nạp bucket theo trọng số chi phí cho GraphQL và REST API.",
      },
    },
  },

  // =========================================================================
  // 59. Leaky Bucket
  // =========================================================================
  "t8-59-leaky-bucket": {
    title: "Leaky Bucket",
    subtitle:
      "Làm mịn lưu lượng burst với bộ đo mực nước giới hạn và tốc độ xả hằng số",
    summary:
      "Đối chiếu cơ chế đo tràn giới hạn của Leaky Bucket (`capacity: 35`, `drainRatePerSec: 120`) với dự trữ burst của Token Bucket, hiểu rõ cả hai biến thể kiểm soát lưu lượng (meter) và điều nhịp lưu lượng (queued egress).",
    learningObjectives: [
      "Giải thích phép ẩn dụ mực nước của Leaky Bucket (`waterLevel` tăng khi có request đến, rút đều theo `drainRatePerSec`, tràn sẽ từ chối khi `waterLevel + 1 > capacity`).",
      "Phân biệt Leaky Bucket dạng Meter (từ chối tràn ngay lập tức) với Leaky Bucket dạng Queue Shaper (đệm các đợt burst và phát ra theo khoảng thời gian cố định).",
      "So sánh Token Bucket (`capacity: 55`) với Leaky Bucket (`capacity: 35`) dưới lưu lượng burst trong topology DES.",
    ],
    theorySections: {
      "lb-water-level-vs-token": {
        heading: "Leaky Bucket dạng Meter vs. Bộ điều nhịp (Traffic Shaper)",
        summary:
          "Leaky Bucket mô phỏng một chiếc xô có lỗ nhỏ cố định ở đáy: dòng chảy vào đột biến làm đầy xô, dòng nhỏ giọt đều đặn rút nước đi, và lượng nước vượt quá sẽ tràn ra ngoài.",
        body: "Tài liệu kỹ thuật dùng thuật ngữ **Leaky Bucket** theo hai dạng rất gần nhau. Ở dạng **Leaky Bucket như một Hàng đợi (Traffic Shaping)**—kinh điển trong mạng viễn thông ATM và NGINX `limit_req` không có `nodelay`—request đến đi vào một hàng đợi FIFO có giới hạn kích thước `capacity` rồi rò rỉ ra ngoài theo nhịp hằng số tuyệt đối `1 / drainRatePerSec`, làm phẳng hoàn toàn các đợt burst trước khi chạm tới `core-api` với đánh đổi là độ trễ xếp hàng. Ở dạng **Leaky Bucket như một Bộ đo / Policing** (GCRA / bộ đo mực nước, dùng trong engine DES này và Stripe/NGINX `burst nodelay`), `waterLevel` tăng lên khi tiếp nhận request và rút liên tục theo `elapsedMs * drainRatePerSec / 1000`, chuyển tiếp ngay lập tức khi `waterLevel <= capacity` và từ chối phần tràn.",
        keyPoints: [
          "Leaky Bucket điều nhịp theo hàng đợi áp đặt khoảng cách đồng đều tuyệt đối xuống tầng dưới, đánh đổi độ trễ đệm thêm để đổi lấy 0 burst phía sau.",
          "Bộ đo mực nước (GCRA) đẳng cấu về mặt toán học với Token Bucket trong đó `waterLevel = capacity - tokens`, áp đặt đường bao burst giống hệt nhau.",
          "Với `capacity: 35` chặt hơn mức `55` của Token Bucket, `leaky_bucket` tràn sớm hơn trong các đỉnh nhọn gắt để bảo vệ `core-api` khỏi tăng vọt hàng đợi bất ngờ.",
        ],
      },
      "lb-choosing-token-vs-leaky": {
        heading: "Chọn giữa Token Bucket và Leaky Bucket",
        summary:
          "Dùng Token Bucket khi client kỳ vọng hoàn tất burst nhanh; dùng Leaky Bucket shaping khi các dịch vụ phía sau mong manh cần nhịp độ ổn định.",
        body: "Giả sử microservice của bạn gửi thông báo webhook tới một API ngân hàng bên thứ ba vốn bị sập nếu nhận quá 120 req/s trong bất kỳ khoảng con 100 ms nào. Cho một đợt burst tức thời 55 request từ Token Bucket đi qua sẽ kích hoạt ngay cơ chế chặn micro-burst nghiêm ngặt của đối tác. Thay vào đó, đặt một Leaky Bucket shaper (hoặc worker queue điều nhịp) phía trước đối tác sẽ đệm các đỉnh nhọn tạm thời bên trong `capacity` và phát lời gọi đều đặn ở mức 120 req/s. Ngược lại, với các endpoint GraphQL/REST tương tác người dùng nơi việc làm trễ request xếp hàng gây hại cho UX, bộ đo fail-fast với Token Bucket hoặc water-level metering giúp p95 latency giữ ở mức thấp.",
        keyPoints: [
          "Tốc độ xả hằng số ngăn cú sốc burst ở tầng dưới—lý tưởng cho bộ điều phối webhook, relay email và các API bên thứ ba có trần TPS cứng.",
          "Nếu tốc độ đến duy trì liên tục cao hơn `drainRatePerSec`, bất kỳ bucket dung lượng hữu hạn nào cuối cùng cũng đầy và từ chối lưu lượng dư.",
          "Giữ tải đầu vào <= 100 RPS trong preset burst này đảm bảo `waterLevel` rút xuống dưới `capacity: 35` trong khoảng lặng giữa các burst, giữ p95 <= 70 ms và error rate <= 6%.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Dòng ra được làm mịn",
    },
    guidedSteps: {
      "lkb-step-1": {
        title: "Quan sát tràn dung lượng chặt ở 160 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 160 RPS (`base: 104`, `burst: 232` mỗi 900 ms) với `leaky_bucket` (`capacity: 35`, `drainRatePerSec: 120`).",
        recommendedAction:
          "Để hơn 30 request hoàn tất và quan sát các lượt từ chối `rate_limited` khi `waterLevel` vượt quá `35`.",
        observationPrompt:
          "Vì RPS đầu vào trung bình (tham số gốc 160) đẩy các đợt burst lên 232 RPS và khoảng hồi phục giữa các burst hẹp, `waterLevel` nhanh chóng chạm trần `35` và từ chối lưu lượng dư.",
      },
      "lkb-step-2": {
        title: "So sánh Leaky Bucket (`35`) vs. Token Bucket (`55`) ở 160 RPS",
        instruction:
          "Chuyển tạm sang `token_bucket` ở 160 RPS, reset số liệu và so sánh tỷ lệ từ chối sớm với `leaky_bucket`.",
        recommendedAction:
          "Quan sát tác động của dự trữ bucket nhỏ hơn (`35` so với `55`), sau đó chuyển lại về `leaky_bucket`.",
        observationPrompt:
          "Dung lượng bucket nhỏ hơn sẽ tràn sớm hơn trong các đỉnh gắt, áp đặt lớp bảo vệ khung thời gian ngắn chặt chẽ hơn cho `core-api`.",
      },
      "lkb-step-3": {
        title: "Ổn định lưu lượng Burst ở 100 RPS",
        instruction:
          "Khi `leaky_bucket` đang bật, hạ RPS xuống 100 RPS (hoặc 80 RPS), reset số liệu và để hơn 30 request hoàn tất.",
        recommendedAction:
          "Chọn mức thiết lập sẵn 100 RPS, nhấn Reset và xác minh p95 <= 70 ms cùng Error Rate <= 6%.",
        observationPrompt:
          "Ở 100 RPS (burst ~145 RPS), `waterLevel` hấp thụ đỉnh nhất thời nằm gọn dưới `35` và rút êm giữa các đợt burst.",
      },
    },
    experiments: {
      "lkb-exp-sustained-overflow": {
        title: "Dòng vào kéo dài vượt quá tốc độ xả (200 RPS)",
        hypothesis:
          "Ở 200 RPS (`200 > 120 drainRatePerSec`), `waterLevel` dâng lên 80 đơn vị/giây và chạm `capacity: 35` trong vòng ~440 ms, từ chối ~40% dòng vào ổn định sau đó.",
        controlsToAdjust: ["RPS -> 200", "Strategy -> leaky_bucket"],
        expectedObservation:
          "Sau nửa giây đầu lấp đầy bộ đệm nước 35 đơn vị, error rate leo đều về ~40% trong khi p95 của `core-api` vẫn <= 40 ms.",
        takeaway:
          "Leaky Bucket làm mịn các đợt burst xoay quanh giá trị trung bình thấp hơn `drainRate`, chứ không thể gánh quá tải kéo dài vượt trên `drainRate`.",
      },
      "lkb-exp-headroom-drain": {
        title: "Dư địa xả giữa các Burst ở 100 RPS vs. 160 RPS",
        hypothesis:
          "Giảm RPS từ 160 xuống 100 giúp tăng biên độ xả nhàn rỗi trong pha nền 650 ms, giữ `waterLevel` gần về 0 trước khi mỗi đợt burst kế tiếp ập tới.",
        controlsToAdjust: ["So sánh RPS -> 160 vs. 100", "Strategy -> leaky_bucket"],
        expectedObservation:
          "Ở 100 RPS, error rate tụt từ >25% xuống ~0% trong khi vẫn duy trì p95 latency chặt chẽ dưới 70 ms.",
        takeaway:
          "Dự phòng `drainRate` cao hơn thoải mái so với RPS trung bình dài hạn để bucket kịp xả về gần cạn trước đợt burst tiếp theo.",
      },
    },
    challenge: {
      title: "Giữ dòng ra Leaky Bucket ổn định dưới tải Burst",
      prompt:
        "Giữ `leaky_bucket` được chọn và điều chỉnh RPS đầu vào sao cho ít nhất 30 request hoàn tất với p95 latency của `core-api` <= 70 ms và tỷ lệ lỗi <= 6%.",
      hints: [
        "Đảm bảo Rate Limit Strategy đặt ở `leaky_bucket` (`capacity: 35`, `drainRatePerSec: 120`).",
        "Hạ RPS từ 160 xuống 100 hoặc 80 rồi nhấn Reset để `waterLevel` xả sạch giữa các đợt burst.",
      ],
      successMessage:
        "Dòng ra đã ổn định! Leaky Bucket đã hấp thụ các đỉnh nhất thời trong dung lượng 35 đơn vị và giữ p95 của `core-api` <= 70 ms.",
    },
    nodeExplanations: {
      "rl-gateway": {
        label: "Leaky Bucket Gateway",
        role: "Áp đặt trần mực nước `35` đơn vị rút ở tốc độ `120 req/s`, từ chối request đến ngay khi `waterLevel + 1 > 35`.",
        healthyBehavior:
          "Hấp thụ các đỉnh ngắn trong dự trữ 35 đơn vị và từ chối ngay phần quá tải kéo dài để `core-api` không bị nghẽn.",
        failureMode:
          "Ở biến thể điều nhịp theo hàng đợi (không phải cho qua có đo đếm), việc lấp đầy một hàng đợi bucket lớn sẽ thổi phồng tail latency cho mọi người gọi đang xếp hàng.",
        tuningTip:
          "Giữ `capacity` của bucket đủ nhỏ sao cho thời gian xả xấu nhất (`capacity / drainRatePerSec`, ở đây ~290 ms) nằm gọn trong timeout của người gọi.",
      },
      "core-api": {
        label: "Origin được bảo vệ",
        role: "Database/service backend (`8` slot, độ trễ `~14 ms`) được che chắn khỏi dòng vào lồi lõm bởi `rl-gateway`.",
        healthyBehavior:
          "Duy trì p95 latency dưới 70 ms ngay cả khi `client-edge` bắn các đợt burst định kỳ 145–232 RPS.",
        failureMode:
          "Chỉ gặp bão hòa hàng đợi nếu `drainRatePerSec` được cấu hình cao hơn thông lượng bền vững của `core-api`.",
        tuningTip:
          "Khớp `drainRatePerSec` với năng lực ổn định an toàn của thành phần phụ thuộc chậm nhất phía sau.",
      },
    },
    quiz: {
      "lkb-q1": {
        conceptTag: "Shaper vs. Meter",
        question:
          "Điều gì phân biệt **Leaky Bucket Queue (Shaper)** với **Token Bucket** khi một đợt burst đột ngột 30 request ập vào cùng lúc lúc bộ giới hạn đang rảnh?",
        options: {
          a: {
            text: "Leaky Bucket Queue đệm 30 request đó và phát xuống tầng dưới theo nhịp đều `1 / drainRate`, trong khi Token Bucket chuyển tiếp ngay cả 30 request nếu trong bucket đang có sẵn 30 token.",
          },
          b: {
            text: "Leaky Bucket Queue nhân đôi tốc độ đến trước khi chuyển xuống tầng dưới.",
            whyWrong:
              "Leaky Bucket chặn trần dòng ra ở `drainRate`, không bao giờ nhân đôi nó.",
          },
          c: {
            text: "Token Bucket luôn từ chối 30 request đầu tiên cho tới khi một cron job chạy.",
            whyWrong:
              "Token Bucket khởi tạo đầy (hoặc nạp lười) và tiếp nhận ngay khi `tokens >= cost`.",
          },
          d: {
            text: "Leaky Bucket Queue loại bỏ header TCP để nén gói tin.",
            whyWrong:
              "Bộ điều nhịp điều chỉnh thời điểm phát request chứ không nén header.",
          },
        },
        explanation:
          "Leaky Bucket dựa trên hàng đợi biến các mẫu đến lồi lõm thành một dòng đều đặn theo khoảng cố định xuống tầng dưới, đánh đổi độ trễ xếp hàng để triệt tiêu burst.",
      },
      "lkb-q2": {
        conceptTag: "NGINX limit_req",
        question:
          "Trong NGINX `limit_req`, vì sao việc thêm cờ `nodelay` lại làm một vùng leaky-bucket hành xử như bộ đo mực nước (`GCRA`) thay vì làm trễ các đợt burst trong hàng đợi điều nhịp?",
        options: {
          a: {
            text: "Với `nodelay`, các request nằm trong dung lượng `burst` được chuyển tiếp ngay lập tức trong khi vẫn cộng tăng mực nước, và phần vượt quá `burst` trả về `429/503` ngay.",
          },
          b: {
            text: "`nodelay` vô hiệu hóa hoàn toàn cơ chế giới hạn tốc độ.",
            whyWrong:
              "Trần tốc độ và burst vẫn được thực thi nghiêm ngặt; chỉ bước ngủ nhân tạo để giãn nhịp được bỏ qua.",
          },
          c: {
            text: "`nodelay` đẩy việc giới hạn tốc độ từ server sang trình duyệt của người dùng.",
            whyWrong:
              "NGINX vẫn theo dõi và áp đặt trạng thái leaky-bucket trong các vùng bộ nhớ dùng chung.",
          },
          d: {
            text: "`nodelay` tăng dung lượng bucket lên vô hạn.",
            whyWrong:
              "Dung lượng `burst` vẫn hữu hạn và từ chối phần tràn.",
          },
        },
        explanation:
          "Không có `nodelay`, NGINX cho ngủ/giãn nhịp các request vượt ngưỡng tới mức `burst`; có `nodelay`, nó đo đếm phần burst cho phép ngay lập tức mà không cộng thêm tail latency nhân tạo.",
      },
      "lkb-q3": {
        conceptTag: "Toán học tràn bucket",
        question:
          "Một bộ đo Leaky Bucket (`capacity = 35`, `drainRatePerSec = 120`) bắt đầu ở trạng thái rỗng (`waterLevel = 0`). Sau `500 ms` dòng vào liên tục `200 req/s`, `waterLevel` xấp xỉ bằng bao nhiêu?",
        options: {
          a: {
            text: "Đầy ở mức `35`—vì tốc độ dâng ròng là `200 - 120 = 80/s`, lấp đầy `35` đơn vị trong `~438 ms`, và các request đến sau đó bị từ chối.",
          },
          b: {
            text: "`100`, vì `capacity` tự động mở rộng trong lúc burst.",
            whyWrong:
              "Dung lượng cố định chặn `waterLevel` ở `35` và từ chối phần tràn.",
          },
          c: {
            text: "`0`, vì `120` lớn hơn `35`.",
            whyWrong:
              "Dòng vào (`200/s`) vượt dòng xả (`120/s`), nên nước tích tụ tăng lên.",
          },
          d: {
            text: "`-25`, vì bucket xả xuống dưới mức 0.",
            whyWrong: "`waterLevel` bị kẹp ở mức tối thiểu là `0`.",
          },
        },
        explanation:
          "Lượng tích tụ ròng là `(200 - 120) * 0.5 = 40`, làm bão hòa bucket `35` đơn vị ở khoảng `438 ms` và xả bỏ ~5 request dư.",
      },
      "lkb-q4": {
        conceptTag: "Tương tác với Timeout",
        question:
          "Nếu bạn triển khai một Leaky Bucket shaper **dựa trên hàng đợi** xả ở `50 req/s` với `capacity = 200` phía trước một service có client timeout `1,000 ms`, lỗi ẩn nào xảy ra khi hàng đợi đầy?",
        options: {
          a: {
            text: "Một request vào ở vị trí hàng đợi thứ 200 phải chờ `200 / 50 = 4,000 ms`—lâu gấp 4 lần client timeout `1,000 ms`—lãng phí công sức xử lý các request đã bị hủy bỏ.",
          },
          b: {
            text: "Client tự động kéo dài HTTP timeout của chúng cho khớp với dung lượng bucket.",
            whyWrong:
              "Client tự ngắt kết nối khi hết timeout của riêng nó bất kể độ sâu hàng đợi server.",
          },
          c: {
            text: "Tốc độ xả tự động tăng lên `200 req/s` khi client bị timeout.",
            whyWrong:
              "Một leaky bucket tốc độ hằng số xả theo `drainRate` cố định và không biết request trong hàng đợi đã timeout hay chưa nếu không kiểm tra.",
          },
          d: {
            text: "TCP đảm bảo các HTTP request đang xếp hàng không bao giờ hết hạn.",
            whyWrong:
              "Deadline HTTP ở tầng ứng dụng vẫn hết hạn và hủy bỏ bình thường.",
          },
        },
        explanation:
          "Luôn chặn `capacity / drainRatePerSec` nằm thấp hơn hẳn deadline của request phía client, hoặc dùng bộ đo fail-fast (`nodelay`) để phần tràn bị từ chối ngay.",
      },
      "lkb-q5": {
        conceptTag: "Mức độ phù hợp tình huống",
        question:
          "Workload nào là lựa chọn **phù hợp nhất** cho một Leaky Bucket queue shaper điều nhịp?",
        options: {
          a: {
            text: "Một worker gửi webhook/SMS đầu ra gọi tới API đối tác vốn áp đặt nghiêm ngặt `<= 100 req/sec` với khả năng chịu burst bằng 0.",
          },
          b: {
            text: "Một ô tìm kiếm autocomplete tương tác nơi mỗi 50 ms độ trễ hàng đợi cộng thêm đều làm tệ đi cảm giác gõ của người dùng.",
            whyWrong:
              "Autocomplete cần 0 độ trễ điều nhịp nhân tạo; hãy dùng Token Bucket fail-fast hoặc debouncing.",
          },
          c: {
            text: "Phân phối ảnh tĩnh được phục vụ trực tiếp từ bộ nhớ cache tại edge của CDN.",
            whyWrong:
              "Hit tĩnh từ CDN rất rẻ và không cần điều nhịp dòng ra nhân tạo.",
          },
          d: {
            text: "Một lệnh ping health-check nội bộ chạy mỗi 30 giây một lần.",
            whyWrong:
              "Một lượt thăm dò đơn lẻ mỗi 30 giây không bao giờ tạo ra burst.",
          },
        },
        explanation:
          "Việc điều phối đầu ra tới các API bên thứ ba nhạy cảm với tốc độ hưởng lợi rất lớn từ điều nhịp Leaky Bucket để các đợt tăng vọt job nội bộ không bao giờ khiến đối tác khóa truy cập.",
      },
    },
    realWorldUseCases: [
      {
        system: "Module `limit_req` của NGINX",
        scenario:
          "Điều chỉnh hình dạng các đợt burst đến trước các app worker phía sau bằng vùng leaky bucket có cấu hình `rate=r/s` và `burst=N`.",
        whyItFits:
          "Bảo vệ các pool app đơn luồng hoặc giới hạn worker (như Ruby/Python Gunicorn worker) khỏi tình trạng cạn kiệt thread do micro-burst.",
      },
      {
        system: "Bộ điều phối Webhook / Notification đầu ra (Client Twilio / SendGrid)",
        scenario:
          "Các batch job nội bộ đẩy cùng lúc 50,000 thông báo vào hàng đợi, và một Leaky Bucket shaper rút lời gọi ra đúng theo TPS hợp đồng với nhà cung cấp.",
        whyItFits:
          "Làm phẳng các đỉnh burst nội bộ thành một dòng tuân thủ hợp đồng mà không kích hoạt phạt 429 từ đối tác.",
      },
    ],
    tradeOffs: {
      pros: [
        "Biến thể điều nhịp theo hàng đợi tạo ra tốc độ dòng ra mượt mà, dự đoán được để che chắn các dịch vụ mong manh phía sau khỏi micro-burst.",
        "Bộ đo mực nước (GCRA) dùng trạng thái tối thiểu (`waterLevel` + `lastDrainMs`) và áp đặt trần burst ngắn hạn nghiêm ngặt.",
      ],
      cons: [
        "Điều nhịp theo hàng đợi cộng thêm độ trễ đệm trong lúc burst (`queueDepth / drainRate`) và dễ gây client timeout nếu `capacity` đặt quá lớn.",
        "Ngưỡng từ chối burst chặt hơn (`capacity: 35`) có thể trả về 429 cho các đợt burst hợp lệ của người dùng sớm hơn một Token Bucket rộng rãi.",
      ],
      useWhen:
        "Các service phía sau hoặc API bên thứ ba đòi hỏi nhịp request đều đặn không burst hoặc cần kiềm chế micro-burst chặt chẽ.",
      avoidWhen:
        "Các endpoint tương tác độ trễ thấp cần các đợt burst hoàn tất ngay lập tức mà không bị làm trễ nhân tạo.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `LeakyBucketRateLimiter` mô hình hóa bộ đo mực nước (GCRA meter: `capacity: 35`, `drainRatePerSec: 120`), từ chối ngay khi `waterLevel + 1 > 35`.",
        "Giả định `drainRatePerSec` là hằng số độc lập với biến động độ trễ ở tầng dưới.",
      ],
      limitations: [
        "Không cộng thêm độ trễ ngủ của bộ đếm nhịp đầu ra bên trong `rl-gateway` (các gói được chấp nhận trong `waterLevel <= 35` đi tiếp ngay với độ trễ gateway 4 ms).",
        "Không mô hình hóa hàng đợi ưu tiên đa tầng bên trong bộ đệm leaky bucket.",
      ],
      disclaimer:
        "Mô hình DES phục vụ học tập cài đặt dạng đo mực nước (policing) của Leaky Bucket; các hệ thống triển khai điều nhịp theo hàng đợi còn phát sinh thêm độ trễ `depth / drainRate`.",
    },
    references: {
      "ref-nginx-limit-req": {
        title: "NGINX Rate Limiting (`ngx_http_limit_req_module`)",
        note: "Bài giải thích kinh điển về xếp hàng leaky bucket, `burst` và ngữ nghĩa đo đếm `nodelay`.",
      },
      "ref-gcra-brandur": {
        title: "Rate Limiting, Cells, and GCRA (Generic Cell Rate Algorithm)",
        note: "Chứng minh sự tương đương toán học giữa bộ đo leaky bucket mực nước và token bucket.",
      },
    },
  },

  // =========================================================================
  // 60. Circuit Breaker
  // =========================================================================
  "t8-60-circuit-breaker": {
    title: "Circuit Breaker (Cầu dao ngắt mạch)",
    subtitle:
      "Fail-fast qua các trạng thái Closed, Open và Half-Open để chặn đứng sự cố dây chuyền",
    summary:
      "Ngăn một nhà cung cấp thanh toán chậm và hay lỗi làm nghẽn toàn bộ thread của service gọi lên bằng cách bật Circuit Breaker ba trạng thái xác định (`Closed` -> `Open` -> `Half-Open`) trong topology DES trực tiếp.",
    learningObjectives: [
      "Truy vết từng chuyển trạng thái của máy trạng thái Circuit Breaker: `Closed` (giám sát lỗi), `Open` (từ chối fail-fast `circuit_open`) và `Half-Open` (thăm dò hồi phục có giới hạn).",
      "Giải thích vì sao fail-fast trong ~11 ms cứu được thread/connection pool của `caller-svc` so với việc chờ 180–1,600 ms cho các timeout treo ở tầng dưới.",
      "Chứng minh hiện tượng ngắt mạch (trip) khi tầng dưới lỗi và hồi phục sạch về `Closed` ngay khi `payment-ext` khỏe lại.",
    ],
    theorySections: {
      "cb-state-machine": {
        heading: "Máy trạng thái ba pha: Closed, Open và Half-Open",
        summary:
          "Circuit Breaker giám sát lỗi tầng dưới ở `Closed`, ngắt sang `Open` để fail-fast khi lỗi vượt ngưỡng và thử nghiệm hồi phục ở `Half-Open`.",
        body: "Giống như cầu dao điện bảo vệ đường dây trong nhà khỏi đoản mạch, một Circuit Breaker phần mềm bọc các lời gọi từ `caller-svc` tới `payment-ext` trong một máy trạng thái xác định:\n1. **Closed (Vận hành bình thường):** Request đi xuyên qua tới `payment-ext`. Số lỗi liên tiếp (hoặc tỷ lệ lỗi trên cửa sổ trượt) được đếm lại. Trong preset này, `failureThreshold = 5` lỗi liên tiếp sẽ ngắt mạch.\n2. **Open (Bảo vệ Fail-Fast):** Khi đang Open (`openDurationMs = 600` ở đây), `caller-svc` từ chối ngay mọi lời gọi đi vào dưới dạng `circuit_open` mà không chạm tới `payment-ext`. Thay vì giữ chặt 12 slot của caller suốt 180+ ms chờ timeout, lời gọi trả về phản hồi dự phòng trong ~11 ms và cho `payment-ext` khoảng thở để hồi phục.\n3. **Half-Open (Thăm dò hồi phục có kiểm soát):** Khi `openDurationMs` hết hạn, request thăm dò kế tiếp chuyển breaker sang `Half-Open` để thử `payment-ext`. Nếu đạt `halfOpenSuccessThreshold` (`2` lần thành công liên tiếp ở đây), breaker reset về `Closed`; nếu bất kỳ lượt thăm dò nào lỗi, nó lập tức ngắt ngược lại `Open` thêm một chu kỳ chờ.",
        keyPoints: [
          "**Closed -> Open:** Kích hoạt khi số lỗi liên tiếp chạm `failureThreshold` (5 trong preset này).",
          "**Open -> Half-Open:** Tự động kích hoạt ở request đầu tiên đến sau khi `openDurationMs` (600 ms) trôi qua.",
          "**Half-Open -> Closed / Open:** `2` lượt thăm dò thành công liên tiếp khôi phục `Closed`; `1` lượt thăm dò thất bại mở lại mạch ngay lập tức.",
        ],
      },
      "cb-cascading-failure-prevention": {
        heading: "Vì sao Timeout bị treo gây sụp đổ dây chuyền khi thiếu Breaker",
        summary:
          "Lỗi chậm nguy hiểm hơn lỗi sập nhanh rất nhiều: các lời gọi treo ở tầng dưới làm cạn kiệt thread pool tầng trên và đóng băng cả những endpoint không liên quan.",
        body: "Khi `payment-ext` suy giảm (`meanMs: 180` và `failureProbability: 0.85`), mỗi lời gọi không có circuit breaker sẽ chiếm một slot concurrency của `caller-svc` (`12`) và của `payment-ext` (`4`) trong gần 200 ms—chỉ để rồi thất bại tới 85% số lần. Ở 90 RPS, năng lực `4 slot / 0.18s ≈ 22 RPS` bão hòa tức thì, hàng đợi đầy ứ và độ trễ đầu-cuối bùng nổ. Bật Circuit Breaker sẽ ngắt sang `Open` sau 5 lỗi, cắt giảm mạnh thời gian chiếm dụng vô ích ở tầng trên và cho phép `caller-svc` trả kết quả suy giảm êm dịu (giá cache, xếp hàng checkout hoặc UI nhắc thử lại thân thiện) trong ~11 ms thay vì bị timeout.",
        keyPoints: [
          "Circuit breaker bảo vệ *cả hai* phía: bên gọi tránh cạn kiệt thread, và bên lỗi phía sau tránh bị retry/lưu lượng dội bom liên tục trong lúc hồi phục.",
          "Ở chế độ Half-Open, chỉ một số lượng giới hạn lời gọi thăm dò được phép đi qua để tránh hiệu ứng bầy đàn đánh sập một dịch vụ vừa mới khởi động lại.",
          "Luôn ghép Circuit Breaker với logic fallback tường minh—đừng bao giờ ngắt mạch sang Open nếu bên gọi không xử lý được phản hồi từ chối nhanh.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Trạng thái Breaker (Closed/Open/Half-Open)",
    },
    guidedSteps: {
      "cb-step-1": {
        title: "Quan sát suy giảm chậm ở tầng dưới khi không có Breaker",
        instruction:
          "Khởi chạy mô phỏng ở 90 RPS với `Downstream Failure` ON và `Circuit Breaker` OFF (`Caller (No Breaker)`).",
        recommendedAction:
          "Để hơn 25 request chạy và quan sát bão hòa hàng đợi của `payment-ext` cùng độ trễ cao (~180+ ms).",
        observationPrompt:
          "Lưu ý rằng `caller-svc` tiếp tục giội request vào `payment-ext` đang lỗi (`85%` error rate), làm đầy hàng đợi và giam chân các request gọi lên suốt hàng trăm mili-giây.",
      },
      "cb-step-2": {
        title: "Bật Circuit Breaker và theo dõi Closed -> Open -> Half-Open",
        instruction:
          "Bật `Circuit Breaker` ON trong khi `Downstream Failure` vẫn ON, sau đó reset số liệu và quan sát trạng thái breaker cùng nhật ký sự kiện.",
        recommendedAction:
          "Bật Circuit Breaker, nhấn Reset và để hơn 25 request hoàn tất.",
        observationPrompt:
          "Sau 5 lỗi (`Closed -> Open`), các lời gọi fail-fast dưới dạng `circuit_open` chỉ trong ~11 ms. Mỗi `600 ms`, breaker chuyển sang `Half-Open` để thăm dò `payment-ext`—và mở lại mạch nếu thăm dò thất bại!",
      },
      "cb-step-3": {
        title: "Làm lành tầng dưới và quan sát hồi phục Half-Open -> Closed",
        instruction:
          "Tắt `Downstream Failure` OFF sau khi breaker đã ngắt mạch ít nhất một lần, và quan sát chu kỳ Half-Open kế tiếp.",
        recommendedAction:
          "Tắt Downstream Failure OFF và quan sát hai lượt thăm dò khỏe mạnh liên tiếp (`halfOpenSuccessThreshold: 2`) đưa mạch về trạng thái `Closed`.",
        observationPrompt:
          "Hai phản hồi thăm dò sạch sẽ chuyển `Half-Open -> Closed`, tự động khôi phục độ trễ checkout đầu-cuối bình thường ~27 ms.",
      },
    },
    experiments: {
      "cb-exp-fail-fast-latency": {
        title: "Tác động độ trễ của Fail-Fast vs. Tầng dưới bị treo",
        hypothesis:
          "Bật Circuit Breaker trong một sự cố tầng dưới lỗi 85%, độ trễ 180 ms sẽ kéo giảm mạnh p95 latency phía caller trong khi làm tăng số lượt từ chối `circuit_open`.",
        controlsToAdjust: [
          "Downstream Failure -> ON",
          "So sánh Circuit Breaker -> OFF vs. ON",
        ],
        expectedObservation:
          "Khi Breaker OFF, request phải chờ trong hàng đợi 4 slot đã bão hòa của `payment-ext` suốt 250–600+ ms trước khi lỗi; khi Breaker ON, các giai đoạn Open từ chối ngay trong ~11 ms.",
        takeaway:
          "Fail-fast giải phóng ngay các thread của bên gọi và chặn trần thời gian chờ xấu nhất trong lúc tầng dưới gặp sự cố.",
      },
      "cb-exp-recovery-cycle": {
        title: "Thăm dò hồi phục qua trạng thái Half-Open",
        hypothesis:
          "Tắt `Downstream Failure` OFF sau khi đã ngắt mạch cho phép lần hết hạn timer `openDurationMs` (600 ms) tiếp theo chuyển tiếp `Open -> Half-Open -> Closed` trong vòng 2 lượt thăm dò thành công.",
        controlsToAdjust: [
          "Kích hoạt ngắt breaker với Downstream Failure -> ON",
          "Chuyển Downstream Failure -> OFF và theo dõi các sự kiện",
        ],
        expectedObservation:
          "Domain event phát ra `CIRCUIT_BREAKER_STATE_CHANGED` (`open -> half_open`, rồi `half_open -> closed`), và error rate tụt về 0%.",
        takeaway:
          "Cơ chế thăm dò Half-Open tự động loại bỏ nhu cầu can thiệp thủ công của trực vận hành đối với các sự cố chập chờn tạm thời của dịch vụ phụ thuộc.",
      },
    },
    challenge: {
      title: "Bảo vệ Caller bằng Circuit Breaker đang hoạt động",
      prompt:
        "Bật Circuit Breaker trên `caller-svc` trong khi lỗi tầng dưới xảy ra sao cho breaker ngắt sang Open ít nhất một lần (`trips >= 1`) qua hơn 25 request hoàn tất.",
      hints: [
        "Giữ `Downstream Failure` bật lúc đầu để 5 lỗi liên tiếp kích hoạt chuyển đổi `Closed -> Open`.",
        "Bật `Circuit Breaker` ON, nhấn Reset nếu cần và để ít nhất 25 request hoàn tất.",
      ],
      successMessage:
        "Circuit Breaker đã ngắt mạch và bảo vệ `caller-svc`! Phản hồi từ chối nhanh Open đã chặn đứng tình trạng dồn ứ hàng đợi dây chuyền.",
    },
    nodeExplanations: {
      "caller-svc": {
        label: "Checkout Caller + Circuit Breaker",
        role: "Điều phối lời gọi tới `payment-ext` thông qua breaker `Closed / Open / Half-Open` (`failureThreshold: 5`, `openDurationMs: 600`, `halfOpenSuccessThreshold: 2`).",
        healthyBehavior:
          "Cho lưu lượng đi qua sạch sẽ ở trạng thái `Closed`, ngắt `Open` sau 5 lỗi liên tiếp để fail-fast (~11 ms) và thăm dò `Half-Open` mỗi 600 ms.",
        failureMode:
          "Khi tắt breaker, các slot của caller (`12`) bị dồn ứ vì chờ các lỗi chậm của `payment-ext`, lan truyền đỉnh độ trễ ngược lên tầng trên.",
        tuningTip:
          "Bỏ qua lỗi validation `4xx` của client khỏi bộ đếm lỗi của breaker—chỉ ngắt mạch với lỗi `5xx`, từ chối kết nối và timeout tầng dưới.",
      },
      "payment-ext": {
        label: "Nhà cung cấp thanh toán bên ngoài",
        role: "Thành phần phụ thuộc bên thứ ba được mô phỏng (`4` slot) chuyển từ khỏe mạnh (`16 ms`, `0%` lỗi) sang suy giảm (`180 ms`, `85%` lỗi) khi bật fault injection.",
        healthyBehavior:
          "Xử lý xác thực thanh toán trong ~16 ms với 0 lỗi, giữ breaker của `caller-svc` ở trạng thái `Closed`.",
        failureMode:
          "Độ trễ cao (`180 ms`) + `85%` lỗi làm bão hòa nhanh chóng 4 slot của nó; các đợt retry không có breaker liên tiếp càng làm chậm quá trình hồi phục.",
        tuningTip:
          "Thiết lập HTTP/RPC timeout ngắn cho từng lời gọi *nằm dưới* circuit breaker để các socket bị treo nhanh chóng chuyển thành lỗi timeout đếm được.",
      },
    },
    quiz: {
      "cb-q1": {
        conceptTag: "Chuyển đổi trạng thái",
        question:
          "Trong Circuit Breaker ba trạng thái (`Closed`, `Open`, `Half-Open`), điều gì xảy ra ngay sau khi `openDurationMs` hết hạn và request kế tiếp đi tới?",
        options: {
          a: {
            text: "Breaker chuyển `Open -> Half-Open` và cho phép một số lượng giới hạn lời gọi thăm dò; đạt `halfOpenSuccessThreshold` lần thành công sẽ đưa nó về `Closed`, còn một lượt thăm dò thất bại sẽ ngắt lại về `Open`.",
          },
          b: {
            text: "Breaker nhảy thẳng `Open -> Closed` và mở toang cho 100% lưu lượng đi qua ngay lập tức.",
            whyWrong:
              "Bỏ qua `Half-Open` có nguy cơ dội toàn bộ lưu lượng làm sập lại một dịch vụ vừa mới hồi phục.",
          },
          c: {
            text: "Breaker giữ nguyên `Open` vĩnh viễn cho tới khi kỹ sư khởi động lại tiến trình.",
            whyWrong:
              "Thời gian chờ hồi phục tự động + thăm dò `Half-Open` cho phép tự chữa lành.",
          },
          d: {
            text: "Breaker tắt cơ chế health check trên load balancer của bên gọi.",
            whyWrong:
              "Circuit breaker kiểm soát các lời gọi phụ thuộc đi ra chứ không tắt health probe đầu vào.",
          },
        },
        explanation:
          "`Half-Open` đóng vai trò cổng canary thận trọng: chỉ khi các request thăm dò chứng minh tầng dưới đã khỏe lại thì mạch mới đóng hoàn toàn.",
      },
      "cb-q2": {
        conceptTag: "Phân loại lỗi",
        question:
          "Một người dùng nhập sai mã CVV thẻ tín dụng (`400 Bad Request` / `422 Unprocessable Entity`) 10 lần liên tiếp. Circuit Breaker có nên tính các phản hồi `4xx` đó để ngắt sang `Open` không?",
        options: {
          a: {
            text: "Không—lỗi dữ liệu client `4xx` chứng tỏ nhà cung cấp thanh toán vẫn khỏe và truy cập được; ngắt `Open` sẽ từ chối luôn các giao dịch hợp lệ của toàn bộ người dùng khác.",
          },
          b: {
            text: "Có—mọi status code khác `200` đều phải ngắt breaker ngay lập tức.",
            whyWrong:
              "Coi các từ chối nghiệp vụ bình thường (`400`/`404`/`422`) là lỗi hạ tầng cho phép dữ liệu đầu vào xấu từ một người dùng gây ra gián đoạn toàn hệ thống.",
          },
          c: {
            text: "Có—trừ khi request đó dùng HTTP/2 thay vì HTTP/1.1.",
            whyWrong:
              "Phiên bản giao thức truyền tải không liên quan đến ngữ nghĩa lỗi nghiệp vụ vs. lỗi hạ tầng.",
          },
          d: {
            text: "Không—vì phản hồi `4xx` tự động chuyển thành `200 OK` bên trong breaker.",
            whyWrong:
              "Breaker truyền nguyên vẹn `4xx` về cho bên gọi mà không sửa đổi status code.",
          },
        },
        explanation:
          "Chỉ các tín hiệu sức khỏe của thành phần phụ thuộc (`5xx`, ngắt kết nối mạng, timeout) mới được cộng vào bộ đếm lỗi của circuit breaker; lỗi `4xx` biểu thị quá trình kiểm tra hợp lệ ở tầng dưới vẫn hoạt động tốt.",
      },
      "cb-q3": {
        conceptTag: "Giá trị của Fail-Fast",
        question:
          "Vì sao việc fail-fast ở trạng thái `Open` (`~11 ms`) lại bảo vệ được các tính năng không liên quan khác trên `caller-svc` trong lúc `payment-ext` gặp sự cố chập chờn?",
        options: {
          a: {
            text: "Nó ngăn các lời gọi `payment-ext` giữ chặt thread, socket và bộ nhớ của `caller-svc` suốt nhiều giây chờ timeout, giữ cho năng lực worker rảnh cho các route khỏe mạnh.",
          },
          b: {
            text: "Nó tự động sửa các dòng dữ liệu hỏng bên trong `payment-ext`.",
            whyWrong:
              "Circuit breaker không thay đổi hay sửa chữa lưu trữ từ xa.",
          },
          c: {
            text: "Nó nhân đôi xung nhịp CPU của `caller-svc` khi đang `Open`.",
            whyWrong:
              "Fail-fast tiết kiệm thời gian chiếm dụng worker chứ không tăng tần số xung nhịp CPU.",
          },
          d: {
            text: "Nó chuyển đổi các lời gọi TCP đồng bộ thành bản ghi DNS TXT.",
            whyWrong:
              "Circuit breaker bỏ qua hoàn toàn lời gọi đi ra khi ở trạng thái `Open`.",
          },
        },
        explanation:
          "Theo Định luật Little (`L = λ * W`), cắt giảm thời gian chờ trung bình `W` của các lời gọi lỗi từ `1,500 ms` xuống `2 ms` sẽ giảm số slot worker bị chiếm giữ `L` tới ~750 lần.",
      },
      "cb-q4": {
        conceptTag: "Rate Limiter vs. Breaker",
        question:
          "Về mặt kiến trúc, một **Circuit Breaker** khác với một **Rate Limiter** như thế nào?",
        options: {
          a: {
            text: "Rate Limiter là lá chắn *chiều vào* giới hạn lượng lưu lượng client được phép gửi tới bạn; Circuit Breaker là chốt chặn *chiều ra* ngăn service của bạn gọi tới một tầng dưới đang hỏng.",
          },
          b: {
            text: "Circuit Breaker chỉ hoạt động trên database, còn Rate Limiter chỉ hoạt động trên message queue.",
            whyWrong:
              "Circuit Breaker bọc mọi tầng dưới thiếu ổn định (RPC, HTTP, DB); Rate Limiter bảo vệ mọi ranh giới API/service.",
          },
          c: {
            text: "Rate Limiter có trạng thái Half-Open trong khi Circuit Breaker dùng Fixed Window.",
            whyWrong:
              "Bạn đang đảo ngược: `Closed/Open/Half-Open` thuộc về Circuit Breaker; các cửa sổ/bucket thuộc về Rate Limiter.",
          },
          d: {
            text: "Chúng là cùng một pattern nhưng khác tên gọi tiếp thị.",
            whyWrong:
              "Tác nhân kích hoạt (vượt hạn mức so với tỷ lệ lỗi tầng dưới) và chiều tác động của chúng khác nhau về bản chất.",
          },
        },
        explanation:
          "Rate limiter kiểm soát hạn mức người gọi đi vào bất kể sức khỏe server; circuit breaker phản ứng trước lỗi của tầng dưới để fail-fast các lời gọi đi ra.",
      },
      "cb-q5": {
        conceptTag: "Lưu ý khi chạy theo từng instance",
        question:
          "Nếu 50 replica của `caller-svc` mỗi bản tự duy trì một Circuit Breaker độc lập trong bộ nhớ (`failureThreshold = 5`), điều gì xảy ra trong đợt thăm dò `Half-Open` nếu cả 50 bản cùng ngắt mạch gần như đồng thời?",
        options: {
          a: {
            text: "Cả 50 replica đồng thời bước vào `Half-Open` và cùng gửi burst thăm dò trừ khi dùng thêm jitter cho `openDurationMs` hoặc cơ chế chốt thăm dò đơn lẻ.",
          },
          b: {
            text: "Chỉ 1 trong 50 replica có thể biên dịch được mã nguồn circuit-breaker.",
            whyWrong:
              "Tất cả các replica đều chạy cùng một bản binary ứng dụng.",
          },
          c: {
            text: "Các circuit breaker trong bộ nhớ tự động chia sẻ trạng thái qua RAM cục bộ.",
            whyWrong:
              "Các replica tách biệt trên các VM/pod khác nhau không chia sẻ RAM tiến trình cục bộ.",
          },
          d: {
            text: "Mạch không bao giờ chuyển sang `Half-Open` khi có >10 replica.",
            whyWrong:
              "Timer cục bộ của từng replica vẫn hết hạn độc lập bình thường.",
          },
        },
        explanation:
          "Các breaker cục bộ độc lập rất đơn giản và không lệ thuộc hệ thống ngoài, nhưng cần thêm một chút jitter vào `openDurationMs` để tránh các đỉnh thăm dò Half-Open đồng bộ trên cụm lớn.",
      },
    },
    realWorldUseCases: [
      {
        system: "Resilience4j / Polly / Envoy Outlier Detection",
        scenario:
          "Hệ thống thanh toán thương mại điện tử bọc các API chấm điểm gian lận hoặc báo giá vận chuyển bên thứ ba trong circuit breaker, tự chuyển về quy tắc mặc định an toàn khi độ trễ ngoài tăng vọt.",
        whyItFits:
          "Ngăn sự cố của một nhà cung cấp bên thứ ba đánh sập toàn bộ luồng checkout của cửa hàng.",
      },
      {
        system: "Mô hình Netflix Hystrix kinh điển (Service-to-Service Meshes)",
        scenario:
          "Các widget gợi ý hoặc cá nhân hóa fail-fast sang danh sách nổi bật được cache sẵn khi microservice cá nhân hóa phía trên bị suy giảm.",
        whyItFits:
          "Suy giảm êm dịu giúp bảo toàn độ sẵn sàng trang chủ và SLA <100 ms ngay cả khi các thành phần không thiết yếu gặp lỗi.",
      },
    ],
    tradeOffs: {
      pros: [
        "Chặn đứng ngay tình trạng cạn kiệt thread/connection-pool dây chuyền nhờ từ chối fail-fast độ phức tạp O(1).",
        "Tạo khoảng thời gian yên tĩnh cho các thành phần phụ thuộc đang vật lộn hồi phục trước khi thăm dò `Half-Open` tự động.",
      ],
      cons: [
        "Đòi hỏi hành vi fallback được tính toán kỹ (`degraded mode`, cache cũ hoặc hàng đợi bất đồng bộ) khi ở trạng thái `Open`.",
        "Ngưỡng tinh chỉnh kém (`failureThreshold` quá thấp hoặc đếm nhầm lỗi `4xx`) có thể gây ngắt mạch giả hoặc đóng mở liên tục (flapping).",
      ],
      useWhen:
        "Gọi các nhà cung cấp bên ngoài thiếu ổn định, RPC liên dịch vụ chậm, hoặc các thành phần làm giàu dữ liệu không thiết yếu nơi fallback êm dịu tốt hơn treo chờ chậm.",
      avoidWhen:
        "Bảo vệ một database đơn lẻ thiết yếu không có bất kỳ fallback nào nơi fail-fast đồng nghĩa thất bại request—tuy nhiên ngay cả khi đó một chốt mở ngắn vẫn giúp giảm tải vòng lặp sập DB.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `DeterministicCircuitBreaker` kích hoạt `Closed -> Open` sau `5` lỗi tầng dưới liên tiếp (`openDurationMs: 600`, `halfOpenSuccessThreshold: 2`).",
        "Mô hình hóa một instance logic duy nhất của `caller-svc`; các lượt từ chối `circuit_open` kết thúc gọn trong ~11 ms mà không gọi tới `payment-ext`.",
      ],
      limitations: [
        "Dùng số đếm lỗi liên tiếp thay vì tỷ lệ phần trăm lỗi trên cửa sổ trượt (`50%` trên `minCalls: 20`), vốn thường được Resilience4j ưu tiên ở mức lưu lượng thấp.",
        "Không mô phỏng giới hạn tiếp nhận concurrency ở trạng thái `Half-Open` (`permittedNumberOfCallsInHalfOpenState`) qua nhiều request đang chạy song song cùng lúc.",
      ],
      disclaimer:
        "Mô phỏng máy trạng thái DES phục vụ học tập minh họa động lực `Closed -> Open -> Half-Open`; các thư viện production còn hỗ trợ thêm cửa sổ trượt theo thời gian/số lượng và ngưỡng thời gian lời gọi chậm.",
    },
    references: {
      "ref-fowler-circuit-breaker": {
        title: "CircuitBreaker (Bliki)",
        note: "Định nghĩa chuẩn mực về các chuyển đổi trạng thái Closed, Open, Half-Open và lợi ích của fail-fast.",
      },
      "ref-resilience4j-cb": {
        title: "Resilience4j CircuitBreaker Architecture",
        note: "Trình bày chi tiết cửa sổ trượt theo số lượng/thời gian, ngưỡng lời gọi chậm và quy tắc thăm dò Half-Open.",
      },
    },
  },

  // =========================================================================
  // 61. Exponential Backoff & Jitter
  // =========================================================================
  "t8-61-exponential-backoff-and-jitter": {
    title: "Exponential Backoff & Jitter",
    subtitle:
      "Phá vỡ đồng bộ các đợt sóng retry trong khi kiểm soát khuếch đại retry và tác dụng phụ trùng lặp",
    summary:
      "So sánh retry cố định, exponential backoff thuần túy và exponential backoff kèm Full Jitter trong topology DES trực tiếp—đồng thời hiểu vì sao retry thiếu kiểm soát gây ra bão khuếch đại retry và ghi trùng lặp trên các endpoint không idempotent.",
    learningObjectives: [
      "Suy ra lịch ngủ chờ retry qua các chế độ Fixed (`base`), Exponential (`min(maxDelay, base * 2^(attempt-1))`) và Full Jitter (`rand[0, expDelay]`).",
      "Giải thích vì sao exponential backoff xác định không có jitter vẫn tạo ra các đỉnh retry thundering-herd đồng bộ trên toàn cụm.",
      "Phân tích **khuếch đại retry** (`1 + maxRetries` nhân dồn qua chuỗi gọi nhiều chặng) và **rủi ro tác dụng phụ trùng lặp** khi retry các thao tác không idempotent.",
    ],
    theorySections: {
      "ebj-backoff-and-jitter-math": {
        heading: "Vì sao Fixed và Backoff không Jitter vẫn gây ra sóng Retry",
        summary:
          "Nhân đôi khoảng chờ giúp giảm tải kéo dài, còn jitter ngẫu nhiên phân tán các bên gọi bị đồng bộ một cách mượt mà qua cửa sổ hồi phục.",
        body: "Khi `flaky-downstream` gặp tỷ lệ lỗi nhất thời 35% (hoặc khởi động lại ngắn), các lượt retry cố định ngay lập tức (`35 ms`, `35 ms`) sẽ dội thẳng vào dịch vụ đang hồi phục. **Exponential Backoff** giãn khoảng chờ theo `min(maxDelayMs, baseDelayMs * 2^(attempt - 1))`—cho tầng dưới các khoảng thở hồi phục dài dần (`35 ms -> 70 ms -> 140 ms`). Tuy nhiên exponential backoff thuần túy có một nhược điểm tinh vi: nếu 5,000 client cùng lỗi ở `t = 0`, **mọi client** đều tính ra đúng cùng một mốc thức dậy xác định (`t = 35 ms`, `t = 105 ms`), tạo ra các **đỉnh thundering-herd** đồng bộ! Thêm **Full Jitter** (`uniform_random(0, expDelay)` qua PRNG xác định) sẽ trải đều các lượt retry ra khắp khoảng thời gian chờ.",
        keyPoints: [
          "**Fixed Backoff:** Retry tại các khoảng giống hệt nhau (`35 ms`), giữ các đỉnh tải tập trung và khốc liệt lên các server đang hồi phục.",
          "**Pure Exponential Backoff:** Kéo giãn khoảng chờ theo `2^k`, nhưng các lỗi xảy ra đồng thời vẫn thức dậy thành từng đợt sóng đồng nhịp.",
          "**Exponential + Full Jitter:** Trải đều timestamp retry trên khoảng `[0, min(max, base * 2^(k-1))]`, tối đa hóa độ mịn cho tầng dưới và giúp toàn cụm hồi phục nhanh nhất.",
        ],
      },
      "ebj-amplification-and-non-idempotency": {
        heading: "Bão khuếch đại Retry và rủi ro tác dụng phụ không Idempotent",
        summary:
          "Retry mù quáng qua nhiều chặng service nhân lưu lượng theo cấp số nhân, và retry các thao tác ghi không idempotent có thể thực thi trừ tiền hoặc ghi dữ liệu trùng lặp.",
        body: "Hai mối nguy hiểm cốt lõi chi phối thiết kế retry trong thực tế:\n1. **Khuếch đại Retry (Retry Amplification):** Ngay cả `maxRetries = 2` khiêm tốn cũng biến 100 request lỗi thành `300` lời gọi (khuếch đại `3x`). Tệ hơn, nếu Service A retry Service B 3 lần và Service B retry Service C 3 lần, một sự cố ngắn trên C sẽ kích hoạt khuếch đại lưu lượng `3 × 3 = 9x` (hoặc `4 × 4 = 16x` với 3 lần retry)! Các service mesh production chặn retry bằng **retry budget** (ví dụ tối đa 10–20% lưu lượng cộng thêm) và chỉ retry ở tầng ngoài cùng an toàn.\n2. **Rủi ro tác dụng phụ trùng lặp:** Một timeout mạng hay lỗi `502` sau khi gửi `POST /charge` *không* chứng minh server thất bại trước khi commit—server có thể đã trừ tiền thẻ xong xuôi rồi mới crash ngay trước khi kịp gửi `200 OK`! Retry một thao tác **không idempotent** sẽ tạo ra giao dịch trừ tiền hai lần, gửi email trùng hoặc trừ tồn kho hai lần trừ khi có idempotency key đi kèm.",
        keyPoints: [
          "Phép nhân retry đa chặng (`(1 + r)^hops`) biến sự cố cục bộ thành cơn bão DDoS tự gây ra—hãy áp đặt retry budget và deadline cho từng client.",
          "Không bao giờ retry các thao tác ghi không idempotent (`POST /payments`, `POST /orders`) trừ khi endpoint thực thi idempotency key hoặc cập nhật có điều kiện nguyên tử.",
          "Chỉ retry các lỗi nhất thời (`429`, `502`, `503`, `504`, socket timeout)—không bao giờ retry các lỗi vĩnh viễn `400`/`401`/`403`/`422`.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Giảm thiểu bão Retry",
    },
    guidedSteps: {
      "ebj-step-1": {
        title: "Quan sát Fixed Retry trước 35% lỗi nhất thời",
        instruction:
          "Chạy mô phỏng ở 90 RPS với `Retries` ON, `Backoff Policy = fixed` và `Downstream Failure` ON (`35%` xác suất lỗi).",
        recommendedAction:
          "Để hơn 30 request hoàn tất và quan sát Retry Attempts (khuếch đại thêm `~35–45%` trên nền 90 RPS) cùng Error Rate cuối cùng.",
        observationPrompt:
          "Với `maxRetries: 2`, lỗi nhất thời thu nhỏ ngoạn mục (từ `35%` lỗi thô xuống còn `0.35^3 ≈ 4.3%` lỗi cả 3 lần thử!), đổi lại là lưu lượng retry tăng thêm.",
      },
      "ebj-step-2": {
        title: "Tắt Retries để đo mức phơi nhiễm lỗi thô",
        instruction:
          "Tắt `Retries` OFF tạm thời, reset số liệu và quan sát error rate tăng ngược lại lên `~35%`.",
        recommendedAction:
          "Tắt Retries OFF, quan sát tỷ lệ lỗi thô ~35%, sau đó bật lại Retries ON.",
        observationPrompt:
          "Retry biến các trục trặc nhất thời thành thành công phía client—khi lỗi ngắn hạn và không tương quan—trong khi nhân thêm khối lượng lời gọi xuống tầng dưới.",
      },
      "ebj-step-3": {
        title: "Chuyển sang Exponential Backoff + Full Jitter",
        instruction:
          "Với `Retries` ON, chuyển Backoff Policy từ `fixed` sang `exponential_jitter`, reset số liệu và hoàn tất hơn 30 request.",
        recommendedAction:
          "Chọn `exponential_jitter`, nhấn Reset và kiểm tra độ trễ trong các sự kiện `RETRY_ATTEMPTED`.",
        observationPrompt:
          "Lưu ý các khoảng trễ ngẫu nhiên đa dạng (`0` tới `min(280, 35 * 2^(attempt-1))` ms), làm mịn các lượt retry đến `flaky-downstream`.",
      },
    },
    experiments: {
      "ebj-exp-amplification-budget": {
        title: "Đo lường khuếch đại Retry dưới tải cao (120 RPS)",
        hypothesis:
          "Tăng tải đầu vào lên 120 RPS trong khi `flaky-downstream` lỗi 35% số lần thử sẽ đẩy tải thực tế ở tầng dưới lên tới `120 * (1 + 0.35 + 0.35^2) ≈ 177 RPS`, làm tăng thời gian chờ hàng đợi so với vận hành bình thường.",
        controlsToAdjust: [
          "RPS -> 120",
          "Retries -> ON so với OFF",
          "Downstream Failure -> ON",
        ],
        expectedObservation:
          "Retry đẩy tổng lượt gọi tới `flaky-downstream` tăng thêm gần ~47%; nếu `flaky-downstream` có concurrency thấp hơn, riêng sự khuếch đại retry đã đủ làm bão hòa hàng đợi của nó.",
        takeaway:
          "Retry đánh đổi tỷ lệ lỗi thấp hơn lấy QPS tầng dưới cao hơn (`retry amplification`)—điều sẽ làm quá tải tồi tệ hơn nếu không đi cùng backoff, jitter và retry budget.",
      },
      "ebj-exp-jitter-spread": {
        title: "So sánh Fixed vs. Pure Exponential vs. Exponential + Jitter",
        hypothesis:
          "Chuyển từ `fixed` (`35 ms`) sang `exponential_jitter` phân tán mượt mà timestamp retry trên `[0, 35 ms]` (lần thử 1) và `[0, 70 ms]` (lần thử 2) thay vì các đỉnh tụ đám.",
        controlsToAdjust: [
          "Backoff Policy -> fixed so với exponential so với exponential_jitter",
        ],
        expectedObservation:
          "Domain event hiển thị các khoảng trễ giống hệt `35.0ms` dưới `fixed`, các bước xác định `35ms/70ms` dưới `exponential` và các khoảng trễ phân tán đều dưới `exponential_jitter`.",
        takeaway:
          "Luôn đưa jitter vào exponential backoff để các lượt retry trên toàn cụm không bao giờ đồng bộ thành sóng lớn.",
      },
    },
    challenge: {
      title: "Giảm thiểu sóng Retry bằng Exponential Backoff & Jitter",
      prompt:
        "Giữ retry đang bật trên `retry-caller` và chuyển chính sách backoff sang `exponential_jitter`, hoàn tất ít nhất 30 request.",
      hints: [
        "Đảm bảo công tắc `Retries` đang bật ON.",
        "Đổi Backoff Policy từ `fixed` sang `exponential_jitter` và để hơn 30 request hoàn tất.",
      ],
      successMessage:
        "Đã giảm thiểu bão retry! Exponential Backoff + Full Jitter đã khôi phục các lỗi nhất thời đồng thời phá vỡ đồng bộ hóa các lượt retry đến.",
    },
    nodeExplanations: {
      "retry-caller": {
        label: "Retry Client",
        role: "Thử lại các lời gọi tầng dưới thất bại tối đa `maxRetries: 2` (`baseDelayMs: 35`, `maxDelayMs: 280`) bằng Fixed, Exponential hoặc Full-Jitter backoff.",
        healthyBehavior:
          "Khôi phục ~95% lỗi nhất thời `35%` (`1 - 0.35^3`) trong khi vẫn tôn trọng deadline của request (`nowMs + backoffMs < deadlineMs`).",
        failureMode:
          "Khuếch đại lưu lượng tầng dưới trong các sự cố kéo dài và có nguy cơ ghi trùng lặp nếu retry các thao tác POST không idempotent mà thiếu key.",
        tuningTip:
          "Giới hạn `maxRetries` ở 2–3 lần, áp đặt ngân sách retry token theo từng client (~10% phụ trội) và đính kèm header `Idempotency-Key` cho mọi thao tác ghi được retry.",
      },
      "flaky-downstream": {
        label: "Service đang hồi phục",
        role: "Service bên ngoài (`8` slot, độ trễ `~18 ms`) gặp xác suất lỗi `35%` khi bật fault injection.",
        healthyBehavior:
          "Xử lý trơn tru lưu lượng chính lẫn lưu lượng retry có jitter khi tổng RPS đã khuếch đại vẫn nằm trong trần xử lý ~440 RPS.",
        failureMode:
          "Dưới quá tải nặng, sự khuếch đại retry (`+47%` hoặc cao hơn qua các service nối tiếp) giữ hàng đợi kẹt cứng ngay cả sau khi nguyên nhân gốc ban đầu đã hết.",
        tuningTip:
          "Trả về `Retry-After` trên các phản hồi 429/503 và tắt retry ở các tầng dưới khi bên gọi ở tầng trên đã thực hiện retry đầu-cuối.",
      },
    },
    quiz: {
      "ebj-q1": {
        conceptTag: "Mục đích của Jitter",
        question:
          "Vì sao phân tích *Exponential Backoff and Jitter* nổi tiếng của AWS chứng minh **Full Jitter** vượt trội hơn **Exponential Backoff thuần túy (không jitter)** trong một sự cố gián đoạn server ngắn?",
        options: {
          a: {
            text: "Exponential backoff thuần túy khiến mọi caller bị lỗi tại `t = 0` cùng thức dậy tại các mốc thời gian lũy thừa của 2 giống hệt nhau thành từng đợt sóng đồng bộ, còn Full Jitter trải đều các lượt retry trên `[0, cap]`.",
          },
          b: {
            text: "Full Jitter tự động tăng `maxRetries` từ 2 lên 100 mà không cần chạm vào server.",
            whyWrong:
              "Jitter thay đổi thời điểm ngủ chờ, không thay đổi giới hạn số lần retry.",
          },
          c: {
            text: "Exponential backoff thuần túy ngủ vĩnh viễn ở lần thử đầu tiên.",
            whyWrong:
              "Exponential backoff thuần túy tính ra các khoảng trễ hữu hạn `base * 2^(k-1)`.",
          },
          d: {
            text: "Full Jitter bỏ qua việc liên hệ server ở các lần thử lẻ và tự đoán phản hồi cục bộ.",
            whyWrong:
              "Các lượt retry vẫn thực thi lời gọi thật tại các mốc trễ backoff ngẫu nhiên.",
          },
        },
        explanation:
          "Ngẫu nhiên hóa trong `[0, min(maxDelay, base * 2^(attempt-1))]` phá vỡ sự đồng bộ hóa thời gian giữa hàng nghìn bên gọi song song.",
      },
      "ebj-q2": {
        conceptTag: "Khuếch đại Retry",
        question:
          "Trong chuỗi microservice 3 chặng (`API Gateway -> Checkout -> Payment`), mỗi tầng cấu hình `maxRetries = 3` (tổng cộng 4 lần thử cho mỗi lỗi). Trong trường hợp xấu nhất khi `Payment` chập chờn, một request người dùng đơn lẻ có thể tạo ra mức khuếch đại lưu lượng tối đa bao nhiêu lên `Payment`?",
        options: {
          a: {
            text: "Lên tới `4 × 4 × 4 = 64x` lời gọi (`(1 + 3)^3`), biến một sự cố chập chờn nhỏ thành sự cố tự đánh sập quy mô lớn.",
          },
          b: {
            text: "Tối đa `3 + 3 = 6` lời gọi, vì retry chỉ cộng tuyến tính qua các tầng.",
            whyWrong:
              "Mỗi lần thử ở tầng ngoài kích hoạt tới 4 lần thử ở tầng trong, nhân theo cấp số mũ qua từng chặng.",
          },
          c: {
            text: "`1x`, vì TCP tự động gộp các lượt retry từ các microservice khác nhau.",
            whyWrong:
              "Các RPC client độc lập không gộp retry từ các chặng service khác nhau.",
          },
          d: {
            text: "`0x`, vì các lượt retry đa chặng tự triệt tiêu lẫn nhau.",
            whyWrong:
              "Mỗi tầng độc lập thử lại các lời gọi tầng dưới thất bại.",
          },
        },
        explanation:
          "Nhân `(1 + retries)` ở mỗi chặng tạo ra bão retry `64x` theo cấp số mũ; Google SRE khuyến nghị chỉ retry ở duy nhất một tầng hoặc dùng ngân sách retry nghiêm ngặt.",
      },
      "ebj-q3": {
        conceptTag: "Rủi ro thao tác không Idempotent",
        question:
          "Một client gọi `POST /payments/charge` (`$50`) không kèm idempotency key và nhận `504 Gateway Timeout` sau 2,000 ms. Vì sao retry mù quáng với exponential backoff lại nguy hiểm ở đây?",
        options: {
          a: {
            text: "Hệ thống xử lý thanh toán có thể đã commit khoản trừ `$50` trước khi socket phản hồi bị rớt, nên việc retry sẽ thực thi **trừ tiền `$50` hai lần**.",
          },
          b: {
            text: "Exponential backoff làm cho HTTP request thứ hai đến trước request đầu tiên.",
            whyWrong:
              "Mối nguy nằm ở trạng thái commit mơ hồ khi timeout, không phải đảo ngược thời gian.",
          },
          c: {
            text: "`504` đảm bảo không có thao tác ghi database nào đã xảy ra ở tầng dưới.",
            whyWrong:
              "Timeout chỉ cho biết không nhận được phản hồi kịp thời—không bao giờ khẳng định được server đã commit hay đã crash trước khi commit.",
          },
          d: {
            text: "Jitter sửa đổi số tiền trong JSON body từ `$50` thành `$100`.",
            whyWrong:
              "Jitter chỉ ngẫu nhiên hóa thời lượng chờ chứ không sửa payload request.",
          },
        },
        explanation:
          "Trong mạng phân tán, timeout phía bên gọi về bản chất là mơ hồ; việc retry các thao tác ghi không idempotent đòi hỏi idempotency key để các lượt phát lại trả về kết quả gốc một cách an toàn.",
      },
      "ebj-q4": {
        conceptTag: "Ngân sách Deadline",
        question:
          "Một HTTP request đi vào có tổng deadline `500 ms`, và lần thử #1 đã tiêu tốn `380 ms` trước khi thất bại. Nếu backoff có jitter tiếp theo tính ra `200 ms`, bên gọi nên làm gì?",
        options: {
          a: {
            text: "Bỏ qua việc lên lịch retry và trả lỗi ngay lập tức (`deadline exceeded`), vì `380 + 200 = 580 ms` đã vượt quá deadline `500 ms` của bên gọi.",
          },
          b: {
            text: "Cứ ngủ `200 ms` rồi gửi retry cho một client đã ngắt kết nối.",
            whyWrong:
              "Thực thi retry vượt quá deadline của bên gọi làm lãng phí CPU tầng dưới cho công việc không còn ai chờ.",
          },
          c: {
            text: "Âm thầm nhân đôi deadline lên để retry hoàn tất.",
            whyWrong:
              "Các service bên trong không thể đơn phương kéo dài timeout của người dùng cuối hay tầng trên.",
          },
          d: {
            text: "Thay vào đó retry 10 lần với thời gian ngủ `0 ms`.",
            whyWrong:
              "Retry vòng lặp chặt với `0 ms` làm quá tải trầm trọng hơn và vẫn có nguy cơ vượt ngân sách còn lại.",
          },
        },
        explanation:
          "Kiểm tra `nowMs + backoffMs < request.deadlineMs` trước khi lên lịch retry giúp tránh đốt tài nguyên server cho các request đã hết hạn.",
      },
      "ebj-q5": {
        conceptTag: "Lỗi không được Retry",
        question:
          "Phản hồi lỗi nào **không bao giờ** được kích hoạt retry tự động với exponential-backoff?",
        options: {
          a: {
            text: "`400 Bad Request` (lỗi kiểm tra schema) hoặc `401 Unauthorized` (thông tin xác thực không hợp lệ).",
          },
          b: {
            text: "`503 Service Unavailable` trong lúc rolling restart pod.",
            whyWrong:
              "`503` là lỗi nhất thời kinh điển phù hợp cho retry có jitter (tôn trọng `Retry-After`).",
          },
          c: {
            text: "Lỗi TCP `ECONNRESET` trong lúc xả kết nối của load balancer.",
            whyWrong:
              "Lỗi ngắt kết nối nhất thời trên các lời gọi an toàn/idempotent có thể retry được.",
          },
          d: {
            text: "`429 Too Many Requests` kèm `Retry-After: 1`.",
            whyWrong:
              "Chờ và thử lại sau `Retry-After` (hoặc backoff có jitter) là phù hợp với `429`.",
          },
        },
        explanation:
          "Các lỗi client/xác thực mang tính xác định (`400`, `401`, `403`, `404`, `422`) sẽ thất bại giống hệt nhau ở mọi lần thử lại và chỉ gây lãng phí năng lực xử lý.",
      },
    },
    realWorldUseCases: [
      {
        system: "AWS SDK / Google Cloud Client Libraries",
        scenario:
          "Các chế độ retry Standard và Adaptive tích hợp sẵn áp dụng exponential backoff có trần kèm Full Jitter trên các phản hồi `429`, `500`, `502`, `503`, `504`.",
        whyItFits:
          "Ngăn hàng nghìn worker phân tán gọi tới S3 hoặc DynamoDB đồng bộ hóa các đỉnh retry sau khi bị điều tiết nhất thời.",
      },
      {
        system: "Google SRE Retry Budgets (Envoy / Finagle)",
        scenario:
          "Chặn trần chi phí retry toàn cụm ở mức 10–20% lưu lượng bình thường bằng một token-bucket retry budget cho mỗi cụm upstream.",
        whyItFits:
          "Ngăn chặn sự khuếch đại retry đa chặng biến các sự cố cục bộ thành sụp đổ dây chuyền.",
      },
    ],
    tradeOffs: {
      pros: [
        "Khôi phục mượt mà tình trạng mất gói nhất thời, khởi động lại pod và trục trặc ngắn với rất ít mã nguồn bổ sung.",
        "Full Jitter phá vỡ các đám đông thundering herd đồng bộ trên những cụm bên gọi quy mô lớn.",
      ],
      cons: [
        "Làm tăng tải tầng dưới trong lúc gặp sự cố (`retry amplification`) trừ khi bị giới hạn bởi retry budget và circuit breaker.",
        "Không an toàn trên các thao tác ghi không idempotent (`POST`, các tác dụng phụ không idempotent) nếu thiếu khử trùng lặp bằng idempotency-key.",
      ],
      useWhen:
        "Xử lý lỗi mạng/5xx nhất thời trên các truy vấn đọc (`GET`) hoặc thao tác ghi idempotent (`PUT`, `DELETE`, hoặc `POST` có `Idempotency-Key`).",
      avoidWhen:
        "Retry các thao tác ghi không idempotent mà thiếu khử trùng lặp, retry các lỗi vĩnh viễn `4xx`, hoặc chồng nhiều lớp vòng lặp retry qua nhiều chặng đồng bộ.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `retry-caller` giới hạn `maxRetries: 2` (`baseDelayMs: 35`, `maxDelayMs: 280`), kiểm tra deadline của request trước khi lên lịch retry và dùng PRNG xác định cho Full Jitter.",
        "Mô hình hóa lỗi tầng dưới một cách ngẫu nhiên (`35%` xác suất) trên `flaky-downstream` thay vì các đợt khởi động lại node tương quan kéo dài nhiều giây.",
      ],
      limitations: [
        "Topology một chặng không mô phỏng trực tiếp phép nhân dồn đa chặng `(1 + r)^hops`, dù phần lý thuyết và quiz bao quát đầy đủ toán học khuếch đại.",
        "Không áp đặt một pool token retry budget tổng hợp trên toàn cụm giữa các request.",
      ],
      disclaimer:
        "Mô hình DES phục vụ học tập minh họa lịch trình retry của một caller đơn và sự phân tán jitter; các hệ thống production phải kết hợp retry có jitter với idempotency key và retry budget toàn cụm.",
    },
    references: {
      "ref-aws-backoff-jitter": {
        title: "Exponential Backoff And Jitter",
        note: "Mô phỏng kinh điển so sánh Fixed, Exponential, Full Jitter, Equal Jitter và Decorrelated Jitter.",
      },
      "ref-sre-cascading": {
        title: "Site Reliability Engineering — Chapter 22: Addressing Cascading Failures",
        note: "Bao quát sự khuếch đại retry qua các tầng service, retry budget theo từng request và load shedding.",
      },
    },
  },

  // =========================================================================
  // 62. Bulkhead Pattern
  // =========================================================================
  "t8-62-bulkhead-pattern": {
    title: "Bulkhead Pattern (Vách ngăn cô lập)",
    subtitle:
      "Phân chia các pool worker và kết nối để một thành phần chậm không bao giờ đánh chìm các route khỏe mạnh",
    summary:
      "Quan sát tình trạng nghẽn đầu hàng (head-of-line starvation) trên pool dùng chung khi `payment-pool` chậm bị suy giảm trong topology DES trực tiếp, sau đó bật cô lập pool Bulkhead để lưu lượng `catalog-pool` khỏe mạnh vẫn nhanh và không lỗi.",
    learningObjectives: [
      "Giải thích phép ẩn dụ vách ngăn tàu thủy: chia khoang thread pool, semaphore và DB connection pool theo từng thành phần phụ thuộc hoặc tenant.",
      "Chẩn đoán vì sao một worker pool dùng chung duy nhất (`4` slot dùng chung) khiến các lời gọi `catalog-pool` khỏe mạnh phải xếp hàng sau các lời gọi `payment-pool` chậm (`92 ms` so với `12 ms`).",
      "Xác minh việc bật `bulkheadEnabled` cô lập bán kính ảnh hưởng lỗi và giữ tỷ lệ lỗi `<= 5%` qua hơn 30 request hoàn tất.",
    ],
    theorySections: {
      "bh-shared-pool-starvation": {
        heading: "Cách một thành phần phụ thuộc chậm làm chết đói các Endpoint khỏe mạnh",
        summary:
          "Khi route Catalog và Payment dùng chung một thread/connection pool, các lời gọi Payment chậm sẽ chiếm sạch mọi slot và chặn đứng các lượt đọc Catalog.",
        body: "Đặt tên theo các khoang kín nước bên trong thân tàu—nơi một vết thủng ở một khoang chỉ làm ngập đúng khoang đó mà không đánh chìm cả con tàu—**Bulkhead Pattern** cô lập các pool năng lực theo từng thành phần phụ thuộc phía sau hoặc bậc khách hàng. Hãy xét `edge-router` phục vụ cả các truy vấn `catalog-pool` nhanh (`~12 ms`, 8 slot, tỷ lệ đọc 3:1) lẫn các lời gọi `payment-pool` chậm hơn (`~92 ms` khi suy giảm, 4 slot). Khi không có bulkhead, `edge-router` dùng một **pool dùng chung** 4 slot (thời gian giữ hiệu dụng `52 ms` khi lưu lượng payment chậm bị ùn ứ): trần năng lực `4 / 0.052 ≈ 77 RPS`! Ở 140 RPS, thời gian chờ payment chậm làm tắc nghẽn pool dùng chung, đẩy hàng loạt lưu lượng `catalog-pool` khỏe mạnh vào cảnh xếp hàng và bị đánh rơi theo.",
        keyPoints: [
          "Khi thiếu cô lập, chỉ một thành phần phụ thuộc suy giảm (`payment-pool` nhảy từ `16 ms` lên `92 ms`) âm thầm nuốt trọn 100% các thread dùng chung của caller.",
          "Định luật Little (`L = λ * W`): tăng `W` thêm ~6 lần trên lưu lượng Payment làm nhân mức chiếm giữ pool `L` lên ~6 lần, bỏ đói các request Catalog nhanh.",
          "Thread-pool bulkhead cô lập hàng đợi và timeout bất đồng bộ; semaphore bulkhead giới hạn lời gọi đồng thời với chi phí rẻ và 0 chi phí chuyển ngữ cảnh thread.",
        ],
      },
      "bh-isolation-and-sizing-tradeoffs": {
        heading: "Định cỡ các Pool cô lập và đánh đổi bán kính ảnh hưởng",
        summary:
          "Phân chia theo Bulkhead triệt tiêu lây lan chéo giữa các route trong khi đánh đổi khả năng chia sẻ burst đỉnh của một route để lấy sự đảm bảo tối thiểu nghiêm ngặt.",
        body: "Khi `Bulkhead` được bật trên `edge-router`, năng lực định tuyến tách thành các pool cô lập riêng biệt: `catalog-pool` giữ nguyên 8 slot nhanh của riêng mình (`~12 ms`, năng lực >650 RPS) và `payment-pool` bị rào chắn trong 4 slot riêng (`92 ms` chậm, độ sâu hàng đợi `24`, năng lực ~43 RPS—đủ cho phần lưu lượng payment 35 RPS trên tổng 140 RPS). Ngay cả khi `payment-pool` chậm xuống 92 ms, việc duyệt Catalog vẫn mượt mà và không lỗi! Đánh đổi kinh điển là **hiệu quả đóng gói tài nguyên (bin-packing)**: chia 12 worker thành 8 Catalog + 4 Payment đồng nghĩa Catalog không thể mượn các worker Payment đang rảnh trong một đợt flash sale chỉ đọc (và ngược lại). Tuy vậy trong hệ thống đa phụ thuộc, giới hạn bán kính ảnh hưởng (blast radius) giá trị hơn rất nhiều so với một phần dư địa nhàn rỗi nhỏ.",
        keyPoints: [
          "Cô lập ở *cả* worker pool ứng dụng lẫn database connection pool (`catalog_db_pool` so với `analytics_db_pool`).",
          "Tenant bulkhead ngăn một khách hàng doanh nghiệp lớn đang chạy export nặng làm chết đói các tenant nhỏ hơn trên cùng cụm SaaS.",
          "Ghép Bulkhead với Circuit Breaker cho từng pool: Bulkhead chặn ngay bán kính ảnh hưởng đồng thời tức thì, còn Circuit Breaker ngắt sang Open nếu lỗi kéo dài.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Cô lập Pool",
    },
    guidedSteps: {
      "bh-step-1": {
        title: "Quan sát tình trạng chết đói trên Shared-Pool khi thiếu Bulkhead",
        instruction:
          "Khởi chạy mô phỏng ở 140 RPS với `Bulkhead` OFF (`Shared Pool (4)`) và `Downstream Failure` ON (`payment-pool` bị làm chậm xuống `92 ms`).",
        recommendedAction:
          "Để hơn 30 request chạy và quan sát tràn hàng đợi của `edge-router` (`BACKPRESSURE_TRIGGERED`) cùng error rate cao.",
        observationPrompt:
          "Vì `edge-router` dùng chung một pool 4 slot bị ghìm chân bởi độ trễ payment chậm, tổng năng lực tụt xuống dưới 140 RPS và tình trạng tràn đánh rơi cả request Payment lẫn Catalog!",
      },
      "bh-step-2": {
        title: "Bật cô lập Pool Bulkhead",
        instruction:
          "Bật `Bulkhead` ON (`Bulkhead Pools`), nhấn Reset và chạy ở 140 RPS trong khi vẫn giữ `Downstream Failure` ON.",
        recommendedAction:
          "Bật Bulkhead, reset số liệu và để hơn 30 request hoàn tất.",
        observationPrompt:
          "Lưu ý rằng `edge-router` lập tức ngừng làm chết đói `catalog-pool`: Catalog xử lý mượt ở ~12 ms và tỷ lệ lỗi tổng hợp giảm xuống <= 5%!",
      },
      "bh-step-3": {
        title: "Kiểm chứng mức nền khỏe mạnh vs. cô lập Payment gặp lỗi",
        instruction:
          "Thử nghiệm 180 RPS với `Bulkhead` ON và bật tắt `Downstream Failure` OFF so với ON để quan sát tác động được khoanh vùng.",
        recommendedAction:
          "Quan sát độ trễ của `payment-pool` được giữ gọn trong chính pool của nó mà không làm sập `catalog-pool`.",
        observationPrompt:
          "Ngay cả dưới tải hỗn hợp 180 RPS, các pool cô lập ngăn các request Payment chậm làm ùn ứ các slot điều phối dùng chung.",
      },
    },
    experiments: {
      "bh-exp-contagion-vs-isolation": {
        title: "Bán kính ảnh hưởng: Shared Pool vs. Bulkhead Pools ở 140 RPS",
        hypothesis:
          "Chuyển `Bulkhead` từ OFF sang ON ở 140 RPS với `Downstream Failure` ON sẽ triệt tiêu tình trạng tràn hàng đợi ở `edge-router` và kéo error rate tổng thể từ >35% xuống <= 5%.",
        controlsToAdjust: [
          "RPS -> 140",
          "Downstream Failure -> ON",
          "So sánh Bulkhead -> OFF vs. ON",
        ],
        expectedObservation:
          "Shared Pool bão hòa ngay tại `edge-router` (`maxConcurrency: 4`, `queueDepth: 16`), xả bỏ request dồn dập; Bulkhead điều phối thẳng vào các làn `catalog-pool` và `payment-pool` độc lập.",
        takeaway:
          "Không bao giờ để một thành phần phụ thuộc bên ngoài chậm dùng chung một worker/socket pool giới hạn với các endpoint cốt lõi nhanh.",
      },
      "bh-exp-payment-saturation": {
        title: "Đẩy tải hỗn hợp vượt quá năng lực Payment Pool (180 RPS)",
        hypothesis:
          "Ở 180 RPS (`~45 RPS` vào Payment dưới tỷ lệ định tuyến 3:1) khi `payment-pool` suy giảm (`4 slot / 0.092s ≈ 43.5 RPS`), chỉ mình `payment-pool` bão hòa trong khi `catalog-pool` (`8 slot / 0.012s ≈ 667 RPS`) vẫn hoàn toàn nhanh.",
        controlsToAdjust: [
          "RPS -> 180",
          "Bulkhead -> ON",
          "Downstream Failure -> ON",
        ],
        expectedObservation:
          "`payment-pool` tích tụ hàng đợi/backpressure cục bộ trong khi `catalog-pool` tiếp tục hoàn tất các phản hồi dưới 20 ms.",
        takeaway:
          "Bulkhead biến một sự cố sập toàn bộ hệ thống thành sự suy giảm cục bộ ở đúng một tính năng đơn lẻ.",
      },
    },
    challenge: {
      title: "Cô lập Pool Catalog & Payment bằng Bulkhead",
      prompt:
        "Bật mô hình Bulkhead trên `edge-router` trong điều kiện fault injection sao cho `catalog-pool` được cô lập và có ít nhất 30 request hoàn tất với tỷ lệ lỗi <= 5%.",
      hints: [
        "Bật `Bulkhead` ON để `edge-router` phân tách lưu lượng thành các làn `catalog-pool` và `payment-pool` riêng thay vì một pool dùng chung 4 slot.",
        "Giữ RPS ở 140 (hoặc 80) và nhấn Reset để xóa các lỗi của pool dùng chung trước đó.",
      ],
      successMessage:
        "Các pool đã được cô lập! Bulkhead đã khoanh vùng tình trạng chậm của `payment-pool` mà không làm chết đói `catalog-pool` hay làm tràn `edge-router`.",
    },
    nodeExplanations: {
      "edge-router": {
        label: "Edge Router (Dùng chung vs. Bulkhead)",
        role: "Định tuyến lưu lượng hỗn hợp giữa `catalog-pool` và `payment-pool`; mô phỏng một pool dùng chung bị thắt cổ chai (`4` slot) khi Bulkhead OFF so với điều phối cô lập không chặn (`32` slot) khi ON.",
        healthyBehavior:
          "Khi Bulkhead ON, các lời gọi Catalog nhanh không bao giờ phải chờ phía sau các lời gọi Payment chậm.",
        failureMode:
          "Khi Bulkhead OFF, mức chiếm dụng của `payment-pool` chậm dội ngược vào pool 4 slot dùng chung của `edge-router` và đánh rơi các request Catalog qua `queue_overflow`.",
        tuningTip:
          "Áp đặt semaphore `maxConcurrentCalls` riêng cho từng tầng dưới hoặc các bộ thực thi Tokio/thread tách biệt cho mọi lời gọi RPC ra ngoài.",
      },
      "catalog-pool": {
        label: "Catalog Pool",
        role: "Pool worker/kết nối được cô lập (`8` slot, độ trễ `~12 ms`) phục vụ các request duyệt sản phẩm nhanh.",
        healthyBehavior:
          "Duy trì >600 RPS sạch sẽ với tail latency thấp bất kể sức khỏe của `payment-pool` khi được đặt bulkhead.",
        failureMode:
          "Không thể nhận request kịp thời khi bị bỏ đói ở tầng trên bởi một pool dùng chung trên `edge-router`.",
        tuningTip:
          "Cấp hạn mức pool lớn hơn và timeout ngắn nghiêm ngặt hơn cho các luồng đọc cốt lõi nhanh, lưu lượng lớn.",
      },
      "payment-pool": {
        label: "Payment Pool",
        role: "Pool cô lập (`4` slot, `16 ms` khi khỏe mạnh so với `110 ms` khi suy giảm) xử lý các lượt xác thực thanh toán bên ngoài chậm.",
        healthyBehavior:
          "Xử lý mượt mà lưu lượng thanh toán bình thường bên trong giới hạn 4 slot đồng thời của nó.",
        failureMode:
          "Dưới suy giảm độ trễ (`110 ms`), 4 slot của nó chạm trần ở ~36 RPS; bulkheading giữ phần tồn đọng đó khoanh vùng chặt chẽ trong riêng Payment.",
        tuningTip:
          "Kết hợp một Payment bulkhead nhỏ với một Circuit Breaker để các lời gọi thanh toán suy giảm fail-fast thay vì nằm chờ trong hàng đợi 16 slot của Payment.",
      },
    },
    quiz: {
      "bh-q1": {
        conceptTag: "Lây lan qua Shared Pool",
        question:
          "Một API server chạy chung một pool 50 thread cho `/catalog` (`10 ms`) và `/reports` (`2,000 ms`). Vì sao một đợt burst request `/reports` lại làm `/catalog` trả về timeout `503` mặc dù catalog database đang hoàn toàn rảnh?",
        options: {
          a: {
            text: "Các lời gọi `/reports` chậm chiếm sạch cả 50 thread trong 2 giây mỗi lượt, làm các request `/catalog` chết đói trong hàng đợi đầu vào dùng chung.",
          },
          b: {
            text: "Các HTTP route chạy trên cùng một cổng sẽ dùng chung một SQL table lock.",
            whyWrong:
              "Catalog DB được nêu rõ là đang rảnh; nút cổ chai chính là application thread pool dùng chung.",
          },
          c: {
            text: "`/catalog` tự động làm chậm truy vấn SQL của nó cho khớp với `/reports`.",
            whyWrong:
              "Thời gian truy vấn Catalog vẫn là `10 ms`, nhưng request phải xếp hàng chờ các worker thread đang bị chiếm.",
          },
          d: {
            text: "Các cổng TCP không thể ghép kênh hai đường dẫn URL khác nhau cùng lúc.",
            whyWrong:
              "Các đường dẫn URL dùng chung cổng bình thường; mức chiếm dụng thread-pool mới là nút cổ chai tài nguyên.",
          },
        },
        explanation:
          "Các thread hoặc connection pool dùng chung trói buộc số phận độ trễ của mọi endpoint với nhau; tách `/reports` vào một bulkhead giới hạn 10 thread sẽ giữ 40 thread luôn rảnh cho `/catalog`.",
      },
      "bh-q2": {
        conceptTag: "Semaphore vs. Thread-Pool",
        question:
          "Một **Semaphore Bulkhead** khác với một **Thread-Pool Bulkhead** ở điểm nào?",
        options: {
          a: {
            text: "Semaphore Bulkhead giới hạn số bên gọi đồng thời ngay trên thread gọi (`O(1)` bộ đếm nguyên tử, 0 chi phí nhảy thread, nhưng không thể áp đặt timeout bất đồng bộ cho I/O chặn), còn Thread-Pool Bulkhead thực thi lời gọi trên một worker pool cô lập có hàng đợi và timeout riêng.",
          },
          b: {
            text: "Semaphore Bulkhead cho phép concurrency vô hạn trong khi Thread-Pool Bulkhead chỉ cho phép 1 lời gọi mỗi phút.",
            whyWrong:
              "Cả hai đều áp đặt các giới hạn concurrency hữu hạn nghiêm ngặt.",
          },
          c: {
            text: "Thread-Pool Bulkhead chỉ chạy trên Python và không thể chạy trên JVM hay Go.",
            whyWrong:
              "Các executor pool và worker goroutine giới hạn tồn tại trên mọi runtime phổ biến.",
          },
          d: {
            text: "Semaphore Bulkhead tự động lưu các phản hồi vào Redis.",
            whyWrong:
              "Semaphore điều phối giấy phép concurrency chứ không thực hiện caching.",
          },
        },
        explanation:
          "Semaphore có chi phí gần bằng 0 cho async I/O không chặn (`async/await`), trong khi các thread pool tách biệt cô lập được các driver cũ có cơ chế chặn (blocking).",
      },
      "bh-q3": {
        conceptTag: "Cô lập theo Tenant",
        question:
          "Trong một pipeline tiếp nhận dữ liệu SaaS multi-tenant, Khách hàng A đột ngột gửi lượng webhook gấp 100 lần bình thường. **Tenant Bulkhead** ngăn Khách hàng A làm suy giảm Khách hàng B bằng cách nào?",
        options: {
          a: {
            text: "Chặn trần số worker đồng thời, slot hàng đợi hoặc phân vùng tối đa theo từng `tenant_id` để Khách hàng A chỉ làm bão hòa phần phân bổ của riêng mình trong khi năng lực dành riêng cho Khách hàng B vẫn nguyên vẹn.",
          },
          b: {
            text: "Đẩy tất cả các tenant vào một hàng đợi FIFO duy nhất không phân chia và không giới hạn.",
            whyWrong:
              "Một hàng đợi FIFO duy nhất sẽ khiến đợt tăng tải của Khách hàng A làm trễ toàn bộ mục của Khách hàng B xếp phía sau (noisy neighbor).",
          },
          c: {
            text: "Tăng timeout toàn cục từ 1 giây lên 60 giây.",
            whyWrong:
              "Timeout dài hơn làm tình trạng cạn kiệt thread tệ hơn chứ không cô lập được các tenant.",
          },
          d: {
            text: "Chuyển từ PostgreSQL index sang quét toàn bảng (full-table scan).",
            whyWrong:
              "Quét toàn bảng làm suy giảm đồng loạt tất cả các tenant.",
          },
        },
        explanation:
          "Bảo vệ khỏi noisy-neighbor kết hợp rate limit theo từng tenant với bulkhead concurrency/hàng đợi theo từng tenant (hoặc shuffle sharding).",
      },
      "bh-q4": {
        conceptTag: "Đánh đổi Bin-Packing",
        question:
          "Nhược điểm chính về hiệu suất sử dụng năng lực khi chia một database pool 100 kết nối thành năm bulkhead cứng 20 kết nối là gì?",
        options: {
          a: {
            text: "Phân mảnh tĩnh: nếu Service 1 tạm thời cần 35 kết nối trong khi Service 2–5 đang rảnh, Service 1 vẫn bị nghẽn ở mức 20 (`80` kết nối nằm không dùng tới).",
          },
          b: {
            text: "Database từ chối mọi truy vấn SQL khi kích thước pool nhỏ hơn 100 kết nối.",
            whyWrong:
              "Database thực tế ưa chuộng các connection pool nhỏ và có giới hạn hơn.",
          },
          c: {
            text: "Các bulkhead pool làm các gói tin mạng bị nhân đôi qua các endpoint.",
            whyWrong:
              "Phân chia pool không nhân đôi các request mạng.",
          },
          d: {
            text: "Nó loại bỏ nhu cầu dùng index trong database.",
            whyWrong:
              "Cô lập kết nối trực giao với việc đánh index truy vấn.",
          },
        },
        explanation:
          "Phân chia cứng hy sinh khả năng ghép kênh thống kê (mượn tài nguyên nhàn rỗi) để đổi lấy sự cô lập được đảm bảo khi xảy ra sự cố cục bộ.",
      },
      "bh-q5": {
        conceptTag: "Bulkhead + Circuit Breaker",
        question:
          "Vì sao các thư viện resilience (như Resilience4j) thường xếp chồng một **Circuit Breaker** cùng với một **Bulkhead** cho một lời gọi API bên ngoài?",
        options: {
          a: {
            text: "Bulkhead chặn ngay tức thì số thread/slot đồng thời tối đa bị phơi nhiễm trước tình trạng treo chậm, còn Circuit Breaker ngừng gửi ngay cả những lời gọi giới hạn đó một khi lỗi kéo dài được xác nhận.",
          },
          b: {
            text: "Bulkhead mã hóa chứng chỉ TLS còn Circuit Breaker băm mật khẩu.",
            whyWrong:
              "Không pattern nào trong số này xử lý TLS hay băm mật khẩu.",
          },
          c: {
            text: "Một Circuit Breaker không thể chuyển sang `Half-Open` trừ khi Bulkhead xóa log của nó.",
            whyWrong:
              "Circuit breaker vận hành độc lập với việc ghi log của bulkhead.",
          },
          d: {
            text: "Xếp chồng cả hai pattern đảm bảo độ trễ mạng RTT bằng 0 ms xuyên lục địa.",
            whyWrong:
              "Các resilience pattern giới hạn bán kính ảnh hưởng sự cố; chúng không thể vượt qua tốc độ ánh sáng của RTT.",
          },
        },
        explanation:
          "Bulkhead cung cấp khả năng kiềm chế concurrency tức thời ngay ở đỉnh chậm đầu tiên, và Circuit Breaker biến các sự cố kéo dài thành phản hồi fail-fast.",
      },
    },
    realWorldUseCases: [
      {
        system: "HikariCP / PgBouncer Per-Service Connection Pools",
        scenario:
          "Tách riêng connection pool của luồng checkout OLTP khỏi các pool báo cáo/quản trị chậm khi kết nối tới PostgreSQL.",
        whyItFits:
          "Ngăn một đợt burst bất ngờ các truy vấn phân tích chậm làm cạn sạch toàn bộ socket database cần cho checkout.",
      },
      {
        system: "Amazon Shuffle Sharding (Route 53 / AWS Hyperplane)",
        scenario:
          "Cấp cho mỗi tenant một tập con độc nhất gồm `k` worker trong `N` worker thay vì một pool toàn cục hoặc các silo riêng biệt 1-tenant.",
        whyItFits:
          "Kết hợp khả năng cô lập bán kính ảnh hưởng kiểu bulkhead với hiệu quả phần cứng multi-tenant.",
      },
    ],
    tradeOffs: {
      pros: [
        "Khoanh vùng chặt chẽ các đỉnh độ trễ của thành phần chậm và tình trạng cạn kiệt thread trong đúng phân hệ bị ảnh hưởng.",
        "Áp đặt ngân sách concurrency xác định cho từng dịch vụ phía sau hoặc bậc tenant.",
      ],
      cons: [
        "Làm phân mảnh tổng năng lực qua các phân vùng—năng lực nhàn rỗi ở Pool A không thể cho Pool B mượn trong các đợt tăng tải lệch nhau.",
        "Tăng chi phí định cỡ và giám sát pool cho từng thành phần phụ thuộc được cô lập.",
      ],
      useWhen:
        "Một gateway hoặc service đơn lẻ tỏa lời gọi ra nhiều thành phần phụ thuộc/route có hồ sơ độ trễ hoặc độ tin cậy khác biệt rõ rệt.",
      avoidWhen:
        "Vận hành một worker nhỏ chỉ gọi một thành phần phụ thuộc duy nhất nơi việc chia nhỏ một pool thành các pool con làm giảm hiệu suất sử dụng mà không mang lại giá trị cô lập đáng kể.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `rel-bulkhead` mô hình hóa tắc nghẽn đầu hàng trên shared-pool bằng cách giới hạn `edge-router` (`maxConcurrency: 4`, thời gian giữ hiệu dụng `52 ms` khi `payment-pool` lỗi) lúc Bulkhead OFF, và gỡ bỏ tranh chấp dùng chung (`32` slot điều phối) lúc Bulkhead ON.",
        "Lưu lượng hỗn hợp đầu vào chia `50/50` theo `round_robin` giữa `catalog-pool` và `payment-pool`.",
      ],
      limitations: [
        "Không cài đặt các hàng đợi thread-pool riêng cho từng route bên trong một đối tượng node đơn; thay vào đó dùng concurrency dùng chung của `edge-router` đối chiếu với năng lực của `catalog-pool`/`payment-pool` phía sau để minh họa hiệu ứng.",
        "Không mô hình hóa giới hạn concurrency thích ứng động (kiểm soát concurrency AIMD / Vegas).",
      ],
      disclaimer:
        "Mô hình trừu tượng DES phục vụ học tập minh họa tình trạng chết đói ở shared-pool so với concurrency của các pool cô lập; các runtime thực tế triển khai bulkhead qua executor riêng, semaphore hoặc các pool PgBouncer tách biệt.",
    },
    references: {
      "ref-azure-bulkhead": {
        title: "Cloud Design Patterns — Bulkhead Pattern",
        note: "Trình bày việc phân chia thread-pool/connection-pool, cô lập bán kính ảnh hưởng và các đánh đổi khi định cỡ.",
      },
      "ref-aws-shuffle-sharding": {
        title: "Workload Isolation Using Shuffle-Sharding",
        note: "Giải thích kỹ thuật cô lập bulkhead nâng cao cho hệ thống multi-tenant bằng các tập con shard tổ hợp.",
      },
    },
  },

  // =========================================================================
  // 63. Idempotency
  // =========================================================================
  "t8-63-idempotency": {
    title: "Idempotency (Tính lũy đẳng)",
    subtitle:
      "Ngăn chặn tác dụng phụ trùng lặp khi retry nhờ các idempotency key nguyên tử",
    summary:
      "Quan sát các lượt trừ tiền trùng lặp trên sổ cái phát sinh khi retry chạy mà thiếu khử trùng lặp trong topology DES trực tiếp, sau đó kích hoạt `idempotencyEnabled` trên `checkout-caller` để đạt 0 tác dụng phụ trùng lặp (`maxDuplicateSideEffects: 0`) qua các lượt phát lại từ cache an toàn.",
    learningObjectives: [
      "Định nghĩa tính lũy đẳng toán học và hệ thống (`f(f(x)) = f(x)`) đồng thời đối chiếu các phương thức HTTP vốn có tính idempotent tự nhiên (`GET`, `PUT`, `DELETE`) với các thao tác ghi không idempotent (`POST`).",
      "Thiết kế quy trình lưu trữ `Idempotency-Key` nguyên tử (xử lý race condition đang chạy đồng thời, kiểm tra hash payload và dọn dẹp theo TTL).",
      "Triệt tiêu tác dụng phụ trùng lặp (`0`) trong khi vẫn khôi phục được lỗi nhất thời qua các lượt phát lại `IDEMPOTENCY_HIT`.",
    ],
    theorySections: {
      "idem-ambiguity-and-double-charge": {
        heading: "Vì sao Retry không có Idempotency tạo ra tác dụng phụ trùng lặp",
        summary:
          "Vì bên gọi không thể phân biệt lỗi crash trước khi commit với lỗi mất ACK sau khi commit, việc retry một thao tác ghi không idempotent có nguy cơ thực thi nó hai lần.",
        body: "Khi `checkout-caller` gửi lệnh trừ tiền tới `ledger-api` và gặp lỗi hoặc timeout (`35%` fault injection), hai thực tế khác nhau hoàn toàn lại trông giống hệt nhau ở phía client: hoặc `ledger-api` đã từ chối request *trước khi* chạm vào số dư, hoặc `ledger-api` đã commit khoản trừ `$50` rồi mới gặp lỗi khi trả phản hồi HTTP! Nếu `checkout-caller` retry mà thiếu chốt chặn idempotency (`API (No Key Guard)`), mọi lượt retry sau thời điểm commit đều thực thi thao tác ghi lần thứ hai—sinh ra **tác dụng phụ trùng lặp** (`duplicateSideEffects > 0`), trừ tiền khách hàng hai lần hoặc giao hai đơn hàng.",
        keyPoints: [
          "HTTP `PUT /users/42` (thay thế trạng thái) và `DELETE /orders/9` có tính idempotent tự nhiên; `POST /payments` (nối thêm/trừ tiền) thì không.",
          "Trong mạng phân tán, cơ chế gửi ít nhất một lần (at-least-once) hoặc client retry đảm bảo trùng lặp *chắc chắn* sẽ xảy ra trong các sự cố cục bộ.",
          "Idempotency cho phép bên gọi retry mạnh mẽ và an toàn mà không lo sợ thực thi kép.",
        ],
      },
      "idem-key-implementation": {
        heading: "Kiến trúc `Idempotency-Key` nguyên tử & các trường hợp biên",
        summary:
          "Lưu `(idempotency_key, request_hash, state, response_payload)` bên trong cùng một giao dịch ACID cục bộ với thao tác ghi nghiệp vụ.",
        body: "Để làm cho `POST /charges` có tính idempotent:\n1. **Client sinh một `Idempotency-Key` dạng UUIDv4** cho mỗi ý định hợp lệ của người dùng (chỉ tạo mới khi người dùng chủ đích đặt một đơn hàng *mới*, dùng lại key đó qua mọi lượt retry mạng của *cùng một* lần checkout).\n2. **Server ghi nhận key nguyên tử (`INSERT ... ON CONFLICT`):** Bên trong giao dịch database thực hiện ghi nợ sổ cái, chèn `(key, request_payload_hash, status='IN_PROGRESS')` với ràng buộc `UNIQUE` trên `(tenant_id, idempotency_key)`.\n3. **Xử lý phát lại và xung đột gọn gàng:**\n   - Nếu key đã hoàn tất với *cùng* payload hash, bỏ qua bước thực thi lại lệnh ghi nợ (`IDEMPOTENCY_HIT`) và phát lại phản hồi gốc đã lưu (`200/201`).\n   - Nếu client dùng lại cùng một key với request body *khác* (ví dụ `$50` so với `$90`), từ chối với `422 Unprocessable Entity` / `409 Conflict`.\n   - Nếu request gốc vẫn đang `IN_PROGRESS` (bấm đúp đồng thời), trả về `409 Conflict` (`Retry-After`) thay vì thực thi song song.",
        keyPoints: [
          "Không bao giờ kiểm tra idempotency key trong Redis *nằm ngoài* giao dịch commit DB mà thiếu khóa nguyên tử—hãy commit dòng key bên trong chính giao dịch ACID cục bộ cùng thao tác ghi trạng thái.",
          "Kiểm tra `request_hash` (method + path + body) đối chiếu với key đã lưu để lỗi phía client không bao giờ âm thầm phát lại một request sai lệch.",
          "Cho các key đã hoàn tất hết hạn sau một cửa sổ lưu giữ có giới hạn (ví dụ 24–72 giờ) để lưu trữ không phình to mãi.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Tác dụng phụ trùng lặp vs. Phát lại",
    },
    guidedSteps: {
      "idem-step-1": {
        title: "Phơi bày tác dụng phụ trùng lặp khi thiếu Idempotency Key",
        instruction:
          "Khởi chạy ở 100 RPS với `Retries` ON, `Idempotency` OFF (`API (No Key Guard)`) và `Downstream Failure` ON (`35%`).",
        recommendedAction:
          "Để hơn 25 request hoàn tất và theo dõi `Duplicate Side Effects` leo đều cùng với số lần retry.",
        observationPrompt:
          "Mỗi khi một request commit tác dụng phụ trên `ledger-api` trước khi lỗi muộn và `checkout-caller` retry nó, một lượt trừ tiền trùng lặp được ghi nhận!",
      },
      "idem-step-2": {
        title: "Bật khử trùng lặp bằng Idempotency-Key",
        instruction:
          "Bật `Idempotency` ON (`API + Idempotency Key`), nhấn Reset và chạy hơn 25 request trong khi `Retries` và `Downstream Failure` vẫn ON.",
        recommendedAction:
          "Bật Idempotency, reset số liệu và quan sát `Duplicate Side Effects` so với `Idempotency Hits`.",
        observationPrompt:
          "`Duplicate Side Effects` giữ tuyệt đối ở mức `0`, trong khi `Idempotency Hits` tăng mỗi khi một lượt retry gặp key đã commit trước đó và phát lại kết quả cũ an toàn!",
      },
      "idem-step-3": {
        title: "Kiểm chứng retry an toàn ở tải cao",
        instruction:
          "Thử nghiệm 140 RPS với `Idempotency` ON và `Retries` ON để xác nhận khả năng khử trùng lặp giữ vững dưới concurrency retry cao hơn.",
        recommendedAction:
          "Kiểm tra các domain event `IDEMPOTENCY_HIT` trong luồng sự kiện trực tiếp.",
        observationPrompt:
          "Các lượt retry tiếp tục khôi phục lỗi nhất thời trong khi kho idempotency bảo vệ `ledger-api` khỏi mọi lượt thực thi trùng lặp.",
      },
    },
    experiments: {
      "idem-exp-zero-duplicates": {
        title: "Triệt tiêu trừ tiền kép dưới Retry đang hoạt động",
        hypothesis:
          "Chuyển `Idempotency` từ OFF sang ON trong khi `Retries` và `Downstream Failure` vẫn ON sẽ đưa `duplicateSideEffects` về `0` và chuyển các lượt retry sau commit thành `idempotencyHits >= 1`.",
        controlsToAdjust: [
          "Retries -> ON",
          "Downstream Failure -> ON",
          "So sánh Idempotency -> OFF vs. ON",
        ],
        expectedObservation:
          "Khi thiếu Idempotency, `duplicateSideEffects > 0` và `idempotencyHits = 0`; khi Idempotency ON, `duplicateSideEffects = 0` và `idempotencyHits >= 1`.",
        takeaway:
          "Idempotency key giúp các lượt retry kiểu at-least-once trở nên an toàn cho các giao dịch tài chính và thay đổi trạng thái.",
      },
      "idem-exp-no-retries": {
        title: "Điều gì xảy ra nếu bạn tắt Retries thay thế?",
        hypothesis:
          "Tắt `Retries` OFF cũng triệt tiêu trùng lặp, nhưng phơi bày client trước toàn bộ `35%` tỷ lệ lỗi tầng dưới và tạo ra 0 `idempotencyHits`.",
        controlsToAdjust: [
          "So sánh (Retries OFF, Idempotency OFF) vs. (Retries ON, Idempotency ON)",
        ],
        expectedObservation:
          "Tắt retry đánh đổi độ sẵn sàng (`~35%` thất bại), trong khi `Retries ON + Idempotency ON` mang lại cả tỷ lệ thành công cao lẫn `0` trùng lặp.",
        takeaway:
          "Bạn cần *cả hai*: retry (cho độ sẵn sàng) và idempotency (cho tính đúng đắn)—không thành phần nào đứng một mình giải quyết trọn vẹn cả hai vế.",
      },
    },
    challenge: {
      title: "Đạt 0 tác dụng phụ trùng lặp dưới Retry",
      prompt:
        "Bật khử trùng lặp Idempotency-Key trên `checkout-caller` với retry đang hoạt động dưới lỗi tầng dưới: hoàn tất hơn 25 request với `Duplicate Side Effects = 0` và ít nhất `1` Idempotency Hit.",
      hints: [
        "Giữ `Retries` ON và `Downstream Failure` ON để retry xảy ra và kích hoạt các lượt phát lại idempotency.",
        "Bật `Idempotency` ON rồi nhấn Reset để xóa các `duplicateSideEffects` không được bảo vệ trước đó về 0.",
      ],
      successMessage:
        "0 giao dịch trừ tiền trùng lặp! Idempotency key đã biến các lượt phát lại retry nguy hiểm thành phản hồi cache an toàn.",
    },
    nodeExplanations: {
      "checkout-caller": {
        label: "API + Chốt chặn Idempotency Key",
        role: "Điều phối các thao tác ghi checkout (`maxRetries: 2`, exponential jitter) và khi `idempotencyEnabled` bật, khử trùng lặp các lượt retry qua `IdempotencyKeyStore`.",
        healthyBehavior:
          "Phát lại kết quả đã cache (`IDEMPOTENCY_HIT`) bất cứ khi nào một request được retry đã commit tác dụng phụ trước đó, giữ `duplicateSideEffects = 0`.",
        failureMode:
          "Khi `idempotencyEnabled: false`, các lượt retry giai đoạn muộn thực thi lại các lệnh ghi trên `ledger-api` và làm tăng `duplicateSideEffects`.",
        tuningTip:
          "Luôn gắn việc lưu trữ idempotency key vào *cùng* một giao dịch database cục bộ với dòng sổ cái để không bao giờ tồn tại khoảng hở crash giữa DB và cache.",
      },
      "ledger-api": {
        label: "Sổ cái ghi nợ (Charge Ledger)",
        role: "Kho giao dịch đầu cuối (`8` slot, độ trễ `~14 ms`, `35%` fault injection) thực thi các thay đổi trạng thái tài chính.",
        healthyBehavior:
          "Áp dụng mỗi request thanh toán logic duy nhất tối đa một lần, ngay cả khi phản hồi bị rớt nhất thời.",
        failureMode:
          "Gặp trừ tiền kép và sai lệch đối soát nếu bên gọi ở tầng trên retry mà thiếu chốt chặn idempotency được thực thi.",
        tuningTip:
          "Áp đặt ràng buộc `UNIQUE (merchant_id, idempotency_key)` ở ngay tầng database như tuyến phòng thủ đúng đắn cuối cùng.",
      },
    },
    quiz: {
      "idem-q1": {
        conceptTag: "Vòng đời Key phía Client",
        question:
          "Một người dùng bấm 'Thanh toán ngay', gặp timeout mạng, và mobile SDK tự động retry hai lần. Sau đó người dùng nhận ra mình muốn mua thêm một sản phẩm nữa và chủ động bấm 'Thanh toán ngay' lần nữa. Các giá trị `Idempotency-Key` nên được tạo ra như thế nào?",
        options: {
          a: {
            text: "Tạo một key UUIDv4 cho mỗi lượt thử checkout logic—dùng lại chính key đó xuyên suốt 2 lần retry tự động của SDK, và tạo một key hoàn toàn mới cho giao dịch mua lần hai có chủ đích của người dùng.",
          },
          b: {
            text: "Tạo một UUID ngẫu nhiên mới trên mỗi một lần thử HTTP retry.",
            whyWrong:
              "Đổi key ở mỗi lần retry phá hỏng hoàn toàn việc khử trùng lặp và gây trừ tiền ba lần.",
          },
          c: {
            text: "Dùng duy nhất `user_id` làm `Idempotency-Key` tĩnh mãi mãi.",
            whyWrong:
              "Dùng mình `user_id` sẽ chặn người dùng đó thực hiện giao dịch mua thứ hai cho tới khi key hết hạn.",
          },
          d: {
            text: "Để server tự sinh `Idempotency-Key` chỉ sau khi đã commit giao dịch trừ tiền.",
            whyWrong:
              "Nếu phản hồi bị rớt, client không bao giờ biết được key đó là gì để gửi kèm khi retry.",
          },
        },
        explanation:
          "Client nắm ranh giới ý định: một key cho mỗi hành động logic của người dùng, được lưu giữ xuyên suốt mọi lượt retry mạng của hành động đó.",
      },
      "idem-q2": {
        conceptTag: "Sai lệch Payload",
        question:
          "Một client gửi `Idempotency-Key: abc-123` với `{ amount: 50 }`, sau đó dính lỗi và gửi lại đúng `Idempotency-Key: abc-123` đó nhưng với `{ amount: 500 }`. Một API idempotent thiết kế tốt phải làm gì?",
        options: {
          a: {
            text: "So sánh mã băm (hash) của payload request với bản ghi key đã lưu và từ chối sự sai lệch bằng mã lỗi `422` / `409 Conflict`.",
          },
          b: {
            text: "Âm thầm trả về `200 OK` từ giao dịch `$50` trong khi lờ đi việc client tưởng mình vừa trừ `$500`.",
            whyWrong:
              "Âm thầm che giấu một request body bị biến đổi sẽ làm ẩn các lỗi nghiêm trọng ở client và sai lệch kế toán.",
          },
          c: {
            text: "Trừ thêm `$500` và ghi đè lên bản ghi `$50`.",
            whyWrong:
              "Ghi đè như vậy thực thi tới hai lần trừ tiền trên cùng một idempotency key.",
          },
          d: {
            text: "Tự động hoàn tiền `$450` mà không ghi nhật ký.",
            whyWrong:
              "Tự ý điều chỉnh tài chính mù quáng làm hỏng dấu vết kiểm toán (audit trail).",
          },
        },
        explanation:
          "Stripe và các đặc tả idempotency chuẩn lưu một mã băm mật mã của các tham số request và báo lỗi nếu một key bị dùng lại với tham số khác.",
      },
      "idem-q3": {
        conceptTag: "Giao dịch nguyên tử vs. Redis",
        question:
          "Vì sao việc commit dòng `idempotency_keys` bên trong **cùng một giao dịch ACID PostgreSQL** với lệnh insert `ledger_entries` an toàn hơn cập nhật Redis *sau khi* PostgreSQL đã commit?",
        options: {
          a: {
            text: "Nếu tiến trình crash trong khoảng thời gian sau khi PostgreSQL đã commit nhưng trước khi lệnh Redis `SET` hoàn tất, một lượt retry kế tiếp không thấy gì trong Redis và sẽ trừ tiền hai lần trên sổ cái.",
          },
          b: {
            text: "PostgreSQL không thể chạy cùng lúc với Redis trên cùng một mạng.",
            whyWrong:
              "Chúng chạy cạnh nhau bình thường; lỗ hổng nằm ở khoảng hở crash khi ghi kép không nguyên tử.",
          },
          c: {
            text: "Redis xóa key ngay lập tức sau mỗi lệnh `GET`.",
            whyWrong:
              "Lệnh đọc Redis không xóa key trừ khi bị đẩy ra (evicted) hoặc hết hạn.",
          },
          d: {
            text: "Unique index của PostgreSQL chạy mà không lưu bền vững xuống đĩa.",
            whyWrong:
              "PostgreSQL WAL lưu bền vững cả dòng sổ cái lẫn dòng idempotency một cách nguyên tử.",
          },
        },
        explanation:
          "Đặt bản ghi idempotency và thao tác ghi nghiệp vụ vào cùng một giao dịch ACID cục bộ sẽ triệt tiêu sự mất nhất quán do ghi kép (dual-write).",
      },
      "idem-q4": {
        conceptTag: "Bấm đúp đồng thời",
        question:
          "Hai request giống hệt nhau mang `Idempotency-Key: k1` đến đồng thời (cách nhau `0.1 ms`) từ một cú nhấp đúp trước khi giao dịch DB đầu tiên kịp hoàn tất. Làm sao ngăn race condition?",
        options: {
          a: {
            text: "Chiếm một khóa/dòng trạng thái `IN_PROGRESS` nguyên tử (`INSERT ... ON CONFLICT DO NOTHING` hoặc khóa ngắn) cho `k1` ngay lúc bắt đầu request; request thứ hai thấy `IN_PROGRESS` và trả về `409 Conflict` (hoặc chờ ngắn) thay vì thực thi hai lần.",
          },
          b: {
            text: "Kiểm tra `SELECT * FROM idempotency_keys WHERE key = 'k1'` không khóa, cả hai worker đều thấy 0 dòng và cùng đi tiếp song song.",
            whyWrong:
              "Kiểm tra `SELECT`-trước-`INSERT` không khóa cho phép cả hai luồng đồng thời đi qua và thực thi kép (lỗi TOCTOU).",
          },
          c: {
            text: "Trả về `200 OK` ngay lập tức cho request thứ hai với một phản hồi rỗng.",
            whyWrong:
              "Trả về `200 OK` trước khi request thứ nhất commit sẽ đánh lừa client nếu request thứ nhất sau đó bị rollback.",
          },
          d: {
            text: "Tắt khóa chính trên bảng sổ cái.",
            whyWrong:
              "Gỡ bỏ các ràng buộc duy nhất sẽ làm mất lớp an toàn ở tầng database.",
          },
        },
        explanation:
          "Các chuyển đổi trạng thái `IN_PROGRESS` nguyên tử (qua DB `UNIQUE` lock hoặc Redis `SET NX`) ngăn chặn các race condition TOCTOU khi người dùng bấm đúp đồng thời.",
      },
      "idem-q5": {
        conceptTag: "Các phương thức HTTP",
        question:
          "Trong ngữ nghĩa REST chuẩn, tổ hợp các phương thức HTTP nào được thiết kế để mang tính **idempotent tự nhiên** mà không đòi hỏi thêm header `Idempotency-Key` (giả sử ngữ nghĩa thay thế/xóa thông thường)?",
        options: {
          a: {
            text: "`GET`, `HEAD`, `PUT` và `DELETE`.",
          },
          b: {
            text: "`POST` và `PATCH` với các thao tác `increment` tương đối.",
            whyWrong:
              "`POST` tạo tài nguyên mới / kích hoạt hành động không idempotent, còn `increment` tương đối làm thay đổi trạng thái sau mỗi lần lặp lại.",
          },
          c: {
            text: "Chỉ có `POST`.",
            whyWrong:
              "`POST` được quy định rõ ràng là không idempotent trong các đặc tả HTTP.",
          },
          d: {
            text: "Không có—mọi phương thức HTTP đều thực thi tác dụng phụ hai lần khi retry.",
            whyWrong:
              "`GET`/`HEAD` là an toàn (chỉ đọc), và `PUT`/`DELETE` nhắm tới một trạng thái tài nguyên chuẩn tắc.",
          },
        },
        explanation:
          "RFC 9110 chỉ định `GET`/`HEAD` là an toàn và `PUT`/`DELETE` là idempotent; `POST` đòi hỏi hỗ trợ `Idempotency-Key` tường minh để retry an toàn.",
      },
    },
    realWorldUseCases: [
      {
        system: "Header `Idempotency-Key` của Stripe",
        scenario:
          "Mọi lệnh tạo `POST /v1/charges` hoặc `PaymentIntent` đều nhận một UUIDv4 `Idempotency-Key` do client cung cấp, lưu giữ trong 24 giờ kèm kiểm tra payload.",
        whyItFits:
          "Đảm bảo các phiên checkout trên mobile và server có thể retry an toàn khi rớt mạng mà không trừ tiền khách hàng hai lần.",
      },
      {
        system: "Kafka Consumers & Khử trùng lặp sổ cái thanh toán",
        scenario:
          "Các consumer sự kiện theo mô hình at-least-once chèn `(event_id)` vào bảng `processed_events` bên trong cùng giao dịch DB với lệnh cập nhật số dư tài khoản.",
        whyItFits:
          "Biến việc broker gửi lại thông điệp kiểu at-least-once sau khi consumer khởi động lại thành trạng thái tài chính tương đương xử lý đúng một lần (effectively-once).",
      },
    ],
    tradeOffs: {
      pros: [
        "Triệt tiêu các tác dụng phụ trùng lặp qua các lượt retry mạng, kết nối lại trên mobile và cơ chế gửi lại thông điệp at-least-once.",
        "Kết hợp gọn gàng với retry exponential-backoff mạnh mẽ để đem lại đồng thời cả độ sẵn sàng cao lẫn tính đúng đắn nghiêm ngặt.",
      ],
      cons: [
        "Phát sinh chi phí lưu trữ và vòng đời dọn dẹp theo TTL cho các key đã lưu và các payload phản hồi được cache.",
        "Đòi hỏi xử lý kỹ các race condition đồng thời `IN_PROGRESS`, sai lệch payload-hash và ranh giới hết hạn key.",
      ],
      useWhen:
        "Bất kỳ endpoint `POST`/RPC có thay đổi trạng thái nào (thanh toán, tạo đơn hàng, kích hoạt email/SMS, bộ nhận webhook) hoặc consumer hàng đợi at-least-once.",
      avoidWhen:
        "Các truy vấn chỉ đọc `GET` thuần túy hoặc các thao tác vốn đã idempotent tự nhiên qua lệnh `SET` vô điều kiện (`PUT` thay thế toàn bộ trạng thái).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `IdempotencyKeyStore` khử trùng lặp các ID request logic được retry bên trong `checkout-caller` một khi lần thử trước đã commit tác dụng phụ, phát ra `IDEMPOTENCY_HIT`.",
        "Khi `idempotencyEnabled: false`, các lượt retry sau lỗi muộn sẽ tăng `duplicateSideEffects` một cách xác định.",
      ],
      limitations: [
        "Mô hình hóa khử trùng lặp key trong bộ nhớ trên `checkout-caller` thay vì mô phỏng một bảng SQL `UNIQUE (idempotency_key)` tách biệt bên trong `ledger-api`.",
        "Không mô phỏng lỗi sai lệch payload `422`, lỗi bấm đúp đồng thời `409 IN_PROGRESS` hay cơ chế thu hồi key theo TTL 24 giờ.",
      ],
      disclaimer:
        "Mô hình trừu tượng DES phục vụ học tập minh họa việc ngăn chặn tác dụng phụ trùng lặp dưới retry; các hệ thống production phải lưu idempotency key nguyên tử cùng thao tác ghi đích trong kho lưu trữ bền vững.",
    },
    references: {
      "ref-stripe-idempotency": {
        title: "Designing Robust and Predictable APIs with Idempotency",
        note: "Bản thiết kế chuẩn công nghiệp cho idempotency key nguyên tử, băm payload và các điểm kiểm tra khôi phục sau crash.",
      },
      "ref-rfc-9110-idempotent": {
        title: "RFC 9110 — HTTP Semantics (Section 9.2.2 Idempotent Methods)",
        note: "Đặc tả chính thức về ngữ nghĩa các phương thức HTTP an toàn và idempotent.",
      },
    },
  },

  // =========================================================================
  // 64. Backpressure & Load Shedding
  // =========================================================================
  "t8-64-backpressure-and-load-shedding": {
    title: "Backpressure & Load Shedding (Áp lực ngược & Xả tải)",
    subtitle:
      "Đánh rơi sớm phần quá tải dư thừa để bảo toàn goodput và p95 latency dưới 95 ms",
    summary:
      "Quan sát việc xếp hàng không kiểm soát thổi phồng tail latency vượt 140 ms khi đợt quá tải 240 RPS đập vào gateway 181 RPS (`maxConcurrency: 4`, độ trễ `22 ms`), sau đó bật Load Shedding thích ứng theo tỷ lệ hàng đợi để xả bớt các lời gọi dư thừa (`minLoadShedCount: 3`) và khôi phục p95 latency được tiếp nhận `<= 95 ms`.",
    learningObjectives: [
      "Phân biệt **backpressure** (truyền tín hiệu bão hòa hàng đợi có giới hạn ngược lên tầng trên để làm chậm bên sản xuất) với **load shedding** (chủ động từ chối request dư thừa ngay tại cổng vào để bảo vệ SLO).",
      "Giải thích vì sao các hàng đợi sâu phá hủy **goodput** trong lúc quá tải: request chờ lâu hơn client timeout và bị đánh rơi *sau khi* đã đốt công sức server.",
      "Chứng minh cơ chế load shedding `maxQueueRatio: 0.35` giữ p95 latency được tiếp nhận của `shed-gateway` `<= 95 ms` ngay cả ở mức quá tải 240–280 RPS.",
    ],
    theorySections: {
      "bpls-queue-buildup-goodput": {
        heading: "Vì sao 'Xếp hàng tất cả' làm sụp đổ Goodput dưới quá tải",
        summary:
          "Khi tốc độ đến vượt quá năng lực phục vụ (`240 RPS > ~181 RPS`), một hàng đợi sâu chỉ biến mọi request được tiếp nhận thành một lần chờ đợi độ trễ cao chậm chạp.",
        body: "Tại `shed-gateway`, 4 slot concurrency với thời gian xử lý trung bình `22 ms` duy trì thông lượng tối đa `4 / 0.022 ≈ 181 RPS`. Khi một đợt tăng tải đẩy vào `240 RPS` (`Gateway (Queue All)`), hàng đợi `25` slot đầy tới trần (`25 / 181 ≈ 138 ms` trễ xếp hàng *cộng* `22 ms` xử lý *cộng* độ trễ `db-core` = `>160 ms` p95!), và một khi đầy hẳn sẽ tràn mù quáng dưới dạng `queue_overflow`. Trên các server production thực tế có hàng đợi khổng lồ, request phải chờ hàng giây vượt quá deadline của client—nghĩa là server đạt gần như **0 goodput hữu ích** trong khi vẫn đốt 100% CPU trên những kết nối đã bị bỏ rơi.",
        keyPoints: [
          "Theo Định luật Little (`W = L / λ`), để chiều dài hàng đợi `L` phình to không kiểm soát sẽ thổi phồng thời gian chờ `W` tỷ lệ thuận cho *mọi* người dùng.",
          "**Backpressure** báo hiệu cho bên gọi hoặc bên sản xuất ở tầng trên (qua cơ chế đưa cửa sổ TCP về 0, HTTP 429/503 hoặc các kênh async có giới hạn) để giảm tốc.",
          "Khi không thể làm chậm người dùng cuối bên ngoài (như các đợt bùng nổ lưu lượng lan truyền), các edge server buộc phải **xả tải (shed load)** thay vì xếp hàng vô tận.",
        ],
      },
      "bpls-load-shedding-lifo-priority": {
        heading: "Load Shedding thích ứng, Phân tầng ưu tiên và Hàng đợi LIFO",
        summary:
          "Từ chối sớm các request dư thừa hoặc độ ưu tiên thấp giúp giữ hàng đợi hoạt động luôn nông để mọi request được tiếp nhận đều hoàn tất trong SLO độ trễ.",
        body: "Bật `Load Shedding` trên `shed-gateway` sẽ đặt một chốt chặn hàng đợi tại `maxQueueRatio = 0.35` (`~9` trên `25` slot hàng đợi). Ngay khi độ sâu hàng đợi vượt ngưỡng `35%`, các request đi vào bị xả bỏ sạch sẽ (`LOAD_SHED`) chỉ trong ~3 ms thay vì nhồi đầy hàng đợi lên 25! Điều đó chặn trần thời gian chờ hàng đợi xấu nhất quanh `9 / 181 ≈ 50 ms`, khôi phục p95 latency được tiếp nhận xuống thoải mái dưới `95 ms`! Trong production, kỹ sư kết hợp xả tải theo tỷ lệ hàng đợi với **xả tải theo độ ưu tiên** (đánh rơi lưu lượng phân tích/prefetch chạy nền trước khi đụng tới thanh toán checkout) và **xếp hàng LIFO (CoDel)** khi quá tải để các request mới nhất sống sót thay vì mọi request cùng hết hạn.",
        keyPoints: [
          "Load shedding biến một sự cố sập 100% (mọi người đều timeout ở >1,500 ms) thành dịch vụ phục vụ một phần êm dịu (75% thành công ở <= 95 ms p95; 25% fail-fast trong ~3 ms).",
          "Xả tải theo độ ưu tiên bảo vệ các luồng tạo doanh thu (`checkout`, `auth`) bằng cách đánh rơi các endpoint giá trị thấp (`recommendations`, `telemetry`) trước tiên.",
          "Không bao giờ retry các lỗi load-shed `503` một cách hung hãn mà thiếu backoff—nếu không client sẽ biến lưu lượng bị xả thành bão retry.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Số lượt xả & p95 được tiếp nhận",
    },
    guidedSteps: {
      "bpls-step-1": {
        title: "Quan sát phình hàng đợi ở 240 RPS khi không có Load Shedding",
        instruction:
          "Chạy mô phỏng ở mức mặc định 240 RPS với `Load Shedding` OFF (`Gateway (Queue All)`) và để hơn 30 request hoàn tất.",
        recommendedAction:
          "Kiểm tra Queue Depth (leo sát mức 25/25) và p95 latency (vọt cao hơn hẳn 95 ms lên ~150+ ms).",
        observationPrompt:
          "Vì `240 RPS` vượt quá năng lực `~181 RPS` của `shed-gateway` (`4 slot / 22 ms`), toàn bộ 25 slot hàng đợi bị nhồi chặt và kéo p95 latency vượt xa 95 ms!",
      },
      "bpls-step-2": {
        title: "Bật Load Shedding theo tỷ lệ hàng đợi",
        instruction:
          "Bật `Load Shedding` ON (`Gateway + Load Shed`, `maxQueueRatio: 0.35`), nhấn Reset và chạy ở 240 RPS qua hơn 30 request.",
        recommendedAction:
          "Bật Load Shedding, reset số liệu và theo dõi `Load Shed Count` cùng p95 latency.",
        observationPrompt:
          "`shed-gateway` chặn trần hàng đợi quanh ~9 request (`35%` của `25`), phát ra `LOAD_SHED` (>= 3) cho lưu lượng dư đến thêm và kéo tụt p95 latency được tiếp nhận xuống dưới 95 ms!",
      },
      "bpls-step-3": {
        title: "So sánh dưới tải bình thường (140 RPS) vs. Đỉnh cực đoan (280 RPS)",
        instruction:
          "Thử nghiệm 140 RPS (`< 181 RPS`) và 280 RPS (`>> 181 RPS`) với Load Shedding ON.",
        recommendedAction:
          "Quan sát 0 lượt xả tải ở 140 RPS và p95 ổn định dưới 95 ms ngay cả dưới quá tải 280 RPS.",
        observationPrompt:
          "Load shedding nằm yên bất động trong lưu lượng bình thường (140 RPS) và chỉ tự động kích hoạt khi tắc nghẽn đe dọa SLO độ trễ.",
      },
    },
    experiments: {
      "bpls-exp-p95-collapse-recovery": {
        title: "p95 Latency giữa Queue-All vs. Load-Shedding ở 240 RPS",
        hypothesis:
          "Bật `Load Shedding` (`maxQueueRatio: 0.35`) ở 240 RPS giới hạn độ sâu hàng đợi ở ~9 thay vì 25, giảm p95 latency được tiếp nhận từ >140 ms xuống dưới 95 ms.",
        controlsToAdjust: [
          "RPS -> 240",
          "So sánh Load Shedding -> OFF vs. ON",
        ],
        expectedObservation:
          "Khi Load Shedding OFF, hàng đợi chạm 25 và p95 leo vượt 140 ms; khi Load Shedding ON, `loadShedCount >= 3` và p95 giữ thoải mái <= 95 ms.",
        takeaway:
          "Hàng đợi giới hạn nông + xả tải sớm là tuyến phòng thủ đáng tin cậy duy nhất chống lại sự sụp đổ độ trễ theo Định luật Little trong lúc quá tải kéo dài.",
      },
      "bpls-exp-extreme-surge": {
        title: "Bảo vệ Core Store dưới quá tải 280 RPS",
        hypothesis:
          "Ngay cả ở 280 RPS (`+55%` trên năng lực gateway), Load Shedding giữ `db-core` hoàn toàn không bị nghẽn và p95 latency được tiếp nhận phẳng dưới 95 ms.",
        controlsToAdjust: ["RPS -> 280", "Load Shedding -> ON"],
        expectedObservation:
          "`shed-gateway` hấp thụ đợt tăng tải bằng cách xả bỏ ngay ~35% lưu lượng dư đến, trong khi các lời gọi được tiếp nhận đi qua `db-core` mượt mà trong ~8 ms.",
        takeaway:
          "Goodput được giữ tối đa gần ~180 req/s bất kể đỉnh quá tải phình to đến mức nào.",
      },
    },
    challenge: {
      title: "Bảo toàn p95 Latency dưới 95 ms khi quá tải",
      prompt:
        "Bật Load Shedding trên `shed-gateway` trong đợt tăng tải quá mức sao cho có ít nhất 30 request hoàn tất, ít nhất 3 request dư bị xả (`loadShedCount >= 3`) và p95 latency giữ ở `<= 95 ms`.",
      hints: [
        "Giữ RPS ở mức mặc định quá tải (240 hoặc 200/280 RPS) để độ sâu hàng đợi vượt ngưỡng 35% và kích hoạt xả tải.",
        "Bật `Load Shedding` ON và nhấn Reset để xóa các mẫu độ trễ >95 ms của chế độ Queue-All trước đó.",
      ],
      successMessage:
        "Đã chế ngự quá tải! Xả tải sớm giúp hàng đợi luôn nông và bảo toàn p95 latency <= 95 ms cho lưu lượng được tiếp nhận.",
    },
    nodeExplanations: {
      "shed-gateway": {
        label: "Gateway + Load Shedder",
        role: "Gateway tiếp nhận (`4` slot, độ trễ `~22 ms`, `maxQueueDepth: 25`) thực hiện xả bỏ lưu lượng đến dưới dạng `LOAD_SHED` ngay khi mức chiếm dụng hàng đợi chạm `35%` lúc bật tính năng.",
        healthyBehavior:
          "Tiếp nhận tự do lưu lượng dưới `~181 RPS` và xả bỏ phần dư trên mức hàng đợi `9/25` trong lúc quá tải để p95 được tiếp nhận giữ `<= 95 ms`.",
        failureMode:
          "Khi tắt load shedding, toàn bộ 25 slot hàng đợi bị nhồi chặt trong lúc quá tải, thổi phồng p95 latency vượt `140–170 ms` trước khi tràn.",
        tuningTip:
          "Dùng các bộ giới hạn độ trễ/concurrency thích ứng (như Netflix Concurrency Limits hoặc Envoy adaptive concurrency) + header độ ưu tiên thay vì chỉ dựa vào ngưỡng % CPU tĩnh.",
      },
      "db-core": {
        label: "Core Store",
        role: "Database đầu cuối (`8` slot, độ trễ hằng số `8 ms`) phục vụ các request được tiếp nhận phía sau `shed-gateway`.",
        healthyBehavior:
          "Xử lý mọi truy vấn được tiếp nhận trong 8 ms với dư địa concurrency dồi dào vì `shed-gateway` giới hạn lưu lượng đầu vào.",
        failureMode:
          "Nếu một gateway không xả tải hoặc hàng đợi quá cỡ chuyển tiếp mù quáng các truy vấn đã hết hạn timeout, `db-core` sẽ đốt IOPS cho những phiên người dùng đã rời bỏ.",
        tuningTip:
          "Truyền header `X-Request-Deadline` xuống thành `statement_timeout` trong SQL để `db-core` hủy ngay bất kỳ truy vấn nào mà người gọi đã ngắt kết nối.",
      },
    },
    quiz: {
      "bpls-q1": {
        conceptTag: "Sụp đổ Goodput",
        question:
          "Vì sao việc tăng hàng đợi HTTP request của một gateway từ `20` slot lên `5,000` slot thực chất lại **làm tệ hơn** quá trình hồi phục sự cố trong một đợt tăng tải 2x?",
        options: {
          a: {
            text: "Hàng đợi 5,000 slot thổi phồng thời gian chờ vượt xa client timeout, ép các worker đốt 100% CPU xử lý các request đã bị bỏ rơi (sụp đổ goodput) trong khi retry bồi thêm gánh nặng cho hàng đợi.",
          },
          b: {
            text: "Các HTTP server tự động giảm một nửa tần số CPU khi kích thước hàng đợi vượt quá 100.",
            whyWrong:
              "Tần số CPU giữ nguyên; sự sụp đổ bắt nguồn từ thời gian chờ theo Định luật Little vượt quá deadline của client.",
          },
          c: {
            text: "Các hàng đợi lớn chuyển đổi phản hồi `200 OK` thành `304 Not Modified`.",
            whyWrong:
              "Độ sâu hàng đợi không làm thay đổi mã trạng thái caching.",
          },
          d: {
            text: "Các hàng đợi lớn hơn 100 vô hiệu hóa kiểm soát luồng TCP.",
            whyWrong:
              "Kích thước hàng đợi tầng ứng dụng tách biệt với cửa sổ nhận TCP.",
          },
        },
        explanation:
          "Các hàng đợi sâu nhốt server trong đống công việc thây ma (`metastable failure`): mọi slot đều tiêu tốn để phục vụ những bên gọi đã timeout từ hàng phút trước.",
      },
      "bpls-q2": {
        conceptTag: "Backpressure vs. Load Shedding",
        question:
          "Sự khác biệt vận hành cốt lõi giữa **Backpressure** và **Load Shedding** là gì?",
        options: {
          a: {
            text: "Backpressure báo hiệu cho *các producer hợp tác ở tầng trên* giảm tốc phát sinh tải (ví dụ kiểm soát luồng Kafka/TCP), còn Load Shedding *chủ động đánh rơi các request dư thừa/ưu tiên thấp* tại cổng vào khi nhu cầu đến không thể tạm dừng.",
          },
          b: {
            text: "Backpressure xóa các dòng database còn Load Shedding mở rộng thêm nhân CPU.",
            whyWrong:
              "Không cơ chế nào xóa dữ liệu đã lưu hay cấp phát thêm cloud VM.",
          },
          c: {
            text: "Load Shedding chỉ chạy trong trình duyệt, còn Backpressure chỉ chạy trên DNS server.",
            whyWrong:
              "Cả hai đều là cơ chế kiểm soát tắc nghẽn cốt lõi ở tầng backend/gateway.",
          },
          d: {
            text: "Backpressure đòi hỏi đánh rơi 100% lưu lượng trong điều kiện tải bình thường.",
            whyWrong:
              "Backpressure chỉ kích hoạt khi các bộ đệm phía dưới tiệm cận ngưỡng dung lượng.",
          },
        },
        explanation:
          "Các pipeline nội bộ (xử lý luồng, batch ETL) dùng backpressure để hãm các producer tầng trên; các gateway internet công khai buộc phải xả tải vì trình duyệt bên ngoài không tuân theo TCP backpressure xuyên qua các CDN.",
      },
      "bpls-q3": {
        conceptTag: "LIFO / CoDel",
        question:
          "Trong lúc quá tải kéo dài khi tồn tại một hàng đợi nhỏ có giới hạn, vì sao các hệ thống như **CoDel** hay lập lịch **LIFO (Vào sau, Ra trước)** lại nâng cao đáng kể goodput thành công so với FIFO?",
        options: {
          a: {
            text: "Dưới FIFO, những mục cũ nhất ở đầu hàng có khả năng đã timeout rồi—phục vụ các lượt mới đến trước (LIFO) hoặc đánh rơi các mục quá hạn ở đầu hàng đảm bảo worker phục vụ những bên gọi còn đang sống.",
          },
          b: {
            text: "LIFO xóa transaction log của database để tiết kiệm dung lượng đĩa.",
            whyWrong:
              "Cơ chế lập lịch hàng đợi ảnh hưởng đến thứ tự điều phối request, không ảnh hưởng tới WAL lưu trữ.",
          },
          c: {
            text: "FIFO ép mọi request phải thực thi hai lần.",
            whyWrong:
              "FIFO thực thi request một lần theo thứ tự đến, điều không may lại ưu tiên các request cũ nhất lúc bão hòa.",
          },
          d: {
            text: "LIFO đảm bảo dung lượng vô hạn mà không bao giờ phải đánh rơi request nào.",
            whyWrong:
              "Các mục quá hạn dư thừa ở cuối hoặc đầu hàng hết hạn vẫn phải bị đánh rơi.",
          },
        },
        explanation:
          "Khi tốc độ đến vượt tốc độ phục vụ, FIFO khiến mọi mục xếp hàng đều chịu độ trễ tối đa và cùng timeout; LIFO/CoDel giữ lại các request tươi mới nằm trong deadline.",
      },
      "bpls-q4": {
        conceptTag: "Xả tải theo độ ưu tiên",
        question:
          "Một API gateway thương mại điện tử chạm ngưỡng bão hòa 95% trong đợt flash sale. Chính sách **Priority Load Shedding** nào tối đa hóa tính liên tục kinh doanh?",
        options: {
          a: {
            text: "Xả các request mức độ thiết yếu thấp trước (tín hiệu analytics, gợi ý cá nhân hóa, prefetch) trong khi giữ lại các slot còn lại cho lưu lượng `checkout` và `payment`.",
          },
          b: {
            text: "Đánh rơi `POST /checkout` trước tiên vì các request checkout tốn nhiều CPU hơn một chút so với analytics.",
            whyWrong:
              "Đánh rơi lưu lượng checkout mang lại doanh thu cốt lõi để phục vụ các ping analytics sẽ hủy hoại giá trị kinh doanh.",
          },
          c: {
            text: "Đánh rơi ngẫu nhiên 50% mọi gói tin TCP ngay tại driver card mạng mà không phân biệt route.",
            whyWrong:
              "Đánh rơi gói tin mù quáng giết chết các phiên checkout đang xử lý dở và kích hoạt retry TCP/HTTP hung hãn.",
          },
          d: {
            text: "Tắt health check và định tuyến toàn bộ về một node duy nhất.",
            whyWrong:
              "Dồn toàn bộ quá tải vào một node sẽ làm nó sập ngay lập tức.",
          },
        },
        explanation:
          "Xả tải phân tầng theo độ thiết yếu (như thẻ *criticality* của Google) đảm bảo các luồng người dùng cốt lõi tiếp tục vận hành mượt mà ngay cả khi tổng lưu lượng vượt quá năng lực.",
      },
      "bpls-q5": {
        conceptTag: "Rate Limit vs. Load Shedding",
        question:
          "Vì sao một **Rate Limiter theo từng tenant** đứng một mình không thể bảo vệ được service nếu 10,000 tenant hợp lệ *khác nhau* cùng gửi 10% hạn mức cho phép của họ vào đúng cùng một giây?",
        options: {
          a: {
            text: "Mỗi tenant đơn lẻ đều vượt qua khâu kiểm tra hạn mức riêng, nhưng tổng cộng dồn (`10,000 × quota/10`) vẫn vượt quá năng lực toàn cụm—đòi hỏi phải có Load Shedding toàn cục dựa trên hàng đợi/độ trễ server.",
          },
          b: {
            text: "Rate limiter theo tenant ngừng hoạt động mỗi khi số lượng tenant vượt quá 1,000.",
            whyWrong:
              "Chúng vẫn thực thi giới hạn từng tenant chính xác, đó chính là lý do khiến quá tải cộng dồn vẫn lọt qua được.",
          },
          c: {
            text: "Các tenant dùng chung một gateway tự động gộp lại thành một Leaky Bucket duy nhất.",
            whyWrong:
              "Các key theo từng tenant áp đặt các bucket độc lập cho mỗi tenant.",
          },
          d: {
            text: "Load shedding chỉ bảo vệ được các hệ thống monolith một tenant.",
            whyWrong:
              "Load shedding bảo vệ sức khỏe toàn cục của server trước *bất kỳ* tổ hợp tenant nào.",
          },
        },
        explanation:
          "Rate limiting giới hạn *tính công bằng theo từng bên gọi*; load shedding giới hạn *khả năng sống còn toàn cục của server* dựa trên độ bão hòa hàng đợi/concurrency trực tiếp.",
      },
    },
    realWorldUseCases: [
      {
        system: "Amazon Load Shedding & Priority Criticality Tiers",
        scenario:
          "Các frontend gateway gắn thẻ cho lời gọi (`CRITICAL_PLUS` checkout so với `SHEDDABLE` telemetry/recommendations) và xả bỏ các tầng thấp hơn khi thời gian chờ hàng đợi hoặc CPU tăng cao.",
        whyItFits:
          "Giữ cho luồng mua hàng cốt lõi chạy ở độ trễ <100 ms trong các đợt tăng tải Prime Day ngay cả khi các widget phụ bị suy giảm êm dịu.",
      },
      {
        system: "Envoy Adaptive Concurrency & Netflix Concurrency Limits",
        scenario:
          "Điều chỉnh động mức concurrency đang chạy tối đa (`Little's Law` + theo dõi gradient độ trễ) và xả phần dư ngay lập tức bằng `503`.",
        whyItFits:
          "Ngăn chặn tự động tình trạng sụp đổ hàng đợi metastable mà không cần các ngưỡng RPS tĩnh cứng nhắc dễ gãy.",
      },
    ],
    tradeOffs: {
      pros: [
        "Bảo toàn tail latency dưới 100 ms và goodput bền vững tối đa cho các request được tiếp nhận trong lúc quá tải cực đoan.",
        "Ngăn công việc thây ma trên các lời gọi đã timeout và bảo vệ database tầng dưới (`db-core`) khỏi bão hòa dây chuyền.",
      ],
      cons: [
        "Chủ động từ chối một tỷ lệ các request hợp lệ trong các đợt tăng vọt (`503` / `LOAD_SHED`), đòi hỏi UX phía client khéo léo hoặc phân tầng ưu tiên.",
        "Các ngưỡng tỷ lệ hàng đợi tĩnh phải được tinh chỉnh song hành với độ trễ xử lý để các micro-burst ngắn bình thường không bị xả nhầm quá sớm.",
      ],
      useWhen:
        "Vận hành bất kỳ ingress gateway, microservice hay database proxy nhạy cảm với độ trễ nào phải đối mặt với các đợt tăng vọt lưu lượng khó lường.",
      avoidWhen:
        "Các batch pipeline ngoại tuyến bền vững nơi việc trì hoãn hoàn thành trong một message queue bất đồng bộ (`Track 05`) chấp nhận được thay vì đánh rơi các HTTP request.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `shouldShedLoad` kích hoạt trên `shed-gateway` bất cứ khi nào `queue.size / queue.capacity >= 0.35` (`~9 / 25` slot), kết thúc ngay các request bị xả dưới dạng `load_shed`.",
        "Mô hình hóa tiếp nhận FIFO một tầng mà không phân tách các lớp độ ưu tiên (`CRITICAL` so với `SHEDDABLE`).",
      ],
      limitations: [
        "Không mô phỏng thứ tự hàng đợi CoDel/LIFO hay các giới hạn concurrency gradient độ trễ thích ứng (`AIMD`).",
        "Không mô hình hóa các vòng lặp retry của client phản ứng lại phản hồi load-shed `503`.",
      ],
      disclaimer:
        "Mô phỏng DES phục vụ học tập minh họa kiểm soát độ sâu hàng đợi theo Định luật Little qua load shedding theo ngưỡng; các hệ thống production bổ sung thêm các tầng độ thiết yếu của request và truyền dẫn deadline.",
    },
    references: {
      "ref-aws-load-shedding": {
        title: "Using Load Shedding to Avoid Overload",
        note: "Tài liệu thiết yếu về sụp đổ goodput, hàng đợi LIFO, các tầng độ thiết yếu và xả tải nhận biết deadline.",
      },
      "ref-sre-handling-overload": {
        title: "Site Reliability Engineering — Chapter 21: Handling Overload",
        note: "Bao quát giới hạn theo khách hàng, điều tiết phía client, xả tải theo độ thiết yếu và cân nhắc giữa xả tải với retry.",
      },
    },
  },
};
