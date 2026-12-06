---
phase: 10-legal-domain-site
plan: 05
status: complete-with-deviations
branch: exec/10-05-resume
---

# 10-05 summary: baseline ingest of the legal corpus

Record: `eval/reports/phase-10-live/baseline-ingest.md` (closing line `baseline ingest recorded`); operations: `eval/reports/phase-10-live/operations.md`; OS-05-2 runbook: `10-05-OS-05-2-RUNBOOK.md`.

## Outcome

| Rule | Reading |
|---|---|
| G2-1 | PASS: dry-run projection $0.27 |
| G2-2 | PASS: embedding spend $2.29 (OS-05-1 upper bound $2.28, OS-05-2 $0.013 by the provider) under the $3.00 cap |
| G2-3 | PASS: 699 of 699 manifest files `ready`, 677 lineages with one current version each |
| G2-4 | PASS: 699 of 699 stored hashes equal the manifest `sha256_md` |
| G2-5 | PASS with a deviation: one tenant key in every table; R 5 of 5 answered (sources 1, 6, 3, 2, 7 from the app log), E 5 of 5 strict refusal with no source |
| G2-6 | recorded: chunk tokens median 163, p90 653, max 754, 4.07% above 700; article headings 86.7%; database 1.29 GB |

Backup: corpus archive and full `manifest.csv` in the private `eval-artifacts` bucket of the legal project.

## Deviations (each recorded with its reason)

- Owner decision: `RAG_SECTION_PATH_FIT=true` for the A09 versions, B161 and A02 version 3 (fingerprint differs from the other documents). The stack ran from a worktree of `main` for the trunk fixes; this branch took no further merge.
- G2-5: `probe_g25.py` counted sources from `documentSources`, which the chat route sends only for Claude Sonnet 4; source counts taken from the local app log (owner decision).
- OS-05-2 cost: the provider report is a key total in USD ($0.013), so `usage.jsonl` has no `provider_report` line for it.
- Task 3's automated verify therefore fails on `isolation`, `owner-started` (no per-model usage line; the OS-05-2 preflight file is on the owner's machine) and `spend --need OS-05-2:provider_report`; tasks 1 and 2 verifies pass.
- The registered `embed-bytes` reading fell from $2.28 to $1.67 because `rag_retry_ingestion_job` resets the retry counters the query multiplies by; $2.28 is kept as the bound.

## Product defects found and fixed on trunk during the run

1028 to 1030 (retry and writer guards), 1031 (writer statement timeout), 1032 and 1033 (whole-version writer timeouts; publish flip without index rewrites), `80fec8dc` (legal clause path fit; settle from the published version; 110 s callback timeout), `e1c31e7f` (parse-external settles from the published version). Open: the probe script's source count (plan-side tool, not product code).
