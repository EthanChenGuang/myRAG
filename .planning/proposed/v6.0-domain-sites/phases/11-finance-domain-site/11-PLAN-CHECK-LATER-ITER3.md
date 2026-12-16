# Plan check, later waves, iteration 3 (2026-12-07, branch plan/11-later-waves, a2252a33)

Verdict: ISSUES FOUND: 0 blockers, 1 warning, 2 info.

## Checked
- Waves of 11-10..11-25 recomputed from depends_on: all match frontmatter and 11-PLAN-INDEX.md (11-24 w6, 11-25 w7, 11-12/14/21 w7, 11-13/15/17 w8, 11-18 w9, 11-16 w10, 11-19 w11, 11-20 w12, 11-22 w13, 11-23 w14).
- Same-wave files_modified: wave 7 (11-12, 11-14, 11-21, 11-25) and wave 8 (11-13, 11-15, 11-17) disjoint.
- Helper calls: 11-11..11-14 call no G8/G9 command (0 matches); G8/G9 calls in 11-15 (1), 11-16 (10), 11-17 (8), 11-18 (6) all sit in plans with 11-25 in depends_on. 11-12..11-14 reach G7 through 11-24. Current suite (LATER_PLANS = 11-11) passes.
- MIN_CALLS: 11-10 (50, per-line distinct, summed), 11-24 (250 of 288), 11-25 (400 of 551) use the same wording. 11-25 excludes 11-10/24/25 with a stated reason (their own lines call py_compile and the test file).
- 11-24 and 11-25: commands, test classes and named failing cases written before the commands (test-first).
- Paid steps: 20 OS rows of 11-11..11-18; every estimate within its cap; cap sums within caps (embed-arms 2.28/3.00, terminology-arms 6.95/7.00, doctr-arms 4.58/5.00); one cost source each; 11-15 Anthropic via resolve_anthropic_key with env -u of the three other key variables; spend-above-cap stops registered.

## Issues
W-1 (WARNING, 11-16 must_haves line 28, 11-18 OS-18-2/OS-18-4, 11-PLAN-INDEX "Paid and live steps"): OS-16-1, OS-16-3, OS-18-2, OS-18-4 are "automatic" under caps above $3.00 (terminology-arms $7.00, doctr-arms $5.00), where A-21 does not apply (11-GATES line 278). Their starter is only implied by the cap's owner line. Fix: state per step that the starter is the owner's decision-4 line for that cap (no step runs before it), or make each an owner word.

I-1 (INFO, 11-25 estimate 150,000): at the limit; acceptable because each task commits and pushes and a continuation resumes from the tip. Split only if task 2 runs over.

I-2 (INFO, 11-15 line 63/132): MYRAG_EVAL_ANTHROPIC_KEY is reached only through resolve_anthropic_key; name the variable and the ANTHROPIC_BASE_URL check in the action for clarity.

No blocker introduced since iteration 2.
