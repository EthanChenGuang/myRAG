---
phase: 06-query-layer-llamaindex-langchain
plan: 58
subsystem: rag-query-language
status: complete
tags: [query-layer, language-resolution, D-17, A-20, gap-closure]
requires: ["06-57"]
provides:
  - "resolveQueryLanguage splits a code token that holds letters of an unspaced registry script into runs before detection"
affects: ["06-50", "06-52", "06-55", "06-56"]
tech-stack:
  added: []
  patterns: ["registry-derived Unicode script class, cached per registry object (WeakMap), rejected script values left out"]
key-files:
  created:
    - tests/rag/lang/resolve-unspaced-tokens.test.ts
  modified:
    - src/lib/rag/lang/resolve-query-language.ts
    - tests/rag/lang/resolve-query-language.test.ts
decisions:
  - "A-20 rule: a whitespace token that the unchanged code-token test matches and that holds a letter of a script whose registry pack segmentation is neither null nor whitespace is replaced by its maximal runs; every D-17 rule is unchanged"
  - "G3 population is counted per golden item language (the .language.<code> cells of gate G3 in plan 06-50), with the reference language of plan 06-57"
requirements: [QRY-01, XLG-01, LAT-03]
metrics:
  duration: 38min
  completed: 2026-12-02
actuals:
  tokens: 4000
  tasks: 3
  commits: 3
plan_head_before: a7ac67da6fc70b42a5468555a1a1f30fd15be383
plan_head_after: 3b321d5e81b8a56b4fe0fd9f27e0e8a1ea72b55c
---

06-58 base: commit=a7ac67da6fc70b42a5468555a1a1f30fd15be383

# Phase 06 Plan 58: Language resolution of Chinese with digits (A-20) Summary

A Han-script question written without spaces around a digit, bracket, percent sign or ASCII full stop is now read in its own language by `resolveQueryLanguage`: the tokenizer splits such a code token into script runs taken from the registry (`packs[].script` where `segmentation` is not `whitespace`), so the result equals the spaced form of the same text. No other golden item, detector case or default path moved.

## Fixed lines

06-58 inventory: zh_other_before=13; code_token_cause=5; other_cause=8; it_other_before=38; en_other_before=0
06-58 result: changed_items=5; changed_en_it=0; changed_cases=0; unexpected=0; zh_other_after=8
06-58 routing: decompose=109; expand=4; moved_items=0
06-58 g3 population: zh_decompose=38; zh_same_reference=38; it_decompose=40; it_same_reference=27
06-58 prompt language: reference_differs_items=8; reference_differs_routed=3
06-58 layer fixture: moved_items=5; outside_changed=0; noise_items=0
06-58 resolver: sha256=9e8f4b9574d6426e409b3573b4541175ec13dc894605e0edcfd53674fc6588c3

## Recount beside the planning-time values (real code, eval pins zh,en,it, primary en, no hint, profile eval)

| Value | Planning time | Recounted |
|---|---|---|
| zh items (of 154) resolving to another language, before | 13 | 13 |
| of these, code token holding a Han-script letter | 5 | 5 |
| of these, other D-17 rules | 8 | 8 |
| it items (of 200) resolving to another language | 38 | 38 (before and after) |
| en items (of 217) resolving to another language | 0 | 0 (before and after) |
| golden items changed by the rule | 5 | 5 |
| zh items resolving to another language, after | 8 | 8 |
| detector cases (30) changed | 0 | 0 |
| gate routing decompose / expand, before and after | 109 / 4 | 109 / 4, 0 moved |
| G3 population zh decompose / same reference | 38 / 38 | 38 / 38 |
| G3 population it decompose / same reference | 40 / 27 | 40 / 27 |
| reference language differs from gate.lang, items / routed, before | 13 / 5 | 13 / 5 (equal to the `06-57 deviation:` line) |
| same, after | 8 / 3 | 8 / 3 |

Inventory (a): repaired ids (primary `en`, source `primary` before; `zh`, source `detector`, confidence 1 after): `zh-implicit-condition-002`, `zh-implicit-condition-003`, `zh-implicit-condition-004`, `zh-multi-step-calc-013`, `zh-multi-step-calc-014`. Files: `eval/out/06-58-inventory/before.json`, `after.json` (git-ignored).

