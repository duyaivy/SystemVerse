"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  GitCompare,
  Info,
  SearchX,
} from "lucide-react";
import type {
  CaseStudyCategory,
  CaseStudyDifficulty,
} from "@/content/schemas/caseStudy";
import {
  CASE_STUDY_CATEGORY_LABELS,
  type CaseStudyNavEntry,
} from "@/content/caseStudies/navIndex";
import { tBi } from "@/lib/i18n";
import { SearchInterface } from "@/components/layout/SearchInterface";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";
import {
  isCaseStudyCompleted,
  useCaseStudyProgressStore,
} from "@/stores/caseStudyProgressStore";

export interface CaseStudiesCatalogClientProps {
  readonly studies: ReadonlyArray<CaseStudyNavEntry>;
}

const CATEGORIES: ReadonlyArray<CaseStudyCategory | "all"> = [
  "all",
  "web-scale",
  "messaging-realtime",
  "commerce-fintech",
  "geo-logistics",
  "media-storage",
];

export function CaseStudiesCatalogClient({
  studies,
}: CaseStudiesCatalogClientProps): React.JSX.Element {
  const locale = useLocale();
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<CaseStudyCategory | "all">(
    "all",
  );
  const [difficulty, setDifficulty] = React.useState<CaseStudyDifficulty | "all">(
    "all",
  );

  const hydrated = useCaseStudyProgressStore((s) => s.hydrated);
  const studiesMap = useCaseStudyProgressStore((s) => s.studies);
  const hydrate = useCaseStudyProgressStore((s) => s.hydrate);

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  const completedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return studies.filter((s) => isCaseStudyCompleted(studiesMap[s.id])).length;
  }, [hydrated, studies, studiesMap]);

  const challengesPassedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return studies.filter((s) => studiesMap[s.id]?.challengePassed).length;
  }, [hydrated, studies, studiesMap]);

  const comparedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return studies.filter((s) => studiesMap[s.id]?.comparedArchitectures)
      .length;
  }, [hydrated, studies, studiesMap]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return studies.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (difficulty !== "all" && item.difficulty !== difficulty) return false;
      if (!q) return true;
      return (
        item.titleVi.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.subtitleVi.toLowerCase().includes(q) ||
        item.subtitleEn.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q)) ||
        String(item.number) === q
      );
    });
  }, [studies, query, category, difficulty]);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-accent" aria-hidden="true" />
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {tBi(
              locale,
              "12 Tình huống Thiết kế Hệ thống Thực tế (Case Studies)",
              "12 Real-World System Design Case Studies",
            )}
          </h1>
        </div>
        <p className="max-w-3xl text-xs text-muted-foreground sm:text-sm">
          {tBi(
            locale,
            "Kiến trúc tham chiếu mang tính giáo dục kèm ước tính dung lượng, mô phỏng 3D/2D tương tác, so sánh song song dưới cùng lưu lượng & seed, thử thách thiết kế đa giải pháp và quiz.",
            "Educational reference architectures featuring capacity estimation, interactive 3D/2D topologies, deterministic side-by-side comparison under identical traffic & seeds, multi-solution design challenges, and quizzes.",
          )}
        </p>
      </div>

      {/* Educational Disclaimer */}
      <div className="flex items-start gap-2 rounded-md border border-accent/30 bg-accent-muted/15 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>
          {tBi(
            locale,
            "Lưu ý học thuật: Đây là các kiến trúc tham chiếu mang tính giáo dục, không phải tuyên bố về kiến trúc nội bộ của bất kỳ công ty cụ thể nào. Chi phí USD/tháng được mô hình hóa phục vụ so sánh đánh đổi, không phải bảng giá cloud trực tiếp.",
            "Educational notice: These are educational reference architectures, not claims about the internal implementation of any named company. Monthly USD cost figures are modeled estimates for trade-off comparison, not live cloud pricing.",
          )}
        </span>
      </div>

      {/* Mastery Summary Card */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">
              {tBi(
                locale,
                `${studies.length} Case Studies · Tiến độ Hoàn thành`,
                `${studies.length} Case Studies · Completion Status`,
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {tBi(
                locale,
                `Đã hoàn thành thử thách: ${challengesPassedCount}/${studies.length} · Đã chạy so sánh: ${comparedCount}/${studies.length}`,
                `Challenges solved: ${challengesPassedCount}/${studies.length} · Comparisons run: ${comparedCount}/${studies.length}`,
              )}
            </p>
          </div>
          <div className="w-full space-y-1 sm:w-64">
            <div className="flex justify-between font-mono-tabular text-[11px]">
              <span className="text-muted-foreground">
                {tBi(locale, "Đã hoàn thành", "Completed")}
              </span>
              <span className="font-semibold text-foreground">
                {completedCount} / {studies.length}
              </span>
            </div>
            <Progress
              value={
                studies.length > 0
                  ? Math.round((completedCount / studies.length) * 100)
                  : 0
              }
              label={tBi(
                locale,
                "Tiến độ 12 Case Study",
                "12 Case Studies Mastery",
              )}
            />
          </div>
        </div>
      </Card>

      {/* Search & Filter Controls */}
      <div className="space-y-3">
        <SearchInterface
          query={query}
          onQueryChange={setQuery}
          difficultyFilter={difficulty}
          onDifficultyChange={setDifficulty}
          placeholder={tBi(
            locale,
            "Tìm kiếm case study (URL Shortener, Chat, Payment...)",
            "Search case studies (URL Shortener, Chat, Payment...)",
          )}
          resultCount={filtered.length}
        />

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                category === cat
                  ? "border-accent bg-accent-muted/30 text-accent"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {cat === "all"
                ? tBi(locale, "Tất cả lĩnh vực", "All Domains")
                : locale === "vi"
                  ? CASE_STUDY_CATEGORY_LABELS[cat].vi
                  : CASE_STUDY_CATEGORY_LABELS[cat].en}
            </button>
          ))}
        </div>
      </div>

      {/* Case Study Cards Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
          title={tBi(
            locale,
            "Không tìm thấy case study phù hợp",
            "No matching case studies",
          )}
          description={tBi(
            locale,
            "Thử xóa bộ lọc hoặc tìm kiếm với từ khóa khác.",
            "Try clearing filters or searching with a different keyword.",
          )}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((study) => {
            const entry = hydrated ? studiesMap[study.id] : undefined;
            const done = isCaseStudyCompleted(entry);
            const catLabel =
              locale === "vi"
                ? CASE_STUDY_CATEGORY_LABELS[study.category].vi
                : CASE_STUDY_CATEGORY_LABELS[study.category].en;

            return (
              <Link
                key={study.id}
                href={`/case-studies/${study.slug}`}
                className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-4 transition-colors hover:border-accent/60 hover:bg-surface-elevated/50"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="accent" className="font-mono-tabular text-[10px]">
                        #{String(study.number).padStart(2, "0")}
                      </Badge>
                      <Badge variant="muted" className="text-[10px]">
                        {catLabel}
                      </Badge>
                    </div>
                    <DifficultyBadge difficulty={study.difficulty} />
                  </div>

                  <h2 className="text-sm font-semibold text-foreground group-hover:text-accent">
                    {locale === "vi" ? study.titleVi : study.titleEn}
                  </h2>

                  <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                    {locale === "vi" ? study.subtitleVi : study.subtitleEn}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[11px]">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {study.estimatedMinutes}m
                    </span>
                    {entry?.comparedArchitectures && (
                      <span
                        className="inline-flex items-center gap-0.5 text-accent"
                        title={tBi(locale, "Đã so sánh", "Compared")}
                      >
                        <GitCompare className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                    {done && (
                      <Badge variant="success" className="gap-1 text-[10px]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {tBi(locale, "Hoàn thành", "Completed")}
                      </Badge>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 font-medium text-accent">
                    <span>{tBi(locale, "Khám phá", "Explore")}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
