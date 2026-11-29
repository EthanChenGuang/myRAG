---
quick_id: 261129-lgr
slug: voice-trace-candidates
status: blocked
blocker: voice_candidates_reader_change
base: 07725c75
completed: 2026-11-29
---

# Quick 261129-lgr: voice trace candidates

**Stopped at the reader audit, before the product change.** The failing test is committed. The fix is designed but not applied, because filling `RetrievalResult.candidates` on the voice branch would change content that is stored for voice requests. The brief says to stop and report in that case.

Branch `quick/voice-trace-candidates`, from origin/main `07725c75`. No `src/` file is changed.

## Task 1: failing test (done)

`tests/rag/v2/voice-trace-candidates.test.ts` covers a v2 voice retrieval with a fake cohere reranker and two dense hits:

- **Test 1 (passes today):** rerank is `ok` and `voice.results` is non-empty, but `result.candidates` is `[]`.
- **Test 2 (`it.fails` today):** it expects `candidates` to carry the voice result ids in order, each with a numeric `rerank_score`. When the fix lands, change it to `it` and delete test 1.

## Task 2: downstream readers of `RetrievalResult.candidates`

"Changes" means what happens to voice requests once the voice branch fills `candidates`.

| Reader | What it does | Changes for voice? |
| --- | --- | --- |
| `src/lib/rag/trace/finish.ts` → `feedback-loop/retrieval-log.ts` `buildRetrievalLogRow` (`LOGGED_PROFILES` includes `voice`) | Writes `candidates` (ids, rank, similarity, rerank/fused score, language, kept), `candidate_count` and `top_score` to `rag_retrieval_log` | **Yes, stored.** Voice rows go from `[]` / 0 / null to filled values. Only applies while `RAG_RETRIEVAL_LOG` is not `off` (default `off`). `chunk_languages` stays `[]`, because it walks `result.kept`, which is empty for voice. |
| `feedback-loop/log-languages.ts` `chunkLanguages` | Gives each kept chunk the language of its candidate | No: voice `kept` is empty. |
| `v2/result.ts` `buildV2Result` → `terminology/miss-log.ts` `recordMiss` (voice is in `MISS_LOG_PROFILES`) | `shouldRecordMiss` treats `degraded && candidates.length === 0` as a miss; `top_score` comes from the candidates | **Yes, stored.** A degraded voice request that has candidates stops logging a miss, and logged voice misses gain a `top_score`. Only applies while `RAG_TERMINOLOGY_MINING=true` (default off). |
| `v2/result.ts` `buildV2Result` reason | A voice request with `status: empty` reads `no_candidates` when candidates are empty, otherwise `no_relevant_context` | **Yes, on the trace and the result `reason`** (for example, when packing drops every result). `/api/internal/voice-rag` returns `reason` only on its 503 path (`error`, or `degraded` with no results), so its wire payload does not change. The fix must keep the voice reason computed as today. |
| `src/lib/rag/pipeline.ts` `resultDocumentIds` → access labels | Adds the candidates' document ids to the one batched label read | Possibly one more id in the same read, only while `RAG_DOC_ACCESS_GROUPS=on`. The map is non-enumerable and not on the payload. It feeds the log's `access_sets` and the trace content stripping. |
| `src/app/api/internal/voice-rag/route.ts` | Returns `result.voice`, plus `reason` on 503 | No: it does not read `candidates`. |
| `src/app/api/internal/rag/run/route.ts` (eval) | Writes `trace.candidates` (rank, similarity, rerank_score, legs, …) | **Yes, intended:** voice-entry traces gain candidates. 04.4-25 needs exactly this. |
| `eval/src/rag_eval/metrics.py` | `_lexical_leg_ran` and `_lexical_hit` (lexical hit), `quantity_matched`, `conversational_ok`, `boilerplate_token_share`, `rank_field="candidates"` | **Yes, report values for voice runs.** A voice run with the lexical leg on now scores lexical hits (False before), and `conversational_ok` can flip. The fixture voice baseline gates on recall, mrr and refusal rates from `kept`, so those values do not move. |
| `eval/harness/voice-refusal-diagnosis.mts` `classifyItem` | `scored = voice.candidates.some(finite similarity)` | **Yes:** voice items that today never classify as `voice_floor_not_applied` can now classify that way. |
| `eval/harness/local-rerank-explain.mts`, `local-rerank-impact.mts` | Read `candidates[].rerank_score` | Yes, intended (the 04.4-25 probe). |
| `chat/route.ts`, `embed/chat/route.ts`, `generation/answer-language.ts` | Counts and languages on text paths | No: voice never goes through these paths. |

## Proposed fix (not applied)

Text-branch semantics (`v2/stages/context.ts`): candidates are the top `final_top_k` fused hits mapped through `fusedToCandidate(row, rerank.scoreByChunk.get(id))`, minus the chunks injection dropped, in rank order.

For voice, in `v2/pipeline.ts` after the injection stage:

```
candidates = rank.survivors.slice(0, matchCount)
  .filter((row) => !droppedIds.has(row.hit.chunkId))
  .map((row) => fusedToCandidate(row, rank.rerank.scoreByChunk.get(row.hit.chunkId)));
```

This reuses only objects already in hand: no query, no rerank and no log line. The `no_candidates` reason for voice in `buildV2Result` must stay as today.

Decision needed (owner or orchestrator):

- **Option A, fill `RetrievalResult.candidates`.** Accept the switch-gated stored changes above: retrieval log voice rows, terminology miss log, and the eval diagnostics.
- **Option B, eval-trace only.** Put the voice candidates on a separate field that only the eval run route reads when the entry profile is voice. The retrieval log, the miss log and the reason stay byte-identical, and only eval-route voice traces and eval metrics change. This is a smaller change.

## Checks (on unchanged `src/`)

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0.
- `npm run typecheck:new`: no Phase 1 type errors, 0 legacy diagnostics ignored.
- vitest, 8 files (new test, `characterize-voice`, `entrypoints-voice`, `voice-rag-route`, `eval-route-voice-entry`, `eval-voice-arms`, `eval-voice-refusal-diagnosis`, `v2/voice-budget`): 81 passed, 1 expected fail (the `it.fails`), 2 skipped. Both skips are in `characterize-voice` ("languages unset under a defaulted v2"). They are environment-gated in the suite and are not counted as passes.
- `npm run test-rag -- --run-config eval/config/runs/q62-voice-no-translate.json`, against `fixture-voice-baseline.json`:
  - 533 traces; noise-band gate PASS (9 skipped).
  - The absolute gate reads FAIL in report mode (false_answer_rate). This is pre-existing and report-only.
  - Traces with candidates: 0 of 533. Traces with a `rerank_score`: 0 of 533. This confirms the gap.
- `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --ignore-scripts`: ok.
- D-37 respected: no metric, threshold, baseline or golden edit. USD 0, fixture only.
