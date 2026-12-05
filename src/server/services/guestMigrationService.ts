import "server-only";
import { getFundamentalLessonById } from "@/content/learning/registry";
import { LEARNING_SCHEMA_VERSION } from "@/content/schemas/lesson";
import {
  defaultLearningRepository,
  type LearningRepository,
} from "@/server/repositories/learningRepository";
import {
  defaultChallengeRepository,
  type ChallengeRepository,
} from "@/server/repositories/challengeRepository";
import {
  defaultUserRepository,
  type UserRepository,
} from "@/server/repositories/userRepository";
import {
  defaultAchievementService,
  type AchievementService,
} from "@/server/services/achievementService";
import { LearningService } from "@/server/services/learningService";
import type { GuestMigrationSummaryDto } from "@/lib/backendContracts";
import type { GuestMigrationPayload } from "@/server/validation/guestMigration";

export class GuestMigrationService {
  private readonly learningService: LearningService;

  constructor(
    private readonly learningRepo: LearningRepository = defaultLearningRepository,
    private readonly challengeRepo: ChallengeRepository = defaultChallengeRepository,
    private readonly userRepo: UserRepository = defaultUserRepository,
    private readonly achievements: AchievementService = defaultAchievementService,
  ) {
    this.learningService = new LearningService(learningRepo, achievements);
  }

  /**
   * Explicitly merges local guest progress into an authenticated account.
   * Security invariant:
   * - Filters step/experiment IDs against canonical lesson definitions.
   * - Re-grades complete guest quiz answers strictly on the server.
   * - Records guest-claimed challenges strictly as UNVERIFIED (serverVerifiedPass = false).
   */
  async migrateGuestData(
    userId: string,
    payload: GuestMigrationPayload,
  ): Promise<GuestMigrationSummaryDto> {
    let lessonsMerged = 0;
    let quizzesRegraded = 0;
    let challengesRecordedUnverified = 0;
    const newlyUnlocked = new Set<string>();

    for (const entry of payload.lessons) {
      const lesson = getFundamentalLessonById(entry.lessonId);
      if (!lesson) {
        continue;
      }

      const validStepIds = new Set(lesson.guidedSteps.map((s) => s.id));
      const validExpIds = new Set(lesson.experiments.map((e) => e.id));

      const completedStepIds = entry.completedStepIds.filter((id) =>
        validStepIds.has(id),
      );
      const experimentedIds = entry.experimentedIds.filter((id) =>
        validExpIds.has(id),
      );

      await this.learningRepo.upsertProgress({
        userId,
        lessonId: lesson.id,
        lessonSchemaVersion: lesson.schemaVersion ?? LEARNING_SCHEMA_VERSION,
        visited: entry.visited,
        completedStepIds,
        experimentedIds,
      });
      lessonsMerged += 1;

      const hasAllQuizAnswers =
        lesson.quiz.length > 0 &&
        lesson.quiz.every((q) => {
          const chosen = entry.quizSelectedAnswers[q.id];
          return Boolean(chosen && q.options.some((opt) => opt.id === chosen));
        });

      if (hasAllQuizAnswers) {
        await this.learningService.submitQuizAttempt(
          userId,
          {
            lessonId: lesson.id,
            answers: entry.quizSelectedAnswers,
          },
          "GUEST_MIGRATION",
          { skipAchievementEvaluation: true },
        );
        quizzesRegraded += 1;
      }

      if (entry.challengePassed) {
        await this.challengeRepo.recordAttemptAndUpdateProgress({
          userId,
          lessonId: lesson.id,
          challengeKey: lesson.challenge.id,
          lessonSchemaVersion: lesson.schemaVersion,
          submittedConfig: {
            mode: "guest_migration",
            claimedAtIso: entry.updatedAtIso ?? null,
          },
          reportedMetrics: null,
          verifiedMetrics: null,
          verificationStatus: "UNVERIFIED",
          clientClaimedPass: true,
          serverVerifiedPass: false,
          requiresServerVerification: lesson.visualization.kind === "des_topology",
          verificationNotes:
            "Migrated from guest browser storage; unverified until re-run on server DES replay.",
          source: "GUEST_MIGRATION",
        });
        challengesRecordedUnverified += 1;
      }
    }

    let preferencesUpdated = false;
    if (payload.preferences) {
      await this.userRepo.upsertPreferences(userId, payload.preferences);
      preferencesUpdated = true;
    }

    const finalUnlocked = await this.achievements.evaluateAndAwardForUser(
      userId,
      { fromGuestMigration: true },
    );
    for (const code of finalUnlocked) {
      newlyUnlocked.add(code);
    }

    return {
      lessonsMerged,
      quizzesRegraded,
      challengesRecordedUnverified,
      preferencesUpdated,
      unlockedAchievements: Array.from(newlyUnlocked),
    };
  }
}

export const defaultGuestMigrationService = new GuestMigrationService();
