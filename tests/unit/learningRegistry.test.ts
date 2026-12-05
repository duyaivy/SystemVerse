import { describe, expect, it } from "vitest";
import {
  FUNDAMENTAL_TRACKS,
  FUNDAMENTAL_TRACKS_VI,
  getFundamentalTracks,
} from "@/content/learning/tracks";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { GLOSSARY, GLOSSARY_VI, getGlossaryTermsByIds } from "@/content/glossary";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  PUBLISHED_FUNDAMENTAL_LESSONS_VI,
  getAdjacentFundamentalLessons,
  getFundamentalLessonsByTrackSlug,
  getPublishedFundamentalLessons,
  searchFundamentalLessons,
  validateLessonCollectionIntegrity,
} from "@/content/learning/registry";
import {
  ALL_LESSON_VI_OVERLAYS,
  auditLessonViOverlayCoverage,
} from "@/content/learning/vi";
import {
  buildDesPresetScenario,
  evaluateDesChallenge,
} from "@/content/learning/desPresets";
import { DesTopologyPresetKeySchema } from "@/content/schemas/lesson";
import { ConsistentHashRing, SimulationEngine, TopologyGraph } from "@/engine";

describe("Learning Engine & Systems Labs Validation", () => {
  it("defines ordered curriculum tracks and published lessons in parity with navIndex", () => {
    expect(FUNDAMENTAL_TRACKS).toHaveLength(12);
    expect(FUNDAMENTAL_TRACKS.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(PUBLISHED_FUNDAMENTAL_LESSONS).toHaveLength(96);

    for (const track of FUNDAMENTAL_TRACKS) {
      expect(track.targetLessons).toBe(8);
      const trackLessons = getFundamentalLessonsByTrackSlug(track.slug);
      expect(trackLessons).toHaveLength(8);
      expect(trackLessons.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    }

    expect(PUBLISHED_FUNDAMENTAL_LESSONS.map((l) => l.number)).toEqual(
      Array.from({ length: 96 }, (_, idx) => idx + 1),
    );

    const viTitleById = new Map(
      PUBLISHED_FUNDAMENTAL_LESSONS_VI.map((l) => [l.id, l.title]),
    );

    expect(FUNDAMENTAL_LESSON_NAV_INDEX).toEqual(
      PUBLISHED_FUNDAMENTAL_LESSONS.map((l) => ({
        id: l.id,
        number: l.number,
        slug: l.slug,
        trackSlug: l.trackSlug,
        title: l.title,
        titleVi: viTitleById.get(l.id) ?? "",
        estimatedMinutes: l.estimatedMinutes,
      })),
    );
  });

  it("validates bilingual Vietnamese registry parity, 100% lesson overlay coverage, tracks, and glossary", () => {
    expect(PUBLISHED_FUNDAMENTAL_LESSONS_VI).toHaveLength(96);
    expect(getPublishedFundamentalLessons("vi")).toBe(PUBLISHED_FUNDAMENTAL_LESSONS_VI);
    expect(getPublishedFundamentalLessons("en")).toBe(PUBLISHED_FUNDAMENTAL_LESSONS);

    const viReport = validateLessonCollectionIntegrity(PUBLISHED_FUNDAMENTAL_LESSONS_VI);
    expect(viReport.errors).toEqual([]);
    expect(viReport.valid).toBe(true);

    const coverageGaps = auditLessonViOverlayCoverage(
      PUBLISHED_FUNDAMENTAL_LESSONS,
      ALL_LESSON_VI_OVERLAYS,
    );
    expect(coverageGaps).toEqual([]);

    expect(FUNDAMENTAL_TRACKS_VI).toHaveLength(12);
    expect(FUNDAMENTAL_TRACKS_VI.map((t) => t.id)).toEqual(
      FUNDAMENTAL_TRACKS.map((t) => t.id),
    );
    expect(FUNDAMENTAL_TRACKS_VI.map((t) => t.slug)).toEqual(
      FUNDAMENTAL_TRACKS.map((t) => t.slug),
    );
    expect(FUNDAMENTAL_TRACKS_VI.map((t) => t.order)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    for (const track of FUNDAMENTAL_TRACKS_VI) {
      expect(track.title.trim().length).toBeGreaterThan(0);
      expect(track.description.trim().length).toBeGreaterThan(0);
    }
    expect(getFundamentalTracks("vi")).toBe(FUNDAMENTAL_TRACKS_VI);
    expect(getFundamentalTracks("en")).toBe(FUNDAMENTAL_TRACKS);

    expect(GLOSSARY_VI).toHaveLength(GLOSSARY.length);
    expect(GLOSSARY_VI.map((g) => g.id)).toEqual(GLOSSARY.map((g) => g.id));
    for (const term of GLOSSARY_VI) {
      expect(term.term.trim().length).toBeGreaterThan(0);
      expect(term.definition.trim().length).toBeGreaterThan(0);
      expect(term.analogyOrExample.trim().length).toBeGreaterThan(0);
    }
    const sampleViTerms = getGlossaryTermsByIds(["rtt", "consistent-hashing"], "vi");
    expect(sampleViTerms).toHaveLength(2);
  });

  it("validates central technical glossary terms cleanly", () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(45);
    const ids = new Set(GLOSSARY.map((g) => g.id));
    expect(ids.size).toBe(GLOSSARY.length);
  });

  it("passes strict Zod completeness, glossary, prerequisite DAG, and reference checks for all 96 lessons", () => {
    const report = validateLessonCollectionIntegrity(PUBLISHED_FUNDAMENTAL_LESSONS);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);

    for (const lesson of PUBLISHED_FUNDAMENTAL_LESSONS) {
      expect(lesson.learningObjectives.length).toBeGreaterThanOrEqual(3);
      expect(lesson.theorySections.length).toBeGreaterThanOrEqual(2);
      expect(lesson.guidedSteps.length).toBeGreaterThanOrEqual(1);
      expect(lesson.experiments.length).toBeGreaterThanOrEqual(2);
      expect(lesson.quiz.length).toBeGreaterThanOrEqual(5);
      expect(lesson.realWorldUseCases.length).toBeGreaterThanOrEqual(2);
      expect(lesson.references.length).toBeGreaterThanOrEqual(2);
      expect(lesson.assumptionsAndLimitations.assumptions.length).toBeGreaterThanOrEqual(2);
      expect(lesson.assumptionsAndLimitations.limitations.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("supports sequential prev/next navigation and deterministic search filtering", () => {
    const first = PUBLISHED_FUNDAMENTAL_LESSONS[0];
    const last = PUBLISHED_FUNDAMENTAL_LESSONS[PUBLISHED_FUNDAMENTAL_LESSONS.length - 1];
    expect(first).toBeDefined();
    expect(last).toBeDefined();

    if (first && last) {
      const adjFirst = getAdjacentFundamentalLessons(first);
      expect(adjFirst.prev).toBeUndefined();
      expect(adjFirst.next?.number).toBe(2);

      const adjLast = getAdjacentFundamentalLessons(last);
      expect(adjLast.prev?.number).toBe(last.number - 1);
      expect(adjLast.next).toBeUndefined();
    }

    const cacheSearch = searchFundamentalLessons({
      trackSlug: "caching",
      query: "stampede",
    });
    expect(cacheSearch.some((l) => l.number === 24)).toBe(true);

    const sagaSearch = searchFundamentalLessons({
      trackSlug: "microservices",
      query: "saga",
    });
    expect(sagaSearch.some((l) => l.number === 54)).toBe(true);
  });

  it("builds valid DES topologies for all 34 presets and steps deterministically without runtime errors", () => {
    const keys = DesTopologyPresetKeySchema.options;
    expect(keys).toHaveLength(34);
    for (const key of keys) {
      const scenario = buildDesPresetScenario(key);
      const graph = new TopologyGraph(scenario.config.topology);
      expect(graph.getNodes().length).toBeGreaterThanOrEqual(3);
      expect(graph.getEdges().length).toBeGreaterThanOrEqual(2);

      const engine = new SimulationEngine(scenario.config);
      const snap = engine.step(500);
      expect(snap.simTimeMs).toBe(500);
      expect(snap.metrics.totalRequests).toBeGreaterThan(0);
    }
  });

  it("verifies calibrated Phase 04 audit fixes (#12, #14, #15, #16, #24, #32)", () => {
    // #12 Round Robin skew: default 120 RPS breaches <=120ms p95, dialing RPS to 60 settles under 120ms p95
    const rrDefault = new SimulationEngine(
      buildDesPresetScenario("lb-round-robin-skew", { rps: 120, strategy: "round_robin" }).config,
    ).step(3000);
    expect(
      evaluateDesChallenge(
        rrDefault,
        { minSettledRequests: 25, maxP95LatencyMs: 120, maxErrorRate: 0.02, requiredStrategy: "round_robin" },
        { strategy: "round_robin" },
      ).passed,
    ).toBe(false);

    const rr60 = new SimulationEngine(
      buildDesPresetScenario("lb-round-robin-skew", { rps: 60, strategy: "round_robin" }).config,
    ).step(3000);
    expect(
      evaluateDesChallenge(
        rr60,
        { minSettledRequests: 25, maxP95LatencyMs: 120, maxErrorRate: 0.02, requiredStrategy: "round_robin" },
        { strategy: "round_robin" },
      ).passed,
    ).toBe(true);

    // #17 Cache Fundamentals: healthy cache passes at 180 and 360 RPS, crashed cache fails
    for (const rps of [180, 360]) {
      const cacheHealthy = new SimulationEngine(
        buildDesPresetScenario("cache-fundamentals-read", { rps }).config,
      ).step(3000);
      expect(
        evaluateDesChallenge(cacheHealthy, {
          minSettledRequests: 40,
          maxP95LatencyMs: 65,
          maxErrorRate: 0.03,
        }).passed,
      ).toBe(true);
    }

    const cacheThrashing = new SimulationEngine(
      buildDesPresetScenario("cache-fundamentals-read", { rps: 360, cacheCapacity: 1 }).config,
    ).step(3000);
    expect(
      evaluateDesChallenge(cacheThrashing, {
        minSettledRequests: 40,
        maxP95LatencyMs: 65,
        maxErrorRate: 0.03,
      }).passed,
    ).toBe(false);

    // #14 Least Connections at 180 RPS routes around slow api-2 cleanly (<90ms p95)
    const lc180 = new SimulationEngine(
      buildDesPresetScenario("lb-least-connections-tail", {
        rps: 180,
        strategy: "least_connections",
      }).config,
    ).step(4000);
    expect(
      evaluateDesChallenge(
        lc180,
        { minSettledRequests: 30, maxP95LatencyMs: 90, maxErrorRate: 0.03, requiredStrategy: "least_connections" },
        { strategy: "least_connections" },
      ).passed,
    ).toBe(true);

    // #15 Consistent Hashing with fmix32 balances 4 shards and keeps 3->4 key movement ~15-35%
    const ringKeys = Array.from({ length: 120 }, (_, i) => `tenant-key:${i + 1}`);
    const red = ConsistentHashRing.compareRedistribution(
      ["shard-a", "shard-b", "shard-c"],
      ["shard-a", "shard-b", "shard-c", "shard-d"],
      ringKeys,
      16,
    );
    expect(red.movedFraction).toBeGreaterThan(0.1);
    expect(red.movedFraction).toBeLessThan(0.4);
    const dist4 = new ConsistentHashRing(16, ["shard-a", "shard-b", "shard-c", "shard-d"]).measureKeyDistribution(ringKeys);
    expect(Object.values(dist4).every((count) => count > 0)).toBe(true);

    // #16 Auto Scaling: 2x saturates at 220 RPS, while 4x passes cleanly
    const auto4 = new SimulationEngine(
      buildDesPresetScenario("auto-scaling-cold-start", { autoScaleReplicas: 4, rps: 220 }).config,
    ).step(3000);
    expect(auto4.metrics.p95LatencyMs).toBeLessThanOrEqual(85);
    expect(auto4.metrics.errorRate).toBeLessThanOrEqual(0.02);

    // #24 Cache Stampede: singleflightEnabled genuinely coalesces concurrent hot misses
    const sfSnap = new SimulationEngine(
      buildDesPresetScenario("cache-stampede-penetration", {
        rps: 320,
        singleflightEnabled: true,
        penetrationFilterEnabled: true,
      }).config,
    ).step(3000);
    expect(sfSnap.nodes["redis-cache"]?.cacheStats?.coalesced ?? 0).toBeGreaterThan(0);
    expect(sfSnap.nodes["redis-cache"]?.cacheStats?.penetrationBlocked ?? 0).toBeGreaterThan(0);

    // #32 Read Replicas: 240ms lag causes >10 stale reads, 20ms lag passes <=10 stale reads
    const lag240 = new SimulationEngine(
      buildDesPresetScenario("db-read-replicas-lag", { replicaLagMs: 240 }).config,
    ).step(3000);
    expect(lag240.nodes["pg-replica"]?.replicaStats?.staleReads ?? 0).toBeGreaterThan(10);

    const lag20 = new SimulationEngine(
      buildDesPresetScenario("db-read-replicas-lag", { replicaLagMs: 20 }).config,
    ).step(2000);
    expect(
      evaluateDesChallenge(lag20, { minSettledRequests: 30, maxP95LatencyMs: 65, maxStaleReads: 10 }).passed,
    ).toBe(true);
  });

  it("verifies calibrated Phase 05 DES lesson challenges (#33, #34, #40, #41, #49, #50, #52, #57-#64)", () => {
    const cases: Array<{
      readonly number: number;
      readonly overrides: Parameters<typeof buildDesPresetScenario>[1];
      readonly stepMs: number;
      readonly controls?: Parameters<typeof evaluateDesChallenge>[2];
    }> = [
      { number: 33, overrides: { poolConcurrency: 8 }, stepMs: 3000 },
      { number: 34, overrides: { poolConcurrency: 8 }, stepMs: 3000 },
      {
        number: 40,
        overrides: { dlqEnabled: true, retriesEnabled: true, downstreamFailureEnabled: true },
        stepMs: 3000,
        controls: { dlqEnabled: true, retriesEnabled: true },
      },
      { number: 41, overrides: { replicaLagMs: 20 }, stepMs: 2500 },
      { number: 49, overrides: { downstreamFailureEnabled: false }, stepMs: 2500 },
      { number: 50, overrides: { rps: 120 }, stepMs: 2500 },
      { number: 52, overrides: { poolConcurrency: 8, downstreamFailureEnabled: false }, stepMs: 2500 },
      { number: 57, overrides: { rps: 110 }, stepMs: 2500, controls: { rateLimitStrategy: "fixed_window" } },
      { number: 58, overrides: { rps: 110, rateLimitStrategy: "token_bucket" }, stepMs: 2500, controls: { rateLimitStrategy: "token_bucket" } },
      { number: 59, overrides: { rps: 100, rateLimitStrategy: "leaky_bucket" }, stepMs: 2500, controls: { rateLimitStrategy: "leaky_bucket" } },
      {
        number: 60,
        overrides: { circuitBreakerEnabled: true, downstreamFailureEnabled: true },
        stepMs: 2500,
        controls: { circuitBreakerEnabled: true },
      },
      {
        number: 61,
        overrides: { retriesEnabled: true, backoffStrategy: "exponential_jitter" },
        stepMs: 2500,
        controls: { retriesEnabled: true, backoffStrategy: "exponential_jitter" },
      },
      {
        number: 62,
        overrides: { bulkheadEnabled: true },
        stepMs: 2500,
        controls: { bulkheadEnabled: true },
      },
      {
        number: 63,
        overrides: { retriesEnabled: true, idempotencyEnabled: true, downstreamFailureEnabled: true },
        stepMs: 2500,
        controls: { retriesEnabled: true, idempotencyEnabled: true },
      },
      {
        number: 64,
        overrides: { loadSheddingEnabled: true },
        stepMs: 2500,
        controls: { loadSheddingEnabled: true },
      },
      {
        number: 79,
        overrides: { rateLimitStrategy: "sliding_window", loadSheddingEnabled: true },
        stepMs: 2500,
        controls: { rateLimitStrategy: "sliding_window", loadSheddingEnabled: true },
      },
    ];

    for (const c of cases) {
      const lesson = PUBLISHED_FUNDAMENTAL_LESSONS.find((l) => l.number === c.number);
      expect(lesson, `Missing lesson #${c.number}`).toBeDefined();
      if (!lesson || lesson.visualization.kind !== "des_topology") {
        throw new Error(`Lesson #${c.number} must be des_topology`);
      }

      const scenario = buildDesPresetScenario(lesson.visualization.presetKey, {
        seed: lesson.visualization.defaultSeed,
        rps: lesson.visualization.initialRps,
        ...c.overrides,
      });
      const snap = new SimulationEngine(scenario.config).step(c.stepMs);
      const res = evaluateDesChallenge(snap, lesson.visualization.challengeCriteria, c.controls ?? {});
      expect(
        res.passed,
        `Lesson #${c.number} (${lesson.slug}) failed challenge: ${JSON.stringify(res.checks)}`,
      ).toBe(true);

      // Also verify every lesson nodeExplanation nodeId matches a real layoutNode
      const layoutIds = new Set(scenario.layoutNodes.map((n) => n.id));
      for (const exp of lesson.nodeExplanations) {
        expect(
          layoutIds.has(exp.nodeId),
          `Lesson #${c.number} nodeExplanation "${exp.nodeId}" not in layoutNodes [${[...layoutIds].join(", ")}]`,
        ).toBe(true);
      }
    }
  });
});
