# Phase 11: Finance Domain Site, plan index (plans 11-01 to 11-08)

**Status:** PROPOSED. Planning only, on branch `plan/phase-11-finance`, 2026-12-04. Nothing was run: no project exists, no call was made, nothing was spent. The plans are executed only after the owner approves them (owner decision 1).

**What these eight plans deliver:** the two finance projects and the owner's decisions; the licence and egress registers and the public identifier lists; a licensed three-language corpus split by issuer; the schema and the first deployment of `rag-fin` at `rag-fin.laoxiang.app`; the in-memory retriever comparison per language and per directed language pair; the baseline ingest into organisation R; golden set v1; the baseline evaluation with the failure report. They add no product code, no migration and no default. The later waves are listed under "Still later" and are planned after plan 11-07.

**Registered files** (read these first): `11-GATES.md` (rules V-1 to V-15, groups GS, G5, G1 to G4, the step table, the decision table, the exits), `11-OWNER-STEPS.md`, `checks/phase11_checks.py` with `checks/README.md`, `configs/`. Where this index repeats a table of the gates file, the gates file counts.

Short names: `P11` is this directory; `K` is `P11/checks/phase11_checks.py`; `REC` is `eval/reports/phase-11-live`; `PRIV` is `eval/golden/private/finance`; `$S` is a plan's scratch directory outside the repository.

## Rules for every plan

- **Target check (V-1).** Before every call to the Management API or the deployment: `python3 -I "$K" target` on the reference about to be used. Production, the medical project and the legal project are never read or written.
- **No text in git (V-2), no product path (V-3).** The final verify of every plan ends with `test -z "$(git ls-files eval/golden/private)"` and the product-path check of rule V-3. Scripts go to `ops/orchestrator-briefs` under `eval-finance/` with paths taken from arguments, pushed by fetch, rebase, retry (at most three times); the pushing task ends with `git fetch origin ops/orchestrator-briefs` and its verify calls `K on-branch`.
- **Registration proof (V-4).** `K pushed` before a run or a fetch; a run writes its starting commit to a `run-head` file. Plans run on `exec/11-NN` branches started from their dependency branches. No verify fetches.
- **Verifies are helper commands.** Every `<automated>` line is a chain of `K` commands that read record lines, saved answers and frozen files. No verify greps a sentence a session wrote; a fixed line is read by `K line`, a count by `K count`, `K nofn` or `K sql-expect`. Every task verify starts with `python3 -I "$K" stop-answers --ended 11-NN --allow-missing --record <record> 2>/dev/null || { ... ; }`; every plan's final verify starts with `K stop-answers --record <record>`. `<fails_when>` describes exactly the commands of its `<automated>`.
- **Decisions by value (V-12).** `K decisions <tokens>` with the accepted values of the table below; every other answer has its registered branch. No session picks an option.
- **Spend (V-5), preflight (V-6), step kinds (V-7).** One starter, one estimate and one source of the actual cost per step, the same in the task title, the task type, the record lines, the verify, the `autonomous` flag, the step table and `11-OWNER-STEPS.md` Part 3. An owner-started step is the owner's typed word; the session records `owner started <step id>: <UTC minute>` and `owner word <step id>: <word>`, then runs the preflight, then the commands.
- **Exits (V-8).** A task closes, waits, writes a registered not-run reading, writes a phase outcome, or stops and waits for decision 16. Only the lines of the gates file's section "Registered exits" are used. Every plan says what its continuation run writes after answer (a), and plan 11-05 what it closes after answer (b).
- **Operations log (V-9), write runs (V-10), egress (V-11).** As registered.
- **Commands carry their own environment (V-14).** `source "$S/env.sh" && <command>`; no `.env*` file in a run checkout; `npx next dev`, never `npm run dev`.
- **Lost container (rule G5-13).** Every plan that reads the corpus starts with "restore from the bucket or rebuild from the scripts and `manifest-public.csv`, then `K md-tables`".
- **Supply chain.** No plan adds a package to the repository. Scratch packages are installed in a scratch virtual environment, pinned, older than 14 days, and listed in the summary. Each threat table ends with `T-11-SC-NN` (NN the plan number), tied to the package files of the product-path check.
- **Threat ids** are unique in the phase: 11-01 `T-11-01` to `T-11-09`; 11-02 `T-11-10` to `T-11-19`; 11-03 `T-11-20` to `T-11-29`; 11-04 `T-11-30` to `T-11-39`; 11-05 `T-11-40` to `T-11-49`; 11-06 `T-11-50` to `T-11-59`; 11-07 `T-11-60` to `T-11-69`; 11-08 `T-11-70` to `T-11-79`.
- **Summaries** carry the headings "Gates run", "Not run" (with the reason), "Scratch packages", "Deviations", "Open owner items". Secrets come from the proxy or the session environment and are never written to a file, a log or a commit. Commit with plain `git commit` and explicit paths.

