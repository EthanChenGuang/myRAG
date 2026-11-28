# Phase 10 gate pre-registration (plans 10-01 to 10-23)

Registered and pushed with the plans on branch `plan/legal-domain`, before any corpus was downloaded, any question drafted or any experiment run (10-CONTEXT D-13; the pre-registration pattern of Phase 4.2 D-37 and `04.4-24-GATES.md`). Plans run these rules and never edit them after a result exists. A failed rule is recorded as failed; nothing is tuned toward a pass.

**What was registered when.**
- v1, 2026-11-28, branch `plan/legal-domain`: the common definitions and groups G1 to G4 (plans 10-03, 10-05, 10-06, 10-07).
- v2, 2026-11-28, branch `plan/legal-phase10-v2`, after the owner approved the domain briefs and before any corpus file, benchmark file, terminology file, training pair, tenant file or run existed: the section "Vocabulary and registered objects (v2)", groups G5 to G16 (plans 10-08 to 10-21 and the amended steps of 10-02, 10-03 and 10-06) and the reading rules G17 of the Phase 9 capability arms. G1 to G4 are unchanged except one added row, G3-7, marked in place with its reason; no run governed by G3 existed when it was added.
- Revision 1, 2026-11-28, same branch, before any run existed: plan numbers only. Plans 10-09 and 10-21 were split to keep each plan within three tasks, so group G6 is now run by plans 10-09 (build), 10-22 (review and dry runs) and 10-10, and group G16 by plans 10-21 (the reads, rules G16-1, G16-3, G16-4, G16-8, the run part of G16-7 and G16-11) and 10-23 (the verdict, rules G16-2, G16-5 to G16-7, G16-9 to G16-11). No rule, value, cap or id changed.
- The ids continue one scheme, G5, G6 and so on. The research notes' `GP-*` rules are in G5 and G7, the terminology selection rules 1 to 12 and `GI` in G6 and G9, `G-site` in G8 to G11, `G-FT-*` in G12, `G-PR` in G13, `GR` in G14, `GS` in G16.
- A rule that turns out wrong is changed by a new commit made before the affected run, with the reason; never after a result.

Common definitions:
- Paired difference: per-question metric of an arm minus that of the reference arm, mean over questions, 95% interval by paired bootstrap with 10,000 resamples and seed 20261128.
- "Shown better": the interval's lower bound is above 0. "Shown worse": the upper bound is below 0. Otherwise "no difference shown".
- Reference arm: `text-embedding-3-small` dense, unless a row says otherwise.
- Metrics as defined in `.planning/research/legal/EMBEDDING-EVAL.md`, section 3.

## G1. In-memory first experiment (plan 10-03)

| Rule | Criterion |
|------|-----------|
| G1-1 inputs | Questions come only from TRAIN groups of the manifest; the script asserts it per question and aborts otherwise. At least 100 answerable and 25 no-answer questions remain after the spot check; fewer is recorded as "underpowered" and the experiment still runs |
| G1-2 spend | Total paid spend at most $1.00, counted by the script before each call; the call that would cross the cap is refused and the arm is recorded "not run (cap)" |
| G1-3 no database | The script opens no database connection and calls no Supabase endpoint |
| G1-4 reading | For each arm: doc@1, doc@10, unit@10, Recall@10, Recall@50, no-answer AUROC, and the paired Recall@10 and doc@1 differences against the reference with intervals; each stated as shown better, shown worse or no difference shown |
| G1-5 Italian legal encoder | The 768-dimension Italian legal sentence encoder gets a follow-up plan (provider, profile, index) only if it is shown better than the reference on Recall@10; otherwise it is dropped and recorded as dropped |
| G1-6 no selection effect on gated arms | `voyage-law-2` proceeds to the binding comparison of a later wave whatever G1-4 says; G1 selects nothing else |

Expectation written in advance: with about 120 answerable questions, differences under about 8 points of Recall@10 will read "no difference shown". That outcome is valid and is not a reason to add questions after seeing results.

## G2. Baseline ingest (plan 10-05)

| Rule | Criterion |
|------|-----------|
| G2-1 sample first | The backfill's own sample dry run completes and its cost projection is at most $3.00 before `--budget` is passed |
| G2-2 spend | Embedding spend at most $3.00 |
| G2-3 completeness | At least 99% of manifest files reach `ready`; every failure is listed by reason kind and count |
| G2-4 identity with the manifest | Stored original hashes equal the manifest hashes for every ingested file |
| G2-5 isolation | All rows carry the legal eval tenant key; a second, empty organisation retrieves nothing for 5 probe questions |
| G2-6 record only | Chunk-size distribution, share of chunks above 700 tokens, share of documents whose article headings were all recognised by the default chunker: recorded, no threshold (they inform Phase 9) |

## G3. Golden set v1 (plan 10-06)

