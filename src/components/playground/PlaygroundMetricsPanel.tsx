"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  GitCompare,
  Info,
  Layers,
  ShieldAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  Workflow,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  FailureReason,
  RequestTraceSnapshot,
  SimulationSnapshot,
  TerminalOutcome,
} from "@/engine/types";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import { tBi, type Locale } from "@/lib/i18n";
import {
  analyzeBottlenecksAndPropagation,
  type BottleneckAnalysisReport,
  type PlaygroundBenchmarkResult,
} from "@/lib/playground/compiler";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";
import type {
  BaselineSnapshotRecord,
  MetricsTimePoint,
} from "@/stores/playgroundStore";

export interface PlaygroundMetricsPanelProps {
  readonly document: ArchitectureDocument;
  readonly snapshot: SimulationSnapshot | null;
  readonly metricsHistory: ReadonlyArray<MetricsTimePoint>;
  readonly inspectedTraceId: string | null;
  readonly baseline: BaselineSnapshotRecord | null;
  readonly currentComparison: PlaygroundBenchmarkResult | null;
  readonly validForSimulation: boolean;
  readonly onInspectTrace: (traceId: string | null) => void;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onCaptureBaseline: () => void;
  readonly onCompareBaseline: () => void;
  readonly onClearBaseline: () => void;
}

type MetricsSubTab = "metrics" | "traces" | "baseline";

function formatNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "0";
  return value.toFixed(decimals);
}

function formatPct(ratio: number, decimals = 2): string {
  if (!Number.isFinite(ratio)) return "0%";
  return `${(ratio * 100).toFixed(decimals)}%`;
}

