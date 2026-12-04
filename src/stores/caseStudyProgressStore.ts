"use client";

import { create } from "zustand";

export const CASE_STUDY_PROGRESS_STORAGE_KEY =
  "systemverse:case-study-progress:v1";

export interface CaseStudyProgressEntry {
  readonly caseStudyId: string;
  readonly visited: boolean;
  readonly comparedArchitectures: boolean;
  readonly challengePassed: boolean;
  readonly quizSelectedAnswers: Readonly<Record<string, string>>;
  readonly quizSubmittedScore: number | null;
  readonly quizTotalQuestions: number;
  readonly updatedAtIso: string;
}

export interface CaseStudyProgressState {
  readonly schemaVersion: 1;
  readonly hydrated: boolean;
  readonly studies: Readonly<Record<string, CaseStudyProgressEntry>>;
  hydrate(): void;
  markVisited(caseStudyId: string): void;
  markCompared(caseStudyId: string): void;
  markChallengePassed(caseStudyId: string): void;
  selectQuizAnswer(
    caseStudyId: string,
    questionId: string,
    optionId: string,
  ): void;
  submitQuiz(
    caseStudyId: string,
    score: number,
    totalQuestions: number,
  ): void;
  resetCaseStudyProgress(caseStudyId: string): void;
  resetAllProgress(): void;
}

function emptyEntry(caseStudyId: string): CaseStudyProgressEntry {
  return {
    caseStudyId,
    visited: true,
    comparedArchitectures: false,
    challengePassed: false,
    quizSelectedAnswers: {},
    quizSubmittedScore: null,
    quizTotalQuestions: 0,
    updatedAtIso: new Date().toISOString(),
  };
}

function saveToStorage(
  studies: Readonly<Record<string, CaseStudyProgressEntry>>,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CASE_STUDY_PROGRESS_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, studies }),
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

function loadFromStorage(): Readonly<Record<string, CaseStudyProgressEntry>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CASE_STUDY_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      schemaVersion?: number;
      studies?: Record<string, CaseStudyProgressEntry>;
    };
    if (
      parsed.schemaVersion === 1 &&
      parsed.studies &&
      typeof parsed.studies === "object"
    ) {
      return parsed.studies;
    }
    return {};
  } catch {
    return {};
  }
}

export function isCaseStudyCompleted(
  entry: CaseStudyProgressEntry | undefined,
): boolean {
  if (!entry) return false;
  const quizPassed =
    entry.quizSubmittedScore !== null &&
    entry.quizTotalQuestions > 0 &&
    entry.quizSubmittedScore >= Math.ceil(entry.quizTotalQuestions * 0.6);
  return entry.challengePassed && quizPassed;
}

export const useCaseStudyProgressStore = create<CaseStudyProgressState>(
  (set, get) => ({
    schemaVersion: 1,
    hydrated: false,
    studies: {},

    hydrate: () => {
      if (get().hydrated) return;
      const loaded = loadFromStorage();
      set({ hydrated: true, studies: loaded });
    },

    markVisited: (caseStudyId) => {
      const current = get().studies[caseStudyId];
      if (current?.visited) return;
      const nextEntry = current
        ? { ...current, visited: true, updatedAtIso: new Date().toISOString() }
        : emptyEntry(caseStudyId);
      const nextStudies = { ...get().studies, [caseStudyId]: nextEntry };
      saveToStorage(nextStudies);
      set({ studies: nextStudies });
    },

    markCompared: (caseStudyId) => {
      const current = get().studies[caseStudyId] ?? emptyEntry(caseStudyId);
      if (current.comparedArchitectures) return;
      const nextEntry: CaseStudyProgressEntry = {
        ...current,
        visited: true,
        comparedArchitectures: true,
        updatedAtIso: new Date().toISOString(),
      };
      const nextStudies = { ...get().studies, [caseStudyId]: nextEntry };
      saveToStorage(nextStudies);
      set({ studies: nextStudies });
    },

    markChallengePassed: (caseStudyId) => {
      const current = get().studies[caseStudyId] ?? emptyEntry(caseStudyId);
      if (current.challengePassed) return;
      const nextEntry: CaseStudyProgressEntry = {
        ...current,
        visited: true,
        challengePassed: true,
        updatedAtIso: new Date().toISOString(),
      };
      const nextStudies = { ...get().studies, [caseStudyId]: nextEntry };
      saveToStorage(nextStudies);
      set({ studies: nextStudies });
    },

    selectQuizAnswer: (caseStudyId, questionId, optionId) => {
      const current = get().studies[caseStudyId] ?? emptyEntry(caseStudyId);
      const nextEntry: CaseStudyProgressEntry = {
        ...current,
        visited: true,
        quizSelectedAnswers: {
          ...current.quizSelectedAnswers,
          [questionId]: optionId,
        },
        updatedAtIso: new Date().toISOString(),
      };
      const nextStudies = { ...get().studies, [caseStudyId]: nextEntry };
      saveToStorage(nextStudies);
      set({ studies: nextStudies });
    },

    submitQuiz: (caseStudyId, score, totalQuestions) => {
      const current = get().studies[caseStudyId] ?? emptyEntry(caseStudyId);
      const bestScore =
        current.quizSubmittedScore !== null
          ? Math.max(current.quizSubmittedScore, score)
          : score;
      const nextEntry: CaseStudyProgressEntry = {
        ...current,
        visited: true,
        quizSubmittedScore: bestScore,
        quizTotalQuestions: totalQuestions,
        updatedAtIso: new Date().toISOString(),
      };
      const nextStudies = { ...get().studies, [caseStudyId]: nextEntry };
      saveToStorage(nextStudies);
      set({ studies: nextStudies });
    },

    resetCaseStudyProgress: (caseStudyId) => {
      const nextStudies = { ...get().studies };
      delete nextStudies[caseStudyId];
      saveToStorage(nextStudies);
      set({ studies: nextStudies });
    },

    resetAllProgress: () => {
      saveToStorage({});
      set({ studies: {} });
    },
  }),
);
