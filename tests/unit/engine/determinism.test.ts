import { describe, it, expect } from "vitest";
import {
  EventQueue,
  SeededPRNG,
  SimulationEngine,
  type SimulationConfig,
  type SimulationSnapshot,
} from "@/engine";

function createStochasticConfig(seed: number | string): SimulationConfig {
  return {
    seed,
    metricsWindowMs: 5000,
    defaultRequestTimeoutMs: 1500,
    faults: [
      {
        id: "spike-app-2",
        triggerAtMs: 1200,
        action: {
          type: "LATENCY_SPIKE",
          targetType: "node",
          targetId: "app-2",
          multiplier: 2.5,
          additiveMs: 15,
        },
      },
      {
        id: "crash-app-3",
        triggerAtMs: 2200,
        action: { type: "NODE_CRASH", nodeId: "app-3" },
      },
      {
        id: "recover-app-3",
        triggerAtMs: 3600,
        action: { type: "NODE_RECOVER", nodeId: "app-3" },
      },
    ],
    topology: {
      nodes: [
        {
          id: "client",
          kind: "client",
          label: "Poisson Client",
          arrivalPattern: { kind: "poisson", rps: 90 },
          requestTimeoutMs: 1500,
        },
        {
          id: "lb",
          kind: "load_balancer",
          label: "LB",
          strategy: "random",
          healthCheck: {
            enabled: true,
            intervalMs: 250,
            unhealthyThreshold: 2,
            healthyThreshold: 2,
          },
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "App 1",
          maxConcurrency: 3,
          maxQueueDepth: 12,
          processingLatency: { kind: "lognormal", medianMs: 16, sigma: 0.4, maxMs: 250 },
        },
        {
          id: "app-2",
          kind: "app_server",
          label: "App 2",
          maxConcurrency: 3,
          maxQueueDepth: 12,
          processingLatency: { kind: "normal", meanMs: 20, stdDevMs: 5, minMs: 5, maxMs: 150 },
        },
        {
          id: "app-3",
          kind: "app_server",
          label: "App 3",
          maxConcurrency: 3,
          maxQueueDepth: 12,
          processingLatency: { kind: "lognormal", medianMs: 18, sigma: 0.35, maxMs: 200 },
        },
      ],
      connections: [
        {
          id: "e-c-lb",
          sourceId: "client",
          targetId: "lb",
          baseLatencyMs: 3,
          jitterMs: 4,
        },
        {
          id: "e-lb-1",
          sourceId: "lb",
          targetId: "app-1",
          baseLatencyMs: 2,
          jitterMs: 3,
        },
        {
          id: "e-lb-2",
          sourceId: "lb",
          targetId: "app-2",
          baseLatencyMs: 2,
          jitterMs: 3,
        },
        {
          id: "e-lb-3",
          sourceId: "lb",
          targetId: "app-3",
          baseLatencyMs: 2,
          jitterMs: 3,
        },
      ],
    },
  };
}

function runInSteps(engine: SimulationEngine, totalMs: number, stepMs: number): SimulationSnapshot {
  let snapshot = engine.getSnapshot();
  for (let elapsed = 0; elapsed < totalMs; elapsed += stepMs) {
    snapshot = engine.step(stepMs);
  }
  return snapshot;
}

