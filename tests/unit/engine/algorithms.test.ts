import { describe, it, expect } from "vitest";
import {
  FifoQueue,
  FixedWindowRateLimiter,
  LeastConnectionsBalancer,
  RandomBalancer,
  RoundRobinBalancer,
  SeededPRNG,
  SimulationEngine,
  TokenBucketRateLimiter,
  WeightedRoundRobinBalancer,
  type LoadBalancerTarget,
  type SimulationConfig,
} from "@/engine";

function makeTarget(
  nodeId: string,
  overrides: Partial<LoadBalancerTarget> = {},
): LoadBalancerTarget {
  return {
    nodeId,
    edgeId: `edge-${nodeId}`,
    weight: 1,
    activeConnections: 0,
    queueDepth: 0,
    healthy: true,
    ...overrides,
  };
}

function createUnequalLatencyClusterConfig(
  strategy: "round_robin" | "least_connections",
): SimulationConfig {
  return {
    seed: "unequal-cluster-seed",
    defaultRequestTimeoutMs: 1000,
    topology: {
      nodes: [
        {
          id: "client",
          kind: "client",
          label: "Client",
          arrivalPattern: { kind: "constant", rps: 150 },
          requestTimeoutMs: 1000,
        },
        {
          id: "lb",
          kind: "load_balancer",
          label: "Load Balancer",
          strategy,
        },
        {
          id: "app-1",
          kind: "app_server",
          label: "Fast Server 1",
          maxConcurrency: 2,
          maxQueueDepth: 8,
          processingLatency: { kind: "constant", valueMs: 10 },
        },
        {
          id: "app-2",
          kind: "app_server",
          label: "Fast Server 2",
          maxConcurrency: 2,
          maxQueueDepth: 8,
          processingLatency: { kind: "constant", valueMs: 10 },
        },
        {
          id: "app-3",
          kind: "app_server",
          label: "Slow Server 3",
          maxConcurrency: 2,
          maxQueueDepth: 8,
          processingLatency: { kind: "constant", valueMs: 120 },
        },
      ],
      connections: [
        { id: "e-c-lb", sourceId: "client", targetId: "lb", baseLatencyMs: 1 },
        { id: "e-lb-1", sourceId: "lb", targetId: "app-1", baseLatencyMs: 1 },
        { id: "e-lb-2", sourceId: "lb", targetId: "app-2", baseLatencyMs: 1 },
        { id: "e-lb-3", sourceId: "lb", targetId: "app-3", baseLatencyMs: 1 },
      ],
    },
  };
}

