import type { DeliverySemanticsMode, SimTimeMs } from "../types";

/**
 * Educational Messaging & Pub/Sub Models.
 *
 * IMPORTANT INTELLECTUAL HONESTY NOTE:
 * All models in this file are deterministic, in-memory educational abstractions
 * designed to teach core distributed messaging concepts (partitioned logs,
 * consumer group rebalancing, delivery semantics, DLQs, AMQP-style routing,
 * and competing consumers vs pub/sub fan-out).
 * They are NOT real Apache Kafka or RabbitMQ implementations and omit network
 * framing, disk segment compaction, Raft/KRaft quorum replication, and
 * multi-broker failover protocols.
 */

export const MESSAGING_MODEL_ASSUMPTIONS_NOTE =
  "Educational in-memory partitioned-log & exchange routing model (NOT real Kafka or RabbitMQ). " +
  "Assumes single-broker sequential memory logs without disk compaction, ISR replication, or network framing. " +
  "'effectively_once_scoped' models idempotent producer sequences and atomic offset/state commits strictly " +
  "within the broker + transactional state-store boundary; it cannot prevent duplicate external HTTP or third-party side effects.";

/**
 * Deterministic 32-bit FNV-1a string hash for partition key routing.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface PartitionedTopicBrokerOptions {
  readonly topic: string;
  readonly partitionCount: number;
  readonly maxPartitionQueueDepth?: number;
  readonly maxDeliveryAttempts?: number;
  readonly deliverySemantics?: DeliverySemanticsMode;
}

export interface PublishProducerOptions {
  readonly producerId?: string;
  readonly producerSeq?: number;
}

export interface TopicMessageRecord {
  readonly id: string;
  readonly partition: number;
  readonly offset: number;
  readonly key: string;
  readonly payload: string;
  readonly createdAtMs: SimTimeMs;
  readonly producerId?: string;
  readonly producerSeq?: number;
  attempts: number;
  pendingRedelivery: boolean;
  potentialDuplicate: boolean;
  status: "queued" | "in_flight" | "committed" | "lost" | "dlq";
}

export interface InFlightMessageRecord {
  readonly messageId: string;
  readonly partition: number;
  readonly offset: number;
  readonly consumerId: string;
  readonly attempts: number;
  readonly deliveredAtMs: SimTimeMs;
  readonly deliverySemantics: DeliverySemanticsMode;
}

export interface DeadLetterMessage {
  readonly id: string;
  readonly topic: string;
  readonly partition: number;
  readonly offset: number;
  readonly key: string;
  readonly payload: string;
  readonly attempts: number;
  readonly createdAtMs: SimTimeMs;
  readonly failedAtMs: SimTimeMs;
  readonly reason: string;
}

export interface PublishResult {
  readonly accepted: boolean;
  readonly deduplicated: boolean;
  readonly reason?: "queue_overflow" | "duplicate_producer_seq";
  readonly messageId: string | null;
  readonly partition: number;
  readonly offset: number | null;
}

export interface PolledMessage {
  readonly messageId: string;
  readonly topic: string;
  readonly partition: number;
  readonly offset: number;
  readonly key: string;
  readonly payload: string;
  readonly consumerId: string;
  readonly attempts: number;
  readonly isRedelivery: boolean;
  readonly potentialDuplicate: boolean;
  readonly deliveredAtMs: SimTimeMs;
  readonly deliverySemantics: DeliverySemanticsMode;
}

export interface AckResult {
  readonly acked: boolean;
  readonly messageId: string;
  readonly partition?: number;
  readonly offset?: number;
  readonly alreadyCommitted?: boolean;
}

export interface NackResult {
  readonly found: boolean;
  readonly status: "requeued" | "dlq" | "lost" | "not_found";
  readonly messageId: string;
  readonly partition?: number;
  readonly offset?: number;
  readonly attempts?: number;
  readonly potentialDuplicate?: boolean;
}

export interface TopicPartitionSnapshot {
  readonly partitionId: number;
  readonly logLength: number;
  readonly producedOffset: number;
  readonly committedOffset: number;
  readonly lag: number;
  readonly inFlightCount: number;
  readonly pendingRedelivery: boolean;
  readonly ownerConsumerId: string | null;
  readonly recentLogOffsets: ReadonlyArray<{
    readonly offset: number;
    readonly id: string;
    readonly key: string;
    readonly status: TopicMessageRecord["status"];
    readonly attempts: number;
  }>;
}

export interface TopicBrokerSnapshot {
  readonly topic: string;
  readonly partitionCount: number;
  readonly deliverySemantics: DeliverySemanticsMode;
  readonly maxPartitionQueueDepth: number;
  readonly maxDeliveryAttempts: number;
  readonly partitions: ReadonlyArray<TopicPartitionSnapshot>;
  readonly assignments: Readonly<Record<string, ReadonlyArray<number>>>;
  readonly totalLag: number;
  readonly committedOffsets: Readonly<Record<number, number>>;
  readonly producedOffsets: Readonly<Record<number, number>>;
  readonly inFlightMessages: ReadonlyArray<InFlightMessageRecord>;
  readonly dlqMessages: ReadonlyArray<DeadLetterMessage>;
  readonly duplicateDeliveries: number;
  readonly lostMessages: number;
  readonly overflowDrops: number;
  readonly ackCount: number;
  readonly nackCount: number;
  readonly deduplicatedPublishes: number;
  readonly assumptionsNote: string;
}

interface PartitionState {
  readonly partitionId: number;
  readonly log: TopicMessageRecord[];
  committedOffset: number;
  nextDeliveryOffset: number;
  headOfLineInFlightMessageId: string | null;
}

/**
 * Deterministic educational model of a partitioned append-only log broker
 * with consumer-group partition ownership, offset commits, delivery semantics,
 * bounded per-partition queue depth, and Dead Letter Queue (DLQ) routing.
 */
