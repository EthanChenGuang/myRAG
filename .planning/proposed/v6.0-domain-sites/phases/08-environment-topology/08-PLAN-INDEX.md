# Phase 8 (v6.0) Environment Topology: plan index (PROPOSED)

Planned 2026-12-16 on branch `plan/v6-08-env-topology`, base `main` `2a31f3ac6`. Source: proposed `ROADMAP.md` Phase 8, requirements ENV-01 to ENV-08, `ENVIRONMENT-TOPOLOGY.md`. Research: `08-RESEARCH.md`. Not plan-checked by a separate checker yet; the self-check is at the end of this file.

**Naming.** v5.0 already has a Phase 8 (`.planning/phases/08-python-retrieval-service`, plans `08-01` to `08-29`). The plan files here keep the GSD names `08-NN-PLAN.md` inside the directory `08-environment-topology`; everywhere else (ledger, executor branches, progress files, commit scopes) the id is **`v6-08-NN`**: branch `exec/v6-08-03`, progress file `.planning/progress/exec-v6-08-03.md`.

## Plans

| Plan | Wave | Depends on | Autonomous | Who | Cost | Requirements | What it delivers |
|---|---|---|---|---|---|---|---|
| 08-01 | 2 | 08-03 | **true** | agent | $0 | ENV-01, ENV-07, ENV-08 | `.planning/ENVIRONMENTS.md` (topology, lifecycle, domain map, isolation rules, transition) generated from the registry; the corrected owner runbook; the standing-rules wording as a hand-off note |
| 08-02 | 1 | none | **true** | agent | $0 (reads) | ENV-08 | `08-DOMAIN-MAP-AUDIT.md`: what each subdomain, site URL and Auth URL reads today, a verdict per domain, a fix list |
| 08-03 | 1 | none | **true** | agent (Opus, TDD) | $0 | ENV-01, ENV-03, ENV-04 | `scripts/ops/environments.json`, `env-guard.mjs` (reference guard and operations log), `isolation-test.mjs`, unit tests |
| 08-04 | 2 | 08-03 | **true** | agent (Opus) | $0 | ENV-06, ENV-08 | `.planning/GO-LIVE-RUNBOOK.md` (nine steps, re-point included), catalog checks file, the clean-build dry run on PGlite, the dry-run record |
| 08-05 | 1 | none | **true** | agent | $0 (reads) | ENV-02, ENV-07 | `.planning/ENVIRONMENT-COSTS.md` with prices re-read and dated, Free-plan limits checked, the creation order; `08-OWNER-STEPS.md` |
| 08-06 | 3 | 08-01 to 08-05 | **false** | owner, then agent in the staging-only environment | session $0; owner sets two $5 key limits | ENV-01, ENV-02, ENV-03, ENV-04 | owner decisions E-1 to E-5; `myrag-staging` created by the owner; schema build and catalog checks; the isolation test run and recorded |
| 08-07 | 4 | 08-06 | **false** | agent in the staging-only environment, then owner | under $3 expected, estimated first | ENV-05, ENV-04 | `.planning/STAGING-RELEASE-RUNBOOK.md`; the first release recorded end to end; the owner's word per site |

Waves: 1 = {08-02, 08-03, 08-05} in parallel; 2 = {08-01, 08-04} in parallel; 3 = {08-06}; 4 = {08-07}. No two plans of one wave share a file. Waves 1 and 2 need nothing from the owner and can start at once; they do not wait for `myrag-staging`. Wave 3 starts with the owner.

## Requirement coverage

| Requirement | Plans | Closed by |
|---|---|---|
| ENV-01 roles recorded | 08-03 (registry), 08-01 (document), 08-06 (staging reference) | registry equals document; staging row filled |
| ENV-02 owner creates, just in time; Free limits checked | 08-05 (limits, steps), 08-06 (creation) | `staging can be created:` line before `staging created by owner:` |
| ENV-03 credential isolation, recorded test | 08-03 (test code), 08-06 (credentials, live run) | `isolation test staging: pass` with the committed record |
| ENV-04 reference asserted, operations logged | 08-03 (guard), 08-04 (runbook uses it), 08-06 and 08-07 (operations logs) | exit 3 on the production reference; one log line per operation |
| ENV-05 staging before production, with a record | 08-07 | `release <sha12>: verified on staging` before any `production deploy <site>: approved` |
| ENV-06 go-live checklist | 08-04 | nine steps; `go-live dry run (steps 1 and 2, catalog): passed` |
| ENV-07 documents say what is true; cost model | 08-01, 08-05 | runbook no longer names the medical site as the test deployment; prices dated |
| ENV-08 domain map | 08-01 (record), 08-02 (audit), 08-04 (re-point step), 08-06 (fix list outcomes) | `domain map <slug>: follows`, or each difference with an outcome line |

