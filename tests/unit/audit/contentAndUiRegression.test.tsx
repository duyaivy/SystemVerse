import * as React from "react";
import { describe, expect, it, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import {
  getCorrectOptionDistributionStats,
  shuffleOptionsDeterministically,
} from "@/lib/shuffleOptions";
import { PUBLISHED_FUNDAMENTAL_LESSONS } from "@/content/learning/registry";
import {
  ALL_LESSON_VI_OVERLAYS,
  auditLessonViOverlayCoverage,
} from "@/content/learning/vi";
import { CASE_STUDIES } from "@/content/caseStudies/registry";
import { CHAOS_SCENARIOS } from "@/content/chaos/registry";
import { INTERVIEW_EXERCISES } from "@/content/interview/registry";
import { DashboardClient } from "@/components/platform/DashboardClient";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { useLocaleStore } from "@/stores/localeStore";

beforeEach(() => {
  useLocaleStore.getState().setLocale("vi");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  useLocaleStore.getState().setLocale("vi");
});

describe("Phase 11 Content Quality, Deterministic Shuffling & UI Regressions (CON-02, CON-04, CON-07)", () => {
  it("CON-02: shuffles quiz, case-study, chaos RCA, and interview trade-off options deterministically without 0-index bias", () => {
    const items: Array<{
      readonly seedKey: string;
      readonly correctOptionId: string;
      readonly options: ReadonlyArray<{ readonly id: string }>;
    }> = [];

    for (const lesson of PUBLISHED_FUNDAMENTAL_LESSONS) {
      for (const q of lesson.quiz) {
        items.push({
          seedKey: `${lesson.id}:${q.id}`,
          correctOptionId: q.correctOptionId,
          options: q.options,
        });
      }
    }
    for (const cs of CASE_STUDIES) {
      for (const q of cs.quiz) {
        items.push({
          seedKey: `${cs.id}:${q.id}`,
          correctOptionId: q.correctOptionId,
          options: q.options,
        });
      }
    }
    for (const scenario of CHAOS_SCENARIOS) {
      items.push({
        seedKey: `${scenario.id}:rca`,
        correctOptionId: scenario.rootCauseAnalysis.correctOptionId,
        options: scenario.rootCauseAnalysis.options,
      });
    }
    for (const ex of INTERVIEW_EXERCISES) {
      for (const q of ex.tradeOffQuestions) {
        items.push({
          seedKey: `${ex.id}:${q.id}`,
          correctOptionId: q.correctOptionId,
          options: q.options,
        });
      }
    }

    const stats = getCorrectOptionDistributionStats(items);
    expect(stats.total).toBeGreaterThanOrEqual(550);

    // Correct answer must NOT sit at index 0 more than 45% of the time (was ~95%+)
    const idx0Ratio = (stats.indexCounts[0] ?? 0) / stats.total;
    expect(idx0Ratio).toBeLessThan(0.45);
    expect(idx0Ratio).toBeGreaterThan(0.15);

    // Repeating with the same seedKey produces the exact same permutation without mutating source
    const sample = PUBLISHED_FUNDAMENTAL_LESSONS[0]!.quiz[0]!;
    const run1 = shuffleOptionsDeterministically(sample.options, "t1-01:q1");
    const run2 = shuffleOptionsDeterministically(sample.options, "t1-01:q1");
    expect(run1.map((o) => o.id)).toEqual(run2.map((o) => o.id));
  });

  it("CON-07: reports zero Vietnamese overlay coverage gaps across all 96 published lessons", () => {
    const gaps = auditLessonViOverlayCoverage(
      PUBLISHED_FUNDAMENTAL_LESSONS,
      ALL_LESSON_VI_OVERLAYS,
    );
    expect(gaps).toEqual([]);
  });

  it("CON-04: DashboardClient renders all 12 real curriculum tracks without stale Phase 06 / DB-pending placeholders", () => {
    render(
      <DashboardClient
        lessonIds={FUNDAMENTAL_LESSON_NAV_INDEX.map((l) => l.id)}
        fundamentalTrackCount={12}
      />,
    );

    expect(screen.getByText(/Tiến độ 12 Track Học tập/i)).toBeInTheDocument();
    // Should NOT contain stale Phase 06 / chưa bật Auth/DB text
    expect(document.body.textContent).not.toMatch(/Phase 06/i);
    expect(document.body.textContent).not.toMatch(/chưa bật Auth\/DB/i);
    // Featured lessons should point directly to /learn/<trackSlug>/<slug>
    expect(screen.getByText(/Kiến trúc Client–Server/i)).toBeInTheDocument();
  });
});
