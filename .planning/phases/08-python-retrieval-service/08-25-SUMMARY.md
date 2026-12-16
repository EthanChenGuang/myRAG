---
phase: 08-python-retrieval-service
plan: 25
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, production-hand-off, d-02, d-23, d-35]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-19 decisions (context-in-ts, stage-record-only), 08-21/08-22/08-22c search and rank on the seam, 08-24 capability declaration"
provides:
  - "runPythonRuntime in src/lib/rag/v2/python-core.ts: capability check, token, POST /v1/retrieve, fallback to TS v2"
  - "runV2PipelineBody calls it when retrievalRuntimeFor(config, profile) is python (chat and embed only)"
  - "python_runtime stage record: ok; skipped with detail <reason>; disabled with detail runtime_unsupported:<code>"
  - "statusRecords leaves out python_runtime (D-35)"
  - "client: 409 -> capability_mismatch; a reply that resolves after the hop deadline -> timeout (the runStage rule)"
  - "[Python Runtime] log line per fallback (trace id, profile, reason code)"
affects: [08-26, 08-27, 08-28, 08-29]

key-files:
  created:
    - tests/rag/v2/python-runtime-handoff.test.ts
    - tests/rag/helpers/python-runtime-stub.ts
    - tests/rag/canary/python-runtime-routes.test.ts
    - tests/rag-e2e/defaults-equal-phase8.test.mts
    - tests/rag-e2e/defaults-equal-phase8.reference.json
  modified:
    - src/lib/rag/v2/python-core.ts
    - src/lib/rag/v2/python-runtime-client.ts
    - src/lib/rag/v2/pipeline.ts
    - src/lib/rag/v2/result.ts
    - src/lib/rag/pipeline.ts
    - eval/harness/python-retrieval.mts

completed: 2026-12-07
---

# 08-25 Summary: production hand-off to the Python runtime

