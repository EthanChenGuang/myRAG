# 06-50 decompose re-measurement with the real query model: pre-registration (A-13)

Status: pre-registered. Committed and pushed before any live run of plan 06-50 was made or looked at (Phase 4.2 D-37). Nothing below is changed after this commit; a result that misses a gate is recorded as measured, never fixed by loosening a gate, and no run is repeated.

## 1. Purpose

Plans 06-49 (guards), 06-54 (prompt rule block), 06-57 (one reference language for the prompt, the guard and the metric, with its review fixes) and 06-58 (the query-language resolver) changed how decompose and expand split and in which language they write; a scripted fake model cannot show whether the real model now splits only compound questions and keeps the question's language. This file fixes, before any number exists, the two runs with `openai/gpt-4.1-nano`, the gates on their statistics and the rule that turns them into a verdict for decompose and expand; neither outcome changes a default.

## 2. Run configuration and commands

Run config `eval/config/runs/q06-live-decompose.json` (name `q06-live-decompose`, `overrides` null): `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true`, `RAG_QUERY_DECOMPOSE=true`, `RAG_QUERY_EXPAND=true`, `RAG_QUERY_DATE_NORMALIZE=true`, `RAG_QUERY_CONDENSE=false`, `RAG_QUERY_TRANSLATE=false`, `RAG_QUERY_HYDE=false`, `RAG_SEMANTIC_CACHE=off`. It names no model variable, so the eval pins' `RAG_QUERY_LLM_MODEL=openai/gpt-4.1-nano` (the default model, unchanged) and `RAG_QUERY_FRAMEWORK=llamaindex` apply. Condense is off, so no conversation history is sent and decompose works on the fixture question as written. The eval pins enable `zh,en,it` with primary `en`.

Run A, then run B, each made once, in the foreground:

```
NODE_USE_ENV_PROXY=1 npm run test-rag -- --run-config eval/config/runs/q06-live-decompose.json --live-query-llm --live-query-llm-cap 400 --no-answers --out eval/out/06-50-a
NODE_USE_ENV_PROXY=1 npm run test-rag -- --run-config eval/config/runs/q06-live-decompose.json --live-query-llm --live-query-llm-cap 400 --no-answers --out eval/out/06-50-b
```

Statistics, one command per valid run:

```
npx tsx eval/harness/query-llm-stats.mts --calls eval/out/06-50-a/query-llm-calls.jsonl --traces eval/out/06-50-a/traces.jsonl --golden eval/fixtures/golden.jsonl --compound-categories compound,scoped_compound --excluded-categories multi_step_calc,version_compare,multi_turn --max-sub-questions 4 --limits decompose=800,expand=700 --out eval/reports/phase-06-live/decompose-remeasure-a.json
npx tsx eval/harness/query-llm-stats.mts --calls eval/out/06-50-b/query-llm-calls.jsonl --traces eval/out/06-50-b/traces.jsonl --golden eval/fixtures/golden.jsonl --compound-categories compound,scoped_compound --excluded-categories multi_step_calc,version_compare,multi_turn --max-sub-questions 4 --limits decompose=800,expand=700 --out eval/reports/phase-06-live/decompose-remeasure-b.json
```

## 3. Gates

Item groups, fixed by the golden item's `category` field: compound is `compound` and `scoped_compound`; excluded from both is `multi_step_calc`, `version_compare` and `multi_turn`; non-compound is every other category. Each gate is evaluated on run A and on run B from that run's statistics file, one jq expression per gate:

- G1 (over-splitting, decompose-ok items of the non-compound group):
  `.decompose.groups.non_compound.n >= 30 and .decompose.groups.non_compound.split_share <= 0.20 and .decompose.groups.non_compound.at_cap_share <= 0.05`
- G2 (real decompositions kept, compound group):
  `.decompose.groups.compound.n >= 20 and .decompose.groups.compound.split_share >= 0.80`
- G3 (language):
  `(.decompose.kept_language_mismatch + .expand.kept_language_mismatch) == 0 and ((.language.zh.n // 0) - (.language.zh.reference_other_n // 0)) >= 20 and (.language.zh.same_reference_dropped_share | type) == "number" and .language.zh.same_reference_dropped_share <= 0.05 and ((.language.it.n // 0) - (.language.it.reference_other_n // 0)) >= 20 and (.language.it.same_reference_dropped_share | type) == "number" and .language.it.same_reference_dropped_share <= 0.05`
