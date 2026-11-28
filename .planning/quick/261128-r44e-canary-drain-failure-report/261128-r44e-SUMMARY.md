---
quick_id: 261128-r44e
status: complete
date: 2026-11-28
retroactive: true
commits: [a081fff4]
---
# Quick 261128-r44e: backend-canary drain failure names leftover outbox rows

- retroactive: true
- Commit(s) on main: a081fff4
- Train/PR: Train 44 (PR #145)
- Files: tests/rag/canary/factory.ts

## Evidence
Evidence is the two backend-canary CI failures on PR #145 named in the commit message; no test counts stated. The underlying race was fixed separately in quick 261128-hnm.
