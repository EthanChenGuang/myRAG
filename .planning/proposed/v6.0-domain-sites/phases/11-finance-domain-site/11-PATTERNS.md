# Phase 11: Finance Domain Site - Pattern Map

**Mapped:** 2026-12-04
**Branch read:** `plan/phase-11-finance`; Legal's open deployment read with `git show origin/exec/10-04:<path>`; Legal scripts read from `origin/ops/orchestrator-briefs` (`eval-legal/`)
**Files analysed:** 44 (plan and gate documents, helper, configs, records, scratch scripts) for plans 11-01 to 11-08
**Analogs found:** 44 / 44 (all in Phase 10; 6 need a finance-specific rewrite, listed under "No direct analog")

Phase 11 adds no product code. Nothing was run for this map. Short names used below:

- `P10` = `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site`
- `P11` = `.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site`
- `R10` = `eval/reports/phase-10-live`, `R11` = `eval/reports/phase-11-live`
- `K10` = `P10/checks/phase10_checks.py` (3,275 lines), `K11` = `P11/checks/phase11_checks.py`

All analog paths are git-tracked on this branch (`git ls-files` checked), except `site.md` and `10-04-CHECKPOINT.md` (tracked on `origin/exec/10-04` only) and `eval-legal/*` (tracked on `origin/ops/orchestrator-briefs` only).

Executed in Legal so far: 10-01, 10-08, 10-02, 10-03 (summaries exist) and 10-04 tasks 1 to 3 in part (deployment READY; domain, sign-up and task 4 open). 10-05, 10-06 and 10-07 have not run, so their patterns are plan text only.

---

## 1. File map

### 1a. Substitutions that apply to every file

| Legal | Finance |
|---|---|
| `10-legal-domain-site`, plan ids `10-NN`, threat ids `T-10-*` | `11-finance-domain-site`, `11-NN`, `T-11-*` |
| `myrag-legal`, `rag-leg`, `legal-site-release`, `rag-leg.laoxiang.app` | `myrag-finance`, `rag-fin`, `finance-site-release`, `rag-fin.laoxiang.app` |
| `eval/reports/phase-10-live/` | `eval/reports/phase-11-live/` |
| `eval/golden/private/legal/` | `eval/golden/private/finance/` (already git-ignored: `.gitignore:74` covers `eval/golden/private/`) |
| `eval-legal/` on `ops/orchestrator-briefs` | `eval-finance/` |
| `.planning/research/legal/OWNER-STEPS.md` | `P11/11-OWNER-STEPS.md` (CONTEXT names it in the phase directory) |
| forbidden references: production `ppvywaxrycaxrtrrditl`, medical `fsgaeysipkukqoocgzbx` | the same two, plus the legal project (D-01). Legal's plain reference is not in git (only its SHA-256 prefix `aa0159ea`, `R10/README.md:11`), so the third comparison is by hash prefix, or the plain reference comes from the orchestrator ledger at run time |
| `legal scorecard: not built (<reason>)` | `finance scorecard: not built (<reason>)` |
| `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it` | the three registry codes of `config/rag/language-packs.json` (`zh`, `en`, `it`); primary language by owner decision, recommendation `en` (D-06) |
| document group = one act with its versions; tiers A, A-hist, B, C, D | document group = the issuer (all years, all language versions); strata = language and document kind (D-20) |
| one language, no pairs | per language and per directed pair: zh→it, zh→en, it→zh, it→en, en→zh, en→it (D-30, D-35) |
| article text | tables kept as Markdown tables; numeric items (value read, value computed) (D-19, D-35) |
| golden id `lg1-<type>-<h\|m>-<serial>-<salt>` | a finance prefix (suggest `fn1-`), finance type codes fixed in `11-GATES.md` |

### 1b. Phase-directory files

