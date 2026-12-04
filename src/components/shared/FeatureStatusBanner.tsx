"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Info, Sparkles, AlertCircle } from "lucide-react";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface FeatureStatusBannerProps {
  readonly status: "preview" | "fixture" | "planned";
  readonly title: string;
  readonly description?: string;
  readonly className?: string;
}

export function FeatureStatusBanner({
  status,
  title,
  description,
  className,
}: FeatureStatusBannerProps): React.JSX.Element {
  const locale = useLocale();
  const config = {
    preview: {
      badgeVariant: "accent" as const,
      badgeLabel: tBi(locale, "Xem trước", "Phase 01 Preview"),
      icon: Sparkles,
      iconColor: "text-accent",
      borderClass: "border-accent/30 bg-accent-muted/20",
    },
    fixture: {
      badgeVariant: "warning" as const,
      badgeLabel: tBi(locale, "Dữ liệu mẫu", "Fixture Data"),
      icon: Info,
      iconColor: "text-warning",
      borderClass: "border-warning/30 bg-warning-muted/20",
    },
    planned: {
      badgeVariant: "muted" as const,
      badgeLabel: tBi(locale, "Dự kiến", "Planned"),
      icon: AlertCircle,
      iconColor: "text-muted-foreground",
      borderClass: "border-border bg-surface-elevated/40",
    },
  }[status];

  const IconComponent = config.icon;

  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs text-foreground",
        config.borderClass,
        className,
      )}
    >
      <div className="flex items-center gap-1.5 font-medium">
        <IconComponent className={cn("h-3.5 w-3.5 shrink-0", config.iconColor)} aria-hidden="true" />
        <Badge variant={config.badgeVariant} className="text-[10px] px-1 py-0">
          {config.badgeLabel}
        </Badge>
        <span className="font-semibold">{title}</span>
      </div>
      {description && (
        <span className="text-muted-foreground text-[11px] sm:ml-auto">
          {description}
        </span>
      )}
    </div>
  );
}
