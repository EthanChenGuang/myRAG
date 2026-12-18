# 1052 online apply (live sites)

`supabase/migrations/1052_halfvec_profile_scope.sql` stays as it is for fresh installs. On a live site with a filled
`rag_chunk_halfvec` (legal about 40.8k rows, finance about 39.7k) it cannot run as one transaction: its
`DROP TRIGGER IF EXISTS rag_chunk_halfvec_profile_follow ON public.document_chunks` takes AccessExclusiveLock on `document_chunks` and holds it
until COMMIT, while its backfill UPDATE re-inserts every copy row into the copy's HNSW index (about 3 ms a row). Every retrieval waits for
the whole run (over 2 minutes), and the Management API cuts the HTTP call at about 125 s (Cloudflare 524). Record:
`.planning/handoff/train104d-owner-desk-record.md` on branch `ops/owner-desk-104d`.

These files reach the same end state in short transactions. Each file is one Management API call (`POST /v1/projects/<ref>/database/query`,
body `{"query": "<file text>"}`, not read-only). Each ends with a read-only progress or check row, which is what the call returns.

| Step | File | Locks (all bounded by `lock_timeout = 5s`) | Expected time |
| --- | --- | --- | --- |
| 1 | `01-prepare.sql` | brief lock on `rag_chunk_halfvec` (ADD COLUMN, catalog only; CREATE TRIGGER). Nothing on `document_chunks` | under 1 s |
| 2 | `02-backfill-batch.sql`, repeated until `null_rows = 0` and `remaining_rows = 0` | row locks on copy rows (SKIP LOCKED); AccessShareLock on `document_chunks`, as a search | about 15 s a call (5000 rows at about 3 ms); 9 calls on legal, 8 on finance |
| 3 | `03-follow-trigger.sql` | ShareRowExclusiveLock on `document_chunks` for a sub-second transaction: readers never wait, chunk writers wait for it | under 1 s |
| 2 again | `02-backfill-batch.sql` until both counts are 0 (catch-up; normally 0 rows already) | as above | under 1 s |
| 4 | `04-not-null.sql` (three transactions: CHECK NOT VALID, VALIDATE, SET NOT NULL and drop the CHECK) | brief AccessExclusiveLock on `rag_chunk_halfvec` only (no scan under it); VALIDATE runs under ShareUpdateExclusiveLock | about 1 s |
| 5 | `05-functions.sql` (the 1052 functions and the in-place `hybrid_search_chunks` rewrite, text unchanged) | no table lock | under 1 s |
| check | `check.sql` (read only) | none | under 1 s |

- Batch size: 5000 (marker `/* batch-size */` in step 2), statement timeout 60 s. Time the first call: if it takes more than 30 s, lower
  the number (for example to 2000) for the next calls; the result is the same.
- Every step is idempotent. A `55P03` (lock timeout) or `57014` (statement timeout) rolls that step back; wait and send the same file again.
  Steps 4 and 5 refuse (55000) when an earlier step is missing or the backfill is not finished.
- Partial state is inert: until step 5 no reader reads the new column and `hybrid_search_chunks` is unchanged. The step 1 trigger only
  fills the column on copy writes. Nothing serves differently until a `dense_profile_scope` row and the copy partial indexes exist,
  and this procedure writes neither.
- Rollback before step 5: drop the two triggers, the trigger functions and the column in a maintenance window. After step 5: as the 1052
  header says.
- `check.sql` must read `ok = true`: the six 1052 function bodies (md5 of the body text, security mode, volatility, settings, grants), the
  marker in every `hybrid_search_chunks` overload, the two trigger definitions, the column NOT NULL, no helper constraint left and 0
  mismatched copy rows. The expected values are the ones a plain 1052 apply produces (`tests/rag-db/halfvec-profile-scope-online.test.mts`).

## 1059, 1062 and 1063 after it

None of them takes a lock on `document_chunks` or `rag_chunk_halfvec` or rewrites a table. All three are safe through the API as written
(seconds each).

- 1059 and 1063: one transaction each that drops and re-adds the `rag_runtime_settings_known` CHECK (AccessExclusiveLock on
  `rag_runtime_settings`, 0 rows, so the check is instant) and swaps function bodies. Every search reads `rag_runtime_settings` (1044
  fallback lines), so the lock request waits behind searches in flight (each at most 15 s) and, while it waits, new searches queue behind
  it. Recommended: send `SET lock_timeout = '5s';` as a separate first statement in the same request, before the file text (session
  setting, the file is unchanged); on 55P03 send it again.
- 1062: one read-only advice function, no table lock (applied on medical in under 1 s).
