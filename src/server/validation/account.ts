import "server-only";
import { z } from "zod";
import {
  GraphicsQualitySchema,
  LocalePreferenceSchema,
  ThemePreferenceSchema,
} from "@/lib/backendContracts";

export const UpdateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
  })
  .strict();
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const UpdatePreferencesSchema = z
  .object({
    locale: LocalePreferenceSchema.optional(),
    theme: ThemePreferenceSchema.optional(),
    reducedMotion: z.boolean().optional(),
    compactDensity: z.boolean().optional(),
    graphicsQuality: GraphicsQualitySchema.optional(),
  })
  .strict();
export type UpdatePreferencesInput = z.infer<typeof UpdatePreferencesSchema>;

export const UpdateAccountRequestSchema = z
  .object({
    profile: UpdateProfileSchema.optional(),
    preferences: UpdatePreferencesSchema.optional(),
  })
  .strict()
  .refine((data) => Boolean(data.profile || data.preferences), {
    message: "At least one of profile or preferences must be provided.",
  });

export const DeleteAccountSchema = z
  .object({
    confirmDelete: z.literal("DELETE_MY_ACCOUNT"),
  })
  .strict();
export type DeleteAccountInput = z.infer<typeof DeleteAccountSchema>;
