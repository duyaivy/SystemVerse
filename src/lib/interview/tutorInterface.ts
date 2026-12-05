import type { InterviewExerciseDefinition } from "@/content/schemas/interview";
import type { Locale } from "@/lib/i18n";

export type InterviewTutorMode = "offline_static" | "external_llm_opt_in";

export interface InterviewTutorCapabilities {
  readonly evaluatesFreeText: boolean;
  readonly supportsAdaptiveFollowUp: boolean;
  readonly requiresNetwork: boolean;
  readonly requiresUserConsent: boolean;
}

export interface InterviewTutorTurnRequest {
  readonly exercise: InterviewExerciseDefinition;
  readonly locale: Locale;
  readonly activeTab: string;
  readonly candidateQuestion?: string;
  readonly userConsentGranted: boolean;
}

export interface InterviewTutorTurnResponse {
  readonly mode: InterviewTutorMode;
  readonly adapterId: string;
  readonly message: string;
  readonly suggestedFollowUps: ReadonlyArray<string>;
  readonly disclaimer: string;
}

/**
 * Clean extension interface for an optional future LLM-powered System Design
 * interviewer. Core SystemVerse interview mode operates 100% offline with
 * zero paid AI API keys, zero LLM SDKs, and zero external data transmission.
 */
export interface InterviewTutorAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly mode: InterviewTutorMode;
  readonly capabilities: InterviewTutorCapabilities;
  getInitialPrompt(
    exercise: InterviewExerciseDefinition,
    locale: Locale,
  ): InterviewTutorTurnResponse;
  respondToTurn(
    request: InterviewTutorTurnRequest,
  ): Promise<InterviewTutorTurnResponse>;
}

export class InterviewTutorConsentError extends Error {
  constructor(adapterId: string) {
    super(
      `External AI tutor adapter "${adapterId}" requires explicit userConsentGranted=true before transmitting candidate content externally.`,
    );
    this.name = "InterviewTutorConsentError";
  }
}

export class InterviewTutorRegistry {
  private readonly adapters = new Map<string, InterviewTutorAdapter>();

  public register(adapter: InterviewTutorAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  public get(id: string): InterviewTutorAdapter | undefined {
    return this.adapters.get(id);
  }

  public list(): ReadonlyArray<InterviewTutorAdapter> {
    return [...this.adapters.values()];
  }

  public async invokeTurn(
    adapterId: string,
    request: InterviewTutorTurnRequest,
  ): Promise<InterviewTutorTurnResponse> {
    const adapter = this.adapters.get(adapterId);
    if (!adapter) {
      throw new Error(`Unknown interview tutor adapter: ${adapterId}`);
    }
    if (
      (adapter.mode === "external_llm_opt_in" ||
        adapter.capabilities.requiresUserConsent ||
        adapter.capabilities.requiresNetwork) &&
      !request.userConsentGranted
    ) {
      throw new InterviewTutorConsentError(adapterId);
    }
    return adapter.respondToTurn(request);
  }
}

/**
 * Built-in zero-network, zero-AI deterministic guide adapter.
 * Surfaces curated Socratic checklist hints directly from the exercise schema
 * and explicitly declares evaluatesFreeText = false.
 */
export const OfflineDeterministicGuideAdapter: InterviewTutorAdapter = {
  id: "offline-curated-guide",
  displayName: "SystemVerse Offline Curated Guide",
  mode: "offline_static",
  capabilities: {
    evaluatesFreeText: false,
    supportsAdaptiveFollowUp: false,
    requiresNetwork: false,
    requiresUserConsent: false,
  },

  getInitialPrompt(exercise, locale) {
    return {
      mode: "offline_static",
      adapterId: this.id,
      message:
        locale === "vi"
          ? `Hướng dẫn ngoại tuyến cho "${exercise.title.vi}": Bắt đầu bằng việc hỏi câu hỏi làm rõ quy mô & SLO, ước lượng QPS/lưu trữ, sau đó dựng topology và kiểm chứng bằng DES.`
          : `Offline guide for "${exercise.title.en}": Start by clarifying scale & SLOs, compute back-of-the-envelope QPS/storage, then wire and benchmark your topology.`,
      suggestedFollowUps: exercise.clarificationQuestions
        .filter((q) => q.isKeyClarification)
        .slice(0, 3)
        .map((q) => (locale === "vi" ? q.question.vi : q.question.en)),
      disclaimer:
        locale === "vi"
          ? "Chế độ hướng dẫn ngoại tuyến dùng bộ gợi ý tĩnh được biên soạn sẵn — không dùng AI bên ngoài và không chấm điểm văn bản tự do."
          : "Offline static guide using curated prompts — zero external AI calls and zero automated free-text grading.",
    };
  },

  async respondToTurn(request) {
    const { exercise, locale, activeTab } = request;
    const hintsByTab: Record<string, { vi: string; en: string }> = {
      clarification: {
        vi: "Ưu tiên hỏi các câu hỏi cốt lõi về tải đỉnh (peak QPS), tỉ lệ đọc/ghi, yêu cầu nhất quán và khả dụng (availability SLO).",
        en: "Prioritize key clarifications on peak QPS, read/write ratio, consistency guarantees, and availability SLOs.",
      },
      capacity: {
        vi: "Kiểm tra lại công thức: Average QPS = (DAU * req/day) / 86,400; Peak QPS = Average QPS * hệ số đỉnh; Cache 20% hot working set.",
        en: "Double-check math: Average QPS = (DAU * req/day) / 86,400; Peak QPS = Average QPS * peak factor; Cache 20% hot working set.",
      },
      architecture: {
        vi: "Chạy kiểm tra topology và mô phỏng DES: chú ý nút cổ chai (utilization >= 85%), SPOF và tính năng bảo vệ như Rate Limit / Circuit Breaker.",
        en: "Run topology validation and DES benchmark: watch for saturated bottlenecks (>= 85% utilization), SPOFs, and Rate Limit / Circuit Breaker guards.",
      },
      api: {
        vi: "Đảm bảo mỗi API nêu rõ phương thức HTTP/WS, payload chính và ghi chú xác thực hoặc idempotency; mỗi bảng dữ liệu có partition/index key rõ ràng.",
        en: "Ensure each API specifies HTTP/WS method, key fields, and auth/idempotency notes; each data entity needs an explicit partition or index key.",
      },
      tradeoffs: {
        vi: "Với các câu hỏi đánh đổi, hãy cân nhắc sự đánh đổi giữa độ trễ, chi phí vận hành, nhất quán (CAP/PACELC) và độ phức tạp triển khai.",
        en: "For trade-off questions, weigh latency, operational complexity, consistency (CAP/PACELC), and failure isolation.",
      },
    };

    const selectedHint = hintsByTab[activeTab] ?? hintsByTab.architecture!;

    return {
      mode: "offline_static",
      adapterId: this.id,
      message: locale === "vi" ? selectedHint.vi : selectedHint.en,
      suggestedFollowUps: exercise.capacitySpec.referenceBreakdown
        .slice(0, 2)
        .map((b) => (locale === "vi" ? b.vi : b.en)),
      disclaimer:
        locale === "vi"
          ? "Gợi ý tĩnh ngoại tuyến (không gửi nội dung của bạn ra ngoài trình duyệt)."
          : "Static offline guide (no user content leaves your browser).",
    };
  },
};

export function createDefaultInterviewTutorRegistry(): InterviewTutorRegistry {
  const registry = new InterviewTutorRegistry();
  registry.register(OfflineDeterministicGuideAdapter);
  return registry;
}
