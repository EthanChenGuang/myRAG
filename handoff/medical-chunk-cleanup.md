# Medical chunk cleanup — step 1 report (read-only)

Desk: owner desk session_01Jf64a4znx1Lp8TeVC7Wyeu, 2026-12-06. Database: medical `fsgaeysipkukqoocgzbx` (rag-med), read through the
Management API `database/query` with `read_only: true` (proxy-injected token; no service-role key used). Nothing was written.

## 1. What is in `document_chunks` today

Table 9,842 MB total: heap 1,081 MB, TOAST ~5,990 MB, indexes ~2.77 GB (HNSW `idx_document_chunks_embedding` 2,191 MB, GIN
`idx_document_chunks_lexical_tsv` 357 MB). Bytes below are `sum(pg_column_size(row))` (compressed row data, excludes index cost).

| profile | registry status | chunk status | current | rows | bytes |
| --- | --- | --- | --- | ---: | ---: |
| legacy | active | ready | yes | 45,033 | 459 MB |
| legacy | | failed / processing / deleted | no | 8,224 / 219 / 425 | 84 MB / 2 MB / 2 MB |
| **med-b-fixed2048** | building | variant / failed / processing | yes / no / no | 32,625 / 15,102 / 12,812 | 331 / 165 / 196 MB |
| med-b2-fixed2048 (keep) | ready | variant / failed / processing | | 68,788 / 11,655 / 12,812 | 631 / 117 / 196 MB |
| **med-c-struct2048** | building | variant / failed / processing | | 28,288 / 8,122 / 12,812 | 259 / 74 / 196 MB |
| med-c2-struct2048 (keep) | ready | variant / failed / processing | | 68,594 / 6,254 / 2,729 | 629 / 57 / 45 MB |
| **med-d-qrd2048** | building | variant / failed / processing | | 36,480 / 3,420 / 2,729 | 343 / 31 / 45 MB |
| med-d2-qrd2048 (keep) | ready | variant / failed / processing | | 80,006 / 1,387 / 2,729 | 719 / 13 / 45 MB |

Tenants holding rows: `o:83d6f698…` (1,105 docs), `o:71bd9aa6…` (469), `o:c93a8676…` (222), `u:955dcc1b…` (5).

## 2. Are the three unneeded profiles free to retire?

Candidates: `med-b-fixed2048`, `med-c-struct2048`, `med-d-qrd2048` (doc type `general`; the first builds, all still `building`, so
`RAG_CHUNKING_PUBLISH_WRITE=live` keeps dual-writing them on every publish until retired). Kept: `med-b2-fixed2048`,
`med-c2-struct2048`, `med-d2-qrd2048` (plan 08.1-32).

The 1027 retire check, reproduced in SQL (1027 is not on this DB):

| check | b | c | d |
| --- | --- | --- | --- |
| legacy / active | no | no | no |
| rollout_active (`rag_rollouts` state active) | none (0 active rollouts) | none | none |
| rebuild_open (`rag_rebuild_runs` rechunk) | none (0 runs) | none | none |
| held | no hold column yet (1027 adds it) | — | — |
| warning `build_runs_running` | no build run row | **1 stale `running` run since 2026-11-27 08:59Z** (warning only) | last run `failed` |
| decision | none | none | none |

Planning: no 08.1 plan, research or pattern file names the three old ids except as "the six med-* profiles" to clean up
(08.1-30-RESEARCH: "retire at once after step 32's decision … purge by route A"). Only `.planning/debug/ingest-variant-profiles.md`
lists them historically. Verdict: **no blocker**; all three may be retired and purged.

Note: `med-c2-struct2048` (keep) also has a stale `running` build run from 2026-11-27 10:34Z; leave it.

## 3. Migration 1027

