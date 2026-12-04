# Phase 10 v2: delta for the milestone files (PROPOSED)

**For:** the orchestrator, to merge into `REQUIREMENTS.md`, `ROADMAP.md` and the Phase 9 input of milestone v6.0. This file changes none of them.
**Written:** 2026-11-28 by the Phase 10 planning run on branch `plan/legal-phase10-v2`, from `10-CONTEXT.md` (D-22 to D-63), `10-RESEARCH.md` (sections R1 to R6) and the v2 plans 10-08 to 10-23 (revision 1 of the same day split 10-09 into 10-09 and 10-22, and 10-21 into 10-21 and 10-23; no content of this delta changed with it).
**Rule kept:** everything proposed for product code is domain-neutral (DOM-07, D-52). No domain string is proposed for the repository.

## (a) Legal-specific requirements, provisional ids SITE-13 to SITE-16

The milestone session owns the final numbers. Each is instantiated by Phase 10 only; a later domain may reuse the text with its own resources.

- [ ] **SITE-13** (PROPOSED, Legal: terminology import): The site's dictionary is tenant data built from terminology resources admitted in the licence register (Legal: EuroVoc and the IATE download file) and from an abbreviation table written and fully reviewed by the domain reviewer. Entries are equivalences inside the site language only (preferred and non-preferred terms, synonyms, abbreviation and expansion); broader, narrower and related terms and translation pairs are never imported. The selection rules are registered before the build and fitted on TRAIN-split documents only; no golden item, DEV or TEST document or result is read. The dictionary is written only through the existing admin import path (dry run first, versioned, audited), into the tenant layer of one organisation; a second organisation without a dictionary shows no match. Each source is measured as an arm on DEV against the same site without the switch (query-time expansion, its dense variant, the lexical dictionary after a relex), and a source that adds nothing is left out. Plans 10-09, 10-22, 10-17.
- [ ] **SITE-14** (PROPOSED, Legal: public benchmark scoring): Suitability rules for public sets are registered before any benchmark file is opened (site language; terms that allow evaluation, read on the primary page; queries with relevance judgements or an answer key with searchable support; not only classification or tagging). A suitable set enters the public kind of the scorecard; an unsuitable one may only feed a derived probe, registered before it is built, labelled derived in every record, measuring the retriever stack only. Each used set is divided once into a public-dev part for arms and a public-test part read only by the scorecard, once per registered arm, each read in the test-split ledger. A corpus document that is in a public part is never TRAIN. An arm built from a resource is not read on a probe built from the same resource. The record states in plain words what the public kind covers and what it does not. Plans 10-08, 10-11, 10-21, 10-23.
- [ ] **SITE-15** (PROPOSED, Legal: model arms): The frozen embedding and reranker candidates of the research are arms chosen by result, never by name. The fine-tune arm uses the Phase 6.1 pipeline as it is on trunk, on TRAIN-split document groups only: a derived TRAIN-only bundle with per-chunk assertions before query generation, excluding DEV and TEST groups, golden evidence, every public benchmark document and share-alike text; staged (pilot, then a sample, then the full set only on a registered rule and a second approval); the tenant's consent recorded first; the model scored in memory against its own frozen base and the DEV reference; no slot bound and no profile or binding activated except later through the existing activation path with real-item evidence. Training and serving costs are new resources with their own approved caps. Plans 10-07, 10-11, 10-15, 10-18.
- [ ] **SITE-16** (PROPOSED, Legal: system prompt): The site's system prompt is deployment configuration with the `{{context}}` placeholder kept exactly once and its text outside the repository; it carries the notice the owner requires (Legal: that the site gives no legal opinion); the domain reviewer reads the prompt and the notice wording before it is measured; it is an arm on DEV against the general prompt on answer-level metrics, with retrieval and the strict refusal proven identical between the two runs and the prompt that ran proven by its hash in the traces. Plan 10-16.

## (b) Shared requirements: wording suggested by this phase's findings

