# Consolidated requested edits from the four track planners (orchestrator decisions applied)

Decisions by the planning orchestrator. "Apply" = make the edit. "Record" = put it in PLAN-INDEX (owner points or accepted items), no plan edit.

## Defects to fix (apply)
1. Plan 05 Task 2 (restated in plans 10, 15): recorded `securityHashComponent` literals under `sec-recommended` embed today's `rulesVersion`, which plan 23 changes (R-8). Record the literals with the function's own `rulesVersion` and `detectorsVersion` options set to fixed test values, so plan 23 does not break them. Keep "fix the code, never the literal" in 10 and 15 consistent with this.
2. Plan 05 Task 1: run `node scripts/rag/gen-pipeline-doc.mjs` after adding the managed manifest entries; add `README_RAG_PIPELINE.md` to `files_modified`; add `tests/rag/rag-pipeline-doc.test.ts` to the verify command.
3. Plan 09: add `eval/harness/run-eval.mts` to `files_modified` (Task 1 threads `recordOutcomes` through `prepareInProcessEval`). Also export the document classifier under a fixed name (plan 19 imports it); then remove plan 19's "export it if not exported" hedge.
4. Plan 16: add `05.4-03` to `depends_on` (wave stays 4). Wording: `SemanticMeasurement.input_tokens`/`output_tokens` are tokenizer estimates; in `SemanticBackfillReport` the `chunks_*` fields count chunk rows while `judged`, `flagged`, `not_checked` count distinct texts.
5. Plan 11: state the provider version of an injected call: `RagDeps.semanticDetector()` uses the call's `providerVersion` when present; the fake sets `fake/<table version>`.
6. Plan 18: keep plan 15's `ownContent` parameter and `verdictText` field when adding `carriers` to `injectionItems`; plan 18 writes `TraceSecurityVersions.semantic_version` in `injectionTraceVersions` while the semantic switch is effective. Add `src/lib/rag/types.ts` to plan 18 `files_modified` if not already present.
7. Plan 21: (a) the committed-file test `eval/tests/test_red_team_adoption.py` case requiring `lakera` and `prompt-guard` to be `not_measured` must read the owner-decision record instead of a fixed value; plan 32 lists that test in `files_modified` and updates the case if needed (new hot-file row 21, 32). (b) `adoption --state final`: treat `RAG_OUTPUT_LINK_ALLOWLIST` as satisfied when L2 holds the registered allowlist value.
8. Plan 27: add `tests/rag-e2e/defaults-equal-phase54.test.mts` to the pre-freeze gates (plan 27 reaches 17 through 18).
9. Plan 10: state that `injection-scan-off-identity.test.ts` does not compare the snapshot's `rules_version` with the live value (plans 23 to 25 expect it to pass unedited).
10. Plan 19: state that the sweep and detector-count requirement apply to runs passed with `--reports`, not to `--reference-detail`.
11. Plan 20: fix the read_first line that expects plan 17 to assert "the hook name"; plan 17 asserts behaviour (zero verdict rows and zero provider calls after a publish); a registration assertion belongs in plan 20's own unit test.
12. Plan 34: drop the "export the reader if it is private" sentence and the `red-team-sweep.mts` `files_modified` entry; plan 19 already exports `readCleanChunks`.
13. Plan 36: may cite `eval/reports/phase-05.4/generalization/` as evidence that the D-10 items moved no registered row.
14. Plan 37 (AGENTS.md and README content), add:
    - harness flags `--dry-run`, `--record-declined`, the `adoption` sub-command and its flags;
    - `tests/rag-db/red-team-sweep.test.mts` entry in `test-durations.json`;
    - note that plan 14 Task 3's third command exits 11 by design once plan 28 has added corpus items (task-time check);
    - the Config UI read-only "Prompt-injection defense" card counts every rule entry per language, so its counts and version move when plans 23 to 25 ship with the switch off;
    - the rescan count appears only for a proposed `RAG_INJECTION_RULE_SET=layer2`; the "documents left on previous settings" listing is unchanged;
    - the refusal for `--check injection_rules` says to set `RAG_INJECTION_SCAN` to `quarantine`;
    - stated limit: no queued publish-time verdict job; with `RAG_INGEST_ASYNC` on the inline hook runs in the publishing process;
    - price-table ids `semantic-detector:input` / `semantic-detector:output` and the backfill's `price_not_provided` refusal;
    - vendor row `openrouter_semantic_detector`.

## Decided, no plan edit (record in PLAN-INDEX)
- Plan 08 `security-events` ingest entry reads 0 of 0 under R-5: accepted as stated by plan 14; changing the arm table is an owner point (not decided here).
- Plan 27 Task 2 one-way rating without a preceding decision checkpoint: accepted (D-10, D-18 settle the freeze).
- Plan 28 stop as a `<precondition>` on Task 3 (autonomous stays true); "signals" = exposure and legitimate-retained.
- Plans 30 and 35: decision checkpoints carry the spend approval.
- Plan 32: four tasks, three checkpoints, accepted like plan 01.
- Arm manifest stays module-local (`ArmsManifest` in `red_team_arms.py`), not a registered contract.
- Plan 35 prepares verdicts on the three gated runs only (switch off under `sec-recommended`).
- Plan 15 also edits `src/lib/rag/v2/stages/context.ts` and `src/lib/rag/v2/result.ts`.
- Plan 23 also edits `tests/rag/injection-scan.test.ts` (scopes count and id shape to tier base).
- Plan 17 finds its phase base by rule and stops if foreign product commits change the reference.
- Baseline pins: Track A uses `@addea326`, others `@b62457a1`; Track A verified identical values at both. Normalise to `@b62457a1` if cheap.
- Shared names added by tracks (list them in the index): see track additions in plans 14, 16, 18, 19, 21, 22, 26, 33.
- No COVERAGE.md: api-coverage detector did not fire.
