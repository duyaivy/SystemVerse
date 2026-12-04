import type {
  CurriculumTrack,
  GlossaryTerm,
  LessonDefinition,
} from "@/content/schemas/lesson";

export interface TrackViOverlay {
  readonly title: string;
  readonly description: string;
}

export interface GlossaryViOverlay {
  readonly term: string;
  readonly definition: string;
  readonly analogyOrExample: string;
}

export interface LessonViOverlay {
  readonly title: string;
  readonly subtitle: string;
  readonly summary: string;
  readonly learningObjectives: readonly string[];
  readonly theorySections: Readonly<
    Record<
      string,
      {
        readonly heading: string;
        readonly summary: string;
        readonly body: string;
        readonly keyPoints: readonly string[];
      }
    >
  >;
  readonly visualization: {
    readonly accentMetricLabel?: string;
    readonly stepLabels?: readonly string[];
    readonly challengeTargetSummary?: string;
  };
  readonly guidedSteps: Readonly<
    Record<
      string,
      {
        readonly title: string;
        readonly instruction: string;
        readonly recommendedAction: string;
        readonly observationPrompt: string;
      }
    >
  >;
  readonly experiments: Readonly<
    Record<
      string,
      {
        readonly title: string;
        readonly hypothesis: string;
        readonly controlsToAdjust: readonly string[];
        readonly expectedObservation: string;
        readonly takeaway: string;
      }
    >
  >;
  readonly failureScenarios?: Readonly<
    Record<
      string,
      {
        readonly title: string;
        readonly trigger: string;
        readonly impact: string;
        readonly mitigation: string;
      }
    >
  >;
  readonly challenge: {
    readonly title: string;
    readonly prompt: string;
    readonly hints: readonly string[];
    readonly successMessage: string;
  };
  readonly nodeExplanations: Readonly<
    Record<
      string,
      {
        readonly label: string;
        readonly role: string;
        readonly healthyBehavior: string;
        readonly failureMode: string;
        readonly tuningTip: string;
      }
    >
  >;
  readonly quiz: Readonly<
    Record<
      string,
      {
        readonly question: string;
        readonly conceptTag: string;
        readonly explanation: string;
        readonly options: Readonly<
          Record<
            string,
            {
              readonly text: string;
              readonly whyWrong?: string;
            }
          >
        >;
      }
    >
  >;
  readonly realWorldUseCases: readonly {
    readonly system: string;
    readonly scenario: string;
    readonly whyItFits: string;
  }[];
  readonly tradeOffs: {
    readonly pros: readonly string[];
    readonly cons: readonly string[];
    readonly useWhen: string;
    readonly avoidWhen: string;
  };
  readonly commonMisconceptions?: readonly {
    readonly misconception: string;
    readonly reality: string;
  }[];
  readonly assumptionsAndLimitations: {
    readonly assumptions: readonly string[];
    readonly limitations: readonly string[];
    readonly disclaimer: string;
  };
  readonly keyTakeaways?: readonly string[];
  readonly references: Readonly<
    Record<
      string,
      {
        readonly title?: string;
        readonly note: string;
      }
    >
  >;
}

export function applyTrackViOverlay(
  track: CurriculumTrack,
  overlay: TrackViOverlay | undefined,
): CurriculumTrack {
  if (!overlay) return track;
  return {
    ...track,
    title: overlay.title,
    description: overlay.description,
  };
}

export function applyGlossaryViOverlay(
  term: GlossaryTerm,
  overlay: GlossaryViOverlay | undefined,
): GlossaryTerm {
  if (!overlay) return term;
  return {
    ...term,
    term: overlay.term,
    definition: overlay.definition,
    analogyOrExample: overlay.analogyOrExample,
  };
}

