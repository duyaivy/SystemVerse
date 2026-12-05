import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InterviewStudioClient } from "@/components/interview/InterviewStudioClient";
import {
  INTERVIEW_EXERCISES,
  getAdjacentInterviewExercises,
  getInterviewExerciseBySlug,
} from "@/content/interview/registry";

export function generateStaticParams(): Array<{ slug: string }> {
  return INTERVIEW_EXERCISES.map((ex) => ({ slug: ex.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const exercise = getInterviewExerciseBySlug(slug);
  if (!exercise) {
    return { title: "Đề Phỏng vấn Không tồn tại" };
  }
  return {
    title: `${exercise.title.vi} | Interview #${String(exercise.number).padStart(2, "0")}`,
    description: exercise.subtitle.vi,
  };
}

export default async function InterviewExerciseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const exercise = getInterviewExerciseBySlug(slug);
  if (!exercise) {
    notFound();
  }
  const { previous, next } = getAdjacentInterviewExercises(slug);

  return (
    <InterviewStudioClient
      exercise={exercise}
      previousExercise={
        previous
          ? {
              slug: previous.slug,
              titleVi: previous.title.vi,
              titleEn: previous.title.en,
            }
          : null
      }
      nextExercise={
        next
          ? {
              slug: next.slug,
              titleVi: next.title.vi,
              titleEn: next.title.en,
            }
          : null
      }
    />
  );
}
