import type { SimTimeMs } from "../types";

/**
 * Pure TypeScript educational models for distributed data systems.
 *
 * Explicitly modeled educational abstractions — NOT real database engines,
 * real Raft/Paxos consensus implementations, or real network protocols:
 * - Zero React, Three.js, DOM, Next.js, or server imports.
 * - Zero real network I/O; zero `Math.random()` or `Date.now()` calls.
 * - `ReplicationClusterModel`: models logical key-version propagation and
 *   primary crash data-loss hazards rather than physical WAL byte shipping.
 * - `ShardRouterModel`: models deterministic static partitioning strategies
 *   (FNV-1a/Murmur3-style hashing, consistent hash ring with virtual nodes,
 *   lexicographical prefix ranges, and directory lookup) without cluster gossip.
 * - `evaluateCapPacelcScenario`: models CAP (during active partition P) and
 *   PACELC (latency vs consistency when unpartitioned E) trade-offs.
 * - `QuorumSystemModel`: models static N/W/R quorum intersection arithmetic
 *   without hinted handoff, read repair, or anti-entropy Merkle trees.
 * - `TwoPhaseCommitModel`: models 2PC coordinator/participant state transitions
 *   and participant lock blocking on coordinator crash without disk WAL replay.
 */

// ---------------------------------------------------------------------------
// 1. Replication Cluster Model (Sync vs Async, Stale Reads vs Data Loss)
// ---------------------------------------------------------------------------

export type ReplicationMode = "sync" | "async";

export interface ReplicationClusterConfig {
  readonly replicaCount?: number;
  readonly mode?: ReplicationMode;
  readonly replicaLagMs?: number;
  readonly regionPartitioned?: boolean;
  readonly minSyncReplicas?: number;
}

export interface VersionedRecord {
  readonly value: string;
  readonly version: number;
  readonly writtenAtMs: SimTimeMs;
}

interface PendingReplicationEntry {
  readonly key: string;
  readonly record: VersionedRecord;
  applyAtMs: SimTimeMs | null;
}

export interface ReplicationWriteResult {
  readonly accepted: boolean;
  readonly status:
    | "committed_sync"
    | "committed_async"
    | "committed_async_paused"
    | "blocked_no_sync_quorum"
    | "rejected_primary_crashed";
  readonly key: string;
  readonly version: number | null;
  readonly acknowledgedAtMs: SimTimeMs;
  readonly replicaVisibleAtMs: SimTimeMs | null;
  readonly modeledWriteLatencyMs: number;
  readonly reason: string;
}

export interface ReplicationReadResult {
  readonly target: "primary" | "replica";
  readonly key: string;
  readonly found: boolean;
  readonly value: string | undefined;
  readonly version: number;
  readonly stale: boolean;
  readonly dataLossDetected: boolean;
  readonly readYourOwnWritesViolated: boolean;
  readonly readStatus:
    | "fresh"
    | "not_found"
    | "stale_replica_lag"
    | "permanent_data_loss"
    | "primary_unavailable";
  readonly latestPrimaryVersion: number | null;
  readonly lostVersion: number | null;
  readonly partitionPaused: boolean;
  readonly explanation: string;
}

export interface ReplicationClusterSnapshot {
  readonly mode: ReplicationMode;
  readonly replicaCount: number;
  readonly minSyncReplicas: number;
  readonly replicaLagMs: number;
  readonly regionPartitioned: boolean;
  readonly primaryCrashed: boolean;
  readonly pendingReplicationCount: number;
  readonly permanentlyLostWriteCount: number;
  readonly primaryKeyCount: number;
  readonly replicaKeyCount: number;
}

/**
 * Deterministic educational model of Primary-Replica replication.
 * Distinguishes temporary stale reads (under async lag or paused partition)
 * from permanent data loss (when primary crashes before async writes reach replicas).
 */
export class ReplicationClusterModel {
  private readonly replicaCount: number;
  private mode: ReplicationMode;
  private replicaLagMs: number;
  private regionPartitioned: boolean;
  private readonly minSyncReplicas: number;

  private primaryCrashed = false;
  private globalVersion = 0;

  private readonly primaryStore = new Map<string, VersionedRecord>();
  private readonly replicaStore = new Map<string, VersionedRecord>();
  private pendingQueue: PendingReplicationEntry[] = [];
  private readonly lostLatestByKey = new Map<string, VersionedRecord>();
  private permanentlyLostCount = 0;

  constructor(config: ReplicationClusterConfig = {}) {
    this.replicaCount = Math.max(0, Math.floor(config.replicaCount ?? 2));
    this.mode = config.mode ?? "async";
    this.replicaLagMs = Math.max(0, config.replicaLagMs ?? 150);
    this.regionPartitioned = config.regionPartitioned ?? false;

    const defaultMinSync =
      this.replicaCount === 0 ? 0 : Math.ceil(this.replicaCount / 2);
    this.minSyncReplicas = Math.min(
      this.replicaCount,
      Math.max(0, Math.floor(config.minSyncReplicas ?? defaultMinSync)),
    );
  }

  public getMode(): ReplicationMode {
    return this.mode;
  }

  public setMode(mode: ReplicationMode): void {
    this.mode = mode;
  }

  public getReplicaLagMs(): number {
    return this.replicaLagMs;
  }

  public setReplicaLagMs(lagMs: number): void {
    this.replicaLagMs = Math.max(0, lagMs);
  }

  public isRegionPartitioned(): boolean {
    return this.regionPartitioned;
  }

