# Owner desk run sheets, 2026-12-19 (preparation only; nothing written)

Migration files: main `77ebbe59e9287eebc52793913db007442b3849af`. Online 1052: `supabase/ops/1052-online/` (same as fix/1052-online-apply@7c352782).
Every write request: Management API `POST /v1/projects/<ref>/database/query`, one file (or one online step) per request, `SET lock_timeout = '5s';`
sent as a separate first statement in the same request (file text unchanged). On 55P03 send the same request again (at most 5 times); on
any other error, a 524, or a check that does not read as expected, stop the site and report (after a 524, first check read only whether
the backend committed, rolled back or is still running, as on 12-18). Lock-wait checks (waiting locks, blocked backends, idle in transaction)
before the first step, after each step that touches `documents` or `document_chunks`, and at the end. No switch rows
(`dense_profile_scope`, `lexical_gather_term_order`, `lexical_rescore_match`, `rag_halfvec_state`) are written and no partial index is built.

## A. medical `fsgaeysipkukqoocgzbx`

### Preflight (read only, 2026-12-19)
- pgvector 0.8.2 (halfvec available). 1038 present (`rag_reference_keys`), 1044 present, `hybrid_search_chunks` and `rag_bm25_search_chunks`
  carry the 1043 bodies with the 1044 fallback lines (1048's precheck passes); one overload each, both `search_path=""`, `statement_timeout=15s`.
- Absent: 1047 (`rag_chunk_halfvec`), 1048, 1049, 1050, 1051, 1052, 1053, 1059, 1063. Present: 1057, 1058, 1062, 1045 index.
- `rag_purge_store_inventory` currently carries the 1057 rows.
- `document_chunks`: about 51.2k rows (50,403 with a float4 vector), 7.7 GB total, 4 tenants, 1 chunking profile, 26 triggers.
- Long transactions 0, waiting locks 0, `rag_runtime_settings` rows 0.

### Findings that shape the order
1. 1047 redefines `rag_purge_store_inventory` from the 1038 body, which drops the 1057 rows. Its own re-run rule: after 1047, re-run 1050,
   1057 and then 1058. So 1057 and 1058 are re-applied here.
2. 1051's precheck needs the 1048 body (`v_halfvec`), so 1048 must come before 1051. 1049 (legacy RPCs) belongs with 1048 (re-run rule:
   then 0410).
3. With no `rag_halfvec_state` row nothing is copied: `rag_chunk_halfvec` stays empty, so the 1052 online backfill has 0 rows and every
   step is sub-second.
4. Lock exposure: 1047 (`DROP TRIGGER IF EXISTS rag_chunk_halfvec_sync ON public.document_chunks`) and 1057 (its three run triggers on
   `document_chunks`) take AccessExclusiveLock on `document_chunks` for the rest of their transaction. Both transactions are function and
   catalog work only (1047 builds its HNSW index on an empty table), so the hold is about a second; the 5 s lock_timeout bounds the queue.
   1048, 1049, 1050, 1051, 1058, 1059, 1063 and 0410 take no table lock on `documents` or `document_chunks` (1051/1059/1063 take
   `rag_runtime_settings`, 0 rows).
5. 1053 (legacy RPC profile scope) is not on legal or finance either and is not in this request; it can follow 1049 later on all three sites.
6. The trigger `rag_chunk_halfvec_sync` from 1047 runs on every chunk insert and every embedding or tenant_key update and writes nothing
   while no tenant has a state row (a small per-write cost).

### Run sheet A1: "执行 1047 medical" (halfvec base)
| # | Request | Expect | Time |
| --- | --- | --- | --- |
| 0 | lock-wait check (read only) | 0 / 0 / 0 | <1 s |
| 1 | `1047_halfvec_store.sql` | 201 | ~1-3 s |
| 2 | lock-wait check | 0 / 0 / 0 | <1 s |
| 3 | `1050_halfvec_convert.sql` | 201 | ~1 s |
| 4 | `1057_lexstats_paged_runs.sql` (re-run, 1047 rule) | 201 | ~2-5 s |
| 5 | `1058_lexstats_page_cursor_index_cond.sql` (re-run) | 201 | ~1 s |
| 6 | lock-wait check | 0 / 0 / 0 | <1 s |
| 7 | `1048_halfvec_search.sql` | 201 | ~2-5 s |
| 8 | `1049_halfvec_legacy_rpcs.sql`, then `1049_halfvec_legacy_rpcs.multi-tenant.sql` | 201, 201 | ~1 s each |
| 9 | `0410_security_definer_rpc_grants.sql` | 201 | ~5-20 s |
| 10 | check A1 (below), lock-wait check | as below | <2 s |

