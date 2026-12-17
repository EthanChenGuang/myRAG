# Plan 11-11 hand-off: what the site route cannot express by configuration (rules G6-13, G6-14; task 3)

Status: draft of 2026-12-17, written while plan 11-11 waits for decision 16 (`plan 11-11 stopped: G6-6 (no rank source)`, Amendment 3 of the gates). Each section is a capability the product would need in any domain, not a finance patch. It gives what plan 11-11 measured, as counts and readings only, or `not measured in this plan`. Nothing was patched. Source: `eval/reports/phase-11-live/site-ladder.md`. Task 3 completes the sections and records the note's hash.

## 1. A refusal calibration per deployment and the scale of the floor

Capability: a refusal threshold that a deployment can calibrate on its own questions and set by configuration, with the scale of the similarity it compares against stated next to it.

Measured: on the 20-item tracer, 9 of 20 served traces were refused, all at the embedding profile's similarity floor of 0.65 (basis `similarity_floor`), the shipped value for a profile without a calibration. The full-set reading is task 3's.

## 2. A way to read retrieval without the refusal decision

Capability: a request option, honoured on the eval route only, that returns the ranked list before the refusal decision to a requested depth, so a deployment can be measured without its threshold.

Measured: `RAG_DISABLED_STAGES=refusal` does not remove the decision. With the refusal stage `disabled` on every trace of the twin run, the same 9 of 20 items were refused at the same floor: a skipped refusal stage still applies the floor (Amendment 3 of the gates, the reading of `runRankStages`). An answered trace carries the candidates cut at `final_top_k` (8 as shipped), a refused one the list before the refusal (75 here). Plan 11-11 reads the twin's candidate list (`rank source: twin-candidates`) for that reason.

## 3. The lexical scoring that served and the reranker model on the eval trace

Capability: the eval trace names the lexical scoring that served each request (`ts_rank_cd` or BM25, with the fallback reason) and the reranker model, so a run proves its configuration from the trace alone.

not measured in this plan yet (the lexical and rerank arms have not run)

## 4. The document-name join of the repository scorer

Capability: the repository's span scorer joins gold evidence to retrieved chunks by a stable document identity (file hash), not by document name.

not measured in this plan yet (the tracer's `document-name join` line waits for the parity check)
