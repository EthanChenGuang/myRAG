# Phase 10 Plan Index (PROPOSED, v2, revision 1)

23 plans in 10 waves (10-01 to 10-23). v1 wrote and checked plans 10-01 to 10-07; v2 (2026-11-28, after the owner approved the domain briefs) keeps their numbers, waves and gates G1 to G4, amends six of them where a v2 decision requires it, and appends plans 10-08 to 10-21. Revision 1 (plan check, 2026-11-28) renumbers nothing and changes no rule: it splits two plans that had four tasks (the reviewer pass and the dry-run imports of 10-09 are plan 10-22; the verdict and the close of 10-21 are plan 10-23), logs every call to the legal project (10-06, 10-07, 10-11 and 10-18 gained an operations file), gives each plan its own supply-chain threat id, and cites decisions D-00 to D-21 in the truths that honour them. Plans in the same wave share no file in `files_modified`; a file touched by two plans has a dependency path between them. No migration, no product code, no package added to the repository.

Rules for every plan:
- Target check first: the Supabase reference a plan acts on equals the legal reference recorded by plan 10-01 and is neither `ppvywaxrycaxrtrrditl` (production) nor `fsgaeysipkukqoocgzbx` (medical). A mismatch stops the plan. The Vercel project is `myrag-legal-eval`. The owner creates projects; no session does.
- No corpus, benchmark, dictionary, training-pair, question, answer, quote, prompt text or tenant value (rule pattern, attribute value, header template) in any commit (10-CONTEXT D-03, D-24). Private files go under `eval/golden/private/legal/` (git-ignored), the session scratchpad and the legal project's private `eval-artifacts` bucket. `git status --porcelain` is checked before each commit and only the explicit paths of `files_modified` are added.
- No edit under `src/`, `rag-sidecar/`, `eval/src/`, `eval/config/`, `scripts/`, `tests/`, `config/`, `supabase/` (D-04, D-05, D-52). A need that configuration cannot express goes to `MILESTONE-DELTA.md` as a generic capability, through a hand-off note; it is never patched.
- Gates are in `10-GATES.md` and the registered files under `configs/`, registered before any run; plans do not edit them once a run governed by them exists (D-13). A plan that writes a new arm file commits and pushes it, with its hash in its record, before the run that uses it.
- One index state per organisation (D-58): R is the reference index and is never rebuilt; L takes every rebuild and all tenant data; E stays empty.
- Every scored run through the application proves its configuration from its traces before it is read (D-59), and uses the direct harness with the organisation of its index (D-53).
- Spend: every paid activity has its cap in `10-GATES.md` (rule V-11), counted before each call.
- Operations log (D-02): every call to the legal project or its deployment is one line in an operations file that the orchestrator relays to the ledger: Management API calls (a storage key fetch for a bucket transfer included), bucket calls, Vercel connector calls and admin route calls. Plans 10-01, 10-04, 10-05 and 10-07 append to `eval/reports/phase-10-live/operations.md` (10-07 since revision 1, with the purpose prefix `10-07`). Every other plan that makes such a call writes its own file `operations-10-NN.md` with the same line format, so two plans of one wave never share the file: 10-06, 10-09 to 10-19 and 10-21 to 10-23. Plans 10-02, 10-03, 10-08 and 10-20 make no such call and say so.
- Supply chain: no plan adds a package to the repository. Each plan's threat table carries its own row `T-10-SC-NN` (NN the plan number; the fixed row `T-10-SC` of v1 and of `10-PATTERNS.md` under a unique id), disposition `mitigate`: the product-path check of the plan's final verify lists `package.json`, `package-lock.json`, `eval/pyproject.toml` and `eval/uv.lock` and fails when one of them differs from HEAD. Threat ids are unique in the phase: T-10-01 to T-10-109 and T-10-SC-01 to T-10-SC-23.
- Other branches: plans 10-02, 10-08, 10-10, 10-11, 10-18 and 10-22 also push scripts (and, for 10-02 and 10-08, identifier-only lists) to `ops/orchestrator-briefs` under `eval-legal/`. No text, no split column.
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
| 10-10 | 3 | 10-02, 10-04 | yes | SITE-09, DOM-07 | new | Attribute schema and document keys, identifier patterns tested on TRAIN text, rule set and header with a dry run, Phase 9 tenant files; rules G6-11, G6-12 |
| 10-11 | 4 | 10-03, 10-08 | yes | SITE-14, DOM-11, DOM-14 | new | Public-dev probes S and T in memory, pilot first, cap $6; rules G7 |
| 10-12 | 4 | 10-04, 10-05, 10-06 | yes | SITE-09, DOM-02, DOM-14 | new | 20-item tracer of the run route, Reference A probe, query-side ladder on R, leader, measured noise; rules G8 |
| 10-13 | 4 | 10-04, 10-05, 10-06 | no | DOM-06, DOM-12 | new | The lawyer writes and labels the real set through the review path; promotion; composition checks; freeze; rules G14 |
| 10-14 | 5 | 10-05, 10-10, 10-12 | no | SITE-09, DOM-11 | new | Storage projection and owner acceptance, ingest of L, equivalence with R, tenant data, identifier index arm and the filter behind its gate; rules G9 |
| 10-15 | 5 | 10-06, 10-07, 10-08 | no | SITE-15, DOM-13, DOM-14 | new | Consent, export, TRAIN-only bundle with assertions, pilot, stage-1 pairs, vectors, mining, kit; rules G12-1 to G12-3 |
| 10-16 | 5 | 10-06, 10-12 | no | SITE-16 | new | Legal system prompt read by the lawyer, two runs on a 100-item DEV subset, identity checks, judge pass; rules G13 |
| 10-17 | 6 | 10-22, 10-14 | yes | SITE-13, SITE-09, DOM-11 | new | Dictionary imported as tenant data of L; load time; each source alone, the union, the dense variant; final layer; rules G10 |
| 10-18 | 6 | 10-11, 10-15 | no | SITE-15, DOM-11, DOM-14 | new | One training run on a rented GPU, in-memory scoring against the frozen base and the DEV reference, offline gate, owner checkpoint; rules G12-4 to G12-11 |
| 10-19 | 7 | 10-10, 10-17 | yes | SITE-09, DOM-07, DOM-11 | new | Structure rules with the attribute header through the chunking-profile override, Italian stemming, lexical dictionary, final index state of L; rules G11 |
| 10-20 | 8 | 10-07, 10-11, 10-16, 10-18, 10-19 | no | SITE-11, DOM-02, DOM-08, DOM-10 | new | Candidate table from the gate readings, Reference A check, Reference B from the owner's values, owner acceptance and vendor decisions, registers closed, scorecard files registered; rules G15 |
| 10-21 | 9 | 10-13, 10-20 | no | DOM-01, DOM-04, DOM-12, SITE-14 | new, split in revision 1 | The legal scorecard, run part: registration re-check and the owner's go, three arms on the sealed real set with the refusal questions, the golden v1 TEST half and the public-test part, one ledger line per read, the site restored and the eval endpoint off, hashed manifest of the reports; rules G16-1 to G16-4, G16-8, G16-11 |
| 10-22 | 4 | 10-09 | no | SITE-13 | revision 1 (from 10-09) | The lawyer's abbreviation table and sample review, rebuild by the same rules, dry-run imports with zero issues and nothing written, the single-letter check; rules G6-7, G6-8, G6-10 |
| 10-23 | 10 | 10-21 | no | DOM-01, DOM-03, DOM-04, DOM-05, DOM-09, DOM-12, SITE-11, SITE-12 | revision 1 (from 10-21) | The legal scorecard, verdict part: reports checked against the manifest, two verdict reads, tables per kind, verdict `better` or `no_gain`, version in force, go-live notes, owner's settings decision; rules G16-2, G16-5 to G16-7, G16-9 to G16-11 |

