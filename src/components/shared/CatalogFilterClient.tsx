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

export function LessonsFilterClient({
  lessons,
}: {
  readonly lessons: readonly LessonFixture[];
}): React.JSX.Element {
  const [query, setQuery] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel | "all">("all");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((lesson) => {
      const matchesDifficulty = difficulty === "all" || lesson.difficulty === difficulty;
      const matchesQuery =
        q.length === 0 ||
        lesson.title.toLowerCase().includes(q) ||
        lesson.summary.toLowerCase().includes(q) ||
        lesson.trackSlug.toLowerCase().includes(q);
      return matchesDifficulty && matchesQuery;
    });
  }, [lessons, query, difficulty]);

  return (
    <div className="space-y-4">
      <SearchInterface
        query={query}
        onQueryChange={setQuery}
        difficultyFilter={difficulty}
        onDifficultyChange={setDifficulty}
        placeholder="Filter lessons by title, concept, or track..."
        resultCount={filtered.length}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
          title="No matching lessons"
          description="Try clearing the search query or switching the difficulty filter."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setDifficulty("all");
              }}
            >
              Reset Filters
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
  readonly labs: readonly LabFixture[];
}): React.JSX.Element {
  const [query, setQuery] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel | "all">("all");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return labs.filter((lab) => {
      const matchesDifficulty = difficulty === "all" || lab.difficulty === difficulty;
      const matchesQuery =
        q.length === 0 ||
        lab.title.toLowerCase().includes(q) ||
        lab.summary.toLowerCase().includes(q) ||
        lab.trackCode.toLowerCase().includes(q);
      return matchesDifficulty && matchesQuery;
    });
  }, [labs, query, difficulty]);

  return (
    <div className="space-y-4">
      <SearchInterface
        query={query}
        onQueryChange={setQuery}
        difficultyFilter={difficulty}
        onDifficultyChange={setDifficulty}
        placeholder="Filter interactive labs by system or track code (e.g. T1, Raft, Cache)..."
        resultCount={filtered.length}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
          title="No matching labs"
          description="No preview labs match the current query and difficulty filter."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setDifficulty("all");
              }}
            >
              Reset Filters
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
                    {lab.nodes.length} nodes · seed {lab.defaultSeed}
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
                  ~{lab.estimatedMinutes}m · {lab.objectives.length} objectives
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-accent">
                  Open lab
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
