# Train 104d owner desk record (1059, 1062)

Branch `ops/owner-desk-104d` (started at 6a4aae61c). Migration files: main 204bdbb2b0a9ae5915e169e22280329e2f152c62.
Sites (all multi-tenant), order: legal `qxtrsysycjypvnamozzt` → finance `muqcvcufvtfwhmrhqdjc` → medical `fsgaeysipkukqoocgzbx`.
General production `ppvywaxrycaxrtrrditl` is not touched. Counts and states only.

## Step 1: read-only probe (2026-12-18, Management API, `read_only: true`)

| Check | legal | finance | medical |
| --- | --- | --- | --- |
| 1057 (`rag_lexical_stats_runs`, `rag_lexstats_run_page`; ledger row) | in | in | in |
| 1058 (cursor `IS DISTINCT FROM` predicate; ledger row) | in | in | in |
| 1059 (marker `lexical-gather-term-order`, helper, constraint key) | not in | not in | not in |
| 1062 (`rag_lexical_index_advice()`) | not in | not in | not in |
| 1044 `rag_runtime_settings` / `rs-fallback:gather` | yes / yes | yes / yes | yes / yes |
| 0900 lexical statistics tables | yes | yes | yes |
| 1043 marker `lexical-gather-bounded` | yes | yes | yes |
| 1047 `rag_chunk_halfvec` | yes | yes | **no** |
| 1048 (`p_dense_storage` on `hybrid_search_chunks`) | yes | yes | **no** |
| 1051 (`dense-profile-scope` marker, `rag_dense_hits_sql`) | **no** | **no** | **no** |
| 1052 (`rag_halfvec_profile_indexes()`) | **no** | **no** | **no** |
| `hybrid_search_chunks` overloads | 1 | 1 | 1 |
| `rag_runtime_settings` rows | 0 | 0 | 0 |
| 1045 index `idx_document_chunks_lexical_tenant_profile` | present | absent | absent |
| tenants with documents | 2+ | 1 | 2+ |

## Finding: 1059 cannot be applied on any site as it stands

1059's patch step requires the `dense-profile-scope` marker (1051) in `hybrid_search_chunks` and raises 55000
"apply 1048, 1051 and 1052 first" otherwise (its BEGIN/COMMIT rolls the constraint and helper back, so nothing would change).
1051 and 1052 are not applied on legal, finance or medical. Medical further lacks 1047 and 1048, and 1052 needs 1047, so on
medical 1059 depends on 1047: out of scope for this desk (stop condition), reported to the orchestrator.

Applying 1051 and 1052 on legal and finance is not part of train 104d; it needs its own owner decision (1051 rewrites
`hybrid_search_chunks`, inert without the `dense_profile_scope` row; 1052 adds a column and triggers on `rag_chunk_halfvec`).

## Plan for "执行 104d legal finance medical"

Per site, in order legal → finance → medical:
1. 1059: skipped (blocked as above), recorded `blocked_1051_1052` (medical: `blocked_1047`). Not attempted.
2. 1062: apply the main file whole (one BEGIN/COMMIT; creates one read-only function, redefines nothing, no table, column or
   index; precheck needs `document_chunks.lexical_tsv` and `chunking_profile_id`, present on all three). Expected impact: none on
   serving; a schema reload NOTIFY.
3. Run the 1062 check query and the advice query (read only); record counts/states.
4. 1045: record the advice only. Expected: legal `present` (index already there; validity read from the advice), finance
   `not_needed` today with one tenant (becomes `build_1045` when the second tenant loads, by 11-21 per plan), medical `build_1045`
   (2+ tenants). Any build waits for "执行 1045 <站点>".

## Step 2: apply (pending owner's "执行 104d legal finance medical" in this session)
