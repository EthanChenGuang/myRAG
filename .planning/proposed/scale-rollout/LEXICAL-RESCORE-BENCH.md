# 04-62 lexical rescoring bench (migration 1063, `lexical_rescore_match`)

Plan `.planning/phases/04-hybrid-retrieval-reranking-calibrated-refusal/04-62-PLAN.md` (decision D-36). Registration
`scripts/rag/bench/lexical-rescore-gate.json`, committed alone at `4c36f8b6ffb6c8369678bac5b543e3c478531b00` before any timed run (that
commit lists only that file). Harness commits after it: `9b40e1ab` (rescore subcommand, evaluator, runner), `c30f0b95` (rescoring arm
assertion in the profile session), `fea625b9` (two wiring fixes found on an unregistered 3,000-row smoke database before any registered
cell ran: the committed 1063 text is applied with the template's halfvec-to-vector stub rewrite, and the RS-5 pins strip the 1048 halfvec
branch exactly as `prosrc()` of `tests/rag-db/lexical-gather-bounded.test.mts` does). No threshold, cell, arm or code changed after a
registered result was seen; the evaluator ran once.

Machine: local PG16.15 + pgvector 0.6.0 (apt, container only) on port 5544, 4 cores, 15 GB RAM: shared_buffers 2GB, fsync off, JIT off,
max_parallel_workers_per_gather 0, random_page_cost 1.1, work_mem 4MB, pg_stat_statements preloaded (track none by default, `all` in the
profile session only), one process at a time. Template: multi-tenant `lsx_tmpl` built by `lexical-scale-setup.sh` with `SKIP_MIGRATIONS=1063`
(HEAD template: 1059 and 1062 applied, no `lexical_gather_term_order` or `lexical_rescore_match` row). Cells built by
`lexical-scale-bench.sh mt-build`, lexical statistics rebuilt for every tenant, then the HEAD capture, then the committed 1063 file applied to
the cell database. Synthetic neutral `wlbk*` tokens only; no hosted database, no row written on any site, no paid call, no package added to
the repository. Spend: USD 0.

Harness: `lexical-scale-cell.py rescore` (steps prep, head, apply, sweep), `lexical-floor-profile.py` (profile, `RESCORE_ARM` and
`PGOPTIONS='-c rag.lexical_rescore_match=<arm>'`), `lexical-rescore-run.sh` (runner, cells S1, S3, B3, C3 in that order, each dropped before
the next), `lexical-scale-gate.py rescore` (evaluator in `lexical-rescore-gate.py`).

Arms: HEAD (before 1063, one untimed call per query), OFF (`rag.lexical_rescore_match = 'off'`), ON (`= 'on'`). Per (cell, leg, H, ntok,
query) one untimed warm-up OFF and ON, then 5 reps, rep r OFF then ON when r is even and ON then OFF when r is odd, in one session; before
every call the arm is set and asserted in the session (no `lexical_rescore_match` or `lexical_gather_term_order` row, the term-order setting
empty, the rescoring setting equal to the arm); the profile session asserts its arm once at start next to its arm P check. Aborts: none (no
cell rebuilt or rerun). Run: 2026-12-18 04:52 to 05:45 UTC.

## Row shape (untimed probe of the caller's `lexical_tsv`)

