---
phase: 09-structure-time-reference-capabilities
plan: 26
status: complete
requirements: [CAP-10]
branch: exec/09-26
base: 942065c7 (exec/09-02 on plan/phase-09 8609f6dc) + merge of exec/09-03 e668b32f (34448a6ad)
---

# 09-26 SUMMARY: gate registration files and the gate module of CAP-10

Executed on Opus (Fable at limit, per the owner's model rule). No fixture or comparison run of the proof (plan 09-31 runs them), no migration, SQL, hosted project, paid call, deploy or PR. Only the files of `files_modified` changed (`git diff --name-only 34448a6ad..HEAD`).

## Commits (RED before GREEN per task)

| Task | RED | GREEN |
|------|-----|-------|
| 1 run configurations, main-set comparison spec, module frame | ea459ac85 | 7442828cb |
| 2 fixture gates file, G9-B and G9-C evaluators | f809c716d | ee7945da7 |
| 3 G9-X-1, main trace gate, report-only rows, latency budgets | 67d53f855 | bea1fbbb8 |
| fix: G9-C-5 refusal equality on every item, as registered | - | fd5d81b2d |

Every RED run failed on assertions (`Path.is_file()` of the missing files, `check` exit codes, missing gate outcomes and report-only rows, missing budget keys), never on an import error.

## Gates file

- `eval/config/phase9-gates.json`, last commit **bea1fbbb8**, sha256 **bd58851e71dec2d05459a6a712f646023d4ffe2ecabc7108af9368c5210c647d**. Committed in two commits of this plan (ee7945da7 with the G9-B/G9-C entries, bea1fbbb8 adding G9-X-1, G9-MAIN-1-trace and the report-only block, as Task 3 prescribes), both before any fixture run existed. Not edited after that.
- Numbers (copied from 09-GATES.md N9, asserted against literals in the pytest and in `check`): `rank_floor_share 0.95`, `first_place_share 0.95`, `structural_max 0`, `expansion_token_budget 800`, `k 10`; composition `feature:point_in_time 21`, `feature:reference_lookup 30`, `feature:reference_unresolved 12`, `feature:reference_expansion 15`, `feature:as_of_proposal 12`; "at least 95%" counted in whole items, rounded up.
- Sixteen fixture runs `fx-<configuration>-<mode>` (eight configurations x `prechunked`/`ingest`), each with its `eval/config/runs/cap-*.json` and harness flag `--citations`.
- Gates: `composition`, `G9-B-3`, `G9-B-5`, `G9-C-1` to `G9-C-5`, `G9-X-1`, `G9-MAIN-1-trace`; report-only block `version_at_1`, `R9-LAT`, `R9-CTL`, `G9-MAIN-2` (never changes the exit code; a test sets every reading to an extreme value and the exit code stays 0).

## Run configurations

`cap-reference`, `cap-all-on`, `cap-keys`, `cap-expansion`, `cap-as-of`, `cap-validity`, `cap-layer`, `cap-proposal`. `cap-reference` env: `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_VERSION_SCOPE=true`, `RAG_RERANKER=none`, `RAG_QUERY_LAYER=false` and the five phase switches at their defaults; each other configuration differs from its registered parent by exactly the registered switches (pytest computes the diff). No reranker, key, base URL, language or ingest-pipeline variable is set. All eight load through `loadRunConfig` (`ok run-configs 8`).

## Comparison spec

`eval/config/phase9-comparison.json` (schema 2, phase `09`): `main-all-off-{prechunked,ingest}` (no base; `gate`, `paired_all_zero`), then per mode `main-cap-reference-*` (report only), `main-cap-all-on-*` (`baseline_run` the reference of the same mode; `gate`, `retrieval_unchanged`, `refusals_unchanged` naming it), `main-cap-layer-*` and `main-cap-proposal-*` (report only). Negative tests: an all-on run naming the other mode's reference is refused (both `baseline_run` and `refusals_unchanged`).

## Latency budgets (R9-LAT, D-41)

Added to `profiles.chat.stages` and `profiles.embed.stages`: `reference_resolve 60`, `reference_lookup 60`, `reference_expand 100`; voice unchanged; no existing line changed (`git diff | grep -c '^-  '` = 0). Dict added to `eval/tests/test_latency_report.py`:

```python
REFERENCE_CHAT_STAGES = {"reference_resolve": 60, "reference_lookup": 60, "reference_expand": 100}
```

spread into the chat and embed exact-set assertions only.

## Names read from other plans

| Name | Source | State on the base |
|------|--------|-------------------|
| `RagTrace.reference` with `resolve.matched/resolved/unresolved`, `leg.chunk_ids`, `expansion.appended_tokens` | 09-03 | present as named |
| `RetrievalFilters.as_of` | 09-03 | present |
| candidate `legs["ref:0"] == 1` (first chunk of list `ref:0`) | 09-15 | not on base; read as the plan names it |
| `as_of_proposed` | 09-24 | not on base; module constant `AS_OF_PROPOSED` |
| `cap-seeding.json`, key `as_of_stripped` | 09-29 | not on base; missing file reads `not measured` |
| marker `[Referenced context, cited by ` | 09-16 decision 1 | not on base; module constant `REFERENCED_MARKER` |
| manifest keys `units` (`id`, `document`, `quotes`), `citations` (`from`, `to`), `reference_cases` (`id`, `kind`, `unit`, `as_of`); tags `feature:*`, `ref_case:<id>` | 09-27, 09-28 | not on base; read through a lenient Pydantic view (extra keys ignored) |

## Decisions under standing authority (owner may overturn)

1. Rank floors (G9-B-3, G9-B-5, G9-C-2, G9-C-5) are computed from the trace's candidate list, per 09-GATES.md "Fixture metrics: ... over the candidates of the run report", not from `ItemResult.first_hit_rank` (which ranks kept chunks).
2. "A kept chunk holding another version's quote" counts any kept chunk whose text holds another quote of the item's unit, without a document-name match; 09-27 makes every quote unique to its version file, so this is the stricter of the two readings.
3. G9-C-1 needs a reference block on every `ref_case` item of the keys run; a missing block is `missing_data`.
4. G9-C-5 "appended part": the marker occurs in the on context and not in the off context; the cited unit's quote is any quote of a manifest citation target of the item's first gold unit.
5. Every gate carries `requirements: ["CAP-10"]`; the composition check is its own gate with id `composition`.

## Gates run

- `uv run --directory eval pytest -q tests/test_phase9_gate.py tests/test_latency_report.py tests/test_committed_contract_files.py` — 145 passed (60 in test_phase9_gate.py after the final fix)
- `uv run --directory eval python -m rag_eval.phase9_gate check --spec eval/config/phase9-gates.json` — exit 0 (10 gates, 16 fixture runs)
- `uv run ruff check` on the two new Python files — clean
- `node --import tsx ... loadRunConfig(...)` — `ok run-configs 8`
- `npx vitest run tests/eval-phase9-run-configs.test.ts tests/rag/config.test.ts tests/rag/query-additions-config.test.ts` — 261 passed
- `npx next typegen && npx tsc --noEmit -p tsconfig.json` — 0 errors; `npm run typecheck:new` — clean
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs` — all exit 0

## Deferred / owner items

- None owner-only. The proof runs, and the first read of the names marked "not on base" above, belong to plan 09-31; if 09-15, 09-16, 09-24 or 09-29 land a different name, it is one constant or one field here.
