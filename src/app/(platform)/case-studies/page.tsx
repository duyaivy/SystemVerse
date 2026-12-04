import type { Metadata } from "next";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { CaseStudiesCatalogClient } from "@/components/caseStudies/CaseStudiesCatalogClient";

export const metadata: Metadata = {
  title: "12 Tình huống Thiết kế Hệ thống (Case Studies)",
  description:
    "Khám phá 12 kiến trúc tham chiếu thực tế kèm ước tính dung lượng, mô phỏng 3D/2D, chế độ so sánh song song, thử thách thiết kế và quiz.",
};

export default function CaseStudiesPage(): React.JSX.Element {
  return <CaseStudiesCatalogClient studies={CASE_STUDY_NAV_INDEX} />;
}
