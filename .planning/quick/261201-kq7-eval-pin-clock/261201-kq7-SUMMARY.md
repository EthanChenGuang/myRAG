---
quick_id: 261201-kq7
slug: eval-pin-clock
status: complete
branch: quick/eval-pin-clock
commits: [eeb5cbca, 1144bcfc]
---

# Quick 261201-kq7: pin the eval clock — SUMMARY

## Cause
The voice profile's `normalize_dates` turned "this week" into a range from the wall clock: 2026-11-30..12-06 on 2026-12-01,
2026-11-23..11-29 when the baselines were recorded (741802d0, 2026-11-28). `en-multi-turn-007` MRR moved 0.5 → 1.0, so
`paired.all_zero` was false on fixture-voice-baseline with no code change (reproduced on origin/main 5afa7513).

## Change
- `src/lib/rag/eval-clock.ts`: `setEvalClock(iso)` / `resetEvalClock()` / `evalReferenceNow(input, fallback)`. The pin applies
  only to profile `eval` and to `voice` with `evalEntry` (set only by the eval route); production never installs it, and chat,
  embed, plain voice and media keep the real clock.
- Readers: `run-layer.ts` (query gate R2, the date-range pre-check, normalize_dates), `v2/stages/query.ts` (analyze detail,
  effective-on), `v2/pipeline.ts` (effective-on in the retrieval hash). Elapsed-time measurements keep `deps.now`.
- `eval/config/eval-clock.json`: `fixture_now: 2026-11-28T12:00:00Z`. `prepareInProcessEval` installs it (`evalNow` option,
  null = wall clock) and resets it on close; `npm run test-rag -- --eval-now <iso|off>` overrides it.
- No `RAG_EVAL_NOW` app env var: an in-process harness pin needs none, and an env var would ripple through the env manifest,
  classification and generated tables. `rag-eval-env.json` is untouched (its generator excludes `RAG_EVAL_*`).
- Limit: `--base-url` runs keep the server's clock (the harness logs that the pin is not applied).

## Parity (fixture, USD 0; no re-record)
| Baseline | paired.all_zero | overall |
| --- | --- | --- |
| fixture-voice-baseline (q62-voice-no-translate) | true (was false) | mrr 0.789, recall@5 0.863 |
| fixture-baseline (text) | true | mrr 0.672, recall@5 0.703 |
| fixture-ingest-baseline | true | mrr 0.656, recall@5 0.722 |

`en-multi-turn-007` date range is now 2026-11-23..2026-11-29. One date reproduces all three baselines (recorded in one commit).

## Tests
- New: `tests/rag/query/eval-clock.test.ts` (5; failed before the module existed), `tests/eval-clock-config.test.ts` (3).
- vitest `tests/rag/query/` + new + `tests/eval-env-pin.test.ts`: 53 files, 676 passed; `tests/rag/v2` + effective dates +
  defaults-equal-phase3: 57 files, 875 passed.
- pytest gate suites (test_gate, test_absolute_gate, test_gates_report, test_gate_population): 164 passed. (The full
  `-k gate` collection hits 15 pre-existing import errors in the finetune tests, same on main.)
- tsc --noEmit clean; `npm run typecheck:new` clean; check-rag-boundary and check-language-literals ok.
