import { SimulationEngine } from "@/engine/engine";
import type { SimulationSnapshot } from "@/engine/types";
import type { ArchitectureDocument } from "@/lib/backendContracts";

type ArchitectureFaultDoc = NonNullable<ArchitectureDocument["faults"]>[number];
import type {
  ArchitectureVariant,
  CaseStudyChallenge,
  CaseStudyDefinition,
  CaseStudyFaultRule,
  TrafficProfile,
} from "@/content/schemas/caseStudy";
import { normalizeLegacyNodeKind } from "@/lib/playground/catalog";
import {
  analyzeBottlenecksAndPropagation,
  compileArchitectureToSimulationConfig,
  type BottleneckAnalysisReport,
} from "@/lib/playground/compiler";
import {
  validateArchitecture,
  type ArchitectureValidationReport,
} from "@/lib/playground/validator";
import {
  buildChallengeDocument,
  type ChallengeLeverValues,
} from "./challengeTransform";
import {
  estimateModeledMonthlyCost,
  type ModeledCostEstimate,
} from "./costModel";

export interface CaseStudySimTimePoint {
  readonly simTimeMs: number;
  readonly incomingRps: number;
  readonly completedRps: number;
  readonly p50LatencyMs: number;
  readonly p95LatencyMs: number;
  readonly p99LatencyMs: number;
  readonly errorRatePct: number;
  readonly queueDepth: number;
}

export interface CaseStudySimulationReport {
  readonly seed: number | string;
  readonly durationMs: number;
  readonly timeSeries: ReadonlyArray<CaseStudySimTimePoint>;
  readonly throughput: {
    readonly incomingRps: number;
    readonly completedRps: number;
    readonly totalRequests: number;
    readonly successfulRequests: number;
  };
  readonly latency: {
    readonly averageLatencyMs: number;
    readonly p50LatencyMs: number;
    readonly p95LatencyMs: number;
    readonly p99LatencyMs: number;
  };
  readonly errors: {
    readonly errorRate: number;
    readonly failedRequests: number;
    readonly rejectedRequests: number;
    readonly timeoutCount: number;
  };
  readonly queue: {
    readonly finalQueueDepth: number;
    readonly peakQueueDepth: number;
    readonly maxNodeQueueDepth: number;
  };
  readonly availability: {
    readonly overallAvailabilityPct: number;
    readonly failureWindowAvailabilityPct: number;
    readonly hasModeledFailure: boolean;
    readonly failureStartMs: number | null;
    readonly healthyNodeRatioAtEnd: number;
  };
  readonly utilization: {
    readonly meanNodeUtilization: number;
    readonly peakNodeUtilization: number;
    readonly bottleneckNodeId: string | null;
    readonly bottleneckNodeLabel: string | null;
  };
  readonly domainSignals: {
    readonly primaryDbProcessedCount: number;
    readonly primaryDbLoadRatio: number;
    readonly cacheHitRatio: number | null;
    readonly duplicateSideEffects: number;
    readonly idempotencyHits: number;
    readonly dlqRoutedCount: number;
    readonly circuitBreakerTrips: number;
    readonly loadShedCount: number;
    readonly staleReads: number;
  };
  readonly modeledCost: ModeledCostEstimate;
  readonly finalSnapshot: SimulationSnapshot;
  readonly bottleneckReport: BottleneckAnalysisReport;
}

export interface CaseStudyComparisonReport {
  readonly seed: number | string;
  readonly durationMs: number;
  readonly trafficProfile: TrafficProfile;
  readonly variantA: ArchitectureVariant;
  readonly variantB: ArchitectureVariant;
  readonly reportA: CaseStudySimulationReport;
  readonly reportB: CaseStudySimulationReport;
  readonly deltas: {
    readonly completedRpsDelta: number;
    readonly p50LatencyDeltaMs: number;
    readonly p95LatencyDeltaMs: number;
    readonly p99LatencyDeltaMs: number;
    readonly errorRateDeltaPct: number;
    readonly peakQueueDepthDelta: number;
    readonly failureAvailabilityDeltaPct: number;
    readonly peakUtilizationDeltaPct: number;
    readonly monthlyCostDeltaUsd: number;
  };
}