**Not applied** on this DB: no `rag_chunking_retire_check` / `rag_retire_chunking_profile` / `rag_chunking_purge_batch` function,
no `retired_at`/`hold_reason` column, not in `schema_migrations` (newest there: 1018, 0927, 0428, 1022, 1020). Its precheck tables
all exist (1027 needs 1026 first; 1026 is live since train70 steps 1-3). So `npm run rag:chunking -- retire|purge` cannot report
on this DB until 1027 is applied; the counts below are the same SQL predicates run by hand.

The CLI also needs `SUPABASE_SERVICE_ROLE_KEY`, which this desk does not use. Step 2 therefore calls the 1027 functions directly
over the Management API (as `postgres`), with the same arguments the CLI would pass; the owner may instead run the CLI locally with
`--apply --database-host fsgaeysipkukqoocgzbx.supabase.co` (the host of `NEXT_PUBLIC_SUPABASE_URL`).

## 4. Purge estimates

**Profile purge (three candidates, all tenants):** 152,390 chunk rows (b 60,539 / c 49,222 / d 42,629), ~1.64 GB row data, plus
21,190 `document_parents` rows of those profiles. Per tenant: `o:83d6f698…` 88,615, `o:71bd9aa6…` 63,775. Profile scope deletes
every chunk of the profile whatever the version's status (includes their failed/processing rows).

**Stale purge (`purge --stale`, default class `failed`): frees ~0 today.** Every failed version that still has chunks (96 versions)
has an ingestion job in `failed`, so 1027 protects it (a retry would resume from the job cursor). Split:

| tenant | failed versions with a ready current version in the lineage | without one |
| --- | --- | --- |
| `o:83d6f698…` | 40 versions, 42,864 chunks | 2 versions, 58 chunks |
| `o:71bd9aa6…` | 17 versions, 4,663 chunks | 37 versions, 29,852 chunks |

Of the failed-version rows, 38,114 (440 MB) belong to legacy/kept profiles (the rest go with the profile purge). Also: 2 versions in
`processing` (tenant `o:83d6f698…`, 23,569 chunks, 356 MB, jobs `failed` 2026-12-02) — class `in_flight`, which no purge touches —
and 5 `deleted` versions (425 rows, 2 MB) outside the stale classes.

Owner decision needed for the failed rows (not covered by the cleanup phrase):
- (a) leave them (recommended for the 39 versions **without** a ready version: those documents are missing from the corpus; retry them instead);
- (b) recommended for the 57 versions **with** a ready current version: mark their ingestion jobs deleted (`deleted_at = now()`), then `purge --stale` removes their chunks (~47.5k rows minus those already gone with the profile purge). Phrase: 「医学库失败旧版本按 b 清理」.

**Expected after the profile purge + REINDEX:** live rows ~461k → ~309k; HNSW ~2.2 GB → ~1.5 GB (proportional estimate; still above
1 GB shared_buffers — with option (b) and the remaining failed rows gone, ~1.3 GB). Deleted TOAST/heap space becomes reusable but is
not returned to the OS by plain VACUUM; only VACUUM FULL / pg_repack shrinks the files (table lock; not proposed).

## 5. Step 2 run sheet (only after the owner types 「开始清理医学库分块」 in the desk session)

Preconditions: no measured run in flight (08.1 sequence rule: no purge/reindex while a measured run runs, and none started meanwhile);
compute size: Micro today — raising it for the REINDEX is the owner's choice (08.1-30 research: ~USD 0.15/h).

1. Apply 1027 (owner confirms in session): `supabase/migrations/1027_chunking_profile_retire_purge.sql` from main 3fa5ed01, one
   Management API migration call; verify 8 functions `search_path=''`, service_role only, columns present.
2. Retire report then retire, per id: `select * from public.rag_chunking_retire_check('<id>','general');` then
   `select * from public.rag_retire_chunking_profile('<id>','owner-desk','general');` for `med-b-fixed2048`, `med-c-struct2048`, `med-d-qrd2048`
   (CLI equivalent: `npm run rag:chunking -- retire <id> --doc-type general --apply --database-host fsgaeysipkukqoocgzbx.supabase.co`).
