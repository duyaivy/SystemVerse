"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import { getLabs, getLessons, getTracks } from "@/content/fixtures/curriculumVi";
import { getUiDictionary } from "@/content/i18n/ui";
import { getFundamentalTracks } from "@/content/learning/tracks";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { CHAOS_SCENARIO_NAV_INDEX } from "@/content/chaos/navIndex";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "@/content/interview/navIndex";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

interface BreadcrumbItem {
  readonly label: string;
  readonly href: string;
  readonly isLast: boolean;
}

function resolveSegmentLabel(segment: string, locale: Locale): string {
  const ui = getUiDictionary(locale);
  const staticLabel = ui.breadcrumbs[segment];
  if (staticLabel) {
    return staticLabel;
  }

  const fTrack = getFundamentalTracks(locale).find((t) => t.slug === segment);
  if (fTrack) {
    return fTrack.title;
  }

  const fLesson = FUNDAMENTAL_LESSON_NAV_INDEX.find((l) => l.slug === segment);
  if (fLesson) {
    return locale === "vi" ? fLesson.titleVi : fLesson.title;
  }

  const caseStudy = CASE_STUDY_NAV_INDEX.find((c) => c.slug === segment);
  if (caseStudy) {
    return locale === "vi" ? caseStudy.titleVi : caseStudy.titleEn;
  }

  const chaosScenario = CHAOS_SCENARIO_NAV_INDEX.find((c) => c.slug === segment);
  if (chaosScenario) {
    return locale === "vi" ? chaosScenario.titleVi : chaosScenario.titleEn;
  }

  const interviewEx = INTERVIEW_EXERCISE_NAV_INDEX.find((c) => c.slug === segment);
  if (interviewEx) {
    return locale === "vi" ? interviewEx.titleVi : interviewEx.titleEn;
  }

  // Check track slugs
  const track = getTracks(locale).find((t) => t.slug === segment);
  if (track) {
    return track.title;
  }

  // Check lesson slugs
  const lesson = getLessons(locale).find((l) => l.slug === segment);
  if (lesson) {
    return lesson.title;
  }

  // Check lab slugs
  const lab = getLabs(locale).find((lb) => lb.slug === segment);
  if (lab) {
    return lab.title;
  }

  // Fallback: format kebab-case or code to Title Case
  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function Breadcrumbs(): React.JSX.Element | null {
  const pathname = usePathname();
  const locale = useLocale();
  const ui = getUiDictionary(locale);

  // If at root or invalid path, don't show or show simple Home
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length === 0) {
    return null;
  }

  const items: BreadcrumbItem[] = [];
  let accumulatedPath = "";

  segments.forEach((seg, index) => {
    accumulatedPath += `/${seg}`;
    items.push({
      label: resolveSegmentLabel(seg, locale),
      href: accumulatedPath,
      isLast: index === segments.length - 1,
    });
  });

  const dashboardLabel = ui.breadcrumbs.dashboard ?? "Dashboard";

  return (
    <nav
      aria-label={tBi(locale, "Điều hướng đường dẫn", "Breadcrumb")}
      className="flex items-center text-xs text-muted-foreground"
    >
      <ol className="flex items-center gap-1.5 flex-wrap">
        <li>
          <Link
            href="/dashboard"
            className="flex items-center hover:text-foreground transition-colors p-0.5 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            title={tBi(locale, "Tổng quan SystemVerse", "SystemVerse Dashboard")}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">{dashboardLabel}</span>
          </Link>
        </li>

        {items.map((item) => (
          <li key={item.href} className="flex items-center gap-1.5">
            <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/60" aria-hidden="true" />
            {item.isLast ? (
              <span
                className="font-medium text-foreground max-w-[200px] truncate sm:max-w-none"
                aria-current="page"
              >
                {item.label}
              </span>
            ) : (
              <Link
                href={item.href}
                className="hover:text-foreground transition-colors max-w-[140px] truncate sm:max-w-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded px-0.5"
              >
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
