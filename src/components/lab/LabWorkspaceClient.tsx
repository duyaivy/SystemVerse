"use client";

import * as React from "react";
import {
  CheckCircle2,
  Circle,
  AlertOctagon,
  Sliders,
  Target,
  FileText,
  Activity,
  Power,
  Gauge,
} from "lucide-react";
import type {
  LabFixture,
  TopologyNodeFixture,
} from "@/content/fixtures/curriculum";
import { getLocalizedLabBySlug } from "@/content/fixtures/curriculumVi";
import type { LoadBalancingStrategy } from "@/engine/types";
import { tBi } from "@/lib/i18n";
import { SceneViewportShell } from "@/scene/SceneViewportShell";
import type {
  CameraPreset,
  GraphicsQuality,
  ViewportMode,
} from "@/scene/types";
import { useLocale } from "@/stores/localeStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { SimulationToolbar, type SimulationSpeed } from "./SimulationToolbar";
import { ResizableLabLayout } from "./ResizableLabLayout";
import { NodeInspectorPanel } from "./NodeInspectorPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface LabWorkspaceClientProps {
  readonly lab: LabFixture;
  readonly initialSelectedNodeId?: string;
  readonly className?: string;
}

type WorkspaceTab = "inspector" | "requests" | "objectives" | "limitations";

