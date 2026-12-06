# Plan 08.1-27 operations log

One line per call. Counts, paths and hashes; no text, no secret. Target: Supabase project of the medical site only (the private bucket `eval-artifacts`, prefix `medical/phase-08.1/`). Purpose: the cross-review of golden v1 (owner decision D-57, 2026-12-03); reads of the private bucket are free reads (R0-11 case (a)); uploads follow the upload rule of R0-11 (owner decision D-46, 2026-11-30).

target ref8: e9539992

Listings of the bucket (read calls, nothing written):

- 2026-12-03T10:12:15Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/ (read call, nothing written), status 200
- 2026-12-03T10:12:16Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/ (read call, nothing written), status 200
- 2026-12-03T10:12:16Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/ (read call, nothing written), status 200
- 2026-12-03T10:12:17Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/golden/ (read call, nothing written), status 200
- 2026-12-03T10:12:17Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/ (read call, nothing written), status 200
- 2026-12-03T10:12:17Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-03T10:12:18Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/addition/ (read call, nothing written), status 200
- 2026-12-03T10:12:18Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ (read call, nothing written), status 200
- 2026-12-03T10:12:18Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/host-terms/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/logs/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/scripts/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/sheets/ (read call, nothing written), status 200
- 2026-12-03T10:12:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/step2/ (read call, nothing written), status 200
- 2026-12-03T10:12:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/subset/ (read call, nothing written), status 200
- 2026-12-03T10:12:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/chunks.v1/ (read call, nothing written), status 200
- 2026-12-03T10:12:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/scripts/ (read call, nothing written), status 200
- 2026-12-03T10:12:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/vectors.v1/ (read call, nothing written), status 200
- 2026-12-03T10:12:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/addition/docs/ (read call, nothing written), status 200
- 2026-12-03T10:12:22Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/ (read call, nothing written), status 200
- 2026-12-03T10:12:22Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/denoise/ (read call, nothing written), status 200
- 2026-12-03T10:12:23Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/filter/ (read call, nothing written), status 200
- 2026-12-03T10:12:23Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/ (read call, nothing written), status 200
- 2026-12-03T10:12:23Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/ (read call, nothing written), status 200
- 2026-12-03T10:12:24Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/ (read call, nothing written), status 200
- 2026-12-03T10:12:24Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/denoise/20261201T210807Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/filter/20261201T150809Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T101749Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T102504Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T124242Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T131758Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T133020Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T140037Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T141400Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T142455Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T143603Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T144719Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T145117Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-ctl/ (read call, nothing written), status 200
- 2026-12-03T10:12:29Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p32/ (read call, nothing written), status 200
- 2026-12-03T10:12:29Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p33/ (read call, nothing written), status 200
- 2026-12-03T10:12:29Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/ (read call, nothing written), status 200
- 2026-12-03T10:12:30Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/ (read call, nothing written), status 200
- 2026-12-03T10:12:30Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/ (read call, nothing written), status 200

Downloads:

| UTC time | call | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-03T10:12:39Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-12-03T10:12:39Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |

Rebuild reads of XREV-V step 3 (amendment paragraph 40; reads only, nothing written):

| UTC time | call | object or table | sha256 or kind | status or rows |
|---|---|---|---|---|
| 2026-12-03T11:48:32Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 1) | read | rows 1000 |
| 2026-12-03T11:48:47Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 2) | read | rows 1000 |
| 2026-12-03T11:49:04Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 3) | read | rows 1000 |
| 2026-12-03T11:49:13Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 4) | read | rows 1000 |
| 2026-12-03T11:49:23Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 5) | read | rows 1000 |
| 2026-12-03T11:49:33Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 6) | read | rows 1000 |
| 2026-12-03T11:49:43Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 7) | read | rows 1000 |
| 2026-12-03T11:49:52Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 8) | read | rows 1000 |
| 2026-12-03T11:50:00Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 9) | read | rows 1000 |
| 2026-12-03T11:50:09Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 10) | read | rows 1000 |
| 2026-12-03T11:50:17Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 11) | read | rows 1000 |
| 2026-12-03T11:50:18Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/SHA256SUMS | 1b93cc8c467f3e6f15ee7baaa1cf1e1ca253bdf0a4e6c236c7ebc33189b0587d | 200 |
| 2026-12-03T11:50:19Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/README.txt | 4003bf27ff4ba3aa6ed31bc4517e6b55953d56df07ceceaec85b2107150e5e88 | 200 |
| 2026-12-03T11:50:20Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/default-q.jsonl.gz | 95310dce15b982416cf615f2e0a0e33e0cbdcad7476bb4c2a6a5780723a07620 | 200 |
| 2026-12-03T11:50:22Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part00 | 2adfd52c960498f213b68d3bdec4f55b4dec166e5e0616fc39974cbbe816af0b | 200 |
| 2026-12-03T11:50:24Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part01 | 35fae5de63f6758bc1a12ceabc2d9597f6dba79022304bfa170985844e027f58 | 200 |
| 2026-12-03T11:50:26Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 12) | read | rows 1000 |
| 2026-12-03T11:50:26Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part02 | 033f7b7ad337158714072175e749f72db9d54905b96fb155a8bab1b8df9d8f4a | 200 |
| 2026-12-03T11:50:28Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part03 | ac247736070bab20e7d3ff06fbc64858f72bd70bfd67c62b5dcf50d52885be13 | 200 |
| 2026-12-03T11:50:31Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part04 | 5db3c7764d64869a4244c945569bcc8c18b92d459804863184246c83b0331f7b | 200 |
| 2026-12-03T11:50:32Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part05 | f4a247152ed0cc077b4e2bff5cb4734e9632c5ae2f0906e9ee36e12a43e6a83b | 200 |
| 2026-12-03T11:50:34Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 13) | read | rows 1000 |
| 2026-12-03T11:50:43Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 14) | read | rows 1000 |
| 2026-12-03T11:50:52Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 15) | read | rows 1000 |
| 2026-12-03T11:51:00Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 16) | read | rows 1000 |
| 2026-12-03T11:51:09Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 17) | read | rows 1000 |
| 2026-12-03T11:51:17Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 18) | read | rows 1000 |
| 2026-12-03T11:51:26Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 19) | read | rows 1000 |
| 2026-12-03T11:51:35Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 20) | read | rows 1000 |
| 2026-12-03T11:51:43Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 21) | read | rows 1000 |
| 2026-12-03T11:51:52Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 22) | read | rows 1000 |
| 2026-12-03T11:52:01Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 23) | read | rows 1000 |
| 2026-12-03T11:52:09Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 24) | read | rows 1000 |
| 2026-12-03T11:52:18Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 25) | read | rows 1000 |
| 2026-12-03T11:52:26Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 26) | read | rows 1000 |
| 2026-12-03T11:52:33Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 27) | read | rows 1000 |
| 2026-12-03T11:52:37Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 28) | read | rows 1000 |
| 2026-12-03T11:52:41Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 29) | read | rows 1000 |
| 2026-12-03T11:52:45Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 30) | read | rows 1000 |
| 2026-12-03T11:52:50Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 31) | read | rows 1000 |
| 2026-12-03T11:52:54Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 32) | read | rows 1000 |
| 2026-12-03T11:52:59Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 33) | read | rows 1000 |
| 2026-12-03T11:53:03Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 34) | read | rows 1000 |
| 2026-12-03T11:53:56Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents) (count only) | read | rows 34436 |
| 2026-12-03T11:53:57Z | GET | rest/v1/documents (eval tenant, current ready documents) (count only) | read | rows 1015 |
| 2026-12-03T11:53:57Z | GET | rest/v1/documents (eval tenant, current ready documents created after 2026-12-02T00:00Z) (count only) | read | rows 44 |
| 2026-12-03T11:53:58Z | GET | rest/v1/documents (eval tenant, current ready documents updated after 2026-12-02T00:00Z) (count only) | read | no count returned |
| 2026-12-03T11:54:08Z | GET | rest/v1/documents (eval tenant, current ready documents created after 2026-12-02T12:00:00Z) (count only) | read | rows 32 |
| 2026-12-03T11:54:08Z | GET | rest/v1/documents (eval tenant, current ready documents created after 2026-12-02T16:00:00Z) (count only) | read | rows 32 |
| 2026-12-03T11:54:09Z | GET | rest/v1/documents (eval tenant, current ready documents created after 2026-12-03T00:00:00Z) (count only) | read | rows 0 |
| 2026-12-03T11:54:18Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents created before 2026-12-02T12:00Z) (count only) | read | rows 32567 |
| 2026-12-03T11:54:38Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, chunk created before 2026-12-02T14:00Z) (count only) | read | rows 32567 |

The export read of XREV-V step 3 stopped after page 34 (more rows than the bound of 32524 plus one page) and kept nothing; the count reads above say why (record, paragraph after the step 3 actual line). No upload was made.

XREV-V step 6 (run rebuild-filter-read, amendment paragraph 41), started by the owner on 2026-12-03 (「用方案 1」): read-only paged export of today's export, downloads of the first export and of the addition manifest, and the read of the current ready documents; target checked by each script against the medical project reference before its first call.

| UTC | Method | Endpoint | Kind | Result |
|---|---|---|---|---|
| 2026-12-03T14:40:54Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 1) | read | rows 1000 |
| 2026-12-03T14:41:09Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 2) | read | rows 1000 |
| 2026-12-03T14:41:21Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 3) | read | rows 1000 |
| 2026-12-03T14:41:31Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 4) | read | rows 1000 |
| 2026-12-03T14:41:41Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 5) | read | rows 1000 |
| 2026-12-03T14:41:50Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 6) | read | rows 1000 |
| 2026-12-03T14:41:59Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 7) | read | rows 1000 |
| 2026-12-03T14:42:08Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 8) | read | rows 1000 |
| 2026-12-03T14:42:17Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 9) | read | rows 1000 |
| 2026-12-03T14:42:26Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 10) | read | rows 1000 |
| 2026-12-03T14:42:35Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 11) | read | rows 1000 |
| 2026-12-03T14:42:43Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 12) | read | rows 1000 |
| 2026-12-03T14:42:52Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 13) | read | rows 1000 |
| 2026-12-03T14:43:01Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 14) | read | rows 1000 |
| 2026-12-03T14:43:10Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 15) | read | rows 1000 |
| 2026-12-03T14:43:19Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 16) | read | rows 1000 |
| 2026-12-03T14:43:27Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 17) | read | rows 1000 |
| 2026-12-03T14:43:36Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 18) | read | rows 1000 |
| 2026-12-03T14:43:45Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 19) | read | rows 1000 |
| 2026-12-03T14:43:54Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 20) | read | rows 1000 |
| 2026-12-03T14:44:03Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 21) | read | rows 1000 |
| 2026-12-03T14:44:11Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 22) | read | rows 1000 |
| 2026-12-03T14:44:20Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 23) | read | rows 1000 |
| 2026-12-03T14:44:29Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 24) | read | rows 1000 |
| 2026-12-03T14:44:38Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 25) | read | rows 1000 |
| 2026-12-03T14:44:47Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 26) | read | rows 1000 |
| 2026-12-03T14:44:53Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 27) | read | rows 1000 |
| 2026-12-03T14:44:58Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 28) | read | rows 1000 |
| 2026-12-03T14:45:02Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 29) | read | rows 1000 |
| 2026-12-03T14:45:07Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 30) | read | rows 1000 |
| 2026-12-03T14:45:11Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 31) | read | rows 1000 |
| 2026-12-03T14:45:15Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 32) | read | rows 1000 |
| 2026-12-03T14:45:20Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 33) | read | rows 1000 |
| 2026-12-03T14:45:24Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 34) | read | rows 1000 |
| 2026-12-03T14:45:27Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 35) | read | rows 436 |
| 2026-12-03T14:45:42Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/README.txt | 31feb5dd5291092f39237ec48bb84dabe37bae58314d8aea7cc2ea0f3a3239c4 | 200 |
| 2026-12-03T14:45:43Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/SHA256SUMS | 1ba84d80a34e08c922ef0a946ba869d4858dd9f58754357f45505fd8431c0c83 | 200 |
| 2026-12-03T14:45:45Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part00 | fb19b940a2b4ecc5861e4dcf678b875ac8b6cb4f7e855b47ad201d16368d75fc | 200 |
| 2026-12-03T14:45:47Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part01 | 509d8ad29b92a5b0dcdfa00108f92c6ebef703850cd61053a21f7c681af67235 | 200 |
| 2026-12-03T14:45:49Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part02 | 73924714639f32a737d491079dd2f03462698df6d8db5ad731d6b27513a0c4f3 | 200 |
| 2026-12-03T14:45:52Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part03 | 981e1a676fadd1599d067ba3fa4178546046dfc4cd4252c72b86e1c39a05776d | 200 |
| 2026-12-03T14:45:52Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part04 | ada322657f1bc351f112701698c2598659194a3fae167d6d144d4b4bb3812d63 | 200 |
| 2026-12-03T14:45:53Z | GET | eval-artifacts/medical/phase-08.1/benchmark/addition/backfill-manifest.v2-addition.jsonl | d4af939c0f35365417f0b0479771e95cf2f6a4739a22c0319413fee8173a28f7 | 200 |
| 2026-12-03T14:46:36Z | GET | rest/v1/documents (eval tenant, current ready documents: id, file sha256, created at; keyset page 1) | read | rows 1000 |
| 2026-12-03T14:46:36Z | GET | rest/v1/documents (eval tenant, current ready documents: id, file sha256, created at; keyset page 2) | read | rows 15 |

