---
phase: 06-query-layer-llamaindex-langchain
plan: 49
subsystem: rag-query-layer
tags: [query-layer, decompose, expand, post-checks, language-detection, llamaindex, langchain, gap-closure]

requires:
  - phase: 06.2-query-layer-additions
    provides: "shared finishers finishDecompose/finishExpand (06.2-17), scripted query-LLM table (06.2-51), run-layer wiring (06.2-57)"
  - phase: 06-query-layer-llamaindex-langchain
    provides: "QUERY_TRANSFORM_FINISHERS handed to the LangChain adapter (06-45)"
provides:
  - "PostCheckSkipReason values language_mismatch, duplicate, single (internal, never query_plan.skipped)"
  - "PostCheckLimits.languageConfidenceThreshold (0.6 default, run-layer reads language_confidence_threshold)"
  - "isOtherLanguage(text, language, threshold, input?) in src/lib/rag/query/post-checks.ts"
  - "optional language on SubQuestionsInput and VariantInput; optional carriesFilter flags on SubQuestionsInput"
  - "stage counts language_dropped, duplicate_dropped, single_not_compound on the decompose and expand stage records"
  - "optional counts on TransformRun"
  - "scripted overlay decompose_language_drift in eval/fixtures/query-llm/transforms.json"
  - "tests/rag-db/q06-decompose-guards.test.mts"
affects: [06-50, 06-54, 06-48]

actuals:
  tokens: 16074
  tasks: 2
  commits: 3
plan_head_before: 63e89e9de9ccb7c1baac7d3ea98113dc3dc919ae
plan_head_after: 41cf9708371f844ce31e040df79999afacf3e87f

tech-stack:
  added: []
  patterns:
    - "Language guard reads the registry detector only (detectLanguageWithConfidence); no language list in the post-checks"
    - "Internal post-check reasons become stage counts through TransformRun.counts, never query_plan.skipped"

key-files:
  created:
    - tests/rag-db/q06-decompose-guards.test.mts
  modified:
    - src/lib/rag/query/post-checks.ts
    - src/lib/rag/query/llamaindex/decompose.ts
    - src/lib/rag/query/llamaindex/expand.ts
    - src/lib/rag/query/run-layer.ts
    - eval/fixtures/query-llm/transforms.json
    - tests/rag/query/post-checks.test.ts
    - tests/rag/query/decompose.test.ts
    - tests/rag/query/expand.test.ts
    - tests/rag/query/run-layer.test.ts
    - tests/rag/query/completeness-frameworks.test.ts
    - tests/rag/query/completeness.test.ts
    - tests/rag-db/q62-completeness-tracer.test.mts

key-decisions:
  - "A-13 language guard (06-49): an item is dropped only when the detector is confident, at or above language_confidence_threshold, and the language is neither gate.lang nor the language the same detector confidently reads in the input; a mixed-script query the gate reads as en but the detector as zh keeps its zh sub-questions"
  - "A-13 (06-49): the new checks (language, duplicate, single) run only when the caller passes language; finishDecompose and finishExpand always pass it, so both frameworks get them; callers without language are checked exactly as before"
  - "A-13 (06-49): the single rule treats a lone filterless survivor as not compound before the completeness repair; a lone sub-question that carries a proposed filter (also with RAG_QUERY_SUBQ_FILTERS off, where the filter is stripped) keeps the Phase 6.2 path"

patterns-established:
  - "TransformRun.counts: a transform result can add stage counts; the record gets a counts key only when the result has one"

requirements-completed: [QRY-04, QRY-02, LAT-03, XLG-01, QRY-08]

