import type { SimTimeMs } from "@/engine/types";

/**
 * Pure TypeScript educational models for Microservices & Distributed
 * Architecture labs (Service Discovery, REST vs gRPC, Sagas, Transactional
 * Outbox, and Event Sourcing / CQRS Projections).
 *
 * Educational Modeling Assumptions & Limitations:
 * - Zero React, Next.js, Three.js, DOM, or server imports.
 * - Strictly deterministic: never calls `Math.random()` or `Date.now()`.
 * - Never performs real HTTP, gRPC, TCP, DNS, or database I/O.
 * - Wire-byte counts, latency estimates, Saga traces, Outbox deliveries, and
 *   projection replays use idealized analytical state-machine models rather than
 *   production network stacks, Protobuf compilers, or database WAL engines.
 */

// ---------------------------------------------------------------------------
// 1. Service Discovery Registry (Client-Side Caching vs Server-Side Probing)
// ---------------------------------------------------------------------------

export type ServiceDiscoveryMode = "client_side" | "server_side";

export interface ServiceInstanceRecord {
  readonly instanceId: string;
  readonly serviceName: string;
  readonly endpoint: string;
  readonly healthy: boolean;
  readonly lastHeartbeatMs: SimTimeMs;
  readonly ttlMs: number;
}

export interface RegisterServiceInstanceInput {
  readonly instanceId: string;
  readonly serviceName: string;
  readonly endpoint: string;
  readonly ttlMs: number;
  readonly nowMs?: SimTimeMs;
  readonly healthy?: boolean;
}

export interface ServiceDiscoveryResolution {
  readonly serviceName: string;
  readonly mode: ServiceDiscoveryMode;
  readonly nowMs: SimTimeMs;
  readonly cacheStatus: "hit" | "miss" | "expired" | "bypassed_server_side";
  readonly cacheAgeMs: number | null;
  readonly instances: ReadonlyArray<ServiceInstanceRecord>;
  readonly selectedInstance: ServiceInstanceRecord | null;
  readonly staleRouting: boolean;
  readonly crashedInstancesReturned: ReadonlyArray<string>;
  readonly evictedByHealthProbeIds: ReadonlyArray<string>;
  readonly expiredByTtlIds: ReadonlyArray<string>;
  readonly explanation: string;
}

interface MutableServiceInstance {
  readonly instanceId: string;
  readonly serviceName: string;
  readonly endpoint: string;
  healthy: boolean;
  lastHeartbeatMs: SimTimeMs;
  ttlMs: number;
  crashed: boolean;
}

interface ClientDiscoveryCacheEntry {
  cachedAtMs: SimTimeMs;
  instances: ReadonlyArray<ServiceInstanceRecord>;
}

/**
 * Deterministic educational model of a Service Discovery Registry comparing
 * client-side cached discovery against server-side active health probing.
 *
 * Limitation: Models a single client-side cache per `serviceName` rather than
 * independent caches across N heterogeneous client hosts.
 */
export class ServiceDiscoveryRegistry {
  private readonly instances = new Map<string, MutableServiceInstance>();
  private readonly clientCache = new Map<string, ClientDiscoveryCacheEntry>();
  private readonly rrCursorByService = new Map<string, number>();
  private currentTimeMs: SimTimeMs = 0;

  public register(input: RegisterServiceInstanceInput): ServiceInstanceRecord {
    const nowMs = input.nowMs ?? this.currentTimeMs;
    if (nowMs > this.currentTimeMs) {
      this.currentTimeMs = nowMs;
    }

    const record: MutableServiceInstance = {
      instanceId: input.instanceId,
      serviceName: input.serviceName,
      endpoint: input.endpoint,
      healthy: input.healthy ?? true,
      lastHeartbeatMs: nowMs,
      ttlMs: Math.max(1, input.ttlMs),
      crashed: false,
    };

    this.instances.set(input.instanceId, record);
    return this.toSnapshot(record);
  }

  public heartbeat(instanceId: string, nowMs?: SimTimeMs): boolean {
    const inst = this.instances.get(instanceId);
    if (!inst || inst.crashed) {
      return false;
    }

    const effectiveNow = nowMs ?? this.currentTimeMs;
    if (effectiveNow > this.currentTimeMs) {
      this.currentTimeMs = effectiveNow;
    }

    inst.lastHeartbeatMs = effectiveNow;
    inst.healthy = true;
    return true;
  }

  /**
   * Simulates an abrupt process crash: the instance stops sending heartbeats
   * without calling graceful deregister, leaving its registry lease active
   * until TTL expiration or an active server-side health probe detects it.
   */
  public crashInstance(instanceId: string): boolean {
    const inst = this.instances.get(instanceId);
    if (!inst) {
      return false;
    }
    inst.crashed = true;
    return true;
  }

  /**
   * Advances registry time and expires instances whose heartbeat lease TTL
   * has elapsed (`nowMs - lastHeartbeatMs >= ttlMs`).
   */
  public advanceClock(nowMs: SimTimeMs): ReadonlyArray<string> {
    if (nowMs > this.currentTimeMs) {
      this.currentTimeMs = nowMs;
    }

    const newlyExpired: string[] = [];
    for (const inst of this.instances.values()) {
      if (inst.healthy && this.currentTimeMs - inst.lastHeartbeatMs >= inst.ttlMs) {
        inst.healthy = false;
        newlyExpired.push(inst.instanceId);
      }
    }
    return newlyExpired;
  }

