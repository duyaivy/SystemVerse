import { SimulationEngine } from "@/engine/engine";
import type {
  ArrivalPattern,
  CircuitBreakerConfig,
  FaultAction,
  LatencyDistribution,
  LoadBalancingStrategy,
  NetworkConnectionDefinition,
  NodeDefinition,
  RateLimitConfig,
  RetryPolicyConfig,
  ScheduledFault,
  SimulationConfig,
  SimulationSnapshot,
} from "@/engine/types";
import type {
  ArchitectureDocument,
  ArchitectureNodeConfig,
  ArchitectureNodeDoc,
} from "@/lib/backendContracts";
import { normalizeLegacyNodeKind } from "./catalog";

export interface CompiledPlaygroundSimulation {
  readonly config: SimulationConfig;
  readonly clientNodeIds: ReadonlyArray<string>;
}

export interface PlaygroundBenchmarkResult {
  readonly seed: number | string;
  readonly durationMs: number;
  readonly incomingRps: number;
  readonly completedRps: number;
  readonly averageLatencyMs: number;
  readonly p50LatencyMs: number;
  readonly p95LatencyMs: number;
  readonly p99LatencyMs: number;
  readonly errorRate: number;
  readonly totalRequests: number;
  readonly successfulRequests: number;
  readonly failedRequests: number;
  readonly rejectedRequests: number;
  readonly timeoutCount: number;
  readonly peakNodeUtilization: number;
  readonly bottleneckNodeId: string | null;
}

export interface BottleneckAnalysisReport {
  readonly saturatedNodes: ReadonlyArray<{
    readonly nodeId: string;
    readonly label: string;
    readonly utilization: number;
    readonly queueDepth: number;
    readonly maxQueueDepth: number;
    readonly isBackpressured: boolean;
  }>;
  readonly failedNodes: ReadonlyArray<{
    readonly nodeId: string;
    readonly label: string;
  }>;
  readonly openCircuitBreakers: ReadonlyArray<{
    readonly nodeId: string;
    readonly label: string;
    readonly state: "open" | "half_open";
  }>;
  readonly propagationChains: ReadonlyArray<{
    readonly sourceNodeId: string;
    readonly sourceLabel: string;
    readonly targetNodeId: string;
    readonly targetLabel: string;
    readonly reason: "downstream_failed" | "downstream_saturated" | "link_partitioned";
  }>;
}

function buildLatencyDistribution(
  cfg: ArchitectureNodeConfig,
  defaultMs: number,
): LatencyDistribution {
  const meanMs = Math.max(0.5, cfg.processingLatencyMs ?? defaultMs);
  const jitter = Math.max(0, cfg.latencyJitterMs ?? Math.round(meanMs * 0.2));
  const kind = cfg.latencyDistribution ?? "constant";

  switch (kind) {
    case "uniform":
      return {
        kind: "uniform",
        minMs: Math.max(0.5, meanMs - jitter),
        maxMs: meanMs + jitter,
      };
    case "normal":
      return {
        kind: "normal",
        meanMs,
        stdDevMs: Math.max(0.5, jitter),
        minMs: Math.max(0.5, meanMs * 0.25),
        maxMs: meanMs * 4,
      };
    case "lognormal":
      return {
        kind: "lognormal",
        medianMs: meanMs,
        sigma: 0.45,
        maxMs: meanMs * 6,
      };
    case "exponential":
      return {
        kind: "exponential",
        meanMs,
        maxMs: meanMs * 6,
      };
    case "constant":
    default:
      return { kind: "constant", valueMs: meanMs };
  }
}

