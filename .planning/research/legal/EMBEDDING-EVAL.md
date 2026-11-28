# Legal embedding and retrieval evaluation design

**Status:** PROPOSED (planning branch `plan/legal-domain`)
**Date:** 2026-11-28. Prices and model facts were checked that day: **V** read on the vendor page, **V2** secondary source, **U** not verified.
**Scope:** Italian questions on Italian documents. No cross-lingual retrieval (owner decision 2026-11-26): `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`, translation switches off.
**Precedent:** the medical re-evaluation (`handoff/research/意大利语单语医疗RAG重新评估.md`) and its three experiments (ledger 2026-11-26 14:01Z, 17:08Z, 21:20Z).

## 1. What the medical experiments already tell us

They are a prior, not evidence for legal text:

- Dense models were close to each other and to BM25 (Recall@10 0.77 to 0.79 on 407 questions); only the three-way RRF fusion was significantly better than `text-embedding-3-small`.
- The reranker was the large effect: Recall@10 0.793 to 0.897 and false refusals at 5% false answers from 39.9% to 4.9% (Voyage `rerank-3`).
- RRF scores destroyed the refusal signal; the refusal floor must stay on the dense cosine or the rerank score.
- Qwen3-Embedding-8B failed the online latency budget on the hosts tried.

Legal text differs in three ways that could change the ranking: exact references ("article N of act X") favour lexical and identifier legs; near-identical versions of one article make version handling part of retrieval; and articles are short and formulaic, so chunk boundaries follow structure rather than length.

## 2. Arms

Each arm changes one thing against the arm before it. Dev questions only until the single final test run.

| Arm | What | Needs |
|---|---|---|
| 0 | Baseline: the repository as it is. `text-embedding-3-small` (1536), default `legal_clauses` chunker, v2 dense only, no reranker | trunk |
| 1 | Lexical alone: BM25 with Italian stemming (`RAG_LEXICAL_SEARCH`, `RAG_LEXICAL_STEM_IT`, `RAG_LEXICAL_SCORING=bm25`) | trunk; `rag:relex`, `rag:lexstats` |
| 2 | Frozen dense candidates, one at a time: (a) `text-embedding-3-small`, (b) `BAAI/bge-m3` 1024, (c) `voyage-law-2` 1024, (d) `voyage-4-large` 1024, (e) `Qwen/Qwen3-Embedding-8B` at 1024, (f) `dlicari/distil-ita-legal-bert` 768 (in-memory only, see section 4) | profiles on trunk for a to e; f has no profile |
| 3 | Best dense + BM25 fused by RRF; then + tenant identifier patterns (`RAG_IDENTIFIER_INDEX`, `RAG_IDENTIFIER_FILTER`) | trunk; tenant pattern file |
| 4 | Rerankers on the arm 3 pool: Voyage `rerank-3`, `rerank-3-lite`, Cohere, `local_bm25` | trunk |
| 5 | Structure configuration: tenant section rule set, attributes and attribute header, parent-child with article parents | trunk (Phase 3.3 switches); tenant files |
| 6 | Domain binding: `voyage-law-2` (or the arm 2 winner if it is a scoped profile) as an additive leg for the bound doc type, through the Phase 3.1.1 binding gate | trunk; real-item evidence |
| 7 | Capability arms A, B, C of GAP-ANALYSIS.md | proposed Phase 9 |
| 8 | Fine-tune (Phase 6.1 pipeline). v1: gated, only if arm 4 leaves Recall@50 high and answer accuracy low. v2: a planned arm on TRAIN groups only, see section 7 | consent, owner decision |

Candidate facts:

