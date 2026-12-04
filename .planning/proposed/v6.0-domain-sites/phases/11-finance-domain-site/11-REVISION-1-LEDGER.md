# Phase 11 Revision 1 Ledger: foundation gaps reported by the plan writers

Source: the four plan writers' reports of 2026-12-04, plus two orchestrator relays (A-15, A-16 in `11-CONTEXT.md`). Each gap is fixed in the foundation (gates, index, helper, configs, owner steps, validation) and, where the plan worked around it, the plan is brought back to the foundation. Status is filled by the revision.

## From 11-01 and 11-04

| Id | Gap | Status |
|---|---|---|
| R1-01 | A-15: `SITE_RELEASE_BRANCH` is missing from `configs/site-variables.json`; index, GS-3 and OWNER-STEPS say "five variables"; `env-names` has no exact-set check, so 11-01 greps its `6 variable names read` line | |
| R1-02 | `owner-go` fails on a go beside `write W-04-1: not made (token lacks the permission)`; a PATCH refused after the go was written as superseded by W-04-3; `auth-urls` has no fallback when the token cannot read the Auth configuration (owner sets the URLs in the dashboard and confirms) | |
| R1-03 | GS-7's relayed line (`legal first deployment finished: ...`) sits in the README, which 11-04 may not write: name the writer and the file | |
| R1-04 | `vercel-state --stage linked|released` reads preview and build-step `owner confirmed` lines from `site.md` that are not listed for 11-04; no dashboard page is named for confirming previews disabled | |
| R1-05 | `branch-at 'placeholder commit'` fails after the release; 11-01 also accepts `deploy commit` | |
| R1-06 | `vercel-state --stage released` cannot pass after a failed first build unless the owner deletes that deployment: register the reading of a failed release build (state, no public alias, the retry) | |
| R1-07 | Not in the index: the `vercel.json ignoreCommand` record line (A-15), and 11-04's bucket copy of private verify inputs | |

## From 11-08 and 11-02

| Id | Gap | Status |
|---|---|---|
| R1-08 | No private path is registered for 11-08 (`PRIV/registers/` was used) | |
| R1-09 | Decision 9 (a)/(c) says Chinese is `thin (owner decision 9)`, but `lang-shares` fails that line when Chinese has 8 or more DEV and TEST groups | |
| R1-10 | Decision 9 (b): nothing registers where the later answer goes (`corpus.md`, read with `9=a|c@corpus.md`, was used) | |
| R1-11 | Decision 5 (b): `overlap` needs `--min-shared-issuers 0`; together with 10 (c) it fails by construction | |
| R1-12 | Decision 10 (b): no plan writes the owner's reading into row C-02 | |
| R1-13 | G5-13 "its share" has no number | |
| R1-14 | G5-4 has no finance condition, so a general retrieval set (T2Ranking) reads `suitable` | |
| R1-15 | `reserve` has one `sets` object for two source files | |
| R1-16 | A registration wall has no exit (mapped to `fetch refused`) | |
| R1-17 | The index command list for 11-02 omits `count` and `jsonl` | |

## From 11-03 and 11-05

| Id | Gap | Status |
|---|---|---|
| R1-18 | G2-1 pairs `dry-run projection: $<amount>` with `line --max`, which cannot read `$` | |
| R1-19 | The answered question per language after ingest (A-08) has no rule, estimate or cost source; three answered requests were added to OS-05-2 (bound about $0.11) | |
| R1-20 | No reading for an arm whose host the proxy does not reach (a wait was used), nor for a model row not admitted (G5-2 line, arm left out) | |
| R1-21 | The index gives 11-03 `depends_on: [11-02]`; it reads register and egress rows of 11-08, so 11-08 belongs in `depends_on` | |
| R1-22 | Index command lists lack `sha` and `register` (11-03), `on-branch` and `sql-expect --name site-tenants` (11-05) | |
| R1-23 | G2 has no check that an amended filing became a version (D-31), and the manifest has no lineage column | |
| R1-24 | G2-8 names 11-03's inputs, which 11-05's container may not hold | |
| R1-25 | V-8 does not say a verify passes on a phase outcome | |
| R1-26 | G1-4 names no index for `voyage-finance-2` (English chunks only was used) | |

## From 11-06 and 11-07

| Id | Gap | Status |
|---|---|---|
| R1-27 | `golden-cells --stage draft` and `--stage freeze` read the same last `G3-3` line | |
| R1-28 | No verify form is registered for a phase outcome a plan writes itself | |
| R1-29 | No helper recomputes G3-1, G3-2, G3-4 or operations rows; added record lines `draft items`, `kept by hash split`, `scorecard slice design`, `11-NN calls logged: N of N` are not registered | |
| R1-30 | Index command lists omit `on-branch`, `count`, `nofn`, `target` (11-06) and `register` (11-07) | |
| R1-31 | `spend` needs `exp3 spend: $0.00` beside `exp3: not run (...)`; the index says "or" | |
| R1-32 | `calc.paraphrase_group` is required by the contract; G3-8 does not name it | |
| R1-33 | A `not read (cell below 30)` line for a category or type slice fails `readings` | |
| R1-34 | G3-5 has no rule for a high rejection rate in the human review | |
| R1-35 | `human_verify_mode` is `end-of-phase` in `.planning/config.json`; the index has two `checkpoint:human-verify` tasks: state why they stay (live owner steps) | |
