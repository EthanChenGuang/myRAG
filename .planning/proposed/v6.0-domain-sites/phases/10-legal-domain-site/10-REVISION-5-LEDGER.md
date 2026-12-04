# Phase 10 v2, revision 5: progress ledger

Plan check iteration 5 (`10-PLAN-CHECK-V2-ITER5-ISSUES.md`: 5 blockers, 31 warnings, 15 info items marked "(fix)"). Planning documents only: no product path was edited, no evaluation was run, no network call was made and nothing was committed. `configs/` is untouched (canonical hash of `dev-arms-plan.json` still `2ba1e16ee41075c0…`).

Two rulings arrived during the revision and are applied throughout:

- **Owner decision 41 is decided (a)** (the owner in the orchestrator session, 2026-11-29 about 16:00Z, relayed by the orchestrator; not heard by this session directly). The session makes the admin writes on the legal site with a separate operator account, never the owner's. Every (b) branch is removed.
- **One go per write run** (orchestrator ruling). Every task in which the session makes such writes is a checkpoint for that go only: dry run, report with counts, stop, `go <write id>`, record line, writes. Rule V-15 and the helper command `owner-go`.
- **A registered phase outcome instead of a silent stop** (orchestrator ruling on F5-2). Rule G16-12: one line `legal scorecard: not built (<reason>)`. Chosen reading: on such a line plans 10-20, 10-21 and 10-23 are **not started**. A scorecard built from the arms on R alone was not chosen, because it would need a candidate on R that no rule registers (rule G15-3 and the Items table of G16 put the candidate on L), which is a new branch in three plans.

Status: all 5 blockers closed. 30 of 31 warnings closed; one (C5-14) is closed for the plan it names and its sweep is carried to execution for two other plans (section 9). All 15 info items fixed.

---

## 1. Issues, one row each

| Id | Sev. | Status | What was done, and where |
|----|------|--------|--------------------------|
| A5-1 | W | closed | 10-05 task 2: every command is one call that begins with `source "$S/env.sh" &&`; `env.sh` exports `B` and `M`; `stack.sh start` detaches both processes (pid files). Rule V-12 (revision 5) registers "commands carry their own environment". Sweep: section 6 |
| A5-2 | info | fixed | helper `spend --allow-none`: a paid arm counts as run whenever its status starts with `run` (`run (K 25)` no longer passes with $0.00). Self-test part 5 |
| A5-3 | info | fixed | `owner-started --usage --prices` compares `actual <step>` with the usage: 10-05 (OS-05-2), 10-06 (OS-06-1), 10-07 (OS-07-1, both usage files), 10-11, 10-16, 10-21 |
| A5-4 | info | fixed | One statement in G2-2, 10-05, 10-14, the index and OWNER-STEPS: estimate $1.60 to $2.10, billed near $0.40 |
| A5-5 | info | fixed | 10-07 task 2 verify needs one line per rule G4-1 to G4-5 and the fixed line of G4-6; G4-6 row restated |
| B5-1 | W | closed | 10-09 writes `build-strata.csv` and records `build strata sha256`; `term-review --strata` fails when a final file of a narrowed source holds a row of an excluded stratum (source 1: domain 12 only; source 2: reliability 4 only). G6-8 restated |
| B5-2 | W | closed by removal | Decision 41 (b) no longer exists. 10-22 task 2 is `auto`: the session makes the dry runs and the preview call with the operator account (they write nothing; no go) |
| B5-3 | W | closed by removal | 10-10 task 3 always has the operator's user id as `--actor`; task 1 of the plan chain (10-04) creates the account under write run W-04-1; 10-10 checks `decisions 41=a` |
| B5-4 | W | closed | G5-2 restated row by row. R-06: `terminology build: not built (resource not admitted)` (10-09 closes, 10-22 and 10-17 accept). R-07: `IATE: not used (resource not admitted)`. R-12/R-13: `public-dev probes: not run (resource not admitted)` (10-11 closes; 10-15 and 10-18 write `not applicable (public-dev probes not run)`; 10-20 reads G15-10). R-21/R-03: `fine-tune data: not run (resource not admitted)`. R-01 to R-03: a stop that waits |
| B5-5 | W | closed | `probes.py` writes `index_documents` and `public_test_documents_read` into `results.json`; `json-count` reads them; `G7-9: PASS` is required, a FAIL is `plan 10-11 stopped: G7-9 FAIL` |
| B5-6 | W | closed | 10-22 task 2 saves every dry-run answer, both versions answers and the preview answer under `terminology/dry-runs/`; `json-count` recomputes issues 0, the file count and the unchanged layer version |
| B5-7 | info | fixed | OS-11-1 reads "at most $0.09" in the plan, the index and OWNER-STEPS. Sweep of the step table: the first figure of every step agrees in the three places (checked by script) |
| B5-8 | info | fixed | 10-10: `patterns accepted: [0-6] of 6`; with 0 the record carries `identifier patterns: none accepted`, and 10-14 reads `identifier index: not run (no accepted pattern)` and `identifier filter: not run (index not kept)` (G6-11, G9-5) |
| C5-11 | W | closed | `atleast --sum --outputs`: the `import applied` lines of all batches are summed and compared with the `added` counts of the saved, unedited import outputs |
| C5-12 | W | closed | `real-freeze --writable --manifest --documents-request --documents-response` recomputes G14-3; the record line must follow the files |
| C5-13 | W | closed | 10-13 task 3 requires G14-3 to G14-6 all PASS; a FAIL is a wait. Sweep of every PASS/FAIL line: section 4 |
| C5-14 | W | closed for 10-13; sweep carried | Queries `review-item-keys` and `tenant-documents` registered and read by `real-freeze`. The sweep found session-written reads behind G2-3, G2-4, G2-5 (row counts) and G9-2: carried to execution, section 9 |
| C5-15 | info | fixed | V-11 restated: "one at a time" is per key; the station's key is used by nothing else while OS-13-1 is open |
| C5-16 | info | fixed | Every `owner started` placeholder names `YYYY-MM-DDTHH:MM` (20 places in 7 plans normalised, the rest written in the rewritten tasks); V-12 registers the time form; owner replies ask for it |
| C5-21 | B | closed by removal | Decision 41 (b) no longer exists, so no owner uses admin pages. The writes of 10-14 task 3 are write run W-14-1; the attribute-schema route is called directly with the operator session (no panel exists for it: capability 38 of MILESTONE-DELTA). No run checkout starts `npm run config` |
| C5-22 | W | closed | Judge commands run with `RAG_EVAL_OPENAI_VIA=openrouter` on their own line; one `provider_report` line for the judge model and one for the judge's embedding model; `spend --need <step>:provider_report:openrouter:<model>` for each (10-16, 10-21) |
| C5-23 | W | closed | 10-16: the window of OS-16-2 ends when the second judge command has ended; the report is saved after that |
| C5-24 | W | closed | A failed run is kept as `<run directory>.attempt-1`, its usage is appended first (`run-usage --arm`), the repeat goes to the original directory; `spend --runs-under` counts every directory with traces (10-12, 10-14, 10-16, 10-17, 10-19; V-11) |
| C5-25 | W | closed | 10-16 task 2 declares the second stop of a repeated run (`OS-16-1 repeat done`), with its own usage lines |
| C5-26 | info | fixed | Every List 1 estimate is an upper bound that counts registered repeats (section 5) |
| C5-27 | info | fixed | `owner-started --usage --prices` in 10-16 task 3 covers the branch `judge pass: not run (cap)` |
| D5-11 | B | closed | 10-19 task 2: both rechunk commands and the identifier re-index carry `RAG_SECTION_RULES=on RAG_DOC_ATTRIBUTES=true RAG_ATTRIBUTE_HEADER=true RAG_INGEST_PIPELINE=unified` on their own line. Proof that can fail: two free dry runs (plain, with switches); `rechunk-cut` fails when the children built equal the plain cut or differ from the cut with switches; equal dry runs give the registered reading `structure: not run (rules did not change the cut)`. G11-2 restated; key_link corrected |
| D5-12 | B | closed by removal | Decision 41 (b) no longer exists; `npm run config` is in no run checkout step. The preflight now fails beside any `.env*` file. 10-13's review station checked: it is the owner's own checkout, never a run checkout, and its preflight runs before its file is made |
| D5-13 | W | closed | `terminology union: not run (cap)` with `write W-17-3: not made (cap)`; the candidate layer is then the lowest kept source alone. Generic cap readings swept: section 3 |
| D5-14 | W | closed by removal | No owner imports. The stops that remain in 10-17 are the goes of write runs W-17-1 to W-17-5, each declared in its task with the order of the stops |
| D5-15 | W | closed | G11-5 and 10-19 task 3: the off side is named (`dictionary off side: <run directory>`); after a roll-back of stemming the registered query `index-state` must show lexical version 2 on all chunks (`sql-expect`), else one fresh run of the base, counted in OS-19-2 |
| D5-16 | W | closed; claim partly wrong | Estimates are upper bounds (section 5). The claim that the BM25 twins call the Voyage reranker is not right: a twin file sets `RAG_RERANKER=none` (rule G8-3 part c; 10-19 task 1 writes it so). Section 11 |
| D5-17 | W | closed | `term-iso --cold` recomputes the largest of the five cold durations against 50 ms and requires both record lines to equal it |
| D5-18 | info | fixed | helper: `tool_tokens` = dry-run total x embedding profiles x invocations; `rechunk-cut` fails on a dry run that names more than one profile |
| D5-21 | W | closed | 10-15 task 1 writes the record and the price file before its first exit. Walk of every early exit against the unconditional part of its verify: done for 10-09, 10-11 to 10-19, 10-21, 10-22 (section 3, column "exit point") |
| D5-22 | W | closed | Stage 1 is not cut: a projection above $20.00 is `fine-tune data: not run (stage 1 projection above the cap)`; `stage 1 chunks` and `stage 1 projection` are checked. G12-3 restated. Sweep for "reduce ... until it fits": none left |
| D5-23 | W | closed | Windows of OS-15-2 and OS-15-3 end when the last judged command has ended. Sweep of every provider-report window: OS-05-2, OS-13-1 (whole life of the key), OS-15-2, OS-15-3, OS-16-2, OS-18-1 (the pod), OS-21-1 to 3 |
| D5-24 | info | fixed | `query vectors: stopped (cap)` closes with `fine-tune data: not run (query vectors above the cap)`; 10-18 accepts it |
| D5-25 | info | fixed | 10-18 T-10-87 says five zero lines |
| E5-1 | W | closed | 10-23 task 1 precondition accepts `owner decision on the TEST read: not asked (no arm can run)`; no ship check on that path; verdict `no_gain` (G16-8). Preconditions swept against the stop table (section 3, last paragraph) |
| E5-2 | W | closed | 10-21: a ledger line is appended only just before the command that spends the read; `scorecard-runs` checks all three sets and rejects lines of unregistered names |
| E5-3 | W | closed | `score-arm.sh` has `read-real` and `read-golden-test`; the golden-test read is named only when the remaining real-set reads still fit the $45.00 (no step added) |
| E5-4 | W | closed | `probe_test.py` writes `query-ids.json`, checks its whole-run bound before the first call and writes only complete rankings; `public-kind` and `verdict` compare rankings, the query list and the registered identifier list |
| E5-5 | W | closed | helper command `candidate`: rebuilds `legal-candidate.json` from one line per candidate and one `decision 32 (ii)` line per vendor row |
| E5-6 | info | fixed | The percentile indices are those of `rag_eval.paired` (the 250th and 9,750th of 10,000 sorted means); G16-7 says so |
| F5-1 | B | closed | Decisions are checked by value (`decisions <n>[/<part>]=<value>`). The preflight takes the cap of each step from the helper's own table and requires `approved`. Decision 25 is recorded per cap. Section 2 |
| F5-2 | B | closed | Rule G16-12 and the outcome line. Every stop is in the table of section 3 with its path |
| F5-3 | W | closed | V-13 and V-14: an `auto` task waits by ending its run with `waiting for the owner: ...` committed and pushed; a continuation run records the owner's line. Written into 10-02, 10-03, 10-05, 10-08, 10-10, 10-12, 10-14, 10-17, 10-19 |
| F5-4 | W | closed | Every verify calls `uv run --offline --frozen --directory eval`; V-12 registers the convention |
| F5-5 | W | closed | 10-VALIDATION manual-only row lists the 18 List 2 steps by id and says which steps are List 1 |
| F5-6 | info | fixed | 10-VALIDATION `--prior` row names 10-11, 10-15, 10-16 and 10-21 as well |

