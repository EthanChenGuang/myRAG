# Plan 10-09 operations log

Append-only. One line per key fetch or bucket call on the legal project made by a session for plan 10-09. No key, no file content.

- Legal reference: sha256 prefix `aa0159ea` (plain reference in the orchestrator ledger only).
- Target check before every call: the reference equals the legal reference recorded by plan 10-01 and is neither the production nor the medical reference. Result 2026-12-04T13:19Z: passed.
- Key: proxy-injected network secret for the legal project's storage host; the request carries a placeholder header only. No key was fetched, read, printed or written.

| UTC time | Method | Call kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-04T13:19:58Z | POST | Storage API: list objects, bucket `eval-artifacts`, prefix `terminology/` | look for the owner's IATE export | 200 (empty) |
| 2026-12-04T13:20:02Z | POST | Storage API: list objects, bucket `eval-artifacts`, root | confirm no other folder holds the export | 200 (one folder, the corpus) |
