# Legal models, fine-tuning and data egress

**Status:** PROPOSED (planning branch `plan/legal-phase10-v2`)
**Date:** 2026-11-28. Web facts were read that day. **V** = read on the primary page given (vendor documentation or pricing page, the authors' own model card). **V2** = secondary source or search snippet only. **U** = not verified.
**Code facts** were read at commit `0d4764a0` (code identical to `bcac7316`) and carry `path:line`. Nothing was run: no eval, no training, no paid call.
**Scope:** Italian only (D-06). Slice: embedding models, encoders, rerankers, the Phase 6.1 fine-tuning pipeline on the TRAIN split only (D-39, DOM-13), and the data-egress list (D-48, DOM-08).
**Estimates** (token ratios, training hours) are marked **E**. They are reasoned from code constants and model sizes, not measured.

## 1. Short verdicts

| Family | Verdict |
|---|---|
| Italian legal masked-language encoders (`Italian-Legal-BERT` and variants) | Not retrievers. AFL-3.0 on the card, so usable as a fine-tune base for the D-40 side arm only (768 dims, 512 tokens, no slot) |
| Italian legal sentence encoders | Four exist, not one. Only `dlicari/distil-ita-legal-bert` has a readable licence that covers serving (AFL-3.0). `ReDiX/Legal-Embedding-ita-0.6B` is the strongest-looking one but is CC BY-NC 4.0 and "research purposes" only: not servable. Two are gated or carry no licence: not used (D-22) |
| `voyage-law-2` | No Italian claim on any vendor page read. $0.12 per 1 M tokens, 1024 fixed, 16,000 tokens, 50 M free tokens. Measured as an arm; profile exists on trunk |
| `voyage-4-large`, `rerank-3`, `rerank-3-lite` | Names and prices of EMBEDDING-EVAL.md confirmed on the vendor pages |
| `BAAI/bge-m3`, Qwen3-Embedding | Licences and dimensions confirmed. $0.01 per 1 M tokens on DeepInfra for bge-m3, Qwen3 0.6B and 8B |
| Cohere rerank | Trunk calls `rerank-v5.0-pro` / `rerank-v5.0-fast`. Both exist; Italian is in the vendor's language table. Price not found on the vendor's page (V2 only) |
| Other legal embedding model that states Italian | None found among hosted models. Isaacus `kanon-2-embedder` states no language |
| Phase 6.1 pipeline and D-39 | **It cannot honour D-39 as it is.** `export` has no document filter and uses its own 80/10/10 hash split. The smallest route with no edit under `eval/src/` or `eval/config/` is a derived TRAIN-only bundle written by a scratch script before `generate` (section 5.4) |
| Phase 6.1 pipeline, live readiness | **Two blockers on trunk.** `eval/config/finetune.json` has null prices, so `generate`, `filter` and `mine` refuse a real run. Its `generator_model` and `judge_model` are `claude-sonnet-5-5`, which rejects the forced tool choice the code sends (HTTP 400, V). Both are avoidable with a scratch config passed by `--config`, which is a recorded deviation from D-39's word "unedited" (section 5.5) |

## 2. Part A. Model candidates

### 2.1 Italian legal encoders on Hugging Face

Found with the Hub search API (`https://huggingface.co/api/models?search=…`, ten search terms). Cards were read from `https://huggingface.co/<id>/raw/main/README.md`, sizes from `config.json`. All **V** unless marked.

| Model | Authors | Licence on the card | Type | Dims | Max input | Training data (card wording) | Retrieval without fine-tuning |
|---|---|---|---|---|---|---|---|
| [`dlicari/Italian-Legal-BERT`](https://huggingface.co/dlicari/Italian-Legal-BERT) | Licari, Comandè | `afl-3.0` | masked-language (BERT, 12 layers) | 768 | 512 | "3.7 GB of preprocessed text from the National Jurisprudential Archive", started from `dbmdz/bert-base-italian-xxl-cased`, "Italian civil law corpora" | No. Fill-mask model |
| [`dlicari/Italian-Legal-BERT-SC`](https://huggingface.co/dlicari/Italian-Legal-BERT-SC) | same | `afl-3.0` | masked-language (CamemBERT architecture) | 768 | 512 | "trained from scratch using a larger training dataset, 6.6GB of civil and criminal cases" | No |
| [`dlicari/lsg16k-Italian-Legal-BERT`](https://huggingface.co/dlicari/lsg16k-Italian-Legal-BERT) (also `-SC`, `lsg4k-…`) | same | `afl-3.0` | masked-language, sparse attention, custom code | 768 **U** | "16,384 maximum sequence length" | converted from Italian-Legal-BERT | No. Needs `trust_remote_code` |
| [`dlicari/distil-ita-legal-bert`](https://huggingface.co/dlicari/distil-ita-legal-bert) | same | `afl-3.0` | sentence encoder (sentence-transformers, 4 layers, mean pooling) | 768 | 512 | distilled from Italian-Legal-BERT by mean-squared error "on the ITALIAN-LEGAL-BERT train set (3.7 GB)". Never trained on query and passage pairs | Yes, technically. It is a similarity model, not a question-to-passage retriever. 138 downloads last month |
| [`MadMaximo75/distil-ita-legal-bert-st`](https://huggingface.co/MadMaximo75/distil-ita-legal-bert-st) | one user, 2026-01 | **none stated** (card: "License: Unknown" in a comment) | sentence encoder fine-tuned from the model above | 768 | 512 | "Training Dataset: Unknown" | Not used: fails D-22 (no licence) |
| [`ReDiX/Legal-Embedding-ita-0.6B`](https://huggingface.co/ReDiX/Legal-Embedding-ita-0.6B) | ReDiX, 2026-04 | `cc-by-nc-4.0` | sentence encoder fine-tuned from `Qwen/Qwen3-Embedding-0.6B` | 1024 | "1024 tokens" | "244,907 training samples", "Approximately 120,000 strictly legal-related samples", query, passage and hard negative; dataset `ReDiX/ReDiX-Training-Legal-Ita` is not public | Yes. But: "created for research purposes. Is under no circumstances intended for use in production environments." |
| `Kleva-ai/ItaLegalEmb`, `Kleva-ai/ItaLegalEmb_v2` | Kleva-ai, 2024 | Hub metadata says `apache-2.0` for the first, nothing for the second. Cards are gated ("Access to model … is restricted") | sentence encoders (BERT; XLM-RoBERTa) | **U** | **U** | **U** | Not used: card not readable without a login (D-22) |
| [`joelniklaus/legal-italian-roberta-base`](https://huggingface.co/joelniklaus/legal-italian-roberta-base) | Niklaus | **none stated** | masked-language (RoBERTa) | 768 | 512 | card: "trained from scratch on an unknown dataset" | No. Not used: no licence |
| `joelniklaus/legal-italian-roberta-large` | Niklaus | **none; no card at all** | masked-language | 1024 | 512 | **U** | No. Not used: no licence |
| [`joelniklaus/legal-xlm-roberta-base`](https://huggingface.co/joelniklaus/legal-xlm-roberta-base) | Niklaus | `cc` (no version) | masked-language, 24 languages including `it` | 768 | 512 | multilingual legal text | No. Licence wording too loose for D-22 |
| [`DeepMount00/Italian-ModernBERT-base`](https://huggingface.co/DeepMount00/Italian-ModernBERT-base) | Montebovi | `apache-2.0` | masked-language, general Italian, not legal | 768 | 8,192 | "Pre-trained on Italian text corpus" | No |

Consequences:

- The claim in EMBEDDING-EVAL.md that `distil-ita-legal-bert` is "the only Italian legal sentence encoder found" is wrong today. It is the only one whose licence was read and covers `eval`, `train` and `serve` (AFL-3.0 is a permissive open-source licence; the wording on the card is just the identifier `afl-3.0`).
- `ReDiX/Legal-Embedding-ita-0.6B` matters for two reasons. First, it shows that the Phase 6.1 recipe has a public precedent on Italian legal text: same base as the default base of `eval/config/finetune.json`, a cached contrastive loss with a guide model, 245 thousand triples. Its card reports, on the legal set `MuPLeR-retrieval`, 0.762 for the base and 0.877 after fine-tuning ("+11.45% main score"), self-reported. Second, it cannot be part of the legal configuration: CC BY-NC 4.0 does not cover a customer-facing site, and the card rules production out. Whether a private evaluation by a commercial operator is "non-commercial" is unclear, so under D-22 it is **not used** unless the owner decides otherwise (owner decision 7). If it were run, its DEV score would carry a warning: its training text includes Italian legislation (the card's sample shows Gazzetta Ufficiale text), so exposure to DEV and TEST documents cannot be excluded (DOM-13 asks the scorecard to mark this).
- For D-40 the candidate base is `dlicari/Italian-Legal-BERT` (or `-SC`): licence readable, 768 dimensions, 512 tokens.

### 2.2 Voyage

| Fact | Value | Mark | Page |
|---|---|---|---|
| `voyage-law-2` description | "Optimized for **legal** retrieval and RAG. Also improved performance across all domains." | V | https://docs.voyageai.com/docs/embeddings |
| `voyage-law-2` languages | The model table states no language for it. It is listed with the current models, not the legacy ones | V | same |
| `voyage-law-2` training and tests | "trained on an additional 1T high-quality legal tokens". Eight test sets: English contracts, bills and court cases, "India supreme court cases", "Chinese legal cases" (LeCaRDv2), German (LegalQuAD, GerDaLIR). No Italian set, no multilingual claim | V | https://blog.voyageai.com/2024/04/15/domain-specific-embeddings-and-retrieval-legal-edition-voyage-law-2/ |
| `voyage-law-2` size | 1024 dimensions only; 16,000 tokens | V | docs embeddings page |
| `voyage-law-2` price | $0.12 per 1 M tokens; first 50 M tokens free | V | https://docs.voyageai.com/docs/pricing |
| Current general models | `voyage-4-large` $0.12, `voyage-4` $0.06, `voyage-4-lite` $0.02, `voyage-context-4` $0.12, `voyage-code-4` $0.12; 200 M free tokens each; 32,000 tokens; 1024 default with 256, 512, 2048 | V | pricing and embeddings pages |
| Multilingual wording | `voyage-4-large` and `voyage-4`: "general-purpose and multilingual retrieval quality". No language list on the page | V | embeddings page |
| Rerankers | `rerank-3` $0.05, `rerank-3-lite` $0.02 per 1 M tokens; 200 M free tokens; 32,000 tokens per query and document pair; at most 1,000 documents | V | pricing page, https://docs.voyageai.com/docs/reranker |
| Reranker languages | `rerank-3`: "Highest accuracy. Recommendation for most applications." No language statement. `rerank-2.5`: "instruction-following and multilingual support" | V | reranker page |
| Batch | 33% discount, 12-hour window; free tokens do not apply | V | pricing page |

EMBEDDING-EVAL.md named `voyage-4-large`, `rerank-3` and `rerank-3-lite`: all three are current. Trunk accepts `rerank-3` and `rerank-2.5` per language through `RAG_RERANK_VOYAGE_MODEL_BY_LANG` (`src/lib/rag/config.ts:677`, values `'rerank-3', 'rerank-2.5'`), so "Italian on `rerank-2.5`" is a possible deployment-level arm.

### 2.3 `BAAI/bge-m3` and Qwen3-Embedding

| Model | Licence | Dims | Max input | Hosted price (DeepInfra, the host trunk uses) | Mark |
|---|---|---|---|---|---|
| `BAAI/bge-m3` | `mit` | 1024 | 8,192 | "$0.010 / 1M tokens" | V: https://huggingface.co/BAAI/bge-m3 , https://deepinfra.com/BAAI/bge-m3 |
| `Qwen/Qwen3-Embedding-0.6B` (596 M parameters, 28 layers) | `apache-2.0` | 1024, user-defined 32 to 1024 | 32 K | $0.010 per 1 M tokens | V: https://huggingface.co/Qwen/Qwen3-Embedding-0.6B , https://deepinfra.com/Qwen/Qwen3-Embedding-0.6B |
| `Qwen/Qwen3-Embedding-4B` | `apache-2.0` | 2560 | 32 K | not read | V (card) / U (price) |
| `Qwen/Qwen3-Embedding-8B` | `apache-2.0` | 4096 | 32 K | $0.010 per 1 M tokens | V: card, https://deepinfra.com/Qwen/Qwen3-Embedding-8B |
| `intfloat/multilingual-e5-large-instruct` (third base of `finetune.json`) | `mit` | 1024 | 512 **U** | not hosted on trunk | V (licence, card metadata) |
| `text-embedding-3-small` | proprietary | 1536 | 8,191 **U** | $0.02 per 1 M tokens on OpenRouter (providers OpenAI and Azure) and on OpenAI | V: https://openrouter.ai/openai/text-embedding-3-small , https://developers.openai.com/api/docs/models/text-embedding-3-small |

The Qwen3 card says "support for over 100 languages" and that queries need an instruction ("not using an `instruct` on the query side can lead to a drop in retrieval performance by approximately 1% to 5%"). The three revisions pinned in `eval/config/finetune.json:51,62,73` equal the current head commits of the three repositories (V, Hub API `sha`).

### 2.4 Rerankers reachable through `RAG_RERANKER`

Code: `src/lib/rag/rerank/select.ts:82-90` picks `'rerank-v5.0-pro'` (quality tier) or `'rerank-v5.0-fast'` for Cohere, `'rerank-3-lite'` (fast tier) or `'rerank-3'` for Voyage, `'bm25-v2'` for `local_bm25`.

| Reranker | Exists today | Italian | Price | Mark |
|---|---|---|---|---|
| Cohere `rerank-v5.0-pro`, `rerank-v5.0-fast` | Yes, 32k context | The language table of the overview page lists `it` Italian. The model page says "100+" languages with a focus list that does not name Italian | Not on the vendor pages read. Aggregators: $0.05 and $0.02 per 1 M tokens | V names and languages: https://docs.cohere.com/docs/rerank , https://docs.cohere.com/docs/rerank-overview ; **V2** price |
| Cohere billing unit | The vendor pricing page still defines a "search" (one query with up to 100 documents; documents over 500 tokens are split and each part counts) | | | V: https://cohere.com/pricing |
| Voyage `rerank-3`, `rerank-3-lite` | Yes | Not stated for these two | $0.05, $0.02 per 1 M tokens | V |
| `local_bm25` | In process | Every language pack with a segmentation method, `it` included (`src/lib/rag/rerank/languages.ts:12-18`) | $0 | code |

The language validator accepts hosted rerankers for `it` (`config/rag/language-packs.json`: `it` has `golden_slices` true). Open-weight rerankers (`BAAI/bge-reranker-v2-m3`, `Qwen/Qwen3-Reranker-0.6B`, both `apache-2.0`, V on the Hub) are not reachable through `RAG_RERANKER` on trunk. They can only be an in-memory arm.

### 2.5 Other legal embedding models that state Italian

None found. Isaacus `kanon-2-embedder`: 1,792 dimensions by default (1,024, 768, 512, 256 also offered), 16,384 tokens, "The most accurate legal embedding model on the Massive Legal Embedding Benchmark (MLEB)", no language statement (V: https://isaacus.com/docs/models/introduction ); price not on that page (the $0.35 of EMBEDDING-EVAL.md stays V2). The Hub lists legal sentence encoders for Vietnamese, Turkish, Spanish, Russian, French tax law and others, none Italian besides section 2.1.

## 3. What trunk already has for these models

Profiles (seed rows):

- `supabase/migrations/0307_embedding_profiles.sql:29-46`: `'openai-3-small-1536'` (active, `legacy_column`), `'voyage-4-large-2048'`, `'voyage-4-large-1024'`, `'qwen3-8b-2048'`, `'qwen3-8b-1024'` (all `halfvec`, `available`).
- `supabase/migrations/0440_embedding_bindings.sql:102-110`: scoped candidates `'voyage-law-2-1024'` with `ARRAY['contract_legal']`, `'voyage-finance-2-1024'`, `'voyage-4-large-1024-domain'` with `ARRAY['contract_legal', 'financial_report', 'invoice_receipt']`.
- `supabase/migrations/0811_bge_m3_profile.sql:13`: `'bge-m3-1024'`.
- Slots `ft-a-1024`, `ft-b-1024`: `halfvec(1024)`, model `unbound` (`0652_finetune_slots.sql:1-3`).

Language declarations (`config/rag/embedding-model-languages.json:9-18`): `text-embedding-3-small`, `voyage-4-large`, `Qwen/Qwen3-Embedding-8B`, `BAAI/bge-m3` and both slots declare `["zh", "en", "it"]`. `voyage-law-2` declares `["en", "zh"]` only. `voyage-finance-2` declares `["en"]`.

No profile and no catalog entry exists for `Qwen/Qwen3-Embedding-0.6B`, for any Italian legal encoder, or for any 768-dimension model (`src/lib/rag/embeddings/catalog.ts:134-253`).

The startup language check reads the active global profile and the reranker only (`src/lib/rag/lang/settings.ts:57-65`, `:88-100`). No check of a binding's declared languages was found in `binding-ops.ts` or `settings.ts`, so `voyage-law-2` as a binding for an Italian site is not blocked there (search was not exhaustive: **U**). D-18 keeps the declaration unchanged in this phase.

## 4. Bindings and the comparison harness

- `RAG_DOMAIN_EMBEDDINGS=on` (needs `RAG_EMBEDDING_PROFILES=on`) lets an active binding add one dense leg for a doc type under v2.
- `eval/harness/run-binding-compare.mts:10-13`: `--base-url <app>` runs on a real deployment. It needs `--golden`, `--candidates` and `RAG_EVAL_SECRET`. It binds each candidate, re-embeds it on the real project through `npm run rag:reembed`, then runs the baseline, control and candidate arms (`eval/harness/binding-compare-live.mts:145-180`). It stops with exit 4 until `--confirm-cost` is given.
- Evidence is `population = real` only when the doc-type slice holds `production` or `human` items alone (`eval/src/rag_eval/binding_compare.py:35`, `:294-298`). The SQL gate needs at least 30 of them: `c_min_real_items CONSTANT integer := 30` (`supabase/migrations/0441_binding_gate.sql:198`, checked at `:293-296`). Fixture evidence is refused.
- A scoped slot is a normal candidate: bind the version with `ft-bind ft-a-1024 <versionId> --doc-types contract_legal`, then pass `ft-a-1024` as a candidate.

Planning consequence of D-49: a machine-drafted item does not count as real, even after review. The binding gate and the EMB-05 evidence therefore need real items written or labelled by the reviewer. D-47 lets a real TEST set be read once per registered arm. So a binding or activation evidence run is either one of the registered scorecard arms, or it needs at least 30 real DEV items of the doc type that the reviewer writes for this purpose. This is an open question for the planner (section 12).

## 5. Part B. The Phase 6.1 pipeline as it is

### 5.1 Commands

Python side: `python -m rag_eval.finetune <command>` (`eval/src/rag_eval/finetune/cli.py:9-21`). App side: `npm run rag:finetune` and `npm run rag:embedding` (`package.json:20,37`).

| Command | Inputs | Outputs (in the bundle unless said) | Flags | Paid calls |
|---|---|---|---|---|
| `export` | Supabase REST with the service key; consent | `chunks.jsonl`, `manifest.json` in `<out>/<run_id>` (mode 0700) | `--tenant` (repeat), `--purpose private\|deployment`, `--out`, `--run-id`, `--source-dir` (fixtures only), `--golden` (repeat), `--batch-rows`, `--config` (`export.py:460-470`) | none |
| `generate` | `chunks.jsonl` | `queries.raw.jsonl`, `queries.test.raw.jsonl`, `generate-report.json`, cache | `--bundle`, `--budget-usd`, `--dry-run`, `--config` (`generate.py:520-526`) | Anthropic |
| `filter` | raw queries, chunks, golden questions | `queries.kept.jsonl`, `queries.test.kept.jsonl`, `filter-report.json`, cache | `--bundle`, `--budget-usd`, `--dry-run`, `--fixture`, `--skip-judge` (fixture only), `--config` (`filters.py:565-573`) | Anthropic (judge) |
| `import-mined` | Phase 5.1.1 `TrainingPair` export | `pairs.mined.jsonl` | `--bundle`, `--input`, `--config` | none. Not needed here: the legal site has no expert-confirmed production pairs |
| `rag:finetune export-vectors` | bundle manifest; the stored vectors of the tenant | `vectors/<tenant>.<profile>.{f32,rows.jsonl,header.json}` | `--bundle`, `--profile`, `--batch-size` (`src/lib/rag/finetune/cli.ts:22-24`) | none |
| `rag:finetune embed-queries` | kept queries | `vectors/query-vectors.…` | same | embedding vendor of the production profile |
| `mine` | chunks, kept queries, vectors | `train_ntuple.jsonl`, `train_pairs.jsonl`, `dev.jsonl`, `mining-report.json` | `--bundle`, `--miner vectors\|st`, `--model` (st only), `--profile`, `--budget-usd`, `--round-trip-k`, `--seed`, `--fixture`, `--skip-audit` (fixture only), `--config` (`miner.py:1005-1044`) | Anthropic (false-negative audit, 50 items) |
| `kit` | mined bundle | kit directory: the three pair files, `dev_corpus.jsonl`, `training-config.json`, `kit-manifest.json` | `--bundle`, `--out`, `--model <base id>`, `--config` (`kit.py:378-383`) | none |
| `train` | kit | model directory (sentence-transformers format), `training-config.json`, `training-report.json`, `probe.json` | `--kit`, `--out`, `--loss cached_mnrl\|mnrl\|gist\|cached_gist`, `--matryoshka`, `--device cpu\|cuda\|mps` (`train.py:562-568`) | GPU rental |
| `evaluate` | bundle, vectors, model directory | `offline-eval.json`, `offline-eval.provenance.json`; with `--zero-shot`, `zero-shot.json` | `--bundle`, `--finetuned <dir\|vectors:<profile>>`, `--base`, `--zero-shot`, `--profile`, `--config` (`evaluate.py:613-625`) | none |
| `card` | offline report, model directory | `card.json` | `--bundle`, `--model`, `--artifact-uri`, `--version ft-<id>`, `--probe`, `--training-report`, `--training-config`, `--out`, `--config` | none |
| `prune` | bundle root | deletes text-bearing files | `--root`, `--older-than-days`, `--tenant` | none |
| `run --fixture` | fixtures | whole pipeline with fakes | `--fixture`, `--out`, `--tiny`, `--seed` | none; refuses without `--fixture` |

Every Python command except `train` takes `--config <path>` and otherwise reads `eval/config/finetune.json` (`config.py:8-17`). `train` reads only the kit.

### 5.2 Switch and consent

- `RAG_FINETUNE=on` is checked by `export` (`export.py:87-92`, refusal at `:490-492`, exit 3), by `rag:finetune` ("Needs RAG_FINETUNE=on", `src/lib/rag/finetune/cli.ts:24`) and by every `ft-*` command except `ft-consent-list`, `ft-models-list` and `ft-consent-revoke` (`src/lib/rag/embeddings/cli.ts:322`). `generate`, `filter`, `mine`, `kit`, `train`, `evaluate`, `card`, `prune` work on local files and do not read the switch.
- Consent is granted with `npm run rag:embedding -- ft-consent grant <tenantKey> --ref <evidenceRef> [--scope private|deployment]` (`cli.ts:65`). SQL: `rag_finetune_set_consent` needs a valid tenant key, an actor and a reference of at most 200 characters with no `@` (`supabase/migrations/0651_finetune_registry.sql:95-118`). It is a write to the legal database.
- `export` calls `rag_finetune_consent_for_export` with the exact tenant list and purpose before any read (`export.py:172-191`). `private` takes exactly one tenant (`export.py:106-107`); `deployment` needs scope `deployment` on every tenant (`0651:201-206`). `export-vectors` and `embed-queries` check consent again.
- `export` needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in its environment (`export.py:503-508`). It reads PostgREST directly, not the Management API of D-02.
- The purpose fixes the model's scope: `"scope": "tenant" if manifest.purpose == "private" else "deployment"` (`card.py:171`). A tenant-scope version cannot be bound without doc types (`src/lib/rag/embeddings/finetune-ops.ts:243-246`) and serves only its own tenant. The production project will have another organisation key than the eval project, so a tenant-scope model trained here would not serve there. Use `deployment` (owner decision 4).

### 5.3 How the pipeline decides which chunks may train

- `export` reads every current, ready document and chunk of the tenant (`is_current = true`, `status = ready`, `export.py:193-221`). Older versions of an act are not exported.
- Split rule `ft-sha256-first8hex-mod100-80-10-10` (`eval/config/finetune.json:46`; `rag-sidecar/src/rag_sidecar/contracts/finetune.py:20`): `int(sha256(f"{tenant_key}:{split_key}").hexdigest()[:8], 16) % 100` (`split.py:9-10`). Below 80 is `train`, 80 to 89 `dev`, 90 to 99 `test`. `split_key` is the document's content hash when present, else the document id (`split.py:13-25`). It is a document-level split. A pair takes its positive chunk's document's split.
- This is the pipeline's own split. It knows nothing of the corpus manifest's 60/20/20 split by document group. About 80% of the manifest's DEV and TEST documents would land in the pipeline's `train`.
- It is also a different rule from the one D-50 speaks of. D-50 is about the eval harness hashing a golden item's id. The fine-tune rule hashes the tenant key with a document's content hash.
- Golden decontamination, document level: documents named by the gold evidence of golden items with `split == "test"` are forced into the fine-tune `test` split (`decontam.py:93-106`, used at `export.py:382-384`, `:398-399`). The match is by document id or by file name, case-folded. Golden DEV documents are not forced.
- Golden decontamination, query level: `filter` drops a generated query whose normalised character 3-grams have Jaccard similarity of 0.8 or more with any golden question (`golden_overlap_jaccard: 0.8`, `finetune.json:26`; `decontam.py:14-15`, `:78-90`; `filters.py:152-153`). The questions come from `eval/fixtures/golden.jsonl` plus `eval/golden/private/golden.jsonl` when that file exists (`decontam.py:12-13`, `:18-23`). `filter` has no `--golden` flag (`filters.py:457-458`). The legal golden set lives under `eval/golden/private/legal/`, so this rule does not see it unless a copy is placed at the fixed path.
- `held_out` belongs to `import-mined`: a Phase 5.1.1 pair marked `held_out` (its document group is in the frozen test split of the domain set) goes to `test` and never trains (`mined.py`, module text). Not relevant until the site has expert-confirmed pairs.
- Test never trains: `generate` writes queries of test-split chunks to a separate file (`generate.py:465-473`); `mine` drops test pairs (`miner.py:742`); `kit` refuses any test row or any positive or negative from a test-split document (`bundle_contains_test`, `kit.py:168-185`); `train` verifies the kit first.
- But `generate` sends the text of every eligible chunk of the bundle to the model, whatever its split (`generate.py:401`, `:465-471`).

### 5.4 Can it honour D-39 as it is? No.

`export` has no include list, no exclude list, no document filter and no split override. The only filter is the tenant. Passing a golden file through `--golden` does not help: forced documents land in the fine-tune `test` split, and their text still goes to the generator.

Routes that need no edit under `eval/src/` or `eval/config/`:

| Route | How | Cost | Verdict |
|---|---|---|---|
| **A. Derived TRAIN-only bundle (recommended)** | Run `export` for the legal eval tenant. A scratch script then writes a new bundle directory: `chunks.jsonl` with only the rows whose document is in a TRAIN group of the corpus manifest and in no public benchmark list, and a `manifest.json` for it. It imports `rag_eval.finetune.bundle` (`write_jsonl`, `write_manifest`) and the contracts `ExportedChunk` and `DatasetManifest`, so the files validate. Every later command gets `--bundle <derived>`. The full export is deleted before `generate` | none | Smallest route. The filter is also where the stage size is set (a seeded sample of TRAIN groups) |
| B. A tenant that holds only TRAIN documents | A third organisation in the legal project, ingested from TRAIN files only, with its own consent | a second ingest of about 60% of the corpus (about $0.2 of embeddings **E**) and about 0.4 GB more on the Micro instance **E** | Clean boundary, but more database and a second ingest. Fallback |
| C. `--golden` with a synthetic test file | Force DEV, TEST and benchmark documents into the fine-tune test split | none | **Rejected.** Their text still reaches the generator; they become the pipeline's own test queries |

Why route A needs a new manifest and not an edit in place: `generate`, `filter`, `mine`, `kit` and `evaluate` compare each file with the sha256 recorded in the manifest and refuse `bundle_modified` (`generate.py:205-207`, `filters.py:299-302`, `miner.py:714-719`, `kit.py:160-165`, `evaluate.py:318-323`). A derived bundle with its own manifest is consistent.

Inside the derived bundle the pipeline's 80/10/10 rule still splits the TRAIN documents into its own train, dev (checkpoint selection) and test (offline gate). All three are inside the manifest's TRAIN split. Golden DEV and TEST are never touched by any pipeline command.

The document map the script needs (document id to manifest group to split) comes from a read-only query of the legal database, the same route as plan 10-07's export. `ExportedChunk` carries `document_id` and `document_content_hash`, not the source key.

The generic capability that would make this clean is in section 13.

### 5.5 What stops a real run on trunk today

1. **Prices are null.** `eval/config/finetune.json:111-116` has `null` for the generator, judge, GPU and re-embed prices. A real `generate` refuses `prices_unknown` (`generate.py:393-394`), and so do `filter` (`filters.py:450-451`) and `mine` (`miner.py:858-859`). A budget is mandatory (`generate.py:391-392`). `--dry-run` works but prints no dollar figure.
2. **The configured model rejects the request.** `finetune.json:3-4` sets `"generator_model": "claude-sonnet-5-5"` and `"judge_model": "claude-sonnet-5-5"`. The code forces the tool: `tool_choice={"type": "tool", "name": tool_name}` (`llm.py:234`). Anthropic's documentation says, for "Claude Fable 5.2, Claude Mythos 5.2, Claude Opus 5.5, Claude Sonnet 5.5, Claude Fable 5.1, and Claude Mythos 5.1": "`any` and `tool` return a 400 error" (V: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools ). The first call would fail with `anthropic_call_failed` and `generate` would stop with exit 1, with no spend. The same page says models "such as Claude Opus 5 and Claude Haiku 5.5, accept it". The pricing page's tool table has a forced-choice token count for Claude Sonnet 5 and Claude Haiku 5.5 and none for Claude Sonnet 5.5 (V). Not run here.
3. **Both are avoidable without editing the repository:** copy `finetune.json` to the scratch directory, set `prices.*`, set `generator_model` and `judge_model` to a model that accepts a forced tool (`claude-sonnet-5`, `claude-haiku-5-5`), and pass it with `--config` to every command. `kit` records the sha256 of the config it was given (`kit.py:278`). This departs from D-39's "settings … unedited" in exactly those keys, so the diff and its hash must be registered before the run. The lasting fix is a normal product task outside this phase.

Other findings a plan must handle:

4. **Cross-language queries.** `cross_language_share: 0.15` (`finetune.json:12`) makes `generate` ask, for about 15% of chunks, one extra query in another registry language (`generate.py:161-173`; the registry has `zh`, `en`, `it`). `filter` keeps them. On an Italian-only site they are about 5% extra pairs in Chinese or English. Keeping the setting follows D-39; the record should give their count.
5. **Output truncation risk (E).** A batch holds up to 60,000 characters of chunk text (`batch_chars`, `finetune.json:14`) and the reply is capped at 8,000 tokens (`max_tokens`, `:15`). With about 3.15 queries per chunk and about 50 output tokens per query object **E**, a batch of more than about 50 chunks overflows. That happens when the mean chunk of a batch is under about 260 tokens, which is likely for short articles. A truncated reply is billed, counted as an invalid batch and not cached (`generate.py:450-454`, `llm.py:244-245`); a re-run repeats it. A pilot must measure `invalid_batches` before a large run.
6. **`evaluate` runs on CPU.** It loads the base and the fine-tuned model with `device="cpu"` (`evaluate.py:609`; `encoders.py` default `device: str = "cpu"`), and embeds the whole bundle corpus with each.
7. **No manifest change after `kit`.** `card` refuses when the bundle manifest's hash differs from the one the kit recorded (`card.py:153-161`). `generate`, `filter` and `mine` rewrite the manifest; `evaluate` does not. Order: vectors, `mine`, `kit`, `train`, `evaluate`, `card`.
8. **`export-vectors` writes vectors of every current chunk of the tenant** into the bundle (`src/lib/rag/finetune/export-vectors.ts:69-112`), DEV and TEST chunks included: numbers and ids, no text. The miner and the evaluator look up only the chunks of `chunks.jsonl`, so they are not used. The record should say so.

### 5.6 Query generation: model, cost, cap

- Model and API: the Anthropic Messages API through the `anthropic` package (`anthropic==2.12.0`, `eval/pyproject.toml:25-29`), key from `ANTHROPIC_API_KEY` (`llm.py:27`, `:188-191`). Not OpenRouter. One request per batch, synchronous; the Batch API (50% cheaper, V) is not used.
- Three queries per chunk in the styles `keyword`, `question`, `colloquial` (`finetune.json:10-11`), only for chunks of at least 40 tokens (`:13`).
- Cap mechanism: `--budget-usd` is required; each batch's cost is estimated before the call from characters ÷ 4 and 40 output tokens per query (`budget.py:17`, `generate.py:73`, `:267-278`); the run stops with exit 5 before the call that would cross the budget (`generate.py:441-445`); actual usage is charged after each call; results are cached per chunk, so a re-run resumes (`generate.py:176-177`, `:284-311`). `filter` and `mine` use the same meter.
- Prices (V, https://platform.claude.com/docs/en/about-claude/pricing ): Claude Sonnet 5.5 and Claude Sonnet 5: $2 input and $10 output per 1 M tokens. Claude Haiku 5.5: $0.10 and $0.50 for prompts up to 100,000 tokens.
- The same page: the tokenizer of "Claude 4.7 and later models … produces approximately 30% more tokens for the same text". The pipeline's projection counts characters ÷ 4, so it can read low for Italian.

Cost per chunk (**E**; mean chunk about 330 tokens, CORPUS.md):

| Step | Tokens per chunk | Sonnet 5 at $2 / $10 | Haiku 5.5 at $0.10 / $0.50 |
|---|---|---|---|
| `generate` | about 500 in, about 160 out | about $0.0026 (pipeline projection about $0.0020) | about $0.00013 |
| `filter` judge | each surviving query is sent with its chunk again: about 2.8 items × (530 in, 20 out) | about $0.0036 | about $0.00018 |
| `mine` audit | 50 items in total | under $0.10 for the run | under $0.01 |

The judge costs more than the generation, because every query carries its chunk.

| Run | Sonnet 5 for both | Sonnet 5 generator + Haiku 5.5 judge | Haiku 5.5 for both |
|---|---|---|---|
| 5,000 TRAIN chunks | $25 to $35 | $11 to $16 | $1.5 to $2 |
| 27,000 TRAIN chunks | $140 to $185 | $60 to $85 | $7 to $10 |

`generate --dry-run` and `filter --dry-run` print the projection for free once prices are set in the scratch config (`generate.py:411-427`, `filters.py:474-497`). The plan should read them before any paid call.

### 5.7 Training: what `kit` and `train` need

- `kit` needs a mined bundle with train and dev pairs (`kit.py:266-269`), a git checkout (`kit.py:250-252`) and the lock file `eval/finetune/requirements-train.lock` (`kit.py:60`). The base is the default of the config, or `--model <id>` for another base listed there (`kit.py:206-212`).
- Base models of `eval/config/finetune.json:48-82`, all `"dims": 1024` and `"max_seq_length": 512`: `Qwen/Qwen3-Embedding-0.6B` (default, Apache-2.0, query prompt "Instruct: Given a question, retrieve passages from the knowledge base that answer it\nQuery:"), `BAAI/bge-m3` (MIT, no prompt), `intfloat/multilingual-e5-large-instruct` (MIT, "query: " and "passage: ").
- Recipe (`finetune.json:83-98`): `CachedMultipleNegativesRankingLoss`, `mini_batch_size` 32, batch 256, `no_duplicates` sampler, learning rate 2e-5, warm-up 0.1, 1 epoch, bf16, seed 42, evaluation every 100 steps on the kit's dev pairs, best checkpoint by dev nDCG@10. Five hard negatives per pair (`:38`).
- `train` refuses a host whose `torch`, `transformers`, `sentence-transformers` or `datasets` differ from the kit's pins (`train.py:199-206`). Pins: `torch==2.15.0`, `transformers==5.17.0`, `sentence-transformers==6.2.0`, `datasets==5.0.1` (lock file lines 2094, 2136, 2031, 454). The intended host is the image of `eval/finetune/Dockerfile.train`: `nvidia/cuda:13.2.1-runtime-ubuntu24.04`, Python 3.12, run with `docker run --gpus all … train --kit /kit --out /out`. The host's NVIDIA driver must support CUDA 13.2 (**U** per host).
- `train` refuses a base that does not produce 1024 dimensions (`train.py:495-496`).
- Device: detected (`train.py:385-395`); bf16 only on a GPU that supports it.

Time (**E**, not measured; one n-tuple is a query plus six passages, about 2,000 tokens; the cached loss costs about three forward passes):

| Train pairs | 24 GB card (RTX 4090 class) | L4 or A10 class | A100 or H100 class |
|---|---|---|---|
| about 15,000 | 0.5 to 1.5 h | 1.5 to 3 h | under 1 h |
| about 80,000 | 3 to 8 h | 8 to 16 h | 2 to 4 h |

Add 30 to 45 minutes per session for the image or the dependency install and the base model download. With 15,000 pairs and batch 256 there are about 59 steps, fewer than `eval_steps` 100, so the dev evaluator runs once at the end (`train.py:521-523`).

CPU training is not realistic for the default base: about 105,000 sequences of 300 tokens, three passes, through a 0.6 B model is days for 15,000 pairs and weeks for 80,000 (**E**). The pipeline's CPU path is the fixture run with a tiny static model.

How many pairs: 27,000 TRAIN chunks × about 95% long enough × 80% in the pipeline's train × 3.15 queries × about 75% kept gives about 45,000 to 55,000 train pairs (**E**). A 5,000-chunk stage gives about 9,000 to 11,000.

### 5.8 Evaluation

- `evaluate` scores only the bundle's own test-split queries (kept synthetic queries and mined pairs whose split is `test`, `evaluate.py:351-356`) against the tenant's whole exported corpus with exact cosine search. Three models: the base at its pinned revision, the fine-tuned directory with the base's prompts, and the production model from the stored vectors (`evaluate.py:444-539`). It needs `export-vectors` and `embed-queries` first (`vectors_missing` otherwise).
- Metrics: Recall@10, MRR@10, nDCG@10 overall, by query language, by language pair and by source, with paired bootstrap intervals for fine-tuned minus production and fine-tuned minus base (1,000 resamples, seed 42, `finetune.json:99-104`).
- Offline gate (`evaluate.py:232-247`): fine-tuned Recall@10 at least production plus the noise floor overall (floor 0.02, `eval/config/noise.json:2`), no language slice below production minus the floor, and fine-tuned at least the base. A failed gate gives a card with status `rejected_offline`, which the registry refuses.
- `evaluate --zero-shot` ranks every base model of the config on the same queries (`evaluate.py:542-598`).
- **It cannot score golden DEV items.** It has no input for them.
- A fine-tuned checkpoint **can** be scored in memory on golden DEV items by a scratch script: `train` saves a standard sentence-transformers directory (`train.py:524`). The script loads it with `rag_eval.finetune.encoders.SentenceTransformerEncoder(path, query_prompt=…, document_prompt=…, device=…)` (`encoders.py:171-216`), or with `SentenceTransformer` directly, embeds the chunks exported by plan 10-07's route and the DEV questions, and reuses the exp2 metric code. Use the base's prompts and the trained 512-token limit. Chunks longer than 512 tokens are cut for this arm; the default chunker allows 768, so the record should give their share.
- The fair reading of fine-tuning is fine-tuned against its own frozen base under the same prompts and the same 512-token limit. That needs a frozen `Qwen/Qwen3-Embedding-0.6B` arm run locally, which the v1 arm list does not have.

### 5.9 Serving

- Slots: `ft-a-1024` (provider `ft_slot_a`) and `ft-b-1024` (provider `ft_slot_b`), `halfvec(1024)`, each with its own index; "no DDL is ever generated at run time" (`0652_finetune_slots.sql:1-3`).
- Endpoint contract (`src/lib/rag/embeddings/finetune-slot.ts`): an OpenAI-compatible embeddings API at `RAG_FT_SLOT_A_BASE_URL`; the app calls `client.embeddings.create({ model: config.model.trim(), input: inputs, encoding_format: 'float' })` (`:146`) with `RAG_FT_SLOT_A_MODEL` as the model name (the registered version id) and `RAG_FT_EMBED_API_KEY` as the bearer key (empty means no header, `:136-142`). It must return exactly 1024 numbers per text (`:156`). The app adds `RAG_FT_SLOT_A_QUERY_PROMPT` or `RAG_FT_SLOT_A_DOCUMENT_PROMPT` itself; the endpoint must add nothing. At most 128 texts per request, 30 s timeout, two retries on 5xx, 429 and timeouts (`:13-17`, `:163-173`). Variables: `src/lib/env.ts:337-346`.
- The endpoint must cut inputs at 512 tokens itself, to match training. The probe does not catch a longer limit.
- Registration and binding (`src/lib/rag/embeddings/cli.ts:65-74`): `ft-models register <card.json>`; `ft-bind ft-a-1024|ft-b-1024 <versionId> [--doc-types <docType,...|all>]`; `ft-check ft-a-1024|ft-b-1024` embeds three fixed probe texts and needs cosine at least 0.999 against the vectors `train` stored (`finetune-slot.ts:20-21`); `ft-clear`, `ft-release-rollback`, `ft-models retire`.
- The SQL register refuses a card that is not a `candidate`, whose dimensions are not 1024, or whose tenants' consent does not cover its scope (`0651_finetune_registry.sql`, `rag_finetune_register_model`).
- Activation is the unchanged EMB-05 path: `npm run rag:reembed -- --profile ft-a-1024`, a real-item comparison, `rag:embedding record-evidence`, `rag:embedding activate`. Or, for a scoped slot, the Phase 3.1.1 binding gate of section 4. `eval/harness/run-profile-compare.mts` has no slot arm (AGENTS.md, Phase 6.1); a real slot comparison therefore goes through the binding comparison with `--base-url`, or needs a generic slot arm (section 13).
- Nothing of this section runs in this phase before a registered rule calls the model worth a database profile and the owner approves the endpoint (D-18, D-39, D-41).

### 5.10 D-40: an Italian legal encoder as the base

What a scratch, in-memory fine-tune of `dlicari/Italian-Legal-BERT` (768 dimensions, 512 tokens, 110 M parameters) on the same pairs takes:

- A scratch script with `sentence-transformers`: the encoder plus mean pooling, the same `train_ntuple.jsonl`, `train_pairs.jsonl` and `dev.jsonl` of the kit, the same loss family and seed, no prompts.
- Time (**E**): about 10 to 20 minutes for 15,000 pairs and about 1 hour for 80,000 on a 24 GB card. On CPU about 4 to 6 hours for 15,000 pairs. In the same rented session the marginal cost is under $1.
- Scoring: in memory on DEV and public-dev, next to its frozen self (expected near zero, as the medical report measured for masked-language models) and next to the Phase 6.1 arm.

Why it cannot use a slot:

- The contract allows only `dims: Literal[1024]` for a base model and for a model card (`rag-sidecar/src/rag_sidecar/contracts/finetune.py:201`, `:623`); `FINETUNE_DIMS = 1024` (`:21`). A 768-dimension base cannot even be listed in a config.
- `train` refuses `dims_mismatch` (`train.py:495-496`); probe vectors must have 1024 numbers (`finetune.py:582-583`); SQL refuses `register_refused: dims must be 1024`.
- Both slots are fixed `halfvec(1024)` profiles with fixed indexes. Padding 768 numbers to 1024 would be a workaround, not a model.
- Serving it would need a 768-dimension profile, an index and a provider: a normal product plan, as D-40 says.

## 6. Part C. Cost of new resources

### 6.1 Renting a GPU for a few hours

| Host | Card | Price per hour | Billing | Mark |
|---|---|---|---|---|
| RunPod, Secure Cloud | RTX A5000 24 GB | $0.27 | per second, no commitment | V: https://www.runpod.io/pricing |
| | RTX 3090 24 GB | $0.50 | | V |
| | L4 24 GB | $0.69 | | V |
| | RTX 4090 24 GB | $0.89 | | V |
| | A40 48 GB | $0.59 | | V |
| | A100 PCIe 80 GB | $2.09 | | V |
| | H100 PCIe 80 GB | $2.89 | | V |
| Lambda | Quadro RTX 6000 24 GB | $0.69 | not stated on the page | V: https://lambda.com/pricing |
| | A6000 48 GB | $1.09 | | V |
| | A10 24 GB | $1.29 | | V |
| | A100 40 GB | $1.99 | | V |
| Modal | T4 | $0.000164 per second ($0.59 per hour) | per second, scales to zero, $30 free compute per month on the Starter plan | V: https://modal.com/pricing |
| | L4 | $0.000222 per second ($0.80 per hour) | | V |
| | A10 | $0.000306 per second ($1.10 per hour) | | V |
| | A100 40 GB | $0.000583 per second ($2.10 per hour) | | V |

Storage on RunPod: $0.10 per GB per month for a running volume (V). A RunPod pod is itself a container, so the repository's image must be pushed to a registry or its lock file installed inside the pod. Lambda instances are virtual machines where `docker build` and `docker run --gpus all` work as the Dockerfile header describes (**U**, not tried). All three need an owner account and a payment method.

### 6.2 Serving a 1024-dimension embedding model

| Way | Price read | Monthly at low traffic | Note | Mark |
|---|---|---|---|---|
| Hugging Face Inference Endpoints, CPU, always on | AWS `intel-spr` x2 (2 vCPU, 4 GB) $0.067 per hour; x4 (4 vCPU, 8 GB) $0.134 per hour; "the actual cost is calculated by the minute" | about $49 or $98 | A 0.6 B model on CPU answers a short query in a fraction of a second (**E**); too slow for the first re-embed | V: https://huggingface.co/docs/inference-endpoints/pricing |
| Hugging Face Inference Endpoints, GPU | T4 $0.5 per hour; L4 $0.8 per hour | about $365 or $584 always on | Scale to zero exists: "idle … for over 15 minutes … scales down the endpoint to 0 replicas", and the server returns "`502 Bad Gateway` while the new replica is initializing". The slot provider would fail those requests | V: pricing page, https://huggingface.co/docs/inference-endpoints/autoscaling |
| Modal, scale to zero | L4 $0.80 per hour while running; containers "stay alive for 60 seconds after the last input by default" | a few dollars at low traffic, inside the $30 free credit; about $92 for 2 CPU cores and 4 GiB always on | Cold starts on the first query after a pause | V prices; **E** monthly |
| RunPod serverless, flex workers | 24 GB tier (L4, A5000, 3090) $0.75 per hour; billed from worker start to stop, idle timeout 5 seconds by default; "Scale to zero when there are no requests" | a few dollars at low traffic | Cold start is billed; needs a worker that speaks the OpenAI embeddings API | V: https://www.runpod.io/pricing , https://docs.runpod.io/serverless/pricing |
| DeepInfra dedicated GPU | A100 80 GB $1.49 per hour, per minute | about $1,090 | The page speaks of custom LLMs; embeddings not stated | V: https://deepinfra.com/pricing |
| Own host next to the sidecar | Text Embeddings Inference has an OpenAI-compatible `/v1/embeddings` route, an `--api-key` option, CPU images (`cpu-1.10`), and lists `Qwen/Qwen3-Embedding-0.6B` | the host's own price, **U** | | V: https://github.com/huggingface/text-embeddings-inference |

A live site needs an endpoint that is always warm. The cheap always-on choice is a CPU instance for queries (about $50 to $100 per month) plus one hour of a GPU endpoint for the one-time re-embed of about 45,000 chunks (about $1).

### 6.3 Cap proposal

Each cap is separate from the $32 of D-14 (D-41, DOM-14).

| Activity | Proposed cap | Basis |
|---|---|---|
| Public probe embedding (hosted arms on the public-dev parts) | $3 | 5 M tokens × ($0.02 + $0.01 + $0.01 + $0.12 + $0.12) = $1.40; Voyage is probably free under its allowance |
| Fine-tune pilot (about 300 chunks: `generate`, `filter`, `mine`) | $3 | measures invalid batches and the real token ratio |
| Fine-tune stage 1 (about 5,000 TRAIN chunks) | $20 with Sonnet 5 generator and Haiku 5.5 judge; $40 with Sonnet 5 for both; $3 with Haiku 5.5 for both | section 5.6 |
| Fine-tune full (about 27,000 TRAIN chunks), only after stage 1 passes its rule | $90, $200 or $12 for the same three choices | section 5.6 |
| GPU rental: training, the D-40 side arm, scoring on the GPU | $25 in total | stage 1: about 4 h × $0.89; full: about 12 h × $0.89 |
| In-memory scoring of local models | $0 on CPU, or inside the GPU cap | about 2 to 4 h on 8 cores for 45,000 chunks (**E**) |
| Production-model query vectors (`embed-queries`) | $0.50 | about 80,000 queries × 20 tokens × $0.02 per 1 M |
| Endpoint | none in this phase before the gate | section 5.9 |

## 7. Part D. Data sent to third parties (D-48, DOM-08)

`docs/vendor-data-flow.md` lists every vendor with retention and training as `to_verify`. This section is the first reading of the vendors' own pages. It does not edit that file.

| Vendor | What an arm sends | Retention and training wording (vendor page) | Opt-out or zero retention | Local alternative |
|---|---|---|---|---|
| OpenRouter (route to `text-embedding-3-small`; generation and judging on the site) | chunk text, questions, answers | "OpenRouter does not use your Inputs or Outputs for model training." "Some Model Providers may use your Inputs and Outputs for model training or improvement." (privacy policy, last updated August 31, 2026). "Each provider on OpenRouter has its own data handling policies." | "If you opt out of training in your account settings, OpenRouter will not route to providers that train." Per request `provider.zdr: true`; "Zero Data Retention (ZDR) means no routine storage of prompts or responses after processing." Whether embeddings are covered is not stated | `bge-m3` on the sidecar; open generation models are outside this slice |
| OpenAI (behind OpenRouter for the baseline embedding) | chunk text, questions | "data sent to the OpenAI API is not used to train or improve OpenAI models" unless opted in; abuse logs kept "up to 30 days"; `/v1/embeddings`: no training, 30 days, zero retention eligible | Zero retention is "subject to prior approval by OpenAI" | same |
| DeepInfra (`bge-m3`, Qwen3) | chunk text, questions | "we do not store the data you submit to our APIs on disk"; "Once inference is complete, the data is deleted from memory."; "We do not log the content of your requests."; "We do not use data you submit to our APIs for training models" | Already the default. Bulk APIs may keep data "potentially on disk in encrypted form". Server location not stated | `RAG_BGE_M3_SERVING=sidecar` |
| Voyage (embeddings, rerank) | chunk text, questions | Terms of service, last updated October 29, 2026: unless the customer opts out, Voyage may use Customer Content to "train, improve, and otherwise further develop the Service (such as by training the artificial intelligence models we use)". After opting out: "your Customer Content provided after such opt out will be immediately deleted by Voyage AI after it is processed for you." | Dashboard switch. "To opt out, you must have a payment method on file and be an organization Admin." "You won't be able to opt-in again in the dashboard after you opt out." The terms say opting out may void free tokens | `local_bm25` reranker; `bge-m3` or a slot for embeddings |
| Cohere (rerank) | questions, candidate chunk text | "we automatically delete logged prompts and generations after 30 days"; customers can "opt out from your prompts and generations being used to train Cohere models" | Dashboard, "Data Controls". Zero retention: "we only allow ZDR for enterprise customers who can make additional commitments" | `local_bm25` |
| Anthropic (fine-tune query generation, judge and audit; golden drafting) | TRAIN chunk text; generated queries with their chunks | "we automatically delete inputs and outputs on our backend within 30 days of receipt or generation." (article updated July 1, 2026). Flagged content "for up to 2 years". Training: "we will not use your inputs or outputs from our commercial products" unless feedback is sent or the customer opts in | Zero retention by agreement only | None in the pipeline: `generate` always builds the Anthropic client (`generate.py:434-435`) |
| GPU rental host (training, scoring) | the kit: queries, TRAIN passages, the dev corpus. For scoring on the GPU: all chunk text, DEV questions, public-dev probe text | RunPod data processing agreement: Runpod is "the Processor"; "neither Runpod nor its Sub-Processors shall process Customer Personal Data for their own purposes."; deletion "Upon Customer's request". Lambda and Modal terms not read | Use RunPod Secure Cloud, not Community Cloud (third-party hosts); delete the pod and its volume at the end and record it | CPU scoring in the session; no local GPU is known |
| Hugging Face Hub | nothing is uploaded; base weights are downloaded | not applicable | never push the model or the pairs to the Hub | |

Sources: https://openrouter.ai/privacy , https://openrouter.ai/docs/features/privacy-and-logging , https://openrouter.ai/docs/guides/features/zdr , https://developers.openai.com/api/docs/guides/your-data , https://docs.deepinfra.com/account/data-privacy , https://www.voyageai.com/tos , https://docs.voyageai.com/docs/faq , https://cohere.com/enterprise-data-commitments , https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data , https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training , https://www.runpod.io/legal/data-processing-agreement . All **V**.

Reading for the two uses:

- **Evaluation runs** send public legal text and drafted questions only (D-48). Every vendor above is acceptable for that. The one caution is Voyage: without the opt-out the text may be used for training, and the opt-out needs a payment method and may cost the free tokens.
- **The live site** sends customer questions. A vendor may be part of the legal configuration only after the owner accepts its row. General production already runs a Voyage reranker (D-43), so the Voyage row is an existing decision to confirm for this site, not a new vendor. Before any customer text: Voyage opted out, Cohere training switched off, the OpenRouter account set to exclude providers that train.

## 8. Model arm list, version 2

All frozen arms are scored in memory on golden DEV and next to it on the public-dev parts (D-34). References: arm 0 of G4 for the DEV experiments (D-43).

| Arm | Model | Frozen or fine-tuned | Where | Needs | Cost | Rule that decides |
|---|---|---|---|---|---|---|
| M0 | `text-embedding-3-small` | frozen, reference | stored baseline vectors; in memory | trunk | inside exp2 | G4-1 |
| M1 | `BAAI/bge-m3` | frozen | in memory; profile `bge-m3-1024` exists | DeepInfra | $0.01 per 1 M | G4-3 |
| M2 | `voyage-law-2` | frozen | in memory; scoped profile `voyage-law-2-1024` exists; declares `en`, `zh` | Voyage | $0.12 per 1 M, 50 M free | G1-6: goes to the binding comparison whatever G1-4 says; G4-3 is reported |
| M3 | `voyage-4-large` at 1024 | frozen | in memory; profiles exist | Voyage | $0.12 per 1 M, 200 M free | G4-3 |
| M4 | `Qwen/Qwen3-Embedding-8B` at 1024 | frozen | in memory; profile `qwen3-8b-1024` exists | DeepInfra | $0.01 per 1 M | G4-3; latency recorded |
| M5 | `Qwen/Qwen3-Embedding-0.6B`, 512 tokens, the pipeline's prompts | frozen, **new in v2** | in memory, local weights | scratch environment; CPU or the rented GPU | $0 | reference of M8 only (G-FT-5). Reported under G4-3, but it has no profile on trunk, so "worth a database profile" would mean a product plan |
| M6 | `dlicari/distil-ita-legal-bert` | frozen | in memory, CPU | pinned open weights | $0 | G1-5 |
| M7 | `ReDiX/Legal-Embedding-ita-0.6B` | frozen | not run by default | owner decision 7 | $0 | none: never part of the legal configuration |
| M8 | Phase 6.1 fine-tune of the default base on TRAIN pairs | fine-tuned | in memory first; a slot only later | consent, Anthropic key, scratch config, rented GPU | section 6.3 | G-FT-1 to G-FT-8 (section 10) |
| M9 | Phase 6.1 fine-tune of `BAAI/bge-m3` (`kit --model BAAI/bge-m3`) | fine-tuned, optional | in memory | a second training run on the same pairs | more GPU hours inside the cap | run only by G-FT-9 |
| M10 | Scratch fine-tune of `dlicari/Italian-Legal-BERT` (D-40) | fine-tuned, optional side arm | in memory only | owner decision 6 | under $1 of GPU | G-FT-10: reported, selects nothing |
| R1, R2 | Voyage `rerank-3`, `rerank-3-lite` | frozen | in memory on the fusion pool | Voyage | $0.05, $0.02 per 1 M | G4-5 |
| R3 | Cohere `rerank-v5.0-pro` | frozen | in memory | Cohere key | price V2 | G4-5 |
| R4 | `local_bm25` | none | in memory | trunk | $0 | G4-5 |
| R5 | Voyage `rerank-2.5` for Italian (optional) | frozen | in memory | Voyage | price not read | G4-5, if the owner adds it |

## 9. Step order of a fine-tune arm that satisfies D-39

Assertion points are marked **A1** to **A9**. Each writes a count line to the record. A failed assertion stops the plan.

1. **Registration.** The G-FT rules, the scratch config's diff against `eval/config/finetune.json` (keys and sha256) and the caps are committed and pushed before step 3. The owner's approvals for the caps, the GPU host and the consent scope are in the record.
2. **Document map.** A read-only query of the legal database gives document id, file name and source key for every current, ready document of the legal eval tenant. Join with the private manifest. **A1:** every document maps to exactly one manifest group; unmapped count is 0.
3. **Consent.** `RAG_FINETUNE=on npm run rag:embedding -- ft-consent grant <tenant key> --ref <owner decision reference> --scope deployment`. One database write; logged in `operations.md`.
4. **Export.** `RAG_FINETUNE=on … python -m rag_eval.finetune export --tenant <key> --purpose deployment --out <private dir> --run-id <id>` (add `--golden <legal golden v1>` when it is frozen). The full bundle stays local and is never passed to `generate`.
5. **Derive the TRAIN bundle.** The scratch script keeps a row only when its document's manifest split is TRAIN, the document is on no public benchmark list (D-35) and the row is not golden evidence. For stage 1 it also keeps only a seeded sample of TRAIN groups. **A2:** every kept row is TRAIN. **A3:** kept documents ∩ (DEV ∪ TEST ∪ public benchmark documents) is empty. The record gives kept and dropped counts by reason and the sha256 of the derived `chunks.jsonl`. **A4:** the full bundle is deleted and the record says so.
6. **Projection and pilot.** `generate --dry-run --config <scratch>`, then a pilot under its cap. **A5:** `generate-report.json` `chunks_total` equals the derived count; invalid batches over calls is at most the registered share.
7. **Generate** under the stage cap, then place a copy of the frozen legal golden file at `eval/golden/private/golden.jsonl` (git-ignored, `.gitignore:74`) so the overlap rule sees it, and run **filter** under its cap. Reading golden question text here is for removal of duplicates only; no result is read.
8. **Pair assertion.** A scratch script reads `queries.kept.jsonl` and `queries.test.kept.jsonl`. **A6:** every pair's document is TRAIN and every chunk id is in the derived bundle; no kept query overlaps a golden DEV or TEST question or a public benchmark query at Jaccard 0.8 (it reuses `rag_eval.finetune.decontam.GoldenIndex` by import). Counts go to the record.
9. **Vectors.** `npm run rag:finetune -- export-vectors --bundle <derived>` and `embed-queries --bundle <derived>`.
10. **Mine.** `mine --bundle <derived> --budget-usd <cap> --config <scratch>`. The false-negative audit must pass or the command exits 6. **A7:** every negative's chunk is in the derived bundle and its document is TRAIN.
11. **Kit.** `kit --bundle <derived> --out <kit dir> --config <scratch>`. **A8:** a scratch check of the kit files: all positives, negatives and dev corpus chunks are TRAIN; the kit manifest's hashes are recorded. No pipeline command that rewrites the bundle manifest runs after this step.
12. **Train** on the rented GPU from the repository's training image; one run, seed 42. Download the model directory; store it in the private bucket; delete the pod and its volume. Record hours and dollars.
13. **In-memory scoring.** Fine-tuned model, its frozen base (M5) and the reference on golden DEV and the public-dev parts. **A9:** the loader raises on a `split: test` item and on a public-test item; counts scored are recorded. Apply G-FT-5.
14. **Offline gate.** `evaluate --bundle <derived> --finetuned <model dir> --config <scratch>` on CPU. Record pass or fail. `card` only if step 15 is reached.
15. **Only if G-FT-5 says "worth a database profile" and the owner approves an endpoint:** a later plan does `card`, the endpoint, `ft-models register`, `ft-bind`, `ft-check`, re-embed, the real-item comparison and the existing activation gate. Nothing is activated in this phase's DEV waves (D-18).
16. **Retention.** The pairs and the kit are deleted or pruned at the end of the phase (`prune`, 30 days by default); a kit written outside the bundle root is deleted by hand (`docs/finetune-retention.md`).

## 10. Proposed registered rules for the fine-tune arm (text for `10-GATES.md`)

Common definitions as in `10-GATES.md` (paired bootstrap, 10,000 resamples, seed 20261128; "shown better", "shown worse", "no difference shown").

| Rule | Criterion |
|---|---|
| G-FT-1 inputs | Training pairs, hard negatives and the kit's dev corpus come only from TRAIN groups of the manifest. The scripts assert it per chunk and per pair (A1 to A8) and abort otherwise. No DEV or TEST group, no golden evidence document and no public benchmark document is in the bundle passed to `generate`. The record gives the counts kept and dropped by reason |
| G-FT-2 settings | The run uses the base models and the recipe of `eval/config/finetune.json` at the recorded commit. The scratch config differs only in the registered keys (`prices.*`, `generator_model`, `judge_model`); its diff and sha256 are in the record before the first paid call. No recipe value is changed after a result |
| G-FT-3 spend | Each step's dry-run projection is at most its cap before the paid run. The pipeline's own budget meter enforces the cap. Pilot: invalid batches at most 5% of calls, else stop and report. A step stopped by its budget is recorded "stopped (cap)" and the arm continues only with what the cap bought |
| G-FT-4 one run | One training run per base, seed 42. The checkpoint is chosen by the kit's dev pairs (inside TRAIN), never by a golden DEV result. A failed or diverged run is recorded as failed; no second seed is tried |
| G-FT-5 reading | On golden DEV items and, in a separate table, on each public-dev part: paired Recall@10, unit@10 and doc@1 differences of the fine-tuned model against (a) its frozen base under the same prompts and token limit and (b) arm 0, each with its interval and its reading. "Fine-tuning shown effective": shown better than the frozen base on Recall@10 or unit@10. "Worth a database profile" (the G4-3 wording): shown better than arm 0 on Recall@10 or unit@10, not shown worse on any slice with at least 30 items, and not shown worse than the best frozen candidate of G4-3 |
| G-FT-6 stage | The full run starts only if stage 1 is "shown effective" on golden DEV. Otherwise the arm ends with "no gain at stage 1" |
| G-FT-7 offline gate | The pipeline's own offline gate (`evaluate`) is recorded as passed or failed with its reasons. It selects nothing here, because its queries are synthetic. A failed gate blocks registration by the pipeline's own rule |
| G-FT-8 no circular reading | The fine-tuned model is not read on a probe whose queries were generated by the same model from the same documents (D-36). The pipeline's test queries are reported as the offline gate only |
| G-FT-9 second base | `BAAI/bge-m3` is fine-tuned on the same pairs only if the frozen `bge-m3` is shown better than the frozen default base on golden DEV Recall@10, and the GPU cap allows. Otherwise "not run" is recorded |
| G-FT-10 side arm (D-40) | The scratch fine-tune of an Italian legal encoder is read with the G-FT-5 table and labelled side arm. It never enters the legal configuration in this phase. If it is shown better than both the Phase 6.1 arm and arm 0, the record proposes a product plan |
| G-FT-11 no activation | No slot is bound, no vector is written to the database and no profile, binding or declaration is changed by the fine-tune arm in the DEV waves |

Expectation written in advance: with about 240 answerable DEV items, a difference under about 6 points of Recall@10 will read "no difference shown". That is a valid outcome and is not a reason for a second run.

## 11. Owner decisions these findings open

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | Models for query generation and judging, and the caps | (a) `claude-sonnet-5` for both: stage 1 cap $40, full $200; (b) `claude-sonnet-5` to generate and `claude-haiku-5-5` to judge: $20 and $90; (c) `claude-haiku-5-5` for both: $3 and $12 | (b). The trunk value `claude-sonnet-5-5` cannot work with the code as it is (section 5.5). Stage 1 first; the full run is a second approval |
| 2 | How to get past the two trunk blockers | (a) scratch config through `--config`, registered diff; (b) wait for a product fix of `eval/config/finetune.json` and `llm.py` | (a) now, and propose (b) as a normal product task outside this phase |
| 3 | GPU rental host and cap | RunPod Secure Cloud RTX 4090 at $0.89 per hour; Lambda A10 at $1.29 per hour; Modal L4 at $0.80 per hour with $30 free credit | RunPod Secure Cloud or Lambda, cap $25 for all GPU work of the phase. The owner creates the account; the plan pauses for that login |
| 4 | Consent scope for the legal eval tenant | `deployment` or `private` | `deployment`. A tenant-scope model serves only the eval organisation and could not serve the production organisation |
| 5 | Endpoint hosting, if a fine-tuned model is called worth a database profile | CPU always-on endpoint at about $50 to $100 per month plus one GPU hour for the re-embed; a scale-to-zero GPU service; a container next to the sidecar | Decide only after G-FT-5. No endpoint spend before that |
| 6 | The optional Italian legal encoder side arm (D-40) | run in the same GPU session (under $1); skip | Run. The licence covers it and the cost is small; it informs a possible product plan |
| 7 | `ReDiX/Legal-Embedding-ita-0.6B` as an evaluation-only reference | run on DEV with a leakage warning; do not use | Do not use (D-22: the licence does not cover serving, and its cover of a commercial operator's evaluation is unclear). Cite its card's own numbers as background only |
| 8 | Vendors allowed to receive customer questions on the live site | per row of section 7 | DeepInfra as is. Voyage after the opt-out. Cohere after training is switched off. OpenRouter with the account set to exclude providers that train. Anthropic direct is not needed by the live site in this slice |
| 9 | Real items for model gates (D-49) | the reviewer writes at least 30 real DEV items of the doc type for binding and activation evidence; or the evidence run is itself a registered scorecard arm | Planner and owner decide with the scorecard plan; see section 12 |

## 12. Open questions for the planner

1. **Evidence for a binding or an activation.** The gates accept only real items (section 4). D-49 says the machine-drafted golden v1 does not count. Which real items feed `run-binding-compare.mts --base-url` for `voyage-law-2`, and when?
2. **Sequence against the golden set.** The fine-tune arm does not need the golden set to build pairs, but G-FT-5 and assertion A6 do. It should run after plan 10-06's freeze and after plan 10-07's chunk export.
3. **Service key.** `export`, `export-vectors` and `embed-queries` need `SUPABASE_SERVICE_ROLE_KEY` and the project URL in the process environment. D-02 names the Management API route. The plan must say how the key reaches the session without being written to a file.
4. **Consent is a database write** in a phase that otherwise writes only through ingestion. It is not an activation, but D-18's spirit should be checked by the plan checker.
5. **CUDA 13.2 on the rented host.** A plan should check the driver and run `train`'s version check before any long step.

## 13. Generic capabilities to propose for Phase 9 (not built here)

No domain string is involved in any of these.

1. `export` accepts a document allow-list or deny-list (document ids or content hashes in a file), records its hash in the manifest, and `generate` refuses a chunk outside it. Or: `export` accepts an external split map, so a corpus manifest's split can drive the fine-tune split.
2. `filter` accepts `--golden <path>` like `export` does, so query-level decontamination can read a named golden file.
3. The cross-language share draws target languages from the deployment's supported languages, not from every complete language pack.
4. Query generation does not rely on a forced tool choice (strict tool with automatic choice, or structured output), and the provider is selectable; shipped prices are filled.
5. `generate` sizes a batch by expected output tokens as well as by input characters, or retries a truncated batch in halves.
6. `evaluate` takes a device and an external query file, so a checkpoint can be scored on a named item set by the pipeline itself.
7. A slot arm in `eval/harness/run-profile-compare.mts` for a real comparison of a bound slot.
8. Embedding profiles of other dimensions than 1024 for fine-tuned models (D-40's serving path).

## 14. Not verified

- Cohere rerank prices for `rerank-v5.0-pro` and `rerank-v5.0-fast`: aggregator pages only (V2). The vendor's pricing page shows no per-model rerank price in the text that could be read.
- Whether `rerank-3` and `rerank-3-lite` are trained for Italian: the vendor page states no language for them.
- `voyage-law-2` on Italian: no claim exists; only a measurement can answer.
- `text-embedding-3-small` maximum input (8,191 in the repository's catalog): the vendor pages read do not state it.
- `Qwen/Qwen3-Embedding-4B` hosted price; `rerank-2.5` price.
- The licence and training data of `Kleva-ai/ItaLegalEmb` and `ItaLegalEmb_v2` (gated cards) and the composition of `ReDiX/ReDiX-Training-Legal-Ita` (not public).
- `MuPLeR-retrieval`, named on the ReDiX card as an Italian legal retrieval set: not looked up; it belongs to the benchmark research.
- Every token ratio, cost range and training time marked **E**. The pilot and the dry runs replace them with measurements.
- That the forced tool choice fails for `claude-sonnet-5-5` in this exact pipeline: read in the vendor documentation and in the code, not run.
- That the training image runs on RunPod, Lambda or Modal hosts (driver support for CUDA 13.2), and that Text Embeddings Inference returns unprompted 1024-number vectors for a fine-tuned Qwen3 model with a 512-token cut.
- Whether OpenRouter's zero-retention routing covers embedding requests; the retention rows of OpenRouter's provider table for OpenAI, Azure and DeepInfra (the table did not load).
- Lambda and Modal data-handling terms; the server location of DeepInfra.
- Whether any code path checks a binding's declared languages (section 3).
- `jina-embeddings` licences (carried over from EMBEDDING-EVAL.md, not re-read).
