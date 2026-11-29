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
} from "lucide-react";
import type { TopologyNodeFixture } from "@/content/fixtures/curriculum";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export interface NodeInspectorPanelProps {
  readonly node: TopologyNodeFixture | null;
  readonly onToggleNodeStatus?: (nodeId: string) => void;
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

function getStatusBadge(status: TopologyNodeFixture["status"]): React.JSX.Element {
  switch (status) {
    case "healthy":
      return (
        <Badge variant="success" className="gap-1">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>Healthy</span>
        </Badge>
      );
    case "degraded":
      return (
        <Badge variant="warning" className="gap-1">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          <span>Degraded</span>
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="danger" className="gap-1">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          <span>Failed</span>
        </Badge>
      );
  }
}

export function NodeInspectorPanel({
  node,
  onToggleNodeStatus,
  className,
}: NodeInspectorPanelProps): React.JSX.Element {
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
        <p className="text-sm font-medium text-foreground">No Node Selected</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Click any component in the topology preview canvas to inspect live metrics, configuration, and fault states.
        </p>
      </div>
    );
  }

  return (
    <aside
      className={cn("flex h-full flex-col overflow-y-auto bg-surface text-foreground", className)}
      aria-label={`Inspector for ${node.label}`}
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
          {getStatusBadge(node.status)}
        </div>
      </div>

      <div className="flex-1 space-y-4 p-4 text-xs">
        {/* Section: Live Telemetry Metrics */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-muted-foreground">
            <Gauge className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <h3 className="font-medium text-foreground uppercase tracking-wider text-[11px]">
              Live Metrics (Preview Snapshot)
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">Throughput</span>
              <p className="font-mono-tabular text-sm font-semibold text-foreground">
                {node.metrics.rps.toLocaleString()} <span className="text-[10px] font-normal text-muted-foreground">RPS</span>
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">p95 Latency</span>
              <p className="font-mono-tabular text-sm font-semibold text-foreground">
                {node.metrics.p95LatencyMs} <span className="text-[10px] font-normal text-muted-foreground">ms</span>
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">CPU Utilization</span>
              <div className="flex items-baseline gap-1">
                <p className="font-mono-tabular text-sm font-semibold text-foreground">
                  {node.metrics.cpuPct}%
                </p>
                <span
                  className={cn(
                    "text-[10px] font-mono-tabular",
                    node.metrics.cpuPct > 85 ? "text-danger" : "text-muted-foreground",
                  )}
                >
                  {node.metrics.cpuPct > 85 ? "(saturated)" : "(nominal)"}
                </span>
              </div>
            </div>
            <div className="rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <span className="text-[10px] text-muted-foreground">Queue Depth</span>
              <p className="font-mono-tabular text-sm font-semibold text-foreground">
                {node.metrics.queueDepth} <span className="text-[10px] font-normal text-muted-foreground">msgs</span>
              </p>
            </div>
            <div className="col-span-2 rounded-md border border-border bg-surface-elevated/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">Error Rate</span>
                <span
                  className={cn(
                    "font-mono-tabular text-xs font-semibold",
                    node.metrics.errorRatePct > 1 ? "text-danger" : "text-success",
                  )}
                >
                  {node.metrics.errorRatePct.toFixed(1)}%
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
              Node Configuration
            </h3>
          </div>
          <div className="space-y-1.5 rounded-md border border-border bg-surface-elevated/40 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Max Concurrency</span>
              <span className="font-mono-tabular font-medium text-foreground">
                {node.config.maxConcurrency}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Timeout Budget</span>
              <span className="font-mono-tabular font-medium text-foreground">
                {node.config.timeoutMs}ms
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Active Replicas</span>
              <span className="font-mono-tabular font-medium text-foreground">
                {node.config.replicas}
              </span>
            </div>
          </div>
        </div>

        {/* Section: Interactive Fault Preview Callback */}
        {onToggleNodeStatus && (
          <>
            <Separator />
            <div className="rounded-md border border-border bg-surface-elevated/30 p-3">
              <h4 className="text-[11px] font-semibold text-foreground">
                Simulate Status Preview (Local UI)
              </h4>
              <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
                Cycle through node states (healthy → degraded → failed) to test layout responsiveness and canvas rendering.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onToggleNodeStatus(node.id)}
                className="mt-2.5 w-full justify-center gap-1.5 text-xs font-mono-tabular"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Toggle Status ({node.status})</span>
              </Button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
