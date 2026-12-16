# fix/medical-search-timeout progress

- 2026-12-07: branch from medical-site-release 1b1333d8 (deployed). Evidence gathered (Vercel read-only, code, prior records).
- Debug record `.planning/debug/medical-search-timeout.md`: H1 lexical on in prod on Micro DB (most likely), H3 orphaned searches, H2 HNSW cold cache, H4 region iad1 (not the cause, ~0.1-0.4 s).
- Owner-desk read-only SQL `.planning/debug/medical-search-timeout-owner-desk.sql`; proposed (not applied) `.planning/debug/medical-search-timeout-proposed.sql`.
- No code change. Waiting on owner-desk output (Q1-Q3 first).
- 2026-12-07 ~12:05Z: owner-desk Q1-Q6 in: coverage RPC 1279 calls x 14 s (largest consumer), search RPC mean 33.5 s, service_role 300 s, 1043 installed but inactive. Code fix: startup skips the coverage scan when only legacy profiles are active (RED test, gates green). Record updated.
