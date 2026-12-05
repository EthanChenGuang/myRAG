# Plan 10-09 operations log

Append-only. One line per key fetch or bucket call on the legal project made by a session for plan 10-09. No key, no file content.

- Legal reference: sha256 prefix `aa0159ea` (plain reference in the orchestrator ledger only).
- Target check before every call: the reference equals the legal reference recorded by plan 10-01 and is neither the production nor the medical reference. Result 2026-12-04T13:19Z: passed. Continuation run: passed again 2026-12-05T21:59:51Z (sha256 prefix of the URL reference recomputed, `aa0159ea`).
- Key: proxy-injected network secret for the legal project's storage host; the request carries a placeholder header only. No key was fetched, read, printed or written.

| UTC time | Method | Call kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-04T13:19:58Z | POST | Storage API: list objects, bucket `eval-artifacts`, prefix `terminology/` | look for the owner's IATE export | 200 (empty) |
| 2026-12-04T13:20:02Z | POST | Storage API: list objects, bucket `eval-artifacts`, root | confirm no other folder holds the export | 200 (one folder, the corpus) |
| 2026-12-05T21:59:55Z | GET | Storage API: download object, bucket `eval-artifacts`, prefix `legal-corpus/2026-12-04/`, the archive's `.sha256` file | corpus re-download for the TRAIN split (`tools/download-corpus.sh legal`) | 200 |
| 2026-12-05T21:59:56Z | GET | Storage API: download object, same prefix, `SHA256SUMS-contents.txt` | same | 200 |
| 2026-12-05T21:59:57Z | GET | Storage API: download object, same prefix, the Markdown and metadata archive (13.9 MB) | same; archive checksum and per-file checksums OK, into `eval/golden/private/legal/corpus/` (git-ignored) | 200 |
| 2026-12-05T22:07:23Z | — | Target check before the upload | URL reference sha256 prefix `aa0159ea`, not the production or medical reference | passed |
| 2026-12-05T22:07:23Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/src/eurovoc_skos_core.zip` (8769552 bytes, sha256 `26288b34…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:25Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build/g65-codes.json` (247 bytes, sha256 `724a2843…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:26Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build/s1-eurovoc.csv` (40949 bytes, sha256 `50e1f614…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:26Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build/s3-abbreviation-candidates.csv` (4642 bytes, sha256 `9dbea0ac…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:26Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build/train-df.json` (652470 bytes, sha256 `47e43b6f…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:27Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build/union-dense.csv` (40949 bytes, sha256 `50e1f614…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:27Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build/union.csv` (40949 bytes, sha256 `50e1f614…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:28Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build-before-review/build-strata.csv` (6242 bytes, sha256 `aa638ba9…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:28Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build-before-review/s1-eurovoc.csv` (40949 bytes, sha256 `50e1f614…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:28Z | POST | Storage API: upload object, bucket `eval-artifacts`, `terminology/build_terms.py` (15443 bytes, sha256 `842332e6…`) | build hand-off for plan 10-22; owner's go typed in this session 2026-12-05T22:07Z | 200 |
| 2026-12-05T22:07:36Z | GET | Storage API: download object `terminology/src/eurovoc_skos_core.zip` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:38Z | GET | Storage API: download object `terminology/build/g65-codes.json` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:38Z | GET | Storage API: download object `terminology/build/s1-eurovoc.csv` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:39Z | GET | Storage API: download object `terminology/build/s3-abbreviation-candidates.csv` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:40Z | GET | Storage API: download object `terminology/build/train-df.json` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:41Z | GET | Storage API: download object `terminology/build/union-dense.csv` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:42Z | GET | Storage API: download object `terminology/build/union.csv` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:43Z | GET | Storage API: download object `terminology/build-before-review/build-strata.csv` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:44Z | GET | Storage API: download object `terminology/build-before-review/s1-eurovoc.csv` | upload check: sha256 match | 200 |
| 2026-12-05T22:07:44Z | GET | Storage API: download object `terminology/build_terms.py` | upload check: sha256 match | 200 |
