import { describe, it, expect } from "vitest";
import {
  SimulationEngine,
  calculatePercentile,
  type SimulationConfig,
  type SimulationDomainEvent,
  type SimulationSnapshot,
} from "@/engine";

function assertAccountingInvariant(
  engine: SimulationEngine,
  snapshot: SimulationSnapshot,
): void {
  const { metrics } = snapshot;
  const accounted =
    metrics.successfulRequests +
    metrics.failedRequests +
    metrics.rejectedRequests +
    metrics.timeoutCount +
    metrics.activeRequests;

  expect(metrics.totalRequests).toBe(accounted);
  expect(metrics.activeRequests).toBe(engine.activeRequestCount);
  expect(Number.isFinite(metrics.errorRate)).toBe(true);
  expect(metrics.errorRate).toBeGreaterThanOrEqual(0);
  expect(metrics.errorRate).toBeLessThanOrEqual(1);
}

describe("Simulation Engine Lifecycle, Faults, Accounting & Node Types", () => {
  describe("Node failure, recovery, and health-check thresholds", () => {
    it("fails active/queued requests on NODE_CRASH, evicts after unhealthyThreshold ticks, and re-admits after healthyThreshold ticks", () => {
      const events: SimulationDomainEvent[] = [];
      const config: SimulationConfig = {
        seed: "hc-lifecycle-seed",
        defaultRequestTimeoutMs: 5000,
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 20 },
            },
            {
              id: "lb",
              kind: "load_balancer",
              label: "LB",
              strategy: "round_robin",
              healthCheck: {
                enabled: true,
                intervalMs: 200,
                unhealthyThreshold: 2,
                healthyThreshold: 2,
              },
            },
            {
              id: "app-1",
              kind: "app_server",
              label: "App 1",
              maxConcurrency: 2,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 30 },
            },
            {
              id: "app-2",
              kind: "app_server",
              label: "App 2",
              maxConcurrency: 1,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 200 },
            },
          ],
          connections: [
            { id: "e-c-lb", sourceId: "client", targetId: "lb", baseLatencyMs: 1 },
            { id: "e-lb-1", sourceId: "lb", targetId: "app-1", baseLatencyMs: 1 },
            { id: "e-lb-2", sourceId: "lb", targetId: "app-2", baseLatencyMs: 1 },
          ],
        },
      };

      const engine = new SimulationEngine(config);
      engine.subscribe((ev) => events.push(ev));

      // Let traffic build up on app-2 (slow 200ms server with concurrency 1)
      engine.runUntil(350);
      const beforeCrash = engine.getSnapshot();
      expect(beforeCrash.nodes["lb"]?.healthyTargets).toEqual(["app-1", "app-2"]);
      expect(
        (beforeCrash.nodes["app-2"]?.activeRequests ?? 0) +
          (beforeCrash.nodes["app-2"]?.queueDepth ?? 0),
      ).toBeGreaterThan(0);

      // Crash app-2 at 350ms -> immediate failure of active/queued requests
      engine.injectFault({ type: "NODE_CRASH", nodeId: "app-2" }, "crash-2");
      const atCrash = engine.getSnapshot();
      expect(atCrash.nodes["app-2"]?.status).toBe("failed");
      expect(atCrash.nodes["app-2"]?.activeRequests).toBe(0);
      expect(atCrash.nodes["app-2"]?.queueDepth).toBe(0);
      expect(atCrash.nodes["app-2"]?.failedCount).toBeGreaterThan(0);
      expect(events.some((e) => e.kind === "NODE_FAILED" && e.nodeId === "app-2")).toBe(true);

      // Next health check tick at 400ms (failure #1 < unhealthyThreshold=2): still listed healthy
      const afterTick1 = engine.runUntil(450);
      expect(afterTick1.nodes["lb"]?.healthyTargets).toEqual(["app-1", "app-2"]);

      // Second health check tick at 600ms (failure #2 >= unhealthyThreshold=2): evicted!
      const afterTick2 = engine.runUntil(650);
      expect(afterTick2.nodes["lb"]?.healthyTargets).toEqual(["app-1"]);
      expect(
        events.some(
          (e) =>
            e.kind === "HEALTH_CHECK_UPDATED" &&
            e.nodeId === "app-2" &&
            e.metadata?.healthy === false,
        ),
      ).toBe(true);

      // Recover app-2 at 650ms
      engine.injectFault({ type: "NODE_RECOVER", nodeId: "app-2" }, "recover-2");
      expect(engine.getSnapshot().nodes["app-2"]?.status).toBe("healthy");
      expect(events.some((e) => e.kind === "NODE_RECOVERED" && e.nodeId === "app-2")).toBe(true);

      // Tick at 800ms (success #1 < healthyThreshold=2): not re-admitted yet
      const afterRecoverTick1 = engine.runUntil(850);
      expect(afterRecoverTick1.nodes["lb"]?.healthyTargets).toEqual(["app-1"]);

      // Tick at 1000ms (success #2 >= healthyThreshold=2): re-admitted!
      const afterRecoverTick2 = engine.runUntil(1050);
      expect(afterRecoverTick2.nodes["lb"]?.healthyTargets).toEqual(["app-1", "app-2"]);
      expect(
        events.some(
          (e) =>
            e.kind === "HEALTH_CHECK_UPDATED" &&
            e.nodeId === "app-2" &&
            e.metadata?.healthy === true,
        ),
      ).toBe(true);

      assertAccountingInvariant(engine, afterRecoverTick2);
    });
  });

  describe("Queue overflow and backpressure", () => {
    it("rejects overflow requests with BACKPRESSURE_TRIGGERED, sets isBackpressured, and clears when queue drains", () => {
      const events: SimulationDomainEvent[] = [];
      const config: SimulationConfig = {
        seed: "overflow-seed",
        defaultRequestTimeoutMs: 5000,
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Burst Client",
              arrivalPattern: { kind: "constant", rps: 100 }, // every 10ms
              maxRequests: 8,
            },
            {
              id: "app",
              kind: "app_server",
              label: "Saturated Server",
              maxConcurrency: 1,
              maxQueueDepth: 2,
              processingLatency: { kind: "constant", valueMs: 100 },
            },
          ],
          connections: [
            { id: "e-c-app", sourceId: "client", targetId: "app", baseLatencyMs: 1 },
          ],
        },
      };

      const engine = new SimulationEngine(config);
      engine.subscribe((ev) => events.push(ev));

      // After 80ms, 8 requests emitted (at 10, 20, ..., 80ms); server processes 1/100ms with queue=2
      const congested = engine.runUntil(90);
      const appNode = congested.nodes["app"];
      expect(appNode).toBeDefined();
      expect(appNode?.activeRequests).toBe(1);
      expect(appNode?.queueDepth).toBe(2);
      expect(appNode?.isBackpressured).toBe(true);
      expect(appNode?.rejectedCount).toBeGreaterThan(0);
      expect(congested.metrics.rejectedRequests).toBe(appNode?.rejectedCount);
      expect(
        events.some((e) => e.kind === "BACKPRESSURE_TRIGGERED" && e.nodeId === "app"),
      ).toBe(true);
      expect(
        events.some((e) => e.kind === "REQUEST_REJECTED" && e.message.includes("queue_overflow")),
      ).toBe(true);

      // Drain remaining work completely
      const drained = engine.runUntil(1000);
      expect(drained.nodes["app"]?.queueDepth).toBe(0);
      expect(drained.nodes["app"]?.activeRequests).toBe(0);
      expect(drained.nodes["app"]?.isBackpressured).toBe(false);
      assertAccountingInvariant(engine, drained);
    });
  });

  describe("Request timeouts, queue slot release, and explicit cancellation", () => {
    it("removes timed-out queued requests from bounded FIFO queue and releases queue slots", () => {
      const events: SimulationDomainEvent[] = [];
      const config: SimulationConfig = {
        seed: "timeout-queue-release",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 100 }, // 10, 20, 30, 40ms
              requestTimeoutMs: 45,
              maxRequests: 4,
            },
            {
              id: "app",
              kind: "app_server",
              label: "Slow Server",
              maxConcurrency: 1,
              maxQueueDepth: 2,
              processingLatency: { kind: "constant", valueMs: 100 },
            },
          ],
          connections: [
            { id: "e-c-app", sourceId: "client", targetId: "app", baseLatencyMs: 1 },
          ],
        },
      };

      const engine = new SimulationEngine(config);
      engine.subscribe((ev) => events.push(ev));

      // t=11: req-1 starts processing (finishes at 111, times out at 55)
      // t=21: req-2 queued (depth 1, deadline 65)
      // t=31: req-3 queued (depth 2, deadline 75) -> queue full
      // t=41: req-4 rejected (queue_overflow)
      const beforeTimeouts = engine.runUntil(45);
      expect(beforeTimeouts.nodes["app"]?.queueDepth).toBe(2);
      expect(beforeTimeouts.metrics.rejectedRequests).toBe(1);
      expect(beforeTimeouts.metrics.timeoutCount).toBe(0);

      // By t=80ms: req-1, req-2, req-3 all timed out; queue slots released!
      const afterTimeouts = engine.runUntil(80);
      expect(afterTimeouts.metrics.timeoutCount).toBe(3);
      expect(afterTimeouts.nodes["app"]?.queueDepth).toBe(0);
      expect(afterTimeouts.nodes["app"]?.isBackpressured).toBe(false);

      // Even after req-1's scheduled NODE_PROCESS_COMPLETE fires at t=111ms, no duplicate completion occurs
      const afterLateComplete = engine.runUntil(200);
      expect(afterLateComplete.metrics.successfulRequests).toBe(0);
      expect(afterLateComplete.metrics.timeoutCount).toBe(3);
      expect(afterLateComplete.metrics.rejectedRequests).toBe(1);
      expect(afterLateComplete.metrics.totalRequests).toBe(4);
      expect(events.filter((e) => e.kind === "REQUEST_SUCCEEDED")).toHaveLength(0);
      assertAccountingInvariant(engine, afterLateComplete);
    });

    it("does not double-complete a timed-out in-service request and still promotes queued work", () => {
      const events: SimulationDomainEvent[] = [];
      const engine = new SimulationEngine({
        seed: "late-complete-promotion",
        faults: [
          {
            id: "spike-start",
            triggerAtMs: 0,
            action: {
              type: "LATENCY_SPIKE",
              targetType: "node",
              targetId: "app",
              multiplier: 6, // 20ms * 6 = 120ms for req-1
            },
          },
          {
            id: "spike-clear",
            triggerAtMs: 115,
            action: {
              type: "CLEAR_LATENCY_SPIKE",
              targetType: "node",
              targetId: "app",
            },
          },
        ],
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 12.5 }, // every 80ms: req-1 at 80ms, req-2 at 160ms
              requestTimeoutMs: 100, // req-1 deadline 180ms, req-2 deadline 260ms
              maxRequests: 2,
            },
            {
              id: "app",
              kind: "app_server",
              label: "Server",
              maxConcurrency: 1,
              maxQueueDepth: 2,
              processingLatency: { kind: "constant", valueMs: 20 },
            },
          ],
          connections: [
            { id: "e-c-app", sourceId: "client", targetId: "app", baseLatencyMs: 1 },
          ],
        },
      });
      engine.subscribe((ev) => events.push(ev));

      // req-1 arrives at 81ms, starts 120ms processing (completes at 201ms), times out at 180ms.
      // req-2 arrives at 161ms, queued until 201ms, then promoted with normal 20ms latency -> succeeds at 221ms (< 260ms deadline).
      const mid = engine.runUntil(190);
      expect(mid.metrics.timeoutCount).toBe(1);
      expect(mid.nodes["app"]?.activeRequests).toBe(1); // req-1 still occupies active slot until 201ms
      expect(mid.nodes["app"]?.queueDepth).toBe(1); // req-2 waiting in queue

      const end = engine.runUntil(300);
      expect(end.metrics.totalRequests).toBe(2);
      expect(end.metrics.timeoutCount).toBe(1);
      expect(end.metrics.successfulRequests).toBe(1);
      expect(end.metrics.failedRequests).toBe(0);
      expect(end.metrics.activeRequests).toBe(0);
      expect(events.filter((e) => e.kind === "REQUEST_TIMED_OUT")).toHaveLength(1);
      expect(events.filter((e) => e.kind === "REQUEST_SUCCEEDED")).toHaveLength(1);
      assertAccountingInvariant(engine, end);
    });

    it("handles explicit cancelRequest() cleanly and prevents duplicate completions", () => {
      const events: SimulationDomainEvent[] = [];
      const engine = new SimulationEngine({
        seed: "explicit-cancel",
        defaultRequestTimeoutMs: 5000,
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 100 }, // req-1 at 10ms, req-2 at 20ms
              maxRequests: 2,
            },
            {
              id: "app",
              kind: "app_server",
              label: "Server",
              maxConcurrency: 1,
              maxQueueDepth: 4,
              processingLatency: { kind: "constant", valueMs: 80 },
            },
          ],
          connections: [
            { id: "e-c-app", sourceId: "client", targetId: "app", baseLatencyMs: 1 },
          ],
        },
      });
      engine.subscribe((ev) => events.push(ev));

      // At 25ms: req-1 is active on app, req-2 is queued on app
      const mid = engine.runUntil(25);
      expect(mid.nodes["app"]?.activeRequests).toBe(1);
      expect(mid.nodes["app"]?.queueDepth).toBe(1);

      // Cancel active req-1 and verify idempotency (second cancel returns false)
      expect(engine.cancelRequest("req-1")).toBe(true);
      expect(engine.cancelRequest("req-1")).toBe(false);

      const afterCancel = engine.getSnapshot();
      expect(afterCancel.metrics.failedRequests).toBe(1);
      // req-1 was removed and queued req-2 was immediately promoted into the freed slot
      expect(afterCancel.nodes["app"]?.activeRequests).toBe(1);
      expect(afterCancel.nodes["app"]?.queueDepth).toBe(0);
      expect(events.some((e) => e.kind === "REQUEST_CANCELLED" && e.requestId === "req-1")).toBe(
        true,
      );

      // Let req-2 finish cleanly; req-1 must never complete again
      const end = engine.runUntil(200);
      expect(end.metrics.totalRequests).toBe(2);
      expect(end.metrics.failedRequests).toBe(1);
      expect(end.metrics.successfulRequests).toBe(1);
      expect(end.metrics.activeRequests).toBe(0);
      assertAccountingInvariant(engine, end);
    });
  });

  describe("Strict request accounting invariants under chaotic runs", () => {
    it("maintains totalRequests === successful + failed + rejected + timeoutCount + activeRequests at every intermediate tick and final timestamp", () => {
      const config: SimulationConfig = {
        seed: "chaotic-accounting-invariant",
        defaultRequestTimeoutMs: 75,
        faults: [
          {
            id: "loss-1",
            triggerAtMs: 800,
            action: { type: "PACKET_LOSS", edgeId: "e-lb-1", dropRate: 0.25 },
          },
          {
            id: "crash-2",
            triggerAtMs: 1400,
            action: { type: "NODE_CRASH", nodeId: "app-2" },
          },
          {
            id: "partition-3",
            triggerAtMs: 2000,
            action: { type: "LINK_PARTITION", edgeId: "e-lb-3" },
          },
          {
            id: "recover-2",
            triggerAtMs: 2800,
            action: { type: "NODE_RECOVER", nodeId: "app-2" },
          },
          {
            id: "recover-link-3",
            triggerAtMs: 3200,
            action: { type: "LINK_RECOVER", edgeId: "e-lb-3" },
          },
          {
            id: "burst-mult",
            triggerAtMs: 3500,
            action: { type: "TRAFFIC_MULTIPLIER", nodeId: "client", multiplier: 2.2 },
          },
        ],
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Chaotic Poisson Client",
              arrivalPattern: { kind: "poisson", rps: 180 },
              requestTimeoutMs: 75,
            },
            {
              id: "lb",
              kind: "load_balancer",
              label: "LB",
              strategy: "round_robin",
              healthCheck: {
                enabled: true,
                intervalMs: 200,
                unhealthyThreshold: 2,
                healthyThreshold: 2,
              },
            },
            {
              id: "app-1",
              kind: "app_server",
              label: "App 1",
              maxConcurrency: 2,
              maxQueueDepth: 4,
              processingLatency: { kind: "lognormal", medianMs: 25, sigma: 0.5, maxMs: 200 },
            },
            {
              id: "app-2",
              kind: "app_server",
              label: "App 2",
              maxConcurrency: 2,
              maxQueueDepth: 4,
              cancelOnTimeout: true,
              processingLatency: { kind: "normal", meanMs: 30, stdDevMs: 10, minMs: 5 },
            },
            {
              id: "app-3",
              kind: "app_server",
              label: "App 3",
              maxConcurrency: 2,
              maxQueueDepth: 4,
              processingLatency: { kind: "exponential", meanMs: 28, maxMs: 220 },
            },
          ],
          connections: [
            { id: "e-c-lb", sourceId: "client", targetId: "lb", baseLatencyMs: 3, jitterMs: 4 },
            { id: "e-lb-1", sourceId: "lb", targetId: "app-1", baseLatencyMs: 4, jitterMs: 5 },
            { id: "e-lb-2", sourceId: "lb", targetId: "app-2", baseLatencyMs: 4, jitterMs: 5 },
            { id: "e-lb-3", sourceId: "lb", targetId: "app-3", baseLatencyMs: 4, jitterMs: 5 },
          ],
        },
      };

      const engine = new SimulationEngine(config);

      for (let t = 100; t <= 6000; t += 100) {
        const snap = engine.step(100);
        expect(snap.simTimeMs).toBe(t);
        assertAccountingInvariant(engine, snap);
      }

      const finalSnap = engine.getSnapshot();
      expect(finalSnap.metrics.totalRequests).toBeGreaterThan(500);
      expect(finalSnap.metrics.successfulRequests).toBeGreaterThan(0);
      expect(finalSnap.metrics.failedRequests).toBeGreaterThan(0);
      expect(finalSnap.metrics.rejectedRequests).toBeGreaterThan(0);
      expect(finalSnap.metrics.timeoutCount).toBeGreaterThan(0);
      assertAccountingInvariant(engine, finalSnap);
    });
  });

  describe("Exact percentile calculations", () => {
    it("computes NIST R-7 linear-interpolated percentiles for empty, single, odd, and even arrays", () => {
      expect(calculatePercentile([], 0.5)).toBe(0);
      expect(calculatePercentile([42], 0.5)).toBe(42);
      expect(calculatePercentile([42], 0.99)).toBe(42);

      // Odd length [10, 20, 30, 40, 50]
      const odd = [10, 20, 30, 40, 50];
      expect(calculatePercentile(odd, 0)).toBe(10);
      expect(calculatePercentile(odd, 0.25)).toBe(20);
      expect(calculatePercentile(odd, 0.5)).toBe(30);
      expect(calculatePercentile(odd, 0.75)).toBe(40);
      expect(calculatePercentile(odd, 1)).toBe(50);

      // Even length [10, 20, 30, 40]
      const even = [10, 20, 30, 40];
      expect(calculatePercentile(even, 0.5)).toBe(25);
      expect(calculatePercentile(even, 0.25)).toBe(17.5);
      expect(calculatePercentile(even, 0.95)).toBeCloseTo(38.5, 6);
    });

    it("maintains p50LatencyMs <= p95LatencyMs <= p99LatencyMs in SimulationEngine runs", () => {
      const engine = new SimulationEngine({
        seed: "percentiles-engine-seed",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "poisson", rps: 80 },
            },
            {
              id: "app",
              kind: "app_server",
              label: "App",
              maxConcurrency: 8,
              maxQueueDepth: 32,
              processingLatency: { kind: "lognormal", medianMs: 20, sigma: 0.6 },
            },
          ],
          connections: [
            { id: "e-c-app", sourceId: "client", targetId: "app", baseLatencyMs: 2, jitterMs: 3 },
          ],
        },
      });

      const snap = engine.runUntil(4000);
      expect(snap.metrics.successfulRequests).toBeGreaterThan(100);
      expect(snap.metrics.averageLatencyMs).toBeGreaterThan(0);
      expect(snap.metrics.p50LatencyMs).toBeGreaterThan(0);
      expect(snap.metrics.p50LatencyMs).toBeLessThanOrEqual(snap.metrics.p95LatencyMs);
      expect(snap.metrics.p95LatencyMs).toBeLessThanOrEqual(snap.metrics.p99LatencyMs);
    });
  });

  describe("Extensible pipeline node types & network link constraints", () => {
    it("supports api_gateway with rate limiter forwarding allowed traffic", () => {
      const events: SimulationDomainEvent[] = [];
      const engine = new SimulationEngine({
        seed: "api-gw-rate-limit",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 100 }, // 10 requests in 100ms
              maxRequests: 10,
            },
            {
              id: "gw",
              kind: "api_gateway",
              label: "API Gateway",
              maxConcurrency: 10,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 2 },
              rateLimit: {
                strategy: "token_bucket",
                capacity: 4,
                refillRatePerSec: 0,
              },
            },
            {
              id: "app",
              kind: "app_server",
              label: "App",
              maxConcurrency: 10,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 5 },
            },
          ],
          connections: [
            { id: "e-c-gw", sourceId: "client", targetId: "gw", baseLatencyMs: 1 },
            { id: "e-gw-app", sourceId: "gw", targetId: "app", baseLatencyMs: 1 },
          ],
        },
      });
      engine.subscribe((ev) => events.push(ev));

      const snap = engine.runUntil(500);
      expect(snap.metrics.totalRequests).toBe(10);
      expect(snap.metrics.successfulRequests).toBe(4);
      expect(snap.metrics.rejectedRequests).toBe(6);
      expect(snap.nodes["gw"]?.rejectedCount).toBe(6);
      expect(events.filter((e) => e.kind === "RATE_LIMITED")).toHaveLength(6);
      assertAccountingInvariant(engine, snap);
    });

    it("supports cache hit short-circuit vs cache miss fallthrough to database", () => {
      // 100% cache hit: database never receives any request
      const hitEngine = new SimulationEngine({
        seed: "cache-hit-only",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 50 },
              maxRequests: 10,
            },
            {
              id: "cache",
              kind: "cache",
              label: "Redis Cache",
              hitRate: 1,
              hitLatency: { kind: "constant", valueMs: 2 },
              missLatency: { kind: "constant", valueMs: 3 },
              missTargetNodeId: "db",
            },
            {
              id: "db",
              kind: "database",
              label: "Postgres",
              maxConcurrency: 4,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 20 },
            },
          ],
          connections: [
            { id: "e-c-cache", sourceId: "client", targetId: "cache", baseLatencyMs: 1 },
            { id: "e-cache-db", sourceId: "cache", targetId: "db", baseLatencyMs: 2 },
          ],
        },
      });

      const hitSnap = hitEngine.runUntil(500);
      expect(hitSnap.metrics.successfulRequests).toBe(10);
      expect(hitSnap.nodes["cache"]?.processedCount).toBe(10);
      expect(hitSnap.nodes["db"]?.processedCount).toBe(0);

      // 0% cache hit: every request falls through to database
      const missEngine = new SimulationEngine({
        seed: "cache-miss-only",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 50 },
              maxRequests: 10,
            },
            {
              id: "cache",
              kind: "cache",
              label: "Redis Cache",
              hitRate: 0,
              hitLatency: { kind: "constant", valueMs: 2 },
              missLatency: { kind: "constant", valueMs: 3 },
              missTargetNodeId: "db",
            },
            {
              id: "db",
              kind: "database",
              label: "Postgres",
              maxConcurrency: 4,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 15 },
              writeRatio: 0.3,
              writeLatency: { kind: "constant", valueMs: 30 },
            },
          ],
          connections: [
            { id: "e-c-cache", sourceId: "client", targetId: "cache", baseLatencyMs: 1 },
            { id: "e-cache-db", sourceId: "cache", targetId: "db", baseLatencyMs: 2 },
          ],
        },
      });

      const missSnap = missEngine.runUntil(1000);
      expect(missSnap.metrics.successfulRequests).toBe(10);
      expect(missSnap.nodes["cache"]?.processedCount).toBe(10);
      expect(missSnap.nodes["db"]?.processedCount).toBe(10);
      assertAccountingInvariant(missEngine, missSnap);
    });

    it("supports message_queue -> worker -> external_service with failureProbability", () => {
      const events: SimulationDomainEvent[] = [];
      const engine = new SimulationEngine({
        seed: "mq-worker-ext",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Producer",
              arrivalPattern: { kind: "constant", rps: 50 },
              maxRequests: 20,
            },
            {
              id: "mq",
              kind: "message_queue",
              label: "Kafka Topic",
              maxConcurrency: 4,
              maxQueueDepth: 50,
              processingLatency: { kind: "constant", valueMs: 2 },
            },
            {
              id: "worker",
              kind: "worker",
              label: "Consumer Worker",
              maxConcurrency: 4,
              maxQueueDepth: 20,
              processingLatency: { kind: "constant", valueMs: 5 },
            },
            {
              id: "ext",
              kind: "external_service",
              label: "Payment Webhook",
              maxConcurrency: 4,
              maxQueueDepth: 20,
              processingLatency: { kind: "constant", valueMs: 5 },
              failureProbability: 0.4,
            },
          ],
          connections: [
            { id: "e-c-mq", sourceId: "client", targetId: "mq", baseLatencyMs: 1 },
            { id: "e-mq-w", sourceId: "mq", targetId: "worker", baseLatencyMs: 1 },
            { id: "e-w-ext", sourceId: "worker", targetId: "ext", baseLatencyMs: 1 },
          ],
        },
      });
      engine.subscribe((ev) => events.push(ev));

      const snap = engine.runUntil(1500);
      expect(snap.metrics.totalRequests).toBe(20);
      expect(snap.nodes["mq"]?.processedCount).toBe(20);
      expect(snap.nodes["worker"]?.processedCount).toBe(20);
      expect(snap.nodes["ext"]?.processedCount).toBe(20);
      expect(snap.metrics.failedRequests).toBeGreaterThan(0);
      expect(snap.metrics.successfulRequests).toBeGreaterThan(0);
      expect(snap.metrics.failedRequests).toBe(snap.nodes["ext"]?.failedCount);
      expect(
        events.some(
          (e) => e.kind === "REQUEST_FAILED" && e.message.includes("external_service_error"),
        ),
      ).toBe(true);
      assertAccountingInvariant(engine, snap);
    });

    it("enforces NetworkConnection packetLossRate and maxInFlight backpressure", () => {
      const lossEngine = new SimulationEngine({
        seed: "packet-loss-test",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 100 },
              maxRequests: 10,
            },
            {
              id: "app",
              kind: "app_server",
              label: "App",
              maxConcurrency: 10,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 5 },
            },
          ],
          connections: [
            {
              id: "e-loss",
              sourceId: "client",
              targetId: "app",
              baseLatencyMs: 5,
              packetLossRate: 1,
            },
          ],
        },
      });

      const lossSnap = lossEngine.runUntil(500);
      expect(lossSnap.metrics.totalRequests).toBe(10);
      expect(lossSnap.metrics.failedRequests).toBe(10);
      expect(lossSnap.edges["e-loss"]?.totalDropped).toBe(10);
      expect(lossSnap.edges["e-loss"]?.totalTransferred).toBe(0);

      // maxInFlight backpressure on slow network link
      const linkEvents: SimulationDomainEvent[] = [];
      const bpEngine = new SimulationEngine({
        seed: "link-max-inflight",
        topology: {
          nodes: [
            {
              id: "client",
              kind: "client",
              label: "Client",
              arrivalPattern: { kind: "constant", rps: 100 }, // every 10ms
              maxRequests: 5,
            },
            {
              id: "app",
              kind: "app_server",
              label: "App",
              maxConcurrency: 10,
              maxQueueDepth: 10,
              processingLatency: { kind: "constant", valueMs: 5 },
            },
          ],
          connections: [
            {
              id: "e-bp",
              sourceId: "client",
              targetId: "app",
              baseLatencyMs: 50,
              maxInFlight: 2,
            },
          ],
        },
      });
      bpEngine.subscribe((ev) => linkEvents.push(ev));

      const bpSnap = bpEngine.runUntil(500);
      expect(bpSnap.metrics.totalRequests).toBe(5);
      expect(bpSnap.metrics.rejectedRequests).toBeGreaterThan(0);
      expect(bpSnap.edges["e-bp"]?.totalDropped).toBe(bpSnap.metrics.rejectedRequests);
      expect(bpSnap.nodes["client"]?.isBackpressured).toBe(true);
      expect(
        linkEvents.some((e) => e.kind === "BACKPRESSURE_TRIGGERED" && e.edgeId === "e-bp"),
      ).toBe(true);
      assertAccountingInvariant(bpEngine, bpSnap);
    });
  });
});
