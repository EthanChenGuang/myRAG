# 06-60 A-15 query-layer flip test: pre-registration

registered before run

Status: registered. Written and pushed before the first run of Task 2. The files of section 1 are not edited after this commit; `git diff --exit-code <registration commit> -- eval/decisions/06-flip-test-prereg.md eval/config/runs/q06-flip-prod.json eval/config/runs/q06-flip-medical.json eval/config/phase6-flip-comparison.json eval/harness/flip-test-rule.mts` is empty before every later task. No run is repeated for a better number; one repeat only for a run that is invalid by the validity rule of section 6.

Base: `exec/06-56-k2000` @ e5c5218a4d5b1fa19123f85058f0b5b147c386f3 (on `exec/06-53-k2000` @ 023c1ad5, from main 2a31f3ac). Branch `exec/06-60-k2000`.

## 1. Fixed files

| File | sha256 |
| --- | --- |
| `eval/harness/flip-test-rule.mts` | 3d7d05d7cafac25eeefd3751e9a84ec22cb85b0dbd891e41e8cfa835fdd16659 |
| `tests/eval/flip-test-rule.test.ts` | a82f7042d2f8863f9773416694273bdb6c67c8a062dd8e196d0bfc569908776c |
| `eval/config/runs/q06-flip-prod.json` | c136d0792c9ce520dec690db3d40a59b607dc4001392146a221ca3fbec9fe75d |
| `eval/config/runs/q06-flip-medical.json` | b1cb36c15c77ca18b1581313d5913d13d5a19cab064a2cd1da55ad91478114a0 |
| `eval/config/phase6-flip-comparison.json` | 8306fb291c68d2fab0f264ffd71b06d05ae621e7b57b96e829502a1614d8364d |
| `eval/config/latency-budgets.json` | d0f906aa9d032faa680029055dfe249d00fe00260b9d4d76d412a7e41ca957ab |
| `eval/config/query-params.json` | ee53dbed71ef22db6c573686bc90f1056ca4e66f527a79d53a001fcc5c87a7f8 |
| `eval/config/noise.json` | d3d6534ac383888f369829ff0a88c3d115f334fc90310e9dc07feb2cd1bc57b7 |
| `eval/reports/phase-06-live/query-timeout-decision.json` | 340ed7f63b3100bb836b4e789bdde14c0a3f74e616bd29ff5a9251f7293a33aa |
| `eval/fixtures/golden.jsonl` | d49a43cc291670f8fab704a047694c59810a8c962a0491ba771527aa43ba8eb8 |
| `eval/config/gate-population.json` | 86572e26d4c404655b525736d482de5e5805f5c508e259844bb8f69460e77fe7 |

## 2. Timeouts

06-60 timeouts: option=keep_2000; condense=1050; translate=1050; decompose=1050; expand=1050; hyde=900; semantic_cache=150; group_deadline=1050; query_budget_chat=1200; query_budget_embed=1200; pre_generation_chat_p95=2000

Source: `eval/reports/phase-06-live/query-timeout-decision.json` (`selected_option: keep_2000`, `selected_by: owner`; owner reading of plan 06-59, 2026-12-15, newer than the `one_step` choice of 2026-12-14). The flip test measures these numbers as the tree holds them at this commit.

## 3. Candidates

One codebase, two sets of env settings, each compared with the layer-off configuration on the same items. Voice is not part of either candidate.

| Switch | PROD candidate (`q06-flip-prod.json`) | Medical candidate (`q06-flip-medical.json`) | Layer off (`query-layer-off.json`) |
| --- | --- | --- | --- |
| `RAG_PIPELINE` | v2 | v2 | v2 |
| `RAG_QUERY_LAYER` | true | true | false |
| `RAG_QUERY_CONDENSE` | true | true | default (inert) |
| `RAG_QUERY_TRANSLATE` | true | false | default (inert) |
| `RAG_QUERY_DATE_NORMALIZE` | true | false | default (inert) |
| `RAG_QUERY_EXPAND` | false | false | default (inert) |
| `RAG_QUERY_DECOMPOSE` | false | false | default (inert) |
| `RAG_QUERY_HYDE` | false | false | default (inert) |
| `RAG_SEMANTIC_CACHE` | off | off | default off |

