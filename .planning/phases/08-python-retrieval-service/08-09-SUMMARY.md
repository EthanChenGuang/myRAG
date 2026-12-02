---
phase: 08-python-retrieval-service
plan: 09
subsystem: retrieve-token
tags: [token, hmac, parity, python, pyr-02]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-07 owner choice body-hash (claims as planned plus bh); 08-08 RetrieveTenantToken contract and generated Zod; 08-10 boundary rules (single minter, secret homes, hmac only in token.py, no env reads under retrieval/)"
provides:
  - "src/lib/rag/tenant/retrieve-token.ts: mintRetrieveToken, verifyRetrieveToken, RETRIEVE_TOKEN_AUDIENCE, MIN_RETRIEVE_SECRET_LENGTH, RETRIEVE_TOKEN_TTL_SECONDS, MAX_RETRIEVE_TOKEN_LENGTH"
  - "rag_sidecar/retrieval/token.py: verify_retrieve_token, RetrieveTokenError (reason, status)"
  - "tests/fixtures/python-parity/retrieve-token.json: 81 shared vectors (17 valid, 64 negative, all nine reason codes)"
affects: [08-11, stage-4 python-runtime-client, stage-4 /v1/retrieve router]

tech-stack:
  added: []
  patterns:
    - "Both verifiers check both token parts against the base64url alphabet before the signature, and require canonical base64url when decoding, so Node's lenient decoder and Python's decoder cannot disagree"
    - "Python reads the claims JSON as JavaScript does (every number a double, kept as int when whole; NaN and Infinity refused) and measures text in UTF-16 code units"
    - "A lone surrogate in a secret or payload is refused on both sides (secret_not_configured, payload_mismatch) instead of guessing a UTF-8 form"
    - "Vector file spells a lone surrogate as {{lone-surrogate:xxxx}} so jq and other strict JSON readers can read it; both runners decode the marker"

key-files:
  created:
    - src/lib/rag/tenant/retrieve-token.ts
    - rag-sidecar/src/rag_sidecar/retrieval/token.py
    - tests/fixtures/python-parity/retrieve-token.json
    - tests/rag/tenant/retrieve-token.test.ts
    - rag-sidecar/tests/test_retrieve_token.py
  modified: []

key-decisions:
  - "TS `now` is epoch milliseconds (as the voice token, default Date.now(), floored to seconds); Python `now` is epoch seconds and is floored too; the vector file holds seconds"
  - "Check order after the signature: v is a number and aud a string (else malformed), v == 1 (bad_version), aud (bad_audience), then the full claims schema (malformed). So a token with v 2 and a missing tk is bad_version on both sides"
  - "ash is the scope's set hash only in keys mode; off and admin_all carry ak [] and ash null (scopeAccessFilter gives no set hash for them)"
  - "The mint refuses with { ok: false, status: 503, reason: 'too_long' } when the token would exceed 16384 characters (about 290 group keys), so it never emits a token its verifier rejects; invalid claims (unknown profile) and a payload with a lone surrogate throw"
  - "The fixed jti of the recorded tokens comes from mocking crypto.randomBytes in the test, not from a test-only mint parameter (see Deviations)"

requirements-completed: [PYR-02]

actuals:
  tokens: 49250
  tasks: 2
  commits: 4
plan_head_before: 3ebc073d5a7b6822da79d966499388a689e4cfdd
plan_head_after: 7cc45f394a9c61012c04f8d7d895a661383e35af

duration: 12min
completed: 2026-12-02
---

# Phase 8 Plan 09: Signed retrieve tenant token Summary

**Next.js now mints the retrieve token only from a `TenantScope`. The token is HMAC-SHA256 over a base64url JSON claims part, with audience `rag-retrieve`, a 60-second lifetime and `bh` bound to the exact payload string. A Python verifier gives the same decision with the same reason code on 81 shared vectors, which the TS recorder reproduces byte for byte.**

## Accomplishments

