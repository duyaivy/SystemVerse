import {
  INTERVIEW_RUBRIC_CATEGORIES,
  type CapacityInputs,
  type InterviewExerciseDefinition,
  type InterviewResilienceFeature,
  type InterviewRubricCategory,
} from "@/content/schemas/interview";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import {
  estimateModeledMonthlyCost,
  type ModeledCostEstimate,
} from "@/lib/caseStudies/costModel";
import {
  runCaseStudySimulation,
  type CaseStudySimulationReport,
} from "@/lib/caseStudies/simulator";
import { normalizeLegacyNodeKind } from "@/lib/playground/catalog";
import {
  validateArchitecture,
  type ArchitectureValidationReport,
} from "@/lib/playground/validator";
import {
  evaluateCapacityEstimate,
  type CapacityEvaluationResult,
} from "./capacity";

export interface CandidateApiEndpointInput {
  readonly id: string;
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "WS";
  readonly path: string;
  readonly requestSummary: string;
  readonly responseSummary: string;
  readonly idempotencyOrAuthNote: string;
}

export interface CandidateDataEntityInput {
  readonly id: string;
  readonly name: string;
  readonly storageEngine: string;
  readonly partitionOrIndexKey: string;
  readonly fieldsSummary: string;
}

export interface InterviewSubmissionInput {
  readonly askedClarificationIds: ReadonlyArray<string>;
  readonly selectedFunctionalIds: ReadonlyArray<string>;
  readonly selectedNonFunctionalIds: ReadonlyArray<string>;
  readonly requirementsNotes?: string;
  readonly capacityInputs: CapacityInputs;
  readonly architectureDocument: ArchitectureDocument;
  readonly apiEndpoints: ReadonlyArray<CandidateApiEndpointInput>;
  readonly dataEntities: ReadonlyArray<CandidateDataEntityInput>;
  readonly tradeOffSelections: Readonly<Record<string, string>>;
  readonly tradeOffNotes?: Readonly<Record<string, string>>;
  readonly selfReviewCheckedIds: ReadonlyArray<string>;
}

export interface AutomatedRubricCheck {
  readonly id: string;
  readonly category: InterviewRubricCategory;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly passed: boolean;
  readonly actualDisplay: string;
  readonly expectedDisplay: string;
}

export interface SelfReviewCategoryReport {
  readonly category: InterviewRubricCategory;
  readonly evaluationMode: "self_review";
  readonly freeTextNotAutoGraded: true;
  readonly checkedCount: number;
  readonly totalItems: number;
  readonly itemResults: ReadonlyArray<{
    readonly id: string;
    readonly promptVi: string;
    readonly promptEn: string;
    readonly checked: boolean;
  }>;
}

export interface RubricCategoryScoreSummary {
  readonly category: InterviewRubricCategory;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly automatedPassed: number;
  readonly automatedTotal: number;
  readonly automatedPct: number;
  readonly checks: ReadonlyArray<AutomatedRubricCheck>;
  readonly selfReview: SelfReviewCategoryReport;
}

export interface InterviewEvaluationReport {
  readonly exerciseId: string;
  readonly automatedScorePct: number;
  readonly automatedPassedChecks: number;
  readonly automatedTotalChecks: number;
  readonly selfReviewCompletionPct: number;
  readonly selfReviewCheckedItems: number;
  readonly selfReviewTotalItems: number;
  readonly freeTextAutoGraded: false;
  readonly transparencyNoticeVi: string;
  readonly transparencyNoticeEn: string;
  readonly categories: ReadonlyArray<RubricCategoryScoreSummary>;
  readonly validation: ArchitectureValidationReport;
  readonly simulationReport: CaseStudySimulationReport | null;
  readonly capacityEvaluation: CapacityEvaluationResult;
  readonly modeledCost: ModeledCostEstimate;
}

