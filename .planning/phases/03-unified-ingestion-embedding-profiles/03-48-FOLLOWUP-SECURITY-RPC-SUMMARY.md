---
phase: 03-unified-ingestion-embedding-profiles
plan: 03-48-followup-security-rpc
status: superseded-by-evidence
completed: 2026-12-01
---

# 03-48 follow-up: SECURITY DEFINER RPC grant closure — Summary (superseded by evidence)

This plan was never run under its own name. Its work was done under another plan id and is on main. Nothing was executed for this plan; no product file changed.

- Real summary: `03-48-SEC-RPC-SUMMARY.md`
- Commits: `3f8de65c` (PGlite grant regression), `14ec6d9c` (migration 0409)
- Evidence: migration `supabase/migrations/0409_search_rpc_revoke.sql` is on main (added in `8223e182`, folded into later trains); PGlite test `tests/rag-db/search-rpc-grants-pglite.test.mts` exists.
