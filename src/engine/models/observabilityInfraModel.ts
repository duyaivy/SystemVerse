/**
 * Pure TypeScript deterministic models for Observability & Reliability:
 * - Logging, Metrics & Tracing (Three Pillars, Correlation IDs, Label Cardinality Explosion)
 * - Distributed Tracing (W3C traceparent propagation, Span Waterfall, Orphaned Spans, Critical Path)
 * - SLI, SLO, SLA & Error Budgets (Good/Total ratio, Burn Rate, Release Freeze vs Contractual SLA)
 * - Latency Percentiles (Computed directly from SeededPRNG observations via calculatePercentile)
 *
 * Strictly framework-independent: zero React, Next.js, Three.js, DOM, Math.random, or Date.now.
 */

import { calculatePercentile } from "../metrics";
import { SeededPRNG } from "../prng";
import type { SimEventEntry } from "./distributedAlgorithmsModel";

const MAX_LOG_ENTRIES = 60;

function appendLog(
  logs: SimEventEntry[],
  nextId: number,
  timeMs: number,
  severity: SimEventEntry["severity"],
  summary: string,
  causeAndEffect: string,
): number {
  logs.push({ id: nextId, timeMs, severity, summary, causeAndEffect });
  if (logs.length > MAX_LOG_ENTRIES) {
    logs.splice(0, logs.length - MAX_LOG_ENTRIES);
  }
  return nextId + 1;
}

// ============================================================================
// 1. Logging, Metrics & Tracing Pillars Model (Lesson 81)
// ============================================================================

export type PillarFocus = "logs" | "metrics" | "tracing";

export interface SimulatedTelemetryOutput {
  readonly structuredLogs: ReadonlyArray<{
    readonly tsMs: number;
    readonly level: "INFO" | "ERROR";
    readonly service: string;
    readonly traceId: string;
    readonly msg: string;
  }>;
  readonly metricSeriesCount: number;
  readonly cardinalityExploded: boolean;
  readonly errorCounter: number;
  readonly requestCounter: number;
  readonly traceSummary: string;
}

export class ObservabilityPillarsModel {
  private correlationEnabled = true;
  private unboundedLabelMode = false;
  private requestsProcessed = 0;
  private errorsObserved = 0;
  private uniqueSeriesKeys = new Set<string>();
  private structuredLogs: Array<{
    readonly tsMs: number;
    readonly level: "INFO" | "ERROR";
    readonly service: string;
    readonly traceId: string;
    readonly msg: string;
  }> = [];
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.correlationEnabled = true;
    this.unboundedLabelMode = false;
    this.requestsProcessed = 0;
    this.errorsObserved = 0;
    this.uniqueSeriesKeys.clear();
    this.structuredLogs = [];
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Observability pipeline ready (Structured JSON Logs + Low-Cardinality Metrics + Traces)",
      "Metrics detect anomalies cheaply ('how much?'), Traces pinpoint slow hops ('where?'), and Logs explain discrete context ('why?').",
    );
  }

  public setConfig(patch: Partial<{ readonly correlationEnabled: boolean; readonly unboundedLabelMode: boolean }>): void {
    if (patch.correlationEnabled !== undefined) this.correlationEnabled = patch.correlationEnabled;
    if (patch.unboundedLabelMode !== undefined) {
      this.unboundedLabelMode = patch.unboundedLabelMode;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 25,
        this.unboundedLabelMode ? "error" : "success",
        `Metric label mode: ${this.unboundedLabelMode ? "UNBOUNDED (user_id + request_id in labels)" : "BOUNDED (service, status_code)"}`,
        this.unboundedLabelMode
          ? "Putting high-cardinality IDs into Prometheus/metric labels explodes time-series memory (OOM hazard)!"
          : "Keeping metric labels bounded (e.g., <20 status/route values) keeps TSDB memory flat.",
      );
    }
  }

  public simulateCheckoutBatch(failMode: boolean): SimulatedTelemetryOutput {
    for (let i = 0; i < 5; i += 1) {
      const id = this.seq++;
      this.requestsProcessed += 1;
      const traceId = this.correlationEnabled ? `tr-9f${String(id).padStart(4, "0")}` : "none";
      const status = failMode && i >= 3 ? 504 : 200;
      if (status >= 500) this.errorsObserved += 1;

      if (this.unboundedLabelMode) {
        this.uniqueSeriesKeys.add(`route=/checkout,status=${status},user_id=u-${id},req_id=r-${id}`);
      } else {
        this.uniqueSeriesKeys.add(`route=/checkout,status=${status}`);
      }

      this.structuredLogs.push({
        tsMs: id * 25,
        level: status >= 500 ? "ERROR" : "INFO",
        service: status >= 500 ? "payment-svc" : "api-gateway",
        traceId,
        msg:
          status >= 500
            ? `upstream timeout after 1200ms (user=u-${id})`
            : `checkout completed in 42ms`,
      });
    }
    if (this.structuredLogs.length > 10) {
      this.structuredLogs.splice(0, this.structuredLogs.length - 10);
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 25,
      failMode ? "warn" : "info",
      `Processed 5 checkouts (${this.errorsObserved} total errors, ${this.uniqueSeriesKeys.size} active metric series)`,
      this.correlationEnabled
        ? "Structured logs carry `traceId`, letting engineers jump straight from an error metric alert to the exact broken trace and logs."
        : "Without `traceId` correlation, logs across gateway and payment-svc cannot be stitched together during an incident.",
    );

    return this.getSnapshot();
  }

  public getSnapshot(): SimulatedTelemetryOutput & {
    readonly correlationEnabled: boolean;
    readonly unboundedLabelMode: boolean;
    readonly logs: ReadonlyArray<SimEventEntry>;
  } {
    return {
      correlationEnabled: this.correlationEnabled,
      unboundedLabelMode: this.unboundedLabelMode,
      structuredLogs: [...this.structuredLogs],
      metricSeriesCount: this.uniqueSeriesKeys.size,
      cardinalityExploded: this.uniqueSeriesKeys.size > 8,
      errorCounter: this.errorsObserved,
      requestCounter: this.requestsProcessed,
      traceSummary: this.correlationEnabled
        ? "api-gateway -> order-svc -> payment-svc (linked via traceId)"
        : "Unlinked logs (missing correlation IDs)",
      logs: this.logs,
    };
  }
}

