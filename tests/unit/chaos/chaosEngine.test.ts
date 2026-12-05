import { describe, expect, it } from "vitest";
import {
  CHAOS_FAULT_CATEGORIES,
  SimulationEngine,
  replayChaosExperiment,
  runChaosExperiment,
  type ChaosFaultCategory,
  type FaultAction,
  type SimulationTopology,
} from "@/engine";
import { CHAOS_SCENARIO_NAV_INDEX } from "@/content/chaos/navIndex";
import {
  CHAOS_SCENARIOS,
  hasFull17FaultCoverage,
} from "@/content/chaos/registry";
import { ChaosScenarioSchema } from "@/content/schemas/chaos";
import {
  CHAOS_FAULT_CATALOG,
  verifyFaultCatalogCompleteness,
} from "@/lib/chaos/faultCatalog";
import {
  runChaosWorkflowTriad,
  verifyChaosReplayDeterminism,
} from "@/lib/chaos/runner";
import { validateArchitecture } from "@/lib/playground/validator";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";

function buildStandardTestTopology(): SimulationTopology {
  return {
    nodes: [
      {
        id: "client-1",
        kind: "client",
        label: "Client",
        arrivalPattern: { kind: "constant", rps: 40 },
        requestTimeoutMs: 1200,
      },
      {
        id: "gw-1",
        kind: "api_gateway",
        label: "Gateway",
        maxConcurrency: 32,
        maxQueueDepth: 100,
        processingLatency: { kind: "constant", valueMs: 4 },
        strategy: "round_robin",
        healthCheck: {
          enabled: true,
          intervalMs: 250,
          unhealthyThreshold: 1,
          healthyThreshold: 1,
        },
      },
      {
        id: "app-1",
        kind: "app_server",
        label: "App 1",
        maxConcurrency: 12,
        maxQueueDepth: 60,
        processingLatency: { kind: "constant", valueMs: 12 },
      },
      {
        id: "app-2",
        kind: "app_server",
        label: "App 2",
        maxConcurrency: 12,
        maxQueueDepth: 60,
        processingLatency: { kind: "constant", valueMs: 12 },
      },
      {
        id: "cache-1",
        kind: "cache",
        label: "Redis",
        hitRate: 0.85,
        hitLatency: { kind: "constant", valueMs: 2 },
        missLatency: { kind: "constant", valueMs: 8 },
        capacity: 64,
        ttlMs: 8000,
        writePolicy: "cache_aside",
        missTargetNodeId: "db-1",
      },
      {
        id: "db-1",
        kind: "database",
        label: "Primary DB",
        maxConcurrency: 16,
        maxQueueDepth: 60,
        processingLatency: { kind: "constant", valueMs: 12 },
        replicaLagMs: 20,
        isTerminal: true,
      },
    ],
    connections: [
      { id: "e-c-gw", sourceId: "client-1", targetId: "gw-1", baseLatencyMs: 3 },
      { id: "e-gw-a1", sourceId: "gw-1", targetId: "app-1", baseLatencyMs: 3 },
      { id: "e-gw-a2", sourceId: "gw-1", targetId: "app-2", baseLatencyMs: 3 },
      { id: "e-a1-cache", sourceId: "app-1", targetId: "cache-1", baseLatencyMs: 2 },
      { id: "e-a2-cache", sourceId: "app-2", targetId: "cache-1", baseLatencyMs: 2 },
      { id: "e-cache-db", sourceId: "cache-1", targetId: "db-1", baseLatencyMs: 4 },
    ],
  };
}

