# Phase 11 later waves: plan check, iteration 2 (deep pass)

Checked at commit 5dab34ef on branch `plan/11-later-waves`. Plans 11-10, 11-24 and 11-11 to 11-18 were read in depth. Stubs 11-19 to 11-23 were read only to see whether their contracts agree with the rest.

## Verdict: ISSUES FOUND (0 blockers, 2 warnings, 2 info)

## How the checks were done
1. **Helper calls.** A script parsed the `<automated>` lines of 11-11 to 11-18 and found 477 helper calls (527 when the task actions are counted too). Each call was compared with `build_parser()` of the current helper (52 commands), with Table 4 of 11-10, with the task text of 11-24 and with the "Helper needs" tables of `drafts/item-1..4-fragment.md`. Every command and every flag is either already in the helper or specified by 11-10 or 11-24, and the plan that adds it is in the caller's `depends_on`. Misses: 0. The script first flagged `terms --sets/--verdicts` and `translation-counts --stage estimate|done` flags as missing. These are false alarms: the flags sit in continuation rows of the fragment tables.
2. **Record labels.** 151 labels that the verify lines read were checked. Misses: 0. Two needed a closer look and both hold:
   - `site setting VOYAGE_API_KEY` is written by G7-14 (5).
   - `dry run: model openai/gpt-4.1-nano, embedding profile` is printed by the product CLI (`src/lib/rag/ingest/translate/cli.ts:89`), and 11-18 copies it into the record unchanged.
3. **Early-pass branches.** `stop-answers --ended` fails when no record carries the decision-16 outcome line (helper `cmd_stop_answers`), even with `--allow-missing`. The `ladder-not-run` fragment row also fails when its reason line is absent.
4. **Owner decisions 17 to 29.** Every branch has a reading and none dead-ends. The R-18 `DECISION_VALUES` match the reading columns. One exception is W-1 below.
5. **Paid steps.** This item was spot-checked, not audited line by line. Every Anthropic call runs with the other key variables removed (`env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`). No verify reads the TEST split. Every final verify asserts no changes under `src scripts supabase config ...`.
6. **11-10 and 11-24.** Both are TDD: tests come first and each failing clause has its own case. Both state about 150k executor tokens. The interfaces are fully specified, with the fragments given by reference.

## Warnings
**W-1 [context_compliance] `11-GATES.md` section LW, decision table rows 19, 27 and 29.**
- **Rule that must hold:** each decision's "Accepted values" column lists every value that has a registered reading.
- **What is wrong:** the column reads "`(a)` or `(b)`". But the "What every answer leads to" column registers a (c) reading for all three. R-18 `DECISION_VALUES` (in 11-10) accepts (c). O-19 offers `c` for decision 19. The 11-12 verify matches `owner decision 19 (c)`. An owner reading only the accepted-values column cannot pick (c) for 27 or 29.
- **Example fix:** add `or (c)` to the three cells, and mention (c) for 27 and 29 in O-34.

**W-2 [scope_sanity] 11-24.**
- **Rule that must hold:** each plan fits in about 150k executor tokens.
- **What is wrong:** 11-24 adds 21 commands, 6 reading rule sets, one failing test per `Fails on` clause, and a `VerifyLinesParse` pass over more than 400 calls. Its budget is the same as 11-10, which adds 13 commands. This is the denser half.
- **Example fix:** re-estimate it, or split G8 and G9 (task 2) into their own plan that depends on 11-24 task 1.

## Info
- **I-1.** Flag semantics for the new commands live only in `drafts/item-*-fragment.md`, which 11-10 cites by reference. Executors must read those fragments.
- **I-2.** Paid-step caps and their single starters were not re-derived line by line in this pass. A full ledger audit of A-21 and the caps is advisory.
