"use client";

import { create } from "zustand";
import type { CapacityInputs, InterviewExerciseDefinition } from "@/content/schemas/interview";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import type {
  CandidateApiEndpointInput,
  CandidateDataEntityInput,
} from "@/lib/interview/rubric";

export const INTERVIEW_SESSION_STORAGE_KEY = "systemverse:interview-sessions:v1";

export interface InterviewSessionDraft {
  readonly exerciseId: string;
  readonly askedClarificationIds: ReadonlyArray<string>;
  readonly selectedFunctionalIds: ReadonlyArray<string>;
  readonly selectedNonFunctionalIds: ReadonlyArray<string>;
  readonly requirementsNotes: string;
  readonly capacityInputs: CapacityInputs;
  readonly architectureDocument: ArchitectureDocument;
  readonly apiEndpoints: ReadonlyArray<CandidateApiEndpointInput>;
  readonly dataEntities: ReadonlyArray<CandidateDataEntityInput>;
  readonly tradeOffSelections: Readonly<Record<string, string>>;
  readonly tradeOffNotes: Readonly<Record<string, string>>;
  readonly selfReviewCheckedIds: ReadonlyArray<string>;
  readonly lastAutomatedScorePct: number | null;
  readonly solutionRevealed: boolean;
  readonly updatedAtIso: string;
}

export interface InterviewSessionStoreState {
  readonly schemaVersion: 1;
  readonly hydrated: boolean;
  readonly preferredTimerMode: "off" | "countdown";
  readonly sessions: Readonly<Record<string, InterviewSessionDraft>>;
  hydrate(): void;
  setPreferredTimerMode(mode: "off" | "countdown"): void;
  ensureSession(exercise: InterviewExerciseDefinition): InterviewSessionDraft;
  updateSession(
    exerciseId: string,
    updater: (current: InterviewSessionDraft) => InterviewSessionDraft,
  ): void;
  resetSession(exercise: InterviewExerciseDefinition): void;
}

export function createInitialSessionDraft(
  exercise: InterviewExerciseDefinition,
): InterviewSessionDraft {
  return {
    exerciseId: exercise.id,
    askedClarificationIds: [],
    selectedFunctionalIds: [],
    selectedNonFunctionalIds: [],
    requirementsNotes: "",
    capacityInputs: { ...exercise.capacitySpec.defaultInputs },
    architectureDocument: JSON.parse(
      JSON.stringify(exercise.architectureSpec.starterDocument),
    ) as ArchitectureDocument,
    apiEndpoints: [
      {
        id: "cand-ep-1",
        method: exercise.apiAndDataSpec.requiredMethods[0] ?? "GET",
        path: "/api/v1/resource",
        requestSummary: "Query/JSON body",
        responseSummary: "200 OK { data }",
        idempotencyOrAuthNote: "Bearer token + rate limit",
      },
    ],
    dataEntities: [
      {
        id: "cand-dm-1",
        name: "primary_records",
        storageEngine: "PostgreSQL",
        partitionOrIndexKey: "PRIMARY KEY (id)",
        fieldsSummary: "id UUID, created_at TIMESTAMPTZ, payload JSONB",
      },
    ],
    tradeOffSelections: {},
    tradeOffNotes: {},
    selfReviewCheckedIds: [],
    lastAutomatedScorePct: null,
    solutionRevealed: false,
    updatedAtIso: new Date().toISOString(),
  };
}

function saveToStorage(
  preferredTimerMode: "off" | "countdown",
  sessions: Readonly<Record<string, InterviewSessionDraft>>,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      INTERVIEW_SESSION_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, preferredTimerMode, sessions }),
    );
  } catch {
    // Ignore quota errors gracefully
  }
}

function loadFromStorage(): {
  readonly preferredTimerMode: "off" | "countdown";
  readonly sessions: Readonly<Record<string, InterviewSessionDraft>>;
} {
  if (typeof window === "undefined") {
    return { preferredTimerMode: "off", sessions: {} };
  }
  try {
    const raw = window.localStorage.getItem(INTERVIEW_SESSION_STORAGE_KEY);
    if (!raw) return { preferredTimerMode: "off", sessions: {} };
    const parsed = JSON.parse(raw) as {
      schemaVersion?: number;
      preferredTimerMode?: "off" | "countdown";
      sessions?: Record<string, InterviewSessionDraft>;
    };
    if (
      parsed.schemaVersion === 1 &&
      parsed.sessions &&
      typeof parsed.sessions === "object"
    ) {
      return {
        preferredTimerMode:
          parsed.preferredTimerMode === "countdown" ? "countdown" : "off",
        sessions: parsed.sessions,
      };
    }
    return { preferredTimerMode: "off", sessions: {} };
  } catch {
    return { preferredTimerMode: "off", sessions: {} };
  }
}

export const useInterviewSessionStore = create<InterviewSessionStoreState>(
  (set, get) => ({
    schemaVersion: 1,
    hydrated: false,
    preferredTimerMode: "off",
    sessions: {},

    hydrate: () => {
      if (get().hydrated) return;
      const loaded = loadFromStorage();
      set({
        hydrated: true,
        preferredTimerMode: loaded.preferredTimerMode,
        sessions: loaded.sessions,
      });
    },

    setPreferredTimerMode: (mode) => {
      saveToStorage(mode, get().sessions);
      set({ preferredTimerMode: mode });
    },

    ensureSession: (exercise) => {
      const existing = get().sessions[exercise.id];
      if (existing) return existing;
      const fresh = createInitialSessionDraft(exercise);
      const sessions = { ...get().sessions, [exercise.id]: fresh };
      saveToStorage(get().preferredTimerMode, sessions);
      set({ sessions });
      return fresh;
    },

    updateSession: (exerciseId, updater) => {
      const current = get().sessions[exerciseId];
      if (!current) return;
      const updated: InterviewSessionDraft = {
        ...updater(current),
        updatedAtIso: new Date().toISOString(),
      };
      const sessions = { ...get().sessions, [exerciseId]: updated };
      saveToStorage(get().preferredTimerMode, sessions);
      set({ sessions });
    },

    resetSession: (exercise) => {
      const fresh = createInitialSessionDraft(exercise);
      const sessions = { ...get().sessions, [exercise.id]: fresh };
      saveToStorage(get().preferredTimerMode, sessions);
      set({ sessions });
    },
  }),
);
