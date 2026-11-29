import { SimulationEngine } from "../engine";
import type {
  ArrivalPattern,
  HealthCheckConfig,
  LatencyDistribution,
  LoadBalancingStrategy,
  NodeSnapshot,
  ScheduledFault,
  SimulationConfig,
  SimulationMetricsSummary,
  SimulationSnapshot,
} from "../types";

export interface LoadBalancingScenarioOptions {
  readonly seed?: number | string;
  readonly strategy?: LoadBalancingStrategy;
  readonly arrivalPattern?: ArrivalPattern;
  readonly requestTimeoutMs?: number;
  readonly maxConcurrencyPerServer?: number;
  readonly maxQueueDepthPerServer?: number;
  readonly serverLatenciesMs?: readonly [LatencyDistribution, LatencyDistribution, LatencyDistribution];
  readonly serverWeights?: readonly [number, number, number];
  readonly healthCheck?: HealthCheckConfig;
  readonly networkLatencyMs?: number;
  readonly faults?: ReadonlyArray<ScheduledFault>;
}

export interface LoadBalancingRunReport {
  readonly label: string;
  readonly strategy: LoadBalancingStrategy;
  readonly durationMs: number;
  readonly seed: number | string;
  readonly metrics: SimulationMetricsSummary;
  readonly perServerStats: ReadonlyArray<{
    readonly id: string;
    readonly status: NodeSnapshot["status"];
    readonly processedCount: number;
    readonly rejectedCount: number;
    readonly failedCount: number;
    readonly modeledUtilization: number;
  }>;
  readonly snapshot: SimulationSnapshot;
}

/**
 * Creates a deterministic Load Balancing topology configuration:
 *   1 Client -> 1 Load Balancer -> 3 Application Servers (app-1, app-2, app-3)
 */
