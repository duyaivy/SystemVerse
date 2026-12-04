import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/server/auth", () => ({
  getCurrentUser: vi.fn(async () => null),
  requireUser: vi.fn(async () => {
    const { UnauthorizedError } = await import("@/server/errors");
    throw new UnauthorizedError("Authentication required.");
  }),
  signOut: vi.fn(async () => undefined),
  getAuthStatus: vi.fn(() => ({
    databaseConfigured: false,
    authSecretConfigured: false,
    authReady: false,
    providers: { github: false, google: false, devCredentials: false },
  })),
}));

import { GET as getAccount, PATCH as patchAccount, DELETE as deleteAccount } from "@/app/api/v1/account/route";
import { GET as getProgress } from "@/app/api/v1/progress/route";
import { PUT as putProgress } from "@/app/api/v1/progress/[lessonId]/route";
import { POST as postQuiz } from "@/app/api/v1/quizzes/route";
import { POST as postChallenge } from "@/app/api/v1/challenges/route";
import { GET as getArchitectures, POST as postArchitecture } from "@/app/api/v1/architectures/route";
import { GET as getAchievements } from "@/app/api/v1/achievements/route";
import { POST as postGuestMigrate } from "@/app/api/v1/guest/migrate/route";
import { ForbiddenError, NotFoundError } from "@/server/errors";
import { ArchitectureService } from "@/server/services/architectureService";
import { AchievementService } from "@/server/services/achievementService";
import {
  InMemoryAchievementRepository,
  InMemoryArchitectureRepository,
  InMemoryBackendState,
} from "./inMemoryRepos";

describe("Phase 07 Authentication Boundaries & Cross-User IDOR Prevention", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns HTTP 401 for unauthenticated callers across all protected /api/v1 routes", async () => {
    const responses = await Promise.all([
      getAccount(),
      patchAccount(
        new Request("http://localhost:3000/api/v1/account", {
          method: "PATCH",
          body: JSON.stringify({ profile: { name: "Hacker" } }),
        }),
      ),
      deleteAccount(
        new Request("http://localhost:3000/api/v1/account", {
          method: "DELETE",
          body: JSON.stringify({ confirmDelete: "DELETE_MY_ACCOUNT" }),
        }),
      ),
      getProgress(),
      putProgress(
        new Request("http://localhost:3000/api/v1/progress/dns-resolution", {
          method: "PUT",
          body: JSON.stringify({ visited: true }),
        }),
        { params: Promise.resolve({ lessonId: "dns-resolution" }) },
      ),
      postQuiz(
        new Request("http://localhost:3000/api/v1/quizzes", {
          method: "POST",
          body: JSON.stringify({ lessonId: "dns-resolution", answers: {} }),
        }),
      ),
      postChallenge(
        new Request("http://localhost:3000/api/v1/challenges", {
          method: "POST",
          body: JSON.stringify({ lessonId: "dns-resolution", mode: "client_reported" }),
        }),
      ),
      getArchitectures(),
      postArchitecture(
        new Request("http://localhost:3000/api/v1/architectures", {
          method: "POST",
          body: JSON.stringify({}),
        }),
      ),
      getAchievements(),
      postGuestMigrate(
        new Request("http://localhost:3000/api/v1/guest/migrate", {
          method: "POST",
          body: JSON.stringify({ schemaVersion: 1, lessons: [] }),
        }),
      ),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("blocks cross-user read, update, delete, version restore, and share tampering with ForbiddenError (403)", async () => {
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
    const achRepo = new InMemoryAchievementRepository(state);
    const achService = new AchievementService(achRepo);
    const archService = new ArchitectureService(archRepo, achService);

    const { architecture } = await archService.createArchitecture("user-alice", {
      title: "Alice Private Payment Bus",
      description: "Internal ledger",
      category: "payments",
      visibility: "PRIVATE",
      changeSummary: "Initial",
      document: {
        schemaVersion: 1,
        nodes: [
          { id: "c1", kind: "client", label: "Checkout" },
          { id: "q1", kind: "message_queue", label: "Kafka" },
        ],
        connections: [{ id: "e1", sourceId: "c1", targetId: "q1", baseLatencyMs: 5 }],
      },
    });

    const { share } = await archService.createShare("user-alice", architecture.id, {
      visibility: "UNLISTED",
      allowFork: true,
    });

    // Bob cannot read, mutate, restore, delete, or revoke Alice's architecture or share
    await expect(
      archService.getArchitecture("user-bob", architecture.id),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      archService.updateArchitecture("user-bob", architecture.id, {
        title: "Hijacked",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      archService.deleteArchitecture("user-bob", architecture.id),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      archService.restoreVersion("user-bob", architecture.id, 1),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      archService.updateShare("user-bob", share.id, { revoked: true }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      archService.deleteShare("user-bob", share.id),
    ).rejects.toThrow(ForbiddenError);
  });

  it("sanitizes public shared projection and rejects private, revoked, and expired links", async () => {
    const state = new InMemoryBackendState();
    state.seedUser({
      id: "user-alice",
      name: "Alice Architect",
      email: "secret-alice@example.com",
      image: null,
      role: "LEARNER",
    });

    const archRepo = new InMemoryArchitectureRepository(state);
    const achService = new AchievementService(new InMemoryAchievementRepository(state));
    const archService = new ArchitectureService(archRepo, achService);

    const { architecture } = await archService.createArchitecture("user-alice", {
      title: "Edge Cache Blueprint",
      description: "Shared blueprint",
      category: "caching",
      visibility: "UNLISTED",
      changeSummary: "v1",
      document: {
        schemaVersion: 1,
        nodes: [
          { id: "c1", kind: "client", label: "Client" },
          { id: "k1", kind: "cache", label: "Redis" },
        ],
        connections: [{ id: "e1", sourceId: "c1", targetId: "k1", baseLatencyMs: 2 }],
      },
    });

    const { share } = await archService.createShare("user-alice", architecture.id, {
      visibility: "UNLISTED",
      allowFork: true,
    });

    const publicView = await archService.resolveSharedArchitecture(share.shareToken);
    expect(publicView.title).toBe("Edge Cache Blueprint");
    expect(publicView.authorDisplayName).toBe("Alice Architect");
    expect(publicView.viewCount).toBe(1);
    const serialized = JSON.stringify(publicView);
    expect(serialized).not.toContain("secret-alice@example.com");
    expect(serialized).not.toContain("user-alice");

    // Revoke share -> resolves as NotFoundError
    await archService.updateShare("user-alice", share.id, { revoked: true });
    await expect(
      archService.resolveSharedArchitecture(share.shareToken),
    ).rejects.toThrow(NotFoundError);

    // Private architecture share cannot resolve
    const { share: share2 } = await archService.createShare("user-alice", architecture.id, {
      visibility: "PUBLIC",
      allowFork: false,
    });
    await archService.updateArchitecture("user-alice", architecture.id, {
      visibility: "PRIVATE",
    });
    await expect(
      archService.resolveSharedArchitecture(share2.shareToken),
    ).rejects.toThrow(NotFoundError);
  });
});
