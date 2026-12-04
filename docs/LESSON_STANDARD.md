# SystemVerse — Data-Driven Lesson & Lab Standard (`LESSON_STANDARD.md`)

To scale cleanly to **96 interactive learning labs** and **12 real-world case studies** across **Vietnamese (`vi`, default)** and **English (`en`)**, all educational content is authored as **strongly typed, Zod-validated data** in `src/content/` with mandatory 1:1 bilingual parity.

## 1. Content Hierarchy

```text
Track (12 total)
 └── Lab (8 per track = 96 total)
      ├── Metadata (slug, difficulty, prerequisites, estimatedMinutes, tags)
      ├── Bilingual Copy (BOTH en and vi required — 0 overlay coverage gaps)
      ├── Initial Topology (nodes, edges, default parameters)
      ├── Controls & Fault Presets (allowed sliders, fault scenarios)
      ├── Model Assumptions & Limitations (MANDATORY, non-empty)
      ├── Verification Objectives (deterministic metric/state predicates)
      └── Quiz Questions (conceptual + scenario-based with explanations)

CaseStudy (12 total)
 ├── Metadata & Architectural Brief
 ├── Reference Topology + Alternative Trade-off Topologies
 ├── Guided Incident / Scale Walkthroughs (fault schedules)
 ├── Model Assumptions & Limitations (MANDATORY, non-empty)
 └── Design Review Questions & Trade-off Matrix
```

## 2. Core Data Schema (Conceptual Contract)

Implemented with Zod in `src/content/schemas/` during Phase 01/03:

```ts
export interface LocalizedText {
  readonly en: string;
  readonly vi?: string;
}

export interface LabDefinition {
  readonly id: string;                 // e.g. "t3-l04-cache-stampede"
  readonly slug: string;               // URL slug: "cache-stampede"
  readonly trackId: string;            // "T1" .. "T8"
  readonly order: number;              // 1 .. 12
  readonly difficulty: "beginner" | "intermediate" | "advanced";
  readonly estimatedMinutes: number;
  readonly prerequisites: readonly string[];
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly learningObjectives: readonly LocalizedText[];
  readonly conceptGuide: readonly {
    readonly heading: LocalizedText;
    readonly body: LocalizedText;
  }[];
  readonly simulation: {
    readonly defaultSeed: number;
    readonly durationMs: number;       // Suggested evaluation window
    readonly topology: TopologySpec;   // Nodes, edges, capacities, latencies
    readonly adjustableParams: readonly ParameterControlSpec[];
    readonly availableFaults: readonly FaultPresetSpec[];
  };
  readonly limitations: {
    readonly assumptions: readonly LocalizedText[];
    readonly omittedFactors: readonly LocalizedText[];
    readonly realWorldNotes: LocalizedText;
  };
  readonly objectives: readonly LabObjectiveSpec[];
  readonly quiz: readonly QuizQuestionSpec[];
}
```

## 3. Mandatory Quality Bar for Every Lab

1. **Explicit Model Honesty:** Every lab **must** populate `limitations.assumptions`, `limitations.omittedFactors`, and `limitations.realWorldNotes`. The Zod schema rejects empty arrays.
2. **Clear "Break It" Moment:** Every lab must include at least one pre-configured fault scenario (e.g., *Flush Cache During Traffic Spike*, *Partition Primary DB*, *Inject 400ms Downstream Tail Latency*) so learners experience failure visually before fixing it.
3. **Deterministic Objectives:** Objectives must evaluate strictly against engine metrics/state (e.g., `p99LatencyMs <= 120 && errorRate <= 0.01` over a 30s virtual window) and be verified by automated tests against a known passing configuration and a known failing configuration.
4. **Actionable Quiz Feedback:** Every quiz question must explain *why* the correct answer is right and *why* distractors fail in production systems.
5. **No Custom One-Off React Pages:** Labs must render through the shared `/labs/[slug]` workspace. If a new lab needs a visualization primitive not yet supported, add a reusable primitive to `src/scene/` and `src/engine/` rather than hardcoding a lab-specific page.

## 4. Automated Content Validation (CI Gate)

A Vitest content-integrity suite (`tests/unit/content.validation.test.ts`) will validate on every PR:
- All tracks, labs, and case studies parse cleanly against Zod schemas.
- All slugs and IDs are globally unique.
- All prerequisite IDs resolve to existing labs.
- Every lab's `topology` validates against the simulation engine's topology validator (no dangling edges, valid node types, positive capacities).
- Every lab's reference solution passes its own deterministic objectives under `defaultSeed`.