XREV-V step 4 (run rebuild-vectors, amendment paragraphs 40 and 41), started by the owner on 2026-12-03 (paragraph 40): `voyage-4-large` document vectors of the formal export's texts without an M10 vector, row E1; public corpus chunk text only.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T14:48:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24350 | 200 |
| 2026-12-03T14:48:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25598 | 200 |
| 2026-12-03T14:48:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25416 | 200 |
| 2026-12-03T14:48:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26491 | 200 |
| 2026-12-03T14:48:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24894 | 200 |
| 2026-12-03T14:48:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25180 | 200 |
| 2026-12-03T14:48:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26949 | 200 |
| 2026-12-03T14:48:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26092 | 200 |
| 2026-12-03T14:48:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24690 | 200 |
| 2026-12-03T14:48:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26412 | 200 |
| 2026-12-03T14:48:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24177 | 200 |
| 2026-12-03T14:48:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25869 | 200 |
| 2026-12-03T14:48:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24650 | 200 |
| 2026-12-03T14:48:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26297 | 200 |
| 2026-12-03T14:48:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25600 | 200 |
| 2026-12-03T14:48:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24420 | 200 |
| 2026-12-03T14:48:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26708 | 200 |
| 2026-12-03T14:48:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24868 | 200 |
| 2026-12-03T14:48:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26572 | 200 |
| 2026-12-03T14:48:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26166 | 200 |
| 2026-12-03T14:48:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24446 | 200 |
| 2026-12-03T14:48:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23929 | 200 |
| 2026-12-03T14:48:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27195 | 200 |
| 2026-12-03T14:48:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25806 | 200 |
| 2026-12-03T14:48:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26460 | 200 |
| 2026-12-03T14:48:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25662 | 200 |
| 2026-12-03T14:48:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23791 | 200 |
| 2026-12-03T14:48:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25941 | 200 |
| 2026-12-03T14:48:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25708 | 200 |
| 2026-12-03T14:48:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27413 | 200 |
| 2026-12-03T14:48:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24978 | 200 |
| 2026-12-03T14:48:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25036 | 200 |
| 2026-12-03T14:48:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25712 | 200 |
| 2026-12-03T14:48:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26133 | 200 |
| 2026-12-03T14:48:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25048 | 200 |
| 2026-12-03T14:48:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24206 | 200 |
| 2026-12-03T14:48:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25391 | 200 |
| 2026-12-03T14:48:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25759 | 200 |
| 2026-12-03T14:48:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24379 | 200 |
| 2026-12-03T14:49:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26688 | 200 |
| 2026-12-03T14:49:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26083 | 200 |
| 2026-12-03T14:49:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25351 | 200 |
| 2026-12-03T14:49:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27043 | 200 |
| 2026-12-03T14:49:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27200 | 200 |
| 2026-12-03T14:49:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23979 | 200 |
| 2026-12-03T14:49:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24862 | 200 |
| 2026-12-03T14:49:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24169 | 200 |
| 2026-12-03T14:49:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25909 | 200 |
| 2026-12-03T14:49:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26245 | 200 |
| 2026-12-03T14:49:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27173 | 200 |
| 2026-12-03T14:49:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25187 | 200 |
| 2026-12-03T14:49:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26702 | 200 |
| 2026-12-03T14:49:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25579 | 200 |
| 2026-12-03T14:49:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24880 | 200 |
| 2026-12-03T14:49:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25446 | 200 |
| 2026-12-03T14:49:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24744 | 200 |
| 2026-12-03T14:49:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25086 | 200 |
| 2026-12-03T14:49:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24529 | 200 |
| 2026-12-03T14:49:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27214 | 200 |
| 2026-12-03T14:49:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24130 | 200 |
| 2026-12-03T14:49:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25571 | 200 |
| 2026-12-03T14:49:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25841 | 200 |
| 2026-12-03T14:49:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24174 | 200 |
| 2026-12-03T14:49:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24430 | 200 |
| 2026-12-03T14:49:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26360 | 200 |
| 2026-12-03T14:49:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24967 | 200 |
| 2026-12-03T14:49:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24983 | 200 |
| 2026-12-03T14:49:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26160 | 200 |
| 2026-12-03T14:49:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24545 | 200 |
| 2026-12-03T14:49:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26089 | 200 |
| 2026-12-03T14:49:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26747 | 200 |
| 2026-12-03T14:49:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23704 | 200 |
| 2026-12-03T14:49:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26827 | 200 |
| 2026-12-03T14:49:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24141 | 200 |
| 2026-12-03T14:49:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26604 | 200 |
| 2026-12-03T14:49:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23561 | 200 |
| 2026-12-03T14:49:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25473 | 200 |
| 2026-12-03T14:49:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26662 | 200 |
| 2026-12-03T14:49:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25102 | 200 |
| 2026-12-03T14:49:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25039 | 200 |
| 2026-12-03T14:49:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27023 | 200 |
| 2026-12-03T14:49:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24662 | 200 |
| 2026-12-03T14:49:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25697 | 200 |
| 2026-12-03T14:49:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27682 | 200 |
| 2026-12-03T14:49:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26068 | 200 |
| 2026-12-03T14:49:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24608 | 200 |
| 2026-12-03T14:49:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26521 | 200 |
| 2026-12-03T14:49:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25635 | 200 |
| 2026-12-03T14:49:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24812 | 200 |
| 2026-12-03T14:49:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24024 | 200 |
| 2026-12-03T14:49:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26464 | 200 |
| 2026-12-03T14:49:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27042 | 200 |
| 2026-12-03T14:49:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26317 | 200 |
| 2026-12-03T14:49:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23648 | 200 |
| 2026-12-03T14:49:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25383 | 200 |
| 2026-12-03T14:49:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25091 | 200 |
| 2026-12-03T14:49:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26973 | 200 |
| 2026-12-03T14:49:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24003 | 200 |
| 2026-12-03T14:49:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25869 | 200 |
| 2026-12-03T14:49:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24256 | 200 |
| 2026-12-03T14:49:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25040 | 200 |
| 2026-12-03T14:49:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25167 | 200 |
| 2026-12-03T14:49:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26625 | 200 |
| 2026-12-03T14:49:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25176 | 200 |
| 2026-12-03T14:49:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24689 | 200 |
| 2026-12-03T14:49:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25490 | 200 |
| 2026-12-03T14:49:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26469 | 200 |
| 2026-12-03T14:49:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26025 | 200 |
| 2026-12-03T14:49:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27238 | 200 |
| 2026-12-03T14:49:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25553 | 200 |
| 2026-12-03T14:49:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25895 | 200 |
| 2026-12-03T14:49:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26595 | 200 |
| 2026-12-03T14:49:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26186 | 200 |
| 2026-12-03T14:49:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25893 | 200 |
| 2026-12-03T14:49:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27007 | 200 |
| 2026-12-03T14:49:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (47 texts, rows e1) | model call | tokens 18712 | 200 |

