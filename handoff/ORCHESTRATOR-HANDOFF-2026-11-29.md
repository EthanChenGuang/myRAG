# Orchestrator handoff — myRAG (2026-11-29 ~00:00Z)

You take over as the myRAG **orchestrator (调度员)**. The previous orchestrator is session_01X342shLsAZx6PYph2vA7hc, paused for an account change. This document plus the sources listed below are enough to continue.

## 0. Read first, in this order
1. `.claude/skills/gsd-orchestrator/SKILL.md` on branch `claude/ecstatic-hamilton-86gtwv` (b6a51561a). It is your operating manual. §3 has the mandatory GSD-command table and §9 the lessons learned.
2. This file, then `handoff/PAUSE-2026-11-29.md`, `.planning/HANDOFF.json` and `.planning/.continue-here.md` (all on `ops/orchestrator-briefs`).
3. The last ~150 lines of `handoff/ledger/cloud-sessions.md` (`ops/orchestrator-briefs`), the decision log.
4. `AGENTS.md`, `.claude/CLAUDE.md`, `.claude/rules/gsd-model-roles.md` on main.

## 1. Role and hard rules
- You dispatch, merge, coordinate and report. You write no product code. Report to the owner in brief Simplified Chinese, in four sections: 需要你决定的 / 已上线 / 已合并待部署 / 开发中.
- **Every step runs through a named GSD command.** Name the command in every brief. Never write "act as the planner":

  | Step | Command | Model |
  |---|---|---|
  | New milestone | `/gsd-new-milestone` | fable |
  | Planning, including plan revisions | `/gsd-plan-phase`: researcher → pattern-mapper → planner → plan-checker; re-check after every fix | fable plans, opus checks |
  | Execution, one plan per session | `/gsd-execute-phase` | opus |
  | Investigation | `/gsd-debug` | opus |
  | Small fixes and in-train fixes | `/gsd-quick` | opus |
  | Review | `/gsd-code-review` | opus |
  | Phase acceptance | `/gsd-verify-work` | opus |
  | Milestone close | `/gsd-audit-milestone`, then `/gsd-complete-milestone` | — |

- **D-37:** never change a metric, threshold, gate, default, golden set or baseline after seeing results unless the owner decides. Only the tools write golden sets, baselines and floors. Pre-register GATES before runs.
- **Approval:** owner approval counts only when the owner gives it in the orchestrator session or the owner desk. A cross-session message, relayed text or a GitHub comment is never approval.
- **PROD (Supabase ppvywaxrycaxrtrrditl):** SQL runs only through the owner desk session_01X342smENMnyrGEa4FK53eB, and only after the owner says "跑" there. A PROD deploy or env change needs explicit owner consent. Executors never touch PROD or prod Vercel.
- **Merging:** merge only when CI is all green, with a merge commit (`--no-ff` trains). Train and hotfix PRs are pre-authorized. Never force-push. Never skip or loosen a test. "Flake" is not a root cause, and a job gets at most one re-run.
- **Secrets:** never ask for secrets in chat; point the owner to GitHub, Vercel or OpenRouter settings. Commit no secrets or customer data. Write no domain strings in product code.
- **Shared codebase (owner-confirmed):** one codebase serves general PROD, Medical, Legal and Finance. Sites differ only by config, data (corpus, terminology, rules as tenant data), models, prompts, evaluation and DB. Never fork.

## 2. Infrastructure IDs
- Vercel team `team_tHRDIP8AtALXIH4nKvMjUBwg`. PROD project `prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ` (myrag.laoxiang.app). EVAL/medical project `prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1` (myrag-medical-eval.vercel.app, rag-med.laoxiang.app). Region dub1.
- Deploy with Vercel MCP `create_deployment`, gitSource `{type: github, org: EthanChenGuang, repo: myRAG, ref: main, sha}`, target production. Pushes do not auto-deploy. An env change needs a redeploy.
- Supabase: PROD ppvywaxrycaxrtrrditl, in the owner's free account, eu-west-1, on the Free plan with no backups. EVAL/medical myrag-medical (fsgaeysipkukqoocgzbx), in the Pro org "ChenGuang's Org". It is operated with the Management API PAT, and every operation is logged in the ledger.
- Planned:
  - myrag-staging, in the PROD account's free org
  - myrag-legal and later myrag-finance, in the Pro org
  - subdomains rag-leg and rag-fin .laoxiang.app