function buildArrivalPattern(cfg: ArchitectureNodeConfig): ArrivalPattern {
  const rawRps = typeof cfg.rps === "number" && Number.isFinite(cfg.rps) ? cfg.rps : 80;
  const rps = Math.min(10_000, Math.max(1, rawRps));
  const rawBurstRps =
    typeof cfg.burstRps === "number" && Number.isFinite(cfg.burstRps)
      ? cfg.burstRps
      : rps * 3;
  const burstRps = Math.min(10_000, Math.max(rps, rawBurstRps));
  switch (cfg.arrivalKind) {
    case "constant":
      return { kind: "constant", rps };
    case "burst":
      return {
        kind: "burst",
        baseRps: rps,
        burstRps,
        burstEveryMs: cfg.burstEveryMs ?? 4000,
        burstDurationMs: cfg.burstDurationMs ?? 1000,
      };
    case "step":
      return {
        kind: "step",
        phases: [
          { atMs: 0, rps },
          { atMs: 2500, rps: Math.min(10_000, Math.round(rps * 1.5)) },
          { atMs: 5000, rps },
        ],
      };
    case "poisson":
    default:
      return { kind: "poisson", rps };
  }
}

function buildRateLimitConfig(
  cfg: ArchitectureNodeConfig,
  alwaysOn = false,
): RateLimitConfig | undefined {
  if (!alwaysOn && !cfg.rateLimitEnabled) return undefined;
  const strategy = cfg.rateLimitStrategy ?? "token_bucket";
  switch (strategy) {
    case "fixed_window":
      return {
        strategy: "fixed_window",
        limit: Math.max(1, cfg.rateLimitLimit ?? 60),
        windowMs: Math.max(100, cfg.rateLimitWindowMs ?? 1000),
      };
    case "sliding_window":
      return {
        strategy: "sliding_window",
        limit: Math.max(1, cfg.rateLimitLimit ?? 60),
        windowMs: Math.max(100, cfg.rateLimitWindowMs ?? 1000),
      };
    case "leaky_bucket":
      return {
        strategy: "leaky_bucket",
        capacity: Math.max(1, cfg.rateLimitCapacity ?? 80),
        drainRatePerSec: Math.max(1, cfg.rateLimitRefillPerSec ?? 60),
      };
    case "token_bucket":
    default:
      return {
        strategy: "token_bucket",
        capacity: Math.max(1, cfg.rateLimitCapacity ?? 80),
        refillRatePerSec: Math.max(1, cfg.rateLimitRefillPerSec ?? 60),
      };
  }
}

function buildCircuitBreakerConfig(
  cfg: ArchitectureNodeConfig,
  alwaysOn = false,
): CircuitBreakerConfig | undefined {
  if (!alwaysOn && !cfg.circuitBreakerEnabled) return undefined;
  return {
    enabled: true,
    failureThreshold: Math.max(1, cfg.cbFailureThreshold ?? 4),
    openDurationMs: Math.max(100, cfg.cbOpenDurationMs ?? 2500),
    halfOpenSuccessThreshold: Math.max(1, cfg.cbHalfOpenSuccessThreshold ?? 2),
  };
}

function buildRetryPolicy(cfg: ArchitectureNodeConfig): RetryPolicyConfig | undefined {
  if (!cfg.retryEnabled) return undefined;
  const backoff = cfg.retryBackoff ?? "exponential_jitter";
  return {
    enabled: true,
    maxRetries: Math.max(0, cfg.retryMaxRetries ?? 2),
    baseDelayMs: Math.max(5, cfg.retryBaseDelayMs ?? 25),
    maxDelayMs: Math.max(50, (cfg.retryBaseDelayMs ?? 25) * 16),
    backoffStrategy: backoff,
    jitterMode: backoff === "exponential_jitter" ? "full" : "none",
  };
}

