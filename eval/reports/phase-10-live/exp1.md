# Phase 10 (Legal domain site): first experiment, in-memory retriever comparison (plan 10-03)

Live record of plan 10-03 (SITE-06, rules G1-1 to G1-6, G5-9, G5-10, V-11 to V-14). Counts, metrics, spend and readings only; no corpus, question or answer text. Questions, chunks, vectors and raw results stay under `eval/golden/private/legal/exp1/` (git-ignored).

gate commit: 2228ea337c6fdff9fda6ee77cc2fbd885edf793e
registered before run

The gates file `10-GATES.md` (section G1 and the common definitions) was last changed by that commit, which is on `origin/plan/legal-phase10-v2` and an ancestor of this branch; this plan does not edit it.

## Readiness

- decision 8: (a) (README: the arms of EMBEDDING-EVAL.md section 4; no paid legal model beyond them)
- decision 12: approved (the $1.00 cap of D-14 and G1-2)
- corpus record: `G5-7: PASS` and `G5-8: PASS` present; manifest of plan 10-02 with a `train` split (393 TRAIN groups, 6 of them Tier A)
- private corpus re-created in this container from the 10-02 scripts on `ops/orchestrator-briefs` (same polite fetch rules, same seeds): the in-force Normattiva collections, the court dump and the 26 TRAIN EU acts; the split was recomputed with `finalize.py` from `manifest-public.csv` and reproduces every count of the corpus record. Every re-created TRAIN file matches the manifest's `sha256_md` and `sha256_source` (393 of 393 TRAIN groups; 642 files checked in all, 0 mismatches). The multi-version code collection and the Constitution (never TRAIN) were not fetched again.

## Egress (rule G5-10)

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed

Each row reads verified in `egress.md` (read 2026-12-04) and its README line `decision 32 (i) <row id>` reads `yes`. Only public legal text and drafted questions are sent.

subset groups: 96
subset chunks: 5950 (cap 6,000; plain splitter at the Markdown headings, windows of at most 400 cl100k tokens inside a unit)
subset tokens (cl100k): 1923769
subset by tier: A 6 groups (3034 chunks: every TRAIN Tier A act, largest first, all fit), B 40 (1501), C 10 (162), D 40 (1253); seed 20261128

## Step OS-03-1: provider check and questions

step OS-03-1 started by the session: 2026-12-04T01:48
actual OS-03-1: $0.05

Estimate $0.14 (price file); actual from the usage file: 67,178 input and 16,301 output tokens of `openai/gpt-4.1-mini` through OpenRouter, plus 8 embedding tokens of the provider check. The provider check's chat request was billed 10 output tokens although `max_tokens` was 1 (the estimate line said 1); its cost is below $0.0001.

Provider check (`providers.json`, one request each through the proxy):

| arm or model | row | answered | dimensions |
|---|---|---|---|
| `openai/gpt-4.1-mini` (questions) | E-01 | yes | - |
| `openai/text-embedding-3-small` | E-02 | yes | 1536 |
| `BAAI/bge-m3` | E-03 | yes | 1024 |
| `Qwen/Qwen3-Embedding-8B` | E-03 | yes | 1024 (requested) |
| `voyage-law-2` | E-04 | yes | 1024 |
| `voyage-4-large` | E-04 | yes | 1024 |

Questions: generated once by `openai/gpt-4.1-mini` (temperature 0.3, input under 1,500 tokens, output at most 220 tokens per call), each with its gold group, gold unit and a quote meant to be copied from the passage; 40 asked to name the provision and the act, 80 asked not to; 30 no-answer questions about 30 TRAIN groups outside the subset (seeded draw, groups without a passage of 60 tokens or more skipped). The script asserts per question that every gold group is TRAIN and carries no never-TRAIN mark. Gold chunks of an answerable question: the chunks of its gold unit that contain its quote.

questions requested: 150
questions generated: 150
dropped, quote not copied from the passage (whitespace and case ignored): 27
dropped, empty answer or quote under 20 characters: 3
spot check: 30 kept questions read against their source; 5 failed and were dropped, not fixed (2 named the wrong act, 3 referred to "the text" or "this annex" and could not stand alone)
answerable kept: 85
no-answer kept: 30
norm-citing answerable kept: 32
groups behind questions: 58
underpowered

The answerable count is under the 100 of rule G1-1, so the set is underpowered; the experiment runs as registered and no question was added.

G5-9: PASS

(`phase10_checks.py exp1-subset`: 96 subset groups and 58 groups behind questions, all TRAIN, none with a never-TRAIN mark.)

## Step OS-03-2: the arms

