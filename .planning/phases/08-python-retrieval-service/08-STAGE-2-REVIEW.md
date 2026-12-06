---
phase: 08-python-retrieval-service
stage: 2
plans: [08-08, 08-09, 08-10]
reviewed: 2026-12-02T20:52:48Z
depth: deep
diff_range: ebbe09f8..HEAD (excluding .planning)
files_reviewed: 23
files_reviewed_list:
  - rag-sidecar/schemas/RetrieveRequest.schema.json
  - rag-sidecar/schemas/RetrieveResult.schema.json
  - rag-sidecar/schemas/RetrieveSearchPayload.schema.json
  - rag-sidecar/schemas/RetrieveTenantToken.schema.json
  - rag-sidecar/src/rag_sidecar/contracts/__init__.py
  - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
  - rag-sidecar/src/rag_sidecar/contracts/samples.py
  - rag-sidecar/src/rag_sidecar/export_schemas.py
  - rag-sidecar/src/rag_sidecar/retrieval/core.py
  - rag-sidecar/src/rag_sidecar/retrieval/models.py
  - rag-sidecar/src/rag_sidecar/retrieval/token.py
  - rag-sidecar/tests/test_retrieval_boundary.py
  - rag-sidecar/tests/test_retrieve_contracts.py
  - rag-sidecar/tests/test_retrieve_token.py
  - scripts/ci/check-rag-boundary.mjs
  - scripts/tests/check-rag-boundary.node-test.mjs
  - src/lib/rag-eval/contracts.generated.ts
  - src/lib/rag/tenant/retrieve-token.ts
  - src/lib/rag/v2/python-core.ts
  - tests/fixtures/contracts/samples.json
  - tests/fixtures/python-parity/retrieve-token.json
  - tests/rag/tenant/retrieve-token.test.ts
  - tests/rag/v2/python-core-seam.test.ts
findings:
  critical: 0
  warning: 4
  info: 6
  total: 10
  necessity: 0
status: issues_found
---

# Phase 8: Code Review Report (stage 2, plans 08-08, 08-09, 08-10)

**Reviewed:** 2026-12-02T20:52:48Z
**Depth:** deep (call chains into `scopeAccessFilter`, `mintAccessScope`, `scopeKey`/`mintScope`, `queryLexicalTokens`, `normaliseTraceId`, `build_hybrid_args`; boundary checker run on planted trees)
**Files Reviewed:** 23
**Status:** issues_found

## Summary

Scope: `git diff ebbe09f8..HEAD -- . ':!.planning'` (13 commits: 08-10 boundary rules, 08-08 contracts and stage-1 convergence, 08-09 signed retrieve token).

What holds up, verified:
- **The token core is sound.**
  - The HMAC is computed over the received first part as ASCII, with the secret as UTF-8. It is compared in constant time (`timingSafeEqual` over SHA-256 digests in TS; `hmac.compare_digest` in Python) before any decoding or JSON parse. Both sides prove this with a spy or monkeypatch test.
  - Both sides accept only canonical base64url and fatal UTF-8.
  - The check order is identical on both sides (secret, length, shape, signature, typed `v`/`aud`, version, audience, schema, `exp`, `iat`+30, `bh`).
  - `bh` hashes the same decoded string that the router will parse. There is no canonicalisation step between hash and parse in the verifier.
  - I found no forgery path and no way to get a token for another tenant. `mintRetrieveToken` takes `tk`/`uid`/`oid` only from a branded `TenantScope`, and `am`/`ak`/`ash` only from `scopeAccessFilter(scope)`. That call throws `AccessScopeMissingError` for an unattached scope while access groups are on, so the mint fails closed.
  - Errors carry only the reason code. The mint's thrown errors carry claim paths, never values.
- **TS↔Python parity, probed beyond the 81 vectors:**
  - Both sides give the same answer for: `__proto__` keys (both `malformed`), duplicate `ak` entries (both accept), an uppercase-UUID `tk` (both accept), `exp = 2^53-1` (both accept, see WR-01), `exp < iat` (both accept, see WR-01), a trailing newline in `tk` (both `malformed`), and the integral-float and exponent forms.
  - `TENANT_KEY_PATTERN` and the other patterns behave the same under the Rust regex engine (Pydantic) and JS `RegExp`: `$` matches only at end of input.
  - The vector file is not self-fulfilling: every case declares its expected outcome by hand (`def.want`), and the recorder throws if the TS verifier disagrees.