  public resolve(
    serviceName: string,
    mode: ServiceDiscoveryMode,
    clientCacheTtlMs: number,
    nowMs: SimTimeMs,
  ): ServiceDiscoveryResolution {
    const expiredByTtlIds = this.advanceClock(nowMs);
    const effectiveCacheTtl = Math.max(0, clientCacheTtlMs);

    if (mode === "server_side") {
      const evictedByHealthProbeIds: string[] = [];
      const healthyInstances: ServiceInstanceRecord[] = [];

      for (const inst of this.instances.values()) {
        if (inst.serviceName !== serviceName) {
          continue;
        }
        // Server-side gateway/router executes active health probes on the pool
        // and evicts crashed instances immediately without waiting for lease TTL.
        if (inst.crashed) {
          if (inst.healthy) {
            inst.healthy = false;
          }
          evictedByHealthProbeIds.push(inst.instanceId);
          continue;
        }
        if (inst.healthy) {
          healthyInstances.push(this.toSnapshot(inst));
        }
      }

      const selectedInstance = this.pickRoundRobin(serviceName, healthyInstances);
      return {
        serviceName,
        mode,
        nowMs,
        cacheStatus: "bypassed_server_side",
        cacheAgeMs: null,
        instances: healthyInstances,
        selectedInstance,
        staleRouting: false,
        crashedInstancesReturned: [],
        evictedByHealthProbeIds,
        expiredByTtlIds,
        explanation:
          evictedByHealthProbeIds.length > 0
            ? `Server-side active health probes evicted ${evictedByHealthProbeIds.length} crashed instance(s) immediately; routed only to healthy targets.`
            : "Server-side discovery queried live registry and verified healthy instances via active health checks.",
      };
    }

    // Client-side discovery checks local endpoint cache first.
    const existingCache = this.clientCache.get(serviceName);
    const cacheAgeMs = existingCache ? nowMs - existingCache.cachedAtMs : null;
    const isCacheFresh =
      existingCache !== undefined &&
      effectiveCacheTtl > 0 &&
      cacheAgeMs !== null &&
      cacheAgeMs < effectiveCacheTtl;

    if (isCacheFresh) {
      const crashedInstancesReturned = this.findCrashedIds(existingCache.instances);
      const selectedInstance = this.pickRoundRobin(serviceName, existingCache.instances);
      const staleRouting = crashedInstancesReturned.length > 0;

      return {
        serviceName,
        mode,
        nowMs,
        cacheStatus: "hit",
        cacheAgeMs,
        instances: existingCache.instances,
        selectedInstance,
        staleRouting,
        crashedInstancesReturned,
        evictedByHealthProbeIds: [],
        expiredByTtlIds,
        explanation: staleRouting
          ? `Client cache HIT (age ${cacheAgeMs}ms < TTL ${effectiveCacheTtl}ms): client still routes to crashed instance(s) [${crashedInstancesReturned.join(", ")}] until cache TTL expires.`
          : `Client cache HIT (age ${cacheAgeMs}ms < TTL ${effectiveCacheTtl}ms): all cached instances remain healthy.`,
      };
    }

    // Cache miss or expired: refresh from registry's currently healthy lease view.
    const refreshedInstances: ServiceInstanceRecord[] = [];
    for (const inst of this.instances.values()) {
      if (inst.serviceName === serviceName && inst.healthy) {
        refreshedInstances.push(this.toSnapshot(inst));
      }
    }

    this.clientCache.set(serviceName, {
      cachedAtMs: nowMs,
      instances: refreshedInstances,
    });

    const crashedInstancesReturned = this.findCrashedIds(refreshedInstances);
    const selectedInstance = this.pickRoundRobin(serviceName, refreshedInstances);
    const staleRouting = crashedInstancesReturned.length > 0;
    const cacheStatus = existingCache === undefined ? "miss" : "expired";

    return {
      serviceName,
      mode,
      nowMs,
      cacheStatus,
      cacheAgeMs: 0,
      instances: refreshedInstances,
      selectedInstance,
      staleRouting,
      crashedInstancesReturned,
      evictedByHealthProbeIds: [],
      expiredByTtlIds,
      explanation: staleRouting
        ? `Client cache ${cacheStatus} refreshed from registry, but registry heartbeat lease TTL has not expired yet for [${crashedInstancesReturned.join(", ")}].`
        : `Client cache ${cacheStatus} refreshed cleanly from registry (${refreshedInstances.length} healthy instance(s)).`,
    };
  }

  public getInstances(serviceName?: string): ReadonlyArray<ServiceInstanceRecord> {
    const result: ServiceInstanceRecord[] = [];
    for (const inst of this.instances.values()) {
      if (serviceName === undefined || inst.serviceName === serviceName) {
        result.push(this.toSnapshot(inst));
      }
    }
    return result;
  }

  public isInstanceCrashed(instanceId: string): boolean {
    return this.instances.get(instanceId)?.crashed ?? false;
  }

  public clearClientCache(): void {
    this.clientCache.clear();
  }

  public reset(): void {
    this.instances.clear();
    this.clientCache.clear();
    this.rrCursorByService.clear();
    this.currentTimeMs = 0;
  }

  private findCrashedIds(instances: ReadonlyArray<ServiceInstanceRecord>): string[] {
    const crashed: string[] = [];
    for (const entry of instances) {
      const live = this.instances.get(entry.instanceId);
      if (live === undefined || live.crashed || !live.healthy) {
        crashed.push(entry.instanceId);
      }
    }
    return crashed;
  }

  private pickRoundRobin(
    serviceName: string,
    candidates: ReadonlyArray<ServiceInstanceRecord>,
  ): ServiceInstanceRecord | null {
    if (candidates.length === 0) {
      return null;
    }
    const cursor = this.rrCursorByService.get(serviceName) ?? 0;
    const index = cursor % candidates.length;
    this.rrCursorByService.set(serviceName, cursor + 1);
    return candidates[index] ?? null;
  }

  private toSnapshot(inst: MutableServiceInstance): ServiceInstanceRecord {
    return {
      instanceId: inst.instanceId,
      serviceName: inst.serviceName,
      endpoint: inst.endpoint,
      healthy: inst.healthy,
      lastHeartbeatMs: inst.lastHeartbeatMs,
      ttlMs: inst.ttlMs,
    };
  }
}

// ---------------------------------------------------------------------------
// 2. REST (HTTP/1.1 + JSON) vs gRPC (HTTP/2 + Protobuf) Comparison
// ---------------------------------------------------------------------------

export interface RpcComparisonParams {
  readonly payloadBytes: number;
  readonly concurrentCalls: number;
  readonly streaming: boolean;
  readonly browserDirect: boolean;
}

