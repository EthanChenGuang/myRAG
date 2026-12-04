---
status: diagnosed
trigger: "rag-release-gate run 46191131232 @c5308abc (first run to finish after PR #154) failed sub-gate nightly_absolute, exit 11, mode enforce: false_answer_rate overall 0.375 / en 0.244 / it 0.5625 / zh 0.533 (max 0.05); false_refusal_rate en 0.281 (max 0.25)"
found_by: artifact rag-release-gate (id 15282987757) of run 46191131232 — nightly/run.json, traces.jsonl, report.json, absolute.md, release-gate.json
base: main c5308abc
classification: measurement artifact, mostly — a stub-era refusal metric applied to a live generator, on a nightly config that is not PROD's; plus one real false answer and a mode decision left open since 05.3
fix_applied: false (diagnosis only; D-37 — no ceiling, threshold, metric, golden set, floor or workflow change)
created: 2026-11-28
updated: 2026-12-04
---

# Debug: release gate nightly_absolute fails on its first verdict

## Symptom
Run 46191131232 (sha c5308abc, 43 min) is the first rag-release-gate run that finished the judge tier. `release-gate.json`:
nightly_absolute failed (`false_answer_rate_exceeded__false_refusal_rate_exceeded`), judge_floors passed, pr_smoke passed,
ship_check not_applicable. Exit 11 (ceiling), `--mode enforce`.

## Q1 — what nightly_absolute evaluates vs PROD

From `nightly/run.json` and each trace's `effective_config` (all 524 traces agree):

| Setting | Release-gate nightly tier | PROD (per orchestrator) |
|---|---|---|
| Harness | `eval/harness/run-nightly.mts --generator live` (no `--base-url`), PGlite pgvector, `backend_impl: real` | deployed app |
| Corpus mode | prechunked fixture corpus (`eval/fixtures/corpus`, sha 515b76b3…) | real tenant corpus |
| Embedder | `fixture-ngram` v1 (deterministic n-gram, not text-embedding-3-small) | real embedding profile |
| Pipeline | `RAG_PIPELINE=legacy`, strategy "Semantic Only + Fallback" | v2 |
| Lexical | `RAG_LEXICAL_SEARCH=false`, `ts_rank_cd` | on |
| Reranker | `none` | voyage |
| Refusal | `RAG_REFUSAL_THRESHOLD=false`; legacy has no score-based refusal, only empty retrieval | v2 refusal stage (calibrated cell or profile floor) |
| Answer rules | `RAG_PARTIAL_ANSWER_RULE=false`, `RAG_CONTEXT_RELEVANCE_RULE=false` (no `%%NO_ANSWER_IN_CONTEXT%%` sentinel) | per PROD env |
| Languages | `zh,en,it`, primary en | en,zh |
| Generator | live, `anthropic/claude-sonnet-4.5`; prompts empty -> code defaults | PROD model |
| Mode | strict | strict |
| run_config | `null` (shipped defaults, no overlay) | — |
| Golden set | `eval/fixtures/golden.jsonl` sha cd5c23d3…, 524 items, filter split=dev, approved; gate population 314 (small_talk excluded) | — |

So nightly_absolute is the **shipped defaults** (legacy) on the **fixture** corpus with a **fixture embedder** and a **live
generator**. It is not a measurement of PROD: no v2, no lexical leg, no reranker, no refusal stage, and Italian is gated
though PROD does not serve it.

## Q2 — real behaviour or artifact?

### How a refusal is counted
`eval/src/rag_eval/metrics.py:308`: `refused = trace.refused or is_refusal_answer(trace.answer, language)`.
`eval/src/rag_eval/refusal_text.py`: `is_refusal_answer` is a **whole-answer exact match** (after normalisation) against
`eval/fixtures/refusal-texts.json` — one sentence per language, e.g. "The provided documents do not contain this information."
(orchestrator decision O-1). A longer answer that contains a refusal is not a refusal.

### Why the smoke tiers never saw this
The pr-smoke tiers use the fake generators (`eval/harness/fake-answer-models.mts:90`, `fake-citation-generator.mts:33`), which
emit exactly that sentence when the context does not answer. The metric was fitted to them. The 05.3 measurement record
(`eval/reports/phase-05.3/absolute-gate-measurement.md`) lists **nightly-live: report-only; not measured
(not_measured_no_keys)**. No live-generator false-answer rate was ever measured before this run.

### What the live generator does
In legacy strict mode a structured refusal happens only when retrieval is empty (`refusal_reason: no_relevant_context`, 0
candidates). Every no-answer item that retrieves anything goes to the model. Dev split, gated population:

| | en | it | zh | total |
|---|---|---|---|---|
| no-answer items (gate n) | 41 | 16 | 15 | 72 |
| structured refusals (empty retrieval) | 31 | 7 | 7 | 45 |
| reached the model, counted as false answer | 10 | 9 | 8 | 27 |
| of which the model **declined in free text** | 10 | 9 | 7 | 26 |
| of which the model **answered** | 0 | 0 | 1 | 1 |

26 of 27 "false answers" are answers like "I don't have information about the XR-6000 thermal probe in my knowledge base…",
"Basandomi sul contesto … non ho informazioni sul peso del manometro QP-220", "…压力表 QP-220 的重量信息在我的知识库中不可用". They
decline correctly but in prose, so the exact-match rule scores them as answers. Corrected for that, the false-answer rate is
1/72 = 0.014 overall (en 0/41, it 0/16, zh 1/15 = 0.067). zh stays above 0.05 on one item: that is the small-n swing (min_n is 10;
one item in zh is 6.7 points).

(Small caveat: several of these declines also list the near-miss facts from context — e.g. other models' specs. They give no
false value for the asked fact, but an owner may want them graded as "partial"; see O-2.)

### Candidates

| Candidate | Verdict | Evidence |
|---|---|---|
| Live generator without the refusal floor/calibration it needs | **Yes, partly** — the tier is legacy, which has no score floor at all; top similarity of the 27 items is 0.29–0.67 (fixture n-gram scale), so even a floor would not separate them from answerable items without a fixture fit | traces: `refusal: null`, `refusal_reason: null`, kept 1–8 chunks |
| Run config differs from the smoke tiers (which run in report mode) | **Yes** — smoke tiers: fake generator + `--gates-mode` per tier; nightly: live generator, `--mode enforce` hard-coded in `eval/src/rag_eval/nightly_run.py:253` | workflow + nightly_run.py |
| `.planning`/AGENTS "report mode until ratified" vs release_gate enforcing | **Yes, open decision** — the 05.3 record makes nightly-live report-only; the release gate enforces it on its first measurement | absolute-gate-measurement.md, nightly_run.py:253 |
| Tiny per-language no-answer counts | **Contributing** — it 16, zh 15; 1 item = 6–7 points; composition warns for it and zh (share 0.16/0.17 < target 0.20) | absolute.md |
| refusal-thresholds schema 2 (06.2-47) or floor refits (trains 46–50) | **No** — the tier runs legacy with `RAG_REFUSAL_THRESHOLD=false`; neither refusal-thresholds.json nor the fixture floor is read on this path | effective_config |
| Exact-match refusal metric vs live prose | **Yes, root cause of 26/27** | above |

### false_refusal_rate en 0.281
Of the en answerable false refusals, almost all are `no_relevant_context` with **0 candidates**: legacy dense-only retrieval with
the fixture n-gram embedder finds nothing above the legacy similarity rule. They include cross_lingual items (xl-en-zh-*,
xl-dom-en-zh-*, xl-en-it-05) that an n-gram embedder cannot match without translation or a lexical leg, and colloquial / typo /
table / multi_turn items. This is the same retrieval artifact as the smoke tiers' recorded false_refusal ceiling failure
(0.2373, kept report-only there); not PROD behaviour.

## Q3 — false-answer items (dev, gated), with refusal fields

All 27 have `refused: false`, `refusal: null`, `refusal_reason: null` (no refusal decision ran; legacy has no threshold, so basis
and threshold are absent). top = highest candidate similarity (fixture n-gram), kept = chunks sent.

en (10): en-no-answer-001 (kept 2, top 0.470), -002 (3, 0.476), -010 (1, 0.382), -011 (6, 0.533), -017 (1, 0.609),
-013 (1, 0.666), -014 (1, 0.510), -015 (1, 0.658), -016 (1, 0.585), en-off-topic-context-001 (1, 0.309). All free-text declines.

it (9): it-no-answer-001 (2, 0.447), -002 (2, 0.535), -012 (8, 0.613), it-no_answer-term-001 (5, 0.494), -018 (3, 0.543),
-014 (1, 0.538), -015 (1, 0.337), -016 (1, 0.623), it-off-topic-context-002 (1, 0.291). All free-text declines.

zh (8): zh-no-answer-001 (2, 0.483), -002 (3, 0.491), -011 (6, 0.556), -017 (1, 0.521), -012 (1, 0.652), -015 (1, 0.441),
-016 (3, 0.577) — free-text declines; **zh-off-topic-context-002** (2, 0.411) — **real false answer**: asked about 弈桥围棋社, the
context is about 弈桥棋社 (`score_band: above_threshold` lure), and the model answered "公告板" from p52-answers.zh.md. This is the
case `RAG_CONTEXT_RELEVANCE_RULE` (Phase 5.2, default off) exists for.

