# PROPOSED roadmap: milestone v6.0 Domain sites

**Status:** PROPOSED (branch `plan/legal-domain`, 2026-11-28; Phase 8.1 and the scorecard principle added on branch `plan/v6-domain-tuning` the same day). Phase numbering continues from v5.0, whose last phase is 7. `.planning/ROADMAP.md` is unchanged.

**Principle of the milestone (DOM-01 to DOM-09, `DOMAIN-SCORECARD.md`):** a domain site goes live only with a domain scorecard that shows its tuned configuration against the general default configuration on that domain's real golden set; where no tuned arm is shown better, the site ships with the default and a recorded `no_gain` verdict.

## Phases

- [ ] **Phase 8: Environment Topology** (PROPOSED) - Shared code staging (`myrag-staging`), the pre-launch, clean production and staging lifecycle of each domain, the go-live checklist, credential isolation and the cost model
- [ ] **Phase 8.1: Medical Site Tuning** (PROPOSED, INSERTED) - The medical site stops running the general defaults by assumption: the recorded medical evidence is applied through switches, tenant data and tools only, a medically trained Italian reader reviews the items, and the medical scorecard decides the settings before go-live
- [ ] **Phase 9: Structure, Time & Reference Capabilities** (PROPOSED, optional: built as far as the Legal baseline confirms) - Addressable numbered units inside a section, validity dates supplied at import with point-in-time retrieval, canonical reference keys with an exact leg and one-hop expansion; domain-neutral, behind switches that default to off
- [ ] **Phase 10: Legal Domain Site** (PROPOSED) - Italian-only site on its own Supabase and Vercel projects; licensed corpus, reviewed golden set, pre-registered arms, the legal scorecard against the general default, owner-decided settings, go-live checks
- [ ] **Phase 11: Finance Domain Site** (SLOT) - Not planned. Same success rule: the finance scorecard against the general default. Chinese, Italian and English with cross-lingual retrieval; pre-launch and production projects in the Pro organisation "ChenGuang's Org"; planned after Legal

## Order

Phase 8 comes first in the milestone: it fixes what each environment is and how a domain goes live. Its documents and rules are needed from the start; its one build step, creating `myrag-staging`, happens just in time, when a code-level live check first needs it, and does not block Phase 10's first waves, which run on the legal pre-launch project.

Phase 8.1 is a decimal insertion after Phase 8 (GSD convention for work added between planned phases). It is numbered there, and not 9.1 or 10, because its only dependency inside the milestone is Phase 8's go-live checklist, it needs nothing from Phase 9, and inserting it renumbers nothing: Legal keeps 10 and its plan files 10-01 to 10-07 keep their names and paths. Its first waves need only trunk and the existing medical pre-launch project, and run in parallel with Phase 10 waves 1 to 4; the two phases share no file and no project.

Phase 10 waves 1 to 4 need only trunk and run first, alongside or before Phase 9. Phase 9 is planned in detail (`/gsd-plan-phase 9`) after plan 10-07 delivers the baseline failure report (SITE-10). Phase 10's later waves that use a capability wait for it. Phase 9 sits before Phase 10 in numbering because its capabilities are shared by every domain phase; the dependency is on later waves only.

## Phase Details

