import {
  LessonDefinitionSchema,
  LEARNING_SCHEMA_VERSION,
  type CurriculumTrack,
  type LessonDefinition,
  type LessonDifficulty,
} from "@/content/schemas/lesson";
import { GLOSSARY_MAP } from "@/content/glossary";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import { TRACK_01_LESSONS } from "@/content/learning/tracks/track01";
import { TRACK_02_LESSONS } from "@/content/learning/tracks/track02";
import { TRACK_03_LESSONS } from "@/content/learning/tracks/track03";
import { TRACK_04_LESSONS } from "@/content/learning/tracks/track04";
import { TRACK_05_LESSONS } from "@/content/learning/tracks/track05";
import { TRACK_06_LESSONS } from "@/content/learning/tracks/track06";
import { TRACK_07_LESSONS } from "@/content/learning/tracks/track07";
import { TRACK_08_LESSONS } from "@/content/learning/tracks/track08";
import { TRACK_09_LESSONS } from "@/content/learning/tracks/track09";
import { TRACK_10_LESSONS } from "@/content/learning/tracks/track10";
import { TRACK_11_LESSONS } from "@/content/learning/tracks/track11";
import { TRACK_12_LESSONS } from "@/content/learning/tracks/track12";

const ALL_RAW_LESSONS: ReadonlyArray<LessonDefinition> = [
  ...TRACK_01_LESSONS,
  ...TRACK_02_LESSONS,
  ...TRACK_03_LESSONS,
  ...TRACK_04_LESSONS,
  ...TRACK_05_LESSONS,
  ...TRACK_06_LESSONS,
  ...TRACK_07_LESSONS,
  ...TRACK_08_LESSONS,
  ...TRACK_09_LESSONS,
  ...TRACK_10_LESSONS,
  ...TRACK_11_LESSONS,
  ...TRACK_12_LESSONS,
];

/**
 * Validates and parses all registered fundamental lessons using Zod v1 schema.
 */
export const FUNDAMENTAL_LESSONS: ReadonlyArray<LessonDefinition> = ALL_RAW_LESSONS.map(
  (lesson) => LessonDefinitionSchema.parse(lesson),
);

export const PUBLISHED_FUNDAMENTAL_LESSONS: ReadonlyArray<LessonDefinition> =
  FUNDAMENTAL_LESSONS.filter((lesson) => lesson.status === "published").sort(
    (a, b) => a.number - b.number,
  );

export function getFundamentalTrackBySlug(
  slug: string,
): CurriculumTrack | undefined {
  return FUNDAMENTAL_TRACKS.find((t) => t.slug === slug);
}

export function getFundamentalTrackById(
  id: string,
): CurriculumTrack | undefined {
  return FUNDAMENTAL_TRACKS.find((t) => t.id === id);
}

export function getFundamentalLessonsByTrackSlug(
  trackSlug: string,
): ReadonlyArray<LessonDefinition> {
  return PUBLISHED_FUNDAMENTAL_LESSONS.filter((l) => l.trackSlug === trackSlug).sort(
    (a, b) => a.order - b.order,
  );
}

export function getFundamentalLessonBySlugs(
  trackSlug: string,
  lessonSlug: string,
): LessonDefinition | undefined {
  return PUBLISHED_FUNDAMENTAL_LESSONS.find(
    (l) => l.trackSlug === trackSlug && l.slug === lessonSlug,
  );
}

export function getFundamentalLessonById(
  id: string,
): LessonDefinition | undefined {
  return PUBLISHED_FUNDAMENTAL_LESSONS.find((l) => l.id === id);
}

export function getFundamentalLessonBySlug(
  slug: string,
): LessonDefinition | undefined {
  return PUBLISHED_FUNDAMENTAL_LESSONS.find((l) => l.slug === slug);
}

export function getAdjacentFundamentalLessons(lesson: LessonDefinition): {
  readonly prev?: LessonDefinition;
  readonly next?: LessonDefinition;
  readonly trackPrev?: LessonDefinition;
  readonly trackNext?: LessonDefinition;
} {
  const globalIdx = PUBLISHED_FUNDAMENTAL_LESSONS.findIndex((l) => l.id === lesson.id);
  const trackList = getFundamentalLessonsByTrackSlug(lesson.trackSlug);
  const trackIdx = trackList.findIndex((l) => l.id === lesson.id);

  return {
    prev: globalIdx > 0 ? PUBLISHED_FUNDAMENTAL_LESSONS[globalIdx - 1] : undefined,
    next:
      globalIdx >= 0 && globalIdx < PUBLISHED_FUNDAMENTAL_LESSONS.length - 1
        ? PUBLISHED_FUNDAMENTAL_LESSONS[globalIdx + 1]
        : undefined,
    trackPrev: trackIdx > 0 ? trackList[trackIdx - 1] : undefined,
    trackNext:
      trackIdx >= 0 && trackIdx < trackList.length - 1
        ? trackList[trackIdx + 1]
        : undefined,
  };
}

