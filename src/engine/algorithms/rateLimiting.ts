import type {
  RateLimitConfig,
  RateLimitDecision,
  RateLimiterAlgorithm,
  SimTimeMs,
} from "@/engine/types";

export interface FixedWindowRateLimiterOptions {
  readonly limit: number;
  readonly windowMs: number;
}

export interface SlidingWindowRateLimiterOptions {
  readonly limit: number;
  readonly windowMs: number;
}

export interface TokenBucketRateLimiterOptions {
  readonly capacity: number;
  readonly refillRatePerSec: number;
  readonly initialTokens?: number;
}

export interface LeakyBucketRateLimiterOptions {
  readonly capacity: number;
  readonly drainRatePerSec: number;
}

/**
 * Deterministic Fixed Window rate limiter.
 * Resets counter on discrete `Math.floor(nowMs / windowMs)` boundaries.
 */
export class FixedWindowRateLimiter implements RateLimiterAlgorithm {
  public readonly strategy = "fixed_window" as const;
  private readonly limit: number;
  private readonly windowMs: number;
  private currentWindowIndex: number | undefined;
  private count = 0;

  constructor(options: FixedWindowRateLimiterOptions) {
    if (!Number.isFinite(options.limit) || options.limit < 0) {
      throw new Error(
        `FixedWindowRateLimiter limit must be a finite number >= 0, got ${options.limit}.`,
      );
    }
    if (!Number.isFinite(options.windowMs) || options.windowMs <= 0) {
      throw new Error(
        `FixedWindowRateLimiter windowMs must be a finite number > 0, got ${options.windowMs}.`,
      );
    }
    this.limit = options.limit;
    this.windowMs = options.windowMs;
  }

  public allow(nowMs: SimTimeMs, cost = 1): RateLimitDecision {
    if (!Number.isFinite(nowMs)) {
      throw new Error(`FixedWindowRateLimiter nowMs must be finite, got ${nowMs}.`);
    }
    if (!Number.isFinite(cost) || cost < 0) {
      throw new Error(
        `FixedWindowRateLimiter cost must be a finite number >= 0, got ${cost}.`,
      );
    }

    const windowIndex = Math.floor(nowMs / this.windowMs);
    if (this.currentWindowIndex === undefined || windowIndex !== this.currentWindowIndex) {
      this.currentWindowIndex = windowIndex;
      this.count = 0;
    }

    if (this.count + cost <= this.limit) {
      this.count += cost;
      return {
        allowed: true,
        remaining: Math.max(0, this.limit - this.count),
        retryAfterMs: 0,
      };
    }

    const retryAfterMs = Math.max(0, (windowIndex + 1) * this.windowMs - nowMs);
    return {
      allowed: false,
      remaining: Math.max(0, this.limit - this.count),
      retryAfterMs,
    };
  }

  public reset(nowMs?: SimTimeMs): void {
    if (nowMs !== undefined && !Number.isFinite(nowMs)) {
      throw new Error(`FixedWindowRateLimiter reset time must be finite, got ${nowMs}.`);
    }
    this.count = 0;
    this.currentWindowIndex =
      nowMs === undefined ? undefined : Math.floor(nowMs / this.windowMs);
  }
}

/**
 * Deterministic Token Bucket rate limiter with lazy continuous refill.
 */
export class TokenBucketRateLimiter implements RateLimiterAlgorithm {
  public readonly strategy = "token_bucket" as const;
  private readonly capacity: number;
  private readonly refillRatePerSec: number;
  private readonly initialTokens: number;
  private tokens: number;
  private lastRefillMs: SimTimeMs;