- **Contracts:**
  - `RetrieveRequest` and `RetrieveSearchPayload` have no tenant, user, organization, access or profile member. `extra='forbid'` applies at every level, and the generated Zod is `.strict()` throughout.
  - The `am`/`ak` rule is present on both sides.
- **Stage-1 convergence:**
  - The aliases in `retrieval/models.py` preserve the stage-1 names.
  - `CoreRequest` keeps `tenant_key`/`access` eval-only.
  - Strict floats still accept JSON integers (checked: `FiniteFloat` takes `1` and gives `1.0`, and rejects `True`).
  - `normaliseTraceId` always yields 32 lowercase hex, so the new `request_id` echo cannot reject a TS trace id.
  - Over-long lexical tokens are already dropped by `queryLexicalTokens`, so the new 1024-character bound on lexical tokens cannot turn a working TS query into a Python 422.
  - Re-run here (fixtures only): pytest token, contracts and boundary 243 passed; node boundary 93/93; `check-rag-boundary.mjs` ok (3177 files); vitest token and seam 285 passed. Parity was not re-run here; the caller reports 571/571 equal.

No BLOCKER was found. The four warnings are defence-in-depth gaps in the verifier and bypasses in the new CI rules. Each was verified by a probe or a planted tree, as described under each finding.

Necessity was assessed against `.claude/gsd-core/references/necessity-review.md`. There are no necessity findings: `_js_text` and the strict-number rules guard data that crosses a trust boundary.

Stage-1 items: WR-03 of `08-REVIEW.md` (failure, timeout and abort semantics) is still open. Stage 2 adds no error-reply contract for it (IN-05). IN-01 and IN-08 are closed as the 08-08 summary states; IN-03 is partly closed.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Neither verifier enforces the 60-second lifetime, or even `exp > iat`

**File:** `src/lib/rag/tenant/retrieve-token.ts:173-175`, `rag-sidecar/src/rag_sidecar/retrieval/token.py:131-135`
**Issue:**
- D-11 and the 08-07 summary state that the token is a 60-second token, but only the minter applies the 60 seconds (`exp: iat + RETRIEVE_TOKEN_TTL_SECONDS`, line 99).
- Both verifiers check only `exp <= now` (`expired`) and `iat > now + 30` (`issued_in_future`). Any signed token with a distant `exp` is accepted.
- Probe results, on both sides, with a correctly signed token:
  - `iat=1800000000, exp=9007199254740991, now=1800000000` → TS `OK`, Python `OK`.
  - `iat=1800000020, exp=1800000010` (exp before iat) → TS `OK`, Python `OK`.
  - `iat=0, exp=now+60` → Python `OK`.
- None of the 81 vectors has `exp - iat != 60` except `signed_resigned_exp_now_plus_1` (1 s), so the property is untested.

Failure scenario: a future second minter (see WR-03), a test helper, or a bug that computes `exp` in milliseconds (the TS `now` input is in ms, the claims are in s) emits a token valid for decades. Captured together with its payload (for example from a proxy log or a crash dump), it stays replayable indefinitely, against the exact tenant and access keys it names. The verifier is the last line of defence and accepts it.

**Fix:** In both verifiers, after the schema check and before `expired`, add the same rule and vectors:
```ts
if (claims.exp <= claims.iat || claims.exp - claims.iat > RETRIEVE_TOKEN_TTL_SECONDS) return refuse('malformed');
```
```python
if claims.exp <= claims.iat or claims.exp - claims.iat > RETRIEVE_TOKEN_TTL_SECONDS:
    raise RetrieveTokenError("malformed")
```
Add vectors `lifetime_61s`, `exp_equals_iat`, `exp_before_iat` and `exp_max_safe_integer` (all `malformed`), and keep `signed_resigned_exp_now_plus_1` valid. A dedicated reason code (`bad_lifetime`) is an option, but it needs a reason-union change on both sides.

