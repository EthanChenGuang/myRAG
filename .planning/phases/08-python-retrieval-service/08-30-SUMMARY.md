---
phase: 08-python-retrieval-service
plan: 30
status: in_progress
requirements: [PYR-05]
---

# 08-30 Summary (in progress)

## Task 1: design (owner, 2026-12-24)
- Option `alternate-small` on `rag-fin`: a TS window, then a Python window.
- Each window closes at 30 or more chat rows, by count and not by a fixed duration. The question list `08-30-QUESTIONS.md` holds 36, asked once in each window.
- `RAG_RETRIEVAL_LOG=ids` approved. Read-only export of the two windows approved: `created_at`, `channel`, `stage_latency` only.
- Owner's words: "08-30 按 alternate-small 在 rag-fin 测量，每个窗口至少 30 条聊天记录；同意 RAG_RETRIEVAL_LOG=ids，同意只读导出两个窗口的 created_at、channel、stage_latency。"
- `rag_retrieval_log` exists on the finance database (catalog check, read-only).

## Tasks 2 and 3
Open. The TS window opens when the redeploy with the 08-29 variables is READY.
