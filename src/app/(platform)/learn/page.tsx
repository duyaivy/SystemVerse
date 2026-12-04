import type { Metadata } from "next";
import { CurriculumCatalogClient } from "@/components/learn/CurriculumCatalogClient";
import { LearnCatalogPageHeaderClient } from "@/components/learn/LearnCatalogPageHeaderClient";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  PUBLISHED_FUNDAMENTAL_LESSONS_VI,
} from "@/content/learning/registry";
import { buildLocalizedLessonSummaries } from "@/content/learning/summary";
import {
  FUNDAMENTAL_TRACKS,
  FUNDAMENTAL_TRACKS_VI,
} from "@/content/learning/tracks";

export const metadata: Metadata = {
  title: "Chương trình học & 96 Phòng Lab",
  description:
    "Khám phá 12 track chuyên đề và 96 bài lab tương tác về Backend Engineering, System Design và Hệ thống Phân tán.",
};

export default function LearnPage(): React.JSX.Element {
  const summaries = buildLocalizedLessonSummaries(
    PUBLISHED_FUNDAMENTAL_LESSONS_VI,
    PUBLISHED_FUNDAMENTAL_LESSONS,
  );

  return (
    <div className="space-y-8">
      <LearnCatalogPageHeaderClient section="header" />

      <CurriculumCatalogClient
        tracksVi={FUNDAMENTAL_TRACKS_VI}
        tracksEn={FUNDAMENTAL_TRACKS}
        lessons={summaries}
      />

      <LearnCatalogPageHeaderClient section="roadmap" />
    </div>
  );
}
