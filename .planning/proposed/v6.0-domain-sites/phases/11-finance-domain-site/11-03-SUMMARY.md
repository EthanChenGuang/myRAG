---
phase: 11-finance-domain-site
plan: 03
status: complete
requirements: [SITE-06]
---

# Plan 11-03 summary: first experiment (in memory)

The first comparison of retrievers on finance text in `zh`, `en` and `it` ran in memory against the registered rules (gate commit `5c3b07b0`). Record: `eval/reports/phase-11-live/exp1.md` (ends `exp1 recorded`); price file: `eval/reports/phase-11-live/prices-11-03.md`; script: `eval-finance/exp1.py` on `ops/orchestrator-briefs` (sha256 recorded). Total spend **$1.41** of the $3.00 cap `exp1`.

## Gates run

- Task 1 verify: PASS (`pushed`, decisions 4/exp1, `md-tables`, `sha`, gate commit, `egress` E-01..E-06 all allowed, `register --use eval M-01`, price line of the reference, `exp1-subset`, the subset counts at most 2,000, script hash, `on-branch`).
- Task 2 verify: PASS (`auto-step OS-03-1`, `anthropic-route`, `pushed` with `run-head.txt`, `exp1-cells`, `questions recorded`).
- Task 3 verify (final): PASS (`stop-answers`, `auto-step` OS-03-1..3, `anthropic-route`, `pushed` with both run heads, `spend --cap-id exp1`, `exp1-subset`, `exp1-cells`, `readings --rules g1`, parallel probe line, `database calls: none`, `project calls: none`, script hash, `on-branch`, `exp1 recorded`, no private file tracked, no product path or package file changed).
- No TypeScript was touched, so tsc and `typecheck:new` do not apply.

## Steps and spend

| step | estimate | actual | started |
|---|---|---|---|
| OS-03-1 provider check and 1,020 questions (`claude-haiku-5-5`, direct Anthropic API) | $0.83 | $0.40 | 2026-12-05T11:23 |
| OS-03-2 dense arms | $0.31 | $0.31 | 2026-12-05T11:35 |
| OS-03-3 rerank leg (Voyage `rerank-3`) | $0.71 | $0.71 | 2026-12-05T12:36 |

Spend per vendor row: E-06 Anthropic $0.40; E-02 OpenAI via OpenRouter $0.03; E-03 DeepInfra $0.05; E-04 Voyage $0.94; E-05 Cohere $0.00. No provider answered 402.

## Inputs

Subset: 71 TRAIN groups, 94 documents, 4,472 chunks (zh 643, en 1,975, it 1,854), 1.27 M `cl100k_base` tokens; 18 TRAIN groups outside it for the no-answer passages. Questions: 1,020 asked, 960 kept (dropped: cut 42, language 14, quote 4); every cell kept 88 to 99 answerable questions; no-answer kept zh 33, en 40, it 36. No `underpowered` or `not read` line.

## Headline: Recall@10 per pooled set (multilingual arms)

| arm | all | same | cross | q:zh | q:en | q:it |
|---|---|---|---|---|---|---|
| text-embedding-3-small | 0.901 | 0.948 | 0.877 | 0.943 | 0.898 | 0.862 |
| BAAI/bge-m3 | 0.933 | 0.969 | 0.915 | 0.943 | 0.922 | 0.935 |
| Qwen/Qwen3-Embedding-8B | 0.965 | 0.965 | 0.964 | 0.986 | 0.963 | 0.945 |
| Qwen/Qwen3-Embedding-4B | 0.960 | 0.979 | 0.950 | 0.964 | 0.959 | 0.956 |
| voyage-4-large | 0.999 | 1.000 | 0.998 | 1.000 | 0.997 | 1.000 |
| intfloat/multilingual-e5-large | 0.722 | 0.962 | 0.599 | 0.740 | 0.749 | 0.673 |
| bm25 | 0.441 | 0.983 | 0.163 | 0.402 | 0.431 | 0.491 |
| bm25-stem | 0.392 | 0.986 | 0.089 | 0.377 | 0.393 | 0.407 |
| rrf-bm25+text-embedding-3-small | 0.740 | 0.990 | 0.613 | 0.840 | 0.715 | 0.665 |
| rrf-bm25+BAAI/bge-m3 | 0.754 | 0.993 | 0.632 | 0.865 | 0.641 | 0.764 |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | 0.812 | 0.976 | 0.728 | 0.940 | 0.749 | 0.749 |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | 0.813 | 0.983 | 0.726 | 0.900 | 0.769 | 0.771 |
| rrf-bm25+voyage-4-large | 0.855 | 0.997 | 0.783 | 0.972 | 0.820 | 0.775 |
| rrf-bm25+intfloat/multilingual-e5-large | 0.537 | 0.983 | 0.309 | 0.566 | 0.468 | 0.582 |
| rerank-3 | 0.962 | 1.000 | 0.943 | 0.993 | 0.949 | 0.945 |

`voyage-finance-2` (read on `en->en` only): Recall@10 1.000 against the reference on English chunks, shown better. Voyage `rerank-3` on the top 50 of the RRF pool: shown better on `all`, `cross` and each question language, no difference shown on `same`; Recall@10 on `all` 0.962 against 0.740 for the pool order.

G1-5 and G1-6 lines (as `readings` printed them):

