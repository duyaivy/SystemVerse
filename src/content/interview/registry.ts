import type { InterviewExerciseDefinition } from "@/content/schemas/interview";
import { CASE_STUDY_INTERVIEW_EXERCISES } from "./fromCaseStudies";
import { LESSON_INTERVIEW_EXERCISES } from "./lessonExercises";

export const INTERVIEW_EXERCISES: ReadonlyArray<InterviewExerciseDefinition> = [
  ...CASE_STUDY_INTERVIEW_EXERCISES,
  ...LESSON_INTERVIEW_EXERCISES,
].sort((a, b) => a.number - b.number);

export function getInterviewExerciseBySlug(
  slug: string,
): InterviewExerciseDefinition | undefined {
  return INTERVIEW_EXERCISES.find((ex) => ex.slug === slug);
}

export function getAdjacentInterviewExercises(slug: string): {
  readonly previous: InterviewExerciseDefinition | null;
  readonly next: InterviewExerciseDefinition | null;
} {
  const index = INTERVIEW_EXERCISES.findIndex((ex) => ex.slug === slug);
  if (index === -1) {
    return { previous: null, next: null };
  }
  return {
    previous: index > 0 ? (INTERVIEW_EXERCISES[index - 1] ?? null) : null,
    next:
      index < INTERVIEW_EXERCISES.length - 1
        ? (INTERVIEW_EXERCISES[index + 1] ?? null)
        : null,
  };
}
