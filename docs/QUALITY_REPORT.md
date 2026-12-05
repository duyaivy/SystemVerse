# SystemVerse — Phase 11 Quality & Curriculum Audit Report (`QUALITY_REPORT.md`)

> **Audit Scope:** All 96 Published Fundamental Labs across 12 Tracks, 34 DES Simulation Presets, 12 Real-World Case Studies, 12 Chaos Engineering Scenarios, 20 System Design Interview Exercises, Vietnamese Default (`vi`) + English (`en`) Bilingual Parity, Quiz Fairness, Dashboard Truthfulness, Accessibility, and Test Coverage.

---

## 1. Executive Summary

Independent content audit (`8963ab06` Content Quality Auditor, model `flash`) + Lead (Neon) verification surfaced **7 verified content & UX quality defects (`CON-01..CON-07`)**, all resolved cleanly in Track A:

- **100% Calibrated Lab Challenges (`CON-01`):** Fixed broken DES challenge calibration on **Lesson #12 (`round-robin`)** (default `120 RPS` previously scored `p95 ~80ms <= 120ms`, failing to demonstrate round-robin tail-latency breach; now fails at `120 RPS` and passes at `60 RPS`) and **Lesson #17 (`caching-fundamentals`)** (`180 RPS` previously scored `p95: 65.47ms > 65ms` due to cold misses hitting slow origin DB; now `180` & `360 RPS` pass cleanly while thrashing cache fails). All `#18–#24` calibrations remain green.
- **Unbiased Deterministic Option Shuffling (`CON-02`):** Previously ~95%+ of quizzes put the correct option at index `0`. Created `src/lib/shuffleOptions.ts` (FNV-1a + Mulberry32 pure deterministic shuffle) and wired it into all 4 MCQ surfaces (`InteractiveQuizCard` for 96 Lessons & 12 Case Studies, `ChaosScenarioStudioClient` RCAs, and `InterviewStudioClient` trade-offs). Empirically verified index-`0` rate across `550+` items sits between `15%–45%` without hydration mismatch.
- **20/20 Interview Model Solutions Score 100/100 (`CON-03`):** Fixed all **8** failing interview exercises (`#1, #3, #4, #5, #8, #10, #16, #18`, previously capped at `93–94%`) by calibrating `#3` burst-shedding SLO (`429` expected behavior), adding non-throttling edge rate-limiters on `#1/#5/#8/#10`, adding connected durable NoSQL/SQL audit storage on `#4/#16`, and adding `POST /api/v1/documents/index` + VI NFR translation on `#18`. Tightened `interviewFramework.test.ts` to assert exact **`100/100`**.
- **Dashboard & Platform Truthfulness (`CON-04`):** Replaced fixture tracks/lessons & stale `"Phase 06"` / `"chưa bật Auth/DB"` copy in `DashboardClient.tsx` with live 12-track (96-lesson) local mastery progress and live `/learn/<track>/<lesson>` links; cleaned stale `"Phase 08"` / `"Phase 10"` strings across `PlatformViewsClient.tsx` and `ui.ts`.
- **Copy Consistency, Bilingual Parity & Case Study Math (`CON-06`, `CON-07`):** Fixed mismatched numerical ratios across `chaos/batch01.ts..batch03.ts`, translated the 4 remaining untranslated VI strings in `track07.ts` & `track11.ts` (`auditLessonViOverlayCoverage` = `0` gaps), and corrected capacity/ratio formulas in `Case Studies #1, #9, #10`.

---

## 2. Verified Findings Fixed (`CON-01..CON-07`)

