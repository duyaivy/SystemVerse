import { z } from "zod";
import type { Locale } from "@/lib/i18n";

export const ARCHITECTURE_DOCUMENT_SCHEMA_VERSION = 2 as const;
export const SUPPORTED_ARCHITECTURE_SCHEMA_VERSIONS = [1, 2] as const;
export const MAX_ARCHITECTURE_NODES = 64;
export const MAX_ARCHITECTURE_CONNECTIONS = 160;
export const MAX_ARCHITECTURE_GROUPS = 24;
export const MAX_ARCHITECTURE_FAULTS = 32;
export const MAX_TOTAL_SIM_RPS = 10_000;

export const NodeKindSchema = z.enum([
  "client",
  "load_balancer",
  "app_server",
  "database",
  "cache",
  "api_gateway",
  "message_queue",
  "worker",
  "external_service",
]);

export const PlaygroundComponentKindSchema = z.enum([
  "client",
  "dns",
  "cdn",
  "reverse_proxy",
  "load_balancer",
  "api_gateway",
  "app_server",
  "microservice",
  "sql_database",
  "nosql_database",
  "database_replica",
  "cache",
  "message_broker",
  "worker",
  "object_storage",
  "search_service",
  "rate_limiter",
  "circuit_breaker",
  "external_service",
]);
export type PlaygroundComponentKind = z.infer<typeof PlaygroundComponentKindSchema>;

export const ArchitectureNodeKindSchema = z.enum([
  "client",
  "dns",
  "cdn",
  "reverse_proxy",
  "load_balancer",
  "api_gateway",
  "app_server",
  "microservice",
  "sql_database",
  "nosql_database",
  "database_replica",
  "cache",
  "message_broker",
  "worker",
  "object_storage",
  "search_service",
  "rate_limiter",
  "circuit_breaker",
  "external_service",
  // Legacy Phase 07 aliases retained for full v1 backward compatibility
  "database",
  "message_queue",
]);
export type ArchitectureNodeKind = z.infer<typeof ArchitectureNodeKindSchema>;

export const ArchitectureVisibilitySchema = z.enum([
  "PRIVATE",
  "UNLISTED",
  "PUBLIC",
]);
export type ArchitectureVisibilityType = z.infer<typeof ArchitectureVisibilitySchema>;

export const ThemePreferenceSchema = z.enum(["dark", "light", "system"]);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const GraphicsQualitySchema = z.enum(["performance", "balanced", "high"]);
export type GraphicsQualityPreference = z.infer<typeof GraphicsQualitySchema>;

export const LocalePreferenceSchema = z.enum(["vi", "en"]);

const SafeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/, "Identifiers may contain only letters, digits, ., _, and -.");

