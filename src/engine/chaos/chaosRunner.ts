import { SimulationEngine } from "../engine";
import type {
  EdgeId,
  FaultAction,
  FaultId,
  NodeId,
  ScheduledFault,
  SimulationDomainEvent,
  SimulationSnapshot,
  SimulationTopology,
  SimTimeMs,
} from "../types";

export const CHAOS_FAULT_CATEGORIES = [
  "random_server_failure",
  "targeted_node_shutdown",
  "network_latency_injection",
  "packet_loss",
  "network_partition",
  "traffic_spike",
  "database_slowdown",
  "database_unavailability",
  "replication_lag",
  "cache_outage",
  "cold_cache",
  "message_broker_outage",
  "consumer_slowdown",
  "retry_storm",
  "cascading_failures",
  "regional_outage",
  "partial_recovery",
] as const;

export type ChaosFaultCategory = (typeof CHAOS_FAULT_CATEGORIES)[number];

export interface ChaosFaultScheduleItem {
  readonly id: FaultId;
  readonly category: ChaosFaultCategory;
  readonly triggerAtMs: SimTimeMs;
  readonly action: FaultAction;
  readonly recoveryAtMs?: SimTimeMs;
  readonly recoveryAction?: FaultAction;
  readonly label: string;
}

export interface SteadyStateHypothesis {
  readonly maxErrorRate?: number;
  readonly maxP95LatencyMs?: number;
  readonly maxP99LatencyMs?: number;
  readonly minCompletedRps?: number;
  readonly maxQueueDepth?: number;
  readonly maxStaleReadRate?: number;
  readonly minAvailabilityPct?: number;
}

export type ChaosIncidentMarkerKind =
  | "fault_injected"
  | "steady_state_breached"
  | "cascade_detected"
  | "partial_recovery"
  | "recovery_started"
  | "steady_state_restored";

export interface ChaosIncidentMarker {
  readonly id: string;
  readonly timestampMs: SimTimeMs;
  readonly kind: ChaosIncidentMarkerKind;
  readonly title: string;
  readonly nodeId?: NodeId;
  readonly edgeId?: EdgeId;
  readonly faultId?: FaultId;
  readonly category?: ChaosFaultCategory;
}

export interface ChaosTimeBucket {
  readonly simTimeMs: SimTimeMs;
  readonly incomingRps: number;
  readonly completedRps: number;
  readonly windowErrorRate: number;
  readonly cumulativeErrorRate: number;
  readonly p50LatencyMs: number;
  readonly p95LatencyMs: number;
  readonly p99LatencyMs: number;
  readonly queueDepth: number;
  readonly healthyNodeCount: number;
  readonly degradedNodeCount: number;
  readonly failedNodeCount: number;
  readonly staleReadsTotal: number;
  readonly retryAttemptsTotal: number;
  readonly steadyStateMet: boolean;
}

export interface ChaosRecoveryMetrics {
  readonly steadyStateHealthyBeforeFault: boolean;
  readonly firstFaultAtMs: SimTimeMs | null;
  readonly firstBreachAtMs: SimTimeMs | null;
  readonly recoveredAtMs: SimTimeMs | null;
  readonly timeToDetectBreachMs: number | null;
  readonly timeToRecoverMs: number | null;
  readonly degradedWindowDurationMs: number;
  readonly peakErrorRate: number;
  readonly peakP95LatencyMs: number;
  readonly peakP99LatencyMs: number;
  readonly peakQueueDepth: number;
  readonly availabilityDuringIncidentPct: number;
  readonly steadyStatePassedAtEnd: boolean;
  readonly recoveredFully: boolean;
}

export interface ChaosReplaySpec {
  readonly seed: number | string;
  readonly durationMs: number;
  readonly tickStepMs: number;
  readonly topology: SimulationTopology;
  readonly schedule: ReadonlyArray<ChaosFaultScheduleItem>;
  readonly hypothesis: SteadyStateHypothesis;
}

