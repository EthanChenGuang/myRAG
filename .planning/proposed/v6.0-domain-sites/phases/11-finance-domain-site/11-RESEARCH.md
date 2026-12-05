# Phase 11: Finance Domain Site - Research (technical)

**Researched:** 2026-12-04, on branch `plan/phase-11-finance` (from `main` at `b7742282`); Legal's executed record read on `origin/exec/10-04` at `21ff7237` and on `origin/ops/orchestrator-briefs` at `4c48ce19`
**Domain:** site set-up for a three-language multi-tenant deployment; language, table and number machinery of the repository; in-memory retriever comparison across languages; eval harness slices; cost and size; plan shape for the first waves
**Confidence:** HIGH for what the code does (read with line numbers). MEDIUM for Vercel behaviour (documentation read, no call made). LOW for cost and size figures (derived from Legal's and Medical's numbers).
**Slice:** this file is the technical research. Licences, vendors and public benchmarks are in `11-RESEARCH-RESOURCES.md` (second researcher) and are not repeated here.

Marks: **[VERIFIED: path:lines]** read in this session; **[CITED: source]** stated by a document or an official page; **[ASSUMED]** not confirmed. No call was made to Supabase, Vercel or a paid API. This phase installs no package, so the research-plan seam and the package gate were not run.

<user_constraints>
## User Constraints (from CONTEXT.md)

Copied from `11-CONTEXT.md` as committed on `plan/phase-11-finance` (decisions D-00 to D-41). Text is verbatim; subsection headings are one level lower.

### Phase boundary

This phase stands up the finance site and measures retrieval on a real finance corpus in Chinese, Italian and English, cross-lingual questions included. It is live and evaluation work: it adds no product code, no migration and no default. Its committed outputs are record files with counts, hashes and metric tables under `eval/reports/phase-11-live/` and the plan summaries. Everything with corpus, benchmark or question text stays in git-ignored paths, the session scratchpad and the private `eval-artifacts` bucket of the finance project.

This run plans the first waves: projects and decisions, the licence and egress registers, the corpus, the in-memory retriever comparison, schema and first deployment, the baseline ingest, golden set v1 and the baseline evaluation. Later waves (terminology, table, quantity, calculation, translation, embedding, rerank, fine-tune and prompt arms, the reviewer's real set, the finance scorecard, the owner's settings decision, go-live) are listed in `11-PLAN-INDEX.md` under "Still later" and are planned after the baseline evaluation, as Legal's were.

**Owner decision that starts this phase (2026-12-04, made in the orchestrator session and relayed by the orchestrator):** Phase 11 is planned now, prepared the same way as Legal, so that its first deployment can start as soon as Legal's first deployment is finished. This replaces the roadmap note "planned after Legal's decision record" for planning only. Nothing in this phase is executed before the owner approves the plans.

**Fixed by the roadmap and not reopened:** `zh`, `it`, `en` switchable; a multilingual embedder; query and document translation on for cross-lingual questions in the finance configuration; golden set in three languages with cross-lingual items; public address `rag-fin.laoxiang.app`; projects in the Pro organisation "ChenGuang's Org"; the success criterion is the finance scorecard against the general default (verdict `better`, or `no_gain` with the default configuration).

### Locked Decisions

#### Scope and safety

