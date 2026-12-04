"use client";

import * as React from "react";
import {
  DollarSign,
  GitCompare,
  Info,
  Play,
} from "lucide-react";
import type {
  ArchitectureVariant,
  CaseStudyFailureScenario,
  TrafficProfile,
} from "@/content/schemas/caseStudy";
import { tBi } from "@/lib/i18n";
import {
  runCaseStudyComparison,
  type CaseStudyComparisonReport,
  type CaseStudySimTimePoint,
} from "@/lib/caseStudies/simulator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/stores/localeStore";
import { useCaseStudyProgressStore } from "@/stores/caseStudyProgressStore";

export interface CaseStudyComparisonPanelProps {
  readonly caseStudyId: string;
  readonly variants: ReadonlyArray<ArchitectureVariant>;
  readonly defaultTraffic: TrafficProfile;
  readonly defaultSeed: number;
  readonly defaultDurationMs: number;
  readonly failureScenarios: ReadonlyArray<CaseStudyFailureScenario>;
}

function buildPolyline(
  values: ReadonlyArray<number>,
  width: number,
  height: number,
  maxVal: number,
): string {
  if (values.length === 0) return "";
  const pad = 6;
  const usableW = Math.max(1, width - pad * 2);
  const usableH = Math.max(1, height - pad * 2);
  const denom = Math.max(1e-6, maxVal);
  return values
    .map((val, idx) => {
      const x =
        values.length === 1
          ? pad + usableW / 2
          : pad + (idx / (values.length - 1)) * usableW;
      const norm = Math.max(0, Math.min(1, val / denom));
      const y = pad + (1 - norm) * usableH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function DualLineChart({
  title,
  unit,
  seriesA,
  seriesB,
  labelA,
  labelB,
  extractor,
}: {
  readonly title: string;
  readonly unit: string;
  readonly seriesA: ReadonlyArray<CaseStudySimTimePoint>;
  readonly seriesB: ReadonlyArray<CaseStudySimTimePoint>;
  readonly labelA: string;
  readonly labelB: string;
  readonly extractor: (pt: CaseStudySimTimePoint) => number;
}): React.JSX.Element {
  const valsA = seriesA.map(extractor);
  const valsB = seriesB.map(extractor);
  const maxVal = Math.max(1, ...valsA, ...valsB) * 1.1;
  const width = 320;
  const height = 88;
  const polyA = buildPolyline(valsA, width, height, maxVal);
  const polyB = buildPolyline(valsB, width, height, maxVal);

  return (
    <div className="rounded-md border border-border bg-surface-elevated/40 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{title}</span>
        <span className="font-mono-tabular text-[10px] text-muted-foreground">
          max {maxVal.toFixed(1)} {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-20 w-full overflow-visible"
        role="img"
        aria-label={title}
      >
        <line
          x1={6}
          y1={height - 6}
          x2={width - 6}
          y2={height - 6}
          stroke="currentColor"
          strokeOpacity={0.15}
        />
        {polyA && (
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={2}
            points={polyA}
          />
        )}
        {polyB && (
          <polyline
            fill="none"
            stroke="#22c55e"
            strokeWidth={2}
            strokeDasharray="4 2"
            points={polyB}
          />
        )}
      </svg>
      <div className="mt-1.5 flex items-center gap-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#38bdf8]" />
          {labelA}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#22c55e]" />
          {labelB}
        </span>
      </div>
    </div>
  );
}

export function CaseStudyComparisonPanel({
  caseStudyId,
  variants,
  defaultTraffic,
  defaultSeed,
  defaultDurationMs,
  failureScenarios,
}: CaseStudyComparisonPanelProps): React.JSX.Element {
  const locale = useLocale();
  const markCompared = useCaseStudyProgressStore((s) => s.markCompared);

  const [variantAId, setVariantAId] = React.useState<string>(
    variants[0]?.id ?? "baseline",
  );
  const [variantBId, setVariantBId] = React.useState<string>(
    variants[1]?.id ?? variants[0]?.id ?? "scaled",
  );
  const [rps, setRps] = React.useState<number>(defaultTraffic.rps);
  const [arrivalKind, setArrivalKind] = React.useState<
    TrafficProfile["arrivalKind"]
  >(defaultTraffic.arrivalKind);
  const [seed, setSeed] = React.useState<number>(defaultSeed);
  const [durationMs, setDurationMs] = React.useState<number>(defaultDurationMs);
  const [scenarioId, setScenarioId] = React.useState<string>(
    failureScenarios[0]?.id ?? "none",
  );

  const [result, setResult] = React.useState<CaseStudyComparisonReport | null>(
    null,
  );

  const runComparison = React.useCallback(() => {
    const varA = variants.find((v) => v.id === variantAId) ?? variants[0]!;
    const varB = variants.find((v) => v.id === variantBId) ?? variants[1] ?? variants[0]!;
    const scenario = failureScenarios.find((s) => s.id === scenarioId);

    const profile: TrafficProfile = {
      arrivalKind,
      rps,
      burstRps: arrivalKind === "burst" ? Math.round(rps * 2.4) : defaultTraffic.burstRps,
      burstEveryMs: defaultTraffic.burstEveryMs ?? 1500,
      burstDurationMs: defaultTraffic.burstDurationMs ?? 600,
      requestTimeoutMs: defaultTraffic.requestTimeoutMs ?? 4000,
    };

    const report = runCaseStudyComparison(varA, varB, {
      seed,
      durationMs,
      trafficProfile: profile,
      faultRules: scenario?.faults,
    });
    setResult(report);
    markCompared(caseStudyId);
  }, [
    variants,
    variantAId,
    variantBId,
    failureScenarios,
    scenarioId,
    arrivalKind,
    rps,
    defaultTraffic,
    seed,
    durationMs,
    markCompared,
    caseStudyId,
  ]);

  React.useEffect(() => {
    runComparison();
    // Run initial deterministic comparison on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseStudyId]);

  const formatDelta = (
    val: number,
    unit: string,
    lowerIsBetter = false,
  ): React.JSX.Element => {
    const rounded = Math.abs(val) < 0.05 ? 0 : val;
    const sign = rounded > 0 ? "+" : "";
    const improved = lowerIsBetter ? rounded < 0 : rounded > 0;
    const toneClass =
      rounded === 0
        ? "text-muted-foreground"
        : improved
          ? "text-success"
          : "text-warning";
    return (
      <span className={`font-mono-tabular text-xs font-semibold ${toneClass}`}>
        {sign}
        {rounded.toFixed(1)} {unit}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <GitCompare className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    "Chế độ So sánh Kiến trúc Song song (Cùng Lưu lượng & Seed)",
                    "Side-by-Side Architecture Comparison (Identical Traffic & Seed)",
                  )}
                </span>
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {tBi(
                  locale,
                  "Chạy hai biến thể kiến trúc dưới cùng giả định tải, hạt giống ngẫu nhiên (PRNG seed) và kịch bản lỗi để đánh giá công bằng các đánh đổi.",
                  "Executes two architecture variants under identical arrival profiles, PRNG seed, and fault schedules for fair trade-off analysis.",
                )}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={runComparison}
              className="h-8 gap-1.5 text-xs"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {tBi(locale, "Chạy So sánh Xác định", "Run Deterministic Comparison")}
              </span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Controls */}
          <div className="grid grid-cols-1 gap-3 rounded-md border border-border bg-surface-elevated/40 p-3 md:grid-cols-3 lg:grid-cols-6">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">
                {tBi(locale, "Kiến trúc A", "Architecture A")}
              </span>
              <select
                value={variantAId}
                onChange={(e) => setVariantAId(e.target.value)}
                aria-label={tBi(locale, "Chọn kiến trúc A", "Select Architecture A")}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground"
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {locale === "vi" ? v.name.vi : v.name.en}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">
                {tBi(locale, "Kiến trúc B", "Architecture B")}
              </span>
              <select
                value={variantBId}
                onChange={(e) => setVariantBId(e.target.value)}
                aria-label={tBi(locale, "Chọn kiến trúc B", "Select Architecture B")}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground"
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {locale === "vi" ? v.name.vi : v.name.en}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">
                {tBi(locale, "Lưu lượng (RPS)", "Traffic (RPS)")}: {rps}
              </span>
              <input
                type="range"
                min={30}
                max={320}
                step={10}
                value={rps}
                onChange={(e) => setRps(Number(e.target.value))}
                className="h-8 w-full accent-accent"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">
                {tBi(locale, "Dạng lưu lượng", "Arrival Pattern")}
              </span>
              <select
                value={arrivalKind}
                onChange={(e) =>
                  setArrivalKind(e.target.value as TrafficProfile["arrivalKind"])
                }
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground"
              >
                <option value="poisson">Poisson</option>
                <option value="constant">Constant</option>
                <option value="burst">Burst (Spike)</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">
                {tBi(locale, "Kịch bản lỗi", "Failure Scenario")}
              </span>
              <select
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value)}
                aria-label={tBi(locale, "Chọn kịch bản lỗi", "Select Failure Scenario")}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs text-foreground"
              >
                <option value="none">
                  {tBi(locale, "Không tiêm lỗi (Bình thường)", "No Faults (Steady State)")}
                </option>
                {failureScenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {locale === "vi" ? sc.title.vi : sc.title.en}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Seed</span>
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value) || 4201)}
                  className="h-8 w-full rounded border border-border bg-background px-2 font-mono-tabular text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">
                  {tBi(locale, "Cửa sổ", "Window")}
                </span>
                <select
                  value={durationMs}
                  onChange={(e) => setDurationMs(Number(e.target.value))}
                  className="h-8 w-full rounded border border-border bg-background px-1.5 font-mono-tabular text-xs text-foreground"
                >
                  <option value={3000}>3s</option>
                  <option value={4500}>4.5s</option>
                  <option value={6000}>6s</option>
                </select>
              </label>
            </div>
          </div>

          {/* Results Table covering all 7 required dimensions */}
          {result && (
            <>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-surface-elevated/60 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">
                        {tBi(locale, "Chỉ số so sánh", "Comparison Dimension")}
                      </th>
                      <th className="px-3 py-2 text-[#38bdf8]">
                        A:{" "}
                        {locale === "vi"
                          ? result.variantA.name.vi
                          : result.variantA.name.en}
                      </th>
                      <th className="px-3 py-2 text-[#22c55e]">
                        B:{" "}
                        {locale === "vi"
                          ? result.variantB.name.vi
                          : result.variantB.name.en}
                      </th>
                      <th className="px-3 py-2">
                        {tBi(locale, "Chênh lệch (B - A)", "Delta (B - A)")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono-tabular">
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(locale, "1. Thông lượng (Throughput)", "1. Throughput")}
                      </td>
                      <td className="px-3 py-2">
                        {result.reportA.throughput.completedRps.toFixed(1)} rps (
                        {result.reportA.throughput.successfulRequests} ok)
                      </td>
                      <td className="px-3 py-2">
                        {result.reportB.throughput.completedRps.toFixed(1)} rps (
                        {result.reportB.throughput.successfulRequests} ok)
                      </td>
                      <td className="px-3 py-2">
                        {formatDelta(result.deltas.completedRpsDelta, "rps")}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(locale, "2. Độ trễ p50 / p95 / p99", "2. Latency (p50 / p95 / p99)")}
                      </td>
                      <td className="px-3 py-2">
                        {result.reportA.latency.p50LatencyMs.toFixed(1)} /{" "}
                        {result.reportA.latency.p95LatencyMs.toFixed(1)} /{" "}
                        {result.reportA.latency.p99LatencyMs.toFixed(1)} ms
                      </td>
                      <td className="px-3 py-2">
                        {result.reportB.latency.p50LatencyMs.toFixed(1)} /{" "}
                        {result.reportB.latency.p95LatencyMs.toFixed(1)} /{" "}
                        {result.reportB.latency.p99LatencyMs.toFixed(1)} ms
                      </td>
                      <td className="px-3 py-2">
                        p95: {formatDelta(result.deltas.p95LatencyDeltaMs, "ms", true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(locale, "3. Tỷ lệ lỗi (Error Rate)", "3. Error Rate")}
                      </td>
                      <td className="px-3 py-2">
                        {(result.reportA.errors.errorRate * 100).toFixed(2)}% (
                        {result.reportA.errors.failedRequests +
                          result.reportA.errors.rejectedRequests +
                          result.reportA.errors.timeoutCount}
                        )
                      </td>
                      <td className="px-3 py-2">
                        {(result.reportB.errors.errorRate * 100).toFixed(2)}% (
                        {result.reportB.errors.failedRequests +
                          result.reportB.errors.rejectedRequests +
                          result.reportB.errors.timeoutCount}
                        )
                      </td>
                      <td className="px-3 py-2">
                        {formatDelta(result.deltas.errorRateDeltaPct, "%", true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(locale, "4. Độ sâu hàng đợi đỉnh", "4. Queue Depth (Peak / Final)")}
                      </td>
                      <td className="px-3 py-2">
                        {result.reportA.queue.peakQueueDepth} /{" "}
                        {result.reportA.queue.finalQueueDepth}
                      </td>
                      <td className="px-3 py-2">
                        {result.reportB.queue.peakQueueDepth} /{" "}
                        {result.reportB.queue.finalQueueDepth}
                      </td>
                      <td className="px-3 py-2">
                        {formatDelta(result.deltas.peakQueueDepthDelta, "req", true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(
                          locale,
                          "5. Khả dụng khi có lỗi mô phỏng",
                          "5. Availability During Modeled Failures",
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {result.reportA.availability.failureWindowAvailabilityPct.toFixed(1)}%
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          ({tBi(locale, "toàn phiên", "overall")}:{" "}
                          {result.reportA.availability.overallAvailabilityPct.toFixed(1)}%)
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {result.reportB.availability.failureWindowAvailabilityPct.toFixed(1)}%
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          ({tBi(locale, "toàn phiên", "overall")}:{" "}
                          {result.reportB.availability.overallAvailabilityPct.toFixed(1)}%)
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {formatDelta(result.deltas.failureAvailabilityDeltaPct, "%")}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(
                          locale,
                          "6. Mức sử dụng tài nguyên (Đỉnh / TB)",
                          "6. Resource Utilization (Peak / Mean)",
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {(result.reportA.utilization.peakNodeUtilization * 100).toFixed(0)}% /{" "}
                        {(result.reportA.utilization.meanNodeUtilization * 100).toFixed(0)}%
                        {result.reportA.utilization.bottleneckNodeLabel && (
                          <div className="font-sans text-[10px] text-muted-foreground">
                            {result.reportA.utilization.bottleneckNodeLabel}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {(result.reportB.utilization.peakNodeUtilization * 100).toFixed(0)}% /{" "}
                        {(result.reportB.utilization.meanNodeUtilization * 100).toFixed(0)}%
                        {result.reportB.utilization.bottleneckNodeLabel && (
                          <div className="font-sans text-[10px] text-muted-foreground">
                            {result.reportB.utilization.bottleneckNodeLabel}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {formatDelta(result.deltas.peakUtilizationDeltaPct, "%", true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {tBi(
                          locale,
                          "7. Chi phí hạ tầng mô hình hóa (USD/tháng)",
                          "7. Modeled Infrastructure Cost (USD/month)",
                        )}
                      </td>
                      <td className="px-3 py-2">
                        ${result.reportA.modeledCost.monthlyUsd} USD/mo
                      </td>
                      <td className="px-3 py-2">
                        ${result.reportB.modeledCost.monthlyUsd} USD/mo
                      </td>
                      <td className="px-3 py-2">
                        {formatDelta(result.deltas.monthlyCostDeltaUsd, "USD", true)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Time-Series Comparison Charts */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <DualLineChart
                  title={tBi(locale, "Độ trễ p95 theo thời gian", "p95 Latency Over Time")}
                  unit="ms"
                  seriesA={result.reportA.timeSeries}
                  seriesB={result.reportB.timeSeries}
                  labelA={locale === "vi" ? result.variantA.name.vi : result.variantA.name.en}
                  labelB={locale === "vi" ? result.variantB.name.vi : result.variantB.name.en}
                  extractor={(p) => p.p95LatencyMs}
                />
                <DualLineChart
                  title={tBi(locale, "Thông lượng hoàn thành", "Completed RPS")}
                  unit="rps"
                  seriesA={result.reportA.timeSeries}
                  seriesB={result.reportB.timeSeries}
                  labelA={locale === "vi" ? result.variantA.name.vi : result.variantA.name.en}
                  labelB={locale === "vi" ? result.variantB.name.vi : result.variantB.name.en}
                  extractor={(p) => p.completedRps}
                />
                <DualLineChart
                  title={tBi(locale, "Độ sâu hàng đợi", "Queue Depth")}
                  unit="req"
                  seriesA={result.reportA.timeSeries}
                  seriesB={result.reportB.timeSeries}
                  labelA={locale === "vi" ? result.variantA.name.vi : result.variantA.name.en}
                  labelB={locale === "vi" ? result.variantB.name.vi : result.variantB.name.en}
                  extractor={(p) => p.queueDepth}
                />
              </div>

              {/* Explicit Modeled Cost Disclaimer & Unit Assumptions */}
              <div className="rounded-md border border-warning/30 bg-warning/5 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-warning">
                  <DollarSign className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {tBi(
                      locale,
                      "Giả định & Miễn trừ Chi phí Hạ tầng (USD/tháng)",
                      "Modeled Cost Assumptions & Pricing Disclaimer (USD/month)",
                    )}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  {locale === "vi"
                    ? result.reportA.modeledCost.unitAssumptionsVi
                    : result.reportA.modeledCost.unitAssumptionsEn}
                </p>
                <p className="mt-1 font-medium text-foreground">
                  {locale === "vi"
                    ? result.reportA.modeledCost.disclaimerVi
                    : result.reportA.modeledCost.disclaimerEn}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Variant Trade-Off Summaries */}
      {result && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[result.variantA, result.variantB].map((variant, idx) => (
            <Card key={`${variant.id}-${idx}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-xs font-semibold">
                    {idx === 0 ? "A" : "B"}:{" "}
                    {locale === "vi" ? variant.name.vi : variant.name.en}
                  </CardTitle>
                  <Badge variant="muted" className="text-[10px]">
                    {variant.kind}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-muted-foreground">
                <p>
                  {locale === "vi"
                    ? variant.tradeOffSummary.vi
                    : variant.tradeOffSummary.en}
                </p>
                <div className="flex items-start gap-1.5 text-[11px]">
                  <Info className="mt-0.5 h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                  <span>
                    {tBi(
                      locale,
                      "Không có kiến trúc nào tối ưu tuyệt đối cho mọi ngữ cảnh — hãy đối chiếu chi phí vận hành với mục tiêu SLA.",
                      "No single architecture is universally optimal — balance operational complexity and modeled USD cost against your target SLA.",
                    )}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
