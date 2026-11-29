import type {
  CacheEvictionPolicy,
  CacheWritePolicy,
  LoadBalancingStrategy,
  SimulationConfig,
} from "@/engine/types";
import type {
  DesTopologyPresetKey,
  DesChallengeCriteria,
} from "@/content/schemas/lesson";
import type { SimulationSnapshot } from "@/engine/types";

export interface DesPresetRuntimeOverrides {
  readonly seed?: number | string;
  readonly rps?: number;
  readonly strategy?: LoadBalancingStrategy;
  readonly cacheEvictionPolicy?: CacheEvictionPolicy;
  readonly cacheWritePolicy?: CacheWritePolicy;
  readonly singleflightEnabled?: boolean;
  readonly penetrationFilterEnabled?: boolean;
  readonly cacheCapacity?: number;
  readonly cacheTtlMs?: number;
  readonly poolConcurrency?: number;
  readonly replicaLagMs?: number;
  readonly autoScaleReplicas?: number;
  readonly nodeBSlowdown?: boolean;
}

export interface DesPresetDisplayNodeMeta {
  readonly id: string;
  readonly label: string;
  readonly kind: "client" | "load-balancer" | "service" | "cache" | "database" | "queue";
  readonly x: number;
  readonly y: number;
}

export interface BuiltDesScenario {
  readonly presetKey: DesTopologyPresetKey;
  readonly config: SimulationConfig;
  readonly layoutNodes: ReadonlyArray<DesPresetDisplayNodeMeta>;
  readonly defaultRps: number;
  readonly defaultStrategy: LoadBalancingStrategy;
  readonly defaultEvictionPolicy: CacheEvictionPolicy;
  readonly defaultWritePolicy: CacheWritePolicy;
  readonly defaultSingleflight: boolean;
  readonly defaultPoolConcurrency: number;
  readonly defaultReplicaLagMs: number;
  readonly defaultAutoScaleReplicas: number;
}

/**
 * Deterministic factory mapping each Phase-04 DES lesson preset key to a valid
 * pure TypeScript SimulationConfig and visual layout coordinates.
 */
