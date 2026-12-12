# Phase 9 fixture runs (plan 09-31, Task 2)

Tree: `0e723ed5cc5a6a39a8ab7b7b5147ded89ab9a45e` (`exec/09-31-fix`, plan 09-36 Task 4; fresh run after the owner amendment `c77d0f3d`), run 2026-12-12 UTC, in process with the fixture fakes (no paid call, no hosted project). Run directories live in the ignored `eval/reports/phase-09/harness/`.

Command of every run (identical flags; plan 09-05 needed no extra tracer flag):

`npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --golden-manifest eval/fixtures/cap/golden.manifest.json --citations --no-gate --run-config eval/config/runs/cap-<configuration>.json --fixture-mode <mode> --out eval/reports/phase-09/harness/fx-<configuration>-<mode>`

| Run | Exit | Seconds | run_id | report.json sha256 | traces.jsonl sha256 |
|-----|------|---------|--------|--------------------|---------------------|
| fx-reference-prechunked | 0 | 53 | 6e3ab433-2341-4fc1-ba9a-edd8425bd32f | 355c2d725b334311d5f571a54511833880bea0a780c5d5a267566ae8fb5f02d6 | c2a46c8ecd7286932300af69898e43b2944273577baa184c1570596a8244f8dd |
| fx-all-on-prechunked | 0 | 62 | f9ba5c73-98d9-4875-8132-4ac3e7486532 | 757a3cd36faa7fbae9606ec3ad273db0ed8db0c253b55b1df67447add4af8f32 | 8e20293f9ee759b1b9353300c70dffa39a123e498d4fd51b1ee7cfa0e3fda5ba |
| fx-keys-prechunked | 0 | 60 | 67351aa1-6361-4974-8114-2ceecf7545e9 | 0ef427edeeeef0716d9154ce5b1966468f37028c7761042d982d38d8a7c15f85 | 8ac7c932e8268b4d6bc42c643ee93e3ab13e44b9a85d2ae75c2e14bd73382ea2 |
| fx-expansion-prechunked | 0 | 58 | 65831782-5953-4846-addf-2d5d5c7eaa62 | 9a2b07415c57a3ed1bd64d1244586d84cd2bb331314b56f6844b9f18f735e32c | 88e7b37441097bedc534458c83a34f5958e12766295f9bbc25b0dca6dcfd12b5 |
| fx-as-of-prechunked | 0 | 51 | b8ac7913-1114-45ae-a19f-67aefc4f28d8 | 2f258bc3d0ff08513ff460769e481c04f5076e1c49485ae2611bbcc9c09c96e2 | 774a701e9c639940aa11d487cb59cc3e16e7afa215528fc55ec2d44444b32573 |
| fx-validity-prechunked | 0 | 51 | 124b6402-f61a-44d2-9ce7-883827d515f0 | a7f47389f2fd7d5a9ca4d3d18016d776fb4e31f512910a9755b7f3f2c953426d | c9f2b7cff9337ac75c45441e583db3acbf36f6b6cea12307cf8014b838209665 |
| fx-layer-prechunked | 0 | 62 | fa11fd35-6acf-4740-b2c1-f95082f119d8 | 9c0778309231adf9927efc6daceed8cb2cefc5012af4f9afa0596a5c2c0cdacc | 99091e91380d7fd2e4ebea2e0b460afd7bb94795d0ebd582911fe575e0471847 |
| fx-proposal-prechunked | 0 | 63 | 8ff98d07-3d3e-4bbf-8ea3-aacf5a22a852 | 300b47a0550a6ffcebdcba0fe30a8df7cc8f95ceed66714e1bc8335af7e0cca8 | d78aa88f38baf066cb3a2a52edec3a14049abf5e15a3dde51dfffff9fba2b034 |
| fx-reference-ingest | 0 | 70 | 01e5fe5b-3f3d-4ab3-8022-a6b0a51b2daf | a784abd3b082f658319df0ade7de6d5262986c7335b876fdc9df3ed6cfe72e95 | 92e216bfd62a99518e53f3bd4a86311cd9f232f6607e4adace20b4e85b6cdb2e |
| fx-all-on-ingest | 0 | 81 | 6f1ed0b2-17c2-48a1-8519-ac95ab4d9171 | c5f6a6049892126ea1b5b8efd94751e8245b23a4db06e256965142de788d9e00 | 00762ac6f14e8169252e065671cf6c52c31f1a60481872c16f98187816d470f9 |
| fx-keys-ingest | 0 | 79 | de7e8672-9ef1-4a0c-8b35-4013061f5898 | 9620bcabab777222fbab22a27db4ec0bd5d972ef8ff823a1547f739dc02e27c6 | 857c7f7cd23a59fbad83a14233a38e2262a3a48dffa641a54622c97abc2329ac |
| fx-expansion-ingest | 0 | 82 | bad7b25d-7c4e-4d13-bada-ba49d36c2c51 | eb1bedc37c8f77610e13fc496fa45091e7cb5038849627dacfbd68b4b5b95eb1 | da613201dc42c3cc4a1b110a20188e3df8d37d750243e62dd0c514a7343724c4 |
| fx-as-of-ingest | 0 | 71 | f29e8272-3d01-4d54-a12f-212d5f074d9a | bf92150b9f763d96ca7cacf3ec5154082ac83ffc8df611183ca689d693300637 | d2961e33879f18e36622ce2583f9cafdca005ad5bcd4453084752502901b328b |
| fx-validity-ingest | 0 | 73 | 4a94ec38-fa2a-42a3-bad1-39c58cb40e5b | eec04ca49a4a44fec9409eec91e337fe483896b9ab5b78891fe4c54b1ae0d064 | 6ac3674a6923ff7c324ab0df03fb1cf348eda2e3362c145b00e8e6503e974d5d |
| fx-layer-ingest | 0 | 86 | a8368118-4da0-4641-b3eb-7c28bf650ec9 | 572ea8c9ef6639381f8ae3e2574c5c7bb72c20b9e210d6d1c65d0af0ddb9e0d3 | 424d9dbd8e0d0ed653f0c9fa95e94782fb9dbc2a4ac99e18ad34e52a20d05170 |
| fx-proposal-ingest | 0 | 83 | 4bd04aa3-e957-485a-879b-789bfed56d87 | 7e2046d58b0cc39ff5eba1a0b8482ad0472cfe534851a69aae34a80b30daac6a | c965391f06f71e6d771857663bd1bbd6987a69d3e83eaf3429e3ffa2791a1751 |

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

Gate evaluation: `uv run --directory eval python -m rag_eval.phase9_gate evaluate --spec eval/config/phase9-gates.json --reports eval/reports/phase-09/harness --out eval/reports/phase-09/fixture-gates` exit 0 (PASS, 10 gates); see `fixture-gates/gates.json`. The first run of plan 09-31 on `d18eb8fd` (records on `exec/09-31`) failed G9-B-3, G9-B-5 and G9-C-5; `09-31-DIAGNOSIS.md` gives the causes.
