import type { Metadata } from "next";
import { ChaosViewClient } from "@/components/platform/PlatformViewsClient";

export const metadata: Metadata = {
  title: "Diễn tập Lỗi Chaos Lab",
  description:
    "Tiêm phân mảnh mạng, đột biến độ trễ và xóa cache để kiểm chứng khả năng chịu lỗi của hệ thống.",
};

export default function ChaosPage(): React.JSX.Element {
  return <ChaosViewClient />;
}
