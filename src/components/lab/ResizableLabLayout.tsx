"use client";

import * as React from "react";
import { tBi } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface ResizableLabLayoutProps {
  readonly leftPane: React.ReactNode;
  readonly rightPane: React.ReactNode;
  readonly defaultLeftPercent?: number;
  readonly minLeftPercent?: number;
  readonly maxLeftPercent?: number;
  readonly className?: string;
}

export function ResizableLabLayout({
  leftPane,
  rightPane,
  defaultLeftPercent = 65,
  minLeftPercent = 40,
  maxLeftPercent = 80,
  className,
}: ResizableLabLayoutProps): React.JSX.Element {
  const locale = useLocale();
  const [leftPercent, setLeftPercent] = React.useState<number>(defaultLeftPercent);
  const [isDragging, setIsDragging] = React.useState<boolean>(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const cleanupListenersRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
    };
  }, []);

  const clampPercent = React.useCallback(
    (pct: number): number => {
      return Math.min(Math.max(pct, minLeftPercent), maxLeftPercent);
    },
    [minLeftPercent, maxLeftPercent],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    cleanupListenersRef.current?.();
    setIsDragging(true);

    const container = containerRef.current;
    if (!container) return;

    const onPointerMove = (e: PointerEvent): void => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const relativeX = e.clientX - rect.left;
      const rawPct = (relativeX / rect.width) * 100;
      setLeftPercent(clampPercent(rawPct));
    };

    const cleanup = (): void => {
      setIsDragging(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      if (cleanupListenersRef.current === cleanup) {
        cleanupListenersRef.current = null;
      }
    };

    cleanupListenersRef.current = cleanup;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const step = 2; // 2% steps per requirements
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setLeftPercent((prev) => clampPercent(prev - step));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setLeftPercent((prev) => clampPercent(prev + step));
    } else if (event.key === "Home") {
      event.preventDefault();
      setLeftPercent(minLeftPercent);
    } else if (event.key === "End") {
      event.preventDefault();
      setLeftPercent(maxLeftPercent);
    }
  };

  return (
    <div
      ref={containerRef}
      style={{ "--left-pane-width": `${leftPercent}%` } as React.CSSProperties}
      className={cn(
        "relative flex w-full flex-col overflow-hidden lg:flex-row",
        isDragging && "cursor-col-resize select-none",
        className,
      )}
    >
      {/* Left Pane (Desktop: controlled percentage width; Mobile: full width) */}
      <div className="w-full shrink-0 overflow-hidden lg:h-full lg:w-[var(--left-pane-width)]">
        <div className="h-full w-full min-h-0 overflow-auto">{leftPane}</div>
      </div>

      {/* Accessible Drag Handle / Separator */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(leftPercent)}
        aria-valuemin={minLeftPercent}
        aria-valuemax={maxLeftPercent}
        aria-label={tBi(
          locale,
          "Thay đổi kích thước bảng điều khiển",
          "Resize workspace panels",
        )}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        className={cn(
          "group relative flex shrink-0 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
          "h-2 w-full cursor-row-resize bg-border/60 hover:bg-accent/70 lg:h-full lg:w-1.5 lg:cursor-col-resize",
          isDragging && "bg-accent",
        )}
      >
        {/* Subtle grab dots / bar for desktop */}
        <div className="hidden h-8 w-0.5 rounded-full bg-muted-foreground/40 group-hover:bg-accent-foreground lg:block" />
        {/* Subtle horizontal indicator for mobile */}
        <div className="h-0.5 w-8 rounded-full bg-muted-foreground/40 group-hover:bg-accent-foreground lg:hidden" />
      </div>

      {/* Right Pane (Desktop: remaining flex width; Mobile: full width) */}
      <div className="flex-1 min-w-0 overflow-hidden lg:h-full">
        <div className="h-full w-full min-h-0 overflow-auto">{rightPane}</div>
      </div>
    </div>
  );
}
