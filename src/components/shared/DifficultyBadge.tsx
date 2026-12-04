"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import type { DifficultyLevel } from "@/content/fixtures/curriculum";
import { getUiDictionary } from "@/content/i18n/ui";
import { useLocale } from "@/stores/localeStore";

export interface DifficultyBadgeProps {
  readonly difficulty: DifficultyLevel;
  readonly className?: string;
}

export function DifficultyBadge({
  difficulty,
  className,
}: DifficultyBadgeProps): React.JSX.Element {
  const locale = useLocale();
  const ui = getUiDictionary(locale);

  switch (difficulty) {
    case "beginner":
      return (
        <Badge variant="success" className={className}>
          {ui.difficulty.beginner}
        </Badge>
      );
    case "intermediate":
      return (
        <Badge variant="warning" className={className}>
          {ui.difficulty.intermediate}
        </Badge>
      );
    case "advanced":
      return (
        <Badge variant="danger" className={className}>
          {ui.difficulty.advanced}
        </Badge>
      );
    default: {
      const exhaustiveCheck: never = difficulty;
      return (
        <Badge variant="muted" className={className}>
          {exhaustiveCheck}
        </Badge>
      );
    }
  }
}
