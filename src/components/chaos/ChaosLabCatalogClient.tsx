"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CHAOS_SCENARIO_NAV_INDEX } from "@/content/chaos/navIndex";
import type { ChaosFaultCategory } from "@/engine/chaos/chaosRunner";
import { CHAOS_FAULT_CATALOG } from "@/lib/chaos/faultCatalog";
import { tBi, type Locale } from "@/lib/i18n";
import {
  isChaosScenarioCompleted,
  useChaosProgressStore,
} from "@/stores/chaosProgressStore";
import { useLocale } from "@/stores/localeStore";

function getSeverityMeta(
  severity: "medium" | "high" | "critical",
  locale: Locale,
): { readonly variant: "warning" | "danger"; readonly label: string } {
  switch (severity) {
    case "critical":
      return {
        variant: "danger",
        label: tBi(locale, "Nghiêm trọng", "Critical"),
      };
    case "high":
      return {
        variant: "warning",
        label: tBi(locale, "Mức Cao", "High"),
      };
    case "medium":
      return {
        variant: "warning",
        label: tBi(locale, "Trung bình", "Medium"),
      };
  }
}

export function ChaosLabCatalogClient(): React.JSX.Element {
  const locale = useLocale();
  const hydrated = useChaosProgressStore((s) => s.hydrated);
  const progressMap = useChaosProgressStore((s) => s.scenarios);
  const hydrate = useChaosProgressStore((s) => s.hydrate);

  const [selectedFault, setSelectedFault] = React.useState<
    ChaosFaultCategory | "all"
  >("all");
  const [selectedDifficulty, setSelectedDifficulty] = React.useState<
    "all" | "beginner" | "intermediate" | "advanced"
  >("all");
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  const completedCount = React.useMemo(() => {
    if (!hydrated) return 0;
    return CHAOS_SCENARIO_NAV_INDEX.filter((s) =>
      isChaosScenarioCompleted(progressMap[s.id]),
    ).length;
  }, [hydrated, progressMap]);

  const filteredScenarios = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHAOS_SCENARIO_NAV_INDEX.filter((item) => {
      if (
        selectedFault !== "all" &&
        item.primaryFaultType !== selectedFault &&
        !item.faultTypesCovered.includes(selectedFault)
      ) {
        return false;
      }
      if (
        selectedDifficulty !== "all" &&
        item.difficulty !== selectedDifficulty
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.titleVi.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.subtitleVi.toLowerCase().includes(q) ||
        item.subtitleEn.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, selectedDifficulty, selectedFault]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="warning">
              {tBi(locale, "17 Loại Tiêm Lỗi · 12 Kịch bản", "17 Fault Types · 12 Scenarios")}
            </Badge>
            <Badge variant="muted">
              {tBi(
                locale,
                `Hoàn thành: ${completedCount}/12`,
                `Completed: ${completedCount}/12`,
              )}
            </Badge>
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">
            {tBi(
              locale,
              "Phòng thí nghiệm Chaos Engineering",
              "Chaos Engineering Lab",
            )}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {tBi(
              locale,
              "Thực hành quy trình 8 bước: Định nghĩa steady-state, chạy baseline, tiêm lỗi có kiểm soát, phân tích nguyên nhân gốc, gia cố kiến trúc, chạy lại cùng giả định và replay tất định.",
              "Practice the 8-step chaos workflow: define steady state, run baseline, inject controlled faults, diagnose root cause, harden topology, re-run identically, and verify deterministic replay.",
            )}
          </p>
        </div>
      </div>

      {/* Strict Simulation Safety Notice */}
      <Card className="border-success/30 bg-success/5">
        <CardContent className="flex items-start gap-3 p-3.5 text-xs">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-success"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <div className="font-semibold text-foreground">
              {tBi(
                locale,
                "Cô lập An toàn 100% Trong Bộ nhớ (Mô phỏng Tất định)",
                "100% In-Memory Simulation Isolation (Zero Real Targets)",
              )}
            </div>
            <p className="text-muted-foreground">
              {tBi(
                locale,
                "Mọi lỗi tiêm vào (sập node, phân mảnh mạng, lag replica, xóa cache, bão retry, mất vùng...) chỉ tác động lên mô hình DES thuần TypeScript trong bộ nhớ trình duyệt — không bao giờ chạm tới máy chủ host, cơ sở dữ liệu thật hay dịch vụ ngoài.",
                "All injected faults (node crashes, network partitions, replica lag, cache flushes, retry storms, regional outages) act strictly on the pure TypeScript in-memory DES model — never targeting real hosts, databases, or external networks.",
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Filters + 17-Fault Capability Matrix */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">
            {tBi(
              locale,
              "Bộ lọc 17 Chế độ Tiêm Lỗi & Độ khó",
              "17 Fault-Injection Capability Filter",
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            {tBi(
              locale,
              "Chọn bất kỳ chế độ lỗi nào để lọc kịch bản diễn tập dẫn hướng tương ứng.",
              "Select any supported fault mode to filter matching guided incident scenarios.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tBi(
                  locale,
                  "Tìm kịch bản chaos (vd: partition, retry, cache, lag...)",
                  "Search chaos scenarios (e.g., partition, retry, cache, lag...)",
                )}
                className="pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["all", "beginner", "intermediate", "advanced"] as const).map(
                (diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setSelectedDifficulty(diff)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedDifficulty === diff
                        ? "border-accent bg-accent/15 text-accent"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {diff === "all"
                      ? tBi(locale, "Mọi cấp độ", "All Levels")
                      : diff === "beginner"
                        ? tBi(locale, "Cơ bản", "Beginner")
                        : diff === "intermediate"
                          ? tBi(locale, "Trung cấp", "Intermediate")
                          : tBi(locale, "Nâng cao", "Advanced")}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFault("all")}
              className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                selectedFault === "all"
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {tBi(locale, "Tất cả 17 loại lỗi", "All 17 Fault Modes")}
            </button>
            {CHAOS_FAULT_CATALOG.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() => setSelectedFault(item.category)}
                title={locale === "vi" ? item.descriptionVi : item.descriptionEn}
                className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                  selectedFault === item.category
                    ? "border-warning bg-warning/20 text-warning"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {locale === "vi" ? item.labelVi : item.labelEn}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 12 Guided Incident Scenario Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredScenarios.map((scenario) => {
          const sev = getSeverityMeta(scenario.severity, locale);
          const entry = hydrated ? progressMap[scenario.id] : undefined;
          const completed = isChaosScenarioCompleted(entry);

          return (
            <Card
              key={scenario.id}
              className="flex flex-col justify-between transition-colors hover:border-border-strong"
            >
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tabular rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      #{String(scenario.number).padStart(2, "0")}
                    </span>
                    <Badge variant={sev.variant}>{sev.label}</Badge>
                    <DifficultyBadge difficulty={scenario.difficulty} />
                  </div>
                  {completed && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {tBi(locale, "Đã vượt qua", "Hardened")}
                    </span>
                  )}
                </div>

                <CardTitle className="flex items-start gap-2 text-sm leading-snug">
                  <Flame
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <span>
                    {locale === "vi" ? scenario.titleVi : scenario.titleEn}
                  </span>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {locale === "vi" ? scenario.subtitleVi : scenario.subtitleEn}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {scenario.faultTypesCovered.map((ft) => {
                      const meta = CHAOS_FAULT_CATALOG.find(
                        (c) => c.category === ft,
                      );
                      return (
                        <span
                          key={ft}
                          className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-mono-tabular text-muted-foreground"
                        >
                          {meta
                            ? locale === "vi"
                              ? meta.labelVi
                              : meta.labelEn
                            : ft}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <ShieldAlert className="h-3 w-3 text-warning" aria-hidden="true" />
                      {tBi(locale, "8 bước Chaos", "8-Step Chaos")}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {scenario.estimatedMinutes}m
                    </span>
                  </div>

                  <Link
                    href={`/chaos/${scenario.slug}`}
                    className="inline-flex h-8 w-full items-center justify-between rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
                  >
                    <span>
                      {tBi(
                        locale,
                        "Mở Phòng diễn tập Chaos",
                        "Launch Chaos Scenario",
                      )}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
