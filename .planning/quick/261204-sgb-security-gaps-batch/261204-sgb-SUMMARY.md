---
quick_id: 261204-sgb
slug: security-gaps-batch
branch: exec/quick-batch-security-gaps
base: origin/main (20c6b1f8 lineage, fetched 2026-12-04)
date: 2026-12-04
source: CODE_DEFECT rows of .planning/quick/261204-svr-stale-verify (05.3, 06.3, 07, 04.4-t42 reports), orchestrator batch
status: complete
migrations: [1023]
key-files:
  created:
    - supabase/migrations/1023_source_recheck_access_groups.sql
  modified:
    - src/lib/rag/monitor/deliver.ts
    - src/app/api/rag/admin/judge-calibration/export/route.ts
    - src/lib/rag/judge/calibration-export.ts
    - src/lib/rag/index.ts
    - src/lib/env.ts
    - scripts/init-env.js
    - scripts/config-server.js
    - scripts/rag/env-manifest.json
    - config/rag/settings-classification.json
    - eval/config/rag-eval-env.json
    - README_RAG_PIPELINE.md
    - supabase/migrations/0410_security_definer_rpc_grants.sql
    - src/lib/rag/retrieval/source-recheck.ts
    - src/lib/rag/backend/factory.ts
    - src/lib/rag/tenant/access-startup.ts
    - src/lib/nango/sharepoint/delta.ts
    - src/lib/nango/sharepoint/sync.ts
    - src/lib/rag/backend/pgvector.ts
    - src/lib/rag/v2/stages/search.ts
---

# Quick 261204-sgb: security gaps batch (6 items)

All six items were confirmed still open on main before any change; none was already fixed. Each fix has a test that failed on the old code
(checked by running the new test against the old source or the placeholder migration). Executed inline by the coordinator (no leaf
agents): the items were small and independent.

## Commits

| Item | Status | Commit | RED evidence |
|---|---|---|---|
| 1 05.3 unsigned monitor webhook (`deliver.ts:99-100`) | fixed | a2bcdf14, test follow-up b09c80bc | new test: 2 webhook calls sent on old code, expected 0 |
| 2 05.3 W-2 judge-calibration export ack | fixed | 85d664c9 | new route test: 200 on old code, expected 403 |
| 3 06.3 D-06.3-07/27 `rag_source_recheck` access groups | fixed, migration 1023 | b91f5db4 (number claim), 542a20c7 | 6 DB tests fail against the placeholder; TS args test fails on old `source-recheck.ts` |
| 4 07 access-startup checks the default backend | fixed | 77c12505 | new test: `backend_without_access_filter` missing on old code |
| 5 06.3 D-06.3-12 delta token of a deselected drive | fixed | 39eca4fe | new test: 3 token rows remain on old code, expected 2 |
| 6 04.4 G5 DF outcome dropped (`pgvector.ts:396-398`) | fixed | eb73a3ff | 2 tests: meta lacked `lexicalDfMode: cluster_unavailable` |

## What changed

1. **Monitor webhook.** `deliverAlerts` sends the webhook only with a secret of at least 32 characters and always signs it. With
   `RAG_MONITOR_WEBHOOK_SECRET` unset or shorter, the webhook channel is recorded `disabled` (same as no URL) and one
   `[Monitor] RAG_MONITOR_WEBHOOK_SECRET is unset or shorter than 32 characters; the webhook is not sent` warning is logged per run; no
   URL or secret is logged. The previous test "sends no signature header with a 31-character secret" now asserts no request at all.
   `tests/rag/monitor/language-drop.test.ts` passed `webhookSecret: null` to prove delivery; it now passes a 32-character placeholder.
