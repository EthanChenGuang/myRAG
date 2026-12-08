---
quick_id: 261206-dpp
slug: decompose-parity-port
date: 2026-12-06
status: done
branch: ci/merge-train-97 (PR #227)
---

# Quick 261206-dpp: decompose parity port (A-13 on the Python transformer)

## Changes
- `rag-sidecar/config/rag/query-prompts/`: `llamaindex.subq.v1.json` removed, `llamaindex.subq.v2.json` and
  `shared.decompose-rules.v1.json` added as byte-equal copies of `src/lib/rag/query/prompts/`.
- `retrieval/transform/prompts.py`: file map updated, `render_decompose_rules(language, max_items)`.
- `retrieval/transform/decompose.py`: the prompt is template + shared suffix + rule block, the order of `nativeDecompose`.
- `retrieval/transform/finish.py`: `is_other_language` (as `isOtherLanguage`, on the parity-pinned
  `rag_sidecar.ingest.lang.detect_language_with_confidence`); expand language guard; decompose language guard, duplicate
  drop, single rule (a proposed filter is never single) and the IN-02 filter of repair-added sub-questions.
- `retrieval/transform/protocol.py` and `src/lib/rag/query/python-transformer.ts`: skip reasons `language_mismatch`,
  `duplicate`, `single` accepted on the wire.
- `tests/fixtures/python-parity/transform-rewrites.json`: regenerated with `UPDATE_PARITY_VECTORS=1` (25 entries changed).

## Verification (foreground)
- `npx vitest run tests/rag/query/python-parity-transform.test.ts tests/rag/query/python-transformer-seam.test.ts`: 124 passed.
- `uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q tests/test_query_prompt_copies.py
  tests/test_transform_condense.py tests/test_transform_group.py tests/test_transform_rewrites.py
  tests/test_ingest_lang_parity.py` (the pr-smoke extras): 193 passed.
- tsc 0 errors; check-rag-boundary and check-language-literals ok.

## Deferred
- `language_confidence_threshold` is not on the Python wire: Python uses the default 0.6
  (`LANGUAGE_CONFIDENCE_THRESHOLD` in finish.py) whatever QueryParams says; TS honours the QueryParams value.
- `rag_sidecar.ingest.lang` needs the `regex` package, which only the chunking/docling extras bring (transitively).
  The `runtime` image (hidden-text extra only) lacks it, so before Python serves transforms outside the eval seam
  (stage 4) `regex` must become a declared dependency of that image (package decision).