export interface ChaosExperimentReport {
  readonly replaySpec: ChaosReplaySpec;
  readonly timeSeries: ReadonlyArray<ChaosTimeBucket>;
  readonly incidentMarkers: ReadonlyArray<ChaosIncidentMarker>;
  readonly keyEvents: ReadonlyArray<SimulationDomainEvent>;
  readonly recoveryMetrics: ChaosRecoveryMetrics;
  readonly finalSnapshot: SimulationSnapshot;
}

export interface ChaosComparisonSummary {
  readonly baselineCompletedRps: number;
  readonly faultedCompletedRps: number;
  readonly hardenedCompletedRps: number;
  readonly faultedPeakErrorRate: number;
  readonly hardenedPeakErrorRate: number;
  readonly faultedFinalErrorRate: number;
  readonly hardenedFinalErrorRate: number;
  readonly faultedPeakP95Ms: number;
  readonly hardenedPeakP95Ms: number;
  readonly faultedFinalP95Ms: number;
  readonly hardenedFinalP95Ms: number;
  readonly faultedPeakQueueDepth: number;
  readonly hardenedPeakQueueDepth: number;
  readonly faultedIncidentAvailabilityPct: number;
  readonly hardenedIncidentAvailabilityPct: number;
  readonly faultedTimeToRecoverMs: number | null;
  readonly hardenedTimeToRecoverMs: number | null;
  readonly baselineSteadyStatePassed: boolean;
  readonly faultedSteadyStatePassed: boolean;
  readonly hardenedSteadyStatePassed: boolean;
}

const KEY_EVENT_KINDS = new Set<SimulationDomainEvent["kind"]>([
  "FAULT_APPLIED",
  "NODE_FAILED",
  "NODE_DEGRADED",
  "NODE_RECOVERED",
  "REGION_FAILED",
  "REGION_RECOVERED",
  "CACHE_FLUSHED",
  "RETRY_STORM_TRIGGERED",
  "CIRCUIT_BREAKER_STATE_CHANGED",
  "HEALTH_CHECK_UPDATED",
  "BACKPRESSURE_TRIGGERED",
  "LOAD_SHED",
  "MESSAGE_DLQ_ROUTED",
  "REPLICA_LAG_STALE_READ",
]);

function aggregateSnapshotSignals(snapshot: SimulationSnapshot): {
  readonly healthyNodeCount: number;
  readonly degradedNodeCount: number;
  readonly failedNodeCount: number;
  readonly staleReadsTotal: number;
  readonly totalReplicaReads: number;
  readonly retryAttemptsTotal: number;
} {
  let healthyNodeCount = 0;
  let degradedNodeCount = 0;
  let failedNodeCount = 0;
  let staleReadsTotal = 0;
  let totalReplicaReads = 0;
  let retryAttemptsTotal = 0;

  for (const node of Object.values(snapshot.nodes)) {
    if (node.status === "healthy") healthyNodeCount += 1;
    else if (node.status === "degraded") degradedNodeCount += 1;
    else if (node.status === "failed") failedNodeCount += 1;

    if (node.replicaStats) {
      staleReadsTotal += node.replicaStats.staleReads;
      totalReplicaReads += node.replicaStats.totalReads;
    }
    if (node.resilienceStats) {
      retryAttemptsTotal += node.resilienceStats.retryAttempts;
    }
  }

  return {
    healthyNodeCount,
    degradedNodeCount,
    failedNodeCount,
    staleReadsTotal,
    totalReplicaReads,
    retryAttemptsTotal,
  };
}

