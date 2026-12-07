---
phase: 08-python-retrieval-service
plan: 24
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, capabilities, d-35]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-21 search core, 08-22 rank plan, 08-22c hosted rerank on the seam (four hosted pairs at 0 differing)"
provides:
  - "config/rag/python-runtime-capabilities.json (version 1) and its byte-equal sidecar copy"
  - "src/lib/rag/v2/python-capabilities.ts: pythonRuntimeSupports, PYTHON_RUNTIME_CAPABILITY_VERSION, PYTHON_RUNTIME_UNSUPPORTED_CODES, PYTHON_RUNTIME_FEATURE_CODES"
  - "python-core.ts: stage1UnsupportedCode (pure); assertStage1Supported is its throwing wrapper for the eval arm"
  - "Sidecar: GET /v1/retrieve/capabilities (shared secret) and 409 capability_mismatch on POST /v1/retrieve"
  - "TS client sends x-rag-capability-version"
affects: [08-25, 08-26, 08-29]

key-files:
  created:
    - config/rag/python-runtime-capabilities.json
    - rag-sidecar/config/rag/python-runtime-capabilities.json
    - src/lib/rag/v2/python-capabilities.ts
    - rag-sidecar/src/rag_sidecar/retrieval/capabilities.py
    - tests/rag/v2/python-capabilities.test.ts
    - rag-sidecar/tests/test_python_runtime_capabilities.py
  modified:
    - src/lib/rag/v2/python-core.ts
    - src/lib/rag/v2/python-runtime-client.ts
    - tests/rag/v2/python-runtime-client.test.ts
    - rag-sidecar/src/rag_sidecar/retrieval/router.py
    - rag-sidecar/tests/test_retrieve_route.py
    - rag-sidecar/tests/test_retrieve_contracts.py

completed: 2026-12-07
---

# 08-24 Summary: Python runtime capability declaration

Run inline on Opus (quota-save mode: no sub-agents; Fable at limit). Commits on `exec/08-24` from `789f50a2`:
- `471bcb8c` Task 1: capability file and TS check.
- `9e455f34` Task 2: sidecar copy, the route and the 409.

## Owner decision read
`08-CONTEXT.md` holds the 08-22b Task 3 line: `rerank-client-module (owner)`. `08-22c-SUMMARY.md` is committed and its four hosted pairs (hosted-cohere, hosted-cohere-no-cells, hosted-voyage, hosted-cohere-spans) read 0 differing. So `rerank_hosted` is declared **supported** in version 1. 08-22c Task 6 needs no further change.

## The declaration (version 1)
**Supported (8 codes).** Each is a gated feature: a request that uses it is refused with its code when the file does not list it as supported.
- `dense_search`
- `lexical_search`
- `lexical_bm25`
- `lexical_df_cluster`
- `query_variants`
- `variant_filters`
- `rerank_hosted`
- `refusal_floor_translated`

**Unsupported (31 codes).** These are served by TS v2.
- 3 profile codes: `profile_voice`, `profile_media`, `profile_eval`.
- The 20 stage-1 search codes of `PYTHON_CORE_UNSUPPORTED_CODES`. The plan's "25" was the 08-04 count; 08-21 removed five.
- The 8 rank decline codes of `PYTHON_RANK_TS_CODES`, under the same codes.

**Disposition of the four open codes.** All four are declared unsupported. No detailed stage-4 plan ported them, and the prohibition forbids declaring a feature without a comparison run.
- `source_recheck`
- `rollout`: research rated it supportable, but no pair has proven it.
- `stage_disabled`
- `stage_overrides`: eval only, never set for chat or embed.

**Other features that fall under these codes:**
- Local BM25 rerank is `rerank_local`.
- The `legacy_rule` floor is `refusal_legacy_rule`.
- External backends are `backend_not_pgvector`.
- Duplicate clusters and diversity are not a code. The rank decline `subq_coverage` covers coverage without diversity, and TS runs diversify and the context stages after Python's rank reply.

## `pythonRuntimeSupports({ search, rank }, capabilities?)`
The check is pure and deterministic. It applies these steps in order:
1. The profile rule.
2. `stage1UnsupportedCode(search)`, which holds the stage-1 conditions with no duplicate.
3. A rank decision of kind `ts`, which returns its code.
4. Any used feature that the file does not declare supported.

The file is parsed once at module load: integer version, code and description entries, no duplicates, no unknown keys. The optional `capabilities` argument exists for tests and for 08-25.

## Sidecar
- **`capabilities.py`:** the Pydantic model and loader, which reads the repository copy first and then the image copy.
- **`runtime_capabilities()`:** cached.
- **`GET /v1/retrieve/capabilities`:** returns `{version, supported}` and sits behind `SharedSecretMiddleware` like every `/v1` route.
- **`capability_mismatch`:** the first check in the retrieve handler. It reads headers only, so a missing or different `x-rag-capability-version` is answered 409 `{"error":"capability_mismatch"}` before the 503, 413, 422 and 401 checks and before the body is read.

## Gates
| Gate | Result |
|---|---|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | clean |
| check-rag-boundary | ok (3411 files) |
| check-zod-isolation | exit 0 |
| check-config | ok (304) |
| check-settings-classification | ok (252) |
| check-language-literals | ok |
| vitest: `python-capabilities` (42), `python-runtime-client`, `python-core-seam` (259, real Python worker), `python-core-rank`, `python-parity-{rank,fusion,bm25,args}`, `eval-python-arm` | 748 passed |
| pytest verify set: `test_python_runtime_capabilities`, `test_retrieve_route`, `test_retrieval_boundary`, `test_retrieve_contracts`, `test_retrieval_rank` | 722 passed |
| pytest, 20 related modules in 2 shards (auth, boot, health, the other `/v1` routes, config copies, boundaries) | 217 + 181 passed |
| `jq` acceptance | true |
| `cmp` of the two copies | equal |
| ruff | no new findings (pre-existing RUF100/FLY002 in `test_retrieve_route.py` left alone) |
| `git status supabase` | empty; no migration claimed |

## Deviations
1. **The TS client sends the header now.** Plan 08-25 owns the client change, but without the header every eval-arm call would be answered 409 from this plan on. That would break `python-core-seam`, `eval-python-arm` and the 08-22c pairs. So `python-runtime-client.ts` sends `x-rag-capability-version` here; the version is read from the same committed file. Mapping 409 to the reason `capability_mismatch` is still left to 08-25: today the client reports `http_409`.
2. **No separate RED commit.** The tests and the code landed in one commit per task. Quota-save mode applied, and the tests were run before commit.
3. **Existing sidecar route test helpers** (`post`, `canary` and the contracts `_serve`) now send the version header by default. The new tests cover the missing and mismatched header.
4. **Sidecar environment.** `uv` needed `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt` with `UV_SYSTEM_CERTS=1` to sync behind the proxy. This changes the environment only; no file changed.

## Deferred / for later plans
- **08-25:** map a 409 to `capability_mismatch`. Call `pythonRuntimeSupports` after the query stages and record `runtime_unsupported` with the code (D-35). Re-check the `stage_overrides` allowance (still declared unsupported).
- **08-29:** the post-deploy check reads `GET /v1/retrieve/capabilities` and compares the version.
- **Future pairs:** a future stage-4 port moves a code from `unsupported` to `supported` and increments `version`, and does so only after its comparison pair passes.
- The full rag-sidecar suite was not run; the related modules above were run.
