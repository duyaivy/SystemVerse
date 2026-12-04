"use client";

import * as React from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocaleStore } from "@/stores/localeStore";

export function LocaleToggle(): React.JSX.Element {
  const locale = useLocaleStore((s) => s.locale);
  const toggleLocale = useLocaleStore((s) => s.toggleLocale);

  const label =
    locale === "vi"
      ? "Chuyển ngôn ngữ sang Tiếng Anh"
      : "Switch language to Vietnamese";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggleLocale}
      aria-label={label}
      title={label}
      className="font-mono-tabular h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground border-border bg-surface-elevated/50"
    >
      <Languages className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
      <span>{locale === "vi" ? "VI" : "EN"}</span>
    </Button>
  );
}
