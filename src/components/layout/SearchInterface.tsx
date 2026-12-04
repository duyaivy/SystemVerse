"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { DifficultyLevel } from "@/content/fixtures/curriculum";
import { getUiDictionary } from "@/content/i18n/ui";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface SearchInterfaceProps {
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly difficultyFilter?: DifficultyLevel | "all";
  readonly onDifficultyChange?: (difficulty: DifficultyLevel | "all") => void;
  readonly placeholder?: string;
  readonly resultCount?: number;
  readonly className?: string;
}

export function SearchInterface({
  query,
  onQueryChange,
  difficultyFilter = "all",
  onDifficultyChange,
  placeholder,
  resultCount,
  className,
}: SearchInterfaceProps): React.JSX.Element {
  const locale = useLocale();
  const ui = getUiDictionary(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const resolvedPlaceholder =
    placeholder ??
    tBi(
      locale,
      "Tìm chủ đề, khái niệm hoặc phòng lab...",
      "Search topics, concepts, or labs...",
    );

  const clearQuery = (): void => {
    onQueryChange("");
    inputRef.current?.focus();
  };

  const difficultyOptions: ReadonlyArray<{
    readonly id: DifficultyLevel | "all";
    readonly label: string;
  }> = [
    { id: "all", label: tBi(locale, "Tất cả", "All") },
    { id: "beginner", label: ui.difficulty.beginner },
    { id: "intermediate", label: tBi(locale, "Trung cấp", "Medium") },
    { id: "advanced", label: ui.difficulty.advanced },
  ];

  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={resolvedPlaceholder}
          className="pl-8 pr-8 h-8 text-xs bg-surface"
          aria-label={tBi(locale, "Tìm kiếm", "Search")}
        />
        {query && (
          <Button
            variant="ghost"
            size="icon"
            onClick={clearQuery}
            aria-label={tBi(locale, "Xóa từ khóa tìm kiếm", "Clear search query")}
            className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        {onDifficultyChange && (
          <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-0.5">
            {difficultyOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onDifficultyChange(option.id)}
                className={cn(
                  "rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                  difficultyFilter === option.id
                    ? "bg-surface-elevated text-accent font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        {resultCount !== undefined && (
          <span className="font-mono-tabular text-[11px] text-muted-foreground shrink-0 px-1">
            {locale === "vi"
              ? `${resultCount} kết quả`
              : `${resultCount} ${resultCount === 1 ? "result" : "results"}`}
          </span>
        )}
      </div>
    </div>
  );
}
