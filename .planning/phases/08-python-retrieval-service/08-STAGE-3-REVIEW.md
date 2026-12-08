---
phase: 08-python-retrieval-service
reviewed: 2026-12-03T00:00:00Z
depth: deep
scope: "git diff beda01e2..HEAD -- . ':!.planning' (plans 08-13, 08-14, 08-15)"
files_reviewed: 33
files_reviewed_list:
  - src/lib/rag/query/run-layer.ts
  - src/lib/rag/query/transformer.ts
  - src/lib/rag/deps.ts
  - src/lib/rag/query/python-transformer.ts
  - rag-sidecar/src/rag_sidecar/retrieval/eval_app.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/__init__.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/wire.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/protocol.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/llm.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/native.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/prompts.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/finish.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/completeness.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/condense.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/expand.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/hyde.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/decompose.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/translate.py
  - rag-sidecar/src/rag_sidecar/retrieval/transform/group.py
  - rag-sidecar/config/rag/query-prompts/
  - eval/harness/python-retrieval.mts
  - eval/harness/run-eval.mts
  - eval/harness/run-smoke.mts
  - eval/src/rag_eval/phase_compare.py
  - eval/config/phase8-stage3-comparison.json
  - eval/tests/test_phase_compare.py
  - rag-sidecar/tests/test_retrieval_wire.py
  - rag-sidecar/tests/test_transform_condense.py
  - rag-sidecar/tests/test_transform_rewrites.py
  - rag-sidecar/tests/test_transform_group.py
  - rag-sidecar/tests/test_query_prompt_copies.py
  - tests/eval-python-transforms.test.ts
  - tests/rag/query/python-transformer-seam.test.ts
  - tests/rag/query/python-parity-transform.test.ts
findings:
  critical: 0
  warning: 3
  info: 5
  total: 8
  necessity: 0
status: issues_found
---

# Phase 8 Stage 3: Code Review Report

**Reviewed:** 2026-12-03
**Depth:** deep
**Files Reviewed:** 33 source and test files, plus the two parity vector files (spot-checked, not read line by line)
**Status:** issues_found

## Summary

Scope: plans 08-13 (condense, query-LLM seam, prompt copies), 08-14 (expand, HyDE, decompose, translate, completeness, the
group runner) and 08-15 (the eval worker routes, the TS adapter behind `QueryTransformer`, the `--python-transforms` harness
arm, `phase_compare` `require_when`). I read the 08-CONTEXT owner decision log (ts-computes, plain-httpx, `HttpQueryLlm`
deferred to stage 4, the boundary rule unchanged), the three SUMMARYs and the stage-1 and stage-2 reviews.

**Production safety: no BLOCKER found.** I checked these points:

- With no override, `getQueryTransformer(framework, request)` returns `TRANSFORMERS[framework] ?? NATIVE_TRANSFORMER`, the same
  object as before, for every profile (`src/lib/rag/query/transformer.ts:153-159`). `frameworkRuntime` has one caller
  (`run-layer.ts:689`). Both of its branches only add `{ profile, collector }`; they record no new trace field and add no
  timing.
- `queryTransformerOverride` is absent from `defaults`. Only `setRagDepsForTests` sets it, and no file under `src/` calls that
  outside `deps.ts`. No env variable or request-body field reaches it. A production `/api/internal/rag/run` request runs as
  profile `eval`, but in production the override is absent, so that request gets the native transformer. Voice is always
  routed to llamaindex with profile `voice`, so it never reads the override.
- The new imports in `deps.ts` and `transformer.ts` are `import type` only. They add no runtime cycle, no load cost and no side
  effect. `python-transformer.ts` is imported only by the harness and tests.
- The adapter calls no `generateText` or `streamText`, and it imports zod from `zod/v3`. `retrieval/transform/` has no HTTP
  client, and the pytest boundary test scans it with `rglob`. The worker builds only `FakeQueryLlm`, and no path under
  `retrieval/` reaches a real model.

**Parity: the JS string semantics hold up.** I compared `finish.py`, `prompts.py`, `completeness.py`, `translate.py` and the
transforms with their TS originals:

