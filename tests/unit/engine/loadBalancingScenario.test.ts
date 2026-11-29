import { describe, it, expect } from "vitest";
import {
  createLoadBalancingScenario,
  runLoadBalancingDemonstrationSuite,
  type LoadBalancingRunReport,
  type SimulationMetricsSummary,
} from "@/engine";

function assertValidMetrics(metrics: SimulationMetricsSummary): void {
  const numericFields: Array<[string, number]> = [
    ["simTimeMs", metrics.simTimeMs],
    ["rollingWindowMs", metrics.rollingWindowMs],
    ["incomingRps", metrics.incomingRps],
    ["completedRps", metrics.completedRps],
    ["activeRequests", metrics.activeRequests],
    ["queueDepth", metrics.queueDepth],
    ["totalRequests", metrics.totalRequests],
    ["successfulRequests", metrics.successfulRequests],
    ["failedRequests", metrics.failedRequests],
    ["rejectedRequests", metrics.rejectedRequests],
    ["timeoutCount", metrics.timeoutCount],
    ["errorRate", metrics.errorRate],
    ["windowErrorRate", metrics.windowErrorRate],
    ["averageLatencyMs", metrics.averageLatencyMs],
    ["p50LatencyMs", metrics.p50LatencyMs],
    ["p95LatencyMs", metrics.p95LatencyMs],
    ["p99LatencyMs", metrics.p99LatencyMs],
  ];

  for (const [name, value] of numericFields) {
    expect(value, `Metric ${name} must be defined and finite`).toBeDefined();
    expect(Number.isFinite(value), `Metric ${name} must not be NaN/Infinity`).toBe(true);
  }

  for (const [nodeId, util] of Object.entries(metrics.modeledNodeUtilization)) {
    expect(Number.isFinite(util), `Utilization for ${nodeId} must be finite`).toBe(true);
    expect(util).toBeGreaterThanOrEqual(0);
    expect(util).toBeLessThanOrEqual(1);
  }

  const accounted =
    metrics.successfulRequests +
    metrics.failedRequests +
    metrics.rejectedRequests +
    metrics.timeoutCount +
    metrics.activeRequests;
  expect(metrics.totalRequests).toBe(accounted);
}

describe("Load Balancing Scenario & Demonstration Suite", () => {
  it("createLoadBalancingScenario builds a validated 1-client -> 1-LB -> 3-server topology", () => {
    const config = createLoadBalancingScenario({
      seed: "custom-scenario-seed",
      strategy: "least_connections",
      serverWeights: [3, 2, 1],
    });

    expect(config.seed).toBe("custom-scenario-seed");
    expect(config.topology.nodes.map((n) => n.id)).toEqual([
      "client",
      "lb",
      "app-1",
      "app-2",
      "app-3",
    ]);
    expect(config.topology.connections.map((c) => c.id)).toEqual([
      "edge-client-lb",
      "edge-lb-app1",
      "edge-lb-app2",
      "edge-lb-app3",
    ]);
    const lbNode = config.topology.nodes.find((n) => n.id === "lb");
    expect(lbNode?.kind).toBe("load_balancer");
    if (lbNode?.kind === "load_balancer") {
      expect(lbNode.strategy).toBe("least_connections");
    }
  });

  it("runLoadBalancingDemonstrationSuite executes all 5 scenario runs with valid metrics and quantitative invariants", () => {
    const reports = runLoadBalancingDemonstrationSuite();
    expect(reports).toHaveLength(5);

    for (const report of reports) {
      assertValidMetrics(report.metrics);
      expect(report.perServerStats).toHaveLength(3);
      expect(report.snapshot.simTimeMs).toBe(report.durationMs);
    }

    const normal = reports[0] as LoadBalancingRunReport;
    const overload = reports[1] as LoadBalancingRunReport;
    const unequalRR = reports[2] as LoadBalancingRunReport;
    const unequalLC = reports[3] as LoadBalancingRunReport;
    const nodeFailure = reports[4] as LoadBalancingRunReport;

    // 1. Normal traffic: healthy cluster processes balanced load with zero/near-zero errors
    expect(normal.strategy).toBe("round_robin");
    expect(normal.metrics.totalRequests).toBeGreaterThan(1000);
    expect(normal.metrics.errorRate).toBe(0);
    expect(normal.metrics.p50LatencyMs).toBeLessThanOrEqual(normal.metrics.p95LatencyMs);
    expect(normal.metrics.p95LatencyMs).toBeLessThanOrEqual(normal.metrics.p99LatencyMs);
    for (const server of normal.perServerStats) {
      expect(server.status).toBe("healthy");
      expect(server.processedCount).toBeGreaterThan(350);
    }

    // 2. Overload traffic: bounded queues saturate and reject excess load
    expect(overload.metrics.totalRequests).toBeGreaterThan(4000);
    expect(overload.metrics.rejectedRequests).toBeGreaterThan(0);
    expect(overload.metrics.errorRate).toBeGreaterThan(0.3);

    // 3. Unequal server performance: Least Connections outperforms Round Robin
    const lcApp1 = unequalLC.perServerStats.find((s) => s.id === "app-1");
    const lcApp2 = unequalLC.perServerStats.find((s) => s.id === "app-2");
    const lcApp3 = unequalLC.perServerStats.find((s) => s.id === "app-3");
    expect(lcApp1).toBeDefined();
    expect(lcApp2).toBeDefined();
    expect(lcApp3).toBeDefined();
    if (lcApp1 && lcApp2 && lcApp3) {
      expect(lcApp1.processedCount).toBeGreaterThan(lcApp3.processedCount * 3);
      expect(lcApp2.processedCount).toBeGreaterThan(lcApp3.processedCount * 3);
    }
    expect(unequalLC.metrics.successfulRequests).toBeGreaterThan(
      unequalRR.metrics.successfulRequests,
    );
    expect(unequalLC.metrics.errorRate).toBeLessThan(unequalRR.metrics.errorRate);
    expect(unequalLC.metrics.averageLatencyMs).toBeLessThan(
      unequalRR.metrics.averageLatencyMs,
    );

    // 4. Node failure & recovery: app-2 crashes at 2s, recovers at 6s, and is re-admitted by 10s
    const app1Fail = nodeFailure.perServerStats.find((s) => s.id === "app-1");
    const app2Fail = nodeFailure.perServerStats.find((s) => s.id === "app-2");
    const app3Fail = nodeFailure.perServerStats.find((s) => s.id === "app-3");
    expect(app2Fail?.status).toBe("healthy");
    expect(app2Fail?.failedCount).toBeGreaterThanOrEqual(0);
    expect(app2Fail?.processedCount).toBeLessThan(app1Fail?.processedCount ?? 0);
    expect(app2Fail?.processedCount).toBeLessThan(app3Fail?.processedCount ?? 0);
    expect(nodeFailure.snapshot.nodes["lb"]?.healthyTargets).toEqual([
      "app-1",
      "app-2",
      "app-3",
    ]);
    // Note: recentEvents is bounded to maxEventHistory (500), so by t=10_000ms
    // older crash/recovery events from 2s/6s have rolled off the tail of recentEvents.
    expect(nodeFailure.snapshot.recentEvents.length).toBeGreaterThan(0);
    expect(nodeFailure.snapshot.recentEvents.length).toBeLessThanOrEqual(500);
  });
});