export function evaluateSteadyStateBucket(
  snapshot: SimulationSnapshot,
  hypothesis: SteadyStateHypothesis,
  options?: {
    readonly useWindowErrorRate?: boolean;
    readonly windowLatency?: {
      readonly sampleCount: number;
      readonly p95LatencyMs: number;
      readonly p99LatencyMs: number;
    };
  },
): boolean {
  const errRate = options?.useWindowErrorRate
    ? snapshot.metrics.windowErrorRate
    : snapshot.metrics.errorRate;

  const p95Ms =
    options?.useWindowErrorRate &&
    options.windowLatency &&
    options.windowLatency.sampleCount > 0
      ? options.windowLatency.p95LatencyMs
      : snapshot.metrics.p95LatencyMs;
  const p99Ms =
    options?.useWindowErrorRate &&
    options.windowLatency &&
    options.windowLatency.sampleCount > 0
      ? options.windowLatency.p99LatencyMs
      : snapshot.metrics.p99LatencyMs;

  if (hypothesis.maxErrorRate !== undefined && errRate > hypothesis.maxErrorRate) {
    return false;
  }
  if (
    hypothesis.maxP95LatencyMs !== undefined &&
    p95Ms > hypothesis.maxP95LatencyMs
  ) {
    return false;
  }
  if (
    hypothesis.maxP99LatencyMs !== undefined &&
    p99Ms > hypothesis.maxP99LatencyMs
  ) {
    return false;
  }
  if (
    hypothesis.minCompletedRps !== undefined &&
    snapshot.simTimeMs >= 1000 &&
    snapshot.metrics.completedRps < hypothesis.minCompletedRps
  ) {
    return false;
  }
  if (
    hypothesis.maxQueueDepth !== undefined &&
    snapshot.metrics.queueDepth > hypothesis.maxQueueDepth
  ) {
    return false;
  }

  const signals = aggregateSnapshotSignals(snapshot);
  if (
    hypothesis.maxStaleReadRate !== undefined &&
    signals.totalReplicaReads > 0 &&
    signals.staleReadsTotal / signals.totalReplicaReads > hypothesis.maxStaleReadRate
  ) {
    return false;
  }

  if (hypothesis.minAvailabilityPct !== undefined) {
    const availPct = (1 - errRate) * 100;
    if (availPct < hypothesis.minAvailabilityPct) {
      return false;
    }
  }

  return true;
}

function buildScheduledFaults(
  schedule: ReadonlyArray<ChaosFaultScheduleItem>,
  durationMs: number,
): ScheduledFault[] {
  const scheduled: ScheduledFault[] = [];
  for (const item of schedule) {
    if (item.triggerAtMs >= 0 && item.triggerAtMs <= durationMs) {
      scheduled.push({
        id: item.id,
        triggerAtMs: item.triggerAtMs,
        action: item.action,
      });
    }
    if (
      item.recoveryAtMs !== undefined &&
      item.recoveryAction &&
      item.recoveryAtMs >= item.triggerAtMs &&
      item.recoveryAtMs <= durationMs
    ) {
      scheduled.push({
        id: `${item.id}-recover`,
        triggerAtMs: item.recoveryAtMs,
        action: item.recoveryAction,
      });
    }
  }
  return scheduled.sort((a, b) => a.triggerAtMs - b.triggerAtMs);
}

function extractFaultTarget(action: FaultAction): {
  readonly nodeId?: NodeId;
  readonly edgeId?: EdgeId;
} {
  switch (action.type) {
    case "NODE_CRASH":
    case "NODE_RECOVER":
    case "TRAFFIC_MULTIPLIER":
    case "REPLICA_LAG_INJECT":
    case "REPLICA_LAG_CLEAR":
    case "CACHE_FLUSH":
    case "CACHE_WARM":
    case "RETRY_STORM":
    case "RETRY_POLICY_RESTORE":
    case "PARTIAL_RECOVERY":
      return { nodeId: action.nodeId };
    case "LINK_PARTITION":
    case "LINK_RECOVER":
    case "PACKET_LOSS":
      return { edgeId: action.edgeId };
    case "LATENCY_SPIKE":
    case "CLEAR_LATENCY_SPIKE":
      return action.targetType === "node"
        ? { nodeId: action.targetId }
        : { edgeId: action.targetId };
    case "NETWORK_PARTITION":
    case "NETWORK_PARTITION_HEAL":
      return { edgeId: action.edgeIds[0] };
    case "CASCADING_FAILURE":
      return { nodeId: action.nodeIds[0] };
    case "REGION_OUTAGE":
    case "REGION_RECOVER":
      return { nodeId: action.nodeIds[0], edgeId: action.edgeIds?.[0] };
    case "RANDOM_NODE_CRASH":
      return { nodeId: action.candidateNodeIds?.[0] };
  }
}

