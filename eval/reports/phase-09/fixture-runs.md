# Phase 9 fixture runs (plan 09-31, Task 2)

Tree: `d18eb8fd463ce1707636472d3b65a88551af59ed`, run 2026-12-12 UTC, in process with the fixture fakes (no paid call, no hosted project). Run directories live in the ignored `eval/reports/phase-09/harness/`.

Command of every run (identical flags; plan 09-05 needed no extra tracer flag):

`npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --golden-manifest eval/fixtures/cap/golden.manifest.json --citations --no-gate --run-config eval/config/runs/cap-<configuration>.json --fixture-mode <mode> --out eval/reports/phase-09/harness/fx-<configuration>-<mode>`

| Run | Exit | Seconds | run_id | report.json sha256 | traces.jsonl sha256 |
|-----|------|---------|--------|--------------------|---------------------|
| fx-reference-prechunked | 0 | 51 | 745512ff-a72c-49c8-bcd9-d5028865821a | 239ca7d40539fb5096d33e221bd8d8808bf61219bee6e4e181562dd631a425d5 | 1afe2ec4a7e04eb3e4162b96be7aa77329bba7e5c113301e30ff222182f1895b |
| fx-all-on-prechunked | 0 | 62 | 6224e9eb-97ac-48f1-ac98-7c1700ab5971 | 995f31c7156cf3db95f87d6ca0a523cf2a5461e3b334bd716b14453b4ac329e7 | cb102d80a938826e82c35094717e2ed8b413edf8ee488133eb2f4a7f4546dd37 |
| fx-keys-prechunked | 0 | 56 | ecb6cfc5-1c50-4484-8e7b-acfcfd4b00ef | 846bbc56f60e0217031ada7f1b4a576d672dfd477aa2c38ab616c72969811a4b | 2f64fee2b2488a75b3776dc7d8e07792d1732c6299f1b7cccb893263e0dc2749 |
| fx-expansion-prechunked | 0 | 60 | 6bdf0e34-bab0-4507-a3ee-999971dc5ff6 | f5da6197100d81effcafaa7cd33b5c2c810112386248171be128384eb619e02c | cd958c16d9d2db32b223ff1f6db76a5ea4826758afcbd38019df04d5231b986f |
| fx-as-of-prechunked | 0 | 51 | 64e4715e-fc9e-40aa-815e-a5c7c418ecd3 | 93ae332da4e1595571c2a5a8423099d1731f8c303ce48e67f0e280fb9ed3c005 | a77517a388321211cbcecf6700728fe3ff6ee2431394018329de706cf253f8bf |
| fx-validity-prechunked | 0 | 50 | 7c93fa1b-3bf9-488f-b523-0428a49e04ae | 6c4de76507c448850a5271b91fb2da2cad380dcd31588bf557d5c68e86251312 | dec494e51f6189d2764b68f705900d593cf28ec57f6cfd9f005c73685a91385e |
| fx-layer-prechunked | 0 | 61 | d2bc93c5-1a8c-4dba-92d2-15ee59ee8e95 | 94d160b2391b36d4a94f9a741079ac314b2cb746547e24ba6002b4f1a9d8ba3b | aee58a6ec8a8e9188ebe86c4f47e98859e08bb4aa13d161619fd6acaaddfcd80 |
| fx-proposal-prechunked | 0 | 61 | f6da12cd-5ba2-4469-bca5-7bd721c93cec | 19048f4906f4483cf521d31a55096c8c0de2b3c3cd7969c1538d4eb331bca3fd | e2dbe7254c26c5192e51155beb87bf9baa6f08e3182c934faf285f18d68f7520 |
| fx-reference-ingest | 0 | 69 | 720591b9-bbe0-4099-8d1c-aa1016ba092b | be261ecd3d798e0002da89103cd25ceb58ec53fe41b396882ffd9ccd3be2c933 | 85e8475f73e484d0d892dcd63c8007a7a0382c664648da59807f266503b16c8b |
| fx-all-on-ingest | 0 | 78 | 13d5599f-cdf7-4171-ab4a-45defbda1792 | 700123b4af2db243fa051797644cec69c7c9bd6a9392c56832b70296bd55a3c5 | 8de8599bd166368bf3e703c36988baf17916a324454ec7f8d290ccd093295be0 |
| fx-keys-ingest | 0 | 76 | db3f9dfb-aad5-4ab8-88d3-7e0874f3cff7 | a4e06a8c6cef0410d5f2105039686a30b9c63aa28b96174a87c3de074198af3d | 054858bb0f57e68e8ded7c8542feb0e7e7d5995df54ce746a1a72fb60fb6113d |
| fx-expansion-ingest | 0 | 75 | 814053fe-efbc-49cc-827b-46c0b95a4c84 | c893fe532534ea08482547186654f37b419e51029778f038a2d29b00adf1fd12 | 406a3d48ae94359b3eb3cce35db9637e3a54c0a78f281a3919f1936cbaab788e |
| fx-as-of-ingest | 0 | 68 | f46d6bc5-0233-48b8-909f-f38aa10f3df9 | fafc30e3534473acabdbb8ed8f659a83acf4c06f54b11036e5217485dd0ce913 | b9bd1a0a45e5cee238c45421f0654bc828f6cdfb4c7c4c57911ac350def50a70 |
| fx-validity-ingest | 0 | 66 | d96edd98-56b9-4781-8257-f6d83e6e3a42 | fecfcaaebe957bac6440b1a9489cd19296801aea920f2a4ff2e639e84a890f21 | 4dbbfefc89bdae0d8711ef7e7eeefb778565be50a05cbdc8704fd0f381716953 |
| fx-layer-ingest | 0 | 77 | e881741e-094d-49a3-aecb-fc656a9200bd | 56663d334b57257dd241ae1fa72ed1307bbc994790aace042d10badee125c95d | 3765acb17519e16ee2a5898b4ab1228a82bebce055092c5e7165ab6793921a41 |
| fx-proposal-ingest | 0 | 79 | bb8047ce-bcb0-4b64-9db4-e11bd6214c9d | e63d83889f45d3f59d02f34f56bba0658bfd730dbacd455a00134a308678c392 | 6d1e3ae61e6d78ded18fd3b0d4f6c2c2267204df0a941e547d98bcc8e170388e |

