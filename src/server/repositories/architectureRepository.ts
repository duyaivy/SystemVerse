import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { ConflictError } from "@/server/errors";
import { getPrismaClient } from "@/server/db";
import type {
  ArchitectureDocument,
  ArchitectureVersionDto,
  ArchitectureVisibilityType,
  PublicSharedArchitectureDto,
  SavedArchitectureDto,
  SharedArchitectureDto,
} from "@/lib/backendContracts";

export interface SavedArchitectureRecord {
  readonly ownerId: string;
  readonly architecture: SavedArchitectureDto;
}

export interface SharedArchitectureRecord {
  readonly id: string;
  readonly architectureId: string;
  readonly ownerId: string;
  readonly shareToken: string;
  readonly visibility: ArchitectureVisibilityType;
  readonly allowFork: boolean;
  readonly pinnedVersion: number | null;
  readonly expiresAt: Date | null;
  readonly revokedAt: Date | null;
  readonly viewCount: number;
  readonly createdAt: Date;
}

export interface ArchitectureCreateData {
  readonly userId: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly sourceLessonId: string | null;
  readonly visibility: ArchitectureVisibilityType;
  readonly changeSummary: string;
  readonly document: ArchitectureDocument;
  readonly checksum: string;
}

export interface ArchitectureUpdateData {
  readonly title?: string;
  readonly description?: string;
  readonly category?: string;
  readonly visibility?: ArchitectureVisibilityType;
  readonly changeSummary?: string;
  readonly expectedVersion?: number;
  readonly document?: ArchitectureDocument;
  readonly checksum?: string;
}

export interface CreateShareData {
  readonly architectureId: string;
  readonly ownerId: string;
  readonly shareToken: string;
  readonly visibility: "UNLISTED" | "PUBLIC";
  readonly allowFork: boolean;
  readonly pinnedVersion: number | null;
  readonly expiresAt: Date | null;
}

export interface UpdateShareData {
  readonly visibility?: ArchitectureVisibilityType;
  readonly allowFork?: boolean;
  readonly revokedAt?: Date | null;
}

export interface ArchitectureRepository {
  listByUser(userId: string): Promise<SavedArchitectureDto[]>;
  findByIdWithOwner(architectureId: string): Promise<SavedArchitectureRecord | null>;
  createWithInitialVersion(data: ArchitectureCreateData): Promise<SavedArchitectureDto>;
  updateWithOptionalVersion(
    architectureId: string,
    data: ArchitectureUpdateData,
  ): Promise<SavedArchitectureDto>;
  deleteById(architectureId: string): Promise<void>;
  listVersions(architectureId: string): Promise<ArchitectureVersionDto[]>;
  findVersion(
    architectureId: string,
    versionNumber: number,
  ): Promise<ArchitectureVersionDto | null>;
  listShares(architectureId: string): Promise<SharedArchitectureDto[]>;
  findShareById(shareId: string): Promise<SharedArchitectureRecord | null>;
  createShare(data: CreateShareData): Promise<SharedArchitectureDto>;
  updateShare(shareId: string, data: UpdateShareData): Promise<SharedArchitectureDto>;
  deleteShare(shareId: string): Promise<void>;
  resolvePublicShareByToken(
    shareToken: string,
    options?: { readonly incrementViewCount?: boolean },
  ): Promise<PublicSharedArchitectureDto | null>;
  countUserArchitectures(userId: string): Promise<number>;
  countUserShares(userId: string): Promise<number>;
}

function toArchitectureDto(row: {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  sourceLessonId: string | null;
  visibility: ArchitectureVisibilityType;
  schemaVersion: number;
  currentVersion: number;
  latestDocument: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}): SavedArchitectureDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    sourceLessonId: row.sourceLessonId,
    visibility: row.visibility,
    schemaVersion: row.schemaVersion,
    currentVersion: row.currentVersion,
    latestDocument: row.latestDocument as unknown as ArchitectureDocument,
    createdAtIso: row.createdAt.toISOString(),
    updatedAtIso: row.updatedAt.toISOString(),
  };
}

function toVersionDto(row: {
  id: string;
  architectureId: string;
  versionNumber: number;
  schemaVersion: number;
  changeSummary: string;
  document: Prisma.JsonValue;
  checksum: string;
  createdAt: Date;
}): ArchitectureVersionDto {
  return {
    id: row.id,
    architectureId: row.architectureId,
    versionNumber: row.versionNumber,
    schemaVersion: row.schemaVersion,
    changeSummary: row.changeSummary,
    document: row.document as unknown as ArchitectureDocument,
    checksum: row.checksum,
    createdAtIso: row.createdAt.toISOString(),
  };
}

