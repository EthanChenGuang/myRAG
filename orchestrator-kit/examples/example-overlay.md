# Orchestrator overlay: Example Shop (invented)

A shortened, filled-in `templates/project-overlay.template.md`. The project, names and numbers are invented; only the level of detail matters.

## 1. Project

| Field | Value |
|---|---|
| `<PROJECT>` | Example Shop |
| Repository | `example-org/example-shop` |
| `<MAIN_BRANCH>` | `main` |
| `<OPS_BRANCH>` | `ops/orchestrator` |
| `<AGENT_GUIDE>` | `AGENTS.md` |
| `<COMMON_BRIEF_PATH>` | `briefs/common.md` |
| `<WORKFLOW_COMMANDS>` | none |
| Plans, summaries, reviews | `docs/plans/<slug>/PLAN.md`, `SUMMARY.md`, `REVIEW.md`, `VERIFICATION.md`, `CHECKPOINT.md` |

## 2. Reports

Chinese, short, only when something changed or the owner is needed. Code and commits in English.

## 3. Owner rules, verbatim

| Date (UTC) | Exact words | In practice | Session |
|---|---|---|---|
| 2030-01-10 | "测试全过就合并，不用问我。" | Merge a fully green train without asking | `<session id>` |
| 2030-01-12 | "超过 5 美元先问我。" | Spend threshold | `<session id>` |

## 4. Authority and approvals

| Action | Who decides | Approval words |
|---|---|---|
| Technical and design choices | orchestrator, recorded | not needed |
| Merge a fully green train | orchestrator | rule of 2030-01-10 |
| Production deploy | owner, each time | "同意上线 <sha>" |
| Database write | owner, each time | "执行 <script>" |
| Spend of USD 5 or more | owner, each time | "同意花费 <amount>" |

Relay to a child: yes, exact words only.

## 5. Spend

`<SPEND_THRESHOLD>`: USD 5 per run. Cap: USD 20 a day.

## 6. Secrets and shell

Never read or used: `PROD_DATABASE_URL`, `PAYMENT_SECRET_KEY`.
`<SHELL_PREFIX>`: `env -u PROD_DATABASE_URL -u PAYMENT_SECRET_KEY`

## 7. Environments

| Name | Purpose | Who may write |
|---|---|---|
| production | live shop | owner approval, each time |
| staging | release check | orchestrator's sessions, after a merge |
| local test database | tests | any session |

## 8. Deploy

Run the `deploy` workflow with a sha. Live when `/version` shows that sha. Roll back by running it with the previous sha.

## 9. Checks

`<CI_CHECK_COUNT>`: 6 (`lint`, `types`, `unit 1/2`, `unit 2/2`, `e2e`, `build`). Allowed skips: none. Merge method: merge commit.
Local gates: `npm run lint`, `npm run typecheck`, tests of touched files.

## 10. Sessions and models

Models: strongest coding model for code and review, planning model for plans, cheaper model for chores. `<MAX_PARALLEL_SESSIONS>`: 6. `<SELF_CHECK_MINUTES>`: 20.

## 11. Project rules every child must know

- Prices are stored in cents.
- No customer data in tests.
- Migrations are numbered; the orchestrator reserves the number.
