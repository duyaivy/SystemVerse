"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, CheckCircle2, Clock, SearchX } from "lucide-react";
import type {
  CurriculumTrack,
  LessonDifficulty,
} from "@/content/schemas/lesson";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import type { LocalizedLessonCardSummary } from "@/content/learning/summary";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import {
  isCaseStudyCompleted,
  useCaseStudyProgressStore,
} from "@/stores/caseStudyProgressStore";
import {
  isLessonCompleted,
  useLearningProgressStore,
} from "@/stores/learningProgressStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SearchInterface } from "@/components/layout/SearchInterface";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { EmptyState } from "@/components/shared/EmptyState";

export interface CurriculumCatalogClientProps {
  readonly tracksVi: ReadonlyArray<CurriculumTrack>;
  readonly tracksEn: ReadonlyArray<CurriculumTrack>;
  readonly lessons: ReadonlyArray<LocalizedLessonCardSummary>;
}

export function CurriculumCatalogClient({
  tracksVi,
  tracksEn,
  lessons,
}: CurriculumCatalogClientProps): React.JSX.Element {
  const locale = useLocale();
  const tracks = locale === "vi" ? tracksVi : tracksEn;

  const [query, setQuery] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<LessonDifficulty | "all">("all");
  const [trackFilter, setTrackFilter] = React.useState<string>("all");
  const [vizFilter, setVizFilter] = React.useState<"all" | "des_topology" | "step_visualizer">("all");

  const hydrated = useLearningProgressStore((s) => s.hydrated);
  const progressMap = useLearningProgressStore((s) => s.lessons);
  const hydrate = useLearningProgressStore((s) => s.hydrate);

  const csHydrated = useCaseStudyProgressStore((s) => s.hydrated);
  const csProgressMap = useCaseStudyProgressStore((s) => s.studies);
  const csHydrate = useCaseStudyProgressStore((s) => s.hydrate);

  React.useEffect(() => {
    hydrate();
    csHydrate();
  }, [hydrate, csHydrate]);

  const completedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return lessons.filter((l) => isLessonCompleted(progressMap[l.id])).length;
  }, [hydrated, lessons, progressMap]);

  const caseStudyCompletedCount = React.useMemo(() => {
    if (!csHydrated) return 0;
    return CASE_STUDY_NAV_INDEX.filter((c) =>
      isCaseStudyCompleted(csProgressMap[c.id]),
    ).length;
  }, [csHydrated, csProgressMap]);

  const filteredLessons = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((lesson) => {
      if (trackFilter !== "all" && lesson.trackSlug !== trackFilter) return false;
      if (difficulty !== "all" && lesson.difficulty !== difficulty) return false;
      if (vizFilter !== "all" && lesson.visualizationKind !== vizFilter) return false;
      if (q.length === 0) return true;
      return (
        lesson.titleVi.toLowerCase().includes(q) ||
        lesson.subtitleVi.toLowerCase().includes(q) ||
        lesson.summaryVi.toLowerCase().includes(q) ||
        lesson.titleEn.toLowerCase().includes(q) ||
        lesson.subtitleEn.toLowerCase().includes(q) ||
        lesson.summaryEn.toLowerCase().includes(q) ||
        lesson.tags.some((t) => t.toLowerCase().includes(q)) ||
        String(lesson.number) === q
      );
    });
  }, [lessons, query, trackFilter, difficulty, vizFilter]);

  return (
    <div className="space-y-6">
      {/* Guest Mastery Summary */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">
              {tBi(
                locale,
                `${lessons.length} Phòng Lab Kỹ thuật Hệ thống · Tiến độ Khách cục bộ`,
                `${lessons.length} Systems Engineering Labs · Local Guest Progress`,
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {tBi(
                locale,
                "Hoàn thành thử thách tương tác của mỗi bài học và đạt tối thiểu 60% điểm trắc nghiệm để được ghi nhận hoàn thành.",
                "Complete each lesson’s interactive challenge and score at least 60% on its quiz to earn completion credit.",
              )}
            </p>
          </div>
          <div className="w-full sm:w-56 space-y-1">
            <div className="flex justify-between font-mono-tabular text-[11px]">
              <span className="text-muted-foreground">
                {tBi(locale, "Đã thành thạo", "Mastered")}
              </span>
              <span className="font-semibold text-foreground">
                {completedCount} / {lessons.length}
              </span>
            </div>
            <Progress
              value={lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0}
              label={tBi(
                locale,
                "Tiến độ hoàn thành chương trình nền tảng",
                "Fundamental curriculum mastery",
              )}
            />
          </div>
        </div>
      </Card>

      {/* Case Studies Capstone Track Highlight */}
      <Card className="border-accent/30 bg-accent-muted/10 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Briefcase className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(
                  locale,
                  "Lộ trình Tổng hợp: 12 Case Studies Thiết kế Hệ thống Thực tế",
                  "Capstone Track: 12 Real-World System Design Case Studies",
                )}
              </span>
              <Badge variant="accent" className="font-mono-tabular text-[10px]">
                {caseStudyCompletedCount} / {CASE_STUDY_NAV_INDEX.length}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {tBi(
                locale,
                "Áp dụng kiến thức 96 bài lab vào URL Shortener, Rate Limiter, Chat, Flash Sale, Ride-hailing, Video Streaming và Payment Processing.",
                "Apply the 96 fundamental labs to URL Shortener, Rate Limiter, Real-time Chat, Flash Sale, Ride-hailing, Video Streaming, and Payment Processing.",
              )}
            </p>
          </div>
          <Link
            href="/case-studies"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            <span>
              {tBi(locale, "Mở 12 Case Studies", "Explore 12 Case Studies")}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Card>

      {/* Track Overview Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tracks.map((track) => {
          const trackLessons = lessons.filter((l) => l.trackSlug === track.slug);
          const trackDone = hydrated
            ? trackLessons.filter((l) => isLessonCompleted(progressMap[l.id])).length
            : 0;
          const pct =
            trackLessons.length > 0
              ? Math.round((trackDone / trackLessons.length) * 100)
              : 0;

          return (
            <div
              key={track.id}
              className="flex flex-col justify-between rounded-md border border-border bg-surface p-3.5 space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="accent">Track {track.code}</Badge>
                  <DifficultyBadge difficulty={track.difficulty} />
                </div>
                <Link
                  href={`/learn/${track.slug}`}
                  className="block text-sm font-semibold text-foreground hover:text-accent"
                >
                  {track.title}
                </Link>
                <p className="text-[11px] leading-relaxed text-muted-foreground line-clamp-3">
                  {track.description}
                </p>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="flex justify-between font-mono-tabular text-[10px] text-muted-foreground">
                  <span>
                    {trackLessons.length}{" "}
                    {tBi(locale, "bài lab đã xuất bản", "Published Labs")}
                  </span>
                  <span>
                    {trackDone}/{trackLessons.length} ({pct}%)
                  </span>
                </div>
                <Progress
                  value={pct}
                  label={tBi(locale, `Tiến độ ${track.title}`, `${track.title} progress`)}
                />
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setTrackFilter((prev) => (prev === track.slug ? "all" : track.slug))
                    }
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    {trackFilter === track.slug
                      ? tBi(locale, "Hiện tất cả Track", "Show All Tracks")
                      : tBi(locale, "Lọc theo Track", "Filter Here")}
                  </button>
                  <Link
                    href={`/learn/${track.slug}`}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    {tBi(locale, "Xem Track", "Track View")}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Mode Filter */}
      <div className="space-y-3">
        <SearchInterface
          query={query}
          onQueryChange={setQuery}
          difficultyFilter={difficulty}
          onDifficultyChange={setDifficulty}
          placeholder={tBi(
            locale,
            `Tìm trong ${lessons.length} bài lab tương tác theo chủ đề, giao thức, số (1-${lessons.length}) hoặc tag...`,
            `Search ${lessons.length} interactive labs by topic, protocol, number (1-${lessons.length}), or tag...`,
          )}
          resultCount={filteredLessons.length}
        />

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-muted-foreground mr-1">Track:</span>
          <Button
            type="button"
            size="sm"
            variant={trackFilter === "all" ? "secondary" : "outline"}
            onClick={() => setTrackFilter("all")}
            className="h-6 px-2 text-[11px]"
          >
            {tBi(locale, "Tất cả", "All")} ({tracks.length})
          </Button>
          {tracks.map((t) => (
            <Button
              key={t.slug}
              type="button"
              size="sm"
              variant={trackFilter === t.slug ? "secondary" : "outline"}
              onClick={() => setTrackFilter(t.slug)}
              className="h-6 px-2 text-[11px]"
            >
              {t.code}: {t.title}
            </Button>
          ))}

          <span className="ml-2 text-muted-foreground mr-1">
            {tBi(locale, "Chế độ:", "Engine:")}
          </span>
          {(
            [
              { id: "all", label: tBi(locale, "Tất cả", "All Modes") },
              { id: "des_topology", label: tBi(locale, "Mô phỏng DES 3D", "3D DES") },
              { id: "step_visualizer", label: tBi(locale, "Khám phá từng bước", "Step Explorer") },
            ] as const
          ).map((m) => (
            <Button
              key={m.id}
              type="button"
              size="sm"
              variant={vizFilter === m.id ? "default" : "outline"}
              onClick={() => setVizFilter(m.id)}
              className="h-6 px-2 text-[11px]"
            >
              {m.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Lesson Grid */}
      {filteredLessons.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
          title={tBi(locale, "Không tìm thấy bài học phù hợp", "No matching lessons found")}
          description={tBi(
            locale,
            "Thử xóa từ khóa tìm kiếm hoặc đặt lại bộ lọc Track và độ khó.",
            "Try clearing your search query or resetting track/difficulty filters.",
          )}
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setDifficulty("all");
                setTrackFilter("all");
                setVizFilter("all");
              }}
            >
              {tBi(locale, "Đặt lại tất cả bộ lọc", "Reset All Filters")}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredLessons.map((lesson) => {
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
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tabular rounded border border-accent/30 bg-accent-muted px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                        #{String(lesson.number).padStart(2, "0")}
                      </span>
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

                  <h3 className="text-sm font-semibold text-foreground group-hover:text-accent line-clamp-1">
                    {title}
                  </h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {summary}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[10px]">
                  <span className="font-mono-tabular text-muted-foreground">
                    {lesson.visualizationKind === "des_topology"
                      ? tBi(locale, "Mô phỏng DES 3D", "DES Simulation")
                      : tBi(locale, "Khám phá từng bước", "Step Visualizer")}{" "}
                    · {lesson.quizCount}
                    {tBi(locale, " câu hỏi", "Q")}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-accent">
                    {done
                      ? tBi(locale, "Ôn lại bài", "Review Lesson")
                      : tBi(locale, "Mở bài học", "Open Lesson")}
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