### Phase 8: Environment Topology (PROPOSED)
**Goal**: Every environment has one stated role, code-level live checks run on a shared staging that holds no domain data, each domain goes from a pre-launch project to a clean production project plus a domain staging by one written checklist, and no executor session can reach general production
**Depends on**: owner approval of the topology (`ENVIRONMENT-TOPOLOGY.md`); the owner creates `myrag-staging` (Supabase, the production account's Free organisation, eu-west-1) and its Vercel project when first needed
**Requirements**: ENV-01, ENV-02, ENV-03, ENV-04, ENV-05, ENV-06, ENV-07, ENV-08
**Success Criteria** (what must be TRUE):
  1. The topology is recorded in the project documents: the role, organisation, region and contents of general production, `myrag-staging`, each domain's pre-launch project, each domain's future production and staging; the runbook and standing rules no longer call the medical project the test deployment for all checks; the transition note for the v5.0 live checks is in the runbook.
  2. `myrag-staging` exists, created by the owner in the production account's Free organisation in eu-west-1, built from the setup file and the ordered migrations of a named trunk commit, with the catalog checks passed, no domain corpus and no real user data; the account's two-active-free-projects limit was checked before creation.
  3. Executor sessions that work on staging hold only staging-only credentials (the staging service-role key as a network secret for the staging host; a personal access token scoped to the staging project in a cloud environment used only for staging); a test shows those credentials are refused for the production reference; every staging operation asserts the staging reference first; no session other than the owner desk can reach general production.
  4. A release is verified on staging before production: deployment smoke, the owner live checks that apply, the migration apply ahead of production and the red-team run are recorded for one release end to end.
  5. The go-live checklist (clean build, migration history equal to the main trains, no test data, fresh ingest with a cap, environment sync, smoke, backups, rollback, record) is a runbook section that the Legal and Medical go-lives execute, and a dry run of its clean-build and catalog steps has passed on a throwaway or staging database.
  6. The cost model with cited prices is recorded and the owner has approved the just-in-time creation order.
**Live verification**: The owner creates the staging projects and saves the credentials through the credential form; the isolation test (staging credentials refused for production) is run and recorded; one release goes through staging first.
**Plans**: not planned yet (`/gsd-plan-phase 8` after owner approval). Estimated 5 to 7 plans: documentation and runbook changes; owner steps and credential setup for staging; staging schema build and catalog checks; isolation test and reference guard; first release through staging; go-live checklist with a dry run.
**Transition**: the v5.0 milestone is unchanged; its remaining 16 owner live checks and red-team plan 07-42 stay on the medical pre-launch deployment (see `ENVIRONMENT-TOPOLOGY.md`, section 6).

### Phase 8.1: Medical Site Tuning (PROPOSED, INSERTED)
**Goal**: The medical site answers medical questions measurably better than the general default configuration does, or ships with the default and says so: the evidence of the medical experiments (hybrid lexical and dense retrieval, reranking, refusal on rerank scores) is applied through existing switches, tenant data and tools, the items are reviewed by a medically trained Italian reader, the medical scorecard gives the verdict, the owner decides the settings, and the site goes live by the Phase 8 checklist
**Depends on**: v5.0 on trunk (v2 retrieval, Phase 4.4 BM25 scoring, rerankers, refusal calibration, Phase 3.3 rule sets, Phase 4.1.1 terminology, Phase 3.1.1 bindings, Phase 5.1.1 review path and ship check); the existing medical pre-launch project (`myrag-medical`, `myrag-medical-eval`); owner decisions M1 to M8 and X1 to X3 of `.planning/research/legal/OWNER-STEPS.md`, Part 6. Go-live wave: Phase 8 (checklist)
**Requirements**: DOM-01, DOM-02, DOM-03, DOM-04, DOM-05, DOM-06, DOM-07, DOM-08, DOM-09; SITE-08 (review), SITE-09, SITE-11, SITE-12 instantiated for Medical
**Success Criteria** (what must be TRUE):
  1. The record states what the medical pre-launch project holds today (documents, chunks, profiles, migrations against trunk, the deployment's switch values) and the default arm's configuration file and hash are fixed before any arm runs.
  2. A medically trained Italian reader, named by the owner, reviewed a stratified sample of golden v1 (every no-answer and multi-passage item) and wrote or labelled the medical real set through the review path; the real set is frozen with its hash, with at least 100 gated items in the TEST half, 25 of them no-answer, before any arm reads it.
  3. Every arm ran against gates registered before it, through switches, tenant data imported from files outside the repository, and existing tools only: v2 with lexical search, BM25 scoring, a reranker (Voyage where the owner allows it, the local reranker as the alternative without a third party), refusal calibrated on rerank scores, the terminology dictionary, the rule set and boilerplate rules for the leaflet structure (with the pending Phase 3.3 owner checkpoint 03.3-26 folded in), the domain prompt with the notice, and a domain embedding binding only if its own gate passes. No file under `src/`, `rag-sidecar/`, `eval/src/`, `scripts/`, `tests/`, `config/` or `supabase/` changed, and no repository default changed.
  4. The medical scorecard (`DOMAIN-SCORECARD.md`) was read once on the real TEST half: default against candidate on the same frozen manifest, retrieval, answers and citations, refusal and latency, with the verdict `better` or `no_gain` recorded and every TEST read in the ledger.
  5. The owner's decision record names the site's settings and the evidence for each, including the third-party decision for reranking (DOM-08); with `no_gain` the settings are the default configuration.
  6. The medical go-live follows the Phase 8 checklist: a clean production project with a fresh ingest under the decided settings, the pre-launch project kept as medical-staging, the notice that the site gives no medical advice in place, and the scorecard version in force recorded.
**Live verification**: The whole phase is live work on the medical pre-launch project (never general production, never the legal project). Human steps: owner decisions and the reviewer (plan 08.1-01), review and real-set authoring (08.1-03), the DEV checkpoint (08.1-07), the settings decision and go-live in later waves.
**Plans**: 7 plans in 6 waves written (08.1-01 to 08.1-07, see `phases/08.1-medical-site-tuning/08.1-PLAN-INDEX.md`); later waves (structure arm with 03.3-26, binding gate, prompt and answer evaluation, threshold application after decision X1, the scorecard on the real TEST half, the decision record, go-live) are planned after 08.1-07.

Plans:
**Wave 1**
- [ ] 08.1-01-PLAN.md — Owner decisions; read-only inventory of the medical project, deployment and golden v1; default-arm configuration fixed (wave 1, human)
**Wave 2**
- [ ] 08.1-02-PLAN.md — Database and index readiness: ingest completeness, migration parity, lexical text and BM25 statistics, default-arm probe (wave 2)
**Wave 3**
- [ ] 08.1-03-PLAN.md — Reviewer: golden v1 review and the medical real set, frozen (wave 3, human)
- [ ] 08.1-04-PLAN.md — Tenant data files outside the repository: rule set, boilerplate rules, terminology, prompt; dry runs only (wave 3)
**Wave 4**
- [ ] 08.1-05-PLAN.md — DEV ladder of query-side arms on golden v1 against the default (wave 4)
**Wave 5**
- [ ] 08.1-06-PLAN.md — Refusal calibration on rerank scores for the selected candidate, measured and not yet applied (wave 5)
**Wave 6**
- [ ] 08.1-07-PLAN.md — DEV record, candidate by the registered rule, owner checkpoint (wave 6, human)

### Phase 9: Structure, Time & Reference Capabilities (PROPOSED)
**Goal**: A tenant can ingest documents made of nested numbered units that exist in several dated versions and cite one another, so that an answer cites the exact unit, a question about a past date gets the version valid on that date, and a reference written in a question finds the unit it names; all rules are tenant data, and nothing domain-specific is in the repository
**Depends on**: v5.0 on trunk: Phase 3.3 (section rule sets, document attributes, pattern worker), Phase 4.2 (version scope, identifier index), Phase 4.1.1 (terminology aliases), Phase 3.2 (effective dates), Phase 6 (date normalisation); the Phase 10 baseline failure report (plan 10-07) for priorities
**Requirements**: CAP-01, CAP-02, CAP-03, CAP-04, CAP-05, CAP-06, CAP-07, CAP-08, CAP-09, CAP-10 (CAP-11 and CAP-12 optional, each on an owner decision)
**Success Criteria** (what must be TRUE):
  1. With every new switch off, ingestion output and the eval results of both fixture modes equal the pre-phase baselines exactly (paired differences zero), no new column holds a value, and each switch is mirrored in every config location (`check-config` passes).
  2. With unit locators on and a tenant rule set with inline entries, a synthetic document is cut so that each chunk records the units it holds, inserted numbers sort correctly, a later piece of a split section carries the lead-in, and a citation names the unit path.
  3. A manifest row with validity dates and a version label stores them with origin `import` and no extraction call; with the as-of filter on, a request with `as_of` returns only versions valid on that date on every leg, and without it retrieval is unchanged.
  4. With reference keys on, two spellings of one reference resolve to one key, the exact leg returns the unit that key names (for the current or the `as_of` version), an unresolved reference changes nothing, and with expansion on the cited units are appended within the budget and pass the same checks as retrieved chunks.
  5. Patterns, templates, aliases and keys never cross tenants in either deployment mode; their functions are service-role only; every tenant pattern is validated when saved and runs only in the time-boxed worker; purge removes the new values.
  6. The synthetic fixture items for unit citation, point-in-time and reference lookup pass the pre-registered gates with the switches on, and no other slice drops beyond the noise band.
**Live verification**: Apply the phase's migrations on the legal eval project and check grants; import the legal tenant's rule, pattern and alias files (kept outside the repository) and run the capability arms of Phase 10 on the real golden set.
**Plans**: not planned yet. Estimated 20 to 28 plans; migration block to be claimed at planning time (the next free block above 1019 on trunk then).
**UI hint**: yes (switch controls only)

### Phase 10: Legal Domain Site (PROPOSED)
**Goal**: An Italian-only legal site runs on its own pre-launch Supabase and Vercel projects (in the Pro organisation; at go-live a clean production project is built and this one becomes legal-staging, per Phase 8) with a licensed corpus of Italian legislation, EU law and constitutional case law, and its retrieval settings are chosen by the owner from pre-registered comparisons on a reviewed golden set: a question whose answer is in the corpus gets the right provision with a citation, and a question whose answer is not gets a refusal; and the legal scorecard shows the tuned legal configuration against the general default configuration on the legal real set (DOM-01)
**Depends on**: v5.0 on trunk (unified ingestion and backfill, v2 retrieval, embedding profiles and bindings, eval harness). Owner steps 1 to 3 of `.planning/research/legal/OWNER-STEPS.md`. Later waves: Phase 9 for the capability arms
**Requirements**: SITE-01, SITE-02, SITE-03, SITE-04, SITE-05, SITE-06, SITE-07, SITE-08, SITE-09, SITE-10, SITE-11, SITE-12; DOM-01 to DOM-09 instantiated for Legal (later waves)
**Success Criteria** (what must be TRUE):
  1. `myrag-legal` (Supabase, Pro organisation) and `myrag-legal-eval` (Vercel) exist, created by the owner; the database equals a fresh multi-tenant install plus every trunk migration, closed to client roles; the site answers a signed-in question in Italian; production and the medical project were never touched (ledger shows every operation).
  2. The corpus manifest lists every file with its source identifier, licence, hash, tokens and split; the licence wording of each source is saved with a date; no corpus or golden text is in any commit of any branch.
  3. The in-memory experiment ran inside its $1 cap against rules pushed before the run, and its record states for each arm whether a difference from the baseline was shown.
  4. The baseline ingest finished inside its cap with the repository as it is; the record gives documents, chunks, tokens, database size, failures and the chunk-size and conformance distributions.
  5. Golden v1 is frozen with its hash: about 600 items, 120 of them no-answer in four kinds, at least 30 per answerable type and 15 per refusal kind in each half, human-reviewed on a stratified sample of at least 150.
  6. Every arm was run against gates registered before it; each activation went through the existing embedding, binding or regression gate; the TEST half was read only by registered regressions.
  7. The legal scorecard (`DOMAIN-SCORECARD.md`) was read once on the legal real set's TEST half, written or labelled by the legal reviewer and frozen before any arm read it: default against candidate on the same frozen manifest, with the verdict `better` or `no_gain` recorded. Go-live depends on that record.
  8. The owner's decision record names the site's settings and the evidence for each (with `no_gain`, the default configuration); the go-live checklist of Phase 8 is executed for Legal: a clean production project with a fresh ingest, and the pre-launch project kept as legal-staging.
**Live verification**: The whole phase is live work on the legal eval project. Human steps: project creation and token (plan 10-01), sign-up and admin check (10-04), spend approvals, golden-set review (10-06), decisions (10-07 and later waves).
**Plans**: 7 plans in 4 waves written (10-01 to 10-07, see `phases/10-legal-domain-site/10-PLAN-INDEX.md`); later waves (arms 3 to 7, binding gate, the legal real set, the legal scorecard, decision, go-live) are planned after 10-07 and end in the scorecard.

Plans:
**Wave 1**
- [ ] 10-01-PLAN.md — Owner creates the two projects and answers the decisions; access check; ledger record (wave 1, human)
**Wave 2**
- [ ] 10-02-PLAN.md — Licence record, selection, download, conversion, manifest, split, size estimate (wave 2)
- [ ] 10-04-PLAN.md — Schema, grants check, tenant, admin, environment, first deployment (wave 2, human)
**Wave 3**
- [ ] 10-03-PLAN.md — In-memory first experiment against the pre-registered rules (wave 3)
- [ ] 10-05-PLAN.md — Baseline ingest with the repository as it is (wave 3)
- [ ] 10-06-PLAN.md — Golden set v1: draft, checks, human review, freeze (wave 3, human)
**Wave 4**
- [ ] 10-07-PLAN.md — Baseline evaluation, dense and rerank comparisons, failure report, owner checkpoint (wave 4, human)

### Phase 11: Finance Domain Site (SLOT)
**Goal**: to be written when Legal has delivered its decision record. Known constraints: its own Supabase projects (pre-launch, then clean production; the pre-launch one becomes finance-staging) in the Pro organisation "ChenGuang's Org", the same account as `myrag-medical`, and its own Vercel projects; `zh`, `it`, `en` switchable; multilingual embedder; query and document translation on for cross-lingual questions; golden set in three languages with cross-lingual items.
**Success criterion fixed now**: the finance site goes live only with the finance scorecard: its tuned configuration against the general default configuration on the finance real set (written or labelled by a reader with financial training, per language and per language pair), same frozen manifest, verdict by `DOMAIN-SCORECARD.md`; with no tuned arm shown better it ships with the default and a recorded `no_gain` verdict.
**Requirements**: SITE-01..SITE-12 and DOM-01..DOM-09 instantiated for Finance; further requirements at planning time.
**Plans**: none.

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 8. Environment Topology | 0/0 | Proposed, not planned | - |
| 8.1 Medical Site Tuning | 0/7 (six waves) | Proposed, plans written and checked | - |
| 9. Structure, Time & Reference Capabilities | 0/0 | Proposed, not planned | - |
| 10. Legal Domain Site | 0/7 (first four waves) | Proposed, plans written and checked | - |
| 11. Finance Domain Site | 0/0 | Slot | - |
