"use client";

import * as React from "react";
import {
  Activity,
  BarChart3,
  Box,
  Cpu,
  FileText,
  Flag,
  Gauge,
  GitMerge,
  Layers,
  Server,
} from "lucide-react";
import {
  CanaryFeatureFlagModel,
  ContainerArchitectureModel,
  DeploymentStrategyModel,
  DistributedTracingModel,
  KubernetesClusterModel,
  LatencyHistogramModel,
  ObservabilityPillarsModel,
  SloErrorBudgetModel,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  SimulationEventLogPanel,
  VisualizerChallengeBanner,
} from "./SharedSimulationControls";

export interface ObservabilityInfraVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

// ============================================================================
// 1. Logging, Metrics & Tracing Pillars Panel (Lesson 81)
// ============================================================================

function ObservabilityPillarsPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<ObservabilityPillarsModel | null>(null);
  if (!modelRef.current) modelRef.current = new ObservabilityPillarsModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [sawCardinalityExplosion, setSawCardinalityExplosion] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.cardinalityExploded) setSawCardinalityExplosion(true);
  }, []);

  React.useEffect(() => {
    if (
      sawCardinalityExplosion &&
      snap.correlationEnabled &&
      !snap.unboundedLabelMode &&
      snap.errorCounter >= 1 &&
      !challengePassed
    ) {
      onChallengePassed();
    }
  }, [
    sawCardinalityExplosion,
    snap.correlationEnabled,
    snap.unboundedLabelMode,
    snap.errorCounter,
    challengePassed,
    onChallengePassed,
  ]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Three Pillars Explorer: Logs, Metrics &amp; Tracing Correlation
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.correlationEnabled ? "default" : "danger"}
            onClick={() => {
              modelRef.current!.setConfig({ correlationEnabled: !snap.correlationEnabled });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            traceId Correlation: {snap.correlationEnabled ? "ON" : "OFF"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.unboundedLabelMode ? "danger" : "secondary"}
            onClick={() => {
              modelRef.current!.setConfig({ unboundedLabelMode: !snap.unboundedLabelMode });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Labels: {snap.unboundedLabelMode ? "Unbounded (user_id)" : "Bounded (status)"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setSawCardinalityExplosion(false);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.simulateCheckoutBatch(false);
              sync();
            }}
            className="h-7 text-xs"
          >
            Emit Healthy Batch (+5 reqs)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              modelRef.current!.simulateCheckoutBatch(true);
              sync();
            }}
            className="h-7 text-xs"
          >
            Emit Failure Incident (+5 reqs w/ 504s)
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">Metrics (How Much?)</div>
            <div className="font-mono-tabular text-[11px]">
              Reqs: {snap.requestCounter} · Errors: <span className="text-danger">{snap.errorCounter}</span>
            </div>
            <div className={cn("font-mono-tabular text-[11px]", snap.cardinalityExploded ? "text-danger font-semibold" : "text-success")}>
              Active TSDB Series: {snap.metricSeriesCount} {snap.cardinalityExploded ? "(EXPLODED!)" : "(Healthy)"}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1 md:col-span-2">
            <div className="font-semibold text-foreground">Structured Logs + Trace Correlation (Why &amp; Where?)</div>
            <div className="space-y-1 max-h-32 overflow-y-auto font-mono-tabular text-[10px]">
              {snap.structuredLogs.length === 0 ? (
                <span className="text-muted-foreground">Click a batch button above to generate telemetry...</span>
              ) : (
                snap.structuredLogs.slice(-4).map((l, idx) => (
                  <div key={`${l.tsMs}-${idx}`} className={l.level === "ERROR" ? "text-danger" : "text-muted-foreground"}>
                    {`{"ts":${l.tsMs},"lvl":"${l.level}","svc":"${l.service}","traceId":"${l.traceId}","msg":"${l.msg}"}`}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Observability Pillars & Cardinality Challenge Passed"
          pendingTitle="Challenge: Trigger Metric Cardinality Explosion, Then Restore Bounded Labels + Incident Tracing"
          description="1) Toggle Labels to 'Unbounded (user_id)' and emit 2 batches (>8 series). 2) Switch Labels back to 'Bounded (status)' with traceId Correlation ON and emit a Failure Incident."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 2. Distributed Tracing Waterfall Panel (Lesson 82)
// ============================================================================

function DistributedTracingPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<DistributedTracingModel | null>(null);
  if (!modelRef.current) modelRef.current = new DistributedTracingModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [sawOrphan, setSawOrphan] = React.useState(false);
  const [sawCriticalSlowdown, setSawCriticalSlowdown] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.orphanSpanCount > 0) setSawOrphan(true);
    if (next.propagateContext && next.injectDbSlowdown) setSawCriticalSlowdown(true);
  }, []);

  React.useEffect(() => {
    if (sawOrphan && sawCriticalSlowdown && snap.propagateContext && !challengePassed) {
      onChallengePassed();
    }
  }, [sawOrphan, sawCriticalSlowdown, snap.propagateContext, challengePassed, onChallengePassed]);

  const maxSpanEnd = Math.max(1, snap.totalDurationMs);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Distributed Trace Span Waterfall (traceId={snap.traceId.slice(0, 12)}…)
          </span>
          <Badge variant={snap.orphanSpanCount > 0 ? "danger" : "success"} className="text-[10px]">
            {snap.orphanSpanCount > 0 ? `${snap.orphanSpanCount} Orphaned Span` : `${snap.totalDurationMs} ms Total`}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.propagateContext ? "default" : "danger"}
            onClick={() => {
              modelRef.current!.setConfig({ propagateContext: !snap.propagateContext });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            traceparent: {snap.propagateContext ? "PROPAGATED" : "DROPPED"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.injectDbSlowdown ? "danger" : "outline"}
            onClick={() => {
              modelRef.current!.setConfig({ injectDbSlowdown: !snap.injectDbSlowdown });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            DB Slowdown: {snap.injectDbSlowdown ? "ON (+175ms)" : "OFF"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setSawOrphan(false);
              setSawCriticalSlowdown(false);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Trace Span Waterfall */}
        <div className="rounded border border-border bg-background/60 p-3 space-y-2">
          <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Span Hierarchy (spanId ← parentSpanId)</span>
            <span>Waterfall Timeline (0 → {maxSpanEnd} ms)</span>
          </div>
          <div className="space-y-2">
            {snap.spans.map((span) => {
              const leftPct = Math.min(92, (span.startMs / maxSpanEnd) * 100);
              const widthPct = Math.max(4, (span.durationMs / maxSpanEnd) * 100);
              return (
                <div key={span.spanId} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center text-xs">
                  <div className="sm:col-span-5 flex items-center gap-1.5 truncate" style={{ paddingLeft: `${span.depth * 14}px` }}>
                    <Badge
                      variant={
                        span.status === "orphaned"
                          ? "warning"
                          : span.status === "error"
                            ? "danger"
                            : span.onCriticalPath
                              ? "accent"
                              : "muted"
                      }
                      className="font-mono-tabular text-[9px] shrink-0"
                    >
                      {span.spanId}
                    </Badge>
                    <span className="truncate font-medium text-foreground">{span.service}</span>
                    <span className="truncate text-[10px] text-muted-foreground">{span.operation}</span>
                  </div>

                  <div className="sm:col-span-7 flex items-center gap-2">
                    <div className="relative h-5 flex-1 rounded bg-surface-elevated/70 overflow-hidden">
                      <div
                        className={cn(
                          "absolute top-1 bottom-1 rounded transition-all",
                          span.status === "orphaned"
                            ? "bg-warning"
                            : span.status === "error"
                              ? "bg-danger"
                              : span.onCriticalPath
                                ? "bg-accent"
                                : "bg-success/75",
                        )}
                        style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono-tabular text-[10px] text-muted-foreground">
                      {span.durationMs} ms
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Distributed Tracing Waterfall Challenge Passed"
          pendingTitle="Challenge: Diagnose Orphaned Spans & Critical-Path DB Bottlenecks"
          description="1) Toggle `traceparent` to DROPPED to observe `receipt-worker` detaching into an orphaned trace. 2) Restore `traceparent: PROPAGATED` and enable `DB Slowdown: ON` to pinpoint `inventory-db` on the critical path."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 3. SLI, SLO, SLA & Error Budget Panel (Lesson 83)
// ============================================================================

function SloErrorBudgetPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<SloErrorBudgetModel | null>(null);
  if (!modelRef.current) modelRef.current = new SloErrorBudgetModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (snap.releaseFrozen && !snap.slaBreached && !challengePassed) {
      onChallengePassed();
    }
  }, [snap.releaseFrozen, snap.slaBreached, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            SLI, SLO, SLA &amp; Error Budget Burn Simulator
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {([99.9, 99.95, 99.5] as const).map((pct) => (
            <Button
              key={pct}
              type="button"
              size="sm"
              variant={snap.sloTargetPct === pct ? "default" : "outline"}
              onClick={() => {
                modelRef.current!.setSloTarget(pct);
                sync();
              }}
              className="h-6 text-[10px] font-mono-tabular"
            >
              SLO {pct}%
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.simulateTrafficWindow("healthy");
              sync();
            }}
            className="h-7 text-xs"
          >
            +2k Healthy Reqs (1 err)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              modelRef.current!.simulateTrafficWindow("minor_deploy_bug");
              sync();
            }}
            className="h-7 text-xs"
          >
            +2k Canary Bug (8 errs)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              modelRef.current!.simulateTrafficWindow("major_outage");
              sync();
            }}
            className="h-7 text-xs"
          >
            +2k Major Outage (45 errs)
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] text-muted-foreground">Observed SLI (Good/Total)</div>
            <div className="mt-1 font-mono-tabular text-sm font-semibold text-accent">
              {snap.currentSliPct.toFixed(3)}%
            </div>
            <div className="text-[10px] text-muted-foreground">
              {snap.goodRequests}/{snap.totalRequests}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] text-muted-foreground">Internal SLO Target</div>
            <div className="mt-1 font-mono-tabular text-sm font-semibold text-foreground">
              {snap.sloTargetPct}%
            </div>
            <div className="text-[10px] text-muted-foreground">
              Budget: {snap.allowedBadBudget} errs
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] text-muted-foreground">Remaining Error Budget</div>
            <div className={cn("mt-1 font-mono-tabular text-sm font-semibold", snap.releaseFrozen ? "text-danger" : "text-success")}>
              {snap.remainingBudgetPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-muted-foreground">
              {snap.releaseFrozen ? "RELEASE FREEZE" : `${snap.remainingBudgetCount} errs left`}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] text-muted-foreground">External SLA Contract</div>
            <div className={cn("mt-1 font-mono-tabular text-sm font-semibold", snap.slaBreached ? "text-danger" : "text-success")}>
              {snap.slaContractPct}% ({snap.slaBreached ? "BREACHED" : "SAFE"})
            </div>
            <div className="text-[10px] text-muted-foreground">Credit penalty buffer</div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Error Budget & SLO-Before-SLA Buffer Challenge Passed"
          pendingTitle="Challenge: Exhaust the Internal SLO Error Budget Without Breaching the External SLA"
          description="Keep SLO at 99.9% (SLA 99.5%) and click '+2k Canary Bug (8 errs)' twice so the internal error budget hits 0% (RELEASE FREEZE) while external SLA stays SAFE."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 4. Latency Percentiles Panel (Lesson 84)
// ============================================================================

function LatencyPercentilesPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<LatencyHistogramModel | null>(null);
  if (!modelRef.current) modelRef.current = new LatencyHistogramModel(8401);

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (snap.fanOutCalls >= 10 && snap.p99Ms > 180 && !challengePassed) {
      onChallengePassed();
    }
  }, [snap.fanOutCalls, snap.p99Ms, challengePassed, onChallengePassed]);

  const maxBucket = Math.max(1, ...snap.buckets.map((b) => b.count));

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Observed Latency Distribution (n={snap.sampleCount}, NIST R-7 Percentiles)
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            modelRef.current!.configure({ tailSpikeRate: 0.03, fanOutCalls: 1 });
            sync();
          }}
          className="h-6 text-[10px]"
        >
          Reset
        </Button>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Parallel Fan-Out Calls (K):</span>
          {([1, 5, 10, 25] as const).map((k) => (
            <Button
              key={k}
              type="button"
              size="sm"
              variant={snap.fanOutCalls === k ? "default" : "outline"}
              onClick={() => {
                modelRef.current!.configure({ fanOutCalls: k });
                sync();
              }}
              className="h-6 font-mono-tabular text-[10px]"
            >
              K={k}
            </Button>
          ))}
          <span className="ml-2 text-muted-foreground">Per-Call Tail Spike Rate:</span>
          {([0.01, 0.03, 0.08] as const).map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={snap.tailSpikeRate === r ? "secondary" : "outline"}
              onClick={() => {
                modelRef.current!.configure({ tailSpikeRate: r });
                sync();
              }}
              className="h-6 font-mono-tabular text-[10px]"
            >
              {Math.round(r * 100)}%
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">Mean (Misleading)</div>
            <div className="font-mono-tabular font-semibold text-foreground">{snap.meanMs.toFixed(1)} ms</div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">p50 (Median)</div>
            <div className="font-mono-tabular font-semibold text-success">{snap.p50Ms.toFixed(1)} ms</div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">p95</div>
            <div className="font-mono-tabular font-semibold text-warning">{snap.p95Ms.toFixed(1)} ms</div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">p99 (Tail)</div>
            <div className="font-mono-tabular font-semibold text-danger">{snap.p99Ms.toFixed(1)} ms</div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">Fan-Out Tail Hit %</div>
            <div className="font-mono-tabular font-semibold text-accent">{snap.fanOutP99HitProbPct.toFixed(1)}%</div>
          </div>
        </div>

        {/* Observed Latency Histogram */}
        <div className="rounded border border-border bg-background/60 p-3 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase text-muted-foreground">
            <span>Simulated Observation Histogram (1,000 Requests)</span>
            <Activity className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="space-y-1.5">
            {snap.buckets.map((b) => (
              <div key={b.label} className="grid grid-cols-12 items-center gap-2 text-[11px] font-mono-tabular">
                <span className="col-span-3 text-muted-foreground">{b.label}</span>
                <div className="col-span-7 h-3.5 rounded bg-surface-elevated overflow-hidden">
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${Math.round((b.count / maxBucket) * 100)}%` }}
                  />
                </div>
                <span className="col-span-2 text-right text-foreground">{b.count}</span>
              </div>
            ))}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Tail Latency Amplification Challenge Passed"
          pendingTitle="Challenge: Observe Fan-Out Tail Latency Amplification (K >= 10)"
          description="Increase Parallel Fan-Out Calls to K=10 or K=25 with >= 3% per-call tail spike rate to see how end-to-end p99 shoots past 180 ms while p50/mean stay deceptively low."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 5. Docker & Container Architecture Panel (Lesson 85)
// ============================================================================

function DockerContainersPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<ContainerArchitectureModel | null>(null);
  if (!modelRef.current) modelRef.current = new ContainerArchitectureModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (snap.runningCount >= 1 && snap.oomKilledCount >= 1 && !challengePassed) {
      onChallengePassed();
    }
  }, [snap.runningCount, snap.oomKilledCount, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            OCI Registry, Image Layers, Runtime &amp; Cgroup Isolation Lab
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            modelRef.current!.reset();
            sync();
          }}
          className="h-6 text-[10px]"
        >
          Reset
        </Button>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.pullImageFromRegistry();
              sync();
            }}
            className="h-7 text-xs"
          >
            1. Pull Image from Registry
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.startContainer(256);
              sync();
            }}
            className="h-7 text-xs"
          >
            2. Spawn Container (256MB cgroup)
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">Registry &amp; Shared Image Layers</div>
            <div className="font-mono-tabular text-[11px]">
              Cached locally: {snap.registryPulled ? `YES (${snap.imageDigest})` : "NO"}
            </div>
            <div className="text-[10px] text-muted-foreground">
              Total host disk: <span className="text-accent font-semibold">{snap.totalHostImageStorageMb} MB</span> (read-only layers shared across all containers!)
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2 md:col-span-2">
            <div className="font-semibold text-foreground">
              Host Kernel + containerd/runc Containers ({snap.containers.length})
            </div>
            {snap.containers.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Spawn 2 containers to inspect shared layers and cgroup isolation.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {snap.containers.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      "rounded border p-2 space-y-1.5",
                      c.status === "oom_killed"
                        ? "border-danger/40 bg-danger-muted/10"
                        : "border-border bg-surface",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-semibold">{c.id}</span>
                      <Badge variant={c.status === "oom_killed" ? "danger" : "success"} className="text-[9px]">
                        {c.status}
                      </Badge>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-muted-foreground">
                      PID ns={c.pidNamespace} · RAM {c.memoryUsedMb}/{c.memoryLimitMb} MB
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={c.status === "oom_killed"}
                      onClick={() => {
                        modelRef.current!.allocateMemorySpike(c.id, 220);
                        sync();
                      }}
                      className="h-6 w-full text-[10px]"
                    >
                      Trigger +220MB Memory Leak
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Container Layer Sharing & Cgroup Isolation Challenge Passed"
          pendingTitle="Challenge: Isolate an OOMKilled Container Without Crashing Sibling Containers"
          description="Spawn at least 2 containers from the shared image, then trigger a +220MB Memory Leak on one container so it hits OOMKilled while the sibling stays Running."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 6. Kubernetes Architecture Panel (Lesson 86)
// ============================================================================

function KubernetesArchitecturePanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<KubernetesClusterModel | null>(null);
  if (!modelRef.current) modelRef.current = new KubernetesClusterModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [testedControlPlaneOutage, setTestedControlPlaneOutage] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (!next.controlPlaneHealthy && next.dataPlaneServing) {
      setTestedControlPlaneOutage(true);
    }
  }, []);

  React.useEffect(() => {
    if (
      testedControlPlaneOutage &&
      snap.controlPlaneHealthy &&
      snap.desiredReplicas === 4 &&
      snap.runningPods === 4 &&
      !challengePassed
    ) {
      onChallengePassed();
    }
  }, [
    testedControlPlaneOutage,
    snap.controlPlaneHealthy,
    snap.desiredReplicas,
    snap.runningPods,
    challengePassed,
    onChallengePassed,
  ]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Kubernetes Control Plane vs Worker Nodes &amp; Reconciliation Loop
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {([2, 3, 4] as const).map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={snap.desiredReplicas === r ? "default" : "outline"}
              onClick={() => {
                modelRef.current!.setDesiredReplicas(r);
                sync();
              }}
              className="h-6 text-[10px]"
            >
              Replicas={r}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setTestedControlPlaneOutage(false);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div
            className={cn(
              "rounded border p-3 space-y-2",
              snap.controlPlaneHealthy
                ? "border-accent/40 bg-accent-muted/10"
                : "border-danger/40 bg-danger-muted/10",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">Control Plane</span>
              <Badge variant={snap.controlPlaneHealthy ? "success" : "danger"} className="text-[9px]">
                {snap.controlPlaneHealthy ? "HEALTHY" : "DOWN"}
              </Badge>
            </div>
            <ul className="text-[10px] text-muted-foreground space-y-0.5 font-mono-tabular">
              <li>• kube-apiserver</li>
              <li>• etcd (Raft state store)</li>
              <li>• kube-scheduler</li>
              <li>• kube-controller-manager</li>
            </ul>
            <Button
              type="button"
              size="sm"
              variant={snap.controlPlaneHealthy ? "danger" : "default"}
              onClick={() => {
                modelRef.current!.toggleControlPlane();
                sync();
              }}
              className="h-6 w-full text-[10px]"
            >
              {snap.controlPlaneHealthy ? "Kill Control Plane" : "Recover Control Plane"}
            </Button>
          </div>

          {snap.workers.map((w) => {
            const nodePods = snap.pods.filter((p) => p.nodeId === w.id);
            return (
              <div
                key={w.id}
                className={cn(
                  "rounded border p-3 space-y-2",
                  w.kubeletHealthy
                    ? "border-border bg-background/60"
                    : "border-danger/40 bg-danger-muted/10 opacity-75",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold font-mono-tabular">{w.id}</span>
                  <Badge variant={w.kubeletHealthy ? "success" : "danger"} className="text-[9px]">
                    {w.kubeletHealthy ? "Ready" : "NotReady"}
                  </Badge>
                </div>
                <div className="text-[10px] text-muted-foreground font-mono-tabular">
                  kubelet · kube-proxy · containerd
                </div>
                <div className="flex flex-wrap gap-1">
                  {nodePods.length === 0 ? (
                    <span className="text-[10px] text-muted-foreground italic">No Pods</span>
                  ) : (
                    nodePods.map((p) => (
                      <Badge key={p.id} variant={p.status === "Running" ? "accent" : "warning"} className="text-[9px] font-mono-tabular">
                        {p.id}
                      </Badge>
                    ))
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    modelRef.current!.toggleWorkerCrash(w.id);
                    sync();
                  }}
                  className="h-6 w-full text-[10px]"
                >
                  {w.kubeletHealthy ? "Crash Worker Node" : "Recover Worker Node"}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="rounded border border-border bg-background/50 px-3 py-2 text-[11px] flex flex-wrap justify-between gap-2">
          <span>
            Desired vs Running Pods:{" "}
            <strong className="font-mono-tabular text-foreground">
              {snap.runningPods}/{snap.desiredReplicas}
            </strong>
          </span>
          <span>
            Data Plane Traffic:{" "}
            <strong className={snap.dataPlaneServing ? "text-success" : "text-danger"}>
              {snap.dataPlaneServing ? "SERVING NORMALLY" : "UNAVAILABLE"}
            </strong>
          </span>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Kubernetes Plane Separation & Reconciliation Challenge Passed"
          pendingTitle="Challenge: Verify Data-Plane Survival During Control-Plane Outage, Then Reconcile 4 Pods"
          description="1) Click 'Kill Control Plane' and observe Data Plane stays SERVING. 2) Set Replicas=4 (skipped while down), then 'Recover Control Plane' so controllers reconcile to 4/4 Running Pods."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 7. Rolling vs Blue-Green Deployment Panel (Lesson 87)
// ============================================================================

function RollingVsBlueGreenPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<DeploymentStrategyModel | null>(null);
  if (!modelRef.current) modelRef.current = new DeploymentStrategyModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [testedBugProtect, setTestedBugProtect] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.injectV2Bug && next.v2TrafficPct === 0 && next.stepIndex >= 2) {
      setTestedBugProtect(true);
    }
  }, []);

  React.useEffect(() => {
    if (testedBugProtect && snap.strategy === "blue_green" && snap.v2TrafficPct === 100 && !challengePassed) {
      onChallengePassed();
    }
  }, [testedBugProtect, snap.strategy, snap.v2TrafficPct, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Deployment Comparison: Rolling Update vs Blue-Green Cutover
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.strategy === "rolling" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setStrategy("rolling");
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Rolling Update
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.strategy === "blue_green" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setStrategy("blue_green");
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Blue-Green
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setTestedBugProtect(false);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={snap.injectV2Bug ? "danger" : "outline"}
            onClick={() => {
              modelRef.current!.setInjectV2Bug(!snap.injectV2Bug);
              sync();
            }}
            className="h-7 text-xs"
          >
            Broken v2 Health Check: {snap.injectV2Bug ? "ON" : "OFF"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.advanceRollout();
              sync();
            }}
            className="h-7 text-xs"
          >
            Advance Rollout Step ({snap.stepIndex}/4)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              modelRef.current!.instantRollback();
              sync();
            }}
            className="h-7 text-xs"
          >
            Rollback to v1
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">Traffic Split (v1 / v2)</div>
            <div className="font-mono-tabular font-semibold text-accent">
              {snap.v1TrafficPct}% / {snap.v2TrafficPct}%
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">Active Compute Fleet</div>
            <div className="font-mono-tabular font-semibold text-foreground">
              {snap.activeInstancesCount} instances ({snap.activeInstancesCount / 4}x)
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">Mixed Versions Live</div>
            <div className={cn("font-semibold", snap.mixedVersionsLive ? "text-warning" : "text-success")}>
              {snap.mixedVersionsLive ? "YES (Schema Compat Req!)" : "NO"}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">Downtime</div>
            <div className="font-mono-tabular font-semibold text-success">{snap.downtimeSeconds}s</div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Deployment Strategy & Health-Gate Challenge Passed"
          pendingTitle="Challenge: Block a Broken v2 via Health Check, Then Cut Over Clean Blue-Green v2"
          description="1) In Blue-Green mode, enable 'Broken v2 Health Check: ON' and advance 2+ steps to verify 0% traffic hits faulty v2. 2) Turn 'Broken v2 Health Check: OFF' and advance to Step 3+ for 100% v2 cutover."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 8. Canary Releases & Feature Flags Panel (Lesson 88)
// ============================================================================

function CanaryFeatureFlagsPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<CanaryFeatureFlagModel | null>(null);
  if (!modelRef.current) modelRef.current = new CanaryFeatureFlagModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (snap.autoRollbackTriggered && snap.flagEnabled && !challengePassed) {
      onChallengePassed();
    }
  }, [snap.autoRollbackTriggered, snap.flagEnabled, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Flag className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Canary Binary Rollouts vs Decoupled Runtime Feature Flags
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            modelRef.current!.reset();
            sync();
          }}
          className="h-6 text-[10px]"
        >
          Reset
        </Button>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          {/* Canary Deployment Controls */}
          <div className="rounded border border-border bg-background/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">1. Binary Deployment: Canary Traffic Shift</span>
              <Badge variant={snap.autoRollbackTriggered ? "danger" : "accent"} className="font-mono-tabular text-[10px]">
                Canary: {snap.canaryTrafficPct}%
              </Badge>
            </div>
            <div className="flex flex-wrap gap-1">
              {([0, 5, 25, 50, 100] as const).map((pct) => (
                <Button
                  key={pct}
                  type="button"
                  size="sm"
                  variant={snap.canaryTrafficPct === pct ? "default" : "outline"}
                  onClick={() => {
                    modelRef.current!.setCanaryShift(pct);
                    sync();
                  }}
                  className="h-6 font-mono-tabular text-[10px]"
                >
                  {pct}%
                </Button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              variant={snap.canaryBugInjected ? "danger" : "outline"}
              onClick={() => {
                modelRef.current!.setCanaryBug(!snap.canaryBugInjected);
                sync();
              }}
              className="h-7 w-full text-[11px]"
            >
              {snap.canaryBugInjected ? "Canary Bug Active (8.5% 5xx!)" : "Inject 5xx Regression in Canary"}
            </Button>
          </div>

          {/* Feature Flag Controls */}
          <div className="rounded border border-border bg-background/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">2. Runtime Release: Feature Flag (`new_checkout_ui`)</span>
              <Badge variant={snap.flagEnabled ? "success" : "muted"} className="text-[10px]">
                {snap.flagEnabled ? "FLAG ON" : "FLAG OFF"}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={snap.flagEnabled ? "default" : "outline"}
                onClick={() => {
                  modelRef.current!.configureFeatureFlag({ enabled: !snap.flagEnabled });
                  sync();
                }}
                className="h-7 text-[11px]"
              >
                Toggle Kill-Switch ({snap.flagEnabled ? "ON" : "OFF"})
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  modelRef.current!.configureFeatureFlag({
                    enabled: true,
                    betaOnly: !snap.flagBetaOnly,
                    rolloutPct: snap.flagBetaOnly ? 50 : 0,
                  });
                  sync();
                }}
                className="h-7 text-[11px]"
              >
                Target: {snap.flagBetaOnly ? "Beta Cohort" : `${snap.flagRolloutPct}% All Users`}
              </Button>
            </div>
            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Cpu className="h-3 w-3 text-accent" />
              Zero pod restarts or binary redeploys required to toggle flags!
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Canary Auto-Rollback & Feature Flag Decoupling Passed"
          pendingTitle="Challenge: Trigger Canary Auto-Rollback AND Toggle a Runtime Feature Flag"
          description="1) Shift Canary traffic to 5% and click 'Inject 5xx Regression in Canary' to trigger automated rollback to 0%. 2) Enable the `new_checkout_ui` Feature Flag independently without redeploying."
        />
      </div>
    </div>
  );
}

// ============================================================================
// Host Export
// ============================================================================

export function ObservabilityInfraVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: ObservabilityInfraVisualizerProps): React.JSX.Element {
  switch (scenarioKey) {
    case "logging-metrics-tracing":
      return (
        <ObservabilityPillarsPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "distributed-tracing":
      return (
        <DistributedTracingPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "sli-slo-sla":
      return (
        <SloErrorBudgetPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "latency-percentiles":
      return (
        <LatencyPercentilesPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "docker-containers":
      return (
        <DockerContainersPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "kubernetes-architecture":
      return (
        <KubernetesArchitecturePanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "rolling-vs-blue-green":
      return (
        <RollingVsBlueGreenPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "canary-feature-flags":
      return (
        <CanaryFeatureFlagsPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    default:
      return (
        <div className="rounded border border-border bg-surface p-4 text-xs text-muted-foreground">
          Unsupported observability scenario key: {scenarioKey}
        </div>
      );
  }
}
