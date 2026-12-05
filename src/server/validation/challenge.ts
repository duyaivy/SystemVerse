import "server-only";
import { z } from "zod";

const FORBIDDEN_METRIC_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export const DesReplayOverridesSchema = z
  .object({
    rps: z.number().finite().min(1).max(1500).optional(),
    strategy: z
      .enum([
        "round_robin",
        "weighted_round_robin",
        "random",
        "least_connections",
        "consistent_hash",
      ])
      .optional(),
    cacheEvictionPolicy: z.enum(["lru", "lfu", "fifo"]).optional(),
    cacheWritePolicy: z
      .enum(["cache_aside", "read_through", "write_through", "write_back"])
      .optional(),
    singleflightEnabled: z.boolean().optional(),
    penetrationFilterEnabled: z.boolean().optional(),
    poolConcurrency: z.number().int().min(1).max(64).optional(),
    replicaLagMs: z.number().finite().min(0).max(10_000).optional(),
    autoScaleReplicas: z.number().int().min(1).max(16).optional(),
    nodeBSlowdown: z.boolean().optional(),
    rateLimitStrategy: z
      .enum(["fixed_window", "sliding_window", "token_bucket", "leaky_bucket"])
      .optional(),
    retriesEnabled: z.boolean().optional(),
    backoffStrategy: z.enum(["fixed", "exponential", "exponential_jitter"]).optional(),
    circuitBreakerEnabled: z.boolean().optional(),
    idempotencyEnabled: z.boolean().optional(),
    loadSheddingEnabled: z.boolean().optional(),
    bulkheadEnabled: z.boolean().optional(),
    dlqEnabled: z.boolean().optional(),
    downstreamFailureEnabled: z.boolean().optional(),
    linkPartitioned: z.boolean().optional(),
  })
  .strict();

export const SubmitChallengeAttemptSchema = z
  .object({
    lessonId: z.string().trim().min(3).max(96),
    challengeKey: z.string().trim().min(1).max(120).optional(),
    mode: z.enum(["des_replay", "client_reported"]),
    desReplay: z
      .object({
        seed: z.union([z.number().int().positive(), z.string().trim().min(1).max(64)]).optional(),
        durationMs: z.number().int().min(1000).max(8_000).default(5000),
        overrides: DesReplayOverridesSchema.default({}),
      })
      .strict()
      .refine(
        (val) => {
          const rps = val.overrides.rps;
          if (rps === undefined) return true;
          return rps * (val.durationMs / 1000) <= 12_000;
        },
        {
          message: "Combined server DES replay budget (rps * duration) exceeds limit.",
        },
      )
      .optional(),
    reportedMetrics: z
      .record(
        z
          .string()
          .max(64)
          .refine((k) => !FORBIDDEN_METRIC_KEYS.has(k), "Disallowed metric key."),
        z.union([z.number().finite(), z.string().max(128), z.boolean(), z.null()]),
      )
      .refine(
        (rec) => Object.keys(rec).length <= 64,
        "reportedMetrics may contain at most 64 keys.",
      )
      .optional(),
    clientClaimedPass: z.boolean().optional(),
  })
  .strict();
export type SubmitChallengeAttemptInput = z.infer<typeof SubmitChallengeAttemptSchema>;
