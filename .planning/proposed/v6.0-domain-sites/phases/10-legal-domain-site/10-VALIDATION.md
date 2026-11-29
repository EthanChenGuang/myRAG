---
phase: "10"
slug: "legal-domain-site"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-28"
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `10-RESEARCH.md`, section "Validation Architecture".

This phase writes no product code. Its checks are on record files, registration files, hashes, tracked paths and tool exit codes.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | the phase's check helper `checks/phase10_checks.py` (revision 2, rule V-12 of `10-GATES.md`: read-only, standard library, no network call; `scorecard-files`, `scorecard-runs` and, since revision 3, `attributes` import the repository's own contracts; 38 commands after revision 3), shell checks (`grep`, `git`, `python3 -c`) and the repository's own contract validators, run read-only |
| **Config file** | none; the checks are the `<verify>` commands of each plan |
| **Quick run command** | the task's own `<automated>` line |
| **Full suite command** | every plan's `<automated>` lines in wave order, then the registration re-check and the ledger validation |
| **Estimated runtime** | under 60 seconds without the live reads |

---

## Sampling Rate

- **After every task commit:** the task's `<automated>` line, `test -z "$(git ls-files eval/golden/private)"` and `test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests package.json package-lock.json eval/pyproject.toml eval/uv.lock)"`
- **After every plan wave:** all record-line checks of the wave, the registration proof `python3 -I checks/phase10_checks.py pushed` (gates, `configs/` and `checks/` committed, unchanged and on the remote-tracking branch), validation of the configuration files
- **Before every paid or live step (rule V-12):** the first command is `preflight`, run by the session for an automatic step and by the owner for an owner-started step (registration proof, the decisions that approve the cap, egress lines, price file, the estimate of an automatic step, the recorded cost of the earlier steps of the plan); its saved output is read by `auto-step` and by `owner-started --preflight-dir`.
- **After every paid or live step:** the helper checks of the step's outputs (`auto-step --usage` or `owner-started`, then `run`, `spend`, `bm25`, `isolation`, `iso-runs`, `term-iso`, `train-only`, `scorecard-runs` as the task names them).
- **Before the scorecard verdict is recorded (plan 10-23):** registration re-check, hashes of both frozen sets, ledger validation, every report equal to the manifest of plan 10-21, both `ship_check` result files present with `gate_population: real`
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

The planner fills one row per task from the kinds below; every task has an automated command.

| Kind of task | Requirement | Threat | Automated check | Status |
|--------------|-------------|--------|-----------------|--------|
| Record line written | all | — | fixed line or `Gn-m: (PASS\|FAIL)` present in the record file | ⬜ pending |
| Paid or live step (rule V-13 as amended) | all 34 steps | a session starts a step that is the owner's, or a step runs without its estimate, its preflight or a counted cost | automatic step (List 1 of OWNER-STEPS Part 6; an `auto` task, or a task that is a checkpoint only for the owner's decision-41 part): `auto-step --usage` needs the passed preflight, the estimate under $3.00 in the price file at the starting commit, a usage line with a quantity and the line `actual <step id>` equal to it. Owner-started step (List 2; task type `checkpoint:human-action`): `owner-started` needs the line `owner started <step id>: <UTC time>` with a passed preflight and no `owner-start breach` line. A step with a registered not-run reading needs neither and must have no start line and no usage line | ⬜ pending |
| Registration proof (revision 2, rule V-12) | DOM-04 | a run starts before its gates, arm file or registration file is on the remote | `pushed` before the run; `run` and `scorecard-runs` compare the run's starting commit with the registration | ⬜ pending |
| Count against an independent expected count (revision 2) | DOM-01, DOM-13 | `0 of 0`, a partial load or an empty set passes | `run --items --count-record`, `nofn --need-expected`, `atleast`, `train-only --min`, `public-ids`, `real-freeze`, `golden-freeze` | ⬜ pending |
| Owner decision answered (revision 2) | SITE-01, DOM-14 | a session picks an option because a decision line reads `open` | `decisions <numbers>` fails on a missing line and on any wording that is not an answer | ⬜ pending |
| Egress before text is sent (revision 2, rule G5-10) | DOM-08 | text reaches a vendor whose row is not verified or not allowed | `egress` recomputes allowed or not from the register row and `decision 32 (i) <row id>` | ⬜ pending |
| Positive control beside an empty reading (revision 2) | SITE-07, DOM-11 | a broken pipeline counts as isolation | `isolation`, `iso-runs`, `term-iso` | ⬜ pending |
| Rules registered before the run | DOM-04 | rules changed after results | gates file and `configs/` unchanged since the commit named in the record | ⬜ pending |
| Configuration files valid and hashed | DOM-02 | wrong reference | each file validates against its contract; hash equals the recorded one | ⬜ pending |
| Private data not tracked | DOM-07 | text committed | `git ls-files` on private paths is empty | ⬜ pending |
| No product edit | DOM-07 | domain string in code | product paths clean | ⬜ pending |
| No package change (revision 1) | all | T-10-SC-NN: a package added or a lock file changed | the product-path check of each plan's final verify lists `package.json`, `package-lock.json`, `eval/pyproject.toml`, `eval/uv.lock` | ⬜ pending |
| Operations logged (revision 1) | D-02 | a call to the legal project that leaves no trace, or a call to an off-limits project | the plan's operations file is not empty and names no off-limits reference | ⬜ pending |
| Frozen sets | DOM-06 | set changed after a read | SHA-256 equals the recorded hash | ⬜ pending |
| Kept count (D-50, D-55) | DOM-01 | items silently dropped | count scored equals count written; non-zero exit on a difference | ⬜ pending |
| Arm ran its configuration (live) | DOM-11 | arm silently ran the default | trace switches and prompt hash equal the registered file | ⬜ pending |
| TRAIN-only pairs | DOM-13 | leakage into training | record line `pairs outside TRAIN: 0` from the script's assertion | ⬜ pending |
| Verdict and ledger | DOM-01, DOM-04 | unregistered test read | `ship_check` result files; every ledger line validates | ⬜ pending |
| Spend | DOM-14 | overspend | one spend line per capped activity, within its cap; revision 3: each recomputed by `spend` from provider-reported quantities and the price file committed before the first call | ⬜ pending |
| Registers | DOM-08, DOM-10 | unlicensed resource | every resource and vendor used by an arm has a dated row | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Filled by the planner (v2, 2026-11-28; revision 1 the same day): one row per plan, every task has an automated command with a stated failure signal

