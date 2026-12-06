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