  public isPrimaryCrashed(): boolean {
    return this.primaryCrashed;
  }

  public setRegionPartitioned(partitioned: boolean, nowMs: SimTimeMs): void {
    if (!this.regionPartitioned && partitioned) {
      // Flush anything that arrived before the partition started, then pause remaining in-flight entries.
      this.advanceTime(nowMs);
      this.regionPartitioned = true;
      for (const entry of this.pendingQueue) {
        entry.applyAtMs = null;
      }
      return;
    }

    if (this.regionPartitioned && !partitioned) {
      this.regionPartitioned = false;
      for (const entry of this.pendingQueue) {
        if (entry.applyAtMs === null) {
          entry.applyAtMs = nowMs + this.replicaLagMs;
        }
      }
      this.advanceTime(nowMs);
      return;
    }

    this.regionPartitioned = partitioned;
  }

  public advanceTime(nowMs: SimTimeMs): number {
    if (this.regionPartitioned || this.primaryCrashed) {
      return 0;
    }

    let appliedCount = 0;
    const remaining: PendingReplicationEntry[] = [];

    for (const entry of this.pendingQueue) {
      if (entry.applyAtMs !== null && entry.applyAtMs <= nowMs) {
        const existing = this.replicaStore.get(entry.key);
        if (!existing || entry.record.version > existing.version) {
          this.replicaStore.set(entry.key, entry.record);
        }
        appliedCount += 1;
      } else {
        remaining.push(entry);
      }
    }

    this.pendingQueue = remaining;
    return appliedCount;
  }

  public write(key: string, value: string, nowMs: SimTimeMs): ReplicationWriteResult {
    this.advanceTime(nowMs);

    if (this.primaryCrashed) {
      return {
        accepted: false,
        status: "rejected_primary_crashed",
        key,
        version: null,
        acknowledgedAtMs: nowMs,
        replicaVisibleAtMs: null,
        modeledWriteLatencyMs: 0,
        reason: "Primary has crashed and cannot accept writes.",
      };
    }

    const reachableReplicas = this.regionPartitioned ? 0 : this.replicaCount;

    if (this.mode === "sync") {
      if (reachableReplicas < this.minSyncReplicas) {
        return {
          accepted: false,
          status: "blocked_no_sync_quorum",
          key,
          version: null,
          acknowledgedAtMs: nowMs,
          replicaVisibleAtMs: null,
          modeledWriteLatencyMs: 0,
          reason: `Sync write blocked: reachable replicas (${reachableReplicas}) < required minSyncReplicas (${this.minSyncReplicas}) due to region partition.`,
        };
      }

      this.globalVersion += 1;
      const record: VersionedRecord = {
        value,
        version: this.globalVersion,
        writtenAtMs: nowMs,
      };
      this.primaryStore.set(key, record);
      if (this.replicaCount > 0) {
        this.replicaStore.set(key, record);
      }
      // A newer committed sync write supersedes any prior lost-write marker on the key.
      this.lostLatestByKey.delete(key);

      return {
        accepted: true,
        status: "committed_sync",
        key,
        version: record.version,
        acknowledgedAtMs: nowMs,
        replicaVisibleAtMs: nowMs,
        modeledWriteLatencyMs: this.replicaCount > 0 ? this.replicaLagMs : 0,
        reason:
          "Committed synchronously to primary and required replicas before client acknowledgment.",
      };
    }

    // Async mode: acknowledge immediately on primary and schedule replica propagation.
    this.globalVersion += 1;
    const record: VersionedRecord = {
      value,
      version: this.globalVersion,
      writtenAtMs: nowMs,
    };
    this.primaryStore.set(key, record);
    this.lostLatestByKey.delete(key);

    if (this.replicaCount > 0) {
      const applyAtMs = this.regionPartitioned ? null : nowMs + this.replicaLagMs;
      this.pendingQueue.push({ key, record, applyAtMs });

      if (applyAtMs !== null && applyAtMs <= nowMs) {
        this.advanceTime(nowMs);
      }

      return {
        accepted: true,
        status: this.regionPartitioned ? "committed_async_paused" : "committed_async",
        key,
        version: record.version,
        acknowledgedAtMs: nowMs,
        replicaVisibleAtMs: applyAtMs,
        modeledWriteLatencyMs: 0,
        reason: this.regionPartitioned
          ? "Primary acknowledged write immediately; replica sync is paused while region is partitioned."
          : `Primary acknowledged write immediately; replica visibility scheduled at ${applyAtMs} ms.`,
      };
    }

    return {
      accepted: true,
      status: "committed_async",
      key,
      version: record.version,
      acknowledgedAtMs: nowMs,
      replicaVisibleAtMs: null,
      modeledWriteLatencyMs: 0,
      reason: "Primary acknowledged write with 0 configured replicas.",
    };
  }

