---
phase: 08-python-retrieval-service
plan: 20
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, tracer, retrieve-endpoint, signed-token, tenant-isolation, tdd]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-16 stage-3 gate; 08-18 host choice (D-22 Lambda eu-west-1); 08-19 D-24 context-in-ts, D-35 stage-record-only, D-34 retrieve-only; 08-07..08-11 the signed retrieve token and contracts"
provides:
  - "POST /v1/retrieve (build_retrieve_router) in the production sidecar app, behind SharedSecretMiddleware and the signed token"
  - "SidecarSettings.retrieve_token_secret (RAG_RETRIEVE_TOKEN_SECRET, 32+ UTF-16 units, shorter reads as unset)"
  - "RetrievalRpcClient(..., allow_remote=False): the opt-in is reserved to retrieval/router.py"
  - "callPythonRetrieve in src/lib/rag/v2/python-runtime-client.ts (the only TS caller of /v1/retrieve and the only minter importer)"
  - "harness arm --python-retrieval on the real contract (token + /v1/retrieve on the production app, per-run secrets)"
affects: [08-21, 08-22, 08-23, 08-24, 08-25, 08-26, 08-27, 08-29]

tech-stack:
  added: []
  patterns:
    - "route handler validates the envelope, verifies the token on the exact payload string, then parses the payload; tenant and access from claims only"
    - "one shared RPC client per app instance (RetrieveRpcClients), built lazily, closed in the lifespan"
    - "TS client never throws: { ok: true, result } | { ok: false, reason }"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/router.py
    - rag-sidecar/tests/test_retrieve_route.py
    - src/lib/rag/v2/python-runtime-client.ts
    - tests/rag/v2/python-runtime-client.test.ts
  modified:
    - rag-sidecar/src/rag_sidecar/main.py
    - rag-sidecar/src/rag_sidecar/settings.py
    - rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py
    - rag-sidecar/src/rag_sidecar/retrieval/eval_app.py
    - rag-sidecar/tests/test_retrieval_boundary.py
    - rag-sidecar/tests/test_retrieval_core.py
    - rag-sidecar/tests/test_retrieval_wire.py
    - rag-sidecar/tests/test_retrieve_contracts.py
    - src/lib/rag/v2/python-core.ts
    - eval/harness/python-retrieval.mts
    - tests/eval-python-arm.test.ts
    - tests/helpers/python-worker-parent.mts
    - tests/rag/v2/python-core-seam.test.ts

key-decisions:
  - "The eval worker is the production app (rag_sidecar.main.create_app) plus the stage-3 transform routes, launched through the parent-watched eval factory; the stage-1 retrieve-core route with its plain tenant key is removed"
  - "The seam's delegate receives the search payload and the request's TenantScope; the token, not a payload field, carries tenant and access"
  - "The eval profile mints the token with profile claim chat (the claim admits chat and embed only)"
  - "Shared negative vectors whose token or payload break the RetrieveRequest bounds (5 of them) are refused with 422 invalid_request before the verifier, per the handler order; every other vector gets its own reason"
  - "Token secret length is counted in UTF-16 code units on the sidecar, as both verifiers count it"

requirements-completed: []

duration: 32min
completed: 2026-12-06

commits: 4
plan_head_before: a4baa8895d83893b401b2872c147ed992b5c7de1
plan_head_after: 7a31026c148424a5d2fa0f82f16030c60e065dd7

actuals:
  tokens: 21425
  tasks: 2
  commits: 4
---

# Phase 8 Plan 20: Stage-4 tracer through the signed token and POST /v1/retrieve — Summary

**`POST /v1/retrieve` in the production sidecar app verifies the HMAC tenant token on the exact payload string before parsing it and takes `p_tenant_key` and the access arguments only from the claims; `callPythonRetrieve` mints that token from the request's `TenantScope`, and the `--python-retrieval` arm now runs through it with 571/571 items equal to TS.**

Commit count note: `git rev-list --count` from the ledger measures 4. Three commits are this plan's (`7a75702a`, `206de2a3`, `6351e39f`); `7a31026c` (`docs(08-23): detail the outlined plan`) was committed on this branch by a concurrent planning session while this plan ran. This SUMMARY commit is not counted.

## Preconditions

- `08-19-SUMMARY.md` records `context-in-ts`, `stage-record-only` and `retrieve-only`, and says the plans from 08-20 on need no re-plan. `08-18-SUMMARY.md` records the host choice (Lambda eu-west-1). Both are met.
- The outline's "detail pass" item was handled during execution. The eval-app cases of `test_retrieval_core.py` (plan 08-01), the worker cases of `test_retrieval_wire.py` (plan 08-03) and the three eval-worker cases of `test_retrieve_contracts.py` (plan 08-08) were moved to the new route, together with the `rpc_client` parameter of `create_eval_app`. Only the stage-1 compatibility case changed meaning: a payload without `request_id` is now 422.

