/**
 * Pure TypeScript deterministic models for Distributed Locks & Storage Engines:
 * - Distributed Locks & Fencing Tokens (Lease expiry, GC pause stale client, storage fencing)
 * - Bloom Filters (Double-hashing bit array, false positive probability, zero-FN assumptions)
 * - LSM Trees & Compaction (WAL, MemTable, L0/L1/L2 SSTables, Tombstones, Write Amplification)
 * - Write-Ahead Logging (WAL append, Buffer Pool dirty pages, fsync assumptions, Crash Recovery)
 *
 * Strictly framework-independent: zero React, Next.js, Three.js, DOM, Math.random, or Date.now.
 */

import { fnv1a32 } from "./messagingModel";
import type { SimEventEntry } from "./distributedAlgorithmsModel";

const MAX_LOG_ENTRIES = 60;

function appendLog(
  logs: SimEventEntry[],
  nextId: number,
  timeMs: number,
  severity: SimEventEntry["severity"],
  summary: string,
  causeAndEffect: string,
): number {
  logs.push({ id: nextId, timeMs, severity, summary, causeAndEffect });
  if (logs.length > MAX_LOG_ENTRIES) {
    logs.splice(0, logs.length - MAX_LOG_ENTRIES);
  }
  return nextId + 1;
}

// ============================================================================
// 1. Distributed Locks & Fencing Tokens Model (Lesson 69)
// ============================================================================

export type LockClientState =
  | "idle"
  | "holding_lease"
  | "gc_paused"
  | "writing_ok"
  | "stale_blocked"
  | "stale_corrupted";

export interface LockClientSnapshot {
  readonly id: "client-a" | "client-b";
  readonly state: LockClientState;
  readonly token: number | null;
  readonly proposedValue: string;
}

export interface DistributedLockSnapshot {
  readonly timeMs: number;
  readonly fencingEnabled: boolean;
  readonly leaseTtlMs: number;
  readonly leaseOwner: "client-a" | "client-b" | null;
  readonly leaseRemainingMs: number;
  readonly nextTokenSeq: number;
  readonly storageHighestToken: number;
  readonly storageValue: string;
  readonly corruptionCount: number;
  readonly blockedStaleWrites: number;
  readonly clients: ReadonlyArray<LockClientSnapshot>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class DistributedLockFencingModel {
  private timeMs = 0;
  private nextLogId = 1;
  private fencingEnabled = true;
  private leaseTtlMs = 400;
  private leaseOwner: "client-a" | "client-b" | null = null;
  private leaseRemainingMs = 0;
  private nextTokenSeq = 1;
  private storageHighestToken = 0;
  private storageValue = "initial";
  private corruptionCount = 0;
  private blockedStaleWrites = 0;
  private clientA: LockClientSnapshot = {
    id: "client-a",
    state: "idle",
    token: null,
    proposedValue: "A:order-v1",
  };
  private clientB: LockClientSnapshot = {
    id: "client-b",
    state: "idle",
    token: null,
    proposedValue: "B:order-v2",
  };
  private logs: SimEventEntry[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.timeMs = 0;
    this.nextLogId = 1;
    this.leaseOwner = null;
    this.leaseRemainingMs = 0;
    this.nextTokenSeq = 1;
    this.storageHighestToken = 0;
    this.storageValue = "initial";
    this.corruptionCount = 0;
    this.blockedStaleWrites = 0;
    this.clientA = { id: "client-a", state: "idle", token: null, proposedValue: "A:order-v1" };
    this.clientB = { id: "client-b", state: "idle", token: null, proposedValue: "B:order-v2" };
    this.logs = [];
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Lock service & storage server ready (Lease TTL 400 ms)",
      "Distributed lock service issues monotonic fencing tokens; storage checks token > storageHighestToken when fencing is enabled.",
    );
  }

