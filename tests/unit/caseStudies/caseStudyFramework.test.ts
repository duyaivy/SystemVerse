import { describe, it, expect, beforeEach } from "vitest";
import {
  CASE_STUDIES,
  getAdjacentCaseStudies,
  getCaseStudyBySlug,
  validateCaseStudyCollectionIntegrity,
} from "@/content/caseStudies/registry";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { CaseStudyDefinitionSchema } from "@/content/schemas/caseStudy";
import { getDefaultChallengeState } from "@/lib/caseStudies/challengeTransform";
import { estimateModeledMonthlyCost } from "@/lib/caseStudies/costModel";
import {
  evaluateCaseStudyChallenge,
  runCaseStudyComparison,
} from "@/lib/caseStudies/simulator";
import { validateArchitecture } from "@/lib/playground/validator";
import {
  isCaseStudyCompleted,
  useCaseStudyProgressStore,
} from "@/stores/caseStudyProgressStore";

describe("Phase 09 Real-World System Design Case Studies Framework", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useCaseStudyProgressStore.getState().resetAllProgress();
  });

  it("publishes all 12 schema-valid case studies with 1:1 navIndex parity, valid related lessons, and non-company educational disclaimers", () => {
    expect(CASE_STUDIES).toHaveLength(12);
    expect(CASE_STUDIES.map((cs) => cs.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);

    for (const cs of CASE_STUDIES) {
      const parsed = CaseStudyDefinitionSchema.safeParse(cs);
      expect(parsed.success, `Zod parse failed for ${cs.id}`).toBe(true);
      expect(cs.limitations.educationalDisclaimer.vi.length).toBeGreaterThan(20);
      expect(cs.limitations.educationalDisclaimer.en.length).toBeGreaterThan(20);
      expect(cs.alternativeArchitectures.length).toBeGreaterThanOrEqual(1);
      expect(cs.quiz.length).toBeGreaterThanOrEqual(5);
      expect(cs.references.length).toBeGreaterThanOrEqual(3);
      expect(cs.practiceChallenge.verifiedSolutions.length).toBeGreaterThanOrEqual(2);
    }

    const integrity = validateCaseStudyCollectionIntegrity(CASE_STUDIES);
    expect(integrity.errors).toEqual([]);
    expect(integrity.valid).toBe(true);

    expect(CASE_STUDY_NAV_INDEX).toEqual(
      CASE_STUDIES.map((cs) => ({
        id: cs.id,
        number: cs.number,
        slug: cs.slug,
        category: cs.category,
        difficulty: cs.difficulty,
        estimatedMinutes: cs.estimatedMinutes,
        titleVi: cs.title.vi,
        titleEn: cs.title.en,
        subtitleVi: cs.subtitle.vi,
        subtitleEn: cs.subtitle.en,
        tags: cs.tags,
      })),
    );

    const first = getCaseStudyBySlug("url-shortener");
    expect(first?.number).toBe(1);
    const adj = getAdjacentCaseStudies("url-shortener");
    expect(adj.previous).toBeNull();
    expect(adj.next?.slug).toBe("pastebin");
  });

  it("validates every variant architecture (baseline, scaled, alternatives, challenge starter) with zero blocking simulation errors", () => {
    for (const cs of CASE_STUDIES) {
      const variants = [
        cs.baselineArchitecture,
        cs.scaledArchitecture,
        ...cs.alternativeArchitectures,
      ];
      for (const variant of variants) {
        const report = validateArchitecture(variant.document);
        expect(
          report.validForSimulation,
          `${cs.slug} variant ${variant.id} has blocking errors: ${report.errors.map((e) => e.messageEn).join("; ")}`,
        ).toBe(true);
        expect(report.errors).toHaveLength(0);
      }

      const starterReport = validateArchitecture(
        cs.practiceChallenge.starterDocument,
      );
      expect(
        starterReport.validForSimulation,
        `${cs.slug} challenge starter invalid`,
      ).toBe(true);
    }
  });

  it("runs deterministic parallel Comparison Mode across identical traffic & seeds with transparent USD cost assumptions", () => {
    for (const cs of CASE_STUDIES) {
      const opts = {
        seed: cs.defaultSeed,
        durationMs: cs.defaultDurationMs,
        trafficProfile: cs.comparisonTrafficProfile,
        faultRules: cs.failureScenarios[0]?.faults,
      };

      const cmp1 = runCaseStudyComparison(
        cs.baselineArchitecture,
        cs.scaledArchitecture,
        opts,
      );
      const cmp2 = runCaseStudyComparison(
        cs.baselineArchitecture,
        cs.scaledArchitecture,
        opts,
      );

      expect(cmp1.reportA.throughput.completedRps).toBe(
        cmp2.reportA.throughput.completedRps,
      );
      expect(cmp1.reportB.latency.p95LatencyMs).toBe(
        cmp2.reportB.latency.p95LatencyMs,
      );
      expect(cmp1.reportA.queue.peakQueueDepth).toBe(
        cmp2.reportA.queue.peakQueueDepth,
      );
      expect(cmp1.reportB.availability.failureWindowAvailabilityPct).toBe(
        cmp2.reportB.availability.failureWindowAvailabilityPct,
      );

      expect(cmp1.reportA.modeledCost.currency).toBe("USD");
      expect(cmp1.reportA.modeledCost.monthlyUsd).toBeGreaterThan(0);
      expect(cmp1.reportB.modeledCost.monthlyUsd).toBeGreaterThan(0);
      expect(cmp1.reportA.modeledCost.disclaimerEn).toMatch(/NOT live cloud pricing/i);
    }

    const costSample = estimateModeledMonthlyCost(
      CASE_STUDIES[0]!.scaledArchitecture.document,
    );
    expect(costSample.breakdown.length).toBeGreaterThan(0);
  });

  it("enforces deterministic challenge calibration and multi-solution fairness across all 12 case studies (starter fails, >= 2 distinct solutions pass)", () => {
    for (const cs of CASE_STUDIES) {
      const ch = cs.practiceChallenge;
      const defaults = getDefaultChallengeState(ch);

      const starterEval = evaluateCaseStudyChallenge(
        cs,
        defaults.activeModuleIds,
        defaults.leverValues,
      );
      expect(
        starterEval.passed,
        `${cs.slug} starter configuration unexpectedly passed its challenge!`,
      ).toBe(false);

      const seenSignatures = new Set<string>();
      for (const sol of ch.verifiedSolutions) {
        const sig = JSON.stringify({
          m: [...sol.activeModuleIds].sort(),
          l: sol.leverValues,
        });
        seenSignatures.add(sig);

        const mergedLevers = {
          ...defaults.leverValues,
          ...sol.leverValues,
        };
        const solEval = evaluateCaseStudyChallenge(
          cs,
          sol.activeModuleIds,
          mergedLevers,
        );
        expect(
          solEval.passed,
          `${cs.slug} verified solution "${sol.id}" failed: ${solEval.criteriaResults
            .filter((c) => !c.passed)
            .map((c) => `${c.id}(actual=${c.actualDisplay}, target=${c.targetDisplay})`)
            .join(", ")}`,
        ).toBe(true);
      }

      // Ensure solutions represent at least 2 genuinely distinct approaches
      expect(seenSignatures.size).toBeGreaterThanOrEqual(2);
    }
  });

  it("tracks case study completion status (challenge + >= 60% quiz) and persists across store rehydration", () => {
    const store = useCaseStudyProgressStore.getState();
    store.hydrate();
    expect(isCaseStudyCompleted(useCaseStudyProgressStore.getState().studies["cs-01-url-shortener"])).toBe(false);

    store.markCompared("cs-01-url-shortener");
    store.markChallengePassed("cs-01-url-shortener");
    store.submitQuiz("cs-01-url-shortener", 4, 5);

    const entry = useCaseStudyProgressStore.getState().studies["cs-01-url-shortener"];
    expect(entry?.comparedArchitectures).toBe(true);
    expect(entry?.challengePassed).toBe(true);
    expect(isCaseStudyCompleted(entry)).toBe(true);
  });
});
