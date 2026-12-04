# SystemVerse Bilingual Rule (`vi` Default + `en` Parity)

All future features, pages, components, visualizers, lessons, case studies, fixtures, and glossary terms in SystemVerse **MUST automatically be built bilingually with Vietnamese (`vi`) as the default language and full English (`en`) support**.

## Mandatory Rules for Every AI Session

1. **Vietnamese Default (`vi`) + Live English (`en`):**
   - `DEFAULT_LOCALE` in `src/lib/i18n.ts` and `NEXT_PUBLIC_DEFAULT_LOCALE` default in `src/server/env.ts` must remain `"vi"`.
   - Root layout (`src/app/layout.tsx`) uses `<html lang="vi">` and Vietnamese default `metadata` (with `LocaleProvider` syncing `document.documentElement.lang` when the user switches to `"en"`).
2. **Every New UI Component, Route, or Visualizer:**
   - Never hardcode single-language user-facing strings in JSX.
   - Read active locale via `useLocale()` (`@/stores/localeStore`) and render both languages via `tBi(locale, viText, enText)` (`@/lib/i18n`) or typed entries in `src/content/i18n/ui.ts`.
   - Keep `aria-label`, `title`, placeholders, empty states, badges, buttons, error boundaries, and 3D/2D/Text viewport labels bilingual (`vi` + `en`).
   - Preserve SSR hydration safety: NEVER read `window` or `localStorage` during render; initial render always uses `"vi"`.
3. **Every New Lesson, Track, Glossary Term, Fixture, or Case Study:**
   - Whenever adding or editing content in `src/content/`, simultaneously add its complete 1:1 Vietnamese translation in `src/content/learning/vi/` (and `titleVi` in `src/content/learning/navIndex.ts`, `curriculumVi.ts` for fixtures).
   - Ensure `auditLessonViOverlayCoverage(PUBLISHED_FUNDAMENTAL_LESSONS, ALL_LESSON_VI_OVERLAYS)` returns `[]` (`0` gaps) and all Zod schema checks pass for both `en` and `vi`.
4. **Terminology & Prose Style:**
   - Write natural, crisp Vietnamese engineering prose. Keep standard technical terms and acronyms recognizable for software engineers (e.g., `Load Balancer`, `Cache-Aside`, `Singleflight`, `Raft`, `Quorum`, `p95`, `p99`, `RPS`, `TTL`, `TCP`, `TLS`, `DNS`, `HTTP`, `gRPC`, `REST`, `SQL`, `NoSQL`, `WAL`, `LSM-Tree`, `B-Tree`, `Bloom Filter`, `JWT`, `OAuth 2.0`, `OIDC`, `RBAC`, `ABAC`, `CORS`, `CSRF`, `XSS`, `mTLS`, `SLI/SLO/SLA`, `Docker`, `Kubernetes`, `CDN`, `RPO/RTO`, `BOLA`, `RLS`, `Seed`).
5. **Strict Engine Isolation:**
   - Keep `src/engine/` and `src/workers/` 100% pure TypeScript with **zero** imports from `localeStore`, `i18n`, React, or UI dictionaries.
6. **Testing Parity:**
   - Update/add Vitest and Playwright assertions covering default `"vi"` rendering as well as `"en"` switching where relevant.