  public setFencingEnabled(enabled: boolean): void {
    this.fencingEnabled = enabled;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      enabled ? "success" : "warn",
      `Storage fencing validation ${enabled ? "ENABLED" : "DISABLED"}`,
      enabled
        ? "Storage rejects any write carrying token <= highestSeenToken."
        : "Storage accepts writes blindly without checking monotonic fencing tokens—exposing stale-lease corruption!",
    );
  }

  public acquireLock(clientId: "client-a" | "client-b"): boolean {
    this.timeMs += 20;
    if (this.leaseOwner !== null && this.leaseRemainingMs > 0) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `${clientId} denied lock: ${this.leaseOwner} still holds lease (${this.leaseRemainingMs} ms left)`,
        "Mutual exclusion holds while active lease has not expired.",
      );
      return false;
    }

    const token = this.nextTokenSeq;
    this.nextTokenSeq += 1;
    this.leaseOwner = clientId;
    this.leaseRemainingMs = this.leaseTtlMs;

    if (clientId === "client-a") {
      this.clientA = { ...this.clientA, state: "holding_lease", token };
    } else {
      this.clientB = { ...this.clientB, state: "holding_lease", token };
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "info",
      `${clientId} acquired lock lease with Fencing Token #${token}`,
      `Lease valid for ${this.leaseTtlMs} ms; token #${token} strictly exceeds prior issued tokens.`,
    );
    return true;
  }

  public pauseClientAInGc(): void {
    this.timeMs += 450;
    const expired = this.leaseOwner === "client-a";
    if (expired) {
      this.leaseOwner = null;
      this.leaseRemainingMs = 0;
    }
    this.clientA = { ...this.clientA, state: "gc_paused" };
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "warn",
      "client-a stalled in 450 ms Stop-The-World GC pause -> Lease EXPIRED!",
      "client-a still believes its local lease is valid, even though the lock service expired its lease at 400 ms.",
    );
  }

  public writeToStorage(clientId: "client-a" | "client-b"): boolean {
    this.timeMs += 25;
    const client = clientId === "client-a" ? this.clientA : this.clientB;
    const token = client.token;
    if (token === null) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `${clientId} has never acquired a lock token`,
        "Acquire a lock before issuing protected writes.",
      );
      return false;
    }

    if (this.fencingEnabled && token < this.storageHighestToken) {
      this.blockedStaleWrites += 1;
      if (clientId === "client-a") {
        this.clientA = { ...this.clientA, state: "stale_blocked" };
      } else {
        this.clientB = { ...this.clientB, state: "stale_blocked" };
      }
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "success",
        `FENCING BLOCKED ${clientId} stale write (token #${token} < storage #${this.storageHighestToken})`,
        "Storage compared monotonic fencing tokens and prevented the paused client from overwriting newer work!",
      );
      return false;
    }

    const isStaleOverwrite = !this.fencingEnabled && token < this.storageHighestToken;
    this.storageValue = client.proposedValue;
    if (token > this.storageHighestToken) {
      this.storageHighestToken = token;
    }

    if (isStaleOverwrite) {
      this.corruptionCount += 1;
      if (clientId === "client-a") {
        this.clientA = { ...this.clientA, state: "stale_corrupted" };
      } else {
        this.clientB = { ...this.clientB, state: "stale_corrupted" };
      }
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "error",
        `DATA CORRUPTION: stale ${clientId} (token #${token}) overwrote newer state (#${this.storageHighestToken})!`,
        "Without storage-side fencing verification, lease expiration + GC pause violates mutual exclusion.",
      );
      return true;
    }

    if (clientId === "client-a") {
      this.clientA = { ...this.clientA, state: "writing_ok" };
    } else {
      this.clientB = { ...this.clientB, state: "writing_ok" };
    }
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "info",
      `${clientId} wrote "${client.proposedValue}" with token #${token}`,
      `Storage updated highest seen token to #${this.storageHighestToken}.`,
    );
    return true;
  }

  public advanceMs(ms: number): void {
    this.timeMs += ms;
    if (this.leaseOwner !== null) {
      this.leaseRemainingMs = Math.max(0, this.leaseRemainingMs - ms);
      if (this.leaseRemainingMs === 0) {
        const prev = this.leaseOwner;
        this.leaseOwner = null;
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.timeMs,
          "warn",
          `${prev}'s lock lease expired naturally after TTL`,
          "Lock service can now grant a higher fencing token to another client.",
        );
      }
    }
  }

  public getSnapshot(): DistributedLockSnapshot {
    return {
      timeMs: this.timeMs,
      fencingEnabled: this.fencingEnabled,
      leaseTtlMs: this.leaseTtlMs,
      leaseOwner: this.leaseOwner,
      leaseRemainingMs: this.leaseRemainingMs,
      nextTokenSeq: this.nextTokenSeq,
      storageHighestToken: this.storageHighestToken,
      storageValue: this.storageValue,
      corruptionCount: this.corruptionCount,
      blockedStaleWrites: this.blockedStaleWrites,
      clients: [this.clientA, this.clientB],
      logs: this.logs,
    };
  }
}

