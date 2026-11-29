import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { LessonCard } from "@/components/shared/LessonCard";
import { TrackNavigation } from "@/components/shared/TrackNavigation";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  TRACKS,
  getLessonsByTrackSlug,
  getTrackBySlug,
} from "@/content/fixtures/curriculum";

export function generateStaticParams(): { track: string }[] {
  return TRACKS.map((t) => ({ track: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly track: string }>;
}): Promise<Metadata> {
  const { track: trackSlug } = await params;
  const track = getTrackBySlug(trackSlug);

  if (!track) {
    return {
      title: "Track Not Found",
    };
  }

  return {
    title: `${track.code}: ${track.title}`,
    description: track.description,
  };
}

export default async function TrackDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly track: string }>;
}): Promise<React.JSX.Element> {
  const { track: trackSlug } = await params;
  const track = getTrackBySlug(trackSlug);

  if (!track) {
    notFound();
  }

  const trackLessons = getLessonsByTrackSlug(track.slug);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/learn"
          className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Curriculum
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular rounded border border-accent/30 bg-accent-muted px-2 py-0.5 text-xs font-semibold text-accent">
            {track.code}
          </span>
          <DifficultyBadge difficulty={track.difficulty} />
          <span className="font-mono-tabular text-xs text-muted-foreground">
            {track.targetLabCount} target labs · {trackLessons.length} preview lessons
          </span>
        </div>

        <h1 className="mt-2 text-xl font-semibold tracking-tight">{track.title}</h1>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
          {track.description}
        </p>

        <div className="mt-4 max-w-md space-y-1">
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>Fixture Track Progress</span>
            <span className="font-mono-tabular">{track.progressPct}%</span>
          </div>
          <Progress value={track.progressPct} label={`${track.title} completion`} />
        </div>
      </div>

      <FeatureStatusBanner
        status="fixture"
        title="Phase 01 Track Preview"
        description="Track completion percentages and lesson counts use static typed fixtures. Database progress persistence arrives in Phase 02."
      />

      <div className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          All Learning Tracks ({TRACKS.length})
        </h2>
        <TrackNavigation
          activeTrackSlug={track.slug}
          orientation="horizontal"
          tracks={TRACKS}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Lessons in {track.code} ({trackLessons.length})
          </h2>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            Target scale: {track.targetLabCount} labs
          </span>
        </div>

        {trackLessons.length === 0 ? (
          <EmptyState
            title="No preview lessons authored yet"
            description="Lessons for this track will be added via the data-driven curriculum schema in upcoming content phases."
            action={
              <Link
                href="/learn"
                className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
              >
                Browse All Tracks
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