describe("Simulation Engine Determinism, EventQueue & Lifecycle Controls", () => {
  describe("SeededPRNG determinism", () => {
    it("produces identical sequences for identical numeric and string seeds and resets cleanly", () => {
      const a = new SeededPRNG("systemverse-seed-123");
      const b = new SeededPRNG("systemverse-seed-123");

      const sampleSeries = (prng: SeededPRNG) => [
        prng.nextFloat(),
        prng.nextInt(1, 100),
        prng.nextRange(5, 25),
        prng.chance(0.37),
        prng.exponential(12),
        prng.normal(20, 4),
        prng.logNormal(15, 0.5),
        prng.sampleLatency({ kind: "lognormal", medianMs: 18, sigma: 0.4 }),
      ];

      const firstA = sampleSeries(a);
      const firstB = sampleSeries(b);
      expect(firstA).toEqual(firstB);

      a.reset();
      expect(sampleSeries(a)).toEqual(firstA);

      const numA = new SeededPRNG(0);
      const numB = new SeededPRNG(0);
      expect(sampleSeries(numA)).toEqual(sampleSeries(numB));
    });

    it("produces distinct sequences when seed changes", () => {
      const a = new SeededPRNG("seed-alpha");
      const b = new SeededPRNG("seed-beta");

      const seqA = Array.from({ length: 16 }, () => a.nextFloat());
      const seqB = Array.from({ length: 16 }, () => b.nextFloat());
      expect(seqA).not.toEqual(seqB);

      const numA = new SeededPRNG(101);
      const numB = new SeededPRNG(102);
      const nSeqA = Array.from({ length: 16 }, () => numA.nextFloat());
      const nSeqB = Array.from({ length: 16 }, () => numB.nextFloat());
      expect(nSeqA).not.toEqual(nSeqB);
    });
  });

  describe("Full SimulationEngine determinism", () => {
    it("produces byte-for-byte deep-equal metrics, node stats, and recentEvents across independent runs with the same seed", () => {
      const engineA = new SimulationEngine(createStochasticConfig("deterministic-run-42"));
      const engineB = new SimulationEngine(createStochasticConfig("deterministic-run-42"));

      const snapA = runInSteps(engineA, 5000, 100);
      const snapB = runInSteps(engineB, 5000, 100);

      expect(snapA.metrics.totalRequests).toBeGreaterThan(200);
      expect(snapA.metrics).toEqual(snapB.metrics);
      expect(snapA.nodes).toEqual(snapB.nodes);
      expect(snapA.edges).toEqual(snapB.edges);
      expect(snapA.activePackets).toEqual(snapB.activePackets);
      expect(snapA.recentEvents).toEqual(snapB.recentEvents);
      expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    });

    it("produces distinct stochastic metrics and event traces when seed changes", () => {
      const engineA = new SimulationEngine(createStochasticConfig("seed-one"));
      const engineB = new SimulationEngine(createStochasticConfig("seed-two"));

      const snapA = engineA.runUntil(4000);
      const snapB = engineB.runUntil(4000);

      expect(snapA.metrics).not.toEqual(snapB.metrics);
      expect(snapA.recentEvents).not.toEqual(snapB.recentEvents);
    });
  });

  describe("EventQueue stable ordering & cancellation", () => {
    it("breaks ties on executeAtMs strictly by (priority ASC, seqId ASC)", () => {
      const queue = new EventQueue();

      const s1 = queue.schedule(100, "REQUEST_ARRIVAL_TICK", { clientNodeId: "c1", sequenceIndex: 1 }, 10);
      const s2 = queue.schedule(100, "FAULT_TRIGGER", { faultId: "f1", action: { type: "NODE_CRASH", nodeId: "n1" } }, 1);
      const s3 = queue.schedule(100, "HEALTH_CHECK_TICK", { lbNodeId: "lb" }, 5);
      const s4 = queue.schedule(100, "REQUEST_ARRIVAL_TICK", { clientNodeId: "c1", sequenceIndex: 2 }, 10);
      const s5 = queue.schedule(50, "REQUEST_TIMEOUT", { requestId: "r1" }, 99);
      const s6 = queue.schedule(100, "FAULT_TRIGGER", { faultId: "f2", action: { type: "NODE_RECOVER", nodeId: "n1" } }, 1);

      const order: Array<{ seqId: number; executeAtMs: number; priority: number }> = [];
      while (queue.size > 0) {
        const ev = queue.pop();
        if (!ev) break;
        order.push({ seqId: ev.seqId, executeAtMs: ev.executeAtMs, priority: ev.priority });
      }

      expect(order).toEqual([
        { seqId: s5, executeAtMs: 50, priority: 99 },
        { seqId: s2, executeAtMs: 100, priority: 1 },
        { seqId: s6, executeAtMs: 100, priority: 1 },
        { seqId: s3, executeAtMs: 100, priority: 5 },
        { seqId: s1, executeAtMs: 100, priority: 10 },
        { seqId: s4, executeAtMs: 100, priority: 10 },
      ]);
    });

    it("omits cancelled events on peek() and pop() and compacts when capacity is reached", () => {
      const queue = new EventQueue(4);

      const id1 = queue.schedule(10, "REQUEST_TIMEOUT", { requestId: "r1" }, 1);
      const id2 = queue.schedule(20, "REQUEST_TIMEOUT", { requestId: "r2" }, 1);
      const id3 = queue.schedule(30, "REQUEST_TIMEOUT", { requestId: "r3" }, 1);
      const id4 = queue.schedule(40, "REQUEST_TIMEOUT", { requestId: "r4" }, 1);

      expect(queue.cancel(id1)).toBe(true);
      expect(queue.cancel(id3)).toBe(true);
      expect(queue.cancel(undefined)).toBe(false);
      expect(queue.size).toBe(2);

      // Scheduling a 5th event triggers compaction of the 2 cancelled items
      const id5 = queue.schedule(25, "REQUEST_TIMEOUT", { requestId: "r5" }, 1);
      expect(queue.size).toBe(3);

      expect(queue.peek()?.seqId).toBe(id2);
      const poppedIds: number[] = [];
      while (true) {
        const next = queue.pop();
        if (!next) break;
        poppedIds.push(next.seqId);
      }

      expect(poppedIds).toEqual([id2, id5, id4]);
      expect(queue.size).toBe(0);
    });
  });

  describe("Pause, step, speed, reset, and replay controls", () => {
    it("supports play/pause status transitions while preserving exact snapshot state", () => {
      const engine = new SimulationEngine(createStochasticConfig("pause-test"));
      expect(engine.simulationStatus).toBe("idle");

      engine.play();
      expect(engine.simulationStatus).toBe("running");

      engine.step(500);
      engine.pause();
      expect(engine.simulationStatus).toBe("paused");

      const pausedSnapA = engine.getSnapshot();
      const pausedSnapB = engine.getSnapshot();
      expect(pausedSnapA).toEqual(pausedSnapB);
      expect(pausedSnapA.simTimeMs).toBe(500);
    });

    it("supports stepNextEvent() and setSpeed() validation", () => {
      const engine = new SimulationEngine(createStochasticConfig("step-speed-test"));

      engine.setSpeed(4);
      expect(engine.playbackSpeed).toBe(4);
      expect(() => engine.setSpeed(0)).toThrow();
      expect(() => engine.setSpeed(-2)).toThrow();
      expect(() => engine.setSpeed(Number.NaN)).toThrow();

      const advanced = engine.stepNextEvent();
      expect(advanced).toBe(true);
      expect(engine.simTimeMs).toBeGreaterThan(0);
      expect(engine.getSnapshot().tickSeq).toBe(1);
    });

    it("reset() restores simTimeMs === 0, clears counters/events, and replays identically with same seed", () => {
      const engine = new SimulationEngine(createStochasticConfig("replay-seed-77"));
      const firstRunSnap = engine.runUntil(3000);
      expect(firstRunSnap.simTimeMs).toBe(3000);
      expect(firstRunSnap.metrics.totalRequests).toBeGreaterThan(100);

      engine.reset();
      const afterReset = engine.getSnapshot();
      expect(afterReset.simTimeMs).toBe(0);
      expect(afterReset.status).toBe("idle");
      expect(afterReset.tickSeq).toBe(0);
      expect(afterReset.metrics.totalRequests).toBe(0);
      expect(afterReset.metrics.successfulRequests).toBe(0);
      expect(afterReset.metrics.failedRequests).toBe(0);
      expect(afterReset.metrics.rejectedRequests).toBe(0);
      expect(afterReset.metrics.timeoutCount).toBe(0);
      expect(afterReset.metrics.activeRequests).toBe(0);
      expect(afterReset.activePackets).toHaveLength(0);
      expect(afterReset.recentEvents.map((e) => e.kind)).toEqual(["SIM_RESET"]);

      const replayedSnap = engine.runUntil(3000);
      expect(replayedSnap.metrics).toEqual(firstRunSnap.metrics);
      expect(replayedSnap.nodes).toEqual(firstRunSnap.nodes);
      expect(replayedSnap.edges).toEqual(firstRunSnap.edges);
      // Note: firstRunSnap did not have initial SIM_RESET at id 1, while replayedSnap has SIM_RESET as id 1;
      // verify all post-reset domain events match in kind, timestampMs, nodeId, edgeId, requestId, message.
      const normalizeEvents = (events: SimulationSnapshot["recentEvents"]) =>
        events
          .filter((e) => e.kind !== "SIM_RESET")
          .map((e) => ({
            timestampMs: e.timestampMs,
            kind: e.kind,
            nodeId: e.nodeId,
            edgeId: e.edgeId,
            requestId: e.requestId,
            message: e.message,
          }));
      expect(normalizeEvents(replayedSnap.recentEvents)).toEqual(
        normalizeEvents(firstRunSnap.recentEvents),
      );
    });

    it("reset(newSeed) replays deterministically with the new seed", () => {
      const engine = new SimulationEngine(createStochasticConfig("old-seed"));
      const oldSnap = engine.runUntil(2500);

      engine.reset("brand-new-seed");
      expect(engine.seed).toBe("brand-new-seed");
      const newSeedSnap = engine.runUntil(2500);

      const freshNewSeedEngine = new SimulationEngine(createStochasticConfig("brand-new-seed"));
      const freshSnap = freshNewSeedEngine.runUntil(2500);

      expect(newSeedSnap.metrics).toEqual(freshSnap.metrics);
      expect(newSeedSnap.nodes).toEqual(freshSnap.nodes);
      expect(newSeedSnap.metrics).not.toEqual(oldSnap.metrics);
    });
  });
});