Effective Phase 6.2 values in both candidates (shipped defaults, unchanged): `RAG_QUERY_DECOMPOSE_COMPLETENESS=true` (inert, decompose off), `RAG_QUERY_SUBQ_FILTERS=false`, `RAG_DECOMPOSED_ANSWER=true` (inert, decompose off), `RAG_TRANSLATION_GLOSSARY=false`, `RAG_LANGID_SIDECAR=false`, `RAG_SPECULATIVE_RETRIEVAL=false`, `RAG_QUERY_HISTORY_FALLBACK=true`, `RAG_SCOPE_GATE=false`, `RAG_WHATSAPP_HISTORY=false`, `RAG_MODEL_ROUTING=off`, `RAG_REFUSAL_FLOOR_TRANSLATED=false`, `RAG_REFUSAL_FLOOR_HISTORY_FALLBACK=false`. Query model `RAG_QUERY_LLM_MODEL=openai/gpt-4.1-nano`, framework `llamaindex`, `RAG_QUERY_LLM_PROVIDER_ORDER` empty.

Expand and decompose are off by A-13 and A-18 (decompose stays out; expand no verdict); HyDE off; the semantic cache off.

## 4. Evidence kinds (never mixed)

1. Fixture proof (Task 2): fake query LLM, 571 synthetic items (`eval/fixtures/golden.jsonl`), both fixture modes. Wiring and no-harm only; gives no verdict on a flip.
2. Live query-LLM reading on fixtures (Task 3): report-only, never a baseline and never a gate input (`rag_eval.gate`, `rag_eval.ship_check` and the rule tool refuse it). It gates nothing.
3. Real gate population (Tasks 4 and 5): the only evidence the ship rule accepts.

Hint statement: fixture runs supply no UI and no previous-turn language hint (the eval pins `zh,en,it`, primary `en`); the count of `zh` and `it` items whose query language resolves to the fallback is reported per candidate (expected at planning: 8 `zh`, 38 `it`) and the Phase 6.2 D-17 rules are left to the owner's reading. Real runs send what the golden item holds.

## 5. Rules

### Task 2, fixture proof ($0)

Commands: `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase6-flip-comparison.json --out eval/reports/phase-06-flip`; `uv run --directory eval python -m rag_eval.compare frameworks --fixtures --out eval/out/06-60-frameworks`; `node --import tsx --test tests/rag-e2e/defaults-equal-phase3.test.mts`.

Pass rule per candidate (`fixture: pass`): `legacy` paired differences all zero in both modes (`all_off.paired_all_zero`, verdict `a`); `query-layer-off` equals `v2-all-off` in both modes (verdict `a`); for the candidate no named slice (overall, `language:en|it|zh`, `category:multi_turn|cross_lingual|compound|no_answer`) beyond the noise band against `query-layer-off` and `transform_delays` passes, in both modes (verdict `prod` or `medical`); the frameworks comparison exits 0 and protected-token losses are 0 (rule tool `--fixture-extras`). A failed rule gives `fixture: fail` for that candidate; Tasks 3 and 4 do not run for it.

### Task 3, live reading (report-only)

`npm run test-rag -- --run-config eval/config/runs/q06-flip-<c>.json --live-query-llm --live-query-llm-cap <cap> --out eval/out/06-60-live-<c>` with `NODE_USE_ENV_PROXY=1`; caps 650 calls (prod) and 60 calls (medical); estimate USD 0.03 (basis: 856 calls of plan 06-52, about USD 0.00004 a call on `openai/gpt-4.1-nano`), spend cap USD 0.50. Statistics: `npx tsx eval/harness/query-llm-stats.mts --calls <dir>/query-llm-calls.jsonl --out <dir>/stats.json --limits condense=1050,translate=1050`. Exit 20 reads `cap`, exit 21 reads `not_run:unreachable`; no repeat.

### Tasks 4 and 5, real gate population