---

## 2. Class 1: owner decisions by value

Token form: `decisions <number>[/<part>][=<value>|<value>]`. "Answered" means the helper fails on a missing line and on `open` or other non-answers. Decisions 14 to 18, 23, 37 and 40 are read by no plan of this phase.

| Decision | Read by (check) | Values offered | Values that let the reader go on | What every other value leads to |
|----------|-----------------|----------------|----------------------------------|---------------------------------|
| 1 milestone | 10-01 (`1=approve`) | approve, change, reject | approve | change: 10-01 waits. reject: `legal scorecard: not built (milestone not approved, owner decision 1)` |
| 2 compute | 10-01 (`2=Micro`) | decided | Micro | decided; not asked |
| 3 case law | 10-01 (`3=a`), 10-02 (`3`) | decided (a) | (a) | decided; not asked |
| 4 administrative courts | 10-02 (`4`) | leave out, ask the office | either: nothing of this kind is in corpus v1 under both | open: wait |
| 5, 9, 18, 33, 37 go-live items | 10-18 (30, 31, 33 recorded), 10-23 summary | as listed | any: they are recorded for the owner and gate no step of this phase | not answered: the closing checkpoint waits |
| 6 Tier A list | 10-02 (`6`) | planner's list, reviewer's list | either | open: wait |
| 7 review | 10-01, 10-06 (`7=a`) | decided (a) | (a) | decided; not asked |
| 8 candidates | 10-03, 10-07 (`8`) | (a), (b) | either: a candidate the answer does not name is not run | open: `waiting for the owner: decision 8` |
| 10, 11 sign-in, keys | 10-04 (`10 11`) | two options each | either | open: wait |
| 12 D-14 caps | 10-01, 10-03, 10-05, 10-06, 10-07, 10-13 (`12=approved`), every preflight of OS-03 to OS-07 and OS-13-1 | decided: approved | approved | any other answer: `waiting for the owner: decision 12` (no arm reading: these caps carry the corpus, the golden set and the baseline) |
| 13 mode | 10-01, 10-04 (`13=multi-tenant`) | decided | multi-tenant | decided; not asked |
| 19 tool split | 10-13 (`19=a\|b`) | (a), (b) | (a) | (b): `G14: not met: no real set`, `review station: not started`, `legal scorecard: not built (no real set, G14)` |
| 20 noise band | 10-20 (`20=a`) | (a), (b) | (a) | (b): `waiting for the owner: decision 20 (b) needs a new commit of the gates` |
| 21 Reference A | 10-20 (`21=b`, only when the probe reads not servable) | (a), (b) | (b) | (a): `waiting for the owner: decision 21 (a) needs its own plan` |
| 22 production values | 10-20 (`22`) | names and values | any complete reply | open: wait |
| 24 reviewer hours | 10-13, 10-22 (`24`) | approval, options | any answer; the optional second batch is read from the answer in 10-13 | open: wait |
| 25 caps, one line per cap | preflight of every step under the cap (`25/<cap>=approved`, built in); first task of 10-11, 10-12, 10-14, 10-15, 10-16, 10-17, 10-18, 10-21 | approved, not approved | approved | open: wait. not approved: `public-dev`: `public-dev probes: not run (cap not approved)`. `terminology`: `terminology arms: not run (cap not approved)`. `prompt`: `prompt arm: not run (cap not approved)`. `ft-pilot`, `ft-stage1`, `query-vectors`: `fine-tune data: not run (cap not approved)`. `gpu`: `training: not run (cap not approved)`. `scorecard`: `read <arm>.real: not run (cap)` for every arm, verdict `no_gain`. `public-test`: `public kind runs: not run (cap)`, verdict `no_gain`. `site-arms`: `legal scorecard: not built (cap not approved, owner decision 25: site-arms)`. `index-l`: `legal scorecard: not built (cap not approved, owner decision 25: index-l)` |
| 26 fine-tune models | 10-15 (`26=a\|b\|c`) | (a), (b), (c) | any of the three (the scratch configuration follows it) | open: wait |
| 27 GPU host | 10-18 (`27`) | three hosts | any | open: wait |
| 28 consent scope | 10-15 (`28=a\|b`) | (a), (b) | either | open: wait |
| 29 side arm | 10-18 (`29=a\|b`) | (a), (b) | (a) runs it | (b): `side arm: not run (owner decision 29)` |
| 30, 31 later items | 10-18 task 3 (recorded) | as listed | any: nothing is executed by this phase | not answered: the checkpoint waits |
| 32 (i) vendors, evaluation | `egress` in every sending plan; preflight | yes or no per row | yes for the row | no: `arms of <row id>: not run (owner decision 32)`; where the row carries the whole plan (E-01, E-02; the drafting rows of 10-06): `waiting for the owner: rows ... (decision 32)`; at the scorecard: `read <arm>.real: not run (owner decision 32)` |
| 32 (ii) vendors, live | 10-20 (`candidate`) | yes or no per row | either: the candidate file is rebuilt from the answers | a row without its line: the register is not closed, the task does not close |
| 34 IATE | 10-09 (`34=a\|b`) | (a), (b) | (a) | (b): `IATE: not used (owner decision 34)` |
| 35 deprecated terms | 10-09 (`35=a\|b`), 10-22 (`35`, read by `term-review`) | (a), (b) | either (the sample strata follow it) | open: wait |
| 36 EuroVoc licence | 10-09 (`36=a`) | (a), (b) | (a) | (b): `waiting for the owner: decision 36 (the Publications Office's answer)` (new in this revision: before, (b) passed as "answered") |
| 38 Tier A and draw | 10-02 (`38=a\|b`) | (a), (b), (c) | (a), (b) | (c): `waiting for the owner: decision 38 (c) needs a new commit of the gates` (rule G5-8 registers the draw outside the public lists; new in this revision) |
| 39 organisation L | 10-14 task 1 (`39=a@site-l-index.md`) | (a), (b) | (a) | (b): `legal scorecard: not built (organisation L declined, owner decision 39)` |
| 41 operator account | 10-01, 10-04, 10-10, 10-14, 10-17, 10-19, 10-22 (`41=a`) | decided (a) | (a) | decided; not asked. Each write run still needs its own go (table below) |
| 42 stage timeout | 10-20 (`42`, only when G10-2 reads above the chat timeout and a terminology switch is selected) | (a), (b) | either: (a) keeps the switch with the timeout value in the candidate; (b) removes the terminology candidates | not answered: wait |
| 43 review route | 10-13 (`43=a\|b`) | (a), (b) | (a) | (b): `G14: not met: no review route`, `review station: not started`, `legal scorecard: not built (no real set, G14)` |
| 44 no public kind | 10-20 (asked only when R-12 is not admitted) | (a), (b) | none inside this plan set | both: `waiting for the owner: decision 44` ((a) needs a new commit of the gates; (b) holds the registration) |
| 45 station searches | 10-01, 10-13 (`45=a`) | decided (a) | (a) | decided; not asked |
| 46 after a stop (new) | never checked by a session; the continuation run records the owner's answer | (a), (b) | (a): the task is run again | (b): `legal scorecard: not built (plan <id> stopped: <rule or check>; owner decision 46)` |