step OS-03-2 started by the session: 2026-12-04T01:55
actual OS-03-2: $0.56
total spend: $0.61

Estimate $0.56 (price file); actual from the usage file: `text-embedding-3-small` 1,927,975 tokens, `BAAI/bge-m3` 1,508,489, `Qwen/Qwen3-Embedding-8B` 2,015,399, `voyage-law-2` 2,066,892, `voyage-4-large` 2,000,545, each as the provider's response reported it. The arm run started from commit `e4ffe7f2` (`run-head-arms.txt`); the question run from `c4f86d62` (`run-head.txt`).

Spend per vendor row, recomputed from the usage file at the committed prices: E-01 OpenRouter (questions) $0.05; E-02 OpenAI behind OpenRouter (`text-embedding-3-small`) $0.04; E-03 DeepInfra (`bge-m3`, Qwen) $0.04; E-04 Voyage (both models) $0.49, counted at list price although the Voyage page lists a free allowance; total $0.61 of the $1.00 cap (G1-2). No call was refused by the cap. Local arms (BM25, the encoder on CPU) cost nothing.

G1-3: no database connection was opened and no Supabase endpoint was called; every arm ran in memory in this container.

Set: 85 answerable and 30 no-answer questions (underpowered, rule G1-1); 5,950 chunks of 96 TRAIN groups. Ranking: cosine over unit-normalised vectors (dense), BM25 with k1 1.2 and b 0.75 over Snowball-stemmed lowercase words (lexical), RRF with k 60 over the top 100 of BM25 and of the dense arm. Query and document input types as each vendor documents them (Voyage `query`/`document`; Qwen with a one-line retrieval instruction on the query side; the others plain). AUROC: the top score of each question, answerable against no-answer. Intervals: paired bootstrap, 10,000 resamples, seed 20261128, the same resamples for every arm (common definitions of `10-GATES.md`).

Metrics per arm (means over the answerable questions; AUROC over all):

| arm | doc@1 | doc@10 | unit@10 | Recall@10 | Recall@50 | no-answer AUROC |
|---|---|---|---|---|---|---|
| `text-embedding-3-small` (reference) | 0.941 | 1.000 | 0.988 | 0.941 | 0.988 | 0.907 |
| BM25, Italian stemming (local) | 0.918 | 0.988 | 0.953 | 0.918 | 0.988 | 0.879 |
| `BAAI/bge-m3` | 0.965 | 1.000 | 1.000 | 0.988 | 1.000 | 0.944 |
| `Qwen/Qwen3-Embedding-8B` @1024 | 0.929 | 1.000 | 0.976 | 0.965 | 1.000 | 0.964 |
| `voyage-law-2` | 0.929 | 1.000 | 0.976 | 0.976 | 1.000 | 0.972 |
| `voyage-4-large` | 0.941 | 1.000 | 1.000 | 0.988 | 1.000 | 0.987 |
| `dlicari/distil-ita-legal-bert` (CPU, local) | 0.588 | 0.800 | 0.329 | 0.247 | 0.400 | 0.635 |
| RRF: BM25 + `text-embedding-3-small` | 0.953 | 0.988 | 0.976 | 0.953 | 1.000 | 0.840 |
| RRF: BM25 + `BAAI/bge-m3` | 0.953 | 1.000 | 0.988 | 0.976 | 1.000 | 0.839 |
| RRF: BM25 + `Qwen/Qwen3-Embedding-8B` @1024 | 0.929 | 1.000 | 0.988 | 0.965 | 1.000 | 0.905 |
| RRF: BM25 + `voyage-law-2` | 0.929 | 1.000 | 0.988 | 0.976 | 1.000 | 0.841 |
| RRF: BM25 + `voyage-4-large` | 0.953 | 0.988 | 0.988 | 0.976 | 1.000 | 0.866 |
| RRF: BM25 + `dlicari/distil-ita-legal-bert` | 0.776 | 0.953 | 0.824 | 0.671 | 0.965 | 0.660 |

Paired differences against the reference `text-embedding-3-small` (G1-4), mean and 95% interval:

