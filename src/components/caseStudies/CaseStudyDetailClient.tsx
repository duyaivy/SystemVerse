"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  DollarSign,
  ExternalLink,
  Flame,
  FlaskConical,
  GitCompare,
  HelpCircle,
  Info,
  Layers,
  Lock,
  Network,
  Shield,
} from "lucide-react";
import type {
  CaseStudyDefinition,
  CaseStudyQuizQuestion,
} from "@/content/schemas/caseStudy";
import {
  CASE_STUDY_CATEGORY_LABELS,
  type CaseStudyNavEntry,
} from "@/content/caseStudies/navIndex";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import type { QuizQuestion } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { InteractiveQuizCard } from "@/components/learn/InteractiveQuizCard";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";
import {
  isCaseStudyCompleted,
  useCaseStudyProgressStore,
} from "@/stores/caseStudyProgressStore";
import { CaseStudyChallengeLab } from "./CaseStudyChallengeLab";
import { CaseStudyComparisonPanel } from "./CaseStudyComparisonPanel";
import { CaseStudyTopologyExplorer } from "./CaseStudyTopologyExplorer";

export interface CaseStudyDetailClientProps {
  readonly caseStudy: CaseStudyDefinition;
  readonly previousStudy: CaseStudyNavEntry | null;
  readonly nextStudy: CaseStudyNavEntry | null;
}

type DetailTab = "spec" | "architecture" | "compare" | "challenge" | "quiz";

function mapQuizToLocale(
  questions: ReadonlyArray<CaseStudyQuizQuestion>,
  locale: Locale,
): QuizQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    question: locale === "vi" ? q.question.vi : q.question.en,
    conceptTag: q.conceptTag,
    options: q.options.map((opt) => ({
      id: opt.id,
      text: locale === "vi" ? opt.text.vi : opt.text.en,
      whyWrong: opt.whyWrong
        ? locale === "vi"
          ? opt.whyWrong.vi
          : opt.whyWrong.en
        : undefined,
    })),
    correctOptionId: q.correctOptionId,
    explanation: locale === "vi" ? q.explanation.vi : q.explanation.en,
  }));
}