### Write runs (decision 41 (a); rule V-15)

One column for "who": always the session, with the operator account. For each write: the dry run or read that makes the report, and the check afterwards. `owner-go --record --operations <write id>` checks for every row that the report line is at or before the go and no write line is before it.

| Write run | Plan, task | Writes | Report shown before the go | Check afterwards |
|-----------|-----------|--------|----------------------------|------------------|
| W-04-1 | 10-04 task 4 (go in the same reply as the smoke question) | the operator account; its admin rows for R, L, E | the account as it will be made (role only, its own mailbox) | `sql-expect --name operator-account --expect operator_rows=1 --expect owner_rows=1 --expect same_mailbox=0`; the helper also fails when the two user ids are equal |
| W-13-2 | 10-13 task 1 (first stop) | the one check item of the route check (`rag:questions-import`) | the import's dry run: 1 row | `review-item-keys`: one row; its key recorded; `real-freeze` later proves it was not promoted |
| W-13-3, W-13-4, ... | 10-13 task 2 (one stop per batch) | each batch of the reviewer's questions | the import's dry run: rows, duplicates | `atleast --sum --outputs`; one go line per `import applied` line |
| W-13-1 | 10-13 task 2 (report), task 3 (write) | the promotion's marking of the promoted items | counts of labelled items from the export route | `real-freeze` |
| W-14-1 | 10-14 task 3 | 11 attribute definitions, the attribute import (apply), the accepted identifier patterns | the dry runs and the numbers of definitions, patterns and rows | `sql-expect --name tenant-data` for L and for E |
| W-17-1 | 10-17 task 1 | the first importable source (replace import) | the import route's dry-run answer | `json-count` on the saved apply answer; layer version on the first trace |
| W-17-2 | 10-17 task 2 (stop 1) | each further importable source, in turn | each dry-run answer | as W-17-1 |
| W-17-3 | 10-17 task 2 (stop 2) | the union | its dry-run answer | as W-17-1 |
| W-17-4 | 10-17 task 3 (stop 1) | the build without `workaround` rows | its dry-run answer | as W-17-1 |
| W-17-5 | 10-17 task 3 (stop 2) | the final layer or the restored export | its dry-run answer | final version and entries hash |
| W-19-1 | 10-19 task 1 | the row of the candidate profile `rules-768`; then the rule set apply and the header template | the profile status, the rule set's dry run (zero invalid entries), size and hash of the header template | `chunking-status`; `sql-expect --name tenant-data` |

No write run: 10-10 task 2 (pattern test route) and task 3 (rule-set dry run), 10-22 task 2 (dry runs and preview). They write nothing, so both tasks are `auto` and plan 10-10 is autonomous again.

---

## 3. Class 2: every stop, with its label and its path

Kinds (rule V-14): **A** wait (`waiting for the owner: ...`; no check passes, nothing downstream starts); **B** registered not-run reading; **C** phase outcome; **D** stop that waits (`plan <id> stopped: ...`, then owner decision 46: repair and run again, or outcome C). "Helper" names the helper's not-run table (steps a reading leaves unstarted) or the command that reads the label. Paths end at the verdict of 10-23 or at an outcome line.

### Generic forms (every plan)

| Label | Kind | Rule | Written by | Accepted by | Path |
|-------|------|------|-----------|-------------|------|
| `waiting for the owner: <what>`; `waiting for the owner: <step id> (<reason the preflight printed>)`; `waiting for the owner: <step id> (...)`; `waiting for the owner: decision <n>` | A | V-14, V-13 | any task; in an `auto` task the run ends with it | nothing: the task is not closed | the owner's reply, then the task goes on |
| `plan <id> stopped: <rule or check>` | D | V-14 | any task | nothing | owner decision 46: (a) `plan <id> resumed after: ...`, the task is run again; (b) outcome line |
| `legal scorecard: not built (...)`; `legal scorecard: not built (<reason>)`; `legal scorecard: not built (plan <id> stopped: <rule or check>; owner decision 46)` | C | G16-12 | the plan that meets the cause, or its continuation run | preconditions of 10-14, 10-16, 10-17, 10-19, 10-20, 10-23; helper rows OS-12-x, OS-14-x | the phase ends here; 10-20, 10-21, 10-23 not started |
| `arms of <row id>: not run (owner decision 32)`; `not run (owner decision 32)`; `<arm file name>: not run (<reason>)`; `not run (<reason>)`; `not run (...)` | B | G5-10 | the task that writes the egress lines | `egress`, `preflight`, `spend` | the arm is listed as not run by 10-20; scorecard goes on |
| `not run (cap)`; `<arm file name>: not run (cap)`; `source <n>: not run (cap)` | B | V-11 | the task whose call the cap refuses | the verify branch of that task; `spend` | as above |
| `write <write id>: not made (<reason>)`; `write <id>: not made (...)`; `write <id>: not made (<reason>)` | B | V-15 | the task of the write run | `owner-go` | no go is asked; the plan goes on |

