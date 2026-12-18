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

## Orchestrator decision (2026-12-18, under the owner's standing authority; the owner can overrule)

1051 and 1052 are inert without a `dense_profile_scope` row (the 1048 query text runs), so on legal and finance apply
1051 → 1052 → 1059 → 1062 in that order, each after its precheck; write no `dense_profile_scope` or `lexical_gather_term_order`
row and build no partial index. Medical: 1062 only; 1051, 1052 and 1059 recorded `blocked` (waiting for the medical halfvec
steps 1047/1048). Then read the 1045 advice on each site (read only).

Extra read-only probe: `hybrid_search_chunks` is the 1048 body (`v_halfvec`) on legal and finance (1051 precheck passes), not on
medical. `rag_chunk_halfvec` holds about 40.8k rows (legal) and 39.7k rows (finance).

## Plan for "执行 104d: legal+finance 1051 1052 1059 1062, medical 1062"

Legal, then finance (each file whole, its own BEGIN/COMMIT, main versions; stop the site at the first failure and report):
1. 1051 (`1051_dense_profile_scope.sql`): settings check gains `dense_profile_scope`; adds `rag_dense_hits_sql` and the index
   report functions; rewrites `hybrid_search_chunks` in place (marker `dense-profile-scope`). No row, so the dense query is the
   1048 text. Impact: function swap and a schema reload.
2. 1052 (`1052_halfvec_profile_scope.sql`): precheck needs 1047 and 1051. Adds `rag_chunk_halfvec.chunking_profile_id`, fills it
   for every copy row (one UPDATE over about 40k rows, then SET NOT NULL; seconds expected, well under the Management API limit),
   adds two triggers, the halfvec index report functions, and rewrites `hybrid_search_chunks` (marker `dense-profile-scope-halfvec`).
   Inert without the row. Impact: one short write lock on `rag_chunk_halfvec`.
3. 1059: as above (constraint key, helper, marker `lexical-gather-term-order`); no row, so the 1043 order runs.
4. 1062: read-only advice function.
5. Checks: 1059 pre-check and check queries and 1062 check from `train104d-live.sql`, plus marker checks for 1051/1052; then
   the 1045 advice query.

Medical: 1062 only, its check, then the 1045 advice. 1051, 1052 and 1059 not attempted (`blocked_1047_1048`).

No 1045 index is built here; each build waits for "执行 1045 <站点>".
## Step 2: apply (pending owner's "执行 104d: legal+finance 1051 1052 1059 1062, medical 1062" in this session)

## Separate step: train 104f (1063), folded in from ops/owner-desk-104f @ 8be84c4a8

1063 (main 7142378d, `1063_lexical_rescore_match.sql`) goes on legal and finance only, after the 104d chain there passes its checks;
medical not applicable (`blocked_1047_1048`). No `lexical_rescore_match` row. SQL and checks: `.planning/handoff/train104f-live.sql`
on that branch. Its own owner sentence: "执行 104f: legal+finance 1063". It is not covered by the 104d sentence.

Read-only probe (2026-12-18): `rag_bm25_search_chunks` is the 1048 body (markers `halfvec-search`, `rs-fallback:first-pass`,
`lexical-gather-bounded`) on legal and finance, one overload each; `lexical_rescore_match` rows 0. The remaining 1063 prerequisites
(1051, 1052, 1059 on `hybrid_search_chunks`) come from the 104d step.

Plan once both sentences are typed: per site, 104d chain → its checks → 1063 pre-check (all true, rows 0) → apply 1063 → 1063 checks.