| ID | Severity | Affected Files | Issue & Empirical Evidence | Fix & Regression Coverage |
| :--- | :---: | :--- | :--- | :--- |
| `CON-01` | **High** | `src/content/learning/desPresets.ts`, `tests/unit/learningRegistry.test.ts` | **Lesson #12 (`lb-round-robin-skew`):** slow node `meanMs: 65` produced `p95: 80.3ms`, passing `<=120ms` even without mitigation. **Lesson #17 (`cache-fundamentals-read`):** `180 RPS` hit `p95: 65.47ms` (> `65ms` limit). | Calibrated `#12` slow node (`meanMs: 92, stdDevMs: 8, minMs: 55` -> fails `120 RPS`, passes `60 RPS`) and `#17` origin DB (`meanMs: 32, stdDevMs: 5, minMs: 18` -> `180`/`360 RPS` pass, thrashing cache fails). Verified in `learningRegistry.test.ts` (`8/8`). |
| `CON-02` | **High** | `src/lib/shuffleOptions.ts`, `InteractiveQuizCard.tsx`, `LessonPlayerClient.tsx`, `CaseStudyDetailClient.tsx`, `ChaosScenarioStudioClient.tsx`, `InterviewStudioClient.tsx` | Nearly every quiz, Chaos RCA, and Interview trade-off placed its correct option (`"a"`) at visual position `0`. | Added `shuffleOptionsDeterministically(options, seedKey)` + `getCorrectOptionDistributionStats` and wired stable per-item seeds across all 4 components. Verified index-`0` rate in `contentAndUiRegression.test.tsx`. |
| `CON-03` | **High** | `src/content/interview/fromCaseStudies.ts`, `lessonExercises.ts`, `tests/unit/interview/interviewFramework.test.ts` | `8` of `20` exercises (`#1, #3, #4, #5, #8, #10, #16, #18`) scored `93–94%` on their own `modelSolution` (threshold was relaxed to `>= 85`). | Added `OVERLAYS_BY_CS_SLUG["distributed-rate-limiting-service"]`, `buildInterviewModelDocument` edge guards & `c4-sc-log-db`, `INT#16` `db1` audit store, and `INT#18` `POST` endpoint + VI translation. Tightened test assertion to `.toBe(100)` (`5/5` pass). |
| `CON-04` | **Medium** | `src/components/platform/DashboardClient.tsx`, `PlatformViewsClient.tsx`, `src/content/i18n/ui.ts` | Dashboard read stale Phase 01 `getTracks`/`getLessons` fixtures (only 6 tracks shown) and claimed `"Phase 06"` / `"chưa bật Auth/DB"`; `PlatformViewsClient` retained `"Phase 08"` roadmap text. | Migrated Dashboard to real 12-track mastery + `/learn/...` featured links + accurate Guest + Auth.js/PostgreSQL copy; updated `ui.ts` `phaseBadge` to `Phase 11`. Covered in `contentAndUiRegression.test.tsx`. |
| `CON-06` | **Low** | `src/content/chaos/batch01.ts`, `batch02.ts`, `batch03.ts`, `src/content/caseStudies/batch01.ts`, `batch03.ts`, `batch04.ts` | Mismatched parameters vs. prose (`chaos-02` `88%` vs `90%`; `chaos-03` `35%` vs `40%`; `chaos-05` VI draft artifact `"lý thuyết? Thực tế..."`; `chaos-06` `8x/55ms` vs `6x/12ms`; `chaos-11` `35%` vs `20%` & `25%` vs `5%`); `CS#1` `/ ~10` divisor gave `3.3 GB` vs `6.7 GB`; `CS#9` ratio field mixed VI sentence; `CS#10` skipped peak multiplier math. | Synchronized every number and formula cleanly against actual simulation constants (`36/36` curriculum/chaos/caseStudy/registry tests pass). |
| `CON-07` | **Low** | `src/content/learning/vi/track07.ts`, `src/content/learning/vi/track11.ts` | 4 English headings/bullets lingered in Vietnamese overlays (`track07.ts:705`, `track11.ts:38, 1448, 1798`). | Translated all 4 cleanly to Vietnamese; verified `auditLessonViOverlayCoverage` reports `0` gaps. |
| `FE-09..11` | **Medium** | `globals.css`, `CommandPalette.tsx`, `PlaygroundPersistenceDrawer.tsx`, `LessonPlayerClient.tsx`, `CaseStudyDetailClient.tsx` | Missing `prefers-reduced-motion` global fallback; modal Escape/focus trapping gaps; incomplete `tablist` / ArrowLeft-ArrowRight keyboard support on Lesson & Case Study tabs. | Added accessible `tablist`/`tabpanel` keyboard navigation, focus restoration, and reduced-motion CSS guard (`38/38` E2E pass). |

