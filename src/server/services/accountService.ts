import "server-only";
import { NotFoundError } from "@/server/errors";
import {
  defaultUserRepository,
  type UserPreferencesUpsertInput,
  type UserRepository,
} from "@/server/repositories/userRepository";
import type {
  AuthenticatedUserSummary,
  UserPreferencesDto,
} from "@/lib/backendContracts";
import type { DeleteAccountInput, UpdateProfileInput } from "@/server/validation/account";

export interface AccountSummary {
  readonly user: AuthenticatedUserSummary;
  readonly preferences: UserPreferencesDto;
}

function defaultPreferencesDto(): UserPreferencesDto {
  return {
    locale: "vi",
    theme: "dark",
    reducedMotion: false,
    compactDensity: false,
    graphicsQuality: "balanced",
    schemaVersion: 1,
    updatedAtIso: new Date(0).toISOString(),
  };
}

export class AccountService {
  constructor(private readonly repo: UserRepository = defaultUserRepository) {}

  async getAccountSummary(userId: string): Promise<AccountSummary> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new NotFoundError("Authenticated user record not found.");
    }
    const existingPrefs = await this.repo.getPreferences(userId);
    const preferences = existingPrefs ?? (await this.repo.upsertPreferences(userId, {}));
    return {
      user,
      preferences: preferences ?? defaultPreferencesDto(),
    };
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<AuthenticatedUserSummary> {
    const existing = await this.repo.findUserById(userId);
    if (!existing) {
      throw new NotFoundError("Authenticated user record not found.");
    }
    return this.repo.updateUserName(userId, input.name);
  }

  async updatePreferences(
    userId: string,
    input: UserPreferencesUpsertInput,
  ): Promise<UserPreferencesDto> {
    const existing = await this.repo.findUserById(userId);
    if (!existing) {
      throw new NotFoundError("Authenticated user record not found.");
    }
    return this.repo.upsertPreferences(userId, input);
  }

  async deleteAccount(userId: string, input: DeleteAccountInput): Promise<void> {
    if (input.confirmDelete !== "DELETE_MY_ACCOUNT") {
      throw new NotFoundError("Invalid deletion confirmation.");
    }
    const existing = await this.repo.findUserById(userId);
    if (!existing) {
      throw new NotFoundError("Authenticated user record not found.");
    }
    await this.repo.deleteUserCascade(userId);
  }
}

export const defaultAccountService = new AccountService();