2. **Judge calibration export ack.** New switch `RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK` (default `false`, only the literal `true`
   counts, like the other `*_MULTI_TENANT_ACK` switches). Decision: the check sits in the app route
   `GET /api/rag/admin/judge-calibration/export`, the only place tenant text leaves the store (the Python `rag_eval.judge_calibration` tool
   reads it from there and already stops on any non-200 with `ReviewQueueSourceError`), so no eval-side variable is needed. In
   multi-tenant mode the route answers 403 `{ code: 'judge_calibration_multi_tenant_ack_required' }` after the admin guard and before any
   read. Single-tenant mode is unchanged. Mirrored in `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (three
   templates), `scripts/rag/env-manifest.json` (managed, group `evaluation`, `ragAffecting: false`; the Config UI renders it from the
   generated section), `config/rag/settings-classification.json` (query side), `eval/config/rag-eval-env.json` and the generated switch
   table in `README_RAG_PIPELINE.md`.
3. **`rag_source_recheck` (migration 1023).** Gains `p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false` in the
   0930/0931 pattern: `access_scope_required` (42501) without keys while `rag_access_enforced()`, `access_keys_empty` (22023) for an empty
   or NULL-holding array, and with keys an id is returned only when both the chunk's and the document's `access_groups` overlap them
   (`p_access_all` skips it). Every overload is dropped by catalog lookup first, so one exists. Still SECURITY DEFINER with an empty
   search_path, service_role only. `sourceRecheck` sends `accessRpcArgs(scopeAccessFilter(scope))`; with access groups off the RPC
   arguments are byte-identical to before. 0410 gained the guarded grant entry for the new signature (the 0410 grants test requires it).
   `access-catalog-sentinel` moves it from EXEMPT to FILTERED. Re-run notes in the header: after re-running 0723 (or a setup file that
   defines it), re-run 1023, then 0410.
4. **Access startup.** New `effectiveBackendCapabilities(config)` in `backend/factory.ts`: the intersection of pgvector's capabilities
   and, under `RAG_PIPELINE=v2`, each external backend that `RAG_RETRIEVAL_BACKEND` or `RAG_RETRIEVAL_BACKEND_VOICE` selects; an external
   backend that cannot be built counts as declaring nothing (fails closed). `verifyAccessGroupsStartup` uses it by default. Today
   Weaviate and Qdrant both declare `accessFilter: true`, so production verdicts do not change.
5. **SharePoint delta tokens.** `clearDeselectedDeltaCursors` deletes the `rag_source_delta_tokens` rows of the connection whose drive is
   no longer selected. The sync calls it only after the drive list resolved completely; a failed clear logs one warning (codes only) and
   the sync continues. A selection that is missing entirely clears nothing (the early return is unchanged).
6. **BM25 DF outcome.** When the raw BM25 call made because cluster statistics were unavailable fails too, the outcome keeps
   `df: cluster_unavailable`, so the meta is `{ lexicalScoring: 'bm25_failed', lexicalDfMode: 'cluster_unavailable' }` and the search
   stage records both `lexical_bm25_failed` and `lexical_df_cluster_unavailable`. A failing cluster call with another error still reports
   no DF code (unchanged). The existing test that asserted "no DF code" on the failed retry was updated to the corrected expectation.

## Behaviour with switches off

Unchanged except where the item is the fix itself: (1) a webhook URL configured without a valid secret no longer sends; (2) a
multi-tenant deployment refuses the calibration export until the ack is set. Retrieval, strict refusal, webSearch with Exa,
`source_images`, `{{context}}`, voice and embed chat are untouched; the recheck RPC arguments are unchanged while access groups are off.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `node scripts/check-config.mjs` (296 variables), `node scripts/ci/check-settings-classification.mjs` (244),
  `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`: ok
- `node --test scripts/check-config.test.mjs` (93), `scripts/tests/check-settings-classification.node-test.mjs`,
  `scripts/tests/check-release-defaults.node-test.mjs`: pass
- `node --import tsx --test tests/rag-e2e/defaults-equal-phase53.test.mts`: pass
- Full `npx vitest run` (env.ts changed), in 4 shards: all pass after the language-drop test update. `finetune-probe-parity` first failed
  with `No module named 'numpy'` because `eval/` had not been synced; after `uv sync --locked --all-extras` in eval it passes
  (environment, not code).
- DB tests, foreground, both modes: `source-recheck` (21), `source-recheck-external` (5), `access-catalog-sentinel` (14),
  `search-rpc-grants-pglite` (10), `hybrid-grants` (12), `purge-grants` (23), `definer-search-path-pglite` (6), `search-path-empty` (26),
  `schema-equality` (45): pass.

## Deviations

- Run inline by the coordinator rather than through planner/executor leaves; no BATCH.json was written.
- Item 3 edits 0410 (guarded entry only), as the standing rule for new privileged signatures requires.
- `config/rag/vendor-data-flow.json` keeps the `judge` vendor at `multi_tenant: allowed`: that row covers the whole operator-run eval
  harness (golden sets too), not only the calibration export, so pointing it at the new ack would overstate it. See Deferred.

## Deferred

- Vendor inventory: decide whether the `judge` vendor row should list `RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK` for the calibration path
  (would regenerate `docs/vendor-data-flow.md`).
- Python `rag_eval.judge_calibration` could name the 403 `judge_calibration_multi_tenant_ack_required` code instead of "HTTP 403".
- AGENTS.md 6.3 migration list and re-run order do not yet mention 1023 (AGENTS.md not edited per instructions).
- A webhook channel recorded `disabled` for a missing secret stays disabled for that alert after the secret is set (same as the no-URL
  case today); new alerts deliver normally.

## Operator actions

- Apply migration 1023 after 0723 and the 092x block, then re-run 0410.
- Multi-tenant deployments that run judge calibration: set `RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK=true` only after the judge models'
  retention terms are recorded.
- Deployments with `RAG_MONITOR_WEBHOOK_URL` set: set `RAG_MONITOR_WEBHOOK_SECRET` (32+ characters) or the webhook is no longer sent.
