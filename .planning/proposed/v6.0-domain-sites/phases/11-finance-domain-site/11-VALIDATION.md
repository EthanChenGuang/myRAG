---
phase: "11"
slug: "finance-domain-site"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-04"
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Sources: `11-RESEARCH.md` section R8, `11-GATES.md`, `checks/README.md`. Scope: plans 11-01 to 11-08.

This phase writes no product code. Its checks are on record files, saved answers, registration files, hashes, tracked paths and git refs. Each check runs without a model, a database or a deployment: a task that needs remote state ends its action with the call and saves the answer, and its verify reads the saved file.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | the phase's check helper `checks/phase11_checks.py` (rule V-4 of `11-GATES.md`: read-only, standard library, no network call), called as `python3 -I <helper> <command>`; plus `git` |
| **Config file** | none; the checks are the `<verify>` commands of each plan |
| **Quick run command** | the task's own `<automated>` line |
| **Full suite command** | every plan's `<automated>` lines in wave order |
| **Estimated runtime** | under 60 seconds per verify (`md-tables` hashes the corpus files: about 100 MB) |

---

## Sampling Rate

- **After every task commit:** the task's `<automated>` line, `test -z "$(git ls-files eval/golden/private)"` and the product-path check of rule V-3.
- **After every plan wave:** all record-line checks of the wave and the registration proof `python3 -I checks/phase11_checks.py pushed`.
- **Before every paid or live step (rule V-6):** `preflight`, run by the session; for an owner-started step after the owner's word. Nothing starts unless its saved output ends `ok preflight`.
- **After every paid or live step:** `auto-step --usage` or `owner-started`, then `spend` for the cap.
- **Checkpoints:** `workflow.human_verify_mode` is `end-of-phase`; no plan has a `checkpoint:human-verify` task. Every owner step is a `checkpoint:human-action` task, which no mode approves automatically.
- **Phase gate:** not reached in these waves; the scorecard is a later wave.
- **Max feedback latency:** 60 seconds.

---

## Per-Task Verification Map

Kinds of check, each able to fail:

| Kind of task | Requirement | Threat it answers | Automated check |
|--------------|-------------|-------------------|-----------------|
| Record line written | all | a closing marker without its property | `line` (a fixed line, or a value by `--equals`, `--one-of`, `--match`, `--min`, `--max`, an amount by `--max-usd`); a property is always read by its own command from saved files |
| Target check | SITE-01, SITE-02 | a write to production, the medical or the legal project | `target` (by value and by hash), `target --projects`, `target --operations` |
| Build control | SITE-01, SITE-03 | a stray branch built with the finance keys, or as the production deployment; a variable nobody registered | `vercel-state --stage created\|linked\|released` (previews from a saved answer only; a failed release build only when recorded), `env-names` (exact set), `branch-at` (`--or`, `--on`), `ignore-command` |
| Schema equals the trunk commit | SITE-02 | schema and code from different commits | `schema-pair --stage applied\|before-push\|after-push`, `sql-expect --name catalog`, `grants` |
| Registration proof | SITE-06, SITE-09 | a run starts before its rules are on the remote | `pushed [--registered] [--run-head]` |
| Owner decision answered by value | SITE-01, DOM-14 | a session picks an option, or acts on `open` | `decisions <n>=<values>` (`--later <record>` for a decision answered again after its wait); every other answer has a registered exit |
| Paid or live step | DOM-14 | a session starts the owner's step; a step runs without estimate, preflight or counted cost | `preflight`, `auto-step`, `owner-started` (start line, registered word, order against the preflight) |
| Spend | DOM-14 | overspend; a cost nobody can establish | `spend --cap-id` recomputes from usage lines and the price file of the starting commit |
| Generation route (rule V-16) | DOM-14, DOM-08 | a generation step on OpenRouter although Anthropic can run it; the key printed or written; a silent second route | the `preflight` of OS-03-1 and OS-06-1 checks the key guard by presence and `egress E-06: allowed`; `spend` fails on a generation usage line that is not `Anthropic` with a model registered for its step; `anthropic-route` reads the route line, or the fixed exception line of OS-04-2 and OS-05-2 |
| Egress before text is sent | DOM-08 | text reaches a vendor whose row is not verified or not allowed | `egress` (also inside `preflight`); `spend` fails on a usage line of such a row |
| Count against an independent expected count | all | `0 of 0`, a partial load, an empty set passes | `nofn --need-expected`, `count`, `sql-expect --lines`, `items --count-record` |
| Positive control beside an empty reading | SITE-07 | a broken pipeline counts as isolation; an empty overlap as "no overlap" | `isolation` (R hits, E `empty` not `error`), `overlap` (at least one shared issuer; `--min-shared-issuers 0` only under decision 5 (b)), `grants` (no row fails), `sql-expect --min` |
| Registers | DOM-08, DOM-10 | an unlicensed resource is opened | `register --use <use>`, `register --count-label`, `public-ids` |
| Corpus is the frozen corpus | SITE-04, SITE-05, DOM-13 | a lost container, a changed file, a leak across splits; an amended filing stored as a second document | `md-tables`, `split-check` (also the lineages), `pairing`, `overlap`, `lang-shares`, `exp1-subset`, `ingest-check` (version lineages) |
| Per language and per pair | SITE-06, SITE-09 | a thin cell decides; a dropped arm runs or a kept arm is skipped | `exp1-cells`, `readings` (`not read (cell below 30)`; `--exp1` ties `not run (dropped by G1-6)` to plan 11-03's lines), `golden-cells`, `miss-causes` |
| Frozen sets | SITE-08 | the set changes after a read; items silently dropped; a gold document outside its half or a quote that is not in its file; an item frozen without the verdict `ok`; the set read as reviewed by a person | `golden-source`, `golden-spot`, `golden-review --machine-read` (one line per draft item, the rejection reading, the fixed line), `golden-freeze --machine-read` (verdict `ok`, marker `m`, no approved item), `review-note`, `items --sha-record`, `sha` |
| Private data not tracked | DOM-07 | text committed | `git ls-files eval/golden/private` is empty |
| No product edit, no package change | DOM-07 | a domain string in code; `T-11-SC-NN` | the product-path check of every final verify |
| Operations logged | SITE-01, SITE-02 | a call that leaves no trace | `target --operations`, `ops-rows` (table rows against the calls a plan's code logged), `count`/`line` on the named rows, `owner-go` for write runs |

One row per task. "Closing line" is the fixed line the task writes last; it is read by `line --bare` after the commands of the row passed.

| Plan | Task | Requirement | Rules | Check commands | Closing line |
|------|------|-------------|-------|----------------|--------------|
| 11-01 | 1 owner approval, decisions, projects | SITE-01, DOM-14 | V-12, GS-1 | `decisions 1=approve '2=a\|b' '3=en\|it\|zh' 5 9 10 12 14 15`, `decisions --listed 4/<cap> 11/<row> 6 7 8 13`, `line` on the two creator lines | `decisions recorded` |
| 11-01 | 2 access check | SITE-01 | V-1, V-9, GS-2 | `target --first`, then `target --projects --operations`, `line` on status, region, plan | `access verified` |
| 11-01 | 3 build control | SITE-01 | GS-3 | `vercel-state --stage created --settings`, `env-names --stage 11-01` (six names, no other), `branch-at --or <site.md> 'deploy commit' --on main` | `vercel verified` |
| 11-08 | 1 licence register | DOM-10 | V-4, G5-1 to G5-4 | `pushed`, `register --count-label --prefix T C B M`, `line --match` on the sixteen suitability lines (five conditions), `jsonl` on the wording note | `licence register recorded` (count line) |
| 11-08 | 2 identifier lists | DOM-10 | G5-5, G5-6 | `public-ids --sha-record --moved-record --count-record`, `on-branch`, `line --bare 'benchmark text kept: none'` | `public identifier lists recorded` |
| 11-08 | 3 egress register, issuer pages | DOM-08 | G5-7, G5-8, G5-9 | `register --file egress.md --count-label --prefix E`, `line --match` on `Chinese issuer pages`, `decisions` on decision 9 for the two answered forms | `registers recorded` |
| 11-02 | 1 licence record, decisions, probes | SITE-04 | G5-2, G5-6, G5-8, G5-9 | `decisions 5 '10=a\|b\|c' '15=a\|b'`, `decisions --later <corpus.md> '9=a\|c'`, `register --use eval <rows>` (under decision 10 (b) also `--use train C-02` and `--use serve C-02`), `sha` and `public-ids` on the list, `jsonl`; under decision 5 (a) `line --equals supplied` on `sec contact` (the contact is an environment value, in no file) | `licences confirmed` |
| 11-02 | 2 select and download | SITE-04 | G5-9 | `on-branch` (issuer lists pushed before the fetch), `count` on the request log, `line` on source lines | `download complete` |
| 11-02 | 3 convert, screen, split | SITE-04, SITE-05, DOM-13 | G5-10, G5-11, G5-13 | `overlap` (`--min-shared-issuers 0` under decision 5 (b)), `split-check`, `pairing`, `md-tables`, `count` on the screen file | `split written` |
| 11-02 | 4 measure, record, publish | SITE-04, SITE-05 | G5-12, G5-9, V-2 | `lang-shares`, `sha` (manifest), `on-branch` (scripts, `manifest-public.csv`); under decision 5 (a) `line --match` on `sec contact in files: none (<n> files read)` | `corpus recorded` |
| 11-04 | 1 schema | SITE-02 | V-1, V-9, GS-4 | `target`, `schema-pair --stage applied`, `line --equals 0` on `re-apply errors` | `schema applied` |
| 11-04 | 2 catalog, buckets, probes | SITE-02 | GS-5 | `sql-expect --name catalog`, `grants`, `count --where refused=true --equals 6 --all` | `catalog verified` |
| 11-04 | 3 variables, pair, release | SITE-03 | V-6, V-7, GS-6, GS-7, GS-8 | `env-names --stage 11-04`, `vercel-state --stage created` (before the link), `legal-finished --record <site.md>`, `schema-pair --stage before-push`, `owner-started --preflight-dir OS-04-1`, `vercel-state --stage linked`, `vercel-state --stage released`, `schema-pair --stage after-push`, `branch-at`, `ignore-command` | `deployment state: READY` (value line) |
| 11-04 | 4 address, accounts, smoke | SITE-03, ENV-08 | V-10, GS-9, GS-10 | `count` on the address request, `auth-urls --response ... --record <site.md>`, `owner-go --all W-04`, `sql-expect --name operator-account`, `sql-expect --name site-tenants`, `owner-started --preflight-dir OS-04-2`, `line --equals` on four smoke lines, `anthropic-route OS-04-2` (the exception line of rule V-16) | `site smoke passed` |
| 11-03 | 1 readiness, script, subset | SITE-06 | V-4, V-11, G5-2, G5-13, G5-14 | `pushed --registered`, `decisions 4/exp1=approved`, `md-tables`, `sha` (manifest), `egress --must-allow E-01 E-02 E-06`, `register --use eval M-01`, `exp1-subset` | `subset recorded` |
| 11-03 | 2 questions (OS-03-1) | SITE-06 | V-5 to V-7, V-16, G1-1 | `auto-step --usage OS-03-1`, `anthropic-route OS-03-1`, `exp1-cells` | `questions recorded` |
| 11-03 | 3 arms, rerank, readings (OS-03-2, OS-03-3) | SITE-06 | G1-2 to G1-9 | `auto-step --usage OS-03-2 OS-03-3`, `spend --cap-id exp1`, `readings --rules g1`, `pushed --run-head`, `on-branch` | `exp1 recorded` |
| 11-05 | 1 manifests, price file, stack commands | SITE-07 | V-13, V-14, G2-6 | `decisions 4/baseline-ingest=approved '12=a\|b'`, `md-tables`, `doc-type --manifest`, `env-sh`, `sha`, `atleast`, `pushed --registered` | `stack ready` |
| 11-05 | 2 dry run and backfill (OS-05-1) | SITE-07 | G2-1, G2-2 | `auto-step --usage OS-05-1`, `line --max-usd 3.00` on the projection, `spend --need OS-05-1:computed` | `backfill complete` |
| 11-05 | 3 checks, probes and answer check (OS-05-2), backup | SITE-07 | G2-3 to G2-9 | `ingest-check` (with the lineage lines), `doc-type --response`, `sql-expect --name org-counts` (R, E, L), `isolation`, `count` on the answered requests (or `line --bare 'answer check: not run (cap)'`), `auto-step --usage OS-05-2`, `anthropic-route OS-05-2` (the exception line of rule V-16), `spend --cap-id baseline-ingest`, `sha` (backup) | `baseline ingest recorded` |
| 11-06 | 1 draft and machine checks (OS-06-1) | SITE-08 | V-7, V-9, V-11, V-16, G3-1 to G3-4, G3-8 | `decisions 4/golden-draft=approved 13=a`, `egress --must-allow E-06 -- E-06`, `line --equals E-06` on `drafting vendor rows`, `anthropic-route OS-06-1`, `owner-started --usage --prices OS-06-1`, `spend --cap-id golden-draft` (batch units, registered models), `golden-source` (G3-1, G3-2), `golden-spot` (G3-4), `golden-cells --stage draft --calc` (`G3-3 draft`, G3-8), `sha` (draft), `items --count-label 'draft items'`, `ops-rows` | `machine checks recorded` |
| 11-06 | 2 machine review (OS-06-2; gate amendment 2) | SITE-08 | V-5 to V-7, V-12, V-16, G3-5 | `pushed --run-head` (both run heads), `decisions --later <golden.md> 4/golden-machine-review=approved`, `egress --must-allow E-06 -- E-06`, `anthropic-route OS-06-1 OS-06-2`, `owner-started --preflight-dir --usage --prices` for OS-06-1 (the closed step still reads) and for OS-06-2, `spend --cap-id golden-machine-review`, `sha` (draft and machine-read file), `count --equals-label 'draft items'` on the machine-read file, `golden-review --machine-read` (one well-formed line per draft item, counts, `G3-5 rejection`, the fixed line), `line --equals` on `golden v1 review`, `ops-rows` | `review recorded` |
| 11-06 | 3 freeze | SITE-08 | G3-1 to G3-3, G3-5 to G3-7 | `golden-freeze --machine-read` (the recorded file; every frozen item a draft item with the verdict `ok`; marker `m` only; `items approved by a reader: 0`), `anthropic-route OS-06-1 OS-06-2`, `spend --cap-id golden-machine-review`, `line --equals` on `golden v1 review`, `golden-cells --stage freeze --calc` (`G3-3`), `golden-source` on the frozen file, `spend --cap-id golden-draft`, `items` on both half files, `nofn` on `kept by hash split`, `ops-rows` | `golden v1 frozen` |
| 11-07 | 1 registration, export | SITE-09 | V-4, V-9, G4-1, G3-5 | `pushed --registered`, `decisions 4/exp2=approved`, `sql-expect --name org-counts --lines`, `items`, `nofn --need-expected`, `line --equals` on `golden v1 review` in `golden.md` and in the record, `ops-rows --prefix 11-07` | `export recorded` |
| 11-07 | 2 arms, exp2, exp3 (OS-07-1) | SITE-09 | V-7, G4-2 to G4-6 | `owner-started --usage --prices OS-07-1`, `spend --cap-id exp2`, `spend --cap-id exp3` (or `--allow-none --paid-results`), `readings --rules g4` on both results files (exp2's with `--exp1 <exp1.md>`), `review-note` (the fixed line under every table) | `arms recorded` |
| 11-07 | 3 failure report, hand-off note | SITE-10, DOM-07 | G4-7 to G4-9 | `miss-causes`, `review-note`, `sha` (hand-off note), `ops-rows --prefix 11-07` | `failure report recorded` |
| 11-07 | 4 owner checkpoint | SITE-09 | G4-9 | `line --equals 'open (D-40)'` on `scorecard slice design`, `line --bare 'owner checkpoint recorded'`, `review-note` | `owner checkpoint recorded` |
| 11-09 | 1 amendments entry, step OS-06-2 | SITE-08 | V-4 to V-7, V-12, V-16 | `python3 -I checks/test_phase11_checks.py GateAmendmentTwo StepOs062Registration` (and the two earlier classes), the amendment hash as the last commit of `11-GATES.md`, no change outside `checks/` | tests pass |
| 11-09 | 2 machine-read file in `golden-review` and `golden-freeze`; `review-note` | SITE-08 | G3-5, G3-7, the G4 preamble | `python3 -I checks/test_phase11_checks.py` (all classes: `MachineReadReview`, `MachineReadFreeze`, `ReviewNote`, `VerifyLinesParse` among them), `--help` of the three commands, no function of the human review left, the product-path check | tests pass |

Every row is preceded in its task by the leading branch `stop-answers --ended 11-NN` and, in the plan's final verify, by `stop-answers`, the private-path check and the product-path check. A task of a plan that wrote its own phase outcome passes on the outcome line by the form of rule V-8 (`line --label 'finance scorecard' --equals ...` before the checks). Each `<automated>` line reads a record that does not exist at HEAD, so every check fails before its task runs.

---

## Wave 0 Requirements

- [x] `11-GATES.md`: rules V-1 to V-16, groups GS, G5, G1 to G4, the step table, the decision table, the registered exits; written by the planner on 2026-12-04.
- [x] `checks/phase11_checks.py` with `checks/README.md`: 51 commands (Revision 1 added `ignore-command`, `golden-source`, `golden-spot` and `ops-rows`; Revision 2 added `anthropic-route` and `env-present`, the guard of rule V-16 in `preflight`, the route rule in `spend`, and the `reviewer named` line in `golden-review` and `golden-freeze`); run by the planner on fixtures (missing-input, pass and fail cases; the git-dependent commands in a temporary repository with a bare remote), and every `<automated>` line of the eight plans was parsed against the helper's own argument parser. No live call.
- [ ] Gate amendment 2 (2026-12-05): the helper change is plan 11-09 and is not made by the planner. It adds the amendments entry for step OS-06-2, the cap `golden-machine-review`, `--machine-read` on `golden-review` and `golden-freeze`, and the command `review-note`, with six named test classes committed in `checks/test_phase11_checks.py`. The planner parsed the `<automated>` lines of plans 11-06 and 11-07 against the helper as it stands: every call is accepted except those that use what plan 11-09 adds (`--machine-read`, `review-note`); the committed test `VerifyLinesParse` closes that gap after the helper change.
- [x] `configs/f0-default.json`, `configs/f2-v2-dense.json`, `configs/site-variables.json` with their hashes in `configs/README.md`; the two arm files validate as `RegressionRunConfig`.
- [x] `11-OWNER-STEPS.md` with the two step lists the helper reads.
- [ ] The four files and directories above committed and pushed before the first governed run (`pushed` fails otherwise). The planner does not commit; the orchestrator does.
- [ ] `eval-finance/` scripts on `ops/orchestrator-briefs`: written by the executing plans, each pushed before its plan closes.

---

## Manual-Only Verifications

| Behaviour | Requirement | Why manual | How it is recorded and checked |
|-----------|-------------|------------|-------------------------------|
| The owner's approval, decisions and the word `create finance projects` | SITE-01, DOM-14 | only the owner may give them | decisions 1 to 15 were answered on 2026-12-04 and are recorded in 11-CONTEXT A-17; plan 11-01 writes the README decision lines from that relay, with their provenance, and asks nothing again; `decisions` by value (the helper was run against a README with exactly these values); the word is still typed by the owner |
| The SEC contact (decision 5 (a)) and the Anthropic key (rule V-16) in the environment of the executing session | SITE-04, SITE-06, SITE-08 | personal data and a secret: neither passes through a file, a record or a commit | the owner or the orchestrator sets `SEC_EDGAR_USER_AGENT` (plan 11-02, step O-5) and `MYRAG_EVAL_ANTHROPIC_KEY` (plans 11-03, 11-06); `env-present` checks presence and never prints a value, and with `--absent-from` that no file holds the contact; the record lines `sec contact: supplied` and `sec contact in files: none (<n> files read)`; the preflight of OS-03-1, OS-06-1 and OS-06-2 repeats the key guard (for OS-06-2 in the command form under `env -u` of rule V-16); an unset value is a registered wait |
| Naming the reviewer (decision 6, second part) | SITE-08 | personal data, and only the owner knows the person | the name goes to the orchestrator only and stands in no file; the record line `reviewer named: yes [owner <UTC minute>, relayed by the orchestrator]`, which `golden-review` and `golden-freeze` required until gate amendment 2; since then no check reads the line and no reviewer is needed for golden v1 |
| Pasting the service role key and the provider key as Sensitive variables | SITE-01, SITE-03 | a secret never passes through a session | steps O-4 and O-6; `env-names` reads the names, types and targets from the saved answer |
| The git link and the production branch, then the word `release finance` | SITE-03 | the owner starts a deployment (rule V-7); the link is a dashboard action | step O-7; `owner-started`, `vercel-state --stage linked` and `released` on saved answers; where an answer lacks the link or the production branch, the `owner confirmed ...` line (never for preview deployments: that field is read from a saved answer only) |
| Domain and DNS record; the sign-up | ENV-08, SITE-03 | the owner's DNS provider and the owner's own account | steps O-8 and O-10; one saved request to the address; `sql-expect --name operator-account` shows an owner row |
| The gos of write runs W-04-1 and W-04-2 | SITE-02 | the owner sees the counts before a write | `owner-go --all W-04` checks report, go and writes in order; a call the project refused after the go reads `not made (token lacks the permission)` beside the go; when the Auth configuration cannot be read at all, `auth-urls` reads the line `owner confirmed auth URLs` |
| The smoke questions on the site (step OS-04-2) | SITE-03 | asked signed in with the owner's own account; the chat route reports no usage to a session | step O-12; four `smoke answer (...)` lines from the owner's reply, read by `line --equals`; the exception line of rule V-16, read by `anthropic-route OS-04-2` |
| No human review of golden v1 (gate amendment 2) | SITE-08 | the owner could not review the pack and found no reviewer; a machine read of every item replaces the review, so no person checks an item and nothing here can be verified by hand | step O-14, a `checkpoint:human-action` task: the owner types `start golden machine review` after seeing the estimate, the cap of $35.00 and what the read decides; `golden-review` and `golden-freeze` read the machine-read file against the checked draft; the fixed line `golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)` in the record and, by `review-note`, under every table of plan 11-07; a high share of items judged wrong is the reading `G3-5 rejection: high (<types>)` |
| Which account the Anthropic key bills | SITE-08 | the owner asked that the owner's own API credit pays; only the owner can see the key's account and credit | the owner checks it in the vendor's console; no session reads or records any part of the key, and the record keeps its presence only (rule V-16) |
| Reading the failure report and naming the later waves | SITE-09, SITE-10 | an owner decision | step O-16, a `checkpoint:human-action` task; `owner checkpoint recorded` with the owner's words |
| Reading licence and vendor wording on primary pages | DOM-08, DOM-10 | a judgement on wording | plan 11-08 saves the wording with its date; `register` reads the verdict cell a plan needs before it opens a resource |

---

## Validation Sign-Off

- [ ] All tasks have an `<automated>` verify made of helper commands
- [ ] Sampling continuity: no 3 consecutive tasks without an automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency under 60 seconds
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