| Model | Price per 1 M tokens | Dims | Max input | Note |
|---|---|---|---|---|
| `text-embedding-3-small` | $0.02 **V** (OpenAI and OpenRouter pages, re-read 2026-11-28) | 1536 | 8,191 **U** | baseline; served through OpenRouter in this project |
| `BAAI/bge-m3` | $0.01 on DeepInfra **V** | 1024 | 8,192 | MIT; profile `bge-m3-1024` on trunk |
| `voyage-law-2` | $0.12 **V** | 1024 fixed | 16,000 | the vendor's post says it was "trained on an additional 1T high-quality legal tokens"; its eight test sets are English (contracts, bills, court cases, Indian Supreme Court cases), Chinese and German **V**; no Italian claim on any vendor page **V**; the repository's language declaration lists `en`, `zh` only |
| `voyage-4-large` | $0.12 **V** | 1024 default | 32,000 | general model; Voyage states its general models now beat `voyage-law-2` on law for the previous generation **V** (chart, no number); one third-party test has `voyage-law-2` ahead **V2**; `voyage-law-2` is still listed with the current models **V** |
| `Qwen/Qwen3-Embedding-8B` | $0.01 on DeepInfra **V** | up to 4096 | 32,000 | Apache-2.0 **V**; latency failed the medical online budget |
| `Qwen/Qwen3-Embedding-0.6B` | $0.01 on DeepInfra **V**; $0 run locally | 1024 | 32,000 (512 as trained by Phase 6.1) | Apache-2.0 **V**; the default fine-tune base of `eval/config/finetune.json`; no profile on trunk; added in v2 as the frozen reference of the fine-tune arm |
| `dlicari/distil-ita-legal-bert` | open weights | 768 | 512 | sentence-transformers model distilled from Italian-Legal-BERT, AFL-3.0, small and little used **V**; not the only Italian legal sentence encoder (corrected 2026-11-28, see MODELS.md section 2.1), but the only one whose licence was read and covers serving |
| `ReDiX/Legal-Embedding-ita-0.6B` | open weights | 1024 | 1,024 | fine-tune of Qwen3-Embedding-0.6B on Italian legal triples; CC BY-NC 4.0 and "research purposes" only **V**. Not an arm (D-22); see MODELS.md |
| Isaacus `kanon-2-embedder` | $0.35 **V2** | 1792 default (1024, 768, 512, 256 offered) **V** | 16,384 **V** | legal model, leads an English-language benchmark; language support not stated **V**. Not an arm; listed for the owner (decision 8) |

Not arms: `Italian-Legal-BERT`, `legal-italian-roberta` and `Italian-ModernBERT` are fill-mask models (the medical report measured such models at 0.05 to 0.13 on retrieval without fine-tuning); `jina-embeddings-v3/v4` are non-commercial licences.

## 3. Metrics

Retrieval (per question, then mean with a paired bootstrap 95% interval, 10,000 resamples, against the arm before):

- **doc@1, doc@10**: the gold document group is at rank 1, in the top 10.
- **unit@10**: a chunk of the gold article is in the top 10 (the medical "section hit").
- **Recall@10, Recall@50** on gold chunks; **MRR**; **nDCG@10**.
- **version@1** (items tagged `point_in_time` or `stale_version` only): the top chunk of the gold article is the version the question asks for.
- **ref_exact@1** (items tagged `norm_reference`): the cited unit is at rank 1.

Refusal (no-answer items against answerable ones): AUROC of the top score; false-refusal rate at a false-answer rate of 5% or less.

End to end (harness runs on the legal site, arms 0, 4, 5 and later): answer correctness and citation validity from the existing eval metrics, strict-mode false-answer and false-refusal rates against `eval/config/quality-gates.json` in report mode.

Cost and latency per arm: embedding dollars, query p50 and p95 against `eval/config/latency-budgets.json` (search stage 400 ms chat).

Slices, reported for every metric: tier (A, A-hist, B, C, D), question type (GOLDEN-SET.md), act type.

## 4. First experiment: in memory, no database, under $1

Mirrors medical exp1, with the lessons from it (it cost $2.58 against a $1 target because question generation was not capped, and 81 questions gave no significant difference).

- **Corpus subset:** a seeded sample of TRAIN-split groups: all of the Constitution and one code, 40 Tier B acts, 10 Tier C acts, 40 Tier D decisions, capped at 6,000 chunks (about 2.1 M tokens), cut by a plain article splitter in the script.
- **Questions:** 150 Italian dev questions from the TRAIN split only, generated once by a small model with a hard token budget ($0.20), 30 of them no-answer (asked about TRAIN groups that are outside the subset), and at least 30 that cite a norm. A 30-item spot check by the orchestrator before the run; items that fail are dropped, not fixed.
- **Arms:** BM25 with Italian stemming (in-process), `text-embedding-3-small`, `bge-m3`, `voyage-law-2`, `voyage-4-large`, `Qwen3-Embedding-8B@1024`, and `distil-ita-legal-bert` on CPU; RRF of BM25 with each dense arm.
- **Cost:** 2.1 M tokens × ($0.02 + $0.01 + $0.12 + $0.12 + $0.01) = $0.59, plus $0.20 for questions: **$0.79 expected, hard cap $1.00** enforced by the script (it counts tokens before each call and refuses the call that would cross the cap). Voyage's free allowance (50 M tokens for `voyage-law-2`, 200 M for `voyage-4-large`, **V**) likely makes the Voyage part free on a new key.
- **Output:** `RESULTS.md` with doc@1, doc@10, unit@10, Recall@10, Recall@50, AUROC per arm, paired intervals against `text-embedding-3-small`; raw files in the scratchpad and the private bucket. No database write, no repository file with text.
- **Pre-registered reading (written before the run, plan 10-03):** an arm "wins" only when the lower bound of its paired Recall@10 difference against `text-embedding-3-small` is above zero; with 120 answerable questions a difference under about 8 points will not be significant, and the result then reads "no difference shown", which is a valid outcome. `distil-ita-legal-bert` gets a profile and an index only if it wins by this rule; otherwise it is dropped. `voyage-law-2` goes on to arm 6 whatever exp1 shows, because the binding gate, not exp1, decides a binding.

