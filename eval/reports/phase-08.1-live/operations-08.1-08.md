# Plan 08.1-08 operations log

One line per call. Reads only. Counts, paths and hashes; no text, no secret.

target ref8: e9539992

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-11-30T16:34:42Z | storage GET eval-artifacts/medical/phase-08.1/split-record.v1.json | read | sha256 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | bytes 8375 | ok |
| 2026-11-30T16:34:43Z | storage GET eval-artifacts/medical/phase-08.1/select-documents.v1.txt | read | sha256 bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb | bytes 1856 | ok |
| 2026-11-30T16:34:44Z | storage GET eval-artifacts/medical/phase-08.1/selection-clean-ids.v1.txt | read | sha256 49205365806536f5d9a79171303ddc8a01ec0eed6e39d3fb9c32f9c260ddbb46 | bytes 6188 | ok |
| 2026-11-30T16:34:45Z | storage GET eval-artifacts/medical/phase-08.1/train-documents.v1.txt | read | sha256 11c327557e6dfbfe2d4ecfe9175dc4a9adaca9edf632996c5d2863825977096e | bytes 7308 | ok |
| 2026-11-30T16:34:45Z | storage GET eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | read | sha256 e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | bytes 2291 | ok |
| 2026-11-30T16:34:46Z | storage GET eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | read | sha256 a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | bytes 569714 | ok |
| 2026-11-30T16:35:18Z | GET rest/v1/documents select=id,filename,status,is_current org=eval offset=0 | read | rows 827 | (not kept in git) | ok |
| 2026-11-30T16:38:38Z | storage POST eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.py (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 3427f617e6780b25b0d02a28e8c74f974fb17e011bd67ff6f6a7107ffe6d3a9e | bytes 3179 | ok |
| 2026-11-30T16:40:40Z | storage POST eval-artifacts/medical/phase-08.1/golden/convert-golden-v1.py (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 7a75f3a641d89922ae847d9775c2f20147ef1ad05db7d675b02e21848cbc02dc | bytes 2514 | ok |
| 2026-11-30T16:40:40Z | storage POST eval-artifacts/medical/phase-08.1/golden/documents-eval-tenant.json (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490 | bytes 88123 | ok |
| 2026-11-30T16:40:41Z | storage POST eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | bytes 379175 | ok |
| 2026-11-30T19:38:13Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 1) | read | rows 1000 |
| 2026-11-30T19:38:18Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 2) | read | rows 1000 |
| 2026-11-30T19:38:23Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 3) | read | rows 1000 |
| 2026-11-30T19:38:28Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 4) | read | rows 1000 |
| 2026-11-30T19:38:33Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 5) | read | rows 1000 |
| 2026-11-30T19:38:38Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 6) | read | rows 1000 |
| 2026-11-30T19:38:43Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 7) | read | rows 1000 |
| 2026-11-30T19:38:48Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 8) | read | rows 1000 |
| 2026-11-30T19:38:53Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 9) | read | rows 1000 |
| 2026-11-30T19:38:59Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 10) | read | rows 1000 |
| 2026-11-30T19:39:04Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 11) | read | rows 1000 |
| 2026-11-30T19:39:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 12) | read | rows 1000 |
| 2026-11-30T19:39:14Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 13) | read | rows 1000 |
| 2026-11-30T19:39:20Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 14) | read | rows 1000 |
| 2026-11-30T19:39:25Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 15) | read | rows 1000 |
| 2026-11-30T19:39:31Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 16) | read | rows 1000 |
| 2026-11-30T19:39:36Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 17) | read | rows 1000 |
| 2026-11-30T19:39:42Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 18) | read | rows 1000 |
| 2026-11-30T19:39:47Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 19) | read | rows 1000 |
| 2026-11-30T19:39:53Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 20) | read | rows 1000 |
| 2026-11-30T19:39:58Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 21) | read | rows 1000 |
| 2026-11-30T19:40:03Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 22) | read | rows 1000 |
| 2026-11-30T19:40:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 23) | read | rows 1000 |
| 2026-11-30T19:40:14Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 24) | read | rows 1000 |
| 2026-11-30T19:40:19Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 25) | read | rows 1000 |
| 2026-11-30T19:40:23Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 26) | read | rows 1000 |
| 2026-11-30T19:40:28Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 27) | read | rows 1000 |
| 2026-11-30T19:40:34Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 28) | read | rows 1000 |
| 2026-11-30T19:40:38Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 29) | read | rows 1000 |
| 2026-11-30T19:40:44Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 30) | read | rows 1000 |
| 2026-11-30T19:40:49Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 31) | read | rows 1000 |
| 2026-11-30T19:40:54Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 32) | read | rows 1000 |
| 2026-11-30T19:40:59Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 33) | read | rows 1000 |
| 2026-11-30T19:41:05Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 34) | read | rows 1000 |
| 2026-11-30T19:41:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 35) | read | rows 1000 |
| 2026-11-30T19:41:15Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 36) | read | rows 1000 |
| 2026-11-30T19:41:20Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 37) | read | rows 1000 |
| 2026-11-30T19:41:25Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 38) | read | rows 1000 |
| 2026-11-30T19:41:30Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 39) | read | rows 1000 |
| 2026-11-30T19:41:34Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 40) | read | rows 1000 |
| 2026-11-30T19:41:39Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 41) | read | rows 1000 |
| 2026-11-30T19:41:44Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 42) | read | rows 1000 |
| 2026-11-30T19:41:48Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 43) | read | rows 1000 |
| 2026-11-30T19:41:54Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 44) | read | rows 1000 |
| 2026-11-30T19:41:59Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 45) | read | rows 1000 |
| 2026-11-30T19:42:04Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 46) | read | rows 1000 |
| 2026-11-30T19:42:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 47) | read | rows 1000 |
| 2026-11-30T19:42:13Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 48) | read | rows 1000 |
| 2026-11-30T19:42:18Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 49) | read | rows 1000 |
| 2026-11-30T19:42:24Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 50) | read | rows 1000 |
| 2026-11-30T19:42:29Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 51) | read | rows 1000 |
| 2026-11-30T19:42:33Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 52) | read | rows 1000 |
| 2026-11-30T19:42:38Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 53) | read | rows 1000 |
| 2026-11-30T19:42:43Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 54) | read | rows 1000 |
| 2026-11-30T19:42:48Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 55) | read | rows 1000 |
| 2026-11-30T19:42:53Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 56) | read | rows 1000 |
| 2026-11-30T19:42:58Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 57) | read | rows 1000 |
| 2026-11-30T19:43:08Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 58) | read | rows 1000 |
| 2026-11-30T19:43:15Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 59) | read | rows 1000 |
| 2026-11-30T19:43:22Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 60) | read | rows 1000 |
| 2026-11-30T19:43:27Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 61) | read | rows 1000 |
| 2026-11-30T19:43:33Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 62) | read | rows 1000 |
| 2026-11-30T19:43:39Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 63) | read | rows 1000 |
| 2026-11-30T19:49Z | note | the first export run was stopped by the session at the taught stop point (row count above the inventory's 25039); its log lines above stop at page 63 because the log was buffered, while the partial file held 117000 rows (at least 117 pages, all GET reads); partial file deleted, nothing kept | read | none | stopped |
| 2026-11-30T19:49:17Z | storage POST eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.v2.py (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 0b7402494bd5769a3d2fc0de30e546bd7af27571a849b10ce5afde6b249be39f | bytes 3709 | ok |
| 2026-11-30T19:55:05Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 1) | read | rows 1000 |
| 2026-11-30T19:55:16Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 2) | read | rows 1000 |
| 2026-11-30T19:55:25Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 3) | read | rows 1000 |
| 2026-11-30T19:55:34Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 4) | read | rows 1000 |
| 2026-11-30T19:55:42Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 5) | read | rows 1000 |
| 2026-11-30T19:55:50Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 6) | read | rows 1000 |
| 2026-11-30T19:55:58Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 7) | read | rows 1000 |
| 2026-11-30T19:56:05Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 8) | read | rows 1000 |
| 2026-11-30T19:56:12Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 9) | read | rows 1000 |
| 2026-11-30T19:56:20Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 10) | read | rows 1000 |
| 2026-11-30T19:56:28Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 11) | read | rows 1000 |
| 2026-11-30T19:56:36Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 12) | read | rows 1000 |
| 2026-11-30T19:56:43Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 13) | read | rows 1000 |
| 2026-11-30T19:56:51Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 14) | read | rows 1000 |
| 2026-11-30T19:56:59Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 15) | read | rows 1000 |
| 2026-11-30T19:57:07Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 16) | read | rows 1000 |
| 2026-11-30T19:57:15Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 17) | read | rows 1000 |
| 2026-11-30T19:57:23Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 18) | read | rows 1000 |
| 2026-11-30T19:57:31Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 19) | read | rows 1000 |
| 2026-11-30T19:57:39Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 20) | read | rows 1000 |
| 2026-11-30T19:57:47Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 21) | read | rows 1000 |
| 2026-11-30T19:57:54Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 22) | read | rows 1000 |
| 2026-11-30T19:58:01Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 23) | read | rows 1000 |
| 2026-11-30T19:58:09Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 24) | read | rows 1000 |
| 2026-11-30T19:58:20Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 25) | read | rows 1000 |
| 2026-11-30T19:58:22Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 26) | read | rows 39 |
| 2026-11-30T19:58:53Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1.jsonl (upload, no overwrite) | write | sha256 3ccec073e8cdffe25cfef23516ab53263af2890fb8eddfa7b009d9fd8c8d6ade | bytes 561603969 | refused 413 (object above the bucket limit); uploaded below as gzip parts |
| 2026-11-30T20:01:44Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/README.txt (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 31feb5dd5291092f39237ec48bb84dabe37bae58314d8aea7cc2ea0f3a3239c4 | bytes 168 | ok |
| 2026-11-30T20:01:44Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/SHA256SUMS (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 1ba84d80a34e08c922ef0a946ba869d4858dd9f58754357f45505fd8431c0c83 | bytes 460 | ok |
| 2026-11-30T20:01:48Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part00 (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 fb19b940a2b4ecc5861e4dcf678b875ac8b6cb4f7e855b47ad201d16368d75fc | bytes 45000000 | ok |
| 2026-11-30T20:01:52Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part01 (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 509d8ad29b92a5b0dcdfa00108f92c6ebef703850cd61053a21f7c681af67235 | bytes 45000000 | ok |
| 2026-11-30T20:01:57Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part02 (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 73924714639f32a737d491079dd2f03462698df6d8db5ad731d6b27513a0c4f3 | bytes 45000000 | ok |
| 2026-11-30T20:02:01Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part03 (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 981e1a676fadd1599d067ba3fa4178546046dfc4cd4252c72b86e1c39a05776d | bytes 45000000 | ok |
| 2026-11-30T20:02:02Z | storage POST eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part04 (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 ada322657f1bc351f112701698c2598659194a3fae167d6d144d4b4bb3812d63 | bytes 1805995 | ok |
| 2026-11-30T20:02:39Z | storage POST eval-artifacts/medical/phase-08.1/memory/scripts/h1_embed.py (upload, no overwrite) | write (private bucket, owner decision 2026-11-30 15:36Z) | sha256 21e31bde61906594f9fbbdccaa3645f836f0bd0f23a4fc90bea3fe1b6dacdb59 | bytes 7305 | ok |
