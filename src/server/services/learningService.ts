import "server-only";
import { getFundamentalLessonById } from "@/content/learning/registry";
import { LEARNING_SCHEMA_VERSION } from "@/content/schemas/lesson";
import { NotFoundError, ValidationError } from "@/server/errors";
import {
  defaultLearningRepository,
  type LearningRepository,
} from "@/server/repositories/learningRepository";
import {
  defaultAchievementService,
  type AchievementService,
} from "@/server/services/achievementService";
import type {
  LessonProgressDto,
  QuizAttemptDto,
  QuizQuestionGradeResult,
} from "@/lib/backendContracts";
import type {
  SubmitQuizAttemptInput,
  UpsertLessonProgressInput,
} from "@/server/validation/learning";

export class LearningService {
  constructor(
    private readonly repo: LearningRepository = defaultLearningRepository,
    private readonly achievements: AchievementService = defaultAchievementService,
  ) {}

  async listUserProgress(userId: string): Promise<LessonProgressDto[]> {
    return this.repo.listProgressByUser(userId);
  }

  async listUserQuizAttempts(
    userId: string,
    lessonId?: string,
  ): Promise<QuizAttemptDto[]> {
    if (lessonId !== undefined && !getFundamentalLessonById(lessonId)) {
      throw new NotFoundError(`Unknown lessonId "${lessonId}".`);
    }
    return this.repo.listQuizAttempts(userId, lessonId);
  }

  async upsertLessonProgress(
    userId: string,
    lessonId: string,
    input: UpsertLessonProgressInput,
  ): Promise<{
    readonly progress: LessonProgressDto;
    readonly unlockedAchievements: ReadonlyArray<string>;
  }> {
    const lesson = getFundamentalLessonById(lessonId);
    if (!lesson) {
      throw new NotFoundError(`Lesson "${lessonId}" does not exist.`);
    }

    const validStepIds = new Set(lesson.guidedSteps.map((s) => s.id));
    const validExpIds = new Set(lesson.experiments.map((e) => e.id));

    const completedStepIds = (input.completedStepIds ?? []).filter((id) =>
      validStepIds.has(id),
    );
    const experimentedIds = (input.experimentedIds ?? []).filter((id) =>
      validExpIds.has(id),
    );

    const progress = await this.repo.upsertProgress({
      userId,
      lessonId: lesson.id,
      lessonSchemaVersion: lesson.schemaVersion ?? LEARNING_SCHEMA_VERSION,
      visited: input.visited ?? true,
      completedStepIds,
      experimentedIds,
    });

    const unlockedAchievements = await this.achievements.evaluateAndAwardForUser(userId);
    return { progress, unlockedAchievements };
  }

  async submitQuizAttempt(
    userId: string,
    input: SubmitQuizAttemptInput,
    source: "LIVE" | "GUEST_MIGRATION" = "LIVE",
    options?: { readonly skipAchievementEvaluation?: boolean },
  ): Promise<{
    readonly attempt: QuizAttemptDto;
    readonly progress: LessonProgressDto;
    readonly unlockedAchievements: ReadonlyArray<string>;
  }> {
    const lesson = getFundamentalLessonById(input.lessonId);
    if (!lesson) {
      throw new NotFoundError(`Lesson "${input.lessonId}" does not exist.`);
    }

    const totalQuestions = lesson.quiz.length;
    if (totalQuestions === 0) {
      throw new ValidationError(`Lesson "${lesson.id}" has no quiz questions.`);
    }

    // Require every canonical question in the lesson quiz to be answered
    for (const q of lesson.quiz) {
      const selected = input.answers[q.id];
      if (!selected) {
        throw new ValidationError(
          `Missing answer for question "${q.id}" in lesson "${lesson.id}".`,
        );
      }
      const validOption = q.options.some((opt) => opt.id === selected);
      if (!validOption) {
        throw new ValidationError(
          `Invalid optionId "${selected}" for question "${q.id}".`,
        );
      }
    }

    let score = 0;
    const gradedBreakdown: QuizQuestionGradeResult[] = lesson.quiz.map((q) => {
      const selectedOptionId = input.answers[q.id] ?? null;
      const correct = selectedOptionId === q.correctOptionId;
      if (correct) score += 1;
      return {
        questionId: q.id,
        selectedOptionId,
        correctOptionId: q.correctOptionId,
        correct,
      };
    });

    const passThreshold = Math.ceil(totalQuestions * 0.6);
    const passed = score >= passThreshold;

    // Store only canonical question answers
    const normalizedAnswers: Record<string, string> = {};
    for (const q of lesson.quiz) {
      const ans = input.answers[q.id];
      if (ans) normalizedAnswers[q.id] = ans;
    }

    const { attempt, progress } = await this.repo.recordQuizAttemptAndSyncProgress({
      userId,
      lessonId: lesson.id,
      lessonSchemaVersion: lesson.schemaVersion,
      submittedAnswers: normalizedAnswers,
      gradedBreakdown,
      score,
      totalQuestions,
      passed,
      source,
    });

    const unlockedAchievements = options?.skipAchievementEvaluation
      ? []
      : await this.achievements.evaluateAndAwardForUser(userId);
    return { attempt, progress, unlockedAchievements };
  }
}

export const defaultLearningService = new LearningService();
