---
quick_id: 261201-hns
mode: quick
branch: quick/04.4-gap-closure
base: origin/verify/04.4 (ef01724c)
---

# Quick 261201-hns: close the free 04.4 verification gaps

These are the orchestrator's tasks. The rules: USD 0, fixture runs only, nothing signed on the owner's behalf, no PR, no force-push, and a commit and push after each task.

1. Re-run both 4.4 gate specs unchanged, one after the other, on the PGlite fixture with no network, and record the verdicts (D-37).
2. Bring the decision record `eval/decisions/04.4-lexical-scoring.md` up to date: the hashes on disk and a log of the train-42 run. Change only facts, never a decision or a signature.
3. Fix `AGENTS.md:176` so that it names 0936 and 0938 as the newest search bodies and gives the full re-run chain.
4. Run `/gsd-secure-phase 04.4` for plans 20-26 and update `04.4-SECURITY.md`.
5. Update `04.4-VERIFICATION.md`.