export const RUBRIC_CATEGORY_META: Readonly<
  Record<
    InterviewRubricCategory,
    { readonly titleVi: string; readonly titleEn: string }
  >
> = {
  requirements: {
    titleVi: "Yêu cầu & Làm rõ Đề bài",
    titleEn: "Requirements",
  },
  scalability: {
    titleVi: "Khả năng Mở rộng (Scalability)",
    titleEn: "Scalability",
  },
  reliability: {
    titleVi: "Độ tin cậy (Reliability)",
    titleEn: "Reliability",
  },
  data_consistency: {
    titleVi: "Mô hình Dữ liệu & Nhất quán",
    titleEn: "Data Consistency",
  },
  security: {
    titleVi: "Bảo mật & Kiểm soát Truy cập",
    titleEn: "Security",
  },
  performance: {
    titleVi: "Hiệu năng & Độ trễ (Performance)",
    titleEn: "Performance",
  },
  operational_complexity: {
    titleVi: "Độ phức tạp Vận hành & Chi phí",
    titleEn: "Operational Complexity",
  },
  tradeoff_reasoning: {
    titleVi: "Tư duy Đánh đổi Kiến trúc",
    titleEn: "Trade-off Reasoning",
  },
};

function hasResilienceFeature(
  doc: ArchitectureDocument,
  feature: InterviewResilienceFeature,
): boolean {
  switch (feature) {
    case "rate_limit":
      return doc.nodes.some(
        (n) =>
          normalizeLegacyNodeKind(n.kind) === "rate_limiter" ||
          Boolean(n.config?.rateLimitEnabled),
      );
    case "circuit_breaker":
      return doc.nodes.some(
        (n) =>
          normalizeLegacyNodeKind(n.kind) === "circuit_breaker" ||
          Boolean(n.config?.circuitBreakerEnabled),
      );
    case "idempotency":
      return doc.nodes.some((n) => Boolean(n.config?.idempotencyEnabled));
    case "load_shedding":
      return doc.nodes.some((n) => Boolean(n.config?.loadSheddingEnabled));
    case "singleflight":
      return doc.nodes.some((n) => Boolean(n.config?.singleflightEnabled));
    case "health_check":
      return doc.nodes.some(
        (n) =>
          (normalizeLegacyNodeKind(n.kind) === "load_balancer" ||
            normalizeLegacyNodeKind(n.kind) === "api_gateway") &&
          n.config?.healthCheckEnabled !== false,
      );
    case "multi_region":
      return (
        (doc.groups?.filter((g) => g.kind === "region").length ?? 0) >= 2 ||
        doc.nodes.filter((n) => normalizeLegacyNodeKind(n.kind) === "app_server").length >= 2
      );
  }
}

/**
 * Transparently evaluates an interview exercise submission.
 *
 * STRICT HONESTY INVARIANT:
 * - Only objectively verifiable criteria (clarification IDs, core requirement IDs,
 *   numeric capacity bounds, structural topology rules, deterministic DES metrics,
 *   structured API/data-model fields, and multiple-choice trade-off answers) are
 *   scored automatically.
 * - Free-text notes (`requirementsNotes`, `tradeOffNotes`) are NEVER scored or
 *   parsed for fake intelligent feedback; subjective reasoning uses explicit
 *   self-review checklists.
 */
