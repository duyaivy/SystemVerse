import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DifficultyBadge } from "./DifficultyBadge";
import { Clock, ArrowRight } from "lucide-react";
import type { LessonFixture } from "@/content/fixtures/curriculum";
import { cn } from "@/lib/utils";

export interface LessonCardProps {
  readonly lesson: LessonFixture;
  readonly className?: string;
}

export function LessonCard({ lesson, className }: LessonCardProps): React.JSX.Element {
  return (
    <Link
      href={`/learn/${lesson.trackSlug}/${lesson.slug}`}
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
            <DifficultyBadge difficulty={lesson.difficulty} />
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground font-mono-tabular">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>{lesson.estimatedMinutes}m</span>
            </div>
          </div>

          <h3 className="text-sm font-semibold tracking-tight text-foreground group-hover:text-accent transition-colors line-clamp-1">
            {lesson.title}
          </h3>

          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {lesson.summary}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-foreground">
          <span className="font-mono-tabular font-medium">Lab: {lesson.labSlug}</span>
          <span className="flex items-center gap-1 font-medium text-foreground group-hover:text-accent transition-colors">
            Start Lesson
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Card>
    </Link>
  );
}
