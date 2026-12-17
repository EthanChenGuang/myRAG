# Paged lexical statistics bench (plan 04-55 Task 2, gate registered in 04-54, migration 1057)

Branch `exec/04-55`. Script: `scripts/rag/bench/lexstats-paged-bench.sh` (`build`, `run`, `cluster`, `multi`, `gate`), on top of the 04-53 harness (`lexical-scale-load.sql`, `lexical-scale-shim.sql`; same halfvec stub, same generator of neutral tokens).

pre-registered: 04-54-PLAN.md @ 6e71dfb873e1bc51b92fce64e84fecc3ae8f220e (gate section first written in 5a13a004, unchanged since; `git diff 5a13a004 6e71dfb8` shows no change to the gate section; not edited after any run)

## Environment
- PostgreSQL 16.15 (Ubuntu packages), pgvector 0.6.0 (Ubuntu packages), local cluster on port 5544, Unix socket only.
- 4 vCPU (Intel Xeon @ 2.30GHz), 15 GB RAM, virtio disk. Settings as the 04-53 bench: `shared_buffers=2GB`, `work_mem=64MB`, `fsync=off`, `synchronous_commit=off`, `full_page_writes=off`, JIT off, `max_parallel_workers_per_gather=0`, `random_page_cost=1.1`.
- Single-tenant schema (`supabase/single-tenant-setup.sql` plus every migration in order, 1057 included), tenant `s:default`, one profile (`legacy`), 30 documents. Multi-tenant reading: `supabase/multi-tenant-setup.sql` plus the multi-tenant mode files, tenants `u:…aa` and `u:…bb`.
- Data: 63,000 and 630,000 chunks (each about 300 tokens, 60,020 distinct lexemes); GIN built after loading, VACUUM ANALYZE. The 630k database is 10 GB.
- Driver: psycopg2 with autocommit, one connection; every `rag_lexstats_run_page` and final call is its own transaction and is timed by the client (wall time including the round trip). Reference: one-shot `rag_lexstats_rebuild` with `statement_timeout = 0`, copied into `bench_ref_*`; equality is `EXCEPT ALL` in both directions on df, corpus and the cluster ledger.
- Gated runs (`run <n> 5000 main`) ran with nothing else on the machine, except the 63k run, which overlapped the fixture smoke run (G1 is equality only).

## Gate output (verbatim)
```
G1: PASS - 63k differences {'corpus_live_minus_ref': 0, 'corpus_ref_minus_live': 0, 'df_live_minus_ref': 0, 'df_ref_minus_live': 0, 'units_live_minus_ref': 0, 'units_ref_minus_live': 0}
G2: PASS - 630k differences {'corpus_live_minus_ref': 0, 'corpus_ref_minus_live': 0, 'df_live_minus_ref': 0, 'df_ref_minus_live': 0, 'units_live_minus_ref': 0, 'units_ref_minus_live': 0}
G3: PASS - 630k page calls 128, max 3159.8 ms (limit 10000)
G4: PASS - 630k finish_rebuild [140.7] ms (limit 60000)
G5: PASS - 630k finish_check [73.0] ms, clean=True (limit 60000)
G6: PASS - 630k page read EXPLAIN index scan in id order, no Sort, no Seq Scan: custom=True generic=True
```

04-54 gate: PASS

## Gated readings
| Id | Reading | Rule | Result |
|---|---|---|---|
| G1 | 63k: paged rebuild against one-shot rebuild, df and corpus | 0 differences | 0 and 0 (cluster ledger 0) |
| G2 | 630k: same | 0 differences | 0 and 0 (cluster ledger 0) |
| G3 | 630k: `rag_lexstats_run_page`, every call (128: 1 settle, 127 pages) | max <= 10 s | max 3.16 s, p50 2.72 s, p95 2.94 s |
| G4 | 630k: `rag_lexstats_run_finish_rebuild` | <= 60 s | 0.14 s (one call, `done`) |
| G5 | 630k: `rag_lexstats_run_finish_check` on the rebuilt tenant | <= 60 s, clean | 0.07 s, `clean = true` |
| G6 | 630k: EXPLAIN of the page read at a mid-run cursor | index scan in id order, no Sort, no Seq Scan | `Index Scan using document_chunks_pkey`, custom and generic plan |

