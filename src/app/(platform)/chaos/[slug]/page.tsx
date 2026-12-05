import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChaosScenarioStudioClient } from "@/components/chaos/ChaosScenarioStudioClient";
import {
  CHAOS_SCENARIOS,
  getAdjacentChaosScenarios,
  getChaosScenarioBySlug,
} from "@/content/chaos/registry";

export function generateStaticParams(): Array<{ slug: string }> {
  return CHAOS_SCENARIOS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const scenario = getChaosScenarioBySlug(slug);
  if (!scenario) {
    return { title: "Kịch bản Chaos Không tồn tại" };
  }
  return {
    title: `${scenario.title.vi} | Chaos Lab #${String(scenario.number).padStart(2, "0")}`,
    description: scenario.subtitle.vi,
  };
}

export default async function ChaosScenarioDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const scenario = getChaosScenarioBySlug(slug);
  if (!scenario) {
    notFound();
  }
  const { previous, next } = getAdjacentChaosScenarios(slug);

  return (
    <ChaosScenarioStudioClient
      scenario={scenario}
      previousScenario={
        previous
          ? {
              slug: previous.slug,
              titleVi: previous.title.vi,
              titleEn: previous.title.en,
            }
          : null
      }
      nextScenario={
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
