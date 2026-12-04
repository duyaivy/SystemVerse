import type { Metadata } from "next";
import { InterviewViewClient } from "@/components/platform/PlatformViewsClient";

export const metadata: Metadata = {
  title: "Luyện Phỏng vấn System Design",
  description:
    "Bộ đề phỏng vấn kiến trúc từ Mid đến Staff kèm trọng tâm đánh giá và sandbox thực hành.",
};

export default function InterviewPage(): React.JSX.Element {
  return <InterviewViewClient />;
}
