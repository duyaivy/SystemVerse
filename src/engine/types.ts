/**
 * Core domain contracts for SystemVerse's pure TypeScript discrete-event
 * simulation (DES) engine.
 *
 * Strictly framework-independent: zero React, Next.js, Three.js, or DOM types.
 */

export type SimTimeMs = number;
export type NodeId = string;
export type EdgeId = string;
export type RequestId = string;
export type FaultId = string;

export type NodeKind =
  | "client"
  | "load_balancer"
  | "app_server"
  | "database"
  | "cache"
  | "api_gateway"
  | "message_queue"
  | "worker"
  | "external_service";

export type NodeHealthStatus = "healthy" | "degraded" | "failed";

export type SimulationStatus = "idle" | "running" | "paused" | "completed";

export type TerminalOutcome = "succeeded" | "failed" | "rejected" | "timed_out";

export type FailureReason =
  | "node_crashed"
  | "queue_overflow"
  | "backpressure"
  | "rate_limited"
  | "circuit_open"
  | "load_shed"
  | "dlq_routed"
  | "request_timeout"
  | "request_cancelled"
  | "no_healthy_upstream"
  | "packet_dropped"
  | "link_disabled"
  | "external_service_error"
  | "topology_dead_end"
  | "routing_loop_detected";

export type LatencyDistribution =
  | { readonly kind: "constant"; readonly valueMs: number }
  | { readonly kind: "uniform"; readonly minMs: number; readonly maxMs: number }
  | {
      readonly kind: "normal";
      readonly meanMs: number;
      readonly stdDevMs: number;
      readonly minMs?: number;
      readonly maxMs?: number;
    }
  | {
      readonly kind: "lognormal";
      readonly medianMs: number;
      readonly sigma: number;
      readonly maxMs?: number;
    }
  | {
      readonly kind: "exponential";
      readonly meanMs: number;
      readonly maxMs?: number;
    };

export type ArrivalPattern =
  | { readonly kind: "constant"; readonly rps: number }
  | { readonly kind: "poisson"; readonly rps: number }
  | {
      readonly kind: "burst";
      readonly baseRps: number;
      readonly burstRps: number;
      readonly burstEveryMs: number;
      readonly burstDurationMs: number;
    }
  | {
      readonly kind: "step";
      readonly phases: ReadonlyArray<{ readonly atMs: number; readonly rps: number }>;
    };

export type LoadBalancingStrategy =
  | "round_robin"
  | "weighted_round_robin"
  | "random"
  | "least_connections"
  | "consistent_hash";

export type QueuePolicy = "fifo";

export type RateLimitConfig =
  | {
      readonly strategy: "fixed_window";
      readonly limit: number;
      readonly windowMs: number;
    }
  | {
      readonly strategy: "sliding_window";
      readonly limit: number;
      readonly windowMs: number;
    }
  | {
      readonly strategy: "token_bucket";
      readonly capacity: number;
      readonly refillRatePerSec: number;
      readonly initialTokens?: number;
    }
  | {
      readonly strategy: "leaky_bucket";
      readonly capacity: number;
      readonly drainRatePerSec: number;
    };

export type CircuitBreakerState = "closed" | "open" | "half_open";

export interface CircuitBreakerConfig {
  readonly enabled: boolean;
  readonly failureThreshold: number;
  readonly openDurationMs: number;
  readonly halfOpenSuccessThreshold: number;
}

export type RetryBackoffStrategy = "fixed" | "exponential" | "exponential_jitter";
export type RetryJitterMode = "none" | "equal" | "full";

export interface RetryPolicyConfig {
  readonly enabled: boolean;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly backoffStrategy: RetryBackoffStrategy;
  readonly jitterMode?: RetryJitterMode;
}

export interface LoadSheddingConfig {
  readonly enabled: boolean;
  readonly maxQueueRatio: number;
}

export interface HealthCheckConfig {
  readonly enabled: boolean;
  readonly intervalMs: number;
  readonly timeoutMs?: number;
  readonly unhealthyThreshold: number;
  readonly healthyThreshold: number;
}

