"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import { TRACKS, LESSONS, LABS } from "@/content/fixtures/curriculum";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";

interface BreadcrumbItem {
  readonly label: string;
  readonly href: string;
  readonly isLast: boolean;
}

function resolveSegmentLabel(segment: string): string {
  // Check known static segments
  const staticLabels: Record<string, string> = {
    dashboard: "Dashboard",
    learn: "Learn",
    labs: "Labs",
    playground: "Playground",
    challenges: "Challenges",
    chaos: "Chaos Lab",
    interview: "Interview Prep",
    settings: "Settings",
  };

  if (staticLabels[segment]) {
    return staticLabels[segment]!;
  }

  const fTrack = FUNDAMENTAL_TRACKS.find((t) => t.slug === segment);
  if (fTrack) {
    return fTrack.title;
  }

  const fLesson = FUNDAMENTAL_LESSON_NAV_INDEX.find((l) => l.slug === segment);
  if (fLesson) {
    return fLesson.title;
  }

  // Check track slugs
  const track = TRACKS.find((t) => t.slug === segment);
  if (track) {
    return track.title;
  }

  // Check lesson slugs
  const lesson = LESSONS.find((l) => l.slug === segment);
  if (lesson) {
    return lesson.title;
  }

  // Check lab slugs
  const lab = LABS.find((lb) => lb.slug === segment);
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
      label: resolveSegmentLabel(seg),
      href: accumulatedPath,
      isLast: index === segments.length - 1,
    });
  });

  return (
    <nav aria-label="Breadcrumb" className="flex items-center text-xs text-muted-foreground">
      <ol className="flex items-center gap-1.5 flex-wrap">
        <li>
          <Link
            href="/dashboard"
            className="flex items-center hover:text-foreground transition-colors p-0.5 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            title="SystemVerse Dashboard"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">Dashboard</span>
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
