---
phase: 06-query-layer-llamaindex-langchain
plan: 54
subsystem: rag-query-layer
tags: [query-layer, decompose, prompts, llamaindex, langchain, retrieval-config-hash, gap-closure]
status: complete

requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "language guard, duplicate drop and single-question rule in the shared post-checks (06-49); q06-decompose-guards end-to-end test"
  - phase: 06.2-query-layer-additions
    provides: "LangChain adapter decompose with the sub-question filter addendum (06.2-17); prompt renderer and hash-part prompt versions (06.2-25)"
provides:
  - "src/lib/rag/query/prompts/shared.decompose-rules.v1.json (id shared.decompose-rules, version 1)"
  - "renderDecomposeRules({ language, maxItems }) in src/lib/rag/query/prompts/render.ts (registered in PROMPT_REGISTRY)"
  - "src/lib/rag/query/prompts/llamaindex.subq.v2.json (replaces v1; second example answered with an empty list)"
  - "queryPromptVersions(): shared.decompose-rules 1, llamaindex.subq 2"
affects: [06-50, 06-52]

actuals:
  tokens: 9500
  tasks: 2
  commits: 2
plan_head_before: a6b0d70f39ab0d8962328c827557c3d9cad69be2
plan_head_after: a8e43690b9ea31cc65e23650a1ad0efb9af7a5a0

tech-stack:
  added: []
  patterns:
    - "Decompose prompt order in both frameworks: framework template, shared suffix, shared rule block, then (filters effective) the filter addendum"
    - "A prompt rule block shared by both frameworks is rendered by one function in prompts/render.ts, so its text is byte-identical"

key-files:
  created:
    - src/lib/rag/query/prompts/shared.decompose-rules.v1.json
    - src/lib/rag/query/prompts/llamaindex.subq.v2.json
  modified:
    - src/lib/rag/query/prompts/render.ts
    - src/lib/rag/query/llamaindex/decompose.ts
    - src/lib/rag/query/langchain/index.ts
    - src/lib/rag/query/hash-part.ts
    - tests/rag/query/prompt-render.test.ts
    - tests/rag/query/decompose.test.ts
    - tests/rag/query/subq-filters-prompt.test.ts
    - tests/rag/query/framework-parity.test.ts
    - tests/rag/query/langchain-adapter.test.ts
    - tests/rag/v2/config-hash-query.test.ts
  deleted:
    - src/lib/rag/query/prompts/llamaindex.subq.v1.json (renamed to v2 with git mv)

key-decisions:
  - "A-13 (06-54): the rule block is not switch-gated; it is in PROMPT_FILES, so with the layer on the retrieval-config hash and the semantic-cache key change once (new shared.decompose-rules entry, llamaindex.subq at 2); with the layer off or under legacy nothing changes"
  - "A-13 (06-54): rule 2 asks for an empty list for a one-fact question; the shared suffix's older 'return it unchanged' line stays (suffix not edited), and both outcomes end as not compound through the 06-49 single rule"

requirements-completed: [QRY-04, QRY-06, QRY-08, XLG-01]

duration: ~45min
completed: 2026-12-02
---

# Phase 06 Plan 54: Shared decompose rule block and LlamaIndex subq template v2 Summary

**Both frameworks' decompose prompts now end with one versioned rule block (`shared.decompose-rules` v1: split only compound questions, else an empty list, no padding, the user's own terms, the request's language, the item cap), and the LlamaIndex sub-question template moves to v2 with a one-fact example whose output is an empty list. The prompt versions in the retrieval-config hash record both changes.**

06-54 proof: frameworks=pass; phase6=pass; legacy=all_zero; legacy_ingest=all_zero; voice=all_zero

## Performance

- Duration: about 45 min (most of it the Phase 6 fixture comparison)
- Completed: 2026-12-02
- Tasks: 2 (Task 1 TDD: RED, then GREEN; Task 2 proof only)
- Files: 12 changed (2 new prompt files, 1 renamed away, 4 source files, 6 test files)

## Accomplishments

- `shared.decompose-rules.v1.json` (source myRAG, MIT, placeholders `language`, `max_items`) holds six numbered rules in English, as the other shared blocks do: (1) split only when the question asks for two or more separate facts, comparisons or steps; (2) otherwise return an empty list and do not restate a one-fact question; (3) never add background, definition or follow-up questions; (4) reuse the user's own names, terms and identifiers as written; (5) write every sub-question in the request's language (name from `LANGUAGE_NAMES`); (6) return at most the configured number of items.
- `renderDecomposeRules` in `render.ts` is built on `renderTemplate` and the block is registered in `PROMPT_REGISTRY`. `nativeDecompose` and the LangChain adapter's `decompose` both append it after the rendered base (template plus shared suffix) and before the filter addendum, so the block text is byte-identical in both frameworks.
- `llamaindex.subq.v2.json` (moved with `git mv`): version 2, Example 2 is a neutral one-fact question on an invented noun with `{"questions": []}`, the user question becomes Example 3, and the attribution records the change. Example 1 and the source line are unchanged.
- `hash-part.ts` imports v2 and lists the rule block in `PROMPT_FILES` (not switch-gated).
- Unchanged: `shared.suffix.v1.json`, `langchain.decompose.v1.json`, the condense, translate, fusion, multi-query and HyDE templates, `post-checks.ts`, `run-layer.ts`, `finishDecompose`, the contracts (no diff in `rag-sidecar/src/rag_sidecar/contracts`, `rag-sidecar/schemas` or `contracts.generated.ts`), the scripted query-LLM table, golden files, manifests, baselines and committed reports. No new scripted decompose query occurs in the new prompt text (checked across all 238 table and scenario entries), so the LangChain fake's substring fallback is not affected.

