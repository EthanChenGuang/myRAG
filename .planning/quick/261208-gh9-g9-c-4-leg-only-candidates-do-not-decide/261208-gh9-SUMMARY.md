---
quick_id: 261208-gh9
status: complete
branch: quick/g9c4-leg-only-decision
base: 7a877f146dff967a66da4d35218bbaf633e6cd61
commits:
  - 001cf057 test(quick-g9c4) RED
  - 51d32fdf fix(quick-g9c4) GREEN
---

# Quick 261208-gh9 summary: G9-C-4 covers identifier_match and the rerank threshold gate

## What changed
- `src/lib/rag/v2/stages/rank.ts` (+17/-2): `referenceLegOnly(row)` (fused ranks name `ref:0` alone).
  - `identifierMatchRecord` drops leg-only rows before the "any candidate carries an asked identifier" check and before the top score,
    so a chunk only the reference leg returned can no longer turn a refusal into `identifier_match`.
  - `applyRefusal` hands `decideRefusal` the reranked candidates without the leg-only rows (`gateCandidatesWithoutLegOnly`; the gate
    list and the ranked hits are index-parallel, also after the eval degrade slice). A leg-only chunk above the threshold no longer
    answers; the best other candidate decides. If only leg-only rows were reranked the gate reads `no_candidates` and the floor decides.
  - Leg-only rows stay in the ranked hits, survivors and context; nothing else reads the change. With no ref:0 row (switch off, or no
    resolved reference) both helpers return their input unchanged, so the switch-off path is byte-identical.
- `tests/rag/v2/reference-leg-decision.test.ts` (new, 4 cases): (a) identifier filter under the similarity and legacy_rule floors,
  (b) calibrated threshold gate, (c) shared chunk (ref:0 + dense) still answers in both readers. RED: 3 failed (`answer` vs `refuse`),
  control passed; GREEN: 4/4.
- Python path: unaffected (requests with ref:0 rows are refused to TS with `reference_keys`, and the identifier filter is never
  Python-served).

## Gates (on 51d32fdf)
| Gate | Result |
|------|--------|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx vitest run tests/rag/v2 tests/rag/eval-route-reference.test.ts` | 72 files, 1692 tests pass (python-core-seam 260/260 after `uv sync` with `SSL_CERT_FILE`/`UV_SYSTEM_CERTS`; its first run failed only on package download) |
| `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | 17/17 |
| Smoke prechunked (`eval/out/g9c4`, `--gates-report-only false_refusal_rate`) | exit 0, `paired.all_zero == true` |
| Smoke ingest (`eval/out/g9c4-ingest`) | exit 0, `paired.all_zero == true` |
| check-rag-boundary, check-language-literals, check-settings-classification, check-zod-isolation, check-config | all 0 |

## Deviations
1. Run inline by the quick session (no planner/executor subagents): two-function change with a written dispatcher decision.
2. Tests call `runRankStages` directly with crafted fused hits (switch-off run = same hits without the ref:0-only row) rather than
   search then rank; the existing 09-15 cases (a)–(d) keep the end-to-end search+rank coverage.
3. `npm ci --ignore-scripts` was needed (container had no node_modules); `git fetch --unshallow` for the defaults-equal test.
No files of 09-16 touched; no SQL, no network beyond package registries, no paid calls.
