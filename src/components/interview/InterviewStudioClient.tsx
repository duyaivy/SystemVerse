"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  Eye,
  HelpCircle,
  Layers,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { TopologyViewportHost } from "@/components/chaos/ChaosTopologyViewport";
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
import type { InterviewExerciseDefinition } from "@/content/schemas/interview";
import { tBi } from "@/lib/i18n";
import { shuffleOptionsDeterministically } from "@/lib/shuffleOptions";
import {
  computeCapacityEstimate,
  evaluateCapacityEstimate,
} from "@/lib/interview/capacity";
import {
  evaluateInterviewSubmission,
  type CandidateApiEndpointInput,
  type CandidateDataEntityInput,
  type InterviewEvaluationReport,
} from "@/lib/interview/rubric";
import {
  OfflineDeterministicGuideAdapter,
  createDefaultInterviewTutorRegistry,
  type InterviewTutorTurnResponse,
} from "@/lib/interview/tutorInterface";
import {
  createInitialSessionDraft,
  useInterviewSessionStore,
} from "@/stores/interviewSessionStore";
import { useLocale } from "@/stores/localeStore";
import { InterviewArchitectureEditor } from "./InterviewArchitectureEditor";
import { InterviewTimerBar } from "./InterviewTimerBar";

export interface InterviewStudioClientProps {
  readonly exercise: InterviewExerciseDefinition;
  readonly previousExercise: { readonly slug: string; readonly titleVi: string; readonly titleEn: string } | null;
  readonly nextExercise: { readonly slug: string; readonly titleVi: string; readonly titleEn: string } | null;
}

const INTERVIEW_TABS = [
  { key: "clarification", vi: "1. Làm rõ & Yêu cầu", en: "1. Clarify & Reqs", icon: MessageSquare },
  { key: "capacity", vi: "2. Ước lượng Tải", en: "2. Capacity", icon: Calculator },
  { key: "architecture", vi: "3. Kiến trúc", en: "3. Architecture", icon: Layers },
  { key: "api", vi: "4. API & Dữ liệu", en: "4. API & Data", icon: Database },
  { key: "tradeoffs", vi: "5. Đánh đổi", en: "5. Trade-Offs", icon: HelpCircle },
  { key: "review", vi: "6. Chấm Rubric", en: "6. Final Review", icon: ClipboardCheck },
  { key: "solutions", vi: "7. Lời giải Mẫu", en: "7. Solutions", icon: Eye },
] as const;

type InterviewTabKey = (typeof INTERVIEW_TABS)[number]["key"];

