import { z } from "zod";
import {
  ArchitectureConnectionDocSchema,
  ArchitectureDocumentSchema,
  ArchitectureGroupDocSchema,
  ArchitectureNodeConfigSchema,
  ArchitectureNodeDocSchema,
  ArchitectureNodeKindSchema,
} from "@/lib/backendContracts";

export const CASE_STUDY_SCHEMA_VERSION = 1 as const;

export const BilingualTextSchema = z.object({
  vi: z.string().trim().min(1),
  en: z.string().trim().min(1),
});
export type BilingualText = z.infer<typeof BilingualTextSchema>;

export const CaseStudyDifficultySchema = z.enum([
  "beginner",
  "intermediate",
  "advanced",
]);
export type CaseStudyDifficulty = z.infer<typeof CaseStudyDifficultySchema>;

export const CaseStudyCategorySchema = z.enum([
  "web-scale",
  "messaging-realtime",
  "commerce-fintech",
  "geo-logistics",
  "media-storage",
]);
export type CaseStudyCategory = z.infer<typeof CaseStudyCategorySchema>;

export const TrafficAssumptionItemSchema = z.object({
  id: z.string().trim().min(1),
  metric: BilingualTextSchema,
  value: z.string().trim().min(1),
  rationale: BilingualTextSchema,
});
export type TrafficAssumptionItem = z.infer<typeof TrafficAssumptionItemSchema>;

export const CapacityEstimationItemSchema = z.object({
  id: z.string().trim().min(1),
  category: z.enum(["qps", "storage", "bandwidth", "memory", "compute"]),
  label: BilingualTextSchema,
  formula: z.string().trim().min(1),
  result: z.string().trim().min(1),
  note: BilingualTextSchema,
});
export type CapacityEstimationItem = z.infer<typeof CapacityEstimationItemSchema>;

export const ApiEndpointSpecSchema = z.object({
  id: z.string().trim().min(1),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "WS"]),
  path: z.string().trim().min(1),
  summary: BilingualTextSchema,
  requestSummary: z.string().trim().min(1),
  responseSummary: z.string().trim().min(1),
  idempotencyOrAuthNote: BilingualTextSchema,
});
export type ApiEndpointSpec = z.infer<typeof ApiEndpointSpecSchema>;

export const DataModelFieldSchema = z.object({
  name: z.string().trim().min(1),
  type: z.string().trim().min(1),
  constraint: z.string().trim().min(1),
});

export const DataModelEntitySchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  storageEngine: z.string().trim().min(1),
  partitionOrIndexKey: z.string().trim().min(1),
  fields: z.array(DataModelFieldSchema).min(3),
  accessPattern: BilingualTextSchema,
});
export type DataModelEntity = z.infer<typeof DataModelEntitySchema>;

export const ArchitectureVariantKindSchema = z.enum([
  "baseline",
  "scaled",
  "alternative",
]);

export const ArchitectureVariantSchema = z.object({
  id: z.string().trim().min(1),
  kind: ArchitectureVariantKindSchema,
  name: BilingualTextSchema,
  summary: BilingualTextSchema,
  architecturalHighlights: z.array(BilingualTextSchema).min(2),
  tradeOffSummary: BilingualTextSchema,
  document: ArchitectureDocumentSchema,
});
export type ArchitectureVariant = z.infer<typeof ArchitectureVariantSchema>;

export const BottleneckAnalysisItemSchema = z.object({
  id: z.string().trim().min(1),
  component: BilingualTextSchema,
  symptom: BilingualTextSchema,
  rootCause: BilingualTextSchema,
  mitigation: BilingualTextSchema,
});
export type BottleneckAnalysisItem = z.infer<typeof BottleneckAnalysisItemSchema>;

export const FaultTargetSelectorSchema = z.discriminatedUnion("by", [
  z.object({
    by: z.literal("node_id"),
    id: z.string().trim().min(1),
  }),
  z.object({
    by: z.literal("node_kind"),
    nodeKind: ArchitectureNodeKindSchema,
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    by: z.literal("edge_id"),
    id: z.string().trim().min(1),
  }),
  z.object({
    by: z.literal("edge_from_kind"),
    sourceKind: ArchitectureNodeKindSchema,
    index: z.number().int().min(0).optional(),
  }),
]);
export type FaultTargetSelector = z.infer<typeof FaultTargetSelectorSchema>;

export const CaseStudyFaultRuleSchema = z.object({
  id: z.string().trim().min(1),
  kind: z.enum([
    "node_crash",
    "link_partition",
    "packet_drop",
    "latency_spike",
    "traffic_burst",
  ]),
  targetSelector: FaultTargetSelectorSchema,
  startAtMs: z.number().finite().min(0).max(60_000),
  magnitude: z.number().finite().min(0).max(100_000).optional(),
});
export type CaseStudyFaultRule = z.infer<typeof CaseStudyFaultRuleSchema>;

