"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import { Box, Layers, Terminal } from "lucide-react";
import { Playground2DCanvas } from "@/components/playground/Playground2DCanvas";
import { Button } from "@/components/ui/button";
import type { SimulationSnapshot } from "@/engine/types";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { projectSchematicToWorld } from "@/scene/lib/topologyAdapter";
import { deriveNodeVisualState } from "@/scene/lib/visualSemantics";
import { detectWebGLSupport, prefersReducedMotion } from "@/scene/lib/webglSupport";
import { TextTopologyFallback } from "@/scene/TextTopologyFallback";
import type {
  SceneEdgeViewModel,
  SceneNodeViewModel,
  ViewportMode,
} from "@/scene/types";
import { useLocale } from "@/stores/localeStore";

const LazyPlayground3DCanvas = dynamic(
  () =>
    import("@/components/playground/Playground3DCanvas").then(
      (mod) => mod.Playground3DCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#060a14] text-xs text-muted-foreground">
        <Box className="mr-2 h-4 w-4 animate-pulse text-accent" aria-hidden="true" />
        <span>3D...</span>
      </div>
    ),
  },
);

class Viewport3DBoundary extends React.Component<
  {
    readonly children: React.ReactNode;
    readonly fallback: React.ReactNode;
    readonly onError: () => void;
  },
  { readonly hasError: boolean }
