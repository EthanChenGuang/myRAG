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
