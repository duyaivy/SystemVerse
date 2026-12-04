import type {
  LessonDefinition,
  LessonDifficulty,
} from "@/content/schemas/lesson";

export interface LocalizedLessonCardSummary {
  readonly id: string;
  readonly number: number;
  readonly order: number;
  readonly slug: string;
  readonly trackSlug: string;
  readonly difficulty: LessonDifficulty;
  readonly estimatedMinutes: number;
  readonly tags: ReadonlyArray<string>;
  readonly visualizationKind: "des_topology" | "step_visualizer";
  readonly experimentCount: number;
  readonly quizCount: number;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly subtitleVi: string;
  readonly subtitleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
}

export function buildLocalizedLessonSummaries(
  lessonsVi: ReadonlyArray<LessonDefinition>,
  lessonsEn: ReadonlyArray<LessonDefinition>,
): ReadonlyArray<LocalizedLessonCardSummary> {
  const enMap = new Map(lessonsEn.map((l) => [l.id, l]));
  return lessonsVi.map((vi) => {
    const en = enMap.get(vi.id) ?? vi;
    return {
      id: vi.id,
      number: vi.number,
      order: vi.order,
      slug: vi.slug,
      trackSlug: vi.trackSlug,
      difficulty: vi.difficulty,
      estimatedMinutes: vi.estimatedMinutes,
      tags: vi.tags,
      visualizationKind: vi.visualization.kind,
      experimentCount: vi.experiments.length,
      quizCount: vi.quiz.length,
      titleVi: vi.title,
      titleEn: en.title,
      subtitleVi: vi.subtitle,
      subtitleEn: en.subtitle,
      summaryVi: vi.summary,
      summaryEn: en.summary,
    };
  });
}