const DISALLOWED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function hasForbiddenKeys(value: unknown, depth = 0): boolean {
  if (depth > 16) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenKeys(item, depth + 1));
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.getOwnPropertyNames(record)) {
    if (DISALLOWED_KEYS.has(key)) {
      return true;
    }
    if (hasForbiddenKeys(record[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export const ArchitectureNodeConfigSchema = z
  .object({
    // Capacity & Latency
    maxConcurrency: z.number().int().min(1).max(10_000).optional(),
    maxQueueDepth: z.number().int().min(0).max(100_000).optional(),
    processingLatencyMs: z.number().finite().min(0.5).max(30_000).optional(),
    latencyDistribution: z
      .enum(["constant", "uniform", "normal", "lognormal", "exponential"])
      .optional(),
    latencyJitterMs: z.number().finite().min(0).max(10_000).optional(),
    timeoutMs: z.number().int().min(10).max(120_000).optional(),
    weight: z.number().int().min(1).max(100).optional(),
    replicas: z.number().int().min(1).max(100).optional(),
    isTerminal: z.boolean().optional(),

    // Client Traffic
    arrivalKind: z.enum(["constant", "poisson", "burst", "step"]).optional(),
    rps: z.number().finite().min(1).max(10_000).optional(),
    burstRps: z.number().finite().min(1).max(15_000).optional(),
    burstEveryMs: z.number().int().min(100).max(60_000).optional(),
    burstDurationMs: z.number().int().min(50).max(30_000).optional(),
    requestTimeoutMs: z.number().int().min(50).max(120_000).optional(),

    // Routing / Health Check
    strategy: z
      .enum([
        "round_robin",
        "weighted_round_robin",
        "random",
        "least_connections",
        "consistent_hash",
      ])
      .optional(),
    healthCheckEnabled: z.boolean().optional(),
    healthCheckIntervalMs: z.number().int().min(100).max(30_000).optional(),
    unhealthyThreshold: z.number().int().min(1).max(20).optional(),
    healthyThreshold: z.number().int().min(1).max(20).optional(),

    // Cache / CDN / DNS
    hitRate: z.number().finite().min(0).max(1).optional(),
    hitLatencyMs: z.number().finite().min(0.5).max(5_000).optional(),
    missLatencyMs: z.number().finite().min(1).max(30_000).optional(),
    missTargetNodeId: SafeIdSchema.optional(),
    capacity: z.number().int().min(1).max(100_000).optional(),
    ttlMs: z.number().int().min(50).max(3_600_000).optional(),
    evictionPolicy: z.enum(["lru", "lfu", "fifo"]).optional(),
    writePolicy: z
      .enum(["cache_aside", "read_through", "write_through", "write_back"])
      .optional(),
    singleflightEnabled: z.boolean().optional(),
    penetrationFilterEnabled: z.boolean().optional(),
    keySpaceSize: z.number().int().min(4).max(100_000).optional(),

    // Databases / Replicas
    writeRatio: z.number().finite().min(0).max(1).optional(),
    writeLatencyMs: z.number().finite().min(1).max(30_000).optional(),
    connectionPoolSize: z.number().int().min(1).max(10_000).optional(),
    replicaLagMs: z.number().finite().min(0).max(60_000).optional(),

    // Message Broker
    partitionCount: z.number().int().min(1).max(128).optional(),
    consumerCount: z.number().int().min(1).max(256).optional(),
    deliverySemantics: z
      .enum(["at_most_once", "at_least_once", "effectively_once_scoped"])
      .optional(),
    maxDeliveryAttempts: z.number().int().min(1).max(20).optional(),
    dlqEnabled: z.boolean().optional(),

    // Rate Limiter
    rateLimitEnabled: z.boolean().optional(),
    rateLimitStrategy: z
      .enum(["fixed_window", "sliding_window", "token_bucket", "leaky_bucket"])
      .optional(),
    rateLimitLimit: z.number().int().min(1).max(100_000).optional(),
    rateLimitWindowMs: z.number().int().min(100).max(60_000).optional(),
    rateLimitCapacity: z.number().int().min(1).max(100_000).optional(),
    rateLimitRefillPerSec: z.number().finite().min(1).max(100_000).optional(),

    // Circuit Breaker & Resilience
    circuitBreakerEnabled: z.boolean().optional(),
    cbFailureThreshold: z.number().int().min(1).max(100).optional(),
    cbOpenDurationMs: z.number().int().min(100).max(120_000).optional(),
    cbHalfOpenSuccessThreshold: z.number().int().min(1).max(50).optional(),
    retryEnabled: z.boolean().optional(),
    retryMaxRetries: z.number().int().min(0).max(10).optional(),
    retryBaseDelayMs: z.number().int().min(5).max(10_000).optional(),
    retryBackoff: z.enum(["fixed", "exponential", "exponential_jitter"]).optional(),
    idempotencyEnabled: z.boolean().optional(),
    loadSheddingEnabled: z.boolean().optional(),
    loadShedMaxQueueRatio: z.number().finite().min(0.1).max(1).optional(),

    // External Service
    failureProbability: z.number().finite().min(0).max(1).optional(),
  })
  .strict();
export type ArchitectureNodeConfig = z.infer<typeof ArchitectureNodeConfigSchema>;

export const ArchitectureNodeDocSchema = z
  .object({
    id: SafeIdSchema,
    kind: ArchitectureNodeKindSchema,
    label: z.string().trim().min(1).max(80),
    position: z
      .object({
        x: z.number().finite().min(-1000).max(1000),
        y: z.number().finite().min(-1000).max(1000),
        z: z.number().finite().min(-1000).max(1000).optional(),
      })
      .strict()
      .optional(),
    config: ArchitectureNodeConfigSchema.optional(),
  })
  .strict();
export type ArchitectureNodeDoc = z.infer<typeof ArchitectureNodeDocSchema>;

export const ConnectionProtocolSchema = z.enum([
  "http",
  "grpc",
  "tcp",
  "amqp",
  "sql",
  "cache",
  "dns",
]);
export type ConnectionProtocol = z.infer<typeof ConnectionProtocolSchema>;

export const ArchitectureConnectionDocSchema = z
  .object({
    id: SafeIdSchema,
    sourceId: SafeIdSchema,
    targetId: SafeIdSchema,
    baseLatencyMs: z.number().finite().min(0).max(60_000).optional(),
    jitterMs: z.number().finite().min(0).max(10_000).optional(),
    maxInFlight: z.number().int().min(1).max(100_000).optional(),
    packetLossRate: z.number().finite().min(0).max(1).optional(),
    weight: z.number().int().min(1).max(100).optional(),
    enabled: z.boolean().optional(),
    protocol: ConnectionProtocolSchema.optional(),
    bandwidthRps: z.number().finite().min(1).max(1_000_000).optional(),
    label: z.string().trim().max(64).optional(),
  })
  .strict();
export type ArchitectureConnectionDoc = z.infer<
  typeof ArchitectureConnectionDocSchema
>;

export const ArchitectureGroupDocSchema = z
  .object({
    id: SafeIdSchema,
    kind: z.enum(["region", "cluster"]),
    label: z.string().trim().min(1).max(80),
    colorHex: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    memberNodeIds: z.array(SafeIdSchema).max(MAX_ARCHITECTURE_NODES),
    description: z.string().trim().max(240).optional(),
  })
  .strict();
export type ArchitectureGroupDoc = z.infer<typeof ArchitectureGroupDocSchema>;

export const ArchitectureFaultDocSchema = z
  .object({
    id: SafeIdSchema,
    targetId: SafeIdSchema,
    kind: z.enum([
      "node_crash",
      "latency_spike",
      "packet_drop",
      "link_partition",
      "traffic_burst",
    ]),
    startAtMs: z.number().finite().min(0).max(3_600_000),
    durationMs: z.number().finite().min(0).max(3_600_000).optional(),
    magnitude: z.number().finite().min(0).max(100_000).optional(),
  })
  .strict();

export const ArchitectureDocumentSchema = z
  .object({
    schemaVersion: z.union([z.literal(1), z.literal(2)]).default(2),
    presetKey: z.string().trim().min(1).max(80).optional(),
    nodes: z.array(ArchitectureNodeDocSchema).min(1).max(MAX_ARCHITECTURE_NODES),
    connections: z
      .array(ArchitectureConnectionDocSchema)
      .max(MAX_ARCHITECTURE_CONNECTIONS),
    groups: z.array(ArchitectureGroupDocSchema).max(MAX_ARCHITECTURE_GROUPS).optional(),
    faults: z.array(ArchitectureFaultDocSchema).max(MAX_ARCHITECTURE_FAULTS).optional(),
    simulationConfig: z
      .object({
        seed: z.union([z.number().int(), z.string().trim().min(1).max(64)]).optional(),
        rps: z.number().finite().min(1).max(10_000).optional(),
        durationMs: z.number().int().min(1000).max(60_000).optional(),
        strategy: z.string().trim().max(48).optional(),
      })
      .strict()
      .optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict()
  .superRefine((doc, ctx) => {
    if (hasForbiddenKeys(doc)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Document contains disallowed property keys.",
      });
    }

    const nodeIds = new Set<string>();
    let totalClientRps = 0;
    for (let i = 0; i < doc.nodes.length; i += 1) {
      const node = doc.nodes[i];
      if (!node) continue;
      if (nodeIds.has(node.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nodes", i, "id"],
          message: `Duplicate node id "${node.id}".`,
        });
      }
      nodeIds.add(node.id);
      if (node.kind === "client" && typeof node.config?.rps === "number") {
        totalClientRps += node.config.rps;
      }
    }

    if (totalClientRps > MAX_TOTAL_SIM_RPS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nodes"],
        message: `Combined client RPS (${totalClientRps}) exceeds MAX_TOTAL_SIM_RPS (${MAX_TOTAL_SIM_RPS}).`,
      });
    }

    const connectionIds = new Set<string>();
    for (let i = 0; i < doc.connections.length; i += 1) {
      const conn = doc.connections[i];
      if (!conn) continue;
      if (connectionIds.has(conn.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["connections", i, "id"],
          message: `Duplicate connection id "${conn.id}".`,
        });
      }
      connectionIds.add(conn.id);

      if (conn.sourceId === conn.targetId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["connections", i, "targetId"],
          message: `Connection "${conn.id}" cannot form a self-loop on "${conn.sourceId}".`,
        });
      }
      if (!nodeIds.has(conn.sourceId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["connections", i, "sourceId"],
          message: `Connection "${conn.id}" references unknown sourceId "${conn.sourceId}".`,
        });
      }
      if (!nodeIds.has(conn.targetId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["connections", i, "targetId"],
          message: `Connection "${conn.id}" references unknown targetId "${conn.targetId}".`,
        });
      }
    }

    if (doc.groups) {
      const groupIds = new Set<string>();
      for (let i = 0; i < doc.groups.length; i += 1) {
        const group = doc.groups[i];
        if (!group) continue;
        if (groupIds.has(group.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["groups", i, "id"],
            message: `Duplicate group id "${group.id}".`,
          });
        }
        groupIds.add(group.id);
        for (let m = 0; m < group.memberNodeIds.length; m += 1) {
          const memberId = group.memberNodeIds[m];
          if (memberId && !nodeIds.has(memberId)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["groups", i, "memberNodeIds", m],
              message: `Group "${group.id}" references unknown node "${memberId}".`,
            });
          }
        }
      }
    }
  });

