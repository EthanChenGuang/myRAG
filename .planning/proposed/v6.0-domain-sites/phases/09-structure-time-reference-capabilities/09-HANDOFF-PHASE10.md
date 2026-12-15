# Phase 9 hand-off for the capability arms of Phase 10

Written by plan 09-32 (D-16) on `main` at `9f490e22`. Counts, names and hashes only: this note holds no corpus text, pattern, alias or key.

## What this note is

It is input for a later `/gsd-plan-phase 10` run that plans capability arms on the legal site. It changes no Phase 10 file and starts no step: no arm, no paid call and no write follows from it. The arms stay arm 7 of Phase 10, under rules G17-1 to G17-6 of `10-GATES.md`. Any new cap is registered in `10-GATES.md` and approved by the owner before those arms run (G17-6).

The fixture proof is `eval/reports/phase-09/proof.md`. When this note was written, that record ended with `plan 09-31 stopped: G9-MAIN-1`, and the second owner amendment of 2026-12-12 (`09-GATES.md`) was being re-run. Read the proof's last lines on the base before planning: an arm can rest only on a closed proof.

## Switches an arm sets

On every site today all of them are off (the defaults of `src/lib/env.ts`).

| Switch | Arm value | Needs |
|---|---|---|
| `RAG_REFERENCE_KEYS` | `true` | `RAG_PIPELINE=v2` |
| `RAG_REFERENCE_EXPANSION` | `on` | an effective `RAG_REFERENCE_KEYS` |
| `RAG_AS_OF_FILTER` | `true` | an effective `RAG_VERSION_SCOPE` (which needs `RAG_LEXICAL_SEARCH=true`) |
| `RAG_AS_OF_PROPOSE` | `true` | an effective `RAG_AS_OF_FILTER`, `RAG_QUERY_LAYER=true`, `RAG_QUERY_DATE_NORMALIZE=true` |
| `RAG_IMPORT_VALIDITY` | `true` | `RAG_INGEST_PIPELINE=unified` |
| `RAG_VERSION_SCOPE_DENSE` (plan 09-34) | `query_time` | an effective `RAG_VERSION_SCOPE`; embeds superseded rows per request with the serving profile, so an arm that sets it makes embedding calls and needs them inside its cap |

An unmet need logs one `[RAG Config]` warning and switches that feature off. The sixth switch is not one of the five switches the Phase 9 plans first registered. Plan 09-34 added it, and the owner amendment of 2026-12-12 turned it on in `cap-all-on`, `cap-layer` and `cap-proposal`.

Document-key prerequisite: the key of a document is the value of the attribute that the rule set names in `document_key_attribute`. That attribute's definition (type `code` or `text`) must exist before the rule set is saved, or the save is refused with `unknown_attribute`. Every version needs the value. Attribute values reach a document at ingest only while `RAG_DOC_ATTRIBUTES` is effective (it needs `RAG_INGEST_PIPELINE=unified`). Stored current versions get the values through `npm run rag:attributes -- --tenant <key> --import <file>`, then `npm run rag:reference-keys -- rebuild`.

## Migrations

| Number | File | Re-run rule | Legal pre-launch database |
|---|---|---|---|
| 1037 | `1037_reference_tenant_data.sql` | none (redefines nothing) | not applied yet (plan 09-33) |
| 1038 | `1038_reference_key_store.sql` | after re-running 0728, 0747 or 1021 (after 1021 when both run), and after 0933, 0981 or 0986 | not applied yet (plan 09-33) |
| 1039 | `1039_effective_dates_import_origin.sql` | after re-running 0807; the setter keeps `SET statement_timeout = '60s'` | not applied yet (plan 09-33) |
| 1040 | `1040_reference_read_functions.sql` | none; needs 1037 and 1038 | not applied yet (plan 09-33) |
| 1041 | `1041_as_of_valid_chunks.sql` | none | not applied yet (plan 09-33) |

All five are service role only, common files for both deployment modes, idempotent, and not folded into the setup files. `eval/reports/phase-09-live/live-verification.md` does not exist on the base, so the last column reads as above. Plan 09-34 has no migration.

## Commands

Every writing command runs its report first and stops there without `--apply` (exit 2).

| Command | Exit codes |
|---|---|
| `npm run rag:references -- import --tenant <key> --actor <uuid> --file <path> [--dry-run \| --apply]` | 0 done, 1 failed, 2 report only, 3 file refused, 64 usage |
| `npm run rag:references -- export --tenant <key> --actor <uuid> --out <path>` | 0 done, 1 failed, 64 usage |
| `npm run rag:reference-keys -- rebuild --tenant <key> [--dry-run \| --apply] [--all] [--batch-size <n>] [--resume-after <documentId>]` | 0 done, 1 failed, 2 report only, 64 usage, 130 interrupted (the resume cursor is printed) |
| `npm run rag:validity -- --tenant <key> --file <path> [--dry-run \| --apply]` | 0 done, 1 failed, 2 report only, 3 file refused, 64 usage |

