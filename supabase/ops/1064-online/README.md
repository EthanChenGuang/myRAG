# 1064 online apply (live sites)

`supabase/migrations/1064_identifier_pattern_stamp.sql` stays as it is for fresh installs. On a live site it runs as one transaction that
holds AccessExclusiveLock on `documents` from its ADD COLUMN until COMMIT (ADD COLUMN, ADD CONSTRAINT and its
`DROP TRIGGER IF EXISTS rag_guard_identifier_stamp ON public.documents` each take it). Nothing in it scans or rewrites `documents`, so the
hold is short, but every retrieval that joins `documents` queues behind it for that whole time, and behind its lock request while it waits
for a long reader. The 1052 lesson (`supabase/ops/1052-online/README.md`): never hold AccessExclusiveLock on `documents` or
`document_chunks` for more than a moment, send `lock_timeout = 5s` first, keep each call well under 60 s.

These files reach the same end state (`tests/rag-db/identifier-stamp-online.test.mts`, both deployment modes: every public function
definition and ACL, triggers, columns, constraints and indexes of `documents` and `document_chunks`) in short transactions, none of which
touches `document_chunks`. Each file is one Management API call (`POST /v1/projects/<ref>/database/query`, body `{"query": "<file text>"}`;
`00-preflight.sql` and `check.sql` with `"read_only": true`, the steps without). Each ends with a read-only row, which is what the call
returns.

Sites, in order: legal `qxtrsysycjypvnamozzt`, then finance `muqcvcufvtfwhmrhqdjc`, then medical `fsgaeysipkukqoocgzbx`. Finish one site
(through `check.sql`) before starting the next.

| Step | File | Locks (all bounded by `lock_timeout = 5s`) | Expected time |
| --- | --- | --- | --- |
| 0 | `00-preflight.sql` (read only) | none | under 1 s |
| 1 | `01-column.sql`: precheck (0320, 0854, 0860), `ADD COLUMN IF NOT EXISTS identifiers_patterns_stamp text` | AccessExclusiveLock on `documents`, catalog only (nullable, no default: no rewrite, no scan) | under 1 s |
| 2 | `02-check-not-valid.sql`: the stamp CHECK, `NOT VALID` | AccessExclusiveLock on `documents`, catalog only (no scan) | under 1 s |
| 3 | `03-guard-trigger.sql`: `rag_guard_identifier_stamp`, created only when missing (no DROP TRIGGER) | ShareRowExclusiveLock on `documents`: readers never wait, writers wait for a sub-second transaction | under 1 s |
| 4 | `04-functions.sql`: `rag_stamp_document_identifiers`, `rag_identifier_backfill_documents` (text byte-equal to 1064), grants, `NOTIFY pgrst` | none on tables | under 1 s |
| check | `check.sql` (read only) | none | under 1 s |
| 5 (optional, any later time) | `05-validate.sql`: `VALIDATE CONSTRAINT` | ShareUpdateExclusiveLock on `documents`: reads and writes keep running during the scan | seconds (one pass over `documents`; statement timeout 60 s) |

## Preflight (step 0)

Go on only when `go = true`: prerequisites 0320, 0854, 0858, 0860 and `rag_assert_tenant_key` present, no lock request on `documents`
already waiting (`waiting_locks = 0`) and no session holding a lock on `documents` inside a transaction open for more than 60 s
(`old_lock_holders = 0`). `blocking_locks` above 0 is normal under traffic (searches hold AccessShareLock for milliseconds). `long_xacts`
counts every session of the database with a transaction open for more than 60 s; look at it, and prefer a quiet moment. If the API role
cannot read other sessions' `pg_stat_activity` rows, `long_xacts` and `old_lock_holders` read 0 regardless; `waiting_locks` still comes from
`pg_locks`. `applied_*` show which objects exist: all false on a site without 1064; `already_applied = true` means skip to `check.sql`; a
partial set means an earlier run stopped: start again at step 1 (every step is idempotent and skips what exists).

## Stop rule

Stop at the first error, timeout or lock wait, and report the step, the site and the SQLSTATE; do not go on to the next step or site.

- `55P03` (lock timeout): the step rolled back with nothing changed. It is the one error that may be retried: wait a minute, run
  `00-preflight.sql` again, and send the same step once more only when `go = true`. A second `55P03` on the same step: stop and report.
- `57014` (statement timeout), a Cloudflare 524 or any other error: stop and report. A 524 does not say whether the transaction committed;
  run `00-preflight.sql` (read only) to see which objects exist before anything else.
- `55000` from a step: an earlier step is missing (or step 3 found a trigger of that name with another definition): stop and report.
- Step 5 is optional: a `57014` there leaves the constraint NOT VALID, which is the plain 1064 end state too. Skip it and report.

## Partial state and rollback

Partial state is inert. Until step 4 nothing calls the column. The app reaches 1064 only through the two functions, and both callers
already tolerate their absence: the ingest writer's stamp call (`stampIdentifiers` in `src/lib/rag/ingest/write-indexers.ts`) logs
`[Ingest] identifier pattern stamp not recorded` once per code and never fails indexing, and `rag:identifiers` falls back to the 0860
listing on PGRST202/42883 (`stamp_listing_missing`). Chat, embed and voice retrieval use neither. The column, CHECK and guard alone change
no reader. The column holds a hash only; writing it flushes no semantic cache and enqueues no vector sync (1064 header).

Rollback (any point; owner step, off-peak, each statement on its own with `SET lock_timeout = '5s';` first):

```sql
DROP FUNCTION IF EXISTS public.rag_identifier_backfill_documents(text, text, uuid, integer);
DROP FUNCTION IF EXISTS public.rag_stamp_document_identifiers(text, uuid, text);
DROP TRIGGER IF EXISTS rag_guard_identifier_stamp ON public.documents;            -- AccessExclusiveLock, a moment
ALTER TABLE public.documents DROP CONSTRAINT IF EXISTS documents_identifiers_patterns_stamp_check;  -- AccessExclusiveLock, a moment
ALTER TABLE public.documents DROP COLUMN IF EXISTS identifiers_patterns_stamp;    -- AccessExclusiveLock, catalog only
NOTIFY pgrst, 'reload schema';
```

Roll the app back first if it already calls the two functions. Dropping the column loses the stamps, so the next `rag:identifiers` run
after a re-apply lists every version as stale again.

## Check

`check.sql` must read `ok = true`: both function bodies (md5 of the body text), security mode, volatility, settings and grants, the
column (text, nullable, no default), the CHECK (with or without NOT VALID) and the guard trigger as a plain 1064 apply prints them.
`check_validated` is informative: false until step 5.

## After the apply: identifier stamps

The first `rag:identifiers` run after 1064 lists every version indexed before it (NULL stamp) as `stale` and re-extracts the whole tenant
(every chunk read; one `documents` UPDATE per version for the stamp; unchanged identifiers are not rewritten). Per tenant, from the app
checkout with the site's environment:

```bash
npm run rag:identifiers -- --tenant <key> --dry-run
```

Expect every ready, non-provisional, current or superseded version indexed before 1064 to be listed as stale (plus any `unindexed` ones).
Then run it off-peak with a batch size (for example `--batch-size 50`), and where patterns really changed expect non-HOT chunk updates
that re-enter every index of `document_chunks`, HNSW included. A second `--dry-run` afterwards should list nothing stale.