Check A1 (read only): `rag_chunk_halfvec` and `rag_halfvec_state` exist, RLS on, 0 rows; `rag_chunk_halfvec_hnsw` valid; trigger
`rag_chunk_halfvec_sync` on `document_chunks`; `rag_halfvec_check(text)` and the other 1050 functions exist, service_role only;
`rag_purge_store_inventory` lists `rag_chunk_halfvec` and `rag_lexical_stats_runs`; `rag_lexstats_run_page` carries the 1058 predicate
(`IS DISTINCT FROM v_run.cursor_id`); `hybrid_search_chunks` and `rag_bm25_search_chunks`: one overload each, marker `halfvec-search`, argument
`p_dense_storage`, keep `lexical-gather-bounded` and the `rs-fallback` lines, `search_path=""`, `statement_timeout=15s`, service_role EXECUTE
only; `match_documents_by_workspace`: one overload with `p_dense_storage`, `statement_timeout=15s`, service_role only. Stop if any is off.

### Run sheet A2: "执行 104d medical: 1051 1052-online 1059 1063" (after A1 passes)
| # | Request | Expect | Time |
| --- | --- | --- | --- |
| 0 | lock-wait check | 0 / 0 / 0 | <1 s |
| 1 | `1051_dense_profile_scope.sql` | 201; marker `dense-profile-scope` | ~1 s |
| 2 | 1052 online `01-prepare.sql` | progress row 0 / 0 / 0 (empty copy) | <1 s |
| 3 | `02-backfill-batch.sql` (batch 1000) | null_rows 0, remaining_rows 0 | <1 s |
| 4 | `03-follow-trigger.sql`, lock-wait check, `02` once more | 0 rows | <1 s |
| 5 | `04-not-null.sql`, `05-functions.sql`, lock-wait check | 201 | ~1 s |
| 6 | `check.sql` | `ok = true` | <1 s |
| 7 | `1059_lexical_gather_term_order.sql` + the 104d check | as on legal | <1 s |
| 8 | 1063 pre-check (all true), `1063_lexical_rescore_match.sql`, 1063 check | as on legal | <1 s |
| 9 | final lock-wait check; settings rows 0 | | |

Stop rule A: any 55P03 after 5 tries, any other error, any lock wait observed after a step, any check not as expected.

## B. general production `ppvywaxrycaxrtrrditl` (1054–1058 + 0410)

Not queried. This desk's brief (2026-12-18) says not to touch general production, so even the read-only preflight waits for the owner's
own word in this session. It is reached through the Supabase connector (`execute_sql`), not the Management API token.

Prepared from the files (to be confirmed by the preflight):
| # | File | Lock exposure | Precheck |
| --- | --- | --- | --- |
| 1 | `1054_connector_secret_column.sql` | grants on `connector_config` only | 55000 if `oauth_client_secret` missing |
| 2 | `1055_version_label_guard.sql` | `DROP TRIGGER IF EXISTS ... ON public.documents` + CREATE TRIGGER: AccessExclusiveLock on `documents` for a sub-second transaction | 55000 without 0320/0941 |
| 3 | `1056_source_recheck_version_scope.sql` | function swap only | 55000 without 0856, 0920-0922; then 0410 |
| 4 | `1057_lexstats_paged_runs.sql` | three run triggers on `document_chunks` (AccessExclusiveLock, short) | 55000 without 0905, 1014, 1042 |
| 5 | `1058_lexstats_page_cursor_index_cond.sql` | function only | 55000 without 1057 |
| 6 | `0410_security_definer_rpc_grants.sql` | grants only | |

Preflight to run once allowed (read only): which of 0320, 0941, 0856, 0920-0922, 0905, 1014, 1042, 1047 are present (1057 redefines the
inventory from the 1047 body; if general lacks 1047 the inventory lists two absent tables, harmless at runtime, but confirm against
`tests/rag-db/purge-store-coverage.test.mts` expectations), whether 1054-1058 are already applied, `documents` and `document_chunks` sizes,
long transactions and locks. Proposed sentence once the preflight is clean: "执行 general: 1054 1055 1056 1057 1058 0410".

