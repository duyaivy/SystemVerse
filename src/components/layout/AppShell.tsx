"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, Search, User } from "lucide-react";
import { CollapsibleSidebar } from "./CollapsibleSidebar";
import { Breadcrumbs } from "./Breadcrumbs";
import { LocaleToggle } from "./LocaleToggle";
import { ThemeToggle } from "./ThemeToggle";
import { CommandPalette } from "./CommandPalette";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getUiDictionary } from "@/content/i18n/ui";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface AppShellProps {
  readonly children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps): React.JSX.Element {
  const locale = useLocale();
  const ui = getUiDictionary(locale);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-accent-foreground"
      >
        {tBi(locale, "Chuyển đến nội dung chính", "Skip to main content")}
      </a>

      {/* Sidebar Navigation */}
      <CollapsibleSidebar
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onMobileOpenChange={setMobileMenuOpen}
      />

      {/* Main Content Area */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[margin-left] duration-200 ease-in-out",
          sidebarCollapsed ? "md:ml-16" : "md:ml-56",
        )}
      >
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-surface/90 px-3 sm:px-4 backdrop-blur-sm">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Hamburger */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={ui.appShell.openMobileMenu}
              className="md:hidden h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <Menu className="h-4 w-4" />
            </Button>

            {/* Breadcrumb Navigation */}
            <div className="min-w-0 overflow-hidden">
              <Breadcrumbs />
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Phase Badge */}
            <Badge
              variant="accent"
              className="hidden lg:inline-flex text-[10px] font-mono-tabular font-medium"
            >
              {ui.appShell.phaseBadge}
            </Badge>

            {/* Command Palette Trigger */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCommandPaletteOpen(true)}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground border-border bg-surface-elevated/50 flex items-center gap-1.5"
              aria-label={ui.appShell.openCommandPalette}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{ui.appShell.searchButton}</span>
              <kbd className="hidden sm:inline-block font-mono-tabular text-[10px] text-muted-foreground px-1 py-0.2 rounded bg-surface border border-border">
                ⌘K
              </kbd>
            </Button>

            {/* Account / Sign In Link */}
            <Link
              href="/signin"
              className="inline-flex h-7 items-center gap-1 rounded border border-border bg-surface-elevated/50 px-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">
                {tBi(locale, "Tài khoản", "Account")}
              </span>
            </Link>

            {/* Locale Toggle */}
            <LocaleToggle />

            {/* Theme Toggle */}
            <ThemeToggle />
          </div>
        </header>

        {/* Page Content Container */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Global Command Palette Dialog */}
      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
      />
    </div>
  );
}