coverage:
  - id: D1
    description: "Language guard drops sub-questions and expansions in another language under both frameworks; translate and HyDE are not checked"
    requirement: QRY-02
    verification:
      - kind: unit
        ref: "tests/rag/query/post-checks.test.ts#A-13 language guard, duplicate drop and single-question rule"
        status: pass
      - kind: integration
        ref: "node --import tsx --test tests/rag-db/q06-decompose-guards.test.mts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Duplicate drop and single-question rule in the shared post-checks, decided before the completeness repair"
    requirement: LAT-03
    verification:
      - kind: unit
        ref: "tests/rag/query/decompose.test.ts, tests/rag/query/completeness-frameworks.test.ts"
        status: pass
      - kind: integration
        ref: "tests/rag-db/q62-completeness-tracer.test.mts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Drops counted as language_dropped, duplicate_dropped, single_not_compound stage counts; no query_plan.skipped entry; SkipReason contract unchanged"
    requirement: QRY-08
    verification:
      - kind: unit
        ref: "tests/rag/query/run-layer.test.ts#A-13"
        status: pass
      - kind: other
        ref: "npm run gen:schemas && git status --porcelain (no diff)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Off and legacy paths byte-identical; layer-on comparisons hold"
    requirement: QRY-04
    verification:
      - kind: other
        ref: "rag_eval.compare frameworks --fixtures (ALL ZERO), rag_eval.phase_compare phase6 (PASS), legacy smoke tiers and voice baseline paired.all_zero true"
        status: pass
    human_judgment: false

duration: 57min
completed: 2026-12-02
status: complete
---

# Phase 06 Plan 49: Language guard, duplicate drop and single rule in the shared post-checks Summary

**Detector-based language guard, duplicate drop and single-question rule in `finishDecompose`/`finishExpand`, counted as stage counts and proven end to end on a scripted overlay under LlamaIndex and LangChain.**

## Performance

- **Duration:** about 57 min (17:00 to 17:57 UTC)
- **Started:** 2026-12-02T17:00Z
- **Completed:** 2026-12-02T17:57Z
- **Tasks:** 2
- **Files modified:** 13 (1 created)

## Accomplishments

- `post-checks.ts`: `isOtherLanguage` (registry detector, `confident` and at or above the threshold, another language); `perQuestionChecks` adds the language test, then the duplicate test (NFC, trim, whitespace collapse, case fold, against earlier kept ones), then the single rule after the loop; `checkVariant` language-checks `expand` only, after the existing checks.
- Finishers pass the request language (`gate.lang`) and, for decompose, the per-question proposed-filter flags from `specs`. A language drop does not take a `maxItems` place in expand (only kept variants count).
- `run-layer.ts`: `limits.languageConfidenceThreshold = params.language_confidence_threshold`; `TransformRun.counts` (record gets `counts` only when non-empty); `postCheckReason` maps the three internal reasons to no plan reason; decompose and expand pass `dropCounts`.
- Overlay `decompose_language_drift` (5 entries, base table unchanged) and `tests/rag-db/q06-decompose-guards.test.mts` (5 cases, both frameworks, same variants and counts).

## Inventory (read-only, counts and ids only)

- `transforms.json` base: 229 entries (unchanged), 86 `decompose` entries (84 with an output, 2 failure probes), 191 scripted sub-questions; 6 `expand` entries, 4 scripted expansions.
- Decompose entries with exactly one sub-question: 10, of which 5 carry a filter (entries 208, 211, 214, 222, 228; item ids of the `version_compare` subq-filter set) and 5 are plain (entries 73 to 77, no item id).
- Language drops in base scripted outputs with the final guard: 0 of 195. With a guard on `gate.lang` alone it would have been 10 (entries 217, 218, 219, items `zh-scoped-compound-004..006`); see deviation 1.
- Duplicate sub-questions in base scripted outputs: 0.
- Tests that script or use a one-element decomposition: `tests/rag/query/completeness-frameworks.test.ts` (its local protected-drop script plus base entries 74 to 77), `tests/rag-db/q62-completeness-tracer.test.mts` (base entry 73), `tests/rag/query/completeness.test.ts` (direct `checkSubQuestionsWithCompleteness` calls without language, unaffected; one `finishDecompose` parity case with a single survivor).

