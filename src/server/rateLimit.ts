import "server-only";
import { RateLimitError } from "@/server/errors";

export interface RateLimitConsumeResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
  readonly remaining: number;
}

export interface RateLimitStore {
  consume(
    key: string,
    limit: number,
    windowMs: number,
    nowMs: number,
  ): RateLimitConsumeResult;
  reset?(): void;
}

interface RateBucket {
  readonly timestamps: number[];
}

const MAX_TRACKED_KEYS = 5000;

/**
 * Bounded in-memory sliding-window rate limiter for a single modular-monolith instance.
 * Multi-instance serverless deployments can plug in a Redis/Upstash store via `setRateLimitStore`.
 */
export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, RateBucket>();

  consume(
    key: string,
    limit: number,
    windowMs: number,
    nowMs: number,
  ): RateLimitConsumeResult {
    if (this.buckets.size >= MAX_TRACKED_KEYS && !this.buckets.has(key)) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey) {
        this.buckets.delete(oldestKey);
      }
    }

    const cutoff = nowMs - windowMs;
    const existing = this.buckets.get(key);
    const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (recent.length >= limit) {
      const earliest = recent[0] ?? nowMs;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((earliest + windowMs - nowMs) / 1000),
      );
      this.buckets.set(key, { timestamps: recent });
      return {
        allowed: false,
        retryAfterSeconds,
        remaining: 0,
      };
    }

    recent.push(nowMs);
    this.buckets.set(key, { timestamps: recent });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, limit - recent.length),
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}

const defaultStore = new InMemoryRateLimitStore();
let activeStore: RateLimitStore = defaultStore;

export function setRateLimitStore(store: RateLimitStore): void {
  activeStore = store;
}

export function enforceRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
  nowMs: number = Date.now(),
): void {
  const result = activeStore.consume(key, limit, windowMs, nowMs);
  if (!result.allowed) {
    throw new RateLimitError(result.retryAfterSeconds);
  }
}

export function resetRateLimiterForTests(): void {
  activeStore = defaultStore;
  defaultStore.reset();
}
