# PROPOSED requirements: milestone v6.0 Domain sites

**Status:** PROPOSED (branch `plan/legal-domain`, 2026-11-28). Every entry below is a proposal awaiting owner approval; none is in `.planning/REQUIREMENTS.md`. Ids continue the existing scheme with four new prefixes, ENV, CAP, SITE and DOM, which are unused today (a fifth, VEC, was added for Phase 12 on 2026-12-08). The DOM block was added on branch `plan/v6-domain-tuning` (owner intent of 2026-11-28, about 21:30Z).

The domain-neutrality rule at the top of `.planning/REQUIREMENTS.md` applies in full. CAP requirements describe generic capabilities; every pattern, name, template and reference style is tenant data stored per tenant, and tests use neutral synthetic text. SITE requirements describe a domain site; they are written once and instantiated per domain phase (Legal is the first instance; where an entry names legal sources it says so).

## Environment topology (ENV) — PROPOSED, Phase 8

Source: `ENVIRONMENT-TOPOLOGY.md` in this directory (owner decisions of 2026-11-28, about 19:50Z to 19:55Z).

- [ ] **ENV-01** (PROPOSED): Each environment has one recorded role: general production; `myrag-staging` for code-level live checks (deployment smoke, owner live checks, red-team runs, migrations ahead of production) with no domain corpus and no real user data; one pre-launch project per domain; at go-live one clean production project per domain, the pre-launch project then serving as that domain's staging. Domain projects are in the Pro organisation "ChenGuang's Org"; `myrag-staging` is in the production account's Free organisation; all in eu-west-1.
- [ ] **ENV-02** (PROPOSED): Projects are created by the owner, just in time, from written steps; no session creates, pauses, transfers or deletes a project. The Free-plan limits that apply to staging (two active projects per account, 500 MB, pause after one week of inactivity, no backups) are checked and recorded before it is created.
- [ ] **ENV-03** (PROPOSED): Credential isolation: no executor session holds an account-level token or uses the connector of the account that owns general production; staging work uses staging-only credentials saved by the owner through the credential form (service-role key bound to the staging host; a token scoped to the staging project, in a cloud environment used only for staging); a recorded test shows they are refused for the production reference; general production is reachable only through the owner desk.
- [ ] **ENV-04** (PROPOSED): Every operation on any non-production project asserts the target reference against the recorded reference of that environment and refuses the production reference; every operation is logged.
- [ ] **ENV-05** (PROPOSED): A release reaches production only after its migrations, deployment smoke and applicable live checks have run on `myrag-staging`, with a record.
- [ ] **ENV-06** (PROPOSED): A domain goes live by the checklist: clean project from the setup file and ordered migrations of one trunk commit; applied migration list equal to trunk; no row copied from pre-launch; fresh corpus ingest after a cost projection and an approved cap; environment values from the decision record; smoke; backups decided; rollback path stated; go-live record.
- [ ] **ENV-08** (PROPOSED): Domain map. Each domain site has one public subdomain: `rag-med.laoxiang.app` (medical), `rag-leg.laoxiang.app` (legal), `rag-fin.laoxiang.app` (finance). It points to the domain's pre-launch deployment now and is re-pointed to the clean production deployment as a step of the go-live checklist; the site URL and the Supabase Auth Site URL and Redirect URLs of the deployment that holds the subdomain follow it.
- [ ] **ENV-07** (PROPOSED): The documents say what is true: the runbook and standing rules name the medical project as medical's pre-launch environment, carry the transition note for the v5.0 live checks, and hold the cost model with cited prices.

## Generic structure, time and reference capabilities (CAP) — PROPOSED, Phase 9

Source: `.planning/research/legal/GAP-ANALYSIS.md`, section 4.

