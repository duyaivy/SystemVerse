"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FlaskConical,
} from "lucide-react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LessonFixture, TrackFixture } from "@/content/fixtures/curriculum";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface FixtureLessonDetailClientProps {
  readonly trackVi: TrackFixture;
  readonly trackEn: TrackFixture;
  readonly lessonVi: LessonFixture;
  readonly lessonEn: LessonFixture;
  readonly prevLessonVi?: LessonFixture;
  readonly prevLessonEn?: LessonFixture;
  readonly nextLessonVi?: LessonFixture;
  readonly nextLessonEn?: LessonFixture;
}

export function FixtureLessonDetailClient({
  trackVi,
  trackEn,
  lessonVi,
  lessonEn,
  prevLessonVi,
  prevLessonEn,
  nextLessonVi,
  nextLessonEn,
}: FixtureLessonDetailClientProps): React.JSX.Element {
  const locale = useLocale();
  const track = locale === "vi" ? trackVi : trackEn;
  const lesson = locale === "vi" ? lessonVi : lessonEn;
  const prevLesson = locale === "vi" ? prevLessonVi : prevLessonEn;
  const nextLesson = locale === "vi" ? nextLessonVi : nextLessonEn;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href={`/learn/${track.slug}`}
          className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {tBi(
            locale,
            `Quay lại ${track.code}: ${track.title}`,
            `Back to ${track.code}: ${track.title}`,
          )}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/learn/${track.slug}`}
            className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[11px] font-medium text-accent transition-colors hover:border-accent/40"
          >
            {track.code} · {tBi(locale, `Bài ${lesson.order}`, `Lesson ${lesson.order}`)}
          </Link>
          <DifficultyBadge difficulty={lesson.difficulty} />
          <span className="font-mono-tabular inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, `${lesson.estimatedMinutes} phút`, `${lesson.estimatedMinutes} min`)}
          </span>
        </div>

        <h1 className="mt-2 text-xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{lesson.summary}</p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title={tBi(locale, "Bài học Hướng dẫn Xem trước", "Guided Lesson Preview")}
        description={tBi(
          locale,
          "Bài xem trước này liên kết tới phòng lab topology đi kèm. Khám phá 12 Track Chuyên đề trên /learn để trải nghiệm đầy đủ mô phỏng, thử thách và quiz.",
          "This preview links to a companion topology lab. Explore the 12 Fundamental Tracks on /learn for full interactive simulations, experiments, challenges, and quizzes.",
        )}
      />

      <Card className="border-accent/30 bg-surface">
        <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-semibold text-foreground">
              {tBi(
                locale,
                "Phòng Lab Topology Tương tác Đi kèm",
                "Companion Interactive Topology Lab",
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {tBi(
                locale,
                "Kiểm tra chỉ số từng node, bật/tắt trạng thái lỗi và thử nghiệm bố cục workspace.",
                "Inspect node metrics, toggle fault states, and test the resizable workspace layout.",
              )}
            </p>
          </div>
          <Link
            href={`/labs/${lesson.labSlug}`}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Mở Lab Workspace", "Launch Lab Workspace")}
          </Link>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {lesson.conceptSections.map((section) => (
          <Card key={section.heading}>
            <CardHeader>
              <CardTitle>{section.heading}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs leading-relaxed text-muted-foreground">{section.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {tBi(locale, "Điểm Cốt lõi về Kỹ thuật", "Key Engineering Takeaways")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {lesson.keyTakeaways.map((point) => (
              <li key={point} className="flex items-start gap-2 text-xs text-foreground">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className="border-warning/30 bg-warning-muted/10">
        <CardHeader className="flex-row items-center gap-2 border-warning/20">
          <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
          <CardTitle>
            {tBi(locale, "Giả định & Giới hạn Mô hình", "Model Assumptions & Limitations")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-xs text-muted-foreground">
            {lesson.modelLimitations.map((item, idx) => (
              <li key={item} className="flex items-start gap-2 leading-relaxed">
                <span className="font-mono-tabular text-[11px] font-semibold text-warning">
                  [{idx + 1}]
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {(prevLesson || nextLesson) && (
        <nav
          aria-label={tBi(
            locale,
            "Điều hướng bài học trong track",
            "Lesson navigation within track",
          )}
          className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2"
        >
          <div>
            {prevLesson ? (
              <Link
                href={`/learn/${track.slug}/${prevLesson.slug}`}
                className="group flex h-full flex-col justify-between rounded-md border border-border bg-surface p-3 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                  {tBi(locale, "Bài trước", "Previous Lesson")}
                </span>
                <span className="mt-1 text-xs font-medium text-foreground group-hover:text-accent">
                  {prevLesson.title}
                </span>
              </Link>
            ) : null}
          </div>
          <div>
            {nextLesson ? (
              <Link
                href={`/learn/${track.slug}/${nextLesson.slug}`}
                className="group flex h-full flex-col items-end justify-between rounded-md border border-border bg-surface p-3 text-right transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  {tBi(locale, "Bài tiếp theo", "Next Lesson")}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
                <span className="mt-1 text-xs font-medium text-foreground group-hover:text-accent">
                  {nextLesson.title}
                </span>
              </Link>
            ) : null}
          </div>
        </nav>
      )}
    </div>
  );
}
