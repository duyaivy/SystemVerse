"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export function ThemeToggle(): React.JSX.Element {
  const locale = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const toggleTheme = (): void => {
    setTheme(resolvedTheme === "light" ? "dark" : "light");
  };

  const label = tBi(locale, "Chuyển giao diện sáng/tối", "Toggle color theme");

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="h-8 w-8 text-muted-foreground hover:text-foreground"
    >
      {mounted ? (
        resolvedTheme === "light" ? (
          <Sun className="h-4 w-4 text-warning" />
        ) : (
          <Moon className="h-4 w-4 text-accent" />
        )
      ) : (
        <span className="h-4 w-4 inline-block" aria-hidden="true" />
      )}
    </Button>
  );
}