export interface BaseNodeDefinition {
  readonly id: NodeId;
  readonly kind: NodeKind;
  readonly label: string;
  readonly initialStatus?: NodeHealthStatus;
  readonly weight?: number;
  readonly maxConcurrency?: number;
  readonly maxQueueDepth?: number;
  readonly queuePolicy?: QueuePolicy;
  readonly processingLatency?: LatencyDistribution;
  readonly rateLimit?: RateLimitConfig;
  readonly timeoutMs?: number;
  readonly cancelOnTimeout?: boolean;
  readonly isTerminal?: boolean;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface ClientNodeDefinition extends BaseNodeDefinition {
  readonly kind: "client";
  readonly arrivalPattern: ArrivalPattern;
  readonly requestTimeoutMs?: number;
  readonly maxRequests?: number;
  readonly targetNodeId?: NodeId;
}

export interface LoadBalancerNodeDefinition extends BaseNodeDefinition {
  readonly kind: "load_balancer";
  readonly strategy: LoadBalancingStrategy;
  readonly healthCheck?: HealthCheckConfig;
}

export interface AppServerNodeDefinition extends BaseNodeDefinition {
  readonly kind: "app_server";
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  readonly processingLatency: LatencyDistribution;
  readonly strategy?: LoadBalancingStrategy;
  readonly circuitBreaker?: CircuitBreakerConfig;
  readonly retryPolicy?: RetryPolicyConfig;
  readonly idempotencyEnabled?: boolean;
  readonly loadShedding?: LoadSheddingConfig;
}

export interface DatabaseNodeDefinition extends BaseNodeDefinition {
  readonly kind: "database";
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  readonly processingLatency: LatencyDistribution;
  readonly writeRatio?: number;
  readonly writeLatency?: LatencyDistribution;
  readonly connectionPoolSize?: number;
  readonly replicaLagMs?: number;
  readonly replicaReplayRateMultiplier?: number;
}

export type CacheEvictionPolicy = "lru" | "lfu" | "fifo";
export type CacheWritePolicy = "cache_aside" | "read_through" | "write_through" | "write_back";

export interface CacheNodeDefinition extends BaseNodeDefinition {
  readonly kind: "cache";
  readonly hitRate: number;
  readonly hitLatency: LatencyDistribution;
  readonly missLatency: LatencyDistribution;
  readonly missTargetNodeId?: NodeId;
  readonly capacity?: number;
  readonly ttlMs?: number;
  readonly evictionPolicy?: CacheEvictionPolicy;
  readonly writePolicy?: CacheWritePolicy;
  readonly singleflightEnabled?: boolean;
  readonly penetrationFilterEnabled?: boolean;
  readonly keySpaceSize?: number;
  readonly hotKeyFraction?: number;
  readonly writeBackFlushIntervalMs?: number;
}

export interface ApiGatewayNodeDefinition extends BaseNodeDefinition {
  readonly kind: "api_gateway";
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  readonly processingLatency: LatencyDistribution;
  readonly strategy?: LoadBalancingStrategy;
  readonly healthCheck?: HealthCheckConfig;
  readonly circuitBreaker?: CircuitBreakerConfig;
  readonly retryPolicy?: RetryPolicyConfig;
  readonly idempotencyEnabled?: boolean;
  readonly loadShedding?: LoadSheddingConfig;
}

export type DeliverySemanticsMode = "at_most_once" | "at_least_once" | "effectively_once_scoped";

export interface MessageQueueNodeDefinition extends BaseNodeDefinition {
  readonly kind: "message_queue";
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  readonly processingLatency: LatencyDistribution;
  readonly strategy?: LoadBalancingStrategy;
  readonly partitionCount?: number;
  readonly consumerCount?: number;
  readonly deliverySemantics?: DeliverySemanticsMode;
  readonly maxDeliveryAttempts?: number;
  readonly dlqEnabled?: boolean;
}

export interface WorkerNodeDefinition extends BaseNodeDefinition {
  readonly kind: "worker";
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  readonly processingLatency: LatencyDistribution;
}

export interface ExternalServiceNodeDefinition extends BaseNodeDefinition {
  readonly kind: "external_service";
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  readonly processingLatency: LatencyDistribution;
  readonly failureProbability?: number;
}

export type NodeDefinition =
  | ClientNodeDefinition
  | LoadBalancerNodeDefinition
  | AppServerNodeDefinition
  | DatabaseNodeDefinition
  | CacheNodeDefinition
  | ApiGatewayNodeDefinition
  | MessageQueueNodeDefinition
  | WorkerNodeDefinition
  | ExternalServiceNodeDefinition;

export interface NetworkConnectionDefinition {
  readonly id: EdgeId;
  readonly sourceId: NodeId;
  readonly targetId: NodeId;
  readonly baseLatencyMs: number;
  readonly jitterMs?: number;
  readonly maxInFlight?: number;
  readonly packetLossRate?: number;
  readonly weight?: number;
  readonly enabled?: boolean;
}

export type FaultAction =
  | { readonly type: "NODE_CRASH"; readonly nodeId: NodeId }
  | { readonly type: "NODE_RECOVER"; readonly nodeId: NodeId }
  | { readonly type: "LINK_PARTITION"; readonly edgeId: EdgeId }
  | { readonly type: "LINK_RECOVER"; readonly edgeId: EdgeId }
  | {
      readonly type: "LATENCY_SPIKE";
      readonly targetType: "node" | "edge";
      readonly targetId: string;
      readonly multiplier: number;
      readonly additiveMs?: number;
    }
  | {
      readonly type: "CLEAR_LATENCY_SPIKE";
      readonly targetType: "node" | "edge";
      readonly targetId: string;
    }
  | {
      readonly type: "PACKET_LOSS";
      readonly edgeId: EdgeId;
      readonly dropRate: number;
    }
  | {
      readonly type: "TRAFFIC_MULTIPLIER";
      readonly nodeId: NodeId;
      readonly multiplier: number;
    }
  | {
      readonly type: "RANDOM_NODE_CRASH";
      readonly candidateNodeIds?: ReadonlyArray<NodeId>;
      readonly candidateKinds?: ReadonlyArray<NodeKind>;
      readonly count?: number;
    }
  | {
      readonly type: "NETWORK_PARTITION";
      readonly edgeIds: ReadonlyArray<EdgeId>;
    }
  | {
      readonly type: "NETWORK_PARTITION_HEAL";
      readonly edgeIds: ReadonlyArray<EdgeId>;
    }
  | {
      readonly type: "REPLICA_LAG_INJECT";
      readonly nodeId: NodeId;
      readonly extraLagMs: number;
    }
  | {
      readonly type: "REPLICA_LAG_CLEAR";
      readonly nodeId: NodeId;
    }
  | {
      readonly type: "CACHE_FLUSH";
      readonly nodeId: NodeId;
      readonly temporaryHitRate?: number;
    }
  | {
      readonly type: "CACHE_WARM";
      readonly nodeId: NodeId;
    }
  | {
      readonly type: "RETRY_STORM";
      readonly nodeId: NodeId;
      readonly maxRetries: number;
      readonly baseDelayMs: number;
      readonly maxDelayMs?: number;
      readonly backoffStrategy?: RetryBackoffStrategy;
      readonly jitterMode?: RetryJitterMode;
    }
  | {
      readonly type: "RETRY_POLICY_RESTORE";
      readonly nodeId: NodeId;
    }
  | {
      readonly type: "CASCADING_FAILURE";
      readonly nodeIds: ReadonlyArray<NodeId>;
      readonly stepDelayMs: number;
    }
  | {
      readonly type: "REGION_OUTAGE";
      readonly regionId: string;
      readonly nodeIds: ReadonlyArray<NodeId>;
      readonly edgeIds?: ReadonlyArray<EdgeId>;
    }
  | {
      readonly type: "REGION_RECOVER";
      readonly regionId: string;
      readonly nodeIds: ReadonlyArray<NodeId>;
      readonly edgeIds?: ReadonlyArray<EdgeId>;
    }
  | {
      readonly type: "PARTIAL_RECOVERY";
      readonly nodeId: NodeId;
      readonly capacityRatio: number;
      readonly latencyMultiplier?: number;
    };

export interface ScheduledFault {
  readonly id: FaultId;
  readonly triggerAtMs: SimTimeMs;
  readonly action: FaultAction;
}

export interface SimulationTopology {
  readonly nodes: ReadonlyArray<NodeDefinition>;
  readonly connections: ReadonlyArray<NetworkConnectionDefinition>;
}

export interface SimulationConfig {
  readonly seed: number | string;
  readonly topology: SimulationTopology;
  readonly faults?: ReadonlyArray<ScheduledFault>;
  readonly metricsWindowMs?: number;
  readonly maxLatencySamples?: number;
  readonly maxEventQueueSize?: number;
  readonly maxEventHistory?: number;
  readonly maxSnapshotPackets?: number;
  readonly maxRecentTraces?: number;
  readonly defaultRequestTimeoutMs?: number;
  readonly initialSpeed?: number;
}

export type SimEventKind =
  | "REQUEST_ARRIVAL_TICK"
  | "NETWORK_DELIVER"
  | "NODE_PROCESS_COMPLETE"
  | "REQUEST_TIMEOUT"
  | "HEALTH_CHECK_TICK"
  | "FAULT_TRIGGER";

export interface SimEventPayloadMap {
  REQUEST_ARRIVAL_TICK: { readonly clientNodeId: NodeId; readonly sequenceIndex: number };
  NETWORK_DELIVER: { readonly requestId: RequestId; readonly edgeId: EdgeId; readonly targetNodeId: NodeId };
  NODE_PROCESS_COMPLETE: { readonly requestId: RequestId; readonly nodeId: NodeId };
  REQUEST_TIMEOUT: { readonly requestId: RequestId };
  HEALTH_CHECK_TICK: { readonly lbNodeId: NodeId };
  FAULT_TRIGGER: { readonly faultId: FaultId; readonly action: FaultAction };
}

export type SimEvent<K extends SimEventKind = SimEventKind> = {
  [Kind in K]: {
    readonly seqId: number;
    readonly executeAtMs: SimTimeMs;
    readonly priority: number;
    readonly kind: Kind;
    readonly payload: SimEventPayloadMap[Kind];
  };
}[K];

export interface RequestTraceHop {
  readonly nodeId: NodeId;
  readonly enteredAtMs: SimTimeMs;
  readonly startedProcessingAtMs?: SimTimeMs;
  readonly exitedAtMs?: SimTimeMs;
}

export interface SimulatedRequest {
  readonly id: RequestId;
  readonly sourceClientId: NodeId;
  readonly createdAtMs: SimTimeMs;
  readonly deadlineMs: SimTimeMs;
  currentNodeId: NodeId;
  activeEdgeId?: EdgeId;
  queuedAtNodeId?: NodeId;
  processingAtNodeId?: NodeId;
  timeoutEventSeqId?: number;
  processingEventSeqId?: number;
  terminalStatus?: TerminalOutcome;
  failureReason?: FailureReason;
  completedAtMs?: SimTimeMs;
  hops: RequestTraceHop[];
}

export type DomainEventKind =
  | "REQUEST_CREATED"
  | "REQUEST_ROUTED"
  | "REQUEST_QUEUED"
  | "REQUEST_STARTED"
  | "REQUEST_SUCCEEDED"
  | "REQUEST_FAILED"
  | "REQUEST_REJECTED"
  | "REQUEST_TIMED_OUT"
  | "REQUEST_CANCELLED"
  | "CACHE_HIT"
  | "CACHE_MISS"
  | "CACHE_EVICTED"
  | "CACHE_EXPIRED"
  | "CACHE_FLUSHED"
  | "REPLICA_LAG_STALE_READ"
  | "DNS_QUERY"
  | "CONNECTION_STATE"
  | "NODE_FAILED"
  | "NODE_DEGRADED"
  | "NODE_RECOVERED"
  | "REGION_FAILED"
  | "REGION_RECOVERED"
  | "HEALTH_CHECK_UPDATED"
  | "BACKPRESSURE_TRIGGERED"
  | "RATE_LIMITED"
  | "CIRCUIT_BREAKER_STATE_CHANGED"
  | "RETRY_ATTEMPTED"
  | "RETRY_STORM_TRIGGERED"
  | "IDEMPOTENCY_REPLAYED"
  | "DUPLICATE_SIDE_EFFECT"
  | "MESSAGE_DLQ_ROUTED"
  | "LOAD_SHED"
  | "FAULT_APPLIED"
  | "SIM_RESET"
  | "SIM_STATUS_CHANGED";

export interface SimulationDomainEvent {
  readonly id: number;
  readonly timestampMs: SimTimeMs;
  readonly kind: DomainEventKind;
  readonly nodeId?: NodeId;
  readonly edgeId?: EdgeId;
  readonly requestId?: RequestId;
  readonly message: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface CacheNodeStatsSnapshot {
  readonly hits: number;
  readonly misses: number;
  readonly evictions: number;
  readonly expirations: number;
  readonly coalesced: number;
  readonly penetrationBlocked: number;
  readonly entriesCount: number;
  readonly capacity: number;
  readonly hitRatio: number;
  readonly dirtyEntries: number;
  readonly dataLossEvents: number;
}

export interface ReplicaStatsSnapshot {
  readonly replicaLagMs: number;
  readonly staleReads: number;
  readonly totalReads: number;
}

export interface CircuitBreakerStatsSnapshot {
  readonly state: CircuitBreakerState;
  readonly tripCount: number;
  readonly rejectedOpenCount: number;
  readonly halfOpenProbes: number;
}

export interface ResilienceStatsSnapshot {
  readonly retryAttempts: number;
  readonly idempotencyHits: number;
  readonly duplicateSideEffects: number;
  readonly loadShedCount: number;
  readonly dlqRoutedCount: number;
}

export interface NodeSnapshot {
  readonly id: NodeId;
  readonly kind: NodeKind;
  readonly label: string;
  readonly status: NodeHealthStatus;
  readonly activeRequests: number;
  readonly queueDepth: number;
  readonly maxConcurrency: number;
  readonly maxQueueDepth: number;
  /**
   * Modeled concurrency utilization in [0, 1] (`activeRequests / maxConcurrency`).
   * Explicitly an idealized simulation estimate rather than OS/hardware CPU telemetry.
   */
  readonly modeledUtilization: number;
  readonly isBackpressured: boolean;
  readonly processedCount: number;
  readonly rejectedCount: number;
  readonly failedCount: number;
  readonly healthyTargets?: ReadonlyArray<NodeId>;
  readonly cacheStats?: CacheNodeStatsSnapshot;
  readonly replicaStats?: ReplicaStatsSnapshot;
  readonly circuitBreakerStats?: CircuitBreakerStatsSnapshot;
  readonly resilienceStats?: ResilienceStatsSnapshot;
}

export interface EdgeSnapshot {
  readonly id: EdgeId;
  readonly sourceId: NodeId;
  readonly targetId: NodeId;
  readonly enabled: boolean;
  readonly inFlightCount: number;
  readonly maxInFlight: number | null;
  readonly packetLossRate: number;
  readonly effectiveLatencyMultiplier: number;
  readonly totalTransferred: number;
  readonly totalDropped: number;
}

export interface VisualPacketDescriptor {
  readonly requestId: RequestId;
  readonly edgeId: EdgeId;
  readonly progress: number;
}

export interface SimulationMetricsSummary {
  readonly simTimeMs: SimTimeMs;
  readonly rollingWindowMs: number;
  readonly incomingRps: number;
  readonly completedRps: number;
  readonly activeRequests: number;
  readonly queueDepth: number;
  readonly totalRequests: number;
  readonly successfulRequests: number;
  readonly failedRequests: number;
  readonly rejectedRequests: number;
  readonly timeoutCount: number;
  readonly errorRate: number;
  readonly windowErrorRate: number;
  readonly averageLatencyMs: number;
  readonly p50LatencyMs: number;
  readonly p95LatencyMs: number;
  readonly p99LatencyMs: number;
  readonly modeledNodeUtilization: Readonly<Record<NodeId, number>>;
  readonly utilizationAssumptionNote: string;
}

export interface RequestTraceHopSnapshot {
  readonly nodeId: NodeId;
  readonly enteredAtMs: SimTimeMs;
  readonly startedProcessingAtMs?: SimTimeMs;
  readonly exitedAtMs?: SimTimeMs;
  readonly queueWaitMs: number;
  readonly serviceMs: number;
}

export interface RequestTraceSnapshot {
  readonly id: RequestId;
  readonly sourceClientId: NodeId;
  readonly createdAtMs: SimTimeMs;
  readonly completedAtMs?: SimTimeMs;
  readonly totalLatencyMs: number;
  readonly outcome: TerminalOutcome | "in_flight";
  readonly failureReason?: FailureReason;
  readonly hops: ReadonlyArray<RequestTraceHopSnapshot>;
}

export interface SimulationSnapshot {
  readonly simTimeMs: SimTimeMs;
  readonly tickSeq: number;
  readonly seed: number | string;
  readonly status: SimulationStatus;
  readonly speed: number;
  readonly metrics: SimulationMetricsSummary;
  readonly nodes: Readonly<Record<NodeId, NodeSnapshot>>;
  readonly edges: Readonly<Record<EdgeId, EdgeSnapshot>>;
  readonly activePackets: ReadonlyArray<VisualPacketDescriptor>;
  readonly recentEvents: ReadonlyArray<SimulationDomainEvent>;
  readonly recentTraces?: ReadonlyArray<RequestTraceSnapshot>;
}

/**
 * Interfaces for decoupled algorithm modules (Phase 02).
 */
export interface LoadBalancerTarget {
  readonly nodeId: NodeId;
  readonly edgeId: EdgeId;
  readonly weight: number;
  readonly activeConnections: number;
  readonly queueDepth: number;
  readonly healthy: boolean;
}

export interface LoadBalancerAlgorithm {
  readonly strategy: LoadBalancingStrategy;
  selectTarget(
    targets: ReadonlyArray<LoadBalancerTarget>,
    prng: SeededRandomSource,
  ): LoadBalancerTarget | undefined;
  reset(): void;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterMs: number;
}

export interface RateLimiterAlgorithm {
  readonly strategy: RateLimitConfig["strategy"];
  allow(nowMs: SimTimeMs, cost?: number): RateLimitDecision;
  reset(nowMs?: SimTimeMs): void;
}

export interface BoundedQueue<T> {
  readonly capacity: number;
  readonly size: number;
  readonly isFull: boolean;
  readonly isEmpty: boolean;
  enqueue(item: T): boolean;
  dequeue(): T | undefined;
  peek(): T | undefined;
  removeWhere(predicate: (item: T) => boolean): T[];
  toArray(): ReadonlyArray<T>;
  clear(): void;
}

export interface SeededRandomSource {
  nextFloat(): number;
  nextInt(minInclusive: number, maxInclusive: number): number;
  nextRange(min: number, max: number): number;
  chance(probability: number): boolean;
  exponential(mean: number): number;
  normal(mean: number, stdDev: number): number;
  logNormal(median: number, sigma: number): number;
  reset(): void;
}

/**
 * Extensible node behavior registry interface so custom node kinds can be
 * registered without tightly coupling SimulationEngine's loop.
 */
export interface NodeExecutionContext {
  readonly nowMs: SimTimeMs;
  readonly prng: SeededRandomSource;
  readonly outgoingEdges: ReadonlyArray<NetworkConnectionDefinition>;
  sampleLatency(dist: LatencyDistribution): number;
  isNodeHealthy(nodeId: NodeId): boolean;
  getTargetWorkCount(nodeId: NodeId): number;
  emitDomainEvent(
    kind: DomainEventKind,
    message: string,
    details?: {
      readonly nodeId?: NodeId;
      readonly edgeId?: EdgeId;
      readonly requestId?: RequestId;
      readonly metadata?: Readonly<Record<string, string | number | boolean>>;
    },
  ): void;
  forwardAcrossEdge(requestId: RequestId, edgeId: EdgeId, delayMs?: number): void;
  finalizeRequest(
    requestId: RequestId,
    outcome: TerminalOutcome,
    reason?: FailureReason,
  ): void;
}

export interface NodeBehaviorHandler {
  readonly kind: NodeKind;
  onArrive(
    nodeId: NodeId,
    requestId: RequestId,
    ctx: NodeExecutionContext,
  ): {
    readonly handled: boolean;
    readonly mode: "queued" | "processing" | "forwarded" | "finalized" | "rejected";
    readonly serviceDurationMs?: number;
  };
  onComplete(
    nodeId: NodeId,
    requestId: RequestId,
    ctx: NodeExecutionContext,
  ): void;
}

export type UnsubscribeFn = () => void;
export type SimulationEventListener = (event: SimulationDomainEvent) => void;
