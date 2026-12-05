"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Box,
  Compass,
  Eye,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  ArchitectureDocument,
  ArchitectureNodeKind,
  SavedArchitectureDto,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { getComponentCatalogItem } from "@/lib/playground/catalog";
import { serializeArchitectureDocument } from "@/lib/playground/serialization";
import { cn } from "@/lib/utils";
import { projectSchematicToWorld } from "@/scene/lib/topologyAdapter";
import { deriveNodeVisualState } from "@/scene/lib/visualSemantics";
import { detectWebGLSupport } from "@/scene/lib/webglSupport";
import { TextTopologyFallback } from "@/scene/TextTopologyFallback";
import type {
  SceneEdgeViewModel,
  SceneNodeViewModel,
  ViewportMode,
} from "@/scene/types";
import { useLocale } from "@/stores/localeStore";
import {
  PLAYGROUND_GUEST_DRAFT_KEY,
  usePlaygroundStore,
} from "@/stores/playgroundStore";
import {
  exportSvgElementToPng,
  Playground2DCanvas,
} from "./Playground2DCanvas";
import type { Playground3DCanvasHandle } from "./Playground3DCanvas";
import { PlaygroundComponentPalette } from "./PlaygroundComponentPalette";
import { PlaygroundConnectionInspector } from "./PlaygroundConnectionInspector";
import { PlaygroundEventLog } from "./PlaygroundEventLog";
import { PlaygroundMetricsPanel } from "./PlaygroundMetricsPanel";
import { PlaygroundNodeInspector } from "./PlaygroundNodeInspector";
import { PlaygroundPersistenceDrawer } from "./PlaygroundPersistenceDrawer";
import { PlaygroundToolbar } from "./PlaygroundToolbar";
import { PlaygroundValidationPanel } from "./PlaygroundValidationPanel";

function SceneLoadingBox(): React.JSX.Element {
  const locale = useLocale();
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#060a14] text-xs text-muted-foreground">
      <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 font-mono-tabular">
        <Box className="h-4 w-4 animate-pulse text-accent" aria-hidden="true" />
        <span>
          {tBi(
            locale,
            "Đang khởi tạo khung nhìn kiến trúc 3D...",
            "Initializing 3D Architecture Viewport...",
          )}
        </span>
      </div>
    </div>
  );
}

const LazyPlayground3DCanvas = dynamic(
  () => import("./Playground3DCanvas").then((mod) => mod.Playground3DCanvas),
  {
    ssr: false,
    loading: () => <SceneLoadingBox />,
  },
);

class Playground3DErrorBoundary extends React.Component<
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

type InspectorTab = "inspector" | "validation";
type TelemetryTab = "metrics" | "events";

