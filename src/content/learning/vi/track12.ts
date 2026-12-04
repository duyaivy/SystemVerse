import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_12_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 89. CDN and Edge Caching
  // =========================================================================
  "t12-89-cdn-and-edge-caching": {
    title: "CDN và Edge Caching",
    subtitle:
      "Anycast PoP, cache hit vs. miss, hết hạn TTL, purge invalidation và gom tải qua Origin Shield",
    summary:
      "Phục vụ người dùng toàn cầu từ các Edge PoP lân cận trong ~12–18 ms, chẩn đoán hết hạn TTL và sự cố deploy asset cũ (stale), đồng thời gom các cache miss đa vùng thông qua tầng Origin Shield.",
    learningObjectives: [
      "Phân biệt CDN cache hit, cold miss, miss do hết hạn TTL và Origin Shield hit cùng hồ sơ độ trễ và tải lên origin của từng loại.",
      "Giải thích vì sao `Cache-Control` TTL trong HTTP tạo ra sự đánh đổi giữa độ tươi mới (freshness) và giảm tải cho origin (origin offload), đồng thời so sánh purge invalidation chủ động với đặt tên file kèm content hash.",
      "Phân tích cách một tầng Origin Shield phân cấp ngăn chặn cơn bão đồng thời (thundering herd) của các edge miss làm bão hòa origin server.",
    ],
    theorySections: {
      "cdn-edge-pop-lifecycle": {
        heading: "Cách Edge PoP khu vực phục vụ Hit, xử lý Miss & tuân thủ TTL",
        summary:
          "Đưa các phản hồi tĩnh và có thể cache lại gần người dùng biến RTT xuyên đại dương (110–200 ms) thành các hit cục bộ ~15 ms trong khi giảm hơn 90% băng thông origin.",
        body: "Khi trình duyệt phân giải một domain đi qua CDN bằng **Anycast BGP** hoặc Geo-DNS, nó kết nối tới **Edge Point of Presence (PoP)** gần nhất. Ở trạng thái **Cache HIT** khi `now < expiresAtSec`, PoP phản hồi ngay trong `rttToUserMs` (~12–18 ms) mà **không phát sinh lưu lượng về origin**. Khi gặp **Cache MISS** lạnh hoặc sau khi **hết hạn TTL** (`now >= expiresAtSec`), Edge PoP tải dữ liệu từ Origin (`rttToUser + rttToOrigin`), cache phản hồi trong `TTL` giây rồi trả về cho người dùng. TTL dài (`max-age=31536000, immutable`) tối đa hóa hit ratio, còn TTL ngắn (`max-age=30`) giữ nội dung hay thay đổi được tươi hơn nhưng phải đánh đổi bằng tải revalidation cao hơn về origin.",
        keyPoints: [
          "Các chỉ thị `Cache-Control`: `public`, `max-age` (TTL cho trình duyệt + shared cache), `s-maxage` (ghi đè riêng cho CDN) và `stale-while-revalidate`.",
          "Tên file bất biến gắn phiên bản (`app.9d2c1.js`) cho phép đặt TTL 1 năm mà vẫn cập nhật tức thì bằng cách đổi tham chiếu trong HTML.",
          "Nếu không đánh phiên bản cache, việc phát hành Origin v2 sẽ khiến các Edge PoP tiếp tục phục vụ bản v1 cũ cho tới khi hết TTL hoặc chạy Cache Purge tường minh.",
        ],
      },
      "cdn-invalidation-and-origin-shield": {
        heading: "Bão Cache Purge, Stampede & Tầng Origin Shield phân cấp",
        summary:
          "Vô hiệu hóa (invalidation) trên toàn cầu sẽ xóa các bản ghi edge cũ tại hàng chục PoP—và Origin Shield gom các miss đồng thời đó thành một lần fetch duy nhất về origin.",
        body: "Giả sử CDN của bạn vận hành 200 PoP toàn cầu và bạn kích hoạt một lệnh **Cache Purge** khẩn cấp hoặc deploy một asset có TTL ngắn. Mọi PoP nhận request tiếp theo đều đồng loạt trở thành **MISS**—có nguy cơ dội 200 request nặng đồng thời thẳng xuống database hoặc bucket origin! Khi bổ sung **Origin Shield** (một PoP cache trung gian chuyên biệt đặt gần origin), tầng này sẽ hứng miss từ toàn bộ PoP khu vực. Khu vực đầu tiên (`us-east`) miss cả Edge lẫn Shield và gọi về Origin một lần; các miss tiếp theo từ `eu-west` và `ap-southeast` sẽ trúng cache trên Origin Shield (**Shield HIT**) mà hoàn toàn không chạm tới Origin.",
        keyPoints: [
          "Lệnh purge invalidation cần thời gian lan truyền qua hàng trăm edge PoP và lập tức kéo hit ratio khu vực về 0%.",
          "Luôn kết hợp Origin Shield + request collapsing (singleflight) khi cache các mảnh SSR động tốn kém hoặc các media chunk kích thước lớn.",
          "Trong phỏng vấn, hãy giải thích cách header `Vary` (ví dụ `Vary: Accept-Encoding`) phân mảnh cache key và vì sao `Vary: User-Agent` có cardinality quá cao sẽ phá hủy hit ratio.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kích hoạt MISS theo vùng rồi Edge HIT cục bộ",
        "Tua đồng hồ vượt TTL và quan sát EXPIRED_MISS",
        "Deploy Origin v2 và chạy Purge tường minh",
        "So sánh Origin Requests khi bật Origin Shield",
      ],
      challengeTargetSummary:
        "Ghi nhận ít nhất 1 Edge Cache HIT VÀ bật Origin Shield để quan sát ít nhất 1 Shield HIT giữa các khu vực.",
    },
    guidedSteps: {
      "cdn-step-1": {
        title: "So sánh Cold Miss và Warm Edge Hit",
        instruction:
          "Nhấn `Fetch from us-east` hai lần trên `/hero.webp` khi Origin Shield đang tắt (OFF).",
        recommendedAction: "Nhấn `Fetch from us-east` hai lần.",
        observationPrompt:
          "Request #1 là `MISS` (fetch từ Origin, ~47 ms); Request #2 là `HIT` (12 ms, `Origin Requests` giữ nguyên ở mức 1).",
      },
      "cdn-step-2": {
        title: "Quan sát Deploy Origin bị cũ & Global Purge",
        instruction:
          "Nhấn `Deploy Origin v2`, fetch từ `us-east`, sau đó nhấn `Purge /hero.webp` rồi fetch lại.",
        recommendedAction:
          "Nhấn `Deploy Origin v2`, fetch `us-east`, rồi nhấn `Purge /hero.webp`.",
        observationPrompt:
          "Trước khi purge, `us-east` vẫn phục vụ bản `v1` đang cache. Sau khi purge, mọi PoP chuyển sang `COLD` và lượt fetch kế tiếp kéo về bản `v2`.",
      },
      "cdn-step-3": {
        title: "Gom các Miss đa vùng bằng Origin Shield",
        instruction:
          "Bật `Origin Shield: ON`, fetch `/app.v1.js` từ `us-east`, sau đó fetch cùng asset đó từ `eu-west` và `ap-southeast`.",
        recommendedAction:
          "Bật `Origin Shield`, chọn `/app.v1.js`, fetch `us-east` rồi `eu-west`.",
        observationPrompt:
          "`eu-west` ghi nhận `SHIELD_HIT`—giúp Origin tránh được các lần cold fetch trùng lặp!",
      },
    },
    experiments: {
      "cdn-exp-ttl-expiration": {
        title: "Chu kỳ hết hạn TTL",
        hypothesis:
          "Đặt TTL về `20s` và nhấn `+35s` sẽ đánh dấu các bản ghi đang cache trên PoP là `EXPIRED`, buộc phát sinh `EXPIRED_MISS` ở request tiếp theo của người dùng.",
        controlsToAdjust: [
          "Toggle TTL (20s)",
          "Fetch from eu-west",
          "+35s",
          "Fetch from eu-west",
        ],
        expectedObservation:
          "Nhãn trạng thái PoP chuyển từ `HIT v1` -> `EXPIRED`, và lượt fetch kế tiếp kích hoạt re-fetch về Origin.",
        takeaway:
          "TTL quyết định cận trên thời gian mà nội dung cũ chưa gắn phiên bản có thể tồn tại tại edge.",
      },
      "cdn-exp-shield-off-vs-on": {
        title: "Tải Origin khi tắt vs. bật Origin Shield",
        hypothesis:
          "Fetch một asset lạnh từ cả 3 khu vực gây ra 3 Origin request khi Shield OFF, so với chỉ 1 Origin request + 2 Shield hit khi Shield ON.",
        controlsToAdjust: [
          "Purge asset",
          "So sánh Shield OFF vs Shield ON trên cả 3 PoP",
        ],
        expectedObservation:
          "Origin Shield cắt giảm 66% lưu lượng origin do cold-miss liên vùng trong topology 3 PoP (và >95% ở quy mô 100+ PoP).",
        takeaway:
          "Origin Shield trung gian hấp thụ gọn gàng các đợt cold start toàn cầu và bão miss sau purge.",
      },
    },
    failureScenarios: {
      "cdn-fail-purge-stampede": {
        title: "Sập Origin sau lệnh Purge (Cache Stampede)",
        trigger:
          "Đội ngũ chạy lệnh wildcard purge `/*` trong giờ cao điểm khi Origin Shield và request collapsing đang tắt.",
        impact:
          "Toàn bộ 200 Edge PoP đồng loạt miss cache và dội bão request không tiết lưu về Origin, kéo theo sự cố 502/504 dây chuyền tại Origin.",
        mitigation:
          "Ưu tiên URL gắn version bất biến thay cho wildcard purge, bật Origin Shield + singleflight collapsing và tuân thủ `stale-while-revalidate`.",
      },
      "cdn-fail-personalized-cache-leak": {
        title: "Vô tình cache công khai phản hồi riêng tư của người dùng",
        trigger:
          "Origin trả về `Cache-Control: public, max-age=300` trên `/api/me` mà không loại trừ `Cookie` hay phân mảnh cache key.",
        impact:
          "Edge PoP trả nhầm dữ liệu tài khoản riêng tư của User A như một Cache HIT cho User B (lộ lọt dữ liệu chéo người dùng).",
        mitigation:
          "Luôn trả về `Cache-Control: private, no-store` trên các endpoint có xác thực/theo từng user và gỡ bỏ `Set-Cookie` khỏi các asset CDN công khai.",
      },
    },
    challenge: {
      title: "Chứng minh giảm tải Edge và gom tải qua Origin Shield",
      prompt:
        "Phục vụ ít nhất 1 Edge Cache HIT cục bộ, sau đó bật Origin Shield và ghi nhận ít nhất 1 Shield HIT từ một khu vực khác.",
      hints: [
        "1) Fetch bất kỳ asset nào hai lần từ cùng một khu vực để tăng `Edge Hit Ratio` (`totalHits >= 1`).",
        "2) Bật `Origin Shield: ON`, làm ấm một khu vực trên asset mới hoặc vừa purge, rồi fetch từ một khu vực lạnh thứ hai.",
      ],
      successMessage:
        "Đã xác minh! Edge HIT khu vực phục vụ người dùng tại chỗ trong khi Origin Shield ngăn các lần fetch trùng lặp xuyên vùng về Origin.",
    },
    nodeExplanations: {
      "edge-pop": {
        label: "Edge PoP khu vực",
        role: "Kết thúc TLS gần người dùng và cache phản hồi HTTP cục bộ theo cache key + TTL.",
        healthyBehavior:
          "Hấp thụ lưu lượng lặp lại trong ~12–18 ms mà không cần request nào về origin.",
        failureMode:
          "Cache lạnh sau purge hoặc key `Vary` có cardinality quá cao làm tụt hit ratio và tăng vọt tail latency.",
        tuningTip:
          "Tối đa hóa hit ratio bằng tên file tĩnh gắn content-hash và `max-age=31536000, immutable`.",
      },
      "origin-shield": {
        label: "Tầng Origin Shield",
        role: "Tầng cache tập trung trung gian đặt gần Origin để gom các cache miss từ PoP toàn cầu.",
        healthyBehavior:
          "Gom N lần cold miss từ các PoP khu vực thành đúng 1 lần fetch về origin.",
        failureMode:
          "Khi bị tắt, mỗi lần purge toàn cầu sẽ đánh về Origin một lượt cho mỗi vị trí edge.",
        tuningTip:
          "Đặt Origin Shield tại cloud region gần nhất với bucket hoặc cụm Origin chính của bạn.",
      },
    },
    quiz: {
      "cdn-q1": {
        conceptTag: "cache-hit-vs-miss",
        question:
          "Vì sao một Edge PoP vẫn trả về v1 sau khi Origin đã deploy bản `hero.webp` v2 hoàn toàn mới tại đúng URL đó?",
        options: {
          a: {
            text: "Edge PoP không hỏi lại Origin trước khi TTL cục bộ hết hạn (`now < expiresAtSec`), nên nó tiếp tục trả bản v1 đang cache cho tới lúc hết TTL hoặc có Cache Purge tường minh.",
          },
          b: {
            text: "DNS lưu cache các byte ảnh bên trong bản ghi A.",
            whyWrong:
              "DNS chỉ phân giải hostname sang IP, không lưu nội dung HTTP image body.",
          },
          c: {
            text: "HTTPS cấm cập nhật các ảnh đã được cache.",
            whyWrong:
              "HTTPS mã hóa đường truyền; độ tươi mới của cache tuân theo `Cache-Control` và cơ chế purge.",
          },
          d: {
            text: "Anycast định tuyến các gói tin v2 vào hố đen (black hole).",
            whyWrong:
              "Anycast định tuyến tới PoP gần nhất, nơi sẽ kiểm tra cache cục bộ của chính nó.",
          },
        },
        explanation:
          "Edge cache tuân theo TTL trong `Cache-Control` chứ không kiểm tra Origin ở mọi lượt đọc; hãy dùng URL gắn version (`hero.v2.webp`) hoặc purge API tường minh.",
      },
      "cdn-q2": {
        conceptTag: "origin-shield",
        question: "CDN Origin Shield chủ yếu giải quyết vấn đề gì?",
        options: {
          a: {
            text: "Gom các cache miss đồng thời từ hàng chục Edge PoP khu vực thành một lần fetch duy nhất về Origin.",
          },
          b: {
            text: "Thay thế các giao dịch ACID của PostgreSQL.",
            whyWrong:
              "CDN là bộ đệm đọc (read cache), không phải engine giao dịch OLTP.",
          },
          c: {
            text: "Biên dịch các bundle JavaScript bên trong router BGP.",
            whyWrong:
              "BGP xử lý định tuyến IP, không biên dịch JS.",
          },
          d: {
            text: "Loại bỏ chứng chỉ TLS ở phía trình duyệt.",
            whyWrong:
              "TLS vẫn được kết thúc (terminate) tại Edge PoP.",
          },
        },
        explanation:
          "Origin Shield bổ sung một tầng cache trung gian dùng chung để chỉ miss khu vực đầu tiên chạm tới Origin, còn các PoP khác nhận Shield HIT.",
      },
      "cdn-q3": {
        conceptTag: "versioned-urls",
        question:
          "Cách an toàn nhất để phát hành bản cập nhật JS/CSS tức thì trên toàn cầu mà không gây bão wildcard purge toàn cầu là gì?",
        options: {
          a: {
            text: "Xuất tên file gắn content-hash (`bundle.8f3a2.js`) với TTL `immutable` dài và deploy HTML với cấu hình cache ngắn/có revalidate.",
          },
          b: {
            text: "Đặt vĩnh viễn `Cache-Control: no-store` cho mọi file ảnh, CSS và JS.",
            whyWrong:
              "Tắt cache sẽ triệt tiêu toàn bộ lợi ích về băng thông và độ trễ của CDN.",
          },
          c: {
            text: "Yêu cầu mọi người dùng tự xóa cookie trình duyệt.",
            whyWrong:
              "Cookie trình duyệt không làm mất hiệu lực cache dùng chung trên Edge PoP.",
          },
          d: {
            text: "Chạy purge `/*` mỗi 5 giây.",
            whyWrong:
              "Chạy wildcard purge liên tục sẽ dội tải dồn dập xuống Origin.",
          },
        },
        explanation:
          "URL định danh theo nội dung (content-addressed) cho phép chuyển đổi tức thì khi deploy mới trong khi vẫn giữ edge hit ratio >99% cho cả hash cũ lẫn mới.",
      },
      "cdn-q4": {
        conceptTag: "private-data-safety",
        question:
          "Header `Cache-Control` nào BẮT BUỘC phải trả về cho các phản hồi API hồ sơ người dùng có xác thực (`/api/me`) khi đứng sau CDN?",
        options: {
          a: {
            text: "`Cache-Control: private, no-store` (hoặc `private`) để các Edge PoP dùng chung không bao giờ cache dữ liệu của một user rồi trả cho user khác.",
          },
          b: {
            text: "`Cache-Control: public, max-age=86400`.",
            whyWrong:
              "`public` cho phép các Edge cache dùng chung trả phản hồi của một user cho tất cả mọi người khác!",
          },
          c: {
            text: "Chỉ dùng `Cache-Control: immutable`.",
            whyWrong:
              "Nếu thiếu `private, no-store`, các proxy dùng chung có thể cache và làm rò rỉ dữ liệu người dùng.",
          },
          d: {
            text: "Bỏ qua mọi header và dựa vào việc gắn tham số truy vấn ngẫu nhiên.",
            whyWrong:
              "Đặc tả HTTP caching yêu cầu khai báo tường minh `private, no-store` cho dữ liệu nhạy cảm.",
          },
        },
        explanation:
          "RFC 9111 quy định `private` (chỉ trình duyệt của một user) và `no-store` (không lưu ở bất kỳ đâu) nhằm bảo vệ payload cá nhân hóa khỏi rò rỉ trên shared cache.",
      },
      "cdn-q5": {
        conceptTag: "stale-while-revalidate",
        question:
          "`Cache-Control: max-age=60, stale-while-revalidate=300` cải thiện độ trễ đuôi (tail latency) cho người dùng bằng cách nào?",
        options: {
          a: {
            text: "Trong 300s sau khi TTL hết hạn, CDN lập tức trả bản cache cũ (stale) cho người dùng đồng thời làm mới bất đồng bộ từ Origin ở chế độ nền.",
          },
          b: {
            text: "Nó đóng băng vĩnh viễn phản hồi trong 300 ngày.",
            whyWrong:
              "Giá trị tính bằng giây và được làm mới bất đồng bộ ngay ở lượt đọc stale đầu tiên.",
          },
          c: {
            text: "Nó buộc Origin phải đẩy bản diff qua WebSockets.",
            whyWrong:
              "Quá trình revalidation dùng các lượt HTTP fetch bất đồng bộ về origin.",
          },
          d: {
            text: "Nó vô hiệu hóa kiểm soát tắc nghẽn TCP.",
            whyWrong:
              "Không liên quan đến kiểm soát tắc nghẽn tầng vận chuyển.",
          },
        },
        explanation:
          "`stale-while-revalidate` che giấu độ trễ fetch từ Origin khỏi người dùng trong các đợt hết hạn TTL thông thường.",
      },
    },
    realWorldUseCases: [
      {
        system: "Cloudflare / CloudFront / Fastly Global Delivery",
        scenario:
          "Phục vụ các build chunk tĩnh của Next.js (`/_next/static/*`) từ hơn 300 Anycast PoP với TTL dài `immutable`, phía sau là các cache Origin Shield khu vực.",
        whyItFits:
          "Cắt giảm TTFB của asset toàn cầu xuống còn vài chục mili-giây và bảo vệ ngân sách egress của S3/origin.",
      },
      {
        system: "Các phân đoạn Video Streaming HLS/DASH",
        scenario:
          "Các video chunk trực tiếp (`.ts`/`.m4s`) đi qua tầng Edge PoP -> Origin Shield -> Origin Packager để 1 triệu người xem đồng thời không làm quá tải packager.",
        whyItFits:
          "Các phân đoạn video là bất biến sau khi ghi nên hưởng lợi rất lớn từ khả năng gom tải của Origin Shield.",
      },
    ],
    tradeOffs: {
      pros: [
        "Giảm mạnh độ trễ người dùng nhờ khoảng cách địa lý gần và giảm tải 85–99% băng thông/tính toán cho origin.",
        "Hấp thụ lưu lượng DDoS và các đợt tăng vọt truy cập lan truyền tại biên mạng trước khi chạm tới cụm backend origin.",
      ],
      cons: [
        "Quá trình lan truyền lệnh invalidation có độ trễ trên các PoP toàn cầu trừ khi sử dụng URL gắn content-hash.",
        "Cấu hình sai `Cache-Control` hoặc cache key chứa cookie dễ dẫn tới rò rỉ dữ liệu chéo user hoặc sụt giảm hit ratio.",
      ],
      useWhen:
        "Phục vụ asset tĩnh, phân đoạn media, trang catalog công khai hoặc phản hồi API công khai an toàn để cache cho người dùng phân tán toàn cầu.",
      avoidWhen:
        "Không bao giờ share-cache dữ liệu riêng tư/theo user chưa phân tách hoặc các phản hồi đòi hỏi tính nhất quán giao dịch tức thời.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Purge cache trên CDN hoàn toàn miễn phí và có hiệu lực tức thì ở mọi nơi.",
        reality:
          "Các lệnh purge diện rộng kích hoạt cold miss đồng loạt trên các PoP toàn cầu (origin stampede) trừ khi có Origin Shield hoặc request collapsing giảm chấn.",
      },
      {
        misconception:
          "CDN tự động tăng tốc cả các thao tác ghi `POST` cá nhân hóa không thể cache và mutation API riêng tư.",
        reality:
          "Các request không thể cache vẫn phải đi về Origin; CDN chỉ hỗ trợ nhẹ qua việc giữ kết nối TLS pooling bền vững từ edge tới origin.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng 3 Edge PoP tất định (`us-east`, `eu-west`, `ap-southeast`) với các giá trị RTT tới user/origin cố định và bước nhảy đồng hồ rời rạc.",
        "Giả định tra cứu khóa đơn và tùy chọn tầng cache Origin Shield 1 chặng.",
      ],
      limitations: [
        "Không mô hình hóa dao động định tuyến BGP Anycast, bùng nổ key do header `Vary`, cache byte-range video hay worker nền `stale-while-revalidate` bất đồng bộ.",
        "Các con số độ trễ là tổng mili-giây minh họa cố định, không phải đo đạc gói tin thực tế.",
      ],
      disclaimer:
        "Trình mô phỏng CDN giáo dục tất định được xây dựng theo ngữ nghĩa caching của RFC 9111.",
    },
    keyTakeaways: [
      "Edge HIT bỏ qua hoàn toàn Origin; MISS và TTL hết hạn quay về Origin (hoặc Origin Shield nếu được bật).",
      "URL bất biến gắn content-hash vượt trội hơn việc chạy purge thủ công toàn cầu khi deploy code.",
      "Luôn gắn `private, no-store` cho dữ liệu riêng của từng người dùng để PoP dùng chung không bao giờ làm rò rỉ phản hồi chéo user.",
    ],
    references: {
      "ref-rfc-9111": {
        title: "RFC 9111: HTTP Caching",
        note: "Tiêu chuẩn chính thức định nghĩa `Cache-Control`, thời gian tươi mới (freshness lifetime), validation và shared vs. private cache.",
      },
      "ref-cloudflare-origin-shield": {
        title: "Cloudflare Cache Architecture: Tiered Cache & Origin Shield",
        note: "Giải thích cách lớp shield tầng trên cắt giảm kết nối về origin khi edge bị miss.",
      },
    },
  },

  // =========================================================================
  // 90. Object Storage and Multipart Upload
  // =========================================================================
  "t12-90-object-storage-and-multipart-upload": {
    title: "Object Storage và Multipart Upload",
    subtitle:
      "Vì sao kho lưu trữ key-value phẳng KHÔNG phải hệ thống tệp POSIX, tải song song theo phần và commit nguyên tử",
    summary:
      "Phân biệt kho lưu trữ đối tượng HTTP bất biến phẳng (flat immutable) với hệ thống tệp POSIX, dàn dựng các phần multipart song song an toàn qua các sự cố rớt mạng tạm thời, và commit nguyên tử file nhiều GB qua manifest ETag.",
    learningObjectives: [
      "Giải thích vì sao Object Storage (S3, GCS, R2) là không gian tên key-value phẳng với các phiên bản bất biến thay vì một hệ thống tệp POSIX phân cấp.",
      "Truy vết giao thức Multipart Upload 3 pha (`Initiate`, `UploadPart` song song với retry cô lập từng phần, `CompleteMultipartUpload` nguyên tử) và lý do bên đọc không bao giờ thấy object dở dang.",
      "Đối chiếu việc upload trực tiếp lên bucket qua pre-signed URL với việc proxy hàng gigabyte dữ liệu nhị phân xuyên qua application server.",
    ],
    theorySections: {
      "obj-flat-not-posix": {
        heading: "Object Storage KHÔNG phải Hệ thống tệp POSIX",
        summary:
          "Các key như `videos/2026/intro.mp4` là chuỗi phẳng chứ không phải thư mục—và bạn không thể mở, seek, nối thêm hay `mv` nguyên tử 10.000 file như trên ổ đĩa cục bộ.",
        body: "Người mới thường nhầm một S3 bucket là một ổ cứng khổng lồ được gắn vào máy. Thực tế, **Object Storage** cung cấp các API HTTP `GET`/`PUT`/`DELETE` trên một **không gian tên key-value phẳng** (`bucket + full_key -> opaque bytes + metadata`). Khi bạn nhìn thấy `videos/intro.mp4`, dấu `/` chỉ là một ký tự UTF-8 trong key được giao diện console dùng để *giả lập* thư mục. Quan trọng hơn, các object mang tính **bất biến (immutable)**: bạn không thể `open()` một object, `lseek()` tới byte 50MB rồi ghi đè 4KB tại chỗ—mọi chỉnh sửa đều thay thế toàn bộ object (tạo phiên bản mới nếu bật versioning). Tương tự, đổi tên một prefix chứa 50.000 object đòi hỏi 50.000 thao tác copy+delete chứ không phải phép hoán đổi con trỏ `rename()` O(1) của POSIX.",
        keyPoints: [
          "Hệ thống tệp POSIX hỗ trợ ghi byte ngẫu nhiên độ trễ thấp, khóa file và đổi tên thư mục O(1) (`mv`).",
          "Object storage tối ưu hóa sức chứa ngang khổng lồ, độ bền 11 số 9 nhờ erasure coding/nhân bản đa AZ và thông lượng HTTP tổng hợp cực cao.",
          "Amazon S3 hiện đại cung cấp tính nhất quán đọc-sau-ghi mạnh (strong read-after-write consistency) cho cả PUT mới lẫn ghi đè/DELETE.",
        ],
      },
      "obj-multipart-protocol": {
        heading: "Multipart Upload & Truyền thẳng từ Client qua Pre-Signed URL",
        summary:
          "Chia payload nhiều GB thành các phần 5MB–5GB cho phép tận dụng băng thông song song, retry cô lập từng phần và hiển thị nguyên tử khi hoàn tất.",
        body: "Gửi một bản backup 10 GB qua một HTTP `PUT` nguyên khối duy nhất rất mong manh: chỉ một cú chập chờn Wi-Fi ở 98% là lãng phí 9.8 GB và buộc tải lại từ byte 0. **Multipart Upload** giải quyết qua 3 bước: (1) **CreateMultipartUpload** trả về một `UploadId`; bên đọc gọi `GET` vẫn chưa thấy gì (hoặc thấy phiên bản cũ). (2) Client tải các phần (`PartNumber=1..N`) đồng thời song song—thường đi thẳng bằng **Pre-Signed URL** có thời hạn để API server không bị nghẽn băng thông. Nếu Part #3 lỗi, **chỉ Part #3 được thử lại**. (3) **CompleteMultipartUpload** gửi danh sách có thứ tự `(PartNumber, ETag)` và ghép nguyên tử thành một object bất biến có thể đọc được. Các lượt upload dở dang bị bỏ ngỏ sẽ để lại các phần ẩn vẫn tính phí trừ khi được dọn bằng lifecycle rule!",
        keyPoints: [
          "Các số thứ tự phần có thể tải lên không theo thứ tự và song song, giúp khai thác tối đa băng thông tải lên của client.",
          "Luôn cấu hình Bucket Lifecycle rule (`AbortIncompleteMultipartUpload` sau 7 ngày) để các lượt upload lỗi bị bỏ rơi không âm thầm đội hóa đơn lưu trữ.",
          "Không bao giờ stream file nhiều gigabyte của người dùng đi qua RAM của pod Next.js/Express—hãy cấp Pre-Signed Upload URL ngắn hạn.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Khởi tạo Multipart Upload 4 phần",
        "Mô phỏng rớt mạng ở Part #2",
        "Chỉ retry Part #2 & hoàn tất các phần còn lại",
        "Commit nguyên tử qua CompleteMultipartUpload",
      ],
      challengeTargetSummary:
        "Mô phỏng làm rớt ít nhất 1 phần multipart, chỉ retry phần bị lỗi đó và commit nguyên tử quá trình upload bằng CompleteMultipartUpload.",
    },
    guidedSteps: {
      "obj-step-1": {
        title: "Dàn dựng các phần song song (Ẩn với bên đọc GET)",
        instruction:
          "Nhấn `Initiate 4-Part Upload` và tải lên sạch sẽ Part #1.",
        recommendedAction:
          "Nhấn `Initiate 4-Part Upload`, sau đó nhấn `Upload` trên Part #1.",
        observationPrompt:
          "Lưu ý mục `Committed Readable Objects` bên phải vẫn CHƯA hiển thị `backups/dump-4gb.tar.zst`.",
      },
      "obj-step-2": {
        title: "Mô phỏng sự cố mạng trên một phần đơn lẻ",
        instruction:
          "Nhấn `Drop` trên Part #2, sau đó thử gọi `CompleteMultipartUpload` sớm.",
        recommendedAction:
          "Nhấn `Drop` trên Part #2, rồi nhấn `CompleteMultipartUpload`.",
        observationPrompt:
          "Lệnh commit bị từ chối an toàn trong khi dữ liệu đã tải của Part #1 vẫn nguyên vẹn—không cần tải lại Part #1!",
      },
      "obj-step-3": {
        title: "Retry phần lỗi & Commit nguyên tử",
        instruction:
          "Nhấn `Upload` trên Part #2, tải lên Part #3 và #4, rồi nhấn `CompleteMultipartUpload`.",
        recommendedAction:
          "Tải lên Part #2, #3, #4 rồi nhấn `CompleteMultipartUpload`.",
        observationPrompt:
          "Toàn bộ object 1024 MB xuất hiện nguyên tử trong `Committed Readable Objects` với khả năng đọc ngay sau khi ghi (strong read-after-write).",
      },
    },
    experiments: {
      "obj-exp-incomplete-rejection": {
        title: "Chốt chặn nguyên tử ngăn chặn Object hỏng dở dang",
        hypothesis:
          "Gọi `CompleteMultipartUpload` khi bất kỳ phần nào còn ở trạng thái `pending` hoặc `failed` sẽ thất bại an toàn mà không làm lộ dữ liệu ghi dở.",
        controlsToAdjust: [
          "Initiate upload",
          "Upload Part #1 only",
          "Click CompleteMultipartUpload",
        ],
        expectedObservation:
          "Bên đọc bucket không bao giờ gặp phải object bị cắt cụt 256 MB bị hỏng.",
        takeaway:
          "Việc hoàn tất theo manifest tường minh thực thi tính hiển thị tất cả-hoặc-không-có-gì.",
      },
      "obj-exp-overwrite-version": {
        title: "Tính bất biến khi ghi đè cùng Key",
        hypothesis:
          "Tải lại `videos/intro.mp4` qua multipart commit sẽ thay thế nó bằng một phiên bản bất biến hoàn toàn mới (`v2`) và `etag` khác biệt chứ không sửa byte tại chỗ.",
        controlsToAdjust: [
          "Đổi ô nhập object key thành `videos/intro.mp4`",
          "Initiate, upload đủ 4 phần, Complete",
        ],
        expectedObservation:
          "Object chuyển đổi nguyên tử từ `v1` (40 MB) sang `v2` (1024 MB) mà không có lượt đọc trung gian dở dang.",
        takeaway:
          "Hoán đổi phiên bản nguyên object tránh được dị thường đọc xé mảnh (torn-read) khi ghi dở.",
      },
    },
    failureScenarios: {
      "obj-fail-orphaned-parts": {
        title: "Phình hóa đơn lưu trữ âm thầm từ các Multipart Part bị bỏ rơi",
        trigger:
          "Client di động/web bị crash giữa chừng sau khi tải lên 4 GB các phần mà không gọi `AbortMultipartUpload`.",
        impact:
          "Các phần chưa hoàn tất nằm ẩn vô thời hạn trong bucket, âm thầm ngốn hàng terabyte phí lưu trữ mỗi tháng.",
        mitigation:
          "Thiết lập bắt buộc Bucket Lifecycle Policy (`AbortIncompleteMultipartUpload` sau 1–7 ngày).",
      },
      "obj-fail-posix-mount-anti-pattern": {
        title: "Chạy workload SQLite hoặc Git nối file trực tiếp trên S3 mount qua FUSE",
        trigger:
          "Đội ngũ mount một S3 bucket qua FUSE và chạy database ghi ngẫu nhiên với kỳ vọng có `flock()` POSIX và sửa page 4KB tại chỗ.",
        impact:
          "Mỗi lần ghi 4KB kéo theo tải lại toàn bộ object, thông lượng sụp đổ, và việc thiếu file lock liên node làm hỏng dữ liệu.",
        mitigation:
          "Dùng block storage (EBS/NVMe) hoặc database được quản lý cho ghi ngẫu nhiên; dành Object Storage cho blob bất biến, backup và file Parquet lakehouse.",
      },
    },
    challenge: {
      title: "Khôi phục một Part lỗi mà không phải bắt đầu lại từ Byte 0",
      prompt:
        "Khởi tạo một multipart upload, mô phỏng làm rớt một phần, tải lại riêng phần bị rớt đó, tải lên tất cả các phần còn lại rồi commit.",
      hints: [
        "1) Nhấn `Initiate 4-Part Upload`.",
        "2) Nhấn `Drop` trên một phần bất kỳ (ví dụ Part #2), sau đó nhấn `Upload` trên đúng phần đó.",
        "3) Tải lên các phần còn lại và nhấn `CompleteMultipartUpload`.",
      ],
      successMessage:
        "Hoàn tất khôi phục multipart! Sự cố tạm thời chỉ cần retry đúng chunk bị ảnh hưởng và bên đọc thấy object một cách nguyên tử ngay khi commit.",
    },
    nodeExplanations: {
      "multipart-staging": {
        label: "Bộ đệm dàn dựng Multipart",
        role: "Lưu giữ từng phần đã tải lên được đánh chỉ mục theo `(UploadId, PartNumber, ETag)` trước khi commit.",
        healthyBehavior:
          "Cho phép tải lên song song độc lập và retry từng phần riêng lẻ mà không làm lộ dữ liệu chưa hoàn chỉnh.",
        failureMode:
          "Các lượt upload chưa hoàn tất bị bỏ quên vẫn phát sinh phí lưu trữ cho tới khi bị lifecycle rule xóa.",
        tuningTip:
          "Dùng kích thước phần từ 16–64 MB với 4–8 luồng đồng thời trên đường truyền upload nhanh.",
      },
      "object-bucket": {
        label: "Bucket Key-Value phẳng",
        role: "Lưu trữ bền vững các object bất biến đã commit xuyên suốt nhiều availability zone với tính nhất quán đọc-sau-ghi mạnh.",
        healthyBehavior:
          "Các object đã commit có thể đọc ngay lập tức ở bất kỳ key nào mà không bị tranh chấp khóa thư mục hệ thống tệp.",
        failureMode:
          "Coi bucket như ổ đĩa POSIX (thường xuyên sửa byte ngẫu nhiên hoặc đổi tên hàng triệu prefix) làm suy giảm hiệu năng nặng nề.",
        tuningTip:
          "Thiết kế key ghi-một-lần bất biến và phục vụ tải xuống qua CDN hoặc Pre-Signed GET URL.",
      },
    },
    quiz: {
      "obj-q1": {
        conceptTag: "not-posix",
        question:
          "Vì sao bạn KHÔNG thể mount Amazon S3 làm nơi thay thế trực tiếp cho thư mục dữ liệu PostgreSQL vốn cần ghi page 4 KB ngẫu nhiên tại chỗ?",
        options: {
          a: {
            text: "Object storage lưu các HTTP blob bất biến trong không gian tên key-value phẳng, không hỗ trợ ghi đè tại chỗ theo byte-offset hay cơ chế khóa file POSIX của hệ điều hành.",
          },
          b: {
            text: "Object storage chỉ nhận các file nhỏ hơn 1 MB.",
            whyWrong: "Một object S3 đơn lẻ mở rộng tới 5 TB.",
          },
          c: {
            text: "Dấu gạch chéo trong object key bị HTTP cấm.",
            whyWrong:
              "Dấu gạch chéo là ký tự hợp lệ trong các object key phẳng.",
          },
          d: {
            text: "Object storage không thể giữ nguyên dữ liệu sau khi server khởi động lại.",
            whyWrong:
              "Các object store thường cam kết độ bền 99.999999999% (11 số 9).",
          },
        },
        explanation:
          "Cơ chế thay thế toàn bộ object bất biến và độ trễ mức HTTP khiến object storage không phù hợp cho lưu trữ database ghi ngẫu nhiên POSIX độ trễ thấp.",
      },
      "obj-q2": {
        conceptTag: "multipart-retry",
        question:
          "Trong lượt upload 4 phần của một video 1 GB, Part #3 bị rớt do chuyển mạng di động sau khi Part #1 và #2 đã xong. Client phải tải lại những gì?",
        options: {
          a: {
            text: "Chỉ Part #3 (cùng Part #4 chưa xong), giữ nguyên Part #1 và #2 đã được dàn dựng sẵn trên object store.",
          },
          b: {
            text: "Toàn bộ file 1 GB từ đầu lại từ Part #1.",
            whyWrong:
              "Retry cô lập từng chunk là lý do cốt lõi khiến multipart upload ra đời.",
          },
          c: {
            text: "Không cần tải gì—cứ gọi `CompleteMultipartUpload` khi thiếu Part #3.",
            whyWrong:
              "Mọi phần được liệt kê trong `CompleteMultipartUpload` đều phải tồn tại và khớp ETag.",
          },
          d: {
            text: "Viết lại file `/etc/fstab` của bucket.",
            whyWrong: "Object bucket không có `/etc/fstab`.",
          },
        },
        explanation:
          "Mỗi phần được tải lên độc lập gắn với `UploadId`, nên lỗi tạm thời chỉ tốn chi phí retry đúng chunk gặp sự cố đó.",
      },
      "obj-q3": {
        conceptTag: "atomicity",
        question:
          "Trước khi `CompleteMultipartUpload` chạy, một service khác gọi `GET backups/dump-4gb.tar.zst` sẽ nhận được gì?",
        options: {
          a: {
            text: "404 Not Found (hoặc phiên bản cũ đã commit trước đó), tuyệt đối không bao giờ nhận phải object hỏng tải dở nửa chừng.",
          },
          b: {
            text: "Các phần đã đến tính tới lúc đó ghép nối với các byte 0.",
            whyWrong:
              "Các phần vẫn ẩn chưa lộ ra cho tới khi manifest được commit nguyên tử.",
          },
          c: {
            text: "Nó bị treo vô hạn bên trong trình duyệt của client.",
            whyWrong:
              "Lệnh đọc không bị block chờ các tiến trình dàn dựng multipart đồng thời.",
          },
          d: {
            text: "Nó nhận về Part #1 được đổi tên thành một thư mục.",
            whyWrong:
              "Không có thư mục nào tồn tại; object vô hình cho tới khi hoàn tất.",
          },
        },
        explanation:
          "`CompleteMultipartUpload` công bố nguyên tử manifest của object đã ghép, mang lại tính cô lập tất cả-hoặc-không-có-gì sạch sẽ.",
      },
      "obj-q4": {
        conceptTag: "presigned-urls",
        question:
          "Vì sao một backend có khả năng mở rộng nên cấp Pre-Signed S3 URL thay vì stream các video upload 2 GB của người dùng qua các API server Node.js/Go của mình?",
        options: {
          a: {
            text: "Client tải thẳng lên biên của object store, loại bỏ việc tốn gấp đôi băng thông và tình trạng cạn kiệt bộ nhớ/socket của API server.",
          },
          b: {
            text: "Pre-signed URL bỏ qua mã hóa TLS.",
            whyWrong: "Pre-signed URL vẫn bắt buộc HTTPS TLS.",
          },
          c: {
            text: "Node.js không thể gửi HTTP request tới S3.",
            whyWrong:
              "Node nói chuyện được với S3, nhưng việc proxy hàng loạt byte gây lãng phí băng thông và concurrency của API pod.",
          },
          d: {
            text: "Pre-signed URL tắt kiểm tra ETag.",
            whyWrong:
              "Client vẫn nhận và nộp các ETag của từng phần bình thường.",
          },
        },
        explanation:
          "Đẩy luồng truyền dữ liệu khối lượng lớn sang pre-signed URL trực tiếp giúp tầng API phi trạng thái luôn nhẹ và dễ mở rộng.",
      },
      "obj-q5": {
        conceptTag: "lifecycle",
        question:
          "Chi phí vận hành ẩn nào xảy ra nếu client bỏ dở các Multipart Upload thất bại mà không dọn dẹp?",
        options: {
          a: {
            text: "Các phần chưa hoàn tất nằm ẩn trong bucket và âm thầm cộng dồn phí lưu trữ GB hàng tháng cho tới khi hết hạn bởi một Lifecycle rule.",
          },
          b: {
            text: "Bucket tự động xóa toàn bộ các object đã commit trước đó.",
            whyWrong:
              "Các object đã commit vẫn an toàn; các phần mồ côi chỉ gây lãng phí dung lượng trả phí.",
          },
          c: {
            text: "DNS ngừng phân giải endpoint của bucket.",
            whyWrong: "Các upload chưa xong không ảnh hưởng tới DNS.",
          },
          d: {
            text: "Multipart upload giới hạn tổng số key trong bucket còn 100.",
            whyWrong: "Bucket chứa được hàng tỷ object.",
          },
        },
        explanation:
          "Luôn gắn chính sách lifecycle `AbortIncompleteMultipartUpload` để tự động thu hồi các chunk bị bỏ rơi.",
      },
    },
    realWorldUseCases: [
      {
        system: "Hệ thống Media Pipeline (YouTube / Loom / S3 Ingestion)",
        scenario:
          "Client trình duyệt/desktop xin pre-signed multipart upload URL cho các chunk 50 MB, retry độc lập các chunk rớt mạng rồi gọi `CompleteMultipartUpload`.",
        whyItFits:
          "Bền bỉ trước mạng Wi-Fi gia đình chập chờn trong khi vẫn mở rộng API server tới hàng triệu lượt upload đồng thời.",
      },
      {
        system: "Cloud Data Lakes (Iceberg / Delta Lake trên Object Storage)",
        scenario:
          "Các engine phân tích ghi ra các file Parquet bất biến và manifest metadata nguyên tử thay vì sửa từng dòng tại chỗ.",
        whyItFits:
          "Hoàn toàn khớp với tính bất biến của object storage và thông lượng đọc tuần tự cực cao.",
      },
    ],
    tradeOffs: {
      pros: [
        "Sức chứa co giãn gần như vô hạn, độ bền 11 số 9 và khả năng upload chia phần song song bền bỉ.",
        "Tính nhất quán đọc-sau-ghi mạnh và công bố multipart nguyên tử ngăn chặn hiện tượng đọc xé mảnh (torn partial reads).",
      ],
      cons: [
        "Không tuân thủ POSIX: thiếu thao tác nối/sửa byte ngẫu nhiên tại chỗ, khóa byte tư vấn và đổi tên prefix O(1).",
        "Độ trễ HTTP byte đầu tiên cao hơn (~20–100 ms) so với NVMe SSD cục bộ (~0.1 ms).",
      ],
      useWhen:
        "Lưu trữ media asset, bản sao lưu database, log, artifact tĩnh hoặc các tập dữ liệu phân tích bất biến.",
      avoidWhen:
        "Lưu trữ các page database giao dịch OLTP nóng đòi hỏi ghi ngẫu nhiên 4 KB tại chỗ và khóa dưới một mili-giây.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Tạo `reports/2026/q1.pdf` sẽ tạo ra các thư mục hệ điều hành `reports` và `2026` lồng nhau.",
        reality:
          "Bucket là bảng ánh xạ key-value phẳng; dấu `/` chỉ là một ký tự phân tách chuỗi được truy vấn prefix và giao diện console sử dụng.",
      },
      {
        misconception:
          "Đổi tên một thư mục gồm 100.000 object trên S3 diễn ra tức thì như lệnh `mv` trên Linux.",
        reality:
          "Object store buộc phải sao chép và xóa từng object một trong toàn bộ 100.000 object đó.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa 4 phần cố định 256 MB, sinh ETag tất định và kiểm tra `CompleteMultipartUpload` tường minh.",
        "Bucket đảm bảo tính nhất quán đọc-sau-ghi mạnh ngay khi commit.",
      ],
      limitations: [
        "Không áp đặt giới hạn kích thước phần tối thiểu 5 MB cho các phần không phải cuối cùng của S3, thời hạn HMAC của pre-signed URL hay erasure coding đa AZ.",
        "Mọi phần và object chỉ tồn tại trong bộ nhớ trình duyệt.",
      ],
      disclaimer:
        "Mô hình giao thức object-store mang tính giáo dục minh họa tính bất biến phi POSIX và cơ chế khôi phục multipart.",
    },
    keyTakeaways: [
      "Object Storage = các HTTP blob key-value bất biến phẳng, tuyệt đối không phải đĩa ghi ngẫu nhiên POSIX.",
      "Multipart upload mang lại thông lượng song song, retry cô lập từng phần và tính hiển thị nguyên tử khi commit.",
      "Dùng pre-signed URL trực tiếp kết hợp lifecycle rule `AbortIncompleteMultipartUpload` trong production.",
    ],
    references: {
      "ref-s3-multipart": {
        title: "Amazon S3 User Guide: Uploading and Copying Objects Using Multipart Upload",
        note: "Trình bày chi tiết `Initiate`, `UploadPart`, `CompleteMultipartUpload` và dọn dẹp các upload chưa hoàn tất theo vòng đời.",
      },
      "ref-s3-consistency": {
        title: "Amazon S3 Strong Consistency Model",
        note: "Tài liệu về tính nhất quán đọc-sau-ghi mạnh cho các thao tác PUT, ghi đè và DELETE.",
      },
    },
  },

  // =========================================================================
  // 91. Search Engines and Inverted Indexes
  // =========================================================================
  "t12-91-search-engines-and-inverted-indexes": {
    title: "Search Engine và Inverted Index",
    subtitle:
      "Tokenization, danh sách posting theo thuật ngữ, xếp hạng độ liên quan TF-IDF và thực thi scatter-gather phân mảnh",
    summary:
      "Khám phá cách các engine tìm kiếm toàn văn tách văn bản thành các token chuẩn hóa, duy trì cấu trúc `term -> posting list` đã sắp xếp thay vì quét bảng `O(N)`, và thực hiện truy vấn scatter-gather có xếp hạng qua các shard chỉ mục.",
    learningObjectives: [
      "Truy vết pipeline phân tích văn bản (chuyển chữ thường, loại bỏ dấu câu, lọc stop-word, tokenization) được áp dụng đối xứng ở cả lúc đánh chỉ mục lẫn lúc truy vấn.",
      "Giải thích vì sao một Inverted Index (`term -> [(docId, tf), ...]`) giúp tra cứu toàn văn đa thuật ngữ nhanh hơn gấp nhiều bậc so với SQL `LIKE '%term%'`.",
      "Tính toán và diễn giải điểm số TF-IDF cùng hành vi giao `AND` so với hợp `OR` trên các shard tìm kiếm được phân vùng.",
    ],
    theorySections: {
      "search-inverted-index-structure": {
        heading: "Vì sao quét xuôi thất bại & Cách Inverted Index hoạt động",
        summary:
          "Đảo ngược ánh xạ từ `docId -> words` thành `normalized_term -> [docId, tf] đã sắp xếp` biến các lượt quét toàn kho văn bản thành phép giao posting list siêu nhanh.",
        body: "Chỉ mục B-Tree quan hệ tăng tốc các tra cứu tiền tố (`WHERE title LIKE 'raft%'`) nhưng thất bại với các truy vấn chuỗi con/từ khóa bất kỳ (`LIKE '%raft%'` kích hoạt full table scan) và không có khái niệm xếp hạng độ liên quan. Một search engine xây dựng **Inverted Index**: trong lúc nạp dữ liệu ghi, bộ phân tích (analyzer) tách văn bản thành các token chuẩn hóa (`Distributed Consensus with Raft` -> `[distributed, consensus, raft]`), loại bỏ các stop-word như `with`, rồi gắn ID tài liệu và tần suất thuật ngữ (`tf`) vào **Posting List** của từng từ. Khi truy vấn, tìm `distributed raft` chỉ cần tra từ điển hai posting list trong O(1)/O(log V) và lấy giao của chúng (`doc-1`, `doc-3`) mà không cần đọc các tài liệu không liên quan.",
        keyPoints: [
          "Forward index: `Doc -> Terms` (hữu ích khi trả về đoạn trích dẫn tài liệu); Inverted index: `Term -> Docs` (thiết yếu để tìm kiếm nhanh).",
          "Trong các engine thực tế như Apache Lucene/Elasticsearch, các posting là những segment nén bất biến được hợp nhất ở chế độ nền (tương tự LSM compaction).",
          "Quy tắc lọc stop-word, stemming (`running -> run`) và từ đồng nghĩa phải khớp nhau giữa pipeline đánh chỉ mục và pipeline truy vấn.",
        ],
      },
      "search-scoring-and-sharding": {
        heading: "Xếp hạng độ liên quan TF-IDF / BM25 & Sharding Scatter-Gather",
        summary:
          "Các từ khớp hiếm gặp có điểm cao hơn từ phổ biến, trong khi các chỉ mục lớn phân mảnh tài liệu sang nhiều node và gộp các kết quả top-K từ từng shard.",
        body: "Search engine quyết định `doc-1` xếp trên `doc-9` như thế nào? Thuật toán **TF-IDF** cổ điển (và **BM25** hiện đại, bổ sung bão hòa tần suất và chuẩn hóa độ dài tài liệu) kết hợp hai tín hiệu: **TF (Term Frequency)** thưởng điểm cho tài liệu nhắc tới từ khóa truy vấn nhiều lần, còn **IDF (Inverse Document Frequency)** tăng trọng số cho các từ hiếm giàu thông tin (`consensus`) so với từ xuất hiện nhan nhản trong kho (`system`). Khi hàng tỷ tài liệu vượt quá sức chứa một máy chủ, chỉ mục được chia thành các **Shard** (`shard-0`, `shard-1`, ...). Một coordinator thực hiện **Scatter-Gather**: phát truy vấn song song tới tất cả các shard, mỗi shard trả về top-K kết quả cục bộ của mình, rồi coordinator gộp và sắp xếp lại trên toàn cục.",
        keyPoints: [
          "Truy vấn `AND` đòi hỏi mọi token truy vấn đều phải có mặt trong tài liệu (độ chính xác/precision cao, ít kết quả hơn); truy vấn `OR` khớp bất kỳ token nào (độ phủ/recall cao).",
          "Trong scatter-gather phân tán, thống kê IDF toàn cục có thể lệch nhẹ giữa các shard nhỏ trừ khi việc định tuyến tài liệu vào shard được cân bằng.",
          "Phân trang sâu (`OFFSET 50000`) buộc mọi shard phải trả về 50.020 tài liệu cho coordinator (con trỏ `search_after` giải quyết triệt để vấn đề này).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra token đã đánh chỉ mục & posting theo shard",
        "Đánh chỉ mục một tài liệu tùy chỉnh mới",
        "Thực thi truy vấn giao AND",
        "So sánh độ phủ hợp OR & điểm số TF-IDF",
      ],
      challengeTargetSummary:
        "Đánh chỉ mục ít nhất 1 tài liệu mới vào kho văn bản phân mảnh và thực thi cả một truy vấn AND lẫn một truy vấn OR.",
    },
    guidedSteps: {
      "search-step-1": {
        title: "Kiểm tra Posting List & Các thuật ngữ được tô sáng",
        instruction:
          "Nhấn vào chip truy vấn nhanh `distributed raft` khi chế độ `AND` đang được chọn.",
        recommendedAction: "Nhấn `distributed raft` dưới mục Read Pipeline.",
        observationPrompt:
          "`distributed` và `raft` sáng lên trong bảng Inverted Index; chỉ các tài liệu xuất hiện trong CẢ HAI posting list (`doc-1`, `doc-3`) mới khớp dưới phép `AND`.",
      },
      "search-step-2": {
        title: "Tokenize & Đánh chỉ mục một tài liệu mới",
        instruction:
          "Nhấn `Index Doc` với `" + "Consistent Hashing and Raft Replication" + "` (hoặc nhập tiêu đề kỹ thuật của riêng bạn).",
        recommendedAction: "Nhấn `Index Doc`.",
        observationPrompt:
          "Stop-word `and` bị loại bỏ, các token còn lại đi vào posting list của `shard-0`/`shard-1`, và log hiển thị chính xác quá trình tokenization.",
      },
      "search-step-3": {
        title: "So sánh Precision của AND vs. Recall của OR",
        instruction:
          "Chuyển nút toán tử từ `AND` sang `OR` cho truy vấn `distributed raft`.",
        recommendedAction: "Nhấn nút chuyển sang `OR`.",
        observationPrompt:
          "Phép hợp (union) mở rộng kết quả tới mọi tài liệu chứa ít nhất một token, trong đó các tài liệu khớp CẢ HAI từ xếp hạng cao nhất nhờ tổng điểm TF-IDF.",
      },
    },
    experiments: {
      "search-exp-rare-term-idf": {
        title: "IDF ưu tiên từ khóa hiếm có tính phân biệt cao",
        hypothesis:
          "Dưới phép `OR`, một từ hiếm chỉ xuất hiện ở 1 tài liệu mang lại đóng góp TF-IDF cao hơn một từ phổ biến xuất hiện ở hầu hết mọi tài liệu.",
        controlsToAdjust: ["Chọn OR", "Truy vấn `compaction raft`"],
        expectedObservation:
          "Từ hiếm `compaction` đóng góp IDF cho mỗi lần khớp cao hơn từ phổ biến `raft`.",
        takeaway:
          "Tần suất tài liệu nghịch đảo (IDF) ngăn các từ khuôn mẫu phổ biến chi phối thứ hạng tìm kiếm.",
      },
      "search-exp-stopword-stripping": {
        title: "Stop-word biến mất khỏi Posting List",
        hypothesis:
          "Đánh chỉ mục một tiêu đề chứa `the`, `and`, `with`, `for` sẽ loại trừ các từ đó khỏi inverted index.",
        controlsToAdjust: [
          "Đánh chỉ mục tiêu đề chứa `for` và `with`",
          "Kiểm tra Posting Lists",
        ],
        expectedObservation:
          "Cả `for` lẫn `with` đều không cấp phát mục nào trong posting list, tiết kiệm bộ nhớ và kích thước chỉ mục.",
        takeaway:
          "Phân tích văn bản cẩn thận giúp posting list gọn nhẹ (chỉ lưu ý đừng lược bỏ các từ có nghĩa trong tìm kiếm cụm từ/mã nguồn!).",
      },
    },
    failureScenarios: {
      "search-fail-deep-pagination": {
        title: "Tràn bộ nhớ OOM tại Scatter-Gather khi phân trang Offset sâu",
        trigger:
          "Client yêu cầu `?page=5000&size=20` (`from=100000`) trên một cụm Elasticsearch 10 shard.",
        impact:
          "Cả 10 shard đều phải sắp xếp và đẩy 100.020 kết quả (tổng cộng hơn 1 triệu tài liệu) về coordinator chỉ để cắt lấy 20 kết quả.",
        mitigation:
          "Giới hạn offset tối đa (`max_result_window=10000`) và dùng phân trang bằng con trỏ (`search_after`) cho nhu cầu cuộn sâu.",
      },
      "search-fail-analyzer-mismatch": {
        title: "Trả về 0 kết quả do lệch Analyzer giữa lúc Index và Query",
        trigger:
          "Pipeline đánh chỉ mục chuyển chữ thường + stemming (`indexing -> index`), trong khi pipeline truy vấn lại tìm từ nguyên gốc chưa stem/viết hoa.",
        impact:
          "Tra cứu từ điển chuỗi chính xác không tìm thấy posting list khớp và âm thầm trả về 0 kết quả.",
        mitigation:
          "Khóa analyzer đối xứng ở cả lúc đánh chỉ mục lẫn truy vấn (trừ khi chủ đích bổ sung từ đồng nghĩa/stemming một cách an toàn).",
      },
    },
    challenge: {
      title: "Thực hành cả Tokenization khi ghi lẫn Scatter-Gather khi đọc",
      prompt:
        "Đánh chỉ mục ít nhất 1 tài liệu mới vào kho văn bản, sau đó so sánh truy vấn giao posting list (`AND`) với truy vấn hợp (`OR`).",
      hints: [
        "1) Nhấn `Index Doc` để tokenize và phân mảnh một tài liệu mới.",
        "2) Chạy một lượt tìm kiếm `AND` rồi chuyển sang `OR` để so sánh tập kết quả và điểm số.",
      ],
      successMessage:
        "Đã xác minh! Posting list của inverted index tránh được quét toàn bộ kho dữ liệu và hỗ trợ xếp hạng TF-IDF phân mảnh cực nhanh.",
    },
    nodeExplanations: {
      "inverted-index": {
        label: "Từ điển Inverted Index & Posting Lists",
        role: "Ánh xạ mỗi token đã chuẩn hóa tới danh sách các mục `(docId, shard, tf)` chứa token đó.",
        healthyBehavior:
          "Giải quyết các phép giao từ khóa bằng thao tác tìm kiếm bộ nhớ/đĩa dưới mức mili-giây.",
        failureMode:
          "Các trường có cardinality quá lớn (UUID/n-gram không giới hạn) hoặc quá nhiều segment nhỏ chưa gộp làm phình bộ nhớ từ điển FST.",
        tuningTip:
          "Dùng trường `keyword` không qua analyzer cho bộ lọc chính xác/tổng hợp và trường `text` cho tìm kiếm toàn văn.",
      },
      "search-coordinator": {
        label: "Coordinator truy vấn Scatter-Gather",
        role: "Phát tán các token truy vấn đã phân tích tới các shard chỉ mục và xếp hạng toàn cục các kết quả gộp về.",
        healthyBehavior:
          "Song song hóa công việc CPU trên tất cả các shard để độ trễ truy vấn giữ gần bằng thời gian quét một shard đơn.",
        failureMode:
          "Phân trang sâu hoặc truy vấn wildcard tiền tố (`*foo`) làm cạn kiệt CPU của shard và heap của coordinator.",
        tuningTip:
          "Sử dụng con trỏ `search_after` và định tuyến các truy vấn đa tenant tới các shard cụ thể khi có thể.",
      },
    },
    quiz: {
      "search-q1": {
        conceptTag: "inverted-index-purpose",
        question:
          "Vì sao inverted index trả lời các truy vấn từ khóa nhanh hơn vượt trội so với việc quét bảng quan hệ bằng `LIKE '%raft%'`?",
        options: {
          a: {
            text: "Nó ánh xạ trực tiếp mỗi thuật ngữ đã chuẩn hóa tới một posting list dựng sẵn gồm các ID tài liệu khớp, tránh phải đọc các tài liệu không khớp.",
          },
          b: {
            text: "Nó lưu mọi tài liệu bên trong HTTP response cookie.",
            whyWrong:
              "Chỉ mục tìm kiếm nằm trong các segment Lucene trên các node tìm kiếm, không phải trong cookie trình duyệt.",
          },
          c: {
            text: "Nó tắt độ bền ACID ở mọi nơi.",
            whyWrong:
              "Tốc độ đến từ cấu trúc chỉ mục `term -> docId`, không chỉ đơn thuần do bỏ qua độ bền dữ liệu.",
          },
          d: {
            text: "Nó chỉ sắp xếp các hàng theo thứ tự thời gian dựa vào `created_at`.",
            whyWrong:
              "Quét theo thứ tự thời gian vẫn phải đọc các văn bản không khớp.",
          },
        },
        explanation:
          "Thay vì quét tuần tự N tài liệu để tìm chuỗi con, từ điển nhảy thẳng tới các posting list khớp.",
      },
      "search-q2": {
        conceptTag: "tfidf",
        question:
          "Trong xếp hạng TF-IDF, vì sao IDF (Inverse Document Frequency) hạ thấp trọng số của một từ như `system` nếu nó xuất hiện trong 95% tài liệu được đánh chỉ mục?",
        options: {
          a: {
            text: "Những từ xuất hiện khắp nơi mang tín hiệu rất yếu trong việc phân biệt tài liệu nào thực sự liên quan nhất tới ý định của người dùng.",
          },
          b: {
            text: "IDF xóa vĩnh viễn các danh từ viết hoa khỏi ổ đĩa.",
            whyWrong:
              "Chuẩn hóa chữ hoa/thường diễn ra ở bước tokenization, không phải ở trọng số IDF.",
          },
          c: {
            text: "IDF ngăn phân mảnh gói tin TCP.",
            whyWrong:
              "IDF là một công thức thống kê trong truy xuất thông tin (information retrieval).",
          },
          d: {
            text: "Các từ có tần suất cao phải được mã hóa hai lần.",
            whyWrong: "Việc chấm điểm đánh giá độ liên quan, không phải mật mã học.",
          },
        },
        explanation:
          "Các thuật ngữ truy vấn hiếm khớp với tài liệu mang sức mạnh phân biệt cao hơn nhiều, làm tăng `idf = log(...)` và tổng điểm.",
      },
      "search-q3": {
        conceptTag: "scatter-gather",
        question:
          "Coordinator thực thi một truy vấn tìm kiếm trên chỉ mục chia thành 8 shard (`shard-0..shard-7`) như thế nào?",
        options: {
          a: {
            text: "Scatter-Gather: phát tán truy vấn tới cả 8 shard song song, thu thập top-K kết quả chấm điểm của mỗi shard rồi gộp và sắp xếp toàn cục.",
          },
          b: {
            text: "Chỉ truy vấn `shard-0` và bỏ qua các shard 1–7.",
            whyWrong:
              "Nếu không có routing key theo tài liệu, tài liệu có thể nằm ở bất kỳ shard nào.",
          },
          c: {
            text: "Sao chép toàn bộ 8 shard vào RAM của coordinator trên mỗi lượt truy vấn.",
            whyWrong:
              "Sao chép cả chỉ mục trên từng truy vấn sẽ đánh sập mạng và RAM của cụm.",
          },
          d: {
            text: "Thực thi nghiêm ngặt mỗi giờ một shard.",
            whyWrong: "Scatter-gather phát các RPC song song.",
          },
        },
        explanation:
          "Scatter-gather song song qua các shard giữ độ trễ truy vấn thấp trong khi mở rộng kích thước chỉ mục theo chiều ngang.",
      },
      "search-q4": {
        conceptTag: "deep-pagination",
        question:
          "Vì sao các hệ thống tìm kiếm production cảnh báo chống lại việc phân trang sâu (`from=100000, size=20`) trên các chỉ mục nhiều shard?",
        options: {
          a: {
            text: "Mỗi shard phải tạo và truyền 100.020 ứng viên về coordinator để gộp-sắp xếp rồi vứt bỏ 100.000 mục đầu.",
          },
          b: {
            text: "Mảng JSON bị giới hạn ở 1.000 byte trên trình duyệt.",
            whyWrong:
              "Nút cổ chai nằm ở khâu sắp xếp và khuếch đại bộ nhớ phía server/coordinator.",
          },
          c: {
            text: "Inverted index bị mất các stop-word sau trang 50.",
            whyWrong: "Tokenization không thay đổi theo số trang.",
          },
          d: {
            text: "Các shard tự gộp thành một node sau 100 kết quả.",
            whyWrong: "Các shard vẫn giữ trạng thái phân tán.",
          },
        },
        explanation:
          "Việc sắp xếp phân tán cho `offset+limit` bùng nổ theo `O(shards * (from + size))`; hãy dùng khóa con trỏ `search_after` để thay thế.",
      },
      "search-q5": {
        conceptTag: "and-vs-or",
        question:
          "Việc chuyển một truy vấn 2 từ (`distributed raft`) từ `AND` sang `OR` làm thay đổi precision và recall như thế nào?",
        options: {
          a: {
            text: "`AND` thực hiện phép giao posting list (precision cao hơn, ít kết quả hơn); `OR` thực hiện phép hợp (recall cao hơn, nhiều kết quả hơn, xếp hạng theo độ trùng khớp).",
          },
          b: {
            text: "`OR` luôn trả về ít kết quả hơn `AND`.",
            whyWrong:
              "Phép hợp luôn là tập cha (>= số kết quả) của phép giao.",
          },
          c: {
            text: "`AND` tắt cơ chế xếp hạng TF-IDF.",
            whyWrong:
              "Các tài liệu khớp dưới `AND` vẫn được xếp hạng bằng TF-IDF/BM25.",
          },
          d: {
            text: "`OR` chỉ truy vấn `shard-0`.",
            whyWrong: "Cả hai toán tử đều thực hiện scatter-gather qua các shard.",
          },
        },
        explanation:
          "Hiểu rõ sự đánh đổi giữa precision và recall giúp đội ngũ tìm kiếm thiết kế cơ chế fallback hoặc truy vấn `minimum_should_match`.",
      },
    },
    realWorldUseCases: [
      {
        system: "Elasticsearch / OpenSearch Tìm kiếm Log & Danh mục Sản phẩm",
        scenario:
          "Các trang thương mại điện tử phân mảnh danh mục sản phẩm qua nhiều node, phân tích tiêu đề/mô tả vào inverted index và xếp hạng độ liên quan BM25 trong <20 ms.",
        whyItFits:
          "Hỗ trợ từ khóa mờ (fuzzy), bộ lọc theo khía cạnh (`doc_values`) và tinh chỉnh độ liên quan mà `LIKE` trong SQL thuần không làm được.",
      },
      {
        system: "Tìm kiếm Tài liệu & Mã nguồn (Sourcegraph / Algolia)",
        scenario:
          "Tokenize gọn gàng tài liệu/định danh code ngay lúc đánh chỉ mục để tìm kiếm tương tác theo từng phím gõ giao cắt các posting list tức thì.",
        whyItFits:
          "Trải nghiệm gợi ý gõ phím dưới 50ms đòi hỏi cấu trúc từ-tới-tài-liệu được lập chỉ mục sẵn.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tìm kiếm toàn văn đa từ khóa và chấm điểm độ liên quan ở mức mili-giây trên các kho dữ liệu khổng lồ.",
        "Mở rộng theo chiều ngang bằng cách phân mảnh tài liệu kết hợp thực thi scatter-gather song song.",
      ],
      cons: [
        "Chi phí lưu trữ và khuếch đại ghi (write amplification) cao hơn do quá trình tokenization, inverted posting và gộp segment.",
        "Độ trễ làm mới gần thời gian thực (ví dụ chu kỳ refresh 1 giây) khiến chỉ mục tìm kiếm không phải nguồn chân lý OLTP tức thời.",
      ],
      useWhen:
        "Xây dựng tìm kiếm toàn văn, autocomplete, lọc danh mục có xếp hạng hoặc khám phá log/sự kiện bán cấu trúc.",
      avoidWhen:
        "Không bao giờ thay thế database giao dịch ACID chính của bạn bằng search index làm hệ thống lưu trữ gốc duy nhất.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Search engine rất hợp làm database giao dịch chính vì chúng hỗ trợ tài liệu JSON.",
        reality:
          "Chu kỳ refresh segment Lucene tạo ra độ trễ hiển thị gần thời gian thực và thiếu cô lập ACID đa tài liệu; hãy ghép Postgres làm nguồn chân lý với CDC/outbox để đồng bộ sang search.",
      },
      {
        misconception:
          "Loại bỏ stop-word luôn có lợi cho mọi trường tìm kiếm.",
        reality:
          "Việc cắt bỏ `to`, `be`, `or`, `not` làm hỏng các tìm kiếm trích dẫn chính xác như `'to be or not to be'` hoặc các từ khóa ngôn ngữ lập trình.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Sử dụng cách phân bổ 2 shard xoay vòng tất định (`shard-0`, `shard-1`) và công thức chấm điểm TF-IDF rút gọn (`tf * log(1 + N/(1+df))`).",
        "Sử dụng bộ tokenizer chữ-số chuyển thường gọn nhẹ với danh sách stop-word tiếng Anh cố định.",
      ],
      limitations: [
        "Không triển khai chuẩn hóa độ dài BM25 (`k1`, `b`), stemming (Porter/Snowball), gộp segment Lucene bất biến hay otomat Levenshtein tìm kiếm mờ.",
        "Được thiết kế làm mô phỏng cấu trúc rõ ràng cho inverted indexing và scatter-gather.",
      ],
      disclaimer:
        "Mô hình chỉ mục search-engine mang tính giáo dục; các engine production sử dụng BM25, từ điển thuật ngữ FST và skip-list nén.",
    },
    keyTakeaways: [
      "Inverted index đảo ngược `doc -> words` thành `term -> posting list [docId, tf]` để giao cắt toàn văn cực nhanh.",
      "Giữ quá trình phân tích văn bản (chuyển chữ thường, tokenization, stop-word) nhất quán giữa lúc nạp và lúc truy vấn.",
      "Kho tìm kiếm lớn chia thành các shard được truy vấn qua scatter-gather song song và phân trang bằng con trỏ.",
    ],
    references: {
      "ref-ir-book-inverted": {
        title: "Introduction to Information Retrieval: Inverted Indexes & TF-IDF Scoring",
        note: "Tài liệu giáo trình nền tảng về từ điển, posting list, phép giao boolean và không gian vector TF-IDF.",
      },
      "ref-elastic-scatter-gather": {
        title: "Elasticsearch Reference: Distributed Search Execution (Query Then Fetch)",
        note: "Mô tả inverted indexing, các analyzer tokenization và điều phối scatter-gather trên shard phân tán.",
      },
    },
  },

  // =========================================================================
  // 92. Web Crawling Architecture
  // =========================================================================
  "t12-92-web-crawling-architecture": {
    title: "Kiến trúc Web Crawling",
    subtitle:
      "Hàng đợi lịch sự trên URL frontier, khử trùng lặp URL đã thấy, tuân thủ robots.txt, crawl budget và phòng thủ bẫy crawler",
    summary:
      "Thiết kế một web crawler lịch sự và chịu lỗi tốt: điều hướng URL qua các hàng đợi ưu tiên và hàng đợi lịch sự theo từng host, lọc bỏ các đường dẫn bị cấm trong `robots.txt` và bẫy vô hạn, khử trùng lặp liên kết và tôn trọng crawl budget.",
    learningObjectives: [
      "Giải thích vì sao một URL Frontier có khả năng mở rộng tách thành các hàng đợi ưu tiên phía trước (front queues) và các hàng đợi lịch sự theo từng host phía sau (back queues).",
      "Chứng minh cách tuân thủ `robots.txt` (RFC 9309), tập hợp/Bloom filter khử trùng lặp URL và giới hạn crawl-budget bảo vệ cả origin đích lẫn dung lượng lưu trữ của crawler.",
      "Nhận diện các bẫy crawler vô hạn (lịch động, hoán vị query không giới hạn, session ID) và thiết kế lớp phòng thủ dựa trên mẫu URL.",
    ],
    theorySections: {
      "crawler-frontier-politeness": {
        heading: "Kiến trúc URL Frontier: Cân bằng Độ ưu tiên với Sự lịch sự",
        summary:
          "Thu thập dữ liệu từ một hàng đợi FIFO ngây thơ sẽ dội hàng trăm socket song song vào một domain duy nhất; URL Frontier hai tầng tách biệt độ khẩn cấp của crawl khỏi thời gian chờ giữa các lượt gọi mỗi host.",
        body: "Ở quy mô web, hàng tỷ liên kết mới phát hiện đi vào **URL Frontier**. Một hàng đợi ngây thơ thất bại ngay lập tức ở hai điểm: trang chủ tin tức quan trọng không thể xếp sau các liên kết sâu ít ưu tiên, và việc kéo liên tiếp 50 URL từ `docs.example.com` trông chẳng khác nào một cuộc tấn công DDoS! Các crawler production (như Googlebot và Mercator) dùng **Frontier hai tầng**: **Front queues** phân loại URL theo độ ưu tiên/tính tươi mới, trong khi **Back queues** duy trì mỗi hostname đích (`docs.example.com`, `blog.example.net`) một hàng đợi FIFO riêng ghép với một **Politeness Heap**. Tại một thời điểm chỉ có một worker chạm tới một host, áp đặt khoảng thời gian chờ (cooldown) giữa các lượt tải về host đó.",
        keyPoints: [
          "Lịch sự (Politeness) nghĩa là giãn cách các request tuần tự tới từng host (và tuân thủ `Retry-After` / backoff khi gặp HTTP 429).",
          "Phân giải DNS thường được cache cục bộ trong crawler worker vì các lệnh tra cứu DNS đồng bộ của hệ điều hành sẽ bóp nghẹt thông lượng.",
          "Crawler phân tán phân mảnh URL Frontier theo `hash(hostname)` để trạng thái politeness của một site nằm gọn trên một shard.",
        ],
      },
      "crawler-robots-dedup-traps": {
        heading: "robots.txt, Khử trùng lặp URL, Crawl Budget & Phòng thủ Bẫy",
        summary:
          "Nếu thiếu khử trùng lặp chặt chẽ và bộ lọc bẫy, các liên kết vòng lặp và URL vô hạn kiểu `?year=2099&page=99` sẽ rút cạn crawl budget và dung lượng lưu trữ mãi mãi.",
        body: "Trước khi gửi bất kỳ HTTP fetch nào, một crawler có trách nhiệm đưa từng URL qua bốn chốt chặn: (1) **Cổng `robots.txt` (RFC 9309)**—cache `/robots.txt` theo từng host và tuân thủ các quy tắc `Disallow`; lưu ý `robots.txt` là chỉ dẫn tự nguyện cho crawler, **tuyệt đối không** phải bức tường xác thực/bảo mật! (2) **Chuẩn hóa & Khử trùng lặp URL**—chuẩn hóa dấu gạch chéo cuối và kiểm tra **Bloom filter** hoặc bảng băm phân tán (`URL-Seen`) để bỏ qua các liên kết đã crawl và các vòng lặp. (3) **Phát hiện Crawler Trap**—chặn các không gian động vô hạn (lịch bất tận, hoán vị bộ lọc đa chiều, đoạn đường dẫn lặp lại). (4) **Crawl Budget**—đặt trần số trang/băng thông tối đa tiêu tốn cho mỗi host hoặc mỗi lượt chạy để các trang cũ ít giá trị không làm đói các bản cập nhật quan trọng.",
        keyPoints: [
          "`robots.txt` chỉ ngăn các bot tuân thủ quy tắc lập chỉ mục những route như `/admin`, KHÔNG ngăn được kẻ tấn công—đừng bao giờ coi nó là cơ chế phân quyền!",
          "Khử trùng lặp mức nội dung (dấu vân tay SimHash/MinHash) cũng giúp bỏ qua các trang mirror chứa HTML giống hệt nhau dưới các URL khác nhau.",
          "Chuẩn hóa URL (canonicalization) tránh lãng phí ngân sách đi crawl các biến thể `?utm_source=x` và `#section` như những trang riêng biệt.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Fetch URL ưu tiên cao ban đầu",
        "Kích hoạt trì hoãn Politeness theo từng host",
        "Thực thi Disallow của robots.txt & Khử trùng lặp URL",
        "Chặn Crawler Trap vô hạn & tuân thủ Budget",
      ],
      challengeTargetSummary:
        "Chạy từng bước hoặc chạy tự động qua URL Frontier cho tới khi bạn quan sát thấy cả 4 lớp bảo vệ: trì hoãn politeness, từ chối theo robots.txt, bỏ qua URL trùng lặp và chặn crawler-trap.",
    },
    guidedSteps: {
      "crawl-step-1": {
        title: "Quan sát Fetch ưu tiên & Trì hoãn Politeness tức thì",
        instruction:
          "Nhấn `Step` hai lần từ trạng thái Frontier ban đầu.",
        recommendedAction: "Nhấn `Step` hai lần.",
        observationPrompt:
          "Bước 1 crawl `https://docs.example.com/intro`. Bước 2 thấy `docs.example.com/api` ngay sau đó nên **hoãn** nó lại (`deferredPoliteness=1`) để tôn trọng thời gian chờ 2 bước của host!",
      },
      "crawl-step-2": {
        title: "Xem các lớp bảo vệ robots.txt, Duplicate & Trap kích hoạt",
        instruction:
          "Nhấn `Play` (hoặc tiếp tục nhấn `Step`) cho tới khi Frontier hoàn tất hoặc chạm ngưỡng ngân sách.",
        recommendedAction: "Nhấn `Play` để chạy hết Frontier.",
        observationPrompt:
          "`private.example.org/admin` bị bỏ qua bởi `robots.txt`, lượt `docs.example.com/intro` thứ hai bị bắt bởi Dedup, và bẫy `calendar?y=2099` bị chặn lại.",
      },
    },
    experiments: {
      "crawl-exp-trap-injection": {
        title: "Phòng thủ Bẫy lịch động vô hạn",
        hypothesis:
          "Nhấn `Inject Infinite Trap URL` và chạy hết các bước sẽ đánh rơi bẫy mà không tiêu tốn bất kỳ slot crawl budget nào (`Pages Crawled`).",
        controlsToAdjust: ["Reset", "Inject Infinite Trap URL", "Play to finish"],
        expectedObservation:
          "`Traps Dropped` tăng lên trong khi `Pages Crawled` bảo toàn ngân sách cho các URL hợp lệ.",
        takeaway:
          "Phát hiện các mẫu URL vô hạn giúp bảo vệ crawl budget khỏi không gian lịch/bộ lọc bất tận.",
      },
      "crawl-exp-duplicate-injection": {
        title: "Khử trùng lặp liên kết vòng",
        hypothesis:
          "Đưa lại `https://blog.example.net/post-1` vào hàng đợi sau khi nó đã được crawl sẽ làm tăng `Dedup Skipped` thay vì tải lại nó.",
        controlsToAdjust: [
          "Chạy cho tới khi bài blog được crawl",
          "Enqueue `https://blog.example.net/post-1`",
          "Step",
        ],
        expectedObservation:
          "Tập `URL Seen` loại bỏ ngay bản sao vòng lặp mà không phát sinh network fetch nào.",
        takeaway:
          "Vòng lặp đồ thị tồn tại phổ biến trên web; theo dõi `URL-Seen` giúp quá trình crawl kết thúc gọn gàng.",
      },
    },
    failureScenarios: {
      "crawl-fail-dos-target": {
        title: "Vô tình gây DDoS bằng Crawler lên các trang đích",
        trigger:
          "Worker pool bỏ qua hàng đợi politeness theo host và tung ra 500 request đồng thời vào một origin domain nhỏ.",
        impact:
          "Web server đích bão hòa, sập và đưa dải IP/ASN của crawler vào danh sách đen vĩnh viễn.",
        mitigation:
          "Phân mảnh frontier theo hostname và áp đặt nghiêm ngặt tối đa một kết nối hoạt động trên mỗi host + khoảng chờ lịch sự và backoff theo hàm mũ khi gặp HTTP 429.",
      },
      "crawl-fail-robots-as-auth": {
        title: "Làm lộ đường dẫn nhạy cảm qua `Disallow: /secret-backup` trong robots.txt",
        trigger:
          "Lập trình viên đưa các đường dẫn admin nội bộ vào `robots.txt` và nghĩ rằng trình duyệt hay hacker sẽ không truy cập được.",
        impact:
          "`robots.txt` ai cũng đọc công khai được! Kẻ tấn công soi các dòng `Disallow` đầu tiên để tìm các endpoint ẩn chưa xác thực.",
        mitigation:
          "Coi `robots.txt` thuần túy là hướng dẫn lịch sự cho crawler; bắt buộc xác thực & RBAC phía server trên mọi route nhạy cảm.",
      },
    },
    challenge: {
      title: "Kiểm chứng các lớp bảo vệ Politeness, robots.txt, Dedup & Trap",
      prompt:
        "Chạy mô phỏng URL Frontier cho tới khi bạn quan sát thấy ít nhất 1 lượt trì hoãn politeness, 1 lượt bỏ qua theo `robots.txt`, 1 lượt bỏ qua URL trùng lặp và 1 lượt chặn crawler-trap.",
      hints: [
        "Nhấn `Play` (hoặc nhấn `Step` liên tiếp) trên frontier mặc định—nó đã chứa sẵn một đợt dồn cùng host, một host bị chặn bởi `robots.txt`, một URL trùng lặp và một bẫy lịch.",
      ],
      successMessage:
        "Đã xác minh đủ cả 4 lớp bảo vệ crawler! Politeness, `robots.txt`, khử trùng lặp URL và phát hiện bẫy giữ cho hoạt động thu thập quy mô web luôn lành mạnh.",
    },
    nodeExplanations: {
      "url-frontier": {
        label: "URL Frontier & Bộ lập lịch Politeness",
        role: "Sắp xếp các URL ứng viên theo độ ưu tiên đồng thời giãn cách các request liên tiếp tới cùng một hostname.",
        healthyBehavior:
          "Tối đa hóa thông lượng tổng hợp qua nhiều host khác nhau mà không làm ngập lụt bất kỳ website đơn lẻ nào.",
        failureMode:
          "Hàng đợi FIFO toàn cục ngây thơ tạo ra các đợt bùng nổ dồn vào những host phổ biến khi nhiều liên kết cùng trỏ về.",
        tuningTip:
          "Định tuyến URL vào các phân vùng frontier bằng `hash(hostname)` để bộ đếm thời gian politeness giữ cục bộ và không cần khóa.",
      },
      "crawl-guards": {
        label: "Bộ lọc robots.txt + Dedup + Trap",
        role: "Pipeline chính sách trước khi fetch kiểm tra quy tắc `robots.txt`, trạng thái URL đã thấy và các mẫu query vô hạn.",
        healthyBehavior:
          "Loại bỏ các lượt fetch dư thừa và ngăn vòng lặp URL vô hạn rút cạn crawl budget.",
        failureMode:
          "Thiếu quy tắc chặn bẫy sẽ đốt sạch dung lượng lưu trữ/băng thông vào các hoán vị lịch hoặc sắp xếp tìm kiếm vô tận.",
        tuningTip:
          "Kết hợp Bloom filter tiết kiệm bộ nhớ cho `URL-Seen` với SimHash cho nội dung trang gần giống nhau.",
      },
    },
    quiz: {
      "crawl-q1": {
        conceptTag: "politeness-queues",
        question:
          "Vì sao URL Frontier kiểu Mercator/production tách các front queue ưu tiên khỏi các back queue theo từng host?",
        options: {
          a: {
            text: "Để các trang ưu tiên cao được chạy trước trên toàn cục trong khi đảm bảo tại một thời điểm tối đa chỉ có một worker giới hạn tốc độ chạm vào một hostname đơn lẻ.",
          },
          b: {
            text: "Để lưu trữ stylesheet CSS tách biệt khỏi HTML.",
            whyWrong:
              "Các hàng đợi tổ chức chính sách lập lịch URL, không phân loại kiểu MIME tài nguyên.",
          },
          c: {
            text: "Vì HTTP/1.1 cấm dùng nhiều DNS server.",
            whyWrong:
              "DNS server không liên quan tới cơ chế hàng đợi kép của frontier.",
          },
          d: {
            text: "Để thay thế khử trùng lặp `URL-Seen`.",
            whyWrong:
              "Khử trùng lặp chạy trước hoặc ngay khi chèn vào frontier.",
          },
        },
        explanation:
          "Tách rời độ ưu tiên (front queue) khỏi sự lịch sự theo host (back queue) giải quyết đồng thời cả độ tươi mới dữ liệu lẫn bảo vệ origin.",
      },
      "crawl-q2": {
        conceptTag: "robots-txt",
        question:
          "Điều gì đúng về `robots.txt` (RFC 9309) trong bảo mật hệ thống và thu thập dữ liệu?",
        options: {
          a: {
            text: "Nó hướng dẫn các search crawler tuân thủ tránh khỏi các đường dẫn bị từ chối, nhưng mang lại ĐÚNG BẰNG KHÔNG khả năng xác thực hay bảo mật trước các client độc hại.",
          },
          b: {
            text: "Nó mã hóa các route bị từ chối bằng chứng chỉ client TLS.",
            whyWrong:
              "`robots.txt` là một file văn bản thuần không được xác thực.",
          },
          c: {
            text: "Trình duyệt từ chối điều hướng tới bất kỳ URL nào nằm dưới `Disallow:`.",
            whyWrong:
              "Trình duyệt không thực thi `robots.txt`; chỉ các search bot tuân thủ mới làm vậy.",
          },
          d: {
            text: "Nó áp đặt quy tắc tường lửa mạng tại nhà mạng ISP.",
            whyWrong: "`robots.txt` thuần túy là metadata mang tính khuyến nghị.",
          },
        },
        explanation:
          "Đừng bao giờ giấu đường dẫn bí mật chỉ bằng `robots.txt`; kẻ tấn công đọc `robots.txt` để dò tìm các endpoint thú vị.",
      },
      "crawl-q3": {
        conceptTag: "crawler-trap",
        question:
          "Mẫu URL nào đại diện cho một Crawler Trap vô hạn kinh điển có thể làm cạn kiệt ngân sách của crawler?",
        options: {
          a: {
            text: "Một bộ lịch động sinh các liên kết tháng tiếp theo vô tận kiểu `/calendar?y=2099&m=99&d=99` hoặc các tổ hợp lọc sắp xếp không giới hạn.",
          },
          b: {
            text: "Một trang tiếp thị `/pricing` tĩnh.",
            whyWrong:
              "Các route tĩnh kết thúc gọn gàng nhờ khử trùng lặp URL.",
          },
          c: {
            text: "Một file XML `/sitemap.xml` liệt kê 50 bài viết blog.",
            whyWrong:
              "Sitemap giúp crawler khám phá các trang hợp lệ có giới hạn một cách sạch sẽ.",
          },
          d: {
            text: "Một file `/logo.svg` được CDN cache.",
            whyWrong: "Một URL asset đơn lẻ rất dễ khử trùng lặp.",
          },
        },
        explanation:
          "Không gian URL tổng hợp vô hạn đánh lừa các phép kiểm tra `URL-Seen` đơn giản vì về mặt kỹ thuật, mỗi chuỗi URL sinh ra đều là duy nhất.",
      },
      "crawl-q4": {
        conceptTag: "url-deduplication",
        question:
          "Các crawler quy mô lớn kiểm tra xem một liên kết mới trích xuất trong số 10 tỷ URL đã từng được xếp hàng/crawl chưa bằng cách nào?",
        options: {
          a: {
            text: "Chuẩn hóa URL rồi truy vấn một Bloom filter / bảng băm phân vùng tiết kiệm không gian (chấp nhận tỷ lệ bỏ sót giả cực hiếm để tiết kiệm RAM).",
          },
          b: {
            text: "Tải trang về mọi lúc rồi xóa bản trùng lặp sau đó.",
            whyWrong:
              "Tải hàng tỷ trang trùng lặp theo vòng lặp gây lãng phí băng thông khổng lồ và kích hoạt chặn rate limit.",
          },
          c: {
            text: "Tắt hoàn toàn việc trích xuất liên kết đi ra.",
            whyWrong: "Nếu không trích xuất liên kết, quá trình khám phá dừng lại.",
          },
          d: {
            text: "Lưu toàn bộ chuỗi HTML trong một mảng chưa sắp xếp trên một worker duy nhất.",
            whyWrong:
              "Quét O(N) trên 10 tỷ tài liệu HTML sẽ không bao giờ chạy xong.",
          },
        },
        explanation:
          "Bloom filter ghép với kho băm phân vùng giúp kiểm tra thành viên `URL-Seen` nhanh và giới hạn được mức dùng RAM.",
      },
      "crawl-q5": {
        conceptTag: "crawl-budget",
        question:
          "Vì sao `crawl budget` lại quan trọng đối với các trang thương mại điện tử lớn hoặc trang nội dung người dùng muốn lập chỉ mục SEO?",
        options: {
          a: {
            text: "Search bot phân bổ số trang/request hữu hạn cho mỗi domain; lãng phí ngân sách đó vào các tham số truy vấn trùng lặp hay soft-404 sẽ ngăn các trang mới quan trọng được thu thập.",
          },
          b: {
            text: "Crawl budget ám chỉ hóa đơn AWS hàng tháng cho các file CSS.",
            whyWrong:
              "Nó đo lường mức độ ưu tiên/năng lực crawler phân bổ cho một site.",
          },
          c: {
            text: "Các bot phải trả $1 cho mỗi HTTP GET request.",
            whyWrong:
              "Search crawler phân bổ tài nguyên kỹ thuật/băng thông chứ không trả tiền theo từng request.",
          },
          d: {
            text: "Crawl budget ép mọi URL vào localStorage.",
            whyWrong: "Không liên quan tới localStorage của trình duyệt.",
          },
        },
        explanation:
          "Sử dụng `<link rel=\"canonical\">`, sitemap sạch và chặn các tổ hợp tham số rác giúp hướng ngân sách crawler hữu hạn vào nội dung có giá trị.",
      },
    },
    realWorldUseCases: [
      {
        system: "Web Crawler của Search Engine (Googlebot / Common Crawl)",
        scenario:
          "Liên tục tải hàng chục tỷ trang qua hàng triệu origin trong khi phân vùng frontier theo host để giữ lịch sự và kiểm tra trùng lặp bằng SimHash/Bloom.",
        whyItFits:
          "Politeness nghiêm ngặt, tôn trọng `robots.txt` và lọc bẫy ngăn việc đánh sập các site nguồn hoặc kẹt cứng vào các URL vô hạn.",
      },
      {
        system: "Crawler nạp tri thức cho RAG / AI",
        scenario:
          "Thu thập có chừng mực các cổng tài liệu khách hàng trong phạm vi crawl budget và danh sách cho phép URL đã cấu hình trước khi chia chunk đưa vào chỉ mục tìm kiếm/vector.",
        whyItFits:
          "Tránh đánh chỉ mục lại các trang giống hệt nhau hoặc dội tải quá mức vào origin tài liệu của khách hàng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Back-queue theo host, cổng `robots.txt` và bộ lọc bẫy cho phép khám phá an toàn ở quy mô web mà không làm quá tải các host đích.",
        "Khử trùng lặp URL phân tán ngăn chặn các vòng lặp đồ thị vô tận qua các siêu liên kết web tuần hoàn.",
      ],
      cons: [
        "Khoảng chờ politeness giới hạn tốc độ crawl một host lớn đơn lẻ, đòi hỏi ưu tiên thông minh các trang giá trị cao trong phạm vi crawl budget.",
        "Các SPA nặng JS hiện đại có thể cần headless browser tốn kém để render và tìm liên kết thay vì phân tích HTML thô giá rẻ.",
      ],
      useWhen:
        "Xây dựng bộ lập chỉ mục tìm kiếm quy mô web, trình tổng hợp tài liệu, công cụ kiểm tra link hỏng hoặc crawler lưu trữ.",
      avoidWhen:
        "Luôn ưu tiên RSS/Atom feed có cấu trúc, webhook hoặc API chính thức thay cho cào HTML bất cứ khi nào nguồn dữ liệu có hỗ trợ.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Liệt kê `/admin` trong `robots.txt` sẽ giấu kín nó an toàn khỏi hacker.",
        reality:
          "`robots.txt` là công khai! Các bot độc hại chủ đích quét các dòng `Disallow`—luôn bảo vệ các route nhạy cảm bằng xác thực phía server.",
      },
      {
        misconception:
          "Web crawler chỉ cần chạy BFS trên một hàng đợi và tải link nhanh hết mức card mạng cho phép.",
        reality:
          "Concurrency không kiểm soát dẫn tới bị chặn chống bot và gây sập DDoS lên các trang đích; politeness, DNS caching, khử trùng lặp và lọc bẫy mới là phần cốt lõi của kiến trúc crawler.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng một frontier hữu hạn (`maxCrawlBudget=6`) với khoảng chờ politeness cố định 2 bước cho mỗi host và một host bị chặn sẵn bởi `robots.txt`.",
        "Đánh dấu các mẫu bẫy động tường minh qua cờ `isTrap` thay vì phân tích regex phỏng đoán trên các hoán vị query thực tế.",
      ],
      limitations: [
        "Không mô hình hóa DNS worker caching, vòng lặp chuyển hướng HTTP 301/302, phân tích HTML `rel=\"canonical\"` hay phân mảnh Bloom-filter phân tán.",
        "Mọi URL đều là tên giả lập trong bộ nhớ (`*.example.com`); tuyệt đối không phát sinh bất kỳ network request thực tế nào ra bên ngoài.",
      ],
      disclaimer:
        "Trình mô phỏng crawler giáo dục khép kín; hoàn toàn không phát sinh lưu lượng HTTP thực.",
    },
    keyTakeaways: [
      "Tách độ ưu tiên crawl (front queues) khỏi thời gian chờ lịch sự theo từng host (back queues).",
      "Tuân thủ `robots.txt` (RFC 9309), chuẩn hóa & khử trùng lặp URL, và phòng thủ trước các bẫy query vô hạn.",
      "Không bao giờ nhầm lẫn chỉ thị `Disallow` của `robots.txt` với cơ chế kiểm soát truy cập hay bảo mật.",
    ],
    references: {
      "ref-rfc-9309": {
        title: "RFC 9309: Robots Exclusion Protocol",
        note: "Đặc tả chuẩn cho các chỉ thị thu thập dữ liệu `robots.txt` kèm lưu ý tường minh rằng đây không phải cơ chế phân quyền.",
      },
      "ref-stanford-ir-crawling": {
        title: "Introduction to Information Retrieval, Ch. 20: Web Crawling and Indexes",
        note: "Trình bày URL Frontier hai tầng của Mercator (front priority queues + back per-host politeness queues), DNS caching và phòng chống bẫy.",
      },
    },
  },

  // =========================================================================
  // 93. Real-time Data Streaming
  // =========================================================================
  "t12-93-realtime-data-streaming": {
    title: "Streaming Dữ liệu Thời gian thực",
    subtitle:
      "Nhật ký phân vùng chỉ-ghi-thêm, đảm bảo thứ tự theo khóa, tái cân bằng consumer group và theo dõi độ trễ",
    summary:
      "Vận hành các event log chỉ-ghi-thêm đã phân vùng: quan sát cách partition key giữ nguyên thứ tự theo từng thực thể (không phải thứ tự toàn cục), tái cân bằng consumer group gọn gàng, commit offset và cô lập consumer lag trên phân vùng chậm.",
    learningObjectives: [
      "Giải thích vì sao các streaming broker chỉ đảm bảo thứ tự thông điệp nghiêm ngặt TRONG PHẠM VI một partition đơn lẻ—không bao giờ đảm bảo toàn cục xuyên các partition.",
      "Chứng minh cách các Consumer Group mở rộng song song lên tới tối đa 1 consumer cho mỗi partition (`N <= P`) và theo dõi tiến độ qua các committed offset.",
      "Chẩn đoán consumer lag (`highWatermark - committedOffset`) khi consumer chậm, partition key nóng hoặc các đợt group rebalance làm nghẽn thông lượng.",
    ],
    theorySections: {
      "stream-partitions-ordering": {
        heading: "Nhật ký phân vùng chỉ-ghi-thêm & Đảm bảo thứ tự có phạm vi",
        summary:
          "Chia một event topic thành `P` partition giúp mở rộng thông lượng theo chiều ngang trong khi giới hạn thứ tự nghiêm ngặt cho các sự kiện dùng chung một partition key.",
        body: "Khác với các message queue tạm thời cổ điển vốn pop và xóa bản ghi ngay khi giao, các nền tảng streaming phân tán (Apache Kafka, Redpanda, Pulsar) ghi nối thêm các sự kiện bất biến vào các **Partition** bền vững, có thứ tự (`Partition-0..P-1`), gán cho mỗi sự kiện một số nguyên **Offset** tăng đơn điệu (`0, 1, 2, ...`). Khi producer bỏ qua key (round-robin), hai sự kiện của cùng một tài khoản có thể rơi vào các partition khác nhau và hoàn tất sai thứ tự. Truyền vào một **Partition Key** tất định (`acct-101`) sẽ băm toàn bộ sự kiện của thực thể đó vào đúng một partition—giữ nguyên trình tự chặt chẽ theo từng tài khoản (`OrderCreated -> OrderPaid`) trong khi vẫn cho phép `acct-205` được xử lý đồng thời trên partition khác!",
        keyPoints: [
          "Thứ tự toàn phần trên toàn cục xuyên một luồng thông lượng cao về bản chất sẽ ép hệ thống vào nút cổ chai một partition duy nhất (`P = 1`).",
          "Phân vùng theo key (`hash(accountId) % P`) mở khóa khả năng mở rộng đọc/ghi theo chiều ngang cùng thứ tự theo từng thực thể.",
          "Hot key (ví dụ phân vùng theo `country='US'` khi 80% lưu lượng là từ Mỹ) tạo ra quá tải lệch hẳn lên một partition mà việc thêm consumer cũng không thể chia nhỏ được.",
        ],
      },
      "stream-consumer-groups-lag": {
        heading: "Consumer Group, Rebalancing & Sức khỏe Consumer Lag",
        summary:
          "Mỗi partition trong một topic tại một thời điểm chỉ được giao cho đúng MỘT consumer instance bên trong một Consumer Group.",
        body: "Để mở rộng việc đọc luồng theo chiều ngang mà không xử lý trùng lặp, các worker dùng chung một **Consumer Group**. Broker coordinator gán mỗi partition cho một consumer trong nhóm (`3 partitions, 2 consumers -> consumer-1 đọc P0 & P2, consumer-2 đọc P1`). Lưu ý trần mở rộng cứng: **bạn không thể vượt quá 1 active consumer cho mỗi partition trong cùng một group**—consumer thứ 4 trên một topic 3 partition sẽ ngồi chơi không! Trong khi đó, **Consumer Lag** bằng `HighWatermark - CommittedOffset` trên từng partition: nếu consumer của Partition-0 bị kẹt ở một lời gọi downstream chậm hoặc poison pill, lag sẽ leo thang trên P0 trong khi P1 và P2 vẫn rút cạn bình thường. Giám sát consumer lag là SLI hàng đầu cho độ tươi mới của hệ thống streaming thời gian thực.",
        keyPoints: [
          "Nhiều Consumer Group *khác nhau* (`billing-svc`, `analytics-etl`) đọc độc lập cùng một các offset phân vùng bất biến mà không ảnh hưởng lẫn nhau.",
          "Thay đổi thành viên (crash, autoscale pod) kích hoạt **Consumer Group Rebalance**; các ngưỡng timeout quá gắt dễ gây bão rebalance dừng-toàn-thế-giới trừ khi sử dụng Cooperative Sticky Assignor.",
          "Commit offset *trước khi* hoàn tất side-effect có nguy cơ mất dữ liệu âm thầm khi crash; commit *sau khi* xong mang lại ngữ nghĩa at-least-once đòi hỏi consumer phải idempotent.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Phát đợt burst có key qua 3 partition",
        "Rebalance Consumer Group (1, 2 hoặc 3 consumer)",
        "Tiêm đột biến lag từ Consumer chậm trên Partition-0",
        "Poll & commit offset để xả sạch lag",
      ],
      challengeTargetSummary:
        "Rebalance kích thước Consumer Group ít nhất một lần VÀ tạo consumer lag >= 2 (qua burst hoặc kẹt P0) để quan sát sự phân kỳ offset giữa các partition.",
    },
    guidedSteps: {
      "stream-step-1": {
        title: "So sánh định tuyến Partition đơn khóa vs. đa khóa",
        instruction:
          "Nhấn `Produce Keyed (acct-101)` hai lần, sau đó nhấn `Produce Multi-Key Burst`.",
        recommendedAction:
          "Nhấn `Produce Keyed (acct-101)` rồi `Produce Multi-Key Burst`.",
        observationPrompt:
          "Mọi sự kiện `acct-101` đều giữ thứ tự nghiêm ngặt bên trong một partition duy nhất; các account key khác phân tán ra khắp `Partition-0..2`.",
      },
      "stream-step-2": {
        title: "Rebalance năng lực Consumer Group",
        instruction:
          "Chuyển Consumers từ `2 Consumers` sang `3 Consumers` (hoặc `1 Consumer`).",
        recommendedAction: "Nhấn `3 Consumers` để tái cân bằng partition 1:1.",
        observationPrompt:
          "Quyền sở hữu partition được cập nhật qua `consumer-1`, `consumer-2` và `consumer-3` (`rebalanceCount` tăng lên).",
      },
      "stream-step-3": {
        title: "Cô lập Consumer Lag chậm trên một Partition",
        instruction:
          "Nhấn `Stall Consumer on P0`, tạo một multi-key burst, rồi nhấn `Step` (hoặc `Play`) hai lần.",
        recommendedAction: "Stall P0, tạo burst, rồi nhấn Step hai lần.",
        observationPrompt:
          "`Partition-1` và `Partition-2` tiến committed offset bình thường trong khi `Partition-0` tích tụ consumer lag tăng dần.",
      },
    },
    experiments: {
      "stream-exp-key-ordering": {
        title: "Đảm bảo thứ tự cho một Key đơn lẻ",
        hypothesis:
          "Phát liên tiếp các burst có cùng key `acct-101` gửi 100% số bản ghi đó tới đúng chuỗi offset của cùng một partition trong khi không động tới các partition anh em.",
        controlsToAdjust: [
          "Reset",
          "Produce Keyed (acct-101) hai lần",
          "Kiểm tra nhật ký partition",
        ],
        expectedObservation:
          "Chỉ partition đích của `acct-101` tăng trưởng đơn điệu theo đúng thứ tự phát hành.",
        takeaway:
          "Hãy chọn partition key khớp với ranh giới nhất quán mạnh nhất của bạn (`orderId`, `userId`, `tenantId`).",
      },
      "stream-exp-unblocking-p0": {
        title: "Gỡ kẹt Consumer để phục hồi Partition Lag",
        hypothesis:
          "Bỏ kẹt Partition-0 và chạy `Play`/`Step` sẽ rút khoảng cách `HighWatermark - CommittedOffset` của P0 về 0 một cách mượt mà.",
        controlsToAdjust: ["Unstall Partition-0", "Step liên tục tới khi Caught Up"],
        expectedObservation:
          "Committed offset bắt kịp High Watermark mà không làm mất bất kỳ thông điệp chưa commit nào đang chờ trong log bền vững.",
        takeaway:
          "Offset log bền vững cho phép các consumer bị chậm bắt kịp sạch sẽ mà không đánh rơi sự kiện trong hàng đợi.",
      },
    },
    failureScenarios: {
      "stream-fail-hot-partition": {
        title: "Hot Key lệch phân vùng làm chết đói một Consumer đơn lẻ",
        trigger:
          "95% lưu lượng băm vào `key='default'` hoặc một tenant khổng lồ nằm trên Partition-0.",
        impact:
          "Consumer của Partition-0 chạm 100% CPU với consumer lag tăng vọt trong khi Consumer 1 và 2 rảnh rỗi tới 98%.",
        mitigation:
          "Tránh các partition key có cardinality thấp; thêm key salting có giới hạn (`tenant#0..7`) nếu tính song song cục bộ quan trọng hơn thứ tự toàn phần theo tenant.",
      },
      "stream-fail-rebalance-storm": {
        title: "Bão Rebalance do xử lý đồng bộ quá lâu",
        trigger:
          "Consumer bị dừng quá lâu bên trong một lời gọi API ngoài chậm vượt quá `max.poll.interval.ms`.",
        impact:
          "Broker đuổi consumer chậm ra, kích hoạt group rebalance, giao lại partition cho một pod khác và pod này cũng lại timeout—làm tê liệt toàn bộ topic!",
        mitigation:
          "Tách sang các hàng đợi công việc bất đồng bộ có giới hạn, nâng `max.poll.interval.ms` / tinh chỉnh `max.poll.records`, và dùng incremental cooperative rebalancing.",
      },
    },
    challenge: {
      title: "Thực hành Rebalance Consumer và Chẩn đoán Partition Lag",
      prompt:
        "Thay đổi kích thước Consumer Group để kích hoạt một đợt rebalance, và tạo consumer lag >= 2 qua các partition bằng cách phát burst hoặc làm kẹt Partition-0.",
      hints: [
        "1) Nhấn `3 Consumers` (hoặc `1 Consumer`) để kích hoạt rebalance Consumer Group.",
        "2) Nhấn `Stall Consumer on P0` và `Produce Multi-Key Burst` (sau đó nhấn `Step` nếu muốn) để tổng lag đạt >= 2.",
      ],
      successMessage:
        "Đã xác minh cơ chế streaming! Partition key giới hạn phạm vi thứ tự trong khi Consumer Group song song hóa việc đọc và offset theo dõi độ trễ.",
    },
    nodeExplanations: {
      "topic-partitions": {
        label: "Các Partition của Topic (Log chỉ-ghi-thêm)",
        role: "Lưu trữ các bản ghi bất biến có thứ tự nghiêm ngặt được đánh chỉ mục theo offset bên trong từng shard.",
        healthyBehavior:
          "Cho phép ghi đĩa tuần tự thông lượng cao và phát lại tất định từ bất kỳ offset lịch sử nào.",
        failureMode:
          "Hot partition key làm quá tải một shard ngay cả khi các partition anh em vẫn còn dư năng lực.",
        tuningTip:
          "Dự trù cẩn thận số lượng partition dựa trên số consumer song song lúc cao điểm và giới hạn đĩa của broker.",
      },
      "consumer-group": {
        label: "Consumer Group & Checkpoint Offset",
        role: "Phân phối độc quyền các partition cho các thành viên trong nhóm và ghi nhận tiến độ đã commit.",
        healthyBehavior:
          "Xả bản ghi với độ trễ thấp (`HWM - Committed ~= 0`) và cô lập lỗi theo từng partition.",
        failureMode:
          "Vượt quá `consumers > partitions` gây lãng phí worker rỗi; trình xử lý chậm làm kẹt chính các partition được giao cho nó.",
        tuningTip:
          "Chỉ commit offset *sau khi* các lệnh ghi idempotent ở tầng dưới đã thành công.",
      },
    },
    quiz: {
      "stream-q1": {
        conceptTag: "partition-ordering",
        question:
          "Một Kafka/streaming topic `orders` có 12 partition. Đảm bảo thứ tự nào thực sự có hiệu lực?",
        options: {
          a: {
            text: "Thứ tự FIFO nghiêm ngặt CHỈ được đảm bảo giữa các thông điệp dùng chung một partition (thường qua partition key giống nhau), KHÔNG đảm bảo toàn cục trên cả 12 partition.",
          },
          b: {
            text: "Mọi consumer tự động nhận mọi thông điệp trên cả 12 partition theo đúng thứ tự timestamp toàn cục.",
            whyWrong:
              "Các partition khác nhau được tiêu thụ đồng thời với tốc độ độc lập.",
          },
          c: {
            text: "Thêm partition sẽ xóa các offset cũ hơn trong vòng 1 mili-giây.",
            whyWrong:
              "Chính sách lưu giữ (retention) giữ log trong nhiều giờ/ngày bất kể số lượng partition.",
          },
          d: {
            text: "Thứ tự chỉ được giữ khi consumerCount = 0.",
            whyWrong:
              "Thao tác ghi nối của broker thực thi thứ tự offset theo từng partition ngay lúc ghi.",
          },
        },
        explanation:
          "Streaming broker đảm bảo thứ tự nội bộ trong từng partition; luôn đặt partition key khớp với ranh giới nhất quán thực thể của bạn (`orderId`).",
      },
      "stream-q2": {
        conceptTag: "consumer-scaling-limit",
        question:
          "Đội ngũ của bạn mở rộng một Consumer Group lên 10 pod Kubernetes để tăng tốc độ đọc một topic có 4 partition. Tối đa có bao nhiêu pod thực sự đọc partition cùng lúc?",
        options: {
          a: {
            text: "Tối đa 4 pod hoạt động (1 pod mỗi partition); 6 pod còn lại ngồi rỗi hoàn toàn.",
          },
          b: {
            text: "Cả 10 pod cùng chia nhau đọc Partition-0 đồng thời trong một group.",
            whyWrong:
              "Consumer group trong Kafka/streaming bắt buộc quyền sở hữu partition độc quyền cho mỗi consumer để offset giữ nguyên ý nghĩa.",
          },
          c: {
            text: "Broker bị crash ngay lập tức nếu pods > partitions.",
            whyWrong:
              "Các pod dư thừa vẫn nằm ở chế độ dự phòng nóng an toàn mà không đọc partition nào.",
          },
          d: {
            text: "Cả 10 pod đều nhận các bản sao trùng lặp của mọi sự kiện.",
            whyWrong:
              "Phát tán (broadcast) chỉ xảy ra giữa các Consumer Group *khác nhau*, không phải bên trong cùng một group.",
          },
        },
        explanation:
          "Số lượng partition chặn trần độ song song của Consumer Group (`max_active_consumers = partition_count`).",
      },
      "stream-q3": {
        conceptTag: "consumer-lag",
        question:
          "Giá trị `Consumer Lag = 25,000` trên Partition-2 cụ thể đo lường điều gì?",
        options: {
          a: {
            text: "Consumer của Partition-2 đang chậm hơn 25.000 bản ghi đã commit so với High Watermark offset mới nhất được producer ghi trên Partition-2.",
          },
          b: {
            text: "Độ trễ ping mạng là 25 giây.",
            whyWrong:
              "Consumer lag được đo bằng số bản ghi offset chưa đọc (và độ trễ thời gian suy ra từ đó), không phải ping RTT.",
          },
          c: {
            text: "25.000 thông điệp đã bị xóa vĩnh viễn trước khi giao.",
            whyWrong:
              "Các thông điệp bị trễ vẫn được lưu bền vững trong log của partition cho tới khi được đọc (trừ khi hết hạn retention trước).",
          },
          d: {
            text: "Các producer đã ngừng gửi sự kiện.",
            whyWrong:
              "Producer đang đi trước consumer, thường do phát nhanh hơn tốc độ xả của consumer.",
          },
        },
        explanation:
          "Theo dõi `HighWatermark - CommittedOffset` giúp cảnh báo trước khi hết hạn retention làm mất lượng tồn đọng chưa xử lý.",
      },
      "stream-q4": {
        conceptTag: "offset-commit-semantics",
        question:
          "Nếu một consumer commit offset ngay *lúc vừa poll* xong một batch—trước khi ghi vào PostgreSQL—và sau đó bị crash giữa chừng lúc đang ghi, điều gì xảy ra?",
        options: {
          a: {
            text: "Mất dữ liệu âm thầm (at-most-once): khi khởi động lại, consumer mới sẽ nhảy qua offset đã commit mà không retry các lượt ghi DB bị mất.",
          },
          b: {
            text: "Broker tự động rollback Postgres.",
            whyWrong:
              "Broker không bọc giao dịch DB bên ngoài trừ khi triển khai transactional outbox/giao thức hai pha.",
          },
          c: {
            text: "Offset bị chuyển thành số âm.",
            whyWrong: "Offset luôn >= 0.",
          },
          d: {
            text: "Các bản trùng lặp tự động nhân đôi.",
            whyWrong:
              "Commit *trước* khi làm việc gây mất bản ghi; commit *sau* khi làm việc mang lại retry at-least-once.",
          },
        },
        explanation:
          "Hãy tắt `enable.auto.commit` mù quáng khi độ bền dữ liệu quan trọng; xử lý idempotent trước, rồi mới commit offset.",
      },
      "stream-q5": {
        conceptTag: "multiple-groups",
        question:
          "Làm thế nào cả Real-time Fraud Engine LẪN Data Lake Warehouse có thể tiêu thụ độc lập đúng cùng một luồng dữ liệu đó?",
        options: {
          a: {
            text: "Gán cho chúng các Consumer Group ID riêng biệt (`fraud-group` và `lake-etl-group`); mỗi nhóm tự theo dõi các committed offset độc lập của mình.",
          },
          b: {
            text: "Đặt cả hai service vào cùng một Consumer Group ID.",
            whyWrong:
              "Dùng chung một Group ID sẽ chia các partition ra cho hai bên nên không bên nào nhận được đủ toàn bộ sự kiện.",
          },
          c: {
            text: "Tắt hoàn toàn consumer offset.",
            whyWrong:
              "Theo dõi offset độc lập theo từng Group ID chính là cơ chế giúp fan-out hoạt động gọn gàng.",
          },
          d: {
            text: "Sao chép cụm sang S3 giữa mỗi bản ghi.",
            whyWrong:
              "Fan-out nhiều nhóm đọc trực tiếp từ cùng một log được lưu giữ.",
          },
        },
        explanation:
          "Các Consumer Group riêng biệt mang lại cơ chế fan-out pub/sub kết hợp với khả năng tiêu thụ song song bên trong từng service.",
      },
    },
    realWorldUseCases: [
      {
        system: "Xương sống sự kiện Apache Kafka / Redpanda",
        scenario:
          "Định tuyến các sự kiện thanh toán, clickstream và CDC outbox được phân vùng theo `tenantId`/`orderId`, dẫn động độc lập các consumer tính cước thời gian thực, lập chỉ mục tìm kiếm và phân tích.",
        whyItFits:
          "Log định địa chỉ theo offset bền vững cho phép phát lại sau khi sửa lỗi và tách biệt các producer tốc độ cao khỏi các batch consumer chậm hơn ở tầng dưới.",
      },
      {
        system: "Pipeline Chống gian lận & Đo từ xa Thời gian thực (Flink / Kafka Streams)",
        scenario:
          "Các toán tử cửa sổ có trạng thái theo phân vùng tính toán số đếm bất thường trượt theo từng thẻ cục bộ ngay trên từng partition key.",
        whyItFits:
          "Ái lực partition giữ toàn bộ sự kiện của một thẻ nhất định nằm đồng vị trên một shard toán tử có trạng thái duy nhất.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mở rộng theo chiều ngang bằng cách phân vùng log trong khi vẫn giữ thứ tự nghiêm ngặt theo từng key.",
        "Lưu giữ log bền vững cho phép nhiều Consumer Group độc lập phát lại hoặc bắt kịp sau sự cố.",
      ],
      cons: [
        "Số lượng partition đóng vai trò là trần giới hạn độ song song của một nhóm đơn, và hot partition key gây lệch tải.",
        "Phân vùng lại một topic đang chạy làm thay đổi `hash(key) % P`, tạm thời phá vỡ ái lực key chặt chẽ giữa các partition cũ và mới.",
      ],
      useWhen:
        "Đo từ xa thông lượng cao, microservice hướng sự kiện, pipeline CDC và streaming đa consumer tách rời.",
      avoidWhen:
        "Các hàng đợi tác vụ ưu tiên theo từng job đơn giản cần ack/trì hoãn riêng từng thông điệp trên các mục tùy ý (ưu tiên work queue chuyên dụng).",
    },
    commonMisconceptions: [
      {
        misconception:
          "Kafka giao mọi thông điệp trong một topic đa partition theo đúng thứ tự thời gian toàn cục.",
        reality:
          "Thứ tự chỉ được giữ nghiêm ngặt BÊN TRONG một partition đơn lẻ; các sự kiện ở P0 và P1 không có bất kỳ đảm bảo tuần tự hóa toàn cục nào xuyên partition.",
      },
      {
        misconception:
          "Thêm 20 consumer pod vào một topic 4 partition sẽ giúp tiêu thụ nhanh gấp 20 lần.",
        reality:
          "16 pod sẽ ngồi rỗi hoàn toàn vì mỗi partition chỉ thuộc về tối đa 1 consumer trong mỗi Consumer Group.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng một topic 3 partition sử dụng hàm băm key tất định và nhịp tiêu thụ thủ công tường minh.",
        "Giả định phép gán partition theo modulo 1:N không có độ trễ dừng-toàn-thế-giới.",
      ],
      limitations: [
        "Không mô hình hóa Kafka ISR (In-Sync Replicas) `acks=all`, transactional EOS producer, giao thức cooperative sticky rebalance hay log compaction theo thời gian.",
        "Mọi bản ghi đều được giới hạn trong bộ nhớ trình duyệt.",
      ],
      disclaimer:
        "Mô hình streaming log giáo dục cô lập tính thứ tự theo partition, kích thước consumer-group và consumer lag.",
    },
    keyTakeaways: [
      "Đảm bảo thứ tự nghiêm ngặt CHỈ có hiệu lực theo từng partition—hãy chọn partition key khớp với nhu cầu nhất quán.",
      "Độ song song của Consumer Group bị chặn ở mức `1 active consumer mỗi partition` (`N <= P`).",
      "Giám sát consumer lag `HighWatermark - CommittedOffset` theo từng partition để phát hiện sớm hot key hoặc trình xử lý bị kẹt.",
    ],
    references: {
      "ref-kafka-concepts": {
        title: "Apache Kafka Documentation: Introduction, Topics, Logs & Consumer Groups",
        note: "Đặc tả chính thức về partition, offset, đảm bảo thứ tự theo từng partition và phân bổ consumer group.",
      },
      "ref-kafka-consumers": {
        title: "Apache Kafka Documentation: Consumer Groups & Offset Management",
        note: "Giải thích ngữ nghĩa rebalance, hành vi lag và giới hạn một consumer cho mỗi partition.",
      },
    },
  },

  // =========================================================================
  // 94. Multi-region Architecture
  // =========================================================================
  "t12-94-multi-region-architecture": {
    title: "Kiến trúc Multi-region",
    subtitle:
      "Định tuyến địa lý, độ trễ nhân bản Active-Passive vs. Active-Active, xung đột ghi và failover khu vực",
    summary:
      "Thiết kế các hệ thống trải rộng khắp các châu lục: định tuyến bên đọc tới các replica cục bộ (~16 ms so với ~135 ms xuyên đại dương), so sánh chuyển tiếp ghi của Active-Passive với xung đột ghi-ghi của Active-Active, và thực thi failover khu vực chính.",
    learningObjectives: [
      "Giải thích cách định tuyến Geo-DNS/Anycast cắt giảm mạnh độ trễ đuôi của lượt đọc bằng cách phục vụ từ các replica khu vực gần kề—và cách độ trễ nhân bản bất đồng bộ gây ra dị thường đọc cũ (stale read).",
      "Đối chiếu Active-Passive (một primary duy nhất, không có xung đột ghi, lượt ghi từ xa chậm hơn) với Active-Active (ghi cục bộ nhanh ở mọi nơi, rủi ro xung đột ghi-ghi).",
      "Phân tích động lực failover khu vực khi vùng chính gặp sự cố, bao gồm mất mát commit bất đồng bộ chưa kịp nhân bản so với độ trễ ghi quorum đồng bộ.",
    ],
    theorySections: {
      "multi-region-geo-consistency": {
        heading: "Giới hạn tốc độ ánh sáng, Geo-Routing & Độ trễ nhân bản",
        summary:
          "Tốc độ ánh sáng trong cáp quang khóa chặt RTT liên lục địa ở mức 60–200 ms; bạn không thể vượt qua vật lý—bạn phải chọn giữa độ trễ đồng bộ xuyên vùng hoặc tính nhất quán cuối cùng bất đồng bộ.",
        body: "Ngay cả trong chân không, một tín hiệu đã mất ~45 ms một chiều qua đại dương, và cáp quang ngầm dưới biển thực tế cộng thêm ~100–200 ms khứ hồi giữa US-East, EU-West và Singapore. **Định tuyến địa lý** (Geo-DNS hoặc Anycast) giữ cho lượt đọc của người dùng nhanh (~16 ms) bằng cách chạm vào hạ tầng khu vực cục bộ. Tuy nhiên, định lý **PACELC** nhắc chúng ta: ngay cả khi mạng không bị phân mảnh (`E`), hệ thống vẫn phải đánh đổi giữa **Độ trễ (`L`) và Tính nhất quán (`C`)**. Trong **Nhân bản bất đồng bộ (Asynchronous Replication)**, Primary commit cục bộ mà không chờ các khu vực ở xa—lượt đọc ở EU-West trả về tức thì, nhưng có thể thấy dữ liệu hơi **cũ (stale)** trong cửa sổ trễ nhân bản ~120 ms (và phá vỡ read-your-own-writes trừ khi phiên được ghim về Primary).",
        keyPoints: [
          "Đồng thuận đồng bộ xuyên vùng (`Spanner`/`CockroachDB`) loại bỏ dữ liệu đọc cũ hoặc mất lệnh ghi đã commit nhưng phải trả giá bằng WAN RTT xuyên vùng trên mỗi lượt ghi.",
          "Các replica khu vực bất đồng bộ mang lại lượt đọc + ghi cục bộ nhanh, nhưng hy sinh read-your-own-writes xuyên vùng và làm mất vài mili-giây ghi cuối cùng khi Primary sập đột ngột.",
          "Không bao giờ giấu các phụ thuộc database xuyên vùng bên trong các vòng lặp RPC đồng bộ N+1 rườm rà.",
        ],
      },
      "multi-region-active-passive-vs-active": {
        heading: "Active-Passive vs. Active-Active & Rủi ro Failover khu vực",
        summary:
          "Active-Passive tránh được xung đột ghi-ghi với cái giá là khâu điều phối failover; Active-Active ghi cục bộ ở mọi nơi với cái giá là phải giải quyết xung đột.",
        body: "Trong **Active-Passive**, một khu vực (`US-East`) nắm giữ mọi lượt ghi (`RW`) trong khi các khu vực dự phòng (`EU-West`, `AP-SE`) phục vụ các read replica cục bộ (`RO`). Lượt ghi từ châu Âu được chuyển tiếp qua Đại Tây Dương (~135 ms) tới `US-East`, đảm bảo thứ tự đơn-leader chặt chẽ. Nếu `US-East` hỏng hoàn toàn, người vận hành hoặc bộ kiểm tra sức khỏe tự động kích hoạt **Regional Failover**, thăng cấp `EU-West` lên làm Primary (đồng thời kiểm tra khoảng trống WAL chưa nhân bản hoặc rào chắn split-brain). Trong **Active-Active**, người dùng ở *mọi* khu vực đều ghi cục bộ trong ~18 ms—nhưng các chỉnh sửa đồng thời vào cùng một bản ghi tại `US-East` và `EU-West` trong khoảng trễ nhân bản sẽ tạo ra **Xung đột Ghi-Ghi (Write-Write Conflicts)** đòi hỏi CRDT, timestamp LWW (cực kỳ nguy hiểm khi lệch đồng hồ!), hoặc phân vùng miền không xung đột (gắn cố định shard của từng người dùng EU ngay tại EU!).",
        keyPoints: [
          "Multi-Region phân vùng theo vùng gốc (Home-Region Sharding) là điểm cân bằng vàng: lượt ghi của user EU về EU, lượt ghi của user US về US, triệt tiêu gọn gàng xung đột active-active.",
          "Các kịch bản failover ít khi chạy diễn tập rất hay hỏng trong production do DNS TTL cũ, quyền của bản dự phòng hết hạn hoặc split-brain hai primary cùng lúc.",
          "Nếu cả một khu vực sập tối om, việc dồn 100% lưu lượng sang khu vực khác đòi hỏi dự phòng sẵn dư địa tài nguyên để failover không đánh sập dây chuyền khu vực đang khỏe mạnh.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "So sánh chuyển tiếp ghi Active-Passive vs. Geo-Read cục bộ",
        "Quan sát Write-Write Conflict đồng thời trên Active-Active",
        "Đồng bộ nhân bản bất đồng bộ giữa các khu vực",
        "Tiêm sự cố sập Primary & thực thi Regional Failover",
      ],
      challengeTargetSummary:
        "Quan sát một Write-Write Conflict trên Active-Active VÀ thực thi thành công một Regional Failover ở chế độ Active-Passive trong lúc Primary bị sập.",
    },
    guidedSteps: {
      "mr-step-1": {
        title: "Quan sát độ trễ nhân bản bất đồng bộ trên Geo-Read cục bộ",
        instruction:
          "Giữ ở chế độ `Active-Passive`, nhấn `Write` trên `US-East (IAD)`, rồi nhấn ngay `Geo-Read` trên `EU-West (FRA)` trước khi đồng bộ.",
        recommendedAction:
          "Write trên US-East, sau đó Geo-Read ngay trên EU-West.",
        observationPrompt:
          "`EU-West` phản hồi nhanh trong 16 ms—nhưng lại trả về `v1 STALE` so với `US-East v2` cho tới khi `Sync Async Replication` đuổi kịp.",
      },
      "mr-step-2": {
        title: "Kích hoạt Write-Write Conflict đồng thời trong Active-Active",
        instruction:
          "Chuyển topology sang `Active-Active`, nhấn `Write` trên `US-East`, rồi nhấn ngay `Write` trên `EU-West` mà chưa đồng bộ.",
        recommendedAction:
          "Chuyển sang Active-Active, rồi Write US-East + Write EU-West.",
        observationPrompt:
          "Cả hai khu vực đều commit cục bộ trong 18 ms (`v4`), gây ra một **Write-Write Conflict** bất đồng bộ xuyên lục địa!",
      },
      "mr-step-3": {
        title: "Sống sót qua sự cố sập Primary bằng Active-Passive Failover",
        instruction:
          "Chuyển lại về `Active-Passive`, nhấn `Toggle Primary Outage`, rồi nhấn `Promote Failover` trên `EU-West (FRA)`.",
        recommendedAction:
          "Chọn Active-Passive -> Toggle Primary Outage -> Promote Failover trên EU-West.",
        observationPrompt:
          "Các lượt ghi thất bại an toàn cho tới khi `EU-West` được thăng cấp lên Primary (`RW`), khôi phục khả năng ghi toàn cầu.",
      },
    },
    experiments: {
      "mr-exp-geo-fallback": {
        title: "Tự động Failover lượt đọc khi khu vực cục bộ sập",
        hypothesis:
          "Trong khi `US-East` đang sập (`OUTAGE`), nhấn `Geo-Read` trên `US-East` sẽ tự động failover sang `EU-West` khỏe mạnh (~115 ms).",
        controlsToAdjust: [
          "Đảm bảo US-East đang OUTAGE",
          "Nhấn Geo-Read trên US-East",
        ],
        expectedObservation:
          "Các kiểm tra sức khỏe tự động chuyển hướng người đọc tại US một cách trong suốt sang cụm ngang hàng khỏe mạnh gần nhất.",
        takeaway:
          "Kiểm tra sức khỏe Geo-DNS giúp bảo toàn tính sẵn sàng cho thao tác đọc khi khu vực gặp gián đoạn.",
      },
      "mr-exp-sync-convergence": {
        title: "Hội tụ bất đồng bộ sau cửa sổ trễ",
        hypothesis:
          "Nhấn `Sync Async Replication` sẽ đưa mọi khu vực khỏe mạnh hội tụ về cùng phiên bản `latestVersion`, xóa sạch cờ đọc cũ.",
        controlsToAdjust: [
          "Ghi vào Primary",
          "Quan sát lượt đọc STALE trên replica",
          "Nhấn Sync Async Replication",
          "Geo-Read lại",
        ],
        expectedObservation:
          "Replica chuyển trạng thái mượt mà từ `vN-1 STALE` sang `vN FRESH`.",
        takeaway:
          "Các replica bất đồng bộ cuối cùng sẽ hội tụ ngay khi luồng nhân bản WAL đuổi kịp.",
      },
    },
    failureScenarios: {
      "mr-fail-lww-clock-skew": {
        title: "Hỏng dữ liệu âm thầm do giải quyết xung đột Active-Active bằng LWW",
        trigger:
          "Hai khu vực cùng tiếp nhận cập nhật số dư Active-Active đồng thời và giải quyết xung đột bằng Last-Write-Wins theo đồng hồ tường (`updated_at`).",
        impact:
          "Lệch đồng hồ máy chủ (lệch NTP +500 ms) âm thầm cho phép một lệnh ghi cũ ghi đè vĩnh viễn lên một lệnh rút tiền/chỉnh sửa mới hơn.",
        mitigation:
          "Ưu tiên phân vùng Home-Region (`tenant/user -> homeRegion`), dùng CRDT cho các tập hợp/bộ đếm gộp được, hoặc quorum TrueTime/Raft cho sổ cái tiền tệ nghiêm ngặt.",
      },
      "mr-fail-split-brain-promotion": {
        title: "Split-Brain hai Primary khi Failover vội vã",
        trigger:
          "Chập chờn mạng làm ngắt kết nối bản dự phòng EU khỏi primary US; failover tự động thăng cấp EU trước khi cô lập (fence) primary US cũ.",
        impact:
          "Cả US và EU cùng nhận các lượt ghi phân kỳ với tư cách primary song song; việc hòa giải các trang B-tree đã rẽ nhánh sau đó đòi hỏi phẫu thuật thủ công đầy đau đớn.",
        mitigation:
          "Cô lập primary cũ (thu hồi hợp đồng thuê ghi / quorum witness / rút route ở gateway) trước khi thăng cấp bản dự phòng.",
      },
    },
    challenge: {
      title: "Chứng minh đánh đổi xung đột Active-Active & Thực thi Regional Failover",
      prompt:
        "Kích hoạt một Write-Write Conflict ở chế độ `Active-Active`, sau đó chuyển sang `Active-Passive`, mô phỏng Primary Outage và thăng cấp `EU-West` (hoặc `AP-SE`) lên làm Primary.",
      hints: [
        "1) Chuyển sang `Active-Active` và nhấn `Write` trên hai khu vực khác nhau liên tiếp nhau mà không đồng bộ.",
        "2) Chuyển sang `Active-Passive`, nhấn `Toggle Primary Outage` và nhấn `Promote Failover` trên một replica khỏe mạnh.",
      ],
      successMessage:
        "Đã xác minh các đánh đổi multi-region! Bạn đã quan sát cả xung đột active-active lẫn quy trình regional failover có kiểm soát trong active-passive.",
    },
    nodeExplanations: {
      "region-primary": {
        label: "Vùng Ghi chính (Primary)",
        role: "Tuần tự hóa các lượt ghi có thẩm quyền và stream các bản cập nhật WAL sang các khu vực ở xa.",
        healthyBehavior:
          "Đảm bảo lịch sử đơn-leader không xung đột trong khi đẩy các bản cập nhật bất đồng bộ ra ngoài.",
        failureMode:
          "Sự cố sập đột ngột để lại các giao dịch chưa kịp nhân bản bất đồng bộ nếu phải chạy failover mà không thể chờ.",
        tuningTip:
          "Ghim ngắn hạn phiên người dùng về Primary ngay sau một thao tác ghi để giữ tính chất read-your-own-writes.",
      },
      "region-replica": {
        label: "Bản dự phòng khu vực / Co-Primary",
        role: "Phục vụ các lượt đọc địa lý độ trễ thấp tại chỗ và sẵn sàng được thăng cấp khi failover thảm họa.",
        healthyBehavior:
          "Hấp thụ các đợt tăng vọt lượt đọc theo khu vực trong ~16 ms xuyên khắp các châu lục.",
        failureMode:
          "Độ trễ bất đồng bộ tạm thời gây đọc cũ; ghi Active-Active có nguy cơ tạo xung đột phân kỳ.",
        tuningTip:
          "Cấp phát sẵn năng lực tính toán dự phòng ở các vùng standby (hoặc diễn tập mở rộng trong GameDay) để failover chịu được toàn bộ tải.",
      },
    },
    quiz: {
      "mr-q1": {
        conceptTag: "speed-of-light-pacelc",
        question:
          "Vì sao một database Active-Passive không bao giờ có thể đồng thời đạt được lệnh ghi xuyên lục địa 10 ms VÀ tính nhất quán đọc đồng bộ toàn cầu không độ trễ?",
        options: {
          a: {
            text: "Tốc độ ánh sáng truyền qua WAN giữa các châu lục (~80–200 ms RTT) ép buộc phải đánh đổi giữa độ trễ commit xuyên vùng và tính nhất quán cuối cùng (PACELC).",
          },
          b: {
            text: "Các cổng TCP cấm lưu lượng quốc tế vượt quá 1 Gbps.",
            whyWrong:
              "Băng thông không phải rào cản nền tảng; RTT do tốc độ ánh sáng lan truyền mới là giới hạn.",
          },
          c: {
            text: "Bộ tuần tự hóa JSON chạy chậm hơn 100 lần ở châu Âu.",
            whyWrong:
              "Tính toán serialization tốn vài micro-giây, trong khi RTT cáp quang xuyên biển tốn hàng chục mili-giây.",
          },
          d: {
            text: "Bản ghi DNS hết hạn mỗi 10 ms.",
            whyWrong: "DNS TTL không phải nguyên nhân vật lý của độ trễ nhân bản.",
          },
        },
        explanation:
          "Khoảng cách cáp quang vật lý đặt ra một cận dưới cứng cho độ trễ đồng thuận khứ hồi xuyên vùng.",
      },
      "mr-q2": {
        conceptTag: "active-active-conflict",
        question:
          "Rủi ro nền tảng nào nảy sinh khi hai khu vực trong mô hình Active-Active bất đồng bộ cùng tiếp nhận các lượt ghi đồng thời vào đúng cùng một key?",
        options: {
          a: {
            text: "Xung đột ghi-ghi xảy ra trong cửa sổ trễ nhân bản, có nguy cơ làm mất bản cập nhật dưới cơ chế Last-Write-Wins ngây thơ hoặc đòi hỏi CRDT/giải quyết xung đột.",
          },
          b: {
            text: "Tất cả read replica tự động tắt.",
            whyWrong:
              "Lượt đọc vẫn diễn ra cục bộ; bài toán khó là hòa giải các lượt ghi đồng thời.",
          },
          c: {
            text: "HTTP POST ngừng hỗ trợ JSON body.",
            whyWrong: "Định dạng mã hóa truyền tải không bị ảnh hưởng.",
          },
          d: {
            text: "Khóa chính của database biến thành số thực dấu phẩy động.",
            whyWrong: "Kiểu dữ liệu của schema vẫn giữ nguyên.",
          },
        },
        explanation:
          "Ghi đa primary tối đa hóa tính sẵn sàng và tốc độ ghi cục bộ nhưng phải đánh đổi bằng độ phức tạp phát hiện/gộp xung đột tường minh.",
      },
      "mr-q3": {
        conceptTag: "home-region-sharding",
        question:
          "Nhiều ứng dụng SaaS toàn cầu giữ cả lượt đọc LẪN lượt ghi cục bộ độ trễ thấp mà không dính xung đột ghi-ghi Active-Active bằng cách nào?",
        options: {
          a: {
            text: "Home-Region Partitioning (Geo-Sharding): gắn mỗi khách hàng/workspace vào một khu vực chính gần họ và định tuyến request về đúng shard gốc của họ.",
          },
          b: {
            text: "Tắt hoàn toàn độ bền của database.",
            whyWrong: "Độ bền vẫn bắt buộc phải có tại mỗi vùng gốc.",
          },
          c: {
            text: "Đặt tất cả người dùng toàn thế giới tại US-East và không dùng replica nào.",
            whyWrong:
              "Điều này khiến các châu lục ở xa phải chịu khứ hồi chậm 150–250 ms.",
          },
          d: {
            text: "Sử dụng `robots.txt` xuyên các khu vực.",
            whyWrong: "`robots.txt` dành cho web crawler, không phải database.",
          },
        },
        explanation:
          "Đặt vùng gốc theo người dùng cũng giúp đơn giản hóa gọn gàng việc tuân thủ quy định lưu trú dữ liệu như GDPR.",
      },
      "mr-q4": {
        conceptTag: "stale-replica-read",
        question:
          "Một người dùng cập nhật ảnh đại diện ở Tokyo (được chuyển tiếp về Primary tại US-East), tải lại trang ngay lập tức và đọc thấy ảnh đại diện cũ từ replica tại Tokyo. Tại sao?",
        options: {
          a: {
            text: "Độ trễ nhân bản bất đồng bộ khiến replica cục bộ ở Tokyo tạm thời đi sau Primary (phá vỡ tính nhất quán Read-Your-Own-Writes).",
          },
          b: {
            text: "CPU ở Tokyo đã đảo ngược các pixel RGB.",
            whyWrong:
              "Đây là độ trễ phiên bản cũ (stale), không phải lỗi hỏng ảnh.",
          },
          c: {
            text: "HTTPS cắt bỏ POST body khi đi quốc tế.",
            whyWrong:
              "Lệnh ghi đã thành công trên Primary; lệnh đọc đã chạm vào một replica chưa kịp hội tụ.",
          },
          d: {
            text: "Active-Passive cấm các lượt đọc cục bộ.",
            whyWrong:
              "Active-Passive khuyến khích đọc replica cục bộ, đó là lý do cơ chế ghim read-your-own-writes rất quan trọng.",
          },
        },
        explanation:
          "Khắc phục lỗi UX này bằng cách định tuyến ngắn hạn người vừa ghi (`last_write_ts` cookie hoặc mốc LSN) về Primary.",
      },
      "mr-q5": {
        conceptTag: "failover-risk",
        question:
          "Vì sao các đội ngũ kỹ thuật nên thường xuyên chạy diễn tập Multi-Region Failover GameDay tự động thay vì tin tưởng các tài liệu hướng dẫn sự cố chưa từng kiểm chứng?",
        options: {
          a: {
            text: "Các quy trình failover chưa kiểm chứng thường xuyên gãy khi gặp sự cố thật do lỗ hổng quyền IAM liên vùng, DNS TTL cũ, standby lạnh bị quá tải hoặc rủi ro split-brain.",
          },
          b: {
            text: "GameDay làm giảm độ trễ tốc độ ánh sáng trong cáp quang xuống 0 ms.",
            whyWrong:
              "Tốc độ ánh sáng là cố định; GameDay kiểm chứng mức độ sẵn sàng vận hành.",
          },
          c: {
            text: "Các buổi diễn tập failover xóa sạch log production.",
            whyWrong:
              "Diễn tập xác minh khả năng phục hồi mà không phá hủy dữ liệu.",
          },
          d: {
            text: "DNS phân giải không cần TTL trong lúc diễn tập.",
            whyWrong:
              "Diễn tập giúp phơi bày liệu độ trễ lan truyền DNS TTL thực tế có làm chậm RTO hay không.",
          },
        },
        explanation:
          "Nếu failover không được thực hành liên tục (ví dụ Netflix Chaos Kong), bạn không thể biết chắc liệu hệ thống dự phòng có trụ nổi tải production hay không.",
      },
    },
    realWorldUseCases: [
      {
        system: "Các nền tảng thiên về đọc toàn cầu (Shopify / Netflix / GitHub)",
        scenario:
          "Phục vụ lượt đọc định tuyến địa lý từ các cache và read replica khu vực tại chỗ trong khi điều phối lượt ghi về primary và điều hành failover khu vực.",
        whyItFits:
          "Mang lại trải nghiệm đọc dưới 20ms toàn cầu cùng tính đúng đắn đơn-leader có thể dự đoán cho các thao tác ghi.",
      },
      {
        system: "SQL phân tán toàn cầu (CockroachDB / Cloud Spanner)",
        scenario:
          "Phân vùng các dải dữ liệu qua các nhóm đồng thuận Raft với độ bền nhân bản quorum xuyên các zone/region.",
        whyItFits:
          "Cung cấp các lượt ghi multi-region khả tuyến tính mà không cần giải quyết xung đột active-active chắp vá khi tính đúng đắn quan trọng hơn 100 ms WAN commit RTT.",
      },
    ],
    tradeOffs: {
      pros: [
        "Sống sót qua sự cố mất toàn bộ một cloud region và cắt giảm mạnh độ trễ đọc địa lý cho người dùng khắp các châu lục.",
        "Hỗ trợ các quy định lưu trú dữ liệu khi được phân vùng sạch sẽ theo home region.",
      ],
      cons: [
        "Chi phí truyền dữ liệu ra ngoài (egress) xuyên vùng, chi phí hạ tầng tăng gấp đôi/ba và kỹ thuật xử lý failover/split-brain phức tạp.",
        "Các topology bất đồng bộ đưa vào hiện tượng đọc cũ hoặc xung đột ghi active-active; các topology đồng bộ cộng thêm độ trễ ghi xuyên đại dương.",
      ],
      useWhen:
        "Tập người dùng toàn cầu cần độ trễ thấp, SLA sẵn sàng theo khu vực nghiêm ngặt (`>= 99.99%`) hoặc yêu cầu lưu trú dữ liệu pháp lý.",
      avoidWhen:
        "Sản phẩm giai đoạn đầu phục vụ tốt một khu vực bên trong mô hình triển khai Multi-AZ một khu vực (hãy bắt đầu với Multi-AZ trước khi lên Multi-Region!).",
    },
    commonMisconceptions: [
      {
        misconception:
          "Bật Active-Active tự động giải quyết tính sẵn sàng mà không tốn thêm độ phức tạp nào cho ứng dụng.",
        reality:
          "Nhân bản đa-master bất đồng bộ buộc ứng dụng và mô hình dữ liệu của bạn phải xử lý xung đột ghi đồng thời, lệch đồng hồ và xử lý trùng lặp.",
      },
      {
        misconception:
          "Multi-AZ (nhiều Availability Zone trong 1 region) và Multi-Region là giống nhau.",
        reality:
          "Multi-AZ phòng ngừa sự cố mất điện/rack của một trung tâm dữ liệu đơn lẻ ở khoảng cách cáp quang ~1–2 ms; Multi-Region sống sót qua sự cố control-plane hoặc thảm họa địa lý toàn vùng ở khoảng cách WAN ~80–200 ms.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa 3 cloud region rời rạc (`us-east`, `eu-west`, `ap-southeast`) với phiên bản số nguyên vô hướng đơn và thao tác đồng bộ nhân bản bất đồng bộ thủ công.",
        "Giả định Geo-DNS chuyển hướng lượt đọc tức thì khi có cờ báo sập region.",
      ],
      limitations: [
        "Không mô phỏng dàn CRDT, dấu thời gian TrueTime/HLC, độ trễ do cache DNS TTL một phần hay chia tách quorum giữa Multi-AZ và Multi-Region.",
        "Toàn bộ trạng thái đều là mô phỏng tất định trong bộ nhớ.",
      ],
      disclaimer:
        "Trình mô phỏng topology multi-region mang tính giáo dục nhấn mạnh vào độ trễ nhân bản, xung đột và failover.",
    },
    keyTakeaways: [
      "Vật lý ấn định RTT xuyên đại dương (~80–200 ms); hãy chọn giữa độ trễ commit đồng bộ hoặc tính nhất quán cuối cùng/xung đột bất đồng bộ.",
      "Active-Passive triệt tiêu xung đột ghi đa-primary; Active-Active đòi hỏi cơ chế giải quyết xung đột hoặc sharding theo Home-Region.",
      "Luôn cô lập (fence) primary cũ và diễn tập failover khu vực dưới mức lưu lượng thực tế.",
    ],
    references: {
      "ref-gcp-multi-region": {
        title: "Google Cloud Architecture Framework: Multi-Region Reliability Design",
        note: "Giải thích các đánh đổi giữa tính sẵn sàng và độ trễ multi-region, failover và các lựa chọn nhất quán.",
      },
      "ref-aws-multi-region": {
        title: "AWS Multi-Region Fundamentals Whitepaper",
        note: "So sánh Active-Passive, Active-Active, các mẫu nhân bản và DNS failover.",
      },
    },
  },

  // =========================================================================
  // 95. Disaster Recovery, RPO and RTO
  // =========================================================================
  "t12-95-disaster-recovery-rpo-and-rto": {
    title: "Khôi phục thảm họa, RPO và RTO",
    subtitle:
      "Đo lường RPO (mức mất dữ liệu chấp nhận theo thời gian) vs. RTO (thời gian gián đoạn để khôi phục) qua các tầng DR và ngân sách",
    summary:
      "Chuyển hóa các mục tiêu duy trì hoạt động kinh doanh (business continuity) thành kiến trúc kỹ thuật: so sánh Backup & Restore, Pilot Light, Warm Standby và Active-Active qua RPO (mất dữ liệu tính bằng phút), RTO (thời lượng gián đoạn) và hệ số nhân chi phí hạ tầng.",
    learningObjectives: [
      "Định nghĩa RPO chính xác là mức mất dữ liệu tối đa chấp nhận được tính bằng **thời gian** (trạng thái khôi phục có thể cũ tới đâu), KHÔNG phải tính bằng byte/hàng hay thời gian ngừng hệ thống.",
      "Định nghĩa RTO chính xác là **thời gian** mục tiêu trôi qua để khôi phục hoạt động dịch vụ trực tiếp sau thảm họa.",
      "Đánh giá sự đánh đổi giữa chi phí và khả năng chống chịu qua 4 kiến trúc DR kinh điển (Backup & Restore, Pilot Light, Warm Standby, Multi-Site Active-Active).",
    ],
    theorySections: {
      "dr-rpo-vs-rto": {
        heading: "RPO (Mất dữ liệu theo thời gian) vs. RTO (Gián đoạn theo thời gian)",
        summary:
          "RPO nhìn **ngược về quá khứ** tính từ thời điểm sập ('chúng ta có thể mất tối đa bao nhiêu phút giao dịch?'); RTO nhìn **về phía trước** ('mất bao nhiêu phút cho tới khi khách hàng dùng lại được?').",
        body: "Hãy tưởng tượng một sự cố sập toàn bộ vùng chính xảy ra lúc `14:00 UTC`. **RPO (Recovery Point Objective)** hỏi: *Database được khôi phục được phép trễ bao xa về quá khứ?* Nếu backup chạy mỗi giờ vào phút `:00`, việc khôi phục từ bản snapshot lúc `13:00` để lại **60 phút giao dịch bị mất** (`RPO = 60 min`, luôn đo bằng **thời gian**). Bổ sung lưu trữ WAL liên tục/point-in-time sẽ rút RPO xuống còn vài giây hoặc ~5 phút. **RTO (Recovery Time Objective)** hỏi: *Dịch vụ có thể gián đoạn tối đa bao lâu trong khi ta khôi phục database, khởi động hạ tầng tính toán và cập nhật DNS?* Khôi phục một snapshot 5 TB + dựng VPC có thể mất `4 giờ` (`RTO = 240 min`), trong khi một Warm Standby chạy sẵn khôi phục chỉ trong `~10 min`.",
        keyPoints: [
          "RPO = Ngưỡng chịu đựng mất dữ liệu đo bằng THỜI GIAN (giây/phút/giờ tính từ checkpoint nhân bản/sao lưu bền vững gần nhất).",
          "RTO = Ngưỡng chịu đựng thời gian khôi phục dịch vụ đo bằng THỜI GIAN (phát hiện + khôi phục hạ tầng + xác minh + chuyển mạch DNS).",
          "RPO bằng 0 + RTO bằng 0 tiêu tốn khoảng ~10x chi phí hạ tầng và đòi hỏi đồng thuận/active-active đa vùng—quá mức cần thiết cho các dashboard quản trị nội bộ!",
        ],
      },
      "dr-four-tiers": {
        heading: "Lựa chọn giữa 4 kiến trúc DR kinh điển",
        summary:
          "Gắn từng tầng microservice với tác động kinh doanh thực tế của nó thay vì mua mù quáng mô hình Active-Active đắt gấp 10 lần ở mọi nơi.",
        body: "Kiến trúc đám mây phân loại Disaster Recovery thành bốn tầng tăng dần từ rẻ/chậm nhất tới nhanh/đắt nhất: (1) **Backup & Restore** (chi phí `1x`, RPO ~giờ, RTO ~giờ): các snapshot lạnh xuyên vùng & template Infrastructure-as-Code được dựng lại khi có thảm họa. (2) **Pilot Light** (`~2.5x`, RPO ~5m, RTO ~45m): các database có trạng thái nhân bản liên tục xuyên vùng trong khi các app server vẫn tắt cho tới khi kích hoạt. (3) **Warm Standby** (`~5x`, RPO ~1m, RTO ~10m): bản sao thu nhỏ đang chạy trực tiếp của toàn bộ ứng dụng luôn hoạt động và mở rộng nhanh khi failover. (4) **Multi-Site Active-Active** (`~10x`, RPO ~0, RTO <1m): tất cả các khu vực cùng phục vụ tải production trực tiếp theo thời gian đồng bộ/gần đồng bộ.",
        keyPoints: [
          "Snapshot chỉ lưu trong *cùng* một cloud region hoặc cùng tài khoản gốc IAM sẽ thất bại trước thảm họa cấp khu vực hoặc ransomware—hãy dùng bản sao lưu **bất biến** (Object Lock / WORM) xuyên vùng.",
          "Một bản backup chưa từng kiểm thử KHÔNG phải là backup—những file lưu trữ `pg_dump` bị hỏng chỉ được phát hiện giữa sự cố sẽ đẩy RTO thực tế lên vô cực.",
          "Tự động hóa quy trình failover bằng Terraform/IaC để con người không phải cuống cuồng bấm tay trên giao diện AWS lúc 03:00 sáng.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Chọn các mục tiêu SLA RPO/RTO của doanh nghiệp",
        "Chạy diễn tập thảm họa trên Backup & Restore (quan sát vi phạm SLA)",
        "So sánh hệ số chi phí Pilot Light vs. Warm Standby",
        "Xác minh lượt diễn tập đạt cả RPO & RTO",
      ],
      challengeTargetSummary:
        "Chạy một Disaster Drill làm lộ vi phạm SLA (ví dụ Backup & Restore trước RPO<=5m), sau đó nâng cấp lên tầng đáp ứng trọn vẹn cả mục tiêu RPO lẫn RTO.",
    },
    guidedSteps: {
      "dr-step-1": {
        title: "Kiểm thử Backup & Restore trước mục tiêu Standard SaaS",
        instruction:
          "Giữ mục chọn `Standard SaaS (RPO<=5m, RTO<=15m)` và nhấn `Simulate Region Disaster Drill` trên `Backup & Restore`.",
        recommendedAction:
          "Nhấn `Simulate Region Disaster Drill` khi `Backup & Restore` đang bật.",
        observationPrompt:
          "RPO quan sát được = `60 min` (mất 1 giờ giao dịch) và RTO = `240 min` (4 giờ gián đoạn)—cả hai đều vi phạm mục tiêu SLO của Standard SaaS!",
      },
      "dr-step-2": {
        title: "So sánh Pilot Light và Warm Standby",
        instruction:
          "Nhấn `Pilot Light` (`RPO=5m, RTO=45m, 2.5x Cost`), chú ý RPO đạt nhưng RTO vẫn vi phạm `<=15m`, rồi chọn `Warm Standby` và chạy lại diễn tập.",
        recommendedAction:
          "Chọn `Warm Standby` và nhấn `Simulate Region Disaster Drill`.",
        observationPrompt:
          "`Warm Standby` đạt RPO=`1m` và RTO=`10m` trong ngưỡng ngân sách ở mức chi phí `5x` (tiết kiệm một nửa chi phí so với `10x Active-Active`).",
      },
    },
    experiments: {
      "dr-exp-fintech-zero-loss": {
        title: "Yêu cầu gần như không mất dữ liệu của FinTech nghiêm ngặt",
        hypothesis:
          "Chọn `Strict FinTech (RPO<=1m, RTO<=10m)` sẽ loại trừ Backup & Restore và Pilot Light (`RTO=45m`), buộc phải chọn Warm Standby (`5x`) hoặc Active-Active (`10x`).",
        controlsToAdjust: [
          "Chọn preset Strict FinTech",
          "So sánh Pilot Light vs Warm Standby vs Active-Active",
        ],
        expectedObservation:
          "Chỉ những tầng có năng lực tính toán làm ấm sẵn trực tiếp + nhân bản WAL liên tục mới chạm được RTO `<10 min`.",
        takeaway:
          "Thời gian khởi động máy chủ + khôi phục snapshot lạnh khiến RTO dưới 15 phút là bất khả thi nếu thiếu năng lực dự phòng cấp phát sẵn.",
      },
      "dr-exp-archive-cost-save": {
        title: "Định cỡ hợp lý cho các ứng dụng Batch không trọng yếu",
        hypothesis:
          "Chuyển sang `Archive App (RPO<=60m, RTO<=240m)` cho phép `Backup & Restore` (chi phí `1x`) vượt qua mọi mục tiêu mà không vung tay quá trán.",
        controlsToAdjust: [
          "Chọn preset Archive App",
          "Chọn Backup & Restore",
          "Simulate Drill",
        ],
        expectedObservation:
          "Tầng này thỏa mãn SLA gọn gàng ở mức ngân sách nền `1x`—tiết kiệm 80–90% so với Warm Standby / Active-Active.",
        takeaway:
          "Gắn chặt chi tiêu DR với chi phí gián đoạn thực tế của doanh nghiệp thay vì thiết kế quá mức cho mọi dịch vụ.",
      },
    },
    failureScenarios: {
      "dr-fail-ransomware-backups": {
        title: "Lộ thông tin xác thực cùng tài khoản làm xóa sạch cả Backup lẫn Primary",
        trigger:
          "Các bản backup nằm trong một S3 bucket có quyền ghi ngay trong cùng tài khoản AWS/GCP chính với các IAM key admin dùng chung.",
        impact:
          "Kẻ tấn công hoặc script dọn dẹp lỗi xóa đồng thời cả DB đang chạy lẫn các bản backup—RPO thực tế biến thành mất mát vĩnh viễn vô hạn.",
        mitigation:
          "Nhân bản backup sang một tài khoản DR cô lập được bảo vệ bằng Object Lock (tính bất biến WORM) và quản trị MFA/break-glass.",
      },
      "dr-fail-untested-restore": {
        title: "Khôi phục Snapshot lạnh bị hỏng hoặc đụng trần Quota DNS/Dung lượng",
        trigger:
          "Đội ngũ chụp snapshot hàng đêm suốt 2 năm mà chưa từng chạy một buổi diễn tập khôi phục sang khu vực DR.",
        impact:
          "Giữa lúc sự cố, khu vực DR chạm trần quota vCPU, thiếu key mã hóa KMS và gãy migration schema—đẩy RTO từ 1 giờ lên thành 18 giờ.",
        mitigation:
          "Chạy kiểm chứng khôi phục tự động hàng quý + diễn tập failover định kỳ để đo RTO thực tế.",
      },
    },
    challenge: {
      title: "Chứng minh lựa chọn tầng DR & Đạt mục tiêu RPO/RTO",
      prompt:
        "Quan sát một vi phạm SLA RPO/RTO trong một Disaster Drill, sau đó chuyển sang một tầng kiến trúc đáp ứng cả hai mục tiêu RPO và RTO của doanh nghiệp.",
      hints: [
        "1) Với `Standard SaaS (RPO<=5m, RTO<=15m)`, chạy diễn tập trên `Backup & Restore` (gây vi phạm SLA).",
        "2) Chọn `Warm Standby` (hoặc `Multi-Site Active-Active`) rồi nhấn `Simulate Region Disaster Drill` một lần nữa.",
      ],
      successMessage:
        "Đã xác minh lập kế hoạch DR! Bạn đã cân bằng được ngưỡng chịu đựng mất dữ liệu (RPO), thời gian gián đoạn khôi phục (RTO) và hệ số chi phí hạ tầng.",
    },
    nodeExplanations: {
      "rpo-checkpoint": {
        label: "Điểm kiểm tra khôi phục RPO (Tuổi dữ liệu)",
        role: "Quyết định tần suất các bản snapshot trạng thái bền vững hoặc luồng WAL liên tục rời khỏi khu vực chính.",
        healthyBehavior:
          "Đẩy WAL xuyên khu vực giúp thu hẹp thời lượng dữ liệu mất từ hàng giờ (snapshot) xuống còn vài giây/phút.",
        failureMode:
          "Chỉ dựa vào snapshot hàng đêm khiến doanh nghiệp phơi mình trước nguy cơ mất tới 24 giờ giao dịch không thể khôi phục.",
        tuningTip:
          "Lưu trữ các bản ghi WAL liên tục xuyên khu vực với thời hạn lưu giữ Object Lock bất biến.",
      },
      "rto-runbook": {
        label: "Pipeline khôi phục RTO",
        role: "Thực thi tăng quy mô hạ tầng, thăng cấp replica, chuyển mạch DNS và kiểm tra khói (smoke check) sau khi phát hiện thảm họa.",
        healthyBehavior:
          "Năng lực tính toán làm ấm sẵn + IaC tự động rút gọn thời gian khôi phục ổn định dưới giới hạn SLA.",
        failureMode:
          "Phê duyệt ticket thủ công, kéo container image chưa cache và thiếu quota khu vực làm vượt trần ngân sách RTO.",
        tuningTip:
          "Xác minh trước các service quota ở khu vực DR và tự động hóa chuyển hướng lưu lượng từ đầu đến cuối.",
      },
    },
    quiz: {
      "dr-q1": {
        conceptTag: "rpo-definition",
        question:
          "RPO (Recovery Point Objective) bằng **5 phút** theo đúng nghĩa đen là gì?",
        options: {
          a: {
            text: "Sau một thảm họa, doanh nghiệp có thể chấp nhận mất tối đa lượng giao dịch đã commit trong vòng 5 phút gần nhất tính ngược về quá khứ.",
          },
          b: {
            text: "Đội ngũ cam kết khởi động các server thay thế trong vòng 5 phút.",
            whyWrong:
              "Thời gian gián đoạn cho tới khi khôi phục dịch vụ là **RTO**, không phải RPO!",
          },
          c: {
            text: "Mỗi disk snapshot phải nhỏ hơn 5 MB.",
            whyWrong:
              "RPO luôn được đo bằng thời gian, không bao giờ bằng kích thước file.",
          },
          d: {
            text: "Mỗi request mất 5 mili-giây.",
            whyWrong: "Độ trễ không liên quan tới RPO thảm họa.",
          },
        },
        explanation:
          "Ghi nhớ mẹo gọn gàng: R**P**O = **P**ast data loss allowed (mất dữ liệu quá khứ tính theo thời gian); R**T**O = **T**ime until service returns (thời gian phục hồi dịch vụ).",
      },
      "dr-q2": {
        conceptTag: "rto-definition",
        question:
          "Chỉ số thời lượng gián đoạn nào đo lường khoảng thời gian trôi qua tối đa cho phép từ lúc thảm họa xảy ra tới khi dịch vụ sống trở lại?",
        options: {
          a: {
            text: "RTO (Recovery Time Objective).",
          },
          b: {
            text: "RPO (Recovery Point Objective).",
            whyWrong: "RPO đo lường mức mất dữ liệu chấp nhận được theo thời gian.",
          },
          c: {
            text: "TTL (Time To Live).",
            whyWrong: "TTL quản lý vòng đời độ tươi mới của DNS/cache.",
          },
          d: {
            text: "MTBF (Mean Time Between Failures).",
            whyWrong:
              "MTBF theo dõi khoảng thời gian trung bình giữa các lần hỏng, không phải hạn chót khôi phục.",
          },
        },
        explanation:
          "RTO theo dõi tổng thời lượng khôi phục: phát hiện + thăng cấp/khôi phục DB + dựng hạ tầng tính toán + chuyển mạch DNS.",
      },
      "dr-q3": {
        conceptTag: "pilot-light-vs-warm-standby",
        question:
          "**Pilot Light** khác biệt căn bản với **Warm Standby** ở điểm nào?",
        options: {
          a: {
            text: "Pilot Light giữ các database có trạng thái cốt lõi nhân bản liên tục trong khi tầng tính toán tắt/lạnh; Warm Standby giữ một cụm ứng dụng thu nhỏ chạy sống liên tục.",
          },
          b: {
            text: "Pilot Light tắt hoàn toàn sao lưu database.",
            whyWrong:
              "Nhân bản dữ liệu liên tục chính là đặc điểm nhận diện của Pilot Light.",
          },
          c: {
            text: "Warm Standby phục vụ đồng thời 100% lưu lượng ghi toàn cầu.",
            whyWrong:
              "Phục vụ tải production đa vùng đồng thời mô tả kiến trúc Active-Active.",
          },
          d: {
            text: "Pilot Light luôn đắt gấp 5 lần Active-Active.",
            whyWrong: "Pilot Light (~2.5x) rẻ hơn nhiều so với Active-Active (~10x).",
          },
        },
        explanation:
          "Giữ tầng tính toán thu nhỏ chạy sống trong Warm Standby cắt giảm RTO từ ~45m xuống ~10m ở mức chi phí tính toán gấp ~2 lần Pilot Light.",
      },
      "dr-q4": {
        conceptTag: "immutable-backups",
        question:
          "Vì sao các bản backup database quan trọng nên được nhân bản sang một tài khoản cloud riêng có Object Lock (tính bất biến WORM)?",
        options: {
          a: {
            text: "Để admin key bị lộ, lệnh tự động hóa xóa nhầm hoặc ransomware trong tài khoản chính không thể xóa sạch các bản backup cùng lúc với database đang chạy.",
          },
          b: {
            text: "Để giảm 90% kích thước tuần tự hóa hàng của PostgreSQL.",
            whyWrong:
              "Cách ly WORM bảo vệ tính toàn vẹn chống bị xóa, không phải thuật toán nén.",
          },
          c: {
            text: "Để bật ghi đa-master Active-Active.",
            whyWrong:
              "Backup là bản phục hồi lạnh, không phải write replica đang chạy.",
          },
          d: {
            text: "Vì S3 cấm lưu backup ở bất kỳ khu vực nào tại Mỹ.",
            whyWrong: "Mọi khu vực đều hỗ trợ S3 Object Lock.",
          },
        },
        explanation:
          "Cô lập phạm vi ảnh hưởng xuyên tài khoản + lưu giữ bất biến cứu doanh nghiệp khỏi thảm họa bị chiếm quyền tài khoản.",
      },
      "dr-q5": {
        conceptTag: "cost-tradeoff",
        question:
          "Một công cụ báo cáo chi phí hàng tuần nội bộ gây thiệt hại $500/giờ khi gián đoạn. Bạn có nên kiến trúc nó theo chuẩn Multi-Region Active-Active đắt gấp 10 lần chỉ để đạt RTO < 30s không?",
        options: {
          a: {
            text: "Không—chi phí Active-Active vượt xa thiệt hại gián đoạn; Backup & Restore (hoặc Pilot Light) đưa chi tiêu DR khớp với rủi ro kinh doanh thực tế.",
          },
          b: {
            text: "Có—mọi microservice nội bộ đều bắt buộc về mặt pháp lý phải có RTO = 0.",
            whyWrong:
              "Các đội kỹ thuật phân loại tầng (`Tier-0..Tier-3`) dựa trên chi phí thực tế của thời gian chết và mất dữ liệu.",
          },
          c: {
            text: "Chỉ nên làm nếu bạn tắt toàn bộ kiểm thử tự động.",
            whyWrong: "Không liên quan tới kiểm thử.",
          },
          d: {
            text: "Có—vì Backup & Restore không bao giờ lưu trữ bền vững các hàng SQL.",
            whyWrong:
              "Snapshot lưu giữ đầy đủ trạng thái DB sạch sẽ tại thời điểm chụp snapshot.",
          },
        },
        explanation:
          "Thiết kế hệ thống xuất sắc luôn cân đối các cam kết DR (`RPO/RTO`) trực tiếp với chi phí vốn và độ phức tạp vận hành.",
      },
    },
    realWorldUseCases: [
      {
        system: "Lõi Thanh toán & Xác thực Tier-0 (Warm Standby / Active-Active)",
        scenario:
          "Các cụm sổ cái và đăng nhập cốt lõi xứng đáng chi phí hạ tầng đa vùng đồng bộ/warm standby 5x–10x để giữ RPO gần bằng 0 và RTO dưới vài phút.",
        whyItFits:
          "Mỗi phút gián đoạn xác thực/thanh toán làm thất thoát doanh thu khổng lồ và vi phạm các SLA doanh nghiệp khắt khe.",
      },
      {
        system: "Dashboard Phân tích & Cổng nội bộ Tier-2 (Backup & Restore / Pilot Light)",
        scenario:
          "Sử dụng các bản sao lưu object bất biến xuyên vùng + snapshot DB liên tục cùng kịch bản dựng lại bằng Terraform tự động.",
        whyItFits:
          "Đạt khả năng sống sót sau thảm họa vững chắc ở mức chi phí 1x–2.5x mà không đốt thời gian kỹ sư vào logic giải quyết xung đột đa vùng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Các hợp đồng số RPO & RTO tường minh biến mục tiêu 'tính sẵn sàng cao' mơ hồ thành ngân sách và tiêu chí diễn tập kiểm chứng được.",
        "DR phân tầng cho phép tổ chức dồn ngân sách chống chịu gấp 10 lần đúng vào các hệ thống Tier-0 sống còn với doanh thu.",
      ],
      cons: [
        "RPO siết chặt (`-> 0`) đòi hỏi chi phí nhân bản đồng bộ hoặc gần đồng bộ, làm tăng độ trễ commit và hóa đơn hạ tầng.",
        "RTO siết chặt (`-> 0`) đòi hỏi phải giữ năng lực tính toán dự phòng luôn ấm/chạy 24/7.",
      ],
      useWhen:
        "Định nghĩa các SLA duy trì hoạt động kinh doanh, lập kế hoạch kiến trúc thảm họa đám mây và đặt tiêu chí diễn tập phục hồi hàng quý.",
      avoidWhen:
        "Đừng nhầm lẫn High Availability cục bộ (các pod cân bằng tải Multi-AZ) với Disaster Recovery toàn diện (sống sót qua mất cả region hoặc hỏng dữ liệu).",
    },
    commonMisconceptions: [
      {
        misconception:
          "RPO viết tắt cho thời gian cần thiết để khởi động lại server sau khi sập.",
        reality:
          "Không—đó là RTO (Recovery Time Objective). RPO là **mức mất dữ liệu** chấp nhận được đo bằng thời gian tính ngược từ thời điểm xảy ra sự cố.",
      },
      {
        misconception:
          "Đồng bộ hóa lệnh xóa trực tiếp sang read replica xuyên vùng thay thế được backup ngoại tuyến.",
        reality:
          "Một lệnh `DROP TABLE` vô tình hoặc `DELETE` ác ý được nhân bản trung thực trong vài mili-giây tới mọi live replica; bạn VẪN cần các bản backup point-in-time / bất biến!",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Sử dụng các hồ sơ RPO/RTO/chi phí kinh điển được chuẩn hóa (`1x`, `2.5x`, `5x`, `10x`) qua 4 tầng DR của AWS/GCP.",
        "Giả định quá trình chạy diễn tập xác thực liệu tầng đã chọn có khớp với cả hai ngưỡng RPO và RTO đã chọn hay không.",
      ],
      limitations: [
        "Không mô phỏng thời gian khôi phục snapshot thay đổi theo kích thước tập dữ liệu TB, biến thiên lan truyền DNS TTL hay suy giảm hiệu năng chế độ xuống cấp một phần.",
        "Được thiết kế để khắc sâu định nghĩa RPO vs. RTO và trực giác đánh đổi chi phí.",
      ],
      disclaimer:
        "Mô hình lập kế hoạch DR mang tính giáo dục sử dụng các mốc tầng đám mây kinh điển.",
    },
    keyTakeaways: [
      "RPO = **mất dữ liệu** tối đa chấp nhận được tính bằng thời gian; RTO = **thời gian gián đoạn** mục tiêu để khôi phục dịch vụ trực tiếp.",
      "Nhân bản trực tiếp KHÔNG bảo vệ khỏi lệnh `DROP TABLE` vô tình hay ransomware—hãy duy trì các bản backup bất biến chéo tài khoản.",
      "Phân loại workload vào các tầng DR (`Backup`, `Pilot Light`, `Warm Standby`, `Active-Active`) khớp với thiệt hại gián đoạn thực tế.",
    ],
    references: {
      "ref-aws-dr-tiers": {
        title: "Disaster Recovery of Workloads on AWS: Recovery in the Cloud",
        note: "Các định nghĩa kinh điển về RPO, RTO, Backup & Restore, Pilot Light, Warm Standby và Multi-Site Active-Active.",
      },
      "ref-gcp-dr-planning": {
        title: "Google Cloud Architecture: Disaster Recovery Planning Guide",
        note: "Bao gồm đo lường RPO/RTO, các topology DR lạnh/ấm/nóng và kiểm thử khôi phục/failover định kỳ.",
      },
    },
  },

  // =========================================================================
  // 96. Multi-tenancy and Tenant Isolation
  // =========================================================================
  "t12-96-multi-tenancy-and-tenant-isolation": {
    title: "Multi-tenancy và Cô lập Tenant",
    subtitle:
      "Các mô hình dữ liệu Pool vs. Bridge vs. Silo, ranh giới phân quyền RLS và chặn đứng tranh chấp noisy-neighbor",
    summary:
      "Phục vụ an toàn hàng nghìn khách hàng SaaS: cân nhắc các topology lưu trữ Pool, Bridge và Silo, áp đặt DB Row-Level Security không thể vượt qua để chống rò rỉ BOLA chéo tenant, và cô lập các đợt bùng phát noisy-neighbor bằng quota và bulkhead theo từng tenant.",
    learningObjectives: [
      "So sánh ba mô hình cô lập dữ liệu SaaS—Pool (bảng dùng chung + `tenant_id`), Bridge (schema riêng cho mỗi tenant) và Silo (DB riêng cho mỗi tenant)—qua chi phí, độ ma sát khi migration và phạm vi ảnh hưởng sự cố.",
      "Giải thích vì sao ranh giới phân quyền đòi hỏi phòng thủ theo chiều sâu (claim `tenant_id` từ JWT đã xác thực + chính sách DB Row-Level Security) để ngăn rò rỉ BOLA/IDOR chéo tenant.",
      "Tái hiện một sự cố cạn kiệt kết nối/worker do noisy-neighbor và xử lý gọn gàng bằng rate quota và bulkhead theo từng tenant.",
    ],
    theorySections: {
      "mt-data-and-auth-isolation": {
        heading: "Pool vs. Bridge vs. Silo & Ranh giới phân quyền chéo Tenant",
        summary:
          "Dùng chung hạ tầng cắt giảm chi phí đơn vị SaaS gấp 10 lần—nhưng chỉ một lần thiếu `WHERE tenant_id = ?` hoặc thiếu chính sách RLS cũng đủ làm lộ hồ sơ khách hàng riêng tư giữa các tenant.",
        body: "Kiến trúc SaaS đa tenant đánh đổi tính kinh tế đơn vị lấy độ cô lập qua ba mô hình lưu trữ: (1) **Mô hình Pool** (các bảng dùng chung với cột `tenant_id`) nén hàng nghìn tenant lên một cụm gọn gàng với thao tác onboarding rẻ và một lần migration duy nhất, nhưng phụ thuộc nặng vào kỷ luật phân quyền. (2) **Mô hình Bridge** dùng chung một DB server với một PostgreSQL schema riêng cho mỗi tenant—cân bằng giữa độ cô lập trung bình với sự phức tạp khi migrate hàng nghìn schema. (3) **Mô hình Silo** cấp cho các khách hàng doanh nghiệp lớn các cụm DB vật lý riêng biệt (độ cô lập cao nhất, chi phí vận hành & lãng phí cao nhất). Dù chọn mô hình nào, **tuyệt đối không tin tưởng header từ client (`X-Tenant-Id`) hay chỉ dựa vào mệnh đề `WHERE` viết tay ở tầng app**! Hãy trích xuất `tenant_id` nghiêm ngặt từ auth token đã ký, gắn nó vào ngữ cảnh phiên DB và áp đặt **PostgreSQL Row-Level Security (RLS)** làm lưới an toàn phòng thủ theo chiều sâu chặn các truy vấn BOLA chéo tenant.",
        keyPoints: [
          "Luôn kiểm tra `resource.tenant_id === auth.tenantId` VÀ bọc lót thêm các schema Pool/Bridge bằng chính sách RLS ở tầng database.",
          "Đưa `tenant_id` vào trong các cache key (`redis.get(\"tenant:\" + tid + \":user:\" + uid)`), các prefix object S3 và log quan sát!",
          "Hãy cẩn trọng với các connection pool dùng chung (PgBouncer transaction pooling) khi truyền biến phiên theo từng request cho RLS—hãy đặt lại `SET LOCAL` sạch sẽ trong từng giao dịch.",
        ],
      },
      "mt-noisy-neighbor-contention": {
        heading: "Tranh chấp tài nguyên & Thuần hóa Noisy Neighbor",
        summary:
          "Ngay cả khi Row-Level Security kín kẽ tuyệt đối, Tenant A tung một đợt tăng tải gấp 10 lần vẫn có thể làm bão hòa các DB pool, CPU và hàng đợi dùng chung—đánh sập Tenant B vô tội.",
        body: "Cô lập bảo mật **không** tự động mang lại **cô lập hiệu năng**. Trong một hệ thống triển khai **Pool**, giả sử Tenant A bắn một đợt xuất dữ liệu hàng loạt không tiết lưu hoặc bão bot ở mức `250 RPS` vào một worker pool 100 kết nối dùng chung: hàng đợi truy vấn tăng vọt, p99 latency của Tenant B vọt từ `28 ms` lên `1,000+ ms`, và Tenant B bắt đầu nhận các lỗi timeout HTTP 500! Phòng thủ trước **Noisy Neighbor** đòi hỏi sự công bằng đa tầng: (1) **Per-Tenant Rate Limiting** (`token bucket` định khóa theo `tenantId`, KHÔNG dùng chung toàn cục!) tại API gateway; (2) **Queue Fair Scheduling / Shuffle Sharding** để một tenant chỉ chạm vào một tập con nhỏ các shard/worker; và (3) **Per-Tenant Bulkhead Caps** đảm bảo Tenant A chỉ tiêu thụ tối đa phần của mình trong khi vẫn chừa dư địa bảo chứng cho Tenant B.",
        keyPoints: [
          "Một bộ giới hạn tốc độ toàn cục đơn lẻ sẽ thất bại trong multi-tenancy: cơn lũ của Tenant A làm tràn ngưỡng toàn cục và chặn đứng hoàn toàn Tenant B!",
          "Shuffle Sharding (gán mỗi tenant vào ví dụ 2 worker ảo trong số 10 worker) giảm thiểu đáng kể phạm vi ảnh hưởng của noisy-neighbor so với gộp pool đơn thuần.",
          "Các gói SaaS lai thường chạy nhóm SMB trên **Pool + RLS + Per-Tenant Quota** trong khi bán cho khách hàng Enterprise các cụm **Silo** chuyên biệt.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kích hoạt rò rỉ BOLA chéo tenant khi RLS OFF",
        "Kích hoạt đợt tăng vọt Noisy-Neighbor 250 RPS của Tenant A",
        "Bật DB RLS + Per-Tenant Bulkhead Quotas",
        "Xác minh bằng 0 rò rỉ và p99 latency của Tenant B khỏe mạnh",
      ],
      challengeTargetSummary:
        "Tái hiện CẢ hai lỗi: rò rỉ BOLA chéo tenant (khi RLS OFF) VÀ sụt giảm tốc độ Tenant B do noisy-neighbor (khi Bulkhead OFF), sau đó cô lập cả hai trong khi Tenant A vẫn giữ ở 250 RPS.",
    },
    guidedSteps: {
      "mt-step-1": {
        title: "Bắt lỗi thiếu ranh giới phân quyền (BOLA chéo Tenant)",
        instruction:
          "Với `Pool (Shared Tables)` và `DB Row-Level Security (RLS): OFF`, nhấn `Test Cross-Tenant BOLA Read`.",
        recommendedAction:
          "Nhấn `Test Cross-Tenant BOLA Read` khi RLS đang tắt.",
        observationPrompt:
          "Nhật ký sự kiện gắn cờ một lỗ hổng **BOLA / CROSS-TENANT LEAK** nghiêm trọng trả nhầm 12 hàng hóa đơn của Tenant B cho Tenant A!",
      },
      "mt-step-2": {
        title: "Quan sát tranh chấp tài nguyên Noisy-Neighbor",
        instruction:
          "Giữ `Per-Tenant Quota + Bulkhead: OFF` và nhấn `Tenant A: 250 RPS (Noisy Spike!)`.",
        recommendedAction: "Nhấn `Tenant A: 250 RPS (Noisy Spike!)`.",
        observationPrompt:
          "Bão hòa pool dùng chung đẩy **p99 của Tenant B** vô tội lên trên 1,000 ms với tỷ lệ lỗi tăng cao!",
      },
      "mt-step-3": {
        title: "Khóa chặt cả ranh giới phân quyền + ranh giới hiệu năng",
        instruction:
          "Bật `DB Row-Level Security (RLS): ON` VÀ `Per-Tenant Quota + Bulkhead: ON` (vẫn giữ Tenant A ở mức 250 RPS), sau đó kiểm tra lại BOLA Read.",
        recommendedAction:
          "Bật cả `DB Row-Level Security` và `Per-Tenant Quota + Bulkhead`, sau đó kiểm tra lại BOLA Read.",
        observationPrompt:
          "DB RLS chặn sạch lượt đọc chéo tenant (0 hàng rò rỉ) VÀ p99 của Tenant B lập tức hạ về ~31 ms (0% lỗi) ngay cả dưới cơn bão 250 RPS của Tenant A!",
      },
    },
    experiments: {
      "mt-exp-silo-isolation": {
        title: "So sánh cô lập Silo DB vs. Pool + Quotas",
        hypothesis:
          "Chuyển sang `Silo (Dedicated DB)` cô lập về mặt vật lý cả truy vấn chéo tenant lẫn tranh chấp pool dùng chung nhưng tốn chi phí hạ tầng DB riêng cho từng tenant.",
        controlsToAdjust: [
          "Tenant A: 250 RPS",
          "Bulkhead: OFF",
          "Select Silo (Dedicated DB)",
          "Test BOLA Read",
        ],
        expectedObservation:
          "Cả lượt đọc BOLA lẫn đột biến CPU của Tenant A đều không chạm được tới cụm tách biệt vật lý của Tenant B.",
        takeaway:
          "Silo mang lại cô lập pháp lý & hiệu năng bất khả xâm phạm cho các hợp đồng Enterprise giá cao; Pool + RLS + Bulkhead mang lại tính kinh tế đơn vị tuyệt vời cho hàng nghìn SMB tenant.",
      },
      "mt-exp-bridge-auth-need": {
        title: "Vì sao Bridge / Schema-Per-Tenant vẫn cần định phạm vi Connection/Schema tường minh",
        hypothesis:
          "Dưới `Bridge` hoặc `Pool`, việc quên RLS / thực thi schema theo phiên vẫn cho phép rò rỉ chéo tenant vô tình nếu ngữ cảnh kết nối không được gắn an toàn.",
        controlsToAdjust: [
          "Select Bridge (Schema/Tenant)",
          "Toggle RLS OFF vs ON",
          "Test BOLA Read",
        ],
        expectedObservation:
          "Chính sách thực thi chặt tại DB bảo vệ các tenant gọn gàng trong khi việc dùng kết nối thiếu định phạm vi sẽ gây rò rỉ.",
        takeaway:
          "Phân quyền phòng thủ theo chiều sâu (`JWT tenantId -> DB policy`) thuộc về cả hai tầng API và DB.",
      },
    },
    failureScenarios: {
      "mt-fail-unpartitioned-cache-key": {
        title: "Rò rỉ chéo Tenant bên trong Redis Cache dùng chung",
        trigger:
          "Đội ngũ bảo vệ Postgres bằng RLS hoàn hảo, nhưng lại ghi `redis.set(\"invoice:\" + id, payload)` mà không gắn tiền tố `tenantId`.",
        impact:
          "Tenant A gọi tới `/invoices/101` dạng số đánh trúng ngay payload hóa đơn đang cache của Tenant B từ Redis—vượt qua hoàn toàn DB RLS!",
        mitigation:
          "Dùng UUID + bắt buộc chuẩn hóa multi-tenant cache key (`t:{tenantId}:invoice:{id}`) thông qua một lớp bọc cache tập trung.",
      },
      "mt-fail-pgbouncer-rls-leak": {
        title: "Biến phiên `SET app.current_tenant` cũ còn sót qua các kết nối Pool",
        trigger:
          "Service gán `SET app.current_tenant = 'tenant_a'` bằng lệnh `SET` cấp phiên trên backend PgBouncer chạy chế độ transaction-pool mà không reset bằng `SET LOCAL`.",
        impact:
          "Request kế tiếp của `tenant_b` tái sử dụng kết nối PostgreSQL từ pool đó sẽ âm thầm chạy dưới ngữ cảnh RLS của `tenant_a`!",
        mitigation:
          "Luôn giới hạn ngữ cảnh tenant bằng `SET LOCAL` nội bộ trong một khối giao dịch tường minh và `RESET` sạch sẽ.",
      },
    },
    challenge: {
      title: "Chứng minh phòng thủ chống cả rò rỉ chéo Tenant lẫn Noisy Neighbor",
      prompt:
        "1) Quan sát một lỗi rò rỉ BOLA khi RLS OFF và sự chậm lại của Tenant B khi Tenant A ở 250 RPS với Bulkhead OFF. 2) Bật RLS + Bulkhead Quotas (hoặc Silo DB) trong khi Tenant A giữ nguyên 250 RPS sao cho Tenant B chạy ở mức 0% lỗi.",
      hints: [
        "1) Nhấn `Test Cross-Tenant BOLA Read` khi RLS đang OFF.",
        "2) Nhấn `Tenant A: 250 RPS (Noisy Spike!)` khi Bulkhead đang OFF.",
        "3) Bật `DB Row-Level Security` VÀ `Per-Tenant Quota + Bulkhead` (và có thể nhấn lại `Test Cross-Tenant BOLA Read`).",
      ],
      successMessage:
        "Đã xác minh làm chủ Multi-tenancy! Ranh giới dữ liệu, chính sách phân quyền DB và bulkhead hiệu năng giữ cho các tenant dùng chung hạ tầng luôn được cô lập.",
    },
    nodeExplanations: {
      "tenant-auth-boundary": {
        label: "Ranh giới phân quyền Tenant & RLS",
        role: "Trích xuất `tenant_id` đã xác thực từ ngữ cảnh auth phía server và thực thi định phạm vi hàng/schema ngay bên trong PostgreSQL.",
        healthyBehavior:
          "Chặn đứng các truy vấn IDOR/BOLA chéo tenant ngay cả khi một câu truy vấn ứng dụng quên mệnh đề `WHERE` tường minh.",
        failureMode:
          "Chỉ dựa vào header `X-Tenant-Id` chưa xác thực hoặc các cache key toàn cục sẽ làm lộ bản ghi của khách hàng khác.",
        tuningTip:
          "Gắn `SET LOCAL app.tenant_id` bên trong mọi hàm bọc giao dịch DB và viết unit-test kiểm tra cô lập chéo tenant trong CI.",
      },
      "tenant-bulkhead": {
        label: "Rate Quota & Pool Bulkhead theo Tenant",
        role: "Chặn trần concurrency, độ sâu hàng đợi và RPS cho từng `tenant_id` trước khi năng lực tính toán hay DB pool dùng chung bị bão hòa.",
        healthyBehavior:
          "Hấp thụ các đợt xả lũ của Tenant A bằng mã 429/tiết lưu trong khi Tenant B tận hưởng p99 latency phẳng ~24–31 ms.",
        failureMode:
          "Các pool dùng chung không giới hạn cho phép một cron job hay đợt tăng tải của một tenant gây sập 504 dây chuyền cho toàn bộ khách hàng.",
        tuningTip:
          "Áp dụng token bucket theo từng tenant + shuffle sharding trên các phân vùng worker/broker.",
      },
    },
    quiz: {
      "mt-q1": {
        conceptTag: "pool-vs-bridge-vs-silo",
        question:
          "Kiến trúc dữ liệu multi-tenant nào mang lại chi phí hạ tầng trên mỗi tenant thấp nhất và thao tác migration schema đơn giản nhất trên 10.000 khách hàng SMB?",
        options: {
          a: {
            text: "Mô hình Pool (database dùng chung và các bảng dùng chung được phân vùng logic bằng cột `tenant_id` + RLS).",
          },
          b: {
            text: "Mô hình Silo (10.000 cụm database RDS tách biệt).",
            whyWrong:
              "Cấp phát 10.000 cụm DB phần lớn ngồi rỗi sẽ phá hủy tính kinh tế đơn vị cho các gói SMB nhỏ.",
          },
          c: {
            text: "Lưu toàn bộ hàng dữ liệu của tenant trong `localStorage` của trình duyệt.",
            whyWrong:
              "Lưu trữ phía client không phải một backend SaaS dùng chung có thẩm quyền.",
          },
          d: {
            text: "Triển khai thủ công 10.000 tên miền gốc DNS riêng biệt.",
            whyWrong: "Tên miền DNS không cô lập các hàng trong database.",
          },
        },
        explanation:
          "Pool tối đa hóa mật độ tài nguyên và cho phép một lần DDL migration nâng cấp cùng lúc cả 10.000 tenant—khi được ghép với RLS và quota chặt chẽ.",
      },
      "mt-q2": {
        conceptTag: "rls-defense-in-depth",
        question:
          "Vì sao các backend SaaS trưởng thành về bảo mật áp đặt PostgreSQL Row-Level Security (RLS) *bên cạnh* các bộ lọc `WHERE tenant_id = ?` ở tầng ứng dụng?",
        options: {
          a: {
            text: "Phòng thủ theo chiều sâu: nếu một endpoint tương lai bỏ sót bộ lọc `WHERE tenant_id`, chính database engine sẽ từ chối hiển thị hàng chéo tenant.",
          },
          b: {
            text: "Vì RLS tự động ngăn chặn các đợt tăng vọt CPU do noisy-neighbor.",
            whyWrong:
              "RLS thực thi cô lập dữ liệu phân quyền, KHÔNG thực thi công bằng quota tính toán/kết nối.",
          },
          c: {
            text: "Vì SQL database cấm các mệnh đề `WHERE` trên các cột có index.",
            whyWrong:
              "`WHERE tenant_id` hoạt động trơn tru với index; RLS chỉ đơn giản triệt tiêu lỗi bỏ sót của con người.",
          },
          d: {
            text: "Vì RLS nén các payload JSON qua TLS.",
            whyWrong: "RLS là một chính sách phân quyền bên trong Postgres.",
          },
        },
        explanation:
          "Chỉ một lần quên `.where({ tenantId })` trong ORM giữa hàng trăm route là chắc chắn dính lỗ hổng BOLA; DB RLS đóng sập toàn bộ lớp lỗi này.",
      },
      "mt-q3": {
        conceptTag: "noisy-neighbor",
        question:
          "Ngay cả khi đã bật PostgreSQL RLS, Tenant A kích hoạt đợt xuất dữ liệu 250 RPS trong cụm Pool và Tenant B bắt đầu bị timeout. Điều gì đã thất bại?",
        options: {
          a: {
            text: "Cô lập hiệu năng/tài nguyên (Noisy Neighbor): các kết nối DB, CPU và độ sâu hàng đợi dùng chung thiếu rate quota và bulkhead theo từng tenant.",
          },
          b: {
            text: "RLS đã làm rò rỉ các hàng của Tenant A sang Tenant B.",
            whyWrong:
              "Timeout do bão hòa pool là lỗi tranh chấp tài nguyên, không phải lộ dữ liệu hàng.",
          },
          c: {
            text: "Các chuỗi UTF-8 ngừng đánh chỉ mục.",
            whyWrong: "Bảng mã ký tự không liên quan.",
          },
          d: {
            text: "DNS TTL tụt xuống dưới 1 giây.",
            whyWrong: "DNS TTL không làm bão hòa các worker DB trong pool.",
          },
        },
        explanation:
          "Cô lập dữ liệu (`RLS`) và cô lập hiệu năng chống noisy-neighbor (`per-tenant rate limit + bulkheads`) giải quyết hai dạng sự cố trực giao với nhau!",
      },
      "mt-q4": {
        conceptTag: "per-tenant-vs-global-limit",
        question:
          "Vì sao một giới hạn tốc độ API `1,000 RPS` **toàn cục** lại có hại cho một nền tảng multi-tenant so với các quota **theo từng tenant**?",
        options: {
          a: {
            text: "Một Tenant A ồn ào bắn 1.000 RPS sẽ dùng cạn quota toàn cục và khiến Tenant B vô tội bị từ chối bằng HTTP 429.",
          },
          b: {
            text: "Các bộ giới hạn tốc độ toàn cục không bao giờ đánh rơi lưu lượng.",
            whyWrong:
              "Chúng vẫn đánh rơi lưu lượng—chỉ là đánh nhầm vào những tenant vô tội.",
          },
          c: {
            text: "Các bộ giới hạn tốc độ theo tenant bỏ qua HTTPS.",
            whyWrong: "Rate limiting chạy sau bước kết thúc TLS.",
          },
          d: {
            text: "Các bộ giới hạn toàn cục cấm phân cụm Redis.",
            whyWrong:
              "Độ mịn của khóa (`global` vs `tenantId`), không phải topology Redis, mới quyết định sự công bằng.",
          },
        },
        explanation:
          "Luôn định khóa giới hạn công bằng theo `tenantId` đã xác thực (cộng thêm một cầu dao an toàn toàn cục ở mức cao hơn tổng các quota).",
      },
      "mt-q5": {
        conceptTag: "cache-and-pool-hygiene",
        question:
          "Lỗi tinh vi nào có thể phá vỡ tính cô lập tenant ngay cả khi PostgreSQL RLS đang được bật?",
        options: {
          a: {
            text: "Lưu biến phiên tenant bằng lệnh `SET` không cục bộ qua các kết nối PgBouncer dùng chung hoặc quên gắn tiền tố `tenantId` trong các Redis cache key dùng chung.",
          },
          b: {
            text: "Sử dụng HTTPS 1.3 cho kết nối client.",
            whyWrong: "TLS 1.3 bảo vệ an toàn đường truyền.",
          },
          c: {
            text: "Biên dịch TypeScript với strict mode.",
            whyWrong: "Strict typing giúp giảm lỗi ứng dụng.",
          },
          d: {
            text: "Bật nén gzip cho file CSS tĩnh.",
            whyWrong: "CSS tĩnh công khai không phải PII gắn theo tenant.",
          },
        },
        explanation:
          "Hãy kiểm tra mọi tầng dùng chung—connection pool, Redis cache, search index, S3 key và background job queue—để đảm bảo định phạm vi tenant tường minh.",
      },
    },
    realWorldUseCases: [
      {
        system: "Enterprise SaaS lai (Pool SMB + Silo Enterprise)",
        scenario:
          "Các gói tiêu chuẩn chạy trên các bảng Pool dùng chung có PostgreSQL RLS + per-tenant rate limit/bulkhead; khách hàng Enterprise thuộc diện quản lý chặt mua các cụm Silo cô lập.",
        whyItFits:
          "Tối ưu biên lợi nhuận gộp trên hàng nghìn tài khoản nhỏ trong khi vẫn thỏa mãn các yêu cầu tuân thủ/SLA khắt khe của doanh nghiệp lớn.",
      },
      {
        system: "Cloud Serverless / Control Plane (Shuffle Sharding)",
        scenario:
          "Ánh xạ mỗi tenant lên một tập con ngẫu nhiên nhỏ gồm các hàng đợi worker (`2 trên N`) thay vì một hàng đợi toàn cục duy nhất.",
        whyItFits:
          "Giảm thiểu tối đa phạm vi ảnh hưởng chồng chéo của noisy-neighbor giữa các tenant không liên quan.",
      },
    ],
    tradeOffs: {
      pros: [
        "Dùng chung Pool & Bridge cắt giảm mạnh sự lãng phí hạ tầng so với hàng nghìn cụm riêng biệt phần lớn ngồi rỗi.",
        "Kết hợp DB RLS + bulkhead theo từng tenant mang lại cả bảo mật vững chắc LẪN p99 latency có thể dự đoán.",
      ],
      cons: [
        "Các cụm dùng chung đòi hỏi kỷ luật khóa tenant tuyệt đối xuyên suốt SQL, Redis, Search, S3, Queue và PgBouncer.",
        "Các tầng Bridge/Silo nhân lên độ phức tạp điều phối migration schema và quản lý backup khi số lượng tenant lớn.",
      ],
      useWhen:
        "Xây dựng B2B SaaS, nền tảng cho nhà phát triển hoặc các cloud API dùng chung cho nhiều khách hàng.",
      avoidWhen:
        "Không bao giờ bỏ qua kiểm tra phân quyền tenant trong code hoặc cache dùng chung với suy nghĩ rằng chỉ ẩn trên giao diện frontend là đủ.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Thêm `tenant_id` vào mọi bảng SQL là đảm bảo cô lập tenant hoàn hảo mãi mãi.",
        reality:
          "Lập trình viên thường xuyên quên `WHERE tenant_id` trong các truy vấn/cache phát sinh, và các bảng dùng chung vẫn khiến mọi người phơi mình trước cạn kiệt tài nguyên do noisy-neighbor.",
      },
      {
        misconception:
          "PostgreSQL RLS ngăn được một tenant chiếm hết 100% CPU và kết nối của DB.",
        reality:
          "RLS chỉ lọc quyền hiển thị hàng dữ liệu; bạn vẫn cần per-tenant rate limit, query timeout (`statement_timeout`) và connection bulkhead để chặn noisy neighbor.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa công thức tranh chấp Pool 100 đơn vị dùng chung, các đường cong suy giảm p99 tất định và phép thử truy vấn BOLA chéo tenant tường minh.",
        "Coi Silo DB là tách biệt vật lý qua cả quyền hiển thị hàng lẫn các pool kết nối/worker.",
      ],
      limitations: [
        "Không mô phỏng chi tiết transaction pooling `SET LOCAL` của PgBouncer, xung đột không gian key Redis hay toán học Shuffle Sharding.",
        "Độ trễ và tỷ lệ lỗi là các đường cong giáo dục tất định, không phải benchmark Postgres thực tế.",
      ],
      disclaimer:
        "Trình mô phỏng cô lập multi-tenancy khép kín bao gồm các mô hình dữ liệu, phân quyền và tính công bằng chống noisy-neighbor.",
    },
    keyTakeaways: [
      "Multi-tenancy có ba trục cô lập riêng biệt: Dữ liệu (`Pool`/`Bridge`/`Silo`), Phân quyền (JWT + DB RLS) và Hiệu năng (quota + bulkhead theo từng tenant).",
      "Luôn kết hợp kiểm tra ở app với DB Row-Level Security (hoặc Silo vật lý) và đưa `tenantId` vào Redis cache, log cùng prefix object.",
      "Phòng thủ trước noisy neighbor bằng rate limit theo từng tenant, worker bulkhead và shuffle sharding—không bao giờ chỉ dùng một quota toàn cục.",
    ],
    references: {
      "ref-aws-saas-isolation": {
        title: "AWS Well-Architected SaaS Lens: Tenant Isolation (Pool, Bridge, Silo & Noisy Neighbor)",
        note: "Tài liệu tham khảo kiến trúc SaaS chính thống bao gồm các mô hình Pool/Bridge/Silo, cô lập dựa trên danh tính và giảm thiểu noisy-neighbor.",
      },
      "ref-postgres-rls": {
        title: "PostgreSQL Documentation: Row Security Policies (RLS)",
        note: "Tài liệu về cơ chế lọc tenant thực thi bởi database qua `CREATE POLICY` độc lập với lỗi truy vấn từ ứng dụng.",
      },
      "ref-owasp-bola": {
        title: "OWASP API Security Top 10: API1:2023 Broken Object Level Authorization (BOLA)",
        note: "Giải thích các lỗ hổng truy cập object/bản ghi chéo tenant và các kiểm tra phân quyền cấp độ đối tượng bắt buộc.",
      },
    },
  },
};