function toShareDto(row: {
  id: string;
  architectureId: string;
  shareToken: string;
  visibility: ArchitectureVisibilityType;
  allowFork: boolean;
  pinnedVersion: number | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  viewCount: number;
  createdAt: Date;
}): SharedArchitectureDto {
  return {
    id: row.id,
    architectureId: row.architectureId,
    shareToken: row.shareToken,
    visibility: row.visibility,
    allowFork: row.allowFork,
    pinnedVersion: row.pinnedVersion,
    expiresAtIso: row.expiresAt ? row.expiresAt.toISOString() : null,
    revokedAtIso: row.revokedAt ? row.revokedAt.toISOString() : null,
    viewCount: row.viewCount,
    createdAtIso: row.createdAt.toISOString(),
  };
}

export class PrismaArchitectureRepository implements ArchitectureRepository {
  constructor(private readonly getDb: () => PrismaClient = getPrismaClient) {}

  async listByUser(userId: string): Promise<SavedArchitectureDto[]> {
    const db = this.getDb();
    const rows = await db.savedArchitecture.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(toArchitectureDto);
  }

  async findByIdWithOwner(
    architectureId: string,
  ): Promise<SavedArchitectureRecord | null> {
    const db = this.getDb();
    const row = await db.savedArchitecture.findUnique({
      where: { id: architectureId },
    });
    if (!row) return null;
    return {
      ownerId: row.userId,
      architecture: toArchitectureDto(row),
    };
  }

  async createWithInitialVersion(
    data: ArchitectureCreateData,
  ): Promise<SavedArchitectureDto> {
    const db = this.getDb();
    return db.$transaction(async (tx) => {
      const created = await tx.savedArchitecture.create({
        data: {
          userId: data.userId,
          slug: data.slug,
          title: data.title,
          description: data.description,
          category: data.category,
          sourceLessonId: data.sourceLessonId,
          visibility: data.visibility,
          schemaVersion: data.document.schemaVersion,
          currentVersion: 1,
          latestDocument: data.document as unknown as Prisma.InputJsonValue,
          versions: {
            create: {
              versionNumber: 1,
              schemaVersion: data.document.schemaVersion,
              changeSummary: data.changeSummary,
              document: data.document as unknown as Prisma.InputJsonValue,
              checksum: data.checksum,
            },
          },
        },
      });
      return toArchitectureDto(created);
    });
  }

