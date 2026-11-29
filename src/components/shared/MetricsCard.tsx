import * as React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface MetricsCardProps {
  readonly label: string;
  readonly value: string | number;
  readonly delta?: string;
  readonly tone?: "default" | "accent" | "success" | "warning" | "danger";
  readonly sublabel?: string;
  readonly className?: string;
}

export function MetricsCard({
  label,
  value,
  delta,
  tone = "default",
  sublabel,
  className,
}: MetricsCardProps): React.JSX.Element {
  const toneValueClasses = {
    default: "text-foreground",
    accent: "text-accent",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  }[tone];

  return (
    <Card className={cn("p-3.5 flex flex-col gap-1.5 transition-colors", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate">
          {label}
        </span>
        {delta && (
          <span className="font-mono-tabular text-[10px] font-medium px-1.5 py-0.2 rounded bg-surface-elevated text-muted-foreground border border-border">
            {delta}
          </span>
        )}
      </div>
      <div className={cn("text-2xl font-semibold tracking-tight font-mono-tabular", toneValueClasses)}>
        {value}
      </div>
      {sublabel && (
        <p className="text-[11px] text-muted-foreground line-clamp-1">
          {sublabel}
        </p>
      )}
    </Card>
  );
}
