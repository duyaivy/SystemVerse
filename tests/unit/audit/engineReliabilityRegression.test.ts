import { describe, expect, it, vi } from "vitest";
import { SimulationEngine } from "@/engine/engine";
import { EventQueue } from "@/engine/eventQueue";
import { DeterministicCacheStore } from "@/engine/models/cacheStore";
import { IdempotencyKeyStore } from "@/engine/models/resilienceModel";
import { ConsistentHashBalancer } from "@/engine/algorithms/consistentHashing";
import { SeededPRNG } from "@/engine/prng";
import { SimulationWorkerController } from "@/workers/simulationWorkerCore";
import { runChaosExperiment, type ChaosFaultCategory } from "@/engine/chaos/chaosRunner";
import { CASE_STUDIES } from "@/content/caseStudies/registry";
import { runCaseStudySimulation } from "@/lib/caseStudies/simulator";
import { buildDesPresetScenario } from "@/content/learning/desPresets";
import type { FaultAction, SimulationConfig } from "@/engine/types";
import type { WorkerEvent } from "@/workers/protocol";

describe("Phase 11 Simulation Engine & Worker Reliability Regressions (SIM-01..SIM-09)", () => {
  it("SIM-01: EventQueue tracks active seqIds cleanly and ignores cancels on already-popped events", () => {
    const q = new EventQueue(100);
    const seq1 = q.schedule(10, "REQUEST_ARRIVAL_TICK", {
      clientNodeId: "c1",
      sequenceIndex: 1,
    });
    const seq2 = q.schedule(20, "REQUEST_TIMEOUT", {
      requestId: "req-2",
    });
    expect(q.size).toBe(2);

    const popped = q.pop();
    expect(popped?.seqId).toBe(seq1);
    expect(q.size).toBe(1);

    // Cancelling already-popped seqId must return false and not affect remaining size
    expect(q.cancel(seq1)).toBe(false);
    expect(q.size).toBe(1);

    // Cancelling active seqId succeeds once and drops size to 0
    expect(q.cancel(seq2)).toBe(true);
    expect(q.cancel(seq2)).toBe(false);
    expect(q.size).toBe(0);
    expect(q.pop()).toBeUndefined();
  });

  it("SIM-01 / SIM-02: sustains 2,000+ high-timeout requests with deterministic replay and bounded state", () => {
    const config: SimulationConfig = {
      seed: 12345,
      topology: {
        nodes: [
          {
            id: "c1",
            kind: "client",
            label: "Client",
            arrivalPattern: { kind: "constant", rps: 250 },
            requestTimeoutMs: 40,
          },
          {
            id: "db1",
            kind: "database",
            label: "Slow DB",
            maxConcurrency: 2,
            maxQueueDepth: 8,
            processingLatency: { kind: "constant", valueMs: 120 },
            isTerminal: true,
          },
        ],
        connections: [
          { id: "e1", sourceId: "c1", targetId: "db1", baseLatencyMs: 5 },
        ],
      },
    };

    const engine = new SimulationEngine(config);
    const snap = engine.runUntil(8_500);
    expect(snap.metrics.totalRequests).toBeGreaterThan(2_000);
    expect(snap.metrics.timeoutCount).toBeGreaterThan(100);
    // Replay at same config & seed produces strictly identical metrics
    const replaySnap = new SimulationEngine(config).runUntil(8_500);
    expect(replaySnap.metrics).toEqual(snap.metrics);
  });

  it("SIM-03: DeterministicCacheStore.abortOriginFetch releases in-flight singleflight miss locks cleanly", () => {
    const cache = new DeterministicCacheStore({
      capacity: 16,
      ttlMs: 5000,
      singleflightEnabled: true,
    });

    const first = cache.get("hot-key", 10);
    expect(first.hit).toBe(false);
    expect(first.coalescedWaiter).toBe(false);

    // Second request coalesces while leader is in-flight
    const waiter = cache.get("hot-key", 12);
    expect(waiter.coalescedWaiter).toBe(true);

    // Leader fails/times out and aborts origin fetch -> new request becomes fresh origin leader
    cache.abortOriginFetch("hot-key");
    const afterAbort = cache.get("hot-key", 50);
    expect(afterAbort.hit).toBe(false);
    expect(afterAbort.coalescedWaiter).toBe(false);
  });

  it("SIM-07: IdempotencyKeyStore caps retained keys cleanly at 4,096 using FIFO eviction", () => {
    const store = new IdempotencyKeyStore(true, 4_096);
    for (let i = 0; i < 4_200; i += 1) {
      store.checkOrRecord(`req-${i}`, i, "succeeded");
    }
    expect(store.getStats().trackedKeys).toBe(4_096);
    // Earliest key (req-0) should have been FIFO evicted once capacity exceeded
    const evictedRetry = store.checkOrRecord("req-0", 4_300, "succeeded");
    expect(evictedRetry.duplicateRequest).toBe(false);
    expect(evictedRetry.action).toBe("executed_new");
  });

  it("SIM-08: chaos window steady-state evaluation recovers to exact duration and replica reads persist after lag clear", () => {
    const dbLagPreset = buildDesPresetScenario("db-read-replicas-lag", {
      replicaLagMs: 150,
    });
    const report = runChaosExperiment({
      seed: 42,
      durationMs: 4000,
      tickStepMs: 250,
      topology: dbLagPreset.config.topology,
      schedule: [
        {
          id: "f-lag",
          category: "replication_lag" as ChaosFaultCategory,
          triggerAtMs: 1000,
          recoveryAtMs: 2000,
          action: {
            type: "REPLICA_LAG_INJECT",
            nodeId: "pg-replica",
            extraLagMs: 250,
          },
          recoveryAction: {
            type: "REPLICA_LAG_CLEAR",
            nodeId: "pg-replica",
          } as FaultAction,
          label: "Replica Lag Spike",
        },
      ],
      hypothesis: {
        maxErrorRate: 0.1,
        maxP95LatencyMs: 250,
      },
    });
    expect(report.finalSnapshot.simTimeMs).toBe(4000);
    expect(report.recoveryMetrics.firstFaultAtMs).toBe(1000);

    // Verify db-read-replicas-lag keeps incrementing totalReads even after replicaLagMs transitions to 0
    const engine = new SimulationEngine(
      buildDesPresetScenario("db-read-replicas-lag", { replicaLagMs: 150 }).config,
    );
    const snapBeforeClear = engine.step(1500);
    const readsBefore =
      snapBeforeClear.nodes["pg-replica"]?.replicaStats?.totalReads ?? 0;
    expect(readsBefore).toBeGreaterThan(0);

    engine.injectFault({ type: "REPLICA_LAG_CLEAR", nodeId: "pg-replica" });
    const snapAfterClear = engine.step(1500);
    const readsAfter =
      snapAfterClear.nodes["pg-replica"]?.replicaStats?.totalReads ?? 0;
    expect(readsAfter).toBeGreaterThan(readsBefore);
  });

  it("SIM-05: ConsistentHashBalancer produces deterministic UTF-16 ordering across shuffled targets", () => {
    const prngA = new SeededPRNG("hash-seed");
    const prngB = new SeededPRNG("hash-seed");
    const balancerA = new ConsistentHashBalancer();
    const balancerB = new ConsistentHashBalancer();

    const targetsA = [
      { nodeId: "node-10", edgeId: "e-10", weight: 1, healthy: true, activeConnections: 0, queueDepth: 0 },
      { nodeId: "node-2", edgeId: "e-2", weight: 1, healthy: true, activeConnections: 0, queueDepth: 0 },
      { nodeId: "node-1", edgeId: "e-1", weight: 1, healthy: true, activeConnections: 0, queueDepth: 0 },
    ];
    const targetsB = [
      { nodeId: "node-1", edgeId: "e-1", weight: 1, healthy: true, activeConnections: 0, queueDepth: 0 },
      { nodeId: "node-2", edgeId: "e-2", weight: 1, healthy: true, activeConnections: 0, queueDepth: 0 },
      { nodeId: "node-10", edgeId: "e-10", weight: 1, healthy: true, activeConnections: 0, queueDepth: 0 },
    ];

    const firstChoice = balancerA.selectTarget(targetsA, prngA);
    const reversedChoice = balancerB.selectTarget(targetsB, prngB);
    expect(firstChoice?.nodeId).toBeDefined();
    expect(firstChoice?.nodeId).toBe(reversedChoice?.nodeId);
  });

  it("SIM-06: worker controller catches unexpected scheduled batch errors, pauses loop, and emits ERROR", () => {
    vi.useFakeTimers();
    try {
      const events: WorkerEvent[] = [];
      const controller = new SimulationWorkerController((ev) => events.push(ev));
      const validConfig = buildDesPresetScenario("client-server-baseline").config;
      controller.handleCommand({ type: "INIT", requestId: "req-1", config: validConfig });
      controller.handleCommand({ type: "PLAY", requestId: "req-2" });

      const engineInstance = (
        controller as unknown as { engine: SimulationEngine }
      ).engine;
      const stepSpy = vi
        .spyOn(engineInstance, "step")
        .mockImplementationOnce(() => {
          throw new Error("Simulated batch failure");
        });

      vi.advanceTimersByTime(150);
      expect(stepSpy).toHaveBeenCalledTimes(1);
      expect(
        events.some(
          (e) =>
            e.type === "ERROR" &&
            e.message.includes("Simulated batch failure"),
        ),
      ).toBe(true);
      expect(engineInstance.simulationStatus).toBe("paused");
    } finally {
      vi.useRealTimers();
    }
  });

  it("SIM-09: Case study availability uses settled outcomes clamped within [0, 100]", () => {
    const study = CASE_STUDIES[0]!;
    const report = runCaseStudySimulation(study.baselineArchitecture.document, {
      seed: study.defaultSeed,
      durationMs: 3000,
      trafficOverride: study.comparisonTrafficProfile,
    });
    expect(report.availability.overallAvailabilityPct).toBeGreaterThanOrEqual(0);
    expect(report.availability.overallAvailabilityPct).toBeLessThanOrEqual(100);
  });
});
