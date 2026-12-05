"use client";

import { create } from "zustand";

export const CHAOS_PROGRESS_STORAGE_KEY = "systemverse:chaos-progress:v1";

export interface ChaosScenarioProgressEntry {
  readonly scenarioId: string;
  readonly visited: boolean;
  readonly baselineCompleted: boolean;
  readonly faultedCompleted: boolean;
  readonly rootCauseSolved: boolean;
  readonly hardenedPassed: boolean;
  readonly replayVerifiedCount: number;
  readonly updatedAtIso: string;
}

export interface ChaosProgressState {
  readonly schemaVersion: 1;
  readonly hydrated: boolean;
  readonly scenarios: Readonly<Record<string, ChaosScenarioProgressEntry>>;
  hydrate(): void;
  markVisited(scenarioId: string): void;
  markBaselineRun(scenarioId: string): void;
  markFaultedRun(scenarioId: string): void;
  markRootCauseSolved(scenarioId: string): void;
  markHardenedRun(scenarioId: string, passed: boolean): void;
  markReplayVerified(scenarioId: string): void;
  resetScenario(scenarioId: string): void;
}

function emptyEntry(scenarioId: string): ChaosScenarioProgressEntry {
  return {
    scenarioId,
    visited: true,
    baselineCompleted: false,
    faultedCompleted: false,
    rootCauseSolved: false,
    hardenedPassed: false,
    replayVerifiedCount: 0,
    updatedAtIso: new Date().toISOString(),
  };
}

function saveToStorage(
  scenarios: Readonly<Record<string, ChaosScenarioProgressEntry>>,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CHAOS_PROGRESS_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, scenarios }),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function loadFromStorage(): Readonly<Record<string, ChaosScenarioProgressEntry>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CHAOS_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      schemaVersion?: number;
      scenarios?: Record<string, ChaosScenarioProgressEntry>;
    };
    if (
      parsed.schemaVersion === 1 &&
      parsed.scenarios &&
      typeof parsed.scenarios === "object"
    ) {
      return parsed.scenarios;
    }
    return {};
  } catch {
    return {};
  }
}

export function isChaosScenarioCompleted(
  entry: ChaosScenarioProgressEntry | undefined,
): boolean {
  if (!entry) return false;
  return entry.baselineCompleted && entry.faultedCompleted && entry.hardenedPassed;
}

export const useChaosProgressStore = create<ChaosProgressState>((set, get) => ({
  schemaVersion: 1,
  hydrated: false,
  scenarios: {},

  hydrate: () => {
    if (get().hydrated) return;
    set({ hydrated: true, scenarios: loadFromStorage() });
  },

  markVisited: (scenarioId) => {
    const cur = get().scenarios[scenarioId];
    if (cur?.visited) return;
    const next = cur
      ? { ...cur, visited: true, updatedAtIso: new Date().toISOString() }
      : emptyEntry(scenarioId);
    const scenarios = { ...get().scenarios, [scenarioId]: next };
    saveToStorage(scenarios);
    set({ scenarios });
  },

  markBaselineRun: (scenarioId) => {
    const cur = get().scenarios[scenarioId] ?? emptyEntry(scenarioId);
    const next: ChaosScenarioProgressEntry = {
      ...cur,
      visited: true,
      baselineCompleted: true,
      updatedAtIso: new Date().toISOString(),
    };
    const scenarios = { ...get().scenarios, [scenarioId]: next };
    saveToStorage(scenarios);
    set({ scenarios });
  },

  markFaultedRun: (scenarioId) => {
    const cur = get().scenarios[scenarioId] ?? emptyEntry(scenarioId);
    const next: ChaosScenarioProgressEntry = {
      ...cur,
      visited: true,
      faultedCompleted: true,
      updatedAtIso: new Date().toISOString(),
    };
    const scenarios = { ...get().scenarios, [scenarioId]: next };
    saveToStorage(scenarios);
    set({ scenarios });
  },

  markRootCauseSolved: (scenarioId) => {
    const cur = get().scenarios[scenarioId] ?? emptyEntry(scenarioId);
    if (cur.rootCauseSolved) return;
    const next: ChaosScenarioProgressEntry = {
      ...cur,
      visited: true,
      rootCauseSolved: true,
      updatedAtIso: new Date().toISOString(),
    };
    const scenarios = { ...get().scenarios, [scenarioId]: next };
    saveToStorage(scenarios);
    set({ scenarios });
  },

  markHardenedRun: (scenarioId, passed) => {
    const cur = get().scenarios[scenarioId] ?? emptyEntry(scenarioId);
    const next: ChaosScenarioProgressEntry = {
      ...cur,
      visited: true,
      hardenedPassed: cur.hardenedPassed || passed,
      updatedAtIso: new Date().toISOString(),
    };
    const scenarios = { ...get().scenarios, [scenarioId]: next };
    saveToStorage(scenarios);
    set({ scenarios });
  },

  markReplayVerified: (scenarioId) => {
    const cur = get().scenarios[scenarioId] ?? emptyEntry(scenarioId);
    const next: ChaosScenarioProgressEntry = {
      ...cur,
      visited: true,
      replayVerifiedCount: cur.replayVerifiedCount + 1,
      updatedAtIso: new Date().toISOString(),
    };
    const scenarios = { ...get().scenarios, [scenarioId]: next };
    saveToStorage(scenarios);
    set({ scenarios });
  },

  resetScenario: (scenarioId) => {
    const scenarios = { ...get().scenarios };
    delete scenarios[scenarioId];
    saveToStorage(scenarios);
    set({ scenarios });
  },
}));
