"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Copy,
  Flame,
  Info,
  Layers,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  FaultAction,
  NodeSnapshot,
} from "@/engine/types";
import type {
  ArchitectureConnectionDoc,
  ArchitectureGroupDoc,
  ArchitectureNodeConfig,
  ArchitectureNodeDoc,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import {
  getComponentCatalogItem,
  normalizeLegacyNodeKind,
  type InspectorSectionId,
} from "@/lib/playground/catalog";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface PlaygroundNodeInspectorProps {
  readonly node: ArchitectureNodeDoc | null;
  readonly allNodes: ReadonlyArray<ArchitectureNodeDoc>;
  readonly outgoingConnections: ReadonlyArray<ArchitectureConnectionDoc>;
  readonly groups: ReadonlyArray<ArchitectureGroupDoc>;
  readonly nodeSnapshot: NodeSnapshot | null;
  readonly simInitialized: boolean;
  readonly selectedCount: number;
  readonly onUpdateNode: (
    nodeId: string,
    patch: {
      readonly label?: string;
      readonly configPatch?: Partial<ArchitectureNodeConfig>;
    },
  ) => void;
  readonly onDuplicateNode: (nodeId: string) => void;
  readonly onDeleteNode: (nodeId: string) => void;
  readonly onAssignGroupMember: (
    groupId: string,
    nodeId: string,
    member: boolean,
  ) => void;
  readonly onDeleteGroup: (groupId: string) => void;
  readonly onInjectFault: (action: FaultAction) => void;
}

const INPUT_CLS =
  "h-7 w-full rounded border border-border bg-surface-elevated px-2 text-xs text-foreground focus:border-accent focus:outline-none";
const SELECT_CLS =
  "h-7 w-full rounded border border-border bg-surface-elevated px-2 text-xs text-foreground focus:border-accent focus:outline-none";
const LABEL_CLS = "block text-[11px] font-medium text-muted-foreground mb-1";

function clampNumber(
  raw: string,
  min: number,
  max: number,
  integer: boolean,
): number | null {
  if (raw.trim() === "") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  const bounded = Math.min(max, Math.max(min, parsed));
  return integer ? Math.round(bounded) : Math.round(bounded * 100) / 100;
}

function SectionCard({
  title,
  children,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section className="rounded-md border border-border bg-surface/80 p-3 space-y-2.5">
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h4>
      {children}
    </section>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly disabled?: boolean;
}): React.JSX.Element {
  return (
    <label
      className={cn(
        "flex items-center justify-between gap-2 text-xs text-foreground",
        disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
      )}
    >
      <span>{label}</span>
      <input
        type="checkbox"
        className="h-3.5 w-3.5 rounded border-border accent-[var(--sv-accent)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  integer = true,
  suffix,
  onCommit,
}: {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step?: number;
  readonly integer?: boolean;
  readonly suffix?: string;
  readonly onCommit: (next: number) => void;
}): React.JSX.Element {
  return (
    <div>
      <label className={LABEL_CLS}>
        {label}
        {suffix ? <span className="ml-1 text-[10px] opacity-75">({suffix})</span> : null}
      </label>
      <input
        type="number"
        className={INPUT_CLS}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const next = clampNumber(e.target.value, min, max, integer);
          if (next !== null) {
            onCommit(next);
          }
        }}
      />
    </div>
  );
}

