"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Flame,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { shuffleOptionsDeterministically } from "@/lib/shuffleOptions";
import type {
  ChaosScenarioDefinition,
  ChaosScenarioFaultRule,
} from "@/content/schemas/chaos";
import type {
  ChaosExperimentReport,
  ChaosFaultCategory,
  SteadyStateHypothesis,
} from "@/engine/chaos/chaosRunner";
import {
  CHAOS_FAULT_CATALOG,
  getChaosFaultCatalogItem,
} from "@/lib/chaos/faultCatalog";
import {
  runChaosWorkflowTriad,
  verifyChaosReplayDeterminism,
  type ChaosWorkflowTriadResult,
} from "@/lib/chaos/runner";
import {
  applyChaosHardeningLevers,
  getDefaultChaosHardeningState,
} from "@/lib/chaos/scenarioTransform";
import { tBi } from "@/lib/i18n";
import { useChaosProgressStore } from "@/stores/chaosProgressStore";
import { useLocale } from "@/stores/localeStore";
import {
  PLAYGROUND_GUEST_DRAFT_KEY,
  type PlaygroundGuestDraftPayload,
} from "@/stores/playgroundStore";
import { TopologyViewportHost } from "./ChaosTopologyViewport";

export interface ChaosScenarioStudioClientProps {
  readonly scenario: ChaosScenarioDefinition;
  readonly previousScenario: { readonly slug: string; readonly titleVi: string; readonly titleEn: string } | null;
  readonly nextScenario: { readonly slug: string; readonly titleVi: string; readonly titleEn: string } | null;
}

const WORKFLOW_STEPS = [
  { num: 1, key: "steady", vi: "1. Steady-State", en: "1. Steady-State" },
  { num: 2, key: "baseline", vi: "2. Baseline", en: "2. Baseline" },
  { num: 3, key: "inject", vi: "3. Tiêm lỗi", en: "3. Inject Faults" },
  { num: 4, key: "observe", vi: "4. Quan sát", en: "4. Observe" },
  { num: 5, key: "rca", vi: "5. Nguyên nhân gốc", en: "5. Root Cause" },
  { num: 6, key: "harden", vi: "6. Cải tiến", en: "6. Harden" },
  { num: 7, key: "rerun", vi: "7. Chạy lại", en: "7. Re-Run" },
  { num: 8, key: "compare", vi: "8. So sánh & Replay", en: "8. Compare & Replay" },
] as const;

type WorkflowStepKey = (typeof WORKFLOW_STEPS)[number]["key"];