export const CaseStudyFailureScenarioSchema = z.object({
  id: z.string().trim().min(1),
  title: BilingualTextSchema,
  description: BilingualTextSchema,
  expectedImpact: BilingualTextSchema,
  mitigationStrategy: BilingualTextSchema,
  faults: z.array(CaseStudyFaultRuleSchema).min(1),
});
export type CaseStudyFailureScenario = z.infer<
  typeof CaseStudyFailureScenarioSchema
>;

export const SecurityConsiderationItemSchema = z.object({
  id: z.string().trim().min(1),
  threat: BilingualTextSchema,
  impact: BilingualTextSchema,
  defense: BilingualTextSchema,
});
export type SecurityConsiderationItem = z.infer<
  typeof SecurityConsiderationItemSchema
>;

export const CostComplexityTradeOffSchema = z.object({
  costDrivers: z.array(BilingualTextSchema).min(2),
  operationalComplexityNotes: z.array(BilingualTextSchema).min(2),
  sizingGuidance: BilingualTextSchema,
  pricingAssumptionNote: BilingualTextSchema,
});
export type CostComplexityTradeOff = z.infer<
  typeof CostComplexityTradeOffSchema
>;

export const TrafficProfileSchema = z.object({
  arrivalKind: z.enum(["constant", "poisson", "burst", "step"]),
  rps: z.number().finite().min(1).max(10_000),
  burstRps: z.number().finite().min(1).max(15_000).optional(),
  burstEveryMs: z.number().int().min(100).max(60_000).optional(),
  burstDurationMs: z.number().int().min(50).max(30_000).optional(),
  requestTimeoutMs: z.number().int().min(50).max(120_000).optional(),
});
export type TrafficProfile = z.infer<typeof TrafficProfileSchema>;

export const ChallengeModulePatchSchema = z.object({
  nodeId: z.string().trim().min(1),
  configPatch: ArchitectureNodeConfigSchema.partial(),
});

export const ChallengeOptionalModuleSchema = z.object({
  id: z.string().trim().min(1),
  label: BilingualTextSchema,
  description: BilingualTextSchema,
  tradeOffNote: BilingualTextSchema,
  addNodes: z.array(ArchitectureNodeDocSchema),
  addConnections: z.array(ArchitectureConnectionDocSchema),
  removeConnectionIds: z.array(z.string().trim().min(1)).optional(),
  addGroups: z.array(ArchitectureGroupDocSchema).optional(),
  patchNodes: z.array(ChallengeModulePatchSchema).optional(),
});
export type ChallengeOptionalModule = z.infer<
  typeof ChallengeOptionalModuleSchema
>;

export const ChallengeLeverOptionSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean()]),
  label: BilingualTextSchema,
});

export const ChallengeParameterLeverSchema = z.object({
  id: z.string().trim().min(1),
  label: BilingualTextSchema,
  description: BilingualTextSchema,
  controlType: z.enum(["boolean", "select", "range"]),
  targetNodeId: z.string().trim().min(1).optional(),
  targetNodeKind: ArchitectureNodeKindSchema.optional(),
  configKey: z.string().trim().min(1),
  defaultValue: z.union([z.string(), z.number(), z.boolean()]),
  min: z.number().finite().optional(),
  max: z.number().finite().optional(),
  step: z.number().finite().positive().optional(),
  unit: z.string().trim().optional(),
  options: z.array(ChallengeLeverOptionSchema).optional(),
});
export type ChallengeParameterLever = z.infer<
  typeof ChallengeParameterLeverSchema
>;

export const CaseStudyChallengeCriteriaSchema = z.object({
  minSettledRequests: z.number().int().positive().default(40),
  maxP95LatencyMs: z.number().positive().optional(),
  maxP99LatencyMs: z.number().positive().optional(),
  maxErrorRate: z.number().min(0).max(1).optional(),
  minAvailabilityPct: z.number().min(0).max(100).optional(),
  minFailureWindowAvailabilityPct: z.number().min(0).max(100).optional(),
  maxPeakQueueDepth: z.number().int().nonnegative().optional(),
  maxPrimaryDbLoadRatio: z.number().min(0).max(2).optional(),
  minCacheHitRatio: z.number().min(0).max(1).optional(),
  maxDuplicateSideEffects: z.number().int().nonnegative().optional(),
  minIdempotencyHits: z.number().int().nonnegative().optional(),
  maxPeakNodeUtilization: z.number().min(0).max(2).optional(),
  minCompletedRps: z.number().positive().optional(),
  maxModeledMonthlyCostUsd: z.number().positive().optional(),
});
export type CaseStudyChallengeCriteria = z.infer<
  typeof CaseStudyChallengeCriteriaSchema
>;

export const VerifiedChallengeSolutionSchema = z.object({
  id: z.string().trim().min(1),
  name: BilingualTextSchema,
  summary: BilingualTextSchema,
  tradeOffAnalysis: BilingualTextSchema,
  activeModuleIds: z.array(z.string().trim().min(1)),
  leverValues: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean()]),
  ),
});
export type VerifiedChallengeSolution = z.infer<
  typeof VerifiedChallengeSolutionSchema
