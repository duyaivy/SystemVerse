"use server";

import { revalidatePath } from "next/cache";
import { requireUser, signOut } from "@/server/auth";
import { sanitizeActionError } from "@/server/errors";
import { defaultAccountService } from "@/server/services/accountService";
import {
  DeleteAccountSchema,
  UpdatePreferencesSchema,
  UpdateProfileSchema,
} from "@/server/validation/account";
import type {
  AuthenticatedUserSummary,
  UserPreferencesDto,
} from "@/lib/backendContracts";

export interface ActionResult<T = unknown> {
  readonly ok: boolean;
  readonly data?: T;
  readonly error?: string;
}

export async function updateProfileAction(
  rawInput: unknown,
): Promise<ActionResult<AuthenticatedUserSummary>> {
  try {
    const user = await requireUser();
    const parsed = UpdateProfileSchema.parse(rawInput);
    const updated = await defaultAccountService.updateProfile(user.id, parsed);
    revalidatePath("/settings");
    return { ok: true, data: updated };
  } catch (error) {
    return {
      ok: false,
      error: sanitizeActionError(error, "Failed to update profile."),
    };
  }
}

export async function updatePreferencesAction(
  rawInput: unknown,
): Promise<ActionResult<UserPreferencesDto>> {
  try {
    const user = await requireUser();
    const parsed = UpdatePreferencesSchema.parse(rawInput);
    const updated = await defaultAccountService.updatePreferences(user.id, parsed);
    revalidatePath("/settings");
    return { ok: true, data: updated };
  } catch (error) {
    return {
      ok: false,
      error: sanitizeActionError(error, "Failed to update preferences."),
    };
  }
}

export async function deleteAccountAction(
  rawInput: unknown,
): Promise<ActionResult<{ readonly deleted: true }>> {
  try {
    const user = await requireUser();
    const parsed = DeleteAccountSchema.parse(rawInput);
    await defaultAccountService.deleteAccount(user.id, parsed);
    try {
      await signOut({ redirect: false });
    } catch {
      // Session already cleared by cascade
    }
    revalidatePath("/settings");
    revalidatePath("/signin");
    return { ok: true, data: { deleted: true } };
  } catch (error) {
    return {
      ok: false,
      error: sanitizeActionError(error, "Failed to delete account."),
    };
  }
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/signin" });
}
