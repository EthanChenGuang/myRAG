---
phase: 08-python-retrieval-service
reviewed: 2026-12-02T18:06:01Z
depth: standard
files_reviewed: 34
files_reviewed_list:
  - eval/config/phase8-stage1-comparison.json
  - eval/harness/fake-edge.mts
  - eval/harness/python-retrieval.mts
  - eval/harness/run-eval.mts
  - eval/harness/run-smoke.mts
  - eval/harness/sidecar-worker.mts
  - eval/src/rag_eval/phase_compare.py
  - eval/tests/test_phase_compare.py
  - rag-sidecar/src/rag_sidecar/retrieval/__init__.py
  - rag-sidecar/src/rag_sidecar/retrieval/args.py
  - rag-sidecar/src/rag_sidecar/retrieval/core.py
  - rag-sidecar/src/rag_sidecar/retrieval/eval_app.py
  - rag-sidecar/src/rag_sidecar/retrieval/fusion.py
  - rag-sidecar/src/rag_sidecar/retrieval/models.py
  - rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py
  - rag-sidecar/src/rag_sidecar/retrieval/stages.py
  - rag-sidecar/tests/test_ingest_boundary.py
  - rag-sidecar/tests/test_ingest_package_lazy.py
  - rag-sidecar/tests/test_retrieval_args.py
  - rag-sidecar/tests/test_retrieval_core.py
  - rag-sidecar/tests/test_retrieval_fusion.py
  - rag-sidecar/tests/test_retrieval_wire.py
  - src/lib/rag/deps.ts
  - src/lib/rag/v2/pipeline.ts
  - src/lib/rag/v2/python-core.ts
  - tests/eval-python-arm.test.ts
  - tests/fixture-edge.test.mts
  - tests/fixtures/python-parity/dedupe.json
  - tests/fixtures/python-parity/legs.json
  - tests/fixtures/python-parity/rpc-args.json
  - tests/fixtures/python-parity/rrf.json
  - tests/rag/v2/python-core-seam.test.ts
  - tests/rag/v2/python-parity-args.test.ts
  - tests/rag/v2/python-parity-fusion.test.ts
findings:
  critical: 0
  warning: 4
  info: 9
  total: 13
  necessity: 0
status: issues_found
---

# Phase 8: Code Review Report (stage 1, plans 08-01..08-05 + post-wave fix `0ba11f97`)

**Reviewed:** 2026-12-02T18:06:01Z
**Depth:** standard (with call-chain checks into `runSearchStages`, `createPgvectorBackend`, `runStage`, `runRetrieval`)
**Diff:** `git diff 358d870f..d34740b0 -- . ':!.planning'` (34 files)
**Status:** issues_found (0 BLOCKER, 4 WARNING, 9 INFO)

## Summary

Scope: the stage-1 hybrid arm (D-31). Python builds the RPC arguments, calls `hybrid_search_chunks`, splits the legs, runs RRF and dedupe. TS keeps embedding, refusal and context. The arm is reached through the eval-only `RagDeps.retrievalCore` seam.

**What was checked, in the requested priority order:**

1. **Seam absent equals today.**
   - `src/lib/rag/v2/pipeline.ts:476-479` builds the same object as before as a typed `searchInput`, then branches on `deps.retrievalCore && profile === 'eval'`. With the member absent, `runSearchStages(searchInput)` gets exactly the old argument.
   - `deps.ts` adds a type-only import (erased) and one optional member that is not in `defaults`. It is not read from env.
   - `setRagDepsForTests` has no caller under `src/` other than its own definition, so no request body, env variable or non-eval profile can install or reach the delegate.
   - The new static import of `v2/python-core.ts` from `v2/pipeline.ts` adds no new module to the load graph: every import of `python-core.ts` is already reached through `stages/search.ts` or the backend registry. Its top level defines constants only.
   - The `../pipeline` cycle it joins already exists (`stages/search.ts:29`), and `stageSpec` is only called inside functions.
   - No env variable, config key or settings classification was added.