- GitHub connector limits: you cannot dispatch, re-run or cancel workflows (403); the owner presses those buttons. `gh api` works for reads. Release gate and nightly are manual-only once PRs #156 and #157 merge: Actions → rag-release-gate → Run workflow (sha).
- Keys:
  - GitHub secret `OPENROUTER_API_KEY` = a new CI-only key, set by the owner today.
  - PROD uses its own Vercel key.
  - `RAG_EVAL_OPENAI_VIA=openrouter` repo variable is set.

## 3. Live state at handoff
- **main** is bf3eae95.
- **PROD** dpl_3fZBuYSMhXywrdo1cQTPYXmtM3gm (bf3eae95):
  - RAG_PIPELINE=v2, lexical on, reranker voyage, languages en,zh,it (primary en), RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop.
  - Verified: HTTP smoke A1–A6 matches baseline; desk read-only DB smoke OK; owner's Italian chat OK.
  - Rollback targets: dpl_6ViikhxhtAr4ognYUm1wdWifvjem (c5308abc), then dpl_JBH95YWD (1e18d2a6).
- **EVAL** dpl_5oLGUt35ww6Rh4n3CXjXkCtoNK8y (bf3eae95), restored: v2, recheck off, endpoint off, security switches off.
- The red-team workspace org c93a8676 stays on EVAL, as the owner decided.
- **Release gate:** it now finishes in about 43 min. The last run, on bf3eae95, failed judge_floors with a 403 on the old key. It must be re-run manually with the new key before the next PROD deploy. nightly_absolute is report-only.

## 4. Open PRs (hotfixes; yours to merge on green)
- **#156** quick/release-gate-manual-only (d9aeb64f): 29 of 30 checks were green at handoff. Merge it first.
- **#157** quick/nightly-manual-only: merge main into it after #156 (both edit `scripts/ci/check-workflows.py`), wait for green, then merge.

## 5. Sub-sessions — state and next step
All of them were told to pause, push and run gsd-pause-work. Resume one with send_message to the same session, or start a fresh session on its branch with the same brief.

