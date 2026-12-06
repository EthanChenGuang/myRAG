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
