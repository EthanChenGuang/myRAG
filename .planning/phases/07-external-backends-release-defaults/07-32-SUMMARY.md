---
phase: 07-external-backends-release-defaults
plan: 32
subsystem: infra
tags: [vercel, pg_cron, vector-sync, branch-protection, decisions]
requires:
  - phase: 07-external-backends-release-defaults
    provides: "07-31 green tree with defaults; drain route, CLI and schedule recipe (07-13)"
provides:
  - "Owner decisions for the Vercel plan, drain scheduler, external vector hosting and read-only keys"
  - "Open human action: backend-canary as a required check on main (not yet set)"
affects: [07-33, 07-50, 08-29, 08-30]
actuals:
  tokens: 1500
  tasks: 2
  commits: 1
tech-stack:
  added: []
  patterns: []
key-files:
  created: [.planning/phases/07-external-backends-release-defaults/07-32-SUMMARY.md]
  modified: []
key-decisions:
  - "Vercel plan: Pro (owner, 2026-12-14). Owner pays; about $20/month plus usage."
  - "Drain scheduler: pg-cron (Supabase pg_cron + pg_net + Vault, supabase/optional/vector-sync-schedule.sql). No vercel.json crons entry."
  - "External backends: defer-external. No Weaviate or Qdrant provisioned; pgvector stays the only live backend and the default (D-18)."
  - "Read-only keys: not applicable (no external backend)."
  - "backend-canary required check: NOT set; the owner's reply did not include it."
requirements-completed: []
---

# 07-32 Summary: owner decisions for Phase 7 live checks

Status: **partial**. Tasks 1 and 2 are decided. Task 3, a human action, is still open.

## Decisions (owner's reply in the executor session, 2026-12-14)

Owner's words: `Vercel:pro;调度:pg-cron;外部库:defer-external;只读密钥:不适用`

| Item | Choice | Consequence |
|------|--------|-------------|
| Vercel plan | Pro | 6000 deploys a day. Vercel Cron could run minutely but is not used. The owner confirms on the billing page how the four projects are billed. |
| Drain scheduler (Task 1, D-04 b) | pg-cron | Works on any plan. Applying `supabase/optional/vector-sync-schedule.sql` is an operator step in 07-33. With defer-external it has nothing to drain, so it can wait until an external target is enabled. `RAG_VECTOR_SYNC_MAX_LAG_SECONDS` stays 300. |
| Hosting and region (Task 2, D-09, D-20) | defer-external | No vendor data flow. 07-33 tests pgvector configurations only. ADM-02's backend comparison is recorded as not evaluated live. External legs stay covered by the CI service containers (backend-canary). The vendor inventory entries for Weaviate and Qdrant stay `to_verify`. |
| Read-only keys | not applicable | No external backend. The fallback to the write key with a warning (07-07, 07-08) stays untested live. |

## Task 3: backend-canary as a required check on main (open)

GitHub API readings, 2026-12-14:
- `repos/ethanchenguang/myrag/branches/main`: protected; required status checks `["pr-smoke"]`. **backend-canary is not in the list.**
- `repos/ethanchenguang/myrag/rules/branches/main`: `[]` (no rulesets).
- `branches/main/protection`: 403 for this integration, so the full rule can't be read here.
- The `backend-canary` check has reported success on main (f39932c5), so GitHub can offer it.

Action for the owner or a repository admin: in https://github.com/ethanchenguang/myrag/settings/branches, open the main rule and add `backend-canary` to the required status checks. Then confirm with `gh api repos/ethanchenguang/myrag/branches/main --jq '.protection.required_status_checks.contexts'`.

The job runs the whole `tests/rag/canary/` folder, including the revision-4 files from 07-39, 07-44 and 07-47. A required check named `backend-canary` therefore gates them too.

This plan's requirements (RET-05, RET-06, RET-08, ADM-04, LANG-11, SEC-12) are not marked complete until Task 3 is confirmed.

## Gates run

None. This plan changes no code; only this SUMMARY is committed. The GitHub API reads above were read-only.

## Deviations

- The owner's reply left out the backend-canary part of the go-sheet line, so Task 3 is recorded as open instead of done.

## Operator actions

1. Set `backend-canary` as required on main, then confirm through the API (above).
2. In 07-33, apply the pg-cron recipe only once an external target is enabled; with defer-external it is optional.
3. Upgrade the Vercel team to Pro (an owner billing action). Nothing was changed from this session.

## Deferred

- Live evaluation of Weaviate and Qdrant (ADM-02 backend comparison) until the owner chooses hosting.
