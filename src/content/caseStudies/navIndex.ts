import type {
  CaseStudyCategory,
  CaseStudyDifficulty,
} from "@/content/schemas/caseStudy";

export interface CaseStudyNavEntry {
  readonly id: string;
  readonly number: number;
  readonly slug: string;
  readonly category: CaseStudyCategory;
  readonly difficulty: CaseStudyDifficulty;
  readonly estimatedMinutes: number;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly subtitleVi: string;
  readonly subtitleEn: string;
  readonly tags: ReadonlyArray<string>;
}

export const CASE_STUDY_CATEGORY_LABELS: Readonly<
  Record<CaseStudyCategory, { readonly vi: string; readonly en: string }>
> = {
  "web-scale": { vi: "Quy mô Web & Edge", en: "Web Scale & Edge" },
  "messaging-realtime": {
    vi: "Nhắn tin & Thời gian thực",
    en: "Messaging & Real-Time",
  },
  "commerce-fintech": {
    vi: "Thương mại & Thanh toán",
    en: "Commerce & Fintech",
  },
  "geo-logistics": {
    vi: "Địa lý & Điều phối",
    en: "Geo & Logistics",
  },
  "media-storage": {
    vi: "Media & Lưu trữ Đám mây",
    en: "Media & Cloud Storage",
  },
};

/**
 * Lightweight navigation index for Breadcrumbs, CommandPalette, /learn, and /dashboard
 * so layout and overview bundles never import the full 12 case study definitions.
 * Verified 1:1 against CASE_STUDIES in tests/unit/caseStudies/caseStudyFramework.test.ts.
 */
