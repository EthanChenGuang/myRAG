---
phase: 10-legal-domain-site
plan: 01
checkpoint: human-action
task: 3
blocker: vercel_supabase_variables_missing
status: waiting
---

# CHECKPOINT: human-action (10-01, Task 3 of 3)

**Progress:** the parts that need no owner answer are done: the operations log (`eval/reports/phase-10-live/operations.md`), the README structure with the project facts (`eval/reports/phase-10-live/README.md`), the access check (task 2) and the Vercel read (task 3). Task 1 waits for the owner's answers to the decisions listed below; task 3 also waits for the three Supabase variables on `rag-leg`.

## Done

- D-01 (deviation from the plan text): the plan says the owner creates both projects and no session does. In fact both were created by the orchestrator session at the owner's in-person request in the dispatch session on 2026-11-30. Recorded that way in the README (`projects created by owner request: ...`); the README does not claim the owner clicked them.
  - Supabase `myrag-legal`: organisation `ChenGuang's Org` (Pro), eu-west-1, Micro, ACTIVE_HEALTHY, Postgres 17.12.0.002. The Management API reports `created_at` 2026-11-30T09:59:54Z (the orchestrator's brief said 10:31Z; the API value is recorded).
  - Vercel `rag-leg`: nextjs, node 22.x, no git link, no production branch, no deployment, no domain, no environment variable; Vercel Authentication on for all deployments except custom domains.
- Access (task 2): the proxy token lists `myrag-medical` and `myrag-legal` only; production is not listed. Three read-only GETs, all 200. `access verified` written.
- Vercel (task 3): two read-only connector calls (project, env names without decrypt). `vercel verified` NOT written: the three Supabase variables are missing, recorded as `waiting for the owner: Vercel variable <name>` (rule V-14). The plan forbids this session from setting a variable, and the values are keys the session must not read.
- Decisions recorded without asking: 1 = approve (owner, 2026-11-29 about 23:33Z, "批准Legal", relayed); 2, 3, 7, 12, 13 [decided 2026-11-28]; 41, 45 [decided 2026-11-29].
- No paid call, no write call, no key read or printed, PROD and medical not touched.

## Update 2026-11-30 10:34Z

- Task 1 done: the owner answered "按建议" at 10:31Z in the dispatch session (relayed by the orchestrator). Every asked decision is recorded with the plan's recommendation, except decision 25, which follows the orchestrator's 2026-11-29 cap proposal ($67: site-arms, index-l, scorecard, public-test, terminology approved; the other six not approved), and decision 27, recorded `open` because the plan recommends two hosts. Task 1 verify: pass.
- Task 2 verify: pass.
- Task 3: re-read at 10:33Z, `rag-leg` still has no environment variables. Verify fails as expected; the plan waits (rule V-14).

## Owner action

1. Vercel `rag-leg`: add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Sensitive) from `myrag-legal` Project Settings → API (OWNER-STEPS Part 1 step 3.4), and link the repository with a non-existent production branch such as `legal-site-release` (steps 3.2 and 3.6). Never paste the values into a chat.

## Resume

The continuation run (decisions already written) writes each answer as `decision N: <option> [owner <UTC time>, relayed]` (decision 25 as eleven cap lines plus `decision 25: recorded per cap`; decision 32 (i) as seven row lines plus `decision 32: recorded per row`), removes the "Waiting for the owner" list, re-reads `rag-leg` and writes `supabase variables present: ...` and `vercel verified` once the names are there, runs the three task verifies and writes 10-01-SUMMARY.md.
