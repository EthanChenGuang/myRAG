---
phase: 06-query-layer-llamaindex-langchain
plan: 58
reviewed: 2026-12-02T22:52:59Z
depth: deep
base: a7ac67da6fc70b42a5468555a1a1f30fd15be383
head: 22ee77652
files_reviewed: 3
files_reviewed_list:
  - src/lib/rag/lang/resolve-query-language.ts
  - tests/rag/lang/resolve-unspaced-tokens.test.ts
  - tests/rag/lang/resolve-query-language.test.ts
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
  necessity: 0
status: issues_found
---

# Phase 06 Plan 58: Code Review Report

**Reviewed:** 2026-12-02T22:52:59Z
**Depth:** deep (resolver, its one production caller `resolveRequestLanguage` / `runQueryLayer`, `rewriteReferenceLanguage` and `detectScriptLanguage` after the 06-57 review fixes, the registry loader, the stats tool's import graph)
**Files Reviewed:** 3 (commits bb85f4fb6..b98d4b1df, `git diff a7ac67da6 b98d4b1df -- . ':!.planning'`), reviewed on the merged head 22ee77652
**Status:** issues_found

## Summary

The rule matches the plan and A-20 as written. `tokens` splits only a whitespace token for which the unchanged `isCodeToken` is true and which holds a character of a script whose registry pack has a `segmentation` that is neither null nor `whitespace`. It splits into maximal runs of that class and maximal runs of everything else. The class is built from `packs[].script`, each value compiled on its own in a `try`, and a rejected value (`Jpan`) is left out without throwing. The diff touches only the registry import, the reader, `tokens` and the `proseOf` comment. `CODE_TOKEN`, `TRAILING_PUNCTUATION`, the three constants, `codeDominated`, `wordCount`, `confidentDetection` and the fallback chain (sidecar, previous turn, UI language, primary) are byte-identical, so the UI-hint and previous-turn fallbacks are unchanged. The code adds no language code or script name, and `check-language-literals` and `check-rag-boundary` pass.

Verified unchanged on 22ee77652:
- `src/lib/rag/lang/detect.ts` sha256 `b4502b5b…c9b0`, `config/rag/language-packs.json` `57a2d559…ee72` and `eval/fixtures/lang-detect/cases.jsonl` `46a98551…9cca`, all equal to `eval/config/language-confidence-calibration.json`. `git diff a7ac67da6 22ee77652` shows no diff for `eval/fixtures`, `eval/config`, `config/rag` or the allow-list.
- `eval/harness/query-llm-stats.mts` sha256 is `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9` and `eval/harness/query-timeout-rule.mts` is `8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d`. Both are in section 8 of `eval/decisions/06-query-timeouts-prereg.md`. The stats tool changed between a7ac67da6 and the head only through 06-57 Amendment 3 (b30dd226e), not through any 06-58 commit. It does not import the resolver; it reads `gate.lang` from the traces.
- Since the Amendment 3 registration commit 430a6032a, `src` and `eval/harness` differ only in the resolver. The resolver's sha256 on the head is `9e8f4b9574d6426e409b3573b4541175ec13dc894605e0edcfd53674fc6588c3`, which equals the line `06-58 resolver:`. That is what plans 06-50, 06-52 and 06-55 check.

The 06-58 recounts were redone on the merged head. The real resolver at a7ac67da6 (before) was compared with the one at 22ee77652 (after), both with the merged `needsRewrite`, the merged `rewriteReferenceLanguage` given the enabled languages as its fourth argument, the merged `script-language.ts`, the eval pins `zh,en,it`, primary `en`, no hint, profile `eval`, `effectiveQueryParams('eval')` and the fixture clock 2026-11-28T12:00:00Z. Every SUMMARY value still holds:

| Line | SUMMARY (computed on a7ac67da6) | Merged head 22ee77652 |
|---|---|---|
| inventory | zh 13 (5 + 8), it 38, en 0 | zh 13 (5 + 8, same ids), it 38, en 0 |
| result | changed 5, en/it 0, cases 0, zh after 8 | the same 5 ids, en/it 0, 30 cases unchanged and all pass, zh after 8 (same ids) |
| routing | decompose 109, expand 4, moved 0 | 109, 4, 0 (no item's transforms changed) |
| g3 population (per golden item language) | zh 38/38, it 40/27 | zh 38/38, it 40/27 |
| prompt language | before 13/5, after 8/3 | before 13/5, after 8/3 (routed: `zh-scoped-compound-004..006`) |

The WR-02 variant was also counted, with `gate.lang` as the reference for the 23 items that carry history and are routed to `condense_history`. It gives the same numbers, so the review fixes of 06-57 move none of the lines.

Tests on the head: 11 vitest files passed (256 tests): the resolver, unspaced tokens, detect-cases, langid-client, answer-language, lang-detect, lang-confidence, lang-vectors, rewrite-language, run-layer and parity-off.

Not reproduced here: the `06-58 layer fixture:` run, `characterize-defaults` and the `tests/rag-db` and `rag-e2e` node tests. They reach the embedding host or the database. They were run only inside a network namespace (`unshare -rn`) so that no call could reach a billed host, and they failed there on `embed_failed`, not on an assertion about the resolver. Those numbers rest on the executor's report. The resolver's output is identical for 566 of the 571 items, and that output is the only input this plan changed, so a layer-trace difference outside the 5 ids could only come from non-determinism.

The findings are about what the rule does beyond its tested neighbours and about the record. Nothing here is a blocker: the layer is off in every deployment and no default path reaches the resolver (`parity-off` passes).

## Warnings

### WR-01: A Latin-script question with a longer glued Han-script token holding a code character moves from `detector` to the fallback chain (contradicts "mixed-script text resolve as before")

**File:** `src/lib/rag/lang/resolve-query-language.ts:95-101` (with the unchanged mixed-script rule at `:136-140`); tests `tests/rag/lang/resolve-unspaced-tokens.test.ts:123-128`
**Scenario:** enabled `zh,en,it`, primary `it`, no hint, run through the real before and after resolvers:
- `what is the status of 示例模块的日志文件配置项3`: before `en` / `detector` / 0.75, after `it` / `primary` / 0.63.
- `what is the status of the sample module 示例模块的日志文件3`: before `en` / `detector` / 0.80, after `it` / `primary` / 0.51.

Before the rule, the glued Han-script label with a digit was one code token and was discarded. Now its Han-script letters are prose and lower the Latin share below `DOMINANT_SCRIPT_SHARE` (0.7), so D-17's mixed-script rule sends the request to the chain. With the layer on, an English question is gated, condensed and translated as the fallback language. `rewriteReferenceLanguage` gives no correction: `detectScriptLanguage` returns null because of the English stopwords, so decompose and expand use `gate.lang` = the fallback. The wrong language is also written into the turn metadata as the next turn's previous-turn hint.

The plan's success criteria say "Italian and English sentences with digits, bare codes and mixed-script text resolve as before", and T-06-157 names exactly this risk. The neighbour tests only pin glued tokens with 2 Han-script letters (`日志3`, `日志2024`), where the Latin share stays above 0.7, so the boundary is not covered. The golden recount shows no en or it item moving, which is a property of the fixture set and not of the rule. The rule as written (invariant 2, equal to the spaced form) does imply this result, but nothing records it as a consequence.
**Fix:** Pick one and record it:
- (a) Accept it as a stated consequence. Add a characterization case, for example `what is the status of 示例模块的日志文件配置项3` with primary `it` gives source `primary`. Add a sentence to the SUMMARY next to A-21 (4), and list the class for the A-15 flip test together with the A-21 (2) fallbacks.
- (b) Narrow the rule so that a Latin-dominant request is not moved. Split only when no other token of the request is Latin-script prose:

```ts
function tokens(text: string): string[] {
  const unspaced = unspacedLetters();
  const raw = text.split(/\s+/u).filter((token) => token !== '');
  if (!unspaced) return raw;
  const otherProse = raw.some((t) => !isCodeToken(t) && !unspaced.test.test(t) && /\p{L}/u.test(t));
  if (otherProse) return raw;
  return raw.flatMap((t) => (isCodeToken(t) && unspaced.test.test(t) ? (t.match(unspaced.runs) ?? [t]) : [t]));
}
```

Option (b) gives up invariant 2 for mixed text, so it is a plan or owner decision, not an executor fix.

### WR-02: Splitting removes the code evidence of `\p{L}[.:]\p{L}` when one of the two letters is Han-script; a Chinese question with a file name or `key:value` and no digit still falls back, which contradicts A-21 (4) as worded

**File:** `src/lib/rag/lang/resolve-query-language.ts:40,95-101`; test `tests/rag/lang/resolve-unspaced-tokens.test.ts:134-137`
**Scenario:** before and after, enabled `zh,en,it`, primary `en`:
- `请打开报告.pdf`: before `en` / `primary` / 0, after `en` / `primary` / 0.77.
- `把配置.yaml改成什么`: before `en` / `primary` / 0, after `en` / `primary` / 0.77.
- `文档/报告.pdf`: before `en` / `primary` / 0, after `en` / `primary` / 0.73.
- `模块:value`: before `en` / `primary` / 0, after `en` / `primary` / 0.55.

These tokens are code only because a full stop or colon sits between a Han-script letter and a Latin letter. The split cuts at that boundary, and the Latin run `.pdf` or `:value` alone no longer matches `CODE_TOKEN`. It stays in the prose as Latin script evidence and the mixed-script rule fires. This is the result the plan rejected for "treating a Han-holding token as prose whole" ("its Latin letters would count as script evidence"), reached by another route.

A-21 (4) says "text such as a file path with Han letters counts as Chinese evidence under 06-58". The "stated consequence" test passes only because `文档/报告2024.pdf` has a digit, which keeps `2024.pdf` a code run. The same path without the digit (`文档/报告.pdf`) falls back. So the test makes A-21 (4) look delivered when it is delivered only in part. No result got worse (every case was a fallback before), but the confidence recorded on `language_detection` for a `primary` result now moves from 0 to 0.55–0.77.
**Fix:** Either
- (a) correct the record: say in the SUMMARY and the test name that a Han-script name joined to a Latin extension or key by `.` or `:` keeps falling back (spaced-form rule), and add `请打开报告.pdf` and `文档/报告.pdf` as characterization cases giving `primary`; or
- (b) keep the run's code status from its context inside `tokens`. When a non-script run is not a code token alone but the last character of the previous run plus the run is (`isCodeToken(prev.slice(-1) + run)`), drop the run as a code run. That departs from invariant 2 (`报告 .pdf` spaced keeps `.pdf`), so it needs the plan to be amended first.

### WR-03: The plan ran on a base that fails its own precondition; the automated verify of Tasks 1 and 3 cannot pass against the recorded `06-58 base:`, and the SUMMARY does not say so

**File:** `.planning/phases/06-query-layer-llamaindex-langchain/06-58-SUMMARY.md` (lines `06-58 base: commit=a7ac67da6…` and "Deviations from Plan" item 1)
**Scenario:** The executor branched from a7ac67da6, which is in parallel with the 06-57 review fixes 63749596c..1f3395f5f. Results on the head:
- `git grep -q detectScriptLanguage a7ac67da6 -- src/lib/rag/lang/script-language.ts` fails: the file did not exist at that commit, and the plan version at a7ac67da6 already named it.
- `git grep "^06-57 review fixes:" a7ac67da6 -- …/06-57-SUMMARY.md` fails.
- On the merged head, the Task 3 term `git diff --exit-code "$B" -- src ':(exclude)…resolve-query-language.ts' … eval/harness eval/decisions` reports 7 files: `script-evidence.ts` removed, `script-language.ts`, `post-checks.ts`, `rewrite-language.ts`, `run-layer.ts`, `query-llm-stats.mts` and the prereg.

Under the plan this is the blocker `resolver_fix_dependency_missing`. The SUMMARY records it only as a path drift (Rule 3). That note is now stale: `script-evidence.ts` no longer exists, and IN-03 of 06-57 moved the helper. The SUMMARY's own condition, "if the parallel 06-57 fix changes its behaviour, those two lines must be re-taken", was never closed.

The substance holds: the recount above, on the merged head, gives identical values for every fixed line. But `gsd-verify-work` running the plan's verify blocks will fail on the recorded base. The SUMMARY's Self-Check also says the stats tool has "no diff against the base", which is no longer true on the head; it holds only for the 06-58 commits.
**Fix:** The orchestrator, not the executor, appends to the SUMMARY a deviation stating that the base preceded the 06-57 review fixes and Amendment 3, and a fixed line taken on the merged head, for example `06-58 merged recount: head=22ee77652; inventory=13/5/8/38/0; result=5/0/0/0/8; routing=109/4/0; g3=38/38/40/27; prompt_language=8/3; wr02_variant=same` (the values in the Summary table above). Either point the verify's `$B` to the merge commit 22ee77652^1 (fe498987f) with the resolver excluded, or record that the verify is run against fe498987f. Remove the stale `script-evidence.ts` wording from deviation 1.

## Info

### IN-01: The "Not repaired" heading contradicts owner decision A-21 (2), and the A-21 (5) sentence is missing in the form the plan asks for

**File:** `.planning/phases/06-query-layer-llamaindex-langchain/06-58-SUMMARY.md`, section "Not repaired (D-17 rules, no owner decision)"
**Issue:** The plan's `<output>` requires the heading "Not repaired (D-17 rules; left as they are by owner decision A-21, decided at the A-15 flip test)". "No owner decision" is now false: A-21 (2) is the owner's decision to leave those 8 zh and 38 it fallbacks for the A-15 flip test. The closing sentence also has to say that A-20 "as corrected by A-21 (5)" names 13 of 154 in total and 5 by this cause. The SUMMARY's sentence does not mention A-21 (5).
**Fix:** Rename the heading as the plan says, and add "as corrected by A-21 (5)" to the A-20 sentence.

### IN-02: Only half of the token rule reads the registry: the script check in `confidentDetection` stays fixed to Han and Latin, and a pack with `segmentation: null` is not tested

**File:** `src/lib/rag/lang/resolve-query-language.ts:136-140` (pre-existing D-17 code), `tests/rag/lang/resolve-unspaced-tokens.test.ts:158-180`
**Issue:**
- The tokenizer now takes the unspaced scripts from the registry. `confidentDetection` still counts only `\p{Script=Han}` and `\p{Script=Latin}` and returns low when `letters === 0`. A later unspaced registry script would be split by the tokenizer and then never judged confident. Adding one also needs a new `segmentation` enum value in `LanguagePackSchema`, which today allows only `intl_segmenter_han_bigrams | whitespace | null`.
- The plan's rule "a pack without a segmentation method contributes nothing" (`segmentation: null`) has no test. Only all-`whitespace` and a rejected `Jpan` are tested.

**Fix:** Add a registry case in which the Han-script pack's `segmentation` is `null`, giving the old result. Note in the SUMMARY or a code comment that adding an unspaced script also needs D-17's script-share check extended. Changing `confidentDetection` itself is outside this plan.

### IN-03: Japanese text with a digit now resolves to the Han-script registry language

**File:** `src/lib/rag/lang/resolve-query-language.ts:95-101`
**Issue:** `ログ3件の設定` was `en` / `primary` / 0 and is now `zh` / `detector` / 1, because the split hands `件` and `設定` to the detector. This matches the no-digit form `ログの設定`, which was already `zh` / `detector` before this plan, so invariant 2 holds. Japanese is not a registry language, and Korean (`로그3건 설정`) is unchanged because Hangul is not in the class. A future pack with the ISO 15924 code `Jpan` would add nothing to the class: the engine rejects it, and the plan accepts that.
**Fix:** None needed now. If a Japanese pack is ever added, its `script` value has to be a Unicode script name (or the reader has to map `Jpan` to `Hani` + `Hira` + `Kana` from registry data) before it is covered.

---

_Reviewed: 2026-12-02T22:52:59Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## A-23 disposition (orchestrator, 2026-12-02; not owner decisions)

- WR-01: accepted and pinned as a known limit, no narrowing of the split (A-23 (3) in `06-CONTEXT.md`); option (a) taken, option (b) not taken.
- WR-02: accepted as a known limit (A-23 (4)); A-21 (4) holds only in part; follow-up candidate after 06-50. The four scenario strings are pinned with the language, source and confidence the resolver returns on the head (option (a) for the record, no code change).
- WR-03: the ordering deviation is accepted (A-23 (1)); the failing comparisons against `06-58 base:` are expected by design.
- IN-03: noted only (A-23 (5)); pinned as a note.
- Pinning cases: `tests/rag/lang/resolve-unspaced-tokens.test.ts`.
