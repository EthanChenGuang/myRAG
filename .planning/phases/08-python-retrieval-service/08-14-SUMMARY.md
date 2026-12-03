---
phase: 08-python-retrieval-service
plan: 14
subsystem: query-rewrite
tags: [python, parity, stage-3, expand, hyde, decompose, translate, asyncio]
status: complete

requires:
  - phase: 08
    provides: "08-13 transform package (protocol, QueryLlm seam, FakeQueryLlm, prompts, condense) and the 08-12 decisions ts-computes and plain-httpx"
provides:
  - "rag_sidecar.retrieval.transform: expand, hyde, decompose, translate with the shared finishers; the D-04 completeness repair"
  - "rag_sidecar.retrieval.transform.group: run_transform_group, NativeQueryTransformer, TransformGroupRequest/Result, build_query_plan, build_history_fallback"
  - "tests/fixtures/python-parity/transform-rewrites.json: 68 transform cases and 10 group cases recorded from TS"
affects: [08-15, 08-16]

tech-stack:
  added: []
  patterns:
    - "Group runner on asyncio.gather(return_exceptions=True) with asyncio.timeout_at per task (stage budget cut by the group deadline)"
    - "TS-computed inputs that depend on the condensed query arrive through a StandaloneInputsProvider (D-34)"
    - "JS UTF-16 indexing emulated (utf16/from_utf16) where TS uses indexOf, str[i] and slice"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/transform/expand.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/hyde.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/decompose.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/translate.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/native.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/completeness.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/group.py
    - rag-sidecar/config/rag/query-prompts/llamaindex.fusion.v1.json
    - rag-sidecar/config/rag/query-prompts/llamaindex.subq.v1.json
    - rag-sidecar/config/rag/query-prompts/shared.translate.v1.json
    - rag-sidecar/config/rag/query-prompts/llamaindex.hyde.en.v1.json
    - rag-sidecar/config/rag/query-prompts/llamaindex.hyde.it.v1.json
    - rag-sidecar/config/rag/query-prompts/llamaindex.hyde.zh.v1.json
    - rag-sidecar/tests/test_transform_rewrites.py
    - rag-sidecar/tests/test_transform_group.py
    - tests/fixtures/python-parity/transform-rewrites.json
  modified:
    - rag-sidecar/src/rag_sidecar/retrieval/transform/finish.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/prompts.py
    - rag-sidecar/src/rag_sidecar/retrieval/transform/protocol.py
    - tests/rag/query/python-parity-transform.test.ts

key-decisions:
  - "Inputs that TS computes from the condensed query (required terms, HyDE terminology addendum) reach the group through a StandaloneInputsProvider; TS also sends translation targets per source language, so the D-17 condense-reported override needs no gate code in Python"
  - "The D-04 completeness repair is ported (RAG_QUERY_DECOMPOSE_COMPLETENESS is on by default under the layer); TS sends the required terms"
  - "Sub-question filters (RAG_QUERY_SUBQ_FILTERS) and the translation glossary (RAG_TRANSLATION_GLOSSARY), both off by default, are not ported: an input carrying them raises UnsupportedTransformInput instead of being ignored"
  - "The Han script set is a constant pinned to Node's \\p{Script=Han} by the TS recorder; the regex package (only a tiktoken dependency) is not used under retrieval/"
  - "No HTTP client, no package, no env var, no SQL; HttpQueryLlm stays deferred to stage 4"

metrics:
  duration: "about 50 min"
  completed: 2026-12-03

actuals:
  tokens: 82700
  tasks: 2
  commits: 2
plan_head_before: 6736863624b0e60d639f5534830d0503872cf5f6
plan_head_after: ae4b3f09
---

# Phase 8 Plan 14: Python expand, HyDE, decompose, translate and the concurrent transform group Summary