## C. 1064 online (identifier pattern stamp), main b9f6833e0 `supabase/ops/1064-online/`

Sites in order: legal `qxtrsysycjypvnamozzt` → finance `muqcvcufvtfwhmrhqdjc` → medical `fsgaeysipkukqoocgzbx`; one site through `check.sql`
before the next, each site only after its own sentence. No database touched for this section yet.

Per site (each request through the Management API; 00 and check with `read_only`; steps 01–04 each with `SET lock_timeout = '5s';` sent
first as its own statement, file text unchanged):
| # | Request | Locks | Expect | Time |
| --- | --- | --- | --- | --- |
| 0 | `00-preflight.sql` (read only) | none | `go = true`, `waiting_locks = 0`, `old_lock_holders = 0` (look at `long_xacts`); `already_applied = true` → straight to check | <1 s |
| 1 | `01-column.sql` | AccessExclusiveLock on `documents`, catalog only | 201 | <1 s |
| 2 | `02-check-not-valid.sql` | AccessExclusiveLock on `documents`, catalog only | 201 | <1 s |
| 3 | `03-guard-trigger.sql` | ShareRowExclusiveLock on `documents` (readers never wait) | 201 | <1 s |
| 4 | `04-functions.sql` | none on tables | 201 | <1 s |
| — | lock-wait check after 01, 03 and 04 | | 0 / 0 / 0 | <1 s |
| check | `check.sql` (read only) | none | `ok = true` (`check_validated` false is expected) | <1 s |
| 5 | `05-validate.sql`: not run (optional; needs its own word) | ShareUpdateExclusiveLock | | |

Stop rule (README): stop at the first error, timeout or lock wait and report step, site and SQLSTATE. `55P03` only: wait a minute, re-run
`00-preflight.sql`, resend the same step once when `go = true`; a second `55P03` on that step stops. `57014`, a 524 or any other error: stop,
then `00-preflight.sql` read only to see which objects exist. `55000`: stop.

Sentences (one per site, off-peak): "执行 1064 legal", then "执行 1064 finance", then "执行 1064 medical".

Follow-up per tenant, `npm run rag:identifiers -- --tenant <key> --dry-run`: this desk cannot run it. The CLI needs the site's service-role
environment, and this desk never reads or uses `SUPABASE_SERVICE_ROLE_KEY`. The owner (or an app host with that environment) runs it; expected:
every version indexed before 1064 listed as stale. A read-only stand-in from this desk: a count of ready, non-provisional versions with a NULL
stamp per site (counts only, no tenant keys).

## Execution log (owner in this session, 2026-12-20: "按照你的建议执行" = A1 medical, A2 medical, then C 1064 legal → finance → medical
## one site through check at a time, plus the read-only preflight of B; not B writes, not 1064 step 05, not rag:identifiers)

Files: main b9f6833e0 (identical to 77ebbe59 for every file used). Every write request carried `SET lock_timeout = '5s';` first.

### A1 medical (09:38 UTC): complete
Pre: lock waits 0/0/0, active 0, long transactions 0. 1047, 1050, 1057 (re-run), 1058 (re-run), 1048, 1049 common, 1049 multi-tenant, 0410:
each HTTP 201 on the first try (0.8–1.3 s); lock-wait checks after 1047, after 1058 and after 0410: 0/0/0.
Check A1: both tables RLS on, copy rows 0, state rows 0; `rag_chunk_halfvec_hnsw` valid and ready; `rag_chunk_halfvec_sync` on
`document_chunks`; the nine 1047/1050 functions service_role only; inventory lists `rag_chunk_halfvec` and `rag_lexical_stats_runs`;
`rag_lexstats_run_page` carries the 1058 predicate; `hybrid_search_chunks` and `rag_bm25_search_chunks` one overload each, marker
`halfvec-search`, `p_dense_storage`, keep the gather and fallback lines, search_path "" + 15 s, service_role only;
`match_documents_by_workspace` one overload with `p_dense_storage`, search_path "" + 15 s, service_role only. All as expected.

