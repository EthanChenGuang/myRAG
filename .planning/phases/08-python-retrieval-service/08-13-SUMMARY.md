---
phase: 08-python-retrieval-service
plan: 13
subsystem: query-rewrite
tags: [python, parity, stage-3, condense, query-llm]
status: complete

requires:
  - phase: 08
    provides: "08-12 owner decisions ts-computes and plain-httpx"
provides:
  - "rag_sidecar.retrieval.transform: QueryTransformer protocol (five operations, input and result models), QueryLlm seam, FakeQueryLlm, prompt loader and renderer, condense finisher, condense"
  - "rag-sidecar/config/rag/query-prompts/ (condense and suffix copies) with test_query_prompt_copies.py"
  - "tests/fixtures/python-parity/transform-condense.json (27 cases) and the TS recorder tests/rag/query/python-parity-transform.test.ts"
affects: [08-14, 08-15]

tech-stack:
  added: []
  patterns:
    - "JS string semantics in Python: JS whitespace set for trim and \\s, code-point lengths, JSON.stringify, the giu delimiter regex spelled out per letter"
    - "TS-computed inputs recorded beside expected (ts_computed.terminology_addendum), per D-34"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/transform/__init__.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/protocol.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/llm.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/prompts.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/finish.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/condense.py
    - rag-sidecar/config/rag/query-prompts/llamaindex.condense.v1.json
    - rag-sidecar/config/rag/query-prompts/shared.suffix.v1.json
    - rag-sidecar/tests/test_query_prompt_copies.py
    - rag-sidecar/tests/test_transform_condense.py
    - tests/fixtures/python-parity/transform-condense.json
    - tests/rag/query/python-parity-transform.test.ts
  modified: []

key-decisions:
  - "HttpQueryLlm is not built: the stage-2 WR-04 boundary rule allows an HTTP client import under retrieval/ only in rpc_client.py, and the plan puts it in retrieval/transform/llm.py. Owner decision 2026-12-03 (option c): deferred to stage 4 with the /v1/query/transform decision (D-34); the rule was not widened"
  - "Terminology for condense arrives as the TS-rendered addendum string (renderTerminologyAddendum), recorded under ts_computed; Python only places it (D-34)"
  - "Language names in the suffix come from the language registry (pack.name), not a literal map"
  - "Fake output validation is strict JSON validation (no coercion), matching the generated zod schemas"

metrics:
  duration: "about 45 min"
  completed: 2026-12-03

actuals:
  tokens: 29358
  tasks: 2
  commits: 3
plan_head_before: beda01e228f12fb44110ea7b4d6ef93ca262816d
plan_head_after: 2b8ec2dcc41e1a5bb4d451257f761bdd9e91de8d
---

# Phase 8 Plan 13: Python condense, query-LLM seam and prompt copies Summary

Python `condense` gives the same rendered prompt, system text, call count and outcome as the TS native condense on 27 shared vectors, through a fake query LLM that reads `eval/fixtures/query-llm/transforms.json`. The plan is partial: the real httpx client `HttpQueryLlm` is not built, because the boundary rule forbids it where the plan puts it.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 2 | Prompt copies with an equality test (done first: Task 1 reads the copies) | 206422f6 | `rag-sidecar/config/rag/query-prompts/*.json`, `rag-sidecar/tests/test_query_prompt_copies.py` |
| 1 | Condense in Python, equal to TS on shared vectors (tracer) | eb5afced | `rag_sidecar/retrieval/transform/*`, `tests/fixtures/python-parity/transform-condense.json`, both runners |

`commits: 3` is the count measured from the ledger. It includes `2b8ec2dc docs(08): executor handoff notes`, which the orchestrator wrote to the branch during this run; the plan made 2 task commits plus this SUMMARY commit.

## What was built

- `protocol.py`: `QueryTransformer` Protocol with async `condense`, `expand`, `hyde`, `decompose` and `translate`. It also holds the input models: the TS fields in snake_case, plus `budget_ms` and the TS-computed `protected_tokens`, `glossary_protected`, `terminology_addendum`, `glossary_lines` and `subq_filter_addendum`. Result models mirror the TS result types. `PostCheckLimits`, `PostCheckSkip` and `HistoryTurn` are here too.
- `llm.py`: the `QueryLlm` Protocol, `generate(request, output_model, timeout_s)`. `QueryLlmError` takes the same kinds as TS (`unavailable | aborted | invalid_output | error`). `FakeQueryLlm` copies `fake-query-llm.mts`:
  - same key format and NFC/JS-whitespace normalization
  - same defaults, duplicate check, scenarios and overlays
  - `delay_ms` through `asyncio.sleep` under `asyncio.timeout` (the result is `aborted`)
  - `fail: error | invalid`
  - strict output validation
- `prompts.py`: loads prompts from `rag-sidecar/config/rag/query-prompts/` through `resolve_config_file` (in the image, `/app/config/rag/query-prompts/`) and validates them like `loadPrompt`. Rendering follows `renderPrompt`:
  - one-pass fill
  - the delimiter regex with JS `giu` semantics: `ſ` matches `s`, the boundary is ASCII plus ſ/K, and dotless or dotted i are not folded
  - `JSON.stringify` for the protected tokens
  - the history window of 6 turns, with each turn cut to 1000 code points and line breaks rewritten
