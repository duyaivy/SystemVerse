import "server-only";
import { z } from "zod";
import { UpdatePreferencesSchema } from "@/server/validation/account";

/**
 * Validates client guest localStorage export for merging into an authenticated user account.
 * Note: Any client-reported `challengePassed` or `quizSubmittedScore` is NOT trusted as verified truth;
 * quizzes with submitted answer maps are re-graded on the server, and challenge claims are stored as UNVERIFIED.
 */
export const GuestLessonEntryPayloadSchema = z
  .object({
    lessonId: z.string().trim().min(3).max(96),
    visited: z.boolean().default(true),
    completedStepIds: z.array(z.string().trim().min(1).max(120)).max(64).default([]),
    experimentedIds: z.array(z.string().trim().min(1).max(120)).max(64).default([]),
    challengePassed: z.boolean().default(false),
    quizSelectedAnswers: z
      .record(z.string().min(1).max(96), z.string().min(1).max(96))
      .default({}),
    updatedAtIso: z.string().max(64).optional(),
  })
  .strict();

export const GuestMigrationPayloadSchema = z
  .object({
    schemaVersion: z.literal(1),
    lessons: z.array(GuestLessonEntryPayloadSchema).max(96),
    preferences: UpdatePreferencesSchema.optional(),
  })
  .strict();

export type GuestMigrationPayload = z.infer<typeof GuestMigrationPayloadSchema>;
