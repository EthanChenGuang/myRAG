# Phase 10 Plan Index (PROPOSED)

7 plans in 4 waves (10-01 to 10-07). Plans in the same wave share no file in `files_modified`; a file touched by two plans has a dependency path between them. No migration, no product code, no package install.

Rules for every plan:
- Target check first: the Supabase reference a plan acts on equals the legal reference recorded by plan 10-01 and is neither `ppvywaxrycaxrtrrditl` (production) nor `fsgaeysipkukqoocgzbx` (medical). A mismatch stops the plan.
- No corpus, question, answer or quote text in any commit (10-CONTEXT D-03). Private files go under `eval/golden/private/legal/` (git-ignored), the session scratchpad and the legal project's private `eval-artifacts` bucket. `git status --porcelain` is checked before each commit and only the explicit paths of `files_modified` are added.
- No edit under `src/`, `rag-sidecar/`, `eval/src/`, `eval/config/`, `scripts/`, `tests/`, `config/`, `supabase/` (D-04, D-05).
- Plan 10-02 also writes to another branch: the corpus scripts and `manifest-public.csv` (no split column, no text) go to `ops/orchestrator-briefs` under `eval-legal/`.
- Gates are in `10-GATES.md`, registered before any run; plans do not edit it after their run exists (D-13).
- Secrets come from the proxy or the session environment and are never written to a file, a log or a commit.
- Commit with plain `git commit` and explicit paths; the message ends with the attribution lines the executor's own session supplies. Hand-off notes go to `handoffs/10-<plan>-<topic>.md` in this directory.
- Until the milestone is started, plan files live under `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/`; after `/gsd-new-milestone` they move to `.planning/phases/10-legal-domain-site/` and the paths in each plan's `<output>` move with them.

## Waves

| Wave | Plans | Theme |
|------|-------|-------|
| 1 | 10-01 | Owner creates the projects and answers the decisions; access check |
| 2 | 10-02, 10-04 | Corpus licence record, download, conversion, manifest, split, size estimate (no database); schema, grants, tenant, admin, environment and first deployment of the site |
| 3 | 10-03, 10-05, 10-06 | In-memory first experiment; baseline ingest; golden set v1 |
| 4 | 10-07 | Baseline evaluation, dense and rerank comparisons, failure report, owner checkpoint |

## Plans

| Plan | Wave | Depends on | Autonomous | Requirements | Summary |
|------|------|------------|------------|--------------|---------|
| 10-01 | 1 | (owner approval of the milestone) | no | SITE-01 | Owner steps 1 to 3; session verifies the token sees `myrag-legal` and not production; operations log started |
| 10-02 | 2 | 10-01 (owner decisions 3, 4, 6) | yes | SITE-04, SITE-05 | Licence wording saved; seeded selection; polite download; Markdown conversion with side files; personal-data screen; manifest with hashes, tokens and split; measured size estimate |
| 10-03 | 3 | 10-02 | yes | SITE-06 | 150 TRAIN-split dev questions, 7 retrievers in memory, hard cap $1, rules G1 |
| 10-04 | 2 | 10-01 | no | SITE-02, SITE-03 | Multi-tenant setup file and ordered migrations through the Management API, re-apply, grants and RLS check, storage buckets, eval organisation, admin, Vercel environment, deployment, owner sign-in check |
| 10-05 | 3 | 10-02, 10-04 | yes | SITE-07 | Backfill from the manifest with the repository as it is, sample dry run first, one manifest per version rank, cap $3, rules G2; archive backup |
| 10-06 | 3 | 10-02, 10-04 | no | SITE-08 | Draft with a 15% surplus from DEV and TEST groups, automatic checks, machine spot check, human review, seeded trim, freeze, rules G3 |
| 10-07 | 4 | 10-03, 10-05, 10-06 | no | SITE-09 (arms 0 to 2 and 4), SITE-10 | Arm 0 and 1 on exported chunks, exp2 dense candidates, exp3 rerankers, failure report, capability priorities, owner checkpoint |

File ownership: `eval/reports/phase-10-live/operations.md` is created by 10-01 and appended by 10-04 and 10-05 (both depend on 10-01; 10-05 depends on 10-04). `README.md` is created and written only by 10-01; later plans read it. Every other record file has one owner: `corpus.md` (10-02), `exp1.md` (10-03), `site.md` (10-04), `baseline-ingest.md` (10-05), `golden.md` (10-06), `baseline-eval.md` (10-07).

## Later waves (not planned yet)

Fusion with tenant identifier patterns (arm 3 on the site), structure configuration (arm 5), harness-driven answer evaluation, the `voyage-law-2` binding comparison and gate (arm 6), capability arms after Phase 9 (arm 7), refusal calibration, the registered TEST regression, the owner's settings decision record, go-live checks (SITE-11, SITE-12).

The later waves end in the **legal scorecard** (DOM-01 to DOM-09, `.planning/proposed/v6.0-domain-sites/DOMAIN-SCORECARD.md`): the legal candidate against the general default configuration on the legal real set's TEST half, same frozen manifest, read once, verdict `better` or `no_gain`; with `no_gain` the legal site ships with the default. Go-live depends on that record. Two things follow for the planning of those waves, and neither changes a gate of waves 1 to 4:

- **Real set.** Gate population `real` counts only items written or labelled by a person through the review path. Golden v1 of plan 10-06 is machine-drafted and human-reviewed; it selects on DEV, and its TEST half serves the DEV-side regression readings, but it cannot give the scorecard verdict. The legal reviewer of owner decision 7 also writes and labels a legal real set (at least 100 TEST items, 25 of them no-answer), frozen before any arm reads it (owner decision X2).
- **Thresholds.** A calibrated refusal threshold for the legal site is applied only by the route owner decision X1 chooses; Legal and Medical are both Italian and would claim the same cell in the shared file.

The pattern for these waves is Phase 8.1 (`phases/08.1-medical-site-tuning/`): default arm fixed and hashed first, arms as registered configuration files, DEV ladder, calibration measured, owner checkpoint, scorecard.