3. Purge report then apply, per id and tenant (`o:83d6f698…`, `o:71bd9aa6…`; the other two hold none), batches of 200 documents,
   cursor `next_after` until `has_more = false`: `select * from public.rag_chunking_purge_batch('<tenant>','profile','<id>','general',null,<after>,200,false|true);`
   (CLI: `npm run rag:chunking -- purge --profile <id> --doc-type general --all-tenants --apply --database-host fsgaeysipkukqoocgzbx.supabase.co`).
   Report totals must match §4 before `true`.
4. Stale: report only (`'stale', null, null, array['failed']`, apply false) unless the owner chose (b).
5. Post-purge (AGENTS.md): `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding;` then the GIN `idx_document_chunks_lexical_tsv`
   and the other chunk indexes; `VACUUM (ANALYZE) public.document_chunks; VACUUM (ANALYZE) public.document_parents;`
   `npm run rag:lexstats -- check --all`, `npm run rag:scope-centroids`, `npm run rag:dup-clusters`, `npm run rag:vector-sync -- drain`
   (the last four need the service-role env: owner/operator runs them, or skip with reason if the feature is not enabled on medical).
6. Re-measure: lexical leg of the two benchmark questions from `.planning/debug/medical-lexical-latency.md` (13-token: 68 s before 1026,
   1,090 ms after train70; 9-token: 2,363 ms before 1026) in a rolled-back transaction, plus table/index sizes.

Owner phrase for step 2: **「开始清理医学库分块」** (typed by the owner in the desk session; a relayed phrase does not count).

## 6. Schedule (orchestrator relay, owner asked for dates)

- 2026-12-06: step 1, report only (this file).
- Round 1: also 2026-12-06, run only after the owner types 「开始清理医学库分块」 in the desk session. It covers 1027, retiring and purging med-b-fixed2048 / med-c-struct2048 / med-d-qrd2048, the post-purge steps and the re-measure.
- Round 2: target 2026-12-09/10, after plan 08.1-32 names the winning profile. Retire and purge the two losing profiles among med-b2-fixed2048 / med-c2-struct2048 / med-d2-qrd2048, using the same run sheet (§5) in a new desk session.

## 7. Round 1 result (2026-12-06, owner typed 「开始清理医学库分块」 and 「医学库失败旧版本按 b 清理」 in the desk session)

Applied over the Management API (as `postgres`); no measured run in flight (no active client queries; no 08.1 run in the ledger).

| step | result |
| --- | --- |
| 1027 | applied 12:58Z via `database/migrations` (schema_migrations 20261206125834, sha256 ea4f9786… of main 3fa5ed01); 8 functions, `search_path=""`, SECURITY INVOKER, EXECUTE service_role only |
| retire | med-b-fixed2048, med-c-struct2048, med-d-qrd2048 → `retired` 12:59Z, `retired_by=cli` (null actor, as the CLI without `--actor`); c's stale build run cancelled (1). Kept: b2/c2/d2 `ready` |
| profile purge | report = apply: 152,390 chunks (all with vectors), 21,190 parents, 0 table rows / saved vectors; 0 rows of the three profiles left |
| option (b) | 137 ingestion jobs (82 in o:83d6f698…, 55 in o:71bd9aa6…) of failed, non-current versions whose lineage has a ready current version set `deleted_at=now()` (fields as the admin job delete; no `rag_admin_audit` row: it needs an admin user uuid actor — recorded here instead) |
| stale purge | report = apply: 57 versions (40 + 17), 22,400 chunks, 1,424 parents. The 39 failed versions without a ready version are untouched (retry candidates) |
| lexstats | `rag_lexstats_compact` loop folded 49,942 pending rows; `rag_lexstats_check(o:83d6f698…)` clean (df/count/len diff 0) |
| scope-centroids, dup-clusters, vector-sync drain | not applicable: 0 centroids, 0 clusters, 0 enabled sync targets on medical |
| REINDEX / VACUUM | **NOT done.** The API role has `statement_timeout=120s` (config file) and both statements cannot run inside the API's transaction. `VACUUM (ANALYZE) document_chunks` was cancelled at 120 s (no effect; document_parents vacuumed). `REINDEX INDEX CONCURRENTLY idx_document_chunks_embedding` was cancelled at 120 s and left an invalid `_ccnew` (169 MB), which the desk dropped; the original index is valid. A temporary `ALTER ROLE postgres SET statement_timeout='6h'` was refused by the session's safety classifier and did not run. |