- [ ] **CAP-01** (PROPOSED): Inline units in section rule sets (`RAG_UNIT_LOCATORS=false` by default; needs `RAG_SECTION_RULES=on`): a heading entry of a tenant rule set may be marked inline with one capture group for its marker; an inline unit starts at the marker, and its path element is rendered from a tenant template from the entry's name and the captured marker, never from the rest of the line. A rule set may list ordered suffixes that sort between integers, and the increasing-number check uses that order. Off, and for rule sets without inline entries, chunk output is byte-identical to today's.
- [ ] **CAP-02** (PROPOSED): Each chunk cut under a rule set with inline entries records the units it holds as structured data (ordered unit paths of level, name and marker; first and last unit), copied to parents and to the citation snapshot, so a citation can name the exact unit. Only the service role writes it; purge removes it.
- [ ] **CAP-03** (PROPOSED): When a section is split into several chunks, each later chunk repeats the section's lead-in text (from the section start to its first inline unit, bounded by a token cap in the processing profile) in the embedding text, the lexical text and the text sent to the model; the repeat is marked so duplicate collapse and quote verification ignore it.
- [ ] **CAP-04** (PROPOSED): Import-supplied validity: backfill manifest rows and upload requests may carry `effective_from`, `effective_to` and `version_label`; values are validated (dates, order, label length), stored with origin `import`, and take precedence over rule or LLM extraction; no parser or model call is made for them. Without the fields behaviour is unchanged.
- [ ] **CAP-05** (PROPOSED): Point-in-time retrieval (`RAG_AS_OF_FILTER=false` by default; needs an effective `RAG_VERSION_SCOPE`): `retrievalFilters.as_of` (a date) limits every retrieval leg, on pgvector, to versions whose validity period contains that date, before ranking; it bypasses the semantic cache as a non-current version scope does; external backends refuse it and are answered from pgvector, degraded. With the query layer on, date normalisation may propose `as_of` from an explicit date in the question, recorded on the trace; embedded chat accepts it only under the same conditions as `versions`.
- [ ] **CAP-06** (PROPOSED): Tenant reference patterns (`RAG_REFERENCE_KEYS=false` by default): per tenant, patterns with named groups plus a key template, and a document-key alias table fed by the terminology dictionary's alias and abbreviation entries and by a document attribute flagged as the document key; stored and executed under the same rules as tenant identifier patterns (validated when saved, run only in the time-boxed worker, service-role functions with an empty `search_path`, tenant key from a verified `TenantScope`).
- [ ] **CAP-07** (PROPOSED): Reference keys on chunks: every unit gets its own canonical key (document key plus unit path from CAP-02); every chunk stores the keys of its units and, capped, the keys it cites. Keys are rebuilt by a command with a dry-run report first, without parsing or re-embedding.
- [ ] **CAP-08** (PROPOSED): Exact reference leg: a reference in the question that resolves to a key adds one deterministic leg returning the chunks that hold that unit (the current version, or the `as_of` version), under the caller's tenant and access groups, fused by RRF; an unresolved reference changes nothing and is recorded on the trace.
- [ ] **CAP-09** (PROPOSED): One-hop reference expansion (`RAG_REFERENCE_EXPANSION=off` by default): after rerank, units cited by the top results may be appended within a fixed token budget, marked as referenced context, passing the same tenant, access, injection and source re-validation checks as retrieved chunks; never counted as evidence for refusal.
- [ ] **CAP-10** (PROPOSED): Proof: with every CAP switch off, both fixture modes equal the committed baselines (paired differences zero) and no new column holds a value; a neutral synthetic fixture with nested numbered units, three versions of one document and cross-references has golden items for unit citation, point-in-time and reference lookup, and passes pre-registered gates with the switches on while no other slice drops beyond the noise band; two-tenant tests show no key, pattern or alias crossing tenants.
- [ ] **CAP-11** (PROPOSED, optional, deferred by default): Structured markup input: an in-process parser for XML and HTML driven by a tenant element map (heading levels, body, skipped), with external entities and DTD loading disabled and size and depth caps, producing the Markdown the chunkers read.
- [ ] **CAP-12** (PROPOSED, optional, owner decision): History vectors: lineages marked "history kept" keep dense vectors for superseded versions, so point-in-time retrieval is not lexical-only; storage cost reported before it is turned on.
- [ ] **CAP-13** (PROPOSED; source: Phase 9 request 22 of `phases/08.1-medical-site-tuning/08.1-PHASE9-REQUESTS.md`, not the gap analysis; planned ahead of the phase as plan 09-01 by the relayed owner decision C-S7): Chunking profile retire and purge. An operator command on `npm run rag:chunking` retires a chunking profile (the registry status `retired`, which nothing wrote before) and purges, per tenant and in bounded batches, the rows that serve nobody: the chunks, parents and derived-store rows of a retired profile, and the chunk-level rows of dead versions by named class (by default only versions that failed). Every destructive path prints a report with counts first and changes nothing without `--apply`. The active profile, `legacy`, and a profile that a running rollout, an open rebuild run or an operator hold names are refused. Every new function is service-role only and checks the tenant key. It adds no switch and no variable: it acts only when an operator runs it. Applying the migration to a live database and running `--apply` on one are owner steps behind a checkpoint with a backup note. It is domain-neutral and depends on no other CAP requirement.

