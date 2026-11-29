# Phase 10 Plan Index (PROPOSED, v2, revision 2)

Revision 2 (plan check iteration 2, 2026-11-29; issue list `10-PLAN-CHECK-V2-ITER2-ISSUES.md`, progress ledger `10-REVISION-2-LEDGER.md`). No plan was added, removed or renumbered and no wave changed. What changed: the verifies call a shared check helper, `checks/phase10_checks.py` (rule V-12 of `10-GATES.md`), instead of greps over lines a session writes; the registration proof is the same in every plan; counts are tied to frozen files; owner decisions are checked for an answer; the egress rule G5-10 is applied before any text is sent; and, by the owner's order of 2026-11-29, every paid or live step is started by the owner (rule V-13; table "Owner-started steps" below). Two plans gained a dependency without changing wave (10-11 on 10-04, 10-15 on 10-11). Six plans are no longer autonomous because they now hold an owner-started step: 10-03, 10-05, 10-11, 10-12, 10-17, 10-19.

23 plans in 10 waves (10-01 to 10-23). v1 wrote and checked plans 10-01 to 10-07; v2 (2026-11-28, after the owner approved the domain briefs) keeps their numbers, waves and gates G1 to G4, amends six of them where a v2 decision requires it, and appends plans 10-08 to 10-21. Revision 1 (plan check, 2026-11-28) renumbers nothing and changes no rule: it splits two plans that had four tasks (the reviewer pass and the dry-run imports of 10-09 are plan 10-22; the verdict and the close of 10-21 are plan 10-23), logs every call to the legal project (10-06, 10-07, 10-11 and 10-18 gained an operations file), gives each plan its own supply-chain threat id, and cites decisions D-00 to D-21 in the truths that honour them. Plans in the same wave share no file in `files_modified`; a file touched by two plans has a dependency path between them. No migration, no product code, no package added to the repository.

