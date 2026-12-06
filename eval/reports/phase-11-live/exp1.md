# Plan 11-03: first experiment (in memory)

The record of the first comparison of retrievers on finance text in `zh`, `en` and `it` (rules G1-1 to G1-9, G5-14, V-4 to V-8, V-11, V-12, V-16). It holds counts, hashes, metric tables, spend and readings only: no corpus, question, answer or quote text. The subset, the questions, the vectors and the raw results stay under `eval/golden/private/finance/exp1/` (git-ignored). This plan opens no database connection and makes no call to the finance project or its deployment, so it writes no operations line (rule V-9).

gate commit: 5c3b07b0c12ebbbc697166ddd1120d85ba95ca2f
registered before run

## Decisions (rule V-12)

decision 4 (exp1): approved (read from the README by value: `K decisions 4/exp1=approved`)

## Corpus (rule G5-13)

Restored from the private copy `eval-artifacts/finance-corpus/2026-12-05/` (object `carry/corpus-carry.tar.gz`, sha256 12ba5ccd27bbac3a1c483dff164683c3368117885d247be70681a4833d338b40, equal to its `SHA256SUMS` line) into `eval/golden/private/finance/corpus/`. The originals under `src/` were not restored: this plan reads the Markdown files only. `K md-tables` passed (212 files, 5,976 tables, 0 without a header row) and `K sha` on `manifest.csv` matches `manifest sha256` of `corpus.md`.

## Egress (rule V-11)

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed
egress E-05: allowed
egress E-06: allowed

## Model rows (rule G5-2)

Rows M-01, M-02, M-04, M-05, M-06, M-07, M-08, M-09 and M-12 of `resources.md` read `admitted` for `eval` (`K register --use eval`). No arm is left out by its verdict.

## Prices (rules V-5, G1-8)

The price file is `prices-11-03.md`. Cohere's own price page shows no per-model price for `rerank-v5.0-pro` on 2026-12-05, so that reranker has no price line.

rerank-v5.0-pro: not run (no price line)

## Script

exp1.py sha256: 63f51932c835cb6755698d439e27df5d53b3960165f3aef102606748f05ae4c2

The script is published as `eval-finance/exp1.py` on `ops/orchestrator-briefs`. Settings fixed in it before any call: seed 20261128; chunks of at most 400 `cl100k_base` tokens cut at headings (heading path at the head of the chunk; a table cut between rows with its header row at the head of each piece); one contiguous block of at most 100 chunks per document at a seeded offset (paired official versions share the offset); the newest version of each lineage only; groups drawn in a stratified order (languages of the group and its most frequent document kind) and added while every passage language stays at or below 2,000 chunks; the groups left out are the pool of the no-answer passages.

## Subset (rule G5-14)

subset groups: 71
subset chunks zh: 643
subset chunks en: 1975
subset chunks it: 1854
subset documents: 94
subset tokens (cl100k_base): 1273989
subset groups outside (no-answer pool): 18

subset recorded

## Questions (step OS-03-1, rules G1-1, V-16)

anthropic route (OS-03-1): direct API, claude-haiku-5-5
step OS-03-1 started by the session: 2026-12-05T11:23
actual OS-03-1: $0.40

Provider check (`providers.json`): model, row, answered, dimensions.

| model | row | answered | dimensions |
|---|---|---|---|
| claude-haiku-5-5 | E-06 | yes | n/a |
| openai/text-embedding-3-small | E-02 | yes | 1536 |
| BAAI/bge-m3 | E-03 | yes | 1024 |
| Qwen/Qwen3-Embedding-8B | E-03 | yes | 1024 |
| Qwen/Qwen3-Embedding-4B | E-03 | yes | 1024 |
| voyage-4-large | E-04 | yes | 1024 |
| voyage-finance-2 | E-04 | yes | 1024 |
| rerank-3 | E-04 | yes | n/a |

questions asked: 1020
cell zh->zh: asked 100, kept 99
cell en->en: asked 100, kept 98
cell it->it: asked 100, kept 91
cell zh->en: asked 100, kept 94
cell zh->it: asked 100, kept 88
cell en->zh: asked 100, kept 99
cell en->it: asked 100, kept 98
cell it->zh: asked 100, kept 88
cell it->en: asked 100, kept 96
no-answer zh: asked 40, kept 33
no-answer en: asked 40, kept 40
no-answer it: asked 40, kept 36
questions dropped by reason: cut 42, language 14, quote 4, refusal 0, format 0

No cell is below its floor (50 kept answerable, 25 kept no-answer), so no `underpowered` or `not read` line stands.

questions recorded

## Dense, lexical and fusion arms (step OS-03-2, rules G1-2, G1-4, G1-7)

step OS-03-2 started by the session: 2026-12-05T11:35
actual OS-03-2: $0.31

