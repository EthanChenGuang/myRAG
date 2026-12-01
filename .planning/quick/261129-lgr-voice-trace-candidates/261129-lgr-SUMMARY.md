---
quick_id: 261129-lgr
slug: voice-trace-candidates
status: complete
base: 07725c75
decision: "Option B (orchestrator, after the reader-audit stop): eval-only field, RetrievalResult.candidates stays [] for voice"
completed: 2026-11-29
---

# Quick 261129-lgr: voice trace candidates (eval-only `voice_rank_candidates`)

This unblocks 04.4-25 (`classes_capture_voice_unsupported`). Voice-entry eval traces now carry the voice branch's reranked list, including `rerank_score`, in a new field `voice_rank_candidates`. Production voice output is byte-identical: `candidates` stays `[]`, and nothing else reads the new field.

Branch `quick/voice-trace-candidates`, from origin/main `07725c75`. Commits:
- `615b4af1`: the repro test.
- `da01d0b9`: reader audit and stop.
- `deb66237`: the fix.
- The tip holds this summary.

## History

1. **Test first.** The repro test showed that a v2 voice run has rerank `ok` and voice results, but `candidates: []`.
2. **Reader audit and stop.** Filling `RetrievalResult.candidates` would have changed stored voice content: the `rag_retrieval_log` candidates, `candidate_count` and `top_score`, and the terminology miss log. It would also have changed the `buildV2Result` empty reason (`no_candidates` → `no_relevant_context`). I stopped and reported this as the brief required.
3. **Orchestrator chose option B, tighter scope.** Use a separate eval-only field, built only when the eval route asks for it. Only the 04.4-25 tooling reads it.

## Change

- **`src/lib/rag/types.ts`:** `RetrievalResult.voiceRankCandidates?: Candidate[]`, documented as eval-only.
- **`src/lib/rag/v2/pipeline.ts`, voice branch.**
  - It builds the list only when `input.evalEntry`, which only the eval route's voice entry sets.
  - The list is `rank.survivors.slice(0, matchCount)`, minus the injection-dropped ids, mapped through `fusedToCandidate(row, rank.rerank.scoreByChunk.get(id))`. This is the text-branch semantics.
  - On a refusal the list is `[]`, as for text.
  - It reuses objects already in hand: no query, no rerank and no log line. Production voice builds nothing, and the result object is the same one as before (the spread runs only when the field exists).
- **`src/app/api/internal/rag/run/route.ts`:**
  - The candidate mapper is factored into `traceCandidate`; the text output is unchanged.
  - `voice_rank_candidates` is written only for voice entry, and only when the result carries the field.
- **Contract:**
  - `RagTrace.voice_rank_candidates: list[TraceCandidate] | None`, omitted when None (`rag-sidecar/src/rag_sidecar/contracts/eval_run.py`).
  - `npm run gen:schemas` regenerated `rag-sidecar/schemas/RagTrace.schema.json` and `src/lib/rag-eval/contracts.generated.ts`.
- **Readers:**
  - `eval/harness/local-rerank-explain.mts` reads the field through `rankedCandidatesOf`. That covers the all-zero scores and the context boundary, and so the `--classes-out` input once the exec/04.4-25 branch lands on top.
  - `eval/harness/local-rerank-impact.mts` (all-zero items and inversions) reads `voice_rank_candidates ?? candidates`.
  - Text traces never carry the field, so text behaviour is unchanged.
  - The `local_rerank_idf` gate (`phase44_gate.py`) lives on exec/04.4-25 and is not on main. It needs the same one-line preference when that plan re-runs.
- **Not reading the field:** `eval/src/rag_eval/metrics.py`, `eval/harness/voice-refusal-diagnosis.mts`, the retrieval log, the miss log, `resultDocumentIds` and voice-rag (checked by grep).

## Parity evidence

- **Voice smoke.** `npm run test-rag -- --run-config eval/config/runs/q62-voice-no-translate.json` against `fixture-voice-baseline.json`, before (`eval/out/quick-voice-trace-candidates`) and after (`…-after`):
  - Both runs: overall recall@5 0.863, recall@10 0.863, mrr 0.789, correct_refusal 0.417, false_refusal 0.033. Noise-band gate PASS (9 skipped).
  - `report.json` `overall`, `by_language`, `by_category` and `items` are byte-equal. The only differing keys are `run_id`, `latency` and `query_layer` latency p95s, which are timing only.
  - All 533 traces are equal once `voice_rank_candidates` and the latency fields are removed.
  - `candidates` is non-empty in 0 traces after. 430 traces carry `voice_rank_candidates`, each with `rerank_score`. The other 103 are refusals or empty results.
  - The absolute gate FAIL (`false_answer_rate`, report mode) is pre-existing and identical in both runs.
- **Text smoke.** `--run-config eval/config/runs/v2-default.json --gates-mode enforce`, base (stashed) and after:
  - Reports `overall`, `by_language`, `by_category` and `items` are byte-equal, and the 533 traces are equal apart from latency.
  - 0 traces carry the new field.
  - Both runs fail the absolute gate the same way (`false_refusal_rate` en 0.2857 > 0.25, exit 11). This is pre-existing on base and not caused by this change.
- **Unit tests.**
  - `tests/rag/v2/voice-trace-candidates.test.ts` (4 tests):
    - Production voice keeps `candidates` at `[]` and has no `voiceRankCandidates` key.
    - Eval entry gives the voice result ids in order, each with `rerank_score` and `fused_score`. This is the former `it.fails`, flipped.
    - The voice payload, status and reason are identical with and without the field.
    - The `buildRetrievalLogRow` voice row is equal with and without the field (`candidates` `[]`, count 0, `top_score` null).
  - `tests/eval-route-voice-entry.test.ts` (+1 test): the trace writes `voice_rank_candidates` with rank and rerank_score only when the result carries it, and `candidates` stays `[]`.
- **No baseline re-recorded.** No metric, threshold, baseline or golden file was edited (D-37). USD 0, fixture only.

## Checks

- `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --ignore-scripts`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0.
- `npm run typecheck:new`: no Phase 1 type errors, 0 legacy diagnostics ignored.
- `scripts/ci/check-rag-boundary`, `check-zod-isolation`, `check-language-literals`, `check-settings-classification` and `scripts/check-config.mjs`: all exit 0.
- vitest, 86 files (`tests/rag/v2`, the voice characterization, entrypoints and voice-rag route, leakage and two-tenant tests, the eval-route voice entry, eval voice arms, voice-refusal diagnosis, local-rerank-explain, `tests/rag/feedback-loop`, miss-log, the eval-run route and the contracts tests): 1739 passed, 2 skipped. Both skips are environment-gated cases in `characterize-voice` ("languages unset under a defaulted v2"); they were skipped before the change too and are not counted as passes. The full vitest suite was not run.
- **pytest, rag-sidecar:** 2459 passed, 13 failed, 13 errors, 34 skipped. Every failure and error is an environment gap: missing `regex`, PDF and preflight extras. The same 13 failures reproduce on base with this change stashed.
- **pytest, eval:** 2768 passed, 5 failed, 15 errors, 57 skipped. These are environment gaps too: missing `numpy`, deepeval and judge extras. The same 5 failures reproduce on base.
- **Schema drift check:** CI runs `gen:schemas` and then `git diff --exit-code`. The regenerated files are committed.