Inventory (b): routed id lists in `eval/out/06-58-inventory/before.routed.json` and `after.routed.json`; the sets are identical. The three routed items whose reference differs from `gate.lang` after this plan are `zh-scoped-compound-004`, `-005`, `-006` (all decompose).

Inventory (c): no pre-existing test case feeds a text of the changed class through the resolver or `runQueryLayer` and asserts the fallback (scan of string literals in the tests that reference the resolver or the layer: none). No pre-existing case turned red; no case was corrected.

A-20 of 06-CONTEXT.md names 13 of 154 `zh` items; that is the count of all `zh` items with another resolved language, while the cause A-20 describes (a code token holding Han-script letters) accounts for 5 of them, the recounted number this plan repairs.

## Not repaired (D-17 rules kept by owner decision A-21 (2) until the A-15 flip test)

| Item | Deciding rule |
|---|---|
| `xl-zh-en-01` | mixed scripts without a dominant one |
| `xl-zh-en-02` | mixed scripts without a dominant one |
| `zh-typo-002` | mixed scripts without a dominant one |
| `zh-identifier-near-miss-011` | mixed scripts without a dominant one |
| `xl-zh-it-02` | confidence under the threshold (0.6) |
| `zh-scoped-compound-004` | confidence under the threshold |
| `zh-scoped-compound-005` | confidence under the threshold |
| `zh-scoped-compound-006` | confidence under the threshold |

38 `it` items keep their fallback to the primary language (no hint in the fixture run). For decompose and expand, plan 06-57's reference language already gives all 8 `zh` items the Han-script language; condense, translate and the plan language keep the fallback.

## Layer-on fixture proof

`query-layer-llamaindex` fixture run before (`eval/out/06-58-layer-before`) and after (`eval/out/06-58-layer-after`): 571 item ids in both. Items differing on `query_plan`, ordered `kept` chunk ids, `refused` or `stage_status`: 5, exactly the 5 repaired ids, each on `query_plan` only. No second after run was needed.

## Parity proof

| Check | Result |
|---|---|
| `rag_eval.compare frameworks --fixtures --out eval/out/06-58-frameworks` | exit 0: "frameworks: ALL ZERO; 1 transform(s) differ; fused order 1 tie-only, 6 rank; 0 problem(s)" (same line as 06-57) |
| `rag_eval.phase_compare --spec eval/config/phase6-comparison.json --out eval/out/06-58-phase6` | "[Phase Compare] PASS: eval/out/06-58-phase6/comparison.json" |
| legacy prechunked smoke `eval/out/06-58-legacy` | exit 0, `paired.all_zero` true |
| legacy ingest smoke `eval/out/06-58-legacy-ingest` | exit 0, `paired.all_zero` true |
| voice `q62-voice-no-translate` `eval/out/06-58-voice` | exit 0, `paired.all_zero` true (absolute gate report-only FAIL, known per plan 06.2-30) |
| `npm run gen:schemas` | no diff |
| `check-config`, `check-settings-classification`, `check-language-literals`, `check-rag-boundary`, `check-zod-isolation` | ok |
| `npx next typegen && npx tsc --noEmit` | 0 errors |
| registered tool hashes (`query-timeout-rule.mts`, `query-llm-stats.mts`) in `06-query-timeouts-prereg.md` | both present |

## Tests

- vitest `tests/rag/lang tests/rag/query` plus every file importing the resolver: 83 files, 1754 passed.
- vitest Task 3 set (resolver, unspaced tokens, run-layer, framework-parity, parity-off, characterize-defaults, characterize-voice, config-hash-query, query-additions-key): 155 passed, 5 skipped (pre-existing `skipIf` under the legacy pin).
- vitest Task 2 set (incl. lang-confidence, lang-detect, lang-vectors, answer-language, rewrite-language, detect-cases): 217 passed.
- `node --import tsx --test` q06-decompose-guards, query-layer-tracer, query-layer-langchain, defaults-equal-phase3, defaults-equal-phase53: 49 passed, 0 failed.
- New file `tests/rag/lang/resolve-unspaced-tokens.test.ts`: 56 cases; against the base resolver 28 fail (every changed-class, spaced-form, registry and repaired-golden case) and 28 pass (every neighbour and characterization case).

## TDD Gate Compliance

