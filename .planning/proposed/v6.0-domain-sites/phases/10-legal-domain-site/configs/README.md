# Phase 10 registered configuration files

Status: PROPOSED. Written by the planner on 2026-11-28 (branch `plan/legal-phase10-v2`), before any run. These files hold switch names and values only: no key, no secret, no prompt text, no tenant data, no corpus or question text.

How they are used (rules in `../10-GATES.md`, vocabulary rules V-3, V-6, V-7 and V-8):

- An arm file has three sorted keys, `env`, `name`, `overrides`, and validates as `RegressionRunConfig` (`rag-sidecar/src/rag_sidecar/contracts/release.py`). `overrides` is `{}` when empty, never `null`.
- The registered file keeps its `env` as the record of what an arm's process must carry. A live harness run refuses a non-empty `env`, so the harness is given a scratch copy with `"env": {}`; the proof of what ran is the trace (`effective_config.rag_env` and the prompt hash), compared with the registered file before a run is scored.
- A variable an arm does not set is left out of `env`. Every pair that is in `env` is set explicitly in the arm's process.
- A run checks the plan file's canonical hash and each file's SHA-256 before it starts.

## Registered now

| File | Status | SHA-256 | What it is |
|------|--------|---------|------------|
| `dev-arms-plan.json` | registered | `8ece1c406aefc170dafcd14256f30bb57856424b0ce771659e62b1bbae1d340a` | `RegressionPlan` (stage `a`, split `dev`, primary metric `recall_at_10`, incumbent `l2-v2-dense`, test budget 0) holding the eight arm files below. **Canonical SHA-256 `2ba1e16ee41075c0f1440c11ec89a9fc670c38499911537f2d250cad1a8f4ea8`** |
| `dev-site-arms.json` | registered | `f2f45220fd0a08d4e0c300a3b5c1fe6424dd303e419c650d072d3c07cf0e9c05` | arm comparison spec (schema 3) for `rag_eval.phase_compare`: item groups by item id, one arm per switch, judged slices |
| `gate-population.legal.json` | registered | `abf4629377125bbfd18353791415b741ff11717a8a4e29cfe8d979d68e8ee314` | `GatePopulationConfig`, mode `real`, `min_items` 100; passed with `--gate-population`. `eval/config/gate-population.json` is not changed |
| `l0-default.json` | registered | `7cb31360d7aaaa94d215399e96bdbb5099475036a6929e04760da99d4e713f36` | **Reference A**, the general default configuration: the incumbent `rag_eval.regression` loads plus `RAG_BEHAVIOR_MODE=strict` (checked equal on 2026-11-28 at `fca4d8c3`) |
| `l2-v2-dense.json` | registered | `aee1d3ebbc6b5c294da2aacb12d67ada3a530358b3e6810e08f4d54c1b75a0ca` | the D-16 baseline through the application; the DEV reference |
| `l3-lexical.json` | registered | `12f2366ce625b6a0457e7b7145169c5836a98e52b5fc3eff15699ad8cfe13771` | l2 plus lexical search with `ts_rank_cd` |
| `l4-bm25.json` | registered | `cbecef27615c9bc388dad3a2a9c9ab8c46c3a13f59b7b870a655eccb1cb6335f` | l3 with BM25 scoring (k1 1.2, b 0.75) |
| `l5l-local-rerank.json` | registered | `95986cf7cd092479b1e15ea2938ccb91cd3138c7d7f03895568aa7c1f29a4322` | l4 plus the local reranker |
| `l5l-local-rerank-ts.json` | registered | `6d68887008ad199bb8f7ff7ae2ece53f3dc930fc0509500c0ade9bc69dab5b69` | l3 plus the local reranker (alternate base, rule G8-8) |
| `l5v-voyage-rerank.json` | registered | `88864839ff83f8c126d0dfb1912976e897b0b406a2d654af0c873416a8d5921a` | l4 plus the Voyage reranker `rerank-3` |
| `l5v-voyage-rerank-ts.json` | registered | `4d88e69799a4e6850870bc557ad0a84dad10f2fe1afe53fe8a75354f637470e2` | l3 plus the Voyage reranker `rerank-3`; also the production-like DEV preview |

## Template, NOT registered

| File | Status | What it is |
|------|--------|------------|
| `l1-production.TEMPLATE.json` | **template, not registered, not runnable** | The shape of **Reference B**, general production's live configuration. Every value written `OWNER_SUPPLIES` is read by the owner on general production on the day and supplied to plan 10-20; no session reads production. The three values already filled (`RAG_PIPELINE`, `RAG_LEXICAL_SEARCH`, `RAG_RERANKER`) are those relayed on 2026-11-28 and are confirmed by the owner with the rest. The language values are this site's (Italian only). Plan 10-20 writes `l1-production.json` from it and registers that file; this template is never passed to a tool |

## Written later, each committed and pushed before its run

| File | Written by | Rule that fixes its content |
|------|------------|-----------------------------|
| `l6i-identifier-index.json`, `l6f-identifier-filter.json` | plan 10-14 | G9-5, G9-6: the leader plus `RAG_DOC_ATTRIBUTES=true` and `RAG_IDENTIFIER_INDEX=true`; then plus `RAG_IDENTIFIER_FILTER=true` |
| `l7b-terms-base.json`, `l7t-terms.json`, `l7d-terms-dense.json` | plan 10-17 | G10-3, G10-4: the base with lexical search on; plus `RAG_TERMINOLOGY=true` and `RAG_TERMINOLOGY_DENSE=false`; then the dense switch `true` |
| `l8s-structure.json`, `l9m-stem.json`, `l9d-lexical-dictionary.json` | plan 10-19 | G11-1 to G11-5: the working base with the chunking-profile override; plus `RAG_LEXICAL_STEM_IT=true`; plus `RAG_LEXICAL_DICTIONARY=true` |
| `legal-candidate.json` | plan 10-20 | G15-3: the leader plus the switches of every arm its gate kept and the owner accepted |
| `l1-production.json` | plan 10-20 | G15-5: Reference B from the owner's values |
| `scorecard-plan.json`, `scorecard-arms.json` | plan 10-20 | G15-7: the registration of the scorecard (stage `b`, split `test`, budget 9) and the spec of its non-gating tables |
| `noise.legal.json` | only on owner decision 20 (b), after a new commit of `10-GATES.md` | V-5: a per-site copy of `eval/config/noise.json` that changes only `floor` |

Plan 10-20 rewrites the tables of this file with the final status and hash of every file.
