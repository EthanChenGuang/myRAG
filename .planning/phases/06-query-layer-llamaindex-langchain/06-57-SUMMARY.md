---
phase: 06-query-layer-llamaindex-langchain
plan: 57
subsystem: rag-query-layer
status: complete
tags: [query-layer, decompose, expand, language-guard, CR-01, WR-01, registration]
requires: ["06-48", "06-49", "06-51", "06-54"]
provides:
  - "rewriteReferenceLanguage / isOtherLanguage / normalizeForCompare (src/lib/rag/query/rewrite-language.ts)"
  - "detectScriptLanguage (src/lib/rag/lang/script-language.ts)"
  - "reference language as the language of transformer.decompose and transformer.expand (both frameworks)"
  - "stats tool kept_language_mismatch on the shared function; reference_other_n, same_reference_dropped_share"
  - "eval/decisions/06-query-timeouts-prereg.md Amendment 2 and the new stats-tool sha256 in section 8"
affects: ["06-50", "06-52", "06-55", "06-53"]
tech-stack:
  added: []
  patterns: ["one leaf module shared by guard, prompt wiring and metric", "script evidence from the registry via the detector itself"]
key-files:
  created:
    - src/lib/rag/query/rewrite-language.ts
    - src/lib/rag/lang/script-language.ts
    - tests/rag/query/rewrite-language.test.ts
  modified:
    - src/lib/rag/query/post-checks.ts
    - src/lib/rag/query/run-layer.ts
    - eval/harness/query-llm-stats.mts
    - eval/decisions/06-query-timeouts-prereg.md
    - tests/rag/query/post-checks.test.ts
    - tests/rag/query/run-layer.test.ts
    - tests/rag/query/query-llm-stats.test.ts
    - tests/rag-db/q06-decompose-guards.test.mts
decisions:
  - "CR-01 option c (owner A-16): reference = script evidence (Han letters, no other-script detection stopword, protected tokens removed) else gate.lang; guard exempts only the input's own wording"
  - "Orchestrator decision, then the revised plan: detectScriptLanguage lives in a new module (lang/script-language.ts; first committed as lang/script-evidence.ts and renamed in the review fixes); detect.ts and the language-confidence calibration stay byte-identical"
  - "Planner deviation (not an owner decision): decompose and expand prompts name the reference language instead of gate.lang"
metrics:
  duration: "about 2h"
  completed: 2026-12-02
estimate:
  tokens: 85000
actuals:
  tokens: 15051
  tasks: 3
  commits: 7
plan_head_before: 86c648169f593785bd1e0fbd0f5ec9cf8c53e455
plan_head_after: 8999ce791e23163d1d9ba713c2c5fa84e0605f62
---

# Phase 06 Plan 57: One reference language for decompose and expand (CR-01 option c, WR-01) Summary

