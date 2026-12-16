---
slug: v2-scoped-compound-011
status: resolved
resolution: design (fixture tie, no v2 defect); no code change
trigger: en-scoped-compound-011 ranks 1 under legacy and 2 under RAG_PIPELINE=v2 (all sub-switches off); category:scoped_compound MRR 0.9167 -> 0.875, spread 0
branch: fix/v2-scoped-compound-011 (from origin/main d3c920bb)
date: 2026-12-08
---

# v2 gap: en-scoped-compound-011

## Reproduction ($0, fixtures only)

```
grep '"en-scoped-compound-011"' eval/fixtures/golden.jsonl > g011.jsonl
env -u SUPABASE_SERVICE_ROLE_KEY ... npm run test-rag -- --golden g011.jsonl --no-gate --no-answers --out <dir>/leg
env -u SUPABASE_SERVICE_ROLE_KEY ... npm run test-rag -- --golden g011.jsonl --no-gate --no-answers \
  --run-config eval/config/runs/v2-all-off.json --out <dir>/v2
```

legacy: mrr 1.000; v2: mrr 0.500. recall@5 and recall@10 are 1.000 in both. The only difference is that positions 1 and 2 swap.

| rank | legacy | v2 (dense:0 rank) | similarity |
| --- | --- | --- | --- |
| 1 | q62c-sheet-brevik-heron.en.md (gold), chunk 947011fa… | q62c-sheet-calder-heron.en.md (distractor), chunk 3394927f… | 0.6194515186058471 |
| 2 | calder-heron (distractor) | brevik-heron (gold) | 0.6194515186058471 |
| 3 | arden-heron (gold) | arden-heron (gold) | 0.6179768486639917 |
| 4 | calder-ibex (gold) | calder-ibex (gold) | 0.5745079339723785 |

## Root cause

1. **Exact tie in the fixture embedder.** `eval/harness/fixture-embedder.mts` (`fixture-ngram`) is a hashed bag of words plus trigrams. The question names both zones, Brevik and Calder. The two "Gauge reading shift length" chunks of brevik-heron and calder-heron differ only in that zone word and in the number. So their cosine to the query is bit-identical (0.6194515186058471 in both pipelines). The ranker has no relevance signal that tells the gold chunk from the distractor.
2. **The tie-breaks differ, and neither is relevance-based.**
   - Legacy uses `match_chunks_by_profile` (0930, unrestricted branch): `ORDER BY embedding <=> q LIMIT n`, with no secondary key. Rows that tie come back in the order Postgres scans or sorts them, which SQL does not define. The JS `.sort` in `src/lib/rag/legacy/enhanced-retrieval.ts` is stable and keeps that order. On PGlite, gold happens to come first.
   - v2 uses `hybrid_search_chunks` (dense leg, 1043 body): `row_number() OVER (ORDER BY dist + 0, hid)`. This is a deterministic tie-break by chunk uuid. 3394927f… (calder) sorts before 947011fa… (brevik). RRF over one leg and the assembly stage keep the leg order, so the stages after search change nothing.

So legacy's rank 1 is a scan-order accident, not better retrieval. The restricted branch of the same legacy RPC (access groups on, `ORDER BY h.dist + 0, h.hid`) uses the same uuid tie-break as v2, and there legacy would also rank this item 2. The fixture chunk ids are deterministic, which is why the spread is 0.

Ruled out:
- The prompt budget (05.2.1 record).
- Lexical search (off; lexical leg = 0).
- Dedupe (0 deduped).
- Rerank (none).
- Scope filters (the item has `retrieval_filters: null`).
- Assembly ordering (kept == candidates order).

## Verdict: design or fixture issue, not a v2 defect

No code change. Making v2 copy legacy's order would mean copying an undefined order. A deterministic uuid tie-break is the right SQL behaviour, and v2 already uses it in every leg. I wrote no failing test: no product behaviour is wrong, and the brief says not to change code for a design finding. The reproduction above is the lock.

## Options (for the dispatcher / owner)

- **(a) Accept and keep the split baselines (recommended now).** The v2 gates already compare against v2 baselines (`fixture-v2-budget-off-baseline.json`). Record that the -0.0417 on `category:scoped_compound` is a tie artifact. It should not block v2 becoming the default.
- **(b) Break the tie in the fixture (recommended before a v2 default flip).** Change the q62_compare question or corpus so that gold and distractor do not hash to the same similarity. For example, give the sheet text a unit-specific term the question uses, or make the distractor differ in more than the zone word. This changes golden content, so it needs a golden version bump and baselines re-recorded with the tools (`rag_eval.baseline record`). It is owner/golden-set work, not done here.
- **(c) Tie-aware metrics.** Score an item by the mean rank over items that tie exactly. Both pipelines would then get MRR 0.667 (rank 1.5) on this item, so neither wins by accident. This is a harness change affecting every baseline. It is noted only.
- Rejected: a relevance-based tie-break in SQL, such as preferring a chunk whose document name matches query tokens. That is a new ranking feature, not a fix, and it would need its own switch and eval.

## Gates

I made no code change, so the code gates (tsc, typecheck:new, vitest, CI checks, full fixture eval) were not needed. I only ran the reproduction runs above. No file under eval/config or eval/baselines was touched.
