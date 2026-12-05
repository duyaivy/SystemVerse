"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import {
  Box,
  Compass,
  Eye,
  Focus,
  Grid2x2,
  ListTree,
  Maximize2,
  RotateCcw,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { LabFixture, TopologyEdgeFixture, TopologyNodeFixture } from "@/content/fixtures/curriculum";
import type { SimulationSnapshot } from "@/engine/types";
import { TopologyCanvasPreview } from "@/components/lab/TopologyCanvasPreview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { tBi } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";
import { PacketVisualPool } from "./lib/packetPool";
import {
  adaptSnapshotToScene,
  buildLayoutFromFixture,
} from "./lib/topologyAdapter";
import {
  getNodeVisualToken,
  getQualitySettings,
} from "./lib/visualSemantics";
import { detectWebGLSupport } from "./lib/webglSupport";
import { TextTopologyFallback } from "./TextTopologyFallback";
import type {
  CameraPreset,
  GraphicsQuality,
  ViewportMode,
} from "./types";

function ViewportLoadingIndicator(): React.JSX.Element {
  const locale = useLocale();
  return (
    <div className="flex h-full w-full items-center justify-center bg-background text-xs text-muted-foreground">
      <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 font-mono-tabular">
        <Box className="h-4 w-4 animate-pulse text-accent" aria-hidden="true" />
        <span>
          {tBi(
            locale,
            "Đang khởi tạo khung nhìn hạ tầng 3D...",
            "Initializing 3D Infrastructure Viewport...",
          )}
        </span>
      </div>
    </div>
  );
}

const LazyInfrastructureSceneCanvas = dynamic(
  () =>
    import("./InfrastructureSceneCanvas").then(
      (mod) => mod.InfrastructureSceneCanvas,
    ),
  {
    ssr: false,
    loading: () => <ViewportLoadingIndicator />,
  },
);

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

class SceneErrorBoundary extends React.Component<
  { readonly children: React.ReactNode; readonly fallback: React.ReactNode; readonly onError?: () => void },
  ErrorBoundaryState