/**
 * Executes a deterministic Chaos Engineering experiment against a pure DES
 * SimulationTopology and fault schedule, producing time-series telemetry,
 * incident markers, recovery metrics, and a self-contained replay specification.
 */
export function runChaosExperiment(
  rawSpec: ChaosReplaySpec,
): ChaosExperimentReport {
  const durationMs = Math.max(1000, Math.min(20_000, rawSpec.durationMs));
  const tickStepMs = Math.max(100, Math.min(1000, rawSpec.tickStepMs));
  const normalizedSpec: ChaosReplaySpec = {
    seed: rawSpec.seed,
    durationMs,
    tickStepMs,
    topology: rawSpec.topology,
    schedule: rawSpec.schedule,
    hypothesis: rawSpec.hypothesis,
  };

  const faults = buildScheduledFaults(normalizedSpec.schedule, durationMs);
  const engine = new SimulationEngine({
    seed: normalizedSpec.seed,
    topology: normalizedSpec.topology,
    faults: faults.length > 0 ? faults : undefined,
    metricsWindowMs: 1000,
    maxEventQueueSize: 200_000,
    maxEventHistory: 600,
    maxLatencySamples: 10_000,
    maxRecentTraces: 40,
  });

  const capturedEvents: SimulationDomainEvent[] = [];
  const unsubscribe = engine.subscribe((ev) => {
    if (KEY_EVENT_KINDS.has(ev.kind) && capturedEvents.length < 300) {
      capturedEvents.push(ev);
    }
  });

  const timeSeries: ChaosTimeBucket[] = [];
  const incidentMarkers: ChaosIncidentMarker[] = [];

  for (const item of normalizedSpec.schedule) {
    if (item.triggerAtMs >= 0 && item.triggerAtMs <= durationMs) {
      const target = extractFaultTarget(item.action);
      incidentMarkers.push({
        id: `marker-${item.id}`,
        timestampMs: item.triggerAtMs,
        kind:
          item.category === "partial_recovery"
            ? "partial_recovery"
            : item.category === "cascading_failures"
              ? "cascade_detected"
              : "fault_injected",
        title: item.label,
        nodeId: target.nodeId,
        edgeId: target.edgeId,
        faultId: item.id,
        category: item.category,
      });
    }
    if (item.recoveryAtMs !== undefined && item.recoveryAction && item.recoveryAtMs <= durationMs) {
      const target = extractFaultTarget(item.recoveryAction);
      incidentMarkers.push({
        id: `marker-${item.id}-recover`,
        timestampMs: item.recoveryAtMs,
        kind:
          item.recoveryAction.type === "PARTIAL_RECOVERY"
            ? "partial_recovery"
            : "recovery_started",
        title: `Recovery: ${item.label}`,
        nodeId: target.nodeId,
        edgeId: target.edgeId,
        faultId: `${item.id}-recover`,
        category: item.category,
      });
    }
  }

  const firstFaultAtMs =
    faults.length > 0 ? Math.min(...faults.map((f) => f.triggerAtMs)) : null;

  let steadyStateHealthyBeforeFault = true;
  let firstBreachAtMs: SimTimeMs | null = null;
  let recoveredAtMs: SimTimeMs | null = null;
  let preFaultSettled = 0;
  let preFaultSuccess = 0;
  let peakErrorRate = 0;
  let peakP95LatencyMs = 0;
  let peakP99LatencyMs = 0;
  let peakQueueDepth = 0;
  let degradedBucketCount = 0;
  let wasBreached = false;
  let finalSnapshot = engine.getSnapshot();

  for (let elapsed = tickStepMs; elapsed <= durationMs; elapsed += tickStepMs) {
    const snap = engine.runUntil(elapsed);
    finalSnapshot = snap;
    const signals = aggregateSnapshotSignals(snap);

    const isPreFault = firstFaultAtMs === null || snap.simTimeMs < firstFaultAtMs;
    const windowLatency = !isPreFault ? engine.getWindowLatencyMetrics() : undefined;
    const steadyMet = evaluateSteadyStateBucket(snap, normalizedSpec.hypothesis, {
      useWindowErrorRate: !isPreFault,
      windowLatency,
    });

    if (isPreFault) {
      preFaultSettled =
        snap.metrics.successfulRequests +
        snap.metrics.failedRequests +
        snap.metrics.rejectedRequests +
        snap.metrics.timeoutCount;
      preFaultSuccess = snap.metrics.successfulRequests;
      if (snap.simTimeMs >= 750 && !steadyMet) {
        steadyStateHealthyBeforeFault = false;
      }
    } else {
      if (!steadyMet) {
        degradedBucketCount += 1;
        if (firstBreachAtMs === null) {
          firstBreachAtMs = snap.simTimeMs;
          incidentMarkers.push({
            id: `marker-breach-${snap.simTimeMs}`,
            timestampMs: snap.simTimeMs,
            kind: "steady_state_breached",
            title: "Steady-state hypothesis breached",
          });
        }
        wasBreached = true;
        recoveredAtMs = null;
      } else if (wasBreached && recoveredAtMs === null) {
        recoveredAtMs = snap.simTimeMs;
        wasBreached = false;
        incidentMarkers.push({
          id: `marker-restored-${snap.simTimeMs}`,
          timestampMs: snap.simTimeMs,
          kind: "steady_state_restored",
          title: "Steady-state restored",
        });
      }
    }

    const observedErrorRate = Math.max(
      snap.metrics.errorRate,
      snap.metrics.windowErrorRate,
    );
    if (observedErrorRate > peakErrorRate) peakErrorRate = observedErrorRate;
    if (snap.metrics.p95LatencyMs > peakP95LatencyMs) {
      peakP95LatencyMs = snap.metrics.p95LatencyMs;
    }
    if (snap.metrics.p99LatencyMs > peakP99LatencyMs) {
      peakP99LatencyMs = snap.metrics.p99LatencyMs;
    }
    if (snap.metrics.queueDepth > peakQueueDepth) {
      peakQueueDepth = snap.metrics.queueDepth;
    }

    timeSeries.push({
      simTimeMs: snap.simTimeMs,
      incomingRps: snap.metrics.incomingRps,
      completedRps: snap.metrics.completedRps,
      windowErrorRate: snap.metrics.windowErrorRate,
      cumulativeErrorRate: snap.metrics.errorRate,
      p50LatencyMs: snap.metrics.p50LatencyMs,
      p95LatencyMs: snap.metrics.p95LatencyMs,
      p99LatencyMs: snap.metrics.p99LatencyMs,
      queueDepth: snap.metrics.queueDepth,
      healthyNodeCount: signals.healthyNodeCount,
      degradedNodeCount: signals.degradedNodeCount,
      failedNodeCount: signals.failedNodeCount,
      staleReadsTotal: signals.staleReadsTotal,
      retryAttemptsTotal: signals.retryAttemptsTotal,
      steadyStateMet: steadyMet,
    });
  }

  if (finalSnapshot.simTimeMs < durationMs) {
    finalSnapshot = engine.runUntil(durationMs);
  }

  unsubscribe();

  const sortedMarkers = [...incidentMarkers].sort(
    (a, b) => a.timestampMs - b.timestampMs,
  );

  const finalSettled =
    finalSnapshot.metrics.successfulRequests +
    finalSnapshot.metrics.failedRequests +
    finalSnapshot.metrics.rejectedRequests +
    finalSnapshot.metrics.timeoutCount;
  const incidentSettled = Math.max(0, finalSettled - preFaultSettled);
  const incidentSuccess = Math.max(
    0,
    finalSnapshot.metrics.successfulRequests - preFaultSuccess,
  );
  const availabilityDuringIncidentPct =
    incidentSettled > 0
      ? Math.min(100, Math.max(0, Number(((incidentSuccess / incidentSettled) * 100).toFixed(2))))
      : 100;

  const lastBucket = timeSeries[timeSeries.length - 1];
  const endWindowLatency =
    firstFaultAtMs !== null ? engine.getWindowLatencyMetrics() : undefined;
  const steadyStatePassedAtEnd =
    firstFaultAtMs === null
      ? evaluateSteadyStateBucket(finalSnapshot, normalizedSpec.hypothesis, {
          useWindowErrorRate: false,
        })
      : Boolean(lastBucket?.steadyStateMet) &&
        evaluateSteadyStateBucket(finalSnapshot, normalizedSpec.hypothesis, {
          useWindowErrorRate: true,
          windowLatency: endWindowLatency,
        });

  const timeToDetectBreachMs =
    firstFaultAtMs !== null && firstBreachAtMs !== null
      ? Math.max(0, firstBreachAtMs - firstFaultAtMs)
      : null;

  const timeToRecoverMs =
    firstBreachAtMs !== null && recoveredAtMs !== null
      ? Math.max(0, recoveredAtMs - firstBreachAtMs)
      : null;

  const recoveryMetrics: ChaosRecoveryMetrics = {
    steadyStateHealthyBeforeFault,
    firstFaultAtMs,
    firstBreachAtMs,
    recoveredAtMs,
    timeToDetectBreachMs,
    timeToRecoverMs,
    degradedWindowDurationMs: degradedBucketCount * tickStepMs,
    peakErrorRate,
    peakP95LatencyMs,
    peakP99LatencyMs,
    peakQueueDepth,
    availabilityDuringIncidentPct,
    steadyStatePassedAtEnd,
    recoveredFully:
      firstBreachAtMs !== null
        ? recoveredAtMs !== null && steadyStatePassedAtEnd
        : steadyStatePassedAtEnd,
  };

  return {
    replaySpec: normalizedSpec,
    timeSeries,
    incidentMarkers: sortedMarkers,
    keyEvents: capturedEvents,
    recoveryMetrics,
    finalSnapshot,
  };
}

