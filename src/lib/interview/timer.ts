export type InterviewTimerMode = "off" | "countdown";
export type InterviewTimerStatus = "idle" | "running" | "paused" | "expired";

export interface InterviewTimerState {
  readonly mode: InterviewTimerMode;
  readonly status: InterviewTimerStatus;
  readonly durationMs: number;
  readonly remainingMs: number;
  readonly elapsedMs: number;
}

export const WARNING_THRESHOLD_MS = 5 * 60 * 1000;

export function createInterviewTimer(options?: {
  readonly mode?: InterviewTimerMode;
  readonly durationMinutes?: number;
}): InterviewTimerState {
  const mode = options?.mode ?? "off";
  const durationMs = Math.max(1, options?.durationMinutes ?? 45) * 60 * 1000;
  return {
    mode,
    status: "idle",
    durationMs,
    remainingMs: durationMs,
    elapsedMs: 0,
  };
}

export function setInterviewTimerMode(
  state: InterviewTimerState,
  mode: InterviewTimerMode,
  durationMinutes?: number,
): InterviewTimerState {
  const nextDurationMs =
    durationMinutes !== undefined
      ? Math.max(1, durationMinutes) * 60 * 1000
      : state.durationMs;
  return {
    mode,
    status: "idle",
    durationMs: nextDurationMs,
    remainingMs: nextDurationMs,
    elapsedMs: 0,
  };
}

export function startInterviewTimer(
  state: InterviewTimerState,
): InterviewTimerState {
  if (state.mode === "countdown" && state.remainingMs <= 0) {
    return { ...state, status: "expired", remainingMs: 0 };
  }
  return { ...state, status: "running" };
}

export function pauseInterviewTimer(
  state: InterviewTimerState,
): InterviewTimerState {
  if (state.status !== "running") return state;
  return { ...state, status: "paused" };
}

export function resetInterviewTimer(
  state: InterviewTimerState,
): InterviewTimerState {
  return {
    ...state,
    status: "idle",
    remainingMs: state.durationMs,
    elapsedMs: 0,
  };
}

export function tickInterviewTimer(
  state: InterviewTimerState,
  deltaMs: number,
): InterviewTimerState {
  if (state.status !== "running" || !Number.isFinite(deltaMs) || deltaMs <= 0) {
    return state;
  }

  const nextElapsed = state.elapsedMs + deltaMs;
  if (state.mode === "off") {
    return {
      ...state,
      elapsedMs: nextElapsed,
    };
  }

  const nextRemaining = Math.max(0, state.remainingMs - deltaMs);
  if (nextRemaining === 0) {
    return {
      ...state,
      status: "expired",
      remainingMs: 0,
      elapsedMs: nextElapsed,
    };
  }

  return {
    ...state,
    remainingMs: nextRemaining,
    elapsedMs: nextElapsed,
  };
}

export function isInterviewTimerWarning(state: InterviewTimerState): boolean {
  return (
    state.mode === "countdown" &&
    state.status !== "expired" &&
    state.remainingMs > 0 &&
    state.remainingMs <= WARNING_THRESHOLD_MS
  );
}

export function formatInterviewTimerDisplay(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
