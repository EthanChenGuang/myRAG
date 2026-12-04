# Phase 10 (Legal): tenant-file record (plan 10-10)

No corpus text, key value, title, heading wording, pattern text or attribute value is in this file: counts and SHA-256 only. The tenant files live under `eval/golden/private/legal/tenant/` (git-ignored) and in the private bucket `eval-artifacts` of the legal project. Nothing in this plan was saved to any organisation.

Corpus: `legal-corpus/2026-12-04/` from the private bucket, both checksum levels OK (md/ 699 files, manifest 699 rows, 677 distinct `source_key`).

## Task 1: attribute schema and attribute import file

Registration proof (rule V-12): `phase10_checks.py pushed` ok, 2026-12-04, gates commit `b4d3d73c`.
registered before run

Built by `tenant_files.py attributes` (script on `ops/orchestrator-briefs` under `eval-legal/`) from the side files `meta/<group>.json` of plan 10-02, every document (a key is the identifier of a public act, not a fitted value). Definitions: the 11 of TERMINOLOGY.md 6.3 (four `code` keys with `in_identifier_index`; `act_type`, `act_year`, `issuer`, `source` filterable; `act_type`, `act_date`, `short_title` in the header). Values cut to 200 characters. Validated with `AttributeDefinition` and `AttributeImportRow` of `rag-sidecar/src/rag_sidecar/contracts/templated.py` (check helper `attributes`).

| File | Rows | SHA-256 |
|---|---|---|
| `attribute-schema.json` | 11 | `9a0f0e15cdb5318d0cfe02394a06c3270f64bf3cd94c96b81d1ecddea6ea8bf8` |
| `attributes.jsonl` | 677 | `020b900a1b0139f49f386bd557c64b84c7f6987f34babf18c47a8a1f467d1424` |

attribute definitions: 11
attribute rows: 677 of 677 source keys
attribute rows invalid: 0
