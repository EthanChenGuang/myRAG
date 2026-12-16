# Phase 12, S12-4 legal: plan of the dense query on the half-precision copy (read-only)

Run 2026-12-14 about 21:56Z on the legal project, Management API, owner role, each statement inside `BEGIN;` with no COMMIT (the temp table `_hybrid_eff_profile` of the function is created as the function creates it, ON COMMIT DROP, and the transaction is rolled back when the connection ends). No write, no index or setting change, no deploy. The query vector is one stored chunk embedding (a vector, no text); the tenant key is taken in SQL and appears nowhere below.

## What was run

The dense statement of `hybrid_search_chunks` (1048) for the app's call shape, rebuilt from the function body: the same FROM, the same v_filter with every request filter NULL (no scopes, no effective date, no identifiers, no access keys, version scope current), `SET LOCAL hnsw.ef_search` as the function sets it (`least(greatest(2 x limit, 100), 1000)`), ANN mode (p_exact_scan_cutoff 0: `RAG_EXACT_SCAN_CUTOFF` unset, access groups off), `ORDER BY <dist> LIMIT <p_dense_limit>`. The app's search stage asked for 75 dense rows (trace counts dense 75), the dense-leg arms for 50; both were read.

## Reading

- halfvec, limit 75, ef_search 150: `Index Scan using rag_chunk_halfvec_hnsw`, 75 rows, 115.6 ms (warm). limit 50, ef_search 100: the same index, 4,530 ms on the first (cold) read with 22,493 index buffers read from disk, then warm.
- float4, limit 75: `Index Scan using idx_document_chunks_embedding`, 112.4 ms (warm).
- So the planner does pick the copy HNSW for this call shape: neither the filter, the operator class (`halfvec_cosine_ops` against `<=>` on `halfvec(1536)`), the cast nor ef_search keeps it off.
- Correction to the S12-4 finding recorded earlier in 12-LIVE-RECORD.md: the 625 sequential scans of `rag_chunk_halfvec` are this session's own dense-leg H-EXACT arm (per item one count probe and one exact scan: 2 x 293 = 586) plus the conversion checks, and the 25.1M tuples read match 586 x 41.8k. They are not the application's searches. During the application's halfvec eval-route arm (13:51Z to 13:59Z, 293 searches) the copy was therefore read neither by its HNSW (idx_scan stayed at the dense-leg's 293) nor by sequential scan: the application did not send `p_dense_storage => 'halfvec'`, and its searches were served by float4.
- Cause, not yet proven: in `src/lib/rag/backend/pgvector.ts` the halfvec argument is sent only when `halfvecReady()` (src/lib/rag/halfvec/readiness.ts) reads `ready`; that function reads any error, missing function or rejected call as not ready, caches it for 60 s and logs nothing, and the search stage's `dense_storage_unavailable` detail does not reach the eval trace or the `[RAG Trace]` log line. As service_role in SQL, `rag_halfvec_status` reads ready (21:53Z), so the failing part is between the app and PostgREST (for example the function absent from PostgREST's schema cache in the deployment's first minutes, or the rpc call shape), or a condition in `wantsHalfvec`.
- The legal verdict `halfvec equivalent` rests on the dense-leg arms (which did read the copy and its HNSW); the eval-route half of G12-SITE-4 compared float4 with float4.

## Proposed fix (not applied)

1. Make the fallback visible: log one `[Document Search]` warning with a reason code when `halfvecReady` reads not ready because of an error (count and code only), and carry the search stage detail (`dense_storage_halfvec` / `dense_storage_unavailable`) into the eval trace, so a site reading can prove which storage served.
2. Then one live check on legal: one search with the switch on, before and after reading `idx_scan` of `rag_chunk_halfvec_hnsw` (baseline 298 at 21:58:02Z; float4 HNSW 2,458).
3. Until 2 shows the copy serving, S12-5 stays not offered on legal, and the eval-route part of G12-SITE-4 is re-read.

## Plans