- **D-00: What this project is.** Finance is a future production site. The finance pre-launch Supabase project with the Vercel project `rag-fin` is finance's pre-launch environment; at go-live a clean production project is built by the Phase 8 checklist and this one becomes finance-staging. Test accounts and experiment data are allowed here and are never copied to production.
- **D-01: Projects and names.** Supabase `myrag-finance` (Pro organisation "ChenGuang's Org", eu-west-1, Micro) and Vercel `rag-fin` (the team that owns `rag-med` and `rag-leg`). They are created only at the owner's word: by the owner, or by a session that holds the connectors when the owner says so in that session; the record states who created them and never claims a click that did not happen (Legal deviation D-01). No session pauses, renames or deletes a project. Production (`ppvywaxrycaxrtrrditl`), the medical project (`fsgaeysipkukqoocgzbx`) and the legal project are never read or written; every plan that calls the Management API first checks that the target reference equals the finance reference recorded by plan 11-01 and differs from all three.
- **D-02: Access route.** The finance database is operated through the Supabase Management API with the proxy-injected token. Every operation is appended to `eval/reports/phase-11-live/operations.md` (time, method, endpoint kind, purpose, HTTP status; the project reference shown as the first 8 hex characters of its SHA-256) and sent to the orchestrator for the ledger. Plans of one wave write their own `operations-11-NN.md`.
- **D-03: No text in git.** Corpus files, converted text, benchmark files, questions, answers, quotes, dictionary files and prompt text are never committed, on any branch. Committed records hold counts, hashes, public filing identifiers where the licence note needs them, and metric tables. Scripts and a manifest without the split column go to `ops/orchestrator-briefs` under `eval-finance/`. Private files live under `eval/golden/private/finance/` (git-ignored), the scratchpad and the bucket.
- **D-04: Domain neutrality.** No plan of this phase edits `src/`, `rag-sidecar/`, `eval/src/`, `eval/config/`, `scripts/`, `tests/`, `config/` or `supabase/`. Rule sets, identifier patterns, attribute schemas and terminology files for the finance tenant are import files kept with the corpus scripts. A need that configuration cannot express goes to the milestone as a domain-neutral capability, through a hand-off note; it is never patched here.
- **D-05: No default changes.** The site's switches are environment values of the `rag-fin` deployment and of the local processes a plan starts. `scripts/init-env.js`, `src/lib/env.ts` and `eval/config/rag-eval-env.json` are not edited.
- **D-06: Three languages.** `RAG_SUPPORTED_LANGUAGES` holds the registry codes for Chinese, Italian and English (the research reads the exact codes from `config/rag/language-packs.json`) on the site and in every local process. `RAG_PRIMARY_LANGUAGE` is an owner decision of plan 11-01; the recommendation is English, because it is the pivot of the translation legs and the largest share of the corpus and the public benchmarks. The Config UI language picker and the answer-language chain stay as the product ships them.
- **D-07: Translation is the finance configuration, not the baseline.** The baseline (plans 11-05 and 11-07) is the repository as it is plus only what the site needs to run at all: the language settings, deployment mode and keys. Query translation (`RAG_QUERY_LAYER=true` with `RAG_QUERY_TRANSLATE=true`), lexical translation and document translation (`RAG_DOC_TRANSLATION=on`, the tenant's target setting, `npm run rag:translate` with its budget) are arms of later waves, measured against that baseline per language pair. The roadmap's "translation on" names the finance configuration that goes to the scorecard; if the arms do not show it better for a pair, the record says so and the owner decides (DOM-05).

#### Lessons from Legal's first deployment (binding for 11-01 and 11-04)

- **D-08: Build rule from the first minute.** When `rag-fin` is created, its Ignored Build Step is set, before the git link is made, to build only `finance-site-release` (exit 1 on that branch, exit 0 on every other), and preview builds from other branches stay off. `rag-leg` collected 30 ERROR builds from pushes to unrelated branches. Plan 11-01 verifies the rule by reading the project; plan 11-04 checks that no deployment exists from another branch.
- **D-09: `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`** is set on the project (Production and Preview) before any build. Every Legal build failed in `npm install` without it.
- **D-10: Keys are new per site and listed per plan.** Provider keys on `rag-med` are Vercel "sensitive" values and cannot be read or copied. The owner creates new keys named for the site (for example an OpenRouter key named `rag-fin`) and pastes them into Vercel. Each plan lists only the variables it really needs, with the page to create each one; no plan asks for all keys up front. Plan 11-01 needs the three Supabase variables only.
- **D-11: `NEXT_PUBLIC_AUTH_ENABLED=true`**, as on `rag-med` and `rag-leg`. `NEXT_PUBLIC_` values are inlined at build time, so they are set before the first build.
- **D-12: Owner steps fit an iPhone.** Each owner step is a link, a named field and a value to paste, or a word to type in a session. A step that needs a desktop (a local review station, a CLI) is marked as such with the reason, and an alternative is given where one exists. A git push that the owner "starts" is made by a continuation session when the owner types the registered word in that session; the record keeps the word and the time.
- **D-13: Deploy the commit the schema came from.** Plan 11-04 records one pair: the commit whose `supabase/` files were applied (schema sha) and the commit pushed to `finance-site-release` (deploy sha). They must be the same commit, or the record lists every `supabase/` path that differs between them and the plan stops. The pair is committed before the push.
- **D-14: Release branch.** `finance-site-release` is the production branch of `rag-fin`. Vercel refuses a production branch name that does not exist, so plan 11-01 lets the session push `finance-site-release` at the then-current `main` as a placeholder, only after the build rule of D-08 is in place and with the rule set to skip every build until plan 11-04; the record says that the branch is a placeholder and no build ran.
- **D-15: Order against Legal.** Finance's first deployment (plan 11-04, the task that pushes the release branch) starts only after Legal's first deployment is recorded as finished. Everything before that task may run while Legal's deployment is still open; the plan index names which plans those are.

#### Corpus (plan 11-02)

- **D-16: Source classes.** Annual reports of listed companies in the three languages (Italian and other EU issuers through ESEF filings, United States 10-K filings through SEC EDGAR, Chinese annual reports), reports of central banks and supervisors (ECB, Banca d'Italia, and the Chinese and United States counterparts the research admits), and public explanatory material on accounting standards. Standards full text (IFRS, OIC, CAS, US GAAP codification) is copyright-sensitive and stays out unless the research finds wording on the standard setter's own page that covers the use. A source is admitted only by D-24.
- **D-17: Licence first.** The download of a source starts only after its licence wording has been read on the source's own page and saved with the date. A wording that forbids reuse or automated access stops that source and is reported. A source with no usable Chinese-language licence leaves the Chinese part to the sources that are admitted; a language left with too little corpus is reported to the owner before the split is written, never filled from an unadmitted source.
- **D-18: Politeness.** Sequential requests, at least 1.0 s apart (slower where the source states a rate), a generic User-Agent unless the source's rules require a declared contact (SEC EDGAR does; that contact is an owner decision and no address is sent without it), 90 s timeout, four retries with backoff, stop on HTTP 429 or a firewall refusal. No registration with an email address without the owner.
- **D-19: Conversion keeps tables.** Sources are converted outside the repository to Markdown that the unified pipeline's in-process plain-text parser reads, with tables kept as tables, so that the table and quantity switches have something to act on. HTML and inline XBRL filings are converted by the corpus scripts. Where a source exists only as PDF, the research decides between a local Docling conversion inside the corpus scripts and leaving the source out; no cloud parser is used and no sidecar host is planned for these waves.
- **D-20: Split by issuer.** The document group is the issuing body (a company with all its years and language versions; a central bank with its report series). Groups are assigned to TRAIN 60%, DEV 20%, TEST 20% (seed 42, stratified by language and document kind) before any question is drafted. A document that has an official version in a second language stays in its group, and the pairing is recorded in the manifest: it is the source of the cross-lingual pairs.
- **D-21: Public-benchmark overlap.** A corpus document that is also a document of a public dev or test part is never assigned to TRAIN. The split step applies this from the public sets' identifier lists (plan 11-08) before the split is written.
- **D-22: Size stop.** If the measured corpus exceeds 20 M tokens the plan stops after the manifest and reports, instead of trimming silently. The research proposes the per-language targets; the three languages should be as balanced as the admitted sources allow, and the measured shares are recorded.

#### Resources and registers (plan 11-08)

- **D-23: Brief 3 resources are candidates.** IFRS Taxonomy, ESEF and US-GAAP XBRL taxonomies, CAS and OIC terminology, IATE finance terms, ECB and Banca d'Italia glossaries; FinQA, TAT-QA, ConvFinQA, FinanceBench, FinEval, CFLUE, CFBenchmark, FinMTEB; voyage-finance-2, BGE-M3, Qwen3-Embedding, rerankers. None is used until its row is admitted.
- **D-24: Admission rule.** A resource is used only when (1) it comes from the body that maintains it or from its authors, (2) its licence or terms were read on that body's own page and the wording is saved with the date, and (3) the wording covers the intended use. Three uses are told apart and each needs cover: `eval`, `train` and `serve`. Unclear terms, or terms confirmed only through a secondary source, mean not used for that use, recorded with the reason.
- **D-25: One register, one egress register.** Every resource has one row (source page, licence wording, date read, language, size, access route, cost, admitted uses, hash of each file taken). Every vendor that would receive corpus or question text has one row with its retention terms read on the vendor's own page and a local alternative. A plan that uses a resource or sends text checks the row first.
- **D-26: Suitability of public sets.** A public set counts as suitable for retrieval question answering only when: its text is in one of the three languages; its terms allow evaluation use; it has queries with relevance judgements, or questions with an answer key whose supporting text is or can be put in a searchable corpus; it is not only a classification or tagging task. The rules are registered in `11-GATES.md` before any benchmark file is opened. A suitable set enters the public kind of the scorecard; an unsuitable one is auxiliary and decides nothing. Derived probes are labelled derived. Each used set is divided once into public-dev and public-test; nothing from a public-test part is used for training, selection, prompt writing or tuning.

#### Experiments and gates

- **D-27: Pre-registration (the D-37 pattern).** The reading rules for every measured step are in `11-GATES.md`, committed and pushed with these plans, before any run exists. A plan only runs its rules. A rule that turns out wrong is changed by a new commit before the affected run, with the reason; never after seeing the result. A failed rule is recorded as failed.
- **D-28: Spend caps.** Every paid activity has a cap in `11-GATES.md`, proposed by the research from measured token counts and approved by the owner in plan 11-01, one line per cap. Each script counts tokens before a paid call and refuses the call that would cross its cap. A cap is raised only by the owner. A step is automatic only when its estimate is under $3.00 and the session can establish its actual cost from files the step itself wrote; every other paid or live step is started by the owner.
- **D-29: TRAIN for the first experiment, DEV for comparisons, TEST once.** Plan 11-03 uses TRAIN groups only. Plan 11-07 reads golden items of the DEV half only. No plan of these waves reads a TEST item's result.
- **D-30: First experiment in memory (plan 11-03).** Candidates: the reference `text-embedding-3-small`, `BAAI/bge-m3`, `Qwen/Qwen3-Embedding`, `voyage-finance-2`, the current general Voyage model, and each further multilingual or finance embedder the research verifies; a lexical leg and a rerank leg as in Legal's G1. Probes are built from TRAIN documents only and are read per language and per directed language pair (question in one language, passage in another: six pairs), from documents with official versions in two languages and from machine-drafted questions. No candidate is preferred for its name. A candidate that needs text sent to a vendor runs only on an admitted egress row.
- **D-31: Baseline is the repository as it is (plan 11-05).** No rule set, no attributes, no cleaning, the default processing profile, the active default embedding profile, under `RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on`, `RAG_PIPELINE=v2`, with the table and quantity switches at their defaults. Each fiscal year's report is its own document; versions of one filing (an amended filing) are versions of one lineage.
- **D-32: Activation only through existing gates.** No plan of these waves activates an embedding profile or a binding, changes a language declaration after 11-04, or calibrates a refusal threshold.
- **D-33: One index state per organisation.** Multi-tenant, three organisations as in Legal: R (reference index, never rebuilt), L (takes every rebuild and all tenant data, later waves), E (empty, the isolation check).

#### Golden set (plan 11-06)

- **D-34: Contract unchanged.** Items use the existing `GoldenItem` contract; finance question types, the question language, the document language and the pair are `tags`.
- **D-35: Composition.** Three languages; same-language items for each; cross-lingual items for the six directed pairs; numeric items (a value read from a table, a value computed from two or more values); no-answer items in the kinds Legal uses. The research proposes the counts so that every gated slice has at least 30 items in each half and every refusal kind at least 15; a slice that cannot reach its floor is merged or reported, never gated thin.
- **D-36: Human review.** A reviewer with financial training who reads at least two of the three languages, named by the owner, reviews a stratified sample; items in the third language are reviewed by a second reader or recorded as machine-checked only, which is an owner decision. Approval is recorded only by the reviewer's own input.
- **D-37 is not used in this file**, so that "D-37" keeps meaning the pre-registration decision of Phase 4.2 that D-27 follows.
- **D-38: Freeze.** v1 is frozen with its SHA-256 before plan 11-07 reads it. Item ids are chosen so that the tools' hash split agrees with the document-group split, and the count the tool keeps is checked against the count written before any run (Legal D-50).

#### Scorecard (fixed now, planned later)

- **D-39: Two references.** The general default configuration is the repository's shipped defaults plus only what the site needs to run at all, written down and hashed before any run. General production's live configuration is recorded and hashed as the second reference. The finance configuration must be shown better than both to earn `better`.
- **D-40: Real population per language and pair.** The scorecard population is written or labelled by the finance reviewer through the existing review path, from TEST-split groups, frozen with a hash before any arm reads it, and reported per language and per language pair. The target metric is `recall_at_10`; `mrr` is the second reading. The slice design (how many categories `ship_check` gates, given the 0.02 band and no minimum slice size) is settled when the scorecard is planned.
- **D-41: Go-live needs the record.** No finance production project is built before a scorecard record exists; the configuration written into the production deployment is the one the record names.

### Claude's Discretion

- Script structure, file names inside the scratch directories, the exact stratification cells when a cell is empty, and the wording of record files.

### Deferred Ideas (OUT OF SCOPE)

- The arms: table row serialisation and header repeat, calculation tool and check, quantity tokens (`RAG_LEXICAL_QUANTITY`), section rules for annual reports, the three-language terminology dictionary (translation pairs are stored by Phase 4.1.1 and never expand a query today; whether the dictionary can serve cross-lingual retrieval without a new capability is a research question), query and document translation, embedding and rerank on the site, fine-tuning, the finance system prompt with the "no investment advice" notice.
- The reviewer's real set, the finance scorecard, the owner's settings decision and go-live.
- A Docling sidecar host.
- `myrag-staging`.
</user_constraints>

## Summary

Finance can copy Legal's first eight plans almost one for one. Six findings change the plan shape.

1. **The Ignored Build Step of D-08 is probably not what stops stray builds.** `vercel.json` in the repository carries `"ignoreCommand": "exit 1"`, and Vercel's documentation says this value overrides the project's Ignored Build Step. The control that works without a repository edit is the project setting that turns preview deployments off, plus the production branch. A second Vercel fact: the first deployment of a new project is always a production deployment, from whatever branch. Plan 11-01 therefore needs an order of steps (R1), not only a rule.
2. **Query translation does not fire on a balanced corpus.** The product translates a question only when its language is at most 20% of the tenant's current documents. With three languages near one third each, `RAG_QUERY_TRANSLATE` is inert for every language. D-22 asks for balance. The corpus plan must record the language shares by document count, and the translation arm needs a registered expectation or a hand-off to Phase 9.
3. **Markdown tables work without Docling.** The in-process chunkers recognise GFM pipe tables. D-19 stands. The conversion scripts must write one header row and a separator row per table, or row serialisation and the table-row index get nothing.
4. **Force `doc_type: financial_report`.** Without a forced type a manifest document resolves to `general`. The `financial_report` profile uses the table-aware chunker, and the seeded profile `voyage-finance-2-1024` is scoped to that doc type. `voyage-finance-2` declares English only.
5. **The golden contract already carries the language pair.** `language` is the question language and `evidence_language` the document language; a cross-lingual item must have `category: cross_lingual`. D-34's "tags" wording needs this correction. `ship_check` then gates 3 language slices, 6 pair slices and each category with a 0.02 band and no minimum size.
6. **Several finance needs are not expressible by configuration**: currency and magnitude units for quantity tokens, single-word terms in the lexical dictionary, cross-lingual query expansion from translation pairs, an Italian interface translation, English stemming, Traditional Chinese folding. They are hand-off candidates for Phase 9.

**Primary recommendation:** plan 11-01 to 11-08 with Legal's numbers and waves; add to 11-01 the build-rule order of R1 and three owner decisions (primary language, corpus balance against the 20% rule, review of third-language items); force `financial_report`; register per-language and per-pair cells in G1 with a $3.00 cap; and write the gaps of R2 and R3 into a hand-off note instead of working around them.


<phase_requirements>
## Phase Requirements

Ids from `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md` (SITE-01 to SITE-12, DOM-01 to DOM-14, ENV-08), instantiated for Finance. Only the first waves are planned now.

| ID | Description (short) | Research support |
|----|---------------------|------------------|
| SITE-01 | Own pre-launch Supabase and Vercel projects | R1 (a), (d); R7 owner actions |
| SITE-02 | Database from the multi-tenant setup file plus trunk migrations, re-applied, closed to client roles | R1 (c): setup file + 155 files + closing 0410 at `b7742282`; catalog checks; D-13 check |
| SITE-03 | Site runs with the domain's language settings and answers a signed-in question | R1 (b); R2 (a), (c); Open Question 4 (refusal text language) |
| SITE-04, SITE-05 | Licensed corpus, reproducible; split before any question | R3 (conversion rules); R2 (d) (language shares); resources file |
| SITE-06 | First comparison in memory inside a cap, rules pushed first | R4 (design, cells, G1 proposal); R6 |
| SITE-07 | Baseline ingest with the repository as it is | R3 (b) (doc type); R6 (cost, size) |
| SITE-08 | Golden set v1, reviewed, frozen | R5 (contract, counts, review sample) |
| SITE-09, SITE-10 | Baseline evaluation, failure report | R5; R6; R7 |
| SITE-11, SITE-12, DOM-01 to DOM-06, DOM-09, DOM-12 | Scorecard, settings decision, go-live | Later waves; R5 gives the slice arithmetic that the scorecard plan needs |
| DOM-07 | No domain string in code; gaps become capabilities | R2 (e), R3 (c): hand-off candidates |
| DOM-08, DOM-10, DOM-11 | Egress and licence registers; resources as arms | Resources file; R4 (which hosts a session reaches) |
| DOM-13 | TRAIN only for fitting | R4 (probes from TRAIN), R5 (splits) |
| DOM-14 | Spend caps | R6 |
| ENV-08 | Public address `rag-fin.laoxiang.app` | R1 (d) |
</phase_requirements>

## Architectural Responsibility Map

The phase adds no product code. "Tier" is where a responsibility lives during the phase.

| Capability | Primary tier | Secondary tier | Rationale |
|------------|--------------|----------------|-----------|
| Which commit and variables the site runs | Vercel project `rag-fin` (production branch `finance-site-release`, project settings, environment values) | Record `eval/reports/phase-11-live/site.md` | `NEXT_PUBLIC_*` values are inlined at build time; the rest is read at run time [VERIFIED: src/lib/env.ts:42, 98] |
| Schema | Finance database, through the Management API | Trunk commit named in the record | D-02, D-13 |
| Languages | Deployment and local process environment (`RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`) | Registry `config/rag/language-packs.json` (read only) | One reader, `getLanguageSettings()` [VERIFIED: src/lib/rag/lang/settings.ts:22-35] |
| Ingest | Local stack in the session (application plus sidecar worker) writing to the finance database | `npm run rag:backfill` manifest | No sidecar host is planned (D-19) |
| Index state | Database, one organisation per state (R, L, E) | — | D-33 |
| First experiment, baseline comparisons | Session memory, scratch scripts | Vendors through the proxy | D-30; no database connection |
| Corpus, questions, vectors | Git-ignored `eval/golden/private/finance/`, scratchpad, private bucket | — | D-03 [VERIFIED: .gitignore:73-74] |
| Rules, caps, records | Git: phase directory and `eval/reports/phase-11-live/` | `ops/orchestrator-briefs` under `eval-finance/` for scripts | D-27, D-03 |

## Standard Stack

Nothing is installed into the repository. Everything below exists at `b7742282`.

| Tool | Location | Purpose in the first waves |
|------|----------|----------------------------|
| `scripts/setup-database.sh --list-migrations multi-tenant` | [VERIFIED: scripts/setup-database.sh:15-46] | The ordered migration list; needs no environment |
| `supabase/multi-tenant-setup.sql` + `supabase/migrations/` | repository | Schema (R1 c) |
| `npm run rag:backfill` | [VERIFIED: package.json:15; src/lib/rag/ingest/backfill/cli.ts:25-29] | Baseline ingest from a manifest; the sample dry run always runs first; exit 2 without `--budget` |
| In-process plain-text parser and Markdown chunkers | [VERIFIED: src/lib/rag/ingest/parsers/plain-text.ts:4-12; src/lib/rag/ingest/chunkers/index.ts:52-66] | Markdown input, tables included (R3) |
| `GoldenItem` contract, `rag_eval.split.assign_split` | [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/golden.py:254-321] | Golden v1 items and ids (R5) |
| Legal's scratch scripts | `eval-legal/` on `ops/orchestrator-briefs` (`exp1.py`, `fetch.py`, `convert.py`, `finalize.py`, `measure.py`, `public_ids.py`) | Templates for `eval-finance/` |
| Legal's check helper | `phases/10-legal-domain-site/checks/phase10_checks.py` (3,275 lines) | Template for `checks/phase11_checks.py` (R8) |

**Environment note:** `node_modules/`, `eval/.venv` and `rag-sidecar/.venv` are absent in this session. An executor runs `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --ignore-scripts`, `uv sync --directory eval` and the sidecar sync before any tool [CITED: .planning/debug/*-SUMMARY.md, the command used by earlier sessions].

## Package Legitimacy Audit

Not applicable: no package enters the repository. Scratch virtual environments of executors follow Legal's supply-chain rule (packages older than 14 days, outside the repository; threat row `T-11-SC-NN` per plan).

## R1. Site set-up facts

### (a) Vercel settings

| Setting | Value to plan | Evidence |
|---|---|---|
| Framework, build, install | `nextjs`, `npm run build`, `npm install` (from the repository file; nothing to set) | [VERIFIED: vercel.json:2-5] |
| Function region and duration | `dub1`, 60 s | [VERIFIED: vercel.json:6-10, 62-64] |
| Node version | 22.x | [VERIFIED: package.json:187-188 `"node": "^22.12.0"`; .nvmrc `22`]; `rag-leg` reads `node version: 22.x` [VERIFIED: eval/reports/phase-10-live/README.md] |
| `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` (Production and Preview) | before any build | Chain: `llamaindex` [VERIFIED: package.json:123] → `@llamaindex/clip`, `@llamaindex/env`, `@llamaindex/huggingface` → `@huggingface/transformers` 3.7.6 → `onnxruntime-node` 1.21.0, which has an install script [VERIFIED: package-lock.json:3229-3236, 4988-4999, 5053-5068, 5112-5124, 18943-18947]. On Vercel that script's CUDA download answered 404 and `npm install` failed for all 30 builds of `rag-leg` [CITED: origin/exec/10-04:eval/reports/phase-10-live/operations.md, row "about 2026-12-04T11:15Z"] |
| `NEXT_PUBLIC_AUTH_ENABLED=true` | before the first build | Sign-in is on only for the literal `true` [VERIFIED: src/components/providers/auth-provider.tsx:21]; the template default is `true` [VERIFIED: scripts/init-env.js:41] |
| Production branch | `finance-site-release` (Settings → Environments → Production → Branch Tracking) | [CITED: vercel.com/docs/git, "Customizing the production branch"]; Vercel refused a branch name that did not exist [CITED: eval/reports/phase-10-live/README.md, deviation D-03] |
| Preview deployments | off: project field `previewDeploymentsDisabled = true` | What stopped the stray builds on `rag-leg` [CITED: origin/exec/10-04 operations.md, row "about 2026-12-04T00:46Z"]. Whether the dashboard has a switch for it was not confirmed [ASSUMED: set through the Vercel API or connector, as Legal's orchestrator did] |
| Ignored Build Step (project setting) | `if [ "$VERCEL_GIT_COMMIT_REF" = "finance-site-release" ]; then exit 1; else exit 0; fi` | Command used on `rag-leg` [CITED: origin/exec/10-04 operations.md]. Semantics: "If the command exits with code `1`, the build continues as normal. If the command exits with code `0`, the build is immediately aborted, and the deployment state is set to `CANCELED`" [CITED: vercel.com/docs/project-configuration/project-settings] |
| Deployment protection | Vercel Authentication on (all except custom domains), as on `rag-leg` | [CITED: eval/reports/phase-10-live/README.md] |

**Three Vercel facts the plan must be built around.**

1. **`vercel.json` overrides the project's Ignored Build Step.** The repository file says `"ignoreCommand": "exit 1"` [VERIFIED: vercel.json:11; the same line is on `origin/legal-site-release` and `origin/ops/orchestrator-briefs`]. Vercel: "This value overrides the Ignored Build Step in Project Settings" [CITED: vercel.com/docs/project-configuration/vercel-json, section `ignoreCommand`]. So for every commit of this repository the effective rule is "always build", whatever the dashboard says. This was not tested by a call. It agrees with Legal's record: the orchestrator set `exit 0` at 00:28Z and still had to set `previewDeploymentsDisabled` at 00:46Z "to stop pushes to other branches from queuing builds", and the 30 stray deployments read ERROR (an ignored build reads CANCELED). **Consequence:** D-08's rule is kept as written and read back, but the plan must not rely on it. Editing `vercel.json` would change every site and is outside this phase.
2. **A skipped build still counts.** "Canceled builds are counted as full deployments … will still count towards your deployment quotas and concurrent build slots" [CITED: vercel.com/docs/project-configuration/project-settings]. `rag-leg` is on a Hobby team [VERIFIED: 10-01-SUMMARY.md]. Turning previews off is better than skipping them.
3. **The first deployment is always production.** "The first deployment of a new project is always a production deployment. This happens even when you … deploy from a branch that is not your production branch", and "a failed, errored, or canceled first deployment still counts" [CITED: vercel.com/docs/deployments/environments, "First deployment"]. This explains Legal's production build from `ops/orchestrator-briefs` at 00:18:50Z. On `rag-fin` any push that reaches Vercel between the git link and the settings becomes a production deployment with the finance variables in scope.

**Order that satisfies D-08, D-09, D-11 and D-14 whichever way fact 1 holds** (plan 11-01):

1. Create `rag-fin` with no git link (Legal's project was created that way).
2. Set the five variables of plan 11-01 (table in b).
3. Set the Ignored Build Step command and `previewDeploymentsDisabled = true`; read both back and save the answer.
4. Push `finance-site-release` at the then-current `main`. No git link exists, so nothing can build. The record says: placeholder, no build possible.
5. The owner links the repository and sets the production branch to `finance-site-release` in one sitting.
6. Read the deployment list: expected 0. A deployment found there is recorded with its branch, state and aliases, and checked for a public alias.
7. No push to `finance-site-release` before plan 11-04. With previews off, pushes to other branches create nothing.

D-14 says the rule is "set to skip every build until plan 11-04"; D-08 says "exit 1 on that branch" from the first minute. Step 4 before step 5 makes both intents true with one rule and no later rule change. If the planner keeps D-14's literal two-stage rule, plan 11-04 must change the rule before its push, and the check of step 6 is still needed (Open Question 1).

### (b) Environment variables, per plan

The embedding route first. The default profile's model `text-embedding-3-small` is served by OpenAI directly unless `RAG_OPENAI_EMBEDDINGS_VIA=openrouter`, in which case the client uses `OPENROUTER_API_KEY` and `https://openrouter.ai/api/v1` [VERIFIED: src/lib/rag/embeddings/openai-client.ts:21-38; default `openai` at src/lib/env.ts:352]. The model id sent is the bare `text-embedding-3-small` on both hosts [VERIFIED: src/lib/rag/embeddings/openai-provider.ts:24-26, 41-49; tests/rag/embeddings/openai-embeddings-via.test.ts:110-118]. Sessions reach `openrouter.ai`, `api.deepinfra.com` and `api.voyageai.com` through the proxy and not `api.openai.com` [CITED: orchestrator brief; eval/reports/phase-10-live/exp1.md provider check]. The local ingest of plan 11-05 therefore embeds through OpenRouter, and the site must use the same host for its query vectors: `RAG_OPENAI_EMBEDDINGS_VIA=openrouter` on both.

`OPENAI_API_KEY` is one of two variables the server calls required: missing, it logs an error in production and throws elsewhere [VERIFIED: src/lib/env.ts:517-531]. No file under `src/` reads `OPENAI_BASE_URL` [VERIFIED: grep]; the OpenAI SDK reads it from the process by itself [ASSUMED], which is how Legal and production route the remaining OpenAI clients (audio, image, video) to OpenRouter with an OpenRouter key in `OPENAI_API_KEY` [CITED: .planning/research/legal/OWNER-STEPS.md Part 2, "an OpenRouter key, as in production"].

The chat model comes from OpenRouter by default [VERIFIED: src/lib/env.ts:438 `NEXT_PUBLIC_AI_PROVIDER … || 'openrouter'`]. There is no admin variable: an admin is a database row that plan 11-04 writes [VERIFIED: no `ADMIN` name in src/lib/env.ts or scripts/init-env.js]. `ENABLE_ORGANIZATIONS` is read by no caller [VERIFIED: grep of `enableOrganizations` finds only src/lib/deployment-mode.ts:68].

| Variable | Value | Needed from | Secret | Where the owner gets it | Build or run time |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | project URL | 11-01 | no | Supabase dashboard → `myrag-finance` → Project Settings → API | build |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key | 11-01 | no (public key) | same page | build |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key | 11-01 | yes (Sensitive; Production and Preview only: Vercel refuses a Sensitive value on Development, Legal deviation D-02) | same page | run |
| `ONNXRUNTIME_NODE_INSTALL_CUDA` | `skip` | 11-01 | no | fixed value | build (install) |
| `NEXT_PUBLIC_AUTH_ENABLED` | `true` | 11-01 | no | fixed value | build |
| `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` | `multi-tenant` | 11-04 | no | fixed value | build |
| `NEXT_PUBLIC_SITE_URL` | `https://rag-fin.laoxiang.app` | 11-04 | no | fixed value | build |
| `RAG_SUPPORTED_LANGUAGES` | `zh,en,it` | 11-04 | no | fixed value (R2 a) | run |
| `RAG_PRIMARY_LANGUAGE` | owner decision of 11-01; recommended `en` | 11-04 | no | — | run |
| `RAG_PIPELINE` | `v2` | 11-04 | no | fixed value | run |
| `RAG_INGEST_PIPELINE` | `unified` | 11-04 | no | fixed value | run |
| `RAG_INGEST_ASYNC` | `on` | 11-04 | no | fixed value | run |
| `RAG_PARSER_ALLOW_CLOUD` | `false` | 11-04 | no | fixed value | run |
| `RAG_BEHAVIOR_MODE` | `strict` | 11-04 | no | fixed value (also the default, src/lib/env.ts:162) | run |
| `RAG_SEMANTIC_CACHE` | `off` | 11-04 | no | fixed value | run |
| `RAG_OPENAI_EMBEDDINGS_VIA` | `openrouter` | 11-04 | no | fixed value | run |
| `OPENROUTER_API_KEY` | a new key named `rag-fin`, with a credit limit | 11-04 | yes | https://openrouter.ai/settings/keys | run |
| `OPENAI_API_KEY` | the same new OpenRouter key | 11-04 | yes | same page | run |
| `OPENAI_BASE_URL` | `https://openrouter.ai/api/v1` | 11-04 | no | fixed value | run |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` (equals the default; optional) | 11-04 | no | fixed value | run |

Not set by plan 11-04, with the reason:

| Variable | Why not |
|---|---|
| `RAG_QUERY_LAYER`, `RAG_QUERY_TRANSLATE`, `RAG_LEXICAL_TRANSLATION`, `RAG_DOC_TRANSLATION` | D-07: translation is not the baseline. Left at their defaults; the translate default `true` is inert while the layer is off [VERIFIED: src/lib/env.ts:299; AGENTS.md section 6, Phase 6]. Legal set three of them explicitly because its site is monolingual; Finance records `translation variables: not set` instead |
| `RAG_EMBEDDING_PROFILES` | Default `off`. Off and on embed new versions with the same active default profile; `on` is needed only by a re-embed, a binding or a rollout [VERIFIED: src/lib/rag/ingest/fingerprint/cli.ts:59; src/lib/rag/config.ts:834-840]. Legal set a value on `rag-leg` that is not in the committed record. Medical's dry run used `off` for the baseline [CITED: ops/orchestrator-briefs:eval-medical/DRY-RUN.md]. Decide once in 11-04 and list it with the site constants (Open Question 5) |
| `VOYAGE_API_KEY`, `DEEPINFRA_API_KEY`, `COHERE_API_KEY` | No reranker and no second embedding profile in the baseline. First needed by a site arm of a later wave |
| `RAG_SIDECAR_URL`, `RAG_SIDECAR_SECRET` | No sidecar host. The worker of plan 11-05 runs in the session's local stack and calls back into the local application; its secret is generated there |
| `RAG_EVAL_ENDPOINT_ENABLED`, `RAG_EVAL_SECRET`, `RAG_EVAL_ALLOWED_SCOPES` | Must be absent; plans 11-03 and 11-07 run in memory |
| `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT`, `RAG_SYSTEM_PROMPT` | Must be absent (Legal rule V-7) |
| `RAG_REGISTRY_TEXTS` | A Phase 5.2 switch. Without it the strict refusal is the English text for every question language (Open Question 4). Corrected 2026-12-04 (gate amendment 1): that holds only while the language variables are unset; on this site the strict refusal follows the question's language without the switch (Pitfall 9) |

Plans 11-05, 11-06 and 11-07 add no variable to `rag-fin`. Plan 11-05 writes the same switch values into a local `env.sh` (commands only, never a key value), plus `RAG_APP_INTERNAL_URL`, a generated `RAG_SIDECAR_SECRET` and `RAG_INGEST_WORKER=on` for the local sidecar, as Legal's plan 10-05 does.

Comparison with `rag-leg` (names only, 24 entries): the three Supabase names; thirteen checkpoint variables (`RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`, `RAG_QUERY_TRANSLATE`, `RAG_LEXICAL_TRANSLATION`, `RAG_DOC_TRANSLATION`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE`, `RAG_PIPELINE`, `RAG_INGEST_PIPELINE`, `RAG_INGEST_ASYNC`, `RAG_PARSER_ALLOW_CLOUD`, `RAG_BEHAVIOR_MODE`, `NEXT_PUBLIC_SITE_URL`, `RAG_SEMANTIC_CACHE`); `NEXT_PUBLIC_AUTH_ENABLED`, `OPENAI_BASE_URL`, `RAG_OPENAI_EMBEDDINGS_VIA`, `OPENAI_EMBEDDING_MODEL`, `RAG_EMBEDDING_PROFILES`, `ONNXRUNTIME_NODE_INSTALL_CUDA`; and the owner's `OPENROUTER_API_KEY` and `OPENAI_API_KEY` [CITED: origin/exec/10-04 operations.md and 10-04-CHECKPOINT.md]. Finance differs by the three translation names (not set) and by the decision on `RAG_EMBEDDING_PROFILES`.

### (c) Schema

**Route used by Legal** [CITED: origin/exec/10-04:eval/reports/phase-10-live/site.md]:

1. Empty check by a read query (schema `public` holds no table).
2. `supabase/multi-tenant-setup.sql`, then every file of `bash scripts/setup-database.sh --list-migrations multi-tenant` that the setup file does not fold, in the listed order, one `POST /v1/projects/<ref>/database/migrations` per file named `<site>_<file stem>`; then a closing run of `0410_security_definer_rpc_grants.sql`.
3. The non-folded files once more through `POST /v1/projects/<ref>/database/query`, then 0410. The setup file is never re-run on an existing database. The query endpoint answers SQL errors with HTTP 400, so 201 means the file ran.
4. SQL read from a detached worktree of the named trunk commit.

**Counts at `b7742282`** [VERIFIED: commands run in this session]:

| | Legal at `035d893d5` | Finance at `b7742282` |
|---|---|---|
| Files in `supabase/migrations/` | — | 254 |
| `--list-migrations multi-tenant` | 233 | 236 |
| Not folded | 152 | 155 |
| First-apply calls (setup + non-folded + closing 0410) | 154 | 157 |
| Re-apply calls (non-folded + 0410) | 153 | 156 |

New since Legal's commit: `0993_review_items_relabel_access_sets.sql`, `1023_source_recheck_access_groups.sql`, `1024_base_invoker_function_grants.sql`; `0410_security_definer_rpc_grants.sql` was modified; no setup file changed [VERIFIED: `git diff --name-status 035d893d5 HEAD -- supabase/`]. The folded set is the pattern `FOLDED_MIGRATION` [VERIFIED: tests/rag-db/schema-equality.test.mts:36]. Plan 11-04 recomputes all counts at its own schema commit and never copies the numbers above.

**Order rules of `AGENTS.md` that matter on a fresh database:**

- List order is enough (a common file before its mode file); the re-run notes for 0932/0936/0938, 0747/1015 and 1012/1013 are already met by number order [CITED: Legal site.md, task 1].
- One addition: re-run 0410 after the 0920 block and after 0940 to 0945 [CITED: AGENTS.md section 6, Phase 4.3 and Phase 5.2]. A closing run of 0410 after each pass covers it, and also covers the changed 0410.
- `vector` stays in schema `public`; 0425 stops with 55000 otherwise [CITED: AGENTS.md section 6, Unified ingestion].

**Catalog checks** (Legal task 2, same list): every `rag_*` function has an empty `search_path`; the functions `anon` or `authenticated` may execute equal `AUTHENTICATED_ALLOW_LIST` of `tests/helpers/security-definer-allow-list.ts`, anon flag included; no table without RLS; `vector` in `public`; buckets `rag-originals` and `eval-artifacts` private; six anon probes refused. Legal's figures (586 functions, 16 exposed, 123 tables) belong to its commit. Migration 1024 changes client grants of base-schema functions, so the expected lists are read from the test helpers at the schema commit, not from Legal's record.

**D-13, checked mechanically.** The record carries `schema commit: <40 hex>` and `deploy commit: <40 hex>`, committed before the push. Checks, all local:

- equal shas, or `git rev-parse <schema>:supabase` equals `git rev-parse <deploy>:supabase` (the tree hash of `supabase/`); otherwise `git diff --name-only <schema> <deploy> -- supabase/` is listed and the plan stops;
- after the push and a fetch, `refs/remotes/origin/finance-site-release` equals the deploy commit;
- the saved Vercel answer for the production deployment names the same commit sha;
- the saved read query on `supabase_migrations.schema_migrations` returns the first-apply count computed at the schema commit, all named `finance_*`.

### (d) Auth settings, DNS, and what fits an iPhone

- Site URL `https://rag-fin.laoxiang.app`; redirect URLs `https://rag-fin.laoxiang.app/**` and the project's `.vercel.app` host `/**` [CITED: .planning/research/legal/OWNER-STEPS.md, step 4]. The application builds its auth redirect from `NEXT_PUBLIC_SITE_URL` [CITED: 10-RESEARCH.md, Finding 4.6].
- These two values can be written by a session: `PATCH /v1/projects/{ref}/config/auth` accepts `site_url` and `uri_allow_list` [CITED: supabase.com/docs/reference/api/v1-update-auth-service-config]. It is a logged write through the route D-02 already allows. Recommendation: a write run of plan 11-04 at the owner's go, which removes one dashboard step. Whether the injected token carries the permission is not known [ASSUMED]; the fallback is the dashboard page.
- Domain: Vercel → `rag-fin` → Settings → Domains → add `rag-fin.laoxiang.app`; then the DNS record Vercel shows, at the DNS provider of `laoxiang.app` [CITED: OWNER-STEPS.md, step 6]. Which provider that is, and whether the zone is on Vercel DNS (then no record is needed), is not in any record [ASSUMED].
- iPhone: every step above is a web page with a field and a value [ASSUMED: the dashboards work in a phone browser]. Steps that need a desktop are listed in R7.

## R2. Languages

### (a) Registry codes and the validator

Codes: **`zh`**, **`en`**, **`it`**, in that registry order [VERIFIED: config/rag/language-packs.json:5, 190, 452]. The normalised value is in registry order, so `RAG_SUPPORTED_LANGUAGES=zh,en,it` [VERIFIED: config/rag/validate-language-settings.cjs:120, 158]. The eval harness pins the same pair, `zh,en,it` with primary `en` [VERIFIED: eval/harness/eval-env.mts:28-29].

`validateLanguageSettings` refuses with reasons and repairs nothing [VERIFIED: config/rag/validate-language-settings.cjs:114-160]:

| Error | Condition |
|---|---|
| `empty_set` | no code |
| `unknown_language` | a code that is not a registry pack |
| `primary_not_in_set` | primary empty or not in the set |
| `incomplete_pack` | a chosen pack lacks segmentation, OCR codes for both parsers, a rewrite-gate lexicon, one of the 42 fixed texts, or its fixtures (lines 80-93). All three packs are complete |
| `embedding_profile_unsupported` | the active embedding profile does not declare a chosen language |
| `reranker_unsupported` | the reranker named by `RAG_RERANKER` does not declare a chosen language |

Warning `groundedness_not_checked` for a pack whose groundedness is `none` (Italian).

Two consequences. First, the declarations: `text-embedding-3-small`, `voyage-4-large`, `Qwen/Qwen3-Embedding-8B`, `BAAI/bge-m3` and the two fine-tune slots declare `zh, en, it`; **`voyage-finance-2` declares `en` only** and `voyage-law-2` `en, zh` [VERIFIED: config/rag/embedding-model-languages.json]. A global profile on `voyage-finance-2` would fail the check on this site; it can only be a doc-type binding (R4). Second, the hosted rerankers declare every pack with golden slices and `local_bm25` every pack with a segmentation, so all three languages pass [VERIFIED: src/lib/rag/rerank/languages.ts:12-18].

More than one code means the site is not monolingual, so the translation switches are live when turned on [VERIFIED: src/lib/rag/config.ts:1542].

What each pack carries [VERIFIED: config/rag/language-packs.json, read by script]:

| | `zh` | `en` | `it` |
|---|---|---|---|
| Segmentation | `intl_segmenter_han_bigrams` | `whitespace` | `whitespace` |
| Stemmer in the pack | none | none | none (Italian stemming is the separate switch `RAG_LEXICAL_STEM_IT`) |
| Folding | accents | accents, `'s` suffix | accents, eleven elision prefixes |
| Lexical stopwords | 28 Han words | list | list |
| Fixed texts | 13 notices, 15 labels, 14 instructions, 7 query-layer texts | same | same |
| Groundedness scorer | `hhem_2_3` | `hhem_2_1_open` | `none` |
| Number format | group `,`, decimal `.`, full-width digits, magnitude words 千, 万, 亿 | group `,` or space, decimal `.`, thousand, million, billion | group `.` or space, decimal `,`, mila, milione, miliardo |
| Effective-date and version patterns, calculation intent terms | yes | yes | yes |

The registry also holds one shared `quantity` block (R3 c).

### (b) Chinese lexical search

- The lexical text is built by the application, not by PostgreSQL: Han runs are cut by `Intl.Segmenter('zh', { granularity: 'word' })`, and every Han run also emits its character bigrams, broken at single-character stopwords [VERIFIED: src/lib/rag/lexical/tokenize.ts:13, 100-112, 190-204]. The same tokenizer serves chunks and queries.
- The base lexical version is 2; the dictionary adds 1, Italian stemming 2, quantity tokens 4 [VERIFIED: src/lib/rag/lexical/tokenize.ts:10; src/lib/rag/config.ts:1255-1257].
- Lexical text is written at ingest; `npm run rag:relex` rebuilds it after an ingestion-side lexical switch. Turning `RAG_LEXICAL_SEARCH` on later is query-side and needs no rebuild [CITED: AGENTS.md section 6; 10-RESEARCH.md Finding 4.3].
- The runtime must segment Chinese: `icuSegmentsChinese()` checks it [VERIFIED: src/lib/rag/lexical/icu-check.ts:1-9]. In this session Node 22.23.5 with ICU 78.3 cuts the check phrase as expected [VERIFIED: run].

Known gaps for a finance corpus:

| Gap | Evidence | Effect |
|---|---|---|
| Simplified and Traditional characters are not folded | `src/lib/rag/lang/script.ts:1-18` only classifies a text as `hans`, `hant` or `ambiguous`; nothing under `src/lib/rag/lexical/` converts [VERIFIED: grep] | A Simplified question does not match a Traditional report lexically. Hong Kong filings are often Traditional [ASSUMED]. The corpus plan records the script of each Chinese document and prefers Simplified sources, or reports the share |
| No English stemming | every pack's `stemmer` is null; only Italian has a stemming switch | "dividend" and "dividends" are different lexical tokens |
| Table chunks may get language `und` | each chunk gets its own detected language [VERIFIED: src/lib/rag/ingest/stages/enrich.ts:21-36]; a chunk of numbers has little text | The ingestion trace carries `und_count`; plan 11-05 records the share per language (record only) |

### (c) "Switchable" in the product today

Two different things carry the word.

1. **Retrieval languages.** `RAG_SUPPORTED_LANGUAGES` and `RAG_PRIMARY_LANGUAGE`, read once per process. The Config UI Languages panel and `POST /api/config/languages` live in the local configuration server [VERIFIED: scripts/config-server.js:3896-3935]. That server is not deployed: `.vercelignore` drops `scripts/` [VERIFIED: .vercelignore:1-6] and the site answers 404 for `/config` and `/config-ui/*` [VERIFIED: vercel.json:53-60]. The in-app `POST /api/config` writes `.env.local` in the working directory [VERIFIED: src/app/api/config/route.ts:18-20], which a Vercel function cannot keep. **On a deployed site the languages change only by editing the Vercel variables and redeploying.** `RAG_SUPPORTED_LANGUAGES` is ingestion-side with mechanism `reparse` [VERIFIED: config/rag/settings-classification.json], so a change after the ingest alters the ingestion fingerprint of every document. D-32 already forbids a change after 11-04.
2. **Interface language.** The interface ships 18 translations, among them `zh` and `en`, and **no Italian** [VERIFIED: src/translations/index.ts:20]. The answer language does not depend on it: it is the question's detected language among the enabled ones, then the previous turn, then the interface language if it is an enabled retrieval language, then the primary [VERIFIED: src/lib/rag/lang/answer-language.ts:34-44]. An Italian interface is a product gap (hand-off candidate), not something this phase can add.

Config gate: `RAG_CONFIG_GATE` guards the env writers of the configuration server and of the application, and `POST /api/config/languages` [CITED: AGENTS.md section 6, Phase 5.3]. It does not see an edit made in the Vercel dashboard. It stays `off` (default) in these waves.

### (d) Translation, end to end

| Switch | Default | What it does | Evidence |
|---|---|---|---|
| `RAG_QUERY_LAYER` | `false` | Master switch of the query layer under v2 | [CITED: AGENTS.md section 6, Phase 6] |
| `RAG_QUERY_TRANSLATE` | `true`, inert while the layer is off | The layer translates the standalone question into target languages and adds `translated` variants; the original is always searched too | [VERIFIED: src/lib/env.ts:299; src/lib/rag/query/run-layer.ts:360-365, 883-884] |
| XLG-01 share rule | fixed in code | Translate only when the question's language is **at most 20%** of the tenant's current, ready documents with a known language; targets are the top two other languages **above 20%**. Shares are counted in documents, not tokens, cached ten minutes per tenant | [VERIFIED: src/lib/rag/query/kb-languages.ts:18-19, 82-90; src/lib/rag/query/rewrite-gate.ts:52, 291-298; supabase/migrations/0601_tenant_language_shares.sql:21-34] |
| `RAG_LEXICAL_TRANSLATION` | `false` | Enables the Phase 4 `translate` stage. Outside the query layer its translator is the "none" translator, which returns nothing; no production code registers another | [VERIFIED: src/lib/rag/config.ts:1244; src/lib/rag/query/translate.ts:23-36; src/lib/rag/v2/stages/query.ts:398-415] |
| `RAG_DOC_TRANSLATION` | `off` | Deployment switch; with the tenant's own target setting (`/api/rag/admin/translation-settings`) chunks are translated into the targets and the translations are embedded with the active profile. Targets must be supported languages. Ingestion-side, mechanism `retranslate` | [VERIFIED: src/lib/rag/ingest/translate/settings.ts:10-15; config/rag/settings-classification.json; CITED: AGENTS.md section 6, Phase 3.2] |
| `npm run rag:translate` | — | `--tenant <key> [--dry-run] [--budget <USD>] [--resume] [--language <code>]`; the dry run prints chunks, input and output tokens and a list-price estimate per target and stops (exit 2) without `--budget`; `--reembed --budget` writes vectors for existing translations | [VERIFIED: src/lib/rag/ingest/translate/cli.ts:17-23, 86-96] |
| `RAG_DOC_TRANSLATION_MODEL` | empty: `RAG_QUERY_LLM_MODEL` (`openai/gpt-4.1-nano`) | The translation model | [VERIFIED: src/lib/env.ts:295, 380] |
| `RAG_TRANSLATION_GLOSSARY` | `false` | The tenant's translation pairs become required target terms of query and document translation | [VERIFIED: src/lib/env.ts:309; src/lib/rag/query/glossary.ts:8-15] |
| `RAG_REFUSAL_FLOOR_TRANSLATED` | `false` | The refusal floor may be judged on a translated variant's own dense similarity; needs v2, the layer and translate on; not recommended for voice | [VERIFIED: src/lib/env.ts:188; src/lib/rag/v2/stages/search.ts:596-618; CITED: AGENTS.md section 6, Phase 6.2] |
| Answer language | — | Question language (confident detection among the enabled languages), previous turn, interface language, primary. With `RAG_REGISTRY_TEXTS=true` the fixed texts follow it | [VERIFIED: src/lib/rag/lang/answer-language.ts:34-44] |

**What the 20% rule means for Finance.** With documents split near one third per language, no language is at or below 20%, so query translation never fires, for any pair. With a skewed tenant (say `en` 60%, `it` 25%, `zh` 15% of documents) only Chinese questions are translated, into English and Italian. The four pairs whose question language is above 20% get no query translation at all; for them only document translation and the embedder's own alignment act. This is a property of the tenant's index, so it holds per organisation (R, L). The plan must:

- record in `corpus.md` the language shares by document count as well as by tokens (D-22 asks for shares);
- register in `11-GATES.md`, before the translation arm, which pairs the arm can move at the measured shares, and read the others as `not exercised`;
- put "a deployment-level or tenant-level rule for when to translate" on the hand-off list.

**Cost model of document translation** (later wave, for the cap proposal then). Input is the tenant's chunk text once per target language; output is about the same size. For 20 M tokens and one target: 20 M input and about 20 M output tokens of the translation model, then about 20 M tokens of embedding ($0.40 at the default profile). Two targets double it. Stored rows and vectors grow by one translation per chunk and target, so the database projection of R6 must be redone before that arm. Prices of `openai/gpt-4.1-nano` were not read [ASSUMED: about $10 per target at $0.10 and $0.40 per million tokens]; the dry run prints the binding estimate.

**The untranslated baseline, for a Chinese question over English documents.** Under D-31 (`RAG_PIPELINE=v2`, every sub-switch at its default): the question is embedded once, as written, with `text-embedding-3-small`; the dense search has no language filter unless a request passes one [VERIFIED: supabase/migrations/0936_identifier_document_filter.sql:288, the predicate applies only when `p_languages` is not null]; there is no lexical leg, no translated variant and no reranker. So the English chunk is found only if the embedder places the Chinese question near it. The refusal stage applies the embedding profile's similarity floor, or the legacy 0.65 without a calibration [CITED: AGENTS.md section 14]. Cross-lingual similarities are usually lower than same-language ones, so false refusals on answerable cross-lingual items are the expected baseline failure [ASSUMED]; plan 11-07 should report the dense similarity of the gold chunk per pair next to recall. With a lexical leg on (a later arm), a Chinese query shares almost no tokens with English text, so the leg adds numbers and Latin names only.

### (e) Can the terminology store serve cross-lingual retrieval?

Three paths read the store; they treat translation pairs differently.

| Path | Translation pairs | Evidence |
|---|---|---|
| Query-time expansion (`RAG_TERMINOLOGY`, `RAG_TERMINOLOGY_DENSE`) | skipped | [VERIFIED: src/lib/rag/terminology/matcher.ts:192] |
| Lexical dictionary (`RAG_LEXICAL_DICTIONARY`, after `rag:relex`) | **used**: "Translation pairs join as ordinary terms". A pair's source-language variants and its target-language canonical emit one shared token (the canonical), in chunk text and in the query | [VERIFIED: src/lib/rag/lexical/resolve-options.ts:46-71, 84-95] |
| Translation glossary (`RAG_TRANSLATION_GLOSSARY`) | used as required terms of a translation | [VERIFIED: src/lib/rag/query/glossary.ts:8-15] |

A translation entry is a row of kind `translation` whose variants are in `language` and whose canonical is in `target_language` [VERIFIED: supabase/migrations/0980_term_translation_target.sql:2-6]. So a dictionary of Chinese-to-English and Italian-to-English pairs with the same English canonical bridges all three languages on the lexical leg, without a new capability. Its limits:

- A form takes part only if it "qualifies": at least two Han characters, or a Latin form with a space or an apostrophe [VERIFIED: src/lib/rag/lexical/resolve-options.ts:49-52]. Single-word Latin terms (`EBITDA`, `ricavi`, `revenue`) are left out, on both sides.
- It acts on the lexical leg only, so it needs `RAG_LEXICAL_SEARCH=true`, a relex of organisation L (lexical version 3) and a relex after every dictionary change.
- It does nothing for the dense leg and nothing for the refusal floor.

**Capability gaps this leaves (hand-off candidates for Phase 9, none built here):**

1. Cross-lingual query expansion from translation pairs: a lexical list in the document language, as the `term:0` list does inside one language.
2. Single-word Latin terms in the lexical dictionary (Legal already asks for initialism tokens; this is the wider form).
3. A configurable translate rule instead of the fixed 20% share (deployment or tenant level).
4. Tenant-defined quantity units (R3 c).
5. English stemming as a switch, as Italian has.
6. Simplified and Traditional folding in the Chinese lexical text.
7. An Italian interface translation.

## R3. Tables and numbers

### (a) Markdown tables in the in-process path

Yes. Markdown tables are recognised without Docling.

- The plain-text parser takes `.md`, `.markdown`, `.txt` and `.csv` and returns the text as Markdown with no parser chunks; a CSV is turned into a pipe table first [VERIFIED: src/lib/rag/ingest/parsers/plain-text.ts:4-12, 59-67, 75-88].
- Docling's own chunks are used only when the parse result has chunks; a plain-text parse has none, so the Markdown chunkers always run [VERIFIED: src/lib/rag/ingest/chunkers/index.ts:109-126].
- `splitTableBlocks` finds a GFM table as a row with a pipe followed by a separator row (`| --- |`) and the rows after it; a run of lines that start with a pipe and have no separator is a table **without a header** [VERIFIED: src/lib/rag/ingest/chunkers/markdown-tables.ts:17-23, 30-77].
- The `table_aware` chunker keeps a table whole when it fits and otherwise cuts it by rows, starting each piece with the header when header repeat is on; a chunk made only of table segments gets `chunk_kind: table` [VERIFIED: src/lib/rag/ingest/chunkers/table-aware.ts:15-40, 61, 77]. The `markdown_sections` chunker also marks a chunk made only of table rows as `table` [VERIFIED: src/lib/rag/ingest/chunkers/markdown-sections.ts:264].
- `RAG_TABLE_HEADER_REPEAT=always` (the default) forces header repeat for every profile and carries the previous header onto a header-less continuation table before any chunker cuts [VERIFIED: src/lib/rag/ingest/routing/effective-settings.ts:52-58; src/lib/rag/ingest/chunkers/index.ts:97-99, 128-136].
- `RAG_TABLE_ROW_SERIALIZATION=true` adds one `column=value` line per data row to the lexical text, **only for a table with a header row** and only for chunks of kind `table` [VERIFIED: src/lib/rag/ingest/text/table-rows.ts:49-54, 89].
- The relex table candidates are the chunks with `chunk_kind = 'table'` [VERIFIED: supabase/migrations/0815_relex_table_candidates.sql:43]; `RAG_TABLE_LOOKUP` writes `rag_table_rows` at ingest and through `npm run rag:table-rows` for documents already stored [VERIFIED: src/lib/rag/ingest/write-indexers.ts:21, 69-80; CITED: AGENTS.md section 6, Phase 4.2].

**What this means for D-19.** Conversion to Markdown is enough; no Docling and no sidecar host. The conversion scripts carry the burden. Rules for plan 11-02:

| Rule | Why |
|---|---|
| Every table is a GFM pipe table with exactly one header row and one separator row | A table without a separator has no header: no row lines, nothing useful to repeat |
| Multi-row headers and spanned cells of financial statements are flattened into one header row (parent and child label joined) | The chunker knows one header row |
| A cell holds no line break and no unescaped pipe | Rows are split at unescaped pipes; line breaks end a row |
| The unit or scale line of a statement ("in thousands of euro", "单位：千元") is kept as text directly above its table, and where the source gives it per column it goes into the header cell | A value without its scale is a wrong number; the header travels with every chunk of the table |
| Numbers keep the source's notation | The number format is per language pack; a rewrite would hide what the product does |
| The script counts, per file, tables found by the product's own rule and tables without a header, and the manifest records both | A conversion that silently yields header-less tables is caught before the ingest. The count can be made by a scratch copy of the two regular expressions of `markdown-tables.ts`, or by calling the repository function from a scratch script; nothing is edited |

Options where a source exists only as PDF (the choice D-19 leaves to research):

| Option | For | Against |
|---|---|---|
| A. Leave PDF-only sources out of these waves | No new tool; conversion quality stays under the scripts' control; HTML, iXBRL and ESEF sources already carry tagged tables | Fewer Chinese sources if the admitted Chinese filings are PDF only |
| B. Local Docling inside the corpus scripts | Keeps tables of PDF reports | About 4 GB of memory and long CPU time per the sidecar's own sizing [CITED: AGENTS.md section 16]; table quality on Chinese reports unmeasured; a second conversion path to validate |
| C. Text extraction without table structure | Cheap | Loses the tables, so the table arms would measure nothing on those documents |

**Recommendation: A, with B as a registered fallback only for a language that A leaves under its corpus target.** If B is used, the manifest marks each file's conversion route, and every table reading in later waves is shown per route.

### (b) Doc type and processing profile

- A manifest row may name `doc_type`. Without it the type is resolved as: picked, Nango folder default, Nango connection default, source default, tenant default, then **`general`** [VERIFIED: src/lib/rag/ingest/profiles/resolve-doc-type.ts:301, 328-372]. An `auto` default runs rule-based detection; the model-based detector runs only when its switch is on.
- `general@1`: `markdown_sections`, 512 tokens, overlap 64, minimum 32, `repeat_table_header: false`, extractors `dates`, `urls`.
- `financial_report@1`: **`table_aware`**, 512 tokens, overlap 64, minimum 32, `repeat_table_header: true`, extractors `dates`, `financial`; Docling table mode `accurate` (not used for Markdown input) [VERIFIED: config/rag/processing-profiles.json].
- The seeded embedding profile `voyage-finance-2-1024` is scoped to the doc types `financial_report` and `invoice_receipt` [VERIFIED: supabase/multi-tenant-setup.sql:17806].

D-31 says "the default processing profile". Legal's baseline was "the default profile of the forced doc type" (`contract_legal`). **Recommendation: every finance manifest row carries `doc_type: financial_report`**, so the baseline is the default profile of the forced type, as in Legal and in SITE-07's wording. Reasons: the table-aware chunker is the product's own answer for such documents; a later binding to `voyage-finance-2-1024` can only apply to this doc type; and one type for the whole corpus keeps the baseline one arm. A rechunk under `general` can be a later arm if the owner wants the comparison. The planner should state the choice as a reading of D-31 for the owner (Open Question 2).

### (c) Prerequisites of the number switches (for the "Still later" list)

| Switch | Side | Needs first | Finance note |
|---|---|---|---|
| `RAG_TABLE_HEADER_REPEAT` | ingestion (`rechunk`) | Default `always`; nothing | Already acting in the baseline |
| `RAG_TABLE_ROW_SERIALIZATION` | ingestion (`rechunk`) | Chunks of kind `table` with header rows; a rebuild of lexical text | Changes lexical text only, never chunk content |
| `RAG_TABLE_LOOKUP` | both (`reindex_tables`) | Migrations 0852 and 0861 (in the 155); `npm run rag:table-rows` for stored documents; v2 | — |
| `RAG_LEXICAL_QUANTITY` | both (`relex`) | `npm run rag:relex` (lexical versions 6 to 9); the refusal recalibration of `AGENTS.md` cannot be applied per site | **Units are a fixed registry list of physical and data units plus `%`. No currency symbol or code, no "mln" or "bn", and `bps` there means bits per second** [VERIFIED: config/rag/language-packs.json, `quantity.unit_symbols`]. Tenant unit aliases can only map a word to a symbol already in that list [VERIFIED: src/lib/rag/lexical/resolve-options.ts:100-125]. So for money amounts the switch adds number companions and percentages only. Hand-off candidate 4 |
| `RAG_CALC_TOOL`, `RAG_CALC_CHECK` | query | Migration 0950 (in the 155) before either is on; a knowledge-base turn with a quantity question; limits in `config/rag/calc-limits.json` | Golden items of category `multi_step_calc` need the `calc` block (R5) |
| `RAG_LEXICAL_STEM_IT` | ingestion (`relex`) | relex; Italian only | — |
| `RAG_LEXICAL_DICTIONARY` | ingestion (`relex`) | Terminology imported; relex; `--stale-dictionary` after changes | R2 (e) |

## R4. Embedding candidates and the first experiment

### Profiles on trunk

| Profile id | Model | Dimensions, storage | Seeded as | Scope | Declared languages | List price per 1 M tokens |
|---|---|---|---|---|---|---|
| `openai-3-small-1536` | `text-embedding-3-small` | 1536, `legacy_column` | `active` | global | zh, en, it | $0.02 |
| `voyage-4-large-1024` | `voyage-4-large` | 1024, `halfvec` | `available` | global | zh, en, it | $0.12 |
| `qwen3-8b-1024` | `Qwen/Qwen3-Embedding-8B` | 1024, `halfvec` | `available` | global | zh, en, it | $0.01 |
| `bge-m3-1024` | `BAAI/bge-m3` | 1024, `halfvec`, dense only | `available` (migration 0811, not folded) | global | zh, en, it | $0.01 |
| `voyage-finance-2-1024` | `voyage-finance-2` | 1024, `halfvec` | `available` | doc types `financial_report`, `invoice_receipt` | **en** | $0.12 |
| `voyage-law-2-1024` | `voyage-law-2` | 1024, `halfvec` | `available` | doc type `contract_legal` | en, zh | $0.12 |
| `ft-a-1024`, `ft-b-1024` | `unbound` | 1024, `halfvec` | `available`, never searched while `RAG_FINETUNE=off` | slots | zh, en, it | operator's endpoint |

[VERIFIED: supabase/multi-tenant-setup.sql:2911, 2916, 2922, 17805-17806, 22191; src/lib/rag/embeddings/catalog.ts (prices, read on 2026-11-24 and 2026-11-26 by the catalog); src/lib/rag/embeddings/types.ts:50-59; config/rag/embedding-model-languages.json; CITED: AGENTS.md section 6, Phase 3.2.1 for `bge-m3-1024`]. Other dimension variants may be seeded; the plan reads the list with `npm run rag:embedding` at run time.

Hosted routes in the product: OpenAI or OpenRouter for the default model (R1 b); `api.voyageai.com` with `VOYAGE_API_KEY`; `api.deepinfra.com` with `DEEPINFRA_API_KEY` for Qwen and BGE-M3 (BGE-M3 also through OpenRouter after a route check, or the sidecar) [VERIFIED: src/lib/rag/embeddings/catalog.ts:61-67; CITED: AGENTS.md section 6, Phase 3.2.1]. A model outside this catalog cannot be served by configuration; it is compared in memory only [CITED: DOMAIN-SCORECARD.md section 5].

### How plan 10-03 ran

`eval-legal/exp1.py` on `ops/orchestrator-briefs` (547 lines, no helper modules), subcommands `subset | count | providers | questions --budget 0.20 | arms --cap 1.00` [VERIFIED: `git show origin/ops/orchestrator-briefs:eval-legal/exp1.py`, lines 1-140]:

- `subset`: TRAIN groups only (asserted), seeded draw per tier, at most 6,000 chunks, a plain splitter at Markdown headings with windows of at most 400 `cl100k_base` tokens.
- `count`: local token counts per model (the models' own tokenizers), written into the price file as estimate lines before any paid call.
- `providers`: one small request per model through the proxy; the request carries a placeholder `Authorization` header and the proxy injects the key. Hosts: `https://openrouter.ai/api/v1/embeddings` and `/chat/completions`, `https://api.deepinfra.com/v1/openai/embeddings`, `https://api.voyageai.com/v1/embeddings`.
- `questions`: one generation call per passage (`openai/gpt-4.1-mini`, temperature 0.3, prompt under 1,500 tokens, at most 220 output tokens) returning a question, a short answer and a quote; a question whose quote is not found verbatim in its passage is dropped.
- `arms`: cosine over unit-normalised vectors; BM25 (k1 1.2, b 0.75) over stemmed words; RRF with k 60 over the top 100 of two arms; AUROC from the top score of answerable against no-answer questions; paired bootstrap, 10,000 resamples, seed 20261128, the same resamples for every arm. Before each call the script reserves the local count times 1.02 plus 8 tokens against the cap.

Measured [VERIFIED: eval/reports/phase-10-live/exp1.md; prices-10-03.md; 10-03-SUMMARY.md]:

| | Legal value |
|---|---|
| Subset | 96 groups, 5,950 chunks, 1,923,769 `cl100k` tokens |
| Questions | 150 generated; 27 dropped for a quote not copied, 3 too short, 5 by the 30-item spot check; 85 answerable and 30 no-answer kept (`underpowered` against the floor of 100) |
| Question step | estimate $0.14, actual $0.05 (67,178 input and 16,301 output tokens) |
| Arm step | estimate $0.56, actual $0.56; tokens billed per model between 1.51 M (`bge-m3`) and 2.07 M (`voyage-law-2`) for the same text |
| Per vendor | OpenRouter $0.05; OpenAI behind OpenRouter $0.04; DeepInfra $0.04; Voyage $0.49 at list price |
| Total | $0.61 of $1.00 |
| Time | the question step started 01:48Z and the arm step 01:55Z; no duration is recorded |
| Reading | reference Recall@10 0.941; `bge-m3` and `voyage-4-large` shown better (+0.047); a local Italian encoder shown worse; most arms "no difference shown" near the ceiling |

Lessons that carry over:

1. **43% of the answerable questions were lost** (120 asked, 85 kept, the floor missed). Ask for a surplus sized from that rate.
2. **The private corpus was gone in the next container** and had to be rebuilt from the scripts and checked against the manifest hashes. The scripts must be deterministic and on `ops/orchestrator-briefs` before the plan closes; `exp1.py` was pushed only afterwards, on request.
3. **Price lines must have the exact form the helper reads** (nothing after the value).
4. A provider billed 10 output tokens for `max_tokens: 1`; estimates take the larger figure.
5. Questions written from one passage share its words; the reference sat near the ceiling. Cross-lingual cells do not have this problem, which is one more reason to read them.

### Extending the design to three languages

**Cells.** A cell is (question language → passage language).

| Kind | Cells | Count |
|---|---|---|
| Same language | zh→zh, en→en, it→it | 3 |
| Cross-lingual, directed | zh→en, zh→it, en→zh, en→it, it→zh, it→en | 6 |
| No-answer | by question language | 3 |

**How a cross-lingual question is made.** The model gets one TRAIN passage in language B and writes the question in language A, with a short answer and a quote copied from the passage. No parallel document is needed, so all six pairs can be filled. Checks before a question counts: the quote is found verbatim in the passage; the question's script and stop-word profile fit language A (a scratch check against the registry's stop-word lists, read only); the gold group is TRAIN and carries no never-TRAIN mark.

**Parallel-document probe (derived, reported only).** Where the manifest pairs two official language versions of one document (D-20), a question is written in language A from version A, version A's chunks are masked at scoring, and a hit is a chunk of version B in the top k. It is document-level, has no chunk gold, exists only for the pairs the corpus has (Italian and Chinese pairs with English are likely; Italian with Chinese is unlikely [ASSUMED]), and is labelled derived (D-26). It decides nothing.

**Cell sizes and what an interval can show.** Legal's rule of thumb, written in advance, was that about 120 answerable questions show differences of about 8 points of Recall@10 and no less. Scaling by the square root of the count [ASSUMED: same per-item variance]:

| Set read | Answerable questions | Smallest difference likely to read "shown" |
|---|---|---|
| One cell | 50 | about 12 points |
| One cell | 60 | about 11 points |
| One question language (its same-language cell and its two pairs) | 180 | about 6.5 points |
| All cross-lingual cells | 360 | about 4.6 points |
| All cells | 540 | about 3.8 points |

Therefore the pooled sets carry the reading and a single cell describes. With nine cells and several arms, a few cells will read "shown better" or "shown worse" by chance (each 95% interval errs one time in twenty); the rules must say that a cell reading alone selects and drops nothing.

**Proposed sizes.** Ask for 100 questions per cell (900) and 40 no-answer questions per question language (120). At Legal's loss rate about 57 per cell remain. Floor: 50 answerable per cell and 25 no-answer per language; a cell below its floor is recorded `underpowered: <cell>` and the experiment still runs. Subset: at most 6,000 chunks, 2,000 per passage language, TRAIN groups only.

**Lexical leg.** BM25 over tokens made as the product's base lexical version makes them, as far as a scratch script can: Han character bigrams for Chinese, lower-cased accent-folded words for English and Italian, no stemming. One labelled variant with Snowball stemming for Italian and English. Expectation written in advance: on cross-lingual cells BM25 matches numbers and names only and is expected near zero.

**Rerank leg (D-30).** Legal's G1 had no rerank leg; its rerankers were exp3 of plan 10-07. For Finance one reranker pass can sit in G1 under the cap: each hosted reranker the egress register admits, on the top 50 of the RRF of BM25 and the reference dense arm, one call per question (the top-25 reading is a subset of the same scores). It runs last, so the cap cuts it first.

### Proposed G1 rules for Finance (for `11-GATES.md`)

| Rule | Criterion |
|------|-----------|
| G1-1 inputs | Questions come only from TRAIN groups without a never-TRAIN mark; the script asserts it per question and aborts otherwise. Nine cells. After the checks each cell has at least 50 answerable questions and each question language at least 25 no-answer questions; a cell below its floor is recorded `underpowered: <cell>` and the experiment still runs. No question is added after a result exists |
| G1-2 spend | Total paid spend at most $3.00, counted before each call; the call that would cross the cap is refused and its arm is `not run (cap)`. Order: questions, the reference, the other dense arms by rising estimate, the rerank leg last |
| G1-3 no database | The script opens no database connection and calls no Supabase endpoint |
| G1-4 reading | For each arm: doc@1, doc@10, unit@10, Recall@10, Recall@50, no-answer AUROC per question language; paired Recall@10 and doc@1 differences against `text-embedding-3-small` with intervals on: all cells, the same-language cells together, the cross-lingual cells together, each question language, each cell. Each is stated as shown better, shown worse or no difference shown. Seed 20261128, 10,000 resamples, the same resamples for every arm |
| G1-5 uneven arm | An arm shown worse on any question-language set is marked `uneven: <language>`. A reading, not a drop |
| G1-6 what G1 may decide | (a) An arm shown worse on all cells together **and** on the cross-lingual cells together is `dropped` from the dense comparison of plan 11-07. (b) `voyage-finance-2` goes on to a later binding comparison unless it is shown worse on the en→en cell; it is never proposed as a global profile, because it declares English only. (c) Nothing else is selected or dropped; a single cell reading never decides |
| G1-7 lexical and fusion | BM25 (base tokens), BM25 with stemming (labelled), and RRF of BM25 with each dense arm: same table. Cross-lingual BM25 near zero is the expected reading |
| G1-8 rerank leg | Each admitted hosted reranker on the registered pool: paired Recall@10 and MRR differences against the pool order on the three pooled sets; `not run (cap)` or `not run (owner decision)` are valid readings |
| G1-9 parallel probe | Document-level doc@1 and doc@10 per available pair, labelled derived, reported only |

Expectation to write in advance: with about 55 questions in a cell, differences under about 11 points read "no difference shown" in that cell; that outcome is valid.

## R5. Eval harness with three languages

### How an item carries language

- `language` is the question's language; `evidence_language` is the document's [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/golden.py:258, 263].
- A cross-lingual item **must** have `category: cross_lingual` and an `evidence_language` different from `language`; in every other category `evidence_language` must be absent or equal to `language` [VERIFIED: golden.py:375-381].
- So the pair is not a tag. The tools derive it: `language_pair_key` gives `zh->en`, the report has `by_language_pair`, and the paired tools make a slice `pair:zh->en` for each cross-lingual item [VERIFIED: eval/src/rag_eval/metrics.py:92-97, 616-618; eval/src/rag_eval/paired.py:115-123].
- Consequence for D-34: question type goes in `tags`; question language, document language and pair go in the fields. A cross-lingual table question is `category: cross_lingual` with the tag `table_value`; it cannot be `category: table`.
- Other contract rules that touch Finance: `multi_step_calc` needs a `calc` block (`expected_value`, optional `unit`, `tolerance`, `paraphrase_group`) and no other category may carry one [VERIFIED: golden.py:222-229, 398-399]; `table_split` needs `table_answer` (lines 384-385); `pair_of` is allowed only on the two cache categories (golden.py, `_check_pair`), so a paraphrase link must be a tag. Legal's design text names `pair_of` for paraphrases; do not copy that.
- Item id pattern `^[a-z0-9][a-z0-9._-]{2,63}$`; splits `dev` and `test` only; the tools keep an item only when a hash of its id agrees with its split, so ids are salted at the freeze as in Legal's G3-7 [CITED: 10-RESEARCH.md Finding 2.4].

### Native review rule

An item with `native_review.origin` `machine_translated` or `llm_drafted` and a Chinese or Italian side (question or evidence) counts in gated means only when `native_review.status` is `approved`; an item without `native_review` counts [VERIFIED: eval/src/rag_eval/native_review.py:9-10, 17-35]. For Finance every item except en→en has such a side. Two honest settings, as in Legal: (a) set the field on all items, so gated means hold only the reviewer's approved items plus en→en; or (b) leave it unset, carry the review marker in the id, and show the reviewed subset as an item group. Legal's rule G3-7 uses the id marker. Recommendation: (b) for golden v1, stated in the record, because v1 selects and never gives the verdict.

### Pinned languages, slices, judge

- The harness pins `RAG_SUPPORTED_LANGUAGES=zh,en,it` and `RAG_PRIMARY_LANGUAGE=en` for its own fixture runs [VERIFIED: eval/harness/eval-env.mts:28-29; eval/config/rag-eval-env.json:150, 215]. The finance site with primary `en` equals that pin and the relayed languages of reference (b).
- The profile comparison reports every slice, with `cross_lingual` per question and document language pair [CITED: AGENTS.md section 6, Phase 3.2.1; the harness file was not read line by line].
- Judge calibration has **zero cells, for every language** [VERIFIED: eval/config/judge-calibration.json]. A cell needs 100 human labels per language (seed 50), accuracy at least 0.8 and kappa at least 0.6 [VERIFIED: eval/config/quality-gates.json, `judge`]. Judge numbers are report-only in all three languages.
- Groundedness scorers: Chinese and English have one, Italian has none (R2 a).

### `ship_check` and a 3-language, 6-pair design

For every slice `overall`, `language:<code>`, `category:<name>` and `pair:<a>-><b>`, and each of nine metrics, the mean paired difference must not fall beyond the floor 0.02; there is no minimum slice size and no way to leave a slice out [VERIFIED: eval/src/rag_eval/ship_check.py:136-147; eval/config/noise.json]. One lost item moves a slice of n items by 1/n:

| Slice size | Effect of one net lost item | Verdict |
|---|---|---|
| 25 | 0.040 | fails |
| 30 | 0.033 | fails |
| 50 | 0.020 | at the edge (the test is strict, so it holds) |
| 51 | 0.0196 | holds |

A real verdict set for Finance has at least 1 + 3 + 6 slices plus one per category. To survive one lost item per slice, each of the six pairs needs 51 or more gated items, and so does the no-answer category. Because promotion labels only about 70% of what a reviewer writes as `dev`, the reviewer would write about 1.5 times that: roughly 460 cross-lingual items alone. That is the D-40 design problem. Ways through, for the later scorecard plan, none decided here:

| Option | Cost |
|---|---|
| Write 51 or more per pair | Reviewer hours far above Legal's 160 items |
| Put the verdict's cross-lingual items into fewer pairs (those the site's customers use) and report the others outside `ship_check` | The verdict says nothing about the unlisted pairs |
| Wait for the Phase 9 request "a minimum slice size in `ship_check`" (already on Medical's and Legal's lists) | The scorecard waits for Phase 9 |
| Register a wider per-site noise file before the run | Departs from the shared rule; owner decision |

Nothing in the first waves depends on this choice. Golden v1 is machine-drafted, so it never passes `ship_check` (`not_real_population`).

### Proposed golden v1 composition (D-35)

Half of every row is DEV and half TEST. "Per half" is the number each tool slice gets.

| Type (tag) | Category | Per language or pair | Total | Per half |
|---|---|---|---|---|
| `fact_lookup` (a fact from narrative text) | `general` | 30 per language | 90 | 45 |
| `table_value` (a value read from a table) | `table` | 60 per language | 180 | 90, and 30 per language |
| `computed_value` (a value computed from two or more values) | `multi_step_calc` with `calc` | 30 per language | 90 | 45 |
| cross-lingual, half `fact_lookup` and half `table_value` by tag | `cross_lingual` | 72 per pair, six pairs | 432 | 216, and 36 per pair |
| no-answer, four kinds | `no_answer` | 40 per kind, question languages in equal parts | 160 | 80, and 20 per kind |
| **Total** | | | **952** | 476 |

Checks against the floors: every category slice has at least 45 per half; every pair 36; every question-language slice more than 140; every refusal kind 20; the no-answer share is 16.8%, above the 0.15 minimum of `eval/config/quality-gates.json` [CITED: .planning/research/legal/GOLDEN-SET.md section 4]. Pairs are set at 36, not 30, so that a pair survives the loss of a few items at the freeze. The draft carries a 20% surplus (about 1,140 drafts), trimmed at the freeze by a seeded choice that reads no result. A slice that still misses its floor is recorded and reported, never padded (D-35).

Refusal kinds, as Legal's four, in finance terms: (1) an issuer or report that is not in the corpus; (2) near miss: an issuer in the corpus, asked for a line item, segment or year its reports do not state; (3) wrong time: a period before the issuer's first report in the corpus, or a restatement that never happened; (4) out of domain. Kinds 2 and 3 are the dangerous ones.

Numeric items need two script-side rules: the quote must contain the value in the source's own notation, and for `computed_value` the script computes `calc.expected_value` itself, in decimal arithmetic, from the quoted operands. A model's own arithmetic is never the gold.

**Review sample (D-36).** Proposed minimum 300 items: every `computed_value` item (90), every refusal item of kinds 2 and 3 (80), 12 per pair (72), 5 per language and half for `fact_lookup` (30) and for `table_value` (30). A reviewer who reads two of the three languages can read the items whose two sides are both in those languages: for Italian and English about 175 of the 300. The rest (same-language Chinese items and the four pairs with a Chinese side) go to a second reader or are recorded `machine-checked only`; that is the owner decision D-36 names, and it must be answered before the pack is made.

**Corpus arithmetic the golden set depends on.** Annual reports are long. At roughly 150,000 tokens per report [ASSUMED: order of magnitude; plan 11-02 measures], 20 M tokens hold about 130 reports, about 44 per language. With the issuer as the group and 60/20/20, that is some 8 or 9 groups per language in DEV and in TEST if most groups hold one report, and far fewer if groups hold several years. About 160 items per language and half then come from 8 issuers. The plan for 11-02 should state a minimum number of groups per language in DEV and in TEST (proposal: 8) next to the token target, and report a language that cannot reach it before the split is written.

## R6. Cost and size

Prices used: `text-embedding-3-small` $0.02, `bge-m3` $0.01, `Qwen3-Embedding-8B` $0.01, Voyage embedding models $0.12 per 1 M tokens [VERIFIED: src/lib/rag/embeddings/catalog.ts; eval/reports/phase-10-live/prices-10-03.md, read on vendor pages 2026-12-04]; `openai/gpt-4.1-mini` through OpenRouter $0.40 input and $1.60 output per 1 M tokens [VERIFIED: prices-10-03.md]; Voyage reranking $0.05 per 1 M tokens [CITED: 10-RESEARCH.md Finding 2.8]. Every plan re-reads its prices into its own price file before its first paid step.

### In-memory experiment (plan 11-03)

| Part | Arithmetic | Upper bound | Expected |
|---|---|---|---|
| Questions | 1,020 calls × (1,500 input × $0.40 + 220 output × $1.60) per 1 M | $0.97 | about $0.36 (Legal: $0.05 for 150) |
| Dense arms | 2.1 M tokens per model: reference $0.04, `bge-m3` $0.02, Qwen $0.02, `voyage-finance-2` $0.25, `voyage-4-large` $0.25; up to two further models from the resources file at up to $0.05 per 1 M | $0.80 | about $0.60 |
| Rerank leg | about 560 kept questions × 50 passages × 330 tokens = 9.2 M tokens at $0.05 | $0.46 per reranker | same |
| **Total** | one reranker | **$2.23** | about $1.40 |

Cap proposal $3.00. Three automatic steps (questions; dense arms; rerank), each under $3.00 and each with a usage line per call taken from the provider's response, as `exp1.py` writes them.

### Baseline ingest (plan 11-05)

- Embedding: at most 20 M corpus tokens (D-22). Overlap of 64 in 512 and the section path in the embedded text add about 15%, so about 23 M billed tokens: **about $0.46**.
- Estimate committed before the step, by Legal's rule: 1.15 × the bytes of the Markdown files at the embedding price, bytes counted as tokens. Italian and English run near 4 bytes per token and Chinese near 2.5 [ASSUMED], so 20 M tokens are at most about 90 MB: **upper bound $1.60 to $2.10**, the same range as Legal's G2-2.
- No model call besides embedding: the enrich stage detects languages and builds lexical text locally, and the `financial` extractor is local code [VERIFIED: src/lib/rag/ingest/stages/enrich.ts:1-36; src/lib/rag/ingest/extractors/financial.ts]. Doc-type detection is not used when `doc_type` is forced.
- The backfill's sample dry run writes ledger rows and needs the running application and worker [CITED: ops/orchestrator-briefs:eval-medical/DRY-RUN.md section 2]; it is part of the step, not a free preview.

Cap proposal $3.00. Automatic when the committed estimate is under $3.00; the actual is the registered upper bound from stored chunk bytes, as in Legal.

**Isolation probes.** Legal's ten probes go through the chat route, which reports no usage, so its step is owner-started with a provider report. For Finance the same proof can come from the local eval route called with the organisation of R and of E (retrieval only; status `ok` with hits in R, `empty` and not `error` in E), whose cost is bounded by the question bytes. That keeps the step automatic and off the owner's desk (D-12). The chat-route wording of G2-5 would then be restated in `11-GATES.md` before the run.

### Database size on Micro

Legal's method [VERIFIED: eval/reports/phase-10-live/corpus.md, "Database size"; it rests on Medical's dry run]: 14.5 KB per `vector(1536)` row with its index share, 1.37 KB plus 3.3 times the content per chunk row, 45 MB fixed, plus 20% update bloat, about ±25%. Legal projected 44,000 chunks and 0.87 GB (1.05 GB with bloat) for 15.66 M tokens. **No measured ingest exists yet**: Legal's plan 10-05 had not run when this was written. Plan 11-05 reads Legal's record first if it exists by then.

| | Finance projection [ASSUMED inputs] |
|---|---|
| Chunks (`financial_report@1`, 512 tokens, overlap 64; tables cut by rows) | 55,000 to 75,000 for 20 M tokens |
| Baseline in R | 1.2 to 1.6 GB; 1.4 to 1.9 GB with bloat |
| Each further 1024-dimension `halfvec` profile | 0.35 to 0.5 GB |
| A second full index (organisation L, later) | the baseline again |
| Document translations (later) | one more text row and vector per chunk and target language |
| Included disk | 8 GB [CITED: ENVIRONMENT-TOPOLOGY.md section 5] |

The baseline fits. R plus L plus two extra profiles plus translations into two targets would come near the 8 GB disk; the plan that adds L or translations must project again from plan 11-05's measured size. Micro has little memory for an HNSW index of this size with `m=64`; ingest duration is unknown and is a record line of plan 11-05.

### Golden drafting (plan 11-06)

Legal: 690 drafts at about $0.0165 and 60 second-model reads at $0.012, about $12 under a $15 cap [CITED: 10-PLAN-INDEX.md, step OS-06-1]. Finance: about 1,140 drafts; cross-lingual and table passages are longer, taken as +20% [ASSUMED]: 1,140 × $0.020 = $22.80; spot check of 95 items $1.15; one redraft of a failed type about $3. **Estimate about $27; cap proposal $30.00.** Owner-started (above $3.00).

### Baseline evaluation (plan 11-07)

In memory, on DEV items, as Legal's plan 10-07:

- Arm 0 uses the stored vectors exported from R; its only paid part is the question embeddings (under $0.01).
- Dense candidates (exp2). Embedding the whole corpus again costs $0.25 per cheap model and $3.00 per Voyage model at 25 M tokens. A cheaper honest index: every chunk of the DEV groups plus a seeded sample of the other groups, at most 12 M tokens in total, the reference re-scored on the same index. Then: two cheap models $0.24, two Voyage models $2.88, up to two more $0.30 to $1.20. **Cap proposal $5.00.**
- Rerankers (exp3). About 400 answerable DEV items × 50 passages × 400 tokens = 8 M tokens per token-priced reranker ($0.40); a per-search-priced reranker about $0.80 [ASSUMED]. Three rerankers about $2. **Cap proposal $5.00** (Legal: $10).

Owner-started as one step, as in Legal.

### Proposed spend caps (D-28), one line per cap

| Cap id | Amount | Plan | Covers |
|---|---|---|---|
| `exp1` | $3.00 | 11-03 | question generation, dense arms, rerank leg of the first experiment |
| `baseline-ingest` | $3.00 | 11-05 | embedding of the baseline ingest into R and the isolation probes |
| `golden-draft` | $30.00 | 11-06 | drafting, machine spot check, redrafts |
| `exp2` | $5.00 | 11-07 | dense candidates on the DEV index |
| `exp3` | $5.00 | 11-07 | rerankers on the fused pool |
| **Total, first waves** | **$46.00** | | Legal's first waves: $32.00 |

No cap line: 11-01, 11-02 (free public downloads), 11-08, the deployment and the smoke question of 11-04 (under $0.01, as Legal).

### Step kinds (D-28)

| Step | Plan | Kind | Estimate | Source of the actual cost |
|---|---|---|---|---|
| Questions | 11-03 | automatic | up to $0.97 | usage line per call from the response |
| Dense arms | 11-03 | automatic | up to $0.80 | same |
| Rerank leg | 11-03 | automatic | up to $0.46 per reranker | same |
| First deployment | 11-04 | owner-started: the owner types the registered word, the session pushes | no metered spend | none |
| Smoke question | 11-04 | owner-started: the owner asks on the site | under $0.01 | none |
| Sample dry run and backfill into R | 11-05 | automatic if the committed estimate is under $3.00 | $1.60 to $2.10 upper bound | computed from stored chunk bytes |
| Isolation probes | 11-05 | automatic if run through the local eval route; owner-started if run through chat | under $0.01 | question bytes |
| Golden draft | 11-06 | owner-started (typed word) | about $27 | usage line per call |
| exp2 and exp3 | 11-07 | owner-started (typed word) | up to $10 | usage line per call |

"Owner-started" in Finance means the D-12 form: the session prepares, commits the estimate, runs the preflight and stops; the owner types the registered word in that session; the session runs the step and records the word and the time. A step whose cost only a provider's report can state needs the owner to save that report, which is awkward on a phone; the table above avoids every such step.

## R7. Proposed plan list for the first waves

| Plan | Wave | Depends on | Autonomous | Legal analogue | Content |
|---|---|---|---|---|---|
| 11-01 | 1 | owner approval of the plan set | no | 10-01 | Projects created at the owner's word; decisions recorded; access check (the token lists the finance project and not production; target check against the production, medical and legal references); the build-rule order of R1 (a); five variables; placeholder branch; git link and production branch by the owner; read-back |
| 11-08 | 1 | none | yes | 10-08 | Licence register, egress register, suitability rules and public identifier lists (content from the resources file) |
| 11-02 | 2 | 11-01, 11-08 | yes | 10-02 | Licence record and access probe; selection and download; conversion with the table rules of R3; personal-data screen; split by issuer with the overlap rule and the language pairing; measurement (tokens and documents per language, script of Chinese files, tables with and without header); scripts and the public manifest to `eval-finance/` |
| 11-04 | 2 | 11-01 | no | 10-04 | Schema (setup file, non-folded migrations, closing 0410, re-apply); catalog checks, buckets; variables of R1 (b), the D-13 pair committed, the owner's word, push, deployment READY; public address; auth URLs; owner sign-up; organisations R, L, E, operator account, smoke |
| 11-03 | 3 | 11-02, 11-08 | yes | 10-03 | Readiness and script; subset and questions; arms and rules G1 |
| 11-05 | 3 | 11-02, 11-04 | yes if the isolation probes use the eval route; else no | 10-05 | Manifests with `doc_type: financial_report`, price file, local stack; sample dry run and backfill into R; rules G2, measurements, backup to the bucket |
| 11-06 | 3 | 11-02, 11-04 | no | 10-06 | Draft with surplus and machine checks; human review; salted ids, two half files, freeze; rules G3 |
| 11-07 | 4 | 11-03, 11-05, 11-06 | no | 10-07 | Export of R; arm 0, lexical arm, exp2, exp3 on DEV items; readings per language and pair; failure report with finance causes; owner checkpoint on the later waves and on the Phase 9 hand-off |

Target check detail for D-01: the legal project's plain reference is not in the repository, only the first 8 hex characters of its SHA-256, `aa0159ea` [VERIFIED: eval/reports/phase-10-live/README.md]. The check for "differs from the legal reference" can compare hashes and needs no plain value.

**What may run before Legal's first deployment is recorded as finished (D-15):**

| Plan or task | Before? | Why |
|---|---|---|
| 11-01, 11-08, 11-02, 11-03 | yes, all of them | They touch only the finance projects, public sources and the proxy |
| 11-04 task 1 (schema) and task 2 (catalog, buckets) | yes | Writes to the finance database only |
| 11-04 task 3, up to the saved preflight | yes | Variables, the pair record, the estimate; nothing is pushed |
| 11-04 task 3 from the push on; task 4 | **no** | The first deployment is the push of the release branch |
| 11-05, 11-06, 11-07 | no in Legal's dependency shape | They wait for 11-04 to close. 11-06's draft needs only the corpus and its cap; if the planner wants it earlier, that is a dependency change to argue in the plan index, not a silent one |

Legal's deployment was READY at 2026-12-04T11:19Z; its public address, auth URLs, sign-up, organisations and smoke were still open at the last record read [VERIFIED: origin/exec/10-04 site.md and 10-04-CHECKPOINT.md].

**Owner actions of the first waves:**

| # | Action | Plan | Fits an iPhone |
|---|---|---|---|
| 1 | Say the word that lets a session create `myrag-finance` and `rag-fin`, or create them (adds about $10 a month, ENVIRONMENT-TOPOLOGY section 5) | 11-01 | yes |
| 2 | Answer the decisions of 11-01 in one reply (list below) | 11-01 | yes |
| 3 | Only if the access check fails: issue a token that covers the finance project and save it as the network secret | 11-01 | yes, two web forms [ASSUMED] |
| 4 | Paste the service role key into `rag-fin` as a Sensitive variable (the two public values can be set by the session) | 11-01 | yes |
| 5 | Link the repository and set the production branch, in one sitting | 11-01 | yes |
| 6 | Create an OpenRouter key named `rag-fin` with a limit; paste it as `OPENROUTER_API_KEY` and `OPENAI_API_KEY` | 11-04 | yes |
| 7 | Type the registered word for the deployment | 11-04 | yes |
| 8 | Add the domain in Vercel and the DNS record at the DNS provider | 11-04 | yes if the provider has a web page [ASSUMED] |
| 9 | Auth URLs: give the go for the session's write, or set them in the dashboard | 11-04 | yes |
| 10 | Sign up on the site; reply with the first three characters of the address | 11-04 | yes |
| 11 | Give the go for the operator account; ask the smoke question; confirm the admin pages | 11-04 | yes |
| 12 | Type the word for the golden draft | 11-06 | yes |
| 13 | Name the reviewer and pass the review pack on; the reviewer returns marks | 11-06 | forwarding yes; the review itself needs a computer (a file of about 300 items) |
| 14 | Type the word for exp2 and exp3 | 11-07 | yes |
| 15 | Read the failure report and decide the later waves | 11-07 | yes |

Decisions plan 11-01 should ask, beyond Legal's set: primary language (recommended `en`); the caps of R6, one line each; the contact SEC EDGAR requires (D-18); the reviewer and the third-language rule (D-36); whether the corpus aims at balance by documents although query translation then never fires (R2 d); `doc_type: financial_report` as the reading of D-31 (R3 b); `RAG_EMBEDDING_PROFILES` for the baseline; PDF-only sources (option A or B of R3 a); whether the build-rule order of R1 (a) replaces D-14's two-stage wording.

**Still later (planned after 11-07, as Legal's were):**

| Later plan | Needs | Notes from this research |
|---|---|---|
| Site route tracer and query-side ladder on R (v2 dense, lexical, BM25, reranker) | 11-05, 11-06 | Reference (b) values: v2, lexical, Voyage reranker, `en,zh,it`, context tagging, injection check `drop` |
| Organisation L (second ingest) | storage projection | Every rebuild and all tenant data go to L |
| Terminology: three-language dictionary (translation pairs), import, lexical dictionary arm, expansion arms | L; licence rows | R2 (e): the lexical dictionary bridges languages for multi-word and Han terms only |
| Tables: row serialisation, table lookup | L; `rag:table-rows`; rechunk | R3 (a), (c) |
| Quantity tokens | L; relex | R3 (c): percentages and bare numbers only until units can be tenant data |
| Calculation tool and check | 0950 applied; answer-level runs | Needs `multi_step_calc` items; answers cost about $0.03 each |
| Query translation and translated refusal floor | query layer on; shares per tenant | R2 (d): inert for a language above 20% of documents |
| Document translation | tenant targets; `rag:translate` dry run, budget | Doubles or triples stored text and vectors |
| Embedding on the site: global profile re-embed, `voyage-finance-2` binding | G1 and exp2 readings; real items for binding evidence | The binding gate accepts `human` and `production` items only [CITED: 10-RESEARCH.md Pitfall 6] |
| Reranker on the site | egress rows; keys on the deployment | Hosted rerankers declare all three languages |
| Section rules for annual reports, attributes (issuer, year, currency, standard) | Phase 3.3 imports | Tenant data kept with the corpus scripts |
| Fine-tuning | consent, TRAIN bundle, GPU | The pipeline's cross-language share is a Phase 9 request already |
| Finance system prompt with the "no investment advice" notice | reviewer reads it | A fixed notice outside model text does not exist [CITED: 10-RESEARCH.md Finding 5] |
| The reviewer's real set | **a desktop**: the review panel is part of the local configuration interface and is not served by the deployed site | Legal decision 43; no phone route without a product change |
| Scorecard registration, reads, verdict, settings decision, go-live | everything above | R5: six pair slices and the 0.02 band |

## R8. Validation architecture and pitfalls

`workflow.nyquist_validation` is `true` [VERIFIED: .planning/config.json]. The phase writes no product code, so its "tests" are checks on records, hashes, tracked paths and saved answers. Each check runs without a model, a database or a deployment; a task that needs remote state ends its action with the fetch and its verify reads the saved file.

### Test framework

| Property | Value |
|----------|-------|
| Framework | A read-only check helper, `checks/phase11_checks.py`, called as `python3 -I <helper> <command>`; plus `git` and `sha256sum` |
| Config file | none; the checks are the `<verify>` commands of each plan |
| Quick run command | the task's own `<automated>` line |
| Full suite command | every plan's `<automated>` lines in wave order |

### Commands the first eight plans need

Carried from `phase10_checks.py` (the commands plans 10-01 to 10-08 call) [VERIFIED: grep of the eight plan files]:

| Command | Used by | Checks |
|---|---|---|
| `stop-answers` | all | no open stop line; decision 46 answered; `--ended <plan>` branch |
| `decisions` | 01, 02, 03, 04, 05, 06, 07 | an answer exists and has the needed value; `open` fails |
| `pushed` | 02, 03, 05, 06, 07, 08 | gates, checks and registration files committed, unchanged and on the remote-tracking branch |
| `register`, `public-ids`, `overlap`, `tiers`, `sha` | 02, 08 | register verdicts; list sizes; never-TRAIN marks recomputed; counts per stratum; file hash against a record line |
| `preflight`, `auto-step`, `owner-started`, `spend`, `egress` | 03 to 07 | the step's registration, cap approval, egress rows, estimate; who started it; spend recomputed from usage lines |
| `exp1-subset` | 03 | subset and question groups are TRAIN and unmarked |
| `sql`, `sql-expect`, `owner-go` | 04, 05 | registered read queries; saved request and response; write runs after the owner's go |
| `atleast`, `jsonl`, `nofn`, `items` | 05, 06, 07 | a count beside an independent expected count, never zero |
| `isolation` | 05 | the probe table of G2-5 with its positive control |
| `golden-review`, `golden-freeze`, `miss-causes` | 06, 07 | reviewer marks against the checked draft; ids, halves and counts; failure causes recomputed |

New for Finance:

| Command | Plan | Checks |
|---|---|---|
| `target` | all that call the Management API | the finance reference equals the recorded one and its hash differs from the three forbidden references |
| `vercel-state` | 01, 04 | from saved connector answers: Ignored Build Step text, previews off, production branch, variable names against the plan's list, no deployment from another branch |
| `schema-pair` | 04 | D-13: equal commits or equal `supabase/` tree hashes; the remote-tracking release branch equals the deploy commit; the saved deployment answer names it; the applied-file count equals the count computed at the schema commit |
| `env-names` | 04 | names-only read: every needed name present, every forbidden name absent |
| `lang-shares` | 02 | tokens and documents per language from the manifest; each language against its floor; which languages are at or below 20% of documents |
| `md-tables` | 02 | per file: tables found by the product's rule and tables without a header, recomputed from the Markdown |
| `pairing` | 02 | paired language versions sit in one group and one split |
| `exp1-cells` | 03 | per cell: asked, kept, floor, `underpowered` lines; question language and passage language of every kept question |
| `golden-cells` | 06 | per category, pair, language, kind and half: counts against the registered table; `cross_lingual` items have `evidence_language`; `multi_step_calc` items have `calc` whose value the helper recomputes |
| `doc-type` | 05 | every manifest row carries the registered doc type; the saved read query shows the stored documents with it |

### Phase requirements → check map

| Req | Behaviour | Check | Exists? |
|-----|-----------|-------|---------|
| SITE-01 | projects exist, access is narrow, build rule in place | `target`, `vercel-state`, record lines | new helper |
| SITE-02 | schema equals setup plus trunk migrations, closed | `sql-expect` on saved catalog answers, `schema-pair` | new helper |
| SITE-03, ENV-08 | site answers a signed-in question; address and auth URLs | `env-names`, `owner-started`, record line of the smoke text | new helper |
| SITE-04, SITE-05 | licensed, reproducible corpus; split first | `register`, `sha`, `overlap`, `pairing`, `lang-shares`, `md-tables` | new helper |
| SITE-06 | first experiment inside its cap, rules pushed first | `pushed`, `auto-step`, `spend`, `exp1-cells` | new helper |
| SITE-07 | baseline ingest as the repository is | `doc-type`, `spend`, `sql-expect`, `isolation` | new helper |
| SITE-08 | golden v1 frozen | `golden-cells`, `golden-review`, `golden-freeze` | new helper |
| SITE-09, SITE-10 | baseline evaluation and failure report | `items`, `miss-causes`, `spend` | new helper |
| DOM-08, DOM-10 | registers | `register`, `egress` | new helper |
| DOM-14 | caps | `preflight`, `spend` | new helper |

### Sampling rate

- **Per task commit:** the task's `<automated>` line, the tracked-file check (`git ls-files eval/golden/private` empty) and the product-path check.
- **Per wave:** every record-line check of the wave and `pushed`.
- **Phase gate:** not reached in these waves.

### Wave 0 gaps

- [ ] `checks/phase11_checks.py`: does not exist. It is a planning artefact, committed with the plans, read-only, edited by no plan.
- [ ] `11-GATES.md` with G1 to G5 and the V rules, restated for Finance (cells, caps, the D-12 form of an owner-started step).
- [ ] `11-OWNER-STEPS.md` with one link, field and value per step.
- [ ] `eval-finance/` scripts on `ops/orchestrator-briefs`: none exist.

### Rules the planner must follow from the start

Legal needed eleven check iterations. Iteration 2 found 10 blockers and iteration 4 found 4; most had one of the causes below [VERIFIED: 10-PLAN-CHECK-V2-ITER2-ISSUES.md; 10-PLAN-CHECK-V2-ITER4-ISSUES.md; 10-PLANNING-V2-REPORT.md].

1. **A verify must be able to fail.** No pattern such as `N of \1`, which passes on `0 of 0`; no count without an independent expected count; no zero line over an empty input (C-6, A-6, D-2, B-1).
2. **Nothing a session writes about itself proves anything.** Counts and readings are recomputed by the helper from saved files (B-2, B-6, E-3).
3. **An unanswered owner decision is a wait.** `decision N: open` must fail the consumer's check; no session picks an option (A-1, F4-1). Each cap is checked by its own line.
4. **Every stop has a registered outcome**: a wait, a not-run reading with a path forward, or a phase outcome line. A registered reading must be able to pass its own verify (E-1, E4-1, D4-21, C4-26).
5. **One starter per paid step, said the same everywhere**: task title, task type, wording, record line, verify command, the plan's `autonomous` flag, the plan index table and the owner-steps file (C4-21, D4-1, A4-2). Write each task whole; do not convert a task by replacing phrases.
6. **An automatic step needs a cost the session can establish itself.** If only a provider's report can state it, the step is owner-started (A4-1). Usage lines carry their `step`; the task writes its `actual` line (A4-3, B4-2).
7. **$3.00 or more is never automatic**, and no step is made smaller to fit (A4-4, D4-24).
8. **Registration is proven on the remote**, not by a local diff: the gates, the check helper and any arm file are committed and on the remote-tracking branch before the run (E-5, C-5, A-8).
9. **Egress before text.** Every step that sends text reads the vendor's register row and the owner's answer first, and an arm on a row that is not allowed is `not run (owner decision)` (A-3, D-5). The preflight lists only the rows the step uses (C4-27).
10. **A positive control beside every "nothing found".** Empty retrieval in E counts only when the same probes hit in R and E's status is `empty`, not `error` (A-5, D-3).
11. **Name the route for every human step and check it exists in the deployed product.** The review panel is not on the site (C-3). For Finance: the Config UI is not on the site either (R2 c).
12. **No fetch in a verify**; a task's action ends with the fetch (D4-27).
13. **Same-wave plans share no file**, pushes to shared branches follow fetch, rebase, retry (F-2, F4-5), and one provider report is never counted toward two caps (F4-4).
14. **Every command carries its own environment**, including `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`; a local process is started with `npx next dev` in a checkout without any `.env*` file, never with `npm run dev`, which writes a template file that sets both context variables [CITED: 10-GATES.md rule V-7].
15. **At most three tasks per plan** unless the objective states why four are one chain (Legal's 10-02, 10-04 and 10-07 did).
16. **`<fails_when>` describes exactly the commands of its `<automated>`** (C4-29).
17. **A plan that creates state says what it cleans up after the owner ends it** (the local stack and probe members of 11-05; revision 8 of Legal).

## Common Pitfalls

### Pitfall 1: trusting the dashboard build rule
**What goes wrong:** pushes to other branches build `rag-fin` with the finance keys in scope, or the first stray push becomes the production deployment.
**Why:** `vercel.json` carries `ignoreCommand: exit 1`; the first deployment is always production.
**Avoid:** the order of R1 (a); previews off; read the deployment list after the git link.
**Warning sign:** any deployment before plan 11-04.

### Pitfall 2: an arm that cannot act
**What goes wrong:** the translation arm, the quantity arm or a binding is measured and reads "no difference", and the record takes that as a finding about the idea.
**Why:** translation needs a question language at or below 20% of documents; quantity tokens know no currency; `voyage-finance-2` declares English only; row serialisation needs header rows.
**Avoid:** each arm registers a marker that shows it acted (translated variants present, quantity tokens written, row lines written), and reads `not exercised` otherwise.

### Pitfall 3: tables that are not tables
**What goes wrong:** converted statements have multi-row headers, line breaks in cells or no separator row; chunks are cut mid-table without a header.
**Avoid:** the conversion rules and the `md-tables` count of R3; a per-file table report in the manifest.

### Pitfall 4: the wrong doc type
**What goes wrong:** a manifest without `doc_type` ingests everything as `general`; the binding can never apply and the baseline is not the profile SITE-07 names.
**Avoid:** `doc_type: financial_report` in every row; the `doc-type` check.

### Pitfall 5: cross-lingual items in the wrong category
**What goes wrong:** the contract rejects an item with `evidence_language` different from `language` outside `cross_lingual`, or a cross-lingual item is written as `table` with a tag and the pair slice never exists.
**Avoid:** R5; validate every draft line against `GoldenItem` before the spot check.

### Pitfall 6: few, long documents
**What goes wrong:** 20 M tokens are about 130 annual reports; a split by issuer leaves a handful of groups per language in DEV and TEST; a stratification cell is empty.
**Avoid:** a group floor per language and split next to the token target; report before the split is written.

### Pitfall 7: one language quietly thin
**What goes wrong:** Chinese sources fail their licence check or exist only as PDF, and the Chinese cells run on a remnant.
**Avoid:** D-17's report to the owner before the split; `lang-shares` with a floor; `underpowered` readings instead of padding.

### Pitfall 8: lost container
**What goes wrong:** the private corpus, questions and vectors are gone in the next session.
**Avoid:** deterministic scripts on the ops branch before the plan closes; hashes in the record; a bucket copy as soon as the bucket exists (plan 11-04 task 2 creates it before the deployment).

### Pitfall 9: a smoke rule the deployment cannot meet
**What goes wrong:** the smoke expects the refusal in the question's language; without `RAG_REGISTRY_TEXTS` the product answers with its English text [VERIFIED: src/lib/rag/generation/messages.ts:28, 45-47].
**Avoid:** register the expected text for the deployed switches before the smoke (Open Question 4).
**Correction (2026-12-04, after the smoke of plan 11-04; gate amendment 1, 11-CONTEXT A-19):** the reading above is wrong for a site whose supported languages are set. Lines 28 and 45-47 are the legacy text source; `refusalTextTurn` in the same file (lines 67-85) moves the strict refusal to the registry text in the question's language whenever the languages are configured, with `RAG_REGISTRY_TEXTS` unset. The deployed Finance site refused the Chinese question in Chinese and the Italian one in Italian, and Legal showed the same Italian text.

### Pitfall 10: Traditional Chinese
**What goes wrong:** Hong Kong filings in Traditional characters never match Simplified questions on the lexical leg.
**Avoid:** record the script per Chinese document; choose sources accordingly or report the share.

### Pitfall 11: paying twice for the same text
**What goes wrong:** exp2 embeds the whole corpus for each Voyage model ($3 each) although a registered DEV index would do.
**Avoid:** register the index of exp2 in `11-GATES.md` before plan 11-07.

## Don't Hand-Roll

| Problem | Do not build | Use instead | Why |
|---------|--------------|-------------|-----|
| Migration order | a hand list | `scripts/setup-database.sh --list-migrations multi-tenant` and the `FOLDED_MIGRATION` pattern | the repository's own tests use the same order |
| Client grant expectations | a copied list from Legal's record | `tests/helpers/security-definer-allow-list.ts` at the schema commit | migration 1024 changed grants since Legal |
| Table detection in the conversion check | a new idea of what a table is | the two patterns of `markdown-tables.ts`, or the function itself from a scratch script | the product's rule is what matters |
| Item splits | a random split per item | `rag_eval.split.assign_split` with salted ids | the tools drop items whose id hash disagrees |
| Language of a question | a model's opinion | script and stop-word check from the registry lists | deterministic and free |
| Computed gold values | the drafting model's arithmetic | decimal arithmetic in the script | a wrong gold value poisons the calc arm |
| Paired intervals | a new bootstrap | Legal's seeded bootstrap in `exp1.py` | same seed and rule across phases |

## Code Examples

### The ordered list and the non-folded count (read-only)

```bash
# Source: scripts/setup-database.sh:15-46; tests/rag-db/schema-equality.test.mts:36
bash scripts/setup-database.sh --list-migrations multi-tenant | grep -Evc \
  '^supabase/migrations/(030[1-9]|031[0-9]|0320|035[1-9]|040[1-9]|041[0-3]|042[0-5]|044[0-2]|047[1-3]|050[12]|053[1-7]|060[1-3]|065[1-4]|070[1-7])_'
# 155 at b7742282
```

### The D-13 pair

```bash
# equal commits pass; otherwise the supabase/ trees must be equal
test "$SCHEMA" = "$DEPLOY" || test "$(git rev-parse "$SCHEMA:supabase")" = "$(git rev-parse "$DEPLOY:supabase")" \
  || { git diff --name-only "$SCHEMA" "$DEPLOY" -- supabase/; exit 1; }
```

### A cross-lingual golden line (shape only; values are placeholders)

```json
{ "id": "fg1-xl-zhen-m-0001-0", "question": "<question in Chinese>", "language": "zh",
  "category": "cross_lingual", "evidence_language": "en", "answerable": true,
  "expected_answer": "<short answer>", "gold_evidence": [{ "document": "<name>", "section": "<path>", "quote": "<verbatim English quote>" }],
  "review_status": "draft", "provenance": "claude_draft", "split": "dev", "tags": ["table_value"] }
```
Fields and rules: rag-sidecar/src/rag_sidecar/contracts/golden.py:254-321, 375-381.

## State of the Art

| Assumption in the phase documents | What the code or the record says | Impact |
|---|---|---|
| The Ignored Build Step keeps other branches from building (D-08) | `vercel.json` overrides it; previews off is the working control | Order of R1 (a) |
| Query and document translation "on" serve cross-lingual questions (roadmap) | Query translation fires only for a language at or below 20% of documents | Corpus shares decide; hand-off 3 |
| Question language, document language and pair are tags (D-34) | They are contract fields; the pair slice is derived | R5 |
| Translation pairs are stored and "never expand a query" (Deferred) | True for query-time expansion; the lexical dictionary does use them as terms, and the translation glossary as required terms | R2 (e) |
| The default processing profile (D-31) | A document without a forced type is `general` | Force `financial_report` |
| A lexical and a rerank leg "as in Legal's G1" (D-30) | Legal's G1 had no rerank leg | G1-8 is new and capped |
| "copy provider keys from rag-med" (Legal decision 11) | Sensitive values cannot be copied | D-10: new keys per site |

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | The `vercel.json` override applies to `rag-fin` as documented | R1 (a) | If the dashboard rule did work, the proposed order is still safe; nothing breaks |
| A2 | `previewDeploymentsDisabled` can be set through the connector or the API by a session; no dashboard switch was confirmed | R1 (a) | An extra owner step, or a desktop step |
| A3 | The OpenAI SDK reads `OPENAI_BASE_URL` from the process | R1 (b) | Audio and image routes would call OpenAI with an OpenRouter key and fail; chat and retrieval are not affected |
| A4 | The injected Supabase token may write the auth configuration | R1 (d) | The owner sets the two URLs in the dashboard |
| A5 | Dashboards and the DNS provider work in a phone browser | R1 (d), R7 | A step moves to a desktop |
| A6 | Cross-lingual similarities are lower than same-language ones for the default embedder | R2 (d) | The expected baseline failure is different; plan 11-07 measures it |
| A7 | Hong Kong filings are often in Traditional characters | R2 (b) | The script record shows the real share |
| A8 | About 150,000 tokens per annual report | R5, Pitfall 6 | More or fewer groups; plan 11-02 measures |
| A9 | Bytes per token: about 4 for Italian and English, about 2.5 for Chinese | R6 | The committed estimate is computed from real bytes anyway |
| A10 | 55,000 to 75,000 chunks and 1.2 to 1.6 GB for 20 M tokens | R6 | Storage plan for L and translations shifts |
| A11 | Drafting costs about $0.020 per finance item | R6 | Cap of $30 too low or too high |
| A12 | The detectable-difference table (square-root scaling from Legal's 8 points at 120) | R4 | Cells read more or less than expected; the rule still holds |
| A13 | `openai/gpt-4.1-nano` prices for translation | R2 (d) | Only the later translation cap |
| A14 | A per-search-priced reranker costs about $0.80 for 400 searches | R6 | exp3 cap |
| A15 | Italian and Chinese official version pairs with English exist; Italian with Chinese rarely | R4 | The parallel probe has fewer pairs; it is reported only |

## Open Questions

1. **D-08 and D-14 against the `vercel.json` override.**
   - Known: the documentation and the repository file; Legal's record fits. Not known: a direct observation.
   - Recommendation: the order of R1 (a). One cheap observation settles it: after the git link, the next unrelated push must leave the deployment list empty.
2. **Is forcing `financial_report` the reading of D-31?**
   - Known: without a forced type the profile is `general`; Legal forced its type.
   - Recommendation: force it; ask the owner in 11-01 as a reading, not a new decision.
3. **Balance against the 20% rule.**
   - Known: balanced documents make query translation inert.
   - Options: balance and record translation as not exercised for most pairs; or let one language fall to 20% or below by documents; or hand off a configurable rule first.
   - Recommendation: balance by tokens as D-22 says, record the document shares, and register which pairs the arm can move.
4. **Smoke text and `RAG_REGISTRY_TEXTS`.**
   - Known: without the switch the strict refusal is English for every question language. SITE-03 says "in the site language".
   - Options: accept the English text in the baseline smoke; or count `RAG_REGISTRY_TEXTS=true` among "what the site needs to run at all". It is query-side and does not change retrieval.
   - Recommendation: owner decision in 11-01. Legal's smoke rule asks for Italian text while its variable list does not set the switch; check how Legal's smoke ends before copying its rule.
   - Correction (2026-12-04, gate amendment 1, 11-CONTEXT A-19): the "Known" line is wrong for a site whose supported languages are set. Legal's smoke ended with the Italian text and Finance's with the Chinese, Italian and English texts, each in the question's language, without the switch (Pitfall 9).
5. **`RAG_EMBEDDING_PROFILES` in the baseline.**
   - Known: off and on write the same vectors for the active default profile; Legal set a value that is not in the committed record.
   - Recommendation: leave it unset for the baseline; turn it on in the arm that needs the registry.
6. **Who can read the Chinese items.** D-36 leaves it to the owner; the review sample of R5 needs the answer before the pack is made.
7. **PDF-only Chinese sources.** Option A or B of R3 (a) depends on what the resources file admits.
8. **Isolation probes through the eval route.** It needs `RAG_EVAL_*` values in the local process only. Whether the local application serves that route without extra set-up was not run; Legal's plan 10-12 uses it the same way.
9. **The scorecard's pair slices** (R5). Decide when the scorecard is planned; note it at the 11-07 checkpoint.

## Environment Availability

| Dependency | Required by | Available here | Version | Fallback |
|------------|-------------|----------------|---------|----------|
| Node.js | local stack, harness | yes | v22.23.5 (ICU 78.3, segments Chinese) | — |
| npm | install | yes | 10.9.9 | — |
| Python | scratch scripts, helper | yes | 3.13.18 | — |
| `uv` | eval and sidecar environments | yes | 0.11.32 | — |
| `node_modules`, `eval/.venv`, `rag-sidecar/.venv` | every tool | absent | — | install in the executor session |
| Proxy hosts `openrouter.ai`, `api.deepinfra.com`, `api.voyageai.com` | 11-03, 11-05, 11-06, 11-07 | per the brief; not probed | — | — |
| `api.openai.com` | — | not reachable from a session | — | OpenRouter route |
| Finance Supabase and Vercel projects | every live step | do not exist yet | — | none: plan 11-01 |
| Supabase and Vercel connectors | 11-01, 11-04 | present in this session; not called | — | owner in the dashboards |

**Missing with no fallback:** the two projects; the reviewer.

## Security Domain

`security_enforcement` is on (absent means enabled). The phase changes no code; the controls are operational.

### Applicable ASVS categories

| ASVS category | Applies | Control in this phase |
|---------------|---------|-----------------------|
| V2 Authentication | yes | Sign-in on; the operator account is separate from the owner's; keys only as Sensitive variables or proxy-injected |
| V3 Session management | no | — |
| V4 Access control | yes | Target check before every Management API call; three organisations; isolation probe with a positive control; RLS and grant checks of plan 11-04 |
| V5 Input validation | yes | Every golden line validates against `GoldenItem`; manifests against the backfill schema; XML and HTML sources parsed with entities and external references refused |
| V6 Cryptography | no new use | SHA-256 for hashes only |

### Threat patterns

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| A stray branch built with the finance keys, or as the production deployment | Information disclosure, Tampering | Order of R1 (a); previews off; deployment list read after the git link; Vercel Authentication on |
| A write to the production, medical or legal project | Tampering | `target` check by reference and by hash before every call; operations log |
| Schema and code from different commits | Tampering | `schema-pair` (D-13) before the push |
| Corpus, question or benchmark text in git | Information disclosure | git-ignored paths; tracked-file check in every plan; records hold counts and hashes |
| Text sent to a vendor the owner did not allow | Information disclosure | egress register row and owner answer in the preflight |
| A key printed or stored by a session | Information disclosure | the owner pastes secrets; sessions read names only; `env.sh` holds commands, never values |
| Spend beyond a cap | Denial of service (budget) | count before each call; refuse the crossing call; `spend` recomputed from usage lines |
| A declared contact address sent to a source without the owner | Information disclosure | D-18: no address without the decision of 11-01 |
| Result-driven changes of rules | Tampering | `11-GATES.md` pushed before any run; `pushed` check |

## Project Constraints (from CLAUDE.md and AGENTS.md)

- New `.env.local` variables are mirrored in `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI. This phase adds none (D-05).
- `RAG_SYSTEM_PROMPT` keeps its `{{context}}` placeholder; these waves set no prompt.
- Only the named tools write `eval/config/retrieval-params.json`, `refusal-thresholds.json`, `semantic-cache.json`, `output-caps.json`, `judge-calibration.json` and the chunking decisions. This phase writes none of them.
- Language codes and per-language literals live only in the registry; `node scripts/ci/check-language-literals.mjs` guards product code. Scratch scripts read the registry and edit nothing.
- All knowledge-base retrieval goes through `@/lib/rag`; tenant checks have no off switch; pgvector only.
- Never commit secrets, real phone numbers or customer data.
- Log lines carry counts, ids and hashes only.
- Behaviour to preserve: strict "information not available", webSearch with Exa, `source_images`, voice and embedded chat. The first waves change deployment values of a new site only.
- Work starts through a GSD command; the orchestrator commits; research and planning run on Fable, review on Opus (`.claude/rules/gsd-model-roles.md`).
- No domain string enters product code (DOM-07, D-04).

## Sources

### Primary (HIGH confidence): code and configuration read at `b7742282`

- `vercel.json`, `.vercelignore`, `package.json`, `package-lock.json`, `.nvmrc`, `scripts/setup-database.sh`, `scripts/config-server.js` (lines 3896-3935), `scripts/init-env.js` (parts)
- `src/lib/env.ts`, `src/lib/deployment-mode.ts`, `src/components/providers/auth-provider.tsx`, `src/translations/index.ts`, `src/app/api/config/route.ts` (head)
- `src/lib/rag/embeddings/` (`openai-client.ts`, `openai-provider.ts`, `catalog.ts`, `types.ts`), `config/rag/embedding-model-languages.json`
- `config/rag/language-packs.json`, `config/rag/validate-language-settings.cjs`, `config/rag/processing-profiles.json`, `config/rag/settings-classification.json`, `config/rag/price-table.json` (ids)
- `src/lib/rag/lang/` (`settings.ts`, `startup.ts`, `answer-language.ts`, `script.ts`), `src/lib/rag/rerank/languages.ts`
- `src/lib/rag/lexical/` (`tokenize.ts`, `options.ts`, `resolve-options.ts`, `quantity.ts`, `icu-check.ts`), `src/lib/rag/terminology/matcher.ts`
- `src/lib/rag/query/` (`kb-languages.ts`, `rewrite-gate.ts`, `translate.ts`, `run-layer.ts` parts, `glossary.ts`), `src/lib/rag/v2/stages/query.ts` and `search.ts` (parts), `src/lib/rag/config.ts` (parts)
- `src/lib/rag/ingest/` (`parsers/plain-text.ts`, `chunkers/index.ts`, `markdown-tables.ts`, `table-aware.ts`, `markdown-sections.ts` parts, `text/table-rows.ts`, `routing/effective-settings.ts`, `profiles/resolve-doc-type.ts`, `stages/identify.ts`, `stages/enrich.ts`, `translate/cli.ts`, `translate/settings.ts`, `backfill/cli.ts`)
- `src/lib/rag/generation/messages.ts`, `src/lib/rag/tenant/resolve-chat.ts` (parts)
- `supabase/multi-tenant-setup.sql` (profile seeds), `supabase/migrations/` (0601, 0815, 0936, 0980; file list), `tests/rag-db/schema-equality.test.mts`
- `rag-sidecar/src/rag_sidecar/contracts/golden.py`, `eval/src/rag_eval/` (`native_review.py`, `metrics.py`, `paired.py`, `ship_check.py` parts), `eval/harness/eval-env.mts`, `eval/config/` (`noise.json`, `judge-calibration.json`, `quality-gates.json`, `gate-population.json`, `rag-eval-env.json`)

### Primary: Legal's executed record

- `eval/reports/phase-10-live/` (`README.md`, `operations.md`, `corpus.md`, `exp1.md`, `prices-10-03.md`); `10-01-SUMMARY.md`, `10-01-CHECKPOINT.md`, `10-02-SUMMARY.md`, `10-03-SUMMARY.md`, `10-08-SUMMARY.md`
- `origin/exec/10-04` at `21ff7237`: `10-04-CHECKPOINT.md`, `eval/reports/phase-10-live/site.md`, `operations.md`
- `origin/ops/orchestrator-briefs` at `4c48ce19`: `eval-legal/exp1.py`, file list of `eval-legal/`, `eval-medical/DRY-RUN.md`

### Secondary (MEDIUM confidence)

- Vercel documentation, read 2026-12-04: `vercel.com/docs/project-configuration/vercel-json` (`ignoreCommand`), `/docs/project-configuration/project-settings` (Ignored Build Step), `/docs/git` (production branch), `/docs/deployments/environments` (first deployment)
- Supabase Management API reference, read 2026-12-04: `v1-update-auth-service-config`
- Planning documents: `11-CONTEXT.md`, `ROADMAP.md`, `DOMAIN-SCORECARD.md`, `ENVIRONMENT-TOPOLOGY.md`, `REQUIREMENTS.md`; `10-RESEARCH.md`, `10-PLAN-INDEX.md`, `10-GATES.md` (G1 to G4, V-7), plans 10-04 and 10-05 (parts), `10-PLANNING-V2-REPORT.md`, iteration 2 and 4 issue lists; `.planning/research/legal/OWNER-STEPS.md`, `GOLDEN-SET.md`; `AGENTS.md` section 6

### Tertiary (LOW confidence)

- Every figure of R6 that is marked [ASSUMED], and the size projection

## Metadata

**Confidence breakdown:**
- Site set-up: MEDIUM. The repository facts are read; the Vercel behaviour is documentation, not an observation.
- Languages, tables, numbers, contract: HIGH. Read in code with line numbers.
- First experiment and golden design: MEDIUM. Built from Legal's measured run and the contract; never run for three languages.
- Costs and sizes: LOW.

**Research date:** 2026-12-04
**Valid until:** the next merge to `main` that touches `supabase/`, `vercel.json`, `src/lib/rag/lexical/`, `src/lib/rag/query/` or the golden contract (recount the migrations and re-check line numbers). Prices and Vercel behaviour: 7 days.