XREV-V step 5 (run rebuild-rerank, amendment paragraphs 40 and 41), started by the owner on 2026-12-03 (paragraph 40): `rerank-3` at depth 50 on the default and M10 pools of the 266 answerable dev items, row E1.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T14:51:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23329 | 200 |
| 2026-12-03T14:51:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23323 | 200 |
| 2026-12-03T14:51:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19725 | 200 |
| 2026-12-03T14:51:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21985 | 200 |
| 2026-12-03T14:51:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22125 | 200 |
| 2026-12-03T14:51:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21586 | 200 |
| 2026-12-03T14:51:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23244 | 200 |
| 2026-12-03T14:51:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22056 | 200 |
| 2026-12-03T14:51:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20272 | 200 |
| 2026-12-03T14:51:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23153 | 200 |
| 2026-12-03T14:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21471 | 200 |
| 2026-12-03T14:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18129 | 200 |
| 2026-12-03T14:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22011 | 200 |
| 2026-12-03T14:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23916 | 200 |
| 2026-12-03T14:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19008 | 200 |
| 2026-12-03T14:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23083 | 200 |
| 2026-12-03T14:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22665 | 200 |
| 2026-12-03T14:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23993 | 200 |
| 2026-12-03T14:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21551 | 200 |
| 2026-12-03T14:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22208 | 200 |
| 2026-12-03T14:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23320 | 200 |
| 2026-12-03T14:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23414 | 200 |
| 2026-12-03T14:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22337 | 200 |
| 2026-12-03T14:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24070 | 200 |
| 2026-12-03T14:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23290 | 200 |
| 2026-12-03T14:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21370 | 200 |
| 2026-12-03T14:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22473 | 200 |
| 2026-12-03T14:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22172 | 200 |
| 2026-12-03T14:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22497 | 200 |
| 2026-12-03T14:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24185 | 200 |
| 2026-12-03T14:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22754 | 200 |
| 2026-12-03T14:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20415 | 200 |
| 2026-12-03T14:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20728 | 200 |
| 2026-12-03T14:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21345 | 200 |
| 2026-12-03T14:51:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21759 | 200 |
| 2026-12-03T14:51:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20731 | 200 |
| 2026-12-03T14:51:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21375 | 200 |
| 2026-12-03T14:51:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20555 | 200 |
| 2026-12-03T14:51:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22733 | 200 |
| 2026-12-03T14:51:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22957 | 200 |
| 2026-12-03T14:51:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23449 | 200 |
| 2026-12-03T14:51:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20926 | 200 |
| 2026-12-03T14:51:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22369 | 200 |
| 2026-12-03T14:51:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21566 | 200 |
| 2026-12-03T14:51:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23439 | 200 |
| 2026-12-03T14:51:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22004 | 200 |
| 2026-12-03T14:51:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21984 | 200 |
| 2026-12-03T14:51:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20768 | 200 |
| 2026-12-03T14:51:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21468 | 200 |
| 2026-12-03T14:51:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20785 | 200 |
| 2026-12-03T14:51:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18947 | 200 |
| 2026-12-03T14:51:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22847 | 200 |
| 2026-12-03T14:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20020 | 200 |
| 2026-12-03T14:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23692 | 200 |
| 2026-12-03T14:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24314 | 200 |
| 2026-12-03T14:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24587 | 200 |
| 2026-12-03T14:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21631 | 200 |
| 2026-12-03T14:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24495 | 200 |
| 2026-12-03T14:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21295 | 200 |
| 2026-12-03T14:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21026 | 200 |
| 2026-12-03T14:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23410 | 200 |
| 2026-12-03T14:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19455 | 200 |
| 2026-12-03T14:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21547 | 200 |
| 2026-12-03T14:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21103 | 200 |
| 2026-12-03T14:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21647 | 200 |
| 2026-12-03T14:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22962 | 200 |
| 2026-12-03T14:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23559 | 200 |
| 2026-12-03T14:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21743 | 200 |
| 2026-12-03T14:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23816 | 200 |
| 2026-12-03T14:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21010 | 200 |
| 2026-12-03T14:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23846 | 200 |
| 2026-12-03T14:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22059 | 200 |
| 2026-12-03T14:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20482 | 200 |
| 2026-12-03T14:51:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21035 | 200 |
| 2026-12-03T14:51:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22481 | 200 |
| 2026-12-03T14:51:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22611 | 200 |
| 2026-12-03T14:51:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19655 | 200 |
| 2026-12-03T14:51:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24718 | 200 |
| 2026-12-03T14:51:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23311 | 200 |
| 2026-12-03T14:51:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20101 | 200 |
| 2026-12-03T14:51:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22301 | 200 |
| 2026-12-03T14:51:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20986 | 200 |
| 2026-12-03T14:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18340 | 200 |
| 2026-12-03T14:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19077 | 200 |
| 2026-12-03T14:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21293 | 200 |
| 2026-12-03T14:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21439 | 200 |
| 2026-12-03T14:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22144 | 200 |
| 2026-12-03T14:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18632 | 200 |
| 2026-12-03T14:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21195 | 200 |
| 2026-12-03T14:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23499 | 200 |
| 2026-12-03T14:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23513 | 200 |
| 2026-12-03T14:51:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22486 | 200 |
| 2026-12-03T14:51:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19736 | 200 |
| 2026-12-03T14:51:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19841 | 200 |
| 2026-12-03T14:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21173 | 200 |
| 2026-12-03T14:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20168 | 200 |
| 2026-12-03T14:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23106 | 200 |
| 2026-12-03T14:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23759 | 200 |
| 2026-12-03T14:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22740 | 200 |
| 2026-12-03T14:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22751 | 200 |
| 2026-12-03T14:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22209 | 200 |
| 2026-12-03T14:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21676 | 200 |
| 2026-12-03T14:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22795 | 200 |
| 2026-12-03T14:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21063 | 200 |
| 2026-12-03T14:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23401 | 200 |
| 2026-12-03T14:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25039 | 200 |
| 2026-12-03T14:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23438 | 200 |
| 2026-12-03T14:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23219 | 200 |
| 2026-12-03T14:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23479 | 200 |
| 2026-12-03T14:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24200 | 200 |
| 2026-12-03T14:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21741 | 200 |
| 2026-12-03T14:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21046 | 200 |
| 2026-12-03T14:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18560 | 200 |
| 2026-12-03T14:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22561 | 200 |
| 2026-12-03T14:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23830 | 200 |
| 2026-12-03T14:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21626 | 200 |
| 2026-12-03T14:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24877 | 200 |
| 2026-12-03T14:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24172 | 200 |
| 2026-12-03T14:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25553 | 200 |
| 2026-12-03T14:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20796 | 200 |
| 2026-12-03T14:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23547 | 200 |
| 2026-12-03T14:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24101 | 200 |
| 2026-12-03T14:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22272 | 200 |
| 2026-12-03T14:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18863 | 200 |
| 2026-12-03T14:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24636 | 200 |
| 2026-12-03T14:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22501 | 200 |
| 2026-12-03T14:51:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24311 | 200 |
| 2026-12-03T14:51:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23548 | 200 |
| 2026-12-03T14:51:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20664 | 200 |
| 2026-12-03T14:51:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23347 | 200 |
| 2026-12-03T14:51:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23390 | 200 |
| 2026-12-03T14:51:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21903 | 200 |
| 2026-12-03T14:51:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23584 | 200 |
| 2026-12-03T14:52:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24147 | 200 |
| 2026-12-03T14:52:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23045 | 200 |
| 2026-12-03T14:52:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21719 | 200 |
| 2026-12-03T14:52:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22321 | 200 |
| 2026-12-03T14:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20111 | 200 |
| 2026-12-03T14:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19529 | 200 |
| 2026-12-03T14:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23447 | 200 |
| 2026-12-03T14:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23384 | 200 |
| 2026-12-03T14:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23638 | 200 |
| 2026-12-03T14:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24324 | 200 |
| 2026-12-03T14:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21706 | 200 |
| 2026-12-03T14:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21165 | 200 |
| 2026-12-03T14:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22664 | 200 |
| 2026-12-03T14:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22947 | 200 |
| 2026-12-03T14:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22478 | 200 |
| 2026-12-03T14:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23538 | 200 |
| 2026-12-03T14:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22076 | 200 |
| 2026-12-03T14:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23034 | 200 |
| 2026-12-03T14:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23225 | 200 |
| 2026-12-03T14:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23115 | 200 |
| 2026-12-03T14:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23040 | 200 |
| 2026-12-03T14:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18605 | 200 |
| 2026-12-03T14:52:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22017 | 200 |
| 2026-12-03T14:52:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22096 | 200 |
| 2026-12-03T14:52:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24480 | 200 |
| 2026-12-03T14:52:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23708 | 200 |
| 2026-12-03T14:52:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23043 | 200 |
| 2026-12-03T14:52:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23415 | 200 |
| 2026-12-03T14:52:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20248 | 200 |
| 2026-12-03T14:52:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21962 | 200 |
| 2026-12-03T14:52:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22227 | 200 |
| 2026-12-03T14:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24417 | 200 |
| 2026-12-03T14:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25365 | 200 |
| 2026-12-03T14:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24785 | 200 |
| 2026-12-03T14:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22260 | 200 |
| 2026-12-03T14:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22791 | 200 |
| 2026-12-03T14:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24239 | 200 |
| 2026-12-03T14:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23239 | 200 |
| 2026-12-03T14:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24219 | 200 |
| 2026-12-03T14:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23307 | 200 |
| 2026-12-03T14:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23274 | 200 |
| 2026-12-03T14:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22896 | 200 |
| 2026-12-03T14:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22202 | 200 |
| 2026-12-03T14:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23175 | 200 |
| 2026-12-03T14:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22780 | 200 |
| 2026-12-03T14:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24016 | 200 |
| 2026-12-03T14:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20593 | 200 |
| 2026-12-03T14:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22699 | 200 |
| 2026-12-03T14:52:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24775 | 200 |
| 2026-12-03T14:52:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22424 | 200 |
| 2026-12-03T14:52:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22893 | 200 |
| 2026-12-03T14:52:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22779 | 200 |
| 2026-12-03T14:52:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19826 | 200 |
| 2026-12-03T14:52:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18805 | 200 |
| 2026-12-03T14:52:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22307 | 200 |
| 2026-12-03T14:52:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20186 | 200 |
| 2026-12-03T14:52:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22353 | 200 |
| 2026-12-03T14:52:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22051 | 200 |
| 2026-12-03T14:52:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19071 | 200 |
| 2026-12-03T14:52:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20980 | 200 |
| 2026-12-03T14:52:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21471 | 200 |
| 2026-12-03T14:52:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22841 | 200 |
| 2026-12-03T14:52:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22237 | 200 |
| 2026-12-03T14:52:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21432 | 200 |
| 2026-12-03T14:52:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22251 | 200 |
| 2026-12-03T14:52:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21853 | 200 |
| 2026-12-03T14:52:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22012 | 200 |
| 2026-12-03T14:52:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22480 | 200 |
| 2026-12-03T14:52:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21391 | 200 |
| 2026-12-03T14:52:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21323 | 200 |
| 2026-12-03T14:52:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20166 | 200 |
| 2026-12-03T14:52:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20452 | 200 |
| 2026-12-03T14:52:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18724 | 200 |
| 2026-12-03T14:52:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24086 | 200 |
| 2026-12-03T14:52:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22074 | 200 |
| 2026-12-03T14:52:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21830 | 200 |
| 2026-12-03T14:52:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20470 | 200 |
| 2026-12-03T14:52:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21498 | 200 |
| 2026-12-03T14:52:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22906 | 200 |
| 2026-12-03T14:52:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23404 | 200 |
| 2026-12-03T14:52:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21027 | 200 |
| 2026-12-03T14:52:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22230 | 200 |
| 2026-12-03T14:52:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24773 | 200 |
| 2026-12-03T14:52:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21975 | 200 |
| 2026-12-03T14:52:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21092 | 200 |
| 2026-12-03T14:52:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22959 | 200 |
| 2026-12-03T14:52:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20804 | 200 |
| 2026-12-03T14:52:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20714 | 200 |
| 2026-12-03T14:52:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22840 | 200 |
| 2026-12-03T14:52:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21580 | 200 |
| 2026-12-03T14:52:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20208 | 200 |
| 2026-12-03T14:52:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21222 | 200 |
| 2026-12-03T14:52:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19653 | 200 |
| 2026-12-03T14:52:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20935 | 200 |
| 2026-12-03T14:52:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22931 | 200 |
| 2026-12-03T14:52:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18613 | 200 |
| 2026-12-03T14:52:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20459 | 200 |
| 2026-12-03T14:52:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19483 | 200 |
| 2026-12-03T14:52:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21527 | 200 |
| 2026-12-03T14:52:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21835 | 200 |
| 2026-12-03T14:52:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21350 | 200 |
| 2026-12-03T14:52:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21359 | 200 |
| 2026-12-03T14:52:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21095 | 200 |
| 2026-12-03T14:52:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22058 | 200 |
| 2026-12-03T14:52:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21987 | 200 |
| 2026-12-03T14:52:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21888 | 200 |
| 2026-12-03T14:52:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22749 | 200 |
| 2026-12-03T14:52:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23462 | 200 |
| 2026-12-03T14:52:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22598 | 200 |
| 2026-12-03T14:52:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23199 | 200 |
| 2026-12-03T14:52:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21994 | 200 |
| 2026-12-03T14:52:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24871 | 200 |
| 2026-12-03T14:52:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20709 | 200 |
| 2026-12-03T14:52:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21986 | 200 |
| 2026-12-03T14:52:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19981 | 200 |
| 2026-12-03T14:52:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22490 | 200 |
| 2026-12-03T14:52:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22394 | 200 |
| 2026-12-03T14:52:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22365 | 200 |
| 2026-12-03T14:52:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23240 | 200 |
| 2026-12-03T14:52:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20005 | 200 |
| 2026-12-03T14:52:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22301 | 200 |
| 2026-12-03T14:52:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23148 | 200 |
| 2026-12-03T14:52:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22322 | 200 |
| 2026-12-03T14:52:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21882 | 200 |
| 2026-12-03T14:52:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23113 | 200 |
| 2026-12-03T14:52:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24718 | 200 |
| 2026-12-03T14:52:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23383 | 200 |
| 2026-12-03T14:53:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21898 | 200 |
| 2026-12-03T14:53:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23484 | 200 |
| 2026-12-03T14:53:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24044 | 200 |
| 2026-12-03T14:53:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21795 | 200 |
| 2026-12-03T14:53:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21197 | 200 |
| 2026-12-03T14:53:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23293 | 200 |
| 2026-12-03T14:53:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22674 | 200 |
| 2026-12-03T14:53:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22906 | 200 |
| 2026-12-03T14:53:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20543 | 200 |
| 2026-12-03T14:53:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20457 | 200 |
| 2026-12-03T14:53:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23451 | 200 |
| 2026-12-03T14:53:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21944 | 200 |
| 2026-12-03T14:53:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22745 | 200 |
| 2026-12-03T14:53:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20173 | 200 |
| 2026-12-03T14:53:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 17557 | 200 |
| 2026-12-03T14:53:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22869 | 200 |
| 2026-12-03T14:53:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21313 | 200 |
| 2026-12-03T14:53:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20166 | 200 |
| 2026-12-03T14:53:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21718 | 200 |
| 2026-12-03T14:53:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22124 | 200 |
| 2026-12-03T14:53:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 15749 | 200 |
| 2026-12-03T14:53:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23287 | 200 |
| 2026-12-03T14:53:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22068 | 200 |
| 2026-12-03T14:53:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23573 | 200 |
| 2026-12-03T14:53:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19001 | 200 |
| 2026-12-03T14:53:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21522 | 200 |
| 2026-12-03T14:53:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23170 | 200 |
| 2026-12-03T14:53:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23444 | 200 |
| 2026-12-03T14:53:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22387 | 200 |
| 2026-12-03T14:53:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24318 | 200 |
| 2026-12-03T14:53:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21930 | 200 |
| 2026-12-03T14:53:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19539 | 200 |
| 2026-12-03T14:53:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22702 | 200 |
| 2026-12-03T14:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21580 | 200 |
| 2026-12-03T14:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21693 | 200 |
| 2026-12-03T14:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22709 | 200 |
| 2026-12-03T14:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21888 | 200 |
| 2026-12-03T14:53:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21955 | 200 |
| 2026-12-03T14:53:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20131 | 200 |
| 2026-12-03T14:53:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22026 | 200 |
| 2026-12-03T14:53:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23140 | 200 |
| 2026-12-03T14:53:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19861 | 200 |
| 2026-12-03T14:53:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19513 | 200 |
| 2026-12-03T14:53:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21040 | 200 |
| 2026-12-03T14:53:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22146 | 200 |
| 2026-12-03T14:53:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22617 | 200 |
| 2026-12-03T14:53:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22608 | 200 |
| 2026-12-03T14:53:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19151 | 200 |
| 2026-12-03T14:53:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22031 | 200 |
| 2026-12-03T14:53:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21766 | 200 |
| 2026-12-03T14:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23097 | 200 |
| 2026-12-03T14:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23769 | 200 |
| 2026-12-03T14:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21749 | 200 |
| 2026-12-03T14:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 15896 | 200 |
| 2026-12-03T14:53:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21963 | 200 |
| 2026-12-03T14:53:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21202 | 200 |
| 2026-12-03T14:53:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18409 | 200 |
| 2026-12-03T14:53:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21991 | 200 |
| 2026-12-03T14:53:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18744 | 200 |
| 2026-12-03T14:53:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23806 | 200 |
| 2026-12-03T14:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24067 | 200 |
| 2026-12-03T14:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23443 | 200 |
| 2026-12-03T14:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21756 | 200 |
| 2026-12-03T14:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24362 | 200 |
| 2026-12-03T14:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21640 | 200 |
| 2026-12-03T14:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20871 | 200 |
| 2026-12-03T14:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23450 | 200 |
| 2026-12-03T14:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18418 | 200 |
| 2026-12-03T14:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19309 | 200 |
| 2026-12-03T14:53:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21436 | 200 |
| 2026-12-03T14:53:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21435 | 200 |
| 2026-12-03T14:53:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22453 | 200 |
| 2026-12-03T14:53:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23938 | 200 |
| 2026-12-03T14:53:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22185 | 200 |
| 2026-12-03T14:53:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24438 | 200 |
| 2026-12-03T14:53:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21106 | 200 |
| 2026-12-03T14:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24027 | 200 |
| 2026-12-03T14:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21819 | 200 |
| 2026-12-03T14:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 16500 | 200 |
| 2026-12-03T14:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21954 | 200 |
| 2026-12-03T14:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21998 | 200 |
| 2026-12-03T14:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21862 | 200 |
| 2026-12-03T14:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19217 | 200 |
| 2026-12-03T14:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23467 | 200 |
| 2026-12-03T14:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22480 | 200 |
| 2026-12-03T14:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20305 | 200 |
| 2026-12-03T14:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21561 | 200 |
| 2026-12-03T14:53:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22186 | 200 |
| 2026-12-03T14:53:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 17761 | 200 |
| 2026-12-03T14:53:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20445 | 200 |
| 2026-12-03T14:53:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21347 | 200 |
| 2026-12-03T14:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20429 | 200 |
| 2026-12-03T14:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22240 | 200 |
| 2026-12-03T14:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 17520 | 200 |
| 2026-12-03T14:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21619 | 200 |
| 2026-12-03T14:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23255 | 200 |
| 2026-12-03T14:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21654 | 200 |
| 2026-12-03T14:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20773 | 200 |
| 2026-12-03T14:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 16260 | 200 |
| 2026-12-03T14:53:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19561 | 200 |
| 2026-12-03T14:54:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19832 | 200 |
| 2026-12-03T14:54:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18839 | 200 |
| 2026-12-03T14:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21957 | 200 |
| 2026-12-03T14:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24750 | 200 |
| 2026-12-03T14:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23724 | 200 |
| 2026-12-03T14:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22749 | 200 |
| 2026-12-03T14:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23155 | 200 |
| 2026-12-03T14:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22482 | 200 |
| 2026-12-03T14:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24068 | 200 |
| 2026-12-03T14:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19426 | 200 |
| 2026-12-03T14:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23293 | 200 |
| 2026-12-03T14:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25193 | 200 |
| 2026-12-03T14:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23397 | 200 |
| 2026-12-03T14:54:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24370 | 200 |
| 2026-12-03T14:54:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23581 | 200 |
| 2026-12-03T14:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24034 | 200 |
| 2026-12-03T14:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22694 | 200 |
| 2026-12-03T14:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21147 | 200 |
| 2026-12-03T14:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22784 | 200 |
| 2026-12-03T14:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22708 | 200 |
| 2026-12-03T14:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24064 | 200 |
| 2026-12-03T14:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21484 | 200 |
| 2026-12-03T14:54:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23955 | 200 |
| 2026-12-03T14:54:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25136 | 200 |
| 2026-12-03T14:54:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25559 | 200 |
| 2026-12-03T14:54:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21390 | 200 |
| 2026-12-03T14:54:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24221 | 200 |
| 2026-12-03T14:54:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23577 | 200 |
| 2026-12-03T14:54:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22377 | 200 |
| 2026-12-03T14:54:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 14921 | 200 |
| 2026-12-03T14:54:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24410 | 200 |
| 2026-12-03T14:54:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21181 | 200 |
| 2026-12-03T14:54:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23297 | 200 |
| 2026-12-03T14:54:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22764 | 200 |
| 2026-12-03T14:54:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21172 | 200 |
| 2026-12-03T14:54:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23743 | 200 |
| 2026-12-03T14:54:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22358 | 200 |
| 2026-12-03T14:54:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21910 | 200 |
| 2026-12-03T14:54:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24155 | 200 |
| 2026-12-03T14:54:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24467 | 200 |
| 2026-12-03T14:54:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22724 | 200 |
| 2026-12-03T14:54:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23309 | 200 |
| 2026-12-03T14:54:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23795 | 200 |
| 2026-12-03T14:54:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21288 | 200 |
| 2026-12-03T14:54:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19568 | 200 |
| 2026-12-03T14:54:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21221 | 200 |
| 2026-12-03T14:54:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23757 | 200 |
| 2026-12-03T14:54:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20087 | 200 |
| 2026-12-03T14:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24671 | 200 |
| 2026-12-03T14:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21369 | 200 |
| 2026-12-03T14:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 17562 | 200 |
| 2026-12-03T14:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21883 | 200 |
| 2026-12-03T14:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22608 | 200 |
| 2026-12-03T14:54:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22989 | 200 |
| 2026-12-03T14:54:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22762 | 200 |
| 2026-12-03T14:54:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21626 | 200 |
| 2026-12-03T14:54:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22512 | 200 |
| 2026-12-03T14:54:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20933 | 200 |
| 2026-12-03T14:54:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24160 | 200 |
| 2026-12-03T14:54:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22686 | 200 |
| 2026-12-03T14:54:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 15841 | 200 |
| 2026-12-03T14:54:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22359 | 200 |
| 2026-12-03T14:54:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20764 | 200 |
| 2026-12-03T14:54:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24912 | 200 |
| 2026-12-03T14:54:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21697 | 200 |
| 2026-12-03T14:54:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22511 | 200 |
| 2026-12-03T14:54:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22766 | 200 |
| 2026-12-03T14:54:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20920 | 200 |
| 2026-12-03T14:54:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22440 | 200 |
| 2026-12-03T14:54:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22077 | 200 |
| 2026-12-03T14:54:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24591 | 200 |
| 2026-12-03T14:54:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24809 | 200 |
| 2026-12-03T14:54:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25191 | 200 |
| 2026-12-03T14:54:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22000 | 200 |
| 2026-12-03T14:54:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22675 | 200 |
| 2026-12-03T14:54:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24799 | 200 |
| 2026-12-03T14:54:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22944 | 200 |
| 2026-12-03T14:54:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23062 | 200 |
| 2026-12-03T14:54:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23761 | 200 |
| 2026-12-03T14:54:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21821 | 200 |
| 2026-12-03T14:54:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22212 | 200 |
| 2026-12-03T14:54:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22035 | 200 |
| 2026-12-03T14:54:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23374 | 200 |
| 2026-12-03T14:54:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21208 | 200 |
| 2026-12-03T14:54:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23934 | 200 |
| 2026-12-03T14:54:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21106 | 200 |
| 2026-12-03T14:54:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21636 | 200 |
| 2026-12-03T14:54:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24860 | 200 |
| 2026-12-03T14:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21284 | 200 |
| 2026-12-03T14:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23067 | 200 |
| 2026-12-03T14:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22381 | 200 |
| 2026-12-03T14:54:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20226 | 200 |
| 2026-12-03T14:54:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20355 | 200 |
| 2026-12-03T14:54:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22945 | 200 |
| 2026-12-03T14:54:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18822 | 200 |
| 2026-12-03T14:54:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19908 | 200 |
| 2026-12-03T14:54:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19868 | 200 |
| 2026-12-03T14:54:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18003 | 200 |
| 2026-12-03T14:54:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21151 | 200 |
| 2026-12-03T14:54:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21248 | 200 |
| 2026-12-03T14:54:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21764 | 200 |
| 2026-12-03T14:54:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21961 | 200 |
| 2026-12-03T14:54:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21927 | 200 |
| 2026-12-03T14:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21347 | 200 |
| 2026-12-03T14:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18685 | 200 |
| 2026-12-03T14:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20770 | 200 |
| 2026-12-03T14:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18768 | 200 |
| 2026-12-03T14:55:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 16864 | 200 |
| 2026-12-03T14:55:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20594 | 200 |
| 2026-12-03T14:55:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21279 | 200 |
| 2026-12-03T14:55:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20968 | 200 |
| 2026-12-03T14:55:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18607 | 200 |
| 2026-12-03T14:55:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22546 | 200 |
| 2026-12-03T14:55:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22153 | 200 |
| 2026-12-03T14:55:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20998 | 200 |
| 2026-12-03T14:55:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 15161 | 200 |
| 2026-12-03T14:55:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20293 | 200 |
| 2026-12-03T14:55:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21449 | 200 |
| 2026-12-03T14:55:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23089 | 200 |
| 2026-12-03T14:55:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20884 | 200 |
| 2026-12-03T14:55:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18609 | 200 |
| 2026-12-03T14:55:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23839 | 200 |
| 2026-12-03T14:55:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22467 | 200 |
| 2026-12-03T14:55:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21126 | 200 |
| 2026-12-03T14:55:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23093 | 200 |
| 2026-12-03T14:55:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20942 | 200 |
| 2026-12-03T14:55:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19408 | 200 |
| 2026-12-03T14:55:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21296 | 200 |
| 2026-12-03T14:55:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19733 | 200 |
| 2026-12-03T14:55:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18370 | 200 |
| 2026-12-03T14:55:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 17865 | 200 |
| 2026-12-03T14:55:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18842 | 200 |
| 2026-12-03T14:55:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21337 | 200 |
| 2026-12-03T14:55:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21361 | 200 |
| 2026-12-03T14:55:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 17277 | 200 |
| 2026-12-03T14:55:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19946 | 200 |
| 2026-12-03T14:55:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19823 | 200 |
| 2026-12-03T14:55:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20641 | 200 |
| 2026-12-03T14:55:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21193 | 200 |
| 2026-12-03T14:55:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21532 | 200 |
| 2026-12-03T14:55:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21002 | 200 |
| 2026-12-03T14:55:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 16926 | 200 |
| 2026-12-03T14:55:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20071 | 200 |
| 2026-12-03T14:55:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20633 | 200 |
| 2026-12-03T14:55:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23416 | 200 |
| 2026-12-03T14:55:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23579 | 200 |
| 2026-12-03T14:55:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21736 | 200 |
| 2026-12-03T14:55:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21148 | 200 |
| 2026-12-03T14:55:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22348 | 200 |
| 2026-12-03T14:55:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21935 | 200 |
| 2026-12-03T14:55:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24278 | 200 |
| 2026-12-03T14:55:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18860 | 200 |
| 2026-12-03T14:55:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21805 | 200 |
| 2026-12-03T14:55:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 20299 | 200 |
| 2026-12-03T14:55:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22700 | 200 |
| 2026-12-03T14:55:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22380 | 200 |
| 2026-12-03T14:55:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 22686 | 200 |
| 2026-12-03T14:55:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18711 | 200 |
| 2026-12-03T14:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18975 | 200 |
| 2026-12-03T14:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21986 | 200 |
| 2026-12-03T14:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23242 | 200 |
| 2026-12-03T14:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18971 | 200 |
| 2026-12-03T14:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 19617 | 200 |
| 2026-12-03T14:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23174 | 200 |
| 2026-12-03T14:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 25195 | 200 |
| 2026-12-03T14:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23668 | 200 |
| 2026-12-03T14:55:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 21458 | 200 |
| 2026-12-03T14:55:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24249 | 200 |
| 2026-12-03T14:55:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 24453 | 200 |
| 2026-12-03T14:55:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23097 | 200 |
| 2026-12-03T14:55:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 18921 | 200 |
| 2026-12-03T14:55:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run rebuild-rerank) | model call | tokens 23231 | 200 |