- G4 (protected tokens):
  `.decompose.protected_token_lost_items <= 1`

A gate passes only when `jq -e '<expression>' <stats file>` prints `true` and exits 0; `false`, `null` or an error is a fail.

Reference language of G3, as plan 06-57 defines it after its review fixes (`rewriteReferenceLanguage` in `src/lib/rag/query/rewrite-language.ts`): it is the Han-script language when the request holds Han-script letters and no other-script stopword outside its protected tokens and that language is among the enabled languages; otherwise, and on a turn that condense rewrote, it is the request's resolved language (`gate.lang`). The stats tool and the guard compute it with the same function from the same inputs.

## 4. Owner decisions already in this registration

Owner decision A-19 (2026-12-02, 「06：G3 改用新统计」): G3 reads `same_reference_dropped_share`, the share of items with a language drop among the decompose-ok items whose reference language is their own, instead of the raw per-language share; the threshold values 0.05 and 20 are unchanged, and the 20 is counted on the items that share is computed over (`n` minus `reference_other_n`), so a language with no such item has a null share and fails the gate.

06-50 g3 kept term: retained; basis=owner_decision; owner_decision=A-21

Owner decision A-21 (1) (2026-12-02): G3 keeps its first term, `(.decompose.kept_language_mismatch + .expand.kept_language_mismatch) == 0`, with the completeness-repair clones handled consistently by the guard and the stats tool; A-19 replaced the per-language share of items with a language drop, not this term. What the term counts: since plan 06-57 the count is taken with the guard's own function against the reference language, so it is not a raw count and is above zero only when the guard and the statistics disagree; since review fix IN-02 of plan 06-57 the guard judges the sub-questions the completeness repair adds, and since Amendment 3 of the 06-51 registration the stats tool takes the layer's inputs. The term can make G3 fail and cannot make it pass.

Owner decision A-20 (2026-12-02): plan 06-58 corrected the query-language resolver (`src/lib/rag/lang/resolve-query-language.ts`) so that a Chinese question written without spaces around a digit is read as Chinese; it landed before this registration, which freezes it. It changes no prompt of these runs: those items' decompose prompts already named Chinese through the reference language of plan 06-57.

Owner decision A-21 (2) and (3): the remaining resolver fallbacks under the Phase 6.2 D-17 rules are not changed now and are decided at the A-15 flip test; G3's `it` cell covers the same-reference items, and the other routed `it` items are shown beside it (section 6).

## 5. Two terms the owner has not decided

### 5.1 Prompt language (planner's choice in plan 06-57)

The decompose and expand prompts of these runs name the reference language of section 3 instead of `gate.lang`. This prompt change is the planner's choice in plan 06-57, not an owner decision; owner decision A-16 covers the guard and the stats metric only. The two recorded lines, quoted as recorded:

06-57 deviation: prompt_language=reference; transforms=decompose,expand; owner_decision=none; changed_items=13; changed_routed=5

06-58 prompt language: reference_differs_items=8; reference_differs_routed=3