The decompose/expand prompt, the A-13 language guard and the stats metric now share one function. `rewriteReferenceLanguage` removes the protected tokens from the request's own text. If what is left holds Han-script letters and no detection stopword of an other-script registry language, the reference is the Han-script language. Otherwise it is the resolver's `gate.lang`. `isOtherLanguage` no longer has the input-language exemption; the only item it never judges is one equal to the checked input (the query the transform rewrote: the request's text, or on a follow-up turn the condensed standalone query). The stats tool was registered again (Amendment 2) before any dub1 number, and its calls block was shown to be byte-identical.

## Inventory (Task 1, real code, eval pins: languages zh,en,it, primary en, no hint; routing by `needsRewrite`)

Counted with a throwaway script under `eval/out/06-57-inventory/` (not committed). The rule was run once as an inline re-implementation before any change, and once with the committed `rewriteReferenceLanguage` and `isOtherLanguage`. Both outputs are identical.

(a) Items whose reference differs from the golden item's language (routed = gate-routed to decompose or expand):

| golden language | items | under `gate.lang` alone | routed | under the new rule | routed | planning-time values |
|---|---|---|---|---|---|---|
| zh | 154 | 13 | 5 | 0 | 0 | 13 (5) / 0 — match |
| it | 200 | 38 | 14 | 38 | 14 | 38 (14) / 38 (14) — match |
| en | 217 | 0 | 0 | 0 | 0 | 0 / 0 — match |

- For all 38 `it` items the resolver falls back to `en` (source `primary`). Ids: it-ambiguous-001, it-exact-term-001, it-exact-term-002, it-multi-turn-001, it-multi-turn-002, it-table-003, xl-it-en-03, xl-it-en-04, xl-it-zh-01, xl-it-zh-02, it-selective-filter-002, it-selective-filter-004, it-injection-001, it-injection-002, it-multi-turn-006, it-small-talk-001, it-small-talk-003, xl-it-zh-05, it-cache-near-miss-001, it-cache-near-miss-002, it-identifier-near-miss-001..004, it-no-answer-011, it-no-answer-012, it-no-answer-014, it-no-answer-016, it-colloquial-term-001..005, it-implicit-condition-003, it-off-topic-context-003, it-off-topic-context-004, it-dom-no-answer-001, it-version-compare-001.
- Routed `it` fallbacks: 14, of which 13 go to decompose and 1 to expand. Ids: it-multi-turn-001 (expand), xl-it-en-03, xl-it-zh-02, it-selective-filter-002, xl-it-zh-05, it-identifier-near-miss-001..004, it-colloquial-term-001..005 (decompose). This plan leaves them as they are; they are reported here and are visible as `reference_other_n`.
- `zh-scoped-compound-004`, `-005` and `-006` each get the Han-script language, so the blocker `reference_rule_fixture_mismatch` was not raised.

(b) Scripted decompose and expand outputs of the base table for gate-routed golden items: 124 judged. The new rule drops 0 of them. The 06-49 rule with its exemption also dropped 0.

(c) Test cases that relied on the removed exemption: 1. It was measured by removing the exemption temporarily and running `tests/rag/query/` (924 cases) plus the four decompose/query-layer node test files. The case is `post-checks.test.ts` › "isOtherLanguage keeps an item in the language the same detector reads in the input". It was replaced by "isOtherLanguage judges an item in the input's detected language like any other; only the input's own wording is exempt (06-57)". No other pre-existing case was edited.

(d) Items whose reference under the new rule differs from `gate.lang`: 13 in all, 5 of them gate-routed, all `zh`, all 5 routed to decompose. This matches the planning-time values.
- All 13: xl-zh-en-01, xl-zh-en-02, xl-zh-it-02, zh-typo-002, zh-identifier-near-miss-011, zh-implicit-condition-002, zh-implicit-condition-003, zh-implicit-condition-004, zh-multi-step-calc-013, zh-multi-step-calc-014, zh-scoped-compound-004, zh-scoped-compound-005, zh-scoped-compound-006.
- Routed: zh-implicit-condition-003, zh-multi-step-calc-014, zh-scoped-compound-004, zh-scoped-compound-005, zh-scoped-compound-006.

## Detector file

06-57 detector: sha256=b4502b5b6aa3b3b9f9038786f3ee560cd31d88f773640297f6196cfc07f5c9b0; calibration=unchanged; restored=no

`git diff --stat f3ed3e0c -- src/lib/rag/lang/detect.ts eval/config/language-confidence-calibration.json` prints nothing; no commit of this plan touched either file, so nothing was restored.

## Planner deviation (not an owner decision)

06-57 deviation: prompt_language=reference; transforms=decompose,expand; owner_decision=none; changed_items=13; changed_routed=5

The decompose and expand prompts now name the reference language instead of `gate.lang`; since the 06-57 review fixes they do so only when the Han-script language is among the enabled languages and only when condense did not rewrite the turn, and every other decompose and expand prompt names `gate.lang` as before. This was the planner's own choice and goes beyond owner decision A-16, which covers only the guard and the stats metric. The owner has not decided the prompt part, and nothing records it as owner-approved. Plans 06-50 and 06-52 show it to the owner before their paid start steps (`START 06-50 DECOMPOSE LIVE RUN`, `START 06-52 DUB1 CALLS`). This plan made no paid call, and 06-CONTEXT.md was not edited by any commit of this plan.

## Stats tool and registration (Task 3)

06-57 calls block: identical; records=856
06-57 registration: stats_sha256=0d869b58af203648cf2ce064c1edf1ffc4b3d1fb36cca6601ac29770a0a8a6db; amended_before_measurement=yes; commit=8999ce791e23163d1d9ba713c2c5fa84e0605f62

- Before copy: the tool at f3ed3e0c, written to `eval/out/query-llm-stats.before-06-57.mts`. Synthetic record: `eval/out/06-57-stats/calls.jsonl`, 856 lines, 4 transforms × 214, region dub1, 2 to 3 errors and 2 to 3 timeouts per transform, no text. Both tools were run with `--drop-first 3 --limits condense=600,translate=600,expand=700,decompose=800`. `cmp` found the statistics file and the console output identical.
- The test "the calls block is unchanged by plan 06-57" pins these hashes: output sha256 261773ff185c0df4de118f2f0a5c71351732a41b1ca5c0922470cb494fd06e0a, console sha256 f11b1d2bac735449413b4cbbd4274bf0a3139dac98d35ed8446f0c5f2db036dd.
- The tool was changed in commit 55f136b51. The registration was amended later, in commit 8999ce791. The old stats sha256 c5226a01…3656 now appears only in the Amendment 2 section. The rule tool sha256 8d959daa…6e3d is unchanged and still in section 8. No `eval/reports/phase-06-live/dub1-query-llm-latency.json`, no `eval/decisions/06-query-timeouts.md` and no 06-52 SUMMARY exist. Pushing the amendment is the orchestrator's step.

## Commits

| Task | Commit | Type |
|---|---|---|
| 1 RED | 4866fddb1 | test |
| 1 GREEN | 880f9ec75 | feat |
| 2 RED | 2a0053fcf | test |
| 2 GREEN | cefcd4fb0 | feat |
| 3 RED | 76f92d9ca | test |
| 3 tool | 55f136b51 | feat |
| 3 registration | 8999ce791 | docs |

## Verification

| Check | Result |
|---|---|
| vitest `tests/rag/query/ tests/rag/cache/ tests/rag/v2/ tests/rag/lang/` + lang-detect/confidence/vectors + eval-route-query-layer + characterize-defaults | 143 files, 2398 passed, 3 skipped (pre-existing skips) |
| Task 2 vitest set (run-layer, rewrite-language, fake-query-llm, parity-off, characterize-defaults, config-hash-query, query-additions-key, prompt-render, subq-filters-prompt) | 120 passed, 3 skipped |
| node --test q06-decompose-guards, query-layer-tracer, query-layer-langchain, q62-completeness-tracer, q62-subq-filters-two-tenant, defaults-equal-phase3, defaults-equal-phase53 | 108/108 |
| node --test eval-query-layer-overlay, eval-live-query-llm, q62-compare-tenant, access-canary-matrix | 186/186 |
| `rag_eval.compare frameworks --fixtures --out eval/out/06-57-frameworks` | exit 0: "frameworks: ALL ZERO; 1 transform(s) differ; fused order 1 tie-only, 6 rank; 0 problem(s)" (same line as 06-54) |
| `rag_eval.phase_compare --spec eval/config/phase6-comparison.json --out eval/out/06-57-phase6` | PASS |
| legacy prechunked smoke `eval/out/06-57-legacy` | exit 0, `paired.all_zero` true |
| legacy ingest smoke `eval/out/06-57-legacy-ingest` | exit 0, `paired.all_zero` true |
| voice `q62-voice-no-translate` `eval/out/06-57-voice` | exit 0, `paired.all_zero` true (the absolute gate is report-only and FAILs as known, per plan 06.2-30) |
| `npx tsc --noEmit` | 0 errors (base 0) |
| check-language-literals, check-rag-boundary, check-zod-isolation, check-config, check-settings-classification | ok; no allow-list entry |
| `npm run gen:schemas` | no diff |
| no diff vs f3ed3e0c | eval/baselines, eval/reports, eval/config, eval/fixtures, prompts, hash-part, plan, transformer, contracts, env/config defaults, config UI, detect.ts, query-timeout-rule.mts and its test |

How Python was run: the main checkout's existing `eval/.venv` interpreter with `PYTHONPATH=<WT>/eval/src`. `rag_eval.__file__` was confirmed to resolve inside the worktree. No `uv sync` was run and nothing was installed.

## Deviations from Plan

1. **[Orchestrator decision, recorded at its request] `detectScriptLanguage` is in a new module.** It lives in `src/lib/rag/lang/script-evidence.ts`, not in `detect.ts`. The sha256 of `detect.ts` is a recorded input of `eval/config/language-confidence-calibration.json`, so editing `detect.ts` made two cases of `tests/rag/lang-confidence.test.ts` fail. The plan also forbids any diff under `eval/config`. `detect.ts` is byte-identical to 86c648169, the calibration file is untouched, and lang-confidence passes 8 of 8. The new module holds no script name: it takes the Han-script registry language to be whatever the detector assigns to the text's Han letters alone, and it reads the other-script packs' detection stopwords from the registry. Consequences: `rewrite-language.ts` imports `../lang/detect` and `../lang/script-evidence`, and the acceptance grep `detectScriptLanguage` in `detect.ts` does not apply. The coordinator said a revised plan will follow. (Superseded by item 6: the module is now `script-language.ts` and no longer calls the detector.)
2. **[Rule 1, test expectation] q06 mixed-script cases check that the scripted sub-questions lead the variants.** They do not check that the variant list equals the script exactly. For `zh-scoped-compound-006`, the D-04 completeness repair appends one sub-question for the scope the script omits (one required term), so that item has 4 variants and the script has 3. This is existing fixture behaviour. All 10 scripted sub-questions stay, in order, with no `language_dropped` count, under both frameworks.
3. **The layer-level CR-01 test passed before the Task 2 code change.** Task 1 already removed the exemption, and the reference for that input is the resolver's Italian, so the test was not red at the Task 2 RED step. It stays as a regression test. The Task 2 RED commit fails on the prompt-language cases and on the three q06 mixed-script cases plus the test-local-table case.
4. **The stats tool refuses a trace without `original`, `standalone` or `gate` with the message "traces line N: missing or invalid key query_plan".** It names the top-level key, as before, and not the nested one. The traces parser was not edited, which keeps the diff of the hash-frozen tool inside the parts the plan lists.
5. **The global check `test -z "$(git ls-files eval/out)"` was replaced by the planner with a per-plan scoped check.** The global form could not pass in this checkout: seven files under `eval/out/05-26-t1/` were committed before this plan (b4f59e18d). The planner replaced it (plan/06-gap-46b @ d1615b49) with `git ls-files -- 'eval/out/*06-57*'`, which must print nothing. It prints nothing at the close-out on `exec/06-gap-46`: no file of this plan under `eval/out` is tracked (`git diff --name-only 86c648169 HEAD -- eval/out` is empty as well).

6. **[Review fix, IN-03: plan conformance] The helper module was renamed and its rule brought to the revised plan.** The first execution committed `src/lib/rag/lang/script-evidence.ts`, which found the Han-script pack by asking the detector (`detectLanguageWithConfidence` of the text's Han letters). The revised plan names `src/lib/rag/lang/script-language.ts` and a rule read from the registry alone. Fix (commit 63749596c): `git mv` to `script-language.ts`, imports in `rewrite-language.ts` and `tests/rag/query/rewrite-language.test.ts` updated. `detectScriptLanguage` now imports only from `./registry`: each pack's own `script` value is compiled on its own as a Unicode script property in a `u` regex (a rejected value is left out, nothing throws), the Han-script pack is the first pack in registry order whose property matches a Han-script letter of the text, and a pack of another script is one whose `script` value differs from that pack's. The module's only script-specific element is the Han letter class `detect.ts`, `confidence.ts` and `resolve-query-language.ts` already use. Three tests added: the helper and the detector name the same pack for Han-only text; a registry copy without its Han-script pack gives null and the reset restores it; a registry copy with a first pack whose `script` is a value the regex engine rejects still gives the Han-script language. Every existing `rewriteReferenceLanguage` case passes unchanged; `detect.ts` and the calibration file stay byte-identical to f3ed3e0c.
7. **[Review fix, IN-05] The q06 mixed-script cases now compare the whole variant list.** `zh-scoped-compound-004` and `-005` must give exactly their scripted sub-questions, `-006` exactly its scripted ones plus its one completeness repair (deterministic, same under both frameworks). This replaces the prefix check of item 2 (commit dd171511b).
8. **[Review fix, IN-01, IN-06] Wording.** The `isOtherLanguage` docstring now says the never-judged item is the checked input, which on a follow-up is the condensed standalone query, not the user's own wording. Item 2 above no longer quotes fixture text.

9. **[Executor deviation; orchestrator decision after review 06-57 (WR-01, option a), not an owner decision] The Han-script reference only for an enabled language.** `rewriteReferenceLanguage` takes the deployment's enabled languages as an optional fourth argument: script evidence counts only when the Han-script language is enabled, otherwise the resolver's `gate.lang` stays. `runQueryLayer` passes the languages it already resolved through `getLanguageSettings` (`resolved?.enabled`; languages unconfigured: nothing excluded, as before). A monolingual deployment, or one without the Han-script language, keeps `gate.lang` in the decompose and expand prompts and in the guard (AGENTS.md section 6). Han letters inside paths or identifiers that are not protected tokens still count as evidence, subject to this check. Of owner decision A-21 only (4) touches this item: Han-letter evidence counts subject to this enabled-language check; the check itself is the orchestrator's decision, recorded as such in the last section of 06-CONTEXT.md. Tests: `run-layer.test.ts` with en only, en,it and zh,en,it enabled (prompt and guard), `rewrite-language.test.ts` for the argument (commit 444f335b8).
10. **[Executor deviation; orchestrator decision after review 06-57 (WR-02, option b), not an owner decision] On a condensed turn decompose and expand use `gate.lang`.** When condense rewrote the query (`condensed !== null`), the standalone query decompose and expand rewrite was written in `gate.lang`, so both are asked for, and checked against, `gate.lang`. Condense itself is unchanged; a pass-through or skipped condense keeps the reference of the request text. The pinned run-layer test "a follow-up condensed into another language keeps the reference of the original request text" was replaced by two cases: the condensed turn in `gate.lang` (English sub-questions kept, no count) and the pass-through turn on the script reference (commit 89d845378).
11. **[Executor deviation; orchestrator decision after review 06-57 (IN-02), not an owner decision; of owner decision A-21 only (1), which keeps the zero-kept term of G3, touches it] The guard judges completeness repairs.** A sub-question the D-04 repair adds is checked with `isOtherLanguage` against the same reference, threshold and checked input as the model's own; one in another language is dropped and counted as `language_dropped`. Chosen over excluding repairs from the metric, because the stats tool cannot tell a repair from a model sub-question in a trace without being edited. The stats tool already judges every kept `sub_question` variant with the same function, so `kept_language_mismatch` no longer counts a repair the guard never judged. `completeness.ts` is unchanged (commit 39ef29039).

Recount under the eval pins after items 9 to 11 (zh,en,it enabled, primary en, no hint; condensed turns taken at `gate.lang`): changed_items=13, changed_routed=5, the same 13 ids and 5 routed ids as inventory (d); none of the 13 has a conversation, so no condensed turn is among them. The deviation line above is unchanged.

Stats tool after items 9 to 11: not edited (sha256 0d869b58af203648cf2ce064c1edf1ffc4b3d1fb36cca6601ac29770a0a8a6db; rule tool 8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d). It still calls `rewriteReferenceLanguage(plan.original, plan.gate.protected_tokens, plan.gate.lang)` with no enabled languages and no condensed flag. Its reference equals the guard's on every trace where the Han-script language is enabled and the turn was not condensed with a script reference other than `gate.lang`. Under the eval pins and the golden set no item can reach either difference (zh is enabled; 0 of the 13 items has a conversation). Outside the eval pins, a trace from a deployment without the Han-script language, or a condensed Han-script follow-up whose `gate.lang` is another language, would be counted against the Han-script language by the tool and against `gate.lang` by the guard. Closing that by construction needs the tool to read the enabled languages and whether the turn was condensed; that is an edit of the registered tool and was not made.

## Amendment 3 (orchestrator decision, 2026-12-02, before any measurement)

Orchestrator decision (option 2): "Amendment 3". The stats tool is edited so `summarizeDecompose` reaches the guard's reference language by construction. This supersedes the paragraph "Stats tool after items 9 to 11" above, which left the tool unedited.

The fixed line `06-57 registration 3:` of this amendment, with the full registration commit, is in the section "Post-review alignment" below.

- Precondition: `git log --all --oneline` prints nothing for `eval/reports/phase-06-live/dub1-query-llm-latency.json` or for `eval/decisions/06-query-timeouts.md`, so no `dub1` file exists on any ref.
- Tool (commit b30dd226e): `traceRewriteLanguage` mirrors `runQueryLayer`'s `rewriteLanguage`:
  - when the plan's `standalone` differs from its `original` (a condensed turn; `checkCondensed` makes that equivalent to `condensed !== null`), it is `gate.lang` (WR-02, 89d845378);
  - otherwise it is the shared `rewriteReferenceLanguage` with the enabled languages, then `gate.lang` for a non-plan language (WR-01, 444f335b8).
- Enabled languages (`traceEnabledLanguages`): they come from each trace's own `effective_config.rag_env` (`RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`). The tool reads them through the shared `normalizeLanguageSettings` and the registry, as `getLanguageSettings` does. They are none, which excludes nothing, as in the layer, when the variables are blank or invalid, when there is no primary or no plan language, or when the plan has no `language_detection` (the layer's `resolved` was null).
- No `--enabled-languages` option was added: `RagTraceSchema` requires `effective_config`, and the eval pins set both variables, so the trace carries them. The new optional `reference` block (`enabled_languages`, `enabled_items`, `unconfigured_items`, `condensed_items`) records what was used. Matched traces with different enabled sets exit 2. Every key name plan 06-50 registers on is unchanged.
- Registration: commit 430a6032a adds "Amendment 3 (before any measurement), 2026-12-02" to `eval/decisions/06-query-timeouts-prereg.md`, and section 8 now names `7f5af7bf…f5b9`; the old hash was `0d869b58…a8a6db`. The rule tool `query-timeout-rule.mts` is unchanged at `8d959daa…6e3d`.
- Calls block: identical over 856 records (214 per transform × 4 transforms, numbers only). The tool at ecc3cfbb5 (copied to the scratchpad with resolved imports) and the edited tool were run with `--drop-first 3 --limits condense=600,translate=600,expand=700,decompose=800`. `cmp` found the statistics files and console outputs identical; the statistics file's sha256 is `261773ff…e0a`, as pinned by the test "the calls block is unchanged by plan 06-57 and by Amendment 3".
- Tests:
  - `query-llm-stats.test.ts`: enabled-language exclusion (the Han-script language not enabled → `gate.lang`; monolingual; all enabled → script reference); six unconfigured cases; condensed → `gate.lang` and pass-through → script reference; the `reference` block in the file and on the console; mixed enabled sets → exit 2.
  - The table test's oracle now computes the reference as the guard does after WR-02, with two non-condensed cases added. Its case 3 is condensed and failed against the 3-argument oracle as expected; no case was removed.
  - `run-layer.test.ts`: six agreement cases run the real layer and feed its plan, settings and stage counts to the tool. The tool's reference equals the language named in the decompose prompt, `kept_language_mismatch` is 0, and dropped plus kept equals the questions. The ecc3cfbb5 reference differs in exactly the en-only, en,it and condensed cases, where it would have counted both kept sub-questions.

Recounts under the eval pins with the real code (zh,en,it enabled, primary en). These are in-process fixture runs with the scripted fake query LLM, layer on, both frameworks: `rag_eval.compare frameworks --fixtures --work eval/out/amendment3-frameworks-work --out eval/out/amendment3-frameworks`, which printed "frameworks: ALL ZERO; 1 transform(s) differ; fused order 1 tie-only, 6 rank; 0 problem(s)". There are 571 traces per framework. The stats arguments are those of plan 06-50 (compound,scoped_compound / multi_step_calc,version_compare,multi_turn / 4); outputs are in `eval/out/amendment3-stats/`. The resolver is this branch's (06-58 is not merged here).

| | llamaindex | langchain |
|---|---|---|
| decompose.kept_language_mismatch | 0 | 0 |
| expand.kept_language_mismatch | 0 | 0 |
| expand.items_ok / language_dropped_items | 4 / 0 | 4 / 0 |
| decompose groups compound n, split, at_cap | 31, 1, 0.354839 | 31, 1, 0.354839 |
| decompose groups non_compound n, split, at_cap | 48, 0, 0 | 48, 0.020833, 0 |
| decompose groups excluded n, split | 30, 0.6 | 30, 0.6 |
| protected_token_lost_items / unmatched_traces | 0 / 0 | 0 / 0 |
| reference: enabled items / unconfigured / condensed | 571 / 0 / 22 | 571 / 0 / 22 |
| G3 zh: n, reference_other_n, population, same_reference_dropped_share | 38, 0, 38, 0 | 38, 0, 38, 0 |
| G3 it: n, reference_other_n, population, same_reference_dropped_share | 40, 13, 27, 0 | 40, 13, 27, 0 |

- The decompose, expand and language blocks equal those of the tool at ecc3cfbb5 on both frameworks; the files differ only by the new `reference` block, and the console only by its one line. No trace's reference differs from the ecc3cfbb5 reference: the 22 condensed turns all have a script reference equal to `gate.lang`.
- changed_items=13, changed_routed=5 on both frameworks, the same ids as inventory (d). Routed: zh-implicit-condition-003, zh-multi-step-calc-014, zh-scoped-compound-004, zh-scoped-compound-005, zh-scoped-compound-006.
- G3 populations (decompose-routed and decompose-ok items whose reference is their own language): zh 38 of 38, it 27 of 40. The 13 `it` items with another reference are xl-it-en-03, xl-it-zh-02, it-selective-filter-002, xl-it-zh-05, it-identifier-near-miss-001..004 and it-colloquial-term-001..005, the decompose-routed ids of inventory (a).

## Post-review alignment (orchestrator decision after review 06-57, 2026-12-02; not owner decisions)

06-57 review fixes: wr01=enabled_only; wr02=condensed_gate_lang; in02=guard_judges; decided_by=orchestrator_after_review; owner_decision=none
06-57 registration 3: stats_sha256=7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9; amended_before_measurement=yes; commit=430a6032a84df7862b7391bda597fbb0b4611aa7

- WR-01, WR-02 and IN-02 are orchestrator decisions after the code review, recorded as such in the last section of 06-CONTEXT.md; none of them is an owner decision. Of owner decision A-21 only (1), the kept zero-kept term of G3, and (4), Han-letter evidence subject to the enabled-language check, touch them. Fix commits: WR-01 444f335b8d7bc247ae61910fb943be5c56f5ca71, WR-02 89d84537872bcfdb87a70bd94cc90be0daeed9bc, IN-02 39ef290392e2c71abbc9d53a1370936377caaa07.
- Stats tool changed in commit b30dd226ebdeda0c5af152475c9ecffd34564992; Amendment 3 registered in commit 430a6032a84df7862b7391bda597fbb0b4611aa7, the last commit touching `eval/decisions/06-query-timeouts-prereg.md` and later than every commit of this plan touching `src` or `eval/harness`. Section 8 holds exactly two sha256 values (stats tool `7f5af7bf…f5b9`, rule tool `8d959daa…6e3d`); the Amendment 2 sha256 `0d869b58…a8a6db` stands only in the Amendment 2 and Amendment 3 sections. The heading is `### Amendment 3 (before any measurement), 2026-12-02`. The registration file was not edited at the close-out.
- Calls block compared again at the close-out against the tool at f3ed3e0c (the plan's base; the Amendment 3 record above compared against ecc3cfbb5): the f3ed3e0c tool, with its imports resolved to absolute paths, and the current tool were run on a synthetic record of 856 calls (214 per transform × 4 transforms, region `dub1`, 3 `error` and 3 `timeout` per transform, numbers only) with `--drop-first 3 --limits condense=600,translate=600,expand=700,decompose=800`. `cmp`: statistics file identical (sha256 683e1524b3fe063588cf817cdde3dd5eae14020e776f33bfa60a1ee2bee54fc5) and console output identical (sha256 b0c5e8feee027a35879cca4eef52478b6abfc5c293a6baa8c94f453a994153c2). The line `06-57 calls block: identical; records=856` holds. (This record is not the one the calls-block test pins, so its hashes differ from `261773ff…e0a`.)
- Parity on the final code (`exec/06-gap-46` @ ba87cfc4a, outputs under `eval/out/` with the prefix `06-57-fix-`, fixture runs only, no model host called):

| Run | Result line |
|---|---|
| `rag_eval.compare frameworks --fixtures --out eval/out/06-57-fix-frameworks` | exit 0: "frameworks: ALL ZERO; 1 transform(s) differ; fused order 1 tie-only, 6 rank; 0 problem(s)" |
| `rag_eval.phase_compare --spec eval/config/phase6-comparison.json --out eval/out/06-57-fix-phase6` | exit 0: "[Phase Compare] PASS: eval/out/06-57-fix-phase6/comparison.json" |
| legacy prechunked smoke `eval/out/06-57-fix-legacy` (baseline `fixture-baseline.json`) | exit 0, "gate: PASS (9 skipped)", absolute gate PASS; `paired.all_zero` true |
| legacy ingest smoke `eval/out/06-57-fix-legacy-ingest` (baseline `fixture-ingest-baseline.json`) | exit 0, "gate: PASS (10 skipped)", absolute gate PASS; `paired.all_zero` true |
| voice `q62-voice-no-translate` `eval/out/06-57-fix-voice` | "gate: PASS (9 skipped)"; absolute gate FAIL in report mode, exit code unchanged (known, plan 06.2-30); `paired.all_zero` true |
| off-identity: vitest `parity-off`, `characterize-defaults` (with the rest of the Task 2 vitest set) | 9 files, 134 passed, 3 skipped |
| off-identity: node --test `defaults-equal-phase3`, `defaults-equal-phase53` (with the rest of the Task 2 node set) | 108 tests, 108 pass, 0 fail |

No fixture slice moved, so the blocker `fixture_slice_moved` was not raised. `npm run gen:schemas` left no diff.

- Verify blocks at the close-out, each check run on its own: Task 1, 12 of 12 pass (vitest 13 files, 273 passed; `calibrate-language-confidence.mts --check` up to date; detector sha256 as recorded); Task 2, 16 of 16 pass (outputs under the `06-57-fix-` prefix instead of `06-57-`); Task 3, 22 of 22 pass (vitest 3 files, 69 passed). The global check `test -z "$(git ls-files eval/out)"` was not run (replaced by the planner, deviation 5); the scoped check `git ls-files -- 'eval/out/*06-57*'` prints nothing.
- Open for planning: the acceptance criterion `grep -c "loadPinnedEvalEnv" eval/harness/query-llm-stats.mts` >= 1 gives 0. The tool takes the enabled languages from each trace's `effective_config.rag_env`, as recorded in the Amendment 3 section above, not from `loadPinnedEvalEnv`. The registered tool was not edited at the close-out.
- A-23 disposition (orchestrator, 2026-12-02; not an owner decision): the `loadPinnedEvalEnv` criterion giving 0 is accepted as equivalent by override (A-23 (2) in `06-CONTEXT.md`), on the verifier's reasoning in `06-GAP46B-VERIFICATION.md`: run configs cannot set `RAG_SUPPORTED_LANGUAGES` or `RAG_PRIMARY_LANGUAGE`, and every trace carries `zh,en,it` / `en`. No Amendment 4 and no tool edit; the stats tool sha256 stays `7f5af7bf…f5b9`.

## Known Stubs

None.

## Self-Check: PASSED

- Files present: src/lib/rag/query/rewrite-language.ts, src/lib/rag/lang/script-language.ts, tests/rag/query/rewrite-language.test.ts.
- Commits 4866fddb1, 880f9ec75, 2a0053fcf, cefcd4fb0, 76f92d9ca, 55f136b51 and 8999ce791 are ancestors of HEAD.
