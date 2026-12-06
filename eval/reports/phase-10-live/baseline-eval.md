# Phase 10 legal baseline evaluation (plan 10-07)

Live record of plan 10-07 (SITE-09, SITE-10; rules G4-1 to G4-8, G5-10, V-11 to V-14). Counts, metrics, spend and readings only; no question, answer, quote or corpus text. Items, exported chunks, vectors, rankings and raw results stay under `eval/golden/private/legal/` (git-ignored), the session scratch directory and, at task 4, the private `eval-artifacts` bucket of the legal project.

## Task 1: registration check and export

Target check (2026-12-05T23:14Z, before the first call): the reference equals the legal reference of plan 10-01 (sha256 prefix `aa0159ea`) and is neither the production nor the medical reference. Passed.

gate commit: d0485a331d4d04a9dcf2210be5fd6f2a33db8390 (last commit of `10-GATES.md`, 2026-12-05T22:39:52Z, Amendment 1)
Registration proof (rule V-12): `phase10_checks.py pushed` ok at `c5aa33f4` on `origin/exec/10-07` (gates, configs and checks committed and on the remote branch); the price file is registered with this record (`pushed --registered eval/reports/phase-10-live/prices-10-07.md`). Each script of step OS-07-1 writes its own starting commit (`run-head.txt`) before its first call.
decision 12: approved (`phase10_checks.py decisions 12=approved`: ok). `stop-answers --plan 10-07`: ok.