function compileNodeDefinition(node: ArchitectureNodeDoc): NodeDefinition {
  const kind = normalizeLegacyNodeKind(node.kind);
  const cfg = node.config ?? {};
  const strategy = (cfg.strategy ?? "round_robin") as LoadBalancingStrategy;

  switch (kind) {
    case "client":
      return {
        id: node.id,
        kind: "client",
        label: node.label,
        arrivalPattern: buildArrivalPattern(cfg),
        requestTimeoutMs: cfg.requestTimeoutMs ?? cfg.timeoutMs ?? 5000,
      };

    case "dns":
      return {
        id: node.id,
        kind: "cache",
        label: node.label,
        hitRate: cfg.hitRate ?? 0.9,
        hitLatency: { kind: "constant", valueMs: Math.max(0.5, cfg.hitLatencyMs ?? 2) },
        missLatency: { kind: "constant", valueMs: Math.max(1, cfg.missLatencyMs ?? 25) },
        capacity: cfg.capacity ?? 256,
        ttlMs: cfg.ttlMs ?? 30_000,
        evictionPolicy: cfg.evictionPolicy ?? "lru",
        writePolicy: "read_through",
        missTargetNodeId: cfg.missTargetNodeId,
        keySpaceSize: cfg.keySpaceSize ?? 64,
      };

    case "cdn":
      return {
        id: node.id,
        kind: "cache",
        label: node.label,
        hitRate: cfg.hitRate ?? 0.85,
        hitLatency: { kind: "constant", valueMs: Math.max(0.5, cfg.hitLatencyMs ?? 4) },
        missLatency: { kind: "constant", valueMs: Math.max(1, cfg.missLatencyMs ?? 24) },
        capacity: cfg.capacity ?? 512,
        ttlMs: cfg.ttlMs ?? 15_000,
        evictionPolicy: cfg.evictionPolicy ?? "lru",
        writePolicy: "read_through",
        singleflightEnabled: cfg.singleflightEnabled ?? true,
        penetrationFilterEnabled: cfg.penetrationFilterEnabled ?? false,
        missTargetNodeId: cfg.missTargetNodeId,
        keySpaceSize: cfg.keySpaceSize ?? 64,
      };

    case "cache":
      return {
        id: node.id,
        kind: "cache",
        label: node.label,
        hitRate: cfg.hitRate ?? 0.85,
        hitLatency: { kind: "constant", valueMs: Math.max(0.5, cfg.hitLatencyMs ?? 2) },
        missLatency: { kind: "constant", valueMs: Math.max(1, cfg.missLatencyMs ?? 12) },
        capacity: cfg.capacity ?? 64,
        ttlMs: cfg.ttlMs ?? 5_000,
        evictionPolicy: cfg.evictionPolicy ?? "lru",
        writePolicy: cfg.writePolicy ?? "cache_aside",
        singleflightEnabled: cfg.singleflightEnabled ?? false,
        penetrationFilterEnabled: cfg.penetrationFilterEnabled ?? false,
        missTargetNodeId: cfg.missTargetNodeId,
        keySpaceSize: cfg.keySpaceSize ?? 48,
      };

    case "load_balancer":
      return {
        id: node.id,
        kind: "load_balancer",
        label: node.label,
        strategy,
        maxConcurrency: cfg.maxConcurrency,
        maxQueueDepth: cfg.maxQueueDepth,
        healthCheck:
          cfg.healthCheckEnabled === false
            ? undefined
            : {
                enabled: true,
                intervalMs: cfg.healthCheckIntervalMs ?? 500,
                unhealthyThreshold: cfg.unhealthyThreshold ?? 2,
                healthyThreshold: cfg.healthyThreshold ?? 2,
              },
      };

    case "reverse_proxy":
    case "api_gateway":
      return {
        id: node.id,
        kind: "api_gateway",
        label: node.label,
        maxConcurrency: Math.max(1, cfg.maxConcurrency ?? 48),
        maxQueueDepth: Math.max(0, cfg.maxQueueDepth ?? 200),
        processingLatency: buildLatencyDistribution(cfg, kind === "reverse_proxy" ? 3 : 4),
        strategy,
        healthCheck:
          cfg.healthCheckEnabled === false
            ? undefined
            : {
                enabled: true,
                intervalMs: cfg.healthCheckIntervalMs ?? 500,
                unhealthyThreshold: cfg.unhealthyThreshold ?? 2,
                healthyThreshold: cfg.healthyThreshold ?? 2,
              },
        rateLimit: buildRateLimitConfig(cfg, false),
        circuitBreaker: buildCircuitBreakerConfig(cfg, false),
        retryPolicy: buildRetryPolicy(cfg),
        idempotencyEnabled: cfg.idempotencyEnabled ?? false,
        loadShedding: cfg.loadSheddingEnabled
          ? { enabled: true, maxQueueRatio: cfg.loadShedMaxQueueRatio ?? 0.85 }
          : undefined,
      };

    case "rate_limiter":
      return {
        id: node.id,
        kind: "api_gateway",
        label: node.label,
        maxConcurrency: 2000,
        maxQueueDepth: 500,
        processingLatency: { kind: "constant", valueMs: 1 },
        strategy,
        rateLimit: buildRateLimitConfig(cfg, true),
      };

    case "circuit_breaker":
      return {
        id: node.id,
        kind: "app_server",
        label: node.label,
        maxConcurrency: 2000,
        maxQueueDepth: 500,
        processingLatency: { kind: "constant", valueMs: 1 },
        strategy,
        circuitBreaker: buildCircuitBreakerConfig(cfg, true),
        retryPolicy: buildRetryPolicy(cfg),
      };

    case "app_server":
    case "microservice":
    case "search_service":
      return {
        id: node.id,
        kind: "app_server",
        label: node.label,
        maxConcurrency: Math.max(1, cfg.maxConcurrency ?? 16),
        maxQueueDepth: Math.max(0, cfg.maxQueueDepth ?? 128),
        processingLatency: buildLatencyDistribution(
          cfg,
          kind === "search_service" ? 28 : 16,
        ),
        weight: cfg.weight ?? 1,
        strategy: cfg.strategy as LoadBalancingStrategy | undefined,
        circuitBreaker: buildCircuitBreakerConfig(cfg, false),
        retryPolicy: buildRetryPolicy(cfg),
        idempotencyEnabled: cfg.idempotencyEnabled ?? false,
        loadShedding: cfg.loadSheddingEnabled
          ? { enabled: true, maxQueueRatio: cfg.loadShedMaxQueueRatio ?? 0.85 }
          : undefined,
      };

    case "sql_database":
    case "nosql_database":
    case "database_replica":
    case "object_storage":
      return {
        id: node.id,
        kind: "database",
        label: node.label,
        maxConcurrency: Math.max(
          1,
          cfg.connectionPoolSize ?? cfg.maxConcurrency ?? (kind === "nosql_database" ? 28 : 12),
        ),
        maxQueueDepth: Math.max(0, cfg.maxQueueDepth ?? 120),
        processingLatency: buildLatencyDistribution(
          cfg,
          kind === "nosql_database" ? 8 : kind === "object_storage" ? 32 : 14,
        ),
        writeRatio: cfg.writeRatio,
        writeLatency:
          cfg.writeLatencyMs !== undefined
            ? { kind: "constant", valueMs: Math.max(1, cfg.writeLatencyMs) }
            : undefined,
        connectionPoolSize: cfg.connectionPoolSize,
        replicaLagMs:
          kind === "database_replica" ? (cfg.replicaLagMs ?? 180) : cfg.replicaLagMs,
        isTerminal: cfg.isTerminal ?? (kind === "database_replica" ? true : undefined),
      };

    case "message_broker":
      return {
        id: node.id,
        kind: "message_queue",
        label: node.label,
        maxConcurrency: Math.max(1, cfg.maxConcurrency ?? 24),
        maxQueueDepth: Math.max(0, cfg.maxQueueDepth ?? 500),
        processingLatency: buildLatencyDistribution(cfg, 5),
        strategy: cfg.strategy as LoadBalancingStrategy | undefined,
        partitionCount: cfg.partitionCount ?? 4,
        consumerCount: cfg.consumerCount ?? 2,
        deliverySemantics: cfg.deliverySemantics ?? "at_least_once",
        maxDeliveryAttempts: cfg.maxDeliveryAttempts ?? 3,
        dlqEnabled: cfg.dlqEnabled ?? true,
      };

    case "worker":
      return {
        id: node.id,
        kind: "worker",
        label: node.label,
        maxConcurrency: Math.max(1, cfg.maxConcurrency ?? 8),
        maxQueueDepth: Math.max(0, cfg.maxQueueDepth ?? 128),
        processingLatency: buildLatencyDistribution(cfg, 35),
        weight: cfg.weight ?? 1,
      };

    case "external_service":
      return {
        id: node.id,
        kind: "external_service",
        label: node.label,
        maxConcurrency: Math.max(1, cfg.maxConcurrency ?? 20),
        maxQueueDepth: Math.max(0, cfg.maxQueueDepth ?? 64),
        processingLatency: buildLatencyDistribution(cfg, 45),
        failureProbability: cfg.failureProbability ?? 0.05,
        isTerminal: cfg.isTerminal ?? true,
      };
  }
}

