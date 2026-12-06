# Plan 10-22 operations log

Append-only. One line per key fetch, bucket call, Auth admin call or route call made by a session for plan 10-22. No key, no token, no file content.

- Legal reference: sha256 prefix `aa0159ea` (plain reference in the orchestrator ledger only).
- Target check before the first call: the reference equals the legal reference recorded by plan 10-01 and is neither the production nor the medical reference. Result 2026-12-06T09:13:44Z: passed.
- Key: proxy-injected network secret for the legal project's storage host; the request carries a placeholder header only. No key was fetched, read, printed or written.
- No Auth admin call, no deployment read and no call to the site's admin routes was made (no importable source, G6-8 not met: no reviewer, owner decision 48 (b)).

| UTC time | Method | Call kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-06T09:13:44Z | GET | Storage API: download object, bucket `eval-artifacts`, `terminology/build/train-df.json` | hash check against plan 10-09 (read only) | 200 |
| 2026-12-06T09:13:45Z | GET | Storage API: download object, `terminology/build/s1-eurovoc.csv` | same | 200 |
| 2026-12-06T09:13:45Z | GET | Storage API: download object, `terminology/build/union.csv` | same | 200 |
| 2026-12-06T09:13:46Z | GET | Storage API: download object, `terminology/build/union-dense.csv` | same | 200 |
| 2026-12-06T09:13:47Z | GET | Storage API: download object, `terminology/build/s3-abbreviation-candidates.csv` | same | 200 |
| 2026-12-06T09:13:47Z | GET | Storage API: download object, `terminology/build/g65-codes.json` | same | 200 |
| 2026-12-06T09:13:48Z | GET | Storage API: download object, `terminology/build-before-review/build-strata.csv` | same | 200 |
| 2026-12-06T09:13:48Z | GET | Storage API: download object, `terminology/build-before-review/s1-eurovoc.csv` | same | 200 |
| 2026-12-06T09:13:49Z | GET | Storage API: download object, `terminology/build_terms.py` | same | 200 |
