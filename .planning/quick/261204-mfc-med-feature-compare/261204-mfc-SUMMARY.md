---
quick_id: 261204-mfc
slug: med-feature-compare
status: complete (candidate not viable; answer subset not run)
branch: exec/quick-med-feature-compare
base: 989a134ecba2b681591fd2dba48135da09b6eec8
key-files:
  created:
    - .planning/quick/261204-mfc-med-feature-compare/261204-mfc-PLAN.md
    - .planning/quick/261204-mfc-med-feature-compare/261204-mfc-SUMMARY.md
    - .planning/quick/261204-mfc-med-feature-compare/results-bm25-vs-baseline.json
    - .planning/quick/261204-mfc-med-feature-compare/results-tsrank87-vs-baseline.json
---
# Quick 261204-mfc: medical recommended features, preview vs production

**Result: not viable as configured.** With lexical search on, the candidate's search stage runs past its 15 s limit
(`search_timeout`, HTTP 500) on 45% of the dev questions with BM25 scoring and on about 11% with the default `ts_rank_cd`
scoring (87-item sample). Where it does answer, ranking quality is not worse. The cost is the lexical leg's full scoring of
every matching chunk on a 360k-chunk table, read from disk on Micro compute.

## Items and cost
- Golden v1 converted file (private bucket `eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl`, sha256 prefix
  a6548201), dev split only: 320 items (266 answerable, 54 unanswerable), sha256 prefix 70c6ae4c. Test split (156) not used.
- Retrieval-only runs: one query embedding per request, about USD 0.00. The 50-item answer subset (estimate USD 2.1) was **not run**:
  with 45% of candidate retrievals failing, it would mostly measure errors.

## Deployments
| arm | deployment | commit | switches that differ |
|---|---|---|---|
| baseline | production dpl_ip593cyziBSg4ZWwpgVViF3TFC1K (via myrag-medical-eval.vercel.app) | 036062be (train 69) | — |
| candidate A | preview dpl_4fCrmVEcE6LZhzZ87SLatQLHRtW7 | 989a134e | RAG_LEXICAL_SEARCH=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop (ts_rank_cd) |
| candidate B | preview dpl_8iGxpEDZPGGXtxUZRkzpkm4YVUsz | 989a134e | A + RAG_LEXICAL_SCORING=bm25 |

Both sides have RAG_CITATIONS=true (production set by the owner on 2026-12-04). Between 989a134e and 036062be, `src/lib/rag` differs
only in `generation/messages.ts` (refusal text language) and `index.ts`; retrieval code is the same, and refusals are read from
trace fields.

## Lexical readiness (read only)
All current ready chunks: `lexical_tsv` present, `lexical_version` 2, 0 null. BM25 statistics for the medical tenant: ready,
0 pending (compacted 2026-12-02).

## Retrieval, baseline vs candidate B (BM25), 320 items, paired
Errors count as a miss or a wrong refusal. 95% intervals: paired bootstrap, 10000 resamples, seed 20261204. Doc metrics are
document-level over the first 10 distinct documents.

| metric | n | baseline | candidate B | diff [95% CI] |
|---|---|---|---|---|
| doc hit@10 | 266 | 0.902 | 0.489 | −0.414 [−0.477, −0.350] |
| doc recall@10 | 266 | 0.889 | 0.487 | −0.402 [−0.464, −0.340] |
| doc MRR@10 | 266 | 0.657 | 0.374 | −0.283 [−0.341, −0.227] |
| gold doc in assembled context | 266 | 0.820 | 0.402 | −0.417 [−0.477, −0.357] |
| retrieval refusal correct | 320 | 0.844 | 0.419 | −0.425 [−0.481, −0.372] |

- Errors: baseline 0; candidate B 145 `search_timeout`, 1 `embed_timeout`, 1 network error. Degraded traces: 0 both.
- On the 135 answerable items candidate B answered: hit@10 baseline 0.948, candidate 0.963. These are the easier items (shorter
  questions with rarer words), so this is not evidence that BM25 ranks better.
- Timeouts are not caused by concurrency: 20 timed-out items re-run one at a time still time out 20 of 20.
- Refusals (baseline): 32 of 266 answerable items refused at retrieval (similarity floor), 36 of 54 unanswerable refused.
- Injection check (drop): 0 flagged, 0 dropped over 173 answered requests. False positives on the dev set: 0.

## Candidate A (ts_rank_cd), first 87 items (all answerable), paired
doc hit@10 0.920 → 0.759 (−0.161 [−0.253, −0.069]); MRR 0.623 → 0.514; errors 9 `search_timeout` + 1 network of 87.
The run was stopped at 87 items to switch the preview to BM25.

## Latency (ms, answered requests only)
| stage | baseline p50 / p95 | candidate B p50 / p95 |
|---|---|---|
| embed | 377 / 933 | 343 / 612 |
| search | 287 / 1497 | 3585 / 8705 (and 145 requests above 15000) |
| injection_check | off | 2 / 5 |
| assemble | 6 / 10 | 5 / 10 |
| request (client wall) | 1031 / 2573 | 4480 / 9613 |

Candidate A sample: search 4398 / 12372.

## Why search times out
Read-only `EXPLAIN ANALYZE` of the lexical leg for one 9-token dev question: 37.6 s. The tsquery ORs every token, so it matches about
174k chunks across all tenants (38k in the medical tenant). `ts_rank_cd` (and the BM25 first pass, which sums `ts_rank` per token)
must read and score every match before LIMIT. 81k shared blocks (about 630 MB) were read from disk; the database runs on Micro
compute. The GIN index finds matches in 0.45 s but cannot help ordering, and it is not tenant-scoped.

## Changes made in this task (owner-approved in this session)
- rag-med `RAG_EVAL_SECRET` rotated for Production and Preview (sensitive; the old values were unreadable). Values only in this
  session's private scratch file.
- Production `RAG_CITATIONS=true` (owner decision); production redeployed from dpl_8KbqSkVS (036062be) as dpl_ip593cyzi.
- Preview `RAG_LEXICAL_SCORING=bm25` added (preview only); preview redeployed twice at 989a134e.
- Vercel share link on the preview alias (expires 2026-12-05 12:58Z).
- Read-only database queries (counts, `EXPLAIN ANALYZE`). No database write, no migration.

## Observations
- Pre-existing: 10 of 320 baseline requests got fewer than 10 dense candidates (HNSW with tenant filter, iterative scan off).
- The environment's network secret for host rag-med.laoxiang.app is stale and overrides the eval header; production was reached
  through the myrag-medical-eval.vercel.app alias.
- Baseline search p50 (287 ms) is higher than the 2026-11-28 reading (55 ms). Part of the run overlapped with the 37 s diagnostic
  query and with candidate A's slow queries.

## Deferred / owner decisions
- Lexical leg on the medical site: needs a bounded first pass (rare-token or per-token capped candidate set, tenant-scoped index)
  before it can be measured fairly; larger compute only mitigates it. Plan work, not a switch flip.
- Reranker (Voyage) preview: not started (no VOYAGE_API_KEY yet).
- Answer-level comparison (context tagging, refusal language): rerun once the lexical leg answers in time, or run it with
  lexical off to isolate tagging and the injection check.
- Preview keeps RAG_LEXICAL_SCORING=bm25; remove it if the preview is reused for another trial.

## Gates
No product code changed, so typecheck and vitest do not apply. The JSON result files parse, and they hold counts and aggregates only.
