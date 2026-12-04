# Phase 10 plan set v2: revision 4 ledger

Plan check iteration 4 (`10-PLAN-CHECK-V2-ITER4-ISSUES.md`): 4 blockers, 34 warnings, the info items marked "(fix)", the named sweeps, owner decision 45 (decided (a)). Branch `plan/legal-phase10-v2`, base `85888ded`. Documents only: every edit is under the phase directory or `.planning/research/legal/`; no product path, no run, no network call, no git write; `configs/` is unchanged.

Result in one line: of the 51 issue ids, 47 are fixed, 3 are info items without a fix (D4-28 has its reason stated; D4-29 and F4-9 are unchanged), and 1 is in conflict: D4-2 (with the same shape in one task of C4-21) is met in wording but not in task type, because the type clause conflicts with an iteration-3 property and an open owner decision. The conflict is stated in section 2.

## 1. Cause and what was done about it

Revision 3 turned twelve tasks into automatic ones by substituting phrases and assumed that a session can obtain provider-reported usage for every paid stage. It cannot: the code was read stage by stage (section 3). The rule now is that a step is automatic only when its estimate is under $3.00 and the session can establish its actual cost from files the step's own commands wrote. Each of the 34 steps was classified from that, and every task that names a step was written again so that the title, the type, every sentence, the must_haves, the criteria, the failure description, the verify command, the plan's `autonomous` flag, the index and OWNER-STEPS Part 6 agree (section 4).

## 2. Conflict (not a failed fix; needs the owner or the orchestrator)

| Issue | required_property | Conflicts with | Why it cannot be met as worded |
|-------|-------------------|----------------|-------------------------------|
| D4-2 (10-17 tasks 1 to 3) and the type clause of C4-21 (10-14 task 3) | an automatic step is an `auto` task | F3-2 of iteration 3 (an owner-performed branch sits in a checkpoint task) and the open owner decision 41 | every write of the dictionary, of the attribute definitions and of the identifier patterns goes through an admin route that needs an admin session; with decision 41 (b) the owner makes those writes, and in plan 10-17 they alternate with the session's runs inside each task, so the tasks must be able to stop for the owner |

What was done instead: in those four tasks the checkpoint is only the owner's decision-41 part (a "go" with answer (a), the admin-page writes with answer (b)); the paid step is run by the session, with its estimate, preflight, usage and `actual` line, and is checked by `auto-step --usage`. Every sentence, the title and the criteria say that. Plans 10-14 and 10-19 were re-cut so that their other owner parts sit in tasks without a paid step (decision 39 in 10-14 task 1; the header template in 10-19 task 1).

| Alternative | Meets the property? | Cost |
|-------------|---------------------|------|
| The owner answers decision 41 now with (a) | yes: the four tasks become `auto` by a small edit (the "go" and the (b) branch are removed) | the owner decides one open decision early |
| A fourth task in plan 10-14 for the tenant data | yes for 10-14; not for 10-17, where imports and runs alternate | breaks the limit of three tasks |
| Drop the (b) branch from these plans and stop when decision 41 reads (b) | yes | a branch of an open owner decision would be unplanned |
| Accept the four tasks as they are | no (the type stays a checkpoint) | none; the paid step is still checked as automatic |

## 3. Step 1: what a session can read about the cost of each paid stage (verified in the code)

| Stage | What the code reports | Source used | Kind |
|-------|-----------------------|-------------|------|
| In-memory scripts of the plans (`exp1.py`, `exp2.py`, `exp3.py`, `golden_draft.py`, `probes.py`, `probe_test.py`) | each provider response carries its usage | one usage line per call, written by the script | `response` |
| Harness run through the application (`run-smoke.mts`, eval route) | the trace carries the answer tokens (`usage`) and the hosted reranker's counts (`stage_counts.rerank.usage_*`); no embedding usage anywhere (`src/lib/rag/v2/pipeline.ts`, `stages/search.ts`, `stages/rank.ts`, `src/app/api/internal/rag/run/route.ts`) | trace components, read again by the helper; for the question embeddings a bound: bytes of each question, at least 256, times 3 plus 2,048 with `RAG_TERMINOLOGY_DENSE=true`; not usable for an arm with the query layer on | `response` and `computed` (`query_bytes`) |
| Bulk import (`rag:backfill`) | its cost line sums parse estimates and carries no embedding usage (`src/lib/rag/ingest/backfill/report.ts`, `run.ts`) | the registered read query `embed-bytes`: bytes of the stored chunk text and section path, times one plus the job's retries; four times the file size for a job that did not end ready | `computed` (`sql_bytes`, `file_bytes`), an upper bound |
| Rechunk (`rag:rechunk`) | the dry run prints `[RAG Rechunk] total: documents, children, tokens, estimated cost` and embeds nothing (`src/lib/rag/ingest/rechunk/cli.ts`) | the dry-run token total times the number of invocations, each with its saved output | `computed` (`tool_tokens`) |
| Chat route (the five answered isolation probes of 10-05) | no usage in the response (`src/app/api/chat/route.ts`) | the provider's report for the key and the window, saved by the owner | `provider_report`; the step is owner-started |
| Fine-tune `generate` | `generate-report.json` carries `input_tokens` and `output_tokens` from the budget meter (`eval/src/rag_eval/finetune/generate.py`) | the two totals of the hashed report file | `response` |
| Fine-tune `filter` and `mine` (judge calls) | their reports carry no usage (`FilterReport` in the sidecar contract; `filters.py`, `miner.py`) | the provider's report for the key and the window | `provider_report`; the steps are owner-started |
| Fine-tune `embed-queries` | it counts no tokens and refuses nothing (`src/lib/rag/finetune/embed-queries.ts`); the plan's earlier claim that it "refuses above $0.50" was wrong and is removed | bytes of the field `anchor` of the kept query files, copied before the command runs | `computed` (`jsonl_bytes`) |
| Judge pass (`rag_eval.judge.run`) | no usage field in its outputs (`eval/src/rag_eval/judge/run.py`) | the provider's report for the key and the window | `provider_report`; the steps are owner-started |
| Review station (evidence search) | logs `[Review] search { expert, item, count }` over several lines; the search embeds the reviewer's words (`src/lib/rag/feedback-loop/review-search.ts`) | the report of a key made for the station | `provider_report`; owner-started |
| GPU rental | nothing in the repository | the host's billing statement | `provider_report`; owner-started |

