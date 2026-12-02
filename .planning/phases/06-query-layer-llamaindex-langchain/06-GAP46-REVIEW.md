---
phase: 06-query-layer-llamaindex-langchain
reviewed: 2026-12-02T18:55:00Z
depth: standard
scope: "git diff 63e89e9d..bfd68ada (plans 06-47, 06-48, 06-49, 06-51, 06-54), .planning/ excluded"
files_reviewed: 22
files_reviewed_list:
  - src/lib/rag/query/llm.ts
  - src/lib/rag/query/post-checks.ts
  - src/lib/rag/query/run-layer.ts
  - src/lib/rag/query/hash-part.ts
  - src/lib/rag/query/langchain/index.ts
  - src/lib/rag/query/llamaindex/decompose.ts
  - src/lib/rag/query/llamaindex/expand.ts
  - src/lib/rag/query/prompts/render.ts
  - src/lib/rag/query/prompts/llamaindex.subq.v2.json
  - src/lib/rag/query/prompts/shared.decompose-rules.v1.json
  - eval/harness/live-query-llm.mts
  - eval/harness/run-eval.mts
  - eval/harness/run-smoke.mts
  - eval/harness/query-llm-stats.mts
  - eval/harness/query-timeout-rule.mts
  - eval/decisions/06-query-timeouts-prereg.md
  - eval/fixtures/query-llm/transforms.json
  - eval/src/rag_eval/baseline.py
  - eval/tests/test_baseline.py
  - README_RAG_PIPELINE.md
  - AGENTS.md
  - tests/helpers/live-query-llm-run.mts
findings:
  critical: 1
  warning: 4
  info: 7
  total: 12
  necessity: 0
status: issues_found
---

# Phase 06 (gap plans 06-47, 06-48, 06-49, 06-51, 06-54): Code Review Report

**Reviewed:** 2026-12-02T18:55:00Z
**Depth:** standard
**Files Reviewed:** 22 source and doc files (the test files were read only to check what they assert)
**Status:** issues_found

## Summary

I read the five PLAN.md and SUMMARY.md files and then reviewed every non-planning file in `63e89e9d..bfd68ada`. These offline suites pass on the branch: `live-query-llm`, `llm`, `query-llm-stats`, `query-timeout-rule`, `post-checks`, `decompose`, `expand`, `framework-parity`, `prompt-render` and `config-hash-query` (178 tests). No network call was made.

Checks that came out clean:

- **T-06-96 (text and key leakage).** The per-call record has nine fixed keys and no text. `QueryLlmError` messages name only the transform and the kind. The live key travels only through the `apiKey` closure. It is never logged or written, and the placeholder `proxy-injected` is used when no key is set. The stats tool and the rule tool echo only key names and line numbers in their errors. I found no path that writes query, prompt or key text to `query-llm-calls.jsonl`, `query-llm-usage.json`, the stats output or the console.
- **Cap concurrency (06-47).** The cap is checked and `sent` is incremented synchronously, before the first `await`, so calls running in parallel cannot pass the cap together. A capped call throws a `QueryLlmError` and is never answered by the fake. After a stop the item loop breaks, `report.json` is not written, and the run exits 20 or 21. The refusals for CI, `--base-url`, `--baseline`, `--cache-pairs`, `--phase52`, the langchain framework and a layer that is off are all in place. A throwing LangChain factory is installed as a last fail-closed layer.
- **Off and legacy identity.** `onUsage` sits behind `if (options.onUsage)`, `deps.ts` is unchanged, and the hash input of a run without the flag is the same key for key. The new prompt versions enter only `queryLayerHashComponent`, which is used only with the layer on.
- **06-54 rule block.** Both frameworks call `renderDecomposeRules`, so the text is the same bytes in both. The order (template, suffix, rule block, addendum) matches the plan. No user text enters the block, and query escaping is unchanged.
- **06-51 rule.** R1 to R5 reproduce the plan's formulas and the worked example. Both frozen sha256 values match the files at `bfd68ada`.

The main problem is the 06-49 deviation. The language guard also keeps any item in the input's "confidently" detected language, but it does not apply the confidence threshold to the input. As a result it keeps exactly the drift that A-13 asks it to drop, for the short or ambiguous queries where the D-17 resolver chose another language (CR-01, reproduced below). The same deviation makes the 06-48 metric `kept_language_mismatch`, which gate G3 of plan 06-50 reads, disagree with the guard (WR-01).

**Frozen-hash note (06-51 prereg §8):**

