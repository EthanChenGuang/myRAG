# Phase 11 Amendment 3 Ledger: the rank source `twin-candidates` for plan 11-11

Status: **registered on branch `plan/11-11-rev-d16`, proposed.** Written 2026-12-16 on base `exec/11-11-r6` at `fd349f3d`. Planning only: the planner edited this directory, wrote no helper code and no product code, ran no step, made no call to a project, a vendor or Vercel, read no private trace, and spent nothing. Planned on Fable.

This is the third amendment of `11-GATES.md`. It is not a revision before a run: plan 11-11 had run two tracer runs of step OS-11-1 and stopped on a failed rule. It is made under exit (D) of rule V-8.

## Hashes

| What | Value |
|---|---|
| The gates before the amendment | `43d3dbd9f5be93839a5a334741125fcb637ea2b0` (Revision 7); for steps OS-11-1 to OS-11-4 the helper read `dcac9c8955dd82504d0c2d87a6b3addb160c8b32` (Revision 6) |
| The gates with Amendment 3 | `924011867c2178ae9a4befeaa5766f2d25ea5c6d` on `plan/11-11-rev-d16` (the one commit that changes `11-GATES.md`; it also changes `11-11-PLAN.md` and `11-PLAN-INDEX.md`). The helper of task 0b names it for `REVISION_6_STEPS` alone |
| Execution base | `exec/11-11-r6` at `fd349f3df` (record, operations and progress note of the stop) |

## 1. The result that stopped the plan

From `eval/reports/phase-11-live/site-ladder.md` at `fd349f3d` and the executor's report:

- `f2-v2-dense` as served and `f2-v2-dense-twin`, 20 traces each, on the Preview vehicle. Spend $0.0002 under `site-ladder`.
- Twin run: the refusal stage reads `disabled` on every trace; the same 9 of 20 items are refused (`status` `empty`, basis `similarity_floor`, threshold 0.65, kept 0). The 11 answered items keep 10 chunks.
- Served run: answered traces carry 8 candidates, refused traces 75. Rule G6-6 (c) asked for at least 10 on every trace.
- Record: `G6-6: FAIL (no rank source)`, `plan 11-11 stopped: G6-6 (no rank source)`, `waiting for the owner: decision 16`.

## 2. Where the floor is applied (read only, at `fd349f3d`)

| Fact | Where |
|---|---|
| A skipped refusal stage still decides. The stage ends `refused.skipped ? await decide({ evidence: false, signal }) : refused.value`; "skipped" covers disabled, failed and timed out | `runRefusalStage` inside `runRankStages`, `src/lib/rag/v2/stages/rank.ts` (the comment line "A skipped refusal stage (disabled, failed or timed out) decides without the evidence read") |
| `decide` calls `applyRefusal`: the rerank gate (`decideRefusal`), then the identifier match, then the `legacy_rule` floor or the similarity floor | `applyRefusal`, same file |
| The similarity floor itself; its value is `context_threshold` of the serving profile's stored calibration, else 0.65 | `similarityFloor` and `floorsFromCalibration`, `src/lib/rag/refusal/floor.ts` |
| A stage is disabled by `RAG_DISABLED_STAGES` or, for the eval profile, by a request override | `stageSpec`, `src/lib/rag/pipeline.ts` |
| Candidate list of an answered eval trace: `fusedHits.slice(0, final_top_k)` | `runContextStages`, `src/lib/rag/v2/stages/context.ts` |
| Candidate list of a refused eval trace: the list before the refusal | `preRefusalCandidates`, `src/lib/rag/v2/pipeline.ts`; `resolveCandidates`, `src/lib/rag/v2/result.ts` |

So the switch `RAG_DISABLED_STAGES=refusal` removes the stage's timer and its evidence read and no decision. Both candidate lists are the same ranked list (`rankedHits`), cut at `final_top_k` when answered and at the pool when refused.

## 3. The two candidates and the choice

| Candidate | What it needs | Verdict |
|---|---|---|
| (i) The twin also neutralises the floor | No existing switch does it. The floor's value is the profile's stored calibration (a finance database row: a site write and a threshold, against G6-5, G6-14 and D-32), the harness's in-process fixture calibration (not reachable in a `--base-url` run) or the stored values of `RAG_REFUSAL_FLOOR_CALIBRATED`. `RAG_REFUSAL_FLOOR=legacy_rule` and `RAG_REFUSAL_THRESHOLD=true` are other refusal rules. It would need a product change in `runRefusalStage`, a release of it to the vehicle, new twin runs and a behaviour change of a shipped switch | Not chosen |
| (ii) The candidate list of a run with `final_top_k` at least 10 | The registered twin files already carry the override `final_top_k` 10, and the vehicle serves it (the twin keeps 10). The candidate list of such a run holds the first 10 of the ranked list on an answered trace and the whole pool on a refused one | **Chosen**, as the value `twin-candidates` |

Product code change needed: **none**. No arm or twin file changes. The helper changes (task 0b). No separate product plan is written; the need "a way to read retrieval without the refusal decision" stays a section of the hand-off note of task 3, now with what was measured.

