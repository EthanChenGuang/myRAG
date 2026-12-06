---
quick_id: 261206-dpp
slug: decompose-parity-port
date: 2026-12-06
branch: ci/merge-train-97 (PR #227)
---

# Quick 261206-dpp: port the A-13 decompose prompt and post-checks to the Python transformer

Train 97 merged exec/08-python-retrieval onto a main that carries A-13 / 06-57 (decompose prompt v2, the
`shared.decompose-rules` block, the language guard, the duplicate drop and the single rule). 25 decompose cases of
`tests/rag/query/python-parity-transform.test.ts` failed because the Python copies were on the old prompt.

1. Prompt copies under `rag-sidecar/config/rag/query-prompts/`: subq v1 -> v2, add `shared.decompose-rules.v1.json`.
2. `prompts.py`: map the new files, `render_decompose_rules`; `decompose.py`: template, suffix, rule block.
3. `finish.py`: `is_other_language` (twin of rewrite-language.ts on `rag_sidecar.ingest.lang`), the expand guard, the
   decompose language guard, duplicate drop, single rule and the IN-02 repair filter; `protocol.py` and the TS wire enum
   gain the three internal reasons.
4. Regenerate `transform-rewrites.json` with `UPDATE_PARITY_VECTORS=1` (the test is the only writer), then run the TS
   parity file and the sidecar transform tests in the foreground.