export class PartitionedTopicBroker {
  public readonly topic: string;
  private partitionCount: number;
  public readonly maxPartitionQueueDepth: number;
  public readonly maxDeliveryAttempts: number;
  public readonly deliverySemantics: DeliverySemanticsMode;

  private partitions: PartitionState[] = [];
  private assignments = new Map<string, number[]>();
  private partitionOwners = new Map<number, string>();
  private consumerPollCursor = new Map<string, number>();

  private inFlightByMessageId = new Map<string, InFlightMessageRecord>();
  private messageIndex = new Map<string, TopicMessageRecord>();
  private dlq: DeadLetterMessage[] = [];

  private roundRobinPartitionCursor = 0;
  private messageSequence = 0;

  private producerLastSeq = new Map<string, number>();
  private scopedCommittedMessageIds = new Set<string>();

  private duplicateDeliveries = 0;
  private lostMessages = 0;
  private overflowDrops = 0;
  private ackCount = 0;
  private nackCount = 0;
  private deduplicatedPublishes = 0;

  constructor(options: PartitionedTopicBrokerOptions) {
    this.topic = options.topic.trim().length > 0 ? options.topic : "default-topic";
    this.partitionCount = Math.max(1, Math.floor(options.partitionCount));
    this.maxPartitionQueueDepth = Math.max(1, Math.floor(options.maxPartitionQueueDepth ?? 1000));
    this.maxDeliveryAttempts = Math.max(1, Math.floor(options.maxDeliveryAttempts ?? 3));
    this.deliverySemantics = options.deliverySemantics ?? "at_least_once";

    for (let i = 0; i < this.partitionCount; i += 1) {
      this.partitions.push(this.createEmptyPartition(i));
    }
  }

  private createEmptyPartition(partitionId: number): PartitionState {
    return {
      partitionId,
      log: [],
      committedOffset: 0,
      nextDeliveryOffset: 0,
      headOfLineInFlightMessageId: null,
    };
  }

