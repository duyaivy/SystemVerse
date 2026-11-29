import * as React from "react";
import { Badge } from "@/components/ui/badge";
import type { DifficultyLevel } from "@/content/fixtures/curriculum";

export interface DifficultyBadgeProps {
  readonly difficulty: DifficultyLevel;
  readonly className?: string;
}

export function DifficultyBadge({
  difficulty,
  className,
}: DifficultyBadgeProps): React.JSX.Element {
  switch (difficulty) {
    case "beginner":
      return (
        <Badge variant="success" className={className}>
          Beginner
        </Badge>
      );
    case "intermediate":
      return (
        <Badge variant="warning" className={className}>
          Intermediate
        </Badge>
      );
    case "advanced":
      return (
        <Badge variant="danger" className={className}>
          Advanced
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