### WR-02: The claims model does not bind `tk` to `uid`/`oid`, or `ash` to `am`; a verified token can describe a TenantScope that `mintScope` can never produce

**File:** `rag-sidecar/src/rag_sidecar/contracts/retrieve.py:308-333` (and the generated `RetrieveTenantTokenSchema` in `src/lib/rag-eval/contracts.generated.ts`)
**Issue:**
- `_access_rule` ties only `am` to `ak`. The verifiers accept combinations that `mintScope`/`scopeAccessFilter` cannot create (probed in Python; the TS Zod schema is the same):
  - `tk="u:…0001", uid="…0002", oid=null` (personal tenant of another user) → `OK`
  - `tk="s:default"` with a non-null `uid`/`oid`; `tk="o:X"` with `oid=null` or `oid≠X` (by schema; same rule)
  - `am="keys", ash=null` → `OK`; `am="admin_all", ash=<hex>` → `OK`. The `RetrieveTenantToken:admin_all` sample in `samples.py:222-225` is itself such a token.
  - an uppercase UUID in `tk`/`ak` → `OK`, although `mintScope` and `mintAccessScope` always lower-case.
- Today `build_hybrid_args` uses only `tk` (`p_tenant_key`), so nothing is exploitable yet without the secret.
- Stage 4 will need more than `tk`:
  - TS re-validation and workspace paths use `tenantPredicate`/`workspaceRpcArgs` (`scope.ts:95-118`), built from `userId`/`organizationId`.
  - `ash` is the access set hash that the TS cache and trace use as an identity.

Failure scenario: a stage-4 port re-validates rows with `uid`/`oid` (personal → `row.user_id === uid`). A token where `uid` and `tk` disagree, from a minter bug or a hand-built test token promoted to a fixture, passes the verifier. The SQL then filters by one tenant while the re-validation accepts rows of another. A `keys` token with `ash=null` would also collide in any `ash`-keyed structure across different key sets. Tenant isolation is the most serious failure class here; the verifier should refuse what the minter can never emit.

**Fix:** Extend `RetrieveTenantToken._access_rule` (and the exported `if/then` so the Zod refinement matches) and add vectors:
- `tk == "s:default"` ⇒ `uid is None and oid is None`
- `tk` starting with `u:` ⇒ `uid == tk[2:] and oid is None`
- `tk` starting with `o:` ⇒ `oid == tk[2:]`
- `am == "keys"` ⇒ `ash is not None`; `am in ("off", "admin_all")` ⇒ `ash is None`
- lowercase-only UUID patterns in `tk`, `uid`, `oid`, `ak` (`[0-9a-f]`)

Fix the `admin_all` sample to carry `ash: null`.

### WR-03: `retrieve-token-mint` does not enforce "only one module mints" (D-18): a tenant-directory wrapper and the allow-listed eval harness and scripts bypass it

**File:** `scripts/ci/check-rag-boundary.mjs:819-834`
**Issue:**
- The rule applies to `outsideTenant(rel) && rel !== PYTHON_RUNTIME_CLIENT`, matches only the binding name `mintRetrieveToken` (or a namespace or dynamic import whose specifier resolves to `tenant/retrieve-token`), and has no `enforcedOnAllowlisted`.
- On a planted tree, `checkBoundary` reported **no `retrieve-token-mint` violation** for:
  - `src/lib/rag/tenant/helper.ts`: `import { mintRetrieveToken } from './retrieve-token'; export const signForRetrieve = mintRetrieveToken; export * from './retrieve-token';`
  - `src/lib/rag/v2/foo.ts`: `import * as t from '../tenant/helper'; import { signForRetrieve } from '../tenant/helper';`. `deep-import` does not apply inside `src/lib/rag/`, so this file got no violation at all.
  - `eval/harness/mint.mts` and `scripts/rag/reprocess-documents.js`, both importing `mintRetrieveToken` directly. Both are in `ALLOWLIST`. `eval/harness/eval-env.mts` is also a secret home under `retrieve-token-secret`, so the harness can both read the secret and mint unchecked.