// ============================================================================
// 2. Bloom Filter Model (Lesson 70)
// ============================================================================

export interface BloomQueryResult {
  readonly key: string;
  readonly indices: ReadonlyArray<number>;
  readonly probablyPresent: boolean;
  readonly actuallyInserted: boolean;
  readonly classification: "true_positive" | "false_positive" | "true_negative";
}

export interface BloomFilterSnapshot {
  readonly bitSizeM: number;
  readonly hashCountK: number;
  readonly insertedKeys: ReadonlyArray<string>;
  readonly bits: ReadonlyArray<0 | 1>;
  readonly setBitsCount: number;
  readonly theoreticalFalsePositiveRate: number;
  readonly lastQuery: BloomQueryResult | null;
  readonly observedFalsePositives: number;
  readonly observedQueries: number;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

function murmurMix32(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export class BloomFilterModel {
  private bitSizeM: number;
  private hashCountK: number;
  private bits: Array<0 | 1> = [];
  private insertedSet = new Set<string>();
  private lastQuery: BloomQueryResult | null = null;
  private observedFalsePositives = 0;
  private observedQueries = 0;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private stepCounter = 0;

  constructor(bitSizeM = 32, hashCountK = 3) {
    this.bitSizeM = Math.max(8, Math.min(128, bitSizeM));
    this.hashCountK = Math.max(1, Math.min(7, hashCountK));
    this.reset();
  }

  public reset(): void {
    this.bits = Array.from({ length: this.bitSizeM }, () => 0);
    this.insertedSet.clear();
    this.lastQuery = null;
    this.observedFalsePositives = 0;
    this.observedQueries = 0;
    this.logs = [];
    this.nextLogId = 1;
    this.stepCounter = 0;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      `Bloom Filter initialized (m=${this.bitSizeM} bits, k=${this.hashCountK} hashes)`,
      "Double hashing h_i(key) = (h1 + i * h2) mod m sets k bits per insert; no bits are ever cleared.",
    );
  }

  public reconfigure(bitSizeM: number, hashCountK: number): void {
    const prevKeys = Array.from(this.insertedSet);
    this.bitSizeM = Math.max(8, Math.min(128, bitSizeM));
    this.hashCountK = Math.max(1, Math.min(7, hashCountK));
    this.reset();
    for (const key of prevKeys) {
      this.insert(key);
    }
  }

  public computeIndices(key: string): ReadonlyArray<number> {
    const h1 = fnv1a32(key);
    const h2 = (murmurMix32(h1 ^ 0x9e3779b9) | 1) >>> 0;
    const indices: number[] = [];
    for (let i = 0; i < this.hashCountK; i += 1) {
      indices.push(((h1 + Math.imul(i, h2)) >>> 0) % this.bitSizeM);
    }
    return indices;
  }

  public insert(rawKey: string): ReadonlyArray<number> {
    const key = rawKey.trim();
    if (!key) return [];
    this.stepCounter += 10;
    const indices = this.computeIndices(key);
    for (const idx of indices) {
      this.bits[idx] = 1;
    }
    this.insertedSet.add(key);
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepCounter,
      "info",
      `Inserted "${key}" -> set bits [${indices.join(", ")}]`,
      "Because all k bits stay 1 permanently, querying any inserted key later can NEVER return a false negative.",
    );
    return indices;
  }

