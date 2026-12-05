import type {
  CircuitBreakerConfig,
  CircuitBreakerState,
  CircuitBreakerStatsSnapshot,
  LoadSheddingConfig,
  RetryPolicyConfig,
  SeededRandomSource,
  SimTimeMs,
} from "../types";

export interface CircuitBreakerAttemptResult {
  readonly allowed: boolean;
  readonly state: CircuitBreakerState;
  readonly transitioned: boolean;
  readonly fromState?: CircuitBreakerState;
  readonly toState?: CircuitBreakerState;
}

export interface CircuitBreakerOutcomeResult {
  readonly state: CircuitBreakerState;
  readonly transitioned: boolean;
  readonly fromState?: CircuitBreakerState;
  readonly toState?: CircuitBreakerState;
}

/**
 * Educational deterministic circuit breaker state machine (`closed` -> `open` -> `half_open`).
 *
 * Model assumption & limitation:
 * Trips on consecutive failures and recovers via a bounded number of half-open probes
 * governed strictly by virtual simulation time (`SimTimeMs`), rather than sliding
 * time-window error-rate ring buffers or slow-call duration histograms used in
 * production resilience libraries.
 */
export class DeterministicCircuitBreaker {
  private readonly enabled: boolean;
  private readonly failureThreshold: number;
  private readonly openDurationMs: number;
  private readonly halfOpenSuccessThreshold: number;

  private state: CircuitBreakerState = "closed";
  private consecutiveFailures = 0;
  private openedAtMs: SimTimeMs | null = null;
  private halfOpenInFlight = 0;
  private halfOpenSuccesses = 0;
  private tripCount = 0;
  private rejectedOpenCount = 0;
  private halfOpenProbes = 0;

  constructor(config: CircuitBreakerConfig) {
    this.enabled = config.enabled;
    this.failureThreshold = Number.isFinite(config.failureThreshold)
      ? Math.max(1, Math.floor(config.failureThreshold))
      : 1;
    this.openDurationMs = Number.isFinite(config.openDurationMs)
      ? Math.max(0, config.openDurationMs)
      : 0;
    this.halfOpenSuccessThreshold = Number.isFinite(config.halfOpenSuccessThreshold)
      ? Math.max(1, Math.floor(config.halfOpenSuccessThreshold))
      : 1;
  }

  public getState(): CircuitBreakerState {
    return this.state;
  }

  public canAttempt(nowMs: SimTimeMs): CircuitBreakerAttemptResult {
    if (!this.enabled) {
      return {
        allowed: true,
        state: "closed",
        transitioned: false,
      };
    }

    if (this.state === "closed") {
      return {
        allowed: true,
        state: "closed",
        transitioned: false,
      };
    }

    if (this.state === "open") {
      const openUntilMs = (this.openedAtMs ?? nowMs) + this.openDurationMs;
      if (nowMs >= openUntilMs) {
        this.state = "half_open";
        this.halfOpenInFlight = 1;
        this.halfOpenSuccesses = 0;
        this.halfOpenProbes += 1;
        return {
          allowed: true,
          state: "half_open",
          transitioned: true,
          fromState: "open",
          toState: "half_open",
        };
      }

      this.rejectedOpenCount += 1;
      return {
        allowed: false,
        state: "open",
        transitioned: false,
      };
    }

    // `half_open`: permit up to `halfOpenSuccessThreshold` concurrent probes;
    // excess concurrent callers fail fast while probing is underway.
    if (this.halfOpenInFlight < this.halfOpenSuccessThreshold) {
      this.halfOpenInFlight += 1;
      this.halfOpenProbes += 1;
      return {
        allowed: true,
        state: "half_open",
        transitioned: false,
      };
    }

    return {
      allowed: false,
      state: "half_open",
      transitioned: false,
    };
  }

