---
status: diagnosed
trigger: "EVAL dub1 latency probe (dpl_8bxGtnzpJ9CbtiPxSDo5NyYG6n3p, c5308abc, legacy, RAG_SOURCE_RECHECK=true): voice search p50/p95 1245/1666 ms vs chat 35/644 ms; voice retrieval total 2619/3280 ms vs budget 400/800; voice_keyword_fallback about 3 s in item 20"
created: 2026-11-28
updated: 2026-11-28
mode: find_root_cause_only (fix proposed, not applied; D-37 respected: no budget, threshold or metric changed)
evidence_sources: "code at c5308abc; origin/ops/owner-actions reports/latency/2026-11-28-dub1-probe-stats.txt and log/prod-actions.md (item 20 and dub1 probe entries). No live system was queried."
---

# Debug: legacy voice retrieval is about 6x over budget on dub1

## Symptom (from the committed reports)

| stage (ms) | chat p50 / p95 | voice p50 / p95 | voice budget |
| --- | --- | --- | --- |
| search | 35 / 644 | 1245 / 1666 (min 488) | 300 |
| source_recheck | 23.5 / 36 | 31 / 58.6 | 80 |
| retrieval total | 410.5 / 1081 | 2619 / 3280 (max 3552) | 400 / 800 |
| request | 639.5 / 1368.5 | 2850 / 3543.5 | |

Item 20 (iad1 function, 4 manual runs, a few minutes apart): voice search 347 ms (1 sample); voice_keyword_fallback about 3000 ms.
The dub1 probe sent 33 requests per profile back to back on 5 fixed Italian questions. The probe script and the questions are not committed.

## The two paths (code at c5308abc)

`runLegacyPipeline` (`src/lib/rag/pipeline.ts:1006`) sends `profile === 'voice'` to `runVoicePipeline` (`pipeline.ts:1387`), and every
other profile to `runPipeline`. The eval run route's voice entry (`src/app/api/internal/rag/run/route.ts:738`, `:774`) runs the
voice profile under the eval scope and drops every request stage override.

| | chat / eval (`runPipeline`) | voice (`runVoicePipeline`) |
| --- | --- | --- |
| embed | `embedForRetrieval` -> `embedQuery` | `embedQuery` |
| search RPC | `legacySearch` -> `searchByEmbedding` | `searchByEmbedding` |
| match count | `RAG_FINAL_RESULT_COUNT` default 25 (50 for multi_stage) | 5 x 5 = 25 (`legacyVoicePoolRule`) |
| threshold | analyser `suggestedThreshold`, scaled | fixed 0.15, scaled |
| after search | exact_id (off), source_recheck, rank | **voice_keyword_fallback** (3000 ms, skip), source_recheck, local_rerank |

Both profiles call the same RPC (multi-tenant org scope: `match_documents_by_workspace`, 0930 body; a halfvec profile: `match_chunks_by_profile`)
on the same admin client. Only the similarity threshold differs: 0.15 for voice against roughly 0.5 for chat. More rows pass the voice
threshold, so voice returns up to 25 rows, while chat returns only the few above its threshold.

## Root cause 1 (confirmed by code): voice_keyword_fallback

`src/lib/rag/voice/keyword-fallback.ts`, legacy only:

1. It makes 3 or 4 **serial** PostgREST round trips per voice turn:
   - `inScopeDocumentIds`: up to 500 document ids;
   - the image query, only when `isImageIntent`;
   - the phrase query (`limit 100`);
   - the keyword query (`limit 50`).
   Each chunk query is sent as one parallel request per 100 document ids.
