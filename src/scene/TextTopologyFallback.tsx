"use client";

import * as React from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
} from "lucide-react";
import type { SceneEdgeViewModel, SceneNodeViewModel, SceneVisualState } from "./types";
import { getNodeVisualToken } from "./lib/visualSemantics";
import { Badge } from "@/components/ui/badge";
import { tBi, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface TextTopologyFallbackProps {
  readonly nodes: ReadonlyArray<SceneNodeViewModel>;
  readonly edges: ReadonlyArray<SceneEdgeViewModel>;
  readonly onSelectNode: (nodeId: string) => void;
  readonly className?: string;
}

function getStateIcon(state: SceneVisualState): React.JSX.Element {
  const props = { className: "h-3.5 w-3.5 shrink-0", "aria-hidden": true };
  switch (state) {
    case "healthy":
      return <CheckCircle2 {...props} className="h-3.5 w-3.5 shrink-0 text-success" />;
    case "overloaded":
      return <AlertTriangle {...props} className="h-3.5 w-3.5 shrink-0 text-warning" />;
    case "offline":
      return <XCircle {...props} className="h-3.5 w-3.5 shrink-0 text-danger" />;
    case "recovering":
      return <RefreshCw {...props} className="h-3.5 w-3.5 shrink-0 text-accent" />;
  }
}

function getStateLabel(state: SceneVisualState, locale: Locale): string {
  switch (state) {
    case "healthy":
      return tBi(locale, "Khỏe mạnh", "Healthy");
    case "overloaded":
      return tBi(locale, "Quá tải", "Overloaded");
    case "offline":
      return tBi(locale, "Ngoại tuyến", "Offline");
    case "recovering":
      return tBi(locale, "Đang phục hồi", "Recovering");
  }
}

/**
 * Accessible textual & structured fallback view for non-WebGL browsers,
 * screen-reader navigation, or compact inspection.
 */
export function TextTopologyFallback({
  nodes,
  edges,
  onSelectNode,
  className,
}: TextTopologyFallbackProps): React.JSX.Element {
  const locale = useLocale();

  return (
    <div
      className={cn(
        "h-full w-full overflow-y-auto bg-background p-4 text-xs",
        className,
      )}
      aria-label={tBi(
        locale,
        "Chế độ kiểm tra Topology dạng văn bản",
        "Textual Topology Inspector View",
      )}
    >
      <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>
            {tBi(
              locale,
              "Trạng thái Topology có cấu trúc (Chế độ không cần WebGL)",
              "Structured Topology State (Non-WebGL Accessible View)",
            )}
          </span>
        </div>
        <span className="font-mono-tabular text-[11px] text-muted-foreground">
          {nodes.length} {tBi(locale, "node", "nodes")} · {edges.length}{" "}
          {tBi(locale, "liên kết", "links")}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {nodes.map((node) => {
          const token = getNodeVisualToken(node.visualState);
          const stateLabel = getStateLabel(node.visualState, locale);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectNode(node.id)}
              className={cn(
                "flex flex-col gap-2 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                node.isSelected
                  ? "border-accent bg-surface-elevated shadow-xs"
                  : "border-border bg-surface hover:bg-surface-hover",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{node.label}</div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    {node.id} · {node.kind}
                  </div>
                </div>
                <Badge
                  variant={
                    node.visualState === "healthy"
                      ? "success"
                      : node.visualState === "offline"
                        ? "danger"
                        : "warning"
                  }
                  className="gap-1 text-[10px]"
                >
                  {getStateIcon(node.visualState)}
                  <span>
                    {token.glyph} {stateLabel}
                  </span>
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-1.5 font-mono-tabular text-[10px]">
                <div className="rounded bg-surface-elevated/70 px-1.5 py-1">
                  <span className="block text-muted-foreground">
                    {tBi(locale, "Tải", "Load")}
                  </span>
                  <span className="font-semibold text-foreground">
                    {Math.round(node.utilization * 100)}%
                  </span>
                </div>
                <div className="rounded bg-surface-elevated/70 px-1.5 py-1">
                  <span className="block text-muted-foreground">
                    {tBi(locale, "Hàng đợi", "Queue")}
                  </span>
                  <span className="font-semibold text-foreground">
                    {node.queueDepth}/{node.maxQueueDepth}
                  </span>
                </div>
                <div className="rounded bg-surface-elevated/70 px-1.5 py-1">
                  <span className="block text-muted-foreground">
                    {tBi(locale, "Đã xử lý", "Processed")}
                  </span>
                  <span className="font-semibold text-foreground">
                    {node.processedCount}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {tBi(
            locale,
            "Liên kết mạng & Lưu lượng đang truyền",
            "Network Links & In-Flight Traffic",
          )}
        </h3>
        <div className="space-y-1.5">
          {edges.map((edge) => (
            <div
              key={edge.id}
              className="flex items-center justify-between rounded border border-border bg-surface px-3 py-1.5 font-mono-tabular text-[11px]"
            >
              <div className="flex items-center gap-1.5 text-foreground">
                <span>{edge.sourceId}</span>
                <ArrowRight className="h-3 w-3 text-accent" aria-hidden="true" />
                <span>{edge.targetId}</span>
              </div>
              <div className="flex items-center gap-3 text-muted-foreground">
                <span>
                  {tBi(locale, "Đang truyền:", "In-Flight:")} {edge.inFlightCount}
                </span>
                <span
                  className={cn(
                    !edge.enabled
                      ? "text-danger"
                      : edge.isDegraded
                        ? "text-warning"
                        : "text-success",
                  )}
                >
                  {!edge.enabled
                    ? tBi(locale, "✕ BỊ PHÂN MẢNH", "✕ PARTITIONED")
                    : edge.isDegraded
                      ? tBi(
                          locale,
                          `▲ ĐỘ TRỄ ${edge.latencyMultiplier.toFixed(1)}x`,
                          `▲ ${edge.latencyMultiplier.toFixed(1)}x LATENCY`,
                        )
                      : tBi(locale, "✓ HOẠT ĐỘNG", "✓ ACTIVE")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