Roadmap success criteria 1 to 7 map to: 1 → 08-01; 2 → 08-05, 08-06; 3 → 08-03, 08-06; 4 → 08-07; 5 → 08-04; 6 → 08-05, 08-06; 7 → 08-01, 08-02, 08-04, 08-06.

## Owner items

Everything the owner does is in two checkpoints, with exact reply lines and links (`08-OWNER-STEPS.md`, written by plan 08-05).

**Plan 08-06, task 1 (blocking):**
1. Decisions, one line: `E: all as recommended`, or `E-1: approve`, `E-2: a`, `E-3: a`, `E-4: a`, `E-5: token`.
   - E-1 topology and creation order. E-2 the production account's Supabase connector in sessions (ENV-03 as written against the rule of 2026-12-07). E-3 the branch staging deploys (`staging-release` recommended). E-4 staging database writes approved in advance in the staging-only environment. E-5 schema access by a project-scoped token.
2. Create the Supabase project `myrag-staging` (Free organisation of the production account, eu-west-1): https://supabase.com/dashboard/new → reply `staging created: <reference>`.
3. Create the Vercel project `myrag-staging`: https://vercel.com/new?teamSlug=chenguangregis-gmailcoms-projects → reply `vercel staging created`.
4. Approve the prompt that creates the staging-only cloud environment.
5. Enter two credentials in the secure forms (never in chat): the `service_role` key of `myrag-staging` (https://supabase.com/dashboard/project/<reference>/settings/api-keys) for host `<reference>.supabase.co`; a token scoped to `myrag-staging` only (https://supabase.com/dashboard/account/tokens) for host `api.supabase.com`. No per-project scope on that page → reply `scoped token: not available`, create no token.
6. Money: two staging model keys with a $5 limit each (https://openrouter.ai/settings/keys, https://platform.openai.com/api-keys), entered with the staging Supabase values at https://vercel.com/chenguangregis-gmailcoms-projects/myrag-staging/settings/environment-variables → reply `staging keys set`.
7. The domain-map fix list of plan 08-02, if it is not empty: `fix <row>: done | later | no` (Auth URLs at https://supabase.com/dashboard/project/<ref>/auth/url-configuration).

**Plan 08-07, task 3 (blocking):** after the record reads `verified on staging`, one line per site: `deploy general`, `deploy medical`, `deploy legal`, `deploy finance` or `deploy none`. If the release changes answer behaviour in production, the owner is reminded that a release-gate run exists on the owner's word; nothing is dispatched.

**Conditional:** `go S7-redteam` (or another step id) only if a written estimate of plan 08-07 reaches $3; restoring a paused staging project at https://supabase.com/dashboard/projects before a release check.

**For the orchestrator, not the owner:** add the wording of `handoffs/08-01-standing-rules-wording.md` to `handoff/standing-rules.md`; fast-forward `staging-release` in plan 08-07; set staging's non-secret Vercel variables; update the proposed `ROADMAP.md` line "Plans: not planned yet" (this branch does not edit the roadmap or the requirements).

## Rules for every plan

- **Target check first.** Every operation on a Supabase project runs `node scripts/ops/env-guard.mjs assert --env <slug> --ref <ref> --op <word> --log <file>` first (from plan 08-03 on; plans 08-02 and 08-05, which run beside it, check the reference by hand against `.claude/rules/supabase-access.md`). The general production reference `ppvywaxrycaxrtrrditl` is never the target of a plan of this phase; the only requests that name it are the two refused probes of the isolation test.
- **No session creates, pauses, restores, transfers or deletes a project, an environment or a key.** The owner does, from written steps.
- **Secrets** are entered by the owner in the secure form or a settings page, never in chat, never in a file. Never read or use `SUPABASE_SERVICE_ROLE_KEY`. Records hold status codes, counts, ids and outcome words.
- **No emails, no customer data, no domain corpus** in any file or on staging. Project names and references are allowed.
- **Parked workflows.** Owner rule of 2026-12-16, verbatim: 「以后 nightly 和 release gate 只有我亲口说的时候才重开。」 No plan of this phase dispatches `nightly.yml` or `rag-release-gate.yml`, re-runs one, uses `promote-production`, or proposes to. ENV-05's record is the staging record.
- **Anthropic API key** (priority owner rule, 2026-12-04): if a session of this phase calls the Anthropic API, the key is the value of `MYRAG_EVAL_ANTHROPIC_KEY` from the network environment, never another, never printed. No plan of this phase needs it.
- **Money.** Waves 1 and 2 are $0. A paid step writes its estimate first; at $3 or more it waits for the owner's `go <step id>`.
- **Writes outside the repository** happen only in plans 08-06 and 08-07, only on `myrag-staging`, only from the staging-only environment, under decision E-4.
- **Product paths.** Only plans 08-03 and 08-04 add files under `scripts/ops/` and `tests/`; nothing under `src/`, `supabase/`, `eval/`, `config/` changes in this phase; no package is added.
- **Quota hand-off rule** (2026-12-07): each executor keeps `.planning/progress/exec-v6-08-NN.md` and pushes after every task.
- **Models.** 08-03 and 08-04 write code: Opus executor. 08-01, 08-02, 08-05 are documents and reads: executor per `.planning/config.json`.
- **Exits.** A task closes, waits (`waiting for the owner: <what>` / `waiting: plan <id>`), or stops (`plan v6-08-NN stopped: <reason>`). A failed check is never rewritten to passed.

## Self-check against the plan-checker dimensions

| Dimension | Reading |
|---|---|
| 1 Requirement coverage | ENV-01 to ENV-08 each have at least one plan and a closing line (table above); the seven roadmap criteria are mapped |
| 2 Task completeness | 19 tasks; each has files, read_first, action, verify with fails_when, acceptance criteria, done; checkpoints have instructions, a resume signal and a verify |
| 3 Dependency correctness | acyclic; waves equal the longest dependency path; 08-06 depends on all of wave 1 and 2 |
| 3b Temporal coupling | the registry (08-03) is the source for the document (08-01), so 08-01 is in wave 2; the `ref_pending` test uses a fixture registry so that 08-06 filling the reference breaks no test; 08-01 links files that 08-04 and 08-05 create (links by path, checked at phase end) |
| 4 Key links | each plan names its links with a grep pattern (guard → registry, test → checks file, runbook → guard, record → runbook step ids) |
| 5 Scope sanity | two or three tasks per plan; at most seven files per plan |
| 6 Verification derivation | every must-have truth has a verify or an acceptance line; verifies read files the task itself writes or run the tests it adds |
| 7 Context compliance | no `08-CONTEXT.md` exists; the locked inputs are the roadmap, the requirements, the topology and the standing rules, cited per plan |
| 7b Scope reduction | none: the dry run is PGlite (the roadmap allows "a throwaway or staging database") and is repeated on real staging in 08-06; the live checks that staging cannot cover are named, not dropped |
| 8 Nyquist | code plans are TDD with unit tests per behaviour and exit code; the live steps have recorded checks after every step |
| 9 Cross-plan contracts | registry shape, guard CLI and exit codes, isolation record shape, checks file shape, record line formats are stated in the producing plan and used verbatim by the consumers |
| 10 CLAUDE.md compliance | no secrets; strict tenant isolation untouched; no new env variable (so no five-place sync); documentation changes are this phase's explicit task; lint, tsc and boundary checks in 08-03 |
| 11 Research resolution | every `[assumed]` item of the research is verified by a named plan (deployment modes 08-02; compute sizes and prices 08-05; token scope 08-06) |
| 12 Pattern compliance | scripts follow `scripts/ci/*.mjs`; tests follow `tests/scripts/*.test.ts` and `tests/rag-db/*.test.mts` |
| Verify command sanity and paths | commands use repository-relative paths that exist at base or are created by the same or an earlier plan |
| Factual claims | prices and limits are marked with their read date and re-read in 08-05; hand-over facts are re-read in 08-02 |

**Open points for the checker or the owner:** (1) ENV-03 against the connector rule of 2026-12-07 (decision E-2) changes a requirement's wording, which only the owner and the planning session may do; (2) whether the Supabase token page offers a per-project scope on the Free organisation is not verified (fallback planned); (3) general production's deployment mode is assumed single-tenant until 08-02 reads it.