2. **No index can serve any of these chunk queries.** The filters are `metadata->>name ILIKE '%kw%'`, `metadata->>image_context ILIKE '%kw%'`,
   OR'ed over every keyword and synonym, sometimes with `content ILIKE`. The multi-tenant schema has no trigram or expression index on
   those fields. The multi-tenant setup creates `pg_trgm` but no trigram index; only single-tenant has `idx_document_chunks_content_trgm`,
   and that covers only `content`.
   - Each query reads every current, ready chunk of the tenant through `idx_document_chunks_document_id`.
   - It detoasts every `metadata` jsonb and runs the ILIKE patterns on it.
   - It stops early only once it has found `limit` matches. For Italian medical questions it rarely finds them: the phrase pattern
     `%k1%k2%k3%` almost never matches, so the query runs the full scan.
   The stage's work therefore grows with tenant size times the number of round trips.
3. **The heuristics are English, and one tenant's demo data is hard-coded:** `STOP_WORDS`, `SYNONYMS`,
   `PERSON_TERMS = ['carlos', 'marcial', ...]`, and the logo and creator boosts.
   - `isImageIntent` is a substring test, so an Italian medical word that contains `logo` (cardiologo, neurologo, ginecologo, urologo...)
     or `see`, `show` or `view` turns on the image query and adds a fourth round trip.
   - On a medical tenant the stage costs latency and adds almost no hits. That is an inference: the probe does not record the stage's
     `candidatesIn`/`candidatesOut`.
4. **A timeout does not stop the database work.** At the 3000 ms stage timeout (item 20) the stage is skipped (`onFail: 'skip'`) and
   the fetch is aborted. PostgREST does not cancel the running statement when the client goes away, so the scans keep running after
   the stage gives up.

Time accounting for dub1, p50: retrieval total 2619 = embed (not in the stats file) + search 1245 + recheck 31 + keyword fallback
+ local_rerank + post_filter + assemble. Everything except search and recheck adds up to about 1343 ms, and the keyword fallback is the
only stage there that makes database round trips. In item 20 the stage alone reached its 3000 ms timeout.

## Root cause 2 (hypothesis, needs the owner-desk probe): voice search itself is slow

Both profiles call the same RPC. Region and network cannot explain the gap: chat search on the same function, the same database and
the same minutes takes 35 ms at p50. The cause is therefore database work that differs between the two request streams. Two candidates
remain, and the committed evidence cannot separate them:

- **H1, interference from the keyword fallback (most likely).** Every voice request runs the unindexed scans of root cause 1 just after
  its search, and chat requests never do. In a back-to-back stream, request N's scans run just before request N+1's search, and the
  scans of any timed-out stage are still running.
  - The scans push the HNSW graph and heap pages out of the cache and use up the instance's disk IO.
  - The next voice search then reads from disk. Chat streams never run these scans, so their search stays warm (35 ms).
  - This explains why dub1 is slower than iad1. Item 20 on iad1 had 4 spaced manual runs. On dub1, 33 requests came back to back with
    a much shorter app-to-database round trip, so the scans of consecutive requests overlap more.
- **H2, the low threshold returns more rows.** At threshold 0.15 almost every candidate passes, so voice returns all 25 rows. Each row
  has an out-of-line `embedding` (6 KB, detoasted again for the `similarity` output column), plus `content`, `metadata` and a join to
  `documents`. Chat returns far fewer rows. In the 0930 access-restricted branch with 1000 or fewer visible chunks, the `hits` CTE has
  no LIMIT, and every hit is joined back to `document_chunks` before the sort. That cost grows with the number of rows above the
  threshold. H2 alone does not give a 35x gap on warm pages, but it adds to H1 when pages are cold.

Ruled out from code:

- A cold start: the first 3 of 33 requests were discarded, and the voice minimum is 488 ms.
- An external call inside the search stage: it makes only the RPC, plus the stale-profile retry, which embeds again only after
  `EmbeddingProfileMismatchError not_active` and then refreshes the cached pointer.
- A serial round trip inside search: it makes 1 RPC.
- A timeout-based fallback: the search timeout is 5000 ms with `onFail: 'throw'`, and the probe saw 0 non-200 responses.
- Different tenant or access input: both profiles use the same eval scope and access filter.

