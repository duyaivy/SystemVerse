"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FlaskConical,
  Lightbulb,
  Play,
  RotateCcw,
  Sliders,
  XCircle,
} from "lucide-react";
import type {
  CaseStudyChallenge,
  VerifiedChallengeSolution,
} from "@/content/schemas/caseStudy";
import {
  buildChallengeDocument,
  getDefaultChallengeState,
} from "@/lib/caseStudies/challengeTransform";
import {
  evaluateCaseStudyChallenge,
  type CaseStudyChallengeEvaluation,
} from "@/lib/caseStudies/simulator";
import { tBi } from "@/lib/i18n";
import { Playground2DCanvas } from "@/components/playground/Playground2DCanvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/stores/localeStore";
import { useCaseStudyProgressStore } from "@/stores/caseStudyProgressStore";
import {
  PLAYGROUND_GUEST_DRAFT_KEY,
  type PlaygroundGuestDraftPayload,
} from "@/stores/playgroundStore";

export interface CaseStudyChallengeLabProps {
  readonly caseStudyId: string;
  readonly caseStudySlug: string;
  readonly challenge: CaseStudyChallenge;
}

export function CaseStudyChallengeLab({
  caseStudyId,
  caseStudySlug,
  challenge,
}: CaseStudyChallengeLabProps): React.JSX.Element {
  const locale = useLocale();
  const router = useRouter();
  const markChallengePassed = useCaseStudyProgressStore(
    (s) => s.markChallengePassed,
  );
  const progressEntry = useCaseStudyProgressStore(
    (s) => s.studies[caseStudyId],
  );

  const initial = React.useMemo(
    () => getDefaultChallengeState(challenge),
    [challenge],
  );

  const [activeModuleIds, setActiveModuleIds] = React.useState<string[]>(
    initial.activeModuleIds,
  );
  const [leverValues, setLeverValues] = React.useState<
    Record<string, string | number | boolean>
  >(initial.leverValues);
  const [evaluation, setEvaluation] =
    React.useState<CaseStudyChallengeEvaluation | null>(null);
  const [showSolutionsDrawer, setShowSolutionsDrawer] = React.useState(false);

  const previewDoc = React.useMemo(
    () => buildChallengeDocument(challenge, activeModuleIds, leverValues),
    [challenge, activeModuleIds, leverValues],
  );

  const runEvaluation = React.useCallback(
    (mods: ReadonlyArray<string>, levers: Record<string, string | number | boolean>) => {
      const result = evaluateCaseStudyChallenge(challenge, mods, levers);
      setEvaluation(result);
      if (result.passed) {
        markChallengePassed(caseStudyId);
      }
    },
    [challenge, caseStudyId, markChallengePassed],
  );

  React.useEffect(() => {
    runEvaluation(initial.activeModuleIds, initial.leverValues);
    // Evaluate starter baseline on mount so learner sees the failing gaps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseStudyId]);

  const toggleModule = (modId: string) => {
    setActiveModuleIds((prev) =>
      prev.includes(modId)
        ? prev.filter((id) => id !== modId)
        : [...prev, modId],
    );
  };

  const updateLever = (
    leverId: string,
    val: string | number | boolean,
  ) => {
    setLeverValues((prev) => ({ ...prev, [leverId]: val }));
  };

  const handleReset = () => {
    const def = getDefaultChallengeState(challenge);
    setActiveModuleIds(def.activeModuleIds);
    setLeverValues(def.leverValues);
    runEvaluation(def.activeModuleIds, def.leverValues);
  };

  const handleLoadSolution = (sol: VerifiedChallengeSolution) => {
    const nextMods = [...sol.activeModuleIds];
    const nextLevers = { ...initial.leverValues, ...sol.leverValues };
    setActiveModuleIds(nextMods);
    setLeverValues(nextLevers);
    runEvaluation(nextMods, nextLevers);
  };

  const handleOpenInPlayground = () => {
    if (typeof window === "undefined") return;
    const payload: PlaygroundGuestDraftPayload = {
      schemaVersion: 2,
      savedAtIso: new Date().toISOString(),
      title: `${caseStudySlug} Challenge`.slice(0, 100),
      description:
        locale === "vi" ? challenge.title.vi : challenge.title.en,
      document: previewDoc,
    };
    try {
      window.localStorage.setItem(
        PLAYGROUND_GUEST_DRAFT_KEY,
        JSON.stringify(payload),
      );
    } catch {
      // Ignore storage errors
    }
    router.push("/playground");
  };

  return (
    <div className="space-y-4">
      {/* Challenge Brief & Status */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FlaskConical
                  className="h-4 w-4 text-accent"
                  aria-hidden="true"
                />
                <CardTitle className="text-sm">
                  {locale === "vi" ? challenge.title.vi : challenge.title.en}
                </CardTitle>
                {(evaluation?.passed || progressEntry?.challengePassed) && (
                  <Badge variant="success" className="text-[10px]">
                    {tBi(locale, "Đã vượt qua Thử thách", "Challenge Passed")}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {locale === "vi" ? challenge.prompt.vi : challenge.prompt.en}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleReset}
                className="h-8 gap-1 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Khôi phục Starter", "Reset Starter")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleOpenInPlayground}
                className="h-8 gap-1 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Mở trong Playground", "Open in Playground")}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => runEvaluation(activeModuleIds, leverValues)}
                className="h-8 gap-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(
                  locale,
                  "Chạy Kiểm định Xác định",
                  "Run Deterministic Evaluation",
                )}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="rounded-md border border-border bg-surface-elevated/40 p-3 text-xs text-muted-foreground">
            {locale === "vi"
              ? challenge.scenarioDescription.vi
              : challenge.scenarioDescription.en}
            <div className="mt-2 flex flex-wrap gap-3 font-mono-tabular text-[11px] text-foreground">
              <span>Seed: {challenge.seed}</span>
              <span>
                {tBi(locale, "Cửa sổ", "Window")}:{" "}
                {(challenge.durationMs / 1000).toFixed(1)}s
              </span>
              <span>
                {tBi(locale, "Tải", "Traffic")}: {challenge.trafficOverride.arrivalKind}{" "}
                @ {challenge.trafficOverride.rps} rps
              </span>
            </div>
          </div>

          {/* Interactive Architecture Modules & Parameter Levers */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Modules */}
            <div className="space-y-2.5 rounded-md border border-border bg-surface p-3">
              <div className="text-xs font-semibold text-foreground">
                {tBi(
                  locale,
                  "1. Thành phần Kiến trúc Bổ sung",
                  "1. Architectural Modules",
                )}
              </div>
              <div className="space-y-2">
                {challenge.optionalModules.map((mod) => {
                  const checked = activeModuleIds.includes(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className="flex cursor-pointer items-start gap-2.5 rounded border border-border bg-background p-2.5 text-xs hover:bg-surface-elevated/50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModule(mod.id)}
                        className="mt-0.5 h-4 w-4 accent-accent"
                      />
                      <div className="space-y-0.5">
                        <div className="font-medium text-foreground">
                          {locale === "vi" ? mod.label.vi : mod.label.en}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {locale === "vi"
                            ? mod.description.vi
                            : mod.description.en}
                        </div>
                        <div className="text-[10px] text-accent">
                          {tBi(locale, "Đánh đổi", "Trade-off")}:{" "}
                          {locale === "vi"
                            ? mod.tradeOffNote.vi
                            : mod.tradeOffNote.en}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Parameter Levers */}
            <div className="space-y-2.5 rounded-md border border-border bg-surface p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sliders className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    "2. Tham số Điều chỉnh Hệ thống",
                    "2. System Configuration Levers",
                  )}
                </span>
              </div>
              <div className="space-y-2.5">
                {challenge.parameterLevers.map((lever) => {
                  const val =
                    lever.id in leverValues
                      ? leverValues[lever.id]
                      : lever.defaultValue;
                  return (
                    <div
                      key={lever.id}
                      className="rounded border border-border bg-background p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {locale === "vi" ? lever.label.vi : lever.label.en}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-accent">
                          {String(val)}
                          {lever.unit ? ` ${lever.unit}` : ""}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {locale === "vi"
                          ? lever.description.vi
                          : lever.description.en}
                      </p>

                      {lever.controlType === "boolean" && (
                        <label className="mt-2 inline-flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) =>
                              updateLever(lever.id, e.target.checked)
                            }
                            className="h-4 w-4 accent-accent"
                          />
                          <span className="text-[11px] text-foreground">
                            {Boolean(val)
                              ? tBi(locale, "Đang bật", "Enabled")
                              : tBi(locale, "Đang tắt", "Disabled")}
                          </span>
                        </label>
                      )}

                      {lever.controlType === "range" && (
                        <input
                          type="range"
                          min={lever.min ?? 1}
                          max={lever.max ?? 100}
                          step={lever.step ?? 1}
                          value={Number(val)}
                          onChange={(e) =>
                            updateLever(lever.id, Number(e.target.value))
                          }
                          aria-label={
                            locale === "vi" ? lever.label.vi : lever.label.en
                          }
                          className="mt-2 w-full accent-accent"
                        />
                      )}

                      {lever.controlType === "select" && lever.options && (
                        <select
                          value={String(val)}
                          onChange={(e) => updateLever(lever.id, e.target.value)}
                          aria-label={
                            locale === "vi" ? lever.label.vi : lever.label.en
                          }
                          className="mt-2 h-7 w-full rounded border border-border bg-surface px-2 text-xs text-foreground"
                        >
                          {lever.options.map((opt) => (
                            <option
                              key={String(opt.value)}
                              value={String(opt.value)}
                            >
                              {locale === "vi" ? opt.label.vi : opt.label.en}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Topology Live Preview + Evaluation Rules */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="h-[300px] overflow-hidden rounded-md border border-border bg-[#060a14]">
              <Playground2DCanvas
                document={previewDoc}
                snapshot={evaluation?.report?.finalSnapshot ?? null}
                selectedNodeIds={[]}
                selectedConnectionId={null}
                editorTool="select"
                connectSourceNodeId={null}
                snapToGrid={false}
                inspectedTraceId={null}
                readOnly
                onSelectNodes={() => {}}
                onToggleSelectNode={() => {}}
                onSelectConnection={() => {}}
                onMoveNodes={() => {}}
                onConnectNodes={() => {}}
                onSetConnectSource={() => {}}
              />
            </div>

            <div className="space-y-2.5 rounded-md border border-border bg-surface p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  {tBi(
                    locale,
                    "Tiêu chí Kiểm định Xác định",
                    "Deterministic Verification Rules",
                  )}
                </span>
                {evaluation && (
                  <Badge
                    variant={evaluation.passed ? "success" : "warning"}
                    className="text-[10px]"
                  >
                    {evaluation.passed
                      ? tBi(locale, "Đạt tất cả tiêu chí", "All Criteria Passed")
                      : tBi(locale, "Chưa đạt mục tiêu", "Criteria Not Met")}
                  </Badge>
                )}
              </div>

              {evaluation && (
                <div className="space-y-1.5">
                  {evaluation.criteriaResults.map((crit) => (
                    <div
                      key={crit.id}
                      className="flex items-center justify-between gap-2 rounded border border-border bg-background px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {crit.passed ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-success"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="h-3.5 w-3.5 shrink-0 text-danger"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-foreground">
                          {locale === "vi" ? crit.labelVi : crit.labelEn}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px]">
                        <span
                          className={
                            crit.passed
                              ? "font-semibold text-success"
                              : "font-semibold text-danger"
                          }
                        >
                          {crit.actualDisplay}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          ({crit.targetDisplay})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {evaluation?.report && (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-2 font-mono-tabular text-[11px] text-muted-foreground">
                  <div>
                    p95 / p99:{" "}
                    <span className="text-foreground">
                      {evaluation.report.latency.p95LatencyMs.toFixed(1)} /{" "}
                      {evaluation.report.latency.p99LatencyMs.toFixed(1)} ms
                    </span>
                  </div>
                  <div>
                    {tBi(locale, "Chi phí mô hình", "Modeled Cost")}:{" "}
                    <span className="text-foreground">
                      ${evaluation.report.modeledCost.monthlyUsd} USD/mo
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Multiple Valid Solutions Drawer */}
          <div className="rounded-md border border-border bg-surface-elevated/30 p-3">
            <button
              type="button"
              onClick={() => setShowSolutionsDrawer((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-foreground"
            >
              <span className="flex items-center gap-2">
                <Lightbulb className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    `Khám phá ${challenge.verifiedSolutions.length} hướng giải quyết hợp lệ & đánh đổi`,
                    `Explore ${challenge.verifiedSolutions.length} Valid Trade-Off Approaches`,
                  )}
                </span>
              </span>
              {showSolutionsDrawer ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            {showSolutionsDrawer && (
              <div className="mt-3 space-y-3 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">
                  {locale === "vi"
                    ? challenge.tradeOffReflection.vi
                    : challenge.tradeOffReflection.en}
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {challenge.verifiedSolutions.map((sol) => (
                    <div
                      key={sol.id}
                      className="flex flex-col justify-between rounded border border-border bg-background p-3 text-xs space-y-2"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-foreground">
                          {locale === "vi" ? sol.name.vi : sol.name.en}
                        </div>
                        <p className="text-muted-foreground">
                          {locale === "vi" ? sol.summary.vi : sol.summary.en}
                        </p>
                        <p className="text-[11px] text-accent">
                          {locale === "vi"
                            ? sol.tradeOffAnalysis.vi
                            : sol.tradeOffAnalysis.en}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleLoadSolution(sol)}
                        className="h-7 w-full text-xs"
                      >
                        {tBi(
                          locale,
                          "Nạp & Kiểm định cấu hình này",
                          "Load & Verify This Approach",
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
