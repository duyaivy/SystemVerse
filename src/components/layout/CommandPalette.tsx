"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  BookOpen,
  Briefcase,
  Cpu,
  Flame,
  Layers,
  LayoutDashboard,
  MessageSquareCode,
  CornerDownLeft,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getLabs, getLessons, getTracks } from "@/content/fixtures/curriculumVi";
import { getUiDictionary } from "@/content/i18n/ui";
import { getFundamentalTracks } from "@/content/learning/tracks";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { CHAOS_SCENARIO_NAV_INDEX } from "@/content/chaos/navIndex";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "@/content/interview/navIndex";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

type CommandCategory =
  | "Navigation"
  | "Tracks"
  | "Lessons"
  | "Labs"
  | "CaseStudies"
  | "Chaos"
  | "Interview";

interface CommandItem {
  readonly id: string;
  readonly title: string;
  readonly searchText: string;
  readonly category: CommandCategory;
  readonly categoryLabel: string;
  readonly href: string;
  readonly badge?: string;
  readonly subtitle?: string;
}

export interface CommandPaletteProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

export function CommandPalette({
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: CommandPaletteProps): React.JSX.Element | null {
  const router = useRouter();
  const locale = useLocale();
  const ui = getUiDictionary(locale);
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const previousActiveRef = React.useRef<HTMLElement | null>(null);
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

  // Focus input on open + restore previous focus on close + cancel pending timer on unmount
  React.useEffect(() => {
    if (!isOpen) {
      if (previousActiveRef.current) {
        previousActiveRef.current.focus();
        previousActiveRef.current = null;
      }
      return;
    }
    previousActiveRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => {
      clearTimeout(timer);
    };
  }, [isOpen]);

  const categoryLabels = React.useMemo<Record<CommandCategory, string>>(
    () => ({
      Navigation: tBi(locale, "Điều hướng", "Navigation"),
      Tracks: tBi(locale, "Lộ trình", "Tracks"),
      Lessons: tBi(locale, "Bài học", "Lessons"),
      Labs: tBi(locale, "Phòng Lab", "Labs"),
      CaseStudies: "Case Studies",
      Chaos: "Chaos Lab",
      Interview: tBi(locale, "Phỏng vấn", "Interview"),
    }),
    [locale],
  );

  const staticRoutes = React.useMemo<readonly CommandItem[]>(
    () => [
      {
        id: "nav-dash",
        title: tBi(locale, "Tổng quan", "Dashboard"),
        searchText: "Tổng quan Dashboard Điều hướng Navigation",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/dashboard",
        badge: ui.nav.groups.core,
      },
      {
        id: "nav-learn",
        title: tBi(locale, "Lộ trình học tập", "Learn Curriculum"),
        searchText: "Lộ trình học tập Learn Curriculum Học tập",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/learn",
        badge: ui.nav.groups.core,
      },
      {
        id: "nav-labs",
        title: tBi(locale, "Phòng Lab tương tác", "Interactive Labs"),
        searchText: "Phòng Lab tương tác Interactive Labs Simulation Mô phỏng",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/labs",
        badge: tBi(locale, "Mô phỏng", "Simulation"),
      },
      {
        id: "nav-case-studies",
        title: tBi(locale, "12 Tình huống Case Studies", "12 System Design Case Studies"),
        searchText: "Case Studies Tình huống thực tế System Design Architecture",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/case-studies",
        badge: "12",
      },
      {
        id: "nav-playground",
        title: "Architecture Playground",
        searchText: "Architecture Playground Sandbox Thử nghiệm",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/playground",
        badge: tBi(locale, "Thử nghiệm", "Sandbox"),
      },
      {
        id: "nav-challenges",
        title: tBi(locale, "Thử thách kỹ thuật", "Engineering Challenges"),
        searchText: "Thử thách kỹ thuật Engineering Challenges Practice Thực hành",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/challenges",
        badge: ui.nav.groups.practice,
      },
      {
        id: "nav-chaos",
        title: "Chaos Engineering Lab",
        searchText: "Chaos Engineering Lab Chaos Lab Practice Thực hành",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/chaos",
        badge: ui.nav.groups.practice,
      },
      {
        id: "nav-interview",
        title: tBi(locale, "Mô phỏng phỏng vấn", "Interview Prep Simulator"),
        searchText: "Mô phỏng phỏng vấn Interview Prep Simulator Phỏng vấn",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/interview",
        badge: ui.nav.groups.practice,
      },
      {
        id: "nav-settings",
        title: tBi(locale, "Cài đặt nền tảng", "Platform Settings"),
        searchText: "Cài đặt nền tảng Platform Settings System Hệ thống",
        category: "Navigation",
        categoryLabel: categoryLabels.Navigation,
        href: "/settings",
        badge: ui.nav.groups.system,
      },
    ],
    [categoryLabels.Navigation, locale, ui],
  );

  // Build searchable items with bilingual searchText (VI + EN)
  const allItems = React.useMemo<readonly CommandItem[]>(() => {
    const fTracksVi = getFundamentalTracks("vi");
    const fTracksEn = getFundamentalTracks("en");
    const fundamentalTrackItems: CommandItem[] = fTracksVi.map((tVi, idx) => {
      const tEn = fTracksEn[idx] ?? tVi;
      const active = locale === "vi" ? tVi : tEn;
      return {
        id: `f-track-${active.id}`,
        title: `${tBi(locale, "Lộ trình", "Track")} ${active.code}: ${active.title}`,
        searchText: `${active.code} ${tVi.title} ${tEn.title} ${tVi.description} ${tEn.description} Lộ trình Tracks`,
        category: "Tracks",
        categoryLabel: categoryLabels.Tracks,
        href: `/learn/${active.slug}`,
        badge: `${active.targetLessons} Labs`,
        subtitle: active.description,
      };
    });

    const fundamentalLessonItems: CommandItem[] = FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => ({
      id: `f-lesson-${l.id}`,
      title: `#${String(l.number).padStart(2, "0")} ${locale === "vi" ? l.titleVi : l.title}`,
      searchText: `#${String(l.number).padStart(2, "0")} ${l.titleVi} ${l.title} ${l.trackSlug} Bài học Lessons`,
      category: "Lessons",
      categoryLabel: categoryLabels.Lessons,
      href: `/learn/${l.trackSlug}/${l.slug}`,
      badge: `${l.estimatedMinutes}${tBi(locale, "p", "m")}`,
      subtitle: l.trackSlug,
    }));

    const tracksVi = getTracks("vi");
    const tracksEn = getTracks("en");
    const trackItems: CommandItem[] = tracksVi.map((tVi, idx) => {
      const tEn = tracksEn[idx] ?? tVi;
      const active = locale === "vi" ? tVi : tEn;
      return {
        id: `track-${active.id}`,
        title: `${active.code}: ${active.title}`,
        searchText: `${active.code} ${tVi.title} ${tEn.title} ${tVi.description} ${tEn.description} Lộ trình Tracks`,
        category: "Tracks",
        categoryLabel: categoryLabels.Tracks,
        href: `/learn/${active.slug}`,
        badge: `${active.targetLabCount} Labs`,
        subtitle: active.description,
      };
    });

    const lessonsVi = getLessons("vi");
    const lessonsEn = getLessons("en");
    const lessonItems: CommandItem[] = lessonsVi.map((lVi, idx) => {
      const lEn = lessonsEn[idx] ?? lVi;
      const active = locale === "vi" ? lVi : lEn;
      return {
        id: `lesson-${active.slug}`,
        title: active.title,
        searchText: `${lVi.title} ${lEn.title} ${lVi.summary} ${lEn.summary} ${active.trackSlug} Bài học Lessons`,
        category: "Lessons",
        categoryLabel: categoryLabels.Lessons,
        href: `/learn/${active.trackSlug}/${active.slug}`,
        badge: `${active.estimatedMinutes}${tBi(locale, "p", "m")}`,
        subtitle: active.summary,
      };
    });

    const labsVi = getLabs("vi");
    const labsEn = getLabs("en");
    const labItems: CommandItem[] = labsVi.map((lbVi, idx) => {
      const lbEn = labsEn[idx] ?? lbVi;
      const active = locale === "vi" ? lbVi : lbEn;
      return {
        id: `lab-${active.slug}`,
        title: active.title,
        searchText: `${lbVi.title} ${lbEn.title} ${lbVi.summary} ${lbEn.summary} ${active.trackCode} Phòng Lab Labs`,
        category: "Labs",
        categoryLabel: categoryLabels.Labs,
        href: `/labs/${active.slug}`,
        badge: active.trackCode,
        subtitle: active.summary,
      };
    });

    const caseStudyItems: CommandItem[] = CASE_STUDY_NAV_INDEX.map((cs) => ({
      id: `case-study-${cs.id}`,
      title: `CS #${String(cs.number).padStart(2, "0")} ${locale === "vi" ? cs.titleVi : cs.titleEn}`,
      searchText: `${cs.titleVi} ${cs.titleEn} ${cs.subtitleVi} ${cs.subtitleEn} ${cs.tags.join(" ")} Case Study`,
      category: "CaseStudies",
      categoryLabel: categoryLabels.CaseStudies,
      href: `/case-studies/${cs.slug}`,
      badge: `${cs.estimatedMinutes}${tBi(locale, "p", "m")}`,
      subtitle: locale === "vi" ? cs.subtitleVi : cs.subtitleEn,
    }));

    const chaosItems: CommandItem[] = CHAOS_SCENARIO_NAV_INDEX.map((sc) => ({
      id: `chaos-${sc.id}`,
      title: `Chaos #${String(sc.number).padStart(2, "0")} ${locale === "vi" ? sc.titleVi : sc.titleEn}`,
      searchText: `${sc.titleVi} ${sc.titleEn} ${sc.subtitleVi} ${sc.subtitleEn} ${sc.tags.join(" ")} ${sc.faultTypesCovered.join(" ")} Chaos`,
      category: "Chaos",
      categoryLabel: categoryLabels.Chaos,
      href: `/chaos/${sc.slug}`,
      badge: `${sc.estimatedMinutes}${tBi(locale, "p", "m")}`,
      subtitle: locale === "vi" ? sc.subtitleVi : sc.subtitleEn,
    }));

    const interviewItems: CommandItem[] = INTERVIEW_EXERCISE_NAV_INDEX.map((ex) => ({
      id: `interview-${ex.id}`,
      title: `Interview #${String(ex.number).padStart(2, "0")} ${locale === "vi" ? ex.titleVi : ex.titleEn}`,
      searchText: `${ex.titleVi} ${ex.titleEn} ${ex.subtitleVi} ${ex.subtitleEn} ${ex.tags.join(" ")} Interview Phỏng vấn`,
      category: "Interview",
      categoryLabel: categoryLabels.Interview,
      href: `/interview/${ex.slug}`,
      badge: `${ex.defaultDurationMinutes}${tBi(locale, "p", "m")}`,
      subtitle: locale === "vi" ? ex.subtitleVi : ex.subtitleEn,
    }));

    return [
      ...staticRoutes,
      ...chaosItems,
      ...interviewItems,
      ...caseStudyItems,
      ...fundamentalTrackItems,
      ...fundamentalLessonItems,
      ...trackItems,
      ...lessonItems,
      ...labItems,
    ];
  }, [categoryLabels.CaseStudies, categoryLabels.Chaos, categoryLabels.Interview, categoryLabels.Labs, categoryLabels.Lessons, categoryLabels.Tracks, locale, staticRoutes]);

  // Filter items
  const filteredItems = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return staticRoutes;
    }

    return allItems
      .filter((item) => {
        return (
          item.title.toLowerCase().includes(trimmed) ||
          item.searchText.toLowerCase().includes(trimmed) ||
          item.categoryLabel.toLowerCase().includes(trimmed) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(trimmed)) ||
          (item.badge && item.badge.toLowerCase().includes(trimmed))
        );
      })
      .slice(0, 24);
  }, [allItems, query, staticRoutes]);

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
      case "CaseStudies":
        return <Briefcase className="h-3.5 w-3.5 text-accent" />;
      case "Chaos":
        return <Flame className="h-3.5 w-3.5 text-warning" />;
      case "Interview":
        return <MessageSquareCode className="h-3.5 w-3.5 text-accent" />;
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={tBi(locale, "Bảng lệnh", "Command Palette")}
      onKeyDown={(e) => {
        if (e.key !== "Tab" || !dialogRef.current) return;
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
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
            placeholder={tBi(
              locale,
              "Tìm lệnh, lộ trình, phòng lab, bài học...",
              "Search commands, curriculum, labs, lessons...",
            )}
            className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            aria-autocomplete="list"
            aria-controls="command-palette-results"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-muted-foreground hover:text-foreground text-xs p-1"
              aria-label={tBi(locale, "Xóa từ khóa", "Clear query")}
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
              {locale === "vi" ? (
                <>
                  Không tìm thấy kết quả cho &ldquo;<span className="text-foreground">{query}</span>
                  &rdquo;
                </>
              ) : (
                <>
                  No results found for &ldquo;<span className="text-foreground">{query}</span>&rdquo;
                </>
              )}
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
                    <span className="hidden sm:inline text-[10px] text-muted-foreground">
                      {item.categoryLabel}
                    </span>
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
            <span>{tBi(locale, "↑↓ để di chuyển", "↑↓ to navigate")}</span>
            <span>{tBi(locale, "↵ để chọn", "↵ to select")}</span>
          </div>
          <span>{tBi(locale, "Tìm kiếm SystemVerse", "SystemVerse Search")}</span>
        </div>
      </div>
    </div>
  );
}