>;

export const CaseStudyChallengeSchema = z.object({
  id: z.string().trim().min(1),
  title: BilingualTextSchema,
  prompt: BilingualTextSchema,
  scenarioDescription: BilingualTextSchema,
  seed: z.number().int(),
  durationMs: z.number().int().min(2000).max(15_000),
  trafficOverride: TrafficProfileSchema,
  faultRules: z.array(CaseStudyFaultRuleSchema),
  starterDocument: ArchitectureDocumentSchema,
  optionalModules: z.array(ChallengeOptionalModuleSchema).min(2),
  parameterLevers: z.array(ChallengeParameterLeverSchema).min(2),
  criteria: CaseStudyChallengeCriteriaSchema,
  verifiedSolutions: z.array(VerifiedChallengeSolutionSchema).min(2),
  tradeOffReflection: BilingualTextSchema,
});
export type CaseStudyChallenge = z.infer<typeof CaseStudyChallengeSchema>;

export const CaseStudyQuizOptionSchema = z.object({
  id: z.string().trim().min(1),
  text: BilingualTextSchema,
  whyWrong: BilingualTextSchema.optional(),
});

export const CaseStudyQuizQuestionSchema = z
  .object({
    id: z.string().trim().min(1),
    question: BilingualTextSchema,
    conceptTag: z.string().trim().min(1),
    options: z.array(CaseStudyQuizOptionSchema).min(3).max(5),
    correctOptionId: z.string().trim().min(1),
    explanation: BilingualTextSchema,
  })
  .refine(
    (q) => q.options.some((opt) => opt.id === q.correctOptionId),
    { message: "correctOptionId must match one of the options" },
  );
export type CaseStudyQuizQuestion = z.infer<
  typeof CaseStudyQuizQuestionSchema
>;

export const CaseStudyReferenceSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(4),
  source: z.string().trim().min(2),
  url: z.string().url().optional(),
  kind: z.enum(["rfc", "spec", "documentation", "book", "paper"]),
  note: BilingualTextSchema,
});
export type CaseStudyReference = z.infer<typeof CaseStudyReferenceSchema>;

export const CaseStudyLimitationsSchema = z.object({
  assumptions: z.array(BilingualTextSchema).min(3),
  limitations: z.array(BilingualTextSchema).min(3),
  educationalDisclaimer: BilingualTextSchema,
});
export type CaseStudyLimitations = z.infer<typeof CaseStudyLimitationsSchema>;

export const CaseStudyDefinitionSchema = z.object({
  schemaVersion: z.literal(CASE_STUDY_SCHEMA_VERSION),
  id: z.string().trim().min(1),
  number: z.number().int().min(1).max(12),
  slug: z.string().trim().min(1),
  category: CaseStudyCategorySchema,
  difficulty: CaseStudyDifficultySchema,
  estimatedMinutes: z.number().int().min(10).max(90),
  title: BilingualTextSchema,
  subtitle: BilingualTextSchema,
  summary: BilingualTextSchema,
  tags: z.array(z.string().trim().min(1)).min(3),
  relatedLessonSlugs: z.array(z.string().trim().min(1)).min(2),
  defaultSeed: z.number().int(),
  defaultDurationMs: z.number().int().min(2000).max(15_000),
  comparisonTrafficProfile: TrafficProfileSchema,
  // 19 required sections
  problemStatement: BilingualTextSchema,
  functionalRequirements: z.array(BilingualTextSchema).min(4),
  nonFunctionalRequirements: z.array(BilingualTextSchema).min(4),
  trafficAssumptions: z.array(TrafficAssumptionItemSchema).min(4),
  capacityEstimation: z.array(CapacityEstimationItemSchema).min(4),
  apiDesign: z.array(ApiEndpointSpecSchema).min(3),
  dataModel: z.array(DataModelEntitySchema).min(2),
  baselineArchitecture: ArchitectureVariantSchema,
  scaledArchitecture: ArchitectureVariantSchema,
  alternativeArchitectures: z.array(ArchitectureVariantSchema).min(1),
  bottleneckAnalysis: z.array(BottleneckAnalysisItemSchema).min(3),
  failureScenarios: z.array(CaseStudyFailureScenarioSchema).min(2),
  securityConsiderations: z.array(SecurityConsiderationItemSchema).min(3),
  costAndComplexity: CostComplexityTradeOffSchema,
  practiceChallenge: CaseStudyChallengeSchema,
  quiz: z.array(CaseStudyQuizQuestionSchema).min(5),
  references: z.array(CaseStudyReferenceSchema).min(3),
  limitations: CaseStudyLimitationsSchema,
});
export type CaseStudyDefinition = z.infer<typeof CaseStudyDefinitionSchema>;