## Domain site (SITE) — PROPOSED, Phase 10 (Legal); reused by Phase 11 (Finance)

- [ ] **SITE-01** (PROPOSED): The domain has its own pre-launch Supabase project in the owner's Pro organisation and its own Vercel project, created by the owner from written steps; no session creates either. It is the domain's pre-launch environment and becomes the domain's staging at go-live (ENV-01). The project references are recorded in the ledger; production and other domains' projects are never read or written by this domain's work.
- [ ] **SITE-02** (PROPOSED): The domain database is built from the multi-tenant setup file plus the ordered migrations on trunk, re-applied once without error; every `rag_*` function has an empty `search_path`, and the functions client roles may execute are exactly the allow-list of the repository's own grant tests; every new table has RLS on; an eval organisation and an admin account exist. Every operation is logged in the ledger.
- [ ] **SITE-03** (PROPOSED): The site runs with the domain's language settings (Legal: `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`, translation and cross-lingual switches off) and answers a signed-in question end to end before any corpus is ingested (strict mode answers "information not available" in the site language).
- [ ] **SITE-04** (PROPOSED): The corpus comes only from sources whose reuse terms were read and saved with a date; its selection is reproducible (seed, script, manifest with licence and SHA-256 per file); it is downloaded politely and resumably; it is screened for personal data; it is never committed. Legal: Italian state legislation with validity dates, EU acts in Italian, constitutional case law.
- [ ] **SITE-05** (PROPOSED): Document groups are assigned to TRAIN, DEV and TEST before any question exists; no group is in two splits; related groups named by the corpus design share a split.
- [ ] **SITE-06** (PROPOSED): A first comparison of retrievers runs in memory on TRAIN-split questions, with no database write and inside a hard spend cap, against rules written and pushed before the run.
- [ ] **SITE-07** (PROPOSED): The baseline ingest uses the repository as it is (no rule set, no cleaning, default profile for the forced doc type, the active default embedding profile), inside its spend cap, after the backfill's own sample dry run; counts, sizes, failures and conformance are recorded.
- [ ] **SITE-08** (PROPOSED): A golden set in the existing item contract is drafted from DEV and TEST groups only, machine-checked, reviewed by a human with domain training on a stratified sample, and frozen with a hash; it has the question types and the refusal kinds of the design, with at least 30 items per answerable type and 15 per refusal kind in each half and a no-answer share inside the composition gate.
- [ ] **SITE-09** (PROPOSED): Each arm (lexical, dense candidates, fusion, rerank, structure configuration, domain binding, capability arms) is run against pre-registered gates on DEV items; the TEST half is read once per registered regression and logged in the test-split ledger; an embedding profile or binding is activated only through the existing gates.
- [ ] **SITE-10** (PROPOSED): The baseline failure report maps failed items to causes (retrieval miss, wrong version, reference not resolved, split unit, refusal error) with counts, and confirms or reorders the CAP priorities before Phase 9 is planned in detail.
- [ ] **SITE-11** (PROPOSED): The site's settings are decided by the owner from the recorded evidence, which includes the domain scorecard (DOM-01 to DOM-14), and written as that deployment's environment values with a decision record; no default in the repository changes because of a domain site.
- [ ] **SITE-12** (PROPOSED): The domain goes live by the ENV-06 checklist on a clean production project, only with a scorecard verdict on record (`better`, or `no_gain` with the default configuration), and these checks pass on it: strict refusal and "knowledge base temporarily unavailable" in the site language, citations that name the unit, the personal-data and licence notes, a notice text where the owner requires one, latency against the budgets, and a red-team run.

