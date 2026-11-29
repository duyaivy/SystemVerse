import { describe, expect, it } from "vitest";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { GLOSSARY } from "@/content/glossary";
import {
  PUBLISHED_FUNDAMENTAL_LESSONS,
  getAdjacentFundamentalLessons,
  getFundamentalLessonsByTrackSlug,
  searchFundamentalLessons,
  validateLessonCollectionIntegrity,
} from "@/content/learning/registry";
import {
  buildDesPresetScenario,
  evaluateDesChallenge,
} from "@/content/learning/desPresets";
import { DesTopologyPresetKeySchema } from "@/content/schemas/lesson";
import { ConsistentHashRing, SimulationEngine, TopologyGraph } from "@/engine";

describe("Learning Engine & 32 Fundamental Lessons Validation", () => {
  it("defines 4 ordered fundamental tracks with 8 published lessons each (32 total)", () => {
    expect(FUNDAMENTAL_TRACKS).toHaveLength(4);
    expect(FUNDAMENTAL_TRACKS.map((t) => t.order)).toEqual([1, 2, 3, 4]);
    expect(PUBLISHED_FUNDAMENTAL_LESSONS).toHaveLength(32);

    for (const track of FUNDAMENTAL_TRACKS) {
      expect(track.targetLessons).toBe(8);
      const trackLessons = getFundamentalLessonsByTrackSlug(track.slug);
      expect(trackLessons).toHaveLength(8);
      expect(trackLessons.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    }

    expect(PUBLISHED_FUNDAMENTAL_LESSONS.map((l) => l.number)).toEqual(
      Array.from({ length: 32 }, (_, idx) => idx + 1),
    );

    expect(FUNDAMENTAL_LESSON_NAV_INDEX).toEqual(
      PUBLISHED_FUNDAMENTAL_LESSONS.map((l) => ({
        id: l.id,
        number: l.number,
        slug: l.slug,
        trackSlug: l.trackSlug,
        title: l.title,
        estimatedMinutes: l.estimatedMinutes,
      })),
    );
  });

  it("validates central technical glossary terms cleanly", () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(20);
    const ids = new Set(GLOSSARY.map((g) => g.id));
    expect(ids.size).toBe(GLOSSARY.length);
  });

  it("passes strict Zod completeness, glossary, prerequisite DAG, and reference checks for all 32 lessons", () => {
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
    const last = PUBLISHED_FUNDAMENTAL_LESSONS[31];
    expect(first).toBeDefined();
    expect(last).toBeDefined();

    if (first && last) {
      const adjFirst = getAdjacentFundamentalLessons(first);
      expect(adjFirst.prev).toBeUndefined();
      expect(adjFirst.next?.number).toBe(2);

      const adjLast = getAdjacentFundamentalLessons(last);
      expect(adjLast.prev?.number).toBe(31);
      expect(adjLast.next).toBeUndefined();
    }

    const cacheSearch = searchFundamentalLessons({
      trackSlug: "caching",
      query: "stampede",
    });
    expect(cacheSearch.some((l) => l.number === 24)).toBe(true);
  });

  it("builds valid DES topologies for all 18 presets and steps deterministically without runtime errors", () => {
    const keys = DesTopologyPresetKeySchema.options;
    expect(keys).toHaveLength(18);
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
    // #12 Round Robin skew: dialing RPS to 60 settles under 120ms p95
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
});
