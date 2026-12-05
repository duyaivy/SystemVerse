import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import {
  defaultArchitectureRepository,
  type ArchitectureRepository,
} from "@/server/repositories/architectureRepository";
import {
  defaultAchievementService,
  type AchievementService,
} from "@/server/services/achievementService";
import type {
  ArchitectureDocument,
  ArchitectureVersionDto,
  PublicSharedArchitectureDto,
  SavedArchitectureDto,
  SharedArchitectureDto,
} from "@/lib/backendContracts";
import type {
  CreateArchitectureInput,
  CreateShareInput,
  UpdateArchitectureInput,
  UpdateShareInput,
} from "@/server/validation/architecture";

export const MAX_ARCHITECTURES_PER_USER = 50;
export const MAX_SHARES_PER_USER = 20;
export const MAX_VERSIONS_PER_ARCHITECTURE = 100;

function computeDocumentChecksum(document: ArchitectureDocument): string {
  return createHash("sha256").update(JSON.stringify(document)).digest("hex");
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = randomBytes(3).toString("hex");
  return `${base || "architecture"}-${suffix}`;
}

export class ArchitectureService {
  constructor(
    private readonly repo: ArchitectureRepository = defaultArchitectureRepository,
    private readonly achievements: AchievementService = defaultAchievementService,
  ) {}

  private async requireOwnership(
    userId: string,
    architectureId: string,
  ): Promise<SavedArchitectureDto> {
    const found = await this.repo.findByIdWithOwner(architectureId);
    if (!found) {
      throw new NotFoundError(`Saved architecture "${architectureId}" was not found.`);
    }
    if (found.ownerId !== userId) {
      throw new ForbiddenError("You do not own this saved architecture.");
    }
    return found.architecture;
  }

  async listUserArchitectures(userId: string): Promise<SavedArchitectureDto[]> {
    return this.repo.listByUser(userId);
  }

  async getArchitecture(
    userId: string,
    architectureId: string,
  ): Promise<SavedArchitectureDto> {
    return this.requireOwnership(userId, architectureId);
  }

  async createArchitecture(
    userId: string,
    input: CreateArchitectureInput,
  ): Promise<{
    readonly architecture: SavedArchitectureDto;
    readonly unlockedAchievements: ReadonlyArray<string>;
  }> {
    const existingCount = await this.repo.countUserArchitectures(userId);
    if (existingCount >= MAX_ARCHITECTURES_PER_USER) {
      throw new ConflictError(
        `Maximum saved architectures quota (${MAX_ARCHITECTURES_PER_USER}) reached.`,
      );
    }

    const checksum = computeDocumentChecksum(input.document);
    const architecture = await this.repo.createWithInitialVersion({
      userId,
      slug: slugifyTitle(input.title),
      title: input.title,
      description: input.description,
      category: input.category,
      sourceLessonId: input.sourceLessonId ?? null,
      visibility: input.visibility,
      changeSummary: input.changeSummary,
      document: input.document,
      checksum,
    });

    const unlockedAchievements =
      await this.achievements.evaluateAndAwardForUser(userId);
    return { architecture, unlockedAchievements };
  }

  async updateArchitecture(
    userId: string,
    architectureId: string,
    input: UpdateArchitectureInput,
  ): Promise<SavedArchitectureDto> {
    const existing = await this.requireOwnership(userId, architectureId);
    if (
      input.document &&
      existing.currentVersion >= MAX_VERSIONS_PER_ARCHITECTURE
    ) {
      throw new ConflictError(
        `Maximum version history limit (${MAX_VERSIONS_PER_ARCHITECTURE}) reached for this architecture.`,
      );
    }
    const checksum = input.document
      ? computeDocumentChecksum(input.document)
      : undefined;

    return this.repo.updateWithOptionalVersion(architectureId, {
      title: input.title,
      description: input.description,
      category: input.category,
      visibility: input.visibility,
      changeSummary: input.changeSummary,
      expectedVersion: input.expectedVersion,
      document: input.document,
      checksum,
    });
  }

  async deleteArchitecture(
    userId: string,
    architectureId: string,
  ): Promise<void> {
    await this.requireOwnership(userId, architectureId);
    await this.repo.deleteById(architectureId);
  }

  async listVersions(
    userId: string,
    architectureId: string,
  ): Promise<ArchitectureVersionDto[]> {
    await this.requireOwnership(userId, architectureId);
    return this.repo.listVersions(architectureId);
  }

  async restoreVersion(
    userId: string,
    architectureId: string,
    versionNumber: number,
  ): Promise<SavedArchitectureDto> {
    const existing = await this.requireOwnership(userId, architectureId);
    if (existing.currentVersion >= MAX_VERSIONS_PER_ARCHITECTURE) {
      throw new ConflictError(
        `Maximum version history limit (${MAX_VERSIONS_PER_ARCHITECTURE}) reached for this architecture.`,
      );
    }
    const target = await this.repo.findVersion(architectureId, versionNumber);
    if (!target) {
      throw new NotFoundError(
        `Version ${versionNumber} was not found for architecture "${architectureId}".`,
      );
    }

    const checksum = computeDocumentChecksum(target.document);
    return this.repo.updateWithOptionalVersion(architectureId, {
      document: target.document,
      checksum,
      changeSummary: `Restored from v${versionNumber}`,
    });
  }

