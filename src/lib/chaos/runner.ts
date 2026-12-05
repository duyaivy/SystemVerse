import {
  compareChaosRuns,
  replayChaosExperiment,
  runChaosExperiment,
  type ChaosComparisonSummary,
  type ChaosExperimentReport,
  type ChaosFaultScheduleItem,
  type ChaosReplaySpec,
  type SteadyStateHypothesis,
} from "@/engine/chaos/chaosRunner";
import type {
  ChaosScenarioDefinition,
  ChaosScenarioFaultRule,
} from "@/content/schemas/chaos";
import { applyTrafficAndFaults } from "@/lib/caseStudies/simulator";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import {
  analyzeBottlenecksAndPropagation,
  compileArchitectureToSimulationConfig,
  type BottleneckAnalysisReport,
} from "@/lib/playground/compiler";
import { resolveRuleToActions } from "./faultCatalog";
import {
  applyChaosHardeningLevers,
  type ChaosLeverValues,
} from "./scenarioTransform";

export interface ChaosWorkflowTriadResult {
  readonly scenarioId: string;
  readonly seed: number | string;
  readonly durationMs: number;
  readonly baselineDocument: ArchitectureDocument;
  readonly hardenedDocument: ArchitectureDocument;
  readonly baselineReport: ChaosExperimentReport;
  readonly faultedReport: ChaosExperimentReport;
  readonly hardenedReport: ChaosExperimentReport;
  readonly comparison: ChaosComparisonSummary;
  readonly faultedBottlenecks: BottleneckAnalysisReport;
  readonly hardenedBottlenecks: BottleneckAnalysisReport;
}

export function compileChaosScheduleForDocument(
  doc: ArchitectureDocument,
  rules: ReadonlyArray<ChaosScenarioFaultRule>,
  locale: "vi" | "en" = "en",
): ChaosFaultScheduleItem[] {
  const items: ChaosFaultScheduleItem[] = [];
  for (const rule of rules) {
    const resolved = resolveRuleToActions(rule, doc);
    if (!resolved) continue;
    items.push({
      id: rule.id,
      category: rule.category,
      triggerAtMs: rule.triggerAtMs,
      action: resolved.action,
      recoveryAtMs: rule.recoveryAtMs,
      recoveryAction: resolved.recoveryAction,
      label: locale === "vi" ? rule.label.vi : rule.label.en,
    });
  }
  return items;
}

export function runCustomChaosSchedule(
  doc: ArchitectureDocument,
  schedule: ReadonlyArray<ChaosFaultScheduleItem>,
  hypothesis: SteadyStateHypothesis,
  options: {
    readonly seed: number | string;
    readonly durationMs: number;
    readonly tickStepMs?: number;
  },
): {
  readonly report: ChaosExperimentReport;
  readonly bottlenecks: BottleneckAnalysisReport;
} {
  const preparedDoc: ArchitectureDocument = {
    ...doc,
    faults: undefined,
  };
  const compiled = compileArchitectureToSimulationConfig(preparedDoc, {
    seed: options.seed,
  });

  const report = runChaosExperiment({
    seed: options.seed,
    durationMs: options.durationMs,
    tickStepMs: options.tickStepMs ?? 250,
    topology: compiled.config.topology,
    schedule,
    hypothesis,
  });

  const bottlenecks = analyzeBottlenecksAndPropagation(
    report.finalSnapshot,
    preparedDoc,
  );

  return { report, bottlenecks };
}

/**
 * Executes the complete 8-step Chaos Engineering comparison triad under
 * identical seed, traffic profile, duration, and fault schedule:
 *  1) Baseline (healthy, no faults)
 *  2) Faulted Baseline (baseline topology + injected faults)
 *  3) Hardened + Faults (improved topology + identical faults)
 */
