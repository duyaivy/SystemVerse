"use client";

import * as React from "react";
import { Plus, Minus, ShieldCheck, AlertTriangle } from "lucide-react";
import { ConsistentHashRing, fnv1a32 } from "@/engine";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ConsistentHashRingVisualizerProps {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

const ALL_CANDIDATE_NODES = ["shard-a", "shard-b", "shard-c", "shard-d", "shard-e"] as const;
const NODE_COLORS: Readonly<Record<string, string>> = {
  "shard-a": "#22d3ee",
  "shard-b": "#34d399",
  "shard-c": "#f59e0b",
  "shard-d": "#a78bfa",
  "shard-e": "#f472b6",
};

const SAMPLE_KEYS = Array.from({ length: 120 }, (_, i) => `tenant-key:${i + 1}`);
const UINT32_MAX = 0xffffffff;

export function ConsistentHashRingVisualizer({
  challengePassed,
  onChallengePassed,
}: ConsistentHashRingVisualizerProps): React.JSX.Element {
  const locale = useLocale();
  const [activeNodes, setActiveNodes] = React.useState<readonly string[]>([
    "shard-a",
    "shard-b",
    "shard-c",
  ]);
  const [vnodes, setVnodes] = React.useState<number>(8);
  const [probeKey, setProbeKey] = React.useState<string>("session:42");
  const [baselineNodes] = React.useState<readonly string[]>(["shard-a", "shard-b", "shard-c"]);

  const analysis = React.useMemo(() => {
    const ring = new ConsistentHashRing(vnodes, activeNodes);
    const counts = ring.measureKeyDistribution(SAMPLE_KEYS);
    const redistribution = ConsistentHashRing.compareRedistribution(
      baselineNodes,
      activeNodes,
      SAMPLE_KEYS,
      vnodes,
    );

    const naiveMovedCount = SAMPLE_KEYS.filter((k) => {
      const h = fnv1a32(k);
      return baselineNodes[h % baselineNodes.length] !== activeNodes[h % Math.max(1, activeNodes.length)];
    }).length;

    const ownerCounts = Object.values(counts);
    const idealPerNode = SAMPLE_KEYS.length / Math.max(1, activeNodes.length);
    const maxSkewRatio =
      idealPerNode > 0
        ? Math.max(...ownerCounts.map((c) => Math.abs(c - idealPerNode) / idealPerNode))
        : 0;

    return {
      ring,
      counts,
      redistribution,
      naiveMovedPct: Math.round((naiveMovedCount / SAMPLE_KEYS.length) * 100),
      consistentMovedPct: Math.round(redistribution.movedFraction * 100),
      maxSkewPct: Math.round(maxSkewRatio * 100),
      probeOwner: ring.getNodeForKey(probeKey),
      probeHash: fnv1a32(probeKey),
    };
  }, [activeNodes, baselineNodes, vnodes, probeKey]);

  const challengeMetNow =
    activeNodes.length >= 4 && vnodes >= 16 && analysis.consistentMovedPct <= 35;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const addShard = (): void => {
    const next = ALL_CANDIDATE_NODES.find((id) => !activeNodes.includes(id));
    if (next) setActiveNodes([...activeNodes, next]);
  };

  const removeShard = (): void => {
    if (activeNodes.length <= 2) return;
    setActiveNodes(activeNodes.slice(0, -1));
  };

  const probeAngleRad = ((analysis.probeHash / UINT32_MAX) * Math.PI * 2) - Math.PI / 2;
  const probeX = 110 + Math.cos(probeAngleRad) * 82;
  const probeY = 110 + Math.sin(probeAngleRad) * 82;

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(locale, "Vòng Consistent Hash (0 .. 2³²-1)", "Consistent Hash Ring (0 .. 2³²-1)")}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {activeNodes.length} Shards × {vnodes} vnodes = {analysis.ring.ringPoints.length}{" "}
            {tBi(locale, "điểm trên vòng", "Ring Points")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={removeShard}
            disabled={activeNodes.length <= 2}
            className="h-7 gap-1 px-2 text-xs"
          >
            <Minus className="h-3 w-3" />
            {tBi(locale, "Xóa Shard", "Remove Shard")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={addShard}
            disabled={activeNodes.length >= ALL_CANDIDATE_NODES.length}
            className="h-7 gap-1 px-2 text-xs"
          >
            <Plus className="h-3 w-3" />
            {tBi(locale, "Thêm Shard", "Add Shard")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-center">
        {/* Ring SVG */}
        <div className="md:col-span-5 flex flex-col items-center justify-center rounded border border-border bg-background/70 p-3">
          <svg
            viewBox="0 0 220 220"
            className="h-52 w-52"
            role="img"
            aria-label={tBi(
              locale,
              "Cấu trúc liên kết vòng Consistent Hash",
              "Consistent Hashing Ring Topology",
            )}
          >
            <circle cx={110} cy={110} r={82} fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth={2} />
            {analysis.ring.ringPoints.slice(0, 160).map((pt) => {
              const rad = ((pt.hash / UINT32_MAX) * Math.PI * 2) - Math.PI / 2;
              const x = 110 + Math.cos(rad) * 82;
              const y = 110 + Math.sin(rad) * 82;
              return (
                <circle
                  key={`${pt.nodeId}-${pt.vnodeIndex}`}
                  cx={x}
                  cy={y}
                  r={pt.vnodeIndex === 0 ? 5 : 2.6}
                  fill={NODE_COLORS[pt.nodeId] ?? "#38bdf8"}
                  opacity={pt.vnodeIndex === 0 ? 1 : 0.72}
                />
              );
            })}
            {/* Probe Key marker */}
            <circle cx={probeX} cy={probeY} r={5.5} fill="#ffffff" stroke="#22d3ee" strokeWidth={2} />
            <text
              x={110}
              y={104}
              textAnchor="middle"
              className="fill-slate-300 text-[10px] font-mono"
            >
              {tBi(locale, "chủ sở hữu key:", "key owner:")}
            </text>
            <text
              x={110}
              y={121}
              textAnchor="middle"
              className="fill-cyan-400 text-[12px] font-bold font-mono"
            >
              {analysis.probeOwner ?? tBi(locale, "không có", "none")}
            </text>
          </svg>
        </div>

        {/* Right Controls & Skew Breakdown */}
        <div className="md:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-muted-foreground">
              {tBi(locale, "Số vnodes / Shard:", "Virtual Nodes/Shard:")}
            </span>
            {[1, 4, 8, 16, 32].map((count) => (
              <Button
                key={count}
                type="button"
                size="sm"
                variant={vnodes === count ? "secondary" : "outline"}
                onClick={() => setVnodes(count)}
                className="h-6 px-2 font-mono-tabular text-[11px]"
              >
                {count}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="hash-probe-key" className="text-[11px] text-muted-foreground whitespace-nowrap">
              {tBi(locale, "Key tra cứu:", "Lookup Key:")}
            </label>
            <input
              id="hash-probe-key"
              type="text"
              value={probeKey}
              onChange={(e) => setProbeKey(e.target.value)}
              className="h-7 flex-1 rounded border border-border bg-background px-2 font-mono-tabular text-xs text-foreground"
            />
          </div>

          {/* Comparison stats */}
          <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[11px]">
            <div className="rounded border border-border bg-background/60 p-2">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Dịch chuyển Key trên vòng", "Ring Key Movement")}
              </div>
              <div className="font-semibold text-success">{analysis.consistentMovedPct}%</div>
            </div>
            <div className="rounded border border-border bg-background/60 p-2">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Xáo trộn mod N ngây thơ", "Naive mod N Churn")}
              </div>
              <div className="font-semibold text-danger">{analysis.naiveMovedPct}%</div>
            </div>
            <div className="rounded border border-border bg-background/60 p-2">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Độ lệch Shard tối đa", "Max Shard Skew")}
              </div>
              <div className={cn("font-semibold", analysis.maxSkewPct > 35 ? "text-warning" : "text-accent")}>
                ±{analysis.maxSkewPct}%
              </div>
            </div>
          </div>

          {/* Per-shard key distribution */}
          <div className="space-y-1.5">
            {activeNodes.map((nodeId) => {
              const count = analysis.counts[nodeId] ?? 0;
              const pct = Math.round((count / SAMPLE_KEYS.length) * 100);
              return (
                <div key={nodeId} className="flex items-center gap-2 text-[11px] font-mono-tabular">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: NODE_COLORS[nodeId] ?? "#38bdf8" }}
                  />
                  <span className="w-16 text-foreground">{nodeId}</span>
                  <div className="flex-1 h-2 rounded bg-background overflow-hidden border border-border">
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: NODE_COLORS[nodeId] ?? "#38bdf8",
                      }}
                    />
                  </div>
                  <span className="w-16 text-right text-muted-foreground">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className={cn(
          "flex items-start gap-2 rounded border px-3 py-2 text-xs",
          challengePassed
            ? "border-success/40 bg-success-muted/15 text-foreground"
            : "border-border bg-background/60 text-muted-foreground",
        )}
      >
        {challengePassed ? (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        )}
        <div>
          <div className="font-medium text-foreground">
            {challengePassed
              ? tBi(locale, "Đã vượt qua thử thách cân bằng lại vòng Hash", "Ring Rebalance Challenge Passed")
              : tBi(locale, "Thử thách: Mở rộng Shard mà không gây bão Rehash", "Challenge: Scale Out Without Rehash Storm")}
          </div>
          <p className="text-[11px]">
            {tBi(
              locale,
              "Thêm Shard thứ 4 và tăng số vnodes lên tối thiểu 16 để tỷ lệ di chuyển key trên vòng giữ ở mức <= 35% (so với ~75% khi dùng modulo ngây thơ).",
              "Add a 4th shard and raise Virtual Nodes to at least 16 so consistent ring key migration stays <= 35% (versus ~75% under naive modulo hashing).",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