| Requirement | Finding | Suggested change |
|-------------|---------|------------------|
| DOM-03 | The eval tools have no answer-correctness metric: the judge scores faithfulness, answer relevance and context recall. nDCG@10 is not a report field (the report has nDCG over the chunks sent to the model) | Replace "judge correctness and faithfulness" by "judge faithfulness and answer relevance"; replace "nDCG@10" by "nDCG as the report gives it, and nDCG@10 where a phase computes it from traces" |
| DOM-03, `DOMAIN-SCORECARD.md` S-3 | The judge has no calibration cell for Italian (and none for any language yet); calibration needs about 100 human-labelled answers per language | Say that judge rows are report-only for a language without a calibration cell, and gate only where a cell exists. Legal registers S-3 and the latency rule S-5 as reported, not as verdict rules (10-CONTEXT D-45, D-57) |
| DOM-04, `DOMAIN-SCORECARD.md` section 2 and S-6 | The verdict tool gates only items whose tool split is `dev`; "the TEST half is read once" therefore cannot mean items with `split: test` | Say "the sealed set, written from TEST-split documents, is read once per registered arm" and name the two vocabularies (corpus split, tool split). Or adopt capability 2 below first |
| DOM-04, `DOMAIN-SCORECARD.md` section 5 | `rag_eval.regression run --base-url` sends no organisation, so it cannot drive a multi-tenant site (HTTP 403); the tools built on the same runner (`calibrate refusal`, `lexical_compare`, sweeps) share the limit and also filter by the item-id hash | State that a multi-tenant domain site is driven by the direct harness with the organisation of each arm, then `runner score` with the phase's population file, then `ship_check`; the plan file, config files and ledger line keep the regression tool's contracts. Medical should check whether its site is multi-tenant |
| DOM-04 | `ship_check` fails on any category slice beyond the band with no minimum slice size | Add: "the real set is written in few categories, each large enough for the band to be meaningful" (Legal: at most three, each at least 30), until capability 4 exists |
| DOM-02 | Reference A (shipped defaults) means legacy ingestion and legacy retrieval; a site ingested with the unified pipeline may not be servable under it | Add: "a probe shows before registration whether the default configuration can be served on the domain's index; if not, the owner chooses a separate default-pipeline ingest or the production reference as the only gate, and the record says so" |
| DOM-02 | Sessions never read general production | Add: "the production reference's values are supplied by the owner on the day of registration" |
| DOM-06 | Items imported through the review path's question import carry provenance `historical`: they count for the scorecard population, not for binding or profile activation evidence, which accepts `human` and `production` only | Add a sentence so no phase plans a binding on the reviewer's imported set |
| DOM-08 | One register row can carry two different owner decisions | Split the decision into "evaluation runs on public text" and "live customer questions" |
| DOM-10 | A licence can allow one use and not another | Name the three uses `eval`, `train`, `serve` and require a verdict per use |
| DOM-12 | A derived in-memory probe has about 190 queries; a 0.02 band would fail by chance | Say the public kind, when it is an in-memory probe, is read as "not shown worse by the paired interval"; the noise band applies to the kinds the verdict tool reads |
| DOM-13 | The fine-tune pipeline's own split is not the corpus split; its export has no document filter | Add: "a phase proves by per-chunk assertion that training inputs are train-split, whatever split the tool applies internally" |
| DOM-14 | Several caps are approved together but spent months apart | Add: "each cap is named in the gates file and enforced before each paid call; a full run after a pilot needs the pilot's registered rule to pass" |
| ENV-08 | The eval endpoint must be enabled on the deployment that holds the public address while a scorecard runs | Add: "the eval endpoint is enabled only for a registered scorecard run and disabled again; it is off on production, and its secret is not carried over at go-live". Also: the redirect list keeps the `vercel.app` host during the attach |
| SITE-09 | "the TEST half is read once per registered regression" | Same vocabulary fix as DOM-04; and "an embedding profile or binding is activated only through the existing gates, whose evidence must be real items of provenance human or production" |
| SITE-08 | "reviewed by a human" could be read as changing provenance | Add: "a review never changes an item's provenance; a drafted item serves selection only" and "item ids are assigned so that the tools' hash split equals the document-group split" |

## (c) Generic capabilities for Phase 9 (DOM-07; none is built by Phase 10)

