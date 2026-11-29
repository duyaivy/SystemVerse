"use client";

import * as React from "react";
import {
  CheckCircle2,
  Circle,
  AlertOctagon,
  Sliders,
  Target,
  FileText,
} from "lucide-react";
import type {
  LabFixture,
  TopologyNodeFixture,
} from "@/content/fixtures/curriculum";
import { SimulationToolbar, type SimulationSpeed } from "./SimulationToolbar";
import { ResizableLabLayout } from "./ResizableLabLayout";
import { TopologyCanvasPreview } from "./TopologyCanvasPreview";
import { NodeInspectorPanel } from "./NodeInspectorPanel";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface LabWorkspaceClientProps {
  readonly lab: LabFixture;
  readonly initialSelectedNodeId?: string;
  readonly className?: string;
}

type WorkspaceTab = "inspector" | "objectives" | "limitations";

export function LabWorkspaceClient({
  lab,
  initialSelectedNodeId,
  className,
}: LabWorkspaceClientProps): React.JSX.Element {
  // Local mutable state for preview interactions
  const [nodes, setNodes] = React.useState<readonly TopologyNodeFixture[]>(lab.nodes);
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(() => {
    return initialSelectedNodeId ?? (lab.nodes[0]?.id ?? null);
  });
  const [isPlaying, setIsPlaying] = React.useState<boolean>(false);
  const [speed, setSpeed] = React.useState<SimulationSpeed>(1);
  const [virtualTimeMs, setVirtualTimeMs] = React.useState<number>(0);
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("inspector");

  // Reset to initial fixture data
  const handleReset = React.useCallback((): void => {
    setIsPlaying(false);
    setVirtualTimeMs(0);
    setNodes(lab.nodes);
  }, [lab.nodes]);

  // Toggle play/pause
  const handleTogglePlay = React.useCallback((): void => {
    setIsPlaying((prev) => !prev);
  }, []);

  // Step virtual time forward by 50ms
  const handleStep = React.useCallback((): void => {
    setVirtualTimeMs((prev) => prev + 50);
  }, []);

  // Cycle node status preview (healthy -> degraded -> failed -> healthy)
  const handleToggleNodeStatus = React.useCallback((nodeId: string): void => {
    setNodes((prevNodes) =>
      prevNodes.map((n) => {
        if (n.id !== nodeId) return n;
        const nextStatus: TopologyNodeFixture["status"] =
          n.status === "healthy"
            ? "degraded"
            : n.status === "degraded"
              ? "failed"
              : "healthy";
        return {
          ...n,
          status: nextStatus,
        };
      }),
    );
  }, []);

  // Playback timer loop: advances virtualTimeMs when isPlaying is true
  React.useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = 50; // update frequency
    const timer = setInterval(() => {
      setVirtualTimeMs((prev) => Math.round(prev + intervalMs * speed));
    }, intervalMs);

    return () => {
      clearInterval(timer);
    };
  }, [isPlaying, speed]);

  // Keyboard shortcut: Space toggles play/pause (unless user is in an input)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.code !== "Space") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleTogglePlay();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleTogglePlay]);

  // Selected node fixture lookup
  const selectedNode = React.useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [nodes, selectedNodeId]);

  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-md border border-border bg-background",
        className,
      )}
    >
      {/* Simulation Controls Toolbar */}
      <SimulationToolbar
        isPlaying={isPlaying}
        speed={speed}
        seed={lab.defaultSeed}
        virtualTimeMs={virtualTimeMs}
        onTogglePlay={handleTogglePlay}
        onStep={handleStep}
        onReset={handleReset}
        onSpeedChange={(s) => setSpeed(s as SimulationSpeed)}
        modeLabel="Phase 01 Preview Fixture"
      />

      {/* Main Workspace Split View */}
      <ResizableLabLayout
        className="flex-1 min-h-0"
        defaultLeftPercent={65}
        minLeftPercent={40}
        maxLeftPercent={80}
        leftPane={
          <div className="h-full w-full p-3">
            <TopologyCanvasPreview
              nodes={nodes}
              edges={lab.edges}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => {
                setSelectedNodeId(id);
                setActiveTab("inspector");
              }}
              isPlaying={isPlaying}
            />
          </div>
        }
        rightPane={
          <div className="flex h-full flex-col bg-surface border-l border-border">
            {/* Tab Navigation Header */}
            <div
              role="tablist"
              aria-label="Workspace Right Panel Tabs"
              className="flex items-center border-b border-border bg-surface-elevated/40 px-2 pt-2"
            >
              <button
                type="button"
                role="tab"
                id="tab-inspector"
                aria-controls="panel-inspector"
                aria-selected={activeTab === "inspector"}
                onClick={() => setActiveTab("inspector")}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  activeTab === "inspector"
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Inspector</span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-objectives"
                aria-controls="panel-objectives"
                aria-selected={activeTab === "objectives"}
                onClick={() => setActiveTab("objectives")}
                className={cn(
                  "flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  activeTab === "objectives"
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Objectives</span>
                <span className="ml-1 rounded-full bg-surface-hover px-1.5 py-0.2 font-mono-tabular text-[10px] text-muted-foreground">
                  {lab.objectives.length}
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
                  "flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  activeTab === "limitations"
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Limitations</span>
              </button>
            </div>

            {/* Tab Panels */}
            <div className="flex-1 min-h-0 overflow-hidden">
              {/* Tab 1: Inspector */}
              {activeTab === "inspector" && (
                <div
                  role="tabpanel"
                  id="panel-inspector"
                  aria-labelledby="tab-inspector"
                  className="h-full w-full"
                >
                  <NodeInspectorPanel
                    node={selectedNode}
                    onToggleNodeStatus={handleToggleNodeStatus}
                  />
                </div>
              )}

              {/* Tab 2: Objectives */}
              {activeTab === "objectives" && (
                <div
                  role="tabpanel"
                  id="panel-objectives"
                  aria-labelledby="tab-objectives"
                  className="h-full overflow-y-auto p-4 space-y-3"
                >
                  <div>
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                      Lab Verification Targets
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Requirements to clear this simulation experiment.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {lab.objectives.map((obj) => (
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
                              Target: {obj.target}
                            </span>
                            <Badge
                              variant={obj.met ? "success" : "muted"}
                              className="text-[10px]"
                            >
                              {obj.met ? "Passing" : "In Progress"}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 3: Model Assumptions & Limitations */}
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
                      Intellectual Honesty & Model Limitations
                    </h3>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    SystemVerse simulations balance pedagogical clarity and mathematical realism. Every simplification is explicitly documented:
                  </p>

                  <ul className="space-y-2">
                    {lab.limitations.map((lim, index) => (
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
                  </ul>

                  <div className="rounded-md border border-border bg-surface-elevated/20 p-3 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">Next Phase Roadmap:</span> Full Web Worker discrete-event simulation ticks arrive in Phase 03; React Three Fiber 3D isometric spatial topology arrives in Phase 04.
                  </div>
                </div>
              )}
            </div>
          </div>
        }
      />
    </div>
  );
}