## 4. What changed

| Id | What | Where |
|---|---|---|
| A3-01 | The paragraph "Amendment 3" | `11-GATES.md`, header |
| A3-02 | Third proof and third value `rank source: twin-candidates`; two report-only lines; "none of the three proofs" fails | rule G6-6 (c) |
| A3-03 | The reading run is the twin file's run under both twin values; the rank list is the candidate list of that run, first 10 entries; "under `twin-kept`" for a file choice reads the same under `twin-candidates` | Common definition "Reading run and rank list"; rule G6-6 (e); the definition "Reading run" of group G7 |
| A3-04 | The reference is also run once as served under both twin values; a twin run is never a served view | rules G6-8 and G6-13 |
| A3-05 | Task 0b: the helper's "Amendment 10" (a null request option is not held by `run`; approved apart) and "Amendment 11" (the third value in `rank-source`, `rank_list` and every reader of the line; `GATE_AMENDMENTS` names `92401186` for OS-11-1 to OS-11-4) | `11-11-PLAN.md`; `checks/` by the executor |
| A3-06 | Continuation block of task 1; `$M` is `-twin` under both twin values; the `.served` run under both | `11-11-PLAN.md` tasks 1 and 2 |
| A3-07 | One bullet | `11-PLAN-INDEX.md` |

Not changed: `configs/`, `11-OWNER-STEPS.md`, every cap (`site-ladder` $1.00, `site-rerank` $5.00), every price line, metric, seed, resample count, depth, floor and threshold, the tracer subset, the order of the arms, the exits, section G6-R6, and every other plan file. Plans 11-12, 11-13, 11-14, 11-16 and 11-21 say "under `twin-kept`" for the file they run; the Common definition now reads that for `twin-candidates` too, and their text is not edited.

## 5. What is reused and what is run

| Item | State |
|---|---|
| `$T/f2-v2-dense` (20 traces, vehicle `dpl_7Zw173WfVxLrZr16G2Dc5UeEEzQr`) | Reused. Read again by `K run` and `K rank-source`; not run again |
| `$T/f2-v2-dense-twin` (20 traces, vehicle `dpl_5c4JNfhs5f2u4HS8s1jpjqn9Vvtz`) | Reused. It is the reference tracer run under `twin-candidates` (parity, document-name join) |
| The two usage lines of `usage-site-ladder.jsonl`, `tracer subset sha256`, `$T/subset-20.jsonl`, the prices and the estimate of OS-11-1, the state answers, the restored inputs, `$V`, the lock, the vehicle | Reused |
| `preflight-OS-11-1.txt` (head `f190d3db`) | Kept as `preflight-OS-11-1.attempt-1.txt`; the preflight is taken again from the checkout that holds Amendment 3 |
| `f3-lexical-twin` tracer | To run (one Preview state, one redeploy) |
| Every run of tasks 2 and 3 | To run, as planned, with `$M` = `-twin` |

Expected extra spend from the amendment: none. Under a twin value the plan already ran the reference once more as served (`f2-v2-dense.served`, under $0.01).

## 6. Steps for the executor

1. Fetch `origin/plan/11-11-rev-d16` and fast-forward the execution branch to it.
2. Task 0b of `11-11-PLAN.md`: tests first, then the helper's "Amendment 10" and "Amendment 11", the two README paragraphs, `site_score.py` on `ops/orchestrator-briefs`. Push.
3. The continuation block at the head of task 1: the decision 16 line from the owner's words (or the wait), the resumed line, `earlier attempt (...)` before the three failed lines, the new `gate commit` line, `K pushed`, the new preflight of OS-11-1.
4. `K run` on the two saved tracer runs; `K rank-source --served $T/f2-v2-dense --twin $T/f2-v2-dense-twin --record "$R"`; write its lines. A proof that fails is the stop again.
5. `P11_STEP=OS-11-1 bash "$S/arm.sh" $C/f3-lexical-twin.json $T/subset-20.jsonl $T/f3-lexical`, `K run`, its usage lines; then step 9 of task 1 (score, `tracer-parity`, `G6-6: PASS`, `tracer complete`).
6. Tasks 2 and 3 as written.

## 7. Open points

- **Decision 16.** Rule V-8 lets no session answer it, and the standing rules keep "gate changes after a result" with the owner. The brief of this revision says the orchestrator chose (a). The executor writes the decision line only from the owner's words with their UTC time; otherwise it writes the wait.
- **Later plans.** `GATE_AMENDMENTS` names the amendment for the four steps of plan 11-11 alone, as Amendment 1 named only the step asked again. Steps of plans 11-12 to 11-21 read the line `rank source` through the helper of their own checkout; a step of theirs that starts from a checkout without the amended helper would refuse the third value, which is the safe side.
- **Depth.** The rank list is read at `final_top_k` 10; the site serves 8. The report-only line `twin and served rank lists equal on the served depth` shows how far the first 8 agree.