export type ArchitectureDocument = z.infer<typeof ArchitectureDocumentSchema>;

export interface AuthenticatedUserSummary {
  readonly id: string;
  readonly name: string | null;
  readonly email: string | null;
  readonly image: string | null;
  readonly role: "LEARNER" | "ADMIN";
}

export interface AuthStatusSummary {
  readonly databaseConfigured: boolean;
  readonly authSecretConfigured: boolean;
  readonly authReady: boolean;
  readonly providers: {
    readonly github: boolean;
    readonly google: boolean;
    readonly devCredentials: boolean;
  };
}

export interface UserPreferencesDto {
  readonly locale: Locale;
  readonly theme: ThemePreference;
  readonly reducedMotion: boolean;
  readonly compactDensity: boolean;
  readonly graphicsQuality: GraphicsQualityPreference;
  readonly schemaVersion: number;
  readonly updatedAtIso: string;
}

export interface LessonProgressDto {
  readonly lessonId: string;
  readonly lessonSchemaVersion: number;
  readonly visited: boolean;
  readonly completedStepIds: ReadonlyArray<string>;
  readonly experimentedIds: ReadonlyArray<string>;
  readonly challengePassed: boolean;
  readonly challengeVerified: boolean;
  readonly bestQuizScore: number | null;
  readonly quizTotalQuestions: number;
  readonly completedAtIso: string | null;
  readonly updatedAtIso: string;
}

