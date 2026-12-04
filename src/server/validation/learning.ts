import "server-only";
import { z } from "zod";

const SafeLessonIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(96)
  .regex(/^[a-z0-9-]+$/);

const SafeStepOrExpIdSchema = z.string().trim().min(1).max(120);

/**
 * Strict payload for updating non-authoritative learner lesson progress.
 * Explicitly rejects `bestQuizScore`, `challengeVerified`, `challengePassed`, or `achievements`.
 */
export const UpsertLessonProgressSchema = z
  .object({
    visited: z.boolean().optional(),
    completedStepIds: z.array(SafeStepOrExpIdSchema).max(64).optional(),
    experimentedIds: z.array(SafeStepOrExpIdSchema).max(64).optional(),
  })
  .strict();
export type UpsertLessonProgressInput = z.infer<typeof UpsertLessonProgressSchema>;

/**
 * Strict payload for server-graded quiz submissions.
 * Client answers map questionId -> chosen optionId. Scores & pass status are computed exclusively on the server.
 */
export const SubmitQuizAttemptSchema = z
  .object({
    lessonId: SafeLessonIdSchema,
    answers: z.record(z.string().min(1).max(96), z.string().min(1).max(96)),
  })
  .strict();
export type SubmitQuizAttemptInput = z.infer<typeof SubmitQuizAttemptSchema>;
