import type {
  CacheEvictionPolicy,
  CacheNodeStatsSnapshot,
  CacheWritePolicy,
  SimTimeMs,
} from "@/engine/types";

export interface CacheStoreConfig {
  readonly capacity: number;
  readonly ttlMs: number | null;
  readonly evictionPolicy: CacheEvictionPolicy;
  readonly writePolicy: CacheWritePolicy;
  readonly singleflightEnabled: boolean;
  readonly penetrationFilterEnabled: boolean;
  readonly writeBackFlushIntervalMs: number;
}

interface CacheEntry {
  readonly key: string;
  readonly isNullSentinel: boolean;
  expiresAtMs: SimTimeMs | null;
  lastAccessedSeq: number;
  insertedSeq: number;
  frequency: number;
  dirty: boolean;
}

export interface CacheLookupOutcome {
  readonly hit: boolean;
  readonly expired: boolean;
  readonly evictedKey?: string;
  readonly coalescedWaiter: boolean;
  readonly penetrationBlocked: boolean;
}

/**
 * Pure TypeScript deterministic in-memory cache store modeling LRU, LFU, FIFO eviction,
 * virtual-clock TTL expiry, write-through / write-back dirty buffering, singleflight
 * coalescing, and null-sentinel / Bloom penetration filtering.
 */
export class DeterministicCacheStore {
  private readonly config: CacheStoreConfig;
  private readonly entries = new Map<string, CacheEntry>();
  private readonly inFlightOriginMissKeys = new Map<string, number>();
  private readonly nonexistentKeySet = new Set<string>();

  private accessSeq = 1;
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private expirations = 0;
  private coalesced = 0;
  private penetrationBlocked = 0;
  private dirtyFlushedCount = 0;
  private dataLossEvents = 0;
  private lastFlushAtMs: SimTimeMs = 0;

  constructor(config: Partial<CacheStoreConfig> = {}) {
    this.config = {
      capacity: Math.max(1, Math.floor(config.capacity ?? 64)),
      ttlMs:
        config.ttlMs !== undefined && config.ttlMs !== null && config.ttlMs > 0
          ? config.ttlMs
          : null,
      evictionPolicy: config.evictionPolicy ?? "lru",
      writePolicy: config.writePolicy ?? "cache_aside",
      singleflightEnabled: config.singleflightEnabled ?? false,
      penetrationFilterEnabled: config.penetrationFilterEnabled ?? false,
      writeBackFlushIntervalMs: Math.max(50, config.writeBackFlushIntervalMs ?? 500),
    };
  }

  public registerNonexistentKey(key: string): void {
    this.nonexistentKeySet.add(key);
  }

  public purgeExpired(nowMs: SimTimeMs): number {
    let purged = 0;
    for (const [key, entry] of this.entries.entries()) {
      if (entry.expiresAtMs !== null && nowMs >= entry.expiresAtMs) {
        this.entries.delete(key);
        this.expirations += 1;
        purged += 1;
      }
    }
    return purged;
  }

  public get(key: string, nowMs: SimTimeMs): CacheLookupOutcome {
    const existing = this.entries.get(key);
    let expired = false;

    if (existing) {
      if (existing.expiresAtMs !== null && nowMs >= existing.expiresAtMs) {
        this.entries.delete(key);
        this.expirations += 1;
        expired = true;
      } else {
        existing.lastAccessedSeq = this.accessSeq++;
        existing.frequency += 1;
        this.hits += 1;
        return {
          hit: true,
          expired: false,
          coalescedWaiter: false,
          penetrationBlocked: existing.isNullSentinel,
        };
      }
    }

    if (this.nonexistentKeySet.has(key) && this.config.penetrationFilterEnabled) {
      this.penetrationBlocked += 1;
      this.put(key, nowMs, { dirty: false, isNullSentinel: true });
      return {
        hit: true,
        expired,
        coalescedWaiter: false,
        penetrationBlocked: true,
      };
    }

    this.misses += 1;

    if (this.config.singleflightEnabled) {
      const inflight = this.inFlightOriginMissKeys.get(key) ?? 0;
      if (inflight > 0) {
        this.coalesced += 1;
        this.inFlightOriginMissKeys.set(key, inflight + 1);
        return {
          hit: false,
          expired,
          coalescedWaiter: true,
          penetrationBlocked: false,
        };
      }
      this.inFlightOriginMissKeys.set(key, 1);
    }

    return {
      hit: false,
      expired,
      coalescedWaiter: false,
      penetrationBlocked: false,
    };
  }

  public completeOriginFetch(key: string, nowMs: SimTimeMs): { readonly evictedKey?: string } {
    this.inFlightOriginMissKeys.delete(key);
    const isNullSentinel = this.nonexistentKeySet.has(key);
    if (isNullSentinel && !this.config.penetrationFilterEnabled) {
      return {};
    }
    return this.put(key, nowMs, { dirty: false, isNullSentinel });
  }

