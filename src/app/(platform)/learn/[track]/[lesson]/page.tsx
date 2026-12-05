import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FixtureLessonDetailClient } from "@/components/learn/FixtureLessonDetailClient";
import { LessonPlayerClient } from "@/components/learn/LessonPlayerClient";
import { LESSONS } from "@/content/fixtures/curriculum";
import {
  getLocalizedLessonBySlugs,
  getLocalizedLessonsByTrackSlug,
  getLocalizedTrackBySlug,
} from "@/content/fixtures/curriculumVi";
import { getGlossaryTermsByIds } from "@/content/glossary";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  getAdjacentFundamentalLessons,
  getFundamentalLessonBySlugs,
  getFundamentalTrackBySlug,
  getPrerequisiteLessons,
  toLessonNavLink,
} from "@/content/learning/registry";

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
  const fTrack = getFundamentalTrackBySlug(trackSlug, "vi");
  const fLesson = getFundamentalLessonBySlugs(trackSlug, lessonSlug, "vi");

  if (fTrack && fLesson) {
    return {
      title: `#${fLesson.number} ${fLesson.title} (${fTrack.code})`,
      description: fLesson.summary,
    };
  }

  const track = getLocalizedTrackBySlug(trackSlug, "vi");
  const lesson = getLocalizedLessonBySlugs(trackSlug, lessonSlug, "vi");

  if (!track || !lesson) {
    return {
      title: "Không tìm thấy bài học",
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
  const fTrackVi = getFundamentalTrackBySlug(trackSlug, "vi");
  const fTrackEn = getFundamentalTrackBySlug(trackSlug, "en");
  const fLessonVi = getFundamentalLessonBySlugs(trackSlug, lessonSlug, "vi");
  const fLessonEn = getFundamentalLessonBySlugs(trackSlug, lessonSlug, "en");

  if (fTrackVi && fTrackEn && fLessonVi && fLessonEn) {
    const prereqVi = getPrerequisiteLessons(fLessonVi, "vi").map(toLessonNavLink);
    const prereqEn = getPrerequisiteLessons(fLessonEn, "en").map(toLessonNavLink);
    const adjVi = getAdjacentFundamentalLessons(fLessonVi, "vi");
    const adjEn = getAdjacentFundamentalLessons(fLessonEn, "en");
    const glossaryVi = getGlossaryTermsByIds(fLessonVi.glossaryTermIds, "vi");
    const glossaryEn = getGlossaryTermsByIds(fLessonEn.glossaryTermIds, "en");

    return (
      <LessonPlayerClient
        trackVi={fTrackVi}
        trackEn={fTrackEn}
        lessonVi={fLessonVi}
        lessonEn={fLessonEn}
        prerequisitesVi={prereqVi}
        prerequisitesEn={prereqEn}
        prevLessonVi={adjVi.prev ? toLessonNavLink(adjVi.prev) : undefined}
        prevLessonEn={adjEn.prev ? toLessonNavLink(adjEn.prev) : undefined}
        nextLessonVi={adjVi.next ? toLessonNavLink(adjVi.next) : undefined}
        nextLessonEn={adjEn.next ? toLessonNavLink(adjEn.next) : undefined}
        glossaryTermsVi={glossaryVi}
        glossaryTermsEn={glossaryEn}
      />
    );
  }

  const trackVi = getLocalizedTrackBySlug(trackSlug, "vi");
  const trackEn = getLocalizedTrackBySlug(trackSlug, "en");
  const lessonVi = getLocalizedLessonBySlugs(trackSlug, lessonSlug, "vi");
  const lessonEn = getLocalizedLessonBySlugs(trackSlug, lessonSlug, "en");

  if (!trackVi || !trackEn || !lessonVi || !lessonEn) {
    notFound();
  }

  const trackLessonsVi = getLocalizedLessonsByTrackSlug(trackVi.slug, "vi");
  const trackLessonsEn = getLocalizedLessonsByTrackSlug(trackEn.slug, "en");
  const currentIndex = trackLessonsVi.findIndex((item) => item.slug === lessonVi.slug);

  return (
    <FixtureLessonDetailClient
      trackVi={trackVi}
      trackEn={trackEn}
      lessonVi={lessonVi}
      lessonEn={lessonEn}
      prevLessonVi={currentIndex > 0 ? trackLessonsVi[currentIndex - 1] : undefined}
      prevLessonEn={currentIndex > 0 ? trackLessonsEn[currentIndex - 1] : undefined}
      nextLessonVi={
        currentIndex >= 0 && currentIndex < trackLessonsVi.length - 1
          ? trackLessonsVi[currentIndex + 1]
          : undefined
      }
      nextLessonEn={
        currentIndex >= 0 && currentIndex < trackLessonsEn.length - 1
          ? trackLessonsEn[currentIndex + 1]
          : undefined
      }
    />
  );
}
