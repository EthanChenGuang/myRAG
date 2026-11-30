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
| 2026-11-30T21:07:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24440 | ok |
| 2026-11-30T21:07:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24831 | ok |
| 2026-11-30T21:07:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26851 | ok |
| 2026-11-30T21:07:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24240 | ok |
| 2026-11-30T21:07:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25214 | ok |
| 2026-11-30T21:07:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24532 | ok |
| 2026-11-30T21:07:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24765 | ok |
| 2026-11-30T21:07:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24500 | ok |
| 2026-11-30T21:07:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25515 | ok |
| 2026-11-30T21:07:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25820 | ok |
| 2026-11-30T21:07:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22170 | ok |
| 2026-11-30T21:07:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25068 | ok |
| 2026-11-30T21:07:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24612 | ok |
| 2026-11-30T21:07:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26433 | ok |
| 2026-11-30T21:07:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24925 | ok |
| 2026-11-30T21:07:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24782 | ok |
| 2026-11-30T21:07:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23180 | ok |
| 2026-11-30T21:07:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24967 | ok |
| 2026-11-30T21:07:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24469 | ok |
| 2026-11-30T21:07:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25937 | ok |
| 2026-11-30T21:07:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23962 | ok |
| 2026-11-30T21:07:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23699 | ok |
| 2026-11-30T21:07:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23917 | ok |
| 2026-11-30T21:07:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25660 | ok |
| 2026-11-30T21:07:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24148 | ok |
| 2026-11-30T21:07:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23903 | ok |
| 2026-11-30T21:07:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24561 | ok |
| 2026-11-30T21:07:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25257 | ok |
| 2026-11-30T21:07:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25030 | ok |
| 2026-11-30T21:07:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24218 | ok |
| 2026-11-30T21:07:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24922 | ok |
| 2026-11-30T21:07:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24309 | ok |
| 2026-11-30T21:07:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25441 | ok |
| 2026-11-30T21:07:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25459 | ok |
| 2026-11-30T21:07:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23760 | ok |
| 2026-11-30T21:07:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25740 | ok |
| 2026-11-30T21:07:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23890 | ok |
| 2026-11-30T21:07:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23974 | ok |
| 2026-11-30T21:07:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25499 | ok |
| 2026-11-30T21:07:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25397 | ok |
| 2026-11-30T21:07:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23672 | ok |
| 2026-11-30T21:07:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24170 | ok |
| 2026-11-30T21:07:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24578 | ok |
| 2026-11-30T21:07:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23432 | ok |
| 2026-11-30T21:07:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25248 | ok |
| 2026-11-30T21:07:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23867 | ok |
| 2026-11-30T21:07:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25587 | ok |
| 2026-11-30T21:07:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25361 | ok |
| 2026-11-30T21:07:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26918 | ok |
| 2026-11-30T21:07:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24157 | ok |
| 2026-11-30T21:07:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22119 | ok |
| 2026-11-30T21:07:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23271 | ok |
| 2026-11-30T21:07:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24387 | ok |
| 2026-11-30T21:07:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25152 | ok |
| 2026-11-30T21:07:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26434 | ok |
| 2026-11-30T21:07:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25745 | ok |
| 2026-11-30T21:07:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24576 | ok |
| 2026-11-30T21:07:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24319 | ok |
| 2026-11-30T21:07:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25354 | ok |
| 2026-11-30T21:07:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25574 | ok |
| 2026-11-30T21:07:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24033 | ok |
| 2026-11-30T21:07:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25216 | ok |
| 2026-11-30T21:07:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23281 | ok |
| 2026-11-30T21:07:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25008 | ok |
| 2026-11-30T21:07:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24705 | ok |
| 2026-11-30T21:07:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23065 | ok |
| 2026-11-30T21:07:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24105 | ok |
| 2026-11-30T21:07:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26471 | ok |
| 2026-11-30T21:07:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25646 | ok |
| 2026-11-30T21:07:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26614 | ok |
| 2026-11-30T21:07:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23477 | ok |
| 2026-11-30T21:07:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26143 | ok |
| 2026-11-30T21:07:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24038 | ok |
| 2026-11-30T21:07:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23679 | ok |
| 2026-11-30T21:07:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24291 | ok |
| 2026-11-30T21:07:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26255 | ok |
| 2026-11-30T21:07:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22693 | ok |
| 2026-11-30T21:08:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24021 | ok |
| 2026-11-30T21:08:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24018 | ok |
| 2026-11-30T21:08:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24439 | ok |
| 2026-11-30T21:08:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27135 | ok |
| 2026-11-30T21:08:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22491 | ok |
| 2026-11-30T21:08:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24712 | ok |
| 2026-11-30T21:08:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24278 | ok |
| 2026-11-30T21:08:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25891 | ok |
| 2026-11-30T21:08:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26457 | ok |
| 2026-11-30T21:08:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23502 | ok |
| 2026-11-30T21:08:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25231 | ok |
| 2026-11-30T21:08:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26328 | ok |
| 2026-11-30T21:08:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23293 | ok |
| 2026-11-30T21:08:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24150 | ok |
| 2026-11-30T21:08:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23714 | ok |
| 2026-11-30T21:08:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24118 | ok |
| 2026-11-30T21:08:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26427 | ok |
| 2026-11-30T21:08:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24291 | ok |
| 2026-11-30T21:08:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24971 | ok |
| 2026-11-30T21:08:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23569 | ok |
| 2026-11-30T21:08:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24539 | ok |
| 2026-11-30T21:08:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24197 | ok |
| 2026-11-30T21:08:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22925 | ok |
| 2026-11-30T21:08:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25234 | ok |
| 2026-11-30T21:08:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24912 | ok |
| 2026-11-30T21:08:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24808 | ok |
| 2026-11-30T21:08:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22296 | ok |
| 2026-11-30T21:08:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25131 | ok |
| 2026-11-30T21:08:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27542 | ok |
| 2026-11-30T21:08:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23956 | ok |
| 2026-11-30T21:08:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25726 | ok |
| 2026-11-30T21:08:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23557 | ok |
| 2026-11-30T21:08:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25090 | ok |
| 2026-11-30T21:08:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24624 | ok |
| 2026-11-30T21:08:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24492 | ok |
| 2026-11-30T21:08:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24617 | ok |
| 2026-11-30T21:08:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24798 | ok |
| 2026-11-30T21:08:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24652 | ok |
| 2026-11-30T21:08:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25811 | ok |
| 2026-11-30T21:08:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23749 | ok |
| 2026-11-30T21:08:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23801 | ok |
| 2026-11-30T21:08:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23805 | ok |
| 2026-11-30T21:08:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22721 | ok |
| 2026-11-30T21:08:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25131 | ok |
| 2026-11-30T21:08:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23614 | ok |
| 2026-11-30T21:08:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23540 | ok |
| 2026-11-30T21:08:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25863 | ok |
| 2026-11-30T21:08:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24446 | ok |
| 2026-11-30T21:08:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24607 | ok |
| 2026-11-30T21:08:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24354 | ok |
| 2026-11-30T21:08:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22409 | ok |
| 2026-11-30T21:08:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25197 | ok |
| 2026-11-30T21:08:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25020 | ok |
| 2026-11-30T21:08:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24035 | ok |
| 2026-11-30T21:08:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23652 | ok |
| 2026-11-30T21:08:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23671 | ok |
| 2026-11-30T21:08:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24965 | ok |
| 2026-11-30T21:08:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27573 | ok |
| 2026-11-30T21:08:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25070 | ok |
| 2026-11-30T21:08:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24574 | ok |
| 2026-11-30T21:08:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26432 | ok |
| 2026-11-30T21:08:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24158 | ok |
| 2026-11-30T21:08:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24933 | ok |
| 2026-11-30T21:08:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25162 | ok |
| 2026-11-30T21:08:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25186 | ok |
| 2026-11-30T21:08:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23733 | ok |
| 2026-11-30T21:08:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23494 | ok |
| 2026-11-30T21:08:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27540 | ok |
| 2026-11-30T21:08:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24066 | ok |
| 2026-11-30T21:08:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25226 | ok |
| 2026-11-30T21:08:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26193 | ok |
| 2026-11-30T21:08:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23769 | ok |
| 2026-11-30T21:08:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24458 | ok |
| 2026-11-30T21:08:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22070 | ok |
| 2026-11-30T21:08:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24740 | ok |
| 2026-11-30T21:08:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24719 | ok |
| 2026-11-30T21:08:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26568 | ok |
| 2026-11-30T21:08:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25915 | ok |
| 2026-11-30T21:08:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25803 | ok |
| 2026-11-30T21:08:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26307 | ok |
| 2026-11-30T21:08:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25099 | ok |
| 2026-11-30T21:08:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25546 | ok |
| 2026-11-30T21:08:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25226 | ok |
| 2026-11-30T21:08:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22605 | ok |
| 2026-11-30T21:08:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25271 | ok |
| 2026-11-30T21:08:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24076 | ok |
| 2026-11-30T21:08:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24511 | ok |
| 2026-11-30T21:08:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23069 | ok |
| 2026-11-30T21:08:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25029 | ok |
| 2026-11-30T21:08:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24531 | ok |
| 2026-11-30T21:08:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24703 | ok |
| 2026-11-30T21:08:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24570 | ok |
| 2026-11-30T21:08:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22370 | ok |
| 2026-11-30T21:08:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23820 | ok |
| 2026-11-30T21:08:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25024 | ok |
| 2026-11-30T21:08:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25160 | ok |
| 2026-11-30T21:08:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25463 | ok |
| 2026-11-30T21:08:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25072 | ok |
| 2026-11-30T21:08:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22911 | ok |
| 2026-11-30T21:08:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24159 | ok |
| 2026-11-30T21:08:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23956 | ok |
| 2026-11-30T21:08:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24554 | ok |
| 2026-11-30T21:08:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24582 | ok |
| 2026-11-30T21:08:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25055 | ok |
| 2026-11-30T21:08:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24420 | ok |
| 2026-11-30T21:08:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22752 | ok |
| 2026-11-30T21:08:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21915 | ok |
| 2026-11-30T21:08:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24525 | ok |
| 2026-11-30T21:08:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25067 | ok |
| 2026-11-30T21:08:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24663 | ok |
| 2026-11-30T21:08:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25063 | ok |
| 2026-11-30T21:08:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24715 | ok |
| 2026-11-30T21:08:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25003 | ok |
| 2026-11-30T21:08:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24606 | ok |
| 2026-11-30T21:08:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25123 | ok |
| 2026-11-30T21:08:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23064 | ok |
| 2026-11-30T21:08:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23217 | ok |
| 2026-11-30T21:08:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23632 | ok |
| 2026-11-30T21:08:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21662 | ok |
| 2026-11-30T21:08:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26161 | ok |
| 2026-11-30T21:08:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25281 | ok |
| 2026-11-30T21:08:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23672 | ok |
| 2026-11-30T21:08:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25193 | ok |
| 2026-11-30T21:08:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24403 | ok |
| 2026-11-30T21:08:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23550 | ok |
| 2026-11-30T21:08:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26143 | ok |
| 2026-11-30T21:08:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25192 | ok |
| 2026-11-30T21:08:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21556 | ok |
| 2026-11-30T21:08:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24889 | ok |
| 2026-11-30T21:08:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24499 | ok |
| 2026-11-30T21:08:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24040 | ok |
| 2026-11-30T21:08:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24504 | ok |
| 2026-11-30T21:08:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26634 | ok |
| 2026-11-30T21:08:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24621 | ok |
| 2026-11-30T21:08:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24391 | ok |
| 2026-11-30T21:08:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24319 | ok |
| 2026-11-30T21:08:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25943 | ok |
| 2026-11-30T21:08:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23153 | ok |
| 2026-11-30T21:08:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23061 | ok |
| 2026-11-30T21:09:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24464 | ok |
| 2026-11-30T21:09:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23700 | ok |
| 2026-11-30T21:09:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23314 | ok |
| 2026-11-30T21:09:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24949 | ok |
| 2026-11-30T21:09:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23346 | ok |
| 2026-11-30T21:09:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25929 | ok |
| 2026-11-30T21:09:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23684 | ok |
| 2026-11-30T21:09:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24424 | ok |
| 2026-11-30T21:09:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24348 | ok |
| 2026-11-30T21:09:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24225 | ok |
| 2026-11-30T21:09:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24208 | ok |
| 2026-11-30T21:09:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22782 | ok |
| 2026-11-30T21:09:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24504 | ok |
| 2026-11-30T21:09:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24651 | ok |
| 2026-11-30T21:09:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25401 | ok |
| 2026-11-30T21:09:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25588 | ok |
| 2026-11-30T21:09:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23715 | ok |
| 2026-11-30T21:09:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24754 | ok |
| 2026-11-30T21:09:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24770 | ok |
| 2026-11-30T21:09:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25338 | ok |
| 2026-11-30T21:09:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23408 | ok |
| 2026-11-30T21:09:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25976 | ok |
| 2026-11-30T21:09:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24659 | ok |
| 2026-11-30T21:09:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24748 | ok |
| 2026-11-30T21:09:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23725 | ok |
| 2026-11-30T21:09:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24646 | ok |
| 2026-11-30T21:09:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23926 | ok |
| 2026-11-30T21:09:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24516 | ok |
| 2026-11-30T21:09:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24325 | ok |
| 2026-11-30T21:09:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24032 | ok |
| 2026-11-30T21:09:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24463 | ok |
| 2026-11-30T21:09:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24054 | ok |
| 2026-11-30T21:09:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23112 | ok |
| 2026-11-30T21:09:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23332 | ok |
| 2026-11-30T21:09:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24684 | ok |
| 2026-11-30T21:09:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21889 | ok |
| 2026-11-30T21:09:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24968 | ok |
| 2026-11-30T21:09:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24062 | ok |
| 2026-11-30T21:09:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25942 | ok |
| 2026-11-30T21:09:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23460 | ok |
| 2026-11-30T21:09:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24726 | ok |
| 2026-11-30T21:09:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23483 | ok |
| 2026-11-30T21:09:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24054 | ok |
| 2026-11-30T21:09:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23952 | ok |
| 2026-11-30T21:09:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24181 | ok |
| 2026-11-30T21:09:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23996 | ok |
| 2026-11-30T21:09:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25832 | ok |
| 2026-11-30T21:09:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27444 | ok |
| 2026-11-30T21:09:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23814 | ok |
| 2026-11-30T21:09:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24374 | ok |
| 2026-11-30T21:09:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24788 | ok |
| 2026-11-30T21:09:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24947 | ok |
| 2026-11-30T21:09:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25013 | ok |
| 2026-11-30T21:09:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22719 | ok |
| 2026-11-30T21:09:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23766 | ok |
| 2026-11-30T21:09:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23288 | ok |
| 2026-11-30T21:09:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24251 | ok |
| 2026-11-30T21:09:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25556 | ok |
| 2026-11-30T21:09:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24612 | ok |
| 2026-11-30T21:09:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24429 | ok |
| 2026-11-30T21:09:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23576 | ok |
| 2026-11-30T21:09:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24730 | ok |
| 2026-11-30T21:09:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24471 | ok |
| 2026-11-30T21:09:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24226 | ok |
| 2026-11-30T21:09:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24295 | ok |
| 2026-11-30T21:09:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23651 | ok |
| 2026-11-30T21:09:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25194 | ok |
| 2026-11-30T21:09:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25634 | ok |
| 2026-11-30T21:09:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23927 | ok |
| 2026-11-30T21:09:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26780 | ok |
| 2026-11-30T21:09:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24979 | ok |
| 2026-11-30T21:09:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26124 | ok |
| 2026-11-30T21:09:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22745 | ok |
| 2026-11-30T21:09:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26182 | ok |
| 2026-11-30T21:09:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22942 | ok |
| 2026-11-30T21:09:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24254 | ok |
| 2026-11-30T21:09:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23709 | ok |
| 2026-11-30T21:09:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23233 | ok |
| 2026-11-30T21:09:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26807 | ok |
| 2026-11-30T21:09:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25782 | ok |
| 2026-11-30T21:09:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23600 | ok |
| 2026-11-30T21:09:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26436 | ok |
| 2026-11-30T21:09:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25835 | ok |
| 2026-11-30T21:09:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24742 | ok |
| 2026-11-30T21:09:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25184 | ok |
| 2026-11-30T21:09:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26403 | ok |
| 2026-11-30T21:09:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24513 | ok |
| 2026-11-30T21:09:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23888 | ok |
| 2026-11-30T21:09:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25632 | ok |
| 2026-11-30T21:09:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24693 | ok |
| 2026-11-30T21:09:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25700 | ok |
| 2026-11-30T21:09:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25086 | ok |
| 2026-11-30T21:09:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25004 | ok |
| 2026-11-30T21:09:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24179 | ok |
| 2026-11-30T21:09:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23490 | ok |
| 2026-11-30T21:09:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24898 | ok |
| 2026-11-30T21:09:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24608 | ok |
| 2026-11-30T21:09:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24172 | ok |
| 2026-11-30T21:09:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25410 | ok |
| 2026-11-30T21:09:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23578 | ok |
| 2026-11-30T21:09:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25167 | ok |
| 2026-11-30T21:09:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24265 | ok |
| 2026-11-30T21:09:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25115 | ok |
| 2026-11-30T21:09:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25293 | ok |
| 2026-11-30T21:09:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24410 | ok |
| 2026-11-30T21:09:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25491 | ok |
| 2026-11-30T21:09:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25708 | ok |
| 2026-11-30T21:09:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24363 | ok |
| 2026-11-30T21:09:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24390 | ok |
| 2026-11-30T21:09:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25087 | ok |
| 2026-11-30T21:09:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22889 | ok |
| 2026-11-30T21:09:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25823 | ok |
| 2026-11-30T21:09:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25134 | ok |
| 2026-11-30T21:09:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23619 | ok |
| 2026-11-30T21:09:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 15 texts, rows e1) | model call | tokens 5657 | ok |
| 2026-11-30T21:09:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 3084 | ok |
| 2026-11-30T21:09:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 3478 | ok |
| 2026-11-30T21:09:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 3445 | ok |
| 2026-11-30T21:09:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 2946 | ok |
| 2026-11-30T21:09:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 10 texts, rows e5) | model call | tokens 596 | ok |
| 2026-11-30T21:09:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25655 | ok |
| 2026-11-30T21:09:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24729 | ok |
| 2026-11-30T21:09:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24791 | ok |
