---
quick_id: 261208-ldc
slug: lexical-df-cutoff
status: complete
base: d18eb8fd4
completed: 2026-12-12
plans: [08.1-34]
registration: exec/08.1-34 c13b47f069c0fac249c724da81883adbe4f084ff (gates paragraph 62, section G34)
key-files:
  modified:
    - scripts/config-ui/index.html
    - scripts/config-ui/rag-panels/retrieval-tuning-switches.js
    - src/lib/rag/v2/stages/search.ts
    - src/lib/rag/config.ts
  created:
    - src/lib/rag/lexical/common-terms.ts
    - tests/rag/v2/search-common-terms.test.ts
    - tests/rag-db/common-terms-two-tenant.test.mts
    - eval/tests/test_phase44_df_cutoff_spec.py
    - eval/tests/test_phase44_df_cutoff_gate.py
    - scripts/rag/bench/lexical-scale-cutoff-mix.mts
---

# Quick 261208-ldc: common-term cutoff of the lexical leg (plan 08.1-34, task 2)

`RAG_LEXICAL_DF_CUTOFF` (default `off`) with `RAG_LEXICAL_DF_CUTOFF_SHARE` (0.20, 0.01 to 0.90), `RAG_LEXICAL_DF_CUTOFF_KEEP` (2, 1 to 64) and `RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS` (1000, 0 to 100000000), all query-side. Under `RAG_PIPELINE=v2` with `RAG_LEXICAL_SEARCH=true` the search stage drops a natural, letters-only lexical query token whose share of the tenant's chunks (df over N from `rag_lexical_df` and `rag_lexical_corpus`, tenant from `scopeKey(scope)` only) is above the share. Protected tokens (lexical forms of quoted and other protected spans) and additive tokens (dictionary, identifier, quantity, stem) are never dropped; the rarest dropped tokens come back until KEEP remain; the list is never empty; the terminology list and the translation search keep their tokens. N below the minimum drops nothing (`lexical_common_terms_small_corpus`); statistics not ready, a read error or an aborted read leave the tokens unchanged (`lexical_common_terms_unavailable`), never a refusal. Off sends today's request object, reads nothing, adds no hash key and no trace detail. No migration, no package, `AGENTS.md` untouched. **No call to any hosted database or service was made.**

Branch `quick/lexical-df-cutoff`, from origin/main `d18eb8fd4`. Commits:
- `4de96a1a3`: the switch, `src/lib/rag/lexical/common-terms.ts` (never-throwing per-request reader, pure `selectCommonTermDrops`), the search-stage wrapper `withCommonTermCutoff`, `commonTermKeep` built in `variantSearchRequest` only while effective, the hash block `lexicalDfCutoffHashBlock`, the Python runtime refusal `lexical_df_cutoff`, the tracer and unit tests.
- `d3f69ecb1`: the defaults-equal case and the two-tenant PGlite test.
- `967cfe45f`: config sync (init-env, the three config-server templates, env manifest, rag-affecting list, settings classification, generated README table, eval env pin, run-config bounds).
- `847454a94`: Config UI fields in the Phase 4.4 lexical block, en, zh, it.
- `f161f8a27`: fixture support (fake edge reads of the two tables, statistics seeded for a cutoff run, outcome counts on the search stage) and the `lexical_df_cutoff` variant of `rag_eval.phase44_gate` with its tests.
- `9ac4250d4`: the bench mix helper and the `dfdump`, `cutoff` and `cutoff-report` steps of the lexical scale bench.
- `1e10a5326`: a lint fix in the new test.

## Files by product path (39 files)
- `src/`: 11 (env, deps, config, lexical/common-terms, lexical/tokenize, backend/types, v2/port, v2/stages/search, v2/config-hash, v2/result, v2/python-core) plus the generated `config-gate/rag-affecting.generated.json`.
- `tests/`: 7. `eval/`: 7 (phase44_gate, two tests, fake-edge, pglite-supabase, run-config, rag-eval-env). `scripts/`: 8. `config/`: 2 (settings classification, Python runtime capabilities) and `rag-sidecar/config/rag/python-runtime-capabilities.json` (kept equal). `README_RAG_PIPELINE.md`: the generated table only.

## Deviations from the plan text
- The Python retrieval runtime declares the cutoff unsupported (`lexical_df_cutoff`, both capability files and the seam tests): it sends tokens uncut, so a request with the cutoff on stays on TS (AGENTS.md, Phase 8: a retrieval change on one side only is declared unsupported).
- The eval traces carry stage counts, not the stage detail, so the search stage also records counts: `common_terms_tokens_seen`, `common_terms_tokens_dropped` and one `common_terms_request_<dropped|kept|unavailable|small_corpus>: 1`; the gate reads those.
- Fixture statistics are seeded in `eval/harness/pglite-supabase.mts` (`seedRunLexicalStats`), not in `lexical-stats.mts`; the fake edge (`eval/harness/fake-edge.mts`) gained the two read-only tables.
- `phase44_gate` gained `--no-registration-check` for this variant only: the spec is registered on the phase branch, not on trunk; its sha256 is still recorded.
- The bench generator's tokens all contain a digit, which the rule never drops; `LETTERS=1` maps digits one-to-one to letters at load (same df shares).

## Checks run (all pass unless noted)
- vitest: `search-common-terms` (19), `search-lexical-scoring`, `params-hash`, `config` (264), `python-capabilities`, `python-core-seam` (258, 15 skipped: the real Python core could not start because `uv` could not download `click` and `regex` in this container), `tests/ui` (3066).
- node:test: `defaults-equal-phase3` (20), `common-terms-two-tenant` (3).
- pytest: `test_phase44_df_cutoff_spec.py` (12, also against the registered spec read by `git show`), `test_phase44_df_cutoff_gate.py`, `test_phase44_gate.py`, `test_phase44_local_rerank_idf_gate.py` (81 together).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`; `check-config`, `check-settings-classification`, `gen-pipeline-doc --check`, `check-rag-boundary`, `check-language-literals`, `check-zod-isolation`; eslint on the new files (no error).
- `lexical-scale-cutoff-mix.mts --check-config` on the registered bench file.

## Design skills

| Skill | Status |
|-------|--------|
| frontend-design | n/a (four fields added to an existing panel; no new interface) |
| Impeccable | n/a |
| web-design-guidelines | pass (labels bound, names, autocomplete off, number type and inputmode, placeholders with an ellipsis, curly apostrophes, help by aria-describedby; no finding) |
