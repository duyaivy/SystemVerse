import { CASE_STUDIES } from "@/content/caseStudies/registry";
import type { CaseStudyDefinition } from "@/content/schemas/caseStudy";
import {
  INTERVIEW_SCHEMA_VERSION,
  type CapacityInputs,
  type InterviewAlternativeSolution,
  type InterviewClarificationItem,
  type InterviewExerciseDefinition,
  type InterviewObjectiveCriteria,
  type InterviewTradeOffQuestion,
} from "@/content/schemas/interview";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "./navIndex";
import {
  buildDomainSelfReviewChecklist,
  buildReferenceBoundsFromDefaults,
} from "./sharedTemplates";

interface CaseStudyInterviewOverlay {
  readonly defaultCapacity: CapacityInputs;
  readonly objectiveOverrides: Partial<InterviewObjectiveCriteria>;
  readonly extraClarifications: ReadonlyArray<InterviewClarificationItem>;
  readonly extraTradeOffs: ReadonlyArray<InterviewTradeOffQuestion>;
  readonly fallbackAlternative: InterviewAlternativeSolution;
}

const OVERLAYS_BY_CS_SLUG: Readonly<Record<string, CaseStudyInterviewOverlay>> = {
  "url-shortener": {
    defaultCapacity: {
      dau: 20_000_000,
      requestsPerUserPerDay: 15,
      readWriteRatio: 0.99,
      payloadKb: 0.5,
      retentionYears: 5,
      peakMultiplier: 4,
    },
    objectiveOverrides: {
      requiredAnyNodeKinds: [
        ["load_balancer", "api_gateway", "cdn"],
        ["cache", "cdn"],
        ["sql_database", "nosql_database"],
      ],
      maxP95LatencyMs: 90,
      maxErrorRate: 0.05,
      minCompletedRps: 110,
      minAvailabilityPct: 95,
    },
    extraClarifications: [
      {
        id: "clr-1",
        category: "scale",
        question: {
          vi: "Tỉ lệ đọc/ghi và lượng liên kết mới mỗi ngày khoảng bao nhiêu?",
          en: "What is the expected read-to-write ratio and daily new link volume?",
        },
        answer: {
          vi: "Khoảng 100:1 (đọc rất nặng), ~3.3M URL mới/ngày (~100M/tháng) và ~3,860 redirect QPS trung bình.",
          en: "Roughly 100:1 read-heavy, ~3.3M new URLs/day (~100M/month) and ~3,860 avg redirect QPS.",
        },
        isKeyClarification: true,
      },
      {
        id: "clr-2",
        category: "features",
        question: {
          vi: "Có hỗ trợ custom alias và thời gian hết hạn (TTL) không?",
          en: "Should we support custom aliases and configurable link TTL expiration?",
        },
        answer: {
          vi: "Có, hỗ trợ custom alias tùy chọn và TTL; liên kết hết hạn trả HTTP 404/410.",
          en: "Yes, optional custom aliases and expiration timestamps; expired links return 404/410.",
        },
        isKeyClarification: true,
      },
      {
        id: "clr-3",
        category: "latency",
        question: {
          vi: "Ngân sách độ trễ redirect và yêu cầu nhất quán cho analytics như thế nào?",
          en: "What is the redirect latency SLO and consistency requirement for click analytics?",
        },
        answer: {
          vi: "Redirect p99 < 25ms nội bộ; analytics click counter cập nhật bất đồng bộ (eventual consistency).",
          en: "Internal redirect p99 < 25ms; click analytics are eventually consistent via async ingestion.",
        },
        isKeyClarification: true,
      },
      {
        id: "clr-4",
        category: "security",
        question: {
          vi: "Cần ngăn chặn vòng lặp redirect hay liên kết độc hại không?",
          en: "Do we need validation against redirect loops and malicious destination URLs?",
        },
        answer: {
          vi: "Có, cần kiểm tra danh sách tên miền chặn và cấm tự trỏ về domain rút gọn.",
          en: "Yes, validate submitted URLs against blocklists and disallow self-referential loops.",
        },
        isKeyClarification: false,
      },
    ],
    extraTradeOffs: [
      {
        id: "to-301-302",
        category: "performance",
        question: {
          vi: "Khi cần đo lường chính xác lượt nhấp (analytics) nhưng vẫn giữ redirect nhanh, nên trả mã HTTP nào?",
          en: "When accurate click analytics are required alongside fast redirects, which HTTP status fits best?",
        },
        options: [
          { id: "a", text: { vi: "HTTP 302 Found (kèm CDN/Edge hoặc server tracking)", en: "HTTP 302 Found (with server/edge tracking)" } },
          { id: "b", text: { vi: "HTTP 301 Moved Permanently", en: "HTTP 301 Moved Permanently" } },
          { id: "c", text: { vi: "HTTP 200 OK kèm meta refresh", en: "HTTP 200 OK with HTML meta refresh" } },
        ],
        correctOptionId: "a",
        explanation: {
          vi: "301 khiến trình duyệt cache vĩnh viễn và bỏ qua server ở các lần bấm sau, làm mất dữ liệu analytics.",
          en: "301 instructs browsers to cache permanently, bypassing servers on repeat clicks and breaking analytics.",
        },
        selfReflectionPrompt: {
          vi: "Ghi chú thêm trường hợp nào bạn sẽ ưu tiên 301 (giảm tải origin tối đa).",
          en: "Note when you would intentionally switch to 301 to maximize browser cache offload.",
        },
      },
    ],
    fallbackAlternative: {
      id: "alt-edge-kv",
      name: {
        vi: "CDN Edge KV + Global Anycast Routing",
        en: "CDN Edge KV + Global Anycast Routing",
      },
      summary: {
        vi: "Đẩy bảng ánh xạ short_code -> long_url ra bộ nhớ Edge KV phân tán toàn cầu tại các PoP gần người dùng.",
        en: "Replicates short_code -> long_url mappings directly into globally distributed Edge KV PoPs.",
      },
      whenToChoose: {
        vi: "Khi người dùng phân tán đa lục địa và yêu cầu độ trễ redirect < 15ms ở mọi khu vực.",
        en: "When traffic is globally distributed and sub-15ms edge redirects are required worldwide.",
      },
      pros: [
        { vi: "Giảm tối đa độ trễ mạng WAN cho người dùng toàn cầu.", en: "Eliminates cross-continent WAN hops for global redirects." },
        { vi: "Giảm gần như 99% tải đọc chạm origin database.", en: "Offloads ~99% of read traffic away from origin storage." },
      ],
        cons: [
        { vi: "Độ trễ lan truyền cập nhật/thu hồi liên kết (eventual propagation).", en: "Eventual propagation lag on link edits or takedowns." },
        { vi: "Chi phí Edge Worker & KV tăng tuyến tính theo lượt truy cập lớn.", en: "Higher per-request Edge Worker/KV operational spend at scale." },
      ],
    },
  },
  "distributed-rate-limiting-service": {
    defaultCapacity: {
      dau: 25_000_000,
      requestsPerUserPerDay: 20,
      readWriteRatio: 0.9,
      payloadKb: 1,
      retentionYears: 1,
      peakMultiplier: 5,
    },
    objectiveOverrides: {
      requiredAnyNodeKinds: [
        ["api_gateway", "load_balancer"],
        ["rate_limiter"],
        ["sql_database", "nosql_database", "cache"],
      ],
      requireResilienceFeature: "rate_limit",
      maxP95LatencyMs: 160,
      // Excess burst shedding (HTTP 429) is expected behavior in this benchmark profile.
      maxErrorRate: 0.35,
      minCompletedRps: 60,
      minAvailabilityPct: 65,
    },
    extraClarifications: [],
    extraTradeOffs: [],
    fallbackAlternative: {
      id: "alt-local-token-bucket-sync",
      name: {
        vi: "Local Token Bucket + Gossip Counter Sync",
        en: "Local Token Bucket + Async Counter Gossip",
      },
      summary: {
        vi: "Mỗi node Gateway đếm token trong RAM cục bộ và đồng bộ bất đồng bộ theo chu kỳ ngắn.",
        en: "Each gateway maintains in-memory token buckets and reconciles deltas asynchronously.",
      },
      whenToChoose: {
        vi: "Khi cần độ trễ kiểm tra giới hạn tốc độ < 1ms và chấp nhận sai lệch ngưỡng nhỏ.",
        en: "When sub-millisecond checks matter more than strict global counter accuracy.",
      },
      pros: [
        { vi: "Không phụ thuộc đồng bộ Redis cho mọi request.", en: "Eliminates remote Redis round-trips per request." },
        { vi: "Chống chịu tốt khi mất kết nối tạm thời tới kho trạng thái chung.", en: "Gracefully survives transient centralized store stalls." },
      ],
      cons: [
        { vi: "Cho phép vượt nhẹ hạn mức toàn cục trong cửa sổ đồng bộ.", en: "Allows bounded quota overruns during async sync windows." },
        { vi: "Khó kiểm soát chính xác hoàn toàn khi tải chia không đều.", en: "Less precise when traffic skews heavily across POPs." },
      ],
    },
  },
};