  constructor(options: TokenBucketRateLimiterOptions) {
    if (!Number.isFinite(options.capacity) || options.capacity < 0) {
      throw new Error(
        `TokenBucketRateLimiter capacity must be a finite number >= 0, got ${options.capacity}.`,
      );
    }
    if (!Number.isFinite(options.refillRatePerSec) || options.refillRatePerSec < 0) {
      throw new Error(
        `TokenBucketRateLimiter refillRatePerSec must be a finite number >= 0, got ${options.refillRatePerSec}.`,
      );
    }
    const rawInitial = options.initialTokens ?? options.capacity;
    if (!Number.isFinite(rawInitial)) {
      throw new Error(
        `TokenBucketRateLimiter initialTokens must be finite, got ${rawInitial}.`,
      );
    }

    this.capacity = options.capacity;
    this.refillRatePerSec = options.refillRatePerSec;
    this.initialTokens = Math.min(this.capacity, Math.max(0, rawInitial));
    this.tokens = this.initialTokens;
    this.lastRefillMs = 0;
  }

  public allow(nowMs: SimTimeMs, cost = 1): RateLimitDecision {
    if (!Number.isFinite(nowMs)) {
      throw new Error(`TokenBucketRateLimiter nowMs must be finite, got ${nowMs}.`);
    }
    if (!Number.isFinite(cost) || cost < 0) {
      throw new Error(
        `TokenBucketRateLimiter cost must be a finite number >= 0, got ${cost}.`,
      );
    }

    if (nowMs > this.lastRefillMs) {
      const elapsedMs = nowMs - this.lastRefillMs;
      if (this.refillRatePerSec > 0) {
        const addedTokens = (elapsedMs * this.refillRatePerSec) / 1000;
        this.tokens = Math.min(this.capacity, this.tokens + addedTokens);
      }
      this.lastRefillMs = nowMs;
    }

    if (this.tokens >= cost) {
      this.tokens -= cost;
      return {
        allowed: true,
        remaining: this.tokens,
        retryAfterMs: 0,
      };
    }

    const deficit = cost - this.tokens;
    const retryAfterMs =
      this.refillRatePerSec > 0
        ? Math.ceil((deficit / this.refillRatePerSec) * 1000)
        : Number.POSITIVE_INFINITY;

    return {
      allowed: false,
      remaining: this.tokens,
      retryAfterMs,
    };
  }

  public reset(nowMs = 0): void {
    if (!Number.isFinite(nowMs)) {
      throw new Error(`TokenBucketRateLimiter reset time must be finite, got ${nowMs}.`);
    }
    this.tokens = this.initialTokens;
    this.lastRefillMs = nowMs;
  }
}

/**
 * Deterministic Sliding Window Log rate limiter.
 * Tracks exact virtual timestamps of recent accepted units inside `[nowMs - windowMs, nowMs]`.
 */
export class SlidingWindowRateLimiter implements RateLimiterAlgorithm {
  public readonly strategy = "sliding_window" as const;
  private readonly limit: number;
  private readonly windowMs: number;
  private timestamps: number[] = [];

  constructor(options: SlidingWindowRateLimiterOptions) {
    if (!Number.isFinite(options.limit) || options.limit < 0) {
      throw new Error(
        `SlidingWindowRateLimiter limit must be a finite number >= 0, got ${options.limit}.`,
      );
    }
    if (!Number.isFinite(options.windowMs) || options.windowMs <= 0) {
      throw new Error(
        `SlidingWindowRateLimiter windowMs must be a finite number > 0, got ${options.windowMs}.`,
      );
    }
    this.limit = options.limit;
    this.windowMs = options.windowMs;
  }

  public allow(nowMs: SimTimeMs, cost = 1): RateLimitDecision {
    if (!Number.isFinite(nowMs)) {
      throw new Error(`SlidingWindowRateLimiter nowMs must be finite, got ${nowMs}.`);
    }
    if (!Number.isFinite(cost) || cost < 0) {
      throw new Error(
        `SlidingWindowRateLimiter cost must be a finite number >= 0, got ${cost}.`,
      );
    }

    const cutoff = nowMs - this.windowMs;
    while (this.timestamps.length > 0) {
      const oldest = this.timestamps[0];
      if (oldest !== undefined && oldest <= cutoff) {
        this.timestamps.shift();
      } else {
        break;
      }
    }

    const units = Math.max(0, Math.round(cost));
    if (this.timestamps.length + units <= this.limit) {
      for (let i = 0; i < units; i += 1) {
        this.timestamps.push(nowMs);
      }
      return {
        allowed: true,
        remaining: Math.max(0, this.limit - this.timestamps.length),
        retryAfterMs: 0,
      };
    }

    const oldest = this.timestamps[0];
    const retryAfterMs =
      oldest !== undefined
        ? Math.max(1, Math.ceil(oldest + this.windowMs - nowMs))
        : this.windowMs;
    return {
      allowed: false,
      remaining: Math.max(0, this.limit - this.timestamps.length),
      retryAfterMs,
    };
  }

