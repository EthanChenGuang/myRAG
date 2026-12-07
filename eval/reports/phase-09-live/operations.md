# Phase 9 operations log (plan 09-25)

Append-only. One row per call a session makes to a hosted project for Phase 9.

- Purpose: free reads of the legal pre-launch project's private bucket `eval-artifacts` and read-only queries for plan 09-25; the upload of plan 09-25's result files only on the owner's go (step S25-2). Plan 09-33 appends later.
- Owner exception: the standing exception of 2026-11-26 12:05Z (non-production databases operated through the Supabase Management API, every operation logged), extended to Legal's pre-launch database by OWNER-STEPS Part 1 step 2 (approved 2026-11-29), as `eval/reports/phase-10-live/operations.md` records.
- Legal reference: sha256 prefix `aa0159ea` (the plain reference is never written here).
- Target check (`phase9_checks.py target`) before the first call and again before any upload.
- Token: proxy-injected network secret for the project's storage host and `api.supabase.com`; requests carry a placeholder header only. No key was read or printed.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-07T09:22:41Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/10-07/ | 09-25 download | 200 |
| 2026-12-07T09:22:46Z | GET | Supabase Storage: object download, legal-eval/10-07/MANIFEST.json | 09-25 download | 200 |
| 2026-12-07T09:22:58Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/10-07/exp2/ | 09-25 download | 200 |
| 2026-12-07T09:23:02Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/10-07/exp2/ | 09-25 download | 200 |
| 2026-12-07T09:23:08Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/chunks.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:11Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/document-map.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:12Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/misses.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:12Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/rankings.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:13Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/ranks.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:13Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/results.json.gz | 09-25 download | 200 |
| 2026-12-07T09:23:14Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/run-head.txt.gz | 09-25 download | 200 |
| 2026-12-07T09:23:15Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/token-counts.json.gz | 09-25 download | 200 |
| 2026-12-07T09:23:15Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/tokens-cl100k.npy | 09-25 download | 200 |
| 2026-12-07T09:23:16Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline-mask.npy | 09-25 download | 200 |
| 2026-12-07T09:23:16Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/cache-arm0-hist.npz | 09-25 download | 200 |
| 2026-12-07T09:23:18Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/cache-arm0-q.npz | 09-25 download | 200 |
| 2026-12-07T09:23:18Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part00 | 09-25 download | 200 |
| 2026-12-07T09:23:22Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part01 | 09-25 download | 200 |
| 2026-12-07T09:23:26Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part02 | 09-25 download | 200 |
| 2026-12-07T09:23:30Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part03 | 09-25 download | 200 |
| 2026-12-07T09:23:34Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part04 | 09-25 download | 200 |
| 2026-12-07T09:23:38Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part05 | 09-25 download | 200 |
| 2026-12-07T09:23:42Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part06 | 09-25 download | 200 |
| 2026-12-07T09:23:48Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part07 | 09-25 download | 200 |
| 2026-12-07T09:23:52Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part08 | 09-25 download | 200 |
| 2026-12-07T09:24:01Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-golden/v1/dev/ | 09-25 download | 200 |
| 2026-12-07T09:24:01Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-tenant/2026-12-04/ | 09-25 download | 200 |
| 2026-12-07T09:24:07Z | GET | Supabase Storage: object download, legal-golden/v1/dev/golden-v1.dev.jsonl | 09-25 download | 200 |
| 2026-12-07T09:24:07Z | GET | Supabase Storage: object download, legal-tenant/2026-12-04/legal-tenant-2026-12-04.tar.gz | 09-25 download | 200 |
| 2026-12-07T09:24:08Z | GET | Supabase Storage: object download, legal-tenant/2026-12-04/SHA256SUMS.tenant | 09-25 download | 200 |
| 2026-12-07T09:49:24Z | POST | Supabase Management API: database query (read_only true) | 09-25 read | 201 |