The four remaining rewrite transforms now run in Python and give the same prompts, model calls, variants, order and skip reasons as the TS native transforms on 68 shared vectors. `run_transform_group` runs condense first, then the four rewrites concurrently on asyncio. On 10 vectors recorded from the TS `runQueryLayer` it builds the same query plan and the same stage statuses.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Expand, decompose, translate and HyDE on shared vectors | b0bc57fa | the four transforms, `native.py`, `completeness.py`, finishers, six prompt copies, vectors, both runners |
| 2 | The concurrent transform group | ae4b3f09 | `group.py`, `test_transform_group.py`, group vectors and their TS recorder |

`commits: 2` is measured from the ledger. This SUMMARY's own commit follows.

## What was built

- **Transforms.** Each transform renders its versioned prompt, makes one structured `QueryLlm` call and runs the shared finisher. The finishers mirror `QUERY_TRANSFORM_FINISHERS`:
  - `finish_expand`: drops the original and repeats, caps at `max_items`, applies the D-15 checks.
  - `finish_hyde`: `capPassage` cuts at a sentence end; a decimal point is not one.
  - `finish_decompose`: reads the lenient wire (strings or `{text, filter}` items, at most 16). With the switch off, a returned filter is stripped and traced as `stripped_switch_off`.
  - `finish_translate`: one call per picked target, at most two, run concurrently; `invalid_output` when the target differs; the first reported source language is kept.
  - `native.py` is `callNative`: a call aborted by its timeout propagates; any other failure is a skip with reason `error`.
- **Completeness.** `completeness.py` ports `checkDecompositionCompleteness`, which clones a sibling, adds the original, or discards over the cap.
  - Text handling follows JavaScript: `normalizeLexical` folding, UTF-16 indexing, `\p{L}\p{N}` and `\p{Script=Han}`.
  - The Han ranges are pinned against Node by the TS recorder.
- **Prompt copies.** Under `rag-sidecar/config/rag/query-prompts/`:
  - `llamaindex.fusion.v1.json`
  - `llamaindex.subq.v1.json`
  - `shared.translate.v1.json`
  - `llamaindex.hyde.en.v1.json`
  - `llamaindex.hyde.it.v1.json`
  - `llamaindex.hyde.zh.v1.json`

  The existing equality test keeps each copy byte-equal to its original. `prompts.py` gained `render_template` and a generic JS tag regex (`<query>` escaping for translate).
- **Group.** `group.py`:
  - `run_transform_group` awaits condense, then runs `asyncio.gather(..., return_exceptions=True)` over expand, HyDE, decompose and translate. Each task sits under `asyncio.timeout_at`, set from its stage budget cut by the group deadline (`min(900, budget - cache - elapsed)`, then `group_deadline_ms`).
  - Skip mapping follows TS:
    - a timeout is `timeout`;
    - a raise, or a result that reports a failed call, is `error`;
    - a post-check `empty` becomes `error`;
    - translate `aborted` becomes `timeout`.
  - The cap rules for HyDE and expand, the history fallback and `build_query_plan` are ported. Output order is fixed, and records are returned in the order condense, expand, hyde, decompose, translate.
  - Cancelling the group cancels the running transforms (`CancelledError` propagates; records `aborted`).
  - `NativeQueryTransformer` serves the five transforms on one `QueryLlm`.
- **Vectors.** `transform-rewrites.json` holds 68 cases: 17 expand, 14 hyde, 23 decompose, 14 translate. Each transform has zh and it inputs.
  - They cover a normal answer, an answer equal to the original, duplicates, empty answers, lost tokens, fake `fail` entries and timeouts.
  - They also cover each translate target, completeness clone/add/discard, Han/Latin edges, and the wire cap.
  - Group vectors: decompose only, expand+HyDE, condensed-then-parallel, the two reversed-delay cases, the group-deadline cut, an expand error with siblings complete, a HyDE timeout, the condense-timeout history fallback, and duplicates across transforms.
  - `expected` and `ts_computed` were written by the TS recorder with `UPDATE_PARITY_VECTORS=1`. Group cases are recorded from `runQueryLayer` itself.
