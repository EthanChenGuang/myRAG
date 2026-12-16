# Stubs fragment: plan 11-10 and the stub plans 11-19 to 11-23 (for the integrator)

**Integrated (2026-12-07, ledger `11-REVISION-3-LEDGER.md` R3-34 to R3-40).** Folded into `11-PLAN-INDEX.md` (rows, contracts, waves, file ownership, coverage), `11-OWNER-STEPS.md` (O-40 to O-45, proposed) and `11-GATES.md` (the note "Stub plans 11-19 to 11-23", proposed only; and the G7-1 reading of note 3). Where this draft and the registered files differ, the registered files count. Superseded here: note 1's subject rule (plan 11-10 now names every gates commit after 50ec1f8d, f0e18bdb the oldest, and checks that no later-wave step ran before them; no subject is required) and note 4 (plan 11-10 is split into 11-10, wave 5, and 11-24, wave 6, which holds tasks 3 to 5).

**Written:** 2026-12-07, branch `plan/11-later-waves`, after the integrator's commit f0e18bdb (Revision 3). Planning only: nothing was run, called or spent. No corpus, question, answer or prompt text is here (D-03).
**Files of this item:** `11-10-PLAN.md`, `11-19-PLAN.md` to `11-23-PLAN.md`, this fragment. No other file was edited.
**Namespace used:** plan 11-10: threat ids T-11-91 to T-11-99 and T-11-SC-10 (the free range below T-11-100), no decision, no owner step, no step. Stubs: gate groups G10 (11-21), G11 (11-19), G12 (11-20), G13 (11-22), G14 (11-23), numbered in their execution order so that the real set is G14, as in Legal; decisions 30 (11-21), 31 (11-19), 32 (11-20), 33 (11-22), none for 11-23 (A-20 is the recorded answer); owner steps O-40, O-41 (11-21), O-42 (11-19), O-43 (11-20), O-44 (11-22), O-45 (11-23); steps from `OS-19-1`, `OS-20-1`, `OS-21-1`, `OS-22-1`; threat ids T-11-180 (11-19), T-11-190 (11-20), T-11-200 (11-21), T-11-210 (11-22), T-11-220 (11-23), each to +9, and T-11-SC-19 to T-11-SC-23. **No SQL migration** is needed by 11-10 or by any stub: every table and function the stubs name is in the schema plan 11-04 applied (0851 to 0864, 0950, 1001 to 1009, 0651 to 0654, 1018, 1020, 1022); a detailed plan proves each by a catalog fact.

## Notes for the integrator (not registration text)

