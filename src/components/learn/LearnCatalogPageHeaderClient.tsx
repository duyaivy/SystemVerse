"use client";

import * as React from "react";
import { TrackNavigation } from "@/components/shared/TrackNavigation";
import { getTracks } from "@/content/fixtures/curriculumVi";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface LearnCatalogPageHeaderClientProps {
  readonly section: "header" | "roadmap";
}

export function LearnCatalogPageHeaderClient({
  section,
}: LearnCatalogPageHeaderClientProps): React.JSX.Element {
  const locale = useLocale();

  if (section === "header") {
    return (
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          {tBi(
            locale,
            "Chương trình học & 96 Phòng Lab Hệ thống",
            "Curriculum & Fundamental Systems Labs",
          )}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Chương trình đào tạo Kỹ thuật Backend & Hệ thống Phân tán được chuẩn hóa bằng Zod schema, mô phỏng DES tất định và các trình trực quan giao thức chuyên sâu.",
            "Interactive backend engineering & distributed systems curriculum backed by Zod-validated schemas, deterministic DES simulations, and specialized protocol explorers.",
          )}
        </p>
      </div>
    );
  }

  const tracks = getTracks(locale);

  return (
    <section className="space-y-3 border-t border-border pt-6">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {tBi(
            locale,
            "Lộ trình 8 Track Chính Toàn Nền tảng (Mục tiêu: 96 Labs)",
            "Master 8-Track Platform Roadmap (Target: 96 Labs)",
          )}
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {tBi(
            locale,
            "Các bài xem trước flagship bổ sung và nhóm chủ đề nâng cao.",
            "Additional flagship previews & upcoming advanced distributed tracks.",
          )}
        </p>
      </div>
      <TrackNavigation tracks={tracks} orientation="horizontal" />
    </section>
  );
}