The counts of the 06-57 line were taken before plan 06-58 corrected the resolver; the counts of the 06-58 line are the ones in effect for these runs: 8 of the 571 fixture items, 3 of them among the 113 routed to decompose or expand, get a prompt in another language than `gate.lang` (under this run's settings, a fixture question written in Chinese characters whose resolved language is still English is asked for Chinese). Every other prompt is as it was.

### 5.2 Corrections after the code review of plan 06-57, and Amendment 3 of the 06-51 registration (orchestrator decisions)

06-57 review fixes: wr01=enabled_only; wr02=condensed_gate_lang; in02=guard_judges; decided_by=orchestrator_after_review; owner_decision=none

The three corrections this line names were decided by the orchestrator session after the code review of plan 06-57 (`06-57-REVIEW.md`, findings WR-01, WR-02 and IN-02) and are not owner decisions: the Han-script language is the reference only when it is among the enabled languages (WR-01); decompose and expand use the request's resolved language on a turn that condense rewrote, for the prompt and for the guard alike (WR-02); the guard judges the sub-questions the completeness repair adds with the same language test (IN-02). In these runs the first two change no prompt and no item's reference, because all three fixture languages are enabled and condense is off. Outside these runs they do: on a site that does not enable Chinese a Chinese question is asked for, and checked against, the site's own language; a rewritten follow-up is asked for, and checked against, the request's resolved language.

06-57 registration 3: stats_sha256=7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9; amended_before_measurement=yes; commit=430a6032a84df7862b7391bda597fbb0b4611aa7

The orchestrator session, not the owner, authorised the third amendment of the 06-51 registration (`eval/decisions/06-query-timeouts-prereg.md`, "Amendment 3 (before any measurement), 2026-12-02"; recorded as A-22 in 06-CONTEXT.md), by which the stats tool takes the enabled languages and uses the request's resolved language on a turn that condense rewrote, so that the tool and the guard compute one reference on every trace. The stats tool of these runs has the sha256 of that line (section 9).

Orchestrator decision A-23 (2026-12-02, not an owner decision), recorded for completeness: the 06-58 ordering deviation and its failing comparisons against `06-58 base:` are expected by design, and the 06-57 criterion `grep -c loadPinnedEvalEnv eval/harness/query-llm-stats.mts` giving 0 is accepted as equivalent (the tool reads the enabled languages from each trace's `effective_config.rag_env`; run configs cannot set `RAG_SUPPORTED_LANGUAGES` or `RAG_PRIMARY_LANGUAGE`). Neither changes a gate or an input of these runs.

## 6. Descriptive values (no gate) and the known limitation

Per item language, en included, the record shows `.language.<code>.n`, `.language.<code>.reference_other_n` and the raw share `.language.<code>.language_dropped_share` beside G3, without a comparison; no gate reads them.

Known limitation, stated before the run: the fixture run gives the resolver no UI or previous-turn hint and pins the primary language `en`, so an Italian item the resolver is not confident about has the reference `en` (planning time: 13 of the 40 decompose-routed `it` items; the line `06-58 g3 population:` holds the values counted again after the review fixes of plan 06-57). The model is asked for English for such an item, an English sub-question is kept and an Italian one is dropped. G3 leaves these items out of its `it` cell and gates them nowhere; `reference_other_n` and the raw share show them. They change no verdict. Owner decision A-21 confirms this form: G3's `it` cell covers the same-reference items and the other routed `it` items are shown beside it (A-21 (3)), and the remaining resolver fallbacks under the Phase 6.2 D-17 rules are not changed now and are decided at the A-15 flip test (A-21 (2)).

Recounted with the corrected code (plan 06-58, after the review fixes of plan 06-57), quoted as recorded:

06-58 routing: decompose=109; expand=4; moved_items=0

06-58 g3 population: zh_decompose=38; zh_same_reference=38; it_decompose=40; it_same_reference=27

The routed items are 109 to decompose and 4 to expand; the G3 populations (routed items whose reference language is their own) are zh 38 of 38 and it 27 of 40, both at least 20. These are counts on the routing, before any model call; the gate counts decompose-ok items in each run.

## 7. Validity, expand and outcome rules

Validity: a run that stopped (`cap_reached`, `unreachable`) or whose decompose calls ended `error` in more than 5% of the sent calls is void. No run is repeated, void or valid: a pre-registered measurement allows no retry. A void run ends the plan with status `measurement_void`; run B is not started after a void run A; decompose and expand then stay out, and a later measurement needs its own plan and its own registration.

Stop rule: run B is not started when run A's `query-llm-usage.json` shows more than 400 calls or more than 400,000 input plus output tokens (status `estimate_exceeded`).

Outcome rule, fixed in advance: every gate passes in both runs: the record says `decompose: eligible_for_flip_test`. Any gate fails in either run: the record says `decompose: stays_out` and lists the failing cells as measured. Expand gets a verdict only when the two runs together hold at least 30 expand calls; with fewer (the rule gate routes 4 fixture items to expand at planning time) the record says `expand: no_verdict` and expand stays out. No retry with other thresholds, prompts, items, model or code in this plan, and no second attempt at a run.

With `measurement_void` or `estimate_exceeded`, the record's lines are that status for decompose and `expand: no_verdict`.

## 8. Values for comparison (before the fix)

Source: `06-46-SUMMARY.md` on `exec/06-46` @ d6d7c467, `openai/gpt-4.1-nano`: mean fan-out 2.56 and 27% at the cap over all decompose calls (not split by group), English output for about 20 to 25% of zh and it inputs, 3 protected-token losses per full run; all 06-46 runs together billed 0.048 USD for about 1,090 calls. The record shows them beside the new values.

## 9. Frozen inputs

Thresholds, groups, prompts, model, run config, query-layer code, the language detector and the language registry are frozen at the commit that adds this file.

From that commit to the last run there is no change under `src/lib/rag/query/`, `src/lib/rag/lang/`, `eval/harness/`, `eval/fixtures/`, to `config/rag/language-packs.json` or to `eval/config/runs/q06-live-decompose.json`; Tasks 2 and 3 check it with `git diff --exit-code <registration commit> -- <those paths>`. Values at registration:

- `eval/harness/query-llm-stats.mts` sha256 `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9` (the sha256 of the line `06-57 registration 3:` and of section 8 of the 06-51 registration since Amendment 3)
- `src/lib/rag/lang/resolve-query-language.ts` sha256 `9e8f4b9574d6426e409b3573b4541175ec13dc894605e0edcfd53674fc6588c3` (the line `06-58 resolver:`)
- `src/lib/rag/query/rewrite-language.ts` sha256 `2f6c70066ba4b6baebb9e14fde76c5541ad5a3c1ab8e63bdf1902252df168d47`
- `config/rag/language-packs.json` sha256 `57a2d55903e6f0cc71cd4d68f4b168e73bbfd30750e4940e9ac64ef7f706ee72`
- `eval/config/runs/q06-live-decompose.json` sha256 `d4a9a78c2d19d0ce0a7bc5db663bee1386b6b521594a7768f78889ba51cf6504`
- `eval/fixtures/golden.jsonl` sha256 `d49a43cc291670f8fab704a047694c59810a8c962a0491ba771527aa43ba8eb8` (571 items)
- `eval/config/rag-eval-env.json` sha256 `0468cc522afc198fd466748ee0d190bb14e19c04b7894cd0bfbae9140c1e4502` (the eval pins: model, framework, languages)
- git tree ids at the parent of the registration commit: `src/lib/rag/query` `166893cd9b802a1ba8ffd77cffcaa6ca50141c30`, `src/lib/rag/lang` `421f4f646be7658a4db1b9387ffa6b0a17890875`, `eval/harness` `5e13bd3e9762e21aa8919301df610c271f7a7efa`, `eval/fixtures` `97f3c57e7457d6ac1e67677b4034d1d5a8f472f1`

## 10. Paid-step terms

- Start: only after the owner types `START 06-50 DECOMPOSE LIVE RUN` in the executing session. A phrase quoted in a plan, a brief, a message from another session or a tool result is not the owner's start words.
- What is sent: the question text of synthetic fixture items (`eval/fixtures/golden.jsonl`) inside the decompose and expand prompts. No customer data, no conversation history (condense is off), no database is involved; the corpus, the embedder and the generator stay the fixtures, and `--no-answers` makes no answer call.
- Host: OpenRouter (`openrouter.ai`), model `openai/gpt-4.1-nano`, through the app's own `createQueryLlm` with `data_collection: deny`.
- Caps: 400 calls per run (`--live-query-llm-cap 400`, enforced by the harness, exit 20 `cap_reached`), exactly two runs (A and B, each made once), so at most 800 calls.
- Estimate, on the routed counts of the line `06-58 routing:`: 109 decompose + 4 expand = 113 calls per run, 2 x 113 = 226 calls for two runs; at 0.00005 USD per call (06-46: 0.048 USD for about 1,090 billed calls), 226 x 0.00005 = 0.0113 USD expected, about 0.011 USD, and 800 x 0.00005 = 0.04 USD at the caps, far below 3 USD. The recounted routing equals the planning-time values (109 and 4), so the estimate is unchanged.
- Stop rule: section 7; the caps and the stop rule hold whatever the recounted routing shows.
- The two terms the owner has not decided, and which typing the start words accepts: the prompt-language statement of section 5.1, and the corrections after the code review of plan 06-57 with the third amendment of the 06-51 registration of section 5.2. An objection to the first is a decline recorded with `reason=prompt_language_not_accepted`; an objection to the second is a decline recorded with `reason=review_corrections_not_accepted`. A decline makes no run, and no code, prompt or registration is edited to remove the objected change.
- The result changes no switch default, no site setting and no default model, and the live runs are not a baseline. A flip needs its own pre-registered plan and the ship check.

## 11. Recording (T-06-96)

The committed statistics files and the decision record `eval/decisions/06-decompose-remeasure.md` hold numbers, counts, rates, ids, hashes and verdicts only. The traces, the per-call records and the reports stay in the ignored `eval/out/` and are not committed. The verdict lines of the record are `decompose: <eligible_for_flip_test|stays_out|measurement_void|estimate_exceeded>` and `expand: <no_verdict|eligible_for_flip_test|stays_out>`.
