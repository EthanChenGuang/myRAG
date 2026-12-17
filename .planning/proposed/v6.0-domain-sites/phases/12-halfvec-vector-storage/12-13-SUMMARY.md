# Plan 12-13 summary and handoff (legal and finance), 2026-12-15

Branch `exec/12-13`. Full line-by-line record: `12-LIVE-RECORD.md` (sections `## legal`, `## finance`); run sheet: `12-RUNSHEET-LIVE.md`; measurements: `12-MEASUREMENT.md`; legal plan reading: `12-S12-4-LEGAL-EXPLAIN.md`. Medical and the general production site were not touched by this plan.

## State

| Step | finance | legal |
|---|---|---|
| S12-0 measurement | done 2026-12-13 | done 2026-12-13 |
| S12-1 migrations (1044, 1046, 1047 to 1050, 0410) | applied by this session on the owner's go, re-applied, catalog clean | applied by plan 09-33 S33-1; re-read clean |
| W12-1 conversion | done, 42,167 rows, ready 2026-12-13T22:12Z | done, 41,878 rows, ready 2026-12-14T00:10Z |
| S12-2 copy index | valid, 174,440,448 B | valid, 169,238,528 B |
| S12-3 reading | `site finance: halfvec not equivalent (G12-SITE-1, G12-SITE-2)` | `site legal: halfvec equivalent` |
| S12-4 decision | switch-off (keep copy and float4) | switch-on; halfvec code live since 2026-12-15 (legal-site-release 451566a7, deployment dpl_CwyMJM7919ipLWk2cJvWB5KT3nkf, RAG_DENSE_STORAGE=halfvec) |
| S12-5 drop float4 HNSW | not offered | not offered (see below) |
| step 2 | deferred | deferred |

Facts that shape what comes next:
- On both sites the stored float4 vectors are already exact half-precision values, so the copy loses no precision (Δcos 0; exact search identical). Finance failed only on the approximate search of the copy's HNSW graph.
- Until 2026-12-15 the legal production code (a613f911) held none of the phase-12 application code, so RAG_DENSE_STORAGE=halfvec there was a no-op: the halfvec eval-route arm of S12-3 and the first switch-on served float4. The legal verdict rests on the dense-leg arms, which read the copy directly. Halfvec serving on legal is unconfirmed until the check below reads SERVED.
- The new code logs at cold start `[RAG Config] RAG_DENSE_STORAGE=halfvec: tenants with a ready halfvec copy: 1` (seen 2026-12-15 09:11Z and 09:18Z).

## Open item: HALFVEC SERVED or NOT SERVED on legal

Waiting for one real chat question on the legal site (the owner asks it; the eval route is closed).

Counter baselines (legal database, 2026-12-15 about 10:20Z): copy HNSW `rag_chunk_halfvec_hnsw` idx_scan **298**; float4 HNSW `idx_document_chunks_embedding` idx_scan **2,460**; `rag_chunk_halfvec` seq_scan 625.

The check (read-only, Management API, `read_only: true`, legal project), run after the question:

```sql
SELECT now() AS t,
 (SELECT idx_scan FROM pg_stat_user_indexes WHERE indexrelname='rag_chunk_halfvec_hnsw') AS copy_hnsw,
 (SELECT idx_scan FROM pg_stat_user_indexes WHERE indexrelname='idx_document_chunks_embedding') AS f4_hnsw,
 (SELECT seq_scan FROM pg_stat_user_tables WHERE relname='rag_chunk_halfvec') AS copy_seq
```

