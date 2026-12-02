---
quick_id: 261202-rlr
slug: medical-reimport-35
type: ops
---
# Medical project: apply 1022, Large, re-import the 35 not-ready files, back to Micro

Owner decision (orchestrator, 2026-12-02): 「同意：医疗库应用 1022；调 Large 导入剩下 35 个文件，导完调回 Micro」.
Owner start phrase typed in this executor session at 2026-12-02T19:52Z: 「医疗库：应用 1022，调 Large，导入 35 个文件，完成后调回 Micro：开始」.
Target: medical project fsgaeysipkukqoocgzbx only. Code: main 7417cc15 (merge train 62).

1. Apply 1022: CREATE INDEX CONCURRENTLY, then the migration file. Verify the body and the index.
2. Resize to ci_large and wait for ACTIVE_HEALTHY.
3. Restore the v2 manifest and PDFs from the private bucket. Start the local sidecar and the local app. Resume bcd4c601 (Ray, concurrency 1). Run one final catch-up batch for whatever is left.
4. Verify the ready count of the 228 and stale chunks, then run lexstats compact and check.
5. Resize to ci_micro in all cases, at the latest 4.5 h after the Large resize.
Records: operations log at eval/reports/phase-08.1-live/operations-medical-reimport-35.md (counts, ids and error classes only).
