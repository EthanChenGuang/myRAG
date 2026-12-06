---
phase: 10-legal-domain-site
plan: 06
status: complete
requirements: [SITE-08]
completed: 2026-12-05
---

# 10-06 SUMMARY: legal golden set v1

## Outcome

Golden v1 is frozen. It has **579 items** (DEV 293, TEST 286; 459 answerable, 120 no-answer, share 0.207). They sit in the private `eval-artifacts` bucket of the legal project under `legal-golden/v1/`; the repository holds counts and hashes only. **Golden v1 had no human review.** The lawyer's review was replaced by one machine read of every item (Amendment 1 of `10-GATES.md`, owner decision 47, 2026-12-05). Only items with the verdict `ok` were frozen, every id carries the marker `m`, no item carries `native_review`, and provenance stays `claude_draft` / `paraphrased`.

- `sha256: 2e4bffbb5fa3deab0daa4463e801d18db9aa9173e00161796a1ec4d6265467dd`
- `dev file sha256: 88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8` (293 items)
- `test file sha256: 72a17c146fd5144a6318fa4c1e0dfc29b864f49ff55f1c8fc8cab35f30f78c26` (286 items)
- golden-set manifest `legal-golden-v1` version 1, `manifest_sha256 26fba5f4…23a4`; corpus manifest `b6a07e21…ab44`
- version name: `v1`

## Final counts (DEV / TEST)

rule_lookup 60 / 60, norm_reference 27 / 30, multi_unit 30 / 30, point_in_time 26 / 16, definition 30 / 30, decision 30 / 30, paraphrase 30 / 30, refusal kinds 1 to 4: 15 / 15 each.

## Rules

| Rule | Result |
|---|---|
| G3-1 split | PASS |
| G3-2 quotes | PASS |
| G3-3 composition | FAIL (norm_reference dev 27 of 30; point_in_time dev 26 of 30; point_in_time test 16 of 30). A registered reading, not a stop: the slice rules of G4 and G8 do not read these three slices. The point_in_time TEST shortfall was accepted by the owner, option (a), on 2026-12-04 |
| G3-4 spot check | PASS (six types redrafted once; each re-read with 0 errors) |
| G3-5 | PASS (machine read, no human review); `G3-5 machine errors: high (point_in_time)`, 17 of 59 errors |
| G3-6 | PASS: OS-06-1 spend $10.14 against the $15.00 cap |
| G3-7 | PASS: kept by hash split 579 of 579 |

## Machine read (step OS-06-2, `claude-fable-5-2`, Message Batches, direct API)

| type | read | ok | error | unread |
|---|---|---|---|---|
| rule_lookup | 136 | 130 | 6 | 0 |
| norm_reference | 62 | 57 | 5 | 0 |
| multi_unit | 69 | 65 | 4 | 0 |
| point_in_time | 59 | 42 | 17 | 0 |
| definition | 70 | 69 | 1 | 0 |
| decision | 70 | 70 | 0 | 0 |
| paraphrase | 68 | 65 | 3 | 0 |
| refusal kind 1 / 2 / 3 / 4 | 36 / 36 / 35 / 36 | 36 / 36 / 33 / 34 | 0 / 0 / 2 / 2 | 0 |

Round 1 sent all 677 requests; 38 were cut at `max_tokens` 800 (thinking is always on for this model). Round 2 resent exactly those 38 at 2,000 tokens and got a verdict for every one.

## Spend

