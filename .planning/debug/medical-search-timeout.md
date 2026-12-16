---
status: root cause confirmed by owner-desk Q1-Q6; amplifier fixed in code; DB/env actions are owner decisions
trigger: "rag-med production: every knowledge-base question of a signed-in team member (tenant o:83d6f698…, ~1017 PDFs, Italian) streams only 'knowledge base temporarily unavailable' after 13-18 s; [RAG Trace] status=error reason=search_timeout, embed ok ~0.3-0.5 s, search stage 15000 ms; runtime log region iad1 although vercel.json pins dub1."
created: 2026-12-07
updated: 2026-12-07
branch: fix/medical-search-timeout (from medical-site-release 1b1333d8 = deployed dpl_2FN8EacxSow76MDCcdCLPhE52d6r)
---

## Symptoms

- expected: v2 search stage answers well under its 15 s budget (12-03 production, dense only: 0.7-1 s warm).
- actual: 3/3 chat requests in the readable log window (11:46-11:48Z) end `search` timeout at 15000-15002 ms, 0 documents, strict mode streams "knowledge base temporarily unavailable" (correct behaviour for a KB failure).
- also: the startup check `[RAG Chunking] coverage unchecked at startup { reason: 'timeout' }` (rag_chunking_coverage, 3 s budget) at 11:49Z.

## Evidence (read-only)

- Vercel deployment dpl_2FN8EacxSow76MDCcdCLPhE52d6r: READY, sha 1b1333d8, `regions: ["dub1"]` on the deployment object. Runtime log records carry `region=iad1`.
- Production env (names and plain values only, nothing decrypted): `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true` and `RAG_RERANKER=voyage` (both production entries created at the same time, ~2026-12-06 22:00Z, ~14 h before the report), `RAG_CONTEXT_TAGGING=true`, `RAG_INJECTION_CHECK=drop` (updated at the same time), `RAG_LEXICAL_SCORING` not set in production (so `ts_rank_cd`; `bm25` is preview only), `RAG_HNSW_ITERATIVE_SCAN` not set (off), `RAG_EMBEDDING_PROFILES=off`, languages `it`.
- Code path (1b1333d8): v2 `search` stage, stage timeout 15000 ms (`src/lib/rag/config.ts` LEGACY_STANDARD.search, used by v2). pgvector backend with `ts_rank_cd` scoring makes ONE RPC, `hybrid_search_chunks` (dense + lexical legs in one call, `src/lib/rag/backend/pgvector.ts:339`); no lexstats, cluster or BM25 calls on this path; dictionary off so no stale-count RPC. The reranker runs after search and is not reached.
- The stage abort cancels the fetch only; PostgREST does not cancel the running SQL when the client goes away, so a search that the app gave up on keeps a connection and disk bandwidth until it ends or hits a database-side statement_timeout.
- Prior records, same database (fsgaeysipkukqoocgzbx):
  - `rag-med-chat-latency.md` (12-03): compute **Micro** (1 GB RAM, shared_buffers 256 MB); `document_chunks` 461k rows, 9.8 GB; HNSW index 2.2 GB (twice the RAM). Dense-only search warm 0.7-1 s, cold 14.7 s.
  - `medical-lexical-latency.md` (12-04): the lexical leg scanned/detoasted most of the table (68 s on a 13-token question) until migration 1026 (live-profile filter + index); 1026 was handed to the owner desk, application state not recorded here.
  - `quick/261204-mfc-med-feature-compare` (12-04): with lexical on, `search_timeout` on ~11% of dev questions with `ts_rank_cd` (search p50/p95 4.4/12.4 s) and 45% with BM25; verdict "not viable as configured" on Micro. One 9-token question: 37.6 s, ~630 MB read from disk.
  - `lexical-leg-unbounded-rank.md` / migration 1035 bounds the ranking, `bm25-first-pass-unbounded.md` / 1036; 1043 (origin/main only, not on medical-site-release) bounds the gather and is setting-gated (off unless `rag.lexical_gather_limit` is set). Owner-desk SQL exists on origin/main: train 95 (de8a327f, 1034-1036) and train 98 (15ec5230, 1043).

## Hypotheses (ranked)

