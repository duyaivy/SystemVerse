import type {
  CacheEvictionPolicy,
  CacheWritePolicy,
  LoadBalancingStrategy,
  RateLimitConfig,
  RetryBackoffStrategy,
  SimulationConfig,
} from "@/engine/types";
import type {
  DesTopologyPresetKey,
  DesChallengeCriteria,
} from "@/content/schemas/lesson";
import type { SimulationSnapshot } from "@/engine/types";

export type RateLimitStrategyKind = RateLimitConfig["strategy"];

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
  // Phase 05 overrides
  readonly rateLimitStrategy?: RateLimitStrategyKind;
  readonly retriesEnabled?: boolean;
  readonly backoffStrategy?: RetryBackoffStrategy;
  readonly circuitBreakerEnabled?: boolean;
  readonly idempotencyEnabled?: boolean;
  readonly loadSheddingEnabled?: boolean;
  readonly bulkheadEnabled?: boolean;
  readonly dlqEnabled?: boolean;
  readonly downstreamFailureEnabled?: boolean;
  readonly linkPartitioned?: boolean;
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
  readonly defaultRateLimitStrategy?: RateLimitStrategyKind;
  readonly defaultRetriesEnabled?: boolean;
  readonly defaultBackoffStrategy?: RetryBackoffStrategy;
  readonly defaultCircuitBreakerEnabled?: boolean;
  readonly defaultIdempotencyEnabled?: boolean;
  readonly defaultLoadSheddingEnabled?: boolean;
  readonly defaultBulkheadEnabled?: boolean;
  readonly defaultDlqEnabled?: boolean;
  readonly defaultDownstreamFailureEnabled?: boolean;
  readonly defaultLinkPartitioned?: boolean;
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
                    ? { kind: "normal", meanMs: 92, stdDevMs: 8, minMs: 55 }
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
                processingLatency:
                  presetKey === "cache-fundamentals-read"
                    ? { kind: "normal", meanMs: 32, stdDevMs: 5, minMs: 18 }
                    : { kind: "normal", meanMs: 42, stdDevMs: 8, minMs: 22 },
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

    case "mq-fundamentals-load-leveling": {
      const rps = overrides.rps ?? 160;
      const poolConcurrency = overrides.poolConcurrency ?? 4;
      return {
        presetKey,
        defaultRps: 160,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 4,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        layoutNodes: [
          { id: "client-edge", label: "Order Producers", kind: "client", x: 10, y: 50 },
          { id: "order-queue", label: "Order Queue", kind: "queue", x: 38, y: 50 },
          { id: "worker-pool", label: `Consumer Workers (${poolConcurrency})`, kind: "service", x: 66, y: 50 },
          { id: "db-orders", label: "Orders DB", kind: "database", x: 90, y: 50 },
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
                label: "Order Producers",
                arrivalPattern: {
                  kind: "burst",
                  baseRps: Math.max(20, Math.round(rps * 0.6)),
                  burstRps: Math.round(rps * 1.5),
                  burstEveryMs: 900,
                  burstDurationMs: 250,
                },
                requestTimeoutMs: 1800,
              },
              {
                id: "order-queue",
                kind: "message_queue",
                label: "Order Queue",
                maxConcurrency: 12,
                maxQueueDepth: 64,
                processingLatency: { kind: "constant", valueMs: 3 },
              },
              {
                id: "worker-pool",
                kind: "worker",
                label: `Consumer Workers (${poolConcurrency})`,
                maxConcurrency: poolConcurrency,
                maxQueueDepth: 32,
                processingLatency: { kind: "normal", meanMs: 24, stdDevMs: 4, minMs: 12 },
              },
              {
                id: "db-orders",
                kind: "database",
                label: "Orders DB",
                maxConcurrency: 8,
                maxQueueDepth: 32,
                processingLatency: { kind: "normal", meanMs: 10, stdDevMs: 2, minMs: 5 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "mq1", sourceId: "client-edge", targetId: "order-queue", baseLatencyMs: 3 },
              { id: "mq2", sourceId: "order-queue", targetId: "worker-pool", baseLatencyMs: 2 },
              { id: "mq3", sourceId: "worker-pool", targetId: "db-orders", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "mq-producer-consumer-backpressure": {
      const rps = overrides.rps ?? 160;
      const poolConcurrency = overrides.poolConcurrency ?? 2;
      const slowConsumers = overrides.nodeBSlowdown ?? false;
      return {
        presetKey,
        defaultRps: 160,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 2,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        layoutNodes: [
          { id: "client-edge", label: "Fast Producers", kind: "client", x: 12, y: 50 },
          { id: "bounded-queue", label: "Bounded Buffer (16)", kind: "queue", x: 40, y: 50 },
          { id: "consumer-pool", label: `Consumers (${poolConcurrency})`, kind: "service", x: 68, y: 50 },
          { id: "sink-db", label: "Storage Sink", kind: "database", x: 90, y: 50 },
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
                label: "Fast Producers",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1600,
              },
              {
                id: "bounded-queue",
                kind: "message_queue",
                label: "Bounded Buffer (16)",
                maxConcurrency: 4,
                maxQueueDepth: 16,
                processingLatency: { kind: "constant", valueMs: 3 },
              },
              {
                id: "consumer-pool",
                kind: "worker",
                label: `Consumers (${poolConcurrency})`,
                maxConcurrency: poolConcurrency,
                maxQueueDepth: 12,
                processingLatency: {
                  kind: "normal",
                  meanMs: slowConsumers ? 55 : 22,
                  stdDevMs: 4,
                  minMs: 10,
                },
              },
              {
                id: "sink-db",
                kind: "database",
                label: "Storage Sink",
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "constant", valueMs: 6 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "pc1", sourceId: "client-edge", targetId: "bounded-queue", baseLatencyMs: 3 },
              { id: "pc2", sourceId: "bounded-queue", targetId: "consumer-pool", baseLatencyMs: 2 },
              { id: "pc3", sourceId: "consumer-pool", targetId: "sink-db", baseLatencyMs: 2 },
            ],
          },
        },
      };
    }

    case "mq-dlq-retries": {
      const rps = overrides.rps ?? 90;
      const dlqEnabled = overrides.dlqEnabled ?? false;
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      const retriesEnabled = overrides.retriesEnabled ?? true;
      return {
        presetKey,
        defaultRps: 90,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 6,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultDlqEnabled: false,
        defaultDownstreamFailureEnabled: true,
        defaultRetriesEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Event Producers", kind: "client", x: 10, y: 50 },
          { id: "jobs-queue", label: dlqEnabled ? "Queue + DLQ" : "Main Queue", kind: "queue", x: 38, y: 50 },
          { id: "worker-dispatch", label: "Webhook Workers", kind: "service", x: 64, y: 50 },
          { id: "webhook-target", label: "External Webhook", kind: "database", x: 90, y: 50 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 2200,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "Event Producers",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 2200,
              },
              {
                id: "jobs-queue",
                kind: "message_queue",
                label: dlqEnabled ? "Queue + DLQ" : "Main Queue",
                maxConcurrency: 8,
                maxQueueDepth: 48,
                processingLatency: { kind: "constant", valueMs: 3 },
                dlqEnabled,
                maxDeliveryAttempts: retriesEnabled ? 3 : 1,
              },
              {
                id: "worker-dispatch",
                kind: "worker",
                label: "Webhook Workers",
                maxConcurrency: 6,
                maxQueueDepth: 24,
                processingLatency: { kind: "constant", valueMs: 8 },
              },
              {
                id: "webhook-target",
                kind: "external_service",
                label: "External Webhook",
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 12, stdDevMs: 3, minMs: 5 },
                failureProbability: downstreamFailureEnabled ? 0.55 : 0,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "dlq1", sourceId: "client-edge", targetId: "jobs-queue", baseLatencyMs: 3 },
              { id: "dlq2", sourceId: "jobs-queue", targetId: "worker-dispatch", baseLatencyMs: 2 },
              { id: "dlq3", sourceId: "worker-dispatch", targetId: "webhook-target", baseLatencyMs: 4 },
            ],
          },
        },
      };
    }

    case "dist-db-replication": {
      const rps = overrides.rps ?? 160;
      const replicaLagMs = overrides.replicaLagMs ?? 320;
      const linkPartitioned = overrides.linkPartitioned ?? false;
      return {
        presetKey,
        defaultRps: 160,
        defaultStrategy: overrides.strategy ?? "weighted_round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 6,
        defaultReplicaLagMs: 320,
        defaultAutoScaleReplicas: 2,
        defaultLinkPartitioned: false,
        layoutNodes: [
          { id: "client-edge", label: "Global Clients", kind: "client", x: 12, y: 50 },
          { id: "rw-router", label: "Region Router", kind: "load-balancer", x: 38, y: 50 },
          { id: "pg-primary", label: "Primary Region DB", kind: "database", x: 74, y: 28 },
          { id: "pg-replica-eu", label: `Async Replica (${replicaLagMs}ms)`, kind: "database", x: 74, y: 72 },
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
                label: "Global Clients",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1600,
              },
              {
                id: "rw-router",
                kind: "load_balancer",
                label: "Region Router",
                strategy: overrides.strategy ?? "weighted_round_robin",
              },
              {
                id: "pg-primary",
                kind: "database",
                label: "Primary Region DB",
                maxConcurrency: 4,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 20, stdDevMs: 4, minMs: 10 },
                weight: 1,
                isTerminal: true,
              },
              {
                id: "pg-replica-eu",
                kind: "database",
                label: `Async Replica (${replicaLagMs}ms)`,
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 12, stdDevMs: 3, minMs: 6 },
                replicaLagMs,
                weight: 3,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "dr1", sourceId: "client-edge", targetId: "rw-router", baseLatencyMs: 3 },
              { id: "dr2", sourceId: "rw-router", targetId: "pg-primary", baseLatencyMs: 4, weight: 1 },
              {
                id: "dr3",
                sourceId: "rw-router",
                targetId: "pg-replica-eu",
                baseLatencyMs: 4,
                weight: 3,
                enabled: !linkPartitioned,
              },
            ],
          },
        },
      };
    }

    case "ms-monolith-vs-microservices": {
      const rps = overrides.rps ?? 120;
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      return {
        presetKey,
        defaultRps: 120,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 8,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultDownstreamFailureEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Mobile / Web", kind: "client", x: 10, y: 50 },
          { id: "gateway-mesh", label: "Edge Proxy", kind: "load-balancer", x: 30, y: 50 },
          { id: "orders-svc", label: "Orders Svc", kind: "service", x: 52, y: 50 },
          { id: "inventory-svc", label: "Inventory Svc", kind: "service", x: 74, y: 50 },
          { id: "ledger-db", label: "Service DB", kind: "database", x: 92, y: 50 },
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
                label: "Mobile / Web",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1500,
              },
              {
                id: "gateway-mesh",
                kind: "api_gateway",
                label: "Edge Proxy",
                maxConcurrency: 16,
                maxQueueDepth: 48,
                processingLatency: { kind: "constant", valueMs: 5 },
              },
              {
                id: "orders-svc",
                kind: "app_server",
                label: "Orders Svc",
                maxConcurrency: 8,
                maxQueueDepth: 32,
                processingLatency: { kind: "normal", meanMs: 12, stdDevMs: 3, minMs: 6 },
              },
              {
                id: "inventory-svc",
                kind: "app_server",
                label: "Inventory Svc",
                maxConcurrency: 8,
                maxQueueDepth: 32,
                processingLatency: {
                  kind: "normal",
                  meanMs: downstreamFailureEnabled ? 95 : 14,
                  stdDevMs: downstreamFailureEnabled ? 20 : 3,
                  minMs: 6,
                },
              },
              {
                id: "ledger-db",
                kind: "database",
                label: "Service DB",
                maxConcurrency: 8,
                maxQueueDepth: 32,
                processingLatency: { kind: "constant", valueMs: 8 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "ms1", sourceId: "client-edge", targetId: "gateway-mesh", baseLatencyMs: 4 },
              { id: "ms2", sourceId: "gateway-mesh", targetId: "orders-svc", baseLatencyMs: 4 },
              { id: "ms3", sourceId: "orders-svc", targetId: "inventory-svc", baseLatencyMs: 4 },
              { id: "ms4", sourceId: "inventory-svc", targetId: "ledger-db", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "ms-api-gateway": {
      const rps = overrides.rps ?? 180;
      const rateLimitStrategy = overrides.rateLimitStrategy ?? "token_bucket";
      return {
        presetKey,
        defaultRps: 180,
        defaultStrategy: overrides.strategy ?? "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 6,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 2,
        defaultRateLimitStrategy: "token_bucket",
        layoutNodes: [
          { id: "client-edge", label: "External Clients", kind: "client", x: 12, y: 50 },
          { id: "edge-gateway", label: "API Gateway", kind: "load-balancer", x: 42, y: 50 },
          { id: "catalog-svc", label: "Catalog Service", kind: "service", x: 78, y: 28 },
          { id: "checkout-svc", label: "Checkout Service", kind: "service", x: 78, y: 72 },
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
                label: "External Clients",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1400,
              },
              {
                id: "edge-gateway",
                kind: "api_gateway",
                label: "API Gateway",
                maxConcurrency: 16,
                maxQueueDepth: 32,
                processingLatency: { kind: "constant", valueMs: 5 },
                strategy: overrides.strategy ?? "round_robin",
                rateLimit:
                  rateLimitStrategy === "fixed_window"
                    ? { strategy: "fixed_window", limit: 130, windowMs: 1000 }
                    : rateLimitStrategy === "sliding_window"
                      ? { strategy: "sliding_window", limit: 130, windowMs: 1000 }
                      : rateLimitStrategy === "leaky_bucket"
                        ? { strategy: "leaky_bucket", capacity: 35, drainRatePerSec: 130 }
                        : { strategy: "token_bucket", capacity: 50, refillRatePerSec: 130 },
              },
              {
                id: "catalog-svc",
                kind: "app_server",
                label: "Catalog Service",
                maxConcurrency: 6,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 14, stdDevMs: 3, minMs: 6 },
                isTerminal: true,
              },
              {
                id: "checkout-svc",
                kind: "app_server",
                label: "Checkout Service",
                maxConcurrency: 6,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 16, stdDevMs: 3, minMs: 8 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "gw1", sourceId: "client-edge", targetId: "edge-gateway", baseLatencyMs: 4 },
              { id: "gw2", sourceId: "edge-gateway", targetId: "catalog-svc", baseLatencyMs: 4 },
              { id: "gw3", sourceId: "edge-gateway", targetId: "checkout-svc", baseLatencyMs: 4 },
            ],
          },
        },
      };
    }

    case "ms-sync-vs-async": {
      const rps = overrides.rps ?? 140;
      const poolConcurrency = overrides.poolConcurrency ?? 4;
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      return {
        presetKey,
        defaultRps: 140,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 4,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultDownstreamFailureEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Checkout Requests", kind: "client", x: 10, y: 50 },
          { id: "checkout-api", label: "Checkout API", kind: "service", x: 36, y: 50 },
          { id: "async-handoff", label: "Async Event Bus", kind: "queue", x: 64, y: 50 },
          { id: "email-worker", label: `Notification Pool (${poolConcurrency})`, kind: "service", x: 90, y: 50 },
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
                label: "Checkout Requests",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1600,
              },
              {
                id: "checkout-api",
                kind: "app_server",
                label: "Checkout API",
                maxConcurrency: 10,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 10, stdDevMs: 2, minMs: 5 },
              },
              {
                id: "async-handoff",
                kind: "message_queue",
                label: "Async Event Bus",
                maxConcurrency: 12,
                maxQueueDepth: 48,
                processingLatency: { kind: "constant", valueMs: 3 },
              },
              {
                id: "email-worker",
                kind: "worker",
                label: `Notification Pool (${poolConcurrency})`,
                maxConcurrency: poolConcurrency,
                maxQueueDepth: 32,
                processingLatency: {
                  kind: "normal",
                  meanMs: downstreamFailureEnabled ? 58 : 16,
                  stdDevMs: 5,
                  minMs: 8,
                },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "sa1", sourceId: "client-edge", targetId: "checkout-api", baseLatencyMs: 3 },
              { id: "sa2", sourceId: "checkout-api", targetId: "async-handoff", baseLatencyMs: 2 },
              { id: "sa3", sourceId: "async-handoff", targetId: "email-worker", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "rel-rate-limiting":
    case "rel-token-bucket":
    case "rel-leaky-bucket": {
      const defaultRateLimitStrategy: RateLimitStrategyKind =
        presetKey === "rel-token-bucket"
          ? "token_bucket"
          : presetKey === "rel-leaky-bucket"
            ? "leaky_bucket"
            : "fixed_window";
      const rateLimitStrategy = overrides.rateLimitStrategy ?? defaultRateLimitStrategy;
      const rps = overrides.rps ?? (presetKey === "rel-leaky-bucket" ? 160 : 180);
      const isBurst = presetKey === "rel-token-bucket" || presetKey === "rel-leaky-bucket";

      return {
        presetKey,
        defaultRps: rps,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 8,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultRateLimitStrategy,
        layoutNodes: [
          { id: "client-edge", label: "Bursty API Clients", kind: "client", x: 14, y: 50 },
          { id: "rl-gateway", label: `Limiter (${rateLimitStrategy})`, kind: "load-balancer", x: 50, y: 50 },
          { id: "core-api", label: "Protected Origin", kind: "database", x: 86, y: 50 },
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
                label: "Bursty API Clients",
                arrivalPattern: isBurst
                  ? {
                      kind: "burst",
                      baseRps: Math.max(20, Math.round(rps * 0.65)),
                      burstRps: Math.round(rps * 1.45),
                      burstEveryMs: 900,
                      burstDurationMs: 250,
                    }
                  : { kind: "constant", rps },
                requestTimeoutMs: 1400,
              },
              {
                id: "rl-gateway",
                kind: "api_gateway",
                label: `Limiter (${rateLimitStrategy})`,
                maxConcurrency: 16,
                maxQueueDepth: 32,
                processingLatency: { kind: "constant", valueMs: 4 },
                rateLimit:
                  rateLimitStrategy === "fixed_window"
                    ? { strategy: "fixed_window", limit: 120, windowMs: 1000 }
                    : rateLimitStrategy === "sliding_window"
                      ? { strategy: "sliding_window", limit: 120, windowMs: 1000 }
                      : rateLimitStrategy === "leaky_bucket"
                        ? { strategy: "leaky_bucket", capacity: 35, drainRatePerSec: 120 }
                        : { strategy: "token_bucket", capacity: 55, refillRatePerSec: 120 },
              },
              {
                id: "core-api",
                kind: "database",
                label: "Protected Origin",
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 14, stdDevMs: 3, minMs: 6 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "rl1", sourceId: "client-edge", targetId: "rl-gateway", baseLatencyMs: 3 },
              { id: "rl2", sourceId: "rl-gateway", targetId: "core-api", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "rel-circuit-breaker": {
      const rps = overrides.rps ?? 90;
      const circuitBreakerEnabled = overrides.circuitBreakerEnabled ?? false;
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      return {
        presetKey,
        defaultRps: 90,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 12,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultCircuitBreakerEnabled: false,
        defaultDownstreamFailureEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Checkout Traffic", kind: "client", x: 12, y: 50 },
          {
            id: "caller-svc",
            label: circuitBreakerEnabled ? "Caller + Breaker" : "Caller (No Breaker)",
            kind: "service",
            x: 48,
            y: 50,
          },
          { id: "payment-ext", label: "Payment Provider", kind: "database", x: 86, y: 50 },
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
                label: "Checkout Traffic",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1600,
              },
              {
                id: "caller-svc",
                kind: "app_server",
                label: circuitBreakerEnabled ? "Caller + Breaker" : "Caller (No Breaker)",
                maxConcurrency: 12,
                maxQueueDepth: 32,
                processingLatency: { kind: "constant", valueMs: 8 },
                circuitBreaker: {
                  enabled: circuitBreakerEnabled,
                  failureThreshold: 5,
                  openDurationMs: 600,
                  halfOpenSuccessThreshold: 2,
                },
              },
              {
                id: "payment-ext",
                kind: "external_service",
                label: "Payment Provider",
                maxConcurrency: 4,
                maxQueueDepth: 12,
                processingLatency: {
                  kind: "normal",
                  meanMs: downstreamFailureEnabled ? 180 : 16,
                  stdDevMs: downstreamFailureEnabled ? 30 : 3,
                  minMs: 8,
                },
                failureProbability: downstreamFailureEnabled ? 0.85 : 0,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "cb1", sourceId: "client-edge", targetId: "caller-svc", baseLatencyMs: 3 },
              { id: "cb2", sourceId: "caller-svc", targetId: "payment-ext", baseLatencyMs: 4 },
            ],
          },
        },
      };
    }

    case "rel-backoff-jitter": {
      const rps = overrides.rps ?? 90;
      const retriesEnabled = overrides.retriesEnabled ?? true;
      const backoffStrategy = overrides.backoffStrategy ?? "fixed";
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      return {
        presetKey,
        defaultRps: 90,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 12,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultRetriesEnabled: true,
        defaultBackoffStrategy: "fixed",
        defaultDownstreamFailureEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Upstream Callers", kind: "client", x: 12, y: 50 },
          { id: "retry-caller", label: `Retry Client (${backoffStrategy})`, kind: "service", x: 48, y: 50 },
          { id: "flaky-downstream", label: "Recovering Service", kind: "database", x: 86, y: 50 },
        ],
        config: {
          seed,
          metricsWindowMs: 5000,
          defaultRequestTimeoutMs: 2200,
          topology: {
            nodes: [
              {
                id: "client-edge",
                kind: "client",
                label: "Upstream Callers",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 2200,
              },
              {
                id: "retry-caller",
                kind: "app_server",
                label: `Retry Client (${backoffStrategy})`,
                maxConcurrency: 16,
                maxQueueDepth: 32,
                processingLatency: { kind: "constant", valueMs: 6 },
                retryPolicy: {
                  enabled: retriesEnabled,
                  maxRetries: 2,
                  baseDelayMs: 35,
                  maxDelayMs: 280,
                  backoffStrategy,
                  jitterMode: backoffStrategy === "exponential_jitter" ? "full" : "none",
                },
              },
              {
                id: "flaky-downstream",
                kind: "external_service",
                label: "Recovering Service",
                maxConcurrency: 8,
                maxQueueDepth: 20,
                processingLatency: { kind: "normal", meanMs: 18, stdDevMs: 4, minMs: 8 },
                failureProbability: downstreamFailureEnabled ? 0.35 : 0,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "bj1", sourceId: "client-edge", targetId: "retry-caller", baseLatencyMs: 3 },
              { id: "bj2", sourceId: "retry-caller", targetId: "flaky-downstream", baseLatencyMs: 4 },
            ],
          },
        },
      };
    }

    case "rel-bulkhead": {
      const rps = overrides.rps ?? 140;
      const bulkheadEnabled = overrides.bulkheadEnabled ?? false;
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      return {
        presetKey,
        defaultRps: 140,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 8,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultBulkheadEnabled: false,
        defaultDownstreamFailureEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Mixed Traffic", kind: "client", x: 10, y: 50 },
          {
            id: "edge-router",
            label: bulkheadEnabled ? "Bulkhead Pools" : "Shared Pool (4)",
            kind: "load-balancer",
            x: 38,
            y: 50,
          },
          { id: "catalog-pool", label: "Catalog Pool", kind: "service", x: 76, y: 28 },
          { id: "payment-pool", label: "Payment Pool", kind: "database", x: 76, y: 72 },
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
                label: "Mixed Traffic",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1500,
              },
              {
                id: "edge-router",
                kind: "load_balancer",
                label: bulkheadEnabled ? "Bulkhead Pools" : "Shared Pool (4)",
                strategy: bulkheadEnabled ? "weighted_round_robin" : "round_robin",
                maxConcurrency: bulkheadEnabled ? 32 : 4,
                maxQueueDepth: bulkheadEnabled ? 64 : 16,
                processingLatency: {
                  kind: "constant",
                  valueMs: bulkheadEnabled ? 3 : downstreamFailureEnabled ? 52 : 10,
                },
              },
              {
                id: "catalog-pool",
                kind: "app_server",
                label: "Catalog Pool",
                maxConcurrency: 8,
                maxQueueDepth: 24,
                weight: 3,
                processingLatency: { kind: "normal", meanMs: 12, stdDevMs: 2, minMs: 6 },
                isTerminal: true,
              },
              {
                id: "payment-pool",
                kind: "app_server",
                label: "Payment Pool",
                maxConcurrency: 4,
                maxQueueDepth: 24,
                weight: 1,
                processingLatency: {
                  kind: "normal",
                  meanMs: downstreamFailureEnabled ? 92 : 16,
                  stdDevMs: 8,
                  minMs: 8,
                },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "bh1", sourceId: "client-edge", targetId: "edge-router", baseLatencyMs: 3 },
              { id: "bh2", sourceId: "edge-router", targetId: "catalog-pool", baseLatencyMs: 3 },
              { id: "bh3", sourceId: "edge-router", targetId: "payment-pool", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "rel-idempotency": {
      const rps = overrides.rps ?? 100;
      const retriesEnabled = overrides.retriesEnabled ?? true;
      const idempotencyEnabled = overrides.idempotencyEnabled ?? false;
      const downstreamFailureEnabled = overrides.downstreamFailureEnabled ?? true;
      return {
        presetKey,
        defaultRps: 100,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 12,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultRetriesEnabled: true,
        defaultIdempotencyEnabled: false,
        defaultDownstreamFailureEnabled: true,
        layoutNodes: [
          { id: "client-edge", label: "Payment Requests", kind: "client", x: 12, y: 50 },
          {
            id: "checkout-caller",
            label: idempotencyEnabled ? "API + Idempotency Key" : "API (No Key Guard)",
            kind: "service",
            x: 48,
            y: 50,
          },
          { id: "ledger-api", label: "Charge Ledger", kind: "database", x: 86, y: 50 },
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
                label: "Payment Requests",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1800,
              },
              {
                id: "checkout-caller",
                kind: "app_server",
                label: idempotencyEnabled ? "API + Idempotency Key" : "API (No Key Guard)",
                maxConcurrency: 12,
                maxQueueDepth: 32,
                processingLatency: { kind: "constant", valueMs: 8 },
                retryPolicy: {
                  enabled: retriesEnabled,
                  maxRetries: 2,
                  baseDelayMs: 20,
                  maxDelayMs: 100,
                  backoffStrategy: "exponential_jitter",
                  jitterMode: "full",
                },
                idempotencyEnabled,
              },
              {
                id: "ledger-api",
                kind: "external_service",
                label: "Charge Ledger",
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 14, stdDevMs: 3, minMs: 6 },
                failureProbability: downstreamFailureEnabled ? 0.35 : 0,
                isTerminal: true,
              },
            ],
            connections: [
              { id: "id1", sourceId: "client-edge", targetId: "checkout-caller", baseLatencyMs: 3 },
              { id: "id2", sourceId: "checkout-caller", targetId: "ledger-api", baseLatencyMs: 4 },
            ],
          },
        },
      };
    }

    case "rel-backpressure-load-shedding": {
      const rps = overrides.rps ?? 240;
      const loadSheddingEnabled = overrides.loadSheddingEnabled ?? false;
      return {
        presetKey,
        defaultRps: 240,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 6,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultLoadSheddingEnabled: false,
        layoutNodes: [
          { id: "client-edge", label: "Overload Surge", kind: "client", x: 12, y: 50 },
          {
            id: "shed-gateway",
            label: loadSheddingEnabled ? "Gateway + Load Shed" : "Gateway (Queue All)",
            kind: "service",
            x: 48,
            y: 50,
          },
          { id: "db-core", label: "Core Store", kind: "database", x: 86, y: 50 },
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
                label: "Overload Surge",
                arrivalPattern: { kind: "constant", rps },
                requestTimeoutMs: 1500,
              },
              {
                id: "shed-gateway",
                kind: "api_gateway",
                label: loadSheddingEnabled ? "Gateway + Load Shed" : "Gateway (Queue All)",
                maxConcurrency: 4,
                maxQueueDepth: 25,
                processingLatency: { kind: "normal", meanMs: 22, stdDevMs: 4, minMs: 12 },
                loadShedding: {
                  enabled: loadSheddingEnabled,
                  maxQueueRatio: 0.35,
                },
              },
              {
                id: "db-core",
                kind: "database",
                label: "Core Store",
                maxConcurrency: 8,
                maxQueueDepth: 24,
                processingLatency: { kind: "constant", valueMs: 8 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "ls1", sourceId: "client-edge", targetId: "shed-gateway", baseLatencyMs: 3 },
              { id: "ls2", sourceId: "shed-gateway", targetId: "db-core", baseLatencyMs: 3 },
            ],
          },
        },
      };
    }

    case "sec-api-gateway-ratelimit": {
      const rps = overrides.rps ?? 200;
      const rateLimitStrategy = overrides.rateLimitStrategy ?? "fixed_window";
      const loadSheddingEnabled = overrides.loadSheddingEnabled ?? false;
      return {
        presetKey,
        defaultRps: 200,
        defaultStrategy: "round_robin",
        defaultEvictionPolicy: "lru",
        defaultWritePolicy: "cache_aside",
        defaultSingleflight: false,
        defaultPoolConcurrency: 8,
        defaultReplicaLagMs: 0,
        defaultAutoScaleReplicas: 1,
        defaultRateLimitStrategy: "fixed_window",
        defaultLoadSheddingEnabled: false,
        layoutNodes: [
          { id: "client-edge", label: "API Clients + Flood", kind: "client", x: 10, y: 50 },
          {
            id: "sec-gateway",
            label: `Security GW (${rateLimitStrategy})`,
            kind: "load-balancer",
            x: 38,
            y: 50,
          },
          { id: "auth-service", label: "Auth & Orders API", kind: "service", x: 65, y: 50 },
          { id: "identity-db", label: "Identity DB", kind: "database", x: 90, y: 50 },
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
                label: "API Clients + Flood",
                arrivalPattern: {
                  kind: "burst",
                  baseRps: Math.max(40, Math.round(rps * 0.7)),
                  burstRps: Math.round(rps * 1.4),
                  burstEveryMs: 900,
                  burstDurationMs: 250,
                },
                requestTimeoutMs: 1400,
              },
              {
                id: "sec-gateway",
                kind: "api_gateway",
                label: `Security GW (${rateLimitStrategy})`,
                maxConcurrency: 12,
                maxQueueDepth: 28,
                processingLatency: { kind: "constant", valueMs: 4 },
                rateLimit:
                  rateLimitStrategy === "fixed_window"
                    ? { strategy: "fixed_window", limit: 130, windowMs: 1000 }
                    : rateLimitStrategy === "sliding_window"
                      ? { strategy: "sliding_window", limit: 130, windowMs: 1000 }
                      : rateLimitStrategy === "leaky_bucket"
                        ? { strategy: "leaky_bucket", capacity: 32, drainRatePerSec: 125 }
                        : { strategy: "token_bucket", capacity: 55, refillRatePerSec: 125 },
                loadShedding: {
                  enabled: loadSheddingEnabled,
                  maxQueueRatio: 0.45,
                },
              },
              {
                id: "auth-service",
                kind: "app_server",
                label: "Auth & Orders API",
                maxConcurrency: 10,
                maxQueueDepth: 24,
                processingLatency: { kind: "normal", meanMs: 12, stdDevMs: 2, minMs: 6 },
              },
              {
                id: "identity-db",
                kind: "database",
                label: "Identity DB",
                maxConcurrency: 8,
                maxQueueDepth: 20,
                processingLatency: { kind: "constant", valueMs: 6 },
                isTerminal: true,
              },
            ],
            connections: [
              { id: "sg1", sourceId: "client-edge", targetId: "sec-gateway", baseLatencyMs: 3 },
              { id: "sg2", sourceId: "sec-gateway", targetId: "auth-service", baseLatencyMs: 3 },
              { id: "sg3", sourceId: "auth-service", targetId: "identity-db", baseLatencyMs: 3 },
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
    readonly rateLimitStrategy?: RateLimitStrategyKind;
    readonly retriesEnabled?: boolean;
    readonly backoffStrategy?: RetryBackoffStrategy;
    readonly circuitBreakerEnabled?: boolean;
    readonly idempotencyEnabled?: boolean;
    readonly loadSheddingEnabled?: boolean;
    readonly bulkheadEnabled?: boolean;
    readonly dlqEnabled?: boolean;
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

  if (criteria.maxDuplicateSideEffects !== undefined) {
    const dupCount = Object.values(snapshot.nodes).reduce(
      (sum, n) => sum + (n.resilienceStats?.duplicateSideEffects ?? 0),
      0,
    );
    checks.push({
      label: `Duplicate side effects <= ${criteria.maxDuplicateSideEffects}`,
      actual: `${dupCount}`,
      passed: dupCount <= criteria.maxDuplicateSideEffects,
    });
  }

  if (criteria.minIdempotencyHits !== undefined) {
    const idemHits = Object.values(snapshot.nodes).reduce(
      (sum, n) => sum + (n.resilienceStats?.idempotencyHits ?? 0),
      0,
    );
    checks.push({
      label: `Idempotency replays >= ${criteria.minIdempotencyHits}`,
      actual: `${idemHits}`,
      passed: idemHits >= criteria.minIdempotencyHits,
    });
  }

  if (criteria.minDlqRouted !== undefined) {
    const dlqCount = Object.values(snapshot.nodes).reduce(
      (sum, n) => sum + (n.resilienceStats?.dlqRoutedCount ?? 0),
      0,
    );
    checks.push({
      label: `DLQ routed >= ${criteria.minDlqRouted}`,
      actual: `${dlqCount}`,
      passed: dlqCount >= criteria.minDlqRouted,
    });
  }

  if (criteria.minCircuitBreakerTrips !== undefined) {
    const trips = Object.values(snapshot.nodes).reduce(
      (sum, n) => sum + (n.circuitBreakerStats?.tripCount ?? 0),
      0,
    );
    checks.push({
      label: `Circuit breaker trips >= ${criteria.minCircuitBreakerTrips}`,
      actual: `${trips}`,
      passed: trips >= criteria.minCircuitBreakerTrips,
    });
  }

  if (criteria.requiredCircuitState !== undefined) {
    const cbNode = Object.values(snapshot.nodes).find(
      (n) => n.circuitBreakerStats !== undefined,
    );
    const actualState = cbNode?.circuitBreakerStats?.state ?? "unset";
    checks.push({
      label: `Circuit state = ${criteria.requiredCircuitState}`,
      actual: actualState,
      passed: actualState === criteria.requiredCircuitState,
    });
  }

  if (criteria.minLoadShedCount !== undefined) {
    const shed = Object.values(snapshot.nodes).reduce(
      (sum, n) => sum + (n.resilienceStats?.loadShedCount ?? 0),
      0,
    );
    checks.push({
      label: `Load shed count >= ${criteria.minLoadShedCount}`,
      actual: `${shed}`,
      passed: shed >= criteria.minLoadShedCount,
    });
  }

  if (criteria.requiredRateLimitStrategy !== undefined) {
    checks.push({
      label: `Rate limiter = ${criteria.requiredRateLimitStrategy}`,
      actual: activeControls.rateLimitStrategy ?? "unset",
      passed: activeControls.rateLimitStrategy === criteria.requiredRateLimitStrategy,
    });
  }

  if (criteria.requiredRetriesEnabled !== undefined) {
    checks.push({
      label: `Retries = ${criteria.requiredRetriesEnabled ? "ON" : "OFF"}`,
      actual: activeControls.retriesEnabled ? "ON" : "OFF",
      passed: activeControls.retriesEnabled === criteria.requiredRetriesEnabled,
    });
  }

  if (criteria.requiredIdempotencyEnabled !== undefined) {
    checks.push({
      label: `Idempotency = ${criteria.requiredIdempotencyEnabled ? "ON" : "OFF"}`,
      actual: activeControls.idempotencyEnabled ? "ON" : "OFF",
      passed: activeControls.idempotencyEnabled === criteria.requiredIdempotencyEnabled,
    });
  }

  if (criteria.requiredLoadSheddingEnabled !== undefined) {
    checks.push({
      label: `Load shedding = ${criteria.requiredLoadSheddingEnabled ? "ON" : "OFF"}`,
      actual: activeControls.loadSheddingEnabled ? "ON" : "OFF",
      passed: activeControls.loadSheddingEnabled === criteria.requiredLoadSheddingEnabled,
    });
  }

  if (criteria.requiredBulkheadEnabled !== undefined) {
    checks.push({
      label: `Bulkhead = ${criteria.requiredBulkheadEnabled ? "ON" : "OFF"}`,
      actual: activeControls.bulkheadEnabled ? "ON" : "OFF",
      passed: activeControls.bulkheadEnabled === criteria.requiredBulkheadEnabled,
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