## Task Commits

1. **Task 1 RED:** `e583d844` test(06-54): add failing tests for the shared decompose rule block and subq template v2
2. **Task 1 GREEN:** `a8e43690` feat(06-54): shared decompose rule block in both frameworks, LlamaIndex subq template v2
3. **Task 2:** no source change; the proof line above. The SUMMARY commit follows.

## TDD Gate Compliance

- RED: `npx vitest run tests/rag/query/decompose.test.ts --reporter=tap-flat` exited 1. Target `tests/rag/query/decompose.test.ts > nativeDecompose > A-13: the prompt is the template, the shared suffix and then the decompose rule block, in that order` failed on its assertion (`expected -1 to be greater than 501`: the prompt had no rule block yet). `gsd_run check tdd-red-evidence`: `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the target ran and failed on the planned ordering assertion, not on a load fault. Across the six RED files 11 new or changed tests failed, every one on an assertion (missing registry entry, `renderDecomposeRules` not yet a function, template version 1, missing hash entries). RED kept the v1 JSON import so no test failed on module-not-found; GREEN moved the two imports to v2 together with the `git mv`.
- GREEN: the plan's Task 1 test set passed (8 files, 114 tests).
- REFACTOR: none needed.

## Verification

| Check | Result |
|-------|--------|
| `npx vitest run` Task 1 set (prompt-render, subq-filters-prompt, decompose, framework-parity, langchain-adapter, parity-off, cache/query-additions-key, v2/config-hash-query) | 8 files, 114 passed |
| `npx vitest run tests/rag/query/ tests/rag/v2/config-hash-query.test.ts tests/rag/cache/` | 73 files, 1157 passed |
| `npx vitest run` fake-query-llm, parity-off, characterize-defaults | 29 passed, 3 skipped (`describe.skipIf(PIN_PIPELINE === 'legacy')`, environment-conditional) |
| `node --import tsx --test` q06-decompose-guards (unedited, both frameworks), query-layer-tracer, query-layer-langchain, q62-completeness-tracer, q62-subq-filters-two-tenant, defaults-equal-phase3, defaults-equal-phase53, access-canary-matrix | 248 passed, 0 failed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| check-rag-boundary, check-language-literals, check-zod-isolation, check-config, check-settings-classification | all exit 0 |
| `rag_eval.compare frameworks --fixtures --out eval/out/06-54-frameworks` | exit 0: "frameworks: ALL ZERO; 1 transform(s) differ; fused order 1 tie-only, 6 rank; 0 problem(s)" |
| `rag_eval.phase_compare --spec eval/config/phase6-comparison.json --out eval/out/06-54-phase6` | PASS |
| legacy smoke (prechunked) `eval/out/06-54-legacy` | exit 0, `paired.all_zero` true |
| legacy smoke (ingest) `eval/out/06-54-legacy-ingest` | exit 0, `paired.all_zero` true |
| voice `q62-voice-no-translate` `eval/out/06-54-voice` | exit 0, `paired.all_zero` true |
| untouched files since the merge base with origin/main: the four named templates, contracts, `eval/baselines`, `eval/reports`, `eval/config`, golden files, manifest, `eval/fixtures/ingest` | no diff |
| commits of this plan touching `eval/fixtures/query-llm/transforms.json` | 0 |

## Decisions Made

- The rule block is in `PROMPT_FILES`, not `SWITCH_GATED_PROMPT_IDS`: it applies whenever decompose runs, so with the layer on the hash (and the cache key) changes once; with the layer off the hash has no query-layer part and stays byte-identical (`parity-off` and the off-identity tests pass unedited).
- The rule wording is the executor's, within the six rules of the must-have. It contains no language code, no per-language sentence and no word the decompose tests forbid (no "tool").

## Deviations from Plan

None. The plan's file list was followed. One addition inside the listed test files: a regression case in `decompose.test.ts` that a query holding `</conversation>` or a look-alike tag is escaped in the decompose prompt (the behavior list asks for it; it passed before and after the change).

## Issues Encountered

- The first GREEN run failed one case: the attribution said "Version 2" and the test matches `/version 2/` (lower case). The attribution now reads "In version 2 (A-13) ...".

## Threat Flags

None. No new endpoint, auth path, file access or schema change. T-06-120: the question is still escaped by `renderPrompt`; the block is fixed text with a language name from a fixed table and a number. T-06-140: the block and v2 are in `PROMPT_FILES`, so the layer-on hash and cache key move. T-06-141: off-identity, legacy and voice runs show zero paired differences.

## Next Phase Readiness

- Plan 06-50 can re-measure over-splitting and language drift with the real query LLM against this prompt. Decompose and expand stay out of any flip; every switch default is unchanged and `openai/gpt-4.1-nano` stays the default model.

## Self-Check: PASSED

- FOUND: src/lib/rag/query/prompts/shared.decompose-rules.v1.json
- FOUND: src/lib/rag/query/prompts/llamaindex.subq.v2.json
- ABSENT (as planned): src/lib/rag/query/prompts/llamaindex.subq.v1.json
- FOUND: e583d844, a8e43690 (ancestors of HEAD)
