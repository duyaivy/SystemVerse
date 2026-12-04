import type { Metadata } from "next";
import { DashboardClient } from "@/components/platform/DashboardClient";
import { PUBLISHED_FUNDAMENTAL_LESSONS } from "@/content/learning/registry";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";

export const metadata: Metadata = {
  title: "Tổng quan Kỹ thuật",
  description:
    "Theo dõi tiến độ 96 bài lab, mở lại các bài lab topology tương tác và diễn tập tiêm lỗi.",
};

export default function DashboardPage(): React.JSX.Element {
  const lessonIds = PUBLISHED_FUNDAMENTAL_LESSONS.map((l) => l.id);

  return (
    <DashboardClient
      lessonIds={lessonIds}
      fundamentalTrackCount={FUNDAMENTAL_TRACKS.length}
    />
  );
}
