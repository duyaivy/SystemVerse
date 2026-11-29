"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  BookOpen,
  Cpu,
  Layers,
  LayoutDashboard,
  CornerDownLeft,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TRACKS, LESSONS, LABS } from "@/content/fixtures/curriculum";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { cn } from "@/lib/utils";

interface CommandItem {
  readonly id: string;
  readonly title: string;
  readonly category: "Navigation" | "Tracks" | "Lessons" | "Labs";
  readonly href: string;
  readonly badge?: string;
  readonly subtitle?: string;
}

const STATIC_ROUTES: readonly CommandItem[] = [
  { id: "nav-dash", title: "Dashboard", category: "Navigation", href: "/dashboard", badge: "Core" },
  { id: "nav-learn", title: "Learn Curriculum", category: "Navigation", href: "/learn", badge: "Core" },
  { id: "nav-labs", title: "Interactive Labs", category: "Navigation", href: "/labs", badge: "Simulation" },
  { id: "nav-playground", title: "Architecture Playground", category: "Navigation", href: "/playground", badge: "Sandbox" },
  { id: "nav-challenges", title: "Engineering Challenges", category: "Navigation", href: "/challenges", badge: "Practice" },
  { id: "nav-chaos", title: "Chaos Engineering Lab", category: "Navigation", href: "/chaos", badge: "Practice" },
  { id: "nav-interview", title: "Interview Prep Simulator", category: "Navigation", href: "/interview", badge: "Practice" },
  { id: "nav-settings", title: "Platform Settings", category: "Navigation", href: "/settings", badge: "System" },
];

export interface CommandPaletteProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

export function CommandPalette({
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: CommandPaletteProps): React.JSX.Element | null {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = React.useCallback(
    (value: boolean) => {
      if (setControlledOpen) {
        setControlledOpen(value);
      } else {
        setInternalOpen(value);
      }
      if (!value) {
        setQuery("");
        setSelectedIndex(0);
      }
    },
    [setControlledOpen],
  );

  // Global Cmd+K / Ctrl+K listener
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        setOpen(!isOpen);
      } else if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, setOpen]);

  // Focus input on open
  React.useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Build searchable items
  const allItems = React.useMemo<readonly CommandItem[]>(() => {
    const fundamentalTrackItems: CommandItem[] = FUNDAMENTAL_TRACKS.map((t) => ({
      id: `f-track-${t.id}`,
      title: `Track ${t.code}: ${t.title}`,
      category: "Tracks",
      href: `/learn/${t.slug}`,
      badge: `${t.targetLessons} Labs`,
      subtitle: t.description,
    }));

    const fundamentalLessonItems: CommandItem[] = FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => ({
      id: `f-lesson-${l.id}`,
      title: `#${String(l.number).padStart(2, "0")} ${l.title}`,
      category: "Lessons",
      href: `/learn/${l.trackSlug}/${l.slug}`,
      badge: `${l.estimatedMinutes}m`,
      subtitle: l.trackSlug,
    }));

    const trackItems: CommandItem[] = TRACKS.map((t) => ({
      id: `track-${t.id}`,
      title: `${t.code}: ${t.title}`,
      category: "Tracks",
      href: `/learn/${t.slug}`,
      badge: `${t.targetLabCount} Labs`,
      subtitle: t.description,
    }));

    const lessonItems: CommandItem[] = LESSONS.map((l) => ({
      id: `lesson-${l.slug}`,
      title: l.title,
      category: "Lessons",
      href: `/learn/${l.trackSlug}/${l.slug}`,
      badge: `${l.estimatedMinutes}m`,
      subtitle: l.summary,
    }));

    const labItems: CommandItem[] = LABS.map((lb) => ({
      id: `lab-${lb.slug}`,
      title: lb.title,
      category: "Labs",
      href: `/labs/${lb.slug}`,
      badge: lb.trackCode,
      subtitle: lb.summary,
    }));

    return [
      ...STATIC_ROUTES,
      ...fundamentalTrackItems,
      ...fundamentalLessonItems,
      ...trackItems,
      ...lessonItems,
      ...labItems,
    ];
  }, []);

  // Filter items
  const filteredItems = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      // Default initial view: show static routes plus first few tracks
      return STATIC_ROUTES;
    }

    return allItems
      .filter((item) => {
        return (
          item.title.toLowerCase().includes(trimmed) ||
          item.category.toLowerCase().includes(trimmed) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(trimmed)) ||
          (item.badge && item.badge.toLowerCase().includes(trimmed))
        );
      })
      .slice(0, 24); // Limit results for performance and clean UI
  }, [allItems, query]);

  // Reset selected index when filtered list changes
  React.useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems]);

  // Scroll selected item into view
  React.useEffect(() => {
    if (listRef.current) {
      const activeElement = listRef.current.querySelector<HTMLElement>("[data-selected='true']");
      if (activeElement) {
        activeElement.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const selectItem = (item: CommandItem): void => {
    setOpen(false);
    router.push(item.href);
  };

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    if (filteredItems.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const current = filteredItems[selectedIndex];
      if (current) {
        selectItem(current);
      }
    }
  };

  if (!isOpen) {
    return null;
  }

  const getCategoryIcon = (category: CommandItem["category"]): React.JSX.Element => {
    switch (category) {
      case "Navigation":
        return <LayoutDashboard className="h-3.5 w-3.5 text-muted-foreground" />;
      case "Tracks":
        return <Layers className="h-3.5 w-3.5 text-accent" />;
      case "Lessons":
        return <BookOpen className="h-3.5 w-3.5 text-success" />;
      case "Labs":
        return <Cpu className="h-3.5 w-3.5 text-warning" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 sm:pt-28 px-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-xs transition-opacity"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      {/* Palette container */}
      <div className="relative w-full max-w-xl rounded-md border border-border bg-surface shadow-2xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100 flex flex-col max-h-[75vh]">
        {/* Search input bar */}
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search commands, curriculum, labs, lessons..."
            className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            aria-autocomplete="list"
            aria-controls="command-palette-results"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-muted-foreground hover:text-foreground text-xs p-1"
              aria-label="Clear query"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block font-mono-tabular text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-surface-elevated border border-border">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          id="command-palette-results"
          role="listbox"
          className="overflow-y-auto p-1.5 max-h-[360px] divide-y divide-border/30"
        >
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No results found for &ldquo;<span className="text-foreground">{query}</span>&rdquo;
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  id={`cmd-item-${item.id}`}
                  role="option"
                  aria-selected={isSelected}
                  data-selected={isSelected}
                  onClick={() => selectItem(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3 py-2 rounded text-xs cursor-pointer transition-colors",
                    isSelected
                      ? "bg-surface-elevated text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {getCategoryIcon(item.category)}
                    <div className="flex flex-col min-w-0">
                      <span className="font-medium text-foreground truncate">{item.title}</span>
                      {item.subtitle && (
                        <span className="text-[11px] text-muted-foreground truncate">{item.subtitle}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <Badge variant="muted" className="text-[10px] font-mono-tabular">
                        {item.badge}
                      </Badge>
                    )}
                    {isSelected && (
                      <CornerDownLeft className="h-3 w-3 text-accent shrink-0" aria-hidden="true" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between border-t border-border px-3 py-1.5 bg-surface-elevated/40 text-[10px] text-muted-foreground font-mono-tabular">
          <div className="flex items-center gap-2">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
          </div>
          <span>SystemVerse Search</span>
        </div>
      </div>
    </div>
  );
}