export function InterviewStudioClient({
  exercise,
  previousExercise,
  nextExercise,
}: InterviewStudioClientProps): React.JSX.Element {
  const locale = useLocale();
  const hydrated = useInterviewSessionStore((s) => s.hydrated);
  const preferredTimerMode = useInterviewSessionStore((s) => s.preferredTimerMode);
  const sessions = useInterviewSessionStore((s) => s.sessions);
  const hydrate = useInterviewSessionStore((s) => s.hydrate);
  const ensureSession = useInterviewSessionStore((s) => s.ensureSession);
  const updateSession = useInterviewSessionStore((s) => s.updateSession);
  const resetSession = useInterviewSessionStore((s) => s.resetSession);

  const [activeTab, setActiveTab] =
    React.useState<InterviewTabKey>("clarification");
  const [showCapacityCheck, setShowCapacityCheck] = React.useState(false);
  const [evaluationReport, setEvaluationReport] =
    React.useState<InterviewEvaluationReport | null>(null);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [guideResponse, setGuideResponse] =
    React.useState<InterviewTutorTurnResponse | null>(null);

  const tutorRegistry = React.useMemo(
    () => createDefaultInterviewTutorRegistry(),
    [],
  );

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  React.useEffect(() => {
    if (hydrated) {
      ensureSession(exercise);
    }
  }, [ensureSession, exercise, hydrated]);

  const fallbackDraft = React.useMemo(
    () => createInitialSessionDraft(exercise),
    [exercise],
  );
  const draft = (hydrated ? sessions[exercise.id] : undefined) ?? fallbackDraft;

  const computedCapacity = React.useMemo(
    () => computeCapacityEstimate(draft.capacityInputs),
    [draft.capacityInputs],
  );

  const capacityCheck = React.useMemo(
    () =>
      evaluateCapacityEstimate(draft.capacityInputs, exercise.capacitySpec),
    [draft.capacityInputs, exercise.capacitySpec],
  );

  const handleRunReview = (): void => {
    const report = evaluateInterviewSubmission(exercise, {
      askedClarificationIds: draft.askedClarificationIds,
      selectedFunctionalIds: draft.selectedFunctionalIds,
      selectedNonFunctionalIds: draft.selectedNonFunctionalIds,
      requirementsNotes: draft.requirementsNotes,
      capacityInputs: draft.capacityInputs,
      architectureDocument: draft.architectureDocument,
      apiEndpoints: draft.apiEndpoints,
      dataEntities: draft.dataEntities,
      tradeOffSelections: draft.tradeOffSelections,
      tradeOffNotes: draft.tradeOffNotes,
      selfReviewCheckedIds: draft.selfReviewCheckedIds,
    });
    setEvaluationReport(report);
    updateSession(exercise.id, (cur) => ({
      ...cur,
      lastAutomatedScorePct: report.automatedScorePct,
    }));
    setActiveTab("review");
  };

  const handleToggleGuide = async (): Promise<void> => {
    const nextOpen = !guideOpen;
    setGuideOpen(nextOpen);
    if (nextOpen) {
      const resp = await tutorRegistry.invokeTurn(
        OfflineDeterministicGuideAdapter.id,
        {
          exercise,
          locale,
          activeTab,
          userConsentGranted: false,
        },
      );
      setGuideResponse(resp);
    }
  };

  const handleExportReview = (): void => {
    if (typeof window === "undefined") return;
    const payload = {
      exerciseSlug: exercise.slug,
      exportedAtIso: new Date().toISOString(),
      draft,
      automatedEvaluation: evaluationReport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `systemverse-interview-${exercise.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleInArray = (
    arr: ReadonlyArray<string>,
    id: string,
  ): ReadonlyArray<string> =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/interview"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {tBi(locale, "Danh sách Phỏng vấn", "Interview Exercises")}
            </Link>
            <span className="font-mono-tabular rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              #{String(exercise.number).padStart(2, "0")}
            </span>
            <DifficultyBadge difficulty={exercise.difficulty} />
            {exercise.sourceCaseStudySlug && (
              <Link href={`/case-studies/${exercise.sourceCaseStudySlug}`}>
                <Badge variant="muted" className="hover:border-border-strong">
                  Case Study
                </Badge>
              </Link>
            )}
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {locale === "vi" ? exercise.title.vi : exercise.title.en}
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {locale === "vi"
              ? exercise.promptStatement.vi
              : exercise.promptStatement.en}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleGuide}
            className="gap-1.5 text-xs"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Gợi ý Ngoại tuyến", "Offline Guide")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              resetSession(exercise);
              setEvaluationReport(null);
            }}
            className="gap-1 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Làm lại", "Reset")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleRunReview}
            className="gap-1.5 text-xs"
          >
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Đánh giá Rubric", "Evaluate Rubric")}
          </Button>
        </div>
      </div>

      {/* Optional Interview Timer */}
      <InterviewTimerBar
        defaultDurationMinutes={exercise.defaultDurationMinutes}
        initialMode={preferredTimerMode}
      />

      {/* Offline Curated Guide Panel (Zero AI API / Future Tutor Adapter boundary) */}
      {guideOpen && guideResponse && (
        <Card className="border-accent/40 bg-accent/5">
          <CardContent className="space-y-2 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {tBi(
                  locale,
                  "Hướng dẫn Tĩnh Ngoại tuyến (Không dùng AI API)",
                  "Offline Curated Guide (Zero External AI Calls)",
                )}
              </span>
              <Badge variant="muted">{guideResponse.mode}</Badge>
            </div>
            <p className="text-foreground">{guideResponse.message}</p>
            <p className="text-[11px] text-muted-foreground">
              {guideResponse.disclaimer}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 7-Tab Navigation */}
      <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-2 sm:grid-cols-4 lg:grid-cols-7">
        {INTERVIEW_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors ${
                active
                  ? "bg-accent text-accent-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {locale === "vi" ? tab.vi : tab.en}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Clarification & Requirements */}
      {activeTab === "clarification" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Hỏi Làm rõ Yêu cầu (Requirement Clarification)",
                  "Clarifying Questions Bank",
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                {tBi(
                  locale,
                  "Chọn câu hỏi bạn muốn hỏi người phỏng vấn để mở khóa ràng buộc quy mô, độ trễ và nhất quán.",
                  "Click questions to probe the interviewer and uncover scale, latency, and consistency constraints.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {exercise.clarificationQuestions.map((q) => {
                const asked = draft.askedClarificationIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className={`rounded-md border p-3 text-xs ${
                      asked
                        ? "border-accent/50 bg-accent/5"
                        : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">
                        {locale === "vi" ? q.question.vi : q.question.en}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={asked ? "secondary" : "outline"}
                        onClick={() => {
                          if (!asked) {
                            updateSession(exercise.id, (c) => ({
                              ...c,
                              askedClarificationIds: [
                                ...c.askedClarificationIds,
                                q.id,
                              ],
                            }));
                          }
                        }}
                        className="h-7 shrink-0 text-[11px]"
                      >
                        {asked
                          ? tBi(locale, "Đã hỏi", "Asked")
                          : tBi(locale, "Hỏi", "Ask")}
                      </Button>
                    </div>
                    {asked && (
                      <p className="mt-2 border-t border-border/60 pt-2 text-muted-foreground">
                        <strong className="text-foreground">
                          {tBi(locale, "Trả lời:", "Answer:")}{" "}
                        </strong>
                        {locale === "vi" ? q.answer.vi : q.answer.en}
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Yêu cầu Chức năng & Phi chức năng",
                  "Functional & Non-Functional Requirements",
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-2">
                <div className="font-semibold">
                  {tBi(locale, "Chức năng (Functional)", "Functional Scope")}
                </div>
                {exercise.requirementOptions.functional.map((opt) => {
                  const checked = draft.selectedFunctionalIds.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className="flex cursor-pointer items-start gap-2 rounded border border-border bg-background p-2"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          updateSession(exercise.id, (c) => ({
                            ...c,
                            selectedFunctionalIds: toggleInArray(
                              c.selectedFunctionalIds,
                              opt.id,
                            ),
                          }))
                        }
                        className="mt-0.5"
                      />
                      <span>{locale === "vi" ? opt.label.vi : opt.label.en}</span>
                    </label>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="font-semibold">
                  {tBi(
                    locale,
                    "Phi chức năng (Non-Functional SLOs)",
                    "Non-Functional SLOs",
                  )}
                </div>
                {exercise.requirementOptions.nonFunctional.map((opt) => {
                  const checked = draft.selectedNonFunctionalIds.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className="flex cursor-pointer items-start gap-2 rounded border border-border bg-background p-2"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          updateSession(exercise.id, (c) => ({
                            ...c,
                            selectedNonFunctionalIds: toggleInArray(
                              c.selectedNonFunctionalIds,
                              opt.id,
                            ),
                          }))
                        }
                        className="mt-0.5"
                      />
                      <span className="flex-1">
                        {locale === "vi" ? opt.label.vi : opt.label.en}
                      </span>
                      {opt.metricTarget && (
                        <Badge variant="muted" className="font-mono-tabular text-[10px]">
                          {opt.metricTarget}
                        </Badge>
                      )}
                    </label>
                  );
                })}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  {tBi(
                    locale,
                    "Ghi chú phạm vi tự do (Tự kiểm tra — Không chấm điểm tự động)",
                    "Free-Text Scope Notes (Self-Review Only — Not Auto-Graded)",
                  )}
                </label>
                <textarea
                  rows={3}
                  value={draft.requirementsNotes}
                  onChange={(e) =>
                    updateSession(exercise.id, (c) => ({
                      ...c,
                      requirementsNotes: e.target.value,
                    }))
                  }
                  placeholder={tBi(
                    locale,
                    "Ghi nhanh giả định hoặc ngoài phạm vi (out-of-scope)...",
                    "Jot down key assumptions or out-of-scope notes...",
                  )}
                  className="w-full rounded-md border border-border bg-background p-2 text-xs"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Capacity Estimation Workspace */}
      {activeTab === "capacity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "Không gian Ước lượng Năng lực (Back-of-the-Envelope)",
                  "Capacity Estimation Workspace",
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                {locale === "vi"
                  ? exercise.capacitySpec.promptHints.vi
                  : exercise.capacitySpec.promptHints.en}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              {(
                [
                  ["dau", tBi(locale, "DAU (Người dùng/ngày)", "DAU")],
                  ["requestsPerUserPerDay", tBi(locale, "Requests / User / Ngày", "Requests / User / Day")],
                  ["readWriteRatio", tBi(locale, "Tỉ lệ Đọc (0..1)", "Read Fraction (0..1)")],
                  ["payloadKb", tBi(locale, "Kích thước Payload (KB)", "Payload Size (KB)")],
                  ["retentionYears", tBi(locale, "Thời gian lưu (Năm)", "Retention (Years)")],
                  ["peakMultiplier", tBi(locale, "Hệ số Đỉnh (x)", "Peak Multiplier (x)")],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {label}
                  </span>
                  <Input
                    type="number"
                    step={field === "readWriteRatio" ? "0.01" : "1"}
                    value={draft.capacityInputs[field]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      updateSession(exercise.id, (c) => ({
                        ...c,
                        capacityInputs: {
                          ...c.capacityInputs,
                          [field]: val,
                        },
                      }));
                    }}
                    className="h-8 text-xs font-mono-tabular"
                  />
                </label>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">
                  {tBi(locale, "Kết quả Tính toán", "Computed Estimates")}
                </CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCapacityCheck((v) => !v)}
                  className="h-7 text-xs"
                >
                  {tBi(locale, "Đối chiếu Bậc độ lớn", "Check Bounds")}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-tabular">
                <div className="rounded border border-border bg-background p-2.5">
                  <div className="text-[10px] text-muted-foreground">Read QPS (Avg)</div>
                  <div className="mt-0.5 text-sm font-semibold">{computedCapacity.readQps}</div>
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <div className="text-[10px] text-muted-foreground">Write QPS (Avg)</div>
                  <div className="mt-0.5 text-sm font-semibold">{computedCapacity.writeQps}</div>
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <div className="text-[10px] text-muted-foreground">Peak QPS</div>
                  <div className="mt-0.5 text-sm font-semibold text-accent">{computedCapacity.peakQps}</div>
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <div className="text-[10px] text-muted-foreground">Retention Storage</div>
                  <div className="mt-0.5 text-sm font-semibold">{computedCapacity.retentionStorageGb} GB</div>
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <div className="text-[10px] text-muted-foreground">Peak Egress</div>
                  <div className="mt-0.5 text-sm font-semibold">{computedCapacity.bandwidthMbps} Mbps</div>
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <div className="text-[10px] text-muted-foreground">20% Cache RAM</div>
                  <div className="mt-0.5 text-sm font-semibold">{computedCapacity.cacheMemoryGb} GB</div>
                </div>
              </div>

              {showCapacityCheck && (
                <div className="space-y-1.5 rounded-md border border-border bg-background p-3 text-xs">
                  <div className="font-semibold">
                    {tBi(
                      locale,
                      `Đạt ${capacityCheck.passedCount}/${capacityCheck.totalChecks} dải tham chiếu`,
                      `Within ${capacityCheck.passedCount}/${capacityCheck.totalChecks} reference bounds`,
                    )}
                  </div>
                  {exercise.capacitySpec.referenceBreakdown.map((line, i) => (
                    <p key={i} className="text-[11px] text-muted-foreground">
                      • {locale === "vi" ? line.vi : line.en}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 3: Interactive Architecture Editor */}
      {activeTab === "architecture" && (
        <InterviewArchitectureEditor
          exercise={exercise}
          document={draft.architectureDocument}
          onChange={(nextDoc) =>
            updateSession(exercise.id, (c) => ({
              ...c,
              architectureDocument: nextDoc,
            }))
          }
        />
      )}

      {/* Tab 4: API & Data Model Editor */}
      {activeTab === "api" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm">
                {tBi(locale, "Trình chỉnh sửa API Contracts", "API Design Editor")}
              </CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  updateSession(exercise.id, (c) => ({
                    ...c,
                    apiEndpoints: [
                      ...c.apiEndpoints,
                      {
                        id: `ep-${Date.now().toString(36)}`,
                        method: "POST",
                        path: "/api/v1/items",
                        requestSummary: "{ ... }",
                        responseSummary: "201 Created",
                        idempotencyOrAuthNote: "Bearer JWT + Rate Limit",
                      },
                    ],
                  }))
                }
                className="h-7 gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Thêm API", "Add API")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {draft.apiEndpoints.map((ep, idx) => {
                const patchEp = (patch: Partial<CandidateApiEndpointInput>) =>
                  updateSession(exercise.id, (c) => ({
                    ...c,
                    apiEndpoints: c.apiEndpoints.map((item, i) =>
                      i === idx ? { ...item, ...patch } : item,
                    ),
                  }));
                return (
                  <div
                    key={ep.id}
                    className="space-y-2 rounded-md border border-border bg-background p-3"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={ep.method}
                        onChange={(e) =>
                          patchEp({
                            method: e.target.value as CandidateApiEndpointInput["method"],
                          })
                        }
                        className="h-7 rounded border border-border bg-surface px-2 font-mono-tabular text-xs"
                      >
                        {(["GET", "POST", "PUT", "PATCH", "DELETE", "WS"] as const).map(
                          (m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ),
                        )}
                      </select>
                      <Input
                        value={ep.path}
                        onChange={(e) => patchEp({ path: e.target.value })}
                        placeholder="/api/v1/..."
                        className="h-7 flex-1 font-mono-tabular text-xs"
                      />
                      {draft.apiEndpoints.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            updateSession(exercise.id, (c) => ({
                              ...c,
                              apiEndpoints: c.apiEndpoints.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          aria-label="Remove endpoint"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      )}
                    </div>
                    <Input
                      value={ep.idempotencyOrAuthNote}
                      onChange={(e) =>
                        patchEp({ idempotencyOrAuthNote: e.target.value })
                      }
                      placeholder={tBi(
                        locale,
                        "Ghi chú Auth / Rate limit / Idempotency...",
                        "Auth / Rate limit / Idempotency note...",
                      )}
                      className="h-7 text-xs"
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm">
                {tBi(locale, "Trình chỉnh sửa Data Model", "Data Model Editor")}
              </CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  updateSession(exercise.id, (c) => ({
                    ...c,
                    dataEntities: [
                      ...c.dataEntities,
                      {
                        id: `dm-${Date.now().toString(36)}`,
                        name: "new_entity",
                        storageEngine: "PostgreSQL",
                        partitionOrIndexKey: "PRIMARY KEY (id)",
                        fieldsSummary: "id UUID, tenant_id UUID, created_at TIMESTAMPTZ",
                      },
                    ],
                  }))
                }
                className="h-7 gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Thêm Bảng", "Add Entity")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {draft.dataEntities.map((dm, idx) => {
                const patchDm = (patch: Partial<CandidateDataEntityInput>) =>
                  updateSession(exercise.id, (c) => ({
                    ...c,
                    dataEntities: c.dataEntities.map((item, i) =>
                      i === idx ? { ...item, ...patch } : item,
                    ),
                  }));
                return (
                  <div
                    key={dm.id}
                    className="space-y-2 rounded-md border border-border bg-background p-3"
                  >
                    <div className="flex items-center gap-2">
                      <Input
                        value={dm.name}
                        onChange={(e) => patchDm({ name: e.target.value })}
                        placeholder="table_name"
                        className="h-7 flex-1 font-mono-tabular text-xs"
                      />
                      <Input
                        value={dm.storageEngine}
                        onChange={(e) =>
                          patchDm({ storageEngine: e.target.value })
                        }
                        placeholder="PostgreSQL / Redis / Cassandra"
                        className="h-7 flex-1 text-xs"
                      />
                      {draft.dataEntities.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            updateSession(exercise.id, (c) => ({
                              ...c,
                              dataEntities: c.dataEntities.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          aria-label="Remove entity"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      )}
                    </div>
                    <Input
                      value={dm.partitionOrIndexKey}
                      onChange={(e) =>
                        patchDm({ partitionOrIndexKey: e.target.value })
                      }
                      placeholder="PRIMARY KEY / PARTITION KEY / INDEX"
                      className="h-7 font-mono-tabular text-xs"
                    />
                    <Input
                      value={dm.fieldsSummary}
                      onChange={(e) =>
                        patchDm({ fieldsSummary: e.target.value })
                      }
                      placeholder="id, user_id, created_at..."
                      className="h-7 text-xs"
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 5: Trade-Off Questions */}
      {activeTab === "tradeoffs" && (
        <div className="space-y-4">
          {exercise.tradeOffQuestions.map((q, qIdx) => {
            const selected = draft.tradeOffSelections[q.id];
            const isCorrect = selected === q.correctOptionId;
            return (
              <Card key={q.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">
                    {qIdx + 1}. {locale === "vi" ? q.question.vi : q.question.en}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="space-y-1.5">
                    {shuffleOptionsDeterministically(
                      q.options,
                      `${exercise.id}:${q.id}`,
                    ).map((opt) => {
                      const picked = selected === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateSession(exercise.id, (c) => ({
                              ...c,
                              tradeOffSelections: {
                                ...c.tradeOffSelections,
                                [q.id]: opt.id,
                              },
                            }))
                          }
                          className={`w-full rounded-md border p-2.5 text-left transition-colors ${
                            picked
                              ? isCorrect
                                ? "border-success bg-success/10"
                                : "border-danger bg-danger/10"
                              : "border-border bg-background hover:border-border-strong"
                          }`}
                        >
                          {locale === "vi" ? opt.text.vi : opt.text.en}
                        </button>
                      );
                    })}
                  </div>

                  {selected && (
                    <div className="rounded border border-border bg-surface-elevated/50 p-2.5 text-[11px] text-muted-foreground">
                      <strong className="text-foreground">
                        {tBi(locale, "Giải thích:", "Explanation:")}{" "}
                      </strong>
                      {locale === "vi" ? q.explanation.vi : q.explanation.en}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">
                      {locale === "vi"
                        ? q.selfReflectionPrompt.vi
                        : q.selfReflectionPrompt.en}{" "}
                      ({tBi(locale, "Tự đánh giá — Không chấm tự động", "Self-Review — Not Auto-Graded")})
                    </label>
                    <textarea
                      rows={2}
                      value={draft.tradeOffNotes[q.id] ?? ""}
                      onChange={(e) =>
                        updateSession(exercise.id, (c) => ({
                          ...c,
                          tradeOffNotes: {
                            ...c.tradeOffNotes,
                            [q.id]: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded border border-border bg-background p-2 text-xs"
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 6: Final Review & Transparent 8-Category Rubric */}
      {activeTab === "review" && (
        <div className="space-y-4">
          {!evaluationReport ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-10">
                <p className="text-xs text-muted-foreground">
                  {tBi(
                    locale,
                    "Chạy kiểm tra Rubric để đánh giá khách quan 8 hạng mục kiến trúc và hiển thị bảng tự kiểm tra.",
                    "Run the transparent Rubric evaluation across all 8 categories and inspect your self-review checklists.",
                  )}
                </p>
                <Button type="button" onClick={handleRunReview} className="gap-1.5 text-xs">
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  {tBi(locale, "Chấm Điểm Khách quan Ngay", "Run Transparent Evaluation")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Transparency Notice */}
              <Card className="border-accent/40 bg-accent/5">
                <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2 font-semibold">
                      <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                      {tBi(
                        locale,
                        "Cam kết Minh bạch Chấm điểm (Không giả lập đánh giá AI)",
                        "Transparent Scoring Guarantee (Zero Fabricated AI Feedback)",
                      )}
                    </div>
                    <p className="text-muted-foreground">
                      {locale === "vi"
                        ? evaluationReport.transparencyNoticeVi
                        : evaluationReport.transparencyNoticeEn}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right font-mono-tabular">
                      <div className="text-[10px] text-muted-foreground">
                        {tBi(locale, "Tiêu chí Khách quan", "Objective Checks")}
                      </div>
                      <div className="text-lg font-bold text-accent">
                        {evaluationReport.automatedScorePct}%
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {evaluationReport.automatedPassedChecks}/
                        {evaluationReport.automatedTotalChecks}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleExportReview}
                      className="gap-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {tBi(locale, "Xuất Mentor JSON", "Export JSON")}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {evaluationReport.categories.map((cat) => (
                  <Card key={cat.category}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm">
                          {locale === "vi" ? cat.titleVi : cat.titleEn}
                        </CardTitle>
                        <Badge
                          variant={
                            cat.automatedPct >= 80
                              ? "success"
                              : cat.automatedPct >= 50
                                ? "warning"
                                : "danger"
                          }
                        >
                          {cat.automatedPassed}/{cat.automatedTotal} ({cat.automatedPct}%)
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="space-y-1.5">
                        {cat.checks.map((ch) => (
                          <div
                            key={ch.id}
                            className="flex items-start justify-between gap-2 rounded border border-border bg-background px-2.5 py-1.5"
                          >
                            <span className="flex items-start gap-1.5">
                              <CheckCircle2
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                  ch.passed ? "text-success" : "text-muted-foreground/40"
                                }`}
                              />
                              <span>
                                {locale === "vi" ? ch.labelVi : ch.labelEn}
                              </span>
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11px] text-muted-foreground">
                              {ch.actualDisplay} ({ch.expectedDisplay})
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5 border-t border-border pt-2">
                        <div className="text-[11px] font-semibold text-muted-foreground">
                          {tBi(
                            locale,
                            "Bảng Tự kiểm tra Lý luận (Self-Review)",
                            "Subjective Reasoning Self-Review Checklist",
                          )}
                        </div>
                        {cat.selfReview.itemResults.map((item) => {
                          const checked = draft.selfReviewCheckedIds.includes(
                            item.id,
                          );
                          return (
                            <label
                              key={item.id}
                              className="flex cursor-pointer items-start gap-2 text-[11px] text-muted-foreground"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  updateSession(exercise.id, (c) => ({
                                    ...c,
                                    selfReviewCheckedIds: toggleInArray(
                                      c.selfReviewCheckedIds,
                                      item.id,
                                    ),
                                  }))
                                }
                                className="mt-0.5"
                              />
                              <span>
                                {locale === "vi" ? item.promptVi : item.promptEn}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 7: Model & Alternative Solutions */}
      {activeTab === "solutions" && (
        <div className="space-y-4">
          {!draft.solutionRevealed ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <p className="max-w-lg text-xs text-muted-foreground">
                  {tBi(
                    locale,
                    "Bạn nên tự phác thảo kiến trúc và chạy kiểm thử DES trước khi mở lời giải tham chiếu và các phương án thay thế.",
                    "Draft your own architecture and run DES checks before revealing the model and alternative solutions.",
                  )}
                </p>
                <Button
                  type="button"
                  onClick={() =>
                    updateSession(exercise.id, (c) => ({
                      ...c,
                      solutionRevealed: true,
                    }))
                  }
                  className="gap-1.5 text-xs"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  {tBi(
                    locale,
                    "Hiển thị Lời giải Mẫu & Phương án Thay thế",
                    "Reveal Model & Alternative Solutions",
                  )}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm">
                      {locale === "vi"
                        ? exercise.modelSolution.name.vi
                        : exercise.modelSolution.name.en}
                    </CardTitle>
                    <Badge variant="success">
                      {tBi(locale, "Kiến trúc Tham chiếu", "Model Solution")}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs">
                    {locale === "vi"
                      ? exercise.modelSolution.summary.vi
                      : exercise.modelSolution.summary.en}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <TopologyViewportHost
                    document={exercise.modelSolution.document}
                    snapshot={null}
                    heightClassName="h-[320px]"
                  />

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-semibold">
                        {tBi(locale, "Quyết định Kiến trúc Cốt lõi", "Key Architectural Decisions")}
                      </div>
                      {exercise.modelSolution.keyDecisions.map((kd, i) => (
                        <p key={i} className="text-muted-foreground">
                          • {locale === "vi" ? kd.vi : kd.en}
                        </p>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-semibold">
                        {tBi(locale, "Đánh đổi chính", "Key Trade-Offs")}
                      </div>
                      <p className="text-muted-foreground">
                        {locale === "vi"
                          ? exercise.modelSolution.tradeOffs.vi
                          : exercise.modelSolution.tradeOffs.en}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {exercise.alternativeSolutions.map((alt) => (
                  <Card key={alt.id}>
                    <CardHeader className="pb-2">
                      <Badge variant="muted" className="w-fit">
                        {tBi(locale, "Phương án Thay thế", "Alternative Approach")}
                      </Badge>
                      <CardTitle className="text-sm">
                        {locale === "vi" ? alt.name.vi : alt.name.en}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {locale === "vi" ? alt.summary.vi : alt.summary.en}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-xs">
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="font-semibold">
                          {tBi(locale, "Khi nào nên chọn:", "When to choose:")}
                        </div>
                        <p className="mt-0.5 text-muted-foreground">
                          {locale === "vi"
                            ? alt.whenToChoose.vi
                            : alt.whenToChoose.en}
                        </p>
                      </div>
                      <div>
                        <div className="font-semibold text-success">
                          {tBi(locale, "Ưu điểm", "Pros")}
                        </div>
                        {alt.pros.map((p, i) => (
                          <p key={i} className="text-muted-foreground">
                            + {locale === "vi" ? p.vi : p.en}
                          </p>
                        ))}
                      </div>
                      <div>
                        <div className="font-semibold text-warning">
                          {tBi(locale, "Nhược điểm", "Cons")}
                        </div>
                        {alt.cons.map((c, i) => (
                          <p key={i} className="text-muted-foreground">
                            - {locale === "vi" ? c.vi : c.en}
                          </p>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Previous / Next Navigation */}
      <div className="flex items-center justify-between gap-3 pt-2">
        {previousExercise ? (
          <Link
            href={`/interview/${previousExercise.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="truncate max-w-[200px]">
              {locale === "vi" ? previousExercise.titleVi : previousExercise.titleEn}
            </span>
          </Link>
        ) : (
          <div />
        )}
        {nextExercise ? (
          <Link
            href={`/interview/${nextExercise.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium hover:bg-surface-elevated"
          >
            <span className="truncate max-w-[200px]">
              {locale === "vi" ? nextExercise.titleVi : nextExercise.titleEn}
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