## Report-only readings
| Reading | Value |
|---|---|
| 630k one-shot rebuild / one-shot check (no timeout) | 112.7 s / 108.2 s (both near the 120 s function timeout of 1042) |
| 630k paged rebuild, whole run (page size 5,000) | 345 s, 127 pages; paged check 337 s; df rows 60,020, corpus rows 1 |
| 630k page size 2,000 | 316 pages, page p50 1.39 s, p95 1.58 s, max 1.78 s; final 0.14 s; equality 0/0; check clean |
| 630k page size 10,000 | 64 pages, page p50 4.79 s, p95 5.01 s, max 5.08 s; final 0.14 s; equality 0/0; whole run 302 s; check clean |
| 63k paged rebuild (page size 5,000) | 13 pages, max 3.0 s (machine shared with the smoke run), final 0.22 s, whole run 36 s; one-shot 9.9 s |
| 63k cluster run (9,000 chunks in 2,000 clusters) | equality with the one-shot cluster rebuild: df, corpus and ledger 0/0; rebuild final 0.31 s, whole run 71 s (one-shot 20.8 s); paged check final 0.78 s, clean |
| Multi-tenant, 2 × 315k, without `(tenant_key, id)` index | 64 pages, p50 2.90 s, max 3.16 s; plan: `document_chunks_pkey`, `Index Cond: (id > cursor)`, `Filter: tenant_key` (custom) |
| Multi-tenant, 2 × 315k, with `(tenant_key, id)` index | 64 pages, p50 2.87 s, max 2.96 s; plan: `idx_document_chunks_tenant_id`, `Index Cond: (tenant_key = … AND id > cursor)` (custom) |
| 3.15M chunks | not run: about 50 GB and several hours on this machine (the 630k run with its reference took 21 minutes); report-only |

## Findings (no threshold or approach changed)
- W1 (multi-tenant page bound). With the `(tenant_key, id)` index the page read bounds both columns in the index; without it the plan walks the primary key and filters `tenant_key`. In this bench the two tenants' ids do not interleave (tenant A's ids all sort below tenant B's), so the filter cost does not show here. With interleaved random UUIDs, a tenant that holds a small share of a large table reads about (1 / share) rows per page. The owner step in AGENTS.md (`CREATE INDEX CONCURRENTLY … (tenant_key, id)`) stands.
- Generic plan of the page read. Under `plan_cache_mode = force_generic_plan` the cursor test `($2 IS NULL OR c.id > $2)` is a Filter, not an Index Cond (single- and multi-tenant, with or without the new index). At a cursor 620k rows in, the generic read alone measured 1.19 s, the custom read 4.5 ms. In the bench, page times stayed flat from the first page to the last (first ten 2.61–2.80 s, last ten 2.66–2.73 s), so PL/pgSQL ran custom plans here. If it ever picks the generic plan, the cost grows with the cursor, which matters for tenants of several million chunks against the 30 s page timeout. A rewrite of the predicate in 1057 (for example two statements, or `c.id > COALESCE(cursor, nil uuid)` with the first page handled apart) would remove the dependency; proposed as a follow-up, not done here.
- W2 (dirty reconciliation). The reconciliation read of the chunks (`new_u`) uses `idx_document_chunks_dup_cluster` (`Index Cond: dup_cluster_id = ANY (…)`) with an Incremental Sort presorted on the cluster id. The shadow-ledger read (`old_u`) is an Index Only Scan on `rag_lexical_stats_run_units_pkey` by tenant with the cluster array as a Filter, so it reads the tenant's whole shadow ledger per drain round. That is cheap at 2,000 clusters; it grows with the cluster count. Recorded, not changed.

## Follow-up: migration 1058, cursor test under a generic plan (quick 04-56)
Branch `exec/quick-04-56-cursor-predicate`. 1058 rewrites the page read's cursor test of `rag_lexstats_run_page` to `c.id >= COALESCE(cursor, nil uuid) AND c.id IS DISTINCT FROM cursor` (rows read unchanged; the nil uuid is read on the first page). Same host type and harness (PostgreSQL 16, pgvector, port 5544, socket only); the bench script now takes `BENCH_PLAN_CACHE_MODE=force_generic_plan`, which sets `plan_cache_mode` for every page and final call, so PL/pgSQL runs the generic plan throughout.

| Reading (page size 5,000, `force_generic_plan` on every call) | Result |
| --- | --- |
| 63k: page calls | 13 pages, p50 2.89 s, max 3.16 s; final rebuild 0.22 s, final check 0.07 s, clean; equality df, corpus, ledger 0/0 |
| 630k: page calls | 127 pages, p50 1.96 s, max 3.91 s (page 40, while a test run shared the 4 CPUs; first ten pages up to 3.60 s under the same load), last ten pages 1.59–2.78 s, so no growth with the cursor; final rebuild 0.17 s, final check 0.12 s, clean; equality df, corpus, ledger 0/0; one-shot reference 155 s |
| 630k: EXPLAIN of the page read at a mid-run cursor | `Index Cond: (id >= COALESCE($2, nil uuid))` in the generic plan and `Index Cond: (id >= <cursor>)` in the custom plan; no Sort, no Seq Scan |
| 630k: the read alone at a 620k cursor, generic plan (EXPLAIN ANALYZE) | 1057 test: Filter, 620,001 rows removed, 1,361 ms; 1058 test: Index Cond, 1 row removed (the cursor row), 5.9 ms (custom plan 5.6 ms) |

Finding 1 above is closed by 1058: the page read no longer depends on PL/pgSQL choosing a custom plan.
