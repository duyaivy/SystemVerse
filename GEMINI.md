# SystemVerse — Gemini Agent Configuration (`GEMINI.md`)

> **Canonical Instructions:** All project architecture rules, engineering standards, security constraints, and phase completion protocols are defined in [`AGENTS.md`](./AGENTS.md). Read `AGENTS.md` first. This file contains only Gemini-specific orchestration and model-routing guidance.

## Model Routing Policy

When running in a Gemini-powered agentic environment (such as Antigravity):

- **Lead Planner, Architect & Final Reviewer:** **Gemini 4 Neon**
  - Owns phase planning, cross-domain architecture decisions, integration, security/quality review, `docs/PROGRESS.md` / `docs/HANDOFF.md` updates, and final verification.
- **Specialist & Execution Subagents:** **Gemini 4 Hydrogen**
  - Owns well-scoped, isolated implementation tasks delegated by the Lead Agent with explicit file ownership, read-only dependencies, and acceptance criteria (see [`docs/AGENT_WORKFLOW.md`](./docs/AGENT_WORKFLOW.md)).

## Environment Honesty Rule

- Use only the actual subagent invocation and model-routing capabilities provided by the current runtime.
- If a specific model alias is unavailable in the active runtime, map to the closest available equivalent (`inherit` / `pro` for lead review; `flash` / `inherit` for execution specialists) and record the actual routing used in the phase report.
- Never claim a subagent was launched if the work was executed directly in the lead session.

## Session Startup Checklist

At the start of every phase or session:
1. Read `AGENTS.md`.
2. Read `docs/HANDOFF.md` and `docs/PROGRESS.md`.
3. Read only the additional `docs/*.md` files relevant to the current phase scope.
4. Inspect the workspace before proposing or making any changes.
