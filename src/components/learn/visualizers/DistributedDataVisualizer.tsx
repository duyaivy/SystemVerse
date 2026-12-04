"use client";

import * as React from "react";
import {
  AlertTriangle,
  Database,
  Lock,
  Network,
  RotateCcw,
  Server,
  ShieldCheck,
  Skull,
  Unlock,
} from "lucide-react";
import {
  QuorumSystemModel,
  ReplicationClusterModel,
  ShardRouterModel,
  TwoPhaseCommitModel,
  evaluateCapPacelcScenario,
  type PartitionStrategy,
  type ReplicationMode,
  type TwoPhaseCommitPhase,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DistributedDataVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

type ReplicationWriteResult = ReturnType<ReplicationClusterModel["write"]>;
type ReplicationReadResult = ReturnType<ReplicationClusterModel["read"]>;

interface ChallengeBannerProps {
  readonly passed: boolean;
  readonly passedTitle: string;
  readonly pendingTitle: string;
  readonly instructions: string;
}

function ChallengeBanner({
  passed,
  passedTitle,
  pendingTitle,
  instructions,
}: ChallengeBannerProps): React.JSX.Element {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded border px-3 py-2 text-xs",
        passed
          ? "border-success/40 bg-success-muted/15 text-foreground"
          : "border-border bg-background/60 text-muted-foreground",
      )}
    >
      {passed ? (
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      )}
      <div>
        <div className="font-medium text-foreground">
          {passed ? passedTitle : pendingTitle}
        </div>
        <p className="text-[11px]">{instructions}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Database Sharding Visualizer
// ---------------------------------------------------------------------------

const UNIFORM_TENANT_KEYS: ReadonlyArray<string> = Array.from(
  { length: 48 },
  (_, index) => `tenant-${String(index + 1).padStart(2, "0")}`,
);

const CELEBRITY_SKEWED_KEYS: ReadonlyArray<string> = [
  ...Array.from({ length: 28 }, () => "celebrity-vip-001"),
  "tenant-02",
  "tenant-05",
  "tenant-09",
  "tenant-14",
];

function DatabaseShardingPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [shardCount, setShardCount] = React.useState<2 | 3 | 4 | 6>(2);
  const [workloadSkew, setWorkloadSkew] = React.useState<"uniform" | "celebrity">("celebrity");
  const [queryPattern, setQueryPattern] = React.useState<"point_by_shard_key" | "scatter_gather">(
    "scatter_gather",
  );

  const router = React.useMemo(() => new ShardRouterModel(), []);

  const routingResult = React.useMemo(() => {
    const keys = workloadSkew === "uniform" ? UNIFORM_TENANT_KEYS : CELEBRITY_SKEWED_KEYS;
    return router.routeKeys(keys, shardCount, "hash", { queryKind: queryPattern });
  }, [router, workloadSkew, shardCount, queryPattern]);

  const challengeMetNow =
    shardCount >= 4 &&
    queryPattern === "point_by_shard_key" &&
    routingResult.crossShardQueryCost === 1 &&
    workloadSkew === "uniform" &&
    routingResult.skewRatio < 2;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const maxBucketCount = Math.max(
    1,
    ...routingResult.shardBuckets.map((bucket) => bucket.keyCount),
  );

  const localizedExplanation = tBi(
    locale,
    routingResult.skewRatio >= 2
      ? `Phát hiện lệch tải (skewRatio=${routingResult.skewRatio.toFixed(2)}x) dồn về ${routingResult.hotShardId ?? "một shard"} vì hot key hash về cùng một shard. Chi phí truy vấn chạm ${routingResult.crossShardQueryCost}/${routingResult.shardCount} shard.`
      : `Phân bố đồng đều qua ${routingResult.shardCount} shard (skewRatio=${routingResult.skewRatio.toFixed(2)}x). ${queryPattern === "scatter_gather" ? `Truy vấn không theo shard key phải scatter-gather cả ${routingResult.shardCount} shard.` : "Truy vấn Single-Key Lookup định tuyến thẳng tới đúng 1 shard (chi phí = 1)."}`,
    routingResult.explanation,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "Trình khám phá Database Sharding ngang",
            "Horizontal Database Sharding Explorer",
          )}
        </Badge>
        <span className="font-mono-tabular text-[11px] text-muted-foreground">
          {tBi(
            locale,
            `${routingResult.totalKeys} yêu cầu được định tuyến · Hash Shard Key`,
            `${routingResult.totalKeys} routed requests · Hash Shard Key`,
          )}
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Số Shard:", "Shard Count:")}
          </span>
          {([2, 3, 4, 6] as const).map((count) => (
            <Button
              key={count}
              type="button"
              size="sm"
              variant={shardCount === count ? "secondary" : "outline"}
              onClick={() => setShardCount(count)}
              className="h-6 px-2 font-mono-tabular text-[11px]"
            >
              {count}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Độ lệch tải:", "Workload Skew:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={workloadSkew === "uniform" ? "default" : "outline"}
            onClick={() => setWorkloadSkew("uniform")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Tenant đồng đều", "Uniform Tenants")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={workloadSkew === "celebrity" ? "danger" : "outline"}
            onClick={() => setWorkloadSkew("celebrity")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Hot Key người nổi tiếng", "Celebrity Hot Key")}
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Mẫu truy vấn:", "Query Pattern:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={queryPattern === "point_by_shard_key" ? "default" : "outline"}
            onClick={() => setQueryPattern("point_by_shard_key")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Tra cứu đơn Key (Single-Key)", "Single-Key Lookup")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={queryPattern === "scatter_gather" ? "default" : "outline"}
            onClick={() => setQueryPattern("scatter_gather")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Quét Scatter-Gather", "Scatter-Gather Range")}
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tỷ lệ lệch Skew Ratio (max / avg)", "Skew Ratio (max / avg)")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              routingResult.skewRatio >= 2 ? "text-danger" : "text-success",
            )}
          >
            {routingResult.skewRatio.toFixed(2)}x
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Hot Shard ID", "Hot Shard ID")}
          </div>
          <div className="text-sm font-semibold text-foreground">
            {routingResult.hotShardId ?? tBi(locale, "không có", "none")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Chi phí truy vấn xuyên Shard", "Cross-Shard Query Cost")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              routingResult.crossShardQueryCost === 1 ? "text-success" : "text-warning",
            )}
          >
            {routingResult.crossShardQueryCost} / {routingResult.shardCount}{" "}
            {tBi(locale, "shard", "shard(s)")}
          </div>
        </div>
      </div>

      {/* Per-shard bars */}
      <div className="rounded border border-border bg-background/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {tBi(locale, "Phân bố Key theo từng Shard", "Per-Shard Key Distribution")}
          </span>
          <span>
            {queryPattern === "scatter_gather"
              ? tBi(locale, "Truy vấn quét TẤT CẢ shard", "Query fans out to ALL shards")
              : tBi(locale, "Truy vấn định tuyến thẳng tới 1 shard", "Query routed directly to 1 shard")}
          </span>
        </div>
        <div className="space-y-2">
          {routingResult.shardBuckets.map((bucket) => {
            const widthPct = Math.max(4, Math.round((bucket.keyCount / maxBucketCount) * 100));
            const isHot =
              bucket.shardId === routingResult.hotShardId && routingResult.skewRatio >= 2;
            const isQueried =
              queryPattern === "scatter_gather" || bucket.shardId === routingResult.hotShardId;
            return (
              <div key={bucket.shardId} className="space-y-1">
                <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                  <span className="flex items-center gap-1.5 text-foreground">
                    <Database className="h-3 w-3 text-accent" />
                    {bucket.shardId}
                    {isHot && <Badge variant="danger">HOT SHARD</Badge>}
                    {isQueried && (
                      <Badge variant={queryPattern === "scatter_gather" ? "warning" : "accent"}>
                        {queryPattern === "scatter_gather"
                          ? "Fan-out"
                          : tBi(locale, "Trực tiếp", "Direct")}
                      </Badge>
                    )}
                  </span>
                  <span className="text-muted-foreground">
                    {bucket.keyCount} {tBi(locale, "key", "keys")}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded bg-surface-elevated">
                  <div
                    className={cn(
                      "h-full transition-all duration-200",
                      isHot ? "bg-danger" : "bg-accent",
                    )}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">{localizedExplanation}</p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách mở rộng Sharding & Định tuyến",
          "Sharding Scale & Routing Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Loại bỏ lệch tải Hot-Key & Scatter-Gather",
          "Challenge: Eliminate Hot-Key Skew & Scatter-Gather",
        )}
        instructions={tBi(
          locale,
          'Tăng lên 4+ shard, chuyển Độ lệch tải sang "Tenant đồng đều" (skewRatio < 2), và chọn "Tra cứu đơn Key (Single-Key)" để chỉ chạm đúng 1 shard (crossShardQueryCost = 1).',
          "Scale to 4+ shards, switch Workload Skew to Uniform Tenants (skewRatio < 2), and verify a Single-Key Lookup touches only 1 shard (crossShardQueryCost = 1).",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Partitioning Strategies Visualizer
// ---------------------------------------------------------------------------

const SEQUENTIAL_TIMESERIES_KEYS: ReadonlyArray<string> = Array.from(
  { length: 24 },
  (_, index) => `ts-2026-11-29T00:${String(index + 1).padStart(2, "0")}Z`,
);

const RANDOM_UUID_KEYS: ReadonlyArray<string> = [
  "0a4f-88c1",
  "19b2-3f0a",
  "2d11-77e4",
  "35c8-901d",
  "3f90-12ab",
  "44e2-66b1",
  "51a9-40c3",
  "68d0-2e77",
  "73b4-91fa",
  "7e12-55d8",
  "82c6-0a3e",
  "90f1-84b2",
  "9c33-19e0",
  "a5d7-72c4",
  "b1e8-4f19",
  "bc04-63a1",
  "c2a1-9e55",
  "d09f-3b82",
  "d844-11c7",
  "e1b3-7a09",
  "e9c0-52f4",
  "f318-88d6",
  "f7e2-04b9",
  "fc91-61e3",
];

const PARTITION_STRATEGIES: ReadonlyArray<{
  readonly value: PartitionStrategy;
  readonly label: string;
}> = [
  { value: "range", label: "Range" },
  { value: "hash", label: "Hash" },
  { value: "consistent_hash", label: "Consistent Hash" },
  { value: "directory", label: "Directory" },
];

function PartitioningStrategiesPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [strategy, setStrategy] = React.useState<PartitionStrategy>("range");
  const [keyDistribution, setKeyDistribution] = React.useState<"sequential" | "uuid">("sequential");
  const [observedRangeSkew, setObservedRangeSkew] = React.useState<boolean>(true);

  const router = React.useMemo(() => new ShardRouterModel(), []);

  const routingResult = React.useMemo(() => {
    const keys = keyDistribution === "sequential" ? SEQUENTIAL_TIMESERIES_KEYS : RANDOM_UUID_KEYS;
    return router.routeKeys(keys, 4, strategy, {
      queryKind: "range_scan",
      rangeBoundaries: ["4", "8", "c"],
    });
  }, [router, keyDistribution, strategy]);

  React.useEffect(() => {
    if (strategy === "range" && keyDistribution === "sequential" && routingResult.skewRatio > 2) {
      setObservedRangeSkew(true);
    }
  }, [strategy, keyDistribution, routingResult.skewRatio]);

  const challengeMetNow =
    observedRangeSkew &&
    (strategy === "hash" || strategy === "consistent_hash") &&
    routingResult.skewRatio <= 1.8;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const maxBucketCount = Math.max(
    1,
    ...routingResult.shardBuckets.map((bucket) => bucket.keyCount),
  );

  const localizedExplanation = tBi(
    locale,
    strategy === "range"
      ? `Phân mảnh Range bảo toàn thứ tự từ điển (chi phí Range Scan = 1 shard), nhưng key tuần tự sẽ dồn vào shard cuối cùng gây điểm nóng ghi (skewRatio=${routingResult.skewRatio.toFixed(2)}x).`
      : strategy === "hash"
        ? `Phân mảnh Hash băm phân tán các key tuần tự đều ra 4 shard (skewRatio=${routingResult.skewRatio.toFixed(2)}x), nhưng truy vấn quét dải phải scatter-gather cả 4 shard.`
        : strategy === "consistent_hash"
          ? `Consistent Hash dùng vnodes để cân bằng phân bố key tuần tự (skewRatio=${routingResult.skewRatio.toFixed(2)}x) và giảm thiểu di chuyển dữ liệu khi thêm/bớt shard, nhưng quét dải vẫn cần chạm cả 4 shard.`
          : `Phân mảnh Directory tra bảng ánh xạ key -> shard linh hoạt (skewRatio=${routingResult.skewRatio.toFixed(2)}x), đổi lại có chi phí tra cứu trung tâm và quét dải qua nhiều shard.`,
    routingResult.explanation,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "So sánh Chiến lược Phân mảnh & Điểm nóng (Hot-Spot)",
            "Partitioning Strategy & Hot-Spot Comparator",
          )}
        </Badge>
        <span className="font-mono-tabular text-[11px] text-muted-foreground">
          {tBi(locale, `4 Shard · ${routingResult.totalKeys} Key`, `4 Shards · ${routingResult.totalKeys} Keys`)}
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Chiến lược:", "Strategy:")}
          </span>
          {PARTITION_STRATEGIES.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={strategy === item.value ? "default" : "outline"}
              onClick={() => setStrategy(item.value)}
              className="h-6 px-2.5 text-[11px]"
            >
              {item.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Mẫu Key:", "Key Pattern:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={keyDistribution === "sequential" ? "secondary" : "outline"}
            onClick={() => setKeyDistribution("sequential")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Key Time-Series tuần tự", "Sequential Time-Series Keys")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={keyDistribution === "uuid" ? "secondary" : "outline"}
            onClick={() => setKeyDistribution("uuid")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Key UUID ngẫu nhiên", "Random UUID Keys")}
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tỷ lệ lệch Skew Ratio", "Skew Ratio")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              routingResult.skewRatio > 1.8 ? "text-danger" : "text-success",
            )}
          >
            {routingResult.skewRatio.toFixed(2)}x
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Hot Shard</div>
          <div className="text-sm font-semibold text-foreground">
            {routingResult.hotShardId ?? tBi(locale, "không có", "none")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Chi phí Range Scan", "Range Scan Cost")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              routingResult.rangeQueryCost === 1 ? "text-success" : "text-warning",
            )}
          >
            {routingResult.rangeQueryCost} / 4 {tBi(locale, "shard", "shard(s)")}
          </div>
        </div>
      </div>

      {/* Shard bars */}
      <div className="rounded border border-border bg-background/70 p-3 space-y-2">
        {routingResult.shardBuckets.map((bucket) => {
          const widthPct = Math.max(4, Math.round((bucket.keyCount / maxBucketCount) * 100));
          const isHotSpot =
            bucket.shardId === routingResult.hotShardId && routingResult.skewRatio > 2;
          return (
            <div key={bucket.shardId} className="space-y-1">
              <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                <span className="flex items-center gap-1.5 text-foreground">
                  {bucket.shardId}
                  {isHotSpot && (
                    <Badge variant="danger">
                      {tBi(locale, "ĐIỂM NÓNG GHI", "WRITE HOT-SPOT")}
                    </Badge>
                  )}
                </span>
                <span className="text-muted-foreground">
                  {bucket.keyCount} {tBi(locale, "key", "keys")}{" "}
                  {bucket.keys[0]
                    ? tBi(locale, `(vd: ${bucket.keys[0]})`, `(e.g. ${bucket.keys[0]})`)
                    : tBi(locale, "(trống)", "(empty)")}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded bg-surface-elevated">
                <div
                  className={cn(
                    "h-full transition-all duration-200",
                    isHotSpot ? "bg-danger" : "bg-accent",
                  )}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
        <p className="pt-1 text-[11px] text-muted-foreground leading-relaxed">
          {localizedExplanation}
        </p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách đánh đổi chiến lược phân mảnh",
          "Partitioning Trade-Off Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Khắc phục điểm nóng ghi Time-Series tuần tự",
          "Challenge: Fix Sequential Time-Series Hot-Spotting",
        )}
        instructions={tBi(
          locale,
          'Quan sát cách phân mảnh Range dồn điểm nóng vào shard-3 với "Key Time-Series tuần tự", sau đó chuyển sang Hash hoặc Consistent Hash để đạt skewRatio <= 1.8.',
          "Observe how Range partitioning hot-spots shard-3 on Sequential Time-Series Keys, then switch to Hash or Consistent Hash to achieve skewRatio <= 1.8.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. CAP Theorem Visualizer
// ---------------------------------------------------------------------------

function CapTheoremPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [networkPartitioned, setNetworkPartitioned] = React.useState<boolean>(false);
  const [consistencyPreference, setConsistencyPreference] = React.useState<"C" | "A">("C");
  const [testedCp, setTestedCp] = React.useState<boolean>(false);
  const [testedAp, setTestedAp] = React.useState<boolean>(false);

  const verdict = React.useMemo(
    () =>
      evaluateCapPacelcScenario({
        networkPartitioned,
        consistencyPreference,
        elsePreference: "C",
      }),
    [networkPartitioned, consistencyPreference],
  );

  React.useEffect(() => {
    if (networkPartitioned && consistencyPreference === "C") {
      setTestedCp(true);
    }
    if (networkPartitioned && consistencyPreference === "A") {
      setTestedAp(true);
    }
  }, [networkPartitioned, consistencyPreference]);

  React.useEffect(() => {
    if (testedCp && testedAp && !challengePassed) {
      onChallengePassed();
    }
  }, [testedCp, testedAp, challengePassed, onChallengePassed]);

  const localizedMisconception = tBi(
    locale,
    "Định lý CAP KHÔNG có nghĩa là 'chọn 2 trong 3 giữa C, A, P mãi mãi'. Phân vùng mạng (P) chắc chắn xảy ra trong mạng phân tán bất kể bạn muốn hay không. Khi không có phân vùng, cả C và A đều đạt được đồng thời — tuân theo đánh đổi độ trễ (L) vs nhất quán (C) của PACELC.",
    verdict.misconceptionWarning,
  );

  const localizedSummary = !networkPartitioned
    ? tBi(
        locale,
        `${verdict.pacelcLabel} (Không phân vùng): Cả Consistency và Availability đều giữ được vì không có P. Dưới E->C, lệnh ghi đợi sao chép đồng bộ/quorum, đánh đổi độ trễ cao hơn lấy đọc linearizable.`,
        verdict.summary,
      )
    : consistencyPreference === "C"
      ? tBi(
          locale,
          `${verdict.pacelcLabel} (Bị phân vùng -> CP): Khi phân vùng mạng đang diễn ra, giữ linearizability buộc phải từ chối hoặc chặn ghi ở nhánh thiểu số cho tới khi kết nối quorum phục hồi.`,
          verdict.summary,
        )
      : tBi(
          locale,
          `${verdict.pacelcLabel} (Bị phân vùng -> AP): Khi phân vùng mạng đang diễn ra, cả hai phía vẫn tiếp tục nhận ghi để giữ Availability, dẫn tới trạng thái split-brain phân kỳ và đọc dữ liệu cũ cho đến khi xử lý xung đột sau khi nối lại.`,
          verdict.summary,
        );

  const localizedCapMode =
    verdict.capMode === "C+A (No Partition)"
      ? tBi(locale, "C+A (Không phân vùng)", "C+A (No Partition)")
      : verdict.capMode;

  const localizedWriteOutcome =
    verdict.writeOutcomeOnMinority === "no_minority_all_connected"
      ? tBi(locale, "không có nhánh thiểu số (tất cả kết nối)", "no_minority_all_connected")
      : verdict.writeOutcomeOnMinority === "rejected_or_blocked_minority"
        ? tBi(locale, "từ chối / chặn ở nhánh thiểu số", "rejected_or_blocked_minority")
        : tBi(locale, "chấp nhận ghi phân kỳ (split-brain)", "accepted_divergent_split_brain");

  const localizedReadConsistency =
    verdict.readConsistency === "linearizable_strong"
      ? tBi(locale, "nhất quán tuyến tính (linearizable)", "linearizable_strong")
      : verdict.readConsistency === "linearizable_on_majority_unavailable_on_minority"
        ? tBi(
            locale,
            "linearizable ở đa số, lỗi ở thiểu số",
            "linearizable_on_majority_unavailable_on_minority",
          )
        : tBi(
            locale,
            "cũ hoặc phân kỳ giữa các phân vùng",
            "stale_or_divergent_across_partitions",
          );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "Phòng lab tương tác phân vùng định lý CAP",
            "CAP Theorem Interactive Partition Lab",
          )}
        </Badge>
        <Badge
          variant={
            verdict.capMode === "C+A (No Partition)"
              ? "success"
              : verdict.capMode === "CP"
                ? "warning"
                : "danger"
          }
        >
          {tBi(locale, "Chế độ hoạt động:", "Active Mode:")} {localizedCapMode}
        </Badge>
      </div>

      {/* Misconception warning banner */}
      <div className="rounded border border-accent/30 bg-accent-muted/20 p-3 text-xs space-y-1">
        <div className="font-semibold text-accent">
          {tBi(
            locale,
            "Nguyên lý cốt lõi (Sửa hiểu lầm phổ biến về CAP)",
            "Core Principle (Correcting CAP Misconception)",
          )}
        </div>
        <p className="text-foreground/90 leading-relaxed">{localizedMisconception}</p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Button
          type="button"
          size="sm"
          variant={networkPartitioned ? "danger" : "outline"}
          onClick={() => setNetworkPartitioned((prev) => !prev)}
          className="h-7 gap-1.5 px-2.5 text-[11px]"
        >
          <Network className="h-3.5 w-3.5" />
          {networkPartitioned
            ? tBi(
                locale,
                "Khôi phục kết nối mạng (Gỡ Partition P)",
                "Heal Network Partition (Restore Link)",
              )
            : tBi(
                locale,
                "Ngắt kết nối vùng mạng (Chèn Partition P)",
                "Disconnect Network Regions (Inject Partition P)",
              )}
        </Button>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Lựa chọn khi phân vùng:", "Choice During Partition:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={consistencyPreference === "C" ? "default" : "outline"}
            onClick={() => setConsistencyPreference("C")}
            className="h-7 px-2.5 text-[11px]"
          >
            {tBi(locale, "CP — Ưu tiên Consistency", "CP — Preserve Consistency")}{" "}
            {testedCp ? "✓" : ""}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={consistencyPreference === "A" ? "default" : "outline"}
            onClick={() => setConsistencyPreference("A")}
            className="h-7 px-2.5 text-[11px]"
          >
            {tBi(locale, "AP — Ưu tiên Availability", "AP — Preserve Availability")}{" "}
            {testedAp ? "✓" : ""}
          </Button>
        </div>
      </div>

      {/* Visual Region Split */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-center">
        <div className="rounded border border-border bg-background/70 p-3 space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">
              {tBi(locale, "US-East (Đa số · 2 node)", "US-East (Majority · 2 nodes)")}
            </span>
            <Badge variant="success">{tBi(locale, "Ghi OK", "Write OK")}</Badge>
          </div>
          <p className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(locale, "Đạt Quorum: phục vụ", "Quorum reachable: serves")}{" "}
            {networkPartitioned && consistencyPreference === "A"
              ? tBi(locale, "v2 cục bộ (A)", "local v2 (A)")
              : tBi(locale, "v2 mới nhất", "latest v2")}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center gap-1 text-center text-xs">
          <div
            className={cn(
              "w-full border-t-2",
              networkPartitioned ? "border-dashed border-danger" : "border-success",
            )}
          />
          <Badge variant={networkPartitioned ? "danger" : "success"}>
            {networkPartitioned
              ? tBi(locale, "PHÂN VÙNG P ĐANG XẢY RA", "PARTITION P ACTIVE")
              : tBi(locale, "LIÊN KẾT KHỎE (KHÔNG P)", "LINK HEALTHY (NO P)")}
          </Badge>
        </div>

        <div className="rounded border border-border bg-background/70 p-3 space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">
              {tBi(locale, "EU-West (Thiểu số · 1 node)", "EU-West (Minority · 1 node)")}
            </span>
            <Badge
              variant={
                !networkPartitioned
                  ? "success"
                  : consistencyPreference === "C"
                    ? "danger"
                    : "warning"
              }
            >
              {!networkPartitioned
                ? tBi(locale, "Đã đồng bộ", "Synced")
                : consistencyPreference === "C"
                  ? tBi(locale, "503 Bị chặn", "503 Blocked")
                  : tBi(locale, "Ghi phân kỳ", "Divergent Write")}
            </Badge>
          </div>
          <p className="font-mono-tabular text-[11px] text-muted-foreground">
            {!networkPartitioned
              ? tBi(locale, "Đã kết nối: cả C & A đều giữ", "Connected: both C & A hold")
              : consistencyPreference === "C"
                ? tBi(
                    locale,
                    "Từ chối ghi để tránh split-brain",
                    "Rejects writes to prevent split-brain",
                  )
                : tBi(
                    locale,
                    "Chấp nhận v2' cục bộ (split-brain)",
                    "Accepts local v2' (split-brain)",
                  )}
          </p>
        </div>
      </div>

      {/* Verdict grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">capMode</div>
          <div className="text-sm font-semibold text-accent">{localizedCapMode}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">writeOutcomeOnMinority</div>
          <div className="text-[11px] font-semibold text-foreground">
            {localizedWriteOutcome}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">readConsistency</div>
          <div className="text-[11px] font-semibold text-foreground">
            {localizedReadConsistency}
          </div>
        </div>
      </div>

      <p className="rounded border border-border bg-background/60 p-3 text-xs text-muted-foreground leading-relaxed">
        {localizedSummary}
      </p>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách đánh đổi CAP khi phân vùng",
          "CAP Partition Trade-Off Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Kiểm thử cả CP & AP khi đang có phân vùng",
          "Challenge: Test Both CP & AP Under Active Partition",
        )}
        instructions={tBi(
          locale,
          'Nhấn "Ngắt kết nối vùng mạng (Chèn Partition P)" và thử lần lượt cả CP — Ưu tiên Consistency lẫn AP — Ưu tiên Availability trong khi phân vùng đang xảy ra.',
          "Click 'Disconnect Network Regions (Inject Partition P)' and test both CP — Preserve Consistency and AP — Preserve Availability while partitioned.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. PACELC Theorem Visualizer
// ---------------------------------------------------------------------------

function PacelcTheoremPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [networkPartitioned, setNetworkPartitioned] = React.useState<boolean>(false);
  const [consistencyPreference, setConsistencyPreference] = React.useState<"C" | "A">("A");
  const [elsePreference, setElsePreference] = React.useState<"L" | "C">("L");
  const [inspectedPaEl, setInspectedPaEl] = React.useState<boolean>(true);

  const verdict = React.useMemo(
    () =>
      evaluateCapPacelcScenario({
        networkPartitioned,
        consistencyPreference,
        elsePreference,
      }),
    [networkPartitioned, consistencyPreference, elsePreference],
  );

  React.useEffect(() => {
    if (verdict.pacelcLabel === "PA/EL") {
      setInspectedPaEl(true);
    }
  }, [verdict.pacelcLabel]);

  const challengeMetNow =
    inspectedPaEl &&
    !networkPartitioned &&
    consistencyPreference === "C" &&
    elsePreference === "C";

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const realWorldMapping =
    verdict.pacelcLabel === "PA/EL"
      ? tBi(
          locale,
          "Amazon DynamoDB (chế độ eventual), Apache Cassandra",
          "Amazon DynamoDB (eventual mode), Apache Cassandra",
        )
      : verdict.pacelcLabel === "PC/EC"
        ? "Google Spanner, CockroachDB, etcd"
        : verdict.pacelcLabel === "PA/EC"
          ? tBi(
              locale,
              "MongoDB (write concern tùy chỉnh), PNUTS",
              "MongoDB (configurable write concern), PNUTS",
            )
          : tBi(
              locale,
              "Hệ thống quorum tùy biến ưu tiên C khi P, L khi bình thường",
              "Tunable quorum systems prioritizing C during P, L when healthy",
            );

  const localizedLatencyTier =
    verdict.latencyTier === "low_local_ack"
      ? tBi(locale, "thấp (ack cục bộ)", "low_local_ack")
      : verdict.latencyTier === "elevated_sync_replication"
        ? tBi(locale, "tăng (sao chép đồng bộ)", "elevated_sync_replication")
        : tBi(locale, "cao (đợi quorum / timeout)", "high_quorum_wait_or_timeout");

  const localizedReadConsistency =
    verdict.readConsistency === "linearizable_strong"
      ? tBi(locale, "nhất quán tuyến tính (linearizable)", "linearizable_strong")
      : verdict.readConsistency === "eventual_or_bounded_stale"
        ? tBi(locale, "nhất quán cuối cùng (eventual)", "eventual_or_bounded_stale")
        : verdict.readConsistency === "linearizable_on_majority_unavailable_on_minority"
          ? tBi(
              locale,
              "linearizable ở đa số, chặn ở thiểu số",
              "linearizable_on_majority_unavailable_on_minority",
            )
          : tBi(
              locale,
              "cũ hoặc phân kỳ giữa các phân vùng",
              "stale_or_divergent_across_partitions",
            );

  const localizedSummary = !networkPartitioned
    ? elsePreference === "C"
      ? tBi(
          locale,
          `${verdict.pacelcLabel} (Không phân vùng): Cả Consistency và Availability đều giữ được vì không có P. Dưới E->C, lệnh ghi đợi sao chép đồng bộ/quorum, đánh đổi độ trễ cao hơn lấy đọc linearizable.`,
          verdict.summary,
        )
      : tBi(
          locale,
          `${verdict.pacelcLabel} (Không phân vùng): Cả Consistency và Availability đều giữ được vì không có P. Dưới E->L, các node ack cục bộ trước khi sao chép bất đồng bộ xong, đánh đổi cửa sổ đọc cũ ngắn lấy độ trễ thấp.`,
          verdict.summary,
        )
    : consistencyPreference === "C"
      ? tBi(
          locale,
          `${verdict.pacelcLabel} (Bị phân vùng -> CP): Khi phân vùng mạng đang diễn ra, giữ linearizability buộc phải từ chối hoặc chặn ghi ở nhánh thiểu số cho tới khi kết nối quorum phục hồi.`,
          verdict.summary,
        )
      : tBi(
          locale,
          `${verdict.pacelcLabel} (Bị phân vùng -> AP): Khi phân vùng mạng đang diễn ra, cả hai phía vẫn nhận ghi để giữ Availability, gây trạng thái split-brain phân kỳ và đọc dữ liệu cũ cho tới khi xử lý xung đột sau hồi phục.`,
          verdict.summary,
        );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "Trình khám phá PACELC: Độ trễ vs Tính nhất quán",
            "PACELC Latency vs Consistency Explorer",
          )}
        </Badge>
        <Badge variant="default" className="font-mono-tabular">
          {tBi(locale, "Phân loại:", "Classification:")} {verdict.pacelcLabel}
        </Badge>
      </div>

      {/* Controls */}
      <div className="space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">
            {tBi(locale, "Trạng thái mạng:", "Network State:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={!networkPartitioned ? "default" : "outline"}
            onClick={() => setNetworkPartitioned(false)}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Khỏe mạnh (Else)", "Healthy (Else)")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={networkPartitioned ? "danger" : "outline"}
            onClick={() => setNetworkPartitioned(true)}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(locale, "Bị phân vùng (P)", "Partitioned (P)")}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">
              {tBi(locale, "Nếu Phân vùng (P →):", "If Partition (P →):")}
            </span>
            <Button
              type="button"
              size="sm"
              variant={consistencyPreference === "A" ? "secondary" : "outline"}
              onClick={() => setConsistencyPreference("A")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "A (Availability)", "A (Availability)")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={consistencyPreference === "C" ? "secondary" : "outline"}
              onClick={() => setConsistencyPreference("C")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "C (Consistency)", "C (Consistency)")}
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">
              {tBi(locale, "Còn bình thường (E →):", "Else Normal (E →):")}
            </span>
            <Button
              type="button"
              size="sm"
              variant={elsePreference === "L" ? "secondary" : "outline"}
              onClick={() => setElsePreference("L")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "L — Độ trễ thấp", "L — Low Latency")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={elsePreference === "C" ? "secondary" : "outline"}
              onClick={() => setElsePreference("C")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "C — Nhất quán mạnh", "C — Strong Consistency")}
            </Button>
          </div>
        </div>
      </div>

      {/* Comparison cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Hồ sơ PACELC", "PACELC Profile")}
          </div>
          <div className="text-sm font-semibold text-accent">{verdict.pacelcLabel}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Mức độ trễ", "Latency Tier")}
          </div>
          <div className="text-[11px] font-semibold text-foreground">{localizedLatencyTier}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Nhất quán khi đọc", "Read Consistency")}
          </div>
          <div className="text-[11px] font-semibold text-foreground">
            {localizedReadConsistency}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 text-xs">
        <div
          className={cn(
            "rounded border p-3 space-y-1",
            verdict.pacelcLabel === "PA/EL"
              ? "border-accent bg-accent-muted/15"
              : "border-border bg-background/70",
          )}
        >
          <div className="font-semibold text-foreground">
            {tBi(locale, "Mẫu PA/EL (Dynamo / Cassandra)", "PA/EL Archetype (Dynamo / Cassandra)")}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {tBi(
              locale,
              "Tối ưu phản hồi độ trễ thấp tại chỗ khi vận hành bình thường (E→L) và vẫn nhận ghi ở cả hai phía khi phân vùng (P→A).",
              "Optimizes local low-latency acknowledgments during normal operation (E→L) and stays writable on both sides during partitions (P→A).",
            )}
          </p>
        </div>
        <div
          className={cn(
            "rounded border p-3 space-y-1",
            verdict.pacelcLabel === "PC/EC"
              ? "border-accent bg-accent-muted/15"
              : "border-border bg-background/70",
          )}
        >
          <div className="font-semibold text-foreground">
            {tBi(
              locale,
              "Mẫu PC/EC (Spanner / CockroachDB)",
              "PC/EC Archetype (Spanner / CockroachDB)",
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {tBi(
              locale,
              "Trả chi phí RTT quorum liên AZ/region trong vận hành bình thường (E→C) để đảm bảo đọc linearizable, và chặn nhánh thiểu số khi phân vùng (P→C).",
              "Pays cross-AZ/region quorum RTT during normal operation (E→C) to guarantee linearizable reads, and blocks minority partitions (P→C).",
            )}
          </p>
        </div>
      </div>

      <div className="rounded border border-border bg-background/60 p-3 text-xs space-y-1">
        <div className="font-medium text-foreground">
          {tBi(locale, "Hệ thống thực tế tương ứng:", "Real-World Match:")} {realWorldMapping}
        </div>
        <p className="text-muted-foreground leading-relaxed">{localizedSummary}</p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách phân loại PACELC",
          "PACELC Classification Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: So sánh PA/EL và cấu hình PC/EC ở trạng thái khỏe mạnh",
          "Challenge: Compare PA/EL and Configure PC/EC in Healthy Mode",
        )}
        instructions={tBi(
          locale,
          'Sau khi xem PA/EL (mặc định), cấu hình PC/EC (Nếu Phân vùng -> C, Còn bình thường -> C) trong khi Trạng thái mạng là "Khỏe mạnh (Else)".',
          "After inspecting PA/EL (default), configure PC/EC (If Partition -> C, Else Normal -> C) while Network State is Healthy (Else).",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Strong vs Eventual Consistency Visualizer
// ---------------------------------------------------------------------------

const REPLICATED_KEY = "user:42:balance";

function localizeWriteResultText(res: ReplicationWriteResult, locale: Locale): string {
  if (locale === "en") {
    return `${res.reason} (modeled write latency: ${res.modeledWriteLatencyMs} ms)`;
  }
  let reasonVi: string;
  switch (res.status) {
    case "rejected_primary_crashed":
      reasonVi = "Node Primary đã sập; lệnh ghi bị từ chối.";
      break;
    case "blocked_no_sync_quorum":
      reasonVi =
        "Ghi Sync bị chặn vì vùng mạng đang phân vùng và Primary không thể nhận ACK đồng bộ qua liên kết bị đứt.";
      break;
    case "committed_sync":
      reasonVi = `Ghi Sync đã commit đồng thời lên Primary và Replica (v${res.version ?? 0}).`;
      break;
    case "committed_async_paused":
      reasonVi = `Ghi Async đã commit lên Primary (v${res.version ?? 0}); sao chép tới Replica đang tạm dừng do phân vùng.`;
      break;
    case "committed_async":
      reasonVi = `Ghi Async đã commit lên Primary (v${res.version ?? 0}); bản sao chép đang chờ trong hàng đợi.`;
      break;
  }
  return `${reasonVi} (độ trễ ghi mô hình hóa: ${res.modeledWriteLatencyMs} ms)`;
}

function localizeReadResultExplanation(res: ReplicationReadResult, locale: Locale): string {
  if (locale === "en") {
    return res.explanation;
  }
  switch (res.readStatus) {
    case "primary_unavailable":
      return "Node Primary đã sập và không thể phục vụ lệnh đọc.";
    case "permanent_data_loss":
      return `Mất dữ liệu vĩnh viễn: Primary sập trước khi phiên bản async ${res.lostVersion ?? 0} kịp sao chép; Replica chỉ còn giữ phiên bản ${res.version}.`;
    case "stale_replica_lag":
      return res.partitionPaused
        ? `Đọc dữ liệu cũ khi phân vùng: Replica đang giữ v${res.version}, Primary có v${res.latestPrimaryVersion ?? 0} (sao chép tạm dừng tới khi hết phân vùng).`
        : `Đọc dữ liệu cũ do độ trễ Replica: Replica đang giữ v${res.version}, Primary có v${res.latestPrimaryVersion ?? 0} (sẽ hội tụ sau).`;
    case "fresh":
      return res.target === "primary"
        ? "Primary đã trả về phiên bản mới nhất đã commit."
        : "Replica đã trả về dữ liệu sao chép mới nhất.";
    case "not_found":
      return res.target === "primary"
        ? "Key chưa tồn tại trên Primary."
        : "Key chưa tồn tại trên Replica.";
  }
}

function ReplicationConsistencyPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const clusterRef = React.useRef<ReplicationClusterModel | null>(null);
  if (!clusterRef.current) {
    clusterRef.current = new ReplicationClusterModel({
      replicaCount: 2,
      mode: "async",
      replicaLagMs: 150,
    });
  }

  const [mode, setMode] = React.useState<ReplicationMode>("async");
  const [replicaLagMs, setReplicaLagMs] = React.useState<number>(150);
  const [regionPartitioned, setRegionPartitioned] = React.useState<boolean>(false);
  const [ryowEnabled, setRyowEnabled] = React.useState<boolean>(false);
  const [simTimeMs, setSimTimeMs] = React.useState<number>(0);
  const [writeSeq, setWriteSeq] = React.useState<number>(0);
  const [lastSessionVersion, setLastSessionVersion] = React.useState<number | undefined>(undefined);
  const [lastWriteResult, setLastWriteResult] = React.useState<ReplicationWriteResult | null>(null);
  const [lastReadResult, setLastReadResult] = React.useState<ReplicationReadResult | null>(null);
  const [routedViaRyow, setRoutedViaRyow] = React.useState<boolean>(false);
  const [observedStale, setObservedStale] = React.useState<boolean>(false);
  const [snapshot, setSnapshot] = React.useState(() => clusterRef.current!.getSnapshot(0));

  const syncSnapshot = React.useCallback((nowMs: number) => {
    if (clusterRef.current) {
      setSnapshot(clusterRef.current.getSnapshot(nowMs));
    }
  }, []);

  const handleModeChange = (nextMode: ReplicationMode): void => {
    setMode(nextMode);
    if (clusterRef.current) {
      clusterRef.current.setMode(nextMode);
      syncSnapshot(simTimeMs);
    }
  };

  const handleLagChange = (nextLagMs: number): void => {
    setReplicaLagMs(nextLagMs);
    if (clusterRef.current) {
      clusterRef.current.setReplicaLagMs(nextLagMs);
      syncSnapshot(simTimeMs);
    }
  };

  const handleTogglePartition = (): void => {
    const next = !regionPartitioned;
    setRegionPartitioned(next);
    if (clusterRef.current) {
      clusterRef.current.setRegionPartitioned(next, simTimeMs);
      syncSnapshot(simTimeMs);
    }
  };

  const handleWriteKey = (): void => {
    const cluster = clusterRef.current;
    if (!cluster) {
      return;
    }
    const nextTime = simTimeMs + 10;
    const nextSeq = writeSeq + 1;
    const value = `$${100 + nextSeq * 25}`;
    const result = cluster.write(REPLICATED_KEY, value, nextTime);
    setSimTimeMs(nextTime);
    setWriteSeq(nextSeq);
    setLastWriteResult(result);
    if (result.accepted && result.version !== null) {
      setLastSessionVersion(result.version);
    }
    setSnapshot(cluster.getSnapshot(nextTime));
  };

  const handleReadFromReplica = (): void => {
    const cluster = clusterRef.current;
    if (!cluster) {
      return;
    }
    const replicaRead = cluster.read(
      "replica",
      REPLICATED_KEY,
      simTimeMs,
      ryowEnabled && lastSessionVersion !== undefined
        ? { readYourOwnWritesSessionVersion: lastSessionVersion }
        : undefined,
    );

    if (ryowEnabled && replicaRead.readYourOwnWritesViolated && !cluster.isPrimaryCrashed()) {
      const primaryRead = cluster.read("primary", REPLICATED_KEY, simTimeMs, {
        readYourOwnWritesSessionVersion: lastSessionVersion,
      });
      setLastReadResult(primaryRead);
      setRoutedViaRyow(true);
    } else {
      setLastReadResult(replicaRead);
      setRoutedViaRyow(false);
      if (replicaRead.readStatus === "stale_replica_lag") {
        setObservedStale(true);
      }
    }
    setSnapshot(cluster.getSnapshot(simTimeMs));
  };

  const handleAdvanceTime = (): void => {
    const cluster = clusterRef.current;
    if (!cluster) {
      return;
    }
    const nextTime = simTimeMs + 200;
    cluster.advanceTime(nextTime);
    setSimTimeMs(nextTime);
    setSnapshot(cluster.getSnapshot(nextTime));
  };

  const handleCrashPrimary = (): void => {
    const cluster = clusterRef.current;
    if (!cluster) {
      return;
    }
    cluster.crashPrimary(simTimeMs);
    setSnapshot(cluster.getSnapshot(simTimeMs));
  };

  const handleReset = (): void => {
    const freshCluster = new ReplicationClusterModel({
      replicaCount: 2,
      mode: "async",
      replicaLagMs: 150,
    });
    clusterRef.current = freshCluster;
    setMode("async");
    setReplicaLagMs(150);
    setRegionPartitioned(false);
    setRyowEnabled(false);
    setSimTimeMs(0);
    setWriteSeq(0);
    setLastSessionVersion(undefined);
    setLastWriteResult(null);
    setLastReadResult(null);
    setRoutedViaRyow(false);
    setSnapshot(freshCluster.getSnapshot(0));
  };

  const challengeMetNow =
    observedStale &&
    lastReadResult?.readStatus === "fresh" &&
    (ryowEnabled || mode === "sync");

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(
              locale,
              "Phòng lab Nhất quán & Bền vững Primary-Replica",
              "Primary-Replica Consistency & Durability Lab",
            )}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            SimClock: {simTimeMs} ms
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          className="h-6 gap-1 px-2 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      {/* Config controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Chế độ:", "Mode:")}
          </span>
          {(["async", "sync"] as const).map((m) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={mode === m ? "default" : "outline"}
              onClick={() => handleModeChange(m)}
              className="h-6 px-2.5 text-[11px] uppercase"
            >
              {m}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Độ trễ Replica:", "Replica Lag:")}
          </span>
          {([0, 150, 500] as const).map((lag) => (
            <Button
              key={lag}
              type="button"
              size="sm"
              variant={replicaLagMs === lag ? "secondary" : "outline"}
              onClick={() => handleLagChange(lag)}
              className="h-6 px-2 font-mono-tabular text-[11px]"
            >
              {lag}ms
            </Button>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          variant={regionPartitioned ? "danger" : "outline"}
          onClick={handleTogglePartition}
          className="h-6 px-2.5 text-[11px]"
        >
          {regionPartitioned
            ? tBi(locale, "Kết nối lại vùng mạng", "Reconnect Network Regions")
            : tBi(locale, "Ngắt kết nối vùng mạng", "Disconnect Network Regions")}
        </Button>

        <Button
          type="button"
          size="sm"
          variant={ryowEnabled ? "default" : "outline"}
          onClick={() => setRyowEnabled((prev) => !prev)}
          className="h-6 px-2.5 text-[11px]"
        >
          Session Read-Your-Own-Writes: {ryowEnabled ? "ON" : "OFF"}
        </Button>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          size="sm"
          variant="default"
          disabled={snapshot.primaryCrashed}
          onClick={handleWriteKey}
          className="h-7 px-3 text-[11px]"
        >
          {tBi(locale, `Ghi Key (${REPLICATED_KEY})`, `Write Key (${REPLICATED_KEY})`)}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleReadFromReplica}
          className="h-7 px-3 text-[11px]"
        >
          {tBi(locale, "Đọc từ Replica", "Read From Replica")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleAdvanceTime}
          className="h-7 px-3 text-[11px]"
        >
          {tBi(locale, "Tua thời gian (+200ms)", "Advance Time (+200ms)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          disabled={snapshot.primaryCrashed}
          onClick={handleCrashPrimary}
          className="h-7 gap-1 px-3 text-[11px]"
        >
          <Skull className="h-3.5 w-3.5" />
          {tBi(locale, "Làm sập Primary", "Crash Primary")}
        </Button>
      </div>

      {/* Cluster status */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Trạng thái Primary", "Primary Status")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              snapshot.primaryCrashed ? "text-danger" : "text-success",
            )}
          >
            {snapshot.primaryCrashed
              ? tBi(locale, "ĐÃ SẬP", "CRASHED")
              : tBi(locale, "TRỰC TUYẾN", "ONLINE")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Hàng đợi Async chờ", "Pending Async Queue")}
          </div>
          <div className="text-sm font-semibold text-warning">
            {snapshot.pendingReplicationCount} {tBi(locale, "lệnh ghi", "write(s)")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Lệnh ghi mất (khi sập)", "Lost Writes (Crash)")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              snapshot.permanentlyLostWriteCount > 0 ? "text-danger" : "text-foreground",
            )}
          >
            {snapshot.permanentlyLostWriteCount}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Phiên bản Session", "Session Version")}
          </div>
          <div className="text-sm font-semibold text-accent">
            {lastSessionVersion !== undefined
              ? `v${lastSessionVersion}`
              : tBi(locale, "chưa có", "none")}
          </div>
        </div>
      </div>

      {/* Write & Read outcomes */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
        <div className="rounded border border-border bg-background/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">
              {tBi(locale, "Kết quả ghi gần nhất", "Latest Write Outcome")}
            </span>
            {lastWriteResult && (
              <Badge variant={lastWriteResult.accepted ? "success" : "danger"}>
                {lastWriteResult.status}
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {lastWriteResult
              ? localizeWriteResultText(lastWriteResult, locale)
              : tBi(
                  locale,
                  'Nhấn "Ghi Key" để commit bản cập nhật có phiên bản lên Primary.',
                  "Click 'Write Key' to commit a versioned update to Primary.",
                )}
          </p>
        </div>

        <div className="rounded border border-border bg-background/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">
              {tBi(locale, "Chẩn đoán đọc gần nhất", "Latest Read Diagnosis")}
            </span>
            {lastReadResult && (
              <Badge
                variant={
                  lastReadResult.readStatus === "fresh"
                    ? "success"
                    : lastReadResult.readStatus === "stale_replica_lag"
                      ? "warning"
                      : lastReadResult.readStatus === "permanent_data_loss"
                        ? "danger"
                        : "muted"
                }
              >
                {lastReadResult.readStatus === "stale_replica_lag"
                  ? tBi(locale, "Đọc cũ (Độ trễ tạm thời)", "Stale Read (Temporary Lag)")
                  : lastReadResult.readStatus === "permanent_data_loss"
                    ? tBi(
                        locale,
                        "Mất dữ liệu vĩnh viễn (Sập chưa kịp sao chép)",
                        "Permanent Data Loss (Unreplicated Crash)",
                      )
                    : lastReadResult.readStatus === "fresh"
                      ? tBi(locale, "Đọc mới nhất (Fresh)", "Fresh Read")
                      : lastReadResult.readStatus}
              </Badge>
            )}
          </div>
          {lastReadResult ? (
            <div className="space-y-1 text-[11px]">
              <div className="font-mono-tabular text-foreground">
                {tBi(locale, "Đích:", "Target:")}{" "}
                {routedViaRyow
                  ? tBi(locale, "primary (ghim phiên RYOW)", "primary (RYOW session pin)")
                  : lastReadResult.target}{" "}
                · {tBi(locale, "Giá trị:", "Value:")}{" "}
                {lastReadResult.value ?? tBi(locale, "<trống>", "<none>")} (v{lastReadResult.version})
                {lastReadResult.latestPrimaryVersion !== null &&
                  tBi(
                    locale,
                    ` · Primary đang có v${lastReadResult.latestPrimaryVersion}`,
                    ` · Primary has v${lastReadResult.latestPrimaryVersion}`,
                  )}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {localizeReadResultExplanation(lastReadResult, locale)}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              {tBi(
                locale,
                'Nhấn "Đọc từ Replica" sau khi ghi để kiểm tra độ trễ vs mất dữ liệu.',
                "Click 'Read From Replica' after writing to inspect lag vs data loss.",
              )}
            </p>
          )}
        </div>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách nhất quán & sao chép dữ liệu",
          "Consistency & Replication Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Quan sát một lần đọc cũ (Stale Read), rồi loại bỏ nó",
          "Challenge: Observe a Stale Read, Then Eliminate It",
        )}
        instructions={tBi(
          locale,
          '1) Ở chế độ Async với độ trễ >=150ms, nhấn Ghi Key rồi Đọc từ Replica để thấy "Đọc cũ (Độ trễ tạm thời)". 2) Bật Session Read-Your-Own-Writes (hoặc chuyển sang Sync + Ghi) rồi Đọc lại để đạt "Đọc mới nhất (Fresh)".',
          "1) In Async mode with >=150ms lag, click Write Key then Read From Replica to observe a Stale Read (Temporary Lag). 2) Enable Session Read-Your-Own-Writes (or Sync mode + Write) and Read again to achieve a Fresh Read.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Quorum Reads & Writes Visualizer
// ---------------------------------------------------------------------------

function QuorumReadsWritesPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [replicationFactor, setReplicationFactor] = React.useState<3 | 5>(3);
  const [writeQuorum, setWriteQuorum] = React.useState<number>(2);
  const [readQuorum, setReadQuorum] = React.useState<number>(1);
  const [healthyNodes, setHealthyNodes] = React.useState<number>(3);

  const handleChangeN = (nextN: 3 | 5): void => {
    setReplicationFactor(nextN);
    setWriteQuorum((prev) => Math.min(nextN, Math.max(1, prev)));
    setReadQuorum((prev) => Math.min(nextN, Math.max(1, prev)));
    setHealthyNodes(nextN);
  };

  const evaluation = React.useMemo(
    () =>
      new QuorumSystemModel({
        replicationFactor,
        writeQuorum,
        readQuorum,
        healthyNodes,
      }).evaluate(),
    [replicationFactor, writeQuorum, readQuorum, healthyNodes],
  );

  const challengeMetNow =
    (replicationFactor === 3 || replicationFactor === 5) &&
    evaluation.strictQuorumOverlap &&
    evaluation.writesAvailable &&
    evaluation.readsAvailable;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const writeSet = new Set(evaluation.sampleSimulation.writeNodeIds);
  const readSet = new Set(evaluation.sampleSimulation.readNodeIds);
  const overlapSet = new Set(evaluation.sampleSimulation.overlappingNodeIds);
  const nodeValues = Array.from({ length: replicationFactor }, (_, i) => i + 1);

  const localizedSummary = tBi(
    locale,
    !evaluation.validConfiguration
      ? `Tham số quorum không hợp lệ: yêu cầu 1 <= W (${writeQuorum}) <= N (${replicationFactor}) và 1 <= R (${readQuorum}) <= N (${replicationFactor}).`
      : evaluation.strictQuorumOverlap
        ? `Giao điểm quorum nghiêm ngặt thỏa mãn: W (${writeQuorum}) + R (${readQuorum}) = ${writeQuorum + readQuorum} > N (${replicationFactor}), đảm bảo ít nhất ${evaluation.guaranteedOverlapCount} node giao nhau. Số node khả dụng = ${evaluation.reachableNodes} (ghi khả dụng=${String(evaluation.writesAvailable)}, đọc khả dụng=${String(evaluation.readsAvailable)}).`
        : `Nguy cơ đọc dữ liệu cũ: W (${writeQuorum}) + R (${readQuorum}) = ${writeQuorum + readQuorum} <= N (${replicationFactor}), nên tập quorum đọc và ghi có thể tách rời (0 node giao nhau đảm bảo).`,
    evaluation.summary,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "Trình khám phá Giao điểm Quorum (W + R > N)",
            "Quorum Intersection Explorer (W + R > N)",
          )}
        </Badge>
        <Badge variant={evaluation.strictQuorumOverlap ? "success" : "warning"}>
          W ({writeQuorum}) + R ({readQuorum}) = {writeQuorum + readQuorum}{" "}
          {evaluation.strictQuorumOverlap ? ">" : "<="} N ({replicationFactor})
        </Badge>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "N (Số Replica):", "N (Replicas):")}
          </span>
          {([3, 5] as const).map((n) => (
            <Button
              key={n}
              type="button"
              size="sm"
              variant={replicationFactor === n ? "default" : "outline"}
              onClick={() => handleChangeN(n)}
              className="h-6 px-2.5 font-mono-tabular text-[11px]"
            >
              {n}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "W (Ghi):", "W (Write):")}
          </span>
          {nodeValues.map((w) => (
            <Button
              key={w}
              type="button"
              size="sm"
              variant={writeQuorum === w ? "secondary" : "outline"}
              onClick={() => setWriteQuorum(w)}
              className="h-6 px-2 font-mono-tabular text-[11px]"
            >
              {w}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "R (Đọc):", "R (Read):")}
          </span>
          {nodeValues.map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={readQuorum === r ? "secondary" : "outline"}
              onClick={() => setReadQuorum(r)}
              className="h-6 px-2 font-mono-tabular text-[11px]"
            >
              {r}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">
            {tBi(locale, "Node khỏe mạnh:", "Healthy Nodes:")}
          </span>
          {[0, ...nodeValues].map((h) => (
            <Button
              key={h}
              type="button"
              size="sm"
              variant={healthyNodes === h ? (h < replicationFactor ? "danger" : "default") : "outline"}
              onClick={() => setHealthyNodes(h)}
              className="h-6 px-2 font-mono-tabular text-[11px]"
            >
              {h}/{replicationFactor}
            </Button>
          ))}
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Giao điểm đảm bảo", "Guaranteed Overlap")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.guaranteedOverlapCount > 0 ? "text-success" : "text-danger",
            )}
          >
            {evaluation.guaranteedOverlapCount} {tBi(locale, "node", "node(s)")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tính sẵn sàng Ghi", "Write Availability")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.writesAvailable ? "text-success" : "text-danger",
            )}
          >
            {evaluation.writesAvailable
              ? tBi(locale, "KHẢ DỤNG", "AVAILABLE")
              : tBi(locale, "BỊ CHẶN", "BLOCKED")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tính sẵn sàng Đọc", "Read Availability")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.readsAvailable ? "text-success" : "text-danger",
            )}
          >
            {evaluation.readsAvailable
              ? tBi(locale, "KHẢ DỤNG", "AVAILABLE")
              : tBi(locale, "BỊ CHẶN", "BLOCKED")}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Rủi ro đọc cũ", "Stale Read Risk")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.staleReadRisk ? "text-danger" : "text-success",
            )}
          >
            {evaluation.staleReadRisk
              ? tBi(locale, "CÓ (Tách rời)", "YES (Disjoint)")
              : tBi(locale, "KHÔNG (Giao nhau)", "NO (Overlap)")}
          </div>
        </div>
      </div>

      {/* Worst-case subset visualization */}
      <div className="rounded border border-border bg-background/70 p-3 space-y-2.5">
        <div className="text-xs font-semibold text-foreground">
          {tBi(
            locale,
            "Mô phỏng tập con Quorum Đọc/Ghi trường hợp xấu nhất",
            "Worst-Case Read/Write Quorum Subset Simulation",
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: replicationFactor }, (_, idx) => {
            const nodeId = `node-${idx}`;
            const isHealthy = idx < healthyNodes;
            const inWrite = writeSet.has(nodeId);
            const inRead = readSet.has(nodeId);
            const inOverlap = overlapSet.has(nodeId);

            return (
              <div
                key={nodeId}
                className={cn(
                  "rounded border p-2.5 text-xs space-y-1.5",
                  !isHealthy
                    ? "border-danger/50 bg-danger-muted/15 opacity-75"
                    : inOverlap
                      ? "border-success/60 bg-success-muted/15"
                      : "border-border bg-surface",
                )}
              >
                <div className="flex items-center justify-between font-mono-tabular">
                  <span className="flex items-center gap-1 font-semibold text-foreground">
                    <Server className="h-3 w-3 text-accent" />
                    {nodeId}
                  </span>
                  <Badge variant={isHealthy ? "success" : "danger"}>
                    {isHealthy ? "UP" : "DOWN"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1">
                  {inWrite && (
                    <Badge variant="accent">{tBi(locale, "Ghi (v2)", "Write (v2)")}</Badge>
                  )}
                  {inRead && <Badge variant="muted">{tBi(locale, "Đọc", "Read")}</Badge>}
                  {inOverlap && (
                    <Badge variant="success">{tBi(locale, "Giao nhau", "Overlap")}</Badge>
                  )}
                  {!inWrite && !inRead && (
                    <Badge variant="muted">{tBi(locale, "Rảnh (v1)", "Idle (v1)")}</Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">{localizedSummary}</p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách giao điểm Quorum",
          "Quorum Overlap Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Cấu hình giao điểm Quorum nghiêm ngặt (W + R > N)",
          "Challenge: Configure Strict Quorum Overlap (W + R > N)",
        )}
        instructions={tBi(
          locale,
          "Chọn W và R cho N=3 (hoặc N=5) sao cho W + R > N (ví dụ N=3, W=2, R=2 chịu lỗi được 1 node sập) trong khi vẫn đảm bảo cả đọc và ghi đều khả dụng.",
          "Choose W and R for N=3 (or N=5) so W + R > N (e.g., N=3, W=2, R=2 tolerating 1 down node) while keeping both writes and reads available.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. Two-Phase Commit (2PC) Visualizer
// ---------------------------------------------------------------------------

const PARTICIPANT_IDS: ReadonlyArray<string> = ["orders-db", "inventory-db", "ledger-db"];

function TwoPhaseCommitPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<TwoPhaseCommitModel | null>(null);
  if (!modelRef.current) {
    modelRef.current = new TwoPhaseCommitModel(PARTICIPANT_IDS);
  }

  const [txCounter, setTxCounter] = React.useState<number>(1);
  const [snapshot, setSnapshot] = React.useState(() => modelRef.current!.getSnapshot());
  const [observedCrash, setObservedCrash] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (snapshot.phase === "BLOCKED_COORDINATOR_CRASH") {
      setObservedCrash(true);
    }
  }, [snapshot.phase]);

  React.useEffect(() => {
    if (observedCrash && !challengePassed) {
      onChallengePassed();
    }
  }, [observedCrash, challengePassed, onChallengePassed]);

  const handleStartTx = (): void => {
    const model = modelRef.current;
    if (!model) {
      return;
    }
    const nextId = `tx-${String(txCounter).padStart(3, "0")}`;
    setTxCounter((c) => c + 1);
    setSnapshot(model.startTransaction(nextId));
  };

  const handleVoteAllYes = (): void => {
    const model = modelRef.current;
    if (!model) {
      return;
    }
    for (const id of PARTICIPANT_IDS) {
      model.receiveParticipantVote(id, "YES");
    }
    setSnapshot(model.getSnapshot());
  };

  const handleVoteNoInventory = (): void => {
    const model = modelRef.current;
    if (!model) {
      return;
    }
    model.receiveParticipantVote("orders-db", "YES");
    model.receiveParticipantVote("inventory-db", "NO");
    model.receiveParticipantVote("ledger-db", "YES");
    setSnapshot(model.getSnapshot());
  };

  const handleAdvancePhase = (): void => {
    const model = modelRef.current;
    if (!model) {
      return;
    }
    setSnapshot(model.advancePhase());
  };

  const handleCrashCoordinator = (): void => {
    const model = modelRef.current;
    if (!model) {
      return;
    }
    setSnapshot(model.advancePhase({ crashCoordinatorAfterPrepare: true }));
  };

  const handleReset = (): void => {
    const model = modelRef.current;
    if (!model) {
      return;
    }
    setSnapshot(model.reset());
  };

  const allVotedYes = PARTICIPANT_IDS.every((id) => snapshot.votes[id] === "YES");
  const canCrashAfterPrepare =
    snapshot.phase === "PREPARED" || (snapshot.phase === "PREPARING" && allVotedYes);

  const phaseBadgeVariant = (
    phase: TwoPhaseCommitPhase,
  ): "default" | "accent" | "success" | "warning" | "danger" => {
    if (phase === "COMMITTED") {
      return "success";
    }
    if (phase === "BLOCKED_COORDINATOR_CRASH") {
      return "danger";
    }
    if (phase === "ABORTED") {
      return "warning";
    }
    if (phase === "IDLE") {
      return "default";
    }
    return "accent";
  };

  const localizedExplanation = React.useMemo(() => {
    if (locale === "en") {
      return snapshot.explanation;
    }
    const tx = snapshot.txId ?? "";
    const noVoter = snapshot.participantIds.find((id) => snapshot.votes[id] === "NO");
    switch (snapshot.phase) {
      case "IDLE":
        return "Coordinator đang ở trạng thái IDLE; mọi khóa của các participant đều đã được giải phóng.";
      case "PREPARING":
        if (noVoter) {
          return `Participant ${noVoter} đã bỏ phiếu NO; coordinator sẽ hủy (ABORT) giao dịch ở bước chuyển pha tiếp theo.`;
        }
        if (allVotedYes) {
          return "Tất cả participant đã bỏ phiếu YES và đang giữ khóa chờ quyết định của coordinator.";
        }
        return `Đang ở pha PREPARING cho ${tx}: chờ các participant bỏ phiếu YES/NO.`;
      case "PREPARED":
        return "Tất cả participant đã bỏ phiếu YES -> PREPARED. Coordinator sẵn sàng bước vào pha COMMITTING.";
      case "COMMITTING":
        return "Coordinator đã ghi log quyết định COMMIT và bước vào pha COMMITTING.";
      case "COMMITTED":
        return `Giao dịch ${tx} đã COMMITTED trên toàn bộ participant; mọi khóa đã được giải phóng.`;
      case "ABORTED":
        return `Giao dịch ${tx} đã ABORTED sạch sẽ vì có ít nhất một participant bỏ phiếu NO; mọi khóa đã được giải phóng.`;
      case "BLOCKED_COORDINATOR_CRASH":
        return `BỊ NGHẼN (BLOCKED): Coordinator bị sập ở trạng thái PREPARED sau khi toàn bộ participant bỏ phiếu YES. Các participant phải giữ ${snapshot.heldLockCount} khóa vô thời hạn cho đến khi coordinator khôi phục.`;
    }
  }, [locale, snapshot, allVotedYes]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(
              locale,
              "Phòng lab Coordinator Two-Phase Commit (2PC)",
              "Two-Phase Commit (2PC) Coordinator Lab",
            )}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {snapshot.txId ?? tBi(locale, "Chưa có tx hoạt động", "No active tx")}
          </span>
        </div>
        <Badge variant={phaseBadgeVariant(snapshot.phase)} className="font-mono-tabular">
          {snapshot.phase}
        </Badge>
      </div>

      {/* Step-by-step buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          size="sm"
          variant="default"
          disabled={
            snapshot.phase !== "IDLE" &&
            snapshot.phase !== "COMMITTED" &&
            snapshot.phase !== "ABORTED"
          }
          onClick={handleStartTx}
          className="h-7 px-2.5 text-[11px]"
        >
          {tBi(locale, "Bắt đầu Tx", "Start Tx")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={snapshot.phase !== "PREPARING"}
          onClick={handleVoteAllYes}
          className="h-7 px-2.5 text-[11px]"
        >
          {tBi(locale, "Bỏ phiếu YES (Tất cả)", "Vote YES (All)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={snapshot.phase !== "PREPARING"}
          onClick={handleVoteNoInventory}
          className="h-7 px-2.5 text-[11px]"
        >
          {tBi(locale, "Bỏ phiếu NO (Inventory)", "Vote NO (Inventory)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="default"
          disabled={
            snapshot.phase === "IDLE" ||
            snapshot.phase === "COMMITTED" ||
            snapshot.phase === "ABORTED" ||
            snapshot.phase === "BLOCKED_COORDINATOR_CRASH"
          }
          onClick={handleAdvancePhase}
          className="h-7 px-2.5 text-[11px]"
        >
          {tBi(locale, "Chuyển pha tiếp", "Advance Phase")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          disabled={!canCrashAfterPrepare}
          onClick={handleCrashCoordinator}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <Skull className="h-3.5 w-3.5" />
          {tBi(locale, "Làm sập Coordinator sau Prepare", "Crash Coordinator After Prepare")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      {/* Coordinator + Participants */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
        <div
          className={cn(
            "rounded border p-3 space-y-1.5",
            snapshot.coordinatorCrashed
              ? "border-danger/60 bg-danger-muted/15"
              : "border-border bg-background/70",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">Coordinator</span>
            <Badge variant={snapshot.coordinatorCrashed ? "danger" : "success"}>
              {snapshot.coordinatorCrashed
                ? tBi(locale, "ĐÃ SẬP", "CRASHED")
                : tBi(locale, "HOẠT ĐỘNG", "ALIVE")}
            </Badge>
          </div>
          <div className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(locale, "Khóa đang giữ:", "Held Locks:")} {snapshot.heldLockCount} /{" "}
            {snapshot.participantIds.length}
          </div>
          <div className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(locale, "Bị nghẽn:", "Blocked:")}{" "}
            {snapshot.isBlocked
              ? tBi(locale, "CÓ (Đang kẹt)", "YES (Stuck)")
              : tBi(locale, "KHÔNG", "NO")}
          </div>
        </div>

        {snapshot.participantIds.map((participantId) => {
          const vote = snapshot.votes[participantId] ?? "PENDING";
          const lockHeld = snapshot.locksHeldByParticipant[participantId] ?? false;
          return (
            <div
              key={participantId}
              className={cn(
                "rounded border p-3 space-y-1.5",
                lockHeld && snapshot.isBlocked
                  ? "border-warning/60 bg-warning-muted/15"
                  : "border-border bg-background/70",
              )}
            >
              <div className="flex items-center justify-between font-mono-tabular">
                <span className="font-semibold text-foreground">{participantId}</span>
                <Badge
                  variant={
                    vote === "YES" ? "success" : vote === "NO" ? "danger" : "muted"
                  }
                >
                  {tBi(locale, "Phiếu:", "Vote:")} {vote}
                </Badge>
              </div>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
                {lockHeld ? (
                  <>
                    <Lock className="h-3.5 w-3.5 text-warning" />
                    <span className="text-warning">
                      {tBi(locale, "Đang GIỮ Row Lock", "Row Lock HELD")}
                    </span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5 text-success" />
                    <span className="text-muted-foreground">
                      {tBi(locale, "Đã nhả khóa", "Lock Released")}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="rounded border border-border bg-background/60 p-3 text-xs text-muted-foreground leading-relaxed">
        {localizedExplanation}
      </p>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách rủi ro nghẽn 2PC",
          "2PC Blocking Hazard Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Kích hoạt trạng thái nghẽn khi Coordinator sập trong 2PC",
          "Challenge: Trigger the 2PC Coordinator Crash Blocking State",
        )}
        instructions={tBi(
          locale,
          'Nhấn "Bắt đầu Tx" -> "Bỏ phiếu YES (Tất cả)" -> "Làm sập Coordinator sau Prepare" để quan sát BLOCKED_COORDINATOR_CRASH khi các participant bị kẹt giữ khóa vô thời hạn.',
          "Click 'Start Tx' -> 'Vote YES (All)' -> 'Crash Coordinator After Prepare' to observe BLOCKED_COORDINATOR_CRASH where participants hold locks indefinitely.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main DistributedDataVisualizer Switch
// ---------------------------------------------------------------------------

export function DistributedDataVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: DistributedDataVisualizerProps): React.JSX.Element {
  const locale = useLocale();
  return (
    <div className="rounded-md border border-border bg-surface p-4">
      {scenarioKey === "database-sharding" && (
        <DatabaseShardingPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey === "partitioning-strategies" && (
        <PartitioningStrategiesPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey === "cap-theorem" && (
        <CapTheoremPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey === "pacelc-theorem" && (
        <PacelcTheoremPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey === "strong-vs-eventual-consistency" && (
        <ReplicationConsistencyPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey === "quorum-reads-and-writes" && (
        <QuorumReadsWritesPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey === "two-phase-commit" && (
        <TwoPhaseCommitPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      )}
      {scenarioKey !== "database-sharding" &&
        scenarioKey !== "partitioning-strategies" &&
        scenarioKey !== "cap-theorem" &&
        scenarioKey !== "pacelc-theorem" &&
        scenarioKey !== "strong-vs-eventual-consistency" &&
        scenarioKey !== "quorum-reads-and-writes" &&
        scenarioKey !== "two-phase-commit" && (
          <div className="text-xs text-muted-foreground">
            {tBi(
              locale,
              "Kịch bản dữ liệu phân tán chưa được hỗ trợ:",
              "Unsupported distributed data scenario:",
            )}{" "}
            <span className="font-mono-tabular">{scenarioKey}</span>
          </div>
        )}
    </div>
  );
}