### halfvec, limit 75
```
Aggregate  (cost=23649.93..23649.94 rows=1 width=8) (actual time=110.725..110.732 rows=1 loops=1)
  Buffers: shared hit=7881 read=18501, local hit=150
  CTE t
    ->  HashAggregate  (cost=21633.81..21633.82 rows=1 width=39) (actual time=100.689..100.690 rows=1 loops=1)
          Group Key: document_chunks.tenant_key
          Batches: 1  Memory Usage: 24kB
          Buffers: shared hit=2400 read=18501
          ->  Seq Scan on document_chunks  (cost=0.00..21528.97 rows=41936 width=39) (actual time=30.157..92.663 rows=41878 loops=1)
                Filter: (embedding IS NOT NULL)
                Rows Removed by Filter: 20919
                Buffers: shared hit=2400 read=18501
  CTE qv
    ->  Limit  (cost=714.82..715.40 rows=1 width=34) (actual time=1.579..1.579 rows=1 loops=1)
          Buffers: shared hit=1817
          ->  Index Scan using document_chunks_pkey on document_chunks document_chunks_1  (cost=0.41..24278.63 rows=41936 width=34) (actual time=0.020..1.526 rows=1235 loops=1)
                Filter: (embedding IS NOT NULL)
                Rows Removed by Filter: 571
                Buffers: shared hit=1817
  CTE hits
    ->  Limit  (cost=594.56..1299.02 rows=75 width=24) (actual time=107.876..110.678 rows=75 loops=1)
          Buffers: shared hit=7881 read=18501, local hit=150
          InitPlan 3
            ->  CTE Scan on qv  (cost=0.00..0.02 rows=1 width=32) (actual time=1.582..1.583 rows=1 loops=1)
                  Buffers: shared hit=1817
          InitPlan 4
            ->  CTE Scan on t  (cost=0.00..0.02 rows=1 width=32) (actual time=100.694..100.695 rows=1 loops=1)
                  Buffers: shared hit=2400 read=18501
          InitPlan 5
            ->  CTE Scan on t t_1  (cost=0.00..0.02 rows=1 width=32) (actual time=0.000..0.001 rows=1 loops=1)
          ->  Nested Loop  (cost=594.50..130882.01 rows=13871 width=24) (actual time=107.875..110.664 rows=75 loops=1)
                Buffers: shared hit=7881 read=18501, local hit=150
                ->  Nested Loop  (cost=594.22..130269.53 rows=13871 width=50) (actual time=107.693..108.392 rows=75 loops=1)
                      Buffers: shared hit=7298 read=18501, local hit=150
                      ->  Nested Loop  (cost=594.07..65609.68 rows=27742 width=77) (actual time=107.670..108.255 rows=75 loops=1)
                            Buffers: shared hit=7298 read=18501
                            ->  Index Scan using rag_chunk_halfvec_hnsw on rag_chunk_halfvec h  (cost=593.65..24170.64 rows=41542 width=34) (actual time=107.612..107.832 rows=75 loops=1)
                                  Order By: (embedding <=> ((InitPlan 3).col1)::halfvec(1536))
                                  Filter: (tenant_key = (InitPlan 4).col1)
                                  Buffers: shared hit=6998 read=18501
                            ->  Index Scan using document_chunks_pkey on document_chunks c  (cost=0.41..1.00 rows=1 width=59) (actual time=0.005..0.005 rows=1 loops=75)
                                  Index Cond: (id = h.chunk_id)
                                  Filter: (is_current AND (status = ANY ('{ready,variant}'::text[])) AND (tenant_key = (InitPlan 5).col1))
                                  Buffers: shared hit=300
                      ->  Index Scan using _hybrid_eff_profile_pkey on _hybrid_eff_profile ep  (cost=0.15..2.32 rows=1 width=64) (actual time=0.001..0.001 rows=1 loops=75)
                            Index Cond: (doc_type = c.doc_type)
                            Filter: ((c.chunking_profile_id = profile_id) OR ((profile_id <> 'legacy'::text) AND (c.chunking_profile_id = 'legacy'::text) AND (c.chunk_kind = ANY ('{image,invoice_header}'::text[]))) OR ((profile_id <> 'legacy'::text) AND (c.chunking_profile_id = 'legacy'::text) AND (NOT EXISTS(SubPlan 7))))
                            Buffers: local hit=150
                            SubPlan 7
                              ->  Index Scan using idx_document_chunks_document_id on document_chunks c2  (cost=0.43..106.10 rows=62 width=0) (never executed)
                                    Index Cond: (document_id = c.document_id)
                                    Filter: (is_current AND (tenant_key = (InitPlan 6).col1) AND (chunking_profile_id = ep.profile_id))
                                    InitPlan 6
                                      ->  CTE Scan on t t_2  (cost=0.00..0.02 rows=1 width=32) (never executed)
                ->  Memoize  (cost=0.29..0.30 rows=1 width=16) (actual time=0.001..0.001 rows=1 loops=75)
                      Cache Key: c.document_id
                      Cache Mode: logical
                      Hits: 59  Misses: 16  Evictions: 0  Overflows: 0  Memory Usage: 2kB
                      Buffers: shared hit=33
                      ->  Index Only Scan using documents_pkey on documents d  (cost=0.28..0.29 rows=1 width=16) (actual time=0.004..0.004 rows=1 loops=16)
                            Index Cond: (id = c.document_id)
                            Heap Fetches: 0
                            Buffers: shared hit=33
  ->  CTE Scan on hits  (cost=0.00..1.50 rows=75 width=0) (actual time=107.878..110.709 rows=75 loops=1)
        Buffers: shared hit=7881 read=18501, local hit=150
Planning:
  Buffers: shared hit=652, local hit=1
Planning Time: 3.280 ms
Execution Time: 111.049 ms
```