- The 08-09 summary chose a `crypto.randomBytes` mock precisely because "a second exported minter would bypass the single-minter rule". The rule as written still allows a second minter under any other name in `src/lib/rag/tenant/`, reachable from anywhere in `src/lib/rag/`.

**Fix:**
- Restrict the exemption to the token module itself: `appliesTo: (rel) => rel !== RETRIEVE_TOKEN_MODULE && rel !== PYTHON_RUNTIME_CLIENT`. Inside `tenant/`, flag any import or re-export of `retrieve-token` other than type-only imports.
- Add `enforcedOnAllowlisted: notUnder(['tests/', SELF_TEST_DIR])`, so `eval/harness/` and `scripts/rag/reprocess-documents.js` are covered. If the eval harness must mint in stage 4, name that one file explicitly.
- Add node fixtures for the wrapper, the namespace-through-barrel and the allow-listed cases.

### WR-04: `python-retrieval-rpc` and its pytest twin are literal-only: a split PostgREST path, a bare `httpx` client or the storage API under `retrieval/` pass

**File:** `scripts/ci/check-rag-boundary.mjs:518, 842-848`, `rag-sidecar/tests/test_retrieval_boundary.py:26, 44-45`
**Issue:**
- D-18 says the Python package reaches the database only through its RPC client module. Both checks only look for the substring `/rest/v1/`. On a planted `retrieval/core.py`, neither the node rule nor `scan_retrieval_boundary`'s logic reports:
  - `URL = "/rest/" "v1/rpc/hybrid_search_chunks"` (implicit concatenation)
  - `U2 = base + "/rest/v1" + "/rpc/x"` (no trailing slash in the literal)
- Not checked at all:
  - a module under `retrieval/` that imports `httpx` and calls `{supabase_url}/storage/v1/…` or `/auth/v1/admin/…` with the service-role header
  - `urljoin(base, "rest/v1/rpc/x")` (no leading slash)
- Today only `retrieval/rpc_client.py` imports `httpx` under `retrieval/`, so the real tree is clean. The rules would not stop a stage-4 module from opening its own service-role channel.

**Fix:** Make the twin rules structural as well as textual:
- under `retrieval/`, only `rpc_client.py` may import `httpx`, `urllib`, `requests` or `aiohttp`
- under `retrieval/`, only `rpc_client.py` may reference the service-role settings field
- widen the pattern to `rest/v1` with no surrounding slashes required, and add `storage/v1` and `auth/v1`

Mirror the change in `test_retrieval_boundary.py` with planted-violation tests for each.

## Info

### IN-01: The verifier returns claims only; nothing ties the verified string to the string that stage 4 parses

**File:** `rag-sidecar/src/rag_sidecar/retrieval/token.py:93-140`
**Issue:** `bh` binding is sound only if the router parses the same `payload` object it passed to `verify_retrieve_token`, and parses it as `RetrieveSearchPayload`. The eval `CoreRequest` subclass (`retrieval/models.py`) also accepts `tenant_key` and `access`, so a router that reuses it would let the body name a tenant. No API enforces either point.
**Fix:** Add a single entry point, for example `verify_and_parse(request: RetrieveRequest, *, secret, now) -> tuple[RetrieveTenantToken, RetrieveSearchPayload]`. It should verify, then call `RetrieveSearchPayload.model_validate_json(request.payload)` on the same object, and a boundary test should keep `CoreRequest` out of every non-eval module.

### IN-02: The seam never validates the outgoing payload against `RetrieveSearchPayloadSchema`; Pydantic and Zod also count every `max_length` differently, not only the payload's

**File:** `src/lib/rag/v2/python-core.ts:363-389`, `rag-sidecar/src/rag_sidecar/contracts/retrieve.py:95-110, 269`
**Issue:**
- Only replies are checked with Zod. A TS value outside a contract bound (for example `rrf_k` above 100000, or more than 1024 `document_ids`) surfaces as an opaque Python 422 or a harness 500. A typed TS error would be clearer.
- Pydantic counts code points and Zod counts UTF-16 units. That differs for every bounded string (`sources` 1024, `supplier` 512, `identifiers_norm` 200, stage `detail` 1024), not only the 2,000,000-character payload that the 08-08 summary lists.
- Stage 4 will sign the payload (`bh`), so a payload rejected after minting wastes a mint and a round trip.
**Fix:** In the stage-4 client, `RetrieveSearchPayloadSchema.safeParse(payload)` before `JSON.stringify` and minting, and fall back on failure. Document the length-unit difference once for all bounds.

