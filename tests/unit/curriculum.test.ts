import { describe, it, expect } from "vitest";
import {
  TRACKS,
  LESSONS,
  LABS,
  CHALLENGES,
  CHAOS_SCENARIOS,
  INTERVIEW_PROMPTS,
  getTrackBySlug,
  getLessonsByTrackSlug,
  getLessonBySlugs,
  getLabBySlug,
  type DifficultyLevel,
} from "@/content/fixtures/curriculum";
import {
  TRACKS_VI,
  LESSONS_VI,
  LABS_VI,
  CHALLENGES_VI,
  CHAOS_SCENARIOS_VI,
  INTERVIEW_PROMPTS_VI,
  getTracks,
  getLessons,
  getLabs,
  getChallenges,
  getChaosScenarios,
  getInterviewPrompts,
  getLocalizedTrackBySlug,
  getLocalizedLessonsByTrackSlug,
  getLocalizedLessonBySlugs,
  getLocalizedLabBySlug,
} from "@/content/fixtures/curriculumVi";
import { DEFAULT_LOCALE, resolveLocalizedText, tBi } from "@/lib/i18n";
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

describe("Vietnamese curriculum fixtures integrity & localized helpers", () => {
  it("TRACKS_VI maintains 1:1 parity with TRACKS and non-empty Vietnamese copy", () => {
    expect(TRACKS_VI).toHaveLength(TRACKS.length);
    expect(TRACKS_VI.map((t) => t.id)).toEqual(TRACKS.map((t) => t.id));
    expect(TRACKS_VI.map((t) => t.slug)).toEqual(TRACKS.map((t) => t.slug));

    for (const track of TRACKS_VI) {
      expect(VALID_DIFFICULTIES).toContain(track.difficulty);
      expect(track.title.trim().length).toBeGreaterThan(0);
      expect(track.description.trim().length).toBeGreaterThan(0);
    }
  });

  it("LESSONS_VI maintains 1:1 parity with LESSONS and valid references", () => {
    expect(LESSONS_VI).toHaveLength(LESSONS.length);
    expect(LESSONS_VI.map((l) => l.slug)).toEqual(LESSONS.map((l) => l.slug));

    const trackSlugs = new Set(TRACKS_VI.map((t) => t.slug));
    const labSlugs = new Set(LABS_VI.map((l) => l.slug));

    for (const lesson of LESSONS_VI) {
      expect(trackSlugs.has(lesson.trackSlug)).toBe(true);
      expect(labSlugs.has(lesson.labSlug)).toBe(true);
      expect(VALID_DIFFICULTIES).toContain(lesson.difficulty);
      expect(lesson.title.trim().length).toBeGreaterThan(0);
      expect(lesson.summary.trim().length).toBeGreaterThan(0);
      expect(lesson.modelLimitations.length).toBeGreaterThan(0);
      for (const limitation of lesson.modelLimitations) {
        expect(limitation.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("LABS_VI maintains 1:1 parity with LABS and valid node/edge graphs", () => {
    expect(LABS_VI).toHaveLength(LABS.length);
    expect(LABS_VI.map((l) => l.slug)).toEqual(LABS.map((l) => l.slug));

    for (const lab of LABS_VI) {
      expect(lab.title.trim().length).toBeGreaterThan(0);
      expect(lab.summary.trim().length).toBeGreaterThan(0);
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

  it("CHALLENGES_VI, CHAOS_SCENARIOS_VI, and INTERVIEW_PROMPTS_VI maintain parity with EN fixtures", () => {
    expect(CHALLENGES_VI).toHaveLength(CHALLENGES.length);
    expect(CHALLENGES_VI.map((c) => c.id)).toEqual(CHALLENGES.map((c) => c.id));
    for (const ch of CHALLENGES_VI) {
      expect(ch.title.trim().length).toBeGreaterThan(0);
      expect(ch.category.trim().length).toBeGreaterThan(0);
      expect(VALID_DIFFICULTIES).toContain(ch.difficulty);
    }

    expect(CHAOS_SCENARIOS_VI).toHaveLength(CHAOS_SCENARIOS.length);
    expect(CHAOS_SCENARIOS_VI.map((c) => c.id)).toEqual(CHAOS_SCENARIOS.map((c) => c.id));
    for (const chaos of CHAOS_SCENARIOS_VI) {
      expect(chaos.title.trim().length).toBeGreaterThan(0);
      expect(chaos.description.trim().length).toBeGreaterThan(0);
    }

    expect(INTERVIEW_PROMPTS_VI).toHaveLength(INTERVIEW_PROMPTS.length);
    expect(INTERVIEW_PROMPTS_VI.map((p) => p.id)).toEqual(INTERVIEW_PROMPTS.map((p) => p.id));
    for (const prompt of INTERVIEW_PROMPTS_VI) {
      expect(prompt.title.trim().length).toBeGreaterThan(0);
      expect(prompt.prompt.trim().length).toBeGreaterThan(0);
      expect(prompt.focusAreas.length).toBeGreaterThan(0);
    }
  });

  it("getTracks, getLabs, and localized lookup helpers switch cleanly between vi and en", () => {
    expect(getTracks("vi")).toBe(TRACKS_VI);
    expect(getTracks("en")).toBe(TRACKS);

    expect(getLessons("vi")).toBe(LESSONS_VI);
    expect(getLessons("en")).toBe(LESSONS);

    expect(getLabs("vi")).toBe(LABS_VI);
    expect(getLabs("en")).toBe(LABS);

    expect(getChallenges("vi")).toBe(CHALLENGES_VI);
    expect(getChallenges("en")).toBe(CHALLENGES);

    expect(getChaosScenarios("vi")).toBe(CHAOS_SCENARIOS_VI);
    expect(getChaosScenarios("en")).toBe(CHAOS_SCENARIOS);

    expect(getInterviewPrompts("vi")).toBe(INTERVIEW_PROMPTS_VI);
    expect(getInterviewPrompts("en")).toBe(INTERVIEW_PROMPTS);

    const viTrack = getLocalizedTrackBySlug("networking-request-lifecycle", "vi");
    const enTrack = getLocalizedTrackBySlug("networking-request-lifecycle", "en");
    expect(viTrack?.title).toBe(TRACKS_VI[0]?.title);
    expect(enTrack?.title).toBe(TRACKS[0]?.title);
    expect(getLocalizedTrackBySlug("non-existent-track", "vi")).toBeUndefined();

    const viLessons = getLocalizedLessonsByTrackSlug("networking-request-lifecycle", "vi");
    const enLessons = getLocalizedLessonsByTrackSlug("networking-request-lifecycle", "en");
    expect(viLessons.length).toBe(enLessons.length);
    expect(viLessons[0]?.summary).not.toBe(enLessons[0]?.summary);

    const viLesson = getLocalizedLessonBySlugs(
      "networking-request-lifecycle",
      "load-balancing-algorithms",
      "vi",
    );
    const enLesson = getLocalizedLessonBySlugs(
      "networking-request-lifecycle",
      "load-balancing-algorithms",
      "en",
    );
    expect(viLesson?.labSlug).toBe("load-balancer-tail-latency");
    expect(enLesson?.labSlug).toBe("load-balancer-tail-latency");
    expect(viLesson?.summary).not.toBe(enLesson?.summary);

    const viLab = getLocalizedLabBySlug("load-balancer-tail-latency", "vi");
    const enLab = getLocalizedLabBySlug("load-balancer-tail-latency", "en");
    expect(viLab?.trackCode).toBe("T1");
    expect(enLab?.trackCode).toBe("T1");
    expect(viLab?.title).not.toBe(enLab?.title);
    expect(getLocalizedLabBySlug("non-existent-lab", "vi")).toBeUndefined();
    expect(getLocalizedLabBySlug("non-existent-lab", "en")).toBeUndefined();
  });
});

describe("Localization helpers resolveLocalizedText and tBi", () => {
  it("defaults to Vietnamese locale", () => {
    expect(DEFAULT_LOCALE).toBe("vi");
    expect(resolveLocalizedText({ en: "Load Balancer", vi: "Cân bằng tải" })).toBe(
      "Cân bằng tải",
    );
  });

  it("returns en translation when locale is explicitly en", () => {
    expect(
      resolveLocalizedText({ en: "Load Balancer", vi: "Cân bằng tải" }, "en"),
    ).toBe("Load Balancer");
  });

  it("falls back to en when vi translation is missing or empty/whitespace", () => {
    expect(resolveLocalizedText({ en: "Circuit Breaker" }, "vi")).toBe("Circuit Breaker");
    expect(resolveLocalizedText({ en: "Circuit Breaker", vi: "" }, "vi")).toBe(
      "Circuit Breaker",
    );
    expect(resolveLocalizedText({ en: "Circuit Breaker", vi: "   " }, "vi")).toBe(
      "Circuit Breaker",
    );
  });

  it("returns vi translation when locale is vi and translation is present", () => {
    expect(
      resolveLocalizedText({ en: "Load Balancer", vi: "Cân bằng tải" }, "vi"),
    ).toBe("Cân bằng tải");
  });

  it("tBi selects Vietnamese or English copy based on locale", () => {
    expect(tBi("vi", "Xin chào", "Hello")).toBe("Xin chào");
    expect(tBi("en", "Xin chào", "Hello")).toBe("Hello");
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
