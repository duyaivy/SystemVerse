import type { LessonViOverlay } from "./types";

export const TRACK_04_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 25. Relational vs NoSQL Databases
  // =========================================================================
  "t4-25-relational-vs-nosql-databases": {
    title: "Cơ sở dữ liệu Quan hệ (Relational) vs NoSQL",
    subtitle:
      "Tính toàn vẹn quan hệ chuẩn hóa vs. aggregate dạng document theo partition key",
    summary:
      "So sánh schema quan hệ chuẩn hóa với NoSQL document và key-value phi chuẩn hóa qua năng lực join, bất biến ACID, tiến hóa schema và ranh giới sharding ngang.",
    learningObjectives: [
      "Đối chiếu mô hình hóa quan hệ đa bảng chuẩn hóa với document aggregate tự chứa phục vụ truy cập partition-key thông lượng cao.",
      "Giải thích vì sao foreign-key join làm phức tạp việc sharding ngang, trong khi aggregate theo partition key mở rộng độc lập trên các shard.",
      "Lựa chọn mô hình lưu trữ phù hợp bằng cách phân tích dạng read/write, yêu cầu nhất quán và mẫu truy vấn liên thực thể.",
    ],
    theorySections: {
      "rel-nosql-normalization-vs-aggregates": {
        heading: "Bảng chuẩn hóa vs. Aggregate tự chứa",
        summary:
          "Cơ sở dữ liệu quan hệ loại bỏ dư thừa qua chuẩn hóa và join, trong khi NoSQL document/KV gom dữ liệu liên quan để đọc một hop trên một shard.",
        body: "Các engine quan hệ (như PostgreSQL và MySQL) triển khai mô hình quan hệ của Codd: các thực thể được tách thành những bảng chuẩn hóa (`orders`, `line_items`, `accounts`) liên kết bằng foreign key và được ràng buộc chặt qua DDL (`NOT NULL`, `UNIQUE`, `CHECK`, `FOREIGN KEY`). Khi cập nhật địa chỉ khách hàng hoặc giá sản phẩm, thao tác chỉ diễn ra tại đúng một hàng, loại bỏ bất thường cập nhật (update anomaly), và bộ lập kế hoạch SQL (SQL planner) giải quyết linh hoạt các phép join tùy ý giữa nhiều bảng. Ngược lại, các hệ thống NoSQL dạng Document và Key-Value (như DynamoDB hoặc MongoDB có shard) tối ưu theo tính cục bộ của aggregate: toàn bộ dữ liệu cần cho một request được nhúng vào một document duy nhất gắn với partition key để thao tác đọc và ghi chạm đúng một shard chỉ trong một hop mạng.",
        keyPoints: [
          "Chuẩn hóa tối ưu tính nhất quán khi ghi và sự linh hoạt cho phép join tùy biến, đánh đổi bằng chi phí ghép join lúc đọc.",
          "Aggregate phi chuẩn hóa tối ưu các thao tác đọc/ghi đơn khóa có thể dự đoán trước, chuyển trách nhiệm join hoặc fan-out sang code ứng dụng hoặc view dựng sẵn.",
          "Schema-on-write (SQL DDL) chặn bản ghi sai cấu trúc ngay tại tầng lưu trữ; schema-on-read (NoSQL) đẩy việc kiểm tra cấu trúc vào code ứng dụng.",
        ],
      },
      "rel-nosql-sharding-and-access-patterns": {
        heading: "Mẫu truy cập, Transaction đa thực thể và Sharding ngang",
        summary:
          "ACID transaction xuyên bảng diễn ra tự nhiên trên một primary quan hệ đơn lẻ, còn cô lập theo partition key giúp NoSQL scale ghi theo chiều ngang.",
        body: "Khi ứng dụng cần trừ tiền một tài khoản, cộng tiền tài khoản khác và chèn một dòng sổ cái kiểm toán một cách nguyên tử (atomic), một engine quan hệ đơn node điều phối các bảng đó trong cùng một ACID transaction cục bộ. Tuy nhiên, một khi lưu lượng ghi vượt quá khả năng của một máy primary đơn lẻ và phải phân mảnh (partition) ra hàng chục shard, phép join phân tán xuyên shard và two-phase commit kéo theo độ trễ lớn và suy giảm tính sẵn sàng. Các cơ sở dữ liệu NoSQL theo partition key chấp nhận ràng buộc này ngay từ đầu: mỗi bản ghi mang một shard/partition key tường minh (như `device_id` hay `user_id`), định tuyến luồng telemetry tốc độ cao hoặc tra cứu hồ sơ thẳng đến đúng shard sở hữu mà không cần join phân tán.",
        keyPoints: [
          "Dùng lưu trữ quan hệ khi các bất biến trải rộng trên nhiều thực thể (sổ cái, chi tiết đơn hàng, thanh toán) và dạng truy vấn thay đổi theo thời gian.",
          "Dùng key-value hoặc document store khi lưu lượng chủ yếu là ghi nhiều theo partition key, session blob hoặc aggregate trên từng thực thể có thể dự đoán.",
          "Nhiều kiến trúc production là đa mô hình (polyglot) — kết hợp PostgreSQL cho dữ liệu giao dịch lõi với DynamoDB, Cassandra hoặc Redis cho telemetry khối lượng lớn.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "So sánh mẫu truy cập Workload",
        "Join quan hệ chuẩn hóa",
        "Sharded Document Aggregate",
      ],
      challengeTargetSummary:
        "Khớp workload High-Write Telemetry với tra cứu shard NoSQL Document/KV",
    },
    guidedSteps: {
      "rel-nosql-step-1": {
        title: "Kiểm tra Financial Orders với lưu trữ Quan hệ",
        instruction:
          "Giữ Workload Shape ở 'Financial Orders (Multi-Table Joins + ACID)' và Database Engine Choice ở 'Relational (PostgreSQL · Normalized)'.",
        recommendedAction:
          "Xem kết luận Data Layout cùng các đánh đổi về join/sharding cho dữ liệu tài chính chuẩn hóa.",
        observationPrompt:
          "Lưu ý rằng các foreign key chuẩn hóa thực thi bất biến ACID gọn gàng trên Orders, LineItems và Accounts nhờ SQL planner gốc.",
      },
      "rel-nosql-step-2": {
        title: "Quan sát độ vênh trên High-Write Telemetry",
        instruction:
          "Chuyển Workload Shape sang 'High-Write Telemetry / User Profiles (Sharded by Key)' trong khi vẫn giữ engine ở 'Relational (PostgreSQL · Normalized)'.",
        recommendedAction:
          "Chọn workload High-Write Telemetry và kiểm tra nhãn Friction / Trade-off xuất hiện.",
        observationPrompt:
          "Chú ý sự xung đột: foreign key liên bảng chặt chẽ và điều phối qua một primary đơn lẻ cản trở việc sharding ngang dễ dàng theo partition key.",
      },
      "rel-nosql-step-3": {
        title: "Khớp Telemetry với Sharded Document/KV",
        instruction:
          "Chuyển Database Engine Choice sang 'NoSQL Document/KV (Sharded Aggregate)' để khớp với workload telemetry phân mảnh theo khóa.",
        recommendedAction:
          "Nhấn 'NoSQL Document/KV (Sharded Aggregate)' và xác nhận nhãn Optimal Fit.",
        observationPrompt:
          "Quan sát cách gom các trường của từng thực thể theo partition key cho phép định tuyến shard trong 1 hop và mở rộng ghi ngang có sẵn.",
      },
    },
    experiments: {
      "rel-nosql-exp-mismatch": {
        title: "Join liên thực thể trên Document Store",
        hypothesis:
          "Ghép workload Financial Orders (Multi-Table Joins + ACID) với engine NoSQL Document/KV sẽ làm lộ rõ ma sát khi phải join thủ công và đánh đổi kiểm soát schema ở tầng ứng dụng.",
        controlsToAdjust: [
          "Workload Shape -> Financial Orders (Multi-Table Joins + ACID)",
          "Database Engine Choice -> NoSQL Document/KV (Sharded Aggregate)",
        ],
        expectedObservation:
          "Bộ so sánh gắn cờ 'Friction / Trade-off', lưu ý rằng các phép join tùy biến đòi hỏi fan-out thủ công ở tầng ứng dụng và ràng buộc schema phải chuyển vào code app.",
        takeaway:
          "NoSQL không làm biến mất mối quan hệ giữa dữ liệu — nếu các truy vấn cốt lõi phải join qua nhiều thực thể, bạn sẽ phải tự cài đặt lại phép join một cách kém hiệu quả trong bộ nhớ ứng dụng.",
      },
      "rel-nosql-exp-polyglot": {
        title: "Khớp thế mạnh Engine với mẫu truy cập",
        hypothesis:
          "Ghép Financial Orders với Relational SQL và High-Write Telemetry với NoSQL Document/KV sẽ đạt 'Optimal Fit' cho cả hai workload vì những lý do kiến trúc đối lập.",
        controlsToAdjust: [
          "Thử Orders + Relational, sau đó thử Telemetry + NoSQL Document/KV",
        ],
        expectedObservation:
          "Mỗi cặp khớp đúng ràng buộc chính của nó: SQL planner gốc + DDL chặt cho Orders so với sharding sẵn theo partition key cho Telemetry.",
        takeaway:
          "Lựa chọn cơ sở dữ liệu là bài toán về mẫu truy cập và mức độ nhất quán, không phải cuộc thi độ phổ biến.",
      },
    },
    challenge: {
      title: "Khớp phân mảnh theo khóa ghi nhiều",
      prompt:
        "Chọn workload High-Write Telemetry / User Profiles trong bộ so sánh và ghép với engine NoSQL Document/KV để tra cứu aggregate cục bộ theo shard.",
      hints: [
        "Đặt Workload Shape thành 'High-Write Telemetry / User Profiles (Sharded by Key)'.",
        "Đặt Database Engine Choice thành 'NoSQL Document/KV (Sharded Aggregate)'.",
      ],
      successMessage:
        "Xác nhận khớp tối ưu! Document aggregate theo partition key định tuyến thao tác đọc và ghi telemetry thẳng tới shard sở hữu chỉ trong một hop.",
    },
    nodeExplanations: {
      "relational-engine": {
        label: "Relational SQL Engine (PostgreSQL)",
        role: "Lưu trữ các hàng chuẩn hóa trong nhiều bảng liên kết bằng foreign key và thực thi phép join đa bảng cùng ACID transaction qua query planner dựa trên chi phí.",
        healthyBehavior:
          "Thực thi ràng buộc schema ngay lúc ghi, tránh bất thường trùng lặp dữ liệu và hỗ trợ lọc, tổng hợp SQL tùy biến phong phú.",
        failureMode:
          "Gặp trần thông lượng ghi và chi phí join xuyên shard nếu bị ép phải shard các bảng chuẩn hóa cao ra nhiều node độc lập.",
        tuningTip:
          "Giữ các thực thể giao dịch nóng ở dạng chuẩn hóa trên một primary có index tốt, và tách telemetry chỉ-ghi-thêm hoặc dữ liệu lưu trữ lâu năm sang các store phân mảnh hoặc bên ngoài.",
      },
      "nosql-shard-router": {
        label: "NoSQL Document / KV Shard",
        role: "Băm hoặc phân mảnh theo dải (range-partition) các aggregate tự chứa theo partition key để thao tác đọc/ghi đơn khóa chạm đúng một node lưu trữ sở hữu.",
        healthyBehavior:
          "Mang lại độ trễ tra cứu thấp ổn định và thông lượng ghi tăng tuyến tính khi thêm shard theo chiều ngang.",
        failureMode:
          "Gặp nghẽn hot-shard khi partition key bị lệch (ví dụ ID người nổi tiếng) hoặc quét scatter-gather tốn kém cho các truy vấn không theo khóa.",
        tuningTip:
          "Thiết kế partition key có độ phân biệt (cardinality) cao và phân bố ghi đồng đều; chỉ dựng sẵn view truy cập phụ ở nơi mẫu đọc đã biết trước.",
      },
    },
    quiz: {
      "rel-nosql-q1": {
        conceptTag: "data-modeling",
        question:
          "Vì sao lưu một order document phi chuẩn hóa trong NoSQL store giúp tăng tốc đọc từng đơn hàng nhưng lại làm phức tạp việc báo cáo tổng hợp toàn cục?",
        options: {
          a: {
            text: "Cơ sở dữ liệu NoSQL không ghi dữ liệu xuống đĩa và mất bản ghi khi khởi động lại.",
            whyWrong:
              "Các NoSQL production đều lưu xuống đĩa qua WAL/SSTables; độ bền dữ liệu không phải nguyên nhân khiến join khó hơn.",
          },
          b: {
            text: "Gom chung trường của order và line-item cho phép đọc 1-hop theo partition key, nhưng tổng hợp xuyên document đòi hỏi scatter-gather hoặc ETL ngoài.",
            whyWrong: undefined,
          },
          c: {
            text: "Cơ sở dữ liệu quan hệ không thể lưu JSON hoặc cấu trúc dữ liệu lồng nhau.",
            whyWrong:
              "Các engine quan hệ hiện đại như PostgreSQL hỗ trợ sẵn cột JSONB và đánh index trực tiếp.",
          },
          d: {
            text: "Các engine NoSQL tự động từ chối mọi truy vấn lọc theo primary key.",
            whyWrong:
              "Tra cứu theo primary/partition key chính là đường dẫn nhanh nhất trong NoSQL store.",
          },
        },
        explanation:
          "Nhúng các thực thể con liên quan vào trong một document tránh được join trên đường dẫn primary key, nhưng truy vấn quét nhiều document tùy ý lại thiếu bộ lập kế hoạch join toàn cục nên phải fan-out qua các shard hoặc chạy qua pipeline phân tích.",
      },
      "rel-nosql-q2": {
        conceptTag: "normalization",
        question:
          "Trong một schema quan hệ chuẩn hóa, foreign key và các bảng tra cứu tách biệt giúp ngăn chặn vấn đề cốt lõi nào?",
        options: {
          a: {
            text: "Bất thường cập nhật (update anomaly), nơi việc đổi một thuộc tính dùng chung (như tên merchant) để lại bản sao cũ sai lệch ở hàng nghìn dòng bị nhân bản.",
            whyWrong: undefined,
          },
          b: {
            text: "Mất gói tin mạng giữa trình duyệt client và DNS resolver.",
            whyWrong:
              "Chuẩn hóa điều chỉnh cấu trúc bảng logic bên trong cơ sở dữ liệu, không liên quan tầng truyền tải DNS.",
          },
          c: {
            text: "Nhu cầu tạo index trên các bảng lớn.",
            whyWrong:
              "Bảng chuẩn hóa vẫn cần index trên foreign key và điều kiện lọc để tránh quét tuần tự.",
          },
          d: {
            text: "Độ trễ replication giữa primary và read replica.",
            whyWrong:
              "Replication lag phụ thuộc vào việc gửi WAL và tốc độ apply, không phụ thuộc mức chuẩn hóa bảng.",
          },
        },
        explanation:
          "Lưu các thuộc tính chuẩn một lần duy nhất và tham chiếu qua foreign key đảm bảo một nguồn chân lý duy nhất để cập nhật không bao giờ để lại các bản sao thiếu nhất quán.",
      },
      "rel-nosql-q3": {
        conceptTag: "sharding",
        question:
          "Một hệ thống IoT nạp 150.000 payload telemetry cảm biến mỗi giây, luôn truy vấn chặt theo `(device_id, timestamp)`. Mô hình lưu trữ nào phù hợp tự nhiên nhất?",
        options: {
          a: {
            text: "Một node quan hệ đơn lẻ không shard thực hiện join đa bảng trên mỗi lần ghi.",
            whyWrong:
              "Một node đơn lẻ sẽ nghẽn nặng I/O ghi ở mức 150k writes/sec, và join không cần thiết càng tăng tải.",
          },
          b: {
            text: "Một NoSQL / wide-column store phân mảnh ngang, shard theo `device_id` (hoặc khóa thiết bị chia bucket theo thời gian).",
            whyWrong: undefined,
          },
          c: {
            text: "Cookie HTTP phiên chỉ-trong-bộ-nhớ lưu trên trình duyệt client.",
            whyWrong:
              "Hệ thống cảm biến không thể lưu lịch sử telemetry dùng chung trong cookie trình duyệt.",
          },
          d: {
            text: "Một schema quan hệ với mức cô lập `READ UNCOMMITTED` và không có index nào.",
            whyWrong:
              "Hạ mức cô lập không giúp phân mảnh ngang công suất ghi ra nhiều node.",
          },
        },
        explanation:
          "Dữ liệu time-series hoặc telemetry tốc độ cao đánh khóa gọn theo `(device_id, timestamp)` phân mảnh tự nhiên qua các shard mà không cần bất kỳ cross-shard join nào.",
      },
      "rel-nosql-q4": {
        conceptTag: "schema-evolution",
        question:
          "'Schema-on-write' (SQL DDL) khác gì với 'schema-on-read' (Document store không schema cứng) trong quá trình phát triển sản phẩm nhanh?",
        options: {
          a: {
            text: "Schema-on-write từ chối sai kiểu dữ liệu hoặc thiếu trường bắt buộc ngay lúc chèn, còn schema-on-read cho phép ghi nhiều cấu trúc khác nhau và đẩy việc parse phòng thủ sang phía đọc.",
            whyWrong: undefined,
          },
          b: {
            text: "Schema-on-read tự động chuyển đổi mọi document thành dạng chuẩn 3NF (Third Normal Form).",
            whyWrong:
              "Document store giữ nguyên cấu trúc lồng nhau, phi chuẩn hóa chứ không chuẩn hóa về 3NF.",
          },
          c: {
            text: "Schema-on-write cấm thêm cột mới sau khi bảng đã được tạo.",
            whyWrong:
              "Bảng SQL hỗ trợ migration bằng `ALTER TABLE`; kiểm tra được thực thi lúc ghi chứ không đóng băng vĩnh viễn.",
          },
          d: {
            text: "Schema-on-read đảm bảo không bao giờ có lỗi ứng dụng khi đổi tên trường.",
            whyWrong:
              "Document cũ với tên trường cũ vẫn tồn tại trừ khi được migrate hoặc xử lý bởi code đọc phòng thủ.",
          },
        },
        explanation:
          "Ngay cả các cơ sở dữ liệu NoSQL 'không schema' vẫn có một schema ngầm định — chỉ là nó nằm trong bộ deserialize của ứng dụng thay vì nằm ở ràng buộc DDL của cơ sở dữ liệu.",
      },
      "rel-nosql-q5": {
        conceptTag: "workload-fit",
        question:
          "Một sổ cái kế toán kép phải trừ tài khoản A, cộng tài khoản B một cách nguyên tử, ép số dư không âm và hỗ trợ kiểm toán viên truy vấn tùy biến xuyên nhiều tài khoản. Lựa chọn nào mạnh nhất?",
        options: {
          a: {
            text: "Một cơ sở dữ liệu quan hệ ACID (ví dụ PostgreSQL) với các bảng sổ cái chuẩn hóa và ràng buộc tường minh.",
            whyWrong: undefined,
          },
          b: {
            text: "Một key-value store nhất quán cuối cùng (eventual consistency) không có transaction đa khóa.",
            whyWrong:
              "Không có commit đa hàng nguyên tử, sự cố giữa bước trừ và cộng sẽ phá hỏng bất biến sổ cái.",
          },
          c: {
            text: "Write-back cache không có tầng lưu trữ bền vững phía sau.",
            whyWrong:
              "Bộ đệm write-back dễ bay hơi có thể làm mất giao dịch tài chính đã commit khi mất điện.",
          },
          d: {
            text: "Lưu các dòng sổ cái trong file CSV không đánh index trên từng app server stateless.",
            whyWrong:
              "App server stateless không thể chia sẻ trạng thái CSV cục bộ nhất quán hay thực thi khóa giao dịch.",
          },
        },
        explanation:
          "Các bất biến đa hàng, ràng buộc chặt và truy vấn kiểm toán linh hoạt chính là thế mạnh cốt lõi của cơ sở dữ liệu ACID quan hệ.",
      },
    },
    realWorldUseCases: [
      {
        system: "Stripe Ledger & Core Payments (Relational / Sharded SQL)",
        scenario:
          "Số dư tài chính, hóa đơn và các dòng sổ cái kép đòi hỏi tính toàn vẹn foreign-key chặt và ACID transaction đa hàng.",
        whyItFits:
          "Schema quan hệ chuẩn hóa thực thi các bất biến ngay tại biên lưu trữ để tiền không bao giờ bị nhân đôi hay chuyển nửa vời.",
      },
      {
        system: "Discord Message Storage (Cassandra / ScyllaDB Wide-Column NoSQL)",
        scenario:
          "Hàng nghìn tỷ tin nhắn chat được phân mảnh theo `(channel_id, bucket)` để việc đọc lịch sử kênh gần đây chạm tuần tự một partition duy nhất.",
        whyItFits:
          "Truy cập theo partition key dự đoán được và lưu lượng ghi nối tiếp khổng lồ mở rộng ngang dễ dàng hơn nhiều so với join quan hệ xuyên node.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mô hình quan hệ đảm bảo schema chặt, ACID transaction đa hàng và phép join SQL tùy biến linh hoạt.",
        "Engine NoSQL document/KV có sẵn sharding theo partition key, mở rộng ghi ngang và đọc aggregate độ trễ thấp.",
      ],
      cons: [
        "Schema quan hệ đối mặt độ phức tạp khi sharding ngang một khi lưu lượng ghi vượt quá một máy chủ primary đơn lẻ.",
        "Aggregate store NoSQL đẩy việc điều phối join, toàn vẹn tham chiếu và quản lý phiên bản schema sang code ứng dụng.",
      ],
      useWhen:
        "Khi chọn data store chính: chọn Relational cho các thực thể giao dịch liên kết chằng chịt và truy vấn thay đổi liên tục; chọn NoSQL cho workload ghi nhiều theo partition key.",
      avoidWhen:
        "Áp dụng NoSQL chỉ để 'tránh viết schema' trong khi miền nghiệp vụ thực chất phụ thuộc nặng vào join đa thực thể và bất biến quan hệ.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Bộ so sánh trừu tượng hóa mô hình PostgreSQL một primary điển hình với NoSQL Document/KV theo partition key, chưa xét các hệ NewSQL phân tán lai (như Spanner/CockroachDB).",
        "Giả định partition key trong kịch bản NoSQL được phân bố đều, không bị lệch hot-key cực đoan.",
      ],
      limitations: [
        "Cơ sở dữ liệu quan hệ hiện đại đã hỗ trợ JSONB và extension sharding logic, còn nhiều hệ NoSQL nay cũng có multi-document transaction giới hạn — ranh giới thực tế là một dải phổ.",
        "Không định lượng chi phí serialize mạng hay khuếch đại ghi (write amplification) của secondary index theo byte.",
      ],
      disclaimer:
        "Hãy xem bộ so sánh như một mô hình quyết định kiến trúc; luôn benchmark đúng tỷ lệ truy vấn, độ lệch phân bố và kích thước transaction trên engine mục tiêu.",
    },
    references: {
      "ref-codd-1970": {
        title: "A Relational Model of Data for Large Shared Data Banks",
        note: "Bài báo nền tảng định nghĩa quan hệ, chuẩn hóa và tính độc lập dữ liệu khai báo.",
      },
      "ref-ddia-ch2": {
        title:
          "Designing Data-Intensive Applications — Chương 2: Data Models and Query Languages",
        note: "So sánh kỹ thuật chi tiết giữa mô hình quan hệ, document và đồ thị dưới góc độ lệch trở kháng (impedance mismatch) và tính cục bộ.",
      },
    },
  },

  // =========================================================================
  // 26. Database Indexing
  // =========================================================================
  "t4-26-database-indexing": {
    title: "Đánh chỉ mục Cơ sở dữ liệu (Database Indexing)",
    subtitle:
      "Loại bỏ quét bảng O(N) bằng tra cứu B-Tree và Covering Index-Only Scan",
    summary:
      "Đo lường số trang lưu trữ 8KB tích lũy trong một lần quét toàn bảng O(N) so với tra cứu B-Tree O(log N), và xem khi nào Covering Index loại bỏ hoàn toàn bước đọc heap cuối cùng.",
    learningObjectives: [
      "Đối chiếu chi phí I/O trang 8KB giữa Sequential Scan O(N) và duyệt B-Tree index O(log N) khi bảng tăng từ 10k lên 10M hàng.",
      "Phân biệt tra cứu secondary index (duyệt cây cộng thêm bước đọc trang heap ngẫu nhiên) với Covering Index-Only Scan.",
      "Đánh giá đánh đổi về khuếch đại ghi (write amplification) và dung lượng lưu trữ khi duy trì nhiều secondary index dư thừa trên bảng ghi nhiều.",
    ],
    theorySections: {
      "idx-pages-and-seq-scan": {
        heading: "Trang 8KB và chi phí quét tuần tự toàn bảng",
        summary:
          "Cơ sở dữ liệu đọc dữ liệu theo khối kích thước cố định (ví dụ trang 8KB); không có index, tìm một hàng buộc phải quét mọi trang heap.",
        body: "Các engine quan hệ như PostgreSQL tổ chức hàng dữ liệu (tuple) bên trong các trang heap 8KB cố định (khoảng ~100 hàng kích thước trung bình mỗi trang). Trên bảng nhỏ 10.000 hàng, đọc tuần tự toàn bộ 100 trang heap chỉ mất vài mili-giây — thường ngang hoặc nhanh hơn tra cứu index. Tuy nhiên, ở mốc 1.000.000 hàng (10.000 trang) hoặc 10.000.000 hàng (100.000 trang), một truy vấn `WHERE id = 42` không có index phải kéo hàng chục nghìn trang qua buffer pool hoặc từ đĩa (`O(N)` I/O), đốt CPU, đẩy các trang cache nóng ra ngoài và làm độ trễ tăng vọt.",
        keyPoints: [
          "Độ trễ truy vấn bị chi phối bởi số trang 8KB phải kiểm tra, chứ không đơn thuần là số lượng hàng trừu tượng.",
          "Ở mức 1M hàng (~100 hàng/trang), Sequential Scan đọc 10.000 trang; ở 10M hàng nó đọc 100.000 trang.",
          "Trên bảng rất nhỏ, query planner ưu tiên Sequential Scan là hợp lý vì đọc tuần tự tránh được việc nhảy con trỏ ngẫu nhiên.",
        ],
      },
      "idx-secondary-vs-covering": {
        heading:
          "Secondary Index, Heap Fetch và Covering Index-Only Scan",
        summary:
          "B-Tree index thu gọn 10M hàng xuống còn 3–4 bước nhảy cây, còn Covering Index tránh chạm vào heap bảng chính hoàn toàn.",
        body: "Một B-Tree index lưu các mục `(key -> tuple_pointer)` đã sắp xếp qua các trang nội bộ có độ phân nhánh (fanout) lớn (~200+ nhánh con trên mỗi trang 8KB). Ngay cả với 10.000.000 hàng, độ sâu cây vẫn chỉ khoảng 3–4 tầng (`ceil(log_200(10M)) = 3`), nên tìm một con trỏ khớp chỉ tốn 3 trang index cộng 1 lần lấy trang heap (tổng `4` trang — ít hơn 20.000 lần so với quét đủ 10M hàng!). Tốt hơn nữa, nếu mọi cột được yêu cầu bởi `SELECT` và `WHERE` đều nằm ngay trong index (ví dụ `CREATE INDEX idx_users_email_status ON users(email) INCLUDE (status)`), engine thực hiện Covering Index-Only Scan với 0 lần đọc heap — miễn là visibility map xác nhận trang đó hiển thị với mọi snapshot.",
        keyPoints: [
          "Fanout lớn của B-Tree giữ chiều cao cây ở mức logarit (thường chỉ 2–4 hop ngay cả với hàng chục triệu hàng).",
          "Tra cứu secondary index vẫn tốn I/O heap ngẫu nhiên trừ khi các cột cần lấy đã được bao phủ trong index (`INCLUDE` / khóa ghép).",
          "Mỗi index bổ sung đều phải được cập nhật khi `INSERT`, `UPDATE`, `DELETE`, đánh đổi khuếch đại ghi và RAM để lấy tốc độ đọc.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quét tuần tự toàn bảng O(N)",
        "Secondary Index + Heap Fetch",
        "Covering Index-Only Scan",
      ],
      challengeTargetSummary:
        "Loại bỏ quét toàn bảng 1M hàng bằng B-Tree hoặc Covering index",
    },
    guidedSteps: {
      "idx-step-1": {
        title: "Đo lường quét toàn bảng 1M hàng",
        instruction:
          "Đặt Rows ở '1M', Query ở 'WHERE id = 42' và Index ở 'None (Seq Scan)', sau đó quan sát 8KB Pages Read và Est. Lookup Time.",
        recommendedAction:
          "Quan sát số trang cơ sở (10.000 trang) và độ trễ (~800 ms) của một lượt quét không index.",
        observationPrompt:
          "Lưu ý rằng việc quét 1.000.000 hàng mà không có index buộc engine phải đọc tuyến tính từng trang heap 8KB.",
      },
      "idx-step-2": {
        title: "Thêm B-Tree Index (Index + Heap Fetch)",
        instruction:
          "Chuyển Index từ 'None (Seq Scan)' sang 'B-Tree' trong khi giữ Rows ở 1M (và thử thêm 10M).",
        recommendedAction:
          "Nhấn 'B-Tree' rồi so sánh 8KB Pages Read và Speedup với Sequential Scan.",
        observationPrompt:
          "Xem cách duyệt cây giảm số trang đọc từ 10.000 (hoặc 100.000 ở mốc 10M hàng) xuống chỉ còn 4 trang (3 hop B-Tree + 1 lần lấy heap).",
      },
      "idx-step-3": {
        title: "Loại bỏ Heap Fetch bằng Covering B-Tree",
        instruction:
          "Chuyển Index sang 'Covering B-Tree' và so sánh số trang cho cả truy vấn bằng (`=`) lẫn khoảng (`WHERE created_at BETWEEN`).",
        recommendedAction:
          "Chọn 'Covering B-Tree' và chuyển qua lại giữa truy vấn bằng và truy vấn khoảng.",
        observationPrompt:
          "Chú ý số lần đọc heap giảm về 0 — đặc biệt hiệu quả trên truy vấn khoảng, nơi việc lấy 25 trang heap rải rác thường chiếm phần lớn I/O.",
      },
    },
    experiments: {
      "idx-exp-scale-growth": {
        title: "Tăng trưởng tuyến tính O(N) vs. Logarit O(log N)",
        hypothesis:
          "Tăng kích thước bảng lên 1000 lần từ 10k hàng lên 10M hàng sẽ nhân số trang Sequential Scan lên 1000 lần, trong khi số trang B-Tree chỉ tăng 1–2 hop.",
        controlsToAdjust: [
          "Index -> None (Seq Scan), quét Rows: 10k -> 1M -> 10M",
          "Index -> B-Tree, quét Rows: 10k -> 1M -> 10M",
        ],
        expectedObservation:
          "Seq Scan vọt từ 100 trang lên 10.000 rồi 100.000 trang, còn tra cứu bằng B-Tree giữ ổn định ở 3–4 trang trên toàn dải.",
        takeaway:
          "Thiếu index thường qua mặt được các bài test cục bộ với 10k dòng dữ liệu mẫu nhưng sẽ làm sập SLA production vài tháng sau khi bảng chạm mốc hàng triệu dòng.",
      },
      "idx-exp-covering-range": {
        title: "Chi phí Heap Fetch trên quét khoảng (Range Scan)",
        hypothesis:
          "Trên truy vấn `WHERE created_at BETWEEN` với 1M hàng, chuyển từ B-Tree thường sang Covering B-Tree sẽ cắt số trang quét từ ~32 xuống ~7 nhờ bỏ qua 25 lần đọc heap ngẫu nhiên.",
        controlsToAdjust: [
          "Rows -> 1M",
          "Query -> WHERE created_at BETWEEN",
          "So sánh B-Tree vs. Covering B-Tree",
        ],
        expectedObservation:
          "B-Tree thường đọc 32 trang (3 cây + 4 lá + 25 heap fetch), trong khi Covering B-Tree chỉ đọc 7 trang index với 0 heap fetch.",
        takeaway:
          "Covering index (`INCLUDE`) tỏa sáng ở các truy vấn khoảng hoặc tra cứu tần suất cao chỉ lấy một tập nhỏ các cột.",
      },
    },
    challenge: {
      title: "Loại bỏ Sequential Scan trên bảng 1M hàng",
      prompt:
        "Cấu hình trình khám phá với ít nhất 1M hàng và chọn B-Tree hoặc Covering B-Tree index để kéo số trang 8KB phải quét từ hơn 10.000 xuống còn một chữ số.",
      hints: [
        "Đặt Rows thành '1M' hoặc '10M'.",
        "Chọn 'B-Tree' hoặc 'Covering B-Tree' ở mục Index.",
      ],
      successMessage:
        "Đã loại bỏ quét toàn bảng! Duyệt B-Tree theo cấp số logarit đã giảm hơn 2.500 lần số trang 8KB phải đọc.",
    },
    nodeExplanations: {
      "btree-index-pages": {
        label: "Các trang B-Tree Index",
        role: "Cấu trúc chỉ mục cân bằng đa nhánh đã sắp xếp, lưu khóa phân tách ở node nội bộ và con trỏ key->TID (cùng cột INCLUDE tùy chọn) ở trang lá.",
        healthyBehavior:
          "Giữ các tầng trên của cây nằm trong shared buffer RAM giúp giải quyết tra cứu chỉ trong 2–4 lần đọc trang.",
        failureMode:
          "Bị phình to (bloat) khi cập nhật/xóa nhiều nếu autovacuum chạy chậm, hoặc làm chậm thao tác ghi nếu gắn quá nhiều index dư thừa vào cùng một bảng.",
        tuningTip:
          "Đặt các cột điều kiện bằng (`=`) lên trước rồi mới đến cột khoảng/sắp xếp trong composite index, và xóa các index không dùng qua `pg_stat_user_indexes`.",
      },
      "table-heap-pages": {
        label: "Vùng lưu trữ Table Heap (Trang 8KB)",
        role: "Tập hợp các trang dữ liệu 8KB không theo thứ tự chứa toàn bộ tuple của hàng và metadata hiển thị MVCC.",
        healthyBehavior:
          "Được truy cập có chọn lọc qua con trỏ TID từ index hoặc đọc tuần tự cho bảng nhỏ và phân tích hàng loạt.",
        failureMode:
          "Làm xáo trộn cache buffer pool khi việc thiếu index gây ra nhiều lượt quét tuần tự `O(N)` đồng thời trên các bảng hàng triệu hàng.",
        tuningTip:
          "Dùng `EXPLAIN (ANALYZE, BUFFERS)` trong PostgreSQL để phát hiện số shared-block read cao và xác minh khi nào Covering Index-Only Scan bỏ qua được heap fetch.",
      },
    },
    quiz: {
      "idx-q1": {
        conceptTag: "btree-complexity",
        question:
          "Vì sao một B-Tree index trên bảng 10.000.000 hàng vẫn chỉ cần khoảng 3–4 bước nhảy tầng cây cho một lần tra cứu bằng?",
        options: {
          a: {
            text: "Mỗi trang nội bộ 8KB chứa hàng trăm khóa phân tách đã sắp xếp (fanout cao ~200+), nên độ sâu cây tăng theo log_200(N).",
            whyWrong: undefined,
          },
          b: {
            text: "B-Tree index nén toàn bộ 10M hàng vào trong một trang 8KB duy nhất.",
            whyWrong:
              "10M khóa không thể vừa trong một trang 8KB; fanout cao giúp giữ chiều cao cây nông qua nhiều trang lá.",
          },
          c: {
            text: "B-Tree bỏ qua các trang đĩa bằng cách chỉ lưu một hash bucket toàn cục duy nhất.",
            whyWrong:
              "Hashing dùng các bucket, không phải các trang nội bộ đã sắp xếp của B-Tree.",
          },
          d: {
            text: "Cơ sở dữ liệu tự động xóa bớt hàng cũ khi bảng vượt quá 1M hàng.",
            whyWrong:
              "Bảng vẫn giữ nguyên mọi hàng đã chèn trừ khi bị xóa hoặc lưu trữ tách riêng một cách tường minh.",
          },
        },
        explanation:
          "Với hệ số phân nhánh (fanout) khoảng 200 khóa mỗi trang 8KB, một cây B-Tree 3 tầng đã định địa chỉ được 200^3 = 8.000.000+ mục, giữ độ sâu tra cứu cực nhỏ.",
      },
      "idx-q2": {
        conceptTag: "covering-index",
        question:
          "Điều gì giúp Covering Index (`Index-Only Scan`) nhanh hơn tra cứu B-Tree secondary index thông thường?",
        options: {
          a: {
            text: "Nó lưu toàn bộ các cột truy vấn cần ngay trong các trang lá của index, tránh phải đọc ngẫu nhiên thêm từ table heap.",
            whyWrong: undefined,
          },
          b: {
            text: "Nó bỏ qua tính bền vững ACID và không bao giờ ghi vào WAL.",
            whyWrong:
              "Covering index vẫn được ghi log WAL đầy đủ và bền vững hệt như index thông thường.",
          },
          c: {
            text: "Nó tắt MVCC snapshot isolation cho mọi transaction.",
            whyWrong:
              "Index-only scan vẫn kiểm tra visibility map và quay về kiểm tra hiển thị trên heap nếu trang chưa all-visible.",
          },
          d: {
            text: "Nó biến mọi truy vấn `BETWEEN` thành quét tuần tự không sắp xếp.",
            whyWrong:
              "Covering B-Tree giữ nguyên thứ tự lá đã sắp xếp và rất mạnh cho quét khoảng.",
          },
        },
        explanation:
          "Secondary index thông thường trả về con trỏ tới hàng trên heap, đòi hỏi đọc ngẫu nhiên thêm các trang heap; đưa luôn các cột cần chiếu vào index giúp engine trả kết quả thẳng từ trang lá.",
      },
      "idx-q3": {
        conceptTag: "write-amplification",
        question:
          "Nếu index giúp tăng tốc truy vấn `SELECT` vượt bậc, tại sao không nên tạo index trên mọi cột của một bảng ghi nhiều?",
        options: {
          a: {
            text: "Mỗi lệnh `INSERT`, `UPDATE`, `DELETE` đều phải cập nhật từng cấu trúc index tương ứng, khuếch đại I/O ghi, dung lượng WAL và áp lực RAM buffer pool.",
            whyWrong: undefined,
          },
          b: {
            text: "PostgreSQL từ chối chạy `SELECT` nếu bảng có nhiều hơn hai index.",
            whyWrong:
              "Cơ sở dữ liệu hỗ trợ rất nhiều index trên mỗi bảng; cái giá phải trả là chi phí ghi/lưu trữ chứ không phải giới hạn cứng 2 index.",
          },
          c: {
            text: "Thêm index sẽ vô hiệu hóa các ràng buộc foreign key.",
            whyWrong:
              "Foreign key thực tế còn dựa vào index trên cột được tham chiếu để chạy hiệu quả.",
          },
          d: {
            text: "Index ép mọi truy vấn đọc biến thành quét toàn bảng.",
            whyWrong:
              "Index không dùng gây lãng phí công ghi chứ không ép truy vấn bỏ qua các index hữu ích.",
          },
        },
        explanation:
          "Index là cấu trúc dữ liệu dẫn xuất dư thừa. Duy trì 10 index biến một lần chèn 1 hàng thành 11 lần sửa trang (1 heap + 10 index) cùng lượng byte WAL tăng thêm.",
      },
      "idx-q4": {
        conceptTag: "planner-selectivity",
        question:
          "Khi nào bộ lập kế hoạch truy vấn dựa trên chi phí chủ ý chọn Sequential Scan dù cột lọc đã có B-Tree index?",
        options: {
          a: {
            text: "Khi bảng rất nhỏ hoặc điều kiện lọc khớp tỷ lệ lớn hàng (ví dụ 40%+), khiến đọc tuần tự rẻ hơn nhảy ngẫu nhiên qua index rồi tới heap.",
            whyWrong: undefined,
          },
          b: {
            text: "Bất cứ khi nào bảng có hơn 10.000.000 hàng.",
            whyWrong:
              "Các bảng lớn hưởng lợi nhiều nhất từ index trên các truy vấn có tính chọn lọc cao.",
          },
          c: {
            text: "Chỉ khi cơ sở dữ liệu chạy dưới mức cô lập `SERIALIZABLE`.",
            whyWrong:
              "Lựa chọn cách quét phụ thuộc vào độ chọn lọc và thống kê chi phí trang, không phụ thuộc mức cô lập.",
          },
          d: {
            text: "Vì B-Tree index không thể xử lý điều kiện lọc bằng `WHERE col = value`.",
            whyWrong: "B-Tree xử lý lọc bằng trực tiếp trong O(log N).",
          },
        },
        explanation:
          "Nhảy ngẫu nhiên giữa các trang lá index và các trang heap nằm rải rác tốn chi phí mỗi trang cao hơn đọc luồng các khối heap tuần tự khi độ chọn lọc thấp (khớp nhiều hàng) hoặc bảng chỉ gồm vài trang.",
      },
      "idx-q5": {
        conceptTag: "composite-index-order",
        question:
          "Bạn thường chạy `SELECT total FROM orders WHERE tenant_id = $1 AND created_at >= $2`. Thứ tự cột composite B-Tree nào là tốt nhất?",
        options: {
          a: {
            text: "`(created_at, tenant_id)` vì ngày tháng thay đổi nhanh hơn tenant ID.",
            whyWrong:
              "Đặt điều kiện khoảng (`created_at >= $2`) lên đầu sẽ quét xuyên qua mọi tenant trong khoảng ngày đó thay vì thu hẹp vào một tenant trước.",
          },
          b: {
            text: "`(tenant_id, created_at)` (có thể thêm `INCLUDE (total)`) để điều kiện bằng thu hẹp về nhánh của một tenant trước khi quét các timestamp đã sắp xếp.",
            whyWrong: undefined,
          },
          c: {
            text: "Hai Hash index riêng biệt trên `tenant_id` và `created_at`.",
            whyWrong:
              "Hash index không thể đánh giá điều kiện khoảng `created_at >= $2`.",
          },
          d: {
            text: "Không tạo index nào, dựa vào độ trễ `pg-replica` để giảm tải.",
            whyWrong:
              "Read replica vẫn phải chịu quét toàn bảng nếu truy vấn nền thiếu index.",
          },
        },
        explanation:
          "Quy tắc bằng-trước-khoảng (`(tenant_id, created_at)`) thu hẹp B-Tree ngay lập tức về đúng cây con của `tenant_id` đó rồi quét liên tiếp các mục `created_at` đã sắp xếp ở lá.",
      },
    },
    realWorldUseCases: [
      {
        system: "PostgreSQL `CREATE INDEX ... INCLUDE (...)` trong SaaS đa tenant",
        scenario:
          "Các truy vấn dashboard QPS cao lọc theo `(org_id, created_at)` và chỉ chiếu `status` cùng `amount_cents`.",
        whyItFits:
          "Thêm `INCLUDE (status, amount_cents)` biến các truy vấn nóng thành Index-Only Scan, giảm mạnh số lượt đọc buffer heap và IOPS.",
      },
      {
        system: "Tra cứu đơn hàng TMĐT theo `order_number` vs. `user_id`",
        scenario:
          "Bảng có B-Tree chính trên `id` cùng các secondary B-Tree chọn lọc trên `order_number` và `(user_id, created_at DESC)`.",
        whyItFits:
          "Hỗ trợ tra cứu dưới 5 ms xuyên suốt hàng triệu đơn hàng lịch sử mà không cần quét các hàng của khách hàng khác.",
      },
    ],
    tradeOffs: {
      pros: [
        "Giảm độ phức tạp đọc từ quét toàn bộ O(N) xuống nhảy trang O(log N), cắt giảm độ trễ p95 hàng bậc độ lớn.",
        "Covering index loại bỏ heap fetch ngẫu nhiên và giữ tập dữ liệu nóng gọn trong RAM.",
      ],
      cons: [
        "Khuếch đại I/O ghi, tranh chấp lock và sinh WAL vì mọi thao tác sửa dữ liệu đều phải cập nhật các index liên quan.",
        "Index tiêu tốn đáng kể dung lượng đĩa và bộ nhớ buffer-pool; index bị phình hoặc không sử dụng làm giảm tỷ lệ trúng cache chung.",
      ],
      useWhen:
        "Bảng vượt quá vài nghìn hàng và truy vấn có lọc chọn lọc, join, tra cứu foreign key hoặc phân trang có sắp xếp.",
      avoidWhen:
        "Đánh index cho các cờ boolean độ phân biệt thấp trên các bảng staging ghi bão hòa, nơi nạp tuần tự hàng loạt quan trọng hơn đọc chọn lọc.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Bộ ước tính chi phí giả định đồng đều ~100 hàng trên mỗi trang heap 8KB và fanout B-Tree ~200 khóa mỗi trang nội bộ.",
        "Giả định truy vấn chọn lọc trả về 1 hàng (so sánh bằng) hoặc ~25 hàng khớp (khoảng) thay vì tổng hợp toàn bảng.",
      ],
      limitations: [
        "Không mô hình hóa độ ấm của cache buffer-pool (hit từ RAM so với đọc NVMe nguội) hay bit bẩn của visibility map PostgreSQL trên Index-Only Scan.",
        "Không bao gồm bitmap heap scan hay độ trễ khuếch đại ghi trên `INSERT`/`UPDATE`.",
      ],
      disclaimer:
        "Số trang là ước tính minh họa trực quan; luôn kiểm chứng kế hoạch thực thi thực tế bằng `EXPLAIN (ANALYZE, BUFFERS)` trên dữ liệu giống production.",
    },
    references: {
      "ref-pg-index-only": {
        title: "Tài liệu PostgreSQL: Index-Only Scans và Covering Indexes",
        note: "Giải thích chính thức về loại bỏ heap fetch, cột INCLUDE và kiểm tra visibility map.",
      },
      "ref-ddia-ch3": {
        title:
          "Designing Data-Intensive Applications — Chương 3: Storage and Retrieval",
        note: "Trình bày B-Tree, bố cục trang, LSM-tree và các đánh đổi giữa covering/clustered index.",
      },
    },
  },

  // =========================================================================
  // 27. B-Tree vs Hash Index
  // =========================================================================
  "t4-27-btree-vs-hash-index": {
    title: "B-Tree vs Hash Index",
    subtitle:
      "Bucket tra cứu bằng O(1) vs. chuỗi lá đã sắp xếp cho truy vấn khoảng và tiền tố",
    summary:
      "So sánh Hash index với B-Tree index qua các workload so sánh bằng (`=`) và khoảng (`BETWEEN`, `>`, `ORDER BY`), đồng thời quan sát vì sao Hash index âm thầm tụt về quét toàn bảng O(N) khi gặp điều kiện khoảng.",
    learningObjectives: [
      "Giải thích vì sao Hash index đạt bước tra cứu bucket O(1) trên điều kiện bằng chính xác (`WHERE id = 42`) bất kể kích thước bảng.",
      "Chứng minh vì sao việc phá hủy thứ tự sắp xếp khiến Hash index vô dụng với truy vấn khoảng (`BETWEEN`), bất đẳng thức (`<`, `>`) và tiền tố (`LIKE 'abc%'`).",
      "Lý giải vì sao B-Tree là chỉ mục đa dụng mặc định trong cơ sở dữ liệu quan hệ dù tra cứu điểm O(log N) sâu hơn đôi chút.",
    ],
    theorySections: {
      "bh-hash-equality-mechanics": {
        heading: "Hash Index: So sánh bằng O(1) không giữ thứ tự sắp xếp",
        summary:
          "Hash index áp dụng hàm băm tất định lên khóa và lưu con trỏ trong các bucket không thứ tự, đánh đổi thứ tự để lấy tra cứu bằng thời gian hằng số.",
        body: "Một Hash index tính `bucket = hash(key) mod M` và lưu `(hash_code, tuple_pointer)` vào trong trang bucket đó. Với tra cứu bằng chính xác (`WHERE token = 'abc'` hoặc `WHERE id = 42`), engine nhảy thẳng tới bucket đích trong thời gian O(1) — chỉ gồm 1 lần đọc bucket cộng 1 lần lấy trang heap (tổng 2 trang), hoàn toàn độc lập với việc bảng có 10k hay 100M hàng. Tuy nhiên, việc băm cố tình xáo trộn thứ tự khóa nên các giá trị liền kề như `2026-01-01` và `2026-01-02` rơi vào các bucket không liên quan. Do đó, Hash index không thể trả lời các truy vấn `<`, `>`, `BETWEEN`, `ORDER BY` hay `LIKE 'prefix%'`.",
        keyPoints: [
          "Hash index chỉ hỗ trợ điều kiện bằng chính xác (`=`).",
          "Vì thứ tự khóa bị phá hủy bởi phép băm, mọi truy vấn khoảng buộc planner phải bỏ qua Hash index và tụt về Sequential Scan O(N).",
          "Hầu hết Hash index cũng không hỗ trợ ràng buộc duy nhất hoặc khớp tiền tố một phần trên nhiều cột linh hoạt như B-Tree.",
        ],
      },
      "bh-btree-sorted-leaves": {
        heading:
          "Trang lá đã sắp xếp của B-Tree: Vì sao một cấu trúc thống trị hầu hết mọi thứ",
        summary:
          "B-Tree duy trì các khóa đã sắp xếp trong các trang lá liên kết đôi, phục vụ hiệu quả cả tra cứu điểm lẫn quét khoảng liên tiếp.",
        body: "Trong B-Tree, các trang nội bộ dẫn đường xuống trang lá đã sắp xếp trong 2–4 hop (`O(log N)`), và các trang lá được liên kết tuần tự với hai trang lân cận trái và phải. Để trả lời `WHERE created_at BETWEEN t1 AND t2`, engine đi xuống cây một lần để định vị cận dưới `t1` rồi bước tiến dọc theo các trang lá liên kết cho đến khi vượt qua `t2` — chỉ quét đúng lát cắt liên tiếp khớp điều kiện thay vì cả bảng. Dù B-Tree mất 3–4 trang cho tra cứu bằng so với 2 trang của Hash index, các tầng trên của B-Tree luôn nằm nóng trong RAM, khiến độ trễ tra cứu bằng thực tế gần như tương đương trong khi vẫn hỗ trợ trọn vẹn khoảng, sắp xếp, tính duy nhất và tiền tố ghép.",
        keyPoints: [
          "Các trang lá sắp xếp liên kết giúp B-Tree xử lý `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY` và tiền tố neo đầu `LIKE 'foo%'`.",
          "Các node nội bộ tầng trên của B-Tree được cache trong buffer pool, thu hẹp khác biệt I/O thực tế với Hash index ở tra cứu bằng.",
          "Chỉ dành Hash index cho các khóa so sánh bằng cực rộng chuyên biệt (như URL dài hoặc mã băm mật mã) nơi kích thước index quan trọng và không bao giờ chạy truy vấn khoảng.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Hash Equality O(1)",
        "Hash Range Query Fallback O(N)",
        "B-Tree Sorted Leaf Range Scan",
      ],
      challengeTargetSummary:
        "Chứng minh Hash tụt về quét toàn bảng khi gặp khoảng và chuyển sang B-Tree cho truy vấn BETWEEN",
    },
    guidedSteps: {
      "bh-step-1": {
        title: "Kiểm chứng Hash O(1) trên tra cứu bằng",
        instruction:
          "Chuyển Query sang 'WHERE id = 42' khi Index đang ở 'Hash Index' và so sánh 8KB Pages Read qua các mốc 10k, 1M và 10M hàng.",
        recommendedAction:
          "Chọn 'WHERE id = 42' cùng 'Hash Index' và ghi nhận con số 2 trang đọc (0.45 ms) ở mọi quy mô.",
        observationPrompt:
          "Lưu ý Index Usable = YES và chi phí cố định 2 trang O(1) — ngay cả ở 10M hàng.",
      },
      "bh-step-2": {
        title: "Kích hoạt Hash Range Fallback với BETWEEN",
        instruction:
          "Giữ Index ở 'Hash Index' và chuyển Query về lại 'WHERE created_at BETWEEN' ở mức 1M hàng.",
        recommendedAction:
          "Nhấn 'WHERE created_at BETWEEN' khi Hash Index đang bật rồi kiểm tra Index Usable? và Pages Read.",
        observationPrompt:
          "Index Usable chuyển sang NO (Fallback)! Các hash bucket không có thứ tự sắp xếp, ép hệ thống quét toàn bảng O(N) hết 10.000 trang.",
      },
      "bh-step-3": {
        title: "Chuyển sang B-Tree để quét khoảng qua trang lá sắp xếp",
        instruction:
          "Chọn 'B-Tree' (hoặc 'Covering B-Tree') trong khi Query vẫn là 'WHERE created_at BETWEEN' để khôi phục duyệt khoảng có index.",
        recommendedAction:
          "Nhấn 'B-Tree' và xác nhận Index Usable = YES với < 35 trang đọc.",
        observationPrompt:
          "Quan sát cách trang lá B-Tree đã sắp xếp loại bỏ fallback và tăng tốc >300 lần so với Hash range fallback.",
      },
    },
    experiments: {
      "bh-exp-equality-delta": {
        title: "Chênh lệch chi phí so sánh bằng: Hash vs. B-Tree ở 10M hàng",
        hypothesis:
          "Trên `WHERE id = 42` ở 10M hàng, Hash Index tiết kiệm ~3 bước nhảy trang so với B-Tree (2 trang vs. 5 trang).",
        controlsToAdjust: [
          "Rows -> 10M",
          "Query -> WHERE id = 42",
          "Chuyển đổi giữa Hash Index vs. B-Tree",
        ],
        expectedObservation:
          "Hash đọc 2 trang (0.45 ms) trong khi B-Tree đọc 5 trang (1.25 ms) — cả hai đều nhanh hơn hàng chục nghìn lần so với Seq Scan 100.000 trang.",
        takeaway:
          "Lợi thế lý thuyết O(1) của Hash so với O(log N) của B-Tree rất nhỏ trong thực tế vì B-Tree fanout cao chỉ sâu 3–4 tầng.",
      },
      "bh-exp-range-cliff": {
        title: "Thảm họa truy vấn khoảng trên Hash Index",
        hypothesis:
          "Đổi dạng truy vấn từ so sánh bằng sang `BETWEEN` trên bảng 10M hàng dùng Hash index sẽ gây ra cú nổ gấp 50.000 lần số trang phải quét.",
        controlsToAdjust: [
          "Rows -> 10M",
          "Index -> Hash Index",
          "Query: WHERE id = 42 -> WHERE created_at BETWEEN",
        ],
        expectedObservation:
          "Số trang quét vọt từ 2 trang lên 100.000 trang (~8.000 ms) vì query planner không thể dùng Hash index cho range scan.",
        takeaway:
          "Không bao giờ triển khai Hash index trừ khi bạn chắc chắn mọi truy vấn trên cột đó đều dùng so sánh bằng `=` nghiêm ngặt.",
      },
    },
    challenge: {
      title: "Sửa lỗi Hash Range Fallback bằng B-Tree",
      prompt:
        "Đảm bảo Query đang đặt ở điều kiện khoảng (`WHERE created_at BETWEEN`), quan sát Hash Index fallback và chuyển sang B-Tree hoặc Covering B-Tree để khôi phục thực thi khoảng có index.",
      hints: [
        "Đặt Query thành 'WHERE created_at BETWEEN'.",
        "Chọn 'B-Tree' hoặc 'Covering B-Tree' trong mục Index.",
      ],
      successMessage:
        "Truy vấn khoảng đã được tối ưu! Duyệt trang lá B-Tree đã sắp xếp loại bỏ hoàn toàn Hash fallback O(N).",
    },
    nodeExplanations: {
      "hash-bucket-directory": {
        label: "Các Bucket của Hash Index",
        role: "Ánh xạ `hash(key)` đồng đều vào các trang bucket không theo thứ tự chứa con trỏ tới các tuple heap khớp.",
        healthyBehavior:
          "Giải quyết điều kiện bằng chính xác (`=`) trong số hop hằng số O(1) bất kể số lượng hàng.",
        failureMode:
          "Bị query planner bỏ qua hoàn toàn trên các truy vấn `<`, `>`, `BETWEEN`, `ORDER BY` hoặc `LIKE` tiền tố, gây quét toàn bảng.",
        tuningTip:
          "Dùng Hash index một cách tiết chế — chủ yếu cho các khóa bằng rất lớn, không có thứ tự (như mã băm SHA-256 hoặc URL dài) nơi kích thước khóa B-Tree gây phình.",
      },
      "btree-leaf-chain": {
        label: "Chuỗi lá sắp xếp B-Tree",
        role: "Duy trì khóa theo thứ tự đã sắp xếp qua các trang lá liên kết đôi để các biên khoảng quét liên tiếp.",
        healthyBehavior:
          "Định vị điểm bắt đầu khoảng trong O(log N) hop và đọc luồng các khóa khớp đã sắp xếp mà không chạm trang không liên quan.",
        failureMode:
          "Chỉ suy giảm nếu truy vấn bọc biểu thức không sargable lên cột đánh index (ví dụ `WHERE DATE(created_at) = ...`), làm vô hiệu tra cứu khóa sắp xếp.",
        tuningTip:
          "Viết điều kiện khoảng sargable (`created_at >= '2026-01-01' AND created_at < '2026-01-02'`) để các trang lá B-Tree luôn dùng được.",
      },
    },
    quiz: {
      "bh-q1": {
        conceptTag: "hash-limitations",
        question:
          "Vì sao bộ lập kế hoạch truy vấn bỏ qua Hash index khi thực thi `SELECT * FROM events WHERE created_at BETWEEN '2026-01-01' AND '2026-01-07'`?",
        options: {
          a: {
            text: "Phép băm rải các timestamp liền kề vào những bucket tùy ý, phá hủy thứ tự sắp xếp cần để quét một khoảng liên tiếp.",
            whyWrong: undefined,
          },
          b: {
            text: "Hash index chỉ hoạt động trên cột số nguyên và bị lỗi trên timestamp.",
            whyWrong:
              "Hàm băm vẫn chạy trên timestamp được, nhưng nó không thể bảo toàn thứ tự.",
          },
          c: {
            text: "Hash index không thể trỏ tới các trang heap 8KB.",
            whyWrong:
              "Các hash bucket vẫn lưu con trỏ tuple heap hệt như lá của B-Tree.",
          },
          d: {
            text: "Truy vấn khoảng luôn đòi hỏi mức cô lập `SERIALIZABLE`.",
            whyWrong:
              "Khả năng dùng index cho truy vấn khoảng là đặc tính cấu trúc dữ liệu, không liên quan mức cô lập.",
          },
        },
        explanation:
          "Hàm băm cố tình phân bố giả ngẫu nhiên các đầu vào gần nhau qua nhiều bucket, khiến việc tìm 'mọi khóa nằm giữa A và B' là bất khả thi nếu không băm mọi giá trị có thể hoặc quét cả bảng.",
      },
      "bh-q2": {
        conceptTag: "btree-vs-hash",
        question:
          "Vì sao PostgreSQL, MySQL (InnoDB) và SQLite đều mặc định dùng B-Tree index khi bạn chạy `CREATE INDEX` mà không chỉ định loại index?",
        options: {
          a: {
            text: "B-Tree hỗ trợ so sánh bằng, khoảng, sắp xếp (`ORDER BY`), tính duy nhất và tiền tố trong 2–4 hop, bao phủ hầu hết mọi workload SQL.",
            whyWrong: undefined,
          },
          b: {
            text: "B-Tree dùng bucket O(1) không bao giờ cần duyệt cây.",
            whyWrong:
              "B-Tree là cây cân bằng O(log N), không phải bảng băm O(1).",
          },
          c: {
            text: "Hash index không thể lưu trên SSD.",
            whyWrong:
              "PostgreSQL hiện đại (từ v10+) lưu Hash index có ghi WAL xuống đĩa gọn gàng.",
          },
          d: {
            text: "B-Tree có độ khuếch đại ghi bằng 0 khi chèn.",
            whyWrong:
              "B-Tree vẫn phát sinh tách trang (page split) và ghi WAL khi chèn như các index khác.",
          },
        },
        explanation:
          "Vì B-Tree 3–4 tầng với các node trên nằm trong cache có tốc độ ngang ngửa Hash ở phép bằng trong khi vẫn xử lý được khoảng, sắp xếp và tiền tố ghép, nó đa năng hơn hẳn.",
      },
      "bh-q3": {
        conceptTag: "sargable-queries",
        question:
          "Một bảng có B-Tree index trên `email` (`VARCHAR`). Truy vấn nào dùng được trực tiếp thứ tự lá đã sắp xếp của B-Tree?",
        options: {
          a: {
            text: "`WHERE email LIKE '%@gmail.com'` (ký tự đại diện ở đầu)",
            whyWrong:
              "Dấu `%` ở đầu khớp mọi tiền tố tùy ý, buộc quét toàn bộ index hoặc bảng vì mục lục được sắp xếp từ ký tự đầu tiên.",
          },
          b: {
            text: "`WHERE LOWER(email) = 'ada@example.com'` (khi chưa có expression index)",
            whyWrong:
              "Bọc cột trong `LOWER()` khiến không khớp được với khóa gốc đã sắp xếp trừ khi có expression index trên `LOWER(email)`.",
          },
          c: {
            text: "`WHERE email >= 'ada@' AND email < 'adb'` (khoảng tiền tố neo đầu)",
            whyWrong: undefined,
          },
          d: {
            text: "`WHERE email <> 'ada@example.com'` (phủ định khớp 99.9% số hàng)",
            whyWrong:
              "Phép phủ định khớp gần như toàn bộ bảng nên planner sẽ chọn Sequential Scan.",
          },
        },
        explanation:
          "So sánh tiền tố neo đầu (`>= 'ada@' AND < 'adb'`, hoặc `LIKE 'ada%'` dưới collation nhị phân/C) ánh xạ trực tiếp vào một lát cắt liên tiếp trên các trang lá B-Tree đã sắp xếp.",
      },
      "bh-q4": {
        conceptTag: "hash-use-case",
        question:
          "Khi nào một Hash index trong PostgreSQL có thể vượt trội hơn B-Tree index một cách rõ rệt?",
        options: {
          a: {
            text: "Khi đánh index cho chuỗi rất dài (ví dụ URL 2KB hoặc token SHA-512) chỉ truy vấn bằng `=`, vì Hash chỉ lưu mã băm 32-bit cố định thay vì cả khóa đầy đủ.",
            whyWrong: undefined,
          },
          b: {
            text: "Khi phân trang bảng xếp hạng với `ORDER BY score DESC LIMIT 20`.",
            whyWrong:
              "Hash index không có thứ tự sắp xếp và không thể tăng tốc `ORDER BY`.",
          },
          c: {
            text: "Khi thực thi ràng buộc duy nhất `PRIMARY KEY` trong PostgreSQL.",
            whyWrong:
              "PostgreSQL yêu cầu B-Tree index để thực thi ràng buộc `UNIQUE` và `PRIMARY KEY`.",
          },
          d: {
            text: "Khi chạy các bộ lọc phân tích `WHERE amount > 100`.",
            whyWrong:
              "Bất đẳng thức `>` là điều kiện khoảng, không được Hash index hỗ trợ.",
          },
        },
        explanation:
          "Chỉ lưu mã băm 4-byte thay cho các khóa gốc khổng lồ giúp kích thước index nhỏ hơn nhiều trên đĩa và RAM khi truy vấn 100% là so sánh bằng nghiêm ngặt.",
      },
      "bh-q5": {
        conceptTag: "order-by-optimization",
        question:
          "Một truy vấn chạy `SELECT id, score FROM players ORDER BY score DESC LIMIT 10` trên bảng 10M hàng có B-Tree index trên `score`. B-Tree giúp ích thế nào?",
        options: {
          a: {
            text: "Engine nhảy thẳng tới trang lá ngoài cùng bên phải của B-Tree và đọc ngược 10 mục mà không cần sắp xếp cả 10M hàng.",
            whyWrong: undefined,
          },
          b: {
            text: "Engine băm toàn bộ 10M điểm vào các bucket rồi sắp xếp trong bộ nhớ.",
            whyWrong:
              "Sắp xếp 10M hàng trong bộ nhớ chính là thứ mà B-Tree đã sắp xếp sẵn giúp tránh được.",
          },
          c: {
            text: "B-Tree chỉ hỗ trợ thứ tự tăng dần `ASC` và lỗi với `DESC`.",
            whyWrong:
              "Các trang lá B-Tree liên kết đôi nên hỗ trợ cả quét xuôi (`ASC`) lẫn quét ngược (`DESC`).",
          },
          d: {
            text: "Engine phải quét toàn bảng vì không có mệnh đề `WHERE`.",
            whyWrong:
              "`ORDER BY ... LIMIT 10` có thể dừng ngay sau khi đọc đúng 10 mục index đã sắp xếp.",
          },
        },
        explanation:
          "Trang lá liên kết đôi đã sắp xếp cho phép B-Tree trả lời truy vấn top-K `ORDER BY ... LIMIT` trong O(log N + K) thay vì sắp xếp O(N log N).",
      },
    },
    realWorldUseCases: [
      {
        system: "B-Tree mặc định trong PostgreSQL",
        scenario:
          "Primary key, timestamp (`created_at`), foreign key và phân trang có sắp xếp (`ORDER BY id DESC LIMIT 50`) trên các ứng dụng OLTP.",
        whyItFits:
          "Xử lý tra cứu điểm, biên khoảng, tính duy nhất và giới hạn đã sắp xếp sẵn chỉ bằng một cấu trúc thống nhất, an toàn khi crash.",
      },
      {
        system: "Rút gọn URL / Hash Index cho Blob định địa chỉ theo nội dung",
        scenario:
          "Ánh xạ các bảng lớn chứa URL chuẩn dài (`TEXT`) chỉ truy vấn qua `WHERE url = $1` để kiểm tra trùng lặp.",
        whyItFits:
          "Lưu mã băm gọn nhẹ làm giảm kích thước index so với lưu nguyên chuỗi dài trong node nội bộ B-Tree khi truy vấn khoảng không bao giờ chạy.",
      },
    ],
    tradeOffs: {
      pros: [
        "B-Tree xử lý bằng, khoảng (`BETWEEN`, `<`, `>`), sắp xếp (`ORDER BY`), tính duy nhất và khớp tiền tố với chiều cao O(log N) rất nông.",
        "Hash index đạt tra cứu bằng số hop hằng số O(1) và mục index kích thước cố định gọn nhẹ cho khóa dài.",
      ],
      cons: [
        "B-Tree lưu khóa đầy đủ trong node nội bộ/lá và tốn nhiều hop hơn chút (3–4 so với 2) so với Hash trên phép bằng thuần túy.",
        "Hash index không thể tăng tốc truy vấn khoảng, sắp xếp hay tiền tố cục bộ, âm thầm tụt về quét toàn bảng khi gặp `<` / `BETWEEN`.",
      ],
      useWhen:
        "Dùng B-Tree mặc định cho hầu hết mọi index quan hệ; chỉ cân nhắc Hash cho khóa kích thước lớn chỉ truy vấn duy nhất bằng `=`.",
      avoidWhen:
        "Tạo Hash index trên timestamp, giá tiền, bộ đếm hoặc bất kỳ cột nào có thể từng xuất hiện trong `BETWEEN`, `>`, `<` hoặc `ORDER BY`.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình chi phí coi tra cứu bằng Hash tốn 2 trang (1 bucket + 1 heap fetch) và không mô hình hóa chuỗi tràn va chạm băm (collision overflow).",
        "Giả định truy vấn khoảng B-Tree đọc thêm 4 trang lá và 25 lần lấy heap trừ khi dùng Covering index.",
      ],
      limitations: [
        "Không mô hình hóa Hash index chưa ghi log trước PostgreSQL v10 (Hash index từ PostgreSQL v10+ đã ghi WAL và an toàn khi crash).",
        "Không đề cập các index chuyên biệt của PostgreSQL như GIN (mảng/JSONB đảo ngược), GiST (địa lý/khoảng) hay BRIN (dải khối chỉ-nối-thêm).",
      ],
      disclaimer:
        "Query planner thực tế cân nhắc biểu đồ thống kê phân bố bảng, hệ số tương quan và trạng thái cache buffer-pool trước khi chọn index scan.",
    },
    references: {
      "ref-pg-index-types": {
        title: "Tài liệu PostgreSQL: Các loại Index (B-Tree, Hash, GiST, GIN, BRIN)",
        note: "So sánh các toán tử được hỗ trợ (`=`, `<`, `<=`, `>`, `>=`) giữa B-Tree và Hash index trong PostgreSQL.",
      },
      "ref-ddia-ch3-btree": {
        title:
          "Designing Data-Intensive Applications — Chương 3: B-Trees & Hash Indexes",
        note: "Giải thích vì sao cấu trúc hash-index gặp khó với truy vấn khoảng trong khi B-Tree giữ khóa sắp xếp trên đĩa.",
      },
    },
  },

  // =========================================================================
  // 28. ACID Transactions
  // =========================================================================
  "t4-28-acid-transactions": {
    title: "Transaction ACID",
    subtitle:
      "Write-Ahead Logging, UNDO rollback và khôi phục sự cố ARIES REDO",
    summary:
      "Phân tích cách Atomicity, Consistency, Isolation và Durability bảo vệ các thay đổi trạng thái nhiều bước trước sự cố mất điện giữa chừng bằng Write-Ahead Logging (WAL) tuần tự và khôi phục ARIES UNDO/REDO.",
    learningObjectives: [
      "Định nghĩa Atomicity, Consistency, Isolation và Durability theo cơ chế lưu trữ cụ thể thay vì khẩu hiệu trừu tượng.",
      "Theo dõi cách nối tiếp Write-Ahead Log (`WAL`) và `fsync` trước `COMMIT` giúp commit nhanh mà không cần flush heap ngẫu nhiên tại chỗ.",
      "Phân biệt mất điện trước commit (rollback `ARIES UNDO`) với mất điện sau commit (phát lại `ARIES REDO`) trong việc bảo toàn bất biến sổ cái.",
    ],
    theorySections: {
      "acid-four-guarantees": {
        heading: "ACID đảm bảo điều gì dưới lỗi hệ thống và đồng thời",
        summary:
          "ACID biến các thao tác nhiều câu lệnh (như trừ tiền A và cộng tiền B) thành một chuyển trạng thái bền vững theo nguyên tắc được-cả-hoặc-không.",
        body: "Xét giao dịch chuyển $200 từ Tài khoản A ($500) sang Tài khoản B ($500) với bất biến toàn cục là `A + B = $1,000`. Atomicity đảm bảo hoặc cả thao tác trừ (-$200) lẫn cộng (+$200) cùng có hiệu lực, hoặc không thao tác nào xảy ra — kể cả khi mất điện giữa chừng. Consistency nghĩa là transaction đưa cơ sở dữ liệu từ một trạng thái bất biến hợp lệ (thỏa ràng buộc, trigger và tổng sổ cái) sang một trạng thái hợp lệ khác. Isolation đảm bảo các transaction đồng thời không làm hỏng trạng thái trung gian của nhau. Durability đảm bảo một khi engine đã trả `COMMIT` cho client, thay đổi đó sống sót qua mất điện hay sập tiến trình.",
        keyPoints: [
          "Atomicity nói về khả năng hủy bỏ / rollback khi sập (tất cả hoặc không có gì), không phải sự cô lập đồng thời (Isolation).",
          "Consistency phụ thuộc vào cả ràng buộc cơ sở dữ liệu (`CHECK`, `FOREIGN KEY`) lẫn logic transaction hợp lệ của ứng dụng.",
          "Durability đòi hỏi phải đẩy bản ghi log transaction xuống bộ nhớ bất biến (`fsync`) trước khi xác nhận `COMMIT`.",
        ],
      },
      "acid-wal-and-aries": {
        heading: "Write-Ahead Logging (WAL) và khôi phục sự cố ARIES",
        summary:
          "Ghi nối tuần tự vào WAL trước khi sửa các trang buffer bẩn giúp commit nhanh và khôi phục sau sự cố mang tính tất định.",
        body: "Flush các trang B-Tree và heap nằm rải rác trên đĩa ở mỗi lần `COMMIT` sẽ đánh sập thông lượng OLTP bởi I/O ngẫu nhiên. Thay vào đó, các engine quan hệ dùng Write-Ahead Logging (WAL): trước khi một trang bẩn được phép ghi xuống heap — và trước khi `COMMIT` thành công — engine ghi nối tiếp các bản ghi log (`DEBIT A -$200`, `CREDIT B +$200`, `COMMIT`) vào WAL rồi gọi `fsync()`. Nếu mất điện trước khi `COMMIT` xuống tới WAL, quá trình khôi phục chạy **ARIES UNDO** khi khởi động lại, hoàn tác các thay đổi dở dang (`$500 / $500`). Nếu mất điện sau `WAL fsync + COMMIT` nhưng trước khi các trang buffer bẩn trên RAM kịp xuống heap, quá trình khôi phục chạy **ARIES REDO**, phát lại các bản ghi WAL đã commit lên heap (`$300 / $700`).",
        keyPoints: [
          "Quy tắc WAL: bản ghi log mô tả thay đổi phải chạm lưu trữ ổn định trước khi trang dữ liệu bẩn tương ứng được flush, và bản ghi `COMMIT` phải `fsync` trước khi báo thành công.",
          "Sập trước `COMMIT`: UNDO đảo ngược các phần ghi chưa commit để giao dịch dở dang biến mất.",
          "Sập sau `WAL fsync + COMMIT`: REDO phát lại các thay đổi đã commit để dữ liệu đã xác nhận không bao giờ mất.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Ghi nối Write-Ahead Log",
        "Sập trước Commit (UNDO)",
        "Sập sau WAL fsync + COMMIT (REDO)",
      ],
      challengeTargetSummary:
        "Xác nhận khôi phục ARIES REDO bảo toàn bất biến sổ cái $1,000 đã commit",
    },
    guidedSteps: {
      "acid-step-1": {
        title: "Quan sát Normal Commit sạch sẽ",
        instruction:
          "Nhấn 'Normal Commit' để xem chuỗi WAL khỏe mạnh cho TX-77 chuyển $200 từ Tài khoản A sang Tài khoản B.",
        recommendedAction:
          "Nhấn 'Normal Commit' rồi kiểm tra WAL Record State và Final Balances.",
        observationPrompt:
          "Lưu ý WAL ghi tuần tự DEBIT A -$200, CREDIT B +$200 và COMMIT, đưa A = $300 và B = $700 (Tổng $1,000).",
      },
      "acid-step-2": {
        title: "Tiêm lỗi sập trước COMMIT (Atomicity / UNDO)",
        instruction:
          "Nhấn 'Crash Before COMMIT (Debit Only)' để mô phỏng mất điện sau khi trừ Tài khoản A nhưng trước khi Tài khoản B hoặc COMMIT kịp vào WAL.",
        recommendedAction:
          "Chọn 'Crash Before COMMIT (Debit Only)' và kiểm tra Recovery Engine Action.",
        observationPrompt:
          "Vì chưa có bản ghi COMMIT trong WAL, ARIES UNDO hoàn tác phần trừ dở dang, khôi phục $500 / $500 và giữ nguyên tổng $1,000.",
      },
      "acid-step-3": {
        title: "Tiêm lỗi sập sau WAL fsync + COMMIT (Durability / REDO)",
        instruction:
          "Nhấn 'Crash After WAL fsync + COMMIT' để mô phỏng mất các trang heap bẩn trong RAM sau khi client đã nhận xác nhận COMMIT.",
        recommendedAction:
          "Chọn 'Crash After WAL fsync + COMMIT' và xác nhận khôi phục ARIES REDO.",
        observationPrompt:
          "Dù các trang heap bẩn trên RAM biến mất khi mất điện, bản ghi WAL COMMIT đã fsync cho phép ARIES REDO phát lại cả hai thao tác về $300 / $700.",
      },
    },
    experiments: {
      "acid-exp-atomicity-undo": {
        title: "Bảo toàn khỏi lỗi một phần nhờ UNDO",
        hypothesis:
          "Sập giữa chừng sau `DEBIT A -$200` mà chưa có bản ghi `COMMIT` sẽ hoàn tác Tài khoản A thay vì để lại $300 / $500 (tổng $800).",
        controlsToAdjust: [
          "Inject Power Crash -> Crash Before COMMIT (Debit Only)",
        ],
        expectedObservation:
          "Recovery Engine Action báo 'ARIES UNDO Rollback' và số dư trở lại $500 / $500 (Tổng $1,000).",
        takeaway:
          "Atomicity ngăn các giao dịch chuyển tiền áp dụng nửa vời tồn tại qua một lần khởi động lại bất ngờ.",
      },
      "acid-exp-durability-redo": {
        title: "Không mất dữ liệu sau COMMIT nhờ REDO",
        hypothesis:
          "Sập sau `WAL fsync + COMMIT` khi các trang heap vẫn còn bẩn trong RAM vẫn sẽ bảo toàn trạng thái cuối $300 / $700 sau khi khởi động lại.",
        controlsToAdjust: [
          "Inject Power Crash -> Crash After WAL fsync + COMMIT",
        ],
        expectedObservation:
          "Recovery Engine Action báo 'ARIES REDO Replay to Heap' và số dư cuối ổn định tại $300 / $700 (Tổng $1,000).",
        takeaway:
          "`WAL fsync` tuần tự mang lại cho cơ sở dữ liệu cả tính bền vững lẫn thông lượng commit cao mà không cần ép ghi heap ngẫu nhiên đồng bộ.",
      },
    },
    challenge: {
      title: "Xác nhận tính bền vững ARIES REDO",
      prompt:
        "Mô phỏng một sự cố mất điện SAU `WAL fsync + COMMIT` để xác nhận quá trình khôi phục ARIES REDO phát lại giao dịch chuyển tiền đã commit lên heap và bảo toàn bất biến sổ cái $1,000 ($300 / $700).",
      hints: [
        "Tìm cụm điều khiển 'Inject Power Crash' trong trình khám phá ACID Transfer.",
        "Nhấn 'Crash After WAL fsync + COMMIT'.",
      ],
      successMessage:
        "Đã xác nhận tính bền vững! ARIES REDO đã phát lại bản ghi WAL COMMIT được fsync lên heap, bảo toàn $300 / $700 và bất biến $1,000.",
    },
    nodeExplanations: {
      "wal-append-log": {
        label: "Write-Ahead Log (Đĩa tuần tự)",
        role: "Log tuần tự chỉ-ghi-thêm lưu ảnh thay đổi trước/sau cùng dấu mốc `COMMIT` / `ABORT` được flush bằng `fsync`.",
        healthyBehavior:
          "Hấp thụ các lượt ghi nối tuần tự nhanh chóng qua group commit, đóng vai trò nguồn chân lý duy nhất cho khôi phục sự cố và replication.",
        failureMode:
          "Tắt `synchronous_commit` hoặc `fsync` gây rủi ro mất các commit vừa xác nhận khi mất điện đột ngột; đầy đĩa WAL sẽ làm đứng toàn bộ thao tác ghi.",
        tuningTip:
          "Đặt WAL trên ổ NVMe riêng độ trễ thấp, tốc độ cao và tinh chỉnh `checkpoint_timeout` / `max_wal_size` để giới hạn thời gian khôi phục REDO.",
      },
      "buffer-pool-heap": {
        label: "Buffer Pool & Các trang Heap",
        role: "Bộ nhớ đệm RAM dễ bay hơi chứa các trang bảng/index 8KB được sửa tại chỗ và flush chậm xuống đĩa tại các checkpoint.",
        healthyBehavior:
          "Phục vụ đọc/ghi từ RAM ở tốc độ micro-giây trong khi các checkpoint định kỳ ghi bền các trang bẩn.",
        failureMode:
          "Các trang RAM bẩn chưa kịp flush sẽ biến mất khi sập — đó là lý do WAL REDO bắt buộc phải có để tái tạo trạng thái đã commit.",
        tuningTip:
          "Đặt kích thước `shared_buffers` (~25% RAM máy chủ trong PostgreSQL) và theo dõi các đỉnh ghi checkpoint để lượt flush nền không làm nghẽn độ trễ truy vấn.",
      },
    },
    quiz: {
      "acid-q1": {
        conceptTag: "wal-purpose",
        question:
          "Vì sao cơ sở dữ liệu ghi các thay đổi tuần tự vào Write-Ahead Log (WAL) trước khi sửa các trang heap ngẫu nhiên trên đĩa?",
        options: {
          a: {
            text: "Ghi nối log tuần tự kèm `fsync` nhanh hơn nhiều so với flush các trang B-Tree và heap rải rác trên mỗi lần `COMMIT`, mà vẫn đảm bảo bền vững khi sập.",
            whyWrong: undefined,
          },
          b: {
            text: "Vì các trang heap không thể lưu trên ổ SSD hay NVMe.",
            whyWrong:
              "Các trang heap vẫn lưu trên SSD/NVMe; flush ngẫu nhiên tại chỗ trên mỗi commit đơn giản là chậm hơn nhiều so với ghi WAL tuần tự.",
          },
          c: {
            text: "WAL thay thế hoàn toàn nhu cầu đánh index trên primary key.",
            whyWrong:
              "WAL đảm bảo tính bền vững và khôi phục, không phải đánh index truy vấn O(log N).",
          },
          d: {
            text: "WAL bỏ qua `fsync` hoàn toàn để các commit nằm thuần túy trong RAM dễ bay hơi.",
            whyWrong:
              "Tính bền vững bắt buộc phải `fsync` bản ghi WAL `COMMIT` xuống bộ nhớ bất biến.",
          },
        },
        explanation:
          "WAL tách rời độ trễ commit khỏi việc flush trang heap ngẫu nhiên: một lần ghi nối WAL tuần tự làm cho transaction bền vững, còn các trang heap bẩn trong RAM được flush bất đồng bộ tại các checkpoint.",
      },
      "acid-q2": {
        conceptTag: "aries-recovery",
        question:
          "Giả sử TX-77 ghi `DEBIT A -$200` vào WAL và làm bẩn trang buffer của Tài khoản A, sau đó mất điện TRƯỚC khi `CREDIT B +$200` hoặc `COMMIT` xảy ra. Quá trình khôi phục phải làm gì khi khởi động lại?",
        options: {
          a: {
            text: "Chạy ARIES REDO để ép Tài khoản B nhận +$200 cho đủ cặp.",
            whyWrong:
              "Transaction chưa hề commit, nên REDO tuyệt đối không được tự bịa ra một commit chưa hoàn tất.",
          },
          b: {
            text: "Chạy ARIES UNDO để hoàn tác `DEBIT A -$200`, khôi phục Tài khoản A về $500.",
            whyWrong: undefined,
          },
          c: {
            text: "Giữ Tài khoản A ở $300 và Tài khoản B ở $500.",
            whyWrong:
              "Để lại phần trừ dở dang vi phạm Atomicity và phá vỡ bất biến sổ cái $1,000.",
          },
          d: {
            text: "Xóa bảng và dựng lại từ cache trình duyệt của client.",
            whyWrong:
              "Cơ sở dữ liệu khôi phục tất định từ chính WAL của mình mà không liên hệ client.",
          },
        },
        explanation:
          "Các transaction chưa commit còn trong WAL tại thời điểm sập đều được hoàn tác qua UNDO để dữ liệu dở dang không bao giờ tồn tại.",
      },
      "acid-q3": {
        conceptTag: "durability",
        question:
          "Cơ sở dữ liệu trả về `COMMIT OK` sau khi `fsync` WAL, rồi sập sau đó 5 ms trước khi checkpoint kịp flush các trang heap bẩn. Điều gì xảy ra khi khởi động lại?",
        options: {
          a: {
            text: "Transaction đã commit bị mất vĩnh viễn vì các trang heap vẫn nằm trong RAM.",
            whyWrong:
              "Các transaction đã commit đã được ghi trong WAL được fsync và sẽ được khôi phục khi khởi động.",
          },
          b: {
            text: "ARIES REDO phát lại các bản ghi WAL đã commit từ checkpoint gần nhất lên heap, bảo toàn nguyên vẹn transaction.",
            whyWrong: undefined,
          },
          c: {
            text: "Client phải tự động gửi lại gói tin SQL `COMMIT`.",
            whyWrong:
              "Một khi `COMMIT` đã được xác nhận, tính Durability cấm việc làm mất transaction đó.",
          },
          d: {
            text: "Transaction bị coi là dirty read và bị hoàn tác.",
            whyWrong:
              "Một transaction đã commit trong WAL là bền vững và phải được làm lại (redo), không phải hoàn tác.",
          },
        },
        explanation:
          "Phát lại WAL xuôi chiều từ checkpoint gần nhất (REDO) đưa các trang heap bắt kịp toàn bộ các transaction đã commit.",
      },
      "acid-q4": {
        conceptTag: "acid-definitions",
        question:
          "Thuộc tính ACID nào bị vi phạm cụ thể nếu một ràng buộc `CHECK (balance >= 0)` bị lách qua hoặc một foreign key trỏ tới hàng cha không tồn tại?",
        options: {
          a: {
            text: "Durability",
            whyWrong:
              "Durability liên quan việc sống sót qua sự cố sau khi commit, không phải tính hợp lệ của bất biến.",
          },
          b: {
            text: "Consistency",
            whyWrong: undefined,
          },
          c: {
            text: "Connection Pooling",
            whyWrong:
              "Connection pooling là mẫu ghép kênh vận hành, không phải thuộc tính ACID.",
          },
          d: {
            text: "Replication Lag",
            whyWrong:
              "Replication lag là độ trễ của standby bất đồng bộ, không phải thuộc tính ACID.",
          },
        },
        explanation:
          "Consistency nghĩa là mọi transaction đã commit đều bảo toàn toàn bộ bất biến cơ sở dữ liệu, ràng buộc và quy tắc ở tầng ứng dụng đã định nghĩa.",
      },
      "acid-q5": {
        conceptTag: "fsync-tradeoff",
        question:
          "Vì sao đặt `synchronous_commit = off` (hoặc tắt `fsync`) làm tăng TPS trong benchmark nhưng lại đe dọa tính ACID Durability nghiêm ngặt?",
        options: {
          a: {
            text: "Nó trả `COMMIT OK` cho client trước khi bản ghi WAL được flush an toàn xuống đĩa bất biến, tạo khoảng thời gian sập khiến commit đã xác nhận bị biến mất.",
            whyWrong: undefined,
          },
          b: {
            text: "Nó ép mọi transaction phải chiếm khóa toàn bảng.",
            whyWrong:
              "Tắt flush đồng bộ làm giảm thời gian chờ chứ không thêm khóa toàn bảng.",
          },
          c: {
            text: "Nó tự động chuyển đổi các B-Tree index thành Hash index.",
            whyWrong: "Thiết lập flush WAL không thay đổi cấu trúc index.",
          },
          d: {
            text: "Nó loại bỏ nhu cầu dùng câu lệnh `BEGIN` và `COMMIT`.",
            whyWrong:
              "Transaction vẫn chạy `BEGIN`/`COMMIT`; chỉ có bước chờ flush đĩa đồng bộ là thay đổi.",
          },
        },
        explanation:
          "Bỏ qua bước flush WAL xuống đĩa đồng bộ giúp cắt độ trễ commit nhưng phá vỡ cam kết Durability nếu hệ điều hành sập hoặc mất điện trước khi buffer của kernel xuống tới đĩa.",
      },
    },
    realWorldUseCases: [
      {
        system: "PostgreSQL WAL & Checkpointer",
        scenario:
          "Ghi nối các bản ghi redo vào các phân đoạn `pg_wal` và flush bằng `fsync` trước khi xác nhận OLTP transaction, trong khi `checkpointer` giới hạn cửa sổ phát lại khi khôi phục sự cố.",
        whyItFits:
          "Duy trì hàng nghìn commit bền vững mỗi giây trong khi đảm bảo không mất bất kỳ hàng đã commit nào qua các lần khởi động lại máy chủ bất ngờ.",
      },
      {
        system: "Sổ cái ngân hàng lõi / quyết toán thanh toán",
        scenario:
          "Các thao tác chèn trừ tiền, cộng tiền, thu phí và khóa idempotency nhiều hàng chạy trong cùng một ACID transaction.",
        whyItFits:
          "Khôi phục sự cố hoặc hoàn tác giao dịch chuyển khoản dở dang qua UNDO hoặc phát lại giao dịch đã commit qua REDO, giữ số dư sổ cái chính xác tuyệt đối.",
      },
    ],
    tradeOffs: {
      pros: [
        "Đảm bảo tính nguyên tử tất-cả-hoặc-không-gì nghiêm ngặt và độ bền chống sập cho trạng thái đa hàng quan trọng.",
        "Ghi nối WAL tuần tự kèm group commit giữ các commit bền vững nhanh hơn nhiều so với flush trang đĩa ngẫu nhiên.",
      ],
      cons: [
        "`WAL fsync` đồng bộ áp một mức sàn độ trễ flush vật lý của đĩa/NVMe lên mỗi commit trừ khi được gom lô qua group commit.",
        "ACID phân tán xuyên các shard độc lập đòi hỏi two-phase commit (2PC) hoặc nhiều vòng consensus tốn kém.",
      ],
      useWhen:
        "Quản lý số dư tài chính, tồn kho, quyền lợi người dùng hoặc bất kỳ trạng thái nào mà cập nhật nửa vời hoặc mất commit là không thể chấp nhận.",
      avoidWhen:
        "Telemetry ngắn hạn khối lượng lớn, clickstream hoặc cache tạm có thể chấp nhận mất mát đôi chút để đổi lấy thông lượng cao hơn.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Trình trực quan mô hình hóa ngữ nghĩa UNDO/REDO kiểu ARIES đơn node bằng bất biến chuyển khoản hai tài khoản $1,000 kinh điển.",
        "Giả định tầng lưu trữ bên dưới tôn trọng rào cản `fsync` (không có write cache dễ bay hơi nói dối khi thiếu pin dự phòng).",
      ],
      limitations: [
        "Không mô tả thiết kế heap không ghi đè MVCC đặc thù của PostgreSQL (nơi các phiên bản tuple cũ giảm nhu cầu UNDO truyền thống, dựa vào trạng thái transaction `CLOG` + REDO WAL).",
        "Không mô phỏng two-phase commit phân tán (2PC) hay consensus đa vùng Raft/Paxos.",
      ],
      disclaimer:
        "Các engine thực tế khác nhau ở cách cài đặt undo vật lý (rollback segment của InnoDB so với hiển thị tuple MVCC của PostgreSQL), dù các đảm bảo Atomicity và Durability về mặt logic là tương đồng.",
    },
    references: {
      "ref-mohan-aries": {
        title:
          "ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging",
        note: "Bài báo kinh điển đặc tả cơ chế REDO vật-lý-logic và UNDO logic điều khiển bởi WAL khi khôi phục sự cố.",
      },
      "ref-pg-wal": {
        title: "Tài liệu PostgreSQL: Write-Ahead Logging (WAL)",
        note: "Giải thích các đảm bảo của PostgreSQL WAL, checkpoint và cơ chế khôi phục sự cố.",
      },
    },
  },

  // =========================================================================
  // 29. Transaction Isolation Levels
  // =========================================================================
  "t4-29-transaction-isolation-levels": {
    title: "Các mức cô lập Transaction (Isolation Levels)",
    subtitle:
      "Ngăn chặn Dirty Read, Non-Repeatable Read, Phantom và Lost Update",
    summary:
      "Khám phá bốn mức cô lập SQL chuẩn (Read Uncommitted, Read Committed, Repeatable Read và Serializable) và kiểm tra cách MVCC snapshot cùng phát hiện xung đột đánh đổi chi phí đồng thời để bảo vệ khỏi bất thường.",
    learningObjectives: [
      "Phân biệt các bất thường đồng thời Dirty Read, Non-Repeatable Read, Phantom Read và Lost Update / Write Skew.",
      "Đối chiếu snapshot cấp câu lệnh (`READ COMMITTED`) với snapshot đầu transaction (`REPEATABLE READ` / Snapshot Isolation).",
      "Giải thích vì sao `SERIALIZABLE` (qua SSI hoặc 2PL chặt) là cần thiết để loại bỏ bất thường Write Skew đa hàng tinh vi và vì sao phía gọi phải retry lỗi serialization.",
    ],
    theorySections: {
      "iso-anomalies-spectrum": {
        heading: "Các bất thường đồng thời dọc theo phổ mức cô lập",
        summary:
          "Các mức cô lập thấp hơn tăng thông lượng bằng cách giữ ít lock hoặc lấy snapshot mới hơn, nhưng khiến transaction dễ dính lỗi đan xen tinh vi.",
        body: "Khi các transaction đồng thời đọc và sửa dữ liệu chồng lấn, sự đan xen tạo ra bốn bất thường kinh điển. **Dirty Read** (`READ UNCOMMITTED`) xảy ra khi Tx B đọc phần ghi chưa commit từ Tx A mà sau đó Tx A lại rollback. **Non-Repeatable Read** (`READ COMMITTED`) xảy ra khi Tx A chạy `SELECT balance` hai lần và thấy một giá trị đã commit khác đi ở lần thứ hai vì Tx B đã commit một cập nhật ở giữa. **Phantom Read** xảy ra khi một truy vấn khoảng lặp lại trả về các hàng `INSERT` vừa được commit. Cuối cùng, **Lost Update / Write Skew** xảy ra khi hai transaction đọc cùng một trạng thái nền, tính toán các cập nhật xung đột mà không khóa hàng lẫn nhau, rồi ghi đè hoặc phá vỡ một bất biến.",
        keyPoints: [
          "`READ COMMITTED` (mặc định trong PostgreSQL) chặn Dirty Read qua snapshot cấp câu lệnh, nhưng cho phép Non-Repeatable Read, Phantom và Lost Update kiểu đọc-sửa-ghi.",
          "`REPEATABLE READ` đóng băng một MVCC snapshot xuyên suốt transaction tại truy vấn đầu tiên, chặn Non-Repeatable Read và (trong MVCC của PostgreSQL) cả Phantom Read, đồng thời bắt Lost Update cùng hàng bằng nguyên tắc người-commit-trước-thắng.",
          "`SERIALIZABLE` đảm bảo kết quả thực thi giống hệt như chạy từng transaction tuần tự nối tiếp nhau, chặn được cả Write Skew đa hàng.",
        ],
      },
      "iso-mvcc-and-ssi": {
        heading:
          "MVCC Snapshot, First-Committer-Wins và Retry lỗi Serialization",
        summary:
          "Các engine MVCC hiện đại tránh để người ghi chặn người đọc, thay vào đó phát hiện chu trình phụ thuộc đọc-ghi và hủy các commit xung đột để retry.",
        body: "Khác với Two-Phase Locking ngây thơ (nơi người ghi chặn người đọc bằng shared/exclusive lock), Multi-Version Concurrency Control (MVCC) giữ các phiên bản hàng cũ gắn mã ID transaction để người đọc không bao giờ chặn người ghi và người ghi không bao giờ chặn người đọc. Dưới `REPEATABLE READ` của PostgreSQL (Snapshot Isolation), nếu hai transaction cùng cập nhật đúng một hàng đồng thời, người commit thứ hai thất bại với `ERROR: could not serialize access due to concurrent update` (first-committer-wins). Dưới `SERIALIZABLE` (Serializable Snapshot Isolation, SSI), engine theo dõi thêm các predicate lock `SIREAD` xuyên qua các hàng rời rạc để hủy các chu trình đọc-ghi nguy hiểm, chẳng hạn hai bác sĩ cùng tắt trực đồng thời khi quy định bắt buộc phải có ít nhất một người trực.",
        keyPoints: [
          "Mức cô lập cao hơn dưới MVCC đánh đổi việc treo chờ lock lấy lỗi hủy serialization (`SQLSTATE 40001`).",
          "Ứng dụng dùng `REPEATABLE READ` hoặc `SERIALIZABLE` BẮT BUỘC phải cài đặt vòng lặp retry có giới hạn cho các lỗi serialization.",
          "Write Skew xuyên hai hàng *khác nhau* có thể lọt qua Snapshot Isolation (`REPEATABLE READ`) và đòi hỏi `SERIALIZABLE` hoặc khóa hàng tường minh.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Dirty Read (Read Uncommitted)",
        "Non-Repeatable Read (Read Committed)",
        "Snapshot Isolation (Repeatable Read+)",
      ],
      challengeTargetSummary:
        "Ngăn chặn bất thường Non-Repeatable Read bằng REPEATABLE READ hoặc SERIALIZABLE",
    },
    guidedSteps: {
      "iso-step-1": {
        title: "Quan sát Dirty Read dưới Read Uncommitted",
        instruction:
          "Đặt Isolation Level thành 'READ UNCOMMITTED' và Concurrent Anomaly Probe thành 'Dirty Read'.",
        recommendedAction:
          "Chọn 'READ UNCOMMITTED' + 'Dirty Read' và kiểm tra nhãn đỏ 'Anomaly Occurs!'.",
        observationPrompt:
          "Lưu ý rằng Tx B có thể thấy phần ghi chưa commit từ Tx A trước khi Tx A kịp commit — nếu A rollback, B đã hành động trên tiền ảo.",
      },
      "iso-step-2": {
        title: "Xem Non-Repeatable Read dưới Read Committed",
        instruction:
          "Nâng Isolation Level lên 'READ COMMITTED' và chuyển Concurrent Anomaly Probe sang 'Non Repeatable Read'.",
        recommendedAction:
          "Nhấn 'READ COMMITTED' rồi 'Non Repeatable Read' và đọc phần giải thích.",
        observationPrompt:
          "Dirty Read đã biến mất, nhưng snapshot cấp câu lệnh vẫn đọc lại các cập nhật mới đã commit giữa hai lần SELECT trong cùng một transaction.",
      },
      "iso-step-3": {
        title: "Chặn Non-Repeatable Read bằng Repeatable Read",
        instruction:
          "Nâng Isolation Level lên 'REPEATABLE READ' (hoặc 'SERIALIZABLE') trong khi vẫn giữ 'Non Repeatable Read' được chọn.",
        recommendedAction:
          "Nhấn 'REPEATABLE READ' và xác nhận nhãn xanh 'Anomaly Prevented'.",
        observationPrompt:
          "Chú ý cách snapshot phạm vi transaction đóng băng phần đọc tại thời điểm bắt đầu transaction để các SELECT lặp lại bên trong luôn nhất quán.",
      },
    },
    experiments: {
      "iso-exp-read-committed-gap": {
        title: "Những gì Read Committed mặc định của PostgreSQL cho phép",
        hypothesis:
          "Dưới `READ COMMITTED`, `dirty_read` sẽ bị chặn, trong khi `non_repeatable_read`, `phantom_read` và `lost_update` vẫn xảy ra.",
        controlsToAdjust: [
          "Isolation Level -> READ COMMITTED",
          "Lần lượt thử qua cả 4 Anomaly Probe",
        ],
        expectedObservation:
          "Chỉ `dirty_read` hiện 'Anomaly Prevented'; ba probe còn lại đều báo 'Anomaly Occurs!' với chi phí điều phối ở mức vừa phải.",
        takeaway:
          "`READ COMMITTED` mặc định không an toàn cho các bước kiểm tra số dư kiểu đọc-sửa-ghi nhiều bước trừ khi đi kèm câu lệnh SQL nguyên tử hoặc mức cô lập mạnh hơn.",
      },
      "iso-exp-repeatable-vs-serializable": {
        title: "Snapshot Isolation vs. chi phí Serializable",
        hypothesis:
          "Nâng mức cô lập từ `REPEATABLE READ` lên `SERIALIZABLE` giữ nguyên bảo vệ trên cả bốn probe đồng thời chuyển chi phí từ 'high' sang 'strict'.",
        controlsToAdjust: [
          "So sánh REPEATABLE READ vs. SERIALIZABLE trên Phantom Read và Lost Update",
        ],
        expectedObservation:
          "Cả hai đều chặn các bất thường đơn hàng/khoảng được liệt kê dưới MVCC, trong đó `SERIALIZABLE` bổ sung theo dõi chu trình predicate/`SIREAD` nghiêm ngặt.",
        takeaway:
          "Chọn `REPEATABLE READ` cho báo cáo đa truy vấn nhất quán và chọn `SERIALIZABLE` khi các bất biến liên hàng không thể khóa an toàn từng hàng riêng lẻ.",
      },
    },
    challenge: {
      title: "Chặn bất thường Non-Repeatable Read",
      prompt:
        "Chọn probe bất thường đồng thời 'Non Repeatable Read' và nâng SQL Isolation Level lên `REPEATABLE READ` hoặc `SERIALIZABLE` để transaction nhìn thấy một snapshot nhất quán.",
      hints: [
        "Đặt Concurrent Anomaly Probe thành 'Non Repeatable Read'.",
        "Đặt Isolation Level thành 'REPEATABLE READ' hoặc 'SERIALIZABLE'.",
      ],
      successMessage:
        "Đã chặn bất thường! Snapshot isolation phạm vi transaction đảm bảo cả hai lệnh SELECT bên trong transaction đọc đúng cùng một mốc nền đã commit.",
    },
    nodeExplanations: {
      "mvcc-snapshot-manager": {
        label: "Bộ điều phối MVCC Snapshot",
        role: "Cấp phát snapshot theo từng câu lệnh (`READ COMMITTED`) hoặc snapshot từ đầu transaction (`REPEATABLE READ+`) dựa trên mốc transaction ID đang hoạt động.",
        healthyBehavior:
          "Cho phép người đọc và người viết đồng thời tiến triển không chặn lẫn nhau trong khi ẩn đi các thay đổi chưa commit.",
        failureMode:
          "Các transaction rảnh rỗi kéo dài ghim chặt mốc snapshot cũ, chặn tiến trình dọn dẹp `VACUUM` và gây phình bảng.",
        tuningTip:
          "Thiết lập `idle_in_transaction_session_timeout` để hủy các transaction bị bỏ quên đang giữ mở snapshot.",
      },
      "conflict-detector": {
        label: "Bộ phát hiện xung đột SSI / First-Committer",
        role: "Theo dõi xung đột ghi-ghi và đọc-ghi predicate `SIREAD` để hủy các commit đồng thời mất an toàn dưới `REPEATABLE READ` và `SERIALIZABLE`.",
        healthyBehavior:
          "Từ chối gọn các commit xung đột bằng mã `SQLSTATE 40001` để phía gọi retry và bảo toàn bất biến nghiêm ngặt.",
        failureMode:
          "Nếu thiếu xử lý retry ở tầng ứng dụng, lỗi serialization sẽ lộ ra thành lỗi 500 bất ngờ cho người dùng cuối.",
        tuningTip:
          "Bọc các transaction `REPEATABLE READ` / `SERIALIZABLE` trong hàm retry có backoff lũy thừa dành riêng cho lỗi serialization `40001`.",
      },
    },
    quiz: {
      "iso-q1": {
        conceptTag: "read-committed",
        question:
          "Dưới `READ COMMITTED`, Transaction A chạy `SELECT balance FROM accounts WHERE id = 1` (thấy $500), Transaction B cập nhật id=1 thành $300 và commit, rồi A chạy lại đúng lệnh `SELECT` đó trong cùng transaction. A thấy gì?",
        options: {
          a: {
            text: "$500, vì `READ COMMITTED` đóng băng một snapshot duy nhất cho cả transaction.",
            whyWrong:
              "Đóng băng một snapshot cho toàn bộ transaction là `REPEATABLE READ`, không phải `READ COMMITTED`.",
          },
          b: {
            text: "$300, vì `READ COMMITTED` lấy một snapshot mới ở đầu mỗi câu lệnh SQL (một Non-Repeatable Read).",
            whyWrong: undefined,
          },
          c: {
            text: "Một lỗi deadlock lập tức giết Transaction A.",
            whyWrong:
              "Đọc và ghi đồng thời đơn giản dưới MVCC `READ COMMITTED` không gây deadlock.",
          },
          d: {
            text: "Một giá trị bẩn chưa commit trước khi Transaction B commit.",
            whyWrong:
              "`READ COMMITTED` chỉ cho thấy các phiên bản đã commit; ở đây B đã commit rồi.",
          },
        },
        explanation:
          "Ở `READ COMMITTED`, mỗi câu lệnh nhận một snapshot đã commit mới, nên cập nhật vừa commit của transaction khác sẽ hiện ra ngay giữa chừng transaction.",
      },
      "iso-q2": {
        conceptTag: "lost-update",
        question:
          "Hai request thanh toán đồng thời dưới `READ COMMITTED` cùng chạy `SELECT stock` (đọc được `1`), tính `1 - 1 = 0` trong code app, rồi chạy `UPDATE items SET stock = 0`. Cả hai thành công, bán ra 2 món từ 1 món trong kho. Bất thường nào đã xảy ra?",
        options: {
          a: {
            text: "Dirty Read",
            whyWrong:
              "Không transaction nào đọc dữ liệu chưa commit; cả hai đều đọc giá trị đã commit `1`.",
          },
          b: {
            text: "Lost Update (tranh chấp đọc-sửa-ghi)",
            whyWrong: undefined,
          },
          c: {
            text: "Hỏng WAL (WAL Corruption)",
            whyWrong:
              "Storage engine đã lưu bền cả hai câu SQL hợp lệ một cách sạch sẽ; lỗi nằm ở sự cô lập đồng thời.",
          },
          d: {
            text: "Xuyên thủng Cache (Cache Penetration)",
            whyWrong:
              "Cache penetration liên quan các truy vấn lặp cho khóa không tồn tại đi xuyên qua cache.",
          },
        },
        explanation:
          "Đọc một giá trị cũ vào bộ nhớ app rồi ghi đè mù quáng `stock = 0` làm mất lượt trừ đồng thời. Cách sửa gồm `UPDATE items SET stock = stock - 1 WHERE stock >= 1`, `REPEATABLE READ` (hủy người ghi sau) hoặc `SELECT ... FOR UPDATE`.",
      },
      "iso-q3": {
        conceptTag: "write-skew",
        question:
          "Quy định bệnh viện yêu cầu luôn có ít nhất 1 bác sĩ trực. Hai bác sĩ đồng thời truy vấn `SELECT count(*) FROM duty WHERE on_call = true` (cả hai đều thấy `2`), rồi mỗi người cập nhật *hàng riêng biệt của chính mình* (`UPDATE duty SET on_call = false WHERE doctor_id = X`). Dưới Snapshot Isolation (`REPEATABLE READ`), vì sao cả hai đều commit được và để lại 0 bác sĩ trực?",
        options: {
          a: {
            text: "Vì họ cập nhật hai hàng *khác nhau*, first-committer-wins thấy không có giao nhau ghi-ghi trên cùng hàng; ngăn chặn Write Skew này cần `SERIALIZABLE` (hoặc khóa chung predicate/bộ đếm).",
            whyWrong: undefined,
          },
          b: {
            text: "Vì `REPEATABLE READ` cho phép Dirty Read các hàng chưa commit.",
            whyWrong: "`REPEATABLE READ` ngăn chặn nghiêm ngặt Dirty Read.",
          },
          c: {
            text: "Vì PostgreSQL bỏ qua mệnh đề `WHERE` bên trong transaction.",
            whyWrong:
              "Cả hai câu cập nhật đều sửa đúng các hàng bác sĩ riêng biệt như dự định.",
          },
          d: {
            text: "Vì `WAL fsync` đã tự động bị tắt.",
            whyWrong:
              "Write skew vẫn xảy ra ngay cả khi bật đầy đủ tính bền vững.",
          },
        },
        explanation:
          "Snapshot Isolation phát hiện xung đột ghi-ghi trên *cùng* một hàng, không phát hiện trên các hàng rời rạc mà tính hợp lệ phụ thuộc vào một điều kiện đọc dùng chung — bất thường Write Skew kinh điển này đòi hỏi `SERIALIZABLE` (SSI).",
      },
      "iso-q4": {
        conceptTag: "serialization-retry",
        question:
          "Khi dùng PostgreSQL `SERIALIZABLE` hoặc `REPEATABLE READ`, ứng dụng phải làm gì nếu cơ sở dữ liệu ném ra `SQLSTATE 40001` (`could not serialize access`)?",
        options: {
          a: {
            text: "Bỏ qua lỗi và coi như transaction đã commit.",
            whyWrong:
              "Lỗi `40001` nghĩa là transaction đã bị engine hủy bỏ và rollback.",
          },
          b: {
            text: "Rollback gọn gàng và retry toàn bộ transaction từ `BEGIN` với backoff có jitter giới hạn.",
            whyWrong: undefined,
          },
          c: {
            text: "Hạ mức cơ sở dữ liệu xuống `READ UNCOMMITTED`.",
            whyWrong:
              "Hạ mức cô lập phá vỡ các bất biến an toàn mà bạn đang cần bảo vệ.",
          },
          d: {
            text: "Chỉ retry mỗi câu lệnh `COMMIT` cuối cùng mà không chạy lại các `SELECT`.",
            whyWrong:
              "Chạy lại `COMMIT` trên một transaction đã hủy là vô tác dụng/rollback; bạn phải đọc lại trạng thái mới từ `BEGIN`.",
          },
        },
        explanation:
          "Cơ chế phát hiện xung đột lạc quan/MVCC hủy gọn các phép đan xen mất an toàn để việc retry từ `BEGIN` đọc trạng thái mới đã commit và thành công.",
      },
      "iso-q5": {
        conceptTag: "ansi-critique",
        question:
          "Vì sao `REPEATABLE READ` dùng MVCC của PostgreSQL thực tế ngăn được Phantom Read dù bảng ANSI SQL 1992 kinh điển nói `REPEATABLE READ` có thể cho phép chúng?",
        options: {
          a: {
            text: "PostgreSQL cài đặt `REPEATABLE READ` thông qua Snapshot Isolation toàn transaction, ẩn mọi lệnh chèn đồng thời được commit sau khi snapshot bắt đầu.",
            whyWrong: undefined,
          },
          b: {
            text: "PostgreSQL cấm mọi câu lệnh `INSERT` bất cứ khi nào có một transaction `REPEATABLE READ` đang mở.",
            whyWrong:
              "Người ghi vẫn chạy tự do dưới MVCC; các hàng mới chèn đơn giản là không hiển thị với các snapshot cũ hơn.",
          },
          c: {
            text: "PostgreSQL âm thầm ánh xạ `REPEATABLE READ` sang `READ UNCOMMITTED`.",
            whyWrong:
              "PostgreSQL nâng `READ UNCOMMITTED` lên `READ COMMITTED`, không làm ngược lại.",
          },
          d: {
            text: "PostgreSQL lưu mọi bảng trong các Hash index đơn luồng.",
            whyWrong:
              "Quy tắc hiển thị của MVCC, chứ không phải Hash index, kiểm soát tính hiển thị của snapshot.",
          },
        },
        explanation:
          "Như Berenson và cộng sự (1995) đã phân tích, định nghĩa ANSI dựa trên lock không mô hình hóa chuẩn xác MVCC Snapshot Isolation — vốn chặn phantom một cách tự nhiên nhưng vẫn để lọt Write Skew.",
      },
    },
    realWorldUseCases: [
      {
        system: "PostgreSQL `REPEATABLE READ` cho báo cáo tài chính cuối tháng",
        scenario:
          "Tạo bảng cân đối kế toán nhiều truy vấn nhất quán trong khi các giao dịch thanh toán thực tế vẫn tiếp tục chèn và cập nhật hàng.",
        whyItFits:
          "Snapshot Isolation từ đầu transaction đảm bảo mọi truy vấn trong báo cáo nhìn thấy cùng một lát cắt thời gian đóng băng mà không chặn luồng ghi trực tiếp.",
      },
      {
        system: "CockroachDB / PostgreSQL SSI `SERIALIZABLE` chống đặt trùng chỗ",
        scenario:
          "Đặt phòng, xếp ca trực bác sĩ hoặc hạn mức tín dụng đa tài khoản nơi ràng buộc trải rộng trên nhiều hàng.",
        whyItFits:
          "Serializable Snapshot Isolation tự động hủy các chu trình Write Skew liên hàng khi kết hợp với retry idempotent từ phía gọi.",
      },
    ],
    tradeOffs: {
      pros: [
        "`READ COMMITTED` tối đa hóa mức độ đồng thời với tỷ lệ retry tối thiểu cho các thao tác đơn câu lệnh độc lập.",
        "`REPEATABLE READ` và `SERIALIZABLE` loại bỏ các race condition đọc/ghi nhiều bước tinh vi và Write Skew liên hàng.",
      ],
      cons: [
        "Các mức cô lập yếu hơn buộc kỹ sư phải tự suy luận thủ công về lost update và kết quả đọc đa truy vấn thiếu nhất quán.",
        "Mức cô lập mạnh hơn (`REPEATABLE READ` / `SERIALIZABLE`) sinh ra các lần hủy serialization `40001` đòi hỏi vòng lặp retry ở ứng dụng.",
      ],
      useWhen:
        "Dùng `READ COMMITTED` cho các câu lệnh nguyên tử đơn giản; dùng `REPEATABLE READ` cho tính nhất quán snapshot đa truy vấn; dùng `SERIALIZABLE` cho các bất biến đa hàng.",
      avoidWhen:
        "Bật `SERIALIZABLE` một cách mù quáng mà không cài đặt logic retry `40001` ở phía gọi hoặc không giới hạn thời lượng transaction.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Ma trận cô lập mô hình hóa ngữ nghĩa MVCC Snapshot Isolation kiểu PostgreSQL (nơi `REPEATABLE READ` chặn phantom qua snapshot, và `READ UNCOMMITTED` được minh họa theo khái niệm là cho phép dirty read).",
        "Giả định các transaction sống ngắn, không tạm dừng chờ tương tác người dùng bên trong `BEGIN ... COMMIT`.",
      ],
      limitations: [
        "Không đối chiếu cách cài đặt `REPEATABLE READ` dùng gap-locking của MySQL InnoDB với MVCC Snapshot Isolation của PostgreSQL.",
        "Trình trực quan gộp hành vi khái niệm của `lost_update` và `write_skew` mà không hiển thị đồ thị khóa `SIREAD` thô.",
      ],
      disclaimer:
        "Luôn kiểm tra đảm bảo cô lập chính xác của từng engine cơ sở dữ liệu cụ thể — đặc biệt giữa MySQL InnoDB, PostgreSQL và SQLite.",
    },
    references: {
      "ref-berenson-iso": {
        title: "A Critique of ANSI SQL Isolation Levels",
        note: "Bài báo kinh điển vạch ra các điểm mơ hồ trong định nghĩa cô lập ANSI SQL-92 và chuẩn hóa Snapshot Isolation cùng Write Skew.",
      },
      "ref-pg-iso": {
        title: "Tài liệu PostgreSQL: Transaction Isolation",
        note: "Đặc tả chính xác hành vi Read Committed, Repeatable Read (SI) và Serializable (SSI) trong PostgreSQL.",
      },
    },
  },

  // =========================================================================
  // 30. Database Connection Pooling
  // =========================================================================
  "t4-30-database-connection-pooling": {
    title: "Connection Pooling cho Cơ sở dữ liệu",
    subtitle:
      "Socket ghép kênh có giới hạn, bão kết nối và hàng đợi dưới tải bùng nổ",
    summary:
      "Mô phỏng cách một connection pool ở tầng ứng dụng đứng giữa các worker stateless và `pg-primary`, đồng thời khám phá vì sao cả pool quá nhỏ (đói hàng đợi) lẫn kết nối trực tiếp không giới hạn (sập CPU/RAM DB) đều phá hủy độ trễ p95.",
    learningObjectives: [
      "Tính trần thông lượng của một database pool có giới hạn bằng định luật Little (`Max RPS ≈ Pool Concurrency / Mean Query Time`).",
      "Giải thích vì sao mở một tiến trình backend TCP/TLS/xác thực riêng cho mỗi worker ứng dụng hay hàm serverless gây ra cạn kiệt bão kết nối.",
      "So sánh PgBouncer transaction pooling với session pooling và chẩn đoán bão hòa hàng đợi so với lỗi backend trong một topo DES trực tiếp.",
    ],
    theorySections: {
      "pool-cost-of-connections": {
        heading: "Vì sao kết nối cơ sở dữ liệu thô rất tốn kém",
        summary:
          "Mỗi kết nối cơ sở dữ liệu tiêu tốn nhiều RTT bắt tay, chi phí xác thực và một slot tiến trình/bộ nhớ backend riêng.",
        body: "Mở một kết nối cơ sở dữ liệu mới trên mỗi HTTP request tiêu tốn bắt tay TCP 3 bước, thương lượng TLS và xác thực SCRAM/mật khẩu trước khi một câu SQL nào kịp chạy. Tệ hơn, các engine như PostgreSQL fork hẳn một tiến trình OS backend riêng cho từng kết nối hoạt động — mỗi tiến trình giữ hàng megabyte bộ nhớ, mảng snapshot (`ProcArray`) và mục bảng lock. Khi 500 pod API tự động scale hoặc các serverless worker mỗi bên mở 20 kết nối trực tiếp (10.000 socket!), chi phí chuyển ngữ cảnh (context switching) và tranh chấp lock nghiền nát thông lượng DB ngay cả khi bản thân câu truy vấn rất ngắn.",
        keyPoints: [
          "Tái sử dụng các socket bền bỉ đã làm ấm loại bỏ độ trễ khởi tạo TCP + TLS + xác thực DB trên từng request.",
          "PostgreSQL chạy tốt nhất với một số lượng kết nối thực thi đồng thời tương đối nhỏ, có giới hạn (thường gần `2 × số nhân CPU + số đĩa`), chứ không phải hàng nghìn backend nhàn rỗi/cạnh tranh nhau.",
          "Một connection pooler (như PgBouncer hoặc pool nội tiến trình như HikariCP) xếp hàng gọn gàng các request dư thừa từ ứng dụng thay vì làm sập cơ sở dữ liệu.",
        ],
      },
      "pool-sizing-and-littles-law": {
        heading:
          "Định cỡ Pool, điểm gập hàng đợi và Transaction vs. Session Pooling",
        summary:
          "Định cỡ pool quá nhỏ tạo nút cổ chai hàng đợi nhân tạo; transaction pooling tối đa hóa khả năng tái sử dụng socket giữa các worker.",
        body: "Trong topo DES này, `app-pool` hỗ trợ tối đa 32 app worker đồng thời (4 ms xử lý), còn `pg-primary` chạy với pool concurrency mặc định là 4 và độ trễ truy vấn trung bình ~32 ms. Theo định luật Little, 4 kết nối DB hoạt động bão hòa ở mức `4 / 0.032s = 125 RPS`. Ở tốc độ đến mặc định `140 RPS`, request đến nhanh hơn tốc độ 4 slot DB có thể rút cạn: hàng đợi 24 slot của `pg-primary` bị lấp đầy, đẩy độ trễ p95 vượt xa 85 ms và gây nguy cơ rớt request. Tăng pool concurrency hợp lý (chẳng hạn lên 8–12 kết nối khi CPU DB còn tải được) nâng công suất lên 250–375 RPS và kéo p95 xuống mượt mà dưới 85 ms — trong khi ở mức 260 RPS, ngay cả các pool lớn hơn cũng cho thấy vì sao transaction pooling và tối ưu truy vấn là thiết yếu.",
        keyPoints: [
          "Session pooling giữ một kết nối DB trong suốt vòng đời TCP của client; Transaction pooling trả kết nối DB về pool ngay tại `COMMIT`/`ROLLBACK`.",
          "Ở chế độ transaction pooling, tránh trạng thái gắn với session (`SET LOCAL` dùng được, còn `SET` / `PREPARE` / `LISTEN` cần cẩn trọng).",
          "Luôn ghép connection pool với `acquireTimeout` và hàng đợi chờ có giới hạn để sự cố chậm DB phía dưới thất bại nhanh (fail fast) thay vì treo toàn bộ worker ứng dụng.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Pooled p95 <= 85ms",
    },
    guidedSteps: {
      "pool-step-1": {
        title: "Chẩn đoán bão hòa pool quá nhỏ ở 140 RPS",
        instruction:
          "Bắt đầu mô phỏng ở mức mặc định 140 RPS với pool concurrency của `pg-primary` = 4 và quan sát độ sâu hàng đợi cùng độ trễ p95 leo thang.",
        recommendedAction:
          "Chạy hơn 25 request ở 140 RPS với pool concurrency = 4 và kiểm tra mức sử dụng `pg-primary`.",
        observationPrompt:
          "Chú ý rằng `app-pool` (32 worker) nhận tải dễ dàng, nhưng 4 slot DB (trần ~125 RPS) bị bão hòa dưới 140 RPS, đẩy p95 vượt quá 85 ms.",
      },
      "pool-step-2": {
        title: "Chỉnh đúng cỡ Pool Concurrency cho DB",
        instruction:
          "Tăng Pool Concurrency (ví dụ lên 8 hoặc 12) ở mức 140 RPS để công suất `pg-primary` vượt tốc độ đến mà không làm đói worker.",
        recommendedAction:
          "Tăng Pool Concurrency trên 4, reset metric nếu cần và xác nhận p95 <= 85 ms với tỷ lệ lỗi <= 2%.",
        observationPrompt:
          "Xem cách khớp pool concurrency với nhu cầu truy vấn ổn định giải tỏa hàng đợi và kéo p95 xuống vùng ~45–60 ms.",
      },
      "pool-step-3": {
        title: "Thử tải bùng nổ 260 RPS và khôi phục sự cố sập",
        instruction:
          "Chuyển lưu lượng lên 260 RPS để quan sát bão hòa pool dưới tải cao, sau đó thử đánh sập và khôi phục `pg-primary`.",
        recommendedAction:
          "Thử 260 RPS và bật/tắt Node Crash trên `pg-primary`, sau đó khôi phục cấu hình khỏe mạnh để vượt qua thử thách.",
        observationPrompt:
          "Quan sát rằng làm sập `pg-primary` đánh gãy ngay mọi truy vấn qua pool, khẳng định vì sao pool bảo vệ giới hạn tài nguyên chứ không tự tạo dự phòng HA.",
      },
    },
    experiments: {
      "pool-exp-undersized-knee": {
        title: "Trần định luật Little ở Pool Size 4",
        hypothesis:
          "Ở 80 RPS (< công suất 125 RPS), pool size 4 sẽ giữ p95 <= 85 ms, trong khi 140 RPS (> công suất 125 RPS) sẽ làm bão hòa hàng đợi và vi phạm SLA 85 ms.",
        controlsToAdjust: [
          "Pool Concurrency -> 4",
          "So sánh RPS -> 80 vs. RPS -> 140",
        ],
        expectedObservation:
          "80 RPS chạy mượt với hàng đợi nông; 140 RPS lấp đầy hàng đợi của `pg-primary` và đẩy p95 vọt mạnh lên.",
        takeaway:
          "Định cỡ connection pool quá nhỏ tạo ra độ trễ và rớt gói nhân tạo ngay cả khi CPU cơ sở dữ liệu bên dưới vẫn còn dư tải.",
      },
      "pool-exp-headroom-260": {
        title: "Mở rộng Pool Concurrency cho đợt bùng nổ 260 RPS",
        hypothesis:
          "Ở 260 RPS (thời gian phục vụ DB ~32 ms đòi hỏi > 8.3 slot hoạt động), nâng Pool Concurrency lên 12+ sẽ hấp thụ đợt bùng nổ trong giới hạn SLA p95 85 ms.",
        controlsToAdjust: [
          "RPS -> 260",
          "Tăng Pool Concurrency từ 4 -> 12",
        ],
        expectedObservation:
          "Tỷ lệ lỗi từ tình trạng tràn hàng đợi giảm về gần 0% và p95 ổn định dưới 85 ms.",
        takeaway:
          "Đặt mục tiêu pool concurrency nhỉnh hơn `RPS × Mean_Query_Time` cộng biên dự phòng bùng nổ — đồng thời luôn nhớ phần cứng DB thực tế cuối cùng sẽ chạm tường CPU/IOPS nếu tăng vô hạn.",
      },
    },
    challenge: {
      title: "Giữ Pooled p95 <= 85 ms dưới tải",
      prompt:
        "Tinh chỉnh DB connection pool concurrency và/hoặc tốc độ request với mọi node khỏe mạnh để ít nhất 25 request hoàn tất với độ trễ p95 <= 85 ms và tỷ lệ lỗi <= 2%.",
      hints: [
        "Ở mức mặc định 140 RPS, pool size 4 chạm trần gần 125 RPS — hãy tăng Pool Concurrency lên 8 trở lên.",
        "Đảm bảo cả `app-pool` lẫn `pg-primary` đều không bị sập và nhấn reset metric sau khi đổi kích thước để xóa các độ trễ bão hòa hàng đợi cũ.",
      ],
      successMessage:
        "Đã đạt SLA của Pool! Các kết nối bền bỉ ghép kênh hấp thụ nhu cầu truy vấn mượt mà với p95 <= 85 ms và lỗi <= 2%.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Lưu lượng Ứng dụng",
        role: "Sinh các API request đồng thời ổn định ở mức RPS đã cấu hình với timeout phía client là 1400 ms.",
        healthyBehavior:
          "Nhận phản hồi p95 dưới 85 ms khi concurrency DB qua pool lớn hơn `RPS × query_time`.",
        failureMode:
          "Gặp lỗi rớt hàng đợi 503 hoặc timeout 1400 ms khi connection pool bị ứ đọng hoặc `pg-primary` bị sập.",
        tuningTip:
          "Áp dụng timeout ngắn ở phía client và bước lấy kết nối từ pool để cơ sở dữ liệu quá tải xả tải sớm thay vì làm treo các luồng ở biên.",
      },
      "app-pool": {
        label: "App Workers + Pooler",
        role: "Ghép kênh tối đa 32 worker ứng dụng đồng thời vào một tập hữu hạn các kết nối cơ sở dữ liệu bền bỉ đã xác thực sẵn.",
        healthyBehavior:
          "Tái sử dụng các socket DB ấm trong ~4 ms mà không phải trả chi phí bắt tay TCP/TLS/auth trên từng truy vấn, đệm mượt các đợt tăng tải ngắn.",
        failureMode:
          "Nếu hàng đợi lấy kết nối tăng không giới hạn và thiếu timeout, cả 32 worker ứng dụng đều đóng băng chờ socket DB (cạn kiệt luồng).",
        tuningTip:
          "Dùng PgBouncer ở chế độ `transaction` pooling trước PostgreSQL khi hàng trăm pod stateless hoặc hàm serverless dùng chung một DB.",
      },
      "pg-primary": {
        label: "PostgreSQL Primary",
        role: "Thực thi các câu truy vấn SQL qua các slot kết nối đang hoạt động (thời gian phục vụ trung bình ~32 ms) kèm hàng đợi chờ 24 slot.",
        healthyBehavior:
          "Xử lý truy vấn mượt mà khi số kết nối đồng thời khớp với năng lực nhân CPU / NVMe IOPS.",
        failureMode:
          "Quá ít slot gây xếp hàng nhân tạo; trong PostgreSQL thực tế, quá nhiều slot trực tiếp (hàng trăm/hàng nghìn) gây sập vì chuyển ngữ cảnh và tranh chấp khóa `ProcArray`.",
        tuningTip:
          "Giữ `max_connections` trực tiếp của PostgreSQL ở mức giới hạn chặt và dùng pooler thay vì để autoscaling ứng dụng nhân số lượng backend DB không kiểm soát.",
      },
    },
    quiz: {
      "pool-q1": {
        conceptTag: "connection-storm",
        question:
          "Một API tự động mở rộng từ 10 lên 120 pod Kubernetes, và mỗi pod cấu hình một pool cục bộ gồm 25 kết nối trực tiếp tới PostgreSQL (tổng `3.000` kết nối). Chuyện gì xảy ra khi lưu lượng tăng vọt?",
        options: {
          a: {
            text: "PostgreSQL chạy nhanh hơn 3.000 lần vì mỗi kết nối có nhân CPU riêng.",
            whyWrong:
              "Cơ sở dữ liệu có số nhân CPU hữu hạn (ví dụ 16–64); 3.000 tiến trình hoạt động sẽ làm quá tải bộ lập lịch OS và các bảng lock.",
          },
          b: {
            text: "PostgreSQL chạm ngưỡng từ chối `max_connections` hoặc sụp đổ dưới áp lực RAM theo tiến trình, chuyển ngữ cảnh và tranh chấp lock.",
            whyWrong: undefined,
          },
          c: {
            text: "PostgreSQL tự động biến các pool cục bộ của pod thành read replica.",
            whyWrong:
              "Pool phía client chỉ mở các phiên client; chúng không bao giờ tự cấp phát read replica.",
          },
          d: {
            text: "Các kết nối tự động bỏ qua ghi WAL khi có >1.000 socket kết nối.",
            whyWrong:
              "Số lượng kết nối không tắt tính bền vững của WAL.",
          },
        },
        explanation:
          "Mỗi kết nối PostgreSQL sinh ra một tiến trình backend tốn bộ nhớ và chi phí lock; đặt một transaction pooler tập trung (PgBouncer) giữa 120 pod và Postgres giúp ghép kênh hàng nghìn socket client nhàn rỗi vào ~50–100 socket server hoạt động.",
      },
      "pool-q2": {
        conceptTag: "pooling-modes",
        question:
          "**Transaction Pooling** của PgBouncer khác gì với **Session Pooling**?",
        options: {
          a: {
            text: "Session pooling gán một socket server cho suốt vòng đời TCP của client, trong khi Transaction pooling trả socket server về pool ngay khi `COMMIT`/`ROLLBACK`.",
            whyWrong: undefined,
          },
          b: {
            text: "Transaction pooling mở một lần bắt tay TCP + TLS hoàn toàn mới cho mỗi câu `SELECT`.",
            whyWrong:
              "Cả hai chế độ đều tái sử dụng các kết nối server bền bỉ đã xác thực sẵn.",
          },
          c: {
            text: "Session pooling vô hiệu hóa tính nguyên tử ACID xuyên các transaction nhiều câu lệnh.",
            whyWrong:
              "Cả hai chế độ đều bảo toàn ACID transaction; transaction pooling chỉ giữ slot server gắn với client trong lúc transaction đang hoạt động.",
          },
          d: {
            text: "Transaction pooling chỉ hoạt động với các NoSQL store.",
            whyWrong: "PgBouncer được xây dựng chuyên biệt cho PostgreSQL.",
          },
        },
        explanation:
          "Vì các web app dành phần lớn thời gian của một phiên TCP ở trạng thái nhàn rỗi giữa các HTTP request hoặc giữa các tính toán ở tầng app, việc trả socket DB ngay tại `COMMIT` giúp 50 kết nối DB phục vụ được hàng nghìn kết nối client.",
      },
      "pool-q3": {
        conceptTag: "littles-law",
        question:
          "Truy vấn SQL trung bình của bạn tốn `25 ms` (0.025 s) và connection pool có `10` kết nối server. QPS tối đa duy trì được xấp xỉ bao nhiêu trước khi hàng đợi phình vô hạn?",
        options: {
          a: {
            text: "40 QPS",
            whyWrong: "10 / 0.025 = 400 QPS, không phải 40 QPS.",
          },
          b: {
            text: "250 QPS",
            whyWrong:
              "10 × 25 = 250 là nhầm phép nhân với phép chia cho 0.025 giây.",
          },
          c: {
            text: "400 QPS",
            whyWrong: undefined,
          },
          d: {
            text: "4.000 QPS",
            whyWrong:
              "4.000 QPS sẽ đòi hỏi 100 slot đồng thời ở thời gian truy vấn 25 ms.",
          },
        },
        explanation:
          "Theo định luật Little (`Capacity = Concurrency / Mean_Service_Time`), `10 / 0.025s = 400 QPS`. Giữ dưới mức ~75–80% công suất (~300 QPS) giúp giữ độ trễ đuôi do xếp hàng ở mức thấp.",
      },
      "pool-q4": {
        conceptTag: "transaction-pooling-gotcha",
        question:
          "Mẫu SQL nào có thể hỏng một cách âm thầm khi bạn chuyển PgBouncer từ Session Pooling sang Transaction Pooling?",
        options: {
          a: {
            text: "Phụ thuộc vào trạng thái bền vững theo phiên như `SET search_path`, bảng tạm (temporary table) hoặc `LISTEN/NOTIFY` qua các transaction tách biệt.",
            whyWrong: undefined,
          },
          b: {
            text: "Chạy `BEGIN; UPDATE ...; INSERT ...; COMMIT;`.",
            whyWrong:
              "Một transaction đơn lẻ vẫn được ghim vào cùng một kết nối server từ `BEGIN` tới `COMMIT`.",
          },
          c: {
            text: "Dùng B-Tree index bên trong mệnh đề `WHERE`.",
            whyWrong:
              "Index là cấu trúc bảng phía server, độc lập với chế độ pooling.",
          },
          d: {
            text: "Dùng `SELECT ... FOR UPDATE` bên trong một khối transaction tường minh.",
            whyWrong:
              "Khóa hàng sống trong một transaction duy nhất, vốn vẫn gắn với một kết nối server cho tới `COMMIT`/`ROLLBACK`.",
          },
        },
        explanation:
          "Dưới Transaction Pooling, các transaction liên tiếp từ cùng một client có thể chạy trên các socket backend khác nhau, nên thiết lập cấp phiên hoặc bảng tạm sẽ bị rò rỉ hoặc biến mất trừ khi giới hạn phạm vi bằng `SET LOCAL`.",
      },
      "pool-q5": {
        conceptTag: "pool-timeouts",
        question:
          "Vì sao ứng dụng bắt buộc phải cấu hình một `pool_acquire_timeout` nghiêm ngặt (ví dụ 500 ms) trên connection pool?",
        options: {
          a: {
            text: "Để thất bại nhanh với lỗi 503 có kiểm soát khi DB quá tải, thay vì giam toàn bộ các worker thread của app vô thời hạn cho đến khi sập bộ nhớ hoặc liveness probe.",
            whyWrong: undefined,
          },
          b: {
            text: "Để ép PostgreSQL bỏ qua WAL `fsync` khi hàng đợi vượt quá 500 ms.",
            whyWrong:
              "Timeout ở pool phía client không làm thay đổi cấu hình bền vững WAL của server.",
          },
          c: {
            text: "Để chuyển mức cô lập `SERIALIZABLE` thành `READ UNCOMMITTED`.",
            whyWrong:
              "Timeout hủy các lời gọi đang chờ; chúng không bao giờ hạ cấp mức cô lập.",
          },
          d: {
            text: "Để loại bỏ nhu cầu đánh index cơ sở dữ liệu.",
            whyWrong:
              "Index giữ thời gian truy vấn nhanh; timeout giới hạn bán kính ảnh hưởng khi có sự cố.",
          },
        },
        explanation:
          "Hàng đợi có giới hạn kết hợp timeout chờ có giới hạn giúp cô lập sự cố chậm cơ sở dữ liệu để các endpoint khỏe mạnh hoặc circuit breaker xả bớt tải dư một cách êm đẹp.",
      },
    },
    realWorldUseCases: [
      {
        system: "PgBouncer trước PostgreSQL (Supabase, Heroku, GitLab)",
        scenario:
          "Hàng nghìn container API stateless và hàm serverless edge phát ra các SQL transaction ngắn theo từng đợt bùng nổ.",
        whyItFits:
          "Transaction pooling ghép kênh hàng nghìn socket TCP của client vào một pool nhỏ gọn, khớp với CPU gồm các backend PostgreSQL ấm.",
      },
      {
        system: "HikariCP / pgxpool (Pool nội tiến trình trong Microservices)",
        scenario:
          "Các pod dịch vụ JVM hoặc Go sống lâu duy trì các pool ấm có giới hạn trên từng instance để tránh độ trễ 3-hop TCP+TLS+auth trên mỗi request.",
        whyItFits:
          "Loại bỏ chi phí thiết lập kết nối trong khi chặn trần concurrency tối đa xuống DB trên mỗi pod.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ chi phí bắt tay TCP, TLS và xác thực cơ sở dữ liệu trên từng truy vấn.",
        "Bảo vệ CPU và bộ nhớ cơ sở dữ liệu khỏi cạn kiệt do bão kết nối trong khi hấp thụ các đợt tăng tải ngắn trong hàng đợi có giới hạn.",
      ],
      cons: [
        "Transaction pooling làm hỏng các tính năng gắn phiên (`TEMP TABLE`, `SET` cấp phiên, `LISTEN/NOTIFY`, các giao thức prepared-statement cũ thiếu hỗ trợ ở tầng giao thức).",
        "Định cỡ pool sai lệch sẽ hoặc làm đói thông lượng (quá nhỏ) hoặc làm quá tải nhân CPU DB (quá lớn).",
      ],
      useWhen:
        "Vận hành bất kỳ backend API bền bỉ, cụm microservice hay workload serverless nào kết nối vào cơ sở dữ liệu quan hệ nặng chi phí kết nối.",
      avoidWhen:
        "Không bao giờ bỏ pooling trong các web app đồng thời cao — chỉ bỏ qua transaction pooling cho các worker phiên dài đặc thù (`LISTEN/NOTIFY` hoặc tác vụ `COPY` lớn) bằng một pool chế độ session riêng biệt.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES coi độ trễ xử lý trung bình của `pg-primary` (~32 ms) là bất biến qua các cỡ pool 1..N trong phạm vi thanh trượt điều khiển.",
        "Giả định các truy vấn ngắn gọn, không có các phiên giữ kết nối nhàn rỗi lâu trong transaction.",
      ],
      limitations: [
        "Trong PostgreSQL thực tế, tăng `poolConcurrency` vượt xa ngưỡng bão hòa CPU/IOPS cuối cùng sẽ *làm suy giảm* độ trễ từng truy vấn do chuyển ngữ cảnh và tranh chấp lock — một đường cong hình chữ U chưa được mô hình hóa thành suy giảm ngược trong thanh trượt đơn giản hóa này.",
        "Không tách riêng chi phí bắt tay TCP/TLS ra khỏi phần xử lý của `app-pool`.",
      ],
      disclaimer:
        "Dùng mô hình DES để nắm chắc định luật Little và xếp hàng ở pool; trên production, hãy benchmark bằng thời lượng truy vấn thực tế và theo dõi `wait_time` so với mức sử dụng CPU DB.",
    },
    references: {
      "ref-pgbouncer-features": {
        title: "Tài liệu PgBouncer: Tính năng & Chế độ Pooling",
        note: "Định nghĩa ngữ nghĩa Session, Transaction và Statement pooling cùng mức độ tương thích tính năng SQL.",
      },
      "ref-pg-connections": {
        title:
          "Tài liệu PostgreSQL: Tiêu thụ tài nguyên & Thiết lập kết nối",
        note: "Tài liệu hóa `max_connections` và chi phí của tiến trình backend.",
      },
    },
  },

  // =========================================================================
  // 31. Optimistic vs Pessimistic Locking
  // =========================================================================
  "t4-31-optimistic-vs-pessimistic-locking": {
    title: "Khóa Lạc quan vs Khóa Bi quan (Optimistic vs Pessimistic Locking)",
    subtitle:
      "Kiểm tra phiên bản Compare-and-Swap vs. hàng đợi tuần tự hóa SELECT FOR UPDATE",
    summary:
      "Đối chiếu Kiểm soát đồng thời Lạc quan không khóa (`WHERE version = expected`) với Khóa hàng Bi quan (`SELECT ... FOR UPDATE`), và xem vì sao mức độ tranh chấp trên hàng nóng (hot-row contention) đảo ngược chiến lược đạt thông lượng cao hơn.",
    learningObjectives: [
      "Triển khai Optimistic Concurrency Control bằng cột phiên bản tăng đơn điệu hoặc ETag (`UPDATE ... SET qty = qty - 1, version = version + 1 WHERE id = $1 AND version = $2`).",
      "Giải thích vì sao Optimistic CAS vượt trội dưới mức tranh chấp thấp (không chặn người đọc, hợp quy trình người dùng nhiều bước) nhưng sụp đổ thành vòng xoáy retry trên các hàng nóng.",
      "Áp dụng Pessimistic `SELECT ... FOR UPDATE` (cùng thứ tự khóa nhất quán và `SKIP LOCKED`) để tuần tự hóa các cập nhật tranh chấp cao mà không lãng phí công retry.",
    ],
    theorySections: {
      "lock-optimistic-cas": {
        heading: "Optimistic Concurrency Control (Compare-and-Swap theo phiên bản)",
        summary:
          "Optimistic locking không chiếm khóa hàng nào lúc đọc, chỉ kiểm tra lúc commit xem có người ghi khác đã tăng phiên bản của hàng chưa.",
        body: "Optimistic Concurrency Control (OCC) giả định xung đột là hiếm gặp. Một worker đọc hàng cùng số nguyên `version` của nó (`SELECT qty, version FROM inventory WHERE sku = 'A1'`), thực thi logic nghiệp vụ hoặc thậm chí tạm dừng chờ người dùng xác nhận, rồi mới chạy một lệnh cập nhật có điều kiện: `UPDATE inventory SET qty = qty - 1, version = version + 1 WHERE sku = 'A1' AND version = $expected`. Nếu `rows_affected = 1`, commit thành công mà không bắt các luồng đọc đồng thời chờ lock nào. Nếu `rows_affected = 0`, một người ghi khác đã sửa hàng trước đó, nên phía gọi rollback và retry với phiên bản mới. Khi xung đột hiếm (tỷ lệ retry ~2%), thông lượng cao và deadlock là bất khả thi.",
        keyPoints: [
          "Đọc không bao giờ chặn ghi và ghi không bao giờ chặn đọc — lý tưởng cho biểu mẫu cộng tác, HTTP ETag và cập nhật ít tranh chấp.",
          "Không bao giờ giữ một transaction cơ sở dữ liệu mở xuyên qua thời gian suy nghĩ của người dùng; token phiên bản lạc quan hoạt động gọn gàng qua các HTTP request stateless.",
          "Dưới mức tranh chấp hàng nóng cao (flash sale, hàng đếm đơn lẻ), 50–80% commit lạc quan thất bại và phải retry, đốt CPU DB vào việc làm lại vô ích (retry thrash).",
        ],
      },
      "lock-pessimistic-2pl": {
        heading:
          "Pessimistic Locking (`SELECT ... FOR UPDATE`) và tránh Deadlock",
        summary:
          "Dưới tranh chấp hàng nóng nặng, chiếm exclusive row lock ngay từ đầu giúp tuần tự hóa người ghi gọn gàng vào hàng đợi 0%-abort.",
        body: "Pessimistic locking giả định xung đột dễ xảy ra và ngăn chặn ngay từ đầu qua Two-Phase Locking (`BEGIN; SELECT qty FROM inventory WHERE sku = 'A1' FOR UPDATE; ... UPDATE ...; COMMIT;`). Người ghi đầu tiên chiếm được exclusive row lock; những người ghi sau xếp hàng ngắn gọn bên trong bộ quản lý lock của cơ sở dữ liệu thay vì chạy việc suy đoán rồi lại bị hủy bỏ. Khi người giữ lock commit, người chờ tiếp theo tiến lên ngay với `0%` lãng phí CAS retry! Tuy nhiên, khóa bi quan đòi hỏi giữ transaction thật ngắn, tiềm ẩn rủi ro deadlock nếu hai transaction khóa nhiều hàng theo thứ tự ngược nhau (`A -> B` vs. `B -> A`), và có thể tinh chỉnh bằng `NOWAIT` hoặc `SKIP LOCKED` cho hàng đợi công việc.",
        keyPoints: [
          "Tranh chấp hàng nóng cao ưu ái Pessimistic `FOR UPDATE`: xếp hàng một lần thắng việc lặp lại thao tác đọc hỏng và retry.",
          "Luôn khóa các mục tiêu nhiều hàng theo một thứ tự chuẩn tất định (ví dụ sắp xếp theo `account_id ASC`) để ngăn deadlock AB–BA.",
          "Dùng `FOR UPDATE SKIP LOCKED` để xây dựng các hàng đợi worker thông lượng cao trên PostgreSQL nơi worker lấy ngay hàng chưa khóa tiếp theo mà không phải chờ.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Optimistic CAS tranh chấp thấp",
        "Xoáy retry tranh chấp cao",
        "Hàng đợi Pessimistic FOR UPDATE",
      ],
      challengeTargetSummary:
        "Chuyển sang khóa Pessimistic FOR UPDATE dưới mức tranh chấp hàng nóng cao",
    },
    guidedSteps: {
      "lock-step-1": {
        title: "Quan sát Optimistic bị xoáy retry dưới tranh chấp cao",
        instruction:
          "Bắt đầu ở trạng thái mặc định: Lock Strategy = 'Optimistic (version CAS)' và Hot-Row Contention = 'High'.",
        recommendedAction:
          "Kiểm tra Conflict / Abort Rate (68% CAS Retries) và Throughput Verdict.",
        observationPrompt:
          "Chú ý rằng 68% transaction lạc quan trượt bước kiểm tra version CAS và lãng phí công retry, cho ra nhãn 'Suboptimal Strategy'.",
      },
      "lock-step-2": {
        title: "So sánh hiệu quả Optimistic khi tranh chấp thấp",
        instruction:
          "Chuyển Hot-Row Contention sang 'Low' trong khi vẫn giữ chọn 'Optimistic (version CAS)'.",
        recommendedAction:
          "Nhấn mức tranh chấp 'Low' và quan sát Retry Rate cùng Reader Blocking.",
        observationPrompt:
          "Ở mức tranh chấp thấp, optimistic CAS giảm xuống còn ~2% retry với 0% chặn người đọc — được đánh dấu 'Optimal Match'.",
      },
      "lock-step-3": {
        title: "Chuyển sang Pessimistic FOR UPDATE dưới tranh chấp cao",
        instruction:
          "Đặt Hot-Row Contention về lại 'High' và chuyển Lock Strategy sang 'Pessimistic (SELECT ... FOR UPDATE)'.",
        recommendedAction:
          "Chọn tranh chấp 'High' rồi nhấn 'Pessimistic (SELECT ... FOR UPDATE)'.",
        observationPrompt:
          "Conflict / Abort Rate giảm về 0% (Serialized Lock Queue) và Throughput Verdict chuyển thành 'Optimal Match'.",
      },
    },
    experiments: {
      "lock-exp-crossover": {
        title: "Điểm giao cắt tranh chấp giữa OCC và 2PL",
        hypothesis:
          "Optimistic locking sẽ ghi nhận 'Optimal Match' ở mức tranh chấp Low và tụt xuống 'Suboptimal Strategy' (68% CAS retry) ở mức High, trong khi Pessimistic locking đảo ngược mô thức đó.",
        controlsToAdjust: [
          "Thử toàn bộ 4 tổ hợp của Lock Strategy (Optimistic / Pessimistic) × Contention (Low / High)",
        ],
        expectedObservation:
          "Tranh chấp thấp ưu ái Optimistic (đọc không khóa, 2% retry); Tranh chấp cao ưu ái Pessimistic (0% retry, hàng đợi row lock tuần tự).",
        takeaway:
          "Xác suất tranh chấp — chứ không phải cảm tính thiên vị — quyết định Optimistic CAS hay Pessimistic `FOR UPDATE` thắng thế.",
      },
      "lock-exp-reset-baseline": {
        title: "Xác minh mức tranh chấp Flash-Sale mặc định",
        hypothesis:
          "Reset trình khám phá sẽ khôi phục trạng thái mặc định tranh chấp flash-sale cao nơi Optimistic CAS chịu 68% xoáy retry.",
        controlsToAdjust: ["Nhấn nút Reset"],
        expectedObservation:
          "Chiến lược reset về Optimistic + High contention (68% CAS Retries), sẵn sàng cho việc thử nghiệm giảm nhẹ.",
        takeaway:
          "Trong các đợt flash sale hay mở bán SKU nóng, các lượt optimistic retry thiếu điều phối có thể biến một đỉnh tải 1x thành bão khuếch đại 3x lên DB.",
      },
    },
    challenge: {
      title: "Chấm dứt xoáy retry lạc quan trên hàng nóng",
      prompt:
        "Dưới mức tranh chấp hàng nóng High, chuyển chiến lược đồng thời từ Optimistic CAS sang khóa Pessimistic `SELECT ... FOR UPDATE` để loại bỏ các lượt CAS retry lãng phí.",
      hints: [
        "Đảm bảo Hot-Row Contention đang đặt ở 'High'.",
        "Chọn 'Pessimistic (SELECT ... FOR UPDATE)' trong mục Lock Strategy.",
      ],
      successMessage:
        "Tranh chấp đã ổn định! Pessimistic `FOR UPDATE` đã tuần tự hóa các cập nhật hàng nóng vào một hàng đợi khóa không hủy bỏ.",
    },
    nodeExplanations: {
      "optimistic-cas-handler": {
        label: "Luồng Optimistic Version CAS",
        role: "Đọc trạng thái hàng không dùng khóa và kiểm tra `WHERE version = expected` khi ghi, retry khi số hàng cập nhật bằng 0.",
        healthyBehavior:
          "Không có thời gian chờ lock và độ song song đọc cao bất cứ khi nào các lượt ghi đồng thời hiếm khi chạm cùng một hàng.",
        failureMode:
          "Rơi vào livelock / bão khuếch đại retry khi hàng chục worker cùng đua cập nhật một hàng nóng duy nhất đồng thời.",
        tuningTip:
          "Thêm backoff lũy thừa có jitter và trần số lần retry tối đa cho các vòng lặp lạc quan — hoặc tách mảnh/chia bộ đếm cho các hàng nóng.",
      },
      "pessimistic-lock-manager": {
        label: "Hàng đợi Pessimistic Row Lock (`FOR UPDATE`)",
        role: "Chiếm exclusive row lock ngay từ đầu bên trong `BEGIN ... COMMIT` để các luồng ghi xung đột chờ theo hàng đợi FIFO thay vì tự hủy.",
        healthyBehavior:
          "Đem lại tiến triển dự đoán được với 0% CAS retry trên các SKU tồn kho nóng hoặc hàng tài khoản khi transaction ngắn gọn.",
        failureMode:
          "Gây deadlock nếu các transaction chiếm nhiều khóa hàng theo thứ tự thiếu nhất quán, hoặc làm đói connection pool nếu giữ khóa qua các lời gọi HTTP ngoài chậm chạp.",
        tuningTip:
          "Đặt các lời gọi mạng bên ngoài *ra ngoài* transaction `FOR UPDATE`, sắp xếp các ID nhiều hàng nhất quán trước khi khóa và thiết lập `lock_timeout`.",
      },
    },
    quiz: {
      "lock-q1": {
        conceptTag: "optimistic-sql",
        question:
          "Mẫu SQL nào cài đặt đúng Optimistic Concurrency Control trên bảng `documents` có cột số nguyên `version`?",
        options: {
          a: {
            text: "`UPDATE documents SET body = $1, version = version + 1 WHERE id = $2 AND version = $3`, kiểm tra đúng 1 hàng đã được cập nhật.",
            whyWrong: undefined,
          },
          b: {
            text: "`SELECT * FROM documents WHERE id = $1 FOR UPDATE` theo sau là `SLEEP(5)` để chờ người dùng sửa.",
            whyWrong:
              "`FOR UPDATE` là khóa bi quan, và giữ khóa hàng DB trong lúc người dùng suy nghĩ sẽ làm cạn kiệt connection pool.",
          },
          c: {
            text: "`UPDATE documents SET body = $1 WHERE id = $2` mà không kiểm tra `version`.",
            whyWrong:
              "Bỏ qua `AND version = $3` sẽ âm thầm ghi đè các chỉnh sửa đồng thời (Lost Update).",
          },
          d: {
            text: "Xóa toàn bộ index và chuyển sang `READ UNCOMMITTED`.",
            whyWrong:
              "Không hành động nào trong số này cung cấp cơ chế phát hiện xung đột lạc quan theo phiên bản.",
          },
        },
        explanation:
          "Kiểm tra `WHERE id = $2 AND version = $3` đảm bảo nguyên tử rằng cập nhật thành công khi và chỉ khi chưa có người ghi nào khác tăng `version` kể từ lúc đọc.",
      },
      "lock-q2": {
        conceptTag: "contention-tradeoff",
        question:
          "Trong một đợt flash sale giày, 500 người mua mỗi giây cố gắng trừ `stock` trên *cùng một* hàng SKU duy nhất. Vì sao Pessimistic `SELECT ... FOR UPDATE` (hoặc `UPDATE ... WHERE stock > 0` nguyên tử trực tiếp) thắng Optimistic CAS?",
        options: {
          a: {
            text: "Optimistic CAS khiến 499 trong 500 người đọc đồng thời trượt kiểm tra version và phải retry lặp đi lặp lại, nhân tải DB lên nhiều lần, trong khi row lock xếp hàng người ghi gọn gàng với 0 lượt retry lãng phí.",
            whyWrong: undefined,
          },
          b: {
            text: "Optimistic CAS chỉ chạy trên cơ sở dữ liệu NoSQL và báo lỗi cú pháp trong SQL.",
            whyWrong:
              "`UPDATE ... WHERE version = ?` theo phiên bản là SQL chuẩn.",
          },
          c: {
            text: "Pessimistic `FOR UPDATE` chạy hoàn toàn trong bộ nhớ trình duyệt client mà không chạm tới DB.",
            whyWrong:
              "`FOR UPDATE` chiếm khóa bên trong bộ quản lý khóa của cơ sở dữ liệu.",
          },
          d: {
            text: "Khóa bi quan loại bỏ hoàn toàn nhu cầu gọi `COMMIT`.",
            whyWrong:
              "Các khóa hàng được giải phóng cụ thể tại thời điểm `COMMIT` hoặc `ROLLBACK`.",
          },
        },
        explanation:
          "Trên một hàng nóng chịu tranh chấp ghi cực đoan, vòng lặp retry lạc quan tạo ra khuếch đại đọc+ghi lãng phí khổng lồ; tuần tự hóa qua row lock hoặc lệnh trừ SQL nguyên tử tránh hoàn toàn công retry vô ích.",
      },
      "lock-q3": {
        conceptTag: "deadlock-prevention",
        question:
          "Giao dịch chuyển tiền 1 khóa Tài khoản `10` (`FOR UPDATE`) rồi định khóa Tài khoản `20`. Đồng thời, Giao dịch 2 khóa Tài khoản `20` rồi định khóa Tài khoản `10`. Chuyện gì xảy ra, và phòng tránh thế nào?",
        options: {
          a: {
            text: "Xảy ra deadlock AB–BA (DB hủy một transaction nạn nhân); phòng tránh bằng cách luôn khóa tài khoản theo thứ tự ID tăng dần chuẩn (`min(id)` trước `max(id)`).",
            whyWrong: undefined,
          },
          b: {
            text: "Cả hai giao dịch thành công nhanh gấp đôi nhờ chia sẻ khóa song song.",
            whyWrong:
              "Các exclusive lock `FOR UPDATE` chặn lẫn nhau tạo thành chu trình chứ không chạy song song.",
          },
          c: {
            text: "Chuyển cột từ B-Tree sang Hash index sẽ loại bỏ deadlock thứ tự khóa.",
            whyWrong:
              "Cấu trúc index không thay đổi thứ tự chiếm khóa đa hàng vòng tròn.",
          },
          d: {
            text: "Nâng `max_connections` lên 5.000 sẽ chấm dứt chờ khóa vòng tròn.",
            whyWrong:
              "Thêm kết nối làm hàng đợi chờ lock tệ hơn chứ không phá vỡ phụ thuộc vòng tròn.",
          },
        },
        explanation:
          "Thứ tự khóa nhất quán toàn cục (`SELECT ... WHERE id IN ($1, $2) ORDER BY id FOR UPDATE`) khiến các phụ thuộc khóa dạng chu trình trở nên bất khả thi về mặt toán học.",
      },
      "lock-q4": {
        conceptTag: "skip-locked",
        question:
          "Bạn đang xây dựng một hàng đợi background job trên PostgreSQL với 20 worker cùng poll bảng `jobs` đồng thời. Mệnh đề khóa bi quan nào ngăn các worker chặn lẫn nhau hoặc nhận trùng cùng một hàng đang chờ?",
        options: {
          a: {
            text: "`SELECT * FROM jobs WHERE status = 'pending' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`",
            whyWrong: undefined,
          },
          b: {
            text: "`SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED`",
            whyWrong:
              "Nhiều worker vẫn sẽ bốc trúng cùng một hàng đang chờ/chưa commit.",
          },
          c: {
            text: "`SELECT * FROM jobs WHERE status = 'pending' LIMIT 1` không có mệnh đề khóa nào.",
            whyWrong:
              "Cả 20 worker sẽ cùng đọc đúng hàng pending đầu bảng vào cùng một lúc.",
          },
          d: {
            text: "`LOCK TABLE jobs IN ACCESS EXCLUSIVE MODE` trên mỗi lần poll.",
            whyWrong:
              "Khóa toàn bảng tuần tự hóa cả 20 worker xuống còn đúng 1 worker chạy tại một thời điểm.",
          },
        },
        explanation:
          "`FOR UPDATE SKIP LOCKED` khóa nguyên tử hàng khả dụng đầu tiên chưa bị khóa và cho phép các worker đồng thời nhảy qua những hàng đang bị khóa để nhận ngay job kế tiếp.",
      },
      "lock-q5": {
        conceptTag: "anti-pattern",
        question:
          "Vì sao gọi một HTTP API cổng thanh toán bên ngoài (tốn 400–2.000 ms) *bên trong* khối `BEGIN ... SELECT FOR UPDATE ... COMMIT` là một anti-pattern nghiêm trọng trên production?",
        options: {
          a: {
            text: "Nó giam giữ cả khóa hàng lẫn một slot kết nối DB quý giá qua thao tác mạng I/O chậm chạp khó lường, làm đói các lưu lượng khác và có nguy cơ cạn kiệt pool.",
            whyWrong: undefined,
          },
          b: {
            text: "Không thể gọi HTTP API từ các ngôn ngữ hỗ trợ SQL.",
            whyWrong:
              "Code app gọi được HTTP API — sai lầm là giữ mở khóa DB và transaction trong lúc chờ chúng.",
          },
          c: {
            text: "Lời gọi HTTP ngoài tự động biến khóa bi quan thành ETag lạc quan.",
            whyWrong:
              "DB vẫn giữ chặt khóa hàng bi quan cho tới khi `COMMIT` hoặc `ROLLBACK`.",
          },
          d: {
            text: "Nó khiến các file `WAL` nén thành Hash index.",
            whyWrong: "File WAL không nén thành Hash index.",
          },
        },
        explanation:
          "Giữ các DB transaction thật cục bộ và nhanh chóng; dùng máy trạng thái idempotent (`PENDING -> AUTHORIZED -> CAPTURED` qua kiểm tra phiên bản lạc quan hoặc các transaction ngắn) bọc quanh các lời gọi HTTP bên ngoài.",
      },
    },
    realWorldUseCases: [
      {
        system: "Chỉnh sửa tài liệu GitHub / CMS (Optimistic ETag & cột Version)",
        scenario:
          "Nhiều người biên tập cùng mở một issue hoặc trang wiki, chỉnh sửa hàng phút qua HTTP stateless và gửi cập nhật kèm `version` / ETag ban đầu.",
        whyItFits:
          "Xung đột hiếm gặp và việc giữ khóa DB xuyên qua thời gian suy nghĩ của con người là bất khả thi, khiến CAS theo phiên bản trở thành lựa chọn lý tưởng.",
      },
      {
        system:
          "Chuyển khoản tài khoản nóng Ticketmaster / Ngân hàng (`FOR UPDATE` + khóa có thứ tự)",
        scenario:
          "Các lượt ghi đồng thời nhắm vào tài khoản chi trả merchant phổ biến hoặc tồn kho ghế giới hạn trong các đợt mở bán tải cao.",
        whyItFits:
          "Khóa hàng bi quan tuần tự hóa các cập nhật gọn gàng với 0 cơn bão retry khi transaction giữ dưới 10 ms và khóa các ID theo thứ tự tăng dần.",
      },
    ],
    tradeOffs: {
      pros: [
        "Optimistic locking mang lại thao tác đọc không khóa, không deadlock và quy trình HTTP nhiều bước an toàn dưới mức tranh chấp thấp.",
        "Pessimistic locking loại bỏ xoáy retry và CPU lãng phí dưới mức tranh chấp hàng nóng nặng.",
      ],
      cons: [
        "Optimistic locking lãng phí công việc và có nguy cơ bão retry/livelock khi nhiều người ghi cùng cập nhật một hàng đồng thời.",
        "Pessimistic locking tạo độ trễ chờ khóa, rủi ro deadlock trên cập nhật đa hàng và nguy hiểm giữ kết nối nếu transaction chạy I/O ngoài chậm.",
      ],
      useWhen:
        "Dùng Optimistic CAS cho các cập nhật ít tranh chấp và quy trình người dùng nhiều request; dùng Pessimistic `FOR UPDATE` cho các transaction ngắn tranh chấp cao hoặc hàng đợi job `SKIP LOCKED`.",
      avoidWhen:
        "Không bao giờ giữ khóa bi quan `FOR UPDATE` xuyên qua các lời gọi HTTP ngoài, và không bao giờ triển khai vòng lặp retry lạc quan thiếu tiết lưu trên các hàng nóng flash-sale.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Trình trực quan đối chiếu các kết quả xung đột đại diện cố định (2% CAS retry ở tranh chấp thấp vs. 68% ở tranh chấp cao; 0% retry với khóa tuần tự hóa).",
        "Giả định các DB transaction cục bộ ngắn, không có I/O mạng bên ngoài trong khối `FOR UPDATE`.",
      ],
      limitations: [
        "Không mô phỏng tường minh deadlock đa hàng AB–BA hay việc hủy do timeout chờ khóa PostgreSQL (`lock_timeout`).",
        "Trong thực tế, các mẫu lai (ví dụ lệnh SQL điều kiện trực tiếp `UPDATE ... SET balance = balance - $1 WHERE balance >= $1`) thường vượt trội cả đọc-rồi-CAS lẫn `SELECT FOR UPDATE` tường minh cho bộ đếm đơn hàng.",
      ],
      disclaimer:
        "Hãy đo tỷ lệ xung đột hàng thực tế (`deadlocks`, bộ đếm retry và thời lượng chờ lock) trong các bài test tải staging trước khi chốt mẫu khóa.",
    },
    references: {
      "ref-kung-robinson-occ": {
        title: "On Optimistic Methods for Concurrency Control",
        note: "Bài báo nền tảng định nghĩa ba pha đọc, kiểm tra hợp lệ và ghi của Optimistic Concurrency Control.",
      },
      "ref-pg-explicit-locking": {
        title:
          "Tài liệu PostgreSQL: Explicit Locking (Khóa cấp hàng, FOR UPDATE, SKIP LOCKED)",
        note: "Tài liệu tham khảo chính thống về khóa hàng trong PostgreSQL, phát hiện deadlock, `NOWAIT` và `SKIP LOCKED`.",
      },
    },
  },

  // =========================================================================
  // 32. Read Replicas
  // =========================================================================
  "t4-32-read-replicas": {
    title: "Bản sao đọc (Read Replicas)",
    subtitle:
      "Mở rộng thông lượng đọc qua truyền phát WAL bất đồng bộ và kiểm soát độ trễ replication",
    summary:
      "Mở rộng lưu lượng cơ sở dữ liệu thiên về đọc bằng cách định tuyến truy vấn đọc tới các replica nhận luồng WAL trong topo DES trực tiếp, đồng thời đánh giá đánh đổi nhất quán của độ trễ replication bất đồng bộ, đọc dữ liệu cũ (stale read) và định tuyến read-your-own-writes.",
    learningObjectives: [
      "Giải thích cách gửi WAL từ primary sang replica mở rộng công suất đọc theo chiều ngang trong khi công suất ghi trên một primary vẫn bị giới hạn.",
      "Đo lường cách `replicaLagMs` bất đồng bộ làm tăng xác suất stale read trên `pg-replica` so với đọc độ trễ bằng không trên `pg-primary`.",
      "Thiết kế chiến lược giảm thiểu — ghim phiên read-your-own-writes, rào cản chờ LSN và định tuyến dự phòng về primary — để bảo vệ tính đúng đắn cho người dùng.",
    ],
    theorySections: {
      "rep-wal-streaming-scaling": {
        heading: "Mở rộng đọc bằng truyền phát WAL bất đồng bộ",
        summary:
          "Read replica phát lại liên tục Write-Ahead Log của primary để truy vấn đọc giảm tải cho `pg-primary` mà không phá vỡ thứ tự commit đơn-người-ghi.",
        body: "Hầu hết các workload web đều thiên lệch mạnh về đọc (thường 80–95% `SELECT` so với 5–20% ghi). Thay vì nâng cấp dọc một máy primary khổng lồ mãi mãi, cơ sở dữ liệu truyền phát các bản ghi WAL đã commit từ `pg-primary` sang một hoặc nhiều node `pg-replica`. Thao tác ghi (`INSERT`, `UPDATE`, `DELETE`) vẫn phải đi duy nhất vào `pg-primary` để giữ một thứ tự commit toàn cục duy nhất, còn `lb-db` định tuyến phần lớn lưu lượng đọc qua các replica nhanh (trong preset này, `pg-replica` mang trọng số 3 với 8 slot đồng thời và độ trễ truy vấn ~14 ms so với trọng số 1 và 4 slot của `pg-primary`). Hãy nhớ giới hạn then chốt: read replica nhân lên thông lượng *đọc*, không phải thông lượng *ghi* — mọi replica vẫn phải áp dụng toàn bộ lượng ghi WAL từ primary.",
        keyPoints: [
          "Ghi luôn nhắm vào `pg-primary`; read replica chỉ nhận các truy vấn chỉ-đọc (`Hot Standby` trong PostgreSQL).",
          "Định tuyến có trọng số (`weight 3` trên `pg-replica`, `weight 1` trên `pg-primary`) chuyển phần lớn IOPS đọc ra khỏi primary.",
          "Thêm 10 read replica không làm tăng công suất ghi — thực tế, chi phí replication slot và các truy vấn kéo dài trên replica (`hot_standby_feedback`) còn có thể gây tải nhẹ ngược lại primary.",
        ],
      },
      "rep-lag-and-consistency": {
        heading:
          "Độ trễ Replication, Đọc dữ liệu cũ (Stale Read) và Read-Your-Own-Writes",
        summary:
          "Replication bất đồng bộ giúp primary commit nhanh, đánh đổi bằng độ trễ replication tạm thời và dữ liệu cũ trên các replica.",
        body: "Ép `pg-primary` phải chờ mọi replica flush xong WAL mới trả `COMMIT` (replication đồng bộ nghiêm ngặt qua tất cả replica) sẽ cộng thêm RTT mạng vào mọi lần ghi và làm giảm tính sẵn sàng nếu một replica rớt mạng. Do đó hầu hết hệ thống production dùng **replication bất đồng bộ**, commit ngay trên `pg-primary` rồi truyền phát WAL sau đó vài mili-giây. Khi nghẽn mạng, có đợt `UPDATE` hàng loạt bùng nổ hoặc tải `SELECT` nặng trên replica, `replicaLagMs` tăng vọt (ví dụ từ 20 ms lên 240 ms hoặc 1.000+ ms). Một người dùng vừa cập nhật hồ sơ trên `pg-primary` và tải lại trang trúng một `pg-replica` đang trễ có thể thoáng thấy dữ liệu cũ (vi phạm **read-your-own-writes**).",
        keyPoints: [
          "Trong mô hình DES này, xác suất đọc dữ liệu cũ tăng trực tiếp theo độ trễ replication hiệu dụng của `pg-replica` (`lagMs / 1000`, tối đa 95%).",
          "Giảm thiểu read-your-own-writes: định tuyến lượt đọc của người dùng đó về `pg-primary` trong một cửa sổ dính ngắn (ví dụ 2–5 giây) ngay sau khi họ ghi, hoặc truyền kèm WAL LSN của lần ghi để replica chờ phát lại kịp.",
          "Không bao giờ chạy kiểm tra số dư tài chính quan trọng hoặc kiểm tra idempotency trên một read replica đang trễ bất đồng bộ.",
        ],
      },
    },
    visualization: {
      accentMetricLabel: "Stale Reads <= 10",
    },
    guidedSteps: {
      "rep-step-1": {
        title: "Quan sát giảm tải có trọng số và độ trễ mặc định 240 ms",
        instruction:
          "Chạy mô phỏng ở mức mặc định 180 RPS với định tuyến `weighted_round_robin` và replica lag mặc định `240 ms`, để hơn 30 request hoàn tất.",
        recommendedAction:
          "Khởi chạy mô phỏng và theo dõi `pg-replica` hấp thụ 75% lượt đọc trong khi `staleReads` tăng đều.",
        observationPrompt:
          "Chú ý p95 giữ ở mức thấp (~40–55 ms) vì `pg-replica` có 8 slot nhanh, nhưng độ trễ 240 ms gây ra nhiều sự kiện `REPLICA_LAG_STALE_READ` (~24% lượt đọc trên replica).",
      },
      "rep-step-2": {
        title: "Giảm Replica Lag để giới hạn Stale Read",
        instruction:
          "Hạ Replica Lag Control từ 240 ms xuống <= 60 ms (ví dụ 20–40 ms) và reset metric để quan sát số lượt stale read rơi mạnh.",
        recommendedAction:
          "Giảm Replica Lag, nhấn Reset và để hơn 30 request hoàn tất trong khi theo dõi p95 <= 65 ms và Stale Reads <= 10.",
        observationPrompt:
          "Quan sát cách giữ độ trễ WAL replication chặt chẽ vẫn bảo toàn khả năng mở rộng đọc p95 dưới 65 ms trong khi giữ stale read gọn dưới mức <= 10.",
      },
      "rep-step-3": {
        title: "Đánh sập Replica và quan sát Primary bão hòa",
        instruction:
          "Bật Node Crash trên `pg-replica` ở mức 180 RPS (hoặc thử 320 RPS) để xem chuyện gì xảy ra khi toàn bộ lưu lượng đọc dồn ngược về `pg-primary`.",
        recommendedAction:
          "Đánh sập `pg-replica`, quan sát hàng đợi/p95 của `pg-primary` tăng vọt, rồi khôi phục `pg-replica`.",
        observationPrompt:
          "Vì `pg-primary` chỉ có 4 slot (trần thô ~180 RPS ở 22 ms), mất replica đẩy `pg-primary` đi thẳng tới điểm gập bão hòa.",
      },
    },
    experiments: {
      "rep-exp-lag-stale-rate": {
        title: "Độ trễ Replication vs. Tỷ lệ đọc dữ liệu cũ",
        hypothesis:
          "Tăng replica lag từ 40 ms lên 400+ ms sẽ nhân số `staleReads` quan sát được lên khoảng 10 lần trong cùng 50 request hoàn tất trong khi độ trễ truy vấn vẫn nhanh.",
        controlsToAdjust: [
          "RPS -> 180",
          "So sánh Replica Lag -> 40 ms vs. 400+ ms",
        ],
        expectedObservation:
          "p95 phản hồi trên `pg-replica` vẫn nhanh bất chấp độ trễ replication, minh họa rằng replication lag gây ra *sự cũ kỹ âm thầm của dữ liệu* chứ không phải phản hồi HTTP chậm.",
        takeaway:
          "Đừng bao giờ đánh giá sức khỏe replica chỉ qua độ trễ truy vấn — luôn cảnh báo theo độ trễ phát lại WAL tính bằng mili-giây và byte.",
      },
      "rep-exp-routing-strategy": {
        title: "Chiến lược định tuyến: Giảm tải có trọng số vs. Round Robin",
        hypothesis:
          "Chuyển `lb-db` từ `weighted_round_robin` (ưu tiên replica 3:1) sang `round_robin` (chia đều 1:1) ở 320 RPS sẽ làm quá tải `pg-primary` 4-slot vốn nhỏ hơn.",
        controlsToAdjust: [
          "RPS -> 320",
          "So sánh Routing Strategy -> weighted_round_robin vs. round_robin",
        ],
        expectedObservation:
          "Dưới `round_robin`, `pg-primary` nhận 160 RPS (~88% trần 181 RPS của nó), đẩy hàng đợi và độ trễ p95 cao hơn định tuyến trọng số 3:1.",
        takeaway:
          "Ưu tiên trọng số của bộ định tuyến đọc/ghi về phía các replica công suất lớn hơn, dành các slot của `pg-primary` cho thao tác ghi và đọc nhất quán nghiêm ngặt.",
      },
    },
    challenge: {
      title: "Mở rộng đọc với Stale Read có giới hạn",
      prompt:
        "Giữ cả `pg-primary` lẫn `pg-replica` khỏe mạnh và tinh chỉnh độ trễ replication cùng định tuyến để ít nhất 30 request hoàn tất với độ trễ p95 <= 65 ms và Stale Reads <= 10.",
      hints: [
        "Dùng thanh điều khiển Replica Lag để đưa độ trễ của `pg-replica` xuống dưới ~80 ms (mặc định 240 ms gây ra ~24% stale read).",
        "Giữ `weighted_round_robin` hoặc `least_connections` hoạt động và reset metric sau khi chỉnh lag để xóa các stale read trước đó.",
      ],
      successMessage:
        "Đã làm chủ mở rộng bằng Replica! Truyền phát WAL độ trễ thấp đã giảm tải lưu lượng đọc ở p95 <= 65 ms trong khi giữ stale read <= 10.",
    },
    nodeExplanations: {
      "client-edge": {
        label: "Hỗn hợp Đọc/Ghi",
        role: "Phát các request cơ sở dữ liệu ứng dụng ở mức RPS cấu hình với request timeout 1600 ms.",
        healthyBehavior:
          "Nhận phản hồi p95 dưới 65 ms với rất ít bất thường stale-read khi độ trễ replica được giới hạn chặt.",
        failureMode:
          "Thấy trạng thái UI cũ ngay sau khi ghi (gãy read-your-own-writes) khi lag tăng vọt, hoặc timeout nếu `pg-primary` bị bão hòa.",
        tuningTip:
          "Gắn cho phiên người dùng một cookie ghim primary ngắn sau khi ghi (`read_from_primary_until`) để đảm bảo read-your-own-writes.",
      },
      "lb-db": {
        label: "Bộ định tuyến Đọc/Ghi",
        role: "Phân phối lưu lượng truy vấn đến qua `pg-primary` (weight 1) và `pg-replica` (weight 3) theo chiến lược định tuyến đang bật.",
        healthyBehavior:
          "Điều hướng phần lớn tải đọc sang `pg-replica` trong khi bảo vệ `pg-primary` cho thao tác ghi và đọc nhất quán mạnh.",
        failureMode:
          "`round_robin` chia đều ở RPS cao đẩy quá nhiều tải đọc lên `pg-primary`, làm thu hẹp khoảng dự phòng cho việc ghi.",
        tuningTip:
          "Định tuyến các thao tác ghi và đọc quan trọng (`SELECT ... FOR UPDATE`, kiểm tra xác thực/số dư) nghiêm ngặt về `pg-primary`, và chỉ gửi các lượt đọc chấp nhận trễ sang replica.",
      },
      "pg-primary": {
        label: "Primary DB (R/W)",
        role: "Node đọc-ghi có thẩm quyền (4 slot, độ trễ trung bình ~22 ms, lag 0 ms) thực hiện commit transaction và truyền phát WAL sang các replica.",
        healthyBehavior:
          "Duy trì độ trễ replication bằng 0 (trạng thái mới nhất chính xác) và phục vụ ghi gọn gàng khi các replica hấp thụ các đợt tăng tải đọc.",
        failureMode:
          "Trở thành nút cổ chai ghi đơn lẻ hoặc bão hòa vì đọc nếu `pg-replica` sập và toàn bộ lưu lượng dồn ngược về primary.",
        tuningTip:
          "Theo dõi CPU primary, tốc độ sinh WAL và dung lượng giữ lại của replication slot để các truy vấn chạy lâu trên replica không làm kẹt tiến trình vacuum trên primary.",
      },
      "pg-replica": {
        label: "Read Replica",
        role: "Standby chỉ-đọc (8 slot, độ trễ trung bình ~14 ms) liên tục phát lại WAL từ `pg-primary` với `replicaLagMs` cấu hình được.",
        healthyBehavior:
          "Hấp thụ 75% lưu lượng đọc nhanh chóng với lag thấp (<50 ms) và rất ít stale read.",
        failureMode:
          "Độ trễ replication cao (>200 ms) âm thầm phục vụ các hàng dữ liệu lỗi thời; sập replica làm đổ toàn bộ tải đọc sang `pg-primary`.",
        tuningTip:
          "Thất bại nhanh hoặc tạm thời định tuyến các lượt đọc nhạy cảm độ trễ quay lại primary bất cứ khi nào replica lag vượt ngưỡng SLA (ví dụ >100 ms).",
      },
    },
    quiz: {
      "rep-q1": {
        conceptTag: "write-scaling-myth",
        question:
          "Ứng dụng của bạn đang gặp tình trạng thông lượng `INSERT` và `UPDATE` chậm, bão hòa CPU trên `pg-primary`. Thêm ba read replica bất đồng bộ có giải quyết được nút cổ chai ghi không?",
        options: {
          a: {
            text: "Không — thao tác ghi vẫn chỉ đi vào `pg-primary`, và mọi replica cũng phải phát lại toàn bộ luồng ghi WAL; mở rộng ghi đòi hỏi nâng cấp dọc, gom lô ghi hoặc sharding ngang.",
            whyWrong: undefined,
          },
          b: {
            text: "Có — mỗi read replica tự động nhận 25% số câu lệnh `INSERT` đến.",
            whyWrong:
              "Read replica đơn-leader là chỉ-đọc; ghi đa-leader kéo theo bài toán giải quyết xung đột phức tạp.",
          },
          c: {
            text: "Có — các replica tăng gấp đôi tốc độ `WAL fsync` trên `pg-primary`.",
            whyWrong:
              "Replica nhận luồng từ `pg-primary`; chúng không bao giờ làm tăng tốc `fsync` đĩa của primary.",
          },
          d: {
            text: "Có — vì read replica chuyển đổi các lượt ghi SQL thành các hash bucket NoSQL.",
            whyWrong:
              "Replica phát lại chính xác cùng các bản ghi WAL cho cùng schema quan hệ.",
          },
        },
        explanation:
          "Read replica mở rộng QPS *đọc* theo chiều ngang. Sự giải tỏa ghi duy nhất chúng mang lại là gián tiếp: giảm tải CPU của `SELECT` khỏi `pg-primary` để primary còn nhiều CPU hơn cho việc ghi.",
      },
      "rep-q2": {
        conceptTag: "read-your-own-writes",
        question:
          "Một người dùng cập nhật tiểu sử trên `pg-primary`, được chuyển hướng về trang hồ sơ và thấy lại tiểu sử *cũ* do `pg-replica` phục vụ 150 ms sau đó. Giải pháp kiến trúc gọn nhất là gì?",
        options: {
          a: {
            text: "Theo dõi timestamp ghi hoặc WAL LSN của người dùng đó và định tuyến các lượt đọc của chính họ về `pg-primary` (hoặc chờ LSN của replica bắt kịp) trong một cửa sổ ngắn sau khi họ ghi.",
            whyWrong: undefined,
          },
          b: {
            text: "Chuyển mức cô lập cơ sở dữ liệu trên `pg-replica` sang `READ UNCOMMITTED`.",
            whyWrong:
              "Nếu bản ghi WAL còn chưa tới `pg-replica`, đổi mức cô lập không thể đọc dữ liệu mà replica chưa có.",
          },
          c: {
            text: "Xóa toàn bộ B-Tree index khỏi `pg-primary`.",
            whyWrong:
              "Xóa index chỉ làm chậm truy vấn trên cả primary lẫn replica.",
          },
          d: {
            text: "Bắt tất cả 10 triệu người dùng hằng ngày phải chờ đồng bộ mọi replica phân tích trên toàn cầu.",
            whyWrong:
              "Commit đồng bộ toàn cầu qua mọi replica hủy hoại độ trễ ghi và tính sẵn sàng.",
          },
        },
        explanation:
          "Tính nhất quán read-your-own-writes chỉ ghim các lượt đọc kế tiếp ngay lập tức của *riêng người dùng vừa ghi* về `pg-primary` (hoặc một replica đã bắt kịp LSN), giữ 99% lưu lượng còn lại trên các replica nhanh.",
      },
      "rep-q3": {
        conceptTag: "sync-vs-async",
        question:
          "Rủi ro vận hành chính của việc cấu hình replication đồng bộ nghiêm ngặt (`synchronous_commit = remote_apply`) giữa một primary và một read replica duy nhất là gì?",
        options: {
          a: {
            text: "Nếu replica sập hoặc mất kết nối mạng, `pg-primary` sẽ chặn vô thời hạn mọi commit ghi cho tới khi replica quay lại (hy sinh tính sẵn sàng ghi).",
            whyWrong: undefined,
          },
          b: {
            text: "Tỷ lệ stale read trên replica tăng lên 100%.",
            whyWrong:
              "`remote_apply` đồng bộ loại bỏ stale read trên replica đó, đánh đổi bằng độ trễ và tính sẵn sàng.",
          },
          c: {
            text: "Replica ngừng tiếp nhận các câu truy vấn `SELECT`.",
            whyWrong:
              "Một replica đồng bộ chế độ hot-standby vẫn phục vụ các câu truy vấn `SELECT` bình thường.",
          },
          d: {
            text: "Cơ sở dữ liệu xóa ngay lập tức các file WAL của primary.",
            whyWrong:
              "Cả primary lẫn standby đồng bộ đều lưu bền WAL an toàn.",
          },
        },
        explanation:
          "Replication đồng bộ nghiêm ngặt ghép tính nhất quán mạnh / RPO bằng không với sự đánh đổi tính sẵn sàng theo định lý CAP: yêu cầu một ACK từ standby không thể liên lạc sẽ làm đứng toàn bộ luồng ghi primary trừ khi bạn có quorum (`ANY 1 (r1, r2)`).",
      },
      "rep-q4": {
        conceptTag: "replication-lag-causes",
        question:
          "Sự kiện đột ngột nào thường khiến `replicaLagMs` tăng vọt ngay cả khi đường truyền mạng giữa primary và replica rất nhanh?",
        options: {
          a: {
            text: "Một đợt `UPDATE`/`DELETE` hàng loạt khổng lồ trên `pg-primary` hoặc một câu `SELECT` phân tích chạy lâu trên `pg-replica` gây xung đột phát lại WAL.",
            whyWrong: undefined,
          },
          b: {
            text: "Thêm một Covering B-Tree index cho truy vấn đọc trên `pg-primary`.",
            whyWrong:
              "Covering index tăng tốc đọc mà không gây nghẽn phát lại kéo dài sau khi đã dựng xong.",
          },
          c: {
            text: "Giảm DNS TTL từ 300s xuống 60s.",
            whyWrong: "DNS TTL không ảnh hưởng tới việc phát lại luồng WAL.",
          },
          d: {
            text: "Bật PgBouncer transaction pooling trên các máy chủ app.",
            whyWrong:
              "Connection pooling giảm tải DB và không gây ra độ trễ phát lại WAL.",
          },
        },
        explanation:
          "Quá trình áp dụng WAL đơn luồng hoặc đang tranh chấp nặng trên replica sẽ tụt lại phía sau các lượt ghi song song trên primary khi gặp cập nhật hàng loạt hoặc xung đột vacuum/replay (`max_standby_streaming_delay`).",
      },
      "rep-q5": {
        conceptTag: "failover-risk",
        question:
          "Trong topo 1 primary + 1 replica, `pg-replica` hiện phục vụ 75% lưu lượng đọc trong khi `pg-primary` chạy ở 50% công suất. Chuyện gì xảy ra nếu `pg-replica` sập bất ngờ?",
        options: {
          a: {
            text: "Toàn bộ lưu lượng đọc đổ dồn sang `pg-primary`, đẩy nó vượt 100% công suất và gây tăng vọt độ trễ dây chuyền hoặc rớt 503 trừ khi có công suất dự phòng hoặc cache hấp thụ đợt tăng tải.",
            whyWrong: undefined,
          },
          b: {
            text: "Load balancer tự động thăng cấp replica đã sập thành một primary thứ hai.",
            whyWrong:
              "Một node đã sập không thể phục vụ lưu lượng hay được thăng cấp.",
          },
          c: {
            text: "Độ trễ trên primary tự động cải thiện thêm 75%.",
            whyWrong:
              "Nhận số truy vấn đọc gấp 4 lần làm tăng mức sử dụng tài nguyên và xếp hàng trên primary.",
          },
          d: {
            text: "Các request client nằm chờ âm thầm trong WAL cho tới khi một replica mới được cấp phát.",
            whyWrong:
              "WAL ghi lại các thay đổi lưu trữ, không xếp hàng các truy vấn HTTP/SQL đến.",
          },
        },
        explanation:
          "Đừng bao giờ phụ thuộc vào một read replica đơn lẻ với mức dự phòng primary/cache bằng không — hãy cấp phát ít nhất N+1 replica hoặc kết hợp Redis cache để mất một replica không đánh sập primary.",
      },
    },
    realWorldUseCases: [
      {
        system: "Amazon RDS / Aurora PostgreSQL Read Replicas",
        scenario:
          "Các trang thương mại điện tử định tuyến lượt duyệt danh mục và xem lịch sử đơn hàng sang nhiều replica trong khi ghi thanh toán vẫn nằm trên primary.",
        whyItFits:
          "Giảm tải gọn gàng 80–90% IOPS đọc trong khi cô lập các thay đổi tồn kho và thanh toán quan trọng trên một primary duy nhất.",
      },
      {
        system:
          "GitHub / Shopify Read-Your-Own-Writes Proxy (`pg_lsn` / Trilogy)",
        scenario:
          "Người dùng đăng bình luận hoặc cập nhật cài đặt repo thấy ngay thay đổi của chính mình bất chấp replication bất đồng bộ.",
        whyItFits:
          "Ghi lại timestamp/LSN ghi của primary vào phiên người dùng cho phép các lượt đọc tiếp theo kiểm tra độ tươi của replica hoặc ghim ngắn về primary.",
      },
    ],
    tradeOffs: {
      pros: [
        "Mở rộng workload thiên về đọc theo chiều ngang mà không cần giải quyết xung đột ghi đa-primary phức tạp.",
        "Cô lập các truy vấn đọc báo cáo/phân tích nặng khỏi độ trễ truy vấn OLTP trên primary, đồng thời cung cấp standby ấm cho failover.",
      ],
      cons: [
        "Replication bất đồng bộ phát sinh replication lag và stale read (vi phạm read-your-own-writes nếu thiếu ghim phiên).",
        "Không mở rộng được thông lượng ghi và thêm độ phức tạp vận hành failover (thăng cấp replica, cô lập primary cũ chống split-brain).",
      ],
      useWhen:
        "QPS đọc áp đảo ghi (>70% đọc) và phần lớn truy vấn chấp nhận được vài chục mili-giây nhất quán cuối cùng — hoặc có thể ghim người vừa ghi về primary.",
      avoidWhen:
        "Bản thân thông lượng ghi đã vượt công suất một primary đơn lẻ (hãy dùng sharding/partitioning) hoặc mọi lượt đọc đều đòi hỏi tính tuyến tính hóa nghiêm ngặt mà primary không đủ tải định tuyến.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình DES tính xác suất stale-read trên `pg-replica` bằng `min(0.95, effectiveLagMs / 1000)` và mô hình hóa `pg-primary` với độ trễ `0 ms`.",
        "Giả định các truy vấn chỉ-đọc có thể được `lb-db` tách riêng mà không mô hình hóa bộ phân tích cú pháp SQL đọc-vs-ghi tường minh.",
      ],
      limitations: [
        "Không mô phỏng hàng tồn byte WAL vật lý, phình bảng do vacuum bởi `hot_standby_feedback` hay thăng cấp primary tự động (failover Patroni/Raft).",
        "Không mô hình hóa RTT liên lục địa đa vùng nơi độ trễ replica bất đồng bộ vật lý nằm ở mức 70–200 ms.",
      ],
      disclaimer:
        "Số lượt stale-read mô phỏng phản ánh xác suất lag ngẫu nhiên trong mô hình DES; ứng dụng thực tế gặp độ cũ mang tính tất định đúng trong khoảng giữa lúc commit ghi và lúc WAL được áp dụng trên replica.",
    },
    references: {
      "ref-pg-hot-standby": {
        title:
          "Tài liệu PostgreSQL: Log-Shipping Standby Servers & Hot Standby",
        note: "Bao phủ truyền phát WAL bất đồng bộ/đồng bộ, truy vấn đọc hot standby và cơ chế xung đột replication.",
      },
      "ref-ddia-ch5": {
        title:
          "Designing Data-Intensive Applications — Chương 5: Replication",
        note: "Phân tích sâu về độ trễ replication đơn-leader, read-your-own-writes, monotonic reads và đánh đổi đồng bộ vs. bất đồng bộ.",
      },
    },
  },
};