  /**
   * Publishes a message deterministically to a single partition.
   * Non-empty keys route via FNV-1a hash % partitionCount; empty keys use round-robin.
   * Preserves strict per-partition FIFO ordering.
   */
  public publish(
    key: string,
    payload: string,
    nowMs: SimTimeMs,
    producerOptions?: PublishProducerOptions,
  ): PublishResult {
    const targetPartitionId =
      key.length > 0
        ? fnv1a32(key) % this.partitionCount
        : this.nextRoundRobinPartition();

    if (
      this.deliverySemantics === "effectively_once_scoped" &&
      producerOptions?.producerSeq !== undefined
    ) {
      const producerKey = producerOptions.producerId ?? (key.length > 0 ? key : "__default_producer__");
      const lastSeq = this.producerLastSeq.get(producerKey);
      if (lastSeq !== undefined && producerOptions.producerSeq <= lastSeq) {
        this.deduplicatedPublishes += 1;
        return {
          accepted: true,
          deduplicated: true,
          reason: "duplicate_producer_seq",
          messageId: null,
          partition: targetPartitionId,
          offset: null,
        };
      }
      this.producerLastSeq.set(producerKey, producerOptions.producerSeq);
    }

    const partition = this.partitions[targetPartitionId];
    if (partition === undefined) {
      // Defensive fallback; invariant guarantees targetPartitionId is in range.
      this.overflowDrops += 1;
      return {
        accepted: false,
        deduplicated: false,
        reason: "queue_overflow",
        messageId: null,
        partition: targetPartitionId,
        offset: null,
      };
    }

    const pendingBufferDepth = Math.max(0, partition.log.length - partition.committedOffset);
    if (pendingBufferDepth >= this.maxPartitionQueueDepth) {
      this.overflowDrops += 1;
      return {
        accepted: false,
        deduplicated: false,
        reason: "queue_overflow",
        messageId: null,
        partition: targetPartitionId,
        offset: null,
      };
    }

    const offset = partition.log.length;
    this.messageSequence += 1;
    const messageId = `${this.topic}-p${targetPartitionId}-o${offset}-s${this.messageSequence}`;

    const record: TopicMessageRecord = {
      id: messageId,
      partition: targetPartitionId,
      offset,
      key,
      payload,
      createdAtMs: nowMs,
      producerId: producerOptions?.producerId,
      producerSeq: producerOptions?.producerSeq,
      attempts: 0,
      pendingRedelivery: false,
      potentialDuplicate: false,
      status: "queued",
    };

    partition.log.push(record);
    this.messageIndex.set(messageId, record);

    return {
      accepted: true,
      deduplicated: false,
      messageId,
      partition: targetPartitionId,
      offset,
    };
  }

  private nextRoundRobinPartition(): number {
    const partitionId = this.roundRobinPartitionCursor % this.partitionCount;
    this.roundRobinPartitionCursor = (this.roundRobinPartitionCursor + 1) % this.partitionCount;
    return partitionId;
  }

  /**
   * Deterministically assigns partitions 0..partitionCount-1 across active consumers.
   * When consumerIds.length > partitionCount, excess consumers remain idle with [].
   */
  public rebalanceConsumerGroup(consumerIds: ReadonlyArray<string>): Record<string, number[]> {
    const uniqueConsumers: string[] = [];
    const seen = new Set<string>();
    for (const id of consumerIds) {
      if (id.length > 0 && !seen.has(id)) {
        seen.add(id);
        uniqueConsumers.push(id);
      }
    }
    uniqueConsumers.sort();

    // Return any in-flight messages from revoked partitions back to queued head-of-line
    // so the newly assigned owner can safely resume processing.
    for (const partition of this.partitions) {
      if (partition.headOfLineInFlightMessageId !== null) {
        const msgId = partition.headOfLineInFlightMessageId;
        const record = this.messageIndex.get(msgId);
        this.inFlightByMessageId.delete(msgId);
        partition.headOfLineInFlightMessageId = null;
        if (record !== undefined && record.status === "in_flight") {
          record.status = "queued";
          record.pendingRedelivery = true;
        }
      }
    }

    this.assignments.clear();
    this.partitionOwners.clear();

    const result: Record<string, number[]> = {};
    if (uniqueConsumers.length === 0) {
      return result;
    }

    for (const consumerId of uniqueConsumers) {
      result[consumerId] = [];
      this.assignments.set(consumerId, []);
    }

    const totalConsumers = uniqueConsumers.length;
    const baseCount = Math.floor(this.partitionCount / totalConsumers);
    const remainder = this.partitionCount % totalConsumers;

    let partitionCursor = 0;
    for (let consumerIdx = 0; consumerIdx < totalConsumers; consumerIdx += 1) {
      const consumerId = uniqueConsumers[consumerIdx];
      if (consumerId === undefined) {
        continue;
      }
      const share = baseCount + (consumerIdx < remainder ? 1 : 0);
      const owned: number[] = [];
      for (let j = 0; j < share && partitionCursor < this.partitionCount; j += 1) {
        owned.push(partitionCursor);
        this.partitionOwners.set(partitionCursor, consumerId);
        partitionCursor += 1;
      }
      this.assignments.set(consumerId, owned);
      result[consumerId] = [...owned];
    }

    return result;
  }