`source_recheck` is fine on dub1 (31 / 58.6 ms). The 300 ms timeouts in item 20 (3 of 4 runs) were the round trip from iad1.

## Q2: legacy only, or v2 too?

- **Root cause 1 is legacy only, proven by code.** `voiceKeywordFallback` has one call site, `pipeline.ts:1443` in `runVoicePipeline`.
  The v2 stage graph (`src/lib/rag/v2/`) never calls it. In v2, voice reuses the chat search stage, and only replays the legacy voice
  pool rule over the hits it already has (`v2/stages/rank.ts:210`); that replay makes no database call.
- **Root cause 2 under v2:** if H1 holds, v2 voice search is as fast as v2 chat search, because nothing scans between requests. If H2
  holds, v2 is not affected: v2 sends the RPC no 0.15 threshold and applies the voice pool rule to rows it already fetched.
- **The v2 voice numbers cannot be measured without a live run.** No committed report holds live v2 voice stage latencies. The
  repository fixtures run in-process, with no network and no database, so they say nothing about live latency.
- **Not a PROD issue.** EVAL and PROD now run `RAG_PIPELINE=v2`, so this legacy voice path is not what they serve.
- **It is the default path everywhere else.** Every deployment with `RAG_PIPELINE` unset serves legacy, so legacy voice, keyword
  fallback included, is the default voice path.

## Owner-desk probe (EVAL only, never PROD; read-only except the EVAL env toggles listed)

Step A, database evidence (read-only SQL on EVAL, no env change):

```sql
-- A1: what the probe already left in pg_stat_statements (if the extension is on): the keyword fallback and search costs.
select calls, round(mean_exec_time::numeric,1) mean_ms, round(max_exec_time::numeric,1) max_ms,
       shared_blks_hit, shared_blks_read, left(query, 120) q
from extensions.pg_stat_statements
where query ilike '%document_chunks%' and (query ilike '%ilike%' or query ilike '%match_documents_by_workspace%' or query ilike '%match_chunks_by_profile%')
order by mean_exec_time desc limit 20;

-- A2: tenant size the keyword scans walk (medical org id from RAG_EVAL_ALLOWED_SCOPES).
select count(*) chunks, pg_size_pretty(sum(pg_column_size(metadata))) metadata_bytes
from public.document_chunks where organization_id = '<medical org uuid>' and is_current and status = 'ready';

-- A3: H2. The same RPC body at the two thresholds, using a stored chunk vector as the query, run inside a read-only transaction.
begin read only;
explain (analyze, buffers, timing)
select * from public.match_documents_by_workspace(
  (select embedding from public.document_chunks where organization_id = '<medical org uuid>' and embedding is not null limit 1),
  25, 0.15, '<medical org uuid>', null);
explain (analyze, buffers, timing)
select * from public.match_documents_by_workspace(
  (select embedding from public.document_chunks where organization_id = '<medical org uuid>' and embedding is not null limit 1),
  25, 0.5, '<medical org uuid>', null);
rollback;
```

