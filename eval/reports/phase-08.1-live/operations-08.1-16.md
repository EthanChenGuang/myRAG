# Plan 08.1-16 operations log

One line per call. Counts, paths and hashes; no text, no secret. Target: the private bucket `eval-artifacts` of the medical site's Supabase project only (prefix `medical/phase-08.1/`); target check: the project ref of the URL host hashes to ref8 e9539992. No model call, no Vercel call, no database write. Reads of the private bucket are free reads (R0-11 case (a)); uploads follow R0-11 (D-46) under `eval-artifacts/medical/phase-08.1/review-machine/frozen/`. Bucket calls go through the network proxy, which injects the storage credential; no key value is held by this session.

target ref8: e9539992

Hand-over downloads (read calls, nothing written; each hash equals plan 08.1-05's record and its upload row):

| UTC time | method | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-06T18:39:57Z | GET | eval-artifacts/medical/phase-08.1/review-machine/kept.jsonl | b15a81567156a3503700c573860d92b9855f13070e08b00573380902d814b985 | 200 |
| 2026-12-06T18:39:58Z | GET | eval-artifacts/medical/phase-08.1/review-machine/sample-marks.jsonl | c5f60a342cef6cab01f2e1b976987d7583607fd4e0db5c653ef508e95054ef4e | 200 |
| 2026-12-06T18:39:59Z | GET | eval-artifacts/medical/phase-08.1/review-machine/benchmark-marks.jsonl | 719c44b691cbcbd466590a65b3fbe61d696aa1f221d26df582fd6b7e16fda02f | 200 |
| 2026-12-06T18:39:59Z | GET | eval-artifacts/medical/phase-08.1/review-machine/verdict-document-ids.txt | 7747631cf6e3d17d93d34b9cae900a230110a42245220b825fda509aaf9e0f50 | 200 |
| 2026-12-06T18:40:00Z | GET | eval-artifacts/medical/phase-08.1/review-machine/drop-counts.json | db18155fde7a991f71e26dc9208c17b16d4f078564bd30a5a87ce40df77fc70b | 200 |
| 2026-12-06T18:40:01Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
| 2026-12-06T18:40:08Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |

- 2026-12-06T18:41:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review-machine/frozen/ (read call, nothing written), status 200, 0 objects

Frozen-file uploads (R0-11, D-46; each a new object, no upsert):

| UTC time | method | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-06T18:41:32Z | POST | eval-artifacts/medical/phase-08.1/review-machine/frozen/set.jsonl | 9afcf53110cb3244ea8a59e3ecb08d889d94e80238263d1dc3407bba850d077d | 200 |
| 2026-12-06T18:41:33Z | POST | eval-artifacts/medical/phase-08.1/review-machine/frozen/verdict.jsonl | 528aaec01a0b2507bb6737f1e99b2234864508d0f4474a6504baa5e0077a9d22 | 200 |
| 2026-12-06T18:41:34Z | POST | eval-artifacts/medical/phase-08.1/review-machine/frozen/reserve.jsonl | d0eb6857168538f8f3e14aab3d22914eea0a0352d459685bf55ab0aac194f275 | 200 |
| 2026-12-06T18:41:34Z | POST | eval-artifacts/medical/phase-08.1/review-machine/frozen/split-manifest.json | 2bc82f90d2147a514e909da5fb991a8eb9fd8a5e50b5c5341ff57acb3b5eef8e | 200 |
| 2026-12-06T18:41:35Z | POST | eval-artifacts/medical/phase-08.1/review-machine/frozen/golden-v1-rejected.txt | 9758f4c2f054b52d85f3cd5b8c9f66e5eb9de1fb54aa51326c2556d5ae997026 | 200 |

Read-back of the uploads (read calls, nothing written; each hash equals its upload row):

| UTC time | method | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-06T18:41:39Z | GET | eval-artifacts/medical/phase-08.1/review-machine/frozen/set.jsonl | 9afcf53110cb3244ea8a59e3ecb08d889d94e80238263d1dc3407bba850d077d | 200 |
| 2026-12-06T18:41:40Z | GET | eval-artifacts/medical/phase-08.1/review-machine/frozen/verdict.jsonl | 528aaec01a0b2507bb6737f1e99b2234864508d0f4474a6504baa5e0077a9d22 | 200 |
| 2026-12-06T18:41:41Z | GET | eval-artifacts/medical/phase-08.1/review-machine/frozen/reserve.jsonl | d0eb6857168538f8f3e14aab3d22914eea0a0352d459685bf55ab0aac194f275 | 200 |
| 2026-12-06T18:41:42Z | GET | eval-artifacts/medical/phase-08.1/review-machine/frozen/split-manifest.json | 2bc82f90d2147a514e909da5fb991a8eb9fd8a5e50b5c5341ff57acb3b5eef8e | 200 |
| 2026-12-06T18:41:42Z | GET | eval-artifacts/medical/phase-08.1/review-machine/frozen/golden-v1-rejected.txt | 9758f4c2f054b52d85f3cd5b8c9f66e5eb9de1fb54aa51326c2556d5ae997026 | 200 |
