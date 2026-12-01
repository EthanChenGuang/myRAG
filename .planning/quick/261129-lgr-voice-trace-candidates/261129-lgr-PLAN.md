---
quick_id: 261129-lgr
slug: voice-trace-candidates
mode: quick
base: 07725c75
---

# Quick 261129-lgr: voice branch fills the v2 trace candidates

Unblock 04.4-25 (`classes_capture_voice_unsupported`, SUMMARY on exec/04.4-25 at e8e25349).

## Task 1: failing test first
- `tests/rag/v2/voice-trace-candidates.test.ts`: a v2 voice retrieval with rerank ok and voice results returns `candidates: []`.

## Task 2: downstream reader audit (stop gate)
- List every reader of `RetrievalResult.candidates`; for each, say what changes for voice rows once the voice branch fills it.
- If any reader would change stored or returned content for voice: stop and report before the product change.

## Task 3 (only if Task 2 is clear): the fix
- `src/lib/rag/v2/pipeline.ts` voice branch: `candidates` = top `matchCount` of `rank.survivors` through `fusedToCandidate` with the rerank score, minus injection-dropped ids (the text-branch semantics). Reuse objects in hand; no new query, rerank or log line.
- Parity: voice payload byte-identical; fixture-voice-baseline smoke and voice characterization tests unchanged and passing; no baseline re-recorded.