The first run of the step's command was stopped by the session's 30-minute background limit after every paid arm had finished, while the in-memory `intfloat/multilingual-e5-large` encoding was at 1,792 of 4,472 chunks; the same command was run again under the same preflight and resumed from the saved vector files with no new paid call (usage lines unchanged at 2,407). `intfloat/multilingual-e5-large` ran on CPU; inputs beyond its 512 tokens are cut, a limit of that arm.

## Rerank leg (step OS-03-3, rule G1-8)

step OS-03-3 started by the session: 2026-12-05T12:36
actual OS-03-3: $0.71

Voyage `rerank-3` reranked the top 50 of the RRF of BM25 and the reference for each of the 851 kept answerable questions; its paired differences are against the pool order. Cohere `rerank-v5.0-pro` reads `not run (no price line)`.

## Spend (rules V-5, G1-2)

total spend: $1.41
spend E-06 Anthropic: $0.40
spend E-02 OpenAI (via OpenRouter, row E-01): $0.03
spend E-03 DeepInfra: $0.05
spend E-04 Voyage: $0.94
spend E-05 Cohere: $0.00

## Readings (rules G1-4 to G1-8; the lines printed by `K readings --rules g1`, copied unchanged)

G1-4 text-embedding-3-small: reference
G1-4 BAAI/bge-m3 all: shown better
G1-4 BAAI/bge-m3 same: no difference shown
G1-4 BAAI/bge-m3 cross: shown better
G1-4 BAAI/bge-m3 q:zh: no difference shown
G1-4 BAAI/bge-m3 q:en: no difference shown
G1-4 BAAI/bge-m3 q:it: shown better
G1-5 BAAI/bge-m3: even
G1-6 BAAI/bge-m3: kept
G1-4 Qwen/Qwen3-Embedding-8B all: shown better
G1-4 Qwen/Qwen3-Embedding-8B same: no difference shown
G1-4 Qwen/Qwen3-Embedding-8B cross: shown better
G1-4 Qwen/Qwen3-Embedding-8B q:zh: shown better
G1-4 Qwen/Qwen3-Embedding-8B q:en: shown better
G1-4 Qwen/Qwen3-Embedding-8B q:it: shown better
G1-5 Qwen/Qwen3-Embedding-8B: even
G1-6 Qwen/Qwen3-Embedding-8B: kept
G1-4 Qwen/Qwen3-Embedding-4B all: shown better
G1-4 Qwen/Qwen3-Embedding-4B same: shown better
G1-4 Qwen/Qwen3-Embedding-4B cross: shown better
G1-4 Qwen/Qwen3-Embedding-4B q:zh: no difference shown
G1-4 Qwen/Qwen3-Embedding-4B q:en: shown better
G1-4 Qwen/Qwen3-Embedding-4B q:it: shown better
G1-5 Qwen/Qwen3-Embedding-4B: even
G1-6 Qwen/Qwen3-Embedding-4B: kept
G1-4 voyage-4-large all: shown better
G1-4 voyage-4-large same: shown better
G1-4 voyage-4-large cross: shown better
G1-4 voyage-4-large q:zh: shown better
G1-4 voyage-4-large q:en: shown better
G1-4 voyage-4-large q:it: shown better
G1-5 voyage-4-large: even
G1-6 voyage-4-large: kept
G1-4 voyage-finance-2 all: not applicable
G1-4 voyage-finance-2 same: not applicable
G1-4 voyage-finance-2 cross: not applicable
G1-4 voyage-finance-2 q:zh: not applicable
G1-4 voyage-finance-2 q:en: not applicable
G1-4 voyage-finance-2 q:it: not applicable
G1-4 voyage-finance-2 en->en: shown better
G1-5 voyage-finance-2: not applicable
G1-6 voyage-finance-2: binding candidate
G1-4 intfloat/multilingual-e5-large all: shown worse
G1-4 intfloat/multilingual-e5-large same: no difference shown
G1-4 intfloat/multilingual-e5-large cross: shown worse
G1-4 intfloat/multilingual-e5-large q:zh: shown worse
G1-4 intfloat/multilingual-e5-large q:en: shown worse
G1-4 intfloat/multilingual-e5-large q:it: shown worse
G1-5 intfloat/multilingual-e5-large: uneven: zh, en, it
G1-6 intfloat/multilingual-e5-large: dropped
G1-7 bm25 all: shown worse
G1-7 bm25 same: shown better
G1-7 bm25 cross: shown worse
G1-7 bm25 q:zh: shown worse
G1-7 bm25 q:en: shown worse
G1-7 bm25 q:it: shown worse
G1-7 bm25-stem all: shown worse
G1-7 bm25-stem same: shown better
G1-7 bm25-stem cross: shown worse
G1-7 bm25-stem q:zh: shown worse
G1-7 bm25-stem q:en: shown worse
G1-7 bm25-stem q:it: shown worse
G1-7 rrf-bm25+text-embedding-3-small all: shown worse
G1-7 rrf-bm25+text-embedding-3-small same: shown better
G1-7 rrf-bm25+text-embedding-3-small cross: shown worse
G1-7 rrf-bm25+text-embedding-3-small q:zh: shown worse
G1-7 rrf-bm25+text-embedding-3-small q:en: shown worse
G1-7 rrf-bm25+text-embedding-3-small q:it: shown worse
G1-7 rrf-bm25+BAAI/bge-m3 all: shown worse
G1-7 rrf-bm25+BAAI/bge-m3 same: shown better
G1-7 rrf-bm25+BAAI/bge-m3 cross: shown worse
G1-7 rrf-bm25+BAAI/bge-m3 q:zh: shown worse
G1-7 rrf-bm25+BAAI/bge-m3 q:en: shown worse
G1-7 rrf-bm25+BAAI/bge-m3 q:it: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-8B all: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-8B same: shown better
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-8B cross: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-8B q:zh: no difference shown
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-8B q:en: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-8B q:it: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-4B all: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-4B same: shown better
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-4B cross: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-4B q:zh: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-4B q:en: shown worse
G1-7 rrf-bm25+Qwen/Qwen3-Embedding-4B q:it: shown worse
G1-7 rrf-bm25+voyage-4-large all: shown worse
G1-7 rrf-bm25+voyage-4-large same: shown better
G1-7 rrf-bm25+voyage-4-large cross: shown worse
G1-7 rrf-bm25+voyage-4-large q:zh: no difference shown
G1-7 rrf-bm25+voyage-4-large q:en: shown worse
G1-7 rrf-bm25+voyage-4-large q:it: shown worse
G1-7 rrf-bm25+voyage-finance-2 all: not applicable
G1-7 rrf-bm25+voyage-finance-2 same: not applicable
G1-7 rrf-bm25+voyage-finance-2 cross: not applicable
G1-7 rrf-bm25+voyage-finance-2 q:zh: not applicable
G1-7 rrf-bm25+voyage-finance-2 q:en: not applicable
G1-7 rrf-bm25+voyage-finance-2 q:it: not applicable
G1-7 rrf-bm25+voyage-finance-2 en->en: shown better
G1-7 rrf-bm25+intfloat/multilingual-e5-large all: shown worse
G1-7 rrf-bm25+intfloat/multilingual-e5-large same: shown better
G1-7 rrf-bm25+intfloat/multilingual-e5-large cross: shown worse
G1-7 rrf-bm25+intfloat/multilingual-e5-large q:zh: shown worse
G1-7 rrf-bm25+intfloat/multilingual-e5-large q:en: shown worse
G1-7 rrf-bm25+intfloat/multilingual-e5-large q:it: shown worse
G1-8 rerank-3 all: shown better
G1-8 rerank-3 same: no difference shown
G1-8 rerank-3 cross: shown better
G1-8 rerank-3 q:zh: shown better
G1-8 rerank-3 q:en: shown better
G1-8 rerank-3 q:it: shown better
G1-8 rerank-v5.0-pro: not run (no price line)

