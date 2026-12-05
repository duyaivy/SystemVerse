import { ConflictError } from "@/server/errors";
import type {
  AchievementDto,
  ArchitectureDocument,
  ArchitectureVersionDto,
  AuthenticatedUserSummary,
  ChallengeAttemptDto,
  LessonProgressDto,
  PublicSharedArchitectureDto,
  QuizAttemptDto,
  SavedArchitectureDto,
  SharedArchitectureDto,
  UserPreferencesDto,
} from "@/lib/backendContracts";
import type {
  AchievementRepository,
  AchievementStatsSnapshot,
} from "@/server/repositories/achievementRepository";
import type {
  ArchitectureCreateData,
  ArchitectureRepository,
  ArchitectureUpdateData,
  CreateShareData,
  SavedArchitectureRecord,
  SharedArchitectureRecord,
  UpdateShareData,
} from "@/server/repositories/architectureRepository";
import type {
  ChallengeRepository,
  RecordChallengeAttemptData,
} from "@/server/repositories/challengeRepository";
import type {
  LearningRepository,
  LessonProgressUpsertData,
  RecordQuizAttemptData,
} from "@/server/repositories/learningRepository";
import type {
  UserPreferencesUpsertInput,
  UserRepository,
} from "@/server/repositories/userRepository";
import { ACHIEVEMENT_CATALOG } from "@/server/achievements/catalog";

export class InMemoryBackendState {
  users = new Map<string, AuthenticatedUserSummary>();
  preferences = new Map<string, UserPreferencesDto>();
  progress = new Map<string, LessonProgressDto>();
  quizAttempts: (QuizAttemptDto & { userId: string })[] = [];
  challenges: (ChallengeAttemptDto & { userId: string })[] = [];
  architectures = new Map<string, SavedArchitectureRecord>();
  versions = new Map<string, ArchitectureVersionDto[]>();
  shares = new Map<string, SharedArchitectureRecord>();
  unlockedAchievements = new Map<string, Map<string, string>>();
  private seq = 1;

  nextId(prefix: string): string {
    const id = `${prefix}-${this.seq}`;
    this.seq += 1;
    return id;
  }

  seedUser(user: AuthenticatedUserSummary): void {
    this.users.set(user.id, user);
  }
}

export class InMemoryUserRepository implements UserRepository {
  constructor(private readonly state: InMemoryBackendState) {}

  async findUserById(userId: string): Promise<AuthenticatedUserSummary | null> {
    return this.state.users.get(userId) ?? null;
  }

  async updateUserName(userId: string, name: string): Promise<AuthenticatedUserSummary> {
    const existing = this.state.users.get(userId);
    if (!existing) throw new Error("User not found");
    const updated = { ...existing, name };
    this.state.users.set(userId, updated);
    return updated;
  }

  async getPreferences(userId: string): Promise<UserPreferencesDto | null> {
    return this.state.preferences.get(userId) ?? null;
  }

  async upsertPreferences(
    userId: string,
    input: UserPreferencesUpsertInput,
  ): Promise<UserPreferencesDto> {
    const existing = this.state.preferences.get(userId);
    const next: UserPreferencesDto = {
      locale: input.locale ?? existing?.locale ?? "vi",
      theme: input.theme ?? existing?.theme ?? "dark",
      reducedMotion: input.reducedMotion ?? existing?.reducedMotion ?? false,
      compactDensity: input.compactDensity ?? existing?.compactDensity ?? false,
      graphicsQuality:
        input.graphicsQuality ?? existing?.graphicsQuality ?? "balanced",
      schemaVersion: 1,
      updatedAtIso: new Date().toISOString(),
    };
    this.state.preferences.set(userId, next);
    return next;
  }

  async deleteUserCascade(userId: string): Promise<void> {
    this.state.users.delete(userId);
    this.state.preferences.delete(userId);
    for (const key of [...this.state.progress.keys()]) {
      if (key.startsWith(`${userId}::`)) this.state.progress.delete(key);
    }
    this.state.quizAttempts = this.state.quizAttempts.filter(
      (a) => a.userId !== userId,
    );
    this.state.challenges = this.state.challenges.filter(
      (c) => c.userId !== userId,
    );
    for (const [archId, rec] of [...this.state.architectures.entries()]) {
      if (rec.ownerId === userId) {
        this.state.architectures.delete(archId);
        this.state.versions.delete(archId);
      }
    }
    for (const [shareId, rec] of [...this.state.shares.entries()]) {
      if (rec.ownerId === userId) this.state.shares.delete(shareId);
    }
    this.state.unlockedAchievements.delete(userId);
  }
}