| Rule | Criterion |
|------|-----------|
| G3-1 source split | Every item's gold documents are in the item's own split (DEV or TEST) in the manifest; no TRAIN group is cited |
| G3-2 quotes | 100% of `gold_evidence` quotes are found verbatim in the named unit of the corpus Markdown (the manifest's `md_path` file) |
| G3-3 composition | Between 570 and 630 items; no-answer share between 0.15 and 0.22; in each half at least 30 items of every answerable type and at least 15 of every refusal kind (a type or kind that cannot reach its floor is recorded and reported, not padded with weaker items, and G3-3 is then FAIL). The draft carries a 15% surplus per type, kind and half; the surplus is trimmed at freeze by a seeded random choice that reads no retrieval or model result |
| G3-4 machine spot check | Error rate at most 10% per type on the 60-item sample; a type above it is redrafted once, then reported |
| G3-5 human review | At least 150 items reviewed by the named reviewer, including every `point_in_time` item and every refusal item of kinds 2 and 3; rejection rate at most 10% per type after fixes, else the type's review is extended to all its items |
| G3-6 freeze | The file's SHA-256, per-type and per-split counts and the manifest hash are recorded before plan 10-07 starts; spend at most $15.00 |
| G3-7 ids and halves (added in v2 on 2026-11-28 before any run; reason: 10-CONTEXT D-50, the eval tools keep only items whose `split` equals their own hash of the item id) | At the freeze every item id is `lg1-<type>-<marker>-<serial>-<salt>` (type `rl`, `nr`, `mu`, `pt`, `df`, `dc`, `pp` or `n1` to `n4`; marker `h` for an item the reviewer approved, `m` otherwise; four-digit serial; the smallest hexadecimal salt for which the tools' hash split of the id equals the item's `split`). The count of items for which the hash split equals `split` equals the count written; a difference stops the plan. The DEV half and the TEST half are also written as two files, each with its SHA-256 in the record. Provenance is never changed by the review (D-49) |

Without a human reviewer (owner decision 7 answered "machine checks only"), G3-5 is recorded as "not met: no human review" and v1 is frozen as `v1-machine`; every later record that uses it says so.

## G4. Baseline evaluation and comparisons (plan 10-07)

All on `split: dev` items of golden v1 only. No `split: test` item is scored.

| Rule | Criterion |
|------|-----------|
| G4-1 arm 0 record | Baseline dense (`text-embedding-3-small`, default chunks exported from the legal database): every metric of the design overall and per slice (tier, type); no threshold |
| G4-2 arm 1 | BM25 with Italian stemming alone, same chunks: same table; paired differences against arm 0 |
| G4-3 arm 2 (exp2) | Each dense candidate that G1 did not drop: paired Recall@10, doc@1 and unit@10 differences against arm 0 with intervals; spend at most $3.00. A candidate is "worth a database profile" only if shown better on Recall@10 or unit@10 and not shown worse on any slice with at least 30 items |
| G4-4 fusion | RRF of arm 1 with arm 0 and with the best candidate: paired differences against arm 0 |
| G4-5 rerank (exp3) | Rerankers on the RRF pool at K = 25 and 50: paired Recall@10, MRR and nDCG@10 differences against the pool; refusal AUROC and false-refusal rate at a false-answer rate of at most 5%, from the rerank score and from the dense cosine; spend at most $10.00; latency p50 and p95 per call |
| G4-6 refusal signal | RRF scores are reported for AUROC but are never proposed as a refusal signal |
| G4-7 failure report | Every arm-0 miss at rank 10 is assigned one cause from a fixed list (not retrieved at 50; retrieved but below 10; wrong version of the right unit; reference in question not matched; unit split across chunks; other). The rules, applied in this order, first match wins: a chunk of the gold unit in another version is in the top 10 → wrong version; the item is tagged `norm_reference` → reference not matched; the gold quote is not contained in any single exported chunk → unit split; the gold chunk's rank is above 50 → not retrieved at 50; rank 11 to 50 → retrieved but below 10; anything else → other, with a private note; counts per cause and per type |
| G4-8 capability priority | A Phase 9 capability is "confirmed" when its cause accounts for at least 10% of arm-0 misses or at least 30% of the misses of one question type; otherwise "not confirmed by the baseline". The order of confirmed capabilities is by count |

Not decided by these gates: any activation, any default, any site setting. Those belong to the existing embedding, binding and regression gates and to the owner, in later waves.

---

# v2 registration (2026-11-28, branch `plan/legal-phase10-v2`)

Everything below was registered before any governed file was taken or any governed run existed. The common definitions at the top of this file apply unchanged (paired bootstrap with 10,000 resamples and seed 20261128; the three readings "shown better", "shown worse", "no difference shown").

## Vocabulary and registered objects (v2)

| Rule | Registered meaning |
|------|--------------------|
| V-1 two meanings of "test" (D-54) | **Corpus split**: TRAIN, DEV, TEST of document groups in the manifest (D-11). **Tool split**: the `split` field of an item, `dev` or `test`. The verdict tool gates the tool split `dev` only. Golden v1 DEV half: written from DEV groups, tool split `dev`, ids hashed to `dev`; read by arms. Golden v1 TEST half: written from TEST groups, tool split `test`, ids hashed to `test`; read once per registered arm as a non-gating scorecard table. Real set: written by the lawyer from TEST groups only, tool split `dev` (the gated split), sealed by its hash, read once per registered arm by the scorecard. Real items that land in tool split `test` are scored and reported, never gated. "TEST is read by registration only" means the sealed items written from corpus-TEST documents |
| V-2 organisations (D-58) | **R**: the reference index, the unified baseline of plan 10-05; never relexed, rechunked, re-parsed or given tenant data. **L**: a second ingest of the same manifest; takes every rebuild and all tenant data. **E**: empty for good; the isolation probe. **A**: exists only if the Reference A probe fails and the owner chooses a legacy ingest (a separate plan). All are built from the same file manifest, so document names match |
| V-3 references (D-43) | **Reference A**, the general default configuration: `configs/l0-default.json`, the incumbent `rag_eval.regression` loads plus `RAG_BEHAVIOR_MODE=strict`. **Reference B**, general production's live configuration: `configs/l1-production.json`, written by plan 10-20 from values the owner reads on the day (the template is not registered). For Legal, B is the go-live reference and the legal configuration must be shown better than both. **DEV reference**: the D-16 baseline through the application, `configs/l2-v2-dense.json` on R; G1 to G4 keep their own reference |
| V-4 kinds of items (D-45) | Real set (gates); refusal questions, the no-answer items inside the real set (gate inside the same tool read); the public-test part of probe S (in memory; reading "not shown worse", D-63); golden v1 TEST half (reported, non-gating); probe T (not read by the scorecard) |
| V-5 noise band (D-56) | The `floor` of `eval/config/noise.json` at the commit a plan records (0.02 at `c5308abc`). It applies to the kinds the verdict tool reads. A wider per-site file exists only if the owner decides so before the scorecard registration, and then by a new commit of this file; it is never changed after a result |
| V-6 registered files | `configs/dev-arms-plan.json`, canonical SHA-256 `2ba1e16ee41075c0f1440c11ec89a9fc670c38499911537f2d250cad1a8f4ea8`; the arm files it holds; `configs/dev-site-arms.json`; `configs/gate-population.legal.json`. File hashes are in `configs/README.md`. A run checks the canonical hash and the file hashes before it starts. An arm file written later by a plan is the registered base plus the registered switch values of its rule, committed and pushed with its hash before its run |
| V-7 site constants | Present in every arm's process and not part of an arm's identity: `RAG_INGEST_ASYNC=on`, `RAG_PARSER_ALLOW_CLOUD=false`, the eval route variables, `RAG_DOMAIN_EXPERT_REVIEW` as plan 10-13 set it, internal URLs. Never set on any arm: `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT`. Every pair of an arm's registered `env` is set explicitly in its process, so each appears in the trace |
| V-8 ledger plan hash | `plan_sha256` of every legal ledger line is the SHA-256 of this file at the registration commit of plan 10-20 (the rule of `DOMAIN-SCORECARD.md` S-6: the registration file). The canonical hash of `configs/scorecard-plan.json` is recorded next to it in the scorecard record |
| V-9 readings | DEV arms through the application: `rag_eval.phase_compare` schema 3 as it is, with `configs/dev-site-arms.json`; its seed and resample count are recorded from its output. In-memory experiments: paired bootstrap, 10,000 resamples, seed 20261128. Scorecard: `rag_eval.ship_check --seed 20261128 --resamples 10000` |
| V-10 uses (D-22) | `eval` (private evaluation), `train` (fine-tuning data), `serve` (data shipped in the customer-facing site). Each needs cover in the licence wording read on the primary page |
| V-11 new spend caps (D-63; each a new resource outside the $32 of D-14, approved by owner decision 25) | Public-dev probes $6.00. Public-test part of probe S $4.00. Second index, organisation L $3.00. Site retrieval arms $10.00 in total (plan 10-12 $6.00, plan 10-14 $2.00, plan 10-19 $2.00). Terminology arms $5.00. Prompt arm $20.00. Fine-tune pilot $3.00. Fine-tune stage 1 $20.00. GPU rental $25.00. Query vectors $0.50. Scorecard $45.00. Total $141.50. Every cap is counted before each paid call; the call that would cross it is refused and recorded "not run (cap)". Only on a later approval: fine-tune full run $90, JuriFindIT in memory $3, a legacy ingest for Reference A $3, a serving endpoint |

## G5. Resources, public sets and the never-TRAIN reserve (plans 10-08, 10-02, 10-03)

| Rule | Criterion |
|------|-----------|
| G5-1 admission (D-22) | A resource is used only when it comes from its maintaining body or its authors, its licence or terms were read on that body's own page and saved with the date, and the wording covers the intended use among `eval`, `train`, `serve`. Unclear terms, or terms confirmed only through a secondary source, mean "not used" for that use, recorded with the reason |
| G5-2 row first (D-23) | Each resource has one register row, complete before its first file is read: page, licence wording, date read, language, size, access route, cost, admitted uses. The hash of each file taken is recorded by the taking plan and copied into the register by plan 10-20. A plan checks the row before it uses the resource |
| G5-3 fixed verdicts (D-29, D-61, D-62) | Admitted: Normattiva open data, EUR-Lex Italian versions (all uses); Corte costituzionale open data (`eval` yes, `train` no); EuroVoc 4.24 and the IATE download file (all uses); the identifier standards, drafting circulars and the EU style guide annex; EUR-Lex-Sum and MultiEURLEX (`eval` only). Admitted and not used: Gazzetta Ufficiale. Not admitted: Corte di Cassazione; JuriFindIT until its authors' written permission is recorded; the IATE website and search interface; the TESEO browser. Left out: TESEO open dataset (no equivalence relation). Not opened: LEXTREME tasks, exam sets and every other set of `BENCHMARKS.md` B.4 |
| G5-4 suitability (D-32) | A public set is suitable for retrieval question answering only when all hold: Italian text; terms on the primary page allow evaluation; it has queries with relevance judgements, or questions with an answer key whose supporting text is or can be put in a searchable corpus; it is not only a classification or entity-tagging task. Result, fixed: auxiliary with a derived probe, EUR-Lex-Sum (probe S) and MultiEURLEX (probe T). A set not named in G5-3 as admitted is not opened |
| G5-5 parts (D-34) | Public-dev: MultiEURLEX development split, EUR-Lex-Sum validation split. Public-test: the two test splits. An identifier found in any test part is test in every set and is removed from every public-dev index and query list; the count is recorded. Nothing of a public-test part is used for training, entry selection, prompt writing or tuning |
| G5-6 identifier lists (D-35) | Three lists, identifiers only: MultiEURLEX development and test; EUR-Lex-Sum Italian validation and test; the JuriFindIT document names, kept as a never-TRAIN reserve so the option stays open (D-61). Counts and the list file's SHA-256 are recorded. No benchmark text is kept |
| G5-7 never-TRAIN marks (D-35) | Before the split is written, every group whose key is in a list is marked `no_train`; the mark is carried across implementing pairs; a group in a public-test part goes to TEST; a group only in a public-dev part goes to DEV or TEST. The split script asserts that no `no_train` group has split `train` and that no public-test group has split `dev`, and exits non-zero otherwise. Counts per tier and set are recorded |
| G5-8 Tier A and Tier C (D-61) | TRAIN holds at least three large Tier A acts, taken from outside the reserved list. The 40 random Tier C acts are drawn from CELEX numbers outside the public lists (owner decision 38). The record states the resulting shares and that TRAIN and DEV/TEST differ by period inside Tier C |
| G5-9 first-experiment subset (D-61) | Plan 10-03 draws its large acts from the Tier A acts assigned to TRAIN; no `no_train` group is in the subset or behind a question |
| G5-10 egress rows (D-48) | Every vendor that an arm sends text to has a row with the retention and training wording read on its own page and dated, the opt-out, and the local alternative, before that arm sends anything. Evaluation runs send public legal text and drafted questions only. A vendor row that is not verified, or a vendor the owner's decision 32 does not allow for evaluation text, stops the arms that need it ("not run (owner decision 32)") |
| G5-11 a later set (D-63) | If the JuriFindIT authors' written permission is recorded, its parts and probe rules are registered by a new commit of this file before any of its files is opened. Until then no rule here carries a JuriFindIT part |
| G5-12 spend | Plan 10-08 makes no paid call |

## G6. Terminology selection and tenant files (plans 10-09, 10-22, 10-10)

Registered before the build (D-27). Thresholds are starting values; they are not changed after any DEV arm has run.

| Rule | Criterion |
|------|-----------|
| G6-1 sources (D-62) | EuroVoc 4.24, pinned by the SHA-256 of the file taken; the IATE download file from the owner's one export; the abbreviation table written by the lawyer reviewer. Nothing else |
| G6-2 relation and kinds (D-26) | Only labels of one concept (EuroVoc) or terms of one entry (IATE) link two terms. EuroVoc preferred label with its Italian non-preferred labels: kind `synonym`, or `abbreviation` when the non-preferred label is all capitals of at most 8 characters; mode `one_way`. IATE terms of one entry: `synonym`, mode `equivalent` when every kept term is Preferred or Admitted; a Deprecated term is a variant only, `one_way` (owner decision 35). IATE Term with Abbreviation: `abbreviation`, canonical the full form, `equivalent`. IATE Term with Short Form: `alias`, `equivalent`. Never imported: broader, narrower, related, matches to other vocabularies, other languages, kinds `translation`, `identifier`, `misspelling` |
| G6-3 common selection | (1) Italian labels and terms only. (2) Shape: 2 to 64 characters, at most 6 words, no parenthesis, at least one letter, at least one word that is neither a single letter nor an Italian stopword of the language registry; a term failing only the last test goes to the abbreviation track. (3) Occurrence: document frequency on TRAIN-split documents, as whole-word sequences after lower-casing and accent folding; a set is kept when at least one member has a TRAIN document frequency of 3 or more and the set still has two members. (4) Canonical: the member with the highest TRAIN document frequency; on a tie the source's preferred label. (5) General-language guard: a single-word variant found in more than 20% of TRAIN documents is dropped. (6) Homonyms: a term that would sit in two sets with different canonicals, inside one source or across sources, is removed from all of them; a set left with one member is dropped; the count is recorded. (7) Chains: a canonical is never a variant of another set; sets sharing a member are merged only when they are the same source concept. (8) Caps: at most 16 variants per set, kept by TRAIN frequency then length; at most 5,000 sets per source, kept by the canonical's TRAIN frequency |
| G6-4 provenance and builds | The `note` of each entry holds the source, its version or export date, the source entry id and the rule version; no free text. Each source has its own file; the union applies the homonym rule across sources; the build for the dense arm is the union without rows flagged `workaround` |
| G6-5 EuroVoc scope | Domain 12 (microthesauri 1206, 1211, 1216, 1221, 1226, 1231, 1236) and these microthesauri of other domains: 0421, 0426, 0431, 0436, 1011, 2436, 2446, 2811, 2836, 4006, 4016, 4031, 4426. The codes were written from memory of the scheme; the build compares each code with its label in the file taken and drops, with a recorded line, a code that does not exist there. The list is never extended after the build starts |
| G6-6 IATE filters | Owner's export: language Italian; domain law with its subdomains, and LAW CJEU; term types Term, Abbreviation, Short Form; evaluation Preferred, Admitted, Deprecated; reliability 3 and 4 stars; format TBX. Build: primary entries only; lifecycle not historical, proposed or abandoned; an entry needs two Italian terms after the filter |
| G6-7 abbreviation track (D-31) | No abbreviation is taken by rule alone: every row is approved or written by the reviewer. Canonical side: the full form as the official citation rules write it. An abbreviation with two expansions in legal use is left out unless the reviewer names one as dominant; one equal to a common word after normalisation is left out. A row whose abbreviation has only single-letter parts is flagged `workaround`, written with the abbreviation as the canonical side of an `equivalent` entry, used in the `RAG_TERMINOLOGY` arm only and left out of the dense build (D-62) |
| G6-8 reviewer reading | Samples, seed 20261128: every abbreviation row; 150 EuroVoc sets stratified by microthesaurus; 100 IATE sets of reliability 4; 150 of reliability 3; 50 Deprecated variants when they are included. A rejected entry is removed. A stratum with more than 10% rejected is not imported as built: the fixed next step is reliability 4 only for IATE and domain 12 only for EuroVoc, and that stratum is sampled once more. Decisions come only from the reviewer's own input. Without a reviewer: "G6-8: not met: no reviewer" and no dictionary is imported |
| G6-9 no leakage (D-27) | The build opens TRAIN-split documents only and asserts it per file; it reads no golden item, no DEV or TEST document and no result. Record lines `documents outside TRAIN read: 0` and `golden or result files read: 0` |
| G6-10 dry run (D-25) | Each file validates on the admin import route with `dry_run` true and zero issues, inside the limits (1 MB and 5,000 rows per file, 16 variants and 64 characters per term). Plans 10-09 and 10-22 apply nothing. The preview route confirms or refutes the single-letter reading; refuted means the `workaround` rows are removed |
| G6-11 identifier and structure files (D-30) | Document key: URN:NIR, CELEX (ELI as alias) or ECLI, exactly as the source gives it. Attribute schema: the 11 definitions of `TERMINOLOGY.md` 6.3. Identifier patterns: the six candidates of 6.4, each accepted by the application's pattern test on TRAIN text, a refused one rewritten once or dropped. Rule set and header template written from TRAIN documents; the rule set's dry-run import ends with exit 2 and zero invalid entries. Plan 10-10 saves nothing to a tenant |
| G6-12 Phase 9 files | Unit addresses in both spellings, per-unit validity dates and the alias seed are prepared and hashed. Nothing reads them in this phase |
| G6-13 spend | Plans 10-09, 10-22 and 10-10 make no paid call |

## G7. Public-dev probes (plan 10-11)

Registered before any benchmark document is opened. Both probes are **derived** (D-33): they measure the retriever stack only (embedding, lexical, fusion, rerank) and say nothing about chunking rules, terminology stages, the prompt or any site setting.

| Rule | Criterion |
|------|-----------|
| G7-1 pilot first (DOM-14) | The reference arm on 20 probe-S queries over a 500-document slice runs end to end before any other arm; its measured tokens per document give the projection of the full run |
| G7-2 index | Per part, one in-memory index: the Italian texts of the part, one copy per CELEX number (the EUR-Lex-Sum copy wins), each cut to its first 8,192 tokens, split into 512-token pieces, document score equal to its best piece. The same index for every arm. No database connection |
| G7-3 probe S | Query built mechanically from the summary: lines with an act number or a CELEX string dropped; the first 96 tokens, cut back to the last sentence end; under 20 tokens dropped (count recorded). The rule is checked on the set's own Italian training samples only; if it drops more than half of them or leaves act numbers in, it is changed by a new commit before any public-dev arm runs. Relevant: the act with the same CELEX number. Metrics doc@1, doc@10, MRR@10; primary doc@10 |
| G7-4 probe T | Queries: the Italian descriptors of 300 EuroVoc concepts per part, sampled with the seed from concepts of the original assignment that have 5 to 50 relevant documents in the part. Relevant: MultiEURLEX documents of the part annotated with the concept. Metrics nDCG@10, Recall@100; primary nDCG@10. Reported only; it never enters a verdict (D-61) |
| G7-5 arms and order | BM25 with Italian stemming; the reference `text-embedding-3-small`; `BAAI/bge-m3`; `voyage-law-2`; `voyage-4-large`; `Qwen/Qwen3-Embedding-8B` at 1024 dimensions; the Italian legal sentence encoder only if G1-5 read "follow-up plan"; RRF of BM25 with each dense arm; then rerankers on the top 25 of the reference fusion pool: `local_bm25`, Voyage `rerank-3-lite`, Voyage `rerank-3`, the Cohere reranker. When the cap cannot cover all, arms are cut from the end of this order (D-38: no candidate is preferred for its name) |
| G7-6 reading | For each arm against the reference: the paired difference of the primary metric with its interval and one of the three readings. Every table is headed "derived probe, retriever stack only" |
| G7-7 circular cells (D-36) | Not read, printed "circular, not read" with no number: any arm built from EuroVoc (terminology expansion, its dense variant, a lexical dictionary built from EuroVoc) on probe T; any arm on a probe whose queries were written after seeing that arm's results. Read with a note: encoders pre-trained on collections of EU law (exposure cannot be ruled out, DOM-13). Read: a model fine-tuned by this phase, because G12-1 keeps every public document out of its pairs |
| G7-8 spend (D-63) | At most $6.00 |
| G7-9 test parts | No public-test document is fetched or embedded and no public-test query is scored by plan 10-11; the loader raises on a test-part identifier. Public-test parts are read only by plan 10-21, once per registered arm, each read a ledger line (D-47) |
| G7-10 no selection | No arm is selected on a derived probe alone |

Expectation written in advance: with about 185 paired queries, differences under about 6 points of the primary metric will read "no difference shown". That is a valid outcome.

## G8. Site arms: common rules and the ladder on organisation R (plan 10-12)

| Arm | File | Adds to its base |
|-----|------|------------------|
| l0 | `l0-default.json` | Reference A; probed only (G8-7) |
| l2 | `l2-v2-dense.json` | the D-16 baseline through the application: v2, dense only, Italian settings (DEV reference) |
| l3 | `l3-lexical.json` | lexical search with `ts_rank_cd` |
| l4 | `l4-bm25.json` | BM25 lexical scoring (k1 1.2, b 0.75) |
| l5l | `l5l-local-rerank.json`, `-ts` | the local reranker on l4, or on l3 for `-ts` (no third party) |
| l5v | `l5v-voyage-rerank.json`, `-ts` | the Voyage reranker `rerank-3` on l4, or on l3 for `-ts` (question and chunk text go to Voyage) |

| Rule | Criterion |
|------|-----------|
| G8-1 route (D-53) | Every arm runs through `eval/harness/run-smoke.mts` called directly with `--base-url`, `--org <organisation of the arm's index>`, the item file, a scratch copy of the arm file with an empty `env`, and `--no-gate`. Not used on the site: `regression run`, `calibrate refusal --base-url`, `lexical_compare --base-url`, sweeps. DEV arms may run in local application processes against the legal database |
| G8-2 configuration proven (D-59) | A run is accepted only when every pair of its registered `env` appears with the same value in `effective_config.rag_env` of its first trace, the prompt hash there equals the registered hash of the prompt that run uses, and `RAG_PRE_CONTEXT` and `RAG_POST_CONTEXT` are absent. A run that fails is repaired and re-run once before scoring, with the reason recorded |
| G8-3 trace marker | The stage an arm adds is served on its traces: a lexical leg present (l3); `lexical_scoring_bm25` on requests with a lexical leg and no `lexical_stats_unavailable` or `lexical_bm25_failed` (l4); the reranker named and not skipped (l5); the identifier block (G9); the terminology stage with the layer version of the arm's import (G10); chunks of the candidate chunking profile, the effective lexical version (G11) |
| G8-4 kept count (D-50, D-55) | The items are the DEV half file of golden v1 with its recorded SHA-256; the number of items a run scores equals the DEV count of the freeze record. A difference stops the plan |
| G8-5 organisation rule (D-58) | Organisation R receives no relex, rechunk, re-parse or tenant data; lexical statistics (`rag:lexstats enable`) are allowed. Its chunk count and lexical version are read before and after a plan that names it |
| G8-6 small run first (DOM-14) | A 20-item run of l2 and l3 with one arm comparison ends before any full run |
| G8-7 Reference A probe (D-58) | 5 seeded DEV questions under `l0-default` on R. "served" when each returns at least one candidate of R; otherwise "not servable on R". R is not changed to make the probe pass; the owner's choice (decision 21) is a legacy ingest in its own organisation by a separate plan, or Reference B as the only gate |
| G8-8 base of the rerank arms | The rerank arms run on l4 unless l4 is shown worse than l3 on `recall_at_10`, or the lexical statistics of R are not ready after `rag:lexstats enable` and `check` (l4 is then "not run (statistics not ready)"); then the `-ts` files run instead. `l5v-voyage-rerank-ts` runs in every case as the production-like DEV preview; it is not Reference B |
| G8-9 reading | Per arm: `recall_at_5`, `recall_at_10`, `mrr`, `correct_refusal_rate`, `false_refusal_rate`, overall, per category slice with at least 30 items and per item group of `configs/dev-site-arms.json`; the paired difference against its base rung and against l2 with intervals and one of the three readings. Latency of a local process is recorded as such and never against a budget rule |
| G8-10 measured noise | The leader is run twice; the mean differences between the two runs are recorded as run-to-run noise. It changes no band |
| G8-11 leader | (a) Keep the arms shown better than l2 on `recall_at_10` and not beyond the noise band worse than l2 on any metric of any gated slice. (b) Of those, take the highest mean `recall_at_10`. (c) Arms whose paired `recall_at_10` difference against that one reads "no difference shown" are tied with it; among tied arms the one with no third party wins, then the one with fewer switches. If (a) keeps none, the leader is `l2-v2-dense` |
| G8-12 third party | A Voyage arm runs only when the egress row is verified and owner decision 32 allows that vendor for evaluation text; else "not run (owner decision 32)" |
| G8-13 spend | Site retrieval arms $10.00 in total: plan 10-12 at most $6.00, plan 10-14 at most $2.00, plan 10-19 at most $2.00, counted from each run's provider usage before the next starts |
| G8-14 no activation | No embedding profile, binding or chunking profile is activated; the deployed site is not changed by a DEV arm |

## G9. Organisation L, identifier index and filter (plan 10-14)

| Rule | Criterion |
|------|-----------|
| G9-1 storage (D-58) | The projected database size with L is shown to the owner and accepted (decision 39) before the ingest |
| G9-2 ingest | The same manifest, commands and switches as the baseline (G2), sample dry run first, at most $3.00; at least 99% of files `ready`; stored hashes equal the manifest's; one tenant key; the set of document names of L equals R's and the manifest's |
| G9-3 equivalence | The leader on L, before any tenant data, against the leader on R: mean differences recorded as re-ingest noise. An absolute difference above the noise band on any of the five arm metrics overall is FAIL and stops the plan |
| G9-4 tenant data (D-30) | Only into L, only through the admin routes and report-first commands: 11 attribute definitions; the attribute import (dry run with zero invalid rows, then apply); the accepted identifier patterns; `npm run rag:identifiers` |
| G9-5 index arm | `l6i` (leader plus `RAG_DOC_ATTRIBUTES=true`, `RAG_IDENTIFIER_INDEX=true`) against the leader on L. Kept when shown better on `recall_at_10` or `mrr`, overall or on the `norm_reference` group, and not beyond the noise band worse on any metric of any gated slice |
| G9-6 filter gate (D-62) | `l6f` (l6i plus `RAG_IDENTIFIER_FILTER=true`) runs only if the index is kept. On the `norm_reference` items of the DEV half, the false-refusal rate with the filter minus the rate without it must be at most the noise band; and no gated slice may be beyond the band worse. Otherwise the filter is "off until the reference-key capability exists". In strict mode an asked identifier absent from the tenant refuses the question; that is the wanted answer only for an act that is not in the corpus |
| G9-7 isolation | After tenant data exists in L, organisation E retrieves nothing for 5 probe questions and holds no attribute, pattern or identifier row |
| G9-8 spend | Ingest at most $3.00; arm runs inside plan 10-14's share of G8-13 |

## G10. Terminology arms on the site (plan 10-17)

| Rule | Criterion |
|------|-----------|
| G10-1 import protocol (D-25, D-62) | Only layer `workspace` of organisation L, only through the admin import route. Before the first import the layer is exported and its version and entries hash recorded. Each import: `dry_run` true, then `dry_run` false with `expected_version` equal to the version the dry run saw. After an import: wait two minutes; the layer version on the first trace of the arm equals the import's. An import is undone by a `replace` import of the export, proved by an equal entries hash |
| G10-2 load time (D-62) | The terminology stage's duration on a cold cache (p95 of 5 requests) is measured before any arm is read. Below the chat stage timeout of 50 ms: PASS. Otherwise "above the chat timeout": the arms are still read (the eval profile allows 1,000 ms), and a terminology switch may enter the legal configuration only with the owner's decision 42 |
| G10-3 comparison side (D-28) | The same site without the switch, with `RAG_LEXICAL_SEARCH=true` on both sides: the base `l7b` is the ladder leader when it has lexical search, else `l3-lexical`, plus the identifier switches when the index was kept |
| G10-4 order | Source 1 (EuroVoc) alone, source 2 (IATE) alone, source 3 (the reviewer's abbreviation table) alone, each by a `replace` import; the union of the kept sources; then the dense variant (`RAG_TERMINOLOGY_DENSE=true`) on the union built without `workaround` rows, against the same build with the dense switch off |
| G10-5 keep rule | A source, the union or the dense variant is kept when its arm is shown better than its off side on `recall_at_10` or `mrr`, overall or on the `paraphrase` group, and not beyond the noise band worse on any metric of any gated slice. A source that is not kept is left out (D-28) |
| G10-6 isolation (D-25) | Organisation E keeps no dictionary: a request from E shows zero terminology matches. The shared layer is never written |
| G10-7 circular cells (D-36) | An arm built from a resource is not read on a probe whose queries or labels come from that resource: the EuroVoc arms on probe T. The golden set is drafted from corpus text, so its cells are read |
| G10-8 spend | At most $5.00 |
| G10-9 final layer | If the dense variant is kept, the candidate layer is the build without `workaround` rows; else the union with them; with no kept source the export is restored. The final version and entries hash are recorded |

## G11. Structure, stemming and lexical dictionary (plan 10-19)

| Rule | Criterion |
|------|-----------|
| G11-1 order and base | In organisation L only, in this order: structure (one rechunk), stemming (one relex), lexical dictionary (one relex of stale chunks). The working base is the leader plus the kept identifier and terminology switches, with `RAG_LEXICAL_SEARCH=true` in every case (a leader without lexical search is replaced by `l3-lexical` for these arms) |
| G11-2 structure arm | Rule set import (dry run with exit 2 and zero invalid entries, then apply) and the header template, into L; one `npm run rag:rechunk -- --profile <candidate>` after its own report; `npm run rag:identifiers` again; the arm is served through the per-request override `chunking_profile_by_doc_type`. If the first trace does not show chunks of the candidate profile, the arm is "not run (profile not servable per request)". No chunking profile is activated |
| G11-3 conformance | The share of documents cut by rule and the documents flagged as not conforming are recorded; no threshold |
| G11-4 stemming arm | `RAG_LEXICAL_STEM_IT=true`, then `npm run rag:relex` for L; lexical statistics rebuilt and checked when the base scores with BM25. Off side: L's report before the relex under the same query-side configuration. The effective lexical version is stated |
| G11-5 dictionary arm | Only with a non-empty selected dictionary: `RAG_LEXICAL_DICTIONARY=true`, then `npm run rag:relex -- --stale-dictionary` for L. Off side: L's report before that relex |
| G11-6 keep rule | An arm is kept when shown better than its off side on `recall_at_10` or `mrr`, overall or on a judged group of `configs/dev-site-arms.json`, and not beyond the noise band worse on any metric of any gated slice. An arm that is not kept is rolled back by a rebuild with its switch off |
| G11-7 index state | The final state of L (chunking profile served, lexical version, dictionary layer version and entries hash, pattern count, attribute schema hash, statistics ready or not) is recorded with one hash over those values |
| G11-8 refusal threshold | No calibrated refusal cell exists for this site and none can be applied per site; `RAG_REFUSAL_THRESHOLD=true` is not an arm. A threshold fitted from traces by a scratch step is report-only |

## G12. Fine-tune arm (plans 10-15, 10-18)

| Rule | Criterion |
|------|-----------|
| G12-1 inputs (D-39, D-60, D-35) | Training pairs, hard negatives and the kit's dev corpus come only from TRAIN groups of the manifest. A scratch step writes a TRAIN-only bundle with its own manifest before query generation and asserts per chunk that its group is TRAIN and on no public list. Constitutional Court text (Tier D) and golden evidence documents are excluded. The full export is deleted before `generate`. Assertion points A1 to A9 each write a count line; a failed assertion stops the plan |
| G12-2 settings | The base models and the recipe of `eval/config/finetune.json` at the recorded commit, unedited. The scratch configuration passed with `--config` differs only in `prices`, `generator_model` and `judge_model`; its key-level difference and SHA-256 are in the record before the first paid call. No recipe value changes after a result |
| G12-3 spend and stages (D-41) | Each step's free dry-run projection is at most its cap before the paid run; the pipeline's own budget meter enforces it. Pilot (about 300 chunks) at most $3.00 with invalid batches at most 5% of calls, else stop. Stage 1 (about 5,000 TRAIN chunks) at most $20.00. Query vectors at most $0.50. GPU rental at most $25.00 for all training and scoring. A step stopped by its budget is "stopped (cap)" and the arm continues with what the cap bought |
| G12-4 one run | One training run per base, seed 42. The checkpoint is chosen by the kit's dev pairs (inside TRAIN), never by a golden DEV result. A failed or diverged run is recorded as failed; no second seed |
| G12-5 reading | On golden DEV and, in a separate table, on each public-dev part: paired Recall@10, unit@10 and doc@1 differences of the fine-tuned model against (a) its frozen base `Qwen/Qwen3-Embedding-0.6B` under the same prompts and the 512-token limit and (b) arm 0, with intervals and readings. "Fine-tuning shown effective": shown better than the frozen base on Recall@10 or unit@10. "Worth a database profile": shown better than arm 0 on Recall@10 or unit@10, not shown worse on any slice with at least 30 items, and not shown worse than the best frozen candidate of G4-3 |
| G12-6 stage | The full TRAIN run may start only if stage 1 reads "shown effective" on golden DEV and the owner gives a second approval (decision 31). Otherwise the arm ends with "no gain at stage 1". It is not part of plans 10-15 and 10-18 |
| G12-7 offline gate | The pipeline's own offline gate is recorded as passed or failed. It selects nothing here, because its queries are synthetic |
| G12-8 no circular reading (D-36) | The fine-tuned model is not read on a probe whose queries were generated by the same model from the same documents; the pipeline's test queries are the offline gate only |
| G12-9 second base | `BAAI/bge-m3` is fine-tuned on the same pairs only if the frozen `BAAI/bge-m3` is shown better than the frozen default base on golden DEV Recall@10, and the GPU cap allows |
| G12-10 side arm (D-40) | The scratch fine-tune of an Italian legal encoder runs only on owner decision 29, in memory, with the same pairs; it is labelled side arm and selects nothing. If shown better than both the pipeline's model and arm 0, the record proposes a product plan |
| G12-11 no activation (D-18, D-63) | No slot is bound, no vector is written to the database, no profile, binding or declaration changes. The one database write is the consent grant. Binding and activation evidence accept only `human` or `production` items, so they wait for items from pilot users or go-live |

Expectation written in advance: with about 240 answerable DEV items, a difference under about 6 points of Recall@10 will read "no difference shown". That is a valid outcome and not a reason for a second run.

## G13. System prompt arm (plan 10-16)

| Rule | Criterion |
|------|-----------|
| G13-1 the prompt (D-42) | A value for `RAG_SYSTEM_PROMPT` with `{{context}}` exactly once and the notice that the site gives no legal opinion, in Italian; text outside the repository; SHA-256 and length recorded; read by the lawyer reviewer before the arm runs, recorded from the reviewer's own reply |
| G13-2 which prompt ran (D-59) | `RAG_PRE_CONTEXT` and `RAG_POST_CONTEXT` are unset; the prompt hash on each run's first trace equals the registered hash of that run's prompt |
| G13-3 runs | The leader configuration on organisation R; a seeded 100-item subset of the DEV half (seed 20261128; 75 answerable stratified by type, 25 no-answer), fixed and hashed before the first run; both runs with cited answers in strict mode |
| G13-4 identity | Per item the retrieved chunk ids are equal in the two runs; on each no-answer item the refusal outcome and the refusal text are equal. A failed check stops the reading |
| G13-5 reading | Faithfulness and answer relevance (report-only: the Italian judge has no calibration cell), invalid-citation rate, citation coverage, share of answers carrying the notice, each with its paired difference and interval. The prompt is kept when G13-4 passed, the legal run's invalid-citation rate is not above the general run's, and neither judge mean is shown worse |
| G13-6 spend | At most $20.00 |

## G14. Real set (plan 10-13)

| Rule | Criterion |
|------|-----------|
| G14-1 acceptance (D-54) | The owner accepted (decision 19) that sealed real items carry the tool split `dev`; otherwise the plan does not start |
| G14-2 authorship (D-49) | Every item is a question the lawyer reviewer wrote without seeing any arm's result, imported with `npm run rag:questions-import`, labelled by the reviewer in the review panel, promoted with `python -m rag_eval.review_queue promote-db`. No session writes, rewords or labels an item. A machine-drafted item never counts |
| G14-3 source split | Answerable items cite only documents of TEST-split groups, from the writable list: TEST documents of R whose document-group hash gives the tool split `dev` |
| G14-4 size | Gated items (tool split `dev`, real provenance, approved): at least 100, of which at least 25 no-answer. Target for the reviewer: about 115 answerable and about 45 no-answer. A shortfall is closed by more questions from the reviewer; items are never moved by hand |
| G14-5 composition (D-56) | Among gated items at most three categories, each with at least 30 items. Legal question types are tags |
| G14-6 personal data | The import's masking and the promotion's re-check both pass; a failing item is dropped by the tools and counted |
| G14-7 quotes | Quotes are one sentence. Before the freeze the count of answerable gated items whose quote is inside a single chunk of R is recorded; plan 10-21 records the same count for L before its runs. Nothing is dropped |
| G14-8 freeze (D-55) | SHA-256 of the item file and of the split manifest, counts per tool split and category, before any arm, experiment or calibration reads an item. The set never passes through a tool that filters by the hash of the item id; the count scored must equal the count sealed |
| G14-9 second batch (D-47) | If the owner agreed (decision 24), a second batch of questions stays with the owner, unimported, for a later registered attempt |
| G14-10 not binding evidence (D-60, D-63) | These items have provenance `historical`; they count for the scorecard and never as evidence for a binding or an activation |

Without a reviewer who can deliver the set: G14 is recorded "not met: no real set", the scorecard cannot be read on gate population `real`, and no legal production project is built (D-46).

## G15. Configuration record (plan 10-20)

| Rule | Criterion |
|------|-----------|
| G15-1 content (D-44) | The legal configuration holds only candidates that their own gate selected (G8-11, G9-5, G9-6, G10-5, G11-6, G13-5) and the owner accepted. The owner may decline a candidate, never add one |
| G15-2 egress (D-48) | Each vendor row has the owner's decision for live customer questions (decision 32 part ii). A candidate that needs a declined vendor is removed before registration |
| G15-3 candidate file | `configs/legal-candidate.json`: the leader's `env` plus the switches of the kept arms; the record names the tenant data by hash, the prompt hash and the index state hash of L |
| G15-4 Reference A | `configs/l0-default.json` equals the incumbent the regression tool loads at the recorded commit plus `RAG_BEHAVIOR_MODE=strict`, checked by a script; a difference stops the plan and the file is not edited to match |
| G15-5 Reference B | `configs/l1-production.json` holds the values the owner read on general production on the day, plus this site's language values; no placeholder; no session reads production. It answers from organisation R; the record states R's ingestion state |
| G15-6 embeddings (D-18, D-63) | No embedding profile, binding or fine-tuned slot is in the legal configuration of this scorecard. Their in-memory readings (G4-3, G12-5) are listed as "proposed, not in the candidate" |
| G15-7 registration | `configs/scorecard-plan.json` (a `RegressionPlan`: stage `b`, split `test`, primary metric `recall_at_10`, the three configurations, incumbent `l1-production`, test budget 9) and `configs/scorecard-arms.json` validate against their contracts; all hashes are recorded and the commit is pushed before plan 10-21 |
| G15-8 band | 0.02 unless V-5's exception was registered |
| G15-9 no candidate | With no selected candidate the scorecard still scores the references and records `no_gain` |

## G16. The legal scorecard (plans 10-21 and 10-23)

Instantiates `DOMAIN-SCORECARD.md` for Legal, with the route of D-53.

| Item | Registered value |
|------|------------------|
| Reference A | `configs/l0-default.json` on organisation R; gates when servable (G8-7, decision 21) |
| Reference B | `configs/l1-production.json` on organisation R; the go-live reference; always gates |
| Candidate | `configs/legal-candidate.json` on organisation L |
| Population | the real set of G14, gate population `real` through `configs/gate-population.legal.json` (`min_items` 100; provenances `production`, `human`, `historical`) |
| Target metric (D-57) | `recall_at_10`; `mrr` is reported as the second reading and never replaces the target |
| Seed and resamples | 20261128; 10,000 |
| Noise band | V-5 |
| Composition | G14-5: at most three categories of at least 30 gated items |
| Reads | One per arm and sealed set: the real set, the golden v1 TEST half, the public-test part of probe S; at most 9 ledger lines, each appended before its run |
| Verdict | `better` or `no_gain` |

| Rule | Criterion |
|------|-----------|
| G16-1 registration (D-47) | This file, the three configuration files, the plan file and the population file equal the registration commit of plan 10-20; the sealed sets equal their recorded hashes; the owner gives the go for the TEST read |
| G16-2 same manifest (S-1) | Both reports of a verdict read carry the same golden hash and filter, gate population `real` and the same gated item ids |
| G16-3 route (D-53, D-55) | Direct harness per arm with the organisation of its index, then `runner score --gate-population`; the gated count the tool prints equals the sealed gated count |
| G16-4 configuration (D-59) | G8-2 on a probe trace of each deployment before anything is scored |
| G16-5 verdict tool (S-2) | `rag_eval.ship_check --baseline <reference> --candidate <legal> --target recall_at_10 --seed 20261128 --resamples 10000 --gate-population <phase file>`, once against each gating reference. Pass: the target's paired 95% interval lies above zero and no metric of the overall, language or category slice falls beyond the noise band. The refusal questions are gated inside this read (the no-answer slice) |
| G16-6 verdict (D-45) | `better`: G16-5 passes against every gating reference and the public kind is not shown worse (G16-7). Anything else is `no_gain`, recorded with the failing rule and its numbers |
| G16-7 public kind (D-61, D-63) | In memory, on the public-test part of probe S only: the retriever stack of each arm's configuration; primary doc@10. Reading in the verdict: the legal stack is not shown worse than the stack of each gating reference. The record states that the kind covers EU legislation at document level for the retriever stack and nothing of national law, article level, refusal or versions. Spend at most $4.00 |
| G16-8 one read (S-6, D-47) | Each arm reads each sealed set once. Every read is one line of `eval/decisions/test-split-ledger.jsonl` (run id, config name, V-8 plan hash, `registered` true, golden set `private`, split `test`), valid against the ledger contract and appended before its run. A scored run is never repeated |
| G16-9 report (DOM-03) | Retrieval, answers and citations, refusal, latency against `eval/config/latency-budgets.json` and cost, overall and per gated slice, with paired differences and intervals. Judge scores (S-3) are report-only: the Italian judge has no calibration cell. Latency (S-5) and the invalid-citation rate are reported with their readings for the owner's decision and are not verdict rules here. Golden v1 TEST half: a second, non-gating table with the reviewed items shown alone |
| G16-10 no gain (DOM-05) | On `no_gain` the site goes live on the reference configuration: Reference B unless the owner decides Reference A. Nothing is adjusted after the result. A new attempt is a new registration on real items no arm has read |
| G16-11 after the run | The deployment's environment is restored, the eval endpoint disabled and its secret removed. The record carries the scorecard version and the settings whose change needs a re-read (DOM-09). Spend at most $45.00 |

Expectation written in advance: with about 100 answerable gated items, a paired difference under about 8 points of `recall_at_10` will read `no_gain`. Against Reference B, which already has lexical search and a reranker, that is a high bar. `no_gain` is a valid outcome.

## G17. Capability arms after Phase 9 (reading rules registered now; no plan yet)

The switches of the capabilities do not exist on trunk, so no arm is planned. When Phase 9 delivers them, each capability is one arm on organisation L against the legal configuration then in force, on the DEV half of golden v1, under G8-1 to G8-4.

| Rule | Criterion |
|------|-----------|
| G17-1 unit locators | Judged on the `multi_unit` and `rule_lookup` groups and on the scratch metric unit@10. Kept by the rule of G11-6 |
| G17-2 point-in-time retrieval | Judged on the `point_in_time` group and on the scratch metric version@1, because the report cannot tell two versions of one document apart. Kept by the rule of G11-6 |
| G17-3 reference keys | Judged on the `norm_reference` group and on the scratch metric ref_exact@1, with the false-refusal gate of G9-6 |
| G17-4 inputs | The tenant files are those prepared by plan 10-10 (G6-12), completed by the reviewer's abbreviation table as the alias seed |
| G17-5 a second scorecard | A scorecard attempt with capability arms is a new registration on real items no arm has read (D-47): the second batch of G14-9, or new items |
| G17-6 caps | New caps are registered in this file and approved by the owner before those arms run |

Not decided by the v2 gates: any activation, any repository default, any site setting. Those belong to the existing embedding, binding and chunking gates and to the owner (SITE-11).