Uploads of the rebuilt inputs (amendment paragraphs 40 and 41; upload rule of R0-11, owner decision D-46), after a listing of the review prefix (read call):

- 2026-12-03T15:01:16Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200

| UTC | Method | Object | sha256 | Status |
|---|---|---|---|---|
| 2026-12-03T15:01:20Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/README.txt | d33e7354917f4f2bc4788a53eec4f1bc5a9a391489cc9ea881c5791db80bf8bd | 200 |
| 2026-12-03T15:01:21Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/SHA256SUMS | 3d28b4477112a07ebf8bed8cebd9bc9b4641509c703a3d47ed388778978b528c | 200 |
| 2026-12-03T15:01:25Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part00 | a562294f88047e6286ab4f53432839d47867ae228c158d06781c7ecfca458635 | 200 |
| 2026-12-03T15:01:28Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part01 | 15fd29f320dbea30eb9e45f2c4362ab10c59a33b5bd0dba22d2fe3036ecff76c | 200 |
| 2026-12-03T15:01:31Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part02 | f114aa68831d7566b016806f4d297f16e1f9b01a2307adf65e973ece7cacf3f0 | 200 |
| 2026-12-03T15:01:36Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part03 | 7b466482ec208dd71f1fce7e29babe92708ed2d1e8e4b6ac41d5eb07daaa1ec4 | 200 |
| 2026-12-03T15:01:39Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part04 | f09d3bd4677c387539b3d8d84e5bfccec28c592683032b6b1d7301da351ef525 | 200 |
| 2026-12-03T15:01:40Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part05 | 12afffcf5c5b12066c4d419702a9eba97b62b380fd4b0a47eaa107f1a874773e | 200 |
| 2026-12-03T15:01:41Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/lists/rebuild-rerank-M10.jsonl | 44d5d936ef7556ed6b1a1b099bc7aa1b2c8cab97de630157b02c6437818d7e6c | 200 |
| 2026-12-03T15:01:42Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/lists/rebuild-rerank-default.jsonl | 4a974cc53d78632c76a58c807c470c4ec8fedba4a69b6c172dec2df6b4255ef7 | 200 |
| 2026-12-03T15:01:44Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/pools.formal.json | f0a25d0d3c6c6c516b0edbcbe4f7c05a3b6345d4e13c80c96cb4ad488f805809 | 200 |
| 2026-12-03T15:01:48Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/M10.jsonl.gz.part00 | 6186eb45038961aa43d3da9427c487c3ac566e49a7edc78f9cb537067f4f7830 | 200 |
| 2026-12-03T15:01:51Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/M10.jsonl.gz.part01 | 23de73ce303fd6e484a6b8d44f40e0d0f874254827e5166807450113be492a76 | 200 |
| 2026-12-03T15:01:52Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/README.txt | b37e70eeedfd0fedc3adcd25d55634ed703895b1991c1a265c1c1ba92a03b829 | 200 |
| 2026-12-03T15:01:52Z | POST | eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/SHA256SUMS | 05c1c01cbe8890e9449b8628bf038794461e8580ca57ed69fca48b988f42210b | 200 |

