# SUMMARY: source_recheck latency (debug/voice-recheck-latency, base main 1e18d2a6)

- Root cause: the stage is one RPC on the shared admin client (one HTTP request per call, sockets reused, about 2-3 ms client overhead
  measured locally). The EVAL time (chat 122-374 ms, voice 145 ms or 300 ms timeout, 11 ids) is the round trip from the Vercel function
  (`iad1`) to the Supabase API, not code. The quoted 81 ms DB time included a sampling subquery over 200 ids. The real 11-id lookup is
  sub-millisecond.
- No code change: there is no waste to remove. Fail-open, timeouts, latency budgets and defaults are untouched. RAG_SOURCE_RECHECK stays
  off.
- Fix is infrastructure: read the Supabase project region (the connector refused it from here) and co-locate the Vercel function region.
  Re-measure with `search` and `source_recheck` stage times from the same run. If the round trip is still too long, there is an owner
  design question about folding the currency check into the voice search RPCs.
- Checks: tsc 0 errors, typecheck:new clean, vitest 77 passed and 4 skipped (external-backend canary needs live stores), two-tenant and
  access canary matrix 158/158.
- Record: `.planning/debug/voice-recheck-latency.md`.