  public read(
    target: "primary" | "replica",
    key: string,
    nowMs: SimTimeMs,
    options?: { readonly readYourOwnWritesSessionVersion?: number },
  ): ReplicationReadResult {
    this.advanceTime(nowMs);

    const sessionVersion = options?.readYourOwnWritesSessionVersion;
    const primaryRecord = this.primaryStore.get(key);
    const replicaRecord = this.replicaStore.get(key);
    const lostRecord = this.lostLatestByKey.get(key);

    if (target === "primary") {
      if (this.primaryCrashed) {
        const violated =
          sessionVersion !== undefined && sessionVersion > (replicaRecord?.version ?? 0);
        return {
          target,
          key,
          found: false,
          value: undefined,
          version: 0,
          stale: false,
          dataLossDetected: lostRecord !== undefined,
          readYourOwnWritesViolated: violated,
          readStatus: "primary_unavailable",
          latestPrimaryVersion: null,
          lostVersion: lostRecord?.version ?? null,
          partitionPaused: this.regionPartitioned,
          explanation: "Primary node has crashed and cannot serve reads.",
        };
      }

      const currentVersion = primaryRecord?.version ?? 0;
      return {
        target,
        key,
        found: primaryRecord !== undefined,
        value: primaryRecord?.value,
        version: currentVersion,
        stale: false,
        dataLossDetected: false,
        readYourOwnWritesViolated:
          sessionVersion !== undefined && currentVersion < sessionVersion,
        readStatus: primaryRecord ? "fresh" : "not_found",
        latestPrimaryVersion: primaryRecord?.version ?? null,
        lostVersion: null,
        partitionPaused: this.regionPartitioned,
        explanation: primaryRecord
          ? "Primary served the latest committed version."
          : "Key does not exist on primary.",
      };
    }

    // Replica read
    const replicaVersion = replicaRecord?.version ?? 0;
    const ryowViolated =
      sessionVersion !== undefined && replicaVersion < sessionVersion;

    // Permanent data loss check: primary crashed before pending async writes reached replica.
    if (lostRecord !== undefined && lostRecord.version > replicaVersion) {
      return {
        target,
        key,
        found: replicaRecord !== undefined,
        value: replicaRecord?.value,
        version: replicaVersion,
        stale: false,
        dataLossDetected: true,
        readYourOwnWritesViolated: ryowViolated,
        readStatus: "permanent_data_loss",
        latestPrimaryVersion: this.primaryCrashed
          ? null
          : (primaryRecord?.version ?? null),
        lostVersion: lostRecord.version,
        partitionPaused: this.regionPartitioned,
        explanation: `Permanent data loss: primary crashed before async version ${lostRecord.version} replicated; replica only retains version ${replicaVersion}.`,
      };
    }

    // Temporary stale read check: primary is alive and holds a newer version not yet applied on replica.
    if (!this.primaryCrashed && primaryRecord && primaryRecord.version > replicaVersion) {
      return {
        target,
        key,
        found: replicaRecord !== undefined,
        value: replicaRecord?.value,
        version: replicaVersion,
        stale: true,
        dataLossDetected: false,
        readYourOwnWritesViolated: ryowViolated,
        readStatus: "stale_replica_lag",
        latestPrimaryVersion: primaryRecord.version,
        lostVersion: null,
        partitionPaused: this.regionPartitioned,
        explanation: this.regionPartitioned
          ? `Stale read while partitioned: replica has version ${replicaVersion}, primary has version ${primaryRecord.version} (replication paused until partition heals).`
          : `Stale read due to replica lag: replica has version ${replicaVersion}, primary has version ${primaryRecord.version} (will converge).`,
      };
    }

    return {
      target,
      key,
      found: replicaRecord !== undefined,
      value: replicaRecord?.value,
      version: replicaVersion,
      stale: false,
      dataLossDetected: false,
      readYourOwnWritesViolated: ryowViolated,
      readStatus: replicaRecord ? "fresh" : "not_found",
      latestPrimaryVersion: this.primaryCrashed
        ? null
        : (primaryRecord?.version ?? null),
      lostVersion: null,
      partitionPaused: this.regionPartitioned,
      explanation: replicaRecord
        ? "Replica served up-to-date replicated data."
        : "Key does not exist on replica.",
    };
  }

  /**
   * Simulates a sudden primary crash at `nowMs`.
   * Any async writes that have not yet reached replicas by `nowMs` are permanently lost.
   */
  public crashPrimary(nowMs: SimTimeMs): {
    readonly crashedAtMs: SimTimeMs;
    readonly lostWriteCount: number;
    readonly lostKeys: ReadonlyArray<string>;
  } {
    // Apply any entries that already arrived before the crash moment.
    this.advanceTime(nowMs);
    this.primaryCrashed = true;

    const lostKeysSet = new Set<string>();
    const lostCount = this.pendingQueue.length;

    for (const entry of this.pendingQueue) {
      lostKeysSet.add(entry.key);
      const prevLost = this.lostLatestByKey.get(entry.key);
      if (!prevLost || entry.record.version > prevLost.version) {
        this.lostLatestByKey.set(entry.key, entry.record);
      }
    }

    this.permanentlyLostCount += lostCount;
    this.pendingQueue = [];

    return {
      crashedAtMs: nowMs,
      lostWriteCount: lostCount,
      lostKeys: Array.from(lostKeysSet),
    };
  }

  /**
   * Simulates promoting a surviving replica as the new primary after a crash.
   * Any writes that were never replicated remain permanently lost.
   */
  public promoteReplicaAsNewPrimary(): void {
    this.primaryStore.clear();
    for (const [k, v] of this.replicaStore.entries()) {
      this.primaryStore.set(k, v);
    }
    this.primaryCrashed = false;
  }