### IN-03: The forbidden-identity-field tests check top-level properties only

**File:** `rag-sidecar/tests/test_retrieve_contracts.py:248-250, 326-329, 403-408`
**Issue:** `FORBIDDEN_FIELDS` is asserted only against `schema["properties"]` and the top-level body. A future nested member (for example `variants[].filters.user_id` or `access_keys`) would pass these tests, although it would break D-11.
**Fix:** Walk `$defs` of both schemas recursively and assert that no property name in `FORBIDDEN_FIELDS`, or matching `/tenant|user_id|organization|access/`, appears at any depth.

### IN-04: Reply-check error messages can carry record keys from document metadata

**File:** `src/lib/rag/v2/python-core.ts:258-284`
**Issue:**
- `nonFinitePath` builds its path from `Object.entries` keys, including `hit.metadata.<key>` and `hit.document.metadata.<key>`.
- Zod issue paths do the same for `metadata` and `ranks` records.
- Metadata keys are tenant data (Phase 3.3 attributes are tenant data kept outside the repository). `PythonCoreReplyError.message` can therefore carry them, against the rule that logs carry counts and ids only.
**Fix:** Truncate paths at the first record member (`…metadata.*`) or emit only the schema-defined segments.

### IN-05: Stage-1 WR-03 is still open, and the new contract has no error-reply shape

**File:** `rag-sidecar/src/rag_sidecar/contracts/retrieve.py:274-283`
**Issue:**
- `RetrieveResult` models only success.
- The token's nine reason codes with their 401/503 status, and the search, fuse and dedupe failure records that WR-03 asks for, have no Pydantic model and therefore no generated Zod.
- The stage-4 client would parse an unschema'd error body. That runs against the rule that Pydantic is the source and Zod is generated.
**Fix:** Add a `RetrieveError` contract (`contract_version`, `request_id | null`, `reason` enum incl. the token reasons, optional partial `stages`) before stage 4 wires `/v1/retrieve`.

### IN-06: `retrieve-endpoint` and `retrieve-token-secret` are literal-only

**File:** `scripts/ci/check-rag-boundary.mjs:498, 502, 812-841`
**Issue:**
- `const u = '/v1/' + 'retrieve'` and `` `${base}/v1/${'retrieve'}` `` pass on a planted `src/app/api/x/route.ts` (verified).
- `process.env['RAG_RETRIEVE_' + 'TOKEN_SECRET']` passes in the same way.
- Because `src/lib/rag/config.ts` and `deps.ts` are secret homes, the value will reach other modules as a config property. The name rule cannot see those reads.
**Fix:** Accept the textual limit, and in stage 4 keep the secret out of `loadRagConfig()`'s returned object: read it only in the client module through a dedicated accessor that the rule can name. Optionally add a rule that flags `'/v1/'` together with `retrieve` in one expression.

## Fix status (2026-12-02, gsd-code-fixer)

Scope: WR-01 to WR-04. The INFO items are not fixed here. Each fix was written test-first (RED, then GREEN). Edits and commits were made in the main checkout on `exec/08-python-retrieval`, and the checks below ran there.