function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms)) return "0 ms";
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)} s`;
  }
  return `${ms.toFixed(1)} ms`;
}

function getOutcomeBadge(
  outcome: TerminalOutcome | "in_flight",
  locale: Locale,
): {
  readonly label: string;
  readonly variant: "success" | "danger" | "warning" | "accent" | "muted";
} {
  switch (outcome) {
    case "succeeded":
      return { label: tBi(locale, "Thành công", "Succeeded"), variant: "success" };
    case "failed":
      return { label: tBi(locale, "Thất bại", "Failed"), variant: "danger" };
    case "rejected":
      return { label: tBi(locale, "Từ chối", "Rejected"), variant: "warning" };
    case "timed_out":
      return { label: tBi(locale, "Hết giờ", "Timed out"), variant: "danger" };
    case "in_flight":
      return { label: tBi(locale, "Đang xử lý", "In flight"), variant: "accent" };
  }
}

function formatFailureReason(reason: FailureReason | undefined, locale: Locale): string {
  if (!reason) return "";
  switch (reason) {
    case "node_crashed":
      return tBi(locale, "Node bị sập", "Node crashed");
    case "queue_overflow":
      return tBi(locale, "Tràn hàng đợi", "Queue overflow");
    case "backpressure":
      return tBi(locale, "Áp suất ngược", "Backpressure");
    case "rate_limited":
      return tBi(locale, "Vượt giới hạn tốc độ", "Rate limited");
    case "circuit_open":
      return tBi(locale, "Circuit breaker đang mở", "Circuit breaker open");
    case "load_shed":
      return tBi(locale, "Cắt tải (Load shed)", "Load shed");
    case "dlq_routed":
      return tBi(locale, "Chuyển sang DLQ", "Routed to DLQ");
    case "request_timeout":
      return tBi(locale, "Quá thời gian chờ", "Request timeout");
    case "request_cancelled":
      return tBi(locale, "Yêu cầu bị hủy", "Request cancelled");
    case "no_healthy_upstream":
      return tBi(locale, "Không có upstream khỏe", "No healthy upstream");
    case "packet_dropped":
      return tBi(locale, "Mất gói tin", "Packet dropped");
    case "link_disabled":
      return tBi(locale, "Kết nối bị ngắt", "Link disabled");
    case "external_service_error":
      return tBi(locale, "Lỗi dịch vụ ngoài", "External service error");
    case "topology_dead_end":
      return tBi(locale, "Ngõ cụt kiến trúc", "Topology dead end");
    case "routing_loop_detected":
      return tBi(locale, "Phát hiện vòng lặp định tuyến", "Routing loop detected");
  }
}

function formatPropagationReason(
  reason: BottleneckAnalysisReport["propagationChains"][number]["reason"],
  locale: Locale,
): string {
  switch (reason) {
    case "downstream_failed":
      return tBi(locale, "Node đích sập", "Downstream failed");
    case "downstream_saturated":
      return tBi(locale, "Node đích quá tải", "Downstream saturated");
    case "link_partitioned":
      return tBi(locale, "Đường truyền bị ngắt", "Link partitioned");
  }
}

interface SparklineSeries {
  readonly id: string;
  readonly label: string;
  readonly stroke: string;
  readonly values: ReadonlyArray<number>;
  readonly dashed?: boolean;
}

interface SvgSparklineCardProps {
  readonly title: string;
  readonly primaryValue: string;
  readonly secondaryLabel?: string;
  readonly minFloor?: number;
  readonly unit: string;
  readonly peakPrefix: string;
  readonly series: ReadonlyArray<SparklineSeries>;
  readonly history: ReadonlyArray<MetricsTimePoint>;
  readonly emptyText: string;
}

function buildPolylinePoints(
  values: ReadonlyArray<number>,
  width: number,
  height: number,
  padX: number,
  padY: number,
  minVal: number,
  maxVal: number,
): string {
  const count = values.length;
  if (count === 0) return "";
  const usableW = Math.max(1, width - padX * 2);
  const usableH = Math.max(1, height - padY * 2);
  const range = Math.max(1e-6, maxVal - minVal);

  const coords: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const val = values[i] ?? 0;
    const x =
      count === 1 ? padX + usableW / 2 : padX + (i / (count - 1)) * usableW;
    const norm = Math.max(0, Math.min(1, (val - minVal) / range));
    const y = padY + (1 - norm) * usableH;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return coords.join(" ");
}

function SvgSparklineCard({
  title,
  primaryValue,
  secondaryLabel,
  minFloor = 0,
  unit,
  peakPrefix,
  series,
  history,
  emptyText,
}: SvgSparklineCardProps): React.JSX.Element {
  const width = 260;
  const height = 64;
  const padX = 4;
  const padY = 6;

  let rawMin = minFloor;
  let rawMax = minFloor;
  let hasPoint = false;

  for (const s of series) {
    for (const v of s.values) {
      if (!Number.isFinite(v)) continue;
      if (!hasPoint) {
        rawMin = Math.min(minFloor, v);
        rawMax = Math.max(minFloor, v);
        hasPoint = true;
      } else {
        if (v < rawMin) rawMin = v;
        if (v > rawMax) rawMax = v;
      }
    }
  }

  const effectiveMax = rawMax <= rawMin ? rawMin + 1 : rawMax * 1.08;
  const firstTime = history[0]?.simTimeMs ?? 0;
  const lastTime = history[history.length - 1]?.simTimeMs ?? 0;

  return (
    <div className="rounded-md border border-border bg-surface-elevated/60 p-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">
          {title}
        </span>
        <span className="font-mono text-xs font-semibold text-foreground">
          {primaryValue}
        </span>
      </div>

      {history.length === 0 ? (
        <div className="flex h-16 items-center justify-center text-[11px] text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-16 w-full overflow-visible"
            role="img"
            aria-label={title}
          >
            <line
              x1={padX}
              y1={height - padY}
              x2={width - padX}
              y2={height - padY}
              stroke="currentColor"
              className="text-border"
              strokeWidth={1}
            />
            <line
              x1={padX}
              y1={height / 2}
              x2={width - padX}
              y2={height / 2}
              stroke="currentColor"
              className="text-border/50"
              strokeDasharray="2 3"
              strokeWidth={1}
            />
            {series.map((s) => {
              const points = buildPolylinePoints(
                s.values,
                width,
                height,
                padX,
                padY,
                rawMin,
                effectiveMax,
              );
              if (s.values.length === 1) {
                const singleVal = s.values[0] ?? 0;
                const range = Math.max(1e-6, effectiveMax - rawMin);
                const norm = Math.max(0, Math.min(1, (singleVal - rawMin) / range));
                const cy = padY + (1 - norm) * (height - padY * 2);
                return (
                  <circle
                    key={s.id}
                    cx={width / 2}
                    cy={cy}
                    r={3}
                    fill={s.stroke}
                  />
                );
              }
              return (
                <polyline
                  key={s.id}
                  fill="none"
                  stroke={s.stroke}
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={s.dashed ? "4 3" : undefined}
                  points={points}
                />
              );
            })}
          </svg>

          <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              {series.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-1.5 w-2.5 rounded-full"
                    style={{ backgroundColor: s.stroke }}
                  />
                  <span>{s.label}</span>
                </span>
              ))}
              {secondaryLabel ? <span>({secondaryLabel})</span> : null}
            </div>
            <span className="font-mono">
              {peakPrefix} {formatNumber(rawMax, 1)}
              {unit} · {formatDurationMs(firstTime)} → {formatDurationMs(lastTime)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

interface KpiCardItem {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly tone?: "default" | "accent" | "success" | "warning" | "danger";
}

function getToneClasses(tone: KpiCardItem["tone"]): string {
  switch (tone) {
    case "accent":
      return "text-accent";
    case "success":
      return "text-success";
    case "warning":
      return "text-warning";
    case "danger":
      return "text-danger";
    default:
      return "text-foreground";
  }
}

export function PlaygroundMetricsPanel(
  props: PlaygroundMetricsPanelProps,
): React.JSX.Element {
  const {
    document,
    snapshot,
    metricsHistory,
    inspectedTraceId,
    baseline,
    currentComparison,
    validForSimulation,
    onInspectTrace,
    onSelectNode,
    onCaptureBaseline,
    onCompareBaseline,
    onClearBaseline,
  } = props;

  const locale = useLocale();
  const [activeTab, setActiveTab] = React.useState<MetricsSubTab>("metrics");

  const nodeLabelMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const node of document.nodes) {
      map.set(node.id, node.label);
    }
    if (snapshot) {
      for (const node of Object.values(snapshot.nodes)) {
        map.set(node.id, node.label);
      }
    }
    return map;
  }, [document.nodes, snapshot]);

  const bottleneckReport = React.useMemo(
    () => analyzeBottlenecksAndPropagation(snapshot, document),
    [snapshot, document],
  );

  const sortedTraces = React.useMemo<ReadonlyArray<RequestTraceSnapshot>>(() => {
    const raw = snapshot?.recentTraces ?? [];
    if (raw.length <= 1) return raw;
    return [...raw].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [snapshot?.recentTraces]);

  const inspectedTrace = React.useMemo(() => {
    if (!inspectedTraceId) return null;
    return sortedTraces.find((t) => t.id === inspectedTraceId) ?? null;
  }, [inspectedTraceId, sortedTraces]);

  const bottleneckIssueCount =
    bottleneckReport.failedNodes.length +
    bottleneckReport.openCircuitBreakers.length +
    bottleneckReport.saturatedNodes.length +
    bottleneckReport.propagationChains.length;

  const kpiCards = React.useMemo<ReadonlyArray<KpiCardItem>>(() => {
    if (!snapshot) return [];
    const m = snapshot.metrics;
    const errorTone: KpiCardItem["tone"] =
      m.errorRate >= 0.05 ? "danger" : m.errorRate > 0 ? "warning" : "success";
    const p95Tone: KpiCardItem["tone"] =
      m.p95LatencyMs >= 500 ? "danger" : m.p95LatencyMs >= 150 ? "warning" : "default";

    return [
      {
        key: "incomingRps",
        label: tBi(locale, "RPS vào", "Incoming RPS"),
        value: `${formatNumber(m.incomingRps, 1)} /s`,
        tone: "default",
      },
      {
        key: "completedRps",
        label: tBi(locale, "RPS hoàn thành", "Completed RPS"),
        value: `${formatNumber(m.completedRps, 1)} /s`,
        tone: "accent",
      },
      {
        key: "p50LatencyMs",
        label: tBi(locale, "Độ trễ p50", "p50 Latency"),
        value: `${formatNumber(m.p50LatencyMs, 1)} ms`,
        tone: "default",
      },
      {
        key: "p95LatencyMs",
        label: tBi(locale, "Độ trễ p95", "p95 Latency"),
        value: `${formatNumber(m.p95LatencyMs, 1)} ms`,
        tone: p95Tone,
      },
      {
        key: "p99LatencyMs",
        label: tBi(locale, "Độ trễ p99", "p99 Latency"),
        value: `${formatNumber(m.p99LatencyMs, 1)} ms`,
        tone: p95Tone,
      },
      {
        key: "errorRate",
        label: tBi(locale, "Tỉ lệ lỗi", "Error Rate"),
        value: formatPct(m.errorRate, 2),
        tone: errorTone,
      },
      {
        key: "queueDepth",
        label: tBi(locale, "Độ sâu hàng đợi", "Queue Depth"),
        value: String(m.queueDepth),
        tone: m.queueDepth > 50 ? "warning" : "default",
      },
      {
        key: "activeRequests",
        label: tBi(locale, "Đang xử lý", "Active Requests"),
        value: String(m.activeRequests),
        tone: "default",
      },
    ];
  }, [locale, snapshot]);

  const throughputValues = React.useMemo(
    () => metricsHistory.map((p) => p.completedRps),
    [metricsHistory],
  );
  const incomingValues = React.useMemo(
    () => metricsHistory.map((p) => p.incomingRps),
    [metricsHistory],
  );
  const p50Values = React.useMemo(
    () => metricsHistory.map((p) => p.p50LatencyMs),
    [metricsHistory],
  );
  const p95Values = React.useMemo(
    () => metricsHistory.map((p) => p.p95LatencyMs),
    [metricsHistory],
  );
  const errorPctValues = React.useMemo(
    () => metricsHistory.map((p) => p.errorRatePct),
    [metricsHistory],
  );

  return (
    <div className="flex h-full flex-col gap-3 text-xs">
      {/* Sub-tab header */}
      <div
        className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-surface-elevated p-1"
        role="tablist"
        aria-label={tBi(
          locale,
          "Bảng phân tích mô phỏng",
          "Simulation analytics tabs",
        )}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "metrics"}
          onClick={() => setActiveTab("metrics")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
            activeTab === "metrics"
              ? "bg-surface text-foreground shadow-sm border border-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>{tBi(locale, "Số liệu & Điểm nghẽn", "Metrics & Bottlenecks")}</span>
          {bottleneckIssueCount > 0 ? (
            <Badge variant="danger" className="ml-0.5 px-1 py-0 text-[10px]">
              {bottleneckIssueCount}
            </Badge>
          ) : null}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "traces"}
          onClick={() => setActiveTab("traces")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
            activeTab === "traces"
              ? "bg-surface text-foreground shadow-sm border border-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Workflow className="h-3.5 w-3.5" />
          <span>{tBi(locale, "Theo dõi Request", "Request Traces")}</span>
          {sortedTraces.length > 0 ? (
            <Badge variant="muted" className="ml-0.5 px-1 py-0 text-[10px]">
              {sortedTraces.length}
            </Badge>
          ) : null}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "baseline"}
          onClick={() => setActiveTab("baseline")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
            activeTab === "baseline"
              ? "bg-surface text-foreground shadow-sm border border-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <GitCompare className="h-3.5 w-3.5" />
          <span>{tBi(locale, "So sánh Baseline", "Baseline Compare")}</span>
          {baseline ? (
            <span
              className="h-1.5 w-1.5 rounded-full bg-accent"
              aria-hidden="true"
            />
          ) : null}
        </button>
      </div>

      {/* Tab 1: Metrics & Bottlenecks */}
      {activeTab === "metrics" ? (
        <div className="flex flex-col gap-3">
          {!validForSimulation ? (
            <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-muted p-3 text-xs text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">
                  {tBi(
                    locale,
                    "Kiến trúc chưa hợp lệ để chạy mô phỏng",
                    "Architecture is not valid for simulation",
                  )}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {tBi(
                    locale,
                    "Hãy khắc phục lỗi cấu trúc (ví dụ: bổ sung ít nhất 1 node Client và sửa kết nối không hợp lệ) để thu thập số liệu.",
                    "Resolve validation errors (e.g. ensure at least one Client node and valid connections) to collect live metrics.",
                  )}
                </p>
              </div>
            </div>
          ) : !snapshot ? (
            <div className="rounded-md border border-border bg-surface-elevated p-4 text-center text-muted-foreground">
              {tBi(
                locale,
                "Chưa có dữ liệu mô phỏng. Nhấn Chạy hoặc Bước để bắt đầu.",
                "No simulation snapshot yet. Press Play or Step to start.",
              )}
            </div>
          ) : (
            <>
              {/* Simulation clock summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/50 px-3 py-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-mono text-foreground">
                  <Clock className="h-3.5 w-3.5 text-accent" />
                  <span>
                    {tBi(locale, "Thời gian ảo:", "Sim time:")}{" "}
                    {formatDurationMs(snapshot.metrics.simTimeMs)}
                  </span>
                </span>
                <span className="font-mono">
                  {tBi(locale, "Tổng req:", "Total:")} {snapshot.metrics.totalRequests}{" "}
                  · {tBi(locale, "Thành công:", "OK:")}{" "}
                  {snapshot.metrics.successfulRequests} ·{" "}
                  {tBi(locale, "Lỗi/Hủy:", "Err:")}{" "}
                  {snapshot.metrics.failedRequests +
                    snapshot.metrics.rejectedRequests +
                    snapshot.metrics.timeoutCount}
                </span>
              </div>

              {/* 8 KPI Cards strictly from snapshot.metrics */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {kpiCards.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-md border border-border bg-surface-elevated/70 px-2.5 py-2"
                  >
                    <div className="text-[10px] font-medium text-muted-foreground">
                      {item.label}
                    </div>
                    <div
                      className={cn(
                        "mt-0.5 font-mono text-sm font-semibold tracking-tight",
                        getToneClasses(item.tone),
                      )}
                    >
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Utilization assumption note */}
              <div className="flex items-start gap-2 rounded-md border border-border bg-surface-elevated/40 px-2.5 py-2 text-[11px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                <div>
                  <span className="font-medium text-foreground">
                    {tBi(
                      locale,
                      "Ghi chú giả định mô hình:",
                      "Model Assumption:",
                    )}{" "}
                  </span>
                  <span>
                    {tBi(
                      locale,
                      "Mức sử dụng (utilization) được tính từ tỉ lệ xử lý đồng thời của mô hình DES (activeRequests / maxConcurrency), không phải đo CPU phần cứng thực tế.",
                      "Modeled utilization reflects DES concurrency saturation (activeRequests / maxConcurrency), not real OS/hardware CPU telemetry.",
                    )}
                  </span>
                  {snapshot.metrics.utilizationAssumptionNote ? (
                    <p className="mt-0.5 font-mono text-[10px] opacity-80">
                      {snapshot.metrics.utilizationAssumptionNote}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Sparkline time-series charts from metricsHistory */}
              <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
                <SvgSparklineCard
                  title={tBi(locale, "Thông lượng (RPS)", "Throughput (RPS)")}
                  primaryValue={`${formatNumber(snapshot.metrics.completedRps, 1)} /s`}
                  unit=" rps"
                  peakPrefix={tBi(locale, "đỉnh", "peak")}
                  history={metricsHistory}
                  emptyText={tBi(locale, "Chưa có lịch sử", "No history yet")}
                  series={[
                    {
                      id: "completed",
                      label: tBi(locale, "Hoàn thành", "Completed"),
                      stroke: "#22d3ee",
                      values: throughputValues,
                    },
                    {
                      id: "incoming",
                      label: tBi(locale, "Đầu vào", "Incoming"),
                      stroke: "#94a3b8",
                      values: incomingValues,
                      dashed: true,
                    },
                  ]}
                />

                <SvgSparklineCard
                  title={tBi(locale, "Độ trễ p50 / p95 (ms)", "Latency p50 / p95 (ms)")}
                  primaryValue={`${formatNumber(snapshot.metrics.p95LatencyMs, 1)} ms`}
                  unit=" ms"
                  peakPrefix={tBi(locale, "đỉnh", "peak")}
                  history={metricsHistory}
                  emptyText={tBi(locale, "Chưa có lịch sử", "No history yet")}
                  series={[
                    {
                      id: "p95",
                      label: "p95",
                      stroke: "#f59e0b",
                      values: p95Values,
                    },
                    {
                      id: "p50",
                      label: "p50",
                      stroke: "#22d3ee",
                      values: p50Values,
                    },
                  ]}
                />

                <SvgSparklineCard
                  title={tBi(locale, "Tỉ lệ lỗi (%)", "Error Rate (%)")}
                  primaryValue={formatPct(snapshot.metrics.errorRate, 2)}
                  unit="%"
                  peakPrefix={tBi(locale, "đỉnh", "peak")}
                  history={metricsHistory}
                  emptyText={tBi(locale, "Chưa có lịch sử", "No history yet")}
                  series={[
                    {
                      id: "err",
                      label: tBi(locale, "Lỗi %", "Error %"),
                      stroke: "#ef4444",
                      values: errorPctValues,
                    },
                  ]}
                />
              </div>

              {/* Live Bottlenecks & Failure Propagation */}
              <Card>
                <CardHeader className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-1.5 text-xs">
                      <Flame className="h-3.5 w-3.5 text-warning" />
                      <span>
                        {tBi(
                          locale,
                          "Điểm nghẽn & Lan truyền lỗi trực tiếp",
                          "Live Bottlenecks & Failure Propagation",
                        )}
                      </span>
                    </CardTitle>
                    {bottleneckIssueCount === 0 ? (
                      <Badge variant="success">
                        {tBi(locale, "Ổn định", "Healthy")}
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        {bottleneckIssueCount}{" "}
                        {tBi(locale, "cảnh báo", "active")}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5 p-3">
                  {bottleneckIssueCount === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      <span>
                        {tBi(
                          locale,
                          "Chưa phát hiện node quá tải, node sập, circuit breaker mở hay chuỗi lan truyền lỗi.",
                          "No saturated nodes, failed nodes, open circuit breakers, or propagation chains detected.",
                        )}
                      </span>
                    </div>
                  ) : (
                    <>
                      {bottleneckReport.failedNodes.length > 0 ? (
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-danger">
                            {tBi(locale, "Node bị sập", "Failed Nodes")} (
                            {bottleneckReport.failedNodes.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {bottleneckReport.failedNodes.map((n) => (
                              <button
                                key={n.nodeId}
                                type="button"
                                onClick={() => onSelectNode(n.nodeId)}
                                className="inline-flex items-center gap-1 rounded border border-danger/40 bg-danger-muted px-2 py-1 text-[11px] font-medium text-danger transition-opacity hover:opacity-85 cursor-pointer"
                              >
                                <ShieldAlert className="h-3 w-3" />
                                <span>{n.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {bottleneckReport.openCircuitBreakers.length > 0 ? (
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-warning">
                            {tBi(
                              locale,
                              "Circuit Breaker đang mở / bán mở",
                              "Open / Half-Open Circuit Breakers",
                            )}{" "}
                            ({bottleneckReport.openCircuitBreakers.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {bottleneckReport.openCircuitBreakers.map((cb) => (
                              <button
                                key={cb.nodeId}
                                type="button"
                                onClick={() => onSelectNode(cb.nodeId)}
                                className="inline-flex items-center gap-1.5 rounded border border-warning/40 bg-warning-muted px-2 py-1 text-[11px] font-medium text-warning transition-opacity hover:opacity-85 cursor-pointer"
                              >
                                <span>{cb.label}</span>
                                <Badge variant="warning" className="px-1 py-0 text-[9px]">
                                  {cb.state === "open" ? "OPEN" : "HALF-OPEN"}
                                </Badge>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {bottleneckReport.saturatedNodes.length > 0 ? (
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-warning">
                            {tBi(locale, "Node bão hòa / quá tải", "Saturated Nodes")}{" "}
                            ({bottleneckReport.saturatedNodes.length})
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {bottleneckReport.saturatedNodes.map((n) => (
                              <button
                                key={n.nodeId}
                                type="button"
                                onClick={() => onSelectNode(n.nodeId)}
                                className="flex items-center justify-between gap-2 rounded border border-border bg-surface-elevated px-2.5 py-1.5 text-left transition-colors hover:border-accent/50 hover:bg-surface-hover cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-medium text-foreground">
                                    {n.label}
                                  </div>
                                  <div className="font-mono text-[10px] text-muted-foreground">
                                    {tBi(locale, "Hàng đợi:", "Queue:")}{" "}
                                    {n.queueDepth}/{n.maxQueueDepth}
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  {n.isBackpressured ? (
                                    <Badge variant="danger" className="text-[9px]">
                                      BP
                                    </Badge>
                                  ) : null}
                                  <Badge
                                    variant={
                                      n.utilization >= 0.9 ? "danger" : "warning"
                                    }
                                    className="font-mono text-[10px]"
                                  >
                                    {Math.round(n.utilization * 100)}%
                                  </Badge>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {bottleneckReport.propagationChains.length > 0 ? (
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-muted-foreground">
                            {tBi(
                              locale,
                              "Chuỗi lan truyền sự cố",
                              "Failure Propagation Edges",
                            )}{" "}
                            ({bottleneckReport.propagationChains.length})
                          </div>
                          <div className="space-y-1">
                            {bottleneckReport.propagationChains.map((chain) => (
                              <div
                                key={`${chain.sourceNodeId}-${chain.targetNodeId}-${chain.reason}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-surface-elevated/70 px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onSelectNode(chain.sourceNodeId)}
                                    className="font-medium text-foreground hover:text-accent hover:underline cursor-pointer"
                                  >
                                    {chain.sourceLabel}
                                  </button>
                                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                                  <button
                                    type="button"
                                    onClick={() => onSelectNode(chain.targetNodeId)}
                                    className="font-medium text-foreground hover:text-accent hover:underline cursor-pointer"
                                  >
                                    {chain.targetLabel}
                                  </button>
                                </div>
                                <Badge
                                  variant={
                                    chain.reason === "downstream_saturated"
                                      ? "warning"
                                      : "danger"
                                  }
                                  className="text-[10px]"
                                >
                                  {formatPropagationReason(chain.reason, locale)}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      ) : null}

      {/* Tab 2: Request Traces */}
      {activeTab === "traces" ? (
        <div className="flex flex-col gap-3">
          {sortedTraces.length === 0 ? (
            <div className="rounded-md border border-border bg-surface-elevated p-4 text-center text-muted-foreground">
              {tBi(
                locale,
                "Chưa có request trace nào được ghi nhận. Hãy chạy hoặc bước mô phỏng để xem chi tiết từng hop.",
                "No request traces recorded yet. Run or step the simulation to inspect hop-by-hop traces.",
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {/* Trace List */}
              <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
                {sortedTraces.map((trace) => {
                  const outcome = getOutcomeBadge(trace.outcome, locale);
                  const isSelected = trace.id === inspectedTraceId;
                  return (
                    <button
                      key={trace.id}
                      type="button"
                      onClick={() => onInspectTrace(trace.id)}
                      className={cn(
                        "flex flex-col gap-1 rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer",
                        isSelected
                          ? "border-accent bg-accent-muted/40"
                          : "border-border bg-surface-elevated/60 hover:bg-surface-hover",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-[11px] font-semibold text-foreground">
                          {trace.id}
                        </span>
                        <Badge variant={outcome.variant} className="text-[10px]">
                          {outcome.label}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
                        <span className="font-mono">
                          {formatNumber(trace.totalLatencyMs, 1)} ms ·{" "}
                          {trace.hops.length}{" "}
                          {tBi(locale, "chặng", trace.hops.length === 1 ? "hop" : "hops")}
                        </span>
                        {trace.failureReason ? (
                          <span className="text-danger">
                            {formatFailureReason(trace.failureReason, locale)}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Hop-by-hop Waterfall */}
              <Card className="flex flex-col">
                <CardHeader className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-1.5 text-xs">
                      <Layers className="h-3.5 w-3.5 text-accent" />
                      <span>
                        {tBi(locale, "Biểu đồ Waterfall", "Hop Waterfall")}
                      </span>
                    </CardTitle>
                    {inspectedTrace ? (
                      <button
                        type="button"
                        onClick={() => onInspectTrace(null)}
                        className="rounded p-0.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer"
                        aria-label={tBi(locale, "Đóng trace", "Clear trace")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="p-3">
                  {!inspectedTrace ? (
                    <div className="flex h-40 items-center justify-center text-center text-[11px] text-muted-foreground">
                      {tBi(
                        locale,
                        "Chọn một request ở danh sách bên cạnh để xem thời gian chờ hàng đợi và xử lý ở từng node.",
                        "Select a request from the list to inspect per-hop queue wait and service time.",
                      )}
                    </div>
                  ) : (
                    <TraceWaterfallView
                      trace={inspectedTrace}
                      nodeLabelMap={nodeLabelMap}
                      locale={locale}
                      onSelectNode={onSelectNode}
                    />
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      ) : null}

      {/* Tab 3: Baseline Compare */}
      {activeTab === "baseline" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/60 p-2.5">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Activity className="h-3.5 w-3.5 text-accent" />
                <span>
                  {tBi(
                    locale,
                    "Benchmark tất định 5.000 ms",
                    "Deterministic 5,000 ms Benchmark",
                  )}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {tBi(
                  locale,
                  "Chụp mốc Baseline trước khi chỉnh sửa kiến trúc, sau đó so sánh tác động trên cùng seed.",
                  "Capture a baseline before editing your architecture, then benchmark your modified design with the same seed.",
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={!validForSimulation}
                onClick={onCaptureBaseline}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{tBi(locale, "Chụp Baseline", "Capture Baseline")}</span>
              </Button>
              <Button
                size="sm"
                variant="default"
                disabled={!validForSimulation || !baseline}
                onClick={onCompareBaseline}
              >
                <GitCompare className="h-3.5 w-3.5" />
                <span>
                  {tBi(locale, "So sánh với Baseline", "Compare Against Baseline")}
                </span>
              </Button>
              {baseline ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onClearBaseline}
                  aria-label={tBi(locale, "Xóa Baseline", "Clear Baseline")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          </div>

          {!baseline ? (
            <div className="rounded-md border border-dashed border-border bg-surface-elevated/30 p-4 text-center text-muted-foreground">
              {tBi(
                locale,
                "Chưa có mốc Baseline nào. Nhấn \"Chụp Baseline\" để chạy benchmark 5 giây trên kiến trúc hiện tại.",
                "No baseline captured yet. Click \"Capture Baseline\" to run a deterministic 5,000ms benchmark on the current topology.",
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/40 px-3 py-2 text-[11px]">
                <div>
                  <span className="font-medium text-foreground">{baseline.label}</span>{" "}
                  <span className="text-muted-foreground">
                    · {baseline.nodeCount} {tBi(locale, "node", "nodes")} ·{" "}
                    {baseline.connectionCount}{" "}
                    {tBi(locale, "kết nối", "connections")}
                  </span>
                </div>
                <span className="font-mono text-muted-foreground">
                  seed={String(baseline.benchmark.seed)} ·{" "}
                  {baseline.benchmark.durationMs}ms
                </span>
              </div>

              {!currentComparison ? (
                <div className="rounded-md border border-accent/30 bg-accent-muted/30 px-3 py-2 text-[11px] text-foreground">
                  {tBi(
                    locale,
                    "Bạn đã thay đổi kiến trúc. Nhấn \"So sánh với Baseline\" để chạy lại benchmark trên cấu hình mới.",
                    "Topology modified since capture. Click \"Compare Against Baseline\" to benchmark the updated architecture.",
                  )}
                </div>
              ) : null}

              <BaselineComparisonTable
                baseline={baseline.benchmark}
                modified={currentComparison}
                nodeLabelMap={nodeLabelMap}
                locale={locale}
                onSelectNode={onSelectNode}
              />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

interface TraceWaterfallViewProps {
  readonly trace: RequestTraceSnapshot;
  readonly nodeLabelMap: ReadonlyMap<string, string>;
  readonly locale: Locale;
  readonly onSelectNode: (nodeId: string) => void;
}

function TraceWaterfallView({
  trace,
  nodeLabelMap,
  locale,
  onSelectNode,
}: TraceWaterfallViewProps): React.JSX.Element {
  const outcome = getOutcomeBadge(trace.outcome, locale);

  let maxRelativeEnd = Math.max(1, trace.totalLatencyMs);
  for (const hop of trace.hops) {
    const hopEnd =
      Math.max(0, hop.enteredAtMs - trace.createdAtMs) +
      hop.queueWaitMs +
      hop.serviceMs;
    if (hopEnd > maxRelativeEnd) {
      maxRelativeEnd = hopEnd;
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="min-w-0">
          <div className="truncate font-mono text-[11px] font-semibold text-foreground">
            {trace.id}
          </div>
          <div className="font-mono text-[10px] text-muted-foreground">
            {tBi(locale, "Tổng độ trễ:", "Total latency:")}{" "}
            {formatNumber(trace.totalLatencyMs, 2)} ms
            {trace.failureReason
              ? ` · ${formatFailureReason(trace.failureReason, locale)}`
              : ""}
          </div>
        </div>
        <Badge variant={outcome.variant}>{outcome.label}</Badge>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2.5 rounded-sm bg-amber-500" />
          <span>{tBi(locale, "Chờ hàng đợi (queueWaitMs)", "Queue Wait (amber)")}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2.5 rounded-sm bg-cyan-400" />
          <span>{tBi(locale, "Xử lý (serviceMs)", "Service (cyan)")}</span>
        </span>
      </div>

      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
        {trace.hops.map((hop, idx) => {
          const offsetMs = Math.max(0, hop.enteredAtMs - trace.createdAtMs);
          const leftPct = Math.min(98, (offsetMs / maxRelativeEnd) * 100);
          const waitPct = (hop.queueWaitMs / maxRelativeEnd) * 100;
          const servicePct = (hop.serviceMs / maxRelativeEnd) * 100;
          const nodeLabel = nodeLabelMap.get(hop.nodeId) ?? hop.nodeId;

          return (
            <button
              key={`${hop.nodeId}-${idx}`}
              type="button"
              onClick={() => onSelectNode(hop.nodeId)}
              className="w-full rounded border border-border/80 bg-surface-elevated/50 px-2 py-1.5 text-left transition-colors hover:border-accent/50 hover:bg-surface-hover cursor-pointer"
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate font-medium text-foreground">
                  {idx + 1}. {nodeLabel}
                </span>
                <span className="shrink-0 font-mono text-muted-foreground">
                  <span className="text-amber-400">
                    {tBi(locale, "chờ", "q")} {formatNumber(hop.queueWaitMs, 1)}ms
                  </span>
                  {" · "}
                  <span className="text-cyan-400">
                    {tBi(locale, "xử lý", "svc")} {formatNumber(hop.serviceMs, 1)}ms
                  </span>
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-sm bg-surface">
                <div
                  className="absolute top-0 bottom-0 flex min-w-[4px] items-stretch"
                  style={{
                    left: `${leftPct.toFixed(2)}%`,
                    width: `${Math.max(1.5, waitPct + servicePct).toFixed(2)}%`,
                  }}
                >
                  {hop.queueWaitMs > 0 ? (
                    <div
                      className="h-full bg-amber-500"
                      style={{
                        width: `${
                          hop.queueWaitMs + hop.serviceMs > 0
                            ? (hop.queueWaitMs / (hop.queueWaitMs + hop.serviceMs)) *
                              100
                            : 0
                        }%`,
                        minWidth: "2px",
                      }}
                    />
                  ) : null}
                  {hop.serviceMs > 0 ? (
                    <div
                      className="h-full bg-cyan-400"
                      style={{
                        width: `${
                          hop.queueWaitMs + hop.serviceMs > 0
                            ? (hop.serviceMs / (hop.queueWaitMs + hop.serviceMs)) * 100
                            : 100
                        }%`,
                        minWidth: "2px",
                      }}
                    />
                  ) : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface BaselineComparisonTableProps {
  readonly baseline: PlaygroundBenchmarkResult;
  readonly modified: PlaygroundBenchmarkResult | null;
  readonly nodeLabelMap: ReadonlyMap<string, string>;
  readonly locale: Locale;
  readonly onSelectNode: (nodeId: string) => void;
}

interface NumericCompareRow {
  readonly key: string;
  readonly label: string;
  readonly baseVal: number;
  readonly modVal: number | null;
  readonly betterWhen: "higher" | "lower";
  readonly format: (v: number) => string;
  readonly formatDelta: (d: number) => string;
}

function BaselineComparisonTable({
  baseline,
  modified,
  nodeLabelMap,
  locale,
  onSelectNode,
}: BaselineComparisonTableProps): React.JSX.Element {
  const rows: ReadonlyArray<NumericCompareRow> = [
    {
      key: "completedRps",
      label: tBi(locale, "RPS hoàn thành", "Completed RPS"),
      baseVal: baseline.completedRps,
      modVal: modified ? modified.completedRps : null,
      betterWhen: "higher",
      format: (v) => `${formatNumber(v, 1)} /s`,
      formatDelta: (d) => `${d >= 0 ? "+" : ""}${formatNumber(d, 1)} /s`,
    },
    {
      key: "p50LatencyMs",
      label: tBi(locale, "Độ trễ p50", "p50 Latency"),
      baseVal: baseline.p50LatencyMs,
      modVal: modified ? modified.p50LatencyMs : null,
      betterWhen: "lower",
      format: (v) => `${formatNumber(v, 1)} ms`,
      formatDelta: (d) => `${d >= 0 ? "+" : ""}${formatNumber(d, 1)} ms`,
    },
    {
      key: "p95LatencyMs",
      label: tBi(locale, "Độ trễ p95", "p95 Latency"),
      baseVal: baseline.p95LatencyMs,
      modVal: modified ? modified.p95LatencyMs : null,
      betterWhen: "lower",
      format: (v) => `${formatNumber(v, 1)} ms`,
      formatDelta: (d) => `${d >= 0 ? "+" : ""}${formatNumber(d, 1)} ms`,
    },
    {
      key: "p99LatencyMs",
      label: tBi(locale, "Độ trễ p99", "p99 Latency"),
      baseVal: baseline.p99LatencyMs,
      modVal: modified ? modified.p99LatencyMs : null,
      betterWhen: "lower",
      format: (v) => `${formatNumber(v, 1)} ms`,
      formatDelta: (d) => `${d >= 0 ? "+" : ""}${formatNumber(d, 1)} ms`,
    },
    {
      key: "errorRate",
      label: tBi(locale, "Tỉ lệ lỗi", "Error Rate"),
      baseVal: baseline.errorRate,
      modVal: modified ? modified.errorRate : null,
      betterWhen: "lower",
      format: (v) => formatPct(v, 2),
      formatDelta: (d) => `${d >= 0 ? "+" : ""}${(d * 100).toFixed(2)}%`,
    },
    {
      key: "peakNodeUtilization",
      label: tBi(locale, "Tải đỉnh Node", "Peak Utilization"),
      baseVal: baseline.peakNodeUtilization,
      modVal: modified ? modified.peakNodeUtilization : null,
      betterWhen: "lower",
      format: (v) => formatPct(v, 1),
      formatDelta: (d) => `${d >= 0 ? "+" : ""}${(d * 100).toFixed(1)}%`,
    },
  ];

  const baseBottleneckId = baseline.bottleneckNodeId;
  const modBottleneckId = modified?.bottleneckNodeId ?? null;
  const baseBottleneckLabel = baseBottleneckId
    ? (nodeLabelMap.get(baseBottleneckId) ?? baseBottleneckId)
    : "—";
  const modBottleneckLabel = modBottleneckId
    ? (nodeLabelMap.get(modBottleneckId) ?? modBottleneckId)
    : "—";

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full border-collapse text-left text-[11px]">
        <thead>
          <tr className="border-b border-border bg-surface-elevated text-muted-foreground">
            <th className="px-2.5 py-2 font-medium">
              {tBi(locale, "Chỉ số", "Metric")}
            </th>
            <th className="px-2.5 py-2 font-medium">
              {tBi(locale, "Baseline", "Baseline")}
            </th>
            <th className="px-2.5 py-2 font-medium">
              {tBi(locale, "Hiện tại", "Modified")}
            </th>
            <th className="px-2.5 py-2 font-medium">
              {tBi(locale, "Chênh lệch", "Delta")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const delta = row.modVal !== null ? row.modVal - row.baseVal : null;
            const eps = 1e-4;
            const isNeutral = delta === null || Math.abs(delta) < eps;
            const isImproved =
              delta !== null &&
              !isNeutral &&
              (row.betterWhen === "higher" ? delta > 0 : delta < 0);

            return (
              <tr
                key={row.key}
                className="border-b border-border/60 last:border-b-0 hover:bg-surface-elevated/40"
              >
                <td className="px-2.5 py-2 font-medium text-foreground">
                  {row.label}
                </td>
                <td className="px-2.5 py-2 font-mono text-muted-foreground">
                  {row.format(row.baseVal)}
                </td>
                <td className="px-2.5 py-2 font-mono text-foreground">
                  {row.modVal !== null ? row.format(row.modVal) : "—"}
                </td>
                <td className="px-2.5 py-2 font-mono">
                  {delta === null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : isNeutral ? (
                    <span className="text-muted-foreground">
                      {tBi(locale, "Không đổi", "0")}
                    </span>
                  ) : (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium",
                        isImproved
                          ? "bg-success-muted text-success"
                          : "bg-danger-muted text-danger",
                      )}
                    >
                      {isImproved ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      <span>{row.formatDelta(delta)}</span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
          <tr className="hover:bg-surface-elevated/40">
            <td className="px-2.5 py-2 font-medium text-foreground">
              {tBi(locale, "Node nghẽn nhất", "Bottleneck Node")}
            </td>
            <td className="px-2.5 py-2">
              {baseBottleneckId ? (
                <button
                  type="button"
                  onClick={() => onSelectNode(baseBottleneckId)}
                  className="font-mono text-muted-foreground hover:text-accent hover:underline cursor-pointer"
                >
                  {baseBottleneckLabel}
                </button>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
            <td className="px-2.5 py-2">
              {modBottleneckId ? (
                <button
                  type="button"
                  onClick={() => onSelectNode(modBottleneckId)}
                  className="font-mono text-foreground hover:text-accent hover:underline cursor-pointer"
                >
                  {modBottleneckLabel}
                </button>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
            <td className="px-2.5 py-2 text-muted-foreground">
              {!modified
                ? "—"
                : baseline.bottleneckNodeId === modified.bottleneckNodeId
                  ? tBi(locale, "Giữ nguyên", "Unchanged")
                  : tBi(locale, "Đã đổi", "Shifted")}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
