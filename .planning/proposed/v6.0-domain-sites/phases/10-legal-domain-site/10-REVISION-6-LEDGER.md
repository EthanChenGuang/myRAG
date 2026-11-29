# Phase 10 v2, revision 6: progress ledger

Plan check iteration 6 (`10-PLAN-CHECK-V2-ITER6-ISSUES.md`: 6 blockers, 27 warnings, 6 info items). Planning documents only: no product path was edited, no evaluation was run, no network call was made and nothing was committed. `configs/` is untouched (`git diff 495a5a30 -- configs` is empty). No cap, seed, metric, keep-rule threshold or arm file changed.

Stop rule of this revision (orchestrator ruling, 2026-11-29): the plan set passes at zero blockers. Revision 5 is otherwise accepted, so only what an issue names was changed, plus what its sweep found.

Status: all 6 blockers closed, each with its sweep (sections 2 to 5). All 27 warnings are fixed by a text or helper change; four of them leave a part that only execution can show, listed in section 7 with the check that catches it. All 6 info items fixed. No REVISION_CONFLICT: the route of F6-1 admits the operator account (section 8). Two defects were found beside the issues and fixed, one is carried (section 6).

Every code claim below was read in the product code before the fix was written; paths are relative to the repository root.

---

## 1. Issues, one row each