- `src/lib/rag/tenant/retrieve-token.ts`:
  - **`mintRetrieveToken({ scope, profile, payload, secret, now? })`**:
    - Calls `assertTenantScope`. Takes `tk` from `scopeKey(scope)`, `uid` and `oid` from the scope, and `am`, `ak`, `ash` from `scopeAccessFilter(scope)`. No argument can carry a tenant key, keys or claims; a test passes extra fields and shows they are ignored.
    - `jti` is 16 random bytes in base64url. `bh` is the SHA-256 hex of the payload's UTF-8 bytes.
    - The claims are checked with `RetrieveTenantTokenSchema` before the token is returned.
  - **`verifyRetrieveToken(token, { secret, payload, now? })`** checks in this order:
    1. The secret is usable: at least 32 UTF-16 units and well-formed.
    2. The token is a non-empty string; longer than 16384 is `too_long`.
    3. It has exactly two parts, both base64url.
    4. The signature, compared with `timingSafeEqual` over SHA-256 digests of the texts, before any JSON is parsed.
    5. The claims decode as canonical base64url and fatal UTF-8.
    6. The claims are a JSON object.
    7. `v` is a number and `aud` is a string.
    8. `v` (`bad_version`), then `aud` (`bad_audience`).
    9. The claims match the schema.
    10. `exp <= now` is `expired`; `iat > now + 30` is `issued_in_future`.
    11. `bh` (`payload_mismatch`).
  - The verifier returns the claims rebuilt field by field.
  - The module keeps no state, does not log and reads no environment variable.
- `rag_sidecar/retrieval/token.py`: `verify_retrieve_token(token, *, secret, now, payload) -> RetrieveTenantToken` uses the same order and reason codes.
  - The HMAC is computed with `hmac.new(secret UTF-8, part0 ASCII, sha256)` and compared with `hmac.compare_digest` against the received text. Claims are validated with `RetrieveTenantToken.model_validate(..., strict=True)`.
  - `RetrieveTokenError` has `reason` and `status` (503 or 401). Its `str` is the reason, and `args` holds only the reason.
  - It is the only module under `retrieval/` that uses `hmac`. It reads no environment variable and does not log.
- `tests/fixtures/python-parity/retrieve-token.json` holds 81 cases.
  - **Valid (17):**
    - Personal, org and single scopes with `keys`, `admin_all`, `off` and unattached access, for both profiles.
    - A zh payload with escapes.
    - 32-unit ASCII and non-BMP secrets.
    - The boundaries `exp == now + 1` and `iat == now + 30`.
    - A replay of the same token.
    - Integral-float and exponent `exp`, and `v` written as `1.0`.
    - NFC and U+FFFD payloads.
  - **Negative (64)**, covering all nine reason codes:
    - Secrets of 31 units (ASCII and non-BMP), a lone surrogate and an empty secret.
    - Lengths of 16384 (passes the length check, then `bad_signature`) and 16385.
    - Shape errors: one or three parts, an empty part, padding, `+`, non-ASCII and non-BMP characters.
    - Signature errors: a flipped first or last character, another secret, claims edited without re-signing.
    - Signed but not valid claims: non-JSON, an array, null, a dangling base64 character, non-canonical bits, invalid UTF-8, a BOM, NaN, Infinity, a fractional or unsafe `exp`, a string `exp`, a negative `iat`.
    - Bad `v` and `aud` values and types, extra and missing claims, an access-rule break, a bad tenant key, profile or jti, an uppercase `bh`.
    - Order proofs: `v` 2 with no `tk` gives `bad_version`; a wrong `aud` on an expired token gives `bad_audience`; an expired token with a wrong payload gives `expired`.
    - Payload: another string, added whitespace, empty, NFD instead of NFC, the escaped form, a lone surrogate instead of U+FFFD.

## Task Commits

1. **Task 1 RED: failing TS tests and the recorder** - `0af52f80` (test)
2. **Task 1 GREEN: TS mint and verify, recorded vectors** - `c319fb80` (feat)
3. **Task 2 RED: failing Python tests over the shared file** - `a4716a1d` (test)
4. **Task 2 GREEN: the Python verifier** - `7cc45f39` (feat)

## TDD Gate Compliance