export function runChaosWorkflowTriad(
  scenario: ChaosScenarioDefinition,
  activeModuleIds: ReadonlyArray<string>,
  leverValues: ChaosLeverValues,
  options?: {
    readonly seed?: number | string;
    readonly durationMs?: number;
    readonly customRules?: ReadonlyArray<ChaosScenarioFaultRule>;
    readonly hypothesisOverride?: SteadyStateHypothesis;
    readonly locale?: "vi" | "en";
  },
): ChaosWorkflowTriadResult {
  const seed = options?.seed ?? scenario.defaultSeed;
  const durationMs = options?.durationMs ?? scenario.durationMs;
  const tickStepMs = scenario.tickStepMs ?? 250;
  const locale = options?.locale ?? "en";
  const hypothesis = options?.hypothesisOverride ?? scenario.steadyState.hypothesis;
  const rules = options?.customRules ?? scenario.defaultFaultRules;

  const baselineDoc = applyTrafficAndFaults(
    scenario.baselineDocument,
    scenario.trafficProfile,
  );
  const hardenedBase = applyChaosHardeningLevers(
    scenario,
    activeModuleIds,
    leverValues,
  );
  const hardenedDoc = applyTrafficAndFaults(
    hardenedBase,
    scenario.trafficProfile,
  );

  const baselineCompiled = compileArchitectureToSimulationConfig(baselineDoc, {
    seed,
  });
  const hardenedCompiled = compileArchitectureToSimulationConfig(hardenedDoc, {
    seed,
  });

  const baselineSchedule = compileChaosScheduleForDocument(
    baselineDoc,
    rules,
    locale,
  );
  const hardenedSchedule = compileChaosScheduleForDocument(
    hardenedDoc,
    rules,
    locale,
  );

  const baselineReport = runChaosExperiment({
    seed,
    durationMs,
    tickStepMs,
    topology: baselineCompiled.config.topology,
    schedule: [],
    hypothesis,
  });

  const faultedReport = runChaosExperiment({
    seed,
    durationMs,
    tickStepMs,
    topology: baselineCompiled.config.topology,
    schedule: baselineSchedule,
    hypothesis,
  });

  const hardenedReport = runChaosExperiment({
    seed,
    durationMs,
    tickStepMs,
    topology: hardenedCompiled.config.topology,
    schedule: hardenedSchedule,
    hypothesis,
  });

  const comparison = compareChaosRuns(
    baselineReport,
    faultedReport,
    hardenedReport,
  );

  return {
    scenarioId: scenario.id,
    seed,
    durationMs,
    baselineDocument: baselineDoc,
    hardenedDocument: hardenedDoc,
    baselineReport,
    faultedReport,
    hardenedReport,
    comparison,
    faultedBottlenecks: analyzeBottlenecksAndPropagation(
      faultedReport.finalSnapshot,
      baselineDoc,
    ),
    hardenedBottlenecks: analyzeBottlenecksAndPropagation(
      hardenedReport.finalSnapshot,
      hardenedDoc,
    ),
  };
}

/**
 * Re-runs a ChaosReplaySpec and verifies exact bit-for-bit equality across
 * final metrics, timeSeries, and incidentMarkers.
 */
export function verifyChaosReplayDeterminism(
  replaySpec: ChaosReplaySpec,
  previousReport: ChaosExperimentReport,
): {
  readonly replayedReport: ChaosExperimentReport;
  readonly exactMatch: boolean;
} {
  const replayedReport = replayChaosExperiment(replaySpec);
  const exactMatch =
    JSON.stringify(replayedReport.timeSeries) ===
      JSON.stringify(previousReport.timeSeries) &&
    JSON.stringify(replayedReport.incidentMarkers) ===
      JSON.stringify(previousReport.incidentMarkers) &&
    JSON.stringify(replayedReport.recoveryMetrics) ===
      JSON.stringify(previousReport.recoveryMetrics) &&
    JSON.stringify(replayedReport.finalSnapshot.metrics) ===
      JSON.stringify(previousReport.finalSnapshot.metrics);

  return { replayedReport, exactMatch };
}
