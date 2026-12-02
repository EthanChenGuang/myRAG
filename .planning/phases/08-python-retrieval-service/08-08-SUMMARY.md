---
phase: 08-python-retrieval-service
plan: 08
subsystem: retrieve-contract
tags: [python, pydantic, zod, contract, token, pyr-02]

requires:
  - phase: 08-python-retrieval-service
    provides: "08-07 owner choice body-hash (token claims as planned, plus bh)"
  - phase: 08-python-retrieval-service
    provides: "08-01 to 08-04 stage-1 core, eval worker and TS seam"
provides:
  - "rag_sidecar.contracts.retrieve: RetrieveRequest, RetrieveSearchPayload, RetrieveResult, RetrieveTenantToken and their sub-models"
  - "rag-sidecar/schemas/Retrieve{Request,SearchPayload,Result,TenantToken}.schema.json, generated Zod and samples"
  - "stage-1 eval models composed from the contract sub-models; TS seam validates replies with RetrieveResultSchema"
affects: [08-09, 08-11, stage-4]

tech-stack:
  added: []
  patterns:
    - "Strict JSON numbers on the contract (StrictInt, strict finite floats, StrictBool, exact-type literals) so Pydantic and the generated Zod accept the same JSON"
    - "A cross-field model rule exported as one JSON Schema if/then whose then is an anyOf, which scripts/gen-zod.mjs turns into a refinement"
    - "Seam reply check: generated schema first, then the checks a schema cannot say (request id echo, stage order, one dense mode per variant, cap, finite numbers); errors carry paths and codes, never values"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
    - rag-sidecar/tests/test_retrieve_contracts.py
    - rag-sidecar/schemas/RetrieveRequest.schema.json
    - rag-sidecar/schemas/RetrieveSearchPayload.schema.json
    - rag-sidecar/schemas/RetrieveResult.schema.json
    - rag-sidecar/schemas/RetrieveTenantToken.schema.json
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/__init__.py
    - rag-sidecar/src/rag_sidecar/contracts/samples.py
    - rag-sidecar/src/rag_sidecar/export_schemas.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - src/lib/rag-eval/contracts.generated.ts
    - src/lib/rag/v2/python-core.ts
    - tests/fixtures/contracts/samples.json
    - tests/rag/v2/python-core-seam.test.ts

key-decisions:
  - "Export modes follow the neighbours: RetrieveRequest, RetrieveSearchPayload and RetrieveTenantToken in validation mode, RetrieveResult in serialization mode"
  - "Every token claim is required; uid, oid and ash are required-nullable, so a token states each claim explicitly"
  - "request_id is the trace id (32 lowercase hex) or a UUID; the seam sends collector.traceId and rejects a reply whose request_id differs"
  - "The eval CoreRequest keeps request_id optional so a body of plans 08-01 to 08-06 is still accepted; run_core then answers with a fresh uuid4 hex"
  - "IN-08 bounds chosen generously above every fixture and TS value seen (document ids 1024, sources and scopes 256, identifiers 256 of 200 chars, lexical tokens 256 of 1024 chars, languages and doc types 64)"

requirements-completed: [PYR-02]

actuals:
  tokens: 37100
  tasks: 2
  commits: 4
plan_head_before: ed6da41b4307e4d774fbb585e96fae8ac921b21b
plan_head_after: 56996f8f63dab37300fee2f9ebc6010c9b7329bd

duration: 45min
completed: 2026-12-02
status: complete
---

# Phase 8 Plan 08: Retrieve contracts Summary

**The retrieve request, its search payload, the result and the signed tenant token are Pydantic v2 models in `contracts/retrieve.py`, with generated Zod and samples; the request and payload have no tenant, user, organization, access or profile field. The stage-1 eval worker and the TS seam now use these definitions: the seam validates every reply with `RetrieveResultSchema`.**

## Accomplishments

- `contracts/retrieve.py` (on a local `_Contract`: `extra='forbid'`, frozen, `serialize_by_alias`):
  - Sub-models moved from the stage-1 `retrieval/models.py` with their bounds: `RetrieveSearchFilters`, `RetrieveVariantSearch`, `RetrieveScanArgs`, `RetrieveCoreParams`, `RetrieveStageTimeouts`, `RetrieveHit`, `RetrieveFusedHit`, `RetrieveDedupeCounts`, `RetrieveStageRecord`. Five helper shapes were also needed: `RetrieveScanForced` (marked reserved, IN-03), `RetrieveDateRange`, `RetrieveInvoiceFilter`, `RetrieveVersionRange` and `RetrieveHitDocument`.
  - `RetrieveSearchPayload` (`request_id`, `scan`, `params`, `timeouts_ms`, 1 to 16 `variants`).
  - `RetrieveRequest` has exactly three fields: `contract_version` 1, `token` (1 to 16384 characters) and `payload` (1 to 2000000 characters).
  - `RetrieveResult`: `contract_version` 1, `request_id`, at most 500 `fused_hits`, `dedupe_counts`, at most 16 `dense_modes`, at most 16 `stages`, `rpc_calls`.
  - `RetrieveTenantToken`: claims `v`, `aud`, `iat`, `exp` (strict integers, 0 to 2^53-1), `jti`, `tk`, `uid`, `oid`, `pf` (`chat` or `embed`), `am`, `ak` (at most 512 keys matching `all`, `g:<uuid>` or `u:<uuid>`), `ash`, `bh` (64 lowercase hex). The `am`/`ak` rule is enforced twice: by a model validator, and by a JSON Schema if/then that becomes a Zod refinement.