export function LabWorkspaceClient({
  lab,
  initialSelectedNodeId,
  className,
}: LabWorkspaceClientProps): React.JSX.Element {
  const locale = useLocale();
  const activeLab = React.useMemo(
    () => getLocalizedLabBySlug(lab.slug, locale) ?? lab,
    [lab, locale],
  );
  const isLiveLoadBalancerLab = activeLab.slug === "load-balancer-tail-latency";

  // Live simulation store (used when isLiveLoadBalancerLab === true)
  const storeSnapshot = useSimulationStore((s) => s.snapshot);
  const storeStatus = useSimulationStore((s) => s.status);
  const storeSpeed = useSimulationStore((s) => s.speed);
  const storeTargetRps = useSimulationStore((s) => s.targetRps);
  const storeStrategy = useSimulationStore((s) => s.strategy);
  const storeSelectedNodeId = useSimulationStore((s) => s.selectedNodeId);
  const storeHoveredNodeId = useSimulationStore((s) => s.hoveredNodeId);
  const storeSlowedNodeIds = useSimulationStore((s) => s.slowedNodeIds);
  const storeRecoveredNodeIds = useSimulationStore((s) => s.recoveredNodeIds);
  const storeEventLog = useSimulationStore((s) => s.eventLog);
  const storeViewMode = useSimulationStore((s) => s.viewMode);
  const storeCameraPreset = useSimulationStore((s) => s.cameraPreset);
  const storeCameraResetNonce = useSimulationStore((s) => s.cameraResetNonce);
  const storeGraphicsQuality = useSimulationStore((s) => s.graphicsQuality);
  const storeReducedMotion = useSimulationStore((s) => s.reducedMotion);

  const initLoadBalancerLab = useSimulationStore((s) => s.initLoadBalancerLab);
  const disposeStore = useSimulationStore((s) => s.dispose);
  const togglePlayStore = useSimulationStore((s) => s.togglePlay);
  const stepMsStore = useSimulationStore((s) => s.stepMs);
  const resetStore = useSimulationStore((s) => s.reset);
  const setSpeedStore = useSimulationStore((s) => s.setSpeed);
  const setTargetRpsStore = useSimulationStore((s) => s.setTargetRps);
  const setRoutingStrategyStore = useSimulationStore((s) => s.setRoutingStrategy);
  const toggleNodeFailureStore = useSimulationStore((s) => s.toggleNodeFailure);
  const toggleNodeSlowdownStore = useSimulationStore((s) => s.toggleNodeSlowdown);
  const selectNodeStore = useSimulationStore((s) => s.selectNode);
  const hoverNodeStore = useSimulationStore((s) => s.hoverNode);
  const setViewModeStore = useSimulationStore((s) => s.setViewMode);
  const setCameraPresetStore = useSimulationStore((s) => s.setCameraPreset);
  const triggerResetCameraStore = useSimulationStore((s) => s.triggerResetCamera);
  const setGraphicsQualityStore = useSimulationStore((s) => s.setGraphicsQuality);
  const setReducedMotionStore = useSimulationStore((s) => s.setReducedMotion);

  // Fixture fallback state for other preview labs (overrides survive locale switch)
  const [fixtureStatusOverrides, setFixtureStatusOverrides] = React.useState<
    Readonly<Record<string, TopologyNodeFixture["status"]>>
  >({});
  const fixtureNodes = React.useMemo<readonly TopologyNodeFixture[]>(() => {
    return activeLab.nodes.map((node) => {
      const override = fixtureStatusOverrides[node.id];
      return override ? { ...node, status: override } : node;
    });
  }, [activeLab.nodes, fixtureStatusOverrides]);
  const [fixtureSelectedNodeId, setFixtureSelectedNodeId] = React.useState<string | null>(() => {
    return initialSelectedNodeId ?? (activeLab.nodes[0]?.id ?? null);
  });
  const [fixtureHoveredNodeId, setFixtureHoveredNodeId] = React.useState<string | null>(null);
  const [fixtureIsPlaying, setFixtureIsPlaying] = React.useState(false);
  const [fixtureSpeed, setFixtureSpeed] = React.useState<SimulationSpeed>(1);
  const [fixtureVirtualTimeMs, setFixtureVirtualTimeMs] = React.useState(0);
  const [fixtureViewMode, setFixtureViewMode] = React.useState<ViewportMode>("3d");
  const [fixtureCameraPreset, setFixtureCameraPreset] = React.useState<CameraPreset>("isometric");
  const [fixtureResetNonce, setFixtureResetNonce] = React.useState(0);
  const [fixtureQuality, setFixtureQuality] = React.useState<GraphicsQuality>("balanced");
  const [fixtureReducedMotion, setFixtureReducedMotion] = React.useState(false);

  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("inspector");
  const [requestFilter, setRequestFilter] = React.useState<"all" | "errors">("all");

  // Boot live worker DES engine when opening the Load Balancing Lab
  React.useEffect(() => {
    if (!isLiveLoadBalancerLab) return;
    initLoadBalancerLab({
      selectedNodeId: initialSelectedNodeId ?? "api-2",
      seed: activeLab.defaultSeed,
    });
    return () => {
      disposeStore();
    };
  }, [
    isLiveLoadBalancerLab,
    initLoadBalancerLab,
    disposeStore,
    initialSelectedNodeId,
    activeLab.defaultSeed,
  ]);

  // Fixture timer loop for non-live preview labs
  React.useEffect(() => {
    if (isLiveLoadBalancerLab || !fixtureIsPlaying) return;
    const intervalMs = 50;
    const timer = setInterval(() => {
      setFixtureVirtualTimeMs((prev) => Math.round(prev + intervalMs * fixtureSpeed));
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isLiveLoadBalancerLab, fixtureIsPlaying, fixtureSpeed]);

  const effectiveIsPlaying = isLiveLoadBalancerLab
    ? storeStatus === "running"
    : fixtureIsPlaying;
  const effectiveSpeed = (isLiveLoadBalancerLab ? storeSpeed : fixtureSpeed) as SimulationSpeed;
  const effectiveVirtualTimeMs = isLiveLoadBalancerLab
    ? Math.round(storeSnapshot?.simTimeMs ?? 0)
    : fixtureVirtualTimeMs;
  const effectiveSelectedNodeId = isLiveLoadBalancerLab
    ? storeSelectedNodeId
    : fixtureSelectedNodeId;

  const handleTogglePlay = React.useCallback((): void => {
    if (isLiveLoadBalancerLab) {
      togglePlayStore();
    } else {
      setFixtureIsPlaying((prev) => !prev);
    }
  }, [isLiveLoadBalancerLab, togglePlayStore]);

  const handleStep = React.useCallback((): void => {
    if (isLiveLoadBalancerLab) {
      stepMsStore(50);
    } else {
      setFixtureVirtualTimeMs((prev) => prev + 50);
    }
  }, [isLiveLoadBalancerLab, stepMsStore]);

  const handleReset = React.useCallback((): void => {
    if (isLiveLoadBalancerLab) {
      resetStore();
    } else {
      setFixtureIsPlaying(false);
      setFixtureVirtualTimeMs(0);
      setFixtureStatusOverrides({});
    }
  }, [isLiveLoadBalancerLab, resetStore]);

  const handleSpeedChange = React.useCallback(
    (s: number): void => {
      if (isLiveLoadBalancerLab) {
        setSpeedStore(s);
      } else {
        setFixtureSpeed(s as SimulationSpeed);
      }
    },
    [isLiveLoadBalancerLab, setSpeedStore],
  );

  const handleSelectNode = React.useCallback(
    (nodeId: string): void => {
      if (isLiveLoadBalancerLab) {
        selectNodeStore(nodeId);
      } else {
        setFixtureSelectedNodeId(nodeId);
      }
      setActiveTab("inspector");
    },
    [isLiveLoadBalancerLab, selectNodeStore],
  );

  const handleToggleFixtureStatus = React.useCallback(
    (nodeId: string): void => {
      setFixtureStatusOverrides((prev) => {
        const baseNode = activeLab.nodes.find((n) => n.id === nodeId);
        const currentStatus = prev[nodeId] ?? baseNode?.status ?? "healthy";
        const nextStatus: TopologyNodeFixture["status"] =
          currentStatus === "healthy"
            ? "degraded"
            : currentStatus === "degraded"
              ? "failed"
              : "healthy";
        return { ...prev, [nodeId]: nextStatus };
      });
    },
    [activeLab.nodes],
  );

  // Spacebar toggles Play / Pause outside inputs
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.code !== "Space") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleTogglePlay();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleTogglePlay]);

  const selectedFixtureNode = React.useMemo(() => {
    const baseNodes = isLiveLoadBalancerLab ? activeLab.nodes : fixtureNodes;
    return baseNodes.find((n) => n.id === effectiveSelectedNodeId) ?? null;
  }, [isLiveLoadBalancerLab, activeLab.nodes, fixtureNodes, effectiveSelectedNodeId]);

  const liveSelectedSnapshot =
    isLiveLoadBalancerLab && effectiveSelectedNodeId && storeSnapshot
      ? storeSnapshot.nodes[effectiveSelectedNodeId]
      : undefined;

  const recoveredSet = React.useMemo(
    () => new Set(Object.keys(storeRecoveredNodeIds)),
    [storeRecoveredNodeIds],
  );

  // Dynamically evaluate Load Balancing Objectives from live metrics when active
  const evaluatedObjectives = React.useMemo(() => {
    if (!isLiveLoadBalancerLab || !storeSnapshot) {
      return activeLab.objectives;
    }
    const m = storeSnapshot.metrics;
    const settled = m.successfulRequests + m.failedRequests + m.rejectedRequests + m.timeoutCount;
    const api2Queue = storeSnapshot.nodes["api-2"]?.queueDepth ?? 0;

    return activeLab.objectives.map((obj) => {
      if (settled === 0) return obj;
      if (obj.id === "obj-1") {
        return { ...obj, met: m.p95LatencyMs > 0 && m.p95LatencyMs <= 80 };
      }
      if (obj.id === "obj-2") {
        return { ...obj, met: m.errorRate < 0.01 };
      }
      if (obj.id === "obj-3") {
        return { ...obj, met: api2Queue <= 10 };
      }
      return obj;
    });
  }, [isLiveLoadBalancerLab, storeSnapshot, activeLab.objectives]);

  const recentRequestEvents = React.useMemo(() => {
    const source = storeEventLog.length > 0 ? storeEventLog : (storeSnapshot?.recentEvents ?? []);
    const reversed = [...source].reverse();
    if (requestFilter === "errors") {
      return reversed.filter(
        (ev) =>
          ev.kind === "REQUEST_FAILED" ||
          ev.kind === "REQUEST_REJECTED" ||
          ev.kind === "REQUEST_TIMED_OUT" ||
          ev.kind === "BACKPRESSURE_TRIGGERED",
      );
    }
    return reversed.slice(0, 40);
  }, [storeEventLog, storeSnapshot?.recentEvents, requestFilter]);

  const metrics = storeSnapshot?.metrics;

  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-md border border-border bg-background",
        className,
      )}
    >
      {/* Simulation Controls Toolbar */}
      <SimulationToolbar
        isPlaying={effectiveIsPlaying}
        speed={effectiveSpeed}
        seed={activeLab.defaultSeed}
        virtualTimeMs={effectiveVirtualTimeMs}
        onTogglePlay={handleTogglePlay}
        onStep={handleStep}
        onReset={handleReset}
        onSpeedChange={handleSpeedChange}
        modeLabel={
          isLiveLoadBalancerLab
            ? tBi(locale, "DES Worker trực tiếp + 3D", "Live DES Worker + 3D")
            : tBi(locale, "Dữ liệu mẫu 3D", "3D Preview Fixture")
        }
      />

      {/* Live Load Balancing Controls & Real Telemetry Strip */}
      {isLiveLoadBalancerLab && (
        <div className="border-b border-border bg-surface/85 px-3 py-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Incoming Traffic RPS Control */}
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="lb-rps-slider"
                className="flex items-center gap-1.5 text-[11px] font-medium text-foreground"
              >
                <Gauge className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>{tBi(locale, "Lưu lượng:", "Traffic:")}</span>
                <span className="font-mono-tabular font-semibold text-accent">
                  {storeTargetRps} RPS
                </span>
              </label>
              <input
                id="lb-rps-slider"
                type="range"
                min={30}
                max={900}
                step={30}
                value={storeTargetRps}
                onChange={(e) => setTargetRpsStore(Number(e.target.value))}
                className="h-1.5 w-28 accent-cyan-400"
              />
              <div className="flex items-center gap-1">
                {[120, 360, 900].map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={storeTargetRps === preset ? "secondary" : "ghost"}
                    onClick={() => setTargetRpsStore(preset)}
                    className="h-6 px-1.5 font-mono-tabular text-[10px]"
                  >
                    {preset === 900
                      ? tBi(locale, "900 (Quá tải)", "900 (Overload)")
                      : `${preset}`}
                  </Button>
                ))}
              </div>
            </div>

            {/* Routing Algorithm Control */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="lb-strategy-select"
                className="text-[11px] font-medium text-muted-foreground"
              >
                {tBi(locale, "Thuật toán định tuyến:", "Routing Algorithm:")}
              </label>
              <select
                id="lb-strategy-select"
                aria-label={tBi(
                  locale,
                  "Thuật toán cân bằng tải",
                  "Load Balancing Algorithm",
                )}
                value={storeStrategy}
                onChange={(e) =>
                  setRoutingStrategyStore(e.target.value as LoadBalancingStrategy)
                }
                className="h-7 rounded border border-border bg-surface-elevated px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              >
                <option value="round_robin">Round Robin</option>
                <option value="weighted_round_robin">Weighted Round Robin</option>
                <option value="least_connections">Least Connections</option>
                <option value="random">
                  {tBi(locale, "Random (Theo Seed)", "Random (Seeded)")}
                </option>
              </select>
            </div>

            {/* Quick Server Fault Toggles */}
            <div className="flex flex-wrap items-center gap-1">
              {(["api-1", "api-2", "api-3"] as const).map((serverId) => {
                const serverSnap = storeSnapshot?.nodes[serverId];
                const isDown = serverSnap?.status === "failed";
                return (
                  <Button
                    key={serverId}
                    type="button"
                    size="sm"
                    variant={isDown ? "danger" : "outline"}
                    onClick={() => toggleNodeFailureStore(serverId)}
                    className="h-6 gap-1 px-2 font-mono-tabular text-[10px]"
                    title={
                      isDown
                        ? tBi(locale, `Khôi phục ${serverId}`, `Recover ${serverId}`)
                        : tBi(locale, `Vô hiệu hóa ${serverId}`, `Disable ${serverId}`)
                    }
                  >
                    <Power className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>{serverId}: {isDown ? "OFF" : "UP"}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Real Simulated DES Metrics Strip */}
          {metrics && (
            <div className="grid grid-cols-3 gap-1.5 font-mono-tabular text-[10px] sm:grid-cols-6 lg:grid-cols-9">
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">In RPS</span>
                <div className="font-semibold text-foreground">{metrics.incomingRps.toFixed(1)}</div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">Done RPS</span>
                <div className="font-semibold text-success">{metrics.completedRps.toFixed(1)}</div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">p50</span>
                <div className="font-semibold text-foreground">{metrics.p50LatencyMs.toFixed(1)}ms</div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">p95</span>
                <div
                  className={cn(
                    "font-semibold",
                    metrics.p95LatencyMs > 80 ? "text-warning" : "text-foreground",
                  )}
                >
                  {metrics.p95LatencyMs.toFixed(1)}ms
                </div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">p99</span>
                <div className="font-semibold text-foreground">{metrics.p99LatencyMs.toFixed(1)}ms</div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">
                  {tBi(locale, "Tỷ lệ lỗi", "Error Rate")}
                </span>
                <div
                  className={cn(
                    "font-semibold",
                    metrics.errorRate > 0.01 ? "text-danger" : "text-success",
                  )}
                >
                  {(metrics.errorRate * 100).toFixed(2)}%
                </div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">
                  {tBi(locale, "Xử lý / Q", "Active / Q")}
                </span>
                <div className="font-semibold text-accent">
                  {metrics.activeRequests} / {metrics.queueDepth}
                </div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">OK / Total</span>
                <div className="font-semibold text-foreground">
                  {metrics.successfulRequests}/{metrics.totalRequests}
                </div>
              </div>
              <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
                <span className="text-muted-foreground">
                  {tBi(locale, "Từ chối / Lỗi / TO", "Rej / Fail / TO")}
                </span>
                <div className="font-semibold text-warning">
                  {metrics.rejectedRequests}/{metrics.failedRequests}/{metrics.timeoutCount}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Workspace Split View */}
      <ResizableLabLayout
        className="flex-1 min-h-0"
        defaultLeftPercent={65}
        minLeftPercent={40}
        maxLeftPercent={80}
        leftPane={
          <div className="h-full w-full p-2">
            <SceneViewportShell
              lab={{
                ...activeLab,
                nodes: isLiveLoadBalancerLab ? activeLab.nodes : fixtureNodes,
              }}
              snapshot={isLiveLoadBalancerLab ? storeSnapshot : null}
              selectedNodeId={effectiveSelectedNodeId}
              hoveredNodeId={
                isLiveLoadBalancerLab ? storeHoveredNodeId : fixtureHoveredNodeId
              }
              isPlaying={effectiveIsPlaying}
              recoveredNodeIds={isLiveLoadBalancerLab ? recoveredSet : undefined}
              viewMode={isLiveLoadBalancerLab ? storeViewMode : fixtureViewMode}
              cameraPreset={
                isLiveLoadBalancerLab ? storeCameraPreset : fixtureCameraPreset
              }
              cameraResetNonce={
                isLiveLoadBalancerLab ? storeCameraResetNonce : fixtureResetNonce
              }
              quality={isLiveLoadBalancerLab ? storeGraphicsQuality : fixtureQuality}
              reducedMotion={
                isLiveLoadBalancerLab ? storeReducedMotion : fixtureReducedMotion
              }
              onSelectNode={handleSelectNode}
              onHoverNode={
                isLiveLoadBalancerLab ? hoverNodeStore : setFixtureHoveredNodeId
              }
              onViewModeChange={
                isLiveLoadBalancerLab ? setViewModeStore : setFixtureViewMode
              }
              onCameraPresetChange={
                isLiveLoadBalancerLab ? setCameraPresetStore : setFixtureCameraPreset
              }
              onResetCamera={
                isLiveLoadBalancerLab
                  ? triggerResetCameraStore
                  : () => {
                      setFixtureCameraPreset("isometric");
                      setFixtureResetNonce((n) => n + 1);
                    }
              }
              onQualityChange={
                isLiveLoadBalancerLab ? setGraphicsQualityStore : setFixtureQuality
              }
              onReducedMotionChange={
                isLiveLoadBalancerLab ? setReducedMotionStore : setFixtureReducedMotion
              }
            />
          </div>
        }
        rightPane={
          <div className="flex h-full flex-col border-l border-border bg-surface">
            {/* Tab Navigation Header */}
            <div
              role="tablist"
              aria-label={tBi(
                locale,
                "Các tab bảng điều khiển bên phải",
                "Workspace Right Panel Tabs",
              )}
              className="flex items-center overflow-x-auto border-b border-border bg-surface-elevated/40 px-2 pt-2"
            >
              <button
                type="button"
                role="tab"
                id="tab-inspector"
                aria-controls="panel-inspector"
                aria-selected={activeTab === "inspector"}
                onClick={() => setActiveTab("inspector")}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  activeTab === "inspector"
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tBi(locale, "Trình kiểm tra", "Inspector")}</span>
              </button>

              {isLiveLoadBalancerLab && (
                <button
                  type="button"
                  role="tab"
                  id="tab-requests"
                  aria-controls="panel-requests"
                  aria-selected={activeTab === "requests"}
                  onClick={() => setActiveTab("requests")}
                  className={cn(
                    "flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                    activeTab === "requests"
                      ? "border-accent text-accent font-semibold"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tBi(locale, "Yêu cầu", "Requests")}</span>
                </button>
              )}

              <button
                type="button"
                role="tab"
                id="tab-objectives"
                aria-controls="panel-objectives"
                aria-selected={activeTab === "objectives"}
                onClick={() => setActiveTab("objectives")}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  activeTab === "objectives"
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tBi(locale, "Mục tiêu", "Objectives")}</span>
                <span className="ml-1 rounded-full bg-surface-hover px-1.5 py-0.2 font-mono-tabular text-[10px] text-muted-foreground">
                  {evaluatedObjectives.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-limitations"
                aria-controls="panel-limitations"
                aria-selected={activeTab === "limitations"}
                onClick={() => setActiveTab("limitations")}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  activeTab === "limitations"
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tBi(locale, "Giới hạn", "Limitations")}</span>
              </button>
            </div>

            {/* Tab Panels */}
            <div className="flex-1 min-h-0 overflow-hidden">
              {activeTab === "inspector" && (
                <div
                  role="tabpanel"
                  id="panel-inspector"
                  aria-labelledby="tab-inspector"
                  className="h-full w-full"
                >
                  <NodeInspectorPanel
                    node={selectedFixtureNode}
                    isLiveMode={isLiveLoadBalancerLab}
                    liveNodeSnapshot={liveSelectedSnapshot}
                    liveMetrics={metrics}
                    isNodeSlowed={
                      effectiveSelectedNodeId
                        ? Boolean(storeSlowedNodeIds[effectiveSelectedNodeId])
                        : false
                    }
                    onCrashOrRecoverNode={
                      isLiveLoadBalancerLab ? toggleNodeFailureStore : undefined
                    }
                    onToggleNodeSlowdown={
                      isLiveLoadBalancerLab ? toggleNodeSlowdownStore : undefined
                    }
                    onToggleNodeStatus={
                      !isLiveLoadBalancerLab ? handleToggleFixtureStatus : undefined
                    }
                  />
                </div>
              )}

              {activeTab === "requests" && isLiveLoadBalancerLab && (
                <div
                  role="tabpanel"
                  id="panel-requests"
                  aria-labelledby="tab-requests"
                  className="flex h-full flex-col overflow-hidden p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                      {tBi(locale, "Nhật ký vòng đời Request", "Request Lifecycle Trace")}
                    </h3>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={requestFilter === "all" ? "secondary" : "ghost"}
                        onClick={() => setRequestFilter("all")}
                        className="h-6 px-2 text-[10px]"
                      >
                        {tBi(locale, "Tất cả", "All")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={requestFilter === "errors" ? "danger" : "ghost"}
                        onClick={() => setRequestFilter("errors")}
                        className="h-6 px-2 text-[10px]"
                      >
                        {tBi(locale, "Chỉ lỗi", "Errors Only")}
                      </Button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-1.5 font-mono-tabular text-[11px]">
                    {recentRequestEvents.length === 0 ? (
                      <div className="rounded border border-border bg-surface-elevated/40 p-3 text-muted-foreground">
                        {tBi(
                          locale,
                          "Nhấn Chạy hoặc Bước +50ms để ghi lại các sự kiện vòng đời request từ mô phỏng trực tiếp.",
                          "Press Play or Step +50ms to capture live simulated request lifecycle events.",
                        )}
                      </div>
                    ) : (
                      recentRequestEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded border border-border bg-surface-elevated/40 px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "font-semibold",
                                ev.kind === "REQUEST_SUCCEEDED" && "text-success",
                                (ev.kind === "REQUEST_FAILED" ||
                                  ev.kind === "REQUEST_REJECTED" ||
                                  ev.kind === "REQUEST_TIMED_OUT") &&
                                  "text-danger",
                                ev.kind === "REQUEST_QUEUED" && "text-warning",
                                ev.kind === "REQUEST_ROUTED" && "text-accent",
                              )}
                            >
                              {ev.kind}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              T+{ev.timestampMs.toFixed(1)}ms
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">{ev.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === "objectives" && (
                <div
                  role="tabpanel"
                  id="panel-objectives"
                  aria-labelledby="tab-objectives"
                  className="h-full overflow-y-auto p-4 space-y-3"
                >
                  <div>
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                      {tBi(locale, "Mục tiêu kiểm chứng Lab", "Lab Verification Targets")}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isLiveLoadBalancerLab
                        ? tBi(
                            locale,
                            "Đánh giá trực tiếp theo các chỉ số từ động cơ mô phỏng DES.",
                            "Evaluated live against simulated DES engine metrics.",
                          )
                        : tBi(
                            locale,
                            "Các yêu cầu cần đạt để hoàn thành thí nghiệm mô phỏng này.",
                            "Requirements to clear this simulation experiment.",
                          )}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {evaluatedObjectives.map((obj) => (
                      <div
                        key={obj.id}
                        className="flex items-start gap-2.5 rounded-md border border-border bg-surface-elevated/40 p-3"
                      >
                        {obj.met ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-success"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex-1 text-xs">
                          <p className="font-medium text-foreground">{obj.label}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="font-mono-tabular text-[10px] text-muted-foreground">
                              {tBi(locale, "Mục tiêu:", "Target:")} {obj.target}
                            </span>
                            <Badge
                              variant={obj.met ? "success" : "muted"}
                              className="text-[10px]"
                            >
                              {obj.met
                                ? tBi(locale, "Đạt", "Passing")
                                : tBi(locale, "Đang thực hiện", "In Progress")}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "limitations" && (
                <div
                  role="tabpanel"
                  id="panel-limitations"
                  aria-labelledby="tab-limitations"
                  className="h-full overflow-y-auto p-4 space-y-3"
                >
                  <div className="flex items-center gap-1.5 text-warning">
                    <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                      {tBi(
                        locale,
                        "Tính trung thực & Giới hạn mô hình",
                        "Intellectual Honesty & Model Limitations",
                      )}
                    </h3>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {tBi(
                      locale,
                      "Các mô phỏng của SystemVerse cân bằng giữa tính trực quan sư phạm và độ chân thực toán học. Mọi đơn giản hóa đều được ghi chú rõ ràng:",
                      "SystemVerse simulations balance pedagogical clarity and mathematical realism. Every simplification is explicitly documented:",
                    )}
                  </p>

                  <ul className="space-y-2">
                    {activeLab.limitations.map((lim, index) => (
                      <li
                        key={`lim-${index}`}
                        className="rounded-md border border-border bg-surface-elevated/40 p-3 text-xs leading-relaxed text-foreground"
                      >
                        <span className="font-mono-tabular font-medium text-accent mr-1.5">
                          [{index + 1}]
                        </span>
                        {lim}
                      </li>
                    ))}
                    {isLiveLoadBalancerLab && metrics && (
                      <li className="rounded-md border border-border bg-surface-elevated/40 p-3 text-xs leading-relaxed text-foreground">
                        <span className="font-mono-tabular font-medium text-accent mr-1.5">
                          [DES]
                        </span>
                        {metrics.utilizationAssumptionNote}
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
        }
      />
    </div>
  );
}