  public abortOriginFetch(key: string): void {
    this.inFlightOriginMissKeys.delete(key);
  }

  public put(
    key: string,
    nowMs: SimTimeMs,
    options: { readonly dirty?: boolean; readonly isNullSentinel?: boolean } = {},
  ): { readonly evictedKey?: string } {
    this.purgeExpired(nowMs);

    const existing = this.entries.get(key);
    const expiresAtMs = this.config.ttlMs !== null ? nowMs + this.config.ttlMs : null;

    if (existing) {
      existing.expiresAtMs = expiresAtMs;
      existing.lastAccessedSeq = this.accessSeq++;
      existing.frequency += 1;
      if (options.dirty) {
        existing.dirty = true;
      }
      return {};
    }

    let evictedKey: string | undefined;
    if (this.entries.size >= this.config.capacity) {
      evictedKey = this.selectVictimKey();
      if (evictedKey !== undefined) {
        const victim = this.entries.get(evictedKey);
        if (victim?.dirty) {
          this.dirtyFlushedCount += 1;
        }
        this.entries.delete(evictedKey);
        this.evictions += 1;
      }
    }

    const seq = this.accessSeq++;
    this.entries.set(key, {
      key,
      isNullSentinel: options.isNullSentinel ?? false,
      expiresAtMs,
      lastAccessedSeq: seq,
      insertedSeq: seq,
      frequency: 1,
      dirty: options.dirty ?? false,
    });

    return { evictedKey };
  }

  public write(key: string, nowMs: SimTimeMs): {
    readonly originWriteImmediate: boolean;
    readonly invalidated: boolean;
    readonly evictedKey?: string;
  } {
    switch (this.config.writePolicy) {
      case "write_through": {
        const res = this.put(key, nowMs, { dirty: false });
        return { originWriteImmediate: true, invalidated: false, evictedKey: res.evictedKey };
      }
      case "write_back": {
        const res = this.put(key, nowMs, { dirty: true });
        return { originWriteImmediate: false, invalidated: false, evictedKey: res.evictedKey };
      }
      case "cache_aside":
      case "read_through": {
        this.entries.delete(key);
        return { originWriteImmediate: true, invalidated: true };
      }
    }
  }

  public maybeFlushWriteBack(nowMs: SimTimeMs, force = false): number {
    if (!force && nowMs - this.lastFlushAtMs < this.config.writeBackFlushIntervalMs) {
      return 0;
    }
    this.lastFlushAtMs = nowMs;
    let flushed = 0;
    for (const entry of this.entries.values()) {
      if (entry.dirty) {
        entry.dirty = false;
        flushed += 1;
      }
    }
    this.dirtyFlushedCount += flushed;
    return flushed;
  }

  public crash(): number {
    let lostDirty = 0;
    for (const entry of this.entries.values()) {
      if (entry.dirty) {
        lostDirty += 1;
      }
    }
    this.dataLossEvents += lostDirty;
    this.entries.clear();
    this.inFlightOriginMissKeys.clear();
    return lostDirty;
  }

  public flushAll(): void {
    this.entries.clear();
    this.inFlightOriginMissKeys.clear();
  }

  public getDirtyFlushedCount(): number {
    return this.dirtyFlushedCount;
  }

  public getStats(): CacheNodeStatsSnapshot {
    const total = this.hits + this.misses;
    let dirtyEntries = 0;
    for (const entry of this.entries.values()) {
      if (entry.dirty) dirtyEntries += 1;
    }

    return {
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      expirations: this.expirations,
      coalesced: this.coalesced,
      penetrationBlocked: this.penetrationBlocked,
      entriesCount: this.entries.size,
      capacity: this.config.capacity,
      hitRatio: total > 0 ? this.hits / total : 0,
      dirtyEntries,
      dataLossEvents: this.dataLossEvents,
    };
  }

  private selectVictimKey(): string | undefined {
    let victimKey: string | undefined;
    let bestMetric = Number.POSITIVE_INFINITY;
    let bestTieBreaker = Number.POSITIVE_INFINITY;

    for (const [key, entry] of this.entries.entries()) {
      if (this.config.evictionPolicy === "fifo") {
        if (entry.insertedSeq < bestMetric) {
          bestMetric = entry.insertedSeq;
          victimKey = key;
        }
      } else if (this.config.evictionPolicy === "lfu") {
        if (
          entry.frequency < bestMetric ||
          (entry.frequency === bestMetric && entry.lastAccessedSeq < bestTieBreaker)
        ) {
          bestMetric = entry.frequency;
          bestTieBreaker = entry.lastAccessedSeq;
          victimKey = key;
        }
      } else {
        if (entry.lastAccessedSeq < bestMetric) {
          bestMetric = entry.lastAccessedSeq;
          victimKey = key;
        }
      }
    }

    return victimKey;
  }
}
