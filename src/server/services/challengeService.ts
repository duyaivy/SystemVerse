import "server-only";
import { getFundamentalLessonById } from "@/content/learning/registry";
import {
  buildDesPresetScenario,
  evaluateDesChallenge,
} from "@/content/learning/desPresets";
import { SimulationEngine } from "@/engine/engine";
import { NotFoundError, ValidationError } from "@/server/errors";
import {
  defaultChallengeRepository,
  type ChallengeRepository,
} from "@/server/repositories/challengeRepository";
import {
  defaultAchievementService,
  type AchievementService,
} from "@/server/services/achievementService";
import type { ChallengeAttemptDto } from "@/lib/backendContracts";
import type { SubmitChallengeAttemptInput } from "@/server/validation/challenge";

export class ChallengeService {
  constructor(
    private readonly repo: ChallengeRepository = defaultChallengeRepository,
    private readonly achievements: AchievementService = defaultAchievementService,
  ) {}

  async listUserChallengeAttempts(
    userId: string,
    lessonId?: string,
  ): Promise<ChallengeAttemptDto[]> {
    if (lessonId !== undefined && !getFundamentalLessonById(lessonId)) {
      throw new NotFoundError(`Lesson "${lessonId}" does not exist.`);
    }
    return this.repo.listAttempts(userId, lessonId);
  }

  async submitChallengeAttempt(
    userId: string,
    input: SubmitChallengeAttemptInput,
    source: "LIVE" | "GUEST_MIGRATION" = "LIVE",
  ): Promise<{
    readonly attempt: ChallengeAttemptDto;
    readonly unlockedAchievements: ReadonlyArray<string>;
  }> {
    const lesson = getFundamentalLessonById(input.lessonId);
    if (!lesson) {
      throw new NotFoundError(`Lesson "${input.lessonId}" does not exist.`);
    }

    const challengeKey = input.challengeKey ?? lesson.challenge.id;

    // Server-side deterministic DES replay verification path
    if (input.mode === "des_replay") {
      if (lesson.visualization.kind !== "des_topology") {
        throw new ValidationError(
          `Lesson "${lesson.id}" uses a step visualizer and does not support DES replay verification.`,
        );
      }

      const replay = input.desReplay;
      if (!replay) {
        throw new ValidationError(
          "desReplay configuration is required when mode is \"des_replay\".",
        );
      }

      const spec = lesson.visualization;
      const seed = replay.seed ?? spec.defaultSeed;
      const built = buildDesPresetScenario(spec.presetKey, {
        seed,
        ...replay.overrides,
      });

      const engine = new SimulationEngine(built.config);
      engine.play();
      const stepMs = 100;
      const totalSteps = Math.ceil(replay.durationMs / stepMs);
      let snapshot = engine.getSnapshot();
      for (let i = 0; i < totalSteps; i += 1) {
        snapshot = engine.step(stepMs);
      }

      const evalResult = evaluateDesChallenge(snapshot, spec.challengeCriteria, {
        strategy: replay.overrides.strategy ?? built.defaultStrategy,
        evictionPolicy:
          replay.overrides.cacheEvictionPolicy ?? built.defaultEvictionPolicy,
        writePolicy: replay.overrides.cacheWritePolicy ?? built.defaultWritePolicy,
        singleflightEnabled:
          replay.overrides.singleflightEnabled ?? built.defaultSingleflight,
        rateLimitStrategy:
          replay.overrides.rateLimitStrategy ?? built.defaultRateLimitStrategy,
        retriesEnabled:
          replay.overrides.retriesEnabled ?? built.defaultRetriesEnabled,
        backoffStrategy:
          replay.overrides.backoffStrategy ?? built.defaultBackoffStrategy,
        circuitBreakerEnabled:
          replay.overrides.circuitBreakerEnabled ??
          built.defaultCircuitBreakerEnabled,
        idempotencyEnabled:
          replay.overrides.idempotencyEnabled ?? built.defaultIdempotencyEnabled,
        loadSheddingEnabled:
          replay.overrides.loadSheddingEnabled ?? built.defaultLoadSheddingEnabled,
        bulkheadEnabled:
          replay.overrides.bulkheadEnabled ?? built.defaultBulkheadEnabled,
        dlqEnabled: replay.overrides.dlqEnabled ?? built.defaultDlqEnabled,
      });

      const verifiedMetrics: Record<string, unknown> = {
        presetKey: spec.presetKey,
        seed,
        simTimeMs: snapshot.simTimeMs,
        totalRequests: snapshot.metrics.totalRequests,
        successfulRequests: snapshot.metrics.successfulRequests,
        failedRequests: snapshot.metrics.failedRequests,
        rejectedRequests: snapshot.metrics.rejectedRequests,
        timeoutCount: snapshot.metrics.timeoutCount,
        p95LatencyMs: Number(snapshot.metrics.p95LatencyMs.toFixed(2)),
        p99LatencyMs: Number(snapshot.metrics.p99LatencyMs.toFixed(2)),
        errorRate: Number(snapshot.metrics.errorRate.toFixed(4)),
        checks: evalResult.checks,
      };

      const attempt = await this.repo.recordAttemptAndUpdateProgress({
        userId,
        lessonId: lesson.id,
        challengeKey,
        lessonSchemaVersion: lesson.schemaVersion,
        submittedConfig: {
          mode: "des_replay",
          presetKey: spec.presetKey,
          seed,
          durationMs: replay.durationMs,
          overrides: replay.overrides,
        },
        reportedMetrics: input.reportedMetrics ?? null,
        verifiedMetrics,
        verificationStatus: evalResult.passed ? "VERIFIED_PASS" : "VERIFIED_FAIL",
        clientClaimedPass: Boolean(input.clientClaimedPass),
        serverVerifiedPass: evalResult.passed,
        verificationNotes: evalResult.passed
          ? "Server deterministic DES replay satisfied all SLA challenge criteria."
          : "Server deterministic DES replay did not satisfy all SLA challenge criteria.",
        source,
      });

      const unlockedAchievements =
        await this.achievements.evaluateAndAwardForUser(userId);
      return { attempt, unlockedAchievements };
    }

    // Unverified client-reported submission: explicitly flagged UNVERIFIED, never trusted for verified completion
    const attempt = await this.repo.recordAttemptAndUpdateProgress({
      userId,
      lessonId: lesson.id,
      challengeKey,
      lessonSchemaVersion: lesson.schemaVersion,
      submittedConfig: {
        mode: "client_reported",
      },
      reportedMetrics: input.reportedMetrics ?? null,
      verifiedMetrics: null,
      verificationStatus: "UNVERIFIED",
      clientClaimedPass: Boolean(input.clientClaimedPass),
      serverVerifiedPass: false,
      verificationNotes:
        "Recorded as unverified client telemetry; no server-side simulation verification was performed.",
      source,
    });

    const unlockedAchievements =
      await this.achievements.evaluateAndAwardForUser(userId);
    return { attempt, unlockedAchievements };
  }
}

export const defaultChallengeService = new ChallengeService();
