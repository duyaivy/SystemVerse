import { z } from "zod";
import { CHAOS_FAULT_CATEGORIES, type ChaosFaultCategory } from "@/engine/chaos/chaosRunner";
import {
  BilingualTextSchema,
  CaseStudyDifficultySchema,
  ChallengeOptionalModuleSchema,
  ChallengeParameterLeverSchema,
  TrafficProfileSchema,
} from "@/content/schemas/caseStudy";
import { ArchitectureDocumentSchema } from "@/lib/backendContracts";

export const CHAOS_SCHEMA_VERSION = 1 as const;

export const ChaosFaultCategorySchema = z.enum(CHAOS_FAULT_CATEGORIES);

export const ChaosSeveritySchema = z.enum(["medium", "high", "critical"]);
export type ChaosSeverity = z.infer<typeof ChaosSeveritySchema>;

export const SteadyStateHypothesisSchema = z.object({
  maxErrorRate: z.number().min(0).max(1).optional(),
  maxP95LatencyMs: z.number().positive().optional(),
  maxP99LatencyMs: z.number().positive().optional(),
  minCompletedRps: z.number().positive().optional(),
  maxQueueDepth: z.number().int().nonnegative().optional(),
  maxStaleReadRate: z.number().min(0).max(1).optional(),
  minAvailabilityPct: z.number().min(0).max(100).optional(),
});

export const ChaosScenarioFaultRuleSchema = z.object({
  id: z.string().trim().min(1),
  category: ChaosFaultCategorySchema,
  label: BilingualTextSchema,
  triggerAtMs: z.number().int().min(0).max(20_000),
  recoveryAtMs: z.number().int().min(0).max(20_000).optional(),
  targetNodeId: z.string().trim().min(1).optional(),
  targetNodeIds: z.array(z.string().trim().min(1)).optional(),
  targetEdgeId: z.string().trim().min(1).optional(),
  targetEdgeIds: z.array(z.string().trim().min(1)).optional(),
  regionId: z.string().trim().min(1).optional(),
  multiplier: z.number().finite().min(0.05).max(100).optional(),
  additiveMs: z.number().finite().min(0).max(30_000).optional(),
  dropRate: z.number().finite().min(0).max(1).optional(),
  extraLagMs: z.number().finite().min(0).max(30_000).optional(),
  temporaryHitRate: z.number().finite().min(0).max(1).optional(),
  maxRetries: z.number().int().min(0).max(10).optional(),
  baseDelayMs: z.number().int().min(1).max(10_000).optional(),
  stepDelayMs: z.number().int().min(10).max(10_000).optional(),
  capacityRatio: z.number().finite().min(0.1).max(1).optional(),
  enablePartialRecoveryAfterMs: z.number().int().min(0).max(20_000).optional(),
});
export type ChaosScenarioFaultRule = z.infer<typeof ChaosScenarioFaultRuleSchema>;

export const ChaosDiagnosticOptionSchema = z.object({
  id: z.string().trim().min(1),
  text: BilingualTextSchema,
  explanation: BilingualTextSchema,
});

export const ChaosRootCauseSchema = z
  .object({
    symptomSummary: BilingualTextSchema,
    diagnosticQuestion: BilingualTextSchema,
    options: z.array(ChaosDiagnosticOptionSchema).min(3).max(4),
    correctOptionId: z.string().trim().min(1),
    rootCauseExplanation: BilingualTextSchema,
    propagationSummary: BilingualTextSchema,
  })
  .refine((rc) => rc.options.some((o) => o.id === rc.correctOptionId), {
    message: "correctOptionId must match one of the diagnostic options",
  });

export const ChaosScenarioSchema = z.object({
  schemaVersion: z.literal(CHAOS_SCHEMA_VERSION),
  id: z.string().trim().min(1),
  number: z.number().int().min(1).max(12),
  slug: z.string().trim().min(1),
  title: BilingualTextSchema,
  subtitle: BilingualTextSchema,
  severity: ChaosSeveritySchema,
  difficulty: CaseStudyDifficultySchema,
  estimatedMinutes: z.number().int().min(5).max(60),
  primaryFaultType: ChaosFaultCategorySchema,
  faultTypesCovered: z.array(ChaosFaultCategorySchema).min(1),
  relatedLessonSlugs: z.array(z.string().trim().min(1)).min(1),
  relatedCaseStudySlugs: z.array(z.string().trim().min(1)),
  tags: z.array(z.string().trim().min(1)).min(2),
  defaultSeed: z.number().int(),
  durationMs: z.number().int().min(4000).max(15_000),
  tickStepMs: z.number().int().min(100).max(500).default(250),
  trafficProfile: TrafficProfileSchema,
  steadyState: z.object({
    description: BilingualTextSchema,
    hypothesis: SteadyStateHypothesisSchema,
    criteriaLabels: z.array(BilingualTextSchema).min(2),
  }),
  baselineDocument: ArchitectureDocumentSchema,
  defaultFaultRules: z.array(ChaosScenarioFaultRuleSchema).min(1),
  rootCauseAnalysis: ChaosRootCauseSchema,
  optionalModules: z.array(ChallengeOptionalModuleSchema).min(1),
  parameterLevers: z.array(ChallengeParameterLeverSchema).min(1),
  recommendedHardening: z.object({
    summary: BilingualTextSchema,
    activeModuleIds: z.array(z.string().trim().min(1)),
    leverValues: z.record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean()]),
    ),
  }),
  limitations: z.array(BilingualTextSchema).min(2),
});

export type ChaosScenarioDefinition = z.infer<typeof ChaosScenarioSchema>;

export type { ChaosFaultCategory };
