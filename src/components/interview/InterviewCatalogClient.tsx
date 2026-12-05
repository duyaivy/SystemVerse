"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  MessageSquareCode,
  Search,
  Timer,
} from "lucide-react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "@/content/interview/navIndex";
import type { InterviewCategory } from "@/content/schemas/interview";
import { tBi } from "@/lib/i18n";
import { useInterviewSessionStore } from "@/stores/interviewSessionStore";
import { useLocale } from "@/stores/localeStore";

const CATEGORY_LABELS: Readonly<
  Record<InterviewCategory | "all", { readonly vi: string; readonly en: string }>
> = {
  all: { vi: "Tất cả Lĩnh vực", en: "All Domains" },
  "web-scale": { vi: "Quy mô Web & Edge", en: "Web Scale & Edge" },
  "messaging-realtime": { vi: "Nhắn tin & Thời gian thực", en: "Messaging & Real-Time" },
  "commerce-fintech": { vi: "Thương mại & Thanh toán", en: "Commerce & Fintech" },
  "geo-logistics": { vi: "Địa lý & Điều phối", en: "Geo & Logistics" },
  "media-storage": { vi: "Media & Lưu trữ", en: "Media & Storage" },
  "fundamentals-infra": { vi: "Hạ tầng & Nền tảng", en: "Core Infrastructure" },
};

export function InterviewCatalogClient(): React.JSX.Element {
  const locale = useLocale();
  const hydrated = useInterviewSessionStore((s) => s.hydrated);
  const sessions = useInterviewSessionStore((s) => s.sessions);
  const preferredTimerMode = useInterviewSessionStore((s) => s.preferredTimerMode);
  const setPreferredTimerMode = useInterviewSessionStore(
    (s) => s.setPreferredTimerMode,
  );
  const hydrate = useInterviewSessionStore((s) => s.hydrate);

  const [difficulty, setDifficulty] = React.useState<
    "all" | "beginner" | "intermediate" | "advanced"
  >("all");
  const [category, setCategory] = React.useState<InterviewCategory | "all">(
    "all",
  );
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  const evaluatedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return INTERVIEW_EXERCISE_NAV_INDEX.filter(
      (ex) => (sessions[ex.id]?.lastAutomatedScorePct ?? null) !== null,
    ).length;
  }, [hydrated, sessions]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return INTERVIEW_EXERCISE_NAV_INDEX.filter((item) => {
      if (difficulty !== "all" && item.difficulty !== difficulty) return false;
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.titleVi.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.subtitleVi.toLowerCase().includes(q) ||
        item.subtitleEn.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, difficulty, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">
              {tBi(
                locale,
                "20 Bài Phỏng vấn · 8 Tiêu chí Minh bạch",
                "20 Exercises · 8 Transparent Rubric Categories",
              )}
            </Badge>
            <Badge variant="muted">
              {tBi(
                locale,
                `Đã đánh giá: ${evaluatedCount}/20`,
                `Reviewed: ${evaluatedCount}/20`,
              )}
            </Badge>
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">
            {tBi(
              locale,
              "Luyện Phỏng vấn System Design",
              "System Design Interview Mode",
            )}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {tBi(
              locale,
              "Thực hành quy trình phỏng vấn đầy đủ: làm rõ đề bài, ước lượng năng lực, dựng topology tương tác, thiết kế API/Data Model, trả lời câu hỏi đánh đổi, chấm rubric khách quan & đối chiếu lời giải mẫu.",
              "Practice complete interview loops: clarification probes, capacity math, interactive topology editing, API/data modeling, trade-off checks, transparent objective rubric review, and model/alternative solutions.",
            )}
          </p>
        </div>

        {/* Optional Timer Preference Toggle */}
        <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
          <Timer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="text-muted-foreground">
            {tBi(locale, "Đồng hồ mặc định:", "Default Timer:")}
          </span>
          <button
            type="button"
            onClick={() => setPreferredTimerMode("off")}
            className={`rounded px-2 py-0.5 font-medium ${
              preferredTimerMode === "off"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tBi(locale, "Không giới hạn", "Untimed")}
          </button>
          <button
            type="button"
            onClick={() => setPreferredTimerMode("countdown")}
            className={`rounded px-2 py-0.5 font-medium ${
              preferredTimerMode === "countdown"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tBi(locale, "Đếm ngược", "Countdown")}
          </button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">
            {tBi(locale, "Chọn Đề bài Phỏng vấn", "Select Interview Exercise")}
          </CardTitle>
          <CardDescription className="text-xs">
            {tBi(
              locale,
              "20 đề bài xây dựng từ 12 Case Studies và 96 bài học nền tảng — phân bổ từ Cơ bản đến Nâng cao.",
              "20 exercises built from the 12 Case Studies and 96 curriculum labs across Beginner, Intermediate, and Advanced levels.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tBi(
                  locale,
                  "Tìm đề phỏng vấn (vd: URL Shortener, Payment, Crawler, Auth...)",
                  "Search interview exercises (e.g., URL Shortener, Payment, Crawler, Auth...)",
                )}
                className="pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["all", "beginner", "intermediate", "advanced"] as const).map(
                (diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficulty(diff)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      difficulty === diff
                        ? "border-accent bg-accent/15 text-accent"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {diff === "all"
                      ? tBi(locale, "Mọi cấp độ", "All Difficulties")
                      : diff === "beginner"
                        ? tBi(locale, "Cơ bản", "Beginner")
                        : diff === "intermediate"
                          ? tBi(locale, "Trung cấp", "Intermediate")
                          : tBi(locale, "Nâng cao", "Advanced")}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(CATEGORY_LABELS) as Array<InterviewCategory | "all">).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    category === cat
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {locale === "vi"
                    ? CATEGORY_LABELS[cat].vi
                    : CATEGORY_LABELS[cat].en}
                </button>
              ),
            )}
          </div>
        </CardContent>
      </Card>

      {/* Exercise Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const session = hydrated ? sessions[item.id] : undefined;
          const lastScore = session?.lastAutomatedScorePct ?? null;

          return (
            <Card
              key={item.id}
              className="flex flex-col justify-between transition-colors hover:border-border-strong"
            >
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tabular rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      #{String(item.number).padStart(2, "0")}
                    </span>
                    <DifficultyBadge difficulty={item.difficulty} />
                  </div>
                  <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {item.defaultDurationMinutes}m
                  </span>
                </div>

                <CardTitle className="flex items-start gap-2 text-sm leading-snug">
                  <MessageSquareCode
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{locale === "vi" ? item.titleVi : item.titleEn}</span>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {locale === "vi" ? item.subtitleVi : item.subtitleEn}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.sourceCaseStudySlug && (
                      <Badge variant="muted" className="gap-1 text-[10px]">
                        <Briefcase className="h-2.5 w-2.5" aria-hidden="true" />
                        Case Study
                      </Badge>
                    )}
                    {lastScore !== null && (
                      <Badge variant="success" className="gap-1 text-[10px]">
                        <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                        {lastScore}%
                      </Badge>
                    )}
                  </div>
                </div>

                <Link
                  href={`/interview/${item.slug}`}
                  className="inline-flex h-8 w-full items-center justify-between rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
                >
                  <span>
                    {tBi(locale, "Bắt đầu Phỏng vấn", "Start Practice Interview")}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
