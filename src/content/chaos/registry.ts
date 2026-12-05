import {
  CHAOS_FAULT_CATEGORIES,
  type ChaosFaultCategory,
} from "@/engine/chaos/chaosRunner";
import type { ChaosScenarioDefinition } from "@/content/schemas/chaos";
import { CHAOS_SCENARIOS_BATCH_01 } from "./batch01";
import { CHAOS_SCENARIOS_BATCH_02 } from "./batch02";
import { CHAOS_SCENARIOS_BATCH_03 } from "./batch03";

export const CHAOS_SCENARIOS: ReadonlyArray<ChaosScenarioDefinition> = [
  ...CHAOS_SCENARIOS_BATCH_01,
  ...CHAOS_SCENARIOS_BATCH_02,
  ...CHAOS_SCENARIOS_BATCH_03,
].sort((a, b) => a.number - b.number);

export function getChaosScenarioBySlug(
  slug: string,
): ChaosScenarioDefinition | undefined {
  return CHAOS_SCENARIOS.find((item) => item.slug === slug);
}

export function getAdjacentChaosScenarios(slug: string): {
  readonly previous: ChaosScenarioDefinition | null;
  readonly next: ChaosScenarioDefinition | null;
} {
  const index = CHAOS_SCENARIOS.findIndex((item) => item.slug === slug);
  if (index === -1) {
    return { previous: null, next: null };
  }
  return {
    previous: index > 0 ? (CHAOS_SCENARIOS[index - 1] ?? null) : null,
    next:
      index < CHAOS_SCENARIOS.length - 1
        ? (CHAOS_SCENARIOS[index + 1] ?? null)
        : null,
  };
}

export function getCoveredChaosFaultCategories(): ReadonlySet<ChaosFaultCategory> {
  const covered = new Set<ChaosFaultCategory>();
  for (const scenario of CHAOS_SCENARIOS) {
    covered.add(scenario.primaryFaultType);
    for (const cat of scenario.faultTypesCovered) {
      covered.add(cat);
    }
  }
  return covered;
}

export function hasFull17FaultCoverage(): boolean {
  const covered = getCoveredChaosFaultCategories();
  return CHAOS_FAULT_CATEGORIES.every((cat) => covered.has(cat));
}
