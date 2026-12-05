# SystemVerse `v1.0.0` Release Notes (`RELEASE_NOTES_v1.0.0.md`)

> **Release Date:** 2026-12-05  
> **Tagline:** *Learn Systems. Build Systems. Break Systems.*  
> **Default Language:** Vietnamese (`vi`) with live-switchable English (`en`) parity

---

## Highlights

SystemVerse `v1.0.0` is the initial production-ready public release of the interactive 3D Backend Engineering, System Design, and Distributed Systems learning platform.

### Curriculum & Learning Experience
- **96 Interactive Labs across 12 Tracks** (Networking, Scaling & Load Balancing, Caching, Database Fundamentals, Messaging & Event Streaming, Distributed Data, Microservices, Reliability & Resilience, Distributed Algorithms & Storage, Security & Authentication, Observability & Infrastructure, Large-Scale Architecture).
- **34 Calibrated DES Presets** + **11 Dynamic Code-Split Visualizers** + **96 Bilingual Glossary Entries**.
- **Unbiased Deterministic Option Shuffling** (`src/lib/shuffleOptions.ts`) across all quiz, case-study, chaos RCA, and interview MCQs.

### Interactive Sandboxes, Case Studies, Chaos & Interview Practice
- **Architecture Playground (`/playground`):** 19 component node types + 2 region/cluster groups, interactive **3D / 2D / Text** modes, command-based undo/redo (`100` steps), live architectural validation, request trace inspection, Baseline vs. Modified comparison, `v0 -> v1 -> v2` JSON import/export, cloud save with optimistic concurrency (`409`), and read-only `/shared/[token]` sharing + duplication.
- **12 Real-World System Design Case Studies (`/case-studies`):** 19 bilingual sections each, modeled monthly USD estimator with transparent assumptions, matched-seed Comparison Mode, and multi-solution challenges (`>= 2` valid approaches per study).
- **12 Chaos Engineering Scenarios Covering 17 Fault Modes (`/chaos`):** Guided 8-step incident workflow, custom fault injector, recovery window metrics (`TTD`/`TTR`), and bit-identical replay verification.
- **20 System Design Interview Exercises (`/interview`):** Timer, capacity calculator, 8-category transparent rubric (`freeTextAutoGraded: false`), and offline deterministic guide adapter (all 20 model solutions calibrated to `100/100`).

### Backend Persistence, Security & Production Operations
- **PostgreSQL + Prisma (`13` models) & Auth.js v5:** GitHub & Google OAuth, Guest Mode offline support, explicit guest-to-cloud progress migration (`/api/v1/guest/migrate`), server-side quiz grading, bounded server DES replay verification, and self-service permanent account deletion (`/settings`).
- **Connection Pooling Ready:** `prisma/schema.prisma` separates pooled `DATABASE_URL` and direct `DIRECT_URL`.
- **Hardened Security & Observability:** Strict security headers (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, `Cross-Origin-Opener-Policy`, prod `HSTS`), same-origin CSRF guards on all 11 mutating `/api/v1/*` routes, streaming body size caps, minimal non-sensitive `/api/health`, structured JSON server logging with recursive secret redaction, error monitoring extension hooks, and `/privacy` transparency page.
- **SEO & Discovery:** `metadataBase`, Open Graph & Twitter card metadata, build-generated `/opengraph-image`, `/robots.txt` (excluding `/api/`, `/signin`, `/settings`, `/shared/`), and `/sitemap.xml`.
- **CI/CD & Security Automation:** GitHub Actions workflows for Prisma validation, ESLint, TypeScript strict check, Vitest unit + integration tests (`248/248`), production build + secret leak scan (`295/295` routes), Playwright Chromium E2E (`41/41`), and dependency/tracked-secret auditing.

---

## Known Limitations (Disclosed)

- Default rate limiting (`src/server/rateLimit.ts`) uses a bounded in-memory sliding window per instance; multi-instance horizontal deployments should plug a shared Redis store into `setRateLimitStore`.
- `/learn`, `/chaos`, and `/interview` store progress locally first and migrate via `/settings` rather than auto-syncing every step live on authenticated sessions.
- `InfraNodeMesh` renders per-node groups (capped at `64` nodes); `InstancedMesh` batching for larger graphs is planned for Track B.
- `next-auth@5.0.0-beta.30`, `zod@3.25.x`, and `vitest@3.x` remain pinned for Next 15 / React 19 stability (`23` lockfile advisories documented in `docs/SECURITY_AUDIT.md`).
- Simulations and case-study cost estimates are educational models with documented assumptions—not production kernel telemetry or live cloud billing quotes.
