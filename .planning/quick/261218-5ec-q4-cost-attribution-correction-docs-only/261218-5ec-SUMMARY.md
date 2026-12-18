---
quick_id: 261218-5ec
status: complete
branch: fix/04-56-to5-q4
---

# Quick 261218-5ec summary

Docs only. Corrected the q4 cost attribution in three files, per `.planning/debug/04-56-to5-q4-term-order.md`:

- `04-CONTEXT.md` D-37 "Why" now states the debug conclusion with a link (same 13 terms, cut at wlbk0, LIMIT 29513, identical results, helper about 1 ms, gap likely from unalternated block runs). The D-37 decision is unchanged. An orchestrator-decision line follows D-37: switch stays off, 04-56 FAIL not rerun, a future cost reading needs a separately registered alternating-arm gate (like 04-62) with a per-call row-equality assertion.
- `04-56-SUMMARY.md` and `.planning/proposed/scale-rollout/LEXICAL-TERM-ORDER-BENCH.md`: the wrong sentence is struck through and followed by a "Correction (2026-12-18, debug 04-56-to5-q4)" paragraph. No number, verdict or threshold changed; `04-56 gate: FAIL (TO-5)` kept.

Not touched: product code, SQL, tests, `lexical-term-order-gate.json`. Run inline (no planner or executor subagent) because the change is three text edits.
