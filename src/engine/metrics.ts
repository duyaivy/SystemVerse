import type {
  NodeId,
  SimTimeMs,
  SimulationMetricsSummary,
  TerminalOutcome,
} from "./types";

export const MODELED_UTILIZATION_NOTE =
  "Modeled concurrency utilization (activeRequests / maxConcurrency). Idealized DES estimate, not OS CPU or memory telemetry.";

interface OutcomeSample {
  readonly timestampMs: SimTimeMs;
  readonly outcome: TerminalOutcome;
  readonly latencyMs: number;
}

/**
 * Pure event-driven metrics aggregator.
 *
 * Rolling window semantics:
 * - Incoming RPS and Completed RPS use events whose timestamps fall within
 *   [max(0, nowMs - rollingWindowMs), nowMs].
 * - Effective window denominator is max(1, min(nowMs, rollingWindowMs)) / 1000 seconds
 *   when nowMs > 0 (returns 0 when nowMs === 0) so early warm-up RPS reflects real rate
 *   rather than dividing a 500ms burst by 5 seconds.
 * - Latency percentiles (p50, p95, p99) use linear interpolation (NIST R-7) over
 *   sorted latencies from a bounded sample buffer of successful completions.
 */
export class MetricsCollector {
  private readonly rollingWindowMs: number;
  private readonly maxLatencySamples: number;

  private incomingTimestamps: SimTimeMs[] = [];
  private incomingHead = 0;

  private completedWindow: OutcomeSample[] = [];
  private completedHead = 0;

  private latencySamples: number[] = [];
  private latencyWriteIndex = 0;
  private cachedSortedLatencies: number[] = [];
  private latenciesDirty = true;
  private totalLatencySumMs = 0;
  private totalSuccessLatencyCount = 0;

  private totalRequests = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private rejectedRequests = 0;
  private timeoutCount = 0;

  constructor(rollingWindowMs = 5000, maxLatencySamples = 10_000) {
    if (rollingWindowMs <= 0) {
      throw new Error(`rollingWindowMs must be > 0, got ${rollingWindowMs}.`);
    }
    if (maxLatencySamples <= 0) {
      throw new Error(`maxLatencySamples must be > 0, got ${maxLatencySamples}.`);
    }
    this.rollingWindowMs = rollingWindowMs;
    this.maxLatencySamples = maxLatencySamples;
  }

  public recordIncoming(timestampMs: SimTimeMs): void {
    this.totalRequests += 1;
    this.incomingTimestamps.push(timestampMs);
  }

  public recordOutcome(
    timestampMs: SimTimeMs,
    outcome: TerminalOutcome,
    latencyMs: number,
  ): void {
    const safeLatency = Math.max(0, latencyMs);
    this.completedWindow.push({ timestampMs, outcome, latencyMs: safeLatency });

    switch (outcome) {
      case "succeeded":
        this.successfulRequests += 1;
        this.totalLatencySumMs += safeLatency;
        this.totalSuccessLatencyCount += 1;
        this.pushLatencySample(safeLatency);
        break;
      case "failed":
        this.failedRequests += 1;
        break;
      case "rejected":
        this.rejectedRequests += 1;
        break;
      case "timed_out":
        this.timeoutCount += 1;
        break;
    }
  }

  public getSummary(
    nowMs: SimTimeMs,
    activeRequests: number,
    queueDepth: number,
    modeledNodeUtilization: Readonly<Record<NodeId, number>>,
  ): SimulationMetricsSummary {
    this.pruneWindows(nowMs);

    const activeWindowMs = nowMs > 0 ? Math.min(nowMs, this.rollingWindowMs) : 0;
    const windowSeconds = activeWindowMs > 0 ? activeWindowMs / 1000 : 0;

    const incomingInWindow = this.incomingTimestamps.length - this.incomingHead;
    let windowCompletedSuccess = 0;
    let windowErrors = 0;
    let windowTotalSettled = 0;

    for (let i = this.completedHead; i < this.completedWindow.length; i += 1) {
      const sample = this.completedWindow[i];
      if (sample === undefined) continue;
      windowTotalSettled += 1;
      if (sample.outcome === "succeeded") {
        windowCompletedSuccess += 1;
      } else {
        windowErrors += 1;
      }
    }

    const incomingRps = windowSeconds > 0 ? incomingInWindow / windowSeconds : 0;
    const completedRps = windowSeconds > 0 ? windowCompletedSuccess / windowSeconds : 0;

    const totalSettled =
      this.successfulRequests +
      this.failedRequests +
      this.rejectedRequests +
      this.timeoutCount;

    const totalErrors = this.failedRequests + this.rejectedRequests + this.timeoutCount;
    const errorRate = totalSettled > 0 ? totalErrors / totalSettled : 0;
    const windowErrorRate = windowTotalSettled > 0 ? windowErrors / windowTotalSettled : 0;

    const averageLatencyMs =
      this.totalSuccessLatencyCount > 0
        ? this.totalLatencySumMs / this.totalSuccessLatencyCount
        : 0;

    if (this.latenciesDirty) {
      this.cachedSortedLatencies = [...this.latencySamples].sort((a, b) => a - b);
      this.latenciesDirty = false;
    }

    return {
      simTimeMs: nowMs,
      rollingWindowMs: this.rollingWindowMs,
      incomingRps,
      completedRps,
      activeRequests,
      queueDepth,
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      failedRequests: this.failedRequests,
      rejectedRequests: this.rejectedRequests,
      timeoutCount: this.timeoutCount,
      errorRate,
      windowErrorRate,
      averageLatencyMs,
      p50LatencyMs: calculatePercentile(this.cachedSortedLatencies, 0.5),
      p95LatencyMs: calculatePercentile(this.cachedSortedLatencies, 0.95),
      p99LatencyMs: calculatePercentile(this.cachedSortedLatencies, 0.99),
      modeledNodeUtilization,
      utilizationAssumptionNote: MODELED_UTILIZATION_NOTE,
    };
  }