  /**
   * Changes partition count dynamically and immediately rebalances consumer ownership.
   */
  public setPartitionCount(
    count: number,
    consumerIds: ReadonlyArray<string>,
  ): Record<string, number[]> {
    const nextCount = Math.max(1, Math.floor(count));
    if (nextCount > this.partitionCount) {
      for (let i = this.partitionCount; i < nextCount; i += 1) {
        this.partitions.push(this.createEmptyPartition(i));
      }
    } else if (nextCount < this.partitionCount) {
      for (let i = nextCount; i < this.partitionCount; i += 1) {
        const removed = this.partitions[i];
        if (removed !== undefined) {
          for (const msg of removed.log) {
            this.inFlightByMessageId.delete(msg.id);
            this.messageIndex.delete(msg.id);
          }
        }
      }
      this.partitions = this.partitions.slice(0, nextCount);
    }

    this.partitionCount = nextCount;
    this.roundRobinPartitionCursor = this.roundRobinPartitionCursor % this.partitionCount;
    return this.rebalanceConsumerGroup(consumerIds);
  }

  /**
   * Polls the next unread or pending-redelivery message from partitions owned by consumerId.
   */
  public pollNext(consumerId: string, nowMs: SimTimeMs): PolledMessage | null {
    const owned = this.assignments.get(consumerId);
    if (owned === undefined || owned.length === 0) {
      return null;
    }

    const startCursor = this.consumerPollCursor.get(consumerId) ?? 0;

    for (let step = 0; step < owned.length; step += 1) {
      const idx = (startCursor + step) % owned.length;
      const partitionId = owned[idx];
      if (partitionId === undefined) {
        continue;
      }
      const partition = this.partitions[partitionId];
      if (partition === undefined) {
        continue;
      }

      // Preserve strict per-partition FIFO ordering by waiting for head-of-line
      // resolution before delivering subsequent messages in the same partition.
      if (
        this.deliverySemantics !== "at_most_once" &&
        partition.headOfLineInFlightMessageId !== null
      ) {
        continue;
      }

      // Advance past any already-committed records in effectively_once_scoped mode.
      while (partition.nextDeliveryOffset < partition.log.length) {
        const candidate = partition.log[partition.nextDeliveryOffset];
        if (
          candidate !== undefined &&
          this.deliverySemantics === "effectively_once_scoped" &&
          this.scopedCommittedMessageIds.has(candidate.id)
        ) {
          partition.nextDeliveryOffset += 1;
          partition.committedOffset = Math.max(partition.committedOffset, partition.nextDeliveryOffset);
          continue;
        }
        break;
      }

      const record = partition.log[partition.nextDeliveryOffset];
      if (record === undefined) {
        continue;
      }

      const isRedelivery = record.pendingRedelivery;
      const deliveryAttemptNumber = record.attempts + 1;

      if (this.deliverySemantics === "at_least_once" && isRedelivery) {
        this.duplicateDeliveries += 1;
      }

      record.pendingRedelivery = false;
      record.status = "in_flight";

      if (this.deliverySemantics === "at_most_once") {
        // Commit offset BEFORE consumer processing: crash loses message, 0 duplicates.
        partition.nextDeliveryOffset += 1;
        partition.committedOffset = Math.max(partition.committedOffset, partition.nextDeliveryOffset);
      } else {
        partition.headOfLineInFlightMessageId = record.id;
      }

      const inFlight: InFlightMessageRecord = {
        messageId: record.id,
        partition: partitionId,
        offset: record.offset,
        consumerId,
        attempts: deliveryAttemptNumber,
        deliveredAtMs: nowMs,
        deliverySemantics: this.deliverySemantics,
      };
      this.inFlightByMessageId.set(record.id, inFlight);

      this.consumerPollCursor.set(consumerId, (idx + 1) % owned.length);

      return {
        messageId: record.id,
        topic: this.topic,
        partition: partitionId,
        offset: record.offset,
        key: record.key,
        payload: record.payload,
        consumerId,
        attempts: deliveryAttemptNumber,
        isRedelivery,
        potentialDuplicate: record.potentialDuplicate,
        deliveredAtMs: nowMs,
        deliverySemantics: this.deliverySemantics,
      };
    }

    return null;
  }

