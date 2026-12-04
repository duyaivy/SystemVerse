"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Box,
  ExternalLink,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Terminal,
} from "lucide-react";
import type {
  ArchitectureVariant,
  CaseStudyFailureScenario,
  TrafficProfile,
} from "@/content/schemas/caseStudy";
import type { FaultAction, SimulationSnapshot } from "@/engine/types";
import { tBi } from "@/lib/i18n";
import {
  applyTrafficAndFaults,
  resolveFaultRulesForDocument,
} from "@/lib/caseStudies/simulator";
import { getComponentCatalogItem } from "@/lib/playground/catalog";
import {
  analyzeBottlenecksAndPropagation,
  compileArchitectureToSimulationConfig,
} from "@/lib/playground/compiler";
import { Playground2DCanvas } from "@/components/playground/Playground2DCanvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  PLAYGROUND_GUEST_DRAFT_KEY,
  type PlaygroundGuestDraftPayload,
} from "@/stores/playgroundStore";
import { SimulationWorkerClient } from "@/workers/client";
import type { WorkerEvent } from "@/workers/protocol";
import { SimulationWorkerController } from "@/workers/simulationWorkerCore";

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
  () =>
    import("@/components/playground/Playground3DCanvas").then(
      (mod) => mod.Playground3DCanvas,
    ),
  {
    ssr: false,
    loading: () => <SceneLoadingBox />,
  },
);

class Topology3DErrorBoundary extends React.Component<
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

export interface CaseStudyTopologyExplorerProps {
  readonly caseStudySlug: string;
  readonly variants: ReadonlyArray<ArchitectureVariant>;
  readonly failureScenarios: ReadonlyArray<CaseStudyFailureScenario>;
  readonly trafficProfile: TrafficProfile;
  readonly defaultSeed: number;
}

