import { z } from "zod";
import {
  ApiEndpointSpecSchema,
  BilingualTextSchema,
  CaseStudyDifficultySchema,
  CaseStudyFaultRuleSchema,
  DataModelEntitySchema,
  TrafficProfileSchema,
} from "@/content/schemas/caseStudy";
import {
  ArchitectureDocumentSchema,
  ArchitectureNodeKindSchema,
} from "@/lib/backendContracts";

export const INTERVIEW_SCHEMA_VERSION = 1 as const;

export const INTERVIEW_RUBRIC_CATEGORIES = [
  "requirements",
  "scalability",
  "reliability",
  "data_consistency",
  "security",
  "performance",
  "operational_complexity",
  "tradeoff_reasoning",
] as const;

export type InterviewRubricCategory =
  (typeof INTERVIEW_RUBRIC_CATEGORIES)[number];

export const InterviewRubricCategorySchema = z.enum(INTERVIEW_RUBRIC_CATEGORIES);

export const InterviewCategorySchema = z.enum([
  "web-scale",
  "messaging-realtime",
  "commerce-fintech",
  "geo-logistics",
  "media-storage",
  "fundamentals-infra",
]);
export type InterviewCategory = z.infer<typeof InterviewCategorySchema>;

export const InterviewClarificationItemSchema = z.object({
  id: z.string().trim().min(1),
  category: z.enum(["scale", "consistency", "latency", "security", "features"]),
  question: BilingualTextSchema,
  answer: BilingualTextSchema,
  isKeyClarification: z.boolean(),
});
export type InterviewClarificationItem = z.infer<
  typeof InterviewClarificationItemSchema
>;

export const InterviewRequirementOptionSchema = z.object({
  id: z.string().trim().min(1),
  label: BilingualTextSchema,
  metricTarget: z.string().trim().optional(),
  isCore: z.boolean(),
});
export type InterviewRequirementOption = z.infer<
  typeof InterviewRequirementOptionSchema
>;

export const CapacityInputsSchema = z.object({
  dau: z.number().finite().positive(),
  requestsPerUserPerDay: z.number().finite().positive(),
  readWriteRatio: z.number().finite().min(0).max(1),
  payloadKb: z.number().finite().positive(),
  retentionYears: z.number().finite().positive(),
  peakMultiplier: z.number().finite().min(1).max(20),
});
export type CapacityInputs = z.infer<typeof CapacityInputsSchema>;

const RangeBoundSchema = z.tuple([z.number().nonnegative(), z.number().positive()]);

export const InterviewCapacitySpecSchema = z.object({
  promptHints: BilingualTextSchema,
  defaultInputs: CapacityInputsSchema,
  referenceBounds: z.object({
    readQps: RangeBoundSchema,
    writeQps: RangeBoundSchema,
    peakQps: RangeBoundSchema,
    storageGb: RangeBoundSchema,
    bandwidthMbps: RangeBoundSchema,
    cacheGb: RangeBoundSchema,
  }),
  referenceBreakdown: z.array(BilingualTextSchema).min(2),
});
export type InterviewCapacitySpec = z.infer<typeof InterviewCapacitySpecSchema>;

export const InterviewResilienceFeatureSchema = z.enum([
  "rate_limit",
  "circuit_breaker",
  "idempotency",
  "load_shedding",
  "singleflight",
  "health_check",
  "multi_region",
]);
export type InterviewResilienceFeature = z.infer<
  typeof InterviewResilienceFeatureSchema
>;

export const InterviewObjectiveCriteriaSchema = z.object({
  requiredAnyNodeKinds: z.array(z.array(ArchitectureNodeKindSchema).min(1)).min(1),
  requireResilienceFeature: InterviewResilienceFeatureSchema.optional(),
  maxP95LatencyMs: z.number().positive(),
  maxErrorRate: z.number().min(0).max(1),
  minCompletedRps: z.number().positive(),
  minAvailabilityPct: z.number().min(0).max(100),
  maxModeledMonthlyCostUsd: z.number().positive().optional(),
});
export type InterviewObjectiveCriteria = z.infer<
  typeof InterviewObjectiveCriteriaSchema
>;

export const InterviewTradeOffOptionSchema = z.object({
  id: z.string().trim().min(1),
  text: BilingualTextSchema,
});

