# Quick task: re-run rule for 0983 → 0987 (docs only)

Base: main at 3f26dcaf. Branch: quick/rerun-order-0987.

## Claim: confirmed
- 0983 defines `rag_scope_centroids_rebuild` and the trigger functions `rag_scope_centroids_on_documents_update` and `rag_scope_centroids_on_chunks_update`. 0987 redefines exactly those three with the access-group filter and the access_groups change checks; it adds `rag_scope_centroids_on_access_settings_change` and three triggers on `rag_access_group_settings`, which 0983 does not touch. 0983's triggers carry no column list, so only the function bodies regress.
- Re-running 0983 after 0987 restores the unfiltered bodies: restricted documents count toward centroids again while access groups are enforced.
- 0981 and 0986 both define `rag_tenant_doc_types`; re-running 0981 brings back the one-argument overload. 0986's header already states its rule, unchanged.
- 0987 documents no re-run rule (and its header was not edited, per the task).

## Changes
- AGENTS.md section 6: new "Scope gate migration re-run order (Phase 6.2)" bullet naming 0983→0987 and 0981→0986.
- README_RAG_PIPELINE.md: new "Migration re-run order (scope gate)" section with the two pairs.
- tests/rag/agents-guide.test.ts: requires both lines and the README section.
- No migration file touched.

## Not done
- Optional rag-db hazard test skipped: it needs a live Postgres with the migration chain, so it was not cheap here.

## Gates
tsc, typecheck:new, agents-guide test (222 pass), check-rag-boundary, check-zod-isolation, check-settings-classification, check-language-literals, check-config: all pass.
