import { describe, expect, it } from "vitest";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "@/content/interview/navIndex";
import { INTERVIEW_EXERCISES } from "@/content/interview/registry";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import {
  INTERVIEW_RUBRIC_CATEGORIES,
  InterviewExerciseSchema,
} from "@/content/schemas/interview";
import {
  computeCapacityEstimate,
  evaluateCapacityEstimate,
} from "@/lib/interview/capacity";
import { evaluateInterviewSubmission } from "@/lib/interview/rubric";
import {
  createInterviewTimer,
  formatInterviewTimerDisplay,
  isInterviewTimerWarning,
  pauseInterviewTimer,
  resetInterviewTimer,
  setInterviewTimerMode,
  startInterviewTimer,
  tickInterviewTimer,
} from "@/lib/interview/timer";
import {
  InterviewTutorConsentError,
  OfflineDeterministicGuideAdapter,
  createDefaultInterviewTutorRegistry,
  type InterviewTutorAdapter,
} from "@/lib/interview/tutorInterface";
import { validateArchitecture } from "@/lib/playground/validator";

describe("Phase 10 System Design Interview Mode Framework & 20 Exercises", () => {
  it("validates all 20 interview exercises against schema, navIndex parity, difficulty coverage, and model solution DES calibration", () => {
    expect(INTERVIEW_EXERCISES).toHaveLength(20);
    expect(INTERVIEW_EXERCISE_NAV_INDEX).toHaveLength(20);

    const difficulties = new Set<string>();
    const lessonSlugs = new Set(FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => l.slug));
    const caseStudySlugs = new Set(CASE_STUDY_NAV_INDEX.map((c) => c.slug));

    for (let i = 0; i < INTERVIEW_EXERCISES.length; i += 1) {
      const ex = INTERVIEW_EXERCISES[i]!;
      const nav = INTERVIEW_EXERCISE_NAV_INDEX[i]!;

      const parsed = InterviewExerciseSchema.safeParse(ex);
      expect(
        parsed.success,
        `Schema check failed for ${ex.slug}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues.slice(0, 3))}`,
      ).toBe(true);

      expect(nav.id).toBe(ex.id);
      expect(nav.number).toBe(ex.number);
      expect(nav.slug).toBe(ex.slug);
      expect(nav.titleVi).toBe(ex.title.vi);
      expect(nav.titleEn).toBe(ex.title.en);

      difficulties.add(ex.difficulty);

      if (ex.sourceCaseStudySlug) {
        expect(caseStudySlugs.has(ex.sourceCaseStudySlug)).toBe(true);
      }
      for (const lSlug of ex.relatedLessonSlugs) {
        expect(
          lessonSlugs.has(lSlug),
          `Invalid lesson slug ${lSlug} in ${ex.slug}`,
        ).toBe(true);
      }

      expect(ex.alternativeSolutions.length).toBeGreaterThanOrEqual(2);

      const starterValidation = validateArchitecture(
        ex.architectureSpec.starterDocument,
      );
      expect(
        starterValidation.validForSimulation,
        `Starter doc invalid in ${ex.slug}: ${JSON.stringify(starterValidation.errors)}`,
      ).toBe(true);

      const modelValidation = validateArchitecture(ex.modelSolution.document);
      expect(
        modelValidation.validForSimulation,
        `Model solution invalid in ${ex.slug}: ${JSON.stringify(modelValidation.errors)}`,
      ).toBe(true);

      // Verify a complete strong submission with modelSolution.document passes high rubric threshold
      const strongEval = evaluateInterviewSubmission(ex, {
        askedClarificationIds: ex.clarificationQuestions
          .filter((q) => q.isKeyClarification)
          .map((q) => q.id),
        selectedFunctionalIds: ex.requirementOptions.functional
          .filter((r) => r.isCore)
          .map((r) => r.id),
        selectedNonFunctionalIds: ex.requirementOptions.nonFunctional
          .filter((r) => r.isCore)
          .map((r) => r.id),
        capacityInputs: ex.capacitySpec.defaultInputs,
        architectureDocument: ex.modelSolution.document,
        apiEndpoints: ex.apiAndDataSpec.referenceEndpoints.map((ep) => ({
          id: ep.id,
          method: ep.method,
          path: ep.path,
          requestSummary: ep.requestSummary,
          responseSummary: ep.responseSummary,
          idempotencyOrAuthNote: ep.idempotencyOrAuthNote.en,
        })),
        dataEntities: ex.apiAndDataSpec.referenceEntities.map((dm) => ({
          id: dm.id,
          name: dm.name,
          storageEngine: dm.storageEngine,
          partitionOrIndexKey: dm.partitionOrIndexKey,
          fieldsSummary: dm.fields.map((f) => f.name).join(", "),
        })),
        tradeOffSelections: Object.fromEntries(
          ex.tradeOffQuestions.map((q) => [q.id, q.correctOptionId]),
        ),
        selfReviewCheckedIds: ex.selfReviewChecklists.map((c) => c.id),
      });

      expect(
        strongEval.automatedScorePct,
        `Model solution automated score too low for ${ex.slug}: failed=${JSON.stringify(
          strongEval.categories
            .flatMap((c) => c.checks)
            .filter((ch) => !ch.passed),
        )}`,
      ).toBeGreaterThanOrEqual(85);
    }

    expect(difficulties.has("beginner")).toBe(true);
    expect(difficulties.has("intermediate")).toBe(true);
    expect(difficulties.has("advanced")).toBe(true);
  });

  it("handles optional interview timer modes, countdown ticking, warning threshold, pause, expiration, and reset", () => {
    let state = createInterviewTimer({ mode: "off", durationMinutes: 35 });
    expect(state.mode).toBe("off");
    expect(state.status).toBe("idle");

    state = setInterviewTimerMode(state, "countdown", 10);
    expect(state.mode).toBe("countdown");
    expect(state.remainingMs).toBe(600_000);

    state = startInterviewTimer(state);
    expect(state.status).toBe("running");

    // Tick 6 minutes -> 4 minutes remaining -> warning true
    state = tickInterviewTimer(state, 360_000);
    expect(state.remainingMs).toBe(240_000);
    expect(isInterviewTimerWarning(state)).toBe(true);
    expect(formatInterviewTimerDisplay(state.remainingMs)).toBe("04:00");

    // Pause stops ticking
    state = pauseInterviewTimer(state);
    expect(state.status).toBe("paused");
    const paused = tickInterviewTimer(state, 60_000);
    expect(paused.remainingMs).toBe(240_000);

    // Resume and expire cleanly at 00:00
    state = startInterviewTimer(paused);
    state = tickInterviewTimer(state, 300_000);
    expect(state.status).toBe("expired");
    expect(state.remainingMs).toBe(0);
    expect(formatInterviewTimerDisplay(state.remainingMs)).toBe("00:00");

    state = resetInterviewTimer(state);
    expect(state.status).toBe("idle");
    expect(state.remainingMs).toBe(600_000);
  });

  it("computes deterministic capacity estimates and evaluates reference order-of-magnitude bounds", () => {
    const ex = INTERVIEW_EXERCISES[0]!;
    const computed = computeCapacityEstimate(ex.capacitySpec.defaultInputs);
    expect(computed.readQps).toBeGreaterThan(0);
    expect(computed.peakQps).toBeGreaterThan(computed.averageQps);
    expect(computed.retentionStorageGb).toBeGreaterThan(0);

    const okEval = evaluateCapacityEstimate(
      ex.capacitySpec.defaultInputs,
      ex.capacitySpec,
    );
    expect(okEval.allWithinReferenceBounds).toBe(true);
    expect(okEval.passedCount).toBe(6);

    const wayOffEval = evaluateCapacityEstimate(
      { ...ex.capacitySpec.defaultInputs, dau: 500 },
      ex.capacitySpec,
    );
    expect(wayOffEval.allWithinReferenceBounds).toBe(false);
    expect(wayOffEval.passedCount).toBeLessThan(6);
  });

  it("evaluates all 8 rubric categories objectively and NEVER auto-grades free-text reasoning", () => {
    const ex = INTERVIEW_EXERCISES[0]!;

    const baseSubmission = {
      askedClarificationIds: [],
      selectedFunctionalIds: [],
      selectedNonFunctionalIds: [],
      requirementsNotes: "",
      capacityInputs: { ...ex.capacitySpec.defaultInputs, dau: 100 },
      architectureDocument: ex.architectureSpec.starterDocument,
      apiEndpoints: [],
      dataEntities: [],
      tradeOffSelections: {},
      tradeOffNotes: {},
      selfReviewCheckedIds: [],
    };

    const withLongFreeText = {
      ...baseSubmission,
      requirementsNotes:
        "Very detailed impressive essay about microservices, horizontal scaling, Paxos, Raft, CAP theorem, and eventual consistency.",
      tradeOffNotes: Object.fromEntries(
        ex.tradeOffQuestions.map((q) => [
          q.id,
          "Comprehensive architectural reasoning comparing latency, throughput, durability, and operational complexity.",
        ]),
      ),
    };

    const evalEmpty = evaluateInterviewSubmission(ex, baseSubmission);
    const evalEssay = evaluateInterviewSubmission(ex, withLongFreeText);

    expect(evalEmpty.freeTextAutoGraded).toBe(false);
    expect(evalEmpty.categories.map((c) => c.category)).toEqual(
      INTERVIEW_RUBRIC_CATEGORIES,
    );
    expect(evalEssay.automatedScorePct).toBe(evalEmpty.automatedScorePct);
    expect(evalEssay.automatedPassedChecks).toBe(evalEmpty.automatedPassedChecks);

    for (const cat of evalEmpty.categories) {
      expect(cat.selfReview.evaluationMode).toBe("self_review");
      expect(cat.selfReview.freeTextNotAutoGraded).toBe(true);
    }
  });

  it("provides an offline deterministic tutor guide and blocks external LLM transmission without explicit user consent", async () => {
    const ex = INTERVIEW_EXERCISES[0]!;
    const registry = createDefaultInterviewTutorRegistry();

    const initial = OfflineDeterministicGuideAdapter.getInitialPrompt(ex, "vi");
    expect(initial.mode).toBe("offline_static");
    expect(initial.suggestedFollowUps.length).toBeGreaterThan(0);

    const turn = await registry.invokeTurn(OfflineDeterministicGuideAdapter.id, {
      exercise: ex,
      locale: "en",
      activeTab: "capacity",
      userConsentGranted: false,
    });
    expect(turn.mode).toBe("offline_static");
    expect(OfflineDeterministicGuideAdapter.capabilities.evaluatesFreeText).toBe(false);

    const mockFutureExternalAdapter: InterviewTutorAdapter = {
      id: "future-llm-adapter",
      displayName: "Future External LLM",
      mode: "external_llm_opt_in",
      capabilities: {
        evaluatesFreeText: true,
        supportsAdaptiveFollowUp: true,
        requiresNetwork: true,
        requiresUserConsent: true,
      },
      getInitialPrompt: (e, loc) => OfflineDeterministicGuideAdapter.getInitialPrompt(e, loc),
      respondToTurn: async (req) => ({
        mode: "external_llm_opt_in",
        adapterId: "future-llm-adapter",
        message: `Mocked reply for ${req.exercise.slug}`,
        suggestedFollowUps: [],
        disclaimer: "Opt-in",
      }),
    };

    registry.register(mockFutureExternalAdapter);

    await expect(
      registry.invokeTurn("future-llm-adapter", {
        exercise: ex,
        locale: "en",
        activeTab: "architecture",
        userConsentGranted: false,
      }),
    ).rejects.toThrow(InterviewTutorConsentError);

    const allowed = await registry.invokeTurn("future-llm-adapter", {
      exercise: ex,
      locale: "en",
      activeTab: "architecture",
      userConsentGranted: true,
    });
    expect(allowed.mode).toBe("external_llm_opt_in");
  });
});
