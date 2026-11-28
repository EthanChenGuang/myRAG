# PROPOSED roadmap: milestone v6.0 Domain sites

**Status:** PROPOSED (branch `plan/legal-domain`, 2026-11-28). Phase numbering continues from v5.0, whose last phase is 7. `.planning/ROADMAP.md` is unchanged.

## Phases

- [ ] **Phase 8: Environment Topology** (PROPOSED) - Shared code staging (`myrag-staging`), the pre-launch, clean production and staging lifecycle of each domain, the go-live checklist, credential isolation and the cost model
- [ ] **Phase 9: Structure, Time & Reference Capabilities** (PROPOSED, optional: built as far as the Legal baseline confirms) - Addressable numbered units inside a section, validity dates supplied at import with point-in-time retrieval, canonical reference keys with an exact leg and one-hop expansion; domain-neutral, behind switches that default to off
- [ ] **Phase 10: Legal Domain Site** (PROPOSED) - Italian-only site on its own Supabase and Vercel projects; licensed corpus, reviewed golden set, pre-registered arms, owner-decided settings, go-live checks
- [ ] **Phase 11: Finance Domain Site** (SLOT) - Not planned. Chinese, Italian and English with cross-lingual retrieval; pre-launch and production projects in the Pro organisation "ChenGuang's Org"; planned after Legal

## Order

Phase 8 comes first in the milestone: it fixes what each environment is and how a domain goes live. Its documents and rules are needed from the start; its one build step, creating `myrag-staging`, happens just in time, when a code-level live check first needs it, and does not block Phase 10's first waves, which run on the legal pre-launch project.

Phase 10 waves 1 to 5 need only trunk and run first, alongside or before Phase 9. Phase 9 is planned in detail (`/gsd-plan-phase 9`) after plan 10-07 delivers the baseline failure report (SITE-10). Phase 10's later waves that use a capability wait for it. Phase 9 sits before Phase 10 in numbering because its capabilities are shared by every domain phase; the dependency is on later waves only.

## Phase Details

### Phase 8: Environment Topology (PROPOSED)
**Goal**: Every environment has one stated role, code-level live checks run on a shared staging that holds no domain data, each domain goes from a pre-launch project to a clean production project plus a domain staging by one written checklist, and no executor session can reach general production
**Depends on**: owner approval of the topology (`ENVIRONMENT-TOPOLOGY.md`); the owner creates `myrag-staging` (Supabase, the production account's Free organisation, eu-west-1) and its Vercel project when first needed
**Requirements**: ENV-01, ENV-02, ENV-03, ENV-04, ENV-05, ENV-06, ENV-07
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
**Goal**: An Italian-only legal site runs on its own pre-launch Supabase and Vercel projects (in the Pro organisation; at go-live a clean production project is built and this one becomes legal-staging, per Phase 8) with a licensed corpus of Italian legislation, EU law and constitutional case law, and its retrieval settings are chosen by the owner from pre-registered comparisons on a reviewed golden set: a question whose answer is in the corpus gets the right provision with a citation, and a question whose answer is not gets a refusal
**Depends on**: v5.0 on trunk (unified ingestion and backfill, v2 retrieval, embedding profiles and bindings, eval harness). Owner steps 1 to 3 of `.planning/research/legal/OWNER-STEPS.md`. Later waves: Phase 9 for the capability arms
**Requirements**: SITE-01, SITE-02, SITE-03, SITE-04, SITE-05, SITE-06, SITE-07, SITE-08, SITE-09, SITE-10, SITE-11, SITE-12
**Success Criteria** (what must be TRUE):
  1. `myrag-legal` (Supabase, Pro organisation) and `myrag-legal-eval` (Vercel) exist, created by the owner; the database equals a fresh multi-tenant install plus every trunk migration, closed to client roles; the site answers a signed-in question in Italian; production and the medical project were never touched (ledger shows every operation).
  2. The corpus manifest lists every file with its source identifier, licence, hash, tokens and split; the licence wording of each source is saved with a date; no corpus or golden text is in any commit of any branch.
  3. The in-memory experiment ran inside its $1 cap against rules pushed before the run, and its record states for each arm whether a difference from the baseline was shown.
  4. The baseline ingest finished inside its cap with the repository as it is; the record gives documents, chunks, tokens, database size, failures and the chunk-size and conformance distributions.
  5. Golden v1 is frozen with its hash: about 600 items, 120 of them no-answer in four kinds, at least 30 per answerable type and 15 per refusal kind in each half, human-reviewed on a stratified sample of at least 150.
  6. Every arm was run against gates registered before it; each activation went through the existing embedding, binding or regression gate; the TEST half was read only by registered regressions.
  7. The owner's decision record names the site's settings and the evidence for each; the go-live checklist of Phase 8 is executed for Legal: a clean production project with a fresh ingest, and the pre-launch project kept as legal-staging.
**Live verification**: The whole phase is live work on the legal eval project. Human steps: project creation and token (plan 10-01), sign-up and admin check (10-04), spend approvals, golden-set review (10-06), decisions (10-07 and later waves).
**Plans**: 7 plans in 5 waves written (10-01 to 10-07, see `phases/10-legal-domain-site/10-PLAN-INDEX.md`); later waves (arms 3 to 7, binding gate, decision, go-live) are planned after 10-07.

Plans:
**Wave 1**
- [ ] 10-01-PLAN.md — Owner creates the two projects and answers the decisions; access check; ledger record (wave 1, human)
**Wave 2**
- [ ] 10-02-PLAN.md — Licence record, selection, download, conversion, manifest, split, size estimate (wave 2)
- [ ] 10-04-PLAN.md — Schema, grants check, tenant, admin, environment, first deployment (wave 2, human)
**Wave 3**
- [ ] 10-03-PLAN.md — In-memory first experiment against the pre-registered rules (wave 3)
- [ ] 10-06-PLAN.md — Golden set v1: draft, checks, human review, freeze (wave 3, human)
**Wave 4**
- [ ] 10-05-PLAN.md — Baseline ingest with the repository as it is (wave 4)
**Wave 5**
- [ ] 10-07-PLAN.md — Baseline evaluation, dense and rerank comparisons, failure report, owner checkpoint (wave 5, human)

### Phase 11: Finance Domain Site (SLOT)
**Goal**: to be written when Legal has delivered its decision record. Known constraints: its own Supabase projects (pre-launch, then clean production; the pre-launch one becomes finance-staging) in the Pro organisation "ChenGuang's Org", the same account as `myrag-medical`, and its own Vercel projects; `zh`, `it`, `en` switchable; multilingual embedder; query and document translation on for cross-lingual questions; golden set in three languages with cross-lingual items.
**Requirements**: SITE-01..SITE-12 instantiated for Finance; further requirements at planning time.
**Plans**: none.

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 8. Environment Topology | 0/0 | Proposed, not planned | - |
| 9. Structure, Time & Reference Capabilities | 0/0 | Proposed, not planned | - |
| 10. Legal Domain Site | 0/7 (first five waves) | Proposed, plans written and checked | - |
| 11. Finance Domain Site | 0/0 | Slot | - |
