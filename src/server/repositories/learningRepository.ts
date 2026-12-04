import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrismaClient } from "@/server/db";
import type {
  LessonProgressDto,
  QuizAttemptDto,
  QuizQuestionGradeResult,
} from "@/lib/backendContracts";

export interface LessonProgressUpsertData {
  readonly userId: string;
  readonly lessonId: string;
  readonly lessonSchemaVersion: number;
  readonly visited: boolean;
  readonly completedStepIds: ReadonlyArray<string>;
  readonly experimentedIds: ReadonlyArray<string>;
}

export interface RecordQuizAttemptData {
  readonly userId: string;
  readonly lessonId: string;
  readonly lessonSchemaVersion: number;
  readonly submittedAnswers: Readonly<Record<string, string>>;
  readonly gradedBreakdown: ReadonlyArray<QuizQuestionGradeResult>;
  readonly score: number;
  readonly totalQuestions: number;
  readonly passed: boolean;
  readonly source: "LIVE" | "GUEST_MIGRATION";
}

export interface LearningRepository {
  listProgressByUser(userId: string): Promise<LessonProgressDto[]>;
  getProgress(userId: string, lessonId: string): Promise<LessonProgressDto | null>;
  upsertProgress(data: LessonProgressUpsertData): Promise<LessonProgressDto>;
  recordQuizAttemptAndSyncProgress(data: RecordQuizAttemptData): Promise<{
    readonly attempt: QuizAttemptDto;
    readonly progress: LessonProgressDto;
  }>;
  listQuizAttempts(userId: string, lessonId?: string): Promise<QuizAttemptDto[]>;
}

function toProgressDto(row: {
  lessonId: string;
  lessonSchemaVersion: number;
  visited: boolean;
  completedStepIds: string[];
  experimentedIds: string[];
  challengePassed: boolean;
  challengeVerified: boolean;
  bestQuizScore: number | null;
  quizTotalQuestions: number;
  completedAt: Date | null;
  updatedAt: Date;
}): LessonProgressDto {
  return {
    lessonId: row.lessonId,
    lessonSchemaVersion: row.lessonSchemaVersion,
    visited: row.visited,
    completedStepIds: row.completedStepIds,
    experimentedIds: row.experimentedIds,
    challengePassed: row.challengePassed,
    challengeVerified: row.challengeVerified,
    bestQuizScore: row.bestQuizScore,
    quizTotalQuestions: row.quizTotalQuestions,
    completedAtIso: row.completedAt ? row.completedAt.toISOString() : null,
    updatedAtIso: row.updatedAt.toISOString(),
  };
}

function toQuizAttemptDto(row: {
  id: string;
  lessonId: string;
  lessonSchemaVersion: number;
  gradedBreakdown: Prisma.JsonValue;
  score: number;
  totalQuestions: number;
  passed: boolean;
  source: "LIVE" | "GUEST_MIGRATION";
  createdAt: Date;
}): QuizAttemptDto {
  return {
    id: row.id,
    lessonId: row.lessonId,
    lessonSchemaVersion: row.lessonSchemaVersion,
    score: row.score,
    totalQuestions: row.totalQuestions,
    passed: row.passed,
    gradedBreakdown: Array.isArray(row.gradedBreakdown)
      ? (row.gradedBreakdown as unknown as QuizQuestionGradeResult[])
      : [],
    source: row.source,
    createdAtIso: row.createdAt.toISOString(),
  };
}

export class PrismaLearningRepository implements LearningRepository {
  constructor(private readonly getDb: () => PrismaClient = getPrismaClient) {}

  async listProgressByUser(userId: string): Promise<LessonProgressDto[]> {
    const db = this.getDb();
    const rows = await db.lessonProgress.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(toProgressDto);
  }

  async getProgress(userId: string, lessonId: string): Promise<LessonProgressDto | null> {
    const db = this.getDb();
    const row = await db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });
    return row ? toProgressDto(row) : null;
  }

  async upsertProgress(data: LessonProgressUpsertData): Promise<LessonProgressDto> {
    const db = this.getDb();
    const existing = await db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: data.userId, lessonId: data.lessonId } },
    });

    const mergedSteps = Array.from(
      new Set([...(existing?.completedStepIds ?? []), ...data.completedStepIds]),
    );
    const mergedExperiments = Array.from(
      new Set([...(existing?.experimentedIds ?? []), ...data.experimentedIds]),
    );

    const row = await db.lessonProgress.upsert({
      where: { userId_lessonId: { userId: data.userId, lessonId: data.lessonId } },
      update: {
        lessonSchemaVersion: data.lessonSchemaVersion,
        visited: existing ? existing.visited || data.visited : data.visited,
        completedStepIds: mergedSteps,
        experimentedIds: mergedExperiments,
      },
      create: {
        userId: data.userId,
        lessonId: data.lessonId,
        lessonSchemaVersion: data.lessonSchemaVersion,
        visited: data.visited,
        completedStepIds: mergedSteps,
        experimentedIds: mergedExperiments,
      },
    });
    return toProgressDto(row);
  }

  async recordQuizAttemptAndSyncProgress(data: RecordQuizAttemptData): Promise<{
    readonly attempt: QuizAttemptDto;
    readonly progress: LessonProgressDto;
  }> {
    const db = this.getDb();
    return db.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.create({
        data: {
          userId: data.userId,
          lessonId: data.lessonId,
          lessonSchemaVersion: data.lessonSchemaVersion,
          submittedAnswers: data.submittedAnswers as Prisma.InputJsonValue,
          gradedBreakdown: data.gradedBreakdown as unknown as Prisma.InputJsonValue,
          score: data.score,
          totalQuestions: data.totalQuestions,
          passed: data.passed,
          source: data.source,
        },
      });

      const existing = await tx.lessonProgress.findUnique({
        where: { userId_lessonId: { userId: data.userId, lessonId: data.lessonId } },
      });

      const bestScore =
        existing?.bestQuizScore !== null && existing?.bestQuizScore !== undefined
          ? Math.max(existing.bestQuizScore, data.score)
          : data.score;

      const isNowComplete =
        (existing?.challengePassed ?? false) &&
        bestScore >= Math.ceil(data.totalQuestions * 0.6);

      const progress = await tx.lessonProgress.upsert({
        where: { userId_lessonId: { userId: data.userId, lessonId: data.lessonId } },
        update: {
          visited: true,
          lessonSchemaVersion: data.lessonSchemaVersion,
          bestQuizScore: bestScore,
          quizTotalQuestions: data.totalQuestions,
          completedAt:
            existing?.completedAt ?? (isNowComplete ? new Date() : null),
        },
        create: {
          userId: data.userId,
          lessonId: data.lessonId,
          lessonSchemaVersion: data.lessonSchemaVersion,
          visited: true,
          bestQuizScore: bestScore,
          quizTotalQuestions: data.totalQuestions,
          completedAt: isNowComplete ? new Date() : null,
        },
      });

      return {
        attempt: toQuizAttemptDto(attempt),
        progress: toProgressDto(progress),
      };
    });
  }

  async listQuizAttempts(userId: string, lessonId?: string): Promise<QuizAttemptDto[]> {
    const db = this.getDb();
    const rows = await db.quizAttempt.findMany({
      where: {
        userId,
        ...(lessonId ? { lessonId } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return rows.map(toQuizAttemptDto);
  }
}

export const defaultLearningRepository = new PrismaLearningRepository();