2. **Tenant and access argument mirror.**
   - `build_hybrid_args` matches `buildRpcArgs` key for key: truthiness rules, `nullIfEmpty`, the spread order, and `accessRpcArgs` including the keys-without-keys refusal.
   - The 32 recorded vectors cover all three tenant forms and all three access modes.
   - I found no wire input that drops or widens a filter relative to what TS sends for the same `SearchStagesInput`.
   - One defence-in-depth check that TS performs before SQL is missing on the Python path (WR-01).
   - The TS-side request builder is never exercised for org or personal tenants or for keys/admin_all access (WR-04).
3. **Parity.**
   - Checked against the TS sources: `rrf` (list-id ordering, `weight <= 0` skip, tie-break), `dedupeAndCap`, `sliceCap`, `listsFromLegs`, `mapRow`/`splitLegs`, the stage record fields (`candidates_in`/`out`, counts, skip reason) and the `versions_ignored` detail join. They are equivalent on the success path.
   - The failure, timeout and abort paths are not equivalent (WR-03).
4. **Wire.**
   - The loopback guard runs on the raw URL and again on the normalised one. The normalised URL is rebuilt from the parsed hostname, so userinfo tricks cannot redirect it.
   - The secret compare is sha256 plus `hmac.compare_digest`, with a minimum length of 32 from the existing middleware.
   - Error bodies are fixed codes, and the PostgREST code is filtered by `^[A-Za-z0-9_]{1,32}$`. The 422 handler does not echo input.
   - No logging was added on either side.
   - Minor gaps: IN-06 (proxy env) and IN-08 (unbounded list sizes).
5. **Harness.**
   - Accounting fails closed: zero calls, a calls/traces mismatch, or a trace that searched without `python_runtime` all fail the run. The negative-control test proves it.
   - Normal and error exits close the worker (`runEval` closes in `finally`).
   - A killed or crashed harness leaves the worker running; I reproduced this (WR-02).
6. **Tests.**
   - No vacuous assertions found in the parity runners: exact comparison, bool≠number, recorder-only `expected`, and a two-way drift guard.
   - The coverage gap is the tenant/access dimension of the seam itself (WR-04).

**Tests run locally (fixtures only):**

