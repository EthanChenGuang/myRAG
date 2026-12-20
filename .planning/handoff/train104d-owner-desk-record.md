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
## Step 2: apply (owner typed "执行 104d: legal+finance 1051 1052 1059 1062, medical 1062" and "执行 104f: legal+finance 1063" in this session, 2026-12-18)

Files: main 204bdbb2b (1051, 1052, 1059 and 1062 are byte-identical on 7142378d); 1063 from 7142378d. Each sent whole to the Management API
query endpoint.

### legal (`qxtrsysycjypvnamozzt`): stopped at 1052
- 1051: applied (HTTP 201, about 1 s). Check: one `hybrid_search_chunks`, marker `dense-profile-scope` present, proconfig
  `search_path=""`, `statement_timeout=15s`; `rag_dense_hits_sql` present; settings check knows `dense_profile_scope`;
  `rag_runtime_settings` rows 0 (switch off, 1048 dense text runs).
- 1052: **failed, rolled back**: `57014 canceling statement due to statement timeout` after 122 s. Check afterwards: no
  `rag_chunk_halfvec.chunking_profile_id`, no 1052 triggers, no `rag_halfvec_profile_indexes()`, no transaction left open.
  Likely cause: the backfill `UPDATE rag_chunk_halfvec ... SET chunking_profile_id` over about 40.8k rows re-inserts every row into
  the copy's HNSW index (indexes on the copy: btree, hnsw, btree), the same cost as the 1031/1033 notes (about 3 ms a row), which
  exceeds the 2-minute limit of the Management API path.
- 1059, 1062, 1063: not attempted (site stops at the first failure). Legal is left at 1051 only, which is inert.

### finance (`muqcvcufvtfwhmrhqdjc`): not started
Its 1052 backfill covers about 39.7k rows with the same HNSW index, so the same timeout is expected. Held for a decision on how to run 1052.

### medical (`fsgaeysipkukqoocgzbx`): 1062 applied
- 1062: applied (HTTP 201, under 1 s). Check: one row `rag_lexical_index_advice()`, prosecdef false, provolatile `s`, proconfig
  `search_path=""`, `statement_timeout=60s`; service_role EXECUTE true, authenticated false, anon false.
