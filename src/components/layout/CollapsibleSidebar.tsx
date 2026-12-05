"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  LayoutDashboard,
  BookOpen,
  Cpu,
  Layers,
  Flame,
  UserCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  Globe,
  PanelLeftClose,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getUiDictionary } from "@/content/i18n/ui";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface NavItem {
  readonly label: string;
  readonly href: string;
  readonly icon: React.ComponentType<{ className?: string }>;
  readonly badge?: string;
}

export interface NavGroup {
  readonly key: string;
  readonly title: string;
  readonly items: readonly NavItem[];
}

export interface CollapsibleSidebarProps {
  readonly collapsed?: boolean;
  readonly onCollapsedChange?: (collapsed: boolean) => void;
  readonly mobileOpen?: boolean;
  readonly onMobileOpenChange?: (open: boolean) => void;
  readonly className?: string;
}

export function CollapsibleSidebar({
  collapsed: controlledCollapsed,
  onCollapsedChange: setControlledCollapsed,
  mobileOpen = false,
  onMobileOpenChange,
  className,
}: CollapsibleSidebarProps): React.JSX.Element {
  const pathname = usePathname();
  const locale = useLocale();
  const ui = getUiDictionary(locale);
  const [internalCollapsed, setInternalCollapsed] = React.useState(false);

  const navigationGroups = React.useMemo<readonly NavGroup[]>(
    () => [
      {
        key: "core",
        title: ui.nav.groups.core,
        items: [
          { label: ui.nav.items.dashboard, href: "/dashboard", icon: LayoutDashboard },
          { label: ui.nav.items.learn, href: "/learn", icon: BookOpen },
          { label: ui.nav.items.labs, href: "/labs", icon: Cpu },
          { label: ui.nav.items.caseStudies, href: "/case-studies", icon: Briefcase, badge: "12" },
          { label: ui.nav.items.playground, href: "/playground", icon: Layers, badge: "P01" },
        ],
      },
      {
        key: "practice",
        title: ui.nav.groups.practice,
        items: [
          { label: ui.nav.items.challenges, href: "/challenges", icon: Cpu },
          { label: ui.nav.items.chaos, href: "/chaos", icon: Flame, badge: "12" },
          { label: ui.nav.items.interview, href: "/interview", icon: UserCheck, badge: "20" },
        ],
      },
      {
        key: "system",
        title: ui.nav.groups.system,
        items: [
          { label: ui.nav.items.settings, href: "/settings", icon: Settings },
          { label: ui.nav.items.landing, href: "/", icon: Globe },
        ],
      },
    ],
    [ui],
  );

  const isCollapsed =
    controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  const toggleCollapsed = (): void => {
    if (setControlledCollapsed) {
      setControlledCollapsed(!isCollapsed);
    } else {
      setInternalCollapsed(!isCollapsed);
    }
  };

  const closeMobile = (): void => {
    if (onMobileOpenChange) {
      onMobileOpenChange(false);
    }
  };

  const isRouteActive = (href: string): boolean => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-xs md:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        aria-label={ui.appShell.mainNavigation}
        className={cn(
          "fixed top-0 bottom-0 left-0 z-40 flex flex-col border-r border-border bg-surface transition-[width,transform] duration-200 ease-in-out",
          // Mobile state
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          // Collapsed / Expanded widths on desktop
          isCollapsed ? "md:w-16" : "md:w-56",
          "w-64", // default mobile drawer width
          className,
        )}
      >
        {/* Sidebar Header / Brand */}
        <div className="flex h-12 items-center justify-between border-b border-border px-3">
          <Link
            href="/dashboard"
            onClick={closeMobile}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground font-semibold text-xs shadow-xs">
              SV
            </div>
            {!isCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-xs tracking-tight text-foreground truncate">
                  SystemVerse
                </span>
                <span className="font-mono-tabular text-[9px] text-muted-foreground tracking-wider truncate">
                  {tBi(locale, "Nền tảng Hệ thống 3D", "3D Systems Platform")}
                </span>
              </div>
            )}
          </Link>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleCollapsed}
            aria-expanded={!isCollapsed}
            aria-label={ui.appShell.toggleSidebar}
            className="hidden md:inline-flex h-7 w-7 text-muted-foreground hover:text-foreground"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>

          {/* Close button on mobile */}
          <Button
            variant="ghost"
            size="icon"
            onClick={closeMobile}
            aria-label={ui.appShell.closeNavigation}
            className="md:hidden h-7 w-7 text-muted-foreground hover:text-foreground"
          >
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
          {navigationGroups.map((group) => (
            <div key={group.key} className="space-y-1">
              {!isCollapsed && (
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  {group.title}
                </div>
              )}
              {isCollapsed && (
                <div className="my-1 border-t border-border/40 mx-2" aria-hidden="true" />
              )}

              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isRouteActive(item.href);
                  const Icon = item.icon;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={closeMobile}
                        title={isCollapsed ? item.label : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                          active
                            ? "bg-surface-elevated text-foreground border-l-2 border-accent shadow-xs"
                            : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                          isCollapsed && "justify-center px-0",
                        )}
                        aria-current={active ? "page" : undefined}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-colors",
                            active ? "text-accent" : "text-muted-foreground group-hover:text-foreground",
                          )}
                        />
                        {!isCollapsed && (
                          <div className="flex flex-1 items-center justify-between min-w-0">
                            <span className="truncate">{item.label}</span>
                            {item.badge && (
                              <Badge
                                variant="muted"
                                className="text-[9px] px-1 py-0 font-mono-tabular"
                              >
                                {item.badge}
                              </Badge>
                            )}
                          </div>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Sidebar Footer info */}
        <div className="border-t border-border p-2">
          {!isCollapsed ? (
            <div className="flex items-center justify-between px-2 py-1 text-[10px] text-muted-foreground font-mono-tabular">
              <span>DES Engine</span>
              <span className="flex items-center gap-1 text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {tBi(locale, "Sẵn sàng", "Ready")}
              </span>
            </div>
          ) : (
            <div className="flex justify-center py-1">
              <span
                className="h-2 w-2 rounded-full bg-success"
                title={tBi(
                  locale,
                  "DES Engine: Mô phỏng tất định sẵn sàng",
                  "DES Engine: Deterministic Simulation Ready",
                )}
              />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