export const InterviewTradeOffQuestionSchema = z
  .object({
    id: z.string().trim().min(1),
    category: InterviewRubricCategorySchema,
    question: BilingualTextSchema,
    options: z.array(InterviewTradeOffOptionSchema).min(3).max(4),
    correctOptionId: z.string().trim().min(1),
    explanation: BilingualTextSchema,
    selfReflectionPrompt: BilingualTextSchema,
  })
  .refine((q) => q.options.some((o) => o.id === q.correctOptionId), {
    message: "correctOptionId must match one of the options",
  });
export type InterviewTradeOffQuestion = z.infer<
  typeof InterviewTradeOffQuestionSchema
>;

export const InterviewSelfReviewChecklistItemSchema = z.object({
  id: z.string().trim().min(1),
  category: InterviewRubricCategorySchema,
  prompt: BilingualTextSchema,
});
export type InterviewSelfReviewChecklistItem = z.infer<
  typeof InterviewSelfReviewChecklistItemSchema
>;

export const InterviewAlternativeSolutionSchema = z.object({
  id: z.string().trim().min(1),
  name: BilingualTextSchema,
  summary: BilingualTextSchema,
  whenToChoose: BilingualTextSchema,
  pros: z.array(BilingualTextSchema).min(2),
  cons: z.array(BilingualTextSchema).min(2),
  document: ArchitectureDocumentSchema.optional(),
});
export type InterviewAlternativeSolution = z.infer<
  typeof InterviewAlternativeSolutionSchema
>;

export const InterviewExerciseSchema = z.object({
  schemaVersion: z.literal(INTERVIEW_SCHEMA_VERSION),
  id: z.string().trim().min(1),
  number: z.number().int().min(1).max(20),
  slug: z.string().trim().min(1),
  difficulty: CaseStudyDifficultySchema,
  category: InterviewCategorySchema,
  defaultDurationMinutes: z.number().int().min(20).max(90),
  title: BilingualTextSchema,
  subtitle: BilingualTextSchema,
  promptStatement: BilingualTextSchema,
  sourceCaseStudySlug: z.string().trim().min(1).optional(),
  relatedLessonSlugs: z.array(z.string().trim().min(1)).min(2),
  tags: z.array(z.string().trim().min(1)).min(2),
  clarificationQuestions: z.array(InterviewClarificationItemSchema).min(4),
  requirementOptions: z.object({
    functional: z.array(InterviewRequirementOptionSchema).min(4),
    nonFunctional: z.array(InterviewRequirementOptionSchema).min(4),
  }),
  capacitySpec: InterviewCapacitySpecSchema,
  architectureSpec: z.object({
    starterDocument: ArchitectureDocumentSchema,
    benchmarkTraffic: TrafficProfileSchema,
    failureDrillFaults: z.array(CaseStudyFaultRuleSchema),
    defaultSeed: z.number().int(),
    durationMs: z.number().int().min(2000).max(12_000),
    objectiveRequirements: InterviewObjectiveCriteriaSchema,
  }),
  apiAndDataSpec: z.object({
    minEndpoints: z.number().int().min(1),
    requiredMethods: z.array(z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "WS"])).min(1),
    requireIdempotencyOrAuthNote: z.boolean(),
    minEntities: z.number().int().min(1),
    requirePartitionOrIndexKey: z.boolean(),
    referenceEndpoints: z.array(ApiEndpointSpecSchema).min(2),
    referenceEntities: z.array(DataModelEntitySchema).min(1),
  }),
  tradeOffQuestions: z.array(InterviewTradeOffQuestionSchema).min(3),
  selfReviewChecklists: z.array(InterviewSelfReviewChecklistItemSchema).min(8),
  modelSolution: z.object({
    name: BilingualTextSchema,
    summary: BilingualTextSchema,
    document: ArchitectureDocumentSchema,
    keyDecisions: z.array(BilingualTextSchema).min(3),
    tradeOffs: BilingualTextSchema,
  }),
  alternativeSolutions: z.array(InterviewAlternativeSolutionSchema).min(2),
  limitations: z.array(BilingualTextSchema).min(2),
});

export type InterviewExerciseDefinition = z.infer<
  typeof InterviewExerciseSchema
>;