## Domain scorecard (DOM) — PROPOSED, every domain phase (8.1 Medical, 10 Legal, 11 Finance)

Source: owner intent relayed 2026-11-28 about 21:30Z and its correction of about 21:40Z (`briefs/DOMAIN-BRIEFS.md`, shared principles); rules in `DOMAIN-SCORECARD.md` in this directory. A domain site exists so that customers of that field get measurably better answers than the general system gives on that field's questions, and it is optimised with that field's authoritative resources: its dictionaries and terminologies, its standard documents, its public benchmark test sets and its domain models, used to build, train, score and select.

**Reading note, added after the Phase 8.1 research (2026-11-28).** Where an entry below says "TEST half", read "the verdict population": the real items the eval tools gate, which carry the tool label `dev`; the real items labelled `test` are a reserve no arm reads. The tools gate that one label only. Items for selection are the machine-drafted set and the selection documents. "Judge correctness" means the judge's faithfulness and answer relevance, which are the metrics that exist; nDCG@10 is reported as a mean, without a paired interval. General production's configuration is recorded from the owner desk's reading and replayed on the domain's own index; the domain sessions never read general production.

- [ ] **DOM-01** (PROPOSED): A domain site goes live only with a domain scorecard: the tuned domain configuration against the general default configuration, both scored on that domain's golden set, on the same frozen manifest (same golden hash and filter), with the corpus of each arm built from the same file manifest.
- [ ] **DOM-02** (PROPOSED): The general default configuration is defined once and recorded with its hash before any run: the repository's shipped defaults (the incumbent that `rag_eval.regression` loads) plus only what the site needs to run at all (language settings, deployment mode, keys). General production's live configuration is the second reference: its values are recorded from the owner desk's reading, written to a registered file and hashed at registration. Both are scored in every scorecard, and the go-live verdict is against general production's configuration, because that is what a customer of the field would otherwise get (owner, 2026-11-28 about 22:10Z).
- [ ] **DOM-03** (PROPOSED): The scorecard covers retrieval (Recall@10, MRR, nDCG@10), answer quality and citations (judge correctness and faithfulness, invalid-citation rate), refusal (false-refusal rate, false-answer rate) and latency against `eval/config/latency-budgets.json`, overall and per gated slice, with paired differences and 95% intervals.
- [ ] **DOM-04** (PROPOSED): "Better" is decided by rules registered and pushed before the run (the D-37 pattern): one target metric named in advance whose paired 95% interval lies above zero, no gated slice beyond the noise band, read by `rag_eval.ship_check` on gate population `real`; the TEST half is read once per registered arm and every read is logged in the test-split ledger.
- [ ] **DOM-05** (PROPOSED): No gain means the default ships: a domain where no tuned arm passes DOM-04 goes live with the general default configuration and a recorded `no_gain` verdict. Settings are never adjusted by hand after a result was seen; a new attempt is a new registration on real items no arm has read.
- [ ] **DOM-06** (PROPOSED): Each domain has a human reviewer with training in that field, named by the owner. The scorecard population is real: items written or labelled by a reader with training in the domain, through the existing review path, frozen with a hash before any arm reads them, at least the `min_items` of the gate-population contract in the gated split. Machine-drafted items serve for selection on DEV only.
- [ ] **DOM-07** (PROPOSED): Specialisation lives in per-site configuration, tenant data and evaluation. No domain string enters product code, no repository default changes because of a domain, and a need that configuration cannot express becomes a domain-neutral capability with a switch (Phase 9), never a site-specific code path. One shared code base serves general production, Medical, Legal and Finance; sites differ only by configuration, data (corpus, plus terminology and rules as tenant data), models, prompts, evaluation and scorecard, and their own database and subdomain. A domain-specific screen or workflow is built as a generic capability behind a switch enabled per site, or at most as a per-domain plugin package. The code is never forked (owner, 2026-11-28 about 22:25Z).
- [ ] **DOM-08** (PROPOSED): Data-egress register. Every arm that sends question or document text to a third party (hosted embedding, hosted reranking, an LLM used to draft, judge or answer) has one row: the party, what is sent, the retention terms read on the party's own page with the date, and the alternative without that party. The owner decides per site, before the arm can become the candidate, whether it may serve customer data.
- [ ] **DOM-10** (PROPOSED): Licence register. Every authoritative resource a domain uses (terminology, classification, corpus source, public benchmark, model weights) has one row before it is downloaded or used: the authority and its official page, the licence wording read on that primary page and saved with the date, language coverage, size, how it is obtained and its cost, and what the licence allows (retrieval corpus, query expansion, evaluation, training, redistribution). A secondary source does not count; a resource whose licence is unclear, or does not allow the intended use, is not used.
- [ ] **DOM-11** (PROPOSED): Authoritative resources as evaluated arms. Each of the four classes (terminologies and classifications; standard documents as corpus; public benchmarks; domain models: embedders, encoders, rerankers, fine-tuned models) is researched per domain, and each candidate enters as an arm with gates registered first, against the general default on the same frozen manifest. A resource is adopted because its arm passed, never on reputation.
- [ ] **DOM-12** (PROPOSED): The scorecard reads three kinds of items and reports each: the part of authoritative public benchmarks that fits retrieval question answering in the site's languages (or the recorded reason none fits), the domain's own golden set split by document group into train, dev and test and reviewed by a person, and questions the site must refuse. No kind may fall beyond the noise band for the verdict `better`.
- [ ] **DOM-13** (PROPOSED): Training uses the train split only. Fine-tuning, dictionary mining and any fitted parameter read train-split documents and items only; dev and test are frozen and every test read is in the ledger; the test part of a public benchmark is never trained on, and a benchmark whose items may already be in a model's training data is marked as such in the scorecard.
- [ ] **DOM-14** (PROPOSED): Every experiment has a spend cap approved by the owner before it runs, and a small in-memory experiment comes before a full run.
- [ ] **DOM-09** (PROPOSED): After go-live the scorecard is re-read on the domain's staging before a change of the site's retrieval settings, embedding profile, rule set or prompt reaches production; the record names the scorecard version in force.

