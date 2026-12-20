# Phase 3.3 live verification (plan 03.3-26)

Medical site database only (Supabase `fsgaeysipkukqoocgzbx`, Vercel `rag-med`, the site's eval organisation); the grant check also read the legal and finance databases. Never part of CI. Numbers, counts, function names, privileges, verdicts and versions only: no tenant text, pattern, attribute value, template, file name or key.

Status (2026-12-20): Tasks 1, 3 and 4 closed by evidence; Task 2 closed by a catalog check (no PostgREST probe, see below); step T open, carried by plan 08.1-11.

How the live steps were done: plan 08.1-10 (v6.0, medical site tuning) folded steps 3 and 4 of this checkpoint into its structure arm and ran them on the medical site with the owner's start words, under its own registered gates (`.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-10-SUMMARY.md`; record `eval/reports/phase-08.1-live/10-structure-data.md`). The number files here are copied from its `10-residue.json` and `10-import.json` (each row names its source). No new live write or spend was made for this record.

## Upstream (Task 1)

- Plan 03.3-25: SUMMARY present; `eval/reports/phase-03.3/comparison.json` passed true; `gates.json` passes except `no_other_slice_drop` (fixture, 1 of 11 items), carried into step T by orchestrator decision (b) of `handoffs/03.3-25-requirement-TPL-09.md`.
- Migration head before this plan: 1001-1009 were applied in trains 27, 30 and 31 of `.planning/LIVE-MIGRATION-LOG-2026-11-25.md`; the medical database's newest functions now come from 1062 (`rag_lexical_index_advice` present).

## Task 2: migrations 1001 to 1009 and grants

- Read-only catalog check, 2026-12-20, through the Management API on the medical, legal and finance databases: all 32 callable functions of 1002-1009 and all 5 Phase 3.3 tables exist on each; EXECUTE for anon 0 of 32, authenticated 0 of 32, service_role 32 of 32; table SELECT/INSERT for anon and authenticated 0 of 5, RLS on 5 of 5, service_role SELECT 5 of 5. `grants.json`: 333 rows, 0 unexpected.
- Not done: the second apply (a database write) and the PostgREST probe `scripts/rag/phase33-live-grants.mjs` (it needs the service-role key, which this session never uses). PostgREST refuses a call without EXECUTE or table privilege (42501), so the catalog result decides the same question.
- migrations verified: 1001-1009 present on the medical, legal and finance databases; 32 functions and 5 tables closed to anon and authenticated by catalog privilege, open to service_role; re-apply not repeated (write).

## Task 3: boilerplate residue (A1)

- Documents 6 (3 of each of two document kinds), Docling 2.107.1, docling-core not recorded; cleaner 1, `rules_version` 1, mode `detect`.
- Lines removed 0 in every document; true removals 0, false removals 0; repeated per-page lines counted 112, removed 0 (share 0.00 against the 0.80 floor); `boilerplate_pages_unavailable` 0.
- Counted by the executor session of 08.1-10 at the owner's request (2026-12-20), not by a person.
- residue recorded: not_trusted
- Hand-off: `.planning/phases/03.3-templated-collection-ingestion/handoffs/03.3-26-thresholds.md`. `config/rag/boilerplate-rules.json` unchanged.

## Task 4: one tenant import, A2 and A3

- Import (`import.json`): 1 rule set, 4 boilerplate rules, 7 definitions, 1,015 rows valid, 0 invalid; first pass 1,015 documents / 34,436 chunk rows; second pass changed 0 documents; 1,015 headers rendered. Cleaning ran as `rules` (residue not_trusted).
- A2 chunk copy trigger (`trigger-cost.json`): 29.971 ms per 1,000 rows (limit 50), 0.0025 of INSERT time (limit 0.10) on 5,000 rows; verdict holds.
- A3 id list (`id-list.json`): status 200 at 100, 500, 1,000 and 2,000 ids, 20 calls each; p95 780.6 ms at 2,000 against 538.1 ms at 100 (limit 2x = 1,076.2); verdict holds.
- import recorded: A2 holds, A3 holds

## Step T: TPL-09 header A/B on real items (D-26 must-check from 03.3-25)

- Open. 08.1-10 records `step T header comparison: read by plan 08.1-11 (V3 against V2)` and `step T near-miss items: not run: tool not on trunk`. The tool `python -m rag_eval.header_ab_check` reaches trunk with this branch. Plan 08.1-11 has no SUMMARY yet, so the header reading on real items is not recorded here.

## Fixture rehearsal of step T (executor, 2026-11-27)

`tpl09-fixture-rehearsal/` holds the tool run on the fixture: `eval/config/tpl09-header-ab-comparison.json` (tpl-recommended with `RAG_ATTRIBUTE_HEADER` true and false, ingest mode, fixture embedder), then `header_ab_check --population fixture`. It reproduces the 03.3-25 finding: cache_near_miss recall@5 0.8182 (header on) vs 0.9091 (off), threshold 0.8891, 1 of 11 items worse, verdict `reopen_d26`. This proves the tool and the run configs only; the decision rests on step T.