- OS-06-1 (draft, spot check, redrafts; Anthropic direct, route B): **$10.14** (cap $15.00), 3,150 usage lines.
- OS-06-2 (machine read): **$15.61** (cap $35.00 set by the owner's start phrase; counted bound $21.11 for round 1 and $2.19 for round 2).

## Owner steps and decisions

- Route B for OS-06-1 (Anthropic direct with `MYRAG_EVAL_ANTHROPIC_KEY`): the owner chose it, relayed by the orchestrator. The owner started the step at 2026-12-04T14:02 by typing "start OS-06-1 route B" in this session.
- point_in_time TEST shortfall: the owner answered "a, accept" at 2026-12-04T15:22.
- decision 47: approved $35. The owner started OS-06-2 at 2026-12-05T23:02 by typing "start OS-06-2 machine review cap $35" in this session.
- Review pack delivery, route (a): the orchestrator decided it under the owner's standing rule. The pack was uploaded on 2026-12-04 and is now unused (Amendment 1).

## Deviations

1. **Drafting route.** The repository drafter cannot target a type, a unit, a split, a refusal kind or a pair of versions, so the scratch driver `golden_draft.py` was used. It validates every item with `GoldenItem`. The route moved from OpenRouter to Anthropic direct (owner).
2. **point_in_time items** are `version_compare` with two sub-questions and no `versions` sub-model. Every version of an act gets the same document name in the backfill, and `VersionsSpec` refuses two spans of one document name.
3. **paraphrase links** use the tag `pair:<id>`, because the contract allows `pair_of` only for the cache categories. 55 links survive the freeze; the others point to `rule_lookup` items that were trimmed or redrafted, and were removed.
4. **Draft incidents** (all spend counted):
   - With a 700-token reply limit, Sonnet 5.5's thinking used up the whole reply for many multi_unit and point_in_time calls. Thinking was turned off (`between_tools`) and those two types were drafted again.
   - The spot check showed three driver faults: article suffixes were cut off (e.g. `452-sexiesdecies` read as `452`), the checker saw only the first 4,000 characters of a unit, and decisions were checked without their Motivazione. All three were fixed, and the drafting prompt was tightened (the answer says only what the quotes contain, quotes up to 60 words).
   - rule_lookup got one redraft for its count (TEST 59 of 60) and a second, separate redraft after the spot check. Each trigger allowed one redraft.
5. **Task 2 verify.** Its last step, a grep for key-shaped strings over `.planning`, matches only `sk-ant-proxy-injected-placeholder`. That placeholder is in older 08.1 planning files already on trunk, which this plan may not edit. No key is in any file; every other check of the verify passes.
6. **Helper fix.** The orchestrator's `fix/10-24-type-tag` (`2ee12b15`) was merged as a fast-forward before `golden-review` ran. The helper's per-type reading now takes the type from the `type:` tag.

## Gates run

- `phase10_checks.py`: `decisions`, `stop-answers`, `pushed` (with `--step-head`), `preflight` OS-06-1 and OS-06-2 (both saved, `ok preflight`), `owner-started` OS-06-1 and OS-06-2, `jsonl`, `sha`, `egress`, `spend` (both caps), `golden-review --machine-read`, `golden-freeze --machine-read`. The Task 1 and Task 3 verify blocks exit 0; Task 2's exits 0 except for the placeholder grep (deviation 5).
- `checks/test_phase10_checks.py`: 50 tests OK after the type-tag merge.
- `rag_eval.golden_set bump` and `verify` on the frozen file: ok.
- No product code changed, so typecheck, vitest and the CI scripts were not run. No product or package path changed (Task 3 verify).

## Private files (not committed)

The following are under `eval/golden/private/legal/golden/`: draft files, `draft-checked.jsonl`, `draft-sources.jsonl`, `usage.jsonl`, `usage-review.jsonl`, `spotcheck.json`, run heads, `review/` (machine-review, reasons, round results, reader prompt, the unused review pack), `golden-v1*.jsonl`, the manifest and `REVIEW-NOTE.txt`. The bucket holds the frozen files, the manifest, the review note and `machine-review.jsonl`.

The scratch driver is `$S/golden_draft.py` (sha256 `cb34e479…8921`). It lives only in the executor container; the orchestrator may copy it to `ops/orchestrator-briefs/eval-legal/`.

## Deferred

- Slices below 30 (norm_reference DEV, point_in_time DEV and TEST): an owner decision if they should be read later, which needs a version bump of the set.
- A golden v2 with real (`human`) items comes from plan 10-13, not from this plan.
