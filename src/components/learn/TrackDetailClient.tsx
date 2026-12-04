"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TrackLessonsListClient } from "@/components/learn/TrackLessonsListClient";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { LessonCard } from "@/components/shared/LessonCard";
import { TrackNavigation } from "@/components/shared/TrackNavigation";
import { Progress } from "@/components/ui/progress";
import type { LessonFixture, TrackFixture } from "@/content/fixtures/curriculum";
import type { LocalizedLessonCardSummary } from "@/content/learning/summary";
import type { CurriculumTrack } from "@/content/schemas/lesson";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export type TrackDetailClientProps =
  | {
      readonly kind: "fundamental";
      readonly trackVi: CurriculumTrack;
      readonly trackEn: CurriculumTrack;
      readonly allTracksVi: ReadonlyArray<CurriculumTrack>;
      readonly allTracksEn: ReadonlyArray<CurriculumTrack>;
      readonly lessons: ReadonlyArray<LocalizedLessonCardSummary>;
    }
  | {
      readonly kind: "fixture";
      readonly trackVi: TrackFixture;
      readonly trackEn: TrackFixture;
      readonly allTracksVi: readonly TrackFixture[];
      readonly allTracksEn: readonly TrackFixture[];
      readonly lessonsVi: readonly LessonFixture[];
      readonly lessonsEn: readonly LessonFixture[];
    };

export function TrackDetailClient(props: TrackDetailClientProps): React.JSX.Element {
  const locale = useLocale();

  if (props.kind === "fundamental") {
    const fTrack = locale === "vi" ? props.trackVi : props.trackEn;
    const allTracks = locale === "vi" ? props.allTracksVi : props.allTracksEn;

    return (
      <div className="space-y-6">
        <div>
          <Link
            href="/learn"
            className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Quay lại Chương trình học", "Back to Curriculum")}
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular rounded border border-accent/30 bg-accent-muted px-2 py-0.5 text-xs font-semibold text-accent">
              Track {fTrack.code}
            </span>
            <DifficultyBadge difficulty={fTrack.difficulty} />
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {fTrack.targetLessons > 0
                ? tBi(
                    locale,
                    `${props.lessons.length} / ${fTrack.targetLessons} bài lab đã xuất bản`,
                    `${props.lessons.length} / ${fTrack.targetLessons} fundamental labs published`,
                  )
                : `${props.lessons.length}`}
            </span>
          </div>

          <h1 className="mt-2 text-xl font-semibold tracking-tight">{fTrack.title}</h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            {fTrack.description}
          </p>
        </div>

        {/* Track Switcher */}
        <div className="flex flex-wrap gap-2">
          {allTracks.map((t) => (
            <Link
              key={t.id}
              href={`/learn/${t.slug}`}
              className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                t.slug === fTrack.slug
                  ? "border-accent bg-accent-muted text-accent"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.code}: {t.title}
            </Link>
          ))}
        </div>

        <section className="space-y-3">
          {props.lessons.length === 0 ? (
            <EmptyState
              title={tBi(
                locale,
                "Chưa có bài học nào được xuất bản trong track này",
                "No published lessons in this track yet",
              )}
              description={tBi(
                locale,
                "Các bài học đang được thẩm định và sẽ xuất bản trong các đợt cập nhật tiếp theo.",
                "Lessons are being validated and published in upcoming track batches.",
              )}
            />
          ) : (
            <TrackLessonsListClient
              trackTitleVi={props.trackVi.title}
              trackTitleEn={props.trackEn.title}
              lessons={props.lessons}
            />
          )}
        </section>
      </div>
    );
  }

  const track = locale === "vi" ? props.trackVi : props.trackEn;
  const allTracks = locale === "vi" ? props.allTracksVi : props.allTracksEn;
  const trackLessons = locale === "vi" ? props.lessonsVi : props.lessonsEn;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/learn"
          className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {tBi(locale, "Quay lại Chương trình học", "Back to Curriculum")}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular rounded border border-accent/30 bg-accent-muted px-2 py-0.5 text-xs font-semibold text-accent">
            {track.code}
          </span>
          <DifficultyBadge difficulty={track.difficulty} />
          <span className="font-mono-tabular text-xs text-muted-foreground">
            {tBi(
              locale,
              `${track.targetLabCount} lab mục tiêu · ${trackLessons.length} bài xem trước`,
              `${track.targetLabCount} target labs · ${trackLessons.length} preview lessons`,
            )}
          </span>
        </div>

        <h1 className="mt-2 text-xl font-semibold tracking-tight">{track.title}</h1>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
          {track.description}
        </p>

        <div className="mt-4 max-w-md space-y-1">
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>{tBi(locale, "Tiến độ Track (Mẫu)", "Fixture Track Progress")}</span>
            <span className="font-mono-tabular">{track.progressPct}%</span>
          </div>
          <Progress
            value={track.progressPct}
            label={tBi(locale, `Hoàn thành ${track.title}`, `${track.title} completion`)}
          />
        </div>
      </div>

      <FeatureStatusBanner
        status="fixture"
        title={tBi(locale, "Xem trước Lộ trình Nền tảng", "Platform Roadmap Track Preview")}
        description={tBi(
          locale,
          "Khám phá 12 Track Chuyên đề trên /learn để trải nghiệm đầy đủ mô phỏng tương tác, thí nghiệm, thử thách và quiz.",
          "Explore the 12 Fundamental Tracks on /learn for full interactive simulations, experiments, challenges, and quizzes.",
        )}
      />

      <div className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {tBi(
            locale,
            `Tất cả Lộ trình Học (${allTracks.length})`,
            `All Learning Tracks (${allTracks.length})`,
          )}
        </h2>
        <TrackNavigation
          activeTrackSlug={track.slug}
          orientation="horizontal"
          tracks={allTracks}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {tBi(
              locale,
              `Bài học trong ${track.code} (${trackLessons.length})`,
              `Lessons in ${track.code} (${trackLessons.length})`,
            )}
          </h2>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(
              locale,
              `Quy mô mục tiêu: ${track.targetLabCount} labs`,
              `Target scale: ${track.targetLabCount} labs`,
            )}
          </span>
        </div>

        {trackLessons.length === 0 ? (
          <EmptyState
            title={tBi(locale, "Chưa có bài học xem trước", "No preview lessons authored yet")}
            description={tBi(
              locale,
              "Các bài học cho track này sẽ được bổ sung thông qua schema chương trình hướng dữ liệu.",
              "Lessons for this track will be added via the data-driven curriculum schema in upcoming content phases.",
            )}
            action={
              <Link
                href="/learn"
                className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
              >
                {tBi(locale, "Xem tất cả Track", "Browse All Tracks")}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {trackLessons.map((lesson) => (
              <LessonCard key={lesson.slug} lesson={lesson} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
