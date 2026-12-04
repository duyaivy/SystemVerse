import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const mockRequireUser = vi.fn();
vi.mock("@/server/auth", () => ({
  getCurrentUser: vi.fn(async () => null),
  requireUser: () => mockRequireUser(),
  signOut: vi.fn(async () => undefined),
  getAuthStatus: vi.fn(() => ({
    databaseConfigured: false,
    authSecretConfigured: false,
    authReady: false,
    providers: { github: false, google: false, devCredentials: false },
  })),
}));

import { POST as postDuplicateShared } from "@/app/api/v1/shared/[token]/duplicate/route";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from "@/server/errors";
import { AchievementService } from "@/server/services/achievementService";
import { ArchitectureService } from "@/server/services/architectureService";
import { cloneTemplateDocument } from "@/lib/playground/templates";
import {
  InMemoryAchievementRepository,
  InMemoryArchitectureRepository,
  InMemoryBackendState,
} from "./inMemoryRepos";

describe("Phase 08 Persistence Optimistic Concurrency & Shared Duplicate Authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces optimistic concurrency with expectedVersion and throws ConflictError (409) on stale version", async () => {
    const state = new InMemoryBackendState();
    state.seedUser({
      id: "user-alice",
      name: "Alice",
      email: "alice@example.com",
      image: null,
      role: "LEARNER",
    });

    const archRepo = new InMemoryArchitectureRepository(state);
    const achService = new AchievementService(new InMemoryAchievementRepository(state));
    const archService = new ArchitectureService(archRepo, achService);

    const docV1 = cloneTemplateDocument("three-tier-web");
    const created = await archService.createArchitecture("user-alice", {
      title: "v2 Multi-Tier Blueprint",
      description: "Initial",
      category: "playground",
      visibility: "PRIVATE",
      changeSummary: "v1",
      document: docV1,
    });
    expect(created.architecture.currentVersion).toBe(1);
    expect(created.architecture.schemaVersion).toBe(2);

    // Matching expectedVersion succeeds -> increments to v2
    const docV2 = cloneTemplateDocument("edge-cdn-microservices");
    const updated = await archService.updateArchitecture(
      "user-alice",
      created.architecture.id,
      {
        expectedVersion: 1,
        changeSummary: "Upgraded to edge CDN",
        document: docV2,
      },
    );
    expect(updated.currentVersion).toBe(2);

    // Stale expectedVersion: 1 fails with ConflictError (409)
    await expect(
      archService.updateArchitecture("user-alice", created.architecture.id, {
        expectedVersion: 1,
        changeSummary: "Stale client overwrite",
        document: docV1,
      }),
    ).rejects.toThrow(ConflictError);

    // Force-save (omitting expectedVersion) succeeds non-destructively -> v3
    const forceSaved = await archService.updateArchitecture(
      "user-alice",
      created.architecture.id,
      {
        changeSummary: "Force resolved conflict",
        document: docV1,
      },
    );
    expect(forceSaved.currentVersion).toBe(3);
  });

  it("enforces authentication and allowFork authorization on duplicating shared architectures", async () => {
    // 1. Unauthenticated route call returns HTTP 401
    mockRequireUser.mockRejectedValueOnce(new UnauthorizedError("Authentication required."));
    const unauthRes = await postDuplicateShared(
      new Request("http://localhost:3000/api/v1/shared/some-token/duplicate", {
        method: "POST",
      }),
      { params: Promise.resolve({ token: "some-token" }) },
    );
    expect(unauthRes.status).toBe(401);

    // 2. Service-level allowFork & visibility rules
    const state = new InMemoryBackendState();
    state.seedUser({
      id: "user-alice",
      name: "Alice",
      email: "alice@example.com",
      image: null,
      role: "LEARNER",
    });
    state.seedUser({
      id: "user-bob",
      name: "Bob",
      email: "bob@example.com",
      image: null,
      role: "LEARNER",
    });

    const archRepo = new InMemoryArchitectureRepository(state);
    const achService = new AchievementService(new InMemoryAchievementRepository(state));
    const archService = new ArchitectureService(archRepo, achService);

    const { architecture } = await archService.createArchitecture("user-alice", {
      title: "Payment Pipeline",
      description: "Shared blueprint",
      category: "resilience",
      visibility: "PUBLIC",
      changeSummary: "v1",
      document: cloneTemplateDocument("resilient-payments"),
    });

    const { share: forkAllowedShare } = await archService.createShare(
      "user-alice",
      architecture.id,
      { visibility: "PUBLIC", allowFork: true },
    );

    const { share: readOnlyShare } = await archService.createShare(
      "user-alice",
      architecture.id,
      { visibility: "UNLISTED", allowFork: false },
    );

    // Bob duplicates fork-allowed share -> gets his own PRIVATE copy
    const duplicated = await archService.duplicateSharedArchitecture(
      "user-bob",
      forkAllowedShare.shareToken,
    );
    expect(duplicated.architecture.title).toBe("Payment Pipeline (Copy)");
    expect(duplicated.architecture.visibility).toBe("PRIVATE");
    expect(duplicated.architecture.id).not.toBe(architecture.id);

    const bobList = await archService.listUserArchitectures("user-bob");
    expect(bobList).toHaveLength(1);
    expect(bobList[0]?.latestDocument.nodes).toHaveLength(
      architecture.latestDocument.nodes.length,
    );

    // Bob cannot duplicate readOnlyShare (allowFork: false) -> 403 ForbiddenError
    await expect(
      archService.duplicateSharedArchitecture("user-bob", readOnlyShare.shareToken),
    ).rejects.toThrow(ForbiddenError);

    // Revoked share -> 404 NotFoundError
    await archService.updateShare("user-alice", forkAllowedShare.id, {
      revoked: true,
    });
    await expect(
      archService.duplicateSharedArchitecture("user-bob", forkAllowedShare.shareToken),
    ).rejects.toThrow(NotFoundError);
  });
});
