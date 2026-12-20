---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 58
subsystem: rag-lexical-search
tags: [lexical-gather, copy-table, bench, not-run]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-57 (floor reading mixed, profile at H 50000 and H 10000)
provides:
  - "Not built: the narrow lexical copy cannot reach the registered gain gate LC-2, measured against the 04-57 profile; 1061 kept header-only"
affects: [lexical-gather follow-ups (C-d rescoring, exact scoring)]
actuals:
  tasks: 0
  commits: 2
requirements-completed: []
key-files:
  created:
    - supabase/migrations/1061_lexical_gather_copy.sql (header-only, reserved)
key-decisions:
  - "not run: LC-2 unattainable. Even removing the whole gather would leave BM25 S1 p95 at 0.75 x or more (H 50000) and 0.89 x or more (H 10000). LC-2 requires 0.6 x."
---

# 04-58 summary: not run (LC-2 unattainable under the 04-57 floor)

**`04-58: not run: LC-2 unattainable`**. No gate was registered, no timed run happened, nothing was built. USD 0, no hosted database.

Branch `exec/04-58` from `3c8c73e59` (it contains `fa70035ac`, plus one later 04-57 docs commit). Dependency 04-57 has a SUMMARY on the branch.

## Why it stopped
04-57 read `floor: mixed`, which by the plan's conditional allows 04-58 to start. The orchestrator also told me to stop if the plan's own gate
cannot be met under that floor. LC-2 is a gate: with the copy, BM25 **and** ts_rank_cd p95 at S1 **and** S3 must each be at most 0.6 x the
p95 without it (a cut of at least 40%).

The copy (design D4) replaces only the gathered per-term statement. The rescoring (`pre0`/`pre` over min(H, 4 x cap) = 2,000 rows), the
exact BM25 scoring, the re-sort and the projection still read `document_chunks` (plan "Deferred"). So the most the copy can save is the whole
gather share of p95 (bitmap + heap + rest), even if the copy's own reads cost nothing. The 04-57 profile
(`.planning/proposed/scale-rollout/LEXICAL-FLOOR-BENCH.md`, 4MB, share of p95) gives:

| cell, leg | H 50000: gather total (heap) | H 10000: gather total (heap) |
|---|---|---|
| S1 BM25 | 24.6% (17.2%) | 10.5% (6.3%) |
| S3 BM25 | 39.9% (30.7%) | 11.0% (6.4%) |
| S1 TSR | 41.3% (28.7%) | 28.4% (19.6%) |
| S3 TSR | 52.7% (41.2%) | 14.7% (8.4%) |

S1 BM25 can drop at most 24.6% at H 50000 and 10.5% at the candidate H 10000. Both are below the 40% that LC-2 needs, so LC-2 fails at every
registered H whatever the copy's real cost. S3 BM25 also stays below 40% even with zero gather cost. The verdict could only be
`FAIL (LC-2)`. Under the plan's success criteria, FAIL means "recorded, nothing is turned on". Building the migration, the CLI and five
test files would have added a 1061 body that nothing could use.

These shares come from the aggregate p95 over 75 calls. A per-token-count reading would not change the result: S1 BM25 has to pass at every
token count, and its gather share is about 25% of p95 or less at both H values.

## What was done
- 1061 checked free on every origin ref (rescan 2026-12-18: highest 1062, plus 1060 header-only), reserved as a header-only file
  (`-- 1061: reserved by plan 04-58, not built; no body.` plus `SELECT 1;`), the same as 04-57 did for 1060 and as the plan's not-run path
  says. Applying it changes nothing.
- No bench registration, no `LEXICAL-COPY-BENCH.md`, no AGENTS.md change, no CLI, no `package.json` change.

## Commits
- `2db43ef0a` chore(db): reserve 1061, 04-58 not built (LC-2 unattainable) (with `.planning/progress/exec-04-58.md`)
- this summary

## Gates run
- `python3 scripts/ci/fill-tiktoken-cache.py` first; `npm ci --ignore-scripts` succeeded.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no Phase 1 type errors.
- `check-rag-boundary` ok (3,658 files), `check-config` ok (317), `check-language-literals` ok, `check-settings-classification` ok (265),
  `check-migration-numbers` ok.
- rag-db, foreground (these files cover both modes): schema-equality, search-path-empty, definer-search-path-pglite, base-invoker-grants,
  hybrid-grants, lexical-stats-grants, purge-grants, search-rpc-grants-pglite: 142 pass, 0 fail, 1 skipped. The skip is pre-existing and
  the same as in 04-57 (single-tenant purge, source_sync actor in another tenant).
- Not run, because no code changed: vitest, test-rag, the 1061 functional suites, the bench.

## Deviations
- Tasks 1 to 5 were not executed, on the stop rule the orchestrator gave (the registered gate is unattainable under the measured floor).
  The plan's own written stop condition covers only `fixed_cost`, so this stop goes beyond it. It mirrors the plan's not-run path:
  one-line verdict, 1061 header-only.

## Owner desk
- Nothing to apply. 1061 is a no-op file. No setting was written anywhere.
- If a narrow copy is still wanted, it needs a new registration with a gain target the profile allows. For example, ts_rank_cd at S3,
  H 50000, where the heap is 41% of p95. Without a cut in rescoring it cannot help BM25 at the candidate H.

## Deferred (for the next lexical-floor plan)
- C-d (reuse of the lexeme arrays in the truncated-call rescoring): 41-43% of BM25 p50 and p95 at H 10000. This is the largest addressable
  part of the floor (04-57 note).
- Exact BM25 scoring of the 500 candidates (about 40% at S1).
- Re-sort of the gathered (term, id) pairs: 9-11% of p50 at H 50000.
- Cost fix of the tenant term order (04-56 TO-5, I-2), as before.