  public getWindowLatencyPercentiles(nowMs: SimTimeMs): {
    readonly sampleCount: number;
    readonly p95LatencyMs: number;
    readonly p99LatencyMs: number;
  } {
    this.pruneWindows(nowMs);
    const windowLatencies: number[] = [];
    for (let i = this.completedHead; i < this.completedWindow.length; i += 1) {
      const sample = this.completedWindow[i];
      if (sample && sample.outcome === "succeeded") {
        windowLatencies.push(sample.latencyMs);
      }
    }
    if (windowLatencies.length === 0) {
      return { sampleCount: 0, p95LatencyMs: 0, p99LatencyMs: 0 };
    }
    windowLatencies.sort((a, b) => a - b);
    return {
      sampleCount: windowLatencies.length,
      p95LatencyMs: calculatePercentile(windowLatencies, 0.95),
      p99LatencyMs: calculatePercentile(windowLatencies, 0.99),
    };
  }

  public reset(): void {
    this.incomingTimestamps = [];
    this.incomingHead = 0;
    this.completedWindow = [];
    this.completedHead = 0;
    this.latencySamples = [];
    this.latencyWriteIndex = 0;
    this.cachedSortedLatencies = [];
    this.latenciesDirty = true;
    this.totalLatencySumMs = 0;
    this.totalSuccessLatencyCount = 0;
    this.totalRequests = 0;
    this.successfulRequests = 0;
    this.failedRequests = 0;
    this.rejectedRequests = 0;
    this.timeoutCount = 0;
  }

  private pushLatencySample(latencyMs: number): void {
    this.latenciesDirty = true;
    if (this.latencySamples.length < this.maxLatencySamples) {
      this.latencySamples.push(latencyMs);
      return;
    }
    this.latencySamples[this.latencyWriteIndex] = latencyMs;
    this.latencyWriteIndex = (this.latencyWriteIndex + 1) % this.maxLatencySamples;
  }

  private pruneWindows(nowMs: SimTimeMs): void {
    const cutoffMs = nowMs - this.rollingWindowMs;

    while (this.incomingHead < this.incomingTimestamps.length) {
      const ts = this.incomingTimestamps[this.incomingHead];
      if (ts === undefined || ts >= cutoffMs) break;
      this.incomingHead += 1;
    }
    if (this.incomingHead > 1024 && this.incomingHead * 2 >= this.incomingTimestamps.length) {
      this.incomingTimestamps = this.incomingTimestamps.slice(this.incomingHead);
      this.incomingHead = 0;
    }

    while (this.completedHead < this.completedWindow.length) {
      const item = this.completedWindow[this.completedHead];
      if (item === undefined || item.timestampMs >= cutoffMs) break;
      this.completedHead += 1;
    }
    if (this.completedHead > 1024 && this.completedHead * 2 >= this.completedWindow.length) {
      this.completedWindow = this.completedWindow.slice(this.completedHead);
      this.completedHead = 0;
    }
  }
}

/**
 * Computes exact percentile in [0, 1] using linear interpolation (NIST R-7).
 * Expects `sortedValues` sorted in ascending order.
 */
export function calculatePercentile(
  sortedValues: ReadonlyArray<number>,
  quantile: number,
): number {
  const n = sortedValues.length;
  if (n === 0) return 0;
  if (quantile <= 0) return sortedValues[0] ?? 0;
  if (quantile >= 1) return sortedValues[n - 1] ?? 0;
  if (n === 1) return sortedValues[0] ?? 0;

  const exactIndex = quantile * (n - 1);
  const lowerIdx = Math.floor(exactIndex);
  const upperIdx = Math.ceil(exactIndex);
  const lowerVal = sortedValues[lowerIdx] ?? 0;
  const upperVal = sortedValues[upperIdx] ?? lowerVal;

  if (lowerIdx === upperIdx) return lowerVal;
  const fraction = exactIndex - lowerIdx;
  return lowerVal + fraction * (upperVal - lowerVal);
}