- The JS whitespace set equals Node's `\s` code point for code point (checked in Node 22).
- Lengths are counted in code points.
- `containsForm` works on UTF-16 units, including lone-surrogate edges.
- The `giu` delimiter regex has the right folds and boundary.
- `JSON.stringify` escaping, `sameText`, `capPassage`, `pickTargets`, the `??=` source-language rule and `finishDecompose` on
  the lenient wire all match.

**What is still wrong:**

- The Python arm turns its own failures into ordinary transform skips, and the harness accounting cannot see them (WR-01).
- The wire refuses a `max_sub_questions` of 0, which the QueryParams contract allows (WR-02).
- The group call ties the parallel transforms' timeouts together and forwards no budget (WR-03).

All three affect the eval arm only. The stage-3 spec's `equal_runs` and `equal_retrieval` would catch each of them on the fixture
set. A standalone `--python-transforms` run, or a run on a config other than `query-layer-llamaindex`, would not.

**`require_when`:**

- It is not vacuous: an empty subject set fails the check, an empty run fails it, and the reference guard is correct.
- Its validation (it needs `require_stages`, and its names must not overlap the required or ignored ones) is sound.

**Harness:** I found no event-loop blocking. Worker lifecycle and restore order are correct.

**Tests:** I found no vacuous test. One wire test (`test_group_route_maps_a_timed_out_call_to_aborted`) exercises a field the
TS adapter never sends (WR-03).

Only fixtures and the fake query LLM were used during this review: two in-process ASGI probes and one Node/Python Unicode probe.
No database, real LLM, paid API or key was used, and the service role key was not read.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Python-arm failures become ordinary transform skips, and the `--python-transforms` accounting cannot see them

**File:** `src/lib/rag/query/python-transformer.ts:302-312, 348-353, 365, 376`; `eval/harness/python-retrieval.mts:292-302` (`post`), `:83-112` (accounting)
**Issue:** Any failure of the worker path reaches `runTransform` as a thrown error:

- a non-200 reply (a 422 from WR-02, a 500 from an unmapped exception, a `FakeQueryLlm` that fails to load);
- a transport error;
- a reply the Zod schema refuses (`PythonTransformReplyError`);
- an unsupported input (`PythonTransformUnsupported` when `RAG_QUERY_SUBQ_FILTERS` or `RAG_TRANSLATION_GLOSSARY` is on).

`runTransform` records the stage as `skipped/failed` and the plan as `{ transform, reason: 'error' }`. That is exactly what a
fake-LLM `fail: error` entry produces. The accounting then misses all of these:

- `worker_calls` counts only 200 replies, so a malformed 200 also counts as served.
- No counter exists for failed calls or refused inputs.
- `rewrite_without_python` looks only at traces where a rewrite stage is `ok`, so a trace whose rewrites all failed is never
  counted.

The condense marker is recorded before the outcome is checked (`:351`), so a worker `outcome: error` still marks the trace as
Python-served.

Concrete scenario: `run-smoke --python-transforms` on a run config with `RAG_QUERY_SUBQ_FILTERS=true` (the 06.2 q62 configs), or
with `query_params.max_sub_questions: 0` (WR-02).

- Every decompose, or with WR-02 every transform, is skipped `error` in the Python arm, but runs natively in the TS arm.
- The run still passes the accounting: some trace carries the marker from another call, and no rewrite stage is `ok` without
  one.
- The report looks like a valid Python-arm result.

The 08-14 SUMMARY says unsupported inputs are "never silently ignored". At the harness level they are, in effect, silent.

**Fix:**

- Count failures in the worker client and in the adapter: `post` increments `transformFailures` on any throw or non-200, and the
  adapter reports schema refusals and `PythonTransformUnsupported`.
- Add `worker_failures` and `unsupported` to `python-transforms.json`, and make `pythonTransformsAccountingProblem` fail when
  either is above 0.
- Alternatively, have the adapter record `python_transform` with status `error` on every failed call. Then make the accounting
  and `require_when` fail on any trace whose marker is not `ok`.
- Record the condense marker only after `answer.outcome === 'result'`, or give it a separate count for error outcomes.

### WR-02: The wire refuses `max_sub_questions: 0`, which the QueryParams contract allows, so the whole Python query layer fails

**File:** `rag-sidecar/src/rag_sidecar/retrieval/transform/protocol.py:34`; `src/lib/rag/query/python-transformer.ts:171-179`
**Issue:**

