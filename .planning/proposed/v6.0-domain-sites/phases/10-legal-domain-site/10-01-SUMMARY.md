---
phase: 10-legal-domain-site
plan: 01
subsystem: infra
tags: [supabase, vercel, legal, operations-log]
requires: []
provides:
  - "phase record eval/reports/phase-10-live/README.md: project facts, owner decisions, access and Vercel checks"
  - "append-only operations log eval/reports/phase-10-live/operations.md"
affects: [10-02, 10-04, every later plan of phase 10]
actuals:
  tasks: 3
  commits: 7
key-files:
  created: [eval/reports/phase-10-live/README.md, eval/reports/phase-10-live/operations.md]
  modified: [.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-01-CHECKPOINT.md]
requirements-completed: [SITE-01, DOM-14]
completed: 2026-12-04
---

# Phase 10 Plan 01: Legal projects, owner decisions, access and Vercel checks

The legal Supabase project and the Vercel project `rag-leg` exist and are checked. The session reaches the legal database and cannot see production. The decisions that gate waves 1 and 2 are recorded. Nothing was deployed and no database was written by an executor session.

## Checkpoint result

Task 1 (human action) closed 2026-11-30 10:31Z ("按建议", relayed), with decisions 25 and 27 settled at 11:24Z. Task 3 waited on the owner until 2026-12-04 about 00:30Z.

## Project facts

- Supabase `myrag-legal`: Pro organisation, eu-west-1, Micro, ACTIVE_HEALTHY, Postgres 17.12.0.002; reference sha256 prefix `aa0159ea` (plain reference in the orchestrator ledger only).
- Management API token: lists the medical and the legal project only; production is not listed (`access verified`).
- Vercel `rag-leg` (`prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw`, Hobby team): nextjs, node 22.x, git `EthanChenGuang/myRAG`, production branch `legal-site-release` (owner confirmation plus deployment evidence), Vercel Authentication on (all except custom domains), no custom domain.
- Variables (names only): NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (production, preview, development), SUPABASE_SERVICE_ROLE_KEY (sensitive; production, preview).
- Build rule: `exit 0` (all git builds skipped) until plan 10-04.

## Decisions

Recorded in the README, one line each: 1 approve; 2 Micro, 3 (a), 7 (a), 12 approved, 13 multi-tenant [decided 2026-11-28]; 41 (a), 45 (a) [decided 2026-11-29]; 4, 6, 8, 10, 11, 19, 24, 26, 28, 29, 34, 35, 36, 38, 43 as recommended; 25 per cap (approved: public-test, index-l, site-arms, terminology, scorecard, total USD 67; not approved: public-dev, prompt, ft-pilot, ft-stage1, query-vectors, gpu); 27 deferred; 32 (i) E-01 to E-06 and E-08 yes. Asked later: 20 to 23, 30, 31, 33, 37, 39, 40, 42, 44, 46, 32 (i) E-07, 32 (ii).

## Deviations

- D-01: both projects were created by the orchestrator at the owner's in-person request, not clicked by the owner (README `projects created by owner request`).
- D-02: SUPABASE_SERVICE_ROLE_KEY has no Development target; Vercel does not allow sensitive variables there. Task 3 needs the names on the project, which holds. Recommendation: keep it sensitive; local runs read it from their own `.env.local`.
- D-03: the checklist said `legal-site-release` must not exist. Vercel refused the name until it existed, so the orchestrator (owner grant for the `rag-leg` setup) set the build rule `exit 0`, then pushed `legal-site-release` = `main` `20c6b1f8`; no build ran.
- The production branch is not returned by the Vercel connector; it is recorded from the owner's relayed confirmation, backed by the deployment targets (production from `ops/orchestrator-briefs` at 00:18:50Z, preview for every later build from that branch).

## Handoff to plan 10-04

- Replace the build rule `exit 0` with one that builds only `legal-site-release` before the first deploy.
- `legal-site-release` currently holds `main` at `20c6b1f8`; it is a placeholder, not a release.
- Between 00:18Z and 00:28Z git pushes built `rag-leg` from other branches (one production build from `ops/orchestrator-briefs`, previews from `exec/*` and `ops/*`, several ERROR or QUEUED) with the legal variables in scope, behind Vercel Authentication. No session started or cancelled them. 10-04 should check that no such deployment is aliased to a public domain.

## Gates run

- Task 1, 2 and 3 automated verifies of the plan: pass.
- `phase10_checks.py stop-answers --plan 10-01`: ok; `decisions`: ok.
- No plain legal reference and no forbidden reference in the record files; no product path or package file changed.
- No code changed, so typecheck, vitest and the CI scripts do not apply.

## Deferred

- None.
