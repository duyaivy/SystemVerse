import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { PUBLISHED_FUNDAMENTAL_LESSONS } from "@/content/learning/registry";
import { AccountService } from "@/server/services/accountService";
import { AchievementService } from "@/server/services/achievementService";
import { ArchitectureService } from "@/server/services/architectureService";
import { ChallengeService } from "@/server/services/challengeService";
import { GuestMigrationService } from "@/server/services/guestMigrationService";
import { LearningService } from "@/server/services/learningService";
import {
  InMemoryAchievementRepository,
  InMemoryArchitectureRepository,
  InMemoryBackendState,
  InMemoryChallengeRepository,
  InMemoryLearningRepository,
  InMemoryUserRepository,
} from "./inMemoryRepos";

function setupServices() {
  const state = new InMemoryBackendState();
  const userRepo = new InMemoryUserRepository(state);
  const learningRepo = new InMemoryLearningRepository(state);
  const challengeRepo = new InMemoryChallengeRepository(state);
  const archRepo = new InMemoryArchitectureRepository(state);
  const achRepo = new InMemoryAchievementRepository(state);

  const achievementService = new AchievementService(achRepo);
  const accountService = new AccountService(userRepo);
  const learningService = new LearningService(learningRepo, achievementService);
  const challengeService = new ChallengeService(challengeRepo, achievementService);
  const architectureService = new ArchitectureService(archRepo, achievementService);
  const guestMigrationService = new GuestMigrationService(
    learningRepo,
    challengeRepo,
    userRepo,
    achievementService,
  );

  return {
    state,
    accountService,
    achievementService,
    learningService,
    challengeService,
    architectureService,
    guestMigrationService,
  };
}

