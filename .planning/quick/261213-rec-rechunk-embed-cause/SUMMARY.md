# Quick: rechunk embed_failed cause + RAG_VERSION_SCOPE_DENSE doc line — SUMMARY

Branch `exec/quick-rechunk-embed-cause`, from main `e48361dd`. Executor session for dispatcher session_01X342shLsAZx6PYph2vA7hc.

## Item 1: why an embedding call failed

- New `src/lib/rag/embeddings/failure-cause.ts` (pure): `EmbedFailureCause { host, status, code, message }`, `embedFailureCause`,
  `formatEmbedFailureCause`, `redactSecrets` (sk-/rk-/pk-/pa- keys, `Bearer …`, `api_key=…`/`token:`/`secret`/`password` values,
  opaque tokens of 32+ characters), message flattened and cut to 200 characters.
- New `src/lib/rag/embeddings/failure-host.ts`: `embedFailureCauseFor(error, { provider, legacyColumn })`; OpenAI-model profiles and
  the legacy column report `openai` or `openrouter` (RAG_OPENAI_EMBEDDINGS_VIA), others the error's host or the provider id. It is a
  separate file so the rechunk job keeps its "no openai import" guard and `types.ts` stays free of env.
- `EmbeddingProviderError` (types.ts) keeps `code` and a redacted `detail` from the vendor error in `toProviderError`; its message is
  unchanged.
- Rechunk (`rechunk/run.ts`, `rechunk/cli.ts`): reason stays `embed_failed`, run/resume semantics unchanged. `TargetFailure` and
  `RunFailure` carry the cause; `[RAG Rechunk] run failed` logs `cause`; the report gets optional `failureCause`; the CLI prints
  `failed: embed_failed (host=… status=… code=… message="…")`.
- Same swallow found in `rag:reembed` (`provider_failed`, `provider_unconfigured`): same helper, `[Re-embed] run failed` log line,
  optional `failureCause` on the report, CLI failed line.
- `rag:backfill` goes through the ingest embed stage (`stages/embed-write.ts`), which already logged the target failure with only the
  error name; the log line now carries the cause. No reason codes changed.

## Item 2

- AGENTS.md section 6, Phase 9: one bullet for `RAG_VERSION_SCOPE_DENSE=off` (`query_time`), read from `src/lib/rag/config.ts`,
  `src/lib/rag/v2/stages/search.ts` and `src/lib/rag/v2/version-dense.ts`. It was missing.

## Tests

- `tests/rag/embeddings/failure-cause.test.ts` (new): 401 through `toProviderError`, 429 code from the vendor body, non-HTTP error,
  redaction and length cut.
- `tests/rag-db/rechunk.test.mts`: fake provider throwing an OpenAI-shaped 401 (key in the message) and 429
  `credit_balance_exhausted`; asserts reason `embed_failed`, status/code/host on the report, the log line, the CLI line, and that the
  key never appears; the existing non-HTTP case asserts its message; resume still finishes.

## Gates

- `npm run typecheck:new`: no Phase 1 type errors.
- vitest: `tests/rag/embeddings`, `tests/rag/ingest`, `tests/rag/canary` and the other files importing the touched modules: 2,804 passed.
  Two files failed for the container's Python environment only (`finetune-probe-parity`: uv eval env lacks numpy;
  `canary/python-runtime-routes`: uv could not download `regex`), unrelated to this change.
- node:test: `tests/rag-db/rechunk.test.mts` 26/26, `tests/rag-db/reembed-scope.test.mts` 15/15, rag-e2e `hidden-text` 11/11,
  `domain-embeddings-off-parity` 12/12, `defaults-equal-section-outlines` 4/4, `rebuild-hold` 11/11.
- `node scripts/ci/check-rag-boundary.mjs`: ok. `node scripts/ci/check-settings-classification.mjs`: ok.
- No hosted calls.