### A2 medical: complete
1051 OK; 1052 online 01 → 02 (0 rows, empty copy) → 03 → 02 → 04 → 05, each first try, under 1 s; lock waits 0/0/0 before 1051, after 03,
after 05; check.sql **ok true** (copy rows 0, mismatched 0). 1059 OK, check as on legal (term-order rows 0). 1063 pre-check all true, 1063 OK,
check as on legal (rescore rows 0, settings rows 0). Final lock waits 0/0/0.

Medical now matches legal and finance on 1047–1052, 1059, 1062, 1063 (plus 1045 index). Every switch row absent; copy empty (no state row).

### C 1064 legal: complete
Preflight go=true (documents about 1.4k rows, 55 MB; no locks, no long transactions). 01 column, 02 CHECK NOT VALID, 03 guard trigger,
04 functions: each first try, under 1.4 s; lock waits after 01, 03, 04: 0/0/0. check.sql **ok true** (functions_equal_1064, column, CHECK,
guard; check_validated false as expected). Step 05 not run.

### C 1064 finance: complete
Preflight go=true (about 0.2k rows, 25 MB). Steps 01–04 first try, under 1 s; lock waits 0/0/0. check.sql **ok true**. Step 05 not run.

### C 1064 medical: STOPPED at step 01 (two 55P03), nothing changed
Preflight go=true, but `documents_locks` read "RowExclusiveLock, RowShareLock" with `blocking_locks` 2 (a session was writing).
Step 01 → **55P03** after the 5 s lock_timeout (rolled back). The holder, read only: one PostgREST (`authenticator`) RPC call, active
for 22 s, holding RowExclusiveLock and RowShareLock on `documents`. Once it finished the preflight read go=true with no locks; the one
allowed resend of step 01 → **55P03** again (stop rule: second 55P03 on the same step). Afterwards: no lock on `documents`, column absent,
nothing created; no documents or chunks created in the last 10 minutes; one PostgREST call active. Medical keeps making long PostgREST calls
that write `documents` (likely eval or a backfill RPC on the medical eval deployment); 1064 there needs a quiet moment (owner to pause
the writer or pick a time), then "执行 1064 medical" again.

### B general production: read-only preflight (2026-12-20, Supabase connector `execute_sql`, one SELECT)
- Prerequisites present: `connector_config.oauth_client_secret` (1054), `rag_guard_ingest_state` and `documents.version_label` (1055: 0320,
  0941), `rag_version_history_ok`, `rag_version_period_ok`, access functions (1056: 0856, 0920–0922), cluster statistics tables and the 1042
  timeouts (1057: 0905, 1042). 1038 present; **1047 absent** (1057's inventory will list `rag_chunk_halfvec` and `rag_halfvec_state`, two
  tables general does not have; harmless at runtime, a purge-coverage check would flag it).
- Not applied yet: 1054 (anon still has table-level SELECT on `connector_config`), 1055, 1056, 1057, 1058.
- Size: `documents` about 2 rows, `document_chunks` about 20 rows (1.7 MB). Long transactions 0, waiting locks 0, no lock on `documents`.
- Expected: every step under 2 s; lock exposure as in the table above, trivial at this size.
- Sentence to start B: **"执行 general: 1054 1055 1056 1057 1058 0410"** (each file with `SET lock_timeout = '5s';` first, stop rule as in A).

### C 1064 medical: complete (owner typed "执行 1064 medical", 2026-12-20 11:41 UTC, after the 08.1-10 part B import stopped)
Preflight go=true, no lock on `documents`, no long transactions, no other holder. 01, 02, 03, 04: each first try, under 0.8 s; lock waits
after 01, 03, 04: 0/0/0. check.sql **ok true** (functions_equal_1064, column, CHECK, guard; check_validated false as expected). Step 05 not run.
1064 is now on legal, finance and medical. Follow-up `rag:identifiers -- --dry-run` per tenant is for the owner or an app host (service-role env).

### B general production (owner typed "执行 general: 1054 1055 1056 1057 1058 0410", 2026-12-20): partly applied, paused at 1058
Route: the Supabase connector `execute_sql` (the Management API token answers 403 for this project). Each file sent verbatim from main
b9f6833e0 (header comments outside function bodies left out), with `SET lock_timeout = '5s';` first. Function bodies verified by md5 of
`prosrc` against the file text.
- 1054: applied. anon/authenticated table-level SELECT on `connector_config` false, `oauth_client_secret` not readable by either, 14 of 14
  other columns readable, service_role SELECT true.