- No finding below requires a change to `eval/harness/query-timeout-rule.mts`.
- The only finding about `eval/harness/query-llm-stats.mts` that is a real defect (WR-01) can be fixed in `post-checks.ts` instead. Fixing it in the stats tool would need a hash update in the prereg.
- WR-02 is a defect in the frozen sample plan. It can be fixed in the prereg text alone (no code hash change), or through `min_ok_calls` in the rule tool (hash change). Either way it must be done before any dub1 number exists.

## Critical Issues

### CR-01: The A-13 language guard keeps confident drift whenever the input is only weakly in that language (06-49 deviation, no threshold on the input)

**File:** `src/lib/rag/query/post-checks.ts:66-75` (`isOtherLanguage`)
**Issue:** The deviation keeps an item when `detectLanguageWithConfidence(input)` is `confident` and has the same language as the item. `confident` only means "stopword margin > 0". The input's confidence is not compared with `language_confidence_threshold`, while the item's confidence is. The D-17 resolver (`src/lib/rag/lang/resolve-query-language.ts:88-104,121`) does apply that threshold, and it also refuses short (three words or fewer) and code-dominated text. When it refuses, it falls back to the previous turn, the UI language or the primary language. So `gate.lang` differs from the input's detected language in exactly the cases where the input detection is weak, and those are the cases where the exemption fires.

I reproduced it offline with the shipped detector and the default limits. The input `prezzo X-200 for 2024` is detected as `{en, confident: true, confidence: 0.5}`, below 0.6. With `gate.lang = 'it'` (for example an Italian conversation, resolver source `previous_turn`), two English sub-questions (confidence 0.89) are both kept:

- `isOtherLanguage(sub, 'it', 0.6, input)` returns `false`. Without the input it returns `true`.
- `checkSubQuestions` returns both sub-questions as kept, `skipped: []`.

Two other paths open the same hole:

- The `input` passed to the guard is `standalone`, the condensed query. Condense output is not language-checked (06-49 truth 2). If condense drifts, every sub-question and expansion in the drifted language is exempted.
- The SUMMARY says the deviation "only keeps more items" and that "real drift (a zh or it input with an English sub-question) still differs from both and is dropped". The repro shows the second claim is false for weakly detected inputs.

This contradicts the owner decision A-13 ("another language than the request's language (`gate.lang`) is dropped"), and the deviation was taken without the owner's sign-off.

**Fix:** Narrow the exemption to the case that motivated it: the gate's 30% CJK share disagreeing with the registry's 20% Han share on mixed-script queries. Either of these works:

```ts
// option A: the input's own language must clear the same bar as the item, and be Han-script (the 06-49 motivating case)
if (input !== undefined) {
  const own = detectLanguageWithConfidence(input);
  if (own.confident && own.language === detected.language && own.confidence >= threshold) return false;
}
```

Option A alone does not keep `zh-scoped-compound-004..006`: a Han share between 20% and 30% gives a confidence of 0.5 to 0.56. Option B is therefore cleaner. Pass the guard the language that the *registry* detector or the resolver assigned to the query, the same source D-17 uses, instead of `gate.lang` plus an ad hoc exemption. Then drop the exemption and record the choice as an owner question. Add a regression case with a weak-English input, `language: 'it'` and confident English sub-questions that must be dropped.

## Warnings

### WR-01: `kept_language_mismatch` (06-48), which gate G3 of 06-50 reads, contradicts the 06-49 guard, so G3 can fail on behaviour the guard keeps on purpose

**File:** `eval/harness/query-llm-stats.mts:381-385, 403-447` (frozen file); `src/lib/rag/query/post-checks.ts:66-75`
**Issue:**

- `summarizeDecompose` counts a kept `sub_question` or `expanded` variant as a mismatch when the detector assigns it, confidently and at or above the threshold, to a language other than `query_plan.language` (which is `gate.lang`, `plan.ts:94`).
- The guard deliberately keeps such items when they match the input's language. The file's own comment at lines 406-407 admits this.
- The 06-49 SUMMARY records 10 such kept zh sub-questions in the fixture (`zh-scoped-compound-004..006`, category `scoped_compound`, which plan 06-50 puts in its compound group).
- The 06-50 pre-registration text fixes G3 as `(.decompose.kept_language_mismatch + .expand.kept_language_mismatch) == 0`.