  /**
   * Explicitly acknowledges a delivered message, committing its partition offset
   * under at_least_once and effectively_once_scoped semantics.
   */
  public ack(messageId: string): AckResult {
    const inFlight = this.inFlightByMessageId.get(messageId);
    const record = this.messageIndex.get(messageId);

    if (
      this.deliverySemantics === "effectively_once_scoped" &&
      this.scopedCommittedMessageIds.has(messageId)
    ) {
      return {
        acked: true,
        messageId,
        partition: record?.partition,
        offset: record?.offset,
        alreadyCommitted: true,
      };
    }

    if (inFlight === undefined || record === undefined) {
      return { acked: false, messageId };
    }

    this.inFlightByMessageId.delete(messageId);
    this.ackCount += 1;

    const partition = this.partitions[record.partition];
    if (partition !== undefined && partition.headOfLineInFlightMessageId === messageId) {
      partition.headOfLineInFlightMessageId = null;
    }

    record.status = "committed";

    if (this.deliverySemantics !== "at_most_once" && partition !== undefined) {
      if (this.deliverySemantics === "effectively_once_scoped") {
        this.scopedCommittedMessageIds.add(messageId);
      }
      if (partition.nextDeliveryOffset === record.offset) {
        partition.nextDeliveryOffset = record.offset + 1;
      }
      partition.committedOffset = Math.max(partition.committedOffset, record.offset + 1);
    }

    return {
      acked: true,
      messageId,
      partition: record.partition,
      offset: record.offset,
    };
  }