export function buildDesPresetScenario(
  presetKey: DesTopologyPresetKey,
  overrides: DesPresetRuntimeOverrides = {},
): BuiltDesScenario {
  const seed = overrides.seed ?? 4201;

  switch (presetKey) {
    case "client-server-baseline": {
      const rps = overrides.rps ?? 80;
      const poolConcurrency = overrides.poolConcurrency ?? 4;
      return {
        presetKey,
        defaultRps: 80,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 4,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        layoutNodes: [
          { id: "client-edge", label: "Browser Client", kind: "client", x: 16, y: 50 },
          { id: "app-origin", label: "Origin Server", kind: "service", x: 52, y: 50 },
          { id: "db-local", label: "SQL Store", kind: "database", x: 84, y: 50 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1200,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "Browser Client",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1200,
              },
              {
                id: "app-origin",
                kind: "app_server",
                label: "Origin Server",
                maxConcurrency: poolConcurrency,
                maxQueueDepth: 16,
                processingLatency: { kind: "normal", meanMs: 18, stdDevMs: 4, minMs: 8 },
              },
              {
                id: "db-local",
                kind: "database",
                label: "SQL Store",
                maxConcurrency: 4,
                maxQueueDepth: 16,
                processingLatency: { kind: "normal", meanMs: 14, stdDevMs: 3, minMs: 6 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "e1", sourceId: "client-edge", targetId: "app-origin", baseLatencyMs: 6 },
              { id: "e2", sourceId: "app-origin", targetId: "db-local", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "vertical-scaling-ceiling": {
      const rps = overrides.rps ?? 140;
      const coresConcurrency = overrides.poolConcurrency ?? 2;
      return {
        presetKey,
        defaultRps: 140,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 2,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        layoutNodes: [
          { id: "client-edge", label: "API Traffic", kind: "client", x: 16, y: 50 },
          { id: "monolith-box", label: `Single Host (${coresConcurrency} vCPU)`, kind: "service", x: 52, y: 50 },
          { id: "disk-io", label: "Local Storage", kind: "database", x: 84, y: 50 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1500,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "API Traffic",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1500,
              },
              {
                id: "monolith-box",
                kind: "app_server",
                label: `Single Host (${coresConcurrency} vCPU)`,
                maxConcurrency: coresConcurrency,
                maxQueueDepth: 12,
                processingLatency: { kind: "normal", meanMs: 28, stdDevMs: 5, minMs: 12 },
              },
              {
                id: "disk-io",
                kind: "database",
                label: "Local Storage",
                maxConcurrency: Math.max(2, coresConcurrency),
                maxQueueDepth: 20,
                processingLatency: { kind: "constant", valueMs: 10 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "e1", sourceId: "client-edge", targetId: "monolith-box", baseLatencyMs: 4 },
              { id: "e2", sourceId: "monolith-box", targetId: "disk-io", baseLatencyMs: 2 },
            ],
          },
        },
      };
    }

    case "horizontal-scaling-stateless":
    case "lb-health-failover":
    case "lb-round-robin-skew":
    case "lb-weighted-capacity":
    case "lb-least-connections-tail": {
      const strategy: LoadBalancingStrategy =
        overrides.strategy ??
        (presetKey === "lb-weighted-capacity"
          ? "weighted_round_robin"
          : presetKey === "lb-least-connections-tail"
            ? "least_connections"
            : "round_robin");
      const rps =
        overrides.rps ??
        (presetKey === "lb-least-connections-tail" ? 180 : 120);
      const nodeBSlow =
        overrides.nodeBSlowdown ??
        (presetKey === "lb-round-robin-skew" || presetKey === "lb-least-connections-tail");
      const weighted = presetKey === "lb-weighted-capacity";
      const isLeastConnTail = presetKey === "lb-least-connections-tail";
      const isRoundRobinSkew = presetKey === "lb-round-robin-skew";

      return {
        presetKey,
        defaultRps: presetKey === "lb-least-connections-tail" ? 180 : 120,
        defaultStrategy:
          presetKey === "lb-weighted-capacity"
            ? "weighted_round_robin"
            : presetKey === "lb-least-connections-tail"
              ? "least_connections"
              : "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 3,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 3,
        layoutNodes: [
          { id: "client-edge", label: "Traffic Generator", kind: "client", x: 12, y: 50 },
          { id: "lb-primary", label: "L7 Load Balancer", kind: "load-balancer", x: 38, y: 50 },
          { id: "api-1", label: weighted ? "Large Node (w=4)" : "API Node A", kind: "service", x: 74, y: 20 },
          {
            id: "api-2",
            label: nodeBSlow ? "API Node B (Slow/GC)" : "API Node B",
            kind: "service",
            x: 74,
            y: 50,
          },
          { id: "api-3", label: weighted ? "Small Node (w=1)" : "API Node C", kind: "service", x: 74, y: 80 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1800,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "Traffic Generator",
                arrivalPattern: { kind: "constant", rps },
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
                label: weighted ? "Large Node (w=4)" : "API Node A",
                maxConcurrency: weighted || isLeastConnTail ? 6 : 3,
                maxQueueDepth: 12,
                processingLatency: {
                  kind: "normal",
                  meanMs: isLeastConnTail ? 14 : 16,
                  stdDevMs: 3,
                  minMs: 8,
                },
                weight: weighted ? 4 : 2,
                isTerminal: true,
              },
              {
                id: "api-2",
                kind: "app_server",
                label: nodeBSlow ? "API Node B (Slow/GC)" : "API Node B",
                maxConcurrency: isLeastConnTail ? 1 : weighted ? 2 : 3,
                maxQueueDepth: 12,
                processingLatency: nodeBSlow
                  ? isRoundRobinSkew
                    ? { kind: "normal", meanMs: 65, stdDevMs: 8, minMs: 42 }
                    : { kind: "normal", meanMs: 165, stdDevMs: 18, minMs: 100 }
                  : { kind: "normal", meanMs: 18, stdDevMs: 3, minMs: 8 },
                weight: 1,
                isTerminal: true,
              },
              {
                id: "api-3",
                kind: "app_server",
                label: weighted ? "Small Node (w=1)" : "API Node C",
                maxConcurrency: isLeastConnTail ? 6 : weighted ? 2 : 3,
                maxQueueDepth: 12,
                processingLatency: {
                  kind: "normal",
                  meanMs: isLeastConnTail ? 14 : 18,
                  stdDevMs: 3,
                  minMs: 8,
                },
                weight: weighted ? 1 : 2,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "e1", sourceId: "client-edge", targetId: "lb-primary", baseLatencyMs: 3 },
              { id: "e2", sourceId: "lb-primary", targetId: "api-1", baseLatencyMs: 2, weight: weighted ? 4 : 2 },
              { id: "e3", sourceId: "lb-primary", targetId: "api-2", baseLatencyMs: 4, weight: 1 },
              { id: "e4", sourceId: "lb-primary", targetId: "api-3", baseLatencyMs: 2, weight: weighted ? 1 : 2 },
            ],
          },
        },
      };
    }

    case "auto-scaling-cold-start": {
      const rps = overrides.rps ?? 220;
      const replicas = Math.max(1, Math.min(4, overrides.autoScaleReplicas ?? 2));
      const nodes: DesPresetDisplayNodeMeta[] = [
        { id: "client-edge", label: "Burst Traffic", kind: "client", x: 12, y: 50 },
        { id: "lb-primary", label: "Autoscaling LB", kind: "load-balancer", x: 38, y: 50 },
      ];
      const engineNodes: SimulationConfig["topology"]["nodes"][number][] = [
        {
          id: "client-edge",
          kind: "client",
          label: "Burst Traffic",
          arrivalPattern: { kind: "constant", rps },
          requestTimeoutMs: 1600,
        },
        {
          id: "lb-primary",
          kind: "load_balancer",
          label: "Autoscaling LB",
          strategy: overrides.strategy ?? "least_connections",
          healthCheck: { enabled: true, intervalMs: 200, unhealthyThreshold: 2, healthyThreshold: 2 },
        },
      ];
      const connections: SimulationConfig["topology"]["connections"][number][] = [
        { id: "e-in", sourceId: "client-edge", targetId: "lb-primary", baseLatencyMs: 3 },
      ];

      for (let i = 1; i <= replicas; i += 1) {
        const id = `api-${i}`;
        const yPositions = [18, 40, 62, 84];
        nodes.push({ id, label: `Replica ${i}`, kind: "service", x: 74, y: yPositions[i - 1] ?? 50 });
        engineNodes.push({
          id,
          kind: "app_server",
          label: `Replica ${i}`,
          maxConcurrency: 2,
          maxQueueDepth: 8,
          processingLatency: { kind: "normal", meanMs: 32, stdDevMs: 4, minMs: 16 },
          isTerminal: true,
        });
        connections.push({ id: `e-${i}`, sourceId: "lb-primary", targetId: id, baseLatencyMs: 3 });
      }

      return {
        presetKey,
        defaultRps: 220,
        defaultStrategy: "least_connections",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 3,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 2,
        layoutNodes: nodes,
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1600,
          topology: { nodes: engineNodes, connections },
        },
      };
    }

    case "cache-fundamentals-read":
    case "cache-aside-pattern":
    case "read-through-inline":
    case "write-through-sync":
    case "write-back-buffered":
    case "cache-ttl-invalidation":
    case "cache-lru-vs-lfu":
    case "cache-stampede-penetration": {
      const rps = overrides.rps ?? (presetKey === "cache-stampede-penetration" ? 320 : 180);
      const evictionPolicy: CacheEvictionPolicy =
        overrides.cacheEvictionPolicy ??
        (presetKey === "cache-lru-vs-lfu" ? "lru" : "lru");
      const writePolicy: CacheWritePolicy =
        overrides.cacheWritePolicy ??
        (presetKey === "write-through-sync"
          ? "write_through"
          : presetKey === "write-back-buffered"
            ? "write_back"
            : presetKey === "read-through-inline"
              ? "read_through"
              : "cache_aside");
      const capacity =
        overrides.cacheCapacity ??
        (presetKey === "cache-lru-vs-lfu" ? 16 : presetKey === "cache-ttl-invalidation" ? 24 : 32);
      const ttlMs =
        overrides.cacheTtlMs ??
        (presetKey === "cache-ttl-invalidation" || presetKey === "cache-stampede-penetration" ? 1200 : 8000);
      const singleflightEnabled = overrides.singleflightEnabled ?? false;
      const penetrationFilterEnabled = overrides.penetrationFilterEnabled ?? false;

      return {
        presetKey,
        defaultRps: presetKey === "cache-stampede-penetration" ? 320 : 180,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: evictionPolicy,
        defaultWritePolicy: writePolicy,
        defaultSingleflight: singleflightEnabled,
        defaultPoolConcurrency: 4,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        layoutNodes: [
          { id: "client-read", label: "Client Requests", kind: "client", x: 12, y: 50 },
          { id: "app-tier", label: "App Server", kind: "service", x: 38, y: 50 },
          { id: "redis-cache", label: "Cache Node", kind: "cache", x: 64, y: 28 },
          { id: "pg-primary", label: "Origin DB", kind: "database", x: 86, y: 66 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1800,
          topology: {
            nodes: [
              {
                id: "client-read",
                kind: "client",
                label: "Client Requests",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1800,
              },
              {
                id: "app-tier",
                kind: "app_server",
                label: "App Server",
                maxConcurrency: 16,
                maxQueueDepth: 64,
                processingLatency: { kind: "constant", valueMs: 3 },
              },
              {
                id: "redis-cache",
                kind: "cache",
                label: "Cache Node",
                hitRate: 0.85,
                hitLatency: { kind: "constant", valueMs: 2 },
                missLatency: {
                  kind: "constant",
                  valueMs: presetKey === "cache-stampede-penetration" ? 22 : 4,
                },
                missTargetNodeId: "pg-primary",
                capacity,
                ttlMs,
                evictionPolicy,
                writePolicy,
                singleflightEnabled,
                penetrationFilterEnabled,
                keySpaceSize:
                  presetKey === "cache-lru-vs-lfu"
                    ? 48
                    : presetKey === "cache-stampede-penetration"
                      ? 20
                      : 36,
                hotKeyFraction: presetKey === "cache-lru-vs-lfu" ? 0.65 : 0.85,
              },
              {
                id: "pg-primary",
                kind: "database",
                label: "Origin DB",
                maxConcurrency: 4,
                maxQueueDepth: 16,
                processingLatency: { kind: "normal", meanMs: 42, stdDevMs: 8, minMs: 22 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "c1", sourceId: "client-read", targetId: "app-tier", baseLatencyMs: 3 },
              { id: "c2", sourceId: "app-tier", targetId: "redis-cache", baseLatencyMs: 2 },
              { id: "c3", sourceId: "redis-cache", targetId: "pg-primary", baseLatencyMs: 6 },
            ],
          },
        },
      };
    }

    case "db-connection-pooling": {
      const rps = overrides.rps ?? 140;
      const poolConcurrency = overrides.poolConcurrency ?? 4;
      return {
        presetKey,
        defaultRps: 140,
        defaultStrategy: "least_connections",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 4,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        layoutNodes: [
          { id: "client-edge", label: "App Traffic", kind: "client", x: 12, y: 50 },
          { id: "app-pool", label: "App Workers + Pooler", kind: "service", x: 44, y: 50 },
          { id: "pg-primary", label: `PostgreSQL (${poolConcurrency} Conns)`, kind: "database", x: 80, y: 50 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1400,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "App Traffic",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1400,
              },
              {
                id: "app-pool",
                kind: "app_server",
                label: "App Workers + Pooler",
                maxConcurrency: 32,
                maxQueueDepth: 64,
                processingLatency: { kind: "constant", valueMs: 4 },
              },
              {
                id: "pg-primary",
                kind: "database",
                label: `PostgreSQL (${poolConcurrency} Conns)`,
                maxConcurrency: poolConcurrency,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 32, stdDevMs: 6, minMs: 15 },
                connectionPoolSize: poolConcurrency,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "p1", sourceId: "client-edge", targetId: "app-pool", baseLatencyMs: 3 },
              { id: "p2", sourceId: "app-pool", targetId: "pg-primary", baseLatencyMs: 2 },
            ],
          },
        },
      };
    }

    case "db-read-replicas-lag": {
      const rps = overrides.rps ?? 180;
      const replicaLagMs = overrides.replicaLagMs ?? 240;
      return {
        presetKey,
        defaultRps: 180,
        defaultStrategy: overrides.strategy ?? "weighted_round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 6,
        defaultReplicaLagMs: 240,
        defaultAutoScaleReplicas: 2,
        layoutNodes: [
          { id: "client-edge", label: "Read/Write Mix", kind: "client", x: 12, y: 50 },
          { id: "lb-db", label: "Read/Write Router", kind: "load-balancer", x: 38, y: 50 },
          { id: "pg-primary", label: "Primary DB (R/W)", kind: "database", x: 74, y: 28 },
          { id: "pg-replica", label: `Read Replica (${replicaLagMs}ms lag)`, kind: "database", x: 74, y: 72 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 1600,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "Read/Write Mix",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1600,
              },
              {
                id: "lb-db",
                kind: "load_balancer",
                label: "Read/Write Router",
                strategy: overrides.strategy ?? "weighted_round_robin",
              },
              {
                id: "pg-primary",
                kind: "database",
                label: "Primary DB (R/W)",
                maxConcurrency: 4,
                maxQueueDepth: 20,
                processingLatency: { kind: "normal", meanMs: 22, stdDevMs: 4, minMs: 10 },
                weight: 1,
                isTerminal: true,
              },
              {
                id: "pg-replica",
                kind: "database",
                label: `Read Replica (${replicaLagMs}ms lag)`,
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 14, stdDevMs: 3, minMs: 6 },
                replicaLagMs,
                weight: 3,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "d1", sourceId: "client-edge", targetId: "lb-db", baseLatencyMs: 3 },
              { id: "d2", sourceId: "lb-db", targetId: "pg-primary", baseLatencyMs: 4, weight: 1 },
              { id: "d3", sourceId: "lb-db", targetId: "pg-replica", baseLatencyMs: 4, weight: 3 },
            ],
          },
        },
      };
    }
  }
}