| Command | Result |
|---------|--------|
| `npx vitest run tests/rag/v2/python-core-seam.test.ts tests/rag/v2/python-parity-args.test.ts tests/rag/v2/python-parity-fusion.test.ts` | 139 passed |
| `npx vitest run tests/eval-python-arm.test.ts` | 9 passed, no `eval_app` process left afterwards |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_{args,fusion,core,wire}.py tests/test_ingest_package_lazy.py tests/test_ingest_boundary.py` | 140 passed |
| `node scripts/ci/check-rag-boundary.mjs` | ok |
| `node scripts/ci/check-language-literals.mjs` | ok |

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The Python path skips the D-05 access-filter re-check that TS performs before any SQL

**Fix status:** fixed in `9f073d3c`. The seam runs `assertExternalAccess` (the same `sameAccessFilter(req.access, scopeAccessFilter(req.scope))` check) on every variant request before the delegate; a mismatch records a failed `search` stage and throws `StageError('search', 'failed')` around `RetrievalBackendError('hybrid_search_chunks', 'access_filter_mismatch')`, as `runStage` does on the TS path. Six mismatch cases assert the same error and stage records on both paths with zero delegate and zero RPC calls. The stage-2 retrieve token part (Python comparing itself) stays open.

**File:** `src/lib/rag/v2/python-core.ts:385`, `src/lib/rag/v2/python-core.ts:414-416` (compare `src/lib/rag/backend/pgvector.ts:448-456`)

**Issue:** On the TS path, `createPgvectorBackend(...).search` runs two checks before any SQL:
- `assertTenantScope(req.scope)`
- the D-05 guard `if (!req.access || !sameAccessFilter(req.access, scopeAccessFilter(req.scope))) throw new RetrievalBackendError('hybrid_search_chunks', 'access_filter_mismatch')`. In the code's own words: "the request's filter must be the one its scope resolves to; a mismatch never reaches SQL".

`runPythonRetrievalCore` takes `ctx.access ?? scopeAccessFilter(scope)` and serialises it straight into `request.access`. Nothing compares it with the scope's own filter. The Python side cannot compare either: it trusts `access.mode` as sent, and it does not check that `tenant_key` and `access` belong together.

Today `ctx.access` comes only from `runRetrieval` (`src/lib/rag/pipeline.ts:903`), which computed it from the same frozen scope a moment earlier, so no current input widens the filter. That is why this is a WARNING and not a BLOCKER. But this is the exact defence-in-depth layer the project keeps for tenant isolation, and the seam is the code that stages 2 to 4 grow into the production path.

Failure scenario: a future caller passes an `accessFilter` that differs from the scope's own filter (a stale filter, a different identity, or `RAG_DOC_ACCESS_GROUPS` read differently between the two calls). TS fails closed with `access_filter_mismatch`. Python sends `mode: 'off'` or `admin_all` to SQL and returns restricted chunks.

**Fix:** Mirror the guard in the seam before anything is sent, and keep it when the code moves to `/v1/retrieve`:
```ts
// python-core.ts, in runPythonRetrievalCore before building the request
const own = scopeAccessFilter(scope);
if (!sameAccessFilter(access, own)) throw new RetrievalBackendError('hybrid_search_chunks', 'access_filter_mismatch');
```
Add a seam test that passes a mismatching `access` and asserts the rejection with zero delegate calls. For stage 2, the retrieve token (D-11) should carry the access keys and setHash so Python can make the same comparison itself.

### WR-02: A killed or crashed harness leaves the Python worker running (verified)

**Fix status:** fixed in `5bc53aa5`. `startPythonRetrievalWorker` registers `exit`, `SIGINT`, `SIGTERM` and `SIGHUP` guards that kill the worker's process group (re-raising the signal when nothing else handles it) and removes them on close. Parent-death guard: the worker is launched as `uvicorn rag_sidecar.retrieval.eval_app:create_parent_watched_eval_app --factory` with stdin as a pipe the harness never writes; its end (exit, crash, SIGKILL) makes the worker exit. No new package or env variable. Tests: a stand-in harness (`tests/helpers/python-worker-parent.mts`) ended by `process.exit`, SIGINT, SIGTERM and SIGKILL leaves no `eval_app` process within 15 s (all four failed before the fix); pytest covers the stdin watch.

**File:** `eval/harness/python-retrieval.mts:134-150`, `eval/harness/python-retrieval.mts:170-173`

**Issue:** The worker is spawned with `detached: true`, so it gets its own process group, and nothing registers an `exit`, `SIGINT` or `SIGTERM` handler. `grep SIGINT|SIGTERM|process.on('exit') eval/harness/*.mts` finds nothing. `close()` only runs on the orderly paths (`runEval`'s `finally`, `prepareInProcessEval`'s error path).
- Ctrl-C in a terminal signals only the foreground process group, so it never reaches the worker.
- A crash or `process.exit` skips `close()`.

I reproduced it with a script that calls `startPythonRetrievalWorker({ edgeUrl: 'http://127.0.0.1:9', ... })` and then `process.exit(1)`. Both `uv run ... uvicorn rag_sidecar.retrieval.eval_app:app --port 43429` and its `python3` child were still alive afterwards, re-parented to PID 1. I cleaned them up by hand.

Each aborted run therefore leaks a long-lived server bound to a loopback port. Its env holds the per-run secret and the fixture service key. Repeated local or CI runs pile them up.

The existing `spawnSidecarModule` uses the same pattern, but it runs short one-shot modules with a timeout. This worker is a server with no end of its own.

**Fix:** Register cleanup when the worker starts and remove it in `close()`:
```ts
const onExit = () => { if (!exited) killTree(child); };
process.once('exit', onExit);
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => { onExit(); process.exit(130); });
// in close(): process.off('exit', onExit) ...
```
Also give the child a parent-death guard: an idle or parent-PID watchdog in `eval_app` (exit when `os.getppid()` changes), or stdin set to `'pipe'` with the child exiting on stdin EOF. That also covers SIGKILL of the harness.

### WR-03: The seam's failure, timeout and abort paths do not reproduce TS stage semantics; parity is proven for the success path only

**Fix status:** resolved by plan 08-25 for production (Task 1, `b2839c374` in `08-25-SUMMARY.md`): the hop is bounded below the search timeout, a failure leaves one `python_runtime` record with its reason, and TS v2 serves the request. The eval arm still fails the request on a delegate error, by design (08-01, 08-04).

**File:** `src/lib/rag/v2/python-core.ts:435-437`, `eval/harness/python-retrieval.mts:194-205`, `rag-sidecar/src/rag_sidecar/retrieval/eval_app.py:31-66`

**Issue:** When `runSearchStages` fails, it records a `search` (or `fuse`) stage with status `error`, `timeout` or `aborted` and throws `StageError`. The pipeline turns that into a result with `status: 'error'` and a trace (strict mode: "knowledge base temporarily unavailable").

On the Python arm, the same failures look different:
- Every Python stage failure, RPC error or transport failure becomes a non-200 reply. The delegate throws `PythonRetrievalWorkerError`, which is not a `StageError`.
- No stage record is written, and no `python_runtime` failure record either.
- The request rejects, and the eval route answers 500, as the 08-04 summary notes.

Concrete divergences:
- **Request abort.** TS records `search: aborted`. Python rejects with a raw `AbortError` from `fetch`, and the Python task keeps running because Starlette does not cancel the handler on disconnect.
- **Stage timeout.** Python enforces it inside the worker. The TS side bounds the whole hop only by the fixed `requestTimeoutMs` of 120 000 ms, whatever `timeouts_ms.search` says. A worker stalled before `run_core` (body parse, first-use client build) therefore holds the item for up to 120 s instead of the stage's 15 s.
- **D-35 not yet implemented.** The `python_runtime` failure marker is missing. As written, a Python failure would bring down the request, not degrade it.

None of this affects the stage-1 gate, which compares success paths only. But the equality evidence says nothing about failure handling, and stage 4 inherits code that never produces the TS failure vocabulary.

**Fix:**
- In `runPythonRetrievalCore`, wrap the delegate call in `AbortSignal.any([signal, AbortSignal.timeout(sum of timeouts_ms + margin)])`.
- On a worker error, record the failed stage the reply names, or a `search` `error`/`timeout`/`aborted` record from the TS signal state, and throw `StageError('search', reason, cause)`, so that the pipeline's status derivation matches TS.
- Add seam tests asserting that a delegate failure yields the same `RetrievalResult.status` and `stage_status` as an injected `runSearchStages` failure.
- Record D-35's `python_runtime` failure marker at the same point when stage 4 adds the fallback.

### WR-04: No test drives the seam with an org or personal tenant or with keys/admin_all access

**Fix status:** fixed in `5b75b5b4` (tests only; the seam already sent the right fields). Seam tests run personal, org and single scopes with access off, keys and admin_all: the delegate request carries the tenant key and access TS sends, and the real Python core behind a recording loopback edge sends `hybrid_search_chunks` the same argument bodies (key order included) with equal stage records, fused hits and dedupe counts. A mutated access mapping fails six of the eight cases. The arm adds a D-06 same-calls case in multi-tenant mode with `RAG_DOC_ACCESS_GROUPS=on` (personal tenant; the fixture user administers its tenant, so the arm reaches admin_all; keys is covered at the seam).

**File:** `src/lib/rag/v2/python-core.ts:414-416`; tests: `tests/rag/v2/python-core-seam.test.ts:48` (`mintScope('single', null, null)` only), `tests/eval-python-arm.test.ts:161,283,300,315` (`deploymentMode: 'single-tenant'` only)

**Issue:** The highest-risk lines of the seam are the ones that turn the TS scope into wire tenant and access fields:
- `tenant_key: scopeKey(scope)`
- `access: access.mode === 'keys' ? { mode: 'keys', keys: [...access.keys] } : { mode: access.mode, keys: [] }`

They only ever run with `s:default` and `mode: 'off'`.

The 32 `rpc-args.json` vectors do cover `u:`/`o:` tenants and `keys`/`admin_all`, but they start from the Python wire form (`input.tenant`, `input.access`). They therefore test `build_hybrid_args`, not the TS code that produces that wire form. The Pydantic `TENANT_KEY_PATTERN` (`models.py:11`) is never exercised through a real seam request either.

The D-06 same-calls proof (`firstCallDifference`) would catch a wrong `p_tenant_key` or a dropped `p_access_keys` immediately, but it never runs with access on.

Failure scenario: a later edit to the access mapping fails no test, as long as single-tenant access-off traces stay equal. Two examples:
- falling back to `{ mode: 'off' }` for an unexpected mode;
- dropping `[...access.keys]` for a sorted copy that differs from TS order.

**Fix:**
- Add seam tests that mint `personal` and `org` scopes with `withAccess(scope, mintAccessScope('keys', [...]))` and `mintAccessScope('admin_all', [])`, run `retrieve('eval')` with the fake delegate, and assert that `delegateCalls[0]` has the exact `tenant_key` and `access` the TS backend path would send.
- Better: assert that `build_hybrid_args`'s expected body (taken from `rpc-args.json`) equals the TS `hybrid_search_chunks` arguments for the same scope.
- Add one `tests/eval-python-arm.test.ts` D-06 case in multi-tenant mode with `RAG_DOC_ACCESS_GROUPS=on` (the fixture already has access-group canaries).

## Info

### IN-01: `checkReply` validates only part of the reply before casting

**File:** `src/lib/rag/v2/python-core.ts:324-352`

**Issue:** `stage.status` is only checked to be a string. `reason`, `candidates_in`/`candidates_out`, `counts` value types, `rank` integrality, `dense_modes.length === variants.length` and `fused_hits.length <= rerank_input_cap` are not checked; the whole reply is then cast with `as unknown as RetrievalCoreReply`. An unknown status string (for example `"OK"`) would be recorded on the trace, and `deriveStatus` treats any status it does not know as success.

**Fix:** Plan 08-08's generated Zod schema closes this. Until then, check `status` against the `StageRunStatus` set and `reason` against the failure-reason set.

### IN-02: `rpc_calls` is computed, not measured

**File:** `rag-sidecar/src/rag_sidecar/retrieval/core.py:112`

**Issue:** `rpc_calls=len(variants)` reports what should have happened. `RetrievalRpcClient.calls` already counts what did. The `python_runtime.counts.rpc_calls` on the trace is therefore a claim, not evidence. It is ignored by `equal_retrieval` anyway.

**Fix:** Report the delta of `client.calls` across `run_core`, or drop the field.

### IN-03: `dense_modes` and `scan.forced` cross the wire and no consumer reads them

**File:** `src/lib/rag/v2/python-core.ts:104,342`, `rag-sidecar/src/rag_sidecar/retrieval/models.py:55,215`

**Issue:** `dense_modes` is only checked for being an array. `scan.forced` is accepted by `DenseScan` and ignored by `build_hybrid_args`, as TS ignores it in `buildRpcArgs`. This is harmless, but it adds wire surface that the generated schema will have to carry.

**Fix:** Either drop both until a consumer exists, or document them in the 08-08 contract as reserved.

### IN-04: Concurrent variant searches use `asyncio.gather`, not a TaskGroup

**File:** `rag-sidecar/src/rag_sidecar/retrieval/core.py:56`

**Issue:** When one variant's RPC raises, `gather` does not cancel its siblings. Their httpx requests keep running after the stage has already failed and the 502 has been sent. D-04 names TaskGroup. This is latent in stage 1, which has one variant only.

**Fix:** Use `async with asyncio.TaskGroup() as tg:` and collect the results in index order.

### IN-05: The Python row model is stricter than `mapRow`, and one content edge case escapes the fixed error bodies

**File:** `rag-sidecar/src/rag_sidecar/retrieval/models.py:129-155`, `rag-sidecar/src/rag_sidecar/retrieval/eval_app.py:116`

**Issue:** The following rows make Python fail the search stage with `stage_failed` or `rpc_failed`, while TS passes them through:
- `content: str` is required (a null content);
- `metadata: dict | None`, `section_path: list[str] | None` reject a non-dict metadata or a `section_path` holding a null;
- `chunk_id: str` is strict str (a numeric chunk id).

Separately, a string with a lone surrogate (valid JSON `"\ud800"`) makes Starlette's `JSONResponse` raise `UnicodeEncodeError` on UTF-8 encoding. That is an unmapped 500, outside the fixed-code bodies. Everything here fails closed and the run would stop, so no false equality can result.

**Fix:** Note it in the 08-08 contract work. Either loosen `HybridRow` to mapRow's tolerance, or keep it strict and document that as intended. Add an exception handler for `UnicodeEncodeError` that answers a fixed code.

### IN-06: The RPC client honours proxy environment variables

**File:** `rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py:83`

**Issue:** `httpx.AsyncClient(timeout=timeout)` keeps `trust_env=True`. I verified that with `HTTP_PROXY` set, the `http://` mount, which serves `http://127.0.0.1:...`, is an `AsyncHTTPProxy`. If `eval_app` is ever started outside the harness with proxy variables in its environment, the loopback PostgREST call goes through the proxy in plaintext, `apikey`/`Authorization` service-key headers included. The harness is safe because `buildChildEnv` copies only an allow-list (`sidecar-worker.mts:54-61`).

**Fix:** Use `httpx.AsyncClient(timeout=timeout, trust_env=False)`. A loopback-only client never needs a proxy. Revisit for stage 4.

### IN-07: The `runSearchStages` drift guard is textual and narrow

**File:** `tests/rag/v2/python-core-seam.test.ts:488-563`

**Issue:** The guard catches new `config.*` reads and new `spec('...')` stage names in `runSearchStages`. It does not catch a new branch keyed on another source: `getRagDeps()`, a module-level param such as `terminologyParams()`, `input.*`, or a new helper call that records a stage through `collector.record` directly (as the ICU and delegate-error paths already do). Such a branch would run on TS and silently not on Python. Only the full-set equality run would reveal it, and only if the fixtures trigger it.

**Fix:** Extend the guard to fail on new `collector.record(` names and on reads of `ctx.input.` members not classified in `SEARCH_INPUT_DISPOSITION`. Accept that it stays a tripwire, with the equality run as the gate.

### IN-08: No size bound on several list and string fields of the core request

**File:** `rag-sidecar/src/rag_sidecar/retrieval/models.py:85-97,115,117`

**Issue:** `sources`, `document_ids`, `doc_types`, `languages`, `scopes`, `identifiers_norm`, `lexical_languages`, the entries of `chunking_profile_override` and every string field are unbounded. Only `variants`, the vector, the tokens, the limits and the timeouts are bounded. Starlette also reads the whole body before validation. Exposure is limited because requests are authenticated and the server is bound to loopback.

**Fix:** Add `max_length` bounds in line with the TS limits, for example the 100-id caps used elsewhere, before the stage-2 contract freezes them.

### IN-09: Worker start and stop details

**File:** `eval/harness/python-retrieval.mts:91-101,175-191`; `eval/harness/sidecar-worker.mts:63`; `eval/harness/run-eval.mts:823-826`

**Issue:**
- (a) `freePort()` closes its probe socket before uvicorn binds the port. `/health` is unauthenticated and carries no worker identity, so another local process that grabs the port and answers 200 would be taken for the worker and would receive the per-run secret and the request bodies.
- (b) `resolvePythonLaunch()` calls `spawnSync('sh', ...)`, which blocks the event loop briefly before the worker exists. This is not a deadlock, but it contradicts the letter of "only async spawn and fetch".
- (c) `session.close()` awaits `externalBackends?.close()` before `pythonWorker?.close()`. If the first throws, the worker is never closed (adds to WR-02).

**Fix:**
- (a) Have `/health` return a nonce passed in through the env, and check it.
- (b) Resolve `uv` asynchronously (`execFile`) or cache the result.
- (c) Run the closers in a `try`/`finally` chain, or with `Promise.allSettled`.

## Fix status

| Finding | Status | Commit |
|---------|--------|--------|
| WR-01 | fixed | `9f073d3c` |
| WR-02 | fixed | `5bc53aa5` |
| WR-03 | resolved by plan 08-25 (production path) | `b2839c374` |
| WR-04 | fixed (tests only) | `5b75b5b4` |
| IN-01 to IN-09 | open | - |

---

_Reviewed: 2026-12-02T18:06:01Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
