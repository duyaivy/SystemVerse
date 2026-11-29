import { beforeEach, describe, expect, it } from "vitest";
import {
  LEARNING_PROGRESS_STORAGE_KEY,
  isLessonCompleted,
  useLearningProgressStore,
} from "@/stores/learningProgressStore";

describe("Local Guest Learning Progress Store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useLearningProgressStore.getState().resetAllProgress();
  });

  it("tracks guided steps, experiments, challenge pass, and quiz completion safely", () => {
    const store = useLearningProgressStore.getState();
    store.hydrate();
    store.markVisited("t1-01-client-server-architecture");
    store.toggleGuidedStep("t1-01-client-server-architecture", "step-1");
    store.markExperimentTried("t1-01-client-server-architecture", "exp-1");

    let entry = useLearningProgressStore.getState().lessons["t1-01-client-server-architecture"];
    expect(entry?.visited).toBe(true);
    expect(entry?.completedStepIds).toEqual(["step-1"]);
    expect(isLessonCompleted(entry)).toBe(false);

    store.markChallengePassed("t1-01-client-server-architecture");
    store.submitQuiz("t1-01-client-server-architecture", 4, 5);

    entry = useLearningProgressStore.getState().lessons["t1-01-client-server-architecture"];
    expect(isLessonCompleted(entry)).toBe(true);

    const persistedRaw = window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY);
    expect(persistedRaw).not.toBeNull();
    expect(persistedRaw).toContain("t1-01-client-server-architecture");
  });
});