// ============================================================================
// 2. Distributed Tracing & Span Waterfall Model (Lesson 82)
// ============================================================================

export interface TraceSpanNode {
  readonly spanId: string;
  readonly parentSpanId: string | null;
  readonly traceId: string;
  readonly service: string;
  readonly operation: string;
  readonly startMs: number;
  readonly durationMs: number;
  readonly status: "ok" | "error" | "orphaned";
  readonly onCriticalPath: boolean;
  readonly depth: number;
}

export interface DistributedTraceSnapshot {
  readonly traceId: string;
  readonly propagateContext: boolean;
  readonly injectDbSlowdown: boolean;
  readonly totalDurationMs: number;
  readonly orphanSpanCount: number;
  readonly spans: ReadonlyArray<TraceSpanNode>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class DistributedTracingModel {
  private propagateContext = true;
  private injectDbSlowdown = false;
  private traceSeq = 1;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.propagateContext = true;
    this.injectDbSlowdown = false;
    this.traceSeq = 1;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Distributed tracer initialized (W3C traceparent propagation ON)",
      "Parent span exports `traceparent: 00-<traceId>-<spanId>-01` across HTTP and queue boundaries.",
    );
  }

  public setConfig(patch: Partial<{ readonly propagateContext: boolean; readonly injectDbSlowdown: boolean }>): void {
    if (patch.propagateContext !== undefined) this.propagateContext = patch.propagateContext;
    if (patch.injectDbSlowdown !== undefined) this.injectDbSlowdown = patch.injectDbSlowdown;
    this.traceSeq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.traceSeq * 100,
      !this.propagateContext || this.injectDbSlowdown ? "warn" : "success",
      `Trace #${this.traceSeq}: propagation=${this.propagateContext ? "W3C traceparent" : "BROKEN"}, DB slowdown=${this.injectDbSlowdown ? "ON (+180ms)" : "OFF"}`,
      !this.propagateContext
        ? "Downstream worker forgot to inject `traceparent`, splitting the async consumer into a disconnected orphan traceId!"
        : this.injectDbSlowdown
          ? "Critical path highlights `inventory-db` consuming most of end-to-end waterfall latency."
          : "All child spans link cleanly under one unified root `traceId`.",
    );
  }

  public getSnapshot(): DistributedTraceSnapshot {
    const traceId = `0af7651916cd43dd8448eb211c80319${this.traceSeq}`;
    const dbMs = this.injectDbSlowdown ? 210 : 35;
    const invMs = 15 + dbMs;
    const totalMs = 25 + invMs + 20;

    const spans: TraceSpanNode[] = [
      {
        spanId: "sp-100",
        parentSpanId: null,
        traceId,
        service: "api-gateway",
        operation: "POST /checkout",
        startMs: 0,
        durationMs: totalMs,
        status: "ok",
        onCriticalPath: true,
        depth: 0,
      },
      {
        spanId: "sp-101",
        parentSpanId: "sp-100",
        traceId,
        service: "auth-svc",
        operation: "verifyJwt()",
        startMs: 6,
        durationMs: 12,
        status: "ok",
        onCriticalPath: false,
        depth: 1,
      },
      {
        spanId: "sp-102",
        parentSpanId: "sp-100",
        traceId,
        service: "inventory-svc",
        operation: "reserveStock()",
        startMs: 20,
        durationMs: invMs,
        status: this.injectDbSlowdown ? "error" : "ok",
        onCriticalPath: true,
        depth: 1,
      },
      {
        spanId: "sp-103",
        parentSpanId: "sp-102",
        traceId,
        service: "inventory-db",
        operation: "UPDATE stock FOR UPDATE",
        startMs: 28,
        durationMs: dbMs,
        status: this.injectDbSlowdown ? "error" : "ok",
        onCriticalPath: true,
        depth: 2,
      },
      {
        spanId: "sp-104",
        parentSpanId: this.propagateContext ? "sp-100" : null,
        traceId: this.propagateContext ? traceId : `orphan-trace-${this.traceSeq}`,
        service: "receipt-worker",
        operation: "sendEmailReceipt (async)",
        startMs: 22 + invMs,
        durationMs: 18,
        status: this.propagateContext ? "ok" : "orphaned",
        onCriticalPath: false,
        depth: this.propagateContext ? 1 : 0,
      },
    ];

    return {
      traceId,
      propagateContext: this.propagateContext,
      injectDbSlowdown: this.injectDbSlowdown,
      totalDurationMs: totalMs,
      orphanSpanCount: spans.filter((s) => s.status === "orphaned").length,
      spans,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 3. SLI, SLO, SLA & Error Budget Model (Lesson 83)
// ============================================================================

export interface SloSnapshot {
  readonly sloTargetPct: number;
  readonly slaContractPct: number;
  readonly totalRequests: number;
  readonly goodRequests: number;
  readonly badRequests: number;
  readonly currentSliPct: number;
  readonly allowedBadBudget: number;
  readonly remainingBudgetCount: number;
  readonly remainingBudgetPct: number;
  readonly releaseFrozen: boolean;
  readonly slaBreached: boolean;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class SloErrorBudgetModel {
  private sloTargetPct = 99.9;
  private slaContractPct = 99.5;
  private totalRequests = 10_000;
  private badRequests = 2;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private stepSeq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.sloTargetPct = 99.9;
    this.slaContractPct = 99.5;
    this.totalRequests = 10_000;
    this.badRequests = 2;
    this.logs = [];
    this.nextLogId = 1;
    this.stepSeq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Window initialized: 10,000 reqs, 2 errors (SLI 99.98% vs 99.9% SLO / 99.5% SLA)",
      "Internal SLO (99.9% = max 10 bad reqs) sits tighter than external SLA (99.5% = max 50 bad reqs) so engineering reacts before contractual penalties.",
    );
  }

  public setSloTarget(sloPct: 99.9 | 99.95 | 99.5): void {
    this.sloTargetPct = sloPct;
    this.slaContractPct = sloPct === 99.95 ? 99.9 : sloPct === 99.9 ? 99.5 : 99.0;
  }

  public simulateTrafficWindow(mode: "healthy" | "minor_deploy_bug" | "major_outage"): void {
    this.stepSeq += 1;
    const batch = 2000;
    const newBad = mode === "healthy" ? 1 : mode === "minor_deploy_bug" ? 8 : 45;
    this.totalRequests += batch;
    this.badRequests += newBad;

    const snap = this.getSnapshot();
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepSeq * 50,
      snap.slaBreached ? "error" : snap.releaseFrozen ? "warn" : "success",
      `+${batch} reqs (${newBad} errors) -> SLI=${snap.currentSliPct.toFixed(3)}%, Error Budget Left=${snap.remainingBudgetPct.toFixed(1)}%`,
      snap.slaBreached
        ? "SLA BREACHED! Contractual credits triggered AND error budget exhausted."
        : snap.releaseFrozen
          ? "Error Budget EXHAUSTED! Freeze feature launches and shift engineering focus to reliability."
          : "Error budget remains healthy—feature deployments may proceed safely.",
    );
  }

  public getSnapshot(): SloSnapshot {
    const goodRequests = Math.max(0, this.totalRequests - this.badRequests);
    const currentSliPct = this.totalRequests > 0 ? (goodRequests / this.totalRequests) * 100 : 100;
    const allowedBadBudget = Math.max(
      1,
      Math.floor(this.totalRequests * (1 - this.sloTargetPct / 100)),
    );
    const remainingBudgetCount = allowedBadBudget - this.badRequests;
    const remainingBudgetPct = Math.max(
      0,
      (remainingBudgetCount / allowedBadBudget) * 100,
    );
    return {
      sloTargetPct: this.sloTargetPct,
      slaContractPct: this.slaContractPct,
      totalRequests: this.totalRequests,
      goodRequests,
      badRequests: this.badRequests,
      currentSliPct,
      allowedBadBudget,
      remainingBudgetCount,
      remainingBudgetPct,
      releaseFrozen: remainingBudgetCount <= 0,
      slaBreached: currentSliPct < this.slaContractPct,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 4. Latency Percentiles Model (Lesson 84 — Computed From Real Observations)
// ============================================================================

export interface LatencyHistogramSnapshot {
  readonly sampleCount: number;
  readonly tailSpikeRate: number;
  readonly fanOutCalls: number;
  readonly meanMs: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly p99Ms: number;
  readonly p999Ms: number;
  readonly fanOutP99HitProbPct: number;
  readonly buckets: ReadonlyArray<{ readonly label: string; readonly count: number }>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class LatencyHistogramModel {
  private readonly prng: SeededPRNG;
  private tailSpikeRate = 0.03;
  private fanOutCalls = 1;
  private samples: number[] = [];
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private genSeq = 1;

  constructor(seed = 8401) {
    this.prng = new SeededPRNG(seed);
    this.regenerateSamples();
  }

  public configure(opts: { readonly tailSpikeRate?: number; readonly fanOutCalls?: number }): void {
    if (opts.tailSpikeRate !== undefined) {
      this.tailSpikeRate = Math.max(0, Math.min(0.25, opts.tailSpikeRate));
    }
    if (opts.fanOutCalls !== undefined) {
      this.fanOutCalls = Math.max(1, Math.min(50, opts.fanOutCalls));
    }
    this.regenerateSamples();
  }

  public regenerateSamples(count = 1000): void {
    this.genSeq += 1;
    const next: number[] = [];
    for (let i = 0; i < count; i += 1) {
      // Simulate K parallel microservice calls: request latency = max(K calls)
      let maxCallMs = 0;
      for (let call = 0; call < this.fanOutCalls; call += 1) {
        const isTail = this.prng.chance(this.tailSpikeRate);
        const singleMs = isTail
          ? 180 + this.prng.exponential(140)
          : Math.max(4, this.prng.logNormal(16, 0.3));
        if (singleMs > maxCallMs) maxCallMs = singleMs;
      }
      next.push(Number(maxCallMs.toFixed(2)));
    }
    this.samples = next;

    const sorted = [...this.samples].sort((a, b) => a - b);
    const mean = this.samples.reduce((s, v) => s + v, 0) / Math.max(1, this.samples.length);
    const p99 = calculatePercentile(sorted, 0.99);
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.genSeq * 10,
      p99 > 200 ? "warn" : "info",
      `Generated ${count} observations (fanOut=${this.fanOutCalls}, tailRate=${Math.round(this.tailSpikeRate * 100)}%) -> mean=${mean.toFixed(1)}ms, p99=${p99.toFixed(1)}ms`,
      "Percentiles are computed directly via NIST R-7 interpolation over simulated observations—never hardcoded.",
    );
  }

  public getSnapshot(): LatencyHistogramSnapshot {
    const sorted = [...this.samples].sort((a, b) => a - b);
    const meanMs =
      this.samples.length > 0
        ? this.samples.reduce((sum, v) => sum + v, 0) / this.samples.length
        : 0;
    const p50Ms = calculatePercentile(sorted, 0.5);
    const p95Ms = calculatePercentile(sorted, 0.95);
    const p99Ms = calculatePercentile(sorted, 0.99);
    const p999Ms = calculatePercentile(sorted, 0.999);
    const fanOutP99HitProbPct = (1 - Math.pow(1 - this.tailSpikeRate, this.fanOutCalls)) * 100;

    const defs = [
      { label: "0–20ms", min: 0, max: 20 },
      { label: "20–50ms", min: 20, max: 50 },
      { label: "50–150ms", min: 50, max: 150 },
      { label: "150–350ms", min: 150, max: 350 },
      { label: "350ms+", min: 350, max: Number.POSITIVE_INFINITY },
    ];
    const buckets = defs.map((d) => ({
      label: d.label,
      count: this.samples.filter((v) => v >= d.min && v < d.max).length,
    }));

    return {
      sampleCount: this.samples.length,
      tailSpikeRate: this.tailSpikeRate,
      fanOutCalls: this.fanOutCalls,
      meanMs,
      p50Ms,
      p95Ms,
      p99Ms,
      p999Ms,
      fanOutP99HitProbPct,
      buckets,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 5. Docker & Container Architecture Model (Lesson 85)
// ============================================================================

export interface ContainerInstanceState {
  readonly id: string;
  readonly imageTag: string;
  readonly pidNamespace: number;
  readonly memoryUsedMb: number;
  readonly memoryLimitMb: number;
  readonly status: "running" | "oom_killed";
  readonly writableLayerMb: number;
}

export class ContainerArchitectureModel {
  private registryPulled = false;
  private imageDigest = "sha256:9f84b2c1";
  private sharedReadOnlyLayersMb = 84;
  private containers: ContainerInstanceState[] = [];
  private seq = 1;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.registryPulled = false;
    this.containers = [];
    this.seq = 1;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Host kernel + containerd/runc runtime ready (no local image cached yet)",
      "Registries store immutable OCI image layers; containerd pulls blobs once and shares read-only lower layers across containers.",
    );
  }

  public pullImageFromRegistry(): void {
    this.registryPulled = true;
    this.seq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "success",
      `Pulled OCI Image api-svc:v2 (${this.imageDigest}, ${this.sharedReadOnlyLayersMb} MB read-only layers)`,
      "Container runtime downloaded immutable OverlayFS lower layers into local cache.",
    );
  }

  public startContainer(memoryLimitMb = 256): ContainerInstanceState {
    if (!this.registryPulled) {
      this.pullImageFromRegistry();
    }
    const id = `ctr-${this.seq++}`;
    const ctr: ContainerInstanceState = {
      id,
      imageTag: "api-svc:v2",
      pidNamespace: 4000 + this.seq,
      memoryUsedMb: 64,
      memoryLimitMb,
      status: "running",
      writableLayerMb: 2,
    };
    this.containers.push(ctr);
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "info",
      `runc spawned ${id} (PID ns=${ctr.pidNamespace}, cgroup mem=${memoryLimitMb}MB) sharing host kernel`,
      "Namespaces isolate PIDs/network/mounts while cgroups enforce CPU/RAM limits—no guest OS boot required.",
    );
    return ctr;
  }

  public allocateMemorySpike(containerId: string, addMb: number): void {
    this.seq += 1;
    this.containers = this.containers.map((c) => {
      if (c.id !== containerId || c.status === "oom_killed") return c;
      const nextUsed = c.memoryUsedMb + addMb;
      if (nextUsed > c.memoryLimitMb) {
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.seq * 20,
          "error",
          `${c.id} OOMKilled (Exit 137)! Used ${nextUsed}MB > cgroup limit ${c.memoryLimitMb}MB`,
          "Linux cgroup memory controller killed only the offending container without crashing the host kernel or sibling containers.",
        );
        return { ...c, memoryUsedMb: c.memoryLimitMb, status: "oom_killed" };
      }
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "info",
        `${c.id} allocated +${addMb}MB (now ${nextUsed}/${c.memoryLimitMb}MB)`,
        "Container stays healthy within cgroup RAM ceiling.",
      );
      return { ...c, memoryUsedMb: nextUsed };
    });
  }

  public getSnapshot() {
    const runningCount = this.containers.filter((c) => c.status === "running").length;
    const oomKilledCount = this.containers.filter((c) => c.status === "oom_killed").length;
    const totalHostImageStorageMb = this.registryPulled
      ? this.sharedReadOnlyLayersMb + this.containers.reduce((s, c) => s + c.writableLayerMb, 0)
      : 0;
    return {
      registryPulled: this.registryPulled,
      imageDigest: this.imageDigest,
      sharedReadOnlyLayersMb: this.sharedReadOnlyLayersMb,
      totalHostImageStorageMb,
      runningCount,
      oomKilledCount,
      containers: [...this.containers],
      logs: this.logs,
    };
  }
}

