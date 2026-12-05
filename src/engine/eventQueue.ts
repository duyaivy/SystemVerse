import type { SimEvent, SimEventKind, SimEventPayloadMap, SimTimeMs } from "./types";

function compareEvents(a: SimEvent, b: SimEvent): number {
  if (a.executeAtMs !== b.executeAtMs) {
    return a.executeAtMs - b.executeAtMs;
  }
  if (a.priority !== b.priority) {
    return a.priority - b.priority;
  }
  return a.seqId - b.seqId;
}

/**
 * Deterministic binary min-heap event scheduler ordered strictly by:
 *   1. executeAtMs ASC
 *   2. priority ASC
 *   3. monotonic seqId ASC
 *
 * Supports O(1) lazy cancellation and bounded memory enforcement.
 */
export class EventQueue {
  private readonly heap: SimEvent[] = [];
  private readonly activeSeqIds = new Set<number>();
  private readonly cancelledSeqIds = new Set<number>();
  private readonly maxSize: number;
  private nextSeqId = 1;

  constructor(maxSize = 200_000) {
    if (!Number.isInteger(maxSize) || maxSize <= 0) {
      throw new Error(`EventQueue maxSize must be a positive integer, got ${maxSize}.`);
    }
    this.maxSize = maxSize;
  }

  public get size(): number {
    return this.activeSeqIds.size;
  }

  public get rawHeapLength(): number {
    return this.heap.length;
  }

  public schedule<K extends SimEventKind>(
    executeAtMs: SimTimeMs,
    kind: K,
    payload: SimEventPayloadMap[K],
    priority = 10,
  ): number {
    if (!Number.isFinite(executeAtMs) || executeAtMs < 0) {
      throw new Error(`Scheduled event time must be finite >= 0, got ${executeAtMs}.`);
    }
    if (this.heap.length >= this.maxSize) {
      this.compactCancelled();
      if (this.heap.length >= this.maxSize) {
        throw new Error(
          `EventQueue capacity (${this.maxSize}) exceeded. Bounded memory safeguard triggered.`,
        );
      }
    }

    const seqId = this.nextSeqId++;
    const event = {
      seqId,
      executeAtMs,
      priority,
      kind,
      payload,
    } as SimEvent;

    this.activeSeqIds.add(seqId);
    this.heap.push(event);
    this.bubbleUp(this.heap.length - 1);
    return seqId;
  }

  public cancel(seqId: number | undefined): boolean {
    if (seqId === undefined || !this.activeSeqIds.has(seqId)) return false;
    this.activeSeqIds.delete(seqId);
    this.cancelledSeqIds.add(seqId);
    return true;
  }

  public peek(): SimEvent | undefined {
    this.discardCancelledTop();
    return this.heap[0];
  }

  public pop(): SimEvent | undefined {
    this.discardCancelledTop();
    if (this.heap.length === 0) return undefined;

    const top = this.heap[0];
    if (top !== undefined) {
      this.activeSeqIds.delete(top.seqId);
    }
    const last = this.heap.pop();
    if (this.heap.length > 0 && last !== undefined) {
      this.heap[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  public clear(): void {
    this.heap.length = 0;
    this.activeSeqIds.clear();
    this.cancelledSeqIds.clear();
    this.nextSeqId = 1;
  }

  private discardCancelledTop(): void {
    while (this.heap.length > 0) {
      const top = this.heap[0];
      if (top === undefined || !this.cancelledSeqIds.has(top.seqId)) {
        break;
      }
      this.cancelledSeqIds.delete(top.seqId);
      const last = this.heap.pop();
      if (this.heap.length > 0 && last !== undefined) {
        this.heap[0] = last;
        this.sinkDown(0);
      }
    }
  }

  private compactCancelled(): void {
    if (this.cancelledSeqIds.size === 0) return;
    const active = this.heap.filter((event) => !this.cancelledSeqIds.has(event.seqId));
    this.cancelledSeqIds.clear();
    this.heap.length = 0;
    for (const event of active) {
      this.heap.push(event);
    }
    for (let i = Math.floor(this.heap.length / 2) - 1; i >= 0; i -= 1) {
      this.sinkDown(i);
    }
  }

  private bubbleUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const current = this.heap[idx];
      const parent = this.heap[parentIdx];
      if (current === undefined || parent === undefined) break;
      if (compareEvents(current, parent) >= 0) break;
      this.heap[idx] = parent;
      this.heap[parentIdx] = current;
      idx = parentIdx;
    }
  }

  private sinkDown(index: number): void {
    let idx = index;
    const length = this.heap.length;

    while (true) {
      const leftIdx = idx * 2 + 1;
      const rightIdx = leftIdx + 1;
      let smallestIdx = idx;

      const current = this.heap[smallestIdx];
      const left = leftIdx < length ? this.heap[leftIdx] : undefined;
      const right = rightIdx < length ? this.heap[rightIdx] : undefined;

      if (current !== undefined && left !== undefined && compareEvents(left, current) < 0) {
        smallestIdx = leftIdx;
      }

      const bestSoFar = this.heap[smallestIdx];
      if (bestSoFar !== undefined && right !== undefined && compareEvents(right, bestSoFar) < 0) {
        smallestIdx = rightIdx;
      }

      if (smallestIdx === idx) break;

      const idxNode = this.heap[idx];
      const smallestNode = this.heap[smallestIdx];
      if (idxNode === undefined || smallestNode === undefined) break;

      this.heap[idx] = smallestNode;
      this.heap[smallestIdx] = idxNode;
      idx = smallestIdx;
    }
  }
}
