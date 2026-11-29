# Phase 10 Plan Index (PROPOSED, v2, revision 4)

Revision 4 (plan check iteration 4, 2026-11-29; issue list `10-PLAN-CHECK-V2-ITER4-ISSUES.md`, progress ledger `10-REVISION-4-LEDGER.md`). No plan was added, removed or renumbered and no wave changed. What changed: every paid or live step has one starter and one registered source for its actual cost (16 automatic steps, 18 owner-started ones; OS-05-2 and OS-15-2 moved to the owner because their cost is in no file a session can read), and each task that names a step was rewritten so that its title, type, text, checks and the two summary files agree; the preflight of a step now checks the decisions that approve its cap and the recorded cost of the earlier steps; every registered reading that ends a plan early has one label that its own task, the later tasks, the helper and the following plans accept; four read queries are registered in the helper; no verify fetches. Plans 10-14 and 10-19 were re-cut inside their three tasks: in plan 10-14 task 1 is the decision checkpoint for decision 39 with no paid step, task 2 holds the ingest and the equivalence run, task 3 the tenant data and the identifier arms; in plan 10-19 task 1 holds the tenant data with no paid step, task 2 the rechunk and the structure arm, task 3 the stemming and dictionary arms and the close. No cap, seed, metric, threshold, reading or arm file changed; `configs/` is untouched.

Revision 2 (plan check iteration 2, 2026-11-29; issue list `10-PLAN-CHECK-V2-ITER2-ISSUES.md`, progress ledger `10-REVISION-2-LEDGER.md`). No plan was added, removed or renumbered and no wave changed. What changed: the verifies call a shared check helper, `checks/phase10_checks.py` (rule V-12 of `10-GATES.md`), instead of greps over lines a session writes; the registration proof is the same in every plan; counts are tied to frozen files; owner decisions are checked for an answer; the egress rule G5-10 is applied before any text is sent; and, by the owner's order of 2026-11-29, every paid or live step is started by the owner (rule V-13; table "Owner-started steps" below). Two plans gained a dependency without changing wave (10-11 on 10-04, 10-15 on 10-11). Six plans are no longer autonomous because they now hold an owner-started step: 10-03, 10-05, 10-11, 10-12, 10-17, 10-19.

23 plans in 10 waves (10-01 to 10-23). v1 wrote and checked plans 10-01 to 10-07; v2 (2026-11-28, after the owner approved the domain briefs) keeps their numbers, waves and gates G1 to G4, amends six of them where a v2 decision requires it, and appends plans 10-08 to 10-21. Revision 1 (plan check, 2026-11-28) renumbers nothing and changes no rule: it splits two plans that had four tasks (the reviewer pass and the dry-run imports of 10-09 are plan 10-22; the verdict and the close of 10-21 are plan 10-23), logs every call to the legal project (10-06, 10-07, 10-11 and 10-18 gained an operations file), gives each plan its own supply-chain threat id, and cites decisions D-00 to D-21 in the truths that honour them. Plans in the same wave share no file in `files_modified`; a file touched by two plans has a dependency path between them. No migration, no product code, no package added to the repository.

