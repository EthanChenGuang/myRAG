# Owner desk 2026-12-17: migrations 1054-1056 + 0410 (legal, finance, medical), 08.1-40 off switch (medical)

Base 1cd36f44. Authorisation: the owner's words relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) under the relay rule in standing-rules.md (ops/orchestrator-briefs, line 174). Access: Management API token (the Supabase connector account does not list the three site projects). General production ppvywaxrycaxrtrrditl: not touched. 1057 and 1058: not applied.

## Task A: preconditions (read only), 2026-12-17

| project | has_secret_col | has_guard_fn | has_version_label | pre_1056 | rag_source_recheck overloads |
| --- | --- | --- | --- | --- | --- |
| legal qxtrsysycjypvnamozzt | true | true | true | true | 1 (1023 signature, 4 args) |
| finance muqcvcufvtfwhmrhqdjc | true | true | true | true | 1 (1023 signature, 4 args) |
| medical fsgaeysipkukqoocgzbx | true | true | true | true | 1 (1023 signature, 4 args) |

Precondition: pass on all three.

## Task A: apply

Not applied. The first write (1054 on legal) was blocked by this session's permission layer before it reached the database. No migration has run on any project, and no rollback is needed. Order once allowed: legal, finance, medical; on each, 1054, 1055, 1056 (common files only; none has a mode file), then 0410, then the verify query (1054/1055 checks from quick-sec-guards-live.sql, plus one rag_source_recheck overload with the 1056 signature (text, uuid[], text[], boolean, jsonb), EXECUTE for service_role only).

## Task B: 08.1-40 off switch (medical)

- Records: 08.1-40-SUMMARY.md, handoffs/08.1-40-owner-desk.md, eval/reports/phase-08.1-live/40-bm25-latency.md (section "Off switch").
- Off switch per the records: `DELETE FROM public.rag_runtime_settings WHERE key = 'bm25_first_pass_limit';` (a table row, not a role setting), then cell `2_bm25_unset` of configs/bm25lat/owner-desk-read.sql (one transaction ended by ROLLBACK).
- Read 2026-12-17 (read only): rag_runtime_settings holds 1 row, bm25_first_pass_limit = 1. Still present.
- Spend estimate: $0.00 (SQL only, no model or rerank call); under the $1 cap.
- Not run: blocked for the same reason as task A. The rag-med Preview RAG_EVAL_SECRET (entry 0XLJviujBjPjzBKH) stays until this is done.

Spend this desk: $0.00.