export function applyLessonViOverlay(
  lesson: LessonDefinition,
  overlay: LessonViOverlay | undefined,
): LessonDefinition {
  if (!overlay) return lesson;

  return {
    ...lesson,
    title: overlay.title,
    subtitle: overlay.subtitle,
    summary: overlay.summary,
    learningObjectives: [...overlay.learningObjectives],
    theorySections: lesson.theorySections.map((sec) => {
      const ov = overlay.theorySections[sec.id];
      return ov
        ? {
            ...sec,
            heading: ov.heading,
            summary: ov.summary,
            body: ov.body,
            keyPoints: [...ov.keyPoints],
          }
        : sec;
    }),
    visualization:
      lesson.visualization.kind === "des_topology"
        ? {
            ...lesson.visualization,
            accentMetricLabel:
              overlay.visualization.accentMetricLabel ??
              lesson.visualization.accentMetricLabel,
          }
        : {
            ...lesson.visualization,
            stepLabels: overlay.visualization.stepLabels
              ? [...overlay.visualization.stepLabels]
              : lesson.visualization.stepLabels,
            challengeTargetSummary:
              overlay.visualization.challengeTargetSummary ??
              lesson.visualization.challengeTargetSummary,
          },
    guidedSteps: lesson.guidedSteps.map((step) => {
      const ov = overlay.guidedSteps[step.id];
      return ov
        ? {
            ...step,
            title: ov.title,
            instruction: ov.instruction,
            recommendedAction: ov.recommendedAction,
            observationPrompt: ov.observationPrompt,
          }
        : step;
    }),
    experiments: lesson.experiments.map((exp) => {
      const ov = overlay.experiments[exp.id];
      return ov
        ? {
            ...exp,
            title: ov.title,
            hypothesis: ov.hypothesis,
            controlsToAdjust: [...ov.controlsToAdjust],
            expectedObservation: ov.expectedObservation,
            takeaway: ov.takeaway,
          }
        : exp;
    }),
    failureScenarios: lesson.failureScenarios?.map((fs) => {
      const ov = overlay.failureScenarios?.[fs.id];
      return ov
        ? {
            ...fs,
            title: ov.title,
            trigger: ov.trigger,
            impact: ov.impact,
            mitigation: ov.mitigation,
          }
        : fs;
    }),
    challenge: {
      ...lesson.challenge,
      title: overlay.challenge.title,
      prompt: overlay.challenge.prompt,
      hints: [...overlay.challenge.hints],
      successMessage: overlay.challenge.successMessage,
    },
    nodeExplanations: lesson.nodeExplanations.map((node) => {
      const ov = overlay.nodeExplanations[node.nodeId];
      return ov
        ? {
            ...node,
            label: ov.label,
            role: ov.role,
            healthyBehavior: ov.healthyBehavior,
            failureMode: ov.failureMode,
            tuningTip: ov.tuningTip,
          }
        : node;
    }),
    quiz: lesson.quiz.map((q) => {
      const ov = overlay.quiz[q.id];
      if (!ov) return q;
      return {
        ...q,
        question: ov.question,
        conceptTag: ov.conceptTag,
        explanation: ov.explanation,
        options: q.options.map((opt) => {
          const optOv = ov.options[opt.id];
          if (!optOv) return opt;
          return {
            ...opt,
            text: optOv.text,
            whyWrong: optOv.whyWrong ?? opt.whyWrong,
          };
        }),
      };
    }),
    realWorldUseCases: overlay.realWorldUseCases.map((uc) => ({ ...uc })),
    tradeOffs: {
      pros: [...overlay.tradeOffs.pros],
      cons: [...overlay.tradeOffs.cons],
      useWhen: overlay.tradeOffs.useWhen,
      avoidWhen: overlay.tradeOffs.avoidWhen,
    },
    commonMisconceptions: overlay.commonMisconceptions
      ? overlay.commonMisconceptions.map((cm) => ({ ...cm }))
      : lesson.commonMisconceptions,
    assumptionsAndLimitations: {
      assumptions: [...overlay.assumptionsAndLimitations.assumptions],
      limitations: [...overlay.assumptionsAndLimitations.limitations],
      disclaimer: overlay.assumptionsAndLimitations.disclaimer,
    },
    keyTakeaways: overlay.keyTakeaways
      ? [...overlay.keyTakeaways]
      : lesson.keyTakeaways,
    references: lesson.references.map((ref) => {
      const ov = overlay.references[ref.id];
      return ov
        ? {
            ...ref,
            title: ov.title ?? ref.title,
            note: ov.note,
          }
        : ref;
    }),
  };
}

