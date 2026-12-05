import { CHAOS_FAULT_CATEGORIES, type ChaosFaultCategory } from "@/engine/chaos/chaosRunner";
import type { FaultAction } from "@/engine/types";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import type { ChaosScenarioFaultRule } from "@/content/schemas/chaos";
import { normalizeLegacyNodeKind } from "@/lib/playground/catalog";

export interface ChaosFaultCatalogItem {
  readonly category: ChaosFaultCategory;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly descriptionVi: string;
  readonly descriptionEn: string;
  readonly targetKindHint: "node" | "edge" | "client" | "region" | "multi_node";
  readonly defaultMagnitudeLabelVi: string;
  readonly defaultMagnitudeLabelEn: string;
}

export const CHAOS_FAULT_CATALOG: ReadonlyArray<ChaosFaultCatalogItem> = [
  {
    category: "random_server_failure",
    labelVi: "Sập Server Ngẫu nhiên",
    labelEn: "Random Server Failure",
    descriptionVi: "Đánh sập ngẫu nhiên theo PRNG seed một máy chủ ứng dụng đang hoạt động.",
    descriptionEn: "Deterministically crashes a PRNG-selected healthy compute instance.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "1 node ngẫu nhiên",
    defaultMagnitudeLabelEn: "1 random node",
  },
  {
    category: "targeted_node_shutdown",
    labelVi: "Tắt Node Mục tiêu",
    labelEn: "Targeted Node Shutdown",
    descriptionVi: "Đóng có chủ đích một node cụ thể (gateway, LB hoặc service) để kiểm tra failover.",
    descriptionEn: "Gracefully or abruptly takes down a designated node to verify failover.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "Tắt 100% node",
    defaultMagnitudeLabelEn: "Full shutdown",
  },
  {
    category: "network_latency_injection",
    labelVi: "Tiêm Độ trễ Mạng",
    labelEn: "Network Latency Injection",
    descriptionVi: "Tăng độ trễ đường truyền (RTT) trên liên kết mạng mô phỏng để lộ tail latency.",
    descriptionEn: "Injects artificial RTT delay on a simulated link to expose tail latency.",
    targetKindHint: "edge",
    defaultMagnitudeLabelVi: "x4 + 80ms",
    defaultMagnitudeLabelEn: "x4 + 80ms",
  },
  {
    category: "packet_loss",
    labelVi: "Mất Gói tin & Lỗi Giao nhận",
    labelEn: "Packet Loss & Delivery Failure",
    descriptionVi: "Rớt một tỉ lệ gói tin trên liên kết mạng mô phỏng gây timeout và retry.",
    descriptionEn: "Drops a deterministic fraction of packets in transit across an edge.",
    targetKindHint: "edge",
    defaultMagnitudeLabelVi: "25%–35% rớt gói",
    defaultMagnitudeLabelEn: "25%–35% drop",
  },
  {
    category: "network_partition",
    labelVi: "Phân mảnh Mạng (Split/Partition)",
    labelEn: "Network Partition",
    descriptionVi: "Cô lập một hoặc nhiều liên kết mạng khiến các phân vùng không thể liên lạc.",
    descriptionEn: "Severs selected network links so partitioned tiers cannot reach each other.",
    targetKindHint: "edge",
    defaultMagnitudeLabelVi: "Ngắt liên kết",
    defaultMagnitudeLabelEn: "Links severed",
  },
  {
    category: "traffic_spike",
    labelVi: "Đột biến Lưu lượng (Traffic Spike)",
    labelEn: "Traffic Spike",
    descriptionVi: "Nhân hệ số tốc độ request từ client mô phỏng (flash sale / viral surge).",
    descriptionEn: "Multiplies simulated client arrival rate to model flash-sale or viral spikes.",
    targetKindHint: "client",
    defaultMagnitudeLabelVi: "3x RPS",
    defaultMagnitudeLabelEn: "3x RPS",
  },
  {
    category: "database_slowdown",
    labelVi: "Chậm Cơ sở dữ liệu",
    labelEn: "Database Slowdown",
    descriptionVi: "Tăng thời gian xử lý truy vấn SQL/NoSQL làm cạn kiệt connection pool.",
    descriptionEn: "Slows simulated DB query execution, exhausting upstream connection pools.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "4x độ trễ DB",
    defaultMagnitudeLabelEn: "4x DB latency",
  },
  {
    category: "database_unavailability",
    labelVi: "Mất Khả dụng Cơ sở dữ liệu",
    labelEn: "Database Unavailability",
    descriptionVi: "Primary DB ngừng phục vụ hoàn toàn, kiểm tra read-replica hoặc degrade.",
    descriptionEn: "Takes the primary database offline to test read-replica or fail-open behavior.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "DB offline",
    defaultMagnitudeLabelEn: "DB offline",
  },
  {
    category: "replication_lag",
    labelVi: "Độ trễ Đồng bộ Replica",
    labelEn: "Replication Lag",
    descriptionVi: "Tiêm độ trễ đồng bộ vào bản sao đọc gây hiện tượng đọc dữ liệu cũ (stale reads).",
    descriptionEn: "Injects replica sync lag, triggering stale-read events on read replicas.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "+650ms lag",
    defaultMagnitudeLabelEn: "+650ms lag",
  },
  {
    category: "cache_outage",
    labelVi: "Sự cố Sập Cache",
    labelEn: "Cache Outage",
    descriptionVi: "Đánh sập node Redis/Cache mô phỏng để quan sát tải dội thẳng về DB.",
    descriptionEn: "Crashes the simulated cache cluster to observe fallback & origin pressure.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "Cache offline",
    defaultMagnitudeLabelEn: "Cache offline",
  },
  {
    category: "cold_cache",
    labelVi: "Cache Lạnh (Cold Cache Flush)",
    labelEn: "Cold Cache",
    descriptionVi: "Xóa sạch toàn bộ key đang warm trong cache để tái hiện Cache Stampede.",
    descriptionEn: "Flushes all warm entries from cache, triggering cold-start stampede load.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "Xóa 100% key",
    defaultMagnitudeLabelEn: "100% flush",
  },
  {
    category: "message_broker_outage",
    labelVi: "Sập Message Broker",
    labelEn: "Message Broker Outage",
    descriptionVi: "Tạm ngừng broker hàng đợi mô phỏng để kiểm chứng buffer/fallback hoặc standby.",
    descriptionEn: "Crashes the simulated message broker to validate fallback or standby brokers.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "Broker offline",
    defaultMagnitudeLabelEn: "Broker offline",
  },
  {
    category: "consumer_slowdown",
    labelVi: "Chậm Worker Consumer",
    labelEn: "Consumer Slowdown",
    descriptionVi: "Làm chậm worker xử lý thông điệp dẫn tới dồn ứ queue depth và consumer lag.",
    descriptionEn: "Slows down background worker processing, causing queue backlog and lag.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "5x độ trễ worker",
    defaultMagnitudeLabelEn: "5x worker latency",
  },
  {
    category: "retry_storm",
    labelVi: "Bão Retry (Retry Storm)",
    labelEn: "Retry Storm",
    descriptionVi: "Bật chính sách retry không backoff/jitter làm khuếch đại tải lên dịch vụ đang lỗi.",
    descriptionEn: "Enables aggressive zero-jitter retries that amplify load on failing downstreams.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "4 retry liên tiếp",
    defaultMagnitudeLabelEn: "4 fixed retries",
  },
  {
    category: "cascading_failures",
    labelVi: "Lỗi Dây chuyền (Cascading Failures)",
    labelEn: "Cascading Failures",
    descriptionVi: "Đánh sập nối tiếp các node phụ thuộc khi thiếu bulkhead và circuit breaker.",
    descriptionEn: "Triggers sequential failures across dependent tiers lacking isolation.",
    targetKindHint: "multi_node",
    defaultMagnitudeLabelVi: "Lan truyền chuỗi",
    defaultMagnitudeLabelEn: "Sequential cascade",
  },
  {
    category: "regional_outage",
    labelVi: "Sự cố Mất cả Vùng (Regional Outage)",
    labelEn: "Regional Outage",
    descriptionVi: "Ngừng toàn bộ node trong một vùng địa lý mô phỏng để kiểm tra multi-region failover.",
    descriptionEn: "Takes down all nodes in a simulated region to verify active-active failover.",
    targetKindHint: "region",
    defaultMagnitudeLabelVi: "Sập cả Region",
    defaultMagnitudeLabelEn: "Full region down",
  },
  {
    category: "partial_recovery",
    labelVi: "Phục hồi Một phần (Degraded Recovery)",
    labelEn: "Partial Recovery",
    descriptionVi: "Khôi phục node ở trạng thái suy giảm (giảm concurrency, tăng latency) thay vì 100%.",
    descriptionEn: "Restores a crashed node in degraded mode with capped concurrency & higher latency.",
    targetKindHint: "node",
    defaultMagnitudeLabelVi: "50% năng lực",
    defaultMagnitudeLabelEn: "50% capacity",
  },
];

