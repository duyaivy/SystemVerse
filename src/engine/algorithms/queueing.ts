import type { BoundedQueue } from "@/engine/types";

/**
 * Bounded FIFO queue using an amortized O(1) head-offset backing array.
 * Explicit `capacity === 0` always rejects `enqueue()` calls as full.
 */
export class FifoQueue<T> implements BoundedQueue<T> {
  public readonly capacity: number;
  private items: T[] = [];
  private head = 0;

  constructor(capacity: number) {
    if (!Number.isFinite(capacity) || capacity < 0) {
      throw new Error(`FifoQueue capacity must be a finite number >= 0, got ${capacity}.`);
    }
    this.capacity = Math.floor(capacity);
  }

  public get size(): number {
    return this.items.length - this.head;
  }

  public get isFull(): boolean {
    return this.size >= this.capacity;
  }

  public get isEmpty(): boolean {
    return this.size === 0;
  }

  public enqueue(item: T): boolean {
    if (this.isFull) {
      return false;
    }
    this.items.push(item);
    return true;
  }

  public dequeue(): T | undefined {
    if (this.head >= this.items.length) {
      return undefined;
    }

    const item = this.items[this.head];
    this.head += 1;

    if (this.head >= this.items.length) {
      this.items = [];
      this.head = 0;
    } else if (this.head >= 64 && this.head * 2 >= this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }

    return item;
  }

  public peek(): T | undefined {
    if (this.head >= this.items.length) {
      return undefined;
    }
    return this.items[this.head];
  }

  public removeWhere(predicate: (item: T) => boolean): T[] {
    if (this.isEmpty) {
      return [];
    }

    const activeItems = this.head === 0 ? this.items : this.items.slice(this.head);
    const removed: T[] = [];
    const kept: T[] = [];

    for (const item of activeItems) {
      if (predicate(item)) {
        removed.push(item);
      } else {
        kept.push(item);
      }
    }

    this.items = kept;
    this.head = 0;
    return removed;
  }

  public toArray(): ReadonlyArray<T> {
    return this.items.slice(this.head);
  }

  public clear(): void {
    this.items = [];
    this.head = 0;
  }
}