  public getSnapshot(nowMs?: SimTimeMs): ReplicationClusterSnapshot {
    if (nowMs !== undefined) {
      this.advanceTime(nowMs);
    }
    return {
      mode: this.mode,
      replicaCount: this.replicaCount,
      minSyncReplicas: this.minSyncReplicas,
      replicaLagMs: this.replicaLagMs,
      regionPartitioned: this.regionPartitioned,
      primaryCrashed: this.primaryCrashed,
      pendingReplicationCount: this.pendingQueue.length,
      permanentlyLostWriteCount: this.permanentlyLostCount,
      primaryKeyCount: this.primaryStore.size,
      replicaKeyCount: this.replicaStore.size,
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Shard Router Model (Range, Hash, Consistent Hash, Directory)
// ---------------------------------------------------------------------------

export type PartitionStrategy = "range" | "hash" | "consistent_hash" | "directory";

export type ShardQueryKind =
  | "point_by_shard_key"
  | "range_scan"
  | "scatter_gather";

export interface RouteKeysOptions {
  readonly queryKind?: ShardQueryKind;
  readonly rangeBoundaries?: ReadonlyArray<string>;
  readonly directoryOverrides?: Readonly<Record<string, number>>;
  readonly vnodesPerShard?: number;
}

export interface ShardKeyAssignment {
  readonly key: string;
  readonly shardId: string;
  readonly shardIndex: number;
}

export interface ShardBucketSummary {
  readonly shardId: string;
  readonly shardIndex: number;
  readonly keyCount: number;
  readonly keys: ReadonlyArray<string>;
}

export interface ShardRoutingResult {
  readonly strategy: PartitionStrategy;
  readonly shardCount: number;
  readonly totalKeys: number;
  readonly perShardCounts: Readonly<Record<string, number>>;
  readonly shardBuckets: ReadonlyArray<ShardBucketSummary>;
  readonly assignments: ReadonlyArray<ShardKeyAssignment>;
  readonly skewRatio: number;
  readonly hotShardId: string | null;
  readonly crossShardQueryCost: number;
  readonly pointLookupCost: number;
  readonly rangeQueryCost: number;
  readonly explanation: string;
}

/**
 * Deterministic 32-bit FNV-1a hash.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic Murmur3-style 32-bit finalizer avalanche mix.
 */
export function murmur3Mix32(hash: number): number {
  let h = hash >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function normalizeCharOrder(charCode: number): number {
  // Map 0-9 -> 0..9, A-Z / a-z -> 10..35, others clamped monotonically into [0..35]
  if (charCode >= 48 && charCode <= 57) {
    return charCode - 48;
  }
  if (charCode >= 65 && charCode <= 90) {
    return 10 + (charCode - 65);
  }
  if (charCode >= 97 && charCode <= 122) {
    return 10 + (charCode - 97);
  }
  if (charCode < 48) {
    return 0;
  }
  return 35;
}

function lexicographicalNormalizedFraction(key: string): number {
  if (key.length === 0) {
    return 0;
  }
  let fraction = 0;
  let weight = 1 / 36;
  const maxPrefix = Math.min(4, key.length);
  for (let i = 0; i < maxPrefix; i += 1) {
    fraction += normalizeCharOrder(key.charCodeAt(i)) * weight;
    weight /= 36;
  }
  return Math.min(0.999999999, Math.max(0, fraction));
}

interface ConsistentHashVNode {
  readonly hash: number;
  readonly shardIndex: number;
}

/**
 * Deterministic educational shard router supporting Range, Hash, Consistent Hash,
 * and Directory partitioning strategies.
 */
export class ShardRouterModel {
  private readonly directoryTable = new Map<string, number>();

  public setDirectoryEntry(key: string, shardIndex: number): void {
    this.directoryTable.set(key, Math.max(0, Math.floor(shardIndex)));
  }

  public getDirectorySnapshot(): Readonly<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.directoryTable.entries()) {
      out[k] = v;
    }
    return out;
  }

  public clearDirectory(): void {
    this.directoryTable.clear();
  }

  public routeKeys(
    keys: ReadonlyArray<string>,
    shardCountInput: number,
    strategy: PartitionStrategy,
    options?: RouteKeysOptions,
  ): ShardRoutingResult {
    const shardCount = Math.max(1, Math.floor(shardCountInput));
    const vnodesPerShard = Math.max(1, Math.floor(options?.vnodesPerShard ?? 64));

    const counts: number[] = new Array<number>(shardCount).fill(0);
    const keyLists: string[][] = Array.from({ length: shardCount }, () => []);
    const assignments: ShardKeyAssignment[] = [];

    const ring =
      strategy === "consistent_hash"
        ? this.buildConsistentHashRing(shardCount, vnodesPerShard)
        : undefined;

    for (let idx = 0; idx < keys.length; idx += 1) {
      const key = keys[idx];
      if (key === undefined) {
        continue;
      }

      const shardIndex = this.resolveShardIndex(
        key,
        idx,
        shardCount,
        strategy,
        ring,
        options,
      );

      const shardId = `shard-${shardIndex}`;
      counts[shardIndex] = (counts[shardIndex] ?? 0) + 1;
      const bucket = keyLists[shardIndex];
      if (bucket) {
        bucket.push(key);
      }
      assignments.push({ key, shardId, shardIndex });
    }

    const perShardCounts: Record<string, number> = {};
    const shardBuckets: ShardBucketSummary[] = [];

    let maxCount = 0;
    let hotShardId: string | null = null;

    for (let i = 0; i < shardCount; i += 1) {
      const shardId = `shard-${i}`;
      const count = counts[i] ?? 0;
      perShardCounts[shardId] = count;
      shardBuckets.push({
        shardId,
        shardIndex: i,
        keyCount: count,
        keys: keyLists[i] ?? [],
      });

      if (keys.length > 0 && (hotShardId === null || count > maxCount)) {
        maxCount = count;
        hotShardId = shardId;
      }
    }

    const avgCount = keys.length / shardCount;
    const skewRatio =
      keys.length === 0 || avgCount === 0
        ? 1
        : Number((maxCount / avgCount).toFixed(3));

    const pointLookupCost = 1;
    const rangeQueryCost = strategy === "range" ? 1 : shardCount;
    const queryKind = options?.queryKind ?? "point_by_shard_key";
    const crossShardQueryCost =
      queryKind === "scatter_gather"
        ? shardCount
        : queryKind === "range_scan"
          ? rangeQueryCost
          : pointLookupCost;

    return {
      strategy,
      shardCount,
      totalKeys: keys.length,
      perShardCounts,
      shardBuckets,
      assignments,
      skewRatio,
      hotShardId,
      crossShardQueryCost,
      pointLookupCost,
      rangeQueryCost,
      explanation: this.buildStrategyExplanation(
        strategy,
        skewRatio,
        crossShardQueryCost,
        shardCount,
      ),
    };
  }

  private buildConsistentHashRing(
    shardCount: number,
    vnodesPerShard: number,
  ): ReadonlyArray<ConsistentHashVNode> {
    const ring: ConsistentHashVNode[] = [];
    for (let shardIdx = 0; shardIdx < shardCount; shardIdx += 1) {
      for (let v = 0; v < vnodesPerShard; v += 1) {
        const tokenHash = murmur3Mix32(fnv1a32(`shard-${shardIdx}#vn-${v}`));
        ring.push({ hash: tokenHash, shardIndex: shardIdx });
      }
    }
    ring.sort((a, b) =>
      a.hash !== b.hash ? a.hash - b.hash : a.shardIndex - b.shardIndex,
    );
    return ring;
  }

  private resolveShardIndex(
    key: string,
    sequenceIndex: number,
    shardCount: number,
    strategy: PartitionStrategy,
    ring: ReadonlyArray<ConsistentHashVNode> | undefined,
    options?: RouteKeysOptions,
  ): number {
    if (strategy === "hash") {
      const mixed = murmur3Mix32(fnv1a32(key));
      return mixed % shardCount;
    }

    if (strategy === "consistent_hash") {
      const keyHash = murmur3Mix32(fnv1a32(key));
      if (!ring || ring.length === 0) {
        return keyHash % shardCount;
      }

      let low = 0;
      let high = ring.length - 1;
      let matchIndex = 0;

      while (low <= high) {
        const mid = (low + high) >>> 1;
        const entry = ring[mid];
        if (!entry) {
          break;
        }
        if (entry.hash >= keyHash) {
          matchIndex = mid;
          high = mid - 1;
        } else {
          low = mid + 1;
        }
      }

      const chosen = ring[matchIndex] ?? ring[0];
      return chosen ? chosen.shardIndex : 0;
    }

    if (strategy === "range") {
      const boundaries = options?.rangeBoundaries;
      if (boundaries && boundaries.length > 0) {
        for (let i = 0; i < Math.min(boundaries.length, shardCount - 1); i += 1) {
          const bound = boundaries[i];
          if (bound !== undefined && key < bound) {
            return i;
          }
        }
        return shardCount - 1;
      }

      const fraction = lexicographicalNormalizedFraction(key);
      return Math.min(shardCount - 1, Math.floor(fraction * shardCount));
    }

    // "directory" strategy: check explicit overrides, then stored table, else deterministic assignment
    const override = options?.directoryOverrides?.[key];
    if (override !== undefined) {
      const normalized = ((Math.floor(override) % shardCount) + shardCount) % shardCount;
      this.directoryTable.set(key, normalized);
      return normalized;
    }

    const existing = this.directoryTable.get(key);
    if (existing !== undefined) {
      return existing % shardCount;
    }

    const assigned = sequenceIndex % shardCount;
    this.directoryTable.set(key, assigned);
    return assigned;
  }

  private buildStrategyExplanation(
    strategy: PartitionStrategy,
    skewRatio: number,
    crossShardQueryCost: number,
    shardCount: number,
  ): string {
    if (strategy === "range") {
      return `Range partitioning preserves sort order (range scan cost = 1 shard), but sequential prefixes can create hot shards (skewRatio=${skewRatio}).`;
    }
    if (strategy === "hash") {
      return `Modulo hash partitioning spreads keys uniformly (skewRatio=${skewRatio}), but destroys key order (range scans scatter-gather across ${shardCount} shards) and reshuffles heavily if shardCount changes.`;
    }
    if (strategy === "consistent_hash") {
      return `Consistent hashing with virtual nodes balances keys smoothly (skewRatio=${skewRatio}) and minimizes key movement on shard addition/removal, while range queries still require scatter-gather (cost=${crossShardQueryCost}).`;
    }
    return `Directory lookup table gives full per-key placement flexibility (cost=${crossShardQueryCost}), at the expense of maintaining and querying a metadata lookup service.`;
  }
}

// ---------------------------------------------------------------------------
// 3. CAP & PACELC Trade-off Evaluator
// ---------------------------------------------------------------------------

export interface CapPacelcScenarioInput {
  readonly networkPartitioned: boolean;
  readonly consistencyPreference: "C" | "A";
  readonly elsePreference: "L" | "C";
}

export interface CapPacelcVerdict {
  readonly capMode: "CP" | "AP" | "C+A (No Partition)";
  readonly pacelcLabel: "PC/EL" | "PC/EC" | "PA/EL" | "PA/EC";
  readonly availability:
    | "full"
    | "degraded/blocked_minority"
    | "available_with_divergence";
  readonly writeOutcomeOnMinority:
    | "no_minority_all_connected"
    | "rejected_or_blocked_minority"
    | "accepted_divergent_split_brain";
  readonly readConsistency:
    | "linearizable_strong"
    | "eventual_or_bounded_stale"
    | "linearizable_on_majority_unavailable_on_minority"
    | "stale_or_divergent_across_partitions";
  readonly latencyTier:
    | "low_local_ack"
    | "elevated_sync_replication"
    | "high_quorum_wait_or_timeout";
  readonly summary: string;
  readonly misconceptionWarning: string;
}

/**
 * Evaluates CAP and PACELC trade-offs accurately:
 * - CAP applies specifically DURING a network partition (`networkPartitioned === true`).
 * - When unpartitioned (`networkPartitioned === false`), BOTH C and A are achievable
 *   simultaneously, governed by PACELC's Else (`E -> L vs C`) latency-vs-consistency choice.
 */
export function evaluateCapPacelcScenario(
  params: CapPacelcScenarioInput,
): CapPacelcVerdict {
  const pacelcLabel =
    `P${params.consistencyPreference}/E${params.elsePreference}` as CapPacelcVerdict["pacelcLabel"];

  const misconceptionWarning =
    "CAP does NOT mean 'pick any 2 of C, A, P forever'. Network partitions (P) happen in real distributed networks regardless of preference. When no partition exists, both C and A are achievable simultaneously—subject to PACELC's latency (L) vs consistency (C) trade-off.";

  if (!params.networkPartitioned) {
    const elseConsistency = params.elsePreference === "C";
    return {
      capMode: "C+A (No Partition)",
      pacelcLabel,
      availability: "full",
      writeOutcomeOnMinority: "no_minority_all_connected",
      readConsistency: elseConsistency
        ? "linearizable_strong"
        : "eventual_or_bounded_stale",
      latencyTier: elseConsistency
        ? "elevated_sync_replication"
        : "low_local_ack",
      summary: elseConsistency
        ? `${pacelcLabel} (Unpartitioned): Both Consistency and Availability hold because P is absent. Under E->C, writes wait for synchronous replication/quorum, trading higher latency for linearizable reads.`
        : `${pacelcLabel} (Unpartitioned): Both Consistency and Availability hold because P is absent. Under E->L, nodes acknowledge locally before async replication completes, trading brief stale-read windows for low latency.`,
      misconceptionWarning,
    };
  }

  if (params.consistencyPreference === "C") {
    return {
      capMode: "CP",
      pacelcLabel,
      availability: "degraded/blocked_minority",
      writeOutcomeOnMinority: "rejected_or_blocked_minority",
      readConsistency: "linearizable_on_majority_unavailable_on_minority",
      latencyTier: "high_quorum_wait_or_timeout",
      summary: `${pacelcLabel} (Partitioned -> CP): During an active partition, preserving linearizability requires rejecting or blocking writes on the minority side until quorum connectivity is restored.`,
      misconceptionWarning,
    };
  }

  return {
    capMode: "AP",
    pacelcLabel,
    availability: "available_with_divergence",
    writeOutcomeOnMinority: "accepted_divergent_split_brain",
    readConsistency: "stale_or_divergent_across_partitions",
    latencyTier: "low_local_ack",
    summary: `${pacelcLabel} (Partitioned -> AP): During an active partition, both sides keep accepting writes to preserve availability, causing divergent split-brain state and stale reads until post-heal conflict resolution.`,
    misconceptionWarning,
  };
}

// ---------------------------------------------------------------------------
// 4. Quorum System Model (W + R > N)
// ---------------------------------------------------------------------------

export interface QuorumSystemConfig {
  readonly replicationFactor: number;
  readonly writeQuorum: number;
  readonly readQuorum: number;
  readonly healthyNodes: number;
  readonly partitionedNodes?: number;
}

export interface QuorumSampleSimulation {
  readonly totalNodes: number;
  readonly writeNodeIds: ReadonlyArray<string>;
  readonly readNodeIds: ReadonlyArray<string>;
  readonly overlappingNodeIds: ReadonlyArray<string>;
  readonly intersectionCount: number;
  readonly latestWrittenVersion: number;
  readonly observedMaxVersion: number;
  readonly staleReadObserved: boolean;
}

export interface QuorumEvaluationResult {
  readonly replicationFactor: number;
  readonly writeQuorum: number;
  readonly readQuorum: number;
  readonly healthyNodes: number;
  readonly partitionedNodes: number;
  readonly reachableNodes: number;
  readonly validWriteQuorum: boolean;
  readonly validReadQuorum: boolean;
  readonly validConfiguration: boolean;
  readonly strictQuorumOverlap: boolean;
  readonly writesAvailable: boolean;
  readonly readsAvailable: boolean;
  readonly staleReadRisk: boolean;
  readonly guaranteedOverlapCount: number;
  readonly sampleSimulation: QuorumSampleSimulation;
  readonly summary: string;
}

/**
 * Educational N/W/R quorum overlap evaluator and worst-case read/write subset simulator.
 */
export class QuorumSystemModel {
  private readonly N: number;
  private readonly W: number;
  private readonly R: number;
  private readonly healthyNodes: number;
  private readonly partitionedNodes: number;

  constructor(config: QuorumSystemConfig) {
    this.N = Math.max(1, Math.floor(config.replicationFactor));
    this.W = Math.max(0, Math.floor(config.writeQuorum));
    this.R = Math.max(0, Math.floor(config.readQuorum));
    this.healthyNodes = Math.max(
      0,
      Math.min(this.N, Math.floor(config.healthyNodes)),
    );
    this.partitionedNodes = Math.max(0, Math.floor(config.partitionedNodes ?? 0));
  }

  public evaluate(): QuorumEvaluationResult {
    const N = this.N;
    const W = this.W;
    const R = this.R;
    const reachableNodes = Math.max(0, this.healthyNodes - this.partitionedNodes);

    const validWriteQuorum = W >= 1 && W <= N;
    const validReadQuorum = R >= 1 && R <= N;
    const validConfiguration = validWriteQuorum && validReadQuorum;

    const strictQuorumOverlap = validConfiguration && W + R > N;
    const writesAvailable = validWriteQuorum && reachableNodes >= W;
    const readsAvailable = validReadQuorum && reachableNodes >= R;
    const staleReadRisk = !strictQuorumOverlap;
    const guaranteedOverlapCount = validConfiguration
      ? Math.max(0, W + R - N)
      : 0;

    // Worst-case deterministic subset simulation:
    // Write to first `clampedW` nodes [0 .. clampedW - 1];
    // Read from last `clampedR` nodes [N - clampedR .. N - 1].
    // Exact overlap equals Math.max(0, W + R - N) whenever W <= N and R <= N.
    const clampedW = Math.min(N, W);
    const clampedR = Math.min(N, R);

    const writeNodeIds: string[] = [];
    const writeSet = new Set<number>();
    for (let i = 0; i < clampedW; i += 1) {
      writeSet.add(i);
      writeNodeIds.push(`node-${i}`);
    }

    const readNodeIds: string[] = [];
    const overlappingNodeIds: string[] = [];
    for (let i = N - clampedR; i < N; i += 1) {
      readNodeIds.push(`node-${i}`);
      if (writeSet.has(i)) {
        overlappingNodeIds.push(`node-${i}`);
      }
    }

    const latestWrittenVersion = clampedW > 0 ? 2 : 1;
    const observedMaxVersion = overlappingNodeIds.length > 0 ? 2 : 1;
    const staleReadObserved = observedMaxVersion < latestWrittenVersion;

    const sampleSimulation: QuorumSampleSimulation = {
      totalNodes: N,
      writeNodeIds,
      readNodeIds,
      overlappingNodeIds,
      intersectionCount: overlappingNodeIds.length,
      latestWrittenVersion,
      observedMaxVersion,
      staleReadObserved,
    };

    let summary: string;
    if (!validConfiguration) {
      summary = `Invalid quorum parameters: require 1 <= W (${W}) <= N (${N}) and 1 <= R (${R}) <= N (${N}).`;
    } else if (strictQuorumOverlap) {
      summary = `Strict quorum overlap holds: W (${W}) + R (${R}) = ${W + R} > N (${N}), guaranteeing ${guaranteedOverlapCount} overlapping node(s). Reachable nodes=${reachableNodes} (writesAvailable=${writesAvailable}, readsAvailable=${readsAvailable}).`;
    } else {
      summary = `Stale read risk: W (${W}) + R (${R}) = ${W + R} <= N (${N}), so read and write quorums can be disjoint (0 guaranteed overlap).`;
    }

    return {
      replicationFactor: N,
      writeQuorum: W,
      readQuorum: R,
      healthyNodes: this.healthyNodes,
      partitionedNodes: this.partitionedNodes,
      reachableNodes,
      validWriteQuorum,
      validReadQuorum,
      validConfiguration,
      strictQuorumOverlap,
      writesAvailable,
      readsAvailable,
      staleReadRisk,
      guaranteedOverlapCount,
      sampleSimulation,
      summary,
    };
  }
}

// ---------------------------------------------------------------------------
// 5. Two-Phase Commit (2PC) Coordinator & Participant Lock State Machine
// ---------------------------------------------------------------------------

export type TwoPhaseCommitPhase =
  | "IDLE"
  | "PREPARING"
  | "PREPARED"
  | "COMMITTING"
  | "COMMITTED"
  | "ABORTED"
  | "BLOCKED_COORDINATOR_CRASH";

export type ParticipantVote = "PENDING" | "YES" | "NO";

export interface TwoPhaseCommitSnapshot {
  readonly txId: string | null;
  readonly phase: TwoPhaseCommitPhase;
  readonly participantIds: ReadonlyArray<string>;
  readonly votes: Readonly<Record<string, ParticipantVote>>;
  readonly locksHeldByParticipant: Readonly<Record<string, boolean>>;
  readonly heldLockCount: number;
  readonly coordinatorCrashed: boolean;
  readonly isBlocked: boolean;
  readonly explanation: string;
}

/**
 * Deterministic educational model of Two-Phase Commit (2PC).
 * Demonstrates clean rollback on any participant `NO` vote and the classic
 * blocking hazard when the coordinator crashes in the `PREPARED` state while
 * participants continue holding locks.
 */
export class TwoPhaseCommitModel {
  private readonly participantIds: ReadonlyArray<string>;
  private phase: TwoPhaseCommitPhase = "IDLE";
  private txId: string | null = null;
  private coordinatorCrashed = false;
  private readonly votes = new Map<string, ParticipantVote>();
  private readonly locksHeld = new Map<string, boolean>();
  private explanation = "Coordinator is idle.";

  constructor(participantIds: ReadonlyArray<string>) {
    this.participantIds = Array.from(new Set(participantIds));
    this.reset();
  }

  public get currentPhase(): TwoPhaseCommitPhase {
    return this.phase;
  }

  public startTransaction(txId: string): TwoPhaseCommitSnapshot {
    this.txId = txId;
    this.phase = "PREPARING";
    this.coordinatorCrashed = false;

    for (const id of this.participantIds) {
      this.votes.set(id, "PENDING");
      this.locksHeld.set(id, true);
    }

    this.explanation = `Transaction ${txId} started in PREPARING phase; participants acquired write locks and await PREPARE votes.`;
    return this.getSnapshot();
  }

  public receiveParticipantVote(
    participantId: string,
    vote: "YES" | "NO",
  ): TwoPhaseCommitSnapshot {
    if (this.phase !== "PREPARING") {
      this.explanation = `Ignored vote '${vote}' from ${participantId} because transaction is in phase ${this.phase}.`;
      return this.getSnapshot();
    }

    if (!this.votes.has(participantId)) {
      this.explanation = `Unknown participant '${participantId}' cannot vote on transaction ${this.txId ?? "none"}.`;
      return this.getSnapshot();
    }

    this.votes.set(participantId, vote);
    this.explanation =
      vote === "NO"
        ? `Participant ${participantId} voted NO; coordinator will abort transaction on next phase advance.`
        : `Participant ${participantId} voted YES and holds lock awaiting coordinator decision.`;
    return this.getSnapshot();
  }

  public advancePhase(options?: {
    readonly crashCoordinatorAfterPrepare?: boolean;
  }): TwoPhaseCommitSnapshot {
    if (this.phase === "PREPARING") {
      let hasNoVote = false;
      let allYes = true;

      for (const id of this.participantIds) {
        const vote = this.votes.get(id) ?? "PENDING";
        if (vote === "NO") {
          hasNoVote = true;
          allYes = false;
          break;
        }
        if (vote !== "YES") {
          allYes = false;
        }
      }

      if (hasNoVote) {
        this.phase = "ABORTED";
        this.releaseAllLocks();
        this.explanation = `Transaction ${this.txId ?? ""} ABORTED cleanly because at least one participant voted NO; all participant locks released.`;
        return this.getSnapshot();
      }

      if (!allYes) {
        this.explanation = `Still in PREPARING: waiting for all participants to cast YES/NO votes.`;
        return this.getSnapshot();
      }

      this.phase = "PREPARED";
      if (options?.crashCoordinatorAfterPrepare) {
        this.phase = "BLOCKED_COORDINATOR_CRASH";
        this.coordinatorCrashed = true;
        this.explanation = `BLOCKED: Coordinator crashed in PREPARED state after all participants voted YES. Participants must hold locks indefinitely until coordinator recovers.`;
        return this.getSnapshot();
      }

      this.explanation = `All participants voted YES -> PREPARED. Coordinator is ready to enter COMMITTING phase.`;
      return this.getSnapshot();
    }

    if (this.phase === "PREPARED") {
      if (options?.crashCoordinatorAfterPrepare) {
        this.phase = "BLOCKED_COORDINATOR_CRASH";
        this.coordinatorCrashed = true;
        this.explanation = `BLOCKED: Coordinator crashed in PREPARED state. Participants remain locked and cannot unilaterally commit or abort.`;
        return this.getSnapshot();
      }

      this.phase = "COMMITTING";
      this.explanation = `Coordinator logged COMMIT decision and entered COMMITTING phase.`;
      return this.getSnapshot();
    }

    if (this.phase === "COMMITTING") {
      this.phase = "COMMITTED";
      this.releaseAllLocks();
      this.explanation = `Transaction ${this.txId ?? ""} COMMITTED across all participants; all locks released.`;
      return this.getSnapshot();
    }

    if (this.phase === "BLOCKED_COORDINATOR_CRASH") {
      this.explanation = `Cannot advance: coordinator is crashed while participants are stuck in PREPARED holding ${this.countHeldLocks()} lock(s).`;
      return this.getSnapshot();
    }

    return this.getSnapshot();
  }

  public reset(): TwoPhaseCommitSnapshot {
    this.phase = "IDLE";
    this.txId = null;
    this.coordinatorCrashed = false;
    for (const id of this.participantIds) {
      this.votes.set(id, "PENDING");
      this.locksHeld.set(id, false);
    }
    this.explanation = "Coordinator reset to IDLE; all participant locks cleared.";
    return this.getSnapshot();
  }

  public getSnapshot(): TwoPhaseCommitSnapshot {
    const votesObj: Record<string, ParticipantVote> = {};
    const locksObj: Record<string, boolean> = {};

    for (const id of this.participantIds) {
      votesObj[id] = this.votes.get(id) ?? "PENDING";
      locksObj[id] = this.locksHeld.get(id) ?? false;
    }

    return {
      txId: this.txId,
      phase: this.phase,
      participantIds: this.participantIds,
      votes: votesObj,
      locksHeldByParticipant: locksObj,
      heldLockCount: this.countHeldLocks(),
      coordinatorCrashed: this.coordinatorCrashed,
      isBlocked: this.phase === "BLOCKED_COORDINATOR_CRASH",
      explanation: this.explanation,
    };
  }

  private releaseAllLocks(): void {
    for (const id of this.participantIds) {
      this.locksHeld.set(id, false);
    }
  }

  private countHeldLocks(): number {
    let count = 0;
    for (const id of this.participantIds) {
      if (this.locksHeld.get(id)) {
        count += 1;
      }
    }
    return count;
  }
}