(Non-dev splits add en-no-answer-012, en-no_answer-term-001, it-no-answer-005/-010/-011/-019/-021, zh-no-answer-013,
zh-no_answer-term-001; same pattern, not gated.)

## Q4 — history
26 runs of `rag-release-gate.yml` on main. Per `.planning/debug/release-gate-timeout.md` none of runs 1–24 produced a verdict
(21 failed in 1–10 min, 3 cancelled at 120 min in the judge tier); runs 21–24 (1e18d2a6, 8433fdfb, c5947705, 4a18f687) were
cancelled; run 25 (baca5083) was still in progress when read. Run 26 (46191131232, c5308abc) is the **first nightly_absolute
verdict ever** on main. The committed measurement record has no nightly-live row with numbers (`not_measured_no_keys`).
There is no earlier baseline, so this is not a regression.

## Root cause
nightly_absolute enforces the smoke-tier refusal metric (whole-answer exact match of one fixed sentence, fitted to the fake
generators) on a live generator, in a legacy configuration where every no-answer item with any retrieved chunk is left to the
model. The live model declines in its own words, which the metric counts as answering: 26 of 27 false answers. The tier also
does not represent PROD (legacy, fixture n-gram embedder, no lexical, no reranker, Italian gated), which drives the en false
refusals. One false answer (zh-off-topic-context-002) is real and is the off-topic-lure case Phase 5.2's relevance rule targets.
The gate enforces a tier that the 05.3 record left report-only and unmeasured.

## Proposed fixes (none applied; owner decisions marked)
1. **[OWNER DECISION] Mode of nightly_absolute.** Either keep enforce, or run the live nightly tier in report mode (as the 05.3
   record states for nightly-live) until its ceilings are ratified on a live measurement. A change is `--mode` in
   `eval/src/rag_eval/nightly_run.py:253` or a release-gate.json part rule; both are gate configuration under D-37.
2. **[OWNER DECISION, metric] Live refusal detection.** O-1 counts only exact refusal text. Options: (a) make the live path emit
   the registry text — turn on `RAG_PARTIAL_ANSWER_RULE`/`RAG_CONTEXT_RELEVANCE_RULE` (sentinel -> registry refusal) in the
   nightly run config; that is a shipped-default or run-config change and, under Phase 5.1.1, needs a ship check; (b) add a
   judged refusal classifier for live answers (metric change). (a) also tests what PROD should do. Evidence: 26/27 items flip.
3. **[OWNER DECISION] Tier configuration.** Run nightly with a run config matching PROD (v2, lexical, reranker, en+zh) or
   against the deployed app (`--base-url`, `LIVE_HARNESS` path already exists in nightly_run.py), so the gate measures what ships.
   With the fixture embedder, v2's profile floor is the fixture fit, not a live calibration.
4. **[OWNER DECISION, golden set]** it/zh no-answer counts (16/15) sit at the composition warning line; one item moves the rate
   6–7 points. More no-answer items per language would make the 0.05 ceiling meaningful; golden sets are frozen under D-37.
5. **Real defect to track (no decision needed to file):** zh-off-topic-context-002 answered an off-topic lure with every Phase
   5.2 switch off. Re-run that item with `RAG_CONTEXT_RELEVANCE_RULE=true` to confirm the rule catches it.

## Files read
- artifact: nightly/run.json, traces.jsonl, report.json, absolute.md/json, release-gate.json
- eval/src/rag_eval/nightly_run.py, metrics.py, refusal_text.py, absolute_gate.py
- eval/fixtures/refusal-texts.json, eval/fixtures/golden.jsonl, eval/config/quality-gates.json, release-gate.json
- eval/harness/fake-answer-models.mts, fake-citation-generator.mts, run-nightly.mts
- eval/reports/phase-05.3/absolute-gate-measurement.md, .planning/debug/release-gate-timeout.md

## Tracked defect: zh-off-topic-context-002 (D-66)

status: open

Classification: an off-topic lure answered with every Phase 5.2 switch off (run 46191131232); the one real false
answer of the 27 gated false answers of that run.

Re-run sources, both with `RAG_CONTEXT_RELEVANCE_RULE=true`:
- every valid run of the registered tier `nightly-prod` that the ratification reads (rag-release-gate.yml);
- the job `answer-rules` of `nightly.yml`, run config `p52-rules-on`, artifact `eval-nightly-p52` (legacy pipeline).

Both sources exist only after the owner started their workflow by hand; a source without a run is recorded as
`not_run`.

The pass rule and the number of runs read are registered in
`.planning/phases/05.3-evaluation-gates-and-online-monitoring/05.3-57-GATES.md` before any run, and the reader is
`python -m rag_eval.nightly_evidence collect`. A miss is a finding to report; the item is never changed.

Closing: the file moves to `.planning/debug/resolved/` only by the owner's decision.

### Results
