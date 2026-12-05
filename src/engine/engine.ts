import {
  FifoQueue,
  createLoadBalancerAlgorithm,
  createRateLimiter,
} from "./algorithms";
import { sampleNextArrivalDelayMs } from "./arrivals";
import { SimClock } from "./clock";
import { EventQueue } from "./eventQueue";
import { MetricsCollector } from "./metrics";
import { SeededPRNG } from "./prng";
import { DeterministicCacheStore } from "./models/cacheStore";
import {
  DeterministicCircuitBreaker,
  IdempotencyKeyStore,
  computeRetryDelayMs,
  shouldShedLoad,
} from "./models/resilienceModel";
import { NodeRegistry } from "./registry";
import { TopologyGraph } from "./topology";
import type {
  BoundedQueue,
  CacheNodeDefinition,
  ClientNodeDefinition,
  DatabaseNodeDefinition,
  DomainEventKind,
  EdgeId,
  EdgeSnapshot,
  ExternalServiceNodeDefinition,
  FailureReason,
  FaultAction,
  FaultId,
  HealthCheckConfig,
  LatencyDistribution,
  LoadBalancerAlgorithm,
  LoadBalancerTarget,
  MessageQueueNodeDefinition,
  NetworkConnectionDefinition,
  NodeBehaviorHandler,
  NodeDefinition,
  NodeExecutionContext,
  NodeHealthStatus,
  NodeId,
  NodeSnapshot,
  RateLimiterAlgorithm,
  RequestId,
  RequestTraceHopSnapshot,
  RequestTraceSnapshot,
  RetryPolicyConfig,
  ScheduledFault,
  SimEvent,
  SimulatedRequest,
  SimulationConfig,
  SimulationDomainEvent,
  SimulationEventListener,
  SimulationSnapshot,
  SimulationStatus,
  SimTimeMs,
  TerminalOutcome,
  UnsubscribeFn,
  VisualPacketDescriptor,
} from "./types";

interface HealthProbeTargetState {
  healthy: boolean;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
}

interface NodeRuntimeState {
  readonly definition: NodeDefinition;
  status: NodeHealthStatus;
  activeRequestIds: Set<RequestId>;
  queue: BoundedQueue<RequestId>;
  limiter?: RateLimiterAlgorithm;
  balancer?: LoadBalancerAlgorithm;
  healthStates?: Map<NodeId, HealthProbeTargetState>;
  latencyMultiplier: number;
  latencyAdditiveMs: number;
  trafficMultiplier: number;
  capacityMultiplier: number;
  extraReplicaLagMs: number;
  cacheHitRateOverride?: number;
  retryPolicyOverride?: RetryPolicyConfig;
  isBackpressured: boolean;
  processedCount: number;
  rejectedCount: number;
  failedCount: number;
  inTransitInboundCount: number;
  generatedRequestCount: number;
  cacheMissDecisions: Map<RequestId, boolean>;
  cacheMissKeys: Map<RequestId, string>;
  cacheStore?: DeterministicCacheStore;
  replicaStaleReads: number;
  replicaTotalReads: number;
  circuitBreaker?: DeterministicCircuitBreaker;
  idempotencyStore?: IdempotencyKeyStore;
  retryAttempts: number;
  loadShedCount: number;
  dlqRoutedCount: number;
}

interface EdgeRuntimeState {
  readonly definition: NetworkConnectionDefinition;
  enabled: boolean;
  packetLossRate: number;
  latencyMultiplier: number;
  latencyAdditiveMs: number;
  inFlightRequests: Map<RequestId, { readonly departedAtMs: SimTimeMs; readonly arriveAtMs: SimTimeMs }>;
  totalTransferred: number;
  totalDropped: number;
}

const DEFAULT_MAX_QUEUE_DEPTH = 1000;
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_EVENT_HISTORY = 500;
const DEFAULT_MAX_SNAPSHOT_PACKETS = 500;
const DEFAULT_MAX_RECENT_TRACES = 50;

function getEffectiveMaxConcurrency(def: NodeDefinition): number {
  if (def.maxConcurrency !== undefined) {
    return Math.max(0, def.maxConcurrency);
  }
  switch (def.kind) {
    case "client":
    case "load_balancer":
    case "cache":
      return Number.POSITIVE_INFINITY;
    default:
      return 1;
  }
}

function getRuntimeMaxConcurrency(rt: NodeRuntimeState): number {
  const base = getEffectiveMaxConcurrency(rt.definition);
  if (!Number.isFinite(base)) {
    return base;
  }
  if (rt.capacityMultiplier >= 1) {
    return base;
  }
  return Math.max(1, Math.floor(base * Math.max(0.1, rt.capacityMultiplier)));
}

function getEffectiveMaxQueueDepth(def: NodeDefinition): number {
  if (def.maxQueueDepth !== undefined) {
    return Math.max(0, def.maxQueueDepth);
  }
  switch (def.kind) {
    case "client":
    case "load_balancer":
      return 0;
    default:
      return DEFAULT_MAX_QUEUE_DEPTH;
  }
}

function getNodeHealthCheck(def: NodeDefinition): HealthCheckConfig | undefined {
  if (def.kind === "load_balancer" || def.kind === "api_gateway") {
    return def.healthCheck;
  }
  return undefined;
}

function getNodeStrategy(def: NodeDefinition) {
  if (def.kind === "load_balancer") return def.strategy;
  if (def.kind === "api_gateway") return def.strategy ?? "round_robin";
  if ((def.kind === "app_server" || def.kind === "message_queue") && def.strategy) {
    return def.strategy;
  }
  return undefined;
}

/**
 * Pure TypeScript, deterministic Discrete-Event Simulation (DES) Engine.
 * Decoupled from React, Next.js, Three.js, DOM, Date.now(), and Math.random().
 */
export class SimulationEngine {
  private readonly initialConfig: SimulationConfig;
  private readonly topology: TopologyGraph;
  private readonly clock = new SimClock();
  private readonly eventQueue: EventQueue;
  private readonly metrics: MetricsCollector;
  private readonly registry: NodeRegistry;

  private prng: SeededPRNG;
  private currentSeed: number | string;
  private status: SimulationStatus = "idle";
  private speed: number;
  private tickSeq = 0;
  private requestSeq = 1;
  private domainEventSeq = 1;
  private activeFaultCounter = 1;

  private readonly nodes = new Map<NodeId, NodeRuntimeState>();
  private readonly edges = new Map<EdgeId, EdgeRuntimeState>();
  private readonly inFlightRequests = new Map<RequestId, SimulatedRequest>();
  private readonly requestRetryState = new Map<
    RequestId,
    {
      callerNodeId: NodeId;
      edgeId: EdgeId;
      attempts: number;
      sideEffectCommitted: boolean;
      activeCircuitNodeId?: NodeId;
      mqNodeId?: NodeId;
    }
  >();
  private readonly eventHistory: SimulationDomainEvent[] = [];
  private readonly recentTraces: RequestTraceSnapshot[] = [];
  private readonly listeners = new Set<SimulationEventListener>();
  private readonly maxEventHistory: number;
  private readonly maxSnapshotPackets: number;
  private readonly maxRecentTraces: number;
  private readonly defaultRequestTimeoutMs: number;

  constructor(config: SimulationConfig, customRegistry?: NodeRegistry) {
    this.initialConfig = config;
    this.currentSeed = config.seed;
    this.prng = new SeededPRNG(config.seed);
    this.topology = new TopologyGraph(config.topology);
    this.eventQueue = new EventQueue(config.maxEventQueueSize ?? 200_000);
    this.metrics = new MetricsCollector(
      config.metricsWindowMs ?? 5000,
      config.maxLatencySamples ?? 10_000,
    );
    this.maxEventHistory = config.maxEventHistory ?? DEFAULT_MAX_EVENT_HISTORY;
    this.maxSnapshotPackets = config.maxSnapshotPackets ?? DEFAULT_MAX_SNAPSHOT_PACKETS;
    this.maxRecentTraces = config.maxRecentTraces ?? DEFAULT_MAX_RECENT_TRACES;
    this.defaultRequestTimeoutMs =
      config.defaultRequestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.speed =
      config.initialSpeed !== undefined &&
      Number.isFinite(config.initialSpeed) &&
      config.initialSpeed > 0
        ? config.initialSpeed
        : 1;

    this.registry = customRegistry ?? new NodeRegistry();
    this.registerDefaultHandlers();
    this.initializeRuntimeState();
  }

  public get simTimeMs(): SimTimeMs {
    return this.clock.nowMs;
  }

  public get simulationStatus(): SimulationStatus {
    return this.status;
  }

  public get playbackSpeed(): number {
    return this.speed;
  }

  public get seed(): number | string {
    return this.currentSeed;
  }

  public get activeRequestCount(): number {
    return this.inFlightRequests.size;
  }

  public registerNodeHandler(handler: NodeBehaviorHandler): void {
    this.registry.register(handler);
  }

  public subscribe(listener: SimulationEventListener): UnsubscribeFn {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public play(): void {
    if (this.status === "running") return;
    this.status = "running";
    this.emitDomainEvent("SIM_STATUS_CHANGED", "Simulation started.", {
      metadata: { status: this.status },
    });
  }

  public pause(): void {
    if (this.status === "paused") return;
    this.status = "paused";
    this.emitDomainEvent("SIM_STATUS_CHANGED", "Simulation paused.", {
      metadata: { status: this.status },
    });
  }

  public setSpeed(multiplier: number): void {
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      throw new Error(`Speed multiplier must be a finite positive number, got ${multiplier}.`);
    }
    this.speed = multiplier;
  }

  public reset(newSeed?: number | string): void {
    if (newSeed !== undefined) {
      this.currentSeed = newSeed;
    }
    this.prng = new SeededPRNG(this.currentSeed);
    this.clock.reset();
    this.eventQueue.clear();
    this.metrics.reset();
    this.nodes.clear();
    this.edges.clear();
    this.inFlightRequests.clear();
    this.requestRetryState.clear();
    this.eventHistory.length = 0;
    this.recentTraces.length = 0;
    this.tickSeq = 0;
    this.requestSeq = 1;
    this.domainEventSeq = 1;
    this.activeFaultCounter = 1;
    this.status = "idle";

    this.initializeRuntimeState();
    this.emitDomainEvent("SIM_RESET", `Simulation reset with seed ${String(this.currentSeed)}.`);
  }

