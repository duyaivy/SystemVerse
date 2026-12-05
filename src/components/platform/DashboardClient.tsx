"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FlaskConical,
  MessageSquareCode,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { MetricsCard } from "@/components/shared/MetricsCard";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getLabs } from "@/content/fixtures/curriculumVi";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { getFundamentalTracks } from "@/content/learning/tracks";
import { tBi } from "@/lib/i18n";
import {
  isCaseStudyCompleted,
  useCaseStudyProgressStore,
} from "@/stores/caseStudyProgressStore";
import {
  isLessonCompleted,
  useLearningProgressStore,
} from "@/stores/learningProgressStore";
import { useLocale } from "@/stores/localeStore";

export interface DashboardClientProps {
  readonly lessonIds: readonly string[];
  readonly fundamentalTrackCount: number;
}

export function DashboardClient({
  lessonIds,
  fundamentalTrackCount,
}: DashboardClientProps): React.JSX.Element {
  const locale = useLocale();
  const tracks = React.useMemo(() => getFundamentalTracks(locale), [locale]);
  const labs = getLabs(locale);
  const trackMap = React.useMemo(
    () =>
      new Map<string, (typeof tracks)[number]>(
        tracks.map((track) => [track.slug, track]),
      ),
    [tracks],
  );
  const featuredLessons = React.useMemo(
    () =>
      [1, 14, 24, 54]
        .map((num) => FUNDAMENTAL_LESSON_NAV_INDEX.find((l) => l.number === num))
        .filter(
          (item): item is (typeof FUNDAMENTAL_LESSON_NAV_INDEX)[number] =>
            Boolean(item),
        ),
    [],
  );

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
    return lessonIds.filter((id) => isLessonCompleted(progressMap[id])).length;
  }, [hydrated, lessonIds, progressMap]);

  const caseStudyCompletedCount = React.useMemo(() => {
    if (!csHydrated) return 0;
    return CASE_STUDY_NAV_INDEX.filter((c) =>
      isCaseStudyCompleted(csProgressMap[c.id]),
    ).length;
  }, [csHydrated, csProgressMap]);

  const visitedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return lessonIds.filter((id) => progressMap[id]?.visited).length;
  }, [hydrated, lessonIds, progressMap]);

  const totalLessons = lessonIds.length;
  const completionPct =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            {tBi(locale, "Tổng quan Kỹ thuật", "Engineering Dashboard")}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {tBi(
              locale,
              "Theo dõi tiến độ học tập, mở lại các bài lab topology tương tác và diễn tập tiêm lỗi.",
              "Track curriculum progress, resume interactive topology labs, and launch fault drills.",
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/playground"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
          >
            <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Playground
          </Link>
          <Link
            href="/labs/load-balancer-tail-latency"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Mở lại Lab Tương tác", "Resume Lab Preview")}
          </Link>
        </div>
      </div>

      <Card className="border-accent/25 bg-accent-muted/15">
        <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="accent">
                {tBi(locale, "Khách + Đồng bộ Cloud", "Guest + Cloud Sync")}
              </Badge>
              <span className="text-xs font-semibold text-foreground">
                {tBi(
                  locale,
                  "Lưu tiến độ cục bộ tức thì · Đồng bộ PostgreSQL khi đăng nhập",
                  "Instant localStorage tracking · PostgreSQL sync when signed in",
                )}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {tBi(
                locale,
                "Bạn có thể học ngay cả 96 bài lab, 12 case studies, 12 kịch bản Chaos và 20 đề phỏng vấn ở chế độ khách. Đăng nhập Auth.js để đồng bộ tiến độ, điểm quiz và kiến trúc đã lưu.",
                "Explore all 96 labs, 12 case studies, 12 Chaos scenarios, and 20 Interview exercises right away in guest mode. Sign in via Auth.js to sync progress, quiz scores, and saved architectures.",
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/signin"
              className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
            >
              {tBi(locale, "Đăng nhập đồng bộ", "Sign in to sync")}
            </Link>
            <Link
              href="/settings"
              className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {tBi(locale, "Cài đặt", "Settings")}
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricsCard
          label={tBi(locale, "Lộ trình Học tập", "Curriculum Tracks")}
          value={tracks.length}
          delta={tBi(locale, `${totalLessons} lab tương tác`, `${totalLessons} interactive labs`)}
          tone="accent"
          sublabel={tBi(
            locale,
            `${fundamentalTrackCount} track chuyên đề · 96 bài học đầy đủ`,
            `${fundamentalTrackCount} fundamental tracks · 96 published labs`,
          )}
        />
        <MetricsCard
          label={tBi(locale, "Tiến độ Lab Cục bộ", "Local Lab Mastery")}
          value={`${completedCount}/${totalLessons}`}
          delta={`${completionPct}%`}
          tone="success"
          sublabel={tBi(
            locale,
            `${visitedCount} bài đã mở · lưu trên trình duyệt`,
            `${visitedCount} visited · stored locally`,
          )}
        />
        <MetricsCard
          label={tBi(locale, "12 Case Studies Thực tế", "Real-World Case Studies")}
          value={`${caseStudyCompletedCount}/${CASE_STUDY_NAV_INDEX.length}`}
          delta="12 Systems"
          tone="accent"
          sublabel={tBi(
            locale,
            "Kiến trúc tham chiếu & so sánh song song",
            "Reference architectures & compare mode",
          )}
        />
        <MetricsCard
          label={tBi(locale, "Đồng bộ & Lưu trữ", "Persistence & Sync")}
          value={tBi(locale, "Khách + DB", "Hybrid Sync")}
          delta="Auth.js + PG"
          tone="success"
          sublabel={tBi(
            locale,
            "localStorage cục bộ & đồng bộ tài khoản tùy chọn",
            "Browser localStorage & optional PostgreSQL sync",
          )}
        />
      </div>

      {/* Honest Local Mastery Bar */}
      <Card>
        <CardContent className="space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {tBi(
                locale,
                "Tổng hợp hoàn thành 96 Bài Lab Chuyên sâu (localStorage)",
                "96 Fundamental Labs Completion Summary (localStorage)",
              )}
            </span>
            <span className="font-mono-tabular text-muted-foreground">
              {completedCount} / {totalLessons} ({completionPct}%) ·{" "}
              {tBi(locale, `${visitedCount} đã truy cập`, `${visitedCount} visited`)}
            </span>
          </div>
          <Progress
            value={completionPct}
            label={tBi(locale, "Tiến độ hoàn thành 96 bài lab", "96 labs completion")}
          />
        </CardContent>
      </Card>

      {/* Track Progress + Flagship Labs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>
              {tBi(
                locale,
                "Tiến độ 12 Track Học tập",
                "12 Curriculum Tracks Progress",
              )}
            </CardTitle>
            <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
              {tBi(locale, "Tất cả Track", "All Tracks")}
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {tracks.map((track) => {
              const trackLessons = FUNDAMENTAL_LESSON_NAV_INDEX.filter(
                (l) => l.trackSlug === track.slug,
              );
              const trackCompleted = hydrated
                ? trackLessons.filter((l) => isLessonCompleted(progressMap[l.id])).length
                : 0;
              const trackPct =
                trackLessons.length > 0
                  ? Math.round((trackCompleted / trackLessons.length) * 100)
                  : 0;

              return (
                <Link
                  key={track.id}
                  href={`/learn/${track.slug}`}
                  className="block rounded border border-border bg-background p-3 transition-colors hover:border-border-strong hover:bg-surface-elevated"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono-tabular shrink-0 text-[11px] font-semibold text-accent">
                        {track.code}
                      </span>
                      <span className="truncate text-xs font-medium text-foreground">
                        {track.title}
                      </span>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-[11px] text-muted-foreground">
                      {trackCompleted}/{trackLessons.length} ({trackPct}%)
                    </span>
                  </div>
                  <Progress
                    value={trackPct}
                    label={tBi(locale, `Tiến độ ${track.title}`, `${track.title} progress`)}
                  />
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>
              {tBi(locale, "Phòng Lab Flagship", "Flagship Lab Previews")}
            </CardTitle>
            <Link href="/labs" className="text-xs font-medium text-accent hover:underline">
              {tBi(locale, "Tất cả Phòng Lab", "All Labs")}
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {labs.map((lab) => (
              <Link
                key={lab.slug}
                href={`/labs/${lab.slug}`}
                className="group flex items-start justify-between gap-3 rounded border border-border bg-background p-3 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-mono-tabular text-[10px] font-semibold text-accent">
                      {lab.trackCode}
                    </span>
                    <DifficultyBadge difficulty={lab.difficulty} />
                  </div>
                  <div className="truncate text-xs font-medium text-foreground group-hover:text-accent">
                    {lab.title}
                  </div>
                  <div className="font-mono-tabular mt-1 text-[10px] text-muted-foreground">
                    {tBi(
                      locale,
                      `${lab.nodes.length} node · Seed ${lab.defaultSeed}`,
                      `${lab.nodes.length} nodes · Seed ${lab.defaultSeed}`,
                    )}
                  </div>
                </div>
                <ArrowRight
                  className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </Link>
            ))}

            <Link
              href="/chaos"
              className="flex items-center justify-between rounded border border-warning/30 bg-warning-muted/20 p-3 text-xs text-foreground transition-colors hover:bg-warning-muted/30"
            >
              <span className="flex items-center gap-2 font-medium">
                <ShieldAlert className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                {tBi(
                  locale,
                  "Phòng Lab Chaos Engineering (12 kịch bản)",
                  "Chaos Engineering Lab (12 Scenarios)",
                )}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            </Link>

            <Link
              href="/interview"
              className="flex items-center justify-between rounded border border-accent/30 bg-accent/10 p-3 text-xs text-foreground transition-colors hover:bg-accent/15"
            >
              <span className="flex items-center gap-2 font-medium">
                <MessageSquareCode className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {tBi(
                  locale,
                  "Luyện Phỏng vấn System Design (20 đề bài)",
                  "System Design Interview Mode (20 Exercises)",
                )}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recommended Lessons */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight">
            {tBi(locale, "Bài học Nổi bật", "Featured Lessons")}
          </h2>
          <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
            {tBi(locale, "Xem danh mục đầy đủ", "Explore catalog")}
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {featuredLessons.map((entry) => {
            const track = trackMap.get(entry.trackSlug);
            const completed = hydrated && isLessonCompleted(progressMap[entry.id]);
            const title = locale === "vi" ? entry.titleVi : entry.title;
            return (
              <Link
                key={entry.id}
                href={`/learn/${entry.trackSlug}/${entry.slug}`}
                className="group block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Card className="flex h-full flex-col justify-between gap-3 p-4 transition-colors hover:border-border-strong hover:bg-surface-hover">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <Badge variant="accent" className="font-mono-tabular">
                          #{entry.number}
                        </Badge>
                        {track && (
                          <span className="truncate font-medium text-muted-foreground">
                            {track.code} · {track.title}
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs font-semibold text-foreground group-hover:text-accent">
                        {title}
                      </h3>
                    </div>
                    {completed && (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-success"
                        aria-label={tBi(locale, "Đã hoàn thành", "Completed")}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-mono-tabular inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {tBi(
                        locale,
                        `${entry.estimatedMinutes} phút`,
                        `${entry.estimatedMinutes} min`,
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-accent">
                      {tBi(locale, "Mở bài học", "Open lesson")}
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
