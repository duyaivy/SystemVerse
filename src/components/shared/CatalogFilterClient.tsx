"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";
import { SearchInterface } from "@/components/layout/SearchInterface";
import { LessonCard } from "@/components/shared/LessonCard";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import type {
  DifficultyLevel,
  LabFixture,
  LessonFixture,
} from "@/content/fixtures/curriculum";
import { getLabs, getLessons } from "@/content/fixtures/curriculumVi";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export function LessonsFilterClient({
  lessons,
}: {
  readonly lessons?: readonly LessonFixture[];
}): React.JSX.Element {
  const locale = useLocale();
  const [query, setQuery] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel | "all">("all");

  const localizedLessons = React.useMemo(() => {
    const byLocale = getLessons(locale);
    const source = lessons ?? byLocale;
    return source.map(
      (l) => byLocale.find((loc) => loc.slug === l.slug && loc.trackSlug === l.trackSlug) ?? l,
    );
  }, [lessons, locale]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const enLessons = getLessons("en");
    const viLessons = getLessons("vi");
    return localizedLessons.filter((lesson) => {
      const matchesDifficulty = difficulty === "all" || lesson.difficulty === difficulty;
      if (!matchesDifficulty) return false;
      if (q.length === 0) return true;

      const enPeer = enLessons.find(
        (l) => l.slug === lesson.slug && l.trackSlug === lesson.trackSlug,
      );
      const viPeer = viLessons.find(
        (l) => l.slug === lesson.slug && l.trackSlug === lesson.trackSlug,
      );
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.summary.toLowerCase().includes(q) ||
        lesson.trackSlug.toLowerCase().includes(q) ||
        (enPeer !== undefined &&
          (enPeer.title.toLowerCase().includes(q) || enPeer.summary.toLowerCase().includes(q))) ||
        (viPeer !== undefined &&
          (viPeer.title.toLowerCase().includes(q) || viPeer.summary.toLowerCase().includes(q)))
      );
    });
  }, [localizedLessons, query, difficulty]);

  return (
    <div className="space-y-4">
      <SearchInterface
        query={query}
        onQueryChange={setQuery}
        difficultyFilter={difficulty}
        onDifficultyChange={setDifficulty}
        placeholder={tBi(
          locale,
          "Lọc bài học theo tiêu đề, khái niệm hoặc lộ trình...",
          "Filter lessons by title, concept, or track...",
        )}
        resultCount={filtered.length}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
          title={tBi(locale, "Không có bài học phù hợp", "No matching lessons")}
          description={tBi(
            locale,
            "Thử xóa từ khóa tìm kiếm hoặc chuyển bộ lọc độ khó.",
            "Try clearing the search query or switching the difficulty filter.",
          )}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setDifficulty("all");
              }}
            >
              {tBi(locale, "Đặt lại bộ lọc", "Reset Filters")}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((lesson) => (
            <LessonCard key={`${lesson.trackSlug}-${lesson.slug}`} lesson={lesson} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LabsFilterClient({
  labs,
}: {
  readonly labs?: readonly LabFixture[];
}): React.JSX.Element {
  const locale = useLocale();
  const [query, setQuery] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel | "all">("all");

  const localizedLabs = React.useMemo(() => {
    const byLocale = getLabs(locale);
    const source = labs ?? byLocale;
    return source.map((lab) => byLocale.find((loc) => loc.slug === lab.slug) ?? lab);
  }, [labs, locale]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const enLabs = getLabs("en");
    const viLabs = getLabs("vi");
    return localizedLabs.filter((lab) => {
      const matchesDifficulty = difficulty === "all" || lab.difficulty === difficulty;
      if (!matchesDifficulty) return false;
      if (q.length === 0) return true;

      const enPeer = enLabs.find((lb) => lb.slug === lab.slug);
      const viPeer = viLabs.find((lb) => lb.slug === lab.slug);
      return (
        lab.title.toLowerCase().includes(q) ||
        lab.summary.toLowerCase().includes(q) ||
        lab.trackCode.toLowerCase().includes(q) ||
        (enPeer !== undefined &&
          (enPeer.title.toLowerCase().includes(q) || enPeer.summary.toLowerCase().includes(q))) ||
        (viPeer !== undefined &&
          (viPeer.title.toLowerCase().includes(q) || viPeer.summary.toLowerCase().includes(q)))
      );
    });
  }, [localizedLabs, query, difficulty]);

  return (
    <div className="space-y-4">
      <SearchInterface
        query={query}
        onQueryChange={setQuery}
        difficultyFilter={difficulty}
        onDifficultyChange={setDifficulty}
        placeholder={tBi(
          locale,
          "Lọc phòng lab tương tác theo hệ thống hoặc mã lộ trình (vd: T1, Raft, Cache)...",
          "Filter interactive labs by system or track code (e.g. T1, Raft, Cache)...",
        )}
        resultCount={filtered.length}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
          title={tBi(locale, "Không có phòng lab phù hợp", "No matching labs")}
          description={tBi(
            locale,
            "Không có phòng lab xem trước nào khớp với từ khóa và độ khó hiện tại.",
            "No preview labs match the current query and difficulty filter.",
          )}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setDifficulty("all");
              }}
            >
              {tBi(locale, "Đặt lại bộ lọc", "Reset Filters")}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((lab) => (
            <Link
              key={lab.slug}
              href={`/labs/${lab.slug}`}
              className="group flex flex-col justify-between rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-hover"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                      {lab.trackCode}
                    </span>
                    <DifficultyBadge difficulty={lab.difficulty} />
                  </div>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {lab.nodes.length} {tBi(locale, "nút", "nodes")} · Seed {lab.defaultSeed}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-accent">
                  {lab.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {lab.summary}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-[11px]">
                <span className="font-mono-tabular text-muted-foreground">
                  ~{lab.estimatedMinutes}
                  {tBi(locale, " phút", "m")} · {lab.objectives.length}{" "}
                  {tBi(locale, "mục tiêu", "objectives")}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-accent">
                  {tBi(locale, "Khởi chạy", "Open lab")}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
