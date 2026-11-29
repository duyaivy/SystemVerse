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
import { TrackLessonsListClient } from "@/components/learn/TrackLessonsListClient";
import {
  TRACKS,
  getLessonsByTrackSlug,
  getTrackBySlug,
} from "@/content/fixtures/curriculum";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import {
  getFundamentalLessonsByTrackSlug,
  getFundamentalTrackBySlug,
} from "@/content/learning/registry";

export function generateStaticParams(): { track: string }[] {
  const fundamentalParams = FUNDAMENTAL_TRACKS.map((t) => ({ track: t.slug }));
  const fixtureParams = TRACKS.map((t) => ({ track: t.slug }));
  return [...fundamentalParams, ...fixtureParams];
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly track: string }>;
}): Promise<Metadata> {
  const { track: trackSlug } = await params;
  const fTrack = getFundamentalTrackBySlug(trackSlug);
  if (fTrack) {
    return {
      title: `Track ${fTrack.code}: ${fTrack.title}`,
      description: fTrack.description,
    };
  }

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
  const fTrack = getFundamentalTrackBySlug(trackSlug);

  if (fTrack) {
    const fLessons = getFundamentalLessonsByTrackSlug(fTrack.slug);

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
              Track {fTrack.code}
            </span>
            <DifficultyBadge difficulty={fTrack.difficulty} />
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {fLessons.length} / {fTrack.targetLessons} fundamental labs published
            </span>
          </div>

          <h1 className="mt-2 text-xl font-semibold tracking-tight">{fTrack.title}</h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            {fTrack.description}
          </p>
        </div>

        {/* Track Switcher */}
        <div className="flex flex-wrap gap-2">
          {FUNDAMENTAL_TRACKS.map((t) => (
            <Link
              key={t.id}
              href={`/learn/${t.slug}`}
              className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                t.slug === fTrack.slug
                  ? "border-accent bg-accent-muted text-accent"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.code}: {t.title}
            </Link>
          ))}
        </div>

        <section className="space-y-3">
          {fLessons.length === 0 ? (
            <EmptyState
              title="No published lessons in this track yet"
              description="Lessons are being validated and published in upcoming track batches."
            />
          ) : (
            <TrackLessonsListClient trackTitle={fTrack.title} lessons={fLessons} />
          )}
        </section>
      </div>
    );
  }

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
        title="Platform Roadmap Track Preview"
        description="Explore the 4 Fundamental Tracks on /learn for full interactive simulations, experiments, challenges, and quizzes."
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