  /**
   * Handles consumer failure or processing timeout for an in-flight message.
   * - at_most_once: offset was already committed; marks message lost with 0 duplicates.
   * - at_least_once / effectively_once_scoped: increments attempts; moves to DLQ once
   *   attempts >= maxDeliveryAttempts, otherwise re-queues for redelivery.
   */
  public nackOrTimeout(messageId: string, nowMs: SimTimeMs): NackResult {
    const inFlight = this.inFlightByMessageId.get(messageId);
    const record = this.messageIndex.get(messageId);
    if (inFlight === undefined || record === undefined) {
      return { found: false, status: "not_found", messageId };
    }

    this.inFlightByMessageId.delete(messageId);
    this.nackCount += 1;

    const partition = this.partitions[record.partition];
    if (partition !== undefined && partition.headOfLineInFlightMessageId === messageId) {
      partition.headOfLineInFlightMessageId = null;
    }

    record.attempts += 1;

    if (this.deliverySemantics === "at_most_once") {
      record.status = "lost";
      this.lostMessages += 1;
      return {
        found: true,
        status: "lost",
        messageId,
        partition: record.partition,
        offset: record.offset,
        attempts: record.attempts,
        potentialDuplicate: false,
      };
    }

    if (record.attempts >= this.maxDeliveryAttempts) {
      record.status = "dlq";
      this.dlq.push({
        id: record.id,
        topic: this.topic,
        partition: record.partition,
        offset: record.offset,
        key: record.key,
        payload: record.payload,
        attempts: record.attempts,
        createdAtMs: record.createdAtMs,
        failedAtMs: nowMs,
        reason: `Exceeded maxDeliveryAttempts (${this.maxDeliveryAttempts})`,
      });

      // Advance past poison-pill message so subsequent FIFO records in the partition are not blocked.
      if (partition !== undefined) {
        if (partition.nextDeliveryOffset === record.offset) {
          partition.nextDeliveryOffset = record.offset + 1;
        }
        partition.committedOffset = Math.max(partition.committedOffset, record.offset + 1);
      }

      return {
        found: true,
        status: "dlq",
        messageId,
        partition: record.partition,
        offset: record.offset,
        attempts: record.attempts,
        potentialDuplicate: record.potentialDuplicate,
      };
    }

    record.status = "queued";
    record.pendingRedelivery = true;
    if (this.deliverySemantics === "at_least_once") {
      record.potentialDuplicate = true;
    }

    return {
      found: true,
      status: "requeued",
      messageId,
      partition: record.partition,
      offset: record.offset,
      attempts: record.attempts,
      potentialDuplicate: record.potentialDuplicate,
    };
  }

  /**
   * Returns an immutable snapshot of partitions, assignments, lag, offsets, DLQ, and counters.
   */
  public getSnapshot(): TopicBrokerSnapshot {
    const committedOffsets: Record<number, number> = {};
    const producedOffsets: Record<number, number> = {};
    let totalLag = 0;

    const partitionSnapshots: TopicPartitionSnapshot[] = this.partitions.map((p) => {
      const producedOffset = p.log.length;
      const lag = Math.max(0, producedOffset - p.committedOffset);
      committedOffsets[p.partitionId] = p.committedOffset;
      producedOffsets[p.partitionId] = producedOffset;
      totalLag += lag;

      let inFlightCount = 0;
      for (const item of this.inFlightByMessageId.values()) {
        if (item.partition === p.partitionId) {
          inFlightCount += 1;
        }
      }

      const headRecord = p.log[p.nextDeliveryOffset];
      const recentStart = Math.max(0, p.log.length - 10);
      const recentLogOffsets = p.log.slice(recentStart).map((entry) => ({
        offset: entry.offset,
        id: entry.id,
        key: entry.key,
        status: entry.status,
        attempts: entry.attempts,
      }));

      return {
        partitionId: p.partitionId,
        logLength: p.log.length,
        producedOffset,
        committedOffset: p.committedOffset,
        lag,
        inFlightCount,
        pendingRedelivery: headRecord?.pendingRedelivery ?? false,
        ownerConsumerId: this.partitionOwners.get(p.partitionId) ?? null,
        recentLogOffsets,
      };
    });

    const assignmentsSnapshot: Record<string, ReadonlyArray<number>> = {};
    for (const [consumerId, owned] of this.assignments.entries()) {
      assignmentsSnapshot[consumerId] = [...owned];
    }

    return {
      topic: this.topic,
      partitionCount: this.partitionCount,
      deliverySemantics: this.deliverySemantics,
      maxPartitionQueueDepth: this.maxPartitionQueueDepth,
      maxDeliveryAttempts: this.maxDeliveryAttempts,
      partitions: partitionSnapshots,
      assignments: assignmentsSnapshot,
      totalLag,
      committedOffsets,
      producedOffsets,
      inFlightMessages: [...this.inFlightByMessageId.values()],
      dlqMessages: [...this.dlq],
      duplicateDeliveries: this.duplicateDeliveries,
      lostMessages: this.lostMessages,
      overflowDrops: this.overflowDrops,
      ackCount: this.ackCount,
      nackCount: this.nackCount,
      deduplicatedPublishes: this.deduplicatedPublishes,
      assumptionsNote: MESSAGING_MODEL_ASSUMPTIONS_NOTE,
    };
  }
}

