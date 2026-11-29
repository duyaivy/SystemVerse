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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">Horizontal Database Sharding Explorer</Badge>
        <span className="font-mono-tabular text-[11px] text-muted-foreground">
          {routingResult.totalKeys} routed requests · Hash Shard Key
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Shard Count:</span>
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
          <span className="text-muted-foreground">Workload Skew:</span>
          <Button
            type="button"
            size="sm"
            variant={workloadSkew === "uniform" ? "default" : "outline"}
            onClick={() => setWorkloadSkew("uniform")}
            className="h-6 px-2.5 text-[11px]"
          >
            Uniform Tenants
          </Button>
          <Button
            type="button"
            size="sm"
            variant={workloadSkew === "celebrity" ? "danger" : "outline"}
            onClick={() => setWorkloadSkew("celebrity")}
            className="h-6 px-2.5 text-[11px]"
          >
            Celebrity Hot Key
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Query Pattern:</span>
          <Button
            type="button"
            size="sm"
            variant={queryPattern === "point_by_shard_key" ? "default" : "outline"}
            onClick={() => setQueryPattern("point_by_shard_key")}
            className="h-6 px-2.5 text-[11px]"
          >
            Single-Key Lookup
          </Button>
          <Button
            type="button"
            size="sm"
            variant={queryPattern === "scatter_gather" ? "default" : "outline"}
            onClick={() => setQueryPattern("scatter_gather")}
            className="h-6 px-2.5 text-[11px]"
          >
            Scatter-Gather Range
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Skew Ratio (max / avg)</div>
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
          <div className="text-[10px] text-muted-foreground">Hot Shard ID</div>
          <div className="text-sm font-semibold text-foreground">
            {routingResult.hotShardId ?? "none"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Cross-Shard Query Cost</div>
          <div
            className={cn(
              "text-sm font-semibold",
              routingResult.crossShardQueryCost === 1 ? "text-success" : "text-warning",
            )}
          >
            {routingResult.crossShardQueryCost} / {routingResult.shardCount} shard(s)
          </div>
        </div>
      </div>

      {/* Per-shard bars */}
      <div className="rounded border border-border bg-background/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">Per-Shard Key Distribution</span>
          <span>
            {queryPattern === "scatter_gather"
              ? "Query fans out to ALL shards"
              : "Query routed directly to 1 shard"}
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
                        {queryPattern === "scatter_gather" ? "Fan-out" : "Direct"}
                      </Badge>
                    )}
                  </span>
                  <span className="text-muted-foreground">{bucket.keyCount} keys</span>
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
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {routingResult.explanation}
        </p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="Sharding Scale & Routing Challenge Passed"
        pendingTitle="Challenge: Eliminate Hot-Key Skew & Scatter-Gather"
        instructions="Scale to 4+ shards, switch Workload Skew to Uniform Tenants (skewRatio < 2), and verify a Single-Key Lookup touches only 1 shard (crossShardQueryCost = 1)."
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">Partitioning Strategy & Hot-Spot Comparator</Badge>
        <span className="font-mono-tabular text-[11px] text-muted-foreground">
          4 Shards · {routingResult.totalKeys} Keys
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground">Strategy:</span>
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
          <span className="text-muted-foreground">Key Pattern:</span>
          <Button
            type="button"
            size="sm"
            variant={keyDistribution === "sequential" ? "secondary" : "outline"}
            onClick={() => setKeyDistribution("sequential")}
            className="h-6 px-2.5 text-[11px]"
          >
            Sequential Time-Series Keys
          </Button>
          <Button
            type="button"
            size="sm"
            variant={keyDistribution === "uuid" ? "secondary" : "outline"}
            onClick={() => setKeyDistribution("uuid")}
            className="h-6 px-2.5 text-[11px]"
          >
            Random UUID Keys
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Skew Ratio</div>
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
            {routingResult.hotShardId ?? "none"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Range Scan Cost</div>
          <div
            className={cn(
              "text-sm font-semibold",
              routingResult.rangeQueryCost === 1 ? "text-success" : "text-warning",
            )}
          >
            {routingResult.rangeQueryCost} / 4 shard(s)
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
                  {isHotSpot && <Badge variant="danger">WRITE HOT-SPOT</Badge>}
                </span>
                <span className="text-muted-foreground">
                  {bucket.keyCount} keys{" "}
                  {bucket.keys[0] ? `(e.g. ${bucket.keys[0]})` : "(empty)"}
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
          {routingResult.explanation}
        </p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="Partitioning Trade-Off Challenge Passed"
        pendingTitle="Challenge: Fix Sequential Time-Series Hot-Spotting"
        instructions="Observe how Range partitioning hot-spots shard-3 on Sequential Time-Series Keys, then switch to Hash or Consistent Hash to achieve skewRatio <= 1.8."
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">CAP Theorem Interactive Partition Lab</Badge>
        <Badge
          variant={
            verdict.capMode === "C+A (No Partition)"
              ? "success"
              : verdict.capMode === "CP"
                ? "warning"
                : "danger"
          }
        >
          Active Mode: {verdict.capMode}
        </Badge>
      </div>

      {/* Misconception warning banner */}
      <div className="rounded border border-accent/30 bg-accent-muted/20 p-3 text-xs space-y-1">
        <div className="font-semibold text-accent">Core Principle (Correcting CAP Misconception)</div>
        <p className="text-foreground/90 leading-relaxed">{verdict.misconceptionWarning}</p>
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
            ? "Heal Network Partition (Restore Link)"
            : "Disconnect Network Regions (Inject Partition P)"}
        </Button>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Choice During Partition:</span>
          <Button
            type="button"
            size="sm"
            variant={consistencyPreference === "C" ? "default" : "outline"}
            onClick={() => setConsistencyPreference("C")}
            className="h-7 px-2.5 text-[11px]"
          >
            CP — Preserve Consistency {testedCp ? "✓" : ""}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={consistencyPreference === "A" ? "default" : "outline"}
            onClick={() => setConsistencyPreference("A")}
            className="h-7 px-2.5 text-[11px]"
          >
            AP — Preserve Availability {testedAp ? "✓" : ""}
          </Button>
        </div>
      </div>

      {/* Visual Region Split */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-center">
        <div className="rounded border border-border bg-background/70 p-3 space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">US-East (Majority · 2 nodes)</span>
            <Badge variant="success">Write OK</Badge>
          </div>
          <p className="font-mono-tabular text-[11px] text-muted-foreground">
            Quorum reachable: serves{" "}
            {networkPartitioned && consistencyPreference === "A" ? "local v2 (A)" : "latest v2"}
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
            {networkPartitioned ? "PARTITION P ACTIVE" : "LINK HEALTHY (NO P)"}
          </Badge>
        </div>

        <div className="rounded border border-border bg-background/70 p-3 space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">EU-West (Minority · 1 node)</span>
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
                ? "Synced"
                : consistencyPreference === "C"
                  ? "503 Blocked"
                  : "Divergent Write"}
            </Badge>
          </div>
          <p className="font-mono-tabular text-[11px] text-muted-foreground">
            {!networkPartitioned
              ? "Connected: both C & A hold"
              : consistencyPreference === "C"
                ? "Rejects writes to prevent split-brain"
                : "Accepts local v2' (split-brain)"}
          </p>
        </div>
      </div>

      {/* Verdict grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">capMode</div>
          <div className="text-sm font-semibold text-accent">{verdict.capMode}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">writeOutcomeOnMinority</div>
          <div className="text-[11px] font-semibold text-foreground">
            {verdict.writeOutcomeOnMinority}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">readConsistency</div>
          <div className="text-[11px] font-semibold text-foreground">
            {verdict.readConsistency}
          </div>
        </div>
      </div>

      <p className="rounded border border-border bg-background/60 p-3 text-xs text-muted-foreground leading-relaxed">
        {verdict.summary}
      </p>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="CAP Partition Trade-Off Challenge Passed"
        pendingTitle="Challenge: Test Both CP & AP Under Active Partition"
        instructions="Click 'Disconnect Network Regions (Inject Partition P)' and test both CP — Preserve Consistency and AP — Preserve Availability while partitioned."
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
      ? "Amazon DynamoDB (eventual mode), Apache Cassandra"
      : verdict.pacelcLabel === "PC/EC"
        ? "Google Spanner, CockroachDB, etcd"
        : verdict.pacelcLabel === "PA/EC"
          ? "MongoDB (configurable write concern), PNUTS"
          : "Tunable quorum systems prioritizing C during P, L when healthy";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">PACELC Latency vs Consistency Explorer</Badge>
        <Badge variant="default" className="font-mono-tabular">
          Classification: {verdict.pacelcLabel}
        </Badge>
      </div>

      {/* Controls */}
      <div className="space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Network State:</span>
          <Button
            type="button"
            size="sm"
            variant={!networkPartitioned ? "default" : "outline"}
            onClick={() => setNetworkPartitioned(false)}
            className="h-6 px-2.5 text-[11px]"
          >
            Healthy (Else)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={networkPartitioned ? "danger" : "outline"}
            onClick={() => setNetworkPartitioned(true)}
            className="h-6 px-2.5 text-[11px]"
          >
            Partitioned (P)
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">If Partition (P →):</span>
            <Button
              type="button"
              size="sm"
              variant={consistencyPreference === "A" ? "secondary" : "outline"}
              onClick={() => setConsistencyPreference("A")}
              className="h-6 px-2.5 text-[11px]"
            >
              A (Availability)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={consistencyPreference === "C" ? "secondary" : "outline"}
              onClick={() => setConsistencyPreference("C")}
              className="h-6 px-2.5 text-[11px]"
            >
              C (Consistency)
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Else Normal (E →):</span>
            <Button
              type="button"
              size="sm"
              variant={elsePreference === "L" ? "secondary" : "outline"}
              onClick={() => setElsePreference("L")}
              className="h-6 px-2.5 text-[11px]"
            >
              L — Low Latency
            </Button>
            <Button
              type="button"
              size="sm"
              variant={elsePreference === "C" ? "secondary" : "outline"}
              onClick={() => setElsePreference("C")}
              className="h-6 px-2.5 text-[11px]"
            >
              C — Strong Consistency
            </Button>
          </div>
        </div>
      </div>

      {/* Comparison cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">PACELC Profile</div>
          <div className="text-sm font-semibold text-accent">{verdict.pacelcLabel}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Latency Tier</div>
          <div className="text-[11px] font-semibold text-foreground">{verdict.latencyTier}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Read Consistency</div>
          <div className="text-[11px] font-semibold text-foreground">
            {verdict.readConsistency}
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
          <div className="font-semibold text-foreground">PA/EL Archetype (Dynamo / Cassandra)</div>
          <p className="text-[11px] text-muted-foreground">
            Optimizes local low-latency acknowledgments during normal operation (E→L) and stays
            writable on both sides during partitions (P→A).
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
          <div className="font-semibold text-foreground">PC/EC Archetype (Spanner / CockroachDB)</div>
          <p className="text-[11px] text-muted-foreground">
            Pays cross-AZ/region quorum RTT during normal operation (E→C) to guarantee linearizable
            reads, and blocks minority partitions (P→C).
          </p>
        </div>
      </div>

      <div className="rounded border border-border bg-background/60 p-3 text-xs space-y-1">
        <div className="font-medium text-foreground">Real-World Match: {realWorldMapping}</div>
        <p className="text-muted-foreground leading-relaxed">{verdict.summary}</p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="PACELC Classification Challenge Passed"
        pendingTitle="Challenge: Compare PA/EL and Configure PC/EC in Healthy Mode"
        instructions="After inspecting PA/EL (default), configure PC/EC (If Partition -> C, Else Normal -> C) while Network State is Healthy (Else)."
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Strong vs Eventual Consistency Visualizer
// ---------------------------------------------------------------------------

const REPLICATED_KEY = "user:42:balance";

function ReplicationConsistencyPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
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
          <Badge variant="accent">Primary-Replica Consistency & Durability Lab</Badge>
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
          Reset
        </Button>
      </div>

      {/* Config controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Mode:</span>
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
          <span className="text-muted-foreground">Replica Lag:</span>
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
          {regionPartitioned ? "Reconnect Network Regions" : "Disconnect Network Regions"}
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
          Write Key ({REPLICATED_KEY})
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleReadFromReplica}
          className="h-7 px-3 text-[11px]"
        >
          Read From Replica
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleAdvanceTime}
          className="h-7 px-3 text-[11px]"
        >
          Advance Time (+200ms)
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
          Crash Primary
        </Button>
      </div>

      {/* Cluster status */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Primary Status</div>
          <div
            className={cn(
              "text-sm font-semibold",
              snapshot.primaryCrashed ? "text-danger" : "text-success",
            )}
          >
            {snapshot.primaryCrashed ? "CRASHED" : "ONLINE"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Pending Async Queue</div>
          <div className="text-sm font-semibold text-warning">
            {snapshot.pendingReplicationCount} write(s)
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Lost Writes (Crash)</div>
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
          <div className="text-[10px] text-muted-foreground">Session Version</div>
          <div className="text-sm font-semibold text-accent">
            {lastSessionVersion !== undefined ? `v${lastSessionVersion}` : "none"}
          </div>
        </div>
      </div>

      {/* Write & Read outcomes */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
        <div className="rounded border border-border bg-background/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">Latest Write Outcome</span>
            {lastWriteResult && (
              <Badge variant={lastWriteResult.accepted ? "success" : "danger"}>
                {lastWriteResult.status}
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {lastWriteResult
              ? `${lastWriteResult.reason} (modeled write latency: ${lastWriteResult.modeledWriteLatencyMs} ms)`
              : "Click 'Write Key' to commit a versioned update to Primary."}
          </p>
        </div>

        <div className="rounded border border-border bg-background/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">Latest Read Diagnosis</span>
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
                  ? "Stale Read (Temporary Lag)"
                  : lastReadResult.readStatus === "permanent_data_loss"
                    ? "Permanent Data Loss (Unreplicated Crash)"
                    : lastReadResult.readStatus === "fresh"
                      ? "Fresh Read"
                      : lastReadResult.readStatus}
              </Badge>
            )}
          </div>
          {lastReadResult ? (
            <div className="space-y-1 text-[11px]">
              <div className="font-mono-tabular text-foreground">
                Target: {routedViaRyow ? "primary (RYOW session pin)" : lastReadResult.target} ·
                Value: {lastReadResult.value ?? "<none>"} (v{lastReadResult.version})
                {lastReadResult.latestPrimaryVersion !== null &&
                  ` · Primary has v${lastReadResult.latestPrimaryVersion}`}
              </div>
              <p className="text-muted-foreground leading-relaxed">{lastReadResult.explanation}</p>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Click &apos;Read From Replica&apos; after writing to inspect lag vs data loss.
            </p>
          )}
        </div>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="Consistency & Replication Challenge Passed"
        pendingTitle="Challenge: Observe a Stale Read, Then Eliminate It"
        instructions="1) In Async mode with >=150ms lag, click Write Key then Read From Replica to observe a Stale Read (Temporary Lag). 2) Enable Session Read-Your-Own-Writes (or Sync mode + Write) and Read again to achieve a Fresh Read."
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">Quorum Intersection Explorer (W + R &gt; N)</Badge>
        <Badge variant={evaluation.strictQuorumOverlap ? "success" : "warning"}>
          W ({writeQuorum}) + R ({readQuorum}) = {writeQuorum + readQuorum}{" "}
          {evaluation.strictQuorumOverlap ? ">" : "<="} N ({replicationFactor})
        </Badge>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">N (Replicas):</span>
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
          <span className="text-muted-foreground">W (Write):</span>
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
          <span className="text-muted-foreground">R (Read):</span>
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
          <span className="text-muted-foreground">Healthy Nodes:</span>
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
          <div className="text-[10px] text-muted-foreground">Guaranteed Overlap</div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.guaranteedOverlapCount > 0 ? "text-success" : "text-danger",
            )}
          >
            {evaluation.guaranteedOverlapCount} node(s)
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Write Availability</div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.writesAvailable ? "text-success" : "text-danger",
            )}
          >
            {evaluation.writesAvailable ? "AVAILABLE" : "BLOCKED"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Read Availability</div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.readsAvailable ? "text-success" : "text-danger",
            )}
          >
            {evaluation.readsAvailable ? "AVAILABLE" : "BLOCKED"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">Stale Read Risk</div>
          <div
            className={cn(
              "text-sm font-semibold",
              evaluation.staleReadRisk ? "text-danger" : "text-success",
            )}
          >
            {evaluation.staleReadRisk ? "YES (Disjoint)" : "NO (Overlap)"}
          </div>
        </div>
      </div>

      {/* Worst-case subset visualization */}
      <div className="rounded border border-border bg-background/70 p-3 space-y-2.5">
        <div className="text-xs font-semibold text-foreground">
          Worst-Case Read/Write Quorum Subset Simulation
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
                  {inWrite && <Badge variant="accent">Write (v2)</Badge>}
                  {inRead && <Badge variant="muted">Read</Badge>}
                  {inOverlap && <Badge variant="success">Overlap</Badge>}
                  {!inWrite && !inRead && <Badge variant="muted">Idle (v1)</Badge>}
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">{evaluation.summary}</p>
      </div>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="Quorum Overlap Challenge Passed"
        pendingTitle="Challenge: Configure Strict Quorum Overlap (W + R > N)"
        instructions="Choose W and R for N=3 (or N=5) so W + R > N (e.g., N=3, W=2, R=2 tolerating 1 down node) while keeping both writes and reads available."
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">Two-Phase Commit (2PC) Coordinator Lab</Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {snapshot.txId ?? "No active tx"}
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
          Start Tx
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={snapshot.phase !== "PREPARING"}
          onClick={handleVoteAllYes}
          className="h-7 px-2.5 text-[11px]"
        >
          Vote YES (All)
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={snapshot.phase !== "PREPARING"}
          onClick={handleVoteNoInventory}
          className="h-7 px-2.5 text-[11px]"
        >
          Vote NO (Inventory)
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
          Advance Phase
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
          Crash Coordinator After Prepare
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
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
              {snapshot.coordinatorCrashed ? "CRASHED" : "ALIVE"}
            </Badge>
          </div>
          <div className="font-mono-tabular text-[11px] text-muted-foreground">
            Held Locks: {snapshot.heldLockCount} / {snapshot.participantIds.length}
          </div>
          <div className="font-mono-tabular text-[11px] text-muted-foreground">
            Blocked: {snapshot.isBlocked ? "YES (Stuck)" : "NO"}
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
                  Vote: {vote}
                </Badge>
              </div>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
                {lockHeld ? (
                  <>
                    <Lock className="h-3.5 w-3.5 text-warning" />
                    <span className="text-warning">Row Lock HELD</span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5 text-success" />
                    <span className="text-muted-foreground">Lock Released</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="rounded border border-border bg-background/60 p-3 text-xs text-muted-foreground leading-relaxed">
        {snapshot.explanation}
      </p>

      <ChallengeBanner
        passed={challengePassed}
        passedTitle="2PC Blocking Hazard Challenge Passed"
        pendingTitle="Challenge: Trigger the 2PC Coordinator Crash Blocking State"
        instructions="Click 'Start Tx' -> 'Vote YES (All)' -> 'Crash Coordinator After Prepare' to observe BLOCKED_COORDINATOR_CRASH where participants hold locks indefinitely."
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
            Unsupported distributed data scenario: <span className="font-mono-tabular">{scenarioKey}</span>
          </div>
        )}
    </div>
  );
}