## Task Commits

1. **Task 1 RED:** `52c45cd9` test(06-49): failing tests for the A-13 guards (stub `isOtherLanguage`; 22 assertion failures)
2. **Task 1 GREEN:** `3685f0de` feat(06-49): language guard, duplicate drop and single rule in the shared post-checks
3. **Task 2:** `41cf9708` test(06-49): `decompose_language_drift` overlay and end-to-end proof under both frameworks

## TDD Gate Compliance

- RED `52c45cd9`: new cases failed on assertions against a stub export (no module-not-found).
- GREEN `3685f0de`: all query tests pass. No separate refactor commit was needed.

## Verification

| Check | Result |
|---|---|
| `npx vitest run tests/rag/query/` | 52 files, 863 tests passed |
| vitest on the 186 other test files that import a changed module | 186 files, 2942 passed, 1 skipped (pre-existing `skipIf`) |
| `npx vitest run` fake-query-llm, parity-off, characterize-defaults, framework-parity, config-hash-query, query-additions-key, langchain-adapter, subq-filters, glossary-rewrite | 9 files, 123 passed, 3 skipped (pre-existing `describe.skipIf` in characterize-defaults) |
| `node --import tsx --test` q06-decompose-guards, query-layer-tracer, query-layer-langchain, q62-completeness-tracer, q62-subq-filters-two-tenant, defaults-equal-phase3, defaults-equal-phase53 | 104 passed, 0 failed |
| `npx tsc --noEmit -p tsconfig.json` | 0 errors (base log also 0) |
| `check-language-literals`, `check-rag-boundary`, `check-zod-isolation`, `check-config`, `check-settings-classification` | all ok |
| `npm run gen:schemas` then `git status --porcelain` | no diff |
| Contract, completeness, protected, gate, prompts, hash-part, baselines, reports, config, golden diffs vs merge base | none |
| `rag_eval.compare frameworks --fixtures --out eval/out/06-49-frameworks` | exit 0, ALL ZERO, 571 items |
| `rag_eval.phase_compare --spec eval/config/phase6-comparison.json --out eval/out/06-49-phase6` | PASS |
| legacy prechunked smoke (`eval/out/06-49-legacy`) | exit 0, `paired.all_zero` true |
| legacy ingest smoke (`eval/out/06-49-legacy-ingest`) | exit 0, `paired.all_zero` true |
| voice baseline `q62-voice-no-translate` (`eval/out/06-49-voice`) | exit 0, `paired.all_zero` true |

No test called a live model; every run used the scripted fake query LLM.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Language guard also exempts the input's own detected language**
- **Found during:** Task 1 inventory
- **Issue:** the gate's language (`detectGateLanguage`, CJK share 30%) and the registry detector (Han share 20%) disagree on mixed-script queries. For `zh-scoped-compound-004..006` the gate says `en`, while the detector reads the query and its sub-questions as `zh`. A guard on `gate.lang` alone would drop all 10 correct sub-questions of those three golden items (fixture slice move, and T-06-121).
- **Fix:** `isOtherLanguage` keeps an item whose confidently detected language equals the language the same detector confidently reads in the input. This only keeps more items. Correction (code review 06-GAP46, CR-01): the earlier claim here that real drift (a zh or it input with an English sub-question) is always still dropped is wrong. The exemption does not apply the confidence threshold to the input, so drift in the input's weakly detected language is kept; see "Known issue (review CR-01, open owner question)" below. The intent was A-13 ("sub-questions are written in the input's language").
- **Files modified:** `src/lib/rag/query/post-checks.ts`
- **Commit:** `3685f0de`