export function getChaosFaultCatalogItem(
  category: ChaosFaultCategory,
): ChaosFaultCatalogItem {
  const found = CHAOS_FAULT_CATALOG.find((c) => c.category === category);
  if (!found) {
    throw new Error(`Unknown chaos fault category: ${category}`);
  }
  return found;
}

export function verifyFaultCatalogCompleteness(): boolean {
  const set = new Set(CHAOS_FAULT_CATALOG.map((item) => item.category));
  return (
    set.size === CHAOS_FAULT_CATEGORIES.length &&
    CHAOS_FAULT_CATEGORIES.every((cat) => set.has(cat))
  );
}

function findFirstNodeIdByKinds(
  doc: ArchitectureDocument,
  kinds: ReadonlyArray<string>,
): string | undefined {
  const match = doc.nodes.find((n) => kinds.includes(normalizeLegacyNodeKind(n.kind)));
  return match?.id ?? doc.nodes[0]?.id;
}

export function resolveRuleToActions(
  rule: ChaosScenarioFaultRule,
  doc: ArchitectureDocument,
): { readonly action: FaultAction; readonly recoveryAction?: FaultAction } | null {
  const nodeIds = new Set(doc.nodes.map((n) => n.id));
  const edgeIds = new Set(doc.connections.map((c) => c.id));

  const pickNode = (fallbackKinds: ReadonlyArray<string>): string | undefined => {
    if (rule.targetNodeId && nodeIds.has(rule.targetNodeId)) {
      return rule.targetNodeId;
    }
    return findFirstNodeIdByKinds(doc, fallbackKinds);
  };

  const pickEdge = (): string | undefined => {
    if (rule.targetEdgeId && edgeIds.has(rule.targetEdgeId)) {
      return rule.targetEdgeId;
    }
    return doc.connections[0]?.id;
  };

  switch (rule.category) {
    case "random_server_failure": {
      const candidates = (rule.targetNodeIds ?? []).filter((id) => nodeIds.has(id));
      const fallbackCandidates =
        candidates.length > 0
          ? candidates
          : doc.nodes
              .filter((n) => {
                const k = normalizeLegacyNodeKind(n.kind);
                return k === "app_server" || k === "microservice";
              })
              .map((n) => n.id);
      if (fallbackCandidates.length === 0) return null;
      return {
        action: {
          type: "RANDOM_NODE_CRASH",
          candidateNodeIds: fallbackCandidates,
          count: 1,
        },
      };
    }

    case "targeted_node_shutdown": {
      const targetId = pickNode(["app_server", "microservice", "api_gateway", "load_balancer"]);
      if (!targetId) return null;
      return {
        action: { type: "NODE_CRASH", nodeId: targetId },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "NODE_RECOVER", nodeId: targetId }
            : undefined,
      };
    }

    case "network_latency_injection": {
      const targetEdgeId = pickEdge();
      if (!targetEdgeId) return null;
      return {
        action: {
          type: "LATENCY_SPIKE",
          targetType: "edge",
          targetId: targetEdgeId,
          multiplier: rule.multiplier ?? 4,
          additiveMs: rule.additiveMs ?? 80,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "CLEAR_LATENCY_SPIKE", targetType: "edge", targetId: targetEdgeId }
            : undefined,
      };
    }

    case "packet_loss": {
      const targetEdgeId = pickEdge();
      if (!targetEdgeId) return null;
      return {
        action: {
          type: "PACKET_LOSS",
          edgeId: targetEdgeId,
          dropRate: rule.dropRate ?? 0.35,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "PACKET_LOSS", edgeId: targetEdgeId, dropRate: 0 }
            : undefined,
      };
    }

    case "network_partition": {
      const resolvedEdges = (rule.targetEdgeIds ?? (rule.targetEdgeId ? [rule.targetEdgeId] : [])).filter(
        (id) => edgeIds.has(id),
      );
      const edges = resolvedEdges.length > 0 ? resolvedEdges : doc.connections.slice(0, 1).map((c) => c.id);
      if (edges.length === 0) return null;
      return {
        action: { type: "NETWORK_PARTITION", edgeIds: edges },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "NETWORK_PARTITION_HEAL", edgeIds: edges }
            : undefined,
      };
    }

    case "traffic_spike": {
      const clientId = pickNode(["client"]);
      if (!clientId) return null;
      return {
        action: {
          type: "TRAFFIC_MULTIPLIER",
          nodeId: clientId,
          multiplier: rule.multiplier ?? 3,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "TRAFFIC_MULTIPLIER", nodeId: clientId, multiplier: 1 }
            : undefined,
      };
    }

    case "database_slowdown": {
      const dbId = pickNode(["sql_database", "nosql_database", "database_replica"]);
      if (!dbId) return null;
      return {
        action: {
          type: "LATENCY_SPIKE",
          targetType: "node",
          targetId: dbId,
          multiplier: rule.multiplier ?? 4,
          additiveMs: rule.additiveMs ?? 45,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "CLEAR_LATENCY_SPIKE", targetType: "node", targetId: dbId }
            : undefined,
      };
    }

    case "database_unavailability": {
      const dbId = pickNode(["sql_database", "nosql_database"]);
      if (!dbId) return null;
      return {
        action: { type: "NODE_CRASH", nodeId: dbId },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "NODE_RECOVER", nodeId: dbId }
            : undefined,
      };
    }

    case "replication_lag": {
      const replicaId = pickNode(["database_replica", "sql_database"]);
      if (!replicaId) return null;
      return {
        action: {
          type: "REPLICA_LAG_INJECT",
          nodeId: replicaId,
          extraLagMs: rule.extraLagMs ?? 650,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "REPLICA_LAG_CLEAR", nodeId: replicaId }
            : undefined,
      };
    }

    case "cache_outage": {
      const cacheId = pickNode(["cache", "cdn"]);
      if (!cacheId) return null;
      return {
        action: { type: "NODE_CRASH", nodeId: cacheId },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "NODE_RECOVER", nodeId: cacheId }
            : undefined,
      };
    }

    case "cold_cache": {
      const cacheId = pickNode(["cache", "cdn"]);
      if (!cacheId) return null;
      return {
        action: {
          type: "CACHE_FLUSH",
          nodeId: cacheId,
          temporaryHitRate: rule.temporaryHitRate ?? 0.05,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "CACHE_WARM", nodeId: cacheId }
            : undefined,
      };
    }

    case "message_broker_outage": {
      const brokerId = pickNode(["message_broker"]);
      if (!brokerId) return null;
      return {
        action: { type: "NODE_CRASH", nodeId: brokerId },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "NODE_RECOVER", nodeId: brokerId }
            : undefined,
      };
    }

    case "consumer_slowdown": {
      const workerId = pickNode(["worker"]);
      if (!workerId) return null;
      return {
        action: {
          type: "LATENCY_SPIKE",
          targetType: "node",
          targetId: workerId,
          multiplier: rule.multiplier ?? 5,
          additiveMs: rule.additiveMs ?? 60,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "CLEAR_LATENCY_SPIKE", targetType: "node", targetId: workerId }
            : undefined,
      };
    }

    case "retry_storm": {
      const callerId = pickNode(["api_gateway", "app_server", "microservice"]);
      if (!callerId) return null;
      return {
        action: {
          type: "RETRY_STORM",
          nodeId: callerId,
          maxRetries: rule.maxRetries ?? 4,
          baseDelayMs: rule.baseDelayMs ?? 10,
          maxDelayMs: rule.baseDelayMs ?? 15,
          backoffStrategy: "fixed",
          jitterMode: "none",
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "RETRY_POLICY_RESTORE", nodeId: callerId }
            : undefined,
      };
    }

    case "cascading_failures": {
      const targets = (rule.targetNodeIds ?? []).filter((id) => nodeIds.has(id));
      if (targets.length === 0) return null;
      return {
        action: {
          type: "CASCADING_FAILURE",
          nodeIds: targets,
          stepDelayMs: rule.stepDelayMs ?? 350,
        },
      };
    }

    case "regional_outage": {
      const targets = (rule.targetNodeIds ?? []).filter((id) => nodeIds.has(id));
      if (targets.length === 0) return null;
      const edges = (rule.targetEdgeIds ?? []).filter((id) => edgeIds.has(id));
      return {
        action: {
          type: "REGION_OUTAGE",
          regionId: rule.regionId ?? "region-primary",
          nodeIds: targets,
          edgeIds: edges.length > 0 ? edges : undefined,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? {
                type: "REGION_RECOVER",
                regionId: rule.regionId ?? "region-primary",
                nodeIds: targets,
                edgeIds: edges.length > 0 ? edges : undefined,
              }
            : undefined,
      };
    }

    case "partial_recovery": {
      const targetId = pickNode(["app_server", "sql_database", "worker", "api_gateway"]);
      if (!targetId) return null;
      return {
        action: {
          type: "PARTIAL_RECOVERY",
          nodeId: targetId,
          capacityRatio: rule.capacityRatio ?? 0.5,
          latencyMultiplier: rule.multiplier ?? 1.5,
        },
        recoveryAction:
          rule.recoveryAtMs !== undefined
            ? { type: "NODE_RECOVER", nodeId: targetId }
            : undefined,
      };
    }
  }
}
