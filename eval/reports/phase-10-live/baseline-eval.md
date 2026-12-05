# Phase 10 legal baseline evaluation (plan 10-07)

Live record of plan 10-07 (SITE-09, SITE-10; rules G4-1 to G4-8, G5-10, V-11 to V-14). Counts, metrics, spend and readings only; no question, answer, quote or corpus text. Items, exported chunks, vectors, rankings and raw results stay under `eval/golden/private/legal/` (git-ignored), the session scratch directory and, at task 4, the private `eval-artifacts` bucket of the legal project.

## Task 1: registration check and export

Target check (2026-12-05T23:14Z, before the first call): the reference equals the legal reference of plan 10-01 (sha256 prefix `aa0159ea`) and is neither the production nor the medical reference. Passed.

gate commit: d0485a331d4d04a9dcf2210be5fd6f2a33db8390 (last commit of `10-GATES.md`, 2026-12-05T22:39:52Z, Amendment 1)
Registration proof (rule V-12): `phase10_checks.py pushed` ok at `c5aa33f4` on `origin/exec/10-07` (gates, configs and checks committed and on the remote branch); the price file is registered with this record (`pushed --registered eval/reports/phase-10-live/prices-10-07.md`). Each script of step OS-07-1 writes its own starting commit (`run-head.txt`) before its first call.
decision 12: approved (`phase10_checks.py decisions 12=approved`: ok). `stop-answers --plan 10-07`: ok.

golden version: v1 (frozen 2026-12-05T23:11Z, plan 10-06)
golden sha256: 2e4bffbb5fa3deab0daa4463e801d18db9aa9173e00161796a1ec4d6265467dd
dev file sha256: 88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8 (downloaded from `eval-artifacts/legal-golden/v1/dev/`; the download's SHA-256 equals the freeze record)
dev items loaded: 293 of 293
Only `split: dev` items are loaded: the loader raises on any other split; the TEST half was not downloaded or opened. No entry in `eval/decisions/test-split-ledger.jsonl` is needed (D-15).
DEV items: 233 answerable, 60 no-answer (15 per refusal kind). By type: rule_lookup 60, norm_reference 27, multi_unit 30, point_in_time 26, definition 30, decision 30, paraphrase 30. By tier (answerable): A 41, B 121, C 41, D 30.
gold quote not contained in a single exported chunk: 0 of 233 answerable items (each quote is found, whitespace and case folded, in one chunk of the named document version)

### Export

Read-only queries through the Management API (`/database/query` with `read_only: true`), 63 pages of at most 1,000 rows, plus 5 schema and count reads; no write to the database. Every call is one line in `operations.md` (purpose `10-07 export`).

exported chunks: 62797 (41,878 of the 677 current document versions, 20,919 of the 22 superseded versions of the Tier A-hist acts)
stored baseline vectors: 41878 (`text-embedding-3-small`, 1,536 dimensions; every current chunk has one, no superseded chunk has one, as D-58 removes them at publish)
documents in the document map: 699 (677 current, 22 superseded); every document joined to its manifest group by source key and version rank
chunk tokens (`cl100k_base`): 15,682,333 in all (current 11,377,045, superseded 4,305,288); 41,777 distinct chunk texts, 12,529,320 tokens
Columns exported: chunk id, document id, lineage, version, current flag, source key, document name, document and chunk validity dates, chunk index, section path, content, tenant key, chunk kind, chunking profile, stored vector. Files: `eval/golden/private/legal/exp2/chunks.jsonl`, `vectors-baseline.npy`, `document-map.jsonl` (keys `document_id`, `document_name`, `source_key`, `group_id`, plus lineage, version, current flag, tier, split and manifest dates), `token-counts.json`.

The index scored is the whole legal corpus as the site serves it (all splits' documents), as in production; only the questions are restricted to DEV. Candidate set per item: the current chunks; for `point_in_time` items the current and the superseded chunks (`version@1` scored).

### Egress (rule G5-10)

Register `eval/reports/phase-10-live/egress.md` rows E-01 to E-05 read verified (no `not verified`); README lines `decision 32 (i) E-01: yes` to `decision 32 (i) E-05: yes`.

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed
egress E-05: allowed

registered before run