// ============================================================================
// 6. Kubernetes Architecture Model (Lesson 86)
// ============================================================================

export interface K8sPodState {
  readonly id: string;
  readonly nodeId: "worker-1" | "worker-2";
  readonly status: "Running" | "Pending" | "Terminating";
  readonly revision: string;
}

export interface K8sWorkerNode {
  readonly id: "worker-1" | "worker-2";
  readonly kubeletHealthy: boolean;
  readonly kubeProxyActive: boolean;
}

export class KubernetesClusterModel {
  private controlPlaneHealthy = true;
  private desiredReplicas = 3;
  private workers: K8sWorkerNode[] = [];
  private pods: K8sPodState[] = [];
  private seq = 1;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.controlPlaneHealthy = true;
    this.desiredReplicas = 3;
    this.workers = [
      { id: "worker-1", kubeletHealthy: true, kubeProxyActive: true },
      { id: "worker-2", kubeletHealthy: true, kubeProxyActive: true },
    ];
    this.pods = [
      { id: "api-pod-1", nodeId: "worker-1", status: "Running", revision: "v1" },
      { id: "api-pod-2", nodeId: "worker-2", status: "Running", revision: "v1" },
      { id: "api-pod-3", nodeId: "worker-1", status: "Running", revision: "v1" },
    ];
    this.seq = 4;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Kubernetes cluster ready: Control Plane (apiserver+etcd+scheduler+controller) + 2 Worker Nodes (desired=3)",
      "Controllers watch etcd via apiserver and reconcile actual Pods toward Deployment desiredReplicas.",
    );
  }

  public setDesiredReplicas(count: 2 | 3 | 4): void {
    this.desiredReplicas = count;
    this.reconcile("Desired replicas updated to " + count);
  }

  public toggleControlPlane(): void {
    this.controlPlaneHealthy = !this.controlPlaneHealthy;
    this.seq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      this.controlPlaneHealthy ? "success" : "warn",
      this.controlPlaneHealthy
        ? "Control Plane (apiserver/etcd/scheduler) RECOVERED — resuming reconciliation"
        : "Control Plane DOWN — existing Worker Pods & kube-proxy KEEP serving data-plane traffic, but scaling/rescheduling PAUSES!",
      this.controlPlaneHealthy
        ? "Controllers immediately reconcile any queued desired-state drift."
        : "Decoupling Control Plane from Worker data plane keeps live user traffic flowing during control-plane outages.",
    );
    if (this.controlPlaneHealthy) {
      this.reconcile("Post-recovery reconciliation");
    }
  }

  public toggleWorkerCrash(workerId: "worker-1" | "worker-2"): void {
    this.workers = this.workers.map((w) =>
      w.id === workerId
        ? { ...w, kubeletHealthy: !w.kubeletHealthy, kubeProxyActive: !w.kubeProxyActive }
        : w,
    );
    const target = this.workers.find((w) => w.id === workerId);
    const down = target ? !target.kubeletHealthy : false;
    this.seq += 1;

    if (down) {
      this.pods = this.pods.filter((p) => p.nodeId !== workerId);
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "error",
        `${workerId} kubelet stopped heartbeating — Pods on ${workerId} lost!`,
        this.controlPlaneHealthy
          ? "Controller Manager notices missing replicas; Scheduler places replacement Pods onto healthy worker."
          : "Control Plane is DOWN, so replacement Pods CANNOT be scheduled until Control Plane recovers.",
      );
      this.reconcile(`${workerId} failure recovery`);
    } else {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "success",
        `${workerId} rejoined cluster cleanly (kubelet + containerd + kube-proxy active)`,
        "Worker is ready to receive future Pod placements from kube-scheduler.",
      );
    }
  }

  private reconcile(reason: string): void {
    if (!this.controlPlaneHealthy) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "warn",
        `Skipped reconciliation (${reason}): kube-apiserver/etcd unreachable`,
        "Control plane is required to persist Deployment changes and schedule new Pods.",
      );
      return;
    }

    const healthyWorkers = this.workers.filter((w) => w.kubeletHealthy);
    if (healthyWorkers.length === 0) {
      while (this.pods.length < this.desiredReplicas) {
        this.pods.push({
          id: `api-pod-${this.seq++}`,
          nodeId: "worker-1",
          status: "Pending",
          revision: "v1",
        });
      }
      return;
    }

    // Remove Pending if healthy workers exist and trim excess pods
    this.pods = this.pods.filter((p) => p.status === "Running");
    while (this.pods.length > this.desiredReplicas) {
      this.pods.pop();
    }
    let idx = 0;
    while (this.pods.length < this.desiredReplicas) {
      const targetWorker = healthyWorkers[idx % healthyWorkers.length]!;
      idx += 1;
      this.pods.push({
        id: `api-pod-${this.seq++}`,
        nodeId: targetWorker.id,
        status: "Running",
        revision: "v1",
      });
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "success",
      `Reconciled (${reason}): ${this.pods.length}/${this.desiredReplicas} Running Pods across ${healthyWorkers.length} healthy worker(s)`,
      "Deployment controller + kube-scheduler converged actual state to desired state in etcd.",
    );
  }

  public getSnapshot() {
    const runningPods = this.pods.filter((p) => p.status === "Running").length;
    return {
      controlPlaneHealthy: this.controlPlaneHealthy,
      desiredReplicas: this.desiredReplicas,
      runningPods,
      dataPlaneServing: runningPods > 0 && this.workers.some((w) => w.kubeletHealthy),
      workers: [...this.workers],
      pods: [...this.pods],
      logs: this.logs,
    };
  }
}

