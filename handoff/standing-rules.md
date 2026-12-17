# Standing rules from the user (2026-11-25 ~12:15Z) — add to every executor brief

> **PRIORITY OWNER RULE (2026-12-04, verbatim):** 「记住，使用 Anthropic API key 的时候，使用在网络环境里设置的这个环境变量的值。MYRAG_EVAL_ANTHROPIC_KEY」
> Whenever any session calls the Anthropic API, the key is the value of the environment variable `MYRAG_EVAL_ANTHROPIC_KEY` set in the network environment (owner's ~$200 credit). Never another Anthropic key, never OpenRouter for a step Anthropic can run. Never print, copy or commit the value. Every brief must carry this line.

- Do not dispatch executors for Phase 3.1.1, 4.1, 4.1.1, 5.1.1, 6.1 until the user confirms (revisions come via a separate planning PR). Phases 5, 5.1, 6, 7 continue.
- Brief line for any plan that may touch src/lib/rag/v2/stages/query.ts: "When you change the stage order in src/lib/rag/v2/stages/query.ts, leave a slot for Phase 4.1.1's terminology stage: after the parallel rewrite group and before semantic_cache. Do not order stages in a way that blocks inserting it there."
- Before editing .planning/REQUIREMENTS.md or .planning/ROADMAP.md beyond the progress table, tell the user first.

# Division of work confirmed by the user (2026-11-25 ~12:20Z)
- Planning session (branch claude/zen-dijkstra-slb9wy, session_01SEn5g5YcfR2BPFtLJqq4ed): plans 3.2, 4.2, 5.2, 6.2; revises 3.1.1, 4.1, 4.1.1, 5.1.1, 6.1 per the review report; lands via PRs to trunk; no code, no STATE.md.
- Me (orchestrator): dispatch executors, keep the execution ledger, merge trains, CI, live checks.
- The 9 phases (3.1.1, 3.2, 4.1, 4.1.1, 4.2, 5.1.1, 5.2, 6.1, 6.2) stay filtered in ready2.py BLOCKED_PHASES until BOTH: the matching planning PR is merged to trunk AND the planning session notifies me. Then remove only that phase from the filter and run it in ROADMAP dependency order.
- I never edit REQUIREMENTS.md or ROADMAP.md except the progress table.

# Merge policy from the user (2026-11-25 ~13:20Z): "每次如果测试通过的话，就请自动合并到 main branch 里面，通过 PR。"
- Cut each merge train from trunk (claude/ecstatic-hamilton-86gtwv), open its PR with base `main`.
- When all 8 pr-smoke checks are green, mark the PR ready and merge it through GitHub (merge commit, not squash), without asking again.
- Then bring trunk level with main (fast-forward; if trunk moved, merge main into trunk and push, no force).
- If CI is red: find the root cause and fix on the train branch; never merge red.

# Credentials (user, 2026-11-25 ~13:30Z)
- Whenever I ask the user for an API key, token or similar, include a direct clickable link to the exact page where they create or copy it (e.g. Supabase tokens: https://supabase.com/dashboard/account/tokens; Cohere: https://dashboard.cohere.com/api-keys; Voyage: https://dashboard.voyageai.com/organization/api-keys; Anthropic: https://console.anthropic.com/settings/keys), and for dashboard settings link the exact settings page. Then open the secure form; never ask for the value in chat.

# Cost (user, 2026-11-25 ~13:40Z)
- Avoid paid options. Pick the free solution first; only if nothing free works, ask the user whether to pay. For the leaked-password and backup items: free path chosen.
- Before production: take a backup (owner deferred on 2026-11-25).

# Domain neutrality (owner rule at the top of REQUIREMENTS.md, PR #47, 2026-11-25)
- Capabilities stay domain-agnostic. No product code, config default, prompt, lexicon, rule or Config UI copy may contain the quiz examples (travel/lodging limits, leave days, salaries, restaurants, VPN/password FAQs, branch names). New tests use neutral synthetic sentences; existing fixtures may stay.

# Phase 6.3 + Phase 7 delta (planning PR #50, 2026-11-25)
- Phase 6.3 (Source Deletion Sync & Purge) held. Phase 7 depends on it.
- Phase 7 outbox/adapter plans not yet run must leave room for DATA-24 purge records in the outbox and an always-on RET-14 source-of-truth recheck before rerank for Weaviate/Qdrant. Add this note to any Phase 7 outbox/adapter executor brief.

# PR #51 (2026-11-25): Phase 3.2.1 held. Chat-route prompt assembly: keep the question last, no provider-side truncation (RNK-08); in the brief template.

# Migration number blocks (planning session, 2026-11-25 15:08Z)
- 3.2: 0801-0811; 4.2: 0850-0899; 4.3: 0920-0939; 5.2: 0940-0959; 5.3: 0960-0979; 6.2: 0980-0999. My executors (Phases 5, 5.1, 6, 7, 3.1 fixes) must keep new migrations out of 08xx and 09xx.

# Phase 3.2 approvals (owner, 2026-11-25 ~15:10Z): "Approve plan: 36, 53, 65"
- 36: packages approved (python-docx 1.2.0, lxml 6.1.3, defusedxml 0.7.1, locked versions). Executor brief: record the approval as the checkpoint outcome and continue; stop if versions differ.
- 65: I apply 0801-0810 live myself via Supabase MCP when reached (verify per plan, log it).
- 53: proceed; real-world items (LlamaCloud key, scanned zh/it docs, terminal picker, native-speaker review) recorded as not done unless the owner provides them; never set native_review approved by script.
- (15:12Z) Owner re-confirmed: 'Approve requirements of plan: 36, 53, 65'. Treat all three checkpoints as owner-approved; for 53 still ask for the real inputs (with links) when the plan is reached; zh review can be done by the owner (native Chinese speaker); it review needs an Italian speaker or is recorded 'not reviewed'.

# Phase 3.1.1 released (PR #55, 15:16Z)
- Migrations 0440-0442 rebuild from 0425 bodies; if any later migration redefines rag_chunk_embeddings_guard or rag_reembed_*, stop and report.
- Plan 3.1.1-15 is the human checkpoint (live Voyage, live push of 0440-0442, activation decision); needs >=30 items per doc type from 5.1.1, else doc type pending.
- 06-32 brief MUST say: the semantic-cache key uses the retrieval-config hash computed after the binding legs are planned (3.1.1-09 puts the binding map into that hash).

# 16:16Z: Phase 5.1.1 RELEASED (PRs #57-#60) except 05.1.1-24 (needs 4.1.1). Human checkpoint 05.1.1-23. Migrations 0531-0535. 05.1.1-15 edits page.tsx/answer-metadata.ts/types/chat.ts.
# Phase 7 worker (session_01SEn5g96Hk8UZuW9yEJe9uH) holds 07-17,07-25,07-30,07-31,07-32,07-33 until its PR merges; I also hold 07-22,07-23,07-26,07-29 (not named as free).

# Token flow (owner, 2026-11-25 16:17Z) — TWO STEPS, never in one message:
1. Give the direct link and say what to create. Then STOP and wait.
2. Only after the owner says the token is ready, open the secure form (request_credential).
- 2026-11-25 (planning session): every phase the planning session releases runs as soon as its declared dependencies are on trunk; no separate go message. Phase 6.3 is released but gated on Phase 6 being complete (ready2 PHASE_GATES). 06.3-14 waits for 07-37 and 06.3-26 for Phase 4.3 (stop-and-report). Human plans: 06.3-24, 06.3-25, 06.3-26.
- Phase 4.2 released 2026-11-25 (PRs #70/#71); all plans wait for 04.1-12. 0803 exemptions/hold_publish are config, exempt from purge hooks.

## 2026-11-25 17:40 notes
- Phase 5.2 released (PR #75/#76): 40 plans, migrations 0940-0944; deps 5,5.1,5.1.1,3.2. Chat-route order 05->06->09->10->13->31. 05.2-15 T1 = owner decision D-91 (stop & ask). 05.2-39/40 human (live push after 0801-0810 and 0531-0535 live).
- Phase 5.2.1 released: 26 plans, migration 0950; 01-04 depend on 05.2-38. Chat-route order 14->18->21->26 (26 optional, last). 05.2.1-25 human.
- HOLD 07-18,07-19,07-20,07-48,07-49,07-52 until worker session_01SEn5g8qWVVc3pNBbQ4AFnJ says its PR merged.
- After 07-20 lands: plans adding a setting for a manifest-listed variable add manifest metadata only (no hand-written Config UI input). Tell 05.1.1-02 executor if it runs after 07-20.
- Phase 4.3 released (PR #78/#79): 38 plans, migrations 0920-0931. PGlite-fixture plans serialize within a wave. UI plans 41-46 need 3.2 UI hosts (rag-ui.js, data-queue-extras, scope-tag-picker.tsx). 04.3-53/54 human.
  STATE: 0920-0931 apply after 0703; rerunning <0920 => rerun 0920-0931; if 0802 lands after 0930, extend 0930 hybrid_search_chunks + recompute bind slot.
  Brief notes: 3.2 hybrid_search_translations takes p_access_keys/p_access_all; 4.2 lookup RPCs take p_access_keys/p_access_all + classify in tests/rag-db/access-catalog-sentinel.test.mts, rerun 0921 after 4.2; 5.1.1 rerun 0931; Phase 6 SemanticCache uses cacheAccessKeyPart(scope) + accessRpcArgs(scopeAccessFilter(scope)).
- HOLD 07-38,07-39 too (same worker PR).
- Phase 5.3 released (PR #80/#81): 52 plans, all after 05.1.1-22; migrations 0960-0976; 0976 ships rag_purge_hook_golden_items (inventory interplay with 6.3 per 5.3 index). Lang code 'und'. Re-check contracts vs 4.2 (PR #70) and 5.2 (PR #75). Human plans 05.3-49, 05.3-50 (H-1..H-10).
- PR #82 merged (efdffc31): 07-18/19/20/38/39/48/49/52 released; 07-38/39 depend on 04.3-03/04/07/16.
- Phase 6.2 released (PR #83/#84): 40 plans, migrations 0980-0983; deps 6, 6.1, 4.1.1; 06.2-25/31 wait 4.2; 06.2-09 (+23,29,30,35) wait 5.2 GEN-08. Human: 06.2-13 (owner approval fasttext-predict==0.9.2.4 SUS + lid.176.ftz CC BY-SA; orchestrator runs lock), 06.2-19, 06.2-33.
  Brief note: 06-46 keeps the scope_gate key 06.2-03 adds to eval/config/latency-budgets.json.
  Backlog: WhatsApp handler's /api/chat call has no session -> multi-tenant retrieval has no tenant scope.
- Phase 3.2.1 released: runs after 3.1.1 and its 3.2 deps. Planning session finished; all phases released.
- Owner decisions (PR #85, b782de2c): 05.2-15 T1 = FIX WhatsApp parser, proceed without stopping. 06.2-13 approved fasttext-predict==0.9.2.4 + lid.176.ftz (pinned SHA-256): orchestrator runs the lock when 06.2-13 comes up (still held for that). 5.3 H-3 = Vercel option B (owner does settings change). 4.3 A-10/13/16 confirmed. 6.3/4.2 worker will request holds.
- HOLD 06.3-23..26,28,29 and 04.2-15,21,23,32,39 until session_01SEn5g7a9EXwDVPfZrZtR3u PR merges.
- PR #86 merged (353b45af): 6.3/4.2 holds released; new 06.3-28, 06.3-29 (0729, RAG_SOURCE_PURGE_DAILY_CAP), 04.2-39 (RAG_EMBED_VERSION_SCOPE).
- OWNER RULE (2026-11-25 20:57): archive each executor session as soon as it finishes its plan (after verifying exec/<P> is pushed with SUMMARY) — don't wait for the train merge.
- 04.1-07 gate FAILED (not_flipped): 04.1-09/10/12 held pending owner decision D-13. Also: 03.2-16 adds 0814 (apply after 0803); 03.2-21 deploy sidecar before app.
- OWNER (2026-11-25 ~21:00): Phase 4.1 v2 gate failed -> 'Fix v2, then re-test'. Planning session session_01SEn5g8EMdjRjucm4PH8pUx writes 04.1 gap plans; 04.1-09/10/12 wait for re-run gate.
- PR #92 merged (2d2fa9ed): 04.1 gap plans 04.1-14 (w5), 04.1-16 (w5), 04.1-15 (w6), 04.1-17 (w7, re-run gate). 04.1-09/10/11/12 HELD until 04.1-17 records status flip (if not_flipped -> back to owner). Overlap: 04.1.1-05 vs 04.1-15 (v2/pipeline.ts) and 04.1-16 (run-eval.mts): second lands rebases.
- PROD SEARCH (2026-11-25 22:15): owner OK'd switching prod to v2+lexical, but found v2 strict would refuse (0.65 floor vs CV top 0.39) and legacy uploads have empty lexical_text. Decision: do NOT flip yet; relex live chunks now (agent), flip prod to v2 (RAG_PIPELINE=v2, RAG_LEXICAL_SEARCH=true, RAG_SUPPORTED_LANGUAGES/PRIMARY set) only after 04.1-17 gate passes. Also: legacy upload path doesn't build lexical_text -> future uploads need relex or unified ingest.
- QWEN DECISION (2026-11-25 ~22:40): live 20-question comparison FAILED pre-registered rule (MRR 0.875 vs 0.917; R@5 1.0 both). Stay on openai-3-small. Data: OpenAI answerable hit min 0.331, no-answer top1 max 0.236 -> RAG_LOW_THRESHOLD 0.30 separates them.

# Owner (2026-11-26 ~01:35Z, going to rest): "设计出来以后，不用我同意，就自动上线部署吧。我相信你，也给你权限。" + run ~10 parallel workers on other work + apply Supabase migrations where possible (owner can't click confirmations while away).
# Owner (2026-11-26 ~01:55Z): speed-up approved: rolling refill (keep 15 executors running, train every ~8-10 completions, stacked bases OK), targeted per-plan gates (full suite on trains), split CI ts job. Parallel = 15.
# Owner (2026-11-26 ~01:50Z): "全部工作都由你自主进行，不要问我了。哪怕有删除、delete job 这种危险工作，由你自主完成。" Full autonomy incl. deletions; still: never force-push, never touch secrets, never bypass the Supabase MCP confirmation channel, take a backup/snapshot note before destructive DB ops, log every destructive action here.
# Owner (2026-11-26 ~02:00Z): creating/changing environment variables (Vercel etc.) is also mine to do autonomously; don't ask.
# Owner (2026-11-26 ~02:00Z): no PR per change. Bundle related changes: executors -> exec branches -> merge train PR (~8-10 plans). My own ad-hoc fixes (UI, ops) also go onto branches folded into the next train; separate PR only for an urgent production fix. Speed first.
- (owner, repeated, 2026-11-26) Whenever asking the owner for a token / API key / any credential: always give the direct clickable URL where they create or copy it, in the same message as the request form.

## 2026-11-28 ~00:55Z: owner asleep; autonomous run (owner's words: 在保证质量的前提下，用最快的速度完成这个项目)

Allowed without asking:
- dispatch and execute plans, quicks and verifications;
- build trains;
- merge train and hotfix PRs into main when every CI check is green;
- deploy a myrag-medical-eval PREVIEW from main (the owner consented earlier).

Still requires the owner in person (queue these for the morning):
- prod Supabase SQL (connector switch plus owner desk);
- prod Vercel deploy;
- signatures and accepted risks;
- credentials;
- product decisions.

## Parallelism for batch jobs (owner, 2026-12-01 ~15:00Z)
- Owner, verbatim: 「以后类似的工作，能开更多的并行就开更多的并行。这一项就保持四个并发吧。」
- Future batch jobs of this kind (FT-DATA generate/filter/mine, eval batches, ingestion, similar API fan-out): plan them from the start with the highest concurrency the provider rate limits and the tool allow, written into the gates/config up front, so no mid-run amendment is needed.
- This does not change cost rules or start rules: spend caps, the < $3 / ≥ $3 rule, and per-step owner starts (D-38/D-39) still apply; the start phrase given to the owner names the concurrency.
- Watch the invalid/429 rate; if it rises materially, report it to the orchestrator.
- 08.1-15 step 3 (filter run 1) stays at concurrency 4.

## Fine-tune data rules (owner, 2026-12-01 ~20:00Z: 「好，写进规则」)
Every future fine-tune plan (medical re-runs, legal, finance) must build these in from the start; planners write them into PLAN/GATES, executors follow them:
1. Group near-duplicate documents before mining (near-dup clustering; for medical also by active ingredient / same product family; versions of one document). No negative may come from the positive's group.
2. Positive-aware margin: a negative must score clearly below the positive (relative margin, e.g. ≥ 5% below) and/or be sampled from a mid-rank window (e.g. ranks 30–100), not the very top. Set these for the corpus, not defaults.
3. Model review of negatives is mandatory, in two tiers: (a) pilot audit on a small run (200–300 queries, 50 sampled negatives) before any full-size spend; (b) if the audited false-negative rate exceeds the limit, judge ALL negatives with a model (cheap model such as Haiku first, escalate uncertain items to a stronger model), drop answerable ones, then re-audit with a fresh sample. Below the limit: no full review needed.
4. Train with false-negative-aware loss available (e.g. GISTEmbed-style guided in-batch masking) as a registered option.
5. Query generation prompts must ask for specific queries (product/drug name, dose, form, section) so that few passages answer them.
6. Pilot first: run the whole data pipeline (generate → filter → mine → audit) on a small slice and check it before paying for the full run.
- Spend rules, owner starts (D-38/D-39) and pre-registration still apply on top.
- 2026-12-02 OWNER RULE (verbatim): 「如果 Fable 模型没有了，用 Opus 模型替代。 如果 Fable 恢复了，继续使用 Fable。」 → Fable roles (planning/research/design) fall back to opus while Fable is unavailable; switch back when it resets. Fable session limit hit 2026-12-02 ~23:50Z, resets 2026-12-08 07:00Z. Sub-agents spawned by sessions also need model: opus instead of fable until then.
- 2026-12-03 OWNER: existing Anthropic key has only ~$20 left; no new Anthropic spend on it. Golden review starts only after owner gives NEW key (morning 12-03).
- 2026-12-04 OWNER RULE (verbatim): 「请确保能使用 Anthropic API 的就使用。我在网络环境里设置的那个 Anthropic API key，它里面有我的赠送的 200 美金的额度。能使用，它就一定使用它。」 → every LLM step (drafting, judging, checking, query LLM in eval) that can run on an Anthropic model uses the direct Anthropic key in the environment (MYRAG_EVAL_ANTHROPIC_KEY, ~$200 credit), not OpenRouter. Embeddings/rerank Anthropic does not offer stay as planned. Supersedes the 12-03 "no new Anthropic spend" line for this key. Spend caps and owner starts still apply.
- 2026-12-06 OWNER RULE (verbatim, typed in orchestrator session): 「Fable 模型的额度用光了，需要用 Fable 的时候用 Opus 替换。告诉你和你所有的子任务和新任务都这样做：需要用 Fable 的时候用 Opus 替换。」 → Every role that would use Fable (planning, research, design, fable arena/judge slots) uses opus instead, in the orchestrator, every child session, every sub-agent they spawn, and every new session. Fable 429 seen 2026-12-06, resets 2026-12-13 09:00Z (per 4vAPU). Note "planned on Opus (Fable at limit)" in the PLAN/SUMMARY.
  - Clarified 2026-12-06 by owner: the rule covers Claude Code session and sub-agent models only; paid API calls pinned to claude-fable-5-2 on MYRAG_EVAL_ANTHROPIC_KEY stay on Fable.

- 2026-12-06 19:00Z OWNER RULE (quota save until Tuesday 08:00, when another account becomes available): run only important tasks that use little Claude quota. Spawn no new planning, execution or verification sessions. Stop running children at their next commit. The orchestrator only merges train 95 and asks the owner about it. Self-checks are thin and at most every 60–90 min.
- 2026-12-07: 24% quota to Tue 08:00 — no new forward work; finish in-flight only; trains allowed.
- 2026-12-07 09:05Z OWNER RULE (supersedes the two quota-save lines above): quota is plentiful; full speed; run dispatched work normally. The quota-save lines no longer apply.
- 2026-12-07 09:41Z OWNER STANDING AUTHORITY (verbatim, orchestrator session): 「现在有一些别的事情，你自主进行。你和你的子任务都根据你们的判断，按照你们的建议来做。」 Executors and orchestrator decide design/implementation choices by their own judgment and record them as 'decision under standing authority, owner may overturn'. Still excluded (need the owner's own words where the step runs): signatures and owner lines written into records, prod SQL or deploys, paid steps above the plan's automatic cap, credentials, and gate/threshold changes after a result.
- Before running the rag-sidecar pytest suite, run `python3 scripts/ci/fill-tiktoken-cache.py` (an empty cache makes every tiktoken test fail by design).

## Quota handoff rule (owner, 2026-12-07 ~10:10Z) — supersedes nothing, adds to all
This account's quota is near its end; another Claude account will take over and can see only GitHub.
- Keep `.planning/progress/<your-branch-with-slashes-as-dashes>.md` on your branch: plan/task id, base sha, what is done (with commit shas), what is in progress, the exact next command or step, gate results so far, blockers, owner items, any paid spend.
- Update it, commit and push your branch after every task or major step (at least every ~20 minutes of work). Push work in progress as plain commits; never leave unpushed work.
- If you are stopped by a usage limit, the last push must already describe where to resume.

## 2026-12-08 (new account, owner in orchestrator session_01X342shLsAZx6PYph2vA7hc)
- "Fatte i compiti in autonomia, non me lo chiedo se riesce a fare da solo. Ricordati queste regole." -> Do every task the orchestrator can do alone without asking: design, technical and UX-defect fixes are decided and dispatched, recorded as "orchestrator decision under standing authority, owner may overturn", and reported in one line. Still ask only for what only the owner can do or approve: production deploys (per site), DB writes (owner says 执行/esegui in the owner desk), money >= $3, secrets/credentials, signatures, Supabase support/tickets, real product direction.
- Owner decisions 12-08: do NOT enable RAG_MODEL_ROUTING on medical (eval 261208-rte); keep-warm ON for medical; cache-hit Telegram alert to be applied on medical via owner desk; gather limit ticket "approved" (GRANT not landed yet at 10:54Z).

## 2026-12-14 / 12-15 (owner, in orchestrator session_01X342shLsAZx6PYph2vA7hc)
- Relay amendment, verbatim: "想以后少点这些手动步骤，可以改那条“只算执行会话里亲口说的话”的规则，允许你转述。我明确说这一句，我照新规则做" -> the orchestrator may relay the owner's exact words (with UTC time) to a child. A child may still refuse a relay for outside writes; then the owner types it in that child.
- "好的，费用超过 $3 再问我。 记住，我很忙。以后能自己执行的，你要先自己执行，实在不行再问我。"
- "上面的这些问题，你都按照你的建议来执行，别一个一个问我了。"
- "需要我做的，请给我链接，我直接点进去操作。" / "其他的需要我做的，给我链接和详细的步骤。能做的，你先帮我做；实在不行，再问我。"
- 2026-12-15: "从现在起，不要开新的赛事了。" then "你把现在未完成的工作继续完成，在这个账号里面，不要启动新的任务。把目前正的工作都结束以后，再写交接提示词，我转到下一个账号接手做。" -> handover in handoff/HANDOVER-2026-12-15-orchestrator.md. The no-new-sessions rule was for the old account's quota; the new account starts with normal speed unless the owner says otherwise.

- 2026-12-16 OWNER (orchestrator session_01Jf64a4whAqBZZohmEdvkMm, verbatim): "选 A，nightly 搁置" -> no nightly / release-gate dispatch; plans 05.3-58 and 05.3-59 on hold; nightly_absolute stays report-only. Reopen only on the owner's word.
- 2026-12-16 OWNER RULE (orchestrator session_01Jf64a4whAqBZZohmEdvkMm, verbatim): "以后 nightly 和 release gate 只有我亲口说的时候才重开。" -> no session (orchestrator, child, train builder) dispatches nightly.yml or rag-release-gate.yml, or proposes a plan that does, unless the owner says so in the orchestrator session. Every brief carries this line.
- 2026-12-16 OWNER RULE (orchestrator session_01Jf64a4whAqBZZohmEdvkMm, verbatim): "遇到上面的情况，要提醒我，然后让我决定。" -> The orchestrator reminds the owner and lets the owner decide (with the estimated cost and a recommendation) whenever one of these comes up; it never dispatches on its own:
  1. a PROD change to answer behaviour (RAG_PIPELINE=v2, embedding or reranker change, refusal threshold/floor) -> offer one release-gate run before the deploy;
  2. a wish to release through the promote-production workflow (needs a successful rag-release-gate status) -> offer a release-gate run;
  3. turning on RAG_PARTIAL_ANSWER_RULE or RAG_CONTEXT_RELEVANCE_RULE in PROD -> offer nightly (05.3-58);
  4. making the absolute false-answer ceiling a blocking gate -> offer nightly, at least 5 valid runs (05.3-59, owner signature);
  5. a provider change of the generator model or a suspected answer-quality regression -> offer one release-gate run.
  Routine fixes, UI changes and merge trains need neither.

## Asking the owner for a key (owner 2026-12-16 ~20:50Z)
Every time the orchestrator or a child asks the owner for a key or secret, the ask must name exactly which key it is (service, project, environment such as Production or Preview, variable name) and give a clickable link to the page where the owner copies it, with the steps to get there. Never ask for the value in chat; the owner enters it only in the secure form or the settings page.

# Environment topology and staging isolation (v6.0 Phase 8, plan v6-08-01; pasted 2026-12-16T22:10Z by orchestrator)
- No executor session holds an account-level token of the account that owns general production (`ppvywaxrycaxrtrrditl`); writes to general production happen only with the owner's word in the executing session.
- Staging work (`myrag-staging`) runs only in the staging-only cloud environment, whose sole Supabase credentials are the staging-scoped token and the staging service-role key; no production connector and no Pro-organisation token there. [PENDING owner decisions E-1..E-5 (esp. E-5): until the owner answers, the owner rule "永不使用 SUPABASE_SERVICE_ROLE_KEY" stands unchanged and no service-role key is used anywhere.]
- Before every operation on a non-production Supabase project, run `node scripts/ops/env-guard.mjs assert --env <slug> --ref <ref> --op <word> --log <file>` and stop on a non-zero exit; it refuses the general production reference by name.
- Call the medical project "the medical site" (`rag-med` on `myrag-medical`), never "EVAL"; keep "eval" only for evaluation runs. The medical site is medical's pre-launch environment, not a general test environment.
- The release gate and nightly are not part of the staging path: a release moves `main` -> `staging-release` on `myrag-staging` -> a site release branch, with the owner approving each production deploy. Environments, lifecycle and domain map: `.planning/ENVIRONMENTS.md`. (Nightly and release gate stay parked; they reopen only on the owner's own word.)

## Owner rules added 2026-12-17 (~12:27Z)
- Relay rule changed. Owner: "改一下规则，以后你通知他们就行了。我不要一个一个去通知他们了。" From now on an owner decision given in the orchestrator's session is relayed by the orchestrator to the child that needs it, with the owner's exact words and the UTC time, and the child acts on it. The owner no longer types it in each child. The words "执行" for database writes, consent to each production deploy and spend approvals ≥ $3 still have to come from the owner, but they may be given in the orchestrator's session and relayed.
- Owner, 2026-12-17 ~12:26Z: "上面这几条都按你的建议来执行。" This answered the orchestrator's list:
  - 执行 1054-1056 on legal, finance and medical at the owner desk, then 0410. General production stays the owner's own step.
  - READ 06-60 prod=collect_more medical=collect_more d17=collect_more.
  - Sign eval/decisions/06-query-timeouts.md (keep_2000).
  - 08.1-40: delete the bm25_first_pass_limit row and re-run the bm25_unset cell at the owner desk; delete the rag-med Preview RAG_EVAL_SECRET.
  - E: all as recommended (E-1 approve, E-2 a, E-3 a, E-4 a, E-5 token).
  - "start finance rerank arms" for 11-11; the VOYAGE_API_KEY on rag-fin Preview is set by the owner.
- E-5 token and the Phase 8 topology mean that the `myrag-staging` service-role key is used only in the staging-only cloud environment, against the staging project. The rule "永不使用 SUPABASE_SERVICE_ROLE_KEY" stands unchanged for the four sites, general production and every other environment. The PENDING marker on the staging line above is resolved by this entry.
- Owner, 2026-12-17 ~13:15Z: "我在这个环境里面把环境变量MYRAG_EVAL_ANTHROPIC_KEY设成了一个新的anthropic API key。你以后的话，可以用这个 API key。" MYRAG_EVAL_ANTHROPIC_KEY in cloud environment "myRAG" (env_01J6ThwyT323qDu6fHz5pety) now holds a new key. It remains the only Anthropic key sessions may use. Environment variables are read at container start, so sessions started before this change may still see the old value; new sessions get the new key. Spend rules are unchanged (≥ $3 asks the owner).
- Owner, 2026-12-17 ~13:20Z: "继续工作，全力加速. 那个新的 API key 有 $200 的余额，上限也是 $200。" MYRAG_EVAL_ANTHROPIC_KEY: balance $200, monthly spend limit $200 (owner-read from the console). Per-run spend rules unchanged: < $3 with an estimate runs; ≥ $3 asks the owner.

- 2026-12-17 13:34Z owner (AskUserQuestion in orchestrator session): "永不使用 SUPABASE_SERVICE_ROLE_KEY" covers the key variable and its value only. Sessions keep the variable unset/placeholder and MAY write through the proxy-injected project access. Writes still need the owner go / 执行 as before.