- RED: `bb85f4fb6` (3 new cases failed on assertions: resolver language/source, hint equality, layer `gate.lang`).
- GREEN: `80429ed10` (all 22 cases of the file pass).
- Task 2 pins the rule after GREEN (`3b321d5e8`); its RED evidence was taken by running it against the base resolver file (restored with `git checkout -- <file>`, nothing committed): 28 failed, 28 passed.

## Deviations from Plan

1. **[Rule 3 - Precondition path; superseded on the merged head] At execution time the 06-57 script helper was at `src/lib/rag/lang/script-evidence.ts`; the 06-57 review fix (63749596c) renamed it to `script-language.ts`, the path the plan names.** The Task 1 precondition and verify name `script-language.ts` (revised 06-57 plan text); the executed 06-57 on this branch put `detectScriptLanguage` in `script-evidence.ts` (06-57-SUMMARY deviation 1). The substance of the precondition holds: the helper is exported, `rewrite-language.ts` exists, `detect.ts` is byte-identical to the calibrated sha256 `b4502b5b…`, no 06-50 registration and no dub1 latency file exist. The Task 1 verify grep was run against `script-evidence.ts`. The recounts that use `rewriteReferenceLanguage` (`06-58 g3 population:`, `06-58 prompt language:`) are taken with that module at `a7ac67da6`; if the parallel 06-57 fix changes its behaviour, those two lines must be re-taken.
2. **[Scope] The verify term `test -z "$(git ls-files eval/out)"` cannot pass on this branch:** 7 files under `eval/out/05-26-t1/` are tracked at the base already. Status: pending planner fix (orchestrator note: the check will be scoped to each plan's own out dir). This plan adds no tracked file under `eval/out/` (`git diff --name-only <base> -- eval/out` is empty).
3. **Python tools were run with `uv run --offline`** so no dependency sync could reach the network.

## Merged-head note (orchestrator, 2026-12-02)

This plan ran on `a7ac67da6`, before the 06-57 review fixes and Amendment 3 (`430a6032a`), against its Task 1 precondition (verification `06-GAP46B-VERIFICATION.md`, review `06-58-REVIEW.md` WR-03). On the merged head `22ee77652` the merge adds only the resolver, two test files and this SUMMARY; no other file under `src` or `eval/harness` changed after `430a6032a`; the resolver sha256 equals the `06-58 resolver:` line. Reviewer and verifier re-took every fixed line with the 4-argument `rewriteReferenceLanguage` (enabled languages) and the WR-02 condensed-turn rule on the merged head: all values identical. Task 1 and Task 3 verify checks that compare against `06-58 base:` fail on the merged head for that reason only; the ordering deviation is open for the orchestrator/owner to accept.

## A-23 disposition (orchestrator, 2026-12-02; not owner decisions)

- Ordering deviation: accepted (A-23 (1), `06-CONTEXT.md`). The failing Task 1 and Task 3 comparisons against `06-58 base:` are expected by design; the fixed lines re-taken on the merged head are identical.
- Review WR-01: accepted and pinned as a known limit, no narrowing of the split (A-23 (3)). A Latin-script question with a longer glued Han-script token holding a code character, for example `what is the status of 示例模块的日志文件配置项3` with primary `it`, resolves to the primary language through the fallback chain, as its no-digit form does.
- Review WR-02: accepted as a known limit (A-23 (4)); A-21 (4) holds only in part. A Han-script name joined to a Latin extension or key by `.` or `:` without a digit (`请打开报告.pdf`, `把配置.yaml改成什么`, `文档/报告.pdf`, `模块:value`) keeps falling back to the primary language; the recorded confidence moved from 0 to 0.55–0.77, and no result got worse. Follow-up candidate after 06-50.
- Review IN-03: noted only (A-23 (5)).
- Pinning cases: `tests/rag/lang/resolve-unspaced-tokens.test.ts`, describe blocks named after A-23 (3), (4) and (5); the resolver is unchanged (sha256 `9e8f4b95…88c3`).

## Deferred Issues

- Pre-existing tracked files under `eval/out/05-26-t1/` (7) make the plan's `git ls-files eval/out` check fail regardless of this plan; pending planner fix.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: src/lib/rag/lang/resolve-query-language.ts, tests/rag/lang/resolve-unspaced-tokens.test.ts, tests/rag/lang/resolve-query-language.test.ts
- FOUND commits: bb85f4fb6, 80429ed10, 3b321d5e8
- `eval/harness/query-llm-stats.mts` and `eval/harness/query-timeout-rule.mts` have no diff against the base.
