import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_10_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 73. Session Authentication
  // =========================================================================
  "t10-73-session-authentication": {
    title: "Session Authentication (Xác thực bằng Session)",
    subtitle:
      "Định danh session mờ (opaque), các cờ bảo mật cookie, store dùng chung và thu hồi tức thì",
    summary:
      "So sánh session lưu trên RAM cục bộ của một node với session store Redis dùng chung qua nhiều bản sao API, kiểm chứng lớp phòng thủ cookie HttpOnly/SameSite và thử nghiệm thu hồi session tức thì phía server.",
    learningObjectives: [
      "Giải thích vì sao opaque server-side session không làm lộ bất kỳ thuộc tính người dùng nào trên đường truyền và cho phép vô hiệu hóa tức thì từ phía server.",
      "Chứng minh cách session lưu trong bộ nhớ cục bộ của từng instance thất bại dưới cân bằng tải ngang trừ khi được hậu thuẫn bởi store dùng chung (như Redis) hoặc sticky routing.",
      "Cấu hình `HttpOnly`, `Secure`, `SameSite` và xoay vòng session ID khi đăng nhập để chặn đánh cắp cookie qua XSS và tấn công session fixation.",
    ],
    theorySections: {
      "sess-stateful-architecture": {
        heading: "Opaque Session có trạng thái & Mở rộng theo chiều ngang",
        summary:
          "Một cookie mờ ánh xạ tới trạng thái session có thẩm quyền lưu phía server—giúp đăng xuất và thu hồi diễn ra ngay lập tức.",
        body: "Trong **Session Authentication**, sau khi xác minh thông tin đăng nhập, server tạo một `sessionId` ngẫu nhiên mật mã học >= 128 bit, lưu `{ userId, role, issuedAt, expiresAt }` vào store phía server và trả về `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax`. Cookie này **không mang bất kỳ claim có nghĩa nào**—chỉ là một khóa tra cứu mờ (opaque lookup key). Khi scale ngang vượt quá một server (`api-1` + `api-2`), việc lưu session trong RAM cục bộ của tiến trình sẽ gãy trừ khi bạn thêm sticky LB session (vẫn mất phiên đăng nhập khi deploy/crash) hoặc tập trung hóa session vào một cụm in-memory như **Redis** hoặc PostgreSQL.",
        keyPoints: [
          "Thu hồi tức thì: xóa hoặc đánh dấu session đã thu hồi trong Redis sẽ chặn kẻ tấn công ngay ở HTTP request kế tiếp.",
          "Luôn tái tạo/xoay vòng session ID khi đăng nhập hoặc nâng quyền để vô hiệu hóa **Session Fixation**.",
          "Dưới tải cao, session store trở thành dependency đọc nóng—hãy giữ payload session thật gọn nhẹ và cache/shard Redis an toàn.",
        ],
      },
      "sess-cookie-flags": {
        heading: "Các cờ bảo mật Cookie & Ranh giới trình duyệt",
        summary:
          "Bảo mật trên trình duyệt phụ thuộc vào việc kết hợp chặt chẽ các thuộc tính cookie HttpOnly, Secure và SameSite.",
        body: "Trình duyệt tự động đính kèm cookie trên các request khớp origin, vừa tiện lợi vừa tiềm ẩn rủi ro: **`HttpOnly`** chặn JavaScript đọc `document.cookie` (giảm nhẹ rò rỉ token qua XSS thông thường, dù XSS vẫn có thể phát đi lời gọi `fetch` đã xác thực từ chính trang đó); **`Secure`** cấm truyền qua HTTP không mã hóa; **`SameSite=Lax`** (hoặc `Strict`) chặn các form POST liên trang đính kèm session cookie, giảm thiểu CSRF kinh điển. Hãy dùng stateful session cho web app phía sau BFF/gateway nơi cần đăng xuất tức thì và header nhẹ; tránh dùng khi xây dựng third-party API tách rời đa domain không thể chia sẻ store tập trung.",
        keyPoints: [
          "Opaque cookie không rò rỉ user ID nội bộ, vai trò hay địa chỉ email xuống trình duyệt.",
          "Stateful session đòi hỏi một chặng mạng nhanh (ví dụ tra cứu Redis <1 ms) trên các request cần xác thực.",
          "Kết hợp `SameSite=Lax` với anti-CSRF token tường minh trên các route thay đổi trạng thái để phòng thủ theo chiều sâu.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "So sánh RAM cục bộ vs Redis dùng chung",
        "Đăng nhập trên api-1 (xoay vòng session ID)",
        "Định tuyến request qua api-2",
        "Thu hồi session tức thì",
      ],
      challengeTargetSummary:
        "Chuyển sang Shared Redis Store, đăng nhập trên api-1, xác nhận api-2 chấp nhận session, sau đó thu hồi và kiểm chứng mã từ chối 401.",
    },
    guidedSteps: {
      "sess-step-1": {
        title: "Quan sát lỗi RAM cục bộ trên api-2",
        instruction:
          "Chọn `Local api-1 RAM`, nhấn `1. Login on api-1`, sau đó nhấn `2. Send Request -> api-2`.",
        recommendedAction:
          "Chuyển sang `Local api-1 RAM`, Login, rồi Send Request -> api-2.",
        observationPrompt:
          "`api-2` từ chối session hợp lệ với mã 401 vì RAM của `api-1` bị cô lập.",
      },
      "sess-step-2": {
        title: "Bật Shared Redis Store giữa các bản sao",
        instruction:
          "Chọn `Shared Redis Store`, đăng nhập trên `api-1`, rồi gửi một request tới `api-2`.",
        recommendedAction:
          "Nhấn `Shared Redis Store`, `1. Login on api-1`, rồi `2. Send Request -> api-2`.",
        observationPrompt:
          "`api-2` đọc dữ liệu từ Redis và chấp nhận request gọn gàng (`200`).",
      },
      "sess-step-3": {
        title: "Kiểm chứng thu hồi tức thì phía Server",
        instruction:
          "Nhấn `3. Revoke Session & Re-test` để vô hiệu hóa ngay lập tức session đang hoạt động.",
        recommendedAction: "Nhấn `3. Revoke Session & Re-test`.",
        observationPrompt:
          "Request ngay sau đó thất bại (`401`) vì quyền thu hồi mang tính tối hậu phía server.",
      },
    },
    experiments: {
      "sess-exp-fixation": {
        title: "Xoay vòng Cookie trước đăng nhập chặn đứng Session Fixation",
        hypothesis:
          "Việc đăng nhập thay thế `sid-anon-0` trước đăng nhập bằng `sid-auth-1` mới cấp nên bất kỳ cookie cài cắm sẵn nào cũng không thể chiếm quyền session đã xác thực.",
        controlsToAdjust: [
          "Reset",
          "Login on api-1",
          "So sánh Pre-login ID vs Browser Cookie Jar",
        ],
        expectedObservation:
          "ID trước đăng nhập vẫn là `sid-anon-0` trong khi cookie đã xác thực chuyển thành `sid-auth-1`.",
        takeaway:
          "Luôn gọi `session.regenerate()` khi chuyển tiếp từ trạng thái ẩn danh sang đã xác thực.",
      },
      "sess-exp-store-outage": {
        title: "Đánh đổi: Phụ thuộc Redis tập trung vs Khả năng mở rộng ngang",
        hypothesis:
          "Đưa session ra khỏi RAM của `api-1` sang Redis sửa được lỗi định tuyến đa node nhưng khiến tính sẵn sàng của Redis trở thành điều kiện sống còn cho các route cần xác thực.",
        controlsToAdjust: [
          "So sánh Local api-1 RAM vs Shared Redis Store qua api-2",
        ],
        expectedObservation:
          "Store dùng chung hợp nhất `api-1` và `api-2`, đòi hỏi Redis HA (Sentinel/Cluster) trên production.",
        takeaway:
          "Mọi kiến trúc stateful session đều cần tầng lưu trữ session có tính sẵn sàng cao.",
      },
    },
    failureScenarios: {
      "sess-fail-sticky-restart": {
        title: "Đăng xuất hàng loạt khi Rolling Deploy với Session lưu RAM cục bộ",
        trigger:
          "Các node API lưu session trong bộ nhớ tiến trình cục bộ không có Redis; autoscaling hoặc rolling deploy thay thế một nửa cụm.",
        impact:
          "Người dùng bị định tuyến sang pod mới đột ngột mất phiên đăng nhập (`401`) ngay giữa quy trình thanh toán.",
        mitigation:
          "Tách trạng thái session ra ngoài cụm Redis có replication hoặc store cookie đã mã hóa/ký số.",
      },
      "sess-fail-fixation": {
        title: "Session Fixation khi Session ID không được xoay vòng lúc đăng nhập",
        trigger:
          "Kẻ tấn công cài cắm một session ID trước đăng nhập đã biết vào trình duyệt nạn nhân và server nâng cấp chính ID đó sau khi đăng nhập.",
        impact:
          "Kẻ tấn công dùng chung session vừa xác thực của nạn nhân mà không cần biết mật khẩu.",
        mitigation:
          "Luôn cấp một session ID mới có entropy cao khi đăng nhập, xác thực MFA hoặc thay đổi vai trò.",
      },
    },
    challenge: {
      title: "Chứng minh định tuyến Session dùng chung & Thu hồi tức thì",
      prompt:
        "Sử dụng `Shared Redis Store` để đăng nhập trên `api-1`, gọi thành công trên `api-2`, rồi thu hồi session để các request tiếp theo bị từ chối ngay lập tức.",
      hints: [
        "Nhấn `Shared Redis Store` -> `1. Login on api-1` -> `2. Send Request -> api-2` -> `3. Revoke Session & Re-test`.",
      ],
      successMessage:
        "Đã kiểm chứng kiến trúc Session! Định tuyến đa bản sao và thu hồi tức thì hoạt động hoàn hảo.",
    },
    nodeExplanations: {
      browser: {
        label: "Kho Cookie trình duyệt",
        role: "Lưu trữ opaque `sid` cookie được bảo vệ bởi `HttpOnly`, `Secure` và `SameSite=Lax`.",
        healthyBehavior:
          "Tự động gửi `sid` trên các HTTPS request cùng site mà không để lộ ra JavaScript.",
        failureMode:
          "Thiếu `HttpOnly` làm lộ `sid` cho script XSS; thiếu `SameSite` mở rộng bề mặt tấn công CSRF.",
        tuningTip:
          "Đặt tiền tố `__Host-` cho cookie nhạy cảm để khóa `Secure`, `Path=/` và ngăn chèn cookie từ subdomain.",
      },
      "session-store": {
        label: "Session Store dùng chung (Redis)",
        role: "Bảng tra cứu tập trung độ trễ thấp ánh xạ khóa `sid` mờ tới danh tính người dùng và trạng thái thu hồi.",
        healthyBehavior:
          "Trả lời lệnh `GET sid` trong <1 ms trên toàn bộ bản sao API (`api-1`, `api-2`).",
        failureMode:
          "Store RAM trên một node thất bại giữa các bản sao; Redis không có replication trở thành điểm lỗi đơn (SPOF).",
        tuningTip:
          "Dùng cơ chế gia hạn TTL trượt và lưu chỉ mục `userId -> sessionIds` để hỗ trợ tính năng 'Đăng xuất khỏi mọi thiết bị'.",
      },
    },
    quiz: {
      "sess-q1": {
        conceptTag: "thu hồi",
        question:
          "Ưu điểm vận hành nổi bật của stateful server-side session so với JWT phi trạng thái thuần túy là gì?",
        options: {
          a: {
            text: "Các session bị xâm phạm hoặc người dùng đã đăng xuất có thể bị thu hồi tức thì trên store phía server trước khi hết hạn tự nhiên.",
          },
          b: {
            text: "Stateful session không tốn bất kỳ lượt tra cứu mạng hay bộ nhớ nào trên server.",
            whyWrong:
              "Stateful session VẪN cần tra cứu session store trên mỗi request.",
          },
          c: {
            text: "Cookie hoạt động tự động xuyên qua các mobile SDK bên thứ ba không liên quan mà không cần HTTPS.",
            whyWrong:
              "Cookie chủ yếu là cơ chế nguyên thủy của trình duyệt và bắt buộc dùng HTTPS (`Secure`).",
          },
          d: {
            text: "Session lưu mật khẩu dạng plaintext bên trong localStorage của trình duyệt.",
            whyWrong:
              "Không bao giờ lưu mật khẩu trong bộ nhớ trình duyệt; cookie chỉ giữ các ID mờ.",
          },
        },
        explanation:
          "Vì server nắm giữ bản ghi session, việc xóa nó trong Redis sẽ vô hiệu hóa ngay lập tức mọi request tương lai mang theo cookie đó.",
      },
      "sess-q2": {
        conceptTag: "httponly",
        question:
          "Thiết lập cờ `HttpOnly` trên session cookie bảo vệ chống lại điều gì?",
        options: {
          a: {
            text: "Đọc giá trị thô của session cookie thông qua `document.cookie` từ JavaScript (giảm rủi ro đánh cắp token qua XSS).",
          },
          b: {
            text: "Gửi cookie qua các mạng HTTP không mã hóa.",
            whyWrong: "Đó là nhiệm vụ của cờ `Secure`, không phải `HttpOnly`.",
          },
          c: {
            text: "Tự động chặn mọi cuộc tấn công Cross-Site Request Forgery (CSRF).",
            whyWrong:
              "Trình duyệt vẫn tự động đính kèm cookie `HttpOnly` trên request liên trang trừ khi có `SameSite` / CSRF token chặn lại.",
          },
          d: {
            text: "SQL injection trong các truy vấn database backend.",
            whyWrong:
              "Truy vấn tham số hóa ngăn SQL injection, không phải cờ cookie.",
          },
        },
        explanation:
          "`HttpOnly` ẩn cookie khỏi JavaScript (`document.cookie`), dù XSS vẫn có thể gửi các request đã xác thực cùng origin thay mặt người dùng.",
      },
      "sess-q3": {
        conceptTag: "session-fixation",
        question:
          "Server ngăn chặn lỗ hổng Session Fixation trong quá trình đăng nhập bằng cách nào?",
        options: {
          a: {
            text: "Tạo một session ID ngẫu nhiên hoàn toàn mới và vô hiệu hóa session ID ẩn danh trước đăng nhập ngay lập tức khi xác thực thành công.",
          },
          b: {
            text: "Tái sử dụng vĩnh viễn ID cookie ẩn danh hiện có của client.",
            whyWrong:
              "Tái sử dụng ID trước đăng nhập chính là nguyên nhân gốc rễ của session fixation.",
          },
          c: {
            text: "Sử dụng các số nguyên tuần tự (`1, 2, 3`) làm session ID.",
            whyWrong:
              "ID tuần tự dễ đoán cho phép kẻ tấn công dò quét và chiếm quyền session dễ dàng.",
          },
          d: {
            text: "Đặt session ID vào chuỗi query trên URL (`?sid=...`).",
            whyWrong:
              "Tham số URL bị rò rỉ trong lịch sử trình duyệt, log server và header `Referer`.",
          },
        },
        explanation:
          "Tái tạo định danh session giúp cắt đứt mọi định danh trước đăng nhập mà kẻ tấn công có thể đã cài sẵn.",
      },
      "sess-q4": {
        conceptTag: "mở rộng",
        question:
          "Vì sao việc lưu session trong bộ nhớ tiến trình cục bộ của `api-1` lại hỏng phía sau một Load Balancer Round-Robin?",
        options: {
          a: {
            text: "Các request tiếp theo định tuyến sang `api-2` không tìm thấy session trong RAM cục bộ của `api-2` và trả về `401 Unauthorized`.",
          },
          b: {
            text: "Round-Robin cắt bỏ toàn bộ header `Cookie` khỏi HTTP request.",
            whyWrong:
              "Load balancer chuyển tiếp đầy đủ header; vấn đề nằm ở trạng thái không được chia sẻ giữa các pod.",
          },
          c: {
            text: "Cookie hết hạn sau 1 mili-giây trên `api-2`.",
            whyWrong:
              "Thời hạn không đổi; đơn giản là bản ghi session không tồn tại ở đó.",
          },
          d: {
            text: "TLS ngăn `api-2` đọc được cookie.",
            whyWrong:
              "TLS kết thúc bình thường; `api-2` chỉ thiếu mục tương ứng trong map bộ nhớ.",
          },
        },
        explanation:
          "Đưa session ra ngoài Redis (hoặc store dùng chung khác) giữ cho các container API phi trạng thái và mở rộng ngang dễ dàng.",
      },
      "sess-q5": {
        conceptTag: "entropy",
        question:
          "Vì sao opaque session ID phải có ít nhất 128 bit ngẫu nhiên mật mã học (CSPRNG)?",
        options: {
          a: {
            text: "Để khiến việc dò quét brute-force trên toàn bộ các session đang hoạt động trở nên bất khả thi về mặt tính toán.",
          },
          b: {
            text: "Để trình duyệt có thể giải mã mật khẩu người dùng bên trong cookie.",
            whyWrong: "Opaque ID không chứa bất kỳ claim người dùng nào được mã hóa.",
          },
          c: {
            text: "Vì HTTP header bắt buộc mọi giá trị phải dài chính xác 128 byte.",
            whyWrong:
              "128 bit = 16 byte (~22–32 ký tự mã hóa); HTTP không có quy định bắt buộc 128 byte.",
          },
          d: {
            text: "Để vô hiệu hóa thời hạn TTL trong Redis.",
            whyWrong: "Độ ngẫu nhiên ngăn việc đoán ID; TTL giới hạn vòng đời tồn tại.",
          },
        },
        explanation:
          "OWASP khuyến nghị tối thiểu 64 bit entropy (chuẩn 128-bit CSPRNG ID) để việc đoán session đang hoạt động luôn thất bại.",
      },
    },
    realWorldUseCases: [
      {
        system: "Ứng dụng Web Backend-for-Frontend (BFF) (Next.js / Rails / Django)",
        scenario:
          "Lưu OAuth token hoặc danh tính người dùng trong server session mã hóa/hậu thuẫn bởi Redis và chỉ tham chiếu qua một cookie `__Host-session` HttpOnly.",
        whyItFits:
          "Giữ credential nhạy cảm tách biệt khỏi JavaScript/localStorage của trình duyệt và hỗ trợ công tắc ngắt session tức thì.",
      },
      {
        system: "Cổng quản trị doanh nghiệp & Cổng ngân hàng",
        scenario:
          "Cần cưỡng chế đăng xuất ngay lập tức trên mọi trình duyệt đang mở khi nhân viên nghỉ việc hoặc phát hiện hoạt động IP đáng ngờ.",
        whyItFits:
          "Session store tập trung có thẩm quyền thực thi thu hồi với độ trễ bằng 0.",
      },
    ],
    tradeOffs: {
      pros: [
        "Thu hồi tức thì phía server (`logout`, khóa khẩn cấp) và cookie mờ siêu nhỏ không lộ bất kỳ claim nào.",
        "Bảo vệ tự nhiên token khỏi bị đánh cắp qua JS trình duyệt khi cấu hình đúng `HttpOnly` + `Secure` + `SameSite`.",
      ],
      cons: [
        "Mọi lời gọi API cần xác thực đều phát sinh một lượt tra cứu state-store (ví dụ Redis) trừ khi xử lý tối ưu cẩn thận.",
        "Tích hợp cross-origin / mobile / M2M bên thứ ba kém linh hoạt với browser cookie hơn so với Bearer token.",
      ],
      useWhen:
        "Phục vụ các ứng dụng web first-party nơi thu hồi tức thì, cookie gọn nhẹ và cô lập qua BFF là ưu tiên hàng đầu.",
      avoidWhen:
        "Các microservice tách rời bên thứ ba hoặc API machine-to-machine không thể dùng chung session store tập trung hoặc chạy ngoài ngữ cảnh cookie trình duyệt.",
    },
    commonMisconceptions: [
      {
        misconception: "Stateful session không thể mở rộng theo chiều ngang.",
        reality:
          "Với một session store Redis được shard/replicate hợp lý, stateful session mở rộng tới hàng triệu RPS trong khi vẫn giữ các API server hoàn toàn phi trạng thái.",
      },
      {
        misconception: "Chỉ riêng `HttpOnly` là chặn được mọi thiệt hại từ XSS.",
        reality:
          "`HttpOnly` chặn đánh cắp `document.cookie`, nhưng một payload XSS chạy trên origin của bạn vẫn có thể gọi trực tiếp các endpoint API đã xác thực thông qua `fetch()`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng khép kín trong bộ nhớ mô hình hóa 2 node API (`api-1`, `api-2`) cùng tùy chọn chuyển đổi giữa RAM cục bộ và Redis dùng chung.",
        "Các cờ cookie (`HttpOnly`, `SameSite`) được biểu diễn dưới dạng thuộc tính metadata thay vì thực thi toàn bộ DOM trình duyệt.",
      ],
      limitations: [
        "Không mô hình hóa độ trễ failover của Redis cluster, race condition khi gia hạn TTL trượt hay độ trễ replication session đa vùng.",
        "Hoàn toàn không truyền cookie HTTP thật hay gói tin mạng thật.",
      ],
      disclaimer:
        "Sandbox bảo mật phục vụ học tập; luôn tuân thủ hướng dẫn OWASP Session Management và dùng thư viện session CSPRNG đã được kiểm chứng của framework.",
    },
    keyTakeaways: [
      "Opaque session cookie không chứa claim nào và dựa vào trạng thái phía server (như Redis) để mở rộng đa instance và thu hồi tức thì.",
      "Kết hợp `HttpOnly`, `Secure`, `SameSite=Lax/Strict` và tái tạo ID khi đăng nhập để chặn trộm cookie, nghe lén, CSRF và fixation.",
      "Trong phỏng vấn, hãy nhấn mạnh mô hình BFF: cookie HttpOnly mờ trả về trình duyệt, token/trạng thái giữ an toàn phía server.",
    ],
    references: {
      "ref-owasp-session": {
        title: "OWASP Session Management Cheat Sheet",
        note: "Hướng dẫn chuẩn mực về entropy của session ID, các cờ cookie, tái tạo khi đăng nhập và cơ chế thu hồi.",
      },
      "ref-rfc6265": {
        title: "RFC 6265: HTTP State Management Mechanism",
        note: "Đặc tả tiêu chuẩn cho ngữ nghĩa HTTP `Set-Cookie` / `Cookie`, `Secure` và `HttpOnly`.",
      },
    },
  },

  // =========================================================================
  // 74. JWT Authentication
  // =========================================================================
  "t10-74-jwt-authentication": {
    title: "JWT Authentication (Xác thực bằng JWT)",
    subtitle:
      "Claims có chữ ký vs mã hóa, xác minh chữ ký, kiểm tra exp/iss/aud và giới hạn thu hồi",
    summary:
      "Kiểm tra payload văn bản rõ Base64URL của một JWT trực tiếp, sửa đổi giả mạo claims, thử nghiệm tấn công `alg:none` và sai lệch audience, đồng thời trải nghiệm vì sao JWT phi trạng thái không thể thu hồi tức thì nếu thiếu trạng thái bổ sung.",
    learningObjectives: [
      "Giải thích vì sao một JWT có chữ ký tiêu chuẩn (JWS) chỉ đảm bảo tính toàn vẹn và xác thực nguồn gốc—KHÔNG cung cấp mã hóa/bảo mật nội dung hay tự động cấp quyền.",
      "Xác minh các bước kiểm tra bắt buộc: chữ ký mật mã + allowlist thuật toán tường minh, `exp`, `iss` (issuer) và `aud` (audience).",
      "Phân tích hạn chế thu hồi phi trạng thái và cách TTL ngắn hoặc danh sách từ chối (denylist) giảm thiểu rủi ro khi JWT bị lộ.",
    ],
    theorySections: {
      "jwt-anatomy-and-myths": {
        heading:
          "Cấu trúc JWS: Văn bản rõ có chữ ký, không phải mã hóa hay phân quyền",
        summary:
          "Bất kỳ ai cầm một JWT chuẩn (JWS) đều có thể giải mã Base64URL phần header và payload mà không cần khóa.",
        body: "Một **JSON Web Token** ở dạng JWS gồm ba đoạn Base64URL ngăn cách bởi dấu chấm: `header.payload.signature`. Quan trọng là **Base64URL chỉ là mã hóa biểu diễn (encoding), KHÔNG phải mã hóa bảo mật (encryption)** (`JWE` là định dạng mã hóa riêng ít khi cần cho xác thực API thông thường). Tuyệt đối không đưa mật khẩu, PII nhạy cảm hay khóa bí mật nội bộ vào trong JWT claims. Hơn nữa, một JWT hợp lệ chỉ chứng minh **authentication** (ai đã ký những claim nào)—nó **KHÔNG phải authorization tự động**! Resource server vẫn phải kiểm tra scope/role/quyền sở hữu tài nguyên trước khi thay đổi dữ liệu.",
        keyPoints: [
          "JWS (`header.payload.signature`) đảm bảo khả năng phát hiện giả mạo qua chữ ký HMAC (`HS256`) hoặc bất đối xứng (`RS256`/`ES256`/`EdDSA`).",
          "Không bao giờ tin `header.alg` một cách mù quáng: bắt buộc áp dụng allowlist thuật toán tường minh phía server để kẻ tấn công không thể hạ cấp xuống `alg: none` hoặc đánh tráo khóa công khai `RS256` thành bí mật `HS256`.",
          "Kích thước payload làm phình to mọi HTTP request header—hãy giữ JWT claims tối giản.",
        ],
      },
      "jwt-claims-and-revocation": {
        heading:
          "Kiểm tra `exp`, `iss`, `aud` & Đánh đổi về khả năng thu hồi phi trạng thái",
        summary:
          "Chỉ xác minh chữ ký là chưa đủ an toàn nếu thiếu ghim issuer/audience và kiểm tra thời hạn.",
        body: "Xác minh chữ ký chỉ chứng tỏ *một token nào đó* từ *một khóa đáng tin cậy* còn nguyên vẹn, nhưng không cho biết nó dành cho *ai* hay *khi nào* hết hạn. Luôn kiểm tra: **`exp`** (mốc hết hạn), **`nbf`** (không hiệu lực trước mốc), **`iss`** (URL nhà phát hành tin cậy) và **`aud`** (đối tượng tài nguyên dự kiến—chặn kiểu tấn công confused-deputy dùng lại token Billing cho Admin API). Cuối cùng, JWT phi trạng thái thuần túy mang một đánh đổi cố hữu: một khi đã ký, JWT chưa hết hạn vẫn có hiệu lực ở mọi nơi cho đến khi `exp` trôi qua—kể cả khi admin nhấn 'Đăng xuất mọi nơi'—trừ khi bạn giữ `exp` rất ngắn (ví dụ 5 phút) hoặc đưa lại vào một Redis revocation denylist có trạng thái.",
        keyPoints: [
          "Kiểm tra `aud` ngăn token cấp cho microservice này bị phát lại (replay) lên microservice khác.",
          "Xác minh phi trạng thái phát huy thế mạnh giữa các microservice tách rời thông qua public key bất đối xứng (JWKS), đổi lại không thể thu hồi tức thì.",
          "Tránh phát hành JWT phi trạng thái sống 30 ngày; hãy ghép JWT ngắn hạn với Refresh Token có thể thu hồi (Bài 75).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra claims Base64URL văn bản rõ",
        "Giả mạo role=admin & thử alg:none",
        "Đổi aud / tua đồng hồ vượt quá exp",
        "Thử nghiệm khoảng trống thu hồi phi trạng thái",
      ],
      challengeTargetSummary:
        "Phát hiện cả lỗi chữ ký/`alg:none` VÀ lỗi kiểm tra claims (sai lệch `aud` hoặc hết hạn `exp`) thông qua Verify on API.",
    },
    guidedSteps: {
      "jwt-step-1": {
        title: "Kiểm chứng giải mã Payload văn bản rõ",
        instruction:
          "Quan sát hộp `Decoded Claims` hiển thị `sub`, `role`, `iss`, `aud` và `exp` đọc được mà không cần bất kỳ khóa bí mật nào.",
        recommendedAction:
          "Nhấn `Verify on API` một lần trên token gốc để xem kiểm tra hợp lệ `200`.",
        observationPrompt:
          "Chữ ký chứng minh tính toàn vẹn, trong khi bản thân payload là JSON thuần túy ngay sau khi giải mã Base64URL.",
      },
      "jwt-step-2": {
        title: "Chặn Claims bị giả mạo và tấn công `alg:none`",
        instruction:
          "Nhấn `Tamper Payload (role=admin)` và `Verify on API`; sau đó Reset, bật `alg: none` và `Verify on API`.",
        recommendedAction:
          "Giả mạo payload và xác minh bị từ chối; thử `alg:none` và xác minh bị từ chối.",
        observationPrompt:
          "Bước xác minh chữ ký loại bỏ `role=admin` bị sửa, và allowlist thuật toán tường minh chặn đứng `alg:none`.",
      },
      "jwt-step-3": {
        title: "Bắt lỗi Claims (`aud`, `exp`) & Quan sát khoảng trống thu hồi",
        instruction:
          "Reset Token, nhấn `Swap aud Claim` -> `Verify on API` (và thử hết hạn `+350s` + `Simulate Logout Notice`).",
        recommendedAction:
          "Đổi `aud` và xác minh mã `403`; reset rồi thử hết hạn `+350s` + Logout Notice.",
        observationPrompt:
          "Lưu ý rằng chỉ riêng `Simulate Logout Notice` vẫn khiến một JWT phi trạng thái hợp lệ chưa hết hạn được chấp nhận (`200`) cho tới tận `exp`!",
      },
    },
    experiments: {
      "jwt-exp-logout-gap": {
        title: "Khoảng trống đăng xuất phi trạng thái trước mốc `exp`",
        hypothesis:
          "Nhấn `Simulate Logout Notice` mà không bổ sung denylist phía server khiến JWT chưa hết hạn vẫn được `Verify on API` chấp nhận.",
        controlsToAdjust: [
          "Reset Token",
          "Simulate Logout Notice",
          "Verify on API",
        ],
        expectedObservation:
          "API trả về `ACCEPTED (200)` kèm cảnh báo vì bước xác minh phi trạng thái thuần túy chỉ kiểm tra mật mã và claims.",
        takeaway:
          "Hãy giữ TTL của access JWT thật ngắn (vài phút, không phải vài tuần) hoặc duy trì một `jti` denylist khi cần thu hồi tức thì.",
      },
      "jwt-exp-audience": {
        title: "Phòng chống Confused-Deputy qua kiểm tra `aud`",
        hypothesis:
          "Một JWT ký hợp lệ mang `aud: billing.other.dev` vượt qua kiểm tra chữ ký nhưng vẫn thất bại tại `Verify on API` đang kỳ vọng `api.systemverse.dev`.",
        controlsToAdjust: ["Reset Token", "Swap aud Claim", "Verify on API"],
        expectedObservation:
          "API trả về `403` sai lệch audience dù `signatureVerified` là `true`.",
        takeaway:
          "Tính hợp lệ của chữ ký mật mã không bao giờ thay thế được việc kiểm tra tường minh `iss` và `aud`.",
      },
    },
    failureScenarios: {
      "jwt-fail-alg-confusion": {
        title: "Nhầm lẫn thuật toán (`alg: none` hoặc `RS256 -> HS256`)",
        trigger:
          "Server đọc trực tiếp header `alg` từ JWT đầu vào chưa tin cậy mà không ghim các thuật toán kỳ vọng.",
        impact:
          "Kẻ tấn công giả mạo JWT `role=admin` tùy ý được ký bằng chữ ký rỗng hoặc lấy khóa công khai PEM làm bí mật HMAC.",
        mitigation:
          "Ghim thuật toán kỳ vọng phía server (ví dụ `algorithms: ['ES256']`) và từ chối vô điều kiện `alg: none`.",
      },
      "jwt-fail-missing-aud": {
        title: "Phát lại Token chéo dịch vụ (Thiếu kiểm tra `aud`)",
        trigger:
          "Service B xác minh chữ ký của Auth Server và `exp`, nhưng bỏ qua bước kiểm tra `aud`.",
        impact:
          "Một token đặc quyền thấp cấp cho Service A lại được Service B chấp nhận.",
        mitigation:
          "Kiểm tra nghiêm ngặt `iss`, `aud`, `exp` và `nbf` trên mọi resource server theo chuẩn RFC 8725.",
      },
    },
    challenge: {
      title: "Thực thi đầy đủ xác minh chữ ký & Claims JWT",
      prompt:
        "Kiểm chứng rằng API phát hiện được CẢ lỗi chữ ký/`alg:none` VÀ lỗi kiểm tra claims (sai lệch `aud` hoặc hết hạn `exp`).",
      hints: [
        "1) Nhấn `Tamper Payload (role=admin)` -> `Verify on API`.",
        "2) Nhấn `Reset Token` -> `Swap aud Claim` (hoặc `Advance Clock +350s`) -> `Verify on API`.",
      ],
      successMessage:
        "Đã kiểm chứng xác thực JWT! Cả tính toàn vẹn mật mã lẫn thực thi claims (`exp`/`iss`/`aud`) đều đạt yêu cầu.",
    },
    nodeExplanations: {
      "jwt-token": {
        label: "Token JWS đã ký",
        role: "Mang Header Base64URL + Payload Claims + Chữ ký.",
        healthyBehavior:
          "Được xác minh phi trạng thái bằng public key/bí mật HMAC tin cậy với thuật toán đã ghim.",
        failureMode:
          "Bị nhầm là bí mật/đã mã hóa hoặc được chấp nhận mà không kiểm tra `alg`, `exp`, `iss` hay `aud`.",
        tuningTip:
          "Dùng thuật toán bất đối xứng `ES256`/`EdDSA` kèm xoay vòng JWKS cho kiến trúc đa dịch vụ để các resource API không bao giờ phải giữ khóa ký.",
      },
      "resource-api": {
        label: "Bộ xác minh Resource API phi trạng thái",
        role: "Kiểm tra chữ ký, thuật toán cho phép, `exp`, `iss` và `aud`, sau đó đánh giá chính sách phân quyền.",
        healthyBehavior:
          "Từ chối các token bị sửa đổi, hết hạn hoặc sai mục tiêu trước khi chạy logic nghiệp vụ.",
        failureMode:
          "Không thể từ chối ngay một token bị rò rỉ chưa hết hạn sau khi đăng xuất nếu không có `jti` denylist.",
        tuningTip:
          "Giữ TTL của access JWT ngắn (5–15 phút) và thu hồi thông qua kho Refresh Token.",
      },
    },
    quiz: {
      "jwt-q1": {
        conceptTag: "không-mã-hóa",
        question:
          "Nếu bạn đặt `'ssn': '123-45-6789'` bên trong một JWT có chữ ký chuẩn (`HS256` / `RS256` JWS), ai có thể đọc được nó?",
        options: {
          a: {
            text: "Bất kỳ ai nhìn thấy token—vì payload JWS là văn bản rõ mã hóa Base64URL, KHÔNG được mã hóa bảo mật.",
          },
          b: {
            text: "Chỉ những bên giữ khóa bí mật ký `HS256`.",
            whyWrong:
              "Khóa ký xác minh tính toàn vẹn, không bảo mật nội dung; payload JWS không hề được mã hóa.",
          },
          c: {
            text: "Chỉ cơ sở dữ liệu PostgreSQL của server.",
            whyWrong:
              "Bất kỳ client, proxy hay hệ thống log nào lưu token đều giải mã Base64URL cực kỳ dễ dàng.",
          },
          d: {
            text: "Không ai cả, vì Base64URL là mã hóa AES-256.",
            whyWrong:
              "Base64URL là phép mã hóa biểu diễn khả nghịch, không phải mã hóa mật mã.",
          },
        },
        explanation:
          "JWS cung cấp khả năng phát hiện sửa đổi (toàn vẹn + xác thực nguồn gốc), tuyệt đối không đảm bảo tính bí mật; hãy dùng JWE hoặc loại bỏ hoàn toàn dữ liệu nhạy cảm.",
      },
      "jwt-q2": {
        conceptTag: "không-tự-động-phân-quyền",
        question:
          "Việc xác minh chữ ký JWT hợp lệ có tự động cấp quyền cho người dùng xóa hóa đơn của tenant khác không?",
        options: {
          a: {
            text: "Không—xác minh JWT chứng minh danh tính/tính toàn vẹn của claims; API vẫn phải đánh giá các quy tắc phân quyền (RBAC/ABAC/quyền sở hữu).",
          },
          b: {
            text: "Có—mọi JWT đã ký đều cấp quyền admin toàn cục.",
            whyWrong:
              "Authentication chứng minh *là ai*; authorization quyết định *được phép làm gì*.",
          },
          c: {
            text: "Có—nếu `alg` được đặt là `none`.",
            whyWrong:
              "`alg:none` tắt hoàn toàn chữ ký và là một vector tấn công.",
          },
          d: {
            text: "Chỉ khi `exp` lớn hơn 10 năm.",
            whyWrong:
              "Thời hạn dài chỉ làm tăng rủi ro và chẳng liên quan gì đến logic phân quyền.",
          },
        },
        explanation:
          "Đừng bao giờ đánh đồng một token `Authentication` hợp lệ với quyền được thực hiện mọi hành động trên API.",
      },
      "jwt-q3": {
        conceptTag: "kiểm-tra-claims",
        question:
          "Vì sao một Resource Server phải kiểm tra cả `iss` và `aud` bên cạnh việc xác minh chữ ký mật mã?",
        options: {
          a: {
            text: "Để xác nhận token xuất phát từ Identity Provider kỳ vọng (`iss`) và được phát hành đích danh cho API này (`aud`), chặn phát lại chéo dịch vụ.",
          },
          b: {
            text: "Để nén HTTP header bằng gzip.",
            whyWrong:
              "`iss` và `aud` là các claim bảo mật, không phải cấu hình nén.",
          },
          c: {
            text: "Để ép Redis thực hiện replication bất đồng bộ.",
            whyWrong:
              "Kiểm tra JWT claim độc lập với cơ chế replication của Redis.",
          },
          d: {
            text: "Để bỏ qua bước kiểm tra `exp`.",
            whyWrong: "`exp` LUÔN PHẢI được kiểm tra song song.",
          },
        },
        explanation:
          "RFC 8725 bắt buộc kiểm tra `iss`, `aud`, `exp` và các thuật toán đã ghim để chặn confused-deputy và thay thế token chéo issuer.",
      },
      "jwt-q4": {
        conceptTag: "giới-hạn-thu-hồi",
        question:
          "Điều gì xảy ra nếu kẻ tấn công đánh cắp một JWT phi trạng thái thời hạn 24 giờ và người dùng nhấn 'Đăng xuất' trên web app?",
        options: {
          a: {
            text: "Trừ khi server kiểm tra một denylist/epoch có trạng thái hoặc token tự hết hạn, JWT bị đánh cắp vẫn hợp lệ tối đa tới 24 giờ.",
          },
          b: {
            text: "Xóa cookie khỏi trình duyệt nạn nhân sẽ vô hiệu hóa về mặt mật mã học bản sao trên máy kẻ tấn công.",
            whyWrong:
              "Xóa localStorage/cookie chỉ gỡ bản sao phía nạn nhân, không ảnh hưởng tới bearer token đã bị chép đi.",
          },
          c: {
            text: "Chữ ký JWT lập tức tự biến đổi trên toàn internet.",
            whyWrong: "Token phi trạng thái là các chuỗi bất biến.",
          },
          d: {
            text: "Token của tất cả người dùng khác cũng bị vô hiệu hóa theo.",
            whyWrong:
              "Chỉ xoay vòng khóa ký toàn cục mới làm mất hiệu lực *mọi người*; đăng xuất phi trạng thái thuần túy không tác động tới token đã bị sao chép.",
          },
        },
        explanation:
          "Khoảng trống thu hồi này là lý do access JWT luôn phải sống ngắn (ví dụ 5–15 phút) trong khi refresh token có thể thu hồi đảm nhận phiên dài.",
      },
      "jwt-q5": {
        conceptTag: "allowlist-thuật-toán",
        question:
          "Các thư viện JWT chuẩn production ngăn chặn tấn công `alg: none` và nhầm lẫn khóa RSA sang HMAC bằng cách nào?",
        options: {
          a: {
            text: "Bằng cách yêu cầu server chỉ định một allowlist tường minh các thuật toán ký kỳ vọng (bỏ qua claim header không đáng tin) và kiểm tra kiểu khóa.",
          },
          b: {
            text: "Bằng cách tin tưởng bất kỳ trường `alg` nào client gửi lên trong header JWT.",
            whyWrong:
              "Tin mù quáng vào `header.alg` chính là lỗ hổng bảo mật đó.",
          },
          c: {
            text: "Bằng cách tắt xác minh chữ ký đối với người dùng admin.",
            whyWrong: "Token của admin đòi hỏi bước xác minh nghiêm ngặt nhất.",
          },
          d: {
            text: "Bằng cách nhúng khóa bí mật (private key) vào trong payload JWT.",
            whyWrong: "Tuyệt đối không để lộ khóa ký bí mật trong token.",
          },
        },
        explanation:
          "RFC 8725 yêu cầu rõ ràng việc ghim các thuật toán xác minh được phép ứng với từng khóa.",
      },
    },
    realWorldUseCases: [
      {
        system: "Microservice Internal Mesh & OIDC ID Token",
        scenario:
          "Dịch vụ Auth ký các JWT `ES256` ngắn hạn; hàng chục microservice phía sau tự xác minh token cục bộ qua public key JWKS đã cache.",
        whyItFits:
          "Loại bỏ vòng gọi auth-DB tập trung trên từng chặng nội bộ trong khi vẫn phơi bày rõ các claim `sub`/`iss`/`aud`.",
      },
      {
        system: "Access Token API ngắn hạn + Xác thực tại Gateway",
        scenario:
          "API Gateway xác minh chữ ký JWT, `exp`, `iss` và `aud` tại tầng biên trước khi chuyển tiếp các header danh tính đã kiểm chứng xuống dưới.",
        whyItFits:
          "Tập trung hóa bước xác minh mật mã và giới hạn rủi ro token bị đánh cắp chỉ trong vài phút.",
      },
    ],
    tradeOffs: {
      pros: [
        "Xác minh cục bộ phi trạng thái qua public key (JWKS) mở rộng mượt mà trên các microservice phân tán mà không cần chọc vào DB tập trung.",
        "Định dạng chuẩn liên thông (`RFC 7519`) xuyên suốt các ngôn ngữ, gateway và nhà cung cấp OIDC.",
      ],
      cons: [
        "Không thể thu hồi tức thì hoàn toàn phi trạng thái trước `exp` nếu không đưa thêm `jti` denylist hoặc kiểm tra phiên bản token.",
        "Chi phí băng thông header lớn hơn opaque cookie, và cấu hình sai (`alg:none`, thiếu `aud`, chứa dữ liệu nhạy cảm) dễ tạo ra lỗi bảo mật nghiêm trọng.",
      ],
      useWhen:
        "Cấp phát các xác nhận ngắn hạn (5–15 phút) giữa các dịch vụ tách rời hoặc liên thông OIDC nơi xác minh phi trạng thái mang lại giá trị thực sự.",
      avoidWhen:
        "Các monolith chỉ phục vụ trình duyệt cần thu hồi tức thì và cookie siêu nhỏ—opaque HttpOnly Redis session đơn giản và an toàn hơn.",
    },
    commonMisconceptions: [
      {
        misconception:
          "JWT mã hóa payload nên người dùng không thể xem hay giải mã nội dung bên trong.",
        reality:
          "JWS token tiêu chuẩn chỉ là JSON mã hóa Base64URL—bất kỳ ai cũng có thể giải mã tức thì mà không cần khóa.",
      },
      {
        misconception:
          "Dùng JWT nghĩa là bạn không cần kiểm tra phân quyền hay xác thực `aud`/`iss`.",
        reality:
          "JWT chỉ xác nhận danh tính/claims; API của bạn vẫn phải kiểm tra `iss`, `aud`, `exp`, `alg` đã ghim VÀ quyền truy cập.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Sử dụng thẻ chữ ký FNV-1a tất định trong bộ nhớ (`simsig_...`) chỉ để minh họa phát hiện giả mạo—không phải mật mã thực.",
        "Mô hình hóa một đồng hồ cố định và một bộ xác minh `iss`/`aud` kỳ vọng duy nhất.",
      ],
      limitations: [
        "Không thực hiện ký mật mã HMAC-SHA256 / RSA / ECDSA thật, xoay vòng khóa JWKS (`kid`) hay dung sai lệch đồng hồ `nbf`/`jti`.",
        "Tuyệt đối không dùng hàm băm mô phỏng học tập trong code bảo mật thật; hãy dùng thư viện WebCrypto / `jose` đã qua kiểm toán.",
      ],
      disclaimer:
        "Chỉ là mô phỏng JWT phục vụ học tập; hệ thống production bắt buộc phải dùng thư viện `jose`/OIDC thật tuân thủ quy tắc xác minh RFC 8725.",
    },
    keyTakeaways: [
      "JWT tiêu chuẩn (JWS) là văn bản rõ Base64URL—được ký để đảm bảo toàn vẹn, KHÔNG được mã hóa và KHÔNG tự động phân quyền.",
      "Luôn kiểm tra thuật toán đã ghim (từ chối `alg:none`), chữ ký, `exp`, `iss` và `aud`.",
      "JWT phi trạng thái không thể thu hồi tức thì trước `exp` nếu thiếu trạng thái ngoài, vì vậy hãy giữ TTL ngắn.",
    ],
    references: {
      "ref-rfc7519": {
        title: "RFC 7519: JSON Web Token (JWT)",
        note: "Định nghĩa cấu trúc JWT, các claim chuẩn (`iss`, `sub`, `aud`, `exp`, `nbf`, `iat`, `jti`) và sự khác biệt giữa JWS/JWE.",
      },
      "ref-rfc8725": {
        title: "RFC 8725: JSON Web Token Best Current Practices",
        note: "Bắt buộc kiểm tra thuật toán tường minh, kiểm tra `aud`/`iss` và phòng chống lỗ hổng `alg:none` cùng nhầm lẫn khóa.",
      },
    },
  },

  // =========================================================================
  // 75. Access and Refresh Tokens
  // =========================================================================
  "t10-75-access-and-refresh-tokens": {
    title: "Access Token và Refresh Token",
    subtitle:
      "Thông tin xác thực bearer ngắn hạn, xoay vòng refresh token và thu hồi cả họ token khi phát hiện tái sử dụng",
    summary:
      "Mô phỏng access token ngắn hạn đi kèm refresh token có trạng thái, mô phỏng đánh cắp refresh token và quan sát cơ chế Refresh Token Rotation kèm phát hiện tái sử dụng (reuse detection) thu hồi toàn bộ họ token bị xâm phạm.",
    learningObjectives: [
      "Phân biệt Access Token ngắn hạn (phân quyền gọi API phi trạng thái) với Refresh Token dài hạn (chứng chỉ có trạng thái để cấp mới token).",
      "Chứng minh cách Refresh Token Rotation phát hành refresh token dùng một lần và bắt quả tang hành vi đánh cắp qua phát hiện tái sử dụng.",
      "Giải thích ranh giới thu hồi còn sót lại: thu hồi một họ refresh token chặn việc cấp mới trong tương lai, trong khi access token đã phát hành trước đó vẫn sống ngắn ngủi cho tới `exp`.",
    ],
    theorySections: {
      "art-two-token-split": {
        heading:
          "Vì sao cần tách chứng chỉ thành Access Token và Refresh Token?",
        summary:
          "Tách biệt quyền truy cập API phi trạng thái ngắn hạn khỏi tính liên tục phiên dài hạn có thể thu hồi giúp cân bằng giữa quy mô và bảo mật.",
        body: "Người dùng ghét việc phải đăng nhập lại mỗi 5 phút, nhưng phát hành JWT phi trạng thái 30 ngày lại khiến token rò rỉ dùng được cả tháng trời. Tách thành hai token giải quyết cả hai bài toán: (1) **Access Token** (TTL ngắn, ví dụ `5–15 phút`, mô phỏng là `60s` ở đây) được gửi trên mọi API request và xác minh nhanh mà không cần truy vấn DB tập trung; (2) **Refresh Token** (TTL dài, ví dụ `7–30 ngày`) *chỉ* được gửi tới endpoint `/token` của Auth Server và được theo dõi trong lưu trữ phía server, cho phép đăng xuất và thu hồi khi phát hiện bất thường.",
        keyPoints: [
          "Access token đi tới các Resource API (`Authorization: Bearer ...`); Refresh token CHỈ đi tới Authorization Server.",
          "Access TTL ngắn thu hẹp vùng ảnh hưởng nếu một access token bị rò rỉ trong log proxy hoặc bộ nhớ trình duyệt.",
          "Thu hồi refresh token trong auth database sẽ chặn việc âm thầm gia hạn phiên ngay lập tức.",
        ],
      },
      "art-rotation-reuse": {
        heading:
          "Refresh Token Rotation, Phát hiện tái sử dụng & Giới hạn thu hồi",
        summary:
          "Xoay vòng các refresh token dùng một lần biến hành vi trộm token thầm lặng thành một sự kiện ồn ào dễ phát hiện.",
        body: "Với **refresh token tĩnh (không xoay vòng)**, kẻ tấn công trộm được `rt-1` có thể âm thầm đúc access token mới song song với người dùng hợp lệ suốt nhiều tuần. **Refresh Token Rotation** giải quyết triệt để: mỗi lời gọi `/token` vô hiệu hóa `rt-1` (đánh dấu `USED`) và cấp `rt-2` trong cùng **họ token (token family)** (`fam-1`). Nếu kẻ tấn công phát lại `rt-1` đã tiêu sau khi người dùng xoay sang `rt-2` (hoặc ngược lại), Auth Server phát hiện **tái sử dụng token (token reuse)** và lập tức **thu hồi toàn bộ họ `fam-1`**, buộc phải đăng nhập lại. Hạn chế: hãy nhớ việc thu hồi `fam-1` chỉ chặn đúc access token *mới*, còn `at-2` phi trạng thái đã cấp trước đó vẫn hợp lệ cho tới mốc `exp` ngắn của nó trừ khi được đối chiếu với denylist!",
        keyPoints: [
          "Rotation + phát hiện tái sử dụng bắt được hành vi trộm token ngay cả khi cả kẻ tấn công lẫn nạn nhân đều giữ bản sao.",
          "Khoảng ân hạn (grace window vài giây) đôi khi được thêm vào ứng dụng mobile/đa tab để tránh thu hồi nhầm cả họ do tranh chấp làm mới đồng thời.",
          "Không bao giờ lưu refresh token trong `localStorage` kém an toàn trên trình duyệt—ưu tiên cookie `HttpOnly; Secure; SameSite=Strict` hoặc qua BFF.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quan sát Access Token ngắn hạn hết hạn",
        "Đánh cắp Refresh Token đang hoạt động",
        "Xoay vòng Refresh Token trên client",
        "Kích hoạt Reuse Detection tiêu diệt cả họ token",
      ],
      challengeTargetSummary:
        "Khi Rotation ON, mô phỏng đánh cắp -> client hợp lệ làm mới -> kẻ tấn công phát lại token đã dùng để thu hồi toàn bộ họ fam-1.",
    },
    guidedSteps: {
      "art-step-1": {
        title: "Kiểm chứng Access Token ngắn hạn hết hạn",
        instruction:
          "Nhấn `Expire Access (+65s) & Call API` để xem `at-1` hết hạn sau TTL 60 giây.",
        recommendedAction: "Nhấn `Expire Access (+65s) & Call API`.",
        observationPrompt:
          "Resource API từ chối `at-1`, thúc đẩy client sử dụng refresh token của mình.",
      },
      "art-step-2": {
        title: "Mô phỏng đánh cắp Refresh Token & Xoay vòng phía Client",
        instruction:
          "Đảm bảo `Rotation: ON`, nhấn `1. Steal Current Refresh Token`, sau đó nhấn `2. Legitimate Client Refresh`.",
        recommendedAction:
          "Nhấn `1. Steal Current Refresh Token`, rồi `2. Legitimate Client Refresh`.",
        observationPrompt:
          "`rt-1` chuyển sang `USED`, client nhận `rt-2` + `at-2`, còn kẻ tấn công vẫn giữ `rt-1` đã tiêu.",
      },
      "art-step-3": {
        title: "Bắt quả tang kẻ tấn công phát lại qua Reuse Detection",
        instruction:
          "Nhấn `3. Attacker Replays Stolen rt-1` và kiểm tra trạng thái họ token.",
        recommendedAction: "Nhấn `3. Attacker Replays Stolen rt-1`.",
        observationPrompt:
          "Auth Server gắn cờ `REUSE DETECTED` và chuyển toàn bộ họ `fam-1` (`rt-1` và `rt-2`) sang trạng thái `REVOKED`.",
      },
    },
    experiments: {
      "art-exp-rotation-off": {
        title: "Kẻ tấn công tồn tại âm thầm khi Rotation đang OFF",
        hypothesis:
          "Lặp lại quy trình đánh cắp + làm mới khi `Rotation: OFF` cho phép kẻ tấn công tái sử dụng `rt-1` vô thời hạn mà không bị phát hiện.",
        controlsToAdjust: [
          "Reset",
          "Toggle Rotation: OFF",
          "1. Steal",
          "2. Client Refresh",
          "3. Attacker Replays",
        ],
        expectedObservation:
          "Kẻ tấn công liên tục cấp mới thành công các access token song song với nạn nhân mà không có bất kỳ cảnh báo nào.",
        takeaway:
          "Các SPA công khai và ứng dụng native luôn phải bật Refresh Token Rotation (yêu cầu của OAuth 2.1).",
      },
      "art-exp-concurrent-race": {
        title: "Vì sao Web App đa tab cần tuần tự hóa việc làm mới Token",
        hypothesis:
          "Nếu hai tab trình duyệt cùng gửi `rt-2` đồng thời khi `at-2` hết hạn, cơ chế phát hiện tái sử dụng nghiêm ngặt không có grace window sẽ nhận nhầm tab thứ hai là kẻ tấn công.",
        controlsToAdjust: [
          "Quan sát các trạng thái Refresh Family ở chế độ Rotation: ON",
        ],
        expectedObservation:
          "Bất kỳ lần xuất trình thứ hai nào của token `USED` đều lập tức thu hồi `fam-1`.",
        takeaway:
          "Điều phối việc làm mới phía client bằng khóa Web Locks / BroadcastChannel—hoặc xử lý token hoàn toàn bên trong một BFF.",
      },
    },
    failureScenarios: {
      "art-fail-static-rt-leak": {
        title: "Rò rỉ Refresh Token tĩnh dài hạn",
        trigger:
          "Lỗi XSS hoặc mất thiết bị làm lộ một refresh token 30 ngày không xoay vòng.",
        impact:
          "Kẻ tấn công duy trì quyền truy cập âm thầm dai dẳng cho tới khi đặt lại mật khẩu thủ công hoặc token hết hạn.",
        mitigation:
          "Bật Refresh Token Rotation kèm phát hiện tái sử dụng, ràng buộc confidential client bằng secret/mTLS và lưu browser token trong HttpOnly BFF session.",
      },
      "art-fail-tab-race": {
        title: "Tranh chấp làm mới đồng thời đa tab gây thu hồi nhầm cả họ token",
        trigger:
          "Hai tab trình duyệt cùng thức dậy sau 15 phút và đồng thời gửi đi cùng một refresh token dùng một lần.",
        impact:
          "Tab đầu xoay `rt-1 -> rt-2`; `rt-1` từ tab thứ hai kích hoạt phát hiện tái sử dụng và bất ngờ đăng xuất người dùng.",
        mitigation:
          "Tuần tự hóa các lời gọi refresh qua `navigator.locks` hoặc áp dụng khoảng ân hạn (grace window) lũy đẳng ngắn 5 giây.",
      },
    },
    challenge: {
      title: "Chặn phát lại Refresh Token bị đánh cắp bằng Thu hồi họ Token",
      prompt:
        "Khi `Rotation: ON`, hãy mô phỏng đánh cắp refresh token, thực hiện làm mới hợp lệ từ client, rồi phát lại token bị đánh cắp dưới danh nghĩa kẻ tấn công để `fam-1` bị thu hồi.",
      hints: [
        "1) Nhấn `1. Steal Current Refresh Token`.",
        "2) Nhấn `2. Legitimate Client Refresh`.",
        "3) Nhấn `3. Attacker Replays Stolen ...`.",
      ],
      successMessage:
        "Đã kiểm chứng phòng thủ Rotation! Cơ chế phát hiện tái sử dụng đã chấm dứt toàn bộ họ refresh token bị xâm phạm.",
    },
    nodeExplanations: {
      "access-token": {
        label: "Access Token (TTL ngắn)",
        role: "Chứng chỉ bearer ngắn hạn (`60s` mô phỏng) được xuất trình cho các Resource API.",
        healthyBehavior:
          "Được xác minh nhanh chóng mà không cần chạm vào auth database ở mỗi lời gọi API.",
        failureMode:
          "Vẫn được chấp nhận cho đến mốc `exp` ngay cả sau khi họ refresh token bị thu hồi trừ khi kết hợp với một denylist.",
        tuningTip:
          "Giữ TTL của Access Token ngắn (5–15 phút) để mức độ phơi nhiễm trong trường hợp xấu nhất bị giới hạn chặt chẽ.",
      },
      "refresh-family": {
        label: "Họ Refresh Token (Có trạng thái)",
        role: "Dòng dõi xoay vòng được server theo dõi (`rt-1 -> rt-2`) chỉ sử dụng độc quyền tại `/token`.",
        healthyBehavior:
          "Xoay vòng trơn tru ở mỗi lần làm mới đồng thời bắt gọn mọi hành vi phát lại trùng lặp của token đã tiêu.",
        failureMode:
          "Nếu không xoay vòng, refresh token bị trộm tồn tại vô hình; nếu không khóa tab, làm mới đồng thời có thể gây thu hồi nhầm.",
        tuningTip:
          "Băm refresh token bằng SHA-256 trước khi lưu vào auth database, tương tự như API key.",
      },
    },
    quiz: {
      "art-q1": {
        conceptTag: "vai-trò-token",
        question:
          "Vì sao client KHÔNG BAO GIỜ nên gửi Refresh Token tới các Resource API nghiệp vụ thông thường (như `/api/orders`)?",
        options: {
          a: {
            text: "Gửi refresh token dài hạn tới mọi microservice làm phình to bề mặt phơi nhiễm qua log và dịch vụ; chỉ endpoint `/token` của Authorization Server mới được nhìn thấy nó.",
          },
          b: {
            text: "Refresh token lớn hơn giới hạn 1 KB của HTTP.",
            whyWrong:
              "Opaque refresh token rất gọn nhẹ; ràng buộc ở đây là nguyên tắc phơi nhiễm đặc quyền tối thiểu.",
          },
          c: {
            text: "Resource API tự động chuyển đổi refresh token thành JWT `alg:none`.",
            whyWrong:
              "Resource API kỳ vọng Access Token ngắn hạn, không phải Refresh Token.",
          },
          d: {
            text: "Refresh token không hoạt động qua HTTPS.",
            whyWrong: "Refresh token BẮT BUỘC chỉ được truyền qua HTTPS.",
          },
        },
        explanation:
          "Nguyên tắc đặc quyền tối thiểu cô lập chứng chỉ làm mới dài hạn giá trị cao chỉ dành riêng cho Authorization Server.",
      },
      "art-q2": {
        conceptTag: "phát-hiện-tái-sử-dụng",
        question:
          "Theo Refresh Token Rotation, Auth Server nên làm gì nếu một refresh token `rt-1` đã mang trạng thái `USED` lại bị gửi lên lần nữa?",
        options: {
          a: {
            text: "Coi đây là dấu hiệu chắc chắn bị đánh cắp token (reuse detection) và lập tức thu hồi toàn bộ họ refresh token (`fam-1`).",
          },
          b: {
            text: "Vẫn cấp `rt-3` mới để tránh làm phiền người dùng.",
            whyWrong:
              "Chấp nhận refresh token đã dùng cho phép kẻ tấn công duy trì đăng nhập âm thầm.",
          },
          c: {
            text: "Gia hạn thời hạn của `rt-1` thêm 10 năm.",
            whyWrong: "Token đã tiêu tuyệt đối không được kích hoạt lại.",
          },
          d: {
            text: "Xóa vĩnh viễn tài khoản của người dùng.",
            whyWrong:
              "Thu hồi họ phiên làm việc buộc xác thực lại an toàn mà không hủy hoại tài khoản.",
          },
        },
        explanation:
          "RFC 9700 khuyến nghị thu hồi toàn bộ dòng dõi/quyền cấp refresh token bất cứ khi nào phát hiện tái sử dụng một token đã xoay vòng.",
      },
      "art-q3": {
        conceptTag: "ranh-giới-thu-hồi",
        question:
          "Nếu Auth Server thu hồi họ refresh `fam-1` ngay sau khi vừa cấp một JWT Access Token phi trạng thái `at-2` thời hạn 10 phút, chuyện gì xảy ra trong 9 phút kế tiếp?",
        options: {
          a: {
            text: "`at-2` vẫn truy cập được các Resource API phi trạng thái cho tới khi hết hạn 10 phút `exp` (trừ khi API cũng kiểm tra denylist), nhưng không bao giờ đúc thêm được `at-3`.",
          },
          b: {
            text: "Thu hồi refresh token trong Auth DB sẽ xóa phép màu `at-2` khỏi RAM của kẻ tấn công.",
            whyWrong:
              "API phi trạng thái không gọi Auth DB trên mỗi request trừ khi cấu hình introspection/denylist.",
          },
          c: {
            text: "Tất cả người dùng khác cũng bị mất access token.",
            whyWrong: "Việc thu hồi chỉ khoanh vùng trong `fam-1`.",
          },
          d: {
            text: "`at-2` tự động biến thành một refresh token mới.",
            whyWrong: "Access token không thể tự làm mới chính nó.",
          },
        },
        explanation:
          "Hiểu đúng khoảng hở này rất quan trọng trong thiết kế hệ thống: access TTL ngắn giới hạn cửa sổ dư thừa, trừ khi yêu cầu thu hồi tức thì đòi hỏi BFF session hoặc Redis denylist.",
      },
      "art-q4": {
        conceptTag: "bảo-mật-lưu-trữ",
        question:
          "Đâu là nơi an toàn nhất để lưu giữ refresh token cho một ứng dụng web trình duyệt hiện đại?",
        options: {
          a: {
            text: "Phía server bên trong session store của Backend-for-Frontend (BFF), chỉ gửi một cookie `HttpOnly; Secure; SameSite` xuống trình duyệt.",
          },
          b: {
            text: "Bên trong `window.localStorage` dưới dạng JSON văn bản rõ.",
            whyWrong:
              "Bất kỳ script bên thứ ba hay lỗi XSS nào cũng có thể đọc `localStorage` dễ dàng.",
          },
          c: {
            text: "Trong đoạn hash URL qua các lần tải lại trang.",
            whyWrong:
              "URL bị rò rỉ qua lịch sử duyệt web, công cụ phân tích và header referrer.",
          },
          d: {
            text: "Ghi cứng (hardcode) trong các bundle JavaScript phía client.",
            whyWrong: "Bundle phía client hoàn toàn công khai với mọi người dùng.",
          },
        },
        explanation:
          "Giữ token tách khỏi vùng lưu trữ trình duyệt truy cập được giúp triệt tiêu nguy cơ đánh cắp token trực tiếp qua XSS.",
      },
      "art-q5": {
        conceptTag: "ràng-buộc-người-gửi",
        question:
          "Ngoài xoay vòng, chuẩn nào ràng buộc mật mã token với khóa bí mật của client để bearer token bị trộm trở nên vô dụng ngay cả trước khi hết hạn?",
        options: {
          a: {
            text: "Token ràng buộc người gửi (Sender-constrained tokens) sử dụng DPoP (Demonstrating Proof-of-Possession) hoặc OAuth mTLS (`RFC 8705`).",
          },
          b: {
            text: "Mã hóa Base64URL token hai lần.",
            whyWrong: "Mã hóa biểu diễn hai lần vẫn chỉ là văn bản rõ.",
          },
          c: {
            text: "Đặt `Cache-Control: public` trên các phản hồi `/token`.",
            whyWrong:
              "Cache phản hồi `/token` làm lộ thông tin xác thực! Luôn đặt `Cache-Control: no-store`.",
          },
          d: {
            text: "Dùng `alg: none` cho các refresh token.",
            whyWrong: "Tắt chữ ký làm mất tính xác thực.",
          },
        },
        explanation:
          "DPoP và mTLS gắn chặt token với quyền sở hữu khóa của client nên chỉ lấy cắp chuỗi token thôi là không đủ.",
      },
    },
    realWorldUseCases: [
      {
        system: "SPA & Mobile App với Auth0 / Okta / Cognito",
        scenario:
          "Phát hành JWT access token 5–15 phút đi kèm refresh token xoay vòng dùng một lần có tính năng tự động phát hiện tái sử dụng.",
        whyItFits:
          "Duy trì phiên đăng nhập dài trên mobile/web mà không đánh đổi khả năng khoanh vùng trộm token nhanh chóng.",
      },
      {
        system: "Mô hình BFF Confidential trong OAuth 2.1",
        scenario:
          "Backend confidential trao đổi và xoay vòng refresh token an toàn phía server trong khi cấp opaque HttpOnly cookie cho trình duyệt.",
        whyItFits:
          "Kết hợp thu hồi BFF session tức thì với khả năng truy cập OAuth API phía sau.",
      },
    ],
    tradeOffs: {
      pros: [
        "Cân bằng giữa truy cập API phi trạng thái độ trễ thấp với phiên người dùng dài hạn có thể thu hồi.",
        "Xoay vòng kèm phát hiện tái sử dụng biến hành vi trộm refresh token thầm lặng thành tín hiệu bảo mật có thể thu hồi ngay.",
      ],
      cons: [
        "Đòi hỏi ghi có trạng thái vào Auth DB ở mỗi lần làm mới (khó scale `/token` hơn so với đọc thuần) và cần khóa tab trên trình duyệt.",
        "Các access token phi trạng thái đã cấp trước đó vẫn sống cho tới `exp` trừ khi đối chiếu với một denylist.",
      ],
      useWhen:
        "Hỗ trợ các API tách rời, ứng dụng di động hoặc SPA nơi phiên người dùng dài vẫn phải thu hồi được và access token cần giữ ngắn hạn.",
      avoidWhen:
        "Các website first-party render phía server đơn giản nơi một HttpOnly session cookie hậu thuẫn bởi Redis loại bỏ hoàn toàn độ phức tạp của việc xoay vòng token.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Thu hồi một refresh token sẽ vô hiệu hóa ngay lập tức mọi access JWT đang hoạt động mà người dùng đã nhận.",
        reality:
          "Access JWT phi trạng thái vẫn hợp lệ cho tới mốc `exp` của nó trừ khi Resource API kiểm tra denylist hoặc introspect token.",
      },
      {
        misconception:
          "Nếu bạn đã dùng HTTPS thì Refresh Token Rotation là thừa thãi.",
        reality:
          "Token vẫn có thể rò rỉ qua XSS, tiện ích mở rộng trình duyệt, bản sao lưu thiết bị hay log proxy—xoay vòng giúp phát hiện đánh cắp hậu TLS.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa Access Token TTL 60 giây và Refresh Token Rotation dùng một lần tất định trong họ `fam-1`.",
        "Giả định ngưỡng dung sai grace-window bằng 0 khi phát lại refresh token đã tiêu.",
      ],
      limitations: [
        "Không mô hình hóa cơ chế điều phối khóa đa tab trình duyệt hay chữ ký chứng minh sở hữu DPoP.",
        "Tất cả mã token (`at-1`, `rt-1`) là định danh học tập dễ đọc cho con người.",
      ],
      disclaimer:
        "Trình mô phỏng vòng đời token phục vụ học tập; luôn tuân thủ OAuth 2.0 Security Best Current Practice (RFC 9700) trên production.",
    },
    keyTakeaways: [
      "Giữ Access Token ngắn hạn (vài phút) và phi trạng thái; giữ Refresh Token dài hạn hơn, có trạng thái và cô lập tại `/token`.",
      "Refresh Token Rotation + phát hiện tái sử dụng tự động thu hồi cả một họ token khi có hành vi phát lại.",
      "Thu hồi refresh token chặn việc đúc token tương lai, không chặn các access token phi trạng thái đã cấp trước mốc `exp`.",
    ],
    references: {
      "ref-rfc9700": {
        title: "RFC 9700: Best Current Practice for OAuth 2.0 Security",
        note: "Yêu cầu bắt buộc PKCE, xoay vòng hoặc ràng buộc người gửi cho refresh token ở public client và thu hồi cả họ khi phát hiện tái sử dụng.",
      },
      "ref-oauth-ietf-6749": {
        title: "RFC 6749: The OAuth 2.0 Authorization Framework",
        note: "Đặc tả cốt lõi định nghĩa access token, refresh token và quá trình trao đổi tại token endpoint.",
      },
    },
  },

  // =========================================================================
  // 76. OAuth 2.0 and OpenID Connect
  // =========================================================================
  "t10-76-oauth2-and-openid-connect": {
    title: "OAuth 2.0 và OpenID Connect",
    subtitle:
      "Ủy quyền phân quyền vs xác thực danh tính, Authorization Code + PKCE và phòng thủ state/nonce",
    summary:
      "Đi qua từng bước của chuỗi Authorization Code + PKCE để so sánh ủy quyền thuần OAuth 2.0 với xác thực OpenID Connect (`id_token`), và kiểm chứng cách PKCE chặn đứng việc đánh cắp authorization code bị chặn bắt.",
    learningObjectives: [
      "Phân biệt OAuth 2.0 (*ủy quyền* được giao phó cấp `access_token` có phạm vi cho API) với OpenID Connect (*xác thực* người dùng qua `id_token` có chữ ký).",
      "Theo dõi từng chặng của luồng Authorization Code + PKCE (`code_verifier`, `code_challenge`, trao đổi back-channel `/token`).",
      "Giải thích vì sao `state` chống Login CSRF, `nonce` ràng buộc chống phát lại `id_token` và vì sao luồng Implicit (`response_type=token`) đã bị loại bỏ.",
    ],
    theorySections: {
      "oauth-vs-oidc-boundary": {
        heading:
          "Ủy quyền (OAuth 2.0) vs. Xác thực danh tính (OpenID Connect)",
        summary:
          "OAuth 2.0 cấp cho ứng dụng quyền gọi một API; OpenID Connect cho ứng dụng biết người dùng là ai.",
        body: "**OAuth 2.0** (`RFC 6749`) thuần túy là một **framework ủy quyền (delegated authorization)**: người dùng cho phép một Client bên thứ ba đọc lịch hoặc repo của họ mà không phải đưa mật khẩu, nhận lại một **`access_token`** giới hạn phạm vi dành cho Resource API (`aud=api`). OAuth 2.0 cố tình KHÔNG chuẩn hóa các claim danh tính người dùng—coi một OAuth `access_token` như bằng chứng đăng nhập sẽ sinh ra lỗ hổng bảo mật (như tráo đổi token giữa các ứng dụng!). **OpenID Connect (OIDC)** xếp gọn gàng lên trên OAuth 2.0 thông qua scope `openid`, trả về một **`id_token` JWT đã ký** (`aud=client_id`, `sub`, `iss`, `exp`, `nonce`) xác thực danh tính người dùng về mặt mật mã cho Client App.",
        keyPoints: [
          "OAuth 2.0 = Authorization (`access_token` do Resource Server tiêu thụ).",
          "OpenID Connect = Authentication (`id_token` do Client App tiêu thụ và xác minh).",
          "Không bao giờ dùng trực tiếp một `access_token` mờ hoặc cấp cho API làm bằng chứng đăng nhập người dùng bên trong client.",
        ],
      },
      "oauth-pkce-and-security": {
        heading:
          "Authorization Code + PKCE, `state`, `nonce` & Các luồng đã lỗi thời",
        summary:
          "OAuth 2.1 hiện đại chuẩn hóa trên Authorization Code + PKCE (`S256`) và loại bỏ luồng Implicit cùng ROPC.",
        body: "Trong luồng **Authorization Code + PKCE**: (1) Client tạo một `code_verifier` ngẫu nhiên entropy cao, băm nó (`SHA-256`) thành `code_challenge` và chuyển hướng trình duyệt sang `/authorize` kèm `state` (chống CSRF) và `nonce` (bảo vệ chống phát lại `id_token` OIDC). (2) Người dùng xác thực tại IdP và trình duyệt chuyển hướng ngược về `/callback?code=...&state=...`. (3) Client kiểm tra `state`, sau đó đổi `code` + `code_verifier` thô qua một lời gọi back-channel trực tiếp `POST /token`. Ngay cả khi phần mềm độc hại chặn bắt được `code` trên URL chuyển hướng, nó không thể đúc token nếu thiếu `code_verifier`. Các luồng cũ **Implicit Flow** (trả thẳng token trong `#fragment` của URL) và **Resource Owner Password Credentials (ROPC)** đều bị khai tử theo RFC 9700 / OAuth 2.1.",
        keyPoints: [
          "PKCE bảo vệ *cả* SPA/ứng dụng di động công khai lẫn backend confidential client trước nguy cơ chặn bắt authorization-code.",
          "`state` ràng buộc request `/authorize` với phiên trình duyệt để đánh bại Login CSRF.",
          "Luôn kiểm tra khớp chính xác `redirect_uri` trên Auth Server để chặn rò rỉ code qua open-redirect.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Gửi /authorize kèm PKCE challenge & state",
        "Nhận callback code & kiểm tra state",
        "Trao đổi back-channel /token kèm code_verifier",
        "So sánh access_token vs OIDC id_token",
      ],
      challengeTargetSummary:
        "Hoàn tất chuỗi OAuth 2.0 + OIDC để nhận cả hai token, và xác minh PKCE chặn được cuộc tấn công đánh cắp auth code.",
    },
    guidedSteps: {
      "oauth-step-1": {
        title: "So sánh chế độ OAuth 2.0 Only vs. OIDC",
        instruction:
          "Chọn `OAuth 2.0 Only`, nhấn `Next Sequence Step` 4 lần và quan sát các thẻ Token Result cuối cùng.",
        recommendedAction: "Đi hết 4 bước với `OAuth 2.0 Only`.",
        observationPrompt:
          "`OAuth 2.0 Access Token` được cấp để gọi API, trong khi `OIDC ID Token` vẫn là `Absent (OAuth-only)`.",
      },
      "oauth-step-2": {
        title: "Chạy đầy đủ luồng OAuth 2.0 + OIDC với PKCE",
        instruction:
          "Chuyển sang `OAuth 2.0 + OIDC (openid)` với `PKCE: ON` và đi qua toàn bộ 4 bước trình tự.",
        recommendedAction:
          "Chọn `OAuth 2.0 + OIDC (openid)`, đảm bảo `PKCE: ON` và bước từ 1 -> 4.",
        observationPrompt:
          "Cả `access_token` (ủy quyền API) VÀ `id_token` (xác thực người dùng) đều được phát hành đầy đủ.",
      },
      "oauth-step-3": {
        title: "Kiểm chứng PKCE chặn Authorization Code bị đánh cắp",
        instruction: "Nhấn `Test Intercepted Auth Code Attack` khi `PKCE: ON`.",
        recommendedAction: "Nhấn `Test Intercepted Auth Code Attack`.",
        observationPrompt:
          "PKCE từ chối kẻ tấn công vì họ thiếu `code_verifier` gốc khớp với `code_challenge`.",
      },
    },
    experiments: {
      "oauth-exp-no-pkce": {
        title: "Khai thác chặn bắt Code khi tắt PKCE",
        hypothesis:
          "Chuyển `PKCE: OFF` và chạy `Test Intercepted Auth Code Attack` cho phép kẻ tấn công đã chặn bắt `code=ac_991` đổi lấy token thành công.",
        controlsToAdjust: [
          "Toggle PKCE: OFF",
          "Test Intercepted Auth Code Attack",
        ],
        expectedObservation:
          "Event log gắn cờ `EXPLOIT SUCCEEDED` vì Auth Server không có ràng buộc `code_challenge`.",
        takeaway:
          "Tuyệt đối không bỏ qua PKCE—kể cả trên các web app confidential phía server (RFC 9700).",
      },
      "oauth-exp-scope-separation": {
        title: "Vì sao Scope `openid` thay đổi kết quả Token",
        hypothesis:
          "Thêm scope `openid` yêu cầu xác thực danh tính (`id_token`), trong khi chỉ có scope `api.read` chỉ sinh ra ủy quyền API được giao phó.",
        controlsToAdjust: [
          "So sánh OAuth 2.0 Only vs OAuth 2.0 + OIDC (openid) ở Bước 4",
        ],
        expectedObservation:
          "`id_token` chỉ xuất hiện khi scope `openid` được yêu cầu và xác minh.",
        takeaway:
          "Giữ các scope ủy quyền OAuth tách biệt rõ ràng khỏi bước xác minh danh tính OIDC.",
      },
    },
    failureScenarios: {
      "oauth-fail-confused-deputy": {
        title:
          "Dùng trực tiếp OAuth Access Token làm bằng chứng đăng nhập (Thay thế Token)",
        trigger:
          "Client app gọi `/userinfo` hoặc giải mã một `access_token` của API mà không xác minh OIDC `id_token` (`aud=client_id`).",
        impact:
          "Kẻ tấn công nộp một access token cấp cho một ứng dụng độc hại *khác* của cùng người dùng để đăng nhập vào tài khoản nạn nhân.",
        mitigation:
          "Dùng OIDC `id_token` và kiểm tra chặt chẽ `aud === your_client_id`, `iss`, `exp` và `nonce`.",
      },
      "oauth-fail-login-csrf": {
        title: "Login CSRF do thiếu kiểm tra tham số `state`",
        trigger:
          "Client bỏ qua bước xác minh `state` tại `/callback`, cho phép kẻ tấn công nhét auth `code` của chính mình vào trình duyệt nạn nhân.",
        impact:
          "Nạn nhân âm thầm bị đăng nhập vào tài khoản của kẻ tấn công và lưu dữ liệu/thẻ tín dụng nhạy cảm vào đó.",
        mitigation:
          "Gắn một tham số `state` ngẫu nhiên mật mã học vào phiên trình duyệt người dùng và kiểm tra khớp chính xác khi callback.",
      },
    },
    challenge: {
      title: "Kiểm chứng xác thực OIDC & Phòng thủ chặn bắt Code bằng PKCE",
      prompt:
        "Chạy `OAuth 2.0 + OIDC (openid)` với `PKCE: ON` qua đủ 4 bước, sau đó nhấn `Test Intercepted Auth Code Attack` để chứng minh PKCE chặn được trộm code.",
      hints: [
        "Chọn `OAuth 2.0 + OIDC (openid)` và đảm bảo `PKCE: ON`.",
        "Nhấn `Next Sequence Step` cho đến `4/4`, rồi nhấn `Test Intercepted Auth Code Attack`.",
      ],
      successMessage:
        "Đã kiểm chứng OAuth 2.0 + OIDC! Bạn đã tách bạch ủy quyền API khỏi xác thực danh tính và chặn đánh cắp code qua PKCE.",
    },
    nodeExplanations: {
      idp: {
        label: "Authorization Server / OIDC IdP",
        role: "Xác thực người dùng, kiểm tra `redirect_uri` & `code_challenge`, và phát hành `access_token` giới hạn phạm vi + OIDC `id_token`.",
        healthyBehavior:
          "Kiểm tra `SHA256(code_verifier) == code_challenge` trước khi phát hành token.",
        failureMode:
          "`redirect_uri` chứa wildcard hoặc thiếu PKCE khiến kẻ tấn công chặn bắt được authorization code.",
        tuningTip:
          "Vô hiệu hóa hoàn toàn Implicit (`response_type=token`) và ROPC grant trong chính sách tenant IdP hiện đại.",
      },
      "client-app": {
        label: "Ứng dụng Client",
        role: "Khởi tạo PKCE + `state` + `nonce`, xác minh OIDC `id_token` để đăng nhập và đính kèm `access_token` vào các lời gọi Resource API.",
        healthyBehavior:
          "Không bao giờ dùng `access_token` làm bằng chứng đăng nhập nếu thiếu một `id_token` đã kiểm tra `aud`.",
        failureMode:
          "Bỏ qua kiểm tra `state` mở đường cho Login CSRF; lưu token trong `localStorage` làm rộng bề mặt XSS.",
        tuningTip:
          "Dùng backend BFF confidential bất cứ khi nào có thể để `access_token` và `refresh_token` không bao giờ lọt vào JS trình duyệt.",
      },
    },
    quiz: {
      "oauth-q1": {
        conceptTag: "oauth-vs-oidc",
        question:
          "Sự khác biệt cốt lõi giữa OAuth 2.0 và OpenID Connect (OIDC) là gì?",
        options: {
          a: {
            text: "OAuth 2.0 xử lý *ủy quyền* được giao phó (`access_token` cho API); OIDC bổ sung lớp *xác thực* lên trên (`id_token` chứng minh danh tính người dùng cho Client).",
          },
          b: {
            text: "OAuth 2.0 mã hóa mật khẩu trong DNS còn OIDC dùng UDP.",
            whyWrong:
              "Cả hai đều chạy trên HTTPS/HTTP; không giao thức nào dùng DNS cho mật khẩu.",
          },
          c: {
            text: "OIDC thay thế hoàn toàn OAuth 2.0 và cấm sử dụng `access_token`.",
            whyWrong:
              "OIDC được xây dựng trực tiếp trên nền OAuth 2.0 và thường trả về cả `id_token` lẫn `access_token`.",
          },
          d: {
            text: "OAuth 2.0 chỉ dành cho database còn OIDC chỉ dành cho CSS styling.",
            whyWrong:
              "Cả hai đều là chuẩn định danh và ủy quyền cho web/API.",
          },
        },
        explanation:
          "Đừng bao giờ nhầm lẫn giữa ủy quyền gọi API (`access_token`) với xác thực đăng nhập người dùng (`id_token`).",
      },
      "oauth-q2": {
        conceptTag: "cơ-chế-pkce",
        question:
          "PKCE ngăn chặn kẻ tấn công đã chặn bắt được `code` OAuth từ URL chuyển hướng trình duyệt bằng cách nào?",
        options: {
          a: {
            text: "Việc đổi `code` tại `/token` đòi hỏi chuỗi bí mật gốc `code_verifier` có giá trị băm khớp với `code_challenge` đã gửi trong `/authorize`.",
          },
          b: {
            text: "PKCE tắt hoàn toàn chuyển hướng HTTPS.",
            whyWrong:
              "PKCE vẫn sử dụng các chuyển hướng `/authorize` tiêu chuẩn qua HTTPS.",
          },
          c: {
            text: "PKCE nhúng mật khẩu plaintext của người dùng vào trong URL fragment.",
            whyWrong:
              "Client không bao giờ nhìn thấy mật khẩu người dùng trong OAuth/OIDC.",
          },
          d: {
            text: "PKCE chạy một cuộc bầu chọn đồng thuận Raft 5 node ngay trong trình duyệt.",
            whyWrong:
              "PKCE là một giao thức thử thách/xác minh `SHA-256` gọn nhẹ.",
          },
        },
        explanation:
          "Vì `code_challenge = BASE64URL(SHA256(code_verifier))` là hàm một chiều, việc chặn bắt `code` và `code_challenge` không hề tiết lộ `code_verifier`.",
      },
      "oauth-q3": {
        conceptTag: "state-nonce",
        question:
          "Vai trò bảo mật riêng biệt của `state` và `nonce` trong một luồng OIDC Authorization Code là gì?",
        options: {
          a: {
            text: "`state` bảo vệ callback trình duyệt khỏi Login CSRF; `nonce` ràng buộc `id_token` trả về với request ban đầu của client để chống phát lại ID token.",
          },
          b: {
            text: "`state` lưu chuỗi kết nối database còn `nonce` lưu mật khẩu người dùng.",
            whyWrong:
              "Cả hai tham số đều không bao giờ chứa bí mật hay thông tin kết nối database.",
          },
          c: {
            text: "Cả hai đều là tên gọi lỗi thời của `alg: none`.",
            whyWrong:
              "Cả hai đều là tham số bảo mật chủ động được khuyến nghị bởi OIDC Core và RFC 9700.",
          },
          d: {
            text: "`nonce` tắt bước kiểm tra `exp` trên `id_token`.",
            whyWrong: "`exp` vẫn bắt buộc phải xác minh song song với `nonce`.",
          },
        },
        explanation:
          "Kiểm tra `state` tại `/callback` và `nonce` bên trong `id_token` đã xác minh giúp bịt kín các lỗ hổng CSRF và phát lại.",
      },
      "oauth-q4": {
        conceptTag: "khai-tử-implicit",
        question:
          "Vì sao OAuth 2.0 Security BCP (RFC 9700) / OAuth 2.1 loại bỏ luồng Implicit (`response_type=token`)?",
        options: {
          a: {
            text: "Việc trả thẳng access token trong `#fragment` của URL trình duyệt làm lộ token qua lịch sử duyệt web, log và các vector rò rỉ chuyển hướng mà không có bảo vệ sender/PKCE.",
          },
          b: {
            text: "Luồng Implicit bắt buộc hàm `sleep()` 10 giây trên mọi gói tin.",
            whyWrong:
              "Việc loại bỏ xuất phát từ rò rỉ token trên URL chuyển hướng, không phải độ trễ nhân tạo.",
          },
          c: {
            text: "Luồng Implicit không thể trả về JSON.",
            whyWrong:
              "Luồng Implicit trả về token dưới dạng mã hóa trong URL query/fragment.",
          },
          d: {
            text: "Luồng Implicit chỉ chạy trên mạng IPv6.",
            whyWrong:
              "Đây là khiếm khuyết giao nhận token ở tầng HTTP, độc lập với phiên bản IP.",
          },
        },
        explanation:
          "Authorization Code + PKCE giữ token tách khỏi hoàn toàn các URL chuyển hướng trình duyệt thông qua trao đổi back-channel `/token`.",
      },
      "oauth-q5": {
        conceptTag: "id-token-aud",
        question:
          "Khi Client App của bạn nhận một OIDC `id_token`, claim `aud` của nó BẮT BUỘC phải bằng giá trị nào?",
        options: {
          a: {
            text: "Chính `client_id` của Client App (chứng minh xác nhận danh tính được phát hành đích danh cho ứng dụng của bạn).",
          },
          b: {
            text: "Bất kỳ chuỗi ngẫu nhiên nào miễn là `sub` không rỗng.",
            whyWrong:
              "Chấp nhận `aud` lạ cho phép tấn công thay thế đăng nhập kiểu confused-deputy.",
          },
          c: {
            text: "Chuỗi băm mật khẩu plaintext của người dùng.",
            whyWrong:
              "Audience định danh ứng dụng client đích, không bao giờ là thông tin xác thực.",
          },
          d: {
            text: "Ký tự đại diện `*`.",
            whyWrong: "Wildcard phá vỡ phạm vi kiểm soát audience.",
          },
        },
        explanation:
          "OIDC Core yêu cầu xác minh `iss`, `aud === client_id`, `exp`, `nonce` và chữ ký trước khi tin cậy đăng nhập người dùng.",
      },
    },
    realWorldUseCases: [
      {
        system: "Đăng nhập bằng Google / GitHub / Okta (OIDC + OAuth 2.0)",
        scenario:
          "Xác thực người dùng qua `openid email profile` (`id_token`) đồng thời tùy chọn xin quyền `calendar.readonly` (`access_token`) kèm PKCE.",
        whyItFits:
          "Tách bạch bước xác minh danh tính (`id_token`) khỏi quyền truy cập API bên thứ ba được giao phó (`access_token`).",
      },
      {
        system: "SSO doanh nghiệp xuyên suốt các công cụ nội bộ",
        scenario:
          "IdP tập trung của công ty xác thực kỹ sư một lần và phát hành các `id_token` riêng cho từng ứng dụng (`aud=grafana`, `aud=argocd`) qua OIDC.",
        whyItFits:
          "Áp đặt MFA, thu hồi quyền tập trung khi nhân sự nghỉ việc và không chia sẻ mật khẩu giữa các dịch vụ nội bộ.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tách biệt rạch ròi giữa ủy quyền API được giao phó (OAuth 2.0) và xác thực danh tính khả chuyển (OIDC).",
        "Authorization Code + PKCE giữ token khỏi URL chuyển hướng trình duyệt và chặn phát lại code bị đánh cắp.",
      ],
      cons: [
        "Luồng chuyển hướng nhiều chặng có các chế độ lỗi tinh vi (khớp `redirect_uri`, mất session `state`/`nonce`, lưu trữ token trong SPA).",
        "Tạo thêm sự phụ thuộc vào tính sẵn sàng của IdP bên ngoài trong quá trình đăng nhập và làm mới token.",
      ],
      useWhen:
        "Tích hợp đăng nhập bên thứ ba (SSO), cấp quyền truy cập API ủy quyền hoặc liên thông danh tính đa ứng dụng.",
      avoidWhen:
        "Tự chế cơ chế trao đổi token chắp vá—luôn sử dụng các thư viện OIDC + Authorization Code + PKCE tiêu chuẩn.",
    },
    commonMisconceptions: [
      {
        misconception:
          "OAuth 2.0 là một giao thức xác thực—nhận được `access_token` nghĩa là người dùng đã đăng nhập vào ứng dụng của bạn.",
        reality:
          "OAuth 2.0 là *ủy quyền* cho API; hãy dùng OpenID Connect (`id_token` với `aud === client_id`) để *xác thực danh tính*.",
      },
      {
        misconception:
          "PKCE chỉ cần thiết cho public client mobile/SPA, không cần cho web app phía server.",
        reality:
          "RFC 9700 và OAuth 2.1 khuyến nghị PKCE cho *tất cả* client, bao gồm cả confidential backend, để ngăn chặn tiêm/chặn bắt code.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình chuỗi 4 bước khép kín minh họa Authorization Code + PKCE và đầu ra token khác nhau giữa OAuth vs OIDC.",
        "Giả định bước kiểm tra `redirect_uri` chính xác và truyền tải HTTPS tại Identity Provider.",
      ],
      limitations: [
        "Không mô hình hóa đăng ký client động, xoay vòng JWKS, đăng xuất back-channel hay luồng device authorization grant.",
        "Hoàn toàn không liên hệ tới bất kỳ endpoint OAuth hay request mạng bên ngoài nào.",
      ],
      disclaimer:
        "Trình mô phỏng OAuth 2.0 / OIDC phục vụ học tập; tích hợp production phải dùng các OIDC SDK đã kiểm toán tuân thủ RFC 9700.",
    },
    keyTakeaways: [
      "OAuth 2.0 = *ủy quyền* được giao phó (`access_token` cho API); OIDC = *xác thực* (`id_token` cho Client).",
      "Authorization Code + PKCE (`S256`) + `state` + `nonce` là chuẩn vàng hiện đại cho trình duyệt/di động.",
      "Không bao giờ dùng luồng Implicit hoặc coi `access_token` của API là bằng chứng xác thực người dùng.",
    ],
    references: {
      "ref-oidc-core": {
        title: "OpenID Connect Core 1.0 Specification",
        note: "Đặc tả OIDC chuẩn mực định nghĩa scope `openid`, kiểm tra claims `id_token`, `nonce` và các luồng xác thực.",
      },
      "ref-rfc7636": {
        title:
          "RFC 7636: Proof Key for Code Exchange (PKCE) by OAuth Public Clients",
        note: "Định nghĩa `code_verifier` và `code_challenge` `S256` để chặn đánh cắp authorization-code.",
      },
    },
  },

  // =========================================================================
  // 77. RBAC vs ABAC
  // =========================================================================
  "t10-77-rbac-vs-abac": {
    title: "RBAC vs ABAC",
    subtitle:
      "Ma trận vai trò tĩnh so với chính sách truy cập theo ngữ cảnh dựa trên thuộc tính động",
    summary:
      "Đánh giá song song quyết định phân quyền theo RBAC và ABAC dựa trên phòng ban chủ thể, cấp độ bảo mật (clearance), xác minh MFA và ngữ cảnh IP nội bộ—làm rõ sự bùng nổ vai trò (role explosion) so với chính sách chi tiết.",
    learningObjectives: [
      "So sánh Role-Based Access Control (RBAC) với Attribute-Based Access Control (ABAC) về khả năng diễn đạt, kiểm toán và mở rộng.",
      "Chứng minh cách các vai trò RBAC thô bỏ lọt các ràng buộc ngữ cảnh (quyền sở hữu tài nguyên, phòng ban, cấp độ clearance, MFA, trạng thái mạng).",
      "Thiết kế chính sách lai RBAC + ABAC / ReBAC dễ kiểm toán mà không mắc phải bùng nổ vai trò.",
    ],
    theorySections: {
      "authz-rbac-model": {
        heading: "RBAC: Ma trận vai trò đơn giản & Bài toán bùng nổ vai trò",
        summary:
          "RBAC gán quyền cho các vai trò đặt tên (`viewer`, `editor`, `admin`) và gán vai trò cho người dùng—gọn gàng cho tới khi yếu tố ngữ cảnh xuất hiện.",
        body: "**Role-Based Access Control (RBAC)** gom quyền hạn vào các vai trò tổ chức thô (`viewer`, `editor`, `admin`). Nó đánh giá cực nhanh (tra cứu tập hợp `O(1)`), dễ giải thích với kiểm toán viên ('Ai đang giữ quyền `admin`?') và lý tưởng cho phân quyền SaaS phẳng. Tuy nhiên, một khi quy tắc phụ thuộc vào quyền sở hữu tài nguyên, tenant ID, phòng ban, cấp độ bảo mật hay trạng thái môi trường (`mfaVerified`, `corporateIp`), RBAC thuần túy gặp phải **bùng nổ vai trò (role explosion)**: bạn đành phải đẻ ra `finance-confidential-mfa-editor-us` cùng hàng trăm vai trò may đo vụn vặt sụp đổ dưới quy trình multi-tenant động.",
        keyPoints: [
          "RBAC trả lời câu hỏi 'Người dùng này giữ vai trò gì?'—không trả lời 'Biên tập viên phòng Marketing này có thuộc phòng Tài chính không?'",
          "Nhanh và dễ kiểm toán cho các năng lực hệ thống mức thô (`billing:read`, `org:admin`).",
          "Tránh nhồi nhét tenant ID, quyền sở hữu hay trạng thái IP/MFA lúc chạy vào tên vai trò tĩnh.",
        ],
      },
      "authz-abac-model": {
        heading:
          "ABAC: Đánh giá thuộc tính Chủ thể, Tài nguyên, Hành động & Môi trường",
        summary:
          "ABAC đánh giá các vị từ chính sách khai báo trên đối tượng, tài nguyên, hành động và ngữ cảnh lúc request chạy.",
        body: "**Attribute-Based Access Control (ABAC)** đánh giá các quy tắc chính sách có cấu trúc trên bốn nhóm thuộc tính: **Chủ thể (Subject)** (`role`, `department`, `clearanceLevel`), **Tài nguyên (Resource)** (`ownerDept`, `classification`), **Hành động (Action)** (`read`, `write`, `delete`) và **Môi trường (Environment)** (`mfaVerified`, `corporateIp`, `timeHour`). Ví dụ: `allow if subject.dept == resource.ownerDept && subject.clearance >= resource.classification && env.mfaVerified`. Trong production (OPA/Rego, AWS IAM conditions, Cedar), các đội ngũ thường ghép **RBAC thô** (năng lực nền) với **điều kiện ABAC** (hàng rào ngữ cảnh/sở hữu), kết hợp cache tra cứu thuộc tính cẩn thận để việc đánh giá chính sách luôn dưới 1 mili-giây.",
        keyPoints: [
          "ABAC ngăn bùng nổ vai trò bằng cách giữ một vài vai trò gọn nhẹ kèm các vị từ ngữ cảnh tái sử dụng được.",
          "Đánh đổi: kiểm toán câu hỏi 'Ai có thể truy cập Tài liệu X?' trong ABAC thuần khó hơn so với liệt kê thành viên của một nhóm RBAC tĩnh.",
          "Dưới tải cao, việc thiếu hoặc tra cứu thuộc tính chậm (như truy vấn HR DB ở mỗi request) gây tụt độ trễ—hãy nhúng claim ngữ cảnh có chữ ký hoặc dùng policy cache cục bộ.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quan sát lệch pha RBAC/ABAC khi đọc chéo phòng ban",
        "Kiểm tra các vị từ thuộc tính ABAC bị trượt",
        "Khớp phòng ban chủ thể, clearance & MFA",
        "Xác minh RBAC + ABAC cùng cho phép",
      ],
      challengeTargetSummary:
        "Quan sát RBAC ALLOW vs ABAC DENY trên ngữ cảnh chéo phòng ban chưa xác minh, rồi cấu hình Finance + Clearance >= 2 + MFA để cả hai cùng ALLOW.",
    },
    guidedSteps: {
      "authz-step-1": {
        title: "Phơi bày tình trạng cấp quá quyền của RBAC thô",
        instruction:
          "Giữ nguyên mặc định (`editor`, `marketing`, Clearance `1`, `MFA: NO`) và nhấn `Evaluate RBAC vs ABAC Policy`.",
        recommendedAction: "Nhấn `Evaluate RBAC vs ABAC Policy`.",
        observationPrompt:
          "RBAC CHO PHÉP đọc Sổ cái Tài chính vì người dùng là `editor`, trong khi ABAC TỪ CHỐI do sai lệch phòng ban, thiếu clearance và chưa xác minh MFA.",
      },
      "authz-step-2": {
        title: "Thử nghiệm ngữ cảnh môi trường (`delete` thiếu IP công ty)",
        instruction:
          "Đặt Role thành `admin`, Department `finance`, Clearance `2`, `MFA: YES`, Action `delete` và chuyển `Corporate IP: NO`, rồi đánh giá.",
        recommendedAction:
          "Cấu hình `admin` + `delete` + `Corporate IP: NO` rồi đánh giá.",
        observationPrompt:
          "Ngay cả `admin` cũng bị chặn thao tác xóa phá hủy từ ngoài IP công ty dưới cơ chế ABAC.",
      },
      "authz-step-3": {
        title: "Đáp ứng đầy đủ chính sách ngữ cảnh",
        instruction:
          "Chuyển Action về `read` (hoặc bật `Corporate IP: YES`), đảm bảo Department `finance`, Clearance `>= 2` và `MFA Verified: YES`, rồi đánh giá.",
        recommendedAction:
          "Đánh giá với Finance + Clearance >= 2 + MFA Verified: YES.",
        observationPrompt:
          "Cả RBAC và ABAC đồng thời trả về `ALLOW`.",
      },
    },
    experiments: {
      "authz-exp-mfa-gate": {
        title: "Ép xác thực MFA nâng cao qua thuộc tính Môi trường",
        hypothesis:
          "Chỉ cần đổi `MFA Verified` từ `NO` sang `YES` cho Finance Editor có Clearance 2 sẽ lật ABAC từ `DENY` sang `ALLOW` trong khi RBAC không đổi.",
        controlsToAdjust: [
          "Department -> finance",
          "Clearance -> 2",
          "Bật/tắt MFA NO vs YES",
        ],
        expectedObservation:
          "RBAC hoàn toàn phớt lờ trạng thái MFA; ABAC thực thi nghiêm ngặt xác thực nâng cao trên tài nguyên có Classification >= 2.",
        takeaway:
          "Các thuộc tính môi trường lúc chạy (MFA, trạng thái thiết bị, IP) thuộc về chính sách ABAC thay vì vai trò tĩnh.",
      },
      "authz-exp-viewer-write": {
        title: "Phòng thủ theo chiều sâu: Vai trò nền vẫn bắt buộc",
        hypothesis:
          "Một người dùng phòng Finance có Clearance 3 và đã xác minh MFA vẫn bị từ chối quyền `write` khi vai trò nền của họ là `viewer`.",
        controlsToAdjust: [
          "Role -> viewer",
          "Department -> finance",
          "Clearance -> 3",
          "MFA -> YES",
          "Action -> write",
        ],
        expectedObservation:
          "Cả RBAC và ABAC đều từ chối `write` vì năng lực của vai trò nền vẫn chặn trần hành động tối đa.",
        takeaway:
          "Kết hợp hành động nền RBAC với điều kiện ngữ cảnh ABAC tạo ra lớp phòng thủ theo chiều sâu sạch sẽ.",
      },
    },
    failureScenarios: {
      "authz-fail-idor": {
        title:
          "Broken Object Level Authorization (BOLA / IDOR) dưới RBAC ngây thơ",
        trigger:
          "Middleware API chỉ kiểm tra `if (user.role === 'editor') next()` mà không xác minh `resource.tenantId === user.tenantId`.",
        impact:
          "Bất kỳ editor đã xác thực nào cũng có thể đọc hoặc ghi đè hồ sơ của khách hàng khác chỉ bằng cách đổi `/invoices/101` thành `/invoices/102`.",
        mitigation:
          "Ghép kiểm tra vai trò với vị từ sở hữu và tenant của ABAC/ReBAC thực thi trực tiếp trong truy vấn dữ liệu.",
      },
      "authz-fail-stale-attributes": {
        title: "Claim thuộc tính lỗi thời bên trong Token dài hạn",
        trigger:
          "Phòng ban hoặc cấp clearance được nhúng trong JWT 24 giờ; người dùng chuyển phòng ban nhưng vẫn giữ claim cũ.",
        impact:
          "ABAC đánh giá dựa trên thuộc tính chủ thể lỗi thời cho tới khi token hết hạn.",
        mitigation:
          "Giữ access token ngắn hạn hoặc truy vấn thuộc tính chủ thể/tài nguyên tươi mới qua Policy Decision Point (PDP) độ trễ thấp.",
      },
    },
    challenge: {
      title: "So sánh quyết định RBAC vs ABAC theo Ngữ cảnh",
      prompt:
        "Trước tiên đánh giá một tình huống nơi RBAC ALLOW nhưng ABAC DENY (lệch pha), sau đó cập nhật thuộc tính (Department `finance`, Clearance `>= 2`, `MFA Verified: YES`) để cả hai cùng ALLOW.",
      hints: [
        "Nhấn `Evaluate RBAC vs ABAC Policy` một lần với mặc định ban đầu để kích hoạt độ lệch.",
        "Sau đó đặt Department `finance`, Clearance `2`, `MFA Verified: YES` và nhấn `Evaluate RBAC vs ABAC Policy` lần nữa.",
      ],
      successMessage:
        "Đã kiểm chứng các mô hình phân quyền! Bạn đã quan sát tình trạng cấp quá quyền của RBAC thô và khả năng thực thi theo ngữ cảnh của ABAC.",
    },
    nodeExplanations: {
      "rbac-engine": {
        label: "Ma trận RBAC",
        role: "Ánh xạ tĩnh `subjectRole` tới các động từ `action` được phép (`viewer`, `editor`, `admin`).",
        healthyBehavior:
          "Cung cấp các cổng hành động nền đơn giản, dễ kiểm toán.",
        failureMode:
          "Không thể phân biệt truy cập chéo phòng ban, chéo tenant hoặc thiếu xác minh MFA nếu không gây bùng nổ vai trò.",
        tuningTip:
          "Dùng RBAC cho cổng năng lực rộng, không bao giờ dùng thay thế cho kiểm tra quyền sở hữu đối tượng/tenant.",
      },
      "abac-pdp": {
        label: "Điểm quyết định chính sách ABAC (PDP)",
        role: "Đánh giá đồng thời các thuộc tính chủ thể, tài nguyên và môi trường trên mọi lần kiểm tra phân quyền.",
        healthyBehavior:
          "Từ chối rò rỉ chéo phòng ban và các hành động rủi ro cao thiếu MFA hoặc IP công ty.",
        failureMode:
          "Các quy tắc chồng chéo phức tạp có thể trở nên khó kiểm toán nếu thiếu unit test chính sách tự động.",
        tuningTip:
          "Viết chính sách dạng khai báo (OPA/Cedar) với mặc định từ chối (deny-by-default) kèm bộ kiểm thử tự động.",
      },
    },
    quiz: {
      "authz-q1": {
        conceptTag: "rbac-vs-abac",
        question:
          "Vì sao RBAC thuần túy thường mắc phải hiện tượng 'bùng nổ vai trò' (role explosion) trong các doanh nghiệp multi-tenant hoặc chịu quản lý chặt chẽ?",
        options: {
          a: {
            text: "Mã hóa tổ hợp giữa phòng ban, khu vực, cấp clearance và ngữ cảnh MFA trực tiếp vào tên vai trò tĩnh tạo ra số lượng vai trò tăng theo cấp số nhân.",
          },
          b: {
            text: "RBAC giới hạn cơ sở dữ liệu chỉ được tối đa 3 bảng.",
            whyWrong:
              "RBAC là mô hình kiểm soát truy cập, không liên quan đến giới hạn bảng SQL.",
          },
          c: {
            text: "RBAC tự động tạo một vai trò mới cho mỗi HTTP request.",
            whyWrong:
              "Vai trò được admin cấu hình tĩnh, đó là lý do ngữ cảnh động làm chúng phình to.",
          },
          d: {
            text: "ABAC cấm có nhiều hơn 1 người dùng.",
            whyWrong: "ABAC mở rộng tự nhiên cho số lượng người dùng tùy ý.",
          },
        },
        explanation:
          "ABAC tách các thuộc tính động (`dept`, `tenant`, `clearance`, `mfa`) ra khỏi tên vai trò thành các vị từ rõ ràng.",
      },
      "authz-q2": {
        conceptTag: "bola-idor",
        question:
          "Một route API kiểm tra `requireRole('customer')` rồi thực thi `SELECT * FROM orders WHERE id = $1` mà không kiểm tra `user_id`. Đây là lỗ hổng gì?",
        options: {
          a: {
            text: "Broken Object Level Authorization (BOLA / IDOR)—RBAC chỉ kiểm tra năng lực vai trò mà bỏ qua xác thực thuộc tính sở hữu tài nguyên.",
          },
          b: {
            text: "Đầu độc bộ nhớ đệm DNS (DNS cache poisoning).",
            whyWrong: "Đây là lỗi phân quyền API, không phải DNS.",
          },
          c: {
            text: "Âm tính giả của Bloom filter.",
            whyWrong: "Không liên quan đến cấu trúc dữ liệu xác suất.",
          },
          d: {
            text: "Hạ cấp bắt tay TLS 1.3.",
            whyWrong:
              "Bảo mật tầng truyền tải không sửa được lỗi thiếu phân quyền mức đối tượng.",
          },
        },
        explanation:
          "BOLA (OWASP API1) xảy ra bất cứ khi nào endpoint chỉ xác minh vai trò RBAC thô thay vì thuộc tính sở hữu đối tượng/tenant.",
      },
      "authz-q3": {
        conceptTag: "đánh-đổi-abac",
        question:
          "Nhược điểm vận hành kinh điển của ABAC thuần túy so với RBAC đơn giản là gì?",
        options: {
          a: {
            text: "Khả năng kiểm toán và 'tra cứu ngược' ('liệt kê mọi người dùng có thể truy cập File X ngay lúc này') khó hơn vì quyền phụ thuộc vào thuộc tính lúc chạy.",
          },
          b: {
            text: "ABAC không thể kiểm tra thuộc tính MFA hay địa chỉ IP.",
            whyWrong:
              "Kiểm tra thuộc tính môi trường lúc chạy chính là thế mạnh hàng đầu của ABAC.",
          },
          c: {
            text: "ABAC vô hiệu hóa mã hóa HTTPS.",
            whyWrong: "Phân quyền trực giao với TLS.",
          },
          d: {
            text: "ABAC chỉ hoạt động với file XML trên Windows.",
            whyWrong:
              "ABAC hiện đại chạy qua JSON/Rego/Cedar trên mọi nền tảng.",
          },
        },
        explanation:
          "Kiến trúc lai giữ RBAC thô để dễ quản trị và xếp các điều kiện ABAC lên trên để kiểm soát ngữ cảnh chi tiết.",
      },
      "authz-q4": {
        conceptTag: "mặc-định-từ-chối",
        question:
          "Quy tắc thiết kế nền tảng nào mà mọi Policy Enforcement Point (PEP) phải tuân thủ khi nguồn thuộc tính bị timeout hoặc không có rule nào khớp?",
        options: {
          a: {
            text: "Fail closed (Mặc định từ chối — Deny by default).",
          },
          b: {
            text: "Fail open (Mặc định cho phép — Allow by default) để request không bao giờ gặp lỗi 403.",
            whyWrong:
              "Fail open cấp quyền truy cập trái phép khi xảy ra sự cố.",
          },
          c: {
            text: "Tạm thời nâng cấp người gọi lên `admin`.",
            whyWrong: "Tuyệt đối không leo thang đặc quyền khi có lỗi.",
          },
          d: {
            text: "Bỏ qua luôn cả bước xác thực.",
            whyWrong: "Cả authn và authz đều bắt buộc phải fail closed.",
          },
        },
        explanation:
          "Default-deny đảm bảo các trường hợp biên chưa mô hình hóa và trục trặc dependency không bao giờ làm rò rỉ dữ liệu được bảo vệ.",
      },
      "authz-q5": {
        conceptTag: "policy-engines",
        question:
          "Những công cụ mã nguồn mở/đám mây nào tiêu biểu cho đánh giá ABAC / policy-as-code hiện đại?",
        options: {
          a: {
            text: "Open Policy Agent (OPA / Rego), AWS Cedar và các khóa điều kiện AWS IAM Condition.",
          },
          b: {
            text: "Thẻ HTML `<meta>` và CSS media queries.",
            whyWrong:
              "Định kiểu trình duyệt không liên quan gì đến phân quyền backend.",
          },
          c: {
            text: "Checksum UDP.",
            whyWrong:
              "Checksum tầng giao vận phát hiện lỗi bit, không đánh giá chính sách truy cập.",
          },
          d: {
            text: "Header CORS `Access-Control-Allow-Origin`.",
            whyWrong:
              "CORS là chính sách đọc của trình duyệt, không phải phân quyền backend.",
          },
        },
        explanation:
          "OPA, Cedar và IAM Conditions tách rời quy tắc phân quyền khỏi code ứng dụng và đánh giá các thuộc tính có cấu trúc một cách tất định.",
      },
    },
    realWorldUseCases: [
      {
        system: "AWS IAM Policies & Cedar (Amazon Verified Permissions)",
        scenario:
          "Kết hợp gắn danh tính/vai trò với các khóa điều kiện phong phú (`aws:SourceIp`, `aws:MultiFactorAuthPresent`, tag tài nguyên).",
        whyItFits:
          "Mở rộng quản trị cloud doanh nghiệp qua hàng nghìn tài khoản mà không phải tạo vai trò riêng cho từng tổ hợp tag/IP.",
      },
      {
        system: "Open Policy Agent (OPA) trong Kubernetes & Microservices",
        scenario:
          "Đánh giá dữ liệu JSON có cấu trúc (`user`, `method`, `path`, `tenant`, `deviceTrust`) dựa trên các chính sách Rego được quản lý phiên bản.",
        whyItFits:
          "Tập trung hóa logic chính sách kèm unit test trong khi thực thi đánh giá cục bộ dưới <1 ms.",
      },
    ],
    tradeOffs: {
      pros: [
        "RBAC mang lại sự đơn giản và khả năng kiểm toán vượt trội cho các quyền tổ chức mức thô.",
        "ABAC triệt tiêu bùng nổ vai trò bằng cách thực thi linh hoạt quyền sở hữu, clearance, MFA và ngữ cảnh mạng.",
      ],
      cons: [
        "RBAC thuần dễ cấp quá quyền chéo phòng ban/tenant trừ khi vai trò phình to theo cấp số nhân.",
        "ABAC thuần làm phức tạp khâu kiểm toán quyền và đòi hỏi cung cấp thuộc tính tin cậy với độ trễ thấp.",
      ],
      useWhen:
        "Dùng RBAC cho tập năng lực thô; xếp thêm ABAC (hoặc ReBAC) bất cứ khi nào multi-tenancy, quyền sở hữu đối tượng, phân loại bảo mật hay trạng thái lúc chạy đóng vai trò quan trọng.",
      avoidWhen:
        "Mã hóa cứng tenant ID hoặc object ID vào hàng nghìn chuỗi vai trò RBAC tĩnh.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Nếu một API xác minh được vai trò `editor` của người dùng trong JWT, coi như bước phân quyền đã xong.",
        reality:
          "Kiểm tra vai trò thô mà thiếu xác minh đối tượng/tenant/thuộc tính sẽ để ngỏ toang lỗ hổng rò rỉ dữ liệu chéo tenant BOLA (IDOR).",
      },
      {
        misconception: "RBAC và ABAC loại trừ lẫn nhau.",
        reality:
          "Đa số hệ thống production kết hợp vai trò RBAC (`editor`) với điều kiện ABAC (`subject.dept === doc.dept && mfaVerified`).",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Đánh giá một engine chính sách 5 quy tắc tất định kết hợp kiểm tra hành động theo vai trò nền với thuộc tính phòng ban, clearance, MFA và IP.",
        "Giả định các thuộc tính chủ thể và tài nguyên là đáng tin cậy và được cung cấp kịp thời.",
      ],
      limitations: [
        "Không mô hình hóa Relationship-Based Access Control (ReBAC / duyệt đồ thị Zanzibar) hay xung đột chính sách kiểu Deny-ghi-đè-Allow tường minh.",
        "Mô hình hóa đánh giá đơn tài nguyên thay vì đẩy truy vấn chính sách hàng loạt xuống chỉ mục SQL/search.",
      ],
      disclaimer:
        "Bộ so sánh chính sách phân quyền phục vụ học tập; luôn kiểm thử các quy tắc phân quyền production bằng unit/integration test mặc định từ chối.",
    },
    keyTakeaways: [
      "RBAC ánh xạ quyền vào các vai trò tĩnh; ABAC đánh giá thuộc tính của chủ thể, tài nguyên, hành động và môi trường.",
      "RBAC thô thiếu vị từ sở hữu/ngữ cảnh sẽ dẫn tới lỗ hổng BOLA/IDOR chéo tenant hoặc bùng nổ vai trò.",
      "Kết hợp lai RBAC + ABAC với nguyên tắc mặc định từ chối (fail-closed default-deny) mang lại cả sự rõ ràng lẫn bảo vệ chi tiết.",
    ],
    references: {
      "ref-nist-abac": {
        title:
          "NIST SP 800-162: Guide to Attribute Based Access Control (ABAC) Definition and Considerations",
        note: "Định nghĩa chuẩn mực của NIST về thuộc tính chủ thể, đối tượng, môi trường trong ABAC cùng các đánh đổi doanh nghiệp.",
      },
      "ref-owasp-api-top10": {
        title:
          "OWASP API Security Top 10 — API1:2023 Broken Object Level Authorization",
        note: "Giải thích vì sao kiểm tra ở mức đối tượng và thuộc tính là tối cần thiết vượt lên trên kiểm tra vai trò.",
      },
    },
  },

  // =========================================================================
  // 78. CORS, CSRF and XSS
  // =========================================================================
  "t10-78-cors-csrf-and-xss": {
    title: "CORS, CSRF và XSS",
    subtitle:
      "Tách bạch quy tắc đọc theo origin của trình duyệt, giả mạo request qua cookie ngầm định và tiêm mã kịch bản",
    summary:
      "Thử nghiệm trong một sandbox bảo mật trình duyệt khép kín để chứng minh vì sao CORS không bao giờ thay thế xác thực, cách SameSite + CSRF token chặn các lệnh POST giả mạo liên trang, và cách output encoding + CSP vô hiệu hóa XSS.",
    learningObjectives: [
      "Phân biệt rõ ràng CORS (nới lỏng hạn chế đọc Same-Origin của trình duyệt), CSRF (lạm dụng cookie tự đính kèm liên trang) và XSS (thực thi script của kẻ tấn công ngay trong origin của bạn).",
      "Chứng minh vì sao CORS không mang lại bất kỳ sự bảo vệ nào trước các client không phải trình duyệt (`curl`, script) và tuyệt đối không được thay thế auth/authz phía server.",
      "Chọn đúng biện pháp phòng thủ cho từng mối đe dọa: allowlist origin CORS tường minh, `SameSite=Lax` + CSRF token, và mã hóa đầu ra theo ngữ cảnh + CSP nghiêm ngặt.",
    ],
    theorySections: {
      "websec-cors-boundary": {
        heading:
          "CORS là cổng đọc của trình duyệt — KHÔNG BAO GIỜ là Xác thực hay Phân quyền",
        summary:
          "CORS chỉ cho trình duyệt biết origin bên thứ ba nào được phép đọc phản hồi qua JS; `curl` và các lời gọi backend hoàn toàn bỏ qua CORS.",
        body: "Theo mặc định, trình duyệt thực thi **Chính sách cùng nguồn (Same-Origin Policy - SOP)**: JavaScript trên `https://evil.sim` không thể đọc phản hồi HTTP từ `https://api.bank.sim`. **CORS** (`Access-Control-Allow-Origin`) nới lỏng có chọn lọc SOP cho các origin frontend được phê duyệt (và kích hoạt kiểm tra tiền kiểm `OPTIONS` preflight cho các request không đơn giản). Hai sự thật cốt tử: (1) Các công cụ ngoài trình duyệt (`curl`, script Python, bot tấn công) không bao giờ thực thi CORS—nên một API thiếu xác thực vẫn phơi bày hoàn toàn ngay cả khi có header CORS chặt chẽ; (2) CORS *không* chặn các request liên trang đơn giản làm thay đổi trạng thái (như `<form>` POST ẩn) thực thi trên server của bạn—việc đó đòi hỏi phòng thủ CSRF!",
        keyPoints: [
          "Không bao giờ dùng `Access-Control-Allow-Origin: *` đi kèm `Access-Control-Allow-Credentials: true` (trình duyệt sẽ từ chối, và việc phản xạ tùy ý header `Origin` làm rò rỉ dữ liệu người dùng).",
          "CORS thực thi *chính sách đọc của trình duyệt client*, không phải xác thực phía server.",
          "Kiểm tra preflight `OPTIONS` giúp giảm các lệnh ghi JSON chéo origin vô ý, nhưng HTML form POST bỏ qua preflight trừ khi bị chặn bởi cơ chế phòng thủ CSRF.",
        ],
      },
      "websec-csrf-vs-xss": {
        heading:
          "CSRF (Hành động giả mạo liên trang) vs. XSS (Thực thi Script nội tại Origin)",
        summary:
          "CSRF đánh lừa trình duyệt gửi cookie hợp lệ từ một trang *khác*; XSS chạy JS độc hại ngay *bên trong* trang của chính bạn.",
        body: "Trong **CSRF**, nạn nhân đang đăng nhập vào `bank.sim` ghé thăm `evil.sim`, trang này âm thầm gửi một `<form method=\"POST\" action=\"https://bank.sim/transfer\">` vô hình. Vì cookie là chứng chỉ ngầm định (ambient credentials), trình duyệt tự động đính kèm session cookie! Phòng thủ bằng cookie **`SameSite=Lax` (hoặc `Strict`)** kết hợp **anti-CSRF token** không thể đoán (hoặc custom header/Fetch Metadata). Ngược lại, **XSS** tiêm JavaScript thực thi được (`<script>...</script>`) vào chính `bank.sim`—vượt qua hoàn toàn SOP, CORS và cả CSRF token! Phòng thủ XSS chủ yếu qua **mã hóa đầu ra theo ngữ cảnh (context-aware output encoding)** (template tự thoát như React, tuyệt đối tránh đổ HTML chưa tin vào `innerHTML`) và **Content Security Policy (CSP)** nghiêm ngặt, cộng thêm cookie `HttpOnly` để làm chậm việc đánh cắp thông tin xác thực.",
        keyPoints: [
          "CSRF lợi dụng **cơ chế tự động đính kèm cookie của trình duyệt**; XSS lợi dụng **việc thiếu mã hóa đầu ra / các DOM sink không an toàn**.",
          "Nếu trang của bạn dính XSS, kẻ tấn công có thể đọc CSRF token ngay từ DOM và bắn các lời gọi `fetch()` đã xác thực—nên ngăn chặn XSS là nền tảng.",
          "Mọi thử nghiệm trong bài lab này 100% là mô phỏng trong bộ nhớ; tuyệt đối không gửi payload thử nghiệm tới các hệ thống bên ngoài.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Chứng minh curl ngoài trình duyệt vượt qua CORS",
        "Gia cố CORS + Kiểm tra xác thực Server",
        "Chặn CSRF bằng SameSite=Lax & CSRF token",
        "Vô hiệu hóa XSS bằng mã hóa đầu ra & CSP chặt",
      ],
      challengeTargetSummary:
        "Quan sát curl vượt qua CORS khi thiếu server auth, giảm thiểu CSRF qua SameSite/token và vô hiệu hóa XSS qua output encoding hoặc CSP.",
    },
    guidedSteps: {
      "websec-step-1": {
        title: "Chứng minh CORS không bao giờ chặn được Client ngoài trình duyệt",
        instruction:
          "Ở tab `CORS` với `Server Auth Check: OFF`, nhấn `Test Non-Browser curl CLI`, sau đó bật `Server Auth Check: ON` và thử lại.",
        recommendedAction:
          "Thử `curl CLI` khi Auth OFF, sau đó bật Server Auth ON và thử lại.",
        observationPrompt:
          "Khi Server Auth OFF, `curl` phớt lờ hoàn toàn CORS và thành công; chỉ xác thực thực sự phía server mới chặn được `curl`.",
      },
      "websec-step-2": {
        title: "Giảm thiểu Cross-Site Request Forgery (CSRF)",
        instruction:
          "Chuyển sang tab `CSRF`, bật `Cookie SameSite: Lax` và `Anti-CSRF Token: ON`, rồi nhấn `Simulate Cross-Site Form POST Attack`.",
        recommendedAction:
          "Bật SameSite=Lax + Anti-CSRF Token, sau đó chạy mô phỏng CSRF.",
        observationPrompt:
          "Trước đó cuộc tấn công thành công âm thầm; với `SameSite=Lax` + kiểm tra CSRF nó bị chặn gọn gàng.",
      },
      "websec-step-3": {
        title: "Vô hiệu hóa XSS vượt ra ngoài `HttpOnly`",
        instruction:
          "Chuyển sang tab `XSS`, thử trước với chỉ `HttpOnly: ON`, sau đó bật `Output Encoding: ON` và `Strict CSP: ON`.",
        recommendedAction:
          "Bật Output Encoding + Strict CSP và nhấn `Simulate Untrusted Script Payload`.",
        observationPrompt:
          "Chỉ riêng `HttpOnly` vẫn để JS được tiêm thực thi các lời gọi `fetch()` nội tại origin; Output Encoding + CSP vô hiệu hóa quá trình thực thi script.",
      },
    },
    experiments: {
      "websec-exp-httponly-myth": {
        title: "Vì sao chỉ riêng `HttpOnly` không ngăn được tác hại của XSS",
        hypothesis:
          "Chạy `Simulate Untrusted Script Payload` với `HttpOnly: ON`, `Output Encoding: OFF` và `CSP: OFF` vẫn cho phép JS độc hại thực thi bên trong DOM.",
        controlsToAdjust: [
          "Tab XSS",
          "Output Encoding: OFF",
          "CSP: OFF",
          "HttpOnly: ON",
          "Simulate Payload",
        ],
        expectedObservation:
          "Chuỗi thô `document.cookie` không bị đọc, nhưng JS vẫn thực thi trong origin và bắn đi các request đã xác thực.",
        takeaway:
          "Thoát ký tự đầu ra + CSP nghiêm ngặt mới chặn thực thi XSS; `HttpOnly` chỉ là lớp khoanh vùng thứ cấp.",
      },
      "websec-exp-cors-wildcard": {
        title: "CORS Wildcard vs Allowlist Origin tường minh",
        hypothesis:
          "Đổi `Allow-Origin` từ `*` thành `https://app.bank.sim` chặn được JS trình duyệt trên `https://evil.sim` đọc phản hồi.",
        controlsToAdjust: [
          "Tab CORS",
          "So sánh Allow-Origin * vs https://app.bank.sim trên Evil Browser Fetch",
        ],
        expectedObservation:
          "Allowlist origin nghiêm ngặt chặn các lượt đọc chéo origin không tin cậy từ trình duyệt.",
        takeaway:
          "Luôn ghim chính xác các origin tin cậy trong CORS thay vì phản xạ tùy ý header `Origin`.",
      },
    },
    failureScenarios: {
      "websec-fail-cors-auth": {
        title: "Coi kiểm tra Origin của CORS là bước phân quyền API",
        trigger:
          "Nhóm phát triển cấu hình `Access-Control-Allow-Origin: https://app.company.com` trên một endpoint admin nội bộ nhưng bỏ qua kiểm tra JWT/session.",
        impact:
          "Bất kỳ kẻ tấn công nào chạy `curl` hoặc script backend đều gọi thẳng tới endpoint đó mà không gặp bất kỳ rào cản CORS nào.",
        mitigation:
          "Thực thi xác thực và phân quyền chặt chẽ trên mọi endpoint server độc lập với các header CORS của trình duyệt.",
      },
      "websec-fail-xss-bypasses-csrf": {
        title: "Stored XSS làm vô hiệu hóa CSRF Token",
        trigger:
          "Ứng dụng kiểm tra CSRF token chuẩn xác trên mọi lệnh POST, nhưng lại render tiểu sử người dùng chưa làm sạch qua `dangerouslySetInnerHTML`.",
        impact:
          "Script được tiêm chạy ngay bên trong origin ứng dụng, đọc CSRF token hợp lệ từ DOM/thẻ meta và gửi đi các hành động giả mạo.",
        mitigation:
          "Triệt tiêu XSS qua thoát ký tự theo ngữ cảnh, làm sạch bằng DOMPurify khi bắt buộc dùng HTML và CSP dựa trên nonce nghiêm ngặt.",
      },
    },
    challenge: {
      title: "Làm chủ bộ ba bảo mật Web (CORS, CSRF, XSS)",
      prompt:
        "Hoàn thành cả ba bài kiểm tra sandbox: (1) quan sát `curl` vượt qua CORS khi Server Auth đang OFF, (2) chặn một cuộc tấn công CSRF bằng `SameSite=Lax` hoặc anti-CSRF token, và (3) vô hiệu hóa một payload XSS qua Output Encoding hoặc CSP.",
      hints: [
        "Tab CORS: nhấn `Test Non-Browser curl CLI` trước khi bật Server Auth.",
        "Tab CSRF: bật `Cookie SameSite: Lax` và nhấn `Simulate Cross-Site Form POST Attack`.",
        "Tab XSS: bật `Output Encoding: ON` và nhấn `Simulate Untrusted Script Payload`.",
      ],
      successMessage:
        "Đã kiểm chứng bộ ba bảo mật Web! Bạn đã phân tách rạch ròi mô hình đe dọa và phòng thủ cho CORS, CSRF và XSS.",
    },
    nodeExplanations: {
      "browser-sop": {
        label: "Ranh giới bảo mật trình duyệt (SOP/CORS/CSP)",
        role: "Thực thi Chính sách cùng nguồn (SOP), khả năng hiển thị phản hồi CORS, quy tắc cookie SameSite và Content Security Policy.",
        healthyBehavior:
          "Chặn đọc JS chéo origin (`CORS`), gỡ bỏ cookie liên trang (`SameSite=Lax`) và chặn script nội tuyến (`CSP`).",
        failureMode:
          "Không thể bảo vệ trước HTTP client ngoài trình duyệt (`curl`) và thất bại nếu server trả về `*` hoặc thiếu CSP.",
        tuningTip:
          "Kết hợp `SameSite=Lax`, allowlist origin nghiêm ngặt và CSP dựa trên nonce (`script-src 'nonce-...'`).",
      },
      "origin-server": {
        label: "Backend API Server",
        role: "Kiểm tra token/session xác thực, anti-CSRF token và mã hóa đầu ra HTML/JSON.",
        healthyBehavior:
          "Từ chối các lệnh `curl` chưa xác thực (`401`), các lệnh POST liên trang giả mạo (`403`) và thoát ký tự đầu vào người dùng chưa tin cậy.",
        failureMode:
          "Ỷ lại vào CORS để bảo mật hoặc render dữ liệu người dùng chưa thoát ký tự gây ra các vụ xâm nhập nghiêm trọng.",
        tuningTip:
          "Thiết lập `X-Content-Type-Options: nosniff` và `Content-Type: application/json` trên các API endpoint.",
      },
    },
    quiz: {
      "websec-q1": {
        conceptTag: "cors-không-phải-xác-thực",
        question:
          "Vì sao việc cấu hình `Access-Control-Allow-Origin: https://trusted.app` KHÔNG bảo vệ được một API endpoint khỏi truy cập trái phép?",
        options: {
          a: {
            text: "CORS chỉ được thực thi bởi trình duyệt web; kẻ tấn công dùng `curl`, Python hay script server bỏ qua hoàn toàn CORS trừ khi API tự thực thi xác thực.",
          },
          b: {
            text: "Trình duyệt xóa bỏ mã hóa HTTPS bất cứ khi nào có header CORS.",
            whyWrong: "TLS vẫn hoạt động bình thường cùng với CORS.",
          },
          c: {
            text: "CORS chỉ áp dụng cho cơ sở dữ liệu SQL, không áp dụng cho HTTP API.",
            whyWrong:
              "CORS thuần túy là cơ chế HTTP header trên trình duyệt.",
          },
          d: {
            text: "CORS tự động đăng nhập mọi người dùng với quyền admin.",
            whyWrong: "CORS không xác thực cũng không nâng vai trò.",
          },
        },
        explanation:
          "CORS chỉ nới lỏng quyền *đọc* của Chính sách cùng nguồn bên trong trình duyệt; xác thực và phân quyền phía server vẫn luôn bắt buộc.",
      },
      "websec-q2": {
        conceptTag: "csrf-vs-xss",
        question: "Sự khác biệt mấu chốt giữa CSRF và XSS là gì?",
        options: {
          a: {
            text: "CSRF lừa trình duyệt nạn nhân trên một origin *của kẻ tấn công* bắn request tự động đính kèm cookie ngầm định; XSS thực thi JavaScript của kẻ tấn công ngay *bên trong* origin của nạn nhân.",
          },
          b: {
            text: "CSRF chỉ ảnh hưởng tới PostgreSQL trong khi XSS chỉ ảnh hưởng tới Redis.",
            whyWrong: "Cả hai đều là lỗ hổng trình duyệt/ứng dụng web.",
          },
          c: {
            text: "XSS tự động bị chặn bởi cookie `SameSite=Lax`.",
            whyWrong: "`SameSite` giảm thiểu CSRF, KHÔNG chống được XSS.",
          },
          d: {
            text: "CSRF cho phép đọc mọi dữ liệu từ `document.cookie` chéo origin.",
            whyWrong:
              "CSRF là giả mạo request mù (lạm dụng thao tác ghi/hành động); XSS mới chạy JS bên trong origin.",
          },
        },
        explanation:
          "Vì XSS thực thi ngay bên trong origin của bạn, nó vượt qua cả SOP lẫn CSRF token.",
      },
      "websec-q3": {
        conceptTag: "phòng-thủ-csrf",
        question:
          "Sự kết hợp nào bảo vệ vững chắc các endpoint thay đổi trạng thái xác thực bằng cookie khỏi CSRF?",
        options: {
          a: {
            text: "Session cookie `SameSite=Lax` (hoặc `Strict`) đi kèm anti-CSRF token không thể đoán theo từng phiên/request (hoặc custom header được kiểm tra phía server).",
          },
          b: {
            text: "Dùng request `GET` cho lệnh chuyển tiền thay vì `POST`.",
            whyWrong:
              "Thay đổi trạng thái qua `GET` còn dễ bị giả mạo hơn qua thẻ `<img>` và vi phạm tính an toàn HTTP.",
          },
          c: {
            text: "Đặt `Access-Control-Allow-Origin: *`.",
            whyWrong:
              "CORS wildcard không chặn được HTML `<form>` POST liên trang.",
          },
          d: {
            text: "Vô hiệu hóa chứng chỉ TLS.",
            whyWrong: "Vô hiệu hóa TLS phá vỡ bảo mật đường truyền.",
          },
        },
        explanation:
          "Phòng thủ theo chiều sâu kết hợp `SameSite=Lax` với synchronizer CSRF token và kiểm tra `Sec-Fetch-Site`.",
      },
      "websec-q4": {
        conceptTag: "phòng-thủ-xss",
        question:
          "Biện pháp phòng thủ tận gốc hàng đầu chống lại Cross-Site Scripting (XSS) là gì?",
        options: {
          a: {
            text: "Mã hóa/thoát ký tự đầu ra theo ngữ cảnh (ví dụ thoát tự động React JSX / DOM API an toàn thay vì `innerHTML` thô) kết hợp Content Security Policy (CSP) nghiêm ngặt.",
          },
          b: {
            text: "Đặt `SameSite=None` trên cookie.",
            whyWrong:
              "`SameSite=None` làm yếu lớp bảo vệ CSRF và không chặn được XSS.",
          },
          c: {
            text: "Chỉ dựa vào `HttpOnly` trong khi vẫn render trực tiếp các thẻ `<script>` chưa thoát ký tự.",
            whyWrong:
              "Script XSS vẫn có thể gọi API của bạn qua `fetch()` ngay trong origin ngay cả khi `HttpOnly` ẩn chuỗi cookie thô.",
          },
          d: {
            text: "Thêm header preflight CORS.",
            whyWrong:
              "XSS thực thi cùng origin, nơi CORS không hề có tác dụng.",
          },
        },
        explanation:
          "OWASP XSS Prevention nhấn mạnh thoát ký tự/làm sạch nghiêm ngặt theo ngữ cảnh kết hợp CSP phòng thủ theo chiều sâu.",
      },
      "websec-q5": {
        conceptTag: "cors-preflight",
        question:
          "Vì sao trình duyệt gửi một request tiền kiểm `OPTIONS` trước khi gửi `Content-Type: application/json` kèm `Authorization: Bearer ...` chéo origin?",
        options: {
          a: {
            text: "Các header/content-type không đơn giản đòi hỏi sự cho phép CORS tường minh từ server (`Access-Control-Allow-*`) trước khi trình duyệt phát đi request thực tế.",
          },
          b: {
            text: "Để nén JSON payload thành Protobuf nhị phân.",
            whyWrong:
              "Preflight là bước bắt tay kiểm tra chính sách cấp phép cho trình duyệt, không phải nén dữ liệu.",
          },
          c: {
            text: "Để vượt qua bước kiểm tra xác thực của server.",
            whyWrong: "Preflight không bao giờ vượt qua xác thực server.",
          },
          d: {
            text: "Vì `OPTIONS` trả về schema của cơ sở dữ liệu.",
            whyWrong:
              "`OPTIONS` chỉ trả về các header năng lực cho phép của CORS.",
          },
        },
        explanation:
          "Preflight bảo vệ các server cũ vốn không được thiết kế để nhận các custom header hay JSON body chéo origin.",
      },
    },
    realWorldUseCases: [
      {
        system: "SPA hiện đại + Backend API (`SameSite=Lax` + CORS Allowlist + CSP)",
        scenario:
          "Áp đặt allowlist chính xác các origin frontend trong CORS, `SameSite=Lax` + header CSRF cho các route dùng cookie, cùng CSP theo nonce + tự động thoát ký tự JSX.",
        whyItFits:
          "Tách bạch kiểm soát đọc chéo origin, miễn nhiễm CSRF và phòng thủ tiêm script thành các lớp trực giao sạch sẽ.",
      },
      {
        system: "Gia cố ứng dụng Web theo OWASP ASVS",
        scenario:
          "Kiểm toán các web API để phát hiện thiếu xác thực server phía sau CORS, kiểm tra `Sec-Fetch-Site` / CSRF token và các DOM sink không an toàn.",
        whyItFits:
          "Bắt trúng ba hiểu lầm ranh giới trình duyệt phổ biến nhất trong các đợt rà soát bảo mật.",
      },
    ],
    tradeOffs: {
      pros: [
        "Phân tách rõ ràng CORS, CSRF và XSS ngăn ngừa cảm giác an toàn giả tạo do dùng nhầm header.",
        "Phòng thủ theo chiều sâu (`SameSite` + CSRF token, Output Encoding + CSP + `HttpOnly`) sống sót qua các sai sót đơn lẻ ở từng lớp.",
      ],
      cons: [
        "CSP nghiêm ngặt (`script-src 'nonce-...'`) đòi hỏi kỷ luật cao với script nội tuyến, mã nhúng bên thứ ba và widget phân tích.",
        "Cookie `SameSite=Lax` / `Strict` đòi hỏi thiết kế cẩn thận quanh các luồng SSO đa domain hoặc iframe nhúng.",
      ],
      useWhen:
        "Xây dựng bất kỳ ứng dụng web tương tác trình duyệt, API gateway hoặc endpoint callback OAuth nào.",
      avoidWhen:
        "Đừng bao giờ mặc định CORS bảo vệ được endpoint server hay `HttpOnly` làm cho DOM XSS trở nên vô hại.",
    },
    commonMisconceptions: [
      {
        misconception:
          "CORS bảo vệ backend API của tôi khỏi các bên gọi trái phép.",
        reality:
          "CORS chỉ được thực thi bởi trình duyệt web; `curl`, Postman và script của kẻ tấn công phớt lờ hoàn toàn các header CORS.",
      },
      {
        misconception: "Thêm `HttpOnly` vào cookie làm cho XSS trở nên vô hại.",
        reality:
          "XSS chạy bên trong origin của bạn vẫn có thể gọi trực tiếp các endpoint API đã xác thực qua `fetch()` mà chẳng cần đọc `document.cookie`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình bảo mật trình duyệt khép kín 100% trong bộ nhớ; hoàn toàn không có request mạng thật hay lệnh `eval` / tiêm script DOM thật nào xảy ra.",
        "Giả định trình duyệt hiện đại thực thi chuẩn Same-Origin Policy, `SameSite` và các chỉ thị CSP Level 2+.",
      ],
      limitations: [
        "Đơn giản hóa việc cache preflight CORS (`Access-Control-Max-Age`), Fetch Metadata (`Sec-Fetch-Site`) và các chi tiết làm sạch của DOMPurify.",
        "Không mô phỏng Subresource Integrity (SRI), Trusted Types hay phân tích cú pháp DOM-based XSS sink.",
      ],
      disclaimer:
        "Trình mô phỏng mối đe dọa trình duyệt khép kín phục vụ học tập; hãy tuân thủ các OWASP Cheat Sheet cho cấu hình HTTP header và thoát ký tự trên production.",
    },
    keyTakeaways: [
      "CORS điều phối quyền đọc JS chéo origin trên trình duyệt—nó KHÔNG phải xác thực hay phân quyền.",
      "CSRF lạm dụng cookie tự đính kèm liên trang; đánh bại nó bằng `SameSite=Lax/Strict` + anti-CSRF token.",
      "XSS thực thi JS ngay trong origin của bạn; đánh bại nó bằng mã hóa đầu ra theo ngữ cảnh + CSP nghiêm ngặt.",
    ],
    references: {
      "ref-owasp-csrf": {
        title: "OWASP Cross-Site Request Forgery Prevention Cheat Sheet",
        note: "Bao quát các lớp phòng thủ `SameSite`, synchronizer token, custom header và Fetch Metadata.",
      },
      "ref-mdn-cors": {
        title: "MDN Web Docs: Cross-Origin Resource Sharing (CORS)",
        note: "Giải thích Chính sách cùng nguồn (SOP), request đơn giản vs tiền kiểm preflight và quy tắc CORS có chứng chỉ.",
      },
    },
  },

  // =========================================================================
  // 79. API Security and Rate Limiting
  // =========================================================================
  "t10-79-api-security-and-rate-limiting": {
    title: "Bảo mật API và Rate Limiting",
    subtitle:
      "Bảo vệ các hệ thống xác thực & API gốc khỏi dò mật khẩu hàng loạt, bão lưu lượng đột biến và cạn kiệt tài nguyên",
    summary:
      "Bảo vệ `auth-service` và `identity-db` trước đợt tấn công nhồi thông tin đăng nhập (credential stuffing) dạng burst 200 RPS trong topology DES 3D trực tiếp bằng cách tinh chỉnh chiến lược rate-limiting tại gateway (`sliding_window`) và load shedding thích ứng.",
    learningObjectives: [
      "Giải thích cách rate limiting API, giới hạn schema/payload và load shedding giảm thiểu dò mật khẩu brute-force, credential stuffing và bão DoS/ngốn chi phí.",
      "So sánh điều tiết tiếp nhận tại biên (`429`) với xả tải dựa trên hàng đợi khi quá tải (`503`) trong các đợt tăng đột biến lưu lượng.",
      "Cấu hình `sec-gateway` với `sliding_window` và Load Shedding ON sao cho độ trễ origin được bảo vệ duy trì `p95 <= 60 ms` ngay cả dưới đợt bão 200 RPS.",
    ],
    theorySections: {
      "apisec-abuse-vectors": {
        heading:
          "Vì sao Rate Limiting & Hạn mức tài nguyên là lá chắn bảo mật API cốt lõi",
        summary:
          "OWASP API4 (Unrestricted Resource Consumption) biến việc thiếu hạn mức thành lỗ hổng brute-force và sự cố sập khả dụng.",
        body: "Chỉ riêng xác thực không ngăn được kẻ tấn công dội hàng nghìn RPS vào `/login`, `/otp/verify` hoặc các endpoint tìm kiếm đắt đỏ. Nếu thiếu hạn mức theo IP, theo tài khoản và theo tenant (**OWASP API4:2023 Unrestricted Resource Consumption**), kẻ tấn công sẽ chạy credential stuffing, dò quét tài khoản và vắt kiệt CPU bất đối xứng (ví dụ kích hoạt hàm băm mật khẩu `bcrypt`/`argon2` tốn kém trên `auth-service` và làm cạn kết nối `identity-db`). Đặt một edge gateway nhanh (`sec-gateway`) phía trước `auth-service` giúp từ chối các lời gọi dư thừa chỉ trong ~4 ms trước khi hàm băm tốn kém hay truy vấn SQL kịp chạy.",
        keyPoints: [
          "Tách biệt giới hạn *danh tính/tài khoản* (ví dụ 5 lần đăng nhập sai/phút mỗi email) khỏi giới hạn *IP/subnet* để tránh khóa nhầm các NAT doanh nghiệp dùng chung.",
          "Kết hợp rate limiting (hạn mức theo danh tính) với **load shedding** (chốt chặn bão hòa toàn cục) để botnet phân tán qua hàng nghìn IP vẫn không thể đánh sập `identity-db`.",
          "Luôn áp đặt giới hạn chặt chẽ kích thước body request, trần phân trang tối đa và timeout ngay tại gateway.",
        ],
      },
      "apisec-sliding-vs-fixed": {
        heading:
          "Độ chính xác Sliding Window & Bảo vệ độ trễ hệ thống phía sau",
        summary:
          "Bộ đếm Sliding Window triệt tiêu đợt burst 2x tại ranh giới của Fixed Window trong khi Load Shedding giữ hàng đợi gateway nông.",
        body: "Trong topology `sec-api-gateway-ratelimit`, `client-edge` phát ra lưu lượng dạng burst trung bình 200 RPS (vọt lên 280 RPS mỗi 900 ms) hướng vào giới hạn gateway 130 req/s. Với `fixed_window`, các mép ranh giới để lọt tới 2x hạn mức tràn vào `auth-service` và `identity-db` cùng lúc; nếu `sec-gateway` xếp hàng các đợt đỉnh nhọn dư thừa khi `Load Shedding: OFF`, độ trễ đuôi (tail latency) leo thang khi request phải chờ hàng. Bật **`sliding_window`** + **`Load Shedding: ON`** giữ hàng đợi `sec-gateway` nông (`<= 12`) và giữ độ trễ p95 đầu cuối dưới `60 ms` cho các request được tiếp nhận ngay cả giữa đợt lũ lưu lượng.",
        keyPoints: [
          "Trả về `429 Too Many Requests` kèm `Retry-After` gọn gàng; không bao giờ làm rò rỉ stack trace hay gợi ý sự tồn tại của tài khoản nội bộ khi điều tiết xác thực.",
          "Lưu ý rằng các lượt từ chối chủ ý `429`/`503` làm tăng tổng số bị từ chối—điều quan trọng trong một đợt bão tấn công là bảo vệ độ trễ cho request hợp lệ (`p95 <= 60 ms`) và ngăn kiệt quệ `identity-db`!",
          "Kết hợp rate limit tại biên với quy tắc WAF, thử thách bot và khóa/CAPTCHA lũy tiến khi đăng nhập sai tại các perimeter gateway thực tế.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Độ trễ Origin được bảo vệ",
    },
    guidedSteps: {
      "apisec-step-1": {
        title: "Quan sát bão lưu lượng nền dưới Fixed Window",
        instruction:
          "Chạy mô phỏng ở mức mặc định 200 RPS với `fixed_window` và `Load Shedding: OFF` cho tới khi 35+ request hoàn tất.",
        recommendedAction:
          "Nhấn Play ở cấu hình mặc định và theo dõi Queue Depth cùng p95 latency.",
        observationPrompt:
          "Các đợt burst 1.4x định kỳ đẩy xuyên qua mép ranh giới, làm phình to hàng đợi tại gateway/service.",
      },
      "apisec-step-2": {
        title: "Bật bảo vệ Sliding Window + Load Shedding",
        instruction:
          "Chuyển Rate Limit Strategy sang `sliding_window`, bật `Load Shedding: ON`, reset số liệu và chạy 35+ request.",
        recommendedAction:
          "Chọn `sliding_window`, bật `Load Shedding: ON`, nhấn Reset rồi Play.",
        observationPrompt:
          "`sec-gateway` hấp thụ gọn gàng đợt burst 200 RPS, giữ Queue Depth <= 12 và độ trễ p95 được tiếp nhận <= 60 ms.",
      },
    },
    experiments: {
      "apisec-exp-normal-vs-surge": {
        title: "Nền hợp lệ (100 RPS) vs Bão tấn công (240 RPS)",
        hypothesis:
          "Ở 100 RPS (dưới trần 130/s), gần như không có request nào bị từ chối; ở 240 RPS, `sec-gateway` xả tải/điều tiết phần lưu lượng dư thừa trong khi giữ độ sâu hàng đợi `identity-db` gần bằng 0.",
        controlsToAdjust: [
          "RPS -> 100 so với 240",
          "Strategy -> sliding_window",
          "Load Shedding -> ON",
        ],
        expectedObservation:
          "Độ trễ p95 của origin duy trì dưới 60 ms ở cả hai lần chạy dù lưu lượng đổ vào tăng hơn gấp đôi.",
        takeaway:
          "Rate limiting tại biên cấu hình tốt kết hợp load shedding bảo toàn được SLO dịch vụ cho người dùng thật ngay giữa lũ lưu lượng lạm dụng.",
      },
      "apisec-exp-leaky-smoothing": {
        title: "Điều nhịp hàm băm xác thực phía sau bằng Leaky Bucket",
        hypothesis:
          "Chuyển sang `leaky_bucket` chặn trần dòng chảy ra ở mức ổn định 125 req/s bất kể lưu lượng đến dạng burst.",
        controlsToAdjust: ["RPS -> 200", "Strategy -> leaky_bucket"],
        expectedObservation:
          "`auth-service` phía sau nhận luồng request đã làm mượt, đánh đổi bằng một chút đệm hàng đợi tại `sec-gateway`.",
        takeaway:
          "Leaky Bucket bảo vệ các endpoint băm nặng CPU (`bcrypt`/`argon2`) khỏi các đỉnh microburst.",
      },
    },
    failureScenarios: {
      "apisec-fail-credential-stuffing": {
        title:
          "Credential Stuffing làm kiệt quệ CPU `bcrypt` & `identity-db`",
        trigger:
          "Botnet phân tán dội danh sách username/password rò rỉ vào `/api/login` ở mức 200+ RPS mà không có rate limiting.",
        impact:
          "Mỗi lần kiểm tra mật khẩu đốt ~50–100 ms CPU (`bcrypt`), khiến người dùng đăng nhập hợp lệ bị treo đói tài nguyên và cạn kiệt kết nối DB.",
        mitigation:
          "Áp đặt rate limit sliding-window theo IP + theo tài khoản tại edge gateway, bổ sung load shedding toàn cục và giám sát các đợt tăng vọt mã `429`.",
      },
      "apisec-fail-ip-spoof": {
        title:
          "Vượt rào Rate-Limit bằng giả mạo `X-Forwarded-For` không tin cậy",
        trigger:
          "Gateway định khóa rate limit dựa trên header `X-Forwarded-For` ngoài cùng bên trái do client gửi thẳng lên.",
        impact:
          "Kẻ tấn công xoay vòng các header giả `X-Forwarded-For: 1.2.3.X` trên mỗi lời gọi và vượt qua hoàn toàn giới hạn IP.",
        mitigation:
          "Trích xuất IP client nghiêm ngặt từ socket của reverse-proxy tin cậy/chặng tin cậy ngoài cùng bên phải, và kết hợp với hạn mức theo API-key/tài khoản.",
      },
    },
    challenge: {
      title: "Gia cố Security Gateway trước bão 200 RPS",
      prompt:
        "Cấu hình `sec-gateway` với `sliding_window` và `Load Shedding: ON` dưới đợt lũ 200 RPS sao cho >= 35 request hoàn tất với `p95 <= 60 ms` và `Queue Depth <= 12`.",
      hints: [
        "Đặt Rate Limit Strategy thành `sliding_window` và bật `Load Shedding: ON`.",
        "Nhấn Reset rồi Play cho tới khi 35+ request hoàn tất.",
      ],
      successMessage:
        "Gateway đã được gia cố! Rate limiting sliding-window + load shedding giữ độ trễ origin được bảo vệ <= 60 ms giữa cơn bão lưu lượng.",
    },
    nodeExplanations: {
      "sec-gateway": {
        label: "Security API Gateway",
        role: "Thực thi rate limit tại biên (`130/s`), kiểm tra request và load shedding (`maxQueueRatio = 0.45`) trước khi thực thi tầng trên.",
        healthyBehavior:
          "Từ chối lưu lượng lũ trong ~4 ms (`429`/`503`), che chắn cho `auth-service` và `identity-db`.",
        failureMode:
          "Với `fixed_window` và Load Shedding OFF, các đợt đỉnh burst dồn vào hàng đợi và thổi phồng độ trễ đuôi.",
        tuningTip:
          "Dùng bộ đếm sliding-window nguyên tử bằng Redis Lua giữa các pod gateway phân tán và không bao giờ tin header `X-Forwarded-For` thô từ client.",
      },
      "auth-service": {
        label: "Auth & Orders API",
        role: "Dịch vụ xác thực & nghiệp vụ nhạy cảm CPU (10 slot, độ trễ trung bình ~12 ms).",
        healthyBehavior:
          "Xử lý nhanh các request được tiếp nhận mà không bị cạn kiệt thread-pool.",
        failureMode:
          "Credential stuffing không kiểm soát hoặc lũ truy vấn đắt đỏ nhanh chóng làm bão hòa toàn bộ 10 slot.",
        tuningTip:
          "Cô lập bước kiểm tra xác thực phía sau hạn mức tại biên và cơ chế backoff theo từng tài khoản.",
      },
      "identity-db": {
        label: "Identity DB",
        role: "Kho lưu trữ chứng chỉ & session có thẩm quyền (8 slot, độ trễ 6 ms).",
        healthyBehavior:
          "Duy trì trạng thái ổn định với độ sâu hàng đợi tối thiểu trong khi gateway hấp thụ các đợt burst.",
        failureMode:
          "Phơi bày trực tiếp trước các đợt burst không điều tiết gây cạn kiệt connection-pool.",
        tuningTip:
          "Không bao giờ phơi bày database nội bộ trực tiếp ra lưu lượng công khai; định tuyến nghiêm ngặt qua gateway + dịch vụ có pool kết nối.",
      },
    },
    quiz: {
      "apisec-q1": {
        conceptTag: "owasp-api4",
        question:
          "Vì sao rate limiting tại biên lại thiết yếu ngay cả trên các endpoint vốn đã yêu cầu mật khẩu hoặc API key hợp lệ?",
        options: {
          a: {
            text: "Để chặn đoán mật khẩu brute-force, credential stuffing và vắt kiệt tài nguyên CPU/DB tốn kém (OWASP API4) trước khi công việc phía sau kịp chạy.",
          },
          b: {
            text: "Vì rate limiting thay thế hoàn toàn việc băm mật khẩu.",
            whyWrong:
              "Băm mật khẩu thích ứng mạnh (`argon2id`/`bcrypt`) vẫn luôn bắt buộc.",
          },
          c: {
            text: "Vì mã hóa TLS ngừng hoạt động khi vượt quá 100 RPS.",
            whyWrong:
              "TLS mở rộng vượt xa mức 100 RPS; nút thắt cổ chai nằm ở hành vi lạm dụng ứng dụng/DB.",
          },
          d: {
            text: "Để cho phép các bot tự động cào dữ liệu không giới hạn.",
            whyWrong: "Rate limiting hạn chế hành vi scraping và lạm dụng.",
          },
        },
        explanation:
          "Xác minh mật khẩu và tra cứu database tốn kém hơn hàng bậc độ lớn so với việc từ chối các lời gọi dư thừa ngay tại gateway.",
      },
      "apisec-q2": {
        conceptTag: "giả-mạo-xff",
        question:
          "Kẻ tấn công vượt qua bộ giới hạn tốc độ theo IP của bạn chỉ bằng cách gửi `X-Forwarded-For: 10.0.0.<random>` trên mỗi request. Vì sao cách này thành công?",
        options: {
          a: {
            text: "Gateway đã tin tưởng một header `X-Forwarded-For` do client tự gửi chưa được bóc tách thay vì dùng IP kết nối TCP thực tế từ các chặng proxy tin cậy.",
          },
          b: {
            text: "Thuật toán Sliding window bỏ qua các địa chỉ IPv4.",
            whyWrong:
              "Lỗi nằm ở cơ chế tin cậy trích xuất IP, không phải thuật toán cửa sổ.",
          },
          c: {
            text: "Mã trạng thái HTTP `429` tự động cho phép retry không giới hạn.",
            whyWrong: "429 là phản hồi từ chối.",
          },
          d: {
            text: "JSON payload ghi đè các IP header.",
            whyWrong: "Cấu hình sai mức độ tin cậy header mới gây ra lỗ hổng vượt rào.",
          },
        },
        explanation:
          "Luôn bóc bỏ/ghi đè `X-Forwarded-For` chưa tin cậy tại edge load balancer và chỉ đọc từ các chặng proxy tin cậy đã biết.",
      },
      "apisec-q3": {
        conceptTag: "rate-limit-vs-shedding",
        question:
          "API Rate Limiting và Adaptive Load Shedding bổ trợ cho nhau thế nào trong một cuộc tấn công botnet phân tán?",
        options: {
          a: {
            text: "Rate limiting theo danh tính/IP điều tiết từng tác nhân lạm dụng riêng lẻ (`429`), trong khi load shedding toàn cục chặn trần bão hòa tổng của gateway (`503`) nếu hàng nghìn IP tấn công cùng lúc.",
          },
          b: {
            text: "Load shedding cấp admin token cho các bên gọi nhanh.",
            whyWrong:
              "Load shedding thải bớt lưu lượng dư thừa khi hàng đợi bão hòa.",
          },
          c: {
            text: "Rate limiting chỉ chạy trên trình duyệt client thông qua CSS.",
            whyWrong:
              "Rate limiting bắt buộc phải được thực thi phía server/gateway.",
          },
          d: {
            text: "Chúng là hai tên gọi giống hệt nhau của các CORS header.",
            whyWrong: "Không khái niệm nào liên quan tới CORS.",
          },
        },
        explanation:
          "Một botnet phân tán giữ từng IP nằm dưới ngưỡng theo IP, vì vậy load shedding toàn cục là van an toàn phương sách cuối cùng thiết yếu.",
      },
      "apisec-q4": {
        conceptTag: "rò-rỉ-tài-khoản",
        question:
          "Trên endpoint `/login`, sai lầm bảo mật nào xảy ra nếu thông báo điều tiết ghi 'Quá nhiều lần sai mật khẩu cho người dùng tồn tại alice@example.com' khác với email không tồn tại?",
        options: {
          a: {
            text: "Dò quét tài khoản (Account enumeration): kẻ tấn công có thể thử thăm dò email để phát hiện tài khoản nào đang tồn tại trên nền tảng.",
          },
          b: {
            text: "Xung đột vector clock.",
            whyWrong: "Không liên quan đến theo dõi quan hệ nhân quả.",
          },
          c: {
            text: "Nghẽn ghi do compaction của LSM.",
            whyWrong: "Không liên quan đến compaction tầng lưu trữ.",
          },
          d: {
            text: "Ghim chứng chỉ mTLS.",
            whyWrong: "Không liên quan đến chứng chỉ client TLS.",
          },
        },
        explanation:
          "Hãy trả về thông báo lỗi đồng nhất và áp dụng thời gian/rate limit nhất quán bất kể email có tồn tại hay không.",
      },
      "apisec-q5": {
        conceptTag: "giới-hạn-schema",
        question:
          "Ngoài tốc độ request (`RPS`), các giới hạn đầu vào bổ sung nào giúp ngăn chặn tấn công tiêu thụ tài nguyên API (OWASP API4)?",
        options: {
          a: {
            text: "Kích thước byte payload tối đa, giới hạn trần phân trang `limit`/`pageSize`, giới hạn độ sâu/chi phí truy vấn GraphQL và timeout nghiêm ngặt phía thượng nguồn.",
          },
          b: {
            text: "Cho phép `pageSize=10000000` để client cần gửi ít request hơn.",
            whyWrong:
              "Phân trang không giới hạn khiến chỉ một request cũng làm OOM server hoặc khóa DB.",
          },
          c: {
            text: "Tắt các TLS timeout.",
            whyWrong:
              "Thiếu timeout mở đường cho các cuộc tấn công cạn kiệt kết nối Slowloris.",
          },
          d: {
            text: "Chấp nhận các mảng JSON lồng nhau sâu tùy ý không kiểm duyệt.",
            whyWrong:
              "JSON lồng nhau quá sâu có thể làm tràn stack/CPU của bộ phân tích cú pháp.",
          },
        },
        explanation:
          "Các cơ chế kiểm soát dựa trên chi phí và giới hạn kích thước ngăn chặn một request quá nặng vượt qua giới hạn chỉ đếm RPS.",
      },
    },
    realWorldUseCases: [
      {
        system: "Security Gateway Cloudflare / Envoy / Kong",
        scenario:
          "Kết hợp rate limit sliding-window phân tán, chặn trần kích thước payload, chữ ký WAF và xả tải đồng thời thích ứng tại các PoP biên.",
        whyItFits:
          "Triệt tiêu các đợt bão lạm dụng chỉ cách người dùng vài mili-giây trước khi tài nguyên tính toán hay database gốc chịu áp lực.",
      },
      {
        system: "Public API của GitHub & Stripe",
        scenario:
          "Trả về chuẩn hóa các header `RateLimit-*` / `Retry-After` và tách biệt hạn mức IP chưa xác thực khỏi hạn mức token đã xác thực.",
        whyItFits:
          "Truyền đạt ngân sách rõ ràng cho các hệ thống tích hợp hợp lệ đồng thời cô lập gọn gàng các bên gọi lạm dụng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Bảo vệ CPU/DB pool của origin khỏi brute force, scraping và bão DoS với chi phí tại biên rất thấp.",
        "Ghép rate limit sliding-window với load shedding giữ độ trễ đuôi khỏe mạnh cho lưu lượng hợp lệ được tiếp nhận.",
      ],
      cons: [
        "Giới hạn IP quá khắt khe có thể bóp nhầm người dùng hợp lệ dùng chung NAT gateway doanh nghiệp hoặc di động.",
        "Bộ đếm sliding-window chính xác phân tán tốn thêm độ trễ chặng mạng Redis trừ khi dùng token bucket xấp xỉ cục bộ + đồng bộ bất đồng bộ.",
      ],
      useWhen:
        "Phơi bày bất kỳ public hay partner API nào, đặc biệt là các endpoint xác thực, tìm kiếm, thanh toán hoặc AI/xuất dữ liệu tốn kém.",
      avoidWhen:
        "Chỉ dựa vào điều tiết phía client hoặc định khóa giới hạn IP bằng các request header chưa kiểm chứng.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Chỉ cần rate limit theo IP là chặn được credential stuffing phân tán.",
        reality:
          "Botnet trải đều request qua hàng nghìn IP dân cư; hãy kết hợp giới hạn theo IP với giới hạn theo tài khoản, tín hiệu bot và load shedding.",
      },
      {
        misconception: "Số lượng mã `429` cao nghĩa là rate limiter bị hỏng.",
        reality:
          "Trong một đợt bão tấn công, các lượt từ chối `429` chứng minh gateway đang bảo vệ thành công cho origin!",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình lưu lượng DES khép kín mô phỏng tải burst 200 RPS hướng vào trần gateway `130 req/s` cùng `auth-service` + `identity-db`.",
        "Không phát đi gói tin HTTP hay lưu lượng tấn công thật.",
      ],
      limitations: [
        "Mô hình hóa một hạn mức gateway tổng hợp duy nhất thay vì các bucket đa khóa theo IP vs theo tài khoản hay độ trễ đồng bộ Redis phân tán.",
        "Không mô hình hóa chi phí CPU kết thúc TLS, kiểm tra regex WAF hay độ trễ thử thách bot.",
      ],
      disclaimer:
        "Mô hình security-gateway DES phục vụ học tập; các API production phải ghép rate limiting tại biên với auth/authz, kiểm tra schema và các lớp kiểm soát WAF.",
    },
    keyTakeaways: [
      "Rate limiting và load shedding là các tuyến phòng thủ bảo mật sống còn chống lại brute force, scraping và cạn kiệt tài nguyên OWASP API4.",
      "Kết hợp hạn mức theo danh tính/IP với load shedding toàn cục và các giới hạn chặt về payload/phân trang.",
      "Không bao giờ tin header `X-Forwarded-For` thô từ client khi trích xuất IP người dùng.",
    ],
    references: {
      "ref-owasp-api4": {
        title:
          "OWASP API Security Top 10 — API4:2023 Unrestricted Resource Consumption",
        note: "Trình bày chi tiết về rate limiting, giới hạn payload và bảo vệ chi phí thực thi cho bảo mật API.",
      },
      "ref-rfc6585": {
        title:
          "RFC 6585: Additional HTTP Status Codes (429 Too Many Requests)",
        note: "Chuẩn hóa mã HTTP `429 Too Many Requests` và tín hiệu `Retry-After`.",
      },
    },
  },

  // =========================================================================
  // 80. Zero Trust and mTLS
  // =========================================================================
  "t10-80-zero-trust-and-mtls": {
    title: "Zero Trust và mTLS",
    subtitle:
      "Thay thế sự tin cậy vành đai ngầm định bằng danh tính X.509 hai chiều, chính sách dịch vụ và các giả định tin cậy CA",
    summary:
      "Đối chiếu niềm tin VPC kiểu Castle-and-Moat với Zero Trust + Mutual TLS: quan sát một pod phân tích bị xâm phạm di chuyển ngang bên trong vành đai thiếu xác thực, rồi chặn đứng nó bằng chứng chỉ workload mTLS và chính sách tường minh.",
    learningObjectives: [
      "Giải thích vì sao Zero Trust giả định mạng nội bộ vốn đã không đáng tin ('never trust, always verify') để khoanh vùng di chuyển ngang (lateral movement).",
      "Theo dõi quá trình bắt tay Mutual TLS (mTLS) X.509 hai chiều nơi cả server và client workload đều chứng minh danh tính mật mã (ví dụ SPIFFE ID).",
      "Nhận diện các giả định tin cậy tường minh của mTLS và Zero Trust (tính toàn vẹn Root CA, xoay vòng khóa ngắn hạn, độ chính xác đồng hồ và thu hồi).",
    ],
    theorySections: {
      "zt-perimeter-vs-zerotrust": {
        heading: "Vành đai Castle-and-Moat vs. Kiến trúc Zero Trust",
        summary:
          "Một khi kẻ tấn công xuyên thủng một pod nội bộ trong mô hình vành đai, sự tin cậy theo subnet phẳng cho phép di chuyển ngang không giới hạn.",
        body: "Bảo mật **Castle-and-Moat** truyền thống bảo vệ tường lửa/VPN vòng ngoài trong khi coi mọi thứ bên trong `10.0.0.0/8` đều thân thiện—chạy HTTP văn bản rõ hoặc gRPC nội bộ không xác thực. Nếu một dịch vụ đặc quyền thấp duy nhất (`analytics-pod`) bị chiếm quyền qua SSRF hoặc lỗi dependency, nó có thể chạm thẳng tới `payments-ledger` bên trong VPC. **Kiến trúc Zero Trust** (`NIST SP 800-207`) loại bỏ hoàn toàn sự tin cậy ngầm định dựa trên địa chỉ IP hay vị trí mạng: từng request một—cả east-west (nội bộ) lẫn north-south (ra vào)—đều phải xác thực mật mã, mã hóa trên đường truyền và vượt qua kiểm tra phân quyền đặc quyền tối thiểu tường minh.",
        keyPoints: [
          "Địa chỉ IP là danh tính phù du yếu ớt trong môi trường autoscaling Kubernetes/cloud; danh tính workload mật mã (SPIFFE) đi liền với chính dịch vụ.",
          "Chỉ xác thực (`mTLS`) là chưa đủ—một chứng chỉ `analytics-pod` đã xác thực vẫn cần một chính sách phân quyền từ chối truy cập vào `payments-ledger`.",
          "Zero Trust giới hạn vùng ảnh hưởng thay vì ảo tưởng rằng tường lửa vành đai có thể chặn 100% các vụ xâm nhập ban đầu.",
        ],
      },
      "zt-mtls-and-assumptions": {
        heading:
          "Bắt tay Mutual TLS (mTLS) & Các giả định tin cậy tường minh",
        summary:
          "mTLS xác thực cả hai đầu cuối qua chứng chỉ X.509, đặt nền móng trên bảo mật CA, xoay vòng tự động và thu hồi.",
        body: "Trong HTTPS chuẩn (TLS 1 chiều), chỉ có server trình chứng chỉ; client vẫn ẩn danh ở tầng TLS. Trong **Mutual TLS (mTLS)**, trong quá trình bắt tay TLS 1.3 (`Certificate` + `CertificateVerify`), server yêu cầu và kiểm tra **chứng chỉ X.509 của client** (ví dụ SPIFFE SVID `spiffe://prod.mesh/ns/checkout/sa/api`) đối chiếu với Root/Intermediate CA tin cậy của mesh. Quan trọng hơn, mTLS không phải phép màu—nó dựa trên bốn **giả định tin cậy** tường minh: (1) khóa ký Root/Intermediate CA được bảo vệ nghiêm ngặt, (2) khóa bí mật của workload được bảo vệ và xoay vòng tự động (ví dụ TTL SVID 1–24 giờ qua SPIRE/Istio), (3) đồng hồ các node đủ đồng bộ cho các bước kiểm tra `NotBefore`/`NotAfter`, và (4) các workload bị xâm phạm được thu hồi qua TTL ngắn hoặc OCSP/CRL.",
        keyPoints: [
          "Chứng chỉ tự động ngắn hạn (SPIFFE/SPIRE) loại bỏ các sự cố sập mạng do quên gia hạn thủ công và tối thiểu hóa tác động khi lộ khóa.",
          "mTLS mã hóa lưu lượng east-west và chứng minh danh tính workload, bổ sung (chứ không thay thế) JWT/OIDC token của người dùng cuối.",
          "Chứng chỉ hết hạn hoặc từ CA không tin cậy bị ngắt ngay tại tầng TLS trước khi code ứng dụng phân tích dù chỉ một byte HTTP.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Khai thác tin cậy Perimeter phẳng qua di chuyển ngang",
        "Bật thực thi Zero Trust + mTLS",
        "Quan sát từ chối chứng chỉ hết hạn/CA lạ",
        "Xác minh danh tính SPIFFE hợp lệ + cho phép qua policy",
      ],
      challengeTargetSummary:
        "Quan sát vụ xâm phạm di chuyển ngang ở chế độ Perimeter, rồi chuyển sang Zero Trust + mTLS để chặn pod bị xâm phạm trong khi vẫn cho phép checkout-api hợp lệ.",
    },
    guidedSteps: {
      "zt-step-1": {
        title: "Phơi bày di chuyển ngang trong mô hình vành đai",
        instruction:
          "Trong chế độ `Perimeter Castle-and-Moat`, nhấn `Simulate Lateral Move (from compromised-analytics-pod)`.",
        recommendedAction:
          "Nhấn `Simulate Lateral Move (from compromised-analytics-pod)`.",
        observationPrompt:
          "Vì lưu lượng VPC nội bộ mặc nhiên tin vào vị trí IP, `compromised-analytics-pod` truy cập `payments-ledger` mà không gặp bất kỳ cản trở nào!",
      },
      "zt-step-2": {
        title: "Chặn di chuyển ngang bằng Zero Trust + mTLS",
        instruction:
          "Chuyển sang `Zero Trust + mTLS`, rồi nhấn lại `Simulate Lateral Move (from compromised-analytics-pod)`.",
        recommendedAction:
          "Chọn `Zero Trust + mTLS` và lặp lại `Simulate Lateral Move`.",
        observationPrompt:
          "Dù `analytics-pod` sở hữu một chứng chỉ mesh hợp lệ, chính sách Zero Trust kiểm tra SPIFFE identity của nó và từ chối truy cập vào `payments-ledger`.",
      },
      "zt-step-3": {
        title: "Kiểm chứng Workload mTLS hợp lệ & các trường hợp lỗi",
        instruction:
          "Thử `Expired Cert` hoặc `Untrusted CA` trên `checkout-api`, sau đó chọn `Valid SPIFFE SVID` và gọi `payments-ledger`.",
        recommendedAction:
          "Chọn `Valid SPIFFE SVID` và nhấn `Call payments-ledger (from checkout-api)`.",
        observationPrompt:
          "Bắt tay Mutual TLS + phân quyền SPIFFE cho phép `checkout-api` đi qua gọn gàng đồng thời từ chối các chứng chỉ không hợp lệ.",
      },
    },
    experiments: {
      "zt-exp-cert-failures": {
        title:
          "Các lỗi bắt tay: Thiếu chứng chỉ, Hết hạn & Chứng chỉ từ CA lạ",
        hypothesis:
          "Dưới chế độ `Zero Trust + mTLS`, chuyển chứng chỉ của `checkout-api` sang `No Client Cert`, `Expired Cert` hoặc `Untrusted CA` sẽ ngắt bắt tay TLS trước khi chạm tới logic ứng dụng.",
        controlsToAdjust: [
          "Zero Trust + mTLS",
          "Đổi qua lại các tùy chọn Cert của checkout-api",
          "Call payments-ledger",
        ],
        expectedObservation:
          "Mọi trạng thái chứng chỉ không hợp lệ đều thất bại ngay lập tức tại bước xác minh TLS.",
        takeaway:
          "Xoay vòng chứng chỉ ngắn hạn tự động (như SPIRE/cert-manager) là sống còn để chứng chỉ hết hạn không tự gây sập hệ thống production.",
      },
      "zt-exp-authn-vs-authz": {
        title: "Vì sao Chứng chỉ Mesh hợp lệ != Quyền truy cập được phép",
        hypothesis:
          "`compromised-analytics-pod` có chứng chỉ do mesh ký hợp lệ, nhưng Zero Trust vẫn chặn nó vì danh tính mTLS được đối chiếu với một allowlist dịch vụ tường minh.",
        controlsToAdjust: ["Zero Trust + mTLS", "Simulate Lateral Move"],
        expectedObservation:
          "Event log ghi nhận xác thực chứng chỉ hợp lệ nhưng ngay sau đó bị từ chối bởi Zero Trust Policy.",
        takeaway:
          "Luôn ghép xác thực workload mTLS với các quy tắc phân quyền service-to-service đặc quyền tối thiểu.",
      },
    },
    failureScenarios: {
      "zt-fail-expired-mesh-ca": {
        title:
          "Sập toàn Mesh do Intermediate CA hết hạn hoặc lỗi xoay vòng Cert",
        trigger:
          "Bộ cấp chứng chỉ ở control plane bị crash hoặc các node lệch đồng hồ trước khi các SVID 24 giờ kịp gia hạn.",
        impact:
          "Mọi phiên bắt tay mTLS east-west đồng loạt thất bại xuyên suốt toàn bộ microservice.",
        mitigation:
          "Giám sát SLI hết hạn chứng chỉ (gia hạn ở mức 50% TTL), cảnh báo sớm trước khi CA hết hạn và vận hành cụm ký CA dự phòng HA.",
      },
      "zt-fail-ca-compromise": {
        title: "Xâm phạm Root CA làm sụp đổ toàn bộ niềm tin mTLS",
        trigger:
          "Kẻ tấn công trích xuất được khóa bí mật Root/Intermediate CA của cluster.",
        impact:
          "Kẻ tấn công có thể giả mạo bất kỳ chứng chỉ `spiffe://mesh/checkout-api` nào, phá vỡ hoàn toàn đảm bảo danh tính Zero Trust.",
        mitigation:
          "Giữ Root CA ngoại tuyến/bảo vệ bởi HSM, cấp phát Intermediate CA ngắn hạn và tự động hóa quy trình xoay vòng CA khẩn cấp.",
      },
    },
    challenge: {
      title: "Khoanh vùng di chuyển ngang với Zero Trust & mTLS",
      prompt:
        "Chứng minh một vụ xâm phạm di chuyển ngang trong `Perimeter Castle-and-Moat`, sau đó chuyển sang `Zero Trust + mTLS` để chặn `compromised-analytics-pod` trong khi vẫn cho phép `checkout-api` với `Valid SPIFFE SVID`.",
      hints: [
        "1) Trong `Perimeter Castle-and-Moat`, nhấn `Simulate Lateral Move`.",
        "2) Chuyển sang `Zero Trust + mTLS`, nhấn `Simulate Lateral Move` (bị chặn), rồi với `Valid SPIFFE SVID` nhấn `Call payments-ledger (from checkout-api)`.",
      ],
      successMessage:
        "Đã kiểm chứng Zero Trust! Danh tính Mutual TLS + phân quyền dịch vụ đã chặn gọn gàng hành vi di chuyển ngang.",
    },
    nodeExplanations: {
      "checkout-api": {
        label: "Workload được cấp phép (checkout-api)",
        role: "Dịch vụ hợp lệ nắm giữ SPIFFE ID `spiffe://mesh/checkout-api` được ký bởi mesh CA.",
        healthyBehavior:
          "Hoàn tất bắt tay mTLS 2 chiều và vượt qua chính sách dịch vụ để kết nối tới `payments-ledger`.",
        failureMode:
          "Thất bại bắt tay TLS ngay lập tức nếu SVID của nó hết hạn hoặc xuất phát từ một CA không tin cậy.",
        tuningTip:
          "Tự động hóa xoay vòng SVID từ sớm trước mốc `NotAfter` (ví dụ gia hạn ở nửa vòng đời) và tái sử dụng các pool kết nối mTLS HTTP/2/gRPC.",
      },
      "payments-ledger": {
        label: "Payments Ledger được bảo vệ",
        role: "Backend nhạy cảm thực thi xác minh mTLS đối tác và allowlist workload đặc quyền tối thiểu.",
        healthyBehavior:
          "Chỉ chấp nhận kết nối `checkout-api` đã được CA xác minh và từ chối `analytics-pod`.",
        failureMode:
          "Ở chế độ Perimeter, tin mù quáng mọi IP VPC nội bộ, tự phơi mình trước nguy cơ di chuyển ngang.",
        tuningTip:
          "Kết hợp workload mTLS với xác thực JWT của người dùng cuối (danh tính đa lớp) để bên gọi bị xâm phạm không thể giả mạo hành động người dùng tùy ý.",
      },
    },
    quiz: {
      "zt-q1": {
        conceptTag: "nguyên-tắc-zero-trust",
        question:
          "Sự chuyển dịch cốt lõi nào định hình Kiến trúc Zero Trust so với mạng vành đai truyền thống ('Castle-and-Moat')?",
        options: {
          a: {
            text: "Không bao giờ mặc nhiên tin vị trí mạng hay IP VPC nội bộ; xác thực, mã hóa và phân quyền liên tục cho mọi request.",
          },
          b: {
            text: "Gỡ bỏ toàn bộ bước kiểm tra xác thực một khi gói tin đã vượt qua tường lửa VPN bên ngoài.",
            whyWrong:
              "Đó là mô tả của mô hình vành đai cũ mà Zero Trust thay thế.",
          },
          c: {
            text: "Tắt TLS bên trong trung tâm dữ liệu riêng để tiết kiệm CPU.",
            whyWrong:
              "Zero Trust bắt buộc mã hóa trên đường truyền ở mọi nơi (ví dụ mTLS).",
          },
          d: {
            text: "Cho phép mọi pod giao tiếp với mọi database qua HTTP văn bản rõ.",
            whyWrong:
              "Zero Trust thực thi cô lập east-west theo đặc quyền tối thiểu.",
          },
        },
        explanation:
          "NIST SP 800-207 định hình Zero Trust quanh giả định đã có xâm phạm và xác minh tường minh mọi giao dịch bất kể nguồn gốc mạng.",
      },
      "zt-q2": {
        conceptTag: "bắt-tay-mtls",
        question:
          "Mutual TLS (mTLS) khác với HTTPS tiêu chuẩn (TLS 1 chiều) ở điểm nào?",
        options: {
          a: {
            text: "Cả server VÀ client đều xuất trình chứng chỉ X.509 được ký bởi các CA tin cậy trong quá trình bắt tay, chứng minh danh tính mật mã hai chiều.",
          },
          b: {
            text: "mTLS bỏ qua hoàn toàn bước kiểm tra chứng chỉ server.",
            whyWrong: "Cả hai phía đều xác minh chuỗi chứng chỉ của nhau.",
          },
          c: {
            text: "mTLS gửi khóa bí mật (private key) dưới dạng plaintext trong HTTP header.",
            whyWrong:
              "Khóa bí mật không bao giờ rời khỏi workload; TLS dùng chữ ký bất đối xứng (`CertificateVerify`).",
          },
          d: {
            text: "mTLS thay thế chứng chỉ X.509 bằng mật khẩu Base64URL.",
            whyWrong: "mTLS sử dụng chứng chỉ PKI X.509.",
          },
        },
        explanation:
          "Xác thực hai chiều đảm bảo `payments-ledger` biết chắc chắn về mặt mật mã học microservice nào đang gọi mình.",
      },
      "zt-q3": {
        conceptTag: "authn-vs-authz-mesh",
        question:
          "Nếu `analytics-pod` giữ một chứng chỉ mTLS hợp lệ do CA ký, vì sao Zero Trust mesh vẫn chặn nó gọi tới `payments-ledger`?",
        options: {
          a: {
            text: "mTLS chỉ cung cấp *xác thực* workload (bạn là ai); chính sách *phân quyền* dịch vụ giới hạn tường minh `payments-ledger` chỉ nhận `spiffe://mesh/checkout-api`.",
          },
          b: {
            text: "Chứng chỉ TLS hết hạn sau 1 mili-giây.",
            whyWrong: "Các SVID ngắn hạn thường kéo dài vài giờ.",
          },
          c: {
            text: "mTLS chặn toàn bộ lưu lượng JSON.",
            whyWrong: "mTLS hoạt động bên dưới tầng HTTP/JSON ở tầng giao vận.",
          },
          d: {
            text: "Root CA cấm hai dịch vụ chạy trong cùng một cluster.",
            whyWrong:
              "Một CA ký chứng chỉ cho mọi dịch vụ; policy engine tách biệt đặc quyền.",
          },
        },
        explanation:
          "Không bao giờ đánh đồng danh tính mật mã hợp lệ (mTLS) với quyền được gọi các dịch vụ nhạy cảm (phân quyền).",
      },
      "zt-q4": {
        conceptTag: "giả-định-tin-cậy",
        question:
          "Giả định tin cậy sống còn nào BẮT BUỘC phải đúng để danh tính workload mTLS và Zero Trust duy trì an toàn?",
        options: {
          a: {
            text: "Khóa ký Mesh CA được bảo vệ, khóa bí mật của workload được bảo vệ/xoay vòng nhanh và đồng hồ hệ thống giữ chính xác cho bước kiểm tra hết hạn chứng chỉ.",
          },
          b: {
            text: "Mọi pod dùng chung một khóa bí mật tĩnh vĩnh viễn 10 năm được commit thẳng lên Git.",
            whyWrong:
              "Khóa dài hạn dùng chung trên Git phá hủy hoàn toàn sự cô lập danh tính.",
          },
          c: {
            text: "Bước kiểm tra hết hạn chứng chỉ (`NotAfter`) bị tắt trên production.",
            whyWrong:
              "Cửa sổ hết hạn ngắn là thiết yếu để giới hạn phơi nhiễm khi mất khóa.",
          },
          d: {
            text: "Không tồn tại bất kỳ tường lửa hay quy tắc phân quyền nào ở đâu cả.",
            whyWrong:
              "Zero Trust kết hợp danh tính mật mã với các chính sách đặc quyền tối thiểu.",
          },
        },
        explanation:
          "Bảo mật PKI phụ thuộc trực tiếp vào khâu bảo quản khóa CA, cô lập khóa workload, tự động xoay vòng TTL ngắn và vệ sinh đồng hồ hệ thống.",
      },
      "zt-q5": {
        conceptTag: "spiffe-svid",
        question:
          "Vì sao các service mesh cloud-native dùng SPIFFE ID (như `spiffe://prod.mesh/ns/checkout/sa/api`) thay cho địa chỉ IP làm danh tính dịch vụ?",
        options: {
          a: {
            text: "IP của container/pod thay đổi liên tục khi autoscaling và khởi động lại, đồng thời có thể bị tái sử dụng giữa các workload, trong khi URI SPIFFE gắn chặt về mặt mật mã với service account đã được chứng thực.",
          },
          b: {
            text: "Địa chỉ IPv4 không thể mang lưu lượng TCP.",
            whyWrong:
              "IP xử lý định tuyến, không phải danh tính workload ổn định.",
          },
          c: {
            text: "SPIFFE ID tự động nén các chỉ mục cơ sở dữ liệu.",
            whyWrong:
              "SPIFFE là một tiêu chuẩn danh tính, không phải nén dữ liệu lưu trữ.",
          },
          d: {
            text: "SPIFFE loại bỏ nhu cầu mã hóa TLS.",
            whyWrong:
              "SPIFFE SVID thường là chứng chỉ X.509 được dùng ngay bên trong mTLS.",
          },
        },
        explanation:
          "Tách rời danh tính khỏi IP mạng phù du giúp các chính sách Zero Trust bền vững trước cơ chế lập lịch đám mây động.",
      },
    },
    realWorldUseCases: [
      {
        system: "Istio / Linkerd Service Mesh & SPIFFE/SPIRE",
        scenario:
          "Các sidecar proxy hoặc ambient mesh tự động cấp phát X.509 SVID ngắn hạn và thực thi mTLS + `AuthorizationPolicy` xuyên suốt các pod Kubernetes.",
        whyItFits:
          "Mang lại mã hóa và danh tính Zero Trust mà không bắt từng đội ngũ microservice phải tự quản lý socket TLS thủ công.",
      },
      {
        system: "Google BeyondCorp / Truy cập doanh nghiệp Zero Trust",
        scenario:
          "Thay thế sự tin cậy vành đai VPN doanh nghiệp cũ bằng bước xác minh chứng chỉ thiết bị + danh tính người dùng trên mỗi request tại các identity-aware proxy.",
        whyItFits:
          "Bảo vệ đồng nhất các công cụ nội bộ dù kỹ sư kết nối từ bàn làm việc văn phòng hay từ một quán cà phê.",
      },
    ],
    tradeOffs: {
      pros: [
        "Khoanh vùng bán kính nổ của di chuyển ngang ngay cả khi một pod nội bộ hoặc lớp kiểm soát vành đai bị xuyên thủng.",
        "Mã hóa và xác thực hai chiều toàn bộ lưu lượng microservice east-west độc lập với IP phù du.",
      ],
      cons: [
        "Cộng thêm chi phí CPU bắt tay TLS/proxy, độ phức tạp vận hành vòng đời PKI/CA và rủi ro sập toàn mesh nếu cơ chế xoay vòng chứng chỉ bị lỗi.",
        "Đòi hỏi công cụ gỡ lỗi bài bản vì lưu lượng nội bộ đã được mã hóa trên đường truyền.",
      ],
      useWhen:
        "Vận hành kiến trúc đa dịch vụ, hệ thống chịu quy chuẩn nghiêm ngặt (PCI/HIPAA/SOC2) hoặc cụm Kubernetes nơi rủi ro di chuyển ngang rất quan trọng.",
      avoidWhen:
        "Triển khai một monolith đơn tiến trình nhỏ xíu—vẫn dùng TLS ở tầng biên mà không cần thêm sớm độ phức tạp PKI của cả một service mesh.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Bật mTLS tự động đồng nghĩa mọi lời gọi dịch vụ đều được phân quyền an toàn.",
        reality:
          "mTLS chỉ chứng minh bên gọi *là ai*; bạn vẫn cần chính sách phân quyền service-to-service tường minh (ví dụ `checkout-api` được phép, `analytics-pod` bị cấm).",
      },
      {
        misconception:
          "Một khi lưu lượng đã nằm bên trong subnet VPC riêng tư thì không cần mã hóa và xác thực nữa.",
        reality:
          "SSRF, lỗi chuỗi cung ứng hay chỉ một pod bị xâm phạm sẽ biến một VPC phẳng thiếu xác thực thành đường cao tốc cho di chuyển ngang tự do.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình trạng thái khép kín mô phỏng các bước kiểm tra bắt tay X.509 2 chiều, chuỗi tin cậy CA, hết hạn và thực thi chính sách SPIFFE.",
        "Ghi nhận tường minh các giả định về bảo quản CA, bảo vệ khóa, độ chính xác đồng hồ và thu hồi.",
      ],
      limitations: [
        "Không chạy phân tích cú pháp OpenSSL/X.509 ASN.1 thật, độ trễ Envoy sidecar proxy thật hay OCSP stapling.",
        "Mô hình hóa phân quyền dịch vụ đơn chặng nhị phân thay vì ủy quyền đa chặng kết hợp JWT người dùng cuối + workload mTLS.",
      ],
      disclaimer:
        "Trình mô phỏng Zero Trust & mTLS phục vụ học tập; service mesh production đòi hỏi giám sát xoay vòng CA sẵn sàng cao (HA) và phân quyền đa lớp cả người dùng lẫn workload.",
    },
    keyTakeaways: [
      "Zero Trust thay thế sự tin cậy mạng nội bộ ngầm định bằng xác thực, mã hóa và phân quyền đặc quyền tối thiểu tường minh trên từng request.",
      "mTLS xác thực mật mã cả client và server workload (ví dụ SPIFFE X.509 SVID) trước khi bất kỳ byte ứng dụng nào được xử lý.",
      "Bảo mật mTLS dựa trên tính toàn vẹn khóa CA, tự động xoay vòng chứng chỉ ngắn hạn, đồng hồ chính xác và chính sách phân quyền tường minh.",
    ],
    references: {
      "ref-nist-zt-800-207": {
        title: "NIST SP 800-207: Zero Trust Architecture",
        note: "Đặc tả kiến trúc chuẩn mực cấp liên bang/công nghiệp cho các nguyên lý Zero Trust, PEP và policy engine.",
      },
      "ref-spiffe-overview": {
        title:
          "SPIFFE Architecture Overview — Workload Identity & X.509 SVIDs",
        note: "Giải thích danh tính workload mật mã độc lập với IP mạng và cơ chế tự động xoay vòng SVID ngắn hạn.",
      },
    },
  },
};
