import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudyDetailClient } from "@/components/caseStudies/CaseStudyDetailClient";
import {
  CASE_STUDIES,
  getAdjacentCaseStudies,
  getCaseStudyBySlug,
} from "@/content/caseStudies/registry";

export function generateStaticParams(): Array<{ slug: string }> {
  return CASE_STUDIES.map((cs) => ({ slug: cs.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const study = getCaseStudyBySlug(slug);
  if (!study) {
    return {
      title: "Case Study Không tồn tại",
    };
  }
  return {
    title: `${study.title.vi} | Case Study #${String(study.number).padStart(2, "0")}`,
    description: study.subtitle.vi,
  };
}

export default async function CaseStudyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const study = getCaseStudyBySlug(slug);
  if (!study) {
    notFound();
  }
  const { previous, next } = getAdjacentCaseStudies(slug);

  return (
    <CaseStudyDetailClient
      caseStudy={study}
      previousStudy={previous}
      nextStudy={next}
    />
  );
}