export function evaluateInterviewSubmission(
  exercise: InterviewExerciseDefinition,
  submission: InterviewSubmissionInput,
): InterviewEvaluationReport {
  const validation = validateArchitecture(submission.architectureDocument);
  const capacityEvaluation = evaluateCapacityEstimate(
    submission.capacityInputs,
    exercise.capacitySpec,
  );
  const modeledCost = estimateModeledMonthlyCost(submission.architectureDocument);

  const simulationReport = validation.validForSimulation
    ? runCaseStudySimulation(submission.architectureDocument, {
        seed: exercise.architectureSpec.defaultSeed,
        durationMs: exercise.architectureSpec.durationMs,
        trafficOverride: exercise.architectureSpec.benchmarkTraffic,
        faultRules: exercise.architectureSpec.failureDrillFaults,
      })
    : null;

  const checks: AutomatedRubricCheck[] = [];

  // 1. Requirements (Clarification questions + Core FR/NFR selection)
  const keyClarifications = exercise.clarificationQuestions.filter(
    (q) => q.isKeyClarification,
  );
  const askedSet = new Set(submission.askedClarificationIds);
  const askedKeyCount = keyClarifications.filter((q) => askedSet.has(q.id)).length;
  const minKeyClarifications = Math.max(1, Math.ceil(keyClarifications.length * 0.5));
  checks.push({
    id: "req-clarifications",
    category: "requirements",
    labelVi: "Hỏi câu hỏi làm rõ cốt lõi",
    labelEn: "Core clarifying questions asked",
    passed: askedKeyCount >= minKeyClarifications,
    actualDisplay: `${askedKeyCount}/${keyClarifications.length}`,
    expectedDisplay: `>= ${minKeyClarifications}`,
  });

  const coreFunc = exercise.requirementOptions.functional.filter((r) => r.isCore);
  const coreNfr = exercise.requirementOptions.nonFunctional.filter((r) => r.isCore);
  const funcSet = new Set(submission.selectedFunctionalIds);
  const nfrSet = new Set(submission.selectedNonFunctionalIds);
  const selectedCoreTotal =
    coreFunc.filter((r) => funcSet.has(r.id)).length +
    coreNfr.filter((r) => nfrSet.has(r.id)).length;
  const totalCoreReqs = coreFunc.length + coreNfr.length;
  const minCoreReqs = Math.max(1, Math.ceil(totalCoreReqs * 0.6));
  checks.push({
    id: "req-core-selection",
    category: "requirements",
    labelVi: "Xác định yêu cầu chức năng & phi chức năng cốt lõi",
    labelEn: "Core functional & NFR selection",
    passed: selectedCoreTotal >= minCoreReqs,
    actualDisplay: `${selectedCoreTotal}/${totalCoreReqs}`,
    expectedDisplay: `>= ${minCoreReqs}`,
  });

  // 2. Scalability (Capacity estimation bounds + required tiers + DES completedRps)
  const minCapPass = Math.ceil(capacityEvaluation.totalChecks * 0.6);
  checks.push({
    id: "scale-capacity-math",
    category: "scalability",
    labelVi: "Ước lượng năng lực nằm trong dải bậc độ lớn tham chiếu",
    labelEn: "Capacity estimation within reference bounds",
    passed: capacityEvaluation.passedCount >= minCapPass,
    actualDisplay: `${capacityEvaluation.passedCount}/${capacityEvaluation.totalChecks}`,
    expectedDisplay: `>= ${minCapPass}`,
  });

  const presentKinds = new Set(
    submission.architectureDocument.nodes.map((n) =>
      normalizeLegacyNodeKind(n.kind),
    ),
  );
  const objReq = exercise.architectureSpec.objectiveRequirements;
  const matchedTierGroups = objReq.requiredAnyNodeKinds.filter((group) =>
    group.some((kind) => presentKinds.has(normalizeLegacyNodeKind(kind))),
  ).length;
  checks.push({
    id: "scale-required-tiers",
    category: "scalability",
    labelVi: "Bao gồm đủ các tầng kiến trúc bắt buộc",
    labelEn: "Required architecture tiers present",
    passed: matchedTierGroups === objReq.requiredAnyNodeKinds.length,
    actualDisplay: `${matchedTierGroups}/${objReq.requiredAnyNodeKinds.length}`,
    expectedDisplay: `${objReq.requiredAnyNodeKinds.length}/${objReq.requiredAnyNodeKinds.length}`,
  });

  const completedRps = simulationReport?.throughput.completedRps ?? 0;
  checks.push({
    id: "scale-throughput",
    category: "scalability",
    labelVi: "Thông lượng mô phỏng DES đạt ngưỡng mục tiêu",
    labelEn: "Simulated DES completed throughput",
    passed: simulationReport !== null && completedRps >= objReq.minCompletedRps,
    actualDisplay: `${completedRps.toFixed(1)} RPS`,
    expectedDisplay: `>= ${objReq.minCompletedRps} RPS`,
  });

  // 3. Reliability (No blocking errors + error rate & availability + resilience feature)
  checks.push({
    id: "rel-valid-graph",
    category: "reliability",
    labelVi: "Topology hợp lệ không có lỗi chặn cấu trúc",
    labelEn: "Zero blocking topology validation errors",
    passed: validation.validForSimulation,
    actualDisplay: `${validation.errors.length} errors`,
    expectedDisplay: "0 errors",
  });

  const availPct = simulationReport?.availability.overallAvailabilityPct ?? 0;
  const errRate = simulationReport?.errors.errorRate ?? 1;
  checks.push({
    id: "rel-availability-slo",
    category: "reliability",
    labelVi: "Khả dụng & tỉ lệ lỗi dưới tải kiểm thử",
    labelEn: "Availability & error rate under benchmark drill",
    passed:
      simulationReport !== null &&
      availPct >= objReq.minAvailabilityPct &&
      errRate <= objReq.maxErrorRate,
    actualDisplay: `${availPct.toFixed(1)}% (${(errRate * 100).toFixed(1)}% err)`,
    expectedDisplay: `>= ${objReq.minAvailabilityPct}% (<= ${(objReq.maxErrorRate * 100).toFixed(0)}% err)`,
  });

  if (objReq.requireResilienceFeature) {
    const hasFeature = hasResilienceFeature(
      submission.architectureDocument,
      objReq.requireResilienceFeature,
    );
    checks.push({
      id: "rel-resilience-pattern",
      category: "reliability",
      labelVi: `Áp dụng cơ chế chịu lỗi (${objReq.requireResilienceFeature})`,
      labelEn: `Resilience pattern enabled (${objReq.requireResilienceFeature})`,
      passed: hasFeature,
      actualDisplay: hasFeature ? "Enabled" : "Missing",
      expectedDisplay: objReq.requireResilienceFeature,
    });
  }

  // 4. Data Consistency (Entities count + Partition/Index key + Storage tier)
  const validEntities = submission.dataEntities.filter(
    (e) =>
      e.name.trim().length > 0 &&
      e.storageEngine.trim().length > 0 &&
      (!exercise.apiAndDataSpec.requirePartitionOrIndexKey ||
        e.partitionOrIndexKey.trim().length > 0),
  );
  checks.push({
    id: "data-model-entities",
    category: "data_consistency",
    labelVi: "Định nghĩa Data Model kèm Partition/Index Key rõ ràng",
    labelEn: "Structured Data Model entities with partition/index keys",
    passed: validEntities.length >= exercise.apiAndDataSpec.minEntities,
    actualDisplay: `${validEntities.length} entities`,
    expectedDisplay: `>= ${exercise.apiAndDataSpec.minEntities}`,
  });

  const hasStorageNode =
    presentKinds.has("sql_database") ||
    presentKinds.has("nosql_database") ||
    presentKinds.has("object_storage") ||
    presentKinds.has("database_replica");
  checks.push({
    id: "data-storage-tier",
    category: "data_consistency",
    labelVi: "Có tầng lưu trữ bền vững trong kiến trúc",
    labelEn: "Durable storage tier modeled in topology",
    passed: hasStorageNode,
    actualDisplay: hasStorageNode ? "Present" : "Missing",
    expectedDisplay: "Storage tier",
  });

  // 5. Security (API endpoints auth/idempotency notes + protective ingress/rate-limit)
  const validEndpoints = submission.apiEndpoints.filter(
    (ep) =>
      ep.path.trim().length > 0 &&
      (!exercise.apiAndDataSpec.requireIdempotencyOrAuthNote ||
        ep.idempotencyOrAuthNote.trim().length > 0),
  );
  const methodsCovered = new Set(validEndpoints.map((e) => e.method));
  const hasRequiredMethods = exercise.apiAndDataSpec.requiredMethods.every(
    (m) => methodsCovered.has(m),
  );
  checks.push({
    id: "sec-api-contracts",
    category: "security",
    labelVi: "API spec đầy đủ phương thức & ghi chú Auth/Idempotency",
    labelEn: "API contracts cover required methods & auth/idempotency notes",
    passed:
      validEndpoints.length >= exercise.apiAndDataSpec.minEndpoints &&
      hasRequiredMethods,
    actualDisplay: `${validEndpoints.length} endpoints`,
    expectedDisplay: `>= ${exercise.apiAndDataSpec.minEndpoints} (${exercise.apiAndDataSpec.requiredMethods.join(", ")})`,
  });

  const hasSecurityBoundary =
    presentKinds.has("api_gateway") ||
    presentKinds.has("rate_limiter") ||
    submission.architectureDocument.nodes.some((n) =>
      Boolean(n.config?.rateLimitEnabled || n.config?.idempotencyEnabled),
    );
  checks.push({
    id: "sec-edge-guard",
    category: "security",
    labelVi: "Có lớp bảo vệ biên (API Gateway / Rate Limiter / Idempotency)",
    labelEn: "Edge/abuse guard present (API Gateway / Rate Limiter / Idempotency)",
    passed: hasSecurityBoundary,
    actualDisplay: hasSecurityBoundary ? "Configured" : "None",
    expectedDisplay: "Gateway / RateLimit / Idempotency",
  });

  // 6. Performance (DES p95 latency <= maxP95LatencyMs)
  const actualP95 = simulationReport?.latency.p95LatencyMs ?? Number.POSITIVE_INFINITY;
  checks.push({
    id: "perf-p95-latency",
    category: "performance",
    labelVi: "Độ trễ p95 mô phỏng đạt mục tiêu",
    labelEn: "Simulated p95 latency meets target",
    passed:
      simulationReport !== null && actualP95 <= objReq.maxP95LatencyMs,
    actualDisplay:
      simulationReport !== null ? `${actualP95.toFixed(1)} ms` : "N/A",
    expectedDisplay: `<= ${objReq.maxP95LatencyMs} ms`,
  });

  // 7. Operational Complexity (Bounded node sprawl + cost budget)
  const spofCount = validation.suggestions.filter(
    (s) => s.code === "SINGLE_POINT_OF_FAILURE",
  ).length;
  const maxAllowedCost = objReq.maxModeledMonthlyCostUsd ?? 5000;
  checks.push({
    id: "ops-cost-budget",
    category: "operational_complexity",
    labelVi: "Chi phí hạ tầng mô phỏng nằm trong ngân sách mục tiêu",
    labelEn: "Modeled monthly cost within operational budget",
    passed:
      modeledCost.monthlyUsd <= maxAllowedCost &&
      submission.architectureDocument.nodes.length >= 2,
    actualDisplay: `$${modeledCost.monthlyUsd}/mo`,
    expectedDisplay: `<= $${maxAllowedCost}/mo`,
  });
  checks.push({
    id: "ops-spof-hygiene",
    category: "operational_complexity",
    labelVi: "Kiểm soát độ phức tạp vận hành & cảnh báo SPOF",
    labelEn: "Operational hygiene & bounded SPOF warnings",
    passed: validation.validForSimulation && spofCount <= 3,
    actualDisplay: `${spofCount} SPOF warnings`,
    expectedDisplay: "<= 3 warnings",
  });

  // 8. Trade-off Reasoning (ONLY multiple-choice objective items; free-text is NOT scored)
  const correctTradeOffs = exercise.tradeOffQuestions.filter(
    (q) => submission.tradeOffSelections[q.id] === q.correctOptionId,
  ).length;
  const minTradeOffPass = Math.ceil(exercise.tradeOffQuestions.length * 0.6);
  checks.push({
    id: "tradeoff-mcq",
    category: "tradeoff_reasoning",
    labelVi: "Câu hỏi đánh đổi kiến trúc (trắc nghiệm khách quan)",
    labelEn: "Structured architecture trade-off questions",
    passed: correctTradeOffs >= minTradeOffPass,
    actualDisplay: `${correctTradeOffs}/${exercise.tradeOffQuestions.length}`,
    expectedDisplay: `>= ${minTradeOffPass}`,
  });

  const checkedSet = new Set(submission.selfReviewCheckedIds);

  const categories: RubricCategoryScoreSummary[] =
    INTERVIEW_RUBRIC_CATEGORIES.map((cat) => {
      const catChecks = checks.filter((c) => c.category === cat);
      const passedCount = catChecks.filter((c) => c.passed).length;
      const automatedPct =
        catChecks.length > 0
          ? Math.round((passedCount / catChecks.length) * 100)
          : 0;

      const checklistItems = exercise.selfReviewChecklists.filter(
        (item) => item.category === cat,
      );
      const itemResults = checklistItems.map((item) => ({
        id: item.id,
        promptVi: item.prompt.vi,
        promptEn: item.prompt.en,
        checked: checkedSet.has(item.id),
      }));
      const checkedCount = itemResults.filter((r) => r.checked).length;

      const meta = RUBRIC_CATEGORY_META[cat];
      return {
        category: cat,
        titleVi: meta.titleVi,
        titleEn: meta.titleEn,
        automatedPassed: passedCount,
        automatedTotal: catChecks.length,
        automatedPct,
        checks: catChecks,
        selfReview: {
          category: cat,
          evaluationMode: "self_review",
          freeTextNotAutoGraded: true,
          checkedCount,
          totalItems: itemResults.length,
          itemResults,
        },
      };
    });

  const automatedPassedChecks = checks.filter((c) => c.passed).length;
  const automatedTotalChecks = checks.length;
  const automatedScorePct =
    automatedTotalChecks > 0
      ? Math.round((automatedPassedChecks / automatedTotalChecks) * 100)
      : 0;

  const selfReviewTotalItems = categories.reduce(
    (acc, c) => acc + c.selfReview.totalItems,
    0,
  );
  const selfReviewCheckedItems = categories.reduce(
    (acc, c) => acc + c.selfReview.checkedCount,
    0,
  );
  const selfReviewCompletionPct =
    selfReviewTotalItems > 0
      ? Math.round((selfReviewCheckedItems / selfReviewTotalItems) * 100)
      : 0;

  return {
    exerciseId: exercise.id,
    automatedScorePct,
    automatedPassedChecks,
    automatedTotalChecks,
    selfReviewCompletionPct,
    selfReviewCheckedItems,
    selfReviewTotalItems,
    freeTextAutoGraded: false,
    transparencyNoticeVi:
      "Điểm tự động CHỈ đo lường các tiêu chí khách quan (câu hỏi làm rõ, yêu cầu cốt lõi, toán ước lượng năng lực, cấu trúc topology, thông số DES, API/Data Model và trắc nghiệm đánh đổi). Ghi chú văn bản tự do KHÔNG được chấm điểm tự động và dành riêng cho bạn tự đối chiếu hoặc mentor đánh giá.",
    transparencyNoticeEn:
      "Automated score evaluates ONLY objectively measurable criteria (clarification probes, core requirement picks, numeric capacity bounds, topology structure, DES telemetry, structured API/data-model fields, and multiple-choice trade-offs). Free-text notes are NEVER auto-graded and remain for self-review or human mentor review.",
    categories,
    validation,
    simulationReport,
    capacityEvaluation,
    modeledCost,
  };
}
