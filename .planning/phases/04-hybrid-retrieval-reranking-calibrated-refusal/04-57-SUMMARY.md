---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 57
subsystem: rag-lexical-search
tags: [bm25, ts_rank_cd, lexical-gather, bench, latency-floor]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-56 (1059, pg_stats order default), 04-59 (1062), 04-53 (1043 gather bound), 1044 (stored bound defaults)
provides:
  - BM25 and ts_rank_cd per-call profile at S1 and S3 (H 50000 and H 10000)
  - registered H sweep (5000..50000) on S1, S3, S10, B3, C3 with latency, overlap against the unbounded result and the LS-7 isolation reading
  - candidate H for the owner's eval gate (PF-5 10000) and the floor reading that decides 04-58 (mixed)
affects: [04-58, lexical-gather-bound owner gate]
actuals:
  tasks: 4
  commits: 9
requirements-completed: [RET-02, LEX-05]
key-files:
  created:
    - scripts/rag/bench/lexical-floor-gate.json
    - scripts/rag/bench/lexical-floor-gate.py
    - scripts/rag/bench/lexical-floor-profile.py
    - scripts/rag/bench/lexical-floor-run.sh
    - .planning/proposed/scale-rollout/LEXICAL-FLOOR-BENCH.md
    - supabase/migrations/1060_lexical_gather_cuts.sql (header-only, reserved)
  modified:
    - scripts/rag/bench/lexical-scale-cell.py (floor subcommand)
    - scripts/rag/bench/lexical-scale-gate.py (floor dispatch)
key-decisions:
  - "cuts: none. C-b and C-c pass the 15% share rule but their whole addressable work is at most 1.5-1.7% (C-b) and 2.7-2.8% (C-c) of BM25 p50, below PF-2's 10%; C-c is also a no-op because the gather filter always reads d.; C-a (0.0%) and C-d (13.2%) were not eligible. 1060 is a header-only reserved file."
  - "PF-5 = 10000 (H 5000 misses at S1 BM25 13 tokens: 252.3 ms)."
  - "Floor reading mixed at H 50000 and at H 10000 (S1 and S3 agree): 04-58 may start."
---

# 04-57 summary: BM25 p95 floor, H sweep (pg_stats order), no cut

Executed on Opus. USD 0: local PGlite and a local PG16 bench only; no hosted database, no paid call, no settings row, no deploy.

Branch `exec/04-57` from `c67ad5f9d` (`main` `204bdbb2b` plus the revised plan, D-35). Dependencies 04-56 and 04-59 have SUMMARYs on the
branch. Arm P only (pg_stats term order): every cell asserted the session setting empty and no `lexical_gather_term_order` row before every
call; arm T was not run.

**`04-57 gate: PASS`** (PF-3 pass; PF-1 and PF-2 not applicable, no 1060 body). **`04-57 floor: mixed`** (report line
`04-57 floor@50000: mixed`). Per the plan's key link, `mixed` starts **04-58: it may start**; see the note under "Floor reading" on how
little heap there is to narrow at the candidate H.

## Migration number
1060. Rescan on 2026-12-18 of all 1,750 origin refs (`git ls-tree` of `supabase/migrations/` on each): highest number 1059 plus 1062
(04-59); 1060 and 1061 free. Reserved with a pushed header-only placeholder (`5b0d4af06`). No cut was justified, so 1060 stays a
header-only file (`-- 1060: reserved by plan 04-57, no cut justified; no body.` plus `SELECT 1;`, commit `036437543`). 1061 remains reserved
for 04-58 and was not used.

## Commits
- `5b0d4af06` chore(db): reserve migration 1060 for plan 04-57
- `8d15c39dd` bench: register the 04-57 floor gate (registration sha `8d15c39ddcfc2d22f6613055314fb3f1f2b37b8f`; the commit holds only `lexical-floor-gate.json`)
- `1f0868997` chore(progress)
- `8d8176101` bench(04-57): floor harness (cell floor subcommand, profile, runner, evaluator)
- `7acf4a104` bench(04-57): profile of both legs at S1 and S3, cut bounds (cuts: none)
- `036437543` chore(db): 1060 stays reserved, no cut justified (04-57)
- `323c7c35b` chore(progress)
- `a42933f13` bench(04-57): H sweep, PF-5 10000, PF-7, floor reading mixed, 04-57 gate: PASS
- this summary

