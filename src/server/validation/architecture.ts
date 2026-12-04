import "server-only";
import { z } from "zod";
import {
  ArchitectureDocumentSchema,
  ArchitectureVisibilitySchema,
} from "@/lib/backendContracts";

export const CreateArchitectureSchema = z
  .object({
    title: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).default(""),
    category: z.string().trim().min(2).max(48).default("custom"),
    sourceLessonId: z.string().trim().min(3).max(96).nullable().optional(),
    visibility: ArchitectureVisibilitySchema.default("PRIVATE"),
    changeSummary: z.string().trim().max(240).default("Initial snapshot"),
    document: ArchitectureDocumentSchema,
  })
  .strict();
export type CreateArchitectureInput = z.infer<typeof CreateArchitectureSchema>;

export const UpdateArchitectureSchema = z
  .object({
    title: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    category: z.string().trim().min(2).max(48).optional(),
    visibility: ArchitectureVisibilitySchema.optional(),
    changeSummary: z.string().trim().max(240).optional(),
    expectedVersion: z.number().int().positive().optional(),
    document: ArchitectureDocumentSchema.optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.title !== undefined ||
      v.description !== undefined ||
      v.category !== undefined ||
      v.visibility !== undefined ||
      v.document !== undefined,
    { message: "At least one field must be updated." },
  );
export type UpdateArchitectureInput = z.infer<typeof UpdateArchitectureSchema>;

export const CreateShareSchema = z
  .object({
    visibility: z.enum(["UNLISTED", "PUBLIC"]).default("UNLISTED"),
    allowFork: z.boolean().default(true),
    pinnedVersion: z.number().int().positive().nullable().optional(),
    expiresInHours: z.number().int().min(1).max(24 * 365).nullable().optional(),
  })
  .strict();
export type CreateShareInput = z.infer<typeof CreateShareSchema>;

export const UpdateShareSchema = z
  .object({
    visibility: z.enum(["PRIVATE", "UNLISTED", "PUBLIC"]).optional(),
    allowFork: z.boolean().optional(),
    revoked: z.boolean().optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.visibility !== undefined || v.allowFork !== undefined || v.revoked !== undefined,
    { message: "At least one share setting must be provided." },
  );
export type UpdateShareInput = z.infer<typeof UpdateShareSchema>;