export interface ChallengeCriterionResult {
  readonly id: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly passed: boolean;
  readonly actualDisplay: string;
  readonly targetDisplay: string;
}

export interface CaseStudyChallengeEvaluation {
  readonly passed: boolean;
  readonly validation: ArchitectureValidationReport;
  readonly report: CaseStudySimulationReport | null;
  readonly criteriaResults: ReadonlyArray<ChallengeCriterionResult>;
  readonly document: ArchitectureDocument;
}

/**
 * Resolves portable CaseStudyFaultRule selectors against any concrete variant
 * ArchitectureDocument.
 */
export function resolveFaultRulesForDocument(
  doc: ArchitectureDocument,
  faultRules: ReadonlyArray<CaseStudyFaultRule>,
): ArchitectureFaultDoc[] {
  const nodeIds = new Set(doc.nodes.map((n) => n.id));
  const edgeIds = new Set(doc.connections.map((c) => c.id));
  const nodeKindMap = new Map(
    doc.nodes.map((n) => [n.id, normalizeLegacyNodeKind(n.kind)]),
  );

  const resolved: ArchitectureFaultDoc[] = [];

  for (const rule of faultRules) {
    let targetId: string | null = null;
    const sel = rule.targetSelector;

    if (sel.by === "node_id") {
      if (nodeIds.has(sel.id)) targetId = sel.id;
    } else if (sel.by === "edge_id") {
      if (edgeIds.has(sel.id)) targetId = sel.id;
    } else if (sel.by === "node_kind") {
      const targetKind = normalizeLegacyNodeKind(sel.nodeKind);
      const matches = doc.nodes.filter(
        (n) => normalizeLegacyNodeKind(n.kind) === targetKind,
      );
      const pick = matches[sel.index ?? 0];
      if (pick) targetId = pick.id;
    } else if (sel.by === "edge_from_kind") {
      const sourceKind = normalizeLegacyNodeKind(sel.sourceKind);
      const matches = doc.connections.filter(
        (c) => nodeKindMap.get(c.sourceId) === sourceKind,
      );
      const pick = matches[sel.index ?? 0];
      if (pick) targetId = pick.id;
    }

    if (!targetId) continue;

    resolved.push({
      id: rule.id,
      kind: rule.kind,
      targetId,
      startAtMs: rule.startAtMs,
      magnitude: rule.magnitude,
    });
  }

  return resolved;
}

/**
 * Clones an ArchitectureDocument and uniformly applies an identical traffic
 * profile + optional portable fault rules across all client nodes so variant
 * comparisons remain fair and immutable.
 */
export function applyTrafficAndFaults(
  doc: ArchitectureDocument,
  trafficOverride?: TrafficProfile,
  faultRules?: ReadonlyArray<CaseStudyFaultRule>,
): ArchitectureDocument {
  const nextNodes = doc.nodes.map((node) => {
    const kind = normalizeLegacyNodeKind(node.kind);
    if (kind !== "client" || !trafficOverride) {
      return {
        ...node,
        position: node.position ? { ...node.position } : undefined,
        config: node.config ? { ...node.config } : undefined,
      };
    }

    return {
      ...node,
      position: node.position ? { ...node.position } : undefined,
      config: {
        ...(node.config ?? {}),
        arrivalKind: trafficOverride.arrivalKind,
        rps: trafficOverride.rps,
        burstRps: trafficOverride.burstRps,
        burstEveryMs: trafficOverride.burstEveryMs,
        burstDurationMs: trafficOverride.burstDurationMs,
        requestTimeoutMs:
          trafficOverride.requestTimeoutMs ??
          node.config?.requestTimeoutMs ??
          4000,
      },
    };
  });

  const baseCloned: ArchitectureDocument = {
    schemaVersion: doc.schemaVersion,
    presetKey: doc.presetKey,
    nodes: nextNodes,
    connections: doc.connections.map((c) => ({ ...c })),
    groups: doc.groups
      ? doc.groups.map((g) => ({
          ...g,
          memberNodeIds: [...g.memberNodeIds],
        }))
      : undefined,
    faults: doc.faults ? doc.faults.map((f) => ({ ...f })) : undefined,
    simulationConfig: doc.simulationConfig
      ? { ...doc.simulationConfig }
      : undefined,
    notes: doc.notes,
  };

  if (faultRules) {
    baseCloned.faults = resolveFaultRulesForDocument(baseCloned, faultRules);
  }

  return baseCloned;
}

