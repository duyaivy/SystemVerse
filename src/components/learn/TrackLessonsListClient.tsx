"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import type { LocalizedLessonCardSummary } from "@/content/learning/summary";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import {
  isLessonCompleted,
  useLearningProgressStore,
} from "@/stores/learningProgressStore";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";

export interface TrackLessonsListClientProps {
  readonly trackTitleVi: string;
  readonly trackTitleEn: string;
  readonly lessons: ReadonlyArray<LocalizedLessonCardSummary>;
}

export function TrackLessonsListClient({
  trackTitleVi,
  trackTitleEn,
  lessons,
}: TrackLessonsListClientProps): React.JSX.Element {
  const locale = useLocale();
  const trackTitle = locale === "vi" ? trackTitleVi : trackTitleEn;

  const hydrated = useLearningProgressStore((s) => s.hydrated);
  const progressMap = useLearningProgressStore((s) => s.lessons);
  const hydrate = useLearningProgressStore((s) => s.hydrate);

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  const completedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return lessons.filter((l) => isLessonCompleted(progressMap[l.id])).length;
  }, [hydrated, lessons, progressMap]);

  const pct =
    lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="max-w-md space-y-1">
        <div className="flex justify-between font-mono-tabular text-[11px] text-muted-foreground">
          <span>{tBi(locale, "Tiến độ Track cục bộ", "Local Track Progress")}</span>
          <span>
            {completedCount} / {lessons.length} ({pct}%)
          </span>
        </div>
        <Progress
          value={pct}
          label={tBi(locale, `Tiến độ hoàn thành ${trackTitle}`, `${trackTitle} completion`)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {lessons.map((lesson) => {
          const entry = hydrated ? progressMap[lesson.id] : undefined;
          const done = isLessonCompleted(entry);
          const title = locale === "vi" ? lesson.titleVi : lesson.titleEn;
          const summary = locale === "vi" ? lesson.summaryVi : lesson.summaryEn;

          return (
            <Link
              key={lesson.id}
              href={`/learn/${lesson.trackSlug}/${lesson.slug}`}
              className="group flex flex-col justify-between rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-hover"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="accent">
                      #{String(lesson.number).padStart(2, "0")}
                    </Badge>
                    <DifficultyBadge difficulty={lesson.difficulty} />
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] text-muted-foreground">
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                    <Clock className="h-3 w-3" />
                    <span>
                      {lesson.estimatedMinutes}
                      {tBi(locale, " phút", "m")}
                    </span>
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-foreground group-hover:text-accent">
                  {title}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                  {summary}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-[11px]">
                <span className="font-mono-tabular text-muted-foreground">
                  {lesson.visualizationKind === "des_topology"
                    ? tBi(locale, "Mô phỏng DES 3D", "DES 3D Topology")
                    : tBi(locale, "Trình trực quan từng bước", "Step Visualizer")}{" "}
                  · {lesson.experimentCount} {tBi(locale, "thí nghiệm", "experiments")} ·{" "}
                  {lesson.quizCount} {tBi(locale, "câu hỏi", "Q")}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-accent">
                  {done
                    ? tBi(locale, "Ôn lại bài", "Review Lesson")
                    : tBi(locale, "Bắt đầu học", "Start Lesson")}
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
