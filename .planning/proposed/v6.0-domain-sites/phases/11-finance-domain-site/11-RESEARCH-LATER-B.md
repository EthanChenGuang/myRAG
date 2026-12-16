# Phase 11 (Finance): research addendum B for the later waves

**Researched:** 2026-12-06, branch `plan/11-later-waves`. Desk research on the repository and its committed records. No call to the finance project, Vercel or a vendor; nothing installed or committed.
**Covers:** item 3 (terminology), item 4 (query translation, translated refusal floor, document translation), and stub facts for two later plans.
**Does not cover:** the site run route, the query-side ladder, embedding and reranker on the site, organisation L, the scorecard (`11-RESEARCH-LATER-A.md`). Where an arm goes through the application this file says "measured by the run route of item 1".
**Marks:** VERIFIED (read in code or a committed record), INFERRED (follows from verified facts), OPEN (cannot be settled by reading).
**No text (D-03):** counts, hashes, switch names, paths and readings only; no corpus, question, answer or dictionary text, and no example term.

Short names: `P11` this directory; `P10` Legal's; `K` = `P11/checks/phase11_checks.py`; `REC` = `eval/reports/phase-11-live`.

## Summary: what the planner must decide

1. **Query translation cannot act on this site, on any pair.** The rule reads document shares per tenant (R: `en` 0.32, `it` 0.28, `zh` 0.40) against a code constant 0.2. The translated refusal floor needs a translated variant, so it cannot act either. Both are registered `cannot act` readings, not arms.
2. **An in-memory estimate can be measured instead**, over the read-only export of R: the 357 DEV questions translated by a Claude model on the direct Anthropic API. About $2.15, automatic. It gives hand-off need 5 a value and bounds what a dictionary can do. Run it first.
3. **A cross-language dictionary entry is configuration, not a bend.** The product's decision record says such a pair is entered as `alias` or `synonym` with `language: any`; the validator accepts it and the matcher ignores language.
4. **`RAG_TERMINOLOGY` does nothing without `RAG_LEXICAL_SEARCH=true`.**
5. **No admitted source covers Chinese.** Admitted for `serve`: US-GAAP labels (`en`), the IATE download file (`it`, `en`; the owner's EU Login export), the ECB glossary (`en`). Three languages need model-drafted equivalents.
6. **There is no reviewer (A-20).** Legal's rule G6-8 ended in `not met: no reviewer` and no import. Recommended: two sources kept apart, "official" (machine checks only) and "drafted, machine read" (the Amendment 2 precedent). Owner decision.
7. **Every arm that writes tenant data needs organisation L with the corpus in it** (dictionary import, dictionary relex, document translation). The wave order puts L (item 2) after items 3 and 5. Builds, dry runs and estimates do not need L.
8. **Document translation moves a pair only through the question's language.** Target `en` moves `en->it` and `en->zh`; `it` moves `it->en` and `it->zh`; `zh` moves `zh->en` and `zh->it`. About $5.0, $5.1 and $9.7 on the CLI's meter; 84,334 sequential calls in all.
9. **Document translation does not lift the refusal floor**: translation-only hits carry no similarity. The arm reads recall and refusals side by side.
10. **Rule V-16 exceptions are needed** for every step through the product's query layer or document translator: both use the OpenRouter provider.
11. **The translation budget meter is not a cost record** (source tokens at fixed list prices). The actual needs a vendor-side figure; the step is owner-started.
12. **Translate documents after the embedding decision of item 6**: translation vectors belong to the active profile.
13. **The helper needs its own plan**, tests first (precedent 11-09). The interface is in Q9.

## Q1. What the terminology switches can do in three languages

### (a) Entry kinds

| Kind | Query expansion (`RAG_TERMINOLOGY`) | Lexical dictionary (`RAG_LEXICAL_DICTIONARY`) |
|---|---|---|
| `synonym`, `abbreviation`, `alias` | yes | yes |
| `identifier`, `misspelling` | yes | no (`EXCLUDED_KINDS`) |
| `translation` | **never**: `if (entry.kind === 'translation') continue;` | **yes**: turned into `synonym`, `one_way` |

VERIFIED `src/lib/rag/terminology/matcher.ts:186-224` (line 192 for translation); `src/lib/rag/lexical/resolve-options.ts:46, 62-73`. This is hand-off need 6: translation pairs are stored and never expand a query; also `.planning/phases/04.1.1-domain-terminology-dictionary-expert-maintained-synonyms-que/04.1.1-CONTEXT.md:100` (D-32).

### (b) Language awareness

- **The matcher does not look at language.** `matcher.match(args.standalone)` runs every non-translation entry against the query; neither `buildMatcher` nor `expandMatches` reads `entry.language`. VERIFIED `src/lib/rag/v2/stages/query.ts:244-247`, `matcher.ts:226-277`, `src/lib/rag/terminology/expand.ts:52-73`.
- **Chinese.** Han surfaces match as substrings, longest match first, without a segmenter; a Han-only surface under `min_han_chars` (default 2) is left out. VERIFIED `matcher.ts:97-122, 194, 243`; `rag-sidecar/src/rag_sidecar/contracts/terminology.py:142`.
- **Latin script.** Whole word sequences, elisions and possessives folded as the tokenizer folds them; no stemming. VERIFIED `matcher.ts:66-94, 113-119`.
- **Expansion.** `one_way`: a variant in the query adds the canonical. `equivalent`: any member adds the canonical and the other members. One hop. Terms are tokenized with `queryLexicalTokens` (Han runs give segmenter words and character bigrams). VERIFIED `expand.ts:21-33, 52-73`; `src/lib/rag/lexical/tokenize.ts:189-204, 344-364`.
- **The expansion list has no language filter**: the `term:0` call sends `lexicalLanguages: null`, so a token of one language reaches chunks of that language from a question in another. VERIFIED `src/lib/rag/v2/stages/search.ts:780-800`.

**Can one entry hold terms of two or three languages?** Yes.

- The validator checks the entry's `language` only against the enabled languages, and accepts `any` for every kind but `translation`: `if (item.language !== ANY && !enabled.has(item.language)) one('invalid_language', ...)`. It never compares a term's script or language with the entry's language. VERIFIED `src/lib/rag/terminology/validate.ts:128-131`.
- SQL accepts `any`: `CHECK (language = 'any' OR language ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$')`. VERIFIED `supabase/migrations/0471_terminology_schema.sql:35`.
- **It is the product's stated route, so it is configuration.** D-32 of Phase 4.1.1 ends: "A cross-language pair that should expand queries now (the user writes a term in one language, the documents use another) is entered as `alias` or `synonym` with `language: any`; this phase's expansion uses that." VERIFIED `04.1.1-CONTEXT.md:100`. 11-RESEARCH R2 (e) did not have this line; it changes hand-off need 6 from "no route today" to "a route exists for `synonym`/`alias` rows; `translation` rows still do not expand".

What the validator refuses, which the build must design out (VERIFIED `validate.ts`):

| Rule | Lines | Effect on a cross-language build |
|---|---|---|
| A variant that maps to two canonicals is `conflict`; `any` collides with every language | 65-67, 267-276 | A surface used in two concepts is removed from both (Legal's homonym rule) |
| Two `equivalent` sets that share a term are `conflict` | 278-286 | Merge the sets or drop the member |
| A variant that is the canonical of another entry is `chain` (unless both are `equivalent`) | 288-296 | No canonical is a variant elsewhere |
| A variant equal to the canonical after normalisation is dropped (warning) | 104-108 | Terms spelled alike in two languages collapse; an entry left with no variant is an error (line 91) |
| Han variant under `min_han_chars`; variant with no searchable token | 114-115 | Refused |
| 16 variants, 64 characters per term; 1 MB and 5,000 rows per CSV; body 1.5 MB | 22-23; `csv.ts:16-17`; `src/app/api/rag/admin/terminology/_lib.ts:22` | One file per source |

### (c) `RAG_TERMINOLOGY_DENSE`

One extra dense variant: the standalone query with each matched surface replaced by its canonical; `null` when nothing changes. It needs `RAG_TERMINOLOGY=true` and never runs in voice. VERIFIED `query.ts:265-272, 444-446`; `src/lib/rag/config.ts:1355-1357`. INFERRED: with entries whose canonical is in language C, the variant is a mixed-language sentence that moves a question toward C only, and a question already written with the canonical gets no variant.

### (d) Caps (`TerminologyParams`, defaults)

`max_matches` 8, `max_terms_per_match` 4, `max_expansion_tokens` 24, `expansion_weight` 0.5, `dense_weight` 0.5, `min_han_chars` 2, `reserve_slots` 2. VERIFIED `rag-sidecar/src/rag_sidecar/contracts/terminology.py:135-145`. The list weight is `expansion_weight` times the lexical leg weight (`search.ts:1226`). The values are tuned "only through the sweep tool" (`expand.ts:8`): not available here (D-04). INFERRED: a Han term costs several tokens (words plus bigrams), so three or four matches of three-language sets can reach 24; the trace then shows `cut=cap` (`query.ts:278-286`).

### (e) Query side or rebuild

| Switch | Side | Needs | Evidence |
|---|---|---|---|
| `RAG_TERMINOLOGY`, `RAG_TERMINOLOGY_DENSE`, `RAG_TERMINOLOGY_MINING` | query | v2; **`RAG_LEXICAL_SEARCH=true`** for the `term:0` list (else one `[RAG Config]` warning and no list) | VERIFIED `config/rag/settings-classification.json`; `search.ts:781`; `config.ts:1363-1367` |
| `RAG_LEXICAL_DICTIONARY` | ingestion, `relex` | the dictionary imported; `npm run rag:relex -- --tenant <key> --stale-dictionary`; lexical version 3 | VERIFIED `settings-classification.json`; `config.ts:1255-1258`; `AGENTS.md` section 6 (Phase 4.2) |
| `RAG_LEXICAL_SEARCH` | query | lexical text is written at ingest | VERIFIED `settings-classification.json`; 11-RESEARCH R2 (b) |

The lexical dictionary matches every form that "qualifies" (two or more Han characters, or a Latin form with white space or an apostrophe) in chunk text and in the query, and emits one token: the canonical when it qualifies, else the surface found. A one-word Latin term never takes part. The query side resolves the same options (`src/lib/rag/v2/pipeline.ts:197`). VERIFIED `resolve-options.ts:48-52, 62-73, 87-98`; `tokenize.ts:259-275`.

### (f) Is a tenant layer "tenant data" under D-33?

Yes. A workspace layer is rows under `layer_key = o:<organisation uuid>` (VERIFIED `0471_terminology_schema.sql:19, 30`), written through the admin import route with `layer`, `organization_id`, `mode`, `dry_run`, `expected_version` (VERIFIED `src/app/api/rag/admin/terminology/import/route.ts:11-43`; `_lib.ts:84-87`). Legal imported "Only layer `workspace` of organisation L" and never wrote the shared layer, which would reach R and E (VERIFIED `P10/10-GATES.md` G10-1, G10-6). So: **import into L only; R stays without a dictionary.** A dry run writes nothing and needs only that L exists; L exists and is empty (VERIFIED `REC/baseline-ingest.md`, reads of `org-counts` for R, E and L).

## Q2. Sources and the build

**Admitted today** (VERIFIED `REC/resources.md:14-22`; detail `P11/11-RESEARCH-RESOURCES.md:86-107`):

| Row | Resource | Languages | `eval` | `serve` | Form and access | Labels |
|---|---|---|---|---|---|---|
| T-03 | US-GAAP Financial Reporting Taxonomy | `en` | admitted (labels unchanged, notice kept) | admitted (same) | anonymous download; taxonomy package (INFERRED: XBRL label files) | not read |
| T-07 | IATE download file | `it`, `en`; no `zh` | admitted (download file only) | admitted (download file only) | **export behind EU Login: owner step**; TBX in Legal's rule G6-6 | known after the export |
| T-08 | ECB glossary | `en` | admitted (ECB cited) | admitted (cited, accurate, changes stated) | public pages | not counted |
| T-09 | Banca d'Italia glossary | `it`, `en` (lists not aligned) | admitted | **unclear** | public pages | not counted |

Not usable: T-01 IFRS taxonomy (not admitted), T-02 ESEF taxonomy (unclear), T-04 CAS terminology, the only Chinese row (unclear: package not located), T-05 OIC (not admitted), T-06 Italian GAAP taxonomy (unclear).

- **Chinese is covered by no admitted source.** VERIFIED rows T-01, T-04, T-07 above and the pair table at `11-RESEARCH-RESOURCES.md:100-107` ("zh and en: none"; "zh and it: none").
- **Italian and English equivalents:** only T-07, and only after the owner's export. Legal's owner answered `no export` for the same step (VERIFIED `P10/10-09-SUMMARY.md`, decision 34 (b)). Whether the export can be filtered by finance domain is not verified (`11-RESEARCH-RESOURCES.md:96`). OPEN.
- **T-03's terms allow translation** as the only modification (VERIFIED `REC/resources.md:16`: "no modification except translation"). So English US-GAAP labels with model-drafted Italian and Chinese equivalents are inside the licence wording; they are still drafted entries.
- **Which use applies.** `serve` is "data shipped in the customer-facing site"; `eval` is private evaluation (VERIFIED `P11/11-GATES.md`, Common definitions). An import into L for a DEV run is `eval`; a dictionary in the configuration that goes live is `serve`. Recommendation: require `serve` at the build (`K register --use serve`), so that no arm is measured that could never ship. T-09 then stays out; little is lost (its two lists are not aligned).

**The build** (Legal's pattern: `P10/10-09-PLAN.md`, `P10/tools/build_terms.py`, rules G6-1 to G6-10):

- A deterministic scratch script (standard library, `python3 -I`), published to `ops/orchestrator-briefs` under `eval-finance/`. It opens TRAIN documents only and asserts it per file (Legal G6-9).
- Selection rules fitted on TRAIN counts only: shape; occurrence (a term is kept only if it occurs in TRAIN documents of its own language; a set needs terms in two languages after the filter); a general-language guard; homonyms; chains; caps. Legal kept 259 sets of 1,172 concepts; the occurrence rule dropped 910 (VERIFIED `P10/10-09-SUMMARY.md`). Expect the same order of loss.
- **Import file:** CSV with the nine columns `canonical`, `variants`, `language`, `kind`, `mode`, `enabled`, `note`, `source_language`, `target_language`; variants separated by `|` (VERIFIED `src/lib/rag/terminology/csv.ts:4-14, 47`). Expansion rows: `language` `any`, `kind` `synonym`, `mode` `equivalent`, the two language columns empty; `note` holds source, version, entry id and rule version only.
- **No import command exists** (VERIFIED `package.json`: only `rag:terms:mine`). The route is `POST /api/rag/admin/terminology/import`: `dry_run` defaults to true, reports the diff and the issues and writes nothing; an apply needs `dry_run: false` and `expected_version` (VERIFIED `import/route.ts:8-9`; `src/lib/rag/terminology/import.ts:275-279`).
- INFERRED: the route is not gated by `RAG_TERMINOLOGY` (no switch read found in `_lib.ts`, `route.ts`, `admin.ts`), so the dry run works on the deployed site as it stands.

**Owner checkpoints of the build:** the IATE export (the owner's EU Login, about 20 minutes in Legal's step; a desktop is easier) and the review mode (Q3). The session takes the US-GAAP package and the ECB pages itself under D-18, after `K register --use serve` on each row.

## Q3. Review of the dictionary without a reviewer

Legal's G6-7 and G6-8 take every decision "only from the reviewer's own input"; without a reviewer the record reads `G6-8: not met: no reviewer`, no source is importable, no dry run is sent and plan 10-17 reads `terminology arms: not run (G6-8 not met)` (VERIFIED `P10/10-GATES.md` G6-8, G10-4; `origin/exec/10-22:.../10-22-SUMMARY.md`). Finance has no reviewer (A-20). Copying the rule copies the outcome.

| Option | What is imported | Cost in money | Cost in trust |
|---|---|---|---|
| 1. Machine read of every entry | Official entries and model-drafted equivalents, each read by a Claude model on the direct Anthropic API (Message Batch) | For N = 1,500 at the planning prices of rule V-16: draft on `claude-sonnet-5-5` batch (1,000 input, `max_tokens` 400) $4.50; read on `claude-opus-5-5` batch (1,200 input, `max_tokens` 600) $12.60, or on `claude-fable-5-2` batch (`max_tokens` 800) $31.20 | No person reads any entry. Drafter and reader are models of one vendor, as in golden v1. A wrong equivalence that occurs in the corpus can pass |
| 2. Official multilingual entries only | Terms of one IATE entry in `it` and `en`; machine checks only | $0 | Lowest: the source's own reliability marks stand behind each entry. But no Chinese, and nothing at all if the owner declines the export |
| 3. Not run | nothing | $0 | none; `priority X` then rests on embedding, reranker and document translation |

**Recommendation: 2 and 1 as two separate sources, each measured alone, then the union** (Legal's order G10-4). Source 1 "official": IATE, no model read. Source 2 "drafted, machine read": English anchors that occur in TRAIN (labels of T-03, headwords of T-08); equivalents in `it` and `zh` drafted by a model and kept only if they occur in TRAIN documents of their own language; every row then read by a second, stronger model, and dropped on `error` or no verdict. Reasons: the Chinese cells have no other route; the occurrence rule is a hard check against invented terms; the expansion is additive and each source must pass the keep rule on DEV; the record keeps the sources apart, so a reader can discount the drafted one.

The fixed line the record and every table under it must carry: `terminology review: machine read by <model>, no human review` (the `review-note` pattern of plan 11-09).

**Owner decisions** (none can be taken by a session): the IATE export, yes or no; the review mode (machine read, official only, not run); the reader model and its cap; whether a machine-read source may enter the finance candidate for the scorecard, or is measured on DEV only.

## Q4. Query translation on this site

**The rule** (all VERIFIED):

- `TRANSLATE_SHARE_THRESHOLD = 0.2` and `MAX_TARGETS = 2` are code constants (`src/lib/rag/query/kb-languages.ts:18-19`); the gate's copy is `TRANSLATE_MAX_SHARE = 0.2` (`src/lib/rag/query/rewrite-gate.ts:52, 291-298`). No environment variable reads either.
- Translate fires when the question language's share is at most 0.2; targets are the other languages above 0.2, at most two (`kb-languages.ts:82-90`).
- Shares are per tenant, counted in **documents** (`is_current`, `status = 'ready'`, language not null): `supabase/migrations/0601_tenant_language_shares.sql:21-34`; cached ten minutes per tenant key (`kb-languages.ts:16`).
- Switches: `RAG_QUERY_LAYER=true` with `RAG_QUERY_TRANSLATE=true` (the default, inert while the layer is off); `RAG_QUERY_TRANSLATE_DISABLED_PROFILES` skips translate for listed embedding profiles (`src/lib/rag/query/run-layer.ts:361-363, 674-676`).
- `RAG_LEXICAL_TRANSLATION=true` alone enables the Phase 4 `translate` stage, whose translator outside the layer is the "none" translator (`src/lib/rag/v2/stages/query.ts:405-415`).

**The shares.** R: `en` 68 documents, 0.32; `it` 59, 0.28; `zh` 84, 0.40; `languages at or below 20% of the stored documents: none` (VERIFIED `REC/baseline-ingest.md:178-186`). L takes the same corpus (D-33), so its shares are the same. INFERRED.

**So translate fires for no question language, on R or on L.** By tokens Chinese is 2.2% of the corpus and by chunks 909 of 42,167 (VERIFIED `REC/corpus.md:294`; `baseline-ingest.md:183`). Hand-off need 5 should say both things: the threshold is fixed, and its basis is documents; on a chunk or token basis Chinese questions would be translated into English and Italian.

**The call path and rule V-16.** Every query-layer call goes through `createQueryLlm` in `src/lib/rag/query/llm.ts`: the OpenRouter AI SDK provider, base `https://openrouter.ai/api/v1`, key `OPENROUTER_API_KEY`, routing `require_parameters: true, data_collection: 'deny', sort: 'latency'`, `temperature: 0` (VERIFIED `llm.ts:56, 83-93, 130-138`). The model is `RAG_QUERY_LLM_MODEL`, default `openai/gpt-4.1-nano` (VERIFIED `llm.ts:55`; `src/lib/env.ts:297`). An Anthropic model id could be named, but only through OpenRouter, never the direct API; and rule V-16 records that the current Claude models refuse `temperature`, so with `require_parameters: true` such a call may find no route. OPEN (a one-call probe would settle it; not needed if the exception below is taken). Registered exception for every step through the layer: `not on Anthropic (<step id>): the query layer's one call path builds its model with the OpenRouter provider (src/lib/rag/query/llm.ts)`.

**Harness flags.** `--live-query-llm --live-query-llm-cap` serve in-process fixture runs only: such a run is "refused with `--base-url`" (VERIFIED `README_RAG_PIPELINE.md:455-456`). Through the application the query LLM is the application's own real client (`src/lib/rag/deps.ts:243-245, 297`). The `onUsage` observer is eval-only (`llm.ts:51`), so application traces carry no query-LLM token counts. INFERRED: the actual cost of a site run with the layer on is a computed bound from the calls its traces show (Q9).

**What can be measured.**

(i) **Registered `cannot act` reading, with proof.** The gate is pure and synchronous (`needsRewrite`, `rewrite-gate.ts:306-310`). Before any run: a registered read query for the tenant's shares, and a scratch count `R8 fired: 0 of 357` made by calling the repository's `needsRewrite` and `translationTargets` read-only on the DEV questions. In a run: the `query_gate` stage of every trace lists the rules that fired (`run-layer.ts:686-698`); none is `R8_LANGUAGE_MISMATCH` and no variant has kind `translated`. Translate alone needs no run; the query-layer run of (iii) gives the trace proof.

(ii) **In-memory estimate (recommended, run first).** Scripts of plan 11-07 on `ops/orchestrator-briefs` (`eval-finance/export_r.py`, `exp2.py`, `failure_report.py`) already do the export, arm 0, BM25, RRF and the paired bootstrap (VERIFIED by `git show origin/ops/orchestrator-briefs:eval-finance/exp2.py`, lines 1-150).

- Translate each of the 357 DEV questions (280 answerable, 77 no-answer) into the other two languages: 714 plain requests, `claude-haiku-5-5`, direct Anthropic API (rule V-16, row E-06).
- Embed the translations with `text-embedding-3-small` (rows E-01, E-02) and, to read against the best candidate, with `voyage-4-large` (row E-04).
- Arms, fixed before the run: `qt-dense` (RRF, k 60, of the dense lists of the original and both translations: what the product would fuse if the rule fired); `qt-dense-oracle` (the original and the translation into the evidence language: an upper bound, report only); `qt-bm25` and `qt-rrf-bm25+dense` (the lexical leg in the target language); the same on the `voyage-4-large` DEV index.
- Readings: paired Recall@10 against the reference per pooled set and readable cell, as rule G4-3 reads; the count of the 47 `cross-lingual miss` items each arm recovers.
- Limits, said under every table: not the product path; the translator is a model of the vendor that drafted the questions, which may flatter the result; golden v1 has no human review.
- The vectors and the export of plan 11-07 were not uploaded (VERIFIED `REC/baseline-eval.md:125`). The export is free to redo; the `voyage-4-large` DEV index costs 12,742,149 tokens × $0.12 per million = $1.53 again.

(iii) **The other transforms.** They fire by gate rule, not always (VERIFIED `rewrite-gate.ts:325-371`; `src/lib/rag/query/router.ts:90`): `condense_history` needs history (never, for single-turn items); `normalize_dates` a relative time expression (R2); `decompose` a comparison or a compound question (R3, R6); `expand` a too-short, keyword-only or vague question (R0, R9, R10); HyDE only where `expand` is a candidate and `RAG_QUERY_HYDE=true`; a long complete question (R11: 15 words, or 30 units in Chinese) removes `expand` and `decompose`. Golden items are complete questions, so many will fire nothing. Recommendation: one arm "layer on, shipped sub-switches" and one with `RAG_QUERY_HYDE=true`, both on R (query-side); before either, a scratch count per rule on the DEV questions, `rule <id> fired: <n> of 357`. A transform that fires on fewer than 30 items reads `not exercised (<n> items)`.

## Q5. Document translation

**What it is** (VERIFIED unless marked):

- Gate: `RAG_DOC_TRANSLATION=on`, more than one configured language, and the tenant's own setting enabled with a supported target (`src/lib/rag/ingest/translate/produce.ts:28-36, 152-177`). The setting is written through `/api/rag/admin/translation-settings` and starts no run (`settings.ts:10-15`).
- Eligible chunks: current `text` and `table` chunks of a current, ready document, language known, not `und`, not the target (`supabase/migrations/0820_chunk_translation_producer.sql:97-105`).
- Stores: `chunk_translations` (one row per chunk and language, with its own lexical text), `chunk_translation_embeddings` (`halfvec`, per unscoped profile), `chunk_translation_gaps` (`0810_chunk_translations.sql:42-80`; `0820:31-40`). Vectors are made "for the active global profile only" (`produce.ts:35`). **Tenant data and a rebuild: organisation L (D-33).**
- Model and provider: `openRouterGenerate`, OpenRouter base URL, `OPENROUTER_API_KEY`, `require_parameters: true, data_collection: 'deny'`, `temperature: 0`, 30 s per call (`translator.ts:151, 158-186`). Model: `RAG_DOC_TRANSLATION_MODEL`, else the query-layer model, default `openai/gpt-4.1-nano` (`translator.ts:196-201`; `env.ts:297, 382`). Rule V-16: registered exception `not on Anthropic (<step id>): the product's document translator builds its model with the OpenRouter provider (src/lib/rag/ingest/translate/translator.ts)`.
- One call per chunk and target, **sequential** (`produce.ts:401-454`); a failed answer is retried once, then the chunk is a gap; a chunk over 4,000 `cl100k_base` tokens is a gap without a call (`translator.ts:20-21, 79-117`).
- CLI: `npm run rag:translate -- --tenant <key> [--dry-run] [--budget <USD>] [--resume] [--language <code>]`; exit 0 done, 2 report only, 3 stopped at the budget, 64 refused (`cli.ts:16-24`). `--reembed --budget` writes vectors for existing translations.
- **The dry run** prints `[Translation] dry run: model <id>, embedding profile <id>`, per target `<code>: <n> chunks, <n> input tokens, <n> output tokens, $<x>`, and `total: <n> chunks, estimated $<x> (list-price estimate)` (`cli.ts:88-97`). It writes nothing and calls no model (`produce.ts:590`).
- **The meter is not the bill.** Estimate and budget use fixed prices, $0.10 input and $0.40 output per million tokens, whatever the model (`produce.ts:102-103`), with input = source tokens + 200 and output = source tokens (`produce.ts:222-225`), times the attempts (`produce.ts:432-436`). `config/rag/price-table.json` has no line for the model.

**Which pairs it moves.** At query time one lookup for the question's own language: `candidates = registryOrder([queryLanguage])`; a leg runs only for a language the tenant targets and has translations in; "a hit on a chunk already written in the language is dropped" (VERIFIED `src/lib/rag/v2/translation-legs.ts:106-135, 158-171`). So a question in X against evidence in Y needs Y translated **into X**:

| Target | Chunks to translate (R's counts) | Pairs it can move | Cells of at least 30 among them |
|---|---|---|---|
| `en` | `it` 19,136 + `zh` 909 = 20,045 | `en->it`, `en->zh` | `en->it` (33) |
| `it` | `en` 22,122 + `zh` 909 = 23,031 | `it->en`, `it->zh` | `it->en` (35) |
| `zh` | `en` 22,122 + `it` 19,136 = 41,258 | `zh->en`, `zh->it` | none alone; `q:zh` (70) and `cross` |

Same-language cells cannot gain a hit; the added lists can only change their ranks. Profiles `chat`, `embed`, `eval` only; never voice (`translation-legs.ts:52`).

**Refusal.** Translation-only hits carry `similarity: null`; "the similarity floor and the refusal calibration read the original legs only" (VERIFIED `translation-legs.ts:15-18, 155`; `src/lib/rag/refusal/floor.ts:54-92`). An item recovered only by a translation leg can still be refused in strict mode. The arm must read both.

**Cost on the CLI's meter.** Chunk tokens are not stored (`REC/baseline-ingest.md:187`). INFERRED basis: corpus tokens × 1.07 (stored chunk bytes 63.36 MB over file bytes 59.07 MB): `en` 8.47 M, `it` 8.50 M, `zh` 0.38 M.

| Target | Input tokens (source + 200 per chunk) | Output tokens | Input + output + embedding ($0.02) | Sum |
|---|---|---|---|---|
| `en` | 12.89 M | 8.88 M | $1.29 + $3.55 + $0.18 | $5.02 |
| `it` | 13.46 M | 8.85 M | $1.35 + $3.54 + $0.18 | $5.07 |
| `zh` | 25.22 M | 16.97 M | $2.52 + $6.79 + $0.34 | $9.65 |
| all three | 51.57 M | 34.70 M | $5.16 + $13.88 + $0.69 | $19.74 |

The dry run prints the binding figure. Retries raise it; the model's page price on the day is OPEN. Wall time: 84,334 sequential calls; at an assumed 3 s a call about 17, 19 and 34 hours per target. INFERRED: one process per `--language` can run side by side (rows are unique per chunk and language). Storage: about 84,000 rows, each with a `halfvec`; INFERRED about 1.2 GB by the method of `REC/corpus.md`; redo the projection first.

**Is a sample-only arm sound?**

- Translating only the documents that hold DEV evidence is a bend: the translation legs would return only DEV documents, a gold document would compete with about 50 documents instead of 211, and the gain would be inflated. The CLI has no document option anyway (`cli.ts:28-29`).
- A budget-stopped run (`--budget`, exit 3) is product behaviour, but it translates a prefix of the scan order that nobody chose; the gold chunks in it are a small share and most cells fall below 30.
- **Sound design: whole targets, not samples.** A target is a product setting. Register the pairs each target moves and read the others as `cannot act (no translation into <code>)`.

**Recommended design.**

1. After item 6 has fixed the embedding profile of L: a later flip makes the vectors `translation_stale` and costs a `--reembed`.
2. Write run: the tenant setting of L, targets `en` and `it` (operator account, owner's go; rule V-10).
3. Dry run, saved unedited; its lines are committed.
4. Owner-started step: the run for `en` and `it` (about $10.09 on the meter; both readable cross cells). A second owner-started step for `zh` (about $9.65) only if the first is shown better on `cross`, `q:en` or `q:it`.
5. Arms, measured by the run route of item 1 on L: off side the same L with `RAG_DOC_TRANSLATION` unset (the leg plan is then empty: `translation-legs.ts:111`); on side `RAG_DOC_TRANSLATION=on`. With lexical search in the base the `lexical_tr:<code>` list runs too.
6. Marker: traces list `dense_tr:<code>`; record line `items with a translation hit in the top 10: <n>`.

**Owner checkpoints:** the caps; the model (the product default `openai/gpt-4.1-nano`, or another); the vendor rows for corpus text as generation input; the word; the go for the settings write; a dedicated OpenRouter key for the window (Q7).

## Q6. The translated refusal floor

- **When it is effective.** Config level: `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true`, and translate on; else one warning and `false` (VERIFIED `config.ts:1211-1224`). Request level: the floor reads the larger of the standalone similarity and the chunk's best similarity from a variant of kind `translated`; "only a variant of kind translated sets" it (VERIFIED `src/lib/rag/v2/stages/rank.ts:281-299, 360-363`; `search.ts:598-618`).
- **Calibration.** The floor value is `context_threshold_translated` when valid, else `context_threshold`, else the legacy 0.65 (VERIFIED `src/lib/rag/refusal/floor.ts:30-41`). So the switch works without any calibration: same value, a wider similarity. `python -m rag_eval.calibrate refusal --floor-basis translated` writes a fixture floor for eval only (VERIFIED `AGENTS.md` section 6, Phase 6.2) and writes `eval/config`, which D-04 forbids. D-32 forbids calibrating a threshold here in any case.
- **On this site it cannot act.** No translated variant exists (Q4). Registered reading: `translated floor (site): cannot act (no translated variant)`.
- **What the baseline floor does to cross-language items.** Under `f2-v2-dense.json` (strict, `RAG_REFUSAL_FLOOR=similarity`, dense only) the floor answers only when the best dense similarity is above the floor, so the share "top-1 below 0.65" of rule G4-6 is the false-refusal rate. VERIFIED `REC/baseline-eval.md:372-394`:

| Set (n) | Refused though answerable | Set (n) | Refused though answerable |
|---|---|---|---|
| `all` (280) | 0.364, 102 items | `q:zh` (70) | 0.586, 41 items |
| `same` (122) | 0.139, 17 items | `q:en` (109) | 0.257, 28 items |
| `cross` (158) | 0.538, 85 items | `q:it` (101) | 0.327, 33 items |
| `en->en` (58), `it->it` (49) | 0.172, 0.143 | `en->it` (33), `it->en` (35) | 0.152, 0.286 |

INFERRED from these lines: the four cells with one Chinese side (90 items, each cell under 30) hold about 70 of the 85 refused cross items; `en->it` and `it->en` refuse at about the rate of same-language cells. The cross-language refusal problem of this corpus is a Chinese problem.

- The false-answer rate at 0.65 on the 77 no-answer items is not in the record (it gives AUROC 0.812 and a mean top-1 of 0.484, 0.509, 0.557). OPEN; free to compute from the saved `top-arm0.jsonl`.
- **Reading of a floor arm**, estimate or site: per pooled set and readable cell, the false-refusal rate on answerable items and, per question language (24, 27, 26 items, each above the minimum 15), the false-answer rate on no-answer items; each as a paired difference against the base. The in-memory estimate of Q4 gives it for free: recompute "below 0.65" with the larger of the original and the translated top-1. Report only; no threshold is proposed (Legal G11-8).

## Q7. Costs, steps, caps

Planning prices: rule V-16 for Claude models; `REC/prices-11-07.md` for embeddings ($0.02, $0.12 per million); the product's fixed $0.10 and $0.40 for the translation meter. Step ids use placeholders (`X1`, `T1` …) for plan numbers the planner assigns.

| Step | What | Estimate, arithmetic | Kind | Cap (new) | Actual from | Vendor rows |
|---|---|---|---|---|---|---|
| OS-X1-1 | in-memory estimate | translations 714 × (600 input × $0.10 + `max_tokens` 400 × $0.50) per million = $0.19; question embeddings under $0.02; `voyage-4-large` DEV index $1.53; optional `rerank-3` on one pool, 8.1 M × $0.05 = $0.41; **$2.15** | automatic | `xling-estimate` $3.00 | `response` lines, one per call | E-06, E-01, E-02, E-04: all `yes` |
| OS-T1-1 | dictionary draft and machine read (review option 1 only) | draft N × (1,000 × $1 + 400 × $5) per million; read N × (1,200 × $2 + 600 × $10) per million, `claude-opus-5-5` batch; N = 1,500: $4.50 + $12.60 = **$17.10**. With `claude-fable-5-2` (`max_tokens` 800): $4.50 + $31.20 = $35.70 | owner-started, word `start terminology read` | `terminology-build` $20.00 (or $40.00) | `response` lines, batch units | E-06 `yes`; its register cell names questions and the golden draft: extend it first (TRAIN snippets, source terms) |
| OS-T2-1 to -3 | terminology arms on the site | question embeddings of the DEV half per run, plus the base's reranker; Legal's bounds were $0.62, $2.40, $1.20 | automatic | `terminology` $5.00 | as the run route of item 1 records a run | rows of the base |
| OS-T3-1 | dictionary relex of L and its runs | the relex calls no provider | automatic | `terminology` | as above | rows of the base |
| OS-X2-1 | query layer on R, two arms | 357 × 5 calls × (2,000 input × $0.10 + 500 output × $0.40) per million = $0.71 an arm, plus variant embeddings | automatic | `query-layer` $3.00 | computed bound from the traces' stage records (new basis, Q9) | E-01; the upstream's wording for generation is not in row E-02. OPEN |
| W-X3-1 | tenant translation setting of L | none | write run, owner's go | — | — | — |
| OS-X3-1 | translation, targets `en` and `it` | $5.02 + $5.07 = **$10.09** on the meter | owner-started, word `start finance translation` | `doc-translation` $15.00 | vendor-side usage of a dedicated key (below) | E-01 and the upstream: the whole corpus of L as generation input |
| OS-X3-2 | translation, target `zh` | **$9.65** on the meter | owner-started, word `start finance translation zh` | `doc-translation-zh` $15.00 | same | same |
| OS-X3-3 | translation arms on L | question embeddings per run | automatic | `doc-translation` | as the run route records | rows of the base |

New caps add up to $61.00 ($81.00 with the stronger reader), all owner decisions (D-28). No step is split to get under $3.00.

**Actual cost of the translation steps.** The CLI keeps no usage. A bound from stored bytes is three to four times the estimate and would break the cap on paper. Two workable sources, both owner-side: (a) a dedicated OpenRouter key used by nothing else in the window, whose usage the session reads through the proxy before and after and saves unedited; (b) the provider's usage report saved by the owner, the `provider_report` kind of Legal's helper. Whether the key-usage read works through the session proxy is OPEN. A credit limit on that key, if the vendor offers one, makes the cap hard at the vendor. OPEN.

## Q8. Stub facts

### (a) Section rules and attributes for annual reports; fine-tuning; the finance system prompt

- **Goal:** `priority P` (21 of 105 misses): scope a question to the right issuer and fiscal year by attributes (`RAG_DOC_ATTRIBUTES`, `RAG_ATTRIBUTE_HEADER`, `RAG_ATTRIBUTE_FILTER=hard|soft`); amended filings by `RAG_VERSION_SCOPE` and `RAG_EFFECTIVE_DATES`; the fixed parts of an annual report by `RAG_SECTION_RULES`.
- **Depends on:** organisation L; the run route and the leader. The filter and `RAG_DOC_ATTRIBUTES` are query-side and an attribute import needs no rebuild; the header and section rules are ingestion-side, `rechunk` (VERIFIED `settings-classification.json`; `AGENTS.md` section 6, Phase 3.3).
- **Import files (D-04):** attribute schema, one attribute row per manifest `source_key`, rule set, header template; `npm run rag:attributes` and `npm run rag:rules`, report first, exit 2 without `--apply`.
- **Owner checkpoints:** the go for each import; the caps; the operator sign-in (Q10).
- **Cost basis:** attribute import and filter arms: runs only. A header or rule arm: one `rag:rechunk` of L, which embeds again.
- **Fine-tuning:** a consent grant (the one database write), a TRAIN-only bundle, a rented GPU; Legal's caps were pilot $3, stage 1 $20, query vectors $0.50, GPU $25; no slot is bound (Legal G12-11). New for Finance: one base for three languages.
- **Prompt:** `RAG_SYSTEM_PROMPT` with `{{context}}` once and the "no investment advice" notice; text outside the repository, hash recorded. Legal's G13-1 reads `prompt arm: not run (no reviewer)` without a professional reader. Finance has none: the same owner decision as Q3. Three languages need three notices, or `RAG_REGISTRY_TEXTS`.
- **Legal analogue:** plans 10-10, 10-19 (G6-11, G11); 10-15, 10-18 (G12); 10-16 (G13).
- **Open:** how the attribute stage resolves an issuer or a year from a question in another language; whether the 21 misses name the period in the question.

### (b) Tables, quantity tokens, calculation

- **Goal:** `priority T`, confirmed through type `cv` only (4 of its 11 misses; 10 of 105 in all). `priority S` is not confirmed (0 of 105).
- **Switches:** `RAG_TABLE_ROW_SERIALIZATION`, `RAG_TABLE_HEADER_REPEAT=profile` (ingestion, `rechunk`); `RAG_TABLE_LOOKUP` with `npm run rag:table-rows`; `RAG_LEXICAL_QUANTITY` with `npm run rag:relex` (lexical versions 6 to 9); `RAG_CALC_TOOL`, `RAG_CALC_CHECK` (query side; migration 0950 first). VERIFIED `settings-classification.json`; 11-RESEARCH R3 (c).
- **Depends on:** organisation L for every rebuild; `RAG_LEXICAL_SEARCH=true` in the base, or row lines and quantity tokens are never read.
- **Can-act facts:** 5,976 tables, none without a header row; 8,216 table chunks of 42,994; Chinese has one table (VERIFIED `REC/corpus.md:259, 298-314`; `baseline-eval.md:52`). The table arms cannot act on Chinese evidence.
- **Limits:** quantity units are a fixed registry list without currencies or scale words (hand-off need 1), so for money amounts the switch adds number companions and percentages only. `multi_step_calc` and `cv` have 24 DEV items each: report only. The calculation tool acts at answer time, so it needs generated answers.
- **Owner checkpoints:** caps for the rebuilds and for an answered run; the answer model (a rule V-16 exception as OS-05-2, unless the Claude citations path is an arm).
- **Cost basis:** `rag:table-rows` and a relex call no provider; a rechunk embeds again; an answered request is bounded as in plan 11-05 (12,000 input and 8,192 output tokens).
- **Legal analogue:** none for tables; 10-19 for the relex mechanics.
- **Open:** whether the eval route returns answer usage (it gave none in plan 11-05 with `RAG_PROMPT_BUDGET` off); how `cv` reaches 30 items without a new golden version.

## Q9. Helper and registration

**`K` commands that serve these plans unchanged:** `pushed`, `decisions`, `line`, `count`, `stop-answers`, `target`, `on-branch`, `register --use`, `egress`, `sha`, `jsonl`, `items --split dev`, `nofn`, `atleast`, `owner-go`, `ops-rows`, `env-sh`, `env-present`, `review-note`, `md-tables`, `sql`, `sql-expect`. `preflight`, `auto-step`, `owner-started`, `spend`, `anthropic-route` and `readings` work only for the steps, caps, models and rule groups their tables hold (VERIFIED `checks/phase11_checks.py:107-138, 2953-2954`).

**Missing, as an interface for the helper plan:**

| Need | Where |
|---|---|
| Steps with kind, word and caps: OS-X1-1, OS-T1-1, OS-T2-1 to -3, OS-T3-1, OS-X2-1, OS-X3-1 to -3 | `STEP_CAPS`, `STEP_WORDS`, `11-OWNER-STEPS.md` |
| Caps `xling-estimate`, `terminology-build`, `terminology`, `query-layer`, `doc-translation`, `doc-translation-zh`; each `decision 4 (<cap id>)` line in its plan's record | `CAP_USD` |
| Models: OS-X1-1 `claude-haiku-5-5`; OS-T1-1 the drafter and the reader | `ANTHROPIC_MODELS` |
| Exceptions for OS-X2-1, OS-X3-1, OS-X3-2 with the reasons of Q4 and Q5 | `NOT_ON_ANTHROPIC` |
| Reading groups for the estimate arms and the site arms | `RULE_OF` (`readings --rules`) |
| Readings `cannot act (<reason>)` and `not exercised (<n> items)` beside `not run (...)` and `not read (cell below 30)` | `readings`, `line` |
| Read queries `language-shares` (the body of `rag_tenant_language_shares` as a select for one tenant), `translation-counts` (rows and gaps per target), `term-layer` (version and entries hash) | `sql`, `sql-expect` |
| A usage kind for vendor-side actuals (`provider_report`, or a saved key-usage answer before and after); a computed basis for query-layer calls counted from traces | `spend` |
| One well-formed verdict per built dictionary row; only `ok` rows in the import files | new command, the `golden-review` pattern |

**What Legal's helper has for G6 and G10 that Finance's lacks** (VERIFIED `python3 -I P10/checks/phase10_checks.py --help` and the command bodies): `terms` (the build directory: files per source, the union, the source readings); `term-review` (the reviewer's marks per sampled row; recomputes each source's reading); `term-applies` (every apply follows its dry run and the mode order of its build); `term-iso` (traces of L and E: `stage_counts.terminology.matches`, stage status; `--cold` the five cold-load latencies); `layer-state` (a layer line against the saved answer of the versions route); `json-count` (a count read again from saved route answers); `first-state` (the state a plan puts back); `logged` (a rebuild command's switches, from its saved output). Finance needs all eight, with a three-language occurrence check in `terms` and a machine-read counterpart of `term-review`. `run`, `run-usage` and `train-only` belong to item 1 and to fine-tuning.

## Q10. Pitfalls from Legal's executed plans

All VERIFIED in `P10/10-09-SUMMARY.md`, `10-09-CHECKPOINT.md`, `10-10-SUMMARY.md`, `10-10-CHECKPOINT.md` and `10-22-SUMMARY.md` on `origin/exec/10-22`.

1. **A review rule that needs a person.** G6-8 closed plans 10-22 and 10-17 with not-run readings; the build of 10-09 was never measured. Design out: the review mode is an owner decision taken before the build, with a machine route.
2. **An owner step that never comes.** The IATE export held plan 10-09 at a checkpoint; the answer was `no export`. Design out: ask first; the build has a complete branch without the export.
3. **Lost container.** The source file was gone in the continuation run and was taken again (same hash); the build script lived in a scratchpad until the owner allowed the bucket copy. Design out: script to `ops/orchestrator-briefs` in task 1, inputs pinned by hash, the bucket copy a registered write with its go.
4. **A read-only brief against a plan that writes** (the bucket upload of 10-09, the ops-branch push of 10-22). Design out: the plan lists every write outside its record.
5. **Admin routes from a local process fail in a cloud session.** The proxy replaces the `Authorization` header on the Supabase host, so a local process cannot verify the operator. Design out: dry runs and imports go to the deployed site.
6. **The deployed site may be too old to serve a route** (HTTP 405 until a new deploy). Design out: a first task reads that the deployed commit serves the terminology and translation-settings routes.
7. **Operator sign-in needs the owner at a permission prompt** (two sessions were refused; the owner approved an Auth admin password reset twice). Design out: one checkpoint task "operator sign-in" per plan that calls an admin route.
8. **A CLI that needs a key it never uses.** `rag:rules` wanted `OPENAI_API_KEY` for a dry run. Expect the same of `rag:translate`, `rag:relex`, `rag:attributes`; a recorded placeholder in `env.sh`.
9. **An arm that cannot act read as a finding** (11-RESEARCH pitfall 2). Here: translate, the translated floor, `RAG_LEXICAL_TRANSLATION`, `RAG_TERMINOLOGY` without lexical search, a one-word Latin term in the lexical dictionary, a table arm on Chinese evidence. Every arm registers its marker and its can-act count first.
10. **Expectation before the result.** Legal wrote in advance that under about 6 points a difference reads "no difference shown" at 240 items. INFERRED: the same at 280; the cross cells of 33 and 35 items need about 15 points.

## Which cells each arm can move

Cells under 30 (`zh->zh` 15, `zh->en` 29, `zh->it` 26, `en->zh` 18, `it->zh` 17) are never read alone; they count in `all`, `cross` and their `q:` set.

| Arm | Same-language cells | `it->en`, `en->it` | `zh->en`, `zh->it` | `en->zh`, `it->zh` | Condition |
|---|---|---|---|---|---|
| Query translation (site) | cannot act | cannot act | cannot act | cannot act | no question language at or below 0.2 of documents |
| Translated floor (site) | cannot act | cannot act | cannot act | cannot act | no translated variant |
| `RAG_LEXICAL_TRANSLATION` alone | cannot act | cannot act | cannot act | cannot act | translator none |
| In-memory estimate | can act | can act | can act | can act | not the product path |
| Query layer, other transforms | items whose rule fires | same | same | same | count per rule registered first |
| `RAG_TERMINOLOGY`, official source (`it`, `en`) | cannot act unless an entry holds two terms of one language | can act | cannot act (no Chinese term) | cannot act | `RAG_LEXICAL_SEARCH=true`; the question holds a surface |
| `RAG_TERMINOLOGY`, drafted source, `equivalent` | only adds other-language chunks | can act | can act | can act | as above; token cap 24 |
| `RAG_TERMINOLOGY_DENSE` | cannot act | toward the canonical's language | toward the canonical's language | only with a Chinese canonical | the question is not in the canonical's language |
| `RAG_LEXICAL_DICTIONARY` | can act | multi-word terms only | can act (Han side two characters or more, Latin side multi-word) | same | relex of L; the canonical qualifies |
| Document translation, target `en` | ranks only | `en->it` | cannot act | `en->zh` | L |
| Document translation, target `it` | ranks only | `it->en` | cannot act | `it->zh` | L |
| Document translation, target `zh` | ranks only | cannot act | can act | cannot act | L |

## Proposed gate rules (drafts, in the style of `11-GATES.md`)

### G6. Terminology selection (finance)

| Rule | Criterion, mechanical reading, registered not-run readings |
|---|---|
| G6-1 sources | Source 1: the IATE download file from the owner's one export (row T-07). Source 2: English anchors from rows T-03 and T-08 with drafted equivalents. Nothing else. `K register --use serve` on each row first. Readings: `IATE: not used (owner decision <n>)`; `source 2: not built (owner decision <n>)`; `resource <row>: not used (verdict not admitted)` |
| G6-2 relation and kinds | Terms of one source entry only. Rows are `synonym`, `language` `any`, `mode` `equivalent`. Never written: kinds `translation`, `identifier`, `misspelling`; broader or related terms |
| G6-3 selection | Shape (2 to 64 characters, Han terms at least 2, a searchable token). Occurrence: a term needs a TRAIN document frequency of at least 1 in its own language; a set needs one term at 3 or more and terms in two languages. General-language guard. Homonyms removed from every set. No chain. Caps: 16 variants, 5,000 rows a file |
| G6-4 provenance | `note` holds source, version, source entry id, rule version and, for source 2, `drafted`. One file per source; the union applies the homonym rule across sources |
| G6-5 no leakage | TRAIN documents only, asserted per file. Lines `documents outside TRAIN read: 0`, `golden or result files read: 0` |
| G6-6 review | By owner decision. Machine read: every row of source 2 has one verdict `ok` or `error` from the registered model; only `ok` rows are in an import file; the line `terminology review: machine read by <model>, no human review` stands in the record and under every table of an arm that reads it; `G6-6 rejection: high (<language pair>)` above 10%. Source 1: `source 1 review: source marks only`. Without the decision: `G6-6: not met: no review`, no import, `terminology arms: not run (G6-6 not met)` |
| G6-7 dry run | Each file and the union validate on the import route of the deployed site with `dry_run` true and no issue of severity `error`; answers saved unedited; equal layer version before and after |
| G6-8 can-act registration | After the build files are hashed and before any arm: the DEV items whose question holds a surface of the build, per cell and pooled set. Lines `items with a match <set>: <n> of <N>`. Under 30: `not exercised (<n> items): <set>`, which decides nothing |
| G6-9 spend | Cap `terminology-build`; under review option 2 the plan makes no paid call |

### G10. Terminology arms on the site, and G11-5

| Rule | Criterion |
|---|---|
| G10-1, G10-2, G10-6 | As Legal's rules of the same number: only layer `workspace` of L through the import route, export first, dry run, the owner's go, apply with `expected_version`, undo by a `replace` import; cold-load p95 of 5 requests against 50 ms; E shows zero matches and L at least one. R, E and the shared layer are never written |
| G10-3 comparison side | The leader of items 1 and 6 on L, `RAG_LEXICAL_SEARCH=true` on both sides |
| G10-4 order | Source 1 alone, source 2 alone, the union, then `RAG_TERMINOLOGY_DENSE=true` on the union. Readings `terminology arms: not run (<G6-6 not met \| no importable source \| no organisation L \| cap not approved>)` |
| G10-5 keep rule | Kept when shown better on Recall@10 or MRR on `all` or `cross`, and not shown worse on any set of at least 30 |
| G10-7 marker | The first trace of a run shows the terminology stage `ok` with the layer version its import returned; line `items with a match in the run: <n>` |
| G11-5 dictionary arm | Only with a kept source: `RAG_LEXICAL_DICTIONARY=true`, then `npm run rag:relex -- --tenant <L> --stale-dictionary`; off side L's run before that relex; lexical version stated; rolled back by a relex with the switch off when not kept |

### G18. Translation

| Rule | Criterion |
|---|---|
| G18-1 shares | Registered query `language-shares` on the tenant an arm reads; lines `share <code>: <x>`, `translate fires for: <codes \| none>`, `translate targets <code>: <codes \| none>`, recomputed by the helper with the constants 0.2 and 2 |
| G18-2 cannot act | With `translate fires for: none`, the fixed lines `query translation (site): cannot act (no question language at or below 20% of documents)`, `translated floor (site): cannot act (no translated variant)`, `lexical translation: cannot act (translator none)`. Proof `R8 fired: 0 of <n>`, by the scratch count and again from the traces of the G18-5 run. No share is changed (A-05) |
| G18-3 estimate | In memory, DEV items only, export of R read-only. Arms `qt-dense`, `qt-dense-oracle` (report only), `qt-bm25`, `qt-rrf-bm25+dense`, on arm 0's vectors and on the `voyage-4-large` DEV index. Lines `G18-3 <arm> <pooled set>: <reading>` against the reference on the same index; `cross-lingual misses recovered <arm>: <n> of 47`. Under every table: `estimate: in memory, not the product path` |
| G18-4 floor estimate | Report only: the false-refusal rate at 0.65 from the larger of the original and translated top-1, per set; the false-answer rate on no-answer items per question language. No threshold |
| G18-5 query layer | On R: `RAG_QUERY_LAYER=true` with shipped sub-switches; then `RAG_QUERY_HYDE=true`. Before the run `rule <id> fired: <n> of <N>`; a transform under 30 items reads `not exercised (<n> items)`. Read against the same base without the layer |
| G18-6 translation registered | Before the step: targets, the pairs each can move (Q5), the model, the saved dry-run report with its lines copied unchanged, the cap. A pair without a target reads `cannot act (no translation into <code>)` |
| G18-7 translation read | On L; off side the same L with the switch unset. Paired Recall@10, MRR and the refusal outcome per pooled set and readable cell; `items with a translation hit in the top 10: <n>`; `translated: <n>, gaps: <n>, remaining: <n>` per target from the run's output. Kept as G10-5. Target `zh` starts only if the first step is shown better on `cross`, `q:en` or `q:it` |
| G18-8 hand-off | A note with the measured value for need 5 (G18-3), the basis finding (documents against chunks) and, for need 6, the D-32 route |

## Proposed steps and caps

As the table of Q7. Words: `start terminology read`, `start finance translation`, `start finance translation zh`. Write runs: one per dictionary import (Legal's W-17 pattern), one for the translation setting, one per bucket copy.

## Proposed owner decisions (numbers assigned by the planner, from 17)

| Question | Options | Recommendation | What each answer leads to |
|---|---|---|---|
| Review of the dictionary | (a) official entries by machine checks, drafted entries by machine read / (b) official entries only / (c) not run | (a) | (b): source 1 only; every cell with Chinese reads `cannot act`. (c): `terminology arms: not run (owner decision <n>)` |
| IATE export with the owner's EU Login | yes, with the date / no | yes | no: `IATE: not used`; under (b) nothing is importable |
| Reader of the machine read | `claude-opus-5-5` / `claude-fable-5-2` | `claude-opus-5-5` (cap $20; the other needs $40) | the model and the cap of step OS-T1-1 |
| May a machine-read source enter the finance candidate | DEV only / candidate too | DEV only until the scorecard is planned | which arms the configuration record may name |
| New caps, one line each | approved / not approved | approved | not approved: the step's not-run reading |
| Document translation and its targets | (a) `en` and `it`, then `zh` if shown better / (b) all three at once / (c) not run | (a) | (c): `document translation: not run (owner decision <n>)`; D-07's "translation on" is then recorded as not shown |
| Translation model | the product default `openai/gpt-4.1-nano` / another id | the default: the product ships it and the meter prices it | the value of `RAG_DOC_TRANSLATION_MODEL`; another id needs its price and a one-call probe |
| Vendor rows for corpus text as generation input | yes / no per row | yes | no: `arms of <row>: not run (owner decision 11)` |
| Organisation L before the site arms of items 3 and 5 | yes / keep the order | yes | keep: only builds, dry runs and estimates run until L holds the corpus |

## Proposed plan split

| Plan | Objective | Tasks | Depends on | Needs L |
|---|---|---|---|---|
| H (helper) | The interface of Q9, tests first | tests; helper change | none | no |
| X1 | In-memory cross-language estimate; `cannot act` registration of translate and the floor | export of R again and DEV index; step OS-X1-1; readings, floor table, hand-off note | H, 11-07 | no (reads R) |
| T1 | Terminology sources and build | decisions and register checks, IATE checkpoint; build on TRAIN, draft and machine read (OS-T1-1); dry runs on the deployed site and the can-act counts | H, 11-02, 11-04, 11-08 | no (L exists, empty) |
| T2 | Terminology arms on the site | export and first import (write run), cold load, isolation, base; each source and the union; dense pair, final layer | T1, the run route and leader (items 1, 6), organisation L with the corpus | yes |
| T3 | Lexical dictionary arm (may be the last task of T2) | relex, run, keep or roll back | T2 | yes |
| X2 | Query layer on R | rule counts; layer arm; HyDE arm; trace proof of G18-2 | H, the run route (item 1) | no |
| X3 | Document translation | setting write run and dry run; step OS-X3-1 and its arms; step OS-X3-2 by the registered condition | H, X1, item 6's profile decision, organisation L | yes |

X1 and T1 can start at once, in parallel. X1's readings should reach the owner before the paid parts of T1 and X3 start.

## Open questions

1. Does an Anthropic model id work on the product's OpenRouter paths with `temperature: 0` and `require_parameters: true`? A one-call probe; moot under the registered exceptions.
2. Can the session read a dedicated OpenRouter key's usage through the proxy, and can that key carry a credit limit? It decides the actual-cost source of document translation.
3. Does the IATE export filter by finance domain, and how many entries survive the occurrence rule?
4. The false-answer rate of the 0.65 floor on the 77 no-answer items (free from saved files).
5. The latency of one translation call; whether three processes, one per target, may run together.
6. How the run route of item 1 records the cost of query-layer calls (traces carry no token counts).
7. Is the upstream's retention wording for generation covered by row E-02, which names embeddings and vision?
8. Does the translation-settings route answer while `RAG_DOC_TRANSLATION` is unset on the deployment?
9. Do the 21 "wrong period or version" misses name the period in the question (stub a)?

## Sources (read on `plan/11-later-waves` unless a ref is named)

- Phase files: `P11/11-CONTEXT.md`, `11-07-SUMMARY.md`, `handoffs/11-07-capability-gaps.md`, `11-PLAN-INDEX.md`, `11-GATES.md`, `configs/`, `checks/phase11_checks.py`, `11-RESEARCH.md` (R2, R3, R5, pitfalls), `11-RESEARCH-RESOURCES.md` section 1.
- Records under `REC/`: `baseline-eval.md`, `baseline-ingest.md`, `corpus.md`, `resources.md`, `egress.md`, `prices-11-06.md`, `prices-11-07.md`.
- Legal: `P10/10-GATES.md` (G6, G10 to G13), the summaries and checkpoints of 10-09 and 10-10, `10-17-PLAN.md`, `checks/phase10_checks.py`; by `git show`: `origin/exec/10-22` (`10-22-SUMMARY.md`), `origin/exec/10-09` (`eval/reports/phase-10-live/terminology.md`), `origin/ops/orchestrator-briefs` (`eval-finance/exp2.py`, lines 1-150).
- Code, SQL and configuration: the paths cited in the text, each read on this branch.
- Product records: `04.1.1-CONTEXT.md` of Phase 4.1.1 (D-04, D-10, D-13, D-32); `AGENTS.md` section 6; `README_RAG_PIPELINE.md:455-456`.
