import "server-only";
import type { PrismaClient } from "@prisma/client";
import { getPrismaClient } from "@/server/db";
import type {
  AuthenticatedUserSummary,
  GraphicsQualityPreference,
  ThemePreference,
  UserPreferencesDto,
} from "@/lib/backendContracts";
import type { Locale } from "@/lib/i18n";

export interface UserPreferencesUpsertInput {
  readonly locale?: Locale;
  readonly theme?: ThemePreference;
  readonly reducedMotion?: boolean;
  readonly compactDensity?: boolean;
  readonly graphicsQuality?: GraphicsQualityPreference;
}

export interface UserRepository {
  findUserById(userId: string): Promise<AuthenticatedUserSummary | null>;
  updateUserName(userId: string, name: string): Promise<AuthenticatedUserSummary>;
  getPreferences(userId: string): Promise<UserPreferencesDto | null>;
  upsertPreferences(
    userId: string,
    input: UserPreferencesUpsertInput,
  ): Promise<UserPreferencesDto>;
  deleteUserCascade(userId: string): Promise<void>;
}

function toPreferencesDto(row: {
  locale: string;
  theme: string;
  reducedMotion: boolean;
  compactDensity: boolean;
  graphicsQuality: string;
  schemaVersion: number;
  updatedAt: Date;
}): UserPreferencesDto {
  return {
    locale: row.locale === "en" ? "en" : "vi",
    theme:
      row.theme === "light" || row.theme === "system" ? row.theme : "dark",
    reducedMotion: row.reducedMotion,
    compactDensity: row.compactDensity,
    graphicsQuality:
      row.graphicsQuality === "performance" || row.graphicsQuality === "high"
        ? row.graphicsQuality
        : "balanced",
    schemaVersion: row.schemaVersion,
    updatedAtIso: row.updatedAt.toISOString(),
  };
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly getDb: () => PrismaClient = getPrismaClient) {}

  async findUserById(userId: string): Promise<AuthenticatedUserSummary | null> {
    const db = this.getDb();
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, image: true, role: true },
    });
    return user ?? null;
  }

  async updateUserName(userId: string, name: string): Promise<AuthenticatedUserSummary> {
    const db = this.getDb();
    return db.user.update({
      where: { id: userId },
      data: { name },
      select: { id: true, name: true, email: true, image: true, role: true },
    });
  }

  async getPreferences(userId: string): Promise<UserPreferencesDto | null> {
    const db = this.getDb();
    const row = await db.userPreferences.findUnique({
      where: { userId },
    });
    return row ? toPreferencesDto(row) : null;
  }

  async upsertPreferences(
    userId: string,
    input: UserPreferencesUpsertInput,
  ): Promise<UserPreferencesDto> {
    const db = this.getDb();
    const row = await db.userPreferences.upsert({
      where: { userId },
      update: {
        ...(input.locale !== undefined ? { locale: input.locale } : {}),
        ...(input.theme !== undefined ? { theme: input.theme } : {}),
        ...(input.reducedMotion !== undefined
          ? { reducedMotion: input.reducedMotion }
          : {}),
        ...(input.compactDensity !== undefined
          ? { compactDensity: input.compactDensity }
          : {}),
        ...(input.graphicsQuality !== undefined
          ? { graphicsQuality: input.graphicsQuality }
          : {}),
      },
      create: {
        userId,
        locale: input.locale ?? "vi",
        theme: input.theme ?? "dark",
        reducedMotion: input.reducedMotion ?? false,
        compactDensity: input.compactDensity ?? false,
        graphicsQuality: input.graphicsQuality ?? "balanced",
        schemaVersion: 1,
      },
    });
    return toPreferencesDto(row);
  }

  async deleteUserCascade(userId: string): Promise<void> {
    const db = this.getDb();
    await db.$transaction(async (tx) => {
      await tx.user.delete({
        where: { id: userId },
      });
    });
  }
}

export const defaultUserRepository = new PrismaUserRepository();