- `finish.py`: `normalizeForCompare`, `keepsProtectedTokens` (NFC, case-sensitive substring), and the D-15 condense checks: `empty`, `length` by chars or by ratio, and `protected_token_lost` for gate tokens and glossary terms.
- `condense.py`: the system text verbatim, prompt `llamaindex.condense`, max_items 1. A `QueryLlmError` propagates, as the TS call throws.
- Vectors: 27 hand-written cases cover:
  - follow-up with history, standalone pass-through, empty history (pass-through and scripted)
  - protected tokens kept and lost (scenario `condense_protected_token_lost`)
  - an empty string and a JS-whitespace-only LLM answer
  - zh and it cases, an NFD output with an NFC token
  - length by max chars and by ratio, glossary term kept and lost
  - reported language, `unchanged: true`, pass-through after normalization
  - LLM error, invalid output, timeout (50 ms budget against a 2000 ms delay), and a type that must not be coerced
  - the history window with escaping and line breaks, JSON escaping of the tokens, and a terminology addendum (non-empty and empty)

  `expected` and `ts_computed` were recorded by the TS runner with `UPDATE_PARITY_VECTORS=1`.
- Mutation checks:
  - Python `str.strip` in place of the JS trim fails `llm-js-whitespace-answer`.
  - A naive `re.IGNORECASE` plus `\b` delimiter regex fails the history case once it holds `<conversationé>` and `<conversatıon>`.

## Checks run

| Check | Result |
| ----- | ------ |
| `npx vitest run tests/rag/query/python-parity-transform.test.ts` | 28 passed |
| `uv run --locked pytest -q tests/test_query_prompt_copies.py tests/test_transform_condense.py tests/test_retrieval_boundary.py` (rag-sidecar) | 74 passed |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3184 files, no violations |
| `node --test scripts/tests/check-rag-boundary.node-test.mjs` | 99 pass, 0 fail |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no type errors |
| `cmp` condense prompt original vs copy | exit 0 |
| `git status --porcelain rag-sidecar/pyproject.toml rag-sidecar/uv.lock package.json package-lock.json` | empty |
| full sidecar `pytest -q` | see Self-Check |

Contracts were not touched, so `gen:schemas` was not needed. No real LLM, database, paid API or key was used.

## Deviations from Plan

**1. [Rule 4 - Boundary conflict, not resolved] `HttpQueryLlm` not implemented**
- **Found during:** Task 1
- **Issue:** The plan puts `HttpQueryLlm` (plain httpx) in `retrieval/transform/llm.py`. The stage-2 WR-04 rule (`HTTP_CLIENT_MODULES = {"retrieval/rpc_client.py"}` in `test_retrieval_boundary.py`, and its twin `python-retrieval-rpc` in `check-rag-boundary.mjs`) allows an HTTP client import under `retrieval/` only in `rpc_client.py`.
- **Action:** As instructed, the rule was not widened and no workaround was used: no injected client object, no module moved outside `retrieval/`. `llm.py` holds only the protocol and the fake.
- **Needs:** an owner decision between these options:
  - (a) add `retrieval/transform/llm.py` to the allow-list in both checkers, with a planted-import test
  - (b) put `HttpQueryLlm` in a module outside `retrieval/`, for example `rag_sidecar/query_llm.py`, with its own rule
  - (c) defer it to the stage-4 `/v1/query/transform` decision (D-34), since 08-14 and 08-15 use the fake only
- **Impact:** none on 08-14 and 08-15, which use the fake only.

**2. [Order] Task 2 committed before Task 1:** Task 1's loader reads the copies Task 2 creates.

**3. [Rule 2] Protocol inputs carry TS-rendered strings:** `terminology_addendum`, `glossary_lines` and `subq_filter_addendum` take the place of the TS entry and vocabulary objects, per D-34. Plan 08-14 fills the decompose filter-context fields when it ports decompose.

## Known Stubs

None in code. `HttpQueryLlm` is absent (deviation 1), not stubbed.

## Open items

- The owner decision on `HttpQueryLlm` placement (deviation 1).
- The push to `origin exec/08-python-retrieval` that the orchestrator asked for was denied by the session's permission system, so the commits are local only.

## Self-Check: PASSED

- All 12 files in key-files.created exist; commits 206422f6 and eb5afced are ancestors of HEAD.
- Full sidecar suite `uv run --locked pytest -q` (rag-sidecar): 3503 passed, 13 skipped, 0 failed.
- Plan status stays `partial` because of open item 1 (HttpQueryLlm).

## Owner decision on deviation 1 (2026-12-03)

- Owner's words (verbatim, typed in the executor session): 「选 c：真实模型客户端推迟到阶段 4；同意删除那两处未提交的测试改动；继续 08-14」
- Outcome: option (c). `HttpQueryLlm` is deferred to stage 4, where it is decided together with whether `/v1/query/transform` is built (D-34).
- The boundary rule stays as it is: under `retrieval/`, only `rpc_client.py` may import an HTTP client.
- The two uncommitted test-only edits written for option (a) were discarded with the owner's consent.
- Stage 3 (08-14, 08-15 and the 08-16 gate) uses the fake query LLM only.
- With this decision the plan is complete; status is `complete`.
