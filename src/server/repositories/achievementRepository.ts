import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrismaClient } from "@/server/db";
import { ACHIEVEMENT_CATALOG } from "@/server/achievements/catalog";
import type { AchievementDto } from "@/lib/backendContracts";

export interface AchievementStatsSnapshot {
  readonly visitedLessonsCount: number;
  readonly passedQuizzesDistinctCount: number;
  readonly verifiedChallengeCount: number;
  readonly savedArchitecturesCount: number;
  readonly activeSharesCount: number;
  readonly guestMigratedQuizCount: number;
}

export interface AchievementRepository {
  ensureCatalogSynced(): Promise<void>;
  listForUser(userId: string): Promise<AchievementDto[]>;
  getStatsForUser(userId: string): Promise<AchievementStatsSnapshot>;
  unlockAchievements(
    userId: string,
    codes: ReadonlyArray<string>,
    evidenceByCode?: Readonly<Record<string, unknown>>,
  ): Promise<string[]>;
}

export class PrismaAchievementRepository implements AchievementRepository {
  private static catalogSyncPromise: Promise<void> | null = null;

  constructor(private readonly getDb: () => PrismaClient = getPrismaClient) {}

  async ensureCatalogSynced(): Promise<void> {
    if (!PrismaAchievementRepository.catalogSyncPromise) {
      const db = this.getDb();
      PrismaAchievementRepository.catalogSyncPromise = (async () => {
        for (const def of ACHIEVEMENT_CATALOG) {
          await db.achievement.upsert({
            where: { code: def.code },
            update: {
              titleVi: def.titleVi,
              titleEn: def.titleEn,
              descriptionVi: def.descriptionVi,
              descriptionEn: def.descriptionEn,
              category: def.category,
              points: def.points,
              schemaVersion: def.schemaVersion,
            },
            create: {
              code: def.code,
              titleVi: def.titleVi,
              titleEn: def.titleEn,
              descriptionVi: def.descriptionVi,
              descriptionEn: def.descriptionEn,
              category: def.category,
              points: def.points,
              schemaVersion: def.schemaVersion,
            },
          });
        }
      })().catch((err) => {
        PrismaAchievementRepository.catalogSyncPromise = null;
        throw err;
      });
    }
    return PrismaAchievementRepository.catalogSyncPromise;
  }

  async listForUser(userId: string): Promise<AchievementDto[]> {
    const db = this.getDb();
    await this.ensureCatalogSynced();
    const [catalog, unlocks] = await Promise.all([
      db.achievement.findMany({ orderBy: { points: "asc" } }),
      db.userAchievement.findMany({
        where: { userId },
        include: { achievement: true },
      }),
    ]);

    const unlockedAtMap = new Map<string, string>();
    for (const u of unlocks) {
      unlockedAtMap.set(u.achievement.code, u.unlockedAt.toISOString());
    }

    return catalog.map((a) => ({
      code: a.code,
      titleVi: a.titleVi,
      titleEn: a.titleEn,
      descriptionVi: a.descriptionVi,
      descriptionEn: a.descriptionEn,
      category: a.category,
      points: a.points,
      unlockedAtIso: unlockedAtMap.get(a.code) ?? null,
    }));
  }

  async getStatsForUser(userId: string): Promise<AchievementStatsSnapshot> {
    const db = this.getDb();
    const [
      visitedLessonsCount,
      passedLessons,
      verifiedChallengeCount,
      savedArchitecturesCount,
      activeSharesCount,
      guestMigratedQuizCount,
    ] = await Promise.all([
      db.lessonProgress.count({ where: { userId, visited: true } }),
      db.quizAttempt.findMany({
        where: { userId, passed: true },
        distinct: ["lessonId"],
        select: { lessonId: true },
      }),
      db.challengeAttempt.count({
        where: { userId, serverVerifiedPass: true },
      }),
      db.savedArchitecture.count({ where: { userId } }),
      db.sharedArchitecture.count({
        where: { ownerId: userId, revokedAt: null },
      }),
      db.quizAttempt.count({
        where: { userId, source: "GUEST_MIGRATION" },
      }),
    ]);

    return {
      visitedLessonsCount,
      passedQuizzesDistinctCount: passedLessons.length,
      verifiedChallengeCount,
      savedArchitecturesCount,
      activeSharesCount,
      guestMigratedQuizCount,
    };
  }

  async unlockAchievements(
    userId: string,
    codes: ReadonlyArray<string>,
    evidenceByCode: Readonly<Record<string, unknown>> = {},
  ): Promise<string[]> {
    if (codes.length === 0) return [];
    const db = this.getDb();
    await this.ensureCatalogSynced();

    const matching = await db.achievement.findMany({
      where: { code: { in: [...codes] } },
    });

    const newlyUnlocked: string[] = [];
    for (const ach of matching) {
      const existing = await db.userAchievement.findUnique({
        where: {
          userId_achievementId: { userId, achievementId: ach.id },
        },
      });
      if (!existing) {
        await db.userAchievement.create({
          data: {
            userId,
            achievementId: ach.id,
            awardedBy: "server",
            evidence: evidenceByCode[ach.code]
              ? (evidenceByCode[ach.code] as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          },
        });
        newlyUnlocked.push(ach.code);
      }
    }

    return newlyUnlocked;
  }
}

export const defaultAchievementRepository = new PrismaAchievementRepository();