### By plan

| Plan | Label | Kind | Rule | Exit point checked (walk of the action against the unconditional part of the verify) | Later tasks and plans | Helper | Path |
|------|-------|------|------|-----------------------|----------------------|--------|------|
| 10-01 | `legal scorecard: not built (milestone not approved, owner decision 1)` | C | G16-12 | written in task 1 after the README exists; tasks 2 and 3 pass on it | no plan starts | `decisions 1=approve` fails, the branch greps the line | phase ends |
| 10-01 | `plan 10-01 stopped: forbidden reference`; `waiting for the owner: token too wide` | D, A | V-14 | before any call | none | none | decision 46; the owner narrows the token |
| 10-02 | `waiting for the owner: decision <n>`; `waiting for the owner: decision 38 (c) needs a new commit of the gates`; `waiting for the owner: source <name> (licence or access)` | A | V-14, G5-8 | task 1, before any download | none | `decisions 3 4 6 '38=a\|b'` | owner |
| 10-02 | `resource <row id>: not used (verdict not admitted)` with `plan 10-02 stopped: resource <row id>`; `plan 10-02 stopped: public identifier list`; `plan 10-02 stopped: G5-7 FAIL`; `plan 10-02 stopped: G5-8 FAIL`; `plan 10-02 stopped`; outcome form `legal scorecard: not built (plan 10-02 stopped: <rule or check>; owner decision 46)` | D | G5-2, G5-6, G5-7, G5-8 | task 1, 2 and 4; the closing verify needs `G5-7: PASS`, `G5-8: PASS` and no stop line | 10-03 not started (needs both PASS lines) | `register`, `public-ids`, `tiers` | decision 46 |
| 10-03 | `waiting for the owner: decision 8`; `waiting for the owner: decision 12`; `waiting for the owner: rows E-01 and E-02 (decision 32)` | A | V-14 | task 1, before the script is written | none | `decisions 8 12=approved`, `egress --must-allow` | owner |
| 10-03 | `plan 10-03 stopped: G5-9 FAIL`; outcome form `legal scorecard: not built (plan 10-03 stopped: G5-9 FAIL; owner decision 46)` | D | G5-9 | task 2, after `exp1-subset`; OS-03-2 not started | 10-07, 10-11 not started | `exp1-subset` | decision 46 |
| 10-03 | `arm not run (provider)`; `not run (cap)` | B | G1 | inside `exp1.py` | task 3 writes the row with its reason | `spend` | plan closes with `exp1 recorded` |
| 10-04 | `plan 10-04 stopped: database not empty`; `plan 10-04 stopped: smoke failed` | D | V-14 | task 1; task 4 | none | none | decision 46 |
| 10-05 | `waiting for the owner: decision 12`; `waiting for the owner: rows E-01 and E-02 (decision 32)`; `waiting for the owner: <what>` | A | V-14 | task 1, before anything is prepared | none | `decisions 12=approved`, `egress` | owner |
| 10-05 | `plan 10-05 stopped: G2-1 FAIL`; `plan 10-05 stopped: version route`; `plan 10-05 stopped: product defect`; `plan 10-05 stopped: <rule> FAIL`; `plan 10-05 stopped: <rule or check>`; `plan 10-05 stopped`; outcome form `legal scorecard: not built (plan 10-05 stopped: <rule or check>; owner decision 46)` | D | G2-1 to G2-5 | task 2 (the stack is stopped first); task 3 verify needs G2-1 to G2-5 PASS and no stop line | every later plan waits for `baseline ingest recorded` | `auto-step`, `spend`, `isolation` | decision 46 |
| 10-06 | `waiting for the owner: decision 12`; `waiting for the owner: drafting vendor rows (decision 32)`; the checkpoint of task 2 until `G3-5: PASS` | A | V-14, G3 note | task 1; task 2 | none | `decisions 7=a 12=approved`, `golden-review` | owner, reviewer |
| 10-06 | `plan 10-06 stopped: G3-1 FAIL`; `plan 10-06 stopped: G3-6 FAIL`; `plan 10-06 stopped: G3-7 FAIL`; `plan 10-06 stopped: <rule> FAIL`; outcome form `legal scorecard: not built (plan 10-06 stopped: <rule> FAIL; owner decision 46)` | D | G3 note | task 1 (G3-1, G3-2); task 3 before the freeze line | 10-07, 10-12, 10-13 need `golden v1 frozen` | `golden-freeze`, `spend` | decision 46 |
| 10-06 | `G3-3: FAIL (<what is short>)`; `G3-4: FAIL (<types>)`; a route `not run (owner decision 32)` | B | G3 note | task 1 and task 3 verifies accept the forms | slice rules skip slices under 30 | verify pattern | plan closes with `golden v1 frozen` |
| 10-07 | `waiting for the owner: decision 12`; `waiting for the owner: rows E-01 and E-02 (decision 32)` | A | V-14 | task 1 | none | `decisions 12=approved`, `egress` | owner |
| 10-07 | `plan 10-07 stopped: dev items`; `plan 10-07 stopped: G4-3 spend` (and `G4-5 spend`) | D | V-14 | task 1 (before the export is used); task 2 (`spend` fails) | 10-15, 10-20 need the closing line | `items`, `nofn`, `spend` | decision 46 |
| 10-07 | `not run (cap)`; `not run (owner decision 32)`; `not run (<reason>)` in the `arms` list | B | G4 | inside the scripts | task 2 tables | `spend --paid-results` | plan closes |
| 10-08 | `public identifier list short: <set> <part> <n> of <expected>` with `plan 10-08 stopped: public identifier list short`; outcome form `legal scorecard: not built (plan 10-08 stopped: public identifier list short; owner decision 46)` | D | G5-6 | task 2; the closing line is not written | 10-02 not started | `public-ids` | decision 46 |
| 10-08 | `not used`; `not used: <reason>`; `not used: admitted by its wording, not needed`; `not used: not verified on the primary page`; `not used: wording changed`; `not used: wording changed, owner item` | B (register verdicts) | G5-1, G5-3 | task 1 writes the rows | the plan that would open the resource runs `register` (G5-2) | `register` | per resource, see G5-2 |
| 10-09 | `waiting for the owner: decision <n>`; `waiting for the owner: decision 36 (the Publications Office's answer)` | A | V-14 | task 1, after the record is created | none | `decisions '34=a\|b' '35=a\|b' 36=a` | owner |
| 10-09 | `IATE: not used (owner decision 34)`; `IATE: not used (resource not admitted)`; `IATE: not used (...)` | B | G6-6, G5-2 | task 1; the verify reads the IATE line | 10-22: `source 2 reviewed: not used (owner decision 34)` or `(resource not admitted)` | `terms`, `term-review` | build without source 2 |
| 10-09 | `terminology build: not built (resource not admitted)`; `terminology build: not built (G6-5 FAIL)`; `terminology build: not built (empty build)`; `terminology build: not built (...)` | B | G5-2, G6-5 | task 1 (record with `registered before run` and `sources recorded` exists first); task 2 | 10-22 task 1: `source <n> reviewed: not importable` three times, `review recorded`; 10-22 task 2: `dry run files: 0 (...)`; 10-17: `terminology arms: not run (no importable source)`; 10-19 precondition accepts it | helper rows OS-17-x | scorecard without terminology arms |
| 10-10 | `identifier patterns: none accepted` | B | G6-11 | task 2 verify (`patterns accepted: [0-6] of 6`) | 10-14: `identifier index: not run (no accepted pattern)`, `identifier filter: not run (index not kept)` | verify | scorecard without identifier arms |
| 10-10 | `plan 10-10 stopped: rule set dry run` | D | G6-11 | task 3 | 10-14, 10-19 need `tenant files recorded` | none | decision 46 |
| 10-11 | `public-dev probes: not run (resource not admitted)`; `public-dev probes: not run (cap not approved)`; `public-dev probes: not run (owner decision 32)`; `public-dev probes: not run (...)` | B | G7-8 | task 1, after the record and the price file; tasks 2 and 3 pass on it and add `public probes recorded` | 10-15: `A6 public-dev queries: not applicable (public-dev probes not run)`, `not applicable (public-dev probes not run)`; 10-18: `A9 public-dev queries loaded: not applicable (public-dev probes not run)`; 10-20 precondition | helper rows OS-11-1, OS-11-2 (the cap reason only while the README does not read `approved`) | scorecard goes on; public kind by G15-10 |
| 10-11 | `waiting for the owner: probe S rule`; `plan 10-11 stopped: G7-9 FAIL` | A, D | G7-3, G7-9 | task 1; task 2 | 10-15, 10-18, 10-20 need `public probes recorded` | `json-count` | owner; decision 46 |
| 10-12 | `legal scorecard: not built (cap not approved, owner decision 25: site-arms)` | C | G8-13, G16-12 | task 1, after the record is created; every later verify has the branch | 10-14, 10-16 not started (preconditions); 10-17, 10-19 close on their `no organisation L` lines | helper rows OS-12-1 to OS-12-3 | phase ends |
| 10-12 | `leader second run: not run (cap)`; `l4-bm25: not run (statistics not ready)`; `l5v-voyage-rerank-ts: not run (owner decision 32)`; `Reference A probe: not servable on R`; `not servable on R` | B | G8-10, G8-3, G5-10, G8-7 | tasks 2 and 3 | 10-20 (decision 21 when not servable); 10-21 (`Reference A: not servable on this corpus; Reference B is the only gate`) | helper row OS-12-3; `probe-a` | scorecard goes on |
| 10-12 | `plan 10-12 stopped: <rule> (<arm>)`; `plan 10-12 stopped: registered files`; `waiting for the owner: rows E-01 and E-02 (decision 32)` | D, A | V-11, V-6 | task 1; a second failure of a run in task 2 | 10-14, 10-16 need `site ladder recorded` | `run`, `bm25` | decision 46; owner |
| 10-13 | `G14: not met: no review route`; `G14: not met: no real set`; `G14: not met`; `G14: not met: ...`, each with `legal scorecard: not built (no real set, G14)`; `review station: not started` when the station never ran; `write W-13-1: not made (no real set)` | C | G14-8, G16-12 | task 1 (record created first); task 2 (station closed and its spend recorded first); task 3 passes on it | 10-20, 10-21, 10-23 not started | helper row OS-13-1 (two alternatives) | phase ends |
| 10-13 | `waiting for the owner: <rule> FAIL`; `plan 10-13 stopped: review search spend` | A, D | G14-6, V-14 | task 3 before the freeze; task 2 | 10-21 needs the freeze | `real-freeze`, `spend` | reviewer; decision 46 |
| 10-14 | `legal scorecard: not built (organisation L declined, owner decision 39)`; `legal scorecard: not built (cap not approved, owner decision 25: index-l)`; `legal scorecard: not built (G9-2 FAIL)` with `L ingest: not started (dry-run projection above the cap)` when nothing was embedded; `legal scorecard: not built (G9-3 FAIL)` with `leader on L: not started (lexical statistics not ready)` when the run was not started | C | G9-1, G9-2, G9-3, G16-12 | task 1 (record and price file first); task 2 exits A to E; tasks 2 and 3 pass on the line (preconditions) | 10-17: `terminology arms: not run (no organisation L)`; 10-19: `site rebuild arms: not run (no organisation L)`; 10-20 not started | helper rows OS-14-1, OS-14-2, OS-14-3 | phase ends |
| 10-14 | `identifier index: not run (no accepted pattern)`; `identifier index: not run (cap)`; `identifier filter: not run (index not kept)`; `identifier filter: not run (cap)`; `identifier filter: off until the reference-key capability exists`; `off until the reference-key capability exists`; `lexstats check (L): not needed (leader does not score with BM25)`; `not needed` | B | G9-5, G9-6 | task 3 verify branches | 10-17, 10-19 bases without the switches; 10-20 candidate lines | verify | scorecard goes on |
| 10-14 | `waiting for the owner: decision 25 (<cap id>)`; `waiting for the owner: rows E-01 and E-02 (decision 32)`; `plan 10-14 stopped: G9-7 FAIL` | A, D | V-14, G9-7 | task 1; task 3 | 10-17 needs `site L index recorded` | `sql-expect`, `isolation` | owner; decision 46 |
| 10-15 | `fine-tune data: not run (owner decision 32)`; `fine-tune data: not run (no consent)`; `fine-tune data: not run (cap not approved)`; `fine-tune data: not run (resource not admitted)`; `fine-tune data: not run (pilot failed, G12-3)` with `pilot: not started (projection above the cap)` when not started; `fine-tune data: not run (stage 1 projection above the cap)`; `fine-tune data: not run (query vectors above the cap)` after `query vectors: stopped (cap)`; `fine-tune data: not run (negatives audit failed)`; `fine-tune data: not run (...)`; `fine-tune data: not run` | B | G12-1, G12-3 | task 1 (record and price file first, D5-21); task 2; task 3 | 10-18: `training: not run (no fine-tune data)`; 10-20 precondition and candidate table | helper rows OS-15-1, OS-15-2, OS-15-3 | scorecard goes on without the fine-tune reading |
| 10-15 | `plan 10-15 stopped: A1 unmapped documents` (and the other assertion points) | D | G12-1 | task 1 | 10-18 | `train-only`, `nofn` | decision 46 |
| 10-16 | `prompt arm: not run (owner decision 32)`; `prompt arm: not run (cap not approved)`; `prompt arm: not run (...)`; `judge pass: not run (cap)` | B | G13-6 | task 2 (after the registration of task 1); task 3 | 10-20 precondition and candidate table | helper rows OS-16-1, OS-16-2 | scorecard goes on without the prompt |
| 10-17 | `terminology arms: not run (G6-8 not met)`; `terminology arms: not run (no importable source)`; `terminology arms: not run (no organisation L)`; `terminology arms: not run (cap not approved)`; `terminology arms: not run (...)` (also with the reason `BM25 serving not proven`) | B | G10-4 | task 1 NR branch, each reason cross-checked against its ground; tasks 2 and 3 pass on it | 10-19 precondition; `lexical dictionary: not run (no source kept)`; 10-20 | helper rows OS-17-1, OS-17-2, OS-17-3 | scorecard goes on without terminology |
| 10-17 | `source <n>: not run (import wrote nothing)`; `source <n>: not run (cap)`; `not run (not importable, G6-8)`; `terminology: no source kept`; `terminology union: not run (cap)`; `terminology dense: not run (no source kept)`; `terminology dense: not run (cap)`; `terminology dense: not run (...)`; `not made`; `write W-17-2: not made (one importable source)`; `write W-17-3: not made (no source kept)`; `write W-17-3: not made (one kept source)`; `write W-17-3: not made (cap)`; `write W-17-3: not made (...)`; `write W-17-4: not made (dense pair not run)`; `write W-17-4: not made (...)`; `write W-17-5: not made (the layer already holds the final build)` | B | G10-1, G10-4, G10-9, V-15 | tasks 2 and 3 verify branches | task 3 final layer; 10-19 base; 10-20 reads `terminology expansion: kept` or `not kept` | helper row OS-17-3; `owner-go` | scorecard goes on |
| 10-17 | `plan 10-17 stopped: G10-6 FAIL`; `waiting for the owner: rows E-01 and E-02 (decision 32)` | D, A | G10-6 | task 1 | 10-19 | `term-iso` | decision 46; owner |
| 10-18 | `training: not run (owner decision 32)`; `arms of E-07: not run (owner decision 32)`; `training: not run (owner)`; `training: not run (no fine-tune data)`; `training: not run (cap not approved)`; `training: not run (...)`; `scoring: not run (no model)`; `not asked (no model)`; `second base: not run`; `side arm: not run (owner decision 29)` | B | G12-1, G12-9, G12-10 | task 1 precondition and verify; tasks 2 and 3 | 10-20 precondition and candidate table | helper row OS-18-1 | scorecard goes on |
| 10-19 | `site rebuild arms: not run (no organisation L)` | B (on an outcome path) | G11-2 | task 1 first branch; tasks 2 and 3 pass on it | 10-20 not started (the outcome line stands) | helper rows OS-19-1, OS-19-2, OS-19-3 | phase ended at 10-12 or 10-14 |
| 10-19 | `structure: not run (no candidate profile)` with `rule set and header template: not written (no candidate profile)`; `not run (no candidate profile)`; `structure: not run (cap)`; `structure: not run (rules did not change the cut)`; `not run (rules did not change the cut)`; `structure: not run (BM25 serving not proven)`; `structure: not run (profile not servable per request)`; `not run (profile not servable per request)`; `stemming: not run (BM25 serving not proven)`; `lexical dictionary: not run (no source kept)`; `lexical dictionary: not run (BM25 serving not proven)`; `not run`; `G6-8 not met` (reason read from the terminology record) | B | G11-2, G11-4, G11-5 | task 1; task 2 (`rechunk-cut`, `profile-served`); task 3 | 10-20 candidate table | verify branches; `rechunk-cut` | scorecard goes on |
| 10-19 | `plan 10-19 stopped: rule set dry run`; `plan 10-19 stopped: G9-7 FAIL`; `waiting for the owner: rows E-01 and E-02 (decision 32)` | D, A | G11-2, G9-7 | task 1; task 3 | 10-20 needs `site structure recorded` | `sql-expect`, `isolation` | decision 46; owner |
| 10-20 | `waiting for the owner: decision 20 (b) needs a new commit of the gates`; `waiting for the owner: decision 21 (a) needs its own plan`; `public kind: none registered (row R-12 not admitted)` with `waiting for the owner: decision 44`; the candidate field `not asked` until the checkpoint | A | G15-10, V-14 | task 2; task 3 | 10-21 needs the registration | `decisions`, `candidate` | owner |
| 10-20 | `plan 10-20 stopped: G15-4` | D | G15-4 | task 2 | 10-21 | none | decision 46 |
| 10-20 | `legal candidate: none (the references are still scored)` | B | G15-9 | task 2 and 3 | 10-21 scores the references; verdict `no_gain` | `candidate`, `scorecard-files` | verdict |
| 10-21 | `read <arm>.real: not run (owner decision 32)`; `read <arm>.real: not run (cap)`; `read <arm>.real: not run (...)`; `read <arm>.<set>: not run (cap)`; `read <arm>.<set>: not run (failed)`; `read <arm>.golden-test: not run (cap)`; `public kind runs: not run (cap)`; `public kind runs: not run (failed)`; `public kind runs: not run (owner decision 32)`; `owner decision on the TEST read: not asked (no arm can run)`; `not asked (no arm can run)`; `not asked`; `restore: not needed (no deployment was made)`; `Reference A: not servable on this corpus; Reference B is the only gate` | B | G16-7, G16-8 | task 1 (caps and egress read first); task 2; task 3 | 10-23 precondition accepts the not-asked line | helper rows OS-21-1 to OS-21-5; `scorecard-runs` | verdict `no_gain` with the failing rule |
| 10-21 | `owner decision on the TEST read: hold` (a wait); outcome form `legal scorecard: not built (plan 10-21 stopped: owner hold on the TEST read; owner decision 46)` | A, C | G16-8, V-14 | task 1 checkpoint | 10-23 not started on `hold` | none | a later `go`, or decision 46 (b) |
| 10-22 | `source 1 reviewed: not importable`; `source 2 reviewed: not importable`; `source 3 reviewed: not importable`; `source <n> reviewed: not importable`; `not importable`; `source 2 reviewed: not used (owner decision 34)`; `source 2 reviewed: not used (resource not admitted)`; `G6-8: not met: no reviewer`; `not met`; `dry run files: 0 (G6-8 not met)` | B | G6-8, G6-10 | task 1; task 2 branch without an importable source | 10-17 not-run readings | `term-review`, `json-count` | scorecard without terminology |
| 10-22 | `plan 10-22 stopped: deployment changed twice` | D | G6-10 | task 2 | 10-17 needs `terminology build recorded` | none | decision 46 |
| 10-23 | `public kind (probe S, derived, retriever stack only): not run (cap)`; `public kind runs: not run (...)`; `not run (failed)`; `ship check vs reference A: not read (not servable)` | B | G16-7, G16-8 | task 1 | task 2 report | `verdict`, `public-kind` | verdict `no_gain` |
| 10-23 | `plan 10-23 stopped: manifest`; `plan 10-23 stopped: ship check input` | D | G16-2, G16-5 | task 1 | none | `verdict` | decision 46 |

