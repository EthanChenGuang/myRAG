# Plan 10-06 operations log

Append-only. One line per call a session made to the legal project for plan 10-06 (D-02, revision 1). No key, question, answer or corpus text.

- Legal reference: sha256 prefix `aa0159ea` (the plain reference goes to the orchestrator for the ledger, never here).
- Target check before every call: the reference equals the legal reference of plan 10-01 and is neither the production nor the medical reference. Result 2026-12-04T14:57Z: passed.
- Storage key: no fetch. The storage service key for the legal project's host is a proxy-injected network secret of the executor container; the request carries a placeholder header only. No key was read, printed or written.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-04T14:57:32Z | POST (write) | Supabase Storage: object upload, private bucket `eval-artifacts`, `legal-golden/review/review-pack.csv` (no upsert) | review pack of task 2 for the lawyer (delivery route (a), orchestrator decision under the owner's standing rule) | 200 |
| 2026-12-04T14:57:33Z | POST (write) | Supabase Storage: object upload, `legal-golden/review/review-pack.csv.sha256` (no upsert) | hash file beside the pack | 200 |
| 2026-12-04T14:57Z | GET | Supabase Storage: download of the two objects | round-trip check: SHA-256 of both downloads equals the local files | 200 |
| 2026-12-05T23:11:24Z | POST (write) | Supabase Storage: object upload, `eval-artifacts`, `legal-golden/v1/golden-v1.jsonl` (no upsert); target check passed, storage key proxy-injected (no fetch) | freeze of golden v1 (task 3) | 200 |
| 2026-12-05T23:11:24Z | POST (write) | Supabase Storage: object upload, `legal-golden/v1/golden-v1.manifest.json` | freeze manifest | 200 |
| 2026-12-05T23:11:25Z | POST (write) | Supabase Storage: object upload, `legal-golden/v1/dev/golden-v1.dev.jsonl` | DEV half | 200 |
| 2026-12-05T23:11:25Z | POST (write) | Supabase Storage: object upload, `legal-golden/v1/test/golden-v1.test.jsonl` | TEST half | 200 |
| 2026-12-05T23:11:26Z | POST (write) | Supabase Storage: object upload, `legal-golden/v1/REVIEW-NOTE.txt` | review note (Amendment 1) | 200 |
| 2026-12-05T23:11:26Z | POST (write) | Supabase Storage: object upload, `legal-golden/v1/review/machine-review.jsonl` | machine verdicts of OS-06-2 | 200 |
| 2026-12-05T23:11Z | GET | Supabase Storage: download of the six objects | round-trip check: SHA-256 of every download equals the local file | 200 |