- **Mutation checks:**

  | Mutation | Vector that fails |
  | -------- | ----------------- |
  | `same_text` as plain equality | `expand-original-and-duplicates`, `expand-it-accents` |
  | `str.strip` for JS trim | `expand-js-whitespace-trim` |
  | no Han test | `decompose-zh-latin-entities-completeness` |
  | naive sentence end | `hyde-decimal-is-not-a-sentence-end` |
  | no history fallback | `group-condense-timeout-history-fallback` |

## Checks run

| Check | Result |
| ----- | ------ |
| `npx vitest run tests/rag/query/python-parity-transform.test.ts tests/rag/query/framework-parity.test.ts tests/rag/query/delays.test.ts` | 3 files, 134 passed |
| `uv run --locked pytest -q tests/test_transform_group.py tests/test_transform_rewrites.py tests/test_transform_condense.py` (rag-sidecar) | 137 passed |
| full sidecar `uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3609 passed, 13 skipped, 0 failed |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3191 files, no violations |
| `node --test scripts/tests/check-rag-boundary.node-test.mjs` | 99 pass, 0 fail |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no type errors |
| `jq '[.cases[].input.transform] \| unique \| length'` on the vectors | 4 |
| `grep -c "return_exceptions=True" group.py` | 2 |
| `git status --porcelain` on pyproject, uv.lock, package.json, package-lock.json | empty |

No real LLM, database, paid API or key was used.

## Deviations from Plan

**1. [Rule 2 - Missing critical functionality] Completeness repair ported (`completeness.py`, not in files_modified)**
- `RAG_QUERY_DECOMPOSE_COMPLETENESS` is on by default under the layer. Without the repair, Python decompose would differ from TS whenever TS sends required terms.

**2. [Rule 3 - Blocking] `native.py` added for the shared `callNative`**
- Expand, HyDE and decompose share it, as they share `call.ts` in TS.

**3. [Scope, recorded] Sub-question filters and the translation glossary are not ported**
- Both switches are off by default. Porting them needs the narrowing vocabulary and the 4.1.1 matcher.
- An input with `subq_filter_addendum` or `glossary_lines` raises `UnsupportedTransformInput` and is never silently ignored. A test covers this.
- They are needed only if stage 4 serves transforms from Python (`/v1/query/transform`, D-34).

**4. [Design, recorded] TS-computed inputs that depend on the standalone query**
- The required terms and the HyDE terminology addendum depend on the condense output, so TS cannot send them up front. The group takes a `StandaloneInputsProvider`; in the vectors it is the TS-recorded map keyed by the standalone query.
- Translation targets arrive per source language. `normalize_dates`, the date range and `language_detection` stay in TS.

**5. [Vectors] The TS group vectors do not route translate**
- `runQueryLayer` in the test setup has no KB shares, so it records the pre-group `translate: error` skip, which arrives as `skipped_before`.
- Translate inside the group is covered by Python tests instead: concurrency with four transforms, a failed translate call, and the D-17 answer language.

**6. [Vectors] Stage statuses compared as a set by name**
- TS records stages in completion order. Python returns them in the fixed order; equality is checked per name.

## Known Stubs

None.

## Threat Flags

None. No endpoint, no network client, no logging of text. T-08-33 is mitigated by a timeout inside every task and `gather(return_exceptions=True)`. T-08-70 is mitigated because only the fake is used and nothing logs text.

## Open items

- Stage 4: if Python serves transforms in production, port the sub-question filters and the translation glossary (deviation 3) and build `HttpQueryLlm` (08-13 decision).
- Python's `unicodedata` is Unicode 15.0 and Node's is 17.0. L/N/M categories can differ only for characters added since; Han is pinned to Node.

## Self-Check: PASSED

- All 16 created files exist. Commits b0bc57fa and ae4b3f09 are ancestors of HEAD.
- Only plan files changed; STATE.md, ROADMAP.md and REQUIREMENTS.md are untouched.
