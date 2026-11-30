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
