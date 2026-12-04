"use client";

import * as React from "react";
import {
  Server,
  Database,
  Cpu,
  Layers,
  Network,
  Monitor,
  Ban,
} from "lucide-react";
import type {
  TopologyNodeFixture,
  TopologyEdgeFixture,
} from "@/content/fixtures/curriculum";
import { Badge } from "@/components/ui/badge";
import { tBi, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface TopologyCanvasPreviewProps {
  readonly nodes: readonly TopologyNodeFixture[];
  readonly edges: readonly TopologyEdgeFixture[];
  readonly selectedNodeId: string | null;
  readonly onSelectNode: (id: string) => void;
  readonly isPlaying: boolean;
  readonly className?: string;
}

function getNodeKindIcon(kind: TopologyNodeFixture["kind"]): React.JSX.Element {
  const iconProps = { className: "h-3.5 w-3.5", "aria-hidden": true };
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

function getNodeStatusLabel(
  status: TopologyNodeFixture["status"],
  locale: Locale,
): string {
  switch (status) {
    case "healthy":
      return tBi(locale, "Khỏe mạnh", "Healthy");
    case "degraded":
      return tBi(locale, "Suy giảm", "Degraded");
    case "failed":
      return tBi(locale, "Ngừng hoạt động", "Failed");
  }
}

export function TopologyCanvasPreview({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  isPlaying,
  className,
}: TopologyCanvasPreviewProps): React.JSX.Element {
  const locale = useLocale();
  const nodeMap = React.useMemo(() => {
    return new Map<string, TopologyNodeFixture>(nodes.map((n) => [n.id, n]));
  }, [nodes]);

  return (
    <div
      className={cn(
        "relative h-full w-full min-h-[420px] select-none overflow-hidden bg-background bg-tech-grid border border-border rounded-md",
        className,
      )}
      aria-label={tBi(
        locale,
        "Sơ đồ cấu trúc mạng 2D tương tác",
        "Interactive Topology 2D Schematic",
      )}
    >
      {/* Top-left Technical Architecture Notice Badge */}
      <div className="absolute top-3 left-3 z-20">
        <Badge
          variant="default"
          className="bg-surface/90 backdrop-blur-xs border-border text-[11px] font-mono-tabular text-muted-foreground shadow-xs"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-accent mr-1" aria-hidden="true" />
          {tBi(locale, "Sơ đồ 2D · Động cơ 3D R3F", "2D Schematic")}
        </Badge>
      </div>

      {/* SVG Canvas for Edges */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="healthyFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.8" />
          </linearGradient>
        </defs>

        {edges.map((edge) => {
          const fromNode = nodeMap.get(edge.from);
          const toNode = nodeMap.get(edge.to);
          if (!fromNode || !toNode) return null;

          const isDegraded = edge.status === "degraded";
          const isPartitioned = edge.status === "partitioned";

          let strokeColor = "rgba(34, 211, 238, 0.45)"; // cyan-400 healthy
          let strokeDasharray = "none";

          if (isDegraded) {
            strokeColor = "#f59e0b"; // amber-500
            strokeDasharray = "3 2";
          } else if (isPartitioned) {
            strokeColor = "#ef4444"; // red-500
            strokeDasharray = "2 3";
          }

          return (
            <g key={edge.id}>
              {/* Underlying wider hit/glow line */}
              <line
                x1={fromNode.x}
                y1={fromNode.y}
                x2={toNode.x}
                y2={toNode.y}
                stroke={isPartitioned ? "rgba(239, 68, 68, 0.2)" : "rgba(34, 211, 238, 0.1)"}
                strokeWidth="4"
                vectorEffect="non-scaling-stroke"
              />
              {/* Core technical edge line */}
              <line
                x1={fromNode.x}
                y1={fromNode.y}
                x2={toNode.x}
                y2={toNode.y}
                stroke={strokeColor}
                strokeWidth="1.75"
                strokeDasharray={strokeDasharray}
                vectorEffect="non-scaling-stroke"
                className={isPlaying && !isPartitioned ? "transition-all" : undefined}
              />
            </g>
          );
        })}
      </svg>

      {/* Edge Latency & Partition Indicators (positioned at midpoints) */}
      {edges.map((edge) => {
        const fromNode = nodeMap.get(edge.from);
        const toNode = nodeMap.get(edge.to);
        if (!fromNode || !toNode) return null;

        const midX = (fromNode.x + toNode.x) / 2;
        const midY = (fromNode.y + toNode.y) / 2;
        const isPartitioned = edge.status === "partitioned";
        const isDegraded = edge.status === "degraded";

        return (
          <div
            key={`pill-${edge.id}`}
            style={{ left: `${midX}%`, top: `${midY}%` }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10"
          >
            {isPartitioned ? (
              <span className="flex items-center gap-1 rounded border border-danger/60 bg-danger-muted/90 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-danger shadow-xs">
                <Ban className="h-2.5 w-2.5" aria-hidden="true" />
                <span>{tBi(locale, "BỊ PHÂN MẢNH", "PARTITIONED")}</span>
              </span>
            ) : (
              <span
                className={cn(
                  "rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] shadow-xs",
                  isDegraded
                    ? "border-warning/50 bg-warning-muted/90 text-warning font-semibold"
                    : "border-border/80 bg-surface/90 text-muted-foreground",
                )}
              >
                {edge.latencyMs}ms
              </span>
            )}
          </div>
        );
      })}

      {/* Nodes Layer */}
      {nodes.map((node) => {
        const isSelected = selectedNodeId === node.id;
        const isHealthy = node.status === "healthy";
        const isDegraded = node.status === "degraded";
        const isFailed = node.status === "failed";
        const statusLabel = getNodeStatusLabel(node.status, locale);

        return (
          <button
            key={node.id}
            type="button"
            onClick={() => onSelectNode(node.id)}
            style={{
              left: `${node.x}%`,
              top: `${node.y}%`,
            }}
            aria-pressed={isSelected}
            aria-label={tBi(
              locale,
              `${node.label}, ${node.kind}, trạng thái: ${statusLabel}, ${node.metrics.rps} RPS, độ trễ p95 ${node.metrics.p95LatencyMs} mili-giây`,
              `${node.label}, ${node.kind}, status: ${statusLabel}, ${node.metrics.rps} RPS, ${node.metrics.p95LatencyMs} milliseconds p95 latency`,
            )}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 z-20",
              "group flex flex-col items-start gap-1 rounded-md border p-2 text-left transition-all",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              isSelected
                ? "border-accent bg-surface-elevated ring-1 ring-accent shadow-md shadow-accent/10"
                : "border-border bg-surface hover:border-border-strong hover:bg-surface-hover shadow-xs",
              "w-44 min-w-[170px]",
            )}
          >
            {/* Top row: Status dot + Kind icon + Kind label */}
            <div className="flex w-full items-center justify-between gap-1 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    isHealthy && "bg-success shadow-xs shadow-success/40",
                    isDegraded && "bg-warning animate-pulse",
                    isFailed && "bg-danger",
                  )}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground capitalize">{node.kind}</span>
              </div>
              <div
                className={cn(
                  "p-0.5 text-muted-foreground transition-colors group-hover:text-foreground",
                  isSelected && "text-accent",
                )}
              >
                {getNodeKindIcon(node.kind)}
              </div>
            </div>

            {/* Middle row: Node Label */}
            <div className="w-full truncate font-medium text-xs text-foreground">
              {node.label}
            </div>

            {/* Bottom row: Quick tabular metrics preview */}
            <div className="flex w-full items-center justify-between border-t border-border/60 pt-1 font-mono-tabular text-[10px] text-muted-foreground">
              <span>{node.metrics.rps} RPS</span>
              <span
                className={cn(
                  node.metrics.p95LatencyMs > 100
                    ? "text-warning font-semibold"
                    : "text-muted-foreground",
                )}
              >
                p95: {node.metrics.p95LatencyMs}ms
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