  async updateWithOptionalVersion(
    architectureId: string,
    data: ArchitectureUpdateData,
  ): Promise<SavedArchitectureDto> {
    const db = this.getDb();
    return db.$transaction(async (tx) => {
      const existing = await tx.savedArchitecture.findUniqueOrThrow({
        where: { id: architectureId },
      });

      if (
        data.expectedVersion !== undefined &&
        existing.currentVersion !== data.expectedVersion
      ) {
        throw new ConflictError(
          `Version conflict: expected v${data.expectedVersion}, but server is at v${existing.currentVersion}.`,
          [String(existing.currentVersion)],
        );
      }

      const nextVersionNumber = data.document
        ? existing.currentVersion + 1
        : existing.currentVersion;

      if (data.document && data.checksum) {
        await tx.architectureVersion.create({
          data: {
            architectureId,
            versionNumber: nextVersionNumber,
            schemaVersion: data.document.schemaVersion,
            changeSummary:
              data.changeSummary ?? `Version ${nextVersionNumber}`,
            document: data.document as unknown as Prisma.InputJsonValue,
            checksum: data.checksum,
          },
        });
      }

      const updated = await tx.savedArchitecture.update({
        where: { id: architectureId },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.visibility !== undefined
            ? { visibility: data.visibility }
            : {}),
          ...(data.document !== undefined
            ? {
                currentVersion: nextVersionNumber,
                schemaVersion: data.document.schemaVersion,
                latestDocument: data.document as unknown as Prisma.InputJsonValue,
              }
            : {}),
        },
      });

      return toArchitectureDto(updated);
    });
  }

  async deleteById(architectureId: string): Promise<void> {
    const db = this.getDb();
    await db.savedArchitecture.delete({ where: { id: architectureId } });
  }

  async listVersions(architectureId: string): Promise<ArchitectureVersionDto[]> {
    const db = this.getDb();
    const rows = await db.architectureVersion.findMany({
      where: { architectureId },
      orderBy: { versionNumber: "desc" },
    });
    return rows.map(toVersionDto);
  }

  async findVersion(
    architectureId: string,
    versionNumber: number,
  ): Promise<ArchitectureVersionDto | null> {
    const db = this.getDb();
    const row = await db.architectureVersion.findUnique({
      where: {
        architectureId_versionNumber: { architectureId, versionNumber },
      },
    });
    return row ? toVersionDto(row) : null;
  }

  async listShares(architectureId: string): Promise<SharedArchitectureDto[]> {
    const db = this.getDb();
    const rows = await db.sharedArchitecture.findMany({
      where: { architectureId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toShareDto);
  }

  async findShareById(shareId: string): Promise<SharedArchitectureRecord | null> {
    const db = this.getDb();
    const row = await db.sharedArchitecture.findUnique({
      where: { id: shareId },
    });
    return row ?? null;
  }

  async createShare(data: CreateShareData): Promise<SharedArchitectureDto> {
    const db = this.getDb();
    const row = await db.sharedArchitecture.create({
      data: {
        architectureId: data.architectureId,
        ownerId: data.ownerId,
        shareToken: data.shareToken,
        visibility: data.visibility,
        allowFork: data.allowFork,
        pinnedVersion: data.pinnedVersion,
        expiresAt: data.expiresAt,
      },
    });
    return toShareDto(row);
  }

  async updateShare(
    shareId: string,
    data: UpdateShareData,
  ): Promise<SharedArchitectureDto> {
    const db = this.getDb();
    const row = await db.sharedArchitecture.update({
      where: { id: shareId },
      data: {
        ...(data.visibility !== undefined ? { visibility: data.visibility } : {}),
        ...(data.allowFork !== undefined ? { allowFork: data.allowFork } : {}),
        ...(data.revokedAt !== undefined ? { revokedAt: data.revokedAt } : {}),
      },
    });
    return toShareDto(row);
  }

  async deleteShare(shareId: string): Promise<void> {
    const db = this.getDb();
    await db.sharedArchitecture.delete({ where: { id: shareId } });
  }

  async resolvePublicShareByToken(
    shareToken: string,
    options?: { readonly incrementViewCount?: boolean },
  ): Promise<PublicSharedArchitectureDto | null> {
    const db = this.getDb();
    const share = await db.sharedArchitecture.findUnique({
      where: { shareToken },
      include: {
        architecture: true,
        owner: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!share) return null;
    if (share.revokedAt !== null) return null;
    if (share.expiresAt && share.expiresAt.getTime() <= Date.now()) return null;
    if (
      share.visibility === "PRIVATE" ||
      share.architecture.visibility === "PRIVATE"
    ) {
      return null;
    }

    let document = share.architecture
      .latestDocument as unknown as ArchitectureDocument;
    let versionNumber = share.architecture.currentVersion;

    if (share.pinnedVersion !== null) {
      const pinned = await db.architectureVersion.findUnique({
        where: {
          architectureId_versionNumber: {
            architectureId: share.architectureId,
            versionNumber: share.pinnedVersion,
          },
        },
      });
      if (pinned) {
        document = pinned.document as unknown as ArchitectureDocument;
        versionNumber = pinned.versionNumber;
      }
    }

    const incrementViewCount = options?.incrementViewCount ?? true;
    let viewCount = share.viewCount;
    if (incrementViewCount) {
      const updatedShare = await db.sharedArchitecture.update({
        where: { id: share.id },
        data: { viewCount: { increment: 1 } },
        select: { viewCount: true },
      });
      viewCount = updatedShare.viewCount;
    }

    return {
      shareToken: share.shareToken,
      title: share.architecture.title,
      description: share.architecture.description,
      category: share.architecture.category,
      authorDisplayName: share.owner.name?.trim() || "SystemVerse Learner",
      visibility: share.visibility === "PUBLIC" ? "PUBLIC" : "UNLISTED",
      allowFork: share.allowFork,
      versionNumber,
      document,
      viewCount,
      createdAtIso: share.createdAt.toISOString(),
    };
  }

  async countUserArchitectures(userId: string): Promise<number> {
    const db = this.getDb();
    return db.savedArchitecture.count({ where: { userId } });
  }

  async countUserShares(userId: string): Promise<number> {
    const db = this.getDb();
    return db.sharedArchitecture.count({
      where: { ownerId: userId, revokedAt: null },
    });
  }
}

export const defaultArchitectureRepository = new PrismaArchitectureRepository();