export function compileArchitectureToSimulationConfig(
  doc: ArchitectureDocument,
  options?: { readonly seed?: number | string },
): CompiledPlaygroundSimulation {
  const nodes: NodeDefinition[] = doc.nodes.map(compileNodeDefinition);
  const clientNodeIds = nodes
    .filter((n) => n.kind === "client")
    .map((n) => n.id);

  const connections: NetworkConnectionDefinition[] = doc.connections.map((conn) => ({
    id: conn.id,
    sourceId: conn.sourceId,
    targetId: conn.targetId,
    baseLatencyMs: Math.max(0, conn.baseLatencyMs ?? 5),
    jitterMs: conn.jitterMs,
    maxInFlight: conn.maxInFlight,
    packetLossRate: conn.packetLossRate,
    weight: conn.weight,
    enabled: conn.enabled ?? true,
  }));

  const faults: ScheduledFault[] = [];
  const nodeIds = new Set(nodes.map((n) => n.id));
  const edgeIds = new Set(connections.map((c) => c.id));

  for (const f of doc.faults ?? []) {
    let action: FaultAction | null = null;
    if (f.kind === "node_crash" && nodeIds.has(f.targetId)) {
      action = { type: "NODE_CRASH", nodeId: f.targetId };
    } else if (f.kind === "link_partition" && edgeIds.has(f.targetId)) {
      action = { type: "LINK_PARTITION", edgeId: f.targetId };
    } else if (f.kind === "packet_drop" && edgeIds.has(f.targetId)) {
      action = {
        type: "PACKET_LOSS",
        edgeId: f.targetId,
        dropRate: Math.min(1, Math.max(0, f.magnitude ?? 0.25)),
      };
    } else if (f.kind === "latency_spike" && nodeIds.has(f.targetId)) {
      action = {
        type: "LATENCY_SPIKE",
        targetType: "node",
        targetId: f.targetId,
        multiplier: Math.max(1, f.magnitude ?? 4),
      };
    } else if (f.kind === "traffic_burst" && nodeIds.has(f.targetId)) {
      action = {
        type: "TRAFFIC_MULTIPLIER",
        nodeId: f.targetId,
        multiplier: Math.max(0.1, f.magnitude ?? 2),
      };
    }
    if (action) {
      faults.push({ id: f.id, triggerAtMs: f.startAtMs, action });
    }
  }

  return {
    clientNodeIds,
    config: {
      seed: options?.seed ?? doc.simulationConfig?.seed ?? 4201,
      topology: { nodes, connections },
      faults: faults.length > 0 ? faults : undefined,
      maxEventQueueSize: 200_000,
      maxLatencySamples: 10_000,
      maxRecentTraces: 60,
    },
  };
}