- 1055: applied. `rag_guard_version_label` BEFORE UPDATE on `documents` calls `rag_guard_ingest_state('version_label')`. Waiting locks 0.
- 1056: applied. `rag_source_recheck(text,uuid[],text[],boolean,jsonb)`, md5 equal to the file (675621ca…), SECURITY DEFINER, STABLE,
  search_path "", service_role only.
- 1057: applied. All 11 function bodies md5-equal to the file; grants service_role only; `rag_lexstats_run_page` 30 s, finishes 120 s;
  3 run triggers on `document_chunks`; 5 run tables with RLS; waiting locks 0.
- 1058: **not applied**. The connector call timed out after 230 s waiting on a confirmation question the connector put to the owner,
  which got no answer. A read-only check afterwards: `rag_lexstats_run_page` still has the 1057 body (md5 0c72fb54…, expected after 1058
  1808a14c…), so the 1058 transaction did not run; waiting locks 0.
- 0410: not started.
Next: re-send 1058 once the owner can answer the connector's confirmation prompt, verify md5 1808a14c…, then 0410.

### B general production: complete (owner: "继续，重发 1058 然后 0410", 2026-12-20)
- 1058: re-sent (the owner answered the connector prompt), applied. `rag_lexstats_run_page` md5 1808a14c… equal to the file, 30 s,
  search_path "", service_role only; waiting locks 0.
- 0410: applied, **not verbatim** (deviation, recorded): the file is 322 identical guarded blocks (`IF to_regprocedure(sig) IS NOT NULL THEN
  REVOKE …; GRANT … | DROP …; END IF`) in three DO blocks, about 100 KB. Instead of retyping it through the connector I parsed it locally
  (every block checked against the pattern; 4 kinds: 300 service_role only, 14 authenticated + service_role, 7 authenticated + anon +
  service_role, 1 DROP of the stale overload `rag_fail_ingestion_job(uuid, text, text, boolean)`) and sent one DO block that runs the same
  statements in the same order from a VALUES list, inside BEGIN/COMMIT with `SET lock_timeout = '5s';` first.
  Check (read only, compared locally with the parsed file): 309 of the 322 signatures exist on general and every one has exactly the
  expected EXECUTE for anon, authenticated and service_role (0 mismatches); the DROP target is absent; 12 signatures do not exist on
  general (skipped by their guard, as the file does). Waiting locks 0.
- general now has 1054, 1055, 1056, 1057, 1058 and 0410. Not applied there by design: 1047 (so the inventory lists two tables general lacks).

Signatures of 0410 absent on general (guard skipped):
- `match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean)`
- `match_documents_by_workspace(vector, integer, double precision, uuid, uuid)`
- `rag_batch_budget_state(uuid)`
- `rag_exact_id_documents(text, text[], integer)`
- `rag_fail_ingestion_job(uuid, text, text, boolean)`
- `rag_find_invoices(text, text, date, date, numeric, numeric, text, integer)`
- `rag_term_list_entries(uuid, text, integer, integer, text)`
- `rag_enqueue_review_item(text, text, jsonb, jsonb)`
- `rag_source_recheck(text, uuid[])`
- `rag_source_recheck(text, uuid[], text[], boolean)`
- `rag_caller_is_access_admin()`
- `kb_writes_locked()`
- `update_document_url_by_filename(text, text)`

### C 1064 step 05 (owner typed "执行 1064 step 05 legal finance medical", 2026-12-20 12:13 UTC): complete on all three
`05-validate.sql` (main b9f6833e0) as written (its own `SET LOCAL lock_timeout = '5s'`, `statement_timeout = '60s'`), per site after a
preflight with go=true and no lock on `documents`:
| Site | 05 | convalidated | check.sql | lock waits after |
| --- | --- | --- | --- | --- |
| legal | 1.2 s | true | ok true, check_validated true | 0/0/0 |
| finance | 0.8 s | true | ok true, check_validated true | 0/0/0 |
| medical | 0.9 s | true | ok true, check_validated true | 0/0/0 |
