# Phase 11: Finance Domain Site - Context

**Status:** PROPOSED (not started)
**Gathered:** 2026-12-04
**Mode:** auto (no questions asked; every gray area was decided on the planner's recommendation and is listed for the owner in `11-OWNER-STEPS.md`)
**Planned on:** branch `plan/phase-11-finance` from `main` at `b7742282`
**Inputs:** ROADMAP Phase 11 slot, `briefs/DOMAIN-BRIEFS.md` (shared principles 1 to 9 and Brief 3, Finance), `DOMAIN-SCORECARD.md`, `REQUIREMENTS.md` (SITE-01 to SITE-12, DOM-01 to DOM-14, ENV-08), and Phase 10 (`phases/10-legal-domain-site/`) as the template.

<domain>
## Phase Boundary

This phase stands up the finance site and measures retrieval on a real finance corpus in Chinese, Italian and English, cross-lingual questions included. It is live and evaluation work: it adds no product code, no migration and no default. Its committed outputs are record files with counts, hashes and metric tables under `eval/reports/phase-11-live/` and the plan summaries. Everything with corpus, benchmark or question text stays in git-ignored paths, the session scratchpad and the private `eval-artifacts` bucket of the finance project.

This run plans the first waves: projects and decisions, the licence and egress registers, the corpus, the in-memory retriever comparison, schema and first deployment, the baseline ingest, golden set v1 and the baseline evaluation. Later waves (terminology, table, quantity, calculation, translation, embedding, rerank, fine-tune and prompt arms, the reviewer's real set, the finance scorecard, the owner's settings decision, go-live) are listed in `11-PLAN-INDEX.md` under "Still later" and are planned after the baseline evaluation, as Legal's were.

**Owner decision that starts this phase (2026-12-04, made in the orchestrator session and relayed by the orchestrator):** Phase 11 is planned now, prepared the same way as Legal, so that its first deployment can start as soon as Legal's first deployment is finished. This replaces the roadmap note "planned after Legal's decision record" for planning only. Nothing in this phase is executed before the owner approves the plans.

**Fixed by the roadmap and not reopened:** `zh`, `it`, `en` switchable; a multilingual embedder; query and document translation on for cross-lingual questions in the finance configuration; golden set in three languages with cross-lingual items; public address `rag-fin.laoxiang.app`; projects in the Pro organisation "ChenGuang's Org"; the success criterion is the finance scorecard against the general default (verdict `better`, or `no_gain` with the default configuration).

</domain>

<decisions>
## Decisions

### Scope and safety

- **D-00: What this project is.** Finance is a future production site. The finance pre-launch Supabase project with the Vercel project `rag-fin` is finance's pre-launch environment; at go-live a clean production project is built by the Phase 8 checklist and this one becomes finance-staging. Test accounts and experiment data are allowed here and are never copied to production.
- **D-01: Projects and names.** Supabase `myrag-finance` (Pro organisation "ChenGuang's Org", eu-west-1, Micro) and Vercel `rag-fin` (the team that owns `rag-med` and `rag-leg`). They are created only at the owner's word: by the owner, or by a session that holds the connectors when the owner says so in that session; the record states who created them and never claims a click that did not happen (Legal deviation D-01). No session pauses, renames or deletes a project. Production (`ppvywaxrycaxrtrrditl`), the medical project (`fsgaeysipkukqoocgzbx`) and the legal project are never read or written; every plan that calls the Management API first checks that the target reference equals the finance reference recorded by plan 11-01 and differs from all three.
- **D-02: Access route.** The finance database is operated through the Supabase Management API with the proxy-injected token. Every operation is appended to `eval/reports/phase-11-live/operations.md` (time, method, endpoint kind, purpose, HTTP status; the project reference shown as the first 8 hex characters of its SHA-256) and sent to the orchestrator for the ledger. Plans of one wave write their own `operations-11-NN.md`.
- **D-03: No text in git.** Corpus files, converted text, benchmark files, questions, answers, quotes, dictionary files and prompt text are never committed, on any branch. Committed records hold counts, hashes, public filing identifiers where the licence note needs them, and metric tables. Scripts and a manifest without the split column go to `ops/orchestrator-briefs` under `eval-finance/`. Private files live under `eval/golden/private/finance/` (git-ignored), the scratchpad and the bucket.
- **D-04: Domain neutrality.** No plan of this phase edits `src/`, `rag-sidecar/`, `eval/src/`, `eval/config/`, `scripts/`, `tests/`, `config/` or `supabase/`. Rule sets, identifier patterns, attribute schemas and terminology files for the finance tenant are import files kept with the corpus scripts. A need that configuration cannot express goes to the milestone as a domain-neutral capability, through a hand-off note; it is never patched here.
- **D-05: No default changes.** The site's switches are environment values of the `rag-fin` deployment and of the local processes a plan starts. `scripts/init-env.js`, `src/lib/env.ts` and `eval/config/rag-eval-env.json` are not edited.
- **D-06: Three languages.** `RAG_SUPPORTED_LANGUAGES` holds the registry codes for Chinese, Italian and English (the research reads the exact codes from `config/rag/language-packs.json`) on the site and in every local process. `RAG_PRIMARY_LANGUAGE` is an owner decision of plan 11-01; the recommendation is English, because it is the pivot of the translation legs and the largest share of the corpus and the public benchmarks. The Config UI language picker and the answer-language chain stay as the product ships them.
- **D-07: Translation is the finance configuration, not the baseline.** The baseline (plans 11-05 and 11-07) is the repository as it is plus only what the site needs to run at all: the language settings, deployment mode and keys. Query translation (`RAG_QUERY_LAYER=true` with `RAG_QUERY_TRANSLATE=true`), lexical translation and document translation (`RAG_DOC_TRANSLATION=on`, the tenant's target setting, `npm run rag:translate` with its budget) are arms of later waves, measured against that baseline per language pair. The roadmap's "translation on" names the finance configuration that goes to the scorecard; if the arms do not show it better for a pair, the record says so and the owner decides (DOM-05).

### Lessons from Legal's first deployment (binding for 11-01 and 11-04)

- **D-08: Build rule from the first minute.** When `rag-fin` is created, its Ignored Build Step is set, before the git link is made, to build only `finance-site-release` (exit 1 on that branch, exit 0 on every other), and preview builds from other branches stay off. `rag-leg` collected 30 ERROR builds from pushes to unrelated branches. Plan 11-01 verifies the rule by reading the project; plan 11-04 checks that no deployment exists from another branch.
- **D-09: `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`** is set on the project (Production and Preview) before any build. Every Legal build failed in `npm install` without it.
- **D-10: Keys are new per site and listed per plan.** Provider keys on `rag-med` are Vercel "sensitive" values and cannot be read or copied. The owner creates new keys named for the site (for example an OpenRouter key named `rag-fin`) and pastes them into Vercel. Each plan lists only the variables it really needs, with the page to create each one; no plan asks for all keys up front. Plan 11-01 needs the three Supabase variables only.
- **D-11: `NEXT_PUBLIC_AUTH_ENABLED=true`**, as on `rag-med` and `rag-leg`. `NEXT_PUBLIC_` values are inlined at build time, so they are set before the first build.
- **D-12: Owner steps fit an iPhone.** Each owner step is a link, a named field and a value to paste, or a word to type in a session. A step that needs a desktop (a local review station, a CLI) is marked as such with the reason, and an alternative is given where one exists. A git push that the owner "starts" is made by a continuation session when the owner types the registered word in that session; the record keeps the word and the time.
- **D-13: Deploy the commit the schema came from.** Plan 11-04 records one pair: the commit whose `supabase/` files were applied (schema sha) and the commit pushed to `finance-site-release` (deploy sha). They must be the same commit, or the record lists every `supabase/` path that differs between them and the plan stops. The pair is committed before the push.
- **D-14: Release branch.** `finance-site-release` is the production branch of `rag-fin`. Vercel refuses a production branch name that does not exist, so plan 11-01 lets the session push `finance-site-release` at the then-current `main` as a placeholder, only after the build rule of D-08 is in place and with the rule set to skip every build until plan 11-04; the record says that the branch is a placeholder and no build ran.
- **D-15: Order against Legal.** Finance's first deployment (plan 11-04, the task that pushes the release branch) starts only after Legal's first deployment is recorded as finished. Everything before that task may run while Legal's deployment is still open; the plan index names which plans those are.

### Corpus (plan 11-02)

- **D-16: Source classes.** Annual reports of listed companies in the three languages (Italian and other EU issuers through ESEF filings, United States 10-K filings through SEC EDGAR, Chinese annual reports), reports of central banks and supervisors (ECB, Banca d'Italia, and the Chinese and United States counterparts the research admits), and public explanatory material on accounting standards. Standards full text (IFRS, OIC, CAS, US GAAP codification) is copyright-sensitive and stays out unless the research finds wording on the standard setter's own page that covers the use. A source is admitted only by D-24.
- **D-17: Licence first.** The download of a source starts only after its licence wording has been read on the source's own page and saved with the date. A wording that forbids reuse or automated access stops that source and is reported. A source with no usable Chinese-language licence leaves the Chinese part to the sources that are admitted; a language left with too little corpus is reported to the owner before the split is written, never filled from an unadmitted source.
- **D-18: Politeness.** Sequential requests, at least 1.0 s apart (slower where the source states a rate), a generic User-Agent unless the source's rules require a declared contact (SEC EDGAR does; that contact is an owner decision and no address is sent without it), 90 s timeout, four retries with backoff, stop on HTTP 429 or a firewall refusal. No registration with an email address without the owner.
- **D-19: Conversion keeps tables.** Sources are converted outside the repository to Markdown that the unified pipeline's in-process plain-text parser reads, with tables kept as tables, so that the table and quantity switches have something to act on. HTML and inline XBRL filings are converted by the corpus scripts. Where a source exists only as PDF, the research decides between a local Docling conversion inside the corpus scripts and leaving the source out; no cloud parser is used and no sidecar host is planned for these waves.
- **D-20: Split by issuer.** The document group is the issuing body (a company with all its years and language versions; a central bank with its report series). Groups are assigned to TRAIN 60%, DEV 20%, TEST 20% (seed 42, stratified by language and document kind) before any question is drafted. A document that has an official version in a second language stays in its group, and the pairing is recorded in the manifest: it is the source of the cross-lingual pairs.
- **D-21: Public-benchmark overlap.** A corpus document that is also a document of a public dev or test part is never assigned to TRAIN. The split step applies this from the public sets' identifier lists (plan 11-08) before the split is written.
- **D-22: Size stop.** If the measured corpus exceeds 20 M tokens the plan stops after the manifest and reports, instead of trimming silently. The research proposes the per-language targets; the three languages should be as balanced as the admitted sources allow, and the measured shares are recorded.

### Resources and registers (plan 11-08)

- **D-23: Brief 3 resources are candidates.** IFRS Taxonomy, ESEF and US-GAAP XBRL taxonomies, CAS and OIC terminology, IATE finance terms, ECB and Banca d'Italia glossaries; FinQA, TAT-QA, ConvFinQA, FinanceBench, FinEval, CFLUE, CFBenchmark, FinMTEB; voyage-finance-2, BGE-M3, Qwen3-Embedding, rerankers. None is used until its row is admitted.
- **D-24: Admission rule.** A resource is used only when (1) it comes from the body that maintains it or from its authors, (2) its licence or terms were read on that body's own page and the wording is saved with the date, and (3) the wording covers the intended use. Three uses are told apart and each needs cover: `eval`, `train` and `serve`. Unclear terms, or terms confirmed only through a secondary source, mean not used for that use, recorded with the reason.
- **D-25: One register, one egress register.** Every resource has one row (source page, licence wording, date read, language, size, access route, cost, admitted uses, hash of each file taken). Every vendor that would receive corpus or question text has one row with its retention terms read on the vendor's own page and a local alternative. A plan that uses a resource or sends text checks the row first.
- **D-26: Suitability of public sets.** A public set counts as suitable for retrieval question answering only when: its text is in one of the three languages; its terms allow evaluation use; it has queries with relevance judgements, or questions with an answer key whose supporting text is or can be put in a searchable corpus; it is not only a classification or tagging task. The rules are registered in `11-GATES.md` before any benchmark file is opened. A suitable set enters the public kind of the scorecard; an unsuitable one is auxiliary and decides nothing. Derived probes are labelled derived. Each used set is divided once into public-dev and public-test; nothing from a public-test part is used for training, selection, prompt writing or tuning.

### Experiments and gates

- **D-27: Pre-registration (the D-37 pattern).** The reading rules for every measured step are in `11-GATES.md`, committed and pushed with these plans, before any run exists. A plan only runs its rules. A rule that turns out wrong is changed by a new commit before the affected run, with the reason; never after seeing the result. A failed rule is recorded as failed.
- **D-28: Spend caps.** Every paid activity has a cap in `11-GATES.md`, proposed by the research from measured token counts and approved by the owner in plan 11-01, one line per cap. Each script counts tokens before a paid call and refuses the call that would cross its cap. A cap is raised only by the owner. A step is automatic only when its estimate is under $3.00 and the session can establish its actual cost from files the step itself wrote; every other paid or live step is started by the owner.
- **D-29: TRAIN for the first experiment, DEV for comparisons, TEST once.** Plan 11-03 uses TRAIN groups only. Plan 11-07 reads golden items of the DEV half only. No plan of these waves reads a TEST item's result.
- **D-30: First experiment in memory (plan 11-03).** Candidates: the reference `text-embedding-3-small`, `BAAI/bge-m3`, `Qwen/Qwen3-Embedding`, `voyage-finance-2`, the current general Voyage model, and each further multilingual or finance embedder the research verifies; a lexical leg and a rerank leg as in Legal's G1. Probes are built from TRAIN documents only and are read per language and per directed language pair (question in one language, passage in another: six pairs), from documents with official versions in two languages and from machine-drafted questions. No candidate is preferred for its name. A candidate that needs text sent to a vendor runs only on an admitted egress row.
- **D-31: Baseline is the repository as it is (plan 11-05).** No rule set, no attributes, no cleaning, the default processing profile, the active default embedding profile, under `RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on`, `RAG_PIPELINE=v2`, with the table and quantity switches at their defaults. Each fiscal year's report is its own document; versions of one filing (an amended filing) are versions of one lineage.
- **D-32: Activation only through existing gates.** No plan of these waves activates an embedding profile or a binding, changes a language declaration after 11-04, or calibrates a refusal threshold.
- **D-33: One index state per organisation.** Multi-tenant, three organisations as in Legal: R (reference index, never rebuilt), L (takes every rebuild and all tenant data, later waves), E (empty, the isolation check).

### Golden set (plan 11-06)

- **D-34: Contract unchanged.** Items use the existing `GoldenItem` contract; finance question types, the question language, the document language and the pair are `tags`.
- **D-35: Composition.** Three languages; same-language items for each; cross-lingual items for the six directed pairs; numeric items (a value read from a table, a value computed from two or more values); no-answer items in the kinds Legal uses. The research proposes the counts so that every gated slice has at least 30 items in each half and every refusal kind at least 15; a slice that cannot reach its floor is merged or reported, never gated thin.
- **D-36: Human review.** A reviewer with financial training who reads at least two of the three languages, named by the owner, reviews a stratified sample; items in the third language are reviewed by a second reader or recorded as machine-checked only, which is an owner decision. Approval is recorded only by the reviewer's own input.
- **D-37 is not used in this file**, so that "D-37" keeps meaning the pre-registration decision of Phase 4.2 that D-27 follows.
- **D-38: Freeze.** v1 is frozen with its SHA-256 before plan 11-07 reads it. Item ids are chosen so that the tools' hash split agrees with the document-group split, and the count the tool keeps is checked against the count written before any run (Legal D-50).

### Scorecard (fixed now, planned later)

- **D-39: Two references.** The general default configuration is the repository's shipped defaults plus only what the site needs to run at all, written down and hashed before any run. General production's live configuration is recorded and hashed as the second reference. The finance configuration must be shown better than both to earn `better`.
- **D-40: Real population per language and pair.** The scorecard population is written or labelled by the finance reviewer through the existing review path, from TEST-split groups, frozen with a hash before any arm reads it, and reported per language and per language pair. The target metric is `recall_at_10`; `mrr` is the second reading. The slice design (how many categories `ship_check` gates, given the 0.02 band and no minimum slice size) is settled when the scorecard is planned.
- **D-41: Go-live needs the record.** No finance production project is built before a scorecard record exists; the configuration written into the production deployment is the one the record names.

### Claude's discretion

- Script structure, file names inside the scratch directories, the exact stratification cells when a cell is empty, and the wording of record files.

</decisions>

<deferred>
## Deferred

- The arms: table row serialisation and header repeat, calculation tool and check, quantity tokens (`RAG_LEXICAL_QUANTITY`), section rules for annual reports, the three-language terminology dictionary (translation pairs are stored by Phase 4.1.1 and never expand a query today; whether the dictionary can serve cross-lingual retrieval without a new capability is a research question), query and document translation, embedding and rerank on the site, fine-tuning, the finance system prompt with the "no investment advice" notice.
- The reviewer's real set, the finance scorecard, the owner's settings decision and go-live.
- A Docling sidecar host.
- `myrag-staging`.

</deferred>

<canonical_refs>
## References

- `.planning/proposed/v6.0-domain-sites/` (ROADMAP Phase 11, REQUIREMENTS, DOMAIN-SCORECARD, ENVIRONMENT-TOPOLOGY, `briefs/DOMAIN-BRIEFS.md` Brief 3)
- Template: `phases/10-legal-domain-site/` (CONTEXT, RESEARCH, PATTERNS, GATES, PLAN-INDEX, plans 10-01 to 10-08, `checks/phase10_checks.py`, `configs/`), `.planning/research/legal/`
- Legal's executed record: `eval/reports/phase-10-live/`, `10-01-SUMMARY.md`, `10-01-CHECKPOINT.md`; on `origin/exec/10-04`: `10-04-CHECKPOINT.md`, `eval/reports/phase-10-live/site.md` and `operations.md`
- `11-RESEARCH.md` and `11-PATTERNS.md` in this directory
- `AGENTS.md` section 6; `README_RAG_PIPELINE.md`; `README_DEPLOYMENT_MODES.md`; `.planning/LIVE-RUNBOOK.md`
</canonical_refs>