## Tasks

| Task | Name | Commit | Type |
|---|---|---|---|
| 1 | One fixture item through token and `/v1/retrieve` (tracer) | `7a75702a` | feat |
| 2 | Route security tests and the two-tenant canary (RED) | `206de2a3` | test |
| 2 | Close the gaps (GREEN) | `6351e39f` | feat |

### Task 1 (tracer)

- `router.py`: `build_retrieve_router(settings, client_factory, *, clock=time.time)` adds `POST /retrieve`, mounted under `/v1` by `main.create_app`. The handler order is:
  1. Token secret configured, else 503 `secret_not_configured`.
  2. Body at most `MAX_BODY_BYTES`, else 413 `request_too_large`.
  3. `RetrieveRequest`, else 422 `invalid_request`.
  4. `verify_retrieve_token`, else 401 with the reason (503 for an unusable secret).
  5. `RetrieveSearchPayload`, else 422 `invalid_payload`.
  6. `CoreRequest` built with `tenant_key = claims.tk` and access from `claims.am` / `claims.ak`.
  7. The shared client, else 503 `rpc_not_configured`.
  8. `run_core`, then `RetrieveResult`.

  Failure bodies are code-only:
  - unsupported argument: 422;
  - stage failure: 500 `{error, stage, reason}`;
  - PostgREST error: 502 `{error, code, status}`;
  - transport failure: 504.

  The route parses the body itself, so FastAPI's default 422 can never echo the token or the payload.
- `RetrieveRpcClients`: one client per app instance, built on the first verified request from `supabase_url` and `service_role_key` with `allow_remote=True`, and closed in the app lifespan.
- `rpc_client.py`: the constructor takes `allow_remote: bool = False`. With it, only `assert_supabase_api_url` applies (https `*.supabase.co` or loopback). Without it, the loopback-only guard is unchanged.
- `settings.py`: `retrieve_token_secret` (`RAG_RETRIEVE_TOKEN_SECRET`) and `retrieve_token_secret_configured`.
- `eval_app.py`: `create_eval_app(settings, *, query_llm)` returns `rag_sidecar.main.create_app(settings)` plus the stage-3 `/v1/eval/query/*` routes and their non-echo 422 handler. The retrieve-core route, `CoreRequest` handling and the `rpc_client` parameter are gone, and so is the module-level `app` (nothing used it).
- `python-runtime-client.ts`: `callPythonRetrieve({ scope, profile, payload, baseUrl, sidecarSecret, tokenSecret, signal, timeoutMs, fetch })` serialises the payload once, mints the token for that string, posts `{contract_version, token, payload}` with an `AbortSignal.any` hop deadline, and validates the reply with `RetrieveResultSchema` plus the echoed `request_id`. It reads no env and logs nothing.
- `python-core.ts`: `RetrievalCoreRequest` is now the search payload only, and the delegate receives `{ signal, scope }`.
- `python-retrieval.mts`: the worker gets a per-run `RAG_SIDECAR_SECRET` and token secret (random 32 bytes, hex). The delegate calls `callPythonRetrieve` with the request's scope and profile `chat`. The client is imported when the worker starts, after the session's env is applied.
- `eval-python-arm.test.ts`: the tracer test now also checks that the Python run posts exactly once to `${worker.url}/v1/retrieve`, with keys `contract_version`, `payload` and `token`, and with no tenant, access, profile or user field in the payload.

### Task 2 (TDD)

- RED (`206de2a3`), evidence `RED_EVIDENCE_OK` for both targets (JUnit XML from pytest):
  - `test_settings_count_the_token_secret_in_utf16_units_as_both_verifiers_do`: `assert False is True`. The setting counted code points, so the shared valid vector `secret_non_bmp_32_units_31_code_points` got 503 at the route while both verifiers accept it.
  - `test_the_remote_opt_in_outside_the_router_is_reported[...-main.py]` and the 17 other planted cases: `assert 0 == 1`. The scan had no `allow_remote` rule.
  - Semantic assessment: both targets ran and failed on the planned assertion, with no collection or import fault.
  - Expected green (they characterise the Task 1 code and were written as acceptance tests): every other behaviour line, and the 23 TS client tests.
- GREEN (`6351e39f`):
  - `retrieve_token_secret_configured` counts UTF-16 code units.
  - The boundary scan reports `allow_remote=True` (keyword or dict key) outside `retrieval/router.py`.
  - `ALLOW_REMOTE_MODULES` is in the allow-list test.