- Strict numbers throughout:
  - Integers reject floats and booleans.
  - Floats reject booleans, NaN and infinity, and are carried unrounded.
  - Flags reject 0 and 1.
  - `contract_version`, `v` and `current_only` reject `True`, `1.0` and `1` through an exact-type check (Pydantic cannot apply `strict` to a `Literal`).
- Registration and generation:
  - The four models are registered in `contracts/__init__.py` and `export_schemas.py`.
  - `contracts/samples.py` has a default sample and a `:nulls` variant for each model, plus `RetrieveTenantToken:admin_all`. Sample UUIDs use only zeros and ones. The sample token's `bh` is the SHA-256 of the sample request's payload string, and its signature is a placeholder, not an HMAC.
  - `npm run gen:schemas` wrote the four schemas, the Zod schemas (259 total) and the samples.
- Stage-1 convergence:
  - `retrieval/models.py` keeps the stage-1 names as aliases of the contract sub-models (`VariantSearch = RetrieveVariantSearch`, ..., `CoreResult = RetrieveResult`). `CoreRequest` subclasses `RetrieveSearchPayload` and adds the eval-only `tenant_key` and `access`. `HybridRow` (database row) and `AccessFilter` (eval only) stay local.
  - `run_core` fills `contract_version` 1 and echoes `request_id`.
  - In `python-core.ts`, the wire types are derived from the generated schemas: `z.input<typeof RetrieveSearchPayloadSchema>` for the payload, and `RetrieveResult` (from `z.infer`) for the reply. The seam sends `request_id: collector.traceId`.
  - The structural `checkReply` is replaced by `RetrieveResultSchema.safeParse`, followed by checks the schema cannot express. A failure throws `PythonCoreReplyError` with up to five `path:code` issues and never a value.

## Task Commits

1. **Task 1 RED: failing contract tests** - `78571905` (test)
2. **Task 1 GREEN: the retrieve contracts, exported and generated** - `2ad6a803` (feat)
3. **Task 2: stage-1 code uses the contract definitions** - `de6d0dbf` (feat)
4. **Boundary fix: endpoint literal out of the generated description** - `56996f8f` (fix)

## Review items (08-REVIEW.md)