export type ExchangeType = "direct" | "fanout" | "topic" | "headers";

export interface ExchangeBinding {
  readonly queueId: string;
  readonly bindingKey?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly matchAllHeaders?: boolean;
}

export interface ExchangeRoutingResult {
  readonly matchedQueues: string[];
  readonly unroutable: boolean;
  readonly ruleSummary: string;
}

/**
 * AMQP-style dot-delimited topic matcher.
 * - `*` matches exactly 1 word.
 * - `#` matches 0 or more words.
 */
export function matchAmqpTopicPattern(bindingKey: string, routingKey: string): boolean {
  const patternTokens = bindingKey.length === 0 ? [] : bindingKey.split(".");
  const keyTokens = routingKey.length === 0 ? [] : routingKey.split(".");

  const pLen = patternTokens.length;
  const kLen = keyTokens.length;

  // dp[pi][ki] represents whether patternTokens[pi..] matches keyTokens[ki..]
  const dp: boolean[][] = Array.from({ length: pLen + 1 }, () =>
    Array.from({ length: kLen + 1 }, () => false),
  );

  const lastRow = dp[pLen];
  if (lastRow !== undefined) {
    lastRow[kLen] = true;
  }

  for (let pi = pLen - 1; pi >= 0; pi -= 1) {
    const pToken = patternTokens[pi];
    const currentRow = dp[pi];
    const nextRow = dp[pi + 1];
    if (currentRow === undefined || nextRow === undefined) {
      continue;
    }

    if (pToken === "#") {
      currentRow[kLen] = nextRow[kLen] ?? false;
    }

    for (let ki = kLen - 1; ki >= 0; ki -= 1) {
      if (pToken === "#") {
        currentRow[ki] = (nextRow[ki] ?? false) || (currentRow[ki + 1] ?? false);
      } else if (pToken === "*" || pToken === keyTokens[ki]) {
        currentRow[ki] = nextRow[ki + 1] ?? false;
      } else {
        currentRow[ki] = false;
      }
    }
  }

  return dp[0]?.[0] ?? false;
}

function routeExchangeMessageInternal(
  exchangeType: ExchangeType,
  routingKey: string,
  bindings: ReadonlyArray<ExchangeBinding>,
  headers?: Readonly<Record<string, string>>,
): ExchangeRoutingResult {
  const matchedSet = new Set<string>();
  const matchedQueues: string[] = [];
  const messageHeaders = headers ?? {};

  for (const binding of bindings) {
    let matches = false;

    switch (exchangeType) {
      case "fanout": {
        matches = true;
        break;
      }
      case "direct": {
        matches = (binding.bindingKey ?? "") === routingKey;
        break;
      }
      case "topic": {
        matches = matchAmqpTopicPattern(binding.bindingKey ?? "", routingKey);
        break;
      }
      case "headers": {
        const bindingHeaders = binding.headers;
        if (bindingHeaders !== undefined) {
          const entries = Object.entries(bindingHeaders);
          if (entries.length > 0) {
            const matchAll = binding.matchAllHeaders ?? true;
            matches = matchAll
              ? entries.every(([k, v]) => messageHeaders[k] === v)
              : entries.some(([k, v]) => messageHeaders[k] === v);
          }
        }
        break;
      }
    }

    if (matches && !matchedSet.has(binding.queueId)) {
      matchedSet.add(binding.queueId);
      matchedQueues.push(binding.queueId);
    }
  }

  const unroutable = matchedQueues.length === 0;
  let ruleSummary: string;

  if (unroutable) {
    ruleSummary = `Exchange (${exchangeType}) found no matching bindings for routingKey="${routingKey}"; message is unroutable.`;
  } else if (exchangeType === "fanout") {
    ruleSummary = `Fanout exchange broadcast message to all ${matchedQueues.length} bound queue(s): ${matchedQueues.join(", ")}.`;
  } else if (exchangeType === "direct") {
    ruleSummary = `Direct exchange matched exact bindingKey="${routingKey}" to ${matchedQueues.length} queue(s): ${matchedQueues.join(", ")}.`;
  } else if (exchangeType === "topic") {
    ruleSummary = `Topic exchange matched routingKey="${routingKey}" (* = 1 word, # = 0+ words) to ${matchedQueues.length} queue(s): ${matchedQueues.join(", ")}.`;
  } else {
    ruleSummary = `Headers exchange matched message attributes to ${matchedQueues.length} queue(s): ${matchedQueues.join(", ")}.`;
  }

  return {
    matchedQueues,
    unroutable,
    ruleSummary,
  };
}

