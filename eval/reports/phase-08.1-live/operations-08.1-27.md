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