Preconditions checked against this table (E5-1 sweep): 10-08 task 2; 10-10 task 2; 10-13 task 2; 10-14 tasks 1 to 3; 10-15 task 3; 10-16 task 1 (added in this revision); 10-17 task 1; 10-18 tasks 1 and 2; 10-19 task 1; 10-20 task 1 (added); 10-21 task 2; 10-22 tasks 1 and 2; 10-23 task 1. Every label a precondition names is in the table with the same wording, and every reading with which a depended-on plan can close is accepted by the precondition of the plan that reads its record or leads to "not started" on an outcome line.

---

## 4. Class 3: what a session writes and what recomputes it

| Line or count | Plan | Before | Now |
|---------------|------|--------|-----|
| `G2-1` to `G2-5` | 10-05 | `G2-3: (PASS\|FAIL)` accepted | all five must read PASS; FAIL is a stop that waits |
| `G3-1`, `G3-2`, `G3-5` | 10-06 | PASS or FAIL accepted | PASS required; G3-5 has no FAIL that closes |
| `G3-3`, `G3-4` | 10-06 | PASS or FAIL accepted | PASS, or `FAIL (<what>)` with the registered consequence (note under G3) |
| `G4-1` to `G4-6` | 10-07 | two rule ids grepped | one line per rule; fixed line for G4-6; no threshold, so no FAIL |
| `G5-7`, `G5-8` | 10-02 | `G5-7: (PASS\|FAIL)` accepted | both PASS required to close (`tiers` still computes G5-8) |
| `G5-9` | 10-03 | PASS required | unchanged; FAIL is labelled |
| `G6-8` | 10-17, 10-22 | PASS or FAIL | unchanged: FAIL is registered (`not importable`, `terminology arms: not run (...)`); now also the strata check |
| `G7-9`, `public-test documents read`, `public-dev documents read` | 10-11 | typed line | `json-count` on `runs/results.json`; PASS required |
| `G9-6` | 10-14 | PASS or FAIL | unchanged: FAIL requires `identifier filter: off until the reference-key capability exists` |
| `G9-7`, `G10-6` | 10-14, 10-19, 10-17 | PASS | PASS required; `tenant-data` query for the row counts; FAIL labelled |
| `G10-2`, `terminology cold load` | 10-17 | typed | `term-iso --cold` from the five traces |
| `entries after import (...)` | 10-17 | typed | `json-count` on the saved apply answers |
| `dry run issues`, `dry run files`, entries written 0 | 10-22 | typed | `json-count` on the saved answers; equal layer version before and after |
| `structure` reading, `structure cut` | 10-19 | `profile-served` only | also `rechunk-cut` |
| `import applied` | 10-13 | last line only | `atleast --sum --outputs` |
| `G14-3` | 10-13, 10-21 | typed PASS | `real-freeze --writable` |
| `G14-4`, `G14-5` | 10-13 | `real-freeze` | unchanged; `G14-6` now required PASS in the verify |
| `route check item key` | 10-13 | from a session query | registered query `review-item-keys`, read by `real-freeze` |
| `writable documents` | 10-13 | from a session query | registered query `tenant-documents` joined with the manifest |
| `attribute definitions in L`, tenant rows of E | 10-14, 10-19 | session query | registered query `tenant-data` (`sql-expect`) |
| `operator account: created (role only)` | 10-04 | typed | registered query `operator-account` (`sql-expect`) |
| `legal-candidate.json`, `egress register closed` | 10-20 | typed lines | `candidate` |
| `public-test queries`, complete rankings | 10-21, 10-23 | not checked | `public-kind`, `verdict`, `json-count` |
| ledger lines `.golden-test`, `.probe-s` | 10-21 | only `.real` checked | `scorecard-runs` checks the three sets |
| `actual <step>` of owner-started steps | 10-05, 10-06, 10-07, 10-11, 10-16, 10-21 | not checked | `owner-started --usage --prices` |
| `owner go <write id>` | 10-04, 10-13, 10-14, 10-17, 10-19 | typed | `owner-go` against the operations file |