Besides the threats listed, every plan has its own supply-chain row `T-10-SC-NN` (NN the plan number), tied to the package-file part of its final verify. Threat ids are unique in the phase.

Each task's `<automated>` line greps a fixed record line that its action names, so it fails at HEAD (the record does not exist yet). Revision 2: the lines that carry a property (registration, counts, configuration, spend, isolation, the verdict) are no longer trusted as written; the same `<automated>` line calls the check helper, which recomputes the property from the run files, the frozen files and git, and every `<fails_when>` names the helper's failure line (`FAIL <command>`). The owner-started steps of each plan and their caps are in `10-PLAN-INDEX.md`, table "Owner-started steps". "T1 to T3" are the plan's tasks in order; the marker shown is the one the last task checks.

| Plan | Tasks | Requirements | Threats | Kinds of check used | Closing marker |
|------|-------|--------------|---------|---------------------|----------------|
| 10-01 | T1 to T3 | SITE-01, DOM-14 | T-10-01 to T-10-04 | record line; owner decision lines | `vercel verified` |
| 10-02 | T1 to T4 | SITE-04, SITE-05, DOM-13 | T-10-05 to T-10-10, T-10-40 | record line; private data not tracked; manifest and overlap-file assertions (G5-7) | `corpus recorded` |
| 10-03 | T1 to T3 | SITE-06 | T-10-11 to T-10-15 | rules registered before the run; spend | `exp1 recorded` |
| 10-04 | T1 to T4 | SITE-02, SITE-03, ENV-08 | T-10-16 to T-10-21, T-10-41, T-10-42 | record line; no product edit; off-limits references absent | `site smoke passed` |
| 10-05 | T1 to T3 | SITE-07 | T-10-22 to T-10-27 | record line; spend; private data not tracked | `baseline ingest recorded` |
| 10-06 | T1 to T3 | SITE-08 | T-10-28 to T-10-33, T-10-43, T-10-109 | frozen sets (three hashes); kept count (G3-7); operations logged | `golden v1 frozen` |
| 10-07 | T1 to T4 | SITE-09, SITE-10 | T-10-34 to T-10-39 | rules registered before the run; kept count; spend; operations logged (`10-07 export`, `10-07 upload`) | `owner checkpoint recorded` |
| 10-08 | T1 to T3 | DOM-08, DOM-10, SITE-14 | T-10-44 to T-10-47 | registers (row counts); rules registered before the run; identifier-list shape | `registers recorded` |
| 10-09 | T1 to T2 | SITE-13, DOM-13 | T-10-48 to T-10-51 | TRAIN-only lines; build-file shape; private data not tracked; operations logged | `build recorded` |
| 10-10 | T1 to T3 | SITE-09, DOM-07 | T-10-52 to T-10-55 | tenant-file shape; no product edit | `tenant files recorded` |
| 10-11 | T1 to T3 | SITE-14, DOM-11, DOM-14 | T-10-56 to T-10-59, T-10-107 | rules registered before the run; spend; public-test line; operations logged | `public probes recorded` |
| 10-12 | T1 to T3 | SITE-09, DOM-02, DOM-14 | T-10-60 to T-10-63 | registration hash; arm ran its configuration; kept count; spend | `site ladder recorded` |
| 10-13 | T1 to T3 | DOM-06, DOM-12 | T-10-64 to T-10-67 | frozen sets; composition rules; no-read line | `real set frozen` |
| 10-14 | T1 to T3 | SITE-09, DOM-11 | T-10-68 to T-10-71 | arm files tracked and shaped; arm ran its configuration; spend | `site L index recorded` |
| 10-15 | T1 to T3 | SITE-15, DOM-13, DOM-14 | T-10-72 to T-10-75 | TRAIN-only pairs (A1 to A8 at zero); spend per step; repository config unedited | `fine-tune data recorded` |
| 10-16 | T1 to T3 | SITE-16 | T-10-76 to T-10-79 | prompt hash; placeholder count; identity checks; spend | `prompt arm recorded` |
| 10-17 | T1 to T3 | SITE-13, SITE-09, DOM-11 | T-10-80 to T-10-83 | arm files tracked and shaped; layer version on trace; spend | `terminology arms recorded` |
| 10-18 | T1 to T3 | SITE-15, DOM-11, DOM-14 | T-10-84 to T-10-87, T-10-108 | spend; TEST loaders at zero (A9); no-activation lines; operations logged | `fine-tune recorded` |
| 10-19 | T1 to T3 | SITE-09, DOM-07, DOM-11 | T-10-88 to T-10-91 | arm files tracked and shaped; reference index unchanged; spend | `site structure recorded` |
| 10-20 | T1 to T3 | SITE-11, DOM-02, DOM-08, DOM-10 | T-10-92 to T-10-95 | configuration files valid and hashed; registers closed; rules registered before the run; the owner told about embeddings (record line) | `configuration recorded` |
| 10-21 | T1 to T3 | DOM-01, DOM-04, DOM-12, SITE-14 | T-10-96, T-10-98, T-10-99, T-10-105 | registration re-check; frozen sets; ledger (whole ledger re-read with the tool's reader); arm ran its configuration; spend; environment restored; reports manifest hash | `scorecard runs recorded` |
| 10-22 | T1 to T2 | SITE-13 | T-10-100 to T-10-102 | reviewer reading (G6-8); dry-run lines at zero; private data not tracked; operations logged | `terminology build recorded` |
| 10-23 | T1 to T2 | DOM-01, DOM-03, DOM-04, DOM-05, DOM-09, DOM-12, SITE-11, SITE-12 | T-10-97, T-10-103, T-10-104, T-10-106 | reports equal the manifest; verdict (`ship_check` result files on population `real`); ledger unchanged; decision consistent with the verdict | `scorecard recorded` |

---

## Wave 0 Requirements

- [x] `configs/` in the phase directory, written by the planner on 2026-11-28 and validated against the repository's contracts: Reference A (`l0-default.json`, equal to the incumbent plus strict mode), the gate-population file, the registered DEV plan file (`dev-arms-plan.json`, canonical hash in `10-GATES.md` rule V-6), the ladder arm files and the arm comparison spec. Reference B is a template until the owner supplies its values; plan 10-20 writes and registers `l1-production.json` and `scorecard-plan.json`.
- [ ] `10-GATES.md` v2 groups registered and pushed before any governed run (written by the planner; the orchestrator commits and pushes)
- [x] `checks/phase10_checks.py` in the phase directory (revision 2, 2026-11-29), registered with the gates (rule V-12): the check commands the plans' verifies call. It replaces the scratch helper planned earlier for the kept-count check, the trace configuration check and the ledger validation; the salted ids are still assigned by the scratch freeze step of plan 10-06 and re-checked by `golden-freeze`
- [ ] The helper, `10-GATES.md` and `configs/` committed and pushed before the first governed run (`pushed` fails otherwise)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Projects, environment values, redeploys, caps, vendor decisions | SITE-01, DOM-08, DOM-14 | only the owner may do them | OWNER-STEPS Part 1 and Part 3; the owner's reply is recorded |
| Every owner-started step (rule V-13 as amended; List 2 of OWNER-STEPS Part 6, 18 steps): the deployments (OS-04-1, OS-21-1 to OS-21-3, OS-21-5), the owner's smoke question (OS-04-2), the steps whose cost only a provider's report can state (the chat probes OS-05-2, the review station OS-13-1, the fine-tune pilot OS-15-2, the judge pass OS-16-2), the steps estimated at $3.00 or more or uncertain (OS-06-1, OS-07-1, OS-11-2, OS-15-3, OS-16-1, OS-21-4), the consent grant (OS-15-1) and the rented GPU (OS-18-1). Revision 5: the ingests (OS-05-1, OS-14-1), the rechunk (OS-19-1), the pilot of the public-dev probes (OS-11-1), the first experiment (OS-03-1, OS-03-2) and the harness runs of plans 10-12, 10-14, 10-17 and 10-19 are List 1 steps, run by the session, and are not manual | DOM-14 and every measured requirement | the owner's order of 2026-11-29 as amended that day: the owner starts every step estimated at $3.00 or more or whose cost only a provider's report can state, every deployment, the consent grant and every step on the owner's own account or computer (18 steps); the session runs the 16 automatic steps | OWNER-STEPS Part 6 lists the commands by plan with their caps; the session prepares, stops at the checkpoint, and afterwards only reads; the helper checks the outputs |
| The review station of plan 10-13 (owner decision 43) | DOM-06 | the review panel is not served by the deployed site | OWNER-STEPS Part 1 step 10; the route check is recorded before any question is written |
| Golden v1 review, the real set, the abbreviation table, the dictionary sample, the prompt and notice | DOM-06, SITE-13, SITE-16 | needs a lawyer | the reviewer's own input through the review path; counts and hashes recorded |
| Reading a `no_gain` verdict and deciding what ships | DOM-05 | owner decision | the scorecard record carries the owner's decision |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

## Revision 3 additions (plan check iteration 3, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| Pre-send checks run before the first paid command of a step, whoever starts it | every plan with a paid or live step | saved `preflight` output; `owner-started --preflight-dir` or `auto-step` |
| Amended rule V-13: an automatic step has an estimate under $3.00 in the commit it started from, an actual line recomputed from usage the session can read itself, and a flag when the actual is $3.00 or more; otherwise the owner's yes | 10-03, 10-05, 10-11, 10-12, 10-14, 10-17, 10-19 | `auto-step --usage` in the task of each step (revision 4: no longer only in the closing task) |
| Spend from provider-reported usage, prices from the committed price file, no usage from a vendor row that is not allowed | 10-03, 10-05, 10-06, 10-07, 10-11 to 10-19, 10-21 | `spend --prices --head` (and `--runs-under` for application runs) |
| Each run records its own starting commit | 10-03, 10-06, 10-07, 10-11, 10-21 (in-memory runs); harness runs by `run.json` | `pushed --run-head` per run file |
| G5-8 and G5-9 | 10-02, 10-03 | `tiers`, `exp1-subset` |
| G3-5: the marks are of this draft; reviewed kinds at the freeze | 10-06 | `golden-review --draft`, `golden-freeze --draft` |
| G4-7 and G4-8: registered order, sums, readings | 10-07 | `miss-causes` |
| G6-8: every sampled row marked; reading per source computed | 10-22 | `term-review`, `terms --review-record` |
| G6-11: contract validation of the attribute files | 10-10 | `attributes` |
| G5-5: count removed by the cross-set rule | 10-08, 10-11 | `public-ids --moved-record` |
| G11-2: served chunking profile; active profiles unchanged by `create` | 10-19 | `profile-served`, `chunking-status` |
| G13-3: subset size | 10-16 | `prompt-subset` |
| G14-2: the reviewer can attach evidence; the check item is not promoted | 10-13 | `review-route`, `real-freeze` |
| G16-7, G16-8, manifest | 10-21, 10-23 | `scorecard-runs` (not-run arms), `verdict` (manifest, public kind runs as committed) |
| A file pushed to `ops/orchestrator-briefs` is there | 10-02, 10-08, 10-10, 10-11, 10-18, 10-22 | the action ends with `git fetch`; the verify reads the remote-tracking ref with `git cat-file -e` (no verify opens a network connection) |

## Revision 4 additions (plan check iteration 4, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| A step is automatic only when List 1 names it and owner-started only when List 2 names it | all 15 paying plans | `auto-step`, `owner-started`, `preflight` read the two lists of OWNER-STEPS Part 6 |
| The decision that approves a cap is answered before the first send under it | every paying plan | `preflight --decisions` (12 for D-14 caps, 25 for V-11 caps, 45 with 12 for the review station) |
| After an automatic step cost $3.00 or more the next paid step waits for the owner before it is sent; every later step of a plan starts only when the earlier steps have their `actual` lines | 10-03, 10-05, 10-11, 10-12, 10-14, 10-17, 10-19 (an automatic step followed by another paid step); 10-15, 10-16 and 10-21 (owner-started steps in a row) | `preflight --prior <earlier steps> --usage <usage file>` |
| A step that ran did not cost nothing, and a cost its traces do not carry has its own usage line | every paying plan | `spend --steps` (a step that ran needs a line with a quantity), `spend --need <step>:<kind>`, `spend --runs-under` (a `query_bytes` line per run directory) |
| A computed quantity is the registered bound of the files it names | 10-05, 10-12, 10-14, 10-15, 10-17, 10-19, 10-16, 10-21 | `spend` recomputes `query_bytes`, `jsonl_bytes`, `sql_bytes`, `file_bytes`, `tool_tokens` |
| One provider report is counted toward one cap | 10-05, 10-13, 10-15, 10-16, 10-18, 10-21 | `spend` (report hash and key window against every other usage file under the private root) |
| An empty usage file is accepted only when no paid arm ran | 10-07 | `spend --allow-none --paid-results` |
| A database read that decides a reading is a registered query whose saved answer the helper reads | 10-05, 10-12, 10-13, 10-14, 10-19 | `sql` (prints the text), `index-state`, `expert-grant`, `profile-served --query-dir`, `spend` (basis `sql_bytes`) |
| The register verdict a plan needs is read by a command | 10-02, 10-09, 10-11, 10-15 | `register` |
| G6-8: second round per stratum above 10%, sample sizes from the build before the review, rejected sets absent from the final files | 10-22 | `term-review --before-dir --final-dir` |
| G6-11: one attribute row with a `doc_key` per manifest key | 10-10 | `attributes --manifest` |
| G14-2: the station log entry over several lines; the check item's key from the stored question | 10-13 | `review-route`, `real-freeze` |
| G16-7: the public-kind reading follows the registered statistic | 10-21, 10-23 | `public-kind`, `verdict` (recomputed from the ranking files of the manifest) |
| Each registered reading that ends a plan early passes the task that writes it and the later tasks of the plan | 10-13, 10-14, 10-15, 10-16, 10-17, 10-18, 10-19, 10-21 | the not-run table of the helper (`auto-step`, `owner-started`, `preflight`, `spend --steps`) and the branch of each verify; listed in `10-REVISION-4-LEDGER.md` |

Manual-only (unchanged in kind): who typed a command and where the review station runs cannot be read from a file; the checks read the owner's reply lines (`owner started ...`, `review station: the owner's own computer`, `station closed: ...`) and the saved outputs.

## Revision 5 additions (plan check iteration 5, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| A step spends under a cap only when the owner's answer approves that cap | every paying plan | `preflight` (its own table of steps and caps: `decision 12: approved`, `decision 25 (<cap id>): approved`), `decisions <n>=<value>` in the first task of each plan |
| A reading `... (cap not approved)` has its ground in the README | 10-11, 10-12, 10-14, 10-15, 10-16, 10-17, 10-18, 10-21 | the not-run table of the helper compares the reading with the cap's decision line; the verify branch runs `! decisions 25/<cap>=approved` |
| Every write run has a report before the owner's go and its writes after it | 10-04, 10-13, 10-14, 10-17, 10-19 | `owner-go --record --operations <write ids>` |
| The operator account is an account of its own | 10-04 | `sql-expect --name operator-account --expect operator_rows=1 --expect owner_rows=1 --expect same_mailbox=0` |
| Tenant data is where it should be and nowhere else | 10-14, 10-19 | `sql-expect --name tenant-data` for L and for E |
| A count a session writes from a route answer or a result file is recomputed from the saved file | 10-11 (G7-9), 10-17 (entries after import), 10-21 (public-test queries), 10-22 (dry-run issues, files, layer version unchanged) | `json-count` |
| G10-2 is the largest of the five saved cold-cache durations against 50 ms | 10-17 | `term-iso --cold` |
| The structure arm was cut with the rule set and the header | 10-19 | `rechunk-cut --plain --rules --run` (two dry-run reports differ; the children built are those of the report with the switches) |
| A narrowed terminology source holds no row of an excluded stratum | 10-22 | `term-review --strata` |
| The import floor of the real set counts every batch | 10-13 | `atleast --sum --outputs`: the `import applied` lines, one per batch, summed and compared with the `added` counts of the saved import outputs |
| G14-3: answerable items cite only documents of the writable list, which are TEST documents | 10-13, 10-21 | `real-freeze --writable --manifest --documents-request --documents-response` |
| The check item of the review route is read from the database by a registered query | 10-13 | `real-freeze --check-item-request --check-item-response` |
| The candidate file holds exactly the selected, accepted and allowed switches; every vendor row has its live-use decision | 10-20 | `candidate` |
| Public-test rankings are complete against the saved query list | 10-21, 10-23 | `public-kind`, `verdict` (ranking ids against `public/test/query-ids.json`, itself against the registered identifier list) |
| A ledger line exists only for a read that was started, for all three sets | 10-21 | `scorecard-runs` |
| The `actual` line of an owner-started step equals its usage | 10-05, 10-06, 10-07, 10-11, 10-16, 10-21 | `owner-started --usage --prices` |
| The usage of a failed attempt is counted | 10-12, 10-14, 10-16, 10-17, 10-19 | `spend --runs-under` (every directory with traces, `.attempt-1` included), `run-usage --arm` |
| A judge pass has a usage line for the judge model and for its embedding model | 10-16, 10-21 | `spend --need <step>:provider_report:openrouter:<model>`, once per model |
| No run checkout holds an environment file | every plan with a paid step | `preflight` (fails beside a `.env*` file); `arm.sh`, `cold.sh` and `stack.sh` refuse as before |
| A rule written PASS or FAIL closes its task only with PASS, or its FAIL is registered | 10-02, 10-05, 10-06, 10-11, 10-13, 10-14, 10-17 | the verify of the task requires the PASS line, or the registered FAIL form with its consequence (`10-GATES.md`, revision 5 note, point 8) |
| Every stop is a wait, a registered reading or a phase outcome | all | the stop table of `10-REVISION-5-LEDGER.md`; the not-run table of the helper; the preconditions of plans 10-14, 10-16, 10-17, 10-19, 10-20 and 10-23 name the outcome line |

Manual-only, added in revision 5: the owner's go for a write run and the owner's answer to decision 46 cannot be read from a file a session did not write; the checks read the reply lines (`owner go <write id>: <UTC time>`, `plan <id> resumed after: ...`) and the order of the operations lines.

## Revision 6 additions (plan check iteration 6, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| A stopped plan goes on, or ends the phase, only with the owner's answer to decision 46 on record with its time | all (the final verify of every plan; every preflight) | `stop-answers --record <record>` (a standing `plan <id> stopped:` line; a `resumed after` line or a 46 outcome without `decision 46 (<plan id>): (a|b) <UTC time>`) |
| After a phase outcome line no paid or live step starts without the owner's line naming its plan | every plan with a step | `preflight` (reads `after outcome: run <plan ids> <UTC time>` in the record that carries the outcome), `stop-answers --plan` |
| A write run has one go; a write run made again has its own id, report and go | 10-04, 10-13, 10-14, 10-17, 10-19 | `owner-go` (two go lines under one id fail; `not made (report superseded by <new id>)` needs the new write run), called with every write-run id the record names |
| The reviewer's grant is made by the session after the owner's go and covers organisation R only | 10-13 | `owner-go ... W-13-0`, `expert-grant` (the saved answer of the registered query after the write), the saved answer before the report |
| Every legal process runs in multi-tenant mode | every plan with an application run | `run` (the trace's `effective_config.deployment_mode`), `logged --need NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant` for the logged commands |
| A command that rebuilds derived data ran with the switches its code reads and ended with the expected exit code | 10-14 (attribute apply, `rag:identifiers`), 10-19 (rule-set dry run and apply, identifier re-index, every relex and roll-back) | `logged --file --need --absent --exit` on the output `logged.sh` saved |
| A relex kept the attribute header of the structure arm and added no identifier tokens | 10-19 | `logged` on `relex-stem.txt`, `relex-stem-rollback.txt`, `relex-dictionary.txt`, `relex-dictionary-rollback.txt` (header switches needed, `RAG_IDENTIFIER_INDEX` absent) |
| The dictionary arm's off side is the run rule G11-5 names | 10-19 | the verify compares the record line with the directory of the stemming run, the structure or before-state run (with `sql-expect --name index-state` after a roll-back) or the fresh run |
| The prompt line of the candidate follows the owner's acceptance | 10-20, 10-21 | `candidate` (`legal prompt in the candidate` against the owner's word on the prompt's candidate line) |
| A failed identity check has its registered reading | 10-16 | the verify of task 2 (`G13-4: PASS` with `prompt-identity`, or `G13-4: FAIL` with a failing `prompt-identity` and the two consequence lines); `owner-started` and `spend` accept `judge pass: not run (identity check failed)` for step OS-16-2 |
| A cap of plan 10-15 that is not approved ends the arm for every step of the plan | 10-15 | the not-run table of the helper reads `cap not approved` against the caps of the whole plan (`owner-started`, `spend`) |
| G6-8 reads PASS exactly when no source is `not importable`; every build file of an importable source has its dry-run answer | 10-22 | `term-review` (the `G6-8` line), the loop of the task 2 verify over `build/s<n>*.csv` |
| The not-built readings of the terminology build have their cause in files | 10-09 | `json-count --file build/g65-codes.json --field found` (below 15 on the FAIL branch, 15 to 20 otherwise), the row count of the build files on the `empty build` branch |
| The rule-set dry run of plan 10-10 is read from its saved output | 10-10 | `sha --file rules-dry-run.txt`, its last `exit:` line, its `report only` line, no refusal line; no `.env*` file in the checkout |
| G14-6 is decided from the saved outputs; the writable list is the `dev` half of the TEST documents | 10-13 | `real-freeze --import-outputs --promotion-output`, `real-freeze --writable` (document-group hash) |
| The final terminology layer is the one the database gave | 10-17 | `layer-state --versions imports/final-versions.response.json` |
| A plan-level `not run (owner decision 32)` has its ground | 10-11 | `egress` passes on the record lines and fails with `--must-allow E-01 E-02` |
| The GPU cap holds against the billed amount | 10-18 | the verify reads `GPU billed amount: $<amount>` against $25.00, beside `spend` |

Carried to execution in revision 6 (each with the check that would catch it): the table "Carried to execution" of `10-REVISION-6-LEDGER.md`.

Manual-only, added in revision 6: that the line `after outcome: ...` and the line `decision 46 (...)` carry what the owner said cannot be read from a file; the checks read that the line exists, with its time, before what depends on it.

## Revision 7 additions (plan check iteration 7, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| A plan the owner ended by decision 46 (b) passes every task verify on its own outcome line and on nothing else | all 23 plans, all 69 task verifies | the leading branch `stop-answers --ended <plan id> --allow-missing --record <record>`: it needs the plan's own outcome line, the line `decision 46 (<plan id>): (b) <UTC time>` and a line `after outcome: ...`; the fixture self-test runs every verify block as written on that path and on four paths that must not pass |
| A phase outcome line carries its question line with its time | every plan that can write one (10-01, 10-12, 10-13, 10-14, and any plan on decision 46 (b)) | `stop-answers` in the final verify of the writing plan fails on an outcome line without `after outcome: asked|run|none <UTC time>` |
| After a phase outcome no write run starts without the owner's line naming its plan | 10-04, 10-13, 10-14, 10-17, 10-19 | `owner-go` (a go at or after the first `after outcome:` line of a record with an outcome line needs `after outcome: run ... <plan id>` up to that go); `stop-answers --plan` before the report |
| A call to the legal project or the deployed site without a preflight is preceded by the same check | 10-10 task 2, 10-22 task 2 | the saved output `start-check.txt` holds `ok stop-answers` |
| Every write id of a plan is checked, a spare id included | 10-04, 10-13, 10-14, 10-17, 10-19 | `owner-go --all W-<plan>` (ids found in the go, `not made` and superseded lines of the record and in the report and write lines of the operations file, each with the helper's line prefix) |
| After decision 46 (a), or after a wait is resolved, the verify can pass | 10-01 task 2, 10-08 task 2 (the two verifies that were corrected); all plans (the rule) | the negated checks read `^([-*] )?(waiting for the owner: )?token too wide` and `^([-*] )?public identifier list short: `; the continuation run takes the first out and rewrites the second as `earlier attempt (...)`; sweep table in the revision-7 ledger |
| The labels of the real set are read while a relabel is still possible | 10-13 tasks 2 and 3 | `real-labels --export export-golden-*.ndjson --writable ... --record` (the record lines against the last saved answer of the export route, the writable list and the registered read; the read stands above the line `station closed ...`), and `grep` of the two PASS lines |
| A reopened review station has its own preflight and its spend is counted with the first window | 10-13 task 3 | `owner-started --preflight-dir preflight/window-<n>` once per line `station reopened: ...`; equal numbers of `station reopened` and `station closed again` lines; `spend` over the whole usage file; `owner-started --usage --prices` for the line `actual OS-13-1` |
| The read before the reviewer's grant is the registered query | 10-13 task 1 | `sql-expect --name expert-grant --request ...-before.request.json --response ...-before.response.json` |
| Without a candidate the public-test probe is not run and no read of it is spent | 10-21 tasks 2 and 3, 10-23 task 1 | `owner-started` (the reading `public kind runs: not run (no candidate)` beside `legal candidate: none`), `scorecard-runs` (no `.probe-s` ledger line; `scored` without a candidate fails; the reading with a candidate file fails), `spend --steps OS-21-4` ($0.00), `verdict` (the public kind line carries the same state; `no_gain`) |
| A step that never started needs no usage file | 10-21 (and every plan with an owner-started or automatic step) | `preflight`, `owner-started`, `auto-step`: a missing usage file holds no line; a step that ran without a line still fails |
| Every early exit leaves the files the later verifies read | 10-18 task 1, 10-23 task 2 | `test -s operations-10-18.md`, `test -s operations-10-23.md` (the file is created first, on every branch); sweep table in the revision-7 ledger |
| A terminology build of several files is applied in the mode of its dry run: `replace`, then `merge` | 10-17 tasks 1 to 3 | `term-applies --dir imports [--build s<n>]`: every apply has its saved dry run with the same counts and is marked applied; within a build only the apply that saw the lowest layer version deletes |
| The final terminology layer is the build the readings select | 10-17 task 3 | `layer-state --build-label 'final layer build' --imports imports`: the entries hash of the layer equals the hash the last apply of that build returned, or the line `layer before` on a restore; `dense` exactly when the dense variant is kept |
| The state of the layer before the first import is the saved answer of the versions route | 10-17 task 1 | `layer-state --versions imports/versions-before.response.json --label 'layer before'` (a layer never written reads as the empty layer) |
| The reading of rule G1-5 follows the result file | 10-03 task 3 | an inline check reads `g1_5` of `exp1/results.json` against the line `G1-5: ...` |
| The project facts and the Vercel variable names are on record by value | 10-01 tasks 2 and 3 | `grep` of `project status: ACTIVE_HEALTHY`, `region: eu-west-1`, `organisation plan: pro` and `supabase variables present: ...` |
| `env.sh` carries the deployment mode | 10-05 task 1 | `grep` of the mode line in the saved copy `baseline/env.sh`, and `sha` of that copy against the record |
| `IATE: not used (owner decision 34)` only with decision 34 answered (b) | 10-09 task 1 | `decisions 34=b` beside the line |
| An accepted identifier pattern has five saved answers that read success | 10-10 task 2 | the inline check opens `pattern-tests/<pattern number>-<sample>.response.json` for every pattern of the file |
| Every union file has its saved dry-run answer | 10-22 task 2 | a loop over `build/union*.csv` against `dry-runs/<file name>.dry-run.response.json` |

Carried to execution in revision 7 (each with the plan and task that handles it and the check that would catch it): the table "Carried to execution" of `10-REVISION-7-LEDGER.md`, which holds the complete current list, the rows of revisions 5 and 6 that still stand among them.

## Revision 8 additions (plan check iteration 8, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| A plan the owner ended by decision 46 (b) after it created a state on the site, on a paid resource or on a machine that holds a key still undoes or closes that state before it ends (rule V-14, revision 8) | 10-05, 10-13, 10-14, 10-17, 10-18, 10-19, 10-21 (the last task of each) | the leading branch of the last task verify carries `--unless-step <step id>` (a start line of the step, or its saved preflight that ends `ok preflight`) or `--unless-label <record line>` and fails with such a state; the verify then passes on the ended path only with the cleanup lines (`--closed-label`) and the plan's own checks of the same thing. The fixture self-test (part 9, 102 cases) runs the seven verifies as written on a record ended after the state exists, without the cleanup (fails) and with it (passes), and ended before (passes) |
| After decision 46 (b) that follows a deployment, the site is restored before plan 10-21 ends | 10-21 task 3 | `owner-started OS-21-5` (the owner's start line and the passed preflight), `grep` of a refused status in `restore-check.txt`, `--closed-label` for `environment restored: yes` and `eval endpoint disabled: yes`, the ledger clean and pushed; `restore: not needed (no deployment was made)` is refused beside the start line of an arm (`owner-started`, `preflight`) |
| The restore can start after the outcome line | 10-21 task 3 | `preflight --step OS-21-5` is not held by a phase outcome line (a cleanup step); the preflight of every other step still is |
| The review station is closed for every window | 10-13 task 3 | `--closed-label 'station closed: env file removed, station key deleted'` and equal counts of `station reopened` and `station closed again` lines, on the ended path and on the exit `G14: not met` |
| The pod and its volume are deleted | 10-18 task 3 | `--closed-label 'pod and volume deleted: yes'` whenever step OS-18-1 may have started |
| The terminology layer of L is put back | 10-17 task 3 | `layer-state --versions imports/versions-after-end.response.json --label 'layer after the end' --equals-label 'layer before'`; `owner-go --all W-17` (the cleanup write run has its report, its go and its write; only a report line that reads `cleanup` passes the outcome line) |
| A relex of L whose arm no line reads as kept is rolled back | 10-19 task 3 | per saved relex output without a `kept` line: `logged --file relex-<arm>-rollback.txt` with the switches of its case and exit 0, and `--closed-label 'stemming rolled back: yes'` |
| The local stack, the application process and the probe members are gone | 10-05 task 3, 10-14 task 3, 10-17 task 3 | `--closed-label 'local processes after the end: none running'`; in plan 10-05 also `--closed-label 'probe members left after the end: 0'` |
| The two readings of plan 10-18 that were not registered are registered | 10-18 tasks 1 and 2 | rule G12-1 of `10-GATES.md` names `training: not run (owner)` and `scoring: not run (no model)` (D8-22) |

Carried to execution in revision 8 (each with the plan and task that handles it and the check that would catch it): the table "Carried to execution" of `10-REVISION-8-LEDGER.md`, which holds the complete current list: the rows of revisions 5 to 7 that still stand and the warnings of iteration 8.

## Revision 9 additions (targeted re-check after revision 8, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| The state the site is put back to, and that `environment restored: yes` is read against, is the one from before the first deploy, also when a task was run again after decision 46 (a) (E9-1) | 10-21 task 3, on both paths that require the restore | `first-state --plan 10-21 --names 'state to restore' --equals 'state after restore'`: exactly one line `state to restore recorded: <UTC time>, <n> variables`, not later than the first start line of a step of an arm (also one kept behind `earlier attempt (...)`); `<n>` lines `state to restore: <NAME> <hash>`, no name twice; the lines `state after restore: <NAME> <hash>` hold the same names with the same hashes. Fixture self-test part 10: a stop after a deploy, answer (a), a task run again that records again (fails) and one that keeps the first recording (passes) |
| The layer of L before the first import is recorded once (E9-1, sweep) | 10-17 task 1; task 3 on the ended path | `first-state --plan 10-17`: exactly one line `layer before: ..., recorded <UTC time>`, not later than the first line `owner go W-17-<n>` |
| `restore: not needed (no deployment was made)` stands only while no step of an arm may have deployed (E9-2) | 10-21 task 3 | `owner-started OS-21-5`: the reading is refused beside a start line of OS-21-1, OS-21-2 or OS-21-3, and beside a saved preflight of one of them that ends `ok preflight` unless that step has no start line and the line `owner ran no deploy for <step id>: <UTC time>` stands; the alternative of the verify passes with the reading only when step OS-21-5 has no start line, so only when the helper accepted it |
| A write run reported as `cleanup` passes a phase outcome line only after its own plan was ended by decision 46 (b) (F9-1) | 10-17 task 3 | `owner-go --all W-17`: the plan's own outcome line with its timed answer `decision 46 (10-17): (b) <UTC time>`, and a go at or after that answer; otherwise the outcome lines of the phase hold the write run |

Carried to execution in revision 9 (each with the plan and task that handles it and the check that would catch it): the carry tables of `10-REVISION-9-LEDGER.md`, which hold the complete current list: the rows of revisions 5 to 8 that still stand and the items of the targeted re-check that were not fixed.

## Revision 10 additions (final targeted re-check after revision 9, 2026-11-29)

| Property | Plans | Check that can fail |
|----------|-------|---------------------|
| A restore that leaves a variable of `rag-leg` with a different value cannot record `environment restored: yes` and pass the task 3 verify, also for a variable whose value no read returns (E10-1) | 10-21 task 3, on both paths that require the restore | `first-state --plan 10-21 --names 'state to restore' --equals 'state after restore'`: a readable variable by the hash of its value; an `unreadable` variable by the SHA-256 of its identity (`id` and `updatedAt` of the list answer), which differs when the variable was removed, added again or edited; fails when such a variable is missing after the restore, when a variable is readable in one list and `unreadable` in the other, and when a line of either list is neither `<NAME> <SHA-256>` nor `<NAME> unreadable <SHA-256>` (a bare `unreadable`, the record form of revision 9, fails) |
| No variable that `deploy` has to set or to remove is recorded as `unreadable`, so no `unreadable` variable that is left in place can change what an arm returns without being seen (E10-1) | 10-21 task 2, before the first preflight and at every `deploy`; task 3 again | `first-state --plan 10-21 --names 'state to restore'`: fails on an `unreadable` name that begins with `RAG_` or `NEXT_PUBLIC_RAG_`, other than `RAG_SIDECAR_SECRET`, and on `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` |
| Everything `first-state` failed on in revision 9 still fails, and plan 10-17 is read as before | 10-21 task 3, 10-17 tasks 1 and 3 | the fixture self-test of revision 10 (`selftest10r.py`, 85 cases): the readable-only records give the same result on the helper of revision 9 and on the helper as it stands; the three records of plan 10-17 give the same exit code and the same text |

Carried to execution in revision 10 (each with the plan and task that handles it and the check that would catch it): section 4 of `10-REVISION-10-LEDGER.md`, which holds the complete current list: the rows of revisions 5 to 9 that still stand, the warning and the two info items of the final re-check, and what revision 10 itself leaves to a run.

Manual-only, added in revision 10: that `score-arm.sh` leaves a variable recorded as `unreadable` alone, removes or changes only what the recording lists with a hash or the plan itself set, and runs `first-state` before the first change of every `deploy`, are requirements on a scratch script; the phase verifier reads them in the script, and the identity comparison shows afterwards whether a variable was touched. That the session ran `first-state` on the recording before the first preflight has no saved output; the task 3 verify runs the same check on the same lines. The identity lines are written by the session from the list answer, like the hashes (a saved answer would hold the values). When an identity differs after the restore, the verify cannot pass and the owner sets the variable again by hand; what follows is decided outside the plan.

Manual-only, added in revision 9: that the owner ran no `deploy` for a step whose preflight passed cannot be read from a file; the check reads that the line taken from the owner's reply stands. That `score-arm.sh` runs `restore`, and nothing else, under step OS-21-5 is read in the script by the phase verifier (E9-3). The lines of the state to restore and of the state after the restore are written by the session from read calls (a saved answer would hold the values); the phase verifier reads the variable names of `rag-leg` against them.

Manual-only, added in revision 8: that the owner closed the station, deleted the key or deleted the pod cannot be read from a file; the checks read that the line taken from the owner's reply stands before the plan can end. That no local process is left is read from the line the session writes after `stack.sh stop`.

Manual-only, added in revision 7: that the reviewer, and not a session, relabelled an item that the read before the promotion named cannot be read from a file; the checks read that the last saved answer of the export route passes both rules and that it was read before the station was closed.