describe("Load Balancing, Rate Limiting, and Queueing Algorithms", () => {
  describe("RoundRobinBalancer", () => {
    it("routes in exact cyclic order app-1 -> app-2 -> app-3 -> app-1 and skips unhealthy targets", () => {
      const balancer = new RoundRobinBalancer();
      const prng = new SeededPRNG("rr-test");
      const allHealthy = [
        makeTarget("app-1"),
        makeTarget("app-2"),
        makeTarget("app-3"),
      ];

      const picks = Array.from({ length: 7 }, () =>
        balancer.selectTarget(allHealthy, prng)?.nodeId,
      );
      expect(picks).toEqual([
        "app-1",
        "app-2",
        "app-3",
        "app-1",
        "app-2",
        "app-3",
        "app-1",
      ]);

      balancer.reset();
      const withUnhealthy = [
        makeTarget("app-1"),
        makeTarget("app-2", { healthy: false }),
        makeTarget("app-3"),
      ];
      const healthyPicks = Array.from({ length: 5 }, () =>
        balancer.selectTarget(withUnhealthy, prng)?.nodeId,
      );
      expect(healthyPicks).toEqual(["app-1", "app-3", "app-1", "app-3", "app-1"]);

      const noneHealthy = [
        makeTarget("app-1", { healthy: false }),
        makeTarget("app-2", { healthy: false }),
      ];
      expect(balancer.selectTarget(noneHealthy, prng)).toBeUndefined();
    });
  });

  describe("WeightedRoundRobinBalancer", () => {
    it("produces smooth weighted distribution [30, 20, 10] for weights [3, 2, 1] over 60 picks", () => {
      const balancer = new WeightedRoundRobinBalancer();
      const prng = new SeededPRNG("wrr-test");
      const targets = [
        makeTarget("app-1", { weight: 3 }),
        makeTarget("app-2", { weight: 2 }),
        makeTarget("app-3", { weight: 1 }),
      ];

      const counts: Record<string, number> = { "app-1": 0, "app-2": 0, "app-3": 0 };
      const firstCycle: string[] = [];

      for (let i = 0; i < 60; i += 1) {
        const picked = balancer.selectTarget(targets, prng);
        expect(picked).toBeDefined();
        if (picked) {
          counts[picked.nodeId] = (counts[picked.nodeId] ?? 0) + 1;
          if (i < 6) {
            firstCycle.push(picked.nodeId);
          }
        }
      }

      expect(counts["app-1"]).toBe(30);
      expect(counts["app-2"]).toBe(20);
      expect(counts["app-3"]).toBe(10);

      // Smooth interleaving: each 6-pick cycle already matches [3, 2, 1] and avoids back-to-back streaks
      expect(firstCycle.filter((id) => id === "app-1")).toHaveLength(3);
      expect(firstCycle.filter((id) => id === "app-2")).toHaveLength(2);
      expect(firstCycle.filter((id) => id === "app-3")).toHaveLength(1);
      expect(firstCycle).not.toEqual(["app-1", "app-1", "app-1", "app-2", "app-2", "app-3"]);

      balancer.reset();
      const afterReset = balancer.selectTarget(targets, prng);
      expect(afterReset?.nodeId).toBe(firstCycle[0]);
    });

    it("skips unhealthy targets cleanly", () => {
      const balancer = new WeightedRoundRobinBalancer();
      const prng = new SeededPRNG("wrr-unhealthy");
      const targets = [
        makeTarget("app-1", { weight: 3, healthy: false }),
        makeTarget("app-2", { weight: 2, healthy: true }),
        makeTarget("app-3", { weight: 1, healthy: true }),
      ];

      const counts: Record<string, number> = { "app-1": 0, "app-2": 0, "app-3": 0 };
      for (let i = 0; i < 30; i += 1) {
        const picked = balancer.selectTarget(targets, prng);
        if (picked) {
          counts[picked.nodeId] = (counts[picked.nodeId] ?? 0) + 1;
        }
      }

      expect(counts["app-1"]).toBe(0);
      expect(counts["app-2"]).toBe(20);
      expect(counts["app-3"]).toBe(10);
    });
  });

  describe("RandomBalancer", () => {
    it("distributes uniformly over healthy targets using SeededPRNG", () => {
      const balancer = new RandomBalancer();
      const prngA = new SeededPRNG("random-lb-seed");
      const prngB = new SeededPRNG("random-lb-seed");

      const targets = [
        makeTarget("app-1"),
        makeTarget("app-2"),
        makeTarget("app-3"),
        makeTarget("app-4", { healthy: false }),
      ];

      const counts: Record<string, number> = {
        "app-1": 0,
        "app-2": 0,
        "app-3": 0,
        "app-4": 0,
      };
      const firstTenA: Array<string | undefined> = [];
      const firstTenB: Array<string | undefined> = [];

      for (let i = 0; i < 3000; i += 1) {
        const pickA = balancer.selectTarget(targets, prngA);
        const pickB = balancer.selectTarget(targets, prngB);
        if (i < 10) {
          firstTenA.push(pickA?.nodeId);
          firstTenB.push(pickB?.nodeId);
        }
        if (pickA) {
          counts[pickA.nodeId] = (counts[pickA.nodeId] ?? 0) + 1;
        }
      }

      expect(firstTenA).toEqual(firstTenB);
      expect(counts["app-4"]).toBe(0);
      expect(counts["app-1"]).toBeGreaterThan(850);
      expect(counts["app-1"]).toBeLessThan(1150);
      expect(counts["app-2"]).toBeGreaterThan(850);
      expect(counts["app-2"]).toBeLessThan(1150);
      expect(counts["app-3"]).toBeGreaterThan(850);
      expect(counts["app-3"]).toBeLessThan(1150);
    });
  });

  describe("LeastConnectionsBalancer", () => {
    it("picks the healthy target with lowest (activeConnections + queueDepth) and breaks ties deterministically", () => {
      const balancer = new LeastConnectionsBalancer();
      const prng = new SeededPRNG("lc-unit");

      const targets = [
        makeTarget("app-1", { activeConnections: 2, queueDepth: 3 }), // total 5
        makeTarget("app-2", { activeConnections: 1, queueDepth: 1 }), // total 2
        makeTarget("app-3", { activeConnections: 0, queueDepth: 0, healthy: false }),
        makeTarget("app-4", { activeConnections: 2, queueDepth: 0 }), // total 2 (tie after app-2)
      ];

      expect(balancer.selectTarget(targets, prng)?.nodeId).toBe("app-2");

      const slowSaturated = [
        makeTarget("app-1", { activeConnections: 1, queueDepth: 0 }),
        makeTarget("app-2", { activeConnections: 0, queueDepth: 0 }),
        makeTarget("app-3", { activeConnections: 2, queueDepth: 6 }),
      ];
      expect(balancer.selectTarget(slowSaturated, prng)?.nodeId).toBe("app-2");
    });

    it("dynamically steers traffic away from a slow server (120ms vs 10ms) and reduces queue depth and error rate vs Round Robin", () => {
      const rrEngine = new SimulationEngine(createUnequalLatencyClusterConfig("round_robin"));
      const lcEngine = new SimulationEngine(createUnequalLatencyClusterConfig("least_connections"));

      const rrSnap = rrEngine.runUntil(6000);
      const lcSnap = lcEngine.runUntil(6000);

      const lcApp1 = lcSnap.nodes["app-1"];
      const lcApp2 = lcSnap.nodes["app-2"];
      const lcApp3 = lcSnap.nodes["app-3"];
      expect(lcApp1).toBeDefined();
      expect(lcApp2).toBeDefined();
      expect(lcApp3).toBeDefined();

      if (lcApp1 && lcApp2 && lcApp3) {
        // Fast servers (10ms) receive dramatically more processed requests than slow server (120ms)
        expect(lcApp1.processedCount).toBeGreaterThan(lcApp3.processedCount * 3);
        expect(lcApp2.processedCount).toBeGreaterThan(lcApp3.processedCount * 3);
      }

      // Least Connections sustains lower error rate and lower queue depth than Round Robin
      expect(lcSnap.metrics.errorRate).toBeLessThan(rrSnap.metrics.errorRate);
      expect(lcSnap.metrics.successfulRequests).toBeGreaterThan(rrSnap.metrics.successfulRequests);
      expect(lcSnap.metrics.queueDepth).toBeLessThanOrEqual(rrSnap.metrics.queueDepth);
    });
  });

  describe("FixedWindowRateLimiter", () => {
    it("enforces per-window quota, reports remaining/retryAfterMs, and resets on window boundary", () => {
      const limiter = new FixedWindowRateLimiter({ limit: 3, windowMs: 1000 });

      expect(limiter.allow(0)).toEqual({ allowed: true, remaining: 2, retryAfterMs: 0 });
      expect(limiter.allow(200)).toEqual({ allowed: true, remaining: 1, retryAfterMs: 0 });
      expect(limiter.allow(400)).toEqual({ allowed: true, remaining: 0, retryAfterMs: 0 });

      const denied = limiter.allow(650);
      expect(denied.allowed).toBe(false);
      expect(denied.remaining).toBe(0);
      expect(denied.retryAfterMs).toBe(350);

      // Next window starts at 1000ms
      expect(limiter.allow(1000)).toEqual({ allowed: true, remaining: 2, retryAfterMs: 0 });
      expect(limiter.allow(1100, 2)).toEqual({ allowed: true, remaining: 0, retryAfterMs: 0 });
      expect(limiter.allow(1500).allowed).toBe(false);

      limiter.reset(1500);
      expect(limiter.allow(1500)).toEqual({ allowed: true, remaining: 2, retryAfterMs: 0 });
    });
  });

  describe("TokenBucketRateLimiter", () => {
    it("verifies initial capacity, depletion, continuous lazy refill, capacity cap, and reset()", () => {
      const limiter = new TokenBucketRateLimiter({
        capacity: 5,
        refillRatePerSec: 2, // 1 token per 500ms
      });

      // Initial full capacity = 5
      expect(limiter.allow(0, 3)).toEqual({ allowed: true, remaining: 2, retryAfterMs: 0 });
      expect(limiter.allow(0, 2)).toEqual({ allowed: true, remaining: 0, retryAfterMs: 0 });

      // Depleted at t=0
      const depleted = limiter.allow(0, 1);
      expect(depleted.allowed).toBe(false);
      expect(depleted.remaining).toBe(0);
      expect(depleted.retryAfterMs).toBe(500);

      // After 750ms -> 1.5 tokens refilled
      const partial = limiter.allow(750, 1);
      expect(partial.allowed).toBe(true);
      expect(partial.remaining).toBeCloseTo(0.5, 6);

      // After 10_000ms -> capped at capacity (5)
      const capped = limiter.allow(10_750, 5);
      expect(capped.allowed).toBe(true);
      expect(capped.remaining).toBe(0);

      // Custom initialTokens + reset()
      const custom = new TokenBucketRateLimiter({
        capacity: 4,
        refillRatePerSec: 1,
        initialTokens: 1,
      });
      expect(custom.allow(0, 1).allowed).toBe(true);
      expect(custom.allow(0, 1).allowed).toBe(false);

      custom.reset(5000);
      expect(custom.allow(5000, 1).allowed).toBe(true);
      expect(custom.allow(5000, 1).allowed).toBe(false);
    });
  });

  describe("FifoQueue", () => {
    it("enforces FIFO order, bounded capacity, and removeWhere cleanup", () => {
      const zeroCap = new FifoQueue<string>(0);
      expect(zeroCap.isFull).toBe(true);
      expect(zeroCap.enqueue("req-1")).toBe(false);

      const queue = new FifoQueue<string>(3);
      expect(queue.isEmpty).toBe(true);

      expect(queue.enqueue("req-1")).toBe(true);
      expect(queue.enqueue("req-2")).toBe(true);
      expect(queue.enqueue("req-3")).toBe(true);
      expect(queue.isFull).toBe(true);
      expect(queue.enqueue("req-4")).toBe(false);
      expect(queue.size).toBe(3);
      expect(queue.peek()).toBe("req-1");
      expect(queue.toArray()).toEqual(["req-1", "req-2", "req-3"]);

      expect(queue.dequeue()).toBe("req-1");
      expect(queue.isFull).toBe(false);
      expect(queue.enqueue("req-4")).toBe(true);
      expect(queue.toArray()).toEqual(["req-2", "req-3", "req-4"]);

      const removed = queue.removeWhere((id) => id === "req-3");
      expect(removed).toEqual(["req-3"]);
      expect(queue.toArray()).toEqual(["req-2", "req-4"]);
      expect(queue.size).toBe(2);

      queue.clear();
      expect(queue.isEmpty).toBe(true);
      expect(queue.dequeue()).toBeUndefined();
    });
  });
});
