import type {
  LoadBalancingStrategy,
  SimulationConfig,
} from "@/engine/types";

export interface LoadBalancerLabRuntimeParams {
  readonly seed?: number | string;
  readonly baseRps?: number;
  readonly strategy?: LoadBalancingStrategy;
  readonly nodeBSlowdown?: boolean;
}

export const LOAD_BALANCER_BASE_RPS = 120;

/**
 * Builds the Phase 02 SimulationConfig for `/labs/load-balancer-tail-latency`,
 * aligning node IDs and labels with curriculum fixture metadata (`client-edge`,
 * `lb-primary`, `api-1`, `api-2`, `api-3`).
 */
export function buildLoadBalancerLabSimulationConfig(
  params: LoadBalancerLabRuntimeParams = {},
): SimulationConfig {
  const strategy = params.strategy ?? "round_robin";
  const baseRps = params.baseRps ?? LOAD_BALANCER_BASE_RPS;
  const nodeBSlowdown = params.nodeBSlowdown ?? true;

  return {
    seed: params.seed ?? 4201,
    metricsWindowMs: 5000,
    defaultRequestTimeoutMs: 1800,
    maxSnapshotPackets: 500,
    topology: {
      nodes: [
        {
          id: "client-edge",
          kind: "client",
          label: "Traffic Generator",
          arrivalPattern: { kind: "constant", rps: baseRps },
          requestTimeoutMs: 1800,
        },
        {
          id: "lb-primary",
          kind: "load_balancer",
          label: "L7 Load Balancer",
          strategy,
          healthCheck: {
            enabled: true,
            intervalMs: 250,
            unhealthyThreshold: 2,
            healthyThreshold: 2,
          },
        },
        {
          id: "api-1",
          kind: "app_server",
          label: "API Node A",
          maxConcurrency: 3,
          maxQueueDepth: 12,
          processingLatency: { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
          weight: 2,
        },
        {
          id: "api-2",
          kind: "app_server",
          label: "API Node B (GC Pause)",
          maxConcurrency: 3,
          maxQueueDepth: 12,
          processingLatency: nodeBSlowdown
            ? { kind: "normal", meanMs: 115, stdDevMs: 18, minMs: 65 }
            : { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
          weight: 1,
        },
        {
          id: "api-3",
          kind: "app_server",
          label: "API Node C",
          maxConcurrency: 3,
          maxQueueDepth: 12,
          processingLatency: { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
          weight: 2,
        },
      ],
      connections: [
        {
          id: "e1",
          sourceId: "client-edge",
          targetId: "lb-primary",
          baseLatencyMs: 3,
        },
        {
          id: "e2",
          sourceId: "lb-primary",
          targetId: "api-1",
          baseLatencyMs: 2,
          weight: 2,
        },
        {
          id: "e3",
          sourceId: "lb-primary",
          targetId: "api-2",
          baseLatencyMs: 4,
          weight: 1,
        },
        {
          id: "e4",
          sourceId: "lb-primary",
          targetId: "api-3",
          baseLatencyMs: 2,
          weight: 2,
        },
      ],
    },
  };
}
