import type { TrackViOverlay } from "./types";

export const TRACKS_META_VI: Readonly<Record<string, TrackViOverlay>> = {
  "track-01": {
    title: "Internet và Mạng máy tính",
    description:
      "Làm chủ hành trình của một request qua Internet: mô hình client-server, phân giải DNS, TCP và UDP, bắt tay 3 bước (three-way handshake), vòng đời HTTP/TLS, ngữ nghĩa REST và các giao thức truyền tải thời gian thực.",
  },
  "track-02": {
    title: "Mở rộng hệ thống và Cân bằng tải",
    description:
      "So sánh Vertical Scaling với Horizontal Scaling, cơ chế Active Health Check, các thuật toán Round Robin, Weighted Round Robin, Least Connections, vòng băm Consistent Hashing và autoscaling phản ứng kèm độ trễ cold-start.",
  },
  "track-03": {
    title: "Caching (Bộ nhớ đệm)",
    description:
      "Loại bỏ nút thắt cổ chai ở tầng origin trong khi kiểm soát dữ liệu cũ (staleness): Cache-Aside, Read-Through, Write-Through, Write-Back, vô hiệu hóa bằng TTL, thuật toán đẩy LRU vs LFU, phòng chống cache stampede với singleflight và bộ lọc chống cache penetration.",
  },
  "track-04": {
    title: "Nền tảng Cơ sở dữ liệu",
    description:
      "Phân tích chặt chẽ các hệ thống lưu trữ dữ liệu: đánh đổi Relational vs NoSQL, chỉ mục B-Tree vs Hash, khôi phục WAL đảm bảo ACID, các mức cô lập (isolation levels) trong SQL, connection pooling, khóa lạc quan vs khóa bi quan và độ trễ replica (replica lag).",
  },
  "track-05": {
    title: "Hàng đợi thông điệp và Event Streaming",
    description:
      "Tách rời producer và consumer bằng hàng đợi có giới hạn (bounded message queues), cơ chế Pub/Sub fan-out, định tuyến qua exchange, log phân mảnh (partitioned logs), offset của consumer group, ngữ nghĩa giao nhận (delivery semantics) và Dead Letter Queue.",
  },
  "track-06": {
    title: "Dữ liệu phân tán",
    description:
      "Nắm vững nền tảng lưu trữ phân tán: đồng bộ primary-replica, sharding theo chiều ngang, các chiến lược phân mảnh (partitioning), định lý CAP khi phân mảnh mạng, đánh đổi độ trễ–nhất quán theo PACELC, cơ chế Quorum và giao thức Two-Phase Commit.",
  },
  "track-07": {
    title: "Kiến trúc Microservices",
    description:
      "Thiết kế ranh giới dịch vụ phân tán gọn ghẽ: đánh đổi Monolith vs Microservices, API Gateway, Service Discovery, giao tiếp đồng bộ vs bất đồng bộ, gRPC vs REST, Saga kèm cơ chế bù trừ (compensations), Transactional Outbox và CQRS/Event Sourcing.",
  },
  "track-08": {
    title: "Độ tin cậy và Khả năng phục hồi",
    description:
      "Ngăn chặn lỗi dây chuyền (cascading failure) khi quá tải: giới hạn tốc độ Fixed/Sliding Window, Token Bucket, Leaky Bucket, Circuit Breaker, Exponential Backoff kèm jitter, Bulkhead, Idempotency Key và Load Shedding thích ứng.",
  },
  "track-09": {
    title: "Thuật toán phân tán và Nội tại lưu trữ",
    description:
      "Tư duy chặt chẽ về điều phối cụm và cơ chế lưu trữ tầng sâu: bầu chọn leader, đồng thuận Raft, bộ phát hiện lỗi theo heartbeat, Vector Clock, Fencing Token, Bloom Filter, nén dữ liệu LSM-Tree (compaction) và khôi phục bằng WAL.",
  },
  "track-10": {
    title: "Bảo mật và Xác thực",
    description:
      "Thiết kế kiến trúc định danh và kiểm soát truy cập phòng thủ nhiều lớp: stateful session, xác minh JWT, xoay vòng refresh token, OAuth 2.0 vs OpenID Connect, RBAC vs ABAC, phòng thủ trình duyệt (CORS/CSRF/XSS), bảo mật API và Zero Trust mTLS.",
  },
  "track-11": {
    title: "Quan sát hệ thống (Observability) và Hạ tầng",
    description:
      "Giám sát và vận hành hệ thống production ổn định: Logs vs Metrics vs Traces, thác phân giải Distributed Tracing chuẩn W3C, SLI/SLO/SLA và Error Budget, phân vị độ trễ đuôi (tail latency), nội tại Docker, Control Plane của Kubernetes và triển khai lũy tiến (progressive delivery).",
  },
  "track-12": {
    title: "Kiến trúc quy mô lớn",
    description:
      "Thiết kế nền tảng phân phối dữ liệu, lập chỉ mục và đa khách thuê (multi-tenant) quy mô toàn cầu: CDN PoP & Origin Shield, Object Storage phi-POSIX, tìm kiếm Inverted Index, Web Crawler lịch sự, streaming phân mảnh, sao chép đa vùng (multi-region), phục hồi thảm họa RPO/RTO và cô lập noisy neighbor.",
  },
};