> {
  public override state = { hasError: false };

  public static getDerivedStateFromError(): { readonly hasError: boolean } {
    return { hasError: true };
  }

  public override componentDidCatch(): void {
    this.props.onError();
  }

  public override render(): React.ReactNode {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface TopologyViewportHostProps {
  readonly document: ArchitectureDocument;
  readonly snapshot: SimulationSnapshot | null;
  readonly defaultMode?: ViewportMode;
  readonly heightClassName?: string;
}

const NOOP = (): void => {};

export function TopologyViewportHost({
  document,
  snapshot,
  defaultMode = "2d",
  heightClassName = "h-[360px]",
}: TopologyViewportHostProps): React.JSX.Element {
  const locale = useLocale();
  const [viewMode, setViewMode] = React.useState<ViewportMode>(defaultMode);
  const [mounted, setMounted] = React.useState(false);
  const [webglAvailable, setWebglAvailable] = React.useState(true);
  const [webglFailed, setWebglFailed] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(
    null,
  );
  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setMounted(true);
    setWebglAvailable(detectWebGLSupport());
    setReducedMotion(prefersReducedMotion());
  }, []);

  const textNodes = React.useMemo<SceneNodeViewModel[]>(() => {
    return document.nodes.map((node) => {
      const snap = snapshot?.nodes[node.id];
      const world = projectSchematicToWorld(
        node.position?.x ?? 50,
        node.position?.y ?? 50,
      );
      const status = snap?.status ?? "healthy";
      const util = snap?.modeledUtilization ?? 0;
      const queueDepth = snap?.queueDepth ?? 0;
      const maxQueue = snap?.maxQueueDepth ?? 0;
      const visualState = deriveNodeVisualState({
        status,
        modeledUtilization: util,
        isBackpressured: Boolean(snap?.isBackpressured),
        queueDepth,
        maxQueueDepth: maxQueue,
      });

      const isSelected = selectedNodeId === node.id;
      const isConnectedToSelected =
        selectedNodeId !== null &&
        document.connections.some(
          (c) =>
            (c.sourceId === selectedNodeId && c.targetId === node.id) ||
            (c.targetId === selectedNodeId && c.sourceId === node.id),
        );

      return {
        id: node.id,
        kind:
          node.kind === "sql_database" ||
          node.kind === "nosql_database" ||
          node.kind === "database_replica" ||
          node.kind === "object_storage"
            ? "database"
            : node.kind === "message_broker"
              ? "message_queue"
              : node.kind === "microservice" || node.kind === "search_service"
                ? "app_server"
                : node.kind === "cdn" || node.kind === "dns"
                  ? "cache"
                  : node.kind === "reverse_proxy" || node.kind === "rate_limiter"
                    ? "api_gateway"
                    : node.kind === "circuit_breaker"
                      ? "app_server"
                      : node.kind,
        label: node.label,
        position: world,
        status,
        visualState,
        utilization: util,
        activeRequests: snap?.activeRequests ?? 0,
        queueDepth,
        maxConcurrency: snap?.maxConcurrency ?? 0,
        maxQueueDepth: maxQueue,
        isBackpressured: Boolean(snap?.isBackpressured),
        processedCount: snap?.processedCount ?? 0,
        rejectedCount: snap?.rejectedCount ?? 0,
        failedCount: snap?.failedCount ?? 0,
        isSelected,
        isHovered: hoveredNodeId === node.id,
        isConnectedToSelected,
      };
    });
  }, [document.connections, document.nodes, hoveredNodeId, selectedNodeId, snapshot]);

  const textEdges = React.useMemo<SceneEdgeViewModel[]>(() => {
    const nodePos = new Map(textNodes.map((n) => [n.id, n.position]));
    return document.connections.map((conn) => {
      const snap = snapshot?.edges[conn.id];
      const enabled = snap?.enabled ?? conn.enabled ?? true;
      const packetLossRate = snap?.packetLossRate ?? conn.packetLossRate ?? 0;
      const latencyMultiplier = snap?.effectiveLatencyMultiplier ?? 1;
      const isHighlighted =
        selectedNodeId !== null &&
        (conn.sourceId === selectedNodeId || conn.targetId === selectedNodeId);
      return {
        id: conn.id,
        sourceId: conn.sourceId,
        targetId: conn.targetId,
        from: nodePos.get(conn.sourceId) ?? [0, 0, 0],
        to: nodePos.get(conn.targetId) ?? [0, 0, 0],
        enabled,
        inFlightCount: snap?.inFlightCount ?? 0,
        packetLossRate,
        latencyMultiplier,
        isHighlighted,
        isDegraded: enabled && (packetLossRate > 0 || latencyMultiplier > 1.25),
        isPartitioned: !enabled,
      };
    });
  }, [document.connections, selectedNodeId, snapshot, textNodes]);

  const effectiveMode: ViewportMode =
    viewMode === "3d" && (!mounted || !webglAvailable || webglFailed)
      ? "2d"
      : viewMode;

  const fallbackText = (
    <TextTopologyFallback
      nodes={textNodes}
      edges={textEdges}
      onSelectNode={(id) => setSelectedNodeId(id)}
    />
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-0.5">
          <Button
            type="button"
            variant={effectiveMode === "2d" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => setViewMode("2d")}
          >
            <Layers className="h-3 w-3" aria-hidden="true" />
            2D
          </Button>
          <Button
            type="button"
            variant={effectiveMode === "3d" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => setViewMode("3d")}
            disabled={!mounted || !webglAvailable || webglFailed}
          >
            <Box className="h-3 w-3" aria-hidden="true" />
            3D
          </Button>
          <Button
            type="button"
            variant={effectiveMode === "text" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => setViewMode("text")}
          >
            <Terminal className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Văn bản", "Text")}
          </Button>
        </div>

        <span className="text-[11px] text-muted-foreground font-mono-tabular">
          {tBi(
            locale,
            `${document.nodes.length} nodes · ${document.connections.length} kết nối`,
            `${document.nodes.length} nodes · ${document.connections.length} links`,
          )}
        </span>
      </div>

      <div
        className={`relative w-full overflow-hidden rounded-md border border-border bg-[#060a14] ${heightClassName}`}
      >
        {effectiveMode === "3d" ? (
          <Viewport3DBoundary
            fallback={fallbackText}
            onError={() => setWebglFailed(true)}
          >
            <LazyPlayground3DCanvas
              document={document}
              snapshot={snapshot}
              selectedNodeIds={selectedNodeId ? [selectedNodeId] : []}
              selectedConnectionId={null}
              hoveredNodeId={hoveredNodeId}
              inspectedTraceId={null}
              snapToGrid={false}
              cameraPreset="isometric"
              cameraResetNonce={0}
              quality="balanced"
              reducedMotion={reducedMotion}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onSelectConnection={NOOP}
              onHoverNode={setHoveredNodeId}
              onMoveNode={NOOP}
            />
          </Viewport3DBoundary>
        ) : effectiveMode === "2d" ? (
          <Playground2DCanvas
            document={document}
            snapshot={snapshot}
            selectedNodeIds={selectedNodeId ? [selectedNodeId] : []}
            selectedConnectionId={null}
            editorTool="select"
            connectSourceNodeId={null}
            snapToGrid={false}
            inspectedTraceId={null}
            readOnly
            onSelectNodes={(ids) => setSelectedNodeId(ids[0] ?? null)}
            onToggleSelectNode={(id) => setSelectedNodeId(id)}
            onSelectConnection={NOOP}
            onMoveNodes={NOOP}
            onConnectNodes={NOOP}
            onSetConnectSource={NOOP}
          />
        ) : (
          <div className="h-full overflow-y-auto p-3">{fallbackText}</div>
        )}
      </div>
    </div>
  );
}