1. **Plan 11-10 does not commit the gates revision.** Legal's helper plans 10-24 and 10-25 came after their gate amendments and named them; the drafts and the ledger say the same. Plan 11-10 names every commit of `11-GATES.md` after 50ec1f8d in `GATE_AMENDMENTS`, f0e18bdb first, and stops when one of them lacks `revision 3` in its subject. **So every further commit that touches `11-GATES.md` before plan 11-10 runs (plan-check fixes, the stub sections below) must carry `revision 3` in its subject**, and the orchestrator confirms the revision final before plan 11-10 starts (its task 1 precondition).
2. **Wording in 11-11** (line 55): "Plan 11-10 registers group G6 of `11-GATES.md`, the arm files and the helper commands used here." Revision 3 registers group G6; plan 11-10 registers the arm files and the helper commands. Suggested: "Revision 3 of `11-GATES.md` registers group G6; plan 11-10 registers the arm files and the helper commands used here."
3. **A missing reading in group G7.** Under decision 19 (b) plan 11-12 waits for plan 11-21. When plan 11-21 ends on a phase outcome instead (`organisation L declined`, `cap not approved ... index-l`, `G10-2 FAIL`, `G10-3 FAIL`), plan 11-12 has no registered closing. Proposed: `candidate vectors: not written (no organisation L)` in rule G7-1, in the exits of 11-12, and in `NOT_RUN` (plan 11-10's Table 2 then gains it; it is not there yet). Plan 11-13 then closes on `embedding arms: not run (no candidate vectors)` as registered.
4. **Plan 11-10 is about 300,000 executor tokens**: one plan in two parts on one branch (Part A tasks 1 and 2; Part B tasks 3 to 5, a continuation session). If the orchestrator prefers a separate plan for Part B, it needs a new plan number from the owner or orchestrator (a lettered plan is not allowed); its tasks 3 to 5 move unchanged.
5. **Parse check at f0e18bdb.** Every branch of every automated verify line of plans 11-11 to 11-18 was explored with the helper replaced by a recorder (at most six failing calls per run reaches every call full exploration reaches): 551 distinct calls (11-11: 57, 11-12: 71, 11-13: 68, 11-14: 92, 11-15: 53, 11-16: 68, 11-17: 64, 11-18: 78). Every refusal by today's helper is one of the 34 new commands or a flag or choice of resolutions R-1 to R-18 of plan 11-10; no other plan defect was found. The back-ticked `python3 -I "$K"` calls of the actions parse except `readings --rules g6|g7|g7b|g8|g9e` and `sql --name language-shares`, both added by plan 11-10.
6. **The 46 arm and twin hashes** of items 1 and 2 were recomputed here too and match; the five delta files and the new `site-variables.json` hash to: `f8b-terms-base.delta.json` cf15071084eae83a777b823d4e3bc981cad71d066c42e665b2c4be7e5ed5e147, `f8t-terms.delta.json` 5545e39b78103725c3410cac1f9a78af2912ff77de04d610577f21927a277a36, `f8d-terms-dense.delta.json` 49915745549eb653cedef3a90413602fd9bea6435ce0f017ba6fd71c042606ee, `f8x-terms-dictionary.delta.json` 5a08b779d7565605d499fb38d54ca87a0b9313c00dedf63a2d807b63fabd2603, `f9t-doctr.delta.json` 295ab9c7c90b0a46cea84e62aeb02ab0c08d38714cfdb250d6cc4befb2c505ba, `site-variables.json` (stage `11-14`) 1661ce7ff33a82979a8822c7229784f8e492067ec60e5e8c03d7d6015415826a. Plan 11-10 writes them and stops on a difference.
7. **The stubs register no step, cap, decision or write run in force now.** The sections G10 to G14 below register readings only (Legal's G17 form "reading rules registered now; no plan yet"); each detailed plan brings its rules, steps, caps, write runs, decision and owner steps by a later revision and its helper entries by a registration plan in the form of 11-09 and 11-10. Decisions 30 to 33 and owner steps O-40 to O-45 are proposals: the rows below are for the index and the owner-steps file as "proposed", not for the decision table of section LW.

## Index rows

**Waves** (as the index already proposes): 5 `11-10`; 7 `11-12, 11-14, 11-21 (stub)`; 10 `11-19 (stub)`; 11 `11-20 (stub)`; 12 `11-22 (stub)`; 13 `11-23 (stub)`.

**Plans** (replace the placeholder rows):

| Plan | Wave | Depends on | Autonomous | Requirements | Legal analogue | Summary |
|------|------|------------|------------|--------------|----------------|---------|
| 11-10 | 5 | none (set, not computed) | yes | SITE-09, DOM-14 | 10-24, 10-25 | Revision 3 in `GATE_AMENDMENTS` (every commit from f0e18bdb, 21 later-wave steps); tables of the 21 steps (caps, words, routes, not-run readings with their causes); eleven read queries; 34 new and 14 changed helper commands, tests first; the 23 arm, 23 twin and 5 delta files, `site-variables.json` stage `11-14`, `configs/README.md` hashes; every helper call of plans 11-11 to 11-23 parses. Two parts (two sessions) |
| 11-19 | 10 (proposed) | 11-10, 11-11, 11-16, 11-21 | no (stub) | SITE-09, DOM-07, DOM-11, DOM-14 | 10-19 | Stub. Tables (row serialisation, header by profile, lookup), quantity tokens, calculation tool and check on L; rebuilds of L rebuilt back; group G11 |
| 11-20 | 11 (proposed) | 11-10, 11-11, 11-19, 11-21 | no (stub) | SITE-09, DOM-07, DOM-11, DOM-13, DOM-14 | 10-10, 10-15, 10-16, 10-18, 10-19 | Stub. Attributes, version scope and section rules on L; fine-tuning on TRAIN, never bound; the prompt arm not run (no reviewer); group G12 |
| 11-21 | 7 (proposed) | 11-05, 11-10, 11-11 | no (stub) | SITE-09, DOM-07, DOM-14 | 10-14 | Stub with a fixed contract. Organisation L: decision 30 on the storage projection, the second ingest, the wrapper on L, the equivalence with R, statistics of L, the BM25 rung on L under decision 18 (b); closing line `site L index recorded` or a phase outcome; group G10 |
| 11-22 | 12 (proposed) | 11-13, 11-14, 11-16, 11-17, 11-18, 11-19, 11-20 | no (stub) | SITE-11, DOM-02, DOM-05, DOM-08, DOM-10 | 10-20 | Stub. The other query-layer transforms as arms on R; the configuration record, one line per arm; `configs/finance-candidate.json`; decision 33; group G13 |
| 11-23 | 13 (proposed) | 11-22 | no (stub) | SITE-11, SITE-12, DOM-01 to DOM-06, DOM-09, DOM-12 | 10-13, 10-21, 10-23 | Stub, not met from the start: `G14: not met: no real set`, `finance scorecard: not built (no real set, G14)`; no station, no scorecard, no go-live; group G14 |

### 11-10 (wave 5; `depends_on: []`; `autonomous: true`; SITE-09, DOM-14)
- **Objective:** the helper, the step tables, the read queries and the registered arm files the later waves run under; no governed run, no paid call, no project call.
- **Tasks (two parts):** Part A: 1 `auto` (tests first) "Revision 3 entries, later-wave tables, read queries, step commands, configs and `arm-files`"; 2 `auto` (tests first) "The run route of group G6". Part B (continuation session on `exec/11-10`): 3 `auto` "Group G7"; 4 `auto` "Groups G8 and G9"; 5 `auto` "Every helper call of plans 11-11 to 11-23 parses; README; close".
- **files_modified:** `P11/checks/phase11_checks.py`, `P11/checks/test_phase11_checks.py`, `P11/checks/README.md`, `P11/configs/README.md`, `P11/configs/site-variables.json`, the 23 arm files, 23 twin files and 5 delta files.
- **What it changes:** `GATE_AMENDMENTS` names every Revision 3 commit with `LATER_WAVE_STEPS` (OS-11-1 to OS-18-4); twelve caps; nine words; two Anthropic steps (OS-15-1 by decision 25, Fable-pinned under (b); OS-17-1), three exceptions, sixteen `no generation call` lines; `OWNER_ACTS` OS-14-3; `CLEANUP_STEPS` OS-14-4; `MYRAG_FIN_TRANSLATION_KEY`; not-run readings per step with their causes (`NOT_RUN_CAUSES`, `NOT_RUN_CAPS`); decision value sets 17 to 29; usage bases `query_bytes`, `reembed_tokens` and `provider_report` before and after; eleven queries; new commands of items 1 to 4; changed `readings`, `sql`, `sql-expect`, `spend`, `auto-step`, `owner-started`, `preflight`, `anthropic-route`, `env-present`, `env-names`, `vercel-state`, `line`, `review-note`, `env-sh`, `decisions`. No earlier threshold, cap, word, model or reading moves.
- **Tests (committed in `test_phase11_checks.py`):** `RevisionThreeEntry`, `LaterWaveTables`, `SpendLaterBases`, `RegisteredQueries`, `ArmFiles`, one class per new command, `ReadingsG6` to `ReadingsG9`, `VerifyLinesParse` (every branch of every automated line of plans 11-11 to 11-23; at least 400 calls); the ten classes that stand keep passing.
- **Rules:** V-2 to V-4 (registration commits, no run), the Revision 3 sentences of V-5 to V-16, section LW, groups G6 to G9.
- **Owner steps:** none.

### 11-21 (stub; proposed wave 7; `depends_on: [11-05, 11-10, 11-11]`)
- **Contract** (fixed now; `11-21-PLAN.md` "Contract"): `REC/site-l-index.md` with the closing line `site L index recorded`, or a phase outcome line with `after outcome: asked`; `11-21-SUMMARY.md` on `origin/exec/11-21`; the corpus of R in L (`L documents: <n> of <n> manifest files ready`, `ingest fingerprint of L equals R: yes`); `L before` and `L after` from `index-state`; its own saved `tenant-documents` answer of L under `PRIV/site-l/state/` with `tenant-documents (L) sha256`; `wrapper on L: proven (P11_ORG=L, ...)` on the 20-item tracer; `lexstats check (L): ready` when a BM25 arm runs on L, else `write W-21-1: not made (no BM25 arm on L)`; under decision 18 (b) the BM25 rung on L (`lexical rung (L): ...`); `backup sha256` of `site-l/11-21/backup-11-21.tar.gz`; no write on L after the closing line.
- **Owner steps:** O-40 (decision 30 with the storage projection; cap `index-l`), O-41 (`go W-21-1`, only with a BM25 arm on L).

### 11-19, 11-20, 11-22, 11-23 (stubs)
- As the plan rows above; each stub file lists its goal, dependencies, owner checkpoints, cost basis, the readings registered from the start and what its detailed plan must settle. 11-19 and 11-20 are writers of L in the chain 11-21, 11-18, 11-16, 11-19, 11-20; each rebuild of L is rebuilt back after its arm's runs. 11-23 writes its phase outcome last, so it holds no step of another plan.

**Threat ids** (append to "Threat ids of the later waves"): 11-10 `T-11-91` to `T-11-99` and `T-11-SC-10`; stubs reserve 11-19 `T-11-180` to `T-11-189`, 11-20 `T-11-190` to `T-11-199`, 11-21 `T-11-200` to `T-11-209`, 11-22 `T-11-210` to `T-11-219`, 11-23 `T-11-220` to `T-11-229`, and `T-11-SC-19` to `T-11-SC-23`.

**File ownership** (rows to add):

| File | Created by | Later written by |
|------|------------|------------------|
| `REC/site-l-index.md`, `REC/prices-11-21.md`, `REC/operations-11-21.md` | 11-21 (detailed plan) | none; 11-16, 11-19, 11-20 read the closing line, 11-18 the summary |
| `REC/table-arms.md`, `REC/prices-11-19.md`, `REC/operations-11-19.md` | 11-19 (detailed plan) | none |
| `REC/structure-arms.md`, `REC/prices-11-20.md`, `REC/operations-11-20.md`, `P11/handoffs/11-20-structure-gaps.md` | 11-20 (detailed plan) | none |
| `REC/finance-candidate.md`, `REC/prices-11-22.md`, `REC/operations-11-22.md`, `P11/configs/finance-candidate.json` | 11-22 (detailed plan; the configs file is a registration commit before any later read, as Legal's 10-20) | none |
| `REC/real-set.md` | 11-23 | none |

Private paths: `PRIV/site-l/` (11-21: `state/`, `runs/tracer/`, `runs/equivalence/`, `runs/bm25-l/`, usage file, `calls.jsonl`, `stack-stop.jsonl`, `backup-11-21.tar.gz`); `PRIV/table-arms/` (11-19); `PRIV/structure-arms/` and the fine-tune bundles (11-20); `PRIV/candidate/` (11-22). Bucket prefixes `site-l/11-21/`, `table-arms/11-19/`, `structure-arms/11-20/`, `candidate/11-22/`.

## Owner-step rows (proposed; for `11-OWNER-STEPS.md` Part 3 under a heading "Stub plans, proposed: registered with their detailed plans")

| # | Plan | What to do | Fits an iPhone | Cost | Recommendation |
|---|------|------------|----------------|------|----------------|
| O-40 | 11-21 | The session shows the storage projection of organisation L (the database size now, about 1.15 GB more for L, the candidate vectors of plan 11-12, the ceiling of 4,096 MB). Answer decision 30: `a` build L, `b` do not build it; and the cap line `index-l` $3.00. Example: `30 a; index-l approved` | yes | at most $3.00 | `30 a; index-l approved`: every rebuild and tenant-data arm needs L |
| O-41 | 11-21 | Only when a BM25 arm runs on L: the session shows the counts of write run W-21-1 (lexical statistics rows for L, nothing else). Reply `go W-21-1` | yes | none | go |
| O-42 | 11-19 | Answer decision 31 (`a` measure the calculation arms with answered runs on the `cv` items; `b` leave them not run) and the cap lines `table-arms` $5.00 and `calc-arms` $3.00. Later one `go W-19-<n>` per rebuild of L the session reports | yes | at most $8.00 | `31 b` unless you want the 24-item reading; caps approved |
| O-43 | 11-20 | Answer decision 32 (`a` fine-tune one base on L's TRAIN groups, pilot first; `b` no fine-tuning) and the cap lines of the plan. Later the goes for the attribute and rule imports and the consent; the GPU host is your account (a computer) | yes, except the GPU host | the caps the detailed plan registers | as the detailed plan recommends |
| O-44 | 11-22 | The cap line `query-layer` $3.00; then, after the configuration record, decision 33: accept or decline each candidate line, one word per line | yes | at most $3.00 | accept what the record marks kept |
| O-45 | 11-23 | Read the phase's closing line (`finance scorecard: not built (no real set, G14)`) and answer `after outcome`: `none` (the phase ends) or the plans still to run. A reviewer named later means a new registration on items no arm has read, never a reopening | yes | none | `none` once every other plan has closed |

## Gate text (append after group G9; one dated bullet in the header's Revision 3 paragraph: "groups G10 to G14: readings of the stub plans registered now; no detailed plan yet")

### G10. Organisation L (plan 11-21; readings registered now, rules with the detailed plan)

The contract of plan 11-21 (`11-21-PLAN.md`, "Contract") is registered here: the record `REC/site-l-index.md` and its closing line `site L index recorded`; `11-21-SUMMARY.md` on `origin/exec/11-21`; the corpus of R ingested into L from the same manifest with the commands and switches of group G2 and the profiles switch unset; `L before` and `L after` from the registered query `index-state`; its own saved `tenant-documents` answer of L; the wrapper of rule G6-1 with `P11_ORG=L`, proven on the 20-item tracer; the statistics of L when a BM25 arm runs on L (write run W-21-1); the BM25 rung on L under decision 18 (b); no write on L after the closing line. **Phase outcomes**, each with `after outcome: asked <UTC minute>`: `finance scorecard: not built (organisation L declined, owner decision 30)`; `finance scorecard: not built (cap not approved, owner decision 4: index-l)`; `finance scorecard: not built (G10-2 FAIL)` (the dry-run projection above the cap, or an ingest with fewer than 99% of the manifest files `ready` or a hash that differs); `finance scorecard: not built (G10-3 FAIL)` (the equivalence of L with R through the ladder's equivalence arm on the DEV half fails, also with the statistics of L not ready for a BM25 equivalence arm). What follows: `terminology arms: not run (no organisation L)` (11-16), `document translation: not run (no organisation L)` (11-18), `site rebuild arms: not run (no organisation L)` (11-19, 11-20), `candidate vectors: not written (no organisation L)` (11-12 under decision 19 (b); note 3). **Not-run readings:** `write W-21-1: not made (no BM25 arm on L)`; `BM25 rung on L: not run (measured on R, decision 18 (a))`; `BM25 rung on L: not proven (BM25 serving)`. The rule texts G10-1 to G10-4 (storage, ingest, equivalence, the BM25 rung), the steps OS-21-1 and OS-21-2, the cap `index-l` $3.00, write run W-21-1 and decision 30 are registered by the revision that promotes the stub, before any step.

### G11. Tables, quantity tokens, calculation (plan 11-19; readings registered now)

`table arms (zh): cannot act (zh: one table)`; `not read (cell below 30): cv` and `not read (cell below 30): multi_step_calc` (24 DEV items each; report only); `calculation arms: not run (no answered run registered)` until the detailed plan registers an answered run under decision 31 (a), and `calculation arms: not run (owner decision 31 (b))`; `site rebuild arms: not run (no organisation L)`; the limit line `quantity tokens: money amounts read as numbers only (no currency or scale unit in the registry; hand-off A-13)`. Every rebuild of L for these arms is a write run with the owner's go and is rebuilt back after the arm's runs.

### G12. Structure, fine-tuning, the finance system prompt (plan 11-20; readings registered now)

`prompt arm: not run (no reviewer)` (11-CONTEXT A-20; Legal's Amendment 2 reading), counted while no reviewer is named; `fine-tune slot: not bound (D-32)`; `training: not run (owner decision 32 (b))`, `training: not run (cap not approved)`; `structure: not run (rules did not change the cut)`; `site rebuild arms: not run (no organisation L)`. Training reads TRAIN groups only (DOM-13). Attribute rows, rule sets, header templates and the consent are tenant data of L, written by write runs with the owner's go.

### G13. The finance candidate (plan 11-22; readings registered now)

One line per arm of plans 11-11 to 11-20: `candidate line <arm>: kept | not kept | <its registered not-run, cannot-act or not-exercised line>`; `finance candidate: none (no arm kept)` (the reference stays: DOM-05); the three `cannot act` lines of rule G9-2 carried unchanged; `<transform>: not exercised (<n> items)` from the gate counts of rule G9-3; `query layer arms: not run (cap not approved | owner decision 11 | no vendor-side cost source)`; `terminology in the candidate: not admitted (owner decision 26 (a))` while that line stands and the kept build holds machine-read entries; `site settings of the candidate: not deployed (D-41)`. A query-layer step uses the registered V-16 exception form of Revision 3.

### G14. Real set, scorecard, go-live (plan 11-23; not met from the start)

Golden v1 has no human review and no reviewer exists (11-CONTEXT A-20): no item a person wrote or labelled exists, and the population `real` counts only such items. Plan 11-23, run last, writes `G14: not met: no real set`, `review station: not started` and the phase outcome `finance scorecard: not built (no real set, G14)` with `after outcome: asked <UTC minute>`, and nothing else: no Reference B, no `gate-population.finance.json`, no scorecard registration or read, no settings decision from a scorecard, no go-live (DOM-01, SITE-12). A reviewer named later serves a new registration on items no arm has read; it never reopens this group.

## Requirement coverage (rows to merge)

| Requirement | Covered by | Note |
|-------------|-----------|------|
| SITE-09 | also 11-10 (every site arm checked by a registered command), stubs 11-19, 11-20, 11-21 | |
| DOM-14 | also 11-10 (twelve caps and their steps known to the preflight before any run), stub 11-21 (cap `index-l`, a 20-item tracer on L first) | |
| DOM-07 | stubs 11-19, 11-20, 11-21 | tenant data and rebuilds only in L; gaps to hand-off notes |
| DOM-11 | stubs 11-19, 11-20 | capability arms with gates first |
| DOM-13 | stub 11-20 | training on TRAIN groups only |
| SITE-11, DOM-02, DOM-05, DOM-08, DOM-10 | stub 11-22 | the configuration record; both registers closed |
| SITE-12, DOM-01, DOM-03, DOM-04, DOM-06, DOM-09, DOM-12 | stub 11-23 | not met: no real set (A-20); recorded, not built |
</content>
</invoke>
