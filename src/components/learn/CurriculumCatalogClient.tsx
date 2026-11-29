"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, SearchX } from "lucide-react";
import type {
  CurriculumTrack,
  LessonDefinition,
  LessonDifficulty,
} from "@/content/schemas/lesson";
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
  readonly tracks: ReadonlyArray<CurriculumTrack>;
  readonly lessons: ReadonlyArray<LessonDefinition>;
}

export function CurriculumCatalogClient({
  tracks,
  lessons,
}: CurriculumCatalogClientProps): React.JSX.Element {
  const [query, setQuery] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<LessonDifficulty | "all">("all");
  const [trackFilter, setTrackFilter] = React.useState<string>("all");
  const [vizFilter, setVizFilter] = React.useState<"all" | "des_topology" | "step_visualizer">("all");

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

  const filteredLessons = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((lesson) => {
      if (trackFilter !== "all" && lesson.trackSlug !== trackFilter) return false;
      if (difficulty !== "all" && lesson.difficulty !== difficulty) return false;
      if (vizFilter !== "all" && lesson.visualization.kind !== vizFilter) return false;
      if (q.length === 0) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.subtitle.toLowerCase().includes(q) ||
        lesson.summary.toLowerCase().includes(q) ||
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
              {lessons.length} Systems Engineering Labs · Local Guest Progress
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Complete each lesson’s interactive challenge and score at least 60% on its quiz to earn completion credit.
            </p>
          </div>
          <div className="w-full sm:w-56 space-y-1">
            <div className="flex justify-between font-mono-tabular text-[11px]">
              <span className="text-muted-foreground">Mastered</span>
              <span className="font-semibold text-foreground">
                {completedCount} / {lessons.length}
              </span>
            </div>
            <Progress
              value={lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0}
              label="Fundamental curriculum mastery"
            />
          </div>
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
                  <span>{trackLessons.length} Published Labs</span>
                  <span>
                    {trackDone}/{trackLessons.length} ({pct}%)
                  </span>
                </div>
                <Progress value={pct} label={`${track.title} progress`} />
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setTrackFilter((prev) => (prev === track.slug ? "all" : track.slug))
                    }
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    {trackFilter === track.slug ? "Show All Tracks" : "Filter Here"}
                  </button>
                  <Link
                    href={`/learn/${track.slug}`}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Track View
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
          placeholder={`Search ${lessons.length} interactive labs by topic, protocol, number (1-${lessons.length}), or tag...`}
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
            All ({tracks.length})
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

          <span className="ml-2 text-muted-foreground mr-1">Engine:</span>
          {(
            [
              { id: "all", label: "All Modes" },
              { id: "des_topology", label: "Live DES 3D" },
              { id: "step_visualizer", label: "Step Explorer" },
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
          title="No matching lessons found"
          description="Try clearing your search query or resetting track/difficulty filters."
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
              Reset All Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredLessons.map((lesson) => {
            const entry = hydrated ? progressMap[lesson.id] : undefined;
            const done = isLessonCompleted(entry);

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
                      <span>{lesson.estimatedMinutes}m</span>
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-foreground group-hover:text-accent line-clamp-1">
                    {lesson.title}
                  </h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {lesson.summary}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[10px]">
                  <span className="font-mono-tabular text-muted-foreground">
                    {lesson.visualization.kind === "des_topology"
                      ? "DES Simulation"
                      : "Step Visualizer"}{" "}
                    · {lesson.quiz.length}Q
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-accent">
                    Open Lesson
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
