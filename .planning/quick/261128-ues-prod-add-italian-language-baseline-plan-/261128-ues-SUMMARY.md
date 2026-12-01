---
quick_id: 261128-ues
status: complete
date: 2026-11-28
branch: quick/prod-add-italian
---
# Quick 261128-ues: PROD add Italian — SUMMARY

Owner decision (2026-11-28 ~22:15Z): add Italian to the general PROD site (myrag.laoxiang.app, Supabase `ppvywaxrycaxrtrrditl`). This applies the 11-26 decision that the site serves zh, it and en. Primary stays `en`. Nothing in this task touched PROD or the production Vercel project, and no TypeScript changed, so tsc and typecheck:new were not needed.

## 1. Italian baseline (done, committed)

- Command: `npm run rag:languages -- baseline it` with no `--base-url`. That is **fixture mode** (`fixture_mode: prechunked`, `population: fixture`, 3 runs through `rag_eval.baseline record`). No live run was made against EVAL or PROD.
- File: `eval/baselines/languages/it.json`. The tool wrote it and it was committed unchanged (D-37). Commit `679e30d1`.
- Values: `run_config_hash d18309fe2d2d…`, `golden_set_version 12`. `language:it` slice: recall@5 0.732, MRR 0.679, correct refusal 1.000 (n=16), false refusal 0.146. For comparison in the same run: en recall@5 0.635 / false refusal 0.292, zh 0.761 / 0.211.
- Negative control: with the file moved away, `add it --dry-run` refuses with `language_baseline_missing` (exit 2). With the file in place, the refusal goes away.

## 2. Plan output (local `.env.local` mirroring PROD: `RAG_SUPPORTED_LANGUAGES=en,zh`, `RAG_PRIMARY_LANGUAGE=en`, `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage`; the file was deleted afterwards)

```
$ npm run rag:languages -- plan --languages en,zh,it
[RAG Languages] plan: added it; removed -; steps baseline, save, rebuild        (exit 0)
$ npm run rag:languages -- add it --dry-run
[RAG Languages] plan: added it; removed -; steps baseline, save, rebuild        (exit 0)
$ npm run rag:languages -- selection --languages en,zh,it
[RAG Languages] refused: set SUPABASE_SERVICE_ROLE_KEY                          (exit 1, no DB locally)
```

- What changes: `RAG_SUPPORTED_LANGUAGES` gains `it`. The validator normalises the list to registry order, `zh,en,it`; `en,zh,it` is equivalent. `RAG_PRIMARY_LANGUAGE=en` is unchanged.
- Steps: `baseline` (recorded), `save`, then `rebuild` (selection `language_add`, mechanism `reparse`).
- Warnings: the CLI does not print `plan.warnings`, so the same plan was computed through `appLanguageChangeContext` and `planLanguageChange`. It returns one warning, `groundedness_not_checked` for `it`: HHEM is en-only and Vectara covers en and zh-Hans only, so Italian answers get `not_checked`. There were no refusals.
- Declarations:
  - Voyage reranker: `zh,en,it`. Supported.
  - Embedding profile: the default `openai-3-small-1536` declares `zh,en,it`, but this was **not verified against PROD's active profile** because there was no database locally (`verified false`).
  - In `config/rag/embedding-model-languages.json`, only `voyage-law-2` (en,zh) and `voyage-finance-2` (en) lack `it`. Every other model declares it.
- How the re-processing selection is counted: 0745 `rag_language_add_candidates` (keyset pages, every tenant), then `selectLanguageAdd`. A document counts once, under the first group that fits:
  - `und`: it has `und` chunks.
  - `scanned`: it is a scanned document.
  - `stale`: its stored `ingest_fingerprint` differs under the proposed settings. `RAG_SUPPORTED_LANGUAGES` is ingestion-side (mechanism `reparse`) in `settings-classification.json`.

  A document with no fingerprint is counted only through `und` or `scanned`.
- Rebuild gating: `reparse` needs `RAG_INGEST_ASYNC=on`, and that requires the unified pipeline. Without it the plan is `needs_async`: the command is printed and nothing starts. A dry run writes nothing.

## 3. OWNER-DESK steps for PROD

