import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { Prisma } from "@prisma/client";
import { assertSameOriginRequest } from "@/server/http";
import { sanitizeActionError } from "@/server/errors";
import { SubmitChallengeAttemptSchema } from "@/server/validation/challenge";
import { ArchitectureDocumentSchema } from "@/lib/backendContracts";
import { parseUntrustedArchitectureJson } from "@/lib/playground/serialization";
import { sanitizeCallbackUrl } from "@/components/auth/SignInClient";
import { ChallengeService } from "@/server/services/challengeService";
import { AchievementService } from "@/server/services/achievementService";
import {
  ArchitectureService,
  MAX_ARCHITECTURES_PER_USER,
  MAX_SHARES_PER_USER,
} from "@/server/services/architectureService";
import { PUBLISHED_FUNDAMENTAL_LESSONS } from "@/content/learning/registry";
import {
  InMemoryAchievementRepository,
  InMemoryArchitectureRepository,
  InMemoryBackendState,
  InMemoryChallengeRepository,
} from "../../integration/inMemoryRepos";

describe("Phase 11 Security Hardening Regressions (SEC-01..SEC-10, T-SEC-01)", () => {
  it("SEC-02: rejects oversized DES replay budgets and prototype-polluting metric keys", () => {
    const overBudget = SubmitChallengeAttemptSchema.safeParse({
      lessonId: "t2-12-round-robin",
      mode: "des_replay",
      desReplay: {
        durationMs: 8_000,
        overrides: { rps: 1_501 },
      },
    });
    expect(overBudget.success).toBe(false);

    const combinedBudget = SubmitChallengeAttemptSchema.safeParse({
      lessonId: "t2-12-round-robin",
      mode: "des_replay",
      desReplay: {
        durationMs: 8_000,
        overrides: { rps: 1_500 },
      },
    });
    expect(combinedBudget.success).toBe(true);

    const overCombined = SubmitChallengeAttemptSchema.safeParse({
      lessonId: "t2-12-round-robin",
      mode: "des_replay",
      desReplay: {
        durationMs: 8_500,
        overrides: { rps: 1_500 },
      },
    });
    expect(overCombined.success).toBe(false);

    const protoKeyMetric = SubmitChallengeAttemptSchema.safeParse({
      lessonId: "t1-01-client-server-architecture",
      mode: "client_reported",
      reportedMetrics: JSON.parse('{"__proto__": 123}'),
    });
    expect(protoKeyMetric.success).toBe(false);
  });

  it("SEC-06: blocks cross-site and mismatched Origin requests while permitting same-origin", () => {
    const crossSiteReq = new Request("https://systemverse.local/api/v1/architectures", {
      method: "POST",
      headers: {
        host: "systemverse.local",
        origin: "https://systemverse.local",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(() => assertSameOriginRequest(crossSiteReq)).toThrow();

    const mismatchedOrigin = new Request("https://systemverse.local/api/v1/architectures", {
      method: "POST",
      headers: {
        host: "systemverse.local",
        origin: "https://evil.example",
      },
    });
    expect(() => assertSameOriginRequest(mismatchedOrigin)).toThrow();

    const sameOriginReq = new Request("https://systemverse.local/api/v1/architectures", {
      method: "POST",
      headers: {
        host: "systemverse.local",
        origin: "https://systemverse.local",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(() => assertSameOriginRequest(sameOriginReq)).not.toThrow();
  });

  it("SEC-04 / SEC-08: fails closed on deeply nested payloads and rejects __proto__ keys during JSON import", () => {
    let deep: Record<string, unknown> = { ok: true };
    for (let i = 0; i < 20; i += 1) {
      deep = { nested: deep };
    }
    const baseDoc = {
      schemaVersion: 2,
      nodes: [
        {
          id: "c1",
          kind: "client",
          label: "Client",
          position: { x: 10, y: 50 },
          config: deep,
        },
        {
          id: "db1",
          kind: "sql_database",
          label: "DB",
          position: { x: 80, y: 50 },
          config: { isTerminal: true },
        },
      ],
      connections: [{ id: "e1", sourceId: "c1", targetId: "db1", baseLatencyMs: 5 }],
    };
    expect(ArchitectureDocumentSchema.safeParse(baseDoc).success).toBe(false);

    // JSON string containing own "__proto__" key on import must fail strict Zod validation
    const poisonedJson = JSON.stringify({
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Client", position: { x: 10, y: 50 }, config: {} },
        { id: "db1", kind: "sql_database", label: "DB", position: { x: 80, y: 50 }, config: { isTerminal: true } },
      ],
      connections: [{ id: "e1", sourceId: "c1", targetId: "db1", baseLatencyMs: 5 }],
    }).replace('"config":{}', '"config":{"__proto__":{"polluted":true}}');

    expect(() => parseUntrustedArchitectureJson(poisonedJson)).toThrow();
  });

  it("SEC-05 / SEC-07: sanitizes auth callback URLs against open redirects and strips raw DB errors", () => {
    expect(sanitizeCallbackUrl("//evil.example/steal")).toBe("/settings");
    expect(sanitizeCallbackUrl("https://evil.example")).toBe("/settings");
    expect(sanitizeCallbackUrl("javascript:alert(1)")).toBe("/settings");
    expect(sanitizeCallbackUrl("/\\evil.example")).toBe("/settings");
    expect(sanitizeCallbackUrl("/dashboard?tab=1")).toBe("/dashboard?tab=1");

    const prismaErr = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed on table user_email at postgresql://secret:pass@db:5432",
      { code: "P2002", clientVersion: "6.0.0" },
    );
    const sanitized = sanitizeActionError(prismaErr, "Safe fallback");
    expect(sanitized).not.toContain("postgresql://");
    expect(sanitized).not.toContain("secret:pass");

    const unknownErr = new Error("SELECT * FROM users WHERE password_hash = 'abc'");
    expect(sanitizeActionError(unknownErr, "Failed safely.")).toBe("Failed safely.");
  });

  it("SEC-09: blocks forged client_reported challenge completions on DES-backed lessons while logging UNVERIFIED attempt", async () => {
    const state = new InMemoryBackendState();
    const challengeRepo = new InMemoryChallengeRepository(state);
    const achRepo = new InMemoryAchievementRepository(state);
    const achService = new AchievementService(achRepo);
    const challengeService = new ChallengeService(challengeRepo, achService);

    const desLesson = PUBLISHED_FUNDAMENTAL_LESSONS.find(
      (l) => l.visualization.kind === "des_topology",
    )!;
    const result = await challengeService.submitChallengeAttempt("user-attacker", {
      lessonId: desLesson.id,
      mode: "client_reported",
      clientClaimedPass: true,
      reportedMetrics: { p95LatencyMs: 5 },
    });

    expect(result.attempt.verificationStatus).toBe("UNVERIFIED");
    expect(result.attempt.serverVerifiedPass).toBe(false);
    const progress = state.progress.get(`user-attacker:${desLesson.id}`);
    expect(progress?.challengePassed ?? false).toBe(false);
    expect(progress?.completedAtIso ?? null).toBeNull();
  });

  it("SEC-10: enforces per-user architecture/share quotas and never increments share viewCount during duplication", async () => {
    const state = new InMemoryBackendState();
    const archRepo = new InMemoryArchitectureRepository(state);
    const achService = new AchievementService(new InMemoryAchievementRepository(state));
    const service = new ArchitectureService(archRepo, achService);

    const doc = {
      schemaVersion: 2 as const,
      nodes: [
        { id: "c1", kind: "client" as const, label: "Client", position: { x: 10, y: 50 }, config: {} },
        { id: "db1", kind: "sql_database" as const, label: "DB", position: { x: 80, y: 50 }, config: { isTerminal: true } },
      ],
      connections: [{ id: "e1", sourceId: "c1", targetId: "db1", baseLatencyMs: 5 }],
    };

    let firstArchId = "";
    for (let i = 0; i < MAX_ARCHITECTURES_PER_USER; i += 1) {
      const created = await service.createArchitecture("owner-1", {
        title: `Arch ${i}`,
        description: "Test",
        category: "general",
        visibility: "PRIVATE",
        changeSummary: "Initial",
        document: doc,
      });
      if (i === 0) firstArchId = created.architecture.id;
    }
    await expect(
      service.createArchitecture("owner-1", {
        title: "Arch Overflow",
        description: "Test",
        category: "general",
        visibility: "PRIVATE",
        changeSummary: "Initial",
        document: doc,
      }),
    ).rejects.toThrow(/Maximum saved architectures quota/i);

    let firstShareId = "";
    let firstShareToken = "";
    for (let i = 0; i < MAX_SHARES_PER_USER; i += 1) {
      const createdShare = await service.createShare("owner-1", firstArchId, {
        visibility: "UNLISTED",
        allowFork: true,
      });
      if (i === 0) {
        firstShareId = createdShare.share.id;
        firstShareToken = createdShare.share.shareToken;
      }
    }
    await expect(
      service.createShare("owner-1", firstArchId, {
        visibility: "UNLISTED",
        allowFork: true,
      }),
    ).rejects.toThrow(/Maximum active share links/i);

    const viewsBeforeDuplicate = state.shares.get(firstShareId)!.viewCount;
    await service.duplicateSharedArchitecture("other-user", firstShareToken);
    expect(state.shares.get(firstShareId)?.viewCount).toBe(viewsBeforeDuplicate);
  });
});
