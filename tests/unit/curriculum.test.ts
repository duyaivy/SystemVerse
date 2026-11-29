import { describe, it, expect } from "vitest";
import {
  TRACKS,
  LESSONS,
  LABS,
  getTrackBySlug,
  getLessonsByTrackSlug,
  getLessonBySlugs,
  getLabBySlug,
  type DifficultyLevel,
} from "@/content/fixtures/curriculum";
import { DEFAULT_LOCALE, resolveLocalizedText } from "@/lib/i18n";
import { formatLatencyMs, formatPercent } from "@/lib/utils";

const VALID_DIFFICULTIES: readonly DifficultyLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
];

describe("Curriculum fixtures integrity", () => {
  it("contains 8 tracks with unique IDs, unique slugs, and valid difficulty levels", () => {
    expect(TRACKS).toHaveLength(8);

    const ids = new Set(TRACKS.map((track) => track.id));
    const slugs = new Set(TRACKS.map((track) => track.slug));

    expect(ids.size).toBe(TRACKS.length);
    expect(slugs.size).toBe(TRACKS.length);

    for (const track of TRACKS) {
      expect(VALID_DIFFICULTIES).toContain(track.difficulty);
      expect(track.title.trim().length).toBeGreaterThan(0);
      expect(track.slug.trim().length).toBeGreaterThan(0);
    }
  });

  it("ensures every lesson references a valid trackSlug, valid labSlug, and non-empty modelLimitations", () => {
    expect(LESSONS.length).toBeGreaterThan(0);

    const trackSlugs = new Set(TRACKS.map((track) => track.slug));
    const labSlugs = new Set(LABS.map((lab) => lab.slug));

    for (const lesson of LESSONS) {
      expect(trackSlugs.has(lesson.trackSlug)).toBe(true);
      expect(labSlugs.has(lesson.labSlug)).toBe(true);
      expect(VALID_DIFFICULTIES).toContain(lesson.difficulty);
      expect(lesson.modelLimitations.length).toBeGreaterThan(0);

      for (const limitation of lesson.modelLimitations) {
        expect(limitation.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("ensures every lab has valid nodes/edges, unique node IDs, and non-empty limitations", () => {
    expect(LABS.length).toBeGreaterThan(0);

    const labSlugs = new Set(LABS.map((lab) => lab.slug));
    expect(labSlugs.size).toBe(LABS.length);

    for (const lab of LABS) {
      expect(lab.nodes.length).toBeGreaterThan(0);
      expect(lab.limitations.length).toBeGreaterThan(0);

      const nodeIds = new Set(lab.nodes.map((node) => node.id));
      expect(nodeIds.size).toBe(lab.nodes.length);

      for (const edge of lab.edges) {
        expect(nodeIds.has(edge.from)).toBe(true);
        expect(nodeIds.has(edge.to)).toBe(true);
      }

      for (const limitation of lab.limitations) {
        expect(limitation.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("Curriculum lookup helpers", () => {
  it("getTrackBySlug returns matching track and undefined for unknown slug", () => {
    const track = getTrackBySlug("networking-request-lifecycle");
    expect(track).toBeDefined();
    expect(track?.id).toBe("T1");

    expect(getTrackBySlug("non-existent-track")).toBeUndefined();
  });

  it("getLessonsByTrackSlug returns sorted lessons and empty array for unknown track", () => {
    const lessons = getLessonsByTrackSlug("networking-request-lifecycle");
    expect(lessons.length).toBeGreaterThanOrEqual(2);

    for (let i = 1; i < lessons.length; i += 1) {
      const prev = lessons[i - 1];
      const curr = lessons[i];
      expect(prev).toBeDefined();
      expect(curr).toBeDefined();
      if (prev && curr) {
        expect(prev.order).toBeLessThanOrEqual(curr.order);
      }
    }

    expect(getLessonsByTrackSlug("non-existent-track")).toEqual([]);
  });

  it("getLessonBySlugs returns matching lesson and undefined for unknown slugs", () => {
    const lesson = getLessonBySlugs(
      "networking-request-lifecycle",
      "load-balancing-algorithms",
    );
    expect(lesson).toBeDefined();
    expect(lesson?.labSlug).toBe("load-balancer-tail-latency");

    expect(getLessonBySlugs("unknown-track", "load-balancing-algorithms")).toBeUndefined();
    expect(getLessonBySlugs("networking-request-lifecycle", "unknown-lesson")).toBeUndefined();
  });

  it("getLabBySlug returns matching lab and undefined for unknown slug", () => {
    const lab = getLabBySlug("load-balancer-tail-latency");
    expect(lab).toBeDefined();
    expect(lab?.trackCode).toBe("T1");

    expect(getLabBySlug("non-existent-lab")).toBeUndefined();
  });
});

describe("Localization helper resolveLocalizedText", () => {
  it("defaults to English locale", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(resolveLocalizedText({ en: "Load Balancer", vi: "Cân bằng tải" })).toBe(
      "Load Balancer",
    );
  });

  it("falls back to en when vi translation is missing or empty", () => {
    expect(resolveLocalizedText({ en: "Circuit Breaker" }, "vi")).toBe("Circuit Breaker");
    expect(resolveLocalizedText({ en: "Circuit Breaker", vi: "" }, "vi")).toBe(
      "Circuit Breaker",
    );
  });

  it("returns vi translation when locale is vi and translation is present", () => {
    expect(
      resolveLocalizedText({ en: "Load Balancer", vi: "Cân bằng tải" }, "vi"),
    ).toBe("Cân bằng tải");
  });
});

describe("Formatting utilities", () => {
  it("formatLatencyMs formats sub-second values in ms and >= 1000ms in seconds", () => {
    expect(formatLatencyMs(0)).toBe("0ms");
    expect(formatLatencyMs(42)).toBe("42ms");
    expect(formatLatencyMs(42.6)).toBe("43ms");
    expect(formatLatencyMs(999)).toBe("999ms");
    expect(formatLatencyMs(1000)).toBe("1.00s");
    expect(formatLatencyMs(1525)).toBe("1.52s");
  });

  it("formatPercent formats decimal ratios with one decimal place", () => {
    expect(formatPercent(0)).toBe("0.0%");
    expect(formatPercent(0.1234)).toBe("12.3%");
    expect(formatPercent(0.9999)).toBe("100.0%");
    expect(formatPercent(1)).toBe("100.0%");
  });
});
