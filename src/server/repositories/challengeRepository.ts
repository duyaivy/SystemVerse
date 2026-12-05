import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrismaClient } from "@/server/db";
import type {
  ChallengeAttemptDto,
  VerificationStatusType,
} from "@/lib/backendContracts";

export interface RecordChallengeAttemptData {
  readonly userId: string;
  readonly lessonId: string;
  readonly challengeKey: string;
  readonly lessonSchemaVersion: number;
  readonly submittedConfig: Readonly<Record<string, unknown>>;
  readonly reportedMetrics: Readonly<Record<string, unknown>> | null;
  readonly verifiedMetrics: Readonly<Record<string, unknown>> | null;
  readonly verificationStatus: VerificationStatusType;
  readonly clientClaimedPass: boolean;
  readonly serverVerifiedPass: boolean;
  readonly requiresServerVerification?: boolean;
  readonly verificationNotes: string | null;
  readonly source: "LIVE" | "GUEST_MIGRATION";
}

export interface ChallengeRepository {
  recordAttemptAndUpdateProgress(
    data: RecordChallengeAttemptData,
  ): Promise<ChallengeAttemptDto>;
  listAttempts(userId: string, lessonId?: string): Promise<ChallengeAttemptDto[]>;
}

function asNullableRecord(
  value: Prisma.JsonValue | null,
): Readonly<Record<string, unknown>> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Readonly<Record<string, unknown>>;
  }
  return null;
}

function toDto(row: {
  id: string;
  lessonId: string;
  challengeKey: string;
  lessonSchemaVersion: number;
  verificationStatus: VerificationStatusType;
  clientClaimedPass: boolean;
  serverVerifiedPass: boolean;
  verifiedMetrics: Prisma.JsonValue | null;
  reportedMetrics: Prisma.JsonValue | null;
  verificationNotes: string | null;
  source: "LIVE" | "GUEST_MIGRATION";
  createdAt: Date;
}): ChallengeAttemptDto {
  return {
    id: row.id,
    lessonId: row.lessonId,
    challengeKey: row.challengeKey,
    lessonSchemaVersion: row.lessonSchemaVersion,
    verificationStatus: row.verificationStatus,
    clientClaimedPass: row.clientClaimedPass,
    serverVerifiedPass: row.serverVerifiedPass,
    verifiedMetrics: asNullableRecord(row.verifiedMetrics),
    reportedMetrics: asNullableRecord(row.reportedMetrics),
    verificationNotes: row.verificationNotes,
    source: row.source,
    createdAtIso: row.createdAt.toISOString(),
  };
}

export class PrismaChallengeRepository implements ChallengeRepository {
  constructor(private readonly getDb: () => PrismaClient = getPrismaClient) {}

  async recordAttemptAndUpdateProgress(
    data: RecordChallengeAttemptData,
  ): Promise<ChallengeAttemptDto> {
    const db = this.getDb();
    return db.$transaction(async (tx) => {
      const attempt = await tx.challengeAttempt.create({
        data: {
          userId: data.userId,
          lessonId: data.lessonId,
          challengeKey: data.challengeKey,
          lessonSchemaVersion: data.lessonSchemaVersion,
          submittedConfig: data.submittedConfig as Prisma.InputJsonValue,
          reportedMetrics: data.reportedMetrics
            ? (data.reportedMetrics as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          verifiedMetrics: data.verifiedMetrics
            ? (data.verifiedMetrics as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          verificationStatus: data.verificationStatus,
          clientClaimedPass: data.clientClaimedPass,
          serverVerifiedPass: data.serverVerifiedPass,
          verificationNotes: data.verificationNotes,
          source: data.source,
        },
      });

      const existing = await tx.lessonProgress.findUnique({
        where: { userId_lessonId: { userId: data.userId, lessonId: data.lessonId } },
      });

      const canCreditClientClaim = !data.requiresServerVerification;
      const nextChallengePassed =
        (existing?.challengePassed ?? false) ||
        data.serverVerifiedPass ||
        (canCreditClientClaim && data.clientClaimedPass);
      const nextChallengeVerified =
        (existing?.challengeVerified ?? false) || data.serverVerifiedPass;

      const quizPassed =
        existing?.bestQuizScore !== null &&
        existing?.bestQuizScore !== undefined &&
        existing.quizTotalQuestions > 0 &&
        existing.bestQuizScore >= Math.ceil(existing.quizTotalQuestions * 0.6);

      await tx.lessonProgress.upsert({
        where: { userId_lessonId: { userId: data.userId, lessonId: data.lessonId } },
        update: {
          visited: true,
          lessonSchemaVersion: data.lessonSchemaVersion,
          challengePassed: nextChallengePassed,
          challengeVerified: nextChallengeVerified,
          completedAt:
            existing?.completedAt ??
            (nextChallengePassed && quizPassed ? new Date() : null),
        },
        create: {
          userId: data.userId,
          lessonId: data.lessonId,
          lessonSchemaVersion: data.lessonSchemaVersion,
          visited: true,
          challengePassed: nextChallengePassed,
          challengeVerified: nextChallengeVerified,
        },
      });

      return toDto(attempt);
    });
  }

  async listAttempts(
    userId: string,
    lessonId?: string,
  ): Promise<ChallengeAttemptDto[]> {
    const db = this.getDb();
    const rows = await db.challengeAttempt.findMany({
      where: {
        userId,
        ...(lessonId ? { lessonId } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return rows.map(toDto);
  }
}

export const defaultChallengeRepository = new PrismaChallengeRepository();
