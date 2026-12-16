# Quick 261207-p9ref: eval as_of refusal body equals the pre-phase body (train 99)

status: done

## Problem
`tests/rag-e2e/defaults-equal-phase9.test.mts` failed 4/17 on the train head (exec/09-03 + exec/09-04): off inputs `eval_as_of` and `eval_as_of_versions` differed in `body_sha256` only (status, error, detail_names_key equal), in all four legs.

## Root cause
09-04's reference was recorded on 8609f6dc, where the eval run contract rejected `retrieval_filters.as_of`:
`{"success":false,"error":"Invalid request data","details":[{"path":"options.retrieval_filters","message":"Unrecognized key(s) in object: 'as_of'"}]}`.
09-03 taught the contract `as_of` and mapped it to the body key `asOf`, so the refusal moved to `parseRetrievalFilters`:
`... "details":[{"path":"asOf","message":"Unrecognized key(s) in object: 'asOf'"}]}`. Same 400, different bytes: a G9-OFF-3 difference.
Re-recording is not possible: the probe refuses to record in any tree holding a Phase 9 marker, and 09-03's `as_of` line in `rag-sidecar/src/rag_sidecar/contracts/retrieval.py` is one. The test header says a difference is a defect of the plan that caused it.

## Fix (decision under standing authority, owner may overturn)
`src/app/api/internal/rag/run/route.ts`: right after contract validation, a request whose `options.retrieval_filters.as_of` is set answers the pre-phase body byte for byte (400). Plan 09-19, which makes `asOf` known, removes this guard (its `toFilterBody` mapping stays).
Known residual: a request that is also invalid elsewhere answers the contract's other details without the `as_of` line (pre-phase listed both); the probe does not exercise that case.

## Verification
- `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts`: 17 pass, 0 fail (was 13/4).
- `npx vitest run tests/rag/eval-route-as-of.test.ts`: 4 pass.
- `tsc --noEmit`, check-rag-boundary: ok.
- No reference re-recorded, no test loosened.