  /**
   * Advances the simulation clock by `deltaMs` virtual milliseconds and processes
   * every event whose timestamp <= `startTime + deltaMs`.
   */
  public step(deltaMs: SimTimeMs): SimulationSnapshot {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new Error(`step(deltaMs) requires non-negative finite ms, got ${deltaMs}.`);
    }
    const targetTimeMs = this.clock.nowMs + deltaMs;
    return this.runUntil(targetTimeMs);
  }

  /**
   * Executes strictly the next scheduled event on the priority queue (if any).
   */
  public stepNextEvent(): boolean {
    const next = this.eventQueue.pop();
    if (!next) {
      return false;
    }
    if (next.executeAtMs > this.clock.nowMs) {
      this.clock.advanceTo(next.executeAtMs);
    }
    this.dispatchSimEvent(next);
    this.tickSeq += 1;
    return true;
  }

  /**
   * Advances virtual time deterministically to `targetMs`.
   */
  public runUntil(targetMs: SimTimeMs): SimulationSnapshot {
    if (!Number.isFinite(targetMs) || targetMs < this.clock.nowMs) {
      throw new Error(
        `runUntil(${targetMs}) cannot precede current clock ${this.clock.nowMs}ms.`,
      );
    }

    while (true) {
      const next = this.eventQueue.peek();
      if (!next || next.executeAtMs > targetMs) {
        break;
      }
      const popped = this.eventQueue.pop();
      if (!popped) break;
      if (popped.executeAtMs > this.clock.nowMs) {
        this.clock.advanceTo(popped.executeAtMs);
      }
      this.dispatchSimEvent(popped);
    }

    if (targetMs > this.clock.nowMs) {
      this.clock.advanceTo(targetMs);
    }
    this.tickSeq += 1;
    return this.getSnapshot();
  }

  /**
   * Applies a fault immediately at the current virtual timestamp.
   */
  public injectFault(action: FaultAction, faultId?: FaultId): FaultId {
    const resolvedId = faultId ?? `fault-${this.activeFaultCounter++}`;
    this.applyFaultAction(resolvedId, action);
    return resolvedId;
  }

  /**
   * Schedules a fault action for future deterministic execution.
   */
  public scheduleFault(fault: ScheduledFault): void {
    if (fault.triggerAtMs < this.clock.nowMs) {
      throw new Error(
        `Cannot schedule fault "${fault.id}" in the past (${fault.triggerAtMs}ms < ${this.clock.nowMs}ms).`,
      );
    }
    this.eventQueue.schedule(
      fault.triggerAtMs,
      "FAULT_TRIGGER",
      { faultId: fault.id, action: fault.action },
      1,
    );
  }

  /**
   * Cancels an in-flight request explicitly if it has not yet reached a terminal state.
   */
  public cancelRequest(requestId: RequestId): boolean {
    const req = this.inFlightRequests.get(requestId);
    if (!req || req.terminalStatus !== undefined) {
      return false;
    }
    const activeNodeBeforeDetach = req.processingAtNodeId;
    this.detachRequestFromQueuesAndLinks(req, true);
    this.finalizeRequest(requestId, "failed", "request_cancelled");
    this.emitDomainEvent("REQUEST_CANCELLED", `Request ${requestId} cancelled.`, {
      requestId,
      nodeId: req.currentNodeId,
    });
    if (activeNodeBeforeDetach !== undefined) {
      const nodeRt = this.nodes.get(activeNodeBeforeDetach);
      if (nodeRt) {
        this.promoteNextQueuedRequest(activeNodeBeforeDetach, nodeRt);
      }
    }
    return true;
  }

  public getRecentTraces(): ReadonlyArray<RequestTraceSnapshot> {
    return [...this.recentTraces];
  }

  /**
   * Returns an immutable point-in-time snapshot suitable for UI/worker/3D consumers.
   */
  public getSnapshot(): SimulationSnapshot {
    const nowMs = this.clock.nowMs;
    const nodeSnapshots: Record<NodeId, NodeSnapshot> = {};
    const utilizationMap: Record<NodeId, number> = {};
    let totalQueueDepth = 0;

    for (const [nodeId, rt] of this.nodes.entries()) {
      const rawConcurrency = getRuntimeMaxConcurrency(rt);
      const maxConcurrency = Number.isFinite(rawConcurrency) ? rawConcurrency : 0;
      const activeRequests = rt.activeRequestIds.size;
      const queueDepth = rt.queue.size;
      totalQueueDepth += queueDepth;

      const modeledUtilization =
        rt.status === "failed" || maxConcurrency <= 0
          ? 0
          : Math.min(1, activeRequests / maxConcurrency);

      utilizationMap[nodeId] = modeledUtilization;

      let healthyTargets: ReadonlyArray<NodeId> | undefined;
      if (rt.healthStates) {
        const list: NodeId[] = [];
        for (const [targetId, hc] of rt.healthStates.entries()) {
          if (hc.healthy) list.push(targetId);
        }
        healthyTargets = list;
      }

      const dbDef = rt.definition.kind === "database" ? (rt.definition as DatabaseNodeDefinition) : undefined;
      const cacheStats = rt.cacheStore ? rt.cacheStore.getStats() : undefined;
      const replicaStats =
        dbDef !== undefined &&
        (dbDef.replicaLagMs !== undefined || rt.extraReplicaLagMs > 0 || rt.replicaTotalReads > 0)
          ? {
              replicaLagMs: Math.round(
                (dbDef.replicaLagMs ?? 0) * rt.latencyMultiplier +
                  rt.latencyAdditiveMs +
                  rt.extraReplicaLagMs,
              ),
              staleReads: rt.replicaStaleReads,
              totalReads: rt.replicaTotalReads,
            }
          : undefined;
      const circuitBreakerStats = rt.circuitBreaker ? rt.circuitBreaker.getStats() : undefined;
      const idempotencyStats = rt.idempotencyStore?.getStats();
      const hasResilienceStats =
        rt.retryAttempts > 0 ||
        rt.loadShedCount > 0 ||
        rt.dlqRoutedCount > 0 ||
        idempotencyStats !== undefined ||
        (rt.definition.kind === "app_server" &&
          (rt.definition.retryPolicy !== undefined ||
            rt.definition.idempotencyEnabled !== undefined ||
            rt.definition.loadShedding !== undefined)) ||
        (rt.definition.kind === "api_gateway" &&
          (rt.definition.retryPolicy !== undefined ||
            rt.definition.idempotencyEnabled !== undefined ||
            rt.definition.loadShedding !== undefined)) ||
        (rt.definition.kind === "message_queue" && rt.definition.dlqEnabled !== undefined);

      const resilienceStats = hasResilienceStats
        ? {
            retryAttempts: rt.retryAttempts,
            idempotencyHits: idempotencyStats?.idempotencyHits ?? 0,
            duplicateSideEffects: idempotencyStats?.duplicateSideEffects ?? 0,
            loadShedCount: rt.loadShedCount,
            dlqRoutedCount: rt.dlqRoutedCount,
          }
        : undefined;

      nodeSnapshots[nodeId] = {
        id: nodeId,
        kind: rt.definition.kind,
        label: rt.definition.label,
        status: rt.status,
        activeRequests,
        queueDepth,
        maxConcurrency,
        maxQueueDepth: rt.queue.capacity,
        modeledUtilization,
        isBackpressured: rt.isBackpressured,
        processedCount: rt.processedCount,
        rejectedCount: rt.rejectedCount,
        failedCount: rt.failedCount,
        healthyTargets,
        cacheStats,
        replicaStats,
        circuitBreakerStats,
        resilienceStats,
      };
    }

    const edgeSnapshots: Record<EdgeId, EdgeSnapshot> = {};
    const activePackets: VisualPacketDescriptor[] = [];

    for (const [edgeId, edgeRt] of this.edges.entries()) {
      edgeSnapshots[edgeId] = {
        id: edgeId,
        sourceId: edgeRt.definition.sourceId,
        targetId: edgeRt.definition.targetId,
        enabled: edgeRt.enabled,
        inFlightCount: edgeRt.inFlightRequests.size,
        maxInFlight: edgeRt.definition.maxInFlight ?? null,
        packetLossRate: edgeRt.packetLossRate,
        effectiveLatencyMultiplier: edgeRt.latencyMultiplier,
        totalTransferred: edgeRt.totalTransferred,
        totalDropped: edgeRt.totalDropped,
      };

      if (activePackets.length < this.maxSnapshotPackets) {
        for (const [reqId, flight] of edgeRt.inFlightRequests.entries()) {
          if (activePackets.length >= this.maxSnapshotPackets) break;
          const span = flight.arriveAtMs - flight.departedAtMs;
          const progress =
            span > 0 ? Math.min(1, Math.max(0, (nowMs - flight.departedAtMs) / span)) : 1;
          activePackets.push({
            requestId: reqId,
            edgeId,
            progress,
          });
        }
      }
    }

    const summary = this.metrics.getSummary(
      nowMs,
      this.inFlightRequests.size,
      totalQueueDepth,
      utilizationMap,
    );

    return {
      simTimeMs: nowMs,
      tickSeq: this.tickSeq,
      seed: this.currentSeed,
      status: this.status,
      speed: this.speed,
      metrics: summary,
      nodes: nodeSnapshots,
      edges: edgeSnapshots,
      activePackets,
      recentEvents: [...this.eventHistory],
      recentTraces: [...this.recentTraces],
    };
  }

  public getWindowLatencyMetrics(): {
    readonly sampleCount: number;
    readonly p95LatencyMs: number;
    readonly p99LatencyMs: number;
  } {
    return this.metrics.getWindowLatencyPercentiles(this.clock.nowMs);
  }

  private releaseCacheMissReservation(rt: NodeRuntimeState, requestId: RequestId): void {
    rt.cacheMissDecisions.delete(requestId);
    const missKey = rt.cacheMissKeys.get(requestId);
    if (missKey !== undefined) {
      rt.cacheStore?.abortOriginFetch(missKey);
      rt.cacheMissKeys.delete(requestId);
    }
  }

  private initializeRuntimeState(): void {
    for (const def of this.topology.getNodes()) {
      const queueDepth = getEffectiveMaxQueueDepth(def);
      const strategy = getNodeStrategy(def);
      const hc = getNodeHealthCheck(def);

      let healthStates: Map<NodeId, HealthProbeTargetState> | undefined;
      if (hc?.enabled) {
        healthStates = new Map();
        for (const edge of this.topology.getOutgoingEdges(def.id)) {
          const targetDef = this.topology.getNode(edge.targetId);
          const initialHealthy = targetDef?.initialStatus !== "failed";
          healthStates.set(edge.targetId, {
            healthy: initialHealthy,
            consecutiveFailures: initialHealthy ? 0 : hc.unhealthyThreshold,
            consecutiveSuccesses: initialHealthy ? hc.healthyThreshold : 0,
          });
        }
      }

      let cacheStore: DeterministicCacheStore | undefined;
      if (
        def.kind === "cache" &&
        (def.capacity !== undefined ||
          def.ttlMs !== undefined ||
          def.evictionPolicy !== undefined ||
          def.writePolicy !== undefined ||
          def.singleflightEnabled !== undefined ||
          def.penetrationFilterEnabled !== undefined)
      ) {
        cacheStore = new DeterministicCacheStore({
          capacity: def.capacity ?? 32,
          ttlMs: def.ttlMs ?? 5000,
          evictionPolicy: def.evictionPolicy ?? "lru",
          writePolicy: def.writePolicy ?? "cache_aside",
          singleflightEnabled: def.singleflightEnabled ?? false,
          penetrationFilterEnabled: def.penetrationFilterEnabled ?? false,
          writeBackFlushIntervalMs: def.writeBackFlushIntervalMs ?? 500,
        });
        if (def.penetrationFilterEnabled !== undefined || def.keySpaceSize !== undefined) {
          const totalKeys = Math.max(8, def.keySpaceSize ?? 64);
          cacheStore.registerNonexistentKey(`missing-${totalKeys + 1}`);
          cacheStore.registerNonexistentKey(`missing-${totalKeys + 2}`);
        }
      }

      const cbConfig =
        def.kind === "app_server" || def.kind === "api_gateway"
          ? def.circuitBreaker
          : undefined;
      const circuitBreaker = cbConfig
        ? new DeterministicCircuitBreaker(cbConfig)
        : undefined;
      const idempotencyEnabled =
        def.kind === "app_server" || def.kind === "api_gateway"
          ? def.idempotencyEnabled
          : undefined;
      const idempotencyStore =
        idempotencyEnabled !== undefined
          ? new IdempotencyKeyStore(idempotencyEnabled)
          : undefined;

      const rt: NodeRuntimeState = {
        definition: def,
        status: def.initialStatus ?? "healthy",
        activeRequestIds: new Set<RequestId>(),
        queue: new FifoQueue<RequestId>(queueDepth),
        limiter: def.rateLimit ? createRateLimiter(def.rateLimit) : undefined,
        balancer: strategy ? createLoadBalancerAlgorithm(strategy) : undefined,
        healthStates,
        latencyMultiplier: 1,
        latencyAdditiveMs: 0,
        trafficMultiplier: 1,
        capacityMultiplier: 1,
        extraReplicaLagMs: 0,
        cacheHitRateOverride: undefined,
        retryPolicyOverride: undefined,
        isBackpressured: false,
        processedCount: 0,
        rejectedCount: 0,
        failedCount: 0,
        inTransitInboundCount: 0,
        generatedRequestCount: 0,
        cacheMissDecisions: new Map<RequestId, boolean>(),
        cacheMissKeys: new Map<RequestId, string>(),
        cacheStore,
        replicaStaleReads: 0,
        replicaTotalReads: 0,
        circuitBreaker,
        idempotencyStore,
        retryAttempts: 0,
        loadShedCount: 0,
        dlqRoutedCount: 0,
      };

      this.nodes.set(def.id, rt);
    }

    for (const edgeDef of this.topology.getEdges()) {
      this.edges.set(edgeDef.id, {
        definition: edgeDef,
        enabled: edgeDef.enabled ?? true,
        packetLossRate: edgeDef.packetLossRate ?? 0,
        latencyMultiplier: 1,
        latencyAdditiveMs: 0,
        inFlightRequests: new Map(),
        totalTransferred: 0,
        totalDropped: 0,
      });
    }

    // Schedule initial client arrivals & load balancer periodic health checks
    for (const [nodeId, rt] of this.nodes.entries()) {
      if (rt.definition.kind === "client") {
        this.scheduleNextClientTick(rt.definition, rt, 0);
      }
      const hc = getNodeHealthCheck(rt.definition);
      if (hc?.enabled && hc.intervalMs > 0) {
        this.eventQueue.schedule(
          hc.intervalMs,
          "HEALTH_CHECK_TICK",
          { lbNodeId: nodeId },
          2,
        );
      }
    }

    // Schedule preconfigured faults
    if (this.initialConfig.faults) {
      for (const fault of this.initialConfig.faults) {
        this.scheduleFault(fault);
      }
    }
  }

  private dispatchSimEvent(event: SimEvent): void {
    switch (event.kind) {
      case "REQUEST_ARRIVAL_TICK":
        this.handleClientArrivalTick(
          event.payload.clientNodeId,
          event.payload.sequenceIndex,
        );
        break;
      case "NETWORK_DELIVER":
        this.handleNetworkDeliver(
          event.payload.requestId,
          event.payload.edgeId,
          event.payload.targetNodeId,
        );
        break;
      case "NODE_PROCESS_COMPLETE":
        this.handleNodeProcessComplete(event.payload.nodeId, event.payload.requestId);
        break;
      case "REQUEST_TIMEOUT":
        this.handleRequestTimeout(event.payload.requestId);
        break;
      case "HEALTH_CHECK_TICK":
        this.handleHealthCheckTick(event.payload.lbNodeId);
        break;
      case "FAULT_TRIGGER":
        this.applyFaultAction(event.payload.faultId, event.payload.action);
        break;
    }
  }

  private scheduleNextClientTick(
    clientDef: ClientNodeDefinition,
    rt: NodeRuntimeState,
    sequenceIndex: number,
  ): void {
    if (
      clientDef.maxRequests !== undefined &&
      rt.generatedRequestCount >= clientDef.maxRequests
    ) {
      return;
    }
    const { delayMs } = sampleNextArrivalDelayMs(
      clientDef.arrivalPattern,
      this.clock.nowMs,
      this.prng,
      rt.trafficMultiplier,
    );
    this.eventQueue.schedule(
      this.clock.nowMs + delayMs,
      "REQUEST_ARRIVAL_TICK",
      { clientNodeId: clientDef.id, sequenceIndex },
      5,
    );
  }

  private handleClientArrivalTick(clientNodeId: NodeId, sequenceIndex: number): void {
    const rt = this.nodes.get(clientNodeId);
    if (!rt || rt.definition.kind !== "client") return;
    const clientDef = rt.definition;

    if (
      clientDef.maxRequests !== undefined &&
      rt.generatedRequestCount >= clientDef.maxRequests
    ) {
      return;
    }

    const { emitRequestAfterDelay } = sampleNextArrivalDelayMs(
      clientDef.arrivalPattern,
      this.clock.nowMs,
      this.prng,
      rt.trafficMultiplier,
    );

    if (rt.status !== "failed" && emitRequestAfterDelay) {
      rt.generatedRequestCount += 1;
      const reqId = `req-${this.requestSeq++}`;
      const timeoutBudget =
        clientDef.requestTimeoutMs ??
        clientDef.timeoutMs ??
        this.defaultRequestTimeoutMs;
      const deadlineMs = this.clock.nowMs + timeoutBudget;

      const req: SimulatedRequest = {
        id: reqId,
        sourceClientId: clientNodeId,
        createdAtMs: this.clock.nowMs,
        deadlineMs,
        currentNodeId: clientNodeId,
        hops: [{ nodeId: clientNodeId, enteredAtMs: this.clock.nowMs }],
      };

      this.inFlightRequests.set(reqId, req);
      this.metrics.recordIncoming(this.clock.nowMs);

      const timeoutSeqId = this.eventQueue.schedule(
        deadlineMs,
        "REQUEST_TIMEOUT",
        { requestId: reqId },
        3,
      );
      req.timeoutEventSeqId = timeoutSeqId;

      this.emitDomainEvent("REQUEST_CREATED", `Request ${reqId} emitted by ${clientNodeId}.`, {
        nodeId: clientNodeId,
        requestId: reqId,
      });

      const outgoing = this.topology.getOutgoingEdges(clientNodeId);
      const preferredEdge =
        clientDef.targetNodeId !== undefined
          ? outgoing.find((e) => e.targetId === clientDef.targetNodeId)
          : outgoing[0];

      if (!preferredEdge) {
        this.finalizeRequest(reqId, "rejected", "topology_dead_end");
      } else {
        rt.processedCount += 1;
        this.forwardAcrossEdge(reqId, preferredEdge.id);
      }
    }

    this.scheduleNextClientTick(clientDef, rt, sequenceIndex + 1);
  }

  private forwardAcrossEdge(
    requestId: RequestId,
    edgeId: EdgeId,
    extraDelayMs = 0,
  ): void {
    const req = this.inFlightRequests.get(requestId);
    if (!req || req.terminalStatus !== undefined) return;

    const edgeRt = this.edges.get(edgeId);
    if (!edgeRt) {
      this.finalizeRequest(requestId, "failed", "topology_dead_end");
      return;
    }

    if (!edgeRt.enabled) {
      edgeRt.totalDropped += 1;
      this.finalizeRequest(requestId, "failed", "link_disabled");
      return;
    }

    if (
      edgeRt.definition.maxInFlight !== undefined &&
      edgeRt.inFlightRequests.size >= edgeRt.definition.maxInFlight
    ) {
      edgeRt.totalDropped += 1;
      const sourceRt = this.nodes.get(edgeRt.definition.sourceId);
      if (sourceRt) {
        sourceRt.isBackpressured = true;
      }
      this.emitDomainEvent(
        "BACKPRESSURE_TRIGGERED",
        `Link ${edgeId} reached maxInFlight (${edgeRt.definition.maxInFlight}).`,
        { edgeId, requestId },
      );
      this.finalizeRequest(requestId, "rejected", "backpressure");
      return;
    }

    if (edgeRt.packetLossRate > 0 && this.prng.chance(edgeRt.packetLossRate)) {
      edgeRt.totalDropped += 1;
      this.finalizeRequest(requestId, "failed", "packet_dropped");
      return;
    }

    const jitter =
      edgeRt.definition.jitterMs !== undefined && edgeRt.definition.jitterMs > 0
        ? this.prng.nextRange(0, edgeRt.definition.jitterMs)
        : 0;
    const travelDelay =
      Math.max(
        0.001,
        (edgeRt.definition.baseLatencyMs + jitter + edgeRt.latencyAdditiveMs) *
          edgeRt.latencyMultiplier,
      ) + Math.max(0, extraDelayMs);

    const departedAtMs = this.clock.nowMs;
    const arriveAtMs = departedAtMs + travelDelay;

    req.activeEdgeId = edgeId;
    edgeRt.inFlightRequests.set(requestId, { departedAtMs, arriveAtMs });

    const targetRt = this.nodes.get(edgeRt.definition.targetId);
    if (targetRt) {
      targetRt.inTransitInboundCount += 1;
    }

    this.eventQueue.schedule(
      arriveAtMs,
      "NETWORK_DELIVER",
      {
        requestId,
        edgeId,
        targetNodeId: edgeRt.definition.targetId,
      },
      6,
    );
  }

  private handleNetworkDeliver(
    requestId: RequestId,
    edgeId: EdgeId,
    targetNodeId: NodeId,
  ): void {
    const req = this.inFlightRequests.get(requestId);
    const edgeRt = this.edges.get(edgeId);
    const targetRt = this.nodes.get(targetNodeId);

    // If already terminated (e.g., timed out or cancelled before delivery), skip.
    if (!req || req.terminalStatus !== undefined) {
      return;
    }

    if (edgeRt && edgeRt.inFlightRequests.delete(requestId)) {
      edgeRt.totalTransferred += 1;
    }
    req.activeEdgeId = undefined;

    if (!targetRt) {
      this.finalizeRequest(requestId, "failed", "topology_dead_end");
      return;
    }

    targetRt.inTransitInboundCount = Math.max(0, targetRt.inTransitInboundCount - 1);

    if (targetRt.status === "failed") {
      targetRt.failedCount += 1;
      if (!this.tryRetryOrDlq(requestId, "node_crashed")) {
        this.finalizeRequest(requestId, "failed", "node_crashed");
      }
      return;
    }

    if (req.hops.length >= 32) {
      this.finalizeRequest(requestId, "failed", "routing_loop_detected");
      return;
    }

    req.currentNodeId = targetNodeId;
    req.hops.push({ nodeId: targetNodeId, enteredAtMs: this.clock.nowMs });

    // Rate limiting check (Fixed Window or Token Bucket)
    if (targetRt.limiter) {
      const decision = targetRt.limiter.allow(this.clock.nowMs, 1);
      if (!decision.allowed) {
        targetRt.rejectedCount += 1;
        this.emitDomainEvent(
          "RATE_LIMITED",
          `Node ${targetNodeId} rate-limited request ${requestId}.`,
          {
            nodeId: targetNodeId,
            requestId,
            metadata: { retryAfterMs: decision.retryAfterMs },
          },
        );
        this.finalizeRequest(requestId, "rejected", "rate_limited");
        return;
      }
    }

    const handler = this.registry.get(targetRt.definition.kind);
    if (!handler) {
      this.finalizeRequest(requestId, "failed", "topology_dead_end");
      return;
    }

    const ctx = this.createExecutionContext(targetNodeId);
    const outcome = handler.onArrive(targetNodeId, requestId, ctx);

    if (outcome.mode === "processing") {
      const durationMs = Math.max(0.001, outcome.serviceDurationMs ?? 1);
      const seqId = this.eventQueue.schedule(
        this.clock.nowMs + durationMs,
        "NODE_PROCESS_COMPLETE",
        { requestId, nodeId: targetNodeId },
        7,
      );
      req.processingEventSeqId = seqId;
    }
  }

  private handleNodeProcessComplete(nodeId: NodeId, requestId: RequestId): void {
    const rt = this.nodes.get(nodeId);
    if (!rt) return;

    const req = this.inFlightRequests.get(requestId);
    const completedReq = req;
    const stillActiveSlot = rt.activeRequestIds.delete(requestId);
    if (!stillActiveSlot) {
      // Request was already crashed or cancelled out of this node's active pool
      return;
    }

    if (completedReq) {
      completedReq.processingAtNodeId = undefined;
      completedReq.processingEventSeqId = undefined;
      const lastHop = completedReq.hops[completedReq.hops.length - 1];
      if (lastHop && lastHop.nodeId === nodeId) {
        completedReq.hops[completedReq.hops.length - 1] = {
          ...lastHop,
          exitedAtMs: this.clock.nowMs,
        };
      }
    }

    // Drain FIFO queue BEFORE checking if completedReq timed out so queued work always progresses.
    this.promoteNextQueuedRequest(nodeId, rt);

    // If node failed or request already terminated (e.g., timed out), do not complete twice.
    if (!completedReq || completedReq.terminalStatus !== undefined) {
      this.releaseCacheMissReservation(rt, requestId);
      return;
    }

    if (rt.status === "failed") {
      this.releaseCacheMissReservation(rt, requestId);
      rt.failedCount += 1;
      if (!this.tryRetryOrDlq(requestId, "node_crashed")) {
        this.finalizeRequest(requestId, "failed", "node_crashed");
      }
      return;
    }

    rt.processedCount += 1;
    const handler = this.registry.get(rt.definition.kind);
    if (!handler) {
      this.finalizeRequest(requestId, "failed", "topology_dead_end");
      return;
    }

    const ctx = this.createExecutionContext(nodeId);
    handler.onComplete(nodeId, requestId, ctx);
  }

  private promoteNextQueuedRequest(nodeId: NodeId, rt: NodeRuntimeState): void {
    const maxConcurrency = getRuntimeMaxConcurrency(rt);
    while (rt.activeRequestIds.size < maxConcurrency && !rt.queue.isEmpty) {
      const nextReqId = rt.queue.dequeue();
      if (nextReqId === undefined) break;

      rt.isBackpressured = rt.queue.isFull;
      const nextReq = this.inFlightRequests.get(nextReqId);
      if (!nextReq || nextReq.terminalStatus !== undefined) {
        continue;
      }

      nextReq.queuedAtNodeId = undefined;
      const durationMs = this.beginNodeProcessing(nodeId, rt, nextReq);
      const seqId = this.eventQueue.schedule(
        this.clock.nowMs + durationMs,
        "NODE_PROCESS_COMPLETE",
        { requestId: nextReqId, nodeId },
        7,
      );
      nextReq.processingEventSeqId = seqId;
    }
    if (!rt.queue.isFull) {
      rt.isBackpressured = false;
    }
  }

  private beginNodeProcessing(
    nodeId: NodeId,
    rt: NodeRuntimeState,
    req: SimulatedRequest,
  ): number {
    rt.activeRequestIds.add(req.id);
    req.processingAtNodeId = nodeId;
    const lastHop = req.hops[req.hops.length - 1];
    if (lastHop && lastHop.nodeId === nodeId) {
      req.hops[req.hops.length - 1] = {
        ...lastHop,
        startedProcessingAtMs: this.clock.nowMs,
      };
    }

    this.emitDomainEvent(
      "REQUEST_STARTED",
      `Request ${req.id} started processing on ${nodeId}.`,
      { nodeId, requestId: req.id },
    );

    const dist = this.resolveServiceLatencyDistribution(rt, req.id);
    return Math.max(0.001, this.sampleAdjustedLatency(rt, dist));
  }

  private resolveServiceLatencyDistribution(
    rt: NodeRuntimeState,
    requestId: RequestId,
  ): LatencyDistribution {
    const def = rt.definition;
    switch (def.kind) {
      case "database": {
        const dbDef = def as DatabaseNodeDefinition;
        const isReplicaTracked =
          dbDef.replicaLagMs !== undefined ||
          rt.extraReplicaLagMs > 0 ||
          rt.replicaTotalReads > 0;
        if (isReplicaTracked) {
          rt.replicaTotalReads += 1;
          const effectiveLag =
            (dbDef.replicaLagMs ?? 0) * rt.latencyMultiplier +
            rt.latencyAdditiveMs +
            rt.extraReplicaLagMs;
          const staleProb = Math.min(0.95, Math.max(0, effectiveLag / 1000));
          if (staleProb > 0 && this.prng.chance(staleProb)) {
            rt.replicaStaleReads += 1;
            this.emitDomainEvent(
              "REPLICA_LAG_STALE_READ",
              `Replica ${def.id} served potentially stale row (lag ${Math.round(effectiveLag)}ms).`,
              { nodeId: def.id, requestId, metadata: { lagMs: Math.round(effectiveLag) } },
            );
          }
        }
        if (
          dbDef.writeRatio !== undefined &&
          dbDef.writeLatency !== undefined &&
          this.prng.chance(dbDef.writeRatio)
        ) {
          return dbDef.writeLatency;
        }
        return dbDef.processingLatency;
      }
      case "cache": {
        const cacheDef = def as CacheNodeDefinition;
        if (rt.cacheStore) {
          const keySpace = Math.max(4, cacheDef.keySpaceSize ?? 48);
          const hotFraction = Math.min(1, Math.max(0.05, cacheDef.hotKeyFraction ?? 0.8));
          const isPenetrationProbe =
            cacheDef.penetrationFilterEnabled !== undefined && this.prng.chance(0.15);
          const key = isPenetrationProbe
            ? `missing-${keySpace + this.prng.nextInt(1, 2)}`
            : `k-${
                this.prng.chance(hotFraction)
                  ? this.prng.nextInt(1, Math.max(2, Math.floor(keySpace * 0.25)))
                  : this.prng.nextInt(1, keySpace)
              }`;

          if (cacheDef.writePolicy === "write_back") {
            rt.cacheStore.maybeFlushWriteBack(this.clock.nowMs);
          }

          if (
            (cacheDef.writePolicy === "write_through" || cacheDef.writePolicy === "write_back") &&
            this.prng.chance(0.25)
          ) {
            const wr = rt.cacheStore.write(key, this.clock.nowMs);
            rt.cacheMissDecisions.set(requestId, wr.originWriteImmediate);
            return wr.originWriteImmediate ? cacheDef.missLatency : cacheDef.hitLatency;
          }

          const lookup = rt.cacheStore.get(key, this.clock.nowMs);
          if (lookup.hit) {
            rt.cacheMissDecisions.set(requestId, false);
            this.emitDomainEvent("CACHE_HIT", `Cache hit on ${def.id} for ${key}.`, {
              nodeId: def.id,
              requestId,
              metadata: { key },
            });
            return cacheDef.hitLatency;
          }

          if (lookup.coalescedWaiter) {
            // Singleflight coalesces concurrent misses behind the active leader fetch,
            // saving an origin DB call and resolving after a singleflight wait.
            rt.cacheMissDecisions.set(requestId, false);
            this.emitDomainEvent("CACHE_HIT", `Singleflight coalesced ${key} on ${def.id}.`, {
              nodeId: def.id,
              requestId,
              metadata: { key, singleflight: true },
            });
            return cacheDef.missLatency;
          }

          // Record key so origin completion populates the cache after fetch finishes
          // (allowing concurrent arrivals during miss latency to coalesce via singleflight).
          rt.cacheMissKeys.set(requestId, key);
          rt.cacheMissDecisions.set(requestId, true);
          this.emitDomainEvent("CACHE_MISS", `Cache miss on ${def.id} for ${key}.`, {
            nodeId: def.id,
            requestId,
            metadata: { key, expired: lookup.expired },
          });
          return cacheDef.missLatency;
        }
        const effectiveHitRate = rt.cacheHitRateOverride ?? cacheDef.hitRate;
        const isHit = this.prng.chance(effectiveHitRate);
        rt.cacheMissDecisions.set(requestId, !isHit);
        return isHit ? cacheDef.hitLatency : cacheDef.missLatency;
      }
      case "load_balancer":
        return def.processingLatency ?? { kind: "constant", valueMs: 1 };
      default:
        return def.processingLatency ?? { kind: "constant", valueMs: 1 };
    }
  }

  private sampleAdjustedLatency(
    rt: NodeRuntimeState,
    dist: LatencyDistribution,
  ): number {
    const raw = this.prng.sampleLatency(dist);
    return Math.max(0, (raw + rt.latencyAdditiveMs) * rt.latencyMultiplier);
  }

  private handleRequestTimeout(requestId: RequestId): void {
    const req = this.inFlightRequests.get(requestId);
    if (!req || req.terminalStatus !== undefined) {
      return;
    }

    // Timeout event just popped; clear seqId so finalizeRequest does not cancel a popped event.
    req.timeoutEventSeqId = undefined;

    const cancelActiveSlot =
      req.processingAtNodeId !== undefined &&
      Boolean(this.nodes.get(req.processingAtNodeId)?.definition.cancelOnTimeout);

    const activeNodeBeforeDetach = req.processingAtNodeId;
    this.detachRequestFromQueuesAndLinks(req, cancelActiveSlot);
    this.finalizeRequest(requestId, "timed_out", "request_timeout");

    if (cancelActiveSlot && activeNodeBeforeDetach !== undefined) {
      const nodeRt = this.nodes.get(activeNodeBeforeDetach);
      if (nodeRt) {
        this.promoteNextQueuedRequest(activeNodeBeforeDetach, nodeRt);
      }
    }
  }

  private detachRequestFromQueuesAndLinks(
    req: SimulatedRequest,
    cancelActiveProcessing: boolean,
  ): void {
    if (req.activeEdgeId !== undefined) {
      const edgeRt = this.edges.get(req.activeEdgeId);
      if (edgeRt) {
        edgeRt.inFlightRequests.delete(req.id);
        const targetRt = this.nodes.get(edgeRt.definition.targetId);
        if (targetRt) {
          targetRt.inTransitInboundCount = Math.max(0, targetRt.inTransitInboundCount - 1);
        }
      }
      req.activeEdgeId = undefined;
    }

    if (req.queuedAtNodeId !== undefined) {
      const queueNode = this.nodes.get(req.queuedAtNodeId);
      if (queueNode) {
        queueNode.queue.removeWhere((id) => id === req.id);
        if (!queueNode.queue.isFull) {
          queueNode.isBackpressured = false;
        }
      }
      req.queuedAtNodeId = undefined;
    }

    if (cancelActiveProcessing && req.processingAtNodeId !== undefined) {
      const activeNode = this.nodes.get(req.processingAtNodeId);
      if (activeNode) {
        activeNode.activeRequestIds.delete(req.id);
        this.releaseCacheMissReservation(activeNode, req.id);
      }
      if (req.processingEventSeqId !== undefined) {
        this.eventQueue.cancel(req.processingEventSeqId);
        req.processingEventSeqId = undefined;
      }
      req.processingAtNodeId = undefined;
    }
  }

  private handleHealthCheckTick(lbNodeId: NodeId): void {
    const rt = this.nodes.get(lbNodeId);
    if (!rt) return;
    const hc = getNodeHealthCheck(rt.definition);
    if (!hc?.enabled || !rt.healthStates) return;

    if (rt.status !== "failed") {
      for (const edge of this.topology.getOutgoingEdges(lbNodeId)) {
        const targetRt = this.nodes.get(edge.targetId);
        const edgeRt = this.edges.get(edge.id);
        const probeState = rt.healthStates.get(edge.targetId);
        if (!probeState) continue;

        const targetReachable =
          targetRt !== undefined &&
          targetRt.status !== "failed" &&
          (edgeRt?.enabled ?? true);

        const prevHealthy = probeState.healthy;
        if (targetReachable) {
          probeState.consecutiveFailures = 0;
          probeState.consecutiveSuccesses += 1;
          if (!probeState.healthy && probeState.consecutiveSuccesses >= hc.healthyThreshold) {
            probeState.healthy = true;
          }
        } else {
          probeState.consecutiveSuccesses = 0;
          probeState.consecutiveFailures += 1;
          if (probeState.healthy && probeState.consecutiveFailures >= hc.unhealthyThreshold) {
            probeState.healthy = false;
          }
        }

        if (prevHealthy !== probeState.healthy) {
          this.emitDomainEvent(
            "HEALTH_CHECK_UPDATED",
            `Health check on ${lbNodeId} marked ${edge.targetId} as ${probeState.healthy ? "healthy" : "unhealthy"}.`,
            {
              nodeId: edge.targetId,
              edgeId: edge.id,
              metadata: { observerNodeId: lbNodeId, healthy: probeState.healthy },
            },
          );
        }
      }
    }

    this.eventQueue.schedule(
      this.clock.nowMs + hc.intervalMs,
      "HEALTH_CHECK_TICK",
      { lbNodeId },
      2,
    );
  }

  private crashNodeById(nodeId: NodeId, faultId: FaultId): boolean {
    const rt = this.nodes.get(nodeId);
    if (!rt) return false;
    rt.status = "failed";
    if (rt.cacheStore) {
      rt.cacheStore.crash();
    }

    // Fail all queued requests immediately
    const queued = [...rt.queue.toArray()];
    rt.queue.clear();
    rt.isBackpressured = false;
    for (const reqId of queued) {
      const qReq = this.inFlightRequests.get(reqId);
      if (qReq) {
        qReq.queuedAtNodeId = undefined;
      }
      rt.failedCount += 1;
      this.finalizeRequest(reqId, "failed", "node_crashed");
    }

    // Fail all actively executing requests immediately
    const activeIds = [...rt.activeRequestIds];
    rt.activeRequestIds.clear();
    for (const [, missKey] of rt.cacheMissKeys.entries()) {
      rt.cacheStore?.abortOriginFetch(missKey);
    }
    rt.cacheMissDecisions.clear();
    rt.cacheMissKeys.clear();
    for (const reqId of activeIds) {
      const aReq = this.inFlightRequests.get(reqId);
      if (aReq) {
        if (aReq.processingEventSeqId !== undefined) {
          this.eventQueue.cancel(aReq.processingEventSeqId);
          aReq.processingEventSeqId = undefined;
        }
        aReq.processingAtNodeId = undefined;
      }
      rt.failedCount += 1;
      this.finalizeRequest(reqId, "failed", "node_crashed");
    }

    this.emitDomainEvent("NODE_FAILED", `Node ${nodeId} crashed.`, {
      nodeId,
      metadata: { faultId },
    });
    return true;
  }

  private recoverNodeById(nodeId: NodeId, faultId: FaultId): boolean {
    const rt = this.nodes.get(nodeId);
    if (!rt) return false;
    rt.status = "healthy";
    rt.capacityMultiplier = 1;
    rt.latencyMultiplier = 1;
    rt.latencyAdditiveMs = 0;
    rt.extraReplicaLagMs = 0;
    rt.isBackpressured = false;
    this.emitDomainEvent("NODE_RECOVERED", `Node ${nodeId} recovered.`, {
      nodeId,
      metadata: { faultId },
    });
    return true;
  }

  private applyFaultAction(faultId: FaultId, action: FaultAction): void {
    const extraMetadata: Record<string, string | number | boolean> = {};

    switch (action.type) {
      case "NODE_CRASH": {
        this.crashNodeById(action.nodeId, faultId);
        break;
      }

      case "NODE_RECOVER": {
        this.recoverNodeById(action.nodeId, faultId);
        break;
      }

      case "RANDOM_NODE_CRASH": {
        const candidateSet = action.candidateNodeIds
          ? new Set(action.candidateNodeIds)
          : undefined;
        const kindSet = action.candidateKinds
          ? new Set(action.candidateKinds)
          : undefined;
        const eligible = [...this.nodes.values()]
          .filter((rt) => {
            if (rt.status === "failed") return false;
            if (candidateSet && !candidateSet.has(rt.definition.id)) return false;
            if (kindSet && !kindSet.has(rt.definition.kind)) return false;
            if (!candidateSet && !kindSet && rt.definition.kind === "client") {
              return false;
            }
            return true;
          })
          .map((rt) => rt.definition.id)
          .sort();

        const pickCount = Math.min(eligible.length, Math.max(1, action.count ?? 1));
        const pool = [...eligible];
        const picked: NodeId[] = [];
        for (let i = 0; i < pickCount && pool.length > 0; i += 1) {
          const idx = this.prng.nextInt(0, pool.length - 1);
          const chosen = pool.splice(idx, 1)[0];
          if (chosen !== undefined) {
            this.crashNodeById(chosen, faultId);
            picked.push(chosen);
          }
        }
        extraMetadata.selectedNodeIds = picked.join(",");
        break;
      }

      case "LINK_PARTITION": {
        const edgeRt = this.edges.get(action.edgeId);
        if (!edgeRt) return;
        edgeRt.enabled = false;
        break;
      }

      case "LINK_RECOVER": {
        const edgeRt = this.edges.get(action.edgeId);
        if (!edgeRt) return;
        edgeRt.enabled = true;
        break;
      }

      case "NETWORK_PARTITION": {
        for (const edgeId of action.edgeIds) {
          const edgeRt = this.edges.get(edgeId);
          if (edgeRt) {
            edgeRt.enabled = false;
          }
        }
        break;
      }

      case "NETWORK_PARTITION_HEAL": {
        for (const edgeId of action.edgeIds) {
          const edgeRt = this.edges.get(edgeId);
          if (edgeRt) {
            edgeRt.enabled = true;
          }
        }
        break;
      }

      case "LATENCY_SPIKE": {
        if (action.targetType === "node") {
          const rt = this.nodes.get(action.targetId);
          if (rt) {
            rt.latencyMultiplier = Math.max(0.01, action.multiplier);
            rt.latencyAdditiveMs = Math.max(0, action.additiveMs ?? 0);
          }
        } else {
          const edgeRt = this.edges.get(action.targetId);
          if (edgeRt) {
            edgeRt.latencyMultiplier = Math.max(0.01, action.multiplier);
            edgeRt.latencyAdditiveMs = Math.max(0, action.additiveMs ?? 0);
          }
        }
        break;
      }

      case "CLEAR_LATENCY_SPIKE": {
        if (action.targetType === "node") {
          const rt = this.nodes.get(action.targetId);
          if (rt) {
            rt.latencyMultiplier = 1;
            rt.latencyAdditiveMs = 0;
          }
        } else {
          const edgeRt = this.edges.get(action.targetId);
          if (edgeRt) {
            edgeRt.latencyMultiplier = 1;
            edgeRt.latencyAdditiveMs = 0;
          }
        }
        break;
      }

      case "PACKET_LOSS": {
        const edgeRt = this.edges.get(action.edgeId);
        if (edgeRt) {
          edgeRt.packetLossRate = Math.min(1, Math.max(0, action.dropRate));
        }
        break;
      }

      case "TRAFFIC_MULTIPLIER": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.trafficMultiplier = Math.max(0, action.multiplier);
        }
        break;
      }

      case "REPLICA_LAG_INJECT": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.extraReplicaLagMs = Math.max(0, action.extraLagMs);
        }
        break;
      }

      case "REPLICA_LAG_CLEAR": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.extraReplicaLagMs = 0;
        }
        break;
      }

      case "CACHE_FLUSH": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.cacheStore?.flushAll();
          rt.cacheHitRateOverride =
            action.temporaryHitRate !== undefined
              ? Math.min(1, Math.max(0, action.temporaryHitRate))
              : 0.05;
          this.emitDomainEvent("CACHE_FLUSHED", `Cache ${action.nodeId} flushed (cold state).`, {
            nodeId: action.nodeId,
            metadata: { faultId },
          });
        }
        break;
      }

      case "CACHE_WARM": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.cacheHitRateOverride = undefined;
        }
        break;
      }

      case "RETRY_STORM": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.retryPolicyOverride = {
            enabled: true,
            maxRetries: Math.max(0, Math.floor(action.maxRetries)),
            baseDelayMs: Math.max(1, action.baseDelayMs),
            maxDelayMs: Math.max(1, action.maxDelayMs ?? action.baseDelayMs),
            backoffStrategy: action.backoffStrategy ?? "fixed",
            jitterMode: action.jitterMode ?? "none",
          };
          this.emitDomainEvent(
            "RETRY_STORM_TRIGGERED",
            `Aggressive retry storm policy applied to ${action.nodeId} (${action.maxRetries} retries).`,
            { nodeId: action.nodeId, metadata: { faultId, maxRetries: action.maxRetries } },
          );
        }
        break;
      }

      case "RETRY_POLICY_RESTORE": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.retryPolicyOverride = undefined;
        }
        break;
      }

      case "CASCADING_FAILURE": {
        const stepDelayMs = Math.max(1, action.stepDelayMs);
        action.nodeIds.forEach((nodeId, idx) => {
          if (idx === 0) {
            this.crashNodeById(nodeId, `${faultId}-cascade-0`);
          } else {
            this.eventQueue.schedule(
              this.clock.nowMs + idx * stepDelayMs,
              "FAULT_TRIGGER",
              {
                faultId: `${faultId}-cascade-${idx}`,
                action: { type: "NODE_CRASH", nodeId },
              },
              1,
            );
          }
        });
        break;
      }

      case "REGION_OUTAGE": {
        for (const nodeId of action.nodeIds) {
          this.crashNodeById(nodeId, faultId);
        }
        for (const edgeId of action.edgeIds ?? []) {
          const edgeRt = this.edges.get(edgeId);
          if (edgeRt) {
            edgeRt.enabled = false;
          }
        }
        this.emitDomainEvent(
          "REGION_FAILED",
          `Simulated region ${action.regionId} outage (${action.nodeIds.length} nodes affected).`,
          { metadata: { faultId, regionId: action.regionId } },
        );
        break;
      }

      case "REGION_RECOVER": {
        for (const nodeId of action.nodeIds) {
          this.recoverNodeById(nodeId, faultId);
        }
        for (const edgeId of action.edgeIds ?? []) {
          const edgeRt = this.edges.get(edgeId);
          if (edgeRt) {
            edgeRt.enabled = true;
          }
        }
        this.emitDomainEvent(
          "REGION_RECOVERED",
          `Simulated region ${action.regionId} recovered.`,
          { metadata: { faultId, regionId: action.regionId } },
        );
        break;
      }

      case "PARTIAL_RECOVERY": {
        const rt = this.nodes.get(action.nodeId);
        if (rt) {
          rt.status = "degraded";
          rt.isBackpressured = false;
          rt.capacityMultiplier = Math.min(1, Math.max(0.1, action.capacityRatio));
          rt.latencyMultiplier = Math.max(1, action.latencyMultiplier ?? 1.5);
          this.emitDomainEvent(
            "NODE_DEGRADED",
            `Node ${action.nodeId} partially recovered at ${Math.round(rt.capacityMultiplier * 100)}% capacity.`,
            {
              nodeId: action.nodeId,
              metadata: {
                faultId,
                capacityRatio: rt.capacityMultiplier,
                latencyMultiplier: rt.latencyMultiplier,
              },
            },
          );
        }
        break;
      }
    }

    this.emitDomainEvent("FAULT_APPLIED", `Applied fault ${action.type} (${faultId}).`, {
      metadata: { faultId, faultType: action.type, ...extraMetadata },
    });
  }

  private finalizeRequest(
    requestId: RequestId,
    outcome: TerminalOutcome,
    reason?: FailureReason,
  ): void {
    const req = this.inFlightRequests.get(requestId);
    if (!req || req.terminalStatus !== undefined) {
      return;
    }

    this.inFlightRequests.delete(requestId);
    req.terminalStatus = outcome;
    req.failureReason = reason;
    req.completedAtMs = this.clock.nowMs;

    const retryMeta = this.requestRetryState.get(requestId);
    this.requestRetryState.delete(requestId);
    if (retryMeta?.activeCircuitNodeId && reason !== "circuit_open") {
      const cbRt = this.nodes.get(retryMeta.activeCircuitNodeId);
      if (cbRt?.circuitBreaker) {
        if (outcome === "succeeded") {
          const cbRes = cbRt.circuitBreaker.recordSuccess(this.clock.nowMs);
          if (cbRes.transitioned && cbRes.fromState && cbRes.toState) {
            this.emitDomainEvent(
              "CIRCUIT_BREAKER_STATE_CHANGED",
              `Circuit breaker on ${retryMeta.activeCircuitNodeId} transitioned ${cbRes.fromState} -> ${cbRes.toState}.`,
              {
                nodeId: retryMeta.activeCircuitNodeId,
                requestId,
                metadata: { fromState: cbRes.fromState, toState: cbRes.toState },
              },
            );
          }
        } else if (outcome === "failed" || outcome === "timed_out") {
          const cbRes = cbRt.circuitBreaker.recordFailure(this.clock.nowMs);
          if (cbRes.transitioned && cbRes.fromState && cbRes.toState) {
            this.emitDomainEvent(
              "CIRCUIT_BREAKER_STATE_CHANGED",
              `Circuit breaker on ${retryMeta.activeCircuitNodeId} transitioned ${cbRes.fromState} -> ${cbRes.toState}.`,
              {
                nodeId: retryMeta.activeCircuitNodeId,
                requestId,
                metadata: { fromState: cbRes.fromState, toState: cbRes.toState },
              },
            );
          }
        }
      }
    }

    if (req.timeoutEventSeqId !== undefined) {
      this.eventQueue.cancel(req.timeoutEventSeqId);
      req.timeoutEventSeqId = undefined;
    }

    const totalLatencyMs = Math.max(0, this.clock.nowMs - req.createdAtMs);
    this.metrics.recordOutcome(this.clock.nowMs, outcome, totalLatencyMs);

    if (this.maxRecentTraces > 0) {
      const hopsSnapshot: RequestTraceHopSnapshot[] = req.hops.map((hop) => {
        const queueWaitMs =
          hop.startedProcessingAtMs !== undefined
            ? Math.max(0, hop.startedProcessingAtMs - hop.enteredAtMs)
            : 0;
        const serviceMs =
          hop.startedProcessingAtMs !== undefined && hop.exitedAtMs !== undefined
            ? Math.max(0, hop.exitedAtMs - hop.startedProcessingAtMs)
            : 0;
        return {
          nodeId: hop.nodeId,
          enteredAtMs: hop.enteredAtMs,
          startedProcessingAtMs: hop.startedProcessingAtMs,
          exitedAtMs: hop.exitedAtMs,
          queueWaitMs,
          serviceMs,
        };
      });
      const traceSnapshot: RequestTraceSnapshot = {
        id: req.id,
        sourceClientId: req.sourceClientId,
        createdAtMs: req.createdAtMs,
        completedAtMs: req.completedAtMs,
        totalLatencyMs,
        outcome,
        failureReason: reason,
        hops: hopsSnapshot,
      };
      if (this.recentTraces.length >= this.maxRecentTraces) {
        this.recentTraces.shift();
      }
      this.recentTraces.push(traceSnapshot);
    }

    const eventKind: DomainEventKind =
      outcome === "succeeded"
        ? "REQUEST_SUCCEEDED"
        : outcome === "rejected"
          ? "REQUEST_REJECTED"
          : outcome === "timed_out"
            ? "REQUEST_TIMED_OUT"
            : "REQUEST_FAILED";

    this.emitDomainEvent(
      eventKind,
      `Request ${requestId} ${outcome}${reason ? ` (${reason})` : ""}.`,
      {
        requestId,
        nodeId: req.currentNodeId,
        metadata: { latencyMs: totalLatencyMs },
      },
    );
  }

  private createExecutionContext(nodeId: NodeId): NodeExecutionContext {
    const outgoingEdges = this.topology.getOutgoingEdges(nodeId);
    const rt = this.nodes.get(nodeId);

    return {
      nowMs: this.clock.nowMs,
      prng: this.prng,
      outgoingEdges,
      sampleLatency: (dist) =>
        rt ? this.sampleAdjustedLatency(rt, dist) : this.prng.sampleLatency(dist),
      isNodeHealthy: (targetId) => {
        if (rt?.healthStates?.has(targetId)) {
          return rt.healthStates.get(targetId)?.healthy ?? false;
        }
        const target = this.nodes.get(targetId);
        return target !== undefined && target.status !== "failed";
      },
      getTargetWorkCount: (targetId) => {
        const target = this.nodes.get(targetId);
        if (!target) return 0;
        return (
          target.activeRequestIds.size +
          target.queue.size +
          target.inTransitInboundCount
        );
      },
      emitDomainEvent: (kind, message, details) => {
        this.emitDomainEvent(kind, message, details);
      },
      forwardAcrossEdge: (reqId, edgeId, delayMs) => {
        this.forwardAcrossEdge(reqId, edgeId, delayMs);
      },
      finalizeRequest: (reqId, outcome, reason) => {
        this.finalizeRequest(reqId, outcome, reason);
      },
    };
  }

  private buildBalancerTargets(
    nodeId: NodeId,
    ctx: NodeExecutionContext,
  ): LoadBalancerTarget[] {
    const targets: LoadBalancerTarget[] = [];
    for (const edge of ctx.outgoingEdges) {
      const edgeRt = this.edges.get(edge.id);
      const targetRt = this.nodes.get(edge.targetId);
      const targetDef = targetRt?.definition;
      const healthy = Boolean(edgeRt?.enabled) && ctx.isNodeHealthy(edge.targetId);
      targets.push({
        nodeId: edge.targetId,
        edgeId: edge.id,
        weight: targetDef?.weight ?? edge.weight ?? 1,
        activeConnections:
          (targetRt?.activeRequestIds.size ?? 0) +
          (targetRt?.inTransitInboundCount ?? 0),
        queueDepth: targetRt?.queue.size ?? 0,
        healthy,
      });
    }
    void nodeId;
    return targets;
  }

  private enqueueOrProcessAtNode(
    nodeId: NodeId,
    requestId: RequestId,
    ctx: NodeExecutionContext,
  ): {
    readonly handled: boolean;
    readonly mode: "queued" | "processing" | "forwarded" | "finalized" | "rejected";
    readonly serviceDurationMs?: number;
  } {
    const rt = this.nodes.get(nodeId);
    const req = this.inFlightRequests.get(requestId);
    if (!rt || !req) {
      return { handled: true, mode: "rejected" };
    }

    const maxConcurrency = getRuntimeMaxConcurrency(rt);
    if (rt.activeRequestIds.size < maxConcurrency) {
      const durationMs = this.beginNodeProcessing(nodeId, rt, req);
      return {
        handled: true,
        mode: "processing",
        serviceDurationMs: durationMs,
      };
    }

    const loadShedConfig =
      rt.definition.kind === "app_server" || rt.definition.kind === "api_gateway"
        ? rt.definition.loadShedding
        : undefined;
    if (shouldShedLoad(rt.queue.size, rt.queue.capacity, loadShedConfig)) {
      rt.isBackpressured = true;
      rt.loadShedCount += 1;
      rt.rejectedCount += 1;
      ctx.emitDomainEvent(
        "LOAD_SHED",
        `Load shedding rejected ${requestId} at ${nodeId} (queue ${rt.queue.size}/${rt.queue.capacity}).`,
        { nodeId, requestId },
      );
      ctx.finalizeRequest(requestId, "rejected", "load_shed");
      return { handled: true, mode: "rejected" };
    }

    if (rt.queue.enqueue(requestId)) {
      req.queuedAtNodeId = nodeId;
      rt.isBackpressured = rt.queue.isFull;
      ctx.emitDomainEvent(
        "REQUEST_QUEUED",
        `Request ${requestId} queued at ${nodeId} (depth ${rt.queue.size}/${rt.queue.capacity}).`,
        { nodeId, requestId },
      );
      return { handled: true, mode: "queued" };
    }

    rt.isBackpressured = true;
    rt.rejectedCount += 1;
    ctx.emitDomainEvent(
      "BACKPRESSURE_TRIGGERED",
      `Queue overflow at ${nodeId} (capacity ${rt.queue.capacity}).`,
      { nodeId, requestId },
    );
    ctx.finalizeRequest(requestId, "rejected", "queue_overflow");
    return { handled: true, mode: "rejected" };
  }

  private getEffectiveRetryPolicy(
    rt: NodeRuntimeState,
  ): RetryPolicyConfig | undefined {
    if (rt.retryPolicyOverride) {
      return rt.retryPolicyOverride;
    }
    return this.getRetryPolicyForNode(rt.definition);
  }

  private getRetryPolicyForNode(
    def: NodeDefinition,
  ): RetryPolicyConfig | undefined {
    if (def.kind === "app_server" || def.kind === "api_gateway") {
      return def.retryPolicy;
    }
    if (def.kind === "message_queue" && def.dlqEnabled) {
      const attempts = Math.max(0, (def.maxDeliveryAttempts ?? 3) - 1);
      return {
        enabled: attempts > 0,
        maxRetries: attempts,
        baseDelayMs: 25,
        maxDelayMs: 200,
        backoffStrategy: "exponential_jitter",
        jitterMode: "full",
      };
    }
    return undefined;
  }

  private tryRetryOrDlq(requestId: RequestId, reason: FailureReason): boolean {
    const req = this.inFlightRequests.get(requestId);
    const meta = this.requestRetryState.get(requestId);
    if (!req || !meta || req.terminalStatus !== undefined) {
      return false;
    }

    const callerRt = this.nodes.get(meta.callerNodeId);
    if (!callerRt) return false;

    const mqRt = meta.mqNodeId ? this.nodes.get(meta.mqNodeId) : undefined;
    const mqDef =
      mqRt?.definition.kind === "message_queue"
        ? (mqRt.definition as MessageQueueNodeDefinition)
        : undefined;

    const retryPolicy =
      this.getEffectiveRetryPolicy(callerRt) ??
      (mqDef ? this.getRetryPolicyForNode(mqDef) : undefined);

    if (!retryPolicy?.enabled) {
      if (mqRt && mqDef?.dlqEnabled) {
        mqRt.dlqRoutedCount += 1;
        this.emitDomainEvent(
          "MESSAGE_DLQ_ROUTED",
          `Message ${requestId} routed to DLQ at ${mqDef.id} (${reason}).`,
          { nodeId: mqDef.id, requestId },
        );
        this.finalizeRequest(requestId, "failed", "dlq_routed");
        return true;
      }
      return false;
    }

    if (meta.attempts >= retryPolicy.maxRetries) {
      if (mqRt && mqDef?.dlqEnabled) {
        mqRt.dlqRoutedCount += 1;
        this.emitDomainEvent(
          "MESSAGE_DLQ_ROUTED",
          `Message ${requestId} exhausted ${meta.attempts + 1} attempts -> routed to DLQ at ${mqDef.id}.`,
          { nodeId: mqDef.id, requestId },
        );
        this.finalizeRequest(requestId, "failed", "dlq_routed");
        return true;
      }
      return false;
    }

    const backoffMs = computeRetryDelayMs(meta.attempts + 1, retryPolicy, this.prng);
    if (this.clock.nowMs + backoffMs >= req.deadlineMs) {
      return false;
    }

    meta.attempts += 1;
    callerRt.retryAttempts += 1;
    this.emitDomainEvent(
      "RETRY_ATTEMPTED",
      `Node ${meta.callerNodeId} scheduled retry #${meta.attempts} for ${requestId} in ${backoffMs.toFixed(1)}ms (${reason}).`,
      { nodeId: meta.callerNodeId, requestId, metadata: { attempt: meta.attempts, backoffMs } },
    );

    const edgeRt = this.edges.get(meta.edgeId);
    if (!edgeRt || !edgeRt.enabled) {
      return false;
    }

    this.forwardAcrossEdge(requestId, meta.edgeId, backoffMs);
    return true;
  }

  private forwardOrCompleteDefault(
    nodeId: NodeId,
    requestId: RequestId,
    ctx: NodeExecutionContext,
  ): void {
    const rt = this.nodes.get(nodeId);
    if (!rt) return;

    if (rt.definition.isTerminal || ctx.outgoingEdges.length === 0) {
      ctx.finalizeRequest(requestId, "succeeded");
      return;
    }

    if (rt.circuitBreaker) {
      const attempt = rt.circuitBreaker.canAttempt(this.clock.nowMs);
      if (attempt.transitioned && attempt.fromState && attempt.toState) {
        this.emitDomainEvent(
          "CIRCUIT_BREAKER_STATE_CHANGED",
          `Circuit breaker on ${nodeId} transitioned ${attempt.fromState} -> ${attempt.toState}.`,
          {
            nodeId,
            requestId,
            metadata: { fromState: attempt.fromState, toState: attempt.toState },
          },
        );
      }
      if (!attempt.allowed) {
        rt.rejectedCount += 1;
        this.finalizeRequest(requestId, "rejected", "circuit_open");
        return;
      }
    }

    let selectedEdgeId: EdgeId | undefined;
    let selectedNodeId: NodeId | undefined;

    if (rt.balancer) {
      const targets = this.buildBalancerTargets(nodeId, ctx);
      const selected = rt.balancer.selectTarget(targets, ctx.prng);
      if (!selected) {
        rt.rejectedCount += 1;
        ctx.finalizeRequest(requestId, "rejected", "no_healthy_upstream");
        return;
      }
      ctx.emitDomainEvent(
        "REQUEST_ROUTED",
        `Node ${nodeId} routed ${requestId} -> ${selected.nodeId}.`,
        { nodeId, edgeId: selected.edgeId, requestId },
      );
      selectedEdgeId = selected.edgeId;
      selectedNodeId = selected.nodeId;
    } else {
      const healthyEdge = ctx.outgoingEdges.find((edge) => {
        const edgeRt = this.edges.get(edge.id);
        return Boolean(edgeRt?.enabled) && ctx.isNodeHealthy(edge.targetId);
      });

      const retryPolicy = this.getEffectiveRetryPolicy(rt);
      const fallbackEdge =
        healthyEdge ?? (retryPolicy?.enabled || rt.circuitBreaker ? ctx.outgoingEdges[0] : undefined);

      if (!fallbackEdge) {
        rt.rejectedCount += 1;
        ctx.finalizeRequest(requestId, "rejected", "no_healthy_upstream");
        return;
      }
      selectedEdgeId = fallbackEdge.id;
      selectedNodeId = fallbackEdge.targetId;
    }

    const existingMeta = this.requestRetryState.get(requestId);
    const shouldTrackRetryOrCb =
      this.getEffectiveRetryPolicy(rt) !== undefined ||
      rt.circuitBreaker !== undefined ||
      rt.idempotencyStore !== undefined ||
      rt.definition.kind === "message_queue";

    if (shouldTrackRetryOrCb && selectedEdgeId) {
      this.requestRetryState.set(requestId, {
        callerNodeId: existingMeta?.callerNodeId ?? nodeId,
        edgeId: existingMeta?.edgeId ?? selectedEdgeId,
        attempts: existingMeta?.attempts ?? 0,
        sideEffectCommitted: existingMeta?.sideEffectCommitted ?? false,
        activeCircuitNodeId: rt.circuitBreaker
          ? nodeId
          : existingMeta?.activeCircuitNodeId,
        mqNodeId:
          rt.definition.kind === "message_queue"
            ? nodeId
            : existingMeta?.mqNodeId,
      });
    }

    void selectedNodeId;
    ctx.forwardAcrossEdge(requestId, selectedEdgeId);
  }

  private registerDefaultHandlers(): void {
    const standardServiceHandler = (
      kind:
        | "app_server"
        | "database"
        | "api_gateway"
        | "message_queue"
        | "worker",
    ): NodeBehaviorHandler => ({
      kind,
      onArrive: (nodeId, requestId, ctx) =>
        this.enqueueOrProcessAtNode(nodeId, requestId, ctx),
      onComplete: (nodeId, requestId, ctx) =>
        this.forwardOrCompleteDefault(nodeId, requestId, ctx),
    });

    this.registry.register({
      kind: "client",
      onArrive: (nodeId, requestId, ctx) => {
        ctx.finalizeRequest(requestId, "succeeded");
        return { handled: true, mode: "finalized" };
      },
      onComplete: (_nodeId, requestId, ctx) => {
        ctx.finalizeRequest(requestId, "succeeded");
      },
    });

    this.registry.register({
      kind: "load_balancer",
      onArrive: (nodeId, requestId, ctx) => {
        const rt = this.nodes.get(nodeId);
        if (!rt || !rt.balancer) {
          ctx.finalizeRequest(requestId, "failed", "topology_dead_end");
          return { handled: true, mode: "rejected" };
        }
        const lbDef = rt.definition;
        if (
          lbDef.maxConcurrency !== undefined &&
          Number.isFinite(lbDef.maxConcurrency)
        ) {
          return this.enqueueOrProcessAtNode(nodeId, requestId, ctx);
        }

        const targets = this.buildBalancerTargets(nodeId, ctx);
        const selected = rt.balancer.selectTarget(targets, ctx.prng);
        if (!selected) {
          rt.rejectedCount += 1;
          ctx.finalizeRequest(requestId, "rejected", "no_healthy_upstream");
          return { handled: true, mode: "rejected" };
        }

        rt.processedCount += 1;
        ctx.emitDomainEvent(
          "REQUEST_ROUTED",
          `LoadBalancer ${nodeId} routed ${requestId} -> ${selected.nodeId}.`,
          { nodeId, edgeId: selected.edgeId, requestId },
        );
        ctx.forwardAcrossEdge(requestId, selected.edgeId);
        return { handled: true, mode: "forwarded" };
      },
      onComplete: (nodeId, requestId, ctx) =>
        this.forwardOrCompleteDefault(nodeId, requestId, ctx),
    });

    this.registry.register(standardServiceHandler("app_server"));
    this.registry.register(standardServiceHandler("database"));
    this.registry.register(standardServiceHandler("api_gateway"));
    this.registry.register(standardServiceHandler("message_queue"));
    this.registry.register(standardServiceHandler("worker"));

    this.registry.register({
      kind: "cache",
      onArrive: (nodeId, requestId, ctx) =>
        this.enqueueOrProcessAtNode(nodeId, requestId, ctx),
      onComplete: (nodeId, requestId, ctx) => {
        const rt = this.nodes.get(nodeId);
        if (!rt || rt.definition.kind !== "cache") {
          ctx.finalizeRequest(requestId, "failed", "topology_dead_end");
          return;
        }
        const cacheDef = rt.definition;
        const isMiss = rt.cacheMissDecisions.get(requestId) ?? false;
        rt.cacheMissDecisions.delete(requestId);
        const missKey = rt.cacheMissKeys.get(requestId);
        rt.cacheMissKeys.delete(requestId);
        if (rt.cacheStore && missKey !== undefined) {
          rt.cacheStore.completeOriginFetch(missKey, this.clock.nowMs);
        }

        if (!isMiss) {
          ctx.finalizeRequest(requestId, "succeeded");
          return;
        }

        const targetEdge =
          cacheDef.missTargetNodeId !== undefined
            ? ctx.outgoingEdges.find((e) => e.targetId === cacheDef.missTargetNodeId)
            : ctx.outgoingEdges[0];

        if (!targetEdge) {
          ctx.finalizeRequest(requestId, "succeeded");
          return;
        }

        const edgeRt = this.edges.get(targetEdge.id);
        if (!edgeRt?.enabled || !ctx.isNodeHealthy(targetEdge.targetId)) {
          rt.rejectedCount += 1;
          ctx.finalizeRequest(requestId, "rejected", "no_healthy_upstream");
          return;
        }
        ctx.forwardAcrossEdge(requestId, targetEdge.id);
      },
    });

    this.registry.register({
      kind: "external_service",
      onArrive: (nodeId, requestId, ctx) =>
        this.enqueueOrProcessAtNode(nodeId, requestId, ctx),
      onComplete: (nodeId, requestId, ctx) => {
        const rt = this.nodes.get(nodeId);
        const def = rt?.definition as ExternalServiceNodeDefinition | undefined;
        const meta = this.requestRetryState.get(requestId);
        const callerRt = meta ? this.nodes.get(meta.callerNodeId) : undefined;

        if (
          def?.failureProbability !== undefined &&
          def.failureProbability > 0 &&
          ctx.prng.chance(def.failureProbability)
        ) {
          if (rt) rt.failedCount += 1;
          // If caller models idempotency, record first execution before ack loss so retries expose deduplication vs duplicate side effects.
          if (meta && callerRt?.idempotencyStore && !meta.sideEffectCommitted) {
            meta.sideEffectCommitted = true;
            callerRt.idempotencyStore.checkOrRecord(requestId, this.clock.nowMs);
          }
          if (!this.tryRetryOrDlq(requestId, "external_service_error")) {
            ctx.finalizeRequest(requestId, "failed", "external_service_error");
          }
          return;
        }

        if (meta?.sideEffectCommitted && callerRt?.idempotencyStore) {
          const idemResult = callerRt.idempotencyStore.checkOrRecord(
            requestId,
            this.clock.nowMs,
          );
          if (idemResult.action === "replayed_cached") {
            ctx.emitDomainEvent(
              "IDEMPOTENCY_REPLAYED",
              `Idempotency key replayed cached result for ${requestId}.`,
              { nodeId: meta.callerNodeId, requestId },
            );
          } else if (idemResult.action === "duplicate_side_effect") {
            ctx.emitDomainEvent(
              "DUPLICATE_SIDE_EFFECT",
              `Duplicate side effect occurred on retry for ${requestId} (no idempotency key).`,
              { nodeId: meta.callerNodeId, requestId },
            );
          }
        }

        this.forwardOrCompleteDefault(nodeId, requestId, ctx);
      },
    });
  }

  private emitDomainEvent(
    kind: DomainEventKind,
    message: string,
    details?: {
      readonly nodeId?: NodeId;
      readonly edgeId?: EdgeId;
      readonly requestId?: RequestId;
      readonly metadata?: Readonly<Record<string, string | number | boolean>>;
    },
  ): void {
    const event: SimulationDomainEvent = {
      id: this.domainEventSeq++,
      timestampMs: this.clock.nowMs,
      kind,
      nodeId: details?.nodeId,
      edgeId: details?.edgeId,
      requestId: details?.requestId,
      message,
      metadata: details?.metadata,
    };

    if (this.maxEventHistory > 0) {
      if (this.eventHistory.length >= this.maxEventHistory) {
        this.eventHistory.shift();
      }
      this.eventHistory.push(event);
    }

    for (const listener of this.listeners) {
      listener(event);
    }
  }
}