XREV-V step 1 (run cand-embed, plan 08.1-27 task 2), started by the owner on 2026-12-03 (「开始取候选段落，上限 1.5」): query vectors of the 54 no-answer `dev` questions, default model through the router (rows E4 and E3) and M10 (row E1); questions only.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T15:18:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (54 questions, rows e4+e3, run cand-embed) | model call | tokens 1448 | 200 |
| 2026-12-03T15:18:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (54 questions, rows e1, run cand-embed) | model call | tokens 1401 | 200 |

XREV-V step 2 (run cand-rerank, plan 08.1-27 task 2), started by the owner on 2026-12-03 (「开始取候选段落，上限 1.5」): `rerank-3` at depth 50 on the default and M10 pools of the 54 no-answer `dev` items, row E1.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T15:19:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22772 | 200 |
| 2026-12-03T15:19:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23361 | 200 |
| 2026-12-03T15:19:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21195 | 200 |
| 2026-12-03T15:19:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21571 | 200 |
| 2026-12-03T15:19:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22234 | 200 |
| 2026-12-03T15:19:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22209 | 200 |
| 2026-12-03T15:19:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22555 | 200 |
| 2026-12-03T15:19:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22329 | 200 |
| 2026-12-03T15:19:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23052 | 200 |
| 2026-12-03T15:19:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22804 | 200 |
| 2026-12-03T15:19:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21146 | 200 |
| 2026-12-03T15:19:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21478 | 200 |
| 2026-12-03T15:19:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22406 | 200 |
| 2026-12-03T15:19:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22291 | 200 |
| 2026-12-03T15:19:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22497 | 200 |
| 2026-12-03T15:19:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23355 | 200 |
| 2026-12-03T15:19:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23741 | 200 |
| 2026-12-03T15:19:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22076 | 200 |
| 2026-12-03T15:19:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22350 | 200 |
| 2026-12-03T15:19:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24199 | 200 |
| 2026-12-03T15:19:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21919 | 200 |
| 2026-12-03T15:19:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23756 | 200 |
| 2026-12-03T15:19:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23175 | 200 |
| 2026-12-03T15:19:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23805 | 200 |
| 2026-12-03T15:19:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22608 | 200 |
| 2026-12-03T15:19:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20815 | 200 |
| 2026-12-03T15:19:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23856 | 200 |
| 2026-12-03T15:19:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22530 | 200 |
| 2026-12-03T15:19:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23894 | 200 |
| 2026-12-03T15:19:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22592 | 200 |
| 2026-12-03T15:19:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22222 | 200 |
| 2026-12-03T15:19:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23208 | 200 |
| 2026-12-03T15:19:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20658 | 200 |
| 2026-12-03T15:19:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25117 | 200 |
| 2026-12-03T15:19:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22981 | 200 |
| 2026-12-03T15:19:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20643 | 200 |
| 2026-12-03T15:19:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20977 | 200 |
| 2026-12-03T15:19:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20226 | 200 |
| 2026-12-03T15:19:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21412 | 200 |
| 2026-12-03T15:19:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20547 | 200 |
| 2026-12-03T15:19:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22418 | 200 |
| 2026-12-03T15:19:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22002 | 200 |
| 2026-12-03T15:19:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19723 | 200 |
| 2026-12-03T15:19:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20414 | 200 |
| 2026-12-03T15:19:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20607 | 200 |
| 2026-12-03T15:19:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22490 | 200 |
| 2026-12-03T15:19:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20233 | 200 |
| 2026-12-03T15:19:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20223 | 200 |
| 2026-12-03T15:19:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21024 | 200 |
| 2026-12-03T15:19:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22198 | 200 |
| 2026-12-03T15:19:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22009 | 200 |
| 2026-12-03T15:19:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22244 | 200 |
| 2026-12-03T15:19:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20574 | 200 |
| 2026-12-03T15:19:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21988 | 200 |
| 2026-12-03T15:19:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22924 | 200 |
| 2026-12-03T15:19:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22805 | 200 |
| 2026-12-03T15:19:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21988 | 200 |
| 2026-12-03T15:19:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22612 | 200 |
| 2026-12-03T15:19:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23106 | 200 |
| 2026-12-03T15:19:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22509 | 200 |
| 2026-12-03T15:19:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22573 | 200 |
| 2026-12-03T15:19:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21677 | 200 |
| 2026-12-03T15:19:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23803 | 200 |
| 2026-12-03T15:19:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22602 | 200 |
| 2026-12-03T15:19:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21624 | 200 |
| 2026-12-03T15:19:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21937 | 200 |
| 2026-12-03T15:19:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21945 | 200 |
| 2026-12-03T15:19:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21230 | 200 |
| 2026-12-03T15:19:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23062 | 200 |
| 2026-12-03T15:19:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23551 | 200 |
| 2026-12-03T15:19:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24676 | 200 |
| 2026-12-03T15:19:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22759 | 200 |
| 2026-12-03T15:19:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22049 | 200 |
| 2026-12-03T15:19:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23532 | 200 |
| 2026-12-03T15:19:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22605 | 200 |
| 2026-12-03T15:19:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23556 | 200 |
| 2026-12-03T15:19:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23579 | 200 |
| 2026-12-03T15:19:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24137 | 200 |
| 2026-12-03T15:19:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19732 | 200 |
| 2026-12-03T15:19:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20023 | 200 |
| 2026-12-03T15:19:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23457 | 200 |
| 2026-12-03T15:19:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21294 | 200 |
| 2026-12-03T15:19:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23896 | 200 |
| 2026-12-03T15:19:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21911 | 200 |
| 2026-12-03T15:19:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21889 | 200 |
| 2026-12-03T15:19:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23094 | 200 |
| 2026-12-03T15:19:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 16413 | 200 |
| 2026-12-03T15:19:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25093 | 200 |
| 2026-12-03T15:19:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23386 | 200 |
| 2026-12-03T15:19:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21026 | 200 |
| 2026-12-03T15:19:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21451 | 200 |
| 2026-12-03T15:20:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21803 | 200 |
| 2026-12-03T15:20:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22290 | 200 |
| 2026-12-03T15:20:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18559 | 200 |
| 2026-12-03T15:20:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22491 | 200 |
| 2026-12-03T15:20:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17868 | 200 |
| 2026-12-03T15:20:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20603 | 200 |
| 2026-12-03T15:20:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20627 | 200 |
| 2026-12-03T15:20:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20869 | 200 |
| 2026-12-03T15:20:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22444 | 200 |
| 2026-12-03T15:20:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20698 | 200 |
| 2026-12-03T15:20:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20116 | 200 |
| 2026-12-03T15:20:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17481 | 200 |
| 2026-12-03T15:20:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21768 | 200 |
| 2026-12-03T15:20:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21780 | 200 |
| 2026-12-03T15:20:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22197 | 200 |
| 2026-12-03T15:20:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19920 | 200 |
| 2026-12-03T15:20:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20291 | 200 |

XREV-R step 1 (run pilot-r, plan 08.1-27 task 2, G27-3), started by the owner on 2026-12-03 (「开始试评 20 题」): judge J-G `google/gemini-3.1-pro-preview` through the router with the registered provider block (upstream `google-vertex`, no fallbacks, no data collection), the first 20 packets in the seeded order; one request each, sent between 2026-12-03T15:23:21Z and 15:27:20Z (the tool keeps no per-request time; the first column gives the window). Router key usage read before (free read): 14.732519856.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0096, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 5613 out 750, router cost 0.020226, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0199, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4031 out 1049, router cost 0.020650, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0336, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4576 out 1335, router cost 0.025172, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0147, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 5173 out 637, router cost 0.017990, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0388, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4924 out 934, router cost 0.021056, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0132, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4409 out 1013, router cost 0.020974, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0458, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4292 out 461, router cost 0.014116, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0431, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4834 out 541, router cost 0.016160, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0328, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4806 out 669, router cost 0.017640, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0412, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4971 out 550, router cost 0.016542, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0296, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4709 out 545, router cost 0.015958, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0230, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4961 out 763, router cost 0.019078, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0137, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4265 out 787, router cost 0.017974, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0113, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 5599 out 926, router cost 0.022310, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0298, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4902 out 802, router cost 0.019428, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0054, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4248 out 721, router cost 0.017148, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0265, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 3759 out 700, router cost 0.015918, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0441, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 4641 out 457, router cost 0.014766, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0196, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 6220 out 1124, router cost 0.025928, verdict | 200 |
| 2026-12-03T15:23:21Z..15:27:20Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0136, attempt 1, rows e4+e13, run pilot-r) | model call | tokens in 5880 out 1523, router cost 0.030036, verdict | 200 |

XREV-A step 2 (run pilot-a, plan 08.1-27 task 2, G27-3), started by the owner on 2026-12-03 (「开始试评 20 题」): judges J-A `claude-fable-5-2` and J-B `claude-opus-5-5`, one Message Batch each (`--no-wait`), the same first 20 packets in the seeded order, row E11; the key read only from `MYRAG_EVAL_ANTHROPIC_KEY` with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from the command's environment. The results were read by `collect` at the first poll.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T15:23:09Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01Gy3NMCYTFau1dRrXfCWqJW, 20 requests, judge J-A, row e11, run pilot-a) | model call | batch created | 200 |
| 2026-12-03T15:28:22Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01Gy3NMCYTFau1dRrXfCWqJW (status, judge J-A) | read | ended | 200 |
| 2026-12-03T15:28:22Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01Gy3NMCYTFau1dRrXfCWqJW/results (judge J-A) | read | results 20, verdicts 20, errors 0; tokens in 95222 cache read 46322 cache write 2438 out 13035; usage at the batch price 0.679621 | 200 |
| 2026-12-03T15:23:13Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_016xVPorV2o3hCKRMMFtYrd6, 20 requests, judge J-B, row e11, run pilot-a) | model call | batch created | 200 |
| 2026-12-03T15:28:26Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_016xVPorV2o3hCKRMMFtYrd6 (status, judge J-B) | read | ended | 200 |
| 2026-12-03T15:28:26Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_016xVPorV2o3hCKRMMFtYrd6/results (judge J-B) | read | results 20, verdicts 20, errors 0; tokens in 95222 cache read 46322 cache write 2438 out 10867; usage at the batch price 0.318130 | 200 |

Router key usage read after XREV-R step 1 (free reads): 15.012631856 at 2026-12-03T15:27:40Z and 15.091553856 at 15:28:31Z; the counter lags the per-response costs the router reported (sum 0.38907).