  async listShares(
    userId: string,
    architectureId: string,
  ): Promise<SharedArchitectureDto[]> {
    await this.requireOwnership(userId, architectureId);
    return this.repo.listShares(architectureId);
  }

  async createShare(
    userId: string,
    architectureId: string,
    input: CreateShareInput,
  ): Promise<{
    readonly share: SharedArchitectureDto;
    readonly unlockedAchievements: ReadonlyArray<string>;
  }> {
    const architecture = await this.requireOwnership(userId, architectureId);
    const activeShares = await this.repo.countUserShares(userId);
    if (activeShares >= MAX_SHARES_PER_USER) {
      throw new ConflictError(
        `Maximum active share links quota (${MAX_SHARES_PER_USER}) reached.`,
      );
    }
    if (input.pinnedVersion !== undefined && input.pinnedVersion !== null) {
      const version = await this.repo.findVersion(
        architectureId,
        input.pinnedVersion,
      );
      if (!version) {
        throw new NotFoundError(
          `Pinned version ${input.pinnedVersion} does not exist.`,
        );
      }
    }

    // Ensure underlying architecture visibility isn't PRIVATE when an active share is created
    if (architecture.visibility === "PRIVATE") {
      await this.repo.updateWithOptionalVersion(architectureId, {
        visibility: input.visibility,
      });
    }

    const shareToken = randomBytes(18).toString("base64url");
    const expiresAt =
      input.expiresInHours !== undefined && input.expiresInHours !== null
        ? new Date(Date.now() + input.expiresInHours * 3600 * 1000)
        : null;

    const share = await this.repo.createShare({
      architectureId,
      ownerId: userId,
      shareToken,
      visibility: input.visibility,
      allowFork: input.allowFork,
      pinnedVersion: input.pinnedVersion ?? null,
      expiresAt,
    });

    const unlockedAchievements =
      await this.achievements.evaluateAndAwardForUser(userId);
    return { share, unlockedAchievements };
  }

  async updateShare(
    userId: string,
    shareId: string,
    input: UpdateShareInput,
  ): Promise<SharedArchitectureDto> {
    const found = await this.repo.findShareById(shareId);
    if (!found) {
      throw new NotFoundError(`Share link "${shareId}" was not found.`);
    }
    if (found.ownerId !== userId) {
      throw new ForbiddenError("You do not own this share link.");
    }

    return this.repo.updateShare(shareId, {
      visibility: input.visibility,
      allowFork: input.allowFork,
      revokedAt:
        input.revoked === undefined
          ? undefined
          : input.revoked
            ? new Date()
            : null,
    });
  }

  async deleteShare(userId: string, shareId: string): Promise<void> {
    const found = await this.repo.findShareById(shareId);
    if (!found) {
      throw new NotFoundError(`Share link "${shareId}" was not found.`);
    }
    if (found.ownerId !== userId) {
      throw new ForbiddenError("You do not own this share link.");
    }
    await this.repo.deleteShare(shareId);
  }

  async resolveSharedArchitecture(
    shareToken: string,
  ): Promise<PublicSharedArchitectureDto> {
    const resolved = await this.repo.resolvePublicShareByToken(shareToken);
    if (!resolved) {
      throw new NotFoundError(
        "Shared architecture was not found, has been revoked, or is private.",
      );
    }
    return resolved;
  }

  async duplicateSharedArchitecture(
    userId: string,
    shareToken: string,
  ): Promise<{
    readonly architecture: SavedArchitectureDto;
    readonly unlockedAchievements: ReadonlyArray<string>;
  }> {
    const shared = await this.repo.resolvePublicShareByToken(shareToken, {
      incrementViewCount: false,
    });
    if (!shared) {
      throw new NotFoundError(
        "Shared architecture was not found, has been revoked, or is private.",
      );
    }
    if (!shared.allowFork) {
      throw new ForbiddenError(
        "Duplicating this shared architecture is disabled by the author.",
      );
    }

    const baseTitle = shared.title.trim();
    const copySuffix = " (Copy)";
    const title =
      baseTitle.length + copySuffix.length <= 100
        ? `${baseTitle}${copySuffix}`
        : `${baseTitle.slice(0, 100 - copySuffix.length)}${copySuffix}`;

    const clonedDoc = JSON.parse(
      JSON.stringify(shared.document),
    ) as ArchitectureDocument;

    return this.createArchitecture(userId, {
      title,
      description: shared.description,
      category: shared.category,
      sourceLessonId: null,
      visibility: "PRIVATE",
      changeSummary: `Duplicated from shared link (${shared.shareToken.slice(0, 8)})`,
      document: clonedDoc,
    });
  }
}

export const defaultArchitectureService = new ArchitectureService();
