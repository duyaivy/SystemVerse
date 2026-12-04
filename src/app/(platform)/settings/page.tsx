import type { Metadata } from "next";
import { SettingsViewClient } from "@/components/platform/PlatformViewsClient";

export const metadata: Metadata = {
  title: "Cài đặt & Trạng thái Nền tảng",
  description:
    "Cấu hình giao diện, ngôn ngữ hiển thị, tùy chọn xem trước và kiểm tra trạng thái các phân hệ của SystemVerse.",
};

export default function SettingsPage(): React.JSX.Element {
  return <SettingsViewClient />;
}
