"use client";

import { create } from "zustand";

export const LEARNING_PROGRESS_STORAGE_KEY = "systemverse:learning-progress:v1";

export interface LessonProgressEntry {
  readonly lessonId: string;
  readonly visited: boolean;
  readonly completedStepIds: ReadonlyArray<string>;
  readonly experimentedIds: ReadonlyArray<string>;
  readonly challengePassed: boolean;
  readonly quizSelectedAnswers: Readonly<Record<string, string>>;
  readonly quizSubmittedScore: number | null;
  readonly quizTotalQuestions: number;
  readonly updatedAtIso: string;
}

export interface LearningProgressState {
  readonly schemaVersion: 1;
  readonly hydrated: boolean;
  readonly lessons: Readonly<Record<string, LessonProgressEntry>>;
  hydrate(): void;
  markVisited(lessonId: string): void;
  toggleGuidedStep(lessonId: string, stepId: string): void;
  markExperimentTried(lessonId: string, experimentId: string): void;
  markChallengePassed(lessonId: string): void;
  selectQuizAnswer(lessonId: string, questionId: string, optionId: string): void;
  submitQuiz(lessonId: string, score: number, totalQuestions: number): void;
  resetLessonProgress(lessonId: string): void;
  resetAllProgress(): void;
  exportGuestMigrationLessons(): ReadonlyArray<{
    readonly lessonId: string;
    readonly visited: boolean;
    readonly completedStepIds: ReadonlyArray<string>;
    readonly experimentedIds: ReadonlyArray<string>;
    readonly challengePassed: boolean;
    readonly quizSelectedAnswers: Readonly<Record<string, string>>;
    readonly updatedAtIso: string;
  }>;
}

function emptyEntry(lessonId: string): LessonProgressEntry {
  return {
    lessonId,
    visited: true,
    completedStepIds: [],
    experimentedIds: [],
    challengePassed: false,
    quizSelectedAnswers: {},
    quizSubmittedScore: null,
    quizTotalQuestions: 0,
    updatedAtIso: new Date().toISOString(),
  };
}

function saveToStorage(lessons: Readonly<Record<string, LessonProgressEntry>>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LEARNING_PROGRESS_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, lessons }),
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

function loadFromStorage(): Readonly<Record<string, LessonProgressEntry>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      schemaVersion?: number;
      lessons?: Record<string, LessonProgressEntry>;
    };
    if (parsed.schemaVersion === 1 && parsed.lessons && typeof parsed.lessons === "object") {
      return parsed.lessons;
    }
    return {};
  } catch {
    return {};
  }
}

export function isLessonCompleted(entry: LessonProgressEntry | undefined): boolean {
  if (!entry) return false;
  const quizPassed =
    entry.quizSubmittedScore !== null &&
    entry.quizTotalQuestions > 0 &&
    entry.quizSubmittedScore >= Math.ceil(entry.quizTotalQuestions * 0.6);
  return entry.challengePassed && quizPassed;
}

export const useLearningProgressStore = create<LearningProgressState>((set, get) => ({
  schemaVersion: 1,
  hydrated: false,
  lessons: {},

  hydrate: () => {
    if (get().hydrated) return;
    const loaded = loadFromStorage();
    set({ hydrated: true, lessons: loaded });
  },

  markVisited: (lessonId) => {
    const current = get().lessons[lessonId];
    if (current?.visited) return;
    const nextEntry = current
      ? { ...current, visited: true, updatedAtIso: new Date().toISOString() }
      : emptyEntry(lessonId);
    const nextLessons = { ...get().lessons, [lessonId]: nextEntry };
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  toggleGuidedStep: (lessonId, stepId) => {
    const current = get().lessons[lessonId] ?? emptyEntry(lessonId);
    const exists = current.completedStepIds.includes(stepId);
    const completedStepIds = exists
      ? current.completedStepIds.filter((s) => s !== stepId)
      : [...current.completedStepIds, stepId];
    const nextEntry: LessonProgressEntry = {
      ...current,
      visited: true,
      completedStepIds,
      updatedAtIso: new Date().toISOString(),
    };
    const nextLessons = { ...get().lessons, [lessonId]: nextEntry };
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  markExperimentTried: (lessonId, experimentId) => {
    const current = get().lessons[lessonId] ?? emptyEntry(lessonId);
    if (current.experimentedIds.includes(experimentId)) return;
    const nextEntry: LessonProgressEntry = {
      ...current,
      visited: true,
      experimentedIds: [...current.experimentedIds, experimentId],
      updatedAtIso: new Date().toISOString(),
    };
    const nextLessons = { ...get().lessons, [lessonId]: nextEntry };
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  markChallengePassed: (lessonId) => {
    const current = get().lessons[lessonId] ?? emptyEntry(lessonId);
    if (current.challengePassed) return;
    const nextEntry: LessonProgressEntry = {
      ...current,
      visited: true,
      challengePassed: true,
      updatedAtIso: new Date().toISOString(),
    };
    const nextLessons = { ...get().lessons, [lessonId]: nextEntry };
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  selectQuizAnswer: (lessonId, questionId, optionId) => {
    const current = get().lessons[lessonId] ?? emptyEntry(lessonId);
    const nextEntry: LessonProgressEntry = {
      ...current,
      visited: true,
      quizSelectedAnswers: {
        ...current.quizSelectedAnswers,
        [questionId]: optionId,
      },
      updatedAtIso: new Date().toISOString(),
    };
    const nextLessons = { ...get().lessons, [lessonId]: nextEntry };
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  submitQuiz: (lessonId, score, totalQuestions) => {
    const current = get().lessons[lessonId] ?? emptyEntry(lessonId);
    const bestScore =
      current.quizSubmittedScore !== null
        ? Math.max(current.quizSubmittedScore, score)
        : score;
    const nextEntry: LessonProgressEntry = {
      ...current,
      visited: true,
      quizSubmittedScore: bestScore,
      quizTotalQuestions: totalQuestions,
      updatedAtIso: new Date().toISOString(),
    };
    const nextLessons = { ...get().lessons, [lessonId]: nextEntry };
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  resetLessonProgress: (lessonId) => {
    const nextLessons = { ...get().lessons };
    delete nextLessons[lessonId];
    saveToStorage(nextLessons);
    set({ lessons: nextLessons });
  },

  resetAllProgress: () => {
    saveToStorage({});
    set({ lessons: {} });
  },

  exportGuestMigrationLessons: () => {
    const lessons = get().lessons;
    return Object.values(lessons).map((entry) => ({
      lessonId: entry.lessonId,
      visited: entry.visited,
      completedStepIds: [...entry.completedStepIds],
      experimentedIds: [...entry.experimentedIds],
      challengePassed: entry.challengePassed,
      quizSelectedAnswers: { ...entry.quizSelectedAnswers },
      updatedAtIso: entry.updatedAtIso,
    }));
  },
}));
