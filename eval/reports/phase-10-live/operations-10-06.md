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