- `BAAI/bge-m3`, `Qwen/Qwen3-Embedding-8B`, `Qwen/Qwen3-Embedding-4B`, `voyage-4-large`: G1-5 even; G1-6 kept
- `voyage-finance-2`: G1-5 not applicable; G1-6 binding candidate
- `intfloat/multilingual-e5-large`: G1-5 uneven: zh, en, it; G1-6 dropped (shown worse on `all` and `cross`)

Parallel probe (derived, reported only, reference arm): `en->it` doc@1 0.378, doc@10 0.711, n 45; `it->en` doc@1 0.361, doc@10 0.667, n 36.

## Not run

- Cohere `rerank-v5.0-pro`: `not run (no price line)`. Cohere's pricing page shows no per-model rerank price on 2026-12-05.
- No other arm was left out. Every model row was admitted, every vendor row allowed and every host reached.

## Scratch packages

Scratch environment `$S/venv` (Python 3.13), installed with `uv` and `--exclude-newer 2026-11-20`: anthropic 2.12.0 (the version `eval/uv.lock` pins), numpy 2.5.5, tiktoken 0.14.0, snowballstemmer 3.1.1, sentence-transformers 6.3.0, transformers 5.23.0, tokenizers 0.23.3, huggingface-hub 2.4.0, safetensors 0.8.0, torch 2.15.0+cpu. Downloads from the Hugging Face Hub (row E-07): the `multilingual-e5-large` weights and the tokenizers of the paid models. No package file of the repository changed.

## Deviations

1. **Corpus restore:** only `carry/corpus-carry.tar.gz` was downloaded, and its hash was checked against `SHA256SUMS`. The originals and the split ESEF parts were not restored, because this plan reads only the Markdown files.
2. **Subset design:** the plan does not fix one point, so the script sets it before any call: one contiguous block of at most 100 chunks per document, with paired versions sharing the offset, and the newest version of each lineage only. This leaves 18 TRAIN groups outside the subset for the no-answer passages. Answerable passages were drawn from chunks with at least 60 body tokens.
3. **OS-03-2 run twice:** the first run was stopped by the session's 30-minute background limit during the free e5 encoding, after every paid arm had finished. The same command was run again under the same preflight, resuming from the saved vectors with no new paid call.
4. **OS-03-3 above the planning figure:** the estimate was $0.71, above the plan's $0.46 per reranker (Voyage bills query tokens times 50 documents plus the document tokens). It was under $3.00 and inside the cap, so it ran as an automatic step with its estimate committed first.
5. **One storage call pair to the finance project:** after the record was complete, the 11-03 verify inputs were uploaded to `eval-artifacts/exp1/11-03/2026-12-05/exp1-inputs-11-03.tar.gz` (2,776,670 bytes, sha256 `9b00a17f…42af5`, round-trip match), on the orchestrator's instruction, for plan 11-05's backup (rule G2-8). The record's lines `database calls: none` and `project calls: none` describe the experiment, and a section of the record lists the two storage calls.

## Hashes of the private verify inputs

| file | sha256 |
|---|---|
| exp1/subset.jsonl | 49c6c895ed594a4a7462d1f2cdb15735c1d9e31a1ec6f76cb2692fa58e95758a |
| exp1/questions.jsonl | 302b804ed29de5e7d088cd7af0b2d7b047195cf8e484d57465921760814a54ae |
| exp1/usage.jsonl | 93d78c227a67d8c379121ebaa0e56970dc22c01154deb50fcf948e4da4a31e4a |
| exp1/results.json | 03e1e6f77411913469110adbe667ab02bffb3abe650fdfd8b8ac64f1bac2a390 |
| exp1/run-head.txt | f1c19f09414a8f3ce52d64b7a227c19d5630c8f736f7b98ea4b122ca85d43e5f |
| exp1/run-head-arms.txt | 325a4549912477ecab097d34ae204801c9e0c3fa006f99c6bb256979d22f8f06 |
| exp1/run-head-rerank.txt | af091e606e20568901f6f0153378cc76c1b4c59abfbdbd9e170774e2586549cb |
| preflight/preflight-OS-03-1.txt | fedb1d779333612d642fb7b968b5eada70e73f7e7277df589ff1e2155e43ad38 |
| preflight/preflight-OS-03-2.txt | de4e01413451496f86d7bb88cd1a1de8013ac73836e147477c8f2180f9974ca4 |
| preflight/preflight-OS-03-3.txt | 7633feca592dd41d291b13d86427284c248f3468dc82fcdd6f7d912613b0363d |

## What the result cannot show

- The questions were written by a small model from one passage each, so they lean toward facts that can be read directly off one passage.
- The index is a 4,472-chunk subset, not the corpus.
- The no-answer questions are few per language and come from 18 groups only.
- e5 cuts its inputs at 512 tokens.
- The rerank readings cover the 50-chunk pool only.
- Near-ceiling scores (several arms above 0.95 Recall@10 on `all`) leave little room to separate the strong arms. Plan 11-07 on the full corpus and golden set carries the decision.

## Open owner items

- Cohere rerank: no price line can be read on Cohere's page, so plan 11-07 meets the same `not run (no price line)` unless the owner supplies a price source.
- For the orchestrator ledger: the two storage calls to the finance project listed under Deviations.