export class InMemoryLearningRepository implements LearningRepository {
  constructor(private readonly state: InMemoryBackendState) {}

  private key(userId: string, lessonId: string): string {
    return `${userId}::${lessonId}`;
  }

  async listProgressByUser(userId: string): Promise<LessonProgressDto[]> {
    const out: LessonProgressDto[] = [];
    for (const [key, value] of this.state.progress.entries()) {
      if (key.startsWith(`${userId}::`)) out.push(value);
    }
    return out;
  }

  async getProgress(
    userId: string,
    lessonId: string,
  ): Promise<LessonProgressDto | null> {
    return this.state.progress.get(this.key(userId, lessonId)) ?? null;
  }

  async upsertProgress(
    data: LessonProgressUpsertData,
  ): Promise<LessonProgressDto> {
    const existing = this.state.progress.get(this.key(data.userId, data.lessonId));
    const mergedSteps = Array.from(
      new Set([...(existing?.completedStepIds ?? []), ...data.completedStepIds]),
    );
    const mergedExp = Array.from(
      new Set([...(existing?.experimentedIds ?? []), ...data.experimentedIds]),
    );

    const next: LessonProgressDto = {
      lessonId: data.lessonId,
      lessonSchemaVersion: data.lessonSchemaVersion,
      visited: (existing?.visited ?? false) || data.visited,
      completedStepIds: mergedSteps,
      experimentedIds: mergedExp,
      challengePassed: existing?.challengePassed ?? false,
      challengeVerified: existing?.challengeVerified ?? false,
      bestQuizScore: existing?.bestQuizScore ?? null,
      quizTotalQuestions: existing?.quizTotalQuestions ?? 0,
      completedAtIso: existing?.completedAtIso ?? null,
      updatedAtIso: new Date().toISOString(),
    };
    this.state.progress.set(this.key(data.userId, data.lessonId), next);
    return next;
  }

  async recordQuizAttemptAndSyncProgress(data: RecordQuizAttemptData): Promise<{
    readonly attempt: QuizAttemptDto;
    readonly progress: LessonProgressDto;
  }> {
    const attempt: QuizAttemptDto = {
      id: this.state.nextId("quiz"),
      lessonId: data.lessonId,
      lessonSchemaVersion: data.lessonSchemaVersion,
      score: data.score,
      totalQuestions: data.totalQuestions,
      passed: data.passed,
      gradedBreakdown: data.gradedBreakdown,
      source: data.source,
      createdAtIso: new Date().toISOString(),
    };
    this.state.quizAttempts.unshift({ ...attempt, userId: data.userId });

    const existing = this.state.progress.get(this.key(data.userId, data.lessonId));
    const bestScore =
      existing?.bestQuizScore !== null && existing?.bestQuizScore !== undefined
        ? Math.max(existing.bestQuizScore, data.score)
        : data.score;
    const isNowComplete =
      (existing?.challengePassed ?? false) &&
      bestScore >= Math.ceil(data.totalQuestions * 0.6);

    const progress: LessonProgressDto = {
      lessonId: data.lessonId,
      lessonSchemaVersion: data.lessonSchemaVersion,
      visited: true,
      completedStepIds: existing?.completedStepIds ?? [],
      experimentedIds: existing?.experimentedIds ?? [],
      challengePassed: existing?.challengePassed ?? false,
      challengeVerified: existing?.challengeVerified ?? false,
      bestQuizScore: bestScore,
      quizTotalQuestions: data.totalQuestions,
      completedAtIso:
        existing?.completedAtIso ??
        (isNowComplete ? new Date().toISOString() : null),
      updatedAtIso: new Date().toISOString(),
    };
    this.state.progress.set(this.key(data.userId, data.lessonId), progress);
    return { attempt, progress };
  }

  async listQuizAttempts(
    userId: string,
    lessonId?: string,
  ): Promise<QuizAttemptDto[]> {
    return this.state.quizAttempts.filter(
      (a) => a.userId === userId && (!lessonId || a.lessonId === lessonId),
    );
  }
}

export class InMemoryChallengeRepository implements ChallengeRepository {
  constructor(private readonly state: InMemoryBackendState) {}

