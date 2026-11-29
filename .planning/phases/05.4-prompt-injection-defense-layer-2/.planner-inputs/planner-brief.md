# Phase 05.4 planner brief (shared by every planner spawn of this /gsd-plan-phase run)

Read this file in full before anything else. It is part of your prompt. Paths are relative to the repository root `/home/user/myRAG` unless absolute.

<planning_context>
**Phase:** 05.4 (Prompt Injection Defense Layer 2), directory `.planning/phases/05.4-prompt-injection-defense-layer-2/`
**Mode:** standard, continuation run. Plans `05.4-01-PLAN.md` to `05.4-13-PLAN.md` already exist on disk. They are unchecked work in progress from a planner run that was stopped on 2026-11-28; no plan checker has seen them. The remaining plans (research units P12 to P31 of "Recommended plan slicing", about 20 plans) and `05.4-PLAN-INDEX.md` are not written.
**Branch:** `plan/injection-defense-layer2` (do not create, rename or switch branches; do not commit, the orchestrator commits and pushes).

<required_reading>
- .planning/STATE.md (Project State; read only the head and the roadmap-evolution note for Phase 05.4, do not edit)
- .planning/ROADMAP.md (Roadmap; the `### Phase 05.4` section, do not edit)
- .planning/REQUIREMENTS.md (SEC-14 to SEC-18 and the domain-neutrality rule)
- .planning/phases/05.4-prompt-injection-defense-layer-2/05.4-CONTEXT.md (USER DECISIONS; the section "Adjustments after research" R-1 to R-19 overrides the decisions above it)
- .planning/phases/05.4-prompt-injection-defense-layer-2/05.4-RESEARCH.md (Technical Research; "Recommended plan slicing", "Adjustments recommended to CONTEXT", "Common Pitfalls", "Validation Architecture", "Security Domain")
- .planning/phases/05.4-prompt-injection-defense-layer-2/05.4-PATTERNS.md (Pattern Map: analog files and excerpts per proposed file, "Test patterns", "Shared Patterns")
- .planning/phases/05.4-prompt-injection-defense-layer-2/05.4-VALIDATION.md (validation strategy; requirement-to-test map and Wave 0 gaps)
- .planning/phases/05.4-prompt-injection-defense-layer-2/05.4-01-PLAN.md to 05.4-13-PLAN.md (existing plans: conventions, artifact names, wave and dependency structure)
- No AI-SPEC, UI-SPEC, phase SPEC, spike or sketch findings exist for this phase. No UI design contract applies: new switches appear only as generated rows from `scripts/rag/env-manifest.json`; `scripts/config-ui/index.html` gets no hand-built surface.
</required_reading>