const EDGE_RATE_LIMIT_INGRESS_SLUGS = new Set<string>([
  "url-shortener",
  "realtime-chat-application",
  "ride-hailing-system",
  "video-streaming-platform",
]);

function buildInterviewModelDocument(
  cs: CaseStudyDefinition,
): CaseStudyDefinition["scaledArchitecture"]["document"] {
  const baseDoc = cs.scaledArchitecture.document;
  let nodes = baseDoc.nodes.map((node) => ({
    ...node,
    config: { ...node.config },
  }));
  let connections = baseDoc.connections.map((conn) => ({ ...conn }));

  if (EDGE_RATE_LIMIT_INGRESS_SLUGS.has(cs.slug)) {
    let applied = false;
    nodes = nodes.map((node) => {
      if (
        !applied &&
        (node.kind === "load_balancer" ||
          node.kind === "api_gateway" ||
          node.kind === "cdn")
      ) {
        applied = true;
        return {
          ...node,
          config: {
            ...node.config,
            rateLimitEnabled: true,
            rateLimitCapacity: Math.max(node.config.rateLimitCapacity ?? 0, 5000),
            rateLimitRefillPerSec: Math.max(
              node.config.rateLimitRefillPerSec ?? 0,
              5000,
            ),
          },
        };
      }
      return node;
    });
  }

  if (
    cs.slug === "notification-system" &&
    !nodes.some(
      (n) =>
        n.kind === "sql_database" ||
        n.kind === "nosql_database" ||
        n.kind === "object_storage" ||
        n.kind === "database_replica",
    )
  ) {
    nodes = [
      ...nodes,
      {
        id: "c4-sc-log-db",
        kind: "nosql_database",
        label: "Delivery Log & Preferences DB",
        position: { x: 58, y: 82 },
        config: {
          maxConcurrency: 24,
          maxQueueDepth: 80,
          processingLatencyMs: 6,
          isTerminal: true,
        },
      },
    ];
    connections = [
      ...connections,
      {
        id: "c4-sc-e-log",
        sourceId: "c4-sc-app",
        targetId: "c4-sc-log-db",
        baseLatencyMs: 4,
      },
    ];
  }

  return {
    ...baseDoc,
    nodes,
    connections,
  };
}