| Item | Status after this plan |
|------|------------------------|
| IN-01 partial reply validation | closed: `RetrieveResultSchema.safeParse` checks every field. On top of it: request id echo, the three stage records in order, one dense mode per variant, `fused_hits` no longer than `rerank_input_cap`, finite numbers. An unknown status such as `OK` is now rejected. |
| IN-08 unbounded list and string fields | closed: bounds on `sources`, `document_ids`, `doc_types`, `languages`, `scopes`, `identifiers_norm`, `lexical_languages`, lexical token length, `chunking_profile_override` entries, date strings, `embedding_profile_id`, invoice strings and stage `detail`. |
| IN-03 `dense_modes` and `scan.forced` | partly: `scan.forced` is documented as reserved in `RetrieveScanForced`; `dense_modes` is now checked by length. |
| IN-05 row strictness, lone surrogate | open (not in this plan's scope; `HybridRow` unchanged). |
| WR-03, IN-02, IN-04, IN-06, IN-07, IN-09 | open (unchanged). |

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieve_contracts.py tests/test_contract_export.py` | 154 passed (with `test_retrieval_boundary.py`, after the fix) |
| `uv run ... pytest -q tests/test_retrieval_core.py tests/test_retrieval_wire.py tests/test_retrieval_args.py tests/test_retrieval_fusion.py tests/test_retrieve_contracts.py` | 277 passed (the 08-01 to 08-03 tests unchanged) |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3292 passed, 13 skipped (pre-existing), 0 failed |
| `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | no diff (rechecked after the last commit) |
| `npx vitest run tests/contracts.test.ts` | 568 passed |
| `npx vitest run tests/rag/v2/python-core-seam.test.ts tests/eval-python-arm.test.ts` | 2 files, 198 passed (seam 183) |
| `npx vitest run tests/rag/v2 tests/eval-python-arm.test.ts tests/contracts.test.ts` | 59 files, 1655 passed |
| `node --test scripts/tests/gen-zod.node-test.mjs` | 9 passed |
| `node scripts/ci/check-zod-isolation.mjs` | ok |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3174 files, no violations (after `56996f8f`) |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | zero errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/out/smoke-08-08/stage-1` | exit 0, PASS. `equal_runs` and `equal_retrieval`: 571 items compared, 0 differing, 0 missing traces. `eval/reports/phase-08/stage-1` not touched. |

Acceptance greps:
- `RetrieveRequest` in `export_schemas.py`: 2.
- `RetrieveResultSchema` in `contracts.generated.ts`: 2.
- `RetrieveTenantToken.schema.json`: present.
- `jq` forbidden-property check on `RetrieveRequest.schema.json` and `RetrieveSearchPayload.schema.json`: true and true.
- `RetrieveResultSchema` in `python-core.ts`: 4.
- `contracts.retrieve` in `retrieval/models.py`: 2.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `retrieval/core.py` edited, though not listed in files_modified**
- **Found during:** Task 2
- **Issue:** the plan's action says "run_core fills contract_version 1 and echoes request_id", and `run_core` lives in `core.py`.
- **Fix:** `RetrieveResult(contract_version=1, request_id=request.request_id or a fresh uuid4 hex, ...)`.
- **Commit:** `de6d0dbf`

**2. [Rule 3 - Blocking] The eval `CoreRequest.request_id` is optional**
- **Found during:** Task 2
- **Issue:** the behaviour list requires the worker to accept the same body as before this plan, and the 08-01 to 08-03 tests to pass unchanged. Those bodies carry no `request_id`, but the contract payload requires one.
- **Fix:** `CoreRequest` overrides `request_id` as `RequestId | None = None`, and `run_core` answers with a fresh id when it is absent. The contract `RetrieveSearchPayload` still requires it. The TS seam always sends it.
- **Commit:** `de6d0dbf`

**3. [Rule 2 - Correctness] Reply checks beyond the schema**
- **Found during:** Task 2
- **Issue:** the generated `z.number()` accepts `Infinity`, which an in-process delegate could hand over (the 08-04 "non-finite score" case). A schema also cannot express the echoed id, the stage order, one dense mode per variant or the cap.
- **Fix:** `checkReply` first walks the reply for non-finite numbers, then runs `safeParse`, then the four semantic checks. Seam tests cover each of them.
- **Commit:** `de6d0dbf`

**4. [Rule 1 - Bug] Endpoint literal in the generated description**
- **Found during:** the hand-off checks
- **Issue:** the `RetrieveRequest` docstring said "/v1/retrieve". Pydantic exports the docstring as the schema description, so `contracts.generated.ts` carried the literal. The `retrieve-endpoint` rule committed by 08-10 allows that literal in one client module only.
- **Fix:** the docstring now says "the retrieve endpoint's body", and the files were regenerated.
- **Commit:** `56996f8f`

**5. Test placement**
- `tests/contracts.test.ts` is not in this plan's files, so the check that the generated Zod rejects the same variants as Pydantic is in `tests/rag/v2/python-core-seam.test.ts`.
- That check covers 26 token rejects, 13 missing claims, 14 request rejects and 32 payload rejects, plus the accept cases.
- The eval-worker convergence tests (aliases, `request_id` echo, an old body without `request_id`, extra identity fields refused with 422 `invalid_request`) were appended to `rag-sidecar/tests/test_retrieve_contracts.py`.

## Known limits (no stub)

- JSON cannot tell `1` from `1.0`, so the integral-float rejections of the Pydantic tests (for example `iat: 1800000000.0`) have no Zod counterpart. Through JSON both sides receive the same value.
- Pydantic counts string length in code points, Zod in UTF-16 units. A payload string near 2,000,000 characters that contains astral characters could be accepted by Pydantic and rejected by Zod.
- The `chunking_profile_override` bounds of at most 64 entries and keys of at most 64 characters appear in the JSON Schema as `maxProperties` and `propertyNames`, which json-schema-to-zod ignores. Pydantic is stricter there, so a request that breaks them fails closed on the Python side.
- The sample token's signature (`'A' * 43`) is a placeholder by design; plan 08-09 mints and verifies real tokens.

## Threat Flags

None. T-08-17 is mitigated: there is no identity field, `extra='forbid'` applies, the seven field names are rejected by Pydantic, by Zod and by the eval worker, and the `jq` schema assertion passes. T-08-18 is mitigated: the bounds are in the models and mirrored in the Zod schemas, with the dict-bound exception above. T-08-19 is mitigated: `RetrieveResultSchema.safeParse` runs on every reply, errors carry paths and codes only, and nothing falls back.

## Self-Check: PASSED

- All six created files are present: `contracts/retrieve.py`, `test_retrieve_contracts.py` and the four schema files.
- Commits `78571905`, `2ad6a803`, `de6d0dbf` and `56996f8f` are ancestors of HEAD.
