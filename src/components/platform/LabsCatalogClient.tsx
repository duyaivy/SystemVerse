"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LabsFilterClient } from "@/components/shared/CatalogFilterClient";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { getLabs } from "@/content/fixtures/curriculumVi";
import type { LocalizedLessonCardSummary } from "@/content/learning/summary";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface LabsCatalogClientProps {
  readonly lessonSummaries: ReadonlyArray<LocalizedLessonCardSummary>;
}

export function LabsCatalogClient({
  lessonSummaries,
}: LabsCatalogClientProps): React.JSX.Element {
  const locale = useLocale();
  const labs = getLabs(locale);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          {tBi(locale, "Phòng Lab Topology Tương tác", "Interactive Topology Labs")}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            `Khởi chạy workspace topology 3D flagship hoặc truy cập trực tiếp bất kỳ bài nào trong ${lessonSummaries.length} Phòng Lab Hệ thống Tương tác.`,
            `Launch flagship 3D topology workspaces or jump directly into any of the ${lessonSummaries.length} Interactive Systems Labs.`,
          )}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {tBi(locale, "Workspace Topology Flagship", "Flagship Topology Workspaces")}
        </h2>
        <LabsFilterClient labs={labs} />
      </section>

      {lessonSummaries.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {tBi(
                locale,
                `Phòng Lab Chuyên đề (${lessonSummaries.length})`,
                `Fundamental Learning Labs (${lessonSummaries.length})`,
              )}
            </h2>
            <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
              {tBi(locale, "Lọc theo Chương trình học", "Filter in Curriculum")}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {lessonSummaries.map((lesson) => {
              const title = locale === "vi" ? lesson.titleVi : lesson.titleEn;
              const summary = locale === "vi" ? lesson.summaryVi : lesson.summaryEn;

              return (
                <Link
                  key={lesson.id}
                  href={`/labs/${lesson.slug}`}
                  className="group flex flex-col justify-between rounded-md border border-border bg-surface p-3.5 transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[10px] font-semibold text-accent">
                        #{String(lesson.number).padStart(2, "0")} ·{" "}
                        {lesson.visualizationKind === "des_topology"
                          ? "DES 3D"
                          : "Step Explorer"}
                      </span>
                      <DifficultyBadge difficulty={lesson.difficulty} />
                    </div>
                    <div className="text-xs font-semibold text-foreground group-hover:text-accent">
                      {title}
                    </div>
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">{summary}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-end text-[11px] font-medium text-accent">
                    {tBi(locale, "Mở Lab", "Launch Lab")} <ArrowRight className="ml-1 h-3 w-3" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
