The orchestrator skill lives in https://github.com/EthanChenGuang/orchestrator-kit (private); this file is the myRAG project overlay for it.

# Orchestrator overlay: myRAG (worked example)

This is the kit's `templates/project-overlay.template.md` filled in for myRAG. It shows how concrete the answers should be. It is an example, not the live record: the owner's current rules are in `handoff/standing-rules.md` on `ops/orchestrator-briefs`, and that file wins. In this repository the active skill is still `.claude/skills/gsd-orchestrator/`.

Last updated: 2026-12-23. Compiled from `standing-rules.md` at `a912d2e687d2393fae9cc23c232febbd82ad801d` and `main` at `b83b0da8c8451b583042f5c447fa62d7952adab9`.

## 1. Project

| Field | Value |
|---|---|
| `<PROJECT>` | myRAG |
| Repository `<OWNER>/<REPO>` | `EthanChenGuang/myRAG` |
| `<MAIN_BRANCH>` | `main` |
| `<OPS_BRANCH>` | `ops/orchestrator-briefs` |
| `<AGENT_GUIDE>` | `AGENTS.md`, `.claude/CLAUDE.md`, `.claude/rules/*.md` |
| `<COMMON_BRIEF_PATH>` | `briefs/executor-brief.md`; for trains `briefs/train-builder-brief.md` |
| `<WORKFLOW_COMMANDS>` | GSD: `/gsd-plan-phase`, `/gsd-execute-phase`, `/gsd-quick`, `/gsd-debug`, `/gsd-code-review`, `/gsd-verify-work`; `/gsd-fast` for trivial edits |
| Plan, summary, review, verification, checkpoint | `.planning/phases/<phase>/<plan>-PLAN.md`, `-SUMMARY.md`, `REVIEW.md`, `VERIFICATION.md`, `<plan>-CHECKPOINT.md`; quick tasks in `.planning/quick/`, debug records in `.planning/debug/` |
| Git host | `gh api` (REST) only. `gh pr`, `gh issue` and GraphQL are refused. Page with `per_page=100&page=N` |

## 2. Reports

| Field | Value |
|---|---|
| `<REPORT_LANGUAGE>` | Chinese; the owner also writes Italian |
| Length and cadence | short, when something changed or the owner is needed |
| Briefs, code, commits | briefs in Chinese or English; code and commits in English |

## 3. Owner rules, verbatim

A selection. Dates are UTC.

| Date | Exact words | In practice | Where |
|---|---|---|---|
| 2026-11-25 | "每次如果测试通过的话，就请自动合并到 main branch 里面，通过 PR。" | Merge a fully green train without asking | standing-rules |
| 2026-12-01 | "以后类似的工作，能开更多的并行就开更多的并行。" | Plan batch jobs with the highest concurrency the limits allow | standing-rules |
| 2026-12-08 | "Fatte i compiti in autonomia, non me lo chiedo se riesce a fare da solo. Ricordati queste regole." | Decide and dispatch everything that does not need the owner; record it | standing-rules |
| 2026-12-15 | "好的，费用超过 $3 再问我。 记住，我很忙。以后能自己执行的，你要先自己执行，实在不行再问我。" | Spend threshold; act first, ask last | standing-rules |
| 2026-12-15 | "需要我做的，请给我链接，我直接点进去操作。" | Every owner action has a direct link and steps | standing-rules |
| 2026-12-16 | "以后 nightly 和 release gate 只有我亲口说的时候才重开。" | No session starts these two workflows | standing-rules |
| 2026-12-17 | "改一下规则，以后你通知他们就行了。我不要一个一个去通知他们了。" | The orchestrator relays the owner's exact words to children | standing-rules |

Replaced rules stay in the live file, marked as superseded. Example: until 2026-12-14 only words typed in the executing session counted; the 2026-12-17 rule replaced that.

## 4. Authority and approvals

| Action | Who decides | Approval words |
|---|---|---|
| Technical, design and UX-defect choices | orchestrator, "owner may overturn" | not needed |
| Merge a fully green train | orchestrator | standing rule of 2026-11-25 |
| Production deploy | owner, each time, per site | explicit consent naming the site |
| Database write on a site | owner, each time | "执行" or "esegui" |
| Spend of USD 3 or more, or an unsure estimate | owner, each time | a clear yes to the stated estimate |
| Credentials, signatures, accepted risks, product direction | owner | |

- Relay to a child: yes, with exact words and UTC time.
- A child may still refuse a relay for an outside write. Then the owner types the words in that child's session.

