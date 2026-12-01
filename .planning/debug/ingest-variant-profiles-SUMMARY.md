# ingest-variant-profiles — SUMMARY

**Verdict.** The publish path does this by design (Phase 4 D-21/D-23). Chunking profiles are deployment-level per doc type with no tenant column. Under v2, every publish dual-writes every `building`, `ready` or `active` non-legacy profile of the type, so activation finds every document complete. The design has no notion of a variant that serves one tenant, so the 11-26 `med-*` experiment for eval org `83d6f698` charges 6 extra chunk sets to every upload in every tenant. Full analysis: `ingest-variant-profiles.md`.

**Fix.** New switch `RAG_CHUNKING_PUBLISH_WRITE=live|active` (default `live`, which is today's behaviour). `active` writes only the doc type's active non-legacy profile at publish. Building and ready profiles are filled by `npm run rag:rechunk -- --profile <id> [--tenant <key>]`, the existing repair and build path. Code: `src/lib/rag/ingest/config.ts` (`chunkingPublishWrite`), `src/lib/rag/ingest/deps.ts`, `dualWriteProfiles` in `src/lib/rag/ingest/stages/embed-write.ts`.

**Behaviour change.** None with the default. With `active`, a profile activated later must first be repaired by `rag:rechunk` (the D-21 completeness check refuses it otherwise, as it already does for uploads made under legacy).

**Owner decisions.**
1. myrag-medical: set `RAG_CHUNKING_PUBLISH_WRITE=active` (or retire the losing `med-*` variants), then fill the variants for `83d6f698` with `rag:rechunk -- --profile <id> --tenant <key>`.
2. Whether `active` should become the shipped default. That would change the default path, so it was not done.
3. Per-tenant chunking profiles (schema change) remain an option, not implemented.

**Config sync.** `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (3 templates), `scripts/config-ui/index.html` (ingestion select), `scripts/rag/env-manifest.json` (requires `RAG_PIPELINE=v2`), `config/rag/settings-classification.json` (query-side: it rebuilds nothing and changes no existing chunk), the regenerated `src/lib/rag/config-gate/rag-affecting.generated.json`, `eval/config/rag-eval-env.json` (pins `live`) and the generated switch table in `README_RAG_PIPELINE.md`. No SQL or migration.

**Tests.** `tests/rag/ingest/profile-dual-write.test.ts`: 3 new tests, 2 of them failed on the old code (RED `f65d0a47`). `tests/rag/ingest/config.test.ts` defaults updated.

**Gates run.**
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- vitest: `tests/rag/ingest/`, `tests/ui/`, `tests/api/config-gate-writers.test.ts`, `tests/eval-env-pin.test.ts`, `tests/rag/config.test.ts`, `tests/rag/env-template-groups.test.ts`, `tests/rag/fake-answer-models.test.ts`, `tests/rag/rag-pipeline-doc.test.ts`, `tests/scripts/config-server-security.test.ts`. 211 files after the fixes; the 7 failures from the first run were the config-sync files above, regenerated and rerun green (126/126).
- `node --import tsx --test tests/rag-e2e/defaults-equal-phase3.test.mts`: 19/19. `scripts/check-config.test.mjs`: 93/93.
- `node scripts/check-config.mjs`, `scripts/ci/check-rag-boundary.mjs`, `check-language-literals.mjs`, `check-settings-classification.mjs`: ok.
- Not run: tests/rag-db (no SQL or RPC changed), `test-rag` eval tiers (the default path is unchanged, and the eval pins `live`), and `check-frontend-design-summary` (it needs a phase directory; the only UI change is one select in the existing ingestion card that copies the neighbouring `RAG_EMBED_BATCH_MODE` markup).

**Deferred.**
- The existing test `with only legacy profiles under v2 …` in `profile-dual-write.test.ts` calls `resetRagDepsForTests()` between runs, which drops the `RAG_PIPELINE` override. Its second run therefore resolves the real env (legacy) and passes without exercising v2. The new tests use a `betweenRuns()` helper that keeps the override; the old test was left as it is.
- Config UI i18n keys for the new select in `scripts/config-ui/rag-panels/ingestion.js` (the label is English only, like the static neighbours).
- An AGENTS.md line for the switch (documentation is touched only on request).

## Design skills
- web-design-guidelines on `scripts/config-ui/index.html`: the new select has an associated `<label for>`, `translate="no"` on enum values, and the same classes as its neighbours. No other markup was touched.