## Waves

| Wave | Plans | Theme |
|------|-------|-------|
| 1 | 11-01, 11-08 | Decisions, the two projects, access, build control; licence and egress registers, public identifier lists (no project needed) |
| 2 | 11-02, 11-04 | Corpus with the never-TRAIN marks; schema, catalog, first deployment, public address, accounts, smoke |
| 3 | 11-03, 11-05, 11-06 | In-memory first experiment; baseline ingest into R; golden set v1 |
| 4 | 11-07 | Baseline evaluation, comparisons, failure report, owner checkpoint |

## Plans

| Plan | Wave | Depends on | Autonomous | Requirements | Legal analogue | Summary |
|------|------|------------|------------|--------------|----------------|---------|
| 11-01 | 1 | (owner approval, decision 1) | no | SITE-01, DOM-14 | 10-01 | Decisions 1 to 15 recorded; projects created at the owner's word, creator recorded; access and target check; `rag-fin` without a git link, previews off, five variables, placeholder branch; read-back |
| 11-08 | 1 | none | yes | DOM-08, DOM-10 | 10-08 | Licence register, suitability lines, public identifier lists, egress register, Chinese issuer pages by decision 9; rules G5-1 to G5-9 |
| 11-02 | 2 | 11-01, 11-08 | yes | SITE-04, SITE-05, DOM-13 | 10-02 | Licence record and access probes, selection and download, conversion with tables kept, personal-data screen, split by issuer with marks and pairs, measurement, scripts published; rules G5-10 to G5-13 |
| 11-04 | 2 | 11-01 | no | SITE-02, SITE-03, ENV-08 | 10-04 | Schema, catalog checks, the D-13 pair, the owner's link and word, release push, public address, Auth URLs, sign-up, organisations R, L, E, operator account, smoke; rules GS-4 to GS-10 |
| 11-03 | 3 | 11-02 | yes | SITE-06 | 10-03 | First experiment in memory on TRAIN, nine cells, dense, lexical and rerank legs, cap $3; rules G1, G5-14 |
| 11-05 | 3 | 11-02, 11-04 | yes | SITE-07 | 10-05 | Baseline ingest into R with the repository as it is, doc type by decision 12, isolation probes through the local eval route; rules G2 |
| 11-06 | 3 | 11-02, 11-04 | no | SITE-08 | 10-06 | Golden v1: draft with surplus, machine checks, reviewer's sample, salted ids, two half files, freeze; rules G3 |
| 11-07 | 4 | 11-03, 11-05, 11-06 | no | SITE-09, SITE-10, DOM-07 | 10-07 | Export of R, arm 0, lexical arm, exp2, exp3 on DEV items per language and pair, failure report, hand-off note, owner checkpoint; rules G4 |

Plans 11-02, 11-04 and 11-07 have four tasks; each states in its objective that the tasks are one chain on one record, each the precondition of the next. Every other plan has three.

## Plan contracts