  public reset(): void {
    this.timestamps = [];
  }
}

/**
 * Deterministic Leaky Bucket (queue-smoothing / water-level) rate limiter.
 * Enforces a bounded queue/bucket (`capacity`) that drains at a constant `drainRatePerSec`.
 */
export class LeakyBucketRateLimiter implements RateLimiterAlgorithm {
  public readonly strategy = "leaky_bucket" as const;
  private readonly capacity: number;
  private readonly drainRatePerSec: number;
  private waterLevel = 0;
  private lastDrainMs: SimTimeMs = 0;

  constructor(options: LeakyBucketRateLimiterOptions) {
    if (!Number.isFinite(options.capacity) || options.capacity < 0) {
      throw new Error(
        `LeakyBucketRateLimiter capacity must be a finite number >= 0, got ${options.capacity}.`,
      );
    }
    if (!Number.isFinite(options.drainRatePerSec) || options.drainRatePerSec < 0) {
      throw new Error(
        `LeakyBucketRateLimiter drainRatePerSec must be a finite number >= 0, got ${options.drainRatePerSec}.`,
      );
    }
    this.capacity = options.capacity;
    this.drainRatePerSec = options.drainRatePerSec;
  }

  public allow(nowMs: SimTimeMs, cost = 1): RateLimitDecision {
    if (!Number.isFinite(nowMs)) {
      throw new Error(`LeakyBucketRateLimiter nowMs must be finite, got ${nowMs}.`);
    }
    if (!Number.isFinite(cost) || cost < 0) {
      throw new Error(
        `LeakyBucketRateLimiter cost must be a finite number >= 0, got ${cost}.`,
      );
    }

    if (nowMs > this.lastDrainMs) {
      const elapsedMs = nowMs - this.lastDrainMs;
      if (this.drainRatePerSec > 0) {
        const drained = (elapsedMs * this.drainRatePerSec) / 1000;
        this.waterLevel = Math.max(0, this.waterLevel - drained);
      }
      this.lastDrainMs = nowMs;
    }

    if (this.waterLevel + cost <= this.capacity) {
      this.waterLevel += cost;
      return {
        allowed: true,
        remaining: Math.max(0, this.capacity - this.waterLevel),
        retryAfterMs: 0,
      };
    }

    const overflow = this.waterLevel + cost - this.capacity;
    const retryAfterMs =
      this.drainRatePerSec > 0
        ? Math.ceil((overflow / this.drainRatePerSec) * 1000)
        : Number.POSITIVE_INFINITY;
    return {
      allowed: false,
      remaining: Math.max(0, this.capacity - this.waterLevel),
      retryAfterMs,
    };
  }

  public getWaterLevel(): number {
    return this.waterLevel;
  }

  public reset(nowMs = 0): void {
    if (!Number.isFinite(nowMs)) {
      throw new Error(`LeakyBucketRateLimiter reset time must be finite, got ${nowMs}.`);
    }
    this.waterLevel = 0;
    this.lastDrainMs = nowMs;
  }
}

/**
 * Creates a rate limiter algorithm instance from a RateLimitConfig.
 */
export function createRateLimiter(config: RateLimitConfig): RateLimiterAlgorithm {
  switch (config.strategy) {
    case "fixed_window":
      return new FixedWindowRateLimiter(config);
    case "sliding_window":
      return new SlidingWindowRateLimiter(config);
    case "token_bucket":
      return new TokenBucketRateLimiter(config);
    case "leaky_bucket":
      return new LeakyBucketRateLimiter(config);
  }
}
