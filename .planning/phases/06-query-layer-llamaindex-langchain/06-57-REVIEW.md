---
phase: 06-query-layer-llamaindex-langchain
plan: 57
reviewed: 2026-12-02T21:40:00Z
depth: standard
scope: "git diff 86c648169 146c70237 -- . ':!.planning' (commits 4866fddb1..f4876054b, plan 06-57)"
files_reviewed: 11
files_reviewed_list:
  - src/lib/rag/lang/script-evidence.ts
  - src/lib/rag/query/rewrite-language.ts
  - src/lib/rag/query/post-checks.ts
  - src/lib/rag/query/run-layer.ts
  - eval/harness/query-llm-stats.mts
  - eval/decisions/06-query-timeouts-prereg.md
  - tests/rag/query/rewrite-language.test.ts
  - tests/rag/query/post-checks.test.ts
  - tests/rag/query/run-layer.test.ts
  - tests/rag/query/query-llm-stats.test.ts
  - tests/rag-db/q06-decompose-guards.test.mts
findings:
  critical: 0
  warning: 2
  info: 7
  total: 9
  necessity: 1
status: issues_found
---

# Phase 06 Plan 57: Code Review Report

**Reviewed:** 2026-12-02T21:40:00Z
**Depth:** standard (with call-chain tracing into the transformers, `plan.ts`, `completeness.ts`, the resolver and the gate)
**Files Reviewed:** 11
**Status:** issues_found

## Summary

I read 06-57-PLAN.md (the version on the branch, 9042267a8), 06-57-SUMMARY.md, CR-01 and WR-01 of 06-GAP46-REVIEW.md and A-16 to A-20 of 06-CONTEXT.md. I then reviewed every non-planning file in `86c648169..146c70237`. No network call was made and no source file was changed.

What I ran offline:

- vitest on `rewrite-language`, `post-checks`, `run-layer`, `query-llm-stats`, `query-timeout-rule`, `lang-confidence` and `lang-detect`: 148/148 passed.
- `node --import tsx --test tests/rag-db/q06-decompose-guards.test.mts`: 9/9 passed.
- `npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `check-language-literals` and `check-rag-boundary`: ok.
- An independent calls-block proof (details below).
- About 30 adversarial inputs for `rewriteReferenceLanguage`, `detectScriptLanguage` and `isOtherLanguage`, run with the real registry (zh `Hani` with no detection stopwords; en and it `Latn`).

Checks that came out clean:

1. **CR-01 is closed as the plan states.** `rewriteReferenceLanguage` (`rewrite-language.ts:14-21`) normalizes to NFC, removes protected tokens longest first, and returns the Han-script language only when Han letters remain and no other-script detection stopword is present. Otherwise it returns `gate.lang`. It applies no share and no confidence threshold.
   - The layer passes `input.query` (`run-layer.ts:702`), and the stats tool passes `plan.original`, which `buildQueryPlan` sets to `input.query`. So the reference never comes from a model output.
   - Adversarial results:

     | Input | Request language | Reference |
     |---|---|---|
     | `prezzo X-200 for 2024` | it | it |
     | empty text | any | the request language |
     | `X-200` (only a protected token) | en | en |
     | `"价格" of the plan` | en | en (the quoted token is removed) |
     | a URL holding Han letters, plus `what` | it | it |
     | `2024年` | en | zh |
     | `价格 È` | en | en (the it stopword `è` vetoes) |
     | overlapping tokens `['A','价A']` | en | zh (longest first is honoured) |

   - The registry has no ja or ko pack, so Han+kana and Hangul+Hanja give zh (IN-04).
2. **`isOtherLanguage` (`rewrite-language.ts:27-31`).** The exemption is gone. The only item it never judges is one that normalizes equal to the checked input. Threshold semantics are `>=`, and `confident` is required: a detection exactly at the threshold counts, one just above it does not.
   - `post-checks.ts` re-exports it and keeps no detector call of its own.
   - In post-checks.test.ts exactly one pre-existing case changed: the exemption case, replaced by the 06-57 case.
3. **script-evidence.ts holds no language code or registry script code.**
   - It takes the Han pack from the detector's own Han branch and the stopwords from `packs[].stopwords.detection`. The cache is a WeakMap keyed by the registry, so a test override gets a fresh entry.
   - `src/lib/rag/lang/detect.ts` and `eval/config/language-confidence-calibration.json` have no diff against 86c648169. The same holds for `eval/fixtures`, `eval/config`, `eval/baselines`, `eval/reports`, the prompts, `hash-part.ts`, `plan.ts`, `transformer.ts`, `config/rag`, `rag-sidecar`, `env.ts`, `init-env.js` and the allow-list.
   - The file does contain the Unicode property `\p{Script=Han}` (IN-03).
4. **Layer wiring.**
   - `rewriteLanguage` is passed only to `transformer.expand` (`run-layer.ts:898`) and `transformer.decompose` (`run-layer.ts:945`). Condense (`:810`), HyDE and translate keep `gate.lang`.
   - `buildQueryPlan` writes `gate.lang` on every expanded and sub_question variant and on `plan.language` (`plan.ts:80,89,94`). The `language` field of the transformer-side variants never reaches the plan or the trace (`run-layer.ts:1038-1040` take `.text` only).
   - Both frameworks render the prompt and the finisher from `input.language` (`llamaindex/decompose.ts:140,243,246`, `llamaindex/expand.ts:37,72`, `langchain/index.ts:126,179,181`), so the prompt and the guard read the same value.
   - The code runs only inside `runQueryLayer`, after the gate, so legacy and layer-off are untouched. No prompt file or prompt version changed, so the hash and the cache key are unchanged.
5. **Stats tool and registration.**
   - `kept_language_mismatch` uses the shared functions (`query-llm-stats.mts:434,451`).
   - `sha256sum` gives `8d959daa…6e3d` for the rule tool and `0d869b58…8a6db` for the stats tool. Both are in section 8, and the old `c5226a01…3656` appears only in Amendment 2.
   - Amendment 2 is dated 2026-12-02 and sits in section 6, before section 7. Its commit 8999ce791 comes after the tool commit 55f136b51.
   - No `eval/reports/phase-06-live/` path and no `eval/decisions/06-query-timeouts.md` exist on any ref (`git log --all`).
   - I reproduced the calls-block proof myself. I built my own 856-record synthetic record, then ran the 86c648169 tool and the current tool from the scratchpad with `--drop-first 3 --limits condense=600,translate=600,expand=700,decompose=800`. `cmp` found the statistics file and the console output identical.
6. **Text leakage.**
   - The new outputs are counts and nullable rates, and the output schema stays strict.
   - The refusal message names the line and the top-level key only (a deviation, recorded in the SUMMARY). The marker test covers the new trace fields.
   - The commit messages carry no query text. The SUMMARY quotes one fixture fragment (IN-06).

The two warnings are about the planner's prompt-language deviation, which goes beyond A-16. In two situations the eval-pinned inventory does not show it, and the owner-facing deviation line does not disclose it.

## Warnings

### WR-01: The reference language ignores the deployment's enabled languages, so in a deployment without the Han-script language every Han-script request gets a prompt and a guard in a language the deployment does not support

**File:** `src/lib/rag/query/run-layer.ts:702-703`; `src/lib/rag/query/rewrite-language.ts:14-21`; `src/lib/rag/lang/script-evidence.ts:15-28`

**Issue:** `detectScriptLanguage` returns the registry's Han-script language whenever Han letters are present. Neither it nor `run-layer.ts` checks that this language is enabled (`resolved?.enabled`, `run-layer.ts:682-683`). `isPlanLanguage` cannot catch it either: it tests against the contract enum, which holds every registry code (`run-layer.ts:367-371`; the new run-layer test pins that every pack is a plan language).

Failure scenario: a monolingual English deployment (`RAG_SUPPORTED_LANGUAGES=en`) with the layer and decompose on.

1. The resolver returns `en` with source `single_language` (`resolve-query-language.ts`: "One enabled language skips detection").
2. A user writes a two-part question in Chinese with no Latin stopword. `rewriteReferenceLanguage` returns `zh`.
3. The decompose and expand prompts now say "Write every sub-question in Chinese" and "Write the output in Chinese".
4. The guard drops every English sub-question, the ones that best match an English-only knowledge base, as `language_mismatch`.

Before 06-57 the prompt named `en`. AGENTS.md §6 says one configured code is monolingual: "no translation, no cross-lingual legs". The same happens in an `en,it` deployment.

The owner-facing line `06-57 deviation: …; changed_items=13; changed_routed=5` was counted under the eval pins (zh, en, it enabled) only. In a deployment where zh is not enabled, every Han-script request changes language, so the disclosure that plans 06-50 and 06-52 show before their paid start words understates the change.

**Fix:** Give the rule the enabled set and fall back to the resolver language when the Han-script language is not enabled. Pass the same argument in the stats tool (the eval pins, or the run config's languages), so the guard and the metric stay one function:

```ts
export function rewriteReferenceLanguage(text: string, protectedTokens: readonly string[], requestLanguage: string, enabled?: readonly string[]): string {
  // ...token removal unchanged...
  const script = detectScriptLanguage(rest);
  return script !== null && (enabled === undefined || enabled.includes(script)) ? script : requestLanguage;
}
// run-layer.ts
const referenceLanguage = rewriteReferenceLanguage(input.query, gate.protectedTokens, gate.lang, resolved?.enabled);
```

Then amend the deviation sentence: the extent outside the eval pins is "every Han-script request whose Han-script language is enabled while `gate.lang` is another language". If the owner would rather keep today's code, at least name the monolingual and zh-disabled case in the deviation text the owner reads before `START 06-50 DECOMPOSE LIVE RUN` and `START 06-52 DUB1 CALLS`.

### WR-02: On a follow-up turn, decompose and expand get a contradictory instruction: the condensed query is in `gate.lang`, but the prompt says to write in the reference language "the same language as the query"

**File:** `src/lib/rag/query/run-layer.ts:807-811` (condense asked for `gate.lang`), `:869` (`base.query` is `standalone`), `:898`, `:945`; `src/lib/rag/query/prompts/shared.suffix.v1.json:6`

**Issue:** Condense is told to write in `gate.lang`. Its output, `standalone`, is the query that the decompose and expand prompts render. Those prompts then name `rewriteLanguage` and add the fixed clause ", the same language as the query".

When the reference and `gate.lang` differ (for example a Chinese follow-up with a Latin product name and no stopword, while the resolver takes the previous turn's `en`), the model receives an English query and "Write the output in Chinese, the same language as the query." Output that follows the actual query language is dropped wholesale. The new test `run-layer.test.ts` "06-57: a follow-up condensed into another language keeps the reference of the original request text" pins exactly this: an English standalone gives `language_dropped: 2` and no sub-question.

The plan says condense keeps `gate.lang` ("its own plan"). It does not say that the deviation makes the decompose and expand prompts self-contradictory on such turns. The deviation line counts no follow-up case: the inventory (d) items are single-turn under the eval pins.

**Fix:** Pick one and record it:

- (a) Use `rewriteLanguage` for condense too when decompose or expand is routed. This is an owner decision, because it widens the deviation.
- (b) On turns where condense changed the query (`condensed !== null`) and `rewriteLanguage !== gate.lang`, pass `gate.lang` to decompose and expand (prompt and guard alike). The resolver stays the authority, so CR-01 stays closed.
- (c) Keep the behaviour, but count these turns (for example a stage count `reference_differs_condensed`) and add them to the deviation disclosure of plans 06-50 and 06-52.

## Info

### IN-01: The guard's "own wording" exemption is the condensed standalone (a model output) on follow-up turns, not the request's own text

**File:** `src/lib/rag/query/rewrite-language.ts:27-28`; `src/lib/rag/query/llamaindex/decompose.ts:136`; `run-layer.ts:869`
**Issue:** The finishers pass `input.query`, which is `standalone`. So on a follow-up the never-judged item is condense output, which nothing language-checks. The effect is nil for retrieval, because `buildQueryPlan` drops a variant whose `variantKey` equals the condensed or original variant (`plan.ts:39-41,65-70`). The plan, the SUMMARY and the docstring ("the request's own wording") describe it inaccurately.
**Fix:** Reword the docstring to say "the checked input (the standalone query)", or pass `input.query` explicitly if the owner meant the original.

### IN-02: `kept_language_mismatch` can still disagree with the guard: completeness-repair clones are never language-checked by the guard but are judged by the metric; the threshold source also differs

**File:** `src/lib/rag/query/completeness.ts:286-302`; `src/lib/rag/query/post-checks.ts` (order: per-question checks, then completeness); `eval/harness/query-llm-stats.mts:448-454,594`
**Issue:**

- A D-04 clone (a kept sub-question with another term's surface substituted) is added after the language check. The stats tool judges every kept `sub_question` variant, clones included. A clone whose substituted surface flips the detector would count, and the first term of 06-50 G3 (`... == 0`) would fail on behaviour the guard never judged.
- The tool reads the threshold from `effectiveQueryParams('eval')`, while the guard uses the request's `query_params` overrides.

The new docstring says the metric "counts exactly what the guard would have dropped". That is true only without clones and without overrides. Both are unlikely in the 06-50 configuration (overrides null).
**Fix:** Either language-check repaired clones in `checkSubQuestionsWithCompleteness`, or skip variants that the completeness record marks as added. Read the threshold from the trace if it is recorded. At minimum, qualify the docstring.

### IN-03: script-evidence.ts holds a script name, and the plan on the branch still names detect.ts

**File:** `src/lib/rag/lang/script-evidence.ts:35`; `06-57-PLAN.md` truths 9 and 10, `artifacts`, `key_links`, Task 1 acceptance
**Issue:**

- `/\p{Script=Han}/gu` is a second hard-coded Han definition next to `detect.ts`. If the detector's Han test ever changes (for example to include Bopomofo), the two diverge. The SUMMARY's "The new module holds no script name" is not literally true. The literal checker passes because it scans codes only.
- The orchestrator moved the helper to a new module, but the revised plan the SUMMARY announces never landed. The key link `rewrite-language.ts → lang/detect.ts via detectScriptLanguage` and the grep `detectScriptLanguage` in `detect.ts` therefore fail for a later verifier.

**Fix:** Export the Han test from `detect.ts` in a later plan that may change it (its hash is pinned by the calibration), or add a test that the two patterns agree. Amend the plan's truths, artifacts and key links to `lang/script-evidence.ts`.

### IN-04: Rule limits for the owner: kana, Hangul and one Han letter in a stopword-free Latin query all give the Han-script language

**File:** `src/lib/rag/lang/script-evidence.ts:33-42`
**Issue:**

- With no ja or ko pack, `東京のかかくはいくらですか` and `한국 漢字` give `zh`, consistent with the detector.
- One Han letter outweighs any Latin text with no word from the 40-word stopword lists. For example, `华为 Mate 60 price list` with `gate.lang` `en` gives `zh`, while `what is 价格` gives `gate.lang` because of `is`.
- Fullwidth Latin stopwords (`ＴＨＥ`) are not folded, the same as in the detector.

This is option c as the owner chose it, but its sensitivity is asymmetric. A single Han letter is decisive, and the veto needs an exact stopword.
**Fix:** None required. Mention the asymmetry beside `reference_other_n` when plan 06-50 reports to the owner.

### IN-05: The mixed-script end-to-end test checks a prefix only, so an unexpected extra sub-question passes for 004 and 005

**File:** `tests/rag-db/q06-decompose-guards.test.mts` (06-57 block, `variants.slice(0, expected.length)`)
**Issue:** The relaxation was needed for `zh-scoped-compound-006` (a completeness clone is appended), but it is applied to all three items. A drifted fifth variant on 004 or 005 would not fail the test.
**Fix:** Give each entry an expected total (`{ id, count, total }`) and assert `variants.length === total`, or compare exactly for 004 and 005.

### IN-06: The SUMMARY quotes fixture sub-question text

**File:** `.planning/phases/06-query-layer-llamaindex-langchain/06-57-SUMMARY.md` (Deviations, item 2: "Zone Calder / Unit Ibex")
**Issue:** The plan's recording rule allows counts, ids and hashes only, with no sub-question text. The fragment is synthetic fixture text, so the risk is low.
**Fix:** Replace it with "the scope the script omits (one required term)".

### IN-07: Already-defended-elsewhere — the stats tool's standalone-equal exemption can never apply to a plan variant

**Category:** necessity
**File:** `eval/harness/query-llm-stats.mts:451` (`isOtherLanguage(..., plan.standalone)`); `src/lib/rag/query/plan.ts:39-41,65-70`
**Issue:**

- `buildQueryPlan` seeds `seen` with the original and condensed texts and drops any later variant with the same `variantKey`. `variantKey` normalizes the same way as `normalizeForCompare`: NFC, trim, whitespace collapse, lower case.
- `plan.standalone` is `condensed ?? original`. So no `sub_question` or `expanded` variant of a real trace can equal it, and the exemption never fires on tool input.
- The argument is kept to mirror the guard's call signature, which is a judgment call. Only the synthetic test exercises it.

**Fix:** Keep it for the one-call-shape equivalence. Note in the docstring that real traces cannot reach the branch, so nobody reads it as a live correction.

---

_Reviewed: 2026-12-02T21:40:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes applied

Applied 2026-12-02 by gsd-code-fixer in the main checkout (branch exec/06-gap-46); every check below ran in the main checkout. No network call to a model host.

| Finding | Status | Commit | What changed |
|---|---|---|---|
| IN-03 | fixed | 63749596c | `src/lib/rag/lang/script-evidence.ts` renamed (`git mv`) to `script-language.ts` as the revised plan names it. `detectScriptLanguage` imports only `./registry`: each pack's own `script` value is compiled on its own as a Unicode script property (rejected values left out, never thrown); the Han-script pack is the first pack whose property matches a Han-script letter of the text. Tests hold the helper and the detector to the same pack, read the registry, and cover a rejected script value. `detect.ts` and the calibration file are byte-identical to f3ed3e0c. |
| IN-05 | fixed | dd171511b | `q06-decompose-guards.test.mts`: exact variant lists; 004 and 005 equal their scripts, 006 equals its script plus its one deterministic completeness repair. |
| IN-06, IN-01 | fixed | b00aca2b7 | SUMMARY quotes no fixture text and carries the `06-57 detector:` line; `isOtherLanguage` docstring says the never-judged item is the checked input (the condensed query on a follow-up). |
| WR-01 | fixed (orchestrator decision, A-21 "WR-01 a") | 444f335b8 | `rewriteReferenceLanguage(..., enabled?)`; the layer passes the resolved enabled languages; tests for en, en,it and zh,en,it. |
| WR-02 | fixed (orchestrator decision, option b) | 89d845378 | On a condensed turn decompose and expand use `gate.lang`; condense unchanged; pinned test replaced by a condensed and a pass-through case. |
| IN-02 | fixed (orchestrator decision; A-21 keeps G3's zero-kept term) | 39ef29039 | The guard judges completeness repairs with the same `isOtherLanguage` call; an other-language repair is dropped and counted `language_dropped`. |
| IN-04, IN-07 | not changed | - | No fix required by the review. |

SUMMARY: b00aca2b7 and beff1fd2f (deviations 6 to 11, recount changed_items=13, changed_routed=5 under the eval pins).

Stats tool not edited: `eval/harness/query-llm-stats.mts` sha256 0d869b58af203648cf2ce064c1edf1ffc4b3d1fb36cca6601ac29770a0a8a6db, `eval/harness/query-timeout-rule.mts` sha256 8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d. Residual for the orchestrator: the tool computes the reference without the enabled languages and without the condensed flag. On the eval pins and the golden set this equals the guard on every item (zh enabled; none of the 13 changed items has a conversation). Outside the pins, a zh-disabled deployment's trace or a condensed Han-script follow-up with another `gate.lang` would be judged against the Han-script language by the tool and against `gate.lang` by the guard. Closing this by construction needs a tool edit (pass the enabled languages and skip the script reference when `plan.condensed` differs from `plan.original`), which would move the registered sha256.

Verification (main checkout): vitest `tests/rag/query tests/rag/lang tests/rag/lang-confidence.test.ts` 82 files, 1704 passed; `node --import tsx --test tests/rag-db/q06-decompose-guards.test.mts tests/rag-db/eval-query-layer-overlay.test.mts` 22/22; `npx tsc --noEmit -p tsconfig.json` 0 errors; check-language-literals and check-rag-boundary ok, no allow-list entry; `calibrate-language-confidence.mts --check` up to date; `rag_eval.compare frameworks --fixtures --out eval/out/06-57-review-fix-frameworks`: "frameworks: ALL ZERO; 1 transform(s) differ; fused order 1 tie-only, 6 rank; 0 problem(s)" (same line as before the fixes); no diff against f3ed3e0c under `eval/config`, `eval/fixtures`, `config/rag`, `rag-sidecar/config`, the allow-list, `detect.ts` or `completeness.ts`.