export function ChaosScenarioStudioClient({
  scenario,
  previousScenario,
  nextScenario,
}: ChaosScenarioStudioClientProps): React.JSX.Element {
  const locale = useLocale();
  const router = useRouter();

  const markVisited = useChaosProgressStore((s) => s.markVisited);
  const markBaselineRun = useChaosProgressStore((s) => s.markBaselineRun);
  const markFaultedRun = useChaosProgressStore((s) => s.markFaultedRun);
  const markRootCauseSolved = useChaosProgressStore((s) => s.markRootCauseSolved);
  const markHardenedRun = useChaosProgressStore((s) => s.markHardenedRun);
  const markReplayVerified = useChaosProgressStore((s) => s.markReplayVerified);
  const hydrate = useChaosProgressStore((s) => s.hydrate);

  const [activeStep, setActiveStep] = React.useState<WorkflowStepKey>("steady");

  // Step 1: Steady state hypothesis
  const [hypothesis, setHypothesis] = React.useState<SteadyStateHypothesis>(
    () => ({ ...scenario.steadyState.hypothesis }),
  );

  // Step 3: Fault schedule (editable + custom 17-fault injector)
  const [faultRules, setFaultRules] = React.useState<ChaosScenarioFaultRule[]>(
    () => [...scenario.defaultFaultRules],
  );
  const [customCategory, setCustomCategory] =
    React.useState<ChaosFaultCategory>(scenario.primaryFaultType);
  const [customTriggerMs, setCustomTriggerMs] = React.useState<number>(2000);
  const [customRecoveryMs, setCustomRecoveryMs] = React.useState<number>(5000);
  const [customTargetNodeId, setCustomTargetNodeId] = React.useState<string>(
    scenario.baselineDocument.nodes[1]?.id ??
      scenario.baselineDocument.nodes[0]?.id ??
      "",
  );
  const [customTargetEdgeId, setCustomTargetEdgeId] = React.useState<string>(
    scenario.baselineDocument.connections[0]?.id ?? "",
  );

  // Step 5: RCA answer
  const [selectedRcaOption, setSelectedRcaOption] = React.useState<string>("");

  // Step 6: Hardening levers
  const defaultHardening = React.useMemo(
    () => getDefaultChaosHardeningState(scenario),
    [scenario],
  );
  const [activeModuleIds, setActiveModuleIds] = React.useState<string[]>(
    defaultHardening.activeModuleIds,
  );
  const [leverValues, setLeverValues] = React.useState<
    Record<string, string | number | boolean>
  >(defaultHardening.leverValues);

  // Simulation outputs & replay
  const [triadResult, setTriadResult] =
    React.useState<ChaosWorkflowTriadResult | null>(null);
  const [hasBaselineRun, setHasBaselineRun] = React.useState(false);
  const [hasFaultedRun, setHasFaultedRun] = React.useState(false);
  const [hasHardenedRun, setHasHardenedRun] = React.useState(false);
  const [replayStatus, setReplayStatus] = React.useState<{
    readonly exactMatch: boolean;
    readonly report: ChaosExperimentReport;
  } | null>(null);
  const [inspectRun, setInspectRun] = React.useState<
    "baseline" | "faulted" | "hardened"
  >("faulted");

  React.useEffect(() => {
    hydrate();
    markVisited(scenario.id);
  }, [hydrate, markVisited, scenario.id]);

  const previewHardenedDoc = React.useMemo(
    () => applyChaosHardeningLevers(scenario, activeModuleIds, leverValues),
    [activeModuleIds, leverValues, scenario],
  );

  const executeTriad = React.useCallback(
    (
      nextModuleIds: ReadonlyArray<string>,
      nextLevers: Record<string, string | number | boolean>,
      nextRules: ReadonlyArray<ChaosScenarioFaultRule>,
      nextHyp: SteadyStateHypothesis,
    ): ChaosWorkflowTriadResult => {
      const result = runChaosWorkflowTriad(
        scenario,
        nextModuleIds,
        nextLevers,
        {
          customRules: nextRules,
          hypothesisOverride: nextHyp,
          locale,
        },
      );
      setTriadResult(result);
      setReplayStatus(null);
      return result;
    },
    [locale, scenario],
  );

  const handleRunBaseline = (): void => {
    executeTriad(activeModuleIds, leverValues, faultRules, hypothesis);
    setHasBaselineRun(true);
    markBaselineRun(scenario.id);
    setInspectRun("baseline");
  };

  const handleRunFaulted = (): void => {
    executeTriad(activeModuleIds, leverValues, faultRules, hypothesis);
    setHasBaselineRun(true);
    setHasFaultedRun(true);
    markBaselineRun(scenario.id);
    markFaultedRun(scenario.id);
    setInspectRun("faulted");
    setActiveStep("observe");
  };

  const handleRunHardened = (): void => {
    const res = executeTriad(
      activeModuleIds,
      leverValues,
      faultRules,
      hypothesis,
    );
    setHasBaselineRun(true);
    setHasFaultedRun(true);
    setHasHardenedRun(true);
    markBaselineRun(scenario.id);
    markFaultedRun(scenario.id);
    markHardenedRun(
      scenario.id,
      res.comparison.hardenedSteadyStatePassed,
    );
    setInspectRun("hardened");
    setActiveStep("compare");
  };

  const handleApplyRecommendedAndRun = (): void => {
    const recMods = [...scenario.recommendedHardening.activeModuleIds];
    const recLevers = {
      ...defaultHardening.leverValues,
      ...scenario.recommendedHardening.leverValues,
    };
    setActiveModuleIds(recMods);
    setLeverValues(recLevers);
    const res = executeTriad(recMods, recLevers, faultRules, hypothesis);
    setHasBaselineRun(true);
    setHasFaultedRun(true);
    setHasHardenedRun(true);
    markBaselineRun(scenario.id);
    markFaultedRun(scenario.id);
    markHardenedRun(
      scenario.id,
      res.comparison.hardenedSteadyStatePassed,
    );
    setInspectRun("hardened");
    setActiveStep("compare");
  };

  const handleAddCustomFault = (): void => {
    const meta = getChaosFaultCatalogItem(customCategory);
    const nextRule: ChaosScenarioFaultRule = {
      id: `custom-${faultRules.length + 1}-${Date.now().toString(36)}`,
      category: customCategory,
      label: {
        vi: `${meta.labelVi} (Tùy chỉnh)`,
        en: `${meta.labelEn} (Custom)`,
      },
      triggerAtMs: Math.max(0, Math.min(scenario.durationMs - 500, customTriggerMs)),
      recoveryAtMs:
        customRecoveryMs > customTriggerMs && customRecoveryMs <= scenario.durationMs
          ? customRecoveryMs
          : undefined,
      targetNodeId:
        meta.targetKindHint === "node" || meta.targetKindHint === "client"
          ? customTargetNodeId
          : undefined,
      targetEdgeId:
        meta.targetKindHint === "edge" ? customTargetEdgeId : undefined,
      targetNodeIds:
        meta.targetKindHint === "multi_node" || meta.targetKindHint === "region"
          ? scenario.baselineDocument.nodes
              .filter((n) => n.kind !== "client")
              .slice(0, 2)
              .map((n) => n.id)
          : undefined,
      targetEdgeIds:
        customCategory === "network_partition" && customTargetEdgeId
          ? [customTargetEdgeId]
          : undefined,
    };
    setFaultRules((prev) => [...prev, nextRule]);
  };

  const handleVerifyReplay = (): void => {
    if (!triadResult) return;
    const targetReport =
      inspectRun === "baseline"
        ? triadResult.baselineReport
        : inspectRun === "hardened"
          ? triadResult.hardenedReport
          : triadResult.faultedReport;
    const verification = verifyChaosReplayDeterminism(
      targetReport.replaySpec,
      targetReport,
    );
    setReplayStatus({
      exactMatch: verification.exactMatch,
      report: verification.replayedReport,
    });
    if (verification.exactMatch) {
      markReplayVerified(scenario.id);
    }
  };

  const handleOpenInPlayground = (useHardened: boolean): void => {
    if (typeof window === "undefined") return;
    const doc = useHardened ? previewHardenedDoc : scenario.baselineDocument;
    const payload: PlaygroundGuestDraftPayload = {
      schemaVersion: 2,
      title: `${locale === "vi" ? scenario.title.vi : scenario.title.en} (${
        useHardened ? "Hardened" : "Baseline"
      })`,
      description: locale === "vi" ? scenario.subtitle.vi : scenario.subtitle.en,
      document: doc,
      savedAtIso: new Date().toISOString(),
    };
    window.localStorage.setItem(
      PLAYGROUND_GUEST_DRAFT_KEY,
      JSON.stringify(payload),
    );
    router.push("/playground");
  };

  const activeReport: ChaosExperimentReport | null = triadResult
    ? inspectRun === "baseline"
      ? triadResult.baselineReport
      : inspectRun === "hardened"
        ? triadResult.hardenedReport
        : triadResult.faultedReport
    : null;

  const activeDoc =
    inspectRun === "hardened"
      ? triadResult?.hardenedDocument ?? previewHardenedDoc
      : triadResult?.baselineDocument ?? scenario.baselineDocument;

  const chartData = React.useMemo(() => {
    if (!activeReport) return [];
    return activeReport.timeSeries.map((b) => ({
      timeSec: Number((b.simTimeMs / 1000).toFixed(2)),
      simTimeMs: b.simTimeMs,
      errorPct: Number((b.windowErrorRate * 100).toFixed(1)),
      p95Ms: Number(b.p95LatencyMs.toFixed(1)),
      queueDepth: b.queueDepth,
      completedRps: Number(b.completedRps.toFixed(1)),
    }));
  }, [activeReport]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/chaos"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {tBi(locale, "Danh sách Chaos Lab", "Chaos Scenarios")}
            </Link>
            <span className="font-mono-tabular rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              #{String(scenario.number).padStart(2, "0")}
            </span>
            <DifficultyBadge difficulty={scenario.difficulty} />
            <Badge variant="warning">
              {locale === "vi"
                ? getChaosFaultCatalogItem(scenario.primaryFaultType).labelVi
                : getChaosFaultCatalogItem(scenario.primaryFaultType).labelEn}
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {locale === "vi" ? scenario.title.vi : scenario.title.en}
          </h1>
          <p className="text-xs text-muted-foreground">
            {locale === "vi" ? scenario.subtitle.vi : scenario.subtitle.en}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleOpenInPlayground(hasHardenedRun)}
            className="gap-1.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Mở trong Playground", "Open in Playground")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleApplyRecommendedAndRun}
            className="gap-1.5 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Chạy Toàn bộ 8 Bước", "Run Full 8-Step Triad")}
          </Button>
        </div>
      </div>

      {/* 8-Step Stepper */}
      <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-2 sm:grid-cols-4 lg:grid-cols-8">
        {WORKFLOW_STEPS.map((step) => {
          const isCurrent = activeStep === step.key;
          const isDone =
            (step.key === "baseline" && hasBaselineRun) ||
            (step.key === "inject" && hasFaultedRun) ||
            (step.key === "observe" && hasFaultedRun) ||
            (step.key === "rca" &&
              selectedRcaOption === scenario.rootCauseAnalysis.correctOptionId) ||
            (step.key === "rerun" && hasHardenedRun) ||
            (step.key === "compare" && replayStatus?.exactMatch);
          return (
            <button
              key={step.key}
              type="button"
              onClick={() => setActiveStep(step.key)}
              className={`flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                isCurrent
                  ? "bg-accent text-accent-foreground"
                  : isDone
                    ? "bg-success/15 text-success hover:bg-success/20"
                    : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="truncate">
                {locale === "vi" ? step.vi : step.en}
              </span>
              {isDone && !isCurrent && (
                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Step 1: Steady State Definition */}
      {activeStep === "steady" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              {tBi(
                locale,
                "Bước 1 — Định nghĩa Giả thuyết Steady-State (Trạng thái Ổn định)",
                "Step 1 — Define Expected Steady-State Hypothesis",
              )}
            </CardTitle>
            <CardDescription className="text-xs">
              {locale === "vi"
                ? scenario.steadyState.description.vi
                : scenario.steadyState.description.en}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {hypothesis.maxErrorRate !== undefined && (
                <div className="space-y-1 rounded-md border border-border bg-background p-3">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {tBi(locale, "Tỉ lệ lỗi tối đa (%)", "Max Error Rate (%)")}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={Math.round(hypothesis.maxErrorRate * 100)}
                    onChange={(e) =>
                      setHypothesis((h) => ({
                        ...h,
                        maxErrorRate: Math.max(
                          0.01,
                          Math.min(1, Number(e.target.value || 5) / 100),
                        ),
                      }))
                    }
                    className="h-8 text-xs font-mono-tabular"
                  />
                </div>
              )}

              {hypothesis.maxP95LatencyMs !== undefined && (
                <div className="space-y-1 rounded-md border border-border bg-background p-3">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {tBi(locale, "Ngưỡng p95 tối đa (ms)", "Max p95 Latency (ms)")}
                  </label>
                  <Input
                    type="number"
                    min={10}
                    max={5000}
                    value={hypothesis.maxP95LatencyMs}
                    onChange={(e) =>
                      setHypothesis((h) => ({
                        ...h,
                        maxP95LatencyMs: Math.max(10, Number(e.target.value || 100)),
                      }))
                    }
                    className="h-8 text-xs font-mono-tabular"
                  />
                </div>
              )}

              {hypothesis.minCompletedRps !== undefined && (
                <div className="space-y-1 rounded-md border border-border bg-background p-3">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {tBi(locale, "Throughput tối thiểu (RPS)", "Min Completed RPS")}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={10000}
                    value={hypothesis.minCompletedRps}
                    onChange={(e) =>
                      setHypothesis((h) => ({
                        ...h,
                        minCompletedRps: Math.max(1, Number(e.target.value || 30)),
                      }))
                    }
                    className="h-8 text-xs font-mono-tabular"
                  />
                </div>
              )}

              {hypothesis.maxQueueDepth !== undefined && (
                <div className="space-y-1 rounded-md border border-border bg-background p-3">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {tBi(locale, "Hàng đợi tối đa", "Max Queue Depth")}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={10000}
                    value={hypothesis.maxQueueDepth}
                    onChange={(e) =>
                      setHypothesis((h) => ({
                        ...h,
                        maxQueueDepth: Math.max(1, Number(e.target.value || 40)),
                      }))
                    }
                    className="h-8 text-xs font-mono-tabular"
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold">
                {tBi(locale, "Tiêu chí nghiệm thu", "Acceptance Criteria")}
              </div>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {scenario.steadyState.criteriaLabels.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>{locale === "vi" ? item.vi : item.en}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  handleRunBaseline();
                  setActiveStep("baseline");
                }}
                className="gap-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Tiếp tục: Chạy Baseline", "Next: Run Baseline")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Baseline Run */}
      {activeStep === "baseline" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Bước 2 — Topology & Mô phỏng Baseline (Không có lỗi)",
                  "Step 2 — Healthy Baseline Topology & Simulation",
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                {tBi(
                  locale,
                  `Seed ${scenario.defaultSeed} · Tải ${scenario.trafficProfile.rps} RPS · Thời lượng ${(scenario.durationMs / 1000).toFixed(1)}s`,
                  `Seed ${scenario.defaultSeed} · Traffic ${scenario.trafficProfile.rps} RPS · Duration ${(scenario.durationMs / 1000).toFixed(1)}s`,
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TopologyViewportHost
                document={scenario.baselineDocument}
                snapshot={triadResult?.baselineReport.finalSnapshot ?? null}
              />
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(locale, "Kết quả Baseline", "Baseline Telemetry")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!triadResult ? (
                <Button
                  type="button"
                  onClick={handleRunBaseline}
                  className="w-full gap-1.5 text-xs"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {tBi(locale, "Chạy Mô phỏng Baseline", "Run Baseline Simulation")}
                </Button>
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-md border border-border bg-background p-3">
                    <span className="text-xs font-medium">
                      {tBi(locale, "Trạng thái Steady-State", "Steady-State Status")}
                    </span>
                    <Badge
                      variant={
                        triadResult.comparison.baselineSteadyStatePassed
                          ? "success"
                          : "danger"
                      }
                    >
                      {triadResult.comparison.baselineSteadyStatePassed
                        ? tBi(locale, "ĐẠT STEADY-STATE", "STEADY-STATE PASS")
                        : tBi(locale, "VI PHẠM", "BREACHED")}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                    <div className="rounded border border-border p-2.5">
                      <div className="text-[10px] text-muted-foreground">Completed RPS</div>
                      <div className="mt-1 text-sm font-semibold">
                        {triadResult.baselineReport.finalSnapshot.metrics.completedRps.toFixed(1)}
                      </div>
                    </div>
                    <div className="rounded border border-border p-2.5">
                      <div className="text-[10px] text-muted-foreground">p95 Latency</div>
                      <div className="mt-1 text-sm font-semibold">
                        {triadResult.baselineReport.finalSnapshot.metrics.p95LatencyMs.toFixed(1)} ms
                      </div>
                    </div>
                    <div className="rounded border border-border p-2.5">
                      <div className="text-[10px] text-muted-foreground">Error Rate</div>
                      <div className="mt-1 text-sm font-semibold">
                        {(triadResult.baselineReport.finalSnapshot.metrics.errorRate * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div className="rounded border border-border p-2.5">
                      <div className="text-[10px] text-muted-foreground">Peak Queue</div>
                      <div className="mt-1 text-sm font-semibold">
                        {triadResult.baselineReport.recoveryMetrics.peakQueueDepth}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveStep("inject")}
                  className="gap-1.5 text-xs"
                >
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  {tBi(locale, "Bước 3: Tiêm lỗi", "Step 3: Inject Faults")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step 3: Inject Controlled Faults (including Custom 17-Fault Injector) */}
      {activeStep === "inject" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Bước 3 — Lịch trình Tiêm lỗi Có Kiểm soát",
                  "Step 3 — Controlled Fault Injection Schedule",
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                {tBi(
                  locale,
                  "Các sự cố sẽ tự động kích hoạt và phục hồi theo mốc thời gian ảo DES.",
                  "Scheduled faults trigger and optionally recover at deterministic virtual timestamps.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {faultRules.map((rule) => {
                const cat = getChaosFaultCatalogItem(rule.category);
                return (
                  <div
                    key={rule.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-border bg-background p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="warning">
                          {locale === "vi" ? cat.labelVi : cat.labelEn}
                        </Badge>
                        <span className="font-mono-tabular text-[11px] text-muted-foreground">
                          @ {(rule.triggerAtMs / 1000).toFixed(2)}s
                          {rule.recoveryAtMs !== undefined
                            ? ` → ${(rule.recoveryAtMs / 1000).toFixed(2)}s`
                            : ""}
                        </span>
                      </div>
                      <div className="text-xs font-medium">
                        {locale === "vi" ? rule.label.vi : rule.label.en}
                      </div>
                    </div>
                    {faultRules.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setFaultRules((prev) =>
                            prev.filter((r) => r.id !== rule.id),
                          )
                        }
                        aria-label={tBi(locale, "Xóa lỗi", "Remove fault")}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFaultRules([...scenario.defaultFaultRules])}
                  className="gap-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {tBi(locale, "Khôi phục lịch gốc", "Reset Default Schedule")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleRunFaulted}
                  className="gap-1.5 text-xs"
                >
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  {tBi(
                    locale,
                    "Tiêm lỗi & Quan sát Hệ thống",
                    "Inject Faults & Observe",
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Thêm Lỗi Tùy chỉnh (17 Chế độ Chaos)",
                  "Add Custom Fault (All 17 Modes)",
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  {tBi(locale, "Loại sự cố", "Fault Category")}
                </label>
                <select
                  value={customCategory}
                  onChange={(e) =>
                    setCustomCategory(e.target.value as ChaosFaultCategory)
                  }
                  className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
                >
                  {CHAOS_FAULT_CATALOG.map((c) => (
                    <option key={c.category} value={c.category}>
                      {locale === "vi" ? c.labelVi : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Trigger (ms)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={scenario.durationMs - 250}
                    step={250}
                    value={customTriggerMs}
                    onChange={(e) => setCustomTriggerMs(Number(e.target.value || 1000))}
                    className="h-8 text-xs font-mono-tabular"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Recovery (ms)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={scenario.durationMs}
                    step={250}
                    value={customRecoveryMs}
                    onChange={(e) => setCustomRecoveryMs(Number(e.target.value || 0))}
                    className="h-8 text-xs font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    {tBi(locale, "Node mục tiêu", "Target Node")}
                  </label>
                  <select
                    value={customTargetNodeId}
                    onChange={(e) => setCustomTargetNodeId(e.target.value)}
                    className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
                  >
                    {scenario.baselineDocument.nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label} ({n.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    {tBi(locale, "Liên kết mục tiêu", "Target Link")}
                  </label>
                  <select
                    value={customTargetEdgeId}
                    onChange={(e) => setCustomTargetEdgeId(e.target.value)}
                    className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
                  >
                    {scenario.baselineDocument.connections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.sourceId} → {c.targetId}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomFault}
                className="w-full gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Thêm vào Lịch trình Lỗi", "Add to Fault Schedule")}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step 4: Observe System Behavior (3D/2D + Charts + Incident Markers + Event Timeline + Recovery Metrics) */}
      {activeStep === "observe" && (
        <div className="space-y-4">
          {!triadResult ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <p className="text-xs text-muted-foreground">
                  {tBi(
                    locale,
                    "Chạy kịch bản tiêm lỗi để xem dòng thời gian sự cố, chỉ số phục hồi và biểu đồ telemetry.",
                    "Run the fault injection schedule to inspect incident timelines, recovery metrics, and telemetry charts.",
                  )}
                </p>
                <Button type="button" size="sm" onClick={handleRunFaulted}>
                  {tBi(locale, "Chạy Ngay", "Run Faulted Experiment")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(["baseline", "faulted", "hardened"] as const).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      size="sm"
                      variant={inspectRun === mode ? "default" : "outline"}
                      onClick={() => setInspectRun(mode)}
                      className="h-7 text-xs"
                    >
                      {mode === "baseline"
                        ? "Baseline"
                        : mode === "faulted"
                          ? tBi(locale, "Khi bị Lỗi", "Faulted")
                          : tBi(locale, "Đã Gia cố", "Hardened")}
                    </Button>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveStep("rca")}
                  className="h-7 gap-1.5 text-xs"
                >
                  {tBi(locale, "Bước 5: Phân tích Nguyên nhân gốc", "Step 5: Root Cause")}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>

              {/* Recovery Metrics Strip */}
              {activeReport && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Availability sự cố", "Incident Avail.")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-base font-semibold">
                        {activeReport.recoveryMetrics.availabilityDuringIncidentPct}%
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Đỉnh Tỉ lệ Lỗi", "Peak Error Rate")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-base font-semibold">
                        {(activeReport.recoveryMetrics.peakErrorRate * 100).toFixed(1)}%
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Đỉnh p95", "Peak p95")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-base font-semibold">
                        {activeReport.recoveryMetrics.peakP95LatencyMs.toFixed(0)} ms
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Thời gian phát hiện (TTD)", "Time to Detect")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-base font-semibold">
                        {activeReport.recoveryMetrics.timeToDetectBreachMs !== null
                          ? `${activeReport.recoveryMetrics.timeToDetectBreachMs} ms`
                          : "—"}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Thời gian phục hồi (MTTR)", "Time to Recover")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-base font-semibold">
                        {activeReport.recoveryMetrics.timeToRecoverMs !== null
                          ? `${activeReport.recoveryMetrics.timeToRecoverMs} ms`
                          : activeReport.recoveryMetrics.firstBreachAtMs !== null
                            ? tBi(locale, "Chưa hồi phục", "Unrecovered")
                            : tBi(locale, "Ổn định", "Steady")}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Thời lượng suy giảm", "Degraded Window")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-base font-semibold">
                        {activeReport.recoveryMetrics.degradedWindowDurationMs} ms
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-6">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      {tBi(locale, "Topology Trạng thái cuối", "End-of-Run Topology State")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <TopologyViewportHost
                      document={activeDoc}
                      snapshot={activeReport?.finalSnapshot ?? null}
                      heightClassName="h-[320px]"
                    />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-6">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      {tBi(
                        locale,
                        "Biểu đồ Dòng thời gian & Incident Markers",
                        "Time-Series Telemetry & Incident Markers",
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {chartData.length > 1 ? (
                      (() => {
                        const maxP95 = Math.max(
                          100,
                          ...chartData.map((d) => d.p95Ms),
                        );
                        const w = 520;
                        const h = 220;
                        const pad = 28;
                        const innerW = w - pad * 2;
                        const innerH = h - pad * 2;
                        const maxTime = Math.max(
                          1,
                          chartData[chartData.length - 1]?.simTimeMs ?? scenario.durationMs,
                        );
                        const toX = (ms: number) =>
                          pad + (ms / maxTime) * innerW;
                        const errPath = chartData
                          .map(
                            (d, idx) =>
                              `${idx === 0 ? "M" : "L"}${toX(d.simTimeMs).toFixed(1)},${(
                                pad +
                                innerH -
                                (Math.min(100, d.errorPct) / 100) * innerH
                              ).toFixed(1)}`,
                          )
                          .join(" ");
                        const p95Path = chartData
                          .map(
                            (d, idx) =>
                              `${idx === 0 ? "M" : "L"}${toX(d.simTimeMs).toFixed(1)},${(
                                pad +
                                innerH -
                                (d.p95Ms / maxP95) * innerH
                              ).toFixed(1)}`,
                          )
                          .join(" ");

                        return (
                          <div className="space-y-2">
                            <svg
                              viewBox={`0 0 ${w} ${h}`}
                              className="h-[240px] w-full rounded border border-border bg-background/60"
                              role="img"
                              aria-label={tBi(
                                locale,
                                "Biểu đồ tỉ lệ lỗi và p95 theo thời gian",
                                "Error rate and p95 latency time-series chart",
                              )}
                            >
                              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                                const y = pad + innerH * (1 - frac);
                                return (
                                  <g key={frac}>
                                    <line
                                      x1={pad}
                                      y1={y}
                                      x2={w - pad}
                                      y2={y}
                                      stroke="currentColor"
                                      strokeOpacity={0.12}
                                      strokeDasharray="3 3"
                                    />
                                    <text
                                      x={4}
                                      y={y + 3}
                                      fontSize={9}
                                      fill="currentColor"
                                      opacity={0.6}
                                    >
                                      {Math.round(frac * 100)}%
                                    </text>
                                    <text
                                      x={w - pad + 4}
                                      y={y + 3}
                                      fontSize={9}
                                      fill="#38bdf8"
                                      opacity={0.75}
                                    >
                                      {Math.round(frac * maxP95)}ms
                                    </text>
                                  </g>
                                );
                              })}

                              {activeReport?.incidentMarkers.map((m) => {
                                const x = toX(m.timestampMs);
                                const stroke =
                                  m.kind === "steady_state_restored"
                                    ? "#22c55e"
                                    : m.kind === "steady_state_breached"
                                      ? "#ef4444"
                                      : "#f59e0b";
                                return (
                                  <line
                                    key={m.id}
                                    x1={x}
                                    y1={pad}
                                    x2={x}
                                    y2={h - pad}
                                    stroke={stroke}
                                    strokeWidth={1.5}
                                    strokeDasharray="4 3"
                                  />
                                );
                              })}

                              <path
                                d={errPath}
                                fill="none"
                                stroke="#ef4444"
                                strokeWidth={2}
                              />
                              <path
                                d={p95Path}
                                fill="none"
                                stroke="#38bdf8"
                                strokeWidth={2}
                              />
                              <text
                                x={pad}
                                y={h - 6}
                                fontSize={9}
                                fill="currentColor"
                                opacity={0.65}
                              >
                                0s
                              </text>
                              <text
                                x={w - pad - 20}
                                y={h - 6}
                                fontSize={9}
                                fill="currentColor"
                                opacity={0.65}
                              >
                                {(maxTime / 1000).toFixed(1)}s
                              </text>
                            </svg>

                            <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2 w-4 rounded-xs bg-[#ef4444]" />
                                {tBi(locale, "Tỉ lệ lỗi (%)", "Error Rate (%)")}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2 w-4 rounded-xs bg-[#38bdf8]" />
                                p95 Latency (ms)
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-3 w-0.5 border-l-2 border-dashed border-warning" />
                                {tBi(locale, "Mốc Sự cố", "Incident Markers")}
                              </span>
                            </div>
                          </div>
                        );
                      })()
                    ) : null}
                  </CardContent>
                </Card>
              </div>

              {/* Incident Markers & Event Timeline */}
              {activeReport && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
                      {tBi(
                        locale,
                        "Dòng thời gian Sự cố & Sự kiện Hệ thống",
                        "Incident Markers & Domain Event Timeline",
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {tBi(locale, "Mốc Sự cố (Incident Markers)", "Incident Markers")}
                      </div>
                      <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                        {activeReport.incidentMarkers.map((marker) => (
                          <div
                            key={marker.id}
                            className="flex items-center justify-between gap-2 rounded border border-border bg-background px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate font-medium">
                              {marker.title}
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11px] text-muted-foreground">
                              T+{(marker.timestampMs / 1000).toFixed(2)}s
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {tBi(locale, "Nhật ký Sự kiện DES", "DES Domain Events")}
                      </div>
                      <div className="max-h-48 space-y-1 overflow-y-auto pr-1 font-mono-tabular text-[11px]">
                        {activeReport.keyEvents.slice(0, 30).map((ev) => (
                          <div
                            key={ev.id}
                            className="flex items-start gap-2 rounded border border-border/60 bg-background px-2 py-1"
                          >
                            <span className="shrink-0 text-accent">
                              [{(ev.timestampMs / 1000).toFixed(2)}s]
                            </span>
                            <span className="text-muted-foreground">
                              {ev.kind}: {ev.message}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* Step 5: Root Cause Analysis */}
      {activeStep === "rca" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              {tBi(
                locale,
                "Bước 5 — Chẩn đoán & Xác định Nguyên nhân Gốc rễ",
                "Step 5 — Identify Root Cause & Failure Propagation",
              )}
            </CardTitle>
            <CardDescription className="text-xs">
              {locale === "vi"
                ? scenario.rootCauseAnalysis.symptomSummary.vi
                : scenario.rootCauseAnalysis.symptomSummary.en}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border border-warning/40 bg-warning/5 p-3 text-xs">
              <div className="font-semibold text-foreground">
                {tBi(locale, "Chuỗi lan truyền lỗi", "Propagation Chain")}
              </div>
              <p className="mt-1 text-muted-foreground">
                {locale === "vi"
                  ? scenario.rootCauseAnalysis.propagationSummary.vi
                  : scenario.rootCauseAnalysis.propagationSummary.en}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold">
                {locale === "vi"
                  ? scenario.rootCauseAnalysis.diagnosticQuestion.vi
                  : scenario.rootCauseAnalysis.diagnosticQuestion.en}
              </div>
              <div className="space-y-2">
                {shuffleOptionsDeterministically(
                  scenario.rootCauseAnalysis.options,
                  `${scenario.id}:rca`,
                ).map((opt) => {
                  const chosen = selectedRcaOption === opt.id;
                  const isCorrect =
                    opt.id === scenario.rootCauseAnalysis.correctOptionId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedRcaOption(opt.id);
                        if (isCorrect) {
                          markRootCauseSolved(scenario.id);
                        }
                      }}
                      className={`w-full rounded-md border p-3 text-left text-xs transition-colors ${
                        chosen
                          ? isCorrect
                            ? "border-success bg-success/10"
                            : "border-danger bg-danger/10"
                          : "border-border bg-background hover:border-border-strong"
                      }`}
                    >
                      <div className="font-medium">
                        {locale === "vi" ? opt.text.vi : opt.text.en}
                      </div>
                      {chosen && (
                        <div className="mt-1.5 text-[11px] text-muted-foreground">
                          {locale === "vi"
                            ? opt.explanation.vi
                            : opt.explanation.en}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => setActiveStep("harden")}
                className="gap-1.5 text-xs"
              >
                {tBi(
                  locale,
                  "Bước 6: Áp dụng Cải tiến Kiến trúc",
                  "Step 6: Apply Architectural Improvements",
                )}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 6 & 7: Apply Architectural Improvements & Re-run */}
      {(activeStep === "harden" || activeStep === "rerun") && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Bước 6 — Áp dụng Cải tiến Kiến trúc (Hardening)",
                  "Step 6 — Apply Architectural Improvements",
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                {tBi(
                  locale,
                  "Bật module dự phòng/cách ly và điều chỉnh thông số kỹ thuật trước khi chạy lại trên cùng seed & lịch lỗi.",
                  "Toggle redundancy/isolation modules and tune parameters before re-running with identical seed & fault schedule.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {scenario.optionalModules.map((mod) => {
                const active = activeModuleIds.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    className={`rounded-md border p-3 ${
                      active
                        ? "border-accent bg-accent/10"
                        : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold">
                          {locale === "vi" ? mod.label.vi : mod.label.en}
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {locale === "vi"
                            ? mod.description.vi
                            : mod.description.en}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() =>
                          setActiveModuleIds((prev) =>
                            prev.includes(mod.id)
                              ? prev.filter((id) => id !== mod.id)
                              : [...prev, mod.id],
                          )
                        }
                        className="h-7 shrink-0 text-xs"
                      >
                        {active
                          ? tBi(locale, "Đang bật", "Enabled")
                          : tBi(locale, "Bật", "Enable")}
                      </Button>
                    </div>
                  </div>
                );
              })}

              {scenario.parameterLevers.map((lever) => {
                const val = leverValues[lever.id] ?? lever.defaultValue;
                return (
                  <div
                    key={lever.id}
                    className="space-y-1.5 rounded-md border border-border bg-background p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        {locale === "vi" ? lever.label.vi : lever.label.en}
                      </span>
                      {lever.controlType === "boolean" && (
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setLeverValues((prev) => ({
                              ...prev,
                              [lever.id]: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-accent"
                        />
                      )}
                    </div>
                    {lever.controlType === "range" && (
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={lever.min ?? 0}
                          max={lever.max ?? 100}
                          step={lever.step ?? 1}
                          value={Number(val)}
                          onChange={(e) =>
                            setLeverValues((prev) => ({
                              ...prev,
                              [lever.id]: Number(e.target.value),
                            }))
                          }
                          className="flex-1"
                        />
                        <span className="font-mono-tabular w-16 text-right">
                          {String(val)} {lever.unit ?? ""}
                        </span>
                      </div>
                    )}
                    {lever.controlType === "select" && (
                      <select
                        value={String(val)}
                        onChange={(e) =>
                          setLeverValues((prev) => ({
                            ...prev,
                            [lever.id]: e.target.value,
                          }))
                        }
                        className="h-8 w-full rounded border border-border bg-surface px-2 text-xs"
                      >
                        {lever.options?.map((opt) => (
                          <option key={String(opt.value)} value={String(opt.value)}>
                            {locale === "vi" ? opt.label.vi : opt.label.en}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleApplyRecommendedAndRun}
                  className="text-xs"
                >
                  {tBi(locale, "Nạp cấu hình khuyến nghị & Chạy", "Apply Recommended & Run")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleRunHardened}
                  className="gap-1.5 text-xs"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {tBi(
                    locale,
                    "Bước 7: Chạy lại Cùng Giả định",
                    "Step 7: Re-Run Identical Assumptions",
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(locale, "Xem trước Kiến trúc đã Gia cố", "Hardened Architecture Preview")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TopologyViewportHost
                document={previewHardenedDoc}
                snapshot={triadResult?.hardenedReport.finalSnapshot ?? null}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step 8: Compare Results & Deterministic Replay */}
      {activeStep === "compare" && (
        <div className="space-y-4">
          {!triadResult ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-10">
                <p className="text-xs text-muted-foreground">
                  {tBi(
                    locale,
                    "Nhấn nút bên dưới để chạy cả 3 phiên Baseline, Faulted và Hardened trên cùng seed.",
                    "Click below to execute Baseline, Faulted, and Hardened runs with identical assumptions.",
                  )}
                </p>
                <Button type="button" size="sm" onClick={handleApplyRecommendedAndRun}>
                  {tBi(locale, "Chạy So sánh & Replay", "Run Comparison Triad")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">
                        {tBi(
                          locale,
                          "Bước 8 — So sánh Baseline vs Khi bị Lỗi vs Sau Cải tiến",
                          "Step 8 — Baseline vs Faulted vs Hardened Comparison",
                        )}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {tBi(
                          locale,
                          `Seed cố định: ${triadResult.seed} · Thời lượng: ${triadResult.durationMs}ms · Cùng lưu lượng & lịch tiêm lỗi.`,
                          `Identical Seed: ${triadResult.seed} · Duration: ${triadResult.durationMs}ms · Identical traffic & fault schedule.`,
                        )}
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleVerifyReplay}
                      className="gap-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {tBi(locale, "Kiểm chứng Replay Tất định", "Verify Deterministic Replay")}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {replayStatus && (
                    <div
                      className={`flex items-center justify-between rounded-md border p-3 text-xs ${
                        replayStatus.exactMatch
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-danger/40 bg-danger/10 text-danger"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        {replayStatus.exactMatch
                          ? tBi(
                              locale,
                              "Replay khớp chính xác từng bit (Time-Series, Incident Markers & Recovery Metrics đồng nhất 100%).",
                              "Bit-identical Replay Verified (100% matching time-series, incident markers, and recovery metrics).",
                            )
                          : tBi(locale, "Replay có sai lệch!", "Replay mismatch detected!")}
                      </span>
                      <span className="font-mono-tabular">
                        Seed {replayStatus.report.replaySpec.seed}
                      </span>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-[11px] text-muted-foreground">
                          <th className="py-2 pr-3">{tBi(locale, "Chỉ số", "Metric")}</th>
                          <th className="py-2 pr-3">Baseline</th>
                          <th className="py-2 pr-3">{tBi(locale, "Faulted", "Faulted")}</th>
                          <th className="py-2">{tBi(locale, "Hardened", "Hardened")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50 font-mono-tabular">
                        <tr>
                          <td className="py-2 pr-3 font-sans">
                            {tBi(locale, "Trạng thái Steady-State", "Steady-State Status")}
                          </td>
                          <td className="py-2 pr-3">
                            <Badge variant={triadResult.comparison.baselineSteadyStatePassed ? "success" : "danger"}>
                              {triadResult.comparison.baselineSteadyStatePassed ? "PASS" : "FAIL"}
                            </Badge>
                          </td>
                          <td className="py-2 pr-3">
                            <Badge variant={triadResult.comparison.faultedSteadyStatePassed ? "success" : "danger"}>
                              {triadResult.comparison.faultedSteadyStatePassed ? "PASS" : "BREACHED"}
                            </Badge>
                          </td>
                          <td className="py-2">
                            <Badge variant={triadResult.comparison.hardenedSteadyStatePassed ? "success" : "danger"}>
                              {triadResult.comparison.hardenedSteadyStatePassed ? "PASS" : "FAIL"}
                            </Badge>
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 font-sans">Completed RPS</td>
                          <td className="py-2 pr-3">{triadResult.comparison.baselineCompletedRps.toFixed(1)}</td>
                          <td className="py-2 pr-3">{triadResult.comparison.faultedCompletedRps.toFixed(1)}</td>
                          <td className="py-2 font-semibold text-success">{triadResult.comparison.hardenedCompletedRps.toFixed(1)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 font-sans">{tBi(locale, "Đỉnh Lỗi (%)", "Peak Error (%)")}</td>
                          <td className="py-2 pr-3">{(triadResult.baselineReport.recoveryMetrics.peakErrorRate * 100).toFixed(1)}%</td>
                          <td className="py-2 pr-3 text-danger">{(triadResult.comparison.faultedPeakErrorRate * 100).toFixed(1)}%</td>
                          <td className="py-2 text-success">{(triadResult.comparison.hardenedPeakErrorRate * 100).toFixed(1)}%</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 font-sans">{tBi(locale, "Availability Sự cố", "Incident Avail.")}</td>
                          <td className="py-2 pr-3">100%</td>
                          <td className="py-2 pr-3">{triadResult.comparison.faultedIncidentAvailabilityPct}%</td>
                          <td className="py-2 font-semibold text-success">{triadResult.comparison.hardenedIncidentAvailabilityPct}%</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 font-sans">{tBi(locale, "Độ trễ p95 cuối", "Final p95 (ms)")}</td>
                          <td className="py-2 pr-3">{triadResult.baselineReport.finalSnapshot.metrics.p95LatencyMs.toFixed(1)}</td>
                          <td className="py-2 pr-3">{triadResult.comparison.faultedFinalP95Ms.toFixed(1)}</td>
                          <td className="py-2 text-success">{triadResult.comparison.hardenedFinalP95Ms.toFixed(1)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 font-sans">MTTR (ms)</td>
                          <td className="py-2 pr-3">—</td>
                          <td className="py-2 pr-3">
                            {triadResult.comparison.faultedTimeToRecoverMs ?? tBi(locale, "Không tự phục hồi", "Unrecovered")}
                          </td>
                          <td className="py-2">
                            {triadResult.comparison.hardenedTimeToRecoverMs ?? tBi(locale, "Không vi phạm", "Zero Breach")}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* Limitations & Navigation Footer */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            {tBi(locale, "Giả định & Giới hạn Mô phỏng", "Model Assumptions & Limitations")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-xs text-muted-foreground">
          {scenario.limitations.map((lim, i) => (
            <p key={i}>• {locale === "vi" ? lim.vi : lim.en}</p>
          ))}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3 pt-2">
        {previousScenario ? (
          <Link
            href={`/chaos/${previousScenario.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="truncate max-w-[200px]">
              {locale === "vi" ? previousScenario.titleVi : previousScenario.titleEn}
            </span>
          </Link>
        ) : (
          <div />
        )}
        {nextScenario ? (
          <Link
            href={`/chaos/${nextScenario.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium hover:bg-surface-elevated"
          >
            <span className="truncate max-w-[200px]">
              {locale === "vi" ? nextScenario.titleVi : nextScenario.titleEn}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <div />
        )}
      </div>
    </div>
  );
}
