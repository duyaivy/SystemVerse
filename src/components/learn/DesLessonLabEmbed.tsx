"use client";

import * as React from "react";
import {
  CheckCircle2,
  Circle,
  Gauge,
  Power,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import {
  buildDesPresetScenario,
  evaluateDesChallenge,
  type RateLimitStrategyKind,
} from "@/content/learning/desPresets";
import type { LabFixture } from "@/content/fixtures/curriculum";
import type { VisualizationSpec } from "@/content/schemas/lesson";
import type {
  CacheEvictionPolicy,
  CacheWritePolicy,
  LoadBalancingStrategy,
  RetryBackoffStrategy,
} from "@/engine/types";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { SceneViewportShell } from "@/scene/SceneViewportShell";
import {
  SimulationToolbar,
  type SimulationSpeed,
} from "@/components/lab/SimulationToolbar";
import { useSimulationStore } from "@/stores/simulationStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DesLessonLabEmbedProps {
  readonly spec: Extract<VisualizationSpec, { readonly kind: "des_topology" }>;
  readonly lessonTitle: string;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
  readonly onNodeFocus?: (nodeId: string) => void;
}

export function DesLessonLabEmbed({
  spec,
  lessonTitle,
  challengePassed,
  onChallengePassed,
  onNodeFocus,
}: DesLessonLabEmbedProps): React.JSX.Element {
  const locale = useLocale();
  const snapshot = useSimulationStore((s) => s.snapshot);
  const status = useSimulationStore((s) => s.status);
  const speed = useSimulationStore((s) => s.speed);
  const targetRps = useSimulationStore((s) => s.targetRps);
  const strategy = useSimulationStore((s) => s.strategy);
  const cacheEvictionPolicy = useSimulationStore((s) => s.cacheEvictionPolicy);
  const cacheWritePolicy = useSimulationStore((s) => s.cacheWritePolicy);
  const singleflightEnabled = useSimulationStore((s) => s.singleflightEnabled);
  const penetrationFilterEnabled = useSimulationStore((s) => s.penetrationFilterEnabled);
  const poolConcurrency = useSimulationStore((s) => s.poolConcurrency);
  const replicaLagMs = useSimulationStore((s) => s.replicaLagMs);
  const autoScaleReplicas = useSimulationStore((s) => s.autoScaleReplicas);
  const nodeBSlowdown = useSimulationStore((s) => s.nodeBSlowdown);
  const rateLimitStrategy = useSimulationStore((s) => s.rateLimitStrategy);
  const retriesEnabled = useSimulationStore((s) => s.retriesEnabled);
  const backoffStrategy = useSimulationStore((s) => s.backoffStrategy);
  const circuitBreakerEnabled = useSimulationStore((s) => s.circuitBreakerEnabled);
  const idempotencyEnabled = useSimulationStore((s) => s.idempotencyEnabled);
  const loadSheddingEnabled = useSimulationStore((s) => s.loadSheddingEnabled);
  const bulkheadEnabled = useSimulationStore((s) => s.bulkheadEnabled);
  const dlqEnabled = useSimulationStore((s) => s.dlqEnabled);
  const downstreamFailureEnabled = useSimulationStore((s) => s.downstreamFailureEnabled);
  const linkPartitioned = useSimulationStore((s) => s.linkPartitioned);
  const activeLayoutNodes = useSimulationStore((s) => s.activeLayoutNodes);
  const selectedNodeId = useSimulationStore((s) => s.selectedNodeId);
  const hoveredNodeId = useSimulationStore((s) => s.hoveredNodeId);
  const viewMode = useSimulationStore((s) => s.viewMode);
  const cameraPreset = useSimulationStore((s) => s.cameraPreset);
  const cameraResetNonce = useSimulationStore((s) => s.cameraResetNonce);
  const graphicsQuality = useSimulationStore((s) => s.graphicsQuality);
  const reducedMotion = useSimulationStore((s) => s.reducedMotion);

  const initDesPresetLab = useSimulationStore((s) => s.initDesPresetLab);
  const updateDesParams = useSimulationStore((s) => s.updateDesParams);
  const dispose = useSimulationStore((s) => s.dispose);
  const togglePlay = useSimulationStore((s) => s.togglePlay);
  const stepMs = useSimulationStore((s) => s.stepMs);
  const reset = useSimulationStore((s) => s.reset);
  const setSpeed = useSimulationStore((s) => s.setSpeed);
  const setTargetRps = useSimulationStore((s) => s.setTargetRps);
  const setRoutingStrategy = useSimulationStore((s) => s.setRoutingStrategy);
  const toggleNodeFailure = useSimulationStore((s) => s.toggleNodeFailure);
  const selectNode = useSimulationStore((s) => s.selectNode);
  const hoverNode = useSimulationStore((s) => s.hoverNode);
  const setViewMode = useSimulationStore((s) => s.setViewMode);
  const setCameraPreset = useSimulationStore((s) => s.setCameraPreset);
  const triggerResetCamera = useSimulationStore((s) => s.triggerResetCamera);
  const setGraphicsQuality = useSimulationStore((s) => s.setGraphicsQuality);
  const setReducedMotion = useSimulationStore((s) => s.setReducedMotion);

  React.useEffect(() => {
    initDesPresetLab(spec.presetKey, {
      seed: spec.defaultSeed,
      rps: spec.initialRps,
    });
    return () => {
      dispose();
    };
  }, [initDesPresetLab, dispose, spec.presetKey, spec.defaultSeed, spec.initialRps]);

  const builtDefault = React.useMemo(
    () => buildDesPresetScenario(spec.presetKey, { seed: spec.defaultSeed, rps: spec.initialRps }),
    [spec.presetKey, spec.defaultSeed, spec.initialRps],
  );

  // Build synthetic LabFixture adapter required by SceneViewportShell from current preset layout
  const labAdapter = React.useMemo<LabFixture>(() => {
    const layoutNodes =
      activeLayoutNodes.length > 0 ? activeLayoutNodes : builtDefault.layoutNodes;

    return {
      slug: spec.presetKey,
      title: lessonTitle,
      trackSlug: "learning",
      trackCode: "DES",
      difficulty: "beginner",
      estimatedMinutes: 15,
      summary: lessonTitle,
      defaultSeed: spec.defaultSeed,
      nodes: layoutNodes.map((n) => ({
        id: n.id,
        label: n.label,
        kind: n.kind,
        status: "healthy",
        x: n.x,
        y: n.y,
        metrics: { rps: 0, p95LatencyMs: 0, cpuPct: 0, queueDepth: 0, errorRatePct: 0 },
        config: { maxConcurrency: 4, timeoutMs: 1200, replicas: 1 },
      })),
      edges: builtDefault.config.topology.connections.map((c) => ({
        id: c.id,
        from: c.sourceId,
        to: c.targetId,
        latencyMs: c.baseLatencyMs,
        status: "healthy",
      })),
      objectives: [],
      limitations: [],
    };
  }, [activeLayoutNodes, builtDefault, spec.presetKey, spec.defaultSeed, lessonTitle]);

  const evalResult = React.useMemo(
    () =>
      evaluateDesChallenge(snapshot, spec.challengeCriteria, {
        strategy,
        evictionPolicy: cacheEvictionPolicy,
        writePolicy: cacheWritePolicy,
        singleflightEnabled,
        rateLimitStrategy,
        retriesEnabled,
        backoffStrategy,
        circuitBreakerEnabled,
        idempotencyEnabled,
        loadSheddingEnabled,
        bulkheadEnabled,
        dlqEnabled,
      }),
    [
      snapshot,
      spec.challengeCriteria,
      strategy,
      cacheEvictionPolicy,
      cacheWritePolicy,
      singleflightEnabled,
      rateLimitStrategy,
      retriesEnabled,
      backoffStrategy,
      circuitBreakerEnabled,
      idempotencyEnabled,
      loadSheddingEnabled,
      bulkheadEnabled,
      dlqEnabled,
    ],
  );

  React.useEffect(() => {
    if (evalResult.passed && !challengePassed) {
      onChallengePassed();
    }
  }, [evalResult.passed, challengePassed, onChallengePassed]);

  const metrics = snapshot?.metrics;
  const cacheNode = snapshot
    ? Object.values(snapshot.nodes).find((n) => n.kind === "cache")
    : undefined;
  const replicaNodes = snapshot
    ? Object.values(snapshot.nodes).filter((n) => n.replicaStats !== undefined)
    : [];
  const cbNode = snapshot
    ? Object.values(snapshot.nodes).find((n) => n.circuitBreakerStats !== undefined)
    : undefined;
  const resilienceNodes = snapshot
    ? Object.values(snapshot.nodes).filter((n) => n.resilienceStats !== undefined)
    : [];
  const totalResilience = resilienceNodes.reduce(
    (acc, n) => ({
      retryAttempts: acc.retryAttempts + (n.resilienceStats?.retryAttempts ?? 0),
      idempotencyHits: acc.idempotencyHits + (n.resilienceStats?.idempotencyHits ?? 0),
      duplicateSideEffects:
        acc.duplicateSideEffects + (n.resilienceStats?.duplicateSideEffects ?? 0),
      loadShedCount: acc.loadShedCount + (n.resilienceStats?.loadShedCount ?? 0),
      dlqRoutedCount: acc.dlqRoutedCount + (n.resilienceStats?.dlqRoutedCount ?? 0),
    }),
    {
      retryAttempts: 0,
      idempotencyHits: 0,
      duplicateSideEffects: 0,
      loadShedCount: 0,
      dlqRoutedCount: 0,
    },
  );
  const totalStaleReads = replicaNodes.reduce(
    (sum, n) => sum + (n.replicaStats?.staleReads ?? 0),
    0,
  );
  const totalReplicaReads = replicaNodes.reduce(
    (sum, n) => sum + (n.replicaStats?.totalReads ?? 0),
    0,
  );
  const crashableNodeIds = React.useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.nodes)
      .filter((n) => n.kind !== "client")
      .map((n) => n.id);
  }, [snapshot]);

  const [minRps, maxRps, stepRps] = spec.controls.rpsRange;
  const onOff = (enabled: boolean): string =>
    enabled ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF");

  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-border bg-background">
      <SimulationToolbar
        isPlaying={status === "running"}
        speed={speed as SimulationSpeed}
        seed={spec.defaultSeed}
        virtualTimeMs={Math.round(snapshot?.simTimeMs ?? 0)}
        onTogglePlay={togglePlay}
        onStep={() => stepMs(100)}
        onReset={reset}
        onSpeedChange={setSpeed}
        modeLabel={tBi(locale, "Động cơ DES 3D trực tiếp", "Live 3D DES Engine")}
      />

      {/* Interactive Experiment Controls */}
      <div className="border-b border-border bg-surface/85 px-3 py-2 space-y-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {/* RPS Control */}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="lesson-des-rps" className="flex items-center gap-1 text-[11px] font-medium">
              <Gauge className="h-3.5 w-3.5 text-accent" />
              <span>{tBi(locale, "Lưu lượng:", "Traffic:")}</span>
              <span className="font-mono-tabular font-semibold text-accent">{targetRps} RPS</span>
            </label>
            <input
              id="lesson-des-rps"
              type="range"
              min={minRps}
              max={maxRps}
              step={stepRps}
              value={targetRps}
              onChange={(e) => setTargetRps(Number(e.target.value))}
              className="h-1.5 w-24 accent-cyan-400"
            />
            <div className="flex items-center gap-1">
              {spec.controls.presetsRps.map((p) => (
                <Button
                  key={p}
                  type="button"
                  size="sm"
                  variant={targetRps === p ? "secondary" : "ghost"}
                  onClick={() => setTargetRps(p)}
                  className="h-6 px-1.5 font-mono-tabular text-[10px]"
                >
                  {p}
                </Button>
              ))}
            </div>
          </div>

          {spec.controls.allowRoutingStrategy && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="lesson-des-strategy" className="text-[11px] text-muted-foreground">
                {tBi(locale, "Định tuyến:", "Routing:")}
              </label>
              <select
                id="lesson-des-strategy"
                value={strategy}
                onChange={(e) => setRoutingStrategy(e.target.value as LoadBalancingStrategy)}
                className="h-6 rounded border border-border bg-surface-elevated px-2 text-[11px] text-foreground"
              >
                <option value="round_robin">Round Robin</option>
                <option value="weighted_round_robin">Weighted Round Robin</option>
                <option value="least_connections">Least Connections</option>
                <option value="random">
                  {tBi(locale, "Ngẫu nhiên (theo Seed)", "Random (Seeded)")}
                </option>
              </select>
            </div>
          )}

          {spec.controls.allowEvictionPolicy && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="lesson-des-eviction" className="text-[11px] text-muted-foreground">
                {tBi(locale, "Chính sách thay thế:", "Eviction:")}
              </label>
              <select
                id="lesson-des-eviction"
                value={cacheEvictionPolicy}
                onChange={(e) =>
                  updateDesParams({ cacheEvictionPolicy: e.target.value as CacheEvictionPolicy })
                }
                className="h-6 rounded border border-border bg-surface-elevated px-2 text-[11px] text-foreground"
              >
                <option value="lru">LRU</option>
                <option value="lfu">LFU</option>
                <option value="fifo">FIFO</option>
              </select>
            </div>
          )}

          {spec.controls.allowCachePolicy && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="lesson-des-writepolicy" className="text-[11px] text-muted-foreground">
                {tBi(locale, "Chính sách ghi:", "Write Policy:")}
              </label>
              <select
                id="lesson-des-writepolicy"
                value={cacheWritePolicy}
                onChange={(e) =>
                  updateDesParams({ cacheWritePolicy: e.target.value as CacheWritePolicy })
                }
                className="h-6 rounded border border-border bg-surface-elevated px-2 text-[11px] text-foreground"
              >
                <option value="cache_aside">Cache-Aside</option>
                <option value="read_through">Read-Through</option>
                <option value="write_through">Write-Through</option>
                <option value="write_back">Write-Back</option>
              </select>
            </div>
          )}

          {spec.controls.allowSingleflight && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={singleflightEnabled ? "default" : "outline"}
                onClick={() => updateDesParams({ singleflightEnabled: !singleflightEnabled })}
                className="h-6 px-2 text-[10px]"
              >
                Singleflight: {onOff(singleflightEnabled)}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={penetrationFilterEnabled ? "default" : "outline"}
                onClick={() =>
                  updateDesParams({ penetrationFilterEnabled: !penetrationFilterEnabled })
                }
                className="h-6 px-2 text-[10px]"
              >
                {tBi(locale, "Bộ lọc Null/Bloom:", "Null/Bloom Filter:")} {onOff(penetrationFilterEnabled)}
              </Button>
            </div>
          )}

          {spec.controls.allowPoolSizing && (
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground">
                {tBi(locale, "Pool đồng thời:", "Concurrency/Pool:")}
              </span>
              {[2, 4, 8, 12].map((cap) => (
                <Button
                  key={cap}
                  type="button"
                  size="sm"
                  variant={poolConcurrency === cap ? "secondary" : "outline"}
                  onClick={() => updateDesParams({ poolConcurrency: cap })}
                  className="h-6 px-1.5 font-mono-tabular text-[10px]"
                >
                  {cap}
                </Button>
              ))}
            </div>
          )}

          {spec.controls.allowAutoScaleReplicas && (
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground">
                {tBi(locale, "Số bản sao:", "Replicas:")}
              </span>
              {[1, 2, 3, 4].map((rep) => (
                <Button
                  key={rep}
                  type="button"
                  size="sm"
                  variant={autoScaleReplicas === rep ? "secondary" : "outline"}
                  onClick={() => updateDesParams({ autoScaleReplicas: rep })}
                  className="h-6 px-1.5 font-mono-tabular text-[10px]"
                >
                  {rep}x
                </Button>
              ))}
            </div>
          )}

          {spec.controls.allowReplicaLagControl && (
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground">
                {tBi(locale, "Độ trễ Replica:", "Replica Lag:")}
              </span>
              {[0, 20, 80, 240, 600].map((lag) => (
                <Button
                  key={lag}
                  type="button"
                  size="sm"
                  variant={replicaLagMs === lag ? "secondary" : "outline"}
                  onClick={() => updateDesParams({ replicaLagMs: lag })}
                  className="h-6 px-1.5 font-mono-tabular text-[10px]"
                >
                  {lag}ms
                </Button>
              ))}
            </div>
          )}

          {spec.controls.allowLatencySpike && (
            <Button
              type="button"
              size="sm"
              variant={nodeBSlowdown ? "danger" : "outline"}
              onClick={() => updateDesParams({ nodeBSlowdown: !nodeBSlowdown })}
              className="h-6 px-2 text-[10px]"
            >
              {tBi(locale, "Consumer chậm:", "Slow Consumers:")} {onOff(nodeBSlowdown)}
            </Button>
          )}

          {spec.controls.allowRateLimitStrategy && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="lesson-des-ratelimit" className="text-[11px] text-muted-foreground">
                {tBi(locale, "Bộ giới hạn tốc độ:", "Rate Limiter:")}
              </label>
              <select
                id="lesson-des-ratelimit"
                value={rateLimitStrategy}
                onChange={(e) =>
                  updateDesParams({ rateLimitStrategy: e.target.value as RateLimitStrategyKind })
                }
                className="h-6 rounded border border-border bg-surface-elevated px-2 text-[11px] text-foreground"
              >
                <option value="fixed_window">
                  {tBi(locale, "Fixed Window (Cửa sổ cố định)", "Fixed Window")}
                </option>
                <option value="sliding_window">
                  {tBi(locale, "Sliding Window (Cửa sổ trượt)", "Sliding Window")}
                </option>
                <option value="token_bucket">Token Bucket</option>
                <option value="leaky_bucket">Leaky Bucket</option>
              </select>
            </div>
          )}

          {spec.controls.allowRetriesToggle && (
            <Button
              type="button"
              size="sm"
              variant={retriesEnabled ? "default" : "outline"}
              onClick={() => updateDesParams({ retriesEnabled: !retriesEnabled })}
              className="h-6 px-2 text-[10px]"
            >
              {tBi(locale, "Thử lại (Retries):", "Retries:")} {onOff(retriesEnabled)}
            </Button>
          )}

          {spec.controls.allowBackoffPolicy && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="lesson-des-backoff" className="text-[11px] text-muted-foreground">
                Backoff:
              </label>
              <select
                id="lesson-des-backoff"
                value={backoffStrategy}
                onChange={(e) =>
                  updateDesParams({ backoffStrategy: e.target.value as RetryBackoffStrategy })
                }
                className="h-6 rounded border border-border bg-surface-elevated px-2 text-[11px] text-foreground"
              >
                <option value="fixed">
                  {tBi(locale, "Khoảng cố định", "Fixed Interval")}
                </option>
                <option value="exponential">
                  {tBi(locale, "Lũy thừa (Exponential)", "Exponential")}
                </option>
                <option value="exponential_jitter">Exponential + Full Jitter</option>
              </select>
            </div>
          )}

          {spec.controls.allowCircuitBreakerToggle && (
            <Button
              type="button"
              size="sm"
              variant={circuitBreakerEnabled ? "default" : "outline"}
              onClick={() => updateDesParams({ circuitBreakerEnabled: !circuitBreakerEnabled })}
              className="h-6 px-2 text-[10px]"
            >
              Circuit Breaker: {onOff(circuitBreakerEnabled)}
            </Button>
          )}

          {spec.controls.allowIdempotencyToggle && (
            <Button
              type="button"
              size="sm"
              variant={idempotencyEnabled ? "default" : "outline"}
              onClick={() => updateDesParams({ idempotencyEnabled: !idempotencyEnabled })}
              className="h-6 px-2 text-[10px]"
            >
              Idempotency Keys: {onOff(idempotencyEnabled)}
            </Button>
          )}

          {spec.controls.allowLoadSheddingToggle && (
            <Button
              type="button"
              size="sm"
              variant={loadSheddingEnabled ? "default" : "outline"}
              onClick={() => updateDesParams({ loadSheddingEnabled: !loadSheddingEnabled })}
              className="h-6 px-2 text-[10px]"
            >
              Load Shedding: {onOff(loadSheddingEnabled)}
            </Button>
          )}

          {spec.controls.allowBulkheadToggle && (
            <Button
              type="button"
              size="sm"
              variant={bulkheadEnabled ? "default" : "outline"}
              onClick={() => updateDesParams({ bulkheadEnabled: !bulkheadEnabled })}
              className="h-6 px-2 text-[10px]"
            >
              {tBi(locale, "Cô lập Bulkhead:", "Bulkhead Isolation:")} {onOff(bulkheadEnabled)}
            </Button>
          )}

          {spec.controls.allowDlqToggle && (
            <Button
              type="button"
              size="sm"
              variant={dlqEnabled ? "default" : "outline"}
              onClick={() => updateDesParams({ dlqEnabled: !dlqEnabled })}
              className="h-6 px-2 text-[10px]"
            >
              Dead Letter Queue: {onOff(dlqEnabled)}
            </Button>
          )}

          {spec.controls.allowDownstreamFailureToggle && (
            <Button
              type="button"
              size="sm"
              variant={downstreamFailureEnabled ? "danger" : "outline"}
              onClick={() =>
                updateDesParams({ downstreamFailureEnabled: !downstreamFailureEnabled })
              }
              className="h-6 px-2 text-[10px]"
            >
              {tBi(locale, "Lỗi Downstream:", "Downstream Failure:")}{" "}
              {downstreamFailureEnabled
                ? tBi(locale, "ĐANG GÂY LỖI", "INJECTED")
                : tBi(locale, "BÌNH THƯỜNG", "HEALTHY")}
            </Button>
          )}

          {spec.controls.allowLinkPartitionToggle && (
            <Button
              type="button"
              size="sm"
              variant={linkPartitioned ? "danger" : "outline"}
              onClick={() => updateDesParams({ linkPartitioned: !linkPartitioned })}
              className="h-6 px-2 text-[10px]"
            >
              {tBi(locale, "Phân vùng mạng:", "Region Link:")}{" "}
              {linkPartitioned
                ? tBi(locale, "NGẮT KẾT NỐI", "DISCONNECTED")
                : tBi(locale, "ĐÃ KẾT NỐI", "CONNECTED")}
            </Button>
          )}

          {spec.controls.allowNodeCrash && (
            <div className="flex flex-wrap items-center gap-1">
              {crashableNodeIds.map((nid) => {
                const isDown = snapshot?.nodes[nid]?.status === "failed";
                return (
                  <Button
                    key={nid}
                    type="button"
                    size="sm"
                    variant={isDown ? "danger" : "outline"}
                    onClick={() => toggleNodeFailure(nid)}
                    className="h-6 gap-1 px-2 font-mono-tabular text-[10px]"
                  >
                    <Power className="h-2.5 w-2.5" />
                    {nid}: {isDown ? tBi(locale, "NGỪNG", "DOWN") : tBi(locale, "CHẠY", "UP")}
                  </Button>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Telemetry Bar */}
        {metrics && (
          <div className="grid grid-cols-3 gap-1.5 font-mono-tabular text-[10px] sm:grid-cols-6">
            <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
              <span className="text-muted-foreground">
                {tBi(locale, "In RPS / Hoàn tất", "In / Done RPS")}
              </span>
              <div className="font-semibold text-foreground">
                {metrics.incomingRps.toFixed(0)} / {metrics.completedRps.toFixed(0)}
              </div>
            </div>
            <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
              <span className="text-muted-foreground">p50 / p95</span>
              <div className="font-semibold text-foreground">
                {metrics.p50LatencyMs.toFixed(0)}ms / {metrics.p95LatencyMs.toFixed(0)}ms
              </div>
            </div>
            <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
              <span className="text-muted-foreground">p99</span>
              <div className="font-semibold text-accent">{metrics.p99LatencyMs.toFixed(1)}ms</div>
            </div>
            <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
              <span className="text-muted-foreground">
                {tBi(locale, "Tỷ lệ lỗi", "Error Rate")}
              </span>
              <div
                className={cn(
                  "font-semibold",
                  metrics.errorRate > 0.02 ? "text-danger" : "text-success",
                )}
              >
                {(metrics.errorRate * 100).toFixed(2)}%
              </div>
            </div>
            <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
              <span className="text-muted-foreground">OK / Total</span>
              <div className="font-semibold text-foreground">
                {metrics.successfulRequests}/{metrics.totalRequests}
              </div>
            </div>
            <div className="rounded border border-border bg-surface-elevated/50 px-2 py-1">
              <span className="text-muted-foreground">
                {cacheNode?.cacheStats
                  ? tBi(locale, "Tỷ lệ trúng Cache", "Cache Hit")
                  : replicaNodes.length > 0
                    ? tBi(locale, "Đọc cũ", "Stale Reads")
                    : cbNode?.circuitBreakerStats
                      ? tBi(locale, "Mạch", "Circuit")
                      : spec.controls.allowIdempotencyToggle
                        ? tBi(locale, "Trùng / Lặp lại", "Dupes / Replays")
                        : spec.controls.allowDlqToggle
                          ? tBi(locale, "DLQ / Thử lại", "DLQ / Retries")
                          : spec.controls.allowLoadSheddingToggle
                            ? tBi(locale, "Xả tải / Hàng đợi", "Shed / Queue")
                            : tBi(locale, "Độ sâu hàng đợi", "Queue")}
              </span>
              <div className="font-semibold text-accent">
                {cacheNode?.cacheStats
                  ? `${Math.round(cacheNode.cacheStats.hitRatio * 100)}%`
                  : replicaNodes.length > 0
                    ? `${totalStaleReads}/${totalReplicaReads}`
                    : cbNode?.circuitBreakerStats
                      ? `${cbNode.circuitBreakerStats.state.toUpperCase()} (${cbNode.circuitBreakerStats.tripCount} ${tBi(locale, "lần ngắt", "trips")})`
                      : spec.controls.allowIdempotencyToggle
                        ? `${totalResilience.duplicateSideEffects} ${tBi(locale, "trùng", "dup")} / ${totalResilience.idempotencyHits} hit`
                        : spec.controls.allowDlqToggle
                          ? `${totalResilience.dlqRoutedCount} DLQ / ${totalResilience.retryAttempts} ${tBi(locale, "thử lại", "ret")}`
                          : spec.controls.allowLoadSheddingToggle
                            ? `${totalResilience.loadShedCount} ${tBi(locale, "xả", "shed")} / ${metrics.queueDepth} q`
                            : `${metrics.queueDepth}`}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3D/2D/Text Viewport */}
      <div className="h-[340px] w-full p-2">
        <SceneViewportShell
          lab={labAdapter}
          snapshot={snapshot}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          isPlaying={status === "running"}
          viewMode={viewMode}
          cameraPreset={cameraPreset}
          cameraResetNonce={cameraResetNonce}
          quality={graphicsQuality}
          reducedMotion={reducedMotion}
          onSelectNode={(id) => {
            selectNode(id);
            onNodeFocus?.(id);
          }}
          onHoverNode={hoverNode}
          onViewModeChange={setViewMode}
          onCameraPresetChange={setCameraPreset}
          onResetCamera={triggerResetCamera}
          onQualityChange={setGraphicsQuality}
          onReducedMotionChange={setReducedMotion}
        />
      </div>

      {/* Live Challenge Evaluation Footer */}
      <div className="border-t border-border bg-surface px-3 py-2 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            {challengePassed || evalResult.passed ? (
              <ShieldCheck className="h-4 w-4 text-success" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-accent" />
            )}
            <span>
              {challengePassed || evalResult.passed
                ? tBi(locale, "Đã vượt qua kiểm chứng!", "Challenge Passed!")
                : tBi(locale, "Đánh giá thử thách trực tiếp", "Live Challenge Evaluation")}
            </span>
          </div>
          <Badge variant={challengePassed || evalResult.passed ? "success" : "muted"}>
            {spec.accentMetricLabel}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {evalResult.checks.map((chk) => (
            <span
              key={chk.label}
              className="inline-flex items-center gap-1 rounded border border-border bg-background/70 px-2 py-0.5 font-mono-tabular text-[10px]"
            >
              {chk.passed ? (
                <CheckCircle2 className="h-3 w-3 text-success" />
              ) : (
                <Circle className="h-3 w-3 text-muted-foreground" />
              )}
              <span className="text-muted-foreground">{chk.label}:</span>
              <span className={chk.passed ? "text-success font-semibold" : "text-foreground"}>
                {chk.actual}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