## Vector storage (VEC) — PROPOSED, Phase 12

Source: orchestrator brief of 2026-12-08 (session `session_01X342shLsAZx6PYph2vA7hc`), an orchestrator decision under the owner's standing authority; the owner may overturn it. Domain-neutral: no site, tenant or profile value of a deployment enters `src/`, `scripts/`, `tests/`, `config/` or `supabase/`.

- [ ] **VEC-01** (PROPOSED): Measurement first. A free read on each site records, as numbers only, the vectors by row class (current and ready, not current, other states), the stored size per vector, the heap, TOAST and index sizes of `document_chunks` and of the stores that hold vectors, the share of TOAST that is live vectors and the share that is reclaimable space, the HNSW sizes against the instance's memory, and the pgvector version. The expected saving of halfvec is computed from it before the design is fixed.
- [ ] **VEC-02** (PROPOSED): Half-precision storage behind a switch. The vectors of the current embedding model (1536 dimensions) can be stored and searched as `halfvec(1536)` with an HNSW `halfvec_cosine_ops` index (m=64, ef_construction=200; pgvector stays in schema `public`). With the switch at its default every write and read is today's: paired differences zero in both fixture modes and both tenancy modes, no halfvec row written, the switch mirrored in every config location.
- [ ] **VEC-03** (PROPOSED): Conversion without provider calls. Existing vectors are converted by SQL cast, in bounded and resumable batches per tenant that fit the statement timeouts, from a report-first command (counts first, nothing written without the apply flag). New chunks are written in both forms while the switch asks for it, from one provider call.
- [ ] **VEC-04** (PROPOSED): Index build on a live site. The HNSW index is built `CONCURRENTLY`; because the Management API stops a statement after about two minutes, the build is an owner step from a run sheet with a memory and time estimate before it and a validity check after it; an invalid index is detected, dropped and rebuilt.
- [ ] **VEC-05** (PROPOSED): Retrieval switch on every dense leg. With the switch on, every function and leg that reads the dense vector searches the halfvec copy with the same filters, tenant guard and access groups as today; a tenant whose copy is not complete is answered from float4 and the trace says so.
- [ ] **VEC-06** (PROPOSED): Pre-registered recall reading. Before any run, the phase registers recall@k, MRR and nDCG of halfvec against float4, the top-k overlap of each against exact float4 search, the noise band and the verdict words, on the fixture corpus and on each site's golden set; storage and per-leg p50/p95 latency are measured beside it. A default changes only through the ship check and the owner's decision.
- [ ] **VEC-07** (PROPOSED): Rollback and reclaim per site. Switching back restores float4 search at once while the float4 vectors exist. Removing the float4 copy, which is what frees the space, is a separate report-first owner step per site after the reading passes, with a backup note, the way back (cast up from halfvec, or re-embed) and its precision consequence, and the VACUUM and REINDEX guidance with what each step locks. The order of the sites is the owner's. (Planning note, 2026-12-08: Phase 12 delivers step 1, dropping the float4 HNSW index per site; step 2, clearing the float4 values that frees TOAST space, is deferred by decision D-16 of `12-CONTEXT.md` because about 16 readers treat a non-null float4 vector as present.)
- [ ] **VEC-08** (PROPOSED): Isolation and reach. Every new function is service-role only with the tenant guard; the tests run in the single-tenant and the multi-tenant schema; the purge, the vector sync and every other reader of the dense vector reach the new store or are listed as unaffected; no tenant's vectors are readable through another tenant's search.