/**
 * Executes a deterministic SimulationEngine run on an ArchitectureDocument
 * and extracts normalized educational telemetry + modeled USD cost.
 */
export function runCaseStudySimulation(
  doc: ArchitectureDocument,
  options: {
    readonly seed: number | string;
    readonly durationMs: number;
    readonly tickStepMs?: number;
    readonly trafficOverride?: TrafficProfile;
    readonly faultRules?: ReadonlyArray<CaseStudyFaultRule>;
  },
): CaseStudySimulationReport {
  const durationMs = Math.max(1000, Math.min(15_000, options.durationMs));
  const tickStepMs = Math.max(100, Math.min(1000, options.tickStepMs ?? 250));
  const preparedDoc = applyTrafficAndFaults(
    doc,
    options.trafficOverride,
    options.faultRules,
  );
  const compiled = compileArchitectureToSimulationConfig(preparedDoc, {
    seed: options.seed,
  });
  const engine = new SimulationEngine(compiled.config);

  const activeFaults = preparedDoc.faults ?? [];
  const hasModeledFailure = activeFaults.length > 0;
  const failureStartMs = hasModeledFailure
    ? Math.min(...activeFaults.map((f) => f.startAtMs))
    : null;

  let preFailureSettled = 0;
  let preFailureSuccess = 0;

  const timeSeries: CaseStudySimTimePoint[] = [];
  let peakQueueDepth = 0;
  let maxNodeQueueDepth = 0;
  let finalSnapshot = engine.getSnapshot();

  for (let elapsed = tickStepMs; elapsed <= durationMs; elapsed += tickStepMs) {
    const snap = engine.runUntil(elapsed);
    finalSnapshot = snap;

    if (failureStartMs !== null && snap.simTimeMs < failureStartMs) {
      preFailureSettled =
        snap.metrics.successfulRequests +
        snap.metrics.failedRequests +
        snap.metrics.rejectedRequests +
        snap.metrics.timeoutCount;
      preFailureSuccess = snap.metrics.successfulRequests;
    }

    if (snap.metrics.queueDepth > peakQueueDepth) {
      peakQueueDepth = snap.metrics.queueDepth;
    }
    for (const node of Object.values(snap.nodes)) {
      if (node.queueDepth > maxNodeQueueDepth) {
        maxNodeQueueDepth = node.queueDepth;
      }
    }

    timeSeries.push({
      simTimeMs: snap.simTimeMs,
      incomingRps: Math.round(snap.metrics.incomingRps * 10) / 10,
      completedRps: Math.round(snap.metrics.completedRps * 10) / 10,
      p50LatencyMs: Math.round(snap.metrics.p50LatencyMs * 10) / 10,
      p95LatencyMs: Math.round(snap.metrics.p95LatencyMs * 10) / 10,
      p99LatencyMs: Math.round(snap.metrics.p99LatencyMs * 10) / 10,
      errorRatePct: Math.round(snap.metrics.errorRate * 1000) / 10,
      queueDepth: snap.metrics.queueDepth,
    });
  }

  if (finalSnapshot.simTimeMs < durationMs) {
    finalSnapshot = engine.runUntil(durationMs);
  }

  const nodeKindById = new Map(
    preparedDoc.nodes.map((n) => [n.id, normalizeLegacyNodeKind(n.kind)]),
  );
  const nodeSnapshots = Object.values(finalSnapshot.nodes);
  const nonClientNodes = nodeSnapshots.filter((n) => n.kind !== "client");

  let utilizationSum = 0;
  let peakNodeUtilization = 0;
  let bottleneckNodeId: string | null = null;
  let bottleneckNodeLabel: string | null = null;
  let healthyCount = 0;

  let primaryDbProcessedCount = 0;
  let cacheHits = 0;
  let cacheLookups = 0;
  let duplicateSideEffects = 0;
  let idempotencyHits = 0;
  let dlqRoutedCount = 0;
  let circuitBreakerTrips = 0;
  let loadShedCount = 0;
  let staleReads = 0;

  for (const node of nonClientNodes) {
    utilizationSum += node.modeledUtilization;
    if (node.modeledUtilization > peakNodeUtilization) {
      peakNodeUtilization = node.modeledUtilization;
      bottleneckNodeId = node.id;
      bottleneckNodeLabel = node.label;
    }
    if (node.status === "healthy") {
      healthyCount += 1;
    }

    const docKind = nodeKindById.get(node.id);
    if (docKind === "sql_database" || docKind === "nosql_database") {
      primaryDbProcessedCount += node.processedCount;
    }

    if (node.cacheStats && docKind === "cache") {
      cacheHits += node.cacheStats.hits;
      cacheLookups += node.cacheStats.hits + node.cacheStats.misses;
    }
    if (node.resilienceStats) {
      duplicateSideEffects += node.resilienceStats.duplicateSideEffects;
      idempotencyHits += node.resilienceStats.idempotencyHits;
      dlqRoutedCount += node.resilienceStats.dlqRoutedCount;
      loadShedCount += node.resilienceStats.loadShedCount;
    }
    if (node.circuitBreakerStats) {
      circuitBreakerTrips += node.circuitBreakerStats.tripCount;
    }
    if (node.replicaStats) {
      staleReads += node.replicaStats.staleReads;
    }
  }

  // Fallback to CDN/DNS cache stats if no dedicated Redis cache node is present
  if (cacheLookups === 0) {
    for (const node of nonClientNodes) {
      if (node.cacheStats) {
        cacheHits += node.cacheStats.hits;
        cacheLookups += node.cacheStats.hits + node.cacheStats.misses;
      }
    }
  }

  const totalRequests = finalSnapshot.metrics.totalRequests;
  const successfulRequests = finalSnapshot.metrics.successfulRequests;
  const settledRequests =
    successfulRequests +
    finalSnapshot.metrics.failedRequests +
    finalSnapshot.metrics.rejectedRequests +
    finalSnapshot.metrics.timeoutCount;
  const overallAvailabilityPct =
    settledRequests > 0
      ? Math.min(100, Math.max(0, (successfulRequests / settledRequests) * 100))
      : 100;

  let failureWindowAvailabilityPct = overallAvailabilityPct;
  if (hasModeledFailure) {
    const windowSettled = Math.max(0, settledRequests - preFailureSettled);
    const windowSuccess = Math.max(0, successfulRequests - preFailureSuccess);
    failureWindowAvailabilityPct =
      windowSettled > 0
        ? Math.min(100, Math.max(0, (windowSuccess / windowSettled) * 100))
        : overallAvailabilityPct;
  }

  const primaryDbLoadRatio =
    totalRequests > 0 ? primaryDbProcessedCount / totalRequests : 0;

  return {
    seed: finalSnapshot.seed,
    durationMs,
    timeSeries,
    throughput: {
      incomingRps: finalSnapshot.metrics.incomingRps,
      completedRps: finalSnapshot.metrics.completedRps,
      totalRequests,
      successfulRequests,
    },
    latency: {
      averageLatencyMs: finalSnapshot.metrics.averageLatencyMs,
      p50LatencyMs: finalSnapshot.metrics.p50LatencyMs,
      p95LatencyMs: finalSnapshot.metrics.p95LatencyMs,
      p99LatencyMs: finalSnapshot.metrics.p99LatencyMs,
    },
    errors: {
      errorRate: finalSnapshot.metrics.errorRate,
      failedRequests: finalSnapshot.metrics.failedRequests,
      rejectedRequests: finalSnapshot.metrics.rejectedRequests,
      timeoutCount: finalSnapshot.metrics.timeoutCount,
    },
    queue: {
      finalQueueDepth: finalSnapshot.metrics.queueDepth,
      peakQueueDepth,
      maxNodeQueueDepth,
    },
    availability: {
      overallAvailabilityPct,
      failureWindowAvailabilityPct,
      hasModeledFailure,
      failureStartMs,
      healthyNodeRatioAtEnd:
        nonClientNodes.length > 0 ? healthyCount / nonClientNodes.length : 1,
    },
    utilization: {
      meanNodeUtilization:
        nonClientNodes.length > 0 ? utilizationSum / nonClientNodes.length : 0,
      peakNodeUtilization,
      bottleneckNodeId,
      bottleneckNodeLabel,
    },
    domainSignals: {
      primaryDbProcessedCount,
      primaryDbLoadRatio,
      cacheHitRatio: cacheLookups > 0 ? cacheHits / cacheLookups : null,
      duplicateSideEffects,
      idempotencyHits,
      dlqRoutedCount,
      circuitBreakerTrips,
      loadShedCount,
      staleReads,
    },
    modeledCost: estimateModeledMonthlyCost(preparedDoc),
    finalSnapshot,
    bottleneckReport: analyzeBottlenecksAndPropagation(
      finalSnapshot,
      preparedDoc,
    ),
  };
}

