---
status: diagnosed
trigger: "06.3-27 EVAL item 20: with RAG_SOURCE_RECHECK=true legacy voice timed out on source_recheck in 3 of 4 runs (300 ms), 1 run 145 ms (line 80 ms); legacy chat 122-374 ms (line 150 ms); DB call alone about 81 ms"
found_by: owner-desk live check, log/prod-actions.md on ops/owner-actions (c5f95eaf, db1b2cc0)
base: main 1e18d2a6
classification: network round trip between the Vercel function and the Supabase API, not code-level waste
fix_applied: false (no code change; the remaining fix is infrastructure, see Recommendation)
---

# Debug: source_recheck latency on legacy voice and chat

## Symptom
On myrag-medical-eval (deploy dpl_EwYqMpXwqU1ZkPgD4syMzq6tE8Bs, main 1e18d2a6, RAG_PIPELINE=legacy, RAG_SOURCE_RECHECK=true), one
Italian query through POST /api/internal/rag/run:
- chat: source_recheck ok, checked 11, drop 0, 122 / 327 / 355 / 373 / 374 ms (report-only line 150 ms)
- voice: 3 runs skipped at 300-301 ms (voice timeout), 1 ok at 145 ms, checked 11 (report-only line 80 ms). Fail-open worked.

## Evidence

### 1. Code path (src/lib/rag/retrieval/source-recheck.ts, src/lib/rag/pipeline.ts)
- Every path (legacy chat, voice, media, overview; v2 search) calls `runSourceRecheckStage` once, after the last candidate-adding step.
- `sourceRecheck` dedupes the ids and sends one `rag_source_recheck` RPC per 500 ids. With 11 (or 200) candidates that is exactly
  one HTTP request. It doesn't re-fetch candidates and runs no other query.
- The client is `deps.adminClient()` -> `getSupabaseAdmin()`, the process singleton in `src/lib/supabase.ts`. It is the same client
  the search stage used a moment earlier, so no client is built on the request path. supabase-js uses the default Node fetch (undici)
  with keep-alive. No custom fetch or dispatcher is set anywhere in `src/`.
- Inside the stage timer there is only `assertTenantScope`, `scopeKey`, the RPC and a set filter. That is microseconds of CPU.
- Existing tests already pin the call count: `tests/rag/source-recheck.test.ts` asserts `recheckCalls()` has length 1 on every path.

### 2. SQL (supabase/migrations/0723_source_recheck.sql)
- `rag_assert_tenant_key` is pure regex checks (no table read). The query is a primary-key `= ANY` lookup joined to `documents`, with
  tenant, current and status predicates. For 11 ids that is well under a millisecond.
- The quoted 81 ms was measured at the database with 200 ids and the sampling subquery included (prod-actions.md line 367). It is not
  the cost of the app's 11-id call.

### 3. Local timing (real `sourceRecheck` + real supabase-js against a local PostgREST stub, Node 22, 20 calls each)
| simulated server RTT | ids | p50 | max | HTTP requests per call | sockets for 40 calls |
| --- | --- | --- | --- | --- | --- |
| 0 ms | 11 | 3.05 ms | 42.8 ms (first call: JIT + first connect) | 1 | 2 |
| 0 ms | 200 | 2.46 ms | 2.88 ms | 1 | 2 |
| 40 ms | 11 | 42.3 ms | 66.3 ms | 1 | 2 |
| 40 ms | 200 | 42.2 ms | 43.6 ms | 1 | 2 |

The client side adds about 2-3 ms, and connections are reused. The stage time is one round trip plus server time.

### 4. What that leaves
On EVAL, 122-374 ms for an 11-id lookup means one Vercel -> Supabase API -> PostgREST -> Postgres round trip takes 100-370 ms.
That points to:
- **Region distance.** `vercel.json` pins functions to `iad1`. The EVAL Supabase project region could not be read here (the
  Supabase connector refused `get_project` for fsgaeysipkukqoocgzbx). If the project is outside us-east-1, every RPC pays a
  cross-region round trip. The same applies to the search RPC, but its 1000 ms (chat) budget hides it.
- **Tail latency on a warm socket.** The spread (122 to 374 ms on one route) is wider than a fixed RTT alone. API gateway or PostgREST
  queueing on a small EVAL instance, or an idle socket that was closed before the recheck, would add one TCP+TLS setup (about 3 RTTs).
  undici keeps idle sockets for about 4 s by default, and the search call precedes the recheck by much less, so this is less likely.

## Rejected code-level options
- Merge the recheck into the search RPC: this removes the round trip, but it changes the search SQL on every path and the D-19/D-38
  stage design (the recheck must follow the last step that adds candidates: exact-id merge, voice keyword fallback). It is a design
  change for the owner, not waste removal.
- Run the recheck in parallel with the next stage: on legacy voice the next stage is `local_rerank` (in-process CPU, a few ms). On chat
  it is `legacy_rank` (CPU). Overlap saves only a few ms, and rerank would score candidates that may be dropped, so the output could
  change. Not worth it.
- Reuse the client or keep-alive: already the case.
- No change was made to fail-open, the 300/1000 ms timeouts, `eval/config/latency-budgets.json` or any default.
  RAG_SOURCE_RECHECK stays off by default.

## Recommendation (infrastructure)
1. Read the EVAL (and prod) Supabase project region. If it is not us-east-1, put the Vercel function region next to it (or move the
   project). This is the expected fix for the voice budget.
2. Re-measure on EVAL with the region aligned. Record the `search` stage time next to `source_recheck` from the same run: the search RPC
   pays the same round trip, so the two together separate RTT from server time.
3. If the round trip is still above about 60 ms with co-location, take the owner design question: fold the currency predicate into
   the voice search and keyword RPCs, and keep the separate recheck only for external backends.

## Verification run on this branch (no code change)
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no Phase 1 type errors, 0 ignored.
- vitest: tests/rag/source-recheck.test.ts 17, tests/rag/backend/source-recheck.test.ts 11, tests/rag/backend-recheck-skip.test.ts 9,
  tests/rag/access/routes-access-canary.test.ts 40: 77 passed. tests/rag/canary/source-recheck.test.ts: 4 skipped (the external-backend
  canary needs live Weaviate/Qdrant, not run here).
- node:test: tests/rag-two-tenant.test.mts, tests/two-tenant-fixture.test.mts, tests/rag-db/access-canary-matrix.test.mts: 158 tests,
  158 pass, 0 fail, 0 skipped.