Still session-written and carried: the ingest checks behind G2-3, G2-4, G2-5 (row counts) and G9-2 (section 9).

---

## 5. Class 4: cost of every step

"Twice" means: counted twice because a run that fails its checks is run once more (the attempt is kept and counted). Twins set `RAG_RERANKER=none` and so add question embeddings only. A provider-report window runs from the start of the step's first command to the end of its last; the report is saved after that.

| Step | List | Paid parts counted | Estimate | Usage source | Check |
|------|------|--------------------|----------|--------------|-------|
| OS-03-1 | 1 | 150 questions (input and output limits), one token per provider | about $0.20 | `response` | `auto-step`, `spend` |
| OS-03-2 | 1 | five paid dense arms over the subset and the questions | about $0.59 | `response` | `auto-step`, `spend` |
| OS-04-1 | 2 | none (a build) | none | none | `owner-started` |
| OS-04-2 | 2 | one question embedding, asked by the owner | under $0.01 | none (no cap line) | `owner-started` |
| OS-05-1 | 1 | embedding of the corpus | $1.60 to $2.10 (bound; bill near $0.40) | `computed` `sql_bytes`, `file_bytes` | `auto-step`, `spend --need` |
| OS-05-2 | 2 | 10 question embeddings, 5 answers | about $0.13 | `provider_report` | `owner-started --usage`, `spend --need` |
| OS-06-1 | 2 | 690 drafts, 60 spot checks, redrafts | about $12 | `response` | `owner-started --usage`, `spend` |
| OS-07-1 | 2 | exp2 embeddings, exp3 rerankers | exp2 about $2.60; exp3 uncertain | `response` (two usage files) | `owner-started --usage`, two `spend` |
| OS-11-1 | 1 | 500 documents x 8,192 tokens, 20 queries | at most $0.09 | `response` | `auto-step` |
| OS-11-2 | 2 | the full public-dev run | uncertain, cap $6.00 | `response` | `owner-started --usage`, `spend` |
| OS-12-1 | 1 | 2 runs x 20 questions, twice | under $0.01 | `computed` `query_bytes` | `auto-step` |
| OS-12-2 | 1 | the probe and up to six ladder runs, twice; two Voyage arms, twice; the BM25 twin | at most $1.25 | `query_bytes`; reranker tokens on the traces | `auto-step`, `spend --runs-under` |
| OS-12-3 | 1 | the leader once more, twice | at most $0.62 | as OS-12-2 | `auto-step`, `spend` |
| OS-13-1 | 2 | the reviewer's evidence searches | under $0.05, cap $0.50 | `provider_report` (the station key's whole life) | `owner-started`, `spend --need --shared-cap` |
| OS-14-1 | 1 | embedding of L | as OS-05-1 | `sql_bytes`, `file_bytes` | `auto-step`, `spend --need` |
| OS-14-2 | 1 | leader on L and its twin, twice; Voyage for the leader only | at most $0.62 | as OS-12-2 | `auto-step` |
| OS-14-3 | 1 | index arm, filter arm (whether or not it runs), 2 probe runs, twice | at most $1.22 | as OS-12-2 | `auto-step`, `spend --runs-under` |
| OS-15-1 | 2 | none (the consent grant) | none | none | `owner-started` |
| OS-15-2 | 2 | `generate`, the judge calls of `filter` | about $1.20 for `generate`; whole step uncertain | report file; `provider_report` | `owner-started`, `spend --need` twice |
| OS-15-3 | 2 | `generate`, `filter`, query vectors, `mine` | about $20; vectors under $0.10 | report file; `provider_report`; `jsonl_bytes` | `owner-started`, two `spend` |
| OS-16-1 | 2 | two runs of 100 cited answers; question embeddings; reranker of the leader; a repeat is a second declared stop | about $5.50 | traces (`run-usage`), `query_bytes` | `owner-started --usage`, `run`, `prompt-identity` |
| OS-16-2 | 2 | the judge model and the judge's embedding model, both on the judge's OpenRouter key | $6 to $12 | two `provider_report` lines | `owner-started --usage`, `spend --need` per model |
| OS-17-1 | 1 | 5 cold requests, 10 isolation requests, the base run, twice | at most $0.62 | as OS-12-2 | `auto-step`, `term-iso --cold` |
| OS-17-2 | 1 | up to four runs (sources, union), twice | at most $2.40 | as OS-12-2 | `auto-step` |
| OS-17-3 | 1 | the dense pair, twice; the dense run at three times the bytes plus 2,048 per question | at most $1.20 | as OS-12-2 | `auto-step`, `spend --runs-under` |
| OS-18-1 | 2 | the pod hours | at most $25.00 | `provider_report` (the host's bill) | `owner-started`, `spend --need` |
| OS-19-1 | 1 | the rechunk (dry-run total x one profile x two invocations), before-state run, structure run and twin, twice | at most $2.10 | `tool_tokens`; as OS-12-2 | `auto-step`, `rechunk-cut` |
| OS-19-2 | 1 | stemming run, dictionary run, their twins, one fresh off-side run, twice | at most $1.90 | as OS-12-2 | `auto-step` |
| OS-19-3 | 1 | two probe runs, twice | about $0.02 | as OS-12-2 | `auto-step`, `spend --runs-under` |
| OS-21-1 to 3 | 2 | per arm: retrieval and answer pass on the real set, judge model and judge embedding model, the golden v1 TEST read when the cap still covers it; query layer of Reference B by provider report | $5 to $15 an arm, cap $45.00 | traces; `provider_report` | `owner-started --usage`, `spend`, `scorecard-runs` |
| OS-21-4 | 2 | three stacks on the public-test part; bound checked before the first call | at most $4.00 | `response` | `owner-started --usage`, `spend`, `public-kind` |
| OS-21-5 | 2 | none (a build) | none | none | `owner-started` |

All sixteen List 1 estimates stay under $3.00, so no step changed its list. No cap changed.

---

## 6. Class 5: commands run as written

| Finding | Where | Fix |
|---------|-------|-----|
| Commands 2 to 5 of OS-05-1 and the `sql` call read variables only `env.sh` exports | 10-05 task 2 | each call begins with `source "$S/env.sh" &&`; `B` and `M` exported by `env.sh`; paths of saved files written out |
| A stack started in one call must outlive it | 10-05 task 1 | `stack.sh start` detaches with `setsid` and pid files; `stop` ends by pid file |
| `export P10_STEP=...` followed by the wrapper in a later call | 10-12, 10-14, 10-16, 10-17, 10-19, 10-21 | `P10_STEP=<step id> bash <wrapper> ...` on one line; 10-21 restore the same |
| Rechunk and identifier re-index without the ingestion switches | 10-19 task 2 | switches on the command's own line (D5-11) |
| Relex and statistics commands | 10-19 task 3 | each one call beginning with `source "$S/env.sh" &&`, its switch in front |
| Consent grant after a separate `source` | 10-15 task 1 | one command with the `source` prefix |
| Judge commands relied on the route default | 10-16, 10-21 | `RAG_EVAL_OPENAI_VIA=openrouter` on the command's own line |
| Time form the helper requires | every owner-started and write-run task | `YYYY-MM-DDTHH:MM` named in the label and in the owner's reply text |
| `uv run` without the offline flags | 10-10, 10-20, 10-21, 10-23 | `uv run --offline --frozen --directory eval` everywhere |
| One registered exception | 10-21 | the owner sources `score-env.sh` once and stays in that terminal, because the eval secret is written to no file (V-12) |
| Commands written with placeholders (`<tenant key of L>`) | 10-12, 10-14, 10-17, 10-19 | each says that the legal keys are fetched into the command's process; no variable from an earlier call is used |

Checked by script: no `<automated>` line and no command of a step reads `$P10_TENANT_*` without `env.sh` in the same call; no `export P10_STEP` remains.

---

## 7. Class 6: named design defects and documentation mismatches

B5-1 (strata), D5-15 (off side), D5-22 (stage 1 not cut), E5-2 (ledger lines), E5-3 (read order), E5-4 (complete rankings), C5-11 (cumulative floor): section 1. F5-5, F5-6 (10-VALIDATION), B5-7 (one figure), A5-4 (one statement), D5-25 (five lines), C5-15 (per key): section 1.

Found beside the issues and fixed:

- G10-1 said "the versions route must show at least one entry". The versions route returns versions and hashes and no count (read in the route code), so the count comes from the report in the apply answer. Restated in G10-1.
- 10-19 created the row of the candidate chunking profile before any go. It is now the first write of write run W-19-1.
- 10-13 imported the check item and the question batches without a go. They are write runs W-13-2 and W-13-3 onward.
- Decision 36 (b) and decision 38 (c) passed as "answered" although no plan can act on them. Both are waits now (section 2).
- The leader that is the DEV reference itself (`leader: l2-v2-dense`) made the helper demand a candidate file where 10-20 writes `legal candidate: none`. `candidate` now treats it as no selection; a selected prompt alone still makes a candidate file.

---

## 8. Substance additions, for the owner

Listed in full in the "Revision 5" bullet at the top of `10-GATES.md` (21 points). In short:

1. An approval is read per cap; a cap that is not approved covers nothing and has a named consequence.
2. Estimates are upper bounds; the List 1 figures are higher than in revision 4 (all under $3.00).
3. Provider-report windows end with the last command; a judge pass shows two models; "one at a time" is per key.
4. Four more registered read queries, five more check commands, decisions by value, one time form, one `uv` convention, no `.env*` in a run checkout.
5. New rule V-14 and new owner decision 46.
6. New rule V-15: write runs, one go each (decision 41 (a)).
7. New rule G16-12: the phase can end without a legal scorecard. **Decision 39 (b), which revision 4 described as "the identifier, terminology and structure arms then cannot run", now reads: no organisation L, so no legal scorecard in this phase.** The same holds for the caps `site-arms` and `index-l`, decision 1 rejected, G9-2 or G9-3 FAIL, no real set, and decision 46 (b).
8. A rule written PASS or FAIL closes its task only with PASS unless its FAIL is registered.
9. New not-run readings (list in the gates note, point 9).
10. to 18. G10-1, G10-2, G11-2 and G11-5, G12-3, G13-6, G14, G15-1 and G15-2, G16-7 and G16-8, G2-2 as described in section 1.
19. Decisions 36 (b) and 38 (c) are waits (section 2; gates note, point 19).
20. Three writes that had no go are write runs now: the check item and each question batch of 10-13, the profile row of 10-19 (gates note, point 20).
21. The ingest checks behind G2-3, G2-4, G2-5 and G9-2 are named as not yet registered (gates note, point 21; section 9).

No cap, seed, metric, keep-rule threshold or arm file changed.

## New owner decisions

- **Decision 46** (OWNER-STEPS Part 3): after a plan stops on a check no registered reading covers, the owner chooses (a) repair and run the task again, or (b) end the phase with the outcome line. No session answers it.
- Decision 41 is recorded as decided (a) in OWNER-STEPS Part 3, in 10-01 and wherever a plan read it. Its provenance is a relayed message, as for decision 45.

## New delta items (MILESTONE-DELTA.md, generic capabilities 35 to 40)

35 the rechunk report says which switches and rule set shaped the cut; 36 entry counts on the dictionary versions route; 37 a report-first mode for the promotion of labelled review items; 38 an admin page for the attribute schema; 39 a configuration interface that can start without writing an environment file; 40 usage of the judge's own embedding calls. Two pending corrections for the milestone files are added (decisions 41 and 46; the outcome line as the other possible end of Phase 10).

---

## 9. Carried to execution

One item. It is not half-fixed: the plans say exactly what the executor does, and the property the checker asked for is not claimed.

| Item | Plan, task | What is open | What the executor does | The check that would close it |
|------|-----------|--------------|------------------------|-------------------------------|
| C5-14, sweep | 10-05 task 3 (G2-3, G2-4, the row counts of G2-5, the lineage probe of task 2); 10-14 task 2 (G9-2) | These readings rest on read queries the executing session writes: files `ready` against manifest rows, stored hashes against manifest hashes, tenant keys, versions per lineage, document names of L against R. They are not among the eight registered queries, so the helper cannot recompute them | saves each query text and its unedited answer as a pair of files (`baseline/g2-queries/`, `runs/l-index/g9-queries/`) and names the pair beside the number it gave; the verifier runs the queries again | a ninth registered query (per organisation: source key, version, stored hash and status of every document version) and a helper command that compares its saved answer with `manifest.csv` and the rank manifests. It needs the column names of the version and hash fields read in the schema first, which this revision did not verify |

Rule V-12 says so in its revision-5 text, so no registered sentence claims more than the plans do.

---

## 10. Self-check results

| Check | Result |
|-------|--------|
| `python3 -I <scratchpad>/probe.py` | `ISSUES 0` (23 plans, 10 waves, 135 threat ids, 49 helper commands defined) |
| Helper parses (`ast.parse`) | ok |
| Every helper call of the plans and of OWNER-STEPS parsed with the helper's own argparse (`<scratchpad>/rev5/flagcheck5.py`, quote-aware) | 386 calls, all 49 commands used, 0 failures; 4 prose forms skipped (an ellipsis or a bare option name in running text) |
| `bash -n` on every `<automated>` | 69 of 69 pass |
| Decision coverage (`check.decision-coverage-plan`) | passed, 63 of 63 |
| `git diff --stat 495a5a30 -- configs` | empty; canonical hash prefix `2ba1e16ee41075c0` |
| `npm run config` / `npm run dev` in a run checkout step | none; they remain only at the owner's review station (10-13, OWNER-STEPS step 10) and in the sentences that forbid them |
| Preconditions against the stop table | done (end of section 3) |
| Step estimates: plan, index, OWNER-STEPS | first figure equal for all 34 steps (script) |
| Tasks per plan, `estimate.tasks`, `autonomous`, waves, same-wave file overlap, unique threat ids | probe: no issue; 10-10 is `autonomous: true` with no checkpoint; 10-02, 10-04, 10-07 keep four tasks |
| Fixture self-test of the helper (`<scratchpad>/p10-selftest/runall.sh`) | part 1: 164 cases, part 2: 28, part 3: 71, part 4: 147, part 5 (new): 137; 547 cases, 0 unexpected. Part 5 covers `owner-go`, `sql-expect`, `json-count`, `rechunk-cut`, `candidate`, `atleast --sum --outputs`, `term-iso --cold`, `decisions` by value, the cap and `.env*` checks of `preflight`, `spend` (status prefix, need by model, kept attempt), `run-usage --arm`, `owner-started --usage`, `real-freeze --writable`, `public-kind`, and 35 rows of the readings table (accepted and refused). Parts 2 and 4 gained cases for `scorecard-runs` (three sets) and `term-review --strata` |
| Edits outside the phase directory and `.planning/research/legal/` | none (`git status`) |

Scratchpad: `/tmp/claude-0/-home-user-myRAG/ccb0c3c1-9630-5d40-a7f5-272c54038879/scratchpad`.

---

## 11. Checker claims that are wrong or incomplete

- **D5-12 and C5-21, hint.** "`node scripts/config-server.js` ... no init-env" does not avoid the template file: `start()` in `scripts/config-server.js` calls `checkAndCreateEnvFile()` from `./init-env` itself (both honour `MYRAG_CONFIG_ROOT`). The evidence of the two issues is right; only the hinted repair would not have worked. It no longer matters, because the (b) branch is gone; it is recorded as capability 39 of MILESTONE-DELTA.
- **D5-16.** "the BM25 twins run through arm.sh with the same reranker": a twin file sets `RAG_RERANKER=none` (rule G8-3 part c; the plans write the twin so), so a twin calls no hosted reranker. The estimates were made upper bounds all the same, and the twin's question embeddings are counted.
- **C5-21, point (1)** is right and was verified again: no panel of the Config UI and no page of the application calls the attribute-schema route.