- 1051, 1052, 1059, 1063: not applicable (`blocked_1047_1048`).
- 1045 advice (read only; the API's read-only role lacks EXECUTE, so run as postgres inside `BEGIN TRANSACTION READ ONLY`):
  tenants 2+, profiles 1+, counts_source `live_profile_index`, counts_complete false, btree_gin_installed false, index_present false,
  advice **build_1045**. Building it is a separate owner action: "执行 1045 medical".

### Open decision: how to run 1052 on legal and finance
1052 is one BEGIN/COMMIT, so it needs a path with a longer statement timeout: either the SQL editor, or the same file through the
API with `SET LOCAL statement_timeout = '600s';` added after its `BEGIN` (that changes the procedure, so it needs an owner/orchestrator
decision). The backfill holds a write lock on `rag_chunk_halfvec` while it runs (a few minutes at the cost above). After 1052, the
rest of the chain (1059, 1062, then 1063) is expected to take seconds.

## Separate step: train 104f (1063), folded in from ops/owner-desk-104f @ 8be84c4a8

1063 (main 7142378d, `1063_lexical_rescore_match.sql`) goes on legal and finance only, after the 104d chain there passes its checks;
medical not applicable (`blocked_1047_1048`). No `lexical_rescore_match` row. SQL and checks: `.planning/handoff/train104f-live.sql`
on that branch. Its own owner sentence: "执行 104f: legal+finance 1063". It is not covered by the 104d sentence.

Read-only probe (2026-12-18): `rag_bm25_search_chunks` is the 1048 body (markers `halfvec-search`, `rs-fallback:first-pass`,
`lexical-gather-bounded`) on legal and finance, one overload each; `lexical_rescore_match` rows 0. The remaining 1063 prerequisites
(1051, 1052, 1059 on `hybrid_search_chunks`) come from the 104d step.

Plan once both sentences are typed: per site, 104d chain → its checks → 1063 pre-check (all true, rows 0) → apply 1063 → 1063 checks.

### Second attempt at legal 1052 (orchestrator procedure decision, 2026-12-18)
Deviation from the file (recorded as decided): `SET LOCAL statement_timeout = '900s'; SET LOCAL lock_timeout = '10s';` added right after
`BEGIN`; the migration text was otherwise unchanged. Sent through the Management API.
- The HTTP call ended with Cloudflare **524** at 125 s (the API's HTTP limit), while the backend kept running the 1052 transaction.
- A read-only lock check found that the transaction held **AccessExclusiveLock on `document_chunks`** (from
  `DROP TRIGGER IF EXISTS rag_chunk_halfvec_profile_follow ON public.document_chunks`, held to COMMIT) and on `rag_chunk_halfvec`, while
  it ran the long backfill UPDATE. A live retrieval query on `document_chunks` was waiting on it. So every legal retrieval was blocked
  for as long as the transaction ran, which the first attempt (122 s) also did.
- To stop the outage, I cancelled this session's own 1052 backend with `pg_cancel_backend` (only that pid, only while its query was the
  1052 text) at about 2 min 40 s. Afterwards: no active 1052 backend, no locks on `document_chunks` or `rag_chunk_halfvec`, no waiters,
  no transaction left open, and none of 1052's objects (column, triggers, function). It rolled back fully.
- Legal remains at 1051 only (inert). Finance was not started and is held.

Finding for the plan owner: as written, 1052 cannot be applied to a live site with traffic through any path, SQL editor included,
without a retrieval outage. The trigger DDL takes AccessExclusiveLock on `document_chunks` in the same transaction as an
O(copy rows x HNSW insert) backfill, about 2.5 minutes or more at about 40k rows. A fix needs a new 1052 approach (for example, do the
backfill in batches outside the DDL transaction, or put the trigger DDL in its own short transaction after the backfill), or an
owner-scheduled maintenance window.

## Step 3: 1052 online apply (owner typed "执行 1052 online" in this session, fix/1052-online-apply@7c352782, supabase/ops/1052-online/)

### legal (`qxtrsysycjypvnamozzt`): complete
- Lock-wait check before 01: waiting locks 0, blocked backends 0, idle in transaction 0.
- 01-prepare: OK (3.4 s); copy rows 41,878, all NULL.
- 02 backfill: first batch at 2000 took 47.0 s (about 23 ms a row, not the README's 3 ms; not under 10 s, so no move to 5000).
  Batch lowered to 1000 per the README (a call over 30 s → lower; same result). 40 more calls, 9.4 to 56.5 s each (median about 14 s);
  lock-wait check after every call: 0 waits throughout. End: null_rows 0, remaining_rows 0.
- 03-follow-trigger: OK (3.4 s). Lock-wait check after 03: 0 / 0 / 0. 02 catch-up: 0 rows left.
- 04-not-null: OK (6.4 s). 05-functions: OK (0.8 s; returns no row). Lock-wait check after 05: 0 / 0 / 0.
- check.sql: **ok true** (functions_equal_1052, hybrid_overloads 1, hybrid_patched, both triggers, column NOT NULL, no helper constraint,
  copy rows 41,878, mismatched 0).
- 1059 (`SET lock_timeout = '5s';` sent as a separate first statement, file unchanged): applied on the first try. Check:
  `hybrid_search_chunks` patched, keeps 1044 and 1051, proconfig search_path "" + 15 s; helper secdef false, search_path ""; both
  service_role only; constraint knows the key; term-order rows 0.
- 1062 (same prefix): applied on the first try; check as expected (STABLE, search_path "", 60 s, service_role only).
- 1063 pre-check all true, rescore rows 0; 1063 (same prefix): applied on the first try. Check: both functions rescore-patched, keep 1043
  and 1044, `hybrid_search_chunks` keeps 1059; secdef false, search_path "" + 15 s; service_role only; constraint knows the 1063, 1059 and
  1051 keys; `rag_runtime_settings` rows 0 (every switch off). Lock-wait check after: 0 / 0 / 0.
- 1045 advice: tenants 2+, profiles 1+, btree_gin installed, index present and valid → **present** (no action).

### finance (`muqcvcufvtfwhmrhqdjc`): complete
- Lock-wait check before the work: 0 / 0 / 0. 1051 (with `SET lock_timeout = '5s';` first): applied on the first try; marker present,
  `rag_dense_hits_sql` present, settings check knows `dense_profile_scope`, rows 0.
- Lock-wait check before 01: 0 / 0 / 0. 01-prepare: OK (7.7 s); copy rows 42,167, all NULL.
- 02 backfill: first batch at 2000 took 41.0 s (not under 10 s, so no 5000); lowered to 1000 as on legal. 41 calls, 2.3 to 9.4 s
  (median 6.2 s); lock-wait check after every call: 0 waits. End: null_rows 0, remaining_rows 0.
- 03: OK (0.9 s). Lock-wait check after 03: 0 / 0 / 0. 02 catch-up: 0. 04: OK (1.1 s). 05: OK (0.8 s). Lock-wait check after 05: 0 / 0 / 0.
- check.sql: **ok true** (functions_equal_1052, hybrid_overloads 1, patched, both triggers, NOT NULL, no helper constraint, copy rows
  42,167, mismatched 0).
- 1059, 1062 and 1063 (each with `SET lock_timeout = '5s';` first): all applied on the first try, no 55P03. Checks are the same as legal
  (1059: patched, keeps 1044 and 1051, term-order rows 0; 1062: STABLE, search_path "", 60 s, service_role only; 1063 pre-check all
  true, both functions rescore-patched, constraint knows 1063, 1059 and 1051 keys, rescore rows 0, settings rows 0). Lock-wait check
  after: 0 / 0 / 0.
- 1045 advice: tenants 1, profiles 1, counts complete, btree_gin not installed, no index → **not_needed** today. With the second tenant
  (due 11-21 by plan) it will read build_1045; re-read the advice after that load and then ask "执行 1045 finance".

## Final state (2026-12-18)
| Site | 1051 | 1052 | 1059 | 1062 | 1063 | settings rows | 1045 advice |
| --- | --- | --- | --- | --- | --- | --- | --- |
| legal | yes | yes (online, check ok) | yes | yes | yes | 0 | present |
| finance | yes | yes (online, check ok) | yes | yes | yes | 0 | not_needed (1 tenant) |
| medical | blocked_1047_1048 | blocked | blocked | yes | blocked | 0 | build_1045 → "执行 1045 medical" |

Every new switch is off: no `dense_profile_scope`, `lexical_gather_term_order` or `lexical_rescore_match` row, and no partial index was built.
Medical's halfvec steps (1047, 1048) remain the open item, then 1051, 1052 (online), 1059 and 1063 there.

## Step 4: 1045 on medical (owner typed "执行 1045 medical" in this session, 2026-12-18)
Following `.planning/quick/261208-lpgin-lexical-narrow-gin/OWNER-APPLY.md` through the Management API, one statement per request.
- Pre-check (read only): lock waits 0; `btree_gin` available (1.3), not installed; 50,604 chunks with lexical text; old
  `idx_document_chunks_lexical_tsv` 102 MB, valid; new index absent.
- 2a `CREATE EXTENSION IF NOT EXISTS btree_gin WITH SCHEMA extensions`: OK.
- 2b: a request combining `SET statement_timeout = 0` with the CREATE INDEX CONCURRENTLY was refused with 25001 (multi-statement request
  is a transaction block; nothing created). The bare `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_lexical_tenant_profile
  ... USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL` alone: OK in 32.8 s (under the 120 s default).
- 2c: indisvalid true, indisready true, 22 MB. Lock waits after: 0.
- 2d: `1045_lexical_narrow_gin.sql` (main 7142378d) whole, with `SET lock_timeout = '5s';` first: OK (no-op, valid index kept).
  `ANALYZE public.document_chunks`: OK (8.8 s).
- Advice afterwards: tenants 2+, profiles 1+, btree_gin installed, index present and valid → **present**. Lock waits 0.
- Old index 0401 kept (OWNER-APPLY step 5 is optional, after a few days of `idx_scan`). The before/after timing comparison (step 3) was
  not run here.

Updated 1045 column: legal present, finance not_needed (1 tenant), medical **present**.