| New file | Role | Closest analog and what to copy | What changes for finance |
|---|---|---|---|
| `P11/11-PLAN-INDEX.md` | plan index | `P10/10-PLAN-INDEX.md`: "Rules for every plan" (lines 28-41), Waves (43-56), Plans (58-84), Paid and live steps (86-148), Step kinds and estimates (150-189), Exits (191-232), Write runs (234-255), File ownership (257-290), Requirement coverage (292-322), Still later (324-332) | 8 plans in 4 waves (1: 11-01, 11-08; 2: 11-02, 11-04; 3: 11-03, 11-05, 11-06; 4: 11-07). Drop the revision history paragraphs (lines 3-26). Add the D-15 rule: the push task of 11-04 waits for Legal's first deployment. "Still later" lists the arms of the CONTEXT "Deferred" section |
| `P11/11-GATES.md` | pre-registration | `P10/10-GATES.md`: header and common definitions (1-25), G1 (27-38), G2 (40-49), G3 (51-65), G4 (67-86), vocabulary V-1 to V-15 (92-110), G5 (112-127) | Section 3 and 4 below list every value that is legal. Write the V rules in their final form (Legal's carry "Revision N" layers; the last restatement of each is the rule). G1 and G4 read per language and per directed pair; G3 composition per language, pair and numeric type; G5 suitability names three languages (D-26) and the finance sets |
| `P11/11-OWNER-STEPS.md` | owner steps, decisions, step lists | `.planning/research/legal/OWNER-STEPS.md` Part 1 (14-119), Part 2 variable names (121-137), Part 3 decision table (139-218), Part 6 lists (375-446; `**List 1.` at 389, `**List 2.` at 408) | The helper parses Part 6 literally: a line starting `**List 1.` then one starting `**List 2.`, bullets `- OS-NN-N: ...` (`K10:250-262`). Keep that shape. Every owner step is a link, a field, a value or a typed word (D-12) |
| `P11/11-01-PLAN.md` to `11-08-PLAN.md` | plans | `P10/10-01-PLAN.md` to `10-08-PLAN.md`, one to one (section 2) | per plan below |
| `P11/checks/phase11_checks.py` | check helper | `K10` | section 4 |
| `P11/configs/README.md` | registered-file list with hashes | `P10/configs/README.md` (lines 1-25: usage rules and the "Registered now" table) | Only what the first eight plans need. `pushed` reads `configs/` as a registered path (`K10:204-205`), so the directory must exist and be committed |
| `P11/configs/f0-default.json` | Reference A (D-39) | `P10/configs/l0-default.json` (three sorted keys `env`, `name`, `overrides`; `overrides` is `{}`) | Same content apart from `name`; D-39 says "plus only what the site needs to run at all", so decide whether the three-language pair is added and write the hash before any run |
| `P11/configs/f2-v2-dense.json` | the D-31 baseline through the application | `P10/configs/l2-v2-dense.json` | `RAG_SUPPORTED_LANGUAGES` and `RAG_PRIMARY_LANGUAGE` values; translation switches stay `false` / `off` (D-07) |
| `P11/configs/gate-population.finance.json` | gate population | `P10/configs/gate-population.legal.json` (byte-identical content: `min_items` 100, `mode` `real`, three provenances) | file name only; may wait for the scorecard wave |

### 1c. Records under `eval/reports/phase-11-live/`

One file, one owner plan (`P10/10-PLAN-INDEX.md:257-275`).

| New file | Plan | Analog (shape to copy) | What changes |
|---|---|---|---|
| `README.md` | 11-01 | `R10/README.md`: Projects (7-12), Access check (14-23), Vercel facts (25-46), Decisions (48-97), Asked later (101-103) | project names; creator line by D-01 (section 5, L1); build rule and `ONNXRUNTIME_NODE_INSTALL_CUDA` read as facts (D-08, D-09); finance decision numbers; cap ids of the first eight plans only |
| `operations.md` | 11-01, then 11-04, 11-05, 11-07 | `R10/operations.md`: header 1-9, table header 11-12, rows 13-33, closing statement 35 | hashed finance reference; one table header for the whole file (L18) |
| `resources.md` | 11-08 | `R10/resources.md`: lines 1-8 (purpose, `gate commit`, `registered before run`), register table header line 14, suitability section 46-57, identifier lists 59-81 | rows are the Brief 3 candidates (D-23); a `language` cell can hold three codes; suitability condition 1 is "one of the three languages" (D-26) |
| `egress.md` | 11-08 | `R10/egress.md`: header, table header (11 columns), closing lines `evaluation runs send: ...` and `egress register recorded: <n> rows` | "public financial filings and drafted questions"; a translation vendor row is needed only by later arms |
| `corpus.md` | 11-02 | `R10/corpus.md`: copied decisions (5-10), Licences (14-31), Selection and download (33-65), Conversion, screen and split (67-96), Measured corpus (98-128), attribution (130-136), closing `corpus recorded` (140) | per-language and per-kind counts instead of tiers; pairing count (documents with an official second-language version); measured language shares (D-22); table count kept through conversion |
| `prices-11-03.md`, `exp1.md` | 11-03 | `R10/prices-10-03.md` (bare price lines 18-24, estimates 28-49); `R10/exp1.md` (5-6, Readiness 10-14, Egress 17-22, steps 31-34 and 68-72, Readings 119-138, closing 149) | one reading line per arm per language and per directed pair; candidates of D-30 |
| `site.md` | 11-04 | `origin/exec/10-04:eval/reports/phase-10-live/site.md`: Task 1 schema (lines 7-177), Task 2 catalog (179-215), Task 3 deployment (217-227) | adds the D-13 pair (`schema sha`, `deploy sha`) before the push; migration names `finance_<file stem>`; smoke in the primary language (corrected 2026-12-04, gate amendment 1: the strict refusal comes in the language of each question, 11-CONTEXT A-19) |
| `prices-11-05.md`, `baseline-ingest.md` | 11-05 | plan text only: `P10/10-05-PLAN.md` tasks at 89, 119, 153 | default processing profile, no forced `contract_legal` (D-31); one document per fiscal year, amended filings as versions |
| `prices-11-06.md`, `golden.md`, `operations-11-06.md` | 11-06 | plan text only: `P10/10-06-PLAN.md` tasks at 89, 130, 154 | composition by language, pair, numeric type; reviewer of two languages plus the third-language rule (D-36) |
| `prices-11-07.md`, `baseline-eval.md` | 11-07 | plan text only: `P10/10-07-PLAN.md` tasks at 98, 119, 152, 173 | tables per language and per pair; failure causes for finance (section 4) |

### 1d. Scratch scripts and lists on `ops/orchestrator-briefs` under `eval-finance/`

| New file | Plan | Analog on `origin/ops/orchestrator-briefs` | What changes |
|---|---|---|---|
| `public_ids.py`, `public-ids.json` | 11-08 | `eval-legal/public_ids.py` (docstring 1-7: identifiers only, streamed, exit 2 on a short list; constants `UA`, `GAP = 1.0`, `SETS`, `EXPECTED`) | the finance sets admitted by the register; identifier = the public set's document key (filing id, ticker and year, or report name), normalised to the manifest's `source_key` |
| `select.py` | 11-02 | `eval-legal/select.py` (seed constant, `stratified()` quota helper, lists excluded before the draw) | strata are language × document kind; population per source |
| `fetch.py` | 11-02 | `eval-legal/fetch.py` (docstring 1-6: sequential, 1.0 s gap, 90 s timeout, four retries 2/4/8/16 s, exit 3 with saved state on HTTP 429 or a firewall refusal, resumable `work/state.json`, file names from identifiers) | per-source rate (SEC EDGAR states its own); the declared contact in the User-Agent only after the owner's decision (D-18) |
| `convert.py` | 11-02 | `eval-legal/convert.py` (`md/` and `meta/` layout, `defusedxml`, personal-data screen counted by kind) | HTML and inline XBRL to Markdown with tables kept; PDF only by the research's Docling decision (D-19) |
| `finalize.py` | 11-02 | `eval-legal/finalize.py` (seed 42, `HEADER` list, never-TRAIN marks, two asserts, exits non-zero and writes no split on a failed assert) | group = issuer; marks from the public lists (D-21); pairing column; stratified by language and kind |
| key-normalisation helper | 11-02 | `eval-legal/legalkeys.py` | issuer and filing keys instead of CELEX and URN |
| `measure.py` | 11-02 | `eval-legal/measure.py` (unit lengths, chunk estimate, storage model) | chunk estimate for the default profile, not `contract_legal@1`; token counts per language |
| source lists (`tier_a.json`, `tier_c_fixed.json` analog) | 11-02 | `eval-legal/tier_a.json`, `tier_c_fixed.json` | the issuer list per language and source (L9: write it before execution) |
| `manifest-public.csv` | 11-02 | `eval-legal/manifest-public.csv` (the manifest without `split`) | columns below |
| `exp1.py` | 11-03 | `eval-legal/exp1.py` (subcommands `subset`, `count`, `providers`, `questions --budget`, `arms --cap`; refuses to start without the saved `ok preflight`; usage lines) | per-language and per-pair probes; paths from arguments, not constants (L14) |

Manifest header. Legal's is fixed in `P10/10-02-PLAN.md:137`: `group_id,tier,source_id,act_type,year,version_date,version_rank,effective_from,effective_to,source_url,licence,sha256_source,sha256_md,bytes,tokens,split,source_key,md_path`. The helper reads `group_id`, `split`, `source_key`, `tier` (`overlap`, `tiers`, `exp1-subset`); later plans read `sha256_md`, `md_path`, `version_rank`, `tokens`. Keep those names; replace `tier` and `act_type` by `language` and `doc_kind`; add a pairing column (the official second-language version, D-20) and the fiscal year.

---

## 2. Plan-file shape

### 2a. Frontmatter (canonical: `P10/10-01-PLAN.md:1-39`)

```yaml
---
phase: 10-legal-domain-site
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - eval/reports/phase-10-live/operations.md
  - eval/reports/phase-10-live/README.md
autonomous: false
requirements: [SITE-01, DOM-14]
status: proposed

estimate:
  tokens: 20000
  raw_tokens: 20000
  tasks: 3
  confidence: medium

must_haves:
  truths:
    - "D-01: ... ; no session created, renamed, paused or deleted a project."
  artifacts:
    - path: "eval/reports/phase-10-live/README.md"
      provides: "phase record: owner decisions, project facts, checklist of later plans"
  key_links:
    - from: "eval/reports/phase-10-live/operations.md"
      to: ".planning/research/legal/OWNER-STEPS.md"
      via: "owner exception: ... every operation logged"
      pattern: "operations"
---
```

Values in the eight Legal plans, to carry over:

| Plan | wave | depends_on | autonomous | requirements | files_modified |
|---|---|---|---|---|---|
| 01 | 1 | `[]` | false | SITE-01, DOM-14 | `operations.md`, `README.md` |
| 08 | 1 | `[]` | true | DOM-08, DOM-10, SITE-14 | `resources.md`, `egress.md` |
| 02 | 2 | 01, 08 | true | SITE-04, SITE-05, DOM-13 | `corpus.md` |
| 04 | 2 | 01 | false | SITE-02, SITE-03, ENV-08 | `site.md`, `operations.md` |
| 03 | 3 | 02 | true | SITE-06 | `prices-NN-03.md`, `exp1.md` |
| 05 | 3 | 02, 04 | false | SITE-07 | `prices-NN-05.md`, `baseline-ingest.md`, `operations.md` |
| 06 | 3 | 02, 04 | false | SITE-08 | `prices-NN-06.md`, `golden.md`, `operations-NN-06.md` |
| 07 | 4 | 03, 05, 06 | false | SITE-09, SITE-10 | `prices-NN-07.md`, `baseline-eval.md`, `operations.md` |

Rules the checker held: every truth cites the decision it honours (`D-nn`); each plan has at most four tasks; same-wave plans share no file in `files_modified` (hence `operations-NN-06.md`); a file written by two plans has a dependency path; a hand-off note a plan writes is in `files_modified` (ITER2 B-9); every `key_links` entry names a `pattern` that a grep finds in the `from` file.

### 2b. Body sections, in order

`<objective>` (purpose, output, the step kinds of the plan, then "Rules for every task", `10-01:52-62`), `<execution_context>` (two `@.claude/gsd-core/...` lines), `<context>` (`@` paths of CONTEXT, GATES, PLAN-INDEX, OWNER-STEPS), `<tasks>`, `<threat_model>`, `<verification>`, `<success_criteria>`, `<output>` (the summary path, `10-01:174-176`).

"Rules for every task" (copy `10-01:53-58` with the finance substitutions): target check; no private text in a commit; no product path edited; gates not edited; secrets from the proxy; plain `git commit` with explicit paths. Lines 59-62 are the decision-46 procedures (ended by the owner, the question after an outcome, starts after an outcome, going on after a stop); keep them as one short block that points at rule V-14.

### 2c. Task forms

Auto task (`P10/10-01-PLAN.md:102-123`):

```xml
<task type="auto">
  <name>Task 2: Access check and operations log</name>
  <files>eval/reports/phase-10-live/operations.md, eval/reports/phase-10-live/README.md</files>
  <read_first>
    - `handoff/ledger/cloud-sessions.md` on `ops/orchestrator-briefs`, entries of ...
  </read_first>
  <action>
... what to call, which lines to write, each wait or stop with its exact record line ...
  </action>
  <verify>
    <automated>python3 -I <helper> stop-answers --ended 10-01 --allow-missing --record <record> 2>/dev/null || { ...checks... ; }</automated>
    <fails_when>... every failing case in words ...</fails_when>
  </verify>
  <acceptance_criteria>
    - The README states status ACTIVE_HEALTHY, region eu-west-1 and a Pro organisation
  </acceptance_criteria>
  <done>The session can operate the legal database and cannot see production.</done>
</task>
```

Checkpoint task (`10-01:79-100`, `10-04:127-156`). Types used: `checkpoint:human-action` (owner creates, starts, signs up, gives a go) and `checkpoint:human-verify` (reviewer marks, owner checkpoint), both with `gate="blocking"`. Extra elements, between `<action>` and `<verify>`:

```xml
<task type="checkpoint:human-action" gate="blocking">
  <name>Task 3: Environment, owner-started deployment (step OS-04-1) and owner sign-up</name>
  <files>...</files>
  <read_first>...</read_first>
  <action>... what the session prepares, where it stops, what it records after the reply ...</action>
  <instructions>Preflight ..., the owner's first command of step OS-04-1 ... Reply 'OS-04-1 done' when ...</instructions>
  <verification>The deployment state is READY for the recorded commit and ...</verification>
  <resume-signal>'go', then 'OS-04-1 done', then 'signed up'</resume-signal>
  <verify>...</verify>
  <acceptance_criteria>...</acceptance_criteria>
  <done>...</done>
</task>
```

`checkpoint:human-verify` tasks also carry `<what-built>` (`10-04:171-173`).

### 2d. Threat model (`10-01:146-163`)

Two tables: "Trust Boundaries" (Boundary, Description) and "STRIDE Threat Register" (Threat ID, Category, Component, Severity, Disposition, Mitigation Plan). Ids are unique in the phase (`T-10-01` to `T-10-112`); every high-severity threat is tied to a step or a verify. Each plan ends its table with its own supply-chain row:

```
| T-10-SC-01 | Tampering | npm/pip installs | high | mitigate | No package is added to the repository by this plan; scratch-only Python packages are installed in a scratch virtual environment with pinned versions older than 14 days and listed in the summary; the final verify of this plan fails when `package.json`, `package-lock.json`, `eval/pyproject.toml` or `eval/uv.lock` differs from HEAD (its product-path check lists them) |
```

Finance: `T-11-SC-NN`, NN the plan number.

### 2e. Conventions the plan checker enforced (11 iterations)

Sources: `P10/10-PLANNING-V2-REPORT.md`, `P10/10-PLAN-CHECK.md` ("Plan set v2", lines 54 on), `P10/10-PLAN-CHECK-V2-ITER2-ISSUES.md` (the issue classes A-1 to A-8 name most of them), `P10/10-GATES.md` rules V-11 to V-15 (lines 106-110).

**Registration proof** (rule V-12; `K10:223-243`). Gates, `configs/`, `checks/` and any registration file committed, unchanged, and their last commit an ancestor of `origin/<current branch>`. No network in a verify; the action fetches or pushes first.

```
python3 -I "$K" pushed --registered eval/reports/phase-10-live/prices-10-03.md
python3 -I "$K" pushed --run-head eval/golden/private/legal/exp1/run-head.txt
```

Record lines written beside it: `gate commit: <40 hex>` and `registered before run`. A run writes `git rev-parse HEAD` to `run-head.txt` before its first call.

**`stop-answers`** (rule V-14; `K10:512-535`, `597-632`). Three uses:

```
# leading branch of EVERY task verify (a plan the owner ended by decision 46 (b) passes on its outcome line)
python3 -I "$K" stop-answers --ended 10-03 --allow-missing --record <record> 2>/dev/null || { ...the real checks... ; }
# head of the final verify of every plan (fails while `plan <id> stopped: ...` stands)
python3 -I "$K" stop-answers --record <record>
# before a call to the project or the site that has no preflight of its own
python3 -I "$K" stop-answers --record <README> --allow-missing --plan 10-01
```

**Decisions by value** (`K10:907-925`). Tokens `<number>[/<part>][=<value>|<value>...][@<record>]`; a one-letter value means option `(<letter>)`; `open`, `pending`, `later`, `?` and an empty value are not answers (`K10:102`). No session picks an option; an open decision is the wait `waiting for the owner: decision <n>`.

```
python3 -I "$K" decisions 1 2=Micro 3=a 7=a 12=approved 13=multi-tenant 45=a 41=a
python3 -I "$K" decisions 12=approved 25/site-arms=approved '34=a|b'
```

**Preflight** (rules V-12, V-13; `K10:655-720`). The first command of every paid or live step, run by whoever starts the step; its output is saved and must end `ok preflight`; scripts refuse to start without it.

```
mkdir -p eval/golden/private/legal/preflight && python3 -I "$K" preflight --step OS-03-1 \
  --record eval/reports/phase-10-live/exp1.md --prices eval/reports/phase-10-live/prices-10-03.md \
  --decisions 12=approved --egress E-01 E-02 E-03 E-04 --must-allow E-01 E-02 \
  | tee eval/golden/private/legal/preflight/preflight-OS-03-1.txt
```

It checks: registration proof with the price file; a price line exists; the decisions given and the cap decisions of the step (table `STEP_CAPS`); no `.env*` file in the checkout; egress lines; the step stands in List 1 or List 2 of the owner-steps file; no `owner-start breach`; not recorded as not run; `stop-answers`; with `--prior` and `--usage`, the `actual` line of each earlier step; for a List 1 step, an estimate under $3.00 or the owner's start line. On success it prints `preflight <step> head=<40 hex>` then `ok preflight`.

**Automatic versus owner-started steps** (rule V-13, `P10/10-GATES.md:108`; table `P10/10-PLAN-INDEX.md:150-189`).

| | Automatic (List 1) | Owner-started (List 2) |
|---|---|---|
| When | estimate under $3.00 and the session can count the cost from files the step wrote | estimate $3.00 or more, or uncertain; a cost only a provider report states; every deployment; an irreversible step; the owner's own account or computer |
| Task type | `auto` | `checkpoint:human-action` |
| Before | estimate lines appended to the price file, committed and pushed; preflight | session prepares command files without a paid call, shows commands and cap, stops |
| After | `step <id> started by the session: <UTC>`, usage lines, `actual <id>: $<amount>` | `owner started <id>: <UTC>` from the owner's reply; session reads and records only |
| Check | `auto-step --record R --preflight-dir D --prices F --usage U <ids>` | `owner-started --record R --preflight-dir D [--usage U --prices F] <ids>` |

Never split a step or shrink a registered sample to get under $3.00. Legal's first eight plans: OS-03-1, OS-03-2, OS-05-1 automatic; OS-04-1, OS-04-2, OS-05-2, OS-06-1, OS-07-1 owner-started.

**Egress** (rule G5-10; `K10:932-947`). Before a step sends text the plan writes, per vendor row, `egress <row id>: allowed` or `egress <row id>: not allowed` together with `arms of <row id>: not run (owner decision 32)`; the helper recomputes it from the register row (no `not verified`, no `host not chosen`) and the README line `decision 32 (i) <row id>: yes`.

```
python3 -I "$K" egress --record eval/reports/phase-10-live/exp1.md --must-allow E-01 E-02 -- E-01 E-02 E-03 E-04
```

**Operations log lines** (D-02; section 3). Every call to the project or its deployment is one line; plans of one wave write their own `operations-NN-NN.md`; a plan that makes no such call says so in its record.

**Exits and waits** (rule V-14, `P10/10-GATES.md:109`). A task ends closed, or in one of four fixed forms:

```
waiting for the owner: <what>                                  (A) a wait; auto task commits, pushes, ends its run; no summary
<registered label>: not run (<registered reason>)              (B) a registered not-run reading; the task passes with it
legal scorecard: not built (<reason>)                          (C) a phase outcome, with `after outcome: asked <UTC>` under it
plan 10-NN stopped: <rule or check>                            (D) a stop that waits for owner decision 46
decision 46 (10-NN): (a) <UTC>   then   plan 10-NN resumed after: <rule or check> (owner decision 46 (a))
decision 46 (10-NN): (b) <UTC>   then   legal scorecard: not built (plan 10-NN stopped: <...>; owner decision 46)
```

A rule written `Gn-m: PASS|FAIL` closes its task only with PASS unless the gates file registers what its FAIL leads to. After answer (a) the lines of the failed attempt are kept behind `earlier attempt (<UTC time>): `.

**Product-path check** (the last clause of every plan's final verify; `10-01:135`):

```
test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests package.json package-lock.json eval/pyproject.toml eval/uv.lock)"
```

`git status --porcelain`, not `git diff --quiet HEAD` (it misses untracked files; v1 check item 6). Plans with private files add `test -z "$(git ls-files eval/golden/private)"`.

**Counts** (rule V-12). A count a session writes ("N of N") is accepted only beside an independent expected count from a frozen file, and never when zero: `nofn --record R --label L --expect-record R2 --expect-label L2` (`K10:965-987`).

**Commands carry their own environment.** No shell state between calls: `source "$S/env.sh" && <command>`; wrappers as `P10_STEP=<id> bash <wrapper>`; switches a command reads stand on its own command line; a verify that needs the eval environment calls `uv run --offline --frozen --directory eval ...`.

**Write runs** (rule V-15; `K10:420-470`). Report line, stop, the owner's `go <write id>`, then write lines; one go per report. First used by 10-04 task 4 (W-04-1, the operator account); check `owner-go --record R --operations O --all W-04 W-04-1`.

---

## 3. Record-line formats the verifies read

The helper accepts a leading `- ` or `* ` and back-ticks around a line (`K10:314`, `LINE`), and reads the last `<label>: <value>` (`K10:173-180`). Times in start and go lines are UTC `YYYY-MM-DDTHH:MM` (`K10:363`).

### README (plan 01)

```
projects created by owner request: 2026-11-30 (...)        grep 'projects created by owner'
project status: ACTIVE_HEALTHY
region: eu-west-1
Postgres version: 17.12.0.002
organisation plan: pro
access verified
supabase variables present: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
vercel verified
decision 2: Micro [decided 2026-11-28]
decision 3: (a) [decided 2026-11-28]
decision 1: approve [owner 2026-11-29 about 23:33Z, in the dispatch session, words "...", relayed by the orchestrator: ...]
decision 8: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "..." (as recommended), relayed by the orchestrator]
decision 25 (site-arms): approved [owner ...]
decision 25 (prompt): not approved [owner ...]
decision 25: recorded per cap
decision 32 (i) E-01: yes [owner ...]
decision 32: recorded per row
```

The answer value comes first, the provenance in square brackets after it. `waiting for the owner: token too wide` and `waiting for the owner: Vercel variable <name>` are the two waits of plan 01 (`10-01:109`, `132`).

### Operations file (`R10/operations.md:1-13`)

Header bullets: purpose, the owner exception and its date, the reference as `sha256 prefix <8 hex>`, the target-check result, the token statement. Then one table:

```
| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T10:31:07Z | GET | Supabase Management API: project list | list the projects the token reaches; assert production is not listed (it is not) | 200 |
| 2026-12-04T00:36:36Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0803_publish_hold.sql` | 200 |
| 2026-12-04T00:28Z | PATCH (write) | Vercel: project setting `commandForIgnoringBuildStep = "exit 0"` on `rag-leg` ... | made by the orchestrator ...; source: orchestrator ledger | not recorded |
| 2026-12-04T00:15:50Z | owner action | Vercel dashboard: create env SUPABASE_SERVICE_ROLE_KEY on `rag-leg` (sensitive; production, preview) | added by the owner in person; source: orchestrator ledger | n/a |
| 2026-12-04T11:13:26Z | git push (write) | GitHub `legal-site-release` 20c6b1f8..035d893d5 (fast-forward) | OS-04-1 on the owner's typed go in this session | ok |
```

Variables are logged by name only; the plain reference never appears (verify: `! grep -Eq 'ppvywaxrycaxrtrrditl|fsgaeysipkukqoocgzbx' <file>`). Plan 07's purposes start with `10-07` (`10-07 export`, `10-07 upload`). Write runs add lines that start with the time: `<UTC time> report W-04-1 planned: 1 auth user, 1 admin row, 3 memberships` and `<UTC time> write W-04-1 ...`; the record carries `owner go W-04-1: <UTC time>`.

### Price file (`R10/prices-10-03.md`; regexes `K10:1416`, `2292`, `2303`)

```
price E-01 OpenRouter openai/gpt-4.1-mini input_tokens: 0.0000004
estimate OS-03-1 OpenRouter openai/gpt-4.1-mini input_tokens: 225000 (150 questions x 1500 tokens, limits set in exp1.py)
estimate total OS-03-1: $0.14
estimate OS-07-1: uncertain
```

A `price` line must end the line (nothing after the number except a closing back-tick). An `estimate` line may carry its count source after the number. The provider word is the one the egress register uses.

### Steps, caps and spend

```
step OS-03-1 started by the session: 2026-12-04T01:48
actual OS-03-1: $0.05
owner started OS-04-1: 2026-12-04T11:13
auto step over estimate OS-03-1: $<amount>
owner-start breach <step id>
total spend: $0.61
```

`actual` needs two decimals (`K10:637-639`). Cap decisions: D-14 caps as `decision 12: approved`; later caps as `decision 25 (<cap id>): approved|not approved|open`. Refused by a cap: `not run (cap)`; cap not approved: `not run (cap not approved)`. Usage lines are JSON, one per call, fields `step`, `provider`, `model`, `unit`, `quantity`, `reported_by` (`response`, `computed` with a `basis`, or `provider_report`); no price in a usage line (`K10:10-28`). `spend --usage U --cap <usd> --record R --label L --prices F` recomputes the total.

### Per-plan closing and reading lines

| Record | Lines |
|---|---|
| `resources.md` | `gate commit: <sha>`, `registered before run`, `licence register recorded: <n> rows`, `public-ids.json sha256: <64 hex>`, `identifiers moved to test by the cross-set rule: <n>`, `benchmark text kept: none`, `public identifier lists recorded`; a row that fails admission reads `not used: not verified on the primary page` in the last cell (the `register` command reads the last cell, `K10:3103-3112`) |
| `egress.md` | row ids `E-nn` in the first cell; `evaluation runs send: ...`; `egress register recorded: <n> rows`; closing `registers recorded` |
| `corpus.md` | `licences confirmed`, `never-TRAIN groups: <n>`, `G5-7: PASS`, `G5-8: PASS`, `corpus tokens: <n>`, `corpus recorded` |
| `exp1.md` | `egress E-01: allowed`, `subset groups: <n>`, `questions requested: 150`, `answerable kept: <n>`, `no-answer kept: <n>`, `underpowered`, `G5-9: PASS`, `- G1-4 <arm>: Recall@10 <reading>; doc@1 <reading>`, `G1-5: follow-up plan|dropped`, `exp1 recorded` |
| `site.md` | `schema commit: <sha>`, `re-apply errors: 0`, `schema applied`, `functions without empty search_path: 0`, `unexpected client-executable functions: 0`, `tables without RLS: 0`, `vector extension schema: public`, `private buckets: rag-originals, eval-artifacts`, `anon probes refused: 6 of 6`, `catalog verified`, `owner started OS-04-1: <UTC>`, `deployed by owner go: <sha>`, `prompt and eval variables: not set`, `public address verified: rag-leg.laoxiang.app`, `owner signed up`, `organisations: 3`, `operator account: created (role only)`, `owner confirmed admin pages`, `smoke answer: information not available (it)`, `site smoke passed` |
| `baseline-ingest.md` | `env files in the checkout: 0`, `stack ready`, `dry-run projection: $n.nn`, `backfill complete`, `G2-1` to `G2-5: PASS`, `G2-5 probes on R: 5 of 5 answered with sources`, `G2-5 probes on E: 5 of 5 information not available`, `baseline ingest recorded` |
| `golden.md` | `drafting vendor rows: E-nn`, `draft complete`, `draft file sha256: <hex>`, `machine checks recorded`, `reviewed items: <n>`, `review recorded`, `G3-1: PASS` to `G3-7: PASS` (`G3-3`, `G3-4` may read `FAIL (<what>)`), `sha256: <hex>`, `dev file sha256: <hex>`, `test file sha256: <hex>`, `dev items: <n>`, `test items: <n>`, `golden v1 frozen` |
| `baseline-eval.md` | `registered before run`, `arm-0 misses at rank 10: <n>`, `cause <name>: <n>`, `capability A: confirmed|not confirmed by the baseline`, `G4-6: RRF score reported for AUROC only; not proposed as a refusal signal`, `failure report recorded`, `owner checkpoint recorded` |

---

## 4. Check helper

`K10` is standard-library Python, read-only, no network; every command prints `ok <command>` or `FAIL <command>` with the failed checks (`K10:128-135`). It is called as `python3 -I <helper> <command>`. 55 commands (`K10:3151-3261`). The first eight plans call 22 of them.

### 4a. Commands the first eight plans call

| Command | What it checks | Called by (Legal plan) | Reuse |
|---|---|---|---|
| `stop-answers` | decision 46 answers, standing stop lines, `after outcome` lines; `--ended <plan>` passes an ended plan | all eight | change: `PLAN_ID` (`K10:496`), `OUTCOME` (`:497`), default dirs |
| `pushed` | registration proof; `--run-head` files start after the gates commit | 02, 03, 05, 06, 07, 08 | as-is once `GATES` points at `11-GATES.md` (`K10:82`) |
| `decisions` | owner answers by value | 01 to 07 | as-is; default `--record` path (`REC`) |
| `register` | the last cell of register rows starts with the verdict | 02 | as-is; default `--file` |
| `public-ids` | list shape, expected sizes, cross-set rule, hash, moved count | 02, 08 | change: `PUBLIC_FLOORS` (`K10:100-101`) names MultiEURLEX, EUR-Lex-Sum and the reserve with their sizes |
| `overlap` | never-TRAIN marks recomputed from manifest and lists | 02 | rewrite: requires sector-3 CELEX keys (`CELEX`, `K10:98`), a Tier C check and a `reserve` mark (`K10:1056-1110`) |
| `tiers` | rule G5-8: three Tier A groups in TRAIN, a draw of 40 CELEX numbers | 02 | drop; replace by a split check for finance (strata, issuer in one split, pairs kept together) |
| `sha` | a record label equals a file's SHA-256 | 02, 05, 06 | as-is |
| `egress` | egress lines against register and decision | 03, 05, 06, 07 | change: the decision number is hard-coded as `decision 32 \(i\)` (`K10:938`) and the message text |
| `preflight` | section 2e | 03 to 07 | change: `STEP_CAPS` (`K10:108-119`), `NOT_RUN` (`:279-313`), `OWNER_STEPS` (`:103`), plan id built as `'10-' + step[3:5]` (`:684`; the same prefix for write ids at `:484`, `:486`) |
| `auto-step` | estimate in the starting commit, `actual` equals usage, over-estimate line | 03, 05 | as-is (step ids are `OS-<2 digits>-<digit>`) |
| `owner-started` | start line, saved preflight, optional `actual` | 04 to 07 | as-is |
| `spend` | spend recomputed from usage and prices against a cap | 03, 05, 06, 07 | as-is for `response` lines; the `computed` bases rest on assumptions to re-check (below) |
| `exp1-subset` | every subset group and question group is TRAIN and unmarked | 03 | as-is (reads `group_id`, `split`, `marks`) |
| `sql`, `sql-expect` | prints a registered read query; reads its saved answer | 04, 05 | queries reusable; see `embed-bytes` below |
| `owner-go` | report before go, writes after go, one go per write run | 04 | as-is apart from the outcome wording |
| `isolation` | same probes answered with sources on R and refused on E | 05 | as-is |
| `atleast`, `jsonl`, `nofn`, `items` | counts and line counts | 05, 06, 07 | as-is |
| `golden-review`, `golden-freeze` | marks belong to the draft; id rule, hash split, approval rule, half files | 06 | change: `ID_RULE` (`K10:99`), the kinds that need the reviewer (`pt`, `n2`, `n3`, `K10:1153`), the floor 150, and D-36 (a second reader or machine-checked third language) |
| `miss-causes` | G4-7 causes in order, G4-8 capability readings | 07 | rewrite: `CAUSES` and `CAPABILITY` are legal (`K10:2813-2814`: wrong version, reference not matched, unit split) |

### 4b. Legal values a `phase11_checks.py` copy must change

| Line | Constant | Legal value | Finance |
|---|---|---|---|
| 82 | `GATES` | `10-GATES.md` | `11-GATES.md` |
| 85-86 | `REC`, `PRIV` | `eval/reports/phase-10-live`, `eval/golden/private/legal` | phase-11 paths |
| 88-92 | `FIXED` (rule V-7) | languages `it`; translation off | three codes; primary by decision; translation off for the baseline (D-07) |
| 98 | `CELEX` | sector-3 CELEX | issuer or filing key pattern, or none |
| 99 | `ID_RULE` | `lg1-(rl\|nr\|mu\|pt\|df\|dc\|pp\|n[1-4])-...` | finance prefix and type codes |
| 100-101 | `PUBLIC_FLOORS` | MultiEURLEX 5000/5000, EUR-Lex-Sum 187/188, reserve 159 | the admitted finance sets and sizes |
| 103 | `OWNER_STEPS` | `.planning/research/legal/OWNER-STEPS.md` | `P11/11-OWNER-STEPS.md` |
| 105-119 | `CAPS_25`, `STEP_CAPS` | eleven cap ids; steps OS-03 to OS-21 | finance cap ids and decision numbers |
| 279-313 | `NOT_RUN` | readings of plans 11 to 21 | empty for the first eight plans, or their own |
| 374 | `CLEANUP_STEPS` | OS-21-5 | none yet |
| 496-497 | `PLAN_ID`, `OUTCOME` | `10-[0-9]{2}`, `legal scorecard: not built` | `11-...`, `finance scorecard: not built` |
| 1497-1524 | `SQL['embed-bytes']` | counts chunks with `chunking_profile_id = 'legacy'`; the bound assumes "the legal document type has no header line and no chunk overlap" (rule V-11) | re-derive for the default processing profile; an overlap or header line breaks the upper bound |
| 2813-2814, 2989-2990 | `CAUSES`, `CAPABILITY`, `REVIEW_SIZES` | legal | finance causes; later waves |

Messages that say "legal project" (for example `K10:739`) are text only. Commands of later waves (`run`, `bm25`, `probe-a`, `terms`, `term-*`, `layer-state`, `rechunk-cut`, `scorecard-*`, `verdict`, `candidate`, `first-state`, `real-*`, `prompt-*`, `train-only`, `attributes`, and the rest) can be left out of the first `K11` and added when those waves are planned; the registration rule lets a helper change by a new commit before the affected run.

Token bounds: rule V-11 counts bytes as an upper bound of tokens. That holds for Chinese text too, but the bound is looser there (three bytes per character), so the committed estimate of the ingest step (Legal: 1.15 × Markdown bytes) can reach $3.00 on a corpus that bills far less; then the step waits for the owner.

---

## 5. Lessons from the executed Legal plans

Sources: `P10/10-01-SUMMARY.md`, `10-01-CHECKPOINT.md`, `10-02-SUMMARY.md`, `10-03-SUMMARY.md`, `10-08-SUMMARY.md`, `R10/*`, and on `origin/exec/10-04`: `10-04-CHECKPOINT.md`, `site.md`, `operations.md`.

| # | Plan | What the plan said | What happened | Change for the finance plan |
|---|---|---|---|---|
| L1 | 10-01 | the owner creates both projects; no session does | the orchestrator created both at the owner's in-person request; README line `projects created by owner request: ...` (`R10/README.md:9`) | 11-01 truth and line name the creator (D-01); keep a prefix the verify reads for both cases |
| L2 | 10-01 | three Supabase variables on Production, Preview and Development | Vercel refuses a sensitive variable on Development | ask for `SUPABASE_SERVICE_ROLE_KEY` on Production and Preview only |
| L3 | 10-01 | the release branch must not exist | Vercel refused a production branch that did not exist; the orchestrator set the build rule `exit 0`, then pushed the branch at `main` | D-14: placeholder push after the build rule; record `placeholder, no build ran` |
| L4 | 10-01 | read the production branch through the connector | `get_project` returns no git fields and no production branch; recorded from the owner's confirmation plus deployment targets | the verify reads the owner's confirmation line and the deployment evidence; the read of the build rule (D-08) needs a route that returns it, to be named in the plan |
| L5 | 10-01, 10-04 | no build before 10-04 | the git link built every pushed branch: 30 ERROR builds, with the Supabase variables in scope on Preview | D-08: Ignored Build Step before the git link; also `previewDeploymentsDisabled = true` (Legal's operations row of about 00:46Z); 11-04 checks no deployment from another branch |
| L6 | 10-01 | the session reads Vercel | several executor sessions had no Vercel connector (`needsAuth`, HTTP 403); task 3 waited four days | 11-01 names which session holds the connectors; rows another session made are copied with `source: orchestrator ledger` |
| L7 | 10-01 | decisions answered one by one | the owner answered "as recommended" for all; a decision with two recommendations (27) stayed open; the caps followed the orchestrator's smaller proposal, not the plan's | one recommendation per decision; caps proposed per plan of these waves only |
| L8 | 10-01 | token lists the legal project only | the token lists medical and legal | the access check asserts production is absent and names the projects it expects (medical, legal, finance) |
| L9 | 10-02 | Tier A list from the research; export by request | no list existed in the plan set; the export needs an e-mail address, so pre-built collections were used; three acts replaced; history tier cut from 60 to 22 versions | the issuer list per language is a data file written and reviewed before execution; each source has an access probe task before selection; a route that needs registration or a contact is an owner decision in 11-01 (SEC EDGAR, D-18) |
| L10 | 10-02 | every request logged | the first 19 lookups and the probe requests are not in `work/state.json` | the request log starts with the first probe |
| L11 | 10-02 | plans run on the plan branch | each plan ran on `exec/10-NN`, started from a merge of its dependency branches | say so in the index; `pushed` reads `origin/<current branch>`, so the exec branch is pushed before the first check |
| L12 | 10-03 | the private corpus of 10-02 is present | it was not in the container; it was rebuilt from `manifest-public.csv` and the scripts, and every file matched `sha256_md` | each plan that reads the corpus starts with "restore or rebuild, then compare hashes and split counts"; `finalize.py` must reproduce the split from public inputs; after 11-04 the bucket holds the backup |
| L13 | 10-03 | price lines with their source | lines with text after the number were not read by the helper; bare lines were added | price line alone on its line; source on the next line |
| L14 | 10-03 | `exp1.py` stays in scratch | it was pushed afterwards on request; it hard-codes container paths (`eval-legal/exp1.py:7-21`); the usage, run-head and preflight files that the verifies read existed only in one container | every script goes to `eval-finance/` in the plan; paths come from arguments; the summary lists file hashes; verify inputs are uploaded once the bucket exists |
| L15 | 10-03 | 150 questions, at least 100 answerable kept | 85 kept (30 dropped for non-verbatim quotes, 5 by the spot check): `underpowered` | request a surplus; with three languages and six pairs each read cell needs its own floor, registered in G1 with the "underpowered" reading |
| L16 | 10-03 | no-answer draw from any TRAIN group | the run stopped on a group with no passage of 60 tokens; fixed before the first paid call | filter groups by passage length in the draw |
| L17 | 10-03 | provider check billed one output token | billed 10 | reserve a small margin in the estimate line |
| L18 | 10-04 | the operations file has one table | the continuation added a second table with other columns (`Time (UTC) \| Kind \| Target \| Purpose \| Result`) | one header for the whole file |
| L19 | 10-04 | decision 11: copy provider keys from `rag-med` | sensitive values cannot be copied; the owner made a new OpenRouter key; only `OPENROUTER_API_KEY` and `OPENAI_API_KEY` were needed for the first deployment; the rest moved to 10-05 | D-10: keys per plan, with the page to create each |
| L20 | 10-04 | the session sets the variables on the owner's go | the orchestrator set 19 plain variables, among them five the plan did not list: `NEXT_PUBLIC_AUTH_ENABLED`, `OPENAI_BASE_URL`, `RAG_OPENAI_EMBEDDINGS_VIA`, `OPENAI_EMBEDDING_MODEL`, `RAG_EMBEDDING_PROFILES`, and the build fix `ONNXRUNTIME_NODE_INSTALL_CUDA`; `NEXT_PUBLIC_AI_PROVIDER` and `RAG_PARSER` were left unset | list the full set in `11-OWNER-STEPS.md` Part 2 (D-09, D-11) and say who sets it |
| L21 | 10-04 | every build installs | every build failed in `npm install` (onnxruntime-node CUDA download 404) | D-09, checked before the push |
| L22 | 10-04 | the owner runs the preflight and deploys from the dashboard or the CLI | the continuation session ran the preflight and pushed `<sha>:refs/heads/legal-site-release` (fast-forward) at the owner's typed word; a dashboard deploy can be cancelled by the Ignored Build Step | one route: the push at the registered word (D-12); the preflight output must be saved in the session whose verify reads it |
| L23 | 10-04 | deploy "a named trunk commit" | the checkpoint fixed it: deploy exactly the commit the schema came from (`035d893d5`) | D-13: record `schema sha` and `deploy sha` and commit them before the push |
| L24 | 10-04 | schema by the Management API | setup file plus the 152 non-folded files of `--list-migrations multi-tenant`, each one `POST /database/migrations` named `legal_<file stem>` (HTTP 200); re-apply through `POST /database/query` (HTTP 201; an SQL error answers 400); a closing run of 0410 after each pass; the setup file is never re-run; `eval-artifacts` was absent and created by one insert | copy the method; the file count is read on the day; names `finance_<file stem>` |
| L25 | 10-04 | tasks 3 and 4 close the plan | the deployment is READY (2026-12-04T11:19Z) but the domain, the Auth URLs, the sign-up, the organisations and the smoke are still open on `exec/10-04` | D-15 needs one line that means "Legal's first deployment is finished" and the branch it is read from; candidates are `deployed by owner go:` or `site smoke passed` in Legal's `site.md`. The planner must pick one |
| L26 | 10-08 | G5-3 fixes some verdicts as admitted | one page could not be read on the day; the row reads `not used: not verified on the primary page` and rule G5-1 won | register no verdict in advance (D-23: candidates); the gates name the rule, the register names the outcome; later `register` checks name only rows a plan uses |
| L27 | 10-08 | a scratch virtual environment for the streaming reader | not needed (standard library); identifiers taken from the authors' archive, not a mirror | keep "standard library where possible"; take public sets from their authors' own files |
| L28 | all | summaries list gates | each summary has "Gates run" (task verifies, the helper commands, four CI scripts) and "Not run" with the reason (no code changed), "Scratch packages", "Deviations", "Open owner items" | keep these headings in the `<output>` instruction |

---

## Shared patterns

| Pattern | Source | Apply to |
|---|---|---|
| Target check before any Management API call | `P10/10-01-PLAN.md:53`; `R10/operations.md:8` | 11-01, 11-04, 11-05, 11-06, 11-07 |
| Register, then run | `K10:223-243`; `R10/exp1.md:5-6` | every plan with a run or a fetch |
| Spend cap before each paid call, proved afterwards | rule V-11 (`P10/10-GATES.md:106`); `R10/prices-10-03.md` | 11-03, 11-05, 11-06, 11-07 |
| Nothing private in git, no product path touched | `P10/10-01-PLAN.md:54-55`, `:135` | all |
| Polite fetching | `eval-legal/fetch.py:1-11` | 11-02, 11-08 |
| Scripts kept apart from downloads, Python with `-I` | `P10/10-02-PLAN.md:190` (T-10-06) | 11-02, 11-08 |

## No direct analog

Planner uses `11-RESEARCH.md` for these; the Legal file gives the frame only.

| File or part | Reason |
|---|---|
| `convert.py` table handling (HTML, inline XBRL, optional PDF) | Legal converts article XML; it keeps no tables |
| pairing of official language versions and the six directed pairs (manifest column, G1 and G3 cells) | Legal is one language |
| the finance split check that replaces `tiers` and `overlap` | Legal's checks are built on CELEX keys and tiers |
| numeric golden items (value read, value computed) and their machine check | Legal has quote checks only |
| failure causes of the baseline evaluation (G4-7, G4-8) | Legal's causes are version, reference and unit split |
| the third-language review rule (D-36) in `golden-review` | Legal has one reviewer and one language |

## Metadata

**Analog search scope:** `P10/` (plans 10-01 to 10-08, gates, index, helper, configs, check records), `eval/reports/phase-10-live/`, `.planning/research/legal/OWNER-STEPS.md`, `origin/exec/10-04`, `origin/ops/orchestrator-briefs` (`eval-legal/`, file list of `eval-medical/`), `config/rag/language-packs.json`
**Files read:** 41
**Not read in full:** `10-GATES.md` rules G6 to G17 and the tail of V-11, V-14 and V-15; plans 10-09 to 10-23; `10-RESEARCH.md`; revision ledgers 2 to 10; plan-check issue files 3 to 10
**Pattern extraction date:** 2026-12-04