export interface RpcProtocolProfile {
  readonly protocol: "rest_http1_json" | "grpc_http2_protobuf";
  readonly wireBytesPerCall: number;
  readonly totalWireBytes: number;
  readonly connectionsOpened: number;
  readonly applicationHolStalls: number;
  readonly tcpTransportHolRisk: boolean;
  readonly estimatedLatencyMs: number;
  readonly streamingSupport: "polling_or_sse_workaround" | "native_bidirectional_streams";
  readonly browserProxyRequired: boolean;
  readonly browserGatewayNote: string;
  readonly contractFit: "flexible_human_readable_json" | "strict_protobuf_schema_codegen";
}

export interface RpcProtocolComparison {
  readonly input: RpcComparisonParams;
  readonly rest: RpcProtocolProfile;
  readonly grpc: RpcProtocolProfile;
  readonly wireByteSavingsPercent: number;
  readonly latencyDeltaMs: number;
  readonly recommendedProtocol: "rest" | "grpc";
  readonly recommendationReason: string;
  readonly modelingAssumptions: ReadonlyArray<string>;
}

/**
 * Deterministically compares REST (HTTP/1.1 + JSON) vs gRPC (HTTP/2 + Protobuf).
 *
 * Educational Modeling Assumptions:
 * - `payloadBytes` represents logical structured message size before encoding.
 * - JSON text encoding adds ~1.4x key/punctuation expansion plus ~380B HTTP/1.1
 *   uncompressed header framing per request.
 * - Protobuf binary encoding compresses field keys to numeric tags (~0.55x)
 *   plus 46B per-call HTTP/2 HPACK + DATA + gRPC frame overhead and 80B initial
 *   HPACK table warmup.
 * - HTTP/1.1 browser/client origin pool is capped at 6 TCP connections, causing
 *   application-layer Head-of-Line queueing beyond 6 concurrent calls.
 */
