import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_02_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 9. Vertical Scaling
  // =========================================================================
  "t2-09-vertical-scaling": {
    title: "Vertical Scaling (Mở rộng theo chiều dọc)",
    subtitle:
      "Nâng cấp CPU, bộ nhớ và lưu trữ trên một host duy nhất — và chạm ngưỡng giới hạn phần cứng",
    summary:
      "Tìm hiểu cách vertical scaling (scale up) giải tỏa bão hòa trên một node đơn bằng cách nâng cấp concurrency của vCPU và I/O cục bộ, vì sao chi phí và Định luật Amdahl tăng cong phi tuyến, và vì sao một host được nâng cấp lớn vẫn là một điểm lỗi đơn (SPOF).",
    learningObjectives: [
      "Tính toán cách tăng concurrency vCPU trên một host đơn giúp nâng thông lượng lý thuyết theo Định luật Little.",
      "Giải thích vì sao vertical scaling loại bỏ chi phí điều phối phân tán nhưng lại gặp hiệu suất giảm dần (Định luật Amdahl) và rào cản chi phí phần cứng.",
      "Nhận diện lý do vì sao ngay cả một monolith nhiều core vẫn không đáp ứng yêu cầu sẵn sàng cao khi host đơn bị sập hoặc cần khởi động lại bảo trì.",
    ],
    theorySections: {
      "vs-mechanics": {
        heading: "Scale Up: Tăng sức mạnh bên trong một máy duy nhất",
        summary:
          "Vertical scaling tăng năng lực xử lý bằng cách nâng cấp nhân CPU, RAM hoặc IOPS của NVMe trên host hiện tại mà không cần thay đổi topology ứng dụng.",
        body: "Khi một ứng dụng vượt quá ngưỡng của server ban đầu — chẳng hạn một host 2-vCPU bị bão hòa ở mức 140 requests/giây — phản ứng vận hành nhanh nhất là vertical scaling: đổi kích thước instance lên 4, 8 hoặc 16 vCPU với nhiều RAM hơn và đĩa cục bộ nhanh hơn. Vì tất cả luồng (thread) vẫn dùng chung một kernel, một không gian địa chỉ bộ nhớ và localhost IPC, ứng dụng không cần sửa một dòng code nào cho trạng thái session phân tán, đồng thuận (consensus) hay định tuyến liên node. Theo Định luật Little (L = λ × W), việc mở rộng `Concurrency/Pool` từ 2 slot lên 8 slot với tổng thời gian phục vụ ~38–40 ms sẽ nâng thông lượng bền vững lên xấp xỉ gấp 4 lần mà không thêm bất kỳ chặng mạng nào.",
        keyPoints: [
          "Không tốn 'thuế hệ thống phân tán': cache trong bộ nhớ, lock cục bộ và transaction trên monolith vẫn hoạt động nguyên vẹn.",
          "Độ trễ mỗi request thấp hơn so với RPC nhiều chặng khi dữ liệu nằm gọn trong RAM và ổ NVMe cục bộ.",
          "Lựa chọn đòn bẩy đầu tiên lý tưởng cho cơ sở dữ liệu quan hệ hoặc monolith có trạng thái (stateful) trước khi tái kiến trúc sang sharding.",
        ],
      },
      "vs-ceilings-and-spof": {
        heading: "Giới hạn phần cứng, Định luật Amdahl và Điểm lỗi đơn (SPOF)",
        summary:
          "Vertical scaling không thể thoát khỏi giới hạn vật lý của phần cứng, tranh chấp lock hay bán kính ảnh hưởng trên một host đơn.",
        body: "Mỗi dòng phần cứng đều có trần giới hạn cứng: khi bạn chạm tới cloud VM hoặc socket bare-metal lớn nhất hiện có, không còn máy nào to hơn để mua nữa — và các instance đỉnh bảng thường đắt hơn nhiều tính trên mỗi core so với máy phổ thông. Tệ hơn, Định luật Gene Amdahl chỉ ra rằng bất kỳ phần công việc tuần tự nào (như global mutex, khoảng dừng stop-the-world của garbage collector hoặc thao tác flush đĩa đơn luồng) đều giới hạn mức tăng tốc bất kể số core: nếu 10% quá trình xử lý request bắt buộc chạy tuần tự, ngay cả vô hạn core CPU cũng chỉ tăng tốc tối đa 10x. Cuối cùng, scale up không bao giờ giải quyết được tính sẵn sàng: kernel panic, lỗi phần cứng hay reboot vá bảo mật OS trên host duy nhất đó vẫn gây mất dịch vụ 100%.",
        keyPoints: [
          "Định luật Amdahl: Speedup(N) = 1 / (S + (1 - S) / N), trong đó S là tỷ lệ phần tuần tự không thể song song hóa.",
          "Nâng cấp instance thường đòi hỏi stop/start hoặc một khoảng failover ngắn, tạo ra downtime có kế hoạch.",
          "Một host 64-vCPU với 0 replica vẫn có khả năng chịu lỗi bằng 0% nếu bo mạch chủ, hypervisor hoặc NIC gặp sự cố.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "p95 <= 95ms",
    },
    guidedSteps: {
      "vs-step-1": {
        title: "Quan sát bão hòa trên host 2-vCPU",
        instruction:
          "Chạy mô phỏng ở mức mặc định 140 RPS với `Concurrency/Pool` đặt là 2 và quan sát `monolith-box` lấp đầy hàng đợi 12 slot.",
        recommendedAction:
          "Cho ~25 request chạy ở 140 RPS và Concurrency/Pool = 2, theo dõi độ trễ p95 và tỷ lệ lỗi.",
        observationPrompt:
          "Với chỉ 2 vCPU (~28 ms thời gian xử lý trên host + 10 ms đọc ghi đĩa), năng lực chỉ đạt ~50–70 RPS, nên 140 RPS làm tràn hàng đợi và gây rớt request.",
      },
      "vs-step-2": {
        title: "Scale dọc lên 8 vCPU",
        instruction:
          "Nhấn chọn `Concurrency/Pool: 8` để mô phỏng nâng cấp VM lên host 8-vCPU trong khi giữ nguyên lưu lượng 140 RPS.",
        recommendedAction:
          "Chọn Concurrency/Pool = 8 và reset/chạy cho đến khi ít nhất 25 request hoàn tất.",
        observationPrompt:
          "Hãy chú ý độ sâu hàng đợi tụt về gần 0 và độ trễ p95 giảm mạnh xuống dưới 95 ms mà không cần đổi topology.",
      },
      "vs-step-3": {
        title: "Kiểm tra trần giới hạn và sập node đơn",
        instruction:
          "Tăng lưu lượng lên 240 RPS ở Concurrency = 8 (hoặc 4), và thử kích hoạt crash trên `monolith-box` để kiểm chứng tính sẵn sàng.",
        recommendedAction:
          "Thử nghiệm 240 RPS, sau đó crash rồi khôi phục `monolith-box` để quan sát tỷ lệ lỗi.",
        observationPrompt:
          "Ngay cả sau khi nâng cấp dọc, vượt quá trần core mới sẽ bão hòa trở lại — và việc crash host đơn lập tức gây lỗi 100%.",
      },
    },
    experiments: {
      "vs-exp-core-upgrade": {
        title: "Nhân đôi vCPU so với Độ trễ đuôi (Tail Latency)",
        hypothesis:
          "Nâng cấp `Concurrency/Pool` từ 2 lên 8 ở 140 RPS sẽ triệt tiêu tràn hàng đợi và kéo độ trễ p95 từ >300 ms xuống dưới 65 ms.",
        controlsToAdjust: ["RPS -> 140", "Concurrency/Pool -> 2, rồi 4, rồi 8"],
        expectedObservation:
          "Ở 2 vCPU, tỷ lệ lỗi và p95 tăng vọt liên tục; ở 4 vCPU, mức sử dụng căng sát ngưỡng bão hòa; ở 8 vCPU, request thoát mượt mà với hàng đợi tối thiểu.",
        takeaway:
          "Vertical scaling mang lại khoảng dư năng lực tức thì bằng cách tăng khả năng thực thi song song mà không cần sửa code.",
      },
      "vs-exp-spof-crash": {
        title: "Bán kính ảnh hưởng trên một host đơn",
        hypothesis:
          "Làm sập `monolith-box` ngay cả khi đã scale lên 12 vCPU vẫn sẽ tạo ra tỷ lệ lỗi 100% vì không có replica dự phòng nào.",
        controlsToAdjust: ["Concurrency/Pool -> 12", "Node Crash Toggle -> monolith-box"],
        expectedObservation:
          "Tất cả request mới và đang nằm trong hàng đợi đều thất bại ngay lập tức bất kể host bị sập có bao nhiêu vCPU.",
        takeaway:
          "Vertical scaling cải thiện năng lực xử lý chứ không bao giờ tạo ra tính sẵn sàng cao; khả năng phục hồi đòi hỏi nhiều host độc lập.",
      },
    },
    challenge: {
      title: "Giải quyết nghẽn cổ chai Monolith 140 RPS",
      prompt:
        "Nâng cấp concurrency vCPU của host đơn (không chỉ đơn thuần giảm lưu lượng xuống dưới tải vận hành, hoặc tìm điểm cân bằng khỏe mạnh) sao cho ít nhất 25 request hoàn tất với p95 <= 95 ms và tỷ lệ lỗi <= 2%.",
      hints: [
        "Ở 140 RPS, 2 vCPU chỉ phục vụ được ~50–70 RPS trước khi làm tràn hàng đợi 12 slot.",
        "Dùng điều khiển Concurrency/Pool để scale host lên 8 hoặc 12 vCPU và đảm bảo mọi node đều khỏe mạnh.",
      ],
      successMessage:
        "Scale-up thành công! Việc tăng concurrency vCPU trên host đơn đã dọn sạch tồn đọng hàng đợi và ổn định độ trễ p95 dưới 95 ms.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Lưu lượng API",
        role: "Sinh request API liên tục theo mức RPS cấu hình với client timeout 1500 ms.",
        healthyBehavior:
          "Nhận phản hồi HTTP 200 kịp thời với p95 thấp hơn nhiều so với 95 ms.",
        failureMode:
          "Ghi nhận lỗi HTTP 503 tràn hàng đợi hoặc timeout khi `monolith-box` bão hòa hoặc sập.",
        tuningTip:
          "Theo dõi song song cả p95 và tỷ lệ lỗi — p95 tăng là cảnh báo sớm cho thấy CPU sắp bão hòa trước khi bắt đầu rớt request.",
      },
      "monolith-box": {
        label: "Host đơn",
        role: "Thực thi logic ứng dụng (trung bình ~28 ms) trên `poolConcurrency` slot vCPU với hàng đợi 12 request trước khi gọi lưu trữ.",
        healthyBehavior:
          "Xử lý request đồng thời với độ sâu hàng đợi quanh 0–2 và mức sử dụng dưới 75%.",
        failureMode:
          "Lấp đầy hàng đợi 12 slot rất nhanh khi RPS vượt quá `concurrency / service_time`, và là một điểm lỗi đơn 100%.",
        tuningTip:
          "Vertical scaling giúp giảm tải nhanh cho monolith nghẽn CPU, nhưng hãy lên kế hoạch scale-out ngang trước khi chạm giới hạn instance cao cấp nhất.",
      },
      "disk-io": {
        label: "Lưu trữ cục bộ",
        role: "Hệ thống đĩa/database cục bộ đầu cuối với độ trễ tất định 10 ms và concurrency tăng tỷ lệ theo host.",
        healthyBehavior:
          "Hoàn thành đọc/ghi lưu trữ ổn định mà không trở thành nút thắt cổ chai nhân tạo.",
        failureMode:
          "Nếu IOPS lưu trữ hoặc tranh chấp lock không scale theo nâng cấp vCPU, thời gian chờ đĩa sẽ chi phối tổng độ trễ (nút thắt tuần tự theo Amdahl).",
        tuningTip:
          "Luôn ghép nâng cấp CPU với nâng cấp tỷ lệ thuận về IOPS và bộ đệm RAM để lưu trữ không biến thành trần giới hạn mới.",
      },
    },
    quiz: {
      "vs-q1": {
        conceptTag: "Định nghĩa Vertical Scaling",
        question:
          "Hành động kỹ thuật nào là ví dụ rõ ràng nhất của vertical scaling (scale up)?",
        explanation:
          "Vertical scaling tăng năng lực tính toán, bộ nhớ hoặc I/O của một máy hiện có duy nhất thay vì bổ sung thêm nhiều máy mới.",
        options: {
          a: {
            text: "Nâng cấp server PostgreSQL chính từ 4 vCPU / 16 GB RAM lên 32 vCPU / 128 GB RAM.",
          },
          b: {
            text: "Thêm 4 container API stateless nữa phía sau Load Balancer NGINX.",
            whyWrong:
              "Bổ sung thêm các instance server độc lập phía sau bộ định tuyến là horizontal scaling (scale out).",
          },
          c: {
            text: "Phân vùng dữ liệu người dùng sang 8 shard cơ sở dữ liệu riêng biệt bằng Consistent Hashing.",
            whyWrong:
              "Sharding trên nhiều máy là phân vùng dữ liệu theo chiều ngang, không phải vertical scaling.",
          },
          d: {
            text: "Chuyển tài nguyên tĩnh lên mạng lưới CDN edge phân tán toàn cầu.",
            whyWrong:
              "Giảm tải lưu lượng sang các edge PoP phân tán là caching/phân phối biên chứ không phải nâng cấp phần cứng của một host.",
          },
        },
      },
      "vs-q2": {
        conceptTag: "Định luật Amdahl",
        question:
          "Một monolith dành 20% thời gian của mỗi request để giữ một global lock độc quyền không thể chạy song song. Theo Định luật Amdahl, mức tăng tốc lý thuyết tối đa khi thêm vô hạn core CPU là bao nhiêu?",
        explanation:
          "Theo Định luật Amdahl, Speedup(∞) = 1 / S, với S là tỷ lệ phần tuần tự. Với S = 0.20, tăng tốc tối đa là 1 / 0.20 = 5x bất kể bạn mua bao nhiêu vCPU.",
        options: {
          a: {
            text: "Tăng tốc 2x",
            whyWrong: "Giới hạn 2x tương ứng với phần tuần tự 50% (1 / 0.50 = 2).",
          },
          b: {
            text: "Tăng tốc 5x",
          },
          c: {
            text: "Tăng tốc 20x",
            whyWrong: "Mức tăng tốc bị chặn bởi 1 / S (1 / 0.20 = 5), không phải 100 / 5.",
          },
          d: {
            text: "Tăng tốc vô hạn miễn là đủ RAM",
            whyWrong:
              "Ngay cả với vô hạn core và RAM, pha tuần tự 20% không thể thực thi nhanh hơn tốc độ một core tại một thời điểm.",
          },
        },
      },
      "vs-q3": {
        conceptTag: "Khả năng chịu lỗi",
        question:
          "API của bạn chạy trên một host bare-metal 64-vCPU với mức sử dụng CPU chỉ 15%. Điều gì xảy ra với tính sẵn sàng dịch vụ khi bộ nguồn của host này hỏng?",
        explanation:
          "Vertical scaling tăng năng lực trên một miền lỗi (failure domain) duy nhất. Nếu không có instance dự phòng và failover, lỗi phần cứng hoặc kernel sẽ gây ngừng dịch vụ hoàn toàn.",
        options: {
          a: {
            text: "Chỉ 15% request thất bại vì mức sử dụng là 15%.",
            whyWrong:
              "Mức sử dụng thấp không tạo ra dự phòng; khi host duy nhất mất nguồn, 100% request đều lỗi.",
          },
          b: {
            text: "Tính sẵn sàng tụt về 0% vì vertical scaling vẫn giữ host làm một điểm lỗi đơn (SPOF).",
          },
          c: {
            text: "OS tự động di trú các TCP socket đang chạy sang trình duyệt của client.",
            whyWrong:
              "Trình duyệt client không thể tiếp quản việc thực thi server hay trạng thái TCP socket khi server mất nguồn.",
          },
          d: {
            text: "Lưu trữ cục bộ tiếp tục phục vụ phản hồi HTTP mà không cần CPU.",
            whyWrong:
              "Ổ NVMe không thể phân tích HTTP request hay chạy mã ứng dụng nếu thiếu OS và CPU đang hoạt động.",
          },
        },
      },
      "vs-q4": {
        conceptTag: "Năng lực theo Định luật Little",
        question:
          "Trong mô phỏng, `monolith-box` mất ~28 ms mỗi request và `disk-io` mất 10 ms. Ở 140 RPS, vì sao `Concurrency/Pool = 2` thất bại trong khi `Concurrency/Pool = 8` thành công?",
        explanation:
          "Tổng thời gian phục vụ ~38–40 ms nghĩa là 2 slot đồng thời phục vụ tối đa ~50–70 RPS, gây tồn đọng nghiêm trọng ở 140 RPS. Tám slot cho năng lực ~200+ RPS, hấp thụ thoải mái mức 140 RPS.",
        options: {
          a: {
            text: "2 slot giới hạn thông lượng quanh ~50–70 RPS, trong khi 8 slot nâng năng lực lên trên 200 RPS nên hàng đợi gần như bằng 0.",
          },
          b: {
            text: "Đặt Concurrency/Pool = 8 giúp giảm độ trễ truyền dẫn tốc độ ánh sáng từ 4 ms xuống 0 ms.",
            whyWrong:
              "Độ trễ lan truyền trên đường truyền mạng cố định theo khoảng cách và không đổi khi thêm vCPU cho server.",
          },
          c: {
            text: "Concurrency/Pool = 2 tắt hoàn toàn hàng đợi FIFO.",
            whyWrong:
              "Hàng đợi 12 slot vẫn hoạt động ở cả hai cấu hình; nó bị tràn ở 2 slot vì tốc độ đến vượt quá tốc độ giải phóng.",
          },
          d: {
            text: "Ở 8 slot, host âm thầm hủy 50% request nên p95 trông thấp một cách giả tạo.",
            whyWrong:
              "Tỷ lệ lỗi phải giữ <= 2%; 8 slot thành công nhờ thực sự xử lý xong toàn bộ request mà không phải xếp hàng.",
          },
        },
      },
      "vs-q5": {
        conceptTag: "Khi nào nên Scale Up",
        question:
          "Khi nào vertical scaling thường là quyết định kỹ thuật thực dụng nhất trước khi chuyển sang horizontal scaling?",
        explanation:
          "Scale up giúp tránh transaction phân tán, đồng bộ cache và tái cấu trúc sang stateless khi lưu lượng vẫn nằm gọn thoải mái trong các VM nhiều RAM/nhiều core hiện đại.",
        options: {
          a: {
            text: "Khi bạn cần nâng cấp OS cuốn chiếu không downtime (zero-downtime rolling) qua nhiều Availability Zone.",
            whyWrong:
              "Nâng cấp cuốn chiếu không downtime và chịu lỗi đa AZ bản chất đòi hỏi nhiều host (horizontal scaling).",
          },
          b: {
            text: "Khi một database stateful hoặc monolith giai đoạn đầu chưa chạm trần phần cứng và bạn muốn giải tỏa ngay mà không phải điều phối phân tán.",
          },
          c: {
            text: "Khi lưu lượng đã vượt gấp 10 lần server lớn nhất bán trên thị trường.",
            whyWrong:
              "Một khi tải vượt quá máy đơn lớn nhất, vertical scaling là bất khả thi về mặt vật lý.",
          },
          d: {
            text: "Khi bạn muốn chi phí trên mỗi core tăng tuyến tính ở quy mô siêu máy tính cực lớn.",
            whyWrong:
              "Các máy nhiều socket cao cấp chịu mức giá phần cứng chênh lệch rất cao so với các node ngang phổ thông.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Stack Overflow (Kiến trúc SQL Server Monolithic)",
        scenario:
          "Stack Overflow nổi tiếng với việc phục vụ lưu lượng hỏi-đáp khổng lồ toàn cầu suốt nhiều năm chỉ trên một số ít máy SQL Server được scale dọc mạnh mẽ với dung lượng RAM cực lớn.",
        whyItFits:
          "Giữ dữ liệu quan hệ nóng bên trong RAM khổng lồ của một node đơn giúp loại bỏ phép join xuyên shard và độ trễ transaction phân tán.",
      },
      {
        system: "Cơ sở dữ liệu OLTP chính (PostgreSQL / RDS)",
        scenario:
          "Một startup fintech đang tăng trưởng gấp đôi sản lượng thanh toán đã nâng cấp instance PostgreSQL chính từ `db.m6i.large` lên `db.m6i.4xlarge`.",
        whyItFits:
          "Vertical scaling tăng thông lượng ghi và tỷ lệ trúng buffer-pool chỉ trong vài phút mà không cần sharding xâm lấn vào code ứng dụng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Không cần tái kiến trúc ứng dụng: bộ nhớ dùng chung, cache cục bộ và transaction trên một DB duy nhất vẫn giữ nguyên.",
        "Độ trễ mạng liên node tối thiểu vì các thành phần giao tiếp qua bộ nhớ hoặc loopback.",
      ],
      cons: [
        "Trần phần cứng vật lý cứng và giá thành tăng siêu tuyến tính ở các instance nhiều core/nhiều RAM đỉnh bảng.",
        "Điểm lỗi đơn (SPOF) với downtime khó tránh khỏi khi đổi kích thước instance hoặc hỏng hóc phần cứng.",
      ],
      useWhen:
        "Một dịch vụ stateful hoặc monolith giai đoạn đầu đang chạm giới hạn CPU/RAM còn xa mức tối đa của VM và cần nới dư địa nhanh với độ phức tạp vận hành tối thiểu.",
      avoidWhen:
        "Cần cam kết SLA sẵn sàng cao (99.99%+), triển khai không downtime hoặc lưu lượng vượt quá giới hạn của một máy đơn.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Nâng cấp `Concurrency/Pool` làm tăng tỷ lệ thuận cả vCPU của `monolith-box` lẫn concurrency của `disk-io` để lưu trữ không biến thành nút thắt không được scale.",
        "Tải công việc có thể song song hóa trên CPU qua các worker slot với tranh chấp lock liên core không đáng kể.",
      ],
      limitations: [
        "Không mô hình hóa suy hao truy cập bộ nhớ NUMA, khoảng dừng stop-the-world của garbage collection hay đường cong giá VM cloud phi tuyến.",
        "Không mô phỏng khoảng downtime khởi động lại ngắn thường phát sinh khi resize một máy ảo đang chạy.",
      ],
      disclaimer:
        "Mô hình hàng đợi trên một host đơn mang tính giáo dục minh họa việc mở rộng năng lực và giới hạn điểm lỗi đơn; nâng cấp dọc thực tế còn phải kiểm chứng băng thông bộ nhớ, tranh chấp lock và IOPS đĩa.",
    },
    references: {
      "ref-amdahl-1967": {
        title: "Validity of the Single Processor Approach to Achieving Large Scale Capabilities",
        note: "Bài báo nền tảng chứng minh phần xử lý tuần tự giới hạn mức tăng tốc song song trên các host đơn đa bộ xử lý như thế nào.",
      },
      "ref-ddia-ch1-vs": {
        title: "Designing Data-Intensive Applications — Chương 1: Approaches to Coping with Load",
        note: "Đối chiếu kiến trúc scale up (shared-memory) và scale out (shared-nothing) cùng các đánh đổi về chi phí và độ tin cậy.",
      },
    },
  },

  // =========================================================================
  // 10. Horizontal Scaling
  // =========================================================================
  "t2-10-horizontal-scaling": {
    title: "Horizontal Scaling (Mở rộng theo chiều ngang)",
    subtitle:
      "Scale out trên các replica stateless để có năng lực đàn hồi và cô lập lỗi",
    summary:
      "Quan sát cách phân phối lưu lượng qua ba replica API stateless độc lập giúp nhân tổng thông lượng vượt xa giới hạn một máy đơn, đồng thời thu hẹp bán kính ảnh hưởng khi từng node gặp sự cố.",
    learningObjectives: [
      "Đối chiếu vertical scaling dùng chung bộ nhớ (shared-memory) với horizontal scaling không dùng chung (shared-nothing) trên nhiều instance phổ thông.",
      "Giải thích vì sao các server ứng dụng phải đưa trạng thái session và tệp tin ra bên ngoài trước khi bất kỳ replica nào có thể phục vụ an toàn mọi request.",
      "Quan sát cách mất một node trong cụm ngang 3-replica chỉ làm giảm ~33% năng lực thay vì gây sập 100% dịch vụ.",
    ],
    theorySections: {
      "hs-shared-nothing": {
        heading: "Scale Out: Song song hóa theo kiến trúc Shared-Nothing",
        summary:
          "Horizontal scaling bổ sung thêm các instance server độc lập phía sau bộ định tuyến để tổng concurrency mở rộng tuyến tính theo quy mô fleet.",
        body: "Thay vì mua một host khổng lồ, horizontal scaling chạy N instance phổ thông nhỏ hơn (`api-1`, `api-2`, `api-3`) phía sau một Load Balancer (`lb-primary`). Mỗi replica tự giữ bộ nhớ, CPU và hàng đợi riêng (ví dụ: 3 slot đồng thời ở ~16–18 ms thời gian phục vụ mỗi node = tổng 9 slot toàn fleet, duy trì ~500 RPS). Vì các replica chạy trên các host vật lý hoặc Availability Zone riêng, việc tăng năng lực không còn đòi hỏi reboot monolith — và các instance phổ thông có chi phí trên mỗi core tăng gần như tuyến tính. Đánh đổi là thêm một chặng mạng qua Load Balancer (~2–4 ms) và kỷ luật vận hành cả một cụm máy.",
        keyPoints: [
          "Tổng năng lực = Tổng thông lượng của các replica khỏe mạnh (trừ đi chi phí Load Balancer và tranh chấp ở tầng hạ nguồn dùng chung).",
          "Loại bỏ trần giới hạn cứng của một máy đơn: fleet có thể mở rộng từ 3 lên 3.000 instance.",
          "Cho phép triển khai cuốn chiếu (rolling deployment) và bảo trì không downtime bằng cách rút tải từng replica một.",
        ],
      },
      "hs-stateless-imperative": {
        heading: "Quy tắc Stateless & Đưa trạng thái ra ngoài (Externalized State)",
        summary:
          "Bất kỳ replica nào cũng phải phục vụ được mọi request; session trong bộ nhớ cục bộ hay file upload lên đĩa cục bộ sẽ phá vỡ scale-out ngang.",
        body: "Nếu `api-1` lưu session đăng nhập của người dùng trong RAM cục bộ và Load Balancer gửi HTTP request tiếp theo của người đó sang `api-2`, `api-2` sẽ từ chối vì tưởng chưa đăng nhập, trừ phi trạng thái được đưa ra ngoài. Horizontal scaling chuẩn mực tuân theo nguyên tắc tiến trình stateless của Twelve-Factor App: giữ các app instance mang tính tạm thời (ephemeral) và đẩy trạng thái biến đổi dùng chung vào các dịch vụ nền chuyên biệt — như Redis cho session/rate-limit, PostgreSQL cho dữ liệu quan hệ, và object storage tương thích S3 cho tệp tải lên. Khi tầng app đã stateless, việc thay thế node sập hay thêm node mới trở nên cực kỳ đơn giản.",
        keyPoints: [
          "Lưu session trong JWT có chữ ký hoặc kho lưu trữ dùng chung bên ngoài (Redis), tuyệt đối không lưu trong RAM cục bộ của tiến trình.",
          "Tránh sticky session trừ khi giao thức có trạng thái bắt buộc; sticky dễ gây lệch tải không đều.",
          "Luôn nhớ nút thắt hạ nguồn: scale API stateless lên 10x mà không scale database dùng chung chỉ đẩy sự bão hòa dồn vào DB.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Scale-out p95 <= 70ms",
    },
    guidedSteps: {
      "hs-step-1": {
        title: "Kiểm chứng fleet 3 node khỏe mạnh ở 160 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 160 RPS và quan sát `lb-primary` rải lưu lượng qua `api-1`, `api-2` và `api-3`.",
        recommendedAction:
          "Cho ít nhất 25 request hoàn tất ở 160 RPS và xem mức sử dụng từng node cùng độ trễ p95.",
        observationPrompt:
          "Với tổng cộng 9 slot worker trên 3 node, mỗi replica chạy thoải mái quanh ~30–35% công suất và p95 giữ thấp hơn nhiều so với 70 ms.",
      },
      "hs-step-2": {
        title: "Đẩy thông lượng cụm lên 320 RPS",
        instruction:
          "Chuyển preset lưu lượng lên 320 RPS — vượt xa mức host đơn ở Bài 9 xử lý được — và quan sát fleet 3 node.",
        recommendedAction:
          "Nhấn chọn preset 320 RPS và theo dõi độ sâu hàng đợi cùng độ trễ p95.",
        observationPrompt:
          "Ngay cả ở 320 RPS, cụm phân tán vẫn hấp thụ tải mượt mà với hàng đợi rất nông vì công việc được chia đều trên ba host.",
      },
      "hs-step-3": {
        title: "Làm sập một replica khi đang chịu tải",
        instruction:
          "Crash `api-2` khi lưu lượng đang chạy ở 160 RPS, đợi vài tick để health check chủ động phản ứng và quan sát suy giảm cục bộ so với phục hồi.",
        recommendedAction:
          "Bật Node Crash trên `api-2` ở 160 RPS, sau đó khôi phục lại.",
        observationPrompt:
          "Khác với monolith dọc (sập 100%), fleet vẫn tiếp tục phục vụ qua `api-1` và `api-3` ngay khi Load Balancer loại node chết ra khỏi vòng quay.",
      },
    },
    experiments: {
      "hs-exp-burst-headroom": {
        title: "Dư địa tuyến tính của Fleet ở 320 RPS",
        hypothesis:
          "Tăng gấp đôi lưu lượng từ 160 RPS lên 320 RPS trên ba node stateless khỏe mạnh vẫn giữ p95 <= 70 ms vì tổng năng lực toàn fleet vượt trên 450 RPS.",
        controlsToAdjust: ["RPS Preset -> 160, rồi 320"],
        expectedObservation:
          "Mức sử dụng từng node tăng từ ~35% lên ~65%, nhưng độ sâu hàng đợi vẫn nông và độ trễ p95 duy trì dưới 70 ms.",
        takeaway:
          "Bổ sung các replica stateless giúp nhân tổng concurrency lên nhiều lần mà không làm quá tải hàng đợi riêng lẻ.",
      },
      "hs-exp-n-minus-one": {
        title: "Kiểm thử chịu lỗi N-1",
        hypothesis:
          "Làm sập một node backend (`api-2`) ở 160 RPS sẽ chỉ gây ra một đợt lỗi probe health-check ngắn trước khi `api-1` và `api-3` gánh 100% lưu lượng.",
        controlsToAdjust: ["RPS -> 160", "Node Crash Toggle -> api-2"],
        expectedObservation:
          "Một đợt lỗi ngắn xuất hiện trong cửa sổ phát hiện 2 probe health-check (~500 ms), sau đó các node còn lại giữ p95 dưới 70 ms.",
        takeaway:
          "Luôn cấp phát ít nhất năng lực N+1 để việc mất một node không đẩy phần fleet còn sống vượt quá 100% công suất.",
      },
    },
    challenge: {
      title: "Duy trì Scale-Out Stateless dưới 70 ms p95",
      prompt:
        "Vận hành cụm stateless 3 replica sao cho ít nhất 25 request hoàn tất với p95 <= 70 ms và tỷ lệ lỗi <= 2%.",
      hints: [
        "Giữ cả ba replica API khỏe mạnh (hoặc giữ RPS trong ngưỡng năng lực N-1 còn sống nếu đang thử crash).",
        "Ở 160 RPS hoặc 320 RPS với cả ba replica khỏe mạnh, tổng năng lực dễ dàng vượt qua mục tiêu p95 70 ms.",
      ],
      successMessage:
        "Đã kiểm chứng scale-out ngang! Ba replica stateless xử lý thông lượng cao với độ trễ đuôi thấp.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Bộ sinh lưu lượng",
        role: "Gửi các HTTP request stateless tới endpoint của Load Balancer theo mức RPS đã cấu hình.",
        healthyBehavior:
          "Chỉ nhìn thấy một endpoint ảo duy nhất (`lb-primary`) trong khi hưởng lợi từ thông lượng đa node và p95 thấp.",
        failureMode:
          "Chỉ gặp tỷ lệ lỗi cao nếu bản thân `lb-primary` sập hoặc nhiều backend chết đồng thời vượt quá năng lực còn sống.",
        tuningTip:
          "Client hoàn toàn không cần biết địa chỉ IP backend khi lưu lượng đi qua Load Balancer.",
      },
      "lb-primary": {
        label: "L7 Load Balancer",
        role: "Phân phối request đến qua các replica API khỏe mạnh và chạy health check định kỳ mỗi 250 ms.",
        healthyBehavior:
          "Cân bằng lưu lượng đều sang `api-1`, `api-2` và `api-3` với chi phí proxy ~3 ms.",
        failureMode:
          "Bản thân nó trở thành một điểm lỗi đơn trừ khi được triển khai theo cặp HA active-active hoặc active-passive trong production.",
        tuningTip:
          "Trong kiến trúc thực tế, hãy ghép các LB dự phòng xuyên Availability Zone bằng DNS hoặc Anycast/BGP.",
      },
      "api-1": {
        label: "API Node A",
        role: "Instance worker stateless (3 slot concurrency, thời gian phục vụ trung bình ~16 ms) có khả năng xử lý bất kỳ request nào.",
        healthyBehavior:
          "Gánh xấp xỉ một phần ba lưu lượng cụm với độ sâu hàng đợi thấp.",
        failureMode:
          "Nếu bị sập, ngừng phản hồi cho đến khi health check loại nó khỏi vòng định tuyến.",
        tuningTip:
          "Giữ bộ nhớ cục bộ hoàn toàn tạm thời (theo phạm vi request) để `api-1` có thể bị thay thế bất kỳ lúc nào.",
      },
      "api-2": {
        label: "API Node B",
        role: "Instance worker stateless (3 slot concurrency, thời gian phục vụ trung bình ~18 ms) cung cấp năng lực dự phòng.",
        healthyBehavior:
          "Thực thi request hoán đổi tương đương với `api-1` và `api-3`.",
        failureMode:
          "Nếu bị quá tải sau khi một node khác chết, thời gian chờ hàng đợi tăng nhanh trừ phi đã dự phòng dư địa N+1.",
        tuningTip:
          "Quy hoạch fleet theo dự phòng N+1 (hoặc N+2) để việc bảo trì một node không bao giờ gây quá tải.",
      },
      "api-3": {
        label: "API Node C",
        role: "Instance worker stateless thứ ba (3 slot concurrency, thời gian phục vụ trung bình ~18 ms) hoàn thiện cụm N=3.",
        healthyBehavior:
          "Hấp thụ tải đột biến và đảm bảo hai replica vẫn trụ vững nếu một node anh em gặp sự cố.",
        failureMode:
          "Rớt request tràn nếu hàng đợi 12 slot bị lấp đầy khi các node còn sống phải gánh RPS quá cao.",
        tuningTip:
          "Đảm bảo tất cả replica chạy cùng container image và cấu hình giống hệt nhau qua triển khai bất biến (immutable deployment).",
      },
    },
    quiz: {
      "hs-q1": {
        conceptTag: "Thiết kế Stateless",
        question:
          "Một ứng dụng thương mại điện tử lưu giỏ hàng trong `Map` JavaScript trên bộ nhớ của từng API server. Điều gì hỏng ngay lập tức sau khi scale ngang từ 1 server lên 3 server sau Round Robin?",
        explanation:
          "Bộ nhớ cục bộ của tiến trình vô hình với các replica anh em. Đưa trạng thái session/giỏ hàng ra Redis hoặc PostgreSQL giúp khôi phục tính stateless để mọi replica đều phục vụ được mọi request.",
        options: {
          a: {
            text: "Người dùng lúc thì thấy giỏ hàng trống hoặc mất món hàng khi các request liên tiếp rơi vào các replica khác nhau.",
          },
          b: {
            text: "Bắt tay 3 bước TCP ngừng hoàn tất trên cổng 443.",
            whyWrong:
              "Bắt tay TCP là kết nối tầng giao vận kết thúc tại Load Balancer hoặc server và không liên quan tới nơi lưu giỏ hàng tầng ứng dụng.",
          },
          c: {
            text: "Xung nhịp CPU trên cả ba node bị giảm xuống còn một phần ba.",
            whyWrong:
              "Chạy ba server độc lập không làm giảm tần số xung nhịp phần cứng của từng máy.",
          },
          d: {
            text: "Quá trình serialize JSON trở nên bất định giữa các máy.",
            whyWrong:
              "Định dạng JSON chuẩn không bị hỏng giữa các tiến trình stateless giống hệt nhau.",
          },
        },
      },
      "hs-q2": {
        conceptTag: "Dự phòng N+1",
        question:
          "Một cụm cần chịu tải đỉnh 300 RPS, và mỗi replica API stateless xử lý thoải mái 150 RPS. Cần bao nhiêu replica để đạt khả năng chịu lỗi N+1?",
        explanation:
          "N = 2 replica đáp ứng đủ nhu cầu 300 RPS, vậy N+1 = 3 replica đảm bảo nếu một node bất kỳ sập hoặc khởi động lại, 2 replica còn lại vẫn duy trì được 300 RPS.",
        options: {
          a: {
            text: "2 replica",
            whyWrong:
              "2 replica cung cấp đúng 300 RPS với 0% dự phòng; mất 1 node làm năng lực tụt xuống 150 RPS và đánh sập dịch vụ.",
          },
          b: {
            text: "3 replica",
          },
          c: {
            text: "6 replica",
            whyWrong:
              "6 replica cho 900 RPS (N+4), dư thừa nhiều hơn mức dự phòng N+1 yêu cầu.",
          },
          d: {
            text: "1 replica scale dọc",
            whyWrong:
              "Một replica đơn vi phạm hoàn toàn khả năng chịu lỗi — làm sập nó sẽ chỉ còn 0 RPS.",
          },
        },
      },
      "hs-q3": {
        conceptTag: "Nút thắt hạ nguồn",
        question:
          "Bạn scale một fleet API Node.js stateless từ 3 instance lên 30 instance, nhưng tổng thông lượng hầu như không cải thiện và độ trễ p95 còn tệ hơn. Thủ phạm khả dĩ nhất là gì?",
        explanation:
          "Scale ngang tầng app chỉ nhân năng lực tính toán stateless. Nếu mọi request vẫn tranh chấp trên cùng một lock database, truy vấn thiếu index hay giới hạn connection, việc scale tầng app chỉ khuếch đại quá tải cho DB.",
        options: {
          a: {
            text: "Một nút thắt hạ nguồn dùng chung — như một database chính chưa được scale hoặc cạn kiệt connection pool.",
          },
          b: {
            text: "Các replica stateless không thể chạy sau Load Balancer khi có hơn 10 node.",
            whyWrong:
              "Các Load Balancer hiện đại định tuyến thường xuyên qua hàng trăm hoặc hàng nghìn đích backend.",
          },
          c: {
            text: "HTTP/1.1 cấm nhiều hơn 8 server cho mỗi tên miền.",
            whyWrong:
              "Đặc tả HTTP không đặt ra giới hạn nào về số lượng server gốc sau một tên miền.",
          },
          d: {
            text: "Thêm replica tự động biến mọi request GET thành lệnh fsync đĩa đồng bộ.",
            whyWrong:
              "Số lượng replica không làm thay đổi ngữ nghĩa request hay hành vi flush đĩa bên trong handler ứng dụng.",
          },
        },
      },
      "hs-q4": {
        conceptTag: "Shared-Nothing",
        question:
          "Vì sao một fleet ngang gồm 3 instance nhỏ hơn vẫn cần thêm một thành phần (`lb-primary`) so với một host đơn được scale up?",
        explanation:
          "Nếu không có Load Balancer (hoặc định tuyến phía client trong service mesh), các client bên ngoài sẽ không biết IP replica nào đang sống hay cách né tránh node đã sập.",
        options: {
          a: {
            text: "Client cần một điểm truy cập ổn định duy nhất để phát hiện các replica khỏe mạnh và phân phối lưu lượng qua chúng.",
          },
          b: {
            text: "Load Balancer biên dịch JavaScript và SQL thành mã máy trước khi backend chạy.",
            whyWrong:
              "Load Balancer chuyển tiếp lưu lượng mạng/HTTP; chúng không biên dịch mã nguồn ứng dụng.",
          },
          c: {
            text: "Trình duyệt từ chối nói chuyện HTTPS trừ khi có Load Balancer riêng bóc tách mọi header.",
            whyWrong:
              "Trình duyệt có thể nói HTTPS trực tiếp với origin server; Load Balancer tồn tại để định tuyến và đảm bảo tính sẵn sàng.",
          },
          d: {
            text: "DNS không thể trả về địa chỉ IPv4 nếu thiếu một L7 reverse proxy.",
            whyWrong:
              "Bản ghi DNS A hoạt động với mọi host IPv4 bất kể có proxy đứng trước hay không.",
          },
        },
      },
      "hs-q5": {
        conceptTag: "Cạm bẫy đĩa cục bộ",
        question:
          "Một lập trình viên lưu ảnh đại diện người dùng tải lên vào `/var/uploads/` trên hệ thống tệp cục bộ của replica API nào tình cờ nhận POST request. Điều gì xảy ra trên production?",
        explanation:
          "Đĩa cục bộ là trạng thái gắn chặt với node. Dịch vụ scale ngang bắt buộc lưu tệp tải lên của người dùng vào object storage dùng chung (như Amazon S3 hoặc GCS) thay vì đĩa cục bộ của container.",
        options: {
          a: {
            text: "Các request GET tiếp theo đi sang replica khác trả về 404 Not Found, và tệp biến mất mỗi khi container khởi động lại.",
          },
          b: {
            text: "Load Balancer tự động đồng bộ `/var/uploads/` sang tất cả các replica mỗi 10 ms.",
            whyWrong:
              "Load Balancer định tuyến lưu lượng; chúng không nhân bản hệ thống tệp POSIX cục bộ giữa các server.",
          },
          c: {
            text: "TCP tự động sao chép thao tác ghi đĩa sang mọi host trong cùng subnet.",
            whyWrong:
              "TCP vận chuyển luồng byte qua kết nối và không hề biết gì về thao tác ghi hệ thống tệp cục bộ.",
          },
          d: {
            text: "Ảnh tải nhanh hơn vì ngay lập tức có ba bản sao tồn tại.",
            whyWrong:
              "Chỉ duy nhất replica nhận request tải lên là sở hữu tệp đó.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Các fleet REST/GraphQL API Stateless (Kubernetes Deployments)",
        scenario:
          "API thanh toán và danh mục thương mại điện tử chạy dưới dạng hàng chục pod container giống hệt nhau sau Ingress / Envoy Load Balancer, lưu token session trong Redis và đơn hàng trong PostgreSQL.",
        whyItFits:
          "Bất kỳ pod nào cũng phục vụ được mọi request, cho phép phát hành cuốn chiếu không downtime và scale-out thần tốc trong các đợt flash sale.",
      },
      {
        system: "Microservice Serverless & Containerized (AWS ECS / Cloud Run)",
        scenario:
          "Các worker container stateless xử lý sự kiện webhook và chuyển đổi hình ảnh đồng thời xuyên suốt các Availability Zone.",
        whyItFits:
          "Các worker shared-nothing cô lập sự cố trên từng host và mở rộng theo chiều ngang trên hạ tầng tính toán phổ thông.",
      },
    ],
    tradeOffs: {
      pros: [
        "Không có trần năng lực cứng của một máy đơn và đạt khả năng chịu lỗi đàn hồi N+1 trước sự cố host.",
        "Cho phép triển khai cuốn chiếu không downtime và canary rollout bằng cách rút tải từng nhóm replica.",
      ],
      cons: [
        "Đòi hỏi thiết kế ứng dụng stateless nghiêm ngặt và hạ tầng lưu trữ/session bên ngoài.",
        "Phát sinh độ phức tạp phân tán: thêm chặng Load Balancer, đối chiếu log đa node và áp lực connection pool xuống DB hạ nguồn.",
      ],
      useWhen:
        "Xây dựng web API, microservice hoặc worker fleet production đòi hỏi tính sẵn sàng cao, deploy không downtime và tăng trưởng vượt quá một host.",
      avoidWhen:
        "Vận hành công cụ nội bộ nhỏ nơi sự đơn giản vận hành là ưu tiên số một, hoặc tải công việc gắn chặt với một lock trong bộ nhớ không thể phân vùng mà chưa tách ra ngoài.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Cả ba replica API đều hoàn toàn stateless và kết thúc request tại chỗ (`isTerminal: true`) mà không tranh chấp trên một node database dùng chung duy nhất.",
        "Bản thân Load Balancer được mô hình hóa là đáng tin cậy trừ khi bị cố tình đánh sập.",
      ],
      limitations: [
        "Không mô hình hóa suy hao độ trễ mạng liên Availability Zone hay chi phí tra cứu session Redis/DB bên ngoài.",
        "Giả định chi phí request đồng nhất (~16–18 ms) thay vì trộn lẫn các endpoint nhẹ và nặng.",
      ],
      disclaimer:
        "Mô hình cụm API shared-nothing đơn giản hóa; horizontal scaling thực tế còn phải tính toán kích thước connection pool database hạ nguồn và tầng cache.",
    },
    references: {
      "ref-sre-lb-dc": {
        title: "Site Reliability Engineering — Chương 20: Load Balancing in the Datacenter",
        note: "Trình bày về các fleet backend stateless, quy hoạch năng lực N+1 và cách ly các tác vụ backend gặp lỗi.",
      },
      "ref-12factor-processes": {
        title: "The Twelve-Factor App — VI. Processes (Stateless & Share-Nothing)",
        note: "Định nghĩa kinh điển về các tiến trình thực thi stateless, share-nothing dựa vào tài nguyên stateful đính kèm.",
      },
    },
  },

  // =========================================================================
  // 11. Load Balancer Fundamentals
  // =========================================================================
  "t2-11-load-balancer-fundamentals": {
    title: "Nguyên lý Load Balancer",
    subtitle:
      "Proxy L4 so với L7, health check chủ động và triệt tiêu định tuyến lỗ đen (blackhole routing)",
    summary:
      "Hiểu cách một Load Balancer đứng trước nhóm backend, kết thúc hoặc chuyển tiếp kết nối, phát hiện backend chết bằng ngưỡng health check liên tiếp và ngăn chặn sập dịch vụ kiểu lỗ đen khi node gặp sự cố.",
    learningObjectives: [
      "Phân biệt Layer 4 (chuyển tiếp gói tin/kết nối TCP/UDP) với Layer 7 (reverse proxy hiểu HTTP và kết thúc TLS).",
      "Giải thích cách health check chủ động với ngưỡng lỗi và phục hồi liên tiếp ngăn ngừa lỗ đen định tuyến mà không gây dao động trạng thái (flapping).",
      "So sánh rút kết nối êm dịu (graceful connection draining) với sập node đột ngột khi gỡ backend khỏi nhóm đang chạy.",
    ],
    theorySections: {
      "lb-l4-vs-l7": {
        heading: "Cân bằng tải Layer 4 so với Layer 7",
        summary:
          "L4 cân bằng kết nối tầng giao vận thô ở tốc độ đường truyền, còn L7 kết thúc HTTP để kiểm tra path, header và sức khỏe từng request.",
        body: "Load Balancer Layer 4 (tầng giao vận) hoạt động trên địa chỉ IP và cổng TCP/UDP (`src IP:port -> dst IP:port`). Nó chuyển tiếp gói tin hoặc NAT luồng dữ liệu mà không đọc header HTTP hay giải mã TLS, mang lại chi phí CPU cực thấp và hàng triệu gói tin/giây. Tuy nhiên, vì L4 ghim toàn bộ một kết nối TCP vào một backend duy nhất, các client HTTP/2 hoặc gRPC dồn hàng nghìn request qua một socket TCP sống lâu sẽ dồn toàn bộ tải vào đúng một backend! Ngược lại, reverse proxy Layer 7 (tầng ứng dụng) — như NGINX, Envoy hoặc AWS ALB — kết thúc kết nối TCP/TLS của client, phân tích từng HTTP request và định tuyến riêng rẽ từng request qua các pool kết nối backend dựa trên URL path, header hoặc tải của backend.",
        keyPoints: [
          "L4 (IPVS, NLB, Maglev): chuyển tiếp gói/luồng siêu nhanh; mù trước URL HTTP và dễ bị ghim kết nối HTTP/2 dài hạn.",
          "L7 (Envoy, NGINX, HAProxy chế độ HTTP, ALB): kết thúc TLS, kiểm tra header/URL, hỗ trợ retry từng request và probe sức khỏe phong phú.",
          "Hệ thống production thực tế thường xếp lớp L4 (Maglev/Anycast) phía trước một fleet các proxy L7.",
        ],
      },
      "lb-health-checks-blackhole": {
        heading: "Health Check, Trễ ngưỡng (Hysteresis) và Không định tuyến lỗ đen",
        summary:
          "Probe sức khỏe chủ động phát hiện node sập và loại bỏ chúng trước khi client chịu timeout bất tận, dùng ngưỡng đếm để chống flapping.",
        body: "Nếu một server backend bị sập hoặc treo nhưng vẫn nằm trong DNS hoặc danh sách upstream tĩnh, client sẽ rơi vào 'định tuyến lỗ đen' (blackhole routing) — gửi request vào một IP chết và phải chờ trọn thời gian timeout của client (ví dụ 1800 ms) mới báo lỗi. Health check chủ động giải quyết vấn đề này: Load Balancer định kỳ gửi probe kiểm tra từng đích (ví dụ `GET /healthz` mỗi 250 ms). Để tránh loại nhầm một server khỏe chỉ vì một gói tin rớt thoáng qua ('flapping'), Load Balancer áp dụng cơ chế trễ ngưỡng (hysteresis): yêu cầu `unhealthyThreshold` lần lỗi liên tiếp (ví dụ 2) trước khi đánh dấu node DOWN, và `healthyThreshold` lần thành công liên tiếp (ví dụ 2) trước khi nhận node hồi phục trở lại vòng quay.",
        keyPoints: [
          "Health check chủ động probe `/healthz` theo lịch; kiểm tra thụ động (passive check) theo dõi phản hồi client thật để phát hiện đỉnh 5xx hoặc TCP reset.",
          "Ngưỡng liên tiếp (`unhealthyThreshold = 2`, `healthyThreshold = 2`) cân bằng giữa failover nhanh và tránh dao động giả.",
          "Graceful draining ngừng gửi request mới trước khi tắt một backend để các request đang xử lý kịp hoàn tất trọn vẹn.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Không định tuyến lỗ đen",
    },
    guidedSteps: {
      "lb-step-1": {
        title: "Kiểm chứng định tuyến nhóm khỏe mạnh ở 140 RPS",
        instruction:
          "Khởi chạy mô phỏng ở 140 RPS với cả ba node API khỏe mạnh và quan sát `lb-primary` dò probe và định tuyến đều đặn.",
        recommendedAction:
          "Cho ít nhất 25 request hoàn tất ở 140 RPS và ghi nhận p95 cùng tỷ lệ lỗi cơ sở.",
        observationPrompt:
          "Request đi qua `client-edge -> lb-primary -> api-1/2/3` mượt mà với tỷ lệ lỗi 0% và p95 dưới 80 ms rất nhiều.",
      },
      "lb-step-2": {
        title: "Gây crash một backend và xem Health-Check loại bỏ node",
        instruction:
          "Bật Node Crash trên `api-1` trong khi lưu lượng vẫn ở 140 RPS và xem `lb-primary` ngừng gửi request vào node chết nhanh đến mức nào.",
        recommendedAction:
          "Crash `api-1` và quan sát cửa sổ lỗi thoáng qua ngắn ngủi rồi tự động failover sang `api-2` và `api-3`.",
        observationPrompt:
          "Sau 2 lần lỡ probe health check 250 ms (~500 ms), `lb-primary` loại `api-1` nên các node còn sống gánh 100% lưu lượng mà không gây timeout lỗ đen.",
      },
      "lb-step-3": {
        title: "Khôi phục node và kiểm chứng tái gia nhập theo Hysteresis",
        instruction:
          "Khôi phục `api-1` và quan sát nó quay lại nhóm hoạt động sau khi vượt qua các lần health check liên tiếp.",
        recommendedAction:
          "Gỡ crash cho `api-1` và xác nhận lưu lượng phân bổ lại đều trên cả 3 backend với tỷ lệ lỗi <= 3%.",
        observationPrompt:
          "Ngay khi `api-1` đạt 2 probe thành công liên tiếp, lưu lượng tự cân bằng lại trên cả 3 node mà không làm quá tải host vừa hồi phục.",
      },
    },
    experiments: {
      "lb-exp-single-crash-failover": {
        title: "Sập một backend & Phục hồi Failover",
        hypothesis:
          "Làm sập một backend (`api-2`) ở 140 RPS sẽ chỉ tạo ra một chuyển tiếp failover ngắn trong khi health check loại nó, giữ p95 ở trạng thái ổn định <= 80 ms trên hai node còn lại.",
        controlsToAdjust: ["RPS -> 140", "Node Crash Toggle -> api-2"],
        expectedObservation:
          "Lỗi tăng nhẹ trong cửa sổ phát hiện ~500 ms, sau đó trở về gần 0% khi `api-1` và `api-3` gánh toàn bộ 140 RPS.",
        takeaway:
          "Health check chủ động biến sự cố sập host nghiêm trọng thành sự kiện chuyển mạch ngắn và có giới hạn.",
      },
      "lb-exp-multi-crash-overload": {
        title: "Quá tải khi sập 2 node ở 300 RPS",
        hypothesis:
          "Làm sập đồng thời hai backend khi lưu lượng đang là 300 RPS chỉ để lại một node (năng lực ~165 RPS), gây tràn hàng đợi nghiêm trọng dù health check vẫn hoạt động đúng.",
        controlsToAdjust: ["RPS Preset -> 300", "Node Crash Toggle -> api-2 và api-3"],
        expectedObservation:
          "Health check định tuyến chính xác toàn bộ 300 RPS sang `api-1`, nhưng `api-1` bão hòa ngay lập tức — chứng minh failover không thể thay thế năng lực dự phòng đủ lớn.",
        takeaway:
          "Health check triệt tiêu định tuyến lỗ đen, nhưng các node sống sót vẫn phải có đủ năng lực (hoặc load shedding) để trụ qua lỗi N-2.",
      },
    },
    challenge: {
      title: "Duy trì Failover khỏe mạnh dưới 80 ms p95",
      prompt:
        "Đảm bảo cụm qua Load Balancer hoàn tất ít nhất 25 request với p95 <= 80 ms và tỷ lệ lỗi <= 3% (0.03), ngay cả sau khi đã thử làm sập và khôi phục một backend.",
      hints: [
        "Khi làm sập một node ở 140 RPS, hãy chờ đủ lâu sau khi khôi phục (hoặc giữ >= 2 node chạy) để tỷ lệ lỗi ổn định tụt xuống dưới 3%.",
        "Tránh làm sập chính `lb-primary` hoặc để 2+ backend sập cùng lúc dưới RPS cao.",
      ],
      successMessage:
        "Đã kiểm chứng failover! Health check chủ động đã cô lập node chết gọn gàng và giữ lưu lượng trôi chảy trong ngưỡng SLA.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Bộ sinh lưu lượng",
        role: "Gửi request tới địa chỉ ảo của Load Balancer với ngưỡng timeout 1800 ms.",
        healthyBehavior:
          "Nhận phản hồi dưới 80 ms liền mạch ngay cả khi các backend phía sau LB sập rồi hồi phục.",
        failureMode:
          "Chỉ gặp lỗi 100% tức thì nếu chính `lb-primary` sập hoặc toàn bộ backend đều chết.",
        tuningTip:
          "Cấu hình DNS với TTL ngắn trỏ tới các Load Balancer dự phòng qua nhiều Availability Zone.",
      },
      "lb-primary": {
        label: "L7 Load Balancer",
        role: "Tiếp nhận lưu lượng đến, duy trì danh sách đích hoạt động qua health check 250 ms (unhealthy=2, healthy=2) và chuyển tiếp request.",
        healthyBehavior:
          "Phát hiện backend sập trong vòng ~500 ms và loại chúng khỏi quyết định định tuyến.",
        failureMode:
          "Nếu chu kỳ health check quá chậm (ví dụ 30 giây), node chết biến thành lỗ đen cho hàng nghìn request client trước khi bị loại.",
        tuningTip:
          "Kết hợp probe chủ động với phát hiện bất thường thụ động (ví dụ loại một host sau 3 lỗi 502/503 liên tiếp) để failover dưới 1 giây.",
      },
      "api-1": {
        label: "API Node A",
        role: "Instance backend khỏe mạnh (thời gian xử lý trung bình ~16 ms) trả lời probe `/healthz` và lưu lượng người dùng.",
        healthyBehavior:
          "Trả 200 OK cho health check và xử lý đúng phần lưu lượng của mình.",
        failureMode:
          "Khi bị sập, thất bại 2 probe liên tiếp và bị đánh dấu UNHEALTHY cho tới khi phục hồi.",
        tuningTip:
          "Thiết kế `/healthz` kiểm tra mức độ sẵn sàng thật (kết nối DB/cache) thay vì trả về 200 OK cứng một cách mù quáng.",
      },
      "api-2": {
        label: "API Node B",
        role: "Instance backend thứ hai (thời gian xử lý trung bình ~18 ms) tham gia nhóm đích đang hoạt động.",
        healthyBehavior:
          "Cung cấp năng lực failover liền mạch nếu `api-1` hoặc `api-3` gặp sự cố.",
        failureMode:
          "Trong lúc sập, các request đang xử lý dở đã gửi sang trước khi probe phát hiện sẽ bị lỗi trừ khi được retry an toàn.",
        tuningTip:
          "Trả `Connection: close` hoặc báo hỏng health check trước khi tiến trình thoát (preStop hook) để tắt êm dịu không rớt request.",
      },
      "api-3": {
        label: "API Node C",
        role: "Instance backend thứ ba (thời gian xử lý trung bình ~18 ms) duy trì độ dự phòng của pool.",
        healthyBehavior:
          "Chia tải đều đặn và hấp thụ tải failover mà không bão hòa ở 140 RPS.",
        failureMode:
          "Tràn hàng đợi nếu nhiều node anh em sập đồng thời khi RPS vượt quá năng lực còn lại.",
        tuningTip:
          "Bật làm ấm khởi động chậm (slow-start warmup) cho các node vừa khôi phục nếu chúng phụ thuộc vào JIT hoặc cache nguội.",
      },
    },
    quiz: {
      "lb-q1": {
        conceptTag: "L4 so với L7",
        question:
          "Vì sao Load Balancer Layer 4 (TCP) gặp khó khăn khi cân bằng tải đều qua 10 backend nếu client gửi hàng nghìn request trên một kết nối HTTP/2 hoặc gRPC bền vững duy nhất?",
        explanation:
          "Vì bộ cân bằng L4 không phân tích các khung HTTP/2, nó định tuyến toàn bộ TCP socket tới một backend đã chọn. Một proxy L7 kết thúc socket của client và ghép kênh (multiplex) từng request riêng lẻ qua tất cả backend.",
        options: {
          a: {
            text: "L4 chỉ cân bằng một lần cho mỗi kết nối TCP, nên mọi stream ghép kênh bên trong kết nối đó bị dính chặt vào một backend duy nhất.",
          },
          b: {
            text: "Gói tin HTTP/2 không thể đi qua cổng TCP 80 hoặc 443 xuyên qua bộ định tuyến L4.",
            whyWrong:
              "Bộ định tuyến L4 chuyển tiếp trong suốt bất kỳ luồng TCP nào trên cổng 80/443; vấn đề nằm ở độ mịn cấp kết nối chứ không phải bị chặn cổng.",
          },
          c: {
            text: "Load Balancer L4 cấm mã hóa TLS trên socket của client.",
            whyWrong:
              "Load Balancer L4 truyền qua các byte TLS đã mã hóa một cách trong suốt mà không cần giải mã.",
          },
          d: {
            text: "gRPC tự động tắt toàn bộ health check trên các server backend.",
            whyWrong:
              "gRPC có giao thức kiểm tra sức khỏe riêng và không vô hiệu hóa probe L4.",
          },
        },
      },
      "lb-q2": {
        conceptTag: "Ngưỡng Health Check",
        question:
          "Vì sao các Load Balancer production yêu cầu `unhealthyThreshold >= 2` (và `healthyThreshold >= 2`) thay vì lật trạng thái node chỉ sau một kết quả probe?",
        explanation:
          "Cơ chế trễ ngưỡng (hysteresis) thông qua ngưỡng thành công/thất bại liên tiếp lọc bỏ các lỗi rớt gói đơn lẻ và đảm bảo node đang hồi phục thực sự ổn định trước khi nhận lại toàn tải.",
        options: {
          a: {
            text: "Để ngăn nhiễu mạng thoáng qua ngắn ngủi hoặc một lần dừng GC đơn lẻ gây dao động đóng/mở liên tục trong pool (flapping).",
          },
          b: {
            text: "Vì TCP yêu cầu ít nhất hai gói SYN trước khi phân tích được bất kỳ HTTP GET nào.",
            whyWrong:
              "Bắt tay TCP chỉ dùng một gói SYN; ngưỡng probe là lựa chọn chính sách sức khỏe ở tầng ứng dụng.",
          },
          c: {
            text: "Để cố tình giữ node chết trong vòng quay 60 giây nhằm tiết kiệm CPU.",
            whyWrong:
              "Ngưỡng đếm nhằm tránh báo động giả chứ không phải trì hoãn việc loại node sập thật tới cả phút.",
          },
          d: {
            text: "Vì Round Robin không thể chia tải cho một số lượng server chẵn.",
            whyWrong:
              "Round Robin hoạt động giống hệt nhau với bất kỳ số lượng server khỏe mạnh dương nào.",
          },
        },
      },
      "lb-q3": {
        conceptTag: "Định tuyến lỗ đen",
        question:
          "'Định tuyến lỗ đen' (blackhole routing) trong ngữ cảnh cân bằng tải là gì?",
        explanation:
          "Khi Load Balancer thiếu health check kịp thời hoặc vẫn giữ đích đã sập trong pool, mọi request định tuyến tới đích đó biến mất vào một socket chết cho tới khi hết timeout.",
        options: {
          a: {
            text: "Tiếp tục chuyển tiếp request client tới một IP backend đã chết hoặc bị treo, khiến client bị đứng chờ tới khi timeout.",
          },
          b: {
            text: "Định tuyến các tệp ảnh tĩnh vào S3 bucket thay vì server ứng dụng.",
            whyWrong:
              "Đẩy media tĩnh sang object storage là một tối ưu chuẩn mực, không phải lỗi định tuyến.",
          },
          c: {
            text: "Sử dụng mã hóa TLS 1.3 giữa Load Balancer và nhóm origin.",
            whyWrong:
              "Mã hóa TLS phía backend bảo vệ dữ liệu trên đường truyền và không làm rớt lưu lượng.",
          },
          d: {
            text: "Rút kết nối êm dịu (graceful draining) trước khi triển khai container cuốn chiếu.",
            whyWrong:
              "Rút kết nối giúp tránh rớt request chứ không gây ra lỗ đen.",
          },
        },
      },
      "lb-q4": {
        conceptTag: "SPOF ở Load Balancer",
        question:
          "Bạn đặt ba server API stateless phía sau một node Load Balancer duy nhất (`lb-primary`). Kiến trúc của bạn lúc này đã hết điểm lỗi đơn (SPOF) chưa?",
        explanation:
          "Đặt một Load Balancer duy nhất xóa bỏ SPOF ở tầng app nhưng lại tạo ra SPOF ở tầng proxy. Triển khai production chạy các fleet LB active-active xuyên suốt các Availability Zone.",
        options: {
          a: {
            text: "Chưa — bản thân `lb-primary` trở thành một điểm lỗi đơn trừ khi được ghép cặp với các Load Balancer dự phòng xuyên zone.",
          },
          b: {
            text: "Rồi — Load Balancer chạy bên trong trình duyệt client nên không bao giờ hỏng tập trung.",
            whyWrong:
              "Load Balancer reverse-proxy chạy trên server/thiết bị hạ tầng, không nằm trong trình duyệt người dùng cuối.",
          },
          c: {
            text: "Rồi — vì Round Robin tự động đi vòng qua một Load Balancer bị sập.",
            whyWrong:
              "Round Robin chạy bên trong Load Balancer; nếu tiến trình LB chết, không có gì thực thi logic đó nữa.",
          },
          d: {
            text: "Chưa — vì HTTP cấm có nhiều hơn một backend cho mỗi Load Balancer.",
            whyWrong:
              "Load Balancer quản lý rất nhiều backend bình thường; rủi ro nằm ở chỗ bản thân instance LB chỉ có một.",
          },
        },
      },
      "lb-q5": {
        conceptTag: "Rút kết nối êm dịu",
        question:
          "Trước khi tắt `api-2` cho một đợt triển khai có kế hoạch, trình tự nào giảm thiểu tối đa request người dùng bị rớt?",
        explanation:
          "Graceful draining ngừng phân phối request mới trong khi cho phép các phản hồi đang xử lý kịp hoàn tất, đạt được triển khai cuốn chiếu không rớt request.",
        options: {
          a: {
            text: "Đánh dấu `api-2` đang rút tải (trả lỗi readiness probe), chờ các request đang chạy hoàn tất, rồi mới kết thúc tiến trình.",
          },
          b: {
            text: "Gửi `SIGKILL` ngay lập tức để Load Balancer tự phát hiện sập thông qua timeout.",
            whyWrong:
              "`SIGKILL` tức thì cắt ngang các request đang chạy và rò rỉ lưu lượng lỗ đen cho tới khi health probe báo lỗi.",
          },
          c: {
            text: "Xóa bản ghi DNS trước và tắt server 1 mili-giây sau đó.",
            whyWrong:
              "Cache DNS giữ TTL hàng giây hoặc hàng phút, còn Load Balancer dùng đăng ký target/health check chứ không dùng DNS của client.",
          },
          d: {
            text: "Chuyển Load Balancer từ Round Robin sang Random.",
            whyWrong:
              "Định tuyến ngẫu nhiên vẫn gửi lưu lượng tới `api-2` cho đến khi nó bị hủy đăng ký hoặc đánh dấu không khỏe.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Cloud L7 Ingress Gateways (AWS ALB / Envoy / NGINX)",
        scenario:
          "Kết thúc TLS 1.3 tại biên, kiểm tra route `/api/*` so với `/static/*`, và chạy kiểm tra `/healthz` mỗi vài giây qua các nhóm đích backend.",
        whyItFits:
          "Kết hợp định tuyến L7 theo đường dẫn, ghép kênh kết nối và tự động loại bỏ đích lỗi trong một tầng được quản lý duy nhất.",
      },
      {
        system: "Google Maglev / Linux IPVS (Tầng biên L4)",
        scenario:
          "Đứng trước các proxy L7 trong trung tâm dữ liệu bằng bộ cân bằng gói tin L4 dùng Consistent Hashing thông lượng cực cao.",
        whyItFits:
          "Xử lý tốc độ gói tin thô khổng lồ ở tốc độ đường truyền trước khi bàn giao việc giải mã TLS và định tuyến HTTP cho fleet Envoy L7.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ điểm lỗi đơn ở tầng backend thông qua health check chủ động/thụ động tự động.",
        "Tách rời client khỏi các thay đổi topology backend, deploy cuốn chiếu và biến động IP.",
      ],
      cons: [
        "Thêm một chặng mạng (~2–5 ms) và tiêu tốn CPU proxy tiềm năng (đặc biệt khi kết thúc TLS ở L7).",
        "Một health check cấu hình sai (quá khắt khe hoặc kiểm tra phụ thuộc ngoài thiếu cẩn trọng) có thể vô tình loại sạch toàn bộ fleet.",
      ],
      useWhen:
        "Đứng trước bất kỳ dịch vụ scale ngang nào có từ 2 replica trở lên cần tính sẵn sàng cao, deploy không downtime hoặc kết thúc TLS.",
      avoidWhen:
        "Các lưới RPC nội bộ độ trễ siêu thấp nơi cân bằng tải phía client (ví dụ gRPC lookaside/xDS) loại bỏ hoàn toàn chặng proxy trung gian.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Health check chạy mỗi 250 ms với `unhealthyThreshold = 2` và `healthyThreshold = 2` trên `lb-primary`.",
        "Đường truyền mạng giữa LB và các backend duy trì nhanh (~2–4 ms) không bị phân mảnh bất đối xứng.",
      ],
      limitations: [
        "Mô hình hóa một L7 Load Balancer đơn trừu tượng mà không mô phỏng dự phòng LB active-active hay lan truyền DNS TTL.",
        "Không tách biệt sự khác nhau giữa ghim kết nối TCP L4 và định tuyến từng request L7 bên trong engine gói tin.",
      ],
      disclaimer:
        "Mô hình L7 Load Balancer đơn giản hóa minh họa failover bằng health check và giảm bán kính ảnh hưởng; proxy thực tế còn tinh chỉnh keepalive pool, retry và Circuit Breaker.",
    },
    references: {
      "ref-nginx-http-lb": {
        title: "NGINX Admin Guide — HTTP Load Balancing & Active Health Checks",
        note: "Giải thích pool server upstream, ngưỡng probe sức khỏe và hành vi slow-start trong proxy L7 production.",
      },
      "ref-envoy-health": {
        title: "Envoy Proxy Architecture — Health Checking & Outlier Detection",
        note: "Phân biệt probe sức khỏe chủ động với cơ chế loại bỏ bất thường thụ động theo từng request trong các service proxy hiện đại.",
      },
    },
  },

  // =========================================================================
  // 12. Round Robin
  // =========================================================================
  "t2-12-round-robin": {
    title: "Round Robin",
    subtitle:
      "Công bằng xoay vòng khi các backend giống nhau — và lệch độ trễ đuôi khi một node chậm đi",
    summary:
      "Khảo sát thuật toán định tuyến Round Robin kinh điển: phân phối xoay vòng tất định O(1) xuất sắc trên các fleet đồng nhất, và chứng kiến vì sao đếm bằng nhau một cách mù quáng lại làm độ trễ p95 tăng vọt khi một backend gặp chậm do GC hoặc hàng xóm ồn ào.",
    learningObjectives: [
      "Lần vết cách Round Robin xoay vòng tuần tự qua các backend khỏe mạnh mà hầu như không cần lưu trạng thái ngoài một con trỏ.",
      "Chứng minh vì sao Round Robin giả định năng lực phần cứng giống hệt nhau và độ trễ mỗi request đồng đều.",
      "Quan sát cách một node suy giảm 'chậm/GC' duy nhất nhận 1/3 lưu lượng lại làm hỏng p95 và p99 toàn cụm dưới Round Robin mù quáng.",
    ],
    theorySections: {
      "rr-mechanics": {
        heading: "Phân phối xoay vòng: Đơn giản, Nhanh, Stateless",
        summary:
          "Round Robin xoay qua danh sách đích khỏe mạnh từng request một với chi phí thao tác O(1).",
        body: "Round Robin là thuật toán cân bằng tải mặc định trong NGINX, Kubernetes Services (iptables/IPVS) và nhiều reverse proxy vì lý do chính đáng. Bộ cân bằng chỉ giữ một con trỏ chỉ mục `i = (i + 1) mod N` trên danh sách N server khỏe mạnh: request 1 vào `api-1`, request 2 vào `api-2`, request 3 vào `api-3`, và request 4 quay vòng về `api-1`. Khác với định tuyến băm (hash) hay kiểm tra hàng đợi động, Round Robin tốn bộ nhớ không đáng kể, gần như không tốn CPU trên mỗi request và đảm bảo cân bằng tuyệt đối số lượng request qua các replica.",
        keyPoints: [
          "Công bằng chính xác về số lượng: mỗi server khỏe mạnh nhận đúng 1/N tổng số request đến.",
          "Không cần phản hồi nào từ backend ngoài trạng thái health check nhị phân UP/DOWN.",
          "Lý tưởng khi các backend chạy phần cứng giống hệt nhau và request có thời gian thực thi đồng đều, phương sai thấp.",
        ],
      },
      "rr-blindness-to-skew": {
        heading: "Điểm mù: Số lượng Request bằng nhau ≠ Khối lượng việc bằng nhau",
        summary:
          "Round Robin phớt lờ độ trễ backend, độ sâu hàng đợi và năng lực CPU không đồng nhất.",
        body: "Sự công bằng về số đếm request bị phá vỡ trong hai thực tế production phổ biến. Thứ nhất, nếu `api-2` gặp chậm do garbage collection của JVM/Go, giảm xung nhiệt (thermal throttling) hay hàng xóm ồn ào trên cloud — chậm từ 18 ms lên 115 ms — nó vẫn vượt qua được probe `/healthz` cơ bản và vẫn nhận 33% toàn bộ lưu lượng! Ở 120 RPS, gửi 40 RPS vào một node có 3 slot ở 115 ms chỉ thoát được tối đa ~26 RPS sẽ làm tràn hàng đợi của `api-2` trong khi hai node anh em nhanh là `api-1` và `api-3` gần như nhàn rỗi. Vì 33% request chạm vào node chậm, độ trễ p95 toàn cụm tăng vọt dữ dội. Thứ hai, nếu chi phí request chênh lệch lớn (1 ms health check so với 500 ms xuất PDF), một node có thể kém may mắn gom toàn bộ request nặng vào cùng lúc.",
        keyPoints: [
          "Một node chậm duy nhất nhận 1/3 lưu lượng sẽ trực tiếp thống trị các phân vị p95 và p99.",
          "Health check nhị phân hiếm khi bắt được 'lỗi xám' (gray failure — phản hồi chậm nhưng vẫn trả về 200 OK).",
          "Cách giảm thiểu gồm cô lập node suy giảm, chuyển sang Weighted Round Robin cho chênh lệch năng lực tĩnh, hoặc Least Connections cho chậm đột xuất động.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "strategy = round_robin",
    },
    guidedSteps: {
      "rr-step-1": {
        title: "Quan sát độ lệch của Round Robin mù quáng ở 120 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 120 RPS với Strategy = `round_robin` và theo dõi `api-2` (API Node B Slow/GC, trung bình ~115 ms).",
        recommendedAction:
          "Quan sát độ sâu hàng đợi và số slot bận của `api-2` so với `api-1` và `api-3` ở 120 RPS.",
        observationPrompt:
          "Round Robin vẫn tiếp tục gửi 1/3 (~40 RPS) vào `api-2` dù `api-2` chỉ giải phóng được ~26 RPS, đẩy p95 vọt xa khỏi 120 ms và gây rớt request.",
      },
      "rr-step-2": {
        title: "So sánh hành vi với Least Connections (Thử nghiệm)",
        instruction:
          "Tạm chuyển Strategy sang `least_connections` ở 120 RPS để xem định tuyến nhận biết hàng đợi đối xử với node chậm ra sao, rồi chuyển lại `round_robin`.",
        recommendedAction:
          "Bật thử `least_connections`, đối chiếu p95, rồi quay về `round_robin` để làm thử thách.",
        observationPrompt:
          "Hãy thấy rõ `round_robin` thiếu phản hồi hàng đợi, trong khi các chiến lược động tự động bỏ đói node chậm.",
      },
      "rr-step-3": {
        title: "Vượt thử thách Round Robin bằng cô lập hoặc kiểm soát tải",
        instruction:
          "Giữ Strategy cố định là `round_robin`, triệt tiêu bão hòa ở node chậm bằng cách cô lập (crash/drain) node `api-2` đang lỗi xám để các node nhanh gánh tải, hoặc hạ RPS xuống mức an toàn.",
        recommendedAction:
          "Đặt Strategy = `round_robin`, cô lập `api-2` chậm (hoặc giảm RPS xuống 60 để kiểm tra), và xác nhận p95 <= 120 ms với tỷ lệ lỗi <= 2%.",
        observationPrompt:
          "Ngay khi `api-2` suy giảm bị gỡ khỏi vòng Round Robin, `api-1` và `api-3` phục vụ 120 RPS ở mức p95 ~20–30 ms!",
      },
    },
    experiments: {
      "rr-exp-gray-failure": {
        title: "Khuếch đại Gray Failure dưới Round Robin",
        hypothesis:
          "Ở 120 RPS với `round_robin` và cả 3 node cùng chạy, node chậm duy nhất `api-2` (~115 ms) sẽ bão hòa trần 26 RPS của nó và kéo p95 toàn fleet vượt xa 120 ms.",
        controlsToAdjust: ["Strategy -> round_robin", "RPS -> 120"],
        expectedObservation:
          "`api-1` và `api-3` chỉ bận dưới 30%, trong khi `api-2` kịch trần 100% concurrency, lấp đầy hàng đợi 12 slot, làm rớt request và phá hỏng p95.",
        takeaway:
          "Round Robin không thể tự phát hiện lỗi xám (node chậm nhưng vẫn sống).",
      },
      "rr-exp-isolate-slow-node": {
        title: "Khắc phục: Gỡ bỏ node bị suy giảm",
        hypothesis:
          "Đưa `api-2` đang suy giảm ra khỏi vòng phục vụ ở 120 RPS dưới `round_robin` sẽ hạ p95 ổn định xuống dưới 50 ms trên hai node nhanh khỏe mạnh.",
        controlsToAdjust: [
          "Strategy -> round_robin",
          "RPS -> 120",
          "Node Crash Toggle -> api-2",
        ],
        expectedObservation:
          "Sau khi health check loại `api-2`, `api-1` và `api-3` mỗi máy xử lý 60 RPS (~35% công suất), kéo p95 xuống dưới 40 ms.",
        takeaway:
          "Nghịch lý là mất đi một node đang suy giảm lại cải thiện độ trễ toàn cụm dưới Round Robin — đó là lý do outlier detection và health check nhận biết độ trễ rất quan trọng.",
      },
    },
    challenge: {
      title: "Kiểm soát độ lệch Round Robin dưới 120 ms p95",
      prompt:
        "Giữ nguyên Strategy = `round_robin` và hoàn tất ít nhất 25 request với p95 <= 120 ms và tỷ lệ lỗi <= 2% (0.02), bất chấp `api-2` đang chạy chậm.",
      hints: [
        "Thử thách yêu cầu `strategy = round_robin`, vì vậy đừng để nguyên ở `least_connections`.",
        "Nếu cả 3 node đều bật ở 120 RPS, `api-2` nhận 40 RPS (> năng lực 26 RPS) và vi phạm SLA. Hãy cô lập/drain `api-2` chậm (chờ trạng thái ổn định) hoặc vặn RPS xuống 60 để kiểm chứng!",
      ],
      successMessage:
        "Đạt SLA Round Robin! Bạn đã tận mắt thấy cách một node lỗi xám làm méo mó Round Robin và cách quản lý năng lực/cô lập giúp khôi phục độ trễ đuôi khỏe mạnh.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Bộ sinh lưu lượng",
        role: "Phát request với tốc độ đều; chịu phương sai độ trễ lớn mỗi khi 1 trong 3 request rơi trúng `api-2` chậm.",
        healthyBehavior:
          "Nhận phản hồi nhanh ~22 ms khi được định tuyến sang `api-1` hoặc `api-3`.",
        failureMode:
          "Các phân vị đuôi (p95) nổ tung vì 33% lưu lượng gánh thời gian xử lý 115 ms của `api-2` cộng thêm thời gian chờ hàng đợi.",
        tuningTip:
          "Theo dõi p95 theo từng backend, đừng chỉ xem trung bình toàn fleet, để phát hiện ngay lập tức lỗi xám ở từng node.",
      },
      "lb-primary": {
        label: "L7 Load Balancer",
        role: "Xoay vòng cứng nhắc `api-1 -> api-2 -> api-3` dưới Round Robin mà không kiểm tra thời gian phản hồi hay độ sâu hàng đợi đang có.",
        healthyBehavior:
          "Mang lại tỷ lệ phân phối request 1:1:1 chính xác trên các đích khỏe mạnh với chi phí CPU tối thiểu.",
        failureMode:
          "Vẫn tiếp tục bơm 1/3 toàn bộ lưu lượng vào một node suy giảm miễn là `/healthz` còn trả 200 OK.",
        tuningTip:
          "Ghép Round Robin với phát hiện bất thường độ trễ thụ động hoặc nâng cấp lên Least Connections cho các tải không đoán trước được.",
      },
      "api-1": {
        label: "API Node A",
        role: "Node nhanh khỏe mạnh (3 slot, độ trễ trung bình ~16 ms) đủ sức gánh ~185 RPS.",
        healthyBehavior:
          "Chạy rất nhẹ tải ở mức 120 RPS toàn cụm trong khi Round Robin kìm hãm nó ở 40 RPS.",
        failureMode:
          "Không thể tự động gánh thêm việc dưới Round Robin trừ khi `api-2` bị đánh dấu không khỏe.",
        tuningTip:
          "Chú ý rằng các node nhanh có thể nhàn rỗi tới 75% trong khi một node anh em chậm duy nhất làm rớt request!",
      },
      "api-2": {
        label: "API Node B (Chậm/GC)",
        role: "Node suy giảm chịu độ trễ xử lý trung bình ~115 ms (ví dụ hàng xóm ồn ào hoặc dừng GC nặng) với 3 slot (trần ~26 RPS).",
        healthyBehavior:
          "Chỉ tránh được xếp hàng khi nhận <= ~20 RPS.",
        failureMode:
          "Ở 120+ RPS dưới Round Robin (phần chia 40+ RPS), hàng đợi của nó bão hòa hoàn toàn, gây rớt request và đỉnh đuôi p95 khổng lồ.",
        tuningTip:
          "Loại bỏ tự động các node lỗi xám khỏi pool bằng Circuit Breaker hoặc phát hiện bất thường 5xx/độ trễ thụ động.",
      },
      "api-3": {
        label: "API Node C",
        role: "Node nhanh khỏe mạnh (3 slot, độ trễ trung bình ~18 ms) tương đương `api-1`.",
        healthyBehavior:
          "Hoàn thành request nhanh chóng với tồn đọng hàng đợi gần bằng 0.",
        failureMode:
          "Bị khai thác dưới mức công suất khi `api-2` quá tải vì Round Robin không hề biết tốc độ backend.",
        tuningTip:
          "Nếu các instance backend khác nhau cố định về tốc độ phần cứng thay vì GC thoáng qua, hãy dùng Weighted Round Robin.",
      },
    },
    quiz: {
      "rr-q1": {
        conceptTag: "Giả định của Round Robin",
        question:
          "Trong điều kiện nào thì Round Robin thuần túy mang lại sự phân phối tải gần như tối ưu?",
        explanation:
          "Số lượng request bằng nhau chỉ quy đổi thành mức sử dụng server bằng nhau khi năng lực backend và chi phí mỗi request gần như đồng nhất.",
        options: {
          a: {
            text: "Khi tất cả server backend có năng lực phần cứng giống hệt nhau và các request mất thời gian xử lý tương đối đồng đều.",
          },
          b: {
            text: "Khi một server có số core CPU nhiều gấp 4 lần các server còn lại.",
            whyWrong:
              "Khi năng lực CPU bất đối xứng, Round Robin không trọng số làm quá tải server nhỏ trong khi bỏ đói server lớn.",
          },
          c: {
            text: "Khi chi phí request dao động ngẫu nhiên từ 2 ms trúng cache tới 10 giây chuyển mã video.",
            whyWrong:
              "Thời lượng request lệch lớn gây ùn tắc hàng đợi không đều dưới cơ chế đếm xoay vòng mù quáng.",
          },
          d: {
            text: "Khi người dùng yêu cầu gắn kết session trong bộ nhớ cục bộ trên một backend duy nhất.",
            whyWrong:
              "Round Robin cố tình xoay qua các backend khác nhau ở các request liên tiếp, phá vỡ session affinity cục bộ.",
          },
        },
      },
      "rr-q2": {
        conceptTag: "Độ trễ đuôi do lỗi xám",
        question:
          "Trong nhóm Round Robin 3 node, hai node phản hồi trong 15 ms và một node suy giảm (`api-2`) phản hồi trong 115 ms. Vì sao độ trễ p95 toàn fleet lại phản ánh `api-2` chứ không phải các node nhanh 15 ms?",
        explanation:
          "Gửi 1/3 (33.3%) request vào một node chậm đồng nghĩa vượt xa ngưỡng 5% phản hồi chậm, kéo thẳng p95 và p99 lên cao.",
        options: {
          a: {
            text: "33% tổng số request vẫn chạm vào `api-2`, dễ dàng vượt xa ngưỡng 5% chậm nhất mà p95 đo lường.",
          },
          b: {
            text: "Round Robin ép `api-1` và `api-3` phải chờ `api-2` rồi mới được trả lời.",
            whyWrong:
              "Các node nhanh không đồng bộ chờ `api-2`; p95 tổng hợp tất cả độ trễ request trên toàn bộ fleet.",
          },
          c: {
            text: "p95 được định nghĩa là độ trễ tối thiểu của 5% request nhanh nhất.",
            whyWrong:
              "p95 là phân vị thứ 95 (ngưỡng 5% chậm nhất), không phải 5% nhanh nhất.",
          },
          d: {
            text: "Round Robin tự động nhân đôi lưu lượng gửi vào node chậm nhất.",
            whyWrong:
              "Round Robin gửi phần chia đều 1/3 cho mỗi đích khỏe mạnh, không nhân đôi cho node chậm nhất.",
          },
        },
      },
      "rr-q3": {
        conceptTag: "Toán năng lực Round Robin",
        question:
          "`api-2` có 3 slot worker đồng thời và mất ~115 ms mỗi request. Điều gì xảy ra khi bộ cân bằng Round Robin 3 node gửi tổng cộng 120 RPS?",
        explanation:
          "3 slot / 0.115 s ≈ 26.1 RPS tốc độ giải phóng tối đa. Nhận 1/3 của 120 RPS (40 RPS) vượt quá năng lực >50%, làm bão hòa hàng đợi của `api-2`.",
        options: {
          a: {
            text: "`api-2` nhận 40 RPS so với năng lực ~26 RPS, làm đầy hàng đợi và đánh rớt request.",
          },
          b: {
            text: "`api-2` nhận toàn bộ 120 RPS trong khi `api-1` và `api-3` đứng yên hoàn toàn.",
            whyWrong:
              "Round Robin chia đều 120 RPS thành 40 RPS mỗi node trên 3 đích khỏe mạnh.",
          },
          c: {
            text: "`api-2` tự động scale năng lực lên 120 RPS vì Round Robin kỳ vọng tính đối xứng.",
            whyWrong:
              "Chiến lược định tuyến không làm thay đổi tốc độ CPU vật lý hay concurrency worker của server.",
          },
          d: {
            text: "Cả ba node dùng chung một hàng đợi FIFO hợp nhất bên trong `api-2`.",
            whyWrong:
              "Mỗi node backend có tiến trình và hàng đợi cô lập riêng.",
          },
        },
      },
      "rr-q4": {
        conceptTag: "Lỗi xám (Gray Failure)",
        question:
          "Vì sao kiểm tra `/healthz` cơ bản của Load Balancer không lập tức loại bỏ `api-2` đang chậm?",
        explanation:
          "Lỗi xám (độ trễ cao do GC, tranh chấp đĩa hoặc bóp CPU) thường vẫn qua được probe kiểm tra sự sống đơn giản. Cần outlier detection hoặc định tuyến nhận biết hàng đợi để bảo vệ độ trễ đuôi.",
        options: {
          a: {
            text: "Một node chậm vẫn có thể trả HTTP 200 OK cho các probe `/healthz` nhẹ trong thời gian timeout của probe ('lỗi xám').",
          },
          b: {
            text: "Health check tự động bị tắt bất cứ khi nào chọn Round Robin.",
            whyWrong:
              "Round Robin dựa vào health check để biết những node nào đang nằm trong vòng hoạt động.",
          },
          c: {
            text: "Load Balancer chỉ chạy health check mỗi tuần một lần.",
            whyWrong:
              "Health check chủ động chạy theo chu kỳ dưới 1 giây hoặc vài giây (250 ms trong bài lab này).",
          },
          d: {
            text: "HTTP 200 OK có nghĩa là server có độ sâu hàng đợi vô hạn.",
            whyWrong:
              "200 OK trên `/healthz` chỉ báo hiệu tiến trình có phản hồi; nó không cấp năng lực vô hạn.",
          },
        },
      },
      "rr-q5": {
        conceptTag: "Độ phức tạp Round Robin",
        question:
          "Độ phức tạp thời gian định tuyến mỗi request của Round Robin bên trong Load Balancer có N backend khỏe mạnh là bao nhiêu?",
        explanation:
          "Round Robin chỉ đơn giản tăng một con trỏ duy nhất theo modulo số lượng backend đang hoạt động, đạt thời gian O(1) và trạng thái O(1).",
        options: {
          a: {
            text: "O(1) — tăng một chỉ mục xoay vòng theo modulo N.",
          },
          b: {
            text: "O(N log N) — sắp xếp lại toàn bộ hàng đợi backend ở mỗi request.",
            whyWrong:
              "Round Robin không bao giờ kiểm tra hay sắp xếp hàng đợi của backend.",
          },
          c: {
            text: "O(N²) — phát quảng bá mỗi request tới tất cả N backend và chọn máy trả lời đầu tiên.",
            whyWrong:
              "Phát quảng bá mọi request tới tất cả backend là thực thi hedged/nhân bản, không phải Round Robin.",
          },
          d: {
            text: "O(log K) — tìm kiếm nhị phân trên vòng băm nhất quán gồm K node ảo.",
            whyWrong:
              "Tìm kiếm trên vòng các node ảo mô tả Consistent Hashing, không phải Round Robin.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Dịch vụ Kubernetes ClusterIP đồng nhất (kube-proxy / IPVS)",
        scenario:
          "Phân phối các lời gọi REST microservice nội bộ qua các Pod giống hệt nhau với giới hạn tài nguyên đồng đều (`requests: 2 CPU, 4 GiB`).",
        whyItFits:
          "Các container đồng nhất với payload RPC đồng đều đạt được mức sử dụng cân bằng ở chi phí định tuyến gần như bằng không.",
      },
      {
        system: "DNS Round Robin cho các điểm truy cập CDN / Edge",
        scenario:
          "Trả về nhiều bản ghi A/AAAA theo thứ tự xoay vòng để trải đều các kết nối client ban đầu qua các IP Load Balancer theo vùng.",
        whyItFits:
          "Các DNS server stateless có thể xoay danh sách IP mà không cần biết số lượng kết nối trực tiếp trên backend.",
      },
    ],
    tradeOffs: {
      pros: [
        "Chi phí phân phối O(1) mà không cần theo dõi telemetry theo từng backend.",
        "Đảm bảo số lượng request bằng nhau một cách tất định trên các backend đồng nhất.",
      ],
      cons: [
        "Mù trước tình trạng chậm server, khoảng dừng GC, phần cứng không đồng nhất và chi phí request biến thiên.",
        "Thiếu gắn kết session hoặc key, làm giảm tỷ lệ trúng cache cục bộ trên từng node.",
      ],
      useWhen:
        "Các backend chạy trên phần cứng đồng đều, thời gian thực thi request ngắn ổn định và có outlier detection xử lý node chậm.",
      avoidWhen:
        "Các server có kích thước CPU/RAM không đều (dùng Weighted Round Robin), request có độ trễ dao động lớn hoặc dừng GC (dùng Least Connections), hoặc cần gắn kết cache stateful (dùng Consistent Hashing).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Node `api-2` được cố ý cấu hình ở trạng thái chậm-GC suy giảm (trung bình ~115 ms) trong khi `api-1` (~16 ms) và `api-3` (~18 ms) chạy nhanh.",
        "Lưu lượng đến đều đặn và `lb-primary` chỉ kiểm tra sự sống cơ bản mà không có cơ chế loại bỏ bất thường độ trễ thụ động.",
      ],
      limitations: [
        "Không mô hình hóa hedged request hay retry suy đoán phía client giúp giảm độ trễ đuôi trong các hệ thống như Google Search.",
        "Giả định phân phối thời gian phục vụ tĩnh thay vì các đỉnh GC ngắn hạn tự phục hồi.",
      ],
      disclaimer:
        "Kịch bản lỗi xám mô phỏng nhằm nhấn mạnh lý do công bằng số đếm khác với công bằng độ trễ; các proxy thực tế thường kết hợp thêm loại bỏ bất thường thụ động lên trên Round Robin.",
    },
    references: {
      "ref-dean-tail-2013": {
        title: "The Tail at Scale",
        note: "Bài báo kinh điển giải thích cách từng replica chậm đơn lẻ khuếch đại độ trễ p95/p99 và cách định tuyến nhận biết tải/hedging khắc phục nó.",
      },
      "ref-haproxy-rr": {
        title: "HAProxy Configuration Manual — Balance Algorithms (`roundrobin`)",
        note: "Tài liệu về cơ chế Round Robin tĩnh và động cùng lý do các workload không đồng nhất hoặc sống lâu thúc đẩy chiến lược có trọng số hoặc theo kết nối.",
      },
    },
  },

  // =========================================================================
  // 13. Weighted Round Robin
  // =========================================================================
  "t2-13-weighted-round-robin": {
    title: "Weighted Round Robin (Round Robin có trọng số)",
    subtitle:
      "Điều phối lưu lượng theo tỷ lệ qua các kích thước instance hỗn hợp và rollout canary mượt mà",
    summary:
      "Tìm hiểu cách Weighted Round Robin căn chỉnh tỷ trọng lưu lượng với năng lực server không đồng đều, vì sao dồn cục có trọng số ngây thơ làm hại hàng đợi so với Smooth Weighted Round Robin (SWRR), và cách trọng số giúp triển khai canary an toàn.",
    learningObjectives: [
      "Tính toán phân bổ lưu lượng theo tỷ lệ qua các node không đồng nhất (ví dụ trọng số 4:1:1) để mức sử dụng được cân bằng trên phần cứng hỗn hợp.",
      "So sánh tình trạng bão hòa ở instance nhỏ dưới Round Robin không trọng số với việc khớp tải của Weighted Round Robin.",
      "Giải thích vì sao Smooth Weighted Round Robin (phân phối xen kẽ) ngăn ngừa vi-bùng nổ (micro-burst) so với phân phối khối tuần tự ngây thơ.",
    ],
    theorySections: {
      "wrr-proportional-capacity": {
        heading: "Khớp tỷ lệ lưu lượng với phần cứng không đồng nhất",
        summary:
          "Weighted Round Robin gán trọng số tĩnh tỷ lệ thuận với concurrency của server để các instance nhỏ không bị đè bẹp bởi định tuyến chia đều.",
        body: "Các fleet production hiếm khi đồng nhất mãi mãi. Bạn có thể pha trộn các instance 16-vCPU đời mới với máy 4-vCPU đời cũ, ghép host bare-metal với VM bùng nổ, hoặc chỉ gửi 5% lưu lượng sang một instance canary vừa deploy. Trong topology bài lab này, `api-1` là Large Node (6 slot concurrency, trọng số 4), trong khi `api-2` và `api-3` là Small Node (2 slot concurrency mỗi máy, trọng số 1). Dưới Round Robin không trọng số ở 280 RPS, mỗi node nhận ~93 RPS — đẩy các node nhỏ 2-slot sát ngưỡng bão hòa (~84% bận) trong khi node lớn 6-slot chạy nhàn hạ ở ~25% công suất! Chuyển sang `weighted_round_robin` (4:1:1) gửi 4/6 (~67%) vào `api-1` và 1/6 (~16.7%) mỗi máy vào `api-2` và `api-3`, hài hòa mức sử dụng và giảm độ trễ p95.",
        keyPoints: [
          "Công thức trọng số: đặt trọng số node tỷ lệ thuận với năng lực bền vững (ví dụ số vCPU hoặc RPS tối đa đo được).",
          "Ở 280 RPS với trọng số 4:1:1, `api-1` nhận ~187 RPS (6 slot) và `api-2`/`api-3` nhận ~47 RPS mỗi máy (2 slot).",
          "Cũng hỗ trợ rollout canary an toàn (ví dụ 95:5) và dịch chuyển lưu lượng dần dần khi chuyển đổi blue-green.",
        ],
      },
      "wrr-smooth-vs-naive": {
        heading: "Trọng số khối ngây thơ so với Smooth Weighted Round Robin (SWRR)",
        summary:
          "Gửi tất cả W request liên tiếp vào một server tạo ra vi-bùng nổ; Smooth WRR xen kẽ các lựa chọn một cách đều đặn.",
        body: "Một cách cài đặt ngây thơ của Weighted Round Robin với trọng số `(A=4, B=1, C=1)` sẽ phát `{A, A, A, A, B, C}` — bắn bốn request liên tiếp dồn cục vào `A`. Với các trọng số lớn như `(50, 10, 10)`, WRR ngây thơ bắn 50 request liền mạch thẳng vào `A`, tạo ra các đỉnh hàng đợi nhân tạo! NGINX và Envoy tránh điều này bằng Smooth Weighted Round Robin (SWRR): ở mỗi bước, mỗi server cộng trọng số cấu hình vào biến chạy `current_weight`, server có điểm cao nhất được chọn, rồi tổng trọng số được trừ khỏi điểm của nó. Với `(4, 1, 1)`, SWRR cho ra `{A, B, A, C, A, A}` hoặc `{A, A, B, A, C, A}` — rải đều các lượt điều phối theo thời gian.",
        keyPoints: [
          "WRR ngây thơ gom các request liên tiếp vào node trọng số cao, thổi phồng độ sâu hàng đợi vi-bùng nổ.",
          "Smooth WRR xen kẽ các lựa chọn xuyên suốt chu kỳ nhưng vẫn bảo toàn chính xác tỷ lệ trọng số dài hạn.",
          "Giới hạn: trọng số tĩnh không thể tự động thích nghi nếu một node trọng số cao bất ngờ chậm đi do GC hoặc giảm xung nhiệt.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Weighted p95 <= 65ms",
    },
    guidedSteps: {
      "wrr-step-1": {
        title: "Kiểm chứng phân bổ theo tỷ lệ ở 160 RPS",
        instruction:
          "Chạy mô phỏng với chiến lược mặc định `weighted_round_robin` ở 160 RPS và xem `api-1` (Large Node w=4) gánh xấp xỉ hai phần ba lượng request.",
        recommendedAction:
          "Quan sát concurrency đang hoạt động và tỷ phần request qua `api-1`, `api-2` và `api-3`.",
        observationPrompt:
          "Vì `api-1` có 6 slot worker và trọng số 4, nó hấp thụ lượng lưu lượng gấp ~4 lần mỗi node 2-slot trong khi giữ mọi hàng đợi gần bằng 0.",
      },
      "wrr-step-2": {
        title: "Phơi bày nút thắt node nhỏ bằng Round Robin không trọng số ở 280 RPS",
        instruction:
          "Tăng lưu lượng lên 280 RPS và chuyển Strategy sang `round_robin` để quan sát điều gì xảy ra khi một fleet không đồng nhất phớt lờ kích thước node.",
        recommendedAction:
          "Chọn RPS = 280 và Strategy = `round_robin`; quan sát `api-2` và `api-3` bão hòa.",
        observationPrompt:
          "Ở 280 RPS, Round Robin không trọng số đẩy ~93 RPS lên các node 2-slot (trần ~111 RPS), làm tăng vọt độ sâu hàng đợi và p95 trong khi `api-1` vẫn dư tải.",
      },
      "wrr-step-3": {
        title: "Khôi phục SLA với Weighted Round Robin ở 280 RPS",
        instruction:
          "Chuyển Strategy lại `weighted_round_robin` ở 280 RPS (hoặc 160 RPS) và để ít nhất 25 request hoàn tất.",
        recommendedAction:
          "Đặt Strategy = `weighted_round_robin` và xác nhận p95 <= 65 ms với tỷ lệ lỗi <= 2%.",
        observationPrompt:
          "Lưu lượng dồn theo tỷ lệ vào `api-1` (~187 RPS trên năng lực 375 RPS), giải phóng `api-2`/`api-3` (~47 RPS mỗi máy) và kéo p95 xuống dưới 65 ms!",
      },
    },
    experiments: {
      "wrr-exp-unweighted-vs-weighted": {
        title: "Không trọng số so với Có trọng số dưới 280 RPS",
        hypothesis:
          "Ở 280 RPS, chuyển từ `round_robin` sang `weighted_round_robin` (4:1:1) sẽ hạ mức sử dụng ở node nhỏ từ ~84% xuống ~42% và kéo p95 xuống thấp hơn nhiều so với 65 ms.",
        controlsToAdjust: [
          "RPS Preset -> 280",
          "Strategy -> round_robin, rồi weighted_round_robin",
        ],
        expectedObservation:
          "Dưới `round_robin`, `api-2` và `api-3` xếp hàng sâu và làm p95 tăng vọt; dưới `weighted_round_robin`, cả ba node chia sẻ mức sử dụng thoải mái dưới 55%.",
        takeaway:
          "Đặt trọng số tỷ lệ khai thác được trọn vẹn tổng năng lực của các fleet hỗn hợp kích thước.",
      },
      "wrr-exp-large-node-loss": {
        title: "Mất node có trọng số cao",
        hypothesis:
          "Làm sập `api-1` (w=4, 6 slot) ở 280 RPS chỉ để lại tổng cộng 4 slot trên `api-2` và `api-3` (tối đa ~222 RPS), gây quá tải ngay cả khi dùng Weighted Round Robin.",
        controlsToAdjust: ["RPS Preset -> 280", "Node Crash Toggle -> api-1"],
        expectedObservation:
          "Khi node 'cá voi' chiếm 60% năng lực gặp sự cố, các node nhỏ còn lại không thể gánh 280 RPS và bắt đầu đánh rớt request tràn.",
        takeaway:
          "Tránh dồn >50% năng lực fleet vào một instance khổng lồ duy nhất; trọng số mất cân đối làm khuếch đại bán kính ảnh hưởng của một node đơn.",
      },
    },
    challenge: {
      title: "Khớp năng lực không đồng nhất dưới 65 ms p95",
      prompt:
        "Vận hành fleet hỗn hợp năng lực bằng `weighted_round_robin` sao cho ít nhất 25 request hoàn tất với p95 <= 65 ms và tỷ lệ lỗi <= 2%.",
      hints: [
        "Đảm bảo Strategy đang đặt là `weighted_round_robin` và cả ba node đều khỏe mạnh.",
        "Thử nghiệm 280 RPS để chứng minh Weighted Round Robin bảo toàn p95 <= 65 ms ngay cả ở mức mà Round Robin không trọng số bị suy giảm.",
      ],
      successMessage:
        "Đã cân bằng năng lực theo trọng số! Định tuyến tỷ lệ mượt mà giữ cả node lớn 6-slot lẫn các node nhỏ 2-slot nằm gọn trong ngân sách độ trễ.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Bộ sinh lưu lượng",
        role: "Gửi lưu lượng tải hỗn hợp ổn định (mặc định 160 RPS, đỉnh 280 RPS) về phía fleet không đồng nhất.",
        healthyBehavior:
          "Nhận độ trễ p95 ổn định dưới 65 ms bất kể request rơi vào node lớn hay node nhỏ.",
        failureMode:
          "Chịu các đỉnh độ trễ đuôi nếu định tuyến không trọng số làm quá tải `api-2` và `api-3`.",
        tuningTip:
          "Thử nghiệm các preset lưu lượng đỉnh (`280 RPS`) với cả hai chiến lược để thấy rõ sự phân kỳ.",
      },
      "lb-primary": {
        label: "L7 Load Balancer",
        role: "Thực thi Weighted Round Robin (`4:1:1`) để gửi 2/3 request vào `api-1` và 1/6 mỗi máy vào `api-2` và `api-3`.",
        healthyBehavior:
          "Xen kẽ mượt mà các lượt gửi có trọng số cao mà không dồn cục thành khối vào `api-1`.",
        failureMode:
          "Trọng số tĩnh không tự điều chỉnh nếu `api-1` bất ngờ bị bóp CPU.",
        tuningTip:
          "Cập nhật trọng số tự động qua metadata của instance (ví dụ số vCPU) khi vận hành các dòng instance hỗn hợp.",
      },
      "api-1": {
        label: "Node Lớn (w=4)",
        role: "Instance năng lực cao với 6 slot concurrency (trung bình ~16 ms, năng lực ~375 RPS) cấu hình trọng số 4.",
        healthyBehavior:
          "Gánh 66.7% tải của fleet một cách thoải mái quanh mức ~50% công suất ở 280 RPS.",
        failureMode:
          "Tạo ra bán kính ảnh hưởng lớn bất cân xứng nếu sập vì nó nắm giữ tới 60% tổng số slot của cụm.",
        tuningTip:
          "Ghép các instance trọng số cao với ít nhất một máy anh em cùng kích thước để mất một máy không làm chết đói các node nhỏ.",
      },
      "api-2": {
        label: "API Node B",
        role: "Instance nhỏ hơn với 2 slot concurrency (trung bình ~18 ms, năng lực ~111 RPS) cấu hình trọng số 1.",
        healthyBehavior:
          "Giữ quanh ~42% công suất ở 280 RPS khi được giới hạn ở 1/6 lưu lượng (~47 RPS).",
        failureMode:
          "Nhanh chóng bão hòa và tràn hàng đợi dưới Round Robin không trọng số ở 280 RPS (~93 RPS).",
        tuningTip:
          "Giữ trọng số tỷ lệ thuận với thông lượng đo được thực tế, không chỉ dựa vào dung lượng RAM thô.",
      },
      "api-3": {
        label: "Node Nhỏ (w=1)",
        role: "Instance nhỏ thứ hai với 2 slot concurrency (trung bình ~18 ms, năng lực ~111 RPS) cấu hình trọng số 1.",
        healthyBehavior:
          "Xử lý phần chia 1/6 tỷ lệ của mình gọn gàng với hàng đợi tối thiểu.",
        failureMode:
          "Xếp hàng sâu nếu `api-1` sập hoặc nếu cấu hình trọng số vượt quá trần slot của `api-3`.",
        tuningTip:
          "Các trọng số nhỏ (như 1 trên 20) cũng rất tuyệt vời cho các đợt triển khai canary 5% an toàn của mã nguồn mới.",
      },
    },
    quiz: {
      "wrr-q1": {
        conceptTag: "Tính tỷ lệ trọng số",
        question:
          "Một Load Balancer định tuyến 300 RPS qua ba server với trọng số `api-1: 4`, `api-2: 1`, `api-3: 1`. Xấp xỉ bao nhiêu request/giây sẽ đi vào `api-1`?",
        explanation:
          "Tổng trọng số = 4 + 1 + 1 = 6. `api-1` nhận 4 / 6 = 2/3 của 300 RPS = 200 RPS, trong khi `api-2` và `api-3` mỗi máy nhận 1/6 = 50 RPS.",
        options: {
          a: {
            text: "100 RPS",
            whyWrong: "100 RPS sẽ là tỷ lệ chia đều 1/3 không trọng số trên 3 server.",
          },
          b: {
            text: "200 RPS",
          },
          c: {
            text: "240 RPS",
            whyWrong:
              "Tổng trọng số là 4 + 1 + 1 = 6, nên 4/6 (66.7%) của 300 là 200 RPS, không phải 80%.",
          },
          d: {
            text: "75 RPS",
            whyWrong: "75 RPS tương ứng với 1/4 của 300, không phải 4/6.",
          },
        },
      },
      "wrr-q2": {
        conceptTag: "Smooth WRR",
        question:
          "Vì sao NGINX triển khai Smooth Weighted Round Robin (SWRR) thay vì gửi W request liên tiếp vào một server rồi mới chuyển sang server tiếp theo?",
        explanation:
          "Với trọng số (50, 1, 1), WRR ngây thơ bắn thẳng 50 request vào Server A trong một đợt dồn cục. SWRR rải đều 50 lượt của Server A xen kẽ với B và C, giữ hàng đợi luôn nông.",
        options: {
          a: {
            text: "Để xen kẽ các lượt điều phối đều đặn theo thời gian và tránh các đỉnh hàng đợi vi-bùng nổ nhân tạo trên node trọng số cao.",
          },
          b: {
            text: "Vì TCP làm rớt kết nối nếu hai gói tin liên tiếp đi tới cùng một địa chỉ IP.",
            whyWrong:
              "TCP thường xuyên gửi hàng nghìn gói tin liên tiếp tới cùng một IP; vấn đề nằm ở bùng nổ xếp hàng request.",
          },
          c: {
            text: "Để ép mọi request đi vào node có trọng số thấp nhất trước.",
            whyWrong:
              "SWRR bắt đầu với node trọng số cao nhất và xen kẽ các node khác một cách mượt mà theo trọng số tích lũy.",
          },
          d: {
            text: "Để loại bỏ nhu cầu kiểm tra health check chủ động.",
            whyWrong:
              "SWRR vẫn cần health check để bỏ qua các server đã chết.",
          },
        },
      },
      "wrr-q3": {
        conceptTag: "Triển khai Canary",
        question:
          "Bên cạnh các kích thước instance hỗn hợp, mô hình triển khai phổ biến nào dựa trực tiếp vào Weighted Round Robin?",
        explanation:
          "Đặt trọng số lưu lượng cho phép đội ngũ kỹ thuật đưa phiên bản phần mềm mới phục vụ một lát cắt người dùng nhỏ có kiểm soát và vặn trọng số lên hoặc xuống tức thì dựa trên chỉ số lỗi.",
        options: {
          a: {
            text: "Phát hành Canary — dịch chuyển dần 1% -> 5% -> 25% -> 100% lưu lượng thật sang phiên bản mới.",
          },
          b: {
            text: "Mã hóa Write-Ahead Log của cơ sở dữ liệu khi lưu trữ tĩnh.",
            whyWrong:
              "Mã hóa đĩa khi lưu tĩnh là vấn đề tầng lưu trữ không liên quan tới trọng số lưu lượng trên Load Balancer.",
          },
          c: {
            text: "Phân giải đệ quy các chuỗi CNAME DNS.",
            whyWrong:
              "Phân giải DNS diễn ra trước khi lưu lượng HTTP L7 đi vào target pool (dù DNS có trọng số tồn tại riêng để điều hướng vùng).",
          },
          d: {
            text: "Nén phản hồi JSON bằng Brotli.",
            whyWrong:
              "Việc nén payload phụ thuộc vào header `Accept-Encoding`, không phụ thuộc trọng số server.",
          },
        },
      },
      "wrr-q4": {
        conceptTag: "Giới hạn của trọng số tĩnh",
        question:
          "Giả sử `api-1` (trọng số 4) bất ngờ chịu khoảng dừng GC 150 ms mỗi request trong khi `api-2` (trọng số 1) vẫn ở 18 ms. Weighted Round Robin tĩnh sẽ hành xử ra sao?",
        explanation:
          "Trọng số tĩnh chỉ phản ánh năng lực được cấu hình sẵn, không phản ánh độ trễ lúc chạy thực tế. Xử lý chậm đột xuất lúc chạy đòi hỏi thuật toán động như Least Connections hoặc định tuyến thích nghi độ trễ.",
        options: {
          a: {
            text: "Nó vẫn gửi 2/3 toàn bộ lưu lượng vào `api-1` vì trọng số là tĩnh và mù trước độ trễ thực tế hay số kết nối đang chạy.",
          },
          b: {
            text: "Nó tự động đặt trọng số của `api-1` về 0 trong vòng 1 mili-giây.",
            whyWrong:
              "WRR tĩnh không tự theo dõi độ trễ phản hồi hay tính toán lại trọng số một cách tự động.",
          },
          c: {
            text: "Nó truyền các core CPU của `api-1` qua mạng sang cho `api-2`.",
            whyWrong:
              "Các core CPU phần cứng không thể truyền qua đường truyền mạng.",
          },
          d: {
            text: "Nó chuyển cụm sang chế độ caching Write-Back.",
            whyWrong:
              "Thuật toán cân bằng tải không thay đổi chính sách ghi của tầng cache.",
          },
        },
      },
      "wrr-q5": {
        conceptTag: "Bất đối xứng bán kính ảnh hưởng",
        question:
          "Vì sao việc dựa vào một node khổng lồ trọng số 8 cộng thêm hai node trọng số 1 lại rủi ro hơn cho tính sẵn sàng so với chạy năm node bằng nhau trọng số 2?",
        explanation:
          "Dồn năng lực vào một node khổng lồ làm thu hẹp số lượng miền lỗi và đưa trở lại bán kính ảnh hưởng nặng nề; giữ kích thước instance tương đối cân bằng giúp bảo toàn dư địa N+1 an toàn hơn.",
        options: {
          a: {
            text: "Nếu node trọng số 8 duy nhất sập, 80% năng lực cụm biến mất ngay lập tức, dễ dàng đè bẹp 20% còn lại.",
          },
          b: {
            text: "Load Balancer không thể biểu diễn các trọng số lớn hơn 5.",
            whyWrong:
              "Load Balancer thường xuyên hỗ trợ trọng số nguyên lên tới hàng trăm hoặc hàng nghìn (ví dụ 1–256 trong HAProxy).",
          },
          c: {
            text: "Năm node bằng nhau tiêu tốn bằng 0 băng thông mạng.",
            whyWrong:
              "Mọi node đều vẫn tiêu tốn băng thông mạng tỷ lệ với số request phục vụ.",
          },
          d: {
            text: "Weighted Round Robin chỉ hoạt động với trọng số là số nguyên tố.",
            whyWrong: "Trọng số có thể là bất kỳ số nguyên dương nào.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Chia tải Kubernetes Ingress / Istio VirtualService",
        scenario:
          "Chuyển 5% request thanh toán production sang các pod `v2-canary` và 95% sang các pod `v1-stable` trong quá trình progressive delivery.",
        whyItFits:
          "Tỷ lệ trọng số tất định cô lập bán kính ảnh hưởng khi triển khai và cho phép rollback tức thì về 0%.",
      },
      {
        system: "Fleet EC2 Auto Scaling kết hợp Spot / On-Demand",
        scenario:
          "Kết hợp các instance `c6i.4xlarge` (trọng số 4) và `c6i.xlarge` (trọng số 1) trong cùng một target group để tối ưu độ sẵn có của thị trường spot.",
        whyItFits:
          "Đặt trọng số theo năng lực instance ngăn các node spot nhỏ bị bão hòa dưới định tuyến chia đều.",
      },
    ],
    tradeOffs: {
      pros: [
        "Khớp lưu lượng tỷ lệ thuận với năng lực phần cứng không đồng nhất với chi phí proxy thấp O(1)/O(log N).",
        "Cho phép triển khai canary có kiểm soát, tăng dần lưu lượng blue-green và rút tải theo vùng.",
      ],
      cons: [
        "Đòi hỏi tinh chỉnh trọng số thủ công hoặc tự động khi loại instance hoặc hồ sơ tải thay đổi.",
        "Trọng số tĩnh vẫn mù trước các lần treo lúc chạy, khoảng dừng GC và chi phí thực thi biến thiên theo từng request.",
      ],
      useWhen:
        "Vận hành các kích thước instance hỗn hợp, rollout canary hoặc di trú dần dần khi tỷ lệ năng lực tương đối đã biết trước.",
      avoidWhen:
        "Thời gian thực thi request biến động dữ dội hoặc backend gặp chậm bất thường khó đoán — nơi Least Connections động vượt trội hơn trọng số tĩnh.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Năng lực các node (`api-1` = 6 slot, `api-2` = 2 slot, `api-3` = 2 slot) được phản ánh chính xác bởi trọng số cấu hình `4:1:1`.",
        "Tất cả các node vận hành quanh mức độ trễ trung bình ~16–18 ms mà không có lỗi xám làm chậm.",
      ],
      limitations: [
        "Không mô hình hóa việc điều chỉnh trọng số động suy ra từ telemetry CPU/độ trễ trực tiếp (như adaptive concurrency của Envoy hay `least_time` của NGINX Plus).",
        "Không tách biệt sự khác nhau tinh tế giữa WRR khối ngây thơ và Smooth WRR ở khoảng cách gói tin cỡ micro-giây.",
      ],
      disclaimer:
        "Mô hình minh họa đặt trọng số năng lực tĩnh; hệ thống production thường kết hợp pool có trọng số với least-requests động hoặc loại bỏ bất thường.",
    },
    references: {
      "ref-nginx-swrr": {
        title: "NGINX Smooth Weighted Round-Robin Balancing Algorithm",
        note: "Trình bày cấu hình server upstream có trọng số và cách xen kẽ mượt mà qua các đích không đồng nhất.",
      },
      "ref-haproxy-wrr": {
        title: "HAProxy Configuration Manual — Dynamic Server Weights (`roundrobin`)",
        note: "Chi tiết cách gán trọng số tỷ lệ (1–256) và điều phối trọng số động mượt mà.",
      },
    },
  },

  // =========================================================================
  // 14. Least Connections
  // =========================================================================
  "t2-14-least-connections": {
    title: "Least Connections (Ít kết nối nhất)",
    subtitle:
      "Định tuyến nhận biết tải động giúp gạt lưu lượng khỏi các backend bị chậm do GC",
    summary:
      "Khám phá cách Least Connections sử dụng số lượng request đang xử lý theo thời gian thực như một vòng lặp phản hồi tự động — tự nhiên lái lưu lượng ra khỏi các node chậm hoặc quá tải mà không cần đặt trọng số thủ công.",
    learningObjectives: [
      "Giải thích vì sao concurrency đang xử lý là đại diện trực tiếp cho mức độ bão hòa của backend thông qua Định luật Little (L = λ × W).",
      "Chứng minh cách Least Connections tự động che chắn cho một node bị chậm do GC (`api-2`) và giải cứu độ trễ p95 toàn fleet.",
      "Hiểu sự đánh đổi mở rộng giữa O(N) và Power of Two Choices (P2C) trong các fleet Load Balancer phân tán.",
    ],
    theorySections: {
      "lc-littles-law-feedback": {
        heading: "Concurrency đang xử lý như một tín hiệu phản hồi thời gian thực",
        summary:
          "Least Connections theo dõi số request đang hoạt động trên mỗi backend và điều phối request mới tới server đang giữ ít nhất.",
        body: "Round Robin và Weighted Round Robin là các thuật toán vòng hở (open-loop): chúng đẩy request về phía trước một cách mù quáng mà không kiểm tra backend đang thoát tải nhanh đến đâu. Least Connections khép kín vòng lặp phản hồi đó. Theo Định luật Little (L = λ × W), một node có thời gian xử lý W tăng vọt — chẳng hạn `api-2` bị khựng từ 18 ms lên 115 ms do GC hoặc hàng xóm ồn ào — sẽ tích tụ số request đang chạy L nhanh hơn nhiều so với các máy nhanh `api-1` và `api-3`. Khi Load Balancer luôn chọn node khỏe mạnh có tổng số đang chạy + đang xếp hàng thấp nhất, request tự nhiên chảy về `api-1` và `api-3` trong khi `api-2` từ từ giải phóng công việc hiện có theo nhịp độ chậm của riêng nó. Không cần trọng số tĩnh hay can thiệp thủ công.",
        keyPoints: [
          "Phản hồi vòng kín: node chậm giữ kết nối lâu hơn -> số đếm đang hoạt động giữ ở mức cao -> ít request mới được gửi tới nó hơn.",
          "Xử lý tốt cả chi phí request không đồng nhất (đọc nhanh so với xuất báo cáo nặng) lẫn chậm server thoáng qua.",
          "Có thể kết hợp với trọng số (Weighted Least Connections) khi các server cũng khác nhau về kích thước phần cứng.",
        ],
      },
      "lc-p2c-and-failure-trap": {
        heading: "Power of Two Choices (P2C) & Cạm bẫy lỗi nhanh",
        summary:
          "Các proxy phân tán tránh quét toàn cục O(N) nhờ P2C, và đề phòng bão định tuyến lao vào các node sập trả lỗi tức thì.",
        body: "Quét toàn bộ 1.000 server ở mỗi request tốn O(N) và gặp trục trặc khi nhiều Load Balancer độc lập không dùng chung trạng thái toàn cục — tạo ra 'hiệu ứng bầy đàn' khi mọi LB cùng lao vào bất kỳ node nào vừa tụt về 0 kết nối. Các proxy hiện đại như Envoy, Linkerd và NGINX dùng **Power of Two Choices (P2C)**: chọn ngẫu nhiên 2 backend khỏe mạnh và định tuyến vào máy có ít request đang chạy hơn, đạt độ cân bằng gần tối ưu ở thời gian O(1) mà không bị dao động bầy đàn. Hãy cẩn thận một cái bẫy tinh vi: nếu một node hỏng lập tức từ chối request bằng HTTP 500 trong 0.2 ms, số kết nối đang chạy của nó tụt về 0 nhanh nhất — vô tình thu hút *nhiều* lưu lượng hơn dưới Least Connections ngây thơ trừ khi ghép kèm loại bỏ bất thường/lỗi thụ động!",
        keyPoints: [
          "Power of Two Choices (Mitzenmacher): lấy mẫu chỉ 2 đích ngẫu nhiên làm giảm tải hàng đợi tối đa theo hàm mũ so với chọn ngẫu nhiên thuần túy.",
          "Cạm bẫy lỗi nhanh: một node báo lỗi 500 tức thì giải phóng slot nhanh nhất, nên luôn ghép Least Connections với Circuit Breaker / outlier ejection.",
          "Đòi hỏi theo dõi trạng thái kết nối/request đang chạy tại tầng proxy (chuẩn mực ở proxy L7, khó khăn ở DNS stateless).",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Giảm độ trễ đuôi <= 90ms",
    },
    guidedSteps: {
      "lc-step-1": {
        title: "Xem Least Connections bảo vệ độ trễ đuôi ở 180 RPS",
        instruction:
          "Chạy mô phỏng ở mức mặc định 180 RPS với Strategy = `least_connections` và quan sát phân phối lưu lượng qua `api-1`, `api-2` (Chậm/GC) và `api-3`.",
        recommendedAction:
          "Cho >= 30 request hoàn tất ở 180 RPS và xem số lượng đang chạy/xếp hàng trên `api-2` so với `api-1` và `api-3`.",
        observationPrompt:
          "Chú ý rằng `api-2` giữ bận chỉ với ~1–2 request mỗi lần trong khi `api-1` và `api-3` nhanh hấp thụ ~90% request, giữ p95 thấp hơn nhiều so với 90 ms!",
      },
      "lc-step-2": {
        title: "Đối chiếu với Round Robin ở 180 RPS",
        instruction:
          "Chuyển tạm Strategy sang `round_robin` ở 180 RPS để quan sát điều gì xảy ra khi node chậm bị ép gánh 60 RPS thay vì ~15 RPS.",
        recommendedAction:
          "Chuyển sang `round_robin`, xem `api-2` tràn hàng đợi và p95 vọt qua 200 ms, sau đó khôi phục `least_connections`.",
        observationPrompt:
          "Sự tương phản rất rõ rệt: Round Robin vòng hở đánh sập SLA trên chính phần cứng mà Least Connections xử lý nhẹ nhàng.",
      },
      "lc-step-3": {
        title: "Đẩy lên 360 RPS và kiểm chứng dư địa động",
        instruction:
          "Giữ Strategy = `least_connections`, thử nghiệm 360 RPS để quan sát các node nhanh `api-1` và `api-3` gánh cụm đi xa tới đâu.",
        recommendedAction:
          "Thử 360 RPS với `least_connections` và quan sát cách lưu lượng tự gạt mượt mà khỏi `api-2`.",
        observationPrompt:
          "Tổng năng lực các node nhanh (~370 RPS trên `api-1` và `api-3`) gần như hấp thụ trọn 360 RPS, trong khi Round Robin sụp đổ hoàn toàn từ trên 80 RPS.",
      },
    },
    experiments: {
      "lc-exp-rr-vs-lc": {
        title: "Cắt đuôi trễ vòng hở so với vòng kín",
        hypothesis:
          "Ở 180 RPS với `api-2` chậm (~115 ms), chuyển từ `round_robin` sang `least_connections` sẽ hạ tỷ lệ lỗi từ >10% về ~0% và giảm p95 xuống dưới 90 ms.",
        controlsToAdjust: [
          "RPS -> 180",
          "Strategy -> round_robin, rồi least_connections",
        ],
        expectedObservation:
          "Dưới `round_robin`, `api-2` xếp hàng kịch trần 12 slot và rớt request; dưới `least_connections`, `api-2` tự nhiên nhận ít request hơn hẳn và ngừng rớt.",
        takeaway:
          "Theo dõi số kết nối đang hoạt động chuyển hóa các đỉnh độ trễ của backend thành áp lực ngược (backpressure) tự động.",
      },
      "lc-exp-crash-recovery": {
        title: "Làm sập một node nhanh dưới Least Connections",
        hypothesis:
          "Làm sập `api-1` trong khi `api-2` đang chậm ở 180 RPS chỉ để lại node nhanh `api-3` (~165 RPS) cộng `api-2` chậm (~26 RPS), thử thách đúng giới hạn của nhóm còn sống.",
        controlsToAdjust: [
          "RPS -> 180",
          "Strategy -> least_connections",
          "Node Crash Toggle -> api-1",
        ],
        expectedObservation:
          "Lưu lượng dồn mạnh sang `api-3`, đẩy mức sử dụng sát 95% và làm tăng p95 cho tới khi `api-1` hồi phục.",
        takeaway:
          "Least Connections vắt kiệt thông lượng an toàn tối đa từ năng lực còn sống, nhưng vẫn phải tuân thủ giới hạn concurrency vật lý tổng thể.",
      },
    },
    challenge: {
      title: "Giảm độ trễ đuôi dưới 90 ms bằng Least Connections",
      prompt:
        "Giữ Strategy = `least_connections` và hoàn tất ít nhất 30 request với p95 <= 90 ms và tỷ lệ lỗi <= 3% (0.03) bất chấp `api-2` đang bị chậm do GC.",
      hints: [
        "Giữ Strategy đặt là `least_connections` và để `api-1` và `api-3` khỏe mạnh.",
        "Ở 180 RPS (mức preset ban đầu), `least_connections` tự động định tuyến ~90% lưu lượng vòng qua `api-2` chậm và đạt mục tiêu p95 90 ms.",
      ],
      successMessage:
        "Đã làm chủ cắt giảm độ trễ đuôi! Least Connections tự động bỏ đói node bị khựng GC và giữ p95 an toàn dưới 90 ms.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Bộ sinh lưu lượng",
        role: "Gửi 180–360 RPS; hưởng lợi từ độ trễ đuôi thấp khi LB né tránh các hàng đợi bị nghẽn.",
        healthyBehavior:
          "Nhận phần lớn phản hồi nhanh ~22 ms với một số ít hoàn tất ~120 ms từ `api-2` vẫn nằm trong ngưỡng p95 <= 90 ms.",
        failureMode:
          "Chỉ thấy p95 cao nếu bản thân các node nhanh bị bão hòa (ví dụ >360 RPS hoặc node nhanh bị sập).",
        tuningTip:
          "Kiểm tra cả p95 lẫn tỷ lệ lỗi khi thử nghiệm 360 RPS so với 180 RPS.",
      },
      "lb-primary": {
        label: "L7 Load Balancer",
        role: "Theo dõi số request đang xử lý + đang xếp hàng trên từng backend và phân phối mỗi request mới tới node khỏe mạnh ít tải nhất.",
        healthyBehavior:
          "Lái ~90% request sang `api-1` và `api-3` trong lúc `api-2` đang bận.",
        failureMode:
          "Trong cụm production nhiều LB không có ngẫu nhiên hóa P2C, các bộ cân bằng độc lập có thể xô bầy đàn vào cùng một backend vừa rảnh.",
        tuningTip:
          "Dùng Power of Two Choices (P2C) + outlier ejection trong các triển khai lớn nhiều proxy.",
      },
      "api-1": {
        label: "API Node A",
        role: "Node nhanh khỏe mạnh (3 slot, trung bình ~16 ms) giải phóng slot nhanh và liên tục thắng các pha hòa điểm của Least Connections.",
        healthyBehavior:
          "Hấp thụ RPS cao mượt mà vì thời gian quay vòng 16 ms giải phóng slot nhanh gấp ~7 lần `api-2`.",
        failureMode:
          "Chỉ bão hòa khi tốc độ đến của cụm vượt quá tổng năng lực các node nhanh.",
        tuningTip:
          "Giữ các node nhanh khỏe mạnh và đủ tài nguyên để tạo khoảng trống cho Least Connections gánh hộ các máy anh em suy giảm.",
      },
      "api-2": {
        label: "API Node B (Chậm/GC)",
        role: "Node suy giảm (trung bình ~115 ms) có thời gian phục vụ dài giữ các slot bị chiếm đóng, tự động giảm tần suất `lb-primary` chọn trúng nó.",
        healthyBehavior:
          "Chỉ nhận ~10–15% lưu lượng (~15–25 RPS) dưới Least Connections — nằm gọn an toàn trong năng lực ~26 RPS mà không tràn!",
        failureMode:
          "Nếu chuyển sang Round Robin, lập tức quá tải và đẩy p95 lên hàng trăm mili-giây.",
        tuningTip:
          "Chú ý rằng Least Connections vẫn để `api-2` đóng góp hữu ích ~20 RPS mà không làm rớt request.",
      },
      "api-3": {
        label: "API Node C",
        role: "Node nhanh khỏe mạnh (3 slot, trung bình ~18 ms) gánh phần lớn lưu lượng được chuyển hướng cùng với `api-1`.",
        healthyBehavior:
          "Giải phóng request nhanh chóng và ngăn sự chậm trễ của `api-2` lan thành timeout người dùng nhìn thấy.",
        failureMode:
          "Chỉ tràn nếu `api-1` bị sập dưới tải nặng.",
        tuningTip:
          "Kết hợp Least Connections với Circuit Breaker theo từng node đề phòng trường hợp một node lỗi bắt đầu trả 500 dưới 1 ms.",
      },
    },
    quiz: {
      "lc-q1": {
        conceptTag: "Định tuyến theo Định luật Little",
        question:
          "Vì sao Least Connections tự nhiên gửi ít request hơn tới một server chậm (`api-2` ở 115 ms) so với một server nhanh (`api-1` ở 16 ms)?",
        explanation:
          "Theo Định luật Little (L = λ × W), W chậm hơn giữ concurrency đang chạy L ở mức cao với cùng tốc độ đến. Chọn L thấp nhất tự động khớp tốc độ đến λ với tốc độ thoát tải của từng server.",
        options: {
          a: {
            text: "Server chậm hơn giữ request đang chạy lâu gấp ~7 lần, khiến số kết nối đang hoạt động luôn cao nên LB ưu tiên các server nhanh có slot trống sớm hơn.",
          },
          b: {
            text: "Least Connections chạy benchmark tổng hợp mỗi mili-giây để đo xung nhịp CPU.",
            whyWrong:
              "Least Connections chỉ đơn giản đếm số kết nối/request đang chạy mà không chạy benchmark CPU.",
          },
          c: {
            text: "Server chậm gửi gói TCP RST từ chối mọi kết nối cho đến khi `api-1` đạt 100%.",
            whyWrong:
              "Server chậm không từ chối kết nối để phối hợp định tuyến; LB tự chọn dựa trên số đếm đang hoạt động được theo dõi.",
          },
          d: {
            text: "Least Connections đưa vào danh sách đen vĩnh viễn bất kỳ server nào xử lý lâu hơn 50 ms.",
            whyWrong:
              "Least Connections vẫn dùng `api-2` bất cứ khi nào số đếm đang chạy của nó tụt xuống dưới các máy anh em; nó tiết lưu chứ không cấm vĩnh viễn.",
          },
        },
      },
      "lc-q2": {
        conceptTag: "Cạm bẫy lỗi nhanh",
        question:
          "Một server backend bị sập pool database và lập tức trả về lỗi HTTP 500 trong 0.3 ms. Tác dụng phụ nguy hiểm nào xảy ra dưới Least Connections ngây thơ nếu thiếu outlier ejection?",
        explanation:
          "Vì các request lỗi kết thúc gần như tức thì, một backend lỗi nhanh trông có vẻ 'ít tải nhất' trước phép đếm kết nối ngây thơ! Phát hiện bất thường (loại bỏ các backend nhiều 5xx) ngăn chặn cơn bão này.",
        options: {
          a: {
            text: "Server hỏng giải phóng kết nối nhanh nhất, tụt về 0 kết nối đang chạy ngay lập tức và hút cả cơn lũ lưu lượng lỗi ('nam châm lỗ đen').",
          },
          b: {
            text: "Số kết nối đang hoạt động của server hỏng tăng lên vô hạn, chặn mọi lưu lượng tới các node khỏe mạnh.",
            whyWrong:
              "Lỗi 500 tức thì đóng hoặc hoàn tất request trong 0.3 ms, kéo số đếm đang hoạt động về 0 chứ không phải vô hạn.",
          },
          c: {
            text: "Least Connections tự động biến các HTTP 500 thành phản hồi 200 OK được cache.",
            whyWrong:
              "Các chiến lược cân bằng tải không bao giờ bịa ra phản hồi 200 OK cho lỗi 500 của backend.",
          },
          d: {
            text: "Các server khỏe mạnh lập tức tắt theo để khớp với server đang lỗi.",
            whyWrong:
              "Các node khỏe mạnh vẫn chạy bình thường; mối nguy là LB định tuyến dồn dập vào node lỗi nhanh.",
          },
        },
      },
      "lc-q3": {
        conceptTag: "Power of Two Choices",
        question:
          "Thuật toán 'Power of Two Choices' (P2C) cải thiện Least Connections toàn cục như thế nào trong các fleet proxy phân tán lớn?",
        explanation:
          "Định lý Power of Two Choices của Mitzenmacher chứng minh chỉ cần so sánh hai lựa chọn ngẫu nhiên đã cho cân bằng tải tốt hơn theo hàm mũ so với chọn ngẫu nhiên thuần túy, trong khi chạy ở O(1) và tránh hiệu ứng bầy đàn giữa các proxy độc lập.",
        options: {
          a: {
            text: "Nó lấy mẫu 2 node khỏe mạnh ngẫu nhiên và chọn node ít tải hơn trong thời gian O(1), tránh quét O(N) và hiệu ứng bầy đàn đa proxy.",
          },
          b: {
            text: "Nó giới hạn mỗi cụm chỉ được có tối đa 2 server backend.",
            whyWrong:
              "P2C hoạt động trên các cụm hàng trăm hoặc hàng nghìn server; 'two' chỉ kích thước mẫu cho mỗi request.",
          },
          c: {
            text: "Nó gửi mọi request tới 2 server cùng lúc và tính tiền client gấp đôi.",
            whyWrong:
              "P2C kiểm tra tải của 2 ứng viên và chỉ gửi request tới duy nhất 1 bên thắng.",
          },
          d: {
            text: "Nó phớt lờ kết nối đang hoạt động và chọn ngẫu nhiên giữa IP đầu tiên và cuối cùng.",
            whyWrong:
              "P2C chọn 2 ứng viên ngẫu nhiên và so sánh rõ ràng số lượng request đang chạy của chúng.",
          },
        },
      },
      "lc-q4": {
        conceptTag: "Workload chi phí biến thiên",
        question:
          "Ngoài khoảng dừng GC, loại tải ứng dụng nào hưởng lợi nhiều nhất từ Least Connections so với Round Robin?",
        explanation:
          "Các kết nối sống lâu (WebSocket, luồng gRPC) và thời lượng request biến thiên mạnh khiến Round Robin vòng hở dồn các tác vụ dài vào những node kém may mắn.",
        options: {
          a: {
            text: "WebSocket, luồng SSE hoặc các API hỗn hợp có thời lượng request dao động rộng từ tra cứu 5 ms tới xuất tệp 30 giây.",
          },
          b: {
            text: "Phục vụ các chuỗi health-check tĩnh 1 KB giống hệt nhau từ các node đồng nhất.",
            whyWrong:
              "Phản hồi dưới 1 ms đồng đều hầu như không tạo ra phương sai concurrency, nên Round Robin đơn giản đã đủ dùng.",
          },
          c: {
            text: "Cụm Redis stateful phân vùng đòi hỏi đặt key tất định.",
            whyWrong:
              "Cache phân vùng theo key cần Consistent Hashing, không phải Least Connections động.",
          },
          d: {
            text: "Các script chạy lô offline trên một host đơn không có Load Balancer.",
            whyWrong:
              "Các job chạy lô trên một host đơn không có nhóm đích cân bằng tải nào.",
          },
        },
      },
      "lc-q5": {
        conceptTag: "Weighted Least Connections",
        question:
          "Giả sử `api-1` có 8 vCPU và `api-2` có 2 vCPU, và cả hai hiện đều có 2 request đang xử lý. Điều gì xảy ra dưới Least Connections không trọng số so với Weighted Least Connections?",
        explanation:
          "Weighted Least Connections chấm điểm mỗi backend theo `active_connections / weight`, kết hợp phản hồi hàng đợi thời gian thực với nhận thức năng lực không đồng nhất.",
        options: {
          a: {
            text: "Không trọng số xem `2 == 2` là hòa nhau, trong khi Weighted Least Connections chuẩn hóa theo trọng số (`2/8 = 0.25 < 2/2 = 1.0`) và chọn `api-1`.",
          },
          b: {
            text: "Weighted Least Connections từ chối định tuyến sang `api-1` cho tới khi `api-2` chạm mốc 8 kết nối.",
            whyWrong:
              "Tải chuẩn hóa `active / weight` ưu ái `api-1` vì `api-1` có trọng số/năng lực cao hơn.",
          },
          c: {
            text: "Least Connections không trọng số tự động làm sập `api-2`.",
            whyWrong:
              "Nó không làm sập `api-2`; nó chỉ không tính đến dư địa concurrency lớn gấp 4 lần của `api-1`.",
          },
          d: {
            text: "Cả hai thuật toán hành xử giống hệt nhau bất cứ khi nào số đếm đang hoạt động bằng nhau.",
            whyWrong:
              "Chia số kết nối đang chạy cho trọng số năng lực giúp phân thắng bại dứt khoát nghiêng về server lớn hơn.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Envoy Proxy & Linkerd Service Mesh (`LEAST_REQUEST` / P2C)",
        scenario:
          "Định tuyến các RPC microservice nhạy cảm độ trễ qua các pod đang gặp hàng xóm ồn ào, làm ấm JIT hoặc dừng GC định kỳ.",
        whyItFits:
          "Định tuyến least-request kiểu Power-of-Two-Choices thích nghi trong vài mili-giây với tình trạng chậm backend mà không cần điều phối trung tâm.",
      },
      {
        system: "Cổng WebSocket & AI Streaming (HAProxy `leastconn`)",
        scenario:
          "Kết thúc các kết nối SSE/WebSocket sống lâu có thời lượng trải dài từ 5 giây đến 4 giờ.",
        whyItFits:
          "Các kết nối mới luôn hạ cánh xuống node cổng đang giữ ít luồng mở nhất ở thời điểm hiện tại.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tự động thích nghi với tình trạng chậm lúc chạy, khoảng dừng GC và thời lượng request biến thiên mà không cần tinh chỉnh thủ công.",
        "Ngăn các node lỗi xám đơn lẻ phá hủy độ trễ p95/p99 toàn fleet.",
      ],
      cons: [
        "Đòi hỏi theo dõi có trạng thái số request đang chạy bên trong Load Balancer (chi phí sổ sách cao hơn Round Robin).",
        "Dễ bị lỗi 'nam châm 500 lỗi nhanh' trừ khi kết hợp với phát hiện bất thường thụ động.",
      ],
      useWhen:
        "Các backend có chi phí request biến thiên, khoảng dừng GC, hàng xóm cloud ồn ào hoặc giữ các kết nối streaming/WebSocket sống lâu.",
      avoidWhen:
        "Cần gắn kết cache-key (dùng Consistent Hashing), hoặc cần định tuyến L4/DNS stateless siêu đơn giản không lưu trạng thái kết nối đang hoạt động.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Một L7 Load Balancer tập trung duy nhất có tầm nhìn thời gian thực chính xác vào tổng số request đang chạy + đang xếp hàng của mọi backend.",
        "Node chậm `api-2` vẫn xử lý thành công request (200 OK chậm) chứ không lỗi nhanh bằng HTTP 500 tức thì.",
      ],
      limitations: [
        "Mô hình hóa Least Connections toàn cục chính xác thay vì P2C phân tán qua nhiều edge proxy độc lập.",
        "Không tích hợp chế độ tiêm lỗi bão 500 lỗi nhanh song song với chế độ chậm-GC.",
      ],
      disclaimer:
        "Minh họa cân bằng concurrency vòng kín trước các backend chậm; ở các tầng production nhiều proxy, hãy dùng P2C kết hợp loại bỏ bất thường 5xx thụ động.",
    },
    references: {
      "ref-mitzenmacher-p2c": {
        title: "The Power of Two Choices in Randomized Load Balancing",
        note: "Chứng minh vì sao lấy mẫu 2 node ngẫu nhiên và chọn node ít tải nhất làm giảm mạnh độ dài hàng đợi tối đa.",
      },
      "ref-envoy-least-request": {
        title: "Envoy Proxy Documentation — Load Balancing (`LEAST_REQUEST` & P2C)",
        note: "Giải thích bộ cân bằng least-request Power-of-Two-Choices O(1) của Envoy và cách đánh trọng số theo request đang chạy.",
      },
    },
  },

  // =========================================================================
  // 15. Consistent Hashing
  // =========================================================================
  "t2-15-consistent-hashing": {
    title: "Consistent Hashing (Băm nhất quán)",
    subtitle:
      "Vòng băm, các node ảo và mở rộng các shard stateful với tỷ lệ xáo trộn key tối thiểu",
    summary:
      "Khám phá cách Consistent Hashing ánh xạ cả key lẫn shard lên một vòng tròn 32-bit để khi thêm hoặc bớt một shard chỉ phải di chuyển ~1/N số key thay vì kích hoạt cơn bão sập cache do phép chia lấy dư modulo N.",
    learningObjectives: [
      "Đối chiếu phân vùng `hash(key) % N` ngây thơ (làm ánh xạ lại ~75–80%+ key khi đổi kích thước) với mức di chuyển tối thiểu ~1/N của Consistent Hashing.",
      "Lần vết quá trình tra cứu theo chiều kim đồng hồ trên vòng từ mã băm 32-bit FNV-1a của một key tới token node ảo đầu tiên trên `[0, 2^32 - 1]`.",
      "Giải thích vì sao các node ảo (vnodes) loại bỏ tình trạng lệch tải shard nóng khi số lượng shard vật lý nhỏ và cho phép gán trọng số không đồng nhất cho shard.",
    ],
    theorySections: {
      "ch-modulo-catastrophe": {
        heading: "Vì sao `hash(key) % N` ngây thơ thất bại khi đổi kích thước cụm",
        summary:
          "Thay đổi N trong `hash(key) % N` làm mất hiệu lực gần như mọi ánh xạ key cùng một lúc, gây trượt cache hàng loạt và quá tải origin.",
        body: "Round Robin và Least Connections rất tuyệt cho tầng tính toán stateless, nhưng các cache stateful và kho lưu trữ phân mảnh (như Memcached, Redis Cluster hay các phân vùng key-value kiểu Dynamo) cần cùng một key `session:42` phải luôn đáp xuống đúng cùng một shard — nếu không tỷ lệ trúng cache (cache hit ratio) sẽ sụp đổ. Một ý tưởng đầu tiên đầy cám dỗ là `shard = hash(key) % N`. Khi `N = 3`, mọi thứ ánh xạ gọn gàng. Giờ thêm shard thứ 4 (`N = 4`): hầu như mọi số nguyên đều thỏa `(h % 3) != (h % 4)`! Trên 120 key mẫu, việc scale từ 3 lên 4 shard qua phép chia dư ngây thơ làm ánh xạ lại khoảng **75% toàn bộ key** cùng một lúc. Trên production, sự xáo trộn 75% key cache đột ngột này sẽ dội thẳng xuống database nền một cơn bão cache miss lạnh.",
        keyPoints: [
          "`hash(key) % N` ngây thơ buộc chặt quyền sở hữu key trực tiếp vào tổng số shard N.",
          "Thêm hoặc mất 1 shard trong cụm 10 node dùng modulo N làm xáo trộn ~90% số key!",
          "Consistent Hashing tách rời vị trí đặt key khỏi N bằng cách sắp xếp cả shard và key trên một vòng cố định `[0, 2^32 - 1]`.",
        ],
      },
      "ch-ring-and-vnodes": {
        heading: "Tra cứu vòng tròn & Node ảo (VNodes)",
        summary:
          "Các key đi theo chiều kim đồng hồ tới token shard tiếp theo trên vòng; các node ảo làm phẳng độ dài cung không đều giữa các shard.",
        body: "Được Karger và cộng sự giới thiệu (1997) và phổ biến bởi Amazon Dynamo, Consistent Hashing băm cả định danh shard lẫn key dữ liệu lên cùng một không gian vòng tròn `[0, 2^32 - 1]` (dùng FNV-1a hoặc Murmur3). Để tìm chủ sở hữu của một key, hãy tính `hash(key)` và đi theo chiều kim đồng hồ tới token shard đầu tiên có `token >= hash(key)` (cuộn vòng qua `2^32 - 1` về token nhỏ nhất). Khi shard thứ 4 `shard-d` gia nhập, nó chỉ chiếm các cung theo chiều kim đồng hồ nằm ngay trước các token của chính nó — chỉ di chuyển khoảng `1 / N_new` (~25%) số key thay vì 75%! Nếu chỉ có 1 token cho mỗi shard vật lý, vị trí băm ngẫu nhiên có thể tạo độ lệch khổng lồ (một shard chiếm 60% vòng). Gán nhiều **node ảo** (`vnodes >= 16–128` mỗi shard) giúp xen kẽ các token quanh vòng tròn, thu hẹp `Max Shard Skew` rõ rệt và cho phép máy lớn hơn sở hữu tỷ lệ thuận nhiều vnode hơn.",
        keyPoints: [
          "Độ phức tạp tra cứu là O(log(N × V)) nhờ tìm kiếm nhị phân trên mảng đã sắp xếp các token trên vòng.",
          "Thêm 1 shard vào vòng 3-shard chỉ ánh xạ lại ~25% key (~1/4) thay vì ~75% dưới modulo ngây thơ.",
          "Node ảo (`vnodes`) ngăn shard nóng, làm mượt tái cân bằng khi một node sập và hỗ trợ năng lực shard không đồng nhất.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Đặt trên vòng (0..2^32)",
        "Cân bằng lại bằng Node ảo",
        "Thêm Shard ít xáo trộn",
      ],
      challengeTargetSummary:
        "Thêm shard thứ 4 với >= 16 vnode giữ tỷ lệ di chuyển key <= 35%",
    },
    guidedSteps: {
      "ch-step-1": {
        title: "Kiểm tra vị trí đặt key và độ lệch ở 1 so với 8 VNode",
        instruction:
          "Bắt đầu với 3 shard cơ sở (`shard-a`, `shard-b`, `shard-c`), nhấn `Virtual Nodes/Shard: 1`, và quan sát `Max Shard Skew` cùng biểu đồ cột từng shard.",
        recommendedAction:
          "Nhấn `1` vnode, xem % độ lệch shard, sau đó nhấn `8` và `16` để thấy độ lệch giảm xuống.",
        observationPrompt:
          "Khi chỉ có 1 token mỗi shard, các cung trên vòng rất lệch (`Max Shard Skew` vọt cao). Tăng vnode lên 16 hoặc 32 giúp phân bổ key cân bằng gọn gàng qua các shard.",
      },
      "ch-step-2": {
        title: "Dò quyền sở hữu key tất định",
        instruction:
          "Nhập các key tra cứu khác nhau (như `session:42`, `user:100`, `order:991`) vào ô `Lookup Key` và xem điểm đánh dấu trắng trên vòng phân giải theo chiều kim đồng hồ tới shard chủ sở hữu.",
        recommendedAction:
          "Thử 2–3 key và ghi nhớ shard nào sở hữu `session:42` trước khi thêm shard.",
        observationPrompt:
          "Hầu hết các key giữ nguyên chính xác shard sở hữu ngay cả sau khi các shard mới gia nhập, khác hẳn với băm modulo.",
      },
      "ch-step-3": {
        title: "Scale out lên 4 Shard và so sánh di chuyển với Modulo ngây thơ",
        instruction:
          "Đặt `Virtual Nodes/Shard` thành `16` hoặc `32` và nhấn `+ Add Shard` để thêm `shard-d`, rồi đối chiếu `Ring Key Movement` với `Naive mod N Churn`.",
        recommendedAction:
          "Thêm `shard-d` với >= 16 vnode và kiểm tra hai tỷ lệ phần trăm xáo trộn.",
        observationPrompt:
          "`mod N` ngây thơ làm xáo trộn ~75% trong tổng số 120 key, trong khi Consistent Hashing chỉ di chuyển ~25% (`<= 35%`), bảo toàn ~75% trạng thái cache ấm!",
      },
    },
    experiments: {
      "ch-exp-vnode-skew": {
        title: "Node ảo so với Cân bằng Shard",
        hypothesis:
          "Tăng Virtual Nodes/Shard từ 1 lên 32 trên 3 shard sẽ cắt giảm mạnh `Max Shard Skew` khi độ dài các cung ngẫu nhiên tự bình quân hóa.",
        controlsToAdjust: ["Virtual Nodes/Shard -> 1, rồi 4, rồi 16, rồi 32"],
        expectedObservation:
          "Ở 1 vnode, một shard ôm một phần khổng lồ bất cân xứng trong 120 key; tới 16–32 vnode, phân phối hội tụ sát mức 33% mỗi shard.",
        takeaway:
          "Node ảo là thiết yếu bất cứ khi nào số lượng shard vật lý còn nhỏ (dưới ~50 node).",
      },
      "ch-exp-churn-comparison": {
        title: "3 -> 4 Shard: Vòng nhất quán so với Modulo ngây thơ",
        hypothesis:
          "Thêm shard thứ 4 (`shard-d`) với 16+ vnode sẽ tạo ra <= 35% di chuyển key trên vòng nhất quán trong khi `hash % N` ngây thơ làm xáo trộn ~70–80%.",
        controlsToAdjust: ["Virtual Nodes/Shard -> 16", "+ Add Shard -> shard-d"],
        expectedObservation:
          "`Ring Key Movement` giữ quanh ~20–28% (tiệm cận mức lý thuyết 1/4 = 25%), trong khi `Naive mod N Churn` vọt qua 70%.",
        takeaway:
          "Consistent Hashing biến việc mở rộng cụm từ cơn bão làm tan chảy database thành một đợt di trú cục bộ có giới hạn.",
      },
    },
    challenge: {
      title: "Mở rộng vòng lên 4+ Shard với phân phối cân bằng ít xáo trộn",
      prompt:
        "Thêm ít nhất shard thứ 4 (`shard-d`) và cấu hình >= 16 node ảo mỗi shard sao cho Ring Key Movement giữ ở mức <= 35%.",
      hints: [
        "Nhấn `+ Add Shard` ít nhất một lần để có 4+ shard (`shard-a`..`shard-d`) đang hoạt động.",
        "Chọn `16` hoặc `32` ở mục `Virtual Nodes/Shard` để cân bằng vị trí đặt key và giữ tỷ lệ di chuyển <= 35%.",
      ],
      successMessage:
        "Mở rộng vòng gọn gàng! Với 4+ shard và >= 16 vnode, tỷ lệ xáo trộn key giữ ở mức tối thiểu so với băm modulo ngây thơ.",
    },
    nodeExplanations: {
      "shard-a": {
        label: "Shard A",
        role: "Shard cache/lưu trữ cơ sở đầu tiên sở hữu các cung theo chiều kim đồng hồ nằm trước các token `shard-a#<vnode>` của nó trên vòng 32-bit.",
        healthyBehavior:
          "Nắm giữ xấp xỉ `1/N` số key khi đủ số lượng node ảo (16+) đang hoạt động.",
        failureMode:
          "Nếu `shard-a` sập hoặc bị gỡ bỏ, các key của nó dời theo chiều kim đồng hồ sang các token của `shard-b`/`shard-c` thay vì xáo tung cả cụm.",
        tuningTip:
          "Chỉ gán nhiều vnode hơn cho `shard-a` nếu nó thực sự có dung lượng RAM/đĩa lớn hơn các shard anh em.",
      },
      "shard-b": {
        label: "Shard B",
        role: "Shard cơ sở thứ hai lưu trữ các key tất định ánh xạ theo chiều kim đồng hồ lên các vị trí node ảo của nó.",
        healthyBehavior:
          "Duy trì ~25% số key trong một vòng 4-shard cân bằng mà không bị vô hiệu hóa toàn bộ cache đột ngột.",
        failureMode:
          "Ở số lượng vnode thấp (ví dụ 1), có thể chịu mất cân bằng shard nóng nghiêm trọng hoặc độ lệch rất lớn.",
        tuningTip:
          "Dùng `16–128` vnode trên production (mặc định của Dynamo/Cassandra lên tới 16–256 tùy quy mô cụm).",
      },
      "shard-c": {
        label: "Shard C",
        role: "Shard cơ sở thứ ba tham gia phân vùng nhất quán trên không gian `[0, 2^32 - 1]`.",
        healthyBehavior:
          "Chỉ nhường lại một tập con nhỏ các cung key của mình khi `shard-d` gia nhập vòng.",
        failureMode:
          "Số lượng vnode quá cao (ví dụ 10.000 mỗi node trên 1.000 node) làm phình to metadata của vòng và bộ nhớ tìm kiếm nhị phân.",
        tuningTip:
          "Cân bằng số vnode: 16–64 mỗi node kiểm soát độ lệch chặt chẽ mà không làm phình bảng định tuyến.",
      },
      "hash-ring": {
        label: "Vòng băm (0 .. 2^32 - 1)",
        role: "Không gian token 32-bit FNV-1a hình tròn sắp xếp mọi điểm node ảo và phân giải key theo chiều kim đồng hồ bằng tìm kiếm nhị phân.",
        healthyBehavior:
          "Phân giải bất kỳ key nào một cách tất định trong thời gian O(log(N × V)) để mọi client/proxy đồng thuận về chủ sở hữu key.",
        failureMode:
          "Nếu các proxy khác nhau giữ danh sách thành viên shard cũ trong lúc scale, đọc/ghi split-brain có thể tạm thời đánh vào các shard khác nhau.",
        tuningTip:
          "Phát tán cập nhật thành viên vòng một cách nhất quán qua bộ điều phối (etcd/ZooKeeper/gossip) hoặc dùng consistent-hash-with-bounded-loads.",
      },
    },
    quiz: {
      "ch-q1": {
        conceptTag: "Di chuyển key tối thiểu",
        question:
          "Bạn vận hành cụm Memcached 4 node và thêm node thứ 5. Xấp xỉ tỷ lệ phần trăm key cache nào phải di chuyển dưới Consistent Hashing so với `hash(key) % N` ngây thơ?",
        explanation:
          "Consistent Hashing chỉ di chuyển ~1/N_new (~20% khi từ 4 -> 5 node) để nạp đều cho shard mới, giữ nguyên ~80% mục cache ấm còn lại.",
        options: {
          a: {
            text: "Consistent Hashing di chuyển ~1/5 (20%) số key, trong khi `hash(key) % N` ngây thơ ánh xạ lại ~80% số key.",
          },
          b: {
            text: "Consistent Hashing di chuyển 80% số key, trong khi modulo ngây thơ di chuyển 20%.",
            whyWrong:
              "Các tỷ lệ bị đảo ngược: modulo ngây thơ ánh xạ lại ~(N-1)/N key, còn băm nhất quán chỉ di chuyển ~1/N.",
          },
          c: {
            text: "Cả hai thuật toán đều di chuyển chính xác 50% số key bất kể N bằng bao nhiêu.",
            whyWrong:
              "Không thuật toán nào di chuyển cố định 50%; modulo ngây thơ tiến dần về 100% xáo trộn khi N tăng trong khi băm nhất quán thu nhỏ về 1/N.",
          },
          d: {
            text: "Consistent Hashing di chuyển 0% số key — không một key hiện có nào rơi vào node thứ 5.",
            whyWrong:
              "Nếu 0% key di chuyển, node thứ 5 sẽ ngồi trống rỗng hoàn toàn và không phục vụ được key nào!",
          },
        },
      },
      "ch-q2": {
        conceptTag: "Mục đích của Node ảo",
        question:
          "Vì sao các hệ thống thực tế như Dynamo, Cassandra và Envoy gán nhiều node ảo (vnode) cho mỗi shard vật lý thay vì chỉ đặt mỗi shard một lần trên vòng?",
        explanation:
          "Khi chỉ có 1 token mỗi node trên cụm 3 node, khoảng cách cung ngẫu nhiên thường xuyên khiến một shard nắm 50–60% số key. Nhiều vnode làm phẳng độ dài cung và phân tán việc khôi phục failover đều qua mọi máy còn lại.",
        options: {
          a: {
            text: "Để giảm độ lệch phân phối key khi số lượng shard nhỏ và trải đều tải tái cân bằng qua các node còn sống nếu một node sập.",
          },
          b: {
            text: "Vì số nguyên 32-bit chỉ cho phép đặt 4 server vật lý trên vòng tròn nếu thiếu node ảo.",
            whyWrong:
              "Vòng 32-bit có tới 4,29 tỷ vị trí; vnode giải quyết phương sai/độ lệch thống kê chứ không phải cạn kiệt số nguyên.",
          },
          c: {
            text: "Để thay thế hàm băm FNV-1a bằng Round Robin.",
            whyWrong:
              "Vnode vẫn dùng Consistent Hashing trên các token vòng, không phải Round Robin.",
          },
          d: {
            text: "Để đảm bảo mọi key tự động được lưu trữ dự phòng trên tất cả N node.",
            whyWrong:
              "Hệ số nhân bản là một quy tắc đi theo chiều kim đồng hồ qua N-node riêng; vnode cân bằng quyền sở hữu chính.",
          },
        },
      },
      "ch-q3": {
        conceptTag: "Tra cứu chiều kim đồng hồ",
        question:
          "Trên vòng băm nhất quán `[0, 2^32 - 1]`, một key băm ra `4,290,000,000`, lớn hơn mọi token shard đang có trên vòng. Shard nào sở hữu key đó?",
        explanation:
          "Vì vòng cuộn theo modulo 2^32, bất kỳ key nào băm vượt qua token cao nhất sẽ cuộn theo chiều kim đồng hồ về `ringPoints[0]` (vị trí băm nhỏ nhất).",
        options: {
          a: {
            text: "Shard sở hữu token nhỏ nhất trên vòng (cuộn theo chiều kim đồng hồ qua `2^32 - 1` quay về `0`).",
          },
          b: {
            text: "Key bị hủy bỏ kèm lỗi băm vượt giới hạn.",
            whyWrong:
              "Vòng băm mang tính tuần hoàn; các phép tra cứu cuộn modulo `2^32` về token đầu tiên.",
          },
          c: {
            text: "Shard sở hữu token lớn nhất nhỏ hơn hẳn giá trị băm của key.",
            whyWrong:
              "Consistent Hashing chuẩn đi theo chiều kim đồng hồ (tiến lên) tới token kế tiếp, cuộn vòng về token nhỏ nhất — không đi lùi.",
          },
          d: {
            text: "Load Balancer phát quảng bá key đó tới mọi shard.",
            whyWrong:
              "Quyền sở hữu trên vòng luôn tất định và trỏ tới một token chính duy nhất.",
          },
        },
      },
      "ch-q4": {
        conceptTag: "Giới hạn Hot Key",
        question:
          "Ngay cả với 128 node ảo mỗi shard, một key người dùng nổi tiếng (`profile:celebrity_1`) nhận 50.000 RPS trong khi các key khác nhận 5 RPS. Consistent Hashing có ngăn được `shard-b` (chủ sở hữu của nó) bị quá tải không?",
        explanation:
          "Các hot key ('bài toán người nổi tiếng') đòi hỏi giải pháp phụ trợ như thêm muối vào key (`key#0..k`), cache L1 cục bộ trong tiến trình, hoặc Consistent Hashing with Bounded Loads của Google.",
        options: {
          a: {
            text: "Không — Consistent Hashing cân bằng số lượng key qua các shard chứ không cân bằng lưu lượng theo từng key; một hot key vẫn dội thẳng vào một shard chủ sở hữu duy nhất.",
          },
          b: {
            text: "Có — Consistent Hashing tự động chia nhỏ một hot key qua tất cả các vnode cùng lúc.",
            whyWrong:
              "Một key tất định chỉ băm ra một vị trí chính trên vòng, nên mọi request cho đúng key đó đều đánh vào cùng một shard.",
          },
          c: {
            text: "Có — thêm shard thứ 4 tự động cắt giảm 75% lưu lượng tới `profile:celebrity_1`.",
            whyWrong:
              "Thêm shard chỉ phân phối lại ~25% tập key, vẫn để nguyên hot key đơn lẻ đó ánh xạ vào một shard.",
          },
          d: {
            text: "Không — vì FNV-1a trả về `0` cho bất kỳ chuỗi nào có dấu gạch dưới.",
            whyWrong:
              "FNV-1a băm đồng đều mọi chuỗi byte bất kỳ mà không đối xử đặc biệt với dấu gạch dưới.",
          },
        },
      },
      "ch-q5": {
        conceptTag: "Stateful so với Stateless",
        question:
          "Khi nào bạn nên ưu tiên Consistent Hashing hơn Least Connections trong một proxy L7 hoặc bộ định tuyến phân tán?",
        explanation:
          "Consistent Hashing tỏa sáng cho sharding cache (Memcached/Redis/định tuyến biên CDN) và phân vùng actor có trạng thái, nơi việc định tuyến một key nhất quán về cùng một shard giúp tránh nhân bản trạng thái dư thừa.",
        options: {
          a: {
            text: "Khi định tuyến tới các cache trong bộ nhớ phân mảnh, shard chủ sở hữu hoặc backend sticky có trạng thái nơi gắn kết key tối đa hóa tỷ lệ trúng cache.",
          },
          b: {
            text: "Khi mọi backend đều 100% stateless và không dùng chung trạng thái cache cục bộ nào.",
            whyWrong:
              "Backend stateless không có trạng thái gắn với key sẽ chẳng hưởng lợi gì từ gắn kết key và cân bằng tốt hơn dưới Least Connections.",
          },
          c: {
            text: "Khi một hot key duy nhất sinh ra 95% lưu lượng của cả cụm.",
            whyWrong:
              "Gửi 95% lưu lượng vào một shard qua băm key gây sập ngay lập tức; thay vào đó cần cache stateless hoặc nhân bản.",
          },
          d: {
            text: "Khi bạn muốn mọi request từ cùng một người dùng mỗi lần lại chạm vào một backend khác nhau.",
            whyWrong:
              "Consistent Hashing cố tình ghim cùng một key vào cùng một backend một cách nhất quán.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Amazon Dynamo & Apache Cassandra",
        scenario:
          "Phân vùng hàng petabyte bản ghi key-value qua các node lưu trữ bằng các node ảo (`num_tokens`) trên một vòng nhất quán.",
        whyItFits:
          "Các node có thể gia nhập hoặc rời cụm với lượng dữ liệu luân chuyển có giới hạn (~1/N dữ liệu) thay vì phải re-shard toàn bộ database.",
      },
      {
        system: "Discord & Envoy Ring-Hash / Định tuyến Maglev",
        scenario:
          "Định tuyến nhất quán các sự kiện guild chat thời gian thực hoặc các shard cache bộ nhớ lớn tới đúng worker stateful sở hữu guild/key đó.",
        whyItFits:
          "Tối đa hóa độ ấm của cache cục bộ và tính cục bộ trạng thái từng guild trong khi giảm thiểu gián đoạn khi triển khai cuốn chiếu.",
      },
    ],
    tradeOffs: {
      pros: [
        "Thêm hoặc gỡ bỏ một shard chỉ ánh xạ lại ~1/N số key, ngăn ngừa cơn bão trượt cache toàn cụm.",
        "Node ảo đạt độ cân bằng số lượng key chặt chẽ ngay cả trên cụm nhỏ và hỗ trợ số lượng vnode theo trọng số năng lực.",
      ],
      cons: [
        "Không bảo vệ được trước các 'hot key' lệch tải — toàn bộ lưu lượng của một key viral dồn hết vào một shard sở hữu.",
        "Đòi hỏi các proxy/client duy trì danh sách thành viên cụm đồng bộ để tránh định tuyến split-brain tạm thời.",
      ],
      useWhen:
        "Phân vùng cache, kho lưu trữ key-value sharded hoặc các worker stateful nơi việc định tuyến nhất quán một key tới cùng shard giúp tăng tỷ lệ trúng cache hoặc bảo toàn tính cục bộ.",
      avoidWhen:
        "Các backend hoàn toàn stateless (hãy dùng Least Connections/Round Robin) hoặc lưu lượng bị chi phối bởi một hot key đơn lẻ mà không có salting/nhân bản.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Sử dụng hàm băm tất định 32-bit FNV-1a (`fnv1a32`) trên 120 key tổng hợp đồng đều (`tenant-key:1..120`).",
        "Các key có tần suất tra cứu bằng nhau mà không mô phỏng lưu lượng hot-key lệch theo phân phối Zipf.",
      ],
      limitations: [
        "Minh họa quyền sở hữu shard chính mà không mô hình hóa hệ số nhân bản (đi vòng chiều kim đồng hồ qua `R=3` replica) hay Consistent Hashing with Bounded Loads.",
        "Không mô hình hóa chi phí băng thông di trú dữ liệu vật lý khi các key thực sự dời sang shard mới thêm.",
      ],
      disclaimer:
        "Trình trực quan hóa topology vòng tất định xây dựng trên `fnv1a32`; các vòng lưu trữ production còn phải xử lý hinted handoff, sửa chữa anti-entropy và bảo vệ trước hot-key.",
    },
    references: {
      "ref-karger-1997": {
        title: "Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web",
        note: "Bài báo gốc giới thiệu Consistent Hashing và chứng minh cận di chuyển key tối thiểu ~1/N.",
      },
      "ref-dynamo-2007": {
        title: "Dynamo: Amazon's Highly Available Key-Value Store",
        note: "Trình bày chi tiết cách các node ảo trên vòng băm nhất quán triệt tiêu độ lệch và làm mượt tái cân bằng khi node gia nhập/rời đi.",
      },
    },
  },

  // =========================================================================
  // 16. Auto Scaling
  // =========================================================================
  "t2-16-auto-scaling": {
    title: "Auto Scaling (Tự động mở rộng)",
    subtitle:
      "Điều chỉnh số lượng replica đàn hồi, độ trễ khởi động nguội (cold-start) và cửa sổ cooldown chống dao động",
    summary:
      "Tìm hiểu cách Auto Scaling khớp số lượng replica với các đợt lưu lượng biến động, vì sao cold start tạo ra khoảng trễ nguy hiểm trong các đợt tăng đột biến, và cách target tracking kết hợp cửa sổ cooldown ngăn chặn dao động liên hồi (thrashing).",
    learningObjectives: [
      "Định cỡ số lượng replica ngang một cách linh hoạt để hấp thụ các đợt tăng lưu lượng trong ngân sách độ trễ p95 mục tiêu.",
      "Giải thích vì sao độ trễ cấp phát (khởi động VM, kéo container, làm ấm JIT, làm ấm sẵn connection pool) tạo ra lỗ hổng cold-start trong các đợt bùng nổ gắt.",
      "Thiết kế các chỉ số target-tracking, thời gian cooldown bất đối xứng và cửa sổ ổn định khi thu hẹp (scale-in) để tránh dao động năng lực (thrashing).",
    ],
    theorySections: {
      "as-elasticity-math": {
        heading: "Năng lực đàn hồi & Chính sách Target-Tracking",
        summary:
          "Auto Scaling tự động điều chỉnh số replica N để mức sử dụng luôn giữ quanh một mục tiêu an toàn (ví dụ 60–70% CPU hoặc concurrency có giới hạn) qua các đỉnh và đáy trong ngày.",
        body: "Lưu lượng hiếm khi đứng yên một chỗ — các trang thương mại điện tử thấy đỉnh ban ngày gấp 5 lần đáy lúc 3 giờ sáng, còn các đợt mở bán vé kích hoạt bùng nổ 10x bất ngờ. Cấp phát cố định cho mức đỉnh gây lãng phí khổng lồ chi phí cloud; cấp phát cho mức trung bình sẽ sụp đổ khi gặp đỉnh. Bộ tự động mở rộng (như Kubernetes HPA hay AWS Auto Scaling) đánh giá một công thức mở rộng định kỳ, chẳng hạn `desiredReplicas = ceil(currentReplicas * (currentMetric / targetMetric))`. Trong bài lab này, mỗi replica có 3 slot concurrency ở độ trễ trung bình ~25 ms (tối đa lý thuyết ~120 RPS, thoải mái ở ~90–100 RPS). Ở đợt bùng nổ mặc định 220 RPS, 2 replica (trần ~240 RPS) chạy trên 90% công suất và đẩy p95 vượt quá 100 ms; scale out lên 3 hoặc 4 replica kéo mức sử dụng từng node xuống vùng đẹp 45–60% và khôi phục p95 <= 85 ms.",
        keyPoints: [
          "Luôn đặt mục tiêu mức sử dụng 60–70% (không phải 95%) để các replica hiện có còn dư địa đệm trong lúc replica mới khởi động.",
          "Ưu tiên các chỉ số dẫn dắt (độ sâu hàng đợi, RPS mỗi pod, số kết nối đang chạy) hơn trung bình CPU trễ 5 phút.",
          "Bắt buộc `minReplicas >= 2` qua các Availability Zone để quá trình scale-in không bao giờ tước mất khả năng chịu lỗi N+1.",
        ],
      },
      "as-cold-start-and-cooldown": {
        heading: "Cold Start, Cửa sổ Cooldown và Thrashing",
        summary:
          "Các instance mới cần hàng giây tới hàng phút để khởi động và làm ấm cache; mở rộng thiếu cửa sổ ổn định sẽ gây dao động dữ dội.",
        body: "Auto Scaling **không bao giờ tức thời**. Khởi chạy một replica mới phải gánh độ trễ cold-start hạ tầng: xếp lịch đặt pod, kéo container image (hoặc boot VM), khởi động ứng dụng, khởi tạo TLS/DB connection pool, biên dịch JIT và vượt qua `healthyThreshold` của health check — thường mất 20–90 giây (hoặc 3–5 phút với các VM nặng). Trong suốt khoảng trễ cold-start đó, các replica hiện tại phải gánh 100% cú sốc! Hơn nữa, nếu bộ autoscaler lập tức scale out tiếp chỉ sau 10 giây vì CPU vẫn cao trong khi node trước chưa khởi động xong, nó sẽ cấp phát thừa thãi dữ dội — rồi lại thu hẹp quá gắt ngay khi tải hạ xuống, gây ra **dao động (thrashing)**. Các chính sách production áp dụng cooldown bất đối xứng: cooldown scale-out nhanh (ví dụ 30–60 giây), cửa sổ ổn định scale-in chậm (ví dụ 5 phút), và scale theo lịch/dự đoán trước các sự kiện đã biết.",
        keyPoints: [
          "Chi phí cold-start = thời gian cấp phát + khởi động app + làm ấm JIT/cache + duyệt qua health-check của LB.",
          "Cửa sổ cooldown / ổn định ngăn việc hành động dựa trên chỉ số trễ trước khi các replica vừa mở kịp bắt đầu phục vụ.",
          "Với các đợt bùng nổ chớp nhoáng (ví dụ Push Notification hay quảng cáo Super Bowl), auto-scaling phản ứng là quá chậm — hãy dùng làm ấm trước (pre-warming) hoặc scale theo lịch.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Autoscale p95 <= 85ms",
    },
    guidedSteps: {
      "as-step-1": {
        title: "Chẩn đoán cấp phát thiếu ở 220 RPS (2 Replica)",
        instruction:
          "Chạy mô phỏng ở mức mặc định 220 RPS với `Replicas: 2x` và quan sát `api-1` và `api-2` chạy sát ngưỡng bão hòa.",
        recommendedAction:
          "Cho ~30 request chạy ở 220 RPS với 2x replica và quan sát độ sâu hàng đợi cùng độ trễ p95.",
        observationPrompt:
          "Ở 220 RPS so với tổng năng lực ~240 RPS, mức sử dụng vượt >90%, đẩy hàng đợi đi lên và kéo p95 vượt qua 85 ms.",
      },
      "as-step-2": {
        title: "Scale Out lên 3x và 4x Replica",
        instruction:
          "Nhấn `Replicas: 3x` (hoặc `4x`) trong khi giữ lưu lượng ở 220 RPS và quan sát việc thêm replica dọn sạch hàng đợi như thế nào.",
        recommendedAction:
          "Chuyển Replicas sang `3x` hoặc `4x`, cho >= 30 request hoàn tất và kiểm tra p95 <= 85 ms.",
        observationPrompt:
          "Với 3–4 replica (năng lực 360–480 RPS), mức sử dụng tụt xuống dưới 65%, hàng đợi giữ gần 0 và p95 ổn định thấp hơn hẳn 85 ms.",
      },
      "as-step-3": {
        title: "Thử đỉnh bùng nổ (400 RPS) và rủi ro Scale-In (1x)",
        instruction:
          "Thử nghiệm `400 RPS` với `4x` replica, đồng thời thử hạ xuống `1x` ở `100 RPS` rồi vọt lại `220 RPS` để quan sát quá tải khi thu hẹp quá sâu.",
        recommendedAction:
          "So sánh 400 RPS ở 4x với 2x để thấy các trần bão hòa của fleet.",
        observationPrompt:
          "Ngay cả 4x replica (tối đa ~480 RPS) cũng chạy khá căng ở 400 RPS (~83% công suất) — cho thấy vì sao vùng đệm dư địa và mức sàn replica tối thiểu lại quan trọng.",
      },
    },
    experiments: {
      "as-exp-target-headroom": {
        title: "Số lượng Replica so với Điểm uốn bão hòa",
        hypothesis:
          "Mở rộng từ 2x lên 4x replica ở 220 RPS sẽ giảm một nửa mức sử dụng trên mỗi node và kéo độ trễ p95 xuống dưới 85 ms rất xa.",
        controlsToAdjust: ["RPS -> 220", "Replicas -> 2x, rồi 3x, rồi 4x"],
        expectedObservation:
          "Ở 2x, hàng đợi dao động cao và p95 vượt 85 ms; ở 3x và 4x, độ sâu hàng đợi duy trì tối thiểu và p95 tụt xuống dưới ~50–60 ms.",
        takeaway:
          "Các bộ autoscaler target-tracking giữ mức sử dụng quanh 60–70% thay vì 95% để các đợt tăng vọt không lập tức phá vỡ SLA p95.",
      },
      "as-exp-under-provisioned-crash": {
        title: "Mức sàn Scale-In nguy hiểm (`1x` Replica)",
        hypothesis:
          "Thu hẹp xuống còn `1x` replica ở 100 RPS khiến độ dự phòng bằng 0; làm sập `api-1` hoặc gặp cú nhảy đột ngột lên 220 RPS sẽ gây sập dịch vụ tức thì.",
        controlsToAdjust: [
          "Replicas -> 1x",
          "RPS -> 100, rồi 220 (hoặc crash api-1)",
        ],
        expectedObservation:
          "1x replica (trần ~120 RPS) bão hòa hoàn toàn ở 220 RPS và chịu tỷ lệ lỗi 100% nếu `api-1` sập.",
        takeaway:
          "Autoscaler trên production bắt buộc phải áp dụng `minReplicas >= 2` xuyên suốt các Availability Zone.",
      },
    },
    challenge: {
      title: "Scale Out để hấp thụ đợt bùng nổ 220 RPS dưới 85 ms p95",
      prompt:
        "Điều chỉnh số lượng replica của fleet sao cho ít nhất 30 request hoàn tất ở mức 220+ RPS với p95 <= 85 ms và tỷ lệ lỗi <= 2% (0.02).",
      hints: [
        "Với 2x replica, tổng năng lực (~240 RPS) quá sát 220 RPS, gây xếp hàng vượt 85 ms p95.",
        "Dùng bộ chọn `Replicas` (`3x` hoặc `4x`) để thêm năng lực đàn hồi trong khi giữ mọi replica khỏe mạnh.",
      ],
      successMessage:
        "Đạt SLA Autoscaling! Mở rộng lên 3x–4x replica đã hạ mức sử dụng về vùng an toàn và giữ p95 dưới 85 ms.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Lưu lượng bùng nổ",
        role: "Mô phỏng các đợt lưu lượng đến tăng vọt (220–400 RPS) làm quá tải các fleet cố định cấp phát thiếu.",
        healthyBehavior:
          "Nhận phản hồi dưới 85 ms ngay khi đủ số replica đàn hồi đi vào hoạt động.",
        failureMode:
          "Gặp rớt request tràn hàng đợi trong cửa sổ cold-start nếu replica khởi động chậm hơn bước nhảy lưu lượng đột ngột.",
        tuningTip:
          "Ghép autoscaling phản ứng với rate limiting ở biên hoặc load shedding êm dịu cho các đợt đám đông 10x cực đoan.",
      },
      "lb-primary": {
        label: "LB tự mở rộng",
        role: "Cân bằng tải bằng `least_connections` qua pool động gồm các replica `api-1`..`api-N`.",
        healthyBehavior:
          "Định tuyến vòng qua các node đang khởi động hoặc bị sập cho tới khi vượt qua `healthyThreshold = 2`.",
        failureMode:
          "Nếu một pod vừa boot lọt vào vòng quay trước khi JIT/cache ấm lên, nó có thể làm vọt p95 trừ khi bật slow-start warmup.",
        tuningTip:
          "Cấu hình readiness probe tách biệt khỏi liveness probe để các pod đang boot chưa sẵn sàng không bao giờ nhận lưu lượng thật.",
      },
      "api-1": {
        label: "Replica 1",
        role: "Replica nền tảng thường trực (3 slot, độ trễ trung bình ~25 ms, trần ~120 RPS).",
        healthyBehavior:
          "Chia sẻ lưu lượng ổn định cùng các replica anh em với thời gian chờ hàng đợi thấp.",
        failureMode:
          "Trở thành một điểm lỗi đơn bị quá tải nếu scale-in thu hẹp fleet xuống tận 1x.",
        tuningTip:
          "Đặt `minReplicas >= 2` (hoặc `>= 3` cho đa AZ) để `api-1` không bao giờ phải gánh production một mình.",
      },
      "api-2": {
        label: "Replica 2",
        role: "Replica nền tảng thứ hai đảm bảo tính sẵn sàng N+1; nhưng đứng cùng `api-1` vẫn không đủ cho mức 220+ RPS.",
        healthyBehavior:
          "Xử lý thoải mái ~73 RPS ở mức 3x hoặc ~55 RPS ở mức 4x dưới tải 220 RPS.",
        failureMode:
          "Ở 2x dưới 220 RPS, chạy trên 90% công suất nơi hàng đợi phi tuyến phá vỡ ngân sách p95 85 ms.",
        tuningTip:
          "Giữ ngưỡng mục tiêu CPU/concurrency quanh 60–65% thay vì 85–90% để chừa vùng đệm phản ứng cho cold-start.",
      },
    },
    quiz: {
      "as-q1": {
        conceptTag: "Cooldown và Thrashing",
        question:
          "Chế độ lỗi nào xảy ra nếu một autoscaler không có cửa sổ cooldown / ổn định và đánh giá chỉ số mỗi 10 giây trong khi container mới mất 45 giây để khởi động?",
        explanation:
          "Hành động dựa trên các chỉ số có độ trễ trước khi các thao tác mở rộng trước đó khởi động xong và hấp thụ tải sẽ dẫn tới scale-out chồng chất nối tiếp bởi các đợt scale-in quá sớm (thrashing).",
        options: {
          a: {
            text: "Dao động và cấp phát thừa ('thrashing'): nó liên tục phóng thêm các replica thừa trước khi đợt đầu kịp boot xong, rồi lại tắt hàng loạt một cách gắt gao.",
          },
          b: {
            text: "Các container khởi động tức thì trong 0 mili-giây để khớp với vòng lặp 10 giây.",
            whyWrong:
              "Tần suất polling của controller không thể tăng tốc việc kéo container image hay khởi tạo tiến trình.",
          },
          c: {
            text: "Load Balancer tự động chuyển từ HTTP sang UDP.",
            whyWrong:
              "Thời gian của autoscaler không làm thay đổi giao thức giao vận của ứng dụng.",
          },
          d: {
            text: "Các replica hiện có tự động nhân đôi số core CPU vật lý của chúng.",
            whyWrong:
              "Autoscaler ngang chỉ thêm/bớt instance; chúng không biến đổi silicon CPU theo chiều dọc trên host đang chạy.",
          },
        },
      },
      "as-q2": {
        conceptTag: "Dư địa mức sử dụng mục tiêu",
        question:
          "Vì sao các chính sách Kubernetes HPA / cloud autoscaling trên production thường nhắm mục tiêu ~60–70% CPU hoặc concurrency thay vì 95%?",
        explanation:
          "Nhắm mục tiêu 60–70% tạo cho các replica hiện có đủ khoảng trống để hấp thụ đà tăng tải trong khi các instance mới kéo image, khởi động và vượt qua readiness probe.",
        options: {
          a: {
            text: "Độ trễ xếp hàng tăng dốc đứng từ trên ~75–80%, và 30–40% dư địa giúp hấp thụ các đợt tăng vọt trong suốt độ trễ boot cold-start của replica mới.",
          },
          b: {
            text: "Kernel Linux lập tức panic bất cứ khi nào CPU vượt qua 75%.",
            whyWrong:
              "Linux vận hành bình thường ở 100% CPU; vấn đề là độ trễ xếp hàng phi tuyến và thiếu dư địa chịu bùng nổ.",
          },
          c: {
            text: "Load Balancer từ chối định tuyến tới các server chạy trên 70% CPU.",
            whyWrong:
              "Load Balancer không từ chối server khỏe mạnh chỉ vì 70% CPU trừ khi được cấu hình load shedding tùy chỉnh.",
          },
          d: {
            text: "Nhà cung cấp cloud tính phí gấp ba mỗi giây khi vượt quá 70% CPU.",
            whyWrong:
              "Cách tính cước VM/container tiêu chuẩn dựa trên thời gian cấp phát instance, không dựa trên phần trăm sử dụng CPU.",
          },
        },
      },
      "as-q3": {
        conceptTag: "Dự đoán so với Phản ứng",
        question:
          "Bạn vận hành một dịch vụ bán vé dự kiến đón cú sốc lưu lượng tức thời gấp 20 lần đúng 10:00 sáng khi mở bán vé concert. Vì sao autoscaling thuần túy theo phản ứng là không đủ?",
        explanation:
          "Các đợt bùng nổ dạng bậc thang đã biết trước đòi hỏi làm ấm trước theo lịch hoặc dự đoán trước 10–15 phút để các replica đã ấm sẵn sàng qua health check từ trước 10:00 sáng.",
        options: {
          a: {
            text: "Mở rộng phản ứng chỉ kích hoạt sau khi đỉnh 10:00 sáng đã ập đến; độ trễ cold start 60 giây khiến trang web sập trước khi replica mới kịp sẵn sàng.",
          },
          b: {
            text: "Autoscaler phản ứng chỉ scale xuống và không bao giờ thêm replica.",
            whyWrong:
              "Autoscaler phản ứng xử lý cả scale-out lẫn scale-in, chỉ là quá chậm cho các cú nhảy bậc thang tức thời.",
          },
          c: {
            text: "Consistent Hashing ngăn không cho chạy quá 2 replica trước buổi trưa.",
            whyWrong:
              "Các web replica stateless không dùng Consistent Hashing để khóa số lượng replica.",
          },
          d: {
            text: "Scheduled scaling xóa sạch database trước 10:00 sáng.",
            whyWrong:
              "Scheduled scaling cấp phát trước năng lực tính toán đón đầu các sự kiện lưu lượng đã biết.",
          },
        },
      },
      "as-q4": {
        conceptTag: "Cooldown bất đối xứng",
        question:
          "Vì sao Kubernetes HPA mặc định dùng cửa sổ ổn định cho scale-in dài hơn nhiều (ví dụ 5 phút) so với scale-out (ví dụ 0–30 giây)?",
        explanation:
          "Thiệt hại về tính sẵn sàng do cấp phát thiếu đắt đỏ hơn nhiều so với việc trả tiền thêm vài phút cho các replica nhàn rỗi trong một khoảng lắng ngắn.",
        options: {
          a: {
            text: "Scale out nhanh bảo vệ tính sẵn sàng cho người dùng, trong khi trì hoãn scale-in tránh vứt bỏ năng lực đã ấm trong các khoảng tụt tải ngắn.",
          },
          b: {
            text: "Kết thúc một pod mất 5 phút xác minh mật mã của DNS.",
            whyWrong:
              "Việc tắt pod chỉ mất vài giây (cộng thêm rút tải êm dịu); cửa sổ 5 phút là một chính sách trễ ngưỡng chủ đích.",
          },
          c: {
            text: "Kubernetes cấm scale out nhiều hơn một lần mỗi ngày.",
            whyWrong:
              "HPA cho phép scale-out nhanh trong vài giây/phút để bảo vệ SLA độ trễ.",
          },
          d: {
            text: "Scale-in đòi hỏi phải khởi động lại toàn bộ cụm database.",
            whyWrong:
              "Scale-in pod stateless rút tải từng pod ứng dụng riêng lẻ mà không cần khởi động lại database.",
          },
        },
      },
      "as-q5": {
        conceptTag: "Công thức HPA",
        question:
          "Một chính sách HPA đặt mục tiêu trung bình 60% CPU trên một fleet 4-replica hiện đang chạy ở mức trung bình 90% CPU. Công thức `ceil(currentReplicas * (currentMetric / targetMetric))` sẽ yêu cầu bao nhiêu replica?",
        explanation:
          "Áp dụng tỷ lệ target-tracking chuẩn: `ceil(4 × (90 / 60)) = ceil(6.0) = 6` replica, đưa mức CPU trung bình trở về đúng 60%.",
        options: {
          a: {
            text: "5 replica",
            whyWrong: "4 × (90 / 60) = 4 × 1.5 = 6 replica, không phải 5.",
          },
          b: {
            text: "6 replica",
          },
          c: {
            text: "8 replica",
            whyWrong:
              "8 replica sẽ kéo CPU xuống còn 45%, vượt lố mục tiêu 60%.",
          },
          d: {
            text: "2 replica",
            whyWrong:
              "Thu hẹp xuống khi CPU hiện tại (90%) đang vượt mục tiêu (60%) sẽ làm quá tải trầm trọng hơn.",
          },
        },
      },
    },
    realWorldUseCases: [
      {
        system: "Kubernetes Horizontal Pod Autoscaler (HPA) + KEDA",
        scenario:
          "Mở rộng các pod API stateless dựa trên chỉ số RPS/concurrency và các pod worker dựa trên độ trễ consumer Kafka hoặc độ sâu hàng đợi SQS.",
        whyItFits:
          "Các chỉ số hàng đợi/RPS hướng sự kiện kích hoạt scale-out sớm hơn nhiều so với trung bình CPU OS có độ trễ.",
      },
      {
        system: "Fleet Kết hợp Scheduled + Target-Tracking cho Streaming & E-Commerce (AWS Auto Scaling)",
        scenario:
          "Làm ấm sẵn fleet trước các buổi phát sóng thể thao trực tiếp hoặc đợt sale Prime Day, sau đó để target-tracking xử lý các biến động tinh.",
        whyItFits:
          "Kết hợp làm ấm trước mang tính dự đoán (xóa bỏ khoảng trống cold-start) với target-tracking mang tính phản ứng.",
      },
    ],
    tradeOffs: {
      pros: [
        "Khớp chi phí tính toán linh hoạt theo đường cong lưu lượng thực tế mà không cần can thiệp thủ công.",
        "Bảo vệ SLA p95 trong các đợt tăng trưởng tải tự nhiên không báo trước khi đi kèm các ngưỡng sử dụng an toàn.",
      ],
      cons: [
        "Độ trễ khởi động/làm ấm cold-start để lại một cửa sổ dễ tổn thương trong các đợt tăng đột ngột dạng bậc thang không dự đoán trước.",
        "Ngưỡng tinh chỉnh kém hoặc thiếu cooldown kích hoạt thrashing tốn kém và bão kết nối DB hạ nguồn.",
      ],
      useWhen:
        "Vận hành các workload stateless với đường cong ngày/đêm đoán trước được hoặc tăng trưởng lưu lượng tự nhiên từ từ nơi độ trễ scale-out 30–90 giây có thể chấp nhận được.",
      avoidWhen:
        "Xử lý các đợt bùng nổ chớp nhoáng 10x+ tức thời mà không có làm ấm trước theo lịch, hoặc mở rộng các database stateful đòi hỏi tái cân bằng dữ liệu chậm chạp.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Người học chủ động chuyển đổi số lượng replica (`1x`–`4x`) để kiểm tra mức sử dụng và độ trễ ổn định qua các kích thước fleet rời rạc.",
        "Mỗi replica cung cấp 3 slot concurrency ở độ trễ xử lý trung bình ~25 ms mà không bị bão hòa DB bên ngoài.",
      ],
      limitations: [
        "Không chạy bộ điều khiển PID/HPA vòng kín theo thời gian hay mô phỏng độ trễ cold-start kéo container image 45 giây trên dòng thời gian.",
        "Không mô hình hóa tình trạng cạn kiệt connection-pool của DB xảy ra khi 40 pod vừa khởi động đồng loạt mở 20 socket DB mỗi pod.",
      ],
      disclaimer:
        "Mô hình bước năng lực tương tác minh họa dư địa replica và các ngưỡng mở rộng; auto-scaling production còn phải tính toán thời gian cold-start, cooldown và giới hạn kết nối DB hạ nguồn.",
    },
    references: {
      "ref-k8s-hpa": {
        title: "Kubernetes Documentation — Horizontal Pod Autoscaling (Algorithm & Stabilization Window)",
        note: "Tài liệu về công thức tỷ lệ desiredReplicas, dải dung sai và cửa sổ ổn định thu hẹp bất đối xứng.",
      },
      "ref-aws-autoscaling": {
        title: "Amazon EC2 Auto Scaling — Target Tracking & Scaling Cooldowns",
        note: "Giải thích giai đoạn làm ấm instance, thời gian ân hạn health-check và cách ngăn chặn dao động mở rộng.",
      },
    },
  },
};