### float4, limit 75
```
Aggregate  (cost=26863.94..26863.95 rows=1 width=8) (actual time=159.939..159.947 rows=1 loops=1)
  Buffers: shared hit=7672 read=18437, local hit=150
  CTE t
    ->  HashAggregate  (cost=21633.81..21633.82 rows=1 width=39) (actual time=149.248..149.250 rows=1 loops=1)
          Group Key: document_chunks.tenant_key
          Batches: 1  Memory Usage: 24kB
          Buffers: shared hit=2464 read=18437
          ->  Seq Scan on document_chunks  (cost=0.00..21528.97 rows=41936 width=39) (actual time=34.213..136.691 rows=41878 loops=1)
                Filter: (embedding IS NOT NULL)
                Rows Removed by Filter: 20919
                Buffers: shared hit=2464 read=18437
  CTE qv
    ->  Limit  (cost=714.82..715.40 rows=1 width=34) (actual time=1.581..1.582 rows=1 loops=1)
          Buffers: shared hit=1817
          ->  Index Scan using document_chunks_pkey on document_chunks document_chunks_1  (cost=0.41..24278.63 rows=41936 width=34) (actual time=0.029..1.533 rows=1235 loops=1)
                Filter: (embedding IS NOT NULL)
                Rows Removed by Filter: 571
                Buffers: shared hit=1817
  CTE hits
    ->  Limit  (cost=3786.80..4513.03 rows=75 width=24) (actual time=157.894..159.887 rows=75 loops=1)
          Buffers: shared hit=7672 read=18437, local hit=150
          InitPlan 3
            ->  CTE Scan on qv  (cost=0.00..0.02 rows=1 width=32) (actual time=1.585..1.586 rows=1 loops=1)
                  Buffers: shared hit=1817
          InitPlan 4
            ->  CTE Scan on t  (cost=0.00..0.02 rows=1 width=32) (actual time=149.253..149.255 rows=1 loops=1)
                  Buffers: shared hit=2464 read=18437
          ->  Nested Loop  (cost=3786.76..139379.17 rows=14003 width=24) (actual time=157.892..159.872 rows=75 loops=1)
                Buffers: shared hit=7672 read=18437, local hit=150
                ->  Nested Loop  (cost=3786.47..138797.68 rows=14003 width=50) (actual time=157.784..158.463 rows=75 loops=1)
                      Buffers: shared hit=6986 read=18437, local hit=150
                      ->  Index Scan using idx_document_chunks_embedding on document_chunks c  (cost=3786.32..73520.13 rows=28005 width=77) (actual time=157.743..158.286 rows=75 loops=1)
                            Order By: (embedding <=> (InitPlan 3).col1)
                            Filter: (is_current AND (embedding IS NOT NULL) AND (status = ANY ('{ready,variant}'::text[])) AND (tenant_key = (InitPlan 4).col1))
                            Buffers: shared hit=6986 read=18437
                      ->  Index Scan using _hybrid_eff_profile_pkey on _hybrid_eff_profile ep  (cost=0.15..2.32 rows=1 width=64) (actual time=0.002..0.002 rows=1 loops=75)
                            Index Cond: (doc_type = c.doc_type)
                            Filter: ((c.chunking_profile_id = profile_id) OR ((profile_id <> 'legacy'::text) AND (c.chunking_profile_id = 'legacy'::text) AND (c.chunk_kind = ANY ('{image,invoice_header}'::text[]))) OR ((profile_id <> 'legacy'::text) AND (c.chunking_profile_id = 'legacy'::text) AND (NOT EXISTS(SubPlan 6))))
                            Buffers: local hit=150
                            SubPlan 6
                              ->  Index Scan using idx_document_chunks_document_id on document_chunks c2  (cost=0.43..106.10 rows=62 width=0) (never executed)
                                    Index Cond: (document_id = c.document_id)
                                    Filter: (is_current AND (tenant_key = (InitPlan 5).col1) AND (chunking_profile_id = ep.profile_id))
                                    InitPlan 5
                                      ->  CTE Scan on t t_1  (cost=0.00..0.02 rows=1 width=32) (never executed)
                ->  Memoize  (cost=0.29..0.30 rows=1 width=16) (actual time=0.001..0.001 rows=1 loops=75)
                      Cache Key: c.document_id
                      Cache Mode: logical
                      Hits: 59  Misses: 16  Evictions: 0  Overflows: 0  Memory Usage: 2kB
                      Buffers: shared hit=33
                      ->  Index Only Scan using documents_pkey on documents d  (cost=0.28..0.29 rows=1 width=16) (actual time=0.003..0.003 rows=1 loops=16)
                            Index Cond: (id = c.document_id)
                            Heap Fetches: 0
                            Buffers: shared hit=33
  ->  CTE Scan on hits  (cost=0.00..1.50 rows=75 width=0) (actual time=157.896..159.922 rows=75 loops=1)
        Buffers: shared hit=7672 read=18437, local hit=150
Planning:
  Buffers: shared hit=573, local hit=1
Planning Time: 2.731 ms
Execution Time: 160.811 ms
```
