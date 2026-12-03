# Train 60 live apply: SUMMARY (2026-12-03)

Owner approval: 2026-12-02 (orchestrator) and 2026-12-03 in this session ("同意：医疗库应用 0428、0927、1018；主站应用 0927（兼容检查已通过）"; "我在线，现在应用主站 0927").
Files: origin/main 7417cc15 (identical to a2bf35e9 for these files). Each file applied exactly as committed. Each record row holds the file text; md5(statements[1]) equals the file md5.

## Medical (fsgaeysipkukqoocgzbx, multi-tenant), via the Management API

Pre-check: 1022 present; 0428, 0927 and 1018 absent; no active or leased ingestion jobs; no running batches.

| Order | File | schema_migrations version | Post-check |
|---|---|---|---|
| 1 | 0428_batch_budget_hard_stop | 20261203000304 | rag_batch_budget_state new; it and rag_batch_has_room are SECURITY DEFINER with search_path "", service_role only; has_room carries the 0428 body |
| 2 | 0927_access_review_fixes | 20261203000322 | setter has the v_upload body, is SECURITY INVOKER, service_role only |
| 3 | 0927_access_review_fixes.multi-tenant | 20261203000325 | 6 RESTRICTIVE UPDATE/DELETE policies on {anon,authenticated}; RLS on; rag_access_readiness ready |
| 4 | 1018_finetune_taint_stops_serving | 20261203000349 | body carries rolled_back and backfilling; trigger still on embedding_model_versions; service_role only |

Correction for handoff/train60-live.sql: check V0428-b returns false even with the 0428 body. rag_batch_has_room computes the sum inline and does not call rag_batch_budget_state. Check for `GREATEST(v_actual, COALESCE(v_spent, 0)) >= v_budget` instead.

## PROD (ppvywaxrycaxrtrrditl, multi-tenant), via the Supabase connector

Compatibility: COMPATIBLE with the live Vercel production deployment dpl_GxXMEfLyvY5rgVgUibzqVxCky7Go (commit ed1a6d7, train 57).
- src/lib/rag/access/documents.ts is identical to main. It uses the same setter signature and return columns, and accepts the outcomes changed and unchanged.
- The new policies apply TO anon, authenticated only. Every live UPDATE/DELETE on these tables runs on the service-role client.
- rag_access_enforced() = false, so the restrictive predicate passes today.

| Order | File | schema_migrations version | Post-check |
|---|---|---|---|
| 1 | 0927_access_review_fixes | 20261203093119 | v_upload body; SECURITY INVOKER; service_role only |
| 2 | 0927_access_review_fixes.multi-tenant | 20261203093120 | 6 RESTRICTIVE UPDATE/DELETE policies; RLS on; readiness ready; enforcement still off |

Two earlier PROD attempts timed out on the connector's confirmation prompt. A read-only check confirmed nothing had run before the successful apply.

## Skipped

- 0410: not required. AGENTS.md asks for a 0410 re-run only after re-running older migrations. Each file sets its own REVOKE/GRANT, which is identical to 0410's entries; the setter is SECURITY INVOKER and is not in 0410.
- 1020, 1021, 1022, other migrations, compute changes: out of scope. Nothing was run.