describe("Phase 10 Chaos Engineering Framework & 17 Fault Types", () => {
  it("covers all 17 required chaos fault categories in engine, catalog, and guided scenarios", () => {
    expect(CHAOS_FAULT_CATEGORIES).toHaveLength(17);
    expect(CHAOS_FAULT_CATALOG).toHaveLength(17);
    expect(verifyFaultCatalogCompleteness()).toBe(true);
    expect(hasFull17FaultCoverage()).toBe(true);
  });

  it("executes all new DES FaultActions deterministically (random crash, partition, lag, cache flush, retry storm, cascade, region, partial recovery)", () => {
    const topo = buildStandardTestTopology();

    // 1. RANDOM_NODE_CRASH determinism across identical seeds
    const runRandom = (seed: number) => {
      const engine = new SimulationEngine({ seed, topology: topo });
      engine.runUntil(500);
      engine.injectFault({
        type: "RANDOM_NODE_CRASH",
        candidateNodeIds: ["app-1", "app-2"],
        count: 1,
      });
      return engine.runUntil(1500);
    };
    const r1 = runRandom(4242);
    const r2 = runRandom(4242);
    expect(r1.metrics).toEqual(r2.metrics);
    const crashedNodes = Object.values(r1.nodes).filter((n) => n.status === "failed");
    expect(crashedNodes.length).toBe(1);

    // 2. NETWORK_PARTITION & NETWORK_PARTITION_HEAL
    const partEngine = new SimulationEngine({ seed: 123, topology: topo });
    partEngine.runUntil(400);
    partEngine.injectFault({
      type: "NETWORK_PARTITION",
      edgeIds: ["e-gw-a1", "e-gw-a2"],
    });
    const partitionedSnap = partEngine.runUntil(1000);
    expect(partitionedSnap.edges["e-gw-a1"]?.enabled).toBe(false);
    expect(partitionedSnap.edges["e-gw-a2"]?.enabled).toBe(false);
    expect(partitionedSnap.metrics.rejectedRequests + partitionedSnap.metrics.failedRequests).toBeGreaterThan(0);
    partEngine.injectFault({
      type: "NETWORK_PARTITION_HEAL",
      edgeIds: ["e-gw-a1", "e-gw-a2"],
    });
    const healedSnap = partEngine.runUntil(1400);
    expect(healedSnap.edges["e-gw-a1"]?.enabled).toBe(true);

    // 3. REPLICA_LAG_INJECT increases stale reads
    const lagEngine = new SimulationEngine({ seed: 555, topology: topo });
    lagEngine.injectFault({
      type: "REPLICA_LAG_INJECT",
      nodeId: "db-1",
      extraLagMs: 900,
    });
    const lagSnap = lagEngine.runUntil(2500);
    expect(lagSnap.nodes["db-1"]?.replicaStats?.replicaLagMs).toBeGreaterThanOrEqual(900);
    expect(lagSnap.nodes["db-1"]?.replicaStats?.staleReads).toBeGreaterThan(0);

    // 4. CACHE_FLUSH clears cache entries & emits CACHE_FLUSHED
    const cacheEngine = new SimulationEngine({ seed: 777, topology: topo });
    cacheEngine.runUntil(1000);
    cacheEngine.injectFault({ type: "CACHE_FLUSH", nodeId: "cache-1" });
    const flushedSnap = cacheEngine.getSnapshot();
    expect(flushedSnap.nodes["cache-1"]?.cacheStats?.entriesCount).toBe(0);
    expect(flushedSnap.recentEvents.some((e) => e.kind === "CACHE_FLUSHED")).toBe(true);

    // 5. RETRY_STORM multiplies retryAttempts
    const retryEngine = new SimulationEngine({ seed: 888, topology: topo });
    retryEngine.injectFault({
      type: "RETRY_STORM",
      nodeId: "gw-1",
      maxRetries: 4,
      baseDelayMs: 5,
    });
    retryEngine.injectFault({ type: "NODE_CRASH", nodeId: "app-1" });
    retryEngine.injectFault({ type: "NODE_CRASH", nodeId: "app-2" });
    const retrySnap = retryEngine.runUntil(1500);
    expect(retrySnap.nodes["gw-1"]?.resilienceStats?.retryAttempts).toBeGreaterThan(0);

    // 6. CASCADING_FAILURE sequentially crashes nodes
    const cascadeEngine = new SimulationEngine({ seed: 999, topology: topo });
    cascadeEngine.injectFault({
      type: "CASCADING_FAILURE",
      nodeIds: ["db-1", "app-1", "app-2"],
      stepDelayMs: 200,
    });
    expect(cascadeEngine.getSnapshot().nodes["db-1"]?.status).toBe("failed");
    expect(cascadeEngine.getSnapshot().nodes["app-1"]?.status).toBe("healthy");
    const afterCascade = cascadeEngine.runUntil(500);
    expect(afterCascade.nodes["app-1"]?.status).toBe("failed");
    expect(afterCascade.nodes["app-2"]?.status).toBe("failed");

    // 7. REGION_OUTAGE, PARTIAL_RECOVERY, and REGION_RECOVER
    const regEngine = new SimulationEngine({ seed: 1010, topology: topo });
    regEngine.injectFault({
      type: "REGION_OUTAGE",
      regionId: "us-east",
      nodeIds: ["app-1", "app-2"],
      edgeIds: ["e-gw-a1"],
    });
    expect(regEngine.getSnapshot().nodes["app-1"]?.status).toBe("failed");
    expect(regEngine.getSnapshot().edges["e-gw-a1"]?.enabled).toBe(false);

    regEngine.injectFault({
      type: "PARTIAL_RECOVERY",
      nodeId: "app-1",
      capacityRatio: 0.5,
      latencyMultiplier: 2,
    });
    const partialSnap = regEngine.getSnapshot();
    expect(partialSnap.nodes["app-1"]?.status).toBe("degraded");
    expect(partialSnap.nodes["app-1"]?.maxConcurrency).toBe(6);

    regEngine.injectFault({
      type: "REGION_RECOVER",
      regionId: "us-east",
      nodeIds: ["app-1", "app-2"],
      edgeIds: ["e-gw-a1"],
    });
    const recoveredSnap = regEngine.getSnapshot();
    expect(recoveredSnap.nodes["app-1"]?.status).toBe("healthy");
    expect(recoveredSnap.nodes["app-1"]?.maxConcurrency).toBe(12);
    expect(recoveredSnap.edges["e-gw-a1"]?.enabled).toBe(true);
  });

  it("supports bit-identical deterministic experiment replay and recovery metrics calculation", () => {
    const topo = buildStandardTestTopology();
    const spec = {
      seed: 2026,
      durationMs: 6000,
      tickStepMs: 250,
      topology: topo,
      hypothesis: {
        maxErrorRate: 0.1,
        maxP95LatencyMs: 120,
      },
      schedule: [
        {
          id: "f-1",
          category: "targeted_node_shutdown" as ChaosFaultCategory,
          triggerAtMs: 1000,
          recoveryAtMs: 3000,
          action: { type: "NODE_CRASH", nodeId: "gw-1" } as FaultAction,
          recoveryAction: { type: "NODE_RECOVER", nodeId: "gw-1" } as FaultAction,
          label: "Gateway Outage",
        },
      ],
    };

    const runA = runChaosExperiment(spec);
    const runB = replayChaosExperiment(runA.replaySpec);
    const verification = verifyChaosReplayDeterminism(runA.replaySpec, runA);

    expect(verification.exactMatch).toBe(true);
    expect(runB.timeSeries).toEqual(runA.timeSeries);
    expect(runB.incidentMarkers).toEqual(runA.incidentMarkers);
    expect(runB.recoveryMetrics).toEqual(runA.recoveryMetrics);
    expect(runA.recoveryMetrics.firstFaultAtMs).toBe(1000);
    expect(runA.recoveryMetrics.firstBreachAtMs).not.toBeNull();
    expect(runA.recoveryMetrics.recoveredFully).toBe(true);
    expect(runA.recoveryMetrics.timeToRecoverMs).toBeGreaterThanOrEqual(0);
  });

  it("validates all 12 guided incident scenarios against ChaosScenarioSchema, navIndex parity, and baseline-breach-hardened calibration", () => {
    expect(CHAOS_SCENARIOS).toHaveLength(12);
    expect(CHAOS_SCENARIO_NAV_INDEX).toHaveLength(12);

    const lessonSlugs = new Set(FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => l.slug));
    const caseStudySlugs = new Set(CASE_STUDY_NAV_INDEX.map((c) => c.slug));

    for (let i = 0; i < CHAOS_SCENARIOS.length; i += 1) {
      const scenario = CHAOS_SCENARIOS[i]!;
      const navEntry = CHAOS_SCENARIO_NAV_INDEX[i]!;

      const parsed = ChaosScenarioSchema.safeParse(scenario);
      expect(parsed.success, `Schema check failed for ${scenario.slug}`).toBe(true);

      expect(navEntry.id).toBe(scenario.id);
      expect(navEntry.number).toBe(scenario.number);
      expect(navEntry.slug).toBe(scenario.slug);
      expect(navEntry.titleVi).toBe(scenario.title.vi);
      expect(navEntry.titleEn).toBe(scenario.title.en);

      for (const lSlug of scenario.relatedLessonSlugs) {
        expect(lessonSlugs.has(lSlug), `Invalid lesson slug ${lSlug} in ${scenario.slug}`).toBe(true);
      }
      for (const csSlug of scenario.relatedCaseStudySlugs) {
        expect(caseStudySlugs.has(csSlug), `Invalid CS slug ${csSlug} in ${scenario.slug}`).toBe(true);
      }

      const baselineValidation = validateArchitecture(scenario.baselineDocument);
      expect(baselineValidation.validForSimulation, `Invalid baseline in ${scenario.slug}`).toBe(true);
      expect(
        baselineValidation.errors,
        `Baseline validation errors in ${scenario.slug}: ${JSON.stringify(baselineValidation.errors)}`,
      ).toHaveLength(0);

      const triad = runChaosWorkflowTriad(
        scenario,
        scenario.recommendedHardening.activeModuleIds,
        scenario.recommendedHardening.leverValues,
      );

      expect(
        triad.comparison.baselineSteadyStatePassed,
        `Baseline steady-state should pass for ${scenario.slug}`,
      ).toBe(true);
      expect(
        triad.baselineReport.recoveryMetrics.firstBreachAtMs,
        `Baseline should have zero breaches for ${scenario.slug}`,
      ).toBeNull();

      expect(
        triad.faultedReport.recoveryMetrics.firstBreachAtMs,
        `Faulted baseline should breach steady-state for ${scenario.slug} (peakErr=${triad.faultedReport.recoveryMetrics.peakErrorRate}, peakP95=${triad.faultedReport.recoveryMetrics.peakP95LatencyMs}, avail=${triad.faultedReport.recoveryMetrics.availabilityDuringIncidentPct})`,
      ).not.toBeNull();

      expect(
        triad.comparison.hardenedSteadyStatePassed,
        `Hardened topology should pass steady-state for ${scenario.slug}. Final error=${triad.hardenedReport.finalSnapshot.metrics.errorRate}, winErr=${triad.hardenedReport.finalSnapshot.metrics.windowErrorRate}, p95=${triad.hardenedReport.finalSnapshot.metrics.p95LatencyMs}, avail=${triad.hardenedReport.recoveryMetrics.availabilityDuringIncidentPct}`,
      ).toBe(true);

      expect(
        triad.hardenedReport.recoveryMetrics.availabilityDuringIncidentPct,
        `Hardened availability should beat or match faulted for ${scenario.slug}`,
      ).toBeGreaterThanOrEqual(
        triad.faultedReport.recoveryMetrics.availabilityDuringIncidentPct,
      );
    }
  });
});