Run inline on Opus (quota-save mode, no sub-agents; Fable at limit). The plan was an outlined plan; it was detailed during execution, as recorded below. The precondition held: `08-19-SUMMARY.md` records `context-in-ts` and `stage-record-only`. 08-22c was merged (the owner's line names `rerank-client-module`), so the hand-off carries the rerank call action and `rank.unserved`.

Commits on `exec/08-25` from `1bf0f357` (exec/08-24 on main 789f50a2):
- `b2839c374` Task 1: the hand-off and the fallback.
- `a1836686f` Task 2: the marker stays out of the status; route canaries.
- `8b41d973a` Task 3: defaults equal the pre-Phase-8 behaviour.
- `958f9b019` Task 1 addition: the `stage_overrides` refusal on the production path.

## How it works
- **Where:** `runV2PipelineBody` computes `pythonRuntime = !pythonCore && retrievalRuntimeFor(config, profile) === 'python'`. The eval-only `retrievalCore` branch is unchanged. With `ts` (the default) the new code is not reached: no rank plan, no capability check, no token.
- **`runPythonRuntime({ search, rank, env, fetch })`:**
  1. `pythonRuntimeSupports({ search, rank })`. Unsupported: one `python_runtime` record, status `disabled`, reason `disabled`, detail `runtime_unsupported:<code>`; returns null and TS serves. Not degraded, not an error.
  2. Supported: `runPythonRetrievalCore` (the 08-21/08-22 seam) with a delegate that calls `callPythonRetrieve` (token minted from the request scope, profile `chat` or `embed`, capability version header). Its records go to a buffered collector (`bufferedCollector`, now exported from `src/lib/rag/pipeline.ts`).
  3. Success: the buffer is committed (Python's stage records plus `python_runtime` ok). The context stage runs on Python's hits; when Python served rank, `runRankStages` takes `pythonRank`; when the call was `unserved`, TS reranks Python's hits.
  4. Any failure: the buffer is dropped, one `python_runtime` record with status `skipped` and detail `<reason>` is kept, one `[Python Runtime]` warn line (trace id, profile, reason), and `runSearchStages` runs with the query-stage outputs already computed.
- **Reason codes** (in `detail`; the `reason` field's type admits only the stage failure words): `timeout`, `http_<status>`, `capability_mismatch`, `invalid_reply`, `not_configured`, `aborted`, `unreachable`, `token_too_long`, `invalid_request`, `failed` (anything else, e.g. an access assertion).
- **Hop timeout:** `pythonRuntimeHopTimeoutMs(search) = max(1, floor(0.8 × search stage timeout))` of the profile (chat and embed: 12 000 ms of 15 000 ms by default).
- **Deadline boundary:** the client now calls `signal.throwIfAborted()` after the reply is read, so a reply that resolves once the deadline fired is `timeout`, as `runStage` treats its own deadline.
- **Secrets:** the boundary check allows the token-secret variable name only in the client module, so the client gained `pythonRetrieveSettings(env)`; `python-core.ts` never names it.
- **Status (D-35):** `statusRecords` filters `python_runtime` beside `semantic_cache` and `scope_gate`.

## Carry-ins from 08-24
- **409 → `capability_mismatch`:** done in the client.
- **`runtime_unsupported` record:** done (status `disabled`, detail `runtime_unsupported:<code>`).
- **`stage_overrides` re-check:** no production caller sets `stageOverrides`; only `src/app/api/internal/rag/run/route.ts` (the eval route) does. A chat or embed request carrying a non-rank retrieval override is refused as `runtime_unsupported:stage_overrides` and served by TS (pinned by a test). The 08-22c allowance (only `reranker`, `rerankModel`, `rerankTier`) therefore needs no production narrowing. `stage_overrides` stays declared unsupported in the capability file.

## Tests
- `tests/rag/v2/python-runtime-handoff.test.ts` (20): chat and embed served by a stub sidecar (`python_runtime` ok, no TS search, same visible result as TS-only); stub 500, 409, invalid body, empty body and hang each fall back with the matching reason, one search record, result and stage shape equal to TS-only, one `[Python Runtime]` line without query text; unserved rerank → TS rank stages; empty hit list; unsupported (`exact_id_lookup`) → disabled record; `stage_overrides`; voice and eval no call, no record, no token; media not admitted; unset and `ts` no call, no record, no token; hop below search timeout; deadline before and after; 409 and other statuses.
- `tests/rag/canary/python-runtime-routes.test.ts` (7): the chat, embed and voice-rag routes on the two-tenant multi-tenant fixture under v2, with the **real Python worker** as the sidecar (new optional `secrets` option of `startPythonRetrievalWorker`) and a fetch spy that verifies every token:
  - chat and embed with a healthy sidecar: the model's system prompt equals the TS-only run.
  - embed: the token's `tk` is the embed tenant from `RAG_EMBED_TENANT`, `pf` is `embed`; a body `tenantKey` naming another tenant changes nothing.
  - two tenants: each chat token names its own tenant; body fields naming the other tenant change nothing; the payload carries no tenant field.
  - strict, web search off, no answer, Python failing: "Information Not Available", trace `empty`, marker `skipped http_500`.
  - an answerable question after a fallback: same prompt as TS-only and trace status `ok`. This one fails without the `statusRecords` exclusion (checked); the strict case alone passes without it, because the similarity floor forces `empty`.
  - Python and the TS search both failing: the "temporarily unavailable" message, as today.
  - voice-rag with the switch effective: no sidecar call, no `python_runtime` record.
- `tests/rag-e2e/defaults-equal-phase8.test.mts` (both modes, child processes): unset and `ts` for chat and embed (an answered and a refused question): no request to the sidecar URL (configured), no `python_runtime` key in `stage_status`, `stage_latency` or the retrieval log row (`ids` mode), and results plus every stage record equal to `defaults-equal-phase8.reference.json`. The reference was recorded on `1bf0f357`, the commit before this plan, in a separate worktree, twice, byte-identical.

## Gates
| Gate | Result |
|---|---|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | clean |
| check-rag-boundary | ok (3415 files) |
| check-zod-isolation | exit 0 |
| check-config | ok (304) |
| check-settings-classification | ok (252) |
| check-language-literals | ok |
| vitest: hand-off (20), canaries (7), chat-status, python-core-seam (259, real worker), python-core-rank, python-capabilities, python-runtime-client, python-parity-{rank,fusion,bm25,args}, eval-python-arm, scope/stage, translate-slot, config-hash-layer2, eval-tuning-overrides, params-hash | all passed |
| `node --import tsx --test tests/rag-e2e/defaults-equal-phase8.test.mts` | pass 2, fail 0 |
| `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate` | PASS; `paired.all_zero == true` |
| `npm run test-rag -- --fixture-mode ingest --out eval/out/smoke-ingest` | PASS; `paired.all_zero == true` |
| `src/app/api/chat/route.ts` blob | `689bfe1c5698986f824b33ce4b8c9981e622ac3b` at base `789f50a2` and at HEAD: unchanged |
| eslint on new files | no errors (4 base-rule warnings on parameter names in function-type annotations); the 3 errors in touched src files are on lines this plan did not change |
| pytest | not run: no sidecar module changed |

Pre-existing, not caused by this plan: `tests/eval-python-transforms.test.ts` fails 6 tests on `1bf0f357` too (same 6, checked in a worktree): a Python transform worker failure and a completeness field mismatch.

## Deviations
1. **`eval/harness/python-retrieval.mts`** (not in `files_modified`): an optional `secrets` argument so the route canaries can run the production env against the real worker. Default behaviour unchanged.
2. **`src/lib/rag/pipeline.ts`** (not in `files_modified`): `bufferedCollector` is exported; no other change.
3. **`src/lib/rag/v2/stages/rank.ts` unchanged**: `runRankStages` already takes `pythonRank` and reranks when it is absent (08-22, 08-22c), so nothing had to be passed.
4. **Log line through `console.warn`, not the shared logger**: the shared logger folds repeats of one message (two per 30 s), which would hide fallbacks; the plan asks for one line per fallback.
5. **`python_runtime` reason in `detail`**: `StageEntry.reason` admits only `failed | timeout | aborted | disabled`.
6. **`runPythonRuntime` imports `python-capabilities` dynamically**: that module spreads `PYTHON_CORE_UNSUPPORTED_CODES` at load, so a static import would be a load-order cycle.
7. **No separate RED commits** (quota-save mode). RED was checked where it matters: the post-deadline test fails without the client change, and the answerable-after-fallback canary fails without the `statusRecords` exclusion.
8. **Environment**: `uv` needs `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt UV_SYSTEM_CERTS=1`; the sidecar venv was synced once before the seam run (parallel first-time syncs failed on downloads).

## Deferred / owner items
- None owner-only. 0 USD spent: stubs, the local worker and fixtures only. No deployment, no production variable, no SQL.
- 08-26 (CI): add `tests/rag/v2/python-runtime-handoff.test.ts`, `tests/rag/canary/python-runtime-routes.test.ts` (needs the sidecar venv) and `tests/rag-e2e/defaults-equal-phase8.test.mts` to the jobs.
- 08-28: the `python_runtime` vocabulary above (`skipped` reasons, `disabled` detail, `rank_python` / `rank_ts_<code>` counts) is what the latency report reads.
