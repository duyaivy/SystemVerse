import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FlaskConical,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { LessonPlayerClient } from "@/components/learn/LessonPlayerClient";
import { getGlossaryTermsByIds } from "@/content/glossary";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  getAdjacentFundamentalLessons,
  getFundamentalLessonBySlugs,
  getFundamentalTrackBySlug,
  getPrerequisiteLessons,
} from "@/content/learning/registry";
import {
  LESSONS,
  getLessonBySlugs,
  getLessonsByTrackSlug,
  getTrackBySlug,
} from "@/content/fixtures/curriculum";

export function generateStaticParams(): { track: string; lesson: string }[] {
  const fundamentalParams = PUBLISHED_FUNDAMENTAL_LESSONS.map((l) => ({
    track: l.trackSlug,
    lesson: l.slug,
  }));
  const fixtureParams = LESSONS.map((l) => ({
    track: l.trackSlug,
    lesson: l.slug,
  }));
  return [...fundamentalParams, ...fixtureParams];
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly track: string; readonly lesson: string }>;
}): Promise<Metadata> {
  const { track: trackSlug, lesson: lessonSlug } = await params;
  const fTrack = getFundamentalTrackBySlug(trackSlug);
  const fLesson = getFundamentalLessonBySlugs(trackSlug, lessonSlug);

  if (fTrack && fLesson) {
    return {
      title: `#${fLesson.number} ${fLesson.title} (${fTrack.code})`,
      description: fLesson.summary,
    };
  }

  const track = getTrackBySlug(trackSlug);
  const lesson = getLessonBySlugs(trackSlug, lessonSlug);

  if (!track || !lesson) {
    return {
      title: "Lesson Not Found",
    };
  }

  return {
    title: `${lesson.title} (${track.code})`,
    description: lesson.summary,
  };
}

export default async function LessonDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly track: string; readonly lesson: string }>;
}): Promise<React.JSX.Element> {
  const { track: trackSlug, lesson: lessonSlug } = await params;
  const fTrack = getFundamentalTrackBySlug(trackSlug);
  const fLesson = getFundamentalLessonBySlugs(trackSlug, lessonSlug);

  if (fTrack && fLesson) {
    const prerequisites = getPrerequisiteLessons(fLesson);
    const { prev, next } = getAdjacentFundamentalLessons(fLesson);
    const glossaryTerms = getGlossaryTermsByIds(fLesson.glossaryTermIds);

    return (
      <LessonPlayerClient
        track={fTrack}
        lesson={fLesson}
        prerequisites={prerequisites}
        prevLesson={prev}
        nextLesson={next}
        glossaryTerms={glossaryTerms}
      />
    );
  }

  const track = getTrackBySlug(trackSlug);
  const lesson = getLessonBySlugs(trackSlug, lessonSlug);

  if (!track || !lesson) {
    notFound();
  }

  const trackLessons = getLessonsByTrackSlug(track.slug);
  const currentIndex = trackLessons.findIndex((item) => item.slug === lesson.slug);
  const prevLesson = currentIndex > 0 ? trackLessons[currentIndex - 1] : undefined;
  const nextLesson =
    currentIndex >= 0 && currentIndex < trackLessons.length - 1
      ? trackLessons[currentIndex + 1]
      : undefined;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href={`/learn/${track.slug}`}
          className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to {track.code}: {track.title}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/learn/${track.slug}`}
            className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[11px] font-medium text-accent transition-colors hover:border-accent/40"
          >
            {track.code} · Lesson {lesson.order}
          </Link>
          <DifficultyBadge difficulty={lesson.difficulty} />
          <span className="font-mono-tabular inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {lesson.estimatedMinutes} min
          </span>
        </div>

        <h1 className="mt-2 text-xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{lesson.summary}</p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title="Guided Lesson Preview"
        description="This preview links to a companion topology lab. See Tracks 01–04 on /learn for full interactive simulations, experiments, challenges, and quizzes."
      />

      <Card className="border-accent/30 bg-surface">
        <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-semibold text-foreground">
              Companion Interactive Topology Lab
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Inspect node metrics, toggle fault states, and test the resizable workspace layout.
            </p>
          </div>
          <Link
            href={`/labs/${lesson.labSlug}`}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Launch Lab Workspace
          </Link>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {lesson.conceptSections.map((section) => (
          <Card key={section.heading}>
            <CardHeader>
              <CardTitle>{section.heading}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs leading-relaxed text-muted-foreground">{section.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Key Engineering Takeaways</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {lesson.keyTakeaways.map((point) => (
              <li key={point} className="flex items-start gap-2 text-xs text-foreground">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className="border-warning/30 bg-warning-muted/10">
        <CardHeader className="flex-row items-center gap-2 border-warning/20">
          <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
          <CardTitle>Model Assumptions &amp; Limitations</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-xs text-muted-foreground">
            {lesson.modelLimitations.map((item, idx) => (
              <li key={item} className="flex items-start gap-2 leading-relaxed">
                <span className="font-mono-tabular text-[11px] font-semibold text-warning">
                  [{idx + 1}]
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {(prevLesson || nextLesson) && (
        <nav
          aria-label="Lesson navigation within track"
          className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2"
        >
          <div>
            {prevLesson ? (
              <Link
                href={`/learn/${track.slug}/${prevLesson.slug}`}
                className="group flex h-full flex-col justify-between rounded-md border border-border bg-surface p-3 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                  Previous Lesson
                </span>
                <span className="mt-1 text-xs font-medium text-foreground group-hover:text-accent">
                  {prevLesson.title}
                </span>
              </Link>
            ) : null}
          </div>
          <div>
            {nextLesson ? (
              <Link
                href={`/learn/${track.slug}/${nextLesson.slug}`}
                className="group flex h-full flex-col items-end justify-between rounded-md border border-border bg-surface p-3 text-right transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  Next Lesson
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
                <span className="mt-1 text-xs font-medium text-foreground group-hover:text-accent">
                  {nextLesson.title}
                </span>
              </Link>
            ) : null}
          </div>
        </nav>
      )}
    </div>
  );
}