A live run in which the model writes those sub-questions in zh (the input's script) therefore fails G3, even though the guard behaved as designed. Conversely, if CR-01 is fixed by aligning the guard's reference language, the metric must use the same reference, or the two will drift again.

**Fix:** Make the guard and the metric use one rule. The preferred way is to fix CR-01 in `post-checks.ts` (option B) and keep the stats tool as is, so no hash update is needed. If the exemption stays, the stats tool must apply the same `isOtherLanguage` (import it from `post-checks.ts` rather than duplicating it). That changes `query-llm-stats.mts`, so its sha256 in `eval/decisions/06-query-timeouts-prereg.md` §8 must be updated before any dub1 measurement, together with a note on why it changed.

### WR-02: The frozen sample plan (203 calls, drop 3) together with `min_ok_calls: 200` tolerates zero failed calls, so the 5% allowance can never be used

**File:** `eval/decisions/06-query-timeouts-prereg.md` §6 ("203 calls per transform; the first 3 are dropped, leaving 200"); `eval/harness/query-timeout-rule.mts:46-47,365-366` (frozen)
**Issue:**

- After the warm-up drop, 200 calls remain per transform, and `proposeQueryTimeouts` requires `row.ok >= 200`.
- A single `error` or `timeout` (an OpenRouter 429 or 5xx, or an `invalid_output` from the nano model, which the harness records as `error`) leaves 199 `ok` calls. `propose` then exits 3 with `measurement_insufficient <transform> too_few_ok`.
- The "at most 5% failed" requirement is unreachable dead weight under this sample plan.
- The prereg freezes both the rule and the sample plan and allows no re-run, so a single transient error during plan 06-52 forces either a rule change after a dub1 number exists (prohibited) or an unregistered re-run.

**Fix:** Do this before 06-52 measures anything. Amend the sample plan in the prereg so it leaves room for the 5% allowance, for example 213 calls per transform (3 warm-up plus 210 sent, so up to 10 failures still leave 200 `ok`). Alternatively state "send until 200 `ok` after the warm-up, at most 211 sent". The prereg md is not hash-frozen. Changing `min_ok_calls` instead would change the code and its frozen sha256.

### WR-03: The "never gated" guarantee is enforced only inside `run-smoke` and `record-reports`; `rag_eval.gate` and the other report consumers accept a live report

**File:** `eval/harness/run-eval.mts:1112-1113` (the comment "never shares a hash with a fixture run, so it can never be gated against one"); `eval/src/rag_eval/gate.py:811-822`
**Issue:**

- A live run that completes without a stop writes a normal `report.json` (exit 0, `gate = false` only skips the automatic gate).
- `python -m rag_eval.gate --report <live>/report.json --baseline eval/baselines/fixture-baseline.json ...` gates it without complaint. `gate.py` never compares `run_config_hash` (I grepped it), so the `query_llm` hash marker enforces nothing.
- The same holds for `phase_compare`, `ship_check`, `regression` and the other readers of `report.json`.
- The 06-47 prohibition is "MUST NOT let a live query-LLM run be gated against a baseline". The code comment claims a guarantee that does not exist.

**Fix:** Apply the `baseline.py` check in `gate.py` as well: refuse with exit 2 when `args.report.parent / "query-llm-usage.json"` exists. Better, write a marker into the report itself, for example a `live_query_llm: true` field that the runner copies from `run.json`, so a copied `report.json` is still refused. Correct the comment in `run-eval.mts` to say what the hash marker actually does.

### WR-04: Live and fixture runs share out directories without clearing them, which leaves stale `report.json` or stale `query-llm-*` files

**File:** `eval/harness/run-eval.mts:1260-1266`; `eval/harness/run-smoke.mts:317`; `AGENTS.md` (the live-run line omits `--out`)
**Issue:** No run clears its out directory, and the default is `eval/out/smoke`, which the AGENTS.md command line leads to because it gives no `--out`. Three failure modes follow:

1. **Stopped live run over an old fixture run.** A live run stopped at the cap (exit 20) in a directory that already holds an earlier fixture `report.json` and `gate.json` leaves those files next to the new partial `traces.jsonl` and `run.json`. The README promise "neither stop ... writes `report.json`" holds, but the directory still holds one, and it belongs to another run.
2. **Fixture run over an old live run.** A later fixture smoke run into the same directory keeps the stale `query-llm-usage.json`, so `rag_eval.baseline record-reports` refuses legitimate fixture reports from then on.
3. **Stale call records.** A stale `query-llm-calls.jsonl` stays next to fixture traces, and `query-llm-stats --calls <dir>/... --traces <dir>/...` then mixes two runs. Only the calls file is hashed, so nothing ties it to the traces.

**Fix:** In `runEval`, when `liveQueryLlm` is set, delete `report.json`, `report.md`, `gate.json`, `gate.md` and the two `query-llm-*` files from `outDir` before the run, or refuse a non-empty out directory. When the option is not set, delete any `query-llm-calls.jsonl` and `query-llm-usage.json`. Put `--out eval/out/<name>` in the AGENTS.md line.

## Info

### IN-01: The rule block contradicts rule 4 of the shared suffix in the same decompose prompt

**File:** `src/lib/rag/query/prompts/shared.decompose-rules.v1.json:6`; `src/lib/rag/query/prompts/shared.suffix.v1.json:6`
**Issue:** The suffix, which still precedes the rule block, says "4. If the query is already standalone, or is not compound, return it unchanged." The new block then says "2. Otherwise return an empty list; do not restate or rephrase a question that asks for one thing." Both outcomes end as "not compound" in the post-checks, so retrieval is unaffected. However, the model gets contradictory instructions in the prompt that is meant to reduce over-splitting, and both blocks also state the item limit.
**Fix:** In a later version of the rule block, say explicitly that the block replaces suffix rule 4 for decomposition (for example "For decomposition, rule 2 below replaces 'return it unchanged'"). Alternatively, give decompose its own suffix variant. `shared.suffix` was off-limits in 06-54, so this needs its own plan.

### IN-02: A lone sub-question with a stripped filter (switch off) bypasses the single rule

**File:** `src/lib/rag/query/llamaindex/decompose.ts:122-129,137-142`
**Issue:** With `RAG_QUERY_SUBQ_FILTERS` off, the lenient parse still sets `carriesFilter: true` for an object item. The filter is then stripped (P-18), but `perQuestionChecks` still treats the question as "filtered" and does not apply the single rule. The result is a one-element decomposition (a rewrite of the question) that the single rule exists to prevent. The SUMMARY documents this as intended. The Phase 6.2 rationale (the filter makes the lone question useful) does not hold when the filter is discarded.
**Fix:** Pass `carriesFilter: specs.map((s) => input.subqFilters !== undefined && s.carriesFilter)`.

### IN-03: One more item is sent after the cap is spent

**File:** `eval/harness/live-query-llm.mts:204-218`; `eval/harness/run-eval.mts:1545-1547`
**Issue:** The stop is set only when a call *past* the cap is attempted. If the cap is used up exactly at the end of an item, the loop still sends the next item. Its query-LLM calls are recorded as `capped` (nothing is paid), and the item runs degraded before the loop breaks. The 06-47 truth says "the harness sends no further item". No money is spent, but `traces.jsonl` gets one more degraded trace.
**Fix:** Acceptable as is. Alternatively, before sending an item, break when `live.callsRemaining() === 0` and record the stop as `cap_reached`.

### IN-04: `onUsage` is also called for calls that end in `invalid_output`

**File:** `src/lib/rag/query/llm.ts:140-150`
**Issue:** The observer runs right after `generateText` and before `result.output` is read and before the schema check. A response that fails output parsing or `safeParse` has already reported its usage, so the live record shows `outcome: error` with token counts. This is desirable for cost accounting. It contradicts the field comment ("called once after the model answered" is accurate, but the 06-47 plan wording is "after a successful call") and the plan's test intent ("no observer is called for a failed ... call").
**Fix:** Align the plan or comment wording: the observer reports billed tokens, including for invalid outputs.

### IN-05: `share_within` keys collide when a global limit and a per-transform limit have the same value

**File:** `eval/harness/query-llm-stats.mts:297-301` (frozen; not a defect that affects the rule tool, so no hash update is needed)
**Issue:** `--limits 600,condense=600` (or two entries with the same ms) writes `share_within["600"]` twice, and the last entry wins silently. The values are identical, so nothing is wrong today, but the `limits` array in the output then lists two entries for one key.
**Fix:** Reject duplicate `(transform, ms)` pairs in `parseLimits` the next time the file may change.

### IN-06: The condense sample cycles 27 conversations about 7.5 times each

**File:** `eval/decisions/06-query-timeouts-prereg.md` §6
**Issue:** The p95 for condense is measured on repeated identical prompts. If the provider caches prompts or responses, repeated requests can be faster than first-seen ones, which biases the measured latency (and so the timeout) downwards. Nano condense prompts are probably below the size where OpenAI's prompt caching applies, so this is a judgment call, not a proven defect.
**Fix:** Note it as a known limitation in the prereg, or report the p95 of the first 27 calls next to the full p95 (descriptive only; the rule stays as registered).

### IN-07: The guard, dedupe and single rule change layer-on retrieval with no change to the retrieval-config hash at 06-49

**File:** `src/lib/rag/query/post-checks.ts`; `src/lib/rag/query/hash-part.ts`
**Issue:** At the 06-49 merge (before 06-54), layer-on retrieval behaviour changed while the retrieval-config hash and the semantic-cache key stayed the same, as the plan required. Cached layer-on answers from before the merge could therefore be served under the new rules. In the reviewed range 06-54 then bumps the prompt versions, so the combined state does change the hash. A deployment cut between the two merges would not.
**Fix:** None needed for `bfd68ada`. For future guard changes, consider a `post_checks` version entry in `queryLayerHashComponent`.

---

_Reviewed: 2026-12-02T18:55:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes applied

Applied on 2026-12-02 on branch `exec/06-gap-46`, in the main checkout (no worktree), one commit per finding. No network call to a model host, no live database, no switch default changed.

| Finding | Outcome | Commit |
| --- | --- | --- |
| WR-03 | fixed | `7f572e7e` |
| WR-04 | fixed | `362b932f` |
| WR-02 | fixed (prereg markdown only) | `fe8cc5be` |
| CR-01 | not fixed in code (owner question); 06-49 SUMMARY corrected | `919e226b` |
| WR-01 | skipped: not in this fix run's scope; it follows the owner's CR-01 decision | none |
| IN-01 to IN-07 | skipped: Info, not in this fix run's scope | none |

- **WR-03:** `rag_eval.gate`, `rag_eval.ship_check` (either side) and `rag_eval.phase_compare` (schema-3 arm reports, the only path that reads report files it did not produce) exit 2 with `a live query-LLM run is never a gate input` when the report's directory holds `query-llm-usage.json`. The constant and the check (`LIVE_QUERY_LLM_USAGE_FILE`, `is_live_query_llm_report`) live in `gate.py`; `baseline.py` keeps its own refusal unchanged. The `run-eval.mts` comment now says the hash marker refuses nothing. Tests: `test_gate.py`, `test_ship_check.py` (both sides), `test_phase_compare.py`. A marker inside `report.json` (so a copied report is still refused) was not added.
- **WR-04:** `runEval` calls `clearStaleRunFiles(outDir)` right after creating the out directory, for every run: it unlinks `report.json`, `gate.json`, `traces.jsonl`, `query-llm-calls.jsonl` and `query-llm-usage.json` when they are regular files or links, and leaves directories and every other file. `report.md` and `gate.md` are not in the list. Tests in `tests/rag-db/eval-live-query-llm.test.mts`: the helper (named files only, a directory of that name stays), a non-live run removing stale live files, and the cap-reached child run with a stale `report.json` and `gate.json` seeded. AGENTS.md's live-run line names `--out eval/out/<name>`; `gen-pipeline-doc --check` passes.
- **WR-02:** section 6 of `eval/decisions/06-query-timeouts-prereg.md` now plans 214 calls per transform (3 warm-up plus `ceil(200/0.95)` = 211; 71 zh, 71 en, 72 it items; condense cycled to 214), with a dated "Amendment (before any measurement)" note stating that no `dub1` number exists. `query-timeout-rule.mts` and `query-llm-stats.mts` are unchanged; their sha256 values match section 8. Follow-up: `06-52-PLAN.md` still states 203 calls per transform, 812 planned calls and checks `length == 203` / `requests=812`; it needs the same update (856 calls, under its 900-call cap) before 06-52 runs.
- **CR-01:** `post-checks.ts` unchanged. `06-49-SUMMARY.md` no longer claims that real drift is always dropped and has a "Known issue (review CR-01, open owner question)" paragraph with the repro and the trade-off against `zh-scoped-compound-004..006`. The layer is off by default, so production is unaffected.

Verification: `uv run --directory eval python -m pytest tests/test_gate.py tests/test_ship_check.py tests/test_phase_compare.py tests/test_baseline.py` 258 passed; `npx vitest run tests/rag/query/` 924 passed (55 files); `node --import tsx --test tests/rag-db/eval-live-query-llm.test.mts tests/rag-db/eval-query-layer-overlay.test.mts` 35 passed; `npx tsc --noEmit -p tsconfig.json` exit 0; `node scripts/rag/gen-pipeline-doc.mjs --check` ok; sha256 of both frozen files matches section 8. All of it ran in the main checkout.
