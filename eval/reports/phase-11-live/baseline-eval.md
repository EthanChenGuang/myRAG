# Phase 11 (Finance): baseline evaluation on the DEV half of golden v1 (plan 11-07)

Record of plan 11-07 (rules G4-1 to G4-9, V-1 to V-16, G5-13). Counts, hashes, metric tables, spend and readings only: no chunk, question, answer or quote text. The export, the vectors, the items, the ranks and the per-miss files stay under `eval/golden/private/finance/` (git-ignored) and in the private bucket. Branch `exec/11-07`, started from `exec/11-06` at ae539c89 (it carries plans 11-03, 11-05, 11-06, gate amendment 2 at 50ec1f8d and helper 11-09). Only DEV items are loaded: the scripts take the DEV half file as their only item input and raise on an item whose `split` is not `dev`; the TEST half file and the whole file were not fetched.

gate commit: 50ec1f8d379bac35d0dfe555b791bb75ba9e5b49
registered before run

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

No person read golden v1. One model (`claude-sonnet-5-5`) drafted it and a model of the same vendor (`claude-fable-5-2`) read every item; nobody checked either, so the set has no independent check, and an item the reader wrongly passed is still in it. Every DEV item carries the marker `m`; no item carries a reader's approval and no group of reader-approved items is shown. `golden.md` also carries `G3-5 rejection: high (cv, tv, xt)`: the reader judged more than one in ten drafted items of those types wrong, and the frozen items of those types are the ones to trust least. These DEV readings select arms and explain misses; they are not the scorecard verdict.

## Decisions (rule V-12), read by value 2026-12-05

decision 4 (exp2): approved (`K decisions 4/exp2=approved`)
decision 4 (exp3): approved
decision 11 (E-01 to E-05): yes

## Egress (rule V-11)

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed
egress E-05: allowed

## Corpus (rule G5-13)

Restored from the private bucket `eval-artifacts`, prefix `finance-corpus/2026-12-05/` (`SHA256SUMS` sha256 7a2e6085cf492ed35b41fe9b9c1921e57265468a2e51daeab035cd266c9701cb; `carry/corpus-carry.tar.gz` sha256 12ba5ccd27bbac3a1c483dff164683c3368117885d247be70681a4833d338b40, equal to its `SHA256SUMS` line) into `PRIV/corpus`. `md-tables`: ok (212 files, 5,976 tables, 0 without a header row). The tenant key of organisation R came from `PRIV/site/organisations.json` of plan 11-04 (bucket `site/11-04/priv-11-04-20261204T230930Z.tar.gz`); the project reference was proved by `K target` against the README prefix.

## DEV items (rules G4-1, G3-5)

DEV half file: bucket `golden/11-06/dev/golden-v1.dev.jsonl`, sha256 e3133fb0039bbc1c97600017feee9e3c1b18553d96435764171919712f9a8b31, equal to `dev file sha256` of `golden.md`; `K items --split dev`: ok (357 lines, every one `dev`).

dev items loaded: 357 of 357

Answerable 280, no-answer 77. Answerable items per cell: en->en 58, it->it 49, it->en 35, en->it 33, zh->en 29, zh->it 26, en->zh 18, it->zh 17, zh->zh 15; pooled: all 280, same 122, cross 158, q:zh 70, q:en 109, q:it 101. No-answer items per question language: zh 24, en 27, it 26.

Gold passage rule: a chunk of the gold document whose text contains a gold quote, compared after runs of white space are collapsed to one space on both sides and nothing else changed.
answerable DEV items with no single chunk holding a gold quote: 0 (of 280; every answerable item has at least one gold chunk that carries a stored vector)

## Read queries and export (rules V-1, V-9, V-15)

