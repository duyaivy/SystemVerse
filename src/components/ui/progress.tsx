import * as React from "react";
import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  indicatorClassName,
  label,
}: {
  readonly value: number;
  readonly className?: string;
  readonly indicatorClassName?: string;
  readonly label?: string;
}): React.JSX.Element {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
      className={cn("h-1.5 w-full overflow-hidden rounded-sm bg-muted", className)}
    >
      <div
        className={cn("h-full bg-accent transition-[width] duration-200", indicatorClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