- SERVED: copy_hnsw above 298 (one or more per search; float4 may also move if a legacy media or overview stage runs), and the legal runtime logs show the search stage with `dense_storage_halfvec` (stage_counts) and no `[RAG Halfvec]` not-ready reason line.
- NOT SERVED: copy_hnsw stays 298 while f4_hnsw rises; read the `[RAG Halfvec]` reason line in the legal runtime logs (Vercel project of the legal site, since the question's time) for the cause.
- Nothing else may run searches on the legal database between the baseline and the read (this plan's own dense-leg tool is finished; EXPLAIN runs also move the counters).

### Reading 2026-12-15T21:00Z: no new search

The owner reported the legal question as asked (about 12:15Z, relayed by the dispatcher). The check at 21:00:03Z reads copy_hnsw 298, f4_hnsw 2,460, copy_seq 625, all equal to the baselines, and the legal Vercel project's runtime logs since 09:00Z hold no chat or search request (only `/`, config routes, two eval POSTs answered 404 before 09:20Z, and `/.well-known/security.txt` after 11:00Z). So no search reached the legal database: the question did not land on rag-leg.laoxiang.app (or was answered without retrieval). Verdict: neither SERVED nor NOT SERVED; the check is still open and repeats unchanged after a question that shows up in those logs as a chat request.

### Reading 2026-12-16T17:07Z: question reached the site, wrong workspace, verdict still open

- Before (17:05:22Z): copy_hnsw 298, f4_hnsw 2,460, copy_seq 625 (equal to the baselines).
- Question asked once at 17:06:55Z by the test account (`VERIFY_EMAIL`), POST `/api/chat` on rag-leg.laoxiang.app: HTTP 200 `text/event-stream`, 550 bytes, one text block of 356 characters, no sources; request `cb25h-1797440815188-07ac9b936bb5`, deployment dpl_CwyMJM7919ipLWk2cJvWB5KT3nkf, trace `aedda8a350d149c2b4148d9df338f2b0`.
- Login route: the browser login form is refused in this cloud environment ("Forbidden use of secret API key in browser": the session proxy injects a secret key into browser calls to the legal Supabase host). The session was taken by a server-side password grant and sent as the site's `sb-<ref>-auth-token` cookie; the body was the UI shape without `data.organizationId`.
- After (17:07:20Z): copy_hnsw 298, f4_hnsw 2,460, copy_seq 625, unchanged.
- Trace: tenant `u:` (the test account's personal workspace, empty), status `empty`/`no_candidates`, search counts `dense_storage_requested 1`, `dense_storage_served_float4 1`, `dense_storage_reason_not_ready 1`, dense 0, lexical 0. Strict refusal, no generation call.
- Why: legal is multi-tenant; the only halfvec state row is tenant hash `83a700e513c6` (`o:`, status `ready`), which also holds all 62,797 chunks; the test account is owner of that organization (and of two others). The personal workspace has no ready copy, so the fallback to float4 is the designed behaviour and searched nothing.
- Verdict: neither SERVED nor NOT SERVED for the ready tenant. Fallback for a not-ready tenant confirmed working (`dense_storage_unavailable` path, no refusal caused by it). The check repeats unchanged with one question sent in the organization workspace (`data.organizationId` = the organization of tenant hash `83a700e513c6`, as the UI sends when that workspace is selected).

### Reading 2026-12-16T17:09Z: SERVED

Second question, approved by the dispatcher (session_01Jf64a4whAqBZZohmEdvkMm, 17:08:16Z): the same text, sent once at 17:08:35Z with `data.organizationId` set to the organization of tenant hash `83a700e513c6` (the test account is its owner).

- Before (17:08:34Z): copy_hnsw 298, f4_hnsw 2,460, copy_seq 625.
- Request `58s7p-1797440915992-0b17a133689c`, deployment dpl_CwyMJM7919ipLWk2cJvWB5KT3nkf, trace `2effb53b88644512b46500ccdb4bb66c`: HTTP 200, full generated stream (187 text deltas, about 742 answer characters, finish event), status `ok`/`ok`.
- Search stage: tenant `o:` hash `83a700e513c6`, counts `dense 75`, `lexical 0`, `dense_storage_requested 1`, `dense_storage_served_halfvec 1`, `dense_storage_reason_ready 1`; refusal `answered 1`; 8 selected for assembly. No `[RAG Halfvec]` not-ready line in the legal runtime logs since 17:08:30Z.
- After (17:09:08Z): copy_hnsw **299** (+1), f4_hnsw 2,460 (unchanged), copy_seq 625 (unchanged).
- Verdict: **HALFVEC SERVED on legal** (2026-12-16T17:08:35Z). Condition 1 of S12-5 is met for this single question; "served real traffic for a while" is not yet shown.
- Observation (not a gate): search stage latency 6,355 ms (embed 558 ms) on this first organization request; one sample only, inside the 15 s search budget. Worth reading again on later traffic before S12-5.
- Total spend of the two questions: one refusal (embedding only) and one generated answer, about $0.01.

S12-5 recommendation (not done, database write, owner step): wait for a few days of organization traffic with no not-ready lines and a second latency reading, then follow "What S12-5 needs" below (removal report exit 0, owner backup note, `DROP INDEX CONCURRENTLY` from psql).

## Rollback

Immediate: promote deployment `dpl_C2pRze6Zyi9sUK1o93CNfvvnCGGT` (commit a613f911, pre-halfvec code, so float4 serves whatever the env says), or set RAG_DENSE_STORAGE=float4 and redeploy. Database side, if wanted: `npm run rag:halfvec -- disable --all --apply --database-host <host>` (reads fall back to float4; the copy stays). Nothing in the database has to be undone for either rollback.

## What S12-5 needs (legal only; never finance while it reads float4)

1. The check above reads SERVED, and the switch has served real traffic for a while with no `[RAG Halfvec]` not-ready lines.
2. `npm run rag:halfvec -- removal-report` exits 0 with no blocker, and the owner confirms every deployment reading the legal database runs RAG_DENSE_STORAGE=halfvec on code that contains the phase-12 application code.
3. A backup note from the owner, then, from psql on the direct connection or session pooler (never the Management API): `SET statement_timeout = '0'; DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding;` It frees 365,780,992 B. Way back: `CREATE INDEX CONCURRENTLY idx_document_chunks_embedding ON public.document_chunks USING hnsw (embedding vector_cosine_ops) WITH (m='64', ef_construction='200');` with `SET maintenance_work_mem = '512MB'`.
4. Record lines `owner decision S12-5 legal: ...` and `owner started S12-5 legal: <UTC time>` in `12-LIVE-RECORD.md`.

## Other notes for whoever continues

- The dense-leg run used a scratch adapter (Management API, owner role, transaction never committed, OpenRouter embeddings), not the owner's-machine path of the run sheet; the deviations are written in the record.
- The finance eval endpoint is closed; the legal one is closed (eval POST 404).
- RAG_EVAL_SECRET values for both site hosts were saved as network secrets of this cloud environment (header x-rag-eval-secret); they stay with the environment, not the repository.