// ============================================================================
// 7. Rolling vs Blue-Green Deployment Model (Lesson 87)
// ============================================================================

export type DeployStrategyKind = "rolling" | "blue_green";

export interface DeploymentSnapshot {
  readonly strategy: DeployStrategyKind;
  readonly stepIndex: number;
  readonly activeInstancesCount: number;
  readonly v1TrafficPct: number;
  readonly v2TrafficPct: number;
  readonly mixedVersionsLive: boolean;
  readonly v2HealthCheckPassed: boolean;
  readonly injectV2Bug: boolean;
  readonly downtimeSeconds: number;
  readonly rollbackCompleted: boolean;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class DeploymentStrategyModel {
  private strategy: DeployStrategyKind = "rolling";
  private stepIndex = 0;
  private injectV2Bug = false;
  private rollbackCompleted = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.stepIndex = 0;
    this.injectV2Bug = false;
    this.rollbackCompleted = false;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Production serving 100% v1 across 4 instances",
      "Compare Rolling (gradual replacement, mixed v1+v2, 1.25x peak) vs Blue-Green (2x staging + instant cutover/rollback).",
    );
  }

  public setStrategy(strategy: DeployStrategyKind): void {
    this.strategy = strategy;
    this.stepIndex = 0;
    this.rollbackCompleted = false;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      10,
      "info",
      `Switched deployment strategy to ${strategy === "rolling" ? "Rolling Update (maxSurge=1)" : "Blue-Green (2x parallel environment)"}`,
      strategy === "rolling"
        ? "Saves steady-state infrastructure cost, but v1 and v2 serve live traffic concurrently during rollout."
        : "Requires 2x compute temporarily, enabling full pre-cutover readiness testing and instant router rollback.",
    );
  }

  public setInjectV2Bug(bug: boolean): void {
    this.injectV2Bug = bug;
  }

  public advanceRollout(): void {
    if (this.stepIndex >= 4) return;
    this.stepIndex += 1;
    this.rollbackCompleted = false;

    if (this.strategy === "rolling") {
      if (this.injectV2Bug && this.stepIndex === 2) {
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.stepIndex * 30,
          "warn",
          "Rolling Step 2: New v2 readiness probe FAILED -> rollout paused (v1 still serves healthy pods)",
          "Readiness probes stop bad v2 pods from receiving traffic, though rolling back already-replaced pods takes another rollout pass.",
        );
        return;
      }
      const v2Pct = this.stepIndex * 25;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepIndex * 30,
        "info",
        `Rolling Step ${this.stepIndex}/4: Traffic split ${100 - v2Pct}% v1 / ${v2Pct}% v2 (zero downtime)`,
        v2Pct > 0 && v2Pct < 100
          ? "Both v1 and v2 are live simultaneously—DB schemas and caches MUST stay backward-compatible!"
          : "Rolling update reached 100% v2.",
      );
    } else {
      const msg =
        this.stepIndex === 1
          ? "Blue-Green Step 1: Provisioned full Green (v2) fleet (8 total instances = 2x compute, 0% live traffic)"
          : this.stepIndex === 2
            ? this.injectV2Bug
              ? "Blue-Green Step 2: Green readiness smoke-test FAILED — Blue (v1) untouched at 100%!"
              : "Blue-Green Step 2: Green (v2) passed smoke & readiness checks cleanly off-line"
            : this.stepIndex === 3
              ? this.injectV2Bug
                ? "Cutover blocked because Green failed health checks (0% customer impact)"
                : "Blue-Green Step 3: Load balancer switched 100% traffic Blue -> Green instantaneously!"
              : "Blue-Green Step 4: Blue (v1) kept warm briefly for 1-click rollback before teardown";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepIndex * 30,
        this.injectV2Bug && this.stepIndex >= 2 ? "error" : "success",
        msg,
        "Blue-Green avoids mixed-version user traffic, at the cost of 2x temporary fleet capacity.",
      );
    }
  }

  public instantRollback(): void {
    this.stepIndex = 0;
    this.rollbackCompleted = true;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      150,
      "success",
      this.strategy === "blue_green"
        ? "Blue-Green Rollback: Router flipped back to warm Blue (v1) in <1s!"
        : "Rolling Rollback: Re-scheduling v1 pods gradually to replace v2",
      "Blue-Green offers instant router rollback as long as database migrations remain backward-compatible with v1.",
    );
  }

  public getSnapshot(): DeploymentSnapshot {
    const v2HealthCheckPassed = !this.injectV2Bug;
    let v1Pct = 100;
    let v2Pct = 0;
    let instances = 4;

    if (this.strategy === "rolling") {
      const effectiveSteps = this.injectV2Bug ? Math.min(1, this.stepIndex) : this.stepIndex;
      v2Pct = effectiveSteps * 25;
      v1Pct = 100 - v2Pct;
      instances = this.stepIndex > 0 && this.stepIndex < 4 ? 5 : 4;
    } else {
      instances = this.stepIndex >= 1 && this.stepIndex < 4 ? 8 : 4;
      if (!this.injectV2Bug && this.stepIndex >= 3) {
        v1Pct = 0;
        v2Pct = 100;
      }
    }

    return {
      strategy: this.strategy,
      stepIndex: this.stepIndex,
      activeInstancesCount: instances,
      v1TrafficPct: v1Pct,
      v2TrafficPct: v2Pct,
      mixedVersionsLive: v1Pct > 0 && v2Pct > 0,
      v2HealthCheckPassed,
      injectV2Bug: this.injectV2Bug,
      downtimeSeconds: 0,
      rollbackCompleted: this.rollbackCompleted,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 8. Canary Releases & Feature Flags Model (Lesson 88)
// ============================================================================

export class CanaryFeatureFlagModel {
  private canaryTrafficPct: 0 | 5 | 25 | 50 | 100 = 0;
  private canaryBugInjected = false;
  private autoRollbackTriggered = false;
  private flagEnabled = false;
  private flagBetaOnly = true;
  private flagRolloutPct: 0 | 10 | 50 | 100 = 0;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.canaryTrafficPct = 0;
    this.canaryBugInjected = false;
    this.autoRollbackTriggered = false;
    this.flagEnabled = false;
    this.flagBetaOnly = true;
    this.flagRolloutPct = 0;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Progressive Delivery Lab ready: Canary Binary Routing vs Runtime Feature Flags",
      "Canary deploys a new binary to a small traffic slice (5%->100%); Feature Flags toggle code paths at runtime without redeploying.",
    );
  }

  public setCanaryShift(pct: 0 | 5 | 25 | 50 | 100): void {
    this.seq += 1;
    if (this.canaryBugInjected && pct > 5) {
      this.canaryTrafficPct = 0;
      this.autoRollbackTriggered = true;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "error",
        `CANARY AUTO-ROLLBACK! 5xx SLI spiked on 5% canary slice -> reverted to 0% before hitting ${pct}%`,
        "Automated canary analysis (Kayenta/Argo Rollouts) compared canary error rate vs baseline and halted promotion.",
      );
      return;
    }
    this.canaryTrafficPct = pct;
    this.autoRollbackTriggered = false;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "info",
      `Canary deployment binary receiving ${pct}% production traffic`,
      "Canary limits blast radius of new binary regressions to a small monitored cohort.",
    );
  }

  public setCanaryBug(bug: boolean): void {
    this.canaryBugInjected = bug;
    if (bug && this.canaryTrafficPct > 0) {
      this.canaryTrafficPct = 0;
      this.autoRollbackTriggered = true;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        ++this.seq * 20,
        "error",
        "Canary health gate tripped on error spike -> Auto-Rolled back canary to 0%!",
        "Zero manual SSH needed: automated SLO metric guard stopped blast radius immediately.",
      );
    }
  }

  public configureFeatureFlag(patch: Partial<{ readonly enabled: boolean; readonly betaOnly: boolean; readonly rolloutPct: 0 | 10 | 50 | 100 }>): void {
    this.seq += 1;
    if (patch.enabled !== undefined) this.flagEnabled = patch.enabled;
    if (patch.betaOnly !== undefined) this.flagBetaOnly = patch.betaOnly;
    if (patch.rolloutPct !== undefined) this.flagRolloutPct = patch.rolloutPct;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      this.flagEnabled ? "success" : "warn",
      `Feature Flag 'new_checkout_ui': ${this.flagEnabled ? `ON (${this.flagBetaOnly ? "beta-testers" : `${this.flagRolloutPct}% users`})` : "KILL-SWITCH OFF (0 redeploy needed)"}`,
      "Decouples code deployment from feature release—instant runtime toggle in milliseconds without replacing pods.",
    );
  }

  public getSnapshot() {
    const canaryErrorRatePct = this.canaryTrafficPct > 0 && this.canaryBugInjected ? 8.5 : 0.05;
    return {
      canaryTrafficPct: this.canaryTrafficPct,
      canaryBugInjected: this.canaryBugInjected,
      canaryErrorRatePct,
      autoRollbackTriggered: this.autoRollbackTriggered,
      flagEnabled: this.flagEnabled,
      flagBetaOnly: this.flagBetaOnly,
      flagRolloutPct: this.flagRolloutPct,
      logs: this.logs,
    };
  }
}