  public recordSuccess(_nowMs: SimTimeMs): CircuitBreakerOutcomeResult {
    void _nowMs;
    if (!this.enabled) {
      return {
        state: "closed",
        transitioned: false,
      };
    }

    if (this.state === "closed") {
      this.consecutiveFailures = 0;
      return {
        state: "closed",
        transitioned: false,
      };
    }

    if (this.state === "half_open") {
      this.halfOpenInFlight = Math.max(0, this.halfOpenInFlight - 1);
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.halfOpenSuccessThreshold) {
        this.state = "closed";
        this.consecutiveFailures = 0;
        this.openedAtMs = null;
        this.halfOpenInFlight = 0;
        this.halfOpenSuccesses = 0;
        return {
          state: "closed",
          transitioned: true,
          fromState: "half_open",
          toState: "closed",
        };
      }

      return {
        state: "half_open",
        transitioned: false,
      };
    }

    // Ignore late successes from pre-trip requests while open.
    return {
      state: "open",
      transitioned: false,
    };
  }

  public recordFailure(nowMs: SimTimeMs): CircuitBreakerOutcomeResult {
    if (!this.enabled) {
      return {
        state: "closed",
        transitioned: false,
      };
    }

    if (this.state === "half_open") {
      this.state = "open";
      this.openedAtMs = nowMs;
      this.consecutiveFailures = 0;
      this.halfOpenInFlight = 0;
      this.halfOpenSuccesses = 0;
      this.tripCount += 1;
      return {
        state: "open",
        transitioned: true,
        fromState: "half_open",
        toState: "open",
      };
    }

    if (this.state === "closed") {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= this.failureThreshold) {
        this.state = "open";
        this.openedAtMs = nowMs;
        this.consecutiveFailures = 0;
        this.halfOpenInFlight = 0;
        this.halfOpenSuccesses = 0;
        this.tripCount += 1;
        return {
          state: "open",
          transitioned: true,
          fromState: "closed",
          toState: "open",
        };
      }

      return {
        state: "closed",
        transitioned: false,
      };
    }

    return {
      state: "open",
      transitioned: false,
    };
  }

  public getStats(): CircuitBreakerStatsSnapshot {
    return {
      state: this.state,
      tripCount: this.tripCount,
      rejectedOpenCount: this.rejectedOpenCount,
      halfOpenProbes: this.halfOpenProbes,
    };
  }

  public reset(): void {
    this.state = "closed";
    this.consecutiveFailures = 0;
    this.openedAtMs = null;
    this.halfOpenInFlight = 0;
    this.halfOpenSuccesses = 0;
    this.tripCount = 0;
    this.rejectedOpenCount = 0;
    this.halfOpenProbes = 0;
  }
}

/**
 * Computes a deterministic retry backoff delay in milliseconds for 1-based `attempt`.
 *
 * Supports `"fixed"`, `"exponential"`, and `"exponential_jitter"` (`"full"`, `"equal"`,
 * or `"none"`). Always returns a finite non-negative number using the simulation's
 * seeded PRNG rather than wall-clock randomness.
 */
export function computeRetryDelayMs(
  attempt: number,
  policy: RetryPolicyConfig,
  prng: SeededRandomSource,
): number {
  const safeAttempt = Number.isFinite(attempt) ? Math.max(1, Math.floor(attempt)) : 1;
  const baseDelayMs = Number.isFinite(policy.baseDelayMs) ? Math.max(0, policy.baseDelayMs) : 0;
  const maxDelayMs = Number.isFinite(policy.maxDelayMs) ? Math.max(0, policy.maxDelayMs) : 0;

  if (policy.backoffStrategy === "fixed") {
    return Math.max(0, Math.min(maxDelayMs, baseDelayMs));
  }

  const rawExponential = baseDelayMs === 0 ? 0 : baseDelayMs * Math.pow(2, safeAttempt - 1);
  const cap = Number.isFinite(rawExponential)
    ? Math.min(maxDelayMs, rawExponential)
    : maxDelayMs;

  if (cap <= 0 || policy.backoffStrategy === "exponential") {
    return Math.max(0, cap);
  }

  if (policy.jitterMode === "full") {
    const sampled = prng.nextRange(0, cap);
    return Number.isFinite(sampled) ? Math.max(0, sampled) : cap;
  }

  if (policy.jitterMode === "equal") {
    const half = cap / 2;
    const sampled = half + prng.nextRange(0, half);
    return Number.isFinite(sampled) ? Math.max(0, sampled) : cap;
  }

  return Math.max(0, cap);
}