  async recordAttemptAndUpdateProgress(
    data: RecordChallengeAttemptData,
  ): Promise<ChallengeAttemptDto> {
    const attempt: ChallengeAttemptDto = {
      id: this.state.nextId("chal"),
      lessonId: data.lessonId,
      challengeKey: data.challengeKey,
      lessonSchemaVersion: data.lessonSchemaVersion,
      verificationStatus: data.verificationStatus,
      clientClaimedPass: data.clientClaimedPass,
      serverVerifiedPass: data.serverVerifiedPass,
      verifiedMetrics: data.verifiedMetrics,
      reportedMetrics: data.reportedMetrics,
      verificationNotes: data.verificationNotes,
      source: data.source,
      createdAtIso: new Date().toISOString(),
    };
    this.state.challenges.unshift({ ...attempt, userId: data.userId });

    const key = `${data.userId}::${data.lessonId}`;
    const existing = this.state.progress.get(key);
    const canCreditClientClaim = !data.requiresServerVerification;
    const nextPassed =
      (existing?.challengePassed ?? false) ||
      data.serverVerifiedPass ||
      (canCreditClientClaim && data.clientClaimedPass);
    const nextVerified =
      (existing?.challengeVerified ?? false) || data.serverVerifiedPass;

    this.state.progress.set(key, {
      lessonId: data.lessonId,
      lessonSchemaVersion: data.lessonSchemaVersion,
      visited: true,
      completedStepIds: existing?.completedStepIds ?? [],
      experimentedIds: existing?.experimentedIds ?? [],
      challengePassed: nextPassed,
      challengeVerified: nextVerified,
      bestQuizScore: existing?.bestQuizScore ?? null,
      quizTotalQuestions: existing?.quizTotalQuestions ?? 0,
      completedAtIso: existing?.completedAtIso ?? null,
      updatedAtIso: new Date().toISOString(),
    });
    return attempt;
  }

  async listAttempts(
    userId: string,
    lessonId?: string,
  ): Promise<ChallengeAttemptDto[]> {
    return this.state.challenges.filter(
      (c) => c.userId === userId && (!lessonId || c.lessonId === lessonId),
    );
  }
}

export class InMemoryArchitectureRepository implements ArchitectureRepository {
  constructor(private readonly state: InMemoryBackendState) {}

  async listByUser(userId: string): Promise<SavedArchitectureDto[]> {
    return [...this.state.architectures.values()]
      .filter((r) => r.ownerId === userId)
      .map((r) => r.architecture);
  }

  async findByIdWithOwner(
    architectureId: string,
  ): Promise<SavedArchitectureRecord | null> {
    return this.state.architectures.get(architectureId) ?? null;
  }