1. **H1 (most likely): lexical search switched on in production on a disk-bound Micro database.** The lexical leg of `hybrid_search_chunks` reads and ranks every matching live chunk; Italian questions with common words match tens of thousands of chunks of the 1017-PDF tenant, read from disk (table 9.8 GB, 1 GB RAM). The 12-04 comparison already measured 11% timeouts on this exact configuration; with real traffic every question now times out. Timing fits: the switch landed ~14 h before the report and no code change to search shipped with 1b1333d8 (brand rename). Decided by: Q2 (which body: without 1035 the ranking is unbounded; 1043 is not on this branch either way), Q4 (mean time of `hybrid_search_chunks`, shared_blks_read), Q7 vs Q7b (lexical+dense vs dense only on the same call).
2. **H3 (amplifier, likely): orphaned searches pile up.** Each timed-out search keeps running in Postgres after the app gives up (no DB-side cancel unless a role or function statement_timeout applies). Several concurrent orphans on Micro saturate disk IO and connections, so even small queries (the 3 s `rag_chunking_coverage` startup check) time out, and dense-only would also be slow until they drain. Decided by: Q1 (active `hybrid_search_chunks` calls running longer than 15 s, wait_event IO), Q3 (`service_role`/`authenticator` statement_timeout, function proconfig). Dashboard "Disk IO % consumed": a spent Micro IO burst budget would keep everything slow for hours.
3. **H2: dense leg cold-cache cost.** HNSW 2.2 GB vs 1 GB RAM: 14.7 s cold on 12-03 with lexical off. Alone it explains occasional timeouts, not 3/3. Decided by: Q7b (dense only) and Q4 cache hit ratio.
4. **H4 (not the cause of the timeout): function region iad1.** The deployment object pins dub1 but the log records say iad1. This path makes one search RPC (plus a handful of small reads before it), so iad1 → eu-west-1 adds about 1-5 round trips × ~75-80 ms ≈ 0.1-0.4 s per request; it cannot turn a sub-second search into 15 s. Open question only: check the `x-vercel-id` response header of a request to rag-med.laoxiang.app (last segment = function region) and the project's Function Region setting; if functions really run in iad1, that is a Vercel-side issue (Hobby plan, vercel.json `regions` honoured on deploy per docs), worth a separate look, not this outage.

Eliminated: a code regression in 1b1333d8 (brand-name commit; the search path is unchanged); the stage timeout being too low (the same queries measured 4-68 s on this database); BM25 (not effective in production).

## Owner-desk queries

`.planning/debug/medical-search-timeout-owner-desk.sql`: read-only, each statement with its own `SET statement_timeout`, priority order Q1 (pg_stat_activity), Q2 (installed bodies: 1026/1035/1036/1043 markers), Q3 (role/function timeouts, rag.* settings), Q4 (pg_stat_statements, cache hit ratio), Q5 (indexes on document_chunks, validity), Q6 (rows per tenant/status/profile, 30 s cap), Q7/Q7b (EXPLAIN ANALYZE of the exact RPC call shape inside BEGIN … ROLLBACK, 20 s cap; skip if Q1 shows saturation).

## Proposed (not applied)

`.planning/debug/medical-search-timeout-proposed.sql`:
- Immediate mitigation, env only (owner): production `RAG_LEXICAL_SEARCH=false` (back to dense-only, which answered on 12-03), redeploy. Reverting `RAG_RERANKER` is not needed for the timeout (rerank runs after search).
- P1, only if Q1 shows orphans: function-level `statement_timeout = '14s'` on `hybrid_search_chunks` / `rag_bm25_search_chunks` so the database ends searches the app has abandoned.
- P2, only if Q2 shows 1035 missing: train 95 owner-desk SQL (1034-1036); 1043 + its setting only after an eval gate.
- Structural (owner decision, not this fix): compute above Micro so the HNSW index and the live lexical rows fit in RAM; or drop vectors/rows of non-current and inactive-profile chunks (12-03 record).

## Owner-desk results (2026-12-07 ~11:55Z, read-only, relayed by the owner-desk session)

