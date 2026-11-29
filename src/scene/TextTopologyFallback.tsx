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
import { cn } from "@/lib/utils";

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
  return (
    <div
      className={cn(
        "h-full w-full overflow-y-auto bg-background p-4 text-xs",
        className,
      )}
      aria-label="Textual Topology Inspector View"
    >
      <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Structured Topology State (Non-WebGL Accessible View)</span>
        </div>
        <span className="font-mono-tabular text-[11px] text-muted-foreground">
          {nodes.length} nodes · {edges.length} links
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {nodes.map((node) => {
          const token = getNodeVisualToken(node.visualState);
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
                    {token.glyph} {token.label}
                  </span>
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-1.5 font-mono-tabular text-[10px]">
                <div className="rounded bg-surface-elevated/70 px-1.5 py-1">
                  <span className="block text-muted-foreground">Load</span>
                  <span className="font-semibold text-foreground">
                    {Math.round(node.utilization * 100)}%
                  </span>
                </div>
                <div className="rounded bg-surface-elevated/70 px-1.5 py-1">
                  <span className="block text-muted-foreground">Queue</span>
                  <span className="font-semibold text-foreground">
                    {node.queueDepth}/{node.maxQueueDepth}
                  </span>
                </div>
                <div className="rounded bg-surface-elevated/70 px-1.5 py-1">
                  <span className="block text-muted-foreground">Processed</span>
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
          Network Links & In-Flight Traffic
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
                <span>In-Flight: {edge.inFlightCount}</span>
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
                    ? "✕ PARTITIONED"
                    : edge.isDegraded
                      ? `▲ ${edge.latencyMultiplier.toFixed(1)}x LATENCY`
                      : "✓ ACTIVE"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