Every call to the finance project came after `K target` and `K stop-answers --plan 11-07`; each is one row of `operations.md` and one line of `PRIV/exp2/calls.jsonl`. The two registered read queries `org-counts` and `tenant-documents` were sent as printed by `K sql`, with the read-only flag; the first two attempts carried an empty query body (a fault of the session's quoting, HTTP 400, nothing read) and are logged as such.

org-counts: documents 212, current ready documents 211, chunks 42994, documents elsewhere 0, chunks elsewhere 0
tenant-documents: 212 documents (211 current and ready, 1 superseded version); all 212 joined to the manifest by `file_sha256` = `sha256_md` (document map: DEV 50, TRAIN 123, TEST 39 documents)

Export script: `eval-finance/export_r.py` on `ops/orchestrator-briefs`. Select statements only, keyset pages of 1,000 rows ordered by id, read-only flag; 43 pages. No write of any kind was made to the database; no profile, binding, language declaration, threshold or default was changed (D-32).

chunks exported: 42994
chunks with a stored vector: 42167 (the 827 chunks without one are the superseded version's, D-58: superseded versions lose their vectors at publish)
chunk kinds: text 34,778, table 8,216

G4-1: PASS

## Register and prices (rules G5-2, V-5)

Model rows read on 2026-12-05 with `K register --use eval`: M-01 (`text-embedding-3-small`, the reference), M-02 (`BAAI/bge-m3`), M-04 (`Qwen/Qwen3-Embedding-4B`), M-05 (`Qwen/Qwen3-Embedding-8B`), M-06 (`voyage-finance-2`), M-07 (`voyage-4-large`), M-08 (Voyage `rerank-3`) and M-09 (Cohere `rerank-v5.0-pro`) each read `admitted` for `eval`. No model is left out by its verdict.

Price file: `prices-11-07.md`. Every price was read on the vendor's own page on 2026-12-05 and equals the price plan 11-03 read. Cohere's pricing page still lists no per-model price for its rerank models, so `rerank-v5.0-pro` has no price line and its arms read `not run (no price line)`.

Operations: every call of this plan to the finance project is a row of `operations.md` with a purpose that starts with `11-07` (`11-07 calls logged` under the table); the rows are sent to the orchestrator for the ledger.

export recorded

## Arms, DEV index and estimate (task 2, part A; no provider called)

Scripts on `ops/orchestrator-briefs`: `eval-finance/exp2.py` (sha256 9f25d4aeaef007abefe2d32758b9804f0455cffbb9a90aa46cfffb378dc3c1f0) and `eval-finance/exp3.py` (sha256 4be0b541ca7dd6889ca3e1a64f98b5498f06d023d787176f56cf19ba2b3f3a3f), with `eval-finance/export_r.py` (sha256 a6ca8e93ca0417086661fe40250f3ce35925a34535c0571a44f733a5e2d13b72). Both experiment scripts refuse to start a run unless the saved preflight of OS-07-1 ends with `ok preflight`, write `run-head.txt` when a run starts, take the DEV half file as their only item input and raise on an item that is not `dev`, reserve before every paid call and refuse the call that would cross their cap ($5.00 each; the arm then reads `not run (cap)`), and append one usage line per paid call from the usage the response reports. Before the first paid call to a host each sends that host one small request with a fixed test word; a host not reached (HTTP 401, 403 or 407) stops the script before any arm on it. Method as in plan 11-03: cosine over unit-normalised vectors; BM25 with k1 1.2 and b 0.75 over base tokens (Han character bigrams for Chinese, lower-cased accent-folded words for English and Italian, no stemming) and the labelled variant with Snowball stemming for English and Italian; RRF with k 60 over the top 100 of two arms; paired bootstrap with 10,000 resamples and seed 20261128, the same resamples for every arm. Both scripts were run end to end once in a scratch directory with seeded random vectors and no provider call (`--dry`, no usage line), and their results files passed the structure checks of `K readings --rules g4`; those dry results are not results of this plan and were deleted.

Arm list, fixed before the run:

| arm | kind | vendor row | chunks it is scored on | status before the run |
|---|---|---|---|---|
| text-embedding-3-small (arm 0, reference) | dense | E-01, E-02 (question embeddings only) | every exported chunk with a stored vector (42,167) | to run |
| bm25-base (arm 1) | lexical | none | the same 42,167 chunks | to run |
| bm25-stemmed (arm 1, labelled variant) | lexical | none | the same 42,167 chunks | to run |
| rrf-bm25+text-embedding-3-small | fusion | none | the same 42,167 chunks | to run |
| BAAI/bge-m3 | dense | E-03 | the DEV index (29,880) | to run |
| Qwen/Qwen3-Embedding-8B | dense | E-03 | the DEV index | to run |
| Qwen/Qwen3-Embedding-4B | dense | E-03 | the DEV index | to run |
| voyage-4-large | dense | E-04 | the DEV index | to run |
| voyage-finance-2 | dense | E-04 | the English chunks of the DEV index (15,909); read on `en->en` only (`applicable` `["en->en"]`, A-11) | to run |
| intfloat/multilingual-e5-large | dense | none (local) | none | not run (dropped by G1-6) |
| rrf-bm25+<each candidate that runs> | fusion | none | the DEV index (English chunks for `voyage-finance-2`) | as its candidate |
| rrf-pool (exp3 reference) | rerank | none | top 50 of the RRF of arm 1 and arm 0 | to run |
| rerank-3@25, rerank-3@50 | rerank | E-04 | the pool, one call per DEV item on its top 50; K 25 uses the same scores | to run |
| rerank-v5.0-pro@25, rerank-v5.0-pro@50 | rerank | E-05 | the pool | not run (no price line) |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Every candidate and every fusion with a candidate is compared with the reference scored again on the same DEV index from its stored vectors (for `voyage-finance-2`, on the English chunks of the index). The fusion of the dropped local model is not listed: `exp1.md` drops the model itself, and the helper accepts the reading `not run (dropped by G1-6)` only for an arm that record drops (rule G4-3, `readings --exp1`).

The registered DEV index (rule G4-3), fixed before any result: every exported chunk with a stored vector of a document of a DEV group (7,514 chunks of 50 documents), plus a seeded sample (seed 42, over the chunk ids in sorted order) of the chunks of the other groups (22,366 of 34,653), added in that order until the next chunk would take the index above 12 M `cl100k_base` tokens; the exp2 estimate at that size is $2.94, below the $5.00 cap, so the token bound set the size. File `PRIV/exp2/dev-index.jsonl`, one line per chunk id.

exp2 index chunks: 29880
exp2 index tokens: 11999595

Estimate of step OS-07-1 (`prices-11-07.md`, the counts of `exp2.py count` and `exp3.py count`):
estimate exp2: $2.94 (cap $5.00): arm 0 question embeddings 19,111 tokens; `BAAI/bge-m3` 11,341,145; `Qwen/Qwen3-Embedding-8B` 12,811,327; `Qwen/Qwen3-Embedding-4B` 12,811,327; `voyage-4-large` 12,769,732; `voyage-finance-2` 7,617,724
estimate exp3: $1.89 (cap $5.00): `rerank-3` 37,764,341 tokens, an upper bound (each DEV item's question times 50 plus the 50 largest chunks of R)
estimate total OS-07-1: $4.83

Commands of part B, each run as `source "$S/env.sh" && <command>` after the owner's word (`$S/env.sh` holds paths only; no key):
1. `mkdir -p eval/golden/private/finance/preflight && python3 -I "$K" preflight --step OS-07-1 --record eval/reports/phase-11-live/baseline-eval.md --prices eval/reports/phase-11-live/prices-11-07.md --decisions 4/exp2=approved --egress E-01 E-02 E-03 E-04 E-05 --must-allow E-01 E-02 | tee eval/golden/private/finance/preflight/preflight-OS-07-1.txt`
2. `"$S/venv/bin/python" -I "$S/exp2.py" run $COMMON --cap 5.00` (question embeddings of arm 0; arm 0; arm 1 and the stemmed variant; the reference on the DEV index; the candidates by rising estimate; the fusions)
3. `"$S/venv/bin/python" -I "$S/exp3.py" run $C3 --priv "$Y" --exp2-priv "$X" --cap 5.00` (the pool; `rerank-3` at K 25 and 50; refusal and latency readings)

## Step OS-07-1 (task 2, part B)

owner started OS-07-1: 2026-12-06T08:58
owner word OS-07-1: start exp2 exp3

The owner typed `start exp2 exp3` in this session (session_01Jf64a5Smtu8YFSysrHZma3) at 2026-12-06T08:58 UTC.

Preflight: `ok preflight` at 2026-12-06T08:58, head 31c9f3e5c804faabd947c5204108cf30c05ff185 (the commit that records the owner's word), saved as `PRIV/preflight/preflight-OS-07-1.txt` and in the bucket. Both scripts started from that head (`run-head.txt` of exp2 and exp3).

Runs: exp2 08:59 to 10:09 UTC, exit 0; exp3 10:09 to 10:17 UTC, exit 0. Each host answered its check with the fixed test word before its first paid call (openrouter.ai, api.deepinfra.com, api.voyageai.com: reached; no host was skipped). No call was refused by a cap; no arm reads `not run (cap)`. exp2 usage lines: 1,788 (arm 0 question embeddings 19,110 tokens; `BAAI/bge-m3` 11,341,146; `Qwen/Qwen3-Embedding-8B` 12,811,325; `Qwen/Qwen3-Embedding-4B` 12,811,325; `voyage-4-large` 12,742,149; `voyage-finance-2` 7,617,724). exp3 usage lines: 358 (`rerank-3` 8,144,236 tokens: 357 item calls on their top 50 and the host check). Every line is `reported_by: response` with step OS-07-1; no generation call was made (rule V-16). Voyage's free allowance is not counted, so the amounts are upper bounds of what is billed.

exp2 spend: $2.94
exp3 spend: $0.41
actual OS-07-1: $3.35

The estimate was $4.83 (exp2 $2.94, exp3 $1.89 as an upper bound); exp3 came in well under its bound because the real pool chunks are far smaller than the 50 largest chunks of R.

Result files (private, and in the bucket as `exp/11-07/results-11-07.tar.gz`, sha256 79e153f590a2776f21bb5161700d52faae91cf02d704e47f78aba091b77df4c0; the vectors and the export are not uploaded): exp2 `results.json`, `tables.json`, `ranks.jsonl`, `top-arm0.jsonl`, `usage.jsonl`, `run-head.txt`; exp3 `results.json`, `tables.json`, `usage.jsonl`, `run-head.txt`.

## Readings (rules G4-2 to G4-5; the lines printed by `K readings --rules g4`, copied unchanged)

not read (cell below 30): en->zh
not read (cell below 30): it->zh
not read (cell below 30): zh->en
not read (cell below 30): zh->it
not read (cell below 30): zh->zh
G4-3 text-embedding-3-small: reference
G4-2 bm25-base all: shown worse
G4-2 bm25-base same: shown better
G4-2 bm25-base cross: shown worse
G4-2 bm25-base q:zh: shown worse
G4-2 bm25-base q:en: shown worse
G4-2 bm25-base q:it: no difference shown
G4-2 bm25-stemmed all: shown worse
G4-2 bm25-stemmed same: shown better
G4-2 bm25-stemmed cross: shown worse
G4-2 bm25-stemmed q:zh: shown worse
G4-2 bm25-stemmed q:en: shown worse
G4-2 bm25-stemmed q:it: shown worse
G4-4 rrf-bm25+text-embedding-3-small all: no difference shown
G4-4 rrf-bm25+text-embedding-3-small same: shown better
G4-4 rrf-bm25+text-embedding-3-small cross: shown worse
G4-4 rrf-bm25+text-embedding-3-small q:zh: no difference shown
G4-4 rrf-bm25+text-embedding-3-small q:en: no difference shown
G4-4 rrf-bm25+text-embedding-3-small q:it: no difference shown
G4-3 BAAI/bge-m3 all: no difference shown
G4-3 BAAI/bge-m3 same: no difference shown
G4-3 BAAI/bge-m3 cross: no difference shown
G4-3 BAAI/bge-m3 q:zh: no difference shown
G4-3 BAAI/bge-m3 q:en: no difference shown
G4-3 BAAI/bge-m3 q:it: shown better
G4-3 BAAI/bge-m3: not worth a database profile
G4-3 Qwen/Qwen3-Embedding-8B all: shown better
G4-3 Qwen/Qwen3-Embedding-8B same: shown better
G4-3 Qwen/Qwen3-Embedding-8B cross: shown better
G4-3 Qwen/Qwen3-Embedding-8B q:zh: no difference shown
G4-3 Qwen/Qwen3-Embedding-8B q:en: no difference shown
G4-3 Qwen/Qwen3-Embedding-8B q:it: shown better
G4-3 Qwen/Qwen3-Embedding-8B: worth a database profile
G4-3 Qwen/Qwen3-Embedding-4B all: no difference shown
G4-3 Qwen/Qwen3-Embedding-4B same: no difference shown
G4-3 Qwen/Qwen3-Embedding-4B cross: shown better
G4-3 Qwen/Qwen3-Embedding-4B q:zh: no difference shown
G4-3 Qwen/Qwen3-Embedding-4B q:en: no difference shown
G4-3 Qwen/Qwen3-Embedding-4B q:it: no difference shown
G4-3 Qwen/Qwen3-Embedding-4B: worth a database profile
G4-3 voyage-4-large all: shown better
G4-3 voyage-4-large same: shown better
G4-3 voyage-4-large cross: shown better
G4-3 voyage-4-large q:zh: shown better
G4-3 voyage-4-large q:en: shown better
G4-3 voyage-4-large q:it: shown better
G4-3 voyage-4-large: worth a database profile
G4-3 voyage-finance-2 all: not applicable
G4-3 voyage-finance-2 same: not applicable
G4-3 voyage-finance-2 cross: not applicable
G4-3 voyage-finance-2 q:zh: not applicable
G4-3 voyage-finance-2 q:en: not applicable
G4-3 voyage-finance-2 q:it: not applicable
G4-3 voyage-finance-2 en->en: shown better
G4-3 voyage-finance-2: not worth a database profile
G4-3 intfloat/multilingual-e5-large: not run (dropped by G1-6)
G4-4 rrf-bm25+BAAI/bge-m3 all: no difference shown
G4-4 rrf-bm25+BAAI/bge-m3 same: shown better
G4-4 rrf-bm25+BAAI/bge-m3 cross: shown worse
G4-4 rrf-bm25+BAAI/bge-m3 q:zh: no difference shown
G4-4 rrf-bm25+BAAI/bge-m3 q:en: no difference shown
G4-4 rrf-bm25+BAAI/bge-m3 q:it: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-8B all: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-8B same: shown better
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-8B cross: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-8B q:zh: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-8B q:en: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-8B q:it: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-4B all: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-4B same: shown better
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-4B cross: shown worse
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-4B q:zh: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-4B q:en: no difference shown
G4-4 rrf-bm25+Qwen/Qwen3-Embedding-4B q:it: no difference shown
G4-4 rrf-bm25+voyage-4-large all: shown better
G4-4 rrf-bm25+voyage-4-large same: shown better
G4-4 rrf-bm25+voyage-4-large cross: no difference shown
G4-4 rrf-bm25+voyage-4-large q:zh: shown better
G4-4 rrf-bm25+voyage-4-large q:en: no difference shown
G4-4 rrf-bm25+voyage-4-large q:it: shown better
G4-4 rrf-bm25+voyage-finance-2 all: not applicable
G4-4 rrf-bm25+voyage-finance-2 same: not applicable
G4-4 rrf-bm25+voyage-finance-2 cross: not applicable
G4-4 rrf-bm25+voyage-finance-2 q:zh: not applicable
G4-4 rrf-bm25+voyage-finance-2 q:en: not applicable
G4-4 rrf-bm25+voyage-finance-2 q:it: not applicable
G4-4 rrf-bm25+voyage-finance-2 en->en: shown better
G4-5 rrf-pool: reference
G4-5 rerank-3@25 all: shown better
G4-5 rerank-3@25 same: shown better
G4-5 rerank-3@25 cross: shown better
G4-5 rerank-3@25 q:zh: shown better
G4-5 rerank-3@25 q:en: shown better
G4-5 rerank-3@25 q:it: shown better
G4-5 rerank-3@50 all: shown better
G4-5 rerank-3@50 same: shown better
G4-5 rerank-3@50 cross: shown better
G4-5 rerank-3@50 q:zh: shown better
G4-5 rerank-3@50 q:en: shown better
G4-5 rerank-3@50 q:it: shown better
G4-5 rerank-v5.0-pro@25: not run (no price line)
G4-5 rerank-v5.0-pro@50: not run (no price line)

Every set above holds at least 30 answerable DEV items unless it stands in a `not read (cell below 30)` line. The five short cells are those `golden.md` names (`G3-3`): no Chinese tables exist in DEV, and the machine read dropped cross-lingual table items from Chinese questions. The pooled sets `all`, `same`, `cross`, `q:zh`, `q:en` and `q:it` are all read.

## Tables (task 2)

Every table reads all 357 DEV items (280 answerable, 77 no-answer), each with the marker `m`; no item carries a reader's approval, so no group of reader-approved items is shown. A slice below 30 answerable items shows `not read (cell below 30)`.

### Arm 0 (`text-embedding-3-small` on the stored vectors of R, 42,167 chunks)

Overall and per question language (answerable DEV items):

| set | n | Recall@10 | Recall@50 | doc@1 | doc@10 | MRR | nDCG@10 |
|---|---|---|---|---|---|---|---|
| all | 280 | 0.625 | 0.786 | 0.614 | 0.871 | 0.394 | 0.436 |
| zh | 70 | 0.686 | 0.843 | 0.643 | 0.929 | 0.447 | 0.480 |
| en | 109 | 0.661 | 0.826 | 0.615 | 0.872 | 0.396 | 0.451 |
| it | 101 | 0.545 | 0.703 | 0.594 | 0.832 | 0.355 | 0.389 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Per directed pair (question language -> evidence language):

| cell | n | Recall@10 | Recall@50 | doc@1 | doc@10 | MRR | nDCG@10 |
|---|---|---|---|---|---|---|---|
| zh->zh | 15 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| en->en | 58 | 0.724 | 0.879 | 0.828 | 0.983 | 0.445 | 0.505 |
| it->it | 49 | 0.633 | 0.755 | 0.857 | 1.000 | 0.476 | 0.502 |
| zh->en | 29 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| zh->it | 26 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| en->zh | 18 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| en->it | 33 | 0.394 | 0.636 | 0.212 | 0.606 | 0.208 | 0.241 |
| it->zh | 17 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| it->en | 35 | 0.400 | 0.600 | 0.286 | 0.657 | 0.197 | 0.236 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Per category:

| category | n | Recall@10 | Recall@50 | doc@1 | doc@10 | MRR | nDCG@10 |
|---|---|---|---|---|---|---|---|
| cross_lingual | 158 | 0.570 | 0.747 | 0.456 | 0.791 | 0.327 | 0.368 |
| general | 45 | 0.889 | 0.978 | 0.800 | 0.956 | 0.630 | 0.688 |
| multi_step_calc | 24 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| table | 53 | 0.604 | 0.774 | 0.811 | 0.981 | 0.387 | 0.430 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Per type:

| type | n | Recall@10 | Recall@50 | doc@1 | doc@10 | MRR | nDCG@10 |
|---|---|---|---|---|---|---|---|
| fl | 45 | 0.889 | 0.978 | 0.800 | 0.956 | 0.630 | 0.688 |
| tv | 53 | 0.604 | 0.774 | 0.811 | 0.981 | 0.387 | 0.430 |
| cv | 24 | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) | not read (cell below 30) |
| xf | 107 | 0.617 | 0.794 | 0.449 | 0.776 | 0.352 | 0.395 |
| xt | 51 | 0.471 | 0.647 | 0.471 | 0.824 | 0.273 | 0.311 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
G3-5 rejection: high (cv, tv, xt)

No-answer AUROC per question language from the own top-1 score of each arm (cosine, BM25 or RRF score; no-answer items: zh 24, en 27, it 26; candidates on the DEV index):

| arm | zh | en | it |
|---|---|---|---|
| text-embedding-3-small | 0.857 | 0.793 | 0.794 |
| bm25-base | 0.601 | 0.785 | 0.776 |
| bm25-stemmed | 0.600 | 0.779 | 0.754 |
| rrf-bm25+text-embedding-3-small | 0.725 | 0.711 | 0.732 |
| BAAI/bge-m3 | 0.899 | 0.848 | 0.851 |
| Qwen/Qwen3-Embedding-8B | 0.871 | 0.898 | 0.880 |
| Qwen/Qwen3-Embedding-4B | 0.865 | 0.880 | 0.816 |
| voyage-4-large | 0.934 | 0.958 | 0.909 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

### Arm 1, fusion and candidates against the reference

Recall@10: the reference row gives its value on all 42,167 chunks; every other row gives the paired difference against the reference (mean and 95% bootstrap interval). Lexical arms and `rrf-bm25+text-embedding-3-small` are read against arm 0 on all chunks; the candidates and their fusions against the reference scored again on the DEV index (`voyage-finance-2` against the reference on the English chunks of the index):

| arm | all | same | cross | q:zh | q:en | q:it | en->en | it->it | it->en | en->it |
|---|---|---|---|---|---|---|---|---|---|---|
| text-embedding-3-small | 0.625 | 0.697 | 0.570 | 0.686 | 0.661 | 0.545 | 0.724 | 0.633 | 0.400 | 0.394 |
| bm25-base | -0.207 [-0.279, -0.136] | +0.139 [+0.049, +0.230] | -0.475 [-0.557, -0.392] | -0.414 [-0.543, -0.286] | -0.202 [-0.321, -0.083] | -0.069 [-0.178, +0.040] | +0.069 [-0.069, +0.224] | +0.224 [+0.102, +0.367] | -0.229 [-0.400, -0.086] | -0.273 [-0.455, -0.091] |
| bm25-stemmed | -0.257 [-0.329, -0.186] | +0.107 [+0.016, +0.197] | -0.538 [-0.620, -0.456] | -0.486 [-0.614, -0.357] | -0.229 [-0.339, -0.110] | -0.129 [-0.248, -0.010] | +0.052 [-0.086, +0.190] | +0.163 [+0.020, +0.306] | -0.314 [-0.486, -0.143] | -0.333 [-0.485, -0.182] |
| rrf-bm25+text-embedding-3-small | -0.025 [-0.079, +0.029] | +0.148 [+0.082, +0.221] | -0.158 [-0.234, -0.089] | -0.014 [-0.100, +0.071] | -0.064 [-0.156, +0.028] | +0.010 [-0.079, +0.089] | +0.138 [+0.034, +0.241] | +0.163 [+0.061, +0.265] | -0.057 [-0.200, +0.086] | -0.212 [-0.394, -0.061] |
| BAAI/bge-m3 | +0.036 [-0.021, +0.093] | +0.025 [-0.041, +0.090] | +0.044 [-0.038, +0.127] | -0.029 [-0.157, +0.100] | -0.018 [-0.101, +0.055] | +0.139 [+0.050, +0.228] | -0.034 [-0.138, +0.069] | +0.041 [-0.061, +0.143] | +0.257 [+0.086, +0.429] | +0.061 [-0.091, +0.212] |
| Qwen/Qwen3-Embedding-8B | +0.121 [+0.064, +0.179] | +0.082 [+0.016, +0.156] | +0.152 [+0.070, +0.234] | +0.100 [-0.014, +0.214] | +0.055 [-0.018, +0.128] | +0.208 [+0.109, +0.307] | +0.052 [-0.034, +0.138] | +0.102 [-0.020, +0.245] | +0.286 [+0.114, +0.457] | +0.121 [-0.061, +0.303] |
| Qwen/Qwen3-Embedding-4B | +0.043 [-0.011, +0.096] | -0.008 [-0.074, +0.057] | +0.082 [+0.006, +0.158] | +0.057 [-0.057, +0.171] | -0.018 [-0.092, +0.055] | +0.099 [+0.000, +0.198] | -0.052 [-0.155, +0.052] | +0.000 [-0.102, +0.102] | +0.171 [-0.029, +0.371] | +0.030 [-0.121, +0.182] |
| voyage-4-large | +0.282 [+0.229, +0.339] | +0.238 [+0.156, +0.320] | +0.316 [+0.234, +0.399] | +0.229 [+0.114, +0.343] | +0.275 [+0.193, +0.358] | +0.327 [+0.228, +0.426] | +0.259 [+0.155, +0.379] | +0.224 [+0.102, +0.347] | +0.429 [+0.257, +0.600] | +0.455 [+0.273, +0.636] |
| voyage-finance-2 | not applicable | not applicable | not applicable | not applicable | not applicable | not applicable | +0.172 [+0.069, +0.276] | not applicable | not applicable | not applicable |
| intfloat/multilingual-e5-large | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) | not run (dropped by G1-6) |
| rrf-bm25+BAAI/bge-m3 | -0.014 [-0.071, +0.043] | +0.156 [+0.090, +0.221] | -0.146 [-0.228, -0.063] | -0.043 [-0.143, +0.057] | -0.092 [-0.183, +0.000] | +0.089 [-0.010, +0.188] | +0.121 [+0.034, +0.224] | +0.204 [+0.102, +0.327] | +0.029 [-0.143, +0.200] | -0.273 [-0.455, -0.091] |
| rrf-bm25+Qwen/Qwen3-Embedding-8B | +0.025 [-0.036, +0.086] | +0.172 [+0.107, +0.246] | -0.089 [-0.177, +0.000] | +0.100 [-0.014, +0.214] | -0.028 [-0.110, +0.055] | +0.030 [-0.079, +0.139] | +0.155 [+0.069, +0.259] | +0.204 [+0.082, +0.327] | -0.086 [-0.286, +0.114] | -0.242 [-0.424, -0.091] |
| rrf-bm25+Qwen/Qwen3-Embedding-4B | -0.004 [-0.061, +0.057] | +0.115 [+0.049, +0.189] | -0.095 [-0.177, -0.013] | +0.029 [-0.086, +0.143] | -0.055 [-0.147, +0.028] | +0.030 [-0.079, +0.129] | +0.086 [-0.017, +0.190] | +0.143 [+0.041, +0.265] | -0.057 [-0.229, +0.114] | -0.242 [-0.424, -0.061] |
| rrf-bm25+voyage-4-large | +0.107 [+0.050, +0.168] | +0.238 [+0.164, +0.311] | +0.006 [-0.076, +0.089] | +0.157 [+0.057, +0.271] | +0.037 [-0.055, +0.128] | +0.149 [+0.040, +0.257] | +0.224 [+0.121, +0.345] | +0.286 [+0.163, +0.408] | +0.086 [-0.086, +0.257] | -0.121 [-0.273, +0.030] |
| rrf-bm25+voyage-finance-2 | not applicable | not applicable | not applicable | not applicable | not applicable | not applicable | +0.172 [+0.052, +0.293] | not applicable | not applicable | not applicable |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

The reference scored again on the DEV index (its own metrics, the base of the candidate rows):

| set | n | Recall@10 | Recall@50 | doc@1 | doc@10 | MRR | nDCG@10 |
|---|---|---|---|---|---|---|---|
| all | 280 | 0.654 | 0.811 | 0.643 | 0.882 | 0.408 | 0.455 |
| same | 122 | 0.713 | 0.844 | 0.844 | 0.975 | 0.492 | 0.538 |
| cross | 158 | 0.608 | 0.785 | 0.487 | 0.810 | 0.343 | 0.391 |
| q:zh | 70 | 0.714 | 0.843 | 0.686 | 0.943 | 0.469 | 0.504 |
| q:en | 109 | 0.679 | 0.844 | 0.633 | 0.881 | 0.411 | 0.468 |
| q:it | 101 | 0.584 | 0.752 | 0.624 | 0.842 | 0.363 | 0.406 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Stemmed variant against `bm25-base`, per set (reported only; paired Recall@10):

| set | n | Recall@10 difference |
|---|---|---|
| zh->zh | 15 | not read (cell below 30) |
| en->en | 58 | -0.017 [-0.069, +0.034] |
| it->it | 49 | -0.061 [-0.143, +0.000] |
| zh->en | 29 | not read (cell below 30) |
| zh->it | 26 | not read (cell below 30) |
| en->zh | 18 | not read (cell below 30) |
| en->it | 33 | -0.061 [-0.152, +0.000] |
| it->zh | 17 | not read (cell below 30) |
| it->en | 35 | -0.086 [-0.200, +0.029] |
| all | 280 | -0.050 [-0.079, -0.021] |
| same | 122 | -0.033 [-0.074, +0.000] |
| cross | 158 | -0.063 [-0.108, -0.025] |
| q:zh | 70 | -0.071 [-0.143, -0.014] |
| q:en | 109 | -0.028 [-0.064, +0.009] |
| q:it | 101 | -0.059 [-0.109, -0.010] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

G4-6: RRF score reported for AUROC only; not proposed as a refusal signal

Per cell, arm 0: mean cosine of the best gold chunk, and the share of answerable items whose top-1 cosine is below 0.65 (reported only):

| set | n | gold similarity | top-1 below 0.65 |
|---|---|---|---|
| zh->zh | 15 | not read (cell below 30) | not read (cell below 30) |
| en->en | 58 | 0.663 | 0.172 |
| it->it | 49 | 0.683 | 0.143 |
| zh->en | 29 | not read (cell below 30) | not read (cell below 30) |
| zh->it | 26 | not read (cell below 30) | not read (cell below 30) |
| en->zh | 18 | not read (cell below 30) | not read (cell below 30) |
| en->it | 33 | 0.620 | 0.152 |
| it->zh | 17 | not read (cell below 30) | not read (cell below 30) |
| it->en | 35 | 0.609 | 0.286 |
| all | 280 | 0.628 | 0.364 |
| same | 122 | 0.676 | 0.139 |
| cross | 158 | 0.591 | 0.538 |
| q:zh | 70 | 0.603 | 0.586 |
| q:en | 109 | 0.637 | 0.257 |
| q:it | 101 | 0.635 | 0.327 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Mean top-1 cosine of arm 0 on the no-answer items: zh 0.484, en 0.509, it 0.557.

### exp3: rerankers on the pool (top 50 of the RRF of arm 1 and arm 0)

Paired differences against the pool (mean and 95% bootstrap interval):

| arm | set | n | Recall@10 | MRR | nDCG@10 |
|---|---|---|---|---|---|
| rrf-pool | all | 280 | 0.600 | 0.373 | 0.416 |
| rrf-pool | same | 122 | 0.844 | 0.568 | 0.629 |
| rrf-pool | cross | 158 | 0.411 | 0.222 | 0.252 |
| rrf-pool | q:zh | 70 | 0.671 | 0.421 | 0.466 |
| rrf-pool | q:en | 109 | 0.596 | 0.342 | 0.392 |
| rrf-pool | q:it | 101 | 0.554 | 0.372 | 0.407 |
| rrf-pool | en->en | 58 | 0.862 | 0.503 | 0.584 |
| rrf-pool | it->it | 49 | 0.796 | 0.602 | 0.640 |
| rrf-pool | it->en | 35 | 0.343 | 0.200 | 0.227 |
| rrf-pool | en->it | 33 | 0.182 | 0.105 | 0.112 |
| rerank-3@25 | all | 280 | +0.111 [+0.075, +0.150] | +0.301 [+0.256, +0.347] | +0.259 [+0.219, +0.300] |
| rerank-3@25 | same | 122 | +0.049 [+0.016, +0.090] | +0.276 [+0.216, +0.338] | +0.226 [+0.175, +0.279] |
| rerank-3@25 | cross | 158 | +0.158 [+0.101, +0.215] | +0.321 [+0.256, +0.386] | +0.284 [+0.226, +0.346] |
| rerank-3@25 | q:zh | 70 | +0.114 [+0.043, +0.200] | +0.319 [+0.222, +0.417] | +0.265 [+0.182, +0.352] |
| rerank-3@25 | q:en | 109 | +0.119 [+0.064, +0.183] | +0.330 [+0.259, +0.402] | +0.289 [+0.224, +0.355] |
| rerank-3@25 | q:it | 101 | +0.099 [+0.050, +0.158] | +0.258 [+0.185, +0.334] | +0.222 [+0.157, +0.291] |
| rerank-3@25 | en->en | 58 | +0.034 [+0.000, +0.086] | +0.324 [+0.239, +0.412] | +0.260 [+0.191, +0.333] |
| rerank-3@25 | it->it | 49 | +0.082 [+0.020, +0.163] | +0.233 [+0.138, +0.335] | +0.203 [+0.117, +0.298] |
| rerank-3@25 | it->en | 35 | +0.086 [+0.000, +0.200] | +0.218 [+0.099, +0.350] | +0.180 [+0.078, +0.293] |
| rerank-3@25 | en->it | 33 | +0.152 [+0.030, +0.273] | +0.219 [+0.103, +0.343] | +0.210 [+0.096, +0.336] |
| rerank-3@50 | all | 280 | +0.196 [+0.150, +0.243] | +0.362 [+0.315, +0.410] | +0.328 [+0.284, +0.373] |
| rerank-3@50 | same | 122 | +0.098 [+0.049, +0.156] | +0.317 [+0.252, +0.383] | +0.270 [+0.212, +0.329] |
| rerank-3@50 | cross | 158 | +0.272 [+0.203, +0.342] | +0.397 [+0.330, +0.463] | +0.372 [+0.309, +0.436] |
| rerank-3@50 | q:zh | 70 | +0.129 [+0.057, +0.214] | +0.326 [+0.229, +0.423] | +0.279 [+0.194, +0.368] |
| rerank-3@50 | q:en | 109 | +0.229 [+0.156, +0.312] | +0.408 [+0.334, +0.482] | +0.377 [+0.309, +0.448] |
| rerank-3@50 | q:it | 101 | +0.208 [+0.139, +0.287] | +0.338 [+0.259, +0.420] | +0.308 [+0.234, +0.385] |
| rerank-3@50 | en->en | 58 | +0.069 [+0.017, +0.138] | +0.357 [+0.267, +0.450] | +0.294 [+0.218, +0.375] |
| rerank-3@50 | it->it | 49 | +0.163 [+0.061, +0.265] | +0.296 [+0.189, +0.409] | +0.272 [+0.172, +0.381] |
| rerank-3@50 | it->en | 35 | +0.200 [+0.086, +0.343] | +0.290 [+0.160, +0.427] | +0.267 [+0.145, +0.395] |
| rerank-3@50 | en->it | 33 | +0.364 [+0.212, +0.545] | +0.328 [+0.204, +0.460] | +0.348 [+0.219, +0.484] |
| rerank-v5.0-pro@25 | all | — | not run (no price line) | | |
| rerank-v5.0-pro@50 | all | — | not run (no price line) | | |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

No-answer AUROC and the false-refusal rate at a false-answer rate of at most 5% (reported only; no threshold is proposed):

| score | language | no-answer n | AUROC | false-answer rate | false-refusal rate |
|---|---|---|---|---|---|
| rerank-3@25 | all | 77 | 0.964 | 0.039 | 0.093 |
| rerank-3@25 | zh | 24 | 0.965 | 0.042 | 0.086 |
| rerank-3@25 | en | 27 | 0.977 | 0.037 | 0.037 |
| rerank-3@25 | it | 26 | 0.945 | 0.038 | 0.149 |
| rerank-3@50 | all | 77 | 0.980 | 0.039 | 0.046 |
| rerank-3@50 | zh | 24 | 0.989 | 0.042 | 0.029 |
| rerank-3@50 | en | 27 | 0.985 | 0.037 | 0.000 |
| rerank-3@50 | it | 26 | 0.961 | 0.038 | 0.089 |
| dense cosine (arm 0 top-1) | all | 77 | 0.812 | 0.039 | 0.832 |
| dense cosine (arm 0 top-1) | zh | 24 | 0.857 | 0.042 | 0.643 |
| dense cosine (arm 0 top-1) | en | 27 | 0.793 | 0.037 | 0.936 |
| dense cosine (arm 0 top-1) | it | 26 | 0.794 | 0.038 | 0.505 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Latency rerank-3: 357 calls, p50 0.24 s, p95 2.36 s per call (50 passages).


arms recorded

## Failure report (task 3, rules G4-7 and G4-8)

Script: `eval-finance/failure_report.py` on `ops/orchestrator-briefs` (sha256 ddf67cba4a1114138d21a41f308b27fd7845f99e92c68c36f5ebaf2d5edac8f2). It calls no provider and no project. It reads the arm-0 ranks, the arm-0 top 100, the export, the document map, the gold passages and the DEV half file, and writes `PRIV/exp2/misses.jsonl`: one line per arm-0 miss at rank 10 with its type, cell, gold rank, the five facts and the cause, first match wins in the registered order. The miss file and the call log are in the bucket under `exp/11-07/`.

arm-0 misses at rank 10: 105
cause value split across chunks: 0
cause wrong period or version: 21
cause cross-lingual miss: 47
cause table miss: 10
cause not retrieved at 50: 13
cause retrieved below 10: 14
misses zh->zh: 3
misses en->en: 16
misses it->it: 18
misses zh->en: 7
misses zh->it: 12
misses en->zh: 1
misses en->it: 20
misses it->zh: 7
misses it->en: 21

Causes per type and per question language (counts of arm-0 misses at rank 10):

| slice | misses | value split across chunks | wrong period or version | cross-lingual miss | table miss | not retrieved at 50 | retrieved below 10 |
|---|---|---|---|---|---|---|---|
| type fl | 5 | 0 | 0 | 0 | 0 | 1 | 4 |
| type tv | 21 | 0 | 0 | 0 | 6 | 7 | 8 |
| type cv | 11 | 0 | 0 | 0 | 4 | 5 | 2 |
| type xf | 41 | 0 | 16 | 25 | 0 | 0 | 0 |
| type xt | 27 | 0 | 5 | 22 | 0 | 0 | 0 |
| question zh | 22 | 0 | 1 | 18 | 0 | 1 | 2 |
| question en | 37 | 0 | 13 | 8 | 5 | 4 | 7 |
| question it | 46 | 0 | 7 | 21 | 5 | 8 | 5 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
G3-5 rejection: high (cv, tv, xt)

No miss falls under `value split across chunks`: every answerable DEV item has its gold quote in one chunk (task 1). Every cross-lingual miss whose top 10 holds no chunk of the gold document but holds another document of its group counts as `wrong period or version` first, by the registered order.

priority S: not confirmed by the baseline (0 of 105 misses)
priority P: confirmed (21 of 105 misses, 20%)
priority X: confirmed (47 of 105 misses, 45%)
priority T: confirmed (type cv: 4 of its 11 misses, 36%; 10 of 105 misses in all, 9.5%)

Confirmed priorities in order of count: X (47), P (21), T (10).

What the baseline cannot show. It is retrieval only, in memory, over the chunks and vectors stored in R; no answer was generated and no request went through the application. Golden v1 was drafted by one model and read by a model of the same vendor, with no human review and no independent check (gate amendment 2); an item the reader wrongly passed is still in it, and the types `cv`, `tv` and `xt` are the ones to trust least (`G3-5 rejection: high (cv, tv, xt)`). It holds no production question mix. The cells zh->zh, zh->en, zh->it, en->zh and it->zh (named short by `G3-3`) and the category `multi_step_calc` hold fewer than 30 answerable items and carry no reading. These DEV readings pick arms and explain misses; they are not the scorecard verdict.

Hand-off note (rule G4-9): `.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/handoffs/11-07-capability-gaps.md`, with the six needs of A-13 and what the baseline measured for each. Nothing was patched.

hand-off note sha256: 33ebc8564487d4f39c044353c335e42f8c2fa6dbb7ac9d06d8b35975690e5b9f

failure report recorded

## Owner checkpoint (task 4, owner step O-16)

Summary sent to the owner (counts and readings only). First: golden v1 has no human review. One model drafted it, a model of the same vendor read every item, and no person checked either. `G3-5 rejection: high (cv, tv, xt)`: the reader judged more than one in ten drafted items of these types wrong, so the frozen items of these types are the ones to trust least.

- Arm 0 (`text-embedding-3-small`, stored vectors): Recall@10 0.625 overall (zh 0.686, en 0.661, it 0.545). Same-language pairs: en->en 0.724, it->it 0.633. Cross-language pairs: en->it 0.394, it->en 0.400. Five cells hold fewer than 30 items and are not read: zh->zh, zh->en, zh->it, en->zh, it->zh.
- Shown better than arm 0 (G4-3, Recall@10, DEV index): `voyage-4-large` on every pooled set (+0.28 on `all`) and `Qwen/Qwen3-Embedding-8B` (`all`, `same`, `cross`, `q:it`); both read `worth a database profile`. `Qwen/Qwen3-Embedding-4B` (`cross` only) also reads `worth a database profile`. `BAAI/bge-m3` is better on `q:it` only and reads `not worth a database profile`. `voyage-finance-2` is better on `en->en` (+0.17) and reads `not worth a database profile`, since the rule reads only `all` and `cross`. Not run: `intfloat/multilingual-e5-large` (dropped by G1-6) and Cohere `rerank-v5.0-pro` (no price line).
- G4-2 (BM25): better on `same`, worse on `all` and `cross`; the stemmed variant is no better. G4-4: `rrf-bm25+voyage-4-large` is better on `all`; the other fusions are better on `same` and worse or no different on `cross`.
- G4-5 (`rerank-3` on the pool): better on every pooled set at K 25 and K 50 (K 50 Recall@10 +0.196 on `all`, +0.272 on `cross`).
- Refusal (G4-6, reported only): the `rerank-3@50` score gives no-answer AUROC 0.980 and a false-refusal rate of 0.046 at a false-answer rate of at most 5%. The arm-0 cosine gives 0.812 and 0.832. Among answerable items, 36% have a top-1 cosine below 0.65 (54% of cross-language items).
- Misses: 105 arm-0 misses at rank 10. Causes: cross-lingual 47, wrong period or version 21, retrieved below 10 14, not retrieved at 50 13, table 10, value split 0. Priorities confirmed: X, P, T. S is not confirmed.
- Spend: exp2 $2.94 of $5.00, exp3 $0.41 of $5.00.
- Hand-off note: `handoffs/11-07-capability-gaps.md` (sha256 in the line above).

Later waves the owner chooses from (`11-PLAN-INDEX.md`, "Still later"), each with what the baseline says about it:
1. Site route tracer and the query-side ladder on R (v2 dense, lexical, BM25, reranker): G4-2 shows BM25 worse across languages and better within one language; G4-4 shows `rrf-bm25+voyage-4-large` better on `all`; G4-5 shows `rerank-3` better on every pooled set.
2. Organisation L, the second ingest: nothing measured.
3. Terminology (three-language dictionary, lexical dictionary arm, expansion arms): `priority X` confirmed (47 of 105).
4. Tables (row serialisation, header repeat, table lookup), quantity tokens, calculation tool and check: `priority S` not confirmed; `priority T` confirmed (type `cv`).
5. Query translation, the translated refusal floor, document translation: `priority X` confirmed. The corpus line `languages at or below 20% of documents: none` means today's 20% rule fires for no language.
6. Embedding on the site, the `voyage-finance-2` binding, a reranker on the site, `RAG_REGISTRY_TEXTS`: `worth a database profile` for `voyage-4-large`, `Qwen/Qwen3-Embedding-8B` and `Qwen/Qwen3-Embedding-4B`; `voyage-finance-2` better on `en->en`; `rerank-3` better (G4-5).
7. Section rules and attributes for annual reports, fine-tuning, the finance system prompt: `priority P` confirmed (21 of 105).
8. The reviewer's real set, Reference B, the scorecard registration, reads and verdict, the settings decision and go-live: nothing measured. The verdict needs the reviewer's real set, and that needs a computer.
9. Chinese issuers' reports when a route is admitted; a Docling sidecar host; `myrag-staging`: nothing measured. The Chinese-evidence cells are short because DEV has no Chinese tables.

The later waves end in the finance scorecard against the general default configuration. That scorecard needs the reviewer's real set, which needs a computer. These DEV comparisons pick arms and explain misses; they are not that verdict. The scorecard's slice design stays open. With six pair slices and the 0.02 band, a slice needs 51 or more gated items to survive one lost item. The ways through (more items per pair, fewer pairs in the verdict, a minimum slice size from the milestone, a wider registered band) are decided when the scorecard is planned, not here.

scorecard slice design: open (D-40)

Executor's recommended order of the later waves, from the evidence above: 1 (the site route tracer and query-side ladder, needed to measure any arm through the application), 6 (embedding and reranker on the site: the largest measured gains, `voyage-4-large`, `Qwen/Qwen3-Embedding-8B` and `rerank-3`), 3 (terminology: `priority X`, 47 of 105 misses), 5 (query translation: `priority X`; the 20% rule fires for no language), 7 (section rules and attributes: `priority P`, 21 of 105), 4 (tables and quantities: `priority T` through type `cv`; `priority S` not confirmed), 2 (organisation L: nothing measured), 8 (the reviewer's real set and the scorecard verdict), 9 (Chinese issuers, Docling host, staging: nothing measured).

owner checkpoint recorded [owner 2026-12-06T11:43, words as relayed by the orchestrator: the owner is away and the sessions should proceed on their own recommendations; relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm). The wave order 1, 6, 3, 5, 7, 4, 2, 8, 9 is an orchestrator decision under that standing authority, on the executor's recommendation above, not an owner signature; the owner may overturn it. Planning only: no paid run above $3 and no live step that needs the owner's phrase.]
