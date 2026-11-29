---
quick_id: 261128-r1d
slug: vercel-region-dub1
branch: fix/vercel-region-dub1
base: origin/main (8433fdfb)
status: complete
---

# Quick: Vercel function region iad1 → dub1

## Owner decision
Approved in person in the orchestrator session, 2026-11-28 about 19:25Z: move the Vercel function region from
`iad1` to `dub1`; users are mainly in Europe.

## Why
Prod Supabase and EVAL Supabase are both in eu-west-1 (Ireland). With functions pinned to `iad1` every DB call
crossed the Atlantic (about 70–80 ms per round trip). The debug record `.planning/debug/voice-recheck-latency.md`
(branch `debug/voice-recheck-latency`, 2bc2c7ca) shows the source recheck is one sub-millisecond RPC, so its
122–374 ms was network round trip.

## Changes
| File | Change |
| --- | --- |
| `vercel.json` | `"regions": ["iad1"]` → `["dub1"]` |
| `.claude/CLAUDE.md` | region `iad1` → `dub1` (two lines), co-located with Supabase eu-west-1 |
| `.planning/codebase/STACK.md` | same two lines |
| `.planning/codebase/CONCERNS.md` | `regions: iad1` → `regions: dub1` |

No other function region pin exists: no `preferredRegion`, `export const regions` or edge runtime with regions in
`src/`; no test pins the region (`tests/rag-db/vector-sync-cli.test.mts` only checks that `vercel.json` has no
`crons`). Historical phase records that mention `iad1` (04-43 summaries, 07-RESEARCH, 07-32-PLAN, 07-VERIFICATION)
were left as written; note that the pending 07-32 decision ("Weaviate/Qdrant region near Vercel iad1") should now
read "near dub1 / eu-west-1".

## Services not moved (separate deployments, out of scope)
- `voice-agent/fly.toml`: `primary_region = 'iad'` (Ashburn, US). It calls `/api/internal/voice-rag` on the app, so
  after this change each voice turn crosses the Atlantic once agent→app instead of app→DB several times. Moving it
  to `lhr`/`ams`/`cdg` is a follow-up owner decision (LiveKit region matters too).
- `baileys-whatsapp/fly.toml`: `primary_region = 'cdg'` (Paris), already in Europe.
- External vendors keep their own regions (OpenRouter, Cohere, Voyage, DeepInfra; Weaviate/Qdrant not chosen yet).

## Checks run
`node -e JSON.parse(vercel.json)` ok; `check-vercel-ignore-imports.mjs` ok; `check-workflows.py` ok;
`check-rag-boundary`, `check-zod-isolation`, `check-language-literals`, `check-settings-classification`,
`scripts/check-config.mjs` ok; `npx next typegen && npx tsc --noEmit` 0 errors; `typecheck:new` clean.

## Measurement plan (after the EVAL redeploy)
1. Before: on the current EVAL deployment (still `iad1`), run the same item-20 style probe: N ≥ 30 voice-rag and
   chat retrieval requests on the fixed EVAL question set, recording per-stage trace latency for `search`,
   `source_recheck` and the retrieval total, plus the request total. Record p50/p95 and the function region
   (`x-vercel-id` response header names it).
2. Deploy this branch to EVAL only (no prod); confirm `x-vercel-id` shows `dub1` and runtime logs show the region.
3. After: repeat step 1 with the same questions, same switches, same N, warm instances (discard the first 3).
4. Compare p50/p95 per stage against `eval/config/latency-budgets.json`. Expected: `source_recheck` drops from
   122–374 ms to single-digit ms; `search` drops by about one RTT per DB call; vendor calls (embedding, rerank,
   LLM) may move slightly either way. Record the table in the debug record; it is report-only evidence.