## Traceability (PROPOSED)

Revised by `/gsd-new-milestone` in proposed mode on 2026-11-28 (branch `plan/v6-domain-tuning`). Every status is Proposed; nothing here is in `.planning/REQUIREMENTS.md`.

How the ids map:
- ENV, CAP and VEC ids map to one phase each.
- SITE and DOM ids are written once and instantiated once per domain phase: Phase 8.1 (Medical), Phase 10 (Legal), Phase 11 (Finance). Each instance maps to exactly one phase, and a domain's instance is met only by that domain's own records.
- The plan-level mapping of a phase is written in its plan index by its `/gsd-plan-phase` run.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ENV-01 | Phase 8 | Proposed |
| ENV-02 | Phase 8 | Proposed |
| ENV-03 | Phase 8 | Proposed |
| ENV-04 | Phase 8 | Proposed |
| ENV-05 | Phase 8 | Proposed |
| ENV-06 | Phase 8 (the checklist; each domain phase executes it at its go-live) | Proposed |
| ENV-07 | Phase 8 | Proposed |
| ENV-08 | Phase 8 (the domain map; each domain phase executes the re-point at its go-live) | Proposed |
| CAP-01 | Phase 9 | Proposed |
| CAP-02 | Phase 9 | Proposed |
| CAP-03 | Phase 9 | Proposed |
| CAP-04 | Phase 9 | Proposed |
| CAP-05 | Phase 9 | Proposed |
| CAP-06 | Phase 9 | Proposed |
| CAP-07 | Phase 9 | Proposed |
| CAP-08 | Phase 9 | Proposed |
| CAP-09 | Phase 9 | Proposed |
| CAP-10 | Phase 9 | Proposed |
| CAP-11 | Phase 9 (optional, deferred by default) | Proposed |
| CAP-12 | Phase 9 (optional, owner decision) | Proposed |
| CAP-13 | Phase 9 (plan 09-01, planned ahead of the phase by the relayed owner decision C-S7) | Proposed |
| VEC-01 | Phase 12 | Proposed |
| VEC-02 | Phase 12 | Proposed |
| VEC-03 | Phase 12 | Proposed |
| VEC-04 | Phase 12 | Proposed |
| VEC-05 | Phase 12 | Proposed |
| VEC-06 | Phase 12 | Proposed |
| VEC-07 | Phase 12 | Proposed |
| VEC-08 | Phase 12 | Proposed |
| SITE-01 | Medical: Phase 8.1 (carried and recorded by the inventory; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-02 | Medical: Phase 8.1 (carried and recorded by the inventory; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-03 | Medical: Phase 8.1 (carried and recorded by the inventory; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-04 | Medical: Phase 8.1 (carried and recorded by the inventory, and again for each corpus addition; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-05 | Medical: Phase 8.1 (carried and recorded by the inventory, and again for each corpus addition; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-06 | Medical: Phase 8.1 (carried and recorded by the inventory; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-07 | Medical: Phase 8.1 (carried and recorded by the inventory, and again for each corpus addition; a gap blocks go-live precondition P6, note 1). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-08 | Medical: Phase 8.1 (review and the real set). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-09 | Medical: Phase 8.1. Legal: Phase 10, partial in wave 4 (arms 0 to 2 and 4, plan 10-07), the rest in later waves. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-10 | Medical: no instance (note 2). Legal: Phase 10, waves 1 to 4. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-11 | Medical: Phase 8.1. Legal: Phase 10, later waves. Finance: Phase 11 | Proposed (Finance: slot) |
| SITE-12 | Medical: Phase 8.1. Legal: Phase 10, later waves. Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-01 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-02 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-03 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-04 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-05 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-06 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-07 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-08 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-09 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-10 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-11 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-12 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-13 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |
| DOM-14 | Medical: Phase 8.1. Legal: Phase 10 (note 3). Finance: Phase 11 | Proposed (Finance: slot) |

Notes:
1. Medical, SITE-01 to SITE-07. The medical site was set up on 2026-11-26, before this milestone. Phase 8.1 does not redo that work, and no plan of it is written to close a gap of that set-up. Plan 08.1-02 records each of the seven as `in place` or as `gap: <kind>` and names every gap in its summary to the orchestrator (rule G02-2 of the phase's gates). A gap is not left open silently: plan 08.1-20 copies the seven lines, and each gap needs one recorded disposition before go-live precondition P6 can read `met` (rule G20-1): closed by a rule of the phase that already covers it and passed (for example the migration and grants rules of plan 08.1-04, or the rules of a corpus addition in plan 08.1-06), or sent by the owner to the Phase 8 go-live checklist, where it is an input, or to Phase 9. SITE-04, SITE-05 and SITE-07 apply again in Phase 8.1 to every corpus addition: a source with its licence row, document groups split before any question is written, and an ingest inside its cap.
2. SITE-10 has no Medical instance. The baseline failure report that sets the Phase 9 priorities is Legal's. A capability need found in Phase 8.1 goes to Phase 9 by DOM-07.
3. Legal, DOM-01 to DOM-14. The scorecard, the decision and the go-live are later waves of Phase 10. Plan 10-02 writes the licence record of the corpus sources. The other resources of Brief 2 (`briefs/DOMAIN-BRIEFS.md`) are planned by the `/gsd-plan-phase 10` run after the owner approves the briefs.
4. Medical, DOM-01 to DOM-14. The plan mapping is the table "Requirement coverage" of `phases/08.1-medical-site-tuning/08.1-PLAN-INDEX.md`, written by `/gsd-plan-phase 8.1` for the twenty plans 08.1-01 to 08.1-20.
5. Finance. Every SITE and DOM instance is in Phase 11, which is a slot: nothing is planned.

Coverage (PROPOSED), checked against the ids defined above:

| Block | Ids | Mapped |
|-------|-----|--------|
| ENV | 8 (ENV-01 to ENV-08) | 8 to Phase 8 |
| CAP | 13 (CAP-01 to CAP-13) | 13 to Phase 9, CAP-11 and CAP-12 optional; CAP-13 is plan 09-01, planned ahead of the phase |
| SITE | 12 (SITE-01 to SITE-12) | Legal 12 to Phase 10; Finance 12 to Phase 11; Medical 11 to Phase 8.1, SITE-10 not instantiated |
| DOM | 14 (DOM-01 to DOM-14) | Medical 14 to Phase 8.1; Legal 14 to Phase 10; Finance 14 to Phase 11 |
| VEC | 8 (VEC-01 to VEC-08) | 8 to Phase 12 (added 2026-12-08) |

55 ids, each with a phase. No instance is in two phases.
