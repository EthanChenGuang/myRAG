---
quick_id: 261218-0pb
status: complete
commit: dae4d171a
branch: ci/merge-train-104d
---

# Quick 261218-0pb summary

Resolves 04-56 review L-1 (Low, pre-existing docs). AGENTS.md section 6 re-run rules that ended at 1048 now continue with
1051, 1052 and 1059: the 08xx block and 0851–0864 orders, the 0936/0938 order, the 1035/1036/1043 parentheticals, and the
Phase 12 rules (1026 chain, 1035/1036/1043/1044, 1046). 1062 (lexical index advice) redefines nothing, so it gets no rule.

`tests/rag/agents-guide.test.ts`: the 1046 fragment asserts the new text; a new Phase 12 fragment asserts the
1035/1036/1043/1044 rule; a new test asserts no section-6 rule stops at 1048 and that both "in that order" chains end
1048, 1051, 1052 and 1059.

Verification: `npx vitest run tests/rag/agents-guide.test.ts` 419/419 pass; with the old AGENTS.md the three new or changed
assertions fail.