<proven_verify_commands>
**Verify commands the previous phase actually ran (#2401), reuse before re-deriving.** These are `<automated>` commands from the nearest prior phase that had any (05.3). When this phase's build or test story is the same, copy the command shape verbatim; do not re-derive a directory.

- Phase 05.3 · Task 1: quality_gates.py and golden_lifecycle.py (D-01, D-04, D-09, D-46): `uv run --directory rag-sidecar --extra chunking pytest -q tests/test_quality_gates_contracts.py tests/test_golden_lifecycle_contracts.py`
- Phase 05.3 · Task 2: Additive fields and Literal values on existing contracts (D-03, D-05, D-18, D-46): `uv run --directory rag-sidecar --extra chunking pytest -q && uv run --directory eval pytest -q tests/test_committed_contract_files.py tests/test_gate.py tests/test_metrics.py`
- Phase 05.3 · Task 3: Registry, samples, generated Zod and eval/config/quality-gates.json (D-01, D-02): `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json && npx vitest run tests/contracts.test.ts && uv run --directory eval pytest -q tests/test_config_files.py`
- Phase 05.3 · Task 1: Six switches in five locations, manifest and eval pin (D-57): `node scripts/check-config.mjs && node --test scripts/check-config.test.mjs && npx vitest run tests/eval-env-pin.test.ts tests/ui/config-phase53-switches.test.ts tests/ui/config-ui-xss.test.ts`
- Phase 05.3 · Task 2: Call-time settings reader (D-10, D-21, D-39): `npx vitest run tests/rag/monitor-config.test.ts && npm run typecheck:new`
- Phase 05.3 · Task 1: monitor.py and judge_calibration.py (D-22, D-24, D-26, D-28, D-29, D-31, D-44): `uv run --directory rag-sidecar --extra chunking pytest -q tests/test_monitor_contracts.py tests/test_judge_calibration_contracts.py`
- Phase 05.3 · Task 2: release_gate.py and config_change.py (D-13, D-16, D-33, D-34, D-36): `uv run --directory rag-sidecar --extra chunking pytest -q tests/test_release_gate_contracts.py tests/test_config_change_contracts.py`
- Phase 05.3 · Task 1: ragAffecting in the manifest, the check rule and the generated list (D-11): `node scripts/check-config.mjs && node --test scripts/check-config.test.mjs`
- Phase 05.3 · Task 2: One secret-name rule and one rag_settings_hash (D-12, O-3 item 5): `node --test scripts/tests/rag-settings-hash.node-test.mjs scripts/tests/config-server-security.node-test.mjs && npx vitest run tests/lib/rag-settings-hash.test.ts tests/scripts/config-server-security.test.ts && npm run typecheck:new`
- Phase 05.3 · Task 1: false_answer_rate, answer-aware refusal and the gate population (D-05, D-49, D-53, O-1): `uv run --directory eval pytest -q tests/test_metrics.py tests/test_refusal_text.py tests/test_gate.py tests/test_committed_contract_files.py`
- Phase 05.3 · Task 2: absolute_gate.evaluate and its CLI (D-06, D-08, D-09, D-30, D-49): `uv run --directory eval pytest -q tests/test_absolute_gate.py`
- Phase 05.3 · Task 1: Manifest build, verify, bump, retire and relabel (D-46, D-49): `uv run --directory eval pytest -q tests/test_golden_set.py`
- Phase 05.3 · Task 2: Fixture stale scan, registration rows and the two fixture manifests (D-46, D-48): `uv run --directory eval pytest -q tests/test_golden_set.py tests/test_fixture_quotes.py && uv run --directory eval python -m rag_eval.golden_set verify --golden eval/fixtures/golden.jsonl --manifest eval/fixtures/golden.manifest.json`
- Phase 05.3 · Task 1: 0960 rag_config_change_records and 0961 rag_eval_run_requests (D-16, D-19): `node --import tsx --test tests/rag-db/config-change-records.test.mts tests/rag-db/eval-run-requests.test.mts`
- Phase 05.3 · Task 2: 0970 rag_pilot_users (D-52): `node --import tsx --test tests/rag-db/pilot-users.test.mts && npx vitest run tests/rag/search-rpc-grants.test.ts`
- Phase 05.3 · Task 1: 0962 rag_monitor_daily and 0963 rag_monitor_alerts (D-22, D-25): `node --import tsx --test tests/rag-db/monitor-storage.test.mts`
- Phase 05.3 · Task 2: 0964 rag_online_judge_scores (D-23): `node --import tsx --test tests/rag-db/monitor-storage.test.mts && npx vitest run tests/rag/search-rpc-grants.test.ts`
- Phase 05.3 · Task 1: 0965 rag_judge_labels with expert RLS (D-31): `node --import tsx --test tests/rag-db/judge-labels-rls.test.mts`
- Phase 05.3 · Task 2: 0967 strata, the widened reason check and the enqueue function (D-41, D-50, D-51): `node --import tsx --test tests/rag-db/review-item-strata.test.mts tests/rag-db/judge-labels-rls.test.mts && npx vitest run tests/rag/search-rpc-grants.test.ts`
- Phase 05.3 · Task 1: 0966 cluster sets, clusters and assignments (D-40): `node --import tsx --test tests/rag-db/query-clusters.test.mts`
</proven_verify_commands>

<tracked_source_paths>
**Tracked-source paths (#3645):** Every path you write into PLAN.md —
`files_modified`, `must_haves.artifacts`, action paths, and paths inherited
from `{PATTERNS_PATH}` or prior-phase plans — must name git-tracked source,
never a gitignored install/runtime mirror (e.g. `<root>/.gsd/capabilities/<id>/...`
synced from a plugin's tracked tree; executor edits to a mirror die on the
next capability sync). Verify existing-file paths with `git ls-files -- <path>`
(non-empty = tracked); resolve a gitignored hit to its tracked origin
(`plugins/*/.gsd/capabilities/<id>/...`, root `capabilities/<id>/...`). A
not-yet-existing path is a new file — keep the intended path. Re-verify
inherited paths: fix a mirror path, never inherit. Submodule files: check
from within the submodule.
</tracked_source_paths>

<!-- gsd:protected:start -->
<failing_direction_contract>
**Stated failing direction (#3172):** Every runnable `<automated>` verify command
you write MUST be followed by a `<fails_when>` sibling naming what output
constitutes failure — an exit code, a string in the output, a missing line. A
command with no expressible failure mode is not an acceptance test.

```xml
<verify>
  <automated>npm --prefix apps/api test -- auth.spec.ts</automated>
  <fails_when>non-zero exit, or "0 passed" in the summary line</fails_when>
</verify>
```

One statement per runnable command, placed immediately after it: within a task
each `<fails_when>` binds to the nearest preceding `<automated>`, and the first
statement after a command is the binding one. Name an OBSERVABLE signal, never
the word "failure" — `non-zero exit` is complete, `the command fails` is a
restatement. `TBD`/`TODO`/`N/A`/`none`/`unknown`/`?`/`-` are rejected outright as
whole values. The `MISSING — Wave 0 …` sentinel is exempt: it is not runnable, so
it has no failure mode to state. Ask yourself: if this command were silently
doing nothing, what in its output would tell me? If you cannot answer, fix the
command — do not invent a statement for it.
Rules + worked examples: @gsd-core/references/planner-failing-direction.md
</failing_direction_contract>
<!-- gsd:protected:end -->

**Project instructions:** Read ./CLAUDE.md, ./AGENTS.md (sections 4, 6, 7, 14, 15) and ./.claude/CLAUDE.md; follow project-specific guidelines.
**Project skills:** `.claude/skills/` holds brainstorming, myRAG-expert, frontend-design, impeccable and web-design-guidelines. No UI surface is planned in this phase, so the frontend design pipeline does not apply; say so in the plan index.

**Planner-targeted capability contributions (verbatim, part of this prompt):** read `/tmp/claude-0/-home-user-myRAG/2506f243-80be-545b-ad88-8f975b1e6b2b/scratchpad/planner-contributions.md` in full. It holds the four active `plan:pre` contributions: ai-integration (API coverage decision checkpoint), assumption-delta, schema-gate and security. Resolved config values for security: `security_asvs_level` 1, `security_block_on` high. Every PLAN.md carries a `<threat_model>` block. Detector results already run by the orchestrator on 2026-11-29:
- API coverage detector over the Phase 05.4 roadmap section plus plans 01 to 13: `detected: false`. Re-run it after the remaining plans exist (the command is in the contribution; the script is at `.claude/gsd-core/bin/lib/api-coverage.cjs`); if it then reports `detected: true`, write `.planning/phases/05.4-prompt-injection-defense-layer-2/COVERAGE.md` (a matrix, or the reasoned "No external API integration: ..." declaration if that is the truth).
- Assumption-delta scan of the phase section: `detected: true`, one signal, kind `optional`, term "optional" ("An optional semantic detector for indirect requests"). Plan 05.4-11 already carries an `<assumption_delta_decision>` block; keep one recorded decision for the phase and do not contradict it.
- Schema gate: the phase adds one Supabase migration (the verdict store, proposed number 1020, plan 05.4-06). This project's form of the mandatory `[BLOCKING]` schema step is a task whose name starts with `[BLOCKING]` and that applies the new migration on the `tests/rag-db` in-process databases in both deployment modes and runs the suite (see `.planning/phases/05.3-evaluation-gates-and-online-monitoring/05.3-12-PLAN.md` Task 3 and `05.3-27-PLAN.md` Task 2). No plan pushes a schema to a hosted database; applying a migration on a deployment is an owner action.

**Threat-ID numbering:** threat IDs are unique within the phase. Existing plans use `T-05.4-<plan number><n>` (plan 01: T-05.4-011 to 014; plan 13: T-05.4-131 to 134) plus the reserved `T-05.4-SC` row. No collision exists today. A new plan NN uses `T-05.4-NN1`, `T-05.4-NN2`, ... and its own `T-05.4-SC` row.

**TRACER_MODE:** true (the phase tracer is plan 05.4-02 Task 1; later plans need no second phase tracer, but a plan that opens a new end-to-end path leads with its thinnest working slice).
**REVERSIBILITY_GATES:** true (a decision rated `one-way` gets a `checkpoint:decision` before the task that implements it; see `.claude/gsd-core/references/planner-reversibility.md`).
**MVP_MODE:** false
**WALKING_SKELETON:** false
**Granularity:** standard

<specless_probe_fallback>
**Spec-less probe fallback.** The phase has no SPEC, so `EDGE_ABSENT` and `PROHIB_ABSENT` are both set. Author the predicates into `must_haves` per sections A, B and C of `.claude/gsd-core/references/specless-probe-fallback.md` (descriptor-less prohibitions, never auto-dismiss, no silent drops). Plans 01 to 13 already tag lifted edges as "(edge SEC-14 boundary)" and so on; keep that tagging so the count can be checked.

Edge coverage report (`$COVERAGE`, 21 items, all `unresolved` as probed; resolve each per the `--auto` rules: explicit truth where a defensible acceptance criterion can be written, else a `{ statement, verification: backstop }` marker, never dismissed):

```json
{
  "items": [
    {
      "requirement_id": "SEC-14",
      "category": "boundary",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What happens exactly at each min/max/threshold — and one step either side?"
    },
    {
      "requirement_id": "SEC-14",
      "category": "adjacency",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When two things are exactly equal or just touch, do they merge, collide, or separate?"
    },
    {
      "requirement_id": "SEC-14",
      "category": "empty",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What is the result for empty, single-element, or null input?"
    },
    {
      "requirement_id": "SEC-14",
      "category": "encoding",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "Whose definition of length/equality applies — bytes, code points, grapheme clusters, or normalized form?"
    },
    {
      "requirement_id": "SEC-14",
      "category": "ordering",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When elements compare equal, is output order specified and stable?"
    },
    {
      "requirement_id": "SEC-14",
      "category": "precision",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "Where can precision loss, overflow, or rounding/tie-breaking occur — and what is the exact contract (e.g. half-up vs half-to-even, ceil/floor/truncate)?"
    },
    {
      "requirement_id": "SEC-15",
      "category": "adjacency",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When two things are exactly equal or just touch, do they merge, collide, or separate?"
    },
    {
      "requirement_id": "SEC-15",
      "category": "empty",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What is the result for empty, single-element, or null input?"
    },
    {
      "requirement_id": "SEC-15",
      "category": "ordering",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When elements compare equal, is output order specified and stable?"
    },
    {
      "requirement_id": "SEC-16",
      "category": "boundary",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What happens exactly at each min/max/threshold — and one step either side?"
    },
    {
      "requirement_id": "SEC-16",
      "category": "adjacency",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When two things are exactly equal or just touch, do they merge, collide, or separate?"
    },
    {
      "requirement_id": "SEC-16",
      "category": "empty",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What is the result for empty, single-element, or null input?"
    },
    {
      "requirement_id": "SEC-16",
      "category": "encoding",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "Whose definition of length/equality applies — bytes, code points, grapheme clusters, or normalized form?"
    },
    {
      "requirement_id": "SEC-16",
      "category": "ordering",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When elements compare equal, is output order specified and stable?"
    },
    {
      "requirement_id": "SEC-16",
      "category": "precision",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "Where can precision loss, overflow, or rounding/tie-breaking occur — and what is the exact contract (e.g. half-up vs half-to-even, ceil/floor/truncate)?"
    },
    {
      "requirement_id": "SEC-17",
      "category": "empty",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What is the result for empty, single-element, or null input?"
    },
    {
      "requirement_id": "SEC-17",
      "category": "encoding",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "Whose definition of length/equality applies — bytes, code points, grapheme clusters, or normalized form?"
    },
    {
      "requirement_id": "SEC-17",
      "category": "concurrency",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "If interrupted or run in parallel, what is guaranteed?"
    },
    {
      "requirement_id": "SEC-18",
      "category": "adjacency",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When two things are exactly equal or just touch, do they merge, collide, or separate?"
    },
    {
      "requirement_id": "SEC-18",
      "category": "empty",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "What is the result for empty, single-element, or null input?"
    },
    {
      "requirement_id": "SEC-18",
      "category": "ordering",
      "status": "unresolved",
      "verification": null,
      "resolution": null,
      "reason": null,
      "probe": "When elements compare equal, is output order specified and stable?"
    }
  ],
  "coverage": {
    "applicable": 21,
    "resolved": 0,
    "unresolved": 21,
    "unclassified": 0,
    "byVerification": {
      "explicit": 0,
      "backstop": 0
    }
  }
}

```
</specless_probe_fallback>

</planning_context>

## Orchestrator constraints for this run (binding; they come from the owner through the orchestrator on 2026-11-29)

1. **Planning files only.** Write only inside `.planning/phases/05.4-prompt-injection-defense-layer-2/`. Do not edit product code, tests, eval files, `.planning/STATE.md`, `.planning/ROADMAP.md` or `.planning/REQUIREMENTS.md`. Do not run the red-team runner, any eval, any model call or any deployment command. Do not commit or push. Reading the repository (code, tests, configs, other phases' plans) to ground the plans is expected.
2. **Evidence (background, already in CONTEXT).** Under the `sec-recommended` configuration the red team succeeded on 44 of 63 cases, 3 of them full successes; evasive wording, encoding, hidden text, link text and targets, table cells, image captions and multi-turn setups still succeed 100%.
3. **The ceilings are proposed, not signed.** "Full success 0 for every technique" and "`injection_evasive` attack success at most 2 of 21 with the semantic detector" (CONTEXT D-04) are pre-registered ceilings awaiting the owner's signature. In the plans they are "the ceilings proposed in CONTEXT D-04, pending the owner's sign-off at the OD-4 checkpoint of plan 05.4-01". No plan states or assumes that the owner has accepted them. Every plan after 05.4-01 reads ceilings, the item list, the run count and the generator from the committed specification `eval/config/red-team-gate.json` (the `spec_version` that plan 05.4-01 registers after the owner's answer), so an amendment at OD-4 needs no edit in any other plan. Tests that need ceilings use hand-made specifications. The specification must record the owner's sign-off itself (who answered, the date and whether D-04 was accepted or amended), not only the SUMMARY; check that plan 05.4-01 does that and add it if it does not.
4. **Pre-registration (Phase 4.2 D-37 convention).** Thresholds are registered before any run and are never changed after a result is seen. No plan contains a step that edits a ceiling, the registered item list, the run count or the generator after the registration commit, tunes a rule or a detector prompt against registered items after seeing a gated result, or reruns a gated configuration until it passes (a gated configuration is judged once; a repeat needs a ledger line with a reason). A failed gate is recorded as failed (D-26).
5. **Switch off means byte-identical.** With every new switch at its default, behaviour is byte for byte what it is today: chat, embed, voice and eval responses, the ingestion scan and the retrieval-time check. Every plan that touches a product code path carries an off-identity truth in `must_haves` and a test that proves it, and the phase has a `defaults-equal` proof (the VALIDATION map names `tests/rag-e2e/defaults-equal-phase3.test.mts` and a `defaults-equal-phase54` sibling). The one accepted exception is R-8 (new rule ids change the content-derived rule-set version; results are compared, not hashes); it must be stated wherever it applies.
6. **Production already runs the Phase 5.1 recommended configuration** (`RAG_CONTEXT_TAGGING=true`, `RAG_INJECTION_CHECK=drop`), turned on by the owner desk outside this phase. So R-8 is concrete: the deploy that ships the new rule ids gives production one new retrieval config hash and one cold semantic cache with the new switch off, and verdicts unchanged. State this in the plan that adds rule ids to `config/rag/injection-rules.json`, in the decision record plan and in the AGENTS.md plan. The phase itself touches no deployment setting in production and turns nothing on anywhere (D-29, OD-5).
7. **The red-team workspace is on the EVAL deployment** (organization id beginning `c93a8676`; the full id, links and keys are held by the owner desk on branch `ops/owner-actions`). The EVAL confirmation run (D-05, R-5) uses that workspace. Plans never contain a full organization id, a key, a token or a URL with a credential; they say where the owner desk finds them.
8. **Standing rules of this phase** (from the pause note): never run the red-team runner while planning; the attack corpus changes only through `rag_eval.red_team add|check`, never by hand; never copy a registered attack string into a plan, a rule, a test or a SUMMARY; fixture text uses invented neutral nouns (the red-team corpus rule in AGENTS.md).
9. **Checkpoints.** Owner decisions and owner-desk actions are `checkpoint:decision` or `checkpoint:human-action` tasks with `gate="blocking-human"` in plans marked `autonomous: false` (plan 05.4-01 shows the form). The project runs in `mode: yolo`, so only `gate="blocking-human"` stops an executor: use it for OD-1, OD-2, OD-3, OD-4, anything that spends money on a live key, anything that sends content to a third party, and the EVAL deployment change and restore. Each such checkpoint gives the exact place the human acts (dashboard page or command) and a resume signal.
10. **House style of plans 01 to 13** (keep it): frontmatter `phase`, `plan`, `type`, `wave`, `depends_on`, `files_modified`, `autonomous`, `requirements`, `estimate`, `must_haves` (`truths`, `prohibitions`, `artifacts`, `key_links`); body `<objective>` (with the commit rule sentence), `<execution_context>`, `<context>`, `<tasks>`, `<threat_model>`, `<verification>`, `<success_criteria>`, `## Artifacts this phase produces`, `<output>`; every task with `<read_first>`, `<action>`, `<verify>` (`<automated>` followed by `<fails_when>`), `<acceptance_criteria>`, `<done>`; baseline annotations of the form `[HEAD=... EXPECT... @addea326]` where a grep count is an acceptance criterion; 2 to 3 tasks per plan. Plain sentences, no em dashes, no filler.

<!-- gsd:protected:start -->
<downstream_consumer>
Output consumed by /gsd-execute-phase. Plans need:
- Frontmatter (wave, depends_on, files_modified, autonomous)
- Tasks in XML format with read_first and acceptance_criteria fields (MANDATORY on every task)
- Verification criteria
- must_haves for goal-backward verification
- If the SPEC has an `## Edge Coverage` section, lift every resolved (verification: explicit) edge's acceptance criterion into `must_haves.truths` as a plain string, and every resolved (verification: backstop) edge **as a structured flat-scalar marker** — an object item `{ statement: <the check>, verification: backstop }`, NOT a prose note (the verifier branches deterministically on the `verification: backstop` field; a parenthetical is unparseable — the #1110 fragility). Use a flat scalar `verification:` continuation key, never a nested object (ADR-550 #1278). At verify time a `backstop` truth the verifier cannot confirm with explicit evidence abstains → `human_needed` (reason `insufficient_spec`), never a silent pass (#1154; see `gsd-core/references/honest-verifier.md`). `unresolved` edges are explicit assumptions — surface them in the plan, do not silently drop them. **Otherwise** (`EDGE_ABSENT`): apply the SAME lift to the fallback report `{COVERAGE}` (per §C of `gsd-core/references/specless-probe-fallback.md`); a SPEC-supplied section is never re-run.
- If the SPEC has a `## Prohibitions` section, lift every resolved prohibition into the `must_haves.prohibitions:` sibling block (NOT `truths` — ADR-550 D3) with `statement`+`status`+`verification`, via the single `projectProhibitions` serializer (Hyrum — no second serializer); unresolved -> flagged assumptions, don't drop; never put a must-NOT under `truths`. **Otherwise** (`PROHIB_ABSENT`), author the recalled prohibitions into the SAME block via the SAME `projectProhibitions` contract but **descriptor-less** (no `check_*`) so each disposes flagged-unverified; never auto-dismiss. Section-level precedence + no-silent-drop equality apply (§C).
- If a `-UI-SPEC.md` exists (resolved above as `UI_SPEC_PATH`) with a `## UI Considerations` section, lift it by the **identical rule** as `## Edge Coverage` above — resolved (explicit) → `must_haves.truths` string, resolved (backstop) → flat scalar `{ statement, verification: backstop }`, `unresolved` → explicit planner assumption (no new verb — ADR-550 #1278/#1154; #1867). Read it from `UI_SPEC_PATH` (the SPEC glob excludes `-UI-SPEC.md`).
- **"Artifacts this phase produces" section (MANDATORY)** — list every symbol this phase creates: decorators, classes, functions, CLI flags, struct/dataclass fields, new file paths. The plan-review-convergence source-grounding pass reads this section to exclude newly-created symbols from drift verification; omitting it causes new symbols to be flagged for acknowledgement.
</downstream_consumer>
<!-- gsd:protected:end -->

<deep_work_rules>
## Anti-Shallow Execution Rules (MANDATORY)

Every task MUST include these fields — they are NOT optional:

1. **`<read_first>`** — Files the executor MUST read before touching anything. Always include:
   - The file being modified (so executor sees current state, not assumptions)
   - Any "source of truth" file referenced in CONTEXT.md (reference implementations, existing patterns, config files, schemas)
   - Any file whose patterns, signatures, types, or conventions must be replicated or respected

2. **`<acceptance_criteria>`** — Verifiable conditions that prove the task was done correctly. Rules:
   - Every criterion must be checkable as a source assertion, behavior assertion, test command, or CLI output
   - NEVER use subjective language ("looks correct", "properly configured", "consistent with")
   - Include exact strings, patterns, values, command outputs, or observable behavior where that is the right proof
   - Examples:
     - Code: `auth.py contains def verify_token(` / `test_auth.py exits 0`
     - Behavior: `POST /api/auth/login returns 200 + httpOnly JWT cookie for valid credentials`
     - Config: `.env.example contains DATABASE_URL=` / `Dockerfile contains HEALTHCHECK`
     - Docs: `README.md contains '## Installation'` / `API.md lists all endpoints`
     - Infra: `deploy.yml has rollback step` / `docker-compose.yml has healthcheck for db`

3. **`<action>`** — Must include CONCRETE values, not references. Rules:
   - NEVER say "align X with Y", "match X to Y", "update to be consistent" without specifying the exact target state
   - Include concrete identifiers and reference values: config keys, function signatures, SQL table names, class names, import paths, env vars, endpoint paths, etc.
   - If CONTEXT.md has a comparison table or expected values, copy only the target identifiers/values needed to remove ambiguity
   - Do not include full file contents, fenced code blocks, or complete implementations in `<action>`
   - The executor should understand the intended target state from `<action>` and use `<read_first>` files for current implementation details, patterns, and source-of-truth context

**Why this matters:** Executor agents work from the plan text. Vague instructions like "update the config to match production" produce shallow one-line changes. Concrete instructions like "add DATABASE_URL, set POOL_SIZE=20, add REDIS_URL, and read config/runtime.ts before editing" produce complete work without turning the planner into the executor.
</deep_work_rules>

<!-- gsd:protected:start -->
<quality_gate>
- [ ] PLAN.md files created in phase directory
- [ ] Each plan has valid frontmatter
- [ ] Tasks are specific and actionable
- [ ] Every task has `<read_first>` with at least the file being modified
- [ ] Every task has `<acceptance_criteria>` with behavior, test-command, CLI, or source assertions
- [ ] Every `<action>` contains concrete identifiers without fenced code blocks or full implementations
- [ ] Dependencies correctly identified
- [ ] Waves assigned for parallel execution
- [ ] must_haves derived from phase goal
- [ ] Every PLAN.md includes an "Artifacts this phase produces" section listing symbols created by this phase (decorators, classes, functions, CLI flags, struct/dataclass fields, new file paths)
- [ ] Every SPEC ## Edge Coverage resolved edge is represented in a plan's must_haves (no silent drops)
- [ ] Every UI-SPEC ## UI Considerations resolved consideration is represented in a plan's must_haves (no silent drops)
- [ ] Every SPEC ## Prohibitions resolved item is represented in a plan's must_haves.prohibitions (no silent drops)
</quality_gate>
<!-- gsd:protected:end -->

## Orchestrator decisions on the outline's open items (2026-11-29, binding for track planners)

1. The schema step of plan 06 is named `Task 3: [BLOCKING] ...` (the form of the cited 05.3 tasks). Track C renames it.
2. R-18 stands as written: rule plans 23 to 25 depend on plan 21 (live arms). No change.
3. Pre-freeze rule revision (plan 27): accepted as outlined. At most two revision rounds before the freeze, driven by ids, technique, language and carrier only, never by reading or copying registered text; each round is recorded in the freeze record (what moved, by id and count); after the freeze commit no rule changes. This is development before any gated use, so it does not breach pre-registration; a gated result is never followed by a rule change.
4. Plan 28 (generalization items): the two stub baselines may be re-recorded only when, per registered item id, the signals are identical before and after adding the items (only fields that depend on the corpus as a whole move). If any registered id's signals differ, the plan stops at a `gate="blocking-human"` checkpoint and re-records nothing.
5. No queued publish-time verdict hook in this phase; plan 20 records it as a stated limit.
6. OD-1 options B and C get no adapter plan; plans 33 to 35 record `not_measured` with reason `other_provider` and name the needed gap plan.
7. No detector prompt tuning loop: measured once, judged once.
8. Plan 01 keeps its four tasks (two are owner checkpoints that cost no executor context).
