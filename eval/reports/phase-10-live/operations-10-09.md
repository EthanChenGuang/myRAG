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