export function CaseStudyDetailClient({
  caseStudy,
  previousStudy,
  nextStudy,
}: CaseStudyDetailClientProps): React.JSX.Element {
  const locale = useLocale();
  const [activeTab, setActiveTab] = React.useState<DetailTab>("spec");

  const hydrated = useCaseStudyProgressStore((s) => s.hydrated);
  const entry = useCaseStudyProgressStore((s) => s.studies[caseStudy.id]);
  const hydrate = useCaseStudyProgressStore((s) => s.hydrate);
  const markVisited = useCaseStudyProgressStore((s) => s.markVisited);
  const selectQuizAnswer = useCaseStudyProgressStore((s) => s.selectQuizAnswer);
  const submitQuiz = useCaseStudyProgressStore((s) => s.submitQuiz);

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  React.useEffect(() => {
    if (hydrated) {
      markVisited(caseStudy.id);
    }
  }, [hydrated, markVisited, caseStudy.id]);

  const completed = hydrated && isCaseStudyCompleted(entry);

  const allVariants = React.useMemo(
    () => [
      caseStudy.baselineArchitecture,
      caseStudy.scaledArchitecture,
      ...caseStudy.alternativeArchitectures,
    ],
    [caseStudy],
  );

  const localizedQuiz = React.useMemo(
    () => mapQuizToLocale(caseStudy.quiz, locale),
    [caseStudy.quiz, locale],
  );

  const relatedLessons = React.useMemo(() => {
    const map = new Map(FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => [l.slug, l]));
    return caseStudy.relatedLessonSlugs
      .map((slug) => map.get(slug))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [caseStudy.relatedLessonSlugs]);

  const categoryLabel =
    locale === "vi"
      ? CASE_STUDY_CATEGORY_LABELS[caseStudy.category].vi
      : CASE_STUDY_CATEGORY_LABELS[caseStudy.category].en;

  const tabs: ReadonlyArray<{
    readonly id: DetailTab;
    readonly label: string;
    readonly icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "spec",
      label: tBi(locale, "Bài toán & Ước tính", "Problem, Capacity & API"),
      icon: BookOpen,
    },
    {
      id: "architecture",
      label: tBi(locale, "Kiến trúc 3D & Rủi ro", "3D Topology & Trade-offs"),
      icon: Layers,
    },
    {
      id: "compare",
      label: tBi(locale, "So sánh Song song", "Compare Mode"),
      icon: GitCompare,
    },
    {
      id: "challenge",
      label: tBi(locale, "Thử thách Thiết kế", "Practice Challenge"),
      icon: FlaskConical,
    },
    {
      id: "quiz",
      label: tBi(locale, "Quiz & Giới hạn", "Quiz, Refs & Limits"),
      icon: HelpCircle,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Status */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/case-studies"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {tBi(locale, "Tất cả 12 Case Studies", "All 12 Case Studies")}
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {hydrated && entry?.comparedArchitectures && (
              <Badge variant="accent" className="text-[10px]">
                {tBi(locale, "Đã so sánh", "Compared")}
              </Badge>
            )}
            {hydrated && entry?.challengePassed && (
              <Badge variant="success" className="text-[10px]">
                {tBi(locale, "Đạt thử thách", "Challenge Solved")}
              </Badge>
            )}
            {completed && (
              <Badge variant="success" className="gap-1 text-[10px]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{tBi(locale, "Hoàn thành", "Completed")}</span>
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent" className="font-mono-tabular">
                Case Study #{String(caseStudy.number).padStart(2, "0")}
              </Badge>
              <Badge variant="muted">{categoryLabel}</Badge>
              <DifficultyBadge difficulty={caseStudy.difficulty} />
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {caseStudy.estimatedMinutes} {tBi(locale, "phút", "min")}
              </span>
            </div>

            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {locale === "vi" ? caseStudy.title.vi : caseStudy.title.en}
            </h1>
            <p className="max-w-3xl text-xs text-muted-foreground sm:text-sm">
              {locale === "vi" ? caseStudy.subtitle.vi : caseStudy.subtitle.en}
            </p>
          </div>
        </div>

        {/* Educational Reference Disclaimer */}
        <div className="flex items-start gap-2 rounded-md border border-accent/30 bg-accent-muted/15 px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            {locale === "vi"
              ? caseStudy.limitations.educationalDisclaimer.vi
              : caseStudy.limitations.educationalDisclaimer.en}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label={tBi(locale, "Các phần của Case Study", "Case Study Sections")}
        onKeyDown={(e) => {
          const idx = tabs.findIndex((t) => t.id === activeTab);
          if (idx < 0) return;
          if (e.key === "ArrowRight") {
            e.preventDefault();
            setActiveTab(tabs[(idx + 1) % tabs.length]!.id);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length]!.id);
          }
        }}
        className="flex flex-wrap gap-1.5 border-b border-border pb-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`cs-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`cs-panel-${tab.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-surface text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Problem, Requirements, Traffic, Capacity, API, Data Model */}
      {activeTab === "spec" && (
        <div
          role="tabpanel"
          id="cs-panel-spec"
          aria-labelledby="cs-tab-spec"
          className="space-y-5"
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {tBi(locale, "1. Phát biểu Bài toán", "1. Problem Statement")}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {locale === "vi"
                ? caseStudy.problemStatement.vi
                : caseStudy.problemStatement.en}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {tBi(
                    locale,
                    "2. Yêu cầu Chức năng (Functional)",
                    "2. Functional Requirements",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {caseStudy.functionalRequirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono-tabular text-accent">
                        FR{idx + 1}.
                      </span>
                      <span>{locale === "vi" ? req.vi : req.en}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {tBi(
                    locale,
                    "3. Yêu cầu Phi chức năng (Non-Functional)",
                    "3. Non-Functional Requirements",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {caseStudy.nonFunctionalRequirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono-tabular text-accent">
                        NFR{idx + 1}.
                      </span>
                      <span>{locale === "vi" ? req.vi : req.en}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Traffic Assumptions */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {tBi(
                  locale,
                  "4. Giả định Lưu lượng Tường minh",
                  "4. Explicit Traffic Assumptions",
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {caseStudy.trafficAssumptions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-border bg-surface-elevated/40 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {locale === "vi" ? item.metric.vi : item.metric.en}
                    </span>
                    <Badge variant="accent" className="font-mono-tabular">
                      {item.value}
                    </Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {locale === "vi" ? item.rationale.vi : item.rationale.en}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Back-of-the-Envelope Capacity Estimation */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Cpu className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    "5. Ước tính Dung lượng (Back-of-the-Envelope)",
                    "5. Back-of-the-Envelope Capacity Estimation",
                  )}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">{tBi(locale, "Hạng mục", "Item")}</th>
                    <th className="py-2 pr-3">{tBi(locale, "Công thức", "Formula")}</th>
                    <th className="py-2 pr-3">{tBi(locale, "Kết quả", "Result")}</th>
                    <th className="py-2">{tBi(locale, "Ghi chú", "Notes")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {caseStudy.capacityEstimation.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-3 font-medium text-foreground">
                        {locale === "vi" ? row.label.vi : row.label.en}
                      </td>
                      <td className="py-2 pr-3 font-mono-tabular text-[11px] text-muted-foreground">
                        {row.formula}
                      </td>
                      <td className="py-2 pr-3 font-mono-tabular font-semibold text-accent">
                        {row.result}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {locale === "vi" ? row.note.vi : row.note.en}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* API Design */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Network className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>{tBi(locale, "6. Thiết kế API", "6. API Design")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {caseStudy.apiDesign.map((api) => (
                <div
                  key={api.id}
                  className="rounded-md border border-border bg-surface-elevated/30 p-3 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent" className="font-mono-tabular">
                      {api.method}
                    </Badge>
                    <code className="font-mono-tabular text-foreground">
                      {api.path}
                    </code>
                    <span className="text-muted-foreground">
                      — {locale === "vi" ? api.summary.vi : api.summary.en}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 font-mono-tabular text-[11px] text-muted-foreground sm:grid-cols-2">
                    <div>Req: {api.requestSummary}</div>
                    <div>Res: {api.responseSummary}</div>
                  </div>
                  <div className="text-[11px] text-accent">
                    {locale === "vi"
                      ? api.idempotencyOrAuthNote.vi
                      : api.idempotencyOrAuthNote.en}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Data Model */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Database className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {tBi(locale, "7. Mô hình Dữ liệu (Data Model)", "7. Data Model")}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {caseStudy.dataModel.map((entity) => (
                <div
                  key={entity.id}
                  className="rounded-md border border-border bg-surface-elevated/30 p-3 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-foreground">
                      {entity.name}
                    </span>
                    <Badge variant="muted">{entity.storageEngine}</Badge>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-accent">
                    Key / Index: {entity.partitionOrIndexKey}
                  </div>
                  <div className="space-y-1 border-t border-border pt-2 font-mono-tabular text-[11px]">
                    {entity.fields.map((f) => (
                      <div key={f.name} className="flex justify-between gap-2">
                        <span className="text-foreground">{f.name}</span>
                        <span className="text-muted-foreground">
                          {f.type} ({f.constraint})
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                    {locale === "vi"
                      ? entity.accessPattern.vi
                      : entity.accessPattern.en}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: Interactive 3D Topology, Baseline/Scaled/Alternatives, Bottlenecks, Failures, Security, Cost */}
      {activeTab === "architecture" && (
        <div
          role="tabpanel"
          id="cs-panel-architecture"
          aria-labelledby="cs-tab-architecture"
          className="space-y-5"
        >
          <CaseStudyTopologyExplorer
            caseStudySlug={caseStudy.slug}
            variants={allVariants}
            failureScenarios={caseStudy.failureScenarios}
            trafficProfile={caseStudy.comparisonTrafficProfile}
            defaultSeed={caseStudy.defaultSeed}
          />

          {/* Baseline, Scaled & Alternative Architecture Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {allVariants.map((variant) => (
              <Card key={variant.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-xs font-semibold">
                      {locale === "vi" ? variant.name.vi : variant.name.en}
                    </CardTitle>
                    <Badge
                      variant={
                        variant.kind === "scaled"
                          ? "success"
                          : variant.kind === "baseline"
                            ? "warning"
                            : "accent"
                      }
                      className="text-[10px]"
                    >
                      {variant.kind}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>{locale === "vi" ? variant.summary.vi : variant.summary.en}</p>
                  <ul className="space-y-1">
                    {variant.architecturalHighlights.map((h, i) => (
                      <li key={i}>• {locale === "vi" ? h.vi : h.en}</li>
                    ))}
                  </ul>
                  <div className="border-t border-border pt-2 text-[11px] text-foreground">
                    <span className="font-semibold text-accent">
                      {tBi(locale, "Đánh đổi", "Trade-offs")}:{" "}
                    </span>
                    {locale === "vi"
                      ? variant.tradeOffSummary.vi
                      : variant.tradeOffSummary.en}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Bottleneck Analysis */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                <span>
                  {tBi(locale, "Phân tích Điểm nghẽn (Bottleneck Analysis)", "Bottleneck Analysis")}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {caseStudy.bottleneckAnalysis.map((b) => (
                <div
                  key={b.id}
                  className="rounded-md border border-border bg-surface-elevated/30 p-3 text-xs space-y-1.5"
                >
                  <div className="font-semibold text-foreground">
                    {locale === "vi" ? b.component.vi : b.component.en}
                  </div>
                  <div className="text-warning">
                    {locale === "vi" ? b.symptom.vi : b.symptom.en}
                  </div>
                  <p className="text-muted-foreground">
                    <strong className="text-foreground">
                      {tBi(locale, "Nguyên nhân", "Root cause")}:{" "}
                    </strong>
                    {locale === "vi" ? b.rootCause.vi : b.rootCause.en}
                  </p>
                  <p className="text-muted-foreground">
                    <strong className="text-success">
                      {tBi(locale, "Giảm thiểu", "Mitigation")}:{" "}
                    </strong>
                    {locale === "vi" ? b.mitigation.vi : b.mitigation.en}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Failure Scenarios & Security Considerations */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Flame className="h-4 w-4 text-danger" aria-hidden="true" />
                  <span>
                    {tBi(locale, "Kịch bản Lỗi & Phục hồi", "Failure Scenarios")}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {caseStudy.failureScenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded border border-border bg-surface-elevated/30 p-3 space-y-1"
                  >
                    <div className="font-semibold text-foreground">
                      {locale === "vi" ? sc.title.vi : sc.title.en}
                    </div>
                    <p className="text-muted-foreground">
                      {locale === "vi" ? sc.description.vi : sc.description.en}
                    </p>
                    <p className="text-warning">
                      {tBi(locale, "Tác động", "Impact")}:{" "}
                      {locale === "vi" ? sc.expectedImpact.vi : sc.expectedImpact.en}
                    </p>
                    <p className="text-success">
                      {tBi(locale, "Ứng phó", "Mitigation")}:{" "}
                      {locale === "vi"
                        ? sc.mitigationStrategy.vi
                        : sc.mitigationStrategy.en}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>
                    {tBi(locale, "Cân nhắc Bảo mật", "Security Considerations")}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {caseStudy.securityConsiderations.map((sec) => (
                  <div
                    key={sec.id}
                    className="rounded border border-border bg-surface-elevated/30 p-3 space-y-1"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Lock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>{locale === "vi" ? sec.threat.vi : sec.threat.en}</span>
                    </div>
                    <p className="text-muted-foreground">
                      {locale === "vi" ? sec.impact.vi : sec.impact.en}
                    </p>
                    <p className="text-success">
                      {tBi(locale, "Phòng vệ", "Defense")}:{" "}
                      {locale === "vi" ? sec.defense.vi : sec.defense.en}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Cost & Operational Complexity Trade-offs */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <DollarSign className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    "Đánh đổi Chi phí & Độ phức tạp Vận hành",
                    "Cost & Operational Complexity Trade-offs",
                  )}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
              <div>
                <div className="font-semibold text-foreground">
                  {tBi(locale, "Yếu tố chi phí chính", "Primary Cost Drivers")}
                </div>
                <ul className="mt-1.5 space-y-1 text-muted-foreground">
                  {caseStudy.costAndComplexity.costDrivers.map((d, i) => (
                    <li key={i}>• {locale === "vi" ? d.vi : d.en}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-foreground">
                  {tBi(locale, "Độ phức tạp vận hành", "Operational Complexity")}
                </div>
                <ul className="mt-1.5 space-y-1 text-muted-foreground">
                  {caseStudy.costAndComplexity.operationalComplexityNotes.map(
                    (n, i) => (
                      <li key={i}>• {locale === "vi" ? n.vi : n.en}</li>
                    ),
                  )}
                </ul>
              </div>
              <div className="md:col-span-2 rounded border border-border bg-surface-elevated/40 p-2.5 text-muted-foreground">
                <div>
                  <strong className="text-foreground">
                    {tBi(locale, "Hướng dẫn Sizing", "Sizing Guidance")}:{" "}
                  </strong>
                  {locale === "vi"
                    ? caseStudy.costAndComplexity.sizingGuidance.vi
                    : caseStudy.costAndComplexity.sizingGuidance.en}
                </div>
                <div className="mt-1 text-warning">
                  {locale === "vi"
                    ? caseStudy.costAndComplexity.pricingAssumptionNote.vi
                    : caseStudy.costAndComplexity.pricingAssumptionNote.en}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: Side-by-Side Comparison Mode */}
      {activeTab === "compare" && (
        <div
          role="tabpanel"
          id="cs-panel-compare"
          aria-labelledby="cs-tab-compare"
        >
          <CaseStudyComparisonPanel
            caseStudyId={caseStudy.id}
            variants={allVariants}
            defaultTraffic={caseStudy.comparisonTrafficProfile}
            defaultSeed={caseStudy.defaultSeed}
            defaultDurationMs={caseStudy.defaultDurationMs}
            failureScenarios={caseStudy.failureScenarios}
          />
        </div>
      )}

      {/* TAB 4: Interactive Practice Challenge */}
      {activeTab === "challenge" && (
        <div
          role="tabpanel"
          id="cs-panel-challenge"
          aria-labelledby="cs-tab-challenge"
        >
          <CaseStudyChallengeLab
            caseStudyId={caseStudy.id}
            caseStudySlug={caseStudy.slug}
            challenge={caseStudy.practiceChallenge}
          />
        </div>
      )}

      {/* TAB 5: Quiz, References, Limitations & Related Labs */}
      {activeTab === "quiz" && (
        <div
          role="tabpanel"
          id="cs-panel-quiz"
          aria-labelledby="cs-tab-quiz"
          className="space-y-5"
        >
          <InteractiveQuizCard
            questions={localizedQuiz}
            selectedAnswers={entry?.quizSelectedAnswers ?? {}}
            submittedScore={entry?.quizSubmittedScore ?? null}
            seedPrefix={caseStudy.id}
            onSelectAnswer={(qId, optId) =>
              selectQuizAnswer(caseStudy.id, qId, optId)
            }
            onSubmitQuiz={(score, total) =>
              submitQuiz(caseStudy.id, score, total)
            }
          />

          {/* Simulation Assumptions & Limitations */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    "Giả định & Giới hạn Mô phỏng",
                    "Simulation Assumptions & Limitations",
                  )}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
              <div>
                <div className="font-semibold text-foreground">
                  {tBi(locale, "Giả định mô hình", "Model Assumptions")}
                </div>
                <ul className="mt-1.5 space-y-1 text-muted-foreground">
                  {caseStudy.limitations.assumptions.map((a, i) => (
                    <li key={i}>• {locale === "vi" ? a.vi : a.en}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-foreground">
                  {tBi(locale, "Giới hạn đã biết", "Known Limitations")}
                </div>
                <ul className="mt-1.5 space-y-1 text-muted-foreground">
                  {caseStudy.limitations.limitations.map((l, i) => (
                    <li key={i}>• {locale === "vi" ? l.vi : l.en}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* References & Related Labs */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {tBi(locale, "Tài liệu Tham khảo", "Technical References")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {caseStudy.references.map((ref) => (
                  <div
                    key={ref.id}
                    className="rounded border border-border bg-surface-elevated/30 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {ref.title}
                      </span>
                      <Badge variant="muted" className="text-[10px] uppercase">
                        {ref.kind}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-accent">{ref.source}</div>
                    <p className="text-[11px] text-muted-foreground">
                      {locale === "vi" ? ref.note.vi : ref.note.en}
                    </p>
                    {ref.url && (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline"
                      >
                        <span>{tBi(locale, "Mở tài liệu", "Open Source")}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {tBi(
                    locale,
                    "Bài Lab Nền tảng Liên quan",
                    "Related Fundamental Labs",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {relatedLessons.map((lesson) => (
                  <Link
                    key={lesson.id}
                    href={`/learn/${lesson.trackSlug}/${lesson.slug}`}
                    className="flex items-center justify-between rounded border border-border bg-surface-elevated/30 px-3 py-2 hover:border-accent/60 hover:bg-surface-elevated"
                  >
                    <div>
                      <span className="font-mono-tabular text-[11px] text-accent mr-2">
                        #{String(lesson.number).padStart(2, "0")}
                      </span>
                      <span className="font-medium text-foreground">
                        {locale === "vi" ? lesson.titleVi : lesson.title}
                      </span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Prev / Next Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs">
        {previousStudy ? (
          <Link
            href={`/case-studies/${previousStudy.slug}`}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 hover:border-accent/60"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>
              #{String(previousStudy.number).padStart(2, "0")}{" "}
              {locale === "vi" ? previousStudy.titleVi : previousStudy.titleEn}
            </span>
          </Link>
        ) : (
          <span />
        )}

        {nextStudy && (
          <Link
            href={`/case-studies/${nextStudy.slug}`}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 hover:border-accent/60"
          >
            <span>
              #{String(nextStudy.number).padStart(2, "0")}{" "}
              {locale === "vi" ? nextStudy.titleVi : nextStudy.titleEn}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
