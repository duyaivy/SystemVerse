import { describe, it, expect, vi } from "vitest";
import { ZodError } from "zod";

vi.mock("server-only", () => ({}));

import {
  ArchitectureDocumentSchema,
  MAX_ARCHITECTURE_CONNECTIONS,
  MAX_ARCHITECTURE_NODES,
} from "@/lib/backendContracts";
import { PAYLOAD_LIMITS, parseJsonBodyWithLimit } from "@/server/http";
import { PayloadTooLargeError } from "@/server/errors";
import {
  SubmitQuizAttemptSchema,
  UpsertLessonProgressSchema,
} from "@/server/validation/learning";
import { CreateArchitectureSchema } from "@/server/validation/architecture";
import { GuestMigrationPayloadSchema } from "@/server/validation/guestMigration";

describe("Phase 07 Schema & Payload Boundary Validation", () => {
  it("accepts a valid architecture document and rejects dangling connections or self-loops", () => {
    const valid = ArchitectureDocumentSchema.parse({
      schemaVersion: 1,
      nodes: [
        { id: "c1", kind: "client", label: "Client" },
        { id: "s1", kind: "app_server", label: "API" },
      ],
      connections: [{ id: "e1", sourceId: "c1", targetId: "s1", baseLatencyMs: 5 }],
    });
    expect(valid.nodes).toHaveLength(2);

    // Self-loop
    expect(() =>
      ArchitectureDocumentSchema.parse({
        schemaVersion: 1,
        nodes: [{ id: "c1", kind: "client", label: "Client" }],
        connections: [{ id: "e1", sourceId: "c1", targetId: "c1" }],
      }),
    ).toThrow(ZodError);

    // Dangling targetId
    expect(() =>
      ArchitectureDocumentSchema.parse({
        schemaVersion: 1,
        nodes: [{ id: "c1", kind: "client", label: "Client" }],
        connections: [{ id: "e1", sourceId: "c1", targetId: "missing-node" }],
      }),
    ).toThrow(ZodError);
  });

  it("enforces MAX_ARCHITECTURE_NODES and MAX_ARCHITECTURE_CONNECTIONS limits", () => {
    const tooManyNodes = Array.from(
      { length: MAX_ARCHITECTURE_NODES + 1 },
      (_, idx) => ({
        id: `n-${idx}`,
        kind: "app_server" as const,
        label: `Node ${idx}`,
      }),
    );

    expect(() =>
      ArchitectureDocumentSchema.parse({
        schemaVersion: 1,
        nodes: tooManyNodes,
        connections: [],
      }),
    ).toThrow(ZodError);

    const validNodes = Array.from({ length: 20 }, (_, idx) => ({
      id: `n-${idx}`,
      kind: "app_server" as const,
      label: `Node ${idx}`,
    }));
    const tooManyConnections = Array.from(
      { length: MAX_ARCHITECTURE_CONNECTIONS + 1 },
      (_, idx) => ({
        id: `c-${idx}`,
        sourceId: `n-${idx % 10}`,
        targetId: `n-${(idx % 9) + 10}`,
      }),
    );

    expect(() =>
      ArchitectureDocumentSchema.parse({
        schemaVersion: 1,
        nodes: validNodes,
        connections: tooManyConnections,
      }),
    ).toThrow(ZodError);
  });

  it("rejects client-spoofed quiz scores, passed flags, and verified progress overrides", () => {
    expect(() =>
      SubmitQuizAttemptSchema.parse({
        lessonId: "http-request-lifecycle",
        answers: { q1: "a" },
        score: 99,
      }),
    ).toThrow(ZodError);

    expect(() =>
      SubmitQuizAttemptSchema.parse({
        lessonId: "http-request-lifecycle",
        answers: { q1: "a" },
        passed: true,
      }),
    ).toThrow(ZodError);

    expect(() =>
      UpsertLessonProgressSchema.parse({
        visited: true,
        bestQuizScore: 100,
      }),
    ).toThrow(ZodError);

    expect(() =>
      UpsertLessonProgressSchema.parse({
        visited: true,
        challengeVerified: true,
      }),
    ).toThrow(ZodError);

    expect(() =>
      GuestMigrationPayloadSchema.parse({
        schemaVersion: 1,
        lessons: [
          {
            lessonId: "dns-resolution",
            quizSubmittedScore: 5,
          },
        ],
      }),
    ).toThrow(ZodError);
  });

  it("enforces strict HTTP JSON byte payload limits (HTTP 413 PayloadTooLargeError)", async () => {
    const hugeNotes = "x".repeat(PAYLOAD_LIMITS.DEFAULT_BYTES + 2048);
    const req = new Request("http://localhost:3000/api/v1/architectures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Oversized",
        document: {
          schemaVersion: 1,
          nodes: [{ id: "c1", kind: "client", label: "Client" }],
          connections: [],
          notes: hugeNotes,
        },
      }),
    });

    await expect(
      parseJsonBodyWithLimit(req, CreateArchitectureSchema, PAYLOAD_LIMITS.DEFAULT_BYTES),
    ).rejects.toThrow(PayloadTooLargeError);
  });
});