XREV-A step 3 (run judge-ab, plan 08.1-27 task 2), started by the owner on 2026-12-03 (「开始交叉审阅 320 题，Fable 上限 26，Opus 上限 13，Gemini 上限 15，」): judges J-A `claude-fable-5-2` and J-B `claude-opus-5-5`, Message Batches (`--no-wait`) in the seeded order, each batch cut by the tool to what fits under the judge's cumulative limit, then `collect` about every 90 seconds; row E11; the key read only from `MYRAG_EVAL_ANTHROPIC_KEY` with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from every command's environment. A `collect` that found no open batch made no call and has no row. The fourth batch of each judge ended with every request errored and the fifth batch create was refused (below).

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T15:35:09Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01QvvJAA6EN2PLEZ7se7xMgT, 75 requests, judge J-A, row e11, run judge-ab) | model call | batch created, reserved 25.2225 | 200 |
| 2026-12-03T15:38:22Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01QvvJAA6EN2PLEZ7se7xMgT/results (judge J-A) | read | results 75, verdicts 75, errors 0; tokens in 357184 cache read 182850 cache write 0 out 55030; usage at the batch price 2.602476 | 200 |
| 2026-12-03T15:41:37Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01QWRD8UPfAEdgW1x4xGAPZX, 67 requests, judge J-A, row e11, run judge-ab) | model call | batch created, reserved 22.5315 | 200 |
| 2026-12-03T15:44:51Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01QWRD8UPfAEdgW1x4xGAPZX/results (judge J-A) | read | results 67, verdicts 67, errors 0; tokens in 316541 cache read 163346 cache write 0 out 44717; usage at the batch price 2.225842 | 200 |
| 2026-12-03T15:44:58Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_014d1v9C2wcHEpSMhhgnMjVG, 60 requests, judge J-A, row e11, run judge-ab) | model call | batch created, reserved 20.1827 | 200 |
| 2026-12-03T15:46:37Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_014d1v9C2wcHEpSMhhgnMjVG/results (judge J-A) | read | results 60, verdicts 60, errors 0; tokens in 284941 cache read 146280 cache write 0 out 45622; usage at the batch price 2.110716 | 200 |
| 2026-12-03T15:46:44Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01MeFE6Rib15iizKYVAD5ZER, 54 requests, judge J-A, row e11, run judge-ab) | model call | batch created, reserved 18.1443 | 200 |
| 2026-12-03T15:49:58Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01MeFE6Rib15iizKYVAD5ZER/results (judge J-A) | read | results 54, verdicts 0, errors 54 {'http': 54}; tokens in 0 cache read 0 cache write 0 out 0; usage at the batch price 0.000000 | 200 |
| 2026-12-03T15:35:12Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01MCsAfTGKuFNZvAgsFbgeM5, 75 requests, judge J-B, row e11, run judge-ab) | model call | batch created, reserved 12.6113 | 200 |
| 2026-12-03T15:41:34Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01MCsAfTGKuFNZvAgsFbgeM5/results (judge J-B) | read | results 75, verdicts 75, errors 0; tokens in 357184 cache read 182850 cache write 0 out 41083; usage at the batch price 1.161768 | 200 |
| 2026-12-03T15:41:40Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_012g4e9mLvcUt4rnvjj2atvY, 68 requests, judge J-B, row e11, run judge-ab) | model call | batch created, reserved 11.4348 | 200 |
| 2026-12-03T15:44:55Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_012g4e9mLvcUt4rnvjj2atvY/results (judge J-B) | read | results 68, verdicts 68, errors 0; tokens in 321971 cache read 165784 cache write 0 out 35156; usage at the batch price 1.028659 | 200 |
| 2026-12-03T15:45:02Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01A2rxfqTww4CKkiZoESYNGU, 62 requests, judge J-B, row e11, run judge-ab) | model call | batch created, reserved 10.4292 | 200 |
| 2026-12-03T15:46:41Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01A2rxfqTww4CKkiZoESYNGU/results (judge J-B) | read | results 62, verdicts 62, errors 0; tokens in 295318 cache read 151156 cache write 0 out 33507; usage at the batch price 0.955937 | 200 |
| 2026-12-03T15:46:48Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01HzxCcHtW3cZ8sDg8fN7xsY, 56 requests, judge J-B, row e11, run judge-ab) | model call | batch created, reserved 9.4055 | 200 |
| 2026-12-03T15:53:11Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01HzxCcHtW3cZ8sDg8fN7xsY/results (judge J-B) | read | results 56, verdicts 0, errors 56 {'http': 56}; tokens in 0 cache read 0 cache write 0 out 0; usage at the batch price 0.000000 | 200 |
| 2026-12-03T15:36:45Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status; collect) | read | collect J-A: records=0 verdicts=0 errors=0 open batches=1 recorded usd=0.6796 | 200 |
| 2026-12-03T15:36:48Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=0.3181 | 200 |
| 2026-12-03T15:38:22Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status, results when ended; collect) | read | collect J-A: records=75 verdicts=75 errors=0 open batches=0 recorded usd=3.2821 | 200 |
| 2026-12-03T15:38:25Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=0.3181 | 200 |
| 2026-12-03T15:39:59Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=0.3181 | 200 |
| 2026-12-03T15:41:34Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status, results when ended; collect) | read | collect J-B: records=75 verdicts=75 errors=0 open batches=0 recorded usd=1.4799 | 200 |
| 2026-12-03T15:43:13Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status; collect) | read | collect J-A: records=0 verdicts=0 errors=0 open batches=1 recorded usd=3.2821 | 200 |
| 2026-12-03T15:43:16Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=1.4799 | 200 |
| 2026-12-03T15:44:51Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status, results when ended; collect) | read | collect J-A: records=67 verdicts=67 errors=0 open batches=0 recorded usd=5.5079 | 200 |
| 2026-12-03T15:44:55Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status, results when ended; collect) | read | collect J-B: records=68 verdicts=68 errors=0 open batches=0 recorded usd=2.5086 | 200 |
| 2026-12-03T15:46:37Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status, results when ended; collect) | read | collect J-A: records=60 verdicts=60 errors=0 open batches=0 recorded usd=7.6187 | 200 |
| 2026-12-03T15:46:41Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status, results when ended; collect) | read | collect J-B: records=62 verdicts=62 errors=0 open batches=0 recorded usd=3.4645 | 200 |
| 2026-12-03T15:48:21Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status; collect) | read | collect J-A: records=0 verdicts=0 errors=0 open batches=1 recorded usd=7.6187 | 200 |
| 2026-12-03T15:48:24Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=3.4645 | 200 |
| 2026-12-03T15:49:58Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status, results when ended; collect) | read | collect J-A: records=54 verdicts=0 errors=54 open batches=0 recorded usd=7.6187 | 200 |
| 2026-12-03T15:50:01Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=3.4645 | 200 |
| 2026-12-03T15:51:35Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=3.4645 | 200 |
| 2026-12-03T15:53:11Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status, results when ended; collect) | read | collect J-B: records=56 verdicts=0 errors=56 open batches=0 recorded usd=3.4645 | 200 |
| 2026-12-03T15:53:11Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (judge J-A, run judge-ab, fifth batch) | model call | refused before creation: invalid_request_error, nothing created, nothing charged | 400 |
| 2026-12-03T15:53:50Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01MeFE6Rib15iizKYVAD5ZER (status; diagnostic read of the errored batch) | read | ended, errored 54, succeeded 0 | 200 |
| 2026-12-03T15:53:50Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01MeFE6Rib15iizKYVAD5ZER/results (first result only; diagnostic) | read | errored: invalid_request_error, the account's specified API usage limit reached, access again on 2027-01-01 00:00 UTC | 200 |
| 2026-12-03T15:53:50Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01HzxCcHtW3cZ8sDg8fN7xsY (status; diagnostic read of the errored batch) | read | ended, errored 56, succeeded 0 | 200 |
| 2026-12-03T15:53:50Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01HzxCcHtW3cZ8sDg8fN7xsY/results (first result only; diagnostic) | read | errored: invalid_request_error, the same usage-limit message | 200 |

Router key usage read before XREV-R step 2 (free read, GET openrouter.ai/api/v1/key): 15.121589856 at 2026-12-03T15:34:32Z.