Notes on the wave layout:
- Plan 10-08 has no dependency and needs no project, so it runs in wave 1 beside 10-01; that keeps plan 10-02 in wave 2 although it now waits for the identifier lists.
- Plan 10-22 is wave 4 because it waits only for the build of 10-09; it shares no file with the other wave-4 plans, and plan 10-17 now waits for it instead of 10-09.
- Shared account, not a shared file: plans 10-13 and 10-22 are both in wave 4 and both sign in as the operator account (decision 41), whose password each session regenerates before it signs in. The orchestrator runs their operator steps one after the other (10-22 task 2 is short); a sign-in that fails because the other session regenerated the password is repeated after a new reset, and nothing else is shared between the two plans.
- Plans 10-02, 10-04 and 10-07 keep the four tasks checked in v1; each states its reason in its objective (one chain on one record, each task the precondition of the next).
- Plan 10-13 is long-running reviewer work. It overlaps waves 5 to 8 in time, shares no file with any arm plan, and nothing reads its items before plan 10-21. Its one deployment change (the review switch, on the owner's go) does not touch the arm plans, which run in local application processes.
- Plans 10-12, 10-14, 10-16, 10-17 and 10-19 start local application processes against the legal database. Those of one wave name different organisations (10-14 works in L while 10-16 reads R).
- The chain 10-12, 10-14, 10-17, 10-19 is ordered by dependencies because each arm's base is the result of the one before it.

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
| `site-structure.md` | 10-19 | none |
| `configuration.md` | 10-20 | none |
| `scorecard.md` | 10-21 | 10-23 (verdict part) |
| `operations-10-NN.md` | the plan of that number (06, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23) | none |

Elsewhere: `eval/decisions/test-split-ledger.jsonl` is appended only by 10-21; plan 10-23 reads it and its verifies fail when it changed. Under `configs/`: the planner wrote the files of `configs/README.md` "Registered now" and the template; `l6*` by 10-14; `l7*` by 10-17; `l8s`, `l9m`, `l9d` by 10-19; `legal-candidate.json`, `l1-production.json`, `scorecard-plan.json`, `scorecard-arms.json` and the final `README.md` by 10-20.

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