| cell | N (caller's live legacy rows) | avg length(lexical_tsv) | avg pg_column_size(lexical_tsv) | compressed |
|---|---|---|---|---|
| S1 | 45000 | 281.5 | 4460 bytes | 1693 |
| S3 | 135000 | 281.5 | 4459 bytes | 5129 |
| B3 | 135000 | 281.5 | 4459 bytes | 5129 |
| C3 | 135000 | 281.5 | 4459 bytes | 5129 |

## Evaluator output (verbatim)

`REG_SHA=4c36f8b6ffb6c8369678bac5b543e3c478531b00 python3.12 scripts/rag/bench/lexical-scale-gate.py rescore` (exit 0), indented four spaces so that the record holds one verdict and one ship line at line start:

    inputs: cells=S1,S3,B3,C3 legs=['BM25', 'TSR'] H=[10000, 50000] ntok=[3, 9, 13] qids=[0, 1, 2, 3, 4] reps=5 work_mem=4MB aborts={} reg@4c36f8b6ffb6 head@fea625b94b35

    Per-cell readings (client wall time, 25 timed calls per arm per row; p50 and p95 nearest rank, ms)

    | cell | leg | H | ntok | truncated queries | p50 OFF | p50 ON | p95 OFF | p95 ON | ON/OFF p50 | ON/OFF p95 | RS-3 limit (1.10 x p95 OFF + 5) |
    |---|---|---|---|---|---|---|---|---|---|---|---|
    | S1 | BM25 | 10000 | 3 | 3/5 | 214.0 | 188.1 | 229.1 | 206.5 | 0.879 | 0.902 | 257.0 |
    | S1 | BM25 | 10000 | 9 | 4/5 | 264.3 | 203.1 | 279.1 | 219.5 | 0.769 | 0.786 | 312.0 |
    | S1 | BM25 | 10000 | 13 | 5/5 | 318.3 | 237.2 | 344.6 | 255.4 | 0.745 | 0.741 | 384.0 |
    | S1 | BM25 | 50000 | 3 | 1/5 | 173.2 | 170.9 | 380.4 | 357.3 | 0.987 | 0.939 | 423.5 |
    | S1 | BM25 | 50000 | 9 | 1/5 | 229.2 | 224.0 | 448.3 | 388.9 | 0.977 | 0.868 | 498.1 |
    | S1 | BM25 | 50000 | 13 | 1/5 | 295.3 | 295.8 | 528.7 | 438.8 | 1.002 | 0.830 | 586.6 |
    | S1 | TSR | 10000 | 3 | 3/5 | 125.3 | 99.1 | 136.8 | 114.5 | 0.791 | 0.837 | 155.5 |
    | S1 | TSR | 10000 | 9 | 4/5 | 169.8 | 110.4 | 181.6 | 119.0 | 0.650 | 0.655 | 204.8 |
    | S1 | TSR | 10000 | 13 | 5/5 | 213.8 | 130.3 | 252.8 | 169.3 | 0.610 | 0.669 | 283.1 |
    | S1 | TSR | 50000 | 3 | 1/5 | 83.8 | 82.1 | 287.5 | 276.1 | 0.980 | 0.960 | 321.3 |
    | S1 | TSR | 50000 | 9 | 1/5 | 140.7 | 140.8 | 337.5 | 272.4 | 1.001 | 0.807 | 376.3 |
    | S1 | TSR | 50000 | 13 | 1/5 | 202.0 | 197.4 | 384.1 | 302.7 | 0.977 | 0.788 | 427.5 |
    | S3 | BM25 | 10000 | 3 | 5/5 | 224.5 | 195.4 | 256.9 | 210.6 | 0.871 | 0.820 | 287.6 |
    | S3 | BM25 | 10000 | 9 | 5/5 | 273.3 | 211.6 | 325.7 | 257.5 | 0.774 | 0.791 | 363.3 |
    | S3 | BM25 | 10000 | 13 | 5/5 | 320.9 | 238.6 | 416.2 | 293.5 | 0.744 | 0.705 | 462.8 |
    | S3 | BM25 | 50000 | 3 | 2/5 | 324.0 | 321.1 | 422.6 | 394.1 | 0.991 | 0.933 | 469.8 |
    | S3 | BM25 | 50000 | 9 | 3/5 | 465.9 | 403.4 | 546.9 | 458.2 | 0.866 | 0.838 | 606.6 |
    | S3 | BM25 | 50000 | 13 | 4/5 | 522.9 | 434.2 | 679.6 | 587.1 | 0.830 | 0.864 | 752.6 |
    | S3 | TSR | 10000 | 3 | 5/5 | 122.3 | 100.8 | 158.1 | 131.5 | 0.824 | 0.832 | 178.9 |
    | S3 | TSR | 10000 | 9 | 5/5 | 174.3 | 112.7 | 204.4 | 135.0 | 0.646 | 0.660 | 229.8 |
    | S3 | TSR | 10000 | 13 | 5/5 | 206.3 | 124.8 | 229.3 | 134.8 | 0.605 | 0.588 | 257.2 |
    | S3 | TSR | 50000 | 3 | 2/5 | 237.2 | 226.9 | 275.6 | 261.7 | 0.956 | 0.950 | 308.1 |
    | S3 | TSR | 50000 | 9 | 3/5 | 309.0 | 249.9 | 354.3 | 281.4 | 0.809 | 0.794 | 394.8 |
    | S3 | TSR | 50000 | 13 | 4/5 | 355.1 | 280.8 | 480.4 | 398.4 | 0.791 | 0.829 | 533.4 |
    | B3 | BM25 | 10000 | 3 | 5/5 | 222.5 | 198.7 | 238.1 | 218.3 | 0.893 | 0.917 | 266.9 |
    | B3 | BM25 | 10000 | 9 | 5/5 | 270.6 | 213.2 | 277.9 | 220.6 | 0.788 | 0.794 | 310.7 |
    | B3 | BM25 | 10000 | 13 | 5/5 | 322.3 | 239.0 | 332.1 | 243.9 | 0.742 | 0.734 | 370.3 |
    | B3 | BM25 | 50000 | 3 | 2/5 | 330.2 | 333.1 | 420.0 | 399.6 | 1.009 | 0.951 | 467.0 |
    | B3 | BM25 | 50000 | 9 | 3/5 | 467.0 | 406.9 | 502.2 | 429.2 | 0.871 | 0.855 | 557.4 |
    | B3 | BM25 | 50000 | 13 | 4/5 | 528.3 | 448.2 | 659.5 | 576.7 | 0.848 | 0.874 | 730.5 |
    | B3 | TSR | 10000 | 3 | 5/5 | 123.7 | 101.3 | 129.9 | 105.4 | 0.819 | 0.811 | 147.9 |
    | B3 | TSR | 10000 | 9 | 5/5 | 169.9 | 111.8 | 180.8 | 123.2 | 0.658 | 0.682 | 203.8 |
    | B3 | TSR | 10000 | 13 | 5/5 | 206.5 | 128.2 | 219.1 | 137.0 | 0.621 | 0.625 | 246.1 |
    | B3 | TSR | 50000 | 3 | 2/5 | 244.7 | 240.0 | 286.0 | 260.7 | 0.981 | 0.911 | 319.6 |
    | B3 | TSR | 50000 | 9 | 3/5 | 318.2 | 260.6 | 337.6 | 279.5 | 0.819 | 0.828 | 376.4 |
    | B3 | TSR | 50000 | 13 | 4/5 | 356.8 | 275.6 | 486.9 | 415.0 | 0.773 | 0.852 | 540.6 |
    | C3 | BM25 | 10000 | 3 | 5/5 | 233.7 | 209.6 | 255.8 | 226.6 | 0.897 | 0.886 | 286.4 |
    | C3 | BM25 | 10000 | 9 | 5/5 | 298.9 | 241.6 | 357.8 | 301.9 | 0.808 | 0.844 | 398.5 |
    | C3 | BM25 | 10000 | 13 | 5/5 | 399.2 | 318.5 | 429.9 | 348.0 | 0.798 | 0.810 | 477.9 |
    | C3 | BM25 | 50000 | 3 | 2/5 | 344.3 | 339.4 | 442.1 | 416.4 | 0.986 | 0.942 | 491.3 |
    | C3 | BM25 | 50000 | 9 | 3/5 | 514.8 | 458.0 | 548.9 | 491.7 | 0.890 | 0.896 | 608.8 |
    | C3 | BM25 | 50000 | 13 | 4/5 | 616.1 | 541.2 | 800.4 | 719.1 | 0.879 | 0.898 | 885.5 |
    | C3 | TSR | 10000 | 3 | 5/5 | 137.8 | 112.5 | 155.9 | 132.0 | 0.816 | 0.846 | 176.5 |
    | C3 | TSR | 10000 | 9 | 5/5 | 196.7 | 136.8 | 254.1 | 193.9 | 0.696 | 0.763 | 284.5 |
    | C3 | TSR | 10000 | 13 | 5/5 | 249.3 | 168.4 | 299.9 | 218.7 | 0.676 | 0.729 | 334.9 |
    | C3 | TSR | 50000 | 3 | 2/5 | 261.1 | 244.6 | 294.9 | 271.2 | 0.937 | 0.920 | 329.4 |
    | C3 | TSR | 50000 | 9 | 3/5 | 365.6 | 317.8 | 412.8 | 344.1 | 0.869 | 0.833 | 459.1 |
    | C3 | TSR | 50000 | 13 | 4/5 | 450.1 | 368.3 | 623.7 | 542.2 | 0.818 | 0.869 | 691.1 |

    RS-1: pass (0 differences over 2880 OFF/ON calls against HEAD, ids in order and float8 scores; truncated query at H 10000 in every (cell, leg): yes)
    RS-2: pass (BM25, H 10000, 75 timed calls per arm, ON <= 0.9 x OFF at p50 and p95: S1 p50 264.3 -> 206.5 (0.781), p95 337.4 -> 247.8 (0.734) met; S3 p50 273.4 -> 211.7 (0.774), p95 381.7 -> 267.7 (0.701) met)
      note: the first_pass share of the 04-57 profile also holds the hit pairs and pre0, which 1063 does not change
    RS-3: pass (48/48 readings with p95(ON) <= 1.10 x p95(OFF) + 5 ms)

    RS-4 (report-only)

    | cell | TSR H 10000 p50 OFF | p50 ON | p95 OFF | p95 ON |
    |---|---|---|---|---|
    | S1 | 169.8 | 113.3 | 245.9 | 161.9 |
    | S3 | 174.3 | 115.9 | 227.3 | 134.8 |
    | B3 | 169.9 | 111.8 | 215.7 | 134.0 |
    | C3 | 196.7 | 138.0 | 297.0 | 217.8 |
    RS-4 budget@10000: missed (max p95 293.5 ms)
    row shape S1: N 45000, avg length(lexical_tsv) 281.5, avg pg_column_size(lexical_tsv) 4460 bytes, compressed 1693
    row shape S3: N 135000, avg length(lexical_tsv) 281.5, avg pg_column_size(lexical_tsv) 4459 bytes, compressed 5129
    row shape B3: N 135000, avg length(lexical_tsv) 281.5, avg pg_column_size(lexical_tsv) 4459 bytes, compressed 5129
    row shape C3: N 135000, avg length(lexical_tsv) 281.5, avg pg_column_size(lexical_tsv) 4459 bytes, compressed 5129

    | cell | arm | leg | calls | total p50 ms | total p95 ms | first_pass share p50 | share p95 | scoring share p50 | share p95 |
    |---|---|---|---|---|---|---|---|---|---|
    | S1 | off | BM25 | 75 | 268.8 | 334.5 | 41.3% | 43.8% | 42.3% | 43.2% |
    | S1 | off | TSR | 75 | 176.9 | 250.5 | 6.6% | 6.3% | 65.2% | 60.5% |
    | S1 | on | BM25 | 75 | 214.1 | 256.0 | 25.9% | 26.3% | 52.8% | 55.4% |
    | S1 | on | TSR | 75 | 114.6 | 165.0 | 9.4% | 8.4% | 48.6% | 41.6% |
    | S3 | off | BM25 | 75 | 269.2 | 333.1 | 42.9% | 43.0% | 41.2% | 42.6% |
    | S3 | off | TSR | 75 | 180.7 | 244.6 | 7.0% | 6.7% | 66.5% | 68.9% |
    | S3 | on | BM25 | 75 | 217.3 | 249.5 | 27.5% | 27.9% | 51.6% | 53.6% |
    | S3 | on | TSR | 75 | 110.3 | 127.9 | 10.8% | 11.6% | 51.7% | 52.6% |

    RS-5: pass (4 cells, 8 overloads: proconfig, prosecdef, provolatile, proacl unchanged; marker and 1035/1036 pins in every overload; settings check accepts the five keys and refuses lexical_rescore_match = x)

    04-62 gate: PASS
    04-62 ship: body

Note beside RS-2: the first_pass role of the 04-57 profile also holds the gathered hit pairs and the `pre0` grouping, which 1063 does not
change; the gain came out larger than that caveat allowed for (BM25 first_pass share at H 10000 from 41-43% OFF to 26-28% ON, profile above).

RS-4 budget: the ON arm misses the 250 ms budget at H 10000 on S3 BM25 13 tokens (p95 293.5 ms; S1 BM25 13 tokens 255.4 ms); OFF misses it
by more (p95 416.2 and 344.6 ms). Report-only.

## Verdict

04-62 gate: PASS
04-62 ship: body

1063 keeps its body, its tests and the 04-60 AGENTS.md entries. Owner desk: in the 04-62 SUMMARY (the row write is offered because the gate
passed with `ship: body`).
