"use client";

import * as React from "react";
import { Play, Pause, StepForward, RotateCcw, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { tBi } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export type SimulationSpeed = 0.5 | 1 | 2 | 4;

export interface SimulationToolbarProps {
  readonly isPlaying: boolean;
  readonly speed: number;
  readonly seed: number;
  readonly virtualTimeMs: number;
  readonly onTogglePlay: () => void;
  readonly onStep: () => void;
  readonly onReset: () => void;
  readonly onSpeedChange: (speed: number) => void;
  readonly modeLabel?: string;
  readonly className?: string;
}

const SPEEDS: readonly SimulationSpeed[] = [0.5, 1, 2, 4];

export function SimulationToolbar({
  isPlaying,
  speed,
  seed,
  virtualTimeMs,
  onTogglePlay,
  onStep,
  onReset,
  onSpeedChange,
  modeLabel,
  className,
}: SimulationToolbarProps): React.JSX.Element {
  const locale = useLocale();
  const seconds = (virtualTimeMs / 1000).toFixed(2);
  const resolvedModeLabel =
    modeLabel ?? tBi(locale, "Chế độ dữ liệu mẫu", "Preview Fixture Mode");

  return (
    <header
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 text-foreground",
        className,
      )}
      aria-label={tBi(locale, "Điều khiển mô phỏng", "Simulation Controls")}
    >
      {/* Left controls: Play/Pause, Step, Reset */}
      <div className="flex items-center gap-1.5">
        <Button
          variant={isPlaying ? "secondary" : "default"}
          size="sm"
          onClick={onTogglePlay}
          aria-label={
            isPlaying
              ? tBi(locale, "Tạm dừng mô phỏng", "Pause simulation")
              : tBi(locale, "Chạy mô phỏng", "Play simulation")
          }
          title={
            isPlaying
              ? tBi(locale, "Tạm dừng (Phím cách)", "Pause (Space)")
              : tBi(locale, "Chạy (Phím cách)", "Play (Space)")
          }
          className="h-7 px-2.5 font-medium"
        >
          {isPlaying ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tBi(locale, "Tạm dừng", "Pause")}</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{tBi(locale, "Chạy", "Play")}</span>
            </>
          )}
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onStep}
          disabled={isPlaying}
          aria-label={tBi(
            locale,
            "Tiến thêm 50 mili-giây",
            "Step simulation forward 50 milliseconds",
          )}
          title={tBi(locale, "Tiến thêm +50ms", "Step +50ms forward")}
          className="h-7 px-2"
        >
          <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{tBi(locale, "Bước", "Step")}</span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onReset}
          aria-label={tBi(locale, "Đặt lại đồng hồ mô phỏng", "Reset simulation clock")}
          title={tBi(
            locale,
            "Đặt lại đồng hồ và trạng thái node",
            "Reset clock and node state",
          )}
          className="h-7 px-2"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{tBi(locale, "Đặt lại", "Reset")}</span>
        </Button>

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        {/* Speed multiplier selector */}
        <div
          className="flex items-center rounded-md border border-border bg-surface-elevated p-0.5"
          role="group"
          aria-label={tBi(locale, "Tốc độ mô phỏng", "Simulation speed")}
          title={tBi(locale, "Tốc độ mô phỏng", "Simulation speed")}
        >
          {SPEEDS.map((s) => {
            const active = speed === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => onSpeedChange(s)}
                aria-pressed={active}
                title={tBi(locale, `Tốc độ ${s}x`, `Speed ${s}x`)}
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono-tabular text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  active
                    ? "bg-accent text-accent-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s}x
              </button>
            );
          })}
        </div>
      </div>

      {/* Center / Right controls: Virtual Clock, Seed, Mode Badge */}
      <div className="flex items-center gap-3">
        {/* Virtual Clock readout */}
        <div
          className="flex items-center gap-1.5 rounded border border-border bg-surface-elevated/60 px-2 py-0.5 text-xs"
          title={tBi(locale, "Thời gian ảo mô phỏng", "Simulated Virtual Time")}
        >
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {tBi(locale, "Đồng hồ", "Clock")}
          </span>
          <span className="font-mono-tabular font-semibold text-foreground">
            T+{seconds}s
          </span>
          <span className="font-mono-tabular text-[10px] text-muted-foreground">
            ({virtualTimeMs}ms)
          </span>
        </div>

        {/* Seed display */}
        <div
          className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground"
          title={tBi(locale, "Seed PRNG tất định", "Deterministic PRNG Seed")}
        >
          <span className="text-[10px] uppercase tracking-wider">Seed:</span>
          <span className="font-mono-tabular text-foreground">#{seed}</span>
        </div>

        {/* Fixture preview mode indicator */}
        <Badge
          variant="accent"
          className="hidden md:inline-flex items-center gap-1 text-[10px] font-normal"
        >
          <Activity className="h-2.5 w-2.5 animate-pulse text-accent" aria-hidden="true" />
          <span>{resolvedModeLabel}</span>
        </Badge>
      </div>
    </header>
  );
}
