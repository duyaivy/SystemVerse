import {
  MAX_ARCHITECTURE_CONNECTIONS,
  MAX_ARCHITECTURE_NODES,
  MAX_TOTAL_SIM_RPS,
  type ArchitectureDocument,
} from "@/lib/backendContracts";
import { normalizeLegacyNodeKind } from "./catalog";

export type ValidationSeverity = "error" | "suggestion";

export type ValidationIssueCode =
  | "NO_TRAFFIC_SOURCE"
  | "INVALID_CONNECTION_INTO_CLIENT"
  | "INVALID_SELF_LOOP"
  | "DANGLING_EDGE"
  | "UNSUPPORTED_COMBINATION"
  | "ROUTING_LOOP"
  | "MISSING_REQUIRED_CONFIG"
  | "INVALID_RESOURCE_VALUES"
  | "UNREACHABLE_NODE"
  | "SINGLE_POINT_OF_FAILURE"
  | "DIRECT_CLIENT_TO_DATABASE"
  | "CACHE_WITHOUT_ORIGIN"
  | "BROKER_WITHOUT_WORKERS"
  | "UNPROTECTED_EXTERNAL_SERVICE"
  | "CAPACITY_SATURATION_RISK"
  | "SINGLE_REGION_DEPLOYMENT";

export interface ValidationIssue {
  readonly id: string;
  readonly severity: ValidationSeverity;
  readonly code: ValidationIssueCode;
  readonly nodeIds: ReadonlyArray<string>;
  readonly edgeIds: ReadonlyArray<string>;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly messageVi: string;
  readonly messageEn: string;
}

export interface ArchitectureValidationReport {
  readonly validForSimulation: boolean;
  readonly errors: ReadonlyArray<ValidationIssue>;
  readonly suggestions: ReadonlyArray<ValidationIssue>;
  readonly issues: ReadonlyArray<ValidationIssue>;
}

const PASS_THROUGH_KINDS = new Set([
  "load_balancer",
  "reverse_proxy",
  "rate_limiter",
  "circuit_breaker",
]);

const DATABASE_KINDS = new Set([
  "sql_database",
  "nosql_database",
  "database_replica",
]);

const TERMINAL_OR_EXTERNAL_KINDS = new Set([
  "database_replica",
  "object_storage",
  "external_service",
]);

const CACHE_KINDS = new Set(["cache", "cdn", "dns"]);