export function PlaygroundNodeInspector({
  node,
  allNodes,
  outgoingConnections,
  groups,
  nodeSnapshot,
  simInitialized,
  selectedCount,
  onUpdateNode,
  onDuplicateNode,
  onDeleteNode,
  onAssignGroupMember,
  onDeleteGroup,
  onInjectFault,
}: PlaygroundNodeInspectorProps): React.JSX.Element {
  const locale = useLocale();
  const [labelDraft, setLabelDraft] = React.useState<string>(node?.label ?? "");

  React.useEffect(() => {
    setLabelDraft(node?.label ?? "");
  }, [node?.id, node?.label]);

  const nodeMap = React.useMemo(() => {
    const map = new Map<string, ArchitectureNodeDoc>();
    for (const item of allNodes) {
      map.set(item.id, item);
    }
    return map;
  }, [allNodes]);

  if (!node) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-surface/50 p-6 text-center">
        <Info className="h-5 w-5 text-muted-foreground" />
        <p className="text-xs font-medium text-foreground">
          {selectedCount > 1
            ? tBi(
                locale,
                `Đang chọn ${selectedCount} thành phần`,
                `${selectedCount} nodes selected`,
              )
            : tBi(
                locale,
                "Chưa chọn thành phần",
                "No component selected",
              )}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {selectedCount > 1
            ? tBi(
                locale,
                "Chọn duy nhất 1 thành phần trên canvas để xem và chỉnh sửa cấu hình chi tiết.",
                "Select a single node on the canvas to inspect and edit its configuration.",
              )
            : tBi(
                locale,
                "Nhấp vào một thành phần hoặc đường kết nối trong mô hình 3D để cấu hình.",
                "Click a node or connection in the 3D topology to inspect and configure it.",
              )}
        </p>
      </div>
    );
  }

  const catalogItem = getComponentCatalogItem(node.kind);
  const normalizedKind = normalizeLegacyNodeKind(node.kind);
  const cfg: ArchitectureNodeConfig = {
    ...catalogItem.defaultConfig,
    ...(node.config ?? {}),
  };

  const updateConfig = (patch: Partial<ArchitectureNodeConfig>): void => {
    onUpdateNode(node.id, { configPatch: patch });
  };

  const commitLabel = (raw: string): void => {
    const trimmed = raw.trim();
    if (trimmed.length > 0 && trimmed !== node.label) {
      onUpdateNode(node.id, { label: trimmed.slice(0, 80) });
    }
  };

  const isDatabaseKind =
    normalizedKind === "sql_database" ||
    normalizedKind === "nosql_database" ||
    normalizedKind === "database_replica";

  const supportsWeight =
    normalizedKind === "app_server" ||
    normalizedKind === "microservice" ||
    normalizedKind === "search_service" ||
    normalizedKind === "worker";

  const statusBadgeVariant =
    nodeSnapshot?.status === "failed"
      ? "danger"
      : nodeSnapshot?.status === "degraded"
        ? "warning"
        : "success";

  const statusLabel =
    nodeSnapshot?.status === "failed"
      ? tBi(locale, "Lỗi (Failed)", "Failed")
      : nodeSnapshot?.status === "degraded"
        ? tBi(locale, "Suy giảm (Degraded)", "Degraded")
        : tBi(locale, "Khỏe mạnh (Healthy)", "Healthy");

  const renderSection = (section: InspectorSectionId): React.ReactNode => {
    switch (section) {
      case "traffic": {
        const arrivalKind = cfg.arrivalKind ?? "poisson";
        const rps = cfg.rps ?? 80;
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Lưu lượng phát sinh (Client)", "Traffic Generation")}
          >
            <div>
              <label className={LABEL_CLS}>
                {tBi(locale, "Kiểu phân phối request", "Arrival Pattern")}
              </label>
              <select
                className={SELECT_CLS}
                value={arrivalKind}
                onChange={(e) =>
                  updateConfig({
                    arrivalKind: e.target.value as ArchitectureNodeConfig["arrivalKind"],
                  })
                }
              >
                <option value="poisson">Poisson</option>
                <option value="constant">{tBi(locale, "Constant (Đều)", "Constant")}</option>
                <option value="burst">{tBi(locale, "Burst (Đột biến)", "Burst")}</option>
                <option value="step">{tBi(locale, "Step (Bậc thang)", "Step")}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={tBi(locale, "Tốc độ nền (RPS)", "Base RPS")}
                value={rps}
                min={1}
                max={10000}
                suffix="req/s"
                onCommit={(next) => updateConfig({ rps: next })}
              />
              <NumberField
                label={tBi(locale, "Timeout request", "Request Timeout")}
                value={cfg.requestTimeoutMs ?? 5000}
                min={50}
                max={120000}
                suffix="ms"
                onCommit={(next) => updateConfig({ requestTimeoutMs: next })}
              />
            </div>
            {arrivalKind === "burst" ? (
              <div className="grid grid-cols-3 gap-2">
                <NumberField
                  label="Burst RPS"
                  value={cfg.burstRps ?? Math.max(rps, rps * 3)}
                  min={1}
                  max={15000}
                  onCommit={(next) => updateConfig({ burstRps: next })}
                />
                <NumberField
                  label={tBi(locale, "Chu kỳ", "Every")}
                  value={cfg.burstEveryMs ?? 4000}
                  min={100}
                  max={60000}
                  suffix="ms"
                  onCommit={(next) => updateConfig({ burstEveryMs: next })}
                />
                <NumberField
                  label={tBi(locale, "Thời lượng", "Duration")}
                  value={cfg.burstDurationMs ?? 1000}
                  min={50}
                  max={30000}
                  suffix="ms"
                  onCommit={(next) => updateConfig({ burstDurationMs: next })}
                />
              </div>
            ) : null}
          </SectionCard>
        );
      }

      case "capacity": {
        const effectiveConcurrency = isDatabaseKind
          ? (cfg.connectionPoolSize ?? cfg.maxConcurrency ?? 12)
          : (cfg.maxConcurrency ?? 16);
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Năng lực & Hàng đợi", "Capacity & Queueing")}
          >
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={
                  isDatabaseKind
                    ? tBi(locale, "Đồng thời / Pool", "Max Concurrency")
                    : tBi(locale, "Xử lý đồng thời", "Max Concurrency")
                }
                value={effectiveConcurrency}
                min={1}
                max={10000}
                onCommit={(next) =>
                  isDatabaseKind
                    ? updateConfig({ maxConcurrency: next, connectionPoolSize: next })
                    : updateConfig({ maxConcurrency: next })
                }
              />
              <NumberField
                label={tBi(locale, "Độ sâu hàng đợi", "Max Queue Depth")}
                value={cfg.maxQueueDepth ?? 128}
                min={0}
                max={100000}
                onCommit={(next) => updateConfig({ maxQueueDepth: next })}
              />
            </div>
            {supportsWeight ? (
              <NumberField
                label={tBi(locale, "Trọng số (Weighted LB)", "Routing Weight")}
                value={cfg.weight ?? 1}
                min={1}
                max={100}
                onCommit={(next) => updateConfig({ weight: next })}
              />
            ) : null}
            {normalizedKind === "object_storage" ? (
              <ToggleField
                label={tBi(locale, "Node đầu cuối (Terminal)", "Terminal Node")}
                checked={cfg.isTerminal ?? true}
                onChange={(checked) => updateConfig({ isTerminal: checked })}
              />
            ) : null}
          </SectionCard>
        );
      }

      case "latency": {
        const dist = cfg.latencyDistribution ?? "constant";
        const showJitter = dist === "uniform" || dist === "normal";
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Độ trễ xử lý", "Processing Latency")}
          >
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={tBi(locale, "Độ trễ trung bình", "Processing Latency")}
                value={cfg.processingLatencyMs ?? 15}
                min={0.5}
                max={30000}
                step={0.5}
                integer={false}
                suffix="ms"
                onCommit={(next) => updateConfig({ processingLatencyMs: next })}
              />
              <div>
                <label className={LABEL_CLS}>
                  {tBi(locale, "Phân phối", "Distribution")}
                </label>
                <select
                  className={SELECT_CLS}
                  value={dist}
                  onChange={(e) =>
                    updateConfig({
                      latencyDistribution: e.target
                        .value as ArchitectureNodeConfig["latencyDistribution"],
                    })
                  }
                >
                  <option value="constant">Constant</option>
                  <option value="uniform">Uniform</option>
                  <option value="normal">Normal</option>
                  <option value="lognormal">Lognormal</option>
                  <option value="exponential">Exponential</option>
                </select>
              </div>
            </div>
            {showJitter ? (
              <NumberField
                label={tBi(locale, "Biến động / StdDev", "Jitter / StdDev")}
                value={
                  cfg.latencyJitterMs ??
                  Math.round((cfg.processingLatencyMs ?? 15) * 0.2)
                }
                min={0}
                max={10000}
                step={0.5}
                integer={false}
                suffix="ms"
                onCommit={(next) => updateConfig({ latencyJitterMs: next })}
              />
            ) : null}
          </SectionCard>
        );
      }

      case "routing": {
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Định tuyến Downstream", "Downstream Routing")}
          >
            <div>
              <label className={LABEL_CLS}>
                {tBi(locale, "Thuật toán cân bằng tải", "Routing Strategy")}
              </label>
              <select
                className={SELECT_CLS}
                value={cfg.strategy ?? "round_robin"}
                onChange={(e) =>
                  updateConfig({
                    strategy: e.target.value as ArchitectureNodeConfig["strategy"],
                  })
                }
              >
                <option value="round_robin">Round Robin</option>
                <option value="weighted_round_robin">Weighted Round Robin</option>
                <option value="least_connections">Least Connections</option>
                <option value="consistent_hash">Consistent Hash</option>
                <option value="random">Random</option>
              </select>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground">
                {tBi(
                  locale,
                  `Đích đầu ra (${outgoingConnections.length})`,
                  `Outgoing Targets (${outgoingConnections.length})`,
                )}
              </p>
              {outgoingConnections.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic">
                  {tBi(
                    locale,
                    "Chưa có kết nối đầu ra.",
                    "No outgoing connections.",
                  )}
                </p>
              ) : (
                <ul className="space-y-1">
                  {outgoingConnections.map((conn) => {
                    const target = nodeMap.get(conn.targetId);
                    return (
                      <li
                        key={conn.id}
                        className="flex items-center justify-between rounded border border-border/60 bg-surface-elevated/60 px-2 py-1 text-[11px]"
                      >
                        <span className="truncate text-foreground">
                          {target ? target.label : conn.targetId}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {conn.weight !== undefined ? (
                            <Badge variant="muted">w:{conn.weight}</Badge>
                          ) : null}
                          {conn.enabled === false ? (
                            <Badge variant="danger">
                              {tBi(locale, "Ngắt", "Off")}
                            </Badge>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </SectionCard>
        );
      }

      case "healthCheck": {
        const enabled = cfg.healthCheckEnabled !== false;
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Kiểm tra sức khỏe (Health Check)", "Health Checks")}
          >
            <ToggleField
              label={tBi(locale, "Bật kiểm tra định kỳ", "Enable Active Probes")}
              checked={enabled}
              onChange={(checked) => updateConfig({ healthCheckEnabled: checked })}
            />
            {enabled ? (
              <div className="grid grid-cols-3 gap-2">
                <NumberField
                  label={tBi(locale, "Chu kỳ", "Interval")}
                  value={cfg.healthCheckIntervalMs ?? 500}
                  min={100}
                  max={30000}
                  suffix="ms"
                  onCommit={(next) => updateConfig({ healthCheckIntervalMs: next })}
                />
                <NumberField
                  label={tBi(locale, "Ngưỡng lỗi", "Fail Thr.")}
                  value={cfg.unhealthyThreshold ?? 2}
                  min={1}
                  max={20}
                  onCommit={(next) => updateConfig({ unhealthyThreshold: next })}
                />
                <NumberField
                  label={tBi(locale, "Ngưỡng hồi", "Pass Thr.")}
                  value={cfg.healthyThreshold ?? 2}
                  min={1}
                  max={20}
                  onCommit={(next) => updateConfig({ healthyThreshold: next })}
                />
              </div>
            ) : null}
          </SectionCard>
        );
      }

      case "cache": {
        const hitRatePct = Math.round((cfg.hitRate ?? 0.85) * 100);
        const outgoingTargetIds = new Set(
          outgoingConnections.map((conn) => conn.targetId),
        );
        const otherNodes = allNodes.filter(
          (candidate) =>
            candidate.id !== node.id && !outgoingTargetIds.has(candidate.id),
        );

        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Cấu hình Cache / TTL", "Cache & TTL Behavior")}
          >
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-medium text-muted-foreground">
                  {tBi(locale, "Tỉ lệ Hit mục tiêu", "Target Hit Rate")}
                </span>
                <span className="font-mono text-foreground">{hitRatePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                className="w-full accent-[var(--sv-accent)]"
                value={hitRatePct}
                onChange={(e) => {
                  const pct = clampNumber(e.target.value, 0, 100, true);
                  if (pct !== null) {
                    updateConfig({ hitRate: Math.round(pct) / 100 });
                  }
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={tBi(locale, "Độ trễ Hit", "Hit Latency")}
                value={cfg.hitLatencyMs ?? 2}
                min={0.5}
                max={5000}
                step={0.5}
                integer={false}
                suffix="ms"
                onCommit={(next) => updateConfig({ hitLatencyMs: next })}
              />
              <NumberField
                label={tBi(locale, "Độ trễ Miss", "Miss Latency")}
                value={cfg.missLatencyMs ?? 12}
                min={1}
                max={30000}
                step={0.5}
                integer={false}
                suffix="ms"
                onCommit={(next) => updateConfig({ missLatencyMs: next })}
              />
              <NumberField
                label={tBi(locale, "Sức chứa (Keys)", "Capacity")}
                value={cfg.capacity ?? 64}
                min={1}
                max={100000}
                onCommit={(next) => updateConfig({ capacity: next })}
              />
              <NumberField
                label="TTL"
                value={cfg.ttlMs ?? 5000}
                min={50}
                max={3600000}
                suffix="ms"
                onCommit={(next) => updateConfig({ ttlMs: next })}
              />
              <NumberField
                label={tBi(locale, "Không gian khóa", "Key Space")}
                value={cfg.keySpaceSize ?? 48}
                min={4}
                max={100000}
                onCommit={(next) => updateConfig({ keySpaceSize: next })}
              />
              <div>
                <label className={LABEL_CLS}>
                  {tBi(locale, "Thuật toán thay thế", "Eviction Policy")}
                </label>
                <select
                  className={SELECT_CLS}
                  value={cfg.evictionPolicy ?? "lru"}
                  onChange={(e) =>
                    updateConfig({
                      evictionPolicy: e.target
                        .value as ArchitectureNodeConfig["evictionPolicy"],
                    })
                  }
                >
                  <option value="lru">LRU</option>
                  <option value="lfu">LFU</option>
                  <option value="fifo">FIFO</option>
                </select>
              </div>
            </div>

            {normalizedKind === "cache" ? (
              <div>
                <label className={LABEL_CLS}>
                  {tBi(locale, "Chính sách ghi", "Write Policy")}
                </label>
                <select
                  className={SELECT_CLS}
                  value={cfg.writePolicy ?? "cache_aside"}
                  onChange={(e) =>
                    updateConfig({
                      writePolicy: e.target
                        .value as ArchitectureNodeConfig["writePolicy"],
                    })
                  }
                >
                  <option value="cache_aside">Cache-Aside</option>
                  <option value="read_through">Read-Through</option>
                  <option value="write_through">Write-Through</option>
                  <option value="write_back">Write-Back</option>
                </select>
              </div>
            ) : null}

            <div>
              <label className={LABEL_CLS}>
                {tBi(locale, "Đích khi Cache Miss", "Miss Target Node")}
              </label>
              <select
                className={SELECT_CLS}
                value={cfg.missTargetNodeId ?? ""}
                onChange={(e) =>
                  updateConfig({
                    missTargetNodeId:
                      e.target.value === "" ? undefined : e.target.value,
                  })
                }
              >
                <option value="">
                  {tBi(locale, "Tự động (Outgoing đầu tiên)", "Auto (First outgoing)")}
                </option>
                {outgoingConnections.map((conn) => {
                  const target = nodeMap.get(conn.targetId);
                  return (
                    <option key={conn.id} value={conn.targetId}>
                      {target ? `${target.label} (${target.id})` : conn.targetId}
                    </option>
                  );
                })}
                {otherNodes.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.label} ({candidate.id})
                  </option>
                ))}
              </select>
            </div>

            {normalizedKind === "cache" || normalizedKind === "cdn" ? (
              <div className="space-y-1.5 pt-1">
                <ToggleField
                  label={tBi(
                    locale,
                    "Singleflight (Gộp Miss trùng khóa)",
                    "Singleflight Coalescing",
                  )}
                  checked={cfg.singleflightEnabled ?? false}
                  onChange={(checked) =>
                    updateConfig({ singleflightEnabled: checked })
                  }
                />
                <ToggleField
                  label={tBi(
                    locale,
                    "Bộ lọc chống Cache Penetration",
                    "Penetration Guard Filter",
                  )}
                  checked={cfg.penetrationFilterEnabled ?? false}
                  onChange={(checked) =>
                    updateConfig({ penetrationFilterEnabled: checked })
                  }
                />
              </div>
            ) : null}
          </SectionCard>
        );
      }

      case "database": {
        const writeRatioPct = Math.round((cfg.writeRatio ?? 0.25) * 100);
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Cơ sở dữ liệu (Database)", "Database Parameters")}
          >
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={tBi(locale, "Connection Pool", "Connection Pool")}
                value={cfg.connectionPoolSize ?? cfg.maxConcurrency ?? 12}
                min={1}
                max={10000}
                onCommit={(next) =>
                  updateConfig({ connectionPoolSize: next, maxConcurrency: next })
                }
              />
              <NumberField
                label={tBi(locale, "Độ trễ ghi", "Write Latency")}
                value={cfg.writeLatencyMs ?? 26}
                min={1}
                max={30000}
                step={0.5}
                integer={false}
                suffix="ms"
                onCommit={(next) => updateConfig({ writeLatencyMs: next })}
              />
            </div>
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-medium text-muted-foreground">
                  {tBi(locale, "Tỉ lệ thao tác Ghi (Write)", "Write Ratio")}
                </span>
                <span className="font-mono text-foreground">{writeRatioPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                className="w-full accent-[var(--sv-accent)]"
                value={writeRatioPct}
                onChange={(e) => {
                  const pct = clampNumber(e.target.value, 0, 100, true);
                  if (pct !== null) {
                    updateConfig({ writeRatio: pct / 100 });
                  }
                }}
              />
            </div>
            <ToggleField
              label={tBi(locale, "Node đầu cuối (Terminal)", "Terminal Node")}
              checked={cfg.isTerminal ?? false}
              onChange={(checked) => updateConfig({ isTerminal: checked })}
            />
          </SectionCard>
        );
      }

      case "replica": {
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Bản sao đọc (Read Replica)", "Read Replica")}
          >
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={tBi(locale, "Độ trễ đồng bộ (Lag)", "Replica Lag")}
                value={cfg.replicaLagMs ?? 180}
                min={0}
                max={60000}
                suffix="ms"
                onCommit={(next) => updateConfig({ replicaLagMs: next })}
              />
              <NumberField
                label={tBi(locale, "Connection Pool", "Connection Pool")}
                value={cfg.connectionPoolSize ?? cfg.maxConcurrency ?? 16}
                min={1}
                max={10000}
                onCommit={(next) =>
                  updateConfig({ connectionPoolSize: next, maxConcurrency: next })
                }
              />
            </div>
            <ToggleField
              label={tBi(locale, "Node đầu cuối (Terminal)", "Terminal Node")}
              checked={cfg.isTerminal ?? true}
              onChange={(checked) => updateConfig({ isTerminal: checked })}
            />
          </SectionCard>
        );
      }

      case "broker": {
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Hàng đợi & Message Broker", "Broker & Messaging")}
          >
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={tBi(locale, "Số phân vùng (Partitions)", "Partitions")}
                value={cfg.partitionCount ?? 4}
                min={1}
                max={128}
                onCommit={(next) => updateConfig({ partitionCount: next })}
              />
              <NumberField
                label={tBi(locale, "Số Consumer", "Consumers")}
                value={cfg.consumerCount ?? 2}
                min={1}
                max={256}
                onCommit={(next) => updateConfig({ consumerCount: next })}
              />
              <NumberField
                label={tBi(locale, "Số lần thử tối đa", "Max Delivery Attempts")}
                value={cfg.maxDeliveryAttempts ?? 3}
                min={1}
                max={20}
                onCommit={(next) => updateConfig({ maxDeliveryAttempts: next })}
              />
              <div>
                <label className={LABEL_CLS}>
                  {tBi(locale, "Ngữ nghĩa giao tin", "Delivery Semantics")}
                </label>
                <select
                  className={SELECT_CLS}
                  value={cfg.deliverySemantics ?? "at_least_once"}
                  onChange={(e) =>
                    updateConfig({
                      deliverySemantics: e.target
                        .value as ArchitectureNodeConfig["deliverySemantics"],
                    })
                  }
                >
                  <option value="at_most_once">At-Most-Once</option>
                  <option value="at_least_once">At-Least-Once</option>
                  <option value="effectively_once_scoped">
                    Effectively-Once (Scoped)
                  </option>
                </select>
              </div>
            </div>
            <ToggleField
              label={tBi(
                locale,
                "Bật Dead-Letter Queue (DLQ)",
                "Enable Dead-Letter Queue (DLQ)",
              )}
              checked={cfg.dlqEnabled ?? true}
              onChange={(checked) => updateConfig({ dlqEnabled: checked })}
            />
          </SectionCard>
        );
      }

      case "rateLimit": {
        const alwaysOn = normalizedKind === "rate_limiter";
        const enabled = alwaysOn || Boolean(cfg.rateLimitEnabled);
        const strategy = cfg.rateLimitStrategy ?? "token_bucket";
        const isWindowStrategy =
          strategy === "fixed_window" || strategy === "sliding_window";
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Giới hạn tốc độ (Rate Limit)", "Rate Limiting")}
          >
            {alwaysOn ? (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {tBi(locale, "Trạng thái", "Status")}
                </span>
                <Badge variant="accent">
                  {tBi(locale, "Luôn kích hoạt", "Always Active")}
                </Badge>
              </div>
            ) : (
              <ToggleField
                label={tBi(locale, "Bật Rate Limiter", "Enable Rate Limiter")}
                checked={enabled}
                onChange={(checked) => updateConfig({ rateLimitEnabled: checked })}
              />
            )}
            {enabled ? (
              <>
                <div>
                  <label className={LABEL_CLS}>
                    {tBi(locale, "Thuật toán", "Algorithm")}
                  </label>
                  <select
                    className={SELECT_CLS}
                    value={strategy}
                    onChange={(e) =>
                      updateConfig({
                        rateLimitStrategy: e.target
                          .value as ArchitectureNodeConfig["rateLimitStrategy"],
                      })
                    }
                  >
                    <option value="token_bucket">Token Bucket</option>
                    <option value="leaky_bucket">Leaky Bucket</option>
                    <option value="fixed_window">Fixed Window</option>
                    <option value="sliding_window">Sliding Window</option>
                  </select>
                </div>
                {isWindowStrategy ? (
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label={tBi(locale, "Giới hạn / cửa sổ", "Window Limit")}
                      value={cfg.rateLimitLimit ?? 60}
                      min={1}
                      max={100000}
                      onCommit={(next) => updateConfig({ rateLimitLimit: next })}
                    />
                    <NumberField
                      label={tBi(locale, "Kích thước cửa sổ", "Window Size")}
                      value={cfg.rateLimitWindowMs ?? 1000}
                      min={100}
                      max={60000}
                      suffix="ms"
                      onCommit={(next) => updateConfig({ rateLimitWindowMs: next })}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label={tBi(locale, "Dung lượng Bucket", "Bucket Capacity")}
                      value={cfg.rateLimitCapacity ?? 80}
                      min={1}
                      max={100000}
                      onCommit={(next) => updateConfig({ rateLimitCapacity: next })}
                    />
                    <NumberField
                      label={
                        strategy === "leaky_bucket"
                          ? tBi(locale, "Tốc độ xả / giây", "Drain Rate /s")
                          : tBi(locale, "Tốc độ nạp / giây", "Refill Rate /s")
                      }
                      value={cfg.rateLimitRefillPerSec ?? 60}
                      min={1}
                      max={100000}
                      integer={false}
                      suffix="/s"
                      onCommit={(next) =>
                        updateConfig({ rateLimitRefillPerSec: next })
                      }
                    />
                  </div>
                )}
              </>
            ) : null}
          </SectionCard>
        );
      }

      case "circuitBreaker": {
        const alwaysOn = normalizedKind === "circuit_breaker";
        const enabled = alwaysOn || Boolean(cfg.circuitBreakerEnabled);
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Ngắt mạch (Circuit Breaker)", "Circuit Breaker")}
          >
            {alwaysOn ? (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {tBi(locale, "Trạng thái", "Status")}
                </span>
                <Badge variant="accent">
                  {tBi(locale, "Luôn kích hoạt", "Always Active")}
                </Badge>
              </div>
            ) : (
              <ToggleField
                label={tBi(locale, "Bật Circuit Breaker", "Enable Circuit Breaker")}
                checked={enabled}
                onChange={(checked) =>
                  updateConfig({ circuitBreakerEnabled: checked })
                }
              />
            )}
            {enabled ? (
              <div className="grid grid-cols-3 gap-2">
                <NumberField
                  label={tBi(locale, "Ngưỡng lỗi", "Failure Thr.")}
                  value={cfg.cbFailureThreshold ?? 4}
                  min={1}
                  max={100}
                  onCommit={(next) => updateConfig({ cbFailureThreshold: next })}
                />
                <NumberField
                  label={tBi(locale, "Mở trong", "Open Dur.")}
                  value={cfg.cbOpenDurationMs ?? 2500}
                  min={100}
                  max={120000}
                  suffix="ms"
                  onCommit={(next) => updateConfig({ cbOpenDurationMs: next })}
                />
                <NumberField
                  label={tBi(locale, "Half-Open OK", "Half-Open OK")}
                  value={cfg.cbHalfOpenSuccessThreshold ?? 2}
                  min={1}
                  max={50}
                  onCommit={(next) =>
                    updateConfig({ cbHalfOpenSuccessThreshold: next })
                  }
                />
              </div>
            ) : null}
          </SectionCard>
        );
      }

      case "retry": {
        const enabled = Boolean(cfg.retryEnabled);
        const supportsIdempotency = normalizedKind !== "circuit_breaker";
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Thử lại & Idempotency", "Retry & Idempotency")}
          >
            <ToggleField
              label={tBi(locale, "Bật Retry khi lỗi", "Enable Retries")}
              checked={enabled}
              onChange={(checked) => updateConfig({ retryEnabled: checked })}
            />
            {enabled ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label={tBi(locale, "Số lần thử lại", "Max Retries")}
                    value={cfg.retryMaxRetries ?? 2}
                    min={0}
                    max={10}
                    onCommit={(next) => updateConfig({ retryMaxRetries: next })}
                  />
                  <NumberField
                    label={tBi(locale, "Độ trễ gốc", "Base Delay")}
                    value={cfg.retryBaseDelayMs ?? 25}
                    min={5}
                    max={10000}
                    suffix="ms"
                    onCommit={(next) => updateConfig({ retryBaseDelayMs: next })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>
                    {tBi(locale, "Chiến lược Backoff", "Backoff Strategy")}
                  </label>
                  <select
                    className={SELECT_CLS}
                    value={cfg.retryBackoff ?? "exponential_jitter"}
                    onChange={(e) =>
                      updateConfig({
                        retryBackoff: e.target
                          .value as ArchitectureNodeConfig["retryBackoff"],
                      })
                    }
                  >
                    <option value="fixed">Fixed</option>
                    <option value="exponential">Exponential</option>
                    <option value="exponential_jitter">
                      Exponential + Full Jitter
                    </option>
                  </select>
                </div>
              </div>
            ) : null}
            {supportsIdempotency ? (
              <ToggleField
                label={tBi(
                  locale,
                  "Khóa Idempotency (Chống lặp)",
                  "Idempotency Key Guard",
                )}
                checked={cfg.idempotencyEnabled ?? false}
                onChange={(checked) => updateConfig({ idempotencyEnabled: checked })}
              />
            ) : null}
          </SectionCard>
        );
      }

      case "loadShedding": {
        const enabled = Boolean(cfg.loadSheddingEnabled);
        const ratioPct = Math.round((cfg.loadShedMaxQueueRatio ?? 0.85) * 100);
        return (
          <SectionCard
            key={section}
            title={tBi(locale, "Sa thải tải (Load Shedding)", "Load Shedding")}
          >
            <ToggleField
              label={tBi(
                locale,
                "Tự động từ chối khi hàng đợi đầy",
                "Shed Excess Queue Load",
              )}
              checked={enabled}
              onChange={(checked) => updateConfig({ loadSheddingEnabled: checked })}
            />
            {enabled ? (
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-medium text-muted-foreground">
                    {tBi(locale, "Ngưỡng hàng đợi kích hoạt", "Queue Ratio Threshold")}
                  </span>
                  <span className="font-mono text-foreground">{ratioPct}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  className="w-full accent-[var(--sv-accent)]"
                  value={ratioPct}
                  onChange={(e) => {
                    const pct = clampNumber(e.target.value, 10, 100, true);
                    if (pct !== null) {
                      updateConfig({ loadShedMaxQueueRatio: pct / 100 });
                    }
                  }}
                />
              </div>
            ) : null}
          </SectionCard>
        );
      }

      case "externalFailure": {
        const probPct = Math.round((cfg.failureProbability ?? 0.05) * 100);
        return (
          <SectionCard
            key={section}
            title={tBi(
              locale,
              "Độ tin cậy Dịch vụ Ngoài",
              "External Reliability",
            )}
          >
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-medium text-muted-foreground">
                  {tBi(locale, "Xác suất lỗi", "Failure Probability")}
                </span>
                <span className="font-mono text-foreground">{probPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                className="w-full accent-[var(--sv-accent)]"
                value={probPct}
                onChange={(e) => {
                  const pct = clampNumber(e.target.value, 0, 100, true);
                  if (pct !== null) {
                    updateConfig({ failureProbability: pct / 100 });
                  }
                }}
              />
            </div>
            <ToggleField
              label={tBi(locale, "Node đầu cuối (Terminal)", "Terminal Node")}
              checked={cfg.isTerminal ?? true}
              onChange={(checked) => updateConfig({ isTerminal: checked })}
            />
          </SectionCard>
        );
      }
    }
  };

  return (
    <div className="space-y-3">
      {/* Header & Label */}
      <div className="rounded-md border border-border bg-surface/90 p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge
                variant="default"
                style={{
                  borderColor: `${catalogItem.accentHex}55`,
                  color: catalogItem.accentHex,
                }}
              >
                {catalogItem.shortCode}
              </Badge>
              <span className="text-xs font-semibold text-foreground truncate">
                {tBi(locale, catalogItem.labelVi, catalogItem.labelEn)}
              </span>
            </div>
            <p className="font-mono text-[10px] text-muted-foreground truncate">
              id: {node.id}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              title={tBi(locale, "Nhân bản thành phần", "Duplicate node")}
              aria-label={tBi(locale, "Nhân bản thành phần", "Duplicate node")}
              onClick={() => onDuplicateNode(node.id)}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-danger hover:bg-danger-muted hover:text-danger"
              title={tBi(locale, "Xóa thành phần", "Delete node")}
              aria-label={tBi(locale, "Xóa thành phần", "Delete node")}
              onClick={() => onDeleteNode(node.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>
            {tBi(locale, "Tên hiển thị", "Display Label")}
          </label>
          <input
            type="text"
            maxLength={80}
            className={INPUT_CLS}
            value={labelDraft}
            onChange={(e) => {
              const next = e.target.value;
              setLabelDraft(next);
              commitLabel(next);
            }}
            onBlur={() => {
              if (labelDraft.trim().length === 0) {
                setLabelDraft(node.label);
              }
            }}
          />
        </div>
      </div>

      {/* Live Engine Telemetry + Fault Injection */}
      <section className="rounded-md border border-border bg-surface/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-accent" />
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tBi(locale, "Thông số mô phỏng trực tiếp", "Live Telemetry")}
            </h4>
          </div>
          {nodeSnapshot ? (
            <div className="flex items-center gap-1">
              <Badge variant={statusBadgeVariant}>{statusLabel}</Badge>
              {nodeSnapshot.isBackpressured ? (
                <Badge variant="warning">
                  {tBi(locale, "Nghẽn (BP)", "Backpressure")}
                </Badge>
              ) : null}
            </div>
          ) : (
            <Badge variant="muted">
              {tBi(locale, "Chưa chạy", "Not Running")}
            </Badge>
          )}
        </div>

        {nodeSnapshot ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
                <div className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Đang xử lý", "Active")}
                </div>
                <div className="font-mono font-semibold text-foreground">
                  {nodeSnapshot.activeRequests}/{nodeSnapshot.maxConcurrency}
                </div>
              </div>
              <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
                <div className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Hàng đợi", "Queue")}
                </div>
                <div className="font-mono font-semibold text-foreground">
                  {nodeSnapshot.queueDepth}/{nodeSnapshot.maxQueueDepth}
                </div>
              </div>
              <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
                <div className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Tải mô phỏng", "Util.")}
                </div>
                <div className="font-mono font-semibold text-foreground">
                  {Math.round(nodeSnapshot.modeledUtilization * 100)}%
                </div>
              </div>
              <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
                <div className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Đã xử lý", "Processed")}
                </div>
                <div className="font-mono font-semibold text-success">
                  {nodeSnapshot.processedCount}
                </div>
              </div>
              <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
                <div className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Từ chối", "Rejected")}
                </div>
                <div className="font-mono font-semibold text-warning">
                  {nodeSnapshot.rejectedCount}
                </div>
              </div>
              <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
                <div className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Lỗi", "Failed")}
                </div>
                <div className="font-mono font-semibold text-danger">
                  {nodeSnapshot.failedCount}
                </div>
              </div>
            </div>

            {nodeSnapshot.cacheStats ? (
              <div className="rounded border border-border/70 bg-surface-elevated/40 p-2 text-[11px] space-y-1">
                <div className="flex items-center justify-between font-medium text-foreground">
                  <span>{tBi(locale, "Thống kê Cache", "Cache Stats")}</span>
                  <span className="font-mono text-accent">
                    {Math.round(nodeSnapshot.cacheStats.hitRatio * 100)}% hit
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground font-mono">
                  <span>
                    hits/miss: {nodeSnapshot.cacheStats.hits}/
                    {nodeSnapshot.cacheStats.misses}
                  </span>
                  <span>
                    entries: {nodeSnapshot.cacheStats.entriesCount}/
                    {nodeSnapshot.cacheStats.capacity}
                  </span>
                  <span>evict: {nodeSnapshot.cacheStats.evictions}</span>
                  <span>exp: {nodeSnapshot.cacheStats.expirations}</span>
                  <span>coalesced: {nodeSnapshot.cacheStats.coalesced}</span>
                  <span>
                    guard: {nodeSnapshot.cacheStats.penetrationBlocked}
                  </span>
                </div>
              </div>
            ) : null}

            {nodeSnapshot.replicaStats ? (
              <div className="rounded border border-border/70 bg-surface-elevated/40 p-2 text-[11px] flex items-center justify-between">
                <span className="text-muted-foreground">
                  {tBi(locale, "Replica Lag / Stale Reads", "Lag / Stale Reads")}
                </span>
                <span className="font-mono text-foreground">
                  {nodeSnapshot.replicaStats.replicaLagMs}ms ·{" "}
                  {nodeSnapshot.replicaStats.staleReads}/
                  {nodeSnapshot.replicaStats.totalReads}
                </span>
              </div>
            ) : null}

            {nodeSnapshot.circuitBreakerStats ? (
              <div className="rounded border border-border/70 bg-surface-elevated/40 p-2 text-[11px] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-foreground">
                    Circuit Breaker
                  </span>
                  <Badge
                    variant={
                      nodeSnapshot.circuitBreakerStats.state === "open"
                        ? "danger"
                        : nodeSnapshot.circuitBreakerStats.state === "half_open"
                          ? "warning"
                          : "success"
                    }
                  >
                    {nodeSnapshot.circuitBreakerStats.state.toUpperCase()}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10px] text-muted-foreground font-mono">
                  <span>trips: {nodeSnapshot.circuitBreakerStats.tripCount}</span>
                  <span>
                    openRej: {nodeSnapshot.circuitBreakerStats.rejectedOpenCount}
                  </span>
                  <span>
                    probes: {nodeSnapshot.circuitBreakerStats.halfOpenProbes}
                  </span>
                </div>
              </div>
            ) : null}

            {nodeSnapshot.resilienceStats ? (
              <div className="rounded border border-border/70 bg-surface-elevated/40 p-2 text-[10px] font-mono text-muted-foreground grid grid-cols-2 gap-x-2 gap-y-0.5">
                <span>retries: {nodeSnapshot.resilienceStats.retryAttempts}</span>
                <span>
                  idempHits: {nodeSnapshot.resilienceStats.idempotencyHits}
                </span>
                <span>
                  loadShed: {nodeSnapshot.resilienceStats.loadShedCount}
                </span>
                <span>dlq: {nodeSnapshot.resilienceStats.dlqRoutedCount}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Live Fault Injection */}
        <div className="pt-1 border-t border-border/60 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1 font-medium">
              <Zap className="h-3 w-3 text-warning" />
              {tBi(locale, "Tiêm lỗi trực tiếp", "Live Fault Injection")}
            </span>
            {!simInitialized ? (
              <span className="text-[10px] italic">
                {tBi(locale, "Cần khởi chạy mô phỏng", "Init sim first")}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {nodeSnapshot?.status === "failed" ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={!simInitialized}
                onClick={() =>
                  onInjectFault({ type: "NODE_RECOVER", nodeId: node.id })
                }
              >
                <RotateCcw className="h-3 w-3 text-success" />
                {tBi(locale, "Khôi phục Node", "Recover Node")}
              </Button>
            ) : (
              <Button
                variant="danger"
                size="sm"
                disabled={!simInitialized}
                onClick={() =>
                  onInjectFault({ type: "NODE_CRASH", nodeId: node.id })
                }
              >
                <ShieldAlert className="h-3 w-3" />
                {tBi(locale, "Đánh sập Node", "Crash Node")}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={!simInitialized}
              onClick={() =>
                onInjectFault({
                  type: "LATENCY_SPIKE",
                  targetType: "node",
                  targetId: node.id,
                  multiplier: 5,
                })
              }
            >
              <Flame className="h-3 w-3 text-warning" />
              {tBi(locale, "Tăng trễ 5x", "Latency Spike 5x")}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full h-6 text-[10px]"
            disabled={!simInitialized}
            onClick={() =>
              onInjectFault({
                type: "CLEAR_LATENCY_SPIKE",
                targetType: "node",
                targetId: node.id,
              })
            }
          >
            {tBi(locale, "Xóa đột biến độ trễ", "Clear Latency Spike")}
          </Button>
        </div>
      </section>

      {/* Supported Engine Configuration Sections */}
      {catalogItem.supportedSections.map((section) => renderSection(section))}

      {/* Group Membership */}
      {groups.length > 0 ? (
        <SectionCard
          title={tBi(locale, "Thành viên Nhóm / Vùng", "Group / Region Membership")}
        >
          <div className="space-y-1.5">
            {groups.map((group) => {
              const isMember = group.memberNodeIds.includes(node.id);
              return (
                <div
                  key={group.id}
                  className="flex items-center justify-between gap-2 rounded border border-border/70 bg-surface-elevated/50 px-2 py-1.5"
                >
                  <label className="flex items-center gap-2 min-w-0 cursor-pointer text-xs text-foreground">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-border accent-[var(--sv-accent)]"
                      checked={isMember}
                      onChange={(e) =>
                        onAssignGroupMember(group.id, node.id, e.target.checked)
                      }
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: group.colorHex ?? "#38bdf8" }}
                    />
                    <span className="truncate">{group.label}</span>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <Badge variant="muted">
                      <Layers className="h-2.5 w-2.5" />
                      {group.kind === "region"
                        ? tBi(locale, "Vùng", "Region")
                        : tBi(locale, "Cụm", "Cluster")}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-danger"
                      title={tBi(locale, "Xóa nhóm", "Delete group")}
                      aria-label={tBi(locale, "Xóa nhóm", "Delete group")}
                      onClick={() => onDeleteGroup(group.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      ) : null}

      {/* Honest Model Assumptions Disclaimer */}
      <div className="rounded-md border border-border/80 bg-surface-elevated/40 p-2.5 text-[11px] text-muted-foreground flex items-start gap-2">
        <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground/90">
            {tBi(locale, "Giả định mô hình mô phỏng", "Simulation Model Assumptions")}
          </p>
          <p className="leading-relaxed">
            {tBi(locale, catalogItem.assumptionsVi, catalogItem.assumptionsEn)}
          </p>
        </div>
      </div>
    </div>
  );
}
