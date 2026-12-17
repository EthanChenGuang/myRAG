# Lexical scale gate: SUMMARY

Quick task `exec/quick-lexical-scale-gate`, section 2 of [LEXICAL-SCALE-GATE-PLAN.md](LEXICAL-SCALE-GATE-PLAN.md). Base `main` 2a31f3ac6.
Offline fixtures, native PostgreSQL 16.15 with pgvector 0.6.0 on a local cluster (4 cores, 15 GB RAM, the 04-53 settings: shared_buffers 2GB,
fsync off, JIT off, no parallel workers, random_page_cost 1.1), multi-tenant schema (setup file plus every migration, 1045 and 1051 to 1053
included). USD 0; no hosted database, no paid call, no Supabase project touched.

**Verdict: `lexical scale gate: FAIL (LS-1,LS-2,LS-3,LS-4,LS-5,LS-6,LS-7)`.** Full output: [LEXICAL-SCALE-GATE-BENCH.md](LEXICAL-SCALE-GATE-BENCH.md).

**Section 3 (RL-1 to RL-6, read-only readings on the four sites) is pending owner desk.** This task did not connect to any remote database.

## Registration

- `268d790dc`: cells, shapes and gate constants (`scripts/rag/bench/lexical-scale-gate-cells.json`), committed before the first gated cell.
  The gate script is VOID if the plan file or the registration changed since that commit (it had not).
- C10 did not fit the disk (measured 14.2 KB per row on S1; C10 predicted about 75 GB, 90 GB with the margin, against 59 GB free), so by the
  registered fallback it ran at 5x as **C5**, with a solo reference **S5** added, both registered before any gated run. LS-5 at 5x: 400 ms.
- Registered choices made under standing authority (owner may overturn): T10's nine tenants shift their marker frequencies (so whole-table
  `pg_stats` differ from the caller's and L-c is exercised); tenants are interleaved in runs of 25 rows; the N50 generation is a re-ingest of
  the same texts; LS-1 for E compares the S list filtered to passing rows as a prefix; LS-7 is applied per query.

## Shapes run

| Cell | Caller rows | Total rows | Index | Build (load / index / stats, s) |
|---|---|---|---|---|
| S1 | 45,000 | 45,000 | I1 | 5 / 24 / 16 |
| S3, E3, D3 | 135,000 | 135,000 (D3: 270,000) | I1 | 15 / 68 / 47 |
| B3, A3 | 135,000 | 270,000 | I1, I0 | 31 / 156 / 50 |
| C3 | 135,000 | 1,890,000 | I1 | 202 / 824 / 143 |
| S5 | 225,000 | 225,000 | I1 | 25 / 105 / 77 |
| C5 | 225,000 | 3,150,000 | I1 (+I0 companion) | 356 / 1453 / 315 |
| S10, D10 | 450,000 | 450,000 (D10: 900,000) | I1 | 55 / 259 / 164 |
| B10, A10 | 450,000 | 900,000 | I1, I0 | 117 / 547 / 177 |

## Results (numbers; work_mem 4MB unless said, p95 over 25 timed calls, B1 = gather 50000 and BM25 first pass 1)

| Cell | TSR p95 ms (3 / 9 / 13 tokens) | BM25 p95 ms (3 / 9 / 13) | Index the gather used | Lossy blocks (TSR, 3 tok) | W (3 tok) |
|---|---|---|---|---|---|
| S1 | 209 / 268 / 299 | 287 / 328 / 391 | 0401 | 0 | 1.00 |
| S3 | 213 / 247 / 374 | 299 / 355 / 490 | 0401 | 0 | 1.00 |
| S5 | 404 / 248 / 410 | 499 / 362 / 486 | 0401 | 25,222 | 1.50 |
| S10 | 603 / 265 / 284 | 686 / 367 / 416 | 0401 | 46,124 | 1.92 |
| B3 | 224 / 272 / 420 | 329 / 374 / 533 | 1045 | 0 | 1.00 |
| B10 | 578 / 373 / 314 | 914 / 455 / 479 | 1045 | 46,574 | 1.93 |
| A3 (no 1045) | 709 / 358 / 742 | 753 / 459 / 863 | 0401 | 46,402 | 2.92 |
| A10 (no 1045) | 1603 / 422 / 388 | 1374 / 492 / 749 | 0401 | 98,858 | 3.95 |
| C3 | 215 / 318 / 513 | 308 / 400 / 616 | 1045 | 0 | 1.00 |
| C5 | 465 / 370 / 579 | 548 / 484 / 709 | 1045 | 28,119 | 1.56 |
| D3 | 546 / 330 / 484 | 689 / 442 / 615 | 0401 | 39,858 | 2.63 |
| D10 | 788 / 347 / 359 | 788 / 469 / 483 | 0401 | 49,898 | 2.00 |
| E3 | 474 / 620 / 740 | 565 / 717 / 835 | 0401 + access GIN | 0 | 1.49 |