  async createWithInitialVersion(
    data: ArchitectureCreateData,
  ): Promise<SavedArchitectureDto> {
    const id = this.state.nextId("arch");
    const nowIso = new Date().toISOString();
    const architecture: SavedArchitectureDto = {
      id,
      slug: data.slug,
      title: data.title,
      description: data.description,
      category: data.category,
      sourceLessonId: data.sourceLessonId,
      visibility: data.visibility,
      schemaVersion: data.document.schemaVersion,
      currentVersion: 1,
      latestDocument: data.document,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    this.state.architectures.set(id, { ownerId: data.userId, architecture });
    this.state.versions.set(id, [
      {
        id: this.state.nextId("ver"),
        architectureId: id,
        versionNumber: 1,
        schemaVersion: data.document.schemaVersion,
        changeSummary: data.changeSummary,
        document: data.document,
        checksum: data.checksum,
        createdAtIso: nowIso,
      },
    ]);
    return architecture;
  }

  async updateWithOptionalVersion(
    architectureId: string,
    data: ArchitectureUpdateData,
  ): Promise<SavedArchitectureDto> {
    const rec = this.state.architectures.get(architectureId);
    if (!rec) throw new Error("Not found");
    if (
      data.expectedVersion !== undefined &&
      rec.architecture.currentVersion !== data.expectedVersion
    ) {
      throw new ConflictError(
        `Version conflict: expected v${data.expectedVersion}, but server is at v${rec.architecture.currentVersion}.`,
        [String(rec.architecture.currentVersion)],
      );
    }
    const nowIso = new Date().toISOString();
    const nextVersion = data.document
      ? rec.architecture.currentVersion + 1
      : rec.architecture.currentVersion;

    if (data.document && data.checksum) {
      const vers = this.state.versions.get(architectureId) ?? [];
      vers.unshift({
        id: this.state.nextId("ver"),
        architectureId,
        versionNumber: nextVersion,
        schemaVersion: data.document.schemaVersion,
        changeSummary: data.changeSummary ?? `Version ${nextVersion}`,
        document: data.document,
        checksum: data.checksum,
        createdAtIso: nowIso,
      });
      this.state.versions.set(architectureId, vers);
    }

    const updated: SavedArchitectureDto = {
      ...rec.architecture,
      title: data.title ?? rec.architecture.title,
      description: data.description ?? rec.architecture.description,
      category: data.category ?? rec.architecture.category,
      visibility: data.visibility ?? rec.architecture.visibility,
      currentVersion: nextVersion,
      latestDocument: data.document ?? rec.architecture.latestDocument,
      updatedAtIso: nowIso,
    };
    this.state.architectures.set(architectureId, {
      ownerId: rec.ownerId,
      architecture: updated,
    });
    return updated;
  }

  async deleteById(architectureId: string): Promise<void> {
    this.state.architectures.delete(architectureId);
    this.state.versions.delete(architectureId);
    for (const [shareId, share] of [...this.state.shares.entries()]) {
      if (share.architectureId === architectureId) {
        this.state.shares.delete(shareId);
      }
    }
  }

  async listVersions(architectureId: string): Promise<ArchitectureVersionDto[]> {
    return this.state.versions.get(architectureId) ?? [];
  }

  async findVersion(
    architectureId: string,
    versionNumber: number,
  ): Promise<ArchitectureVersionDto | null> {
    const vers = this.state.versions.get(architectureId) ?? [];
    return vers.find((v) => v.versionNumber === versionNumber) ?? null;
  }

  async listShares(architectureId: string): Promise<SharedArchitectureDto[]> {
    return [...this.state.shares.values()]
      .filter((s) => s.architectureId === architectureId)
      .map((s) => ({
        id: s.id,
        architectureId: s.architectureId,
        shareToken: s.shareToken,
        visibility: s.visibility,
        allowFork: s.allowFork,
        pinnedVersion: s.pinnedVersion,
        expiresAtIso: s.expiresAt ? s.expiresAt.toISOString() : null,
        revokedAtIso: s.revokedAt ? s.revokedAt.toISOString() : null,
        viewCount: s.viewCount,
        createdAtIso: s.createdAt.toISOString(),
      }));
  }

  async findShareById(shareId: string): Promise<SharedArchitectureRecord | null> {
    return this.state.shares.get(shareId) ?? null;
  }

  async createShare(data: CreateShareData): Promise<SharedArchitectureDto> {
    const id = this.state.nextId("share");
    const rec: SharedArchitectureRecord = {
      id,
      architectureId: data.architectureId,
      ownerId: data.ownerId,
      shareToken: data.shareToken,
      visibility: data.visibility,
      allowFork: data.allowFork,
      pinnedVersion: data.pinnedVersion,
      expiresAt: data.expiresAt,
      revokedAt: null,
      viewCount: 0,
      createdAt: new Date(),
    };
    this.state.shares.set(id, rec);
    return {
      id: rec.id,
      architectureId: rec.architectureId,
      shareToken: rec.shareToken,
      visibility: rec.visibility,
      allowFork: rec.allowFork,
      pinnedVersion: rec.pinnedVersion,
      expiresAtIso: rec.expiresAt ? rec.expiresAt.toISOString() : null,
      revokedAtIso: null,
      viewCount: 0,
      createdAtIso: rec.createdAt.toISOString(),
    };
  }

  async updateShare(
    shareId: string,
    data: UpdateShareData,
  ): Promise<SharedArchitectureDto> {
    const rec = this.state.shares.get(shareId);
    if (!rec) throw new Error("Share not found");
    const updated: SharedArchitectureRecord = {
      ...rec,
      visibility: data.visibility ?? rec.visibility,
      allowFork: data.allowFork ?? rec.allowFork,
      revokedAt:
        data.revokedAt === undefined ? rec.revokedAt : data.revokedAt,
    };
    this.state.shares.set(shareId, updated);
    return {
      id: updated.id,
      architectureId: updated.architectureId,
      shareToken: updated.shareToken,
      visibility: updated.visibility,
      allowFork: updated.allowFork,
      pinnedVersion: updated.pinnedVersion,
      expiresAtIso: updated.expiresAt ? updated.expiresAt.toISOString() : null,
      revokedAtIso: updated.revokedAt ? updated.revokedAt.toISOString() : null,
      viewCount: updated.viewCount,
      createdAtIso: updated.createdAt.toISOString(),
    };
  }

  async deleteShare(shareId: string): Promise<void> {
    this.state.shares.delete(shareId);
  }

  async resolvePublicShareByToken(
    shareToken: string,
    options?: { readonly incrementViewCount?: boolean },
  ): Promise<PublicSharedArchitectureDto | null> {
    const share = [...this.state.shares.values()].find(
      (s) => s.shareToken === shareToken,
    );
    if (!share) return null;
    if (share.revokedAt !== null) return null;
    if (share.expiresAt && share.expiresAt.getTime() <= Date.now()) return null;
    const archRec = this.state.architectures.get(share.architectureId);
    if (!archRec) return null;
    if (
      share.visibility === "PRIVATE" ||
      archRec.architecture.visibility === "PRIVATE"
    ) {
      return null;
    }

    const owner = this.state.users.get(share.ownerId);
    let doc: ArchitectureDocument = archRec.architecture.latestDocument;
    let verNum = archRec.architecture.currentVersion;
    if (share.pinnedVersion !== null) {
      const pinned = (this.state.versions.get(share.architectureId) ?? []).find(
        (v) => v.versionNumber === share.pinnedVersion,
      );
      if (pinned) {
        doc = pinned.document;
        verNum = pinned.versionNumber;
      }
    }

    const incrementViewCount = options?.incrementViewCount ?? true;
    const nextViewCount = incrementViewCount ? share.viewCount + 1 : share.viewCount;
    if (incrementViewCount) {
      const updatedShare: SharedArchitectureRecord = {
        ...share,
        viewCount: nextViewCount,
      };
      this.state.shares.set(share.id, updatedShare);
    }

    return {
      shareToken: share.shareToken,
      title: archRec.architecture.title,
      description: archRec.architecture.description,
      category: archRec.architecture.category,
      authorDisplayName: owner?.name?.trim() || "SystemVerse Learner",
      visibility: share.visibility === "PUBLIC" ? "PUBLIC" : "UNLISTED",
      allowFork: share.allowFork,
      versionNumber: verNum,
      document: doc,
      viewCount: nextViewCount,
      createdAtIso: share.createdAt.toISOString(),
    };
  }

  async countUserArchitectures(userId: string): Promise<number> {
    return [...this.state.architectures.values()].filter(
      (a) => a.ownerId === userId,
    ).length;
  }

  async countUserShares(userId: string): Promise<number> {
    return [...this.state.shares.values()].filter(
      (s) => s.ownerId === userId && s.revokedAt === null,
    ).length;
  }
}

export class InMemoryAchievementRepository implements AchievementRepository {
  constructor(private readonly state: InMemoryBackendState) {}

