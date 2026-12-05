"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { tBi } from "@/lib/i18n";
import {
  createInterviewTimer,
  formatInterviewTimerDisplay,
  isInterviewTimerWarning,
  pauseInterviewTimer,
  resetInterviewTimer,
  setInterviewTimerMode,
  startInterviewTimer,
  tickInterviewTimer,
  type InterviewTimerState,
} from "@/lib/interview/timer";
import { useLocale } from "@/stores/localeStore";

export interface InterviewTimerBarProps {
  readonly defaultDurationMinutes: number;
  readonly initialMode: "off" | "countdown";
}

export function InterviewTimerBar({
  defaultDurationMinutes,
  initialMode,
}: InterviewTimerBarProps): React.JSX.Element {
  const locale = useLocale();
  const [timer, setTimer] = React.useState<InterviewTimerState>(() =>
    createInterviewTimer({
      mode: initialMode,
      durationMinutes: defaultDurationMinutes,
    }),
  );

  React.useEffect(() => {
    if (timer.status !== "running") return;
    const handle = window.setInterval(() => {
      setTimer((prev) => tickInterviewTimer(prev, 1000));
    }, 1000);
    return () => window.clearInterval(handle);
  }, [timer.status]);

  const warning = isInterviewTimerWarning(timer);
  const displayMs =
    timer.mode === "countdown" ? timer.remainingMs : timer.elapsedMs;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
      <div className="flex items-center gap-2">
        <Timer
          className={`h-4 w-4 ${
            timer.status === "expired"
              ? "text-danger"
              : warning
                ? "text-warning"
                : "text-accent"
          }`}
          aria-hidden="true"
        />
        <span className="font-medium">
          {tBi(locale, "Đồng hồ Phỏng vấn", "Interview Timer")}
        </span>
        <span
          className={`font-mono-tabular rounded px-2 py-0.5 text-sm font-semibold ${
            timer.status === "expired"
              ? "bg-danger/15 text-danger"
              : warning
                ? "bg-warning/15 text-warning"
                : "bg-background text-foreground"
          }`}
        >
          {formatInterviewTimerDisplay(displayMs)}
        </span>
        {timer.status === "expired" && (
          <Badge variant="warning">
            {tBi(
              locale,
              "Hết giờ — Bạn vẫn có thể hoàn thiện bài làm",
              "Time Expired — You may continue refining your work",
            )}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            setTimer((prev) =>
              setInterviewTimerMode(
                prev,
                prev.mode === "off" ? "countdown" : "off",
              ),
            )
          }
          className="rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:border-border-strong"
        >
          {timer.mode === "off"
            ? tBi(locale, "Chế độ: Tự do (Off)", "Mode: Untimed")
            : tBi(locale, "Chế độ: Đếm ngược", "Mode: Countdown")}
        </button>

        {timer.mode === "countdown" && (
          <select
            aria-label={tBi(locale, "Thời lượng phỏng vấn", "Interview duration")}
            value={Math.round(timer.durationMs / 60000)}
            onChange={(e) =>
              setTimer((prev) =>
                setInterviewTimerMode(
                  prev,
                  "countdown",
                  Number(e.target.value),
                ),
              )
            }
            className="h-7 rounded border border-border bg-background px-1.5 text-[11px] font-mono-tabular"
          >
            {[20, 35, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m}m
              </option>
            ))}
          </select>
        )}

        {timer.status !== "running" ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setTimer((prev) => startInterviewTimer(prev))}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Chạy", "Start")}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setTimer((prev) => pauseInterviewTimer(prev))}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            <Pause className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Tạm dừng", "Pause")}
          </Button>
        )}

        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setTimer((prev) => resetInterviewTimer(prev))}
          aria-label={tBi(locale, "Đặt lại đồng hồ", "Reset timer")}
          className="h-7 px-2"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