Checker claims checked against the code: C4-1 (the log entry is printed over five lines; reproduced with `node -e`), A4-1 (the backfill writes no usage a session could attribute), C4-25 (the judge pass writes no usage) and D4-25 are right. No claim of the issue list was found wrong. One more false statement of the plans was found and removed: that `embed-queries` counts its tokens and refuses above $0.50.

## 4. Step 2: the 34 steps

16 automatic, 18 owner-started. Moved by revision 4 from automatic to owner-started: OS-05-2 (the chat route reports no usage) and OS-15-2 (the judge calls of `filter` report no usage, and their number is not known before `generate` has run). No step moved the other way. No step was split or made smaller.

| Step | Kind | Task (type) | Estimate, with arithmetic and count source | Actual-cost source | Verify command |
|------|------|-------------|---------------------------------------------|--------------------|----------------|
| OS-03-1 | automatic | 10-03 T2 (auto) | about $0.20: 150 questions x (input and output tokens of one generation call) at the price lines; the count is the subset the helper checks (`exp1.py count`) | `response`: one line per call, written by `exp1.py` from the response's own usage | `auto-step --usage`, `spend --steps OS-03-1 OS-03-2` |
| OS-03-2 | automatic | 10-03 T3 (auto) | about $0.59: 2.1 M tokens over the five dense arms (the token count of the subset texts, counted by `exp1.py count` before the run) | `response`: one line per call, written by `exp1.py` | `auto-step --usage`, `spend --steps OS-03-1 OS-03-2` |
| OS-04-1 | owner-started | 10-04 T3 (checkpoint:human-action) | no metered spend; a deployment is owner-started by rule | none (no metered spend) | `owner-started --preflight-dir` |
| OS-04-2 | owner-started | 10-04 T4 (checkpoint:human-action) | under $0.01 (one question embedding); owner-started because the owner asks it with the owner's own account | none (no cap line is assigned) | `owner-started --preflight-dir` |
| OS-05-1 | automatic | 10-05 T2 (auto) | between $1.60 and $2.10 as an upper bound: 1.15 x the record line `corpus bytes` (`wc -c` over the Markdown files of the rank manifests, known before the run) at the embedding price; billed near $0.40 | `computed`: `sql_bytes` (registered read query `embed-bytes`: bytes of the stored chunks, an upper bound) and `file_bytes` for ingest jobs that did not end ready | `auto-step --usage`, `spend --steps OS-05-1 --need OS-05-1:computed` |
| OS-05-2 | owner-started | 10-05 T3 (checkpoint:human-action) | about $0.13 (10 question embeddings, 5 short answers); owner-started because the chat route reports no usage (the uncertain branch of V-13) | `provider_report`: the usage report the owner saves for the stack's key and the window of the step | `owner-started`, `spend --steps OS-05-1 OS-05-2 --need OS-05-2:provider_report` |
| OS-06-1 | owner-started | 10-06 T1 (checkpoint:human-action) | about $12: 690 items x about $0.0165 + 60 reads x about $0.012; $3.00 or more | `response`: one line per call, written by `golden_draft.py` | `owner-started`, `spend --steps OS-06-1` |
| OS-07-1 | owner-started | 10-07 T2 (checkpoint:human-action) | exp2 about $2.60; exp3 uncertain until the reranker prices are recorded; $3.00 or more or uncertain as a whole | `response`: one line per call, written by `exp2.py` and `exp3.py`; an empty exp3 file only with a results file that lists no paid arm as run | `owner-started`, `spend --steps OS-07-1` (exp3 with `--allow-none --paid-results`) |
| OS-11-1 | automatic | 10-11 T1 (auto) | at most $0.08: 500 documents x 8,192 tokens (the model's input limit) + 20 queries = 4,097,920 tokens at the embedding price | `response`: one line per call, written by `probes.py` | `auto-step --usage` |
| OS-11-2 | owner-started | 10-11 T2 (checkpoint:human-action) | uncertain before the pilot, up to the $6.00 cap; $3.00 or more by the pilot's projection | `response`: one line per call, written by `probes.py` | `owner-started`, `spend --steps OS-11-1 OS-11-2` |
| OS-12-1 | automatic | 10-12 T1 (auto) | under $0.01: 2 runs x the bytes of the 20 questions of the subset file (floor 256 each), the `query_bytes` bound | `computed`: `query_bytes` per run (`run-usage`) | `auto-step --usage` |
| OS-12-2 | automatic | 10-12 T2 (auto) | about $0.61: question bytes of the probe file and of the DEV file per run (at most six) + per Voyage run the DEV count x (rerank input size x 768 + 256) reranker tokens | `computed` `query_bytes` and `response` (the reranker tokens on the traces), per run (`run-usage`) | `auto-step --usage` |
| OS-12-3 | automatic | 10-12 T3 (auto) | at most $0.31: one run of the leader, counted as one run of OS-12-2; not started with `leader second run: not run (cap)` | as OS-12-2 | `auto-step --usage`, `spend --steps OS-12-1 OS-12-2 OS-12-3 --runs-under` |
| OS-13-1 | owner-started | 10-13 T1 (checkpoint:human-action) | under $0.05; owner-started because the station runs on the owner's computer and only the key's report states its cost | `provider_report`: the usage report of the key made for the station (its whole life) | `owner-started`, `spend --steps OS-13-1 --need OS-13-1:provider_report --shared-cap 3.00` |
| OS-14-1 | automatic | 10-14 T2 (auto) | as OS-05-1: 1.15 x `corpus bytes` of the baseline record at the embedding price | `computed`: `sql_bytes` for organisation L and `file_bytes` | `auto-step --usage`, `spend --steps OS-14-1 --need OS-14-1:computed` |
| OS-14-2 | automatic | 10-14 T2 (auto) | about $0.31: question bytes of the DEV file per run (one or two) + for a Voyage leader the DEV count x (rerank input size x 768 + 256) | `computed` `query_bytes` and `response` per run (`run-usage`) | `auto-step --usage` |
| OS-14-3 | automatic | 10-14 T3 (checkpoint:human-action (decision 41 for the tenant data; the step itself is run by the session)) | about $0.61: question bytes of the DEV file twice and of the probe file twice + reranker tokens of two DEV runs and ten requests for a Voyage leader | as OS-14-2 | `auto-step --usage`, `spend --steps OS-14-2 OS-14-3 --runs-under` |
| OS-15-1 | owner-started | 10-15 T1 (checkpoint:human-action) | no spend; irreversible | none (no provider is called) | `owner-started --preflight-dir` |
| OS-15-2 | owner-started | 10-15 T2 (checkpoint:human-action) | about $1.20 for `generate` by its free dry-run projection; the judge calls of `filter` cannot be counted before the run and write their usage in no file: uncertain, so owner-started | `response` from the two token totals of `generate-report.json` (hashed) and `provider_report` for the judge calls | `owner-started`, `spend --steps OS-15-2 --need OS-15-2:response --need OS-15-2:provider_report` |
| OS-15-3 | owner-started | 10-15 T3 (checkpoint:human-action) | about $20: 5,000 chunks x about $0.004; $3.00 or more | as OS-15-2 for `generate` and the judge calls; `computed` `jsonl_bytes` over the kept query files for the query vectors | `owner-started`, two `spend --steps OS-15-3` (stage 1; query vectors) |
| OS-16-1 | owner-started | 10-16 T2 (checkpoint:human-action) | about $5.50: 2 runs x 100 items x about $0.026 per cited answer; $3.00 or more | `response` (answer and reranker tokens on the traces) and `computed` `query_bytes`, per run (`run-usage`) | `owner-started` |
| OS-16-2 | owner-started | 10-16 T3 (checkpoint:human-action) | $6 to $12: 200 judged answers x $0.03 to $0.06; $3.00 or more | `provider_report`: the judge provider's report for the key and the window | `owner-started`, `spend --steps OS-16-1 OS-16-2 --need OS-16-2:provider_report --runs-under` |
| OS-17-1 | automatic | 10-17 T1 (checkpoint:human-action (decision 41 for the imports; the step itself is run by the session)) | about $0.31: question bytes of the probe file three times and of the DEV file once + reranker tokens for a Voyage base | `computed` `query_bytes` and `response` per run directory (`run-usage`) | `auto-step --usage` |
| OS-17-2 | automatic | 10-17 T2 (checkpoint:human-action (decision 41)) | at most $1.20: question bytes of the DEV file per run that may run (four at most) + reranker tokens for a Voyage base | as OS-17-1 | `auto-step --usage` |
| OS-17-3 | automatic | 10-17 T3 (checkpoint:human-action (decision 41)) | at most $0.60: DEV question bytes once + for the dense run 3 x the bytes + 2,048 per question (the registered bound) + reranker tokens of two runs | as OS-17-1 | `auto-step --usage`, `spend --steps OS-17-1 OS-17-2 OS-17-3 --runs-under` |
| OS-18-1 | owner-started | 10-18 T1 (checkpoint:human-action) | at most $25.00: the hourly price x the planned hours; $3.00 or more, and the owner's own host account | `provider_report`: the host's billing statement for the pod (unit `hour`) | `owner-started`, `spend --steps OS-18-1 --need OS-18-1:provider_report` |
| OS-19-1 | automatic | 10-19 T2 (auto) | at most $1.00: the token total of the rechunk's free dry-run report + question bytes of the DEV file per run (two or three) + reranker tokens of two runs for a Voyage base | `computed` `tool_tokens` for the rechunk (dry-run total x invocations) and `query_bytes`, `response` per run | `auto-step --usage` |
| OS-19-2 | automatic | 10-19 T3 (auto) | at most $0.60: question bytes of the DEV file per run that may run (four at most) + reranker tokens of two runs | `computed` `query_bytes` and `response` per run | `auto-step --usage` |
| OS-19-3 | automatic | 10-19 T3 (auto) | about $0.01: question bytes of the probe file twice + reranker tokens of ten requests | as OS-19-2 | `auto-step --usage`, `spend --steps OS-19-1 OS-19-2 OS-19-3 --runs-under` |
| OS-21-1 | owner-started | 10-21 T2 (checkpoint:human-action) | $5 to $15; a deployment is owner-started by rule | `response` and `computed` per run directory (`run-usage`); `provider_report` for the judge pass and, for an arm with the query layer on, the embedding host and the query model | `owner-started` |
| OS-21-2 | owner-started | 10-21 T2 (checkpoint:human-action) | as OS-21-1 | as OS-21-1 | `owner-started` |
| OS-21-3 | owner-started | 10-21 T2 (checkpoint:human-action) | as OS-21-1 | as OS-21-1 | `owner-started`, `spend --steps OS-21-1 OS-21-2 OS-21-3 --runs-under` (task 3) |
| OS-21-4 | owner-started | 10-21 T2 (checkpoint:human-action) | up to the $4.00 cap; $3.00 or more | `response`: one line per call, written by `probe_test.py` | `owner-started`, `spend --steps OS-21-4` |
| OS-21-5 | owner-started | 10-21 T3 (checkpoint:human-action) | no metered spend; a deployment | none | `owner-started --preflight-dir` |

How each task was written: tasks whose classification or starter changed, or whose text mixed two starters, were written whole (10-03 T1 to T3; 10-05 T1 to T3; 10-11 T1; 10-12 T1 to T3; 10-14 T1 to T3; 10-15 T2; 10-17 T1 to T3; 10-19 T1 to T3). Tasks whose step stayed owner-started with coherent owner wording were edited sentence by sentence, each edit asserted to match exactly once (10-04; 10-06; 10-07; 10-11 T2, T3; 10-13; 10-15 T1, T3; 10-16; 10-18; 10-21). In every paying plan the objective's paragraphs about the steps were replaced by one section built from rows written for that plan (the rule text of the section is shared; only the parts for the kinds of step the plan has are included). No phrase was substituted across the step tasks. One edit was applied by the same function to four plans, each asserted to match once: the D4-27 change in 10-02, 10-08, 10-10 and 10-22 (the fetch leaves the verify and one sentence ends the action).

## 5. Step 3: label for label

- Every helper call of every `<automated>` was parsed with the helper's own argument parser (294 invocations in the plans and OWNER-STEPS; the 6 it rejects are prose mentions with a placeholder or an ellipsis, named in section 7).
- Every `--label`, `--count-label`, `--sha-label` and similar value, and every fixed line a verify greps, was looked up in the task texts. Labels that no task wrote and that are now written by name: `actual <step id>` and `step <step id> started by the session` in every automatic step; `corpus bytes`, `R before`, `R after`, `R rows before`, `E rows before`, `build file sha256: <file name> <hash>` (10-09), `candidates missing from the profile query`, `tenant data calls made by`, `terminology imports made by`, `header template saved by`, `scripts pushed`, `public-test probe spend` (moved to the task whose verify reads it), `Database size` (10-02, 10-05), `functions without empty search_path` and `unexpected client-executable functions` (10-04).
- Usage lines: every plan's usage spec names `step` and the fields of the line's kind; the helper fails on a line without them.
- Each `<fails_when>` of a rewritten or edited task names the commands of its `<automated>` and what makes each fail (C4-29).
- Two checks I had added that only hold at the moment a task ends (`! test -e <usage file>` in 10-03 and 10-05) were removed again, because a verify must still pass when it is run after the later tasks.

## 6. Step 4: registered readings that end a step, an arm or a plan

| Reading (label as registered) | Written by | Verifies that accept it | Steps the helper treats as not started | Following plans |
|-------------------------------|------------|-------------------------|----------------------------------------|-----------------|
| `leader second run: not run (cap)` | 10-12 T3 | 10-12 T3 (`auto-step`, `spend --steps`) | OS-12-3 | none |
| `<arm>: not run (statistics not ready)`, `not run (owner decision 32)`, `not run (cap)`, `not proven (BM25 serving)` | 10-12 T2 | 10-12 T2 (per-arm branch of the verify), T3 | arm readings, the step still runs | 10-14 (leader) |
| `Reference A probe: not servable on R` | 10-12 T2 | 10-12 T2 (`probe-a`) | none | 10-20 T2 (decision 21) |
| `G14: not met: no review route` with `review station: not started` | 10-13 T1 | 10-13 T1, T2, T3 | OS-13-1 (both lines) | 10-21 does not start |
| `G14: not met: no review route` after the station ran; `G14: not met: no real set` | 10-13 T1; T2 | 10-13 T2 (station closed, spend), T3 | the step ran | 10-21 does not start |
| `organisation L: not built (owner decision 39)` | 10-14 T1 | 10-14 T1; a stop: task 2 halts at its precondition | none (no step is reached) | 10-17, 10-19 halt at their preconditions |
| `G9-2: FAIL`, `G9-3: FAIL`, `G9-3: FAIL (BM25 serving not proven on L)` | 10-14 T2 | stop readings: the verify fails and the plan reports | none | none |
| `identifier filter: not run (index not kept)` | 10-14 T3 | 10-14 T3 | arm reading | 10-17, 10-19 (base) |
| `fine-tune data: not run (owner decision 32)`, `(no consent)` | 10-15 T1 | 10-15 T1, T2, T3 | OS-15-1, OS-15-2, OS-15-3 | 10-18 closes with `training: not run (no fine-tune data)` |
| `fine-tune data: not run (pilot failed, G12-3)` (with `pilot: not started (projection above the cap)` when the pilot did not start) | 10-15 T2 | 10-15 T2, T3 | OS-15-3; OS-15-2 only with both lines | 10-18 as above |
| `prompt arm: not run (owner decision 32)` | 10-16 T2 | 10-16 T2, T3 | OS-16-1, OS-16-2 | 10-20 (candidate table) |
| `judge pass: not run (cap)` | 10-16 T3 | 10-16 T3 | OS-16-2 | none |
| `terminology arms: not run (G6-8 not met)`, `(no importable source)` | 10-17 T1 | 10-17 T1, T2, T3 | OS-17-1, OS-17-2, OS-17-3 | 10-19 T1 precondition, T3 dictionary arm; 10-20 |
| `source <n>: not run (not importable, G6-8)`, `(owner decision 34)`, `(import wrote nothing)`, `(cap)` | 10-17 T1, T2 | 10-17 T2 (per-source branch) | arm readings | none |
| `terminology dense: not run (no source kept)`, `(cap)` | 10-17 T3 | 10-17 T3 | OS-17-3 | 10-19 T3 |
| `training: not run (no fine-tune data)`, `(owner decision 32)`, `(owner)` | 10-18 T1 | 10-18 T1; T2 (`scoring: not run (no model)`); T3 | OS-18-1 | 10-20 (candidate table) |
| `structure: not run (no candidate profile)` | 10-19 T1 | 10-19 T1, T2 | arm reading; OS-19-1 still runs the before-state run | 10-20 |
| `structure: not run (cap)`, `(BM25 serving not proven)`, `(profile not servable per request)` | 10-19 T2 | 10-19 T2 | arm readings | 10-20 |
| `stemming: not run (cap | BM25 serving not proven)` and `lexical dictionary: not run (no source kept | cap | BM25 serving not proven)` | 10-19 T3 | 10-19 T3 | OS-19-2 only when both arms read not run | 10-20 |
| `G6-8: not met: no reviewer`; `source <n> reviewed: not importable`; `dry run files: 0 (...)` | 10-22 T1, T2 | 10-22 T1, T2 | none (no paid step) | 10-17 closes as above |
| `read <arm>.real: not run (cap | owner decision 32)`; `Reference A: not servable on this corpus`; `legal candidate: none` | 10-21 T1, T2 | 10-21 T2 (`owner-started`, `scorecard-runs`), T3 (`spend`) | OS-21-1, OS-21-2, OS-21-3 | 10-23 (`verdict`: `no_gain` for a gating arm) |
| `read <arm>.<set>: not run (failed)` | 10-21 T2 | 10-21 T2, T3 | the step ran | 10-23 |
| `public kind runs: not run (cap | owner decision 32)`; `not run (failed)` | 10-21 T2 | 10-21 T2 (`spend --steps OS-21-4`) | OS-21-4 for cap and decision 32 | 10-23 (`verdict`) |
| `restore: not needed (no deployment was made)` | 10-21 T3 | 10-21 T3 | OS-21-5 | none |
| `owner decision on the TEST read: hold`; `not asked (no arm can run)` | 10-21 T1 | 10-21 T1; with `hold` task 2 halts at its precondition | none | 10-23 does not start (`hold`) or reads `no_gain` |
| `resource <row id>: not used (verdict not admitted)` | 10-02, 10-09, 10-11, 10-15 (first tasks) | a stop: `register` fails and the plan reports | none | none |

The helper keeps these in one table (`NOT_RUN`): `auto-step`, `owner-started`, `preflight --prior` and `spend --steps` skip a step with such a reading, and fail when the same step has a start line or a usage line. Rows that could not pass before this revision and now can: OS-12-3 with the cap line; plan 10-13 on either "not met" line; plan 10-15 on the three lines that end the arm, and plan 10-18 after it; plan 10-16 on `prompt arm: not run (owner decision 32)`; plan 10-18 on `training: not run (owner decision 32)` (rule G12-9 is not read then); plan 10-21 with an arm not run, with no arm able to run, and without a restore.

## 7. Per-issue status

| Issue | Severity | Status | Where | How the property can now fail |
|-------|----------|--------|-------|-------------------------------|
| C4-1 | BLOCKER | fixed | `checks/phase10_checks.py` `review-route`; 10-13 task 1; self-test | the helper reads the `[Review] search` entry through its closing brace (the application prints it over five lines; confirmed with `node -e`); `FAIL review-route` when no entry has a count of at least 1, when the record line differs, or when the saved file holds something that looks like a key |
| C4-2 | WARNING | fixed | 10-13 task 1; OWNER-STEPS Part 1 step 10 point 5 | text only: both now say the entry holds the reviewer's account id, an item hash and a count, and that the file is private |
| C4-3 | WARNING | fixed | OWNER-STEPS Part 3, decision 43 option (a) | text only: the option says the station runs on the owner's own computer; the decision is not answered |
| C4-4 | INFO (fix) | fixed | 10-13 tasks 1 and 3; helper `real-freeze` | the key of the check item is taken from the question as the import stored it; `FAIL real-freeze` when a promoted question has that key |
| D4-1 | WARNING | fixed | 10-19 (re-cut inside three tasks) | task 1 is a checkpoint for the decision-41 write of the header template and holds no paid step; OS-19-1 is in `auto` task 2, OS-19-2 and OS-19-3 in `auto` task 3; `auto-step --usage` fails per step |
| D4-2 | WARNING | CONFLICT (wording fixed; the task type cannot follow) | 10-17 tasks 1 to 3; the same shape in 10-14 task 3 | the three steps are run by the session and checked by `auto-step --usage`; every sentence says so. The tasks stay `checkpoint:human-action` because each import of the dictionary is an admin-route write that, under the open owner decision 41, needs the owner's go (a) or is made by the owner (b), and iteration 3 (F3-2) requires an owner-performed branch to sit in a checkpoint. See "Conflict" below |
| D4-3 | WARNING | fixed | helper `sql`, `profile-served --query-dir`, `index-state`, `expert-grant`, `spend` (basis `sql_bytes`); V-12; 10-05, 10-12, 10-13, 10-14, 10-19 | four read queries are registered in the helper; the saved request must hold exactly the registered text and the saved response is what the helper reads; a composed file fails |
| D4-4 | INFO (fix) | fixed | G11-2; helper `profile-served`; 10-19 task 2 | a candidate the table no longer holds is counted (`candidates missing from the profile query: <n>`) and counts against the served reading |
| decision 45 | owner decision | recorded as decided (a) | OWNER-STEPS Part 3 and Part 1 step 10; V-11 and the G14 paragraph; 10-01 task 1; 10-13 | 10-01 fails without the line `decision 45: (a) [decided 2026-11-29]`; 10-13 checks the shared cap of $3.00 with the baseline spend |
| B4-1 | WARNING | fixed | helper `register`; 10-02 task 1, 10-09 task 1, 10-11 task 1, 10-15 task 1; G5-2 | `FAIL register` when a needed row is missing, doubled or does not read `admitted`; the stop line is `resource <row id>: not used (verdict not admitted)` |
| B4-2 | WARNING | fixed | 10-11 tasks 1 and 2; sweep in section 3 | usage lines carry `step`; `actual OS-11-1` is written by task 1; `auto-step --usage` fails otherwise |
| B4-3 | WARNING | fixed | helper `term-review`; G6-8; 10-22 task 1; 10-09 task 2 | each first-round stratum above 10% needs its own second round; sample sizes are counted from the hashed build before the review and from decision 35; a rejected set in a final file fails |
| B4-4 | WARNING | fixed | helper `attributes --manifest`; G6-11; 10-10 task 1 | fails unless the attribute file holds exactly one row with a `doc_key` per distinct manifest `source_key` |
| E4-1 | WARNING | fixed | G16-8; 10-21 objective and task 2; helper | one label form `read <arm>.<set>: not run (<state>)` in the gate, both points of the plan and the helper |
| E4-2 | WARNING | fixed | helper not-run table; 10-21 tasks 2 and 3 | `owner-started` skips a step with a registered not-run reading and fails when such a step has a start line; `spend` takes the starting commits from the steps that ran |
| E4-3 | WARNING | fixed (substance addition 3) | G16-7; helper `public-kind`, `verdict`; 10-21 task 2 (ranking files); 10-23 task 1 | the reading is recomputed from the ranking files of the manifest by the common definitions; `verdict` fails when the record line differs. No registered rule for this comparison existed; the common definitions were reused, and the implementation detail is listed for the owner |
| E4-4 | INFO (fix) | fixed | 10-21 task 1; G16-8 | with E-01 or E-02 not allowed the no_gain path is recorded: every arm `not run (owner decision 32)`, reply line `not asked (no arm can run)`; the verify fails when that line stands although both rows are allowed |
| A4-1 | BLOCKER | fixed | V-11, V-13; helper `spend`, `auto-step`, `preflight`; 10-05 | OS-05-1 is counted by the registered bound of stored bytes (the backfill reports no embedding usage); OS-05-2 is owner-started with the provider report saved at its checkpoint; every usage line names its step; a step that ran without a line with a quantity fails |
| A4-2 | WARNING | fixed | 10-03 tasks 1 to 3, 10-05 tasks 1 to 3 (rewritten whole) | the wording sweep of section 6 finds no owner wording in an `auto` task |
| A4-3 | WARNING | fixed | 10-03 tasks 2 and 3 | `step` is in the usage spec and both `actual` lines are written by a task; `auto-step --usage` fails otherwise |
| A4-4 | WARNING | fixed | 10-05 task 2, 10-14 task 2; G2-1 | the committed estimate is the binding one (`preflight`, `auto-step`); a dry-run projection above $3.00 stops, and exactly $3.00 needs the owner's start line |
| A4-5 | WARNING | fixed | helper `spend --allow-none --paid-results`; 10-07 task 2 | an empty usage file passes only with a results file that lists no paid arm as run |
| A4-6 | INFO (fix) | fixed | 10-06 task 1 | the record with its egress lines exists before the commands are printed; the preflight fails otherwise |
| C4-21 | BLOCKER | fixed for the starter; type of task 3 see D4-2 | 10-14 (re-cut inside three tasks) | task 1 is the decision checkpoint for decision 39 with no paid step; OS-14-1 and OS-14-2 are in `auto` task 2 with their estimate lines; OS-14-3 is run by the session in task 3; title, text, criteria, record lines, must_haves and `auto-step` agree |
| C4-22 | WARNING | fixed | 10-12 tasks 1 to 3 (rewritten whole) | no owner action or stop in an `auto` task; no wait for an owner-saved file |
| C4-23 | WARNING | fixed | 10-14 task 3 | no owner-reply wording |
| C4-24 | WARNING | fixed | 10-12, 10-14, 10-17, 10-19 first tasks; sweep of every preflight | every egress line a preflight reads is written by the first task of its plan before the first preflight |
| C4-25 | WARNING | fixed | helper `spend` (`--need`, `--runs-under`, `--steps`); 10-12, 10-14, 10-16, 10-17, 10-19, 10-21 | a run directory without its `query_bytes` line fails; a cost named with `--need` without a line fails; the judge pass is a `provider_report` of an owner-started step |
| C4-26 | WARNING | fixed | G8-10; helper not-run table; 10-12 task 3 | with `leader second run: not run (cap)` step OS-12-3 has no estimate, preflight or usage line, and a usage line for it fails |
| C4-27 | WARNING | fixed | 10-16 tasks 2 and 3; 10-21 task 2; sweep | the preflight and the egress check name the rows of the record line `generation and judging vendor rows` (10-16) and `vendor rows of <arm>` (10-21) |
| C4-28 | INFO (fix) | fixed | 10-12 task 1; index; OWNER-STEPS | `arm.sh` takes `<R, L or E>` |
| C4-29 | INFO (fix) | fixed | 10-16 task 1; every rewritten task | each `<fails_when>` names the commands of its `<automated>` |
| C4-30 | INFO (fix) | fixed | V-11; 10-12, 10-14 | no unsplit provider report is used by these plans any more; each usage line names its step |
| D4-21 | WARNING | fixed | G12-1, G12-3; helper not-run table; 10-15 tasks 1 to 3; 10-18 tasks 1 to 3 | each reading that ends the arm passes the task that writes it and the later tasks, and plan 10-18 closes with `training: not run (no fine-tune data)` |
| D4-22 | WARNING | fixed | 10-18 tasks 1 and 2 | the owner copies to `models/stage1/`, which the verify and the offline gate read |
| D4-23 | WARNING | fixed | 10-15 task 2 (rewritten whole as an owner-started step) | type, title, text and `owner-started` agree; the usage file and the `actual` line are written by the task |
| D4-24 | WARNING | fixed | V-13; G12-3; 10-15 task 2 | OS-15-2 is owner-started under the uncertain branch; the pilot keeps its registered size; a projection above the cap is `pilot: not started (projection above the cap)` |
| D4-25 | WARNING | fixed | V-11; helper `spend`; 10-15 tasks 2 and 3 | generator tokens are read again from the hashed `generate-report.json`; judge calls are a provider report with key label and window; query vectors are the bytes of the copied query files; the plan no longer claims that `embed-queries` counts or refuses anything (it does not) |
| D4-26 | WARNING | fixed | 10-18 task 3; 10-15 task 3 | the verify greps all five zero lines |
| D4-27 | INFO (fix) | fixed | V-12; 10-02, 10-08, 10-10, 10-11, 10-18, 10-22 | no verify runs `git fetch`; the action ends with it; decisions 30, 31 and 33 are checked |
| D4-28 | INFO | reason stated | 10-18 objective | row E-07 exists only after decision 27, so it is recorded in the plan's own record |
| D4-29 | INFO | not changed | 10-15 task 3 | not marked "(fix)"; the A6 to A8 zero lines still stand next to non-zero counts checked by `atleast` |
| F4-1 | BLOCKER | fixed | helper `preflight --decisions`; every paying plan | D-14 caps: decision 12 (10-03, 10-05, 10-06, 10-07); V-11 caps: decision 25 (10-11, 10-12, 10-14, 10-15, 10-16, 10-17, 10-18, 10-19, 10-21); review station: 12, 19, 24, 43, 45 (10-13); the preflight and the first task's verify fail while one is open |
| F4-2 | WARNING | fixed | 10-03, 10-05, 10-12 | no `auto` task waits for the owner; 10-05 is `autonomous: false` because OS-05-2 is a checkpoint |
| F4-3 | WARNING | fixed | OWNER-STEPS Part 6; index tables; plans | the helper reads the two lists; a step in the wrong list fails `auto-step` or `owner-started` |
| F4-4 | WARNING | fixed | V-11; helper `spend` | a provider report line needs its key label and window; the same report or an overlapping window of the same key in another usage file fails |
| F4-5 | WARNING | fixed | V-12; index rules | the plan branch has the fetch, rebase, push, retry rule; `pushed` reads the remote-tracking branch |
| F4-6 | WARNING | fixed | helper `preflight --prior --usage`; 10-03, 10-05, 10-12, 10-14, 10-17, 10-19 | the next step's preflight fails without the earlier step's `actual` line equal to its usage, and requires the owner's start line after an automatic step of $3.00 or more |
| F4-7 | WARNING | fixed | 10-VALIDATION.md; 10-PLAN-INDEX.md | both follow the amended rule |
| F4-8 | INFO (fix) | fixed | helper `step_lists` | List 1 and List 2 are parsed separately |
| F4-9 | INFO | no action | milestone files | declared pending correction |
| F4-10 | INFO (fix) | fixed | 10-PLAN-INDEX.md file ownership; 10-GATES.md line 3 | text only |

## 8. Additions of substance to `10-GATES.md` (also in its Revision 4 note; for the owner)

1. V-11: the spend of an automatic step is proved by quantities the session can read itself; where no file carries the embedding usage, by a computed upper bound in tokens. A bound is larger than the bill (for an ingest about three times), so a check can fail earlier and never later. No cap changed.
2. V-13: OS-05-2 and OS-15-2 are owner-started under the owner's own "uncertain" branch. 16 automatic, 18 owner-started.
3. G16-7: "not shown worse" is computed by the common definitions (doc@10 per query, paired bootstrap, 10,000 resamples, seed 20261128; `shown worse` when the upper bound is below 0). No registered rule for this comparison existed, so the common definitions were reused; the implementation is fixed in the helper.
4. G11-2: a candidate chunk the table no longer holds counts against the served reading.
5. G12-1, G12-3: labels `fine-tune data: not run (pilot failed, G12-3)` and `training: not run (no fine-tune data)`.
6. G6-8: each first-round stratum above 10% needs its own second round; the review key is defined from the build row.
7. G5-2: a register row that does not read `admitted` stops the plan with a recorded line.
8. Labels `review station: not started` (G14) and `pilot: not started (projection above the cap)` (G12-3), so that a step that never started can be told from one that ran.
9. G14: plan 10-13 closes on either "not met" line; a station that ran is still closed and its spend checked.

No cap, seed, metric, keep-rule threshold or arm file changed. The canonical hash of `configs/dev-arms-plan.json` is still `2ba1e16ee41075c0…`.

## 9. Owner decisions and delta items

- Decision 45: recorded as decided (a) on 2026-11-29 (by the owner in the orchestrator session, relayed). No session answered it.
- New owner decisions: none. Decision 41 is still open; answering it with (a) would remove the conflict of section 2.
- `MILESTONE-DELTA.md`: four generic capabilities added (31 usage in the report of every paid command-line stage; 32 usage of a chat request in a record; 33 named read-only audit queries; 34 a report-first command for the admin-route writes of tenant data). The pending correction on decision 45 now says it is decided and changes no total.

## 10. Files changed

- `checks/phase10_checks.py` (44 commands; new: `register`, `sql`, `run-usage`, `index-state`, `expert-grant`, `public-kind`; changed: `preflight`, `spend`, `auto-step`, `owner-started`, `review-route`, `real-freeze`, `term-review`, `attributes`, `profile-served`, `verdict`, `decisions`).
- `10-GATES.md` (Revision 4 note; V-11, V-12, V-13 restated; sentences added to G2-1, G2-2, G5-2, G5-10, G6-8, G6-11, G8-3, G8-5, G8-10, G8-13, G9-2, G10-4, G11-2, G12-1, G12-3, G13-6, G14-2, the G14 paragraph, G16-7, G16-8).
- Plans 10-01, 10-02, 10-03, 10-04, 10-05, 10-06, 10-07, 10-08, 10-09, 10-10, 10-11, 10-12, 10-13, 10-14, 10-15, 10-16, 10-17, 10-18, 10-19, 10-21, 10-22, 10-23 (10-20 unchanged).
- `10-PLAN-INDEX.md`, `10-VALIDATION.md`, `MILESTONE-DELTA.md`, `.planning/research/legal/OWNER-STEPS.md`, this ledger.

## 11. Self-check results

- `python3 -I <scratchpad>/probe.py`: `ISSUES 0` (23 plans, 10 waves, 135 threat ids unique, every requirement covered, 44 helper commands defined and all 44 used by a plan).
- The helper parses (2,077 lines); it imports only the standard library (`argparse`, `csv`, `hashlib`, `json`, `os`, `re`, `subprocess`, `sys`; the scorecard commands import the repository's own contracts inside their functions); `subprocess` runs local read-only `git` commands only (`diff`, `log`, `merge-base`, `rev-parse`, `show`, `status`); it opens no network connection and writes no file.
- Every helper invocation of the plans and of OWNER-STEPS was parsed with the helper's own argument parser: 294 invocations, 288 accepted. The 6 rejected are not calls: prose mentions with a placeholder or an ellipsis (10-04 `preflight --step <id>`; 10-16 `run --registered`; 10-17 `terms --sha-record`; 10-19 `sql ... --batch <n>`; OWNER-STEPS `preflight ... `) and one verify whose label is built by a nested command substitution that the test's splitter cannot read (10-17 task 1; it passes `bash -n`).
- `bash -n` over all 69 `<automated>` blocks: 0 failures.
- `gsd-tools verify.plan-structure` and `frontmatter.validate --schema plan`: valid for all 23 plans; 2 warnings, both present before this revision (a `git show ... | grep` pipeline in 10-02 and 10-18, each behind a `git cat-file -e` of the same file).
- Decision coverage (`check.decision-coverage-plan`): passed, 63 of 63 decisions covered.
- `git diff --stat 495a5a30 -- <phase dir>/configs`: empty.
- Paths: every changed file is under the phase directory or `.planning/research/legal/`; nothing else is modified.
- Wording sweep over all tasks. Owner wording in `auto` tasks ("the owner runs", "started by the owner", "Reply", "print the commands", "the owner saved", "the owner's commands", "the owner repeats", "replying 'done'", "owner-started step"): 0 hits. "started by the session" in checkpoint tasks: 8 hits, all in the four tasks of the conflict (10-14 task 3; 10-17 tasks 1 to 3), where the record line and one criterion name the automatic step that the session runs after the owner's decision-41 part.
- Fixture self-test of the helper (`<scratchpad>/p10-selftest/runall.sh`): 164, 22, 71 and 146 cases, 0 unexpected. New or changed cases cover: the two lists; `preflight` with `--prior` and `--usage`; every computed basis with a pass and a fail input; provider reports (missing key label or window, a report counted twice, overlapping windows); `--need`; `--allow-none --paid-results`; each registered not-run reading, including the two-line ones and their run-after-start counterparts; the five-line log entry of the review station; `term-review`, `attributes --manifest`, `profile-served --query-dir`, `index-state`, `expert-grant`, `register`, `public-kind` and `verdict`.
- Not checked by a run: nothing in this revision was executed against a provider, a database or the site; the plans' commands are checked for syntax and for the helper's interface only.
