import type { Metadata } from "next";
import { LandingPageClient } from "@/components/marketing/LandingPageClient";

export const metadata: Metadata = {
  title: "SystemVerse — Học Hệ Thống. Xây Hệ Thống. Phá Hệ Thống.",
  description:
    "Nền tảng kỹ thuật 3D tương tác giúp làm chủ Backend Engineering, System Design và Distributed Systems qua 96 bài lab mô phỏng tất định.",
};

export default function LandingPage(): React.JSX.Element {
  return <LandingPageClient />;
}