/**
 * Compares two ArchitectureVariants under strictly identical traffic assumptions,
 * random seed, duration, and modeled fault schedule.
 */
export function runCaseStudyComparison(
  variantA: ArchitectureVariant,
  variantB: ArchitectureVariant,
  options: {
    readonly seed: number | string;
    readonly durationMs: number;
    readonly trafficProfile: TrafficProfile;
    readonly faultRules?: ReadonlyArray<CaseStudyFaultRule>;
  },
): CaseStudyComparisonReport {
  const reportA = runCaseStudySimulation(variantA.document, {
    seed: options.seed,
    durationMs: options.durationMs,
    trafficOverride: options.trafficProfile,
    faultRules: options.faultRules,
  });

  const reportB = runCaseStudySimulation(variantB.document, {
    seed: options.seed,
    durationMs: options.durationMs,
    trafficOverride: options.trafficProfile,
    faultRules: options.faultRules,
  });

  return {
    seed: options.seed,
    durationMs: options.durationMs,
    trafficProfile: options.trafficProfile,
    variantA,
    variantB,
    reportA,
    reportB,
    deltas: {
      completedRpsDelta:
        reportB.throughput.completedRps - reportA.throughput.completedRps,
      p50LatencyDeltaMs:
        reportB.latency.p50LatencyMs - reportA.latency.p50LatencyMs,
      p95LatencyDeltaMs:
        reportB.latency.p95LatencyMs - reportA.latency.p95LatencyMs,
      p99LatencyDeltaMs:
        reportB.latency.p99LatencyMs - reportA.latency.p99LatencyMs,
      errorRateDeltaPct:
        (reportB.errors.errorRate - reportA.errors.errorRate) * 100,
      peakQueueDepthDelta:
        reportB.queue.peakQueueDepth - reportA.queue.peakQueueDepth,
      failureAvailabilityDeltaPct:
        reportB.availability.failureWindowAvailabilityPct -
        reportA.availability.failureWindowAvailabilityPct,
      peakUtilizationDeltaPct:
        (reportB.utilization.peakNodeUtilization -
          reportA.utilization.peakNodeUtilization) *
        100,
      monthlyCostDeltaUsd:
        reportB.modeledCost.monthlyUsd - reportA.modeledCost.monthlyUsd,
    },
  };
}

