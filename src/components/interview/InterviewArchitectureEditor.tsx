"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { TopologyViewportHost } from "@/components/chaos/ChaosTopologyViewport";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { InterviewExerciseDefinition } from "@/content/schemas/interview";
import type { ArchitectureDocument, ArchitectureNodeDoc, PlaygroundComponentKind } from "@/lib/backendContracts";
import { runCaseStudySimulation, type CaseStudySimulationReport } from "@/lib/caseStudies/simulator";
import { tBi } from "@/lib/i18n";
import { COMPONENT_CATALOG, getComponentCatalogItem } from "@/lib/playground/catalog";
import { validateArchitecture } from "@/lib/playground/validator";
import { useLocale } from "@/stores/localeStore";
import {
  PLAYGROUND_GUEST_DRAFT_KEY,
  type PlaygroundGuestDraftPayload,
} from "@/stores/playgroundStore";

export interface InterviewArchitectureEditorProps {
  readonly exercise: InterviewExerciseDefinition;
  readonly document: ArchitectureDocument;
  readonly onChange: (nextDoc: ArchitectureDocument) => void;
}

export function InterviewArchitectureEditor({
  exercise,
  document,
  onChange,
}: InterviewArchitectureEditorProps): React.JSX.Element {
  const locale = useLocale();
  const router = useRouter();

  const [selectedNodeId, setSelectedNodeId] = React.useState<string>(
    document.nodes[0]?.id ?? "",
  );
  const [newNodeKind, setNewNodeKind] =
    React.useState<PlaygroundComponentKind>("cache");
  const [wireSourceId, setWireSourceId] = React.useState<string>(
    document.nodes[0]?.id ?? "",
  );
  const [wireTargetId, setWireTargetId] = React.useState<string>(
    document.nodes[1]?.id ?? document.nodes[0]?.id ?? "",
  );
  const [simReport, setSimReport] =
    React.useState<CaseStudySimulationReport | null>(null);

  const validation = React.useMemo(
    () => validateArchitecture(document),
    [document],
  );

  const selectedNode = React.useMemo(
    () => document.nodes.find((n) => n.id === selectedNodeId) ?? document.nodes[0],
    [document.nodes, selectedNodeId],
  );

  const handleAddNode = (): void => {
    const item = getComponentCatalogItem(newNodeKind);
    const nextIdx = document.nodes.length + 1;
    const id = `${newNodeKind.slice(0, 6)}-${nextIdx}-${Date.now().toString(36).slice(-3)}`;
    const newNode: ArchitectureNodeDoc = {
      id,
      kind: newNodeKind,
      label: `${locale === "vi" ? item.labelVi : item.labelEn} ${nextIdx}`,
      position: {
        x: Math.min(88, 20 + ((nextIdx * 14) % 70)),
        y: Math.min(82, 24 + ((nextIdx * 18) % 56)),
      },
      config: { ...item.defaultConfig },
    };
    onChange({
      ...document,
      nodes: [...document.nodes, newNode],
    });
    setSelectedNodeId(id);
    setWireTargetId(id);
  };

  const handleRemoveNode = (nodeId: string): void => {
    if (document.nodes.length <= 1) return;
    const nextNodes = document.nodes.filter((n) => n.id !== nodeId);
    const nextConns = document.connections.filter(
      (c) => c.sourceId !== nodeId && c.targetId !== nodeId,
    );
    onChange({
      ...document,
      nodes: nextNodes,
      connections: nextConns,
    });
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(nextNodes[0]?.id ?? "");
    }
  };

  const handleAddConnection = (): void => {
    if (!wireSourceId || !wireTargetId || wireSourceId === wireTargetId) return;
    const exists = document.connections.some(
      (c) => c.sourceId === wireSourceId && c.targetId === wireTargetId,
    );
    if (exists) return;
    const id = `e-${wireSourceId}-${wireTargetId}-${Date.now().toString(36).slice(-3)}`;
    onChange({
      ...document,
      connections: [
        ...document.connections,
        {
          id,
          sourceId: wireSourceId,
          targetId: wireTargetId,
          baseLatencyMs: 4,
        },
      ],
    });
  };

  const handleRemoveConnection = (connId: string): void => {
    onChange({
      ...document,
      connections: document.connections.filter((c) => c.id !== connId),
    });
  };

  const updateSelectedNodeConfig = (
    patch: Record<string, string | number | boolean | undefined>,
  ): void => {
    if (!selectedNode) return;
    onChange({
      ...document,
      nodes: document.nodes.map((n) =>
        n.id === selectedNode.id
          ? { ...n, config: { ...(n.config ?? {}), ...patch } }
          : n,
      ),
    });
  };

  const handleRunDesBenchmark = (): void => {
    if (!validation.validForSimulation) return;
    const report = runCaseStudySimulation(document, {
      seed: exercise.architectureSpec.defaultSeed,
      durationMs: exercise.architectureSpec.durationMs,
      trafficOverride: exercise.architectureSpec.benchmarkTraffic,
      faultRules: exercise.architectureSpec.failureDrillFaults,
    });
    setSimReport(report);
  };

  const handleResetStarter = (): void => {
    onChange(
      JSON.parse(
        JSON.stringify(exercise.architectureSpec.starterDocument),
      ) as ArchitectureDocument,
    );
    setSimReport(null);
  };

  const handleOpenInPlayground = (): void => {
    if (typeof window === "undefined") return;
    const payload: PlaygroundGuestDraftPayload = {
      schemaVersion: 2,
      title: locale === "vi" ? exercise.title.vi : exercise.title.en,
      description: locale === "vi" ? exercise.subtitle.vi : exercise.subtitle.en,
      document,
      savedAtIso: new Date().toISOString(),
    };
    window.localStorage.setItem(
      PLAYGROUND_GUEST_DRAFT_KEY,
      JSON.stringify(payload),
    );
    router.push("/playground");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={validation.validForSimulation ? "success" : "danger"}>
            {validation.validForSimulation
              ? tBi(locale, "Topology Hợp lệ", "Topology Valid")
              : tBi(
                  locale,
                  `${validation.errors.length} Lỗi chặn`,
                  `${validation.errors.length} Blocking Errors`,
                )}
          </Badge>
          {validation.suggestions.length > 0 && (
            <Badge variant="warning">
              {tBi(
                locale,
                `${validation.suggestions.length} gợi ý kiến trúc`,
                `${validation.suggestions.length} suggestions`,
              )}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetStarter}
            className="h-7 gap-1 text-xs"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Khôi phục Starter", "Reset Starter")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenInPlayground}
            className="h-7 gap-1 text-xs"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Mở Playground", "Open Playground")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!validation.validForSimulation}
            onClick={handleRunDesBenchmark}
            className="h-7 gap-1 text-xs"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Kiểm thử DES", "Run DES Benchmark")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Canvas + Telemetry */}
        <div className="space-y-4 lg:col-span-7">
          <TopologyViewportHost
            document={document}
            snapshot={simReport?.finalSnapshot ?? null}
            heightClassName="h-[360px]"
          />

          {simReport && (
            <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular sm:grid-cols-4">
              <div className="rounded border border-border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">Completed RPS</div>
                <div className="mt-0.5 text-sm font-semibold">
                  {simReport.throughput.completedRps.toFixed(1)}
                </div>
              </div>
              <div className="rounded border border-border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">p95 Latency</div>
                <div className="mt-0.5 text-sm font-semibold">
                  {simReport.latency.p95LatencyMs.toFixed(1)} ms
                </div>
              </div>
              <div className="rounded border border-border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">Availability</div>
                <div className="mt-0.5 text-sm font-semibold">
                  {simReport.availability.overallAvailabilityPct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded border border-border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">Est. Cost</div>
                <div className="mt-0.5 text-sm font-semibold">
                  ${simReport.modeledCost.monthlyUsd}/mo
                </div>
              </div>
            </div>
          )}

          {/* Validation Alerts */}
          {(validation.errors.length > 0 || validation.suggestions.length > 0) && (
            <Card>
              <CardContent className="space-y-1.5 p-3 text-xs">
                {validation.errors.map((err) => (
                  <div key={err.id} className="flex items-start gap-2 text-danger">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{locale === "vi" ? err.messageVi : err.messageEn}</span>
                  </div>
                ))}
                {validation.suggestions.slice(0, 3).map((sug) => (
                  <div
                    key={sug.id}
                    className="flex items-start gap-2 text-muted-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                    <span>{locale === "vi" ? sug.messageVi : sug.messageEn}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Component Add + Wiring + Selected Node Tuning */}
        <div className="space-y-3 lg:col-span-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold">
                {tBi(locale, "Thêm Thành phần Hệ thống", "Add Component")}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex gap-2">
              <select
                value={newNodeKind}
                onChange={(e) =>
                  setNewNodeKind(e.target.value as PlaygroundComponentKind)
                }
                className="h-8 flex-1 rounded border border-border bg-background px-2 text-xs"
              >
                {COMPONENT_CATALOG.filter((c) => c.kind !== "client").map((c) => (
                  <option key={c.kind} value={c.kind}>
                    {locale === "vi" ? c.labelVi : c.labelEn}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                onClick={handleAddNode}
                className="h-8 gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Thêm", "Add")}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-1.5 text-xs font-semibold">
                <Link2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {tBi(locale, "Kết nối Nodes", "Wire Connections")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center gap-1.5">
                <select
                  value={wireSourceId}
                  onChange={(e) => setWireSourceId(e.target.value)}
                  className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-[11px]"
                >
                  {document.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
                <span>→</span>
                <select
                  value={wireTargetId}
                  onChange={(e) => setWireTargetId(e.target.value)}
                  className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-[11px]"
                >
                  {document.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddConnection}
                  className="h-7 px-2 text-[11px]"
                >
                  {tBi(locale, "Nối", "Link")}
                </Button>
              </div>

              <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
                {document.connections.map((conn) => (
                  <div
                    key={conn.id}
                    className="flex items-center justify-between rounded border border-border/60 bg-background px-2 py-1 text-[11px]"
                  >
                    <span className="truncate font-mono-tabular">
                      {conn.sourceId} → {conn.targetId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveConnection(conn.id)}
                      className="text-muted-foreground hover:text-danger"
                      aria-label="Remove connection"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold">
                {tBi(locale, "Cấu hình Node đang chọn", "Node Configuration")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <select
                  value={selectedNode?.id ?? ""}
                  onChange={(e) => setSelectedNodeId(e.target.value)}
                  className="h-8 flex-1 rounded border border-border bg-background px-2 text-xs"
                >
                  {document.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label} ({n.kind})
                    </option>
                  ))}
                </select>
                {selectedNode && document.nodes.length > 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => handleRemoveNode(selectedNode.id)}
                    aria-label="Delete selected node"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                )}
              </div>

              {selectedNode && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px]">
                    <span className="text-muted-foreground">Concurrency</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={selectedNode.config?.maxConcurrency ?? 16}
                      onChange={(e) =>
                        updateSelectedNodeConfig({
                          maxConcurrency: Math.max(1, Number(e.target.value || 1)),
                        })
                      }
                      className="h-7 w-full rounded border border-border bg-background px-2 font-mono-tabular"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="text-muted-foreground">Latency (ms)</span>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={selectedNode.config?.processingLatencyMs ?? 12}
                      onChange={(e) =>
                        updateSelectedNodeConfig({
                          processingLatencyMs: Math.max(1, Number(e.target.value || 1)),
                        })
                      }
                      className="h-7 w-full rounded border border-border bg-background px-2 font-mono-tabular"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.config?.rateLimitEnabled)}
                      onChange={(e) =>
                        updateSelectedNodeConfig({
                          rateLimitEnabled: e.target.checked,
                        })
                      }
                    />
                    <span>Rate Limit</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.config?.circuitBreakerEnabled)}
                      onChange={(e) =>
                        updateSelectedNodeConfig({
                          circuitBreakerEnabled: e.target.checked,
                        })
                      }
                    />
                    <span>Circuit Breaker</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.config?.singleflightEnabled)}
                      onChange={(e) =>
                        updateSelectedNodeConfig({
                          singleflightEnabled: e.target.checked,
                        })
                      }
                    />
                    <span>Singleflight</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.config?.loadSheddingEnabled)}
                      onChange={(e) =>
                        updateSelectedNodeConfig({
                          loadSheddingEnabled: e.target.checked,
                        })
                      }
                    />
                    <span>Load Shedding</span>
                  </label>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