- The contract allows `0` (`contracts.generated.ts`: `"max_sub_questions": z.number().int().gte(0).lte(4)`, and the eval
  `query_params` override is `gte(0).lte(4)`). `PostCheckLimits.max_sub_questions` is `Field(default=4, ge=1)`.
- `baseWire` sends `limits` on every transform input, condense included.
- So an eval request whose effective params have `max_sub_questions: 0` gets `422 {"error":"invalid_request"}` on the condense
  call and on every group call. I reproduced the 422 in-process with an expand-only group body.
- Native TS handles 0 normally: condense, expand and HyDE run, and decompose is capped to nothing.
- In the Python arm, every rewrite stage is skipped `error`. Through WR-01 this is not detected outside an `equal_runs`
  comparison.

`variant_max_chars` and `variant_max_ratio` agree with the contract (`ge=1` and `gt=0`). Only this field differs.

**Fix:** Set `max_sub_questions: int = Field(default=4, ge=0)`, matching the contract. Then check that `finish_decompose`,
`_cap_and_union` and `decompose_prompt` handle 0 as TS does: `kept.length = 0`, and `max_items` 0 in the suffix. Add a vector
with `limits.max_sub_questions = 0` for decompose and for condense.

### WR-03: The group call ties the parallel transforms' timeouts together and forwards no budget, so one slow transform times out its siblings

**File:** `src/lib/rag/query/python-transformer.ts:294-320, 322-336`; `rag-sidecar/src/rag_sidecar/retrieval/transform/wire.py:136-153`
**Issue:**

- Natively, expand, HyDE, decompose and translate each settle on their own, and `runTransform` applies each stage's own timeout
  through `raceSignal`.
- In the adapter, every transform in a batch resolves only when the shared group reply arrives. That happens when the slowest
  Python transform finishes.
- The adapter never sends `budget_ms`, and `run_group_call` is a plain `asyncio.gather` with no per-transform timeout. So
  Python never cuts a slow transform short.
- The shared fetch is aborted only when every member has aborted.

Scenario:

- An eval run config sets `stage_timeouts_ms` (an allowed eval request option: `expand`, `hyde`, `decompose`, ...), for example
  `expand: 600`, as plan 06.2-20 did for condense.
- The query is the fixture's `synthetic hyde delay probe`, whose `hyde` entry has `delay_ms: 2000`.
- Natively, expand returns at once (`ok`), and HyDE is skipped `timeout` if its own timeout is below 2000 ms.
- In the Python arm, HyDE sleeps the full 2000 ms, because no budget reaches the fake. Expand's result arrives with the group
  reply at 2000 ms, so expand is also skipped `timeout`.
- The plans differ. The cause is the design, not the transform code.

The 08-14 group runner (`group.py` `run_transform_group`), with its `asyncio.timeout_at` per task and its group deadline, would
have handled this. It is not on the wire path (IN-02). The only wire test with a budget
(`test_group_route_maps_a_timed_out_call_to_aborted`) uses `budget_ms`, which the TS adapter never sends.

Eval runs have no stage timeouts by default (D-27), so the shipped stage-3 spec does not hit this. It is latent, not observed.

**Fix:** Pick one of these:

- (a) When any member of a batch has a finite stage timeout, dispatch one worker call per transform instead of a shared group.
  The concurrency then comes from the parallel calls.
- (b) Send each transform's remaining stage budget as `budget_ms` and return each outcome as soon as it settles (one call per
  transform, or a streamed reply).
- (c) Refuse `--python-transforms` while the run's effective `stage_timeouts_ms` names a rewrite stage.

In every case, add a seam test with a slow `hyde` and a stage timeout on `expand`, asserting `expand` is `ok` in both arms.

## Info

### IN-01: The Unicode 15 vs 17 difference is pinned for Han only; case mapping and the L/N/M categories still differ

**File:** `rag-sidecar/src/rag_sidecar/retrieval/transform/finish.py:56-57`, `completeness.py:58-67`
**Issue:**

- The sidecar runs Python 3.12.3 (`unicodedata.unidata_version` 15.0.0). Node 22 uses Unicode 17.0.
- The Han set is pinned against Node. `str.lower()` (in `normalize_for_compare` and `same_text`), `unicodedata.category` (in
  `is_word_char` and the `\p{M}` strip in `normalize_lexical`) and NFKC are not.
