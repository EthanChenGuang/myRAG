# Lexical gather term order: bench record (plan 04-56)

Plan [04-56](../../phases/04-hybrid-retrieval-reranking-calibrated-refusal/04-56-PLAN.md), migration 1059 (`rag.lexical_gather_term_order` /
row `lexical_gather_term_order`, `pg_stats | tenant_df`). Closes or fails LS-7 of the
[lexical scale gate](LEXICAL-SCALE-GATE-SUMMARY.md) on fixtures.

- Registration: `77cd28762` (`scripts/rag/bench/lexical-term-order-gate.json`, TO-1..TO-6), committed before the first gated cell; the plan
  file and the registration are unchanged since (the gate's VOID check read both). The registration lives in its own file rather than in
  `lexical-scale-gate-cells.json`, so the LS scale gate's own registration check (`268d790dc`) stays valid.
- Machine: local PostgreSQL 16.15, pgvector 0.6.0 (halfvec rewritten to vector by the setup script, as the scale gate), 4 cores, 15 GB RAM,
  shared_buffers 2GB, fsync off, JIT off, no parallel workers, random_page_cost 1.1, work_mem 4MB. Multi-tenant schema: setup file plus every
  migration except 1059 in the template (`SKIP_MIGRATIONS=1059`); 1059 applied on each cell database after the HEAD arm. USD 0; no hosted
  database, no paid call, no settings row on any site.
- Shapes: the scale gate's (caller `o:00000000-...`, T tenants interleaved, the nine C tenants with shifted marker frequencies, p5bench
  rows in C). Statistics (`rag_lexstats_enable` + `rag_lexstats_rebuild`) for every tenant of the cell. Queries: the scale gate's
  (`wlbk{(2 qid + x) % 20}`, 3/9/13 tokens, qids 0-4), TSR leg, gather H = 50000, candidate cap default.
- Arms per query: HEAD (before 1059, gather H), then P (term order unset), T (`tenant_df`), U (bound unset), each one warm-up call (ids and
  scores kept) and 5 timed calls; F (S3, B3: caller statistics `building`, `tenant_df`) one call. 390 result rows, no timeout or error.
- C5 ran (the disk allowed it: 30.1 GB cell database), with its solo reference S5.

| Cell | Caller rows | Total rows | Build (load / index / stats, s) | Database bytes |
|---|---|---|---|---|
| S1 | 45,000 | 45,000 | 6 / 27 / 18 | 641,342,487 |
| S3 | 135,000 | 135,000 | 18 / 80 / 50 | 1,726,782,487 |
| B3 | 135,000 | 270,000 | 40 / 155 / 54 | 3,706,076,183 |
| C3 | 135,000 | 1,890,000 | 245 / 996 / 177 | 18,734,472,215 |
| S5 | 225,000 | 225,000 | 36 / 133 / 88 | 3,163,921,431 |
| C5 | 225,000 | 3,150,000 | 424 / 1673 / 349 | 30,144,429,079 |

## Timings (ms; p50 and p95 nearest rank over 25 timed calls, 5 queries x 5 runs)