Rules for every plan:
- Target check first: the Supabase reference a plan acts on equals the legal reference recorded by plan 10-01 and is neither `ppvywaxrycaxrtrrditl` (production) nor `fsgaeysipkukqoocgzbx` (medical). A mismatch stops the plan. The Vercel project is `rag-leg`. The owner creates projects; no session does.
- No corpus, benchmark, dictionary, training-pair, question, answer, quote, prompt text or tenant value (rule pattern, attribute value, header template) in any commit (10-CONTEXT D-03, D-24). Private files go under `eval/golden/private/legal/` (git-ignored), the session scratchpad and the legal project's private `eval-artifacts` bucket. `git status --porcelain` is checked before each commit and only the explicit paths of `files_modified` are added.
- No edit under `src/`, `rag-sidecar/`, `eval/src/`, `eval/config/`, `scripts/`, `tests/`, `config/`, `supabase/` (D-04, D-05, D-52). A need that configuration cannot express goes to `MILESTONE-DELTA.md` as a generic capability, through a hand-off note; it is never patched.
- Gates are in `10-GATES.md` and the registered files under `configs/`, registered before any run; plans do not edit them once a run governed by them exists (D-13). A plan that writes a new arm file commits and pushes it, with its hash in its record, before the run that uses it.
- One index state per organisation (D-58): R is the reference index and is never rebuilt; L takes every rebuild and all tenant data; E stays empty.
- Every scored run through the application proves its configuration from its traces before it is read (D-59), and uses the direct harness with the organisation of its index (D-53).
- Spend: every paid activity has its cap in `10-GATES.md` (rule V-11), counted before each call. Revision 3: every capped step is proved afterwards by `spend`, from provider-reported quantities (the provider's API responses, the usage an application run's traces carry, or the provider's own usage report saved by the owner) and from the plan's price file as committed before its first call; a usage line of a vendor row that is not allowed fails.
- Paid and live steps (rule V-13 as amended in revision 3; section "Step kinds and estimates" below): a step estimated under $3.00 is automatic and the session runs it after its estimate lines and the preflight; every other step is owner-started. As revision 2 wrote the rule, which still holds for the owner-started steps: no session starts a call to a model, embedding or reranker API, a live evaluation (a harness run, an in-memory experiment or probe that calls a provider, an ingest or rechunk that embeds, a fine-tune step that calls a provider or a rented machine), a release-gate or nightly run, or a deployment. Each such step is a `checkpoint:human-action` task with a step id `OS-<plan>-<n>`: the session prepares the command files without any paid call, runs the registration proof, prints the exact commands with every path resolved and the cap, and stops; the owner starts the commands in a terminal on the prepared checkout, with keys in the owner's own environment or the proxy; afterwards the session only reads the files the commands wrote and records, with the line `owner started <step id>: <UTC time>`. A result of a paid or live call that a session started is not accepted (`owner-start breach <step id>`). `$S` in a plan stands for that plan's scratch directory outside the repository. The steps, in run order with their caps, are in `OWNER-STEPS.md` Part 6 and in the table below. Steps that cost nothing and call no provider stay with the session: reading files, hashing, git checks, local builds and comparisons, free public downloads, read queries and logged writes through the Management API or the site's admin routes, statistics, relex and identifier commands, dry runs that call no provider.
- Check helper and registration proof (rule V-12): `checks/phase10_checks.py` holds the check commands the verifies call (`python3 -I <helper> <command>`; `scorecard-files`, `scorecard-runs` and `attributes` with `uv run --directory eval python`; 38 commands after revision 3). It is read-only, makes no network call, and no plan edits it. Before a run, `pushed` shows that `10-GATES.md`, `configs/`, `checks/` and any registration file of the plan are committed, unchanged and on the remote-tracking branch; after a run, `run` shows from the run's own files that it proved its configuration (rule G8-2), scored exactly the expected items (rule G8-4) and started from a commit that holds the gates and its arm file. A count a session writes is accepted only beside an independent expected count and never when it is zero (`nofn`, `atleast`).
- Owner decisions: a plan that needs a decision checks it with `decisions`, which fails on a missing line and on `open` or any other wording that is not an answer. No session picks an option for the owner; an unanswered decision stops the plan and is reported.
- Preflight (rules V-12 and V-13, revision 3): the registration proof, the decision check and the egress check a step needs run as the owner's first command of that step (`preflight`), before anything is sent, and each verify reads the saved output (`owner-started --preflight-dir`). Every run records its own starting commit (a run-head file per in-memory run, the `git_sha` of a harness run, the preflight line of a tool step).
- Egress (rule G5-10): before a step sends text to a vendor, the plan writes `egress <row id>: allowed` or `not allowed` from the register row and the README line `decision 32 (i) <row id>`, and the helper recomputes it (`egress`); an arm on a row that is not allowed is `not run (owner decision 32)`, a line the plan writes together with the `not allowed` line, before the check.
- Operations log (D-02): every call to the legal project or its deployment is one line in an operations file that the orchestrator relays to the ledger: Management API calls (a storage key fetch for a bucket transfer included), bucket calls, Vercel connector calls and admin route calls. Plans 10-01, 10-04, 10-05 and 10-07 append to `eval/reports/phase-10-live/operations.md` (10-07 since revision 1, with the purpose prefix `10-07`). Every other plan that makes such a call writes its own file `operations-10-NN.md` with the same line format, so two plans of one wave never share the file: 10-06, 10-09 to 10-19 and 10-21 to 10-23. Plans 10-02, 10-03, 10-08 and 10-20 make no such call and say so.
- Supply chain: no plan adds a package to the repository. Each plan's threat table carries its own row `T-10-SC-NN` (NN the plan number; the fixed row `T-10-SC` of v1 and of `10-PATTERNS.md` under a unique id), disposition `mitigate`: the product-path check of the plan's final verify lists `package.json`, `package-lock.json`, `eval/pyproject.toml` and `eval/uv.lock` and fails when one of them differs from HEAD. Threat ids are unique in the phase: T-10-01 to T-10-112 and T-10-SC-01 to T-10-SC-23.
- Other branches: plans 10-02, 10-08, 10-10, 10-11, 10-18 and 10-22 also push scripts (and, for 10-02 and 10-08, identifier-only lists) to `ops/orchestrator-briefs` under `eval-legal/`. No text, no split column. Pushes to that branch are serialised by the branch itself (revision 2, plan check F-2): every plan fetches `origin/ops/orchestrator-briefs` first, commits on top of the fetched tip, and repeats a refused (non-fast-forward) push after a new fetch and rebase, at most three times; each plan writes file names no other plan writes. Plans 10-11 and 10-22 are the pair of one wave (wave 4) that push there.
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
| 10-05 | 3 | 10-02, 10-04 | yes | SITE-07 | note only | Baseline ingest into organisation R with the repository as it is; rules G2 |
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

## Owner-started steps (rule V-13)

Every paid or live step, by plan, in run order. Revision 3 (amended rule V-13): the owner starts the owner-started ones at their checkpoints and the session runs the automatic ones; the next section says which is which. As revision 2 wrote it: the owner starts each one at its checkpoint; the commands are in the plan's task and in `OWNER-STEPS.md` Part 6. Caps are those of D-14 and rule V-11, unchanged. Plans 10-01, 10-02, 10-08, 10-09, 10-10, 10-20, 10-22 and 10-23 hold no owner-started step: they make no paid or live call. Revision 3: plan 10-13 holds one (OS-13-1, the review station, whose evidence searches call the embedding API), so there are 34 steps in 15 plans. Every step begins with the preflight of rule V-12 as the owner's first command (`phase10_checks.py preflight --step <step id> ... | tee eval/golden/private/legal/preflight/preflight-<step id>.txt`: registration proof, decisions, egress lines, price file), and nothing of a step is started unless it ends with `ok preflight`. Every paying plan commits a price file `eval/reports/phase-10-live/prices-10-NN.md` before its first step, and its last step ends with the owner saving the usage report of each provider whose usage the run files do not carry; the spend of every cap is recomputed by the check helper (`spend`).

| Plan | Step | Task | What the owner starts | Cap |
|------|------|------|-----------------------|-----|
| 10-03 | OS-03-1 | 2 | provider check and question generation of the first experiment | $0.20, inside the $1.00 of G1-2 |
| 10-03 | OS-03-2 | 3 | the arms of the first experiment, in memory | the rest of the $1.00 of G1-2 |
| 10-04 | OS-04-1 | 3 | the first deployment of `rag-leg` | no spend cap applies (one production build) |
| 10-04 | OS-04-2 | 4 | one smoke question on the public address | below $0.01; no cap line |
| 10-05 | OS-05-1 | 2 | local stack, sample dry run and the baseline backfill into R | $3.00 (G2-1, G2-2) |
| 10-05 | OS-05-2 | 3 | ten isolation probes (R and E) | inside the $3.00 of G2-2 |
| 10-06 | OS-06-1 | 1 | golden draft, 60-item spot check by a second model, redrafts | $15.00 (G3-6) |
| 10-07 | OS-07-1 | 2 | exp2 and exp3 in memory | $3.00 (G4-3) and $10.00 (G4-5) |
| 10-11 | OS-11-1 | 1 | pilot of the public-dev probes | inside the $6.00 of G7-8 |
| 10-11 | OS-11-2 | 2 | full public-dev run | $6.00 with the pilot (G7-8) |
| 10-12 | OS-12-1 | 1 | 20-item tracer, two harness runs | inside the $6.00 share of G8-13 |
| 10-12 | OS-12-2 | 2 | Reference A probe and the ladder runs on R | $6.00 share of the $10.00 site-arm cap (G8-13) |
| 10-12 | OS-12-3 | 3 | the leader's second run | what is left of the $6.00 share |
| 10-13 | OS-13-1 | 1 | the review station on the owner's own computer; the reviewer's evidence searches | $0.50 (G14-2, V-11), from the source owner decision 45 names |
| 10-14 | OS-14-1 | 1 | local stack and the ingest of L | $3.00 (G9-2) |
| 10-14 | OS-14-2 | 2 | the leader on L (and its twin for a BM25 leader) | inside the $2.00 share of G8-13 |
| 10-14 | OS-14-3 | 3 | identifier index arm, filter arm, isolation probes | $2.00 share of the site-arm cap (G8-13, G9-8) |
| 10-15 | OS-15-1 | 1 | the fine-tune consent grant (irreversible write) | no spend |
| 10-15 | OS-15-2 | 2 | pilot `generate` and `filter` | $3.00 (G12-3) |
| 10-15 | OS-15-3 | 3 | stage 1 `generate`, `filter`, query vectors, `mine` | $20.00 and $0.50 (G12-3) |
| 10-16 | OS-16-1 | 2 | the general and the legal prompt run | inside the $20.00 of G13-6 |
| 10-16 | OS-16-2 | 3 | judge pass on both runs | $20.00 with the runs (G13-6) |
| 10-17 | OS-17-1 | 1 | cold-load requests, isolation probes, base run | inside the $5.00 of G10-8 |
| 10-17 | OS-17-2 | 2 | one run per source, then the union | inside the $5.00 of G10-8 |
| 10-17 | OS-17-3 | 3 | the dense pair | $5.00 in total (G10-8) |
| 10-18 | OS-18-1 | 1 | the GPU pod, one training run per base, pod deleted | $25.00 (G12-3) |
| 10-19 | OS-19-1 | 1 | before-state run, rechunk into `rules-768`, structure run | inside the $2.00 share of G8-13 |
| 10-19 | OS-19-2 | 2 | stemming run and dictionary run (with twins for a BM25 base) | inside the $2.00 share |
| 10-19 | OS-19-3 | 3 | isolation probes after the rebuilds | $2.00 share in total (G8-13) |
| 10-21 | OS-21-1 | 2 | Reference A: deployment, probe, the one read | inside the $45.00 of G16-11 |
| 10-21 | OS-21-2 | 2 | Reference B: deployment, probe, the one read | inside the $45.00 |
| 10-21 | OS-21-3 | 2 | the legal candidate: deployment, probe, the one read | $45.00 in total (G16-11) |
| 10-21 | OS-21-4 | 2 | the public-test part of probe S, in memory | $4.00 (G16-7) |
| 10-21 | OS-21-5 | 3 | the restore deployment | no spend cap applies |

Notes on the wave layout:
- Revision 3, branches that close a plan without its arms: with `G6-8: not met: no reviewer`, or with a reviewer and no importable source, plan 10-22 closes with `dry run files: 0 (...)` and plan 10-17 closes with `terminology arms: not run (G6-8 not met)` or `terminology arms: not run (no importable source)`; all their tasks pass, plan 10-19 uses a base without terminology switches, and plans 10-20 and 10-21 register and read the scorecard without terminology arms (rule G10-4). A structure arm that was not served from its candidate profile reads `not run (profile not servable per request)` and plan 10-20 lists the structure rules as not run (rule G11-2).
- Revision 3, owner-performed branches: plan 10-10 task 2 and plan 10-22 task 2 are `checkpoint:human-action` tasks, because with `decision 41: (b)` the owner makes the admin-route calls and with `(a)` the owner gives the go for the operator sign-in; plan 10-10 is therefore not autonomous. In plan 10-13 the owner runs the promotion command at the checkpoint of task 2 under `(b)`. Plans 10-14, 10-17 and 10-19 make their admin-route imports inside `checkpoint:human-action` tasks.
- Revision 3, pushes to `ops/orchestrator-briefs`: each of the six pushing plans (10-02, 10-08, 10-10, 10-11, 10-18, 10-22) has a verify that fetches the branch and exits 1 when its file is not there.
- Plan 10-08 has no dependency and needs no project, so it runs in wave 1 beside 10-01; that keeps plan 10-02 in wave 2 although it now waits for the identifier lists.
- Plan 10-22 is wave 4 because it waits only for the build of 10-09; it shares no file with the other wave-4 plans, and plan 10-17 now waits for it instead of 10-09. It shares the branch `ops/orchestrator-briefs` with plan 10-11 of the same wave: both follow the fetch, rebase and retry rule above (revision 2, F-2).
- Shared account, not a shared file: plans 10-13 and 10-22 are both in wave 4 and both sign in as the operator account (decision 41), whose password each session regenerates before it signs in. The orchestrator runs their operator steps one after the other (10-22 task 2 is short); a sign-in that fails because the other session regenerated the password is repeated after a new reset, and nothing else is shared between the two plans.
- Plans 10-02, 10-04 and 10-07 keep the four tasks checked in v1; each states its reason in its objective (one chain on one record, each task the precondition of the next).
- Plan 10-13 is long-running reviewer work. It overlaps waves 5 to 8 in time, shares no file with any arm plan, and nothing reads its items before plan 10-21. Revision 2: it makes no deployment change. The review panel is not served by the deployed site, so the reviewer works at a local review station (owner decision 43) and `RAG_DOMAIN_EXPERT_REVIEW` is set only in that local process; no plan of wave 4 redeploys the site, plan 10-22 task 2 still compares the deployment id before and after its dry runs (F-3), and no arm depends on plan 10-13 (C-7).
- Plans 10-12, 10-14, 10-16, 10-17 and 10-19 run local application processes against the legal database, started by the owner through the wrapper `arm.sh` (rule V-13). Those of one wave name different organisations (10-14 works in L while 10-16 reads R).
- Wave 4 and organisation R (revision 2, C-8): plan 10-12 writes the lexical statistics of R while plans 10-07 and 10-13 read R. The statistics tables are read by BM25 scoring only; no chunk, document or vector changes, and plan 10-12 reads R's chunk count and lexical version before and after (rule G8-5).
- Lexical statistics are per organisation: plan 10-12 builds them for R, plan 10-14 for L before the equivalence run when the leader scores with BM25 (rule G9-3), and plan 10-19 rebuilds them for L after its rechunk and after each relex.
- The chain 10-12, 10-14, 10-17, 10-19 is ordered by dependencies because each arm's base is the result of the one before it.

## Step kinds and estimates (rule V-13 as amended in revision 3)

Owner amendment of 2026-11-29, about 13:55Z, relayed by the orchestrator; to be confirmed when the owner approves the plan set. A step estimated under $3.00 is automatic: the session runs it after writing its estimate lines into the plan's price file and after the preflight, and records the actual cost afterwards (`auto-step`). A step of $3.00 or more, or with an uncertain estimate, a deployment, the consent grant, and a step that needs the owner's own account or computer are owner-started (`owner-started`). The estimates below are planning estimates with their arithmetic; the binding estimate is the one the session writes from the day's price lines and the real counts, and an automatic step whose binding estimate is $3.00 or more is not started without the owner. 18 steps are automatic and 16 owner-started. Task types: plans 10-03, 10-05 and 10-12 are autonomous again; in plans 10-11, 10-14, 10-15 and 10-19 the tasks that hold only automatic steps are `auto`; in plans 10-14 (tasks 1 and 2), 10-17 and 10-19 (task 1) the task stays a checkpoint for another reason (decision 39, the admin-route imports of decision 41) and the session runs the step's commands after the owner's part. The table "Owner-started steps" above keeps every step with its commands and cap; the column below says who starts it.

| Plan | Step | Kind | Planning estimate and its arithmetic |
|------|------|------|-------------------------------------|
| 03 | OS-03-1 | automatic | $0.20: 150 questions at about $0.0013 each, the question-generation figure of EMBEDDING-EVAL.md |
| 03 | OS-03-2 | automatic | $0.59: 2.1 M tokens x ($0.02 + $0.01 + $0.12 + $0.12 + $0.01) per 1 M over the five dense arms (EMBEDDING-EVAL.md) |
| 04 | OS-04-1 | owner-started | no metered spend; a deployment of the legal site is owner-started by rule |
| 04 | OS-04-2 | owner-started | under $0.01: 1 question x about 40 tokens x $0.02 per 1 M; owner-started because the owner asks it signed in with the owner's own account |
| 05 | OS-05-1 | automatic | at most $0.40: at most 20 M corpus tokens (the stop rule of D-12; the manifest's `tokens` sum binds) x $0.02 per 1 M; the backfill's own dry-run projection is the binding estimate (G2-1) |
| 05 | OS-05-2 | automatic | $0.13: 10 question embeddings (under $0.01) + 5 short answers x about $0.026 |
| 06 | OS-06-1 | owner-started | about $12: 690 drafted items (600 plus the 15% surplus) x about $0.0165 (3,000 input and 500 output tokens at $3 and $15 per 1 M) + 60 spot-check reads x about $0.012 |
| 07 | OS-07-1 | owner-started | exp2 about $2.60 (about 10 M corpus tokens x $0.26 per 1 M over four candidates); exp3 uncertain (the prices of two rerankers are not recorded yet); the step as a whole is $3.00 or more or uncertain |
| 11 | OS-11-1 | automatic | at most $0.08: 500 documents x at most 8,192 tokens x $0.02 per 1 M, plus 20 queries |
| 11 | OS-11-2 | owner-started | uncertain, up to the $6.00 cap: the tokens per document are first measured by the pilot, whose projection is the first usable count |
| 12 | OS-12-1 | automatic | under $0.01: 40 questions x about 40 tokens x $0.02 per 1 M |
| 12 | OS-12-2 | automatic | about $0.61: 1,805 question embeddings (under $0.01) + 2 Voyage rerank runs x 300 questions x 20,000 tokens x $0.05 per 1 M ($0.30 each) |
| 12 | OS-12-3 | automatic | at most $0.30: one run of the leader, 300 questions x 20,000 rerank tokens x $0.05 per 1 M when the leader uses the hosted reranker |
| 13 | OS-13-1 | owner-started | under $0.05: about 160 items x at most 30 searches x at most 500 tokens x $0.02 per 1 M; owner-started because the station runs on the owner's own computer |
| 14 | OS-14-1 | automatic | at most $0.40: at most 20 M corpus tokens x $0.02 per 1 M; the backfill's dry-run projection binds (G9-2); automatic after the owner accepted the storage projection (decision 39) |
| 14 | OS-14-2 | automatic | at most $0.31: 300 questions x 20,000 rerank tokens x $0.05 per 1 M for the leader; its twin runs without a reranker |
| 14 | OS-14-3 | automatic | at most $0.61: two arms x $0.30 with a hosted reranker, plus 10 probe requests |
| 15 | OS-15-1 | owner-started | no spend; the consent grant is the one irreversible write an owner decision gates |
| 15 | OS-15-2 | automatic | about $1.20: 300 chunks x about $0.004 per chunk (stage 1 at $20 for 5,000 chunks, decision 26 (b)); the pipeline's free dry-run projection binds (G12-3) |
| 15 | OS-15-3 | owner-started | about $20: 5,000 chunks x about $0.004 per chunk; query vectors under $0.01 |
| 16 | OS-16-1 | owner-started | about $5.20: 2 runs x 100 items x about $0.026 per cited answer |
| 16 | OS-16-2 | owner-started | about $6 to $12: 200 judged answers x $0.03 to $0.06 |
| 17 | OS-17-1 | automatic | at most $0.31: 15 probe requests + the base run of 300 questions (20,000 rerank tokens x $0.05 per 1 M each when the base uses the hosted reranker) |
| 17 | OS-17-2 | automatic | at most $1.20: up to four runs (three sources and the union) x $0.30 |
| 17 | OS-17-3 | automatic | at most $0.60: two runs x $0.30 |
| 18 | OS-18-1 | owner-started | about $3.56: about 4 hours x $0.89 per hour (MODELS.md); also the owner's own host account |
| 19 | OS-19-1 | automatic | at most $1.00: the rechunk, at most 20 M tokens x $0.02 per 1 M ($0.40; its own dry-run report binds), + two scored runs x $0.30; the twin runs without a reranker |
| 19 | OS-19-2 | automatic | at most $0.60: two arms x $0.30; their twins run without a reranker |
| 19 | OS-19-3 | automatic | about $0.01: 10 probe requests x 20,000 rerank tokens x $0.05 per 1 M |
| 21 | OS-21-1 | owner-started | a deployment of the legal site is owner-started by rule; the reads: retrieval under $1, answers and judging about 145 items x ($0.026 + $0.03 to $0.06) |
| 21 | OS-21-2 | owner-started | as OS-21-1 (deployment; about $8 to $12 for answers and judging) |
| 21 | OS-21-3 | owner-started | as OS-21-1 (deployment; about $8 to $12 for answers and judging) |
| 21 | OS-21-4 | owner-started | uncertain, up to the $4.00 cap: the token counts of the public-test documents are first measured by the run |
| 21 | OS-21-5 | owner-started | no metered spend; a deployment of the legal site is owner-started by rule |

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

Revision 3: each paying plan (10-03, 10-05, 10-06, 10-07, 10-11 to 10-19, 10-21) creates its own price file `prices-10-NN.md` under `eval/reports/phase-10-live/`, written once before its first owner-started step and by no other plan.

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