- Verified: Node lowercases U+A7CB (Unicode 16) to U+0264, and Python leaves it unchanged. Node classes U+10D50 as `\p{L}`, and
  Python as `Cn`.
- Effect: an expansion that differs from the query only by such a letter's case is deduplicated natively and kept in Python.
  Word boundaries in `contains_term` also differ for scripts added in 16 or 17.
- The 08-14 SUMMARY records this as an open item, but nothing checks it at runtime.

**Fix:**

- Record, through the TS recorder, the code points whose `toLowerCase` or L/N/M class differs between Node and
  `unicodedata.unidata_version`, and pin them as Python tables the way Han is pinned.
- At the least, add a test that fails when `unicodedata.unidata_version` changes, so the pins are revisited.

### IN-02: `run_transform_group`, `build_query_plan` and `build_history_fallback` (`group.py`, about 450 lines) run on no route

**File:** `rag-sidecar/src/rag_sidecar/retrieval/transform/group.py:303-596`
**Issue:**

- Only `NativeQueryTransformer` from `group.py` is used at runtime: `wire.py:19` and `eval_app.py:37`.
- The group runner, its deadline and skip mapping, the plan builder and the history fallback are exercised only by
  `test_transform_group.py` against the 10 TS-recorded vectors. The 08-15 eval arm keeps orchestration in TS and calls the
  transforms directly.
- So the stage-3 gate (571 items) proves the per-transform functions, not `group.py`'s orchestration. That code can drift from
  `runQueryLayer` unnoticed, apart from the 10 vectors.
- This is dead code at runtime (category 3), not a necessity finding.

**Fix:** Either note in `group.py` that it is the stage-4 candidate and is held only to the vectors, or move it out of the
runtime package until stage 4 decides on `/v1/query/transform` (D-34). If the WR-03 fix (b) is chosen, reuse its per-task
timeout logic.

### IN-03: A retained session prepared with `pythonTransforms` can serve a run that did not ask for the Python arm

**File:** `eval/harness/run-eval.mts:1108-1116`
**Issue:**

- The guard rejects `--python-transforms` on a session prepared without it, but not the reverse.
- If `runEval({ retainInProcess: session })` without `pythonTransforms` reuses a session prepared with it, the override stays
  installed. Every eval request then rewrites in Python, no `python-transforms.json` is written, and the run looks native.
- No current caller (`run-profile-compare`, `run-binding-compare`, `run-translation-compare`, `local-rerank-explain`) prepares
  such a session.
- `phase_compare`'s reference guard would catch it inside a spec, because the reference must not carry the marker.
- `--python-retrieval` has the same gap.

**Fix:** Add `if (!pythonTransforms && retainInProcess?.pythonTransforms) throw ...`, and the same for `pythonRetrieval`.

### IN-04: The transform wire is unbounded, and a lone surrogate behaves differently in the Python fake

**File:** `rag-sidecar/src/rag_sidecar/retrieval/transform/protocol.py:59-98`; `llm.py:251-256`
**Issue:**

- The wire inputs set no `max_length` on `query`, `history`, `protected_tokens`, `targets`, `required_terms` or `forms`. By
  contrast, `TransformGroupRequest.query` has `max_length=4000`. The worker is loopback-only and behind the secret, so this is
  the same class as stage-1 IN-08.
- Separately, a query that contains a lone surrogate (JSON `\ud800`) makes `validate_output` fail.
  `json.dumps(..., ensure_ascii=False)` followed by `model_validate_json` refuses it, so the Python HyDE is skipped `error`.
  Probed in-process: `{"skipped":[{"transform":"hyde","reason":"error"}]}`. The TS fake returns the default passage.
- Fixture-only, and no fixture item has one.

**Fix:** Add `max_length` bounds that mirror the gate's limits. In `validate_output`, use `model_validate(raw, strict=True)`
instead of a dumps-and-reparse round trip, or document that lone surrogates are out of scope for the fake.

### IN-05: The accounting proves "no rewrite without the marker" per trace, not "no native call"

**File:** `eval/harness/python-retrieval.mts:83-112`; `eval/harness/run-eval.mts:1488-1497`
**Issue:**

- A trace counts as Python-served when any `python_transform` marker is `ok`. A trace where condense went to the worker and a
  parallel transform was served natively would pass.