/**
 * Runs a bounded deterministic SimulationEngine benchmark for apples-to-apples
 * baseline vs modified architecture comparison.
 */
export function runDeterministicBenchmark(
  doc: ArchitectureDocument,
  options?: { readonly seed?: number | string; readonly durationMs?: number },
): PlaygroundBenchmarkResult {
  const durationMs = Math.max(1000, Math.min(15_000, options?.durationMs ?? 5000));
  const compiled = compileArchitectureToSimulationConfig(doc, {
    seed: options?.seed,
  });
  const engine = new SimulationEngine(compiled.config);
  const snapshot = engine.runUntil(durationMs);

  let peakNodeUtilization = 0;
  let bottleneckNodeId: string | null = null;
  for (const node of Object.values(snapshot.nodes)) {
    if (node.modeledUtilization > peakNodeUtilization) {
      peakNodeUtilization = node.modeledUtilization;
      bottleneckNodeId = node.id;
    }
  }

  return {
    seed: snapshot.seed,
    durationMs,
    incomingRps: snapshot.metrics.incomingRps,
    completedRps: snapshot.metrics.completedRps,
    averageLatencyMs: snapshot.metrics.averageLatencyMs,
    p50LatencyMs: snapshot.metrics.p50LatencyMs,
    p95LatencyMs: snapshot.metrics.p95LatencyMs,
    p99LatencyMs: snapshot.metrics.p99LatencyMs,
    errorRate: snapshot.metrics.errorRate,
    totalRequests: snapshot.metrics.totalRequests,
    successfulRequests: snapshot.metrics.successfulRequests,
    failedRequests: snapshot.metrics.failedRequests,
    rejectedRequests: snapshot.metrics.rejectedRequests,
    timeoutCount: snapshot.metrics.timeoutCount,
    peakNodeUtilization,
    bottleneckNodeId,
  };
}