One line each, domain-neutral. Each would sit behind a switch that is off by default, with off equal to today's behaviour. Evidence is in `10-RESEARCH.md` (Findings 1 to 6, R6), `TERMINOLOGY.md` section 10 and `MODELS.md` section 13.

Eval tooling:
1. Tenant pass-through: `regression run`, the harness wrapper and the tools on top of it (refusal calibration, lexical comparison, sweeps) accept an organisation or user id and forward it, so they work on a multi-tenant deployment (DOM-07).
2. A selectable gated split in the report contract, the harness, `runner score` and `ship_check`, so a sealed test set is gated under its own name (DOM-07).
3. A registered config-list mode for the regression that runs a named list of configurations and decides by the ship rule, without external backends and without the fixed ablation list (DOM-07).
4. A minimum slice size in the ship rule: slices below a registered size are reported, not failed (DOM-07).
5. Answers and a judge report on live regression runs, so the answer-quality block needs no second manual pass (DOM-07).
6. A provenance value for public benchmark items, never counted as real, with its own report table (DOM-07).
7. A slot arm in the profile comparison harness, so a bound fine-tuned slot can be compared on real items (DOM-07).

Serving and data:
8. A refusal calibration set per deployment, chosen by a switch (default: today's bundled file), so two sites with the same reranker and language do not share a threshold cell (DOM-07).
9. A per-site fixed notice: one fixed text per language and per deployment, shown with every knowledge-base answer by the interface and appended by the channel senders, never produced by the model; off by default; the text is deployment or tenant data (DOM-07). Phase 10 measures how often a notice written into the prompt is dropped (plan 10-16).
10. Initialism tokens: a tenant dictionary surface made of single letters joined by separators is one token on the index side and the query side and passes import validation (DOM-07; belongs with CAP-06).
11. Spelling-tolerant identifier resolution: a tenant key template so that several spellings resolve to one key, with a strict refusal only when the resolved key is absent (DOM-07; evidence for CAP-06 to CAP-08).
12. Dictionary load outside the terminology stage's time box, so a large tenant dictionary cannot time the stage out on a cold cache (DOM-07).
13. A generic unit view behind a per-site switch: the interface can show one retrieved unit of a structured document with its path, its neighbours and its version, driven by the unit data of CAP-02; any domain-specific screen is expressed this way or, at most, as a per-domain plugin package, never as a fork (DOM-07, D-52).
14. Embedding profiles of dimensions other than 1024 for fine-tuned models (DOM-07).
15. A per-request or per-tenant way to serve a non-active chunking profile on a live site, if plan 10-19 finds the existing override does not serve one (DOM-07; to be confirmed by that plan's hand-off note).

Fine-tuning pipeline:
16. `export` takes a document allow-list or an external split map, records its hash in the manifest, and `generate` refuses a chunk outside it (DOM-07).
17. `filter` accepts a named golden file for query-level decontamination, as `export` already does (DOM-07).
18. The cross-language share draws its target languages from the deployment's supported languages (DOM-07).
19. Query generation without a forced tool choice, a selectable provider, and shipped prices filled, so the committed configuration can start a real run (DOM-07; this one is also a plain defect fix on trunk).
20. Batch sizing by expected output, or a retry of a truncated batch in halves (DOM-07).
21. `evaluate` takes a device and an external query file, so a checkpoint can be scored on a named item set by the pipeline itself (DOM-07).

Found by the plan check of 2026-11-29 (revision 2 of the plan set; each is generic and none is built by Phase 10):
22. A serving marker on the eval trace: a stage's detail code (for example which lexical scoring served a request, or that it fell back) is exported next to its status word, so an arm is proven per request from its traces. Today the eval trace carries only the status word and counts; Phase 10 proves BM25 serving per run by a statistics check, the process log and a ranking control (rule G8-3 of `10-GATES.md`), which cannot see a single request that fell back (DOM-07).
23. The review panels reachable on a deployed site: the labelling panel and the expert administration, today part of the local configuration interface that a deployment does not serve, offered by the application behind the existing expert-review switch and the reviewer's own session, so a remote reviewer needs no local station (DOM-06, DOM-07). Until then Phase 10 uses a local review station (owner decision 43, plan 10-13).
24. Candidate chunking profiles scoped to a tenant, or a registered way to seed one per doc type, so a side-by-side profile made for one arm is not a row of a table every organisation shares (DOM-07). Phase 10 registers one candidate profile by id and command (rule G11-2).
25. An operator-run wrapper for a live evaluation run: one documented command that sets a run configuration's switches in a local process, starts it without an environment file, runs the harness against it for a named organisation, records the lexical-statistics checks and the process log, and stops it, with keys read from the operator's environment only (DOM-07, DOM-14). Phase 10 writes this wrapper as a scratch file in each plan, because every paid or live step is started by the owner (rule V-13).
26. A per-request budget or usage total written by the harness next to each run, so a spend cap on a run through the application is checked from one file the tool wrote, as the in-memory experiments of this phase do with their usage files (DOM-14).

Not needed: a bulk import of identifier patterns (six patterns are enough).

Already proposed as CAP-01 to CAP-10 and unchanged: unit locators, import-supplied validity and point-in-time retrieval, reference keys. Phase 10 prepares their tenant files (plan 10-10) and registers their reading rules (G17 of `10-GATES.md`); their priority is still set by the failure report of plan 10-07.

## (d) Roadmap text for Phase 10

**Entry line:**
- [ ] **Phase 10: Legal Domain Site** (PROPOSED) - Italian-only site on its own Supabase and Vercel projects at `rag-leg.laoxiang.app`, tuned with the legal field's authoritative resources (terminologies, the standard corpus, public benchmarks, legal models), each an arm against registered gates; a legal scorecard against the general default configuration and against general production's configuration gates go-live

**Goal:** An Italian-only legal site runs on its own pre-launch Supabase and Vercel projects (in the Pro organisation; at go-live a clean production project is built and this one becomes legal-staging, per Phase 8) with a licensed corpus of Italian legislation, EU law and constitutional case law. It is tuned with the legal field's authoritative resources, used to build (terminology as tenant data, official identifiers as document keys), to train (fine-tuning on the TRAIN split only), to score (public benchmark parts next to the own golden set and a real set written by a lawyer) and to select (every candidate is an arm against registered gates). A legal scorecard shows whether the legal configuration is better than both the general default configuration and general production's configuration; the owner decides the site's settings from that record, and with no gain the reference configuration ships.

**Depends on:** v5.0 on trunk (unified ingestion and backfill, v2 retrieval, terminology store, identifier index, templated collections, embedding profiles and bindings, the fine-tuning pipeline, the review path, the eval harness and `ship_check`). Owner steps 1 to 9 and decisions of `.planning/research/legal/OWNER-STEPS.md`. A lawyer reviewer named by the owner. Later waves: Phase 9 for the capability arms; Phase 8 for the go-live checklist.

**Requirements:** SITE-01 to SITE-12; SITE-13 to SITE-16 (provisional, section a); DOM-01 to DOM-14; ENV-08.

**Success Criteria** (what must be TRUE), replacing the seven of v1:
1. `myrag-legal` and `rag-leg` exist, created by the owner; the database equals a fresh multi-tenant install plus every trunk migration, closed to client roles; the site answers a signed-in question in Italian at `rag-leg.laoxiang.app`; production and the medical project were never touched.
2. Every resource used has a dated row in the licence register with a verdict per use, and every vendor that receives text has a row in the data-egress register with the owner's decision; no corpus, benchmark, dictionary, training or golden text is in any commit of any branch.
3. The corpus manifest lists every file with its identifier, licence, hash, tokens and split; no public benchmark document, and no act paired with one, is in TRAIN.
4. Golden v1 is frozen with its hashes (about 600 items, reviewed by a lawyer on at least 150), with ids the tools keep; a real set written and labelled by the lawyer (at least 100 gated items, 25 of them no-answer) is sealed before anything reads it.
5. Every arm (frozen models and rerankers in memory; public-dev probes; lexical search, BM25 and reranker through the application; identifier index and filter; terminology sources; structure rules, stemming and lexical dictionary; fine-tuning on TRAIN; the legal system prompt) ran against gates registered before it, inside its approved cap, with a small run before each full one; each run through the application proved its configuration from its traces; nothing was activated outside the existing gates.
6. The configuration record lists only candidates their gates selected and the owner accepted; both references and the legal configuration are registered with their hashes before the scorecard.
7. The legal scorecard record exists: the three kinds of items reported, two verdict reads on gate population `real`, every read of a sealed set in the test-split ledger, and the verdict `better` or `no_gain`; the owner's settings decision follows from it.
8. Go-live (the Phase 8 checklist, executed for Legal) builds a clean production project with the configuration the record names, re-points `rag-leg.laoxiang.app`, and keeps the pre-launch project as legal-staging.

**Live verification:** The whole phase is live work on the legal pre-launch project. Human steps: project creation and token (10-01); sign-up, public address and admin check (10-04); the lawyer's golden review (10-06), abbreviation table and samples (10-22), real set (10-13) and prompt reading (10-16); the IATE export (10-09); storage acceptance (10-14); the GPU host and go (10-18); Reference B values, candidate acceptance and vendor decisions (10-20); the go for the sealed read (10-21) and the settings decision (10-23).

**Plans:** 23 plans in 10 waves (10-01 to 10-23, see `phases/10-legal-domain-site/10-PLAN-INDEX.md`). Still later: the Phase 9 capability arms, the fine-tune full run and any activation, a second scorecard attempt, and the go-live itself.

Plans:
**Wave 1**
- [ ] 10-01-PLAN.md — Owner creates the two projects and answers the decisions; access check (human)
- [ ] 10-08-PLAN.md — Licence register, suitability verdicts, public identifier lists, data-egress register
**Wave 2**
- [ ] 10-02-PLAN.md — Corpus: licences, download, conversion, manifest, split with the never-TRAIN reserve
- [ ] 10-04-PLAN.md — Schema, grants check, three organisations, public address, first deployment (human)
**Wave 3**
- [ ] 10-03-PLAN.md — In-memory first experiment against the pre-registered rules
- [ ] 10-05-PLAN.md — Baseline ingest into the reference organisation with the repository as it is
- [ ] 10-06-PLAN.md — Golden set v1: draft, checks, lawyer review, ids the tools keep, freeze (human)
- [ ] 10-09-PLAN.md — Terminology sources and build by the registered rules (human: the IATE export)
- [ ] 10-10-PLAN.md — Identifier, attribute and structure tenant files; Phase 9 tenant files
**Wave 4**
- [ ] 10-07-PLAN.md — Baseline evaluation, dense and rerank comparisons, failure report, owner checkpoint (human)
- [ ] 10-11-PLAN.md — Public-dev probes in memory, pilot first
- [ ] 10-12-PLAN.md — Site route tracer, Reference A probe, query-side ladder on the reference organisation
- [ ] 10-13-PLAN.md — The real set written and labelled by the lawyer, sealed (human)
- [ ] 10-22-PLAN.md — The lawyer's abbreviation table and sample review, dry-run imports (human)
**Wave 5**
- [ ] 10-14-PLAN.md — Second index organisation, tenant data, identifier index and filter arms (human)
- [ ] 10-15-PLAN.md — Fine-tune data from TRAIN only: consent, bundle, pilot, stage 1, kit
- [ ] 10-16-PLAN.md — Legal system prompt arm (human)
**Wave 6**
- [ ] 10-17-PLAN.md — Terminology arms on the site
- [ ] 10-18-PLAN.md — Fine-tune training on a rented GPU and in-memory scoring (human)
**Wave 7**
- [ ] 10-19-PLAN.md — Structure, stemming and lexical dictionary arms
**Wave 8**
- [ ] 10-20-PLAN.md — Configuration record, both references, owner acceptance, scorecard registration (human)
**Wave 9**
- [ ] 10-21-PLAN.md — The legal scorecard, run part: the owner's go, the registered reads, the site restored (human)
**Wave 10**
- [ ] 10-23-PLAN.md — The legal scorecard, verdict part: verdict `better` or `no_gain`, owner's settings decision (human)

**Order note for the roadmap:** Phase 9 is still planned in detail after plan 10-07 delivers the baseline failure report. Plans 10-08 to 10-23 need only trunk. The capability arms and a second scorecard attempt wait for Phase 9 and for real items no arm has read.

**Traceability note for `REQUIREMENTS.md`:** note 3 ("Legal, DOM-01 to DOM-14 ... later waves") can now point to the coverage table of `10-PLAN-INDEX.md`. SITE-09 is no longer partial in wave 4 only; SITE-11 maps to plans 10-20 and 10-23; SITE-12 and DOM-09 are partial in plan 10-23 and completed by the go-live and by the first settings change after it.

## Revision 3 additions (plan check iteration 3, 2026-11-29)

Generic capabilities met while closing the iteration-3 issues. Each is domain-neutral and belongs to Phase 9 or a later generic phase; none is built in Phase 10, and no plan patches product code for it.

27. **Provider usage of every paid stage on the eval trace.** The eval trace carries the answer model's token usage and the hosted reranker's usage counts, but not the tokens of the query embedding (or of any other embedding a request makes). A run's embedding spend can therefore be proved only from the provider's own usage report. Capability: each paid stage writes the usage its provider reported into the trace's stage counts.
28. **Served chunking profile on the trace.** The trace names no chunking profile, neither per request nor per candidate, and the search function answers a document that has no chunk in the requested profile from its `legacy` chunks without a marker. Whether a per-request override was served can be read only from the database (`document_chunks.chunking_profile_id`) and, indirectly, from the retrieval configuration hash. Capability: each trace candidate carries its chunking profile id, and a request records the count of candidates served from a fallback profile.
29. **Evidence search of the review panel without a paid call, or with its own budget.** The review panel finds evidence for an imported question only through a retrieval call that embeds the reviewer's words; there is no lexical-only search and no usage or budget line for it. Capability: a review search mode that needs no hosted call (lexical), or a per-tenant budget and usage record for review searches. Related to capability 23 (review panels a reviewer can reach on a deployed site), which would also remove the need for a station that holds a service-role key.
30. **Evidence for imported questions.** An imported question enters the review queue with no retrieved passage, so every answerable item depends on the search. Capability: an optional retrieval snapshot at import, under a named configuration that is recorded on the item.

## Revision 4 additions (plan check iteration 4, 2026-11-29)

Generic capabilities met while settling what a session can read about the cost of a paid step. Each is domain-neutral and belongs to Phase 9 or a later generic phase; none is built in Phase 10, and no plan patches product code for it.

31. **Provider usage in the report of every paid command-line stage.** The bulk import prints a cost line that sums parse estimates and carries no embedding usage; the rechunk reports token counts only in its dry run; the query-vector command of the fine-tune pipeline, its filter and mining steps and the judge pass write no usage at all. The cost of such a stage can therefore only be bounded from stored bytes or read from the provider's own usage page. Capability: each paid command writes, into its own report file, the tokens per provider and model that the responses reported, with the run id and its start and end time. It complements capability 27 (the same for the eval trace) and capability 26 (a usage total next to each harness run).
32. **Usage in the chat response metadata or in a server-side record.** A request through the chat route leaves no usage a caller or an operator can read afterwards, so even a handful of probe requests can only be costed from the provider's report. Capability: the answer record or the trace of a chat request carries the token usage of its answer and of its embedding and rerank calls (counts only).
33. **A registered, read-only query surface for audits.** Several checks need a fixed database read whose answer a session cannot shape (the bytes an ingest stored, the chunking profile of given chunks, the index state of a tenant, the grants of a reviewer). Phase 10 fixes the query texts in its check helper and saves request and response files. Capability: named, parameterised read-only audit queries offered by the product (an admin command or route that prints ids, counts and hashes only), so an audit names a query instead of carrying SQL.
34. **A way to make audited admin-route writes without an interactive admin session.** Tenant-data writes that only an admin route offers (attribute definitions, identifier patterns, the header template, dictionary imports) need a signed-in admin, so an evaluation needs either an operator account or the owner at the keyboard for each write. Capability: a report-first command per such write, with the same validation and audit trail as the route (as the rule-set and attribute imports already have).

## Revision 5 additions (plan check iteration 5, 2026-11-29)

Generic capabilities met while closing the iteration-5 issues. Each is domain-neutral and belongs to Phase 9 or a later generic phase; none is built in Phase 10, and no plan patches product code for it.

35. **The rechunk report says what shaped the cut.** A rechunk reads the tenant rule set and the attribute header only when the ingestion-side switches are set in its own process, and neither its dry-run report nor its run report says whether they were. An operator can prove that a cut was made with a rule set only by comparing two dry runs, one with and one without the switches. Capability: the rechunk's dry-run and run reports record the ingestion-side switches effective in the process, the version or hash of the rule set and of the header template applied, and the number of documents cut by rule.
36. **Entry counts on the dictionary versions route.** The versions route of the terminology store returns a version and a hash per layer and no entry count, so "the layer holds entries" can be read only from the answer of the import that wrote it. Capability: the count of entries per layer in the versions answer.
37. **A report-first mode for the promotion of labelled review items.** The promotion of reviewed items into a golden set has no dry run, and its mark route writes at once. Capability: a dry run that prints, by category and kind, the items that would be promoted and marked, before anything is written. It complements capability 34.
38. **An admin page for the attribute schema.** The attribute-schema route has no panel in the configuration interface and no page in the application, so attribute definitions can be written only by direct calls with an admin session. Capability: a panel for it, or the report-first command of capability 34.
39. **A configuration interface that can start without writing an environment file.** The configuration server creates a template `.env.local` when it starts in a checkout that has none, as the `config` and `dev` scripts do. A checkout that must stay free of environment files (a run that proves its configuration from its process environment) can therefore not be used with the configuration interface. Capability: a start mode that reads its settings from the process environment and writes no file.
40. **Usage of the judge's own embedding calls.** The judge runner embeds through a route of its own and writes no usage for it, nor for the judge model (capability 31 names the judge pass); which host served the embedding calls depends on a variable in the runner's process. Capability: the judge output records, per model, the tokens the responses reported and the host that served them.

### Pending corrections to milestone files (not edited by Phase 10 planning)

- `ROADMAP.md` line 53 lists only SITE-01 to SITE-12 for Phase 10; the plans also cover SITE-13 to SITE-16, ENV-08 and DOM-01 to DOM-14 (plan check E3-5). The roadmap line needs the full list when the milestone is started.
- Naming (owner decisions relayed on 2026-11-29): the legal Vercel project is `rag-leg` and the medical Vercel project is `rag-med` (formerly `myrag-medical-eval`); the Supabase project names are unchanged. The milestone files (`MILESTONE.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `SUMMARY.md`, `ENVIRONMENT-TOPOLOGY.md`) still carry the former names wherever they name these projects, and `ENVIRONMENT-TOPOLOGY.md` should say plainly that `myrag-staging` does not exist yet. The medical project and its deployment are the medical site, not an "eval" site; `.planning/OWNER-LIVE-RUNBOOK.md` (outside this phase) still calls them EVAL.
- Owner decision 45 (the source of the $0.50 cap of the review-station searches) was decided by the owner on 2026-11-29: (a), paid from the unspent part of the baseline-ingest cap. No total changes, so the milestone's cost summary needs no correction for it (revision 4).
- Owner decision 41 was decided by the owner on 2026-11-29 (about 16:00Z, relayed): (a), the session makes the admin writes on the legal site with a separate operator account, each write run after a dry-run report and one go of the owner (revision 5; rule V-15 of `10-GATES.md`). Owner decision 46 is new in revision 5 (what happens after a plan stops). Neither changes a cost or a requirement of the milestone files.
- Revision 5 registers that the phase can end without a legal scorecard, with one recorded line and reason (rule G16-12 of `10-GATES.md`). The roadmap text for Phase 10 in section (d) describes the scorecard as the phase's result; when the milestone is started, it should say that a registered outcome line is the other possible end.