XREV-R step 2 (run judge-g, plan 08.1-27 task 2), started by the owner on 2026-12-03 (「开始交叉审阅 320 题，Fable 上限 26，Opus 上限 13，Gemini 上限 15，」): judge J-G `google/gemini-3.1-pro-preview` through the router with the registered provider block (upstream `google-vertex`, no fallbacks, no data collection), the 287 packets left in the seeded order, `OPENROUTER_API_KEY=proxy-injected` (paragraph 43); one request per attempt, sent between 2026-12-03T15:35:05Z and 16:30:32Z (the tool keeps no per-request time; the first column gives the window). A failed attempt (status or time-out, `http`; one invalid structure) was sent again by the tool, at most 3 attempts; no packet used all three.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0260, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4213 out 668, router cost 0.016442, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0282, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4701 out 754, router cost 0.01845, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0295, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4439 out 718, router cost 0.017494, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0332, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5016 out 724, router cost 0.01872, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0394, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5383 out 510, router cost 0.016886, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0350, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4517 out 799, router cost 0.018622, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0017, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4821 out 837, router cost 0.019686, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0456, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5028 out 524, router cost 0.016344, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0145, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4468 out 700, router cost 0.017336, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0391, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5345 out 527, router cost 0.017014, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0092, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5214 out 945, router cost 0.021768, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0472, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 2734 out 608, router cost 0.012764, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0046, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5432 out 826, router cost 0.020776, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0266, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4689 out 1167, router cost 0.023382, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0233, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0233, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4281 out 562, router cost 0.015306, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0322, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5577 out 725, router cost 0.019854, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0077, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 6085 out 1534, router cost 0.030578, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0203, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0203, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0203, attempt 3, rows e4+e13, run judge-g) | model call | tokens in 4528 out 756, router cost 0.013565, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0281, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4263 out 579, router cost 0.015474, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0375, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4629 out 1059, router cost 0.021966, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0436, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4767 out 807, router cost 0.019218, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0407, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5247 out 434, router cost 0.015702, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0450, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4990 out 576, router cost 0.016892, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0067, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost 0.0, error invalid_output | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0067, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4156 out 606, router cost 0.015584, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0445, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0445, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0445, attempt 3, rows e4+e13, run judge-g) | model call | tokens in 5140 out 384, router cost 0.009236, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0453, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4330 out 420, router cost 0.0137, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0362, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5183 out 1141, router cost 0.024058, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0285, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4944 out 667, router cost 0.017892, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0047, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4295 out 677, router cost 0.016714, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0221, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4408 out 554, router cost 0.015464, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0111, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4100 out 667, router cost 0.016204, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0351, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5114 out 1007, router cost 0.022312, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0030, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5101 out 814, router cost 0.01997, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0293, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4949 out 730, router cost 0.018658, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0367, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4933 out 1787, router cost 0.03131, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0004, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3852 out 687, router cost 0.015948, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0357, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4978 out 561, router cost 0.016688, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0126, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5980 out 1313, router cost 0.027716, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0305, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4602 out 659, router cost 0.017112, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0088, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5250 out 797, router cost 0.020064, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0139, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4987 out 1000, router cost 0.021974, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0141, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4972 out 876, router cost 0.020456, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0337, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4623 out 804, router cost 0.018894, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0021, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4976 out 1845, router cost 0.032092, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0334, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0334, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4489 out 593, router cost 0.0115994, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0212, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4551 out 655, router cost 0.016962, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0165, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4201 out 2156, router cost 0.034274, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0380, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4800 out 1288, router cost 0.025056, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0005, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4270 out 1035, router cost 0.02096, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0444, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5620 out 674, router cost 0.019328, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0020, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4389 out 753, router cost 0.017814, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0078, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5471 out 1384, router cost 0.02755, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0474, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4588 out 864, router cost 0.019544, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0360, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5263 out 880, router cost 0.021086, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0278, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4722 out 700, router cost 0.017844, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0202, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4811 out 940, router cost 0.020902, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0211, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4424 out 654, router cost 0.016696, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0135, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5622 out 611, router cost 0.018576, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0396, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5036 out 575, router cost 0.016972, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0366, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 6230 out 812, router cost 0.022204, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0052, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5383 out 1068, router cost 0.023582, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0243, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5398 out 885, router cost 0.021416, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0327, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5829 out 569, router cost 0.018486, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0400, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5087 out 572, router cost 0.017038, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0205, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 6616 out 610, router cost 0.020552, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0449, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4602 out 480, router cost 0.014964, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0466, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4625 out 777, router cost 0.018574, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0244, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4333 out 546, router cost 0.015218, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0032, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4273 out 882, router cost 0.01913, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0178, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4168 out 554, router cost 0.014984, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0035, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4301 out 1211, router cost 0.023134, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0066, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0066, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4519 out 658, router cost 0.0123872, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0471, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4983 out 922, router cost 0.02103, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0264, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5060 out 786, router cost 0.019552, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0432, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5003 out 677, router cost 0.01813, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0378, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4468 out 805, router cost 0.018596, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0094, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5172 out 708, router cost 0.01884, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0361, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5070 out 854, router cost 0.020388, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0402, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5019 out 426, router cost 0.01515, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0299, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5744 out 1163, router cost 0.025444, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0437, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5430 out 506, router cost 0.016932, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0089, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4196 out 981, router cost 0.020164, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0123, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4580 out 1154, router cost 0.023008, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0215, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4302 out 638, router cost 0.01626, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0459, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4644 out 491, router cost 0.01518, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0406, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4532 out 533, router cost 0.01546, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0304, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4373 out 949, router cost 0.020134, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0403, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4491 out 499, router cost 0.01497, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0189, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0189, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 5427 out 940, router cost 0.0159708, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0423, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3786 out 435, router cost 0.012792, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0245, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0245, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4784 out 1070, router cost 0.0173896, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0045, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4162 out 590, router cost 0.015404, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0226, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4466 out 838, router cost 0.018988, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0022, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5758 out 1102, router cost 0.02474, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0302, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4688 out 789, router cost 0.018844, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0426, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4149 out 419, router cost 0.013326, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0347, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4840 out 559, router cost 0.016388, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0186, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5216 out 697, router cost 0.018796, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0091, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4790 out 781, router cost 0.018952, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0062, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4623 out 763, router cost 0.018402, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0204, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4245 out 613, router cost 0.015846, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0241, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4333 out 564, router cost 0.015434, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0176, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4298 out 742, router cost 0.0175, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0246, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5602 out 612, router cost 0.018548, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0209, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4746 out 777, router cost 0.018816, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0182, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4972 out 1000, router cost 0.021944, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0036, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0036, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4886 out 641, router cost 0.0122638, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0023, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5158 out 1281, router cost 0.025688, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0206, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3987 out 1193, router cost 0.02229, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0034, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5330 out 720, router cost 0.0193, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0095, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5078 out 819, router cost 0.019984, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0115, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4847 out 1168, router cost 0.02371, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0073, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5311 out 1033, router cost 0.023018, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0392, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4504 out 400, router cost 0.013808, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0420, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5234 out 554, router cost 0.017116, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0416, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5097 out 558, router cost 0.01689, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0210, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4345 out 478, router cost 0.014426, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0037, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4839 out 719, router cost 0.018306, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0012, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4687 out 823, router cost 0.01925, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0249, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4109 out 856, router cost 0.01849, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0325, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5690 out 983, router cost 0.023176, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0071, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4781 out 635, router cost 0.017182, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0411, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4572 out 497, router cost 0.015108, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0131, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4679 out 796, router cost 0.01891, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0015, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4238 out 589, router cost 0.015544, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0061, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4476 out 1438, router cost 0.026208, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0271, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5155 out 648, router cost 0.018086, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0442, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5470 out 516, router cost 0.017132, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0287, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5520 out 1481, router cost 0.028812, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0424, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4242 out 464, router cost 0.014052, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0425, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4212 out 498, router cost 0.0144, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0130, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5395 out 1105, router cost 0.02405, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0439, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0439, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4835 out 442, router cost 0.0098656, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0314, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4815 out 944, router cost 0.020958, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0410, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4689 out 376, router cost 0.01389, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0369, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5087 out 1163, router cost 0.02413, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0311, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5497 out 648, router cost 0.01877, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0275, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5263 out 817, router cost 0.02033, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0112, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4751 out 898, router cost 0.020278, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0291, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4911 out 1288, router cost 0.025278, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0268, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5749 out 1986, router cost 0.03533, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0447, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5003 out 525, router cost 0.016306, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0464, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5309 out 898, router cost 0.021394, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0018, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3885 out 701, router cost 0.016182, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0134, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4778 out 738, router cost 0.018412, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0262, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4696 out 760, router cost 0.018512, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0253, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5482 out 759, router cost 0.020072, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0279, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4341 out 619, router cost 0.01611, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0236, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3881 out 785, router cost 0.017182, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0003, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5559 out 1384, router cost 0.027726, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0075, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5011 out 939, router cost 0.02129, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0433, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4708 out 482, router cost 0.0152, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0148, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4740 out 764, router cost 0.018648, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0452, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3955 out 433, router cost 0.013106, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0102, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5388 out 985, router cost 0.022596, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0175, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5776 out 814, router cost 0.02132, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0063, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3841 out 762, router cost 0.016826, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0158, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3598 out 541, router cost 0.013688, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0320, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5285 out 968, router cost 0.022186, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0461, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4260 out 814, router cost 0.018288, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0343, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4550 out 734, router cost 0.017908, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0039, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5477 out 880, router cost 0.021514, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0010, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5361 out 784, router cost 0.02013, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0371, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4496 out 1010, router cost 0.021112, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0417, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4988 out 504, router cost 0.016024, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0197, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5127 out 778, router cost 0.01959, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0019, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5560 out 1343, router cost 0.027236, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0313, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3615 out 618, router cost 0.014646, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0354, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5486 out 568, router cost 0.017788, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0072, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3822 out 748, router cost 0.01662, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0056, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5692 out 873, router cost 0.02186, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0405, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4198 out 406, router cost 0.013268, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0108, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5477 out 725, router cost 0.019654, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0235, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4616 out 522, router cost 0.015496, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0043, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5481 out 804, router cost 0.02061, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0029, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3874 out 944, router cost 0.019076, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0207, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5549 out 1098, router cost 0.024274, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0339, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4916 out 907, router cost 0.020716, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0342, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5235 out 1013, router cost 0.022626, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0169, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4183 out 736, router cost 0.017198, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0252, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5784 out 969, router cost 0.023196, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0143, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5307 out 652, router cost 0.018438, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0025, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5031 out 710, router cost 0.018582, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0122, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5500 out 715, router cost 0.01958, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0160, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4502 out 773, router cost 0.01828, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0069, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5083 out 814, router cost 0.019934, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0214, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4363 out 676, router cost 0.016838, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0064, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4546 out 886, router cost 0.019724, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0363, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4353 out 571, router cost 0.015558, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0263, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4654 out 677, router cost 0.017432, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0170, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3910 out 1081, router cost 0.020792, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0049, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4401 out 815, router cost 0.018582, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0324, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5425 out 981, router cost 0.022622, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0033, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4913 out 1422, router cost 0.02689, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0127, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0127, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 5004 out 744, router cost 0.013527, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0422, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0422, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 5104 out 432, router cost 0.0098048, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0274, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4154 out 483, router cost 0.014104, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0086, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5877 out 739, router cost 0.020622, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0093, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0093, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 3906 out 969, router cost 0.01944, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0323, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5428 out 784, router cost 0.020264, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0234, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 6028 out 873, router cost 0.022532, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0184, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4530 out 862, router cost 0.019404, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0258, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5032 out 682, router cost 0.018248, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0294, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5486 out 632, router cost 0.018556, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0455, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4730 out 410, router cost 0.01438, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0414, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5209 out 386, router cost 0.01505, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0377, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4778 out 1391, router cost 0.026248, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0059, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3962 out 1268, router cost 0.02314, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0125, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4425 out 1330, router cost 0.02481, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0222, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5336 out 671, router cost 0.018724, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0026, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5343 out 1884, router cost 0.033294, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0349, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5096 out 887, router cost 0.020836, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0041, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5128 out 885, router cost 0.020876, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0044, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4641 out 719, router cost 0.01791, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0297, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5005 out 714, router cost 0.018578, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0317, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5774 out 1027, router cost 0.023872, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0359, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0359, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4774 out 1033, router cost 0.0169436, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0427, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3800 out 400, router cost 0.0124, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0467, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4123 out 853, router cost 0.018482, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0142, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4078 out 742, router cost 0.01706, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0280, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5342 out 972, router cost 0.022348, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0065, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3923 out 978, router cost 0.019582, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0120, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5084 out 1396, router cost 0.02692, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0397, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4327 out 396, router cost 0.013406, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0415, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4470 out 363, router cost 0.013296, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0151, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4611 out 777, router cost 0.018546, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0002, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4199 out 818, router cost 0.018214, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0315, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0315, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 5770 out 857, router cost 0.0150488, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0192, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5603 out 673, router cost 0.019282, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0106, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3881 out 1008, router cost 0.019858, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0451, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4966 out 562, router cost 0.016676, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0185, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0185, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4568 out 602, router cost 0.0117268, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0469, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5198 out 787, router cost 0.01984, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0312, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4328 out 798, router cost 0.018232, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0107, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3249 out 658, router cost 0.014394, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0370, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4742 out 502, router cost 0.015508, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0306, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4561 out 898, router cost 0.019898, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0288, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5370 out 569, router cost 0.017568, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0421, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5231 out 456, router cost 0.015934, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0220, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4670 out 816, router cost 0.019132, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0228, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4627 out 1129, router cost 0.022802, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0070, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4217 out 747, router cost 0.017398, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0058, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3900 out 819, router cost 0.017628, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0181, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 6028 out 939, router cost 0.023324, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0270, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4218 out 673, router cost 0.016512, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0345, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5312 out 751, router cost 0.019636, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0157, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3950 out 594, router cost 0.015028, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0430, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4811 out 490, router cost 0.015502, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0379, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4768 out 608, router cost 0.016832, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0229, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4864 out 537, router cost 0.016172, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0156, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5171 out 770, router cost 0.019582, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0284, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5715 out 872, router cost 0.021894, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0133, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 3950 out 716, router cost 0.016492, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0457, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4464 out 395, router cost 0.013668, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0303, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4760 out 813, router cost 0.019276, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0105, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5155 out 773, router cost 0.019586, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0310, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5393 out 812, router cost 0.02053, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0081, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5328 out 1210, router cost 0.025176, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0344, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0344, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0344, attempt 3, rows e4+e13, run judge-g) | model call | tokens in 4838 out 531, router cost 0.0109342, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0239, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4467 out 860, router cost 0.019254, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0429, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5277 out 465, router cost 0.016134, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0358, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4192 out 611, router cost 0.015716, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0183, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4467 out 1315, router cost 0.024714, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0333, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4935 out 661, router cost 0.017802, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0409, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0409, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4540 out 475, router cost 0.0101954, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0300, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4797 out 967, router cost 0.021198, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0254, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4588 out 855, router cost 0.019436, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0454, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4368 out 487, router cost 0.01458, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0048, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4401 out 744, router cost 0.01773, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0448, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4492 out 559, router cost 0.015692, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0055, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5721 out 664, router cost 0.01941, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0121, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4545 out 776, router cost 0.018402, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0119, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4630 out 920, router cost 0.0203, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0272, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4410 out 614, router cost 0.016188, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0027, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0027, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0027, attempt 3, rows e4+e13, run judge-g) | model call | tokens in 3849 out 918, router cost 0.018714, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0446, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5185 out 449, router cost 0.015758, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0383, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0383, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4109 out 625, router cost 0.0123934, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0247, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4676 out 680, router cost 0.017512, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0007, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 0 out 0, router cost n/a, error http | failed (status or time-out) |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0007, attempt 2, rows e4+e13, run judge-g) | model call | tokens in 4858 out 691, router cost 0.0128582, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0193, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4573 out 979, router cost 0.020894, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0438, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4885 out 434, router cost 0.014978, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0194, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 6436 out 862, router cost 0.023216, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0413, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5243 out 499, router cost 0.016474, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0101, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 2792 out 507, router cost 0.011668, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0008, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4336 out 1076, router cost 0.021584, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0257, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 4268 out 872, router cost 0.019, verdict | 200 |
| 2026-12-03T15:35:05Z..16:30:32Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (item it-test-0129, attempt 1, rows e4+e13, run judge-g) | model call | tokens in 5385 out 1254, router cost 0.025818, verdict | 200 |

Router key usage read after XREV-R step 2 (free reads): 20.460597456 at 2026-12-03T16:30:41Z and 20.526999456 at 16:31:07Z, 5.40541 above the read before the step, equal to the sum of the costs the router reported on the 288 answered requests.

Probe after XREV-R step 2 (one batch create of the open run judge-ab, to see whether the account limit persists):

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T16:31:38Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (judge J-A, run judge-ab) | model call | refused before creation: invalid_request_error, nothing created, nothing charged | 400 |

XREV-A step 3 resumed (run judge-ab, plan 08.1-27 task 2), after the owner's words of 2026-12-03 22:18Z 「Anthropic 用量上限已放开，继续」 (the organization's monthly spend limit raised to USD 100): the same commands, judges, order seed and registered limits; the 54 (J-A) and 56 (J-B) packets errored on the usage limit sent as attempt 2, the 31 and 26 not yet sent as attempt 1; row E11; the key read only from `MYRAG_EVAL_ANTHROPIC_KEY` with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from every command's environment.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T22:20:42Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01BDmKxAGXf3rCphdrgGEgyv, 54 requests, judge J-A, row e11, run judge-ab) | model call | batch created, reserved 18.1443 | 200 |
| 2026-12-03T22:20:45Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01RxdBnSUeu7cbWaHLjwfDMY, 56 requests, judge J-B, row e11, run judge-ab) | model call | batch created, reserved 9.4055 | 200 |
| 2026-12-03T22:22:21Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-A> (status; collect) | read | collect J-A: records=0 verdicts=0 errors=0 open batches=1 recorded usd=7.6187 | 200 |
| 2026-12-03T22:22:23Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=3.4645 | 200 |
| 2026-12-03T22:23:56Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01BDmKxAGXf3rCphdrgGEgyv/results (judge J-A; collect) | read | results 54, verdicts 54, errors 0; tokens in 249200 cache read 129214 cache write 2438 out 38077; usage at the batch price 1.829530; recorded usd=9.4482 | 200 |
| 2026-12-03T22:23:59Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01RxdBnSUeu7cbWaHLjwfDMY/results (judge J-B; collect) | read | results 56, verdicts 56, errors 0; tokens in 258375 cache read 134090 cache write 2438 out 29816; usage at the batch price 0.851480; recorded usd=4.3160 | 200 |
| 2026-12-03T22:24:16Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01CNpT2oir17qZqZifGrftyo, 31 requests, judge J-A, row e11, run judge-ab) | model call | batch created, reserved 10.4034 | 200 |
| 2026-12-03T22:24:18Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01FDUBmCG5BfzcDxLbaG7TrG, 26 requests, judge J-B, row e11, run judge-ab) | model call | batch created, reserved 4.3614 | 200 |
| 2026-12-03T22:25:49Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01CNpT2oir17qZqZifGrftyo/results (judge J-A; collect) | read | results 31, verdicts 31, errors 0; tokens in 140421 cache read 75578 cache write 0 out 20422; usage at the batch price 1.000355; recorded usd=10.4485 | 200 |
| 2026-12-03T22:25:53Z | GET | api.anthropic.com/v1/messages/batches/<open batch of J-B> (status; collect) | read | collect J-B: records=0 verdicts=0 errors=0 open batches=1 recorded usd=4.3160 | 200 |
| 2026-12-03T22:27:26Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01FDUBmCG5BfzcDxLbaG7TrG/results (judge J-B; collect) | read | results 26, verdicts 26, errors 0; tokens in 115439 cache read 63388 cache write 0 out 12651; usage at the batch price 0.370066; recorded usd=4.6860 | 200 |

