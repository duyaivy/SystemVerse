import type { Metadata } from "next";
import { InterviewCatalogClient } from "@/components/interview/InterviewCatalogClient";

export const metadata: Metadata = {
  title: "Luyện Phỏng vấn System Design (20 Đề bài)",
  description:
    "20 bài luyện phỏng vấn System Design từ Cơ bản đến Nâng cao kèm workspace ước lượng tải, editor topology và rubric minh bạch.",
};

export default function InterviewPage(): React.JSX.Element {
  return <InterviewCatalogClient />;
}
