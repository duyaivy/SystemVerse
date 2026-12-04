import type {
  ArchitectureDocument,
  ArchitectureNodeDoc,
  PlaygroundComponentKind,
} from "@/lib/backendContracts";
import { normalizeLegacyNodeKind } from "@/lib/playground/catalog";

export interface ModeledNodeCostBreakdown {
  readonly nodeId: string;
  readonly label: string;
  readonly kind: PlaygroundComponentKind;
  readonly replicas: number;
  readonly monthlyUsd: number;
  readonly formula: string;
}

export interface ModeledCostEstimate {
  readonly currency: "USD";
  readonly monthlyUsd: number;
  readonly regionCount: number;
  readonly multiRegionOverheadUsd: number;
  readonly unitAssumptionsVi: string;
  readonly unitAssumptionsEn: string;
  readonly disclaimerVi: string;
  readonly disclaimerEn: string;
  readonly breakdown: ReadonlyArray<ModeledNodeCostBreakdown>;
}

interface NodeCostRule {
  readonly baseMonthlyUsd: number;
  readonly perConcurrencyUsd: number;
  readonly perCacheCapUnitUsd?: number;
  readonly perPartitionUsd?: number;
  readonly label: string;
}

const NODE_COST_RULES: Readonly<Record<PlaygroundComponentKind, NodeCostRule>> = {
  client: { baseMonthlyUsd: 0, perConcurrencyUsd: 0, label: "Synthetic Traffic Emitter" },
  dns: { baseMonthlyUsd: 15, perConcurrencyUsd: 0, perCacheCapUnitUsd: 0.02, label: "Managed DNS Pool" },
  cdn: { baseMonthlyUsd: 45, perConcurrencyUsd: 0, perCacheCapUnitUsd: 0.12, label: "Edge CDN Tier" },
  reverse_proxy: { baseMonthlyUsd: 30, perConcurrencyUsd: 0.4, label: "Reverse Proxy Node" },
  load_balancer: { baseMonthlyUsd: 35, perConcurrencyUsd: 0.35, label: "L7 Load Balancer" },
  api_gateway: { baseMonthlyUsd: 55, perConcurrencyUsd: 0.5, label: "Managed API Gateway" },
  app_server: { baseMonthlyUsd: 65, perConcurrencyUsd: 1.8, label: "App Compute Instance" },
  microservice: { baseMonthlyUsd: 60, perConcurrencyUsd: 1.7, label: "Microservice Pod" },
  sql_database: { baseMonthlyUsd: 140, perConcurrencyUsd: 4.5, label: "Primary SQL Instance" },
  nosql_database: { baseMonthlyUsd: 110, perConcurrencyUsd: 2.8, label: "NoSQL Cluster Node" },
  database_replica: { baseMonthlyUsd: 115, perConcurrencyUsd: 3.5, label: "Read Replica Node" },
  cache: { baseMonthlyUsd: 55, perConcurrencyUsd: 0, perCacheCapUnitUsd: 0.45, label: "In-Memory Cache" },
  message_broker: { baseMonthlyUsd: 85, perConcurrencyUsd: 1.1, perPartitionUsd: 8, label: "Event Broker Cluster" },
  worker: { baseMonthlyUsd: 45, perConcurrencyUsd: 1.5, label: "Async Worker Pool" },
  object_storage: { baseMonthlyUsd: 40, perConcurrencyUsd: 0.6, label: "Object Storage Tier" },
  search_service: { baseMonthlyUsd: 95, perConcurrencyUsd: 2.2, label: "Search Index Cluster" },
  rate_limiter: { baseMonthlyUsd: 30, perConcurrencyUsd: 0.02, label: "Distributed Limiter State" },
  circuit_breaker: { baseMonthlyUsd: 18, perConcurrencyUsd: 0.01, label: "Resilience Sidecar" },
  external_service: { baseMonthlyUsd: 25, perConcurrencyUsd: 0.5, label: "External API Metering" },
};