| Cell | Tokens | P p50 | P p95 | T p50 | T p95 | U p50 | U p95 | TO-5 limit (1.10 x P p95 + 5) |
|---|---|---|---|---|---|---|---|---|
| S1 | 3 | 54.3 | 205.6 | 54.3 | 203.1 | 36.2 | 136.9 | 231.2 |
| S1 | 9 | 107 | 243.6 | 106.2 | 264.2 | 72.8 | 228.9 | 273.0 |
| S1 | 13 | 149.9 | 294.8 | 133.8 | 298.7 | 135.2 | 262.6 | 329.3 |
| S3 | 3 | 187.1 | 200.7 | 180.1 | 212.6 | 134.7 | 729.3 | 225.8 |
| S3 | 9 | 249.1 | 365.6 | 235.2 | 375.7 | 296.2 | 976.7 | 407.2 |
| S3 | 13 | 277.2 | 365 | 267.8 | 580.2 (over) | 417.9 | 1306.2 | 406.5 |
| B3 | 3 | 191.9 | 253.1 | 178 | 277.9 | 121.7 | 958.2 | 283.4 |
| B3 | 9 | 215.4 | 303.6 | 214 | 299.2 | 198.2 | 1150.6 | 339.0 |
| B3 | 13 | 279.9 | 446.8 | 273.6 | 564.9 (over) | 449.6 | 1397.6 | 496.5 |
| C3 | 3 | 194.4 | 257 | 193.5 | 226.2 | 133.7 | 842 | 287.7 |
| C3 | 9 | 285.6 | 356.2 | 288.1 | 455.6 (over) | 285.6 | 1114.5 | 396.8 |
| C3 | 13 | 356.4 | 583.9 | 347.7 | 487.9 | 517.4 | 1163 | 647.3 |
| S5 | 3 | 214.1 | 480.6 | 195.1 | 535.9 (over) | 237.8 | 2135.4 | 533.7 |
| S5 | 9 | 258.2 | 388.2 | 255.5 | 318.6 | 371 | 2488.7 | 432.0 |
| S5 | 13 | 303.4 | 432.7 | 275 | 557.9 (over) | 985.8 | 2576 | 481.0 |
| C5 | 3 | 239 | 528.7 | 243.2 | 531.5 | 271.2 | 2300 | 586.6 |
| C5 | 9 | 350.6 | 475.1 | 347 | 503 | 529.2 | 2965.3 | 527.6 |
| C5 | 13 | 418.3 | 607.9 | 414.1 | 600.1 | 1162.3 | 2685.5 | 673.7 |

The five TO-5 misses: S3/13 and S5/13 come from the same query (q4 at 13 tokens), whose T runs are slower than its P runs in the solo
cells (S3: T 575-658 ms against P 350-398 ms; S5: T 405-564 against P 350-401 ms; same 75 rows, TO-4 1.000): ~~the tenant order reads a different term first, so the gather and the rescoring visit other rows.~~ (corrected below) B3/13, C3/9 and S5/3 are the top of the distribution moving with
run-to-run drift (C3/9/q2 T runs 303, 326, 435, 456, 456 ms). T's p50 is at or below P's in 16 of 18 readings (above in C3/9 and C5/3, by
2.5 and 4.2 ms). Not investigated further: the gate is registered and a FAIL is not rerun. U (bound unset) is shown for scale only.

**Correction (2026-12-18, debug 04-56-to5-q4).** The struck explanation is wrong. On q4 at 13 tokens both orders read the same 13 terms, cut
at wlbk0 with LIMIT 29513, and return byte-identical results; T adds only the helper (about 1 ms). The gap most likely comes from the arms
running in blocks without alternation (drift). See `.planning/debug/04-56-to5-q4-term-order.md`. No number, verdict or threshold in this
record changes; `04-56 gate: FAIL (TO-5)` stands.

