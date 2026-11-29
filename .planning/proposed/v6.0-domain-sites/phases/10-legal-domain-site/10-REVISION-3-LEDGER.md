# Phase 10, revision 3: ledger

Planner run of 2026-11-29 on branch `plan/legal-phase10-v2`, starting from HEAD `495a5a30` (revision 2). Input: `10-PLAN-CHECK-V2-ITER3-ISSUES.md` (2 blockers, 23 warnings, info items), three mid-run relays from the orchestrator (two naming sweeps, the owner's amendment of rule V-13). Documents only: no product path, no eval run, no network call, no git write. Nothing has run, so rules and the check helper could still change; no cap, seed, metric, keep-rule threshold or arm file changed and `configs/` is untouched.

Status words: `fixed`, `checker claim confirmed` (the code was read before the fix), `not fixed: reason`. No row reads `pending`.

## Code claims verified before fixing

| Claim | Evidence read |
|-------|---------------|
| C3-1: an imported question has no passage; the panel's only route to one is the search, which embeds | `src/lib/rag/monitor/questions-import.ts:235` (enqueue with source `historical`, no candidate), `scripts/config-ui/rag-panels/review-labelling.js` (`runSearch` posts to `/search`), `src/app/api/rag/review/items/[id]/search/route.ts`, `src/lib/rag/feedback-loop/review-search.ts:48` (`runRetrieval`, profile `chat`), `eval/src/rag_eval/review_queue.py:486-496` (`_quote_problem`), `src/lib/rag/embeddings/openai-client.ts:34-36` (key per host). The search logs `[Review] search { expert, item, count }` (`review-search.ts:90`) |
| D3-1: no field of the trace names the chunking profile served | `rag-sidecar/src/rag_sidecar/contracts/eval_run.py` (`TraceCandidate`, `TraceKeptChunk`, `TraceRetrievalVersions`: no profile), `supabase/migrations/0930_access_retrieval_functions.sql:239-243` (a document without a chunk in the requested profile is answered from `legacy` chunks), `src/lib/rag/v2/overrides.ts:62-71` and `result.ts:164` (the retrieval configuration hash covers the active profiles with the request override on top). Result: registered as not provable from the trace; generic capability 28 |
| D3-2: `create` writes a shared table | `supabase/migrations/0406_chunking_profiles.sql`; status output format in `src/lib/rag/chunking/cli.ts:188-197`. A new profile's status word is `building` (`cli.ts:217`), not `available` as the hint wrote, so the check tests "listed once and not active" |
| A3-6c: `npm run dev` writes a template environment file | `package.json` (`"dev": "node scripts/init-env.js && next dev"`), `scripts/init-env.js:307-308` |
| E3-4: a schema-3 spec needs `--runs` | `eval/src/rag_eval/phase_compare.py:3071-3077` |
| B3-9: attribute types | `rag-sidecar/src/rag_sidecar/contracts/templated.py:105` |
| Spend sources | answer usage on the trace (`eval_run.py:355`, `src/lib/rag-eval/answer.ts:290`); hosted reranker usage in the stage counts (`src/lib/rag/v2/stages/rank.ts:567-568`); no embedding usage on the trace; the backfill counts tokens itself (`src/lib/rag/ingest/backfill/orchestrate.ts`); the fine-tune meter charges response usage (`eval/src/rag_eval/finetune/budget.py`) |

No checker claim was found wrong.

## Slice A (10-01 to 10-07)

| Id | Status | Where | How the property can now fail |
|----|--------|-------|-------------------------------|
| A3-1 | fixed, as a sweep (sweep 1) | new helper command `preflight`; first command of every step in 10-06 T1 and every other plan; `owner-started --preflight-dir` or `auto-step` in each verify; the drivers refuse to start without the saved output | the verify exits 1 when the saved preflight output is missing, did not end `ok preflight`, belongs to another step or names a commit without the gates; `preflight` itself exits 1 on an unregistered gates file, an open decision, a wrong or missing egress line, a must-allow row that is not allowed, an uncommitted price file |
| A3-2 | fixed | G3-5; 10-06 T1 (`draft-checked.jsonl`, `draft file sha256`), T2 and T3 (`golden-review --draft`, `golden-freeze --draft`) | fewer than 150 marks carry the key of an item of the recorded draft; the draft file is not the recorded one; a frozen `pt`, `n2` or `n3` item without the reviewer's approval |
| A3-3 | fixed | 10-06 T1 (driver appends provider-reported usage), T3 (`spend --cap 15.00 --prices --head`, `G3-6: PASS` required; the action stops the freeze above the cap) | no usage line, a spend above $15.00, a record line that differs, a model without a committed price line |
| A3-4 | fixed | G5-8 and G5-9 restated; 10-02 T2 (the saved draw), T4 (`tiers`); 10-03 T2 (`exp1-subset`, `G5-9: PASS`) | `tiers` exits 1 when the `G5-8` line does not follow the manifest, the marks, the lists and the draw (a recorded FAIL passes the check and stops 10-03); `exp1-subset` exits 1 on a group that is not TRAIN or is marked |
| A3-5 | fixed | G4-7; 10-07 T2 (`ranks.jsonl`), T3 (order stated, `misses.jsonl`, `miss-causes`) | a cause that differs from the registered order, a miss left out, counts that do not add up, a capability line that does not follow G4-8 |
| A3-6 (a) | fixed | `spend`: every usage line maps through the price file to a vendor row that the record must show as `allowed`; the register row must name the provider | a usage line of a row recorded `not allowed` exits 1 |
| A3-6 (b) | fixed | 10-07 T1 no longer writes a starting commit; exp2 and exp3 each write their own; T2 passes both | a script that wrote none, or one from a checkout without the gates |
| A3-6 (c) | fixed | 10-05 T1 (`stack.sh` uses `npx next dev` and refuses to start beside a `.env*` file), T2 verify (`env files in the checkout: 0`) | the line is missing |

## Slice B (10-08 to 10-11, 10-22)

| Id | Status | Where | How the property can now fail |
|----|--------|-------|-------------------------------|
| B3-1 | fixed, and as a sweep | G5-10; 10-11 T1 and the revision-3 paragraph of every paying plan: the line `arms of <row id>: not run (owner decision 32)` is written with the `not allowed` line, before the check | the egress check exits 1 only when that line is missing; with it the registered outcome passes (fixture: both directions) |
| B3-2 | fixed, and as sweep 5 | 10-11 T2 (`run-head-full.txt`; `pushed` and `spend` take both heads); V-12 | the full run wrote no starting commit or started without the gates |
| B3-3 | fixed | 10-08 T2 (fixed label, `public-ids --moved-record`), 10-11 T1 (`public-ids --moved-record` on the list from the ops branch) | a typed count that differs from the entries the list moved from dev to test |
| B3-4 | fixed for every caller of `spend` | `spend` reads prices from the plan's price file as it stood in the starting commit of each run (`--prices`, `--head`); a price in a usage line is refused when it differs; a price of zero is refused | no price line, a price that was not in the file at the starting commit, no starting commit given |
| B3-5 | fixed | G6-8; `terms --review-record`; 10-22 T1 | `not importable` passes with an empty table and no file of source 3; fails when the table approves a row or a source-3 file exists |
| B3-6 | fixed | G6-10; 10-22 T2 (`dry run files: 0 (G6-8 not met)` or `(no importable source)`) | the branch line is missing, or it stands beside a source that reads `importable` |
| B3-7 | fixed | G6-8; new command `term-review` (pack with keys, strata and rounds; rates computed; reading per source derived) | an unmarked sampled row, a sample below its registered size, a reading that does not follow the marks, a pack that is not the recorded file |
| B3-8 | fixed | new command `attributes` (imports `AttributeDefinition`, `AttributeImportRow`); 10-10 T1 | a row or definition that breaks the contract, a key outside the schema, a record line that differs |
| B3-9 | fixed (info) | 10-10 T1 names the type of every key | `attributes` fails on a type the contract does not have |

## Slice C (10-12, 10-13, 10-14, 10-16)

| Id | Status | Where | How the property can now fail |
|----|--------|-------|-------------------------------|
| C3-1 | fixed (blocker); new owner decision 45 | G14-2, V-7, V-11; 10-13 T1 to T3; OWNER-STEPS step 10 and Part 6 (OS-13-1); new command `review-route`; `real-freeze` reads the check item's key | `review-route` exits 1 when the station's log line shows no passage or is missing; T1 fails without the preflight, the egress lines of E-01 and E-02, decision 45 answered (a) or (b), the owner's-computer line; `real-freeze` fails when the check item was promoted |
| C3-2 | fixed | G14-2 (c), V-11; 10-13 T2 (`spend` from the provider's report for the station's key; with answer (a) the shared $3.00 ceiling) | no usage line, a spend above $0.50, a sum with the baseline spend above $3.00, a missing question-file hash |
| C3-3 | fixed | G14-2 (d); 10-13 T1 and T2; threat rows T-10-110 to T-10-112 | the lines `review station: the owner's own computer` or `station closed: env file removed, station key deleted` are missing (owner's statements; see limits) |
| C3-4 | none needed | | |
| C-6 note | fixed | G13-3; new command `prompt-subset`; 10-16 T1 | a subset that is not 100 items with 25 no-answer items and has no cut line, or lost the share |

## Slice D (10-15, 10-17, 10-18, 10-19)

| Id | Status | Where | How the property can now fail |
|----|--------|-------|-------------------------------|
| D3-1 | fixed (blocker); checker claim confirmed, no trace field exists | G8-3, G11-2; new command `profile-served`; 10-19 T1 (read query over every candidate chunk id, `--config-differs-from` on the structure run); MILESTONE-DELTA capability 28 | the reading is `kept` or `not kept` although a candidate of any trace belongs to another profile or the configuration hash equals the base's; or the reading is not-servable although every candidate belongs to `rules-768`; a candidate missing from the saved query |
| D3-2 | fixed | G11-2; new command `chunking-status`; 10-19 T1 (two saved status outputs) | another active profile after `create`, the candidate not listed once as not active |
| D3-3 | none needed | | |

## Slice E (10-20, 10-21, 10-23)

| Id | Status | Where | How the property can now fail |
|----|--------|-------|-------------------------------|
| E3-1 | fixed | G16-7; `verdict` reads `public kind runs` from the commit that closed the run part of plan 10-21 | `not shown worse` beside a committed not-run state; a runs line edited afterwards; a scored kind without a ranking in the manifest |
| E3-2 | fixed | G16-8; `scorecard-runs`; 10-21 T2 point (1) | a ledger line for an arm recorded `not run (owner decision 32)` or `(cap)`; `owner decision 32` without a row recorded as not allowed; a run arm without its line |
| E3-3 | fixed | `verdict` hashes `MANIFEST.sha256` against the committed line and every listed file against its line; 10-21 T3 fixes the manifest's form | a report that differs from its line, a manifest that is not the committed one, a real-set report that is not listed |
| E3-4 | fixed (info) | 10-23 T1 names `--runs` and `--out` | |
| E3-5 | noted (info) | MILESTONE-DELTA, "Pending corrections to milestone files" | milestone file not edited, as ordered |

## Slice F (cross-plan)

| Id | Status | Where | How the property can now fail |
|----|--------|-------|-------------------------------|
| F3-1 | fixed | 10-10 T3, 10-11 T3, 10-22 T2: `git fetch` and `git cat-file -e origin/ops/orchestrator-briefs:eval-legal/<file>` | the file is not on the branch |
| F3-2 | fixed | 10-10 is `autonomous: false`; 10-10 T2 and 10-22 T2 are `checkpoint:human-action` (owner go for the operator sign-in, or the owner's own calls under decision 41 (b)); 10-13 T2 holds the owner-run promotion of (b) | the record does not say who made the calls |
| F3-3 | fixed | G6-10; 10-22 T2 (new start line before the repeat; `dry runs: not completed (deployment changed twice)`) | last start and end ids differ; the not-completed line |
| F3-4 | fixed | G10-4; 10-17 T1 to T3 pass on the registered not-run branch; index wave note; 10-22 T2 | the not-run line beside a source that reads `importable` |

## Sweeps over all 23 plans

1. **Pre-send checks before the first paid command (A3-1).** One mechanism for all 34 steps: `preflight` as the first command, its output saved, read by the verify. Found beyond 10-06: every plan whose first task is a checkpoint ran its checks only in the session's pre-stop part and in the verify (10-11, 10-12, 10-14 to 10-19, 10-21); plans 10-12, 10-17 and 10-19 wrote no egress line for the embedding rows they send questions to. All now do.
2. **Spend (A3-3, B3-4, A3-6a).** Before: `spend` in 4 plans, a typed line elsewhere. Now 20 `spend` calls cover every cap: 10-03, 10-05, 10-06, 10-07 (2), 10-11, 10-12, 10-13 (2 branches), 10-14 (2), 10-15 (3), 10-16, 10-17, 10-18, 10-19, 10-21 (2). Each paying plan has a price file `prices-10-NN.md` in `files_modified`. Usage kinds: `response` and `provider_report`; application runs are recomputed from their traces.
3. **Registered readings can be recorded and pass (B3-1, B3-5, B3-6, E3-2, F3-3, F3-4).** Walked: G5-8 FAIL (passes `tiers`, stops 10-03), a vendor not allowed (all paying plans), source 3 not importable, no reviewer, no importable source (10-22 and 10-17 close; 10-17's first import is the lowest importable source, where the verify assumed source 1), structure not servable, scorecard arms not run, a repeated dry run. Decision 41 (b) had no stated effect in 10-13; it has now.
4. **Readings backed by a check that can fail (A3-4, A3-5, B3-3, B3-7, B3-8, D3-1, D3-2, E3-1, E3-3).** Ten new commands; see the rows above.
5. **Each run records its own starting commit (B3-2, A3-6b).** 10-03 (questions, arms), 10-06 (draft, spot check), 10-07 (exp2, exp3), 10-11 (pilot, full run), 10-21 (public-test probe); harness runs by `run.json`; tool steps by the preflight line. `pushed --run-head` reads all three forms.
6. **Pushes and owner-performed branches (F3-1, F3-2).** All six pushing plans verify their file on the ops branch. Owner-performed branches are in checkpoints: 10-10 T2, 10-22 T2, 10-13 T2; 10-14, 10-17 and 10-19 make their admin-route imports inside checkpoint tasks.

## Rule V-13 as amended (relay of about 13:55Z)

Source: the orchestrator's relay of an amendment the owner made in the orchestrator session. It is recorded in `10-GATES.md` (V-13, "Revision 3 amendment") with that provenance and the words "to be confirmed when the owner approves the plan set". The planning session did not hear the owner.

- A step estimated under $3.00 is automatic: estimate lines in the price file before the run (`estimate <step id> <provider> <model> <unit>: <count>`, `estimate total <step id>: $<amount>`), the preflight, the run by the session, `actual <step id>: $<amount>` afterwards. New command `auto-step`.
- $3.00 or more, or uncertain: owner-started, as before. A binding estimate of $3.00 or more on a step planned as automatic starts nothing.
- Registered for an automatic step that cost $3.00 or more: the run stands inside its cap, the line `auto step over estimate <step id>: $<amount>` is required, the orchestrator is told, every later paid step of the plan is owner-started.
- Owner-started whatever the cost: deployments, the consent grant, steps on the owner's own account or computer.

Task types after the amendment, over 69 tasks: 36 `auto`, 24 `checkpoint:human-action`, 8 `checkpoint:human-verify`, 1 `checkpoint:decision`. Converted to `auto`: 10-03 T2 and T3, 10-05 T2 and T3, 10-11 T1, 10-12 T1 to T3, 10-14 T3, 10-15 T2, 10-19 T2 and T3. Autonomous again: 10-03, 10-05, 10-12. Automatic steps inside tasks that stay checkpoints for another reason: OS-14-1 (decision 39), OS-14-2, OS-17-1 to OS-17-3, OS-19-1 (admin-route imports, decision 41).

| Step | Kind | Planning estimate and arithmetic |
|------|------|----------------------------------|
| OS-03-1 | automatic | $0.20: 150 questions at about $0.0013 each (EMBEDDING-EVAL.md) |
| OS-03-2 | automatic | $0.59: 2.1 M tokens x ($0.02 + $0.01 + $0.12 + $0.12 + $0.01) per 1 M |
| OS-04-1 | owner-started | deployment; no metered spend |
| OS-04-2 | owner-started | under $0.01; the owner's own sign-in |
| OS-05-1 | automatic | at most $0.40: at most 20 M corpus tokens x $0.02 per 1 M; the dry-run projection binds |
| OS-05-2 | automatic | $0.13: 10 question embeddings + 5 answers x about $0.026 |
| OS-06-1 | owner-started | about $12: 690 items x about $0.0165 + 60 reads x about $0.012 |
| OS-07-1 | owner-started | exp2 about $2.60; exp3 uncertain (two reranker prices not recorded) |
| OS-11-1 | automatic | at most $0.08: 500 documents x at most 8,192 tokens x $0.02 per 1 M |
| OS-11-2 | owner-started | uncertain, up to the $6.00 cap |
| OS-12-1 | automatic | under $0.01: 40 questions x about 40 tokens x $0.02 per 1 M |
| OS-12-2 | automatic | about $0.61: 2 hosted-rerank runs x 300 questions x 20,000 tokens x $0.05 per 1 M, plus embeddings |
| OS-12-3 | automatic | at most $0.30: one such run |
| OS-13-1 | owner-started | under $0.05: 160 items x at most 30 searches x at most 500 tokens x $0.02 per 1 M; the owner's computer |
| OS-14-1 | automatic | at most $0.40, as OS-05-1; after decision 39 |
| OS-14-2 | automatic | at most $0.31 |
| OS-14-3 | automatic | at most $0.61 |
| OS-15-1 | owner-started | no spend; the consent grant |
| OS-15-2 | automatic | about $1.20: 300 chunks x about $0.004; the dry-run projection binds |
| OS-15-3 | owner-started | about $20: 5,000 chunks x about $0.004 |
| OS-16-1 | owner-started | about $5.20: 200 cited answers x about $0.026 |
| OS-16-2 | owner-started | about $6 to $12: 200 judged answers x $0.03 to $0.06 |
| OS-17-1 | automatic | at most $0.31 |
| OS-17-2 | automatic | at most $1.20: up to four runs x $0.30 |
| OS-17-3 | automatic | at most $0.60 |
| OS-18-1 | owner-started | about $3.56: about 4 hours x $0.89; the owner's host account |
| OS-19-1 | automatic | at most $1.00: rechunk $0.40 + two runs x $0.30 |
| OS-19-2 | automatic | at most $0.60 |
| OS-19-3 | automatic | about $0.01 |
| OS-21-1 to OS-21-3 | owner-started | deployments; about $8 to $12 each for answers and judging |
| OS-21-4 | owner-started | uncertain, up to the $4.00 cap |
| OS-21-5 | owner-started | deployment (restore) |

18 automatic, 16 owner-started. The prices behind the estimates: the embedding price is in `config/rag/price-table.json`; the reranker, answer and judge figures are those of 10-RESEARCH.md Finding 2.8, which marks the answer-model price as assumed. They classify steps; the binding estimate is written at execution from the day's price lines.

## Naming sweep

Two relays (about 13:40Z and 13:45Z). Wording only.

- The Supabase project `fsgaeysipkukqoocgzbx` and its deployment are the medical site: "eval databases" in OWNER-STEPS step 2 and 10-01 line 36 now names the medical database and Legal's pre-launch database; "the two eval sites" in decision 13 now reads the medical site and Legal's pre-launch site. "The eval site" where it means Legal's own pre-launch site is kept (D-00).
- `myrag-staging`: four places in OWNER-STEPS and one each in 10-CONTEXT.md and 10-RESEARCH.md now say it does not exist yet.
- The legal Vercel project is `rag-leg`: replaced in 10-01, 10-04, 10-13, 10-21, 10-22, the index, MILESTONE-DELTA, 10-RESEARCH.md, 10-CONTEXT.md (D-00 and D-05) and OWNER-STEPS (8 places; the Vercel host in step 4 is given as `rag-leg.vercel.app` or the host the Domains page shows). D-01 keeps its text and has the amendment line under it. The Supabase name `myrag-legal` is unchanged.
- The medical Vercel project is `rag-med`: 4 places in OWNER-STEPS, with "formerly `myrag-medical-eval`" once. No file names a finance project.
- Not rewritten, as historical records: `10-PLAN-CHECK-V2-ITER2-ISSUES.md`, `.continue-here.md`; also left: `10-PLAN-CHECK-V2-ITER3-ISSUES.md`, `10-PLAN-CHECK.md`, `10-REVISION-2-LEDGER.md`, `10-DISCUSSION-LOG.md`, `HANDOFF.json` (none of the last five carries an old name).
- `configs/` and `checks/` carry neither old name. No verify grep matches a project or deployment name (one matches the public address, which did not change).
- Milestone files and `.planning/OWNER-LIVE-RUNBOOK.md` still carry the former names; noted in MILESTONE-DELTA, not edited.

## New owner decision and delta items

- Decision 45 (OWNER-STEPS Part 3; asked by plan 10-01, blocks plan 10-13): which approved amount pays for the review-station searches, cap $0.50. (a) the unspent part of the $3.00 baseline-ingest cap, no total changes; (b) a new cap, total $142.00; (c) no paid search, G14 not met. Recommended (a). No session answers it.
- MILESTONE-DELTA capabilities 27 to 30 (provider usage of every paid stage on the trace; served chunking profile on the trace; a review search without a paid call or with its own budget; evidence for imported questions) and the list of pending corrections to milestone files.

## Self-check results

Run on the working tree after the last edit.

- Structure probe (`scratchpad/probe.py`): `ISSUES 0`; 23 plans, 10 waves, 135 threat ids (T-10-110 to T-10-112 new), 38 helper commands defined, none unused.
- Helper: compiles; every one of the 216 helper calls in the plans' `<automated>` lines names an existing command and only existing flags (checked by script against each command's `--help`). Every `<automated>` line passes `bash -n`.
- Helper self-test on synthetic fixtures (scratch repository with a local bare remote): 282 cases, 0 unexpected (164 in part 1, 22 in part 2 with the repository's contracts, 96 in part 3). Every command added or changed in revision 3 has passing and failing inputs, the registered not-run branches included: a vendor not allowed with its not-run line, G5-8 recorded as FAIL, source 3 not importable, no reviewer, structure not servable, an arm not run for a vendor decision or the cap, an estimate of $3.00 or more with and without the owner's yes, an over-estimate flag and the step after it.
- Not exercised: the passing path of `scorecard-runs` for a scored run (it needs an `EvalReport` on population `real`; unchanged from revision 2).
- `gsd-tools verify.plan-structure` and `frontmatter.validate --schema plan`: valid for all 23 plans.
- Decision coverage: 63 of 63.
- `git diff 495a5a30 -- configs`: empty. Plan hash `2ba1e16ee41075c0...` stands.
- Step ids: the same 34 in the plans' verifies, the index and OWNER-STEPS Part 6. The index's autonomous column agrees with every plan.
- Paths changed: only files under the phase directory and under `.planning/research/legal/`.

## Limits and open points

- The amended rule V-13 and the two renames rest on the orchestrator's relays. They are marked as such where they are recorded.
- The 12 tasks converted to `auto` were rewritten by fixed phrase substitutions (who runs the commands, what follows them); their command lists are unchanged. A full read of those tasks by the checker is warranted.
- The planning estimates use an assumed answer-model price and two reranker prices that are not recorded; no vendor page was read (no network call). OS-07-1 is owner-started for that reason.
- Provider usage reports: whether a session can fetch one through a provider's usage API was not verified; where it cannot, an `auto` task waits for the owner to save the file.
- Where the review station runs and that its key was deleted are the owner's statements; a file cannot prove them.
- `spend` checks that a register row names the provider by a substring of the row line; the price file must write the provider as the register does.
- `.continue-here.md` and `HANDOFF.json` describe an earlier state and were left as they are.