export interface QuizQuestionGradeResult {
  readonly questionId: string;
  readonly selectedOptionId: string | null;
  readonly correctOptionId: string;
  readonly correct: boolean;
}

export interface QuizAttemptDto {
  readonly id: string;
  readonly lessonId: string;
  readonly lessonSchemaVersion: number;
  readonly score: number;
  readonly totalQuestions: number;
  readonly passed: boolean;
  readonly gradedBreakdown: ReadonlyArray<QuizQuestionGradeResult>;
  readonly source: "LIVE" | "GUEST_MIGRATION";
  readonly createdAtIso: string;
}

export type VerificationStatusType = "VERIFIED_PASS" | "VERIFIED_FAIL" | "UNVERIFIED";

export interface ChallengeAttemptDto {
  readonly id: string;
  readonly lessonId: string;
  readonly challengeKey: string;
  readonly lessonSchemaVersion: number;
  readonly verificationStatus: VerificationStatusType;
  readonly clientClaimedPass: boolean;
  readonly serverVerifiedPass: boolean;
  readonly verifiedMetrics: Readonly<Record<string, unknown>> | null;
  readonly reportedMetrics: Readonly<Record<string, unknown>> | null;
  readonly verificationNotes: string | null;
  readonly source: "LIVE" | "GUEST_MIGRATION";
  readonly createdAtIso: string;
}

export interface SavedArchitectureDto {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly sourceLessonId: string | null;
  readonly visibility: ArchitectureVisibilityType;
  readonly schemaVersion: number;
  readonly currentVersion: number;
  readonly latestDocument: ArchitectureDocument;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface ArchitectureVersionDto {
  readonly id: string;
  readonly architectureId: string;
  readonly versionNumber: number;
  readonly schemaVersion: number;
  readonly changeSummary: string;
  readonly document: ArchitectureDocument;
  readonly checksum: string;
  readonly createdAtIso: string;
}

export interface SharedArchitectureDto {
  readonly id: string;
  readonly architectureId: string;
  readonly shareToken: string;
  readonly visibility: ArchitectureVisibilityType;
  readonly allowFork: boolean;
  readonly pinnedVersion: number | null;
  readonly expiresAtIso: string | null;
  readonly revokedAtIso: string | null;
  readonly viewCount: number;
  readonly createdAtIso: string;
}

export interface PublicSharedArchitectureDto {
  readonly shareToken: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly authorDisplayName: string;
  readonly visibility: "PUBLIC" | "UNLISTED";
  readonly allowFork: boolean;
  readonly versionNumber: number;
  readonly document: ArchitectureDocument;
  readonly viewCount: number;
  readonly createdAtIso: string;
}

export interface AchievementDto {
  readonly code: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly descriptionVi: string;
  readonly descriptionEn: string;
  readonly category: string;
  readonly points: number;
  readonly unlockedAtIso: string | null;
}

export interface GuestMigrationSummaryDto {
  readonly lessonsMerged: number;
  readonly quizzesRegraded: number;
  readonly challengesRecordedUnverified: number;
  readonly preferencesUpdated: boolean;
  readonly unlockedAchievements: ReadonlyArray<string>;
}

export interface ApiErrorBody {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: ReadonlyArray<string>;
  };
}
