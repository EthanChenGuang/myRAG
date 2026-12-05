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