---

## 3. Curriculum & Honest Modeling Audit Checks

- **96 Labs Validation (`learningRegistry.test.ts`):** All 96 published lessons pass strict Zod validation (`>= 3` objectives, `>= 2` theory sections, `>= 1` guided step, `>= 2` experiments, `>= 5` quiz questions, `>= 2` references, documented assumptions & limitations), valid prerequisite DAG, and zero broken glossary/slug links.
- **34 DES Presets:** Every preset builds a valid >=3-node, >=2-edge topology and steps deterministically without runtime errors.
- **12 Chaos Scenarios:** All 17 chaos fault modes covered (`chaosEngine.test.ts` — baseline pass, fault breach, hardened recovery, and bit-identical replay).
- **20 Interview Exercises:** Difficulty mix verified (`beginner`, `intermediate`, `advanced`), `freeTextAutoGraded: false` enforced on subjective reasoning, zero external LLM calls required or transmitted without explicit consent, and **20/20 score `100/100`** on objective automated checks.
- **12 Case Studies:** All 19 sections bilingual, comparison mode uses matched traffic/seed + documented USD assumption disclaimers, multi-solution verification verified (`5/5`).

---

## 4. Verification Matrix (Post-Fix Full Run)

| Verification Gate | Command | Outcome | Details / Counts |
| :--- | :--- | :---: | :--- |
| Prisma Schema Validation | `DATABASE_URL="postgresql://..." pnpm exec prisma validate` | **PASS** | Schema valid (Prisma `6.19.3`) |
| ESLint | `pnpm lint` | **PASS** | `0` errors, `0` warnings |
| TypeScript Strict Check | `pnpm typecheck` | **PASS** | `0` errors (`strict: true`, `noUncheckedIndexedAccess: true`) |
| Unit & Integration Tests | `pnpm test` | **PASS** | **32 / 32 files, 242 / 242 tests passed** (includes **17** new Phase 11 regression tests) |
| Production Build | `pnpm build` | **PASS** | **291 / 291** static/SSG pages + API/dynamic routes; `0` leaked secret values |
| Playwright E2E (Chromium) | `pnpm test:e2e` (`BypassSandbox: true`) | **PASS** | **38 / 38 tests passed** across 8 specs (`0` page errors, `0` hydration errors, `0` CSP errors) |

---

## 5. Prioritized Remaining Quality & Product Items (Track B Backlog)

1. **[P1 · Live Sync] Connect Learning / Chaos / Interview Stores Directly to `/api/v1/*`**  
   Today `LessonPlayerClient`, `ChaosScenarioStudioClient`, and `InterviewStudioClient` persist progress locally and support guest migration via `/settings`, rather than auto-posting live quiz/challenge updates on authenticated sessions.
2. **[P2 · E2E Accessibility] Automated `axe-core` WCAG 2.1 AA Gate in Playwright**  
   Add `@axe-core/playwright` contrast, landmark, and ARIA audit assertions across all flagship routes in CI.
3. **[P3 · Curriculum Expansion] Optional Interactive Failure Injection Hints per Lab Experiment**  
   Surface dynamic inline hint tooltips inside `DesLessonLabEmbed` when a learner repeatedly triggers the same bottleneck (queue saturation vs. stale-read lag vs. cache stampede).