## Metric tables (from `results.json`; numbers only)

Pooled sets: per arm and set, Recall@10 / doc@1 / doc@10 / Recall@50, and the paired Recall@10 difference against the reference (rerank arms: against the pool order) with its 95% interval.

| arm | set | n | Recall@10 | doc@1 | doc@10 | Recall@50 | ΔRecall@10 [95% interval] | Δdoc@1 [95% interval] |
|---|---|---|---|---|---|---|---|---|
| text-embedding-3-small | all | 851 | 0.901 | 0.767 | 0.959 | 0.984 | reference | reference |
| text-embedding-3-small | same | 288 | 0.948 | 0.913 | 0.997 | 0.997 | reference | reference |
| text-embedding-3-small | cross | 563 | 0.877 | 0.693 | 0.940 | 0.977 | reference | reference |
| text-embedding-3-small | q:zh | 281 | 0.943 | 0.804 | 0.989 | 0.996 | reference | reference |
| text-embedding-3-small | q:en | 295 | 0.898 | 0.780 | 0.946 | 0.983 | reference | reference |
| text-embedding-3-small | q:it | 275 | 0.862 | 0.716 | 0.942 | 0.971 | reference | reference |
| BAAI/bge-m3 | all | 851 | 0.933 | 0.805 | 0.989 | 0.994 | +0.032 [+0.011, +0.054] | +0.038 [+0.008, +0.067] |
| BAAI/bge-m3 | same | 288 | 0.969 | 0.924 | 1.000 | 1.000 | +0.021 [-0.010, +0.052] | +0.010 [-0.021, +0.042] |
| BAAI/bge-m3 | cross | 563 | 0.915 | 0.744 | 0.984 | 0.991 | +0.037 [+0.009, +0.066] | +0.052 [+0.011, +0.092] |
| BAAI/bge-m3 | q:zh | 281 | 0.943 | 0.822 | 0.996 | 0.989 | +0.000 [-0.036, +0.036] | +0.018 [-0.036, +0.071] |
| BAAI/bge-m3 | q:en | 295 | 0.922 | 0.766 | 0.980 | 0.993 | +0.024 [-0.014, +0.061] | -0.014 [-0.058, +0.031] |
| BAAI/bge-m3 | q:it | 275 | 0.935 | 0.829 | 0.993 | 1.000 | +0.073 [+0.033, +0.116] | +0.113 [+0.058, +0.167] |
| Qwen/Qwen3-Embedding-8B | all | 851 | 0.965 | 0.845 | 0.999 | 0.998 | +0.063 [+0.045, +0.083] | +0.078 [+0.048, +0.107] |
| Qwen/Qwen3-Embedding-8B | same | 288 | 0.965 | 0.934 | 1.000 | 0.997 | +0.017 [-0.010, +0.045] | +0.021 [-0.014, +0.056] |
| Qwen/Qwen3-Embedding-8B | cross | 563 | 0.964 | 0.799 | 0.998 | 0.998 | +0.087 [+0.062, +0.114] | +0.107 [+0.067, +0.146] |
| Qwen/Qwen3-Embedding-8B | q:zh | 281 | 0.986 | 0.875 | 1.000 | 1.000 | +0.043 [+0.021, +0.068] | +0.071 [+0.021, +0.125] |
| Qwen/Qwen3-Embedding-8B | q:en | 295 | 0.963 | 0.827 | 0.997 | 0.997 | +0.064 [+0.031, +0.102] | +0.047 [+0.003, +0.095] |
| Qwen/Qwen3-Embedding-8B | q:it | 275 | 0.945 | 0.833 | 1.000 | 0.996 | +0.084 [+0.044, +0.124] | +0.116 [+0.065, +0.167] |
| Qwen/Qwen3-Embedding-4B | all | 851 | 0.960 | 0.855 | 0.995 | 0.991 | +0.059 [+0.040, +0.079] | +0.088 [+0.061, +0.115] |
| Qwen/Qwen3-Embedding-4B | same | 288 | 0.979 | 0.955 | 1.000 | 0.997 | +0.031 [+0.007, +0.059] | +0.042 [+0.007, +0.076] |
| Qwen/Qwen3-Embedding-4B | cross | 563 | 0.950 | 0.805 | 0.993 | 0.988 | +0.073 [+0.046, +0.099] | +0.112 [+0.076, +0.147] |
| Qwen/Qwen3-Embedding-4B | q:zh | 281 | 0.964 | 0.890 | 0.996 | 0.989 | +0.021 [-0.007, +0.053] | +0.085 [+0.039, +0.135] |
| Qwen/Qwen3-Embedding-4B | q:en | 295 | 0.959 | 0.837 | 0.990 | 0.990 | +0.061 [+0.031, +0.095] | +0.058 [+0.014, +0.102] |
| Qwen/Qwen3-Embedding-4B | q:it | 275 | 0.956 | 0.840 | 1.000 | 0.993 | +0.095 [+0.055, +0.135] | +0.124 [+0.076, +0.171] |
| voyage-4-large | all | 851 | 0.999 | 0.895 | 1.000 | 1.000 | +0.098 [+0.079, +0.118] | +0.128 [+0.100, +0.156] |
| voyage-4-large | same | 288 | 1.000 | 0.965 | 1.000 | 1.000 | +0.052 [+0.028, +0.080] | +0.052 [+0.021, +0.087] |
| voyage-4-large | cross | 563 | 0.998 | 0.860 | 1.000 | 1.000 | +0.121 [+0.094, +0.147] | +0.167 [+0.130, +0.204] |
| voyage-4-large | q:zh | 281 | 1.000 | 0.900 | 1.000 | 1.000 | +0.057 [+0.032, +0.085] | +0.096 [+0.050, +0.146] |
| voyage-4-large | q:en | 295 | 0.997 | 0.864 | 1.000 | 1.000 | +0.098 [+0.064, +0.132] | +0.085 [+0.044, +0.129] |
| voyage-4-large | q:it | 275 | 1.000 | 0.924 | 1.000 | 1.000 | +0.138 [+0.098, +0.182] | +0.207 [+0.156, +0.258] |
| voyage-finance-2 | en->en | 98 | 1.000 | 0.959 | 1.000 | 1.000 | +0.061 [+0.020, +0.112] | +0.031 [-0.010, +0.082] |
| intfloat/multilingual-e5-large | all | 851 | 0.722 | 0.583 | 0.776 | 0.841 | -0.180 [-0.210, -0.149] | -0.184 [-0.219, -0.152] |
| intfloat/multilingual-e5-large | same | 288 | 0.962 | 0.931 | 1.000 | 0.993 | +0.014 [-0.014, +0.042] | +0.017 [-0.017, +0.052] |
| intfloat/multilingual-e5-large | cross | 563 | 0.599 | 0.405 | 0.661 | 0.764 | -0.279 [-0.320, -0.238] | -0.288 [-0.332, -0.243] |
| intfloat/multilingual-e5-large | q:zh | 281 | 0.740 | 0.580 | 0.794 | 0.847 | -0.203 [-0.256, -0.149] | -0.224 [-0.285, -0.164] |
| intfloat/multilingual-e5-large | q:en | 295 | 0.749 | 0.559 | 0.803 | 0.881 | -0.149 [-0.200, -0.102] | -0.220 [-0.281, -0.163] |
| intfloat/multilingual-e5-large | q:it | 275 | 0.673 | 0.611 | 0.727 | 0.793 | -0.189 [-0.247, -0.135] | -0.105 [-0.156, -0.055] |
| bm25 | all | 851 | 0.441 | 0.400 | 0.475 | 0.510 | -0.461 [-0.497, -0.423] | -0.368 [-0.404, -0.331] |
| bm25 | same | 288 | 0.983 | 0.948 | 1.000 | 0.997 | +0.035 [+0.007, +0.062] | +0.035 [+0.000, +0.069] |
| bm25 | cross | 563 | 0.163 | 0.119 | 0.206 | 0.261 | -0.714 [-0.753, -0.677] | -0.574 [-0.616, -0.531] |
| bm25 | q:zh | 281 | 0.402 | 0.377 | 0.427 | 0.495 | -0.541 [-0.601, -0.480] | -0.427 [-0.495, -0.356] |
| bm25 | q:en | 295 | 0.431 | 0.369 | 0.454 | 0.464 | -0.468 [-0.529, -0.407] | -0.410 [-0.471, -0.349] |
| bm25 | q:it | 275 | 0.491 | 0.455 | 0.545 | 0.575 | -0.371 [-0.433, -0.305] | -0.262 [-0.320, -0.207] |
| bm25-stem | all | 851 | 0.392 | 0.369 | 0.414 | 0.455 | -0.509 [-0.544, -0.472] | -0.398 [-0.435, -0.362] |
| bm25-stem | same | 288 | 0.986 | 0.951 | 1.000 | 0.997 | +0.038 [+0.014, +0.066] | +0.038 [+0.003, +0.073] |
| bm25-stem | cross | 563 | 0.089 | 0.071 | 0.114 | 0.178 | -0.789 [-0.822, -0.755] | -0.622 [-0.663, -0.581] |
| bm25-stem | q:zh | 281 | 0.377 | 0.374 | 0.399 | 0.463 | -0.566 [-0.626, -0.505] | -0.431 [-0.498, -0.359] |
| bm25-stem | q:en | 295 | 0.393 | 0.346 | 0.414 | 0.434 | -0.505 [-0.566, -0.444] | -0.434 [-0.495, -0.373] |
| bm25-stem | q:it | 275 | 0.407 | 0.389 | 0.429 | 0.469 | -0.455 [-0.516, -0.393] | -0.327 [-0.385, -0.269] |
| rrf-bm25+text-embedding-3-small | all | 851 | 0.740 | 0.530 | 0.813 | 0.962 | -0.161 [-0.189, -0.132] | -0.237 [-0.270, -0.204] |
| rrf-bm25+text-embedding-3-small | same | 288 | 0.990 | 0.941 | 1.000 | 1.000 | +0.042 [+0.021, +0.066] | +0.028 [+0.007, +0.052] |
| rrf-bm25+text-embedding-3-small | cross | 563 | 0.613 | 0.320 | 0.718 | 0.943 | -0.265 [-0.304, -0.226] | -0.373 [-0.417, -0.329] |
| rrf-bm25+text-embedding-3-small | q:zh | 281 | 0.840 | 0.630 | 0.911 | 0.993 | -0.103 [-0.146, -0.060] | -0.174 [-0.231, -0.117] |
| rrf-bm25+text-embedding-3-small | q:en | 295 | 0.715 | 0.441 | 0.797 | 0.949 | -0.183 [-0.231, -0.136] | -0.339 [-0.397, -0.281] |
| rrf-bm25+text-embedding-3-small | q:it | 275 | 0.665 | 0.524 | 0.731 | 0.945 | -0.196 [-0.255, -0.138] | -0.193 [-0.247, -0.138] |
| rrf-bm25+BAAI/bge-m3 | all | 851 | 0.754 | 0.569 | 0.830 | 0.974 | -0.147 [-0.177, -0.116] | -0.199 [-0.234, -0.163] |
| rrf-bm25+BAAI/bge-m3 | same | 288 | 0.993 | 0.951 | 1.000 | 1.000 | +0.045 [+0.024, +0.069] | +0.038 [+0.010, +0.069] |
| rrf-bm25+BAAI/bge-m3 | cross | 563 | 0.632 | 0.373 | 0.742 | 0.961 | -0.245 [-0.290, -0.201] | -0.320 [-0.368, -0.272] |
| rrf-bm25+BAAI/bge-m3 | q:zh | 281 | 0.865 | 0.708 | 0.947 | 0.975 | -0.078 [-0.125, -0.036] | -0.096 [-0.160, -0.032] |
| rrf-bm25+BAAI/bge-m3 | q:en | 295 | 0.641 | 0.424 | 0.698 | 0.966 | -0.258 [-0.315, -0.200] | -0.356 [-0.414, -0.298] |
| rrf-bm25+BAAI/bge-m3 | q:it | 275 | 0.764 | 0.582 | 0.851 | 0.982 | -0.098 [-0.153, -0.044] | -0.135 [-0.189, -0.080] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | all | 851 | 0.812 | 0.583 | 0.873 | 0.991 | -0.089 [-0.118, -0.061] | -0.184 [-0.219, -0.150] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | same | 288 | 0.976 | 0.965 | 1.000 | 1.000 | +0.028 [+0.003, +0.056] | +0.052 [+0.024, +0.083] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | cross | 563 | 0.728 | 0.387 | 0.808 | 0.986 | -0.149 [-0.190, -0.108] | -0.306 [-0.352, -0.259] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | q:zh | 281 | 0.940 | 0.765 | 0.982 | 0.993 | -0.004 [-0.036, +0.028] | -0.039 [-0.100, +0.021] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | q:en | 295 | 0.749 | 0.444 | 0.814 | 0.986 | -0.149 [-0.200, -0.098] | -0.336 [-0.393, -0.278] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | q:it | 275 | 0.749 | 0.545 | 0.825 | 0.993 | -0.113 [-0.171, -0.055] | -0.171 [-0.222, -0.124] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | all | 851 | 0.813 | 0.595 | 0.877 | 0.981 | -0.088 [-0.115, -0.061] | -0.173 [-0.207, -0.139] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | same | 288 | 0.983 | 0.969 | 1.000 | 1.000 | +0.035 [+0.014, +0.059] | +0.056 [+0.028, +0.087] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | cross | 563 | 0.726 | 0.403 | 0.813 | 0.972 | -0.151 [-0.192, -0.112] | -0.290 [-0.336, -0.243] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | q:zh | 281 | 0.900 | 0.783 | 0.964 | 0.986 | -0.043 [-0.082, -0.004] | -0.021 [-0.078, +0.039] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | q:en | 295 | 0.769 | 0.444 | 0.831 | 0.973 | -0.129 [-0.176, -0.081] | -0.336 [-0.397, -0.275] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | q:it | 275 | 0.771 | 0.564 | 0.836 | 0.985 | -0.091 [-0.145, -0.036] | -0.153 [-0.204, -0.102] |
| rrf-bm25+voyage-4-large | all | 851 | 0.855 | 0.611 | 0.887 | 0.996 | -0.046 [-0.072, -0.019] | -0.156 [-0.190, -0.122] |
| rrf-bm25+voyage-4-large | same | 288 | 0.997 | 0.976 | 1.000 | 1.000 | +0.049 [+0.024, +0.076] | +0.062 [+0.031, +0.094] |
| rrf-bm25+voyage-4-large | cross | 563 | 0.783 | 0.425 | 0.829 | 0.995 | -0.094 [-0.133, -0.055] | -0.268 [-0.313, -0.222] |
| rrf-bm25+voyage-4-large | q:zh | 281 | 0.972 | 0.819 | 0.996 | 1.000 | +0.028 [-0.004, +0.060] | +0.014 [-0.039, +0.071] |
| rrf-bm25+voyage-4-large | q:en | 295 | 0.820 | 0.451 | 0.847 | 0.990 | -0.078 [-0.125, -0.031] | -0.329 [-0.390, -0.271] |
| rrf-bm25+voyage-4-large | q:it | 275 | 0.775 | 0.571 | 0.818 | 1.000 | -0.087 [-0.145, -0.029] | -0.145 [-0.196, -0.095] |
| rrf-bm25+voyage-finance-2 | en->en | 98 | 0.990 | 0.929 | 1.000 | 1.000 | +0.051 [+0.010, +0.102] | +0.000 [-0.041, +0.041] |
| rrf-bm25+intfloat/multilingual-e5-large | all | 851 | 0.537 | 0.444 | 0.576 | 0.794 | -0.364 [-0.400, -0.329] | -0.323 [-0.360, -0.288] |
| rrf-bm25+intfloat/multilingual-e5-large | same | 288 | 0.983 | 0.951 | 1.000 | 1.000 | +0.035 [+0.014, +0.059] | +0.038 [+0.007, +0.073] |
| rrf-bm25+intfloat/multilingual-e5-large | cross | 563 | 0.309 | 0.185 | 0.359 | 0.689 | -0.568 [-0.611, -0.526] | -0.508 [-0.552, -0.465] |
| rrf-bm25+intfloat/multilingual-e5-large | q:zh | 281 | 0.566 | 0.452 | 0.598 | 0.822 | -0.377 [-0.438, -0.317] | -0.352 [-0.420, -0.281] |
| rrf-bm25+intfloat/multilingual-e5-large | q:en | 295 | 0.468 | 0.393 | 0.525 | 0.807 | -0.431 [-0.492, -0.369] | -0.386 [-0.444, -0.329] |
| rrf-bm25+intfloat/multilingual-e5-large | q:it | 275 | 0.582 | 0.491 | 0.607 | 0.753 | -0.280 [-0.342, -0.218] | -0.225 [-0.280, -0.175] |
| rerank-3 | all | 851 | 0.962 | 0.906 | 0.971 | 0.962 | +0.222 [+0.194, +0.249] | +0.376 [+0.343, +0.409] |
| rerank-3 | same | 288 | 1.000 | 0.993 | 1.000 | 1.000 | +0.010 [+0.000, +0.024] | +0.052 [+0.028, +0.080] |
| rerank-3 | cross | 563 | 0.943 | 0.861 | 0.956 | 0.943 | +0.330 [+0.291, +0.369] | +0.542 [+0.499, +0.584] |
| rerank-3 | q:zh | 281 | 0.993 | 0.918 | 1.000 | 0.993 | +0.153 [+0.114, +0.196] | +0.288 [+0.231, +0.349] |
| rerank-3 | q:en | 295 | 0.949 | 0.898 | 0.959 | 0.949 | +0.234 [+0.186, +0.281] | +0.458 [+0.400, +0.515] |
| rerank-3 | q:it | 275 | 0.945 | 0.902 | 0.953 | 0.945 | +0.280 [+0.229, +0.331] | +0.378 [+0.320, +0.436] |
| rerank pool (RRF of bm25 and reference, top 50) | all | 851 | 0.740 | 0.530 | 0.813 | 0.962 | pool | pool |
| rerank pool (RRF of bm25 and reference, top 50) | same | 288 | 0.990 | 0.941 | 1.000 | 1.000 | pool | pool |
| rerank pool (RRF of bm25 and reference, top 50) | cross | 563 | 0.613 | 0.320 | 0.718 | 0.943 | pool | pool |
| rerank pool (RRF of bm25 and reference, top 50) | q:zh | 281 | 0.840 | 0.630 | 0.911 | 0.993 | pool | pool |
| rerank pool (RRF of bm25 and reference, top 50) | q:en | 295 | 0.715 | 0.441 | 0.797 | 0.949 | pool | pool |
| rerank pool (RRF of bm25 and reference, top 50) | q:it | 275 | 0.665 | 0.524 | 0.731 | 0.945 | pool | pool |

