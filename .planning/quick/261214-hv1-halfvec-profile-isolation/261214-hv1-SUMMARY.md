---
quick_id: 261214-hv1
status: complete
branch: exec/quick-halfvec-isolation
---

# Quick 261214-hv1 summary: profile isolation for the halfvec copy

Migration 1052 gives `rag_chunk_halfvec` a `chunking_profile_id` column, filled by its own trigger, and routes the halfvec dense leg
through per-profile copy partial indexes under `dense_profile_scope`. It does so only while every serving profile's copy index is valid;
float4 keeps the 1051 text. Helpers `rag_halfvec_profile_indexes()` and `rag_halfvec_tenant_index()` are added, and activation refuses
`halfvec_profile_index_missing` on a halfvec site. The trigger functions are locked in 0409, as 1047's are.

Re-run test note: after the 0409 fix, the separate re-run of backfill-inventory, halfvec-profile-scope and halfvec-store reported 76
tests, 75 pass, 0 fail, 1 skipped. The skipped test is `halfvec-store.test.mts` test 15, "a chunk moved to an enabled tenant key carries
its copy row under the new key [single-tenant]". It skips by design ("single-tenant has one valid tenant key; the move to another key is
covered above"); it is not a failure. Gate results are in the dispatcher report. Shards a and d were not re-run as a whole after their
fixes; only the affected files were re-run.
