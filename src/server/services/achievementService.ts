import "server-only";
import {
  defaultAchievementRepository,
  type AchievementRepository,
} from "@/server/repositories/achievementRepository";
import type { AchievementDto } from "@/lib/backendContracts";

export interface AchievementContextFlags {
  readonly fromGuestMigration?: boolean;
}

export class AchievementService {
  constructor(
    private readonly repo: AchievementRepository = defaultAchievementRepository,
  ) {}

  async listUserAchievements(userId: string): Promise<AchievementDto[]> {
    return this.repo.listForUser(userId);
  }

  /**
   * Evaluates authoritative database records and awards any newly earned achievements.
   * Never accepts client-asserted achievement unlocks.
   */
  async evaluateAndAwardForUser(
    userId: string,
    flags: AchievementContextFlags = {},
  ): Promise<string[]> {
    const stats = await this.repo.getStatsForUser(userId);
    const eligibleCodes: string[] = [];
    const evidence: Record<string, unknown> = {};

    if (stats.visitedLessonsCount >= 1) {
      eligibleCodes.push("first_lesson_visited");
      evidence.first_lesson_visited = {
        visitedLessonsCount: stats.visitedLessonsCount,
      };
    }

    if (stats.passedQuizzesDistinctCount >= 1) {
      eligibleCodes.push("first_quiz_passed");
      evidence.first_quiz_passed = {
        passedQuizzesDistinctCount: stats.passedQuizzesDistinctCount,
      };
    }

    if (stats.passedQuizzesDistinctCount >= 5) {
      eligibleCodes.push("five_quizzes_passed");
      evidence.five_quizzes_passed = {
        passedQuizzesDistinctCount: stats.passedQuizzesDistinctCount,
      };
    }

    if (stats.verifiedChallengeCount >= 1) {
      eligibleCodes.push("verified_challenge_solver");
      evidence.verified_challenge_solver = {
        verifiedChallengeCount: stats.verifiedChallengeCount,
      };
    }

    if (stats.savedArchitecturesCount >= 1) {
      eligibleCodes.push("architect_creator");
      evidence.architect_creator = {
        savedArchitecturesCount: stats.savedArchitecturesCount,
      };
    }

    if (stats.activeSharesCount >= 1) {
      eligibleCodes.push("architect_sharer");
      evidence.architect_sharer = {
        activeSharesCount: stats.activeSharesCount,
      };
    }

    if (flags.fromGuestMigration || stats.guestMigratedQuizCount >= 1) {
      eligibleCodes.push("guest_migrator");
      evidence.guest_migrator = {
        guestMigratedQuizCount: stats.guestMigratedQuizCount,
        fromGuestMigration: Boolean(flags.fromGuestMigration),
      };
    }

    return this.repo.unlockAchievements(userId, eligibleCodes, evidence);
  }
}

export const defaultAchievementService = new AchievementService();