- RED `0af52f80`: vitest failed to import the missing module.
- RED `a4716a1d`: pytest collection failed with `cannot import name 'token'`.
- GREEN `c319fb80` and `7cc45f39` follow.
- No refactor commit.

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `npx vitest run tests/rag/tenant/retrieve-token.test.ts` | 1 file, 102 passed |
| `UPDATE_PARITY_VECTORS=1 npx vitest run tests/rag/tenant/retrieve-token.test.ts`, then `git status --porcelain tests/fixtures/python-parity` | 102 passed, empty (the recorder reproduces the committed file) |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieve_token.py` | 95 passed |
| `uv run ... pytest -q tests/test_retrieve_token.py tests/test_retrieve_contracts.py` | 235 passed |
| `uv run ... pytest -q tests/test_retrieval_boundary.py tests/test_ingest_boundary.py tests/test_ingest_package_lazy.py` | 14 passed |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3387 passed, 13 skipped (pre-existing), 0 failed |
| `ruff check` on both new Python files | all checks passed |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3177 files, no violations |
| `node --test scripts/tests/check-rag-boundary.node-test.mjs` | 93 tests, 93 pass, 0 fail |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `node scripts/ci/check-language-literals.mjs` | ok, 1667 files |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, zero errors |
| `npm run typecheck:new` | no Phase 1 type errors, 0 legacy ignored |
| `npm run gen:schemas`, then `git diff` on the schemas, `contracts.generated.ts` and `samples.json` | no diff |

Acceptance criteria:
- `retrieve-token.ts` is present.
- Negative cases: 64 (at least 12 required).
- The `jq -e` reason check exits 0.
- `grep -c "process.env" src/lib/rag/tenant/retrieve-token.ts` prints 0.
- `grep -c compare_digest rag-sidecar/src/rag_sidecar/retrieval/token.py` prints 1.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Security] A fixed jti through a `crypto.randomBytes` mock, not a test-only mint parameter**
- **Found during:** Task 1
- **Issue:** The plan asked for "a fixed `jti` injected through a test-only parameter of the internal mint helper". To be callable from the test, that helper would need to be exported. The 08-10 `retrieve-token-mint` rule matches only the name `mintRetrieveToken`, so a second exported minter would bypass the single-minter rule (D-18).
- **Fix:** The module exports one minter. The recorder mocks `crypto.randomBytes` with `vi.spyOn` for each recorded mint, so the recorded tokens still come from `mintRetrieveToken` itself, and the test asserts that 16 bytes are requested.
- **Commit:** `c319fb80`

**2. [Rule 2 - Correctness] Extra parity rules beyond the voice-token model (T-08-23)**
- **Found during:** Task 1 and Task 2
- **Issue:** Node's base64url decoder is lenient. It ignores a dangling character and accepts non-canonical bits, so tokens could decode differently on the two sides. `Buffer.toString` replaces invalid UTF-8, where Python raises. Python counts code points, not UTF-16 units. Python reads `1.0` as a float, and `NaN` as a number.
- **Fix, applied on both sides:**
  - Both parts must use the base64url alphabet, checked before the signature.
  - The claims must be canonical base64url and strict UTF-8.
  - Lengths are counted in UTF-16 units.
  - Python parses JSON numbers as doubles, keeping whole finite values as int, and refuses NaN and Infinity.
  - A lone surrogate in a secret or payload is refused.
  - Each rule has a vector.
- **Commits:** `c319fb80`, `7cc45f39`

**3. [Rule 3 - Blocking] Lone-surrogate marker in the vector file**
- **Found during:** Task 1 acceptance check
- **Issue:** `jq` refuses lone `\uD800` escapes, so the plan's `jq` acceptance commands failed on the first recording.
- **Fix:** The file spells a lone surrogate as `{{lone-surrogate:d800}}`, and both runners decode the marker. The file description says so.
- **Commit:** `c319fb80`

**4. Mint refusal `too_long`**
- **Found during:** Task 1
- **Issue:** The schema allows 512 access keys, but a token with about 290 or more `g:` keys exceeds 16384 characters.
- **Fix:** The mint returns `{ ok: false, status: 503, reason: 'too_long' }` instead of emitting a token that its verifier would reject. Its `reason` union is `secret_not_configured | too_long`.
- **Commit:** `c319fb80`

## Known Stubs

None.

## Open items

- Stage 4: the client must handle the `too_long` mint result, for example by falling back to the TS path for a caller with very many groups. A larger token maximum would need a coordinated app and sidecar change, versioned by `v`.
- Stage 4: the Python router passes `int(time.time())` (or a float; it is floored) and maps `RetrieveTokenError.status` and `reason` into its response and fallback detail codes. Neither side logs the token, the secret or the payload.
- The `RetrieveTenantToken:admin_all` sample in `contracts/samples.py` keeps the keys `ash` from its base sample. A minted `admin_all` token carries `ash: null`. Both pass the schema; the sample is not a minted token.

## Threat Flags

None. The plan's threat register covers every new surface:

| Threat | Mitigation |
|--------|------------|
| T-08-20 | Standard-library HMAC, constant-time comparison, signature checked before parsing |
| T-08-21 | 60 s lifetime, own audience, `bh` |
| T-08-22 | No logging in either module; tests assert that errors carry the reason only |
| T-08-23 | One vector file with encoding, padding, non-BMP and boundary cases |
| T-08-24 | 32 UTF-16 units, no default secret |
| T-08-SC | No package added |

## Self-Check: PASSED

- FOUND: src/lib/rag/tenant/retrieve-token.ts, rag-sidecar/src/rag_sidecar/retrieval/token.py, tests/fixtures/python-parity/retrieve-token.json, tests/rag/tenant/retrieve-token.test.ts, rag-sidecar/tests/test_retrieve_token.py
- FOUND: 0af52f80, c319fb80, a4716a1d, 7cc45f39 (ancestors of HEAD)