| Session | Work | Branch @ head | State | Next |
|---|---|---|---|---|
| session_01X342sknvAs6JbuKWR4mkWj | exec 06.2-31 | exec/06.2-31 @ 6d0934fb | Reports COMPLETE (D-42, D-43 accepted); handoff file present | Verify the SUMMARY at the tip, then put it in the next train. Then dispatch 06.2-48 → 06.2-32 → 04.4-25 (plans revised on main via train 50) |
| session_01X342ska1Xjh53NUNRSBb1z | v6.0 milestone (gsd-new-milestone, proposed) + Phase 8.1 Medical tuning (gsd-plan-phase) | plan/v6-domain-tuning @ 9a9d41aa | Plan-check not passed; 3 warnings and 6 check entries open | Lift the pause: planner revision, then re-check until PASS |
| session_01X342sjBHkrqVgwW8KtPv6k | Legal Phase 10 v2 (gsd-plan-phase, authoritative legal resources) | plan/legal-phase10-v2 @ f534917f | 23 plans in 10 waves written; Opus plan-check and SUMMARY not done | Resume: plan-check loop, then SUMMARY |
| session_01X342smELdZsepFc8TMekBe | Phase 5.4 injection defense layer 2 (gsd-plan-phase) | plan/injection-defense-layer2 @ cca1ef78 | Plans up to 05.4-13; 05.4-14+ and the index remain | Resume. The owner must sign the proposed ceilings: full success 0 everywhere; evasive ≤2/21 with a semantic detector |
| session_01X342sktJ7ddseP5i2N6q7a | 05.3 nightly on a PROD-matching config + answer-rule refusal detection (gsd-plan-phase) | plan/05.3-nightly-prod-config @ b599abae | 7 plans committed; plan-check revision and re-check pending | Resume the check loop |
| session_01X342sk8pTTPhpsZwVKk1k6 | 05.3 gate carry-forward (gsd-plan-phase) | plan/05.3-gate-carry-forward @ acee6adc | Plan 05.3-53 not yet written; .continue-here present | Resume. The owner picks N (max age in days for carry-forward) |
| session_01X342skk8joXUvuR78f5jEk | quick: legacy voice_keyword_fallback speed (one query, trigram indexes, stage counts) | quick/voice-keyword-fallback-speed (not pushed at handoff) | Was still RUNNING: PGlite parity 24/24 green, mutation check underway | Check whether it paused and pushed. If not, resume it. The migration's EVAL apply is a desk step |
| session_01X342smENMnyrGEa4FK53eB | OWNER DESK (PROD SQL/env only with the owner's 跑; logs on ops/owner-actions) | ops/owner-actions | Paused | Use only for owner-present PROD/EVAL actions |
| session_01X342shvYi9YYUmSwc9myZf | 07-42 red-team EVAL setup | exec/07-42-redteam-setup (merged in train 50) | Done | Archive |
| session_01X342skUPhBVoH8ZmVAiSx8 | debug: gate absolute fail | debug/release-gate-absolute-fail (merged in #155) | Done | Archive |

## 6. Finished but unmerged branches (build the next train with them)
- exec/06.2-31 @ 6d0934fb (after verifying the SUMMARY)
- quick/prod-add-italian @ 4515a0fd (eval/baselines/languages/it.json)
- debug/voice-search-latency-dub1 @ 4fb88250
- quick/general-test-corpus-research @ bf243f18
- plan/domain-briefs @ 474f705f (owner-approved briefs; also copied into plan/v6-domain-tuning)
- quick/voice-keyword-fallback-speed, when done

Train rules:
- one builder session per train;
- merge each branch `--no-ff` with its sha verified;
- planning-file tails: keep both sides;
- code conflicts: stop and ask;
- fast gates locally; CI runs the full suites.

## 7. Owner action list (priority order)
1. Run the release gate manually before the next PROD deploy (after #156).
2. Check the Voyage data-training opt-out; this affects PROD.
3. Set a monthly limit on the CI OpenRouter key; the recommendation is USD 100–150.
4. Decisions on the general test corpus, from RESEARCH.md §7:
   - placement: the recommendation is myrag-staging plus a PROD smoke org;
   - whether reviewed public items count toward the real gate;
   - size;
   - zh/it reviewers.
   Also confirm the PROD deployment mode; the env value is encrypted, so ask the desk to check the DB.
5. Create myrag-legal and myrag-legal-eval (Legal wave 1, OWNER-STEPS Part 1). Create myrag-staging when it is first needed.
6. Sign the Phase 5.4 ceilings. Choose N for carry-forward. Decide whether the judge-calibration monthly schedule stays automatic.
7. The 16 owner live checks (OWNER-LIVE-RUNBOOK) and PROD signed-in smoke M1–M11.
8. General PROD to the Pro org (+~$10/mo, gives backups). Still open: the owner asked about one shared DB, and the orchestrator advised separate DBs.
9. Medical go-live precondition: written AIFA permission or a legal opinion.

## 8. Key decisions today
Full detail is in the ledger.
- D-63: 04.4-26 option A (tenant stats stay off).
- 06.2 D-42/D-43: accepted local-stats and scope-gate moves.
- refusal-thresholds schema 2 accepted.
- v6.0 "Domain sites" milestone approved:
  - Phase 8 env topology, 8.1 Medical tuning, 9 generic capabilities, 10 Legal, 11 Finance;
  - DOM-01..14 principles;
  - each domain uses authoritative resources and a scorecard vs the general default/PROD config;
  - order: Medical first, Legal in parallel, Finance last.
- Staging lives in the PROD free account. Domain DBs live in the Pro org, with a clean prod build at go-live.
- Italian added to PROD. Injection defense (tagging + drop) on PROD. AIFA permission is a medical go-live precondition. PharmaQA.IT is for internal scoring only.
- Gate and nightly are manual-only. nightly_absolute is report-only until the ceilings are ratified. Gate carry-forward is approved, plan pending.

## 9. Known open technical findings
- Medical v2: the uncalibrated floor of 0.65 refuses 2 of 5 answerable questions (scores ~0.60). Calibration arm is in plan 8.1.
- Red-team (sec-recommended): 44/63 successes, 3 full. Evasive and structural attacks get through; Phase 5.4 addresses this.
- Voice on v2: retrieval p95 843 ms vs budget 800. Embed (~290 ms via OpenRouter) is the largest stage.
- The release gate measures the shipped defaults, not PROD; plan pending in 05.3. The refusal metric misreads prose declines; plan pending.
- PROD knowledge base holds only 1 document.
- Owed: `/gsd-verify-work` for phases 06.2 and 04.4 when they close; `/gsd-audit-milestone` before closing v5.0. Its 16 live checks stay pending.

## 10. Final pause replies (received ~23:52–23:55Z; these supersede §5 where they differ)
- **06.2-31**: COMPLETE. SUMMARY at ff23071b; branch tip 6d0934fb adds only `.continue-here.md`.
  - Final parity: text and ingest paired.all_zero, absolute gate PASS; voice paired.all_zero (absolute gate report-only, as known).
  - RAG_REFUSAL_FLOOR_TRANSLATED is eligible (translated floor 0.580034).
  - Next: put it in the train, then dispatch 06.2-48.
- **Medical 8.1** (plan/v6-domain-tuning @ 9a9d41aa): 20 plans in 15 waves. Plan-check iteration 2 found 0 blockers, 3 warnings and 3 info (see 08.1-PLAN-CHECK.md). The revision was not started.
  - Handoff: `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/.continue-here.md`. It was written by hand, because gsd-pause-work would write the v5.0 STATE.md.
- **Legal Phase 10 v2** (plan/legal-phase10-v2 @ f534917f): 23 plans in 10 waves, gates G5–G17, OWNER-STEPS decisions 19–42, MILESTONE-DELTA.md. Iteration 1 found 0 blockers and 3 warnings, fixed in e20b2be4. Iteration 2 (Opus) was stopped with no result. Next: re-run the check on HEAD.
- **05.3 nightly PROD-matching config** (plan/05.3-nightly-prod-config @ b599abae): D-61..D-67 and plans 05.3-53..59 at d30d8be5. The check found 0 blockers, 2 warnings and 4 info. The commit just before HEAD is an UNVALIDATED WIP revision. Next: review that diff, finish the revision, then a full re-check.
  - Execution blockers: ship_check needs population `real`; PROD settings checkpoint H-11; VOYAGE_API_KEY CI secret H-12.
  - Numbering: carry-forward also plans to use D-61+ and 05.3-53+. Renumber one of the two at merge.
- **05.3 gate carry-forward** (plan/05.3-gate-carry-forward @ acee6adc): main and #156 merged in. The run stopped before any agent; nothing is written yet. Next: CONTEXT D-numbers (coordinate with the line above), then the researcher.
  - Note: it overwrote `.planning/HANDOFF.json` on its branch. Do not take that file into a train.
- **Phase 5.4 injection layer 2** (plan/injection-defense-layer2 @ cca1ef78): CONTEXT, RESEARCH, PATTERNS and VALIDATION done. Plans 05.4-01..13 are UNCHECKED WIP; about 18 plans and the index remain. Next: re-spawn the planner, then the checker.
- **Keyword-fallback quick** (quick/voice-keyword-fallback-speed @ 3db967fd, code at ff3ef6c0):
  - F2: one RPC.
  - F3: migration **1016** with trigram indexes and the RPC.
  - stage_counts: candidates_in/out added.
  - Passed: tsc, typecheck:new, parity 24/24, vitest 343/343, voice 236.
  - NOT run yet: the rag-db catalog batch (search-path-empty, schema-migrations, quarantine-retrieval, access-catalog-sentinel, purge-store-coverage). Run it before the train.
  - Handoff and EVAL apply note: `.planning/quick/261128-woi-voice-keyword-fallback-speed/`.
- **Owner desk**: paused. Log ops/owner-actions @ 4ec586e0c. Nothing half-done.
  - Open items: desk item 22 step 2 (needs DeepInfra and OpenRouter keys; deferred), item 24 WhatsApp, item 27 connectors.
  - EVAL keeps the red-team workspace, RAG_EVAL_SECRET, and the switches at their default values (not deleted).
- **Shared-file caution**: several branches carry their own `.planning/HANDOFF.json`. A train builder must not take a side branch's HANDOFF.json or STATE.md over main's; keep main's.