| Id | Sev. | Status | What was done, and where |
|----|------|--------|--------------------------|
| E6-1 | B | closed | 10-20: task 1 no longer writes `legal prompt in the candidate` or `legal candidate:`; it writes `legal prompt selected by its gate: yes|no` and `candidate file before the owner's acceptance: written|none`. Task 3 writes `legal prompt in the candidate: yes|no` after the acceptance (`yes` only when the prompt's candidate line ends `accept`, its gate reads `kept` and its vendor rows are allowed). Helper `candidate`: fails when the line is missing or disagrees with `'prompt' in chosen`. Rule G15-1 restated. Sweep of every "in the candidate" line: `proposed, not in the candidate` (rule G15-6, not owner-dependent) stays; the decision-42 sentence of task 2 now names the file before the acceptance; 10-21 task 2 reads the task-3 line only |
| E6-2 | W | fixed | 10-21: task 1 records `decision 46 (10-21): (b) <UTC time>` before the outcome line; tasks 2 and 3 have a verify branch that passes with the outcome line (`stop-answers` reads the answer line) |
| E6-3 | W | fixed | Helper `candidate` compares the leader's name without `.json` on both sides; 10-12 fixes the record form `leader: <arm name>` without the ending |
| C6-11 | W | fixed | 10-13 task 1: the record and the operations file are committed and pushed before the station stop, the owner runs the preflight in a checkout of that commit, and the reply 'station started' carries the preflight's output, which the session saves as `eval/golden/private/legal/preflight/preflight-OS-13-1.txt`. Rule V-12 and OWNER-STEPS step 10 restated |
| C6-12 | W | fixed | Helper `real-freeze --import-outputs --promotion-output`: sums `rejected_pii` of the saved import outputs against the record line, requires `items dropped by the promotion (personal data): 0` and a completed last promotion (`exit: 0`, no refused batch), and checks the `G14-6` line. 10-13 task 3 saves `promote-db-01.txt` with its exit line. Rule G14-6 restated (section 8, second note) |
| C6-13 | W | fixed | 10-13 task 3: the way back from a wait on G14-3, G14-4 or G14-5 is a second window of step OS-13-1 under the same $0.50 (line `station reopened: ...`, usage lines with `key_label` `review station key 2`, spend lines written again as sums); a promotion made again is write run `W-13-90` onward. Rule G14-2 restated. `spend` already accepts two provider-report lines with different keys and windows in one usage file (helper lines 1610-1622) |
| C6-14 | info | fixed | Helper `real-freeze --writable` also requires `split_of(document_id.lower()) == 'dev'` (`eval/src/rag_eval/split.py:79-85`). Rule G14-3 restated |
| D6-21 | B | closed | Helper: `plan_caps(step)` (every `25/` cap of the step's plan) and `cap_refused(step, said)` (the cap the reading names, else any cap of the plan); `not_run` passes the reading. `fine-tune data: not run (cap not approved)` is now accepted for OS-15-1, OS-15-2 and OS-15-3 whichever of the three caps was refused. 10-15 task 1 text, rule G12-1. Sweep: section 3 |
| D6-22 | W | fixed | 10-15 tasks 2 and 3: the owner instructions and resume signals ask for the start time of the first and the end time of the last judged command; OWNER-STEPS OS-15-3 the same. Rule G12-3. The comparison of `window_end` with the reply is carried (section 7) |
| D6-23 | W | fixed | 10-18 task 1: record line `GPU billed amount: $<amount>` (the statement's total, every billed item), checked against $25.00 by the verify; above it `plan 10-18 stopped: GPU billed amount above the cap`. Rule G12-3. The comparison of the line with the statement file is carried (section 7) |
| B6-1 | W | fixed | Helper `term-review`: the line `G6-8` must start with `PASS` exactly when no source reads `not importable`. 10-22 task 1 and rule G6-8 define it; FAIL is a registered reading that closes the task |
| B6-2 | W | fixed | 10-22 task 2 verify: every `build/s<n>*.csv` of an importable source (the candidates list excluded) has `dry-runs/<file name>.dry-run.response.json` |
| B6-3 | W | fixed | 10-10 task 3 and rule G6-11: the rule-set dry run with invalid entries is exit (D) with decision 46 and the `resumed after` line, not a plain wait |
| B6-4 | W | fixed | 10-10 task 3: the dry run's output is saved with its exit line (`rules-dry-run.txt`), its hash recorded; the verify runs `sha` on it and reads `exit: 2`, the `report only` line and no refusal line |
| B6-5 | W | fixed | 10-10 task 3: the dry run is made in a checkout without a `.env*` file and the verify checks it. Remainder of the sweep in section 7 (every CLI of the phase loads `.env.local` when present) |
| B6-6 | W | fixed | 10-09 task 2: `build_terms.py` writes `build/g65-codes.json`; the `G6-5 FAIL` branch needs fewer than 15 codes in it (`json-count`), the main branch 15 to 20, both equal to the record line; the `empty build` branch counts the rows of the build files. Rule G6-5 |
| B6-7 | W | fixed | 10-11 task 1 verify: the branch `(owner decision 32)` also needs `egress` to pass on the record lines and to fail with `--must-allow E-01 E-02`. Rule G5-10 |
| B6-8 | info | fixed | 10-22 task 1 resume signal names 'noted' |
| A6-1 | W | fixed | 10-07 task 2: `exp2.py` and `exp3.py` write `run-head.txt` when they start, before any arm. Rule V-12 |
| A6-2 | W | fixed | 10-05 task 3: each probe member gets one `organization_members` row, the script checks that the member resolves to its own organisation, removes row and member afterwards and logs the ids in `g2-5-members.log`. Rule G2-5 |
| A6-3 | info | fixed | 10-05 task 3 and rule G2-4 name the manifest column `sha256_md` |
| C6-21 | B | closed | The cause was wider than the three switches the issue names (section 8, first note). (1) `env.sh` (10-05 task 1) and `arm.sh` (10-12 task 1) export `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`; helper `run` fails a trace with another mode. (2) 10-14 task 3: the local process and every CLI line of W-14-1 are written out as `source "$S/env.sh" && RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_IDENTIFIER_INDEX=true ...`; the report shows these lines; the attribute apply and `rag:identifiers` run through `logged.sh` and the verify reads their switches (`logged`). Sweep: section 2 |
| C6-22 | W | fixed | 10-14 task 2: on the `G9-3: FAIL` exit after OS-14-2 ran, the task records `site arms spend, plan 10-14` and the verify runs `spend --steps OS-14-2 --runs-under` |
| C6-23 | W | fixed | 10-16: task 2 writes `G13-4: PASS` or `G13-4: FAIL (...)`; with FAIL also `judge pass: not run (identity check failed)` and `legal prompt: not kept`; verify branches in tasks 2 and 3; helper NOT_RUN for OS-16-2. Rules G13-4 and G13-6 |
| C6-24 | info | fixed | 10-12: the three cap-not-approved branches also grep `cap site-arms: not approved (owner decision 25)` |
| D6-11 | B | closed | One write run per terminology source, reported just before its own import: W-17-1, W-17-2, W-17-6 (10-17 tasks 1 and 2). No second go: a report that no longer holds is `write <id>: not made (report superseded by <new id>)` and a new write run (W-17-7 on). The "import wrote nothing" replacement is the next source's own write run in task 1, and task 1's verify takes the source from `first imported source: s<n>`. Helper `owner-go`: two go lines under one id fail; the superseded form. Rule V-15, G10-1. Sweep of the other write runs: section 4 |
| D6-12 | B | closed | 10-19 task 3: every relex and roll-back line carries `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_ATTRIBUTE_HEADER=true`, never `RAG_IDENTIFIER_INDEX`; the dictionary relex carries the stemming switch when stemming was kept; each runs through `logged.sh` and the verify reads its switches and exit code (`logged --need --absent`). Rule G11-4. Sweep: section 2 (section 8, third note, on the one hint not followed) |
| D6-13 | W | fixed | 10-19 task 1: `sql-expect ... --expect rule_sets=1`; the dry run and the apply run through `logged.sh` (`logged --exit 2`, `logged`) |
| D6-14 | W | fixed | 10-17 task 3: the versions route is read after the last write run and saved; new helper command `layer-state` compares the line `final layer` with it. Rule G10-9 |
| D6-15 | W | fixed | 10-19 task 3: `reserve for step OS-19-3: $<amount>` is set aside before any run of OS-19-2; the comparison with the share is made before an arm's relex; a share that cannot cover the probes is `plan 10-19 stopped: the share cannot cover the isolation probes`. Rule G9-7 |
| D6-16 | W | fixed | 10-19 task 3 verify: `dictionary off side` must be the stemming run (stemming kept), else the structure or before-state run (with the `index-state` check after a roll-back), or the fresh run under `dictionary-off/`. Rule G11-5 |
| D6-17 | info | fixed | 10-19: the rule-set commands, the rechunk, the identifier re-index and every relex run through `logged.sh` (output with the error output, last line `exit: <code>`); no `| tee` on them |
| F6-1 | B | closed | The grant is write run W-13-0 of 10-13 task 1: registered read `expert-grant` before, report, the owner's `go W-13-0`, one `POST /api/rag/admin/domain-experts` by the operator account through a local process in multi-tenant mode, the registered read again. The owner grants nothing: OWNER-STEPS step 8 point 2, step 10 point 4 and Part 6 rewritten; V-15's list and carve-out, G14-2 and the index restated. Caller rule read in code first (section 8) |
| F6-2 | W | fixed | Rule V-15 names the one admin-command write that stays the owner's: the consent grant of step OS-15-1 (owner decision 28, rule G12-1; an owner-started step, no write run). OWNER-STEPS Part 6 says so |
| F6-3 | W | fixed | 10-20 task 1 precondition names the closing lines the dependencies write (`owner checkpoint recorded` of 10-07, `fine-tune recorded` of 10-18, and the others by name) |
| F6-4 | W | fixed | Stricter reading chosen. Rule G16-12: after any phase outcome line no paid or live step of any plan starts until the record that carries the outcome line also carries `after outcome: run <plan ids> <UTC time>` naming the step's plan (`after outcome: none <UTC time>` blocks). Helper: `preflight` and `stop-answers --plan` read it. Section 5 |
| F6-5 | W | fixed | Rule V-14: `decision 46 (<plan id>): (a|b) <UTC time>`. Helper `stop-answers`, at the head of the final verify of all 23 plans and inside every preflight. Section 5 |
| F6-6 | W | fixed | G2-1 holds the revision-5 paragraph once |
| F6-7 | info | fixed | 10-13 artifacts table: `promotion run by: <who>` removed; the lines the plan does write are listed |

---

## 2. Command-switch sweep (C6-21, D6-12)

Every CLI command, local process and route call of the plans, against the switch that gates it in product code and every ingestion-side switch its code reads when it rebuilds derived data. "env.sh" means the command begins with `source "$S/env.sh" &&`; since revision 6 that file exports `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant` beside the baseline switches (`RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on`, `RAG_PIPELINE=v2`, the Italian language values, `RAG_PARSER_ALLOW_CLOUD=false`), the URL and the keys. Every CLI of this table also loads `.env.local` when one is present (for example `src/lib/rag/ingest/relex/cli.ts:156`), which rule V-7 excludes.

| # | Command or process | Plan, task | What its code reads (file:line) | On the command line after revision 6 | Check |
|---|---|---|---|---|---|
| 1 | `npm run rag:backfill` (dry run, ranks) and `stack.sh start` | 10-05 T2, 10-14 T2 | `backfillScope` refuses an organisation key unless the mode is multi-tenant (`src/lib/rag/ingest/backfill/cli.ts:170-174`, `src/lib/rag/tenant/backfill-scope.ts:49-55`; default single-tenant, `src/lib/deployment-mode.ts:14-18`) | env.sh (the mode is new) | the ingest checks of G2 and G9-2; `run` on every later run |
| 2 | `arm.sh`, `cold.sh`, `prompt-arm.sh` (`npx next dev` and `run-smoke.mts`) | 10-12, 10-14, 10-16, 10-17, 10-19 | a request resolves to an organisation only in multi-tenant mode (`src/lib/rag/tenant/resolve-chat.ts:43-70`, `membership.ts:12-28`); the arm's own pairs | `arm.sh` exports the arm's `env`, the V-7 constants and the mode (new) | `run`: `effective_config.deployment_mode` (`src/lib/rag-eval/trace.ts:56`) |
| 3 | `rag:lexstats -- enable`, `-- rebuild` | 10-12 T2, 10-14 T2, 10-19 T2 and T3 | URL and service key only | env.sh (10-12: keys fetched into the process) | the `check` of row 4 |
| 4 | `rag:lexstats -- check` | 10-12 T2, `arm.sh` steps 3 and 6, 10-14 T2, 10-17 T1, 10-19 T2 and T3 | `notReady = scoringMode === 'bm25' && state !== 'ready'` (`src/lib/rag/lexical/stats-cli.ts:232`, 382-393): without BM25 scoring in its own process it never fails | `RAG_PIPELINE=v2` (env.sh), `RAG_LEXICAL_SEARCH=true RAG_LEXICAL_SCORING=bm25` on the line (new); inside `arm.sh` from the arm's exported `env` | record line `lexstats check (...)`; `bm25 --lexstats` |
| 5 | `rag:questions-import` | 10-13 T1, T2 | off = exit 0 and nothing imported (`src/lib/rag/monitor/questions-import-cli.ts:98-101`) | `RAG_DOMAIN_EXPERT_REVIEW=true` and the keys in the process (as in revision 5) | `atleast --sum --outputs`, `real-freeze --import-outputs` |
| 6 | local process for `POST /api/rag/admin/domain-experts` | 10-13 T1 (W-13-0, new) | `checkAdmin` only (`src/app/api/rag/admin/domain-experts/route.ts:84`); the tenant key is checked against the mode (`route.ts:52`, `src/lib/rag/feedback-loop/review-access.ts:640-645`); no review switch | URL, keys and the mode | `expert-grant` |
| 7 | local process for the export and mark routes; `rag_eval.review_queue promote-db` | 10-13 T2 (report), T3 | 404 unless `RAG_DOMAIN_EXPERT_REVIEW` (`src/app/api/rag/admin/feedback-loop/export/route.ts:20`); tenant key against the mode (`route.ts:35`); the tool reads `RAG_ADMIN_BEARER` | `RAG_DOMAIN_EXPERT_REVIEW=true` and the mode (new) on the process; the token in the tool's process | `real-freeze` with the saved promotion output |
| 8 | local process for `POST /api/rag/admin/identifier-patterns/test` | 10-10 T2 | `checkAdmin` only (`.../identifier-patterns/test/route.ts:66`); organisation id against the mode | `RAG_IDENTIFIER_INDEX=true` and the mode (new) | 30 saved test answers |
| 9 | `rag:rules -- import --dry-run`, `--apply`; `-- export` | 10-10 T3; 10-19 T1; 10-19 T3 | exit 64 unless `RAG_SECTION_RULES=on` or a boilerplate mode (`src/lib/rag/ingest/rules/cli.ts:97-101`); `backfillScope`; dry run exit 2 with its `report only` line (`rules/transfer.ts:279`) | 10-10: the mode, `RAG_SECTION_RULES=on RAG_INGEST_PIPELINE=unified`, output saved with its exit line; 10-19: env.sh, `RAG_SECTION_RULES=on RAG_DOC_ATTRIBUTES=true RAG_ATTRIBUTE_HEADER=true RAG_INGEST_PIPELINE=unified`, through `logged.sh` | 10-10: `sha` and the exit line; 10-19: `logged --exit 2`, `logged`, `sql-expect rule_sets=1` |
| 10 | local process for `PUT /api/rag/admin/attribute-schema` and the pattern route | 10-14 T3 (W-14-1) | 404 unless `docAttributesEnabled()` (`.../attribute-schema/route.ts:39,52,72`) = unified pipeline and `RAG_DOC_ATTRIBUTES=true` (`src/lib/rag/ingest/attributes/schema.ts:62`, `src/lib/rag/ingest/config.ts:195-233`) | env.sh, `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_IDENTIFIER_INDEX=true` (new: before, "the identifier switches") | `sql-expect attribute_definitions=11` |
| 11 | `rag:attributes -- --import ... --dry-run`, `--apply` | 10-14 T3 | exit 64 unless `docAttributesEnabled()` (`src/lib/rag/ingest/attributes/cli.ts:87-90`); `backfillScope`; the identifier feed after an apply needs `RAG_IDENTIFIER_INDEX=true` (`attributes/identifier-feed.ts:122-126, 221`: without it the feed reports `feed_off` and writes nothing) | the three switches and env.sh, through `logged.sh` (new: before, no environment) | `logged --need` (four pairs) |
| 12 | `rag:identifiers` | 10-14 T3; 10-19 T2 | runs with any switches (`src/lib/rag/identifiers/cli.ts:32-35`) and merges attribute identifiers only when `docAttributesEnabled()` (`attributes/identifier-feed.ts:98`), without an error otherwise; `backfillScope` | the three switches and env.sh, through `logged.sh` | `logged --need RAG_DOC_ATTRIBUTES=true --need RAG_INGEST_PIPELINE=unified --need` the mode |
| 13 | local process for `PUT /api/rag/admin/attribute-header` | 10-19 T1 (W-19-1) | 404 unless `attributeHeaderEnabled()` (`.../attribute-header/route.ts:44,69,91`) | env.sh and the four structure switches, written as one command | `sql-expect header_templates=1` |
| 14 | `rag:chunking -- status`, `-- create` | 10-19 T1 | service key (`src/lib/rag/chunking/cli.ts:164-165`); a warning only when the pipeline is not v2 (`:174-175`) | env.sh (new: before, "the legal keys in the process") | `chunking-status` |
| 15 | `rag:rechunk` (two dry runs, the run, a resume) | 10-19 T2 | `attributeHeader`, `pageBoilerplate`, `sectionRules`, `languageAwareIngest`, `tableHeaderRepeat` (`src/lib/rag/ingest/rechunk/run.ts:315, 387-392, 485-487`); `backfillScope` (`:549`); new children get the default lexical options | env.sh and the four structure switches (the plain dry run without them), through `logged.sh` | `rechunk-cut` |
| 16 | `rag:relex` (stemming on, stemming rolled back, dictionary on, dictionary rolled back) | 10-19 T3 | `currentIngestConfig().attributeHeader` and `.tableRowSerialization` (`src/lib/rag/ingest/relex/cli.ts:95-96`): the header is in the lexical text only when on (`relex/run.ts:170-206`), and only for a chunk whose header stamp equals its document's (`attributes/header.ts:374-400`); the lexical switches (`src/lib/rag/config.ts:1256-1257, 1280-1327`: version 2, plus 1 dictionary, plus 2 stemming); identifier-pattern tokens when `RAG_IDENTIFIER_INDEX` (`src/lib/rag/lexical/options.ts:33-34`, `lexical/resolve-options.ts:140-176`); `backfillScope`, and a refused scope gives no lexical options and no error (`relex/run.ts:462-505`) | env.sh, `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_ATTRIBUTE_HEADER=true` on every line (new), the lexical switches of the state it builds, never `RAG_IDENTIFIER_INDEX`, through `logged.sh` | `logged --need --absent` per relex; `run --trace-lexical-version` |
| 17 | local process for the terminology import, export and versions routes | 10-17 T1 to T3 | `checkAdmin` (`.../terminology/import/route.ts:12`); rows are validated against the enabled languages (`src/lib/rag/terminology/admin.ts:163-166, 473, 556`), so without the supported language every row is an issue; organisation id against the mode | env.sh (languages, mode) and `RAG_TERMINOLOGY=true` (new: before, URL, keys and that one switch) | `json-count` on the apply answers, `layer-state` |
| 18 | terminology dry runs and previews on the deployed site | 10-22 T2 | as row 17, with the site's own variables (OWNER-STEPS Part 2: languages and mode) | nothing set by a session | `json-count` |
| 19 | `rag_eval.finetune export` | 10-15 T1 | refuses unless `RAG_FINETUNE=on`; reads the URL and the service key (`eval/src/rag_eval/finetune/export.py:89, 490-491, 503-504`) | env.sh and `RAG_FINETUNE=on` (new) | `train-only` |
| 20 | `rag:finetune -- export-vectors`, `-- embed-queries` | 10-15 T1, T3 | `RAG_FINETUNE=on` and the admin client (`src/lib/rag/finetune/cli.ts:55-56, 76-78`) | env.sh and `RAG_FINETUNE=on` | `spend`, `atleast` |
| 21 | `rag:embedding -- ft-consent grant` (the owner) | 10-15 T1 | refuses while `RAG_FINETUNE` is off (`src/lib/rag/embeddings/cli.ts:321-332`) | env.sh and `RAG_FINETUNE=on` (as in revision 5) | `ft-consent list` |
| 22 | `rag_eval.finetune generate`, `filter`, `mine`, `kit`, `evaluate`, `train` | 10-15, 10-18 | no product switch: only `export` reads `RAG_FINETUNE` under `eval/src/rag_eval/finetune/` | `--config` | their report files |
| 23 | `rag_eval.judge.run` | 10-16, 10-21 | `RAG_EVAL_OPENAI_VIA` | on the line (as in revision 5) | `spend --need` |
| 24 | the review station (`npm run dev`, `npm run config`; the owner) | 10-13 | the station's `.env.local`: mode, languages, review switch, v2 and the embedding settings | OWNER-STEPS step 10 point 2 (unchanged) | `review-route` |
| 25 | runs on the deployed site | 10-21 | the site's variables, the mode among them (decision 13) | set by the deployment step | `run`, `scorecard-runs` |

Result: the mode was missing from every local process and CLI of the phase (rows 1, 2, 6 to 17, 19, 20); rows 4, 10, 11, 12, 16 and 17 missed a switch their code reads. All are on the command lines now, and rows 9, 11, 12, 15 and 16 put their switches and exit code on file.

---

## 3. Cap-refusal sweep (D6-21)

Every step a verify calls (`owner-started`, `auto-step`, `spend --steps`), against every cap whose refusal its plan can record. Computed with the helper itself (`not_run`), once with the cap refused in the README and once with every cap approved.

| Plan | Reading | Cap refused | Step | Accepted with the refusal | Refused when every cap is approved |
|---|---|---|---|---|---|
| 10-11 | `public-dev probes: not run (cap not approved)` | public-dev | OS-11-1, OS-11-2 | yes | yes |
| 10-12 | `legal scorecard: not built (cap not approved, owner decision 25: site-arms)` | site-arms | OS-12-1, OS-12-2, OS-12-3 | yes | yes |
| 10-14 | `legal scorecard: not built (cap not approved, owner decision 25: index-l)` | index-l | OS-14-1, OS-14-2, OS-14-3 | yes | yes |
| 10-15 | `fine-tune data: not run (cap not approved)` | ft-pilot | OS-15-1, OS-15-2, OS-15-3 | yes (OS-15-1 and OS-15-3 new) | yes |
| 10-15 | the same | ft-stage1 | OS-15-1, OS-15-2, OS-15-3 | yes (OS-15-1 and OS-15-2 new) | yes |
| 10-15 | the same | query-vectors | OS-15-1, OS-15-2, OS-15-3 | yes (OS-15-1 and OS-15-2 new) | yes |
| 10-16 | `prompt arm: not run (cap not approved)` | prompt | OS-16-1, OS-16-2 | yes | yes |
| 10-17 | `terminology arms: not run (cap not approved)` | terminology | OS-17-1, OS-17-2, OS-17-3 | yes | yes |
| 10-18 | `training: not run (cap not approved)` | gpu | OS-18-1 | yes | yes |

23 pairs of step and cap, none unexpected. Plans 10-19 and 10-21 record no such reading: 10-19 runs only with `site-arms` approved (else plan 10-12 has ended the phase and 10-19 closes with `no organisation L`), and in 10-21 a cap that is not approved gives the readings `read <arm>.real: not run (cap)` and `public kind runs: not run (cap)`, which the table of the helper accepts without a cap test. The verify of the writing task was read for each row: every branch that passes with the reading comes before, or does not depend on, a check that needs a file the path does not write (10-15 task 1 writes its record and price file first).

---

## 4. Write runs after the change (D6-11, F6-1)

One report, one go, then the writes. A go is given once: what a write run could not finish is a new write run.

| Write run | Plan, task | What is written | Report made | Made again as |
|---|---|---|---|---|
| W-04-1 | 10-04 T4 | the operator account and its admin rows | before the go | W-04-2 on |
| W-13-2 | 10-13 T1 | the one check item (`rag:questions-import`) | the import's dry run | W-13-90 on |
| W-13-0 (new) | 10-13 T1 | the reviewer's domain-expert grant on R (`POST /api/rag/admin/domain-experts`, operator account) | the registered read `expert-grant` before the write | W-13-90 on |
| W-13-3 to W-13-89 | 10-13 T2 | each batch of the reviewer's questions | the batch's own dry run | the next batch id |
| W-13-1 | 10-13 T2 (report), T3 (write) | the promotion's marking of the promoted items | the counts of the export route | W-13-90 on (after a refused batch, or after a wait on G14-3, G14-4 or G14-5) |
| W-14-1 | 10-14 T3 | 11 attribute definitions, the attribute import, the accepted patterns, the identifier index | the tenant-data read and the counts; the command lines as they will be run | W-14-2 on |
| W-17-1 | 10-17 T1 | the first importable source | its dry run against the layer as exported | W-17-7 on |
| W-17-2 (changed) | 10-17 T2 (T1 when the first import wrote nothing) | the second importable source alone | its dry run just before its own import | W-17-7 on |
| W-17-6 (new) | 10-17 T2 (T1 when the earlier imports wrote nothing) | the third importable source alone | its dry run just before its own import | W-17-7 on |
| W-17-3 | 10-17 T2 | the union | its dry run | W-17-7 on |
| W-17-4 | 10-17 T3 | the dense build | its dry run | W-17-7 on |
| W-17-5 | 10-17 T3 | the final layer | its dry run | W-17-7 on |
| W-19-1 | 10-19 T1 | the row of the candidate profile, the rule set, the header template | the status read and the rule set's dry run | W-19-2 on |

No write run: the dry runs and previews of 10-22, the dry run and the pattern tests of 10-10 (nothing is written). The one owner-run admin command: the consent grant of OS-15-1 (rule V-15, revision 6).

Paths run through `owner-go` on fixture records: three sources with all six write runs; the first import wrote nothing and the second source took its place in task 1; a superseded report (`W-17-2` not made, `W-17-7` made); one importable source with three `not made` lines; the grant after the check item; a promotion made again as `W-13-90`: all pass. Two go lines under one id, and a third source with neither a go nor a `not made` line: both fail. Every verify that calls `owner-go` passes the fixed ids of its task and every further id the record names.

---

## 5. Owner lines with a time (F6-4, F6-5)

| Line | Written into | By | Read by |
|---|---|---|---|
| `decision 46 (<plan id>): (a) <UTC time, YYYY-MM-DDTHH:MM>` or `(b) <UTC time>` | the record of the plan that stopped | the continuation run, from the owner's relayed answer, before anything else | `stop-answers --record` (head of the final verify of all 23 plans) and `preflight`: a `resumed after` line needs an (a) line, a 46 outcome a (b) line, and a standing `plan <id> stopped:` line fails |
| `after outcome: run <plan ids> <UTC time>` or `after outcome: none <UTC time>` | the record that carries a line `legal scorecard: not built (...)` | a session, from the owner's relayed answer | `preflight` of every step and `stop-answers --plan`: fail when the last such line of that record does not name the step's plan |

F6-4 was read the stricter way, as the orchestrator ruled: after any phase outcome line no further paid step starts without the recorded owner line. Stops registered in this revision (rule V-14): `plan 10-17 stopped: no import wrote an entry`, `plan 10-19 stopped: the share cannot cover the isolation probes`, `plan 10-18 stopped: GPU billed amount above the cap`.

---

## 6. Found beside the issues

| What | Where | Status |
|---|---|---|
| The inline check of the three site-arm spend lines held `\\$(` inside a double-quoted shell string, which the shell runs as a command substitution: the Python line was cut and the verify of 10-19 task 3 could not pass on any path. `bash -n` does not see it | 10-19 task 3 verify (present at HEAD `c64c5c0b`) | fixed: the regex matches the currency sign with `.`; run on fixture records, exit 0. A scan of every inline `python3 -I -c "..."` of the 69 verify blocks for an unescaped shell expansion finds none now |
| The stop `plan 10-22 stopped: deployment changed twice` was described as a plain wait although its line is the form of exit (D) | 10-22 task 2 | fixed: decision 46 (a), the `resumed after` line, the `not completed` line taken out before the repeat |
| A negated grep of the new 10-10 verify used a literal that stands in the action text | 10-10 task 3 | fixed: `planner-discipline-allow` comment; `verify.plan-structure` is valid for all 23 plans |
| Inside a terminology source of several files, the dry run of a further file is made while the layer still holds what the first file's `replace` will remove; its repeated dry run before the apply can show other counts, but only where that file shares entries with the layer at the report | 10-17, every write run with more than one file | registered under the one-go rule (10-17 objective): the write run ends there with the files it applied, and what remains is a new write run (W-17-7 on) with its own report and go; this can add a stop |
| A plan ended by decision 46 (b) has a verify branch for its outcome line only in 10-21; in other plans the remaining task verifies have no branch for `legal scorecard: not built (plan <id> stopped: ...; owner decision 46)` | every plan but 10-21 | carried (section 7): the phase has ended and nothing more of the plan runs |

---

## 7. Carried to execution

No warning is left neither fixed nor carried. The rows below are the parts of fixed warnings that only a run can show, and the remainders of two sweeps.

| Id | What stays open, in one sentence | Plan and task that must handle it | Check that would catch it |
|---|---|---|---|
| D6-22 (part) | That `window_end` of the usage line is the end time the owner replied, and that the report was saved after it | 10-15 tasks 2 and 3 | the phase verifier compares `window_end` in `usage-pilot.jsonl` and `usage-stage1.jsonl` with the reply and the save time of the report; `spend` already checks hash, key label, order and overlap |
| D6-23 (part) | That the line `GPU billed amount` is the total of the saved statement | 10-18 task 1 | the phase verifier reads the statement under `finetune/provider-usage/` against the line; the verify already fails above $25.00 |
| A6-1 (part) | That `exp3.py` as written writes `run-head.txt` before any arm | 10-07 task 2 | the task's verify: `FAIL pushed: ... holds no starting commit` on the local-only path |
| A6-2 (part) | That the probe members resolve to R and E | 10-05 task 3 | `isolation --full R` fails when R's probes return no sources; `g2-5-members.log` names the rows made and removed |
| B6-5 (sweep) | Every CLI of the phase loads `.env.local` when present; only 10-10 task 3 checks its checkout by itself | 10-13 tasks 1 and 2 (the imports), 10-19 task 1, 10-14 task 3, 10-17 (the local processes) | `preflight` of the plan's steps refuses a checkout with a `.env*` file; for a task without a step, `ls -a` before the first command (rule V-7) |
| D6-17 (sweep) | The backfill lines of 10-05 and 10-14 still pipe through `tee` (not named by the issue) | 10-05 task 2, 10-14 task 2 | the saved reports' own lines and the ingest checks of G2-3 and G9-2; `${PIPESTATUS[0]}` when the executor writes the line |
| 46 (b) branches | After decision 46 (b) the remaining task verifies of the stopped plan do not pass (except in 10-21) | the orchestrator, at the outcome line | `stop-answers` reads the answer line; the phase verifier treats the plan as ended by the outcome line |
| Carried from revision 5 | The ingest checks behind G2-3, G2-4, G2-5 and G9-2 are not registered read queries | 10-05 task 3, 10-14 task 2 | as listed in `10-REVISION-5-LEDGER.md` section 9 |

---

## 8. Checker claims that are wrong or incomplete

No claim of the issue list was found wrong. Three are incomplete, and the fix follows the code:

1. **C6-21, the switches named.** The hint names `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_IDENTIFIER_INDEX=true` with the URL and the key. With these alone every command of W-14-1 is still refused: `backfillScope` refuses an organisation key unless the deployment mode is multi-tenant (`src/lib/rag/tenant/backfill-scope.ts:49-55`), the mode defaults to single-tenant (`src/lib/deployment-mode.ts:14-18`), and no `env.sh` or `arm.sh` of revision 5 named it (`git show c64c5c0b:.../10-05-PLAN.md` and `10-12-PLAN.md` hold no `DEPLOYMENT_MODE`). The same default makes an application run resolve no organisation (`src/lib/rag/tenant/resolve-chat.ts:43-70`). So the mode is exported by `env.sh` and `arm.sh`, registered in rule V-7, and checked on every trace.
2. **C6-12 and the wording of G14-6.** "A failing item is dropped by the tools and counted" holds for the import only (`rejected_pii`, `src/lib/rag/monitor/questions-import-cli.ts`). `promote-db` drops nothing: it re-checks every question under masking and refuses the whole batch when one still changes (`eval/src/rag_eval/review_queue.py`). So the promotion's count is 0 by construction and PASS needs a completed promotion; the helper and rule G14-6 say so.
3. **D6-12, what a relex must not carry.** The sweep hint asks for every ingest-side switch the code reads. One of them must stay off: with `RAG_IDENTIFIER_INDEX` in its process a relex adds identifier-pattern tokens to the lexical text (`src/lib/rag/lexical/resolve-options.ts:167`), which no run of this phase had, so the stemming and dictionary arms would change by more than their switch. The relex lines carry the header switches and the helper checks that the identifier switch is absent.

F6-1, the caller rule: `POST /api/rag/admin/domain-experts` is guarded by `checkAdmin` alone (`src/app/api/rag/admin/domain-experts/route.ts:84`; an `admin_users` row, a bearer token accepted), reads no review switch, and checks the tenant key against the deployment mode (`route.ts:52`, `src/lib/rag/feedback-loop/review-access.ts:640-645`). The operator account of plan 10-04 has an `admin_users` row, so it can make the grant from a process in multi-tenant mode. No REVISION_CONFLICT.

---

## 9. New owner-facing points

1. The owner no longer grants the reviewer anything at the review station. One more go: `go W-13-0`, after the session's report of the grant.
2. One go covers one write run once. The dictionary sources each have their own go (`W-17-1`, `W-17-2`, `W-17-6`; up to six stops in plan 10-17 instead of five), and a write run that has to be made again comes back under a new id with a new report.
3. Two answers of the owner are recorded with their time and checked: the answer to decision 46, and, after a line `legal scorecard: not built (...)`, which of the still possible plans may run (`after outcome: run <plan ids>` or `none`). Without the second line nothing paid starts after an outcome. It is asked only on such a path and has no number.
4. At the review station the owner runs the preflight in a checkout of the commit the session names and pastes its output into the reply 'station started'.
5. If a composition rule of the real set fails after the station was closed, the owner makes a new station key and opens the station once more, under the same $0.50.
6. For the GPU step the owner tells the session the total of the billing statement; above $25.00 plan 10-18 stops.
7. The share of plan 10-19 now sets the isolation probes aside first, so the stemming or the dictionary arm reads `not run (cap)` slightly earlier than before; no cap changed.

No new owner decision number, no change to MILESTONE-DELTA.

---

## 10. Registrations of revision 6

Listed in the revision note at the top of `10-GATES.md` (bullet "Revision 6"), ten points; restated rules V-7, V-12, V-14, V-15, G2-1, G2-4, G2-5, G5-10, G6-5, G6-8, G6-11, G9-4, G9-7, G10-1, G10-9, G11-2, G11-4, G11-5, G12-1, G12-3, G13-4, G13-6, G14-2, G14-3, G14-6, G15-1 and G16-12. Helper: 52 commands (`stop-answers`, `layer-state` and `logged` are new); changed commands `run`, `candidate`, `term-review`, `real-freeze`, `owner-go`, `preflight`, and the not-run table.

---

## 11. Self-check results

| Check | Result |
|---|---|
| `python3 -I <scratchpad>/probe.py` | `ISSUES 0` (23 plans, 10 waves, 52 helper commands defined, none unused) |
| `bash -n` on every `<automated>` block | 69 blocks, 0 failures |
| Inline `python3 -I -c "..."` of every verify scanned for an unescaped shell expansion | 0 (1 before the fix of section 6) |
| Helper calls parsed by the helper's own argparse (`flagcheck5.py`) | 431 invocations, 52 commands used, 0 failures, 4 prose forms skipped |
| `check.decision-coverage-plan` | 63 of 63 covered |
| `verify.plan-structure`, all 23 plans | valid, 0 errors (2 warnings, both as in revision 5: a `git` in a pipeline in 10-02 and 10-18) |
| `git diff 495a5a30 -- configs` | empty |
| `git status --short` | only files under the phase directory and `.planning/research/legal/OWNER-STEPS.md`; no git write was made |
| Helper fixture self-test (`runall.sh`, six parts) | 164 + 28 + 71 + 147 + 137 + 90 = 637 cases, 0 unexpected (part 6 is new: 90 cases for the revision-6 changes) |
| Cap-refusal sweep through the helper | 23 pairs of step and cap, 0 unexpected |
| Write-run paths through `owner-go` | 6 paths pass, 2 that must fail do fail |

Files changed: the 23 plan files (every plan gained `stop-answers` at the head of its final verify; substantive changes in 10-04, 10-05, 10-07, 10-09 to 10-22), `10-GATES.md`, `10-PLAN-INDEX.md`, `10-VALIDATION.md`, `checks/phase10_checks.py`, `.planning/research/legal/OWNER-STEPS.md`, and this ledger.
