import type { GlossaryViOverlay } from "./types";

export const GLOSSARY_VI_OVERLAYS: Readonly<Record<string, GlossaryViOverlay>> = {
  rtt: {
    term: "Round-Trip Time (RTT — Thời gian khứ hồi)",
    definition:
      "Tổng thời gian trôi qua để một tín hiệu hoặc gói tin đi từ nguồn tới đích rồi quay trở lại nguồn.",
    analogyOrExample:
      "Một gói tin qua cáp quang từ New York tới London mất khoảng ~70ms RTT do tốc độ ánh sáng trong sợi thủy tinh (~200 km/ms).",
  },
  "dns-ttl": {
    term: "DNS Time-to-Live (TTL)",
    definition:
      "Khoảng thời gian tính bằng giây mà recursive resolver hoặc client được phép lưu cache một bản ghi DNS trước khi truy vấn lại authoritative nameserver.",
    analogyOrExample:
      "TTL thấp (30s) giúp chuyển đổi IP khi failover nhanh hơn nhưng làm tăng tải truy vấn lên authoritative DNS server.",
  },
  "tcp-handshake": {
    term: "Three-Way Handshake (Bắt tay 3 bước TCP)",
    definition:
      "Quá trình trao đổi thiết lập kết nối TCP (SYN -> SYN-ACK -> ACK) nhằm đồng bộ số thứ tự khởi tạo (sequence number) theo cả hai chiều trước khi truyền tải dữ liệu.",
    analogyOrExample:
      "Tiêu tốn trọn 1 RTT trước khi một HTTP request có thể được gửi đi trên một kết nối TCP mới khởi tạo (cold socket).",
  },
  "hol-blocking": {
    term: "Head-of-Line (HoL) Blocking (Nghẽn đầu hàng)",
    definition:
      "Độ trễ phát sinh khi một gói tin bị mất hoặc đến chậm ở đầu một luồng có thứ tự khiến các gói tin phía sau đã vào buffer chưa thể được giao cho ứng dụng.",
    analogyOrExample:
      "Chỉ một gói TCP bị rớt cũng làm đứng toàn bộ các luồng HTTP/2 ghép kênh (multiplexed) dùng chung socket đó; QUIC/HTTP/3 cô lập từng luồng trên UDP.",
  },
  "tls-handshake": {
    term: "TLS Handshake (Bắt tay TLS)",
    definition:
      "Quá trình thương lượng mật mã nhằm xác thực danh tính server qua chứng chỉ X.509 và suy dẫn khóa phiên đối xứng thông qua trao đổi khóa tạm thời (ephemeral key exchange).",
    analogyOrExample:
      "TLS 1.3 rút ngắn quá trình thiết lập mật mã từ 2 RTT (ở TLS 1.2) xuống còn 1 RTT.",
  },
  idempotency: {
    term: "Idempotency (Tính lũy đẳng)",
    definition:
      "Tính chất đảm bảo việc thực thi một thao tác nhiều lần tạo ra đúng cùng một trạng thái hệ thống như khi chỉ thực thi một lần.",
    analogyOrExample:
      "HTTP PUT và DELETE được thiết kế mang tính lũy đẳng; còn POST cần kèm idempotency key để tránh trừ tiền trùng lặp khi retry.",
  },
  sse: {
    term: "Server-Sent Events (SSE)",
    definition:
      "Giao thức truyền luồng một chiều từ server tới client trên HTTP tiêu chuẩn sử dụng định dạng `text/event-stream` với khả năng trình duyệt tự động kết nối lại.",
    analogyOrExample:
      "Thường dùng để stream token của AI và đẩy thông báo trực tiếp mà không cần sự phức tạp của kết nối hai chiều WebSocket.",
  },
  "vertical-scaling": {
    term: "Vertical Scaling (Scale Up — Mở rộng dọc)",
    definition:
      "Nâng cấp thêm nhân CPU, dung lượng RAM hoặc ổ NVMe IOPS nhanh hơn cho một máy chủ duy nhất thay vì bổ sung thêm nhiều instance.",
    analogyOrExample:
      "Đơn giản khi triển khai ban đầu vì không cần điều phối phân tán, nhưng nhanh chóng chạm trần chi phí phần cứng và giới hạn điểm lỗi đơn (single point of failure).",
  },
  "horizontal-scaling": {
    term: "Horizontal Scaling (Scale Out — Mở rộng ngang)",
    definition:
      "Chạy nhiều instance máy chủ độc lập phía sau router hoặc Load Balancer để thông lượng tổng thể tăng tỷ lệ theo số lượng instance.",
    analogyOrExample:
      "Đòi hỏi các app instance phải không lưu trạng thái (stateless) để bất kỳ replica nào cũng xử lý được mọi request gửi tới.",
  },
  "tail-latency": {
    term: "Tail Latency (Độ trễ đuôi p95 / p99)",
    definition:
      "Thời gian phản hồi ở các phân vị cao nhất mà 5% (p95) hoặc 1% (p99) request chậm nhất gặp phải, thay vì chỉ nhìn vào giá trị trung bình.",
    analogyOrExample:
      "Chỉ một backend bị khựng do GC (garbage collection) có thể giữ độ trễ trung bình vẫn bình thường ở mức 30ms trong khi đẩy p99 vượt quá 500ms.",
  },
  "health-check": {
    term: "Active Health Check (Kiểm tra sức khỏe chủ động)",
    definition:
      "Các gói thăm dò định kỳ do Load Balancer gửi đi để xác minh trạng thái sẵn sàng của backend trước khi loại bỏ node lỗi khỏi nhóm định tuyến.",
    analogyOrExample:
      "Ngưỡng lỗi liên tiếp (consecutive failure threshold) giúp tránh tình trạng bật/tắt liên tục (flapping) chỉ vì một gói tin trễ thoáng qua.",
  },
  "consistent-hashing": {
    term: "Consistent Hashing (Băm nhất quán)",
    definition:
      "Kỹ thuật phân mảnh ánh xạ cả các cache shard lẫn khóa dữ liệu lên một vòng tròn khép kín để khi thêm hoặc bớt một node chỉ có khoảng ~1/N khóa bị ánh xạ lại.",
    analogyOrExample:
      "Sử dụng các node ảo (virtual nodes / vnodes) giúp triệt tiêu hiện tượng hot shard khi số lượng máy chủ vật lý còn ít.",
  },
  "cooldown-window": {
    term: "Autoscaling Cooldown & Cold Start",
    definition:
      "Khoảng thời gian chờ tối thiểu giữa hai lần mở rộng/thu hẹp kết hợp cùng độ trễ kéo image và khởi động nóng (warmup) trước khi instance mới phục vụ traffic.",
    analogyOrExample:
      "Nếu thời gian cấp phát máy mất 60s mà không đặt cooldown, các đợt tăng tải đột ngột sẽ gây bật/tắt liên hoàn (thrashing) và lãng phí tài nguyên.",
  },
  "cache-hit-ratio": {
    term: "Cache Hit Ratio (Tỷ lệ trúng cache)",
    definition:
      "Tỷ lệ phần trăm các lượt tra cứu được đáp ứng trực tiếp từ cache mà không cần gọi xuống tầng lưu trữ gốc (origin) chậm hơn.",
    analogyOrExample:
      "Tỷ lệ hit giảm từ 98% xuống 90% sẽ làm lưu lượng đổ vào database gốc tăng gấp 5 lần (từ 2% miss lên 10% miss).",
  },
  "cache-aside": {
    term: "Cache-Aside (Lazy Loading)",
    definition:
      "Mô hình trong đó ứng dụng chủ động kiểm tra cache trước, nếu trượt (miss) sẽ truy vấn database gốc rồi mới nạp dữ liệu vào cache.",
    analogyOrExample:
      "Giúp hệ thống vẫn chịu được khi node cache gặp sự cố, dù các lượt miss lạnh ban đầu phải chịu thêm một bước mạng.",
  },
  "write-through": {
    term: "Write-Through Caching",
    definition:
      "Thao tác ghi cập nhật đồng bộ cả cache lẫn database nền trước khi trả về kết quả thành công cho bên gọi.",
    analogyOrExample:
      "Loại bỏ hoàn toàn dữ liệu cũ sau khi ghi nhưng đánh đổi bằng độ trễ thao tác ghi cao hơn.",
  },
  "write-back": {
    term: "Write-Back (Write-Behind) Caching",
    definition:
      "Thao tác ghi xác nhận ngay vào bộ nhớ cache tốc độ cao và xả bất đồng bộ xuống tầng lưu trữ bền vững ở thời điểm sau đó.",
    analogyOrExample:
      "Giảm mạnh độ trễ ghi p99 cho bộ đếm hoặc telemetry, nhưng dữ liệu bẩn trong buffer có thể bị mất nếu node sập đột ngột.",
  },
  "lru-lfu": {
    term: "LRU vs LFU Eviction (Đẩy dữ liệu LRU và LFU)",
    definition:
      "Các chính sách thay thế cache lựa chọn mục bị đẩy ra dựa theo thời gian nhàn rỗi lâu nhất (LRU) hoặc tần suất truy cập lịch sử thấp nhất (LFU).",
    analogyOrExample:
      "Các tác vụ quét lô (batch scan) chạy một lần dễ làm ô nhiễm cache LRU thuần túy, trong khi LFU bảo vệ tốt các khóa thường xuyên được truy cập.",
  },
  "cache-stampede": {
    term: "Cache Stampede (Thundering Herd)",
    definition:
      "Đợt bùng phát hàng loạt truy vấn đồng thời đổ vào origin xảy ra khi một khóa phổ biến hết hạn hoặc bị xóa cùng lúc trên nhiều worker.",
    analogyOrExample:
      "Được giảm thiểu bằng cách gộp request qua `singleflight`, thêm nhiễu ngẫu nhiên vào TTL (TTL jitter) hoặc làm mới sớm theo xác suất.",
  },
  "cache-penetration": {
    term: "Cache Penetration (Xuyên thủng cache)",
    definition:
      "Hiện tượng truy vấn liên tục các khóa không tồn tại khiến mọi request đều đi xuyên qua cache và đánh thẳng vào database.",
    analogyOrExample:
      "Khắc phục bằng Bloom Filter hoặc lưu giá trị rỗng (null sentinel) với TTL ngắn trong cache.",
  },
  acid: {
    term: "Thuộc tính ACID",
    definition:
      "Các đảm bảo của giao dịch database: Atomicity (tất cả hoặc không gì cả), Consistency (giữ vững ràng buộc hợp lệ), Isolation (an toàn khi đồng thời), Durability (bền vững sau sự cố nhờ WAL).",
    analogyOrExample:
      "Chuyển $100 giữa hai tài khoản dựa vào Atomicity và Durability của WAL để không bao giờ xảy ra trạng thái chuyển dở dang một nửa.",
  },
  wal: {
    term: "Write-Ahead Log (WAL)",
    definition:
      "Tệp nhật ký đĩa chỉ ghi nối đuôi tuần tự (append-only) lưu lại mọi thay đổi trạng thái trước khi áp dụng lên các trang dữ liệu chính, phục vụ khôi phục sau sự cố và sao chép (replication).",
    analogyOrExample:
      "Ghi nối tuần tự vào log nhanh hơn hàng bậc so với việc ghi ngẫu nhiên trực tiếp lên các trang B-Tree.",
  },
  "btree-index": {
    term: "Chỉ mục B-Tree (B-Tree Index)",
    definition:
      "Cấu trúc cây tìm kiếm đa nhánh tự cân bằng giữ các khóa được sắp xếp sẵn cho phép tra cứu điểm độ phức tạp O(log N) và quét dải tuần tự hiệu quả.",
    analogyOrExample:
      "Độ phân nhánh cao (~200–500 nhánh con/node) giúp đánh chỉ mục hàng triệu dòng chỉ trong 3–4 bước đọc đĩa hoặc buffer.",
  },
  "isolation-level": {
    term: "Transaction Isolation Level (Mức cô lập giao dịch)",
    definition:
      "Cam kết quy định những hiện tượng đọc/ghi đồng thời nào (Dirty Read, Non-Repeatable Read, Phantom Read, Write Skew) mà một giao dịch có thể gặp phải.",
    analogyOrExample:
      "Mức cô lập càng cao càng ngăn chặn được các lỗi tinh vi nhưng làm tăng tranh chấp khóa (lock contention) hoặc tỷ lệ hủy giao dịch do tuần tự hóa.",
  },
  "connection-pool": {
    term: "Database Connection Pool",
    definition:
      "Nhóm hữu hạn các kết nối socket tới database đã xác thực sẵn và được giữ bền bỉ để chia sẻ giữa các worker ứng dụng, tránh cạn kiệt kết nối khi tải tăng.",
    analogyOrExample:
      "Hàng trăm worker đi qua một pool giới hạn (ví dụ 20–50 socket) giúp ngăn database sập vì chuyển ngữ cảnh (context-switch) quá tải.",
  },
  "optimistic-locking": {
    term: "Optimistic Concurrency Control (Khóa lạc quan)",
    definition:
      "Giả định xung đột ít xảy ra: đọc phiên bản hoặc dấu thời gian mà không giữ khóa, rồi kiểm tra `WHERE version = expected` khi commit và thử lại nếu có xung đột.",
    analogyOrExample:
      "Hoạt động rất tốt khi tranh chấp thấp; nhưng sẽ trượt liên tục dưới áp lực cập nhật dồn dập vào cùng một dòng nóng (hot-row) nơi khóa bi quan thắng thế.",
  },
  "replica-lag": {
    term: "Replication Lag (Độ trễ sao chép)",
    definition:
      "Khoảng trễ từ lúc một thao tác ghi commit trên database primary cho tới khi các bản sao (replica) bất đồng bộ hoàn tất việc áp dụng bản ghi WAL đó.",
    analogyOrExample:
      "Gây ra tình trạng đọc phải dữ liệu cũ ngay sau khi ghi (read-after-write staleness) trừ khi phiên người dùng được ghim các lượt đọc gần nhất về primary.",
  },
  "message-queue": {
    term: "Message Queue (Hàng đợi thông điệp)",
    definition:
      "Thành phần trung gian bất đồng bộ theo cơ chế FIFO/đệm giúp tách rời producer và consumer để hấp thụ đột biến lưu lượng (load leveling) và chịu lỗi khi worker khởi động lại.",
    analogyOrExample:
      "Nếu lưu lượng thanh toán tăng gấp 5 lần, hàng đợi đơn hàng sẽ giữ các job lại để worker gửi email/PDF xử lý dần ở tốc độ ổn định an toàn.",
  },
  "pub-sub": {
    term: "Publish–Subscribe (Pub/Sub)",
    definition:
      "Mô hình truyền thông điệp nơi publisher phát sự kiện vào một topic và mọi nhóm subscriber độc lập đều nhận được bản sao riêng thay vì tranh giành từng thông điệp đơn lẻ.",
    analogyOrExample:
      "Một sự kiện OrderPlaced phát tán đồng thời tới các nhóm subscriber Billing, Inventory và Analytics.",
  },
  "kafka-partition": {
    term: "Log Partition (Phân mảnh log)",
    definition:
      "Chuỗi ghi nối đuôi bất biến có thứ tự bên trong một topic, đảm bảo thứ tự nghiêm ngặt trên từng partition và khả năng xử lý song song theo chiều ngang qua nhiều broker và consumer.",
    analogyOrExample:
      "Băm theo `order_id` đưa mọi sự kiện của đơn `order-42` vào Partition 2 để các cập nhật trạng thái luôn giữ đúng thứ tự.",
  },
  "consumer-group": {
    term: "Consumer Group & Offsets",
    definition:
      "Tập hợp các consumer phối hợp cùng đọc một topic, trong đó mỗi partition chỉ do tối đa một consumer trong nhóm đảm nhận và theo dõi tiến độ qua offset đã commit.",
    analogyOrExample:
      "Với 4 partition và 6 consumer trong cùng một nhóm, 4 consumer sẽ đọc mỗi người 1 partition còn 2 consumer còn lại ở trạng thái nhàn rỗi.",
  },
  "consumer-lag": {
    term: "Consumer Lag (Độ trễ tiêu thụ)",
    definition:
      "Độ chênh lệch offset giữa bản ghi mới nhất được đưa vào một partition (high-water mark) và offset mới nhất đã được consumer group commit.",
    analogyOrExample:
      "Nếu producer đang ở offset 12.400 và consumer đã commit ở 11.900, độ trễ consumer lag là 500 thông điệp.",
  },
  "delivery-semantics": {
    term: "Delivery Semantics (Ngữ nghĩa giao nhận)",
    definition:
      "Cam kết mô tả khả năng mất hoặc trùng lặp thông điệp khi gặp sự cố: at-most-once (có thể mất), at-least-once (có thể trùng), hoặc effectively-once trong phạm vi một pipeline giao dịch khép kín.",
    analogyOrExample:
      "Giao nhận at-least-once kết hợp với idempotency key ở phía consumer mang lại trạng thái đầu cuối an toàn mà không cần 2PC liên hệ thống.",
  },
  "dead-letter-queue": {
    term: "Dead Letter Queue (DLQ)",
    definition:
      "Hàng đợi cách ly chuyên tiếp nhận các thông điệp lỗi (poison-pill) đã vượt quá số lần thử gửi lại tối đa để chúng không làm tắc nghẽn các consumer khỏe mạnh.",
    analogyOrExample:
      "Một payload webhook sai định dạng thất bại 3 lần retry sẽ được chuyển sang `orders.dlq` để kiểm tra thay vì làm nghẹt hàng đợi chính.",
  },
  sharding: {
    term: "Horizontal Sharding (Phân mảnh ngang)",
    definition:
      "Chia nhỏ tập dữ liệu ra nhiều database instance độc lập (shard) dựa trên một khóa phân mảnh (partition key) để mở rộng dung lượng lưu trữ và thông lượng ghi theo chiều ngang.",
    analogyOrExample:
      "Chia bảng users theo `hash(user_id) % 8` giúp rải đều lượt ghi lên 8 primary, nhưng các câu lệnh JOIN xuyên shard sẽ trở thành truy vấn scatter-gather.",
  },
  "cap-theorem": {
    term: "CAP Theorem (Định lý CAP)",
    definition:
      "Trong một mạng bất đồng bộ có nguy cơ xảy ra phân mảnh mạng (P), một hệ lưu trữ dữ liệu phân tán buộc phải chọn giữa nhất quán tuyến tính (C — Consistency) và sẵn sàng toàn phần (A — Availability) khi phân mảnh xảy ra.",
    analogyOrExample:
      "Khi mạng bình thường không phân mảnh, hệ thống khỏe mạnh có thể đạt cả C và A; nhưng khi mạng bị chia cắt, hệ CP từ chối ghi ở nhánh thiểu số trong khi hệ AP chấp nhận ghi có nguy cơ sai lệch tạm thời.",
  },
  "pacelc-theorem": {
    term: "PACELC Theorem (Định lý PACELC)",
    definition:
      "Phần mở rộng của CAP: nếu có Phân mảnh (P), đánh đổi Availability (A) vs Consistency (C); Ngược lại (E — Else) trong vận hành bình thường, đánh đổi Độ trễ (L — Latency) vs Consistency (C).",
    analogyOrExample:
      "Hệ kiểu Dynamo (PA/EL) ưu tiên độ trễ thấp khi bình thường và tính sẵn sàng khi phân mảnh; hệ kiểu Spanner (PC/EC) ưu tiên nhất quán mạnh trong cả hai tình huống.",
  },
  "eventual-consistency": {
    term: "Eventual Consistency (Nhất quán sau cùng)",
    definition:
      "Đảm bảo nhất quán yếu quy định rằng nếu không có cập nhật mới nào tới một khóa, mọi bản sao cuối cùng sẽ hội tụ về cùng một giá trị — khác biệt hoàn toàn với mất dữ liệu vĩnh viễn.",
    analogyOrExample:
      "Các follower bất đồng bộ có thể trả về dữ liệu cũ trong 200ms sau khi ghi rồi hội tụ lại — khác với việc làm sập một primary không sao lưu dẫn đến mất hẳn dữ liệu.",
  },
  quorum: {
    term: "Read / Write Quorum (N, W, R)",
    definition:
      "Quy tắc sao chép yêu cầu tối thiểu W xác nhận cho mỗi lượt ghi và R phản hồi cho mỗi lượt đọc trên tổng N bản sao; thiết lập W + R > N đảm bảo tập đọc và tập ghi luôn giao nhau.",
    analogyOrExample:
      "Với N=3, W=2, R=2, chắc chắn có ít nhất một node trong nhóm R được hỏi đang giữ bản ghi mới nhất từ W.",
  },
  "two-phase-commit": {
    term: "Two-Phase Commit (2PC)",
    definition:
      "Giao thức cam kết nguyên tử sử dụng pha bỏ phiếu Prepare theo sau bởi quyết định Commit/Abort; đây là giao thức gây nghẽn (blocking) nếu coordinator sập sau khi các bên tham gia đã bỏ phiếu YES.",
    analogyOrExample:
      "Các bên tham gia phải giữ khóa dòng ở trạng thái PREPARED cho đến khi coordinator lỗi phục hồi hoặc có kỹ sư can thiệp.",
  },
  "api-gateway": {
    term: "API Gateway",
    definition:
      "Điểm vào reverse-proxy ở tầng biên đảm nhận xác thực, kết thúc TLS, giới hạn tốc độ (rate limiting), định tuyến request và chuyển đổi giao thức cho các microservice phía sau.",
    analogyOrExample:
      "Giúp tránh việc từng microservice phải tự cài đặt lại bước xác minh JWT và bộ giới hạn tốc độ Token Bucket.",
  },
  "service-discovery": {
    term: "Service Discovery (Khám phá dịch vụ)",
    definition:
      "Sổ đăng ký động ánh xạ tên dịch vụ logic tới các địa chỉ mạng đang khỏe mạnh thông qua heartbeat, health check và phân giải có cache theo TTL.",
    analogyOrExample:
      "Consul, Eureka hoặc Kubernetes CoreDNS/Endpoints tự động cập nhật bảng định tuyến khi các pod ngắn hạn thực hiện autoscale.",
  },
  grpc: {
    term: "gRPC & Protobuf",
    definition:
      "Framework RPC hiệu năng cao sử dụng hợp đồng nhị phân Protocol Buffers trên các luồng HTTP/2 ghép kênh để tối ưu độ trễ thấp cho giao tiếp giữa các service.",
    analogyOrExample:
      "Tránh được hiện tượng nghẽn đầu hàng (HoL) của socket HTTP/1.1 và chi phí parse chuỗi JSON dài dòng trong mạng lưới microservice nội bộ.",
  },
  "saga-pattern": {
    term: "Saga Pattern",
    definition:
      "Quy trình phân tán chạy dài gồm các giao dịch ACID cục bộ tại từng service đi kèm các giao dịch bù trừ (compensating transactions) tường minh để hoàn tác về mặt ngữ nghĩa các bước trước đó khi có lỗi.",
    analogyOrExample:
      "Nếu khâu giao vận thất bại sau khi đã trừ tiền thẻ, Saga sẽ chạy `RefundPayment`; nếu chính bước hoàn tiền cũng lỗi thì cần cơ chế retry hoặc khôi phục qua DLQ.",
  },
  "transactional-outbox": {
    term: "Transactional Outbox",
    definition:
      "Mẫu thiết kế ghi trạng thái nghiệp vụ cùng một dòng sự kiện outbox trong cùng một giao dịch ACID cục bộ của database, rồi đẩy sự kiện sang broker một cách tin cậy bằng polling hoặc CDC.",
    analogyOrExample:
      "Loại bỏ khoảng hở sự cố ghi kép (dual-write crash window) nơi DB commit thành công nhưng quá trình phát sự kiện lên Kafka bị sập giữa chừng.",
  },
  "cqrs-event-sourcing": {
    term: "CQRS & Event Sourcing",
    definition:
      "Tách biệt luồng lệnh ghi (write commands) khỏi mô hình truy vấn đọc (read query models — CQRS), và tùy chọn lưu toàn bộ chuyển đổi trạng thái dưới dạng nhật ký sự kiện bất biến chỉ ghi nối đuôi (Event Sourcing).",
    analogyOrExample:
      "Sổ cái ngân hàng ghi nối tiếp các sự kiện Debit/Credit và tổng hợp bất đồng bộ ra bảng số dư phục vụ truy vấn.",
  },
  "rate-limiting": {
    term: "Rate Limiting (Giới hạn tốc độ)",
    definition:
      "Chính sách kiểm soát lưu lượng đầu vào giới hạn tần suất request theo tenant, IP hoặc route bằng các thuật toán như Fixed Window, Sliding Window, Token Bucket hay Leaky Bucket.",
    analogyOrExample:
      "Trả về mã HTTP 429 kèm header `Retry-After` giúp bảo vệ database phía sau khỏi client lạm dụng hoặc vòng lặp gọi lỗi.",
  },
  "leaky-bucket": {
    term: "Token Bucket vs Leaky Bucket",
    definition:
      "Token Bucket cho phép các đợt tăng đột biến có kiểm soát tới tối đa dung lượng xô, còn Leaky Bucket làm phẳng dòng chảy dồn dập thành hàng đợi đầu ra tốc độ đều và loại bỏ phần tràn.",
    analogyOrExample:
      "Token Bucket phù hợp cho API client hay gửi burst; Leaky Bucket điều phối nhịp gói tin hoặc job đều đặn vào các hệ thống downstream mỏng manh.",
  },
  "circuit-breaker": {
    term: "Circuit Breaker (Cầu dao ngắt mạch)",
    definition:
      "Máy trạng thái chịu lỗi (Closed -> Open -> Half-Open) phát hiện lỗi kéo dài ở downstream để ngắt nhanh (fail fast) thay vì chờ timeout chậm, đồng thời định kỳ thăm dò khả năng hồi phục.",
    analogyOrExample:
      "Chuyển sang trạng thái Open biến những pha treo timeout 1.500ms thành fallback nhanh 2ms, giúp hệ thống phụ thuộc đang sập có khoảng thở để hồi phục.",
  },
  "exponential-backoff-jitter": {
    term: "Exponential Backoff & Jitter",
    definition:
      "Lịch trình thử lại (retry) nhân đôi thời gian chờ sau mỗi lần thất bại và cộng thêm độ ngẫu nhiên có giới hạn (jitter) để tách lệch nhịp sóng retry giữa các client.",
    analogyOrExample:
      "Full jitter ngăn 10.000 caller vừa thất bại cùng thức dậy vào đúng một mili-giây để đánh sập lại server đang hồi phục.",
  },
  bulkhead: {
    term: "Bulkhead Pattern (Mô hình vách ngăn)",
    definition:
      "Cô lập tài nguyên bằng cách chia tách thread pool, connection pool hoặc hàng đợi theo từng phụ thuộc hoặc tenant để một phân hệ lỗi không thể vắt kiệt dung lượng dùng chung.",
    analogyOrExample:
      "Tách riêng worker pool của Thanh toán khỏi Danh mục sản phẩm giúp người dùng vẫn duyệt hàng mượt mà ngay cả khi cổng thanh toán bị treo.",
  },
  "load-shedding": {
    term: "Backpressure & Load Shedding",
    definition:
      "Backpressure phát tín hiệu nghẽn ngược lên upstream khi bộ đệm đầy; Load Shedding chủ động từ chối sớm phần tải dư thừa hoặc ưu tiên thấp để các request được nhận vẫn đạt SLO độ trễ.",
    analogyOrExample:
      "Từ chối ngay lập tức 20% request dư thừa giúp giữ độ trễ p95 ở mức 40ms cho 80% còn lại thay vì để 100% cùng timeout.",
  },
  "leader-election": {
    term: "Leader Election (Bầu chọn leader)",
    definition:
      "Giao thức điều phối chọn ra một coordinator đang hoạt động duy nhất trong cụm để tác vụ định kỳ, hợp đồng khóa hoặc định tuyến ghi tránh chạy trùng lặp — bản thân nó chưa tương đương với đồng thuận log sao chép.",
    analogyOrExample:
      "Bầu một leader chạy cron-scheduler giúp tránh tính tiền khách hàng hai lần, dù vẫn cần đồng thuận hoặc fencing để đảm bảo bền vững trạng thái.",
  },
  "raft-consensus": {
    term: "Raft Consensus (Đồng thuận Raft)",
    definition:
      "Thuật toán đồng thuận máy trạng thái sao chép dễ hiểu sử dụng các term tăng đơn điệu, timeout bầu chọn ngẫu nhiên, quorum đa số và sao chép log bằng `AppendEntries` do leader điều khiển.",
    analogyOrExample:
      "etcd, Consul và các range của CockroachDB dùng nhóm Raft để một cụm 5 node commit thao tác ghi ngay khi có ít nhất 3 node lưu bền vững bản ghi log.",
  },
  "quorum-term": {
    term: "Election Term (Nhiệm kỳ bầu chọn)",
    definition:
      "Kỷ nguyên logic tăng đơn điệu trong Raft (tương tự số phiếu ballot trong Paxos) đóng vai trò đồng hồ logic để phát hiện leader cũ lỗi thời và đảm bảo tối đa một leader trong mỗi term.",
    analogyOrExample:
      "Nếu một leader ở Term 2 bị cô lập gửi `AppendEntries` tới follower đã lên Term 3, follower sẽ từ chối ngay RPC lỗi thời đó.",
  },
  "split-brain": {
    term: "Split-Brain (Chia đôi não bộ cụm)",
    definition:
      "Trạng thái lỗi khi phân mảnh mạng khiến hai nhóm node tách biệt đều tin rằng mình đang nắm giữ leader hoặc khóa hợp lệ, dẫn đến nguy cơ ghi phân kỳ và hỏng dữ liệu.",
    analogyOrExample:
      "Nếu thiếu quy tắc quorum đa số, một cụm 2 node bị đứt kết nối qua switch hỏng sẽ sinh ra hai node đều tự nhận mình là primary.",
  },
  "phi-accrual": {
    term: "Phi Accrual Failure Detector",
    definition:
      "Bộ phát hiện lỗi thích ứng xuất ra mức độ nghi ngờ liên tục (phi) tính từ phân phối khoảng cách đến của các nhịp heartbeat gần đây thay vì dùng một mốc timeout nhị phân cứng nhắc.",
    analogyOrExample:
      "Cassandra và Akka tăng dần mức nghi ngờ khi mạng WAN rung lắc (jitter) và chỉ đánh dấu một peer mất kết nối khi giá trị phi vượt ngưỡng cấu hình.",
  },
  "vector-clock": {
    term: "Vector Clock (Đồng hồ vector)",
    definition:
      "Mảng các bộ đếm logic theo từng node gắn kèm vào sự kiện và thông điệp để nắm bắt thứ tự nhân quả bán phần (partial causal ordering) và phát hiện các cập nhật xung đột đồng thời mà không cần đồng bộ đồng hồ vật lý.",
    analogyOrExample:
      "Nếu replica A giữ `[2,1,0]` và replica B giữ `[1,2,0]`, không vector nào trội hơn vector nào, chứng tỏ hai thao tác ghi xảy ra đồng thời.",
  },
  "happens-before": {
    term: "Quan hệ Happens-Before (→)",
    definition:
      "Thứ tự bán phần nghiêm ngặt của Lamport trên các sự kiện phân tán: thứ tự chương trình cục bộ, gửi thông điệp trước khi nhận, và tính bắc cầu; hai sự kiện không có quan hệ → được coi là đồng thời (||).",
    analogyOrExample:
      "Tin nhắn trả lời luôn xảy ra sau (happens-after) tin nhắn hỏi, trong khi hai thao tác thanh toán độc lập trên di động không có chuỗi trao đổi tin nhắn là đồng thời.",
  },
  "fencing-token": {
    term: "Fencing Token (Thẻ rào chắn)",
    definition:
      "Con số tăng đơn điệu do dịch vụ cấp khóa phát ra mỗi lần lấy khóa và được máy chủ lưu trữ kiểm chứng để các client cũ vừa tỉnh lại sau khoảng dừng GC không thể ghi đè lên dữ liệu mới hơn.",
    analogyOrExample:
      "Nếu Client B lấy được token #2 và ghi vào storage, Client A tỉnh dậy muộn với token #1 sẽ bị từ chối vì 1 < 2.",
  },
  "bloom-filter": {
    term: "Bloom Filter",
    definition:
      "Cấu trúc dữ liệu mảng bit xác suất tiết kiệm bộ nhớ kiểm tra tính thành viên tập hợp bằng k hàm băm; đảm bảo không có âm tính giả (khi chèn tĩnh và không xóa thiếu đếm) với tỷ lệ dương tính giả tùy chỉnh được.",
    analogyOrExample:
      "RocksDB kiểm tra Bloom Filter của SSTable ngay trên RAM trước khi đọc SSD, giúp bỏ qua 99% các lượt tra cứu khóa không tồn tại.",
  },
  "lsm-tree": {
    term: "Log-Structured Merge-Tree (LSM-Tree)",
    definition:
      "Bộ máy lưu trữ tối ưu cho ghi: đệm các lượt chèn vào MemTable trên RAM (có WAL bảo vệ) rồi xả ra các tệp SSTable bất biến đã sắp xếp để nén gộp bất đồng bộ ở nền (compaction).",
    analogyOrExample:
      "RocksDB, Cassandra và LevelDB biến các thao tác ghi ngẫu nhiên thành ghi nối đuôi tuần tự, đánh đổi khuếch đại đọc/ghi lấy tốc độ nạp dữ liệu cực cao.",
  },
  "write-amplification": {
    term: "Write Amplification (Khuếch đại ghi)",
    definition:
      "Tỷ số giữa tổng số byte vật lý ghi xuống thiết bị lưu trữ (gồm WAL, xả MemTable và các lần compaction lặp lại ở nền) chia cho số byte logic mà ứng dụng yêu cầu ghi.",
    analogyOrExample:
      "Chiến lược leveled compaction có thể phải viết lại dữ liệu nóng nhiều lần qua L0->L1->L2, tạo ra mức khuếch đại ghi từ 10x trở lên.",
  },
  sstable: {
    term: "SSTable (Sorted String Table)",
    definition:
      "Tệp bất biến trên đĩa lưu các cặp key-value đã sắp xếp theo khóa kèm các offset chỉ mục thưa và Bloom Filter tùy chọn giúp tra cứu điểm và quét dải nhanh chóng.",
    analogyOrExample:
      "Vì SSTable không bao giờ bị sửa trực tiếp tại chỗ, các thao tác ghi đè và xóa (tombstone) sẽ tạo ra bản ghi mới hơn và được phân giải khi đọc hoặc compaction.",
  },
  "fsync-durability": {
    term: "Độ bền vững với fsync()",
    definition:
      "Lời gọi hệ điều hành xả các bộ đệm bẩn từ page-cache xuống thiết bị đĩa vật lý không bay hơi (phụ thuộc tính trung thực của write-cache trên bộ điều khiển đĩa) để các khung WAL đã commit sống sót qua mất điện.",
    analogyOrExample:
      "Tắt `fsync` giúp thông lượng commit tăng vọt, nhưng một sự cố mất điện đột ngột sẽ xóa sạch các thao tác ghi đã báo thành công nhưng vẫn còn nằm trong RAM của OS.",
  },
  "session-cookie": {
    term: "Opaque Session Cookie",
    definition:
      "Mã định danh ngẫu nhiên không thể đoán được lưu trong cookie trình duyệt (`HttpOnly`, `Secure`, `SameSite`), tham chiếu tới trạng thái xác thực có thẩm quyền nằm trong session store phía server.",
    analogyOrExample:
      "Thu hồi một phiên bị lộ ngay trong Redis sẽ đăng xuất kẻ tấn công ngay tại HTTP request kế tiếp.",
  },
  jwt: {
    term: "JSON Web Token (JWT / JWS)",
    definition:
      "Token có chữ ký gọn nhẹ (`header.payload.signature`) mang theo các claim có thể kiểm chứng (`iss`, `sub`, `aud`, `exp`); phần payload được mã hóa base64url (đọc được rõ nội dung, KHÔNG được mã hóa bí mật trừ khi dùng JWE).",
    analogyOrExample:
      "Bất kỳ ai cũng có thể giải mã payload của JWT tiêu chuẩn trên jwt.io — chữ ký chỉ chứng minh tính toàn vẹn và nguồn gốc, không bảo mật nội dung.",
  },
  "refresh-token-rotation": {
    term: "Refresh Token Rotation (Xoay vòng Refresh Token)",
    definition:
      "Mẫu bảo mật cấp phát một refresh token mới dùng một lần sau mỗi lần làm mới và thu hồi ngay lập tức toàn bộ chuỗi token (token family) nếu phát hiện một refresh token đã dùng bị phát lại.",
    analogyOrExample:
      "Nếu kẻ tấn công đánh cắp `rt-1` và gửi lại sau khi ứng dụng hợp lệ đã xoay vòng sang `rt-2`, server sẽ thu hồi toàn bộ gia đình token đó.",
  },
  "oauth2-vs-oidc": {
    term: "OAuth 2.0 vs OpenID Connect (OIDC)",
    definition:
      "OAuth 2.0 là framework *ủy quyền* (authorization) cấp Access Token theo phạm vi cho API; OpenID Connect bổ sung lớp *xác thực* danh tính (authentication) lên trên thông qua `id_token` dạng JWT có chữ ký.",
    analogyOrExample:
      "OAuth cho phép ứng dụng lịch đọc Google Drive của bạn (`access_token`); OIDC chứng minh danh tính 'Đăng nhập bằng Google' (`id_token`).",
  },
  pkce: {
    term: "PKCE (Proof Key for Code Exchange)",
    definition:
      "Phần mở rộng của OAuth 2.0 gắn mã ủy quyền (authorization code) với `code_verifier` bí mật do client giữ thông qua mã băm `code_challenge` để kẻ tấn công chặn được auth code cũng không thể đổi lấy token.",
    analogyOrExample:
      "Bắt buộc trong OAuth 2.1 đối với cả SPA, ứng dụng di động lẫn confidential client nhằm chặn đứng tấn công đánh cắp mã ủy quyền.",
  },
  "rbac-vs-abac": {
    term: "RBAC vs ABAC",
    definition:
      "Kiểm soát truy cập theo vai trò (RBAC) gán quyền cho các vai trò tĩnh (admin, editor); kiểm soát truy cập theo thuộc tính (ABAC) đánh giá động các thuộc tính của chủ thể, tài nguyên, hành động và ngữ cảnh môi trường.",
    analogyOrExample:
      "RBAC cho phép vai trò 'editor' quyền ghi ở mọi nơi; ABAC siết thêm điều kiện 'chỉ khi `subject.dept === doc.dept` và `mfaVerified === true`'.",
  },
  cors: {
    term: "CORS (Cross-Origin Resource Sharing)",
    definition:
      "Giao thức nới lỏng Chính sách Cùng Nguồn gốc (Same-Origin Policy) của trình duyệt qua các header `Access-Control-Allow-*` để kiểm soát trang web nào được đọc phản hồi bằng JS phía client; không có tác dụng với các HTTP client ngoài trình duyệt như curl.",
    analogyOrExample:
      "CORS không bao giờ thay thế xác thực phía server — nó chỉ điều tiết quyền đọc của JavaScript chéo nguồn trên trình duyệt.",
  },
  csrf: {
    term: "CSRF (Cross-Site Request Forgery)",
    definition:
      "Kiểu tấn công đánh lừa trình duyệt của nạn nhân gửi một request thay đổi trạng thái đã xác thực chéo trang, lợi dụng việc trình duyệt tự động đính kèm session cookie có sẵn.",
    analogyOrExample:
      "Được ngăn chặn bằng cookie `SameSite=Lax/Strict` và anti-CSRF token bí mật kiểm tra ở phía server.",
  },
  xss: {
    term: "XSS (Cross-Site Scripting)",
    definition:
      "Lỗ hổng chèn mã nơi dữ liệu đầu vào không tin cậy bị thực thi như JavaScript trong origin của nạn nhân, cho phép thao túng DOM, gọi API cùng nguồn gốc và đánh cắp các token không đặt cờ `HttpOnly`.",
    analogyOrExample:
      "Ngăn chặn chủ yếu bằng escape/encode đầu ra theo đúng ngữ cảnh và thiết lập Content Security Policy (CSP) nghiêm ngặt.",
  },
  "zero-trust": {
    term: "Kiến trúc Zero Trust",
    definition:
      "Mô hình bảo mật giả định mạng nội bộ có thể đã bị xâm nhập ('không bao giờ mặc định tin cậy, luôn luôn xác minh'), đòi hỏi danh tính mật mã mạnh và phân quyền tối thiểu ở mọi chặng kết nối.",
    analogyOrExample:
      "Thay thế tư duy subnet VPC đáng tin cậy bằng xác minh danh tính trên từng request, mTLS và phân quyền ở cấp độ service.",
  },
  mtls: {
    term: "Mutual TLS (mTLS — TLS hai chiều)",
    definition:
      "Quá trình bắt tay TLS hai chiều nơi cả server và client đều xuất trình chứng chỉ X.509 do CA tin cậy ký, thiết lập đường truyền mã hóa và danh tính mật mã chặt chẽ giữa các workload.",
    analogyOrExample:
      "Các service mesh như Istio/Linkerd tự động cấp phát và xoay vòng chứng chỉ mTLS SPIFFE ngắn hạn giữa các microservice.",
  },
  "observability-pillars": {
    term: "Logs, Metrics, và Traces",
    definition:
      "Ba tín hiệu telemetry bổ trợ cho nhau: Metrics theo dõi số liệu tổng hợp chi phí rẻ theo thời gian, Traces lập bản đồ thực thi nhân quả đầu cuối qua các service, và Logs ghi lại chi tiết từng sự kiện rời rạc.",
    analogyOrExample:
      "Metrics cảnh báo p99 tăng vọt; Traces chỉ ra `payment-db` đang bị treo; Logs giải thích chính xác lỗi SQL deadlock.",
  },
  "distributed-tracing": {
    term: "Distributed Tracing & Spans",
    definition:
      "Kỹ thuật gắn một `traceId` chung xuyên suốt các bước gọi microservice, trong đó mỗi tác vụ phát ra một Span có đo thời gian liên kết qua `parentSpanId` để dựng thành biểu đồ thác nhân quả.",
    analogyOrExample:
      "Header `traceparent` chuẩn W3C truyền ngữ cảnh trace xuyên qua các lời gọi HTTP và hàng đợi thông điệp.",
  },
  "sli-slo-sla": {
    term: "SLI, SLO, và SLA",
    definition:
      "Service Level Indicator (chỉ số đo lường thực tế như tỷ lệ tốt/tổng), Service Level Objective (mục tiêu độ tin cậy nội bộ của đội kỹ thuật), và Service Level Agreement (hợp đồng pháp lý/tài chính với khách hàng).",
    analogyOrExample:
      "Đặt SLO nội bộ (99,9%) chặt hơn SLA cam kết với khách hàng (99,5%) để đội ngũ hành động kịp trước khi phải bồi thường theo SLA.",
  },
  "error-budget": {
    term: "Error Budget (Ngân sách lỗi)",
    definition:
      "Mức độ thiếu ổn định cho phép (`1 - SLO`) trong một khung thời gian trượt, giúp cân bằng giữa tốc độ ra tính năng mới và độ ổn định vận hành.",
    analogyOrExample:
      "Với SLO 99,9% trên 10.000 request, error budget là 10 request lỗi trước khi phải đóng băng các bản phát hành nhiều rủi ro.",
  },
  "cardinality-explosion": {
    term: "Metric Cardinality Explosion (Bùng nổ số chiều metric)",
    definition:
      "Hiện tượng cạn kiệt bộ nhớ/lưu trữ nhanh chóng trong cơ sở dữ liệu chuỗi thời gian do đưa các giá trị không giới hạn (`user_id`, UUID, URL đầy đủ) vào làm nhãn (label) của metric.",
    analogyOrExample:
      "Hãy đặt `user_id` vào trong structured logs hoặc traces — tuyệt đối không đưa vào các label metric của Prometheus.",
  },
  "oci-image": {
    term: "OCI Container Image vs Container",
    definition:
      "OCI image là khuôn mẫu bất biến gồm các lớp hệ thống tệp và metadata lưu trên registry; container là một tiến trình cô lập đang chạy từ image đó cùng một lớp ghi mỏng, namespaces và cgroups.",
    analogyOrExample:
      "Nhiều container đang chạy cùng chia sẻ chung các lớp image chỉ đọc trên đĩa máy chủ thông qua OverlayFS.",
  },
  "kubernetes-control-plane": {
    term: "Kubernetes Control Plane vs Worker Nodes",
    definition:
      "Control Plane (`kube-apiserver`, `etcd`, `kube-scheduler`, `controller-manager`) quản lý trạng thái mong muốn của cụm, trong khi Worker Nodes (`kubelet`, `kube-proxy`, container runtime) trực tiếp chạy các workload Pod.",
    analogyOrExample:
      "Nếu Control Plane tạm thời gián đoạn trong thời gian ngắn, các Pod đang chạy trên Worker vẫn tiếp tục phục vụ traffic cho tới khi cần lập lịch lại.",
  },
  "blue-green-deployment": {
    term: "Blue-Green Deployment",
    definition:
      "Chiến lược phát hành không gián đoạn chạy song song hoàn chỉnh một môi trường Green bên cạnh Blue đang phục vụ, kiểm chứng Green ngoại tuyến rồi chuyển toàn bộ lưu lượng router sang tức thì (đòi hỏi gấp đôi tài nguyên tính toán ở đỉnh).",
    analogyOrExample:
      "Cho phép rollback dưới một giây bằng cách trỏ Load Balancer quay lại Blue nếu schema dữ liệu vẫn tương thích ngược.",
  },
  "canary-release": {
    term: "Canary Release (Phát hành chim hoàng yến)",
    definition:
      "Triển khai phiên bản mới theo lộ trình lũy tiến bằng cách định tuyến một tỷ lệ nhỏ lưu lượng thật (ví dụ 5% -> 25% -> 100%) sang bản mới trong khi giám sát SLI lỗi/độ trễ để tự động rollback nếu bất thường.",
    analogyOrExample:
      "Khoanh vùng bán kính ảnh hưởng của bản phát hành lỗi ở mức 5% số request thay vì 100%.",
  },
  "feature-flag": {
    term: "Feature Flag (Cờ tính năng)",
    definition:
      "Cơ chế cấu hình tại thời điểm chạy (runtime) tách rời việc triển khai mã nguồn khỏi việc mở tính năng, cho phép mở dần cho nhóm người dùng mục tiêu và làm công tắc tắt khẩn cấp không cần deploy lại.",
    analogyOrExample:
      "Tắt ngay một widget gợi ý đang lỗi chỉ trong 100 ms qua cờ cấu hình mà không phải rollback cả bản phát hành.",
  },
  "cdn-edge-cache": {
    term: "CDN Edge PoP & Origin Shield",
    definition:
      "Hệ thống proxy cache phân tán toàn cầu tại các điểm hiện diện (PoP) phục vụ nội dung gần người dùng cuối, tùy chọn kết hợp tầng Origin Shield khu vực để gom các lượt miss trùng lặp từ nhiều edge.",
    analogyOrExample:
      "Phục vụ gói bundle 2 MB từ Edge Singapore (18 ms) giúp tránh phải kéo dữ liệu vượt đại dương từ Origin US-East (213 ms).",
  },
  "object-storage": {
    term: "Object Storage & Multipart Upload",
    definition:
      "Kho lưu trữ blob dạng key-value phẳng (`bucket/key`) chứa các đối tượng bất biến có phiên bản qua HTTP API — khác biệt với hệ thống tệp POSIX — đi kèm Multipart Upload cho phép truyền song song từng phần và ghép nối nguyên tử.",
    analogyOrExample:
      "S3 xem `photos/2026/cat.jpg` như một chuỗi khóa phẳng duy nhất, không phải các thư mục inode lồng nhau.",
  },
  "inverted-index": {
    term: "Inverted Index (Chỉ mục đảo)",
    definition:
      "Cấu trúc dữ liệu tìm kiếm ánh xạ các từ khóa đã chuẩn hóa (`consensus`, `raft`) tới danh sách posting đã sắp xếp gồm ID tài liệu và tần suất xuất hiện để phục vụ truy vấn toàn văn dưới một giây.",
    analogyOrExample:
      "Giống như bảng chỉ mục cuối sách biến thao tác quét toàn bộ O(N) thành tra cứu từ khóa O(1) kết hợp giao tập posting list.",
  },
  "url-frontier": {
    term: "URL Frontier & Crawl Politeness",
    definition:
      "Hàng đợi lập lịch bên trong web crawler tách riêng thứ tự ưu tiên (front queues) khỏi giới hạn tốc độ theo từng host (back queues) nhằm không bao giờ đánh sập một tên miền mục tiêu.",
    analogyOrExample:
      "Áp đặt khoảng trễ giữa các lượt thu thập liên tiếp tới cùng một tên miền trong khi vẫn giữ hàng nghìn host khác hoạt động bận rộn.",
  },
  "crawl-budget": {
    term: "Crawl Budget & Crawler Traps",
    definition:
      "Hạn mức lượt tải hữu hạn mà crawler phân bổ cho các host/đường dẫn đi kèm các lớp phòng vệ chống không gian URL sinh vô hạn (lịch tháng/năm, tham số phiên) và tuân thủ quy tắc `robots.txt`.",
    analogyOrExample:
      "Chặn các vòng lặp lịch như `?y=2099&m=99` giúp tránh lãng phí crawl budget vào hàng loạt trang trùng lặp vô tận.",
  },
  "partition-offset": {
    term: "Stream Partition & Consumer Offset",
    definition:
      "Một shard log phân mảnh có thứ tự, chỉ ghi nối đuôi bên trong streaming broker đi kèm vị trí đọc tăng đơn điệu của consumer group — cho phép tính `consumerLag = logEndOffset - committedOffset`.",
    analogyOrExample:
      "Khóa phân mảnh `order-42` đảm bảo thứ tự tuyệt đối cho từng đơn hàng bên trong Partition 1 trong khi 3 consumer chạy song song trên các Partition 0, 1 và 2.",
  },
  "multi-region-failover": {
    term: "Multi-Region Replication & Failover",
    definition:
      "Kiến trúc triển khai phân tán địa lý định tuyến người dùng tới cụm khu vực gần nhất theo mô hình một primary sao chép bất đồng bộ (Active-Passive) hoặc nhiều vùng cùng cho phép ghi (Active-Active).",
    analogyOrExample:
      "Người dùng EU đọc cục bộ chỉ mất 15 ms, còn khi US-East gặp sự cố thì cơ chế failover khu vực sẽ thăng cấp EU-West lên thay thế.",
  },
  "rpo-rto": {
    term: "RPO & RTO (Mục tiêu điểm và thời gian khôi phục)",
    definition:
      "Các chỉ tiêu phục hồi thảm họa: RPO (Recovery Point Objective) đo mức mất dữ liệu tối đa chấp nhận được theo thời gian (ví dụ 5 phút kể từ lần xả bản sao cuối), còn RTO (Recovery Time Objective) đo thời gian gián đoạn tối đa để khôi phục dịch vụ.",
    analogyOrExample:
      "Snapshot mỗi giờ cho RPO=60 phút; ghi đồng bộ đa vùng kéo RPO -> 0 nhưng đánh đổi bằng độ trễ liên vùng và chi phí cao hơn nhiều.",
  },
  "noisy-neighbor": {
    term: "Noisy Neighbor & Tenant Isolation",
    definition:
      "Suy giảm hiệu năng trên hạ tầng dùng chung khi một khách thuê (tenant) lưu lượng lớn vắt kiệt kết nối DB, hàng đợi hoặc CPU chung, làm đói tài nguyên các tenant khác trừ khi được cô lập bằng bulkhead, hạn mức (quota) hoặc tách Silo.",
    analogyOrExample:
      "Tenant A chạy đợt tăng tải gấp 10 lần làm độ trễ p99 của Tenant B đứng hình cho đến khi worker pool và rate quota riêng theo từng tenant tách biệt chúng ra.",
  },
  "row-level-security": {
    term: "Row-Level Security (RLS) & Phòng chống BOLA",
    definition:
      "Chính sách ở tầng database và tầng phân quyền tự động lọc mọi truy vấn đa khách thuê với điều kiện `WHERE tenant_id = authenticated_tenant` để endpoint ứng dụng có lỗi cũng không thể làm rò rỉ dữ liệu chéo tenant.",
    analogyOrExample:
      "Ngay cả khi `/api/invoices/99` quên kiểm tra ở tầng ứng dụng, PostgreSQL RLS vẫn chặn đứng lượt đọc chéo tenant ngay tại ranh giới DB.",
  },
};
