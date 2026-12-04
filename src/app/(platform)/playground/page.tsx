import type { Metadata } from "next";
import { PlaygroundViewClient } from "@/components/platform/PlatformViewsClient";

export const metadata: Metadata = {
  title: "Playground Kiến trúc",
  description:
    "Thử nghiệm các cấu hình topology hệ thống mẫu trong không gian tương tác.",
};

export default function PlaygroundPage(): React.JSX.Element {
  return <PlaygroundViewClient />;
}