- Population: approved `production` and `human` items of the site's private domain set; a private gate-population file with `mode: real`; the committed `eval/config/gate-population.json` stays `mode: legacy`. Minimum `min_items` = 100, else `not_run:real_set_too_small`. Multi-turn items are counted first: medical with none, or PROD with neither a multi-turn nor a cross-lingual item, reads `not_run:no_multi_turn_items`.
- Arms: OFF (`options.query_layer: false`) and the candidate (the run config's switches as `request_options`, `options.query_deadline_profile: chat`, the query params above, `include_answer: true`), same items, paired, through `/api/internal/rag/run` of a Preview deployment.
- Ship check: `uv run --directory eval python -m rag_eval.ship_check --baseline <off report> --candidate <on report> --target recall_at_10 --gate-population <private real file>`, noise `eval/config/noise.json`, seed 0, 10000 resamples; exit 0 pass, 1 fail with reasons.
- Latency: the candidate arm's `pre_generation.chat.p95_ms` (nearest rank over its items) at most 2000 ms (`pre_generation.chat.p95_ms` of the budgets file of section 1).
- Caps: USD 6 per site, USD 12 in total (estimate USD 10); owner lines `CAP 06-60 $<amount>` and `START 06-60 <prod|medical|both>`, else `not_run:owner_declined`.

## 6. Validity of a run

All items answered by the route; one effective config hash per arm; the arm's switches visible in the trace `query_plan` (layer on with the registered transforms, or layer off). An invalid run may be repeated once.

## 7. Verdict words

Written only by `eval/harness/flip-test-rule.mts evaluate` (sha256 in section 1):
- `eligible_for_owner_flip`: fixture `pass`, fixture extras `pass`, ship check `pass`, latency `pass`.
- `not_eligible:<codes>`: any part failed (`fixture_failed`, `frameworks_failed`, `protected_token_lost`, the ship check's reason codes, `not_real_population`, `latency_over_budget`).
- `not_run:<codes>`: otherwise, when a part did not run (`owner_declined`, `real_set_too_small`, `cap`, `no_multi_turn_items`, `fixture_extras_missing`, `latency_not_measured`).
A part that did not run never reads as passed. The live reading is carried as numbers and never changes the verdict. A live-query-LLM report or a non-real report offered as the real report is refused (`live_query_llm_not_a_gate_input`, `real_report_not_real_population`).

Nothing is flipped: no default, site setting, timeout, budget or gate-population file changes in this plan (`shipped_defaults_changed: false`).

## Amendment AM-1 (2026-12-17)

Authorised by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm, 2026-12-17T08:07Z) under the owner's standing autonomy ("你要自主地进行，按照你的推荐来继续工作"; 2026-12-17T07:25Z "继续工作，全力加速"). This is an orchestrator authorisation, not an owner signature.

Found at Task 2 (first run, from registration commit 62ad688d4cdec2aa1205722ab8e076d613e67dd4; record in `eval/reports/phase-06-live/operations-06-60.md` and `eval/reports/phase-06-flip/comparison.json` at commit d0f3a5ad). Two defects of the registered spec:
1. The `slice_hold` lists named `category:no_answer`. `slice_hold` measures Recall@5, Recall@10 and MRR only, and no-answer items have no gold evidence, so the check fails by construction (`category:no_answer has no retrieval metric measured in both runs`), independent of results. Refusal drift of those items stays covered by `slice_hold`'s noise-band scan over every overall, language and category slice.
2. The spec did not set `summary: true`, so `comparison.json` carried no `all_off` block, which the rule tool reads as fixture fail.

Change: `category:no_answer` removed from the four `slice_hold` lists; `summary: true` added. Nothing else: no threshold, no other slice, no run config, the rule tool untouched.

Task 2 readings seen before this amendment (first run): verdict `a` passed; verdicts `prod` and `medical` failed only on the `category:no_answer` detail, in all four candidate runs; `transform_delays` passed in all four; frameworks comparison exit 0; defaults-equal-phase3 20/20; protected-token losses 0; one config hash per run; multi_turn MRR delta against query-layer-off prod +0.044 (prechunked) / +0.158 (ingest), medical +0.075 / +0.158; 22 multi_turn items moved per run; cross_lingual moved prod 1, medical 0; fallback zh 8, it 38 in every run.

Task 2 is rerun once from the amendment commit; the first run stays on record.

| File (after AM-1) | sha256 |
| --- | --- |
| `eval/config/phase6-flip-comparison.json` | 7cafbeb8f839bf5565b240e24ca056a2ac6a78777f61b39ce949b39433c60083 |

The other files of section 1 keep their hashes. From here on the unchanged-files check is `git diff --exit-code <AM-1 commit>` on the same files.