export function validateArchitecture(
  doc: ArchitectureDocument,
): ArchitectureValidationReport {
  const issues: ValidationIssue[] = [];
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, Array<(typeof doc.connections)[number]>>();
  const incoming = new Map<string, Array<(typeof doc.connections)[number]>>();

  for (const n of doc.nodes) {
    outgoing.set(n.id, []);
    incoming.set(n.id, []);
  }

  for (const conn of doc.connections) {
    if (conn.sourceId === conn.targetId) {
      issues.push({
        id: `self-loop-${conn.id}`,
        severity: "error",
        code: "INVALID_SELF_LOOP",
        nodeIds: [conn.sourceId],
        edgeIds: [conn.id],
        titleVi: "Kết nối tự lặp",
        titleEn: "Self-loop connection",
        messageVi: `Kết nối "${conn.id}" tự trỏ vào chính node "${conn.sourceId}".`,
        messageEn: `Connection "${conn.id}" connects node "${conn.sourceId}" to itself.`,
      });
      continue;
    }
    if (!nodeMap.has(conn.sourceId) || !nodeMap.has(conn.targetId)) {
      issues.push({
        id: `dangling-${conn.id}`,
        severity: "error",
        code: "DANGLING_EDGE",
        nodeIds: [],
        edgeIds: [conn.id],
        titleVi: "Kết nối trỏ tới node không tồn tại",
        titleEn: "Dangling connection endpoint",
        messageVi: `Kết nối "${conn.id}" tham chiếu node nguồn/đích không hợp lệ.`,
        messageEn: `Connection "${conn.id}" references a missing source or target node.`,
      });
      continue;
    }

    outgoing.get(conn.sourceId)?.push(conn);
    incoming.get(conn.targetId)?.push(conn);
  }

  // 1. Resource limits
  if (doc.nodes.length > MAX_ARCHITECTURE_NODES) {
    issues.push({
      id: "limit-nodes",
      severity: "error",
      code: "INVALID_RESOURCE_VALUES",
      nodeIds: [],
      edgeIds: [],
      titleVi: "Vượt quá giới hạn số Node",
      titleEn: "Node count exceeds limit",
      messageVi: `Tối đa ${MAX_ARCHITECTURE_NODES} node được phép trong một kiến trúc.`,
      messageEn: `Maximum ${MAX_ARCHITECTURE_NODES} nodes allowed per architecture.`,
    });
  }

  if (doc.connections.length > MAX_ARCHITECTURE_CONNECTIONS) {
    issues.push({
      id: "limit-conns",
      severity: "error",
      code: "INVALID_RESOURCE_VALUES",
      nodeIds: [],
      edgeIds: [],
      titleVi: "Vượt quá giới hạn Kết nối",
      titleEn: "Connection count exceeds limit",
      messageVi: `Tối đa ${MAX_ARCHITECTURE_CONNECTIONS} kết nối được phép.`,
      messageEn: `Maximum ${MAX_ARCHITECTURE_CONNECTIONS} connections allowed.`,
    });
  }

  const clientNodes = doc.nodes.filter(
    (n) => normalizeLegacyNodeKind(n.kind) === "client",
  );
  if (clientNodes.length === 0) {
    issues.push({
      id: "no-client",
      severity: "error",
      code: "NO_TRAFFIC_SOURCE",
      nodeIds: [],
      edgeIds: [],
      titleVi: "Thiếu nguồn phát lưu lượng (Client)",
      titleEn: "Missing traffic source (Client)",
      messageVi: "Cần ít nhất một node Client để mô phỏng phát sinh request.",
      messageEn: "Add at least one Client node to emit simulated traffic.",
    });
  }

  let totalClientRps = 0;

  for (const node of doc.nodes) {
    const kind = normalizeLegacyNodeKind(node.kind);
    const cfg = node.config ?? {};
    const outEdges = outgoing.get(node.id) ?? [];
    const inEdges = incoming.get(node.id) ?? [];

    if (kind === "client") {
      const rps = cfg.rps ?? 80;
      totalClientRps += rps;
      if (!Number.isFinite(rps) || rps <= 0) {
        issues.push({
          id: `missing-rps-${node.id}`,
          severity: "error",
          code: "MISSING_REQUIRED_CONFIG",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "Thiếu RPS hợp lệ trên Client",
          titleEn: "Invalid Client RPS",
          messageVi: `Client "${node.label}" cần RPS > 0.`,
          messageEn: `Client "${node.label}" requires RPS > 0.`,
        });
      }
      if (outEdges.length === 0) {
        issues.push({
          id: `client-no-out-${node.id}`,
          severity: "error",
          code: "UNSUPPORTED_COMBINATION",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "Client chưa kết nối tới điểm vào",
          titleEn: "Disconnected traffic source",
          messageVi: `Client "${node.label}" cần kết nối đầu ra tới LB, Gateway hoặc App Server.`,
          messageEn: `Client "${node.label}" has no outgoing connection to a target node.`,
        });
      }
      if (inEdges.length > 0) {
        issues.push({
          id: `into-client-${node.id}`,
          severity: "error",
          code: "INVALID_CONNECTION_INTO_CLIENT",
          nodeIds: [node.id],
          edgeIds: inEdges.map((e) => e.id),
          titleVi: "Kết nối đi ngược vào Client",
          titleEn: "Invalid inbound edge to Client",
          messageVi: `Client "${node.label}" là điểm khởi nguồn tải, không nhận kết nối đi vào.`,
          messageEn: `Client "${node.label}" is an origin traffic emitter and cannot receive inbound connections.`,
        });
      }
    }

    if (PASS_THROUGH_KINDS.has(kind) && outEdges.length === 0) {
      issues.push({
        id: `passthrough-no-out-${node.id}`,
        severity: "error",
        code: "UNSUPPORTED_COMBINATION",
        nodeIds: [node.id],
        edgeIds: [],
        titleVi: "Thành phần định tuyến thiếu đầu ra",
        titleEn: "Router / middleware has no downstream target",
        messageVi: `"${node.label}" (${kind}) không thể tự kết thúc request — hãy nối tới một dịch vụ phía sau.`,
        messageEn: `"${node.label}" (${kind}) requires at least one downstream connection.`,
      });
    }

    if (TERMINAL_OR_EXTERNAL_KINDS.has(kind) && outEdges.length > 0) {
      for (const edge of outEdges) {
        const target = nodeMap.get(edge.targetId);
        const targetKind = target ? normalizeLegacyNodeKind(target.kind) : null;
        if (targetKind === "client" || targetKind === "load_balancer") {
          issues.push({
            id: `invalid-back-route-${edge.id}`,
            severity: "error",
            code: "UNSUPPORTED_COMBINATION",
            nodeIds: [node.id, edge.targetId],
            edgeIds: [edge.id],
            titleVi: "Kết nối ngược từ tầng lưu trữ/ngoài",
            titleEn: "Unsupported upstream link from storage/external tier",
            messageVi: `"${node.label}" không nên gọi ngược lên "${target?.label ?? edge.targetId}".`,
            messageEn: `"${node.label}" cannot route upstream back to "${target?.label ?? edge.targetId}".`,
          });
        }
      }
    }

    if (kind === "rate_limiter") {
      if (cfg.rateLimitEnabled === false) {
        issues.push({
          id: `rl-disabled-${node.id}`,
          severity: "error",
          code: "MISSING_REQUIRED_CONFIG",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "Rate Limiter chưa kích hoạt cấu hình",
          titleEn: "Rate Limiter missing active policy",
          messageVi: `Node "${node.label}" cần bật Rate Limit với ngưỡng dương.`,
          messageEn: `Rate Limiter "${node.label}" must have rate limiting enabled with positive limits.`,
        });
      }
    }

    if (kind === "circuit_breaker") {
      if (cfg.circuitBreakerEnabled === false) {
        issues.push({
          id: `cb-disabled-${node.id}`,
          severity: "error",
          code: "MISSING_REQUIRED_CONFIG",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "Circuit Breaker chưa bật ngưỡng ngắt",
          titleEn: "Circuit Breaker missing threshold config",
          messageVi: `Node "${node.label}" cần bật Circuit Breaker với failureThreshold >= 1.`,
          messageEn: `Circuit Breaker "${node.label}" must enable circuitBreakerEnabled with failureThreshold >= 1.`,
        });
      }
    }

    if (CACHE_KINDS.has(kind) && cfg.missTargetNodeId) {
      const hasTargetEdge = outEdges.some((e) => e.targetId === cfg.missTargetNodeId);
      if (!hasTargetEdge) {
        issues.push({
          id: `miss-target-${node.id}`,
          severity: "error",
          code: "MISSING_REQUIRED_CONFIG",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "Origin khi Cache Miss chưa được nối",
          titleEn: "Cache miss target is not connected",
          messageVi: `"${node.label}" trỏ missTargetNodeId="${cfg.missTargetNodeId}" nhưng thiếu cạnh nối trực tiếp.`,
          messageEn: `"${node.label}" specifies missTargetNodeId="${cfg.missTargetNodeId}" without a matching outgoing edge.`,
        });
      }
    }

    // Resource value sanity checks
    if (
      (cfg.maxConcurrency !== undefined && cfg.maxConcurrency < 1) ||
      (cfg.maxQueueDepth !== undefined && cfg.maxQueueDepth < 0) ||
      (cfg.processingLatencyMs !== undefined && cfg.processingLatencyMs <= 0) ||
      (cfg.hitRate !== undefined && (cfg.hitRate < 0 || cfg.hitRate > 1)) ||
      (cfg.failureProbability !== undefined &&
        (cfg.failureProbability < 0 || cfg.failureProbability > 1))
    ) {
      issues.push({
        id: `invalid-res-${node.id}`,
        severity: "error",
        code: "INVALID_RESOURCE_VALUES",
        nodeIds: [node.id],
        edgeIds: [],
        titleVi: "Thông số tài nguyên không hợp lệ",
        titleEn: "Invalid node resource parameters",
        messageVi: `Node "${node.label}" chứa giá trị sức chứa/độ trễ/xác suất ngoài phạm vi cho phép.`,
        messageEn: `Node "${node.label}" contains out-of-range concurrency, queue, latency, or probability values.`,
      });
    }
  }

  for (const conn of doc.connections) {
    if (
      (conn.baseLatencyMs !== undefined && conn.baseLatencyMs < 0) ||
      (conn.packetLossRate !== undefined &&
        (conn.packetLossRate < 0 || conn.packetLossRate > 1))
    ) {
      issues.push({
        id: `invalid-edge-${conn.id}`,
        severity: "error",
        code: "INVALID_RESOURCE_VALUES",
        nodeIds: [conn.sourceId, conn.targetId],
        edgeIds: [conn.id],
        titleVi: "Thông số kết nối không hợp lệ",
        titleEn: "Invalid connection parameters",
        messageVi: `Kết nối "${conn.id}" có độ trễ âm hoặc packetLossRate ngoài [0, 1].`,
        messageEn: `Connection "${conn.id}" has negative latency or packetLossRate outside [0, 1].`,
      });
    }
  }

  if (totalClientRps > MAX_TOTAL_SIM_RPS) {
    issues.push({
      id: "total-rps-cap",
      severity: "error",
      code: "INVALID_RESOURCE_VALUES",
      nodeIds: clientNodes.map((c) => c.id),
      edgeIds: [],
      titleVi: "Tổng tải RPS vượt giới hạn tài nguyên",
      titleEn: "Aggregate client RPS exceeds ceiling",
      messageVi: `Tổng lưu lượng ${totalClientRps} RPS vượt mức tối đa ${MAX_TOTAL_SIM_RPS} RPS của sandbox.`,
      messageEn: `Combined client traffic (${totalClientRps} RPS) exceeds sandbox ceiling (${MAX_TOTAL_SIM_RPS} RPS).`,
    });
  }

  // 2. Routing loop detection (directed cycle check via 3-color DFS)
  const color = new Map<string, 0 | 1 | 2>();
  const parentEdge = new Map<string, string>();
  const cycleNodeSet = new Set<string>();
  const cycleEdgeSet = new Set<string>();

  for (const n of doc.nodes) color.set(n.id, 0);

  const dfsCycle = (u: string, stack: string[]): void => {
    color.set(u, 1);
    stack.push(u);
    for (const edge of outgoing.get(u) ?? []) {
      const v = edge.targetId;
      const c = color.get(v) ?? 0;
      if (c === 1) {
        const startIdx = stack.indexOf(v);
        if (startIdx >= 0) {
          for (let i = startIdx; i < stack.length; i += 1) {
            const nodeId = stack[i];
            if (nodeId) cycleNodeSet.add(nodeId);
            if (i > startIdx && nodeId) {
              const eId = parentEdge.get(nodeId);
              if (eId) cycleEdgeSet.add(eId);
            }
          }
          cycleEdgeSet.add(edge.id);
        }
      } else if (c === 0) {
        parentEdge.set(v, edge.id);
        dfsCycle(v, stack);
      }
    }
    stack.pop();
    color.set(u, 2);
  };

  for (const n of doc.nodes) {
    if ((color.get(n.id) ?? 0) === 0) {
      dfsCycle(n.id, []);
    }
  }

  if (cycleNodeSet.size > 0) {
    issues.push({
      id: "routing-loop",
      severity: "error",
      code: "ROUTING_LOOP",
      nodeIds: [...cycleNodeSet],
      edgeIds: [...cycleEdgeSet],
      titleVi: "Phát hiện vòng lặp định tuyến (Routing Loop)",
      titleEn: "Accidental routing loop detected",
      messageVi: `Đồ thị chứa chu trình định tuyến khép kín qua ${cycleNodeSet.size} node — yêu cầu sẽ lặp vô hạn.`,
      messageEn: `Topology contains a directed cycle across ${cycleNodeSet.size} nodes, causing infinite request loops.`,
    });
  }

  // 3. Educational Suggestions (non-blocking)
  const reachable = new Set<string>();
  const queue = clientNodes.map((c) => c.id);
  for (const id of queue) reachable.add(id);

  let qHead = 0;
  while (qHead < queue.length) {
    const cur = queue[qHead];
    qHead += 1;
    if (!cur) continue;
    for (const edge of outgoing.get(cur) ?? []) {
      if (!reachable.has(edge.targetId)) {
        reachable.add(edge.targetId);
        queue.push(edge.targetId);
      }
    }
  }

  const unreachableIds = doc.nodes
    .filter((n) => !reachable.has(n.id))
    .map((n) => n.id);
  if (unreachableIds.length > 0 && clientNodes.length > 0) {
    issues.push({
      id: "unreachable-nodes",
      severity: "suggestion",
      code: "UNREACHABLE_NODE",
      nodeIds: unreachableIds,
      edgeIds: [],
      titleVi: "Phát hiện node chưa nhận được lưu lượng",
      titleEn: "Unreachable nodes from traffic sources",
      messageVi: `${unreachableIds.length} node chưa có đường đi từ Client nên sẽ không nhận được request nào.`,
      messageEn: `${unreachableIds.length} node(s) have no path from any Client and will remain idle during simulation.`,
    });
  }

  // Direct client -> DB anti-pattern
  for (const conn of doc.connections) {
    const src = nodeMap.get(conn.sourceId);
    const dst = nodeMap.get(conn.targetId);
    if (!src || !dst) continue;
    const srcKind = normalizeLegacyNodeKind(src.kind);
    const dstKind = normalizeLegacyNodeKind(dst.kind);

    if (srcKind === "client" && DATABASE_KINDS.has(dstKind)) {
      issues.push({
        id: `direct-db-${conn.id}`,
        severity: "suggestion",
        code: "DIRECT_CLIENT_TO_DATABASE",
        nodeIds: [src.id, dst.id],
        edgeIds: [conn.id],
        titleVi: "Client kết nối trực tiếp tới Database",
        titleEn: "Direct Client-to-Database connection",
        messageVi: `Nên đặt API Gateway / App Server giữa "${src.label}" và "${dst.label}" để kiểm soát xác thực, connection pool và rate limiting.`,
        messageEn: `Place an API Gateway or App Server between "${src.label}" and "${dst.label}" for auth, pooling, and rate limiting.`,
      });
    }
  }

  // Cache / CDN without origin fallback
  for (const node of doc.nodes) {
    const kind = normalizeLegacyNodeKind(node.kind);
    const outEdges = outgoing.get(node.id) ?? [];
    if (CACHE_KINDS.has(kind) && outEdges.length === 0 && reachable.has(node.id)) {
      issues.push({
        id: `cache-no-origin-${node.id}`,
        severity: "suggestion",
        code: "CACHE_WITHOUT_ORIGIN",
        nodeIds: [node.id],
        edgeIds: [],
        titleVi: "Cache/CDN chưa có Origin khi miss",
        titleEn: "Cache / CDN without origin fallback",
        messageVi: `"${node.label}" chưa nối tới Database/Origin — mọi cache miss sẽ tự kết thúc thay vì gọi origin.`,
        messageEn: `"${node.label}" has no downstream origin edge; cache misses terminate immediately instead of hitting origin.`,
      });
    }

    if (kind === "message_broker" && reachable.has(node.id)) {
      const hasWorkerDownstream = outEdges.some((e) => {
        const t = nodeMap.get(e.targetId);
        return t && normalizeLegacyNodeKind(t.kind) === "worker";
      });
      if (!hasWorkerDownstream) {
        issues.push({
          id: `broker-no-worker-${node.id}`,
          severity: "suggestion",
          code: "BROKER_WITHOUT_WORKERS",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "Message Broker chưa gắn Worker tiêu thụ",
          titleEn: "Message Broker has no Worker consumer",
          messageVi: `Nối "${node.label}" tới ít nhất một Worker để quan sát bất đồng bộ & xử lý nền.`,
          messageEn: `Connect "${node.label}" to a Worker node to simulate asynchronous consumer processing.`,
        });
      }
    }

    if (
      kind === "external_service" &&
      (node.config?.failureProbability ?? 0) > 0 &&
      reachable.has(node.id)
    ) {
      const upstreamProtected = (incoming.get(node.id) ?? []).some((e) => {
        const src = nodeMap.get(e.sourceId);
        if (!src) return false;
        const sk = normalizeLegacyNodeKind(src.kind);
        return (
          sk === "circuit_breaker" ||
          Boolean(src.config?.circuitBreakerEnabled) ||
          Boolean(src.config?.retryEnabled)
        );
      });
      if (!upstreamProtected) {
        issues.push({
          id: `unprotected-ext-${node.id}`,
          severity: "suggestion",
          code: "UNPROTECTED_EXTERNAL_SERVICE",
          nodeIds: [node.id],
          edgeIds: [],
          titleVi: "External Service dễ lỗi chưa có Circuit Breaker / Retry",
          titleEn: "Faulty External Service lacks Circuit Breaker or Retry",
          messageVi: `"${node.label}" có xác suất lỗi ${Math.round((node.config?.failureProbability ?? 0) * 100)}% nhưng node gọi chưa bật Circuit Breaker hay Retry.`,
          messageEn: `"${node.label}" has ${Math.round((node.config?.failureProbability ?? 0) * 100)}% failure rate with no upstream Circuit Breaker or Retry policy.`,
        });
      }
    }
  }

  // SPOF detection on reachable critical tiers
  const countsByKind = new Map<string, string[]>();
  for (const node of doc.nodes) {
    if (!reachable.has(node.id)) continue;
    const kind = normalizeLegacyNodeKind(node.kind);
    const list = countsByKind.get(kind) ?? [];
    list.push(node.id);
    countsByKind.set(kind, list);
  }

  const spofChecks: Array<{
    kind: string;
    vi: string;
    en: string;
  }> = [
    {
      kind: "load_balancer",
      vi: "Single Load Balancer — nếu LB sập, toàn bộ traffic ingress sẽ gián đoạn.",
      en: "Single Load Balancer — an LB failure interrupts all ingress traffic.",
    },
    {
      kind: "app_server",
      vi: "Chỉ có 1 App Server — nên nhân bản thêm server sau Load Balancer để tránh SPOF.",
      en: "Single App Server instance — duplicate behind a Load Balancer for redundancy.",
    },
    {
      kind: "sql_database",
      vi: "Chỉ có 1 SQL Database đơn lẻ — cân nhắc thêm Database Replica hoặc Cache để giảm SPOF và tải đọc.",
      en: "Single SQL Database without a Read Replica or Cache layer creates a SPOF.",
    },
  ];

  for (const spof of spofChecks) {
    const ids = countsByKind.get(spof.kind) ?? [];
    if (ids.length === 1) {
      const hasReplicaBackup =
        spof.kind === "sql_database" &&
        ((countsByKind.get("database_replica")?.length ?? 0) > 0 ||
          (countsByKind.get("cache")?.length ?? 0) > 0);
      if (!hasReplicaBackup) {
        issues.push({
          id: `spof-${spof.kind}`,
          severity: "suggestion",
          code: "SINGLE_POINT_OF_FAILURE",
          nodeIds: ids,
          edgeIds: [],
          titleVi: "Điểm lỗi đơn (SPOF) tiềm ẩn",
          titleEn: "Potential Single Point of Failure (SPOF)",
          messageVi: spof.vi,
          messageEn: spof.en,
        });
      }
    }
  }

  // Capacity saturation risk
  if (totalClientRps > 0) {
    for (const node of doc.nodes) {
      if (!reachable.has(node.id)) continue;
      const kind = normalizeLegacyNodeKind(node.kind);
      if (
        kind === "app_server" ||
        kind === "microservice" ||
        kind === "sql_database" ||
        kind === "worker"
      ) {
        const conc = node.config?.maxConcurrency ?? 12;
        const latMs = node.config?.processingLatencyMs ?? 15;
        const estMaxRps = (conc * 1000) / Math.max(1, latMs);
        // Only warn when single node tier sits directly on path and RPS exceeds 1.15x capacity
        const siblingCount = countsByKind.get(kind)?.length ?? 1;
        if (totalClientRps / siblingCount > estMaxRps * 1.15) {
          issues.push({
            id: `sat-risk-${node.id}`,
            severity: "suggestion",
            code: "CAPACITY_SATURATION_RISK",
            nodeIds: [node.id],
            edgeIds: [],
            titleVi: "Nguy cơ quá tải hàng đợi",
            titleEn: "Capacity saturation risk",
            messageVi: `Tải ước tính (~${Math.round(totalClientRps / siblingCount)} RPS/node) vượt năng lực lý thuyết ~${Math.round(estMaxRps)} RPS của "${node.label}".`,
            messageEn: `Estimated load (~${Math.round(totalClientRps / siblingCount)} RPS/node) exceeds theoretical ~${Math.round(estMaxRps)} RPS capacity of "${node.label}".`,
          });
        }
      }
    }
  }

  // Single region group hint
  const regionGroups = (doc.groups ?? []).filter((g) => g.kind === "region");
  if (regionGroups.length === 1) {
    issues.push({
      id: "single-region-group",
      severity: "suggestion",
      code: "SINGLE_REGION_DEPLOYMENT",
      nodeIds: regionGroups[0]?.memberNodeIds ?? [],
      edgeIds: [],
      titleVi: "Triển khai đơn Region",
      titleEn: "Single-region deployment",
      messageVi: "Toàn bộ thành phần đang nằm trong 1 Region; cân nhắc thêm Region dự phòng cho kịch bản DR.",
      messageEn: "All grouped components reside in a single Region; consider multi-region failover for higher resilience.",
    });
  }

  const errors = issues.filter((i) => i.severity === "error");
  const suggestions = issues.filter((i) => i.severity === "suggestion");

  return {
    validForSimulation: errors.length === 0,
    errors,
    suggestions,
    issues,
  };
}
