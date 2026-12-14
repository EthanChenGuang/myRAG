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
  - "backend-canary is a required status check on main (confirmed through the GitHub API)"
affects: [07-33, 07-50, 08-29, 08-30]
actuals:
  tokens: 1500
  tasks: 3
  commits: 2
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
  - "backend-canary required check on main: set by the owner, confirmed through the API on 2026-12-14."
requirements-completed: [RET-05, RET-06, RET-08, ADM-04, LANG-11, SEC-12]
---

# 07-32 Summary: owner decisions for Phase 7 live checks

Status: **complete**. Tasks 1 and 2 are decided, and Task 3 is done and confirmed.

## Decisions (owner's reply in the executor session, 2026-12-14)

Owner's words: `Vercel:pro;调度:pg-cron;外部库:defer-external;只读密钥:不适用`

| Item | Choice | Consequence |
|------|--------|-------------|
| Vercel plan | Pro | 6000 deploys a day. Vercel Cron could run minutely but is not used. The owner confirms on the billing page how the four projects are billed. |
| Drain scheduler (Task 1, D-04 b) | pg-cron | Works on any plan. Applying `supabase/optional/vector-sync-schedule.sql` is an operator step in 07-33. With defer-external it has nothing to drain, so it can wait until an external target is enabled. `RAG_VECTOR_SYNC_MAX_LAG_SECONDS` stays 300. |
| Hosting and region (Task 2, D-09, D-20) | defer-external | No vendor data flow. 07-33 tests pgvector configurations only. ADM-02's backend comparison is recorded as not evaluated live. External legs stay covered by the CI service containers (backend-canary). The vendor inventory entries for Weaviate and Qdrant stay `to_verify`. |
| Read-only keys | not applicable | No external backend. The fallback to the write key with a warning (07-07, 07-08) stays untested live. |

## Task 3: backend-canary as a required check on main (done)

The owner reported the check set in this session (2026-12-14): `backend-canary 已设为 main 必过检查`.

API confirmation, 2026-12-14:
- `gh api repos/ethanchenguang/myrag/branches/main --jq '.protection.required_status_checks.contexts'` returns `["pr-smoke","backend-canary"]`.
- `rules/branches/main` has no ruleset; the requirement sits in the branch protection rule.
- Before the change the list was `["pr-smoke"]`. The check had already reported success on main (f39932c5).

The check name is unchanged: `backend-canary`, the pr-smoke job that runs the whole `tests/rag/canary/` folder. It therefore also gates the revision-4 canary files from 07-39 (access groups), 07-44 (purge and source recheck) and 07-47 (mixed rollout).

## Gates run

None. This plan changes no code; only this SUMMARY is committed. The GitHub API reads above were read-only.

## Deviations

- The owner's first reply left out the backend-canary part of the go-sheet line. Task 3 was confirmed after a second reply.

## Operator actions

1. In 07-33, apply the pg-cron recipe only once an external target is enabled; with defer-external it is optional.
2. Upgrade the Vercel team to Pro (an owner billing action). Nothing was changed from this session.

## Deferred

- Live evaluation of Weaviate and Qdrant (ADM-02 backend comparison) until the owner chooses hosting.