export function createLoadBalancingScenario(
  options: LoadBalancingScenarioOptions = {},
): SimulationConfig {
  const [lat1, lat2, lat3] = options.serverLatenciesMs ?? [
    { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
    { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
    { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
  ];
  const [w1, w2, w3] = options.serverWeights ?? [1, 1, 1];
  const maxConcurrency = options.maxConcurrencyPerServer ?? 4;
  const maxQueueDepth = options.maxQueueDepthPerServer ?? 16;
  const netLatency = options.networkLatencyMs ?? 3;

  return {
    seed: options.seed ?? "lb-demo-seed-42",
    metricsWindowMs: 5000,
    defaultRequestTimeoutMs: options.requestTimeoutMs ?? 2000,
    faults: options.faults,
    topology: {
      nodes: [
        {
          id: "client",
          kind: "client",
          label: "Traffic Generator",
          arrivalPattern: options.arrivalPattern ?? { kind: "constant", rps: 120 },
          requestTimeoutMs: options.requestTimeoutMs ?? 2000,
        },
        {
          id: "lb",
          kind: "load_balancer",
          label: "Edge Load Balancer",
          strategy: options.strategy ?? "round_robin",
          healthCheck: options.healthCheck,
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App Server 1",
          maxConcurrency,
          maxQueueDepth,
          processingLatency: lat1,
          weight: w1,
        },
        {
          id: "app-2",
          kind: "app_server",
          label: "App Server 2",
          maxConcurrency,
          maxQueueDepth,
          processingLatency: lat2,
          weight: w2,
        },
        {
          id: "app-3",
          kind: "app_server",
          label: "App Server 3",
          maxConcurrency,
          maxQueueDepth,
          processingLatency: lat3,
          weight: w3,
        },
      ],
      connections: [
        {
          id: "edge-client-lb",
          sourceId: "client",
          targetId: "lb",
          baseLatencyMs: netLatency,
        },
        {
          id: "edge-lb-app1",
          sourceId: "lb",
          targetId: "app-1",
          baseLatencyMs: netLatency,
          weight: w1,
        },
        {
          id: "edge-lb-app2",
          sourceId: "lb",
          targetId: "app-2",
          baseLatencyMs: netLatency,
          weight: w2,
        },
        {
          id: "edge-lb-app3",
          sourceId: "lb",
          targetId: "app-3",
          baseLatencyMs: netLatency,
          weight: w3,
        },
      ],
    },
  };
}

export function runLoadBalancingScenario(
  label: string,
  options: LoadBalancingScenarioOptions,
  durationMs = 10_000,
): LoadBalancingRunReport {
  const config = createLoadBalancingScenario(options);
  const engine = new SimulationEngine(config);
  const snapshot = engine.runUntil(durationMs);

  const serverIds = ["app-1", "app-2", "app-3"] as const;
  const perServerStats = serverIds.map((id) => {
    const node = snapshot.nodes[id];
    return {
      id,
      status: node?.status ?? "failed",
      processedCount: node?.processedCount ?? 0,
      rejectedCount: node?.rejectedCount ?? 0,
      failedCount: node?.failedCount ?? 0,
      modeledUtilization: node?.modeledUtilization ?? 0,
    };
  });

  return {
    label,
    strategy: options.strategy ?? "round_robin",
    durationMs,
    seed: config.seed,
    metrics: snapshot.metrics,
    perServerStats,
    snapshot,
  };
}

/**
 * Executes all 4 headless Phase 02 demonstration scenarios:
 * 1. Normal healthy traffic
 * 2. Overload inducing bounded queue overflow rejections
 * 3. Unequal server performance (Round Robin vs Least Connections comparison)
 * 4. Node failure and health-checked recovery
 */
export function runLoadBalancingDemonstrationSuite(): ReadonlyArray<LoadBalancingRunReport> {
  const normal = runLoadBalancingScenario(
    "1. Normal Traffic (120 RPS, Round Robin, Balanced Cluster)",
    {
      seed: "lb-normal-1",
      strategy: "round_robin",
      arrivalPattern: { kind: "constant", rps: 120 },
      maxConcurrencyPerServer: 4,
      maxQueueDepthPerServer: 16,
      serverLatenciesMs: [
        { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
        { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
        { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
      ],
    },
    10_000,
  );

  const overload = runLoadBalancingScenario(
    "2. Overload Traffic (900 RPS, Bounded Queues Saturating)",
    {
      seed: "lb-overload-2",
      strategy: "round_robin",
      arrivalPattern: { kind: "constant", rps: 900 },
      maxConcurrencyPerServer: 2,
      maxQueueDepthPerServer: 6,
      requestTimeoutMs: 1000,
      serverLatenciesMs: [
        { kind: "constant", valueMs: 25 },
        { kind: "constant", valueMs: 25 },
        { kind: "constant", valueMs: 25 },
      ],
    },
    5_000,
  );

  const unequalRoundRobin = runLoadBalancingScenario(
    "3a. Unequal Server Performance (app-3 degraded 120ms, Round Robin)",
    {
      seed: "lb-unequal-3",
      strategy: "round_robin",
      arrivalPattern: { kind: "constant", rps: 120 },
      maxConcurrencyPerServer: 2,
      maxQueueDepthPerServer: 8,
      requestTimeoutMs: 1200,
      serverLatenciesMs: [
        { kind: "constant", valueMs: 15 },
        { kind: "constant", valueMs: 15 },
        { kind: "constant", valueMs: 120 },
      ],
    },
    6_000,
  );

  const unequalLeastConnections = runLoadBalancingScenario(
    "3b. Unequal Server Performance (app-3 degraded 120ms, Least Connections)",
    {
      seed: "lb-unequal-3",
      strategy: "least_connections",
      arrivalPattern: { kind: "constant", rps: 120 },
      maxConcurrencyPerServer: 2,
      maxQueueDepthPerServer: 8,
      requestTimeoutMs: 1200,
      serverLatenciesMs: [
        { kind: "constant", valueMs: 15 },
        { kind: "constant", valueMs: 15 },
        { kind: "constant", valueMs: 120 },
      ],
    },
    6_000,
  );

  const nodeFailure = runLoadBalancingScenario(
    "4. Node Failure & Recovery (app-2 crashes at 2s, recovers at 6s)",
    {
      seed: "lb-failure-4",
      strategy: "round_robin",
      arrivalPattern: { kind: "constant", rps: 120 },
      maxConcurrencyPerServer: 4,
      maxQueueDepthPerServer: 16,
      healthCheck: {
        enabled: true,
        intervalMs: 250,
        unhealthyThreshold: 2,
        healthyThreshold: 2,
      },
      faults: [
        {
          id: "crash-app-2",
          triggerAtMs: 2000,
          action: { type: "NODE_CRASH", nodeId: "app-2" },
        },
        {
          id: "recover-app-2",
          triggerAtMs: 6000,
          action: { type: "NODE_RECOVER", nodeId: "app-2" },
        },
      ],
    },
    10_000,
  );

  return [
    normal,
    overload,
    unequalRoundRobin,
    unequalLeastConnections,
    nodeFailure,
  ];
}