export function CaseStudyTopologyExplorer({
  caseStudySlug,
  variants,
  failureScenarios,
  trafficProfile,
  defaultSeed,
}: CaseStudyTopologyExplorerProps): React.JSX.Element {
  const locale = useLocale();
  const router = useRouter();

  const [selectedVariantId, setSelectedVariantId] = React.useState<string>(
    variants[0]?.id ?? "baseline",
  );
  const [viewMode, setViewMode] = React.useState<ViewportMode>("3d");
  const [mounted, setMounted] = React.useState(false);
  const [webglAvailable, setWebglAvailable] = React.useState(true);
  const [webglFailed, setWebglFailed] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [snapshot, setSnapshot] = React.useState<SimulationSnapshot | null>(
    null,
  );
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(
    null,
  );
  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null);
  const [cameraResetNonce, setCameraResetNonce] = React.useState(0);
  const [activeScenarioId, setActiveScenarioId] = React.useState<string | null>(
    null,
  );

  const activeVariant = React.useMemo(
    () => variants.find((v) => v.id === selectedVariantId) ?? variants[0]!,
    [variants, selectedVariantId],
  );

  const preparedDoc = React.useMemo(() => {
    const scenario = failureScenarios.find((s) => s.id === activeScenarioId);
    return applyTrafficAndFaults(
      activeVariant.document,
      trafficProfile,
      scenario?.faults,
    );
  }, [activeVariant.document, trafficProfile, failureScenarios, activeScenarioId]);

  const workerRef = React.useRef<{
    init: (doc: typeof preparedDoc) => void;
    stepMs: (ms: number) => void;
    injectFault: (action: FaultAction, faultId?: string) => void;
    dispose: () => void;
  } | null>(null);
  const isPlayingRef = React.useRef(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  React.useEffect(() => {
    setMounted(true);
    setWebglAvailable(detectWebGLSupport());
    setReducedMotion(prefersReducedMotion());
  }, []);

  React.useEffect(() => {
    let disposed = false;
    let seq = 1;

    const handleEvent = (ev: WorkerEvent) => {
      if (disposed) return;
      if (ev.type === "READY") {
        setSnapshot(ev.snapshot);
      } else if (ev.type === "SNAPSHOT_BATCH") {
        setSnapshot(ev.snapshot);
        if (isPlayingRef.current) {
          timerRef.current = setTimeout(() => {
            if (!disposed && isPlayingRef.current) {
              workerRef.current?.stepMs(60);
            }
          }, 50);
        }
      }
    };

    let disposeInner: () => void;
    let stepFn: (ms: number) => void;
    let initFn: (doc: typeof preparedDoc) => void;
    let faultFn: (action: FaultAction, faultId?: string) => void;

    if (typeof window !== "undefined" && typeof Worker !== "undefined") {
      try {
        const client = new SimulationWorkerClient();
        client.subscribe(handleEvent);
        initFn = (doc) => {
          const compiled = compileArchitectureToSimulationConfig(doc, {
            seed: defaultSeed,
          });
          client.init(compiled.config);
        };
        stepFn = (ms) => client.stepMs(ms);
        faultFn = (action, faultId) => client.injectFault(action, faultId);
        disposeInner = () => client.dispose();
      } catch {
        const controller = new SimulationWorkerController(handleEvent);
        initFn = (doc) => {
          const compiled = compileArchitectureToSimulationConfig(doc, {
            seed: defaultSeed,
          });
          controller.handleCommand({
            type: "INIT",
            requestId: `cs-${seq++}`,
            config: compiled.config,
          });
        };
        stepFn = (ms) =>
          controller.handleCommand({
            type: "STEP_MS",
            requestId: `cs-${seq++}`,
            deltaMs: ms,
          });
        faultFn = (action, faultId) =>
          controller.handleCommand({
            type: "INJECT_FAULT",
            requestId: `cs-${seq++}`,
            action,
            faultId,
          });
        disposeInner = () => controller.dispose();
      }
    } else {
      const controller = new SimulationWorkerController(handleEvent);
      initFn = (doc) => {
        const compiled = compileArchitectureToSimulationConfig(doc, {
          seed: defaultSeed,
        });
        controller.handleCommand({
          type: "INIT",
          requestId: `cs-${seq++}`,
          config: compiled.config,
        });
      };
      stepFn = (ms) =>
        controller.handleCommand({
          type: "STEP_MS",
          requestId: `cs-${seq++}`,
          deltaMs: ms,
        });
      faultFn = (action, faultId) =>
        controller.handleCommand({
          type: "INJECT_FAULT",
          requestId: `cs-${seq++}`,
          action,
          faultId,
        });
      disposeInner = () => controller.dispose();
    }

    workerRef.current = {
      init: initFn,
      stepMs: stepFn,
      injectFault: faultFn,
      dispose: disposeInner,
    };

    setIsPlaying(false);
    initFn(preparedDoc);
    setSelectedNodeId(preparedDoc.nodes[0]?.id ?? null);

    return () => {
      disposed = true;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      disposeInner();
      workerRef.current = null;
    };
  }, [preparedDoc, defaultSeed]);

  const effectiveViewMode: ViewportMode =
    viewMode === "3d" && (!webglAvailable || webglFailed) ? "2d" : viewMode;

  const handleTogglePlay = () => {
    if (isPlaying) {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      workerRef.current?.stepMs(60);
    }
  };

  const handleStep = () => {
    setIsPlaying(false);
    workerRef.current?.stepMs(200);
  };

  const handleReset = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
    setActiveScenarioId(null);
    workerRef.current?.init(
      applyTrafficAndFaults(activeVariant.document, trafficProfile),
    );
  };

  const handleTriggerScenarioNow = (scenario: CaseStudyFailureScenario) => {
    setActiveScenarioId(scenario.id);
    const resolved = resolveFaultRulesForDocument(preparedDoc, scenario.faults);
    for (const f of resolved) {
      if (f.kind === "node_crash") {
        workerRef.current?.injectFault(
          { type: "NODE_CRASH", nodeId: f.targetId },
          f.id,
        );
      } else if (f.kind === "link_partition") {
        workerRef.current?.injectFault(
          { type: "LINK_PARTITION", edgeId: f.targetId },
          f.id,
        );
      } else if (f.kind === "latency_spike") {
        workerRef.current?.injectFault(
          {
            type: "LATENCY_SPIKE",
            targetType: "node",
            targetId: f.targetId,
            multiplier: f.magnitude ?? 4,
          },
          f.id,
        );
      } else if (f.kind === "traffic_burst") {
        workerRef.current?.injectFault(
          {
            type: "TRAFFIC_MULTIPLIER",
            nodeId: f.targetId,
            multiplier: f.magnitude ?? 2.5,
          },
          f.id,
        );
      } else if (f.kind === "packet_drop") {
        workerRef.current?.injectFault(
          {
            type: "PACKET_LOSS",
            edgeId: f.targetId,
            dropRate: f.magnitude ?? 0.25,
          },
          f.id,
        );
      }
    }
  };

  const handleOpenInPlayground = () => {
    if (typeof window === "undefined") return;
    const payload: PlaygroundGuestDraftPayload = {
      schemaVersion: 2,
      savedAtIso: new Date().toISOString(),
      title: `${caseStudySlug} · ${locale === "vi" ? activeVariant.name.vi : activeVariant.name.en}`.slice(
        0,
        100,
      ),
      description:
        locale === "vi" ? activeVariant.summary.vi : activeVariant.summary.en,
      document: preparedDoc,
    };
    try {
      window.localStorage.setItem(
        PLAYGROUND_GUEST_DRAFT_KEY,
        JSON.stringify(payload),
      );
    } catch {
      // Ignore storage failures
    }
    router.push("/playground");
  };

  const textFallbackModel = React.useMemo(() => {
    const posMap = new Map<string, readonly [number, number, number]>();
    const nodes: SceneNodeViewModel[] = preparedDoc.nodes.map((n, idx) => {
      const pos = projectSchematicToWorld(
        n.position?.x ?? 18 + (idx % 5) * 16,
        n.position?.y ?? 24 + Math.floor(idx / 5) * 20,
      );
      posMap.set(n.id, pos);
      const live = snapshot?.nodes[n.id];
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
        isSelected: selectedNodeId === n.id,
        isHovered: hoveredNodeId === n.id,
        isConnectedToSelected: false,
      };
    });

    const edges: SceneEdgeViewModel[] = [];
    for (const c of preparedDoc.connections) {
      const from = posMap.get(c.sourceId);
      const to = posMap.get(c.targetId);
      if (!from || !to) continue;
      const live = snapshot?.edges[c.id];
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
        isHighlighted: false,
        isDegraded:
          (live?.effectiveLatencyMultiplier ?? 1) > 1.2 ||
          (live?.packetLossRate ?? c.packetLossRate ?? 0) > 0,
        isPartitioned: live ? !live.enabled : c.enabled === false,
      });
    }
    return { nodes, edges };
  }, [preparedDoc, snapshot, selectedNodeId, hoveredNodeId]);

  const bottleneckReport = React.useMemo(
    () => analyzeBottlenecksAndPropagation(snapshot, preparedDoc),
    [snapshot, preparedDoc],
  );

  const selectedNodeSnap = selectedNodeId ? snapshot?.nodes[selectedNodeId] : null;
  const selectedNodeDoc = selectedNodeId
    ? preparedDoc.nodes.find((n) => n.id === selectedNodeId)
    : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(
                  locale,
                  "Khám phá Topology 3D/2D Tương tác",
                  "Interactive 3D / 2D Topology Explorer",
                )}
              </span>
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {locale === "vi"
                ? activeVariant.summary.vi
                : activeVariant.summary.en}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleOpenInPlayground}
            className="h-7 gap-1.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {tBi(locale, "Mở trong Playground", "Open in Playground")}
            </span>
          </Button>
        </div>

        {/* Variant Selector & Viewport Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {variants.map((variant) => {
              const active = variant.id === activeVariant.id;
              return (
                <Button
                  key={variant.id}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => setSelectedVariantId(variant.id)}
                  className="h-7 text-xs"
                >
                  {locale === "vi" ? variant.name.vi : variant.name.en}
                </Button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={effectiveViewMode === "3d" ? "default" : "outline"}
              onClick={() => setViewMode("3d")}
              className="h-7 px-2.5 text-xs"
              disabled={!webglAvailable || webglFailed}
            >
              <Box className="mr-1 h-3 w-3" aria-hidden="true" />
              3D
            </Button>
            <Button
              type="button"
              size="sm"
              variant={effectiveViewMode === "2d" ? "default" : "outline"}
              onClick={() => setViewMode("2d")}
              className="h-7 px-2.5 text-xs"
            >
              2D
            </Button>
            <Button
              type="button"
              size="sm"
              variant={effectiveViewMode === "text" ? "default" : "outline"}
              onClick={() => setViewMode("text")}
              className="h-7 px-2.5 text-xs"
            >
              <Terminal className="mr-1 h-3 w-3" aria-hidden="true" />
              Text
            </Button>

            <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

            <Button
              type="button"
              size="sm"
              variant={isPlaying ? "secondary" : "default"}
              onClick={handleTogglePlay}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  {tBi(locale, "Tạm dừng", "Pause")}
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  {tBi(locale, "Chạy mô phỏng", "Run Sim")}
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleStep}
              className="h-7 gap-1 px-2 text-xs"
            >
              <StepForward className="h-3 w-3" aria-hidden="true" />
              +200ms
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleReset}
              className="h-7 gap-1 px-2 text-xs"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              {tBi(locale, "Đặt lại", "Reset")}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Live Telemetry Bar */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="rounded border border-border bg-surface-elevated/50 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Thời gian ảo", "Virtual Time")}
            </div>
            <div className="font-mono-tabular text-xs font-semibold">
              {snapshot ? `${(snapshot.simTimeMs / 1000).toFixed(2)}s` : "0.00s"}
            </div>
          </div>
          <div className="rounded border border-border bg-surface-elevated/50 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Thông lượng", "Completed RPS")}
            </div>
            <div className="font-mono-tabular text-xs font-semibold text-accent">
              {snapshot ? `${snapshot.metrics.completedRps.toFixed(1)} rps` : "0.0 rps"}
            </div>
          </div>
          <div className="rounded border border-border bg-surface-elevated/50 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">p95 / p99</div>
            <div className="font-mono-tabular text-xs font-semibold">
              {snapshot
                ? `${snapshot.metrics.p95LatencyMs.toFixed(0)} / ${snapshot.metrics.p99LatencyMs.toFixed(0)} ms`
                : "0 / 0 ms"}
            </div>
          </div>
          <div className="rounded border border-border bg-surface-elevated/50 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Tỷ lệ lỗi", "Error Rate")}
            </div>
            <div className="font-mono-tabular text-xs font-semibold">
              {snapshot
                ? `${(snapshot.metrics.errorRate * 100).toFixed(1)}%`
                : "0.0%"}
            </div>
          </div>
          <div className="rounded border border-border bg-surface-elevated/50 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Hàng đợi", "Queue Depth")}
            </div>
            <div className="font-mono-tabular text-xs font-semibold">
              {snapshot ? snapshot.metrics.queueDepth : 0}
            </div>
          </div>
        </div>

        {/* Viewport + Selected Node Inspector */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
          <div className="relative h-[380px] overflow-hidden rounded-md border border-border bg-[#060a14] lg:col-span-3">
            {!mounted ? (
              <SceneLoadingBox />
            ) : effectiveViewMode === "3d" ? (
              <Topology3DErrorBoundary
                fallback={
                  <TextTopologyFallback
                    nodes={textFallbackModel.nodes}
                    edges={textFallbackModel.edges}
                    onSelectNode={(id) => setSelectedNodeId(id)}
                  />
                }
                onError={() => setWebglFailed(true)}
              >
                <LazyPlayground3DCanvas
                  document={preparedDoc}
                  snapshot={snapshot}
                  selectedNodeIds={selectedNodeId ? [selectedNodeId] : []}
                  selectedConnectionId={null}
                  hoveredNodeId={hoveredNodeId}
                  inspectedTraceId={null}
                  snapToGrid={false}
                  cameraPreset="isometric"
                  cameraResetNonce={cameraResetNonce}
                  quality="balanced"
                  reducedMotion={reducedMotion}
                  onSelectNode={(id) => setSelectedNodeId(id)}
                  onSelectConnection={() => {}}
                  onHoverNode={setHoveredNodeId}
                  onMoveNode={() => {}}
                  onContextLost={() => setWebglFailed(true)}
                />
              </Topology3DErrorBoundary>
            ) : effectiveViewMode === "2d" ? (
              <Playground2DCanvas
                document={preparedDoc}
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
                onSelectConnection={() => {}}
                onMoveNodes={() => {}}
                onConnectNodes={() => {}}
                onSetConnectSource={() => {}}
              />
            ) : (
              <TextTopologyFallback
                nodes={textFallbackModel.nodes}
                edges={textFallbackModel.edges}
                onSelectNode={(id) => setSelectedNodeId(id)}
              />
            )}

            {effectiveViewMode === "3d" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCameraResetNonce((n) => n + 1)}
                className="absolute right-2 top-2 h-6 bg-surface/80 px-2 text-[10px]"
              >
                {tBi(locale, "Đặt lại góc nhìn", "Reset Camera")}
              </Button>
            )}
          </div>

          {/* Right Inspection & Fault Injection Column */}
          <div className="space-y-3 rounded-md border border-border bg-surface-elevated/40 p-3 text-xs">
            <div>
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <Activity className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>
                  {tBi(locale, "Trạng thái Thành phần", "Selected Component")}
                </span>
              </div>
              {selectedNodeDoc ? (
                <div className="mt-2 space-y-1.5">
                  <div className="font-medium text-foreground">
                    {selectedNodeDoc.label}
                  </div>
                  <Badge variant="muted" className="text-[10px]">
                    {selectedNodeDoc.kind}
                  </Badge>
                  {selectedNodeSnap && (
                    <div className="mt-2 space-y-1 font-mono-tabular text-[11px] text-muted-foreground">
                      <div className="flex justify-between">
                        <span>{tBi(locale, "Trạng thái", "Status")}:</span>
                        <span className="text-foreground">{selectedNodeSnap.status}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{tBi(locale, "Mức sử dụng", "Utilization")}:</span>
                        <span className="text-foreground">
                          {(selectedNodeSnap.modeledUtilization * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{tBi(locale, "Hàng đợi", "Queue")}:</span>
                        <span className="text-foreground">
                          {selectedNodeSnap.queueDepth}/{selectedNodeSnap.maxQueueDepth}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{tBi(locale, "Đã xử lý", "Processed")}:</span>
                        <span className="text-foreground">{selectedNodeSnap.processedCount}</span>
                      </div>
                      {selectedNodeSnap.cacheStats && (
                        <div className="flex justify-between">
                          <span>Cache Hit:</span>
                          <span className="text-accent">
                            {selectedNodeSnap.cacheStats.hits}/
                            {selectedNodeSnap.cacheStats.hits + selectedNodeSnap.cacheStats.misses}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {tBi(
                    locale,
                    "Chọn một node trên sơ đồ để xem telemetry.",
                    "Select a node on the topology to inspect telemetry.",
                  )}
                </p>
              )}
            </div>

            <div className="border-t border-border pt-2.5">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <Flame className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                <span>{tBi(locale, "Tiêm lỗi kịch bản", "Inject Failure Drill")}</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {failureScenarios.map((sc) => (
                  <Button
                    key={sc.id}
                    type="button"
                    size="sm"
                    variant={activeScenarioId === sc.id ? "danger" : "outline"}
                    onClick={() => handleTriggerScenarioNow(sc)}
                    className="h-auto w-full justify-start whitespace-normal px-2 py-1.5 text-left text-[11px]"
                  >
                    {locale === "vi" ? sc.title.vi : sc.title.en}
                  </Button>
                ))}
              </div>
            </div>

            {(bottleneckReport.saturatedNodes.length > 0 ||
              bottleneckReport.failedNodes.length > 0) && (
              <div className="rounded border border-warning/40 bg-warning/10 p-2 text-[11px]">
                <div className="flex items-center gap-1 font-semibold text-warning">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tBi(locale, "Cảnh báo nghẽn cổ chai", "Bottleneck Alert")}</span>
                </div>
                <ul className="mt-1 space-y-0.5 text-muted-foreground">
                  {bottleneckReport.failedNodes.map((n) => (
                    <li key={n.nodeId}>
                      • {n.label}: {tBi(locale, "Ngừng hoạt động", "Failed")}
                    </li>
                  ))}
                  {bottleneckReport.saturatedNodes.slice(0, 3).map((n) => (
                    <li key={n.nodeId}>
                      • {n.label}: {(n.utilization * 100).toFixed(0)}%
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
