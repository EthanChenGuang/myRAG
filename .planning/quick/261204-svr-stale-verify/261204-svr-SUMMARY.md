---
status: complete
quick_id: 261204-svr
---
# Stale verify/* report reconciliation

Docs only under `.planning/`; no product code, no merge of verify branches, no PR, no STATE.md edit (executor brief forbids it).

- Base: origin/main 20c6b1f8. Branch: exec/quick-stale-verify-reports.
- 26 verify/* branches fetched one by one; 3 have 0 commits (04.4, 05.2.1, 06.2); fix/uf1-direct-insert (03.2 UF-1) is on main.
- Result: FIXED 274, CODE_DEFECT 63 rows (about 33 distinct, many low/info or unverified), OWNER_LIVE 197 (item rows, duplicates across reports counted).
- 19 branch-only reports copied into their phase dirs with a stale banner; reports whose names exist on main were not copied (main is newer or identical; 03.1.1 VALIDATION branch version is better, see RECONCILE).
- Master table: RECONCILE.md; per-report tables: reports/.
- Gates: none (docs only). Clone was unshallowed by a subagent (history only).

## Deferred (still code defects; route)
quick unless noted:
1. 04.4 G5: `src/lib/rag/backend/pgvector.ts:396-398` raw retry failure drops DF outcome (trace lacks `lexical_df_cluster_unavailable`); test first.
2. 05.1.1 gap 6: migration headers 0944:15, 0950:13, 0967:14, 0974:8 say re-run 0986 → should be 0988; add 0984/0988/0990 re-run order to AGENTS.md (docs change on owner request only).
3. 04.1.1 W-1c: AGENTS.md:284 missing "re-run 0980 after 0472/setup file".
4. 04.2 RET-12: canary tests for row-store, identifier, versions, dup-cluster (`tests/rag/canary/`; handoffs/04.2-30-canary.md).
5. 04.3 G6/NF-3 (debug, medium): review item `access_sets` not recomputed on relabel to fewer groups (`review-access.ts:164-167,227,409`).
6. 04.3 G7: run `eval/config/runs/access-groups-on.json` smoke as committed; add report-only pr-smoke step.
7. 04.3 G11/NF-5: `CONTENT_TABLES` in `tests/rag-db/access-catalog-sentinel.test.mts:22-31` omits derived stores.
8. 04.3 NF-6: AGENTS.md:186 should list `rag_caller_reads_access_sets` (granted to authenticated).
9. 04.3 G14: no access test for `/api/images` and anonymous WhatsApp chat.
10. 03.1.1: `query-embedding.ts:81` `embedQueryForEvalProfile` "Eval-only" naming drift (used by binding-legs.ts:204).
11. 03.2.1 OR-3: `embeddings/cli.ts:512` echoes parse error text (160 chars).
12. 03.3 F-3: `ingest/rules/transfer.ts:323-326,345` export path guard ignores symlinks (use realpath).
13. 03.3 F-5: help text says RAG_ATTRIBUTE_FILTER=off "ignores attributes" but `query/filters.ts:246-258` returns 400 (env-manifest.json:3441, config-ui/index.html:6802, en/zh/it).
14. 03.3 doc: AGENTS.md "nothing calls the tenant delete yet" stale (organizations/[id]/route.ts:255).
15. 05.2: AGENTS.md:231 third all-off difference (review-item route) missing; `eval/reports/phase-05.2/comparison.json` lacks `uncited_sentence_rate`.
16. 05.3: ROADMAP.md:692 migrations 0960–0978; run `/gsd-ui-review 05.3`; W-2 `judge-calibration/export/route.ts:24-41` needs multi-tenant ack switch (5-location env sync); `alerts-store.ts:197` dead `pendingDeliveries`; `eval/pyproject.toml` lacks pyyaml; `monitor/deliver.ts:99-100` unsigned webhook when secret unset; `phase53-migrations.test.mts:56` comment wrong re 0976.
17. 06: no test pins output-guard in `retrievalConfigHash` (`params-hash.test.ts`); W-4 `decompose.ts:27-28` cap 16 vs threat text 4; W-7 threat T-06-93 model name.
18. 06.3: D-06.3-12 delta token not cleared when drive leaves selection (`delta.ts:247`, caller only at `sharepoint/sync.ts:417`); `rag_source_recheck` (0723) lacks access-group predicate (hardening); SECURITY W5 legacy `chat-attachments/extracted-images` never purged (debug or owner-accept); SC4/DATA-25 SharePoint permission mapping = planned execute-phase 06.3-26 (fails closed); 13 unverified low deferrals (D-06.3-06,-09,-11,-12b,-13,-16,-17/18,-20,-21,-22,-23,-28).
19. 07: `tenant/access-startup.ts:94-96` checks default backend capabilities, not selected (latent).
20. UI (quick): 06.2 scope-gate.js:1301 "None", :1181/:1101 360px column+scroll hint, :1129 touch padding, index.html:6961 btn-xs; 06.3 sharepoint-scope-picker.js:577,630; 07 L-1 scroll-mt (index.html:9185,10193,10203), L-2 rag-ui.js:460, L-3 red-team.js:600-601, L-4 rollouts.js:587,1296; scores stale → `/gsd-ui-review`.
21. Owner decision: Italian question on English UI with languages unset gets Spanish refusal via `isSpanishText` (route.ts:832,1612).
