"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Globe, MonitorCog, Moon, Sparkles, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SUPPORTED_LOCALES } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function SettingsControlsClient(): React.JSX.Element {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [reducedMotionPreview, setReducedMotionPreview] = React.useState(false);
  const [compactDensityPreview, setCompactDensityPreview] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? (resolvedTheme ?? "dark") : null;

  return (
    <div className="space-y-4">
      {/* Appearance & Theme */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Theme &amp; Appearance</span>
          </CardTitle>
          <CardDescription>
            Switch between Dark (default engineering console) and Light mode. Stored locally in your
            browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={currentTheme === "dark" ? "default" : "outline"}
            size="sm"
            onClick={() => setTheme("dark")}
            aria-pressed={currentTheme === "dark"}
            disabled={!mounted}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            Dark Mode
          </Button>
          <Button
            type="button"
            variant={currentTheme === "light" ? "default" : "outline"}
            size="sm"
            onClick={() => setTheme("light")}
            aria-pressed={currentTheme === "light"}
            disabled={!mounted}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            Light Mode
          </Button>
          <span className="font-mono-tabular ml-auto text-[11px] text-muted-foreground">
            Active: {mounted ? (currentTheme ?? "dark") : "initializing..."}
          </span>
        </CardContent>
      </Card>

      {/* Local Workspace Preview Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MonitorCog className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Workspace Preferences (Local Preview)</span>
          </CardTitle>
          <CardDescription>
            Preview UI preferences locally. Persistence to PostgreSQL user profiles arrives in Phase
            02.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-background p-3">
            <div>
              <div className="text-xs font-medium text-foreground">Reduced Motion Preference</div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Minimize transition animations and packet pulse effects in simulation views.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reducedMotionPreview}
              aria-label="Toggle reduced motion preview"
              onClick={() => setReducedMotionPreview((prev) => !prev)}
              className={cn(
                "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                reducedMotionPreview
                  ? "border-accent bg-accent"
                  : "border-border bg-surface-elevated",
              )}
            >
              <span
                className={cn(
                  "h-4 w-4 rounded-full bg-background transition-transform",
                  reducedMotionPreview ? "translate-x-5" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-background p-3">
            <div>
              <div className="text-xs font-medium text-foreground">Compact Telemetry Density</div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Prefer tighter inspector spacing and denser tabular metric rows.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={compactDensityPreview}
              aria-label="Toggle compact telemetry density preview"
              onClick={() => setCompactDensityPreview((prev) => !prev)}
              className={cn(
                "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                compactDensityPreview
                  ? "border-accent bg-accent"
                  : "border-border bg-surface-elevated",
              )}
            >
              <span
                className={cn(
                  "h-4 w-4 rounded-full bg-background transition-transform",
                  compactDensityPreview ? "translate-x-5" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            <span>
              Phase 01 Note: Toggles above update local session state only; database profile sync
              will be added in Phase 02.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Localization */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Language &amp; Localization</span>
          </CardTitle>
          <CardDescription>
            English (en) is active. Curriculum and UI schemas are architected for Vietnamese (vi)
            in Phase 10.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SUPPORTED_LOCALES.map((locale) => {
            const isActive = locale.status === "active";
            return (
              <button
                key={locale.code}
                type="button"
                disabled={!isActive}
                aria-pressed={isActive}
                className={cn(
                  "flex items-center justify-between rounded-md border p-3 text-left text-xs transition-colors",
                  isActive
                    ? "border-accent bg-accent-muted/20 text-foreground"
                    : "cursor-not-allowed border-border bg-background/60 text-muted-foreground opacity-70",
                )}
              >
                <div>
                  <div className="font-medium">{locale.label}</div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    locale: {locale.code}
                  </div>
                </div>
                <Badge variant={isActive ? "success" : "muted"}>
                  {isActive ? "Active" : "Phase 10"}
                </Badge>
              </button>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
