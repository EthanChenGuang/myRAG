# Owner desk 2026-12-17: migrations 1054-1056 + 0410 (legal, finance, medical), 08.1-40 off switch (medical)

Base 1cd36f44. Authorisation: the owner's words relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) under the relay rule in standing-rules.md (ops/orchestrator-briefs, line 174). Access: Management API token (the Supabase connector account does not list the three site projects). General production ppvywaxrycaxrtrrditl: not touched. 1057 and 1058: not applied.

## Task A: preconditions (read only), 2026-12-17

| project | has_secret_col | has_guard_fn | has_version_label | pre_1056 | rag_source_recheck overloads |
| --- | --- | --- | --- | --- | --- |
| legal qxtrsysycjypvnamozzt | true | true | true | true | 1 (1023 signature, 4 args) |
| finance muqcvcufvtfwhmrhqdjc | true | true | true | true | 1 (1023 signature, 4 args) |
| medical fsgaeysipkukqoocgzbx | true | true | true | true | 1 (1023 signature, 4 args) |

Precondition: pass on all three.

## Task A: apply (owner typed 执行 in this session, 2026-12-17)

1054, 1055, 1056 (common files; none has a mode file), then 0410, each in one Management API call; HTTP 201 for every file on every project.

| project | anon_secret | auth_secret | anon/auth provider | service_secret | guard trigger | rag_source_recheck overloads | 1056 signature | EXECUTE anon / auth / service | result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| legal qxtrsysycjypvnamozzt | false | false | true / true | true | 1 (enabled O) | 1 | yes | false / false / true | PASS |
| finance muqcvcufvtfwhmrhqdjc | false | false | true / true | true | 1 (enabled O) | 1 | yes | false / false / true | PASS |
| medical fsgaeysipkukqoocgzbx | false | false | true / true | true | 1 (enabled O) | 1 | yes | false / false / true | PASS |

No rollback used. General production ppvywaxrycaxrtrrditl, 1057 and 1058: not touched.

## Task B: 08.1-40 off switch (medical fsgaeysipkukqoocgzbx)

- Records: 08.1-40-SUMMARY.md, handoffs/08.1-40-owner-desk.md, eval/reports/phase-08.1-live/40-bm25-latency.md (section "Off switch"). The setting is a table row, not a role setting.
- `DELETE FROM public.rag_runtime_settings WHERE key = 'bm25_first_pass_limit';` returned 1 row. Re-read: rag_runtime_settings holds 0 rows.
- Cell re-run: S2 and S3 of configs/bm25lat/owner-desk-read.sql, with the variant list cut to `1_ts_rank_cd` (the same_as_ts reference) and `2_bm25_unset` unchanged, plus one added cell `2x_bm25_no_session_setting` (session setting empty, so the function falls back to the table, where there is now no row). Transaction-local settings only; nothing persistent written. Tenant chunks 34434.

| set | 1_ts_rank_cd median ms | 2_bm25_unset median ms | 2x no session setting median ms | 2x rows / same_as_bm25_unset |
| --- | --- | --- | --- | --- |
| W (19226 matches) | 151.3 | 584.5 | 584.1 | 75 / 75 |
| M (3845 matches) | 43.9 | 176.8 | 170.0 | 75 / 75 |
| R (140 matches) | 13.8 | 28.4 | 28.4 | 75 / 75 |

off switch exercised: yes (W 584.1 ms with no row and no setting, equal to the unbounded cell 584.5 ms; plan read 580.9 ms).
- Spend: $0.00 (SQL only).
- The rag-med Preview RAG_EVAL_SECRET (branch owner-test/08.1-09-rebase, entry 0XLJviujBjPjzBKH) can now be deleted by the owner.

Spend this desk: $0.00.
