import type { Metadata } from "next";
import { ChallengesViewClient } from "@/components/platform/PlatformViewsClient";

export const metadata: Metadata = {
  title: "Thử thách Kiến trúc",
  description:
    "Các bài tập thiết kế hệ thống ràng buộc SLA và kiểm soát lưu lượng thực tế.",
};

export default function ChallengesPage(): React.JSX.Element {
  return <ChallengesViewClient />;
}