| arm | Recall@10 difference | reading | doc@1 difference | reading |
|---|---|---|---|---|
| BM25, Italian stemming (local) | -0.024 [-0.094, +0.035] | no difference shown | -0.024 [-0.094, +0.047] | no difference shown |
| `BAAI/bge-m3` | +0.047 [+0.012, +0.094] | shown better | +0.024 [-0.024, +0.071] | no difference shown |
| `Qwen/Qwen3-Embedding-8B` @1024 | +0.024 [-0.024, +0.071] | no difference shown | -0.012 [-0.071, +0.047] | no difference shown |
| `voyage-law-2` | +0.035 [-0.012, +0.094] | no difference shown | -0.012 [-0.047, +0.024] | no difference shown |
| `voyage-4-large` | +0.047 [+0.012, +0.094] | shown better | +0.000 [-0.047, +0.047] | no difference shown |
| `dlicari/distil-ita-legal-bert` (CPU, local) | -0.694 [-0.788, -0.600] | shown worse | -0.353 [-0.459, -0.247] | shown worse |
| RRF: BM25 + `text-embedding-3-small` | +0.012 [-0.024, +0.059] | no difference shown | +0.012 [+0.000, +0.035] | no difference shown |
| RRF: BM25 + `BAAI/bge-m3` | +0.035 [-0.012, +0.094] | no difference shown | +0.012 [-0.035, +0.059] | no difference shown |
| RRF: BM25 + `Qwen/Qwen3-Embedding-8B` @1024 | +0.024 [-0.024, +0.071] | no difference shown | -0.012 [-0.059, +0.035] | no difference shown |
| RRF: BM25 + `voyage-law-2` | +0.035 [-0.012, +0.094] | no difference shown | -0.012 [-0.059, +0.035] | no difference shown |
| RRF: BM25 + `voyage-4-large` | +0.035 [-0.012, +0.094] | no difference shown | +0.012 [-0.024, +0.059] | no difference shown |
| RRF: BM25 + `dlicari/distil-ita-legal-bert` | -0.271 [-0.376, -0.165] | shown worse | -0.165 [-0.259, -0.071] | shown worse |

The paired intervals of doc@10, unit@10 and Recall@50 are in `results.json`: every arm reads "no difference shown" on all three except the encoder (shown worse on doc@10, unit@10 and Recall@50) and RRF with the encoder (shown worse on doc@10 and unit@10).

## Readings

- G1-4 BM25, Italian stemming (local): Recall@10 no difference shown; doc@1 no difference shown
- G1-4 `BAAI/bge-m3`: Recall@10 shown better; doc@1 no difference shown
- G1-4 `Qwen/Qwen3-Embedding-8B` @1024: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 `voyage-law-2`: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 `voyage-4-large`: Recall@10 shown better; doc@1 no difference shown
- G1-4 `dlicari/distil-ita-legal-bert` (CPU, local): Recall@10 shown worse; doc@1 shown worse
- G1-4 RRF: BM25 + `text-embedding-3-small`: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 RRF: BM25 + `BAAI/bge-m3`: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 RRF: BM25 + `Qwen/Qwen3-Embedding-8B` @1024: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 RRF: BM25 + `voyage-law-2`: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 RRF: BM25 + `voyage-4-large`: Recall@10 no difference shown; doc@1 no difference shown
- G1-4 RRF: BM25 + `dlicari/distil-ita-legal-bert`: Recall@10 shown worse; doc@1 shown worse

G1-5: dropped

The Italian legal sentence encoder (`dlicari/distil-ita-legal-bert`, 768 dimensions, revision `7f6f931a`, CPU) ran and is shown worse than the reference on Recall@10 (-0.694, interval [-0.788, -0.600]), so it is not shown better: no follow-up plan, and it is not an arm of the public probes of plan 10-11. Its input is cut at 512 word pieces, so the tail of the longer chunks was not seen.

G1-6: `voyage-law-2` proceeds to the binding comparison of a later wave whatever G1-4 says (here: no difference shown on Recall@10 or doc@1); G1 selects nothing else, so `bge-m3` and `voyage-4-large`, shown better on Recall@10, are not selected by this experiment.

## What this result cannot show

- The questions come from TRAIN groups only and were written by a model from a single passage each, so they share many words with their passage: the reference already reaches Recall@10 0.94 and doc@10 1.00, and the differences between the strong arms sit near the ceiling. The expectation written in advance (differences under about 8 points read "no difference shown") holds for most arms.
- The set is underpowered (85 answerable against the 100 of G1-1), and only 32 answerable questions cite a provision, too few for a slice reading.
- The index is a 5,950-chunk subset (96 groups); a full index of 44,000 chunks gives each question many more near neighbours, so ranks and AUROC here are optimistic for every arm.
- The no-answer questions ask about TRAIN groups outside the subset; some of them touch topics that other acts of the subset also treat, which the AUROC does not separate.
- Chunking is the plain splitter of this script (headings, windows of at most 400 tokens), not the repository's `legal_clauses` chunker, and nothing here went through the application.
- Spend is counted at list prices; the Voyage free allowance and any vendor-side discount are not counted.

exp1 recorded
