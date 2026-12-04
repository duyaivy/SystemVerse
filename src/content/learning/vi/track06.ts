import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_06_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 41. Database Replication (Multi-Region & Lag/Partition Trade-offs)
  // =========================================================================
  "t6-41-database-replication": {
    title: "Database Replication",
    subtitle:
      "WAL replication đa vùng, replication lag xuyên vùng và trần chịu tải khi phân tách mạng",
    summary:
      "Mở rộng mô hình WAL replication một leader qua nhiều vùng địa lý trong topology DES trực tiếp, định lượng cách replication lag gây ra stale read và cách sự cố phân tách liên kết xuyên vùng dồn toàn bộ tải về primary.",
    learningObjectives: [
      "So sánh các topology replication single-leader, multi-leader và leaderless về độ trễ ghi, độ phức tạp xung đột và hành vi failover.",
      "Đo lường cách độ trễ WAL replication bất đồng bộ xuyên vùng (`replicaLagMs`) làm tăng tần suất stale read trên `pg-replica-eu` mà không làm tăng độ trễ thực thi truy vấn.",
      "Quan sát cách sự cố phân tách liên kết xuyên vùng hoặc sập replica dồn toàn bộ lưu lượng về `pg-primary`, làm lộ rõ trần bão hòa slot của primary.",
    ],
    theorySections: {
      "dist-rep-topologies": {
        heading: "Single-Leader, Multi-Leader và Leaderless Replication",
        summary:
          "Replication phân tán đánh đổi tính cục bộ khi ghi và khả năng chịu lỗi lấy độ phức tạp xử lý xung đột và replication lag.",
        body: "Trong **single-leader (primary-replica) replication**, mọi thao tác ghi đều đi qua một primary có thẩm quyền (`pg-primary`), nơi sắp xếp thứ tự các thay đổi trong Write-Ahead Log (WAL) và gửi bản ghi log sang các follower (`pg-replica-eu`). Vì mọi lệnh ghi đều qua một leader duy nhất, xung đột ghi được tránh một cách tự nhiên. **Multi-leader replication** đặt các primary cho phép ghi ở nhiều vùng để người dùng cục bộ có write RTT thấp, đổi lại xuất hiện xung đột ghi-ghi bất đồng bộ (đòi hỏi Last-Write-Wins, CRDTs hoặc hook gộp ở tầng ứng dụng). **Leaderless replication** (kiểu Dynamo) cho phép client gửi lệnh ghi trực tiếp tới nhiều replica bằng read/write quorum mà không có nút cổ chai một leader.",
        keyPoints: [
          "Single-leader replication giữ thứ tự ghi đơn giản và ngăn chặn bất thường ghi-ghi đồng thời trên cùng một dòng.",
          "Read replica xuyên vùng giảm độ trễ đọc cho người dùng ở xa (`pg-replica-eu`) trong khi vẫn dồn các lệnh ghi về `pg-primary`.",
          "Failover từ một primary đã chết sang async replica có nguy cơ mất các transaction đã commit nhưng WAL frame chưa kịp truyền sang, hoặc gây split-brain nếu primary cũ hồi phục mà không có fencing.",
        ],
      },
      "dist-rep-lag-and-partitions": {
        heading: "Lag xuyên vùng, Phân tách liên kết và Bão hòa khi dồn tải về Primary",
        summary:
          "Liên kết mạng diện rộng (WAN) vừa tạo ra replication lag thường trực vừa có thể đứt gãy đột ngột làm mất khả năng chia tải đọc.",
        body: "Trong topology `dist-db-replication` của chúng ta, `rw-router` dùng định tuyến theo trọng số (weight 1 tới `pg-primary`, weight 3 tới `pg-replica-eu`) để giảm tải 75% lượng đọc sang node `pg-replica-eu` 8 slot (~12 ms thực thi truy vấn cục bộ) trong khi giữ 4 slot của `pg-primary` (~20 ms thời gian thực thi trung bình). Tuy nhiên, `pg-replica-eu` mặc định có `320 ms` replication lag bất đồng bộ qua WAN, khiến khoảng ~32% lượt đọc trên replica gặp dữ liệu cũ trong mô hình DES. Tệ hơn, nếu phân tách liên kết xuyên vùng ngắt kết nối giữa `rw-router` và `pg-replica-eu`—hoặc nếu `pg-replica-eu` sập—100% lưu lượng dồn lên `pg-primary` 4 slot, làm node này bão hòa khi vượt ~200 RPS.",
        keyPoints: [
          "WAN RTT và hàng đợi apply WAL khiến các async replica xuyên vùng thường chậm hơn primary từ vài chục đến hàng trăm mili-giây.",
          "Phân tách liên kết cô lập `pg-replica-eu` vẫn bảo vệ tính nhất quán nếu lượt đọc chuyển về `pg-primary`, nhưng làm tổng năng lực đọc của cụm giảm đi hai phần ba.",
          "Để giới hạn stale read, cần giảm replication lag, định tuyến các lượt đọc nhạy cảm với độ trễ về `pg-primary`, hoặc áp dụng token Read-Your-Own-Writes theo session.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Replication Lag & Stale Reads",
    },
    guidedSteps: {
      "dist-rep-step-1": {
        title: "Quan sát Replication Lag xuyên vùng mặc định 320 ms",
        instruction:
          "Chạy mô phỏng `dist-db-replication` ở mức mặc định 160 RPS và replica lag 320 ms cho tới khi có ít nhất 30 request hoàn tất (settle).",
        recommendedAction:
          "Khởi chạy mô phỏng với các thông số mặc định và theo dõi cả p95 latency lẫn bộ đếm Stale Reads.",
        observationPrompt:
          "Chú ý rằng `pg-replica-eu` xử lý ~75% lưu lượng rất nhanh (~12 ms trung bình), giữ p95 thấp hơn hẳn 90 ms, nhưng replication lag 320 ms lại đẩy số stale read vượt xa ngưỡng 12.",
      },
      "dist-rep-step-2": {
        title: "Tiêm lỗi Phân tách liên kết xuyên vùng hoặc Sập Node",
        instruction:
          "Bật Link Partition (hoặc đánh sập `pg-replica-eu`) ở mức 160–220 RPS để quan sát `rw-router` chuyển toàn bộ lưu lượng sang `pg-primary`.",
        recommendedAction:
          "Bật công tắc link partition, quan sát độ sâu hàng đợi và p95 latency của `pg-primary` tăng vọt, sau đó khôi phục liên kết.",
        observationPrompt:
          "Quan sát thấy việc loại bỏ `pg-replica-eu` giúp xóa bỏ stale read từ replica, nhưng lại đẩy `pg-primary` (4 slot) tới sát ngưỡng bão hòa ở mức 160–220 RPS.",
      },
      "dist-rep-step-3": {
        title: "Tinh chỉnh Lag dưới ngưỡng SLA mà không mất năng lực chia tải đọc",
        instruction:
          "Khôi phục liên kết tới `pg-replica-eu`, giảm Replica Lag xuống dưới ~100 ms (ví dụ 40–60 ms), reset chỉ số và để 30+ request hoàn tất.",
        recommendedAction:
          "Điều chỉnh Replica Lag xuống <= 60 ms, bấm Reset và chạy cho tới khi >= 30 request hoàn tất với p95 <= 90 ms và Stale Reads <= 12.",
        observationPrompt:
          "Xác nhận rằng giữ lag xuyên vùng ở mức chặt giúp bảo toàn khả năng chia tải đọc theo chiều ngang (p95 thấp) đồng thời giữ stale read trong ngưỡng mục tiêu.",
      },
    },
    experiments: {
      "dist-rep-exp-lag-sweep": {
        title: "WAN Lag vs. Tích lũy Stale Read",
        hypothesis:
          "Tăng Replica Lag từ 40 ms lên 400 ms ở mức 160 RPS sẽ làm stale read tăng khoảng một bậc độ lớn trong khi p95 phản hồi gần như không đổi.",
        controlsToAdjust: [
          "RPS -> 160",
          "Replica Lag -> so sánh 40 ms vs. 400 ms (reset chỉ số giữa các lần chạy)",
        ],
        expectedObservation:
          "Query latency p95 vẫn thấp (~35–55 ms) ở cả hai lần chạy vì `pg-replica-eu` thực thi lượt đọc cục bộ trong ~12 ms, nhưng stale read tăng vọt ở mức lag 400 ms.",
        takeaway:
          "Chỉ số HTTP latency ở tầng ứng dụng không thể phát hiện replication lag; phải giám sát trực tiếp WAL replay lag.",
      },
      "dist-rep-exp-partition-collapse": {
        title: "Sụp đổ năng lực khi Phân tách liên kết ở RPS cao",
        hypothesis:
          "Ở mức 220 RPS, bật link partition để cô lập `pg-replica-eu` sẽ đẩy `pg-primary` vượt quá công suất 4 slot (trần lý thuyết ~200 RPS) và làm p95 latency tăng vọt.",
        controlsToAdjust: [
          "RPS -> 220",
          "Link Partition Toggle -> phân tách liên kết tới pg-replica-eu",
        ],
        expectedObservation:
          "Ngay khi `pg-replica-eu` mất kết nối, `pg-primary` xếp hàng chờ dày đặc và p95 latency vượt quá 90 ms (hoặc request bị timeout).",
        takeaway:
          "Luôn dự phòng headroom cho primary—hoặc bật cơ chế load shedding êm dịu—để chống đỡ khi phân tách liên kết vùng dồn toàn bộ tải đọc từ replica về primary.",
      },
    },
    challenge: {
      title: "Cân bằng chia tải đa vùng và độ tươi dữ liệu",
      prompt:
        "Giữ lưu lượng thông suốt trong `dist-db-replication` sao cho ít nhất 30 request hoàn tất với p95 latency <= 90 ms và Stale Reads <= 12.",
      hints: [
        "Giảm Replica Lag xuống dưới ~80 ms sẽ cắt giảm mạnh các sự kiện `REPLICA_LAG_STALE_READ` trong khi vẫn giữ `pg-replica-eu` hoạt động.",
        "Reset chỉ số mô phỏng sau khi thay đổi lag hoặc khôi phục phân tách liên kết để xóa số stale read đã tích lũy trước đó.",
      ],
      successMessage:
        "Đạt cân bằng replication! Lag được kiểm soát giúp Stale Reads <= 12 trong khi replica gánh tải giữ p95 <= 90 ms.",
    },
    nodeExplanations: {
      "rw-router": {
        label: "Region Router",
        role: "Định tuyến request database đi vào giữa `pg-primary` (weight 1) và `pg-replica-eu` (weight 3) đồng thời tuân theo trạng thái phân tách liên kết.",
        healthyBehavior:
          "Chia tải 75% request hỗn hợp đọc sang `pg-replica-eu` để `pg-primary` giữ đủ headroom cho thao tác ghi và đọc nhất quán mạnh.",
        failureMode:
          "Khi `dr3` bị phân tách hoặc `pg-replica-eu` sập, định tuyến 100% lưu lượng về `pg-primary`, gây nguy cơ bão hòa primary ở mức >= 200 RPS.",
        tuningTip:
          "Kết hợp health check theo replica-lag với ghim session read-your-own-writes để tự động bỏ qua replica bị trễ khi lag tăng đột biến.",
      },
      "pg-primary": {
        label: "Primary Region DB",
        role: "Leader đọc/ghi có thẩm quyền (4 slot đồng thời, độ trễ trung bình ~20 ms, lag 0 ms) thực hiện commit transaction và phát WAL.",
        healthyBehavior:
          "Xử lý các lệnh ghi và đọc nhất quán chặt với rủi ro stale read bằng không khi các replica gánh phần lớn lưu lượng đọc.",
        failureMode:
          "Trở thành nút cổ chai CPU/kết nối nếu lưu lượng vượt quá ~200 RPS trong lúc replica sập hoặc phân tách liên kết xuyên vùng.",
        tuningTip:
          "Bảo vệ các slot của primary bằng connection pooling và load shedding để việc dồn tải về primary không bao giờ gây treo dây chuyền.",
      },
      "pg-replica-eu": {
        label: "Async Replica (EU)",
        role: "Read replica xuyên vùng (8 slot đồng thời, độ trễ trung bình ~12 ms) áp dụng WAL bất đồng bộ từ `pg-primary` với `replicaLagMs` tùy chỉnh.",
        healthyBehavior:
          "Phục vụ lượt đọc cục bộ theo vùng nhanh chóng với lag thấp (<80 ms) và giảm tải 75% áp lực đọc cho `pg-primary`.",
        failureMode:
          "WAN lag tăng cao (320+ ms) âm thầm trả về phiên bản cũ; phân tách liên kết cắt đứt hoàn toàn nó khỏi `rw-router`.",
        tuningTip:
          "Giám sát `replay_lag` liên tục và định tuyến các lượt đọc quan trọng ngay sau khi ghi về `pg-primary` thay vì tin tưởng replica đang trễ.",
      },
    },
    quiz: {
      "dist-rep-q1": {
        conceptTag: "multi-leader-conflicts",
        question:
          "Vì sao các đội ngũ đa vùng thường chấp nhận độ trễ đọc xuyên vùng với topology single-leader thay vì triển khai ngay các primary cho phép ghi multi-leader ở mọi vùng?",
        options: {
          a: {
            text: "Single-leader replication tuần tự hóa mọi lệnh ghi trên một primary, tránh các xung đột ghi-ghi đồng thời xuyên vùng mà nếu có sẽ đòi hỏi CRDTs, LWW hoặc logic gộp tùy chỉnh.",
          },
          b: {
            text: "Single-leader replication tự động loại bỏ hoàn toàn tình trạng dữ liệu cũ khi đọc trên các async replica.",
            whyWrong:
              "Các async follower vẫn có độ trễ phía sau primary và có thể phục vụ stale read.",
          },
          c: {
            text: "Database multi-leader không thể sao chép dữ liệu qua mạng TCP/IP.",
            whyWrong:
              "Hệ thống multi-leader sao chép bất đồng bộ qua liên kết WAN; vấn đề nằm ở xung đột ghi đồng thời chứ không phải giao thức truyền tải.",
          },
          d: {
            text: "Single-leader replication cho phép mở rộng thông lượng ghi vô hạn chỉ bằng cách thêm read replica.",
            whyWrong:
              "Thêm read replica chỉ mở rộng năng lực đọc chứ không mở rộng ghi, vì mọi replica đều phải áp dụng toàn bộ luồng ghi của primary.",
          },
        },
        explanation:
          "Cấu hình multi-leader giảm độ trễ ghi cục bộ, nhưng hai vùng cùng sửa một dòng đồng thời sẽ tạo xung đột ghi không thể giải quyết an toàn nếu thiếu ngữ nghĩa xử lý xung đột bổ sung.",
      },
      "dist-rep-q2": {
        conceptTag: "failover-risks",
        question:
          "Nếu `pg-primary` gặp sự cố phần cứng đột ngột dưới cơ chế replication bất đồng bộ và `pg-replica-eu` (chậm hơn 320 ms) được thăng cấp lên primary, rủi ro nào xảy ra?",
        options: {
          a: {
            text: "Các lệnh ghi đã commit trên `pg-primary` trong ~320 ms cuối cùng chưa kịp chuyển sang `pg-replica-eu` có thể bị mất—và nếu primary cũ hồi phục mà không có fencing, split-brain ghi có thể làm phân kỳ dữ liệu.",
          },
          b: {
            text: "Replica vừa được thăng cấp lập tức phát lại các block WAL bị thiếu từ cache trình duyệt của client.",
            whyWrong:
              "Client không lưu trữ WAL log của database để phục hồi.",
          },
          c: {
            text: "Các dòng dữ liệu cũ đã commit từ nhiều giờ trước trên cả hai node bị tự động xóa sạch.",
            whyWrong:
              "Trạng thái WAL bền vững đã được sao chép trước đó vẫn còn nguyên trên replica; chỉ cửa sổ replication lag mới gặp rủi ro.",
          },
          d: {
            text: "Replication lag trở thành số âm và tăng tốc các lệnh ghi tương lai.",
            whyWrong:
              "Lag là đại lượng độ trễ không âm; việc thăng cấp không đảo ngược được thời gian.",
          },
        },
        explanation:
          "Thăng cấp một asynchronous replica đánh đổi nguy cơ mất phần đuôi dữ liệu chưa kịp sao chép lấy tốc độ phục hồi nhanh, và đòi hỏi STONITH/fencing để một primary xác sống không thể tiếp tục nhận lệnh ghi.",
      },
      "dist-rep-q3": {
        conceptTag: "partition-capacity",
        question:
          "Trong topology `dist-db-replication` ở mức 220 RPS, bật link partition tới `pg-replica-eu` khiến p95 latency tăng vọt. Vì sao?",
        options: {
          a: {
            text: "Toàn bộ 220 RPS dồn về `pg-primary`, node vốn chỉ có 4 slot với thời gian phục vụ trung bình ~20 ms (công suất tối đa ~200 RPS).",
          },
          b: {
            text: "`rw-router` chuyển sang chế độ coordinator 2PC gây nghẽn làm đóng băng các TCP socket.",
            whyWrong:
              "`rw-router` là bộ định tuyến theo trọng số, không phải coordinator transaction 2PC.",
          },
          c: {
            text: "`pg-primary` cố tình bóp băng thông ghi bất cứ khi nào replication lag về 0.",
            whyWrong:
              "Lag bằng 0 trên primary là trạng thái bình thường của nó, không phải điều kiện bóp tải.",
          },
          d: {
            text: "Phân tách mạng làm kích thước byte của mọi truy vấn SQL `SELECT` tăng gấp đôi.",
            whyWrong:
              "Phân tách mạng làm rơi gói hoặc cô lập đường truyền, không làm phình kích thước payload truy vấn.",
          },
        },
        explanation:
          "Với 4 slot đồng thời và thời gian thực thi trung bình ~20 ms, `pg-primary` bão hòa quanh ngưỡng ~200 RPS. Mất đi replica 8 slot sẽ đổ 100% tải lên `pg-primary`.",
      },
      "dist-rep-q4": {
        conceptTag: "sync-vs-async",
        question:
          "Vì sao hầu hết các hệ thống đa vùng tránh dùng synchronous replication nghiêm ngặt tới mọi replica ở xa trên mỗi lệnh ghi?",
        options: {
          a: {
            text: "Chờ xác nhận qua WAN xuyên vùng cộng thêm toàn bộ độ trễ khứ hồi vào mọi commit và làm đình trệ toàn bộ lệnh ghi nếu bất kỳ synchronous replica nào mất kết nối.",
          },
          b: {
            text: "Synchronous replication cấm tạo B-Tree index trên các bảng của primary.",
            whyWrong:
              "Index hoạt động bình thường bất kể WAL được truyền đồng bộ hay bất đồng bộ.",
          },
          c: {
            text: "Synchronous replication nén WAL log quá mạnh khiến không thể phục hồi sau crash.",
            whyWrong:
              "Độ bền WAL được giữ nguyên hoặc tăng cường ở chế độ đồng bộ; cái giá phải trả là độ trễ ghi và tính sẵn sàng.",
          },
          d: {
            text: "Synchronous replication chỉ hỗ trợ cặp key-value NoSQL.",
            whyWrong:
              "PostgreSQL, MySQL và các engine SQL kiểu Spanner đều hỗ trợ các chế độ synchronous replication.",
          },
        },
        explanation:
          "Đồng bộ nghiêm ngặt xuyên vùng gắn chặt độ trễ và khả năng hoạt động của mọi lệnh ghi vào replica chậm nhất hoặc bị phân tách; nhiều hệ thống dung hòa bằng quorum bán đồng bộ trong các availability zone gần nhau và replication bất đồng bộ sang các vùng ở xa.",
      },
      "dist-rep-q5": {
        conceptTag: "stale-read-detection",
        question:
          "Trong một lượt mô phỏng với `replicaLagMs = 320`, `pg-replica-eu` phản hồi trong ~12 ms nhưng số stale read lại tăng rất nhanh. Điều này minh họa bài học kiến trúc nào?",
        options: {
          a: {
            text: "Độ trễ truy vấn trên replica chỉ đo tốc độ thực thi cục bộ; nó hoàn toàn mù tịt trước việc trạng thái WAL của replica đang lạc hậu bao xa so với `pg-primary`.",
          },
          b: {
            text: "Ổ cứng NVMe SSD nhanh hơn trên `pg-replica-eu` tự động ép `pg-primary` phải chờ trước khi commit.",
            whyWrong:
              "Đĩa replica nhanh hơn giúp apply WAL lẹ hơn, nhưng không thay đổi ngữ nghĩa commit bất đồng bộ.",
          },
          c: {
            text: "Stale read chỉ xảy ra khi độ trễ truy vấn vượt quá 1000 ms.",
            whyWrong:
              "Độ cũ dữ liệu phụ thuộc vào replication lag (`replicaLagMs`) tương quan với các lệnh ghi gần đây, chứ không phải tốc độ thực thi truy vấn cục bộ chậm.",
          },
          d: {
            text: "Định tuyến theo trọng số đảm bảo zero stale read miễn là weight >= 3.",
            whyWrong:
              "Trọng số replica cao hơn thực chất đẩy *nhiều* lượt đọc hơn tới replica đang trễ, làm tăng mức độ phơi nhiễm với lag nếu lag đang cao.",
          },
        },
        explanation:
          "Một replica chạy rất nhanh vẫn có thể vui vẻ trả về dữ liệu cũ chỉ trong 12 ms. Độ tươi dữ liệu phải được theo dõi qua độ trễ WAL LSN/timestamp và đảm bảo qua định tuyến hoặc cam kết theo session.",
      },
    },
    realWorldUseCases: [
      {
        system: "Amazon Aurora Global Database",
        scenario:
          "Đặt một cụm writer primary ở một vùng AWS và các read replica độ trễ thấp tại các vùng ở xa thông qua replication ở tầng lưu trữ.",
        whyItFits:
          "Người đọc theo vùng có tốc độ đọc cục bộ chỉ vài mili-giây trong khi chấp nhận replication lag xuyên vùng dưới một giây và tùy chọn chuyển tiếp lệnh ghi.",
      },
      {
        system: "PostgreSQL Semi-Sync + Async DR Replica",
        scenario:
          "Dùng synchronous replication tới một standby cùng vùng để failover không mất dữ liệu và streaming bất đồng bộ tới một replica dự phòng thảm họa ở vùng khác.",
        whyItFits:
          "Cân bằng giữa commit RTT thấp trong các availability zone cục bộ với khả năng phục hồi theo địa lý mà không phải trả độ trễ WAN cho mỗi lệnh ghi.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mở rộng read QPS theo chiều ngang qua nhiều vùng trong khi giữ đặc tính không xung đột ghi của mô hình single-leader.",
        "Streaming WAL bất đồng bộ giữ độ trễ commit của primary độc lập với độ trễ khứ hồi qua WAN.",
      ],
      cons: [
        "Async replica phục vụ stale read bất cứ khi nào việc apply WAL tụt lại sau commit trên primary và có nguy cơ mất phần đuôi chưa sao chép nếu primary sập đột ngột.",
        "Mất các replica khi phân tách liên kết có thể làm quá tải primary đột ngột nếu không dự phòng sẵn năng lực chịu tải khi dồn về.",
      ],
      useWhen:
        "Workload thiên về đọc nhiều và phân tán theo địa lý, phần lớn lượt đọc chấp nhận được replication lag ngắn hoặc có thể ghim về primary cho các luồng ngay sau khi ghi.",
      avoidWhen:
        "Bản thân thông lượng ghi đã vượt trần một máy primary đơn lẻ, hoặc mọi lượt đọc toàn cục đều bắt buộc linearizability nghiêm ngặt mà không thể định tuyến qua quorum/primary.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Topology DES này là mô phỏng xấp xỉ mang tính giáo dục—không phải engine PostgreSQL phân tán hay WAL-streaming thực thụ—mô hình hóa tỷ lệ stale read theo xác suất dựa trên `replicaLagMs`.",
        "Mô hình hóa định tuyến single-leader với trạng thái kết nối nhị phân (`linkPartitioned`) thay vì mất gói cục bộ hay gộp CRDT multi-leader.",
      ],
      limitations: [
        "Không mô phỏng phình dung lượng WAL trên đĩa, cạn kiệt replication slot hay STONITH fencing chống split-brain trong quá trình bầu leader tự động.",
        "Giả định hỗn hợp request đồng nhất thay vì tách riêng câu lệnh SQL `INSERT/UPDATE` với `SELECT`.",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ DES phục vụ học tập; luôn kiểm chứng database failover thực tế, RPO/RTO và hành vi replication slot dưới tải production.",
    },
    references: {
      "ref-ddia-ch5": {
        title: "Designing Data-Intensive Applications — Chương 5: Replication",
        note: "Trình bày chuẩn mực về single-leader, multi-leader và leaderless replication, các bất thường do replication lag và rủi ro khi failover.",
      },
      "ref-pg-streaming-rep": {
        title:
          "Tài liệu PostgreSQL: High Availability, Load Balancing, and Replication",
        note: "Bao phủ streaming WAL bất đồng bộ vs. đồng bộ, hot standby replica và giám sát replication lag.",
      },
    },
  },

  // =========================================================================
  // 42. Database Sharding
  // =========================================================================
  "t6-42-database-sharding": {
    title: "Database Sharding",
    subtitle:
      "Mở rộng năng lực ghi theo chiều ngang qua các shard độc lập đồng thời tránh hot key và truy vấn scatter-gather",
    summary:
      "Khám phá cách horizontal sharding chia nhỏ dữ liệu và tải ghi qua các shard primary độc lập, vì sao hot key kiểu người nổi tiếng đánh bại việc chỉ tăng số lượng shard, và cách căn chỉnh shard key ngăn ngừa fan-out scatter-gather tốn kém.",
    learningObjectives: [
      "Giải thích vì sao horizontal sharding là bắt buộc khi thông lượng ghi hoặc kích thước tập dữ liệu vượt quá một máy chủ primary đơn lẻ.",
      "Chẩn đoán tình trạng lệch hot-shard (`skewRatio = max / avg`) gây ra bởi phân phối key của tenant hoặc người nổi tiếng không đồng đều.",
      "Đối chiếu truy vấn điểm trực tiếp trên 1 shard (`crossShardQueryCost = 1`) với truy vấn scatter-gather quét toàn cụm.",
    ],
    theorySections: {
      "sharding-scaling-writes": {
        heading: "Vì sao Sharding tồn tại: Phá vỡ trần một bộ ghi duy nhất",
        summary:
          "Read replica chỉ mở rộng năng lực đọc; để mở rộng thao tác ghi và bộ nhớ tập làm việc theo chiều ngang, cần phân mảnh dữ liệu qua các shard độc lập.",
        body: "Mọi database single-leader đều sẽ chạm tới trần phần cứng tất yếu: một máy đơn lẻ chỉ có thể xử lý một số lượng hữu hạn các lượt `WAL fsync`, làm bẩn trang B-Tree và khóa dòng mỗi giây. **Horizontal sharding** chia một bảng logic ra `N` thực thể database độc lập (shard), mỗi shard sở hữu một tập con key rời nhau và đóng vai trò primary writer riêng của mình. Khi một request chứa **shard key** (ví dụ `tenant_id` hoặc `user_id`), shard router băm hoặc tra cứu shard sở hữu rồi gửi truy vấn trực tiếp tới 1 shard (`crossShardQueryCost = 1`), mang lại khả năng mở rộng ghi và lưu trữ gần như tuyến tính.",
        keyPoints: [
          "Khác với read replica, mỗi shard chỉ lưu `~1/N` tập dữ liệu và xử lý `~1/N` tổng số write IOPS.",
          "Thêm shard chỉ tăng tổng năng lực ghi nếu các request đi vào rải đều qua các shard key.",
          "Sharding làm phức tạp các phép join xuyên shard, global secondary index và transaction nhiều shard.",
        ],
      },
      "sharding-hot-keys-scatter-gather": {
        heading: "Hot Shard và Chi phí phạt của Scatter-Gather",
        summary:
          "Chọn sai shard key—hoặc truy vấn thiếu shard key—biến kiến trúc horizontal sharding thành một hệ thống fan-out nghẽn cổ chai.",
        body: "Hai dạng lỗi thường chi phối các kiến trúc sharded. Thứ nhất, **lệch hot-shard** xảy ra khi một tenant hoặc ID người nổi tiếng nhận lưu lượng khổng lồ (`celebrity-vip-001` trong trình mô phỏng): ngay cả khi bạn mở rộng từ 2 shard lên 6 shard, định tuyến băm vẫn gửi 100% request của người nổi tiếng đó tới đúng một shard duy nhất sở hữu `hash('celebrity-vip-001')`, giữ `skewRatio` ở mức cao nguy hiểm. Thứ hai, **truy vấn scatter-gather** xảy ra khi câu lệnh lọc theo một cột không phải shard key (như `WHERE email = ...` khi shard theo `user_id`) hoặc chạy quét dải không giới hạn: router phải fan-out tới tất cả `N` shard và gộp kết quả, nhân bội khối lượng công việc của cụm và kéo độ trễ đuôi về bằng shard chậm nhất.",
        keyPoints: [
          "Chỉ tăng số lượng shard không thể chữa một hot key đơn lẻ; các hot tenant đòi hỏi key salting (ví dụ `vip-001#0..3`), tách shard riêng hoặc caching.",
          "Truy vấn khớp với shard key chỉ chạm `1 / N` shard; truy vấn lệch key phải trả chi phí scatter-gather `N / N`.",
          "Độ trễ đuôi dưới chế độ scatter-gather suy giảm về phía p99 của shard chậm nhất.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quan sát lệch Hot-Shard",
        "Mở rộng lên >= 4 Shards",
        "Xác minh định tuyến Single-Key",
      ],
      challengeTargetSummary:
        "Mở rộng lên >= 4 shards với Uniform Tenants và Single-Key Lookup (crossShardQueryCost = 1)",
    },
    guidedSteps: {
      "shard-step-1": {
        title: "Quan sát lệch Hot-Key người nổi tiếng & Scatter-Gather",
        instruction:
          "Bắt đầu ở trạng thái mặc định (`Shard Count: 2`, `Celebrity Hot Key`, `Scatter-Gather Range`) và kiểm tra Skew Ratio cùng Cross-Shard Query Cost.",
        recommendedAction:
          "Thử tăng Shard Count lên 4 hoặc 6 trong khi vẫn chọn `Celebrity Hot Key` để xem việc thêm shard có cứu được hot shard hay không.",
        observationPrompt:
          "Chú ý rằng ngay cả với 6 shard, `celebrity-vip-001` vẫn dồn lưu lượng vào đúng một `HOT SHARD`, giữ `Skew Ratio` ở mức cao và `Scatter-Gather Range` vẫn fan-out tới mọi shard.",
      },
      "shard-step-2": {
        title: "Chuyển sang Uniform Tenants và >= 4 Shards",
        instruction:
          "Chọn `Uniform Tenants` ở mục Workload Skew trong khi giữ `Shard Count` ở mức `4` hoặc `6`.",
        recommendedAction:
          "Bấm `Uniform Tenants` và `4` (hoặc `6`) shard, sau đó quan sát các thanh phân phối key trên từng shard.",
        observationPrompt:
          "Chú ý rằng các key phân bổ gọn gàng qua mọi shard (`Skew Ratio < 2.00x`, `Hot Shard ID: none`), dù `Scatter-Gather Range` vẫn phải truy vấn tất cả các shard.",
      },
      "shard-step-3": {
        title: "Xác minh định tuyến Single-Key Lookup",
        instruction:
          "Chuyển Query Pattern sang `Single-Key Lookup` để truy vấn định tuyến trực tiếp bằng shard key.",
        recommendedAction:
          "Bấm `Single-Key Lookup` và xác nhận `Cross-Shard Query Cost` giảm xuống còn `1 / N shard(s)`.",
        observationPrompt:
          "Xác nhận rằng kết hợp phân phối shard key đồng đều với truy vấn khớp shard key mang lại khả năng mở rộng cân bằng và định tuyến chỉ 1 shard.",
      },
    },
    experiments: {
      "shard-exp-celebrity-scale": {
        title: "Thêm Shard có chữa được Hot Key không?",
        hypothesis:
          "Tăng Shard Count từ 2 lên 6 dưới chế độ `Celebrity Hot Key` sẽ làm giảm số key trung bình trên các shard nguội, thực chất *làm tăng* hoặc giữ nguyên độ lệch tương đối nghiêm trọng trên shard duy nhất chứa `celebrity-vip-001`.",
        controlsToAdjust: [
          "Workload Skew -> Celebrity Hot Key",
          "Shard Count -> chuyển 2 -> 4 -> 6",
        ],
        expectedObservation:
          "Toàn bộ 28 request cho `celebrity-vip-001` vẫn ghim chặt vào một shard duy nhất bất kể số lượng shard, khiến shard đó luôn bị gắn cờ `HOT SHARD`.",
        takeaway:
          "Hash sharding phân phối *các key phân biệt*, không phân phối *lưu lượng trên mỗi key*; hot key đòi hỏi salting, phân vùng riêng hoặc caching.",
      },
      "shard-exp-query-alignment": {
        title: "Chi phí Point Lookup vs. Scatter-Gather",
        hypothesis:
          "Ở mức 6 shard với `Uniform Tenants`, chuyển từ `Single-Key Lookup` sang `Scatter-Gather Range` làm số shard bị chạm tăng gấp 6 lần.",
        controlsToAdjust: [
          "Shard Count -> 6",
          "Workload Skew -> Uniform Tenants",
          "Query Pattern -> so sánh Single-Key Lookup vs. Scatter-Gather Range",
        ],
        expectedObservation:
          "Cross-Shard Query Cost nhảy từ `1 / 6 shard(s)` (`Direct`) lên `6 / 6 shard(s)` (`Fan-out`).",
        takeaway:
          "Chọn shard key khớp với điều kiện lọc truy vấn QPS cao chủ đạo để các đường nóng không bao giờ phải scatter-gather.",
      },
    },
    challenge: {
      title: "Đạt mức mở rộng cân bằng trên một Shard",
      prompt:
        "Cấu hình trình khám phá sharding để mở rộng lên 4 shard trở lên với `Uniform Tenants` (`skewRatio < 2`) và `Single-Key Lookup` (`crossShardQueryCost = 1`).",
      hints: [
        "Đặt Shard Count thành `4` hoặc `6`.",
        "Chọn `Uniform Tenants` cho Workload Skew và `Single-Key Lookup` cho Query Pattern.",
      ],
      successMessage:
        "Đã xác minh sharding cân bằng! Phân phối key đồng đều và point lookup theo shard key giúp mở rộng công suất với chi phí truy vấn chỉ 1 shard.",
    },
    nodeExplanations: {
      "shard-router": {
        label: "Shard Routing Proxy",
        role: "Kiểm tra điều kiện truy vấn, băm shard key tới shard sở hữu cho các point lookup, hoặc fan-out các truy vấn scatter-gather tới toàn bộ shard.",
        healthyBehavior:
          "Định tuyến các lượt tra cứu QPS cao trực tiếp tới 1 shard sở hữu (`crossShardQueryCost = 1`) với chi phí định tuyến dưới một mili-giây.",
        failureMode:
          "Truy vấn thiếu shard key buộc phải fan-out scatter-gather tới mọi shard, làm bão hòa connection pool và thổi phồng độ trễ đuôi.",
        tuningTip:
          "Nhúng shard key (`tenant_id`, `account_id`) vào các route API chính và token để các endpoint OLTP cốt lõi luôn định tuyến về 1 shard.",
      },
      "shard-bucket-node": {
        label: "Independent Database Shard",
        role: "Lưu trữ một lát cắt rời rạc (`~1/N`) các dòng đã phân mảnh và thực thi các lệnh ghi cùng transaction cục bộ độc lập với các shard anh em.",
        healthyBehavior:
          "Gánh tải key và QPS cân bằng (`skewRatio < 2`) song hành cùng các shard lân cận.",
        failureMode:
          "Quá tải thành một `HOT SHARD` khi một celebrity key nhận lượng ghi hoặc đọc mất cân đối.",
        tuningTip:
          "Phát hiện sớm hot key và tách chúng bằng key ghép có salt (ví dụ `vip_id + hash_suffix`) hoặc cô lập các whale tenant lên những shard riêng biệt.",
      },
    },
    quiz: {
      "shard-q1": {
        conceptTag: "hot-keys",
        question:
          "Một SaaS database đa tenant được hash-shard theo `tenant_id` qua 8 shard. Một khách hàng doanh nghiệp lớn tạo ra 45% tổng số lệnh ghi API. Việc nhân đôi cụm từ 8 lên 16 shard có khắc phục được nút cổ chai CPU của shard đó không?",
        options: {
          a: {
            text: "Không—toàn bộ lệnh ghi cho `tenant_id` đơn lẻ đó đều băm vào đúng một shard bất kể cụm có 8 hay 16 shard.",
          },
          b: {
            text: "Có—hash sharding tự động chia đều các dòng có cùng giá trị `tenant_id` qua tất cả 16 shard.",
            whyWrong:
              "Hàm băm tất định trên cùng một `tenant_id` luôn ánh xạ vào cùng một shard duy nhất trừ khi bạn ghép thêm trường hoặc salt key.",
          },
          c: {
            text: "Có—vì 16 shard biến mọi lệnh ghi thành một lượt đọc trên một shard.",
            whyWrong:
              "Số lượng shard không biến lệnh ghi thành lệnh đọc.",
          },
          d: {
            text: "Không—vì hash sharding chỉ hoạt động khi số lượng shard là một số nguyên tố lẻ.",
            whyWrong:
              "Số shard là lũy thừa của hai hay số bất kỳ đều hoạt động tốt với hash ring; vấn đề nằm ở sự tập trung vào một key duy nhất.",
          },
        },
        explanation:
          "Một partition key nóng đơn lẻ tập trung toàn bộ tải của nó lên một shard. Cách xử lý gồm dùng key ghép như `(tenant_id, user_id)`, write salting hoặc cô lập lên shard riêng.",
      },
      "shard-q2": {
        conceptTag: "scatter-gather",
        question:
          "Giả sử bảng orders được shard theo `order_id`, và trang hỗ trợ khách hàng chạy `SELECT * FROM orders WHERE customer_email = ?` qua 16 shard. Điều gì xảy ra?",
        options: {
          a: {
            text: "Router phải thực thi fan-out scatter-gather qua toàn bộ 16 shard, nhân bội tổng tải truy vấn và đẩy p99 latency phụ thuộc vào shard chậm nhất.",
          },
          b: {
            text: "Router kiểm tra mã băm của `order_id` để chỉ chạm vào 1 shard.",
            whyWrong:
              "Nếu không có `order_id` trong điều kiện truy vấn, router không thể biết shard nào đang giữ `customer_email`.",
          },
          c: {
            text: "Database âm thầm bỏ qua các dòng có email không khớp với shard 0.",
            whyWrong:
              "Để đảm bảo tính đúng đắn, hệ thống bắt buộc phải truy vấn mọi shard hoặc duy trì một bảng tra cứu thứ cấp toàn cục.",
          },
          d: {
            text: "Chi phí truy vấn xuyên shard bằng `1 / 16`.",
            whyWrong:
              "Nó chạm tới `16 / 16` shard—tức fan-out toàn phần.",
          },
        },
        explanation:
          "Điều kiện lọc không chứa shard key đòi hỏi scatter-gather trên toàn bộ shard hoặc một bảng tra cứu thứ cấp bất đồng bộ ánh xạ `customer_email -> order_id` (hoặc shard theo `customer_id`).",
      },
      "shard-q3": {
        conceptTag: "resharding",
        question:
          "Vì sao việc chọn sớm một shard key bất biến và phân phối tốt lại quan trọng đến vậy trong các database phân tán?",
        options: {
          a: {
            text: "Đổi shard key về sau đòi hỏi phải di chuyển khối lượng dữ liệu khổng lồ qua các shard vật lý trong khi vẫn giữ lượt đọc và ghi trực tiếp nhất quán.",
          },
          b: {
            text: "Shard key không thể chứa các ký tự chữ và số.",
            whyWrong:
              "Chuỗi, UUID và key ghép đều là những shard key tiêu chuẩn.",
          },
          c: {
            text: "Các database cấm sao lưu (backup) các bảng đã shard.",
            whyWrong:
              "Mỗi shard vẫn có thể sao lưu độc lập, dù snapshot toàn cục tại một thời điểm đòi hỏi điều phối.",
          },
          d: {
            text: "Sharding vô hiệu hóa khóa chính (primary key) cục bộ bên trong từng shard.",
            whyWrong:
              "Mỗi shard vẫn duy trì primary key cục bộ và B-Tree index bình thường.",
          },
        },
        explanation:
          "Resharding trực tiếp hoặc đổi partition key ở quy mô terabyte đòi hỏi ghi song song (dual-write), backfill, đối soát và điều phối cắt chuyển (cutover).",
      },
      "shard-q4": {
        conceptTag: "joins-across-shards",
        question:
          "Điều gì xảy ra với một phép SQL `JOIN` bất kỳ giữa hai bảng được shard theo các key *khác nhau* (ví dụ `users` shard theo `user_id` và `merchants` shard theo `merchant_id`)?",
        options: {
          a: {
            text: "Các dòng liên quan nằm trên các máy vật lý khác nhau, biến một phép join cục bộ nhanh thành quá trình xáo trộn dữ liệu qua mạng tốn kém hoặc fan-out ở tầng ứng dụng.",
          },
          b: {
            text: "Nó thực thi nhanh hơn trên database một node vì hai CPU tự động dùng chung RAM.",
            whyWrong:
              "Các shard shared-nothing không dùng chung RAM; các lượt khứ hồi qua mạng sẽ chi phối cross-shard join.",
          },
          c: {
            text: "Ràng buộc khóa ngoại (foreign key) đảm bảo toàn vẹn tham chiếu mà không cần giao tiếp mạng.",
            whyWrong:
              "Khóa ngoại xuyên shard thường không được hỗ trợ gốc nếu thiếu điều phối phân tán.",
          },
          d: {
            text: "Cả hai bảng tự động gộp vào shard 0 tại thời điểm truy vấn.",
            whyWrong:
              "Dữ liệu vẫn nằm phân tán trên các shard trừ khi được đồng vị trí (co-locate) hoặc sao chép tường minh.",
          },
        },
        explanation:
          "Để giữ phép join nhanh trong sharded SQL (như Citus hay Vitess), hãy đồng vị trí các bảng con theo cùng shard key (`tenant_id`) hoặc sao chép các bảng tham chiếu nhỏ tới mọi shard.",
      },
      "shard-q5": {
        conceptTag: "tail-latency-fanout",
        question:
          "Nếu mỗi shard trong số 10 shard có xác suất 99% phản hồi trong vòng 15 ms (`p99 = 15 ms`), điều gì xảy ra với p99 latency của một truy vấn scatter-gather phải chờ cả 10 shard?",
        options: {
          a: {
            text: "Xác suất để *cả 10* hoàn thành trong 15 ms giảm xuống còn `0.99^10 ≈ 90.4%`, khiến độ trễ đuôi khuếch đại mạnh so với tra cứu trên một shard.",
          },
          b: {
            text: "Độ trễ tổng thể giảm còn `15 ms / 10 = 1.5 ms` nhờ chạy song song.",
            whyWrong:
              "Chờ phản hồi từ RPC *chậm nhất* trong 10 RPC song song làm độ trễ tệ hơn 1 RPC, chứ không nhanh hơn 10 lần.",
          },
          c: {
            text: "p99 của scatter-gather vẫn giống hệt p99 của một shard.",
            whyWrong:
              "Hiệu ứng khuếch đại đuôi (`1 - (1 - p)^N`) làm tăng xác suất có ít nhất một shard bị GC pause hoặc I/O chậm.",
          },
          d: {
            text: "Các shard bỏ qua việc trả kết quả nếu có bất kỳ shard anh em nào phản hồi nhanh hơn.",
            whyWrong:
              "Scatter-gather bắt buộc phải có phản hồi từ tất cả các shard được truy vấn để tạo ra kết quả đầy đủ.",
          },
        },
        explanation:
          "Hiệu ứng 'Tail at Scale' của Jeff Dean chỉ ra rằng các truy vấn fan-out khuếch đại các đỉnh độ trễ đuôi của từng node đơn lẻ ra toàn bộ request.",
      },
    },
    realWorldUseCases: [
      {
        system: "Slack / Vitess MySQL Sharding",
        scenario:
          "Shard dữ liệu workspace theo workspace/enterprise ID qua các cụm MySQL quản lý bởi Vitess khi dung lượng lưu trữ và lượng ghi vượt quá một primary đơn lẻ.",
        whyItFits:
          "Các truy vấn theo phạm vi workspace định tuyến thẳng tới một shard (`crossShardQueryCost = 1`) trong khi các workspace doanh nghiệp lớn có thể được cô lập riêng.",
      },
      {
        system: "Instagram User & Media Sharding",
        scenario:
          "Sinh các ID đã mã hóa shard (nhúng logical shard ID vào trong ID 64-bit) để dàn trải hàng tỷ bức ảnh qua hàng nghìn logical shard PostgreSQL.",
        whyItFits:
          "Các lượt tra cứu điểm giải mã trực tiếp logical shard từ ID mà không cần thêm một chặng hỏi directory bên ngoài.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mở rộng cả thông lượng ghi và tổng dung lượng lưu trữ theo chiều ngang vượt qua giới hạn phần cứng của một server đơn lẻ.",
        "Cô lập bán kính ảnh hưởng: một shard quá tải hoặc sập chỉ ảnh hưởng `~1/N` số key thay vì toàn bộ hệ thống.",
      ],
      cons: [
        "Truy vấn xuyên shard kích hoạt fan-out scatter-gather, và transaction xuyên shard đòi hỏi 2PC nặng nề hoặc quy trình Saga bất đồng bộ.",
        "Hot partition key và resharding trực tiếp đòi hỏi thiết kế key cẩn thận, salting hoặc tái cân bằng theo consistent hashing.",
      ],
      useWhen:
        "Write IOPS, tranh chấp khóa (lock contention) hoặc kích thước tập dữ liệu hoạt động vượt quá máy primary lớn nhất khả thi ngay cả sau khi đánh index và chia tải đọc sang read replica.",
      avoidWhen:
        "Một primary được đánh index tốt kết hợp read replica và caching vẫn xử lý dư sức lưu lượng ghi của bạn—sharding quá sớm sẽ cộng thêm chi phí vận hành khổng lồ.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình xấp xỉ shard-router mang tính giáo dục: mô phỏng số lượng hash bucket và fan-out truy vấn một cách tất định trên các tập key mẫu cố định (`UNIFORM_TENANT_KEYS` vs. `CELEBRITY_SKEWED_KEYS`).",
        "Giả định phần cứng các shard đồng nhất và độ rung mạng (network jitter) xuyên shard bằng không.",
      ],
      limitations: [
        "Không mô phỏng luồng di chuyển dữ liệu trực tiếp, thời gian gián đoạn khi tách shard hay việc bảo trì secondary index phân tán.",
        "Đo theo số lượng key trên mỗi shard thay vì kích thước byte payload thay đổi hay write amplification của B-Tree thứ cấp.",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ mang tính giáo dục, không phải sharded database engine thực thụ; hãy kiểm chứng lực lượng (cardinality) của partition key và độ lệch hot-tenant dựa trên trace production thực tế.",
    },
    references: {
      "ref-ddia-ch6": {
        title: "Designing Data-Intensive Applications — Chương 6: Partitioning",
        note: "Giải thích phân mảnh theo dải key vs. theo hàm băm, hot spot, chiến lược secondary index và tái cân bằng.",
      },
      "ref-tail-at-scale": {
        title: "The Tail at Scale",
        note: "Định lượng vì sao các truy vấn fan-out/scatter-gather khuếch đại p99 latency qua các backend shard phân tán.",
      },
    },
  },

  // =========================================================================
  // 43. Partitioning Strategies (Range vs Hash vs Consistent Hash vs Directory)
  // =========================================================================
  "t6-43-partitioning-strategies": {
    title: "Partitioning Strategies",
    subtitle:
      "So sánh Range, Hash, Consistent Hash và Directory partitioning dưới tập key tuần tự vs. ngẫu nhiên",
    summary:
      "Đối chiếu bốn chiến lược phân mảnh cốt lõi qua các khía cạnh điểm nóng ghi (write hot-spotting), độ lệch key, hiệu quả quét dải (range-scan) và chi phí tái cân bằng khi xử lý timestamp tuần tự so với UUID ngẫu nhiên.",
    learningObjectives: [
      "Chẩn đoán vì sao Range partitioning tạo ra write hot-spot nghiêm trọng trên các timestamp tăng đơn điệu hoặc ID tự tăng.",
      "So sánh Hash (`hash(key) % N`) và Consistent Hashing (`ring + vnodes`) về độ cân bằng tải (`skewRatio <= 1.8x`) và mức độ xáo trộn khi đổi kích thước cụm.",
      "Đánh giá sự đánh đổi giữa tính cục bộ khi quét dải liên tiếp và phân phối ghi đồng đều, cùng tính linh hoạt định tuyến của mô hình Directory.",
    ],
    theorySections: {
      "part-range-vs-hash": {
        heading: "Range Partitioning vs. Hash Partitioning",
        summary:
          "Range partitioning giữ các key có thứ tự nằm cạnh nhau để quét nhanh, trong khi hash partitioning phân tán các key tuần tự để xóa bỏ write hot-spot.",
        body: "**Range partitioning** gán các khoảng key liên tiếp (như `0..4`, `4..8`, `8..c`, `c..z`) cho mỗi shard. Giữ nguyên thứ tự sắp xếp cho phép các truy vấn dải hiệu quả (`WHERE created_at BETWEEN t1 AND t2`) chỉ chạm vào 1 hoặc 2 shard. Tuy nhiên, nếu các key đến theo thứ tự tăng đơn điệu—như `ts-2026-11-29T00:01Z`, `00:02Z`, ...—100% lệnh ghi đang hoạt động đều rơi vào phân mảnh cuối cùng duy nhất (`shard-3`), tạo ra **write hot-spot** kinh điển trong khi các shard cũ nằm rảnh rỗi. **Hash partitioning** áp dụng hàm băm đồng đều để rải ngay cả các key tuần tự qua toàn bộ 4 shard (`skewRatio <= 1.8x`), đổi lại làm mất thứ tự sắp xếp nên mọi truy vấn quét dải đều phải fan-out tới cả 4 shard.",
        keyPoints: [
          "Range partitioning vượt trội cho truy vấn quét dải có thứ tự nhưng sụp đổ dưới luồng nạp ghi tuần tự trừ khi được đặt tiền tố bằng một chiều có độ phân tán cao (ví dụ `(sensor_id, timestamp)`).",
          "Hash partitioning phân phối đều các key tuần tự qua các shard, hy sinh tính cục bộ của quét dải liên tiếp (`Range Scan Cost = N / N`).",
          "Phép băm modulo đơn giản (`hash(k) % N`) ánh xạ lại gần như toàn bộ key khi `N` thay đổi; Consistent Hashing chỉ di chuyển `~1/N` số key.",
        ],
      },
      "part-consistent-hash-and-directory": {
        heading: "Consistent Hashing và Directory-Based Partitioning",
        summary:
          "Consistent hashing tối thiểu hóa xáo trộn tái cân bằng khi mở rộng shard, còn bảng tra cứu Directory tách rời key logic khỏi vị trí đặt vật lý.",
        body: "**Consistent Hashing** đặt các virtual node (`vnodes`) của mỗi shard lên một vòng băm tròn (hash ring). Khi các key được băm lên vòng, các key chuỗi thời gian tuần tự phân tán đồng đều (`skewRatio <= 1.8x`), và việc thêm hoặc bớt một shard chỉ chuyển giao `~1/N` các đoạn vòng lân cận thay vì xáo trộn toàn cụm. **Directory-based partitioning** duy trì một bảng tra cứu tường minh ánh xạ từng key hoặc tenant tới một shard ID được chọn—cho phép tái cân bằng động theo từng tenant hoặc ghim khách hàng VIP vào phần cứng chuyên dụng—đổi lại thêm một chặng tra cứu và biến chính dịch vụ directory thành mối lo trọng yếu về độ sẵn sàng và caching.",
        keyPoints: [
          "Consistent hashing với virtual node cân bằng tải gọn gàng và giới hạn lượng di chuyển key khi mở rộng/thu hẹp cụm.",
          "Directory partitioning mang lại độ linh hoạt sắp đặt tối đa (ví dụ di chuyển một tenant ồn ào mà không đụng tới các tenant khác) nhưng thêm độ trễ tra cứu và trạng thái điều phối.",
          "Thiết kế lai (ví dụ composite key kiểu Cassandra/Dynamo) băm theo `partition_key` để phân phối tải và sắp xếp theo `clustering_key` bên trong shard đó để quét dải thời gian nhanh.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra Range Hot-Spot",
        "Chuyển sang Hash / Consistent Hash",
        "Xác minh độ lệch cân bằng <= 1.8x",
      ],
      challengeTargetSummary:
        "Quan sát Range hot-spotting trên các key tuần tự, sau đó chuyển sang Hash hoặc Consistent Hash (skew <= 1.8)",
    },
    guidedSteps: {
      "part-step-1": {
        title: "Kiểm tra Range Hot-Spot trên các Key chuỗi thời gian tuần tự",
        instruction:
          "Giữ Strategy ở `Range` và Key Pattern ở `Sequential Time-Series Keys` để kiểm tra cách các key `ts-2026-11-29T00:xxZ` ánh xạ qua 4 shard.",
        recommendedAction:
          "Quan sát nhãn `WRITE HOT-SPOT` trên `shard-3`, Skew Ratio (`> 2.0x`) và Range Scan Cost (`1 / 4 shard(s)`).",
        observationPrompt:
          "Chú ý nghịch lý sắc nét: Range partitioning giữ `Range Scan Cost` ở mức `1 / 4`, nhưng lại đổ mọi lệnh ghi timestamp tuần tự lên `shard-3` trong khi `shard-0..2` trống không.",
      },
      "part-step-2": {
        title: "Chuyển sang Hash hoặc Consistent Hash",
        instruction:
          "Bấm `Hash` hoặc `Consistent Hash` trong khi vẫn giữ `Sequential Time-Series Keys` hoạt động.",
        recommendedAction:
          "Chuyển qua lại giữa `Hash` và `Consistent Hash` rồi so sánh Skew Ratio và Range Scan Cost với `Range`.",
        observationPrompt:
          "Quan sát cách hàm băm phá vỡ tương quan tuần tự để cả 24 key tuần tự rải đều qua 4 shard, xóa bỏ write hot-spot.",
      },
      "part-step-3": {
        title: "Xác minh Skew <= 1.8x và so sánh Random UUIDs",
        instruction:
          "Xác nhận `Skew Ratio <= 1.8x` dưới chế độ `Hash` hoặc `Consistent Hash`, và có thể thử thêm `Random UUID Keys` và `Directory` để so sánh các đánh đổi.",
        recommendedAction:
          "Xác minh Skew Ratio chuyển xanh (`<= 1.80x`) trên `Hash` hoặc `Consistent Hash`, sau đó kiểm tra `Range Scan Cost` (`4 / 4 shard(s)`).",
        observationPrompt:
          "Chú ý rằng `Random UUID Keys` cũng ngăn được Range hot-spot (đổi lại mất thứ tự thời gian), trong khi `Hash` / `Consistent Hash` phân phối đều *mọi* mẫu key.",
      },
    },
    experiments: {
      "part-exp-uuid-vs-sequential": {
        title: "Timestamp tuần tự vs. UUID ngẫu nhiên dưới Range Partitioning",
        hypothesis:
          "Giữ nguyên `Range` partitioning và chuyển Key Pattern từ `Sequential Time-Series Keys` sang `Random UUID Keys` sẽ loại bỏ write hot-spot trên `shard-3`.",
        controlsToAdjust: [
          "Strategy -> Range",
          "Key Pattern -> chuyển đổi Sequential Time-Series Keys vs. Random UUID Keys",
        ],
        expectedObservation:
          "Tiền tố hex của UUID ngẫu nhiên (`0a4f..`, `51a9..`, `90f1..`, `e1b3..`) rải tự nhiên qua `shard-0..3`, kéo Skew Ratio xuống thấp hơn hẳn 1.8x.",
        takeaway:
          "Nếu muốn dùng Range partitioning mà không dính write hot-spot, đừng lấy timestamp thô làm key đứng đầu—hãy dùng key ghép `(tenant_id, timestamp)` hoặc tiền tố đã băm/UUID.",
      },
      "part-exp-range-cost": {
        title: "Cân bằng ghi vs. Tính cục bộ của Range Scan",
        hypothesis:
          "Chuyển từ `Range` sang `Hash` trên các key tuần tự giảm mạnh Skew Ratio nhưng đẩy `Range Scan Cost` từ 1 shard lên cả 4 shard.",
        controlsToAdjust: [
          "Key Pattern -> Sequential Time-Series Keys",
          "Strategy -> so sánh Range vs. Hash vs. Consistent Hash vs. Directory",
        ],
        expectedObservation:
          "`Range` cho chi phí quét dải `1 / 4` nhưng độ lệch nghiêm trọng; `Hash` và `Consistent Hash` cho độ lệch `<= 1.8x` với chi phí quét dải `4 / 4`.",
        takeaway:
          "Mỗi chiến lược phân mảnh đều đánh đổi phân phối ghi với tính cục bộ khi quét dải và chi phí tái cân bằng.",
      },
    },
    challenge: {
      title: "Xóa bỏ Write Hot-Spot tuần tự",
      prompt:
        "Đầu tiên quan sát tình trạng hot-spot của Range partitioning trên Sequential Time-Series Keys, sau đó chuyển Strategy sang `Hash` hoặc `Consistent Hash` để đưa Skew Ratio xuống `<= 1.8`.",
      hints: [
        "Đảm bảo bạn đã xem `Range` với `Sequential Time-Series Keys` trước (trạng thái khởi đầu mặc định).",
        "Bấm `Hash` hoặc `Consistent Hash` và xác minh Skew Ratio giảm xuống `<= 1.80x`.",
      ],
      successMessage:
        "Đã xử lý xong hot-spot! Hash và Consistent Hash rải gọn các key tuần tự qua mọi shard (skew <= 1.8x).",
    },
    nodeExplanations: {
      "partition-router": {
        label: "Partitioning Strategy Engine",
        role: "Xác định shard ID đích bằng cách so sánh biên từ điển (Range), modulo băm, vòng consistent-hash hoặc bảng tra cứu directory.",
        healthyBehavior:
          "Rải đều các lệnh ghi đi vào qua các shard sẵn có (`skewRatio <= 1.8x`) đồng thời khớp với mẫu truy vấn chủ đạo.",
        failureMode:
          "Range partitioning trên các key tăng đơn điệu dồn toàn bộ lệnh ghi mới vào bucket dải cao nhất (`shard-3`), bỏ không các shard anh em.",
        tuningTip:
          "Dùng key ghép partition + sort (băm theo `device_id`, sắp xếp cục bộ theo `timestamp`) để vừa ghi cân bằng *vừa* quét dải theo từng thiết bị nhanh chóng.",
      },
      "range-shard-tail": {
        label: "Trailing Range Shard (`shard-3`)",
        role: "Giữ khoảng key trên cùng (các key `>= 'c'`) dưới Range partitioning hoặc đóng vai trò một hash bucket thông thường dưới Hash/Consistent Hash.",
        healthyBehavior:
          "Nhận ~25% số key trong cụm 4 shard khi key được băm đều hoặc ngẫu nhiên hóa.",
        failureMode:
          "Trở thành một `WRITE HOT-SPOT` hấp thụ 100% các lệnh ghi `ts-...` tuần tự dưới Range partitioning.",
        tuningTip:
          "Chia sẵn các dải (pre-split ranges) hoặc gắn tiền tố băm cho các ID tăng đơn điệu trước khi nạp workload chuỗi thời gian tốc độ cao.",
      },
    },
    quiz: {
      "part-q1": {
        conceptTag: "range-hotspot",
        question:
          "Một pipeline nạp dữ liệu IoT ghi các bản ghi cảm biến đánh key thuần túy bằng `timestamp` ISO-8601 vào cụm Range-partitioned. Vì sao thông lượng ghi bị nghẽn thấp hơn nhiều so với tổng công suất cụm?",
        options: {
          a: {
            text: "Mọi timestamp mới đều rơi vào phân mảnh dải cao nhất đang mở ở cuối, dồn 100% lệnh ghi trực tiếp lên đúng một shard đuôi duy nhất.",
          },
          b: {
            text: "Range partitioning từ chối lưu các chuỗi key dài quá 8 byte.",
            whyWrong:
              "Range partitioning hỗ trợ các key chuỗi/byte có thể so sánh với độ dài tùy ý.",
          },
          c: {
            text: "Timestamp ISO-8601 tự động kích hoạt lỗi sập 2PC coordinator.",
            whyWrong:
              "Thứ tự key gây ra hot-spot trên một shard, không làm sập 2PC coordinator.",
          },
          d: {
            text: "Range partition xóa sạch các shard cũ hơn mỗi khi sang phút mới.",
            whyWrong:
              "Các shard cũ vẫn được gắn và đọc được, chỉ là bị rảnh rỗi đối với luồng ghi mới.",
          },
        },
        explanation:
          "Các key tăng đơn điệu luôn rơi vào rìa phải của không gian key đã sắp xếp, tập trung mọi lệnh insert vào đúng một phân mảnh tại một thời điểm.",
      },
      "part-q2": {
        conceptTag: "consistent-hashing-vs-modulo",
        question:
          "Cả `hash(key) % N` và Consistent Hashing đều cân bằng các key tuần tự đồng đều qua 4 shard. Consistent Hashing mang lại lợi thế gì khi mở rộng từ 4 lên 5 shard?",
        options: {
          a: {
            text: "Consistent Hashing chỉ di chuyển ~1/5 số key sang shard mới thay vì phải xáo trộn gần như ~4/5 số key như `hash(key) % N`.",
          },
          b: {
            text: "Consistent Hashing biến các tra cứu băm bất kỳ thành truy vấn quét dải toàn cục trên 1 shard.",
            whyWrong:
              "Consistent hashing vẫn làm xáo trộn thứ tự sắp xếp của key và không thể phục vụ quét dải liên tiếp trên một shard.",
          },
          c: {
            text: "Consistent Hashing loại bỏ nhu cầu kết nối mạng giữa client và các shard.",
            whyWrong:
              "Client/router vẫn giao tiếp với các shard qua mạng bình thường.",
          },
          d: {
            text: "Consistent Hashing đảm bảo zero stale read trên các async replica.",
            whyWrong:
              "Partitioning quyết định *nơi* key cư trú, không quyết định tính nhất quán của replication.",
          },
        },
        explanation:
          "Thay đổi `N` trong `hash(key) % N` làm dịch chuyển phần dư của hầu hết mọi key, gây ra đợt di chuyển dữ liệu khổng lồ; consistent hashing giới hạn phạm vi di chuyển chỉ trong các khoảng vòng lân cận.",
      },
      "part-q3": {
        conceptTag: "range-scan-tradeoff",
        question:
          "Vì sao chuyển từ `Range` sang `Hash` partitioning lại làm `Range Scan Cost` tăng từ `1 / 4` lên `4 / 4` shard trong trình khám phá?",
        options: {
          a: {
            text: "Hàm băm phá hủy thứ tự từ điển, rải các timestamp liền kề ra cả 4 shard nên truy vấn dải bắt buộc phải quét mọi shard.",
          },
          b: {
            text: "Hash partitioning sao chép đồng thời mọi bản ghi lên cả 4 shard.",
            whyWrong:
              "Mỗi key vẫn nằm trên 1 primary shard (bỏ qua replication factor); các key liền kề chỉ rơi vào các shard khác nhau.",
          },
          c: {
            text: "Các hàm băm chạy chậm gấp 4 lần so với phép so sánh chuỗi.",
            whyWrong:
              "Tính toán băm chỉ mất vài nano-giây; chi phí thực sự nằm ở fan-out truy vấn xuyên shard.",
          },
          d: {
            text: "Các hash shard vô hiệu hóa B-Tree index bên trong từng shard.",
            whyWrong:
              "Các shard vẫn duy trì index cục bộ; chỉ là router vẫn phải hỏi cả 4 shard.",
          },
        },
        explanation:
          "Vì `hash('ts-01')` và `hash('ts-02')` rơi vào các shard khác nhau, một truy vấn tìm `ts-01..ts-05` không thể tỉa bớt shard theo dải key.",
      },
      "part-q4": {
        conceptTag: "directory-partitioning",
        question:
          "Khi nào mô hình phân mảnh theo Directory được ưu tiên bất chấp việc phải thêm một bước tra cứu?",
        options: {
          a: {
            text: "Khi bạn cần quyền kiểm soát vị trí đặt từng tenant tường minh—chẳng hạn di chuyển một tenant ồn ào sang shard riêng mà không làm thay đổi công thức băm toàn cục.",
          },
          b: {
            text: "Khi bạn muốn hoàn toàn không có trạng thái metadata nào trong cụm.",
            whyWrong:
              "Directory partitioning dựa trực tiếp vào việc lưu trữ và cache bảng ánh xạ key-to-shard.",
          },
          c: {
            text: "Khi mọi key đều là UUID ngẫu nhiên bất biến có QPS đồng đều và không có nhu cầu cô lập tenant.",
            whyWrong:
              "Consistent hashing thuần túy xử lý tốt các UUID đồng đều mà không cần bảng directory trung tâm.",
          },
          d: {
            text: "Khi bạn muốn tránh mọi nút cổ chai tra cứu hay cache directory.",
            whyWrong:
              "Chính bảng tra cứu directory *là* thành phần phụ thuộc định tuyến trung tâm mà bạn phải cache và sao chép để đạt độ sẵn sàng cao.",
          },
        },
        explanation:
          "Bảng tra cứu directory tách rời các tenant ID logic khỏi shard vật lý, giúp việc di chuyển có chủ đích từng tenant trở nên dễ dàng đổi lại chi phí quản lý metadata tra cứu.",
      },
      "part-q5": {
        conceptTag: "composite-keys",
        question:
          "Các hệ thống cột rộng (wide-column) như Cassandra hay DynamoDB đạt được CẢ hai mục tiêu: nạp dữ liệu cân bằng qua các shard VÀ truy vấn dải thời gian theo từng thiết bị nhanh chóng bằng cách nào?",
        options: {
          a: {
            text: "Chúng băm một partition key (ví dụ `device_id`) để rải đều lệnh ghi qua các shard, đồng thời sắp xếp các dòng cục bộ bên trong từng phân mảnh theo clustering/sort key (`timestamp`).",
          },
          b: {
            text: "Chúng phát tán mọi lệnh ghi đơn lẻ tới mọi node trong cụm bằng 2PC.",
            whyWrong:
              "Phát tán mọi lệnh ghi sẽ phá hủy khả năng mở rộng ghi theo chiều ngang.",
          },
          c: {
            text: "Chúng cấm sử dụng timestamp trong schema database.",
            whyWrong:
              "Timestamp là clustering/sort key cực kỳ phổ biến.",
          },
          d: {
            text: "Chúng ép mọi lượt đọc phải chạy một lần quét scatter-gather toàn cụm.",
            whyWrong:
              "Giới hạn phạm vi đọc theo `(device_id, start_ts..end_ts)` chỉ chạm đúng phân mảnh sở hữu.",
          },
        },
        explanation:
          "Mô hình hóa key ghép `(partition_key, sort_key)` kết hợp phân phối băm qua các node với quét dải B-Tree/SSTable có thứ tự bên trong một phân mảnh.",
      },
    },
    realWorldUseCases: [
      {
        system: "Apache Cassandra / Amazon DynamoDB",
        scenario:
          "Phân mảnh dữ liệu qua các node bằng consistent hashing trên partition key đồng thời gom cụm các mục cục bộ theo sort key.",
        whyItFits:
          "Ngăn chặn range hot-spot qua các node trong khi vẫn giữ hiệu quả quét dải thời gian cho từng thực thể đơn lẻ.",
      },
      {
        system: "CockroachDB / TiKV (Range-Partitioned với tách dải động)",
        scenario:
          "Lưu các dải key đã sắp xếp (các khối `64 MiB`) phân tán qua các node bằng nhóm Raft, tự động tách và tái cân bằng các dải nóng.",
        whyItFits:
          "Hỗ trợ gốc các phép quét SQL có thứ tự đồng thời giảm thiểu hot-spot thông qua tách dải tự động hoặc index băm theo shard.",
      },
    ],
    tradeOffs: {
      pros: [
        "Range partitioning cho phép quét có thứ tự trên một shard; Hash/Consistent Hash đảm bảo phân phối ghi cân bằng trên các key tuần tự.",
        "Directory partitioning mở khóa khả năng di chuyển và cô lập từng tenant tùy ý mà không phải xáo trộn key toàn cục.",
      ],
      cons: [
        "Range partitioning chịu hot-spot đuôi nghiêm trọng trên các key tăng đơn điệu; Hash partitioning buộc phải scatter-gather toàn phần khi truy vấn dải.",
        "Định tuyến qua Directory đưa thêm một thành phần metadata phụ thuộc cần phải được cache, sao chép và giữ nhất quán.",
      ],
      useWhen:
        "Thiết kế bố cục không gian key vật lý của một kho lưu trữ sharded dựa trên việc lệnh ghi có tăng đơn điệu hay không và truy vấn có cần quét dải có thứ tự hay không.",
      avoidWhen:
        "Cho rằng một chiến lược phân mảnh duy nhất tối ưu được mọi thứ—luôn phải kiểm tra đồng thời phân phối write-key và các điều kiện truy vấn chính cùng nhau.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình phân mảnh mang tính giáo dục—không phải storage engine phân tán thực thụ—đánh giá mẫu 24 key cố định qua 4 shard tĩnh (`shard-0` đến `shard-3`).",
        "Dùng các mốc biên dải đơn giản hóa (`['4', '8', 'c']`) và hàm băm chuỗi tất định không có tách dải động.",
      ],
      limitations: [
        "Không mô phỏng tách dải tự động (như trong Spanner/CockroachDB) hay thông lượng truyền dữ liệu tái cân bằng vòng virtual-node.",
        "Giả định chi phí mỗi key bằng nhau mà không mô hình hóa độ rộng dòng biến thiên hay chi phí compaction.",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ mang tính giáo dục; các engine phân tán thực tế kết hợp consistent hashing, tách dải tự động và composite partition/clustering key.",
    },
    references: {
      "ref-karger-consistent-hashing": {
        title:
          "Consistent Hashing and Random Trees: Distributed Caching Protocols",
        note: "Định thức gốc của consistent hashing giúp tối thiểu hóa việc ánh xạ lại key khi các node tham gia hoặc rời khỏi cụm.",
      },
      "ref-ddia-ch6-part": {
        title:
          "Designing Data-Intensive Applications — Chương 6: Partitioning Key-Value Data",
        note: "Phân tích sâu về phân mảnh theo dải vs. hàm băm, workload bị lệch và các directory định tuyến request.",
      },
    },
  },

  // =========================================================================
  // 44. CAP Theorem (Explicitly Debunking "Pick Any 2" Oversimplification)
  // =========================================================================
  "t6-44-cap-theorem": {
    title: "CAP Theorem",
    subtitle:
      "Vì sao CAP chỉ buộc phải chọn giữa Consistency vs. Availability khi xảy ra phân tách mạng",
    summary:
      "Phân tích chính xác định lý CAP của Brewer và Gilbert–Lynch: bác bỏ khẩu hiệu gây hiểu lầm 'chọn 2 trong 3 yếu tố C, A, P', và kiểm nghiệm cách CP và AP hành xử khác nhau chỉ sau khi các vùng mạng mất kết nối.",
    learningObjectives: [
      "Giải thích vì sao 'chọn 2 trong 3 giữa C, A và P' là cách nói sai lệch—phân tách mạng (`P`) là lỗi ngoài ý muốn, không phải một tính năng tùy chọn để tắt đi.",
      "Chứng minh rằng trong một mạng khỏe mạnh không bị phân tách (`NO P`), kho dữ liệu phân tán có thể thỏa mãn đồng thời cả Consistency (`C`) và Availability (`A`).",
      "Đối chiếu `CP` (từ chối ghi/đọc ở phía thiểu số để ngăn split-brain) với `AP` (chấp nhận ghi có khả năng phân kỳ ở cả hai phía) trong lúc đang có phân tách mạng.",
    ],
    theorySections: {
      "cap-debunking-pick-two": {
        heading: "Bác bỏ cách đơn giản hóa sai lầm 'Chọn 2 trong 3: C, A, P'",
        summary:
          "Bạn không thể chọn 'CA' để miễn nhiễm với phân tách—mạng thực tế bị đứt liên kết ngoài ý muốn, nên CAP thuần túy là sự đánh đổi có điều kiện khi phân tách xảy ra.",
        body: "CAP thường bị diễn giải sai thành một tam giác nơi kiến trúc sư 'chọn 2 trong 3 giữa Consistency, Availability và Partition Tolerance.' Cách đóng khung đó sai về mặt kỹ thuật vì **Partition Tolerance (`P`) không phải tùy chọn** trong bất kỳ mạng nhiều node nào: switch hỏng, cáp quang bị cắt và GC pause làm rớt heartbeat bất chấp cấu hình database của bạn viết gì. Do đó, một hệ thống phân tán 'CA' không thể tồn tại như một lựa chọn miễn nhiễm phân tách; nếu phân tách xảy ra, hệ thống *bắt buộc* phải chặn/từ chối request ở ít nhất một phía (`CP`) hoặc trả về phản hồi có nguy cơ cũ/phân kỳ (`AP`). Quan trọng không kém: **khi không có phân tách (`LINK HEALTHY`), cả `C` và `A` đều đạt được đồng thời (`C+A`)**.",
        keyPoints: [
          "Phân tách (`P`) là sự cố mạng ngoài ý muốn, không bao giờ là một ô cấu hình để bật/tắt.",
          "Khi vận hành khỏe mạnh không bị phân tách, các hệ thống đều cung cấp cả linearizable Consistency lẫn Availability (`C+A`).",
          "Chữ 'C' của CAP mang nghĩa cụ thể là **linearizability** (tính nhất quán nguyên tử—mọi lượt đọc trả về lệnh ghi hoàn tất gần nhất hoặc mới hơn), KHÔNG phải chữ 'C' của ACID (nhất quán schema/bất biến).",
        ],
      },
      "cap-cp-vs-ap-under-partition": {
        heading: "CP vs. AP khi đang bị Phân tách mạng",
        summary:
          "Khi `US-East (Majority)` và `EU-West (Minority)` mất liên lạc, hệ thống phải chọn giữa từ chối request ở phía thiểu số (CP) hoặc chấp nhận rủi ro phân kỳ split-brain (AP).",
        body: "Giả sử một cụm 3 node bị tách thành `US-East (Majority · 2 nodes)` và `EU-West (Minority · 1 node)` trong khi client gửi một lệnh ghi tới `EU-West`. Dưới chế độ **CP (Consistency ưu tiên hơn Availability)**—được dùng bởi ZooKeeper, etcd và các kho quorum Raft/Paxos—`EU-West` không thể chạm tới quorum đa số nên **chặn hoặc từ chối (`503 Blocked`)** lệnh ghi (cùng các lượt đọc không qua leader), hy sinh tính sẵn sàng ở phía thiểu số để không thể xảy ra phân kỳ split-brain. Dưới chế độ **AP (Availability ưu tiên hơn Consistency)**—được dùng bởi các kho kiểu Dynamo—`EU-West` vẫn chấp nhận lệnh ghi cục bộ (`v2'`), giữ mọi node không bị lỗi luôn sẵn sàng trong khi tạo ra **trạng thái phân kỳ** đòi hỏi phải đối soát sau đó qua Last-Write-Wins, vector clock hoặc CRDTs khi mạng nối lại.",
        keyPoints: [
          "Chữ 'A' của CAP rất khắt khe: *mọi* request gửi tới một node không bị lỗi bắt buộc phải nhận về phản hồi không lỗi (không có 503 timeout).",
          "CP bảo toàn linearizability một bản sao bằng cách cô lập (fencing) phân vùng thiểu số; phân vùng đa số (`2/3` node) vẫn có thể tiếp tục ghi bình thường.",
          "AP giữ cả `US-East` và `EU-West` đều ghi được trong lúc chia cắt, đẩy việc giải quyết xung đột sang giai đoạn đối soát sau khi phân tách kết thúc.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Mốc nền C+A khỏe mạnh",
        "Ngắt kết nối các vùng mạng",
        "So sánh CP vs AP khi bị phân tách",
      ],
      challengeTargetSummary:
        "Ngắt kết nối các vùng mạng (P) và kiểm thử cả hai hành vi CP và AP",
    },
    guidedSteps: {
      "cap-step-1": {
        title: "Xác minh mốc nền C+A khỏe mạnh (Không phân tách)",
        instruction:
          "Kiểm tra trạng thái ban đầu trước khi ngắt kết nối các vùng (`LINK HEALTHY (NO P)`), để ý Active Mode: `C+A (No Partition)`.",
        recommendedAction:
          "Chuyển qua lại giữa `CP` và `AP` khi liên kết vẫn khỏe mạnh và đọc biểu ngữ Core Principle.",
        observationPrompt:
          "Chú ý rằng khi mạng chưa bị phân tách, cả `US-East` và `EU-West` vẫn đồng bộ và ghi được—CAP không ép phải đánh đổi giữa C và A cho tới khi phân tách xảy ra.",
      },
      "cap-step-2": {
        title: "Tiêm lỗi Phân tách mạng (P) và kiểm thử CP",
        instruction:
          "Bấm `Disconnect Network Regions (Inject Partition P)` khi đang chọn `CP — Preserve Consistency`.",
        recommendedAction:
          "Tiêm lỗi Partition P rồi kiểm tra `EU-West (Minority · 1 node)`, `writeOutcomeOnMinority` và `readConsistency`.",
        observationPrompt:
          "Chú ý `EU-West` chuyển sang `503 Blocked`—nó từ chối lệnh ghi ở phía thiểu số để ngăn split-brain, bảo toàn linearizability (`CP`).",
      },
      "cap-step-3": {
        title: "Chuyển sang AP khi đang có Phân tách mạng",
        instruction:
          "Trong khi `PARTITION P ACTIVE` vẫn đang bật, bấm `AP — Preserve Availability` và so sánh hành vi của vùng thiểu số.",
        recommendedAction:
          "Chọn `AP — Preserve Availability` và quan sát `EU-West` chuyển từ `503 Blocked` sang `Divergent Write`.",
        observationPrompt:
          "Quan sát cách `EU-West` giữ tính sẵn sàng bằng cách chấp nhận ghi cục bộ `v2'`, tạo ra phân kỳ split-brain với `US-East` (`v2`) cần được đối soát sau khi mạng lành lại.",
      },
    },
    experiments: {
      "cap-exp-healthy-vs-partitioned": {
        title: "C+A khỏe mạnh vs. CP/AP khi bị phân tách",
        hypothesis:
          "Chuyển đổi `CP` vs. `AP` trong khi `LINK HEALTHY (NO P)` vẫn giữ `Active Mode: C+A (No Partition)` ở cả hai vùng, còn sự tách biệt giữa `503 Blocked` vs. `Divergent Write` chỉ xuất hiện sau khi kích hoạt `PARTITION P ACTIVE`.",
        controlsToAdjust: [
          "Chuyển đổi CP vs. AP khi Link Healthy",
          "Bấm Disconnect Network Regions (Inject Partition P) -> so sánh CP vs. AP",
        ],
        expectedObservation:
          "Chỉ dưới trạng thái `PARTITION P ACTIVE`, `writeOutcomeOnMinority` và `EU-West` mới rẽ nhánh giữa `503 Blocked` và `Divergent Write`.",
        takeaway:
          "CAP không bao giờ ép bạn hy sinh Consistency hay Availability khi mạng khỏe mạnh—sự đánh đổi chỉ tồn tại duy nhất trong lúc bị phân tách.",
      },
      "cap-exp-majority-vs-minority": {
        title: "Tính sẵn sàng bất đối xứng giữa Quorum Đa số vs. Thiểu số",
        hypothesis:
          "Dưới chế độ `CP` khi một cụm 3 node bị phân tách (`2` ở US-East, `1` ở EU-West), `US-East` vẫn phục vụ ghi bình thường trong khi chỉ `EU-West` bị chặn.",
        controlsToAdjust: [
          "Tiêm lỗi Partition P -> chọn CP — Preserve Consistency",
          "So sánh US-East (Majority · 2 nodes) vs. EU-West (Minority · 1 node)",
        ],
        expectedObservation:
          "`US-East` hiện `Write OK` (chạm được quorum `2/3`), còn `EU-West` hiện `503 Blocked`—điều này vẫn vi phạm định nghĩa Availability khắt khe của CAP vì một node không lỗi ở EU-West đã phải trả về lỗi.",
        takeaway:
          "Ngay cả khi quorum đa số vẫn online, một hệ thống CP vẫn không đạt 'CAP-Available' vì các node không lỗi ở phía thiểu số bắt buộc phải từ chối request.",
      },
    },
    challenge: {
      title: "Thực hành cả hai vế của CAP khi bị phân tách",
      prompt:
        "Ngắt kết nối các vùng mạng để tạo phân tách `P`, sau đó kiểm thử cả `CP — Preserve Consistency` và `AP — Preserve Availability` trong khi phân tách đang diễn ra.",
      hints: [
        "Bấm `Disconnect Network Regions (Inject Partition P)` để thẻ trạng thái hiển thị `PARTITION P ACTIVE`.",
        "Bấm cả `CP — Preserve Consistency` và `AP — Preserve Availability` trong lúc đang phân tách cho tới khi cả hai dấu tích (`✓`) xuất hiện.",
      ],
      successMessage:
        "Đã kiểm chứng sự đánh đổi CAP! Bạn đã thử nghiệm cả cơ chế chặn phía thiểu số của CP lẫn tính sẵn sàng phân kỳ của AP dưới một phân tách mạng thực tế.",
    },
    nodeExplanations: {
      "us-east-majority": {
        label: "US-East (Majority · 2 nodes)",
        role: "Nắm giữ 2 trên 3 node của cụm (quorum đa số), cho phép đồng thuận tiếp tục tiến triển ngay cả khi bị cô lập khỏi EU-West.",
        healthyBehavior:
          "Sao chép lệnh ghi đồng bộ hoặc qua quorum sang EU-West để cả C và A đều được giữ vững xuyên vùng (`C+A`).",
        failureMode:
          "Dưới phân tách AP, chấp nhận các lệnh ghi (`v2`) mà không hay biết các cập nhật xung đột đồng thời (`v2'`) đang xảy ra ở EU-West.",
        tuningTip:
          "Đặt số lẻ các node bỏ phiếu đồng thuận (ví dụ 3 hoặc 5) trải qua 3 availability zone hoặc vùng địa lý để mất 1 vùng vẫn còn lại đa số ghi được.",
      },
      "eu-west-minority": {
        label: "EU-West (Minority · 1 node)",
        role: "Nắm giữ 1 trên 3 node của cụm; trở thành phía thiểu số bị cô lập khi liên kết xuyên vùng gặp sự cố.",
        healthyBehavior:
          "Giữ đồng bộ với US-East khi còn kết nối, phục vụ các lượt đọc nhất quán và tham gia vào các lượt commit.",
        failureMode:
          "Dưới phân tách CP, trả về `503 Blocked` để tránh split-brain; dưới phân tách AP, chấp nhận lệnh ghi cục bộ (`v2'`) gây phân kỳ trạng thái.",
        tuningTip:
          "Định tuyến client ở vùng thiểu số sang vùng đa số cho các lệnh ghi CP, hoặc chỉ chọn mô hình dữ liệu AP/CRDT ở nơi có ngữ nghĩa gộp dữ liệu rõ ràng.",
      },
    },
    quiz: {
      "cap-q1": {
        conceptTag: "pick-two-myth",
        question:
          "Vì sao các nhà nghiên cứu hệ thống phân tán cảnh báo không nên nói 'CAP cho phép bạn chọn 2 trong 3 giữa Consistency, Availability và Partition Tolerance (chẳng hạn CA)'?",
        options: {
          a: {
            text: "Vì phân tách mạng (`P`) là lỗi ngoài ý muốn chứ không phải một chế độ tùy chọn để bạn tắt đi—nên bất cứ khi nào phân tách xảy ra, bạn buộc phải chọn giữa C và A.",
          },
          b: {
            text: "Vì không một database nào có thể vừa Consistent vừa Available ngay cả khi mạng hoàn toàn khỏe mạnh.",
            whyWrong:
              "Khi không có phân tách, các hệ thống phân tán khỏe mạnh có thể thỏa mãn đồng thời cả linearizable C và A.",
          },
          c: {
            text: "Vì CAP chỉ áp dụng cho các file SQLite chạy đơn lẻ trên một máy laptop.",
            whyWrong:
              "CAP áp dụng cho các hệ thống dữ liệu dùng chung phân tán có sao chép giao tiếp qua một mạng bất đồng bộ.",
          },
          d: {
            text: "Vì chữ 'P' trong CAP viết tắt của Persistence trên SSD chứ không phải Partition Tolerance.",
            whyWrong:
              "P viết tắt của Partition Tolerance—tiếp tục vận hành bất chấp mất/trễ thông điệp tùy ý giữa các node.",
          },
        },
        explanation:
          "Chứng minh hình thức của Gilbert và Lynch chỉ ra rằng trong một mạng bất đồng bộ có thể làm rơi gói tin (P), không thuật toán nào đảm bảo được đồng thời cả linearizability (C) và tính sẵn sàng toàn phần (A) *khi phân tách xảy ra*.",
      },
      "cap-q2": {
        conceptTag: "cap-c-meaning",
        question:
          "Trong Định lý CAP, Consistency (`C`) ám chỉ chính xác điều gì?",
        options: {
          a: {
            text: "Linearizability (tính nhất quán nguyên tử): mọi lượt đọc trả về giá trị của lệnh ghi hoàn tất gần nhất (hoặc lệnh ghi đồng thời mới hơn), hành xử như một bản sao dùng chung duy nhất.",
          },
          b: {
            text: "Kiểm tra ràng buộc khóa ngoại SQL và `CHECK` (ACID Consistency).",
            whyWrong:
              "Chữ 'C' của ACID nói về các bất biến ứng dụng/schema, khác biệt hoàn toàn với linearizability của CAP.",
          },
          c: {
            text: "Đảm bảo mọi shard giữ chính xác cùng một số lượng byte trên đĩa.",
            whyWrong:
              "Cân bằng dữ liệu là độ lệch phân mảnh (partitioning skew), không phải tính nhất quán CAP.",
          },
          d: {
            text: "Hội tụ sau cùng (eventual convergence) sau 30 phút ngừng ghi.",
            whyWrong:
              "Hội tụ sau cùng là eventual consistency do các hệ thống AP cung cấp—không phải linearizability của CAP.",
          },
        },
        explanation:
          "Nhầm lẫn ACID Consistency với CAP Linearizability là một cạm bẫy phổ biến; chữ 'C' của CAP nghĩa là thứ tự đọc/ghi nguyên tử trên một bản sao logic duy nhất.",
      },
      "cap-q3": {
        conceptTag: "cp-behavior",
        question:
          "Trong lúc phân tách mạng chia cắt `EU-West (1 node)` khỏi `US-East (2 nodes)`, một kho CP như etcd nhận được một request ghi tại `EU-West`. Nó phải làm gì?",
        options: {
          a: {
            text: "Từ chối hoặc báo lỗi request (`503 Blocked`) vì `EU-West` không thể chạm tới quorum đa số để linearize lệnh ghi.",
          },
          b: {
            text: "Vẫn commit lệnh ghi cục bộ trên `EU-West` rồi đối soát sau.",
            whyWrong:
              "Commit trên một phân vùng thiểu số bị cô lập sẽ vi phạm linearizability nếu US-East đồng thời đọc trạng thái cũ hoặc ghi giá trị xung đột—đó là hành vi của AP.",
          },
          c: {
            text: "Xóa key đó khỏi `US-East` để không bên nào giữ dữ liệu cũ.",
            whyWrong:
              "Các node bị phân tách không thể ra lệnh cho phía đa số bị cô lập xóa key qua một liên kết đã đứt.",
          },
          d: {
            text: "Tạm thời tắt `P` để các gói tin nhảy qua liên kết đang bị ngắt.",
            whyWrong:
              "Phần mềm không thể vô hiệu hóa sự cố đứt liên kết vật lý.",
          },
        },
        explanation:
          "Hệ thống CP chặn phía thiểu số không cho nhận lệnh ghi hoặc đọc linearizable để phía đa số duy trì một dòng thời gian duy nhất không bị hỏng.",
      },
      "cap-q4": {
        conceptTag: "ap-behavior",
        question:
          "Cái giá không thể tránh khỏi của việc chọn `AP` khi `US-East` và `EU-West` bị phân tách là gì?",
        options: {
          a: {
            text: "Cả hai phía đều chấp nhận ghi độc lập (`v2` vs. `v2'`), tạo ra các replica split-brain phân kỳ và stale read cho tới khi quá trình giải quyết xung đột chạy sau khi mạng lành.",
          },
          b: {
            text: "Cả hai phía từ chối mọi request từ client cho tới khi kỹ sư vận hành khởi động lại router.",
            whyWrong:
              "Từ chối request khi gặp lỗi là hành vi của CP, không phải AP.",
          },
          c: {
            text: "Độ trễ ghi tăng gấp 10 lần vì mọi lệnh ghi đều chờ vùng không thể liên lạc.",
            whyWrong:
              "AP phản hồi ngay lập tức bằng các node cục bộ liên lạc được thay vì chờ đợi qua liên kết đã đứt.",
          },
          d: {
            text: "Linearizability được bảo toàn tự động ở cả hai phía bất chấp các lệnh ghi phân kỳ.",
            whyWrong:
              "Các dòng thời gian đồng thời bị phân kỳ vi phạm trực tiếp linearizability.",
          },
        },
        explanation:
          "AP tối đa hóa thời gian hoạt động khi chia cắt, đồng nghĩa ứng dụng phải chịu được stale read và tự đối soát các cập nhật xung đột qua LWW, vector clock hoặc CRDTs.",
      },
      "cap-q5": {
        conceptTag: "real-world-nuance",
        question:
          "Ngay cả khi liên kết mạng hoàn toàn khỏe mạnh (không phân tách), vì sao một kỹ sư database *vẫn* có thể chọn tính nhất quán yếu/eventual consistency thay vì linearizability?",
        options: {
          a: {
            text: "Để đạt độ trễ vận hành bình thường thấp hơn (tránh quorum RTT xuyên vùng)—chính là khoảng trống mà định lý PACELC giải thích mở rộng từ CAP.",
          },
          b: {
            text: "Vì CAP cấm linearizability trong các mạng không bị phân tách.",
            whyWrong:
              "CAP cho phép cả C và A khi không có phân tách; sự đánh đổi ngoài lúc phân tách là độ trễ vs. tính nhất quán (PACELC).",
          },
          c: {
            text: "Vì các database linearizable không thể chạy qua HTTPS.",
            whyWrong:
              "Mã hóa đường truyền độc lập với tính nhất quán của đồng thuận.",
          },
          d: {
            text: "Vì eventual consistency tiêu tốn bằng 0 dung lượng đĩa.",
            whyWrong:
              "Các replica vẫn lưu toàn bộ tập dữ liệu (và đôi khi thêm tombstone/version vector).",
          },
        },
        explanation:
          "CAP chỉ tập trung vào tính sẵn sàng vs. tính nhất quán trong lúc phân tách; ở mạng khỏe mạnh, các đội ngũ thường đánh đổi tính nhất quán lấy *độ trễ*, điều làm nảy sinh định lý PACELC.",
      },
    },
    realWorldUseCases: [
      {
        system: "etcd / ZooKeeper (CP Coordination Store)",
        scenario:
          "Lưu trữ trạng thái cụm Kubernetes, leader lease và khóa phân tán nơi việc hai node cùng tưởng mình giữ một khóa sẽ làm hỏng dữ liệu.",
        whyItFits:
          "Hy sinh tính sẵn sàng ở phía thiểu số (`503 Blocked`) khi bị phân tách để đảm bảo leader lease linearizable và ngăn chặn split-brain.",
      },
      {
        system: "Giỏ hàng / Bộ đếm Like mạng xã hội (AP Availability)",
        scenario:
          "Cho phép người dùng ở các vùng biên bị mất kết nối tiếp tục thêm món vào giỏ hàng hoặc nhấn like bài viết ngay cả khi liên kết xuyên vùng chập chờn.",
        whyItFits:
          "Dùng tính sẵn sàng AP kết hợp CRDTs hoặc phép hợp tập hợp để cả hai phía vẫn ghi được và đối soát sạch sẽ sau khi mạng nối lại.",
      },
    ],
    tradeOffs: {
      pros: [
        "CP ngăn chặn bất thường split-brain và bảo toàn linearizability một bản sao cho số dư tài chính, khóa tồn kho và metadata.",
        "AP giữ cho dịch vụ ghi được và phản hồi nhanh ở cả hai phía của một vết cắt mạng để đạt trải nghiệm người dùng uptime cao.",
      ],
      cons: [
        "CP từ chối request trên các node thiểu số bị cô lập ngay cả khi các node đó vẫn hoàn toàn khỏe mạnh.",
        "AP khiến người dùng gặp stale read và xung đột ghi đòi hỏi ngữ nghĩa gộp tường minh (CRDTs, LWW hoặc xử lý thủ công).",
      ],
      useWhen:
        "Chọn CP cho điều phối/sổ cái đòi hỏi tính đúng đắn tuyệt đối vs. AP cho bộ đếm, giỏ hàng hoặc telemetry cần chống chịu phân tách.",
      avoidWhen:
        "Xem CAP như một ô chọn tĩnh 'CA vs CP vs AP'—các hệ thống thực tế nằm trên một dải tùy chỉnh theo từng thao tác và bắt buộc phải xét thêm độ trễ khi khỏe mạnh (PACELC).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình máy trạng thái CAP mang tính giáo dục—không phải bản cài đặt Raft/Paxos hay Dynamo gossip thực thụ—trừu tượng hóa phép tách 3 node thành đa số 2 node và thiểu số 1 node.",
        "Mô hình hóa trạng thái phân tách nhị phân (`connected` vs. `partitioned`) thay vì mất gói một chiều bất đối xứng hay jitter liên kết biến thiên.",
      ],
      limitations: [
        "Không mô phỏng sửa chữa anti-entropy sau phân tách, cây Merkle hay thực thi gộp xung đột CRDT.",
        "Không phân biệt serializability với linearizability hay mô hình hóa lease đọc cũ chỉ đọc (read-only).",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ mang tính giáo dục; các hệ thống thực tế thường cung cấp tính nhất quán tùy chỉnh theo từng request (ví dụ Cassandra `LOCAL_QUORUM` vs `ONE`, MongoDB `writeConcern`).",
    },
    references: {
      "ref-gilbert-lynch-cap": {
        title:
          "Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services",
        note: "Chứng minh hình thức của CAP định nghĩa tính nhất quán nguyên tử (linearizability), tính sẵn sàng toàn phần và phân tách mạng.",
      },
      "ref-kleppmann-cap-critique": {
        title: "A Critique of the CAP Theorem",
        note: "Làm rõ vì sao 'chọn hai trong ba' là sai lệch và phân biệt linearizability của CAP với các đánh đổi độ trễ thực tế.",
      },
    },
  },

  // =========================================================================
  // 45. PACELC Theorem
  // =========================================================================
  "t6-45-pacelc-theorem": {
    title: "PACELC Theorem",
    subtitle:
      "Vì sao các database phân tán đánh đổi Consistency lấy Latency ngay cả khi không có phân tách mạng",
    summary:
      "Tiến xa hơn CAP với định lý PACELC của Daniel Abadi: khảo sát cách các hệ thống như DynamoDB và Cassandra (`PA/EL`) tối ưu độ trễ ở trạng thái khỏe mạnh trong khi Spanner và CockroachDB (`PC/EC`) trả quorum RTT cho tính nhất quán mạnh.",
    learningObjectives: [
      "Đọc hiểu và phân loại hai vế của PACELC: `if Partition (P) -> A vs. C; Else (E) -> L vs. C`.",
      "Giải thích vì sao CAP bỏ sót lựa chọn thiết kế hằng ngày trong 99.9% thời gian mạng khỏe mạnh giữa Latency thấp (`L`) và Consistency mạnh (`C`).",
      "Ánh xạ các database phân tán thực tế (`PA/EL`, `PC/EC`, `PA/EC`, `PC/EL`) vào các phân tầng độ trễ vận hành và cam kết nhất quán đọc của chúng.",
    ],
    theorySections: {
      "pacelc-why-cap-incomplete": {
        heading: "Điều CAP bỏ sót: Đánh đổi vận hành bình thường 'Else (E)'",
        summary:
          "Phân tách mạng hiếm khi xảy ra, nhưng việc sao chép dữ liệu tạo ra sự giằng co thường trực hằng ngày giữa độ trễ RTT xuyên node và tính nhất quán mạnh.",
        body: "CAP chỉ mô tả điều gì xảy ra *trong lúc có phân tách (`P`)*. Nhưng trên thực tế production, mạng khỏe mạnh tới 99.9%+ thời gian. Năm 2012, Daniel Abadi đề xuất **PACELC** để bao quát trọn vẹn không gian thiết kế: **Nếu có Partition (`P`), hệ thống đánh đổi Availability (`A`) và Consistency (`C`) ra sao; Ngược lại (`Else (E)`), khi mạng chạy bình thường, nó đánh đổi Latency (`L`) và Consistency (`C`) thế nào?** Ngay cả khi có zero phân tách, việc sao chép đồng bộ mọi lệnh ghi qua các availability zone hay các châu lục đều áp đặt độ trễ RTT tốc độ ánh sáng vật lý (`E → C`), trong khi xác nhận cục bộ và sao chép bất đồng bộ mang lại độ trễ thấp (`E → L`) đổi lấy độ cũ tạm thời.",
        keyPoints: [
          "PACELC tách bạch hành vi khi phân tách hiếm gặp (`P → A | C`) khỏi hành vi mạng khỏe mạnh hằng ngày (`E → L | C`).",
          "Sao chép đồng bộ cho tính nhất quán mạnh (`E → C`) cộng thêm RTT xuyên AZ hoặc xuyên vùng vào các lượt ghi và/hoặc đọc bình thường.",
          "Phản hồi ngay từ một node cục bộ (`E → L`) cắt giảm độ trễ mạnh mẽ nhưng cho phép xuất hiện async lag giữa các replica.",
        ],
      },
      "pacelc-archetypes": {
        heading: "PA/EL vs. PC/EC vs. Hồ sơ lai (PA/EC, PC/EL)",
        summary:
          "Hầu hết database thực tế tập trung về PA/EL (kiểu Dynamo) hoặc PC/EC (kiểu Spanner), dù các kho tùy chỉnh có thể trải rộng sang cả PA/EC và PC/EL.",
        body: "Các hệ thống **PA/EL** (như Amazon DynamoDB ở chế độ eventual mặc định và Apache Cassandra với mức nhất quán `ONE`) tối ưu cho uptime khi phân tách (`P → A`) và độ trễ cục bộ cực thấp khi vận hành khỏe mạnh (`E → L`). Các hệ thống **PC/EC** (như Google Spanner, CockroachDB và etcd) áp đặt linearizability nghiêm ngặt ở cả hai chế độ: chúng trả consensus quorum RTT trên mỗi lệnh ghi (`E → C`) và chặn phía phân vùng thiểu số (`P → C`). Các cấu hình lai cũng tồn tại: **PA/EC** (ví dụ MongoDB với write concern đa số hoặc Yahoo PNUTS) ưu tiên nhất quán mạnh khi khỏe mạnh (`E → C`) nhưng có thể hạ xuống giữ tính sẵn sàng cục bộ dưới một số tình huống chia cắt (`P → A`), trong khi **PC/EL** ưu tiên nhất quán khi chia cắt nhưng tối ưu độ trễ đọc khi vận hành bình thường.",
        keyPoints: [
          "PA/EL: Độ trễ bình thường thấp nhất và uptime khi phân tách tối đa, đổi lại có stale read và cần giải quyết xung đột.",
          "PC/EC: Cam kết linearizable xuyên suốt cả trạng thái khỏe mạnh lẫn phân tách, trả giá bằng consensus RTT và mất tính sẵn sàng ở phía thiểu số.",
          "Nhiều database đám mây hiện đại mở cờ nhất quán theo từng truy vấn (`StrongRead` vs. `EventualRead`), cho phép một nền tảng vận hành như `PA/EL` cho bảng tin và `PC/EC` cho thanh toán.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra PA/EL (kiểu Dynamo)",
        "Chuyển vận hành bình thường (Else)",
        "Chọn chế độ nhất quán PC/EC",
      ],
      challengeTargetSummary:
        "Kiểm tra PA/EL sau đó cấu hình PC/EC ở chế độ Healthy (Else)",
    },
    guidedSteps: {
      "pacelc-step-1": {
        title: "Kiểm tra nguyên mẫu mặc định PA/EL",
        instruction:
          "Xem xét cấu hình mặc định (`Healthy (Else)`, `If Partition -> A`, `Else Normal -> L`) đang hiển thị `Classification: PA/EL`.",
        recommendedAction:
          "Kiểm tra Latency Tier, Read Consistency và Real-World Match (`Amazon DynamoDB (eventual mode), Apache Cassandra`), sau đó chuyển nhanh sang `Partitioned (P)` rồi quay lại `Healthy (Else)`.",
        observationPrompt:
          "Chú ý cách `PA/EL` chọn độ trễ cục bộ thấp khi khỏe mạnh và bảo toàn tính sẵn sàng nếu bị phân tách—đổi lại khả năng gặp stale read.",
      },
      "pacelc-step-2": {
        title: "Xác minh Latency vs. Consistency ở trạng thái vận hành bình thường (Else)",
        instruction:
          "Đảm bảo Network State là `Healthy (Else)` và chuyển đổi `Else Normal (E →)` giữa `L — Low Latency` và `C — Strong Consistency`.",
        recommendedAction:
          "So sánh `Latency Tier` và `Read Consistency` giữa `E → L` và `E → C` trong khi Network State vẫn giữ `Healthy (Else)`.",
        observationPrompt:
          "Quan sát thấy ngay cả khi có zero phân tách mạng, chuyển từ `E → L` sang `E → C` đánh đổi thời gian phản hồi cục bộ nhanh lấy việc điều phối quorum xuyên node.",
      },
      "pacelc-step-3": {
        title: "Cấu hình PC/EC ở chế độ Healthy (Else)",
        instruction:
          "Đặt `If Partition (P →)` thành `C (Consistency)` và `Else Normal (E →)` thành `C — Strong Consistency` khi Network State đang là `Healthy (Else)`.",
        recommendedAction:
          "Xác minh `PACELC Profile: PC/EC`, mục `PC/EC Archetype (Spanner / CockroachDB)` được tô sáng và hoàn thành thử thách.",
        observationPrompt:
          "Chú ý rằng `PC/EC` ưu tiên linearizability ở cả hai chế độ—trả consensus RTT trong lúc vận hành khỏe mạnh và cô lập phía thiểu số trong lúc phân tách.",
      },
    },
    experiments: {
      "pacelc-exp-hybrids": {
        title: "Khám phá các cấu hình lai PA/EC và PC/EL",
        hypothesis:
          "Kết hợp `P → A` với `E → C` tạo ra `PA/EC` (nhất quán mạnh khi khỏe mạnh bình thường, giữ tính sẵn sàng dự phòng khi chia cắt), cho thấy hai trục độc lập với nhau.",
        controlsToAdjust: [
          "Network State -> Healthy (Else)",
          "If Partition (P ->) -> A vs. C",
          "Else Normal (E ->) -> L vs. C",
        ],
        expectedObservation:
          "Mục Real-World Match cập nhật qua cả bốn góc phần tư (`PA/EL`, `PC/EC`, `PA/EC`, `PC/EL`), làm nổi bật các phân tầng độ trễ và chế độ nhất quán khác nhau.",
        takeaway:
          "Chính sách khi phân tách của một hệ thống không ép buộc cứng chính sách độ trễ khi vận hành bình thường của nó—dù đa số sản phẩm quy tụ quanh PA/EL hoặc PC/EC.",
      },
      "pacelc-exp-normal-latency": {
        title: "Định lượng chi phí độ trễ ở chế độ khỏe mạnh",
        hypothesis:
          "Chuyển `Else Normal (E →)` từ `L` sang `C` trong khi giữ `Network State = Healthy (Else)` làm thay đổi Latency Tier ngay cả khi không hề có phân tách.",
        controlsToAdjust: [
          "Network State -> Healthy (Else)",
          "Else Normal (E ->) -> chuyển đổi L vs. C",
        ],
        expectedObservation:
          "`E → L` trả về xác nhận cục bộ nhanh chóng, còn `E → C` phát sinh quorum RTT xuyên AZ/vùng để đảm bảo lượt đọc tươi linearizable.",
        takeaway:
          "Vì phân tách rất hiếm gặp, trục `E → L vs. C` chính là yếu tố chi phối ngân sách p95/p99 latency hằng ngày của bạn.",
      },
    },
    challenge: {
      title: "So sánh hai hồ sơ PA/EL và PC/EC",
      prompt:
        "Kiểm tra nguyên mẫu `PA/EL` trước, sau đó cấu hình `PC/EC` (`If Partition -> C` và `Else Normal -> C`) khi Network State đang đặt ở `Healthy (Else)`.",
      hints: [
        "Đảm bảo `Healthy (Else)` đang được chọn ở mục Network State.",
        "Đặt `If Partition (P ->)` thành `C (Consistency)` và `Else Normal (E ->)` thành `C — Strong Consistency`.",
      ],
      successMessage:
        "Đã làm chủ phân loại PACELC! Bạn đã đối chiếu thành công tối ưu hóa độ trễ PA/EL kiểu Dynamo với tính nhất quán PC/EC kiểu Spanner.",
    },
    nodeExplanations: {
      "pacelc-healthy-path": {
        label: "Luồng vận hành bình thường (`E` — Else)",
        role: "Quyết định cách thực thi request hằng ngày khi mọi vùng/zone đều thông suốt: xác nhận cục bộ nhanh (`L`) hoặc điều phối quorum xuyên node (`C`).",
        healthyBehavior:
          "Kiểm soát p50/p95 độ trễ đọc và ghi cơ sở của bạn qua 99.9% thời gian hoạt động.",
        failureMode:
          "Chọn `E → C` xuyên qua các vùng địa lý xa xôi làm phình mọi lệnh ghi thêm WAN RTT; chọn `E → L` cho phép xuất hiện độ cũ dữ liệu do replication lag.",
        tuningTip:
          "Đặt đồng vị trí các consensus replica trong các vùng có RTT thấp (<2 ms giữa các AZ) nếu dùng `PC/EC`, hoặc chỉ bật cờ đọc mạnh cho các endpoint trọng yếu.",
      },
      "pacelc-partition-path": {
        label: "Luồng dự phòng khi phân tách (`P` — If Partition)",
        role: "Chi phối hành vi trong những khoảnh khắc hiếm hoi khi liên kết mạng giữa các replica bị đứt: từ chối phía thiểu số (`C`) hoặc giữ khả năng ghi (`A`).",
        healthyBehavior:
          "Nằm im khi các liên kết mạng khỏe mạnh, để các SLO của luồng bình thường quyết định thông lượng.",
        failureMode:
          "Chọn `P` lệch với nhu cầu sẽ gây ngừng hoạt động vùng ngoài ý muốn (`P → C`) hoặc âm thầm tạo ghi xung đột (`P → A`).",
        tuningTip:
          "Ghi tài liệu SLA tường minh cho từng dịch vụ ở cả hai chế độ để đội ngũ sản phẩm biết một endpoint ưu tiên trả lỗi hay trả dữ liệu cũ/xung đột khi bị chia cắt.",
      },
    },
    quiz: {
      "pacelc-q1": {
        conceptTag: "pacelc-motivation",
        question:
          "Vì sao Daniel Abadi đề xuất định lý PACELC như một phần mở rộng cho CAP?",
        options: {
          a: {
            text: "CAP không nói gì về độ trễ vs. tính nhất quán trong lúc mạng vận hành bình thường không phân tách (`Else`), vốn chiếm >99% thời gian chạy của hệ thống.",
          },
          b: {
            text: "CAP chứng minh rằng độ trễ không thể đo được bằng mili-giây.",
            whyWrong:
              "CAP bàn về tính khả thi dưới sự cố mất gói bất đồng bộ, không bàn về đơn vị đo.",
          },
          c: {
            text: "PACELC thay thế partition tolerance bằng các khóa ngoại quan hệ.",
            whyWrong:
              "PACELC giữ nguyên đánh đổi khi phân tách của CAP (`PA` hoặc `PC`) và bổ sung thêm `EL` vs `EC`.",
          },
          d: {
            text: "PACELC chứng minh rằng các lệnh ghi đồng bộ xuyên vùng có chi phí độ trễ bằng không.",
            whyWrong:
              "PACELC nhấn mạnh đặc biệt rằng `E → C` phải trả độ trễ sao chép xuyên node.",
          },
        },
        explanation:
          "Ngay cả khi mạng cả tuần không hề phân tách, việc sao chép dữ liệu vẫn ép phải chọn giữa trả RTT điều phối đồng bộ (`EC`) và phục vụ phản hồi bất đồng bộ cục bộ nhanh chóng (`EL`).",
      },
      "pacelc-q2": {
        conceptTag: "pa-el-mapping",
        question: "Hồ sơ hệ thống nào tương ứng với `PA/EL`?",
        options: {
          a: {
            text: "Amazon DynamoDB (chế độ nhất quán sau cùng) và Apache Cassandra (với quorum thấp như `ONE`): sẵn sàng khi phân tách và độ trễ thấp khi khỏe mạnh.",
          },
          b: {
            text: "Google Spanner và CockroachDB: điều phối quorum linearizable ở cả chế độ phân tách lẫn khỏe mạnh.",
            whyWrong:
              "Spanner và CockroachDB là các hệ thống `PC/EC` kinh điển.",
          },
          c: {
            text: "Một database SQLite đơn lẻ không sao chép trên một ổ đĩa.",
            whyWrong:
              "Các database một node không trải qua các đánh đổi sao chép liên node.",
          },
          d: {
            text: "etcd áp đặt Raft quorum đa số trên mọi lượt đọc và ghi.",
            whyWrong: "etcd là `PC/EC` (linearizable Raft quorum).",
          },
        },
        explanation:
          "Các kho lưu trữ lấy cảm hứng từ Dynamo ưu tiên độ trễ phản hồi cục bộ thấp khi vận hành bình thường (`EL`) và tính sẵn sàng khi chia cắt (`PA`).",
      },
      "pacelc-q3": {
        conceptTag: "pc-ec-mapping",
        question:
          "Một database `PC/EC` như CockroachDB hay Google Spanner phải trả cái giá gì trong lúc mạng hoàn toàn khỏe mạnh (`Else`)?",
        options: {
          a: {
            text: "Mọi lệnh ghi (và lượt đọc linearizable) đều chịu consensus/quorum network RTT qua các replica thay vì phản hồi ngay sau khi chạm đúng một node cục bộ.",
          },
          b: {
            text: "Nó phải từ chối 50% số lệnh ghi ngay cả khi có zero phân tách.",
            whyWrong:
              "Các hệ thống `PC/EC` khỏe mạnh vẫn giữ tính sẵn sàng (`C+A`); cái giá phải trả là độ trễ (`L`), không phải lỗi.",
          },
          c: {
            text: "Nó không thể hỗ trợ các SQL transaction hay index.",
            whyWrong:
              "Spanner và CockroachDB chuyên sâu về các ACID SQL transaction phân tán.",
          },
          d: {
            text: "Nó làm mất các lệnh ghi đã commit mỗi khi có bất kỳ replica nào khởi động lại sạch sẽ.",
            whyWrong:
              "Consensus quorum lưu bền vững các lệnh ghi đã commit qua đa số node.",
          },
        },
        explanation:
          "Vật lý (tốc độ ánh sáng trong sợi quang) quy định rằng việc điều phối một quorum qua các availability zone hay vùng địa lý tốn thêm nhiều mili-giây trên đường ghi găng (critical path).",
      },
      "pacelc-q4": {
        conceptTag: "tunable-pacelc",
        question:
          "Giả sử một kho lưu trữ đa vùng cho phép bên gọi truyền `consistency=STRONG` cho lệnh ghi thanh toán (`PC/EC`) và `consistency=EVENTUAL` cho bộ đếm lượt xem (`PA/EL`). Điều này cho thấy gì?",
        options: {
          a: {
            text: "Phân loại PACELC thường mô tả *các chế độ cấu hình theo từng thao tác* hơn là những giới hạn phần cứng cứng nhắc kiểu được ăn cả ngã về không.",
          },
          b: {
            text: "Bộ đếm lượt xem tự động trở thành linearizable mà không phải trả độ trễ mạng.",
            whyWrong:
              "Lượt đọc `EVENTUAL` vẫn chấp nhận rủi ro dữ liệu cũ để đổi lấy độ trễ thấp hơn.",
          },
          c: {
            text: "Định lý PACELC trở nên sai bất cứ khi nào API nhận cờ truy vấn.",
            whyWrong:
              "Từng chế độ thao tác riêng lẻ vẫn tuân theo sự đánh đổi của PACELC giữa `L` và `C` (cũng như `A` vs `C`).",
          },
          d: {
            text: "Các lệnh ghi thanh toán ngừng sử dụng replication hoàn toàn.",
            whyWrong:
              "Các lệnh ghi mạnh dựa *nhiều* hơn vào sao chép quorum đồng bộ chứ không ít đi.",
          },
        },
        explanation:
          "Các database phân tán hiện đại cho phép kỹ sư chọn `PC/EC` ở nơi các bất biến mang tính sống còn và `PA/EL` ở nơi độ trễ và uptime quan trọng nhất.",
      },
      "pacelc-q5": {
        conceptTag: "pa-ec-example",
        question: "Phân loại `PA/EC` có nghĩa là gì?",
        options: {
          a: {
            text: "Khi có phân tách, chọn Availability (`P → A`); khi vận hành bình thường khỏe mạnh, chọn Consistency mạnh thay vì độ trễ tối thiểu (`E → C`).",
          },
          b: {
            text: "Khi có phân tách, tắt toàn bộ node (`P → A`); khi vận hành bình thường, bỏ qua tính bền vững.",
            whyWrong:
              "`A` nghĩa là Availability (duy trì khả năng ghi/đọc), không phải tắt hệ thống.",
          },
          c: {
            text: "Khả năng chịu phân tách bị vô hiệu hóa khi vận hành bình thường.",
            whyWrong:
              "P và E là hai nhánh điều kiện loại trừ nhau ('If Partition' vs 'Else Normal').",
          },
          d: {
            text: "Độ trễ luôn thấp hơn `PA/EL`.",
            whyWrong:
              "`EC` phải trả độ trễ điều phối tính nhất quán khi vận hành bình thường, khiến nó chậm hơn `EL`.",
          },
        },
        explanation:
          "Đọc PACELC từ trái sang phải: `P[A|C] / E[L|C]`. Vì vậy `PA/EC` nghĩa là Partition->Availability, Else->Consistency.",
      },
    },
    realWorldUseCases: [
      {
        system: "Google Spanner (`PC/EC`)",
        scenario:
          "Cung cấp các transaction nhất quán ngoại vi (externally consistent) phân tán toàn cầu xuyên lục địa bằng Paxos quorum và đồng hồ đồng bộ TrueTime.",
        whyItFits:
          "Chấp nhận độ trễ commit xuyên vùng/xuyên AZ (`E → C`) và chặn phía thiểu số (`P → C`) để các sổ cái tài chính và quảng cáo không bao giờ gặp bất thường.",
      },
      {
        system: "Apache Cassandra (mặc định `PA/EL`, có thể tùy chỉnh)",
        scenario:
          "Kho lưu trữ chuỗi thời gian và hoạt động người dùng tốc độ nạp cao vận hành qua nhiều trung tâm dữ liệu với tinh chỉnh `ONE` hoặc `LOCAL_QUORUM` cục bộ.",
        whyItFits:
          "Tối ưu các xác nhận cục bộ nhanh (`E → L`) và tính sẵn sàng ghi liên tục (`P → A`) cho dữ liệu telemetry thông lượng cao.",
      },
    ],
    tradeOffs: {
      pros: [
        "Đóng khung chính xác các đánh đổi database thực tế bằng cách nắm bắt độ trễ vs. tính nhất quán khi vận hành bình thường (`E → L | C`).",
        "Giúp kiến trúc sư khớp ngân sách độ trễ của từng endpoint với yêu cầu đúng đắn thay vì phải trả quorum RTT đồng loạt một cách lãng phí.",
      ],
      cons: [
        "Các engine thực tế có nhiều vùng xám tinh tế (ví dụ bounded staleness, causal consistency, read-your-own-writes) vượt ra ngoài lựa chọn nhị phân `L` vs. `C`.",
        "Các cụm đa chế độ tùy chỉnh đòi hỏi kỹ sư phải cấu hình tường minh đúng read/write concern cho từng truy vấn.",
      ],
      useWhen:
        "Đánh giá các storage engine phân tán hoặc tinh chỉnh các cờ nhất quán theo từng thao tác qua cả điều kiện mạng bình thường lẫn suy giảm.",
      avoidWhen:
        "Cho rằng một nhãn duy nhất (`PA/EL` hay `PC/EC`) mô tả hết mọi núm cấu hình của một database tùy chỉnh mà không kiểm tra cấu hình write/read quorum.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Bộ đánh giá phân loại PACELC mang tính giáo dục—không phải trình mô phỏng đồng thuận phân tán thực thụ—ánh xạ các nút gạt `[P→A|C, E→L|C]` tới các tầng độ trễ định tính và nguyên mẫu thực tế.",
        "Xem tính nhất quán vs. độ trễ ở nhánh `Else` là lựa chọn nhị phân thay vì độ cũ có giới hạn liên tục (bounded staleness).",
      ],
      limitations: [
        "Không mô phỏng khoảng bất định đồng hồ TrueTime, heartbeat của Paxos/Raft hay các phân vị độ trễ đuôi theo mili-giây.",
        "Các hệ thống thực như MongoDB hay DynamoDB có thể nhảy góc phần tư tùy thuộc vào cờ `readConcern`/`writeConcern` hoặc `ConsistentRead` của client.",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ mang tính giáo dục; luôn kiểm tra các cờ nhất quán thực tế của client và benchmark RTT xuyên AZ/xuyên vùng trên các engine mục tiêu.",
    },
    references: {
      "ref-abadi-pacelc": {
        title:
          "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story",
        note: "Giới thiệu định thức PACELC và phân loại Dynamo, Cassandra, PNUTS cùng các kiến trúc kiểu Megastore/Spanner.",
      },
      "ref-spanner-osdi": {
        title: "Spanner: Google's Globally-Distributed Database",
        note: "Thiết kế PC/EC kinh điển tận dụng Paxos quorum và TrueTime cho tính nhất quán ngoại vi.",
      },
    },
  },

  // =========================================================================
  // 46. Strong vs Eventual Consistency (Distinguishing Stale Reads vs Data Loss)
  // =========================================================================
  "t6-46-strong-vs-eventual-consistency": {
    title: "Strong vs Eventual Consistency",
    subtitle:
      "Phân biệt stale read tạm thời với mất dữ liệu vĩnh viễn—và đảm bảo Read-Your-Own-Writes",
    summary:
      "Dùng một đồng hồ cụm primary-replica tất định để tách bạch các lượt đọc `stale_replica_lag` tạm thời (tự lành khi thời gian trôi qua) khỏi `permanent_data_loss` (khi async primary sập trước khi kịp sao chép), rồi loại bỏ độ cũ theo session bằng Sync replication hoặc Read-Your-Own-Writes.",
    learningObjectives: [
      "Phân biệt rạch ròi giữa **stale read tạm thời** (hội tụ eventual consistency sau `replicaLagMs`) và **mất dữ liệu vĩnh viễn** (sập primary trước khi sao chép dưới chế độ bất đồng bộ).",
      "Đo lường sự đánh đổi giữa độ trễ ghi và độ bền/độ tươi dữ liệu giữa chế độ sao chép primary-replica `ASYNC` và `SYNC`.",
      "Áp dụng ghim phiên bản **Session Read-Your-Own-Writes (RYOW)** để định tuyến lượt đọc ngay sau khi ghi về primary chỉ khi replica chậm hơn phiên bản của chính session người dùng đó.",
    ],
    theorySections: {
      "cons-stale-vs-loss": {
        heading: "Stale Read tạm thời vs. Mất dữ liệu vĩnh viễn",
        summary:
          "Eventual consistency nghĩa là các replica sẽ hội tụ khi lag cạn dần; mất dữ liệu vĩnh viễn chỉ xảy ra nếu trạng thái chưa sao chép trên primary bị phá hủy.",
        body: "Người học thường nhầm lẫn **eventual consistency** với **mất dữ liệu (data loss)**, nhưng chúng là hai hiện tượng hoàn toàn khác biệt. Khi một lệnh ghi commit trên primary dưới chế độ **sao chép bất đồng bộ (`ASYNC`)** với `replicaLagMs = 150`, lệnh ghi đó đã được xếp hàng an toàn để truyền đi. Đọc từ replica tại `t + 10 ms` trả về **`stale_replica_lag`** (một giá trị cũ hơn)—đây là *độ cũ tạm thời*, không phải dữ liệu bị mất: đẩy `SimClock` vượt qua `150 ms` sẽ xả sạch hàng đợi sao chép và replica hội tụ về phiên bản mới nhất (`fresh`). **Mất dữ liệu vĩnh viễn (`permanent_data_loss`)** chỉ xảy ra nếu primary sập *trong lúc* các lệnh ghi đã xác nhận vẫn đang nằm trong hàng đợi bất đồng bộ chưa sao chép (hoặc một async primary bị ngắt kết nối mất vĩnh viễn trước khi kịp gửi WAL). Dưới chế độ **sao chép đồng bộ (`SYNC`)**, primary chờ replica trước khi trả về thành công, ngăn chặn cả stale read lẫn mất dữ liệu khi sập một node—đổi lại độ trễ ghi cao hơn và bị chặn ghi nếu replica bị phân tách.",
        keyPoints: [
          "Stale Read tạm thời (`stale_replica_lag`): dữ liệu nằm an toàn trên primary và hội tụ trên replica ngay khi `SimClock >= commitTime + replicaLagMs`.",
          "Mất dữ liệu vĩnh viễn (`permanent_data_loss`): primary sập trong khi `Pending Async Queue > 0`, làm mất vĩnh viễn các lệnh ghi bất đồng bộ đã được xác nhận.",
          "Chế độ `SYNC` xóa bỏ cửa sổ bất đồng bộ chưa sao chép (`Pending Async Queue = 0`) và đảm bảo đọc tươi trên replica, nhưng làm đình trệ lệnh ghi khi các vùng mất kết nối.",
        ],
      },
      "cons-ryow-and-models": {
        heading: "Phổ nhất quán và Session Read-Your-Own-Writes (RYOW)",
        summary:
          "Giữa eventual consistency thô và linearizability toàn cục tồn tại các cam kết theo session thực dụng như Read-Your-Own-Writes và monotonic reads.",
        body: "Chờ đợi `SYNC` replication toàn cục trên mọi lệnh ghi có thể cộng thêm hàng trăm mili-giây xuyên vùng. Một điểm dung hòa phổ biến là tính nhất quán **Read-Your-Own-Writes (RYOW)**: khi người dùng cập nhật `user:42:balance`, client hoặc session cookie ghi lại `Session Version` trả về (`v1`, `v2`, ...). Ở các lượt đọc tiếp theo, nếu phiên bản đã áp dụng của replica được chọn cũ hơn `Session Version`, router tự động ghim lượt đọc đó về `primary` (`primary (RYOW session pin)`), trả về dữ liệu `fresh` ngay lập tức trong khi các người dùng khác vẫn tiếp tục đọc rẻ từ các replica nhanh.",
        keyPoints: [
          "Tính nhất quán Strong / Linearizable: mọi người đọc đều thấy lệnh ghi hoàn tất mới nhất trên toàn cục.",
          "Read-Your-Own-Writes (RYOW): người ghi luôn nhìn thấy các cập nhật của chính mình, ngay cả khi người dùng khác tạm thời quan sát eventual consistency.",
          "Monotonic reads: ghim một người dùng vào một replica cụ thể hoặc kiểm tra ngưỡng phiên bản tối thiểu giúp ngăn thời gian có vẻ bị quay ngược lại qua các lần tải lại trang.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kích hoạt Stale Replica Read",
        "Đối chiếu Mất dữ liệu khi Crash",
        "Bật Read-Your-Own-Writes / Sync",
      ],
      challengeTargetSummary:
        "Quan sát một lượt đọc stale_replica_lag tạm thời dưới async lag, sau đó đạt được lượt đọc fresh thông qua Read-Your-Own-Writes hoặc Sync",
    },
    guidedSteps: {
      "cons-step-1": {
        title: "Kích hoạt và chữa lành một Stale Replica Read tạm thời",
        instruction:
          "Ở chế độ mặc định `ASYNC` với Replica Lag `150ms`, bấm `Write Key (user:42:balance)` và bấm ngay `Read From Replica`.",
        recommendedAction:
          "Quan sát `Stale Read (Temporary Lag)`, sau đó bấm `Advance Time (+200ms)` rồi `Read From Replica` thêm lần nữa.",
        observationPrompt:
          "Chú ý rằng trước `+200ms`, replica trả về phiên bản cũ hơn (`stale_replica_lag`), và sau khi `SimClock` vượt qua `150 ms`, hàng đợi chờ đã xả hết và replica hội tụ thành `Fresh Read`—chứng tỏ không có dữ liệu nào bị mất.",
      },
      "cons-step-2": {
        title: "Đối chiếu Lag tạm thời với Mất dữ liệu vĩnh viễn khi Crash",
        instruction:
          "Thực hiện một lệnh `Write Key` khác ở chế độ `ASYNC` (`150ms` lag) để `Pending Async Queue` hiện `1 write(s)`, sau đó bấm ngay `Crash Primary` và `Read From Replica`.",
        recommendedAction:
          "Bấm `Write Key`, bấm `Crash Primary` trước khi tua thời gian, rồi bấm `Read From Replica` và `Reset` sau đó.",
        observationPrompt:
          "Quan sát `Lost Writes (Crash)` tăng lên và chẩn đoán chuyển thành `Permanent Data Loss (Unreplicated Crash)`—khác với lag tạm thời, việc tua thời gian không bao giờ khôi phục được các lệnh ghi đã mất trước khi sao chép.",
      },
      "cons-step-3": {
        title: "Loại bỏ Stale Read bằng RYOW hoặc chế độ Sync",
        instruction:
          "Sau khi bấm `Reset`, hãy bật `Session Read-Your-Own-Writes: ON` (trong chế độ `ASYNC`) HOẶC chuyển Mode sang `SYNC`, rồi bấm `Write Key` và `Read From Replica` ngay lập tức.",
        recommendedAction:
          "Bật `Session Read-Your-Own-Writes: ON` (hoặc `SYNC`), bấm `Write Key`, và bấm ngay `Read From Replica`.",
        observationPrompt:
          "Quan sát `Fresh Read` ngay sau khi ghi—thông qua `primary (RYOW session pin)` để giữ tốc độ ghi bất đồng bộ hoặc qua `SYNC` replication cập nhật trực tiếp lên replica.",
      },
    },
    experiments: {
      "cons-exp-sync-partition-block": {
        title: "Độ bền Sync vs. Tính sẵn sàng khi Phân tách",
        hypothesis:
          "Chuyển sang chế độ `SYNC` và bấm `Disconnect Network Regions` sẽ khiến `Write Key` thất bại/bị từ chối vì primary không thể nhận xác nhận đồng bộ qua liên kết đã đứt.",
        controlsToAdjust: [
          "Bấm Reset -> Mode -> SYNC",
          "Bấm Disconnect Network Regions -> bấm Write Key",
        ],
        expectedObservation:
          "Latest Write Outcome từ chối lệnh ghi dưới chế độ `SYNC` + phân tách (hành vi CP), trong khi `ASYNC` + phân tách vẫn tiếp tục nhận lệnh ghi trên primary và đưa vào hàng đợi.",
        takeaway:
          "Synchronous replication ngăn được cả stale read lẫn mất dữ liệu khi crash, nhưng đánh đổi trực tiếp khả năng ghi khi các replica mất kết nối.",
      },
      "cons-exp-ryow-vs-sync-latency": {
        title: "Độ trễ ghi của RYOW vs. Global Sync",
        hypothesis:
          "Với `Replica Lag = 500ms`, `ASYNC` + `Session Read-Your-Own-Writes: ON` giữ `modeledWriteLatencyMs` thấp trong khi vẫn trả về `Fresh Read` cho chính session vừa ghi.",
        controlsToAdjust: [
          "Bấm Reset -> Mode -> ASYNC -> Replica Lag -> 500ms",
          "Session Read-Your-Own-Writes -> ON -> Write Key -> Read From Replica",
        ],
        expectedObservation:
          "Lệnh ghi trả về nhanh chóng ở chế độ `ASYNC`, và `Read From Replica` phát hiện `Session Version > replicaVersion`, tự động chuyển hướng trong suốt về `primary (RYOW session pin)` để có `Fresh Read`.",
        takeaway:
          "RYOW mang lại cho người ghi cảm giác nhất quán mạnh mà không phải trả RTT đồng bộ xuyên vùng trên mọi lệnh ghi.",
      },
    },
    challenge: {
      title: "Quan sát Stale Lag, sau đó đảm bảo một Fresh Read",
      prompt:
        "Đầu tiên quan sát một `Stale Read (Temporary Lag)` tạm thời ở chế độ `ASYNC` (`>= 150ms` lag), sau đó đạt được `Fresh Read` ngay sau khi ghi bằng cách bật `Session Read-Your-Own-Writes` hoặc chuyển sang chế độ `SYNC`.",
      hints: [
        "Trong chế độ `ASYNC` (`150ms` lag), bấm `Write Key` và bấm ngay `Read From Replica` (khi RYOW đang OFF) để ghi nhận lượt đọc cũ.",
        "Sau đó bật `Session Read-Your-Own-Writes: ON` (hoặc chuyển sang `SYNC` + `Write Key`) và bấm `Read From Replica` để đạt `Fresh Read`.",
      ],
      successMessage:
        "Đã xác nhận làm chủ tính nhất quán! Bạn đã tách bạch được replica lag tạm thời khỏi mất dữ liệu do crash và kiểm chứng lượt đọc tươi ngay sau khi ghi.",
    },
    nodeExplanations: {
      "replication-primary": {
        label: "Primary Node (`SimClock` Writer)",
        role: "Commit các lệnh ghi theo phiên bản (`v1`, `v2`, ...) và hoàn tất ngay ở chế độ `ASYNC` hoặc chờ xác nhận của replica ở chế độ `SYNC`.",
        healthyBehavior:
          "Gán các phiên bản tăng đơn điệu cho mọi lệnh ghi và xả các cập nhật WAL chờ sang các replica trong khoảng `replicaLagMs`.",
        failureMode:
          "Nếu sập khi `Pending Async Queue > 0`, các lệnh ghi đã xác nhận nhưng chưa sao chép sẽ bị mất vĩnh viễn (`permanent_data_loss`).",
        tuningTip:
          "Dùng semi-sync replication tới ít nhất một standby cục bộ để đảm bảo độ bền, đồng thời dùng Read-Your-Own-Writes bảo vệ trải nghiệm người dùng qua các async read replica.",
      },
      "replication-replica": {
        label: "Read Replica & RYOW Gate",
        role: "Áp dụng các cập nhật WAL sau `replicaLagMs`; phục vụ các lượt đọc rẻ, hoặc chuyển về `primary (RYOW session pin)` nếu bị tụt lại sau `Session Version` của bên gọi.",
        healthyBehavior:
          "Hội tụ sạch sẽ về trạng thái của primary khi `SimClock` vượt qua `replicaLagMs`, trả về các phản hồi `Fresh Read`.",
        failureMode:
          "Trả về `Stale Read (Temporary Lag)` khi bị truy vấn trong cửa sổ `replicaLagMs` mà không có ghim RYOW.",
        tuningTip:
          "Theo dõi phiên bản cao nhất đã ghi theo từng session người dùng (hoặc LSN watermark) để chỉ những người ghi đang đọc ngay sau thay đổi của chính mình mới chạm vào primary.",
      },
    },
    quiz: {
      "cons-q1": {
        conceptTag: "stale-vs-data-loss",
        question:
          "Một người dùng cập nhật tiểu sử ở chế độ `ASYNC` (`replicaLagMs = 150 ms`) và tải lại trang 10 ms sau đó, trúng một replica vẫn hiện tiểu sử cũ. Vì sao đây KHÔNG phải là mất dữ liệu vĩnh viễn?",
        options: {
          a: {
            text: "Vì tiểu sử mới đã được commit an toàn trên primary và xếp hàng để sao chép; sau khi trôi qua 150 ms, replica áp dụng nó và hội tụ về giá trị mới nhất.",
          },
          b: {
            text: "Vì dù sao các replica cũng không bao giờ lưu trữ dữ liệu vĩnh viễn.",
            whyWrong:
              "Các replica lưu trữ bền vững trạng thái đã sao chép ngay khi các WAL frame tới nơi và được áp dụng.",
          },
          c: {
            text: "Vì eventual consistency tự động xóa các lệnh ghi xung đột trên primary.",
            whyWrong:
              "Single-leader async replication không xóa lệnh ghi trên primary khi bị lag; replica chỉ đơn giản là đang bắt kịp.",
          },
          d: {
            text: "Vì tải lại trình duyệt ép client phải commit trực tiếp lên replica.",
            whyWrong:
              "Tải lại trình duyệt chỉ phát đi lệnh đọc; primary mới là bên gửi WAL sang replica.",
          },
        },
        explanation:
          "Eventual consistency gây ra độ trễ hiển thị tạm thời (`stale_replica_lag`), còn mất dữ liệu vĩnh viễn chỉ xảy ra nếu các commit chưa kịp sao chép trên primary bị phá hủy trước khi gửi đi.",
      },
      "cons-q2": {
        conceptTag: "crash-data-loss",
        question:
          "Trong mô hình primary-replica của chúng ta, `permanent_data_loss` xảy ra dưới điều kiện chính xác nào?",
        options: {
          a: {
            text: "Ở chế độ `ASYNC`, khi primary xác nhận một lệnh ghi và sập trước khi lệnh ghi đang xếp hàng đó kịp sao chép xong sang replica.",
          },
          b: {
            text: "Bất cứ khi nào `replicaLagMs` lớn hơn 100 ms, ngay cả khi primary không bao giờ sập.",
            whyWrong:
              "Chỉ riêng lag thì chỉ gây ra stale read tạm thời; các replica vẫn bắt kịp nếu primary còn sống.",
          },
          c: {
            text: "Bất cứ khi nào `Session Read-Your-Own-Writes` được bật.",
            whyWrong:
              "RYOW định tuyến lượt đọc về primary khi cần; nó không bao giờ làm rơi lệnh ghi.",
          },
          d: {
            text: "Bất cứ khi nào người đọc đẩy `SimClock` tiến thêm 200 ms.",
            whyWrong:
              "Tua thời gian cho phép các sự kiện replication đang chờ tới nơi và xóa lag.",
          },
        },
        explanation:
          "Async commit trả về thành công trước khi các replica có được bản ghi WAL; nếu primary gặp sự cố không thể phục hồi trong cửa sổ lag đó, client đã nhận ACK cho dữ liệu mà không có node sống sót nào nắm giữ.",
      },
      "cons-q3": {
        conceptTag: "ryow-mechanism",
        question:
          "**Read-Your-Own-Writes (RYOW)** ngăn người dùng thấy dữ liệu cũ ngay sau khi sửa hồ sơ mà không ép toàn bộ lượt đọc dồn lên primary bằng cách nào?",
        options: {
          a: {
            text: "Session ghi lại phiên bản của lệnh ghi cuối (`Session Version`); các lượt đọc kế tiếp kiểm tra xem replica đã đạt tới phiên bản đó chưa và chỉ ghim về primary nếu replica đang tụt lại.",
          },
          b: {
            text: "Nó tắt hoàn toàn replication và lưu các chỉnh sửa bên trong CSS local style.",
            whyWrong:
              "Dữ liệu vẫn được lưu trữ và sao chép trong cụm database.",
          },
          c: {
            text: "Nó ép mọi người dùng khác trên thế giới tạm dừng đọc trong 10 giây.",
            whyWrong:
              "Người dùng khác vẫn đọc bình thường từ các replica; chỉ session vừa ghi mới ghim về primary khi cần.",
          },
          d: {
            text: "Nó đặt `replicaLagMs` thành các giá trị âm.",
            whyWrong: "Replication lag không thể là số âm.",
          },
        },
        explanation:
          "Ghim phiên bản/LSN theo session giữ được khả năng mở rộng đọc rẻ trên replica cho lưu lượng chung trong khi bảo vệ tính nhất quán tức thì ngay sau khi ghi cho từng người ghi.",
      },
      "cons-q4": {
        conceptTag: "sync-tradeoff",
        question:
          "Điều gì xảy ra nếu bạn chuyển sang `SYNC` replication để xóa bỏ mất dữ liệu khi crash và stale read, rồi liên kết mạng tới synchronous replica bị ngắt?",
        options: {
          a: {
            text: "Primary không thể nhận commit ACK đồng bộ từ replica, nên các lệnh ghi mới bị chặn hoặc thất bại cho tới khi liên kết hồi phục (hoặc cụm cấu hình lại).",
          },
          b: {
            text: "Replica tự động nhận lệnh ghi mà không cần lưu lượng mạng.",
            whyWrong:
              "Primary không thể đồng bộ lệnh ghi qua một liên kết đã bị đứt.",
          },
          c: {
            text: "Hàng đợi bất đồng bộ chờ phình lên 1,000 mục.",
            whyWrong:
              "Ở chế độ `SYNC`, các lệnh ghi không được commit bất đồng bộ vào hàng đợi chờ.",
          },
          d: {
            text: "Read-Your-Own-Writes âm thầm chuyển đổi hệ thống sang NoSQL.",
            whyWrong:
              "Chế độ nhất quán không làm thay đổi mô hình schema lưu trữ.",
          },
        },
        explanation:
          "`SYNC` replication nghiêm ngặt chọn tính nhất quán/độ bền thay vì tính sẵn sàng ghi khi đối tác đồng bộ không thể liên lạc (một đánh đổi CP kinh điển).",
      },
      "cons-q5": {
        conceptTag: "monotonic-reads",
        question:
          "Giả sử một người dùng tải lại bảng điều khiển hai lần: lượt đọc đầu trúng một replica đã bắt kịp (`v5`) và lượt thứ hai trúng một replica đang trễ (`v3`), khiến một cập nhật trông như bị biến mất. Tính chất nhất quán nào đã bị vi phạm?",
        options: {
          a: {
            text: "Monotonic Reads—một khi session đã quan sát thấy phiên bản `v5`, các lượt đọc tiếp theo cho session đó không bao giờ được phép trả về phiên bản cũ hơn như `v3`.",
          },
          b: {
            text: "Tính nguyên tử (Atomicity) của một lệnh SQL `DELETE` trên một dòng.",
            whyWrong:
              "Bất thường này đến từ việc cân bằng tải qua các replica ở các điểm lag khác nhau, không phải commit lệnh xóa dang dở.",
          },
          c: {
            text: "Vị trí virtual node của consistent hashing.",
            whyWrong:
              "Đây là bất thường nhất quán do replica lag, không phải vị trí trên vòng băm.",
          },
          d: {
            text: "Phục hồi sau sự cố 2PC coordinator.",
            whyWrong:
              "Không có 2PC coordinator phân tán đa shard nào tham gia ở đây.",
          },
        },
        explanation:
          "Tính nhất quán Monotonic-read có thể được đảm bảo bằng cách định tuyến dính (sticky routing) một người dùng tới cùng một replica hoặc từ chối các replica có phiên bản đã áp dụng thấp hơn phiên bản cao nhất người dùng từng thấy.",
      },
    },
    realWorldUseCases: [
      {
        system: "GitHub / Rails Multi-DB Read-Your-Own-Writes",
        scenario:
          "Sau khi người dùng push một commit hoặc sửa một issue, session cookie của họ lưu một dấu thời gian/LSN ghi ngắn hạn để các request `GET` ngay sau đó đọc từ primary.",
        whyItFits:
          "Giữ phần lớn lưu lượng đọc nặng trên các async replica trong khi ngăn chặn những báo lỗi khó hiểu kiểu 'nội dung tôi vừa sửa biến đâu mất rồi?'.",
      },
      {
        system: "AWS Aurora / Lõi Ngân hàng (Độ bền Sync Quorum)",
        scenario:
          "Yêu cầu các lệnh ghi phải commit bền vững qua nhiều node lưu trữ/AZ trước khi trả về ACK cho bên gọi thanh toán.",
        whyItFits:
          "Loại bỏ cửa sổ mất dữ liệu do crash ở chế độ bất đồng bộ để các bút toán sổ cái đã commit sống sót qua sự cố phá hủy một node hoặc một AZ.",
      },
    ],
    tradeOffs: {
      pros: [
        "Tính nhất quán sau cùng (`ASYNC`) đạt tốc độ commit ghi cục bộ nhanh và duy trì khả năng hoạt động bền bỉ cho primary ngay cả khi replica bị trễ hoặc mất kết nối.",
        "Tính nhất quán mạnh (`SYNC`) và ghim session RYOW loại bỏ các bất thường dữ liệu cũ gây rối ngay sau khi ghi.",
      ],
      cons: [
        "`ASYNC` thuần túy khiến người đọc gặp stale read và có nguy cơ mất phần đuôi chưa sao chép nếu primary bị mất vĩnh viễn.",
        "`SYNC` toàn cục gắn chặt độ trễ ghi và tính sẵn sàng ghi vào RTT và tình trạng sống của replica.",
      ],
      useWhen:
        "Dùng `ASYNC` + RYOW cho ứng dụng mạng xã hội/nội dung/hồ sơ; dùng `SYNC` quorum replication cho thanh toán, thông tin xác thực và sổ cái tồn kho.",
      avoidWhen:
        "Cho rằng 'eventual consistency' đồng nghĩa với việc dữ liệu bị làm rơi tùy tiện, hoặc triển khai `SYNC` xuyên lục địa mà không dự toán ngân sách WAN write RTT.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình đồng hồ primary-replica mang tính giáo dục (`ReplicationClusterModel`)—không phải WAL engine database thực thụ—đẩy tiến các nhịp `SimClock` tất định một cách tường minh.",
        "Giả định sự cố crash phá hủy hoàn toàn bộ nhớ/đĩa chưa sao chép của primary thay vì mô hình hóa phục hồi đĩa một phần.",
      ],
      limitations: [
        "Không mô phỏng sự lệch lag giữa nhiều read replica khác nhau (rung lắc monotonic-read) hay các transaction nhiều key đồng thời.",
        "Chỉ mô hình hóa một key duy nhất (`user:42:balance`) và độ trễ lag đồng nhất thay vì WAN jitter biến thiên.",
      ],
      disclaimer:
        "Chỉ là mô phỏng phục vụ giáo dục; luôn kiểm chứng RPO (`Lost Writes`), failover fencing và chính sách giữ WAL trên các cụm database production.",
    },
    references: {
      "ref-vogels-eventually-consistent": {
        title: "Eventually Consistent",
        note: "Định nghĩa tính nhất quán mạnh vs. yếu/sau cùng, read-your-writes, monotonic reads và các cam kết theo session.",
      },
      "ref-ddia-ch5-lag": {
        title:
          "Designing Data-Intensive Applications — Chương 5: Problems with Replication Lag",
        note: "Bao phủ đọc dữ liệu chính mình vừa ghi, đọc đơn điệu (monotonic reads) và đọc nhất quán tiền tố (consistent prefix reads).",
      },
    },
  },

  // =========================================================================
  // 47. Quorum Reads & Writes (N, W, R, W + R > N)
  // =========================================================================
  "t6-47-quorum-reads-and-writes": {
    title: "Quorum Reads and Writes",
    subtitle:
      "Đảm bảo giao nhau đọc/ghi qua W + R > N và cân bằng khả năng chịu lỗi mất node",
    summary:
      "Tinh chỉnh hệ số sao chép `N`, write quorum `W` và read quorum `R` trong một mô hình leaderless quorum để thấy nguyên lý chuồng bồ câu (`W + R > N`) đảm bảo ít nhất một node được truy vấn giữ phiên bản mới nhất—và cách `W` và `R` đánh đổi độ trễ với khả năng chịu lỗi.",
    learningObjectives: [
      "Áp dụng quy tắc giao nhau quorum (`W + R > N`) theo nguyên lý chuồng bồ câu để chứng minh tập replica ghi và đọc giao nhau ít nhất `W + R - N` node.",
      "Phân tích cách `W` và `R` quyết định khả năng chịu lỗi (chịu được `N - W` node chết cho lệnh ghi; `N - R` cho lệnh đọc) và độ trễ đuôi.",
      "Nhận diện các trường hợp biên nơi chỉ riêng `W + R > N` là chưa đủ nếu thiếu so sánh phiên bản/read repair, cẩn trọng với sloppy quorum hoặc xử lý xung đột.",
    ],
    theorySections: {
      "quorum-pigeonhole-overlap": {
        heading: "Quy tắc giao nhau Quorum: Vì sao W + R > N đảm bảo phần giao",
        summary:
          "Yêu cầu `W` xác nhận ghi và `R` phản hồi đọc trong tổng số `N` replica ép ít nhất `W + R - N` node phải xuất hiện ở cả hai tập.",
        body: "Trong các cụm kiểu Dynamo không có leader (dùng trong Cassandra, DynamoDB và Riak), không có nút cổ chai một primary duy nhất: một coordinator phát tán lệnh ghi tới `N` replica và chờ **`W` xác nhận**, đồng thời phát tán lệnh đọc tới `N` replica và chờ **`R` phản hồi**. Theo nguyên lý chuồng bồ câu, bất cứ khi nào **`W + R > N`**, tập hợp `W` node vừa cập nhật và tập hợp `R` node được truy vấn **bắt buộc phải giao nhau tại ít nhất `W + R - N` node**. Giả sử số phiên bản tăng đơn điệu (và không dùng sloppy quorum), read coordinator so sánh các phiên bản trả về từ cả `R` node, chọn phiên bản cao nhất (`v2`) và trả về—đồng thời kích hoạt **read repair** lên bất kỳ node cũ nào nằm trong tập đọc. Ngược lại, nếu `W + R <= N` (như `N=3, W=2, R=1`), một lượt đọc có thể rơi trúng node rảnh rỗi duy nhất đang giữ `v1` và âm thầm trả về dữ liệu cũ.",
        keyPoints: [
          "Điều kiện giao nhau chặt: `W + R > N` đảm bảo `Guaranteed Overlap = W + R - N >= 1` node.",
          "Quorum cân bằng phổ biến cho `N=3`: `W=2, R=2` (giao nhau = 1, chịu được 1 node chết cho cả đọc và ghi).",
          "Quorum bất đối xứng cho phép nghiêng độ trễ: workload đọc nhiều thường chọn `N=3, W=3, R=1` (đọc nhanh, nhưng hễ chết 1 node là chặn ghi) hoặc ghi nhiều `W=1, R=3`.",
        ],
      },
      "quorum-fault-tolerance-and-caveats": {
        heading: "Giới hạn chịu lỗi và những lưu ý thực tế của Quorum",
        summary:
          "`W` hoặc `R` càng cao thì số node chết mà cụm chịu được càng thu hẹp, và toán học quorum cần đi kèm versioning cùng anti-entropy để đứng vững trong thực tế.",
        body: "Việc đặt `W` và `R` giới hạn trực tiếp tính sẵn sàng khi node gặp sự cố: lệnh ghi chỉ sẵn sàng khi `Healthy Nodes >= W` (chịu được `N - W` lỗi), và lệnh đọc chỉ sẵn sàng khi `Healthy Nodes >= R` (chịu được `N - R` lỗi). Với `N=5, W=3, R=3`, cụm chịu được 2 node sập đồng thời cho cả đọc lẫn ghi. Kỹ sư cũng cần nhớ ba lưu ý thực tế: (1) nếu **sloppy quorums** (hinted handoff) ghi tạm vào các node thế chỗ nằm ngoài `N` replica gốc trong lúc phân tách, `W + R > N` vẫn có thể trả về dữ liệu cũ; (2) các lệnh ghi đồng thời lên cùng một key có thể tạo ra các phiên bản anh em xung đột đòi hỏi timestamp LWW hoặc vector clock; và (3) vẫn cần **read repair** và anti-entropy Merkle tree chạy nền để các node nhàn rỗi không bị cũ mãi mãi.",
        keyPoints: [
          "Khả năng chịu lỗi ghi = `N - W` node chết; Khả năng chịu lỗi đọc = `N - R` node chết.",
          "Nếu `W = N` (ví dụ `N=3, W=3, R=1`), chỉ mất *một* replica thôi cũng chặn đứng toàn bộ lệnh ghi (`Write Availability: BLOCKED`).",
          "Ngay cả khi `W + R > N`, linearizability không tự động có được trong lúc ghi đồng thời hay sloppy quorum nếu thiếu điều phối cẩn thận.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kiểm tra W+R<=N bị cũ",
        "Cấu hình phần giao W+R>N",
        "Xác minh khả năng chịu lỗi",
      ],
      challengeTargetSummary:
        "Cấu hình N=3 hoặc N=5 với W+R > N trong khi vẫn giữ cả đọc và ghi sẵn sàng",
    },
    guidedSteps: {
      "quorum-step-1": {
        title: "Kiểm tra rủi ro Stale Read do tách rời (W + R <= N)",
        instruction:
          "Kiểm tra cấu hình ban đầu (`N=3`, `W=2`, `R=1`, `Healthy Nodes: 3/3`), nơi `W (2) + R (1) = 3 <= N (3)`.",
        recommendedAction:
          "Xem `Guaranteed Overlap: 0 node(s)`, `Stale Read Risk: YES (Disjoint)` và các thẻ Worst-Case Subset Simulation.",
        observationPrompt:
          "Chú ý rằng `node-0` và `node-1` đã nhận `Write (v2)`, nhưng `R=1` cho phép lượt đọc trường hợp xấu nhất chạm trúng `node-2` (`Idle (v1)`), trả về trạng thái cũ với phần giao bằng không.",
      },
      "quorum-step-2": {
        title: "Cấu hình phần giao chặt (W + R > N)",
        instruction:
          "Tăng `R (Read)` lên `2` (thành `N=3, W=2, R=2`), hoặc chuyển `N` sang `5` với `W=3, R=3`.",
        recommendedAction:
          "Bấm `R = 2` (hoặc cấu hình `N=5, W=3, R=3`) và xác nhận `W + R > N`, `Guaranteed Overlap >= 1`, cùng `Stale Read Risk: NO (Overlap)`.",
        observationPrompt:
          "Quan sát huy hiệu `Overlap` màu xanh lá trên ít nhất một node trong tập con xấu nhất—bất kể lượt đọc hỏi 2 node nào, luôn có ít nhất một node giao với tập ghi.",
      },
      "quorum-step-3": {
        title: "Xác minh khả năng chịu lỗi bằng cách hạ số Healthy Nodes",
        instruction:
          "Bấm giảm `Healthy Nodes` xuống `2/3` (cho `N=3, W=2, R=2`) hoặc `3/5` (cho `N=5, W=3, R=3`), sau đó thử `1/3` hoặc `W=3`.",
        recommendedAction:
          "Hạ Healthy Nodes xuống `2/3` để xác nhận cả hai đều `AVAILABLE`, sau đó thử `1/3` (hoặc `W=3, Healthy=2/3`) để thấy `BLOCKED`.",
        observationPrompt:
          "Xác nhận rằng `N=3, W=2, R=2` chịu được 1 node sập gọn gàng (`2/3`), còn giảm xuống `1/3`—hoặc đặt `W=3`—sẽ chặn lệnh ghi bất cứ khi nào số node UP ít hơn `W`.",
      },
    },
    experiments: {
      "quorum-exp-asymmetric": {
        title: "Sự mong manh của Quorum bất đối xứng thiên đọc (`W=3, R=1`)",
        hypothesis:
          "Với `N=3, W=3, R=1`, `W + R > N` vẫn đúng (`4 > 3`) để đọc một node thật nhanh, nhưng chỉ cần chết 1 node (`Healthy = 2/3`) là chặn đứng mọi lệnh ghi ngay lập tức.",
        controlsToAdjust: [
          "N -> 3, W -> 3, R -> 1",
          "Healthy Nodes -> giảm từ 3/3 xuống 2/3",
        ],
        expectedObservation:
          "`Stale Read Risk` vẫn là `NO (Overlap)` ở `3/3`, nhưng ngay khi 1 node sập (`2/3`), `Write Availability` lật sang `BLOCKED` trong khi `Read Availability` vẫn giữ `AVAILABLE`.",
        takeaway:
          "`W = N` có khả năng chịu lỗi ghi bằng không; các quorum đa số cân bằng (`W=2, R=2` cho `N=3` hoặc `W=3, R=3` cho `N=5`) chịu được `floor((N-1)/2)` lỗi.",
      },
      "quorum-exp-five-node-tolerance": {
        title: "Mở rộng từ N=3 lên N=5 để chịu lỗi hai node",
        hypothesis:
          "Chuyển từ `N=3 (W=2, R=2)` lên `N=5 (W=3, R=3)` tăng gấp đôi số node chết đồng thời chịu được từ 1 lên 2 trong khi vẫn giữ `W + R > N`.",
        controlsToAdjust: [
          "N -> 5, W -> 3, R -> 3",
          "Healthy Nodes -> 3/5",
        ],
        expectedObservation:
          "Khi có 2 node sập (`3/5` khỏe mạnh), cả `Write Availability` và `Read Availability` vẫn giữ `AVAILABLE`, và `Guaranteed Overlap` bằng `1 node(s)`.",
        takeaway:
          "Quorum 5 replica cho phép đội ngũ chủ động hạ 1 node để bảo trì luân phiên mà vẫn sống sót được nếu có thêm một node thứ hai sập bất ngờ.",
      },
    },
    challenge: {
      title: "Cấu hình phần giao Quorum chặt và sẵn sàng",
      prompt:
        "Cấu hình `W` và `R` cho `N=3` hoặc `N=5` sao cho `W + R > N` (`Guaranteed Overlap >= 1`) trong khi vẫn giữ cả `Write Availability` và `Read Availability` ở trạng thái `AVAILABLE`.",
      hints: [
        "Với `N=3`, thử `W=2, R=2` cùng `Healthy Nodes >= 2/3`.",
        "Với `N=5`, thử `W=3, R=3` cùng `Healthy Nodes >= 3/5` (hoặc `W=4, R=2` cùng `Healthy >= 4/5`).",
      ],
      successMessage:
        "Đã xác minh phần giao Quorum! W + R > N đảm bảo sự giao nhau đọc/ghi đồng thời bảo toàn tính sẵn sàng của cụm.",
    },
    nodeExplanations: {
      "quorum-replica-node": {
        label: "Replica Node (`node-0..4`)",
        role: "Lưu trữ các giá trị gắn phiên bản cục bộ và phản hồi các request từ coordinator đọc/ghi khi đang `UP`.",
        healthyBehavior:
          "Tham gia vào các quorum ghi hoặc đọc; bất kỳ node nào trong phần giao `Overlap` đều cung cấp phiên bản mới nhất đã commit (`v2`) trong lúc đọc.",
        failureMode:
          "Khi `DOWN`, làm giảm số lượng healthy node sẵn có; nếu `Healthy Nodes < W` hoặc `< R`, các thao tác tương ứng sẽ chuyển thành `BLOCKED`.",
        tuningTip:
          "Dùng hệ số sao chép lẻ (`N=3` hoặc `N=5`) với quorum đa số (`floor(N/2) + 1`) để tối đa hóa khả năng chịu lỗi đồng thời mà không đội chi phí lưu trữ quá mức.",
      },
      "quorum-coordinator": {
        label: "Quorum Coordinator",
        role: "Phát tán lệnh ghi tới `N` replica chờ `W` ACK, và phát tán lệnh đọc tới `N` node chờ `R` phản hồi rồi chọn phiên bản cao nhất.",
        healthyBehavior:
          "Trả về dữ liệu tươi bất cứ khi nào `W + R > N` và kích hoạt read repair chạy nền nếu một trong các phản hồi `R` bị tụt ở `v1`.",
        failureMode:
          "Nếu `W + R <= N`, lượt đọc có thể chỉ hỏi trúng các node `v1` không giao nhau và âm thầm trả về trạng thái cũ.",
        tuningTip:
          "Ghép cặp `W + R > N` với read repair và anti-entropy repair để các replica chậm hoặc tạm sập kịp bắt nhịp trước khi thành các ốc đảo dữ liệu cũ vĩnh viễn.",
      },
    },
    quiz: {
      "quorum-q1": {
        conceptTag: "quorum-math",
        question:
          "Trong một cụm 5 replica (`N = 5`) cấu hình `W = 2` và `R = 3`, lệnh ghi mới nhất có chắc chắn giao với mọi lượt đọc không?",
        options: {
          a: {
            text: "Không—`W + R = 5` KHÔNG lớn hơn hẳn `N = 5` (`5 <= 5`), nên một lượt đọc 3 node có thể hỏi trúng đúng 3 node đã bỏ lỡ lệnh ghi trên 2 node kia.",
          },
          b: {
            text: "Có—vì `R = 3` là đa số của 5 node.",
            whyWrong:
              "Đọc đa số (`R=3`) chỉ đảm bảo giao nhau nếu `W` cũng ít nhất bằng 3 (`3 + 3 > 5`); với `W=2`, 3 node còn lại đều có thể đang cũ.",
          },
          c: {
            text: "Có—vì `W = 2` luôn cập nhật `node-0` và `node-1` trước tiên.",
            whyWrong:
              "Ngay cả khi lệnh ghi chạm bất kỳ 2 node nào, vẫn tồn tại một tập đọc rời rạc kích thước 3 (`5 - 2 = 3`).",
          },
          d: {
            text: "Không—vì `N = 5` bắt buộc `W = 5` và `R = 5` mới giao nhau được.",
            whyWrong:
              "`W=3, R=3` (hoặc `W=4, R=2`, v.v.) đã thỏa mãn `W + R > 5` với `Overlap >= 1`.",
          },
        },
        explanation:
          "Bất đẳng thức chặt `W + R > N` là bắt buộc; khi `W + R = N`, phần bù của `W` có kích thước `N - W = R`, cho phép tồn tại tập đọc và tập ghi hoàn toàn rời nhau.",
      },
      "quorum-q2": {
        conceptTag: "fault-tolerance",
        question:
          "Một đội ngũ cấu hình `N = 3, W = 3, R = 1` để đọc siêu nhanh (`R = 1`) mà vẫn giữ `W + R > N`. Điều này tạo ra rủi ro vận hành lớn nào?",
        options: {
          a: {
            text: "Nếu chỉ cần một replica duy nhất khởi động lại hoặc sập (`Healthy = 2/3`), toàn bộ lệnh ghi lập tức thất bại (`BLOCKED`) vì `W = 3` đòi hỏi mọi replica đều phải xác nhận.",
          },
          b: {
            text: "Lượt đọc trả về dữ liệu cũ khi cả 3 node đều khỏe mạnh.",
            whyWrong:
              "Vì `W = 3` cập nhật đồng bộ cả 3 node, `R = 1` luôn thấy dữ liệu tươi khi cả 3 node còn sống.",
          },
          c: {
            text: "Nó đòi hỏi phải có 5 trung tâm dữ liệu vật lý.",
            whyWrong: "`N = 3` chỉ dùng 3 replica.",
          },
          d: {
            text: "Guaranteed Overlap tụt về bằng không.",
            whyWrong:
              "Phần giao `3 + 1 - 3 = 1` node vẫn giữ vững bất cứ khi nào lệnh ghi thành công.",
          },
        },
        explanation:
          "Đặt `W = N` triệt tiêu hoàn toàn khả năng chịu lỗi ghi (`N - W = 0`), khiến ngay cả việc khởi động lại luân phiên định kỳ cũng làm gãy luồng ghi.",
      },
      "quorum-q3": {
        conceptTag: "sloppy-quorum",
        question:
          "Ngay cả khi đã cấu hình `W + R > N` (ví dụ `N=3, W=2, R=2`), tính năng nào của Dynamo có thể tạm thời phá vỡ phần giao chặt trong lúc phân tách mạng?",
        options: {
          a: {
            text: "Sloppy quorums / hinted handoff, nơi các lệnh ghi tạm thời thành công trên các node thế chỗ nằm ngoài `N` replica gốc của key.",
          },
          b: {
            text: "Dùng các giá trị lẻ cho `N` như 3 hoặc 5.",
            whyWrong:
              "Giá trị `N` lẻ là chuẩn mực thực hành tốt cho quorum đa số.",
          },
          c: {
            text: "Bật khóa chính B-Tree trên từng replica.",
            whyWrong:
              "Các index lưu trữ cục bộ không phá vỡ phần giao quorum.",
          },
          d: {
            text: "So sánh timestamp phiên bản qua `R` phản hồi đọc.",
            whyWrong:
              "So sánh phiên bản qua `R` phản hồi là điều *bắt buộc* để đọc quorum trả về phiên bản mới nhất.",
          },
        },
        explanation:
          "Một sloppy quorum ưu tiên tính sẵn sàng ghi bằng cách tạm nhận ghi trên các node không phải node gốc, khiến một lượt đọc chặt trên `N` node gốc sau đó có thể chưa thấy lệnh ghi ký gửi cho tới khi bàn giao (handoff) hoàn tất.",
      },
      "quorum-q4": {
        conceptTag: "read-repair",
        question:
          "Với `N=3, W=2, R=2`, một lượt đọc hỏi `node-0` (trả về `v2`) và `node-2` (trả về `v1`). Quorum coordinator nên làm gì?",
        options: {
          a: {
            text: "Trả về phiên bản cao hơn `v2` cho client và gửi bất đồng bộ `v2` sang `node-2` thông qua read repair.",
          },
          b: {
            text: "Trả về `v1` cho client vì `node-2` phản hồi nhanh hơn.",
            whyWrong:
              "Trả về phiên bản thấp hơn làm lãng phí phần giao quorum và phục vụ dữ liệu cũ.",
          },
          c: {
            text: "Hủy lượt đọc với lỗi HTTP 500 vì hai replica khác nhau.",
            whyWrong:
              "Các replica thường xuyên khác nhau tạm thời khi `W < N`; việc so sánh phiên bản giải quyết gọn gàng lượt đọc đó.",
          },
          d: {
            text: "Ghi đè `node-0` lùi xuống `v1`.",
            whyWrong:
              "Cuộn ngược các lệnh ghi mới hơn về giá trị cũ gây ra mất dữ liệu âm thầm.",
          },
        },
        explanation:
          "Read repair chữa lành các replica lạc hậu một cách tranh thủ ngay trên đường đọc mà không làm nghẽn tiến trình của client.",
      },
      "quorum-q5": {
        conceptTag: "five-node-quorum",
        question:
          "Bạn muốn một kho KV phân tán chịu được tối đa **2 node sập đồng thời** cho cả đọc lẫn ghi trong khi vẫn giữ `W + R > N`. Cấu hình nào đáp ứng được?",
        options: {
          a: {
            text: "`N = 5, W = 3, R = 3` (chịu được `5 - 3 = 2` node chết cho cả đọc và ghi, với `3 + 3 = 6 > 5`).",
          },
          b: {
            text: "`N = 3, W = 2, R = 2` (chịu được 2 node chết).",
            whyWrong:
              "`N=3, W=2, R=2` chỉ chịu được `3 - 2 = 1` node chết.",
          },
          c: {
            text: "`N = 5, W = 4, R = 2` (chịu được 2 node chết cho lệnh ghi).",
            whyWrong:
              "`W = 4` chỉ chịu được `5 - 4 = 1` node chết cho lệnh ghi.",
          },
          d: {
            text: "`N = 5, W = 2, R = 2` (đảm bảo phần giao chặt).",
            whyWrong: "`2 + 2 = 4 <= 5`, vi phạm `W + R > N`.",
          },
        },
        explanation:
          "Để chịu được `f` lỗi trên cả đọc lẫn ghi mà vẫn giữ phần giao đa số, cần `N = 2f + 1` và `W = R = f + 1` (với `f = 2`, ta có `N = 5, W = 3, R = 3`).",
      },
    },
    realWorldUseCases: [
      {
        system: "Apache Cassandra (`LOCAL_QUORUM`)",
        scenario:
          "Chạy `N=3` replica trên mỗi trung tâm dữ liệu với `W = R = 2` (`LOCAL_QUORUM`) để đọc ghi nhất quán mà không mất WAN RTT xuyên vùng.",
        whyItFits:
          "Chịu được 1 node sập hoặc nâng cấp luân phiên trên mỗi rack/AZ trong khi vẫn đảm bảo giao nhau replica đọc/ghi bên trong vùng.",
      },
      {
        system: "Amazon Dynamo / Riak Tunable Quorums",
        scenario:
          "Cho phép các workload chỉnh `(N, W, R)` theo từng bucket—dùng `(3, 2, 2)` để giao nhau cân bằng hoặc `(3, 1, 1)` cho bộ đếm không trọng yếu cần độ trễ cực thấp.",
        whyItFits:
          "Bày ra tường minh tam giác giữa phần giao quorum, khả năng chịu lỗi node và độ trễ đuôi.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ nút cổ chai ghi một leader trong khi đảm bảo nhìn thấy phiên bản mới nhất bất cứ khi nào `W + R > N` và các phiên bản có thứ tự.",
        "Cho phép tinh chỉnh chi tiết giữa độ chịu lỗi ghi (`N - W`), độ chịu lỗi đọc (`N - R`) và độ trễ thao tác.",
      ],
      cons: [
        "Các lệnh ghi đồng thời khi không có leader vẫn có thể đua tranh và tạo ra các phiên bản anh em xung đột đòi hỏi LWW hoặc CRDTs/vector clock.",
        "Tăng `W` hoặc `R` làm tăng độ trễ đuôi (phải chờ node chậm thứ `W` hoặc thứ `R`) và làm giảm khả năng chịu lỗi node.",
      ],
      useWhen:
        "Vận hành các kho key-value leaderless hoặc đa trung tâm dữ liệu nơi workload hưởng lợi từ khả năng tinh chỉnh phần giao `(N, W, R)` và độ chịu lỗi.",
      avoidWhen:
        "Cho rằng chỉ riêng `W + R > N` đã đảm bảo các ACID transaction đa key linearizable (quorum vận hành trên từng key và cần điều phối bổ sung cho các trường hợp biên).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Bộ đánh giá giao nhau quorum mang tính giáo dục (`QuorumSystemModel`)—không phải network engine Cassandra/Dynamo thực thụ—minh họa phần giao tập con xấu nhất một cách tất định.",
        "Giả định quorum trên replica gốc nghiêm ngặt (không dùng sloppy quorum/hinted handoff) và thứ tự phiên bản tăng đơn điệu từ một người ghi.",
      ],
      limitations: [
        "Không mô phỏng các lệnh ghi xung đột đồng thời, bất thường LWW do lệch đồng hồ, anh em vector clock hay anti-entropy bằng Merkle-tree chạy nền.",
        "Mô hình hóa độ trễ các node khỏe mạnh giống hệt nhau thay vì độ trễ đuôi không đồng nhất xuyên AZ.",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ mang tính giáo dục; trong các database leaderless thực tế, linearizability đòi hỏi các giao thức mạnh hơn (như Paxos LWT / Raft) vượt ra ngoài công thức tĩnh `W + R > N`.",
    },
    references: {
      "ref-dynamo-sosp": {
        title: "Dynamo: Amazon's Highly Available Key-value Store",
        note: "Bài báo nền tảng phổ biến mô hình quorum `(N, W, R)`, sloppy quorum, hinted handoff và vector clock.",
      },
      "ref-ddia-ch5-quorums": {
        title:
          "Designing Data-Intensive Applications — Chương 5: Quorums for Reading and Writing",
        note: "Giải thích phần giao `W + R > N` và những trường hợp biên tinh tế nơi linearizability nghiêm ngặt vẫn bị phá vỡ.",
      },
    },
  },

  // =========================================================================
  // 48. Distributed Transactions & Two-Phase Commit (2PC)
  // =========================================================================
  "t6-48-distributed-transactions-and-two-phase-commit": {
    title: "Distributed Transactions & Two-Phase Commit",
    subtitle:
      "Commit nguyên tử xuyên shard qua bỏ phiếu Prepare/Commit—và rủi ro treo khóa (blocking) khi 2PC coordinator sập",
    summary:
      "Đi từng bước qua máy trạng thái Two-Phase Commit (2PC) giữa một coordinator và ba database đã shard (`orders-db`, `inventory-db`, `ledger-db`) để hiểu cách một phiếu `NO` hủy bỏ an toàn và vì sao việc coordinator sập sau `PREPARED` khiến khóa dòng trên các participant bị kẹt vô thời hạn.",
    learningObjectives: [
      "Truy vết Phase 1 (bỏ phiếu Prepare + giữ khóa + ghi lời hứa WAL bền vững) và Phase 2 (quyết định Commit hoặc Abort) qua nhiều shard participant.",
      "Giải thích vì sao chỉ cần một phiếu `NO` duy nhất ở Phase 1 sẽ hủy bỏ an toàn toàn bộ distributed transaction trước khi bất kỳ tác dụng phụ nào được commit.",
      "Chứng minh vì sao 2PC là một **giao thức gây nghẽn (blocking protocol)**: nếu coordinator sập sau khi các participant vào `PREPARED` (đã bỏ phiếu `YES`), các participant không thể tự ý commit hay abort và phải giữ khóa dòng vô thời hạn.",
    ],
    theorySections: {
      "tpc-protocol-phases": {
        heading:
          "Cách Two-Phase Commit (2PC) đạt được tính nguyên tử xuyên shard",
        summary:
          "Một coordinator tách phép commit nguyên tử thành vòng bỏ phiếu Prepare và vòng quyết định Commit/Abort để mọi shard quyết định giống hệt nhau.",
        body: "Khi một transaction nguyên tử trải qua các shard độc lập—như `orders-db`, `inventory-db` và `ledger-db`—một shard đơn lẻ không thể tự ý commit mà không gặp rủi ro cập nhật dang dở. **Two-Phase Commit (2PC)** đưa vào một **Coordinator** chạy qua hai pha: ở **Phase 1 (`PREPARING`)**, coordinator hỏi từng participant xem nó có thể đảm bảo độ bền commit hay không. Mỗi participant chiếm giữ khóa dòng cục bộ, ghi các bản ghi undo/redo vào WAL cục bộ của mình rồi trả lời `YES` (bước vào **`PREPARED`**) hoặc `NO`. Một khi participant đã bỏ phiếu `YES`, nó *từ bỏ quyền tự ý hủy bỏ (abort)*. Sang **Phase 2**, nếu mọi participant đều bỏ phiếu `YES`, coordinator ghi `COMMIT` vào log bền vững của chính nó và gửi lệnh `Commit` tới tất cả participant (chúng áp dụng thay đổi và nhả khóa); nếu *bất kỳ* participant nào bỏ phiếu `NO` (hoặc timeout), coordinator gửi lệnh `Abort` để tất cả participant rollback và nhả khóa.",
        keyPoints: [
          "Phase 1 (`Prepare`): các participant chiếm khóa, flush WAL (`PREPARED`) và hứa rằng chúng *chắc chắn có thể* commit nếu được lệnh.",
          "Phase 2 (`Commit / Abort`): đồng thuận 100% `YES` dẫn tới `COMMITTED`; bất kỳ một phiếu `NO` nào đều dẫn tới `ABORTED` trên mọi shard.",
          "Chi phí độ trễ: 2PC đòi hỏi nhiều lượt khứ hồi mạng tuần tự cộng với các lượt flush WAL đồng bộ trên cả coordinator lẫn mọi participant.",
        ],
      },
      "tpc-blocking-hazard": {
        heading: "Vì sao 2PC là giao thức Blocking khi Coordinator sập",
        summary:
          "Nếu coordinator sập sau khi các participant đã bỏ phiếu `YES` (`PREPARED`), các participant giữ chặt khóa dòng trong trạng thái lửng lơ cho tới khi coordinator hồi phục hoặc có người can thiệp.",
        body: "Điểm yếu vận hành chí mạng của 2PC cổ điển là **blocking (`BLOCKED_COORDINATOR_CRASH`)**. Hãy xét điều gì xảy ra sau khi `orders-db`, `inventory-db` và `ledger-db` đều đã bỏ phiếu `YES` và vào `PREPARED`: coordinator có thể đã ghi `COMMIT` và kịp báo một shard commit trước khi sập—hoặc có thể đã quyết định `ABORT` trước khi sập. Một participant bị cô lập ở trạng thái `PREPARED` **không thể tự đoán an toàn**: tự ý commit có thể mâu thuẫn với quyết định `ABORT` ở nơi khác, còn tự ý abort lại vi phạm lời hứa `YES` nếu một shard khác đã commit mất rồi. Hệ quả là cả ba participant đều bị **kẹt giữ chặt khóa dòng (`Row Lock HELD`)**, làm nghẽn mọi transaction đồng thời khác chạm tới các dòng đó cho tới khi coordinator hồi phục từ log bền vững của nó. Rủi ro blocking này, cùng độ trễ nhiều RTT, giải thích vì sao các hệ thống microservice quy mô lớn thường chuộng **Sagas** bất đồng bộ hoặc nhân bản chính coordinator qua Paxos/Raft (như trong Spanner).",
        keyPoints: [
          "Các participant đang ở `PREPARED` không thể nhả khóa dòng hay tự ý quyết định `COMMIT`/`ABORT` khi coordinator biến mất.",
          "Khóa dòng bị giữ chặt trong `BLOCKED_COORDINATOR_CRASH` gây tranh chấp dây chuyền qua các truy vấn không liên quan nhưng chạm cùng các dòng đó.",
          "Các SQL engine phân tán hiện đại (như Spanner, CockroachDB) nhân bản transaction coordinator bên trong một quorum Raft/Paxos để sự cố sập một máy không làm nghẽn Phase 2.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Bắt đầu bỏ phiếu Prepare",
        "Vào trạng thái khóa PREPARED",
        "Kích hoạt nghẽn do sập Coordinator",
      ],
      challengeTargetSummary:
        "Đạt trạng thái PREPARED và bấm Crash Coordinator After Prepare để quan sát trạng thái blocking của 2PC",
    },
    guidedSteps: {
      "tpc-step-1": {
        title: "Chạy một lượt Commit thông suốt và một lượt Abort ở Phase 1",
        instruction:
          "Bấm `Start Tx`, thử `Vote NO (Inventory)` -> `Advance Phase` để quan sát rollback `ABORTED` sạch sẽ; sau đó bấm `Start Tx` -> `Vote YES (All)` -> `Advance Phase` hai lần để đạt `COMMITTED`.",
        recommendedAction:
          "Theo dõi cách các khóa dòng được giữ trong lúc `PREPARING`/`PREPARED` và được nhả ra gọn gàng ngay khi `COMMITTED` hoặc `ABORTED` hoàn tất.",
        observationPrompt:
          "Chú ý rằng chỉ một phiếu `NO` từ `inventory-db` đã hủy sạch cả 3 database trước khi có bất kỳ commit nào xảy ra, trong khi đồng thuận `YES` thực hiện commit nguyên tử.",
      },
      "tpc-step-2": {
        title: "Tiến vào PREPARED cùng các khóa dòng đang bị giữ",
        instruction:
          "Bấm `Start Tx`, bấm `Vote YES (All)`, và bấm `Advance Phase` một lần để tiến vào trạng thái `PREPARED`.",
        recommendedAction:
          "Kiểm tra `Held Locks: 3 / 3` và các chỉ báo `Row Lock HELD` trên `orders-db`, `inventory-db` và `ledger-db`.",
        observationPrompt:
          "Quan sát thấy cả ba participant đã hứa đảm bảo độ bền (`Vote: YES`) và đang tích cực giữ khóa dòng độc quyền trong khi chờ quyết định Phase 2 của Coordinator.",
      },
      "tpc-step-3": {
        title: "Kích hoạt trạng thái Blocking do sập Coordinator",
        instruction:
          "Khi đang ở `PREPARED` (hoặc ngay sau `Vote YES (All)`), bấm `Crash Coordinator After Prepare`.",
        recommendedAction:
          "Bấm `Crash Coordinator After Prepare` rồi kiểm tra Coordinator (`CRASHED`, `Blocked: YES (Stuck)`) và cả 3 participant.",
        observationPrompt:
          "Chú ý trạng thái `BLOCKED_COORDINATOR_CRASH`: cả 3 shard bị kẹt giữ `Row Lock HELD` vô thời hạn vì không shard nào có thể tự commit hay abort an toàn khi thiếu coordinator.",
      },
    },
    experiments: {
      "tpc-exp-single-no-abort": {
        title: "Yêu cầu đồng thuận tuyệt đối: Quyền phủ quyết từ một Participant",
        hypothesis:
          "Ngay cả khi `orders-db` và `ledger-db` đều bỏ phiếu `YES`, chỉ một phiếu `NO` từ `inventory-db` cũng sẽ chuyển toàn bộ transaction sang `ABORTED` và nhả sạch mọi khóa.",
        controlsToAdjust: [
          "Bấm Start Tx -> Vote NO (Inventory) -> Advance Phase",
        ],
        expectedObservation:
          "Pha chuyển sang `ABORTED`, `Held Locks` tụt về `0 / 3` và mọi participant đều hiển thị `Lock Released`.",
        takeaway:
          "2PC đảm bảo kết cục nguyên tử được ăn cả ngã về không: một lỗi duy nhất phủ quyết toàn bộ transaction trước khi Phase 2 commit.",
      },
      "tpc-exp-blocking-window": {
        title: "Kiểm tra cửa sổ bất định trong trạng thái PREPARED",
        hypothesis:
          "Đánh sập coordinator khi các participant đang ở `PREPARED` sẽ nhốt chặt `3 / 3` khóa vô thời hạn (`Blocked: YES (Stuck)`), còn reset sẽ khôi phục trạng thái bình thường.",
        controlsToAdjust: [
          "Bấm Start Tx -> Vote YES (All) -> Advance Phase (tới PREPARED)",
          "Bấm Crash Coordinator After Prepare -> kiểm tra các nhãn khóa -> bấm Reset",
        ],
        expectedObservation:
          "Mọi participant vẫn giữ sáng nhãn `Row Lock HELD` và nút `Advance Phase` bị vô hiệu hóa vì giao thức không thể tiến bước an toàn.",
        takeaway:
          "Coordinator là điểm lỗi đơn (SPOF) khiến 2PC cổ điển trở nên mong manh trước mạng chập chờn hoặc sự cố sập tiến trình; hãy nhân bản coordinator qua đồng thuận hoặc dùng Saga khi không thể chấp nhận blocking.",
      },
    },
    challenge: {
      title: "Quan sát trạng thái Blocking khi 2PC Coordinator sập",
      prompt:
        "Bắt đầu một transaction, cho tất cả participant bỏ phiếu `YES` để vào `PREPARED`, rồi kích hoạt `Crash Coordinator After Prepare` để quan sát `BLOCKED_COORDINATOR_CRASH`.",
      hints: [
        "Bấm `Start Tx`, sau đó bấm `Vote YES (All)`.",
        "Chuyển bước một lần tới `PREPARED` hoặc bấm ngay nút đỏ `Crash Coordinator After Prepare`.",
      ],
      successMessage:
        "Đã quan sát được rủi ro blocking của 2PC! Các participant giữ khóa trong trạng thái lửng lơ bất cứ khi nào một 2PC coordinator cổ điển sập sau bước Prepare.",
    },
    nodeExplanations: {
      "tpc-coordinator": {
        label: "2PC Transaction Coordinator",
        role: "Điều phối việc thu thập phiếu ở Phase 1 (`Prepare`) và ghi lại quyết định bền vững ở Phase 2 (`Commit` / `Abort`).",
        healthyBehavior:
          "Thu thập đủ 100% phiếu `YES` (hoặc hủy bỏ khi có bất kỳ phiếu `NO` nào), thông báo cho mọi participant và dọn khóa nhanh chóng.",
        failureMode:
          "Nếu bị sập trong lúc các participant đang ở `PREPARED`, bỏ mặc toàn bộ shard rơi vào `BLOCKED_COORDINATOR_CRASH` cho tới khi coordinator hồi phục.",
        tuningTip:
          "Tránh dùng coordinator trên một node đơn lẻ trong production: hãy nhân bản trạng thái coordinator qua Raft/Paxos (như Spanner) hoặc thay thế 2PC xuyên dịch vụ bằng Sagas + Transactional Outbox.",
      },
      "tpc-participants": {
        label: "Shard Participants (`orders-db`, `inventory-db`, `ledger-db`)",
        role: "Thực thi phần việc transaction cục bộ, chiếm giữ khóa dòng, ghi bản ghi `PREPARED` vào WAL cục bộ và tuân theo quyết định cuối cùng của coordinator.",
        healthyBehavior:
          "Giữ khóa dòng ngắn ngủi qua quá trình `PREPARING` -> `PREPARED` -> `COMMITTED`/`ABORTED` và nhả khóa kịp thời.",
        failureMode:
          "Giữ khóa dòng độc quyền vô thời hạn (`Row Lock HELD`) trong trạng thái `BLOCKED_COORDINATOR_CRASH`, làm tắc nghẽn các truy vấn không liên quan chạm vào các dòng đó.",
        tuningTip:
          "Giữ các distributed transaction thật nhỏ và nhanh, hoặc phân mảnh dữ liệu sao cho đa số transaction nằm gọn cục bộ trong một shard mà không cần dùng tới 2PC.",
      },
    },
    quiz: {
      "tpc-q1": {
        conceptTag: "blocking-protocol",
        question:
          "Vì sao Two-Phase Commit (2PC) cổ điển bị xếp loại là một giao thức **gây nghẽn (blocking)**?",
        options: {
          a: {
            text: "Một khi các participant đã bỏ phiếu `YES` (`PREPARED`), chúng không thể tự ý commit hay abort nếu coordinator sập, khiến khóa dòng của chúng bị giữ vô thời hạn cho tới khi coordinator hồi phục.",
          },
          b: {
            text: "Vì các participant tự động xóa sạch bảng của mình nếu bất kỳ lượt bỏ phiếu nào mất quá 10 ms.",
            whyWrong:
              "Các participant giữ khóa và bảo toàn trạng thái WAL chứ không xóa bảng.",
          },
          c: {
            text: "Vì 2PC cấm không cho quá hai shard cùng tham gia một cụm.",
            whyWrong:
              "'Two-Phase' ám chỉ hai pha Prepare và Commit, không phải giới hạn hai shard.",
          },
          d: {
            text: "Vì một phiếu `NO` ở Phase 1 sẽ đóng băng cả cụm mãi mãi.",
            whyWrong:
              "Một phiếu `NO` cho phép coordinator và các participant hủy bỏ và nhả khóa gọn gàng.",
          },
        },
        explanation:
          "Một participant ở trạng thái `PREPARED` không biết coordinator đã ghi `COMMIT` hay `ABORT` trước khi sập (hoặc đã kịp báo cho một shard khác commit hay chưa), nên đoán bừa sẽ có nguy cơ phá vỡ tính nguyên tử.",
      },
      "tpc-q2": {
        conceptTag: "yes-promise",
        question:
          "Một participant (ví dụ `orders-db`) đưa ra lời hứa gì khi nó bỏ phiếu `YES` ở Phase 1 của 2PC?",
        options: {
          a: {
            text: "Nó đảm bảo đã flush trạng thái prepared xuống WAL bền vững và chắc chắn có thể commit sau đó nếu được lệnh `COMMIT`—đồng thời từ bỏ quyền tự ý abort.",
          },
          b: {
            text: "Nó nhả toàn bộ khóa dòng ngay lập tức trước khi Phase 2 bắt đầu.",
            whyWrong:
              "Nhả khóa trước Phase 2 sẽ để các transaction đồng thời khác ghi đè hoặc đọc dữ liệu chưa commit, vi phạm tính cô lập (isolation).",
          },
          c: {
            text: "Nó commit ngay lập tức mà không cần chờ các shard khác.",
            whyWrong:
              "Commit ngay ở Phase 1 sẽ phá vỡ tính nguyên tử nếu `inventory-db` bỏ phiếu `NO`.",
          },
          d: {
            text: "Nó bỏ qua WAL đĩa cục bộ để tiết kiệm thời gian.",
            whyWrong:
              "Participant *bắt buộc* phải flush bản ghi `PREPARED` xuống WAL bền vững trước khi bỏ phiếu `YES` để sống sót qua lần tự khởi động lại của chính nó.",
          },
        },
        explanation:
          "Bỏ phiếu `YES` là một lời hứa bền vững mang tính ràng buộc: ngay cả khi participant khởi động lại ngay sau đó, nó vẫn phải khôi phục lại các khóa `PREPARED` và chờ quyết định của coordinator.",
      },
      "tpc-q3": {
        conceptTag: "phase1-abort",
        question:
          "Trong quá trình `PREPARING`, `orders-db` và `ledger-db` bỏ phiếu `YES`, còn `inventory-db` bỏ phiếu `NO` (hết hàng). Điều gì xảy ra tiếp theo?",
        options: {
          a: {
            text: "Coordinator chuyển transaction sang `ABORTED` và ra lệnh cho cả ba participant rollback rồi nhả khóa.",
          },
          b: {
            text: "`orders-db` và `ledger-db` vẫn commit bình thường, còn `inventory-db` thì abort.",
            whyWrong:
              "Commit một phần sẽ vi phạm tính nguyên tử—tạo đơn hàng và trừ tiền sổ cái mà không giữ được hàng tồn kho.",
          },
          c: {
            text: "Hệ thống lập tức rơi vào trạng thái `BLOCKED_COORDINATOR_CRASH`.",
            whyWrong:
              "Một phiếu `NO` là quyền phủ quyết bình thường ở Phase 1, không phải sự cố sập coordinator.",
          },
          d: {
            text: "Coordinator thăng cấp `inventory-db` lên làm coordinator.",
            whyWrong:
              "Phiếu `NO` từ participant kích hoạt hủy bỏ (abort), không kích hoạt bầu chọn coordinator.",
          },
        },
        explanation:
          "Tính nguyên tử được ăn cả ngã về không đòi hỏi đồng thuận 100% `YES` ở Phase 1; chỉ một phiếu `NO` sẽ hủy an toàn mọi participant.",
      },
      "tpc-q4": {
        conceptTag: "2pc-vs-consensus-vs-saga",
        question:
          "Các hệ thống như Google Spanner hay CockroachDB tránh tình trạng nghẽn khi một coordinator duy nhất sập trong 2PC cổ điển bằng cách nào, và các microservice tách rời thường dùng giải pháp thay thế nào?",
        options: {
          a: {
            text: "Spanner/CockroachDB nhân bản bản ghi transaction coordinator qua một quorum Raft/Paxos để không có sự cố sập một node nào làm nghẽn Phase 2; các microservice tách rời thường dùng **Sagas** bất đồng bộ với các hành động bù trừ.",
          },
          b: {
            text: "Spanner tắt việc flush WAL; microservice dùng cookie trình duyệt làm coordinator.",
            whyWrong:
              "Spanner phụ thuộc rất nặng vào các bản ghi Paxos WAL bền vững, và cookie trình duyệt không thể điều phối các backend transaction.",
          },
          c: {
            text: "Cả hai hướng tiếp cận đều xóa các khóa `PREPARED` sau 1 ms bất kể kết quả transaction.",
            whyWrong:
              "Xóa tùy tiện các khóa `PREPARED` sẽ gây ra commit dang dở kiểu split-brain.",
          },
          d: {
            text: "Cả hai hướng tiếp cận đều bắt buộc đặt mọi shard trên một nhân CPU duy nhất.",
            whyWrong:
              "Distributed SQL và microservices chạy qua nhiều node độc lập.",
          },
        },
        explanation:
          "Xếp tầng 2PC lên trên các nhóm nhân bản đồng thuận loại bỏ SPOF một coordinator (với cái giá là consensus RTT), còn Sagas tránh hoàn toàn việc khóa xuyên dịch vụ thông qua các transaction bù trừ sau cùng.",
      },
      "tpc-q5": {
        conceptTag: "2pc-latency-availability",
        question:
          "Vì sao nhiều kiến trúc thông lượng cao tránh chạy 2PC xuyên qua các database microservice độc lập trên mọi request của người dùng?",
        options: {
          a: {
            text: "2PC giữ các khóa độc quyền qua nhiều chặng RTT mạng và các lượt flush WAL đồng bộ, nhân bội độ trễ đuôi và thất bại bất cứ khi nào có một participant duy nhất không liên lạc được ở Phase 1.",
          },
          b: {
            text: "2PC chỉ hỗ trợ đọc dữ liệu, không bao giờ hỗ trợ ghi dữ liệu.",
            whyWrong:
              "2PC sinh ra đặc biệt dành cho các lệnh *ghi* phân tán có tính nguyên tử.",
          },
          c: {
            text: "2PC bắt buộc mọi shard phải dùng tên bảng giống hệt nhau.",
            whyWrong:
              "Các participant chỉ cần giao tiếp được giao thức transaction XA/2PC.",
          },
          d: {
            text: "2PC ngăn không cho các ACID transaction cục bộ trên một shard hoạt động.",
            whyWrong:
              "Các ACID transaction cục bộ trên một shard vẫn hoạt động bình thường.",
          },
        },
        explanation:
          "Tính sẵn sàng ở Phase 1 đòi hỏi *tất cả* participant phải liên lạc được (`P_all = P_1 * P_2 * ... * P_k`), trong khi các khóa bị giữ làm suy giảm mức độ đồng thời dưới độ trễ mạng.",
      },
    },
    realWorldUseCases: [
      {
        system: "Google Spanner / CockroachDB (2PC trên nền Paxos/Raft)",
        scenario:
          "Thực thi các SQL transaction xuyên shard nguyên tử qua các dải đã phân mảnh bằng cách xếp tầng 2PC lên trên các nhóm participant và coordinator được nhân bản bằng Paxos/Raft.",
        whyItFits:
          "Nhân bản coordinator bên trong một nhóm đồng thuận loại bỏ hoàn toàn trạng thái nghẽn khi coordinator đơn lẻ sập của 2PC cổ điển trong khi vẫn giữ chặt ACID xuyên shard.",
      },
      {
        system: "XA Distributed Transactions trong Ngân hàng truyền thống / Enterprise Middleware",
        scenario:
          "Điều phối các commit nguyên tử qua các database quan hệ riêng rẽ hoặc hàng đợi JMS thông qua đặc tả two-phase commit X/Open XA.",
        whyItFits:
          "Cung cấp tính nguyên tử mạnh xuyên tài nguyên cho các quy trình nghiệp vụ ít đồng thời nơi thỉnh thoảng có thể chấp nhận can thiệp heuristic thủ công.",
      },
    ],
    tradeOffs: {
      pros: [
        "Đảm bảo commit nguyên tử nghiêm ngặt được ăn cả ngã về không qua nhiều database hoặc shard độc lập.",
        "Hủy bỏ sạch sẽ tất cả participant nếu bất kỳ shard nào kiểm tra thất bại hoặc bỏ phiếu `NO` trong Phase 1.",
      ],
      cons: [
        "2PC cổ điển dùng một node đơn lẻ là giao thức gây nghẽn (blocking): coordinator sập sau `PREPARED` sẽ nhốt chặt các khóa dòng của participant vô thời hạn.",
        "Đòi hỏi 100% participant phải sẵn sàng ở Phase 1 và cộng thêm độ trễ nhiều RTT + nhiều lượt `fsync` trong lúc đang giữ khóa.",
      ],
      useWhen:
        "Tính nguyên tử ACID nghiêm ngặt xuyên shard là yêu cầu bất khả xâm phạm và coordinator đã được nhân bản bằng đồng thuận (NewSQL) hoặc thời gian giữ khóa được giới hạn cực chặt.",
      avoidWhen:
        "Điều phối qua các microservice ghép lỏng lẻo hoặc các HTTP API bên ngoài—hãy ưu tiên Transactional Outbox + quy trình bù trừ Saga để thay thế.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Máy trạng thái 2PC mang tính giáo dục (`TwoPhaseCommitModel`)—không phải engine transaction XA/Raft thực thụ—mô hình hóa các pha tất định (`IDLE`, `PREPARING`, `PREPARED`, `COMMITTED`, `ABORTED`, `BLOCKED_COORDINATOR_CRASH`).",
        "Mô hình hóa một coordinator đơn lẻ chưa nhân bản để người học quan sát trực tiếp rủi ro blocking kinh điển.",
      ],
      limitations: [
        "Không mô phỏng sự cố sập từ phía participant, ghi đè commit/abort thủ công (heuristic) hay các coordinator nhân bản qua Paxos/Raft (tức mô hình lai 2PC + đồng thuận).",
        "Mô hình hóa khóa dòng dạng boolean trên từng shard thay vì các bản ghi ý định MVCC chi tiết.",
      ],
      disclaimer:
        "Chỉ là mô phỏng xấp xỉ mang tính giáo dục, không phải distributed transaction engine thực thụ; hãy đánh giá giữa 2PC có đồng thuận hậu thuẫn của NewSQL với các mẫu Saga cho các luồng đa shard trong production.",
    },
    references: {
      "ref-gray-notes-db-os": {
        title: "Notes on Data Base Operating Systems (Two-Phase Commit)",
        note: "Định thức kinh điển về Two-Phase Commit, ghi log bền vững và tình trạng nghẽn khi coordinator gặp sự cố.",
      },
      "ref-ddia-ch9-2pc": {
        title:
          "Designing Data-Intensive Applications — Chương 9: Atomic Commit and Two-Phase Commit (2PC)",
        note: "Hướng dẫn chi tiết các pha Prepare/Commit của 2PC, tình trạng nghẽn khi coordinator sập và 2PC được hậu thuẫn bởi đồng thuận.",
      },
    },
  },
};