1. **Read-only checks first** (no change yet):
   - Active embedding profile: `npm run rag:embedding -- list` with PROD service-role env. It must be a model that declares `it`. The only ones that don't are `voyage-law-2` and `voyage-finance-2`.
   - Migration 0745 present on PROD: `select to_regprocedure('public.rag_language_add_candidates(text,uuid,integer)') is not null;` should return true. If the argument signature differs, check `select proname from pg_proc where proname='rag_language_add_candidates';`.
   - No other Supabase change is needed. The language settings are env-only, and no migration adds a language.
   - Selection count, a dry run that writes nothing: `npm run rag:languages -- selection --languages en,zh,it` with PROD's `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the shell env, not committed. It prints `{"groups":{"und":…,"scanned":…,"stale":…},"total":…}`.
2. **Env change**: on Vercel production project `prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ`, Production environment, set `RAG_SUPPORTED_LANGUAGES=en,zh,it`. Leave `RAG_PRIMARY_LANGUAGE=en` as it is.
3. **Redeploy**: env changes take effect only on a new deployment. The orchestrator bundles this with the next PROD deploy; no separate redeploy is needed. If the voice agent or sidecar read language settings from their own env, set the same value there in the same window. The app is the source of truth for retrieval.
4. **After deploy**: check the logs for `[RAG Languages]`. Expect no `embedding profile does not declare a chosen language` warning and no `languages_not_configured`.
5. **Re-processing (optional, only if the selection total > 0)**:
   - With `RAG_INGEST_ASYNC=on` and `RAG_INGEST_PIPELINE=unified` on PROD: `npm run rag:languages -- rebuild` (prints `language_add rebuild (started): und N, scanned N, stale N, total N` and a run id), or equivalently `npm run rag:rebuild -- start --mechanism reparse --dry-run` first.
   - Otherwise the tool answers `needs_async` and starts nothing. The existing documents stay searchable as they are, and only new uploads get the three-language detection. That is acceptable for the add; re-processing can follow when async ingest is on.
6. **Config gate**:
   - `RAG_CONFIG_GATE` governs the five env writers and `POST /api/config/languages`. A Vercel dashboard env edit bypasses it, and no `rag_config_change_records` row is written.
   - If `RAG_CONFIG_GATE` is `warn` or `enforce` on PROD (default `off`), record the change after the deploy: `npm run rag:monitor -- record-change --keys RAG_SUPPORTED_LANGUAGES --reason "Owner decision 2026-11-28: add Italian to general site"`. Under `enforce`, a gate check of the proposed settings hash, or an override reason, is expected for a RAG-affecting change.
   - While `gate-population.json` is `mode: legacy`, the ship-check rule does not apply. A language add is not a `RAG_*` default flip.
7. **Rollback** (query-side only):
   - Run `npm run rag:languages -- remove it --dry-run`, then set `RAG_SUPPORTED_LANGUAGES=en,zh` on Vercel and redeploy.
   - Nothing is deleted. Italian-tagged documents stay searchable, and no rebuild is needed for removal.
   - A `language_add` rebuild run already started keeps its re-parsed versions. That is harmless.

## 4. Effects for zh/en users

- **Startup validation**: zh,en,it passes the validator with no error. The embedding-profile check passes for every profile except voyage-law-2 and voyage-finance-2. The set was already multilingual (en,zh), so `monolingual` stays false and there is no change to cross-lingual gating, `RAG_LEXICAL_TRANSLATION` or the translate stage.
- **Translation with the query layer off**: the v2 `translate` stage uses `getTranslator()`, which is `none` in production unless the Phase 6 layer registers one. With `RAG_QUERY_LAYER` off, no query is translated before or after, and doc translation needs `RAG_DOC_TRANSLATION=on`. No new latency or cost.
- **Scope**: retrieval filters are unchanged. The language list feeds the scope-gate notice (the primary stays en), turn-metadata language validation (`it` is now accepted), and the ingest `enrich` candidates. New uploads can now be tagged `it` instead of `und` or a wrong en tag; existing chunks are untouched.
- **Strict refusal texts**:
  - Unchanged for zh/en. The "information not available" and "knowledge base temporarily unavailable" texts are chosen by answer language only when `RAG_REGISTRY_TEXTS=true`. Otherwise the legacy texts serve as before.
  - With registry texts on, an Italian question would now get the Italian refusal text. That is the intended change. zh and en questions resolve as before.
  - Small residual risk: a very short Latin-script query could be detected as `it` instead of `en` only when registry texts or the query layer is on. It does not apply with both off.
- **Groundedness**: Italian answers are labelled `not_checked` (the warning above). en and zh are unchanged.

## Notes

- Gap noticed, not fixed (no TS change was in scope): `rag:languages plan` and `add --dry-run` do not print `plan.warnings`. A follow-up quick task could print them.