## Gate output (verbatim, `REG_SHA=77cd2876218b739c7c8d80c92b40f1dbb531a8d0 python3.12 scripts/rag/bench/lexical-scale-gate.py term-order`, exit 1)

    inputs: H=50000 work_mem=4MB ntok=[3, 9, 13] reps=5 cells=B3,C3,C5,S1,S3,S5 reg@77cd2876218b head@ab5163bc8b6b
    TO-1: pass (90 queries)
    TO-2: pass (36 queries with Sigma hits <= H)
    TO-3: pass (30 queries above H, min overlap 0.973)
    TO-4 (report-only): S1/3/q0 hits 60432: T~P 1.000, T~U 0.893; S1/9/q0 hits 91414: T~P 1.000, T~U 1.000; S1/13/q0 hits 95077: T~P 1.000, T~U 1.000; S3/3/q0 hits 181304: T~P 1.000, T~U 1.000; S3/3/q1 hits 93992: T~P 1.000, T~U 1.000; S3/9/q0 hits 274238: T~P 1.000, T~U 0.373; S3/9/q1 hits 142161: T~P 1.000, T~U 0.133; S3/9/q2 hits 73697: T~P 1.000, T~U 0.053; S3/13/q0 hits 285233: T~P 1.000, T~U 0.000; S3/13/q1 hits 147863: T~P 1.000, T~U 0.000; S3/13/q2 hits 76653: T~P 1.000, T~U 1.000; S3/13/q4 hits 101483: T~P 1.000, T~U 1.000; S5/3/q0 hits 302176: T~P 1.000, T~U 1.000; S5/3/q1 hits 156650: T~P 1.000, T~U 1.000; S5/3/q2 hits 81213: T~P 1.000, T~U 0.587; S5/9/q0 hits 457063: T~P 1.000, T~U 0.000; S5/9/q1 hits 236940: T~P 1.000, T~U 0.000; S5/9/q2 hits 122829: T~P 1.000, T~U 1.000; S5/9/q3 hits 63677: T~P 1.000, T~U 1.000; S5/13/q0 hits 475394: T~P 1.000, T~U 0.000; S5/13/q1 hits 246446: T~P 1.000, T~U 0.000; S5/13/q2 hits 127759: T~P 1.000, T~U 1.000; S5/13/q3 hits 66238: T~P 1.000, T~U 1.000; S5/13/q4 hits 169144: T~P 1.000, T~U 1.000
    TO-5: FAIL S3/13 T 580.2 > 406.50000000000006; B3/13 T 564.9 > 496.4800000000001; C3/9 T 455.6 > 396.82; S5/3 T 535.9 > 533.6600000000001; S5/13 T 557.9 > 480.97 [S1/3: p95 P 205.6 T 203.1 U 136.9 ms (limit 231.2); S1/9: p95 P 243.6 T 264.2 U 228.9 ms (limit 273.0); S1/13: p95 P 294.8 T 298.7 U 262.6 ms (limit 329.3); S3/3: p95 P 200.7 T 212.6 U 729.3 ms (limit 225.8); S3/9: p95 P 365.6 T 375.7 U 976.7 ms (limit 407.2); S3/13: p95 P 365.0 T 580.2 U 1306.2 ms (limit 406.5); B3/3: p95 P 253.1 T 277.9 U 958.2 ms (limit 283.4); B3/9: p95 P 303.6 T 299.2 U 1150.6 ms (limit 339.0); B3/13: p95 P 446.8 T 564.9 U 1397.6 ms (limit 496.5); C3/3: p95 P 257.0 T 226.2 U 842.0 ms (limit 287.7); C3/9: p95 P 356.2 T 455.6 U 1114.5 ms (limit 396.8); C3/13: p95 P 583.9 T 487.9 U 1163.0 ms (limit 647.3); S5/3: p95 P 480.6 T 535.9 U 2135.4 ms (limit 533.7); S5/9: p95 P 388.2 T 318.6 U 2488.7 ms (limit 432.0); S5/13: p95 P 432.7 T 557.9 U 2576.0 ms (limit 481.0); C5/3: p95 P 528.7 T 531.5 U 2300.0 ms (limit 586.6); C5/9: p95 P 475.1 T 503.0 U 2965.3 ms (limit 527.6); C5/13: p95 P 607.9 T 600.1 U 2685.5 ms (limit 673.7)]
    TO-6: pass (30 queries)
    04-56 gate: FAIL (TO-5)

## Reading

- TO-1 (P equals the database without 1059, 90 queries), TO-2 (identity at or below H, 36 queries) and TO-6 (statistics `building` falls
  back to the pg_stats order, 30 queries) pass: the unset path and the fallback are today's results exactly.
- TO-3 passes: every TSR query above H in B3, C3 and C5 (30) keeps at least 0.973 of its 75 rows against the solo cell's T arm (the scale
  gate measured as low as 0.000 for these cells with the pg_stats order). On these fixtures the tenant order closes LS-7.
- TO-4 (report-only): on a solo table T returns the same rows as P on every query above H (overlap 1.000); against U (bound unset) the bound
  itself still changes results (as low as 0.000), which is the 04-53 bound, not the order.
- TO-5 fails in 5 of 18 cell/token readings (worst S3/13: 580 against a limit of 407 ms). The gate is FAIL; it is recorded and not rerun.
  The switch stays off; turning it on is not offered by this plan.

04-56 gate: FAIL (TO-5)
