# 07-33 Task 3, Stage A: registration of plan live-a2 (supersedes live-a)

Registered 2026-12-20 before any a2 result.

Hash forms: **canonical sha256** is `RegressionPlan.canonical_sha256()`: the sha256 of `json.dumps(model_dump(mode="json"), sort_keys=True, separators=(",", ":"), ensure_ascii=False)` encoded as UTF-8. The regression tool prints it, and the run index, the ledger and the decision record's `plan_sha256` carry it. **File sha256** is `sha256sum` of the committed file bytes (indented JSON). Site: finance (rag-fin Preview, eval domain). Golden: finance golden v1 (sha256 prefix 5a8a9d4f), dev split, 357 items. ADM-02 is read per site (orchestrator's provisional ruling, 2026-12-20). No threshold, metric or checker changed.

## live-a: superseded

- Plan `eval/decisions/regression-plan-live-a.json`: canonical sha256 `da6f29c63c6351c2551f15e1b698444ceceac52cd2888e7693f3d37a1aad837c`; file sha256 `7dde252c2e5d5b3319313fd6711e2f7a22e46b67a964991b8501e107c2010575`.
- Defect: **reranker arms inert under `RAG_PIPELINE=legacy`.** The reranker is a v2 stage. The plan builder kept the legacy profile on the legacy pipeline, so the reranker arms re-measured the incumbent. Fixed in fa5b37a7 (reranker arms on the legacy profile run under v2).
- Configs run:
  - config 1 `a.openai-3-small-1536.none` (legacy/none): **valid**. Dev overall: recall@10 0.471 (n=280), recall@5 0.375, MRR 0.280, correct refusal 0.338 (n=77), false refusal 0.093.
  - config 2 `a.openai-3-small-1536.local_bm25` (legacy/local_bm25): **invalid**. Its metrics equal config 1, because the reranker never ran.
  - config 3: not run.
- Spend: about $0 (query embeddings only).

## live-a2: registered

- Plan `eval/decisions/regression-plan-live-a2.json`: canonical sha256 `5dc117e7271a051985da97aa592e8ba8316bc5f2a1f8ec53d71fc345883c5dc6`; file sha256 `d154ab1d9334a617b5dd92d211a93025eb6dcb801c503ab301aa8bd70cb290cf` (bytes as committed in 7921d818). Command: `regression plan --stage a --split dev --profiles openai-3-small-1536 --rerankers none,local_bm25,voyage --pipeline-control`.
- Configs, in run order:

  | Short name | Config | Pipeline / reranker |
  |---|---|---|
  | c1v | `a.openai-3-small-1536.none.v2` | v2 / none (pipeline-matched control) |
  | c2 | `a.openai-3-small-1536.local_bm25` | v2 / local_bm25 |
  | c3 | `a.openai-3-small-1536.voyage` | v2 / voyage |
  | c1 | `a.openai-3-small-1536.none` | legacy / none (incumbent, decision 7a) |

  The other env values are equal across configs (the recommended overlay: context tagging on, injection check drop).
- Pre-registered reading:
  - **Reranker effect:** c2 against c1v and c3 against c1v (same pipeline).
  - **Pipeline effect:** c1v against c1, reported separately.
  - The tool's `decide` ranks every config against the incumbent c1, unchanged.
- c1 reuse: a2's c1 config is byte-identical to live-a config 1 (same name, env and overrides), so its live-a result may be reused (orchestrator ruling). Otherwise it is rerun after c3, at $0.
- Cost cap: $3, estimate about $0.4 (Voyage rerank in c3 only). Dev split only: no test-split use, no ledger line.
