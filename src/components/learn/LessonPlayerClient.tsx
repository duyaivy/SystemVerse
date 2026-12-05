"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  FlaskConical,
  Lightbulb,
  Link2,
  ShieldCheck,
  Target,
} from "lucide-react";
import type {
  CurriculumTrack,
  GlossaryTerm,
  LessonDefinition,
} from "@/content/schemas/lesson";
import type { LessonNavLink } from "@/content/learning/registry";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import {
  isLessonCompleted,
  useLearningProgressStore,
} from "@/stores/learningProgressStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { InteractiveQuizCard } from "./InteractiveQuizCard";
import { cn } from "@/lib/utils";

const DesLessonLabEmbed = dynamic(
  () => import("./DesLessonLabEmbed").then((m) => m.DesLessonLabEmbed),
  {
    ssr: true,
    loading: () => (
      <div className="flex min-h-[360px] items-center justify-center rounded-md border border-border bg-surface p-6 text-xs text-muted-foreground">
        <span className="animate-pulse">Loading simulation lab...</span>
      </div>
    ),
  },
);

const StepVisualizerHost = dynamic(
  () => import("./visualizers/StepVisualizerHost").then((m) => m.StepVisualizerHost),
  {
    ssr: true,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center rounded-md border border-border bg-surface p-6 text-xs text-muted-foreground">
        <span className="animate-pulse">Loading interactive visualizer...</span>
      </div>
    ),
  },
);

export interface LessonPlayerClientProps {
  readonly trackVi: CurriculumTrack;
  readonly trackEn: CurriculumTrack;
  readonly lessonVi: LessonDefinition;
  readonly lessonEn: LessonDefinition;
  readonly prerequisitesVi: ReadonlyArray<LessonNavLink>;
  readonly prerequisitesEn: ReadonlyArray<LessonNavLink>;
  readonly prevLessonVi?: LessonNavLink;
  readonly prevLessonEn?: LessonNavLink;
  readonly nextLessonVi?: LessonNavLink;
  readonly nextLessonEn?: LessonNavLink;
  readonly glossaryTermsVi: ReadonlyArray<GlossaryTerm>;
  readonly glossaryTermsEn: ReadonlyArray<GlossaryTerm>;
}

type LessonTab = "theory" | "guided" | "challenge-quiz" | "glossary";