const MULTI_REGION_OVERHEAD_USD = 120;

function computeNodeMonthlyCost(node: ArchitectureNodeDoc): ModeledNodeCostBreakdown {
  const kind = normalizeLegacyNodeKind(node.kind);
  const cfg = node.config ?? {};
  const rule = NODE_COST_RULES[kind];
  const replicas = Math.max(1, cfg.replicas ?? 1);

  if (kind === "client") {
    return {
      nodeId: node.id,
      label: node.label,
      kind,
      replicas: 1,
      monthlyUsd: 0,
      formula: "Synthetic client ($0)",
    };
  }

  const concurrency = Math.max(
    0,
    cfg.connectionPoolSize ?? cfg.maxConcurrency ?? cfg.consumerCount ?? 0,
  );
  const cacheUnits = cfg.capacity ?? 0;
  const partitions = cfg.partitionCount ?? 0;

  const singleUnitUsd =
    rule.baseMonthlyUsd +
    concurrency * rule.perConcurrencyUsd +
    (rule.perCacheCapUnitUsd ? cacheUnits * rule.perCacheCapUnitUsd : 0) +
    (rule.perPartitionUsd ? partitions * rule.perPartitionUsd : 0);

  const monthlyUsd = Math.round(singleUnitUsd * replicas);
  const parts: string[] = [`$${rule.baseMonthlyUsd} base`];
  if (concurrency > 0 && rule.perConcurrencyUsd > 0) {
    parts.push(`${concurrency}×$${rule.perConcurrencyUsd} pool/conc`);
  }
  if (cacheUnits > 0 && rule.perCacheCapUnitUsd) {
    parts.push(`${cacheUnits}×$${rule.perCacheCapUnitUsd} cache`);
  }
  if (partitions > 0 && rule.perPartitionUsd) {
    parts.push(`${partitions}×$${rule.perPartitionUsd} part`);
  }
  if (replicas > 1) {
    parts.push(`× ${replicas} replicas`);
  }

  return {
    nodeId: node.id,
    label: node.label,
    kind,
    replicas,
    monthlyUsd,
    formula: parts.join(" + "),
  };
}

/**
 * Deterministic modeled monthly USD cost estimator for educational architecture
 * trade-off comparisons. Explicitly NOT live cloud provider pricing.
 */
export function estimateModeledMonthlyCost(
  doc: ArchitectureDocument,
): ModeledCostEstimate {
  const breakdown = doc.nodes.map(computeNodeMonthlyCost);
  const regionCount = Math.max(
    1,
    (doc.groups ?? []).filter((g) => g.kind === "region").length,
  );
  const multiRegionOverheadUsd =
    regionCount > 1 ? (regionCount - 1) * MULTI_REGION_OVERHEAD_USD : 0;

  const nodeSum = breakdown.reduce((acc, item) => acc + item.monthlyUsd, 0);
  const monthlyUsd = nodeSum + multiRegionOverheadUsd;

  return {
    currency: "USD",
    monthlyUsd,
    regionCount,
    multiRegionOverheadUsd,
    unitAssumptionsVi:
      "Ước tính theo mô hình giáo dục (USD/tháng): Compute/DB tính theo base instance + concurrency/connection pool; Cache/CDN tính theo dung lượng cache; Broker tính theo số partition; +$120/tháng cho mỗi vùng triển khai bổ sung.",
    unitAssumptionsEn:
      "Educational unit model (USD/month): Compute/DB scale by base instance + concurrency/connection pool; Cache/CDN scale by capacity units; Broker adds $8/partition; +$120/month per additional region group.",
    disclaimerVi:
      "Đây là chi phí mô hình hóa phục vụ so sánh đánh đổi kiến trúc, KHÔNG phải bảng giá cloud thực tế hay báo giá nhà cung cấp.",
    disclaimerEn:
      "Modeled educational cost estimate for architectural trade-off comparison only — NOT live cloud pricing or vendor quotes.",
    breakdown,
  };
}