golden version: v1 (frozen 2026-12-05T23:11Z, plan 10-06)
golden sha256: 2e4bffbb5fa3deab0daa4463e801d18db9aa9173e00161796a1ec4d6265467dd
dev file sha256: 88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8 (downloaded from `eval-artifacts/legal-golden/v1/dev/`; the download's SHA-256 equals the freeze record)
dev items loaded: 293 of 293
Only `split: dev` items are loaded: the loader raises on any other split; the TEST half was not downloaded or opened. No entry in `eval/decisions/test-split-ledger.jsonl` is needed (D-15).
DEV items: 233 answerable, 60 no-answer (15 per refusal kind). By type: rule_lookup 60, norm_reference 27, multi_unit 30, point_in_time 26, definition 30, decision 30, paraphrase 30. By tier (answerable): A 41, B 121, C 41, D 30.
gold quote not contained in a single exported chunk: 0 of 233 answerable items (each quote is found, whitespace and case folded, in one chunk of the named document version)

### Export

Read-only queries through the Management API (`/database/query` with `read_only: true`), 63 pages of at most 1,000 rows, plus 5 schema and count reads; no write to the database. Every call is one line in `operations.md` (purpose `10-07 export`).

exported chunks: 62797 (41,878 of the 677 current document versions, 20,919 of the 22 superseded versions of the Tier A-hist acts)
stored baseline vectors: 41878 (`text-embedding-3-small`, 1,536 dimensions; every current chunk has one, no superseded chunk has one, as D-58 removes them at publish)
documents in the document map: 699 (677 current, 22 superseded); every document joined to its manifest group by source key and version rank
chunk tokens (`cl100k_base`): 15,682,333 in all (current 11,377,045, superseded 4,305,288); 41,777 distinct chunk texts, 12,529,320 tokens
Columns exported: chunk id, document id, lineage, version, current flag, source key, document name, document and chunk validity dates, chunk index, section path, content, tenant key, chunk kind, chunking profile, stored vector. Files: `eval/golden/private/legal/exp2/chunks.jsonl`, `vectors-baseline.npy`, `document-map.jsonl` (keys `document_id`, `document_name`, `source_key`, `group_id`, plus lineage, version, current flag, tier, split and manifest dates), `token-counts.json`.

The index scored is the whole legal corpus as the site serves it (all splits' documents), as in production; only the questions are restricted to DEV. Candidate set per item: the current chunks; for `point_in_time` items the current and the superseded chunks (`version@1` scored).

### Egress (rule G5-10)

Register `eval/reports/phase-10-live/egress.md` rows E-01 to E-05 read verified (no `not verified`); README lines `decision 32 (i) E-01: yes` to `decision 32 (i) E-05: yes`.

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed
egress E-05: allowed

registered before run

## Task 2: arms 0, 1, exp2 and exp3 (owner-started step OS-07-1)

Prepared without any paid call (rule V-13). Scripts in the session scratch directory `S=/tmp/claude-0/s/053731605885/scratchpad/s` (copies under `eval/golden/private/legal/exp2/scripts/`, private): `exp2.py` (sha256 prefix `cf6807466e58`), `exp3.py` (`f47c4d4528c7`), shared `common.py` (`71685a360ab8`), `providers.py` (`30365538fb73`), `bm25.py` (`e87bb9e2f4a0`). Each script writes `run-head.txt` in its own private directory when it starts, then refuses to go on unless `eval/golden/private/legal/preflight/preflight-OS-07-1.txt` ends with `ok preflight`; it refuses a cap above its own ($3.00, $10.00) and reserves every batch or rerank call against the cap before sending it (local token count x 1.05; for exp2 also the whole candidate before its first call). Usage lines (`step` `OS-07-1`, `reported_by` `response`, quantity from the provider's `usage` field, no price) are appended as each paid call returns; a response without usage tokens stops the arm. Requests carry a placeholder key; the proxy injects the real one.

Design (registered here before the run):
- Arm 0: cosine over the stored `text-embedding-3-small` vectors of the current chunks; the 3,662 superseded chunk texts that have no stored vector (needed only by `point_in_time` items) and the 293 questions are embedded with the same model through OpenRouter (rows E-01, E-02).
- Arm 1: BM25 (k1 1.2, b 0.75) over Snowball Italian stems of lowercase words, statistics over all exported chunks; local.
- exp2 candidates, in the order of the frozen list: `BAAI/bge-m3` and `Qwen/Qwen3-Embedding-8B` (first 1,024 dimensions, re-normalised; query side with a one-line retrieval instruction) on DeepInfra (E-03), `voyage-law-2` and `voyage-4-large` (1,024; `input_type` query or document) on Voyage (E-04). Each distinct chunk text is embedded once. `dlicari/distil-ita-legal-bert`: not run (dropped by G1-5).
- Fusions: RRF (k 60, top 100 of each list) of arm 1 with arm 0, and of arm 1 with the best candidate (highest Recall@10, then unit@10).
- exp3: Voyage `rerank-3` and `rerank-3-lite` (E-04) and `local_bm25` (pool statistics, local) on the top 50 of both RRF pools; K = 25 is the top 25 of the pool ordered by the scores of the K = 50 call (pointwise scores; no second call). Cohere `rerank-v5.0-pro` (E-05): not run (no Cohere key is reachable through the proxy of the session, and the vendor page shows no price for the model). Voyage `rerank-2.5` (R5): not run (optional arm, not added by the owner).
- Metrics on the 233 answerable items, overall and per tier and type: doc@1 and doc@10 (manifest group of the gold document), unit@10 (a chunk of the gold article in the asked version), Recall@10 and Recall@50 (share of gold evidences with a gold chunk in the top k; a gold chunk is a chunk of the asked version holding the quote), MRR (top 50), nDCG@10 (gain 1 for the first chunk that finds each evidence); `version@1` on `point_in_time` items (the top-ranked chunk of the gold article is of the past version the question asks for; candidate set includes the superseded versions); `ref_exact@1` on `norm_reference` items. Refusal: AUROC of the top score, answerable against the 60 no-answer items, and the false-refusal rate at a false-answer rate of at most 5%, from dense cosine (arm 0), from the rerank score and (reported only) from the RRF score. Paired differences: 10,000 bootstrap resamples, seed 20261128, the same resamples for every arm.

Estimate (price file, `estimate total OS-07-1: $5.53` as an upper bound of every component): under the caps exp2 projects $1.88 (`voyage-4-large`, reserved at $1.61, would cross $3.00 after `voyage-law-2` and reads `not run (cap)`), exp3 at most $2.09; OS-07-1 at most $3.97 at list price. The step is in List 2 (owner-started) and its estimate is above $3.00, so it waits for the owner.

Tested offline on 2026-12-05 in fake mode (no network, output in the scratch directory): both scripts ran end to end, the arms list, `results.json`, `ranks.jsonl`, `usage.jsonl` and `run-head.txt` were written in the shapes the check helper reads; a real start without the saved preflight refused. A dry run of the preflight at `5b02e0af` printed `ok preflight`; it was kept in the scratch directory only.

step OS-07-1: prepared (start phrase `start OS-07-1`)

Commands of step OS-07-1, in this order, from `/home/user/myRAG` on branch `exec/10-07`:
1. Preflight: `mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step OS-07-1 --record eval/reports/phase-10-live/baseline-eval.md --prices eval/reports/phase-10-live/prices-10-07.md --decisions 12=approved --egress E-01 E-02 E-03 E-04 E-05 --must-allow E-01 E-02 | tee eval/golden/private/legal/preflight/preflight-OS-07-1.txt` (go on only when its last line reads `ok preflight`)
2. `/tmp/claude-0/s/053731605885/scratchpad/s/venv/bin/python -I /tmp/claude-0/s/053731605885/scratchpad/s/exp2.py --cap 3.00`
3. `/tmp/claude-0/s/053731605885/scratchpad/s/venv/bin/python -I /tmp/claude-0/s/053731605885/scratchpad/s/exp3.py --cap 10.00`

Deviation from the command form of the plan (`python3 -I "$S/exp2.py"`): the interpreter is the scratch virtual environment's (`numpy` 2.2.6, `tiktoken` 0.9.0, `tokenizers` 0.21.1, `snowballstemmer` 2.2.0, `huggingface_hub` 0.30.2, all scratch only); the system Python has none of them. Nothing is added to the repository.

Rebuild steps (for a fresh session, if the scratch directory is lost before the owner's start): the five scripts are on `ops/orchestrator-briefs` under `eval-legal/phase-10/scripts/` (commit `76a93f93`; no key, no corpus or item text). In a new scratch directory `S`: copy them into `$S`; `uv venv $S/venv && uv pip install --python $S/venv/bin/python numpy==2.2.6 tiktoken==0.9.0 snowballstemmer==2.2.0 tokenizers==0.21.1 huggingface_hub==0.30.2`; download the four tokenizer files into `$S` as `tok-voyageai_voyage-law-2.json`, `tok-voyageai_voyage-4-large.json`, `tok-BAAI_bge-m3.json`, `tok-Qwen_Qwen3-Embedding-8B.json` from `https://huggingface.co/<model>/resolve/main/tokenizer.json` (row E-08, download only); then re-make the private inputs with the task 1 export (DEV half from the bucket with its hash checked, the 63-page read-only export, the manifest download, the document map, `vectors-baseline.npy`, `token-counts.json`), each call logged in `operations.md`. The commands of the step are then the same with the new `$S`.

## Step OS-07-1: run

owner started OS-07-1: 2026-12-06T08:57

The owner typed "start OS-07-1" in this executor session at 2026-12-06T08:57Z; the session then ran the preflight and the two commands of the step in that session.

Run notes (all spend below is in the usage files):
- First start 2026-12-06T08:58:04Z: arm 0 and `bge-m3` completed; during `voyage-law-2` (6th batch) a connection reset of the proxy tunnel ended the run (exit 1). The script's retry covered HTTP and URL errors only. Fix, scratch only: `providers.py` also retries a reset connection; `exp2.py` saves its vector cache when an exception ends a candidate. 
- Second start 09:10:59Z: killed by the container's memory limit while loading the cache (the loader re-read the whole cached array once per row). Fix, scratch only: the array is read once. No call was made by this start.
- Third start 09:21:20Z: completed at about 10:03Z. Arm 0 and `bge-m3` came from their caches (no second call); 4 batches of `voyage-law-2` that had been paid but not cached were sent again (134,496 tokens, $0.0161, counted).
- exp3 started 10:03Z and completed 10:11Z without error.
- Script hashes after the fixes: `exp2.py` `2eb7ce5e5ed1`, `providers.py` `3438dcf3b0cb` (the others unchanged); no metric, arm, order, cap or reading changed. Both scripts wrote `run-head.txt` `d39380e404f5ead42a7f4f5c7e9013764085f130` (the commit with the owner's start line, gates and price file).

exp2 spend: $1.90
exp3 spend: $1.06
actual OS-07-1: $2.96

exp2 usage: 1,026 lines (`text-embedding-3-small` 1,257,369 tokens $0.0251; `bge-m3` 9,987,758 $0.0999; `voyage-law-2` 13,680,060 $1.6416; `Qwen3-Embedding-8B` 13,036,735 $0.1304). exp3 usage: 1,172 lines (`rerank-3` 15,127,854 tokens $0.7564; `rerank-3-lite` 15,127,854 $0.3026). List prices; Voyage's free tokens not counted.

golden v1 human review: none (Amendment 1, owner decision 47)
G3-5 machine errors: high (point_in_time)

Golden v1 was read by one machine reader, with no human review (Amendment 1); the point_in_time type had a high machine error rate (17 of 59 read items dropped), and its DEV slice holds 26 items, below the floor of 30. Its readings below are shown but carry that weight.

## Step OS-07-1: results

### Arms

| arm | paid | status |
|---|---|---|
| arm0 text-embedding-3-small (stored vectors) | yes | run |
| arm1 BM25 Italian stemming (local) | no | run |
| dlicari/distil-ita-legal-bert | no | not run (dropped by G1-5) |
| BAAI/bge-m3 | yes | run |
| voyage-law-2 | yes | run |
| voyage-4-large | yes | not run (cap) |
| Qwen/Qwen3-Embedding-8B | yes | run |
| RRF arm1 + arm0 | no | run |
| RRF arm1 + voyage-law-2 | no | run |
| Voyage rerank-3 | yes | run |
| Voyage rerank-3-lite | yes | run |
| Cohere rerank-v5.0-pro | yes | not run (no Cohere key is reachable through the proxy of the session, and the vendor page shows no price for the model) |
| Voyage rerank-2.5 | yes | not run (optional arm R5, not added by the owner) |
| local_bm25 (pool statistics) | no | run |

### Arm 0 (G4-1), DEV answerable items

| slice | n | doc@1 | doc@10 | unit@10 | Recall@10 | Recall@50 | MRR | nDCG@10 | version@1 | ref_exact@1 |
|---|---|---|---|---|---|---|---|---|---|---|
| all | 233 | 0.884 | 0.944 | 0.906 | 0.861 | 0.948 | 0.687 | 0.713 | 0.115 | 0.741 |
| tier:A | 41 | 0.829 | 0.902 | 0.878 | 0.793 | 0.902 | 0.624 | 0.620 | 0.115 | 1.000 |
| tier:B | 121 | 0.893 | 0.942 | 0.926 | 0.901 | 0.967 | 0.759 | 0.786 |  | 0.684 |
| tier:C | 41 | 0.878 | 0.951 | 0.927 | 0.878 | 0.976 | 0.662 | 0.693 |  | 0.857 |
| tier:D | 30 | 0.933 | 1.000 | 0.833 | 0.767 | 0.900 | 0.519 | 0.576 |  |  |
| type:decision | 30 | 0.933 | 1.000 | 0.833 | 0.767 | 0.900 | 0.519 | 0.576 |  |  |
| type:definition | 30 | 0.867 | 0.933 | 0.933 | 0.867 | 0.933 | 0.699 | 0.738 |  |  |
| type:multi_unit | 30 | 0.900 | 1.000 | 1.000 | 0.900 | 0.967 | 0.742 | 0.732 |  |  |
| type:norm_reference | 27 | 0.852 | 0.889 | 0.889 | 0.889 | 0.963 | 0.758 | 0.788 |  | 0.741 |
| type:paraphrase | 30 | 0.867 | 0.933 | 0.867 | 0.867 | 1.000 | 0.552 | 0.620 |  |  |
| type:point_in_time | 26 | 0.731 | 0.846 | 0.808 | 0.673 | 0.846 | 0.604 | 0.552 | 0.115 |  |
| type:rule_lookup | 60 | 0.950 | 0.967 | 0.950 | 0.950 | 0.983 | 0.809 | 0.843 |  |  |

Refusal (233 answerable, 60 no-answer), top dense cosine: AUROC 0.688, false-refusal rate at a false-answer rate of at most 5%: 0.953

### Arm 1 (G4-2), same items

| slice | n | doc@1 | doc@10 | unit@10 | Recall@10 | Recall@50 | MRR | nDCG@10 | version@1 | ref_exact@1 |
|---|---|---|---|---|---|---|---|---|---|---|
| all | 233 | 0.725 | 0.906 | 0.807 | 0.747 | 0.826 | 0.564 | 0.593 | 0.462 | 0.481 |
| tier:A | 41 | 0.732 | 0.902 | 0.805 | 0.732 | 0.841 | 0.491 | 0.520 | 0.462 | 1.000 |
| tier:B | 121 | 0.711 | 0.868 | 0.777 | 0.736 | 0.802 | 0.621 | 0.636 |  | 0.421 |
| tier:C | 41 | 0.610 | 0.951 | 0.829 | 0.732 | 0.829 | 0.443 | 0.497 |  | 0.571 |
| tier:D | 30 | 0.933 | 1.000 | 0.900 | 0.833 | 0.900 | 0.601 | 0.652 |  |  |
| type:decision | 30 | 0.933 | 1.000 | 0.900 | 0.833 | 0.900 | 0.601 | 0.652 |  |  |
| type:definition | 30 | 0.767 | 1.000 | 0.967 | 0.900 | 0.933 | 0.617 | 0.680 |  |  |
| type:multi_unit | 30 | 0.767 | 1.000 | 0.967 | 0.783 | 0.833 | 0.726 | 0.676 |  |  |
| type:norm_reference | 27 | 0.556 | 0.963 | 0.852 | 0.852 | 0.889 | 0.597 | 0.657 |  | 0.481 |
| type:paraphrase | 30 | 0.400 | 0.567 | 0.267 | 0.233 | 0.433 | 0.143 | 0.161 |  |  |
| type:point_in_time | 26 | 0.731 | 0.846 | 0.808 | 0.712 | 0.827 | 0.505 | 0.518 | 0.462 |  |
| type:rule_lookup | 60 | 0.817 | 0.933 | 0.850 | 0.833 | 0.900 | 0.660 | 0.699 |  |  |

Refusal, top BM25 score: AUROC 0.705, false-refusal rate at false-answer rate at most 5%: 0.845

### Dense, BM25 and fusion arms against arm 0 (overall; paired differences, 95% interval)

| arm | doc@1 | doc@10 | unit@10 | Recall@10 | Recall@50 | MRR | nDCG@10 | AUROC | FR@FA≤5% |
|---|---|---|---|---|---|---|---|---|---|
| arm 0 `text-embedding-3-small` (stored vectors) | 0.884 | 0.944 | 0.906 | 0.861 | 0.948 | 0.687 | 0.713 | 0.688 | 0.953 |
| arm 1 BM25, Italian stemming | 0.725 | 0.906 | 0.807 | 0.747 | 0.826 | 0.564 | 0.593 | 0.705 | 0.845 |
| `BAAI/bge-m3` | 0.837 | 0.979 | 0.906 | 0.869 | 0.933 | 0.710 | 0.735 | 0.848 | 0.704 |
| `voyage-law-2` | 0.914 | 0.974 | 0.931 | 0.891 | 0.961 | 0.752 | 0.774 | 0.791 | 0.768 |
| `Qwen/Qwen3-Embedding-8B` @1024 | 0.914 | 0.983 | 0.923 | 0.891 | 0.942 | 0.767 | 0.783 | 0.880 | 0.459 |
| RRF arm 1 + arm 0 | 0.850 | 0.974 | 0.871 | 0.833 | 0.948 | 0.659 | 0.689 | 0.740 | 1.000 |
| RRF arm 1 + `voyage-law-2` (best candidate) | 0.850 | 0.979 | 0.897 | 0.861 | 0.948 | 0.669 | 0.703 | 0.717 | 1.000 |

| arm | Recall@10 diff | reading | doc@1 diff | reading | unit@10 diff | reading |
|---|---|---|---|---|---|---|
| arm 1 BM25, Italian stemming | -0.114 [-0.170, -0.058] | shown worse | -0.159 [-0.219, -0.099] | shown worse | -0.099 [-0.150, -0.047] | shown worse |
| `BAAI/bge-m3` | +0.009 [-0.036, +0.054] | no difference shown | -0.047 [-0.103, +0.009] | no difference shown | +0.000 [-0.043, +0.043] | no difference shown |
| `voyage-law-2` | +0.030 [-0.009, +0.069] | no difference shown | +0.030 [-0.009, +0.069] | no difference shown | +0.026 [-0.009, +0.060] | no difference shown |
| `Qwen/Qwen3-Embedding-8B` @1024 | +0.030 [-0.009, +0.069] | no difference shown | +0.030 [-0.017, +0.077] | no difference shown | +0.017 [-0.021, +0.056] | no difference shown |
| RRF arm 1 + arm 0 | -0.028 [-0.067, +0.011] | no difference shown | -0.034 [-0.073, +0.004] | no difference shown | -0.034 [-0.073, +0.000] | no difference shown |
| RRF arm 1 + `voyage-law-2` (best candidate) | +0.000 [-0.043, +0.043] | no difference shown | -0.034 [-0.086, +0.017] | no difference shown | -0.009 [-0.047, +0.030] | no difference shown |

Slices with at least 30 items where a candidate is shown worse than arm 0 on Recall@10, doc@1 or unit@10: `BAAI/bge-m3`: type:definition; `voyage-law-2`: none; `Qwen/Qwen3-Embedding-8B` @1024: none

### Rerankers (G4-5), on the top 50 of each RRF pool; paired differences against the pool order

| reranker @ pool @ K | Recall@10 | MRR | nDCG@10 | Recall@10 diff | MRR diff | nDCG@10 diff | AUROC (rerank score) | FR@FA≤5% |
|---|---|---|---|---|---|---|---|---|
| RRF(arm 1, arm 0) (pool, RRF score) | 0.833 | 0.659 | 0.689 | | | | 0.740 (reported only) | 1.000 (reported only) |
| rerank-3 @ RRF(arm 1, arm 0) @ K25 | 0.910 | 0.874 | 0.874 | +0.077 [+0.045, +0.112] shown better | +0.215 [+0.173, +0.259] shown better | +0.185 [+0.150, +0.223] shown better | 0.955 | 0.305 |
| rerank-3 @ RRF(arm 1, arm 0) @ K50 | 0.931 | 0.894 | 0.894 | +0.099 [+0.064, +0.137] shown better | +0.235 [+0.191, +0.282] shown better | +0.206 [+0.167, +0.248] shown better | 0.960 | 0.288 |
| rerank-3-lite @ RRF(arm 1, arm 0) @ K25 | 0.910 | 0.859 | 0.860 | +0.077 [+0.045, +0.112] shown better | +0.200 [+0.158, +0.244] shown better | +0.171 [+0.137, +0.208] shown better | 0.953 | 0.296 |
| rerank-3-lite @ RRF(arm 1, arm 0) @ K50 | 0.931 | 0.882 | 0.883 | +0.099 [+0.064, +0.137] shown better | +0.223 [+0.179, +0.269] shown better | +0.194 [+0.157, +0.234] shown better | 0.956 | 0.283 |
| local_bm25 @ RRF(arm 1, arm 0) @ K25 | 0.721 | 0.478 | 0.517 | -0.112 [-0.161, -0.064] shown worse | -0.181 [-0.229, -0.135] shown worse | -0.172 [-0.215, -0.130] shown worse | 0.575 | 0.854 |
| local_bm25 @ RRF(arm 1, arm 0) @ K50 | 0.594 | 0.420 | 0.438 | -0.238 [-0.300, -0.178] shown worse | -0.238 [-0.289, -0.189] shown worse | -0.251 [-0.298, -0.204] shown worse | 0.590 | 0.850 |
| RRF(arm 1, voyage-law-2) (pool, RRF score) | 0.861 | 0.669 | 0.703 | | | | 0.717 (reported only) | 1.000 (reported only) |
| rerank-3 @ RRF(arm 1, voyage-law-2) @ K25 | 0.916 | 0.885 | 0.882 | +0.056 [+0.030, +0.086] shown better | +0.215 [+0.171, +0.261] shown better | +0.179 [+0.144, +0.216] shown better | 0.959 | 0.288 |
| rerank-3 @ RRF(arm 1, voyage-law-2) @ K50 | 0.946 | 0.902 | 0.904 | +0.086 [+0.054, +0.122] shown better | +0.233 [+0.188, +0.280] shown better | +0.202 [+0.164, +0.241] shown better | 0.963 | 0.279 |
| rerank-3-lite @ RRF(arm 1, voyage-law-2) @ K25 | 0.912 | 0.874 | 0.869 | +0.052 [+0.028, +0.079] shown better | +0.204 [+0.162, +0.248] shown better | +0.166 [+0.133, +0.201] shown better | 0.955 | 0.288 |
| rerank-3-lite @ RRF(arm 1, voyage-law-2) @ K50 | 0.942 | 0.889 | 0.891 | +0.082 [+0.049, +0.116] shown better | +0.220 [+0.176, +0.265] shown better | +0.188 [+0.152, +0.225] shown better | 0.956 | 0.279 |
| local_bm25 @ RRF(arm 1, voyage-law-2) @ K25 | 0.700 | 0.471 | 0.503 | -0.161 [-0.210, -0.114] shown worse | -0.199 [-0.245, -0.154] shown worse | -0.199 [-0.239, -0.161] shown worse | 0.547 | 0.901 |
| local_bm25 @ RRF(arm 1, voyage-law-2) @ K50 | 0.588 | 0.422 | 0.436 | -0.273 [-0.328, -0.217] shown worse | -0.248 [-0.297, -0.201] shown worse | -0.267 [-0.311, -0.224] shown worse | 0.564 | 0.897 |

Refusal from the dense cosine (arm 0 top score): AUROC 0.688, false-refusal rate at a false-answer rate of at most 5% 0.953.

Latency per call (seconds): rerank-3 p50 0.176, p95 0.306 (586 calls at K = 50); rerank-3-lite p50 0.154, p95 0.247 (586 calls at K = 50); local_bm25 p50 0.005, p95 0.012 (586 calls at K = 50). K = 25 has no call of its own (the K = 50 scores, pointwise).

version@1 (26 `point_in_time` items, superseded versions in the candidate set): arm 0 0.115; arm 1 BM25, Italian stemming 0.462; `BAAI/bge-m3` 0.308; `voyage-law-2` 0.308; `Qwen/Qwen3-Embedding-8B` @1024 0.231; RRF arm 1 + arm 0 0.308; RRF arm 1 + `voyage-law-2` (best candidate) 0.577

Note on the tables: the `all` rows' version@1 and ref_exact@1 are means over the 26 `point_in_time` and the 27 `norm_reference` items only, not over 233.

### Readings

G4-1: arm 0 table and refusal line under "Arm 0 (G4-1)" above; Recall@10 0.861, doc@1 0.884, unit@10 0.906, version@1 0.115; no threshold.
G4-2: arm 1 table under "Arm 1 (G4-2)" above; shown worse than arm 0 on Recall@10 (-0.114 [-0.170, -0.058]), doc@1 and unit@10.
G4-3: worth a database profile: `BAAI/bge-m3` no (not shown better on Recall@10 or unit@10, and shown worse in the definition slice, 30 items); `voyage-law-2` no (no difference shown on Recall@10 or unit@10); `Qwen/Qwen3-Embedding-8B` @1024 no (no difference shown on Recall@10 or unit@10); `voyage-4-large` not run (cap). Spend $1.90 of $3.00.
G4-4: RRF arm 1 + arm 0 against arm 0: Recall@10 -0.028 [-0.067, +0.011], no difference shown; RRF arm 1 + `voyage-law-2` against arm 0: Recall@10 +0.000 [-0.043, +0.043], no difference shown (doc@1 and unit@10 no difference shown for both).
G4-5: rerank table under "Rerankers (G4-5)" above: `rerank-3` and `rerank-3-lite` shown better than the pool on Recall@10, MRR and nDCG@10 on both pools at K 25 and 50 (best: `rerank-3` on RRF(arm 1, `voyage-law-2`) at K 50, Recall@10 0.946, +0.086); refusal from the rerank score AUROC 0.953 to 0.963 and false-refusal rate 0.279 to 0.305 at a false-answer rate of at most 5%, against 0.688 and 0.953 from the dense cosine; `local_bm25` shown worse; latency p50 0.18 s, p95 0.31 s (`rerank-3`). Cohere and `rerank-2.5` not run (reasons in the arms table). Spend $1.06 of $10.00.
G4-6: RRF score reported for AUROC only; not proposed as a refusal signal

## Task 3: failure report and capability priorities

Misses: the answerable DEV items whose arm-0 gold rank (best rank of a gold chunk in the top 50, `exp2/ranks.jsonl`) is null or above 10; one line each in `eval/golden/private/legal/exp2/misses.jsonl` with the three facts rule G4-7 reads (`wrong_version_in_top10`, `norm_reference`, `quote_in_single_chunk`), saved by `exp2.py` in `arm0-facts.jsonl`, and the cause in the registered order, first match wins.

arm-0 misses at rank 10: 26
cause wrong version: 0
cause reference not matched: 3
cause unit split: 0
cause not retrieved at 50: 9
cause retrieved below 10: 14
cause other: 0

Per question type (misses of the type / answerable items of the type): rule_lookup 3/60 (not retrieved at 50 1, retrieved below 10 2); norm_reference 3/27 (reference not matched 3); multi_unit 0/30; point_in_time 5/26 (retrieved below 10 2, not retrieved at 50 3); definition 4/30 (retrieved below 10 2, not retrieved at 50 2); decision 7/30 (retrieved below 10 4, not retrieved at 50 3); paraphrase 4/30 (retrieved below 10 4).

Capabilities (rule G4-8; GAP-ANALYSIS.md: A unit integrity, B version awareness, C reference resolution), in order of count:
capability C: confirmed (reference not matched 3 of 26 misses, 11.5%; and 3 of 3 norm_reference misses, 100%)
capability A: not confirmed by the baseline (unit split 0 of 26)
capability B: not confirmed by the baseline (wrong version 0 of 26; no type at 30%)

What the baseline cannot show:
- The cause of C is assigned by the registered order: every norm_reference miss reads "reference not matched", whatever else happened, and the count is 3, so its confirmation rests on 3 items.
- Capability B reads only rank-10 misses. version@1 is a separate reading: with the superseded versions in the candidate set, arm 0 puts the asked past version of the article first on 3 of 26 point_in_time items (0.115; BM25 0.462). The misses rule does not see that, because a current-version chunk of the article in the top 10 counts as a hit for the current half of the question. G4-8 is applied as registered; the version@1 reading is reported beside it for the owner.
- Retrieval level only, in memory, on the DEV half of a machine-read set (no human review, Amendment 1); no production question mix; the slices hold 26 to 60 items.
- Unit split reads 0 because every frozen quote fits in one chunk; the drafting kept quotes under 60 words, so the set cannot show splits of longer units.

failure report recorded

## Task 4: upload and owner checkpoint

Target check (2026-12-06T10:12Z): passed (reference prefix `aa0159ea`, not production, not medical). Uploaded to the private bucket `eval-artifacts`, prefix `legal-eval/10-07/`: every file of `exp2/`, `exp3/` and `preflight/` except `vectors-baseline.jsonl` (the same vectors as `vectors-baseline.npy`), text files gzipped, files over 45 MB in parts, with `MANIFEST.json` (SHA-256 of each uploaded file); 56 calls, all 200; the 32 files under 5 MB downloaded again with equal SHA-256. Lines in `operations.md` (purpose `10-07 upload`).
exp1 (plan 10-03): not uploaded. Its private files lived only in the container of plan 10-03, which no longer exists, and nothing of them was in the bucket; the script `exp1.py` is on `ops/orchestrator-briefs` (`bec77ef4`) and its results are in `exp1.md`. Regenerating them would repeat paid step OS-03-2; not done.

Summary sent to the owner and the orchestrator (2026-12-06):
- Golden v1 DEV, 293 items (233 answerable), machine-read only (Amendment 1); `G3-5 machine errors: high (point_in_time)`: that type lost 17 of 59 read items and its DEV slice has 26 items (Recall@10 0.673, version@1 0.115 for arm 0), so its readings are the weakest in the record.
- Baseline (arm 0, `text-embedding-3-small` as stored): Recall@10 0.861, doc@1 0.884, unit@10 0.906; refusal from dense cosine AUROC 0.688, false refusals 95% at 5% false answers.
- Dense candidates: none shown better than arm 0 (`voyage-law-2` and Qwen3-8B +0.030 [-0.009, +0.069]); none worth a database profile by G4-3; `voyage-4-large` not run (cap). BM25 alone shown worse; RRF with BM25 no difference shown.
- Rerankers: Voyage `rerank-3` and `rerank-3-lite` shown better on every pool and K (Recall@10 up to +0.099, MRR +0.235); as a refusal signal AUROC 0.96 and false refusals about 28% at 5% false answers; `rerank-3-lite` within about 0.01 of `rerank-3` at about 40% of the price; p95 0.31 s. `local_bm25` shown worse.
- Capabilities: C (reference resolution) confirmed, on 3 items; A and B not confirmed by the baseline (version@1 0.115 reported beside it).
- Spend: OS-07-1 $2.96 at list price (exp2 $1.90 of $3.00, exp3 $1.06 of $10.00).
- The later waves end in the legal scorecard against the general default configuration (DOM-01, `DOMAIN-SCORECARD.md`), which needs the reviewer's real set (owner decision X2); these DEV comparisons select arms and are not that verdict.
- Question: plan Phase 9 now (with the capability order) or not yet, and any change to the candidates or to the v2 plans 10-08 to 10-23.

Checkpoint answer (2026-12-06T11:43Z): orchestrator decision under the owner's standing authority, not an owner signature. The owner said in the orchestrator session at 11:43Z that they are away and that the sessions should go on by their own recommendations; the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) relayed: "plan Phase 9 now", with this session's recommended capability order, and no change to the candidate models or to plans 10-08 to 10-23. Planning only: no paid run above $3.00 and no live step that needs the owner's phrase. The owner may overturn it.

Recommended capability order for Phase 9 (this session's recommendation, read from the record above):
1. C, reference resolution: the one capability rule G4-8 confirms (3 of 26 arm-0 misses, every norm_reference miss); small count.
2. B, version awareness: not confirmed by the misses rule, but version@1 is 0.115 for arm 0 on the 26 point_in_time items (the asked past version first on 3 of 26) and point_in_time is the weakest type (Recall@10 0.673); the slice is small and machine-read with a high error rate (G3-5), so it is planned second, not first.
3. A, unit integrity: no evidence in this set (unit split 0; every frozen quote fits one chunk).
Beside the capabilities, the largest measured gain is the hosted reranker (Voyage `rerank-3` or `rerank-3-lite`), which the v2 site arms already hold; no plan change is asked for it.

owner checkpoint recorded (orchestrator decision under the owner's standing authority, 2026-12-06T11:43Z)