export function LessonPlayerClient({
  trackVi,
  trackEn,
  lessonVi,
  lessonEn,
  prerequisitesVi,
  prerequisitesEn,
  prevLessonVi,
  prevLessonEn,
  nextLessonVi,
  nextLessonEn,
  glossaryTermsVi,
  glossaryTermsEn,
}: LessonPlayerClientProps): React.JSX.Element {
  const locale = useLocale();
  const track = locale === "vi" ? trackVi : trackEn;
  const lesson = locale === "vi" ? lessonVi : lessonEn;
  const prerequisites = locale === "vi" ? prerequisitesVi : prerequisitesEn;
  const prevLesson = locale === "vi" ? prevLessonVi : prevLessonEn;
  const nextLesson = locale === "vi" ? nextLessonVi : nextLessonEn;
  const glossaryTerms = locale === "vi" ? glossaryTermsVi : glossaryTermsEn;

  const [activeTab, setActiveTab] = React.useState<LessonTab>("theory");
  const [focusedNodeId, setFocusedNodeId] = React.useState<string>(
    lesson.nodeExplanations[0]?.nodeId ?? "",
  );
  const [showHintIndex, setShowHintIndex] = React.useState<number>(0);

  const hydrated = useLearningProgressStore((s) => s.hydrated);
  const progressMap = useLearningProgressStore((s) => s.lessons);
  const hydrate = useLearningProgressStore((s) => s.hydrate);
  const markVisited = useLearningProgressStore((s) => s.markVisited);
  const toggleGuidedStep = useLearningProgressStore((s) => s.toggleGuidedStep);
  const markExperimentTried = useLearningProgressStore((s) => s.markExperimentTried);
  const markChallengePassed = useLearningProgressStore((s) => s.markChallengePassed);
  const selectQuizAnswer = useLearningProgressStore((s) => s.selectQuizAnswer);
  const submitQuiz = useLearningProgressStore((s) => s.submitQuiz);

  React.useEffect(() => {
    hydrate();
    markVisited(lesson.id);
  }, [hydrate, markVisited, lesson.id]);

  const entry = hydrated ? progressMap[lesson.id] : undefined;
  const completed = isLessonCompleted(entry);
  const completedSteps = entry?.completedStepIds ?? [];
  const triedExperiments = entry?.experimentedIds ?? [];
  const challengePassed = entry?.challengePassed ?? false;
  const selectedQuizAnswers = entry?.quizSelectedAnswers ?? {};
  const submittedScore = entry?.quizSubmittedScore ?? null;

  const focusedNode =
    lesson.nodeExplanations.find((n) => n.nodeId === focusedNodeId) ??
    lesson.nodeExplanations[0];

  const navIndexEntry = FUNDAMENTAL_LESSON_NAV_INDEX.find((item) => item.id === lesson.id);
  const displayLessonTitle = navIndexEntry
    ? locale === "vi"
      ? navIndexEntry.titleVi
      : navIndexEntry.title
    : lesson.title;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header & Breadcrumb Return */}
      <div className="space-y-3">
        <Link
          href={`/learn/${track.slug}`}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {tBi(
            locale,
            `Quay lại Track ${track.code}: ${track.title}`,
            `Back to Track ${track.code}: ${track.title}`,
          )}
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">
                Track {track.code} · {tBi(locale, "Bài", "Lesson")} {lesson.number}/
                {FUNDAMENTAL_LESSON_NAV_INDEX.length}
              </Badge>
              <DifficultyBadge difficulty={lesson.difficulty} />
              <span className="font-mono-tabular inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {lesson.estimatedMinutes} {tBi(locale, "phút", "min")}
              </span>
              <span className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted-foreground">
                Schema v{lesson.schemaVersion} ·{" "}
                {lesson.visualization.kind === "des_topology"
                  ? tBi(locale, "Mô phỏng DES 3D", "Live DES 3D")
                  : tBi(locale, "Trình trực quan từng bước", "Step Visualizer")}
              </span>
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {displayLessonTitle}
            </h1>
            <p className="text-xs font-medium text-accent">{lesson.subtitle}</p>
            <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {lesson.summary}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {completed ? (
              <Badge variant="success" className="gap-1 py-1 px-2.5 text-xs">
                <ShieldCheck className="h-3.5 w-3.5" />
                {tBi(locale, "Đã hoàn thành", "Completed")}
              </Badge>
            ) : entry?.visited ? (
              <Badge variant="muted" className="py-1 px-2.5 text-xs">
                {tBi(
                  locale,
                  `Đang học (${completedSteps.length}/${lesson.guidedSteps.length} bước)`,
                  `In Progress (${completedSteps.length}/${lesson.guidedSteps.length} steps)`,
                )}
              </Badge>
            ) : null}
          </div>
        </div>

        {/* Prerequisites Bar */}
        {prerequisites.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-muted-foreground font-medium">
              {tBi(locale, "Kiến thức tiên quyết:", "Prerequisites:")}
            </span>
            {prerequisites.map((pre) => {
              const preDone = isLessonCompleted(hydrated ? progressMap[pre.id] : undefined);
              return (
                <Link
                  key={pre.id}
                  href={`/learn/${pre.trackSlug}/${pre.slug}`}
                  className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-foreground hover:border-accent/40 hover:text-accent"
                >
                  {preDone ? (
                    <CheckCircle2 className="h-3 w-3 text-success" />
                  ) : (
                    <Circle className="h-3 w-3 text-muted-foreground" />
                  )}
                  <span>
                    #{pre.number} {pre.title}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Visualization + Contextual Node Explainer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {lesson.visualization.kind === "des_topology" ? (
            <DesLessonLabEmbed
              spec={lesson.visualization}
              lessonTitle={displayLessonTitle}
              challengePassed={challengePassed}
              onChallengePassed={() => markChallengePassed(lesson.id)}
              onNodeFocus={(nid) => {
                if (lesson.nodeExplanations.some((n) => n.nodeId === nid)) {
                  setFocusedNodeId(nid);
                }
              }}
            />
          ) : (
            <StepVisualizerHost
              spec={lesson.visualization}
              challengePassed={challengePassed}
              onChallengePassed={() => markChallengePassed(lesson.id)}
            />
          )}
        </div>

        {/* Contextual Node / Component Explanations */}
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              {tBi(locale, "Giải thích từng thành phần", "Contextual Component Inspector")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {lesson.nodeExplanations.map((node) => (
                  <Button
                    key={node.nodeId}
                    type="button"
                    size="sm"
                    variant={focusedNode?.nodeId === node.nodeId ? "default" : "outline"}
                    onClick={() => setFocusedNodeId(node.nodeId)}
                    className="h-6 px-2 text-[11px]"
                  >
                    {node.label}
                  </Button>
                ))}
              </div>

              {focusedNode && (
                <div className="space-y-2.5 rounded border border-border bg-background/70 p-3 text-xs">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {tBi(locale, "Vai trò", "Role")}
                    </div>
                    <p className="mt-0.5 text-foreground leading-relaxed">{focusedNode.role}</p>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-success">
                      {tBi(locale, "Hành vi bình thường", "Healthy Behavior")}
                    </div>
                    <p className="mt-0.5 text-muted-foreground leading-relaxed">
                      {focusedNode.healthyBehavior}
                    </p>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-danger">
                      {tBi(locale, "Chế độ lỗi", "Failure Mode")}
                    </div>
                    <p className="mt-0.5 text-muted-foreground leading-relaxed">
                      {focusedNode.failureMode}
                    </p>
                  </div>
                  <div className="rounded bg-surface-elevated/60 p-2 text-[11px]">
                    <span className="font-semibold text-accent">
                      {tBi(locale, "Gợi ý tinh chỉnh: ", "Tuning Tip: ")}
                    </span>
                    <span className="text-muted-foreground">{focusedNode.tuningTip}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded border border-border bg-background/50 p-2.5 text-[11px] text-muted-foreground">
              <div className="font-semibold text-foreground mb-1">
                {tBi(locale, "Mục tiêu học tập:", "Learning Objectives:")}
              </div>
              <ul className="space-y-1">
                {lesson.learningObjectives.map((obj) => (
                  <li key={obj} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Section Tabs */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label={tBi(locale, "Các mục nội dung bài học", "Lesson Content Tabs")}
          onKeyDown={(e) => {
            const order: ReadonlyArray<LessonTab> = [
              "theory",
              "guided",
              "challenge-quiz",
              "glossary",
            ];
            const idx = order.indexOf(activeTab);
            if (e.key === "ArrowRight") {
              e.preventDefault();
              setActiveTab(order[(idx + 1) % order.length]!);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              setActiveTab(order[(idx - 1 + order.length) % order.length]!);
            }
          }}
          className="flex flex-wrap items-center gap-1 border-b border-border pb-1"
        >
          {(
            [
              {
                id: "theory",
                label: tBi(locale, "Lý thuyết & Mô hình", "Theory & Model"),
                icon: BookOpen,
              },
              {
                id: "guided",
                label: tBi(
                  locale,
                  `Các bước hướng dẫn & Thí nghiệm (${lesson.guidedSteps.length + lesson.experiments.length})`,
                  `Guided Steps & Experiments (${lesson.guidedSteps.length + lesson.experiments.length})`,
                ),
                icon: FlaskConical,
              },
              {
                id: "challenge-quiz",
                label: tBi(
                  locale,
                  `Thử thách & Trắc nghiệm (${lesson.quiz.length} câu)`,
                  `Challenge & Quiz (${lesson.quiz.length}Q)`,
                ),
                icon: Target,
              },
              {
                id: "glossary",
                label: tBi(
                  locale,
                  `Thuật ngữ (${lesson.references.length})`,
                  `Glossary (${lesson.references.length})`,
                ),
                icon: Link2,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`lesson-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`lesson-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-t border-b-2 px-3 py-2 text-xs font-medium transition-colors",
                  active
                    ? "border-accent bg-surface text-accent"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: Theory & Architecture */}
        {activeTab === "theory" && (
          <div
            role="tabpanel"
            id="lesson-panel-theory"
            aria-labelledby="lesson-tab-theory"
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {lesson.theorySections.map((sec) => (
                <Card key={sec.id}>
                  <CardHeader>
                    <CardTitle className="text-sm">{sec.heading}</CardTitle>
                    <p className="text-[11px] font-medium text-accent">{sec.summary}</p>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <p className="leading-relaxed text-muted-foreground">{sec.body}</p>
                    <ul className="space-y-1 border-t border-border pt-2">
                      {sec.keyPoints.map((kp) => (
                        <li key={kp} className="flex items-start gap-1.5 text-foreground">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                          <span>{kp}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Real-World Use Cases + Trade-offs */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">
                    {tBi(locale, "Tình huống thực tế", "Real-World Production Use Cases")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {lesson.realWorldUseCases.map((uc) => (
                    <div
                      key={uc.system}
                      className="rounded border border-border bg-background/60 p-2.5 space-y-1"
                    >
                      <div className="font-semibold text-accent">{uc.system}</div>
                      <div className="text-foreground">{uc.scenario}</div>
                      <div className="text-muted-foreground">{uc.whyItFits}</div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">
                    {tBi(locale, "Đánh đổi kiến trúc", "Architecture Trade-Offs")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded border border-success/30 bg-success-muted/10 p-2.5 space-y-1">
                      <div className="font-semibold text-success">
                        {tBi(locale, "Ưu điểm", "Strengths")}
                      </div>
                      <ul className="space-y-1 text-muted-foreground">
                        {lesson.tradeOffs.pros.map((p) => (
                          <li key={p}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded border border-danger/30 bg-danger-muted/10 p-2.5 space-y-1">
                      <div className="font-semibold text-danger">
                        {tBi(locale, "Nhược điểm", "Drawbacks")}
                      </div>
                      <ul className="space-y-1 text-muted-foreground">
                        {lesson.tradeOffs.cons.map((c) => (
                          <li key={c}>• {c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <p>
                      <span className="font-semibold text-foreground">
                        {tBi(locale, "Nên dùng khi: ", "Use when: ")}
                      </span>
                      <span className="text-muted-foreground">{lesson.tradeOffs.useWhen}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-foreground">
                        {tBi(locale, "Tránh dùng khi: ", "Avoid when: ")}
                      </span>
                      <span className="text-muted-foreground">{lesson.tradeOffs.avoidWhen}</span>
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Common Misconceptions & Key Takeaways (when defined) */}
            {(lesson.commonMisconceptions?.length || lesson.keyTakeaways?.length) ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {lesson.commonMisconceptions && lesson.commonMisconceptions.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">
                        {tBi(locale, "Hiểu lầm phổ biến", "Common Misconceptions")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-xs">
                      {lesson.commonMisconceptions.map((item) => (
                        <div
                          key={item.misconception}
                          className="rounded border border-border bg-background/60 p-2.5 space-y-1"
                        >
                          <div className="font-semibold text-danger">
                            {tBi(locale, "Hiểu lầm: ", "Myth: ")}
                            {item.misconception}
                          </div>
                          <div className="text-muted-foreground leading-relaxed">
                            <span className="font-semibold text-success">
                              {tBi(locale, "Thực tế: ", "Reality: ")}
                            </span>
                            {item.reality}
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {lesson.keyTakeaways && lesson.keyTakeaways.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">
                        {tBi(locale, "Điểm cốt lõi", "Key Takeaways")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 text-xs">
                        {lesson.keyTakeaways.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-foreground">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                            <span className="leading-relaxed">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : null}

            {/* Model Assumptions & Limitations */}
            <Card className="border-warning/30 bg-warning-muted/10">
              <CardHeader className="flex-row items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <CardTitle className="text-sm">
                  {tBi(
                    locale,
                    "Giả định & Giới hạn mô hình",
                    "Simulation Assumptions & Limitations (Model Honesty)",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                <div>
                  <div className="font-semibold text-foreground mb-1">
                    {tBi(locale, "Giả định rõ ràng", "Explicit Assumptions")}
                  </div>
                  <ul className="space-y-1 text-muted-foreground">
                    {lesson.assumptionsAndLimitations.assumptions.map((a) => (
                      <li key={a}>• {a}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-foreground mb-1">
                    {tBi(locale, "Giới hạn đã biết", "Known Limitations")}
                  </div>
                  <ul className="space-y-1 text-muted-foreground">
                    {lesson.assumptionsAndLimitations.limitations.map((l) => (
                      <li key={l}>• {l}</li>
                    ))}
                  </ul>
                </div>
                <p className="md:col-span-2 rounded border border-warning/20 bg-background/50 p-2 text-[11px] text-warning">
                  {lesson.assumptionsAndLimitations.disclaimer}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2: Guided Steps & Interactive Experiments */}
        {activeTab === "guided" && (
          <div
            role="tabpanel"
            id="lesson-panel-guided"
            aria-labelledby="lesson-tab-guided"
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  {tBi(
                    locale,
                    `Hướng dẫn từng bước (${completedSteps.length}/${lesson.guidedSteps.length})`,
                    `Guided Walkthrough (${completedSteps.length}/${lesson.guidedSteps.length})`,
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {lesson.guidedSteps.map((step, idx) => {
                  const done = completedSteps.includes(step.id);
                  return (
                    <div
                      key={step.id}
                      className={cn(
                        "rounded border p-3 space-y-1.5",
                        done
                          ? "border-success/40 bg-success-muted/10"
                          : "border-border bg-background/60",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {tBi(locale, `Bước ${idx + 1}: ${step.title}`, `Step ${idx + 1}: ${step.title}`)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={done ? "secondary" : "outline"}
                          onClick={() => toggleGuidedStep(lesson.id, step.id)}
                          className="h-6 gap-1 px-2 text-[10px]"
                        >
                          {done ? (
                            <CheckCircle2 className="h-3 w-3 text-success" />
                          ) : (
                            <Circle className="h-3 w-3" />
                          )}
                          {done
                            ? tBi(locale, "Đã xong", "Done")
                            : tBi(locale, "Đánh dấu hoàn thành", "Mark Done")}
                        </Button>
                      </div>
                      <p className="text-muted-foreground">{step.instruction}</p>
                      <div className="text-[11px] text-accent font-mono-tabular">
                        {tBi(locale, "Thao tác: ", "Action: ")}
                        {step.recommendedAction}
                      </div>
                      <div className="text-[11px] text-muted-foreground italic">
                        {tBi(locale, "Quan sát: ", "Observe: ")}
                        {step.observationPrompt}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  {tBi(
                    locale,
                    `Thí nghiệm cấu hình (${triedExperiments.length}/${lesson.experiments.length})`,
                    `Configurable Experiments (${triedExperiments.length}/${lesson.experiments.length})`,
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {lesson.experiments.map((exp) => {
                  const tried = triedExperiments.includes(exp.id);
                  return (
                    <div
                      key={exp.id}
                      className="rounded border border-border bg-background/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{exp.title}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant={tried ? "secondary" : "outline"}
                          onClick={() => markExperimentTried(lesson.id, exp.id)}
                          className="h-6 px-2 text-[10px]"
                        >
                          {tried
                            ? tBi(locale, "Đã thử ✓", "Tested ✓")
                            : tBi(locale, "Đánh dấu đã thử", "Mark Tested")}
                        </Button>
                      </div>
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {tBi(locale, "Giả thuyết: ", "Hypothesis: ")}
                        </span>
                        {exp.hypothesis}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {exp.controlsToAdjust.map((c) => (
                          <Badge key={c} variant="muted" className="text-[10px]">
                            {c}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-[11px] text-accent">{exp.expectedObservation}</p>
                      <p className="text-[11px] text-muted-foreground">{exp.takeaway}</p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {lesson.failureScenarios && lesson.failureScenarios.length > 0 && (
              <Card className="lg:col-span-2 border-danger/30 bg-danger-muted/5">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-danger" />
                    {tBi(
                      locale,
                      "Kịch bản lỗi & Phân tích khôi phục",
                      "Failure Scenarios & Recovery Analysis",
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                  {lesson.failureScenarios.map((fs) => (
                    <div
                      key={fs.id}
                      className="rounded border border-border bg-background/70 p-3 space-y-1.5"
                    >
                      <div className="font-semibold text-foreground">{fs.title}</div>
                      <div className="text-[11px] text-muted-foreground">
                        <span className="font-semibold text-warning">
                          {tBi(locale, "Tác nhân: ", "Trigger: ")}
                        </span>
                        {fs.trigger}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        <span className="font-semibold text-danger">
                          {tBi(locale, "Tác động: ", "Impact: ")}
                        </span>
                        {fs.impact}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        <span className="font-semibold text-success">
                          {tBi(locale, "Giảm thiểu: ", "Mitigation: ")}
                        </span>
                        {fs.mitigation}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* TAB 3: Practical Challenge & Quiz */}
        {activeTab === "challenge-quiz" && (
          <div
            role="tabpanel"
            id="lesson-panel-challenge-quiz"
            aria-labelledby="lesson-tab-challenge-quiz"
            className="space-y-6"
          >
            <Card className={cn(challengePassed && "border-success/50 bg-success-muted/10")}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Target className="h-4 w-4 text-accent" />
                    {lesson.challenge.title}
                  </CardTitle>
                  <Badge variant={challengePassed ? "success" : "warning"}>
                    {challengePassed
                      ? tBi(locale, "Đã vượt qua thử thách", "Challenge Passed")
                      : tBi(locale, "Chưa vượt qua", "Not Yet Passed")}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-foreground leading-relaxed">{lesson.challenge.prompt}</p>
                {challengePassed && (
                  <p className="rounded border border-success/30 bg-success-muted/15 p-2.5 text-success font-medium">
                    {lesson.challenge.successMessage}
                  </p>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setShowHintIndex((prev) =>
                          Math.min(lesson.challenge.hints.length, prev + 1),
                        )
                      }
                      disabled={showHintIndex >= lesson.challenge.hints.length}
                      className="h-6 gap-1 px-2 text-[11px]"
                    >
                      <Lightbulb className="h-3 w-3 text-warning" />
                      {tBi(
                        locale,
                        `Xem gợi ý (${showHintIndex}/${lesson.challenge.hints.length})`,
                        `Show Hint (${showHintIndex}/${lesson.challenge.hints.length})`,
                      )}
                    </Button>
                  </div>
                  {showHintIndex > 0 && (
                    <ul className="space-y-1 rounded border border-border bg-background/60 p-2.5 text-muted-foreground">
                      {lesson.challenge.hints.slice(0, showHintIndex).map((h) => (
                        <li key={h}>• {h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>

            <InteractiveQuizCard
              questions={lesson.quiz}
              selectedAnswers={selectedQuizAnswers}
              submittedScore={submittedScore}
              seedPrefix={lesson.id}
              onSelectAnswer={(qId, optId) => selectQuizAnswer(lesson.id, qId, optId)}
              onSubmitQuiz={(score, total) => submitQuiz(lesson.id, score, total)}
            />
          </div>
        )}

        {/* TAB 4: Glossary & References */}
        {activeTab === "glossary" && (
          <div
            role="tabpanel"
            id="lesson-panel-glossary"
            aria-labelledby="lesson-tab-glossary"
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  {tBi(locale, "Thuật ngữ ngữ cảnh", "Contextual Glossary Terms")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {glossaryTerms.map((term) => (
                  <div
                    key={term.id}
                    className="rounded border border-border bg-background/60 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-accent">{term.term}</span>
                      <Badge variant="muted" className="text-[10px] capitalize">
                        {term.category}
                      </Badge>
                    </div>
                    <p className="text-foreground leading-relaxed">{term.definition}</p>
                    <p className="text-[11px] text-muted-foreground italic">
                      {term.analogyOrExample}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  {tBi(locale, "Tài liệu tham khảo", "Credible Technical References")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {lesson.references.map((ref) => (
                  <div
                    key={ref.id}
                    className="rounded border border-border bg-background/60 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{ref.title}</span>
                      <Badge variant="accent" className="text-[10px] uppercase">
                        {ref.kind}
                      </Badge>
                    </div>
                    <div className="text-[11px] font-medium text-accent">{ref.source}</div>
                    <p className="text-muted-foreground">{ref.note}</p>
                    {ref.url && (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[11px] text-accent hover:underline"
                      >
                        {ref.url}
                      </a>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Previous / Next Curriculum Navigation */}
      <nav
        aria-label={tBi(
          locale,
          "Điều hướng bài học trước và tiếp theo",
          "Lesson progression navigation",
        )}
        className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2"
      >
        <div>
          {prevLesson && (
            <Link
              href={`/learn/${prevLesson.trackSlug}/${prevLesson.slug}`}
              className="group flex h-full flex-col justify-between rounded-md border border-border bg-surface p-3 hover:border-border-strong hover:bg-surface-elevated"
            >
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <ArrowLeft className="h-3 w-3" />
                {tBi(
                  locale,
                  `Bài trước (#${prevLesson.number})`,
                  `Previous Lesson (#${prevLesson.number})`,
                )}
              </span>
              <span className="mt-1 text-xs font-medium text-foreground group-hover:text-accent">
                {prevLesson.title}
              </span>
            </Link>
          )}
        </div>
        <div>
          {nextLesson && (
            <Link
              href={`/learn/${nextLesson.trackSlug}/${nextLesson.slug}`}
              className="group flex h-full flex-col items-end justify-between rounded-md border border-border bg-surface p-3 text-right hover:border-border-strong hover:bg-surface-elevated"
            >
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                {tBi(
                  locale,
                  `Bài tiếp theo (#${nextLesson.number})`,
                  `Next Lesson (#${nextLesson.number})`,
                )}
                <ArrowRight className="h-3 w-3" />
              </span>
              <span className="mt-1 text-xs font-medium text-foreground group-hover:text-accent">
                {nextLesson.title}
              </span>
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}