export interface IdempotencyRecord {
  outcome: "succeeded" | "failed";
  firstTimestampMs: SimTimeMs;
  hitCount: number;
}

export type IdempotencyCheckAction =
  | "executed_new"
  | "replayed_cached"
  | "duplicate_side_effect";

export interface IdempotencyCheckResult {
  readonly duplicateRequest: boolean;
  readonly action: IdempotencyCheckAction;
}

export interface IdempotencyStatsSnapshot {
  readonly idempotencyHits: number;
  readonly duplicateSideEffects: number;
  readonly trackedKeys: number;
}

/**
 * Educational bounded in-memory idempotency key store.
 *
 * Model assumption & limitation:
 * Tracks seen keys in a bounded FIFO/insertion-ordered in-memory Map per node
 * (`maxTrackedKeys`, default 4096) to illustrate cached replay vs duplicate
 * side-effect amplification on retries without unbounded heap growth.
 */
export class IdempotencyKeyStore {
  private readonly seenKeys = new Map<string, IdempotencyRecord>();
  private readonly maxTrackedKeys: number;
  private enabled: boolean;
  private idempotencyHits = 0;
  private duplicateSideEffects = 0;

  constructor(enabled = true, maxTrackedKeys = 4096) {
    this.enabled = enabled;
    this.maxTrackedKeys = Math.max(1, Math.floor(maxTrackedKeys));
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public checkOrRecord(
    idempotencyKey: string,
    nowMs: SimTimeMs,
    outcome: "succeeded" | "failed" = "succeeded",
  ): IdempotencyCheckResult {
    const existing = this.seenKeys.get(idempotencyKey);
    if (existing !== undefined) {
      existing.hitCount += 1;
      if (this.enabled) {
        this.idempotencyHits += 1;
        return {
          duplicateRequest: true,
          action: "replayed_cached",
        };
      }

      this.duplicateSideEffects += 1;
      return {
        duplicateRequest: true,
        action: "duplicate_side_effect",
      };
    }

    if (this.seenKeys.size >= this.maxTrackedKeys) {
      const oldestKey = this.seenKeys.keys().next().value;
      if (oldestKey !== undefined) {
        this.seenKeys.delete(oldestKey);
      }
    }

    this.seenKeys.set(idempotencyKey, {
      outcome,
      firstTimestampMs: nowMs,
      hitCount: 0,
    });
    return {
      duplicateRequest: false,
      action: "executed_new",
    };
  }

  public setOutcome(idempotencyKey: string, outcome: "succeeded" | "failed"): void {
    const existing = this.seenKeys.get(idempotencyKey);
    if (existing !== undefined) {
      existing.outcome = outcome;
    }
  }

  public getRecord(idempotencyKey: string): Readonly<IdempotencyRecord> | undefined {
    const existing = this.seenKeys.get(idempotencyKey);
    return existing === undefined ? undefined : { ...existing };
  }

  public getStats(): IdempotencyStatsSnapshot {
    return {
      idempotencyHits: this.idempotencyHits,
      duplicateSideEffects: this.duplicateSideEffects,
      trackedKeys: this.seenKeys.size,
    };
  }

  public reset(): void {
    this.seenKeys.clear();
    this.idempotencyHits = 0;
    this.duplicateSideEffects = 0;
  }
}

/**
 * Evaluates queue-depth-ratio load shedding.
 *
 * Model assumption & limitation:
 * Uses a static queue occupancy threshold (`queueDepth / maxQueueDepth >= maxQueueRatio`)
 * rather than adaptive concurrency control (e.g., CoDel sojourn time or AIMD limits)
 * or priority-weighted shedding.
 */
export function shouldShedLoad(
  queueDepth: number,
  maxQueueDepth: number,
  config?: LoadSheddingConfig,
): boolean {
  if (!config?.enabled) {
    return false;
  }
  if (
    !Number.isFinite(queueDepth) ||
    !Number.isFinite(maxQueueDepth) ||
    !Number.isFinite(config.maxQueueRatio)
  ) {
    return false;
  }
  if (maxQueueDepth <= 0 || queueDepth < 0) {
    return false;
  }
  return queueDepth / maxQueueDepth >= config.maxQueueRatio;
}
