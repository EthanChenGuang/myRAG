---
quick_id: 261206-rcap
slug: retrieval-capacity
date: 2026-12-06
status: done (report; mitigations are proposals)
branch: exec/quick-retrieval-capacity
---

# Quick 261206-rcap: retrieval capacity test

## Commits
- e88c44d5, 0045efd1, a7c7c3e4, 7f167037, 7f93510a, 1e54d359: `scripts/rag/capacity-test.mts` (run, report)
- 06b214c4: plan
- (this commit): `capacity-report.md`, SUMMARY

## Answer
Retrieval gets slower about linearly with the number of live chunks on every leg that includes lexical search: a common-word
question matches 50-80% of live chunks and every match is ranked (~25 µs per row with `ts_rank_cd`, ~55 µs with BM25's 14 per-token
`ts_rank` calls). Measured p95 lexical: 444 ms (17.5k live), 904 ms (35k), 1,673 ms (70k), 3.8-4.1 s (175k), 8.2 s (350k),
14.7 s (700k); BM25 1.5-1.9x that. The 400 ms search budget is already exceeded at today's size (≈ 15k live chunks for
`ts_rank_cd`, ≈ 10k for BM25). The dense leg is flat on CPU (≈ 10 ms through 70k live) and limited by memory at scale: in the
medical shape the HNSW index is 4.8x larger for the same live chunks, and with iterative scan off it returns 11 of 75 rows.
Top mitigations: shrink the match set (drop high-df tokens or require several hits), cap the rows scored in the first pass, purge
variant/stale rows, `relaxed_order`, keep the HNSW index in RAM. Details: `capacity-report.md`.

## Behaviour change
None. No function, migration, default, threshold or env variable changed; the script only reads the repository's SQL.

## Engine and scale (deviations from the brief)
- PGlite (pgvector 0.8.7, Postgres 18.7 WASM), the engine tests/rag-db uses. Native Postgres 16 in the container has pgvector 0.6
  only; building 0.8 from source was refused by the permission check. On-disk PGlite was unusably slow, so each size is built and
  measured in memory in one process (no resumable shards; each run stays under ~29 min).
- 10x and 50x with vectors did not fit in 15 GB RAM (4x lean was OOM-killed at the HNSW build). Vector runs: 0.5x (lean and
  medical shape), 1x, 2x. Lexical-only runs: 5x (lean), 5x/10x/20x (live-only). BM25 at 20x not measured (time limit). 50x is a
  projection.

## Gates run
- `node scripts/ci/check-rag-boundary.mjs`, `check-language-literals.mjs`, `scripts/check-config.mjs`,
  `check-settings-classification.mjs`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors (the `.mts` script is outside the tsconfig include, as the eval
  harness is; it was exercised by the runs themselves).
- No vitest, rag-db or test-rag run: no product code, SQL or test changed.

## Deferred
- `pg_relation_size` reported 495 MB for the lean-2x HNSW index (182k vectors), lower than the ~1.1 GB the other sizes imply;
  likely a PGlite reporting artefact, not used in conclusions.
- A native-Postgres rerun (pgvector 0.8 installed) would add cold-cache dense numbers; needs a host where the extension can be built.