export const CASE_STUDY_NAV_INDEX: ReadonlyArray<CaseStudyNavEntry> = [
  {
    id: "cs-01-url-shortener",
    number: 1,
    slug: "url-shortener",
    category: "web-scale",
    difficulty: "beginner",
    estimatedMinutes: 35,
    titleVi: "Hệ thống Rút gọn URL (URL Shortener)",
    titleEn: "URL Shortener",
    subtitleVi: "Sinh mã Base62, đọc nặng 100:1, cache hot-key và read replica.",
    subtitleEn: "Base62 ID generation, 100:1 read-heavy redirects, hot-key caching, and read replicas.",
    tags: ["url-shortener", "caching", "read-replicas", "base62"],
  },
  {
    id: "cs-02-pastebin",
    number: 2,
    slug: "pastebin",
    category: "web-scale",
    difficulty: "beginner",
    estimatedMinutes: 35,
    titleVi: "Dịch vụ Lưu trữ Văn bản Pastebin",
    titleEn: "Pastebin",
    subtitleVi: "Tách metadata khỏi object storage, xử lý hot-paste burst và hết hạn TTL.",
    subtitleEn: "Metadata vs object blob separation, hot-paste read bursts, and TTL expiration.",
    tags: ["pastebin", "object-storage", "cdn", "ttl"],
  },
  {
    id: "cs-03-distributed-rate-limiting-service",
    number: 3,
    slug: "distributed-rate-limiting-service",
    category: "web-scale",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    titleVi: "Dịch vụ Rate Limiting Phân tán",
    titleEn: "Distributed Rate Limiting Service",
    subtitleVi: "Token Bucket vs Sliding Window, đồng bộ Redis và đánh đổi fail-open/fail-closed.",
    subtitleEn: "Token bucket vs sliding window, distributed Redis coordination, and fail-open vs fail-closed.",
    tags: ["rate-limiting", "token-bucket", "redis", "load-shedding"],
  },
  {
    id: "cs-04-notification-system",
    number: 4,
    slug: "notification-system",
    category: "messaging-realtime",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    titleVi: "Hệ thống Gửi Thông báo Đa kênh (Notification System)",
    titleEn: "Notification System",
    subtitleVi: "Tách kênh qua hàng đợi, xử lý consumer lag, retry backoff và Dead Letter Queue.",
    subtitleEn: "Multi-channel async decoupling, consumer lag mitigation, backoff retries, and DLQs.",
    tags: ["notifications", "message-broker", "dlq", "circuit-breaker"],
  },
  {
    id: "cs-05-realtime-chat-application",
    number: 5,
    slug: "realtime-chat-application",
    category: "messaging-realtime",
    difficulty: "intermediate",
    estimatedMinutes: 45,
    titleVi: "Ứng dụng Nhắn tin Thời gian thực (Real-time Chat)",
    titleEn: "Real-time Chat Application",
    subtitleVi: "Gateway WebSocket có trạng thái, pub/sub fan-out và lưu trữ tin nhắn.",
    subtitleEn: "Stateful WebSocket gateways, pub/sub fan-out routing, presence, and message storage.",
    tags: ["chat", "websocket", "pub-sub", "consistent-hashing"],
  },
  {
    id: "cs-06-ecommerce-flash-sale",
    number: 6,
    slug: "ecommerce-flash-sale",
    category: "commerce-fintech",
    difficulty: "advanced",
    estimatedMinutes: 45,
    titleVi: "Hệ thống Flash Sale Thương mại Điện tử",
    titleEn: "E-commerce Flash Sale",
    subtitleVi: "San phẳng tải qua hàng đợi, chống bán quá tồn kho và bảo vệ idempotency.",
    subtitleEn: "Queue-based load leveling, overselling prevention, and idempotent checkout.",
    tags: ["flash-sale", "inventory", "idempotency", "load-leveling"],
  },
  {
    id: "cs-07-food-delivery-platform",
    number: 7,
    slug: "food-delivery-platform",
    category: "geo-logistics",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    titleVi: "Nền tảng Giao đồ ăn (Food Delivery Platform)",
    titleEn: "Food Delivery Platform",
    subtitleVi: "Đọc thực đơn nhà hàng, máy trạng thái đơn hàng, thu nhận GPS tài xế và giảm tải đỉnh giờ ăn tối",
    subtitleEn: "Restaurant menu reads, order state machines, courier GPS ingestion, and dinner-peak spike mitigation",
    tags: ["food-delivery", "geo-logistics", "cache-aside", "state-machine", "gps-ingestion", "dinner-peak"],
  },
  {
    id: "cs-08-ride-hailing-system",
    number: 8,
    slug: "ride-hailing-system",
    category: "geo-logistics",
    difficulty: "advanced",
    estimatedMinutes: 45,
    titleVi: "Hệ thống Đặt xe Công nghệ (Ride-hailing System)",
    titleEn: "Ride-hailing System",
    subtitleVi: "Chỉ mục không gian Geohash/H3, máy trạng thái ghép cặp tài xế–hành khách, cập nhật vị trí tần suất cao và chuyển vùng Multi-Region Failover",
    subtitleEn: "Geospatial indexing (Geohash/H3/QuadTree), driver-rider matching state machine, high-frequency location updates, and multi-region failover",
    tags: ["ride-hailing", "geospatial-h3", "multi-region", "failover", "state-machine", "circuit-breaker"],
  },
  {
    id: "cs-09-social-media-news-feed",
    number: 9,
    slug: "social-media-news-feed",
    category: "web-scale",
    difficulty: "advanced",
    estimatedMinutes: 45,
    titleVi: "Hệ thống Bảng tin Mạng xã hội (News Feed)",
    titleEn: "Social Media News Feed",
    subtitleVi: "Fan-out on Write vs Fan-out on Read, mô hình lai cho Celebrity, Redis Timeline Cache và Singleflight chống bão Hot-Key",
    subtitleEn: "Fan-out on write vs fan-out on read, hybrid celebrity model, Redis timeline cache, and singleflight hot-key protection",
    tags: ["news-feed", "fan-out", "celebrity-problem", "redis-timeline", "singleflight", "cqrs"],
  },
  {
    id: "cs-10-video-streaming-platform",
    number: 10,
    slug: "video-streaming-platform",
    category: "media-storage",
    difficulty: "advanced",
    estimatedMinutes: 45,
    titleVi: "Nền tảng Phát Video Trực tuyến (Video Streaming)",
    titleEn: "Video Streaming Platform",
    subtitleVi: "Tải lên phân mảnh, transcoding DAG bất đồng bộ và CDN Origin Shield.",
    subtitleEn: "Chunked uploads, async transcoding DAG, adaptive bitrate, and CDN origin shielding.",
    tags: ["video-streaming", "cdn", "object-storage", "transcoding"],
  },
  {
    id: "cs-11-payment-processing-system",
    number: 11,
    slug: "payment-processing-system",
    category: "commerce-fintech",
    difficulty: "advanced",
    estimatedMinutes: 50,
    titleVi: "Hệ thống Xử lý Thanh toán (Payment Processing)",
    titleEn: "Payment Processing System",
    subtitleVi: "Sổ cái kép (double-entry), khóa lũy đẳng, Outbox và ngắt mạch cổng thanh toán.",
    subtitleEn: "Double-entry ledger, idempotency keys, transactional outbox, and PSP circuit breakers.",
    tags: ["payments", "idempotency", "ledger", "circuit-breaker"],
  },
  {
    id: "cs-12-cloud-file-storage",
    number: 12,
    slug: "cloud-file-storage",
    category: "media-storage",
    difficulty: "advanced",
    estimatedMinutes: 45,
    titleVi: "Hệ thống Lưu trữ Tập tin Đám mây (Cloud File Storage)",
    titleEn: "Cloud File Storage",
    subtitleVi: "Phân mảnh chống trùng lặp, tách metadata/blob và đồng bộ delta đa thiết bị.",
    subtitleEn: "Content-addressed chunk deduplication, metadata/blob split, and delta sync.",
    tags: ["cloud-storage", "deduplication", "delta-sync", "metadata"],
  },
];