## 5. Second and third experiments (after the golden set is frozen)

- **exp2:** arm 2 on the full corpus index and golden v1 (480 answerable items, half of them DEV), in memory from exported chunk text, cap $3. Reading rule as above, on the DEV half of the golden set; the TEST half is read once, in the final regression.
- **exp3:** arm 4 rerankers on the RRF pools at K = 25 and 50, cap $10.
- Then the harness runs on the legal site for arms 0, 4 and 5, and the binding comparison (`eval/harness/run-binding-compare.mts`) for arm 6, whose evidence is the only thing the binding gate accepts (at least 30 real items of the doc type; fixture evidence is refused).

## 6. Decisions that stay with the gates already in the repository

- A global embedding profile is activated only through `npm run rag:embedding` and the EMB-05 gate; a binding only through the Phase 3.1.1 gate; a default only through `rag_eval.regression` and the owner's record.
- Adding `it` to a model's language declaration is a configuration change made by a normal plan when the comparison supports it.
- The refusal floor stays on dense cosine or rerank score; RRF scores are never a refusal signal.
- Nothing in this design changes a default in the repository. The legal site's settings are environment values of that deployment.

## 7. v2 changes (2026-11-28)

After the owner approved the domain briefs (10-CONTEXT D-22 to D-51). Details, sources and the code reading are in `MODELS.md`.

What changed:

- **Fine-tuning is a planned arm, not a gated one.** Arm 8 of section 2 no longer waits for "Recall@50 high and answer accuracy low". It runs on TRAIN-split document groups only (D-39), in stages, and is first scored in memory.
- **Public probes are scored next to golden DEV.** Every frozen and fine-tuned dense arm is also read on the public-dev parts of the admitted public sets (D-32 to D-34), in a separate table. Public-test parts are read only by the scorecard.
- **A frozen `Qwen/Qwen3-Embedding-0.6B` arm is added.** It is the base the Phase 6.1 pipeline fine-tunes, so it is the fair reference of the fine-tune arm (same prompts, 512 tokens).
- **Facts corrected in section 2:** the `voyage-law-2` training and test description now comes from the vendor's own post; `distil-ita-legal-bert` is not the only Italian legal sentence encoder; Isaacus dimensions and context were read on the vendor page.
- **Reranker names confirmed:** Voyage `rerank-3` ($0.05 per 1 M tokens) and `rerank-3-lite` ($0.02) **V**. The Cohere arm is `rerank-v5.0-pro`, the model trunk calls for the quality tier; its price is **V2** only.
- **Voyage free tokens:** the allowance stands **V**, but the terms say opting out of training use needs a payment method and may void free tokens. The $0.59 estimate of section 4 already assumes paid prices.

Revised model arms (the non-model arms 1, 3, 5 and 7 of section 2 are unchanged):

| Arm | What | Frozen or fine-tuned | Scored on | Needs |
|---|---|---|---|---|
| 0 | `text-embedding-3-small` (reference of the DEV experiments) | frozen | golden DEV; public-dev | trunk |
| 2a to 2e | `BAAI/bge-m3`, `voyage-law-2`, `voyage-4-large`, `Qwen/Qwen3-Embedding-8B` at 1024, `dlicari/distil-ita-legal-bert` | frozen | golden DEV; public-dev | profiles on trunk except the last |
| 2f (new) | `Qwen/Qwen3-Embedding-0.6B`, local weights, 512 tokens | frozen | golden DEV; public-dev | scratch environment; no profile on trunk |
| 4 | Rerankers: Voyage `rerank-3`, `rerank-3-lite`, Cohere `rerank-v5.0-pro`, `local_bm25` | frozen | golden DEV on the fusion pool | trunk |
| 6 | Domain binding: `voyage-law-2` as an additive leg | frozen | real items only (binding gate, at least 30) | binding gate; real items (D-49) |
| 8 (now planned) | Phase 6.1 fine-tune of the default base on TRAIN pairs; optional second base `BAAI/bge-m3` | fine-tuned | golden DEV and public-dev in memory first; a slot and the database only if the registered rule says so | consent, a scratch config, Anthropic key, a rented GPU; owner-approved caps |
| 8s (optional) | Scratch fine-tune of `dlicari/Italian-Legal-BERT` (D-40) | fine-tuned, side arm | golden DEV and public-dev in memory only | owner approval; cannot use a slot (768 dimensions) |

Two findings a plan must carry (MODELS.md section 5): the Phase 6.1 `export` has no document filter, so D-39 needs a derived TRAIN-only bundle written before `generate`; and `eval/config/finetune.json` on trunk cannot start a real run (null prices, and a generator model that rejects the forced tool choice the code sends), so the arm needs a scratch config passed with `--config` and registered first.
