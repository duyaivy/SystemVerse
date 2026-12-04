import {
  CaseStudyDefinitionSchema,
  type CaseStudyDefinition,
} from "@/content/schemas/caseStudy";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { validateArchitecture } from "@/lib/playground/validator";
import { CASE_STUDIES_BATCH_01 } from "./batch01";
import { CASE_STUDIES_BATCH_02 } from "./batch02";
import { CASE_STUDIES_BATCH_03 } from "./batch03";
import { CASE_STUDIES_BATCH_04 } from "./batch04";
import type { CaseStudyNavEntry } from "./navIndex";

export const CASE_STUDIES: ReadonlyArray<CaseStudyDefinition> = [
  ...CASE_STUDIES_BATCH_01,
  ...CASE_STUDIES_BATCH_02,
  ...CASE_STUDIES_BATCH_03,
  ...CASE_STUDIES_BATCH_04,
].sort((a, b) => a.number - b.number);

const BY_SLUG = new Map<string, CaseStudyDefinition>(
  CASE_STUDIES.map((cs) => [cs.slug, cs]),
);

const BY_ID = new Map<string, CaseStudyDefinition>(
  CASE_STUDIES.map((cs) => [cs.id, cs]),
);

export function getCaseStudyBySlug(slug: string): CaseStudyDefinition | null {
  return BY_SLUG.get(slug) ?? null;
}

export function getCaseStudyById(id: string): CaseStudyDefinition | null {
  return BY_ID.get(id) ?? null;
}

function toNavEntry(cs: CaseStudyDefinition): CaseStudyNavEntry {
  return {
    id: cs.id,
    number: cs.number,
    slug: cs.slug,
    category: cs.category,
    difficulty: cs.difficulty,
    estimatedMinutes: cs.estimatedMinutes,
    titleVi: cs.title.vi,
    titleEn: cs.title.en,
    subtitleVi: cs.subtitle.vi,
    subtitleEn: cs.subtitle.en,
    tags: cs.tags,
  };
}

export function getAdjacentCaseStudies(slug: string): {
  readonly previous: CaseStudyNavEntry | null;
  readonly next: CaseStudyNavEntry | null;
} {
  const index = CASE_STUDIES.findIndex((cs) => cs.slug === slug);
  if (index === -1) {
    return { previous: null, next: null };
  }
  const prevStudy = index > 0 ? CASE_STUDIES[index - 1] : undefined;
  const nextStudy =
    index < CASE_STUDIES.length - 1 ? CASE_STUDIES[index + 1] : undefined;
  return {
    previous: prevStudy ? toNavEntry(prevStudy) : null,
    next: nextStudy ? toNavEntry(nextStudy) : null,
  };
}

export interface CaseStudyIntegrityReport {
  readonly valid: boolean;
  readonly errors: ReadonlyArray<string>;
}

export function validateCaseStudyCollectionIntegrity(
  studies: ReadonlyArray<CaseStudyDefinition>,
): CaseStudyIntegrityReport {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenNumbers = new Set<number>();
  const validLessonSlugs = new Set(
    FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => l.slug),
  );

  for (const cs of studies) {
    const parsed = CaseStudyDefinitionSchema.safeParse(cs);
    if (!parsed.success) {
      errors.push(
        `[${cs.id}] Schema validation failed: ${parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`,
      );
    }

    if (seenIds.has(cs.id)) errors.push(`Duplicate id: ${cs.id}`);
    seenIds.add(cs.id);

    if (seenSlugs.has(cs.slug)) errors.push(`Duplicate slug: ${cs.slug}`);
    seenSlugs.add(cs.slug);

    if (seenNumbers.has(cs.number))
      errors.push(`Duplicate number: ${cs.number}`);
    seenNumbers.add(cs.number);

    for (const lessonSlug of cs.relatedLessonSlugs) {
      if (!validLessonSlugs.has(lessonSlug)) {
        errors.push(
          `[${cs.id}] Invalid relatedLessonSlug: "${lessonSlug}"`,
        );
      }
    }

    const variants = [
      cs.baselineArchitecture,
      cs.scaledArchitecture,
      ...cs.alternativeArchitectures,
    ];
    for (const variant of variants) {
      const report = validateArchitecture(variant.document);
      if (!report.validForSimulation) {
        errors.push(
          `[${cs.id}] Variant "${variant.id}" failed validateArchitecture: ${report.errors
            .map((e) => e.code)
            .join(", ")}`,
        );
      }
    }

    const starterReport = validateArchitecture(
      cs.practiceChallenge.starterDocument,
    );
    if (!starterReport.validForSimulation) {
      errors.push(
        `[${cs.id}] Challenge starterDocument failed validateArchitecture: ${starterReport.errors
          .map((e) => e.code)
          .join(", ")}`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
