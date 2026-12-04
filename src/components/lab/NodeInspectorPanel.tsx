"use client";

import * as React from "react";
import {
  Server,
  Database,
  Cpu,
  Layers,
  Network,
  Monitor,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Sliders,
  Gauge,
  RefreshCw,
  Info,
  Power,
  Zap,
} from "lucide-react";
import type { TopologyNodeFixture } from "@/content/fixtures/curriculum";
import type { NodeSnapshot, SimulationMetricsSummary } from "@/engine/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { tBi, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface NodeInspectorPanelProps {
  readonly node: TopologyNodeFixture | null;
  readonly onToggleNodeStatus?: (nodeId: string) => void;
  readonly isLiveMode?: boolean;
  readonly liveNodeSnapshot?: NodeSnapshot;
  readonly liveMetrics?: SimulationMetricsSummary;
  readonly isNodeSlowed?: boolean;
  readonly onCrashOrRecoverNode?: (nodeId: string) => void;
  readonly onToggleNodeSlowdown?: (nodeId: string) => void;
  readonly className?: string;
}

function getNodeIcon(kind: TopologyNodeFixture["kind"]): React.JSX.Element {
  const iconProps = { className: "h-4 w-4", "aria-hidden": true };
  switch (kind) {
    case "client":
      return <Monitor {...iconProps} />;
    case "load-balancer":
      return <Network {...iconProps} />;
    case "service":
      return <Server {...iconProps} />;
    case "cache":
      return <Cpu {...iconProps} />;
    case "database":
      return <Database {...iconProps} />;
    case "queue":
      return <Layers {...iconProps} />;
  }
}

function getStatusBadge(
  status: TopologyNodeFixture["status"],
  locale: Locale,
): React.JSX.Element {
  switch (status) {
    case "healthy":
      return (
        <Badge variant="success" className="gap-1">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>{tBi(locale, "Khỏe mạnh", "Healthy")}</span>
        </Badge>
      );
    case "degraded":
      return (
        <Badge variant="warning" className="gap-1">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          <span>{tBi(locale, "Suy giảm", "Degraded")}</span>
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="danger" className="gap-1">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          <span>{tBi(locale, "Ngừng hoạt động", "Failed")}</span>
        </Badge>
      );
  }
}