No timed run happened before `8d15c39dd`; the plan file and the registration are unchanged since (the evaluator's VOID check passed).

## Task 1: profile (H 50000, 4MB; record `.planning/proposed/scale-rollout/LEXICAL-FLOOR-BENCH.md`)
pg_stat_statements per call (track `all` in the profile session only), split by auto_explain ratios. Share of p50, BM25 leg:

| role | S1 | S3 |
|---|---|---|
| stats_reads | 0.0% | 0.0% |
| gather (bitmap / heap / rest) | 1.0 / 17.7 / 6.4% | 1.2 / 19.9 / 7.2% |
| first pass / rescoring | 13.2% | 27.7% |
| exact BM25 scoring (500 candidates) | 39.7% | 23.8% |
| projection | 0.1% | 0.1% |
| other setup (mostly the re-sort of gathered pairs) | 9.3% | 11.0% |
| plpgsql | 7.7% | 4.5% |

Rows: about 6.15 KB per caller row (`pg_column_size`), 4,096 heap bytes per tuple on disk (`fillfactor = 50`), and 0.98 to 0.99 heap
blocks per gathered row.

## Task 2: H sweep (PF-4, PF-5, PF-7)
All five cells, both legs, 4MB and 5MB, 25 timed calls per token count; full table in the record. Excerpt (4MB, p95 ms / mean overlap@75
against the unbounded B0 of the same cell):

| cell, leg | H 10000: 3 / 9 / 13 tokens | H 50000: 3 / 9 / 13 tokens |
|---|---|---|
| S1 BM25 | 158 / 199 / 244 ms; overlap 0.94 / 0.67 / 0.68 | 287 / 339 / 382 ms; 0.96 / 0.97 / 1.00 |
| S1 TSR | 104 / 135 / 198 ms; 0.92 / 0.46 / 0.41 | 206 / 256 / 284 ms; 0.98 / 1.00 / 1.00 |
| S3 BM25 | 159 / 195 / 233 ms; 0.74 / 0.20 / 0.40 | 316 / 353 / 492 ms; 0.96 / 0.50 / 0.40 |
| S3 TSR | 105 / 135 / 170 ms; 0.73 / 0.40 / 0.60 | 216 / 251 / 377 ms; 1.00 / 0.51 / 0.60 |

`PF-5: 10000`. H 5000 misses by 2.3 ms (S1 BM25 13 tokens, 252.3 ms); H 10000 is the smallest registered H at or below 250 ms on both legs and
every token count at S1 and S3. Latency only: at that H the ranking agreement with the unbounded result drops sharply (S3 BM25 0.20 to
0.40 above 3 tokens), so the owner's real-population eval gate has to decide whether that is acceptable.

PF-7 (ts_rank_cd, B3 and C3 against S3 at the same H, queries above H): `PF-7@5000: min 0.000 median 1.000`, `@10000: min 0.000 median
1.000`, `@20000`, `@30000`, `@50000` the same min and median. Per cell: B3 is 1.000 at H <= 10000 (min 0.187 at 30000 and 50000); C3 (ten
tenants, rotated markers) has median 0.000 at 5000 and 0.173 at 10000. The pg_stats order costs most of C3's isolation at the candidate H.

## Task 3: cuts
`cuts: none`. Registered share rule at S1 (BM25, 4MB, H 50000): C-a 0.0% (not eligible), C-b 17.7% (eligible), C-c 24.1% (eligible),
C-d 13.2% (not eligible). Upper bounds from the split-pass plans (exclusive node time over the same calls):
- C-b: the planner already runs the per-row `EXISTS (... jsonb_each_text($24) ...)` as a hashed semi-join over 6 pairs (the
  legacy-fallback SubPlan never runs): at most 1.5% (S1) and 1.7% (S3) of BM25 time even if removed outright.
- C-c: the gather filter of both functions always references `d.` (`$8`, `$9`..`$12`, `$14` arms), so the registered rule keeps the
  documents join on every real call (no-op); the documents probe is at most 2.7% / 2.8%.
- `document_chunks.document_id` schema form (for the record): not needed, C-c is not built.

Deviation: C-b and C-c were not implemented and measured; their measured maximum gain (about 4.2% together) is below PF-2's 10%, so the
plan's "if every cut fails PF-2, proceed as for `cuts: none`" was applied on the bound. No RED test, no `lexical-gather-cuts.test.mts`, no
AGENTS.md change (AGENTS.md changes only if 1060 ships).

## Task 4: floor reading and verdict
Profile rerun at the candidate H 10000 (no cut shipped, so the Task 1 profile stands for H 50000). At H 10000, BM25 share of p50:
gather heap 6.7% (S1) / 6.2% (S3); rescoring of min(H, 4 x cap) = 2,000 rows 41.2% / 43.0%; exact scoring 40.9% / 41.9%.

- `PF-6@50000`: S1 mixed (heap 17.7%, fixed 39.9%); S3 mixed (heap 19.9%, fixed 23.9%)
- `PF-6@10000`: S1 mixed (heap 6.7%, fixed 40.9%); S3 mixed (heap 6.2%, fixed 42.0%)
- `04-57 floor@50000: mixed`, `04-57 floor: mixed`, `04-57 gate: PASS`

Note for 04-58: the reading is `mixed`, which by the plan's rule starts 04-58. The measured heap part at the candidate H is only 6-7%; the
floor there is the truncated-call rescoring (`pre0`/`pre` with `tsvector_to_array` over 2,000 rows) and the exact BM25 scoring of 500
candidates. A narrow heap for the gather (04-58) can shave the heap part at H 50000 (18-20%) and the rescoring's heap reads, not the
per-candidate scoring. C-d (lexeme-array reuse) was not eligible under its registered rule (13.2% at H 50000) but the same role is 41% at
H 10000; a follow-up registration could take it up.

## Gates run
- Bench gate: `REG_SHA=8d15c39dd... python3.12 scripts/rag/bench/lexical-scale-gate.py floor`: `04-57 gate: PASS`, exit 0.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no Phase 1 type errors.
- `check-rag-boundary` ok (3,658 files), `check-config` ok (317), `check-language-literals` ok, `check-settings-classification` ok (265),
  `check-migration-numbers` ok.
- rag-db, both modes, foreground: schema-equality, search-path-empty, definer-search-path-pglite and the grants files (base-invoker,
  hybrid, lexical-stats, purge, search-rpc-pglite): 142 pass, 0 fail, 1 skipped (pre-existing: the single-tenant purge case "a
  source_sync actor cannot purge in a tenant other than its connection owner tenant"). PF-3 pins: lexical-gather-bounded,
  bm25-first-pass-bounded, lexical-leg-bounded-rank, lexical-gather-term-order: 84 pass, 0 fail.
- `npm run test-rag -- --out eval/out/04-57` and `--fixture-mode ingest --out eval/out/04-57-ingest`: gate PASS, absolute gate PASS,
  "All paired differences zero: yes" in both.
- No vitest file imports a changed module (no TypeScript changed); no Python package of rag-sidecar or eval changed.
- `python3 scripts/ci/fill-tiktoken-cache.py` run first; `npm ci --ignore-scripts` succeeded.

## Deviations
- Task 3 not built (see above): the bound on the eligible cuts is below PF-2.
- 25 timed calls per token count = 5 queries x 5 runs (04-56 harness), as registered.
- Bench environment: apt `postgresql-16-pgvector` and `python3-psycopg2` installed in this container for the local bench cluster only.

## Owner desk (printed, never run by the executor)
- No setting was written anywhere. A smaller H is one row (`UPDATE public.rag_runtime_settings SET value = '10000' WHERE key =
  'lexical_gather_limit';`) and only after the registered real-population eval gate of the bounds and the per-site RL-6 reading from psql
  (rolled back). The PF-5 candidate is measured with the pg_stats order: on a site with more than one tenant or chunking profile in a
  table read PF-7 first (C3 median 0.173 at 10000), since the tenant order (04-56) stays off until its cost fix.
- 1060 is a header-only file; applying it changes nothing.

## Deferred
- Cost fix of the tenant term order (04-56 TO-5), as planned (D-35). It should also cover what the 04-56 final review (I-2) found:
  with `tenant_df` on, every call of the helper `rag_lexical_gather_term_order` opens a plpgsql EXCEPTION subtransaction and runs one
  LATERAL df sum per term. This plan ran arm P only, which never reads the helper, so it does not measure that cost.
- C-d at the candidate H: the rescoring is 41-43% of BM25 p50 at H 10000 (follow-up registration).
- The re-sort of gathered (term, id) pairs into the 1036 token order is 9-11% of BM25 p50 at H 50000 (38 ms of a 373 ms S3 call); it is not
  in C-a..C-d.
- A tenant-relative bound (H/N is in PF-4) and `RAG_LEXICAL_DF_CUTOFF`, as planned.
