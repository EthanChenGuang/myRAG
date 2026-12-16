# 1044 gather-limit default: pre-registered no-regression check

Registered before any run (committed and pushed first). Cost: $0. No paid model call, no network, no real database.

## Question

With migration 1044 applied, does a `rag_runtime_settings` row `lexical_gather_limit = 50000` change any retrieval result on the
fixture corpus, compared with no row (today's default)?

## Why this design

1044 changes only where the gather bound H comes from. The bound acts only inside the two lexical legs (`hybrid_search_chunks` lexical
leg, `rag_bm25_search_chunks`). The dense leg, fusion, rerank, refusal and generation read the lexical rows and nothing else from it,
and the fixture pipeline is deterministic. So if every lexical leg call returns the same ordered (chunk id, rank, score) rows under both
arms, recall, MRR and refusal of the whole pipeline are equal by construction. That is a stronger check than comparing aggregate metrics.

The eval harness has no hook to write a table row into its PGlite database, so the comparison runs at the SQL layer on the same fixture
database the harness builds (`createFixtureDatabase`, `eval/fixtures/corpus`, migrations through 1044), with the app's own query
tokenizer (`queryLexicalTokens`). The end-to-end default path (no row) is covered by the unchanged `npm run test-rag` smoke tiers.

## Arms

- A: no row, session setting unset (today).
- B: row `lexical_gather_limit = 50000`, session setting unset.

## Population

Every item of `eval/fixtures/golden.jsonl` (all splits, drafts included: the check is identity, not a score), both deployment modes,
fixture mode `prechunked`. Calls per item and arm:

1. `hybrid_search_chunks` lexical leg, `p_lexical_limit` 20 (cap 500), legacy profile.
2. `rag_bm25_search_chunks` with `rag.bm25_first_pass_limit = '1'` (the configuration the gather bound applies to), `p_lexical_limit`
   20, `p_candidate_limit` 500, k1 1.2, b 0.75.

## Metrics

- Primary (gate): number of calls whose ordered (id, rank, score) rows differ between A and B. Pass: 0 in both modes.
- Report: per arm, lexical recall@10 and MRR@20 over answerable items (a hit is a returned chunk of the gold document whose content
  contains the gold quote, whitespace-normalised); unanswerable items with any lexical row (a proxy for refusal pressure); the largest
  per-question Sigma (sum over distinct tokens of matching current ready chunks) against H = 50000.

## Expectation

The fixture corpus is far below 50000 chunks, so Sigma <= H for every question and 1043's identity guarantee predicts 0 differences.
This is a no-regression check: it shows the stored default is inert at fixture scale and that the fallback path does not perturb
results. It says nothing about the effect at production scale (630k bench in `.planning/debug/lexical-gather-bound-bench.md`; the
owner's SET LOCAL timing on medical).

## Decision rule

0 differences in both modes: PASS (no regression). Any difference: FAIL, investigate before handing off.

## Addendum 1 (registered before its run): bm25_first_pass_limit row

Dispatcher decision after the first run: 1044 also stores a default for `rag.bm25_first_pass_limit`. Same population, same modes,
BM25 leg only, run with `--bm25-addendum`:

- C: no rows, no session setting (today's BM25 default: unbounded first pass, the 1026 query).
- D: rows `bm25_first_pass_limit = 1` (the recommended value) and `lexical_gather_limit = 50000`, no session setting.
- E (consistency): no rows, session settings `rag.bm25_first_pass_limit = '1'` and `rag.lexical_gather_limit = '50000'`.

Gate: D equals E on every call (the rows act exactly like the session settings), and D equals C on every call (no regression on the
fixture). Expected: 0 differences, because the largest per-question match count (467) is below the candidate cap (500) and below
50000, where 1036 and 1043 both guarantee identity. Report: BM25 recall@10, MRR@20 and unanswerable-with-rows per arm.
