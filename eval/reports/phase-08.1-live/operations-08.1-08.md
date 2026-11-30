# Plan 08.1-08 operations log

One line per call. Reads only. Counts, paths and hashes; no text, no secret.

target ref8: e9539992

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-11-30T16:34:42Z | GET | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-11-30T16:34:43Z | GET | eval-artifacts/medical/phase-08.1/select-documents.v1.txt | bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb | 200 |
| 2026-11-30T16:34:44Z | GET | eval-artifacts/medical/phase-08.1/selection-clean-ids.v1.txt | 49205365806536f5d9a79171303ddc8a01ec0eed6e39d3fb9c32f9c260ddbb46 | 200 |
| 2026-11-30T16:34:45Z | GET | eval-artifacts/medical/phase-08.1/train-documents.v1.txt | 11c327557e6dfbfe2d4ecfe9175dc4a9adaca9edf632996c5d2863825977096e | 200 |
| 2026-11-30T16:34:45Z | GET | eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | 200 |
| 2026-11-30T16:34:46Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-11-30T16:35:18Z | GET rest/v1/documents select=id,filename,status,is_current org=eval offset=0 | read | rows 827 | (not kept in git) | ok |
| 2026-11-30T16:38:38Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.py | 3427f617e6780b25b0d02a28e8c74f974fb17e011bd67ff6f6a7107ffe6d3a9e | 200 |
| 2026-11-30T16:40:40Z | POST | eval-artifacts/medical/phase-08.1/golden/convert-golden-v1.py | 7a75f3a641d89922ae847d9775c2f20147ef1ad05db7d675b02e21848cbc02dc | 200 |
| 2026-11-30T16:40:40Z | POST | eval-artifacts/medical/phase-08.1/golden/documents-eval-tenant.json | d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490 | 200 |
| 2026-11-30T16:40:41Z | POST | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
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
| 2026-11-30T19:49:17Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.v2.py | 0b7402494bd5769a3d2fc0de30e546bd7af27571a849b10ce5afde6b249be39f | 200 |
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
| 2026-11-30T19:58:53Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1.jsonl | 3ccec073e8cdffe25cfef23516ab53263af2890fb8eddfa7b009d9fd8c8d6ade | 400 |
| 2026-11-30T20:01:44Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/README.txt | 31feb5dd5291092f39237ec48bb84dabe37bae58314d8aea7cc2ea0f3a3239c4 | 200 |
| 2026-11-30T20:01:44Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/SHA256SUMS | 1ba84d80a34e08c922ef0a946ba869d4858dd9f58754357f45505fd8431c0c83 | 200 |
| 2026-11-30T20:01:48Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part00 | fb19b940a2b4ecc5861e4dcf678b875ac8b6cb4f7e855b47ad201d16368d75fc | 200 |
| 2026-11-30T20:01:52Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part01 | 509d8ad29b92a5b0dcdfa00108f92c6ebef703850cd61053a21f7c681af67235 | 200 |
| 2026-11-30T20:01:57Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part02 | 73924714639f32a737d491079dd2f03462698df6d8db5ad731d6b27513a0c4f3 | 200 |
| 2026-11-30T20:02:01Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part03 | 981e1a676fadd1599d067ba3fa4178546046dfc4cd4252c72b86e1c39a05776d | 200 |
| 2026-11-30T20:02:02Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part04 | ada322657f1bc351f112701698c2598659194a3fae167d6d144d4b4bb3812d63 | 200 |
| 2026-11-30T20:02:39Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/h1_embed.py | 21e31bde61906594f9fbbdccaa3645f836f0bd0f23a4fc90bea3fe1b6dacdb59 | 200 |
| 2026-11-30T21:06:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 1805 | ok |
| 2026-11-30T21:06:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 2186 | ok |
| 2026-11-30T21:07:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 2132 | ok |
| 2026-11-30T21:07:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 1650 | ok |
| 2026-11-30T21:07:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 10 texts, rows e4+e3) | model call | tokens 391 | ok |
| 2026-11-30T21:07:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 1746 | ok |
| 2026-11-30T21:07:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 2144 | ok |
| 2026-11-30T21:07:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 2106 | ok |
| 2026-11-30T21:07:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 1611 | ok |
| 2026-11-30T21:07:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 10 texts, rows e1) | model call | tokens 386 | ok |
| 2026-11-30T21:07:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25527 | ok |
| 2026-11-30T21:07:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24603 | ok |
| 2026-11-30T21:07:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24657 | ok |
| 2026-11-30T21:07:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25340 | ok |
| 2026-11-30T21:07:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27572 | ok |
| 2026-11-30T21:07:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24433 | ok |
| 2026-11-30T21:07:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23996 | ok |
| 2026-11-30T21:07:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24082 | ok |
| 2026-11-30T21:07:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26083 | ok |
| 2026-11-30T21:07:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23990 | ok |
| 2026-11-30T21:07:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23635 | ok |
| 2026-11-30T21:07:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23461 | ok |
| 2026-11-30T21:07:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24459 | ok |
| 2026-11-30T21:07:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25069 | ok |
| 2026-11-30T21:07:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25939 | ok |
| 2026-11-30T21:07:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24971 | ok |
| 2026-11-30T21:07:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24303 | ok |
| 2026-11-30T21:07:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23491 | ok |
| 2026-11-30T21:07:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25315 | ok |
| 2026-11-30T21:07:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25640 | ok |
| 2026-11-30T21:07:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24583 | ok |
| 2026-11-30T21:07:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23135 | ok |
| 2026-11-30T21:07:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24227 | ok |
| 2026-11-30T21:07:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22936 | ok |
| 2026-11-30T21:07:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26062 | ok |
| 2026-11-30T21:07:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25584 | ok |
| 2026-11-30T21:07:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22887 | ok |
| 2026-11-30T21:07:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24366 | ok |
| 2026-11-30T21:07:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23278 | ok |
| 2026-11-30T21:07:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25878 | ok |
| 2026-11-30T21:07:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22979 | ok |
| 2026-11-30T21:07:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24827 | ok |
| 2026-11-30T21:07:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22905 | ok |
| 2026-11-30T21:07:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24122 | ok |
| 2026-11-30T21:07:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26313 | ok |
| 2026-11-30T21:07:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27426 | ok |
| 2026-11-30T21:07:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24330 | ok |
| 2026-11-30T21:07:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24747 | ok |
| 2026-11-30T21:07:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24581 | ok |
| 2026-11-30T21:07:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22998 | ok |
| 2026-11-30T21:07:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24290 | ok |
| 2026-11-30T21:07:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25659 | ok |
| 2026-11-30T21:07:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23091 | ok |
| 2026-11-30T21:07:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25548 | ok |
| 2026-11-30T21:07:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25439 | ok |
| 2026-11-30T21:07:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23231 | ok |
| 2026-11-30T21:07:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25522 | ok |
| 2026-11-30T21:07:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25375 | ok |
| 2026-11-30T21:07:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26258 | ok |
| 2026-11-30T21:07:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25321 | ok |
| 2026-11-30T21:07:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23150 | ok |
| 2026-11-30T21:07:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25822 | ok |
| 2026-11-30T21:07:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23695 | ok |
| 2026-11-30T21:07:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25246 | ok |
| 2026-11-30T21:07:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25181 | ok |
| 2026-11-30T21:07:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25820 | ok |
| 2026-11-30T21:07:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25791 | ok |
| 2026-11-30T21:07:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26380 | ok |
| 2026-11-30T21:07:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23907 | ok |
| 2026-11-30T21:07:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25745 | ok |
| 2026-11-30T21:07:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21083 | ok |
