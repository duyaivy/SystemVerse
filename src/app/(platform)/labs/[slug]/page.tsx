import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayerClient } from "@/components/learn/LessonPlayerClient";
import { FlagshipLabHeaderClient } from "@/components/platform/FlagshipLabHeaderClient";
import { LABS } from "@/content/fixtures/curriculum";
import { getLocalizedLabBySlug } from "@/content/fixtures/curriculumVi";
import { getGlossaryTermsByIds } from "@/content/glossary";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  getAdjacentFundamentalLessons,
  getFundamentalLessonBySlug,
  getFundamentalTrackBySlug,
  getPrerequisiteLessons,
  toLessonNavLink,
} from "@/content/learning/registry";

export function generateStaticParams(): { slug: string }[] {
  const flagship = LABS.map((lab) => ({ slug: lab.slug }));
  const fundamental = PUBLISHED_FUNDAMENTAL_LESSONS.map((lesson) => ({
    slug: lesson.slug,
  }));
  return [...flagship, ...fundamental];
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lab = getLocalizedLabBySlug(slug, "vi");
  if (lab) {
    return {
      title: `${lab.title} (${lab.trackCode})`,
      description: lab.summary,
    };
  }

  const fLesson = getFundamentalLessonBySlug(slug, "vi");
  if (fLesson) {
    return {
      title: `#${fLesson.number} ${fLesson.title}`,
      description: fLesson.summary,
    };
  }

  return {
    title: "Không tìm thấy Phòng Lab",
  };
}

export default async function LabWorkspacePage({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const labVi = getLocalizedLabBySlug(slug, "vi");
  const labEn = getLocalizedLabBySlug(slug, "en");

  if (labVi && labEn) {
    return <FlagshipLabHeaderClient labVi={labVi} labEn={labEn} />;
  }

  const fLessonVi = getFundamentalLessonBySlug(slug, "vi");
  const fLessonEn = getFundamentalLessonBySlug(slug, "en");
  const fTrackVi = fLessonVi
    ? getFundamentalTrackBySlug(fLessonVi.trackSlug, "vi")
    : undefined;
  const fTrackEn = fLessonEn
    ? getFundamentalTrackBySlug(fLessonEn.trackSlug, "en")
    : undefined;

  if (!fLessonVi || !fLessonEn || !fTrackVi || !fTrackEn) {
    notFound();
  }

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