**2. [Rule 3 - Blocking] The single rule changes tests that proved the repair on one-element scripts**
- **Found during:** Task 1 inventory
- **Issue:** besides the local script the plan names, `completeness-frameworks.test.ts` used base entries 74 to 77, and `q62-completeness-tracer.test.mts` used base entry 73. All are lone rewritten questions, so under the single rule they are "not compound" before the repair. Base entries may not be edited.
- **Fix:** these tests now replace those entries with test-local two-element decompositions that still drop one required term. They keep proving the repair, with updated expected lists. The committed table is unchanged.
- **Files modified:** `tests/rag/query/completeness-frameworks.test.ts`, `tests/rag-db/q62-completeness-tracer.test.mts` (not in the plan's file list)
- **Commit:** `52c45cd9`, `3685f0de`

**3. [Rule 3 - Blocking] `completeness.test.ts` parity case compares against the checks with language**
- **Issue:** "finishDecompose without required terms equals checkSubQuestions" compared `finishDecompose`, which always passes `language`, with `checkSubQuestions` without it. Its single-survivor case (one of two fails length) now differs by design.
- **Fix:** the expected side passes `language: 'en'` too, so the test still proves that the finisher equals the shared post-checks.
- **Files modified:** `tests/rag/query/completeness.test.ts` (not in the plan's file list)
- **Commit:** `3685f0de`

**4. [Rule 3] Expand overlay item is zh, not it**
- **Issue:** no existing fixture query is both Italian and routed to expand with an Italian request language. The only golden it item routed to expand (`it-multi-turn-001`, "Quanto pesa?") has no detection evidence, so its request language falls back to the primary language. An English expansion there is not drift under the rule.
- **Fix:** the expand overlay entry uses `zh-ambiguous-001` (zh, routed to expand by R0). The drifting item is English, and the two zh expansions after it are both kept. This shows that a language drop takes no `maxItems` place. The it and zh decompose drift cases are covered by `it-compound-006` and `zh-compound-001`.
- **Files modified:** `eval/fixtures/query-llm/transforms.json` (overlay only)
- **Commit:** `41cf9708`

## Known Limitations

**Known issue (review CR-01, open owner question).** The input-language exemption in `isOtherLanguage` fires when the detector reads the input as `confident` (stopword margin above zero) even when its confidence is below `language_confidence_threshold` (0.6), which is exactly when the D-17 resolver falls back and `gate.lang` differs from the input's detected language. Repro (offline, shipped detector, default limits): the input `prezzo X-200 for 2024` is detected `en` at confidence 0.50; with `gate.lang` `it` (for example an Italian conversation), two English sub-questions detected `en` at 0.89 are both kept, while the guard without the input would drop them. Requiring the 0.6 threshold on the input as well would close this, but it would also drop the correct zh sub-questions of the mixed-script fixture items `zh-scoped-compound-004..006`, whose input confidence is 0.52 to 0.53 (the case deviation 1 was made for). No change was made: the choice (threshold on the input, the registry or resolver language as the guard's reference instead of `gate.lang`, or keeping the exemption) is pending the owner's decision. The query layer is off by default (`RAG_QUERY_LAYER=false`), so production is unaffected.

- A short keyword query without stopword evidence (for example an Italian two-word follow-up) takes the primary language as its request language, so an expansion in the primary language is not treated as drift. This is by design: no evidence means no drop.

## Threat Flags

None. No new endpoint, auth path, file access or schema change. The guard only removes model output before it becomes search text (T-06-119, T-06-121 mitigations as planned).

## Next Phase Readiness

- Plan 06-54 adds the shared no-split and same-language prompt rule (no prompt changed here). Plan 06-50 re-measures with the real model; the new stage counts give it the drop rates per request.
- Decompose and expand stay off and out of any flip. Every switch default is unchanged.

## Self-Check: PASSED

- FOUND: tests/rag-db/q06-decompose-guards.test.mts
- FOUND: src/lib/rag/query/post-checks.ts (language_mismatch x4, detectLanguageWithConfidence x3)
- FOUND: src/lib/rag/query/run-layer.ts (language_dropped)
- FOUND commits: 52c45cd9, 3685f0de, 41cf9708 (ancestors of HEAD)
