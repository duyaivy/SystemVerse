"use client";

import * as React from "react";
import {
  AlertTriangle,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  StepForward,
} from "lucide-react";
import type { SimEventEntry } from "@/engine";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type VisualizerSpeed = 0.5 | 1 | 2 | 4;

export interface SharedSimulationControlsProps {
  readonly title: string;
  readonly seed?: number;
  readonly timeLabel: string;
  readonly playing: boolean;
  readonly speed: VisualizerSpeed;
  readonly healthBadge?: {
    readonly label: string;
    readonly tone: "healthy" | "degraded" | "critical";
  };
  readonly onTogglePlay: () => void;
  readonly onStep: () => void;
  readonly onReset: () => void;
  readonly onSpeedChange: (speed: VisualizerSpeed) => void;
}

export function SharedSimulationControls({
  title,
  seed,
  timeLabel,
  playing,
  speed,
  healthBadge,
  onTogglePlay,
  onStep,
  onReset,
  onSpeedChange,
}: SharedSimulationControlsProps): React.JSX.Element {
  const locale = useLocale();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-foreground">{title}</span>
        <Badge variant="muted" className="font-mono-tabular text-[10px]">
          {timeLabel}
        </Badge>
        {seed !== undefined && (
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            Seed #{seed}
          </Badge>
        )}
        {healthBadge && (
          <Badge
            variant={
              healthBadge.tone === "healthy"
                ? "success"
                : healthBadge.tone === "degraded"
                  ? "warning"
                  : "danger"
            }
            className="text-[10px]"
          >
            {healthBadge.label}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={playing ? "secondary" : "default"}
          onClick={onTogglePlay}
          className="h-7 gap-1 px-2.5 text-[11px]"
          aria-label={
            playing
              ? tBi(locale, "Tạm dừng mô phỏng", "Pause simulation")
              : tBi(locale, "Chạy mô phỏng", "Play simulation")
          }
        >
          {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          {playing ? tBi(locale, "Tạm dừng", "Pause") : tBi(locale, "Chạy", "Play")}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onStep}
          className="h-7 gap-1 px-2 text-[11px]"
          aria-label={tBi(locale, "Tiến một bước mô phỏng", "Step simulation")}
        >
          <StepForward className="h-3 w-3" />
          {tBi(locale, "Bước", "Step")}
        </Button>

        <div className="flex items-center rounded border border-border bg-background/70 p-0.5">
          <FastForward className="mx-1 h-3 w-3 text-muted-foreground" aria-hidden="true" />
          {([0.5, 1, 2, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeedChange(s)}
              className={cn(
                "rounded px-1.5 py-0.5 font-mono-tabular text-[10px] transition-colors",
                speed === s
                  ? "bg-accent text-accent-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s}x
            </button>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onReset}
          className="h-7 gap-1 px-2 text-[11px]"
          aria-label={tBi(locale, "Đặt lại mô phỏng", "Reset simulation")}
        >
          <RotateCcw className="h-3 w-3" />
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>
    </div>
  );
}

export interface VisualizerChallengeBannerProps {
  readonly passed: boolean;
  readonly passedTitle: string;
  readonly pendingTitle: string;
  readonly description: string;
}

export function VisualizerChallengeBanner({
  passed,
  passedTitle,
  pendingTitle,
  description,
}: VisualizerChallengeBannerProps): React.JSX.Element {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded border px-3 py-2 text-xs",
        passed
          ? "border-success/40 bg-success-muted/15 text-foreground"
          : "border-warning/35 bg-warning-muted/10 text-muted-foreground",
      )}
    >
      {passed ? (
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      )}
      <div>
        <div className="font-medium text-foreground">
          {passed ? passedTitle : pendingTitle}
        </div>
        <p className="text-[11px]">{description}</p>
      </div>
    </div>
  );
}

export interface SimulationEventLogPanelProps {
  readonly logs: ReadonlyArray<SimEventEntry>;
  readonly maxVisible?: number;
}

export function SimulationEventLogPanel({
  logs,
  maxVisible = 6,
}: SimulationEventLogPanelProps): React.JSX.Element {
  const locale = useLocale();
  const recent = logs.slice(-maxVisible).reverse();
  return (
    <div className="rounded border border-border bg-background/60 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span>{tBi(locale, "Nhật ký sự kiện Nhân-Quả", "Cause & Effect Event Log")}</span>
        <span className="font-mono-tabular">
          {logs.length} {tBi(locale, "sự kiện", "events")}
        </span>
      </div>
      {recent.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          {tBi(locale, "Chưa có sự kiện nào được ghi nhận.", "No events recorded yet.")}
        </p>
      ) : (
        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
          {recent.map((entry) => (
            <div
              key={entry.id}
              className={cn(
                "rounded border px-2 py-1.5 text-[11px]",
                entry.severity === "error"
                  ? "border-danger/35 bg-danger-muted/10"
                  : entry.severity === "warn"
                    ? "border-warning/35 bg-warning-muted/10"
                    : entry.severity === "success"
                      ? "border-success/35 bg-success-muted/10"
                      : "border-border bg-surface/60",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">{entry.summary}</span>
                <span className="font-mono-tabular shrink-0 text-[10px] text-muted-foreground">
                  {entry.timeMs} ms
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {entry.causeAndEffect}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