/**
 * Analyzes live SimulationSnapshot to surface bottlenecks & failure propagation chains.
 */
export function analyzeBottlenecksAndPropagation(
  snapshot: SimulationSnapshot | null,
  doc: ArchitectureDocument,
): BottleneckAnalysisReport {
  if (!snapshot) {
    return {
      saturatedNodes: [],
      failedNodes: [],
      openCircuitBreakers: [],
      propagationChains: [],
    };
  }

  const saturatedNodes: Array<BottleneckAnalysisReport["saturatedNodes"][number]> = [];
  const failedNodes: Array<BottleneckAnalysisReport["failedNodes"][number]> = [];
  const openCircuitBreakers: Array<
    BottleneckAnalysisReport["openCircuitBreakers"][number]
  > = [];

  for (const node of Object.values(snapshot.nodes)) {
    if (node.status === "failed") {
      failedNodes.push({ nodeId: node.id, label: node.label });
    }
    if (
      node.isBackpressured ||
      node.modeledUtilization >= 0.85 ||
      (node.maxQueueDepth > 0 && node.queueDepth / node.maxQueueDepth >= 0.7)
    ) {
      saturatedNodes.push({
        nodeId: node.id,
        label: node.label,
        utilization: node.modeledUtilization,
        queueDepth: node.queueDepth,
        maxQueueDepth: node.maxQueueDepth,
        isBackpressured: node.isBackpressured,
      });
    }
    if (
      node.circuitBreakerStats &&
      (node.circuitBreakerStats.state === "open" ||
        node.circuitBreakerStats.state === "half_open")
    ) {
      openCircuitBreakers.push({
        nodeId: node.id,
        label: node.label,
        state: node.circuitBreakerStats.state,
      });
    }
  }

  saturatedNodes.sort((a, b) => b.utilization - a.utilization);

  const propagationChains: Array<
    BottleneckAnalysisReport["propagationChains"][number]
  > = [];

  for (const conn of doc.connections) {
    const src = snapshot.nodes[conn.sourceId];
    const dst = snapshot.nodes[conn.targetId];
    const edge = snapshot.edges[conn.id];
    if (!src || !dst) continue;

    if (edge && !edge.enabled) {
      propagationChains.push({
        sourceNodeId: src.id,
        sourceLabel: src.label,
        targetNodeId: dst.id,
        targetLabel: dst.label,
        reason: "link_partitioned",
      });
    } else if (dst.status === "failed") {
      propagationChains.push({
        sourceNodeId: src.id,
        sourceLabel: src.label,
        targetNodeId: dst.id,
        targetLabel: dst.label,
        reason: "downstream_failed",
      });
    } else if (dst.isBackpressured || dst.modeledUtilization >= 0.9) {
      propagationChains.push({
        sourceNodeId: src.id,
        sourceLabel: src.label,
        targetNodeId: dst.id,
        targetLabel: dst.label,
        reason: "downstream_saturated",
      });
    }
  }

  return {
    saturatedNodes,
    failedNodes,
    openCircuitBreakers,
    propagationChains,
  };
}
