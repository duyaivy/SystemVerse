import "server-only";
import { RateLimitError } from "@/server/errors";

interface RateBucket {
  readonly timestamps: number[];
}

const MAX_TRACKED_KEYS = 5000;
const buckets = new Map<string, RateBucket>();

/**
 * Bounded in-memory sliding-window rate limiter for a single modular-monolith instance.
 * Note: For multi-replica production deployments, replace with a shared Redis store.
 */
export function enforceRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
  nowMs: number = Date.now(),
): void {
  if (buckets.size >= MAX_TRACKED_KEYS && !buckets.has(key)) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey) {
      buckets.delete(oldestKey);
    }
  }

  const cutoff = nowMs - windowMs;
  const existing = buckets.get(key);
  const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

  if (recent.length >= limit) {
    const earliest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((earliest + windowMs - nowMs) / 1000));
    buckets.set(key, { timestamps: recent });
    throw new RateLimitError(retryAfterSeconds);
  }

  recent.push(nowMs);
  buckets.set(key, { timestamps: recent });
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}