export interface ChallengeEvaluationResult {
  readonly passed: boolean;
  readonly checks: ReadonlyArray<{
    readonly label: string;
    readonly actual: string;
    readonly passed: boolean;
  }>;
}

/**
 * Deterministic objective evaluator comparing live DES snapshot & active controls against
 * a lesson's declarative DesChallengeCriteria.
 */
export function evaluateDesChallenge(
  snapshot: SimulationSnapshot | null,
  criteria: DesChallengeCriteria,
  activeControls: {
    readonly strategy?: LoadBalancingStrategy;
    readonly evictionPolicy?: CacheEvictionPolicy;
    readonly writePolicy?: CacheWritePolicy;
    readonly singleflightEnabled?: boolean;
  } = {},
): ChallengeEvaluationResult {
  if (!snapshot) {
    return {
      passed: false,
      checks: [
        {
          label: `Settle at least ${criteria.minSettledRequests} requests`,
          actual: "0 settled",
          passed: false,
        },
      ],
    };
  }

  const m = snapshot.metrics;
  const settled = m.successfulRequests + m.failedRequests + m.rejectedRequests + m.timeoutCount;
  const checks: { readonly label: string; readonly actual: string; readonly passed: boolean }[] = [
    {
      label: `Settle >= ${criteria.minSettledRequests} requests`,
      actual: `${settled} settled`,
      passed: settled >= criteria.minSettledRequests,
    },
  ];

  if (criteria.maxP95LatencyMs !== undefined) {
    checks.push({
      label: `p95 <= ${criteria.maxP95LatencyMs}ms`,
      actual: `${m.p95LatencyMs.toFixed(1)}ms`,
      passed: m.successfulRequests > 0 && m.p95LatencyMs <= criteria.maxP95LatencyMs,
    });
  }

  if (criteria.maxP99LatencyMs !== undefined) {
    checks.push({
      label: `p99 <= ${criteria.maxP99LatencyMs}ms`,
      actual: `${m.p99LatencyMs.toFixed(1)}ms`,
      passed: m.successfulRequests > 0 && m.p99LatencyMs <= criteria.maxP99LatencyMs,
    });
  }

  if (criteria.maxErrorRate !== undefined) {
    checks.push({
      label: `Error rate <= ${(criteria.maxErrorRate * 100).toFixed(1)}%`,
      actual: `${(m.errorRate * 100).toFixed(2)}%`,
      passed: m.errorRate <= criteria.maxErrorRate,
    });
  }

  if (criteria.maxQueueDepth !== undefined) {
    checks.push({
      label: `Queue depth <= ${criteria.maxQueueDepth}`,
      actual: `${m.queueDepth}`,
      passed: m.queueDepth <= criteria.maxQueueDepth,
    });
  }

  if (criteria.minCacheHitRatio !== undefined) {
    const cacheNode = Object.values(snapshot.nodes).find((n) => n.kind === "cache");
    const hitRatio = cacheNode?.cacheStats?.hitRatio ?? 0;
    checks.push({
      label: `Cache hit ratio >= ${Math.round(criteria.minCacheHitRatio * 100)}%`,
      actual: `${Math.round(hitRatio * 100)}%`,
      passed: hitRatio >= criteria.minCacheHitRatio,
    });
  }

  if (criteria.maxStaleReads !== undefined) {
    const replicaNodes = Object.values(snapshot.nodes).filter(
      (n) => n.replicaStats !== undefined,
    );
    const stale = replicaNodes.reduce(
      (sum, node) => sum + (node.replicaStats?.staleReads ?? 0),
      0,
    );
    checks.push({
      label: `Stale replica reads <= ${criteria.maxStaleReads}`,
      actual: `${stale} stale`,
      passed: stale <= criteria.maxStaleReads,
    });
  }

  if (criteria.requiredStrategy !== undefined) {
    checks.push({
      label: `Routing strategy = ${criteria.requiredStrategy}`,
      actual: activeControls.strategy ?? "unset",
      passed: activeControls.strategy === criteria.requiredStrategy,
    });
  }

  if (criteria.requiredControlMatch) {
    for (const [key, expected] of Object.entries(criteria.requiredControlMatch)) {
      const actualVal = (activeControls as Record<string, unknown>)[key];
      checks.push({
        label: `Config ${key} = ${String(expected)}`,
        actual: String(actualVal ?? "unset"),
        passed: actualVal === expected,
      });
    }
  }

  return {
    passed: checks.every((c) => c.passed),
    checks,
  };
}
