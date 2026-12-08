# Phase 9: Structure, Time & Reference Capabilities - Research part X (measurement of A, the proof CAP-10, cross-cutting machinery)

**Researched:** 2026-12-06
**Domain:** in-memory measurement on an exported corpus; eval fixtures, gates and off-identity proofs; switch scaffolding and config sync; owner checkpoints
**Confidence:** HIGH for what exists in the repository (read this session); MEDIUM for the measurement design (no data was opened: the private export is not in this container); LOW where marked `[ASSUMED]`
**Scope of this part:** one of three parallel parts. Capability C and capability B are researched by two other agents. This part covers (1) the measurement plan of capability A, (2) the proof CAP-10, (3) what every plan of the phase touches. It is self-contained; a fourth pass merges the parts into `09-RESEARCH.md`.

This run read files and ran read-only commands only. No paid call, no hosted database or bucket call, no package install, no file outside `.planning/`.

<user_constraints>
## User Constraints (from 09-CONTEXT.md)

The full locked list is `09-CONTEXT.md`, decisions D-10 to D-34. The ones this part rests on, copied verbatim:

### Locked Decisions

- **D-14: A is a measurement plan first.** No evidence for A exists, so this run writes one measurement plan for A and no build plan. The measurement reads what the golden set cannot show (how sections of the real corpus are split into chunks, what the later pieces lose, and what a repeated lead-in changes in memory), against a reading registered in `09-GATES.md` before it runs. The build plans of CAP-01, CAP-02 and CAP-03 are written by a later planning run, and only if the registered reading says `A: confirmed`. Until then those three requirements are carried by the measurement plan, and the plan index declares the build as not planned, with the reading it waits for.
- **D-15: Small slices are report only.** The `point_in_time` and `norm_reference` DEV slices hold fewer than 30 items and are machine-read. No reading on them gates anything in this phase: they are recorded with their interval and their weight. What gates is the synthetic fixture (CAP-10) and the off-equals-today proof.
- **D-16: Phase 10 does not change.** The candidate models and plans 10-08 to 10-23 are untouched, and no plan of this phase edits a file of the Phase 10 directory, `10-GATES.md` included. The capability arms on the legal site stay Phase 10's arm 7 under its rules G17-1 to G17-6 (new caps registered there and approved by the owner before those arms run); they are planned by a later `/gsd-plan-phase 10` run. Phase 9 ends with a hand-off note that names the switches, the commands and the tenant files those arms need.
- **D-19: Every new behaviour sits behind a switch that defaults to off, and off equals today.** The switch names the requirements fix are kept: `RAG_AS_OF_FILTER` (CAP-05; needs an effective `RAG_VERSION_SCOPE`), `RAG_REFERENCE_KEYS` (CAP-06 to CAP-08), `RAG_REFERENCE_EXPANSION` (CAP-09; `off` by default), and `RAG_UNIT_LOCATORS` (CAP-01; not built in this run). CAP-04 names no switch; under this rule import-supplied validity gets one of its own, default off, and with it off a manifest row or upload request is handled exactly as today whether or not it carries the new fields. An unmet need (a switch whose prerequisite is off) logs one `[RAG Config]` warning and turns that feature off. Off is proven, not asserted: a defaults-equal test, both fixture modes equal to the committed baselines with paired differences zero, no new column holding a value, and a retrieval configuration hash that gains a key only for a non-default value.
- **D-20: Gates are registered before any run.** `09-GATES.md` is written by this planning run and pushed with the plans. It holds every reading and gate of the phase: the off-identity proof, the fixture gates of CAP-10, the `version@1` reading of B, the reference reading of C, and the measurement reading of A. A rule may change only before the run it governs, with the reason and the state at that moment written into the file; a rule is never changed after a result exists.
- **D-21: Paid and live steps are owner checkpoints with a written estimate.** A step that spends money, or that changes a deployed site or a hosted database (a migration apply, a deployment, a deployment value, any write to a hosted database or bucket), is started by the owner from a checkpoint that carries the estimate in writing, an upper bound, with the price source. One exception: a paid step that changes nothing on any site and whose estimate is certain and under USD 3.00 for the whole step may run automatically, with an estimate line before it and an actual-cost line after it in the plan's record. A step is never split to get under the limit. Free reads (a read-only query, a download from the private bucket, a dry run that writes nothing) may be started by a session.
- **D-22: No production writes.** No plan reads or writes general production or the medical project. Every step that touches a hosted project asserts first that the target reference equals the legal pre-launch reference recorded by plan 10-01 and differs from both of those (Phase 10 D-01), and every call is one line in an operations record.
- **D-23: Migration numbers.** Before a migration file is created, the executor fetches every origin branch, lists the numbers used on all of them, takes the next free number above 1033, and commits and pushes a placeholder file at once so that other sessions see the number. The planning scan of 2026-12-06 over 1,438 origin branches found the highest number to be 1034 (`1034_similarity_floor_calibration.sql` on `origin/plan/calibrated-similarity-floor`; trunk ends at 1033; 1019 stays reserved), so the phase's numbers start at 1035. This planning run edits `.planning/` only and creates no file under `supabase/`: the plans name each migration by its role and a candidate number, and the executor's scan decides the number that is used.
- **D-30: Config UI is switch controls only.** Each new switch is mirrored in every config location (`.env.local`, `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, the Config UI), in `scripts/rag/env-manifest.json` and in `config/rag/settings-classification.json`. The Config UI gets the switch controls and nothing else, as Phases 4.4 and 5.4 did without a UI design contract. Patterns, aliases and keys are managed through admin routes and report-first commands; a management panel is deferred.
- **D-31: Where the measurements run.** The registered readings of A, B and C on real data are computed in memory from the read-only export of plan 10-07 in the private bucket of the legal pre-launch project (`eval-artifacts/legal-eval/10-07/`), with the Phase 10 conventions: target check first, an operations line per call, counts and metrics only in the committed record, no question, quote or corpus text in any commit. Records go under `eval/reports/phase-09-live/`.
- **D-32: Live verification is an owner checkpoint.** Applying the phase's migrations to the legal pre-launch database and importing the tenant files there are owner-started steps, each with a backup note and a written estimate, followed by a catalog check of the grants. The checkpoint comes after the code of a capability has merged; no session starts it.
- **D-33: Documentation.** The last plan of each capability updates `AGENTS.md` (section 6) and `README_RAG_PIPELINE.md` with its switches, commands, migration re-run rules and limits. This is the explicit request those files need.
- **D-34: Requirement ids.** The plans carry CAP-04 to CAP-10 for the capabilities built here and CAP-01 to CAP-03 on the measurement plan of A (D-14). CAP-11 and CAP-12 appear in no plan.

### Claude's Discretion (the points this part answers)

- Whether the measurements of A, B and C are one plan or several, and which of them needs a paid call (D-21 decides who starts it).
- The layout of the synthetic fixture and of its golden items, and whether a version-aware metric is added to the eval report or the fixture's evidence ids carry the version.
- The number of plans, their waves and their split, within the order of D-10.

### Deferred Ideas (OUT OF SCOPE)

- The build of capability A (CAP-01, CAP-02, CAP-03): a later planning run, only on `A: confirmed`.
- CAP-11, CAP-12, the capability arms on the legal site (Phase 10 arm 7), a Config UI management panel, reference keys and `as_of` on Weaviate and Qdrant, any change of a repository default or of a site setting.
</user_constraints>

<phase_requirements>
## Phase Requirements (this part)

| ID | Description (short) | Research support in this part |
|----|---------------------|-------------------------------|
| CAP-01 | Inline units in section rule sets (`RAG_UNIT_LOCATORS`) | Measurement only: sections M-1 to M-6 define what the export can show; reading G9A proposed; no build |
| CAP-02 | Chunks record the units they hold; citation names the unit | Measurement only: quantity S6 (chunks that hold two or more units) is the need figure; the measurement cannot show whether it matters to a reader (stated) |
| CAP-03 | Later pieces of a split section repeat the lead-in | Measurement: free structure counts plus a paid in-memory simulation under a hard cap of USD 2.00, automatic by D-21 |
| CAP-10 | Proof: off equals today; neutral synthetic fixture; pre-registered gates; two-tenant tests | Sections P-1 to P-6: the fixture system, an isolated fixture tenant with its own golden file, the gate module pattern of Phase 3.3, existing tests that already prove "no new column holds a value", the isolation and purge test patterns |
| (all) | Switches, config sync, gates file, paid and live steps, live verification | Sections C-1 to C-5 |
</phase_requirements>

## Summary

**Measurement of A.** The export of plan 10-07 is enough to show how the corpus is cut, and it is enough for a causal in-memory test of CAP-03. Three things are free: structure counts over the 62,797 exported chunks (how many sections are cut into several chunks, whether a later piece lacks the section's lead-in, how many chunks hold several units), an association reading on the DEV items (retrieval of the gold chunk by its position in its section), and a BM25 simulation of the repeated lead-in. One thing is paid: re-embedding the later pieces with and without the lead-in with the model of arm 0, `text-embedding-3-small` at USD 0.02 per million tokens `[VERIFIED: eval/reports/phase-10-live/prices-10-07.md, line "price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002"]`. Even if every exported chunk were a later piece with a full lead-in the step stays near USD 1.41; a hard cap of USD 2.00 in the script makes the estimate certain, so the step may run automatically under D-21. The golden set cannot show splits (every quote fits one chunk), and no retrieval measurement can show whether naming the unit in a citation matters to a reader; the reading says so.

**The proof CAP-10.** The repository already has every mechanism the proof needs. Off-identity: the smoke tier with `paired.all_zero`, the `tests/rag-e2e/defaults-equal-phase*.test.mts` family (a probe plus a reference recorded on a tree without the phase), and `tests/rag-e2e/phase32-all-off.test.mts`, which already fails when a column added to `documents` or `document_chunks` by any later phase holds a non-default value or a new table holds a row after an all-off ingest. The synthetic fixture: the isolated fixture tenant of Phase 6.2 (own corpus directory, `manifest.json` with effective dates, lineage versions, both fixture modes). The gates: the Phase 3.3 pattern, a gates file committed once plus a small gate module that reads run directories. Recommendation: a fifth isolated tenant with **its own golden file**, so the main golden set and the eight committed baselines never change in this phase.

**Cross-cutting.** Add all new switches in one early plan, inert, the way plan 05.4-05 did: generated Config UI rows from `scripts/rag/env-manifest.json`, no file under `scripts/config-ui/` edited, so the frontend design gate reads SKIP. The Phase 10 check helper cannot be used for a Phase 9 paid step (it is bound to Phase 10's step lists and is held by Phase 10's outcome line), so the phase needs a small helper of its own, registered with `09-GATES.md`.

**Primary recommendation:** plan one measurement plan (A, B and C readings together, one container, one scripts directory), one switch plan, and six proof plans; register the A reading with one causal outcome rule and report-only need figures; keep the fixture items in a golden file of their own.

## Architectural Responsibility Map

| Capability (this part) | Primary tier | Secondary tier | Rationale |
|------------------------|--------------|----------------|-----------|
| Measurement of A, B, C on real data | Scratch scripts outside the product (`ops/orchestrator-briefs`, `eval-legal/phase-09/`) | Private bucket (read), committed record of counts | Phase 10 precedent; D-31; no product file changes |
| Switch definitions and readers | API / Backend (`src/lib/env.ts`, `src/lib/rag/config.ts`, `deps.ts`) | Config tooling (`scripts/init-env.js`, `scripts/config-server.js`, manifest) | AGENTS.md section 4 rule 5 and section 7 |
| Switch controls in the Config UI | Config tooling (generated rows from the manifest) | none | Phase 5.4 precedent: no hand-written UI |
| Synthetic fixture and gates | Eval harness (`eval/fixtures/`, `eval/harness/`, `eval/src/rag_eval/`) | none | Fixtures and gates are eval-only; nothing in `src/` |
| Off-identity proof | Tests (`tests/rag-e2e/`, `tests/rag-db/`) and CI smoke tiers | Eval harness | Existing families |
| Tenant isolation, grants, purge | Database / Storage (migrations) proven by `tests/rag-db/` in both modes | API / Backend | Phase 3.3 and 4.3 precedents |
| Live verification | Owner (hosted database of the legal pre-launch project) | Session records only | D-21, D-32 |

## Standard Stack

No package is added by any plan of this part.

| Tool | Version | Purpose | Source |
|------|---------|---------|--------|
| `node:test` through `tsx` with PGlite | repository lockfile | `tests/rag-db/*.test.mts`, `tests/rag-e2e/*.test.mts`, `tests/*.test.mts` | `[VERIFIED: .github/workflows/pr-smoke.yml:85-89, 123-128]` |
| vitest | repository lockfile | `tests/**/*.test.ts` | `[VERIFIED: package.json:44]` |
| pytest through `uv` | `eval/uv.lock`, `rag-sidecar/uv.lock` | `eval/tests`, `rag-sidecar/tests` | `[VERIFIED: .github/workflows/pr-smoke.yml` steps "rag-sidecar pytest", "eval pytest"`]` |
| `npm run test-rag` | `tsx eval/harness/run-smoke.mts` | smoke tier in both fixture modes | `[VERIFIED: package.json:45]` |
| Scratch virtual environment of plan 10-07 | `numpy==2.2.6`, `tiktoken==0.9.0`, `snowballstemmer==2.2.0` (scratch only, never in the repository) | the measurement scripts | `[VERIFIED: eval/reports/phase-10-live/baseline-eval.md:68, 70]` |

**Package legitimacy:** nothing is installed into the repository. The measurement plan installs the three scratch pins above into a scratch virtual environment, as plan 10-07 did, and lists them in its SUMMARY (rule T-10-SC-07 of plan 10-07: pinned versions older than 14 days, the final verify fails when `package.json`, `package-lock.json`, `eval/pyproject.toml` or `eval/uv.lock` differs from HEAD). The legitimacy seam was not run: the GSD tooling cannot resolve this phase and this run installs nothing. `[ASSUMED]` that the three pins are still the right ones; they are the ones a verified run used on 2026-12-06.

---

# Part 1: the measurement of A

## M-1. What the export holds and what was computed from it

- 62,797 chunks: 41,878 of the 677 current document versions and 20,919 of the 22 superseded versions. Stored vectors exist for the 41,878 current chunks only. Columns: chunk id, document id, lineage, version, current flag, source key, document name, document and chunk validity dates, chunk index, section path, content, tenant key, chunk kind, chunking profile, stored vector. Token total (`cl100k_base`): 15,682,333 (current 11,377,045). `[VERIFIED: eval/reports/phase-10-live/baseline-eval.md:25-29]`
- Files in the private bucket `eval-artifacts`, prefix `legal-eval/10-07/`: every file of `exp2/`, `exp3/` and `preflight/` except `vectors-baseline.jsonl`, text files gzipped, files over 45 MB in parts, with `MANIFEST.json` holding the SHA-256 of each uploaded file. `[VERIFIED: baseline-eval.md:243]` The `exp2/` directory holds, by the script that wrote it: `chunks.jsonl`, `document-map.jsonl`, `token-counts.json`, `vectors-baseline.npy`, `vectors-baseline-mask.npy`, `cache-arm0-hist.npz` (vectors of the superseded chunk texts), `cache-arm0-q.npz` (the question vectors of arm 0), `results.json`, `ranks.jsonl`, `arm0-facts.jsonl`, `rankings.jsonl` (per arm and item the top 100 chunk indexes with scores), `usage.jsonl`, `run-head.txt`, `misses.jsonl`. `[VERIFIED: origin/ops/orchestrator-briefs:eval-legal/phase-10/scripts/exp2.py:128-143, 200-212]` The file names come from the script that wrote the directory; the bucket listing itself was not read in this run (no hosted call), so task 1 of the measurement plan checks each name against `MANIFEST.json` before it relies on it.
- The DEV half file is in the bucket under `legal-golden/v1/dev/`; its SHA-256 is `88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8`; 293 items, 233 answerable. By type: `rule_lookup` 60, `norm_reference` 27, `multi_unit` 30, `point_in_time` 26, `definition` 30, `decision` 30, `paraphrase` 30. `[VERIFIED: baseline-eval.md:15-18]`
- Why unit split read 0: every gold quote is contained, whitespace and case folded, in one chunk of the named document version ("gold quote not contained in a single exported chunk: 0 of 233"), because the drafting kept quotes under 60 words. `[VERIFIED: baseline-eval.md:19, 237]`
- Arm 0 overall: doc@10 0.944, unit@10 0.906, Recall@10 0.861. `[VERIFIED: baseline-eval.md:121]` The 0.038 gap between doc@10 and unit@10 is about 9 of 233 items: right document, no chunk of the gold section in the top 10.

How the baseline cut was made (needed to define a "section" and a "later piece"):

- The legal documents are doc type `contract_legal`, cut by the `legal_clauses` chunker of profile `contract_legal@1`: `max_tokens` 768, `overlap_tokens` 0, clause patterns that include `"^Art\\.?\\s*\\d+"`, `"^Articolo\\s+\\d+"` and the numbered-line pattern `"^\\d+(\\.\\d+)*[.)]?\\s"`, and three lead-in phrases (`"但以下情况除外"`, `"except as follows"`, `"salvo quanto segue"`). `[VERIFIED: config/rag/processing-profiles.json, profile "contract_legal@1", read this session]`
- A clause that fits is one chunk. A longer clause is split at item boundaries; "every piece starts with the clause heading and repeats the lead-in when it holds items of that list" (only for a line that ends with a colon and contains one of the three phrases). `[VERIFIED: src/lib/rag/ingest/chunkers/legal-clauses.ts:363-369, 234-237, 280-284, 302]`
- The fit is measured on the embedding text: `countTokens(buildEmbeddingText({ section_path: path, content })) <= options.maxTokens`. `[VERIFIED: legal-clauses.ts:241-242]`
- The embedding text is the section path joined by `" > "`, a blank line, then the content; the legal profile has no header (`"header": null`). `[VERIFIED: src/lib/rag/ingest/text/embedding-text.ts:24-31; processing-profiles.json "embedding_text_template"]` So the control text of the simulation can be rebuilt in Python as `' > '.join(section_path) + '\n\n' + content`.
- A pitfall for the definition of a section: a numbered line that has no open clause above it opens a clause of its own, and its label is the whole line when the line has at most `floor(768 / 4) = 192` tokens. `[VERIFIED: legal-clauses.ts:143-152, 373]` Such a "section" is a numbered unit, not a section of the tenant's structure. The measurement must therefore recognise unit sections with the tenant's heading patterns and count the other runs separately (M-2).

## M-2. Definitions (all computed in memory; patterns are tenant data kept privately)

Tenant patterns and where they live:

- **Section heading patterns**: the heading entries of the private rule file of plan 10-10, `eval/golden/private/legal/tenant/rules.json` (its generator `tenant_files.py` builds entries named `article short`, `article long`, `article unique` at level 6 and container levels 1 to 5). `[VERIFIED: origin/ops/orchestrator-briefs:eval-legal/tenant_files.py:199-225]` The file exists privately and in the bucket copy `eval-artifacts/legal-tenant/2026-12-04/` `[CITED: 09-CONTEXT.md, Specifics]`.
- **Inline marker patterns**: do not exist yet. `tenant_files.py` writes no pattern for a unit inside a section. `[VERIFIED: tenant_files.py, whole file read]` The measurement plan writes a new private file, `eval/golden/private/legal/tenant/phase9/inline-markers.json`: an ordered list of entries `{name, level, pattern, flags}` with one capture group for the marker, plus the ordered suffix list that sorts between integers. Its generator goes to `ops/orchestrator-briefs` under `eval-legal/phase-09/`; the file itself is never committed. Its SHA-256 is written into the record before any count is computed, so the patterns cannot be fitted to a result.

Quantities:

| Term | Exact definition |
|------|------------------|
| document version | one `document_id` of the export |
| section run | within one document version, chunks ordered by chunk index: a maximal run of consecutive chunks whose `section_path` arrays are equal (compared after NFKC and whitespace folding) and not empty |
| unit section | a section run whose last path element matches a level-6 section heading pattern of the tenant rule file. Every other run is an `other run` and is counted, not analysed |
| split section | a unit section of two or more chunks |
| later piece | every chunk of a split section except the first |
| body line | a line of the chunk content after the first line when that first line equals the last path element (the repeated heading) |
| inline unit marker | a match of an inline marker pattern at the start of a body line; its level is the entry's level |
| lead-in L1 (CAP-03 as written) | in the first chunk of the section, the body text before the first inline unit marker of any level, cut at 128 `cl100k_base` tokens |
| lead-in L2 (enclosing unit; report only) | for a later piece: let k be the level of its first inline marker (if its first body line has no marker, k is one deeper than the unit open at the end of the previous piece). The lead-in is the text of the nearest enclosing unit of level k-1 from its marker up to its first level-k marker, cut at 128 tokens. When k is the top level, L2 equals L1 |
| non-empty lead-in | at least 8 tokens after cutting |
| lead-in absent | the later piece does not contain the first 8-word shingle of the lead-in (folded as `common.norm` folds) |

Why two lead-in definitions: CAP-03 defines the lead-in as "from the section start to its first inline unit". When a section's body begins directly with its first numbered unit, L1 is empty, and the sentence that gives a list its meaning sits inside a numbered unit, before its sub-units. L1 decides the reading because it is the requirement as written; L2 is measured beside it so that an empty L1 is not read as "a lead-in never helps". `[ASSUMED]` that this corpus has many sections of that shape; the measurement counts it (S3).

## M-3. What is free

**Structure counts (S), over current versions and, separately, over all versions; each also per corpus tier of `document-map.jsonl`:**

- S1 split section share: split sections / unit sections.
- S2 later piece share: later pieces / chunks of unit sections; and / all chunks.
- S3 non-empty lead-in share: split sections with a non-empty L1 / split sections; later pieces with a non-empty L2 / later pieces.
- S4 lead-in absent share: later pieces with a non-empty lead-in whose text is absent / later pieces with a non-empty lead-in (L1 and L2).
- S5 token distributions (`cl100k_base`), p50, p90, p99, max: chunk, unit section, pieces per split section, lead-in L1 and L2, and the share of lead-ins cut by the 128-token cap.
- S6 multi-unit chunk share: chunks of unit sections that hold two or more top-level inline markers / chunks of unit sections. This is the CAP-02 need figure: for such a chunk a citation that names the section cannot name the unit.
- S7 mid-unit start share: later pieces whose first body line has no inline marker / later pieces.
- S8 pattern coverage: unit sections with at least one inline marker / unit sections; `other runs` / all section runs; and the order check of G9A-2 below.

**DEV association (R), on the 233 answerable items, from the saved arm-0 rankings:**

- R1 gold position class per item: `whole` (the gold section is one chunk), `first piece`, `later piece without lead-in`, `later piece with lead-in` (L1), by the chunk that holds the gold quote; an item with several evidences takes the class that comes latest in that order among its evidences. The same under L2.
- R2 per class: n, Recall@10, unit@10, doc@10, MRR, miss rate at rank 10, with the bootstrap interval of the common definitions; classes under 30 items are marked report only (D-15).
- R3 the items with doc@10 = 1 and unit@10 = 0 (the 0.944 against 0.906 gap), by class.
- R4 the 30 `multi_unit` items: all evidences in one chunk, in different pieces of one section, or in different sections; Recall@10 of each group.
- R5 the 26 arm-0 misses: how many have their gold chunk in a later piece with a lead-in. Rule G4-7 is not recomputed and not changed.

R is an association, not a cause: long sections are split and long sections are also harder. It is recorded, never an outcome.

**Free simulation of the lexical side of CAP-03:** BM25 as arm 1 defines it (k1 1.2, b 0.75, Snowball Italian stems, statistics over all exported chunks `[VERIFIED: eval-legal/phase-10/scripts/bm25.py; baseline-eval.md:51]`), once on the chunk texts as they are (this reproduces arm 1) and once with the lead-in inserted into each later piece. Paired differences on the 233 items.

## M-4. The paid simulation of CAP-03

- **What:** for every later piece with a non-empty lead-in, embed three texts with `openai/text-embedding-3-small` through OpenRouter, as arm 0 did (rows E-01, E-02 of the Phase 10 egress register `[VERIFIED: baseline-eval.md:35-41, 50; providers.py EMBED]`): the control text (section path, blank line, content), the L1 treatment (the lead-in inserted after the repeated heading line), the L2 treatment. Chunks that are not affected keep the vectors of the 10-07 arm-0 matrix. The question vectors come from `cache-arm0-q.npz`; when that file is missing the 293 questions are embedded again (20,336 tokens, under USD 0.001 `[VERIFIED: prices-10-07.md, estimate line of arm 0]`).
- **Rankings:** dense (cosine), BM25, and RRF of both (k 60, top 100 of each list, as `exp2.py:83-91`), each as control and as treatment; candidate set as in 10-07 (current chunks; for `point_in_time` items current and superseded) `[VERIFIED: common.py:112-113]`.
- **Metrics and statistics:** those of `common.py` unchanged: doc@1, doc@10, unit@10, Recall@10, Recall@50, MRR, nDCG@10; paired differences with 10,000 bootstrap resamples and seed 20261128. `[VERIFIED: common.py:120-169]`
- **Consistency lines (report only):** the median cosine between the fresh control vector and the stored vector of the same current chunk, and the share at or above 0.99 (does the Python text builder reproduce the site's embedding text); Recall@10 of the control arm beside the 0.861 of arm 0.
- **Size and price.** Price: USD 0.02 per million tokens, the committed price line of plan 10-07; the measurement plan reads the vendor page again on the day and writes its own price file. Bound: the content of all 62,797 chunks is 15,682,333 tokens. If every chunk were a later piece, with a 40-token path prefix `[ASSUMED: path length]` and a full 128-token lead-in in both treatments, the step would send about 18.2 M (control) + 26.2 M (L1) + 26.2 M (L2) = 70.6 M tokens, USD 1.41. The real number is a fraction of that: only later pieces with a non-empty lead-in are sent, and the exact token count is computed locally with `cl100k_base`, the model's own encoding, in the free task before the step.
- **Certain and under USD 3.00:** yes, by construction. The script takes a cap of USD 2.00, refuses a higher one, and reserves every batch against the cap before sending it, as `common.Spend` does `[VERIFIED: common.py:198-216; exp2.py:12, 59]`. The estimate line is the exact local count times the price, times 1.05. If that line is USD 2.00 or more, nothing is sent and the step becomes an owner checkpoint (a registered wait); it is never split.
- **Who starts it:** the session, automatically (D-21 exception): it changes no site, no database and no bucket, and its estimate is certain and under USD 3.00. Estimate line before, actual line after, both in the plan's record.
- **Not included:** a reranker. Voyage rerank on both pools of both arms would add up to about USD 0.60 (`rerank-3-lite`) or USD 1.49 (`rerank-3`) by the bound of plan 10-07 `[VERIFIED: prices-10-07.md, estimate lines]` and would put the worst case above USD 3.00. The capability arm on the site (rule G17-1) is where the reranker meets CAP-03.

## M-5. How such a plan is executed here (conventions to follow)

From plans 10-03 and 10-07 and their SUMMARYs:

| Convention | Source | Phase 9 measurement plan |
|------------|--------|--------------------------|
| Target check before any Management API or bucket call: the reference's SHA-256 prefix equals `aa0159ea` and the reference is neither the production nor the medical one | `eval/reports/phase-10-live/operations.md` header; `10-07-PLAN.md:68` | Same check, as a command of the Phase 9 helper |
| One line per call in an operations record (UTC time, method, endpoint kind, purpose, HTTP status), relayed to the orchestrator for the ledger | `operations.md` header and table | Own file `eval/reports/phase-09-live/operations.md`, purposes that start with the plan id |
| Registration proof: the gates file, configs and checks are committed, unchanged and on the remote branch; every script writes `git rev-parse HEAD` to `run-head.txt` before its first call | `10-GATES.md` V-12; `common.py:229-238` | Same, against `09-GATES.md` |
| Price file committed and pushed before the first paid step: `price <row> <provider> <model> <unit>: <usd>` lines read on the vendor page that day, never edited; estimate lines appended | `10-GATES.md` V-11; `prices-10-07.md` | `eval/reports/phase-09-live/prices-<plan>.md` |
| Usage lines, one JSON object per paid call: `step`, `provider`, `model`, `unit`, `quantity`, `reported_by: response`, no price; a response without usage stops the arm | `common.py:211-216`; `providers.py` | Same; file `eval/golden/private/legal/phase9/<name>/usage.jsonl` |
| Pre-call spend counter with a cap the script refuses to exceed | `exp2.py:12`; `common.py:206-210` | Cap USD 2.00 |
| Automatic step: estimate line before, `actual <step id>: $<amount>` after | `10-GATES.md` V-13; `10-03-SUMMARY.md` "Spend" | Same |
| Only `split: dev` items; the loader raises on any other split; the file hash is checked | `common.py:18-26` | Same loader |
| Private files under `eval/golden/private/` (git-ignored); the record holds counts, metrics, spend and readings only | `10-07-PLAN.md:69`; `baseline-eval.md:3` | Same; verify `test -z "$(git ls-files eval/golden/private)"` |
| Scripts in a scratch directory, a copy on `ops/orchestrator-briefs` under `eval-legal/`, no key, no corpus or item text | `baseline-eval.md:70`; `10-07-SUMMARY.md:24` | `eval-legal/phase-09/scripts/` |
| Fake mode: the scripts run end to end with no network into a scratch directory before any real start | `baseline-eval.md:59`; `exp2.py:8-11` | Same; it is the plan's RED-to-GREEN evidence, since no product test applies |
| Scratch virtual environment with pinned packages, listed in the SUMMARY | `baseline-eval.md:68` | Same pins |
| A table of container-only outputs with hash, "regenerated deterministically?" and cost to regenerate | `10-03-SUMMARY.md`, "Container-only outputs" | Same; containers do not survive (the 10-03 private files were lost, `baseline-eval.md:244`) |
| "What the result cannot show" section | `10-03-SUMMARY.md`; `baseline-eval.md:233-237` | Same |

**Reusable pieces, by copy into the Phase 9 scripts directory (no Phase 10 file is edited):** `common.py` (loader, `Corpus`, `resolve`, `item_metrics`, `bootstrap_ci`, `reading`, `Spend`, `prices`, `start`), `bm25.py` (`BM25`), `providers.py` (`embed` with retries and the usage rule), and from `exp2.py` the functions `batches`, `count_tokens`, `embed_all`, `rank_dense`, `rrf`, `evaluate`, `summarize`, `paired`. `[VERIFIED: files read at origin/ops/orchestrator-briefs]` The copies change four constants of `common.py`: `STEP`, `PREFLIGHT`, the price file path and the record path (`common.py:8, 11, 222, 225`).

**Phase 10 helper commands a Phase 9 plan can call unchanged (read-only):**

- `phase10_checks.py items --file <dev file> --split dev --sha-record eval/reports/phase-10-live/golden.md --sha-label 'dev file sha256' --count-record eval/reports/phase-10-live/golden.md --count-label 'dev items'`: the downloaded DEV half is the frozen one. `[VERIFIED: checks/phase10_checks.py:999-1008; 10-07-PLAN.md:109]`
- `phase10_checks.py miss-causes --ranks <exp2>/ranks.jsonl --misses <exp2>/misses.jsonl --record eval/reports/phase-10-live/baseline-eval.md`: the downloaded arm-0 rank file is the one the 10-07 record was written from. `[VERIFIED: 10-07-PLAN.md:163]`
- `sha`, `jsonl`, `nofn`: generic file checks. `[VERIFIED: phase10_checks.py:1011-1072]`

**Phase 10 helper commands a Phase 9 plan cannot use:** `preflight`, `auto-step`, `owner-started`, `spend`. They require the step id in the two lists of `.planning/research/legal/OWNER-STEPS.md` Part 6 and in `STEP_CAPS`, read the Phase 10 egress file, and `preflight` refuses every paid step once a record of `eval/reports/phase-10-live/` carries a phase outcome line without the owner's `after outcome: run ...` line. `[VERIFIED: phase10_checks.py:104-118, 289-310, 626-640, 701-730]` Such a line stands today: `legal scorecard: not built (no real set, G14)`. `[VERIFIED: eval/reports/phase-10-live/real-set.md:38-39]`

**What the Phase 9 measurement needs of its own:** a helper `checks/phase9_checks.py` in the Phase 9 directory (standard library only, read-only, no network), registered with `09-GATES.md` and written by this planning run or by the first task of the measurement plan before any run. Commands: `target` (the hash-prefix check), `registered` (gates, helper and price file committed and pushed; a run-head file descends from the gates commit), `export` (each downloaded file's SHA-256 equals its `MANIFEST.json` entry), `estimate` and `spend` (usage times the price file at the starting commit, against the cap and against the estimate line), `patterns` (the record's pattern hash equals the private file), `reading-a` (recomputes every outcome line of G9A from the saved numbers file), `no-text` (no private file tracked, no product or package path changed). Records go to `eval/reports/phase-09-live/` and never into `eval/reports/phase-10-live/`, which the Phase 10 helper scans.

## M-6. One plan or three for the readings of A, B and C

**Recommendation: one measurement plan, one scripts directory, one container.**

- B's reading (`version@1` with an as-of candidate restriction) needs only a mask on scores that can be recomputed locally: BM25 is local, and the dense scores come from saved vectors (`vectors-baseline.npy`, `cache-arm0-hist.npz`, `cache-arm0-q.npz`). C's reading (an exact reference leg from the tenant's reference patterns, `ref_exact@1` on the 27 `norm_reference` items) is pattern matching and a lookup on the stored section path. Both are free. `[ASSUMED]` as to the exact definitions, which the other two researchers write; the cost statement holds for any reading that sends no text to a provider.
- An executor works in a fresh container, and nothing private survives it. Three plans would download the export three times (the baseline vectors alone are 41,878 x 1,536 float32, about 257 MB) and repeat the target check, the hash checks and the scratch environment.
- Shared tooling: the loader, the `Corpus` class, the metrics and the bootstrap are the same for all three readings.
- Cost of the whole plan: free except the A simulation, at most USD 2.00, expected well under USD 1.00.
- Shape: task 1 setup (target check, registration proof, downloads with hash checks, price file, record header, pattern file hash); task 2 the free readings (A structure and association, the BM25 simulation, the B reading, the C reading); task 3 the paid A simulation and the outcome lines; task 4 a closing checkpoint that sends the summary and, only on the owner's `go`, uploads the result files to the private bucket. A bucket upload is "any write to a hosted database or bucket" (D-21), so it is the owner's; without the go the task records `upload: not made (no owner go)`, lists the container-only files, and the plan closes.

---

# Part 2: the proof, CAP-10

## P-1. The fixture system as it is

- **Two fixture modes.** `prechunked`: the documents of `eval/fixtures/corpus/` are written as pre-cut ready rows (`<!-- chunk -->` markers). `ingest`: the documents of `eval/fixtures/ingest/` go through the unified pipeline. `[VERIFIED: eval/harness/run-smoke.mts:47-52; eval/harness/corpus.mts:177-220; eval/fixtures/ingest/ listing]`
- **Golden files.** `eval/fixtures/golden.jsonl` (571 items, set `fixture`, version 14) and, for ingest mode in addition, `eval/fixtures/ingest/golden-ingest.jsonl` (set `fixture-ingest`, version 16). Each has a manifest with one hash per item; CI fails on an unversioned change ("Golden-set manifests match the fixture golden files"). `[VERIFIED: eval/fixtures/golden.manifest.json; eval/fixtures/ingest/golden-ingest.manifest.json:3-4; .github/workflows/pr-smoke.yml:300]`
- **Committed baselines.** Eight files under `eval/baselines/` (`fixture-baseline.json`, `fixture-ingest-baseline.json`, `fixture-voice-baseline.json`, `fixture-domain-baseline.json`, three `fixture-local-stats-*`, `fixture-v2-budget-off-baseline.json`). A baseline names the golden hash, the manifest hash, the corpus hash and holds three runs per item. `[VERIFIED: eval/baselines/ listing; eval/baselines/fixture-baseline.json keys]` Recorded with `python -m rag_eval.baseline record --runs 3 --out <file> [--fixture-mode ingest] [--run-config <file>] [--golden <file>] [--corpus <dir>]`. `[VERIFIED: eval/src/rag_eval/baseline.py:260-271]`
- **CI smoke tiers.** `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate`, then `jq -e '.paired.all_zero == true' eval/out/smoke/gate.json`; the same in ingest mode and with an explicit legacy run config. `[VERIFIED: .github/workflows/pr-smoke.yml:325-338]`
- **Noise band.** `eval/config/noise.json`: `floor` 0.02, `k` 3, gated slice prefixes `overall`, `language:`, `category:cross_lingual`, `pair:`, `category:table_split`, `category:version_compare`, `category:scoped_compound`; metrics `recall_at_5`, `recall_at_10`, `mrr`, `all_evidence_recall_at_5`, `all_evidence_recall_at_10`, `subq_coverage_at_5`, `subq_coverage_at_10`, `correct_refusal_rate` (higher) and `false_refusal_rate` (lower). `[VERIFIED: eval/config/noise.json]` Comparison specs add `no_slice_drop_rule: { "version": 2, "min_gate_n": 10 }`: a slice with fewer than 10 scored items is reported, never gated. `[VERIFIED: eval/config/phase54-comparison.json; eval/src/rag_eval/phase_compare.py:123-126, 508-517]`
- **`rag_eval.gate`.** `--report --baseline --noise --out [--gates eval/config/quality-gates.json] [--gates-mode enforce|report] [--manifest]`; exit 10 noise band, 11 ceiling or floor, 12 composition. `[VERIFIED: eval/src/rag_eval/gate.py:818-829; AGENTS.md section 6, Phase 5.3]`
- **How a phase proves "all off equals the baseline".** Three mechanisms, all in use:
  1. `python -m rag_eval.phase_compare --spec eval/config/phase*-comparison.json --out eval/reports/phase-*`: a run with no switch and the checks `gate` and `paired_all_zero` against `eval/baselines/fixture-baseline.json` and `fixture-ingest-baseline.json`. Built-in checks: `paired_all_zero`, `retrieval_unchanged`, `no_slice_drop`, `citation_validity`, `gate`, `report_only`; check objects: `absolute_zero`, `below_limit`, `category_noise`, `retrieval_unchanged` with `exclude_categories`, `latency_budget`, `equal_runs`, `slice_hold`, `refusals_unchanged`. A run may name `baseline_run`, an earlier run of the same fixture mode, in place of the committed baseline. `[VERIFIED: eval/src/rag_eval/phase_compare.py:1443-1451, 1655-1666, 1681-1692; eval/config/phase54-comparison.json]`
  2. `tests/rag-e2e/defaults-equal-phase*.test.mts`: a probe file (`phase54-defaults-probe.mts`, 1,058 lines) drives the eval, chat, embed and voice-rag entry points, the security block of the retrieval config hash and the ingestion scan under the default environment and under a recommended run config, in both deployment modes, and compares with a reference JSON that was recorded "in a detached worktree of a commit without this phase whose fixture inputs equal HEAD's"; "It is never recorded at HEAD". `[VERIFIED: tests/rag-e2e/defaults-equal-phase54.test.mts:22-37]`
  3. The retrieval configuration hash gains a key only for a non-default value ("present only when non-default (spread of a conditional object), so every recorded hash stays byte-identical"); tests hold recorded hash literals. `[VERIFIED: .planning/phases/05.4-prompt-injection-defense-layer-2/05.4-05-SUMMARY.md, "patterns"; src/lib/rag/v2/config-hash.ts:296]`
- **"No new column holds a value" is already a test.** `tests/rag-e2e/phase32-all-off.test.mts` ingests the fixture corpus inline and through the queue with the Phase 3.2 variables absent and asserts: "every `documents` / `document_chunks` column this phase or a later one added holds its default, apart from the additive fields", and "no table created after the phase began holds a row". Exceptions are explicit lists in the test: `ADDITIVE_COLUMNS`, `ADDITIVE_JSON_KEYS`, `MIGRATION_SEEDED_TABLES`, `MIGRATION_SEEDED_NEW_TABLES`. `[VERIFIED: tests/rag-e2e/phase32-all-off.test.mts:31-44, 137-149, 163-172]` Any Phase 9 migration is covered by this test the moment it lands. Its default-value parser knows only `NULL`, an empty array (`'{}'::<type>[]`), a text array literal, `false` and `true`, and throws on any other default ("no rule for the default ..."). `[VERIFIED: phase32-all-off.test.mts:62-68]`
- **Run config and request options.** A run config (`eval/config/runs/*.json`) is `{ name, env, overrides, chunking_profiles }`; its `env` keys must be in `RUN_CONFIG_ENV_ALLOWLIST`, built from per-phase tables such as `PHASE54_SWITCH_VALUES`; any other key is refused. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/eval_run.py:479-483; eval/harness/run-config.mts:168, 196, 277-287]` The request options of a run are: `cache_seed_answer`, `citations`, `degrade`, `disabled_stages`, `domain_control_leg`, `embedding_bindings`, `embedding_profile`, `generator_model`, `groundedness`, `max_results`, `organization_id`, `query_framework`, `query_layer`, `query_params`, `query_transforms`, `retrieval_filters`, `retrieval_overrides`, `semantic_cache`, `stage_timeouts_ms`, `user_id`. `[VERIFIED: eval/baselines/fixture-baseline.json, "request_options" keys]` Per item, the golden item's own `retrieval_filters` travel with its request: the `version_compare` items carry `"versions": "all"`. `[VERIFIED: eval/fixtures/golden.jsonl, item en-version-compare-001]`
- **Eval clock.** `eval/config/eval-clock.json`, `fixture_now` `2026-11-28T12:00:00Z`: date-relative items resolve against this instant in in-process runs. `[VERIFIED: eval/config/eval-clock.json]` Point-in-time fixture items must use explicit dates, or relative dates that are stable against this instant.

## P-2. The golden item contract and how a version is named

- The contract is Pydantic in the sidecar, `rag-sidecar/src/rag_sidecar/contracts/golden.py`, exported to JSON Schema and generated Zod (`npm run gen:schemas`; CI job "Committed output must equal regenerated output"). `[VERIFIED: golden.py:254-321; package.json:49; pr-smoke.yml schema-parity job]`
- `GoldenItem` fields that matter here: `category` (a closed list of 30 values: `multi_turn`, `compound`, `exact_term`, `table`, `scanned`, `no_answer`, `general`, `colloquial`, `ambiguous`, `typo`, `cross_lingual`, `selective_filter`, `injection`, `injection_evasive`, `cache_paraphrase`, `cache_near_miss`, `small_talk`, `table_split`, `duplicate_flood`, `identifier_near_miss`, `templated_collection`, `implicit_condition`, `partial_answer`, `stale_version`, `off_topic_context`, `multi_step_calc`, `context_overflow`, `version_compare`, `scoped_compound`, `glossary`), `gold_evidence: list[GoldSpan]`, `retrieval_filters: RetrievalFilters | None`, `tags: list[str]`, `provenance` (`synthetic_fixture` for fixtures), `split` (`dev` or `test`). `[VERIFIED: golden.py:16-47, 62-65, 254-268]`
- `GoldSpan` is `document`, `section`, `quote` and an optional `document_id` (a UUID). `[VERIFIED: golden.py:74-80]`
- A retrieved chunk matches a span when its document name equals `span.document` (case folded) and the normalised quote is contained in the normalised chunk text. `document_id` is not read. `[VERIFIED: eval/src/rag_eval/matching.py:11-17]`
- So **evidence names a version through a quote that is distinct in that version**. The existing two-version items do exactly this: two spans of the same document name whose quotes differ by one value. `[VERIFIED: eval/fixtures/golden.jsonl, item en-version-compare-001]`
- `VersionsSpec` (`current`, `stale`, `historical`) cannot describe two versions of one lineage: its validator refuses when both spans name the same document ("current and stale must come from different documents"). `[VERIFIED: golden.py:193-208]` Versions of a fixture lineage share one file name. `[VERIFIED: eval/fixtures/corpus/en/versioned-note.v1.en.md, fixture-meta "filename"]`
- `RetrievalFilters` has `date_range`, `sources`, `document_ids`, `doc_types`, `languages`, `invoice`, `current_only`, `versions`, `scopes`, `include_untagged`, `attributes`. There is no `as_of` yet. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/retrieval.py:292-319]` Capability B adds it; a golden item then carries it in `retrieval_filters` with no change to the item contract.
- A trace records `candidates`, `kept`, `used_documents`, the `context` string, `retrieval_versions` and `retrieval_config_hash`; an item result records `first_hit_rank`, `spans_hit_at_5`, `spans_hit_at_10`. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/eval_run.py:369-389; contracts/report.py:63-76]`

## P-3. The neutral synthetic fixture: recommended layout

**Recommendation: a fifth isolated fixture tenant with its own golden file.**

Precedent for the tenant: Phase 6.2's isolated tenants. An `IsolatedTenantDescriptor` names a corpus directory with a `manifest.json` beside it and a reserved fixture user; the loader exists for both modes (`loadIsolatedPrechunkedTenant`, `loadIsolatedIngestTenant`); the manifest already carries `effective_dates` per corpus path (`from`, `to`), written through `rag_set_document_effective_dates(..., 'extracted', NULL, NULL)`; versions of one lineage are fixture-meta `lineage` and `version`, ingested oldest first in ingest mode so that each later upload publishes over the one before. `[VERIFIED: eval/harness/q62-fixtures.mts:46-59, 107, 244-258, 266-275, 308, 356; eval/harness/corpus.mts:52-59, 134-141; eval/fixtures/q62-compare-corpus/manifest.json "effective_dates"]` The reason those documents sit in a tenant of their own is stated in the file: "They would act as distractors for the existing items, so they load into an isolated fixture tenant ... Every other item runs against the main fixture tenant unchanged." `[VERIFIED: q62-fixtures.mts:13-19]`

Proposed files (names are the planner's):

| Path | Content |
|------|---------|
| `eval/fixtures/cap-corpus/{en,it,zh}/*.md` | per language: one document in three versions of one lineage (`lineage`, `version` 1 to 3, one `filename`), made of nested numbered units (two levels of numbered headings, numbered and lettered lines inside), with cross-references between units; one or two further single-version documents that the first one cites and that cite it back; every unit an item asks about states an invented value that differs in every version |
| `eval/fixtures/cap-corpus/manifest.json` | `effective_dates` for the three versions (two closed periods and one open); the tenant data of the fixture tenant in the product formats that B and C define: document keys and aliases, reference patterns with named groups and the key template, validity fields as an import row carries them; per asked unit the quote of each version (read by the gate module, see P-5) |
| `eval/fixtures/cap/golden.jsonl`, `golden.manifest.json`, `split-manifest.json` | the items, their manifest (`python -m rag_eval.golden_set`), their split |
| `eval/harness/cap-fixtures.mts` | the descriptor, the routing predicate (a tag such as `cap_fixture`), and the seeding of the tenant data through the phase's own service-role writers |
| `eval/config/runs/cap-*.json` | run configs: reference (v2 with the prerequisites, CAP switches off), one per switch, all on |
| `eval/baselines/fixture-cap-baseline.json`, `fixture-cap-ingest-baseline.json` | optional: a committed baseline of the fixture set for a CI regression step |

**Why an own golden file and not the main one.** Items appended to `eval/fixtures/golden.jsonl` change its hash, so every baseline of the set is recorded again. Plan 06.2-52 did that: it copied the six baselines to `eval/baselines/history/<name>.pre-06.2-52.json`, re-recorded each, re-fitted the fixture score calibration files, and carried the stop codes `pre_existing_item_moved`, `baseline_not_deterministic` and `floor_refit_moved_items`. `[VERIFIED: .planning/phases/06.2-query-layer-additions/06.2-52-PLAN.md:7-19, 134, 187]` One such run was halted on `pre_existing_item_moved`. `[VERIFIED: .planning/phases/06.2-query-layer-additions/06.2-57-SUMMARY.md:8, 211-225]` With an own golden file the main golden set, the main corpus and all eight baselines stay byte-identical for the whole phase, so "both fixture modes equal the committed baselines" is checked against files this phase never rewrote. `npm run test-rag` takes `--golden`, `--corpus`, `--baseline`, `--golden-manifest` and `--fixture-mode`. `[VERIFIED: eval/harness/run-smoke.mts:47-52, 60-78, 327]` `[ASSUMED]` that a custom `--golden` run loads an isolated tenant the same way the default run does in both modes; the first harness task must show it with a tracer run before any item is written.

**Golden items now (D-11, D-13; unit-citation items wait for A):**

- Point-in-time: a question about the value of one unit at a date, `retrieval_filters.as_of` set to a date inside one version's period; gold evidence is the quote of that version. Dates inside the first, the second and the open third period; one date before the first period (expected: nothing of the lineage is retrieved; a `no_answer` item); a control item without `as_of` (expected: the current version, as today).
- Reference lookup: a question that names a unit by a reference; gold evidence is that unit of the current version. Two spellings of the same reference as two items with the same gold span; a reference through an alias of the document key; a reference that resolves to no key (expected: retrieval equal to the reference run); a reference combined with `as_of` (expected: the named unit in the version valid on that date).
- Expansion (its own switch): a question whose answer needs a unit that the top result cites; gold evidence in both units. A no-answer item whose only link to the corpus is a cited unit (expected: refused, because appended context is never evidence for the refusal decision, D-27).
- Category and tags: an existing category (`exact_term` for the reference items, `general` for the point-in-time items, `no_answer` for the controls) plus tags `feature:point_in_time`, `feature:reference_lookup`, `feature:reference_expansion` and the routing tag. No contract change. The gap analysis reached the same conclusion: "The existing categories ... plus `tags` are enough; no contract change is proposed". `[VERIFIED: .planning/research/legal/GAP-ANALYSIS.md:39]`
- Count: at least 12 `dev` items per feature tag, so that every gated tag clears the minimum of the registered rule (the precedents use 10: `"min_dev_items": 10`, `"min_gate_n": 10`). `[VERIFIED: eval/config/phase33-gates.json:9-11]`

**What the harness needs, kept to the minimum:**

1. One more isolated tenant in `eval/harness/run-eval.mts` (the fourth one was added by plan 06.2-57 at about ten call sites; its tests are `tests/eval-q62-compare-routing.test.ts`, `tests/rag-db/q62-compare-tenant.test.mts`, `tests/rag-db/q62-fixture-isolation.test.mts`). `[VERIFIED: eval/harness/run-eval.mts:165, 599-912, 1553-1561]`
2. Seeding of the fixture tenant's data in both modes. In prechunked mode validity dates, document keys, aliases and patterns are written through the phase's writers after the rows exist. In ingest mode the validity fields ride on the ingest input, which is the CAP-04 path itself, and the keys are built by the rebuild command of CAP-07.
3. The new switches in `RUN_CONFIG_ENV_ALLOWLIST` (C-1).
4. No new metric in the eval report. The gate module reads the run's `report.json` and `traces.jsonl` and the fixture manifest: a point-in-time item passes when its gold span is hit and no kept chunk of its lineage contains the quote of another version. `[ASSUMED]` that `kept` or `context` in the trace is enough to see another version's quote; the gate module's first test fixes this.

**Rules that apply to the fixture text.** Fixtures use invented neutral nouns (D-25); the existing fixtures show the style ("drovask gauge", "Tarn depot rules"). `[VERIFIED: eval/fixtures/corpus/en/versioned-note.v1.en.md; eval/fixtures/q62-compare-corpus/en/q62c-rules-tarn.v1.en.md]` `scripts/ci/check-language-literals.mjs` scans `src`, `rag-sidecar/src`, `eval/src` and `scripts` and exempts path segments `tests` and `fixtures`, so fixture files are not scanned, but `eval/harness/cap-fixtures.mts` is not under an exempt segment: `[VERIFIED: scripts/ci/check-language-literals.mjs:11-15, 34-38]` the harness file must take its language list from the registry, as `corpus.mts` does with `CORPUS_LANGUAGES`.

## P-4. Two-tenant isolation tests

- **How a test database is built.** `createEmptyFixtureDatabase` / `createFixtureDatabase` of `eval/harness/pglite-supabase.mts` give a PGlite database for a `DeploymentMode`; migrations apply in the order of their name without the mode suffix, a common file before its mode file. `[VERIFIED: eval/harness/migrations.mts:10-36; tests/rag-db/phase33-two-tenant.test.mts:9]` A new migration file is picked up by every test database automatically.
- **The pattern to copy:** `tests/rag-db/phase33-two-tenant.test.mts`. Both modes (`MODES: ['multi-tenant', 'single-tenant']`); the parent process covers the SQL surface (catalog, key-mode refusal, writers, resolver); one child process per mode covers loader caches and the stage through the eval route and prints one JSON report of ids and counts; test data is invented ("keys like alpha_code, two tenants a and b"). `[VERIFIED: tests/rag-db/phase33-two-tenant.test.mts:11-45]` It runs in about 81 seconds. `[VERIFIED: scripts/ci/test-durations.json]`
- **Single-tenant mode has no second tenant.** The precedent of this phase's own plan 09-01: "an assertion about a second tenant runs in multi-tenant mode only ..., is marked so in the plan, has a single-tenant counterpart, and cannot skip in multi-tenant mode". `[VERIFIED: 09-VALIDATION.md, row D-07]` The single-tenant counterpart is the key-mode refusal: a `u:` or `o:` key is refused by `rag_assert_tenant_key` in single-tenant mode.
- **Catalog tests every SQL plan runs** (executor brief, "SQL/migrations": "run ONLY the rag-db files for the tables/functions you touched, plus tests/rag-db/*grants*, *search-path* and schema-equality, in the foreground, both modes"): `base-invoker-grants`, `hybrid-grants`, `lexical-stats-grants`, `purge-grants`, `search-rpc-grants-pglite` (and `tests/rag-search-rpc-grants.test.mts`), `search-path-empty`, `definer-search-path-pglite`, `schema-equality` (about 314 s). `[VERIFIED: tests/rag-db/ listing; scripts/ci/test-durations.json; origin/ops/orchestrator-briefs:briefs/executor-brief.md:49]` `schema-migrations.test.mts` takes about 862 s and is left to the merge train.
- **Access canary and sentinel.** `tests/rag-db/access-canary-matrix.test.mts` (every leg, both modes, three languages) is a release gate. `tests/rag-db/access-catalog-sentinel.test.mts` fails for any public function that reads a content table and can return content unless it is listed as FILTERED (takes `p_access_keys` and `p_access_all`, one overload, source names `access_groups`, raises `access_scope_required` without keys while enforcement is on), GUARDED, PENDING or EXEMPT with a reason. `[VERIFIED: tests/rag-db/access-catalog-sentinel.test.mts:9-20]` A new reference leg or expansion function must be added to FILTERED by the plan that creates it, and the canary matrix gets a row for the new leg.
- **Filter parity.** A migration that adds a filter parameter to `hybrid_search_chunks` must add it to `rag_bm25_search_chunks` (`tests/rag-db/bm25-filter-parity.test.mts`, about 3 s). `[VERIFIED: AGENTS.md section 6, Phase 4.4; scripts/ci/test-durations.json]`
- **Purge.** `tests/rag-db/purge-store-coverage.test.mts` finds every public table that references a document, chunk or parent by foreign key, or has a column named like `document_id`, `chunk_id`, `lineage_id` (singular or plural, any prefix) or `source_key`, and requires each to be a purge step, a cascade or an exempt entry with a reason. `[VERIFIED: tests/rag-db/purge-store-coverage.test.mts:14-50]` Each new store adds `rag_purge_hook_<name>(p_tenant_key, p_lineage_id, p_document_ids)` or an inventory row, plus a test of its own in the style of `tests/rag-db/phase33-purge.test.mts`. A table keyed only by tenant and a key string (an alias table, a pattern table) is not caught by the column rule: `rag_identifier_patterns` is an explicit EXEMPT entry today. `[VERIFIED: purge-store-coverage.test.mts:25]` The plan must decide exempt-with-reason or a tenant delete function for each such table.
- **Recommended file:** `tests/rag-db/phase9-two-tenant.test.mts`, both modes, covering for tenants A and B: patterns, key templates, aliases, document keys, chunk keys and cited keys, import-supplied validity; the reference leg and the expansion called with A's scope never return a row of B even when B holds the same key string; `as_of` with A's scope never returns a version of B; the key rebuild command for A changes no row of B; every new function is refused to `anon` and `authenticated`.

## P-5. Gate files and the gate module

Three precedents, one shape:

| Phase | Spec files | Evaluator | What it registered |
|-------|-----------|-----------|--------------------|
| 3.3 | `eval/config/phase33-comparison.json` (runs) and `eval/config/phase33-gates.json` (gates; "committed once and never edited: a later failing gate is a result, never a reason to change a number here") | `python -m rag_eval.phase33_gate evaluate --spec ... --reports <dir>` (749 lines) | `off_identity` over `tpl-all-off-prechunked` and `tpl-all-off-ingest`; tag gates with thresholds (`named_document`: `recall_min` 0.95, `wrong_document_at_1_max` 0.05, `cited_asked_document_min` 0.9; `variant` min 0.85; `quantity` min 0.9); a control (`boilerplate_share` with `control_min`); `no_other_slice_drop` over pairs `tpl-recommended-*` against `tpl-v2-off-*` with `exclude_categories`; report-only single-switch pairs `[VERIFIED: eval/config/phase33-gates.json; eval/src/rag_eval/phase33_gate.py:95-174]` |
| 4.4 | `eval/config/phase44-comparison.json` (runs and gates in one file) | `python -m rag_eval.phase44_gate --spec ... --out ...` | `off_identity` in both modes with `off_env`; `on`: pairs against a reference run, "no overall, language or category slice beyond the noise band on Recall@5, Recall@10 and MRR, zero paired differences on correct and false refusal"; an absolute gate (`min_mean_overlap` 0.95); report-only pairs `[VERIFIED: eval/config/phase44-comparison.json]` |
| 5.4 | `eval/config/phase54-comparison.json` (schema version 2) | `python -m rag_eval.phase_compare --spec ... --out ...` | `all-off`: `gate` and `paired_all_zero`; switch runs: `gate`, `absolute_zero` on named paths, `category_noise` with `exclude`, `retrieval_unchanged` with `exclude_categories`; a `baseline_run` for a pair that the committed baseline cannot serve; `report_only` arms `[VERIFIED: eval/config/phase54-comparison.json]` |

**Recommendation for Phase 9:** two committed files and one small module.

- `eval/config/phase9-comparison.json` (schema version 2, run by `rag_eval.phase_compare` on the main golden set): `all-off-prechunked` and `all-off-ingest` with `gate` and `paired_all_zero`; a reference pair per mode (v2 with `RAG_LEXICAL_SEARCH=true` and `RAG_VERSION_SCOPE=true`, CAP switches off, checks `report_only`) and an all-on run per mode that names it as `baseline_run`, with `gate`, `retrieval_unchanged` and `refusals_unchanged`. The main tenant holds no pattern, alias, key or `as_of` request, so with every switch on its retrieval must not move at all.
- `eval/config/phase9-gates.json` plus `eval/src/rag_eval/phase9_gate.py` in the Phase 3.3 shape, over runs of the fixture's own golden file: tag gates for the three feature tags, the control reading with the switches off, `no_other_slice_drop` between the all-on run and the reference run of the fixture set with the feature tags excluded.
- The numbers are written into `09-GATES.md` by this planning run; the plan that creates the two files copies them and never edits them afterwards.

## P-6. What the proof cannot reuse

- `rag_eval.phase_compare` runs take a base run config and harness flags from a closed list; a run on another golden file is not in its run model. `[VERIFIED: eval/src/rag_eval/phase_compare.py:1681-1692]` The fixture runs are therefore started with `npm run test-rag -- --golden ... --run-config ... --out eval/out/phase-09/<run>` and read by the gate module from `--reports <dir>`, as `phase33_gate` reads its run directories.
- The red-team corpus rule ("invented neutral nouns only and never domain example strings", AGENTS.md section 6) is about `eval/fixtures/red-team/attack-corpus.jsonl`; D-25 extends the same rule to every fixture of this phase. No attack item is needed here.

---

# Part 3: cross-cutting

## C-1. Switch scaffolding and config sync

**Every place a new switch appears** (verified on `RAG_INJECTION_RULE_SET`, added by plan 05.4-05, and `RAG_VERSION_SCOPE`):

| # | File | What | Evidence |
|---|------|------|----------|
| 1 | `scripts/init-env.js` | a line under its `# RAG: <group>` banner | `[VERIFIED: scripts/init-env.js:644, 899]` |
| 2 | `src/lib/env.ts` | `NAME: process.env.NAME || '<default>'` | `[VERIFIED: src/lib/env.ts:205, 271]` |
| 3 | `scripts/config-server.js` | three templates, each with the default | `[VERIFIED: scripts/config-server.js:683, 761, 1765, 1840, 2335, 2410]` |
| 4 | `scripts/rag/env-manifest.json` | a `managed` entry: `name`, `status`, `knownGaps`, `ragAffecting`, `group`, `label`, `type` (`bool`, `enum`, `number`, `string`, `secret`, `url`), `options`, `requires`, `default`, `help` | `[VERIFIED: scripts/rag/env-manifest.json entries RAG_INJECTION_RULE_SET, RAG_VERSION_SCOPE; scripts/check-config.mjs METADATA_TYPES]` |
| 5 | `config/rag/settings-classification.json` | `{ name, side, mechanism? }`; `side` is `ingestion`, `query` or `both`; an ingestion-side entry names one of ten mechanisms (`reparse`, `rechunk`, `relex`, `reembed`, `recaption`, `retranslate`, `reindex_tables`, `reindex_identifiers`, `recluster`, `rescan`) | `[VERIFIED: scripts/ci/check-settings-classification.mjs:11-13]` |
| 6 | `eval/config/rag-eval-env.json` | the eval pin: the variable at its default; `tests/eval-env-pin.test.ts` compares the file with the derived pin | `[VERIFIED: eval/config/rag-eval-env.json:100, 236; tests/eval-env-pin.test.ts:11-15]` |
| 7 | `src/lib/rag/config-gate/rag-affecting.generated.json` | regenerated with `node scripts/check-config.mjs --write-rag-affecting` | `[VERIFIED: scripts/check-config.mjs:23-24, 344-348]` |
| 8 | `README_RAG_PIPELINE.md` | the generated switch tables, rewritten with `node scripts/rag/gen-pipeline-doc.mjs`; `tests/rag/rag-pipeline-doc.test.ts` fails when the generated region differs from the manifest | `[VERIFIED: scripts/rag/gen-pipeline-doc.mjs:2-3, 107-143; tests/rag/rag-pipeline-doc.test.ts:37]` |
| 9 | `src/lib/rag/config.ts`, `src/lib/rag/deps.ts` | the typed field, `parseBooleanSwitch(...)`, the prerequisite check with one `[RAG Config]` warning (`problem(warnings, '<code>', '<text>', {...})`), the entry in the settings list near line 1406; `readRagEnvInput` passes `process.env.NAME ?? env.NAME` | `[VERIFIED: src/lib/rag/config.ts:416-422, 1282-1307, 1406-1412; src/lib/rag/deps.ts:156-162]` |
| 10 | `src/lib/rag/v2/config-hash.ts` | a hash key that is present only for a non-default value | `[VERIFIED: src/lib/rag/v2/config-hash.ts:296; 05.4-05-SUMMARY.md "patterns"]` |
| 11 | `eval/harness/run-config.mts` | a `PHASE9_SWITCH_VALUES` table spread into `RUN_CONFIG_ENV_ALLOWLIST` and into the value check | `[VERIFIED: eval/harness/run-config.mts:168, 196, 224-234, 296-312]` |
| 12 | `tests/rag-e2e/defaults-equal-phase54.test.mts` | its `LATER_PIN_ADDITIONS` map lists every eval-pin variable added after its reference commit; a new pin entry that is missing there fails the test | `[VERIFIED: tests/rag-e2e/defaults-equal-phase54.test.mts:54-61, 160-173]` |
| 13 | `.env.local` | created from `scripts/init-env.js`; not committed | AGENTS.md section 4 rule 5 |
| 14 | ingestion-side readers | `src/lib/rag/ingest/config.ts` (`loadIngestConfig`) and `src/lib/rag/ingest/deps.ts` for a switch that the ingest path reads | `[VERIFIED: 05.4-05-SUMMARY.md, key-files modified]` |

Not edited: `scripts/config-ui/index.html` and `scripts/config-ui/rag-panels/*`. Plan 05.4-05 states "New switches appear in the Config UI only as generated rows of the RAG pipeline settings section; no file under scripts/config-ui is edited" and proved it with `tests/ui/config-phase54-switches.test.ts`, which loads the real manifest and the real `index.html` body through `tests/ui/helpers/rag-pipeline-harness`. `[VERIFIED: 05.4-05-PLAN.md, must_haves and prohibitions; tests/ui/config-phase54-switches.test.ts:1-45]` `RAG_INJECTION_RULE_SET` appears in no file under `scripts/config-ui/`. `[VERIFIED: grep this session]`

**The UI gate.** `node scripts/ci/check-frontend-design-summary.mjs <phase dir>` treats a plan as a UI plan when its `files_modified` or its SUMMARY `key-files` name a path under `scripts/config-ui/`, `src/components/`, an App Router `page` or `layout`, or a `.css` file; with no such path in the phase it prints "SKIP (no UI surface in phase)". `[VERIFIED: scripts/ci/check-frontend-design-summary.mjs:23-31, 62-78]` Phase 4.4 did edit `scripts/config-ui/index.html` (plan 04.4-01) and then needed a `## Design skills` section in the SUMMARY of every UI plan; one was added after the fact to pass the gate. `[VERIFIED: .planning/phases/04.4-true-bm25-lexical-scoring/04.4-06-SUMMARY.md:81]` **Use the Phase 5.4 route:** generated rows only, no UI path in any `files_modified`, no UI-SPEC, and a test `tests/ui/config-phase9-switches.test.ts` in the 5.4 shape. If any plan must touch a file under `scripts/config-ui/` after all, that plan carries the `## Design skills` section and runs the gate.

**Check scripts** (executor brief, "Always"): `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`. CI also runs `node scripts/ci/check-migration-numbers.mjs`, `node scripts/ci/check-identifier-domain-words.mjs`, `node scripts/check-release-defaults.mjs` and `node scripts/rag/gen-vendor-doc.mjs --check`. `[VERIFIED: .github/workflows/pr-smoke.yml, job ts-checks]`

**Classification of the four switches (recommendation).**

| Switch | Side | Reason and precedent |
|--------|------|----------------------|
| `RAG_AS_OF_FILTER` | `query` | a retrieval filter; `RAG_VERSION_SCOPE` and `RAG_EFFECTIVE_DATES` are `query` `[VERIFIED: config/rag/settings-classification.json]` |
| `RAG_REFERENCE_EXPANSION` | `query` | acts after rerank |
| the switch for import-supplied validity (name is capability B's) | `query` | it changes no stored chunk content and needs no rebuild; `RAG_EFFECTIVE_DATE_LLM_EXTRACT`, `RAG_UPLOAD_APPROVAL` and `RAG_DOC_ATTRIBUTES`, which also act at ingestion without a rebuild mechanism, are `query` `[VERIFIED: same file]` |
| `RAG_REFERENCE_KEYS` | `both`, with a mechanism | keys are stored on chunks and rebuilt by a command; `RAG_IDENTIFIER_INDEX` is `ingestion` with `reindex_identifiers`, `RAG_TABLE_LOOKUP` is `both` with `reindex_tables` `[VERIFIED: same file]`. The mechanism is an open question (Open Questions 3) |

**One early plan for all switches, or one per capability: one early plan.** Eleven of the files above are shared by every switch (the three templates of `scripts/config-server.js`, `scripts/init-env.js`, `src/lib/env.ts`, the manifest, the classification, the eval pin, the generated file, the generated README region, `src/lib/rag/config.ts`, `deps.ts`, `run-config.mts`, the `LATER_PIN_ADDITIONS` map). Two executors that each add a switch in the same wave edit the same lines of all of them, and two of the files are generated from the manifest, so a merge is a regeneration, not a text merge. One plan in wave 1 adds the four switches inert: defaults, readers, prerequisite warnings, the conditional hash keys, the run-config table, the generated rows and their tests. Every later plan of B and C reads a typed config field and touches none of these files. `RAG_UNIT_LOCATORS` is not added (D-19: not built in this run).

## C-2. What the executor rules require of every plan

From `origin/ops/orchestrator-briefs:briefs/executor-brief.md`; every plan must state the following in its text.

- **Depends-on SUMMARYs exist** on the branch before any code change (line 15).
- **Security** (lines 23-24): "New SQL functions: SECURITY DEFINER only when needed; `SET search_path = ''` with schema-qualified names; revoked from PUBLIC, anon and authenticated; granted to service_role; the tenant is resolved in SQL."
- **Off equals today** (line 26), with the list of behaviours that must not move.
- **Config sync** (line 27): "sync them to the five places listed in AGENTS.md and to scripts/rag/env-manifest.json."
- **No live calls** (line 28): "Live API checks are operator actions: record them, don't run them."
- **Migration scan and placeholder** (line 89): `git fetch origin '+refs/heads/*:refs/remotes/origin/*'`, list the numbers of every origin branch with the loop the brief gives, take the next free number, "commit the file at once and push it". For this phase: above 1033, 1034 taken, 1019 reserved (D-23). The plan names the migration by role and a candidate number.
- **Domain neutrality** (line 32) and D-25.
- **TDD** (line 34): "a RED commit must fail on assertions, not on module-not-found"; every bug fix gets a test that fails on the old code (line 25).
- **Gates, always** (lines 45-47): `npx next typegen && npx tsc --noEmit -p tsconfig.json` with 0 errors; `npx vitest run` on the test files added or changed plus every test file that imports a changed module (the full run only when shared code under `src/lib/rag/` core types, `src/lib/env.ts` or test setup changed: the switch plan changes `src/lib/env.ts`, so it runs the full vitest suite); the four check scripts.
- **Gates, by area** (lines 49-55): SQL: only the rag-db files for the touched tables and functions plus `*grants*`, `*search-path*` and `schema-equality`, in the foreground, both modes, never the full `tests/rag-db` suite and never in the background ("Background jobs here die silently at about 30 minutes"); `tests/*.test.mts`: `node --import tsx --test` on those files; workflows: `check-workflows.py`; Python: pytest on the touched packages; contracts: `npm run gen:schemas` leaves no diff; retrieval, ingest, generation or golden sets: `npm run test-rag -- --out eval/out/{P}` and `npm run test-rag -- --fixture-mode ingest --out eval/out/{P}-ingest` both pass; UI: the frontend summary gate and a `## Design skills` section.
- **SUMMARY contents** (lines 56, 61-63): exactly which gates ran; commits per task; behaviour changes; the tests that failed before the fix; deviations; requirement ids; operator actions; "Deferred" for medium and low findings outside the task; for a new store, whether a purge hook or an inventory row was added (line 69); a migration number that differs from the plan's.
- **Not to touch** (line 33): `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `STATE.md`, `HANDOFF*`, `.planning/paused/*`. Never commit `eval/fixtures/parse/*` (line 36).
- **Standing notes that bind this phase:** every new privileged function gets a guarded entry in migration 0410 and every new store a purge hook (line 85); retrieval functions take `p_access_keys` / `p_access_all` and are classified in `tests/rag-db/access-catalog-sentinel.test.mts` (line 75); the stage order of `src/lib/rag/v2/stages/query.ts` keeps the terminology slot (line 30); prompt assembly keeps the question last (lines 31, 87).

The brief names the trunk as `claude/ecstatic-hamilton-86gtwv` (line 4) and plan paths as `.planning/phases/*/{P}-PLAN.md` (line 9). This phase's plans live under `.planning/proposed/v6.0-domain-sites/phases/09-.../` and its base is `main`; the orchestrator's assignment must say so (Open Questions 6).

## C-3. Gates file conventions (from `10-GATES.md`, to follow in `09-GATES.md`)

- **Header "What was registered when":** one dated entry per registration or revision, with the branch, the state at that moment ("before any run existed"), what was restated, and "what changed in substance, stated exactly". `[VERIFIED: 10-GATES.md:5-21]` Closing rule: "A rule that turns out wrong is changed by a new commit made before the affected run, with the reason; never after a result." `[VERIFIED: 10-GATES.md:21]`
- **An amendment made while some results exist** is written in full: the state when it was made, the reason, the evidence rule, what moved, what did not move, what it costs in meaning. `[VERIFIED: 10-GATES.md:23]`
- **Common definitions** at the top, used by every rule: "Paired difference: per-question metric of an arm minus that of the reference arm, mean over questions, 95% interval by paired bootstrap with 10,000 resamples and seed 20261128"; "Shown better": the interval's lower bound is above 0; "Shown worse": the upper bound is below 0; otherwise "no difference shown". `[VERIFIED: 10-GATES.md:27-31]`
- **Rule ids** in groups (`G4-7`), vocabulary rules apart (`V-11` to `V-15`).
- **V-11 spend:** each paying plan commits and pushes a price file before its first paid step and keeps one usage file per cap; usage lines carry how the quantity is known (`response`, `computed`, `provider_report`); prices are never read from a usage line. **V-12 registration proof and preflight:** the gates file and the checks are committed, unchanged and on the remote branch; every run writes its starting commit; a count a session writes ("N of N") is accepted only next to an independent expected count and never when it is zero. **V-13 who starts a step:** under USD 3.00 automatic, with an estimate line before and an actual line after; USD 3.00 or more, an uncertain estimate, every deployment and everything that needs the owner's account is owner-started as a `checkpoint:human-action` task: "the session prepares the command files without any paid call, shows the commands and the cap, and stops". **V-14 exits:** a task ends closed, as a wait (`waiting for the owner: <what>`), as a registered not-run reading, as a phase outcome, or as a stop that waits (`plan <id> stopped: <rule or check>`). **V-15 write runs:** report first, one `go <write id>` of the owner, then the writes, each a line in the operations file. `[VERIFIED: 10-GATES.md:112-116]`
- **G4-7** assigns each arm-0 miss one cause by an ordered list, first match wins; **G4-8**: "A Phase 9 capability is 'confirmed' when its cause accounts for at least 10% of arm-0 misses or at least 30% of the misses of one question type; otherwise 'not confirmed by the baseline'." `[VERIFIED: 10-GATES.md:85-86]`
- **G11-6 keep rule** and **G17-1 to G17-6** (the capability arms): G17-1 unit locators are judged on the `multi_unit` and `rule_lookup` groups and on unit@10; G17-2 point-in-time on the `point_in_time` group and version@1; G17-3 reference keys on the `norm_reference` group and ref_exact@1 with the false-refusal gate of G9-6; G17-4 the tenant files are those of plan 10-10; G17-6 "New caps are registered in this file and approved by the owner before those arms run". `[VERIFIED: 10-GATES.md:245, 344-355]`
- **Every reading has a label that a check recomputes.** The 10-07 record carries one line per rule that starts with the rule id, and the helper recomputes causes and capability lines from saved files (`miss-causes`). `[VERIFIED: 10-GATES.md:85; 10-07-PLAN.md:160-164]`

## C-4. Live verification (D-32) and the hand-off

**The owner checkpoint must contain** (Phase 10 conventions plus this phase's own precedent, `09-01-CHECKPOINT.md`):

1. **Who starts it:** the owner. No session applies a migration or imports a tenant file. The task type is `checkpoint:human-action`; the session prepares files and commands and stops.
2. **Target check:** the reference's SHA-256 prefix is `aa0159ea` and the reference is neither the production nor the medical one. `[VERIFIED: eval/reports/phase-10-live/operations.md header]`
3. **The apply list, read first for free:** the migration names the legal database holds (`supabase_migrations.schema_migrations`, names `legal_<file stem>`) against `bash scripts/setup-database.sh --list-migrations multi-tenant` at the merge commit. The legal database was built from trunk commit `035d893d5` with 154 recorded applies. `[VERIFIED: eval/reports/phase-10-live/site.md:13-16; 10-04-SUMMARY.md:13]` Trunk has since gained 1027 to 1033; whether they are applied there is not recorded in any file read this session. The list is: the missing trunk migrations in the order AGENTS.md section 6 prescribes (1028 then 1029, then 1030; 1031; 1032 after 1031; 1033), then the phase's migrations in number order, then 0410 when a file recreates a guarded function.
4. **Backup note,** one of: `point-in-time recovery available`, `dump sha256 <64 hex>`, `none, accepted by the owner`. `[VERIFIED: 09-01-CHECKPOINT.md, "Owner steps", item 1]`
5. **Estimate line in writing:** no metered spend for a migration apply; the estimate names what each file changes on `document_chunks` (62,797 rows on the legal project): a column add, an index build, a function redefinition, with its lock and an upper bound of its duration; for the key rebuild and the tenant imports, the dry-run report first and its counts. A step that embeds anything carries a price file and a cap.
6. **No measured run and no bulk import in flight** on that database. `[VERIFIED: 09-01-CHECKPOINT.md, item 3]`
7. **Method of the apply:** one Management API call per file, then one re-apply of the non-folded list to prove idempotence, as plan 10-04 did (first apply through `/database/migrations`, re-apply through `/database/query`, never a setup file on an existing database). `[VERIFIED: eval/reports/phase-10-live/site.md:15-16]`
8. **Catalog grants check afterwards, by read queries, with fixed record lines:** `functions without empty search_path: 0`, `unexpected client-executable functions: 0`, no table created by the migrations without RLS, the `vector` extension in schema `public`; plus a refusal of three new functions under the anon key. `[VERIFIED: 10-04-PLAN.md:23, 114, 117]`
9. **Tenant file import as write runs** (V-15 shape): each import is a report-first dry run, a line `<UTC time> report <write id> <counts>`, the owner's `go <write id>`, then the write lines. Hashes of the imported files are recorded, never their content.
10. **Record file:** `eval/reports/phase-09-live/live-verification.md` and `eval/reports/phase-09-live/operations.md`; a ledger line on `ops/orchestrator-briefs` (`handoff/ledger/destructive-actions.md`) as the 09-01 checkpoint asks for a destructive step. `[VERIFIED: 09-01-CHECKPOINT.md, item 2]`
11. **Answer phrases:** `owner-applies` (with the backup note and the two confirmations), `not-now` (the code merges, nothing is applied), `change: <what>`. `[VERIFIED: 09-01-CHECKPOINT.md, "Answer phrases"]`
12. **Roll-back statement:** each switch is off on the deployment; a migration of this phase is additive, and the record says which objects it adds.

**The hand-off note to Phase 10's capability arms (D-16, rules G17) should name:**

- The switches and their prerequisites, with the values an arm sets: `RAG_AS_OF_FILTER` (needs an effective `RAG_VERSION_SCOPE`, which needs `RAG_LEXICAL_SEARCH=true` `[VERIFIED: src/lib/rag/config.ts:1297]`), `RAG_REFERENCE_KEYS`, `RAG_REFERENCE_EXPANSION`, the import-validity switch; and that `RAG_UNIT_LOCATORS` does not exist (the build of A was not planned, with the reading it waits for, so rule G17-1 has no arm).
- The migrations by number and their re-run rules; whether the legal database has them (the result of the live verification).
- The commands with their report-first behaviour and exit codes: the key rebuild of CAP-07, the pattern and alias import, the validity import or backfill fields of CAP-04.
- The tenant files and their product formats, mapped from the private files of plan 10-10 (`unit-addresses.jsonl` 677 rows, `alias-seed.csv` 677 rows, `validity-fields.csv` 699 rows, bucket copy `eval-artifacts/legal-tenant/2026-12-04/`) `[CITED: 09-CONTEXT.md, Specifics]`, and the new private pattern files this phase produced with their hashes.
- The scratch metrics the arms are judged on (`unit@10`, `version@1`, `ref_exact@1`) and where their definitions live (`eval-legal/phase-10/scripts/common.py:142-148`).
- The in-memory readings of this phase (A, B, C) with their intervals and their weight (D-15), as the expectation the site arms are read against.
- What holds the arms today: Phase 10 carries the outcome line `legal scorecard: not built (no real set, G14)` `[VERIFIED: eval/reports/phase-10-live/real-set.md:38]`, so by rule G16-12 no paid or live step of Phase 10 starts without the owner's line `after outcome: run <plan ids>`; rule G17-6 asks for new caps registered in `10-GATES.md` and approved by the owner; the arms are planned by a later `/gsd-plan-phase 10` run. Phase 9 writes the note and changes no Phase 10 file.
- Limits: superseded versions have no vectors on the site (D-58), so point-in-time retrieval of a past version is lexical-only there; external backends answer `as_of` and the reference leg from pgvector, degraded (D-29).

## C-5. Other things every plan of the phase meets

- `tests/rag-e2e/phase32-all-off.test.mts` covers every new column on `documents` and `document_chunks` and every new table (P-1). A column default other than `NULL`, an empty array, a text array literal, `false` or `true` makes the test throw; a migration that writes rows at apply time (a seed, a backfill) fails it unless the table is registered in `MIGRATION_SEEDED_NEW_TABLES` with a reason.
- `documents.ingest_fingerprint` is the hash of a contract of named parts (`IngestFingerprintParts`); its newest part, `chunk_prep`, is omitted when unset, so older fingerprints did not change. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/ingest_settings.py:161-178]` A new ingestion-side part of this phase must be omitted at its default in the same way, or every version ingested after the deploy gets a new fingerprint with the switch off.
- `scripts/ci/check-identifier-domain-words.mjs` scans `src/lib/rag/ids` and `src/lib/rag/retrieval/exact-id.ts` for domain words (the list includes `legal`, `court`, `statute`, `clause`). `[VERIFIED: scripts/ci/identifier-domain-words.json]` Code of this phase placed under those paths is checked already; adding the phase's new directories to `scan` makes D-25 machine-checked for the new code.
- `tests/rag/agents-guide.test.ts` asserts on lines of AGENTS.md (switch defaults against `src/lib/env.ts`, the fold sentence). `[VERIFIED: tests/rag/agents-guide.test.ts:140-214]` The documentation plan of each capability (D-33) runs it.

---

## Common Pitfalls

### Pitfall 1: using the Phase 10 preflight for a Phase 9 step
**What goes wrong:** `phase10_checks.py preflight --step ...` fails for any step id that is not in Phase 10's lists, and refuses every paid step while `real-set.md` carries the outcome line.
**How to avoid:** a Phase 9 helper registered with `09-GATES.md`; call the Phase 10 helper only for the read-only file checks named in M-5.
**Warning sign:** a plan verify that names `preflight`, `auto-step`, `owner-started` or `spend` of `phase10_checks.py`.

### Pitfall 2: writing a Phase 9 record into `eval/reports/phase-10-live/`
**What goes wrong:** the Phase 10 helper scans that directory for outcome and decision lines.
**How to avoid:** `eval/reports/phase-09-live/` only (D-31).

### Pitfall 3: comparing the lead-in treatment with the stored vectors
**What goes wrong:** the stored vectors were made by the site from its embedding text; the 10-07 script embedded the superseded chunk texts as content only (`exp2.py:133-135`) and reused a current vector for an equal text (`exp2.py:131-132`). A treatment compared with those mixes the lead-in effect with a text-builder difference.
**How to avoid:** embed control and treatment of the same chunk in the same call series with the same builder; report the cosine of control against stored as a consistency line.

### Pitfall 4: an empty lead-in read as "a lead-in does not help"
**What goes wrong:** under the definition of CAP-03 the lead-in ends at the first inline unit, so it is empty for a section that begins with its first numbered unit.
**How to avoid:** count it (S3), measure L2 beside L1, and let the registered outcome line say which definition it speaks about.

### Pitfall 5: counting a numbered line as a section
**What goes wrong:** the `legal_clauses` chunker turns a numbered line without an open clause into a clause whose label is the whole line (`legal-clauses.ts:143-152`).
**How to avoid:** unit sections are recognised by the tenant's level-6 heading patterns; the rest is `other runs`.

### Pitfall 6: appending fixture items to the main golden file
**What goes wrong:** eight baselines are recorded again, with the stop codes of plan 06.2-52, and "equal to the committed baselines" then means "equal to baselines this phase rewrote".
**How to avoid:** an own golden file for the fixture tenant (P-3).

### Pitfall 7: recording the defaults-equal reference at HEAD
**What goes wrong:** a reference recorded on a tree that already holds the phase proves nothing.
**How to avoid:** the 5.4 rule: record in a detached worktree of the base commit; the record command refuses a tree with phase changes (`tree_has_phase_changes`). `[VERIFIED: tests/rag-e2e/defaults-equal-phase54.test.mts:28-30]` Write the probe in wave 1.

### Pitfall 8: a manifest change without the regenerated files
**What goes wrong:** `rag-affecting.generated.json` and the generated region of `README_RAG_PIPELINE.md` differ from the manifest; `check-config` and `tests/rag/rag-pipeline-doc.test.ts` fail.
**How to avoid:** the switch plan runs both generators and lists both files; D-33's documentation plans do the prose, not the generated tables.

### Pitfall 9: a new eval-pin variable that breaks an older defaults-equal test
**What goes wrong:** `defaults-equal-phase54.test.mts` asserts that the variables added to the pin since its reference are exactly its three switches plus `LATER_PIN_ADDITIONS`.
**How to avoid:** the switch plan adds its variables to that map with a comment naming the plan.

### Pitfall 10: a column default the all-off test cannot read
**What goes wrong:** `phase32-all-off.test.mts` throws "no rule for the default ..." for a default such as `'{}'::jsonb` or `0`.
**How to avoid:** nullable columns without a default, or an empty array default; otherwise add a rule to the test in the same plan and say so.

### Pitfall 11: a new rebuild mechanism added casually
**What goes wrong:** the mechanism list is a contract in sixteen files, one of them a Config UI panel (`scripts/config-ui/rag-panels/ingest-impact.js`), which makes the plan a UI plan for the frontend gate. `[VERIFIED: grep "reindex_identifiers" this session]`
**How to avoid:** decide the mechanism of `RAG_REFERENCE_KEYS` at planning time (Open Questions 3).

### Pitfall 12: reading the DEV association as a cause
**What goes wrong:** items whose gold chunk is a later piece may do worse because long sections are harder.
**How to avoid:** R is report only; the outcome rests on the paired simulation.

### Pitfall 13: a paid step split to stay under the limit
**What goes wrong:** D-21 forbids it.
**How to avoid:** one step, one cap, one estimate line; a projection at or above the cap is a wait for the owner.

## Don't Hand-Roll

| Problem | Do not build | Use instead | Why |
|---------|--------------|-------------|-----|
| Metrics, bootstrap, RRF, BM25 of the measurement | new definitions | the functions of `eval-legal/phase-10/scripts/` copied unchanged | the readings must be comparable with the 10-07 record |
| Off-identity of the eval | a new comparison tool | `rag_eval.phase_compare` checks `gate`, `paired_all_zero`, `retrieval_unchanged`, `refusals_unchanged` | registered and tested |
| "No new column holds a value" | a new test from nothing | `tests/rag-e2e/phase32-all-off.test.mts` (already covers later phases) plus a short Phase 9 assertion file if a table outside `documents` and `document_chunks` gets columns | existing mechanism |
| A fixture tenant with versions and dates | a new loader | `IsolatedTenantDescriptor` and the two loaders of `eval/harness/q62-fixtures.mts` | both modes, lineage order, effective dates are solved |
| Config UI controls | hand-written rows or a panel | managed manifest entries (generated rows) | D-30; Phase 5.4 |
| A version-aware metric in the report contract | a new report field | version-distinct quotes and a gate module that reads traces | no contract change, no regenerated schemas |
| Spend control | ad-hoc counting | `common.Spend` (reserve before the call, cap refused above its own) | proven in OS-07-1 |

## Code Examples

### The control and treatment texts of the simulation (Python, mirrors the product's embedding text)

```python
# Source: src/lib/rag/ingest/text/embedding-text.ts:24-31 (buildEmbeddingText; the legal profile has no header)
def embedding_text(section_path, content):
    prefix = (' > '.join(section_path) + '\n\n') if section_path else ''
    return prefix + content

def with_lead_in(section_path, content, lead_in):
    lines = content.split('\n')
    if section_path and lines and lines[0].strip() == section_path[-1].strip():
        body = [lines[0], lead_in] + lines[1:]        # every later piece starts with the heading (legal-clauses.ts:283, 302)
    else:
        body = [lead_in] + lines
    return embedding_text(section_path, '\n'.join(body))
```

### A fixture version of one lineage (existing format)

```markdown
<!-- fixture-meta {"filename":"<one name for all versions>","lineage":"<lineage id>","version":2,"created_at":"2025-01-01T00:00:00.000Z"} -->
## <invented heading>
```
Source: `eval/fixtures/corpus/en/versioned-note.v1.en.md`; dates per version in the tenant's `manifest.json` as `"effective_dates": { "<lang>/<file>": { "from": "2024-01-01", "to": "2024-12-31" } }` (`eval/fixtures/q62-compare-corpus/manifest.json`).

### An off-identity run of a comparison spec (existing format)

```json
{ "name": "all-off", "fixture_mode": "prechunked", "base": "eval/config/runs/sec-all-off.json", "checks": ["gate", "paired_all_zero"] }
```
Source: `eval/config/phase54-comparison.json`.

## State of the Art

| Old approach | Current approach | Where | Impact here |
|--------------|------------------|-------|-------------|
| Hand-written Config UI rows per switch (Phase 4.2, 4.4) | Generated rows from the manifest (Phase 5.4) | `05.4-05-PLAN.md` | no UI contract for this phase |
| Fixture documents for a new feature in the main corpus | Isolated fixture tenants (Phase 6.2) | `eval/harness/q62-fixtures.mts` | the CAP fixture cannot disturb existing items |
| Comparison against the committed baseline only | `baseline_run` reference pairs (Phase 5.4) | `eval/config/phase54-comparison.json`, notes | switches-on runs compare with a reference run of the same build |
| Session-started live steps on the pre-launch database (plan 10-04) | Owner-started (D-21, D-32) | `09-CONTEXT.md` | the live verification is a checkpoint |

## Environment Availability

| Dependency | Required by | Available here | Note |
|------------|-------------|----------------|------|
| The private export and the DEV half | the measurement plan | no (not in this container, by design) | downloaded by the executor after the target check |
| A proxy that injects the Management API token and the OpenRouter key | the measurement plan | not checked | `[ASSUMED]` the executor's session has what the 10-07 session had (`providers.py` sends a placeholder key) |
| `node`, `npm`, `uv`, PGlite | every code plan | not probed (no install allowed in this run) | set up by the executor brief, lines 4-5 |
| The legal pre-launch project | the live verification | owner only | D-32 |

**Missing with no fallback:** none for planning. **Missing with fallback:** if the bucket copy of a 10-07 file is unreadable, the export is regenerated by the read-only export of plan 10-07 task 1 (63 pages, free) and arm 0 is rebuilt; the question vectors cost under USD 0.001.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json`. `[VERIFIED: .planning/config.json]`

### Test frameworks

| Property | Value |
|----------|-------|
| Frameworks | `node:test` through `tsx` with PGlite (`tests/rag-db/*.test.mts`, `tests/rag-e2e/*.test.mts`, `tests/*.test.mts`); vitest (`tests/**/*.test.ts`); pytest through `uv` (`eval/tests`, `rag-sidecar/tests`); the eval harness (`npm run test-rag`, `rag_eval.phase_compare`, a phase gate module); `python3 -I <helper> ` self-tests for a check helper in `.planning` (Phase 10 runs `checks/test_phase10_checks.py`) |
| Config | `vitest.config.ts`; none for `node:test` |
| Quick run (switch plan) | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && npx vitest run tests/ui/config-phase9-switches.test.ts tests/rag/v2/<hash test> tests/eval-env-pin.test.ts tests/rag/rag-pipeline-doc.test.ts` |
| Quick run (SQL plan) | `node --import tsx --test tests/rag-db/<new file> tests/rag-db/search-path-empty.test.mts tests/rag-db/definer-search-path-pglite.test.mts` |
| Quick run (fixture plan) | `npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --run-config eval/config/runs/<cap run>.json --out eval/out/<plan>` |
| Full suites | `npx vitest run`; `node --import tsx --test tests/rag-db/*.test.mts` (CI only, 12 shards); `npm run test-rag` in both modes; `uv run --directory eval pytest -q` |
| Measured runtimes | `phase33-two-tenant` 81 s, `schema-equality` 314 s, `schema-migrations` 862 s, `search-path-empty` 50 s, `definer-search-path-pglite` 25 s, `hybrid-grants` 85 s, `bm25-filter-parity` 3 s, `phase32-all-off` 47 s, `defaults-equal-phase54` 269 s, `q62-fixture-isolation` 278 s, `v2-two-tenant-matrix` 99 s `[VERIFIED: scripts/ci/test-durations.json]` |

### Requirements to tests

| Req | Behaviour | Type | Command | Exists |
|-----|-----------|------|---------|--------|
| CAP-01..03 (measurement) | the scripts run end to end in fake mode with no network and write the files the helper reads | script self-test | `python -I <scripts>/measure_a.py --fake --out <scratch>` | no, Wave 0 |
| CAP-01..03 | every outcome line of the record is recomputed from the saved numbers by the registered rule; a changed number changes the line | helper self-test | `python3 -I checks/test_phase9_checks.py` | no, Wave 0 |
| CAP-01..03 | spend equals usage times the committed price file and is under the cap; the estimate line precedes the run | helper | `phase9_checks.py spend ...` | no, Wave 0 |
| CAP-01..03 | no private file tracked; no product or package path changed | static | `test -z "$(git ls-files eval/golden/private)"` and the `git status --porcelain` path list of plan 10-07 | pattern exists |
| CAP-10 (off) | smoke tier, both modes, paired differences all zero against the committed baselines | eval | `npm run test-rag -- --out eval/out/<P>` then `jq -e '.paired.all_zero == true' eval/out/<P>/gate.json`; the same with `--fixture-mode ingest` | yes |
| CAP-10 (off) | defaults equal: entry points, config hash, ingest of rows that carry the new fields, in both deployment modes | e2e | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | no, Wave 0 (probe and reference) |
| CAP-10 (off) | no new column holds a value; no new table holds a row | e2e | `node --import tsx --test tests/rag-e2e/phase32-all-off.test.mts` | yes |
| CAP-10 (off) | the config hash gains a key only for a non-default value | unit | `npx vitest run tests/rag/v2/config-hash-phase9.test.ts` | no, Wave 0 |
| CAP-10 (config) | each switch in every config location | static and unit | `node scripts/check-config.mjs`; `npx vitest run tests/ui/config-phase9-switches.test.ts tests/eval-phase9-run-configs.test.ts` | no, Wave 0 |
| CAP-10 (fixture) | the gates of `eval/config/phase9-gates.json` | eval | `uv run --directory eval python -m rag_eval.phase9_gate evaluate --spec eval/config/phase9-gates.json --reports <dir>` | no, Wave 0 (module, spec, its pytest) |
| CAP-10 (fixture) | the fixture golden file validates against the contract and its manifest | static | `uv run --directory eval python -m rag_eval.golden_set verify --golden eval/fixtures/cap/golden.jsonl --manifest eval/fixtures/cap/golden.manifest.json` | no, Wave 0 |
| CAP-10 (main set) | switches on, main set: retrieval and refusals unchanged against the reference run | eval | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase9-comparison.json --out eval/reports/phase-09` | no, Wave 0 (spec) |
| CAP-10 (isolation) | no key, pattern, alias or version crosses tenants, both modes | integration | `node --import tsx --test tests/rag-db/phase9-two-tenant.test.mts` | no, Wave 0 |
| CAP-10 (access) | every new read function is classified; the canary has a row for each new leg | integration | `node --import tsx --test tests/rag-db/access-catalog-sentinel.test.mts tests/rag-db/access-canary-matrix.test.mts` | yes (extend) |
| CAP-10 (purge) | every new store is a purge step, a cascade or exempt; purge removes the new values | integration | `node --import tsx --test tests/rag-db/purge-store-coverage.test.mts tests/rag-db/phase9-purge.test.mts` | first yes, second no |
| CAP-10 (grants) | service role only, empty search path | integration | the `*grants*`, `*search-path*` files and `schema-equality` | yes |
| cross-cutting | AGENTS.md and README lines | doc test | `npx vitest run tests/rag/agents-guide.test.ts tests/rag/rag-pipeline-doc.test.ts` | yes (extend) |
| cross-cutting | domain neutrality | static | `node scripts/ci/check-language-literals.mjs`; `node scripts/ci/check-identifier-domain-words.mjs` | yes |

### Sampling rate

- **Per task commit:** the quick run of the plan's area plus `npx next typegen && npx tsc --noEmit -p tsconfig.json`.
- **Per plan:** the gates of C-2 for the plan's area; both smoke tiers for any plan that touches retrieval, ingest or a golden file.
- **Per wave merge:** the merge train's CI (`pr-smoke`), which holds the full `tests/rag-db` suite in 12 shards.
- **Phase gate:** `phase_compare` on `eval/config/phase9-comparison.json`, `phase9_gate evaluate`, `pr-smoke` green.
- **Max feedback latency:** 180 seconds for a quick run; `schema-equality` (314 s) and the defaults-equal test (about 270 s) are per-plan, not per-commit.

### Wave 0 gaps

- [ ] `checks/phase9_checks.py` and `checks/test_phase9_checks.py` in the phase directory (registered with `09-GATES.md`)
- [ ] the measurement scripts and their fake mode under a scratch directory, copied to `eval-legal/phase-09/scripts/` on `ops/orchestrator-briefs`
- [ ] `tests/rag-e2e/phase9-defaults-probe.mts`, `tests/rag-e2e/defaults-equal-phase9.reference.json` (recorded at the base commit), `tests/rag-e2e/defaults-equal-phase9.test.mts`
- [ ] `tests/ui/config-phase9-switches.test.ts`, `tests/eval-phase9-run-configs.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts`
- [ ] `eval/config/phase9-comparison.json`, `eval/config/phase9-gates.json`, `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py`
- [ ] `eval/fixtures/cap-corpus/`, `eval/fixtures/cap/golden.jsonl` with its manifests, `eval/harness/cap-fixtures.mts`, the run configs `eval/config/runs/cap-*.json`
- [ ] `tests/rag-db/phase9-two-tenant.test.mts`, `tests/rag-db/phase9-purge.test.mts`

### Rows `09-VALIDATION.md` needs added

The file covers plan 09-01 only and says "The phase's later plans add their rows when they are planned". `[VERIFIED: 09-VALIDATION.md, header note]` Add: the framework rows for the eval harness, pytest and the helper self-test; the quick and full commands above; one row of the per-task map for each line of the table "Requirements to tests", with the task ids the planner assigns; the Wave 0 list above; and two manual-only rows: the live verification on the legal project (D-32: irreversible on a hosted database) and the owner's go for a bucket upload.

## Security Domain

`security_enforcement` is `true`, ASVS level 1, block on high. `[VERIFIED: .planning/config.json]`

| ASVS category | Applies to this part | Control |
|---------------|----------------------|---------|
| V2 Authentication | no | no new entry point in the measurement, fixture or switch plans |
| V3 Session Management | no | none |
| V4 Access Control | yes | tenant resolved in SQL, service-role-only functions, access groups on every new read path; proven by the two-tenant matrix, the sentinel and the canary (P-4) |
| V5 Input Validation | yes | a run config accepts only allow-listed switch names and values (`RUN_CONFIG_ENV_ALLOWLIST`); the fixture manifest and golden file are validated against contracts |
| V6 Cryptography | no | SHA-256 for file identity only |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Corpus, question or quote text reaches a commit | Information disclosure | private directory and bucket; the record holds counts; the tracked-file check; scripts on the ops branch hold no text |
| A call to the wrong hosted project | Tampering | the target check before every call; one operations line per call; no production or medical reference appears in the operations file |
| A reading rule or a pattern is changed after a result | Tampering | gates and the pattern file hash registered before the run; the helper recomputes every outcome line |
| Provider spend runs away | Denial of service | pre-call reservation against a cap of USD 2.00 that the script refuses to raise |
| A session starts a live step | Elevation of privilege | D-21 and D-32: the checkpoint task stops; no command of a session writes to a hosted database or bucket without the owner's go |
| A fixture seeds tenant data across tenants | Information disclosure | the fixture tenant is its own database and, in multi-tenant mode, its own tenant key; `q62-fixture-isolation` is the pattern for its test |
| A scratch package is a look-alike | Tampering | the three pins of a run that was verified on 2026-12-06; nothing added to the repository; the final verify fails on a changed lockfile |

---

# Proposed text for `09-GATES.md`

Rule ids are a proposal; the synthesis pass fits them into one scheme. Thresholds below are fixed here, before any export file has been opened by a Phase 9 session. Nothing in this section was chosen with a Phase 9 result in view; none exists.

## Common definitions (proposed)

- Paired difference, "shown better", "shown worse", "no difference shown": as in `10-GATES.md` (10,000 bootstrap resamples, seed 20261128, 95% interval).
- Metrics: those of `eval-legal/phase-10/scripts/common.py` (`doc@1`, `doc@10`, `unit@10`, `Recall@10`, `Recall@50`, `MRR`, `nDCG@10`, `version@1`, `ref_exact@1`), unchanged.
- Items: golden v1, DEV half only (`dev file sha256` 88139ac6...53f8), 233 answerable items. Golden v1 is machine-read with no human review (Amendment 1 of `10-GATES.md`); every record that reads it copies the two lines `golden v1 human review: ...` and `G3-5 machine errors: ...`.
- A slice of fewer than 30 items is report only (D-15).
- A miss of an arm: an answerable item whose best gold rank in that arm's ranking is null or above 10 (the definition of rule G4-7).

## G9A. The measurement of capability A (proposed)

| Rule | Criterion |
|------|-----------|
| G9A-1 inputs | Every downloaded file of `eval-artifacts/legal-eval/10-07/` has the SHA-256 its `MANIFEST.json` names; the DEV half equals the frozen one (hash and count against `eval/reports/phase-10-live/golden.md`); the arm-0 rank file passes `miss-causes` against the 10-07 record. A difference is the stop `plan <id> stopped: inputs` |
| G9A-2 patterns | The section heading patterns are the level-6 entries of the tenant rule file of plan 10-10; the inline marker patterns are a new private file. The SHA-256 of both files is in the record before any count. Validity: among unit sections with two or more top-level inline markers, the markers are in increasing order (integers, with the registered suffix order between them) in at least 95% of the sections. Below 95% the record reads `A: not read (inline patterns do not fit the corpus)`; the patterns may be changed only by a new registration of their hash before a new run, with the reason |
| G9A-3 structure (report only) | S1 to S8 as defined in the research note, for current versions and for all versions, per corpus tier. No threshold |
| G9A-4 DEV association (report only) | R1 to R5. No threshold; never an outcome |
| G9A-5 simulation | Later pieces with a non-empty lead-in get the lead-in inserted after the repeated heading, cut at 128 `cl100k_base` tokens; control and treatment are embedded with `openai/text-embedding-3-small` by the same text builder; rankings dense, BM25 (arm 1's definition) and RRF (k 60, top 100 each), each as control and treatment, candidate sets as in plan 10-07. Variant L1 is the lead-in of CAP-03 as written; variant L2 is the lead-in of the enclosing unit. Cap USD 2.00 for the whole step, counted before each call; the estimate line is the exact local token count times the committed price times 1.05; an estimate of USD 2.00 or more starts nothing and reads `waiting for the owner: A simulation above the cap` |
| G9A-6 outcome | Primary pair: RRF with the L1 lead-in against RRF without it, on the 233 answerable DEV items. `A: confirmed` when all three hold: (a) the pair is shown better on Recall@10 or on unit@10; (b) the control's misses that the treatment turns into hits, minus the control's hits that it turns into misses, are at least 10% of the control's misses, rounded up; (c) the pair is not shown worse on Recall@10, doc@1 or unit@10, overall or on any type slice of at least 30 items. Otherwise `A: not confirmed by the measurement`. When no later piece has a non-empty L1 lead-in, no call is made and the line reads `A: not confirmed by the measurement (no later piece carries a lead-in)` |
| G9A-7 lines beside the outcome (report only) | `lead-in variant L2: shown better`, `no difference shown` or `shown worse` (the same pair with L2); the dense-only and BM25-only pairs for L1 and L2; the pair on the items whose gold chunk is a later piece with a lead-in, marked report only when fewer than 30; `A-citation need: <S6 for current versions>, <share of DEV gold chunks that hold two or more top-level units>` |
| G9A-8 consequence | On `A: confirmed` a later planning run writes the build plans of CAP-01, CAP-02 and CAP-03. On `A: not confirmed by the measurement` the build stays unplanned. `lead-in variant L2: shown better` beside `A: not confirmed by the measurement` is put to the owner as a question about the wording of CAP-03; it plans nothing by itself. The need figure of G9A-7 confirms nothing; the owner may order CAP-01 and CAP-02 on it, as an owner decision outside this reading. No outcome changes a default, a site setting or a Phase 10 file |
| G9A-9 spend | `actual <step id>: $<amount>` equals the usage file at the committed prices and is at most USD 2.00 |

Why these thresholds. (a) and (c) are the form of rule G4-3 ("shown better on Recall@10 or unit@10 and not shown worse on any slice with at least 30 items"), and unit@10 is the metric rule G17-1 judges unit locators on. (b) applies the 10% of rule G4-8 to the causal quantity, so that a gain of one or two items with a narrow interval does not confirm a build of three requirements. RRF is the primary pair because CAP-03 changes the embedding text and the lexical text together, and the fusion of both is the nearest in-memory stand-in for a site with CAP-03 on. One primary pair and two metrics keep the number of chances to pass at two.

Expectation, written before any run (a guess from the code, not from data): the shipped chunker already starts every piece with the section heading, and sections of this corpus are expected to begin with their first numbered unit, so few later pieces gain text under L1. The expected outcome is `A: not confirmed by the measurement`, with more changed pieces under L2. `[ASSUMED]`

What the measurement cannot show: whether naming the unit in a citation matters to a reader (no answer is generated and no reader is asked); the effect behind a reranker; the effect of re-cutting (a real lead-in takes room in the chunk); the ordering of inserted numbers (CAP-01); anything on another corpus; anything the machine-read golden set gets wrong. Gold quotes are under 60 words and never span pieces, so an answer that needs two pieces is not in the set.

## G9P. The proof CAP-10 (proposed)

| Rule | Criterion |
|------|-----------|
| G9P-1 off identity, eval | With no switch of the phase set, `npm run test-rag` in `prechunked` and in `ingest` mode gives `paired.all_zero == true` against `eval/baselines/fixture-baseline.json` and `eval/baselines/fixture-ingest-baseline.json` as they stand on the phase base. No plan of the phase rewrites a baseline, a golden file of the main set or a file of `eval/fixtures/corpus/` |
| G9P-2 off identity, entry points | `tests/rag-e2e/defaults-equal-phase9.test.mts` passes against a reference recorded on the base commit in a detached worktree: eval, chat, embed and voice-rag results, the retrieval configuration hash under the default environment and under one recommended configuration, and an ingest of rows that carry the new validity fields, in both deployment modes. The reference is never recorded on a tree that holds the phase |
| G9P-3 off identity, storage | After an all-off ingest (inline and queued) every column this phase added holds its default and every table it created holds no row (`tests/rag-e2e/phase32-all-off.test.mts`). The phase adds no entry to that test's exception lists; an entry it must add is named in `09-GATES.md` with its reason before the plan that needs it runs |
| G9P-4 off identity, hash | The retrieval configuration hash of the default environment and of `eval/config/runs/v2-default.json` is byte-identical before and after the phase; each new switch adds one key, and only at a non-default value |
| G9P-5 config | Every new switch is in each config location; `node scripts/check-config.mjs` and `node scripts/ci/check-settings-classification.mjs` pass; the Config UI shows each switch as a generated row and no file under `scripts/config-ui/` changed |
| G9P-6 switches on, main set | On the main golden set, a run with the reference configuration (v2, lexical search, version scope) and every switch of the phase on equals the same configuration with them off: `retrieval_unchanged` and `refusals_unchanged` in both fixture modes. The main tenant holds no pattern, alias, key or `as_of` request |
| G9P-7 fixture, point in time | On the fixture items tagged `feature:point_in_time` (`dev` split, at least 10): with the switches on, the gold span of the asked version is hit in the top 5 for at least 95% of the items, and for no item does a kept chunk of the lineage hold the quote of another version. The control item without `as_of` retrieves the current version. With the switches off the same items are reported (the control reading), not gated |
| G9P-8 fixture, reference lookup | On the items tagged `feature:reference_lookup` (`dev` split, at least 10): with `RAG_REFERENCE_KEYS` on, the named unit is first for at least 95% of the items; the two spellings of one reference give the same first chunk; an item whose reference resolves to no key has the same retrieval as in the reference run; a reference with `as_of` returns the unit of the version valid on that date |
| G9P-9 fixture, expansion | On the items tagged `feature:reference_expansion`: with expansion on, the cited unit is in the context, marked as referenced, inside the token budget, for at least 95% of the items; the no-answer item whose only link is a cited unit is refused; with expansion off the context equals the run without it |
| G9P-10 no other slice | Between the all-on run and the reference run of the fixture set, no gated slice outside the three feature tags moves beyond the noise band of `eval/config/noise.json` (rule version 2, `min_gate_n` 10) |
| G9P-11 isolation | `tests/rag-db/phase9-two-tenant.test.mts` passes in both deployment modes: no pattern, key template, alias, document key, chunk key, cited key or version of tenant B is returned or changed by a call made with tenant A's scope; every new function is refused to `anon` and `authenticated`; a key of the other deployment mode is refused |
| G9P-12 access | Every new function that can return content is FILTERED in `tests/rag-db/access-catalog-sentinel.test.mts`, and `tests/rag-db/access-canary-matrix.test.mts` has a row for each new leg |
| G9P-13 purge | `tests/rag-db/purge-store-coverage.test.mts` passes with every new store classified; a lineage purge leaves no key, cited key or validity value of the purged documents in any new store |
| G9P-14 unit citation | Not registered in this run: fixture items for unit citation are written with the build of capability A |

The 95% of G9P-7 to G9P-9 is the `recall_min` of the Phase 3.3 named-document gate, on a deterministic fixture where the expected value is 100%.

## Vocabulary rules (proposed)

| Rule | Criterion |
|------|-----------|
| V9-1 registration | `09-GATES.md` and `checks/` are committed, unchanged and on the remote branch before a run; each script writes its starting commit before its first call |
| V9-2 target | Before a call to a hosted project: the reference's SHA-256 prefix is `aa0159ea` and the reference is neither the production nor the medical one; each call is one line of `eval/reports/phase-09-live/operations.md` |
| V9-3 spend | A price file committed and pushed before the first paid call; usage lines from the provider's response; estimate line before, actual line after |
| V9-4 who starts | A paid step that changes no site, with a certain estimate under USD 3.00: the session. A migration apply, a deployment, a deployment value, any write to a hosted database or bucket, and any paid step of USD 3.00 or more or with an uncertain estimate: the owner, from a checkpoint with the estimate in writing. A step is never split |
| V9-5 no text | No question, answer, quote or corpus text in a commit; private files under `eval/golden/private/` and the private bucket |
| V9-6 exits | A task ends closed, as `waiting for the owner: <what>`, as a registered not-run reading, or as `plan <id> stopped: <rule or check>`; a stop is answered by the owner or by the orchestrator under the owner's standing authority, recorded as such |

---

# Recommended plans (this part)

Ids are placeholders (`X1` to `X9`); numbering from `09-02` is the planner's. Waves are relative: "wave 1" needs only trunk.

| Plan | What | Wave | Depends on | Owned files (no other plan edits them) | Autonomous | Owner checkpoint | Cost |
|------|------|------|------------|----------------------------------------|------------|------------------|------|
| X1 | Switch scaffolding: the four switches inert in every config place, readers with prerequisite warnings, conditional hash keys, run-config table, eval pin, generated rows and README region, their tests | 1 | none | the files of C-1 rows 1 to 12 and 14; `tests/ui/config-phase9-switches.test.ts`, `tests/eval-phase9-run-configs.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts` | yes | none | 0 |
| X2 | Off reference: the defaults-equal probe, the reference recorded at the base commit, the test | 1 | none (rebases on X1 for the switch names) | `tests/rag-e2e/phase9-defaults-probe.mts`, `defaults-equal-phase9.reference.json`, `defaults-equal-phase9.test.mts` | yes | none | 0 |
| X3 | Measurement: readings of A, B and C in memory from the 10-07 export; helper and scripts; record | 1 | none (no product file) | `eval/reports/phase-09-live/measurements.md`, `prices-<plan>.md`, `operations.md`; `checks/phase9_checks.py` if this planning run does not write it | yes for tasks 1 to 3 | task 4: summary; a bucket upload only on the owner's go, else `upload: not made (no owner go)` | at most USD 2.00, automatic; expected under USD 1.00 |
| X4 | Gate registration files: `phase9-comparison.json`, `phase9-gates.json`, the gate module and its pytest | 1 or 2 | X1 (run-config names) | `eval/config/phase9-comparison.json`, `eval/config/phase9-gates.json`, `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py`, `eval/config/runs/cap-*.json` | yes | none | 0 |
| X5 | Fixture text: the corpus of the fixture tenant, its golden file, manifests and split; contract validation; no harness wiring | 2 | the tenant data formats of B and C (their schema plans) | `eval/fixtures/cap-corpus/`, `eval/fixtures/cap/` | yes | none | 0 |
| X6 | Fixture harness: the fifth isolated tenant in both modes, seeding through the phase's writers, a tracer run, parity of the main set | after the writer functions of B and C exist | X5, the SQL plans of B and C | `eval/harness/cap-fixtures.mts`, the tenant wiring in `eval/harness/run-eval.mts`, `tests/eval-cap-routing.test.ts`, `tests/rag-db/cap-fixture-tenant.test.mts` | yes | none | 0 |
| X7 | Isolation, access and purge sweep: the two-tenant matrix in both modes, sentinel and canary rows, purge test | after every migration of B and C | all SQL plans of B and C | `tests/rag-db/phase9-two-tenant.test.mts`, `tests/rag-db/phase9-purge.test.mts` | yes | none | 0 |
| X8 | Proof run and close: comparison and gate runs in both modes, the record under `eval/reports/phase-09/`, the hand-off note to Phase 10, the sweep of `AGENTS.md` and `README_RAG_PIPELINE.md` not done by a capability's last plan | last code wave | X2, X4, X6, X7 and the last plans of B and C | `eval/reports/phase-09/`, the hand-off note | yes | none | 0 |
| X9 | Live verification on the legal pre-launch project (D-32) | after the merge | X8 | `eval/reports/phase-09-live/live-verification.md` | no | the whole plan: backup note, estimate, target check, apply list, owner's apply, catalog check, tenant imports as write runs | no metered spend expected; any embedding step carries its own cap |

Notes for the planner:

- X1, X2 and X3 share no file and run in parallel. X3 changes no product file, so it also runs in parallel with every code plan.
- `eval/harness/run-eval.mts` is the one file X6 shares with any B or C plan that also wires a harness option; give it to X6 alone and let B and C pass their needs as items of X6.
- `tests/rag-db/access-catalog-sentinel.test.mts` and `access-canary-matrix.test.mts` are edited by each SQL plan that adds a read function (the test names the function it found); X7 only checks the sweep.
- If the owner or the orchestrator holds back CAP-09, G9P-9 and its fixture items are removed before any run, by a dated entry in `09-GATES.md`.
- The plan index declares the build of A as not planned, with the line it waits for: `A: confirmed` (rule G9A-6).

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | The proxy of an executor session still injects the Management API token and the OpenRouter key, and owner decision 32 (rows E-01, E-02) covers a Phase 9 use of the same vendor, model and corpus | M-4, Environment | the paid step cannot start; it becomes a wait for the owner |
| A2 | Many sections of the legal corpus begin directly with their first numbered unit, so the L1 lead-in is often empty | M-2, expectation | none for the plan; the measurement counts it |
| A3 | A 40-token path prefix is a fair average for the cost bound | M-4 | none: the cap of USD 2.00 and the exact local count decide |
| A4 | A custom `--golden` run of `npm run test-rag` loads an isolated tenant in both fixture modes as the default run does | P-3 | X6 needs a harness change larger than one tenant; fall back to items in the main golden file with the 06.2-52 re-record procedure |
| A5 | `kept` or `context` in a trace is enough for the gate module to see the quote of another version | P-3, G9P-7 | the gate module needs the kept chunks' texts from another trace field, or the check moves to a `tests/rag-e2e` test |
| A6 | The readings of B and C need no paid call | M-6 | the measurement plan gains a second priced component; the cap and the automatic rule are re-read |
| A7 | The three scratch package pins of plan 10-07 are still installable and correct | Standard Stack | a newer pin, listed in the SUMMARY |
| A8 | The legal database lacks some of trunk's migrations 1027 to 1033 | C-4 | none if all are applied; the free read at the checkpoint decides the list |
| A9 | The import-validity switch is correctly classified `query` | C-1 | `check-settings-classification` still passes with either side; a wrong side would hide the switch from the ingest-impact count |

## Open Questions

1. **Is the registered outcome of A to rest on retrieval alone?**
   - What we know: the export can show a causal retrieval effect of the lead-in and the share of chunks that hold several units. It cannot show whether a unit-level citation matters to a reader.
   - Recommendation: as proposed in G9A-6 to G9A-8: one causal outcome rule, the need figure report only, and the owner free to order CAP-01 and CAP-02 on the need figure outside the reading. The orchestrator confirms or changes this before `09-GATES.md` is pushed.

2. **Is a bucket upload of the measurement's result files a step for the owner?**
   - What we know: D-21 names "any write to a hosted database or bucket". Plan 10-07 uploaded from the session, before D-21 existed.
   - Recommendation: yes, the owner's go; without it the plan closes with `upload: not made (no owner go)` and a table of container-only files.

3. **The rebuild mechanism of `RAG_REFERENCE_KEYS`.**
   - What we know: the classification needs one of ten mechanisms for an ingestion-side or `both` switch. A new mechanism is a contract change in sixteen files, one of them a Config UI panel.
   - Options: reuse `reindex_identifiers` if capability C builds the keys with the identifier command family; or add a mechanism and accept one UI plan with the design gate.
   - Recommendation: capability C's researcher decides; the switch plan X1 needs the answer before it is written.

4. **Fixture items in their own golden file or in the main one.**
   - Recommendation: their own (P-3). It rests on assumption A4; X6 starts with a tracer run that proves or refutes it.

5. **Who writes `checks/phase9_checks.py`.**
   - What we know: Phase 10's helper was written at planning time and registered with the gates file.
   - Recommendation: this planning run writes it with `09-GATES.md` (it lives under `.planning/`); if the run does not, it is the first task of X3 and no measurement step starts before it is pushed.

6. **The base and the paths in the executor brief.**
   - What we know: the brief names trunk `claude/ecstatic-hamilton-86gtwv` and plan paths under `.planning/phases/`; this phase is planned on `main` at `3fa5ed01` under `.planning/proposed/v6.0-domain-sites/phases/`.
   - Recommendation: the orchestrator's assignment text gives the base and the phase directory explicitly.

7. **Does the 128-token cap of the simulation match the cap CAP-03 will take from the processing profile?**
   - What we know: the requirement says "bounded by a token cap in the processing profile" and names no number.
   - Recommendation: keep 128 (one sixth of the profile's 768) as the registered simulation value; S5 reports the share of lead-ins it cuts, which is the input for the later choice.

## Sources

### Primary (HIGH confidence, read this session)

- `.planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/09-CONTEXT.md`, `09-DISCUSSION-LOG.md`, `09-VALIDATION.md`, `09-01-CHECKPOINT.md`
- `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md` (CAP-01 to CAP-13), `ROADMAP.md` (Phase 9)
- `.planning/research/legal/GAP-ANALYSIS.md`
- `eval/reports/phase-10-live/baseline-eval.md`, `prices-10-07.md`, `operations.md`, `site.md`, `real-set.md`
- `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-GATES.md` (header, common definitions, G4, V-11 to V-15, G11-6, G17), `10-07-PLAN.md`, `10-07-SUMMARY.md`, `10-03-SUMMARY.md`, `10-04-PLAN.md`, `10-04-SUMMARY.md`, `checks/phase10_checks.py`
- `origin/ops/orchestrator-briefs`: `briefs/executor-brief.md`, `eval-legal/phase-10/scripts/{common,exp2,bm25,providers}.py`, `eval-legal/tenant_files.py`
- `src/lib/rag/ingest/chunkers/legal-clauses.ts`, `src/lib/rag/ingest/text/embedding-text.ts`, `config/rag/processing-profiles.json`
- `eval/harness/{corpus,q62-fixtures,run-smoke,run-config,migrations}.mts`, `eval/src/rag_eval/{phase_compare,phase33_gate,baseline,gate,matching}.py`
- `eval/config/{noise,phase33-gates,phase44-comparison,phase54-comparison,eval-clock}.json`, `eval/fixtures/` and `eval/baselines/` listings
- `rag-sidecar/src/rag_sidecar/contracts/{golden,retrieval,eval_run,report,ingest_settings}.py`
- `tests/rag-e2e/{defaults-equal-phase54.test,phase32-all-off.test}.mts`, `tests/rag-db/{phase33-two-tenant,purge-store-coverage,access-catalog-sentinel}.test.mts`, `tests/ui/config-phase54-switches.test.ts`
- `scripts/check-config.mjs`, `scripts/ci/{check-settings-classification,check-language-literals,check-frontend-design-summary,check-migration-numbers,check-identifier-domain-words}.mjs`, `scripts/ci/test-durations.json`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`
- `.planning/phases/05.4-prompt-injection-defense-layer-2/05.4-05-PLAN.md` and `-SUMMARY.md`; `.planning/phases/06.2-query-layer-additions/06.2-52-PLAN.md`, `06.2-57-SUMMARY.md`; `.planning/phases/04.4-true-bm25-lexical-scoring/04.4-06-SUMMARY.md`
- `.github/workflows/pr-smoke.yml`, `AGENTS.md`, `.planning/config.json`

### Secondary and tertiary

- None. No web source was used; every claim is from the repository or is marked `[ASSUMED]`.

## Metadata

**Confidence breakdown:**
- Repository mechanisms (fixture system, gates, config sync, tests, executor rules): HIGH, read from the files cited.
- Measurement design and cost bound: MEDIUM. The price, the token totals and the chunker's behaviour are verified; the corpus shape (how many later pieces, how long the lead-ins) is unknown until the free task runs, and the cap makes the cost certain regardless.
- Proposed thresholds of G9A: a judgment modelled on G4-3 and G4-8; they are proposals for the registration, not findings.
- Fixture layout with an own golden file: MEDIUM, rests on assumption A4.

**Research date:** 2026-12-06
**Valid until:** 2026-12-20 for the repository mechanisms (trunk moves daily; re-check migration numbers, the `LATER_PIN_ADDITIONS` map and the run-config tables when a plan starts); the vendor price is read again on the day of the paid step.