- Q1: no pile-up of search calls at that moment; one app query active: `rag_chunking_coverage()` for 22 s, wait IO/DataFileRead. 13 authenticator connections of 60.
- Q2: medical carries 1026, 1035, 1036 and 1043 on both search functions (0936 too). Q3: no `rag.*` setting is set, so the 1043 gather bound and the 1036 first-pass bound are inactive; 1035 default ranking cap active. Role timeouts: anon 3 s, authenticated 8 s, authenticator 8 s, **service_role 300 s**; search functions carry no statement_timeout. Micro sizing (shared_buffers 256 MB, work_mem 3.5 MB).
- Q4 (pg_stat_statements, top by total time): (1) `rag_chunking_coverage()` **1279 calls, mean 14.1 s, total 18,026 s**, the largest consumer; (2) search-shaped RPC (p_tenant_key, p_profile_id, …) **357 calls, mean 33.5 s, max 77 s**, 38.2 M shared blocks read; (3) one REINDEX of the HNSW index 4,590 s. document_chunks heap hit ratio 0.52 (disk-bound), index 0.998.
- Q5: indexes valid; HNSW 1,225 MB; fillfactor 50; table 8.6 GB, 288,579 live rows. Q6: tenant 83d6 has 204,373 current rows of which only 34,436 are the served legacy profile (the rest: three variant comparison profiles); about 83% of the HNSW index is variant/failed/processing rows.
- Q7/Q7b not run (the read-only role has no EXECUTE on the search function).

## Root cause

- Primary (H1, confirmed): the lexical leg on a disk-bound Micro database. The search RPC averages 33.5 s on this database against the app's 15 s stage budget; the gather bound that exists for this (1043, `rag.lexical_gather_limit`) is installed but not switched on, and production switched lexical search on ~2026-12-06 22:00Z.
- Amplifier (H3, confirmed in kind): the app abandons calls but service_role allows 300 s, so every abandoned search (avg 33 s) and every startup coverage read (avg 14 s, abandoned at 3 s) keeps reading the 8.6 GB table from disk. `rag_chunking_coverage()` runs once per cold serverless instance and is the single largest DB time consumer (18,026 s), competing with search for the same disk.
- H2 (cold HNSW) contributes; H4 (region) is not the cause.

## Code fix (this branch)

`src/lib/rag/v2/startup.ts`: the startup coverage read first asks the small profile registry (`rag_list_chunking_profiles`, `chunking_profiles` table only) whether any non-legacy chunking profile is active. The coverage result only ever warns about active non-legacy profiles, so when none is active (medical today) the 14 s `rag_chunking_coverage()` scan is skipped and the verdict is `checked` with nothing missing, which is what the scan would return. A registry failure or a read past the same 3 s bound falls back to the coverage read as before. No switch: the logged result is identical; the admin chunking-profiles route still reads coverage on demand.
- RED first: `tests/rag/v2/startup.test.ts` new case "skips the coverage read when every active chunking profile is legacy" failed (coverage called once), plus two fallback cases (registry error, registry timeout).
- Gates: `tests/rag/v2` + `tests/rag/chunking` 974/974 pass; `npx next typegen && npx tsc --noEmit` exit 0; `npm run typecheck:new` clean; check-rag-boundary, check-zod-isolation, check-language-literals, check-settings-classification, check-config ok; eslint 0 errors (one more no-unused-vars warning on a type-signature parameter name, same as the four next to it).
- Effect: removes the largest DB consumer on medical; it does not by itself bring the lexical search under 15 s.

## Owner decisions (ranked)

1. Now, env only: production `RAG_LEXICAL_SEARCH=false` on rag-med, redeploy (dense-only answered in ~0.3-1 s on 12-03/12-04).
2. P1 of the proposed file: `statement_timeout = '14s'` on the two search functions (abandoned searches stop at 14 s instead of up to 300 s); optionally the same idea for `rag_chunking_coverage()` (admin route is the only remaining caller after this fix on medical).
3. Deploy this branch's startup fix to rag-med (cherry-pick onto medical-site-release through the release process).
4. Lexical back on only after an eval run on medical with `rag.lexical_gather_limit` set (1043 is installed) and/or compute above Micro; trimming the three variant comparison profiles (~83% of the HNSW index, 170k rows) is the other lever.

## Next (superseded by the results above)

Owner desk runs Q1-Q3 first (seconds), then Q4; Q7/Q7b only if Q1 shows no pile-up. Decision table: Q1 orphans → env mitigation now + P1; Q2 without 1035 → P2; Q7 slow and Q7b fast → H1 confirmed, lexical stays off on Micro; Q7b also slow → H2/H3 (compute or IO budget).