export function NodeInspectorPanel({
  node,
  onToggleNodeStatus,
  isLiveMode = false,
  liveNodeSnapshot,
  liveMetrics,
  isNodeSlowed = false,
  onCrashOrRecoverNode,
  onToggleNodeSlowdown,
  className,
}: NodeInspectorPanelProps): React.JSX.Element {
  const locale = useLocale();

  if (!node) {
    return (
      <div
        className={cn(
          "flex h-full flex-col items-center justify-center p-6 text-center text-muted-foreground",
          className,
        )}
      >
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface-elevated text-muted-foreground">
          <Info className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-foreground">
          {tBi(locale, "Chưa chọn Node", "No Node Selected")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Nhấp vào bất kỳ thành phần nào trong khung cảnh 3D hoặc thanh topology để kiểm tra số liệu trực tiếp, cấu hình và điều khiển sự cố.",
            "Click any component in the 3D scene or topology bar to inspect live metrics, configuration, and fault controls.",
          )}
        </p>
      </div>
    );
  }

  const effectiveStatus: TopologyNodeFixture["status"] = liveNodeSnapshot
    ? liveNodeSnapshot.status === "failed"
      ? "failed"
      : liveNodeSnapshot.isBackpressured || liveNodeSnapshot.modeledUtilization >= 0.85
        ? "degraded"
        : liveNodeSnapshot.status
    : node.status;

  const utilPct = liveNodeSnapshot
    ? Math.round(liveNodeSnapshot.modeledUtilization * 100)
    : node.metrics.cpuPct;
  const queueDepth = liveNodeSnapshot ? liveNodeSnapshot.queueDepth : node.metrics.queueDepth;
  const rpsDisplay = liveNodeSnapshot ? liveNodeSnapshot.processedCount : node.metrics.rps;
  const p95Display = liveMetrics ? Math.round(liveMetrics.p95LatencyMs) : node.metrics.p95LatencyMs;
  const errorPctDisplay = liveMetrics
    ? liveMetrics.errorRate * 100
    : node.metrics.errorRatePct;

  const canFaultToggle =
    isLiveMode &&
    liveNodeSnapshot !== undefined &&
    (liveNodeSnapshot.kind === "app_server" ||
      liveNodeSnapshot.kind === "database" ||
      liveNodeSnapshot.kind === "cache" ||
      liveNodeSnapshot.kind === "load_balancer");

  return (
    <aside
      className={cn("flex h-full flex-col overflow-y-auto bg-surface text-foreground", className)}
      aria-label={tBi(locale, `Trình kiểm tra cho ${node.label}`, `Inspector for ${node.label}`)}
    >
      {/* Node Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-elevated text-accent">
              {getNodeIcon(node.kind)}
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                {node.label}
              </h2>
              <p className="font-mono-tabular text-[11px] text-muted-foreground">
                ID: {node.id} · <span className="capitalize">{node.kind}</span>
              </p>
            </div>
          </div>
          {getStatusBadge(effectiveStatus, locale)}
        </div>
      </div>

      <div className="flex-1 space-y-4 p-4 text-xs">
        {/* Section: Telemetry Metrics */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-muted-foreground">
            <Gauge className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <h3 className="font-medium text-foreground uppercase tracking-wider text-[11px]">
              {isLiveMode
                ? tBi(locale, "Telemetry trực tiếp (Mô phỏng DES)", "Live Telemetry (Simulated DES)")
                : tBi(locale, "Số liệu trực tiếp (Ảnh chụp xem trước)", "Live Metrics (Preview Snapshot)")}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">
                {isLiveMode
                  ? tBi(locale, "Số request đã xử lý", "Processed Count")
                  : tBi(locale, "Thông lượng (RPS)", "Throughput")}
              </span>
              <p className="font-mono-tabular text-sm font-semibold text-foreground">
                {rpsDisplay.toLocaleString()}{" "}
                <span className="text-[10px] font-normal text-muted-foreground">
                  {isLiveMode ? tBi(locale, "yêu cầu", "reqs") : "RPS"}
                </span>
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">
                {isLiveMode
                  ? tBi(locale, "Độ trễ p95 cụm", "Cluster p95 Latency")
                  : tBi(locale, "Độ trễ p95", "p95 Latency")}
              </span>
              <p className="font-mono-tabular text-sm font-semibold text-foreground">
                {p95Display} <span className="text-[10px] font-normal text-muted-foreground">ms</span>
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">
                {isLiveMode
                  ? tBi(locale, "Mức sử dụng mô phỏng", "Modeled Utilization")
                  : tBi(locale, "Sử dụng CPU", "CPU Utilization")}
              </span>
              <div className="flex items-baseline gap-1">
                <p className="font-mono-tabular text-sm font-semibold text-foreground">
                  {utilPct}%
                </p>
                <span
                  className={cn(
                    "text-[10px] font-mono-tabular",
                    utilPct > 85 ? "text-danger" : "text-muted-foreground",
                  )}
                >
                  {utilPct > 85
                    ? tBi(locale, "(bão hòa)", "(saturated)")
                    : tBi(locale, "(bình thường)", "(nominal)")}
                </span>
              </div>
            </div>
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">
                {tBi(locale, "Độ sâu hàng đợi", "Queue Depth")}
              </span>
              <p className="font-mono-tabular text-sm font-semibold text-foreground">
                {queueDepth}{" "}
                <span className="text-[10px] font-normal text-muted-foreground">
                  {liveNodeSnapshot
                    ? `/ ${liveNodeSnapshot.maxQueueDepth}`
                    : tBi(locale, "thông điệp", "msgs")}
                </span>
              </p>
            </div>
            {liveNodeSnapshot && (
              <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
                <span className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Node từ chối", "Node Rejected")}
                </span>
                <p className="font-mono-tabular text-sm font-semibold text-warning">
                  {liveNodeSnapshot.rejectedCount}
                </p>
              </div>
            )}
            {liveNodeSnapshot && (
              <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
                <span className="text-[10px] text-muted-foreground">
                  {tBi(locale, "Node lỗi", "Node Failed")}
                </span>
                <p className="font-mono-tabular text-sm font-semibold text-danger">
                  {liveNodeSnapshot.failedCount}
                </p>
              </div>
            )}
            <div className="col-span-2 rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">
                  {isLiveMode
                    ? tBi(locale, "Tỷ lệ lỗi cụm", "Cluster Error Rate")
                    : tBi(locale, "Tỷ lệ lỗi", "Error Rate")}
                </span>
                <span
                  className={cn(
                    "font-mono-tabular text-xs font-semibold",
                    errorPctDisplay > 1 ? "text-danger" : "text-success",
                  )}
                >
                  {errorPctDisplay.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <Separator />

        {/* Section: Configuration Parameters */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-muted-foreground">
            <Sliders className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <h3 className="font-medium text-foreground uppercase tracking-wider text-[11px]">
              {tBi(locale, "Cấu hình Node", "Node Configuration")}
            </h3>
          </div>
          <div className="space-y-1.5 rounded-md border border-border bg-surface-elevated/40 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {tBi(locale, "Đồng thời tối đa", "Max Concurrency")}
              </span>
              <span className="font-mono-tabular font-medium text-foreground">
                {liveNodeSnapshot && liveNodeSnapshot.maxConcurrency > 0
                  ? liveNodeSnapshot.maxConcurrency
                  : node.config.maxConcurrency}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {tBi(locale, "Giới hạn Timeout", "Timeout Budget")}
              </span>
              <span className="font-mono-tabular font-medium text-foreground">
                {node.config.timeoutMs}ms
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {tBi(locale, "Bản sao", "Active Replicas")}
              </span>
              <span className="font-mono-tabular font-medium text-foreground">
                {node.config.replicas}
              </span>
            </div>
          </div>
        </div>

        {/* Live Engine Fault Controls */}
        {canFaultToggle && (
          <>
            <Separator />
            <div className="space-y-2 rounded-md border border-border bg-surface-elevated/30 p-3">
              <h4 className="text-[11px] font-semibold text-foreground uppercase tracking-wider">
                {tBi(locale, "Tiêm lỗi trực tiếp", "Live Fault Injection")}
              </h4>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {tBi(
                  locale,
                  "Đánh sập hoặc làm suy giảm node này trong DES worker trực tiếp để quan sát failover của Load Balancer và độ trễ đuôi.",
                  "Crash or degrade this node in the live DES worker and observe load balancer failover and tail latency.",
                )}
              </p>
              {onCrashOrRecoverNode && (
                <Button
                  type="button"
                  variant={effectiveStatus === "failed" ? "default" : "danger"}
                  size="sm"
                  onClick={() => onCrashOrRecoverNode(node.id)}
                  className="w-full justify-center gap-1.5 text-xs font-mono-tabular"
                >
                  <Power className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {effectiveStatus === "failed"
                      ? tBi(locale, "Khôi phục Server", "Recover Server")
                      : tBi(locale, "Vô hiệu hóa Server (Đánh sập)", "Disable Server (Crash)")}
                  </span>
                </Button>
              )}
              {onToggleNodeSlowdown && liveNodeSnapshot.kind === "app_server" && (
                <Button
                  type="button"
                  variant={isNodeSlowed ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => onToggleNodeSlowdown(node.id)}
                  className="w-full justify-center gap-1.5 text-xs font-mono-tabular"
                >
                  <Zap className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {isNodeSlowed
                      ? tBi(locale, "Xóa đột biến độ trễ", "Clear Latency Spike")
                      : tBi(locale, "Tiêm đột biến độ trễ GC", "Inject GC Latency Spike")}
                  </span>
                </Button>
              )}
            </div>
          </>
        )}

        {/* Section: Local UI Fixture Preview Callback (Non-Live Labs Only) */}
        {!isLiveMode && onToggleNodeStatus && (
          <>
            <Separator />
            <div className="rounded-md border border-border bg-surface-elevated/30 p-3">
              <h4 className="text-[11px] font-semibold text-foreground">
                {tBi(locale, "Xem trước mô phỏng trạng thái (UI cục bộ)", "Simulate Status Preview (Local UI)")}
              </h4>
              <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
                {tBi(
                  locale,
                  "Chuyển đổi qua các trạng thái node (healthy → degraded → failed) để kiểm tra bố cục và kết xuất khung cảnh.",
                  "Cycle through node states (healthy → degraded → failed) to test layout responsiveness and canvas rendering.",
                )}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onToggleNodeStatus(node.id)}
                className="mt-2.5 w-full justify-center gap-1.5 text-xs font-mono-tabular"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>
                  {tBi(locale, `Đổi trạng thái (${node.status})`, `Toggle Status (${node.status})`)}
                </span>
              </Button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