> {
  public override state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(): void {
    this.props.onError?.();
  }

  public override render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface SceneViewportShellProps {
  readonly lab: LabFixture;
  readonly snapshot: SimulationSnapshot | null;
  readonly selectedNodeId: string | null;
  readonly hoveredNodeId: string | null;
  readonly isPlaying: boolean;
  readonly recoveredNodeIds?: ReadonlySet<string>;
  readonly viewMode: ViewportMode;
  readonly cameraPreset: CameraPreset;
  readonly cameraResetNonce: number;
  readonly quality: GraphicsQuality;
  readonly reducedMotion: boolean;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onHoverNode: (nodeId: string | null) => void;
  readonly onViewModeChange: (mode: ViewportMode) => void;
  readonly onCameraPresetChange: (preset: CameraPreset) => void;
  readonly onResetCamera: () => void;
  readonly onQualityChange: (quality: GraphicsQuality) => void;
  readonly onReducedMotionChange: (reduced: boolean) => void;
  readonly className?: string;
}

/**
 * Responsive SSR-safe viewport wrapper managing lazy 3D WebGL loading,
 * WebGL failure detection, 2D schematic & textual fallbacks, camera controls,
 * event-pooled packet projection, and accessible keyboard node controls.
 */
export function SceneViewportShell({
  lab,
  snapshot,
  selectedNodeId,
  hoveredNodeId,
  isPlaying,
  recoveredNodeIds,
  viewMode,
  cameraPreset,
  cameraResetNonce,
  quality,
  reducedMotion,
  onSelectNode,
  onHoverNode,
  onViewModeChange,
  onCameraPresetChange,
  onResetCamera,
  onQualityChange,
  onReducedMotionChange,
  className,
}: SceneViewportShellProps): React.JSX.Element {
  const locale = useLocale();
  const [mounted, setMounted] = React.useState(false);
  const [webglAvailable, setWebglAvailable] = React.useState(true);
  const [webglFailed, setWebglFailed] = React.useState(false);

  const packetPoolRef = React.useRef<PacketVisualPool | null>(null);
  if (packetPoolRef.current === null) {
    packetPoolRef.current = new PacketVisualPool(500);
  }

  React.useEffect(() => {
    setMounted(true);
    const supported = detectWebGLSupport();
    setWebglAvailable(supported);
  }, []);

  const layout = React.useMemo(() => buildLayoutFromFixture(lab), [lab]);

  const staticBounds = React.useMemo(() => {
    const entries = Object.values(layout);
    if (entries.length === 0) {
      return { center: [0, 0, 0] as const, radius: 8 };
    }
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const entry of entries) {
      const pos = entry.position;
      if (pos[0] < minX) minX = pos[0];
      if (pos[0] > maxX) maxX = pos[0];
      if (pos[2] < minZ) minZ = pos[2];
      if (pos[2] > maxZ) maxZ = pos[2];
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const dx = Math.max(4, maxX - minX + 4);
    const dz = Math.max(4, maxZ - minZ + 4);
    return {
      center: [cx, 0, cz] as const,
      radius: Math.sqrt(dx * dx + dz * dz) * 0.55,
    };
  }, [layout]);

  const adaptedScene = React.useMemo(
    () =>
      adaptSnapshotToScene({
        snapshot,
        lab,
        layout,
        selectedNodeId,
        hoveredNodeId,
        recoveredNodeIds,
      }),
    [snapshot, lab, layout, selectedNodeId, hoveredNodeId, recoveredNodeIds],
  );

  const qualitySettings = React.useMemo(() => getQualitySettings(quality), [quality]);

  const packetFrame = React.useMemo(() => {
    const pool = packetPoolRef.current;
    if (!pool || !snapshot) {
      return {
        descriptors: [],
        totalActiveInEngine: 0,
        renderedCount: 0,
        isSampled: false,
        samplingStride: 1,
      };
    }
    return pool.buildFrame(
      snapshot.activePackets,
      adaptedScene.edges,
      snapshot.recentEvents,
      qualitySettings.maxVisualPackets,
    );
  }, [snapshot, adaptedScene.edges, qualitySettings.maxVisualPackets]);

  // Keyboard shortcuts for camera presets when focus is outside form controls
  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "1") {
        onCameraPresetChange("isometric");
      } else if (e.key === "2") {
        onCameraPresetChange("top_down");
      } else if (e.key === "f" || e.key === "F") {
        onCameraPresetChange("fit");
      } else if (e.key === "r" || e.key === "R") {
        onResetCamera();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onCameraPresetChange, onResetCamera]);

  // Project live scene nodes/edges into TopologyCanvasPreview format when in 2D fallback mode
  const fallback2DNodes = React.useMemo<readonly TopologyNodeFixture[]>(() => {
    return lab.nodes.map((fixNode) => {
      const liveNode = snapshot?.nodes[fixNode.id];
      if (!liveNode) return fixNode;
      const mappedStatus: TopologyNodeFixture["status"] =
        liveNode.status === "failed"
          ? "failed"
          : liveNode.isBackpressured || liveNode.modeledUtilization >= 0.85
            ? "degraded"
            : liveNode.status;
      return {
        ...fixNode,
        status: mappedStatus,
        metrics: {
          rps: liveNode.processedCount,
          p95LatencyMs: Math.round(snapshot.metrics.p95LatencyMs),
          cpuPct: Math.round(liveNode.modeledUtilization * 100),
          queueDepth: liveNode.queueDepth,
          errorRatePct: Number((snapshot.metrics.errorRate * 100).toFixed(1)),
        },
      };
    });
  }, [lab.nodes, snapshot]);

  const fallback2DEdges = React.useMemo<readonly TopologyEdgeFixture[]>(() => {
    return lab.edges.map((fixEdge) => {
      const liveEdge = snapshot?.edges[fixEdge.id];
      if (!liveEdge) return fixEdge;
      return {
        ...fixEdge,
        status: !liveEdge.enabled
          ? "partitioned"
          : liveEdge.effectiveLatencyMultiplier > 1.2 || liveEdge.packetLossRate > 0
            ? "degraded"
            : "healthy",
      };
    });
  }, [lab.edges, snapshot]);

  const effectiveMode: ViewportMode =
    viewMode === "3d" && (!webglAvailable || webglFailed) ? "2d" : viewMode;

  const hoveredNode = adaptedScene.nodes.find((n) => n.id === hoveredNodeId);

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden rounded-md border border-border bg-background",
        className,
      )}
    >
      {/* Top Viewport Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/90 px-3 py-1.5 text-[11px]">
        {/* View Mode Switcher */}
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label={tBi(locale, "Chế độ hiển thị khung nhìn", "Viewport Display Mode")}
        >
          <Button
            type="button"
            size="sm"
            variant={effectiveMode === "3d" ? "default" : "ghost"}
            disabled={!webglAvailable || webglFailed}
            onClick={() => onViewModeChange("3d")}
            className="h-6 px-2 text-[11px]"
            title={
              !webglAvailable || webglFailed
                ? tBi(
                    locale,
                    "WebGL không khả dụng — đang dùng chế độ dự phòng 2D/Văn bản",
                    "WebGL unavailable — using 2D/Text fallback",
                  )
                : tBi(locale, "Góc nhìn 3D Isometric", "3D Isometric View")
            }
          >
            <Box className="mr-1 h-3 w-3" aria-hidden="true" />
            <span>3D</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={effectiveMode === "2d" ? "default" : "ghost"}
            onClick={() => onViewModeChange("2d")}
            className="h-6 px-2 text-[11px]"
          >
            <Grid2x2 className="mr-1 h-3 w-3" aria-hidden="true" />
            <span>2D</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={effectiveMode === "text" ? "default" : "ghost"}
            onClick={() => onViewModeChange("text")}
            className="h-6 px-2 text-[11px]"
          >
            <ListTree className="mr-1 h-3 w-3" aria-hidden="true" />
            <span>{tBi(locale, "Văn bản", "Text")}</span>
          </Button>

          {(!webglAvailable || webglFailed) && (
            <Badge variant="warning" className="ml-1 gap-1 text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{tBi(locale, "Dự phòng WebGL", "WebGL Fallback")}</span>
            </Badge>
          )}
        </div>

        {/* Camera Presets & Quality Controls */}
        <div className="flex flex-wrap items-center gap-1">
          {effectiveMode === "3d" && (
            <div className="flex items-center gap-1 border-r border-border pr-2 mr-1">
              <Button
                type="button"
                size="sm"
                variant={cameraPreset === "isometric" ? "secondary" : "ghost"}
                onClick={() => onCameraPresetChange("isometric")}
                className="h-6 px-2 text-[11px]"
                title={tBi(locale, "Góc nhìn Isometric (Phím 1)", "Isometric View (Key 1)")}
              >
                <Compass className="mr-1 h-3 w-3" aria-hidden="true" />
                <span>{tBi(locale, "Mặc định", "Isometric")}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={cameraPreset === "top_down" ? "secondary" : "ghost"}
                onClick={() => onCameraPresetChange("top_down")}
                className="h-6 px-2 text-[11px]"
                title={tBi(locale, "Góc nhìn từ trên xuống (Phím 2)", "Top-Down View (Key 2)")}
              >
                <Eye className="mr-1 h-3 w-3" aria-hidden="true" />
                <span>{tBi(locale, "Từ trên", "Top-Down")}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={cameraPreset === "fit" ? "secondary" : "ghost"}
                onClick={() => onCameraPresetChange("fit")}
                className="h-6 px-2 text-[11px]"
                title={tBi(locale, "Tập trung toàn cảnh (Phím F)", "Fit To Scene (Key F)")}
              >
                <Maximize2 className="mr-1 h-3 w-3" aria-hidden="true" />
                <span>{tBi(locale, "Tập trung", "Focus")}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onResetCamera}
                className="h-6 px-2 text-[11px]"
                aria-label={tBi(locale, "Đặt lại góc nhìn", "Reset Camera")}
                title={tBi(locale, "Đặt lại góc nhìn (Phím R)", "Reset Camera (Key R)")}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
              </Button>
            </div>
          )}

          <label className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Sparkles className="h-3 w-3 text-accent" aria-hidden="true" />
            <span className="sr-only">
              {tBi(locale, "Chất lượng đồ họa", "Graphics Quality")}
            </span>
            <select
              aria-label={tBi(locale, "Chất lượng đồ họa", "Graphics Quality")}
              value={quality}
              onChange={(e) => onQualityChange(e.target.value as GraphicsQuality)}
              className="h-6 rounded border border-border bg-surface-elevated px-1.5 text-[10px] text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            >
              <option value="low">{tBi(locale, "Thấp", "Low")}</option>
              <option value="balanced">{tBi(locale, "Cân bằng", "Balanced")}</option>
              <option value="high">{tBi(locale, "Cao", "High")}</option>
            </select>
          </label>

          <Button
            type="button"
            size="sm"
            variant={reducedMotion ? "secondary" : "ghost"}
            onClick={() => onReducedMotionChange(!reducedMotion)}
            className="h-6 px-2 text-[10px]"
            aria-pressed={reducedMotion}
            title={tBi(
              locale,
              "Bật/tắt chế độ giảm chuyển động",
              "Toggle reduced-motion mode",
            )}
          >
            <Focus className="mr-1 h-3 w-3" aria-hidden="true" />
            <span>
              {reducedMotion
                ? tBi(locale, "Chuyển động: Giảm", "Motion: Reduced")
                : tBi(locale, "Chuyển động: Đầy đủ", "Motion: Full")}
            </span>
          </Button>
        </div>
      </div>

      {/* Main Spatial Viewport Area */}
      <div className="relative flex-1 min-h-[340px]">
        {effectiveMode === "3d" && !mounted && (
          <div className="flex h-full min-h-[340px] w-full flex-col items-center justify-center gap-2 bg-[#060a14] text-xs text-slate-300">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
            <span>
              {tBi(locale, "Đang chuẩn bị khung cảnh 3D...", "Preparing 3D topology scene...")}
            </span>
          </div>
        )}
        {effectiveMode === "3d" && mounted && (
          <SceneErrorBoundary
            onError={() => setWebglFailed(true)}
            fallback={
              <TopologyCanvasPreview
                nodes={fallback2DNodes}
                edges={fallback2DEdges}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
                isPlaying={isPlaying}
                className="h-full border-0 rounded-none"
              />
            }
          >
            <LazyInfrastructureSceneCanvas
              nodes={adaptedScene.nodes}
              edges={adaptedScene.edges}
              regions={adaptedScene.regions}
              packetFrame={packetFrame}
              bounds={staticBounds}
              cameraPreset={cameraPreset}
              cameraResetNonce={cameraResetNonce}
              quality={quality}
              reducedMotion={reducedMotion}
              onSelectNode={onSelectNode}
              onHoverNode={onHoverNode}
              onContextLost={() => setWebglFailed(true)}
            />
          </SceneErrorBoundary>
        )}

        {effectiveMode === "2d" && (
          <TopologyCanvasPreview
            nodes={fallback2DNodes}
            edges={fallback2DEdges}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
            isPlaying={isPlaying}
            className="h-full border-0 rounded-none"
          />
        )}

        {effectiveMode === "text" && (
          <TextTopologyFallback
            nodes={adaptedScene.nodes}
            edges={adaptedScene.edges}
            onSelectNode={onSelectNode}
          />
        )}

        {/* Top-Right Hover Tooltip HUD */}
        {hoveredNode && effectiveMode === "3d" && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-md border border-border bg-surface/95 px-3 py-2 text-[11px] shadow-md backdrop-blur-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <span>{getNodeVisualToken(hoveredNode.visualState).glyph}</span>
              <span>{hoveredNode.label}</span>
            </div>
            <div className="mt-1 flex items-center gap-3 font-mono-tabular text-[10px] text-muted-foreground">
              <span>
                {tBi(locale, "Tải", "Util")}: {Math.round(hoveredNode.utilization * 100)}%
              </span>
              <span>
                {tBi(locale, "Hàng đợi", "Queue")}: {hoveredNode.queueDepth}/
                {hoveredNode.maxQueueDepth}
              </span>
              <span>OK: {hoveredNode.processedCount}</span>
            </div>
          </div>
        )}

        {/* Packet Sampling Transparency Notice */}
        {packetFrame.isSampled && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded border border-border bg-surface/90 px-2 py-1 font-mono-tabular text-[10px] text-muted-foreground">
            {tBi(
              locale,
              `Đang lấy mẫu gói tin trực quan (${packetFrame.renderedCount}/${packetFrame.totalActiveInEngine} hiển thị, bước ${packetFrame.samplingStride}x) · Telemetry chính xác`,
              `Visual packets sampled (${packetFrame.renderedCount}/${packetFrame.totalActiveInEngine} rendered, stride ${packetFrame.samplingStride}x) · Telemetry exact`,
            )}
          </div>
        )}
      </div>

      {/* Bottom Accessible Node Strip + Semantic State Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3 py-1.5">
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label={tBi(locale, "Các node Topology", "Topology Nodes")}
        >
          {adaptedScene.nodes.map((node) => {
            const token = getNodeVisualToken(node.visualState);
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onSelectNode(node.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  node.isSelected
                    ? "border-accent bg-accent-muted text-foreground font-semibold"
                    : "border-border bg-surface-elevated/60 text-muted-foreground hover:text-foreground hover:bg-surface-hover",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "font-mono-tabular text-[10px] font-bold",
                    node.visualState === "healthy" && "text-success",
                    node.visualState === "overloaded" && "text-warning",
                    node.visualState === "offline" && "text-danger",
                    node.visualState === "recovering" && "text-accent",
                  )}
                >
                  {token.glyph}
                </span>
                <span>{node.label}</span>
              </button>
            );
          })}
        </div>

        {/* Non-Color-Only Semantic Legend */}
        <div className="hidden items-center gap-2.5 font-mono-tabular text-[10px] text-muted-foreground xl:flex">
          <span className="text-success">✓ {tBi(locale, "Khỏe mạnh", "Healthy")}</span>
          <span className="text-warning">▲ {tBi(locale, "Quá tải", "Overloaded")}</span>
          <span className="text-danger">✕ {tBi(locale, "Ngoại tuyến", "Offline")}</span>
          <span className="text-accent">↻ {tBi(locale, "Đang phục hồi", "Recovering")}</span>
        </div>
      </div>
    </div>
  );
}