The nine cells (Recall@10; a cell describes and decides nothing):

| arm | zh->zh | en->en | it->it | zh->en | zh->it | en->zh | en->it | it->zh | it->en |
|---|---|---|---|---|---|---|---|---|---|
| text-embedding-3-small | 0.949 | 0.939 | 0.956 | 0.936 | 0.943 | 0.909 | 0.847 | 0.795 | 0.833 |
| BAAI/bge-m3 | 0.990 | 0.949 | 0.967 | 0.989 | 0.841 | 0.939 | 0.878 | 0.943 | 0.896 |
| Qwen/Qwen3-Embedding-8B | 0.980 | 0.959 | 0.956 | 0.989 | 0.989 | 1.000 | 0.929 | 0.966 | 0.917 |
| Qwen/Qwen3-Embedding-4B | 0.990 | 0.990 | 0.956 | 0.936 | 0.966 | 0.970 | 0.918 | 0.977 | 0.938 |
| voyage-4-large | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 0.990 | 1.000 | 1.000 |
| voyage-finance-2 | not applicable | 1.000 | not applicable | not applicable | not applicable | not applicable | not applicable | not applicable | not applicable |
| intfloat/multilingual-e5-large | 0.990 | 0.949 | 0.945 | 0.681 | 0.523 | 0.636 | 0.663 | 0.295 | 0.760 |
| bm25 | 0.990 | 0.969 | 0.989 | 0.096 | 0.068 | 0.111 | 0.214 | 0.114 | 0.365 |
| bm25-stem | 0.990 | 0.980 | 0.989 | 0.053 | 0.034 | 0.091 | 0.112 | 0.102 | 0.135 |
| rrf-bm25+text-embedding-3-small | 0.990 | 0.980 | 1.000 | 0.798 | 0.716 | 0.768 | 0.398 | 0.409 | 0.583 |
| rrf-bm25+BAAI/bge-m3 | 0.990 | 0.990 | 1.000 | 0.872 | 0.716 | 0.606 | 0.327 | 0.648 | 0.646 |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | 0.990 | 0.959 | 0.978 | 0.936 | 0.886 | 0.869 | 0.418 | 0.636 | 0.635 |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | 0.990 | 0.990 | 0.967 | 0.819 | 0.886 | 0.869 | 0.449 | 0.716 | 0.635 |
| rrf-bm25+voyage-4-large | 1.000 | 0.990 | 1.000 | 0.947 | 0.966 | 0.929 | 0.541 | 0.659 | 0.667 |
| rrf-bm25+voyage-finance-2 | not applicable | 0.990 | not applicable | not applicable | not applicable | not applicable | not applicable | not applicable | not applicable |
| rrf-bm25+intfloat/multilingual-e5-large | 0.990 | 0.969 | 0.989 | 0.447 | 0.216 | 0.172 | 0.265 | 0.182 | 0.562 |
| rerank-3 | 1.000 | 1.000 | 1.000 | 0.989 | 0.989 | 0.960 | 0.888 | 0.909 | 0.927 |
| n (kept answerable) | 99 | 98 | 91 | 94 | 88 | 99 | 98 | 88 | 96 |