function defaultOverlayForStudy(cs: CaseStudyDefinition): CaseStudyInterviewOverlay {
  const defaultCap: CapacityInputs = {
    dau: cs.difficulty === "beginner" ? 10_000_000 : cs.difficulty === "intermediate" ? 25_000_000 : 50_000_000,
    requestsPerUserPerDay: 12,
    readWriteRatio:
      cs.category === "commerce-fintech" ? 0.8 : cs.category === "messaging-realtime" ? 0.7 : 0.9,
    payloadKb: cs.category === "media-storage" ? 64 : 2,
    retentionYears: 3,
    peakMultiplier: 4,
  };

  const scaledKinds = new Set(cs.scaledArchitecture.document.nodes.map((n) => n.kind));
  const requiredTiers: Array<Array<CaseStudyDefinition["scaledArchitecture"]["document"]["nodes"][number]["kind"]>> = [];
  if (scaledKinds.has("api_gateway") || scaledKinds.has("load_balancer")) {
    requiredTiers.push(["api_gateway", "load_balancer"]);
  }
  if (scaledKinds.has("cache") || scaledKinds.has("cdn")) {
    requiredTiers.push(["cache", "cdn"]);
  }
  if (scaledKinds.has("message_broker")) {
    requiredTiers.push(["message_broker"]);
  }
  if (scaledKinds.has("sql_database") || scaledKinds.has("nosql_database") || scaledKinds.has("object_storage")) {
    requiredTiers.push(["sql_database", "nosql_database", "object_storage"]);
  }
  if (requiredTiers.length === 0) {
    requiredTiers.push(["app_server", "microservice"]);
  }

  return {
    defaultCapacity: defaultCap,
    objectiveOverrides: {
      requiredAnyNodeKinds: requiredTiers,
      maxP95LatencyMs: 260,
      maxErrorRate: 0.12,
      minCompletedRps: Math.max(20, Math.round(cs.comparisonTrafficProfile.rps * 0.65)),
      minAvailabilityPct: 88,
    },
    extraClarifications: [
      {
        id: "clr-1",
        category: "scale",
        question: {
          vi: "Quy mô người dùng hoạt động (DAU) và hệ số tăng đột biến giờ cao điểm là bao nhiêu?",
          en: "What is the target DAU scale and expected peak-to-average burst multiplier?",
        },
        answer: {
          vi: `Quy mô tham khảo ${defaultCap.dau.toLocaleString("en-US")} DAU với hệ số đỉnh ${defaultCap.peakMultiplier}x trong giờ cao điểm.`,
          en: `Reference baseline of ${defaultCap.dau.toLocaleString("en-US")} DAU with a ${defaultCap.peakMultiplier}x peak traffic multiplier.`,
        },
        isKeyClarification: true,
      },
      {
        id: "clr-2",
        category: "consistency",
        question: {
          vi: "Bài toán ưu tiên tính nhất quán mạnh (CP) hay tính sẵn sàng cao (AP) khi có lỗi mạng?",
          en: "Does this workload prioritize strong consistency (CP) or high availability (AP) under partitions?",
        },
        answer: {
          vi: cs.nonFunctionalRequirements[0]?.vi ?? "Cân bằng giữa tính sẵn sàng cao và nhất quán phù hợp nghiệp vụ.",
          en: cs.nonFunctionalRequirements[0]?.en ?? "Balance high availability with domain-appropriate consistency guarantees.",
        },
        isKeyClarification: true,
      },
      {
        id: "clr-3",
        category: "latency",
        question: {
          vi: "Mục tiêu độ trễ p95/p99 và ngưỡng SLA khả dụng cho đường găng chính là gì?",
          en: "What are the p95/p99 latency targets and availability SLO for the critical path?",
        },
        answer: {
          vi: cs.nonFunctionalRequirements[1]?.vi ?? "Độ trễ p95 thấp và giữ khả dụng trên 99.9%.",
          en: cs.nonFunctionalRequirements[1]?.en ?? "Low p95 critical-path latency and >= 99.9% service availability.",
        },
        isKeyClarification: true,
      },
      {
        id: "clr-4",
        category: "security",
        question: {
          vi: "Yêu cầu xác thực, giới hạn tốc độ và bảo vệ dữ liệu của hệ thống gồm những gì?",
          en: "What authentication, rate-limiting, and data integrity safeguards are expected?",
        },
        answer: {
          vi: cs.securityConsiderations[0]?.defense.vi ?? "Áp dụng API Gateway rate limiting và xác thực token.",
          en: cs.securityConsiderations[0]?.defense.en ?? "Apply API Gateway rate limiting and token authentication.",
        },
        isKeyClarification: false,
      },
    ],
    extraTradeOffs: [],
    fallbackAlternative: {
      id: "alt-managed-serverless",
      name: {
        vi: "Kiến trúc Tách tầng Event-Driven & Managed Storage",
        en: "Decoupled Event-Driven & Managed Storage Variant",
      },
      summary: {
        vi: `Biến thể tách xử lý bất đồng bộ qua Message Broker cho ${cs.title.vi} để giảm kết nối chặt và tăng khả năng co giãn.`,
        en: `Decoupled event-driven variant for ${cs.title.en} isolating write spikes behind a durable message broker.`,
      },
      whenToChoose: {
        vi: "Khi đột biến tải ghi lớn và người dùng chấp nhận phản hồi bất đồng bộ (eventual consistency).",
        en: "When write bursts dominate and clients tolerate asynchronous eventual completion.",
      },
      pros: [
        { vi: "San phẳng đột biến tải ghi (queue-based load leveling).", en: "Smooths sudden write spikes via queue-based load leveling." },
        { vi: "Cô lập lỗi dịch vụ hạ nguồn bằng Dead Letter Queue.", en: "Isolates downstream provider faults using Dead Letter Queues." },
      ],
      cons: [
        { vi: "Tăng độ trễ đầu-cuối cho luồng cần xác nhận tức thì.", en: "Adds asynchronous hop delay for workflows expecting immediate confirmation." },
        { vi: "Đòi hỏi xử lý idempotency ở tầng consumer.", en: "Requires strict consumer-side idempotency handling." },
      ],
    },
  };
}