/**
 * Educational AMQP-style exchange router supporting Direct, Fanout, Topic (`*` and `#`),
 * and Headers (`x-match: all | any`) routing rules.
 */
export class RabbitMqExchangeRouter {
  public static routeMessage(
    exchangeType: ExchangeType,
    routingKey: string,
    bindings: ReadonlyArray<ExchangeBinding>,
    headers?: Readonly<Record<string, string>>,
  ): ExchangeRoutingResult {
    return routeExchangeMessageInternal(exchangeType, routingKey, bindings, headers);
  }

  public routeMessage(
    exchangeType: ExchangeType,
    routingKey: string,
    bindings: ReadonlyArray<ExchangeBinding>,
    headers?: Readonly<Record<string, string>>,
  ): ExchangeRoutingResult {
    return routeExchangeMessageInternal(exchangeType, routingKey, bindings, headers);
  }
}

export interface PubSubFanoutComparison {
  readonly subscriberGroups: number;
  readonly consumersPerGroup: number;
  readonly totalConsumers: number;
  readonly messageCount: number;
  readonly pointToPointTotalDeliveries: number;
  readonly pointToPointDeliveriesPerConsumer: number;
  readonly pubSubTotalDeliveries: number;
  readonly pubSubDeliveriesPerGroup: number;
  readonly pubSubDeliveriesPerConsumer: number;
  readonly fanoutAmplificationFactor: number;
  readonly summary: string;
  readonly assumptionsNote: string;
}

/**
 * Deterministic comparison between Point-to-Point (single shared competing-consumer queue)
 * and Pub/Sub Fan-out (independent subscriber groups each with competing consumers).
 */
export function evaluatePubSubFanout(
  subscriberGroups: number,
  consumersPerGroup: number,
  messageCount: number,
): PubSubFanoutComparison {
  const groups = Math.max(1, Math.floor(subscriberGroups));
  const perGroup = Math.max(1, Math.floor(consumersPerGroup));
  const messages = Math.max(0, Math.floor(messageCount));

  const totalConsumers = groups * perGroup;
  const pointToPointTotalDeliveries = messages;
  const pointToPointDeliveriesPerConsumer = Number((messages / totalConsumers).toFixed(2));

  const pubSubTotalDeliveries = messages * groups;
  const pubSubDeliveriesPerGroup = messages;
  const pubSubDeliveriesPerConsumer = Number((messages / perGroup).toFixed(2));

  return {
    subscriberGroups: groups,
    consumersPerGroup: perGroup,
    totalConsumers,
    messageCount: messages,
    pointToPointTotalDeliveries,
    pointToPointDeliveriesPerConsumer,
    pubSubTotalDeliveries,
    pubSubDeliveriesPerGroup,
    pubSubDeliveriesPerConsumer,
    fanoutAmplificationFactor: groups,
    summary:
      `Point-to-Point delivers each of ${messages} message(s) once total (${pointToPointTotalDeliveries} deliveries across ${totalConsumers} competing consumers). ` +
      `Pub/Sub fans out each message to all ${groups} independent subscriber group(s) (${pubSubTotalDeliveries} total deliveries, ${pubSubDeliveriesPerGroup} per group across ${perGroup} competing consumer(s)).`,
    assumptionsNote:
      "Educational capacity comparison assuming uniform load distribution across competing consumers and zero filtering per group.",
  };
}