- Behaviour lines, each a passing test:
  - **Sidecar authentication:** no secret header gives 401; a wrong secret gives 401; a sidecar secret that is unset or 31 characters gives 503.
  - **Token secret:** unset, empty, 31 characters, or 15 non-BMP characters plus one gives 503 `secret_not_configured`, and no RPC is made.
  - **Shared vectors:** each of the 88 negative vectors gets its reason (401 or 503), except the 5 refused by the envelope bounds (422). Each of the 21 valid vectors passes verification and ends at `invalid_payload`. A valid token with another payload string, or with the same payload reformatted, gets 401 `payload_mismatch`.
  - **Forbidden fields:** `tenant_key`, `access`, `access_keys`, `profile` or `user_id` in the body gives 422 `invalid_request`. The same fields in the signed payload give 422 `invalid_payload`, and nothing is sent.
  - **Profile claim:** `pf` of voice, media, legacy, eval, Chat or empty is rejected by `RetrieveTenantToken` and gets 401 `malformed`. `chat` and `embed` are served.
  - **Two-tenant canary** (the stub answers per `p_tenant_key` and records each call):
    - Token A sends `o:A` and A's keys and gets only A's chunk; token B gets only B's.
    - None of these moved a tenant-A request: payload filters naming B, `x-tenant-key` / `x-access-keys` headers, or `?tenant_key=` / `?p_tenant_key=` / `?profile=` query parameters.
    - A `tenant_key` in the body, or a forged `tenant_key` / `access` in the payload, gives 422 with zero calls.
    - A tenant-A token replayed with tenant B's payload gives 401 `payload_mismatch` with zero calls.
  - **Log capture:** across 10 cases (success, RPC error, transport error, payload mismatch, bad signature, expired, body field, payload field, no secret header, no token secret), caplog at DEBUG plus captured stdout and stderr hold none of the token, its signature, the payload, a lexical probe token, a vector component, the service key or the token secret. No error reply holds them either.
  - **TS client** (23 tests):
    - `not_configured` without a URL, sidecar secret or token secret, or with a 31-character secret; nothing is sent in these cases.
    - `timeout` when the hop exceeds `timeoutMs`.
    - `aborted`, both mid-flight and when the signal was aborted before the call (nothing sent).
    - `http_<status>` for any non-200 answer.
    - `invalid_reply` for non-JSON, a schema mismatch, an extra `tenant_key`, a non-numeric score, or another `request_id`.
    - `unreachable` when the transport fails.
    - `token_too_long` with 400 access keys (nothing sent).
    - `invalid_request` for a forged scope (nothing sent).
    - The minted token verifies for the exact payload string the client sent, its claims match the scope, and it fails against a changed payload.

## Verification (gates run)