No-answer AUROC (top-1 score, answerable against no-answer questions) per question language:

| arm | zh | en | it |
|---|---|---|---|
| text-embedding-3-small | 0.936 | 0.895 | 0.777 |
| BAAI/bge-m3 | 0.920 | 0.859 | 0.796 |
| Qwen/Qwen3-Embedding-8B | 0.910 | 0.933 | 0.882 |
| Qwen/Qwen3-Embedding-4B | 0.902 | 0.934 | 0.796 |
| voyage-4-large | 0.957 | 0.907 | 0.958 |
| voyage-finance-2 | not applicable | 0.666 | not applicable |
| intfloat/multilingual-e5-large | 0.738 | 0.736 | 0.586 |
| bm25 | 0.681 | 0.668 | 0.532 |
| bm25-stem | 0.680 | 0.648 | 0.506 |
| rrf-bm25+text-embedding-3-small | 0.540 | 0.510 | 0.543 |
| rrf-bm25+BAAI/bge-m3 | 0.590 | 0.544 | 0.493 |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | 0.620 | 0.496 | 0.535 |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | 0.583 | 0.499 | 0.502 |
| rrf-bm25+voyage-4-large | 0.638 | 0.502 | 0.542 |
| rrf-bm25+voyage-finance-2 | not applicable | 0.591 | not applicable |
| rrf-bm25+intfloat/multilingual-e5-large | 0.567 | 0.615 | 0.566 |