/**
 * Evaluates a learner's challenge architecture deterministically using
 * SimulationEngine metrics and modeled cost/domain rules.
 */
export function evaluateCaseStudyChallenge(
  caseStudy: CaseStudyDefinition | CaseStudyChallenge,
  activeModuleIds: ReadonlyArray<string>,
  leverValues: ChallengeLeverValues,
  options?: { readonly seed?: number; readonly durationMs?: number },
): CaseStudyChallengeEvaluation {
  const challenge =
    "practiceChallenge" in caseStudy ? caseStudy.practiceChallenge : caseStudy;

  const doc = buildChallengeDocument(challenge, activeModuleIds, leverValues);
  const validation = validateArchitecture(doc);

  if (!validation.validForSimulation) {
    return {
      passed: false,
      validation,
      report: null,
      criteriaResults: [
        {
          id: "valid-topology",
          labelVi: "Kiến trúc hợp lệ cho mô phỏng",
          labelEn: "Valid topology for simulation",
          passed: false,
          actualDisplay: `${validation.errors.length} error(s)`,
          targetDisplay: "0 blocking errors",
        },
      ],
      document: doc,
    };
  }

  const report = runCaseStudySimulation(doc, {
    seed: options?.seed ?? challenge.seed,
    durationMs: options?.durationMs ?? challenge.durationMs,
    trafficOverride: challenge.trafficOverride,
    faultRules: challenge.faultRules,
  });

  const c = challenge.criteria;
  const settled =
    report.throughput.successfulRequests +
    report.errors.failedRequests +
    report.errors.rejectedRequests +
    report.errors.timeoutCount;

  const criteriaResults: ChallengeCriterionResult[] = [
    {
      id: "minSettledRequests",
      labelVi: "Số request hoàn tất tối thiểu",
      labelEn: "Minimum settled requests",
      passed: settled >= c.minSettledRequests,
      actualDisplay: `${settled}`,
      targetDisplay: `>= ${c.minSettledRequests}`,
    },
  ];

  if (c.minCompletedRps !== undefined) {
    criteriaResults.push({
      id: "minCompletedRps",
      labelVi: "Thông lượng hoàn thành (RPS)",
      labelEn: "Completed throughput (RPS)",
      passed: report.throughput.completedRps >= c.minCompletedRps,
      actualDisplay: `${report.throughput.completedRps.toFixed(1)} rps`,
      targetDisplay: `>= ${c.minCompletedRps} rps`,
    });
  }

  if (c.maxP95LatencyMs !== undefined) {
    criteriaResults.push({
      id: "maxP95LatencyMs",
      labelVi: "Độ trễ p95 tối đa",
      labelEn: "Max p95 latency",
      passed: report.latency.p95LatencyMs <= c.maxP95LatencyMs,
      actualDisplay: `${report.latency.p95LatencyMs.toFixed(1)} ms`,
      targetDisplay: `<= ${c.maxP95LatencyMs} ms`,
    });
  }

  if (c.maxP99LatencyMs !== undefined) {
    criteriaResults.push({
      id: "maxP99LatencyMs",
      labelVi: "Độ trễ p99 tối đa",
      labelEn: "Max p99 latency",
      passed: report.latency.p99LatencyMs <= c.maxP99LatencyMs,
      actualDisplay: `${report.latency.p99LatencyMs.toFixed(1)} ms`,
      targetDisplay: `<= ${c.maxP99LatencyMs} ms`,
    });
  }

  if (c.maxErrorRate !== undefined) {
    criteriaResults.push({
      id: "maxErrorRate",
      labelVi: "Tỷ lệ lỗi tối đa",
      labelEn: "Max error rate",
      passed: report.errors.errorRate <= c.maxErrorRate,
      actualDisplay: `${(report.errors.errorRate * 100).toFixed(1)}%`,
      targetDisplay: `<= ${(c.maxErrorRate * 100).toFixed(1)}%`,
    });
  }

  if (c.minAvailabilityPct !== undefined) {
    criteriaResults.push({
      id: "minAvailabilityPct",
      labelVi: "Độ khả dụng toàn phiên",
      labelEn: "Overall availability",
      passed: report.availability.overallAvailabilityPct >= c.minAvailabilityPct,
      actualDisplay: `${report.availability.overallAvailabilityPct.toFixed(1)}%`,
      targetDisplay: `>= ${c.minAvailabilityPct.toFixed(1)}%`,
    });
  }

  if (c.minFailureWindowAvailabilityPct !== undefined) {
    criteriaResults.push({
      id: "minFailureWindowAvailabilityPct",
      labelVi: "Độ khả dụng khi xảy ra lỗi",
      labelEn: "Availability during failure window",
      passed:
        report.availability.failureWindowAvailabilityPct >=
        c.minFailureWindowAvailabilityPct,
      actualDisplay: `${report.availability.failureWindowAvailabilityPct.toFixed(1)}%`,
      targetDisplay: `>= ${c.minFailureWindowAvailabilityPct.toFixed(1)}%`,
    });
  }

  if (c.maxPeakQueueDepth !== undefined) {
    criteriaResults.push({
      id: "maxPeakQueueDepth",
      labelVi: "Độ sâu hàng đợi đỉnh tối đa",
      labelEn: "Max peak queue depth",
      passed: report.queue.peakQueueDepth <= c.maxPeakQueueDepth,
      actualDisplay: `${report.queue.peakQueueDepth}`,
      targetDisplay: `<= ${c.maxPeakQueueDepth}`,
    });
  }

  if (c.maxPrimaryDbLoadRatio !== undefined) {
    criteriaResults.push({
      id: "maxPrimaryDbLoadRatio",
      labelVi: "Tỷ lệ tải đọc/ghi đánh vào Primary DB",
      labelEn: "Primary DB request load ratio",
      passed:
        report.domainSignals.primaryDbLoadRatio <= c.maxPrimaryDbLoadRatio,
      actualDisplay: `${(report.domainSignals.primaryDbLoadRatio * 100).toFixed(1)}%`,
      targetDisplay: `<= ${(c.maxPrimaryDbLoadRatio * 100).toFixed(1)}%`,
    });
  }

  if (c.minCacheHitRatio !== undefined) {
    const hitRatio = report.domainSignals.cacheHitRatio ?? 0;
    criteriaResults.push({
      id: "minCacheHitRatio",
      labelVi: "Tỷ lệ Cache Hit tối thiểu",
      labelEn: "Minimum cache hit ratio",
      passed: hitRatio >= c.minCacheHitRatio,
      actualDisplay: `${(hitRatio * 100).toFixed(1)}%`,
      targetDisplay: `>= ${(c.minCacheHitRatio * 100).toFixed(1)}%`,
    });
  }

  if (c.maxDuplicateSideEffects !== undefined) {
    criteriaResults.push({
      id: "maxDuplicateSideEffects",
      labelVi: "Tác dụng phụ trùng lặp (thanh toán/trừ kho kép)",
      labelEn: "Duplicate side effects",
      passed:
        report.domainSignals.duplicateSideEffects <= c.maxDuplicateSideEffects,
      actualDisplay: `${report.domainSignals.duplicateSideEffects}`,
      targetDisplay: `<= ${c.maxDuplicateSideEffects}`,
    });
  }

  if (c.minIdempotencyHits !== undefined) {
    criteriaResults.push({
      id: "minIdempotencyHits",
      labelVi: "Số lượt chặn trùng lặp bằng Idempotency",
      labelEn: "Idempotency deduplication hits",
      passed: report.domainSignals.idempotencyHits >= c.minIdempotencyHits,
      actualDisplay: `${report.domainSignals.idempotencyHits}`,
      targetDisplay: `>= ${c.minIdempotencyHits}`,
    });
  }

  if (c.maxPeakNodeUtilization !== undefined) {
    criteriaResults.push({
      id: "maxPeakNodeUtilization",
      labelVi: "Mức bão hòa đỉnh tại một node",
      labelEn: "Max peak node utilization",
      passed: report.utilization.peakNodeUtilization <= c.maxPeakNodeUtilization,
      actualDisplay: `${(report.utilization.peakNodeUtilization * 100).toFixed(1)}%`,
      targetDisplay: `<= ${(c.maxPeakNodeUtilization * 100).toFixed(1)}%`,
    });
  }

  if (c.maxModeledMonthlyCostUsd !== undefined) {
    criteriaResults.push({
      id: "maxModeledMonthlyCostUsd",
      labelVi: "Chi phí mô hình hóa tối đa (USD/tháng)",
      labelEn: "Max modeled monthly cost (USD)",
      passed: report.modeledCost.monthlyUsd <= c.maxModeledMonthlyCostUsd,
      actualDisplay: `$${report.modeledCost.monthlyUsd}/mo`,
      targetDisplay: `<= $${c.maxModeledMonthlyCostUsd}/mo`,
    });
  }

  return {
    passed: criteriaResults.every((item) => item.passed),
    validation,
    report,
    criteriaResults,
    document: doc,
  };
}