(If `rag_access_enforced()` is true, pass the eval user's access keys as the 6th argument. If the active embedding profile is halfvec, call `match_chunks_by_profile` instead, with the same two thresholds.) To see the inner
plan, also run `load 'auto_explain'; set auto_explain.log_min_duration = 0; set auto_explain.log_nested_statements = on;` in the same
session.

Step B, live timing. Set the probe env on myrag-medical-eval exactly as for the dub1 probe: `RAG_PIPELINE=legacy`,
`RAG_SOURCE_RECHECK=true`, `RAG_EVAL_ENDPOINT_ENABLED=true`. Same 5 Italian questions, same 33 requests per profile with the first 3
discarded, run back to back:

1. **B1:** voice, unchanged. Reproduces the baseline.
2. **B2:** voice with `RAG_DISABLED_STAGES=voice_keyword_fallback`. Needs a redeploy. Voice ignores per-request `disabled_stages`.
   - H1 is confirmed if voice search falls to the chat range (p50 under 100 ms) and the total to about chat minus analyze.
   - If search stays around 1.2 s, H1 is ruled out and H2 is the lead.
3. **B3:** voice, env as B1, with a 5 s pause between requests. If search drops toward the iad1 sample while B1 stays high, the cause is
   interference between requests (H1) and not the cost of a single request.
4. **B4:** `RAG_PIPELINE=v2`, `RAG_SOURCE_RECHECK=true`, voice then chat. This answers Q2 with numbers.

Record per request:

- the `stage_latency` of embed, search, voice_keyword_fallback, source_recheck, local_rerank, post_filter and assemble;
- the stage status: ok, skipped or timeout;
- `candidatesIn` and `candidatesOut` of voice_keyword_fallback. This shows whether the stage adds any chunk on the medical tenant.

Afterwards, restore exactly as in the dub1 entry: `RAG_PIPELINE=v2`, `RAG_SOURCE_RECHECK=false`, `RAG_EVAL_ENDPOINT_ENABLED=false`,
`RAG_DISABLED_STAGES` removed.

## Proposed fix (not applied)

| # | change | expected latency | owner decision |
| --- | --- | --- | --- |
| F1 | Env only: `RAG_DISABLED_STAGES=voice_keyword_fallback` on legacy deployments | removes the stage (about 1.3 s p50, up to the 3 s timeout); under H1, voice search also falls to about 35-100 ms, so the retrieval total is about chat minus analyze, about 400 ms p50 on dub1. B2 confirms the figure | **Yes.** It changes legacy voice results: it drops the named-entity and image keyword hits. The stage's English, hard-coded heuristics suggest little loss on non-demo tenants, and B2's `candidatesOut` counts show the recall cost |
| F2 | Code, legacy voice keyword stage: (a) filter on `tenant_key` (indexed `idx_document_chunks_tenant_key`) instead of the document-id lookup and the 100-id batches; (b) one query instead of 3 serial ones (one OR, matching kept in JS as today); (c) a 1000 ms timeout for the keyword stage is a budget change, so it is **not** proposed (D-37) | 3-4 round trips become 1 query, which still scans everything without an index: about 300-500 ms, from the same per-query cost | No for (a) and (b), which keep the output identical (parity tests on `keyword-fallback`) |
| F3 | Migration: GIN trigram expression indexes on `(metadata->>'name')` and `(metadata->>'image_context')` for `document_chunks`, common file, idempotent, service-side only | each keyword query becomes an index lookup, typically under 20 ms; with F2, the stage is about 20-50 ms | Light: a new index on a large table (`CREATE INDEX CONCURRENTLY` outside a transaction), plus write cost on ingest |
| F4 | v2 is the real fix for EVAL and PROD: it already runs no keyword stage | B4 gives the number | none (already the EVAL and PROD setting) |

Recommendation:

- Treat this as legacy-only.
- Run Step A and probes B1, B2 and B4 on EVAL.
- If B2 confirms H1, ship F2 (a, b) together with F3, so that every legacy install meets the voice search budget and keeps its results.
- Offer F1 to the owner only as the immediate env-only mitigation.
- If H2 is what holds, the fix moves into the RPC body: fetch `content` and `metadata` only after the LIMIT, as the 0930 `hits` CTE
  does in its iterative branch, and add a LIMIT to the restricted branch with 1000 or fewer visible chunks. Neither changes a threshold.

## Blind spots

- The per-stage numbers for embed, local_rerank and assemble are not in the stats file, so the 1343 ms remainder is split by inference.
  B1's full `stage_latency` closes this gap.
- The probe questions are not committed, so whether `isImageIntent` fires on them is not checked.
- The EVAL compute size and disk IO budget are not recorded. H1's size depends on them.
- The iad1 figure is one sample.