Rows now 286,455 (legacy 50,604; b2 83,673; c2 71,309; d2 80,869), 136,176 dead tuples. File sizes are unchanged until the
maintenance below (table 9,842 MB, HNSW 2,191 MB, GIN 357 MB).

Lexical leg (`hybrid_search_chunks`, tenant o:83d6f698…, live-fix step 3 form, rolled back), 3 runs each:
- 13-token question: 6,859 ms (first, cold after the purge) → 994 / 991 ms (before: 1,090 ms after train70; 68 s before 1026).
- 9-token question: 875 → 534 / 535 ms (before: 2,363 ms before 1026).

### Owner step still open: maintenance without the 120 s limit

Run in a direct psql session (connection string from the dashboard, session pooler or direct), in a quiet window. HNSW rebuild with
m=64/ef_construction=200 on ~286k 1536-d vectors on Micro (maintenance_work_mem 256 MB, 1 parallel worker) may take an hour or more
and loads the CPU; raising the compute first is optional. pgvector recommends reindexing HNSW before vacuuming after mass deletes.

```sql
SET statement_timeout = 0;
REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding;
REINDEX INDEX CONCURRENTLY public.idx_document_chunks_lexical_tsv;
VACUUM (ANALYZE) public.document_chunks;
-- if a REINDEX is interrupted: DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding_ccnew; (or _lexical_tsv_ccnew)
```

Alternatively the owner can allow the desk to set the role-level timeout temporarily (it reverts it right after) and the desk runs the
same statements. Expected after: HNSW ~1.4 GB, GIN smaller; TOAST/heap space is reused, not returned (VACUUM FULL not proposed).

## 8. Maintenance done (2026-12-06, owner in the desk session: 「由你来执行。」)

- 13:13Z `ALTER ROLE postgres SET statement_timeout = '6h'` (temporary); reset 14:36Z with `ALTER ROLE postgres RESET statement_timeout`
  (rolconfig back to only search_path; the API session shows 2min again). App roles were never affected.
- `REINDEX INDEX CONCURRENTLY idx_document_chunks_embedding` 13:14Z → 14:34Z (~80 min on Micro; the HTTP call got Cloudflare 524 at
  ~2 min, the backend continued and swapped): **2,191 MB → 1,225 MB**, valid, no `_ccnew` left.
- `REINDEX INDEX CONCURRENTLY idx_document_chunks_lexical_tsv` 14:34-14:35Z: **357 MB → 71 MB**, valid.
- `VACUUM (ANALYZE) public.document_chunks` 14:35-14:36Z: dead tuples 136,176 → 0; analyzed.
- Totals: table 9,842 → **8,585 MB** (heap 1,081 MB unchanged; space is reusable, not returned), indexes 2,771 → **1,519 MB**,
  database 10 GB → 9,041 MB. Invalid indexes on document_chunks: 0.
- Lexical leg after maintenance (3 runs, first cold): 13-token 6,567 → 919 / 921 ms; 9-token 852 → 520 / 605 ms.
- Still open: HNSW 1.2 GB is above the 1 GB shared_buffers (cold dense lookups still read from disk); round 2 (12-09/10) removes two more
  variant profiles (~160k rows), which should bring it below 1 GB after the same REINDEX. The 39 failed versions without a ready
  version and the 2 stuck `processing` versions are unchanged.
