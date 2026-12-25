---
phase: 08-python-retrieval-service
plan: 30
status: complete
requirements: [PYR-05]
---

# 08-30 Summary

## Task 1: design (owner, 2026-12-24)
- Option `alternate-small` on `rag-fin`: a TS window, then a Python window.
- Each window closes at 30 or more chat rows, by count and not by a fixed duration. The question list `08-30-QUESTIONS.md` holds 36, asked once in each window.
- `RAG_RETRIEVAL_LOG=ids` approved. Read-only export of the two windows approved: `created_at`, `channel`, `stage_latency` only.
- Owner's words: "08-30 按 alternate-small 在 rag-fin 测量，每个窗口至少 30 条聊天记录；同意 RAG_RETRIEVAL_LOG=ids，同意只读导出两个窗口的 created_at、channel、stage_latency。"
- `rag_retrieval_log` exists on the finance database (catalog check, read-only).

## Task 2: windows
- Redeploy with the 08-29 variables: `dpl_5v2DVfjGpjaZBfiw1X8uaocbiiUF`, commit `c6ca5041`, READY 2026-12-24T20:29:41Z.
- TS window: 2026-12-24T20:29:41Z to 21:30:48Z, 36 chat rows, 0 embed rows, first row 21:19:07Z, last 21:30:31Z.
- Python window: `dpl_14AENc3CdXqxQRRUb423XCCbGgK1`, commit `c6ca5041`, READY 2026-12-24T21:35:14Z; 36 chat rows, 0 embed rows, first row 2026-12-25T10:29:16Z, last 10:34:59Z. No early stop.
- Python window closed 2026-12-25T10:44:17Z: with the owner's consent the orchestrator set `RAG_RETRIEVAL_RUNTIME=ts` and `RAG_RETRIEVAL_LOG=off` (it cannot delete variables; both equal the unset defaults) and redeployed `c6ca5041` as `dpl_7MbuPW1XzvQKXRbdYEfQiHjko6ox`, READY 10:44:17Z.
- After the switch back: the site answers 200. No chat was sent on the new deployment, so the absence of `python_runtime` in a trace rests on the setting, not on an observed request.
- Order effect to state in the report: the same 36 questions run second under Python, so database caches may favour that window.

## Task 3: export and report (done)
- `eval/reports/phase-08/stage-5/latency.json` and `latency.md`, written by `rag_eval.runtime_latency` from 72 rows (36 per group, minimum 30). The export (three columns) stays in the git-ignored private directory.
- Python served 36 of 36 requests: fallback rate 0%, 0 unsupported.
- Retrieval total p50 / p95: TS 782 / 3663 ms, Python 717 / 2800 ms (the Python total includes the hop). Budget 1000 / 2000 ms: both within at p50, both over at p95.
- Search p50 / p95: TS 429 / 2645 ms, Python 273 / 1267 ms, plus the `python_runtime` hop 98 / 176 ms. The first request's hop took 3753 ms after an idle night and was still served by Python.
- The embed profile had no traffic, so it was not measured.

## Limits of the reading
- The difference does not show that Python is faster: the same questions ran second under Python, 13 hours later, with one reader and 36 rows a side. Database caches and load differ between the windows.
- One pass of each window, not repeated alternation.