- In today's code this cannot happen: one `transformer` object serves the whole request, and `translate` uses
  `ctx.transformer`.
- The harness already holds the TS `fakeQueryLlm`, which records its `calls`. That gives a direct, stronger proof.

**Fix:** In a `--python-transforms` run, write the TS fake's llamaindex call count beside the existing counts, and fail when it
is not 0.

## Fix status (2026-12-03, gsd-code-fixer)

| Finding | Status | Commit | What changed |
| ------- | ------ | ------ | ------------ |
| WR-01 | fixed | 1c7b35ee | The worker client counts failed calls: a non-200, a transport error or a timeout. The caller's own abort is not counted; it is the transform's skip, as in the native arm. The adapter reports refused replies, unsupported inputs and fake-LLM error outcomes separately. `python-transforms.json` adds `worker_failures`, `unsupported` and `transform_errors`. The run fails when `worker_failures` or `unsupported` is above 0; `transform_errors` is recorded only. A refused 200 moves from `worker_calls` to `worker_failures`. Neither condense nor a group call records `python_transform` on an error-only reply. |
| WR-02 | fixed | 6036cffd | `PostCheckLimits.max_sub_questions` is `Field(default=4, ge=0)`, as in the QueryParams contract. The TS side has no schema for the limits, only a type. New TS-recorded vectors with `max_sub_questions: 0`: condense, expand, decompose, and decompose with completeness. TS keeps no sub-question, records a `cap` skip and renders "at most 0 item(s)"; Python matches. Also added: a wire test for both routes (a negative value still gets 422) and an end-to-end equality test on `en-compound-005` with `query_params.max_sub_questions: 0`. |
| WR-03 | fixed (option: one call per transform, always) | 9fdd78c1 | The adapter no longer batches. Each parallel transform makes its own one-transform group call, aborted by its own stage signal. Why this option: every eval rewrite stage already has a finite timeout (`QUERY_EVAL`: 60000 ms each; translate 60000 under the layer), lowered by `stage_timeouts_ms` or `RAG_STAGE_TIMEOUTS`. So "split whenever a timeout is set" means "always". Separate calls need no budget on the wire, no change to the RagDeps seam and no list of timeout sources to refuse, and they keep the native skip semantics. Tests: the reviewer's scenario end to end (`stage_timeouts_ms.expand: 600` with the fixture HyDE 2000 ms delay probe: before the fix, expand was skipped `timeout` in the Python arm only; now expand is `ok` in both arms and the plans are equal). Two seam tests check that a slow sibling never holds a result and that one transform's abort cancels only its own call. The group route still accepts one to four transforms. |
| IN-01 to IN-05 | not addressed | - | Out of scope for this pass (INFO). IN-05's open item on group batching is moot after WR-03. |

Checks after the three fixes (fixtures and the fake query LLM only):

| Check | Result |
| ----- | ------ |
| `npx vitest run tests/eval-python-transforms.test.ts tests/rag/query tests/rag/v2 tests/eval-python-arm.test.ts` | 116 files, 2099 passed |
| full sidecar `uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3626 passed, 13 skipped |
| `node scripts/ci/check-rag-boundary.mjs`; `node --test scripts/tests/check-rag-boundary.node-test.mjs` | ok, 3195 files; 99 pass, 0 fail |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json`; `npm run typecheck:new` | 0 errors; no type errors |
| default smoke `npm run test-rag -- --out eval/out/smoke-wr3 --gates-report-only false_refusal_rate`; `jq -e '.paired.all_zero == true'` | exit 0, gate PASS (9 skipped), absolute gate PASS, `all_zero` true |
| stage-3 `phase_compare --spec eval/config/phase8-stage3-comparison.json --out eval/out/phase-08-stage3-wr` | PASS: equal_runs 571 compared, 0 differing; equal_retrieval 571 compared, 0 differing, 202 requiring the marker, 0 without it, 0 reference traces with it. `python-transforms.json`: worker_calls 212, worker_failures 0, unsupported 0, transform_errors 0, python_traces 202 |
| `pgrep -af eval_app` at the end | empty |

`worker_calls` is 212, not 202, because a request that routes several parallel transforms now makes one call for each. `eval/src` was not touched, so `uv run --directory eval pytest -q` was not rerun.

---

_Reviewed: 2026-12-03_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