Seeding counts (`cap-seeding.json`):

| Run | rule_sets | aliases | terminology_rows | document_key_values | validity_versions | key_rows_holds | key_rows_cites | key_units | key_units_missing | unkeyed_documents | as_of_stripped | rebuild_stale | rebuild_without_document_key | rebuild_written |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| fx-reference-prechunked | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 54 | 1 | 30 |  |  |  |
| fx-all-on-prechunked | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 |  |  |  |
| fx-keys-prechunked | 1 | 18 | 3 | 15 | 0 | 108 | 51 | 60 | 0 | 1 | 30 |  |  |  |
| fx-expansion-prechunked | 1 | 18 | 3 | 15 | 0 | 108 | 51 | 60 | 0 | 1 | 30 |  |  |  |
| fx-as-of-prechunked | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 54 | 1 | 0 |  |  |  |
| fx-validity-prechunked | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 54 | 1 | 30 |  |  |  |
| fx-layer-prechunked | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 |  |  |  |
| fx-proposal-prechunked | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 |  |  |  |
| fx-reference-ingest | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 54 | 1 | 30 | 0 | 0 | 0 |
| fx-all-on-ingest | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 | 0 | 0 | 0 |
| fx-keys-ingest | 1 | 18 | 3 | 15 | 0 | 108 | 51 | 60 | 0 | 1 | 30 | 0 | 0 | 0 |
| fx-expansion-ingest | 1 | 18 | 3 | 15 | 0 | 108 | 51 | 60 | 0 | 1 | 30 | 0 | 0 | 0 |
| fx-as-of-ingest | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 54 | 1 | 0 | 0 | 0 | 0 |
| fx-validity-ingest | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 54 | 1 | 30 | 0 | 0 | 0 |
| fx-layer-ingest | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 | 0 | 0 | 0 |
| fx-proposal-ingest | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 | 0 | 0 | 0 |

Gate evaluation: `uv run --directory eval python -m rag_eval.phase9_gate evaluate --spec eval/config/phase9-gates.json --reports eval/reports/phase-09/harness --out eval/reports/phase-09/fixture-gates` exit 1 (FAIL: G9-B-3, G9-B-5, G9-C-5); see `fixture-gates/gates.json`.
