import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrackDetailClient } from "@/components/learn/TrackDetailClient";
import { TRACKS } from "@/content/fixtures/curriculum";
import {
  TRACKS_VI,
  getLocalizedLessonsByTrackSlug,
  getLocalizedTrackBySlug,
} from "@/content/fixtures/curriculumVi";
import {
  getFundamentalLessonsByTrackSlug,
  getFundamentalTrackBySlug,
} from "@/content/learning/registry";
import { buildLocalizedLessonSummaries } from "@/content/learning/summary";
import {
  FUNDAMENTAL_TRACKS,
  FUNDAMENTAL_TRACKS_VI,
} from "@/content/learning/tracks";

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
  const fTrack = getFundamentalTrackBySlug(trackSlug, "vi");
  if (fTrack) {
    return {
      title: `Track ${fTrack.code}: ${fTrack.title}`,
      description: fTrack.description,
    };
  }

  const track = getLocalizedTrackBySlug(trackSlug, "vi");
  if (!track) {
    return {
      title: "Không tìm thấy Track",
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
  const fTrackVi = getFundamentalTrackBySlug(trackSlug, "vi");
  const fTrackEn = getFundamentalTrackBySlug(trackSlug, "en");

  if (fTrackVi && fTrackEn) {
    const fLessonsVi = getFundamentalLessonsByTrackSlug(fTrackVi.slug, "vi");
    const fLessonsEn = getFundamentalLessonsByTrackSlug(fTrackEn.slug, "en");
    const summaries = buildLocalizedLessonSummaries(fLessonsVi, fLessonsEn);

    return (
      <TrackDetailClient
        kind="fundamental"
        trackVi={fTrackVi}
        trackEn={fTrackEn}
        allTracksVi={FUNDAMENTAL_TRACKS_VI}
        allTracksEn={FUNDAMENTAL_TRACKS}
        lessons={summaries}
      />
    );
  }

  const trackVi = getLocalizedTrackBySlug(trackSlug, "vi");
  const trackEn = getLocalizedTrackBySlug(trackSlug, "en");
  if (!trackVi || !trackEn) {
    notFound();
  }

  const lessonsVi = getLocalizedLessonsByTrackSlug(trackVi.slug, "vi");
  const lessonsEn = getLocalizedLessonsByTrackSlug(trackEn.slug, "en");

  return (
    <TrackDetailClient
      kind="fixture"
      trackVi={trackVi}
      trackEn={trackEn}
      allTracksVi={TRACKS_VI}
      allTracksEn={TRACKS}
      lessonsVi={lessonsVi}
      lessonsEn={lessonsEn}
    />
  );
}