describe("Phase 07 Domain Services CRUD, Server Verification & Guest Migration", () => {
  it("grades quizzes strictly on the server, preserves monotonic best score, and unlocks achievements", async () => {
    const { state, learningService, achievementService } = setupServices();
    state.seedUser({
      id: "user-1",
      name: "Duy",
      email: "duy@example.com",
      image: null,
      role: "LEARNER",
    });

    const lesson = PUBLISHED_FUNDAMENTAL_LESSONS.find(
      (l) => l.quiz.length >= 5,
    )!;
    expect(lesson).toBeDefined();

    // First attempt: all wrong
    const wrongAnswers: Record<string, string> = {};
    for (const q of lesson.quiz) {
      const wrongOpt = q.options.find((o) => o.id !== q.correctOptionId)!;
      wrongAnswers[q.id] = wrongOpt.id;
    }

    const failRes = await learningService.submitQuizAttempt("user-1", {
      lessonId: lesson.id,
      answers: wrongAnswers,
    });
    expect(failRes.attempt.score).toBe(0);
    expect(failRes.attempt.passed).toBe(false);
    expect(failRes.progress.bestQuizScore).toBe(0);

    // Second attempt: all right -> unlocks first_lesson_visited & first_quiz_passed
    const correctAnswers: Record<string, string> = {};
    for (const q of lesson.quiz) {
      correctAnswers[q.id] = q.correctOptionId;
    }

    const passRes = await learningService.submitQuizAttempt("user-1", {
      lessonId: lesson.id,
      answers: correctAnswers,
    });
    expect(passRes.attempt.score).toBe(lesson.quiz.length);
    expect(passRes.attempt.passed).toBe(true);
    expect(passRes.progress.bestQuizScore).toBe(lesson.quiz.length);
    expect(passRes.unlockedAchievements).toContain("first_quiz_passed");

    // Subsequent lower score does not downgrade bestQuizScore
    const thirdRes = await learningService.submitQuizAttempt("user-1", {
      lessonId: lesson.id,
      answers: wrongAnswers,
    });
    expect(thirdRes.attempt.score).toBe(0);
    expect(thirdRes.progress.bestQuizScore).toBe(lesson.quiz.length);

    const achs = await achievementService.listUserAchievements("user-1");
    expect(
      achs.find((a) => a.code === "first_quiz_passed")?.unlockedAtIso,
    ).not.toBeNull();
  });

  it("verifies DES challenges via deterministic server replay and flags unverified telemetry", async () => {
    const { state, challengeService, learningService } = setupServices();
    state.seedUser({
      id: "user-1",
      name: "Duy",
      email: "duy@example.com",
      image: null,
      role: "LEARNER",
    });

    // Pick a DES topology lesson (client-server-baseline)
    const desLesson = PUBLISHED_FUNDAMENTAL_LESSONS.find(
      (l) =>
        l.visualization.kind === "des_topology" &&
        l.visualization.presetKey === "client-server-baseline",
    )!;
    expect(desLesson).toBeDefined();

    // Unverified client-reported attempt even if clientClaimedPass=true
    const unverifiedRes = await challengeService.submitChallengeAttempt("user-1", {
      lessonId: desLesson.id,
      mode: "client_reported",
      reportedMetrics: { p95LatencyMs: 5 },
      clientClaimedPass: true,
    });
    expect(unverifiedRes.attempt.verificationStatus).toBe("UNVERIFIED");
    expect(unverifiedRes.attempt.serverVerifiedPass).toBe(false);

    let progressList = await learningService.listUserProgress("user-1");
    expect(progressList[0]?.challengeVerified).toBe(false);

    // Server deterministic DES replay with higher concurrency & moderate RPS
    const replayRes = await challengeService.submitChallengeAttempt("user-1", {
      lessonId: desLesson.id,
      mode: "des_replay",
      desReplay: {
        seed: 4201,
        durationMs: 3000,
        overrides: {
          rps: 40,
          poolConcurrency: 8,
        },
      },
      clientClaimedPass: true,
    });
    expect(replayRes.attempt.verificationStatus).toBe("VERIFIED_PASS");
    expect(replayRes.attempt.serverVerifiedPass).toBe(true);
    expect(replayRes.attempt.verifiedMetrics).not.toBeNull();
    expect(replayRes.unlockedAchievements).toContain("verified_challenge_solver");

    progressList = await learningService.listUserProgress("user-1");
    expect(progressList[0]?.challengeVerified).toBe(true);
  });

  it("supports architecture CRUD, immutable version history, non-destructive restore, and account deletion cascade", async () => {
    const { state, architectureService, accountService } = setupServices();
    state.seedUser({
      id: "user-1",
      name: "Duy",
      email: "duy@example.com",
      image: null,
      role: "LEARNER",
    });

    const docV1 = {
      schemaVersion: 1 as const,
      nodes: [
        { id: "c1", kind: "client" as const, label: "Web Client" },
        { id: "s1", kind: "app_server" as const, label: "API v1" },
      ],
      connections: [{ id: "e1", sourceId: "c1", targetId: "s1", baseLatencyMs: 5 }],
    };

    const docV2 = {
      schemaVersion: 1 as const,
      nodes: [
        { id: "c1", kind: "client" as const, label: "Web Client" },
        { id: "s1", kind: "app_server" as const, label: "API v2" },
        { id: "d1", kind: "database" as const, label: "Postgres" },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "s1", baseLatencyMs: 5 },
        { id: "e2", sourceId: "s1", targetId: "d1", baseLatencyMs: 4 },
      ],
    };

    const created = await architectureService.createArchitecture("user-1", {
      title: "Core Backend",
      description: "Initial",
      category: "backend",
      visibility: "PRIVATE",
      changeSummary: "Initial v1",
      document: docV1,
    });
    expect(created.architecture.currentVersion).toBe(1);
    expect(created.unlockedAchievements).toContain("architect_creator");

    const updated = await architectureService.updateArchitecture(
      "user-1",
      created.architecture.id,
      {
        changeSummary: "Added Postgres",
        document: docV2,
      },
    );
    expect(updated.currentVersion).toBe(2);

    const restored = await architectureService.restoreVersion(
      "user-1",
      created.architecture.id,
      1,
    );
    expect(restored.currentVersion).toBe(3);
    expect(restored.latestDocument.nodes).toHaveLength(2);

    const versions = await architectureService.listVersions(
      "user-1",
      created.architecture.id,
    );
    expect(versions).toHaveLength(3);

    // Account deletion cascades cleanly
    await accountService.deleteAccount("user-1", {
      confirmDelete: "DELETE_MY_ACCOUNT",
    });
    expect(state.users.has("user-1")).toBe(false);
    expect(state.architectures.size).toBe(0);
    expect(state.versions.size).toBe(0);
  });

  it("merges guest progress explicitly, re-grades guest quizzes, and marks guest challenges UNVERIFIED", async () => {
    const { state, guestMigrationService, learningService, challengeService } =
      setupServices();
    state.seedUser({
      id: "user-guest-turned-auth",
      name: "Migrating User",
      email: "migrator@example.com",
      image: null,
      role: "LEARNER",
    });

    const lesson = PUBLISHED_FUNDAMENTAL_LESSONS[0]!;
    const answers: Record<string, string> = {};
    for (const q of lesson.quiz) {
      answers[q.id] = q.correctOptionId;
    }

    const summary = await guestMigrationService.migrateGuestData(
      "user-guest-turned-auth",
      {
        schemaVersion: 1,
        lessons: [
          {
            lessonId: lesson.id,
            visited: true,
            completedStepIds: [lesson.guidedSteps[0]!.id, "spoofed-step-id"],
            experimentedIds: [lesson.experiments[0]!.id],
            challengePassed: true,
            quizSelectedAnswers: answers,
          },
        ],
        preferences: {
          locale: "en",
          theme: "light",
        },
      },
    );

    expect(summary.lessonsMerged).toBe(1);
    expect(summary.quizzesRegraded).toBe(1);
    expect(summary.challengesRecordedUnverified).toBe(1);
    expect(summary.preferencesUpdated).toBe(true);
    expect(summary.unlockedAchievements).toContain("guest_migrator");
    expect(summary.unlockedAchievements).toContain("first_quiz_passed");
    expect(summary.unlockedAchievements).not.toContain("verified_challenge_solver");

    const progress = await learningService.listUserProgress("user-guest-turned-auth");
    expect(progress[0]?.completedStepIds).toEqual([lesson.guidedSteps[0]!.id]);
    expect(progress[0]?.challengeVerified).toBe(false);
    expect(progress[0]?.bestQuizScore).toBe(lesson.quiz.length);

    const challenges = await challengeService.listUserChallengeAttempts(
      "user-guest-turned-auth",
    );
    expect(challenges[0]?.verificationStatus).toBe("UNVERIFIED");
    expect(challenges[0]?.source).toBe("GUEST_MIGRATION");
  });
});