Rules for every plan:
- Target check first: the Supabase reference a plan acts on equals the legal reference recorded by plan 10-01 and is neither `ppvywaxrycaxrtrrditl` (production) nor `fsgaeysipkukqoocgzbx` (medical). A mismatch stops the plan. The Vercel project is `rag-leg`. The owner creates projects; no session does.
- No corpus, benchmark, dictionary, training-pair, question, answer, quote, prompt text or tenant value (rule pattern, attribute value, header template) in any commit (10-CONTEXT D-03, D-24). Private files go under `eval/golden/private/legal/` (git-ignored), the session scratchpad and the legal project's private `eval-artifacts` bucket. `git status --porcelain` is checked before each commit and only the explicit paths of `files_modified` are added.
- No edit under `src/`, `rag-sidecar/`, `eval/src/`, `eval/config/`, `scripts/`, `tests/`, `config/`, `supabase/` (D-04, D-05, D-52). A need that configuration cannot express goes to `MILESTONE-DELTA.md` as a generic capability, through a hand-off note; it is never patched.
- Gates are in `10-GATES.md` and the registered files under `configs/`, registered before any run; plans do not edit them once a run governed by them exists (D-13). A plan that writes a new arm file commits and pushes it, with its hash in its record, before the run that uses it.
- One index state per organisation (D-58): R is the reference index and is never rebuilt; L takes every rebuild and all tenant data; E stays empty.
- Every scored run through the application proves its configuration from its traces before it is read (D-59), and uses the direct harness with the organisation of its index (D-53).
- Spend (rule V-11, restated in revision 4): every paid activity has its cap in `10-GATES.md`, each approved by an owner decision that the step's preflight checks (D-14 caps: decision 12; V-11 caps: decision 25; the review station: decision 45, decided (a)). Every capped step is proved afterwards by `spend` from usage lines that name their `step` and are of one of three kinds: `response` (what a provider's response reported: a script's line per call, the answer and reranker tokens on an application run's traces, a total of a hashed report file), `computed` (a registered upper bound the helper recomputes: `query_bytes`, `jsonl_bytes`, `sql_bytes`, `file_bytes`, `tool_tokens`) or `provider_report` (the provider's own usage report, saved by the owner in an owner-started step, with its key label and window; never in an automatic step). The helper recomputes every quantity it can, takes the prices from the price file as committed before the step started, fails on a step that ran without a usage line with a quantity, on a cost named with `--need` that has no line, on a report or key window that two usage files count, and on a usage line of a vendor row that is not allowed.
- Paid and live steps (rule V-13 as amended by the owner and restated in revision 4; section "Step kinds and estimates" below): a step is automatic only when its estimate is under $3.00 and the session can establish its actual cost itself, from files the step's own commands wrote; it is then in List 1 of `OWNER-STEPS.md` Part 6, an `auto` task (or, in plans 10-14 and 10-17, a task that is a checkpoint only for the owner's decision-41 part) writes its estimate lines, commits and pushes them, runs the preflight, runs the commands, appends the usage lines and records `step <step id> started by the session` and `actual <step id>`. Every other step is owner-started (List 2): an estimate of $3.00 or more, a cost only a provider's report can state, a deployment, the consent grant, the owner's own account or computer. It is a `checkpoint:human-action` task: the session prepares without any paid call, prints the preflight and the commands and stops; the owner runs them; afterwards the session reads the files, and records `owner started <step id>: <UTC time>`. A result of an owner-started step that a session started is not accepted (`owner-start breach <step id>`). No capped step is split or made smaller to get under $3.00, and no release-gate or nightly run is started. `$S` in a plan stands for that plan's scratch directory outside the repository. Steps that cost nothing and call no provider stay with the session: reading files, hashing, git checks, local builds and comparisons, free public downloads, read queries and logged writes through the Management API, statistics, relex and identifier commands, dry runs that call no provider.
- Check helper and registration proof (rule V-12): `checks/phase10_checks.py` holds the check commands the verifies call (`python3 -I <helper> <command>`; `scorecard-files`, `scorecard-runs`, `verdict`, `public-kind` and `attributes` with `uv run --directory eval python`; 44 commands after revision 4). It is read-only, makes no network call, and no plan edits it. Before a run, `pushed` shows that `10-GATES.md`, `configs/`, `checks/` and any registration file of the plan are committed, unchanged and on the remote-tracking branch; after a run, `run` shows from the run's own files that it proved its configuration (rule G8-2), scored exactly the expected items (rule G8-4) and started from a commit that holds the gates and its arm file. A count a session writes is accepted only beside an independent expected count and never when it is zero (`nofn`, `atleast`). Revision 4: no verify and no helper command opens a network connection; a task that needs the state of a remote branch ends its action with the fetch and its verify reads the remote-tracking ref. Four read queries are registered in the helper (`sql --name embed-bytes | chunk-profiles | index-state | expert-grant` prints the exact text; the saved request and the saved, unedited response are what the checks read).
- Owner decisions: a plan that needs a decision checks it with `decisions`, which fails on a missing line and on `open` or any other wording that is not an answer. No session picks an option for the owner; an unanswered decision stops the plan and is reported.
- Preflight (rules V-12 and V-13): the first command of every paid or live step, run by whoever starts the step (`preflight`), before anything is sent: the registration proof, the decisions that approve the step's cap, the egress lines, the committed price file, the estimate of an automatic step (under $3.00, else the owner's start line), and, with `--prior` and `--usage`, the recorded cost of the earlier steps of the plan (an automatic step that cost $3.00 or more makes every later paid step wait for the owner before it is sent). Its saved output names the starting commit; the scripts and wrappers refuse to start without it, and each verify reads it (`auto-step`, `owner-started --preflight-dir`).
- Egress (rule G5-10): before a step sends text to a vendor, the plan writes `egress <row id>: allowed` or `not allowed` from the register row and the README line `decision 32 (i) <row id>`, and the helper recomputes it (`egress`); an arm on a row that is not allowed is `not run (owner decision 32)`, a line the plan writes together with the `not allowed` line, before the check.
- Operations log (D-02): every call to the legal project or its deployment is one line in an operations file that the orchestrator relays to the ledger: Management API calls (a storage key fetch for a bucket transfer included), bucket calls, Vercel connector calls and admin route calls. Plans 10-01, 10-04, 10-05 and 10-07 append to `eval/reports/phase-10-live/operations.md` (10-07 since revision 1, with the purpose prefix `10-07`). Every other plan that makes such a call writes its own file `operations-10-NN.md` with the same line format, so two plans of one wave never share the file: 10-06, 10-09 to 10-19 and 10-21 to 10-23. Plans 10-02, 10-03, 10-08 and 10-20 make no such call and say so.
- Supply chain: no plan adds a package to the repository. Each plan's threat table carries its own row `T-10-SC-NN` (NN the plan number; the fixed row `T-10-SC` of v1 and of `10-PATTERNS.md` under a unique id), disposition `mitigate`: the product-path check of the plan's final verify lists `package.json`, `package-lock.json`, `eval/pyproject.toml` and `eval/uv.lock` and fails when one of them differs from HEAD. Threat ids are unique in the phase: T-10-01 to T-10-112 and T-10-SC-01 to T-10-SC-23.
- Other branches: plans 10-02, 10-08, 10-10, 10-11, 10-18 and 10-22 also push scripts (and, for 10-02 and 10-08, identifier-only lists) to `ops/orchestrator-briefs` under `eval-legal/`. No text, no split column. Pushes to that branch are serialised by the branch itself (revision 2, plan check F-2): every plan fetches `origin/ops/orchestrator-briefs` first, commits on top of the fetched tip, and repeats a refused (non-fast-forward) push after a new fetch and rebase, at most three times; each plan writes file names no other plan writes. Plans 10-11 and 10-22 are the pair of one wave (wave 4) that push there. Revision 4, the plan branch itself: same-wave plans push estimate lines, price files, arm files and records to the plan branch concurrently; every push follows the same rule (fetch, rebase the plan's own commits on the fetched tip, push, repeat a refused push after a new fetch, at most three times), no plan rewrites a commit of another plan, and the registration proof reads the remote-tracking branch after the push (rule V-12).
- Secrets come from the proxy or the session environment and are never written to a file, a log or a commit.
- Commit with plain `git commit` and explicit paths; the message ends with the attribution lines the executor's own session supplies. Hand-off notes go to `handoffs/10-<plan>-<topic>.md` in this directory.
- Until the milestone is started, plan files live under `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/`; after `/gsd-new-milestone` they move to `.planning/phases/10-legal-domain-site/` and the paths in each plan (including the `configs/` paths in `files_modified` and in verify commands) move with them.

## Waves

| Wave | Plans | Theme |
|------|-------|-------|
| 1 | 10-01, 10-08 | Owner creates the projects and answers the decisions; licence and egress registers, public identifier lists (no project needed) |
| 2 | 10-02, 10-04 | Corpus with the never-TRAIN reserve; schema, three organisations, public address, first deployment |
| 3 | 10-03, 10-05, 10-06, 10-09, 10-10 | In-memory first experiment; baseline ingest into R; golden set v1; terminology sources and build; identifier, attribute and structure tenant files |
| 4 | 10-07, 10-11, 10-12, 10-13, 10-22 | Baseline evaluation; public-dev probes; site route tracer and query-side ladder on R; the lawyer's real set; the lawyer's dictionary review and the dry-run imports |
| 5 | 10-14, 10-15, 10-16 | Organisation L with the identifier arms; fine-tune data; system prompt arm |
| 6 | 10-17, 10-18 | Terminology arms on L; fine-tune training and in-memory scoring |
| 7 | 10-19 | Structure, stemming and lexical dictionary arms on L |
| 8 | 10-20 | Configuration record and scorecard registration |
| 9 | 10-21 | The legal scorecard: the registered reads, then the site restored |
| 10 | 10-23 | The legal scorecard: verdict, record and the owner's settings decision |

## Plans

| Plan | Wave | Depends on | Autonomous | Requirements | v2 | Summary |
|------|------|------------|------------|--------------|----|---------|
| 10-01 | 1 | (owner approval of the milestone) | no | SITE-01, DOM-14 | amended | Owner steps 1 to 3; decisions already made recorded as decided; new decisions 19 to 42 asked where they can be answered up front; access check |
| 10-02 | 2 | 10-01, 10-08 | yes | SITE-04, SITE-05, DOM-13 | amended | Licence record, selection, download, conversion, manifest, split with the public identifier lists and the never-TRAIN reserve, Tier A and Tier C under decision 38, official document keys in the side files |
| 10-03 | 3 | 10-02 | yes | SITE-06 | amended | First experiment in memory; subset from the Tier A acts assigned to TRAIN; rules G1 |
| 10-04 | 2 | 10-01 | no | SITE-02, SITE-03, ENV-08 | amended | Schema, grants check, three organisations (R, L, E), operator account by decision 41, public address `rag-leg.laoxiang.app`, deployment, smoke |
| 10-05 | 3 | 10-02, 10-04 | no | SITE-07 | note only | Baseline ingest into organisation R with the repository as it is; rules G2 |
| 10-06 | 3 | 10-02, 10-04 | no | SITE-08 | amended | Golden set v1: draft, checks, lawyer review, salted ids and kept count, two half files, freeze; rules G3 with G3-7 |
| 10-07 | 4 | 10-03, 10-05, 10-06 | no | SITE-09, SITE-10 | amended | Baseline evaluation on the DEV half file, dense and rerank comparisons, failure report, owner checkpoint on Phase 9; rules G4 |
| 10-08 | 1 | none | yes | DOM-08, DOM-10, SITE-14 | new | Licence register (27 rows), suitability verdicts, public identifier lists, data-egress register; rules G5 |
| 10-09 | 3 | 10-02, 10-04, 10-08 | no | SITE-13, DOM-13 | new, split in revision 1 | Terminology sources (EuroVoc, the owner's IATE export) and the build by rules fitted on TRAIN; abbreviation candidates only; rules G6-1 to G6-7, G6-9 |
| 10-10 | 3 | 10-02, 10-04 | no | SITE-09, DOM-07 | new | Attribute schema and document keys, identifier patterns tested on TRAIN text, rule set and header with a dry run, Phase 9 tenant files; rules G6-11, G6-12 |
| 10-11 | 4 | 10-03, 10-04, 10-08 | no | SITE-14, DOM-11, DOM-14 | new | Public-dev probes S and T in memory, pilot first, cap $6; rules G7 |
| 10-12 | 4 | 10-04, 10-05, 10-06 | yes | SITE-09, DOM-02, DOM-14 | new | 20-item tracer of the run route, Reference A probe, query-side ladder on R, leader, measured noise; rules G8 |
| 10-13 | 4 | 10-04, 10-05, 10-06 | no | DOM-06, DOM-12 | new | The lawyer writes and labels the real set through the review path, at a local review station on the owner's own computer (owner decision 43; owner-started step OS-13-1; the deployed site does not serve the review panel and is not changed); the route check is one evidence search that returns a passage; evidence-search cap $0.50 from the source owner decision 45 names; promotion; composition checks; freeze; rules G14 |
| 10-14 | 5 | 10-05, 10-10, 10-12 | no | SITE-09, DOM-11 | new | Storage projection and owner acceptance, ingest of L, equivalence with R, tenant data, identifier index arm and the filter behind its gate; rules G9 |
| 10-15 | 5 | 10-06, 10-07, 10-08, 10-11 | no | SITE-15, DOM-13, DOM-14 | new | Consent, export, TRAIN-only bundle with assertions, pilot, stage-1 pairs, vectors, mining, kit; rules G12-1 to G12-3 |
| 10-16 | 5 | 10-06, 10-12 | no | SITE-16 | new | Legal system prompt read by the lawyer, two runs on a 100-item DEV subset, identity checks, judge pass; rules G13 |
| 10-17 | 6 | 10-22, 10-14 | no | SITE-13, SITE-09, DOM-11 | new | Dictionary imported as tenant data of L; load time; each source alone, the union, the dense variant; final layer; rules G10 |
| 10-18 | 6 | 10-11, 10-15 | no | SITE-15, DOM-11, DOM-14 | new | One training run on a rented GPU, in-memory scoring against the frozen base and the DEV reference, offline gate, owner checkpoint; rules G12-4 to G12-11 |
| 10-19 | 7 | 10-10, 10-17 | no | SITE-09, DOM-07, DOM-11 | new | Structure rules with the attribute header through the chunking-profile override on the registered candidate profile `rules-768`, Italian stemming, lexical dictionary, final index state of L; rules G11 |
| 10-20 | 8 | 10-07, 10-11, 10-16, 10-18, 10-19 | no | SITE-11, DOM-02, DOM-08, DOM-10 | new | Candidate table from the gate readings, Reference A check, Reference B from the owner's values, owner acceptance and vendor decisions, registers closed, scorecard files registered; rules G15 |
| 10-21 | 9 | 10-13, 10-20 | no | DOM-01, DOM-04, DOM-12, SITE-14 | new, split in revision 1 | The legal scorecard, run part: registration re-check and the owner's go, three arms on the sealed real set with the refusal questions, the golden v1 TEST half and the public-test part, one ledger line per read, the site restored and the eval endpoint off, hashed manifest of the reports; rules G16-1 to G16-4, G16-8, G16-11 |
| 10-22 | 4 | 10-09 | no | SITE-13 | revision 1 (from 10-09) | The lawyer's abbreviation table and sample review, rebuild by the same rules, dry-run imports with zero issues and nothing written, the single-letter check; rules G6-7, G6-8, G6-10 |
| 10-23 | 10 | 10-21 | no | DOM-01, DOM-03, DOM-04, DOM-05, DOM-09, DOM-12, SITE-11, SITE-12 | revision 1 (from 10-21) | The legal scorecard, verdict part: reports checked against the manifest, two verdict reads, tables per kind, verdict `better` or `no_gain`, version in force, go-live notes, owner's settings decision; rules G16-2, G16-5 to G16-7, G16-9 to G16-11 |

## Paid and live steps (rule V-13)

Every paid or live step, by plan, in run order: 34 steps in 15 plans, 16 automatic (the session runs them) and 18 owner-started (the owner starts them at a checkpoint); the next section gives each step's estimate and the source of its actual cost. The commands are in the plan's task and in `OWNER-STEPS.md` Part 6. Caps are those of D-14 and rule V-11, unchanged. Plans 10-01, 10-02, 10-08, 10-09, 10-10, 10-20, 10-22 and 10-23 hold no paid or live step. Every step begins with the preflight of rule V-12 (`phase10_checks.py preflight --step <step id> ... | tee eval/golden/private/legal/preflight/preflight-<step id>.txt`), and nothing of a step is started unless it ends with `ok preflight`. Every paying plan commits a price file `eval/reports/phase-10-live/prices-10-NN.md` before its first paid step; the spend of every cap is recomputed by the check helper (`spend`).

| Plan | Step | Task | Kind | What the step is | Cap |
|------|------|------|------|------------------|-----|
| 10-03 | OS-03-1 | 2 | automatic | provider check and question generation of the first experiment | $0.20 inside the $1.00 of G1-2 (D-14, decision 12) |
| 10-03 | OS-03-2 | 3 | automatic | the arms of the first experiment, in memory | the rest of the $1.00 of G1-2 (decision 12) |
| 10-04 | OS-04-1 | 3 | owner-started | the first deployment of `rag-leg` | no spend cap applies (one production build) |
| 10-04 | OS-04-2 | 4 | owner-started | one smoke question on the public address | below $0.01; no cap line |
| 10-05 | OS-05-1 | 2 | automatic | local stack, sample dry run and the baseline backfill into R | $3.00 (G2-1, G2-2; decision 12) |
| 10-05 | OS-05-2 | 3 | owner-started | ten isolation probes through the chat route (R and E) | inside the $3.00 of G2-2 |
| 10-06 | OS-06-1 | 1 | owner-started | golden draft, 60-item spot check by a second model, redrafts | $15.00 (G3-6; decision 12) |
| 10-07 | OS-07-1 | 2 | owner-started | exp2 and exp3 in memory | $3.00 (G4-3) and $10.00 (G4-5); decision 12 |
| 10-11 | OS-11-1 | 1 | automatic | pilot of the public-dev probes | inside the $6.00 of G7-8 (decision 25) |
| 10-11 | OS-11-2 | 2 | owner-started | full public-dev run | $6.00 with the pilot (G7-8; decision 25) |
| 10-12 | OS-12-1 | 1 | automatic | 20-item tracer, two harness runs | inside the $6.00 share of G8-13 (decision 25) |
| 10-12 | OS-12-2 | 2 | automatic | Reference A probe and the ladder runs on R | $6.00 share of the $10.00 site-arm cap (G8-13) |
| 10-12 | OS-12-3 | 3 | automatic | the leader's second run | what is left of the $6.00 share |
| 10-13 | OS-13-1 | 1 | owner-started | the review station on the owner's own computer; the reviewer's evidence searches | $0.50 (G14-2, V-11), paid from the unspent part of the G2-2 cap (decision 45 decided (a); decision 12) |
| 10-14 | OS-14-1 | 2 | automatic | local stack and the ingest of L | $3.00 (G9-2; decision 25) |
| 10-14 | OS-14-2 | 2 | automatic | the leader on L and its twin for a BM25 leader | inside the $2.00 share of G8-13 (decision 25) |
| 10-14 | OS-14-3 | 3 | automatic | identifier index arm, filter arm, isolation probes | $2.00 share of the site-arm cap (G8-13, G9-8) |
| 10-15 | OS-15-1 | 1 | owner-started | the fine-tune consent grant (irreversible write) | no spend |
| 10-15 | OS-15-2 | 2 | owner-started | pilot `generate` and `filter` | $3.00 (G12-3; decision 25) |
| 10-15 | OS-15-3 | 3 | owner-started | stage 1 `generate`, `filter`, query vectors, `mine` | $20.00 and $0.50 (G12-3; decision 25) |
| 10-16 | OS-16-1 | 2 | owner-started | the general and the legal prompt run | inside the $20.00 of G13-6 (decision 25) |
| 10-16 | OS-16-2 | 3 | owner-started | judge pass on both runs | $20.00 with the runs (G13-6) |
| 10-17 | OS-17-1 | 1 | automatic | cold-load requests, isolation probes, base run | inside the $5.00 of G10-8 (decision 25) |
| 10-17 | OS-17-2 | 2 | automatic | one run per importable source, then the union | inside the $5.00 of G10-8 |
| 10-17 | OS-17-3 | 3 | automatic | the dense pair | $5.00 in total (G10-8) |
| 10-18 | OS-18-1 | 1 | owner-started | the GPU pod, one training run per base, pod deleted | $25.00 (G12-3; decision 25) |
| 10-19 | OS-19-1 | 2 | automatic | before-state run, rechunk into `rules-768`, structure run and twin | inside the $2.00 share of G8-13 (decision 25) |
| 10-19 | OS-19-2 | 3 | automatic | stemming run and dictionary run (with twins for a BM25 base) | inside the $2.00 share |
| 10-19 | OS-19-3 | 3 | automatic | isolation probes after the rebuilds | $2.00 share in total (G8-13) |
| 10-21 | OS-21-1 | 2 | owner-started | Reference A: deployment, probe, the one read | inside the $45.00 of G16-11 (decision 25) |
| 10-21 | OS-21-2 | 2 | owner-started | Reference B: deployment, probe, the one read | inside the $45.00 |
| 10-21 | OS-21-3 | 2 | owner-started | the legal candidate: deployment, probe, the one read | $45.00 in total (G16-11) |
| 10-21 | OS-21-4 | 2 | owner-started | the public-test part of probe S, in memory | $4.00 (G16-7; decision 25) |
| 10-21 | OS-21-5 | 3 | owner-started | the restore deployment | no spend cap applies |

Notes on the wave layout:
- Revision 3, branches that close a plan without its arms: with `G6-8: not met: no reviewer`, or with a reviewer and no importable source, plan 10-22 closes with `dry run files: 0 (...)` and plan 10-17 closes with `terminology arms: not run (G6-8 not met)` or `terminology arms: not run (no importable source)`; all their tasks pass, plan 10-19 uses a base without terminology switches, and plans 10-20 and 10-21 register and read the scorecard without terminology arms (rule G10-4). A structure arm that was not served from its candidate profile reads `not run (profile not servable per request)` and plan 10-20 lists the structure rules as not run (rule G11-2).
- Revision 3, owner-performed branches: plan 10-10 task 2 and plan 10-22 task 2 are `checkpoint:human-action` tasks, because with `decision 41: (b)` the owner makes the admin-route calls and with `(a)` the owner gives the go for the operator sign-in; plan 10-10 is therefore not autonomous. In plan 10-13 the owner runs the promotion command at the checkpoint of task 2 under `(b)`. Plans 10-14, 10-17 and 10-19 make their admin-route imports inside `checkpoint:human-action` tasks. Revision 4: the same holds where an admin-route write stands beside an automatic step: plan 10-14 task 3 (the attribute definitions and identifier patterns), plan 10-17 tasks 1 to 3 (every import of the dictionary) and plan 10-19 task 1 (the header template; that task holds no paid step). In those tasks the checkpoint is the owner's decision-41 part only, and the paid step is run by the session and checked by `auto-step`; plan 10-14 task 1 is a decision checkpoint for decision 39 and holds no paid step.
- Pushes to `ops/orchestrator-briefs` (revision 4): each of the six pushing plans (10-02, 10-08, 10-10, 10-11, 10-18, 10-22) ends the action of its pushing task with a fetch of the branch, and its verify reads the remote-tracking ref and exits 1 when its file is not there; no verify fetches.
- Plan 10-08 has no dependency and needs no project, so it runs in wave 1 beside 10-01; that keeps plan 10-02 in wave 2 although it now waits for the identifier lists.
- Plan 10-22 is wave 4 because it waits only for the build of 10-09; it shares no file with the other wave-4 plans, and plan 10-17 now waits for it instead of 10-09. It shares the branch `ops/orchestrator-briefs` with plan 10-11 of the same wave: both follow the fetch, rebase and retry rule above (revision 2, F-2).
- Shared account, not a shared file: plans 10-13 and 10-22 are both in wave 4 and both sign in as the operator account (decision 41), whose password each session regenerates before it signs in. The orchestrator runs their operator steps one after the other (10-22 task 2 is short); a sign-in that fails because the other session regenerated the password is repeated after a new reset, and nothing else is shared between the two plans.
- Plans 10-02, 10-04 and 10-07 keep the four tasks checked in v1; each states its reason in its objective (one chain on one record, each task the precondition of the next).
- Plan 10-13 is long-running reviewer work. It overlaps waves 5 to 8 in time, shares no file with any arm plan, and nothing reads its items before plan 10-21. Revision 2: it makes no deployment change. The review panel is not served by the deployed site, so the reviewer works at a local review station (owner decision 43) and `RAG_DOMAIN_EXPERT_REVIEW` is set only in that local process; no plan of wave 4 redeploys the site, plan 10-22 task 2 still compares the deployment id before and after its dry runs (F-3), and no arm depends on plan 10-13 (C-7).
- Plans 10-12, 10-14, 10-16, 10-17 and 10-19 run local application processes against the legal database through the wrapper `arm.sh` (called with the arm file, the organisation R, L or E, the item file and the run directory; it refuses to start unless the step's preflight passed): started by the session in plans 10-12, 10-14, 10-17 and 10-19, whose steps are automatic, and by the owner in plan 10-16. Those of one wave name different organisations (10-14 works in L while 10-16 reads R).
- Wave 4 and organisation R (revision 2, C-8): plan 10-12 writes the lexical statistics of R while plans 10-07 and 10-13 read R. The statistics tables are read by BM25 scoring only; no chunk, document or vector changes, and plan 10-12 reads R's chunk count and lexical version before and after (rule G8-5).
- Lexical statistics are per organisation: plan 10-12 builds them for R, plan 10-14 for L before the equivalence run when the leader scores with BM25 (rule G9-3), and plan 10-19 rebuilds them for L after its rechunk and after each relex.
- The chain 10-12, 10-14, 10-17, 10-19 is ordered by dependencies because each arm's base is the result of the one before it.

## Step kinds and estimates (rule V-13 as amended, restated in revision 4)

Owner amendment of 2026-11-29, about 13:55Z, relayed by the orchestrator; to be confirmed when the owner approves the plan set. A step is automatic when its estimate is under $3.00 and the session can establish its actual cost from files the step's own commands wrote (`auto-step`); it is owner-started when the estimate is $3.00 or more, when the cost can only be stated by a provider's report (the uncertain branch), and always for a deployment, the consent grant and a step on the owner's own account or computer (`owner-started`). The estimates below are planning figures with their arithmetic and the source of each count; the binding estimate is the one the session writes into the price file from the day's price lines and the real counts, and an automatic step whose binding estimate is $3.00 or more is not started without the owner. 16 steps are automatic and 18 owner-started; revision 4 moved OS-05-2 and OS-15-2 to the owner, because the chat route and the judge calls of `filter` report their usage in no file. Task types: plans 10-03 and 10-12 are autonomous; plan 10-05 is not (task 3 is the owner-started step OS-05-2); every automatic step is in an `auto` task except OS-14-3 and OS-17-1 to OS-17-3, whose tasks are checkpoints for the owner's decision-41 part only (the admin-route writes of the tenant data and of the dictionary); there the session runs the step after that part.

| Plan | Step | Kind | Task (type) | Estimate before the step, with its count source | Actual cost afterwards: the usage lines | Check |
|------|------|------|-------------|--------------------------------------------------|------------------------------------------|-------|
| 03 | OS-03-1 | automatic | 2 (auto) | about $0.20: 150 questions x (input and output tokens of one generation call) at the price lines; the count is the subset the helper checks (`exp1.py count`) | `response`: one line per call, written by `exp1.py` from the response's own usage | `auto-step --usage`, `spend --steps OS-03-1 OS-03-2` |
| 03 | OS-03-2 | automatic | 3 (auto) | about $0.59: 2.1 M tokens over the five dense arms (the token count of the subset texts, counted by `exp1.py count` before the run) | `response`: one line per call, written by `exp1.py` | `auto-step --usage`, `spend --steps OS-03-1 OS-03-2` |
| 04 | OS-04-1 | owner-started | 3 (checkpoint:human-action) | no metered spend; a deployment is owner-started by rule | none (no metered spend) | `owner-started --preflight-dir` |
| 04 | OS-04-2 | owner-started | 4 (checkpoint:human-action) | under $0.01 (one question embedding); owner-started because the owner asks it with the owner's own account | none (no cap line is assigned) | `owner-started --preflight-dir` |
| 05 | OS-05-1 | automatic | 2 (auto) | between $1.60 and $2.10 as an upper bound: 1.15 x the record line `corpus bytes` (`wc -c` over the Markdown files of the rank manifests, known before the run) at the embedding price; billed near $0.40 | `computed`: `sql_bytes` (registered read query `embed-bytes`: bytes of the stored chunks, an upper bound) and `file_bytes` for ingest jobs that did not end ready | `auto-step --usage`, `spend --steps OS-05-1 --need OS-05-1:computed` |
| 05 | OS-05-2 | owner-started | 3 (checkpoint:human-action) | about $0.13 (10 question embeddings, 5 short answers); owner-started because the chat route reports no usage (the uncertain branch of V-13) | `provider_report`: the usage report the owner saves for the stack's key and the window of the step | `owner-started`, `spend --steps OS-05-1 OS-05-2 --need OS-05-2:provider_report` |
| 06 | OS-06-1 | owner-started | 1 (checkpoint:human-action) | about $12: 690 items x about $0.0165 + 60 reads x about $0.012; $3.00 or more | `response`: one line per call, written by `golden_draft.py` | `owner-started`, `spend --steps OS-06-1` |
| 07 | OS-07-1 | owner-started | 2 (checkpoint:human-action) | exp2 about $2.60; exp3 uncertain until the reranker prices are recorded; $3.00 or more or uncertain as a whole | `response`: one line per call, written by `exp2.py` and `exp3.py`; an empty exp3 file only with a results file that lists no paid arm as run | `owner-started`, `spend --steps OS-07-1` (exp3 with `--allow-none --paid-results`) |
| 11 | OS-11-1 | automatic | 1 (auto) | at most $0.08: 500 documents x 8,192 tokens (the model's input limit) + 20 queries = 4,097,920 tokens at the embedding price | `response`: one line per call, written by `probes.py` | `auto-step --usage` |
| 11 | OS-11-2 | owner-started | 2 (checkpoint:human-action) | uncertain before the pilot, up to the $6.00 cap; $3.00 or more by the pilot's projection | `response`: one line per call, written by `probes.py` | `owner-started`, `spend --steps OS-11-1 OS-11-2` |
| 12 | OS-12-1 | automatic | 1 (auto) | under $0.01: 2 runs x the bytes of the 20 questions of the subset file (floor 256 each), the `query_bytes` bound | `computed`: `query_bytes` per run (`run-usage`) | `auto-step --usage` |
| 12 | OS-12-2 | automatic | 2 (auto) | about $0.61: question bytes of the probe file and of the DEV file per run (at most six) + per Voyage run the DEV count x (rerank input size x 768 + 256) reranker tokens | `computed` `query_bytes` and `response` (the reranker tokens on the traces), per run (`run-usage`) | `auto-step --usage` |
| 12 | OS-12-3 | automatic | 3 (auto) | at most $0.31: one run of the leader, counted as one run of OS-12-2; not started with `leader second run: not run (cap)` | as OS-12-2 | `auto-step --usage`, `spend --steps OS-12-1 OS-12-2 OS-12-3 --runs-under` |
| 13 | OS-13-1 | owner-started | 1 (checkpoint:human-action) | under $0.05; owner-started because the station runs on the owner's computer and only the key's report states its cost | `provider_report`: the usage report of the key made for the station (its whole life) | `owner-started`, `spend --steps OS-13-1 --need OS-13-1:provider_report --shared-cap 3.00` |
| 14 | OS-14-1 | automatic | 2 (auto) | as OS-05-1: 1.15 x `corpus bytes` of the baseline record at the embedding price | `computed`: `sql_bytes` for organisation L and `file_bytes` | `auto-step --usage`, `spend --steps OS-14-1 --need OS-14-1:computed` |
| 14 | OS-14-2 | automatic | 2 (auto) | about $0.31: question bytes of the DEV file per run (one or two) + for a Voyage leader the DEV count x (rerank input size x 768 + 256) | `computed` `query_bytes` and `response` per run (`run-usage`) | `auto-step --usage` |
| 14 | OS-14-3 | automatic | 3 (checkpoint:human-action (decision 41 for the tenant data; the step itself is run by the session)) | about $0.61: question bytes of the DEV file twice and of the probe file twice + reranker tokens of two DEV runs and ten requests for a Voyage leader | as OS-14-2 | `auto-step --usage`, `spend --steps OS-14-2 OS-14-3 --runs-under` |
| 15 | OS-15-1 | owner-started | 1 (checkpoint:human-action) | no spend; irreversible | none (no provider is called) | `owner-started --preflight-dir` |
| 15 | OS-15-2 | owner-started | 2 (checkpoint:human-action) | about $1.20 for `generate` by its free dry-run projection; the judge calls of `filter` cannot be counted before the run and write their usage in no file: uncertain, so owner-started | `response` from the two token totals of `generate-report.json` (hashed) and `provider_report` for the judge calls | `owner-started`, `spend --steps OS-15-2 --need OS-15-2:response --need OS-15-2:provider_report` |
| 15 | OS-15-3 | owner-started | 3 (checkpoint:human-action) | about $20: 5,000 chunks x about $0.004; $3.00 or more | as OS-15-2 for `generate` and the judge calls; `computed` `jsonl_bytes` over the kept query files for the query vectors | `owner-started`, two `spend --steps OS-15-3` (stage 1; query vectors) |
| 16 | OS-16-1 | owner-started | 2 (checkpoint:human-action) | about $5.50: 2 runs x 100 items x about $0.026 per cited answer; $3.00 or more | `response` (answer and reranker tokens on the traces) and `computed` `query_bytes`, per run (`run-usage`) | `owner-started` |
| 16 | OS-16-2 | owner-started | 3 (checkpoint:human-action) | $6 to $12: 200 judged answers x $0.03 to $0.06; $3.00 or more | `provider_report`: the judge provider's report for the key and the window | `owner-started`, `spend --steps OS-16-1 OS-16-2 --need OS-16-2:provider_report --runs-under` |
| 17 | OS-17-1 | automatic | 1 (checkpoint:human-action (decision 41 for the imports; the step itself is run by the session)) | about $0.31: question bytes of the probe file three times and of the DEV file once + reranker tokens for a Voyage base | `computed` `query_bytes` and `response` per run directory (`run-usage`) | `auto-step --usage` |
| 17 | OS-17-2 | automatic | 2 (checkpoint:human-action (decision 41)) | at most $1.20: question bytes of the DEV file per run that may run (four at most) + reranker tokens for a Voyage base | as OS-17-1 | `auto-step --usage` |
| 17 | OS-17-3 | automatic | 3 (checkpoint:human-action (decision 41)) | at most $0.60: DEV question bytes once + for the dense run 3 x the bytes + 2,048 per question (the registered bound) + reranker tokens of two runs | as OS-17-1 | `auto-step --usage`, `spend --steps OS-17-1 OS-17-2 OS-17-3 --runs-under` |
| 18 | OS-18-1 | owner-started | 1 (checkpoint:human-action) | at most $25.00: the hourly price x the planned hours; $3.00 or more, and the owner's own host account | `provider_report`: the host's billing statement for the pod (unit `hour`) | `owner-started`, `spend --steps OS-18-1 --need OS-18-1:provider_report` |
| 19 | OS-19-1 | automatic | 2 (auto) | at most $1.00: the token total of the rechunk's free dry-run report + question bytes of the DEV file per run (two or three) + reranker tokens of two runs for a Voyage base | `computed` `tool_tokens` for the rechunk (dry-run total x invocations) and `query_bytes`, `response` per run | `auto-step --usage` |
| 19 | OS-19-2 | automatic | 3 (auto) | at most $0.60: question bytes of the DEV file per run that may run (four at most) + reranker tokens of two runs | `computed` `query_bytes` and `response` per run | `auto-step --usage` |
| 19 | OS-19-3 | automatic | 3 (auto) | about $0.01: question bytes of the probe file twice + reranker tokens of ten requests | as OS-19-2 | `auto-step --usage`, `spend --steps OS-19-1 OS-19-2 OS-19-3 --runs-under` |
| 21 | OS-21-1 | owner-started | 2 (checkpoint:human-action) | $5 to $15; a deployment is owner-started by rule | `response` and `computed` per run directory (`run-usage`); `provider_report` for the judge pass and, for an arm with the query layer on, the embedding host and the query model | `owner-started` |
| 21 | OS-21-2 | owner-started | 2 (checkpoint:human-action) | as OS-21-1 | as OS-21-1 | `owner-started` |
| 21 | OS-21-3 | owner-started | 2 (checkpoint:human-action) | as OS-21-1 | as OS-21-1 | `owner-started`, `spend --steps OS-21-1 OS-21-2 OS-21-3 --runs-under` (task 3) |
| 21 | OS-21-4 | owner-started | 2 (checkpoint:human-action) | up to the $4.00 cap; $3.00 or more | `response`: one line per call, written by `probe_test.py` | `owner-started`, `spend --steps OS-21-4` |
| 21 | OS-21-5 | owner-started | 3 (checkpoint:human-action) | no metered spend; a deployment | none | `owner-started --preflight-dir` |

## File ownership

Records under `eval/reports/phase-10-live/`:

| File | Created by | Later written by (dependency path exists) |
|------|------------|-------------------------------------------|
| `README.md` | 10-01 | none; later decisions are recorded in the asking plan's own record |
| `operations.md` | 10-01 | 10-04, 10-05, 10-07 (through 10-05) |
| `corpus.md` | 10-02 | none |
| `exp1.md` | 10-03 | none |
| `site.md` | 10-04 | none |
| `baseline-ingest.md` | 10-05 | none |
| `golden.md` | 10-06 | none |
| `baseline-eval.md` | 10-07 | none |
| `resources.md`, `egress.md` | 10-08 | 10-20 (closes both registers) |
| `terminology.md` | 10-09 | 10-22 (review and dry-run part), then 10-17 (arm part) |
| `tenant-files.md` | 10-10 | none |
| `public-probes.md` | 10-11 | none |
| `site-ladder.md` | 10-12 | none |
| `real-set.md` | 10-13 | none |
| `site-l-index.md` | 10-14 | none |
| `finetune.md` | 10-15 | 10-18 (training and scoring part) |
| `prompt-arm.md` | 10-16 | none |
| `prompt-registration.md` | 10-16 (prompt hash, subset hash and item count; written once before the runs, never edited) | none |
| `site-structure.md` | 10-19 | none |
| `configuration.md` | 10-20 | none |
| `scorecard.md` | 10-21 | 10-23 (verdict part) |
| `operations-10-NN.md` | the plan of that number (06, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23) | none |

Each paying plan (10-03, 10-05, 10-06, 10-07, 10-11 to 10-19, 10-21) creates its own price file `prices-10-NN.md` under `eval/reports/phase-10-live/`: its price lines are written once, before the plan's first paid step, and are not edited afterwards; the estimate lines of its automatic steps are appended, committed and pushed before each step's preflight. No other plan writes it.

In the phase directory: `checks/phase10_checks.py` and `10-GATES.md` are registered files no plan edits (rule V-12); `handoffs/10-10-capability-gaps.md` is written by 10-10 and `handoffs/10-19-profile-override.md` by 10-19, each only when its condition is met.

Elsewhere: `eval/decisions/test-split-ledger.jsonl` is appended only by 10-21; plan 10-23 reads it and its verifies fail when it changed. Under `configs/`: the planner wrote the files of `configs/README.md` "Registered now" and the template; `l6*` by 10-14; `l7*` by 10-17; `l8b`, `l8s`, `l9m`, `l9d` by 10-19; `legal-candidate.json`, `l1-production.json`, `scorecard-plan.json`, `scorecard-arms.json` and the final `README.md` by 10-20.

## Requirement coverage

| Requirement | Plans | Note |
|-------------|-------|------|
| SITE-01 | 10-01 | |
| SITE-02, SITE-03 | 10-04 | |
| SITE-04, SITE-05 | 10-02 | |
| SITE-06 | 10-03 | |
| SITE-07 | 10-05 | |
| SITE-08 | 10-06 | |
| SITE-09 | 10-07, 10-10, 10-12, 10-14, 10-17, 10-19 | capability arms wait for Phase 9 (rules G17) |
| SITE-10 | 10-07 | |
| SITE-11 | 10-20, 10-23 | the evidence, then the owner's decision from the scorecard record |
| SITE-12 | 10-23 | partial: the scorecard record and the notes the go-live checklist reads; the go-live checks themselves are the Phase 8 checklist, a later wave |
| SITE-13 (provisional: legal terminology import) | 10-09, 10-22, 10-17 | build, review and dry runs, arms |
| SITE-14 (provisional: legal benchmark scoring) | 10-08, 10-11, 10-21 | |
| SITE-15 (provisional: legal model arms) | 10-15, 10-18 | frozen candidates in 10-03, 10-07, 10-11 |
| SITE-16 (provisional: legal system prompt) | 10-16 | |
| ENV-08 | 10-04 | the re-point at go-live is noted by 10-23 for the Phase 8 checklist |
| DOM-01, DOM-04 | 10-21, 10-23 | the registered reads, then the verdict |
| DOM-03, DOM-05 | 10-23 | |
| DOM-02 | 10-12, 10-20 | Reference A probed, then both references recorded and hashed |
| DOM-06 | 10-13 | |
| DOM-07 | 10-10, 10-19 | and the hard rule of every plan; gaps in `MILESTONE-DELTA.md` |
| DOM-08 | 10-08, 10-20 | |
| DOM-09 | 10-23 | partial: the scorecard version in force and the settings whose change needs a re-read; the re-read itself is after go-live |
| DOM-10 | 10-08, 10-20 | |
| DOM-11 | 10-11, 10-14, 10-17, 10-18, 10-19 | each class of resource as an arm |
| DOM-12 | 10-13, 10-21, 10-23 | |
| DOM-13 | 10-02, 10-09, 10-15 | never-TRAIN reserve; selection on TRAIN; pairs from TRAIN |
| DOM-14 | 10-01, 10-11, 10-12, 10-15, 10-18 | caps approved first; a small run before each full one |

## Still later (not planned in v2)

- The capability arms of Phase 9 (unit locators, point-in-time retrieval, reference keys): their switches do not exist. Their reading rules are registered (G17) and their tenant files are prepared by plan 10-10.
- The fine-tune full TRAIN run ($90, second approval, rule G12-6), an endpoint for a fine-tuned model, and any binding or profile activation: each needs real items of provenance `human` or `production`, which come from pilot users or after go-live (D-63).
- A legacy ingest for Reference A, only if its probe fails and the owner chooses it (decision 21).
- JuriFindIT, only after its authors' written permission (decision 23, rule G5-11).
- Italian judge calibration (about 100 answers labelled by the lawyer), if the owner wants judge scores to gate.
- A second scorecard attempt, on real items no arm has read (D-47).
- The go-live itself: the Phase 8 checklist on a clean production project, the re-point of `rag-leg.laoxiang.app`, and the checks of SITE-12. It reads the record that plans 10-21 and 10-23 write (`scorecard.md`).
