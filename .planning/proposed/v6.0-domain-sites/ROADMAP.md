# PROPOSED roadmap: milestone v6.0 Domain sites

**Status:** PROPOSED (branch `plan/legal-domain`, 2026-11-28; Phase 8.1 and the scorecard principle added on branch `plan/v6-domain-tuning` the same day; revised there by `/gsd-new-milestone` in proposed mode after the owner's correction of about 21:40Z: authoritative resources, DOM-10 to DOM-14, ENV-08). Phase numbering continues from v5.0, whose last phase is 7. `.planning/ROADMAP.md` is unchanged.

**Principle of the milestone (DOM-01 to DOM-14, `DOMAIN-SCORECARD.md`, `briefs/DOMAIN-BRIEFS.md`):** a domain site is optimised with its field's authoritative resources: dictionaries and terminologies, standard documents as corpus, public benchmark test sets, and domain models. They are used to build, train, score and select. A resource is used only after its licence was read on the authority's own page, and adopted only because its evaluated arm passed. A domain site goes live only with a domain scorecard that shows its tuned configuration against the general default configuration on three kinds of items: the fitting part of public benchmarks, that domain's own reviewed golden set, and questions the site must refuse. Where no tuned arm is shown better, the site ships with the default and a recorded `no_gain` verdict.

## Phases

- [ ] **Phase 8: Environment Topology** (PROPOSED) - Shared code staging (`myrag-staging`), the pre-launch, clean production and staging lifecycle of each domain, the domain map (one public subdomain per domain site, re-pointed at go-live), the go-live checklist, credential isolation and the cost model
- [ ] **Phase 8.1: Medical Site Tuning** (PROPOSED, INSERTED) - The medical site is optimised with the medical field's authoritative resources: each is researched, licence-checked on its primary page and run as an evaluated arm against the general default through switches, tenant data and tools only; a medically trained Italian reader reviews the items; the medical scorecard on three kinds of items decides the settings before go-live
- [ ] **Phase 9: Structure, Time & Reference Capabilities** (PROPOSED, optional: built as far as the Legal baseline confirms) - Addressable numbered units inside a section, validity dates supplied at import with point-in-time retrieval, canonical reference keys with an exact leg and one-hop expansion; domain-neutral, behind switches that default to off
- [ ] **Phase 10: Legal Domain Site** (PROPOSED) - Italian-only site on its own Supabase and Vercel projects; licensed corpus, reviewed golden set, pre-registered arms, the legal scorecard against the general default, owner-decided settings, go-live checks; authoritative legal resources by Brief 2 (DOM-01 to DOM-14)
- [ ] **Phase 11: Finance Domain Site** (SLOT) - Not planned. Same success rule: the finance scorecard against the general default. Chinese, Italian and English with cross-lingual retrieval; pre-launch and production projects in the Pro organisation "ChenGuang's Org"; planned after Legal; authoritative finance resources by Brief 3 (DOM-01 to DOM-14)

## Order

Phase 8 comes first in the milestone: it fixes what each environment is and how a domain goes live. Its documents and rules are needed from the start; its one build step, creating `myrag-staging`, happens just in time, when a code-level live check first needs it, and does not block Phase 10's first waves, which run on the legal pre-launch project.

Phase 8.1 is a decimal insertion after Phase 8 (GSD convention for work added between planned phases). It is numbered there, and not 9.1 or 10, because its only dependency inside the milestone is Phase 8's go-live checklist, it needs nothing from Phase 9 to start, and inserting it renumbers nothing: Legal keeps 10 and its plan files 10-01 to 10-07 keep their names and paths. A need that configuration cannot express is handed to Phase 9 as a domain-neutral capability (DOM-07), and only the arm that needs it waits. Its work before go-live needs only trunk and the existing medical pre-launch project, and runs in parallel with Phase 10 waves 1 to 4; the two phases share no file and no project.

Phase 10 waves 1 to 4 need only trunk and run first, alongside or before Phase 9. Phase 9 is planned in detail (`/gsd-plan-phase 9`) after plan 10-07 delivers the baseline failure report (SITE-10). Phase 10's later waves that use a capability wait for it. Phase 9 sits before Phase 10 in numbering because its capabilities are shared by every domain phase; the dependency is on later waves only.

Planning order (`briefs/DOMAIN-BRIEFS.md`): each domain phase is planned by its own `/gsd-plan-phase` run after the owner approves the briefs. Medical (8.1) is planned first: it already has a corpus, a golden set and experiment results, so it gives the first scorecard and tests the scorecard process. Legal (10) runs in parallel: its research and first plans are checked, and Brief 2 adds the authoritative resources. Finance (11) is last, as the owner decided earlier.

## Phase Details

### Phase 8: Environment Topology (PROPOSED)
**Goal**: Every environment has one stated role, code-level live checks run on a shared staging that holds no domain data, each domain goes from a pre-launch project to a clean production project plus a domain staging by one written checklist, each domain site has one public subdomain that moves to its production deployment at go-live, and no executor session can reach general production
**Depends on**: owner approval of the topology (`ENVIRONMENT-TOPOLOGY.md`); the owner creates `myrag-staging` (Supabase, the production account's Free organisation, eu-west-1) and its Vercel project when first needed
**Requirements**: ENV-01, ENV-02, ENV-03, ENV-04, ENV-05, ENV-06, ENV-07, ENV-08
**Success Criteria** (what must be TRUE):
  1. The topology is recorded in the project documents: the role, organisation, region and contents of general production, `myrag-staging`, each domain's pre-launch project, each domain's future production and staging; the runbook and standing rules no longer call the medical project the test deployment for all checks; the transition note for the v5.0 live checks is in the runbook.
  2. `myrag-staging` exists, created by the owner in the production account's Free organisation in eu-west-1, built from the setup file and the ordered migrations of a named trunk commit, with the catalog checks passed, no domain corpus and no real user data; the account's two-active-free-projects limit was checked before creation.
  3. Executor sessions that work on staging hold only staging-only credentials (the staging service-role key as a network secret for the staging host; a personal access token scoped to the staging project in a cloud environment used only for staging); a test shows those credentials are refused for the production reference; every staging operation asserts the staging reference first; no session other than the owner desk can reach general production.
  4. A release is verified on staging before production: deployment smoke, the owner live checks that apply, the migration apply ahead of production and the red-team run are recorded for one release end to end.
  5. The go-live checklist (clean build, migration history equal to the main trains, no test data, fresh ingest with a cap, environment sync and re-point of the domain's subdomain, smoke, backups, rollback, record) is a runbook section that the Legal and Medical go-lives execute, and a dry run of its clean-build and catalog steps has passed on a throwaway or staging database.
  6. The cost model with cited prices is recorded and the owner has approved the just-in-time creation order.
  7. The domain map is recorded and followed (ENV-08): `rag-med.laoxiang.app` for medical, `rag-leg.laoxiang.app` for legal, `rag-fin.laoxiang.app` for finance. Each subdomain answers from its domain's pre-launch deployment once that deployment exists. The re-point to the clean production deployment is a step of the go-live checklist. `NEXT_PUBLIC_SITE_URL` and the Supabase Auth Site URL and Redirect URLs of the deployment that holds a subdomain use that subdomain; for medical this move is made after the remaining v5.0 live checks on that deployment are finished, and it is recorded with the deployment's switch values.
**Live verification**: The owner creates the staging projects and saves the credentials through the credential form; the isolation test (staging credentials refused for production) is run and recorded; one release goes through staging first; the owner attaches each domain's subdomain and re-points it at that domain's go-live.
**Plans**: not planned yet (`/gsd-plan-phase 8` after owner approval). Estimated 5 to 7 plans: documentation and runbook changes, with the domain map; owner steps and credential setup for staging; staging schema build and catalog checks; isolation test and reference guard; first release through staging; go-live checklist with a dry run.
**Transition**: the v5.0 milestone is unchanged; its remaining 16 owner live checks and red-team plan 07-42 stay on the medical pre-launch deployment (see `ENVIRONMENT-TOPOLOGY.md`, section 6).

### Phase 8.1: Medical Site Tuning (PROPOSED, INSERTED)
**Goal**: Italian medical customers get measurably better answers on the medical site than the general system gives (general production's live configuration; the shipped defaults are reported next to it), or the site ships with the general configuration and says so. The site is optimised with the medical field's authoritative resources: terminologies and classifications, standard documents as corpus, public benchmarks, and domain models. Each resource is researched, its licence is verified on the authority's own page, and it enters as an evaluated arm against the two general references. A medically trained Italian reader reviews the items, the medical scorecard on three kinds of items gives the verdict, the owner decides the settings, and the site goes live by the Phase 8 checklist
**Depends on**: v5.0 on trunk (v2 retrieval, Phase 4.4 BM25 scoring, rerankers, refusal calibration, Phase 3.3 rule sets, Phase 4.1.1 terminology and Phase 4.2 lexical dictionary, embedding profiles and Phase 3.1.1 bindings, Phase 6.1 fine-tuning tooling, Phase 5.1.1 review path and ship check); the existing medical pre-launch project (`myrag-medical`, `myrag-medical-eval`) with its corpus, golden v1 and the recorded evidence (`.planning/research/medical/EVIDENCE.md`); owner approval of Brief 1 (`briefs/DOMAIN-BRIEFS.md`); owner decisions M1 to M8 and X1 to X3 of `.planning/research/legal/OWNER-STEPS.md`, Part 6, and the decisions Brief 1 lists (which resources are used, with their licence rows; data egress per arm; the reviewer and the review volume; spend caps). Go-live: Phase 8 (checklist and domain map)
**Requirements**: DOM-01, DOM-02, DOM-03, DOM-04, DOM-05, DOM-06, DOM-07, DOM-08, DOM-09, DOM-10, DOM-11, DOM-12, DOM-13, DOM-14; SITE-08 (review), SITE-09, SITE-11, SITE-12 instantiated for Medical; SITE-01 to SITE-07 carried from the medical precedent of 2026-11-26 and recorded by the inventory, with SITE-04, SITE-05 and SITE-07 applying again to every corpus addition
**Success Criteria** (what must be TRUE):
  1. The record states what the medical pre-launch project holds today (documents, chunks, profiles, migrations against trunk, the deployment's switch values), including what the precedent left in place for SITE-01 to SITE-07 and any gap. The configuration files of both reference arms (the shipped defaults and general production's recorded configuration) and their hashes are fixed before any arm runs (DOM-02).
  2. A research document covers the four resource classes for the medical field. The licence register has one row for every resource before it is downloaded or used, including the corpus already ingested and the models already measured: the authority and its official page, the licence wording read on that page and saved with the date, Italian coverage, size, how it is obtained and its cost, and which uses the licence allows (retrieval corpus, query expansion, evaluation, training, redistribution). A resource whose licence is unclear, or does not allow the intended use, is marked not used and appears in no arm (DOM-10). The data-egress register has one row for every arm that sends question or document text to a third party: the party, what is sent, the retention terms read on the party's own page with the date, and the alternative without that party (DOM-08). The owner has decided which resources are used and which arms may serve customer data.
  3. A medically trained Italian reader, named by the owner, reviewed a stratified sample of golden v1 (every no-answer and multi-passage item) and wrote or labelled the medical real set through the review path (DOM-06). The document groups of the corpus, existing and added, are assigned to train, dev and test before any new item is written, and no group is in two splits. The scorecard population holds three kinds of items, each frozen with its hash before any arm reads it: the part of public benchmarks that fits retrieval question answering in Italian, or the recorded reason that none fits; the medical real set, with at least 100 items in the gated verdict population (the tool label `dev`; the items labelled `test` are an unread reserve); and questions the site must refuse, enough of them in that population for the registered refusal rule (DOM-12).
  4. Each of the four resource classes entered as arms, or the record gives the reason an arm did not run. Every arm ran against gates registered and pushed before it, against the two general references (the shipped defaults and general production's recorded configuration) on the same frozen manifest (DOM-02, DOM-11). Every experiment ran inside a spend cap the owner approved before it started, and a small in-memory experiment came before each full run (DOM-14). The arms cover: v2 with lexical search, BM25 scoring, a hosted reranker where the owner allows it and the local reranker as the alternative without a third party, and refusal calibrated on rerank scores; terminologies and classifications as tenant dictionary data; the rule set and boilerplate rules for the existing corpus (with the pending Phase 3.3 owner checkpoint 03.3-26 folded in) and corpus additions from registered sources; domain encoders and embedders through the existing embedding profiles, bindings and fine-tune slots, and a fine-tuned model; the domain prompt with the notice. A model the existing profiles and slots cannot serve was compared in memory only, and its serving need was recorded as a Phase 9 request. Everything ran through switches, tenant data imported from files outside the repository, and existing tools. No file under `src/`, `rag-sidecar/`, `eval/src/`, `scripts/`, `tests/`, `config/` or `supabase/` changed, and no repository default changed (DOM-07). A profile, binding or fine-tuned model was activated only through its existing gate. A resource was adopted only because its arm passed.
  5. Fine-tuning ran through the existing Phase 6.1 tooling, with the tenant's consent recorded, on train-split documents and items only. Dictionary mining and every fitted parameter read the train split only. The training manifest lists no dev or test document group and no test item of a public benchmark. A benchmark whose items may already be in a model's training data is marked as such in the scorecard (DOM-13).
  6. The medical scorecard (`DOMAIN-SCORECARD.md`) was read once per registered arm on the frozen verdict population: the candidate against general production's configuration, which gates, with the shipped defaults reported, all on the same frozen manifest, with retrieval, answers and citations, refusal and latency. It reports each of the three item kinds. The verdict is `better` only when the registered target's paired 95% interval lies above zero and no item kind and no gated slice falls beyond the noise band; otherwise it is `no_gain`. Every verdict read is in the ledger, and any waiver was registered before the read (DOM-01, DOM-03, DOM-04, DOM-05, DOM-12).
  7. The owner's decision record names the site's settings and the evidence for each, including the egress decision for every third-party arm; with `no_gain` the settings are the general configuration. The medical go-live follows the Phase 8 checklist: a clean production project with a fresh ingest under the decided settings, `rag-med.laoxiang.app` re-pointed to it, the pre-launch project kept as medical-staging, the notice that the site gives no medical advice in place, and the scorecard version in force recorded, so that a later change of the site's settings is re-read on medical-staging first (SITE-11, SITE-12, DOM-09).

**Candidate resources** (PROPOSED; names as Brief 1 gives them, candidates only):
- Terminologies and classifications: Italian MeSH, ICD-9-CM and ICD-10 in Italian, WHO ATC, the AIFA medicine lists, MedDRA in Italian, SNOMED CT.
- Corpus: the AIFA product information already ingested, SNLG guidelines, public documents of the Ministry of Health, EMA EPAR and product information in Italian.
- Public benchmarks: Italian medical question-answering or retrieval benchmarks, to be found and checked by the research (the brief names MedExpQA and Italian medical exam item banks as places to look).
- Models: an Italian biomedical encoder (the brief names the BioBIT kind), Qwen3-Embedding, BGE-M3, a model fine-tuned on the train split with the Phase 6.1 tooling, the Voyage reranker and the local reranker.

Every name above is a candidate until the phase research has verified, on the authority's own page, its licence and its Italian coverage. This roadmap states nothing about the licence, coverage or availability of any resource. A candidate that fails the check is dropped and recorded as dropped.

**Open questions for the phase research** (not facts): how a public-benchmark item enters the existing item contract and is reported as its own kind with no change under `eval/src/`; how the existing corpus split by document group, the harness's item split and the review path's split become one train, dev and test record (findings 1 and 2 and the unverified point of `08.1-PLAN-CHECK.md`); which candidate models the existing embedding profiles and fine-tune slots can serve.
**Live verification**: The whole phase is live work on the medical pre-launch project (never general production, never the legal project). Human steps: the owner's decisions (resources by licence row, data egress, the reviewer, spend caps, M1 to M8, X1 to X3), the reviewer's review and real-set writing, the settings decision and the go-live.
**Plans**: 20 plans in 15 waves written by `/gsd-plan-phase 8.1` (08.1-01 to 08.1-20, see `phases/08.1-medical-site-tuning/08.1-PLAN-INDEX.md`); they replace the seven free-form plans, and the index says where each finding of `08.1-PLAN-CHECK.md` is resolved. Gates: `08.1-GATES.md` with the registered files under `configs/`. Later waves (a served embedder, serving a fine-tuned model, the lexical dictionary arm, corpus additions, the go-live itself by the Phase 8 checklist) are declared in the index with the result each waits for.

Plans:
**Wave 1**
- [ ] 08.1-01-PLAN.md — Owner decisions; licence register and data-egress register decided row by row (human)
**Wave 2**
- [ ] 08.1-02-PLAN.md — Read-only inventory; both reference configurations fixed and hashed; registration record
**Wave 3**
- [ ] 08.1-03-PLAN.md — Private split record by document group: train, selection and verdict roles, hashed before any new item
- [ ] 08.1-04-PLAN.md — Migrations and grants, ingest completeness, lexical text and statistics, the eval route (human)
**Wave 4**
- [ ] 08.1-05-PLAN.md — Reviewer set-up: golden v1 sample pack, writing guide, access, trial item (human)
- [ ] 08.1-06-PLAN.md — Public benchmark under its condition; owner decision on the corpus addition; benchmark file (human)
**Wave 5**
- [ ] 08.1-07-PLAN.md — Tracer: both references and one arm measured end to end on the deployed site; baseline files
- [ ] 08.1-08-PLAN.md — In-memory checks: embedder headroom, open rerankers, header and dictionary simulations
**Wave 6**
- [ ] 08.1-09-PLAN.md — Query-side arms: BM25 scoring and the local reranker; the price of the alternative without the hosted reranker
**Wave 7**
- [ ] 08.1-10-PLAN.md — Structure and attribute tenant data; residue read by a person; import; the open steps of checkpoint 03.3-26 (human)
**Wave 8**
- [ ] 08.1-11-PLAN.md — Structure arm on three side-by-side indexes, both reranker families
**Wave 9**
- [ ] 08.1-12-PLAN.md — Dictionary arm: mechanical build, workspace-layer import, both reranker families
**Wave 10**
- [ ] 08.1-13-PLAN.md — Combined arms by the registered union rule; selection; refusal calibration measured, not applied
**Wave 11**
- [ ] 08.1-14-PLAN.md — Answers, citations and judge; the prompt with the notice (human)
- [ ] 08.1-15-PLAN.md — Fine-tune arm to the bundle evaluation, gated on headroom and the owner's host decision (human)
- [ ] 08.1-16-PLAN.md — The real set: reviewer's work received, promotion, verdict population and reserve, freeze (human)
**Wave 12**
- [ ] 08.1-17-PLAN.md — Candidate record: every arm, the four resource classes, sensitivity read
**Wave 13**
- [ ] 08.1-18-PLAN.md — Owner decision on the read; the medical scorecard read once per arm; verdict (human)
**Wave 14**
- [ ] 08.1-19-PLAN.md — Settings decision record (human)
**Wave 15**
- [ ] 08.1-20-PLAN.md — Go-live preconditions, inputs for the Phase 8 checklist, decided values and public address on pre-launch (human)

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
**Requirements**: SITE-01, SITE-02, SITE-03, SITE-04, SITE-05, SITE-06, SITE-07, SITE-08, SITE-09, SITE-10, SITE-11, SITE-12; DOM-01 to DOM-14 instantiated for Legal (later waves)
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
**Scorecard principle and brief** (PROPOSED): Legal follows the scorecard principle in full (DOM-01 to DOM-14): besides the scorecard rules, the licence register (DOM-10), authoritative resources as evaluated arms (DOM-11), the three item kinds (DOM-12), train-only training (DOM-13) and spend caps (DOM-14). Criteria 7 and 8 are read with them. Brief 2 (`briefs/DOMAIN-BRIEFS.md`) names the candidate legal resources; they are candidates until the phase research has verified each licence on its primary page. Phase 10 gets its own `/gsd-plan-phase 10` run after the owner approves the briefs. That run builds on the checked plans 10-01 to 10-07, the gates G1 to G4 and criteria 1 to 6, and changes none of them.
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
**Requirements**: SITE-01..SITE-12 and DOM-01..DOM-14 instantiated for Finance; further requirements at planning time.
**Scorecard principle and brief** (PROPOSED): Finance follows the scorecard principle in full (DOM-01 to DOM-14), as Medical and Legal do. Brief 3 (`briefs/DOMAIN-BRIEFS.md`) names the candidate finance resources; they are candidates until the phase research has verified each licence on its primary page. Phase 11 gets its own `/gsd-plan-phase 11` run after the owner approves the briefs, after Legal.
**Plans**: none.

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 8. Environment Topology | 0/0 | Proposed, not planned | - |
| 8.1 Medical Site Tuning | 0/20 (15 waves) | Proposed, plans written by `/gsd-plan-phase 8.1`; check record in the phase directory | - |
| 9. Structure, Time & Reference Capabilities | 0/0 | Proposed, not planned | - |
| 10. Legal Domain Site | 0/7 (first four waves) | Proposed, plans written and checked; Brief 2 resources to be planned by `/gsd-plan-phase 10` | - |
| 11. Finance Domain Site | 0/0 | Slot | - |