### 11-01 (wave 1; `depends_on: []`; `autonomous: false`; SITE-01, DOM-14)
- **Objective:** the owner's decisions and the two finance projects exist and are recorded; the session can operate the finance database and nothing else; `rag-fin` cannot build before the release.
- **Tasks:** 1 `checkpoint:human-action` "Owner approval, decisions and the two projects"; 2 `auto` "Access check, target check and operations log"; 3 `checkpoint:human-action` "`rag-fin` build control: settings, five variables, placeholder branch, read-back" (the owner's part is pasting the service role key, step O-4).
- **files_modified:** `REC/README.md`, `REC/operations.md`.
- **Record lines:** `supabase project created by`, `vercel project created by`, `finance reference sha256 prefix`, `project status`, `region`, `organisation plan`, `Postgres version`, `access verified`; `decision 1` to `decision 15` (caps as `decision 4 (<cap id>)` with `decision 4: recorded per cap`, rows as `decision 11 (<row id>)` with `decision 11: recorded per row`), `decisions recorded`; `supabase variables present`, `placeholder commit`, `placeholder branch: no git link, no build possible`, `deployments after the placeholder push: 0`, `vercel verified`. Optional: `owner confirmed <fact>: <value> [...]`.
- **Rules:** V-1, V-9, V-12, GS-1, GS-2, GS-3.
- **Commands:** `stop-answers`, `decisions` (also `--listed` for the lines that may still read `open`: 6, 7, 8, 13), `line`, `target` (`--first`, then `--projects`, `--operations`), `vercel-state --stage created`, `env-names --stage 11-01`, `branch-at`.
- **Owner steps:** O-1, O-2, O-3 (only on a failed access check), O-4.

### 11-08 (wave 1; `depends_on: []`; `autonomous: true`; DOM-08, DOM-10)
- **Objective:** every candidate resource and every vendor has one dated row; the public sets are judged by the suitability rule and their identifier lists exist, before any corpus file is taken.
- **Tasks:** 1 `auto` "Registration check and licence register"; 2 `auto` "Public identifier lists"; 3 `auto` "Data-egress register and the Chinese issuer pages".
- **files_modified:** `REC/resources.md`, `REC/egress.md`.
- **Record lines:** `gate commit`, `registered before run`, `licence register recorded: <n> rows`, one suitability line per set, `public-ids.json sha256`, `identifiers <set> <part>`, `identifiers moved to test by the cross-set rule`, `benchmark text kept: none`, `public identifier lists recorded`, `egress register recorded: <n> rows`, `evaluation runs send: public financial filings and reports and drafted questions only`, `Chinese issuer pages: ...`, `paid calls: none`, `project calls: none`, `registers recorded`.
- **Rules:** V-4, G5-1 to G5-9. Task 3 reads decision 9 from the README when it is there (rule G5-8); it never waits for plan 11-01.
- **Commands:** `stop-answers`, `pushed`, `register` (`--count-label`, `--prefix`), `public-ids`, `on-branch`, `line`, `decisions`.
- **Owner steps:** none.

### 11-02 (wave 2; `depends_on: [11-01, 11-08]`; `autonomous: true`; SITE-04, SITE-05, DOM-13)
- **Objective:** a reproducible, licensed corpus in three languages, converted to Markdown with tables kept, split by issuer before any question exists, with never-TRAIN marks and language pairs recorded; at most 20 M tokens.
- **Tasks:** 1 `auto` "Licence record, decisions and access probes"; 2 `auto` "Select and download"; 3 `auto` "Convert, screen, split, finalise"; 4 `auto` "Measure, record, publish scripts".
- **files_modified:** `REC/corpus.md` (and rows appended to `REC/resources.md` only under rule G5-8's second branch).
- **Record lines:** `licences confirmed`, `sources used`, `source C-01: ...`, `source C-02: ...`, `requests logged`, `download complete`, personal-data screen counts, `never-TRAIN groups`, `G5-10`, `groups train`, `groups dev`, `groups test`, `G5-11`, `paired documents`, `pairs <a>-<b>`, `split written`, `documents <code>`, `tokens <code>`, `groups <code> <split>`, `corpus tokens`, `languages at or below 20% of documents`, `language <code>: thin (...)`, `tables kept`, `tables without a header row`, `chinese script` counts, `manifest sha256`, `paid calls: none`, `project calls: none`, `corpus recorded`.
- **Rules:** V-4, G5-2, G5-6, G5-8 (second branch), G5-9 to G5-13. The issuer lists are a data file written and pushed before the first fetch; the request log starts with the first probe.
- **Commands:** `stop-answers`, `pushed`, `decisions` (`5`, `'9=a|c'`, `'10=a|b|c'`, `'15=a|b'`), `register --use eval`, `sha`, `public-ids`, `overlap`, `split-check`, `pairing`, `lang-shares`, `md-tables`, `on-branch`, `line`.
- **Owner steps:** O-5 (only when the contact was not given with the answers); waits of rule G5-12.

### 11-04 (wave 2; `depends_on: [11-01]`; `autonomous: false`; SITE-02, SITE-03, ENV-08)
- **Objective:** the finance database holds the schema of one trunk commit, closed to client roles; `rag-fin` runs exactly that commit at `rag-fin.laoxiang.app`; the owner can sign in and the empty site refuses.
- **Tasks:** 1 `auto` "Schema through the Management API"; 2 `auto` "Catalog checks, buckets, anon probes"; 3 `checkpoint:human-action` "Variables, the pair, the owner's link and word, release push (step OS-04-1)"; 4 `checkpoint:human-action` "Address, Auth URLs (W-04-1), sign-up, organisations and operator account (W-04-2), smoke (step OS-04-2)".
- **files_modified:** `REC/site.md`, `REC/operations.md`.
- **Record lines:** `schema commit`, `first-apply calls`, `re-apply calls`, `re-apply errors: 0`, `schema applied`, `client-executable functions`, `unexpected client-executable functions`, `anon probes refused: 6 of 6`, `catalog verified`, `deploy commit`, `owner confirmed git link`, `owner confirmed production branch` (when the saved answer lacks them), `owner started OS-04-1`, `owner word OS-04-1: release finance`, `deployments before the push: 0`, `deployed by owner word`, `deployment state: READY`, `public address verified: rag-fin.laoxiang.app`, `owner go W-04-1` or `write W-04-1: not made (token lacks the permission)`, `auth URLs verified`, `owner signed up`, `owner go W-04-2`, `organisations: 3`, `operator account: created (role only)`, `owner confirmed admin pages`, `owner started OS-04-2`, `owner word OS-04-2: smoke done`, four `smoke answer (...)` lines, `site smoke passed`.
- **Rules:** V-1, V-6, V-7, V-9, V-10, V-13, GS-4 to GS-10. Tasks 1, 2 and task 3 up to `ready for the release` may run before Legal's first deployment is finished; the link, the word and the push may not (rule GS-7).
- **Commands:** `stop-answers`, `target`, `decisions` (`'3=en|it|zh'`, `14=a`), `sql`, `schema-pair` (`applied`, `before-push`, `after-push`), `sql-expect` (`catalog`, `operator-account`, `site-tenants`), `grants`, `count`, `env-names --stage 11-04`, `vercel-state` (`created`, `linked`, `released`), `legal-finished`, `pushed --registered`, `preflight`, `owner-started`, `branch-at`, `owner-go --all W-04`, `auth-urls`, `line`.
- **Owner steps:** O-6 to O-12.

### 11-03 (wave 3; `depends_on: [11-02]`; `autonomous: true`; SITE-06)
- **Objective:** a first comparison of retrievers in memory on TRAIN questions, read per language and per directed pair, inside $3.00, with no database call.
- **Tasks:** 1 `auto` "Readiness, registration check, experiment script and subset"; 2 `auto` "Questions (automatic step OS-03-1)"; 3 `auto` "Arms, rerank leg and readings (automatic steps OS-03-2 and OS-03-3)".
- **files_modified:** `REC/prices-11-03.md`, `REC/exp1.md`.
- **Record lines:** `gate commit`, `registered before run`, `egress <row id>: ...`, `subset groups`, `subset chunks <code>`, `subset recorded`, `questions asked`, `cell <cell>: asked <n>, kept <n>`, `no-answer <code>: asked <n>, kept <n>`, `underpowered: ...`, `not read (cell below ...): ...`, `questions recorded`, `step OS-03-<n> started by the session`, `actual OS-03-<n>`, `total spend`, `database calls: none`, the `G1-4` to `G1-8` lines the helper prints, `parallel probe: ...`, `project calls: none`, `exp1 recorded`.
- **Rules:** V-4 to V-7, V-11, G5-13, G5-14, G1-1 to G1-9.
- **Commands:** `stop-answers`, `pushed --registered --run-head`, `decisions` (`4/exp1=approved`), `md-tables`, `egress`, `preflight`, `auto-step`, `spend --cap-id exp1`, `exp1-subset`, `exp1-cells`, `readings --rules g1`, `on-branch`, `line`.
- **Owner steps:** none unless a wait of rule V-7.

### 11-05 (wave 3; `depends_on: [11-02, 11-04]`; `autonomous: true`; SITE-07)
- **Objective:** the corpus is in organisation R, ingested by the repository as it is, complete, identical to the manifest, isolated, inside $3.00.
- **Tasks:** 1 `auto` "Backfill manifests, price file and the commands of the local stack"; 2 `auto` "Sample dry run, then the backfill (automatic step OS-05-1)"; 3 `auto` "Checks G2, isolation probes (automatic step OS-05-2), measurements, backup, stack stopped".
- **files_modified:** `REC/prices-11-05.md`, `REC/baseline-ingest.md`, `REC/operations.md`.
- **Record lines:** `corpus bytes`, `doc type`, `env.sh sha256`, `env files in the checkout: 0`, `stack ready`, `dry-run projection`, `step OS-05-1 started by the session`, `actual OS-05-1`, `backfill complete`, `manifest files`, `files ready`, `stored documents outside the manifest`, `files stored twice as current`, `G2-1` to `G2-6`, `step OS-05-2 started by the session`, `actual OS-05-2`, `embedding spend`, the G2-7 measurements, `backup sha256`, `local processes after the end: none running`, `baseline ingest recorded`.
- **Rules:** V-1, V-5 to V-9, V-11, V-13, V-14, G5-13, G2-1 to G2-8. Cleanup after answer (b): the local stack is stopped.
- **Commands:** `stop-answers`, `target`, `pushed --registered`, `decisions` (`4/baseline-ingest=approved`, `'12=a|b'`), `md-tables`, `egress`, `env-sh`, `sha`, `jsonl`, `atleast`, `doc-type`, `preflight`, `auto-step`, `sql`, `sql-expect --name org-counts`, `ingest-check`, `isolation`, `count`, `spend --cap-id baseline-ingest`, `line`.
- **Owner steps:** none unless a wait of rule V-7.

### 11-06 (wave 3; `depends_on: [11-02, 11-04]`; `autonomous: false`; SITE-08)
- **Objective:** golden set v1 in three languages with the six pairs, numeric items and four refusal kinds, machine-checked, reviewed on a sample by the named reviewer, frozen with its hashes.
- **Tasks:** 1 `checkpoint:human-action` "Drafting route, draft with surplus, machine checks (owner-started step OS-06-1)"; 2 `checkpoint:human-verify` "Human review"; 3 `auto` "Freeze v1".
- **files_modified:** `REC/prices-11-06.md`, `REC/golden.md`, `REC/operations-11-06.md`.
- **Record lines:** `drafting vendor rows`, `egress <row id>: ...`, `owner started OS-06-1`, `owner word OS-06-1: start golden draft`, `actual OS-06-1`, `draft complete`, `draft file sha256`, `machine checks recorded`, `G3-1` to `G3-8` (`G3-3` and `G3-4` may read `FAIL (...)`), `reviewed items`, `review recorded`, `sha256`, `dev file sha256`, `test file sha256`, `dev items`, `test items`, `items approved by a reader`, `manifest sha256`, `golden spend`, `golden v1 frozen`.
- **Rules:** V-5 to V-9, V-11, G5-13, G3-1 to G3-8.
- **Commands:** `stop-answers`, `pushed --registered --run-head`, `decisions` (`4/golden-draft=approved`, `'6=a|b|c|d'`, `'7=a|b'`, `8`, `13=a`), `md-tables`, `egress`, `preflight`, `owner-started`, `spend --cap-id golden-draft`, `jsonl`, `sha`, `golden-cells`, `golden-review`, `golden-freeze`, `items`, `line`.
- **Owner steps:** O-13, O-14.

### 11-07 (wave 4; `depends_on: [11-03, 11-05, 11-06]`; `autonomous: false`; SITE-09, SITE-10, DOM-07)
- **Objective:** the baseline and the in-memory comparisons are read on DEV items per language and per pair; every arm-0 miss has a cause; the owner knows which later waves the baseline supports.
- **Tasks:** 1 `auto` "Registration check and export of R"; 2 `checkpoint:human-action` "Arms 0 and 1, exp2 and exp3 (owner-started step OS-07-1)"; 3 `auto` "Failure report, priorities and the hand-off note"; 4 `checkpoint:human-verify` "Owner checkpoint".
- **files_modified:** `REC/prices-11-07.md`, `REC/baseline-eval.md`, `REC/operations.md`, `P11/handoffs/11-07-capability-gaps.md`.
- **Record lines:** `gate commit`, `registered before run`, `chunks exported`, `dev items loaded: <n> of <n>`, `export recorded`, `egress <row id>: ...`, `owner started OS-07-1`, `owner word OS-07-1: start exp2 exp3`, `exp2 index chunks`, `exp2 index tokens`, `exp2 spend`, `exp3 spend` or `exp3: not run (...)`, `actual OS-07-1`, the `G4-2` to `G4-5` lines the helper prints, `G4-1` and `G4-6` lines, `not read (cell below 30): ...`, `arms recorded`, `arm-0 misses at rank 10`, `cause <name>`, `misses <cell>`, `priority S`, `P`, `X`, `T`, `failure report recorded`, `hand-off note sha256`, `owner checkpoint recorded`.
- **Rules:** V-1, V-4 to V-9, V-11, G5-13, G4-1 to G4-9. Operations lines carry the purpose prefix `11-07`.
- **Commands:** `stop-answers`, `target`, `pushed --registered --run-head`, `decisions` (`4/exp2=approved`, `4/exp3`), `md-tables`, `sql`, `sql-expect --name org-counts --lines`, `items`, `nofn --need-expected`, `egress`, `preflight`, `owner-started`, `spend --cap-id exp2`, `spend --cap-id exp3 --allow-none --paid-results`, `readings --rules g4` (once on exp2's results, once on exp3's), `miss-causes`, `sha`, `line`.
- **Owner steps:** O-15, O-16.

## Paid and live steps (rule V-7)

Nine steps in five plans: five automatic, four owner-started. Plans 11-01, 11-02 and 11-08 hold none. Every step begins with `K preflight --step <step id> ... | tee PRIV/preflight/preflight-<step id>.txt`; nothing of a step starts unless the saved output ends `ok preflight`.

| Step | Plan, task (type) | Kind | What it is | Estimate before the step | Cap | Actual cost afterwards | Check |
|------|-------------------|------|-----------|--------------------------|-----|------------------------|-------|
| OS-03-1 | 11-03, 2 (auto) | automatic | provider check and question generation | at most $0.97: 1,020 calls × (1,500 input and 220 output tokens) | `exp1` $3.00 | `response` lines, one per call | `auto-step --usage`, `spend --cap-id exp1` |
| OS-03-2 | 11-03, 3 (auto) | automatic | dense arms (lexical and fusion arms are free) | at most $0.80: the token count of the subset texts per model, counted before the run | `exp1` | `response` lines | `auto-step --usage` |
| OS-03-3 | 11-03, 3 (auto) | automatic | rerank leg | at most $0.46 per reranker: kept questions × 50 passages | `exp1` | `response` lines | `auto-step --usage`, `spend --steps OS-03-1 OS-03-2 OS-03-3` |
| OS-04-1 | 11-04, 3 (checkpoint:human-action) | owner-started, word `release finance` | the first deployment of `rag-fin` | no metered spend | none | none | `owner-started --preflight-dir`, `vercel-state --stage released` |
| OS-04-2 | 11-04, 4 (checkpoint:human-action) | owner-started, the owner's own act, reply `smoke done` | four smoke questions on the public address | under $0.01 | no cap line | none | `owner-started --preflight-dir` |
| OS-05-1 | 11-05, 2 (auto) | automatic | local stack, sample dry run, backfill into R | 1.35 × `corpus bytes` at the embedding price: $1.90 to $2.50 at the size stop; billed near $0.50 | `baseline-ingest` $3.00 | `computed`: `sql_bytes`, `file_bytes` | `auto-step --usage`, `spend --need OS-05-1:computed` |
| OS-05-2 | 11-05, 3 (auto) | automatic | ten isolation requests through the local eval route | under $0.01: the bytes of the ten questions | `baseline-ingest` | `computed`: `jsonl_bytes` | `auto-step --usage`, `spend --cap-id baseline-ingest --need OS-05-2:computed` |
| OS-06-1 | 11-06, 1 (checkpoint:human-action) | owner-started, word `start golden draft` | draft, spot check, redrafts | about $27: about 1,140 drafts × $0.020, 95 spot-check reads, one redraft | `golden-draft` $30.00 | `response` lines of `golden_draft.py` | `owner-started --usage --prices`, `spend --cap-id golden-draft` |
| OS-07-1 | 11-07, 2 (checkpoint:human-action) | owner-started, word `start exp2 exp3` | arm 0's question embeddings, exp2, exp3 | exp2 up to $5.00 (at most 12 M index tokens per model); exp3 up to $5.00 (about 8 M tokens per reranker) | `exp2` $5.00, `exp3` $5.00 | `response` lines, one usage file per cap | `owner-started --usage --prices`, `spend --cap-id exp2`, `spend --cap-id exp3` |

No step is split or made smaller to get under $3.00. An automatic step whose binding estimate is $3.00 or more waits for the owner (rule V-7).

## Owner decisions (rule V-12)

Asked in one reply before plan 11-01 (`11-OWNER-STEPS.md` Part 2); decision 16 only when a plan stops. The registered table is in `11-GATES.md`.

| # | Question | Options | Recommendation | Read by | What each answer leads to |
|---|----------|---------|----------------|---------|---------------------------|
| 1 | Approve plans 11-01 to 11-08 | approve / change / reject | approve | 11-01 | approve: start. change: wait `plan revision (decision 1)`. reject: `finance scorecard: not built (plans not approved, owner decision 1)` |
| 2 | Who creates the projects | (a) a session at the word `create finance projects` / (b) the owner creates `myrag-finance`, the session `rag-fin` | (a) | 11-01 | the creator lines of rule GS-1 |
| 3 | Primary language | en / it / zh | en | 11-04, 11-05 | the value of `RAG_PRIMARY_LANGUAGE` |
| 4 | Caps, one line each: `exp1` $3, `baseline-ingest` $3, `golden-draft` $30, `exp2` $5, `exp3` $5 | approved / not approved | approved, all five | 11-03, 11-05, 11-06, 11-07 | not approved: `exp1` → `first experiment: not run (cap not approved)`; `exp3` → `exp3: not run (cap not approved)`; `baseline-ingest`, `golden-draft`, `exp2` → phase outcome `cap not approved, owner decision 4: <cap id>` |
| 5 | SEC contact for the User-Agent | (a) the owner supplies one / (b) none | (a) | 11-02 | (b): `source C-01: not used (owner decision 5 (b))` |
| 6 | The reviewer's languages | (a) it and en / (b) zh and en / (c) zh and it / (d) all three | (a) | 11-06 | which items the reviewer may mark; open: task 2 of 11-06 waits |
| 7 | Third-language items | (a) a second reader / (b) machine-checked only | (b) | 11-06 | (a): marks with `reader: second` count. (b): those items keep marker `m` |
| 8 | Review sample size | a number of at least 150 | 300 | 11-06 | the least number of usable marks |
| 9 | Chinese shortfall (A-03) | (a) start thin / (b) wait for a permission / (c) as (a) and read issuer pages | (c) | 11-02, 11-08 | (a), (c): Chinese is `thin (owner decision 9)`; (b): 11-02 waits; (b), (c): rule G5-8 |
| 10 | ESEF filings (row C-02) | (a) evaluation only / (b) serving and training too / (c) leave out | (a) | 11-02 | (c): `source C-02: not used (owner decision 10 (c))` |
| 11 | Evaluation text to vendor rows E-01 to E-06, one line each | yes / no | yes, all six | 11-03, 11-05, 11-06, 11-07 | no: the arm is `not run (owner decision 11)`; rows that carry a plan: rule V-11 |
| 12 | Forced doc type | (a) `financial_report` / (b) none (`general`) | (a) | 11-05 | the doc type rule G2-6 reads |
| 13 | Golden v1 counts | (a) as registered / (b) other counts | (a) | 11-06 | (b): wait until a new commit of the gates file registers them |
| 14 | Admin writes | (a) the session with an operator account after a go / (b) the owner | (a) | 11-04 | (b): wait `plan revision for decision 14 (b)` |
| 15 | Groups of bodies that are not companies | (a) per report series or document family / (b) per body | (a) | 11-02 | the group rule of G5-11; (b) can leave a language below the group floor |
| 16 | After a stop | (a) repair and run again / (b) end the phase | none: the owner's own call | the plan that stopped | rule V-8, exit D |

## Write runs (rule V-10)

| Write run | Plan, task | What is written | Report shown before the go (counts only) | Check afterwards |
|-----------|-----------|-----------------|------------------------------------------|------------------|
| W-04-1 | 11-04, task 4 | `site_url` and `uri_allow_list` of the Auth configuration | the two values now and the two values to set | `auth-urls` on the saved read; `owner-go`. Not made when the token lacks the permission: the owner sets them (step O-9) and the same read is checked |
| W-04-2 | 11-04, task 4 | the operator account; admin rows of the operator account and of the owner's account; organisations R, L, E; membership rows | 1 account, 2 admin rows, 3 organisations, the membership rows | `sql-expect --name operator-account`, `sql-expect --name site-tenants`, `owner-go --all W-04` |

A write run that must be made again takes the next free id (`W-04-3` on).

## File ownership

No two plans of one wave write the same file. A file written by two plans has a dependency path between them.

| File | Created by | Later written by |
|------|------------|------------------|
| `REC/README.md` | 11-01 | none (a later decision is recorded in the asking plan's own record) |
| `REC/operations.md` | 11-01 | 11-04 (wave 2), 11-05 (wave 3), 11-07 (wave 4) |
| `REC/resources.md`, `REC/egress.md` | 11-08 | 11-02 appends issuer rows to `resources.md` only under rule G5-8's second branch |
| `REC/corpus.md` | 11-02 | none |
| `REC/site.md` | 11-04 | none |
| `REC/prices-11-03.md`, `REC/exp1.md` | 11-03 | none |
| `REC/prices-11-05.md`, `REC/baseline-ingest.md` | 11-05 | none |
| `REC/prices-11-06.md`, `REC/golden.md`, `REC/operations-11-06.md` | 11-06 | none |
| `REC/prices-11-07.md`, `REC/baseline-eval.md` | 11-07 | none |
| `P11/handoffs/11-07-capability-gaps.md` | 11-07 | none |
| `P11/11-GATES.md`, `P11/11-OWNER-STEPS.md`, `P11/checks/`, `P11/configs/` | the planner | no plan (rule V-4) |

Private paths, one owner each: `PRIV/site/` (11-01 writes `project-ref.txt` and its saved answers with the suffix `.created`; 11-04 writes every other file there), `PRIV/preflight/` (one file per step), `PRIV/corpus/` (11-02; `PRIV/corpus/backfill/` 11-05), `PRIV/exp1/` (11-03), `PRIV/baseline/` (11-05), `PRIV/golden/` (11-06), `PRIV/exp2/` and `PRIV/exp3/` (11-07). On `ops/orchestrator-briefs` under `eval-finance/`: 11-08 `public_ids.py`, `public-ids.json`; 11-02 `sources.json`, `select.py`, `fetch.py`, `convert.py`, `keys.py`, `finalize.py`, `measure.py`, `manifest-public.csv`; 11-03 `exp1.py`; 11-04 `apply_schema.py`, `anon_probes.py`; 11-05 `backfill_manifests.py`, `stack.sh`, `probe_g25.py`; 11-06 `golden_draft.py`, `golden_freeze.py`; 11-07 `export_r.py`, `exp2.py`, `exp3.py`, `failure_report.py`.

## Requirement coverage

| Requirement | Covered now by | Note |
|-------------|----------------|------|
| SITE-01 | 11-01 | creation at the owner's word, creator recorded (D-01) |
| SITE-02, SITE-03, ENV-08 | 11-04 | the re-point at go-live is a later wave |
| SITE-04, SITE-05 | 11-02 | |
| SITE-06 | 11-03 | |
| SITE-07 | 11-05 | |
| SITE-08 | 11-06 | |
| SITE-09 | 11-07 (partial) | in-memory arms on DEV; the site arms are a later wave |
| SITE-10 | 11-07 | finance causes of rule G4-7 |
| SITE-11, SITE-12 | later wave | the settings decision and go-live need the scorecard |
| DOM-01, DOM-02, DOM-03, DOM-04, DOM-05, DOM-06, DOM-09 | later wave | the finance scorecard; `configs/f0-default.json` (Reference A) is written and hashed now |
| DOM-07 | 11-07 and rule V-3 of every plan | the hand-off note of rule G4-9 |
| DOM-08, DOM-10 | 11-08 | closed by the configuration record of a later wave |
| DOM-11 | later wave (partial now: 11-03, 11-07) | candidates enter as in-memory arms with gates registered first; site arms later |
| DOM-12 | later wave (partial now: 11-08) | suitability lines, and the recorded reason no Italian and no Chinese finance set fits |
| DOM-13 | 11-02 | never-TRAIN marks; the subset of 11-03 is TRAIN only (rule G5-14) |
| DOM-14 | 11-01 | caps approved first, one line each; the in-memory experiment comes before the full runs |

## Can start before Legal's first deployment is finished (11-CONTEXT A-02)

"Finished" means: `10-04-SUMMARY.md` exists on `origin/main` or `origin/exec/10-04`, or the finance README carries `legal first deployment finished: <UTC minute>, relayed by the orchestrator` (rule GS-7, command `legal-finished`).

| Plan or task | Before? | Why |
|--------------|---------|-----|
| 11-01, 11-08 | yes | the finance projects and public pages only |
| 11-02, 11-03 | yes | public sources and the proxy; no database |
| 11-04 task 1, task 2 | yes | writes to the finance database only |
| 11-04 task 3 up to `ready for the release` | yes | variables, the pair committed, the checks that need no owner line; nothing is linked or pushed |
| 11-04 task 3 from the owner's link on; task 4 | **no** | the link, the word and the push are the first deployment |
| 11-05, 11-06, 11-07 | no | they depend on 11-04 |

## Still later (planned after plan 11-07)

- Site route tracer and the query-side ladder on R (v2 dense, lexical, BM25, reranker).
- Organisation L: the second ingest that takes every rebuild and all tenant data; the storage projection is redone from plan 11-05's measured size first.
- Terminology: the three-language dictionary, its import, the lexical dictionary arm and the expansion arms.
- Tables: row serialisation, header repeat by profile, table lookup. Quantity tokens (`RAG_LEXICAL_QUANTITY`). Calculation tool and check.
- Query translation and the translated refusal floor; document translation. Each registers, before it runs, which pairs it can move at the measured document shares (A-05).
- Embedding on the site (a global profile re-embed, the `voyage-finance-2` binding on English documents); a reranker on the site; `RAG_REGISTRY_TEXTS`.
- Section rules and attributes for annual reports; fine-tuning; the finance system prompt with the "no investment advice" notice.
- The reviewer's real set (it needs a computer: the review panel is not served by the deployed site), `configs/gate-population.finance.json`, Reference B, the scorecard registration, reads and verdict, the owner's settings decision, go-live.
- Chinese issuers' reports, when a route is admitted by rule G5-8 or by a permission: added as new groups, never by a new split of the existing ones.
- A Docling sidecar host; `myrag-staging`.