  public query(rawKey: string): BloomQueryResult {
    const key = rawKey.trim();
    this.stepCounter += 10;
    const indices = this.computeIndices(key);
    const probablyPresent = indices.every((idx) => this.bits[idx] === 1);
    const actuallyInserted = this.insertedSet.has(key);
    const classification: BloomQueryResult["classification"] = !probablyPresent
      ? "true_negative"
      : actuallyInserted
        ? "true_positive"
        : "false_positive";

    this.observedQueries += 1;
    if (classification === "false_positive") {
      this.observedFalsePositives += 1;
    }

    const res: BloomQueryResult = {
      key,
      indices,
      probablyPresent,
      actuallyInserted,
      classification,
    };
    this.lastQuery = res;

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepCounter,
      classification === "false_positive"
        ? "warn"
        : classification === "true_positive"
          ? "success"
          : "info",
      `Query "${key}" probed [${indices.join(", ")}] -> ${classification.replace("_", " ").toUpperCase()}`,
      classification === "false_positive"
        ? "All k probed bits were already flipped to 1 by other inserted keys—disk lookup catches this cleanly."
        : classification === "true_negative"
          ? "At least one bit was 0, proving with 100% certainty that the key was never inserted."
          : "All k bits are 1 and the key exists in the ground-truth set.",
    );
    return res;
  }

  public computeTheoreticalFpRate(): number {
    const n = this.insertedSet.size;
    if (n === 0) return 0;
    const expTerm = Math.exp((-this.hashCountK * n) / this.bitSizeM);
    return Math.pow(1 - expTerm, this.hashCountK);
  }

  public getSnapshot(): BloomFilterSnapshot {
    return {
      bitSizeM: this.bitSizeM,
      hashCountK: this.hashCountK,
      insertedKeys: Array.from(this.insertedSet),
      bits: [...this.bits],
      setBitsCount: this.bits.filter((b) => b === 1).length,
      theoreticalFalsePositiveRate: this.computeTheoreticalFpRate(),
      lastQuery: this.lastQuery,
      observedFalsePositives: this.observedFalsePositives,
      observedQueries: this.observedQueries,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 3. LSM Trees & Compaction Model (Lesson 71)
// ============================================================================

export type LsmCompactionStrategy = "leveled" | "size_tiered";

export interface LsmEntry {
  readonly key: string;
  readonly value: string;
  readonly tombstone: boolean;
  readonly seq: number;
}

export interface SsTableRun {
  readonly id: string;
  readonly level: 0 | 1 | 2;
  readonly entries: ReadonlyArray<LsmEntry>;
}

export interface LsmTreeSnapshot {
  readonly strategy: LsmCompactionStrategy;
  readonly memtableCapacity: number;
  readonly memtable: ReadonlyArray<LsmEntry>;
  readonly sstables: ReadonlyArray<SsTableRun>;
  readonly logicalBytesWritten: number;
  readonly physicalBytesWritten: number;
  readonly writeAmplification: number;
  readonly readAmplificationEstimate: number;
  readonly compactionRuns: number;
  readonly lastReadTrace: {
    readonly key: string;
    readonly tablesChecked: number;
    readonly result: string;
  } | null;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class LsmTreeStorageModel {
  private strategy: LsmCompactionStrategy = "leveled";
  private memtableCapacity = 4;
  private memtable: LsmEntry[] = [];
  private sstables: SsTableRun[] = [];
  private seq = 1;
  private tableSeq = 1;
  private logicalBytesWritten = 0;
  private physicalBytesWritten = 0;
  private compactionRuns = 0;
  private lastReadTrace: LsmTreeSnapshot["lastReadTrace"] = null;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.memtable = [];
    this.sstables = [];
    this.seq = 1;
    this.tableSeq = 1;
    this.logicalBytesWritten = 0;
    this.physicalBytesWritten = 0;
    this.compactionRuns = 0;
    this.lastReadTrace = null;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "LSM-Tree initialized (MemTable cap=4 entries, Leveled compaction)",
      "Writes append to WAL + sorted MemTable in RAM; flushes produce immutable SSTables on disk.",
    );
  }

  public setStrategy(strategy: LsmCompactionStrategy): void {
    this.strategy = strategy;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      "info",
      `Compaction policy set to ${strategy === "leveled" ? "Leveled (tight space/read amp)" : "Size-Tiered (lower write amp)"}`,
      strategy === "leveled"
        ? "Leveled compaction merges L0 overlaps aggressively into non-overlapping L1/L2 runs, lowering read amp at higher write amp."
        : "Size-Tiered merges similarly sized SSTables lazily, lowering write amp at the expense of space and read amp.",
    );
  }

  public put(key: string, value: string, tombstone = false): void {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    const entry: LsmEntry = {
      key: cleanKey,
      value: tombstone ? "<TOMBSTONE>" : value,
      tombstone,
      seq: this.seq,
    };
    this.seq += 1;
    this.logicalBytesWritten += 64;
    this.physicalBytesWritten += 64; // WAL append

    const existingIdx = this.memtable.findIndex((e) => e.key === cleanKey);
    if (existingIdx >= 0) {
      this.memtable[existingIdx] = entry;
    } else {
      this.memtable.push(entry);
      this.memtable.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      tombstone ? "warn" : "info",
      `${tombstone ? "DELETE tombstone" : "PUT"} ${cleanKey}=${entry.value} into MemTable`,
      "Deletes append a tombstone marker instead of performing random in-place disk seeks.",
    );

    if (this.memtable.length >= this.memtableCapacity) {
      this.flushMemtable();
    }
  }

  public flushMemtable(): void {
    if (this.memtable.length === 0) return;
    const sorted = [...this.memtable].sort((a, b) =>
      a.key < b.key ? -1 : a.key > b.key ? 1 : 0,
    );
    const table: SsTableRun = {
      id: `SST-L0-${this.tableSeq}`,
      level: 0,
      entries: sorted,
    };
    this.tableSeq += 1;
    this.sstables.unshift(table);
    this.physicalBytesWritten += sorted.length * 64;
    this.memtable = [];
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      "info",
      `Flushed MemTable -> immutable ${table.id} (${sorted.length} entries)`,
      "L0 SSTables may have overlapping key ranges across consecutive flushes until compacted.",
    );
  }

  public runCompaction(): boolean {
    const l0Tables = this.sstables.filter((t) => t.level === 0);
    const l1Tables = this.sstables.filter((t) => t.level === 1);
    if (l0Tables.length < 2 && (l0Tables.length === 0 || l1Tables.length === 0)) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 10,
        "warn",
        "Nothing to compact yet (need >= 2 L0 SSTables or L0 + L1 overlap)",
        "Flush or write more keys first so multiple SSTable runs accumulate.",
      );
      return false;
    }

    const mergeCandidates =
      this.strategy === "leveled"
        ? [...l0Tables, ...l1Tables]
        : l0Tables;

    const latestByKey = new Map<string, LsmEntry>();
    let inputEntries = 0;
    for (const run of mergeCandidates) {
      for (const e of run.entries) {
        inputEntries += 1;
        const prev = latestByKey.get(e.key);
        if (!prev || e.seq > prev.seq) {
          latestByKey.set(e.key, e);
        }
      }
    }

    const canDropTombstones = this.sstables.every((t) => t.level <= 1);
    const compactedEntries = Array.from(latestByKey.values())
      .filter((e) => !(canDropTombstones && e.tombstone))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

    const targetLevel: 1 | 2 = this.strategy === "leveled" ? 1 : l1Tables.length >= 2 ? 2 : 1;
    const kept = this.sstables.filter((t) => !mergeCandidates.includes(t));
    const mergedRun: SsTableRun = {
      id: `SST-L${targetLevel}-${this.tableSeq}`,
      level: targetLevel,
      entries: compactedEntries,
    };
    this.tableSeq += 1;
    this.sstables = [...kept, mergedRun].sort((a, b) => a.level - b.level);
    this.compactionRuns += 1;
    this.physicalBytesWritten += compactedEntries.length * 64;

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      "success",
      `Compacted ${mergeCandidates.length} runs (${inputEntries} raw entries) -> ${mergedRun.id} (${compactedEntries.length} live keys)`,
      "Merge-sort eliminated shadowed overwrites and reclaimed tombstone space, while rewriting bytes increased write amplification.",
    );
    return true;
  }

  public get(key: string): string {
    const cleanKey = key.trim();
    let tablesChecked = 0;
    const memHit = this.memtable.find((e) => e.key === cleanKey);
    if (memHit) {
      const result = memHit.tombstone ? "NOT_FOUND (Tombstone in MemTable)" : memHit.value;
      this.lastReadTrace = { key: cleanKey, tablesChecked: 0, result };
      return result;
    }

    // Check L0 newest-first, then L1, then L2
    const orderedRuns = [...this.sstables].sort((a, b) => a.level - b.level);
    for (const run of orderedRuns) {
      tablesChecked += 1;
      const hit = run.entries.find((e) => e.key === cleanKey);
      if (hit) {
        const result = hit.tombstone
          ? `NOT_FOUND (Tombstone in ${run.id})`
          : `${hit.value} (from ${run.id})`;
        this.lastReadTrace = { key: cleanKey, tablesChecked, result };
        return result;
      }
    }

    this.lastReadTrace = { key: cleanKey, tablesChecked, result: "NOT_FOUND" };
    return "NOT_FOUND";
  }

  public getSnapshot(): LsmTreeSnapshot {
    const writeAmp =
      this.logicalBytesWritten > 0
        ? Number((this.physicalBytesWritten / this.logicalBytesWritten).toFixed(2))
        : 1;
    const l0Count = this.sstables.filter((t) => t.level === 0).length;
    const readAmp = Math.max(1, l0Count + (this.sstables.some((t) => t.level > 0) ? 1 : 0));

    return {
      strategy: this.strategy,
      memtableCapacity: this.memtableCapacity,
      memtable: [...this.memtable],
      sstables: [...this.sstables],
      logicalBytesWritten: this.logicalBytesWritten,
      physicalBytesWritten: this.physicalBytesWritten,
      writeAmplification: writeAmp,
      readAmplificationEstimate: readAmp,
      compactionRuns: this.compactionRuns,
      lastReadTrace: this.lastReadTrace,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 4. Write-Ahead Logging (WAL) & Crash Recovery Model (Lesson 72)
// ============================================================================

export interface WalRecord {
  readonly lsn: number;
  readonly txId: string;
  readonly key: string;
  readonly afterValue: string;
  readonly committed: boolean;
  readonly fsyncedToDisk: boolean;
}

export interface WalSnapshot {
  readonly fsyncOnCommit: boolean;
  readonly crashed: boolean;
  readonly checkpointLsn: number;
  readonly walDisk: ReadonlyArray<WalRecord>;
  readonly walVolatileBuffer: ReadonlyArray<WalRecord>;
  readonly bufferPoolPages: Readonly<Record<string, { readonly value: string; readonly dirty: boolean }>>;
  readonly diskDataPages: Readonly<Record<string, string>>;
  readonly lostCommittedCount: number;
  readonly recoveredTransactions: number;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class WriteAheadLogModel {
  private fsyncOnCommit = true;
  private crashed = false;
  private nextLsn = 1;
  private checkpointLsn = 0;
  private walDisk: WalRecord[] = [];
  private walVolatileBuffer: WalRecord[] = [];
  private bufferPool: Record<string, { value: string; dirty: boolean }> = {};
  private diskPages: Record<string, string> = {};
  private lostCommittedCount = 0;
  private recoveredTransactions = 0;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.crashed = false;
    this.nextLsn = 1;
    this.checkpointLsn = 0;
    this.walDisk = [];
    this.walVolatileBuffer = [];
    this.bufferPool = {
      "page:acct-1": { value: "$100", dirty: false },
      "page:acct-2": { value: "$200", dirty: false },
    };
    this.diskPages = {
      "page:acct-1": "$100",
      "page:acct-2": "$200",
    };
    this.lostCommittedCount = 0;
    this.recoveredTransactions = 0;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Storage engine ready (WAL fsyncOnCommit=ON, clean checkpoint LSN 0)",
      "Writes append sequentially to WAL before modifying in-memory buffer pool pages; data pages flush lazily at checkpoints.",
    );
  }

  public setFsyncOnCommit(enabled: boolean): void {
    this.fsyncOnCommit = enabled;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nextLsn * 10,
      enabled ? "success" : "warn",
      `WAL fsync on commit ${enabled ? "ENABLED (strict durability)" : "DISABLED (buffered OS cache)"}`,
      enabled
        ? "Every commit forces fsync() to durable platter/SSD before acknowledging the client."
        : "Commits return fast from OS page cache without fsync()—risking silent loss of acknowledged commits on power failure.",
    );
  }

  public executeWrite(key: string, newValue: string, commit = true): void {
    if (this.crashed) return;
    const lsn = this.nextLsn;
    this.nextLsn += 1;
    const rec: WalRecord = {
      lsn,
      txId: `tx-${lsn}`,
      key,
      afterValue: newValue,
      committed: commit,
      fsyncedToDisk: this.fsyncOnCommit,
    };

    // 1. Write-Ahead Rule: append WAL before dirtying buffer pool
    if (this.fsyncOnCommit) {
      this.walDisk.push(rec);
    } else {
      this.walVolatileBuffer.push(rec);
    }

    // 2. Mutate in-memory buffer pool page (stays dirty until checkpoint)
    this.bufferPool[key] = { value: newValue, dirty: true };

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      lsn * 10,
      commit ? "info" : "warn",
      `LSN #${lsn} (${rec.txId}): ${key} -> ${newValue} [${commit ? "COMMIT" : "UNCOMMITTED"}] (${this.fsyncOnCommit ? "fsynced" : "volatile OS cache"})`,
      commit
        ? "Buffer pool page is dirty in RAM; durable recovery depends on whether WAL LSN was fsynced to disk."
        : "Uncommitted write dirtied RAM/WAL and will be rolled back (omitted from Redo) if power fails.",
    );
  }

  public checkpoint(): void {
    if (this.crashed) return;
    // Flush volatile WAL and dirty buffer pages cleanly to disk
    for (const r of this.walVolatileBuffer) {
      this.walDisk.push({ ...r, fsyncedToDisk: true });
    }
    this.walVolatileBuffer = [];

    for (const [k, page] of Object.entries(this.bufferPool)) {
      if (page.dirty) {
        this.diskPages[k] = page.value;
        this.bufferPool[k] = { ...page, dirty: false };
      }
    }
    this.checkpointLsn = this.nextLsn - 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nextLsn * 10,
      "success",
      `Checkpoint completed at LSN #${this.checkpointLsn}`,
      "All dirty buffer pool pages flushed to data files; crash recovery only needs to replay WAL records after this LSN.",
    );
  }

  public simulatePowerLossCrash(): void {
    this.crashed = true;
    // Volatile RAM buffer pool AND un-fsynced WAL buffer evaporate!
    const lost = this.walVolatileBuffer.filter((r) => r.committed).length;
    this.lostCommittedCount += lost;
    this.walVolatileBuffer = [];
    this.bufferPool = {};

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nextLsn * 10,
      "error",
      `POWER LOSS CRASH! RAM buffer pool wiped${lost > 0 ? ` — ${lost} committed un-fsynced tx LOST!` : " — fsynced WAL preserved on disk"}`,
      lost > 0
        ? "Because fsyncOnCommit was OFF, committed records in OS page cache disappeared before reaching durable disk."
        : "Dirty RAM pages vanished, but every acknowledged commit remains safe in the fsynced WAL on disk.",
    );
  }

  public recoverFromWal(): void {
    if (!this.crashed) return;
    const toRedo = this.walDisk.filter((r) => r.lsn > this.checkpointLsn && r.committed);
    for (const rec of toRedo) {
      this.diskPages[rec.key] = rec.afterValue;
    }
    this.recoveredTransactions += toRedo.length;
    this.bufferPool = Object.fromEntries(
      Object.entries(this.diskPages).map(([k, v]) => [k, { value: v, dirty: false }]),
    );
    this.crashed = false;

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nextLsn * 10,
      "success",
      `WAL Recovery complete: Redo replayed ${toRedo.length} committed record(s) after checkpoint LSN #${this.checkpointLsn}`,
      "Uncommitted entries were excluded and durable committed entries restored exact pre-crash state.",
    );
  }

  public getSnapshot(): WalSnapshot {
    return {
      fsyncOnCommit: this.fsyncOnCommit,
      crashed: this.crashed,
      checkpointLsn: this.checkpointLsn,
      walDisk: [...this.walDisk],
      walVolatileBuffer: [...this.walVolatileBuffer],
      bufferPoolPages: { ...this.bufferPool },
      diskDataPages: { ...this.diskPages },
      lostCommittedCount: this.lostCommittedCount,
      recoveredTransactions: this.recoveredTransactions,
      logs: this.logs,
    };
  }
}
