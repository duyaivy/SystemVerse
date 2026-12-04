import type { Metadata } from "next";
import { LabsCatalogClient } from "@/components/platform/LabsCatalogClient";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  PUBLISHED_FUNDAMENTAL_LESSONS_VI,
} from "@/content/learning/registry";
import { buildLocalizedLessonSummaries } from "@/content/learning/summary";

export const metadata: Metadata = {
  title: "Phòng Lab Tương tác",
  description:
    "Khám phá các phòng lab topology 3D và 96 bài lab mô phỏng tất định cho Backend Engineering và Hệ thống Phân tán.",
};

export default function LabsPage(): React.JSX.Element {
  const lessonSummaries = buildLocalizedLessonSummaries(
    PUBLISHED_FUNDAMENTAL_LESSONS_VI,
    PUBLISHED_FUNDAMENTAL_LESSONS,
  );

  return <LabsCatalogClient lessonSummaries={lessonSummaries} />;
}