function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function triggerTextDownload(text: string, filename: string): void {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDataUrlDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ArchitecturePlaygroundClient(): React.JSX.Element {
  const locale = useLocale();
  const store = usePlaygroundStore();
  const documentModel = store.history.present;

  const [mounted, setMounted] = React.useState(false);
  const [webglAvailable, setWebglAvailable] = React.useState(true);
  const [webglFailed, setWebglFailed] = React.useState(false);
  const [inspectorTab, setInspectorTab] = React.useState<InspectorTab>("inspector");
  const [telemetryTab, setTelemetryTab] = React.useState<TelemetryTab>("metrics");
  const [persistenceOpen, setPersistenceOpen] = React.useState(false);
  const [importModalOpen, setImportModalOpen] = React.useState(false);
  const [noticeMsg, setNoticeMsg] = React.useState<string | null>(null);

  const canvas3dRef = React.useRef<Playground3DCanvasHandle | null>(null);
  const svg2dRef = React.useRef<SVGSVGElement | null>(null);

  // Hydrate local draft + initialize simulation + check WebGL on mount
  React.useEffect(() => {
    setMounted(true);
    setWebglAvailable(detectWebGLSupport());
    store.hydrateGuestDraft();
    store.initSimulation();

    // Handle URL query shortcuts (?template=..., ?archId=...)
    const params = new URLSearchParams(window.location.search);
    const tpl = params.get("template");
    if (tpl) {
      store.loadTemplate(tpl);
    }
    const archId = params.get("archId");
    if (archId) {
      void fetch(`/api/v1/architectures/${encodeURIComponent(archId)}`)
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { architecture?: SavedArchitectureDto };
          if (data.architecture) {
            store.loadSavedArchitecture(data.architecture);
          }
        })
        .catch(() => {
          // Ignore unauthenticated or offline fetch
        });
    }

    return () => {
      store.disposeSimulation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Multi-tab guest draft synchronization notice
  React.useEffect(() => {
    const onStorage = (ev: StorageEvent): void => {
      if (ev.key === PLAYGROUND_GUEST_DRAFT_KEY && ev.newValue) {
        setNoticeMsg(
          tBi(
            locale,
            "Phát hiện bản nháp mới hơn từ tab khác.",
            "Updated draft detected in another browser tab.",
          ),
        );
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [locale]);

  // Global editor keyboard shortcuts (ignored while typing inside inputs)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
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

      const mod = e.metaKey || e.ctrlKey;
      const s = usePlaygroundStore.getState();

      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          s.redo();
        } else {
          s.undo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (s.selectedNodeIds.length > 0) {
          s.dispatchCommand({
            type: "DUPLICATE_NODES",
            nodeIds: s.selectedNodeIds,
            snapToGrid: s.snapToGrid,
          });
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (s.selectedNodeIds.length > 0) {
          s.dispatchCommand({
            type: "CREATE_GROUP",
            kind: e.shiftKey ? "region" : "cluster",
            label: e.shiftKey ? "Region" : "Cluster",
            memberNodeIds: s.selectedNodeIds,
          });
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "a") {
        e.preventDefault();
        s.selectNodes(s.history.present.nodes.map((n) => n.id));
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (s.selectedConnectionId) {
          e.preventDefault();
          s.dispatchCommand({
            type: "REMOVE_CONNECTIONS",
            connectionIds: [s.selectedConnectionId],
          });
        } else if (s.selectedNodeIds.length > 0) {
          e.preventDefault();
          s.dispatchCommand({
            type: "REMOVE_NODES",
            nodeIds: s.selectedNodeIds,
          });
        }
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        s.togglePlay();
        return;
      }
      if (e.key.toLowerCase() === "c" && !mod) {
        s.setEditorTool(s.editorTool === "connect" ? "select" : "connect");
        return;
      }
      if (e.key.toLowerCase() === "g" && !mod) {
        s.setSnapToGrid(!s.snapToGrid);
        return;
      }
      if (e.key.toLowerCase() === "l" && !mod) {
        s.dispatchCommand({ type: "AUTO_LAYOUT", snapToGrid: s.snapToGrid });
        return;
      }
      if (e.key === "Escape") {
        s.setEditorTool("select");
        s.setConnectSourceNodeId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const effectiveViewMode: ViewportMode =
    store.viewMode === "3d" && (!webglAvailable || webglFailed)
      ? "2d"
      : store.viewMode;

  const primarySelectedNode = React.useMemo(() => {
    if (store.selectedNodeIds.length === 0) return null;
    const id = store.selectedNodeIds[0];
    return documentModel.nodes.find((n) => n.id === id) ?? null;
  }, [documentModel.nodes, store.selectedNodeIds]);

  const selectedConnection = React.useMemo(() => {
    if (!store.selectedConnectionId) return null;
    return (
      documentModel.connections.find(
        (c) => c.id === store.selectedConnectionId,
      ) ?? null
    );
  }, [documentModel.connections, store.selectedConnectionId]);

  const selectedConnectionEndpoints = React.useMemo(() => {
    if (!selectedConnection) return { source: null, target: null };
    return {
      source:
        documentModel.nodes.find((n) => n.id === selectedConnection.sourceId) ??
        null,
      target:
        documentModel.nodes.find((n) => n.id === selectedConnection.targetId) ??
        null,
    };
  }, [documentModel.nodes, selectedConnection]);

  const textFallbackModel = React.useMemo(() => {
    if (effectiveViewMode !== "text") {
      return { nodes: [] as SceneNodeViewModel[], edges: [] as SceneEdgeViewModel[] };
    }
    const posMap = new Map<string, readonly [number, number, number]>();
    const selectedSet = new Set(store.selectedNodeIds);
    const nodes: SceneNodeViewModel[] = documentModel.nodes.map((n, idx) => {
      const pos = projectSchematicToWorld(
        n.position?.x ?? 18 + (idx % 5) * 16,
        n.position?.y ?? 24 + Math.floor(idx / 5) * 20,
      );
      posMap.set(n.id, pos);
      const live = store.snapshot?.nodes[n.id];
      const cat = getComponentCatalogItem(n.kind);
      return {
        id: n.id,
        kind: cat.sceneKind,
        label: n.label,
        position: pos,
        status: live?.status ?? "healthy",
        visualState: live ? deriveNodeVisualState(live, false) : "healthy",
        utilization: live?.modeledUtilization ?? 0,
        queueDepth: live?.queueDepth ?? 0,
        maxQueueDepth: live?.maxQueueDepth ?? n.config?.maxQueueDepth ?? 64,
        activeRequests: live?.activeRequests ?? 0,
        maxConcurrency: live?.maxConcurrency ?? n.config?.maxConcurrency ?? 1,
        processedCount: live?.processedCount ?? 0,
        rejectedCount: live?.rejectedCount ?? 0,
        failedCount: live?.failedCount ?? 0,
        isBackpressured: live?.isBackpressured ?? false,
        isSelected: selectedSet.has(n.id),
        isHovered: store.hoveredNodeId === n.id,
        isConnectedToSelected: false,
      };
    });

    const edges: SceneEdgeViewModel[] = [];
    for (const c of documentModel.connections) {
      const from = posMap.get(c.sourceId);
      const to = posMap.get(c.targetId);
      if (!from || !to) continue;
      const live = store.snapshot?.edges[c.id];
      edges.push({
        id: c.id,
        sourceId: c.sourceId,
        targetId: c.targetId,
        from,
        to,
        enabled: live ? live.enabled : (c.enabled ?? true),
        inFlightCount: live?.inFlightCount ?? 0,
        packetLossRate: live?.packetLossRate ?? c.packetLossRate ?? 0,
        latencyMultiplier: live?.effectiveLatencyMultiplier ?? 1,
        isHighlighted: c.id === store.selectedConnectionId,
        isDegraded:
          (live?.effectiveLatencyMultiplier ?? 1) > 1.2 ||
          (live?.packetLossRate ?? c.packetLossRate ?? 0) > 0,
        isPartitioned: live ? !live.enabled : c.enabled === false,
      });
    }
    return { nodes, edges };
  }, [
    effectiveViewMode,
    documentModel,
    store.snapshot,
    store.selectedNodeIds,
    store.hoveredNodeId,
    store.selectedConnectionId,
  ]);

  const handleAddComponent = React.useCallback(
    (kind: ArchitectureNodeKind, xPct?: number, yPct?: number): void => {
      const s = usePlaygroundStore.getState();
      s.dispatchCommand({
        type: "ADD_NODE",
        kind,
        ...(xPct !== undefined && yPct !== undefined
          ? { position: { x: xPct, y: yPct } }
          : {}),
        snapToGrid: s.snapToGrid,
      });
    },
    [],
  );

  const handleCreateGroup = React.useCallback(
    (kind: "region" | "cluster"): void => {
      const s = usePlaygroundStore.getState();
      if (s.selectedNodeIds.length === 0) return;
      const doc = s.history.present;
      const count = (doc.groups ?? []).length + 1;
      s.dispatchCommand({
        type: "CREATE_GROUP",
        kind,
        label:
          kind === "region"
            ? tBi(locale, `Vùng Region ${count}`, `Region ${count}`)
            : tBi(locale, `Cụm Cluster ${count}`, `Cluster ${count}`),
        memberNodeIds: s.selectedNodeIds,
      });
    },
    [locale],
  );

  const handleSelectTemplateCallback = React.useCallback((id: string): void => {
    usePlaygroundStore.getState().loadTemplate(id);
  }, []);

  const handleExportJson = (): void => {
    const json = serializeArchitectureDocument(documentModel, {
      title: store.activeTitle,
      description: store.activeDescription,
    });
    const safeSlug =
      store.activeTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "architecture";
    triggerTextDownload(json, `${safeSlug}.systemverse.json`);
  };

  const handleExportPng = (): void => {
    const safeSlug =
      store.activeTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "architecture";
    if (effectiveViewMode === "3d") {
      const dataUrl = canvas3dRef.current?.capturePng();
      if (dataUrl) {
        triggerDataUrlDownload(dataUrl, `${safeSlug}-3d.png`);
      }
      return;
    }
    if (effectiveViewMode === "2d" && svg2dRef.current) {
      exportSvgElementToPng(svg2dRef.current, `${safeSlug}-2d.png`);
    }
  };

  const handleAssignGroupMember = (
    groupId: string,
    nodeId: string,
    member: boolean,
  ): void => {
    const group = (documentModel.groups ?? []).find((g) => g.id === groupId);
    if (!group) return;
    const nextMembers = member
      ? Array.from(new Set([...group.memberNodeIds, nodeId]))
      : group.memberNodeIds.filter((id) => id !== nodeId);
    store.dispatchCommand({
      type: "UPDATE_GROUP",
      groupId,
      patch: { memberNodeIds: nextMembers },
    });
  };

  const handleImportDocument = (
    doc: ArchitectureDocument,
    notes: ReadonlyArray<string>,
  ): void => {
    store.dispatchCommand({
      type: "REPLACE_DOCUMENT",
      document: doc,
      labelVi: "Nhập kiến trúc JSON",
      labelEn: "Import JSON architecture",
    });
    if (notes.length > 0) {
      setNoticeMsg(notes.join(" "));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Workspace Header + Toolbar */}
      <PlaygroundToolbar
        status={store.status}
        speed={store.speed}
        seed={store.seed}
        viewMode={effectiveViewMode}
        editorTool={store.editorTool}
        snapToGrid={store.snapToGrid}
        canUndo={store.canUndo()}
        canRedo={store.canRedo()}
        selectedCount={
          store.selectedNodeIds.length + (store.selectedConnectionId ? 1 : 0)
        }
        validForSimulation={store.validation.validForSimulation}
        errorCount={store.validation.errors.length}
        autosaveStatus={store.autosaveStatus}
        isDirty={store.isDirty}
        activeTitle={store.activeTitle}
        onTitleChange={(title) => store.setActiveMeta({ title })}
        onPlay={() => store.play()}
        onPause={() => store.pause()}
        onStepMs={(ms) => store.stepMs(ms)}
        onStepEvent={() => store.stepEvents(1)}
        onResetSim={() => store.resetSimulation()}
        onSpeedChange={(speed) => store.setSpeed(speed)}
        onSeedChange={(seed) => store.setSeed(seed)}
        onViewModeChange={(mode) => store.setViewMode(mode)}
        onEditorToolChange={(tool) => store.setEditorTool(tool)}
        onToggleSnapToGrid={() => store.setSnapToGrid(!store.snapToGrid)}
        onAutoLayout={() =>
          store.dispatchCommand({
            type: "AUTO_LAYOUT",
            snapToGrid: store.snapToGrid,
          })
        }
        onUndo={() => store.undo()}
        onRedo={() => store.redo()}
        onDuplicateSelected={() => {
          if (store.selectedNodeIds.length > 0) {
            store.dispatchCommand({
              type: "DUPLICATE_NODES",
              nodeIds: store.selectedNodeIds,
              snapToGrid: store.snapToGrid,
            });
          }
        }}
        onDeleteSelected={() => {
          if (store.selectedConnectionId) {
            store.dispatchCommand({
              type: "REMOVE_CONNECTIONS",
              connectionIds: [store.selectedConnectionId],
            });
          } else if (store.selectedNodeIds.length > 0) {
            store.dispatchCommand({
              type: "REMOVE_NODES",
              nodeIds: store.selectedNodeIds,
            });
          }
        }}
        onGroupSelected={(kind) => handleCreateGroup(kind)}
        onSelectTemplate={(templateId) => store.loadTemplate(templateId)}
        onResetArchitecture={() => store.resetArchitecture()}
        onExportJson={handleExportJson}
        onOpenImport={() => setImportModalOpen(true)}
        onExportPng={handleExportPng}
        onTogglePersistenceDrawer={() => setPersistenceOpen((v) => !v)}
      />

      {/* Alert Banners (Validation block / Editor error / Multi-tab notice) */}
      {(store.lastEditorError || store.lastSimError || noticeMsg) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs text-foreground">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            <span>{store.lastEditorError ?? store.lastSimError ?? noticeMsg}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px]"
            onClick={() => setNoticeMsg(null)}
          >
            {tBi(locale, "Đóng", "Dismiss")}
          </Button>
        </div>
      )}

      {/* Main 3-Column Interactive Editor Grid */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Component Palette */}
        <aside
          aria-label={tBi(locale, "Bảng thành phần", "Component Palette")}
          className="lg:col-span-3 xl:col-span-2 rounded-md border border-border bg-surface p-2.5 lg:max-h-[640px] lg:overflow-y-auto"
        >
          <PlaygroundComponentPalette
            selectedCount={store.selectedNodeIds.length}
            onAddComponent={handleAddComponent}
            onCreateGroup={handleCreateGroup}
            onSelectTemplate={handleSelectTemplateCallback}
          />
        </aside>

        {/* Center: 3D / 2D / Text Interactive Viewport */}
        <section
          aria-label={tBi(locale, "Khung nhìn kiến trúc", "Architecture Viewport")}
          className="lg:col-span-5 xl:col-span-6 flex flex-col overflow-hidden rounded-md border border-border bg-background min-h-[480px] lg:h-[640px]"
        >
          {/* Sub-bar with 3D camera controls & live status */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/90 px-3 py-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <Badge variant={store.validation.validForSimulation ? "success" : "danger"}>
                {store.validation.validForSimulation
                  ? tBi(locale, "Sẵn sàng Mô phỏng", "Sim Ready")
                  : tBi(
                      locale,
                      `${store.validation.errors.length} Lỗi Topology`,
                      `${store.validation.errors.length} Topology Error(s)`,
                    )}
              </Badge>
              {store.snapshot && (
                <span className="font-mono-tabular text-muted-foreground">
                  T+{(store.snapshot.simTimeMs / 1000).toFixed(2)}s ·{" "}
                  {store.snapshot.metrics.totalRequests}{" "}
                  {tBi(locale, "req", "reqs")}
                </span>
              )}
              {(!webglAvailable || webglFailed) && store.viewMode === "3d" && (
                <Badge variant="warning" className="text-[10px]">
                  {tBi(locale, "Dự phòng 2D (WebGL)", "2D Fallback")}
                </Badge>
              )}
            </div>

            {effectiveViewMode === "3d" && (
              <div className="flex flex-wrap items-center gap-1">
                <div
                  role="group"
                  aria-label={tBi(locale, "Chất lượng đồ họa 3D", "3D Graphics Quality")}
                  className="mr-1 inline-flex items-center rounded border border-border bg-background/60 p-0.5"
                >
                  {(["low", "balanced", "high"] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => store.setGraphicsQuality(q)}
                      aria-pressed={store.graphicsQuality === q}
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-medium capitalize transition-colors",
                        store.graphicsQuality === q
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {q === "low"
                        ? tBi(locale, "Thấp", "Low")
                        : q === "balanced"
                          ? tBi(locale, "Vừa", "Med")
                          : tBi(locale, "Cao", "High")}
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={store.cameraPreset === "isometric" ? "secondary" : "ghost"}
                  onClick={() => store.setCameraPreset("isometric")}
                  className="h-6 px-2 text-[10px]"
                >
                  <Compass className="mr-1 h-3 w-3" aria-hidden="true" />
                  Iso
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={store.cameraPreset === "top_down" ? "secondary" : "ghost"}
                  onClick={() => store.setCameraPreset("top_down")}
                  className="h-6 px-2 text-[10px]"
                >
                  <Eye className="mr-1 h-3 w-3" aria-hidden="true" />
                  Top
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={store.cameraPreset === "fit" ? "secondary" : "ghost"}
                  onClick={() => store.setCameraPreset("fit")}
                  className="h-6 px-2 text-[10px]"
                >
                  <Maximize2 className="mr-1 h-3 w-3" aria-hidden="true" />
                  Fit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => store.triggerResetCamera()}
                  className="h-6 px-1.5 text-[10px]"
                  aria-label={tBi(locale, "Đặt lại camera", "Reset camera")}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>

          <div
            className="relative flex-1 min-h-0"
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/x-systemverse-component")) {
                e.preventDefault();
              }
            }}
            onDrop={(e) => {
              const raw = e.dataTransfer.getData("application/x-systemverse-component");
              if (!raw) return;
              e.preventDefault();
              try {
                const parsed = JSON.parse(raw) as { kind?: ArchitectureNodeKind };
                if (parsed.kind) {
                  handleAddComponent(parsed.kind, 50, 50);
                }
              } catch {
                // ignore malformed drag payload
              }
            }}
          >
            {effectiveViewMode === "3d" && !mounted && (
              <div className="flex h-full min-h-[420px] items-center justify-center bg-[#060a14] text-xs text-slate-300">
                <span className="animate-pulse">
                  {tBi(locale, "Đang tải khung cảnh 3D Playground...", "Loading 3D Playground...")}
                </span>
              </div>
            )}
            {effectiveViewMode === "3d" && mounted && (
              <Playground3DErrorBoundary
                onError={() => setWebglFailed(true)}
                fallback={
                  <Playground2DCanvas
                    document={documentModel}
                    snapshot={store.snapshot}
                    selectedNodeIds={store.selectedNodeIds}
                    selectedConnectionId={store.selectedConnectionId}
                    editorTool={store.editorTool}
                    connectSourceNodeId={store.connectSourceNodeId}
                    snapToGrid={store.snapToGrid}
                    inspectedTraceId={store.inspectedTraceId}
                    svgRef={svg2dRef}
                    onSelectNodes={(ids) => store.selectNodes(ids)}
                    onToggleSelectNode={(id, multi) => store.toggleSelectNode(id, multi)}
                    onSelectConnection={(id) => store.selectConnection(id)}
                    onMoveNodes={(positions) =>
                      store.dispatchCommand({
                        type: "MOVE_NODES",
                        positions,
                        snapToGrid: store.snapToGrid,
                      })
                    }
                    onConnectNodes={(sourceId, targetId) =>
                      store.dispatchCommand({
                        type: "ADD_CONNECTION",
                        sourceId,
                        targetId,
                      })
                    }
                    onSetConnectSource={(id) => store.setConnectSourceNodeId(id)}
                    onDropNewComponent={(kind, x, y) => handleAddComponent(kind, x, y)}
                  />
                }
              >
                <LazyPlayground3DCanvas
                  ref={canvas3dRef}
                  document={documentModel}
                  snapshot={store.snapshot}
                  selectedNodeIds={store.selectedNodeIds}
                  selectedConnectionId={store.selectedConnectionId}
                  hoveredNodeId={store.hoveredNodeId}
                  inspectedTraceId={store.inspectedTraceId}
                  snapToGrid={store.snapToGrid}
                  cameraPreset={store.cameraPreset}
                  cameraResetNonce={store.cameraResetNonce}
                  quality={store.graphicsQuality}
                  reducedMotion={store.reducedMotion}
                  onSelectNode={(id, multi) => {
                    if (store.editorTool === "connect") {
                      if (!store.connectSourceNodeId) {
                        store.setConnectSourceNodeId(id);
                      } else if (store.connectSourceNodeId !== id) {
                        store.dispatchCommand({
                          type: "ADD_CONNECTION",
                          sourceId: store.connectSourceNodeId,
                          targetId: id,
                        });
                        store.setConnectSourceNodeId(null);
                      } else {
                        store.setConnectSourceNodeId(null);
                      }
                    } else {
                      store.toggleSelectNode(id, multi);
                    }
                  }}
                  onSelectConnection={(id) => store.selectConnection(id)}
                  onHoverNode={(id) => store.hoverNode(id)}
                  onMoveNode={(nodeId, x, y) =>
                    store.dispatchCommand({
                      type: "MOVE_NODES",
                      positions: { [nodeId]: { x, y } },
                      snapToGrid: store.snapToGrid,
                    })
                  }
                  onContextLost={() => setWebglFailed(true)}
                />
              </Playground3DErrorBoundary>
            )}

            {effectiveViewMode === "2d" && (
              <Playground2DCanvas
                document={documentModel}
                snapshot={store.snapshot}
                selectedNodeIds={store.selectedNodeIds}
                selectedConnectionId={store.selectedConnectionId}
                editorTool={store.editorTool}
                connectSourceNodeId={store.connectSourceNodeId}
                snapToGrid={store.snapToGrid}
                inspectedTraceId={store.inspectedTraceId}
                svgRef={svg2dRef}
                onSelectNodes={(ids) => store.selectNodes(ids)}
                onToggleSelectNode={(id, multi) => store.toggleSelectNode(id, multi)}
                onSelectConnection={(id) => store.selectConnection(id)}
                onMoveNodes={(positions) =>
                  store.dispatchCommand({
                    type: "MOVE_NODES",
                    positions,
                    snapToGrid: store.snapToGrid,
                  })
                }
                onConnectNodes={(sourceId, targetId) =>
                  store.dispatchCommand({
                    type: "ADD_CONNECTION",
                    sourceId,
                    targetId,
                  })
                }
                onSetConnectSource={(id) => store.setConnectSourceNodeId(id)}
                onDropNewComponent={(kind, x, y) => handleAddComponent(kind, x, y)}
              />
            )}

            {effectiveViewMode === "text" && (
              <TextTopologyFallback
                nodes={textFallbackModel.nodes}
                edges={textFallbackModel.edges}
                onSelectNode={(id) => store.selectNodes([id])}
              />
            )}

            {store.editorTool === "connect" && (
              <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-accent/50 bg-surface/95 px-2.5 py-1 text-[11px] text-foreground shadow">
                {store.connectSourceNodeId
                  ? tBi(
                      locale,
                      `Đang nối từ "${store.connectSourceNodeId}" -> chọn node đích (Esc để hủy)`,
                      `Connecting from "${store.connectSourceNodeId}" -> select target node (Esc to cancel)`,
                    )
                  : tBi(
                      locale,
                      "Chế độ Nối: chọn node nguồn rồi chọn node đích",
                      "Connect Mode: click source node then target node",
                    )}
              </div>
            )}
          </div>
        </section>

        {/* Right: Node / Connection Inspector & Validation Tabs */}
        <aside
          aria-label={tBi(locale, "Trình kiểm tra & Xác thực", "Inspector & Validation")}
          className="lg:col-span-4 flex flex-col overflow-hidden rounded-md border border-border bg-surface lg:h-[640px]"
        >
          <div className="flex items-center border-b border-border bg-surface-elevated/60 p-1 gap-1">
            <button
              type="button"
              onClick={() => setInspectorTab("inspector")}
              className={cn(
                "flex-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors",
                inspectorTab === "inspector"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {selectedConnection
                ? tBi(locale, "Kết nối", "Connection")
                : tBi(locale, "Thuộc tính Node", "Node Inspector")}
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab("validation")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors",
                inspectorTab === "validation"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{tBi(locale, "Kiểm tra", "Validation")}</span>
              {store.validation.errors.length > 0 ? (
                <Badge variant="danger" className="text-[10px]">
                  {store.validation.errors.length}
                </Badge>
              ) : store.validation.suggestions.length > 0 ? (
                <Badge variant="warning" className="text-[10px]">
                  {store.validation.suggestions.length}
                </Badge>
              ) : null}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {inspectorTab === "inspector" ? (
              selectedConnection ? (
                <PlaygroundConnectionInspector
                  connection={selectedConnection}
                  sourceNode={selectedConnectionEndpoints.source}
                  targetNode={selectedConnectionEndpoints.target}
                  edgeSnapshot={store.snapshot?.edges[selectedConnection.id] ?? null}
                  onUpdateConnection={(connectionId, patch) =>
                    store.dispatchCommand({
                      type: "UPDATE_CONNECTION",
                      connectionId,
                      patch,
                    })
                  }
                  onDeleteConnection={(connectionId) =>
                    store.dispatchCommand({
                      type: "REMOVE_CONNECTIONS",
                      connectionIds: [connectionId],
                    })
                  }
                />
              ) : (
                <PlaygroundNodeInspector
                  node={primarySelectedNode}
                  allNodes={documentModel.nodes}
                  outgoingConnections={
                    primarySelectedNode
                      ? documentModel.connections.filter(
                          (c) => c.sourceId === primarySelectedNode.id,
                        )
                      : []
                  }
                  groups={documentModel.groups ?? []}
                  nodeSnapshot={
                    primarySelectedNode
                      ? (store.snapshot?.nodes[primarySelectedNode.id] ?? null)
                      : null
                  }
                  simInitialized={store.simInitialized}
                  selectedCount={store.selectedNodeIds.length}
                  onUpdateNode={(nodeId, patch) =>
                    store.dispatchCommand({
                      type: "UPDATE_NODE",
                      nodeId,
                      label: patch.label,
                      configPatch: patch.configPatch,
                    })
                  }
                  onDuplicateNode={(nodeId) =>
                    store.dispatchCommand({
                      type: "DUPLICATE_NODES",
                      nodeIds: [nodeId],
                      snapToGrid: store.snapToGrid,
                    })
                  }
                  onDeleteNode={(nodeId) =>
                    store.dispatchCommand({
                      type: "REMOVE_NODES",
                      nodeIds: [nodeId],
                    })
                  }
                  onAssignGroupMember={handleAssignGroupMember}
                  onDeleteGroup={(groupId) =>
                    store.dispatchCommand({ type: "DELETE_GROUP", groupId })
                  }
                  onInjectFault={(action) => store.injectFault(action)}
                />
              )
            ) : (
              <PlaygroundValidationPanel
                report={store.validation}
                onFocusIssue={(nodeIds, edgeIds) => {
                  if (nodeIds.length > 0) {
                    store.selectNodes(nodeIds);
                  } else if (edgeIds[0]) {
                    store.selectConnection(edgeIds[0]);
                  }
                }}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Bottom: Live Metrics / Traces / Baseline Compare + Event Log */}
      <div className="rounded-md border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-1.5">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant={telemetryTab === "metrics" ? "default" : "ghost"}
              onClick={() => setTelemetryTab("metrics")}
              className="h-7 px-2.5 text-xs"
            >
              <Activity className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {tBi(
                locale,
                "Số liệu, Trace & So sánh Baseline",
                "Metrics, Traces & Baseline Compare",
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={telemetryTab === "events" ? "default" : "ghost"}
              onClick={() => setTelemetryTab("events")}
              className="h-7 px-2.5 text-xs"
            >
              <Terminal className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {tBi(locale, "Nhật ký Sự kiện", "Event Log")} ({store.eventLog.length})
            </Button>
          </div>
          <span className="font-mono-tabular text-[10px] text-muted-foreground">
            {tBi(
              locale,
              "Mọi chỉ số được tính trực tiếp từ DES Engine · Phím tắt: Space (Chạy/Dừng), C (Nối), G (Lưới), L (Bố cục), Ctrl/Cmd+Z (Hoàn tác)",
              "All metrics computed live by DES Engine · Shortcuts: Space (Play/Pause), C (Connect), G (Grid), L (Layout), Ctrl/Cmd+Z (Undo)",
            )}
          </span>
        </div>

        <div className="p-3">
          {telemetryTab === "metrics" ? (
            <PlaygroundMetricsPanel
              document={documentModel}
              snapshot={store.snapshot}
              metricsHistory={store.metricsHistory}
              inspectedTraceId={store.inspectedTraceId}
              baseline={store.baseline}
              currentComparison={store.currentComparison}
              validForSimulation={store.validation.validForSimulation}
              onInspectTrace={(id) => store.inspectTrace(id)}
              onSelectNode={(id) => store.selectNodes([id])}
              onCaptureBaseline={() => store.captureBaseline()}
              onCompareBaseline={() => store.compareWithBaseline()}
              onClearBaseline={() => store.clearBaseline()}
            />
          ) : (
            <PlaygroundEventLog
              events={store.eventLog}
              droppedEventsCount={store.droppedEventsCount}
              onSelectNode={(id) => store.selectNodes([id])}
              onInspectTrace={(reqId) => {
                store.inspectTrace(reqId);
                setTelemetryTab("metrics");
              }}
            />
          )}
        </div>
      </div>

      {/* Persistence, Cloud Save, Version History, Share Links & Untrusted JSON Import */}
      <PlaygroundPersistenceDrawer
        open={persistenceOpen}
        document={documentModel}
        activeArchId={store.activeArchId}
        activeTitle={store.activeTitle}
        activeDescription={store.activeDescription}
        activeVisibility={store.activeVisibility}
        serverVersion={store.serverVersion}
        isDirty={store.isDirty}
        autosaveEnabled={store.autosaveEnabled}
        autosaveStatus={store.autosaveStatus}
        conflictServerVersion={store.conflictServerVersion}
        lastSavedAtIso={store.lastSavedAtIso}
        importModalOpen={importModalOpen}
        onClose={() => setPersistenceOpen(false)}
        onCloseImportModal={() => setImportModalOpen(false)}
        onMetaChange={(patch) => store.setActiveMeta(patch)}
        onLoadArchitecture={(arch) => store.loadSavedArchitecture(arch)}
        onMarkSaved={(arch) => store.markCloudSaved(arch)}
        onClearBinding={() => store.clearCloudBinding()}
        onClearGuestDraft={() => store.clearGuestDraft()}
        onToggleAutosave={(enabled) => store.setAutosaveEnabled(enabled)}
        onSetAutosaveState={(patch) => store.setAutosaveState(patch)}
        onImportDocument={handleImportDocument}
      />
    </div>
  );
}
