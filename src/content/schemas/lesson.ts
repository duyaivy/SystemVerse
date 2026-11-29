import { z } from "zod";

export const LEARNING_SCHEMA_VERSION = 1 as const;

export const DifficultySchema = z.enum(["beginner", "intermediate", "advanced"]);
export type LessonDifficulty = z.infer<typeof DifficultySchema>;

export const LessonStatusSchema = z.enum(["published", "draft"]);
export type LessonStatus = z.infer<typeof LessonStatusSchema>;

export const ReferenceKindSchema = z.enum([
  "rfc",
  "spec",
  "documentation",
  "book",
  "paper",
]);

export const TechnicalReferenceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(4),
  source: z.string().min(2),
  url: z.string().url().optional(),
  kind: ReferenceKindSchema,
  note: z.string().min(8),
});
export type TechnicalReference = z.infer<typeof TechnicalReferenceSchema>;

export const TheorySectionSchema = z.object({
  id: z.string().min(1),
  heading: z.string().min(3),
  summary: z.string().min(12),
  body: z.string().min(40),
  keyPoints: z.array(z.string().min(6)).min(2),
});
export type TheorySection = z.infer<typeof TheorySectionSchema>;

export const GuidedStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  instruction: z.string().min(12),
  recommendedAction: z.string().min(6),
  observationPrompt: z.string().min(10),
});
export type GuidedStep = z.infer<typeof GuidedStepSchema>;

export const InteractiveExperimentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(4),
  hypothesis: z.string().min(10),
  controlsToAdjust: z.array(z.string().min(3)).min(1),
  expectedObservation: z.string().min(12),
  takeaway: z.string().min(10),
});
export type InteractiveExperiment = z.infer<typeof InteractiveExperimentSchema>;

export const ContextualNodeExplanationSchema = z.object({
  nodeId: z.string().min(1),
  label: z.string().min(2),
  role: z.string().min(10),
  healthyBehavior: z.string().min(10),
  failureMode: z.string().min(10),
  tuningTip: z.string().min(8),
});
export type ContextualNodeExplanation = z.infer<typeof ContextualNodeExplanationSchema>;

export const QuizOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(3),
  whyWrong: z.string().optional(),
});

export const QuizQuestionSchema = z
  .object({
    id: z.string().min(1),
    question: z.string().min(10),
    conceptTag: z.string().min(2),
    options: z.array(QuizOptionSchema).min(3).max(5),
    correctOptionId: z.string().min(1),
    explanation: z.string().min(20),
  })
  .refine(
    (q) => q.options.some((opt) => opt.id === q.correctOptionId),
    { message: "correctOptionId must match one of the options" },
  );
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

export const RealWorldUseCaseSchema = z.object({
  system: z.string().min(2),
  scenario: z.string().min(12),
  whyItFits: z.string().min(12),
});
export type RealWorldUseCase = z.infer<typeof RealWorldUseCaseSchema>;

export const TradeOffsSchema = z.object({
  pros: z.array(z.string().min(8)).min(2),
  cons: z.array(z.string().min(8)).min(2),
  useWhen: z.string().min(12),
  avoidWhen: z.string().min(12),
});

export const AssumptionsAndLimitationsSchema = z.object({
  assumptions: z.array(z.string().min(12)).min(2),
  limitations: z.array(z.string().min(12)).min(2),
  disclaimer: z.string().min(12),
});

export const DesChallengeCriteriaSchema = z.object({
  minSettledRequests: z.number().int().positive().default(15),
  maxP95LatencyMs: z.number().positive().optional(),
  maxP99LatencyMs: z.number().positive().optional(),
  maxErrorRate: z.number().min(0).max(1).optional(),
  maxQueueDepth: z.number().int().nonnegative().optional(),
  minCacheHitRatio: z.number().min(0).max(1).optional(),
  maxStaleReads: z.number().int().nonnegative().optional(),
  requiredStrategy: z
    .enum([
      "round_robin",
      "weighted_round_robin",
      "random",
      "least_connections",
      "consistent_hash",
    ])
    .optional(),
  requiredControlMatch: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional(),
});
export type DesChallengeCriteria = z.infer<typeof DesChallengeCriteriaSchema>;

export const DesTopologyPresetKeySchema = z.enum([
  "client-server-baseline",
  "vertical-scaling-ceiling",
  "horizontal-scaling-stateless",
  "lb-health-failover",
  "lb-round-robin-skew",
  "lb-weighted-capacity",
  "lb-least-connections-tail",
  "auto-scaling-cold-start",
  "cache-fundamentals-read",
  "cache-aside-pattern",
  "read-through-inline",
  "write-through-sync",
  "write-back-buffered",
  "cache-ttl-invalidation",
  "cache-lru-vs-lfu",
  "cache-stampede-penetration",
  "db-connection-pooling",
  "db-read-replicas-lag",
]);
export type DesTopologyPresetKey = z.infer<typeof DesTopologyPresetKeySchema>;