No-answer questions kept: zh 33, en 40, it 36.

## Parallel probe (rule G1-9; derived, reported only; reference arm)

parallel probe: run (derived, reported only)
parallel probe en->it: doc@1 0.378, doc@10 0.711, n 45
parallel probe it->en: doc@1 0.361, doc@10 0.667, n 36

## Calls and limits (rules G1-3, V-9)

database calls: none
project calls: none

Limits of this result: the questions were written by `claude-haiku-5-5` from one TRAIN passage each and kept only by the quote and language checks, so they lean toward facts a model reads off one passage; the index is a subset (at most 100 chunks per document, 94 documents, 4,472 chunks), not the corpus; the no-answer questions come from 18 TRAIN groups left out of the subset and are few per language (33 to 40); `intfloat/multilingual-e5-large` cuts inputs at 512 tokens; the rerank pool is fixed by the RRF of BM25 and the reference, so the rerank readings say nothing about chunks outside it. The expectation written in advance in section G1 holds: differences of a few points read "no difference shown" in a cell, and the pooled sets carry the readings. BM25 is near zero on the cross-lingual cells, as section G1-7 expected.

## Upload of the private run outputs (after the run)

The lines `database calls: none` and `project calls: none` describe the experiment: `exp1.py` opened no database connection and called no Supabase endpoint. After the record was complete, the session made one storage call pair to the finance project on the orchestrator's instruction (put every private run output a later plan names into the private bucket, with an upload row): plan 11-05 (rule G2-8) backs up the verify inputs of plan 11-03. Storage REST through the proxy credential for the finance storage host, as plan 11-02 did; no key was read, printed or written; no bucket was created or changed; no database row was written. This is reported to the orchestrator for the ledger.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-05T12:58 | POST | storage object | upload of the 11-03 verify inputs | 200 |
| 2026-12-05T12:58 | GET | storage object | round-trip check of the same object | 200 |

| path | bytes | sha256 | status |
|---|---|---|---|
| eval-artifacts/exp1/11-03/2026-12-05/exp1-inputs-11-03.tar.gz | 2776670 | 9b00a17f9b5e874743f93d7c0a90f4e01fa634fe9d3a063fe3eac1c935e42af5 | stored; round-trip match |

What the archive holds (paths under `eval/golden/private/finance/`): `exp1/` subset, question files (raw and checked), providers, usage, results, per-question scores, rerank pool and orders, the four run-head files, the script copy and the two count files; `preflight/preflight-OS-03-1.txt` to `-3.txt`. No vector file.

exp1 recorded