export function auditLessonViOverlayCoverage(
  lessons: ReadonlyArray<LessonDefinition>,
  overlays: Readonly<Record<string, LessonViOverlay>>,
): string[] {
  const gaps: string[] = [];

  for (const lesson of lessons) {
    const ov = overlays[lesson.id];
    if (!ov) {
      gaps.push(`Missing LessonViOverlay for ${lesson.id}`);
      continue;
    }

    if (ov.learningObjectives.length !== lesson.learningObjectives.length) {
      gaps.push(`${lesson.id}: learningObjectives length mismatch`);
    }
    for (const sec of lesson.theorySections) {
      const secOv = ov.theorySections[sec.id];
      if (!secOv) {
        gaps.push(`${lesson.id}: missing theorySection ${sec.id}`);
      } else if (secOv.keyPoints.length !== sec.keyPoints.length) {
        gaps.push(`${lesson.id}: theorySection ${sec.id} keyPoints length mismatch`);
      }
    }
    if (lesson.visualization.kind === "des_topology") {
      if (!ov.visualization.accentMetricLabel) {
        gaps.push(`${lesson.id}: missing visualization.accentMetricLabel`);
      }
    } else {
      if (!ov.visualization.challengeTargetSummary) {
        gaps.push(`${lesson.id}: missing visualization.challengeTargetSummary`);
      }
      if (
        !ov.visualization.stepLabels ||
        ov.visualization.stepLabels.length !== lesson.visualization.stepLabels.length
      ) {
        gaps.push(`${lesson.id}: visualization.stepLabels length mismatch`);
      }
    }
    for (const step of lesson.guidedSteps) {
      if (!ov.guidedSteps[step.id]) {
        gaps.push(`${lesson.id}: missing guidedStep ${step.id}`);
      }
    }
    for (const exp of lesson.experiments) {
      const expOv = ov.experiments[exp.id];
      if (!expOv) {
        gaps.push(`${lesson.id}: missing experiment ${exp.id}`);
      } else if (expOv.controlsToAdjust.length !== exp.controlsToAdjust.length) {
        gaps.push(`${lesson.id}: experiment ${exp.id} controlsToAdjust length mismatch`);
      }
    }
    if (lesson.failureScenarios) {
      for (const fs of lesson.failureScenarios) {
        if (!ov.failureScenarios?.[fs.id]) {
          gaps.push(`${lesson.id}: missing failureScenario ${fs.id}`);
        }
      }
    }
    if (ov.challenge.hints.length !== lesson.challenge.hints.length) {
      gaps.push(`${lesson.id}: challenge.hints length mismatch`);
    }
    for (const node of lesson.nodeExplanations) {
      if (!ov.nodeExplanations[node.nodeId]) {
        gaps.push(`${lesson.id}: missing nodeExplanation ${node.nodeId}`);
      }
    }
    for (const q of lesson.quiz) {
      const qOv = ov.quiz[q.id];
      if (!qOv) {
        gaps.push(`${lesson.id}: missing quiz ${q.id}`);
      } else {
        for (const opt of q.options) {
          if (!qOv.options[opt.id]) {
            gaps.push(`${lesson.id}: quiz ${q.id} missing option ${opt.id}`);
          }
        }
      }
    }
    if (ov.realWorldUseCases.length !== lesson.realWorldUseCases.length) {
      gaps.push(`${lesson.id}: realWorldUseCases length mismatch`);
    }
    if (
      ov.tradeOffs.pros.length !== lesson.tradeOffs.pros.length ||
      ov.tradeOffs.cons.length !== lesson.tradeOffs.cons.length
    ) {
      gaps.push(`${lesson.id}: tradeOffs pros/cons length mismatch`);
    }
    if (
      lesson.commonMisconceptions &&
      ov.commonMisconceptions?.length !== lesson.commonMisconceptions.length
    ) {
      gaps.push(`${lesson.id}: commonMisconceptions length mismatch`);
    }
    if (
      ov.assumptionsAndLimitations.assumptions.length !==
        lesson.assumptionsAndLimitations.assumptions.length ||
      ov.assumptionsAndLimitations.limitations.length !==
        lesson.assumptionsAndLimitations.limitations.length
    ) {
      gaps.push(`${lesson.id}: assumptionsAndLimitations length mismatch`);
    }
    if (
      lesson.keyTakeaways &&
      ov.keyTakeaways?.length !== lesson.keyTakeaways.length
    ) {
      gaps.push(`${lesson.id}: keyTakeaways length mismatch`);
    }
    for (const ref of lesson.references) {
      if (!ov.references[ref.id]) {
        gaps.push(`${lesson.id}: missing reference ${ref.id}`);
      }
    }
  }

  return gaps;
}