| Gate | Result |
|---|---|
| `npx vitest run tests/eval-python-arm.test.ts` (plan verify 1) | 15/15 pass (also inside the final 4-file run) |
| `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/out/p8-stage4-tracer` (plan verify 2) | PASS, exit 0, run twice (Task 1 HEAD and final HEAD); `equal_runs` and `equal_retrieval`: 571 items, 0 differing; `python-retrieval.json`: worker_calls 571, python_traces 571, search_without_python 0 |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieve_route.py tests/test_retrieval_boundary.py tests/test_retrieve_token.py` | 348 passed |
| `npx vitest run tests/rag/v2/python-runtime-client.test.ts` | 23 passed |
| Full sidecar suite `uv run --locked --extra chunking --extra preflight pytest -q` | 3789 passed, 13 skipped (the `hidden-text` extra is not installed here; see Deferred) |
| `npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-runtime-client.test.ts tests/rag/v2/python-core-seam.test.ts tests/rag/tenant/retrieve-token.test.ts` (final tree) | 364 passed |
| `npx vitest run tests/eval-python-transforms.test.ts tests/rag/v2/python-parity-fusion.test.ts tests/rag/v2/python-core-seam.test.ts` (importers of the changed modules, after Task 1) | 257 passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no type errors |
| `node --test scripts/tests/check-rag-boundary.node-test.mjs && node scripts/ci/check-rag-boundary.mjs` | 99/99; ok (3201 files); the `/v1/retrieve` literal lives only in `python-runtime-client.ts` under `src/` |
| `node scripts/check-config.mjs` | ok (292 variables) |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `node scripts/ci/check-settings-classification.mjs` | ok (240) |
| `node scripts/ci/check-zod-isolation.mjs` | ok |
| `npm run gen:schemas` | no diff (contracts unchanged) |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The worker runs the production app through the parent-watched eval factory, not `rag_sidecar.main:app` directly**
- **Found during:** Task 1
- **Issue:** the same worker also serves the stage-3 transform routes (`--python-transforms`), which production must not have (D-34). The WR-02 parent-death watch needs a factory, and `main.py` may not reference `eval_app`.
- **Fix:** `create_eval_app` returns `rag_sidecar.main.create_app(settings)` (the same middleware, `/health` and `/v1/retrieve`) and adds only the transform routes. The launch target `rag_sidecar.retrieval.eval_app:create_parent_watched_eval_app` is unchanged, so the WR-02 process tests still hold.
- **Commit:** `7a75702a`

**2. [Rule 3 - Blocking] Importers of the delegate contract updated**
- `tests/rag/v2/python-core-seam.test.ts` (not in the file list) now asserts that the delegate's scope carries the tenant and access, and that the request has no such fields. The WR-04 real-worker cases now run through the token. `tests/helpers/python-worker-parent.mts` got a comment fix. `rag-sidecar/tests/test_retrieve_contracts.py` had three eval-worker cases moved to the route.
- **Commit:** `7a75702a`

**3. [Rule 2 - Missing critical] Extra hardening in the route and client**
- **Route:** 413 `request_too_large` when the body exceeds `6 × MAX_PAYLOAD_LENGTH + MAX_TOKEN_LENGTH + 1024` bytes. It checks the declared length and stops reading once the streamed body passes the limit. It also has a `clock` parameter for tests.
- **Client:** three reasons beyond the plan's five:
  - `token_too_long`: the mint refusal `too_long`, an open HANDOFF item;
  - `invalid_request`: the minter threw, for example on a forged scope;
  - `unreachable`: a transport failure.
- **Client:** also checks that the reply's `request_id` matches the payload's.
- **Commit:** `7a75702a`

**4. [Rule 1 - Bug] Token secret length counted in code points**
- Found by the Task 2 vectors; fixed in GREEN `6351e39f` (see Task 2).

**5. Plan wording versus handler order**
- The behaviour line says every negative token vector gives 401 with its reason. Following the plan's own handler order (envelope validation first), five vectors get 422 `invalid_request` from the `RetrieveRequest` bounds before the verifier runs: `token_empty`, `token_16385_chars`, `token_too_long_before_shape`, `payload_empty` and `payload_lone_surrogate_differs`. The test names them explicitly. The `secret_not_configured` vectors give 503. All are refused before any work.
- Error mapping keeps the stage-1 worker's codes (500 stage failure, 502 PostgREST error, 504 transport), as "code-only bodies as in the eval worker" says. All three are non-200, so the client reports them as `http_<status>`.

## TDD Gate Compliance

RED `206de2a3` (`test(08-20)`), then GREEN `6351e39f` (`feat(08-20)`), which descends from RED. Task 1 is a tracer (`feat`) and not a TDD task. RED evidence was classified `RED_EVIDENCE_OK` for both targets; the records live under `.gsd/tdd-evidence/08-20/` (ignored, not committed).

## Known Stubs

None.

## Threat surface

The new surface (`/v1/retrieve`, the `allow_remote` opt-in, the token secret setting) is the plan's own threat register: T-08-43 to T-08-46. Each mitigation has a test. No new surface beyond it.

## Deferred

- `scripts/ci/check-rag-boundary.mjs` (rule `python-retrieval-rpc`) has no twin of the new `allow_remote` scan. The plan asked only for the pytest scan, and a boundary-rule change belongs to a reviewed plan.
- `SidecarSettings.secret_configured` (the shared sidecar secret) still counts code points. This is pre-existing and has no TS twin to disagree with. Low.
- The plan-level verification lists `--extra hidden-text`. That extra (python-docx, defusedxml) is not installed in this container, so the suite ran with `chunking` and `preflight` only (13 skipped). The merge train's CI covers it.
- No app env is read yet. Plan 08-23 syncs `RAG_RETRIEVE_TOKEN_SECRET` to the five config places and the env manifest. Plan 08-25 wires `callPythonRetrieve` behind `RAG_RETRIEVE_TOKEN_SECRET` / `RAG_RETRIEVAL_RUNTIME`.
- Stage-1 review WR-03 (failure, timeout and abort parity of the seam) stays with D-35 / plan 08-25. The client now reports those outcomes as reasons.

## Operator action

None. Fixtures only, $0, no deploy, no live call, no env value set or committed.

## Self-Check: PASSED

- Files exist: `rag-sidecar/src/rag_sidecar/retrieval/router.py`, `rag-sidecar/tests/test_retrieve_route.py`, `src/lib/rag/v2/python-runtime-client.ts`, `tests/rag/v2/python-runtime-client.test.ts`.
- Commits are ancestors of HEAD: `7a75702a`, `206de2a3`, `6351e39f`.