Run judge-ab ended at 22:27:26Z: J-A and J-B each have a valid verdict on all 307 packets (J-A 253 on attempt 1 and 54 on attempt 2; J-B 251 and 56); no packet used a third attempt.

XREV-A step 4 (run translate, plan 08.1-27 task 2), started by the owner on 2026-12-03 (「开始翻译分歧题并上传审阅页」): translator `claude-opus-5-5`, effort medium, Message Batches (`--no-wait`), the 73 queue entries in `zh` and `en`, each batch cut by the tool to what fits under the translator's cumulative limit of 5.00, the same command about every 90 seconds; row E11; the key read only from `MYRAG_EVAL_ANTHROPIC_KEY` with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from every command's environment.

| UTC | Method | Endpoint | Kind | Result | Status |
|---|---|---|---|---|---|
| 2026-12-03T22:30:20Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_013jxpLmoKBp9g134DsjRUUq, 58 requests, translator, row e11, run translate) | model call | batch created, reserved 4.9255 | 200 |
| 2026-12-03T22:31:51Z | GET | api.anthropic.com/v1/messages/batches/<open batch of the translator> (status; translate) | read | collected 0, open batches 1, recorded usd 0.0000 | 200 |
| 2026-12-03T22:33:24Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_013jxpLmoKBp9g134DsjRUUq/results (translator; translate) | read | results 58, translated 58, errors 0; tokens in 91829 cache read 33060 cache write 580 out 81627; usage at the batch price 1.008860; recorded usd 1.0089 | 200 |
| 2026-12-03T22:33:27Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01Aej3qPSMs9xgCQ4KDGPKoU, 47 requests, translator, row e11, run translate) | model call | batch created, reserved 3.9158 | 200 |
| 2026-12-03T22:34:58Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01Aej3qPSMs9xgCQ4KDGPKoU/results (translator; translate) | read | results 47, translated 47, errors 0; tokens in 79497 cache read 27260 cache write 0 out 69374; usage at the batch price 0.858186; recorded usd 1.8670 | 200 |
| 2026-12-03T22:35:01Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01F2uLzouQcqFDvoobzBEvF8, 38 requests, translator, row e11, run translate) | model call | batch created, reserved 3.1258 | 200 |
| 2026-12-03T22:36:32Z | GET | api.anthropic.com/v1/messages/batches/<open batch of the translator> (status; translate) | read | collected 0, open batches 1, recorded usd 1.8670 | 200 |
| 2026-12-03T22:38:05Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01F2uLzouQcqFDvoobzBEvF8/results (translator; translate) | read | results 38, translated 38, errors 0; tokens in 57875 cache read 22040 cache write 0 out 50080; usage at the batch price 0.620958; recorded usd 2.4880 | 200 |
| 2026-12-03T22:38:08Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_0111F3dK9rA5CpikUvrMkvNy, 3 requests, translator, row e11, run translate) | model call | batch created, reserved 0.2449 | 200 |
| 2026-12-03T22:39:38Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_0111F3dK9rA5CpikUvrMkvNy/results (translator; translate) | read | results 3, translated 3, errors 0; tokens in 3059 cache read 1740 cache write 0 out 2745; usage at the batch price 0.033916; recorded usd 2.5219 | 200 |

Run translate ended at 22:39:38Z: 146 of 146 translations valid (73 entries, `zh` and `en`), each on its first attempt.

Upload of the owner's page (plan 08.1-27 task 2; upload rule of R0-11, owner decision D-46, G27-10, the owner's word of checkpoint C-X6), after a listing of the review prefix (read call):

- 2026-12-03T22:40:48Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-03T22:40:48Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/ (read call, nothing written), status 200
- 2026-12-03T22:40:49Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/formal-export/ (read call, nothing written), status 200
- 2026-12-03T22:40:49Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/lists/ (read call, nothing written), status 200
- 2026-12-03T22:40:49Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/ (read call, nothing written), status 200

| UTC | Method | Object | sha256 | Status |
|---|---|---|---|---|
| 2026-12-03T22:41:00Z | POST | eval-artifacts/medical/phase-08.1/review/owner-queue-0ab4ad79.html | 0ab4ad79bf1b1bcf1873906ab39f8f9728c68d79fbeaa8b4daa69ec4f1fd567c | 200 |
| 2026-12-03T23:20:01Z | POST | eval-artifacts/medical/phase-08.1/review/run-v1/run-v1-20261203.tar.gz | 0687cf6ccda09dba552e8992c4f253725c0f7a0440487b1a926630163e12cb5e | 200 |

Task 3 resume (2026-12-05), free reads of the private bucket:

- 2026-12-05T10:04:06Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-05T10:04:07Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/ (read call, nothing written), status 200
- 2026-12-05T10:04:07Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/run-v1/ (read call, nothing written), status 200
- 2026-12-05T10:04:07Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/formal-export/ (read call, nothing written), status 200
- 2026-12-05T10:04:08Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/lists/ (read call, nothing written), status 200
- 2026-12-05T10:04:08Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/ (read call, nothing written), status 200
| 2026-12-05T10:04:14Z | GET | eval-artifacts/medical/phase-08.1/review/run-v1/run-v1-20261203.tar.gz | 0687cf6ccda09dba552e8992c4f253725c0f7a0440487b1a926630163e12cb5e | 200 |

Task 3 machine adjudication (2026-12-05), free reads of the private bucket:

- 2026-12-05T23:13:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-05T23:13:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/ (read call, nothing written), status 200
- 2026-12-05T23:13:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/run-v1/ (read call, nothing written), status 200
- 2026-12-05T23:13:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/formal-export/ (read call, nothing written), status 200
- 2026-12-05T23:13:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/lists/ (read call, nothing written), status 200
- 2026-12-05T23:13:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/ (read call, nothing written), status 200
| 2026-12-05T23:13:27Z | GET | eval-artifacts/medical/phase-08.1/review/run-v1/run-v1-20261203.tar.gz | 0687cf6ccda09dba552e8992c4f253725c0f7a0440487b1a926630163e12cb5e | 200 |
| 2026-12-05T23:20:15Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-12-05T23:20:15Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |

Upload of the merged decisions file (plan 08.1-27 task 3, XREV-A step 7; upload rule of R0-11, owner decision D-46, gates paragraph 53 B3), after a listing of the review prefix:

- 2026-12-05T23:23:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-05T23:23:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/ (read call, nothing written), status 200
- 2026-12-05T23:23:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/run-v1/ (read call, nothing written), status 200
- 2026-12-05T23:23:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/formal-export/ (read call, nothing written), status 200
- 2026-12-05T23:23:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/lists/ (read call, nothing written), status 200
- 2026-12-05T23:23:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/ (read call, nothing written), status 200

| UTC | Method | Object | sha256 | Status |
|---|---|---|---|---|
| 2026-12-05T23:23:21Z | POST | eval-artifacts/medical/phase-08.1/review/decisions/decisions-machine-ee6a7241-635bf947cec9.json | 635bf947cec9f481d3ea91b97f8acf3c21f1c33a10d90be2d70a8549fd429b3c | 200 |

Machine adjudication, XREV-A step 7, run adjudicate (plan 08.1-27 task 3; gates paragraphs 53 and 54; started by the owner's phrase of 2026-12-05 at 23:19Z). The step script writes no log of its own; these rows are written by the session from the script's batch state file and its result rows (the collection time is the script's end time, read to the second):

| UTC time | call | object or table | sha256 or kind | status or rows |
|---|---|---|---|---|
| 2026-12-05T23:13:40Z | GET | api.anthropic.com/v1/models (credential check of GM-2, step script) | read | organization ends f56e72, models 14 |
| 2026-12-05T23:20:01Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01XPUn8PZrEMK8ETtUgwuqKK, 28 requests, adjudicator, row e11, run adjudicate; effort medium, max_tokens 800) | model call | batch created, reserved 1.2376 |
| 2026-12-05T23:23:03Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01XPUn8PZrEMK8ETtUgwuqKK/results (adjudicator; adjudicate) | read | results 28, choices 28 (accept 16, fix 10, drop 2), refusals 0, technical 0; tokens in 78812 cache read 22221 cache write 823 out 4572; usage at the batch price 0.422160 |

No second pass: every request gave a choice on its first attempt.

Uploads of task 3 (golden v1r, ledger, report, run directory after the fix round; upload rule of R0-11, owner decision D-46), after a listing of the review prefix:

- 2026-12-05T23:35:03Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-05T23:35:03Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/decisions/ (read call, nothing written), status 200
- 2026-12-05T23:35:04Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/ (read call, nothing written), status 200
- 2026-12-05T23:35:04Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/run-v1/ (read call, nothing written), status 200
- 2026-12-05T23:35:04Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/formal-export/ (read call, nothing written), status 200
- 2026-12-05T23:35:04Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/lists/ (read call, nothing written), status 200
- 2026-12-05T23:35:05Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/inputs/vectors-add/ (read call, nothing written), status 200

| UTC | Method | Object | sha256 | Status |
|---|---|---|---|---|
| 2026-12-05T23:35:06Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl | 655d8142c2d735bcf8b5fbb6c976ffcf075f5cd98f55cef428ddb80849e6781b | 200 |
| 2026-12-05T23:35:07Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v1r/ledger-2b064ff0.jsonl | 2b064ff05b91a87204f85d8dbbc5d07d487c68fb32df1382ddd637d21e0ce565 | 200 |
| 2026-12-05T23:35:07Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v1r/report-3584645d.json | 3584645ded32c72617c5315564cced993d568be5fb05f943717e19da4e473ede | 200 |
| 2026-12-05T23:35:08Z | POST | eval-artifacts/medical/phase-08.1/review/run-v1/run-v1-20261205.tar.gz | 2cd8100963ad446e271129e7e88686ac9fad3f41489456ca9841c2f6e765ec08 | 200 |

Fix round, XREV-A step 5 (run fix-a) and XREV-R step 3 (run fix-r), plan 08.1-27 task 3, 2026-12-05 (rows written by the session from the tool's output and records):

| UTC time | call | object or table | sha256 or kind | status or rows |
|---|---|---|---|---|
| 2026-12-05T23:24:16Z | POST | api.anthropic.com/v1/messages/batches model claude-fable-5-2 (batch msgbatch_01Up7hhQQFnwDgBZmPDTtoMV, 10 requests, J-A, row e11, run fix-a) | model call | batch created, reserved 3.3638 |
| 2026-12-05T23:27:20Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01Up7hhQQFnwDgBZmPDTtoMV/results (J-A; fix-a) | read | results 10, verdicts 10, errors 0; tokens in 48046 cache read 21942 cache write 2438 out 8197; usage at the batch price 0.384405 |
| 2026-12-05T23:27:20Z | POST | api.anthropic.com/v1/messages/batches model claude-opus-5-5 (batch msgbatch_01FJZBLC3xfq4kyDd9q38DbG, 10 requests, J-B, row e11, run fix-a) | model call | batch created, reserved 1.6819 |
| 2026-12-05T23:32:24Z | GET | api.anthropic.com/v1/messages/batches/msgbatch_01FJZBLC3xfq4kyDd9q38DbG/results (J-B; fix-a) | read | results 10, verdicts 10, errors 0; tokens in 48046 cache read 21942 cache write 2438 out 5705; usage at the batch price 0.167282 |
| 2026-12-05T23:32:24Z to 23:34:15Z | POST | openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview (10 requests, J-G, rows e4+e13, run fix-r) | model call | verdicts 10, errors 0; tokens in 48370 out 8905; router-reported cost 0.2036 |
| 2026-12-05T23:35:27Z | GET | openrouter.ai/api/v1/key (usage-read, LIVE-27 step 3) | read | usage 2.8311, daily 0.7959, weekly 2.8311, monthly 2.7388 |