function convertCaseStudyToInterview(
  cs: CaseStudyDefinition,
  index: number,
): InterviewExerciseDefinition {
  const nav = INTERVIEW_EXERCISE_NAV_INDEX[index]!;
  const overlay = OVERLAYS_BY_CS_SLUG[cs.slug] ?? defaultOverlayForStudy(cs);
  const baseDefaults = defaultOverlayForStudy(cs);

  const defaultInputs = overlay.defaultCapacity;
  const capacityBounds = buildReferenceBoundsFromDefaults(defaultInputs);

  const functional = cs.functionalRequirements.slice(0, 5).map((req, idx) => ({
    id: `fn-${idx + 1}`,
    label: req,
    isCore: idx < 3,
  }));

  const nonFunctional = cs.nonFunctionalRequirements.slice(0, 5).map((req, idx) => ({
    id: `nfr-${idx + 1}`,
    label: req,
    metricTarget: idx === 0 ? "99.9%+" : idx === 1 ? "p95 < 150ms" : undefined,
    isCore: idx < 3,
  }));

  const quizTradeOffs: InterviewTradeOffQuestion[] = cs.quiz
    .slice(0, 3)
    .map((q, idx) => ({
      id: `to-${q.id}`,
      category:
        idx === 0
          ? "scalability"
          : idx === 1
            ? "data_consistency"
            : "reliability",
      question: q.question,
      options: q.options.map((opt) => ({ id: opt.id, text: opt.text })),
      correctOptionId: q.correctOptionId,
      explanation: q.explanation,
      selfReflectionPrompt: {
        vi: "Tự ghi chú lý do đánh đổi và tình huống khiến bạn chọn phương án ngược lại.",
        en: "Note your trade-off rationale and what constraint shift would flip your choice.",
      },
    }));

  const tradeOffQuestions = [...quizTradeOffs, ...overlay.extraTradeOffs].slice(0, 4);

  const alternatives: InterviewAlternativeSolution[] = [
    ...cs.alternativeArchitectures.map((alt) => ({
      id: alt.id,
      name: alt.name,
      summary: alt.summary,
      whenToChoose: alt.tradeOffSummary,
      pros: alt.architecturalHighlights.slice(0, 2),
      cons: [
        alt.tradeOffSummary,
        {
          vi: "Độ phức tạp vận hành thay đổi tùy theo quy mô đội ngũ và lưu lượng thực tế.",
          en: "Operational overhead scales differently depending on team maturity and traffic skew.",
        },
      ],
      document: alt.document,
    })),
  ];

  if (alternatives.length < 2) {
    alternatives.push(overlay.fallbackAlternative);
  }

  const requiredMethodsSet = new Set(cs.apiDesign.map((a) => a.method));
  const requiredMethods = [...requiredMethodsSet].slice(0, 2);

  return {
    schemaVersion: INTERVIEW_SCHEMA_VERSION,
    id: nav.id,
    number: nav.number,
    slug: nav.slug,
    difficulty: cs.difficulty,
    category: cs.category,
    defaultDurationMinutes: nav.defaultDurationMinutes,
    title: { vi: nav.titleVi, en: nav.titleEn },
    subtitle: { vi: nav.subtitleVi, en: nav.subtitleEn },
    promptStatement: cs.problemStatement,
    sourceCaseStudySlug: cs.slug,
    relatedLessonSlugs: cs.relatedLessonSlugs,
    tags: cs.tags,
    clarificationQuestions: [
      ...(overlay.extraClarifications.length >= 4
        ? overlay.extraClarifications
        : baseDefaults.extraClarifications),
    ],
    requirementOptions: {
      functional,
      nonFunctional,
    },
    capacitySpec: {
      promptHints: {
        vi: "Ước lượng DAU, QPS trung bình/đỉnh, dung lượng lưu trữ đa năm, băng thông mạng và RAM cache cho 20% hot working set.",
        en: "Estimate DAU, avg/peak QPS, multi-year storage footprint, egress bandwidth, and RAM cache for the 20% hot working set.",
      },
      defaultInputs,
      referenceBounds: capacityBounds,
      referenceBreakdown: cs.capacityEstimation.map((item) => ({
        vi: `${item.label.vi}: ${item.formula} = ${item.result}`,
        en: `${item.label.en}: ${item.formula} = ${item.result}`,
      })),
    },
    architectureSpec: {
      starterDocument: cs.baselineArchitecture.document,
      benchmarkTraffic: cs.comparisonTrafficProfile,
      failureDrillFaults: [],
      defaultSeed: cs.defaultSeed,
      durationMs: Math.min(4000, cs.defaultDurationMs),
      objectiveRequirements: {
        requiredAnyNodeKinds:
          overlay.objectiveOverrides.requiredAnyNodeKinds ??
          baseDefaults.objectiveOverrides.requiredAnyNodeKinds!,
        requireResilienceFeature:
          overlay.objectiveOverrides.requireResilienceFeature,
        maxP95LatencyMs: overlay.objectiveOverrides.maxP95LatencyMs ?? 260,
        maxErrorRate: overlay.objectiveOverrides.maxErrorRate ?? 0.12,
        minCompletedRps:
          overlay.objectiveOverrides.minCompletedRps ??
          Math.max(20, Math.round(cs.comparisonTrafficProfile.rps * 0.65)),
        minAvailabilityPct:
          overlay.objectiveOverrides.minAvailabilityPct ?? 88,
        maxModeledMonthlyCostUsd: 6000,
      },
    },
    apiAndDataSpec: {
      minEndpoints: Math.min(2, cs.apiDesign.length),
      requiredMethods:
        requiredMethods.length > 0 ? requiredMethods : ["GET", "POST"],
      requireIdempotencyOrAuthNote: true,
      minEntities: Math.min(2, cs.dataModel.length),
      requirePartitionOrIndexKey: true,
      referenceEndpoints: cs.apiDesign,
      referenceEntities: cs.dataModel,
    },
    tradeOffQuestions,
    selfReviewChecklists: buildDomainSelfReviewChecklist(
      cs.title.vi,
      cs.title.en,
    ),
    modelSolution: {
      name: cs.scaledArchitecture.name,
      summary: cs.scaledArchitecture.summary,
      document: buildInterviewModelDocument(cs),
      keyDecisions: [
        ...cs.scaledArchitecture.architecturalHighlights,
        ...cs.bottleneckAnalysis.map((b) => b.mitigation),
      ].slice(0, 4),
      tradeOffs: cs.scaledArchitecture.tradeOffSummary,
    },
    alternativeSolutions: alternatives,
    limitations: [
      {
        vi: "Bài tập dùng mô hình mô phỏng DES trong bộ nhớ; chấm điểm tự động chỉ đánh giá các tiêu chí định lượng khách quan.",
        en: "Uses the in-memory DES simulation engine; automated rubric checks evaluate only objective quantitative criteria.",
      },
      {
        vi: "Không sử dụng AI bên ngoài để chấm điểm văn bản tự do; ghi chú tự luận phục vụ tự kiểm tra hoặc mentor đánh giá.",
        en: "No external AI grades free-text reasoning; written notes are strictly for self-review or human mentor review.",
      },
    ],
  };
}

export const CASE_STUDY_INTERVIEW_EXERCISES: ReadonlyArray<InterviewExerciseDefinition> =
  CASE_STUDIES.map((cs, idx) => convertCaseStudyToInterview(cs, idx));