Report-only companions (p50 ms of the per-query timed run, TSR / BM25): B0 (no bound) S10 1131 / 5594, B10 1150 / 6188, A10 5040 / 5489,
D10 4467 / 7677; C5 with I0 under B1 2916 / 3423 against the gated C5 (I1, B1) p50 of 209 to 556 ms. No companion timed out (60 s).

## Gates

| Id | Result | Reading |
|---|---|---|
| LS-1 | FAIL | 128 queries with Sigma hits <= H compared; B, C and D identical. 4 differ, all E3 on the TSR leg (9 tok q2, 13 tok q3, both work_mem): the S list is not the restricted top 75, because the 1035 candidate cap (500 ranked matches) picks candidates from the unrestricted population; E's rows score higher than S's filtered rows. A reference artifact of the registered definition, not wrong rows for the restricted caller; recorded as FAIL as registered |
| LS-2 | FAIL | B3, B10, C3, C5: 1045 in every plan, 0401 idx_scan delta 0 (pass). S1, S3, S5, S10, D3, D10, E3: the planner keeps the 0401 index (one tenant and one profile, so 1045 narrows nothing it can see; E3 BitmapAnds 0401 with the access-groups GIN) |
| LS-3 | FAIL | 11 of 48 comparisons over 1.25 x S + 10 ms: B10 (2), C3 (1), C5 (8); C5 at 13 tokens is up to 1.46 x S5 |
| LS-4 | FAIL | D3 at 3 tokens (about 2.3 to 3 x S3: lossy bitmap) and E3 at every token count on 4MB (1.7 to 2.5 x S3) |
| LS-5 | FAIL | No I1 cell meets 250 ms at 1x or 3x on every leg and token count (S1 BM25 p95 287 to 391 ms); at 5x and 10x the 3-token queries reach 400 to 914 ms |
| LS-6 | FAIL | D3 (3 tokens, 4MB) reports 39,858 lossy blocks; every other 1x and 3x I1 cell 0. 10x (report-only): lossy at 3 tokens in S10, B10, D10 |
| LS-7 | FAIL | 88 TSR queries above H in B and C cells; 24 below 0.90 overlap@75, minimum 0.000 (C3 13 tok q2). The pg_stats term order differs from the caller's already in B3 (same vocabulary), strongly in C3 and C5 |
| LS-8 | report | A / B p95 factor 1.08 to 3.17 (largest at 3 tokens: 2.0 to 3.2) |

## What this says (for section 4 of the plan)

1. 1045 does its job where it is needed: with other tenants or a second profile (B, C) it is chosen and W stays 1.0 except where the bitmap
   goes lossy; without it (A) the leg is 1.1 to 3.2 times slower, and C5 without it is several times slower (p50 about 2.9 s against 0.2 to 0.6 s). Building 1045 on any
   site with a second tenant or profile is supported by the fixture evidence (finance before 11-21, medical).
2. Solo shapes never use 1045; that is the planner's correct choice, not a defect (LS-2 as registered asks for 1045 everywhere).
3. Dropped rows cost what the plan expected: non-current rows (D) and access-restricted rows (E) are filtered after the heap fetch
   (W up to 2.6), and at 3 tokens the bitmap goes lossy at 4MB from 3x on. Purging stale versions is the lever for D.
4. The 250 ms budget is not met by the lexical leg alone even at 1x on this machine with these synthetic queries (dominated by queries far
   above H). The 400 ms budget at 10x holds for 9 and 13 tokens but not 3 tokens (lossy). Input to stage 3 of VECTOR-SCALE.md and
   to `RAG_LEXICAL_DF_CUTOFF`, each behind its own gate.
5. LS-7 is a real finding: under H the ts_rank_cd leg's whole-table term order changes the result substantially once the table holds
   other tenants. Follow-up candidate: order terms by the tenant's stored df where lexical statistics exist (plan section 4).
6. A fixture result; it is not the real-population gate that turning the bounds on needs.

## Gates run in this task

- `lexical-scale-gate.py scale --report` (above). Python syntax of the bench scripts (`bash -n` on the shell files). No product code,
  no SQL migration, no env variable and no test file changed, so the repo gates (tsc, vitest, boundary/config checks, rag-db) were not run.

## Commits

- `268d790dc` multi-tenant cells, runner, registration.
- `090ffc0b3` scale gate script and cell driver.
- progress note, then this SUMMARY and the bench output.

## Deviations

- C10 ran at 5x (C5) with an added S5 reference, by the registered fallback.
- The container restarted twice during the run (S5 and B10 were interrupted); S5 was rerun on its intact database (the gate reads the
  latest row per cell, so the partial rows are superseded) and B10/A10 were rebuilt from scratch.

## Left for the owner

- Section 3, RL-1 to RL-6, on general, medical, legal and finance (read-only; RL-6 needs psql or the owner's go for a rolled-back transaction).
- Decisions of section 4: build 1045 where RL-1/RL-2 show more than one tenant or profile; stale-version purge where N is high; the LS-7
  follow-up (per-tenant term order) and whether LS-1's E definition and LS-2's solo cells should be amended for a future registration.