## 5. Spend

| Field | Value |
|---|---|
| `<SPEND_THRESHOLD>` | USD 3 per run |
| Paid services | model APIs, reranking, document parsing |
| Preference | free option first |

## 6. Secrets and shell

| Field | Value |
|---|---|
| Never read or used | `SUPABASE_SERVICE_ROLE_KEY` (one recorded exception: the staging project, only inside the staging-only cloud environment) |
| `<SHELL_PREFIX>` | `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY` |
| Allowed by name | `MYRAG_EVAL_ANTHROPIC_KEY`, evaluation runs only |
| Database access | through the session proxy or the connector, as in `.claude/rules/supabase-access.md` |
| How the owner enters a key | secure form or settings page. The request names service, project, environment and variable, and links the page |

## 7. Environments

Four production sites, each with its own database. Project references are in `.claude/rules/supabase-access.md`.

| Name | Purpose | Who may write |
|---|---|---|
| general | main product site | owner approval, each time |
| medical (`rag-med`) | medical site | owner approval, each time |
| legal (`rag-leg`) | legal site | owner approval, each time |
| finance (`rag-fin`) | finance site | owner approval, each time |
| `myrag-staging` | staging | only the staging-only cloud environment |
| local test databases | tests | any session |

## 8. Deploy

- Host: Vercel, one project per site. Merging to `main` is not consent to deploy a site.
- Database changes run at an "owner desk": a session that only applies approved SQL. The train builder writes the ordered list with check queries.
- Migrations have re-run rules; read them in `AGENTS.md` §6 before applying any file.
- App and voice agent ship together when a change touches both.
- On hold: `nightly.yml` and `rag-release-gate.yml`. The promotion workflow needs a release-gate status, so using it is the owner's decision too.

## 9. Checks

| Field | Value |
|---|---|
| `<CI_CHECK_COUNT>` | 34 check-runs on the head of PR 282 (2026-12-22). Recount when `pr-smoke.yml` changes |
| Names | `ts-vitest` ×3, `ts-db` ×12, `ts-tsx` ×3, `ts-checks`, `next-build`, `sibling-types`, `voice-agent`, `schema-parity`, `python`, `eval-smoke`, `eval-smoke-p52`, `eval-smoke-p521`, `gate-negative-control`, `docker-build`, `backend-canary`, `red-team-stub-gate`, `python-parity`, `pr-smoke`, `Vercel Preview Comments` |
| Allowed skips | none |
| Merge method | merge commit; gates and registrations pin commits by ancestry |

Always: `npx next typegen && npx tsc --noEmit -p tsconfig.json`; vitest on touched files and their importers; `node scripts/check-config.mjs`; `node scripts/ci/check-rag-boundary.mjs`; `node scripts/ci/check-language-literals.mjs`; `node scripts/ci/check-settings-classification.mjs`.

By area: SQL → the `tests/rag-db` files for the touched tables, both tenancy modes; Python → pytest for the touched package; contracts → `npm run gen:schemas` leaves no diff.

Traps: `npm ci --ignore-scripts` first; run `python3 scripts/ci/fill-tiktoken-cache.py` before the sidecar tests; background jobs die silently at about 30 minutes.

## 10. Sessions and models

Model names per role are in `.claude/rules/gsd-model-roles.md`.

| Role | Model | Fallback |
|---|---|---|
| Code, fixes, debugging, review, verification, trains | the "development" and "review" model of that file | none recorded |
| Planning, research, design | the "design and research" model | the development model while the planning model is out of quota |
| Chores | the "general operations" model | none recorded |

| Field | Value |
|---|---|
| `<MAX_PARALLEL_SESSIONS>` | 15 (2026-11-26); lower when quota is short |
| `<SELF_CHECK_MINUTES>` | 20 |
| Branch names | `exec/<plan>`, `exec/quick-<slug>`, `verify/<phase>`, `ci/merge-train-<N>` |

## 11. Project rules every child must know

- With a new switch off, behaviour is exactly as before.
- Tenant isolation never weakens. A cross-tenant leak is the worst failure.
- Unchanged: strict "information not available", web search in strict mode, `source_images`, the `{{context}}` placeholder, voice and embedded chat.
- No domain examples in product code, prompts or defaults.
- Migration numbers: fetch all branches, take the next free number in the assigned range, push a placeholder at once.
- New environment variables go to every place listed in `AGENTS.md`.
- Executors do not edit `REQUIREMENTS.md`, `ROADMAP.md` or `STATE.md`.