export const DesControlCapabilitiesSchema = z.object({
  rpsRange: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
  presetsRps: z.array(z.number().positive()).min(2),
  allowRoutingStrategy: z.boolean().optional(),
  allowNodeCrash: z.boolean().optional(),
  allowLatencySpike: z.boolean().optional(),
  allowCachePolicy: z.boolean().optional(),
  allowEvictionPolicy: z.boolean().optional(),
  allowSingleflight: z.boolean().optional(),
  allowPoolSizing: z.boolean().optional(),
  allowReplicaLagControl: z.boolean().optional(),
  allowAutoScaleReplicas: z.boolean().optional(),
});
export type DesControlCapabilities = z.infer<typeof DesControlCapabilitiesSchema>;

export const StepVisualizerTypeSchema = z.enum([
  "protocol_timeline",
  "consistent_hash_ring",
  "storage_index",
  "transaction_concurrency",
]);
export type StepVisualizerType = z.infer<typeof StepVisualizerTypeSchema>;

export const StepScenarioKeySchema = z.enum([
  "dns-resolution",
  "tcp-vs-udp",
  "tcp-three-way-handshake",
  "http-request-lifecycle",
  "https-and-tls",
  "rest-apis",
  "websocket-sse-polling",
  "consistent-hashing",
  "relational-vs-nosql",
  "database-indexing",
  "btree-vs-hash",
  "acid-transactions",
  "isolation-levels",
  "optimistic-vs-pessimistic",
]);
export type StepScenarioKey = z.infer<typeof StepScenarioKeySchema>;

export const VisualizationSpecSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("des_topology"),
    presetKey: DesTopologyPresetKeySchema,
    defaultSeed: z.number().int().positive(),
    initialRps: z.number().positive(),
    controls: DesControlCapabilitiesSchema,
    challengeCriteria: DesChallengeCriteriaSchema,
    accentMetricLabel: z.string().min(2),
  }),
  z.object({
    kind: z.literal("step_visualizer"),
    visualizerType: StepVisualizerTypeSchema,
    scenarioKey: StepScenarioKeySchema,
    stepLabels: z.array(z.string().min(4)).min(3),
    challengeTargetSummary: z.string().min(10),
    challengeValidationKey: z.string().min(3),
  }),
]);
export type VisualizationSpec = z.infer<typeof VisualizationSpecSchema>;

export const LessonChallengeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(4),
  prompt: z.string().min(15),
  hints: z.array(z.string().min(8)).min(1),
  successMessage: z.string().min(10),
});

export const LessonDefinitionSchema = z.object({
  schemaVersion: z.literal(LEARNING_SCHEMA_VERSION),
  id: z.string().min(3),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  trackId: z.enum(["track-01", "track-02", "track-03", "track-04"]),
  trackSlug: z.enum([
    "internet-and-networking",
    "scaling-and-load-balancing",
    "caching",
    "database-fundamentals",
  ]),
  number: z.number().int().min(1).max(32),
  order: z.number().int().min(1).max(8),
  status: LessonStatusSchema,
  difficulty: DifficultySchema,
  estimatedMinutes: z.number().int().min(5).max(60),
  prerequisites: z.array(z.string()),
  tags: z.array(z.string().min(2)).min(2),
  title: z.string().min(4),
  subtitle: z.string().min(8),
  summary: z.string().min(20),
  learningObjectives: z.array(z.string().min(10)).min(3),
  theorySections: z.array(TheorySectionSchema).min(2),
  visualization: VisualizationSpecSchema,
  guidedSteps: z.array(GuidedStepSchema).min(1),
  experiments: z.array(InteractiveExperimentSchema).min(2),
  challenge: LessonChallengeSchema,
  nodeExplanations: z.array(ContextualNodeExplanationSchema).min(2),
  quiz: z.array(QuizQuestionSchema).min(5),
  realWorldUseCases: z.array(RealWorldUseCaseSchema).min(2),
  tradeOffs: TradeOffsSchema,
  assumptionsAndLimitations: AssumptionsAndLimitationsSchema,
  glossaryTermIds: z.array(z.string().min(2)).min(2),
  references: z.array(TechnicalReferenceSchema).min(2),
});
export type LessonDefinition = z.infer<typeof LessonDefinitionSchema>;

export const CurriculumTrackSchema = z.object({
  schemaVersion: z.literal(LEARNING_SCHEMA_VERSION),
  id: z.enum(["track-01", "track-02", "track-03", "track-04"]),
  code: z.enum(["01", "02", "03", "04"]),
  slug: z.enum([
    "internet-and-networking",
    "scaling-and-load-balancing",
    "caching",
    "database-fundamentals",
  ]),
  order: z.number().int().min(1).max(4),
  title: z.string().min(4),
  description: z.string().min(20),
  difficulty: DifficultySchema,
  targetLessons: z.literal(8),
});
export type CurriculumTrack = z.infer<typeof CurriculumTrackSchema>;

export const GlossaryTermSchema = z.object({
  id: z.string().min(2),
  term: z.string().min(2),
  category: z.enum([
    "networking",
    "scaling",
    "caching",
    "databases",
    "reliability",
  ]),
  definition: z.string().min(15),
  analogyOrExample: z.string().min(10),
});
export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;