/**
 * Deterministically replays a previously captured ChaosReplaySpec.
 */
export function replayChaosExperiment(
  replaySpec: ChaosReplaySpec,
): ChaosExperimentReport {
  return runChaosExperiment(replaySpec);
}

/**
 * Computes apples-to-apples comparison deltas across Baseline (healthy),
 * Faulted Baseline, and Hardened + Faults runs under identical assumptions.
 */
export function compareChaosRuns(
  baseline: ChaosExperimentReport,
  faulted: ChaosExperimentReport,
  hardened: ChaosExperimentReport,
): ChaosComparisonSummary {
  return {
    baselineCompletedRps: baseline.finalSnapshot.metrics.completedRps,
    faultedCompletedRps: faulted.finalSnapshot.metrics.completedRps,
    hardenedCompletedRps: hardened.finalSnapshot.metrics.completedRps,
    faultedPeakErrorRate: faulted.recoveryMetrics.peakErrorRate,
    hardenedPeakErrorRate: hardened.recoveryMetrics.peakErrorRate,
    faultedFinalErrorRate: faulted.finalSnapshot.metrics.errorRate,
    hardenedFinalErrorRate: hardened.finalSnapshot.metrics.errorRate,
    faultedPeakP95Ms: faulted.recoveryMetrics.peakP95LatencyMs,
    hardenedPeakP95Ms: hardened.recoveryMetrics.peakP95LatencyMs,
    faultedFinalP95Ms: faulted.finalSnapshot.metrics.p95LatencyMs,
    hardenedFinalP95Ms: hardened.finalSnapshot.metrics.p95LatencyMs,
    faultedPeakQueueDepth: faulted.recoveryMetrics.peakQueueDepth,
    hardenedPeakQueueDepth: hardened.recoveryMetrics.peakQueueDepth,
    faultedIncidentAvailabilityPct:
      faulted.recoveryMetrics.availabilityDuringIncidentPct,
    hardenedIncidentAvailabilityPct:
      hardened.recoveryMetrics.availabilityDuringIncidentPct,
    faultedTimeToRecoverMs: faulted.recoveryMetrics.timeToRecoverMs,
    hardenedTimeToRecoverMs: hardened.recoveryMetrics.timeToRecoverMs,
    baselineSteadyStatePassed: baseline.recoveryMetrics.steadyStatePassedAtEnd,
    faultedSteadyStatePassed: faulted.recoveryMetrics.steadyStatePassedAtEnd,
    hardenedSteadyStatePassed: hardened.recoveryMetrics.steadyStatePassedAtEnd,
  };
}
