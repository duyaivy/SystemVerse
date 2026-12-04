"use client";

import * as React from "react";
import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import type { TrackFixture } from "@/content/fixtures/curriculum";
import { getTracks } from "@/content/fixtures/curriculumVi";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface TrackNavigationProps {
  readonly activeTrackSlug?: string;
  readonly orientation?: "horizontal" | "vertical";
  readonly tracks?: readonly TrackFixture[];
  readonly className?: string;
}

export function TrackNavigation({
  activeTrackSlug,
  orientation = "vertical",
  tracks,
  className,
}: TrackNavigationProps): React.JSX.Element {
  const locale = useLocale();
  const localizedTracks = React.useMemo(() => {
    const byLocale = getTracks(locale);
    const source = tracks ?? byLocale;
    return source.map((t) => byLocale.find((loc) => loc.slug === t.slug) ?? t);
  }, [tracks, locale]);

  return (
    <nav
      aria-label={tBi(locale, "Lộ trình học tập", "Learning Tracks")}
      className={cn(
        orientation === "horizontal"
          ? "flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none"
          : "flex flex-col gap-1.5",
        className,
      )}
    >
      {localizedTracks.map((track) => {
        const isActive = track.slug === activeTrackSlug;
        return (
          <Link
            key={track.id}
            href={`/learn/${track.slug}`}
            className={cn(
              "group relative flex flex-col gap-1.5 rounded-md border p-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              orientation === "horizontal" ? "min-w-[200px] shrink-0" : "w-full",
              isActive
                ? "border-accent bg-surface-elevated text-foreground"
                : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:bg-surface-hover hover:text-foreground",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-elevated border border-border text-accent">
                {track.code}
              </span>
              <span className="font-mono-tabular text-[11px] text-muted-foreground">
                {track.previewLessonsCount} {tBi(locale, "xem trước", "preview")} ·{" "}
                {track.targetLabCount} {tBi(locale, "bài lab dự kiến", "Labs")}
              </span>
            </div>

            <div className="text-xs font-medium text-foreground line-clamp-1 group-hover:text-accent transition-colors">
              {track.title}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Progress
                value={track.progressPct}
                label={tBi(locale, `Tiến độ ${track.title}`, `${track.title} progress`)}
                className="h-1 flex-1"
              />
              <span className="font-mono-tabular text-[10px] text-muted-foreground w-7 text-right">
                {track.progressPct}%
              </span>
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