| Finding | Status | Commit | What changed |
|---------|--------|--------|--------------|
| WR-01 | fixed | `4218425f` | Both verifiers now refuse `exp <= iat` and `exp - iat > 60` with `malformed`. The check runs after the claims schema and before `expired`, at the same point on both sides, so no reason union changed. There are 11 new shared vectors: max-safe and millisecond `exp`, `exp < iat`, `exp == iat`, `iat = 0`, a 60 s token (valid) and a 61 s token. Four more 61 s vectors pin the placement: against expiry, against issued-in-future, against a payload mismatch, and after audience. `signed_expired_and_payload_mismatch` now carries `iat = NOW - 60`, so it still proves "expired before payload". The commit message says twelve vectors; the correct count is 11 new plus 1 changed. |
| WR-02 | fixed, requires human verification | `90d7a071` | `RetrieveTenantToken._claims_rule` now enforces the following: `s:default` has no `uid`/`oid`; `u:<x>` has `uid == x` and no `oid`; `o:<x>` has `oid == x`; `keys` needs `ash`, while `off`/`admin_all` forbid it; the token UUIDs in `tk`, `uid`, `oid` and `ak` must be lowercase (`TOKEN_UUID_PATTERN`). Other contracts keep `UUID_PATTERN`, and the eval `CoreRequest` keeps `TENANT_KEY_PATTERN`. The exported if/then (`allOf` of two `anyOf`) moves every part that JSON Schema can state into the generated Zod. JSON Schema cannot state the tk-suffix equality, so the Pydantic validator holds it, and so do `tenantKeyNamesItsIds` in the TS verifier and in the mint. The `admin_all` sample now carries `ash: null`, and the schemas were regenerated. There are 17 new shared vectors and new reject and accept cases in `test_retrieve_contracts.py` and in the seam's Zod list. |
| WR-03 | fixed | `dfc81fa9` | `retrieve-token-mint` now applies everywhere, `src/lib/rag/tenant/` included. It is also enforced on the allow-listed `eval/harness/` and `scripts/rag/reprocess-documents.js`; `tests/` and `scripts/tests/` stay exempt. The rule flags every value import, re-export (`export *`, `export * as`, `export { … as … } from`), namespace import, `require` or dynamic import of the token module outside the client. The client may only use `import { mintRetrieveToken } from <token module>`. In the token module and the client, a rename or a value alias of the minter is flagged. Type-only imports pass everywhere. `eval/harness/eval-env.mts` is no longer a secret home: plan 08-23 adds only the prefix `RAG_RETRIEVE_TOKEN_` there, which the rule does not match, and plan 08-20 mints in the client only. The reason is recorded in the checker. Two existing tests that encoded the old exemptions were tightened. |
| WR-04 | fixed | `f677be37` | The checker rule and the pytest twin now match `rest/v1` without slashes. Under `retrieval/` they add four checks: (a) an HTTP client import (`httpx`, `requests`, `urllib`, `urllib3`, `aiohttp`, `http.client`, also through `__import__`/`import_module`) is allowed only in `rpc_client.py`; `eval_app.py` needs none and gets no exemption; (b) no import of `ledger_client`/`storage_client`; (c) no `storage/v1`/`auth/v1`; (d) outside `rpc_client.py`, no bare `rest`/`storage`/`auth` path-segment literal, which catches `"/rest/" "v1/…"`. The textual limit is recorded in both rule comments: finer splits, joins, `chr()`, decoded bytes and indirect clients are not caught. The service-role field rule suggested in the finding was not added. |

Verification, run in the main checkout after the last fix commit:
- `npx vitest run tests/rag/tenant/retrieve-token.test.ts tests/rag/v2/python-core-seam.test.ts tests/contracts.test.ts tests/eval-python-arm.test.ts`: 909 passed (868 before).
- The seven listed sidecar pytest files: 385 passed (305 before).
- The full sidecar suite with `chunking`, `preflight` and `hidden-text`: 3467 passed, 13 skipped (pre-existing).
- `node --test scripts/tests/check-rag-boundary.node-test.mjs`: 99/99 (93 before).
- `node scripts/ci/check-rag-boundary.mjs`: ok, 3177 files.
- The other checker importers (`approval-gate-boundary`, `check-rag-boundary-terminology`): 15 passed.
- `npm run gen:schemas`, then `git diff --exit-code` on the generated files: no diff.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0.
- `npm run typecheck:new`: no errors.
- `node scripts/ci/check-zod-isolation.mjs`: ok.
- `UPDATE_PARITY_VECTORS=1` re-record: byte-identical (109 vectors: 21 valid, 88 negative).

---

_Reviewed: 2026-12-02T20:52:48Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
