"use client";

import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DifficultyBadge } from "./DifficultyBadge";
import { Clock, ArrowRight } from "lucide-react";
import type { LessonFixture } from "@/content/fixtures/curriculum";
import { getLessons } from "@/content/fixtures/curriculumVi";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface LessonCardProps {
  readonly lesson: LessonFixture;
  readonly className?: string;
}

export function LessonCard({ lesson, className }: LessonCardProps): React.JSX.Element {
  const locale = useLocale();
  const localizedLesson = React.useMemo(
    () =>
      getLessons(locale).find(
        (l) => l.slug === lesson.slug && l.trackSlug === lesson.trackSlug,
      ) ?? lesson,
    [lesson, locale],
  );

  return (
    <Link
      href={`/learn/${localizedLesson.trackSlug}/${localizedLesson.slug}`}
      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
    >
      <Card
        className={cn(
          "h-full p-4 flex flex-col justify-between gap-3 transition-colors hover:bg-surface-hover hover:border-border-strong",
          className,
        )}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <DifficultyBadge difficulty={localizedLesson.difficulty} />
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground font-mono-tabular">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>
                {localizedLesson.estimatedMinutes}
                {tBi(locale, " phút", "m")}
              </span>
            </div>
          </div>

          <h3 className="text-sm font-semibold tracking-tight text-foreground group-hover:text-accent transition-colors line-clamp-1">
            {localizedLesson.title}
          </h3>

          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {localizedLesson.summary}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-foreground">
          <span className="font-mono-tabular font-medium">Lab: {localizedLesson.labSlug}</span>
          <span className="flex items-center gap-1 font-medium text-foreground group-hover:text-accent transition-colors">
            {tBi(locale, "Mở bài", "Start Lesson")}
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Card>
    </Link>
  );
}