export function compareRpcProtocols(params: RpcComparisonParams): RpcProtocolComparison {
  const payloadBytes = Math.max(1, Math.round(params.payloadBytes));
  const concurrentCalls = Math.max(1, Math.round(params.concurrentCalls));
  const streaming = Boolean(params.streaming);
  const browserDirect = Boolean(params.browserDirect);

  // Modeled wire size calculations
  const restHeaderOverheadPerCall = streaming ? 420 : 380;
  const restWireBytesPerCall = Math.ceil(payloadBytes * 1.4) + restHeaderOverheadPerCall;
  const restTotalWireBytes = restWireBytesPerCall * concurrentCalls;

  const grpcFramingPerCall = 46; // HPACK compressed headers (~32B) + HTTP/2 DATA (9B) + gRPC prefix (5B)
  const grpcWireBytesPerCall = Math.ceil(payloadBytes * 0.55) + grpcFramingPerCall;
  const grpcInitialHpackWarmupBytes = 80;
  const grpcTotalWireBytes = grpcInitialHpackWarmupBytes + grpcWireBytesPerCall * concurrentCalls;

  // Connection pooling & Head-of-Line stalls
  const maxHttp1PoolConnections = 6;
  const restConnectionsOpened = Math.min(concurrentCalls, maxHttp1PoolConnections);
  const restAppHolStalls = Math.max(0, concurrentCalls - restConnectionsOpened);
  const restBatches = Math.ceil(concurrentCalls / maxHttp1PoolConnections);

  const grpcConnectionsOpened = 1;
  const grpcAppHolStalls = 0;

  // Modeled latency estimate (baseline 20ms RTT + 4ms server work + serialization cost)
  const baseRttMs = 20;
  const serverProcMs = 4;
  const handshakeBaselineMs = baseRttMs * 1.5;
  const restSerializationMs = payloadBytes * 0.002;
  const grpcSerializationMs = payloadBytes * 0.0006;
  const streamingPenaltyMs = streaming ? baseRttMs * 0.5 : 0;

  const restEstimatedLatencyMs = Number(
    (
      handshakeBaselineMs +
      restBatches * (baseRttMs + serverProcMs + restSerializationMs) +
      streamingPenaltyMs
    ).toFixed(2),
  );

  const grpcProxyHopMs = browserDirect ? 6 : 0;
  const grpcEstimatedLatencyMs = Number(
    (
      handshakeBaselineMs +
      (baseRttMs + serverProcMs + grpcSerializationMs) +
      (concurrentCalls - 1) * 0.25 +
      grpcProxyHopMs
    ).toFixed(2),
  );

  const wireByteSavingsPercent = Number(
    (((restTotalWireBytes - grpcTotalWireBytes) / Math.max(1, restTotalWireBytes)) * 100).toFixed(1),
  );
  const latencyDeltaMs = Number((restEstimatedLatencyMs - grpcEstimatedLatencyMs).toFixed(2));

  const rest: RpcProtocolProfile = {
    protocol: "rest_http1_json",
    wireBytesPerCall: restWireBytesPerCall,
    totalWireBytes: restTotalWireBytes,
    connectionsOpened: restConnectionsOpened,
    applicationHolStalls: restAppHolStalls,
    tcpTransportHolRisk: false,
    estimatedLatencyMs: restEstimatedLatencyMs,
    streamingSupport: "polling_or_sse_workaround",
    browserProxyRequired: false,
    browserGatewayNote:
      "Browsers natively issue HTTP/1.1 + JSON via fetch/XHR with zero proxy translation.",
    contractFit: "flexible_human_readable_json",
  };

  const grpc: RpcProtocolProfile = {
    protocol: "grpc_http2_protobuf",
    wireBytesPerCall: grpcWireBytesPerCall,
    totalWireBytes: grpcTotalWireBytes,
    connectionsOpened: grpcConnectionsOpened,
    applicationHolStalls: grpcAppHolStalls,
    tcpTransportHolRisk: concurrentCalls > 1,
    estimatedLatencyMs: grpcEstimatedLatencyMs,
    streamingSupport: "native_bidirectional_streams",
    browserProxyRequired: browserDirect,
    browserGatewayNote: browserDirect
      ? "Requires grpc-web proxy (e.g., Envoy) or HTTP/JSON transcoding gateway because browser fetch APIs do not expose raw HTTP/2 trailers."
      : "Direct service-to-service HTTP/2 connection with no translation proxy needed.",
    contractFit: "strict_protobuf_schema_codegen",
  };

  const preferRestForSimpleBrowser =
    browserDirect && !streaming && concurrentCalls <= maxHttp1PoolConnections;
  const recommendedProtocol = preferRestForSimpleBrowser ? "rest" : "grpc";
  const recommendationReason = preferRestForSimpleBrowser
    ? "Direct browser workload with low concurrency and no streaming favors REST/JSON to avoid grpc-web gateway complexity."
    : streaming
      ? "Native bidirectional HTTP/2 streaming and compact Protobuf framing make gRPC a stronger fit."
      : concurrentCalls > maxHttp1PoolConnections
        ? `HTTP/2 stream multiplexing eliminates ${restAppHolStalls} HTTP/1.1 Head-of-Line stalls across ${concurrentCalls} concurrent calls.`
        : "Internal service-to-service RPC benefits from strict .proto contracts and smaller binary payloads.";

  return {
    input: {
      payloadBytes,
      concurrentCalls,
      streaming,
      browserDirect,
    },
    rest,
    grpc,
    wireByteSavingsPercent,
    latencyDeltaMs,
    recommendedProtocol,
    recommendationReason,
    modelingAssumptions: [
      "REST wire estimate uses 1.4x JSON text overhead + 380B HTTP/1.1 headers (420B when simulating streaming workarounds).",
      "gRPC wire estimate uses 0.55x Protobuf binary payload + 46B per-call HTTP/2 HPACK/DATA/gRPC framing + 80B initial HPACK table warmup.",
      "Single HTTP/2 TCP connection avoids application HoL blocking, though packet loss on that TCP socket still introduces transport-level TCP HoL stalling.",
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Saga Orchestrator / Choreography Model
// ---------------------------------------------------------------------------

export type SagaMode = "orchestration" | "choreography";
export type SagaOverallStatus = "COMPLETED" | "COMPENSATED" | "COMPENSATION_FAILED";
export type SagaStepStatus = "pending" | "completed" | "failed" | "skipped";
export type SagaCompensationStatus =
  | "not_needed"
  | "compensated"
  | "failed"
  | "pending_reconciliation";

export interface SagaStepDefinition {
  readonly serviceName: string;
  readonly action: string;
  readonly compensationAction: string;
}

export interface SagaStepTrace {
  readonly stepIndex: number;
  readonly serviceName: string;
  readonly action: string;
  readonly compensationAction: string;
  readonly status: SagaStepStatus;
  readonly compensationStatus: SagaCompensationStatus;
  readonly coordinator: string;
}

export interface SagaTraceEvent {
  readonly sequence: number;
  readonly phase: "forward" | "compensation" | "alert";
  readonly stepIndex: number;
  readonly serviceName: string;
  readonly action: string;
  readonly outcome: "succeeded" | "failed";
  readonly coordinator: string;
  readonly detail: string;
}

export interface SagaRunOptions {
  /** 0-based index of the forward step that fails. */
  readonly failAtStep?: number;
  /** 0-based index of the step whose compensating transaction fails during rollback. */
  readonly failCompensationAtStep?: number;
}

export interface SagaExecutionResult {
  readonly mode: SagaMode;
  readonly sagaStatus: SagaOverallStatus;
  readonly steps: ReadonlyArray<SagaStepTrace>;
  readonly events: ReadonlyArray<SagaTraceEvent>;
  readonly requiresManualReconciliation: boolean;
  readonly dirtyServices: ReadonlyArray<string>;
  readonly educationalNote: string;
}

export interface SagaOrchestratorConfig {
  readonly mode?: SagaMode;
  readonly steps?: ReadonlyArray<SagaStepDefinition>;
  readonly compensationPolicy?: "halt_on_failure" | "best_effort";
}

const DEFAULT_ORDER_SAGA_STEPS: ReadonlyArray<SagaStepDefinition> = [
  {
    serviceName: "inventory-service",
    action: "reserve_inventory",
    compensationAction: "release_inventory",
  },
  {
    serviceName: "payment-service",
    action: "charge_payment",
    compensationAction: "refund_payment",
  },
  {
    serviceName: "shipping-service",
    action: "schedule_shipping",
    compensationAction: "cancel_shipping",
  },
];

/**
 * Deterministic educational model of distributed Saga execution supporting
 * both central Orchestration and event-driven Choreography, plus backward
 * compensating transaction failures (`COMPENSATION_FAILED`).
 */
export class SagaOrchestratorModel {
  private readonly mode: SagaMode;
  private readonly stepDefinitions: ReadonlyArray<SagaStepDefinition>;
  private readonly compensationPolicy: "halt_on_failure" | "best_effort";

  public constructor(config: SagaOrchestratorConfig = {}) {
    this.mode = config.mode ?? "orchestration";
    this.stepDefinitions =
      config.steps && config.steps.length > 0 ? config.steps : DEFAULT_ORDER_SAGA_STEPS;
    this.compensationPolicy = config.compensationPolicy ?? "halt_on_failure";
  }

  public getMode(): SagaMode {
    return this.mode;
  }

  public runScenario(options: SagaRunOptions = {}): SagaExecutionResult {
    const coordinatorLabel =
      this.mode === "orchestration"
        ? "SagaOrchestrator"
        : "DomainEventBus (Choreography)";

    const traces: Array<{
      stepIndex: number;
      serviceName: string;
      action: string;
      compensationAction: string;
      status: SagaStepStatus;
      compensationStatus: SagaCompensationStatus;
      coordinator: string;
    }> = this.stepDefinitions.map((def, idx) => ({
      stepIndex: idx,
      serviceName: def.serviceName,
      action: def.action,
      compensationAction: def.compensationAction,
      status: "pending",
      compensationStatus: "not_needed",
      coordinator: coordinatorLabel,
    }));

    const events: SagaTraceEvent[] = [];
    let failedStepIndex: number | null = null;

    // Phase 1: Forward execution
    for (let i = 0; i < traces.length; i++) {
      const step = traces[i];
      if (!step) continue;

      if (failedStepIndex !== null) {
        step.status = "skipped";
        continue;
      }

      if (options.failAtStep === i) {
        step.status = "failed";
        failedStepIndex = i;
        events.push({
          sequence: events.length + 1,
          phase: "forward",
          stepIndex: i,
          serviceName: step.serviceName,
          action: step.action,
          outcome: "failed",
          coordinator: coordinatorLabel,
          detail: `${coordinatorLabel}: forward step '${step.action}' failed at step ${i}; initiating backward compensations.`,
        });
      } else {
        step.status = "completed";
        events.push({
          sequence: events.length + 1,
          phase: "forward",
          stepIndex: i,
          serviceName: step.serviceName,
          action: step.action,
          outcome: "succeeded",
          coordinator: coordinatorLabel,
          detail:
            this.mode === "orchestration"
              ? `SagaOrchestrator commanded ${step.serviceName}.${step.action} -> committed local tx.`
              : `${step.serviceName} consumed prior event and emitted '${step.action}_completed'.`,
        });
      }
    }

    // Happy path: all forward steps committed
    if (failedStepIndex === null) {
      return {
        mode: this.mode,
        sagaStatus: "COMPLETED",
        steps: traces,
        events,
        requiresManualReconciliation: false,
        dirtyServices: [],
        educationalNote:
          "All local ACID transactions succeeded sequentially; no compensating transactions were required.",
      };
    }

    // Phase 2: Backward semantic compensation in reverse order
    let compensationFailed = false;
    let halted = false;

    for (let i = failedStepIndex - 1; i >= 0; i--) {
      const step = traces[i];
      if (!step || step.status !== "completed") {
        continue;
      }

      if (halted) {
        step.compensationStatus = "pending_reconciliation";
        continue;
      }

      if (options.failCompensationAtStep === i) {
        step.compensationStatus = "failed";
        compensationFailed = true;
        events.push({
          sequence: events.length + 1,
          phase: "compensation",
          stepIndex: i,
          serviceName: step.serviceName,
          action: step.compensationAction,
          outcome: "failed",
          coordinator: coordinatorLabel,
          detail: `CRITICAL: compensating transaction '${step.compensationAction}' failed at step ${i}!`,
        });

        if (this.compensationPolicy === "halt_on_failure") {
          halted = true;
        }
      } else {
        step.compensationStatus = "compensated";
        events.push({
          sequence: events.length + 1,
          phase: "compensation",
          stepIndex: i,
          serviceName: step.serviceName,
          action: step.compensationAction,
          outcome: "succeeded",
          coordinator: coordinatorLabel,
          detail: `Semantic compensation '${step.compensationAction}' reversed step ${i}.`,
        });
      }
    }

    const dirtyServices = traces
      .filter(
        (s) =>
          s.status === "completed" &&
          (s.compensationStatus === "failed" ||
            s.compensationStatus === "pending_reconciliation"),
      )
      .map((s) => s.serviceName);

    if (compensationFailed) {
      events.push({
        sequence: events.length + 1,
        phase: "alert",
        stepIndex: options.failCompensationAtStep ?? failedStepIndex,
        serviceName: "saga-dlq-reconciler",
        action: "route_to_dlq_for_idempotent_retry",
        outcome: "failed",
        coordinator: coordinatorLabel,
        detail:
          "Saga entered COMPENSATION_FAILED with dirty partial state across services; requires idempotent compensation retry, DLQ handling, or manual reconciliation.",
      });

      return {
        mode: this.mode,
        sagaStatus: "COMPENSATION_FAILED",
        steps: traces,
        events,
        requiresManualReconciliation: true,
        dirtyServices,
        educationalNote:
          "Semantic rollback in a Saga is NOT atomic 2-Phase Commit (2PC). When a compensation fails, previously committed local transactions remain visible until idempotent retries or manual reconciliation resolve dirty partial state.",
      };
    }

    return {
      mode: this.mode,
      sagaStatus: "COMPENSATED",
      steps: traces,
      events,
      requiresManualReconciliation: false,
      dirtyServices: [],
      educationalNote:
        "Forward failure triggered reverse-order semantic compensations (pivot rollback). Note that intermediate committed states were briefly observable before compensation completed (no global isolation).",
    };
  }
}

// ---------------------------------------------------------------------------
// 4. Transactional Outbox vs Dual-Write Model
// ---------------------------------------------------------------------------

export type OutboxWriteMode = "dual_write" | "transactional_outbox";

export interface OutboxWriteOptions {
  readonly mode?: OutboxWriteMode;
  readonly crashAfterDbCommit: boolean;
  readonly relayRetriesEnabled: boolean;
  readonly consumerIdempotent: boolean;
  /**
   * Optional override controlling whether a restarted relay crashes right after
   * publishing to the broker before marking the outbox row `sent`.
   * Defaults to `true` when `crashAfterDbCommit && relayRetriesEnabled` to
   * demonstrate at-least-once delivery & idempotent consumer deduplication.
   */
  readonly simulateRelayCrashBeforeMarkSent?: boolean;
}

export interface OutboxRowRecord {
  readonly eventId: string;
  readonly aggregateId: string;
  readonly eventType: string;
  readonly status: "pending" | "sent";
  readonly publishAttempts: number;
}

export interface OutboxExecutionStep {
  readonly step: number;
  readonly actor: "app_service" | "local_db" | "outbox_relay" | "message_broker" | "consumer";
  readonly action: string;
  readonly detail: string;
}

export interface OutboxWriteResult {
  readonly mode: OutboxWriteMode;
  readonly orderId: string;
  readonly eventId: string;
  readonly dbOrderCommitted: boolean;
  readonly outboxRowCommitted: boolean;
  readonly outboxRowStatus: "none" | "pending" | "sent";
  readonly publishedCount: number;
  readonly lostEvents: number;
  readonly duplicateDeliveries: number;
  readonly deduplicatedCount: number;
  readonly consumerEffectsApplied: number;
  readonly stateConsistent: boolean;
  readonly trace: ReadonlyArray<OutboxExecutionStep>;
  readonly explanation: string;
}

/**
 * Deterministic model comparing the Dual-Write anti-pattern against the
 * Transactional Outbox + Idempotent Consumer pattern.
 */
export class OutboxRelayModel {
  private readonly defaultMode: OutboxWriteMode;
  private sequence = 0;
  private readonly outboxTable: OutboxRowRecord[] = [];
  private readonly processedEventIds = new Set<string>();

  public constructor(mode: OutboxWriteMode = "transactional_outbox") {
    this.defaultMode = mode;
  }

  public executeOrderWrite(options: OutboxWriteOptions): OutboxWriteResult {
    const mode = options.mode ?? this.defaultMode;
    this.sequence += 1;
    const orderId = `order-${this.sequence}`;
    const eventId = `evt-order-created-${this.sequence}`;
    const trace: OutboxExecutionStep[] = [];

    if (mode === "dual_write") {
      trace.push({
        step: 1,
        actor: "local_db",
        action: "COMMIT orders row",
        detail: `Committed ${orderId} to orders table in local DB transaction.`,
      });

      if (options.crashAfterDbCommit) {
        trace.push({
          step: 2,
          actor: "app_service",
          action: "PROCESS_CRASH_BEFORE_BROKER_PUBLISH",
          detail:
            "Application crashed after DB commit before publishing OrderCreated to the broker; no durable outbox exists to recover from.",
        });

        return {
          mode,
          orderId,
          eventId,
          dbOrderCommitted: true,
          outboxRowCommitted: false,
          outboxRowStatus: "none",
          publishedCount: 0,
          lostEvents: 1,
          duplicateDeliveries: 0,
          deduplicatedCount: 0,
          consumerEffectsApplied: 0,
          stateConsistent: false,
          trace,
          explanation:
            "Dual-write failure: DB committed the order, but process crashed before broker publish. Downstream services never learn about the order (1 lost event, inconsistent state).",
        };
      }

      trace.push({
        step: 2,
        actor: "message_broker",
        action: "PUBLISH OrderCreated",
        detail: `Published ${eventId} directly to message broker.`,
      });
      this.processedEventIds.add(eventId);
      trace.push({
        step: 3,
        actor: "consumer",
        action: "APPLY side effect",
        detail: `Consumer processed ${eventId} once.`,
      });

      return {
        mode,
        orderId,
        eventId,
        dbOrderCommitted: true,
        outboxRowCommitted: false,
        outboxRowStatus: "none",
        publishedCount: 1,
        lostEvents: 0,
        duplicateDeliveries: 0,
        deduplicatedCount: 0,
        consumerEffectsApplied: 1,
        stateConsistent: true,
        trace,
        explanation:
          "Dual-write succeeded only because no crash or network partition occurred between DB commit and broker publish.",
      };
    }

    // Transactional Outbox Mode: atomic DB + outbox_events commit
    trace.push({
      step: 1,
      actor: "local_db",
      action: "ATOMIC COMMIT (orders + outbox_events)",
      detail: `Committed ${orderId} and outbox row ${eventId} (status='pending') inside one local ACID transaction.`,
    });

    if (options.crashAfterDbCommit && !options.relayRetriesEnabled) {
      const pendingRecord: OutboxRowRecord = {
        eventId,
        aggregateId: orderId,
        eventType: "OrderCreated",
        status: "pending",
        publishAttempts: 0,
      };
      this.outboxTable.push(pendingRecord);

      trace.push({
        step: 2,
        actor: "app_service",
        action: "PROCESS_CRASH_RELAY_DISABLED",
        detail:
          "App crashed after atomic DB commit; event remains safely durable in outbox_events ('pending'), awaiting relay recovery.",
      });

      return {
        mode,
        orderId,
        eventId,
        dbOrderCommitted: true,
        outboxRowCommitted: true,
        outboxRowStatus: "pending",
        publishedCount: 0,
        lostEvents: 0,
        duplicateDeliveries: 0,
        deduplicatedCount: 0,
        consumerEffectsApplied: 0,
        stateConsistent: false,
        trace,
        explanation:
          "Outbox preserved durability across the crash (0 lost events), but relay retries are disabled so downstream consumer has not yet converged.",
      };
    }

    const demonstrateRelayCrashBeforeAck =
      options.crashAfterDbCommit &&
      options.relayRetriesEnabled &&
      (options.simulateRelayCrashBeforeMarkSent ?? true);

    if (options.crashAfterDbCommit) {
      trace.push({
        step: 2,
        actor: "app_service",
        action: "PROCESS_CRASH_AFTER_ATOMIC_COMMIT",
        detail:
          "App crashed after ACID commit; outbox_events row survived durably and is picked up on relay restart/CDC.",
      });
    }

    let publishedCount = 0;
    let duplicateDeliveries = 0;
    let deduplicatedCount = 0;
    let consumerEffectsApplied = 0;

    if (demonstrateRelayCrashBeforeAck) {
      // Attempt 1: relay publishes to broker, then crashes before marking outbox row 'sent'
      publishedCount += 1;
      trace.push({
        step: trace.length + 1,
        actor: "outbox_relay",
        action: "RELAY_PUBLISH_THEN_CRASH_BEFORE_MARK_SENT",
        detail: `Relay polled ${eventId}, published to broker (delivery #1), and crashed before updating status='sent'.`,
      });
      this.deliverToConsumer(
        eventId,
        options.consumerIdempotent,
        trace,
        () => {
          consumerEffectsApplied += 1;
        },
        () => {
          deduplicatedCount += 1;
        },
      );

      // Attempt 2: relay restarts, sees row still 'pending', publishes again (at-least-once!)
      publishedCount += 1;
      duplicateDeliveries += 1;
      trace.push({
        step: trace.length + 1,
        actor: "outbox_relay",
        action: "RELAY_RETRY_REPUBLISH_AND_MARK_SENT",
        detail: `Relay restarted, saw ${eventId} still 'pending', re-published (delivery #2, at-least-once), and marked status='sent'.`,
      });
      this.deliverToConsumer(
        eventId,
        options.consumerIdempotent,
        trace,
        () => {
          consumerEffectsApplied += 1;
        },
        () => {
          deduplicatedCount += 1;
        },
      );
    } else {
      publishedCount = 1;
      trace.push({
        step: trace.length + 1,
        actor: "outbox_relay",
        action: "RELAY_PUBLISH_AND_MARK_SENT",
        detail: `Relay polled/CDCed ${eventId}, published to broker, and marked outbox row status='sent'.`,
      });
      this.deliverToConsumer(
        eventId,
        options.consumerIdempotent,
        trace,
        () => {
          consumerEffectsApplied += 1;
        },
        () => {
          deduplicatedCount += 1;
        },
      );
    }

    this.outboxTable.push({
      eventId,
      aggregateId: orderId,
      eventType: "OrderCreated",
      status: "sent",
      publishAttempts: publishedCount,
    });

    const stateConsistent = consumerEffectsApplied === 1;

    return {
      mode,
      orderId,
      eventId,
      dbOrderCommitted: true,
      outboxRowCommitted: true,
      outboxRowStatus: "sent",
      publishedCount,
      lostEvents: 0,
      duplicateDeliveries,
      deduplicatedCount,
      consumerEffectsApplied,
      stateConsistent,
      trace,
      explanation:
        duplicateDeliveries > 0
          ? options.consumerIdempotent
            ? "Transactional Outbox guaranteed at-least-once delivery across crashes; idempotent consumer deduplicated the duplicate delivery cleanly (exactly-once effective outcome)."
            : "Transactional Outbox avoided lost events via at-least-once delivery, but non-idempotent consumer applied duplicate side effects on relay retry!"
          : "Transactional Outbox atomically persisted order + outbox event and delivered cleanly.",
    };
  }

  public getOutboxTable(): ReadonlyArray<OutboxRowRecord> {
    return [...this.outboxTable];
  }

  public getProcessedEventIds(): ReadonlyArray<string> {
    return Array.from(this.processedEventIds);
  }

  public reset(): void {
    this.sequence = 0;
    this.outboxTable.length = 0;
    this.processedEventIds.clear();
  }

  private deliverToConsumer(
    eventId: string,
    consumerIdempotent: boolean,
    trace: OutboxExecutionStep[],
    onApplied: () => void,
    onDeduplicated: () => void,
  ): void {
    if (consumerIdempotent && this.processedEventIds.has(eventId)) {
      onDeduplicated();
      trace.push({
        step: trace.length + 1,
        actor: "consumer",
        action: "IDEMPOTENT_DEDUP_SKIP",
        detail: `Consumer found ${eventId} in processed_events table and skipped duplicate side effect.`,
      });
      return;
    }

    this.processedEventIds.add(eventId);
    onApplied();
    trace.push({
      step: trace.length + 1,
      actor: "consumer",
      action: "APPLY_SIDE_EFFECT",
      detail: `Consumer processed ${eventId} and applied downstream side effect.`,
    });
  }
}

// ---------------------------------------------------------------------------
// 5. Event Sourcing & Materialized Projection with Lag + Replay from Offset 0
// ---------------------------------------------------------------------------

export type OrderDomainEventInput =
  | {
      readonly type: "OrderCreated";
      readonly orderId: string;
      readonly customerId: string;
      readonly timestampMs?: SimTimeMs;
    }
  | {
      readonly type: "ItemAdded";
      readonly orderId: string;
      readonly sku: string;
      readonly quantity: number;
      readonly unitPriceCents: number;
      readonly timestampMs?: SimTimeMs;
    }
  | {
      readonly type: "PaymentAuthorized";
      readonly orderId: string;
      readonly paymentId: string;
      readonly amountCents: number;
      readonly timestampMs?: SimTimeMs;
    }
  | {
      readonly type: "OrderShipped";
      readonly orderId: string;
      readonly trackingNumber: string;
      readonly timestampMs?: SimTimeMs;
    };

export type StoredOrderEvent = OrderDomainEventInput & {
  readonly offset: number;
  readonly version: number;
  readonly timestampMs: SimTimeMs;
};

export interface OrderItemProjection {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export type OrderProjectionStatus =
  | "EMPTY"
  | "CREATED"
  | "PAYMENT_AUTHORIZED"
  | "SHIPPED";

export interface OrderReadModelState {
  readonly orderId: string;
  readonly customerId: string | null;
  readonly status: OrderProjectionStatus;
  readonly items: ReadonlyArray<OrderItemProjection>;
  readonly totalCents: number;
  readonly authorizedCents: number;
  readonly paymentId: string | null;
  readonly trackingNumber: string | null;
  readonly appliedOffset: number;
  readonly appliedEventCount: number;
  readonly eventLogLength: number;
  readonly lagEvents: number;
}

export interface ProjectionAdvanceResult {
  readonly appliedUpToOffset: number;
  readonly appliedEventCount: number;
  readonly eventLogLength: number;
  readonly lagEvents: number;
  readonly newlyAppliedEvents: number;
  readonly readModels: ReadonlyArray<OrderReadModelState>;
}

export interface ProjectionRebuildResult {
  readonly replayedEventsCount: number;
  readonly readModels: ReadonlyArray<OrderReadModelState>;
  readonly deterministicChecksum: string;
}

interface MutableOrderView {
  readonly orderId: string;
  customerId: string | null;
  status: OrderProjectionStatus;
  items: Array<{ sku: string; quantity: number; unitPriceCents: number }>;
  totalCents: number;
  authorizedCents: number;
  paymentId: string | null;
  trackingNumber: string | null;
}

/**
 * Deterministic Event Sourcing + CQRS Read-Model Projection model.
 * Separates the immutable append-only write-side event log from the lagging
 * read-side materialized view and supports full state replay from offset 0.
 */
export class EventSourcedOrderProjection {
  private readonly eventLog: StoredOrderEvent[] = [];
  private readonly readViews = new Map<string, MutableOrderView>();
  private appliedEventCount = 0;

  public appendEvent(event: OrderDomainEventInput): StoredOrderEvent {
    const offset = this.eventLog.length;
    const stored: StoredOrderEvent = {
      ...event,
      offset,
      version: offset + 1,
      timestampMs: event.timestampMs ?? offset * 100,
    };
    this.eventLog.push(stored);
    return stored;
  }

  /**
   * Advances the read-side materialized projection until `lagEvents` unprojected
   * events remain behind the tail of the write-side event log.
   * Passing `lagEvents = 0` catches the read model up completely.
   */
  public advanceProjection(lagEvents = 0): ProjectionAdvanceResult {
    const clampedLag = Math.max(0, Math.floor(lagEvents));
    const targetAppliedCount = Math.max(
      this.appliedEventCount,
      Math.max(0, this.eventLog.length - clampedLag),
    );
    const boundedTarget = Math.min(this.eventLog.length, targetAppliedCount);

    let newlyApplied = 0;
    while (this.appliedEventCount < boundedTarget) {
      const evt = this.eventLog[this.appliedEventCount];
      if (!evt) break;
      this.applyEventToView(evt);
      this.appliedEventCount += 1;
      newlyApplied += 1;
    }

    const currentLag = this.eventLog.length - this.appliedEventCount;

    return {
      appliedUpToOffset: this.appliedEventCount - 1,
      appliedEventCount: this.appliedEventCount,
      eventLogLength: this.eventLog.length,
      lagEvents: currentLag,
      newlyAppliedEvents: newlyApplied,
      readModels: this.getAllReadModels(),
    };
  }

  /**
   * Drops the entire materialized read-side projection and deterministically
   * replays every event in the append-only log starting from offset 0.
   */
  public rebuildFromZero(): ProjectionRebuildResult {
    this.readViews.clear();
    this.appliedEventCount = 0;

    for (let i = 0; i < this.eventLog.length; i++) {
      const evt = this.eventLog[i];
      if (!evt) continue;
      this.applyEventToView(evt);
      this.appliedEventCount += 1;
    }

    const readModels = this.getAllReadModels();
    return {
      replayedEventsCount: this.appliedEventCount,
      readModels,
      deterministicChecksum: this.computeChecksum(readModels),
    };
  }

  public getEventLog(): ReadonlyArray<StoredOrderEvent> {
    return [...this.eventLog];
  }

  public getReadModel(orderId?: string): OrderReadModelState {
    const targetId =
      orderId ??
      this.readViews.keys().next().value ??
      this.eventLog[0]?.orderId ??
      "order-none";

    const view = this.readViews.get(targetId);
    const lagEvents = this.eventLog.length - this.appliedEventCount;

    if (!view) {
      return {
        orderId: targetId,
        customerId: null,
        status: "EMPTY",
        items: [],
        totalCents: 0,
        authorizedCents: 0,
        paymentId: null,
        trackingNumber: null,
        appliedOffset: this.appliedEventCount - 1,
        appliedEventCount: this.appliedEventCount,
        eventLogLength: this.eventLog.length,
        lagEvents,
      };
    }

    return this.toReadModelState(view, lagEvents);
  }

  public getAllReadModels(): ReadonlyArray<OrderReadModelState> {
    const lagEvents = this.eventLog.length - this.appliedEventCount;
    const result: OrderReadModelState[] = [];
    for (const view of this.readViews.values()) {
      result.push(this.toReadModelState(view, lagEvents));
    }
    return result;
  }

  public getLagEvents(): number {
    return this.eventLog.length - this.appliedEventCount;
  }

  public reset(): void {
    this.eventLog.length = 0;
    this.readViews.clear();
    this.appliedEventCount = 0;
  }

  private applyEventToView(evt: StoredOrderEvent): void {
    const view = this.getOrCreateView(evt.orderId);

    switch (evt.type) {
      case "OrderCreated": {
        view.customerId = evt.customerId;
        if (view.status === "EMPTY") {
          view.status = "CREATED";
        }
        break;
      }
      case "ItemAdded": {
        const quantity = Math.max(0, Math.floor(evt.quantity));
        const unitPriceCents = Math.max(0, Math.round(evt.unitPriceCents));
        if (quantity > 0) {
          const existing = view.items.find(
            (item) => item.sku === evt.sku && item.unitPriceCents === unitPriceCents,
          );
          if (existing) {
            existing.quantity += quantity;
          } else {
            view.items.push({ sku: evt.sku, quantity, unitPriceCents });
          }
          view.totalCents += quantity * unitPriceCents;
        }
        if (view.status === "EMPTY") {
          view.status = "CREATED";
        }
        break;
      }
      case "PaymentAuthorized": {
        view.paymentId = evt.paymentId;
        view.authorizedCents += Math.max(0, Math.round(evt.amountCents));
        if (view.status !== "SHIPPED") {
          view.status = "PAYMENT_AUTHORIZED";
        }
        break;
      }
      case "OrderShipped": {
        view.trackingNumber = evt.trackingNumber;
        view.status = "SHIPPED";
        break;
      }
    }
  }

  private getOrCreateView(orderId: string): MutableOrderView {
    const existing = this.readViews.get(orderId);
    if (existing) {
      return existing;
    }
    const created: MutableOrderView = {
      orderId,
      customerId: null,
      status: "EMPTY",
      items: [],
      totalCents: 0,
      authorizedCents: 0,
      paymentId: null,
      trackingNumber: null,
    };
    this.readViews.set(orderId, created);
    return created;
  }

  private toReadModelState(
    view: MutableOrderView,
    lagEvents: number,
  ): OrderReadModelState {
    return {
      orderId: view.orderId,
      customerId: view.customerId,
      status: view.status,
      items: view.items.map((item) => ({ ...item })),
      totalCents: view.totalCents,
      authorizedCents: view.authorizedCents,
      paymentId: view.paymentId,
      trackingNumber: view.trackingNumber,
      appliedOffset: this.appliedEventCount - 1,
      appliedEventCount: this.appliedEventCount,
      eventLogLength: this.eventLog.length,
      lagEvents,
    };
  }

  private computeChecksum(models: ReadonlyArray<OrderReadModelState>): string {
    const canonical = JSON.stringify(models);
    let hash = 2166136261;
    for (let i = 0; i < canonical.length; i++) {
      hash ^= canonical.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }
}