Admin routes (404 while `RAG_REFERENCE_KEYS` is not effective): `/api/rag/admin/reference-rules` (with `POST .../test`) and `/api/rag/admin/reference-aliases`. Writes on the legal site go through the operator account (rule V-15 of `10-GATES.md`).

## Tenant file formats

| Private file of plan 10-10 | Count recorded there | Product contract it maps to |
|---|---|---|
| `phase9/unit-addresses.jsonl` | 677 | `TenantReferenceFile` (`rag-sidecar/src/rag_sidecar/contracts/references.py`): the rule set (`ReferenceRuleSet`, its `document_key_attribute` and patterns) and, through the attribute import, the document keys |
| `phase9/alias-seed.csv` | 677 rows | `ReferenceAlias` entries of `TenantReferenceFile`, imported with `rag:references -- import`; G17-4 completes them with the reviewer's abbreviation table |
| `phase9/validity-fields.csv` | 699 rows | the JSON Lines input of `rag:validity` (`source_key`, `version`, `effective_from`, `effective_to`, `version_label`; `src/lib/rag/ingest/versions/validity-import.ts`, checked by `ImportValidity` in `contracts/parse_eval.py`), at most 50,000 rows |

The hashes are in `eval/reports/phase-10-live/tenant-files.md`. A conversion from CSV to the contract formats is arm work and is planned with the arms.

## Metrics

`unit@10`, `version@1` and `ref_exact@1` are scratch metrics, defined in `eval-legal/phase-10/scripts/common.py` on branch `ops/orchestrator-briefs` (read at `624b7ceca`). `unit@10` asks for any asked unit in the top 10. `version@1` asks that the first result is the asked version of the first asked unit. `ref_exact@1` asks that the first result is an asked unit. The fixture reads `version@1` too, as a report-only reading (D-15, `eval/config/phase9-gates.json`).

## Readings of plan 09-25

As recorded in `eval/reports/phase-09-live/measurements.md` on the base:

- Capability A: `A: not confirmed by the measurement`. Lead-in variant L2: no difference shown.
- R9-B, as-of rows (n 26): `R4 minus R3: Recall@10 +0.250 [+0.154, +0.346] shown better; unit@10 +0.423 [+0.231, +0.615] shown better; MRR +0.621 [+0.480, +0.755] shown better`; version@1 24 of 26 in every row. Weight: 26 items, below the floor of 30, machine-read, a type with a high machine error rate.
- R9-C, reference leg (n 27): references resolved 15 of 27; `paired ref_exact@1 +0.111 [-0.037, +0.259]`, `Recall@10 +0.074 [+0.000, +0.185]`, no difference shown. Weight: 27 items, below the floor of 30, machine-read; report only, no gain promised (D-11).

## What holds the arms

- Phase 10's outcome line, as recorded on the base: `legal scorecard: not built (no real set, G14)` (`eval/reports/phase-10-live/real-set.md`). Under rule G16-12 a phase that ends without a scorecard has no verdict for an arm to improve. A scorecard attempt with capability arms is a new registration on real items that no arm has read (G17-5, D-47).
- Rule G17-6: new caps are registered in `10-GATES.md` and approved by the owner before those arms run. This note registers none.

## Rule G17-1

No arm. `RAG_UNIT_LOCATORS` does not exist, and the build of capability A (CAP-01 to CAP-03) waits for `A: confirmed`. The reading of plan 09-25 reads `A: not confirmed by the measurement`, so G17-1 has nothing to judge until a later reading confirms A.

## Limits

- D-58: superseded versions keep no stored vectors. With `RAG_VERSION_SCOPE_DENSE` off, a past version is reached by the lexical and deterministic legs only (`superseded_dense_unavailable`). With it at `query_time`, past rows are embedded per request within a deadline, and a late or failed scoring reads `degraded` (`version_dense_incomplete`).
- D-29: Weaviate and Qdrant serve neither reference keys nor as-of dates. Such a request is answered from pgvector and marked degraded (`backend_field_unsupported`).
- D-41: voice gets no reference leg, no expansion and no as-of date.
- D-12: keys are at section granularity until capability A is built.
- D-51: a superseded version without a document key has no unit keys. The attribute import (`rag_import_document_attributes`) reaches current versions only, so an as-of reference to such a version resolves nothing and changes nothing (D-40). The count on the legal pre-launch project is the line `W-33-2 superseded without document key` that plan 09-33 writes to `eval/reports/phase-09-live/live-verification.md`: not recorded yet (plan 09-33). Writing keys for superseded versions is a later decision.