export function getPrerequisiteLessons(
  lesson: LessonDefinition,
): ReadonlyArray<LessonDefinition> {
  return lesson.prerequisites
    .map((id) => getFundamentalLessonById(id))
    .filter((l): l is LessonDefinition => l !== undefined);
}

export function getDependentLessons(
  lessonId: string,
): ReadonlyArray<LessonDefinition> {
  return PUBLISHED_FUNDAMENTAL_LESSONS.filter((l) =>
    l.prerequisites.includes(lessonId),
  );
}

export interface LessonSearchFilter {
  readonly query?: string;
  readonly trackSlug?: string;
  readonly difficulty?: LessonDifficulty | "all";
  readonly visualizationKind?: "des_topology" | "step_visualizer" | "all";
}

export function searchFundamentalLessons(
  filter: LessonSearchFilter = {},
): ReadonlyArray<LessonDefinition> {
  const q = (filter.query ?? "").trim().toLowerCase();
  const trackSlug = filter.trackSlug;
  const difficulty = filter.difficulty ?? "all";
  const vizKind = filter.visualizationKind ?? "all";

  return PUBLISHED_FUNDAMENTAL_LESSONS.filter((lesson) => {
    if (trackSlug && trackSlug !== "all" && lesson.trackSlug !== trackSlug) {
      return false;
    }
    if (difficulty !== "all" && lesson.difficulty !== difficulty) {
      return false;
    }
    if (vizKind !== "all" && lesson.visualization.kind !== vizKind) {
      return false;
    }
    if (q.length === 0) return true;

    return (
      lesson.title.toLowerCase().includes(q) ||
      lesson.subtitle.toLowerCase().includes(q) ||
      lesson.summary.toLowerCase().includes(q) ||
      lesson.tags.some((t) => t.toLowerCase().includes(q)) ||
      String(lesson.number) === q
    );
  });
}

/**
 * Validates referential integrity across all lessons in a set:
 * unique IDs/slugs/numbers, valid prerequisites without cycles,
 * valid glossary term IDs, and schema version compliance.
 */
export function validateLessonCollectionIntegrity(
  lessons: ReadonlyArray<LessonDefinition>,
): { readonly valid: boolean; readonly errors: ReadonlyArray<string> } {
  const errors: string[] = [];
  const ids = new Set<string>();
  const slugs = new Set<string>();
  const numbers = new Set<number>();
  const lessonMap = new Map<string, LessonDefinition>();

  for (const raw of lessons) {
    const parsed = LessonDefinitionSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Schema validation failed for "${raw.id}": ${parsed.error.message}`);
      continue;
    }
    const lesson = parsed.data;
    if (lesson.schemaVersion !== LEARNING_SCHEMA_VERSION) {
      errors.push(`Lesson ${lesson.id} has unexpected schemaVersion.`);
    }
    if (ids.has(lesson.id)) errors.push(`Duplicate lesson id: ${lesson.id}`);
    if (slugs.has(lesson.slug)) errors.push(`Duplicate lesson slug: ${lesson.slug}`);
    if (numbers.has(lesson.number)) errors.push(`Duplicate lesson number: ${lesson.number}`);

    ids.add(lesson.id);
    slugs.add(lesson.slug);
    numbers.add(lesson.number);
    lessonMap.set(lesson.id, lesson);

    for (const termId of lesson.glossaryTermIds) {
      if (!GLOSSARY_MAP.has(termId)) {
        errors.push(`Lesson ${lesson.id} references unknown glossaryTermId "${termId}".`);
      }
    }
  }

  for (const lesson of lessonMap.values()) {
    for (const prereqId of lesson.prerequisites) {
      if (prereqId === lesson.id) {
        errors.push(`Lesson ${lesson.id} lists itself as a prerequisite.`);
      } else if (!lessonMap.has(prereqId)) {
        errors.push(`Lesson ${lesson.id} references unknown prerequisite "${prereqId}".`);
      }
    }
  }

  // Cycle detection via DFS
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (id: string): boolean => {
    if (visited.has(id)) return false;
    if (visiting.has(id)) return true;
    visiting.add(id);
    const node = lessonMap.get(id);
    if (node) {
      for (const pre of node.prerequisites) {
        if (hasCycle(pre)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };

  for (const id of lessonMap.keys()) {
    if (hasCycle(id)) {
      errors.push(`Cyclic prerequisite dependency detected involving "${id}".`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}
