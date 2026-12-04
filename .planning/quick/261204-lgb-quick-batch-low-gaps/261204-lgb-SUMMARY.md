---
quick_id: 261204-lgb
slug: quick-batch-low-gaps
branch: exec/quick-batch-low-gaps
base: main 0a6a3b87
migration: 1024_base_invoker_function_grants.sql
status: complete (one item deferred: dsp L1)
---

# Quick batch: low-severity gaps

Ran as one coordinator, inline (no worktrees or leaf agents: every item was a small, independent fix on one branch). One read-only Explore agent located the item-5 findings.

## Items

| # | Item | Result | Commits |
|---|------|--------|---------|
| 1 | dsp L1: `owner` required on `JobRunner` (rag-sidecar/parse/jobs.py) | **Deferred.** The `owner`/`LOCAL_OWNER` code is only on train 60 (`exec/261203-dsp-01`, PR #189); main has no `owner` parameter, so an edit from main would conflict with the train. Do it after train 60 merges. | none |
| 2 | Access startup: a backend build failure gets its own reason | Fixed. A throwing or rejecting `backendCapabilities()` used to reject the whole check and read `startup_failed`. It now records `backend_build_failed`. The status is `not_ready`, so retrieval stays blocked. No error text is logged. | dd16c2b0b (RED), 1f475ce55 |
| 3 | Monitor: resend webhook alerts recorded `disabled` | Fixed. A webhook entry stored as `disabled` (the alert was raised while `RAG_MONITOR_WEBHOOK_URL` was unset) is tried again on the next delivery run once the webhook is configured. Langfuse `disabled` entries and an unconfigured webhook are unchanged. The webhook is configured by its URL; a secret alone does not configure it (see Deferred: unsigned sends). | b876a3238 (RED), 5a682c061 |
| 4 | Vendor inventory: missing judge row | Fixed. New `judge_embeddings_openrouter` row for the judge's metric embeddings through OpenRouter (`RAG_EVAL_OPENAI_VIA=openrouter`; the CI workflows pick it when the OpenAI secret is missing). The `judge` name now says when it uses OpenAI. `docs/vendor-data-flow.md` regenerated with `node scripts/rag/gen-vendor-doc.mjs`. | ab31634a7 |
| 5a | 03.3 F-3: `rag:rules` export guard and symlinks | Fixed. Both the given path and the real path (deepest existing ancestor resolved, missing tail appended) are compared with the working directory. | d4a5c7096 (RED), 17e8fa0c8 |
| 5b | 03.3 F-5: Config UI help for `RAG_ATTRIBUTE_FILTER=off` | Deferred (UI copy, zh/en/it) | - |
| 5c | 03.2.1 OR-3: verify-route echoed reference file text | Fixed. The error names a kind only: `unreadable`, `not_json` or `invalid`. | 1460e5d62 (RED), 853a2d93b |
| 5d | 03.1.1 naming finding | Fixed (comment). `embedQueryForEvalProfile` is no longer called "Eval-only"; the comment names the production binding legs. The function was not renamed (it has four production callers and test mocks). | 89648fd0b |
| 5e | 05.3 dead code `pendingDeliveries` | Fixed: removed together with its `PendingDelivery` type. Nothing referenced it. | 114379da0 |
| 5f | 05.3 pyyaml in eval dev deps | Deferred (needs a dependency and a re-lock; the brief forbids that). | - |
| 5g | 06 output-guard hash pin | Already covered on main. `tests/rag/v2/params-hash.test.ts` ("each prompt- or output-affecting switch gives its own hash") checks that `RAG_OUTPUT_GUARD=flag` and `enforce` each move `requestRetrievalConfigHash`. The semantic-cache seam builds the cache key's `retrievalConfigHash` with that same function (`src/lib/rag/v2/pipeline.ts:247`). | none |
| 5h | 06 W-4 decompose cap (wire 16 vs threat text 4) | Deferred (owner decision) | - |
| 6 | Grant review (Legal 10-04): seven SECURITY INVOKER functions | Fixed in migration **1024**, with the same entries in 0410 (see the per-function table below). | 9cdcc2c14 (reserve), 44674141b (RED), 8555e2801 |

### Item 6: decision per function

None of the seven is called by the app, voice agent, WhatsApp service or scripts (grep of `src`, `scripts`, `voice-agent`, `baileys-whatsapp`, `tests`). anon needs none of them.

| Function | Modes | Decision | Reason |
|---|---|---|---|
| `set_last_updated_timestamp()` | both | service_role only | Trigger function. EXECUTE is checked when a trigger is created, not when it fires, so client writes still fire it (tested). |
| `update_updated_at_column()` | both | service_role only | Trigger function (same as above). |
| `update_org_storage()` | multi | service_role only | Trigger function (same as above). |
| `update_document_url_by_filename(text, text)` | both | service_role only | Operator helper that writes `documents.metadata` by file name. No app path uses it. |
| `check_storage_quota(uuid, bigint)` | multi | authenticated + service_role; PUBLIC and anon revoked | Read helper under the caller's RLS. |
| `get_workspace_type(uuid)` | multi | authenticated + service_role; PUBLIC and anon revoked | Read helper under the caller's RLS. |
| `get_user_workspace_summary()` | multi | authenticated + service_role; PUBLIC and anon revoked | Reads `auth.uid()`, so anon gets nothing useful. |

How the fix is built:
- Each function is guarded with `to_regprocedure`, and the file is idempotent.
- It is not folded into the setup files: the folded setup alone still leaves them open, and 0410 or 1024 closes them on top.
- The same block is appended to 0410, so re-running 0410 keeps this state.
- `tests/rag-db/schema-equality.test.mts` "the dump has teeth" now drops the last migration that is not a grant mirror. 1024 repeats grants that 0410 already applies, so dropping 1024 alone changes nothing.

## Behaviour changes
- Access startup verdict: a backend that cannot be built now reads `not_ready` with reason `backend_build_failed`, where it used to read `startup_failed`. The verdict was already `not_ready`, but `startup_failed` was also marked transient and retried; the new reason is not retried.
- Monitor: once the webhook URL is set, open (non-resolved) alerts whose webhook entry is `disabled` are sent on the next run. This is bounded by the existing 2,000-row scan.
- `rag:rules export --out` through a symlink into the working tree is refused (exit 64).
- `rag:embedding verify-route --reference` errors no longer quote file content.
- anon (and PUBLIC) lose EXECUTE on the seven functions; authenticated loses it on the four service-role-only ones.

## Tests that failed before the fix
- `tests/rag/access/access-startup-vector-sync.test.ts`: two "external backend build failure" tests.
- `tests/rag-db/base-invoker-grants.test.mts`: fresh install and upgrade cases, both modes.
- `tests/rag/monitor-deliver.test.ts`: "retries a webhook stored as disabled once the webhook is configured".
- `tests/rag/ingest/rules-cli.test.ts`: the symlink case.
- `tests/rag/embeddings/bge-m3-via.test.ts`: the OR-3 case.

## Gates run
- `npm ci --ignore-scripts`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: ok.
- These checks are ok: `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `check-language-literals`, `check-settings-classification`, `check-zod-isolation`, `check-migration-numbers`, `check-identifier-domain-words`, `check-node-runtime`, `check-vercel-ignore-imports`.
- Vitest:
  - `tests/rag/access/` (19 files): 342 pass.
  - All test files that import a touched module (28 files): 586 pass, 11 skipped.
  - `tests/rag/search-rpc-grants.test.ts`: 25 pass.
- node:test:
  - `scripts/tests/gen-vendor-doc.node-test.mjs`: 14 pass.
  - `scripts/check-config.test.mjs`: 93 pass.
- DB tests, foreground, both modes:
  - `base-invoker-grants`: 6 pass.
  - `search-rpc-grants-pglite`, `schema-equality`, `search-path-empty`: 81 pass.
  - `schema-equality`, `hybrid-grants`, `purge-grants`, `lexical-stats-grants`, `definer-search-path-pglite`: 100 pass, 1 skipped.
  - `monitor-daily`, `monitor-cli`, `rag-e2e/defaults-equal-phase53`: 36 pass.
- Sidecar pytest: not run (no sidecar file touched; item 1 deferred).

## Deferred
- **dsp L1** (item 1): make `owner` a required keyword on `JobRunner.reserve/submit/state/delete/artifact` after train 60 lands. The sidecar tests already pass `owner=LOCAL_OWNER`.
- **03.3 F-5**: the Config UI help says `RAG_ATTRIBUTE_FILTER=off` "ignores attributes", but the API answers 400 to a body with `attributes`. Either fix the copy (zh/en/it, UI pipeline) or make the API ignore the field; owner decision. The contract-vs-SQL regex width part was not checked.
- **05.3 pyyaml**: add `pyyaml` to the eval dev extras so `check-workflows.py` runs after a plain `uv sync`. This needs a re-lock, which the brief forbids.
- **06 W-4 decompose cap**: the wire schema accepts 16 sub-questions and D-15 cuts them to 4. Lowering the wire cap to 4 would turn a 5-question answer into a transform error (degraded). Recommendation: correct the T-06-01 text in `06-SECURITY.md` rather than the code; owner decision.
- **05.3 security advisory, unsigned webhook**: with no secret set, `deliver.ts` posts the webhook unsigned, as D-26 allows. Refusing unsigned delivery, or warning in the Config UI, changes D-26; owner decision.
- **Config UI label**: `backend_build_failed` has no sentence in `scripts/config-ui/rag-panels/access-groups.js`, so it shows as a code. Add zh/en/it strings through the UI pipeline.
- **Docs**: AGENTS.md and README_RAG_PIPELINE.md could list migration 1024 (re-run it, or 0410, after a setup file) and the new access reason code. Not edited, per the brief.

## Operator actions
- Apply `supabase/migrations/1024_base_invoker_function_grants.sql` (or re-run 0410) on live databases. It is idempotent and only changes grants.
