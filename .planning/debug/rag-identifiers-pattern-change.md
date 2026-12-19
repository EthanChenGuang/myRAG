---
status: resolved
trigger: "rag:identifiers skips already-indexed docs after pattern changes (plan 10-14 SUMMARY, deviation 2)"
branch: debug/rag-identifiers-pattern-change
---

# Debug: rag:identifiers skips already-indexed documents after a pattern change

## Symptom
After a tenant's identifier patterns change, `npm run rag:identifiers -- --tenant <key>` reports nothing to do for documents already
indexed with older patterns (10-14: 660 of 677 documents would have been skipped).

## Root cause
The listing behind the command, `rag_index_backfill_documents` (0860, kind `identifiers`), selects only versions with a chunk whose
`identifiers_norm IS NULL`. An indexed chunk always holds an array (empty means none), and nothing records which patterns built it, so a
pattern change can never make an indexed version eligible again.

## Fix
- Migration 1064 (`1064_identifier_pattern_stamp.sql`, common file, not folded, service role only, redefines nothing):
  `documents.identifiers_patterns_stamp` (hash only, client-guarded), `rag_stamp_document_identifiers`, and the listing
  `rag_identifier_backfill_documents(tenant, stamp, after, limit)` that returns unindexed versions (reason `unindexed`) and versions whose
  stamp differs (reason `stale`).
- `identifierPatternsStamp()` (sha256 of the built-in rule and the tenant's enabled compiled patterns; null while patterns failed to load).
- `indexDocumentForLookup` stamps a version after its identifiers are written (write stage, `rag:identifiers`, attribute re-index).
- `rag:identifiers` lists through 1064 and prints the stale count in the dry run and the run; without 1064 (PGRST202/42883) or without
  loadable patterns it falls back to the 0860 listing and says so.

## Evidence
- `tests/rag-db/identifier-index.test.mts`: both deployment modes for the SQL, the two-tenant fixture for the CLI (pattern change ->
  every version listed as built with older patterns -> run re-indexes current and superseded versions -> second run lists nothing;
  fallback without 1064 lists unindexed only).

## Site rerun (owner step)
Apply 1064 on the site database, then `rag:identifiers -- --tenant <key> --dry-run` (every version indexed before 1064 has no stamp
and is listed once), then the run with the owner's go.