  async ensureCatalogSynced(): Promise<void> {
    // In-memory catalog is static ACHIEVEMENT_CATALOG
  }

  async listForUser(userId: string): Promise<AchievementDto[]> {
    const map = this.state.unlockedAchievements.get(userId) ?? new Map();
    return ACHIEVEMENT_CATALOG.map((def) => ({
      code: def.code,
      titleVi: def.titleVi,
      titleEn: def.titleEn,
      descriptionVi: def.descriptionVi,
      descriptionEn: def.descriptionEn,
      category: def.category,
      points: def.points,
      unlockedAtIso: map.get(def.code) ?? null,
    }));
  }

  async getStatsForUser(userId: string): Promise<AchievementStatsSnapshot> {
    const visitedLessonsCount = [...this.state.progress.entries()].filter(
      ([k, v]) => k.startsWith(`${userId}::`) && v.visited,
    ).length;

    const passedLessonIds = new Set(
      this.state.quizAttempts
        .filter((a) => a.userId === userId && a.passed)
        .map((a) => a.lessonId),
    );

    const verifiedChallengeCount = this.state.challenges.filter(
      (c) => c.userId === userId && c.serverVerifiedPass,
    ).length;

    const savedArchitecturesCount = [...this.state.architectures.values()].filter(
      (a) => a.ownerId === userId,
    ).length;

    const activeSharesCount = [...this.state.shares.values()].filter(
      (s) => s.ownerId === userId && s.revokedAt === null,
    ).length;

    const guestMigratedQuizCount = this.state.quizAttempts.filter(
      (a) => a.userId === userId && a.source === "GUEST_MIGRATION",
    ).length;

    return {
      visitedLessonsCount,
      passedQuizzesDistinctCount: passedLessonIds.size,
      verifiedChallengeCount,
      savedArchitecturesCount,
      activeSharesCount,
      guestMigratedQuizCount,
    };
  }

  async unlockAchievements(
    userId: string,
    codes: ReadonlyArray<string>,
  ): Promise<string[]> {
    let map = this.state.unlockedAchievements.get(userId);
    if (!map) {
      map = new Map();
      this.state.unlockedAchievements.set(userId, map);
    }
    const unlocked: string[] = [];
    for (const code of codes) {
      if (!map.has(code)) {
        map.set(code, new Date().toISOString());
        unlocked.push(code);
      }
    }
    return unlocked;
  }
}
