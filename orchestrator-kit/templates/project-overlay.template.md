# Orchestrator overlay: <PROJECT>

Copy this file to `.claude/rules/orchestrator-overlay.md` and fill in every `<…>`. Write "none" where something does not apply. Names of secrets are fine; values never are. No personal email addresses.

Last updated: <YYYY-MM-DD>

## 1. Project

| Field | Value |
|---|---|
| `<PROJECT>` | |
| Repository `<OWNER>/<REPO>` | |
| `<MAIN_BRANCH>` | |
| `<OPS_BRANCH>` (ledger, briefs, handoff) | |
| `<AGENT_GUIDE>` (repository rules for agents) | |
| `<COMMON_BRIEF_PATH>` on the ops branch | |
| `<WORKFLOW_COMMANDS>` (planning, execution, review, verification) | |
| `<PLAN_PATH>`, `<SUMMARY_PATH>`, `<REVIEW_PATH>`, `<VERIFICATION_PATH>`, `<CHECKPOINT_PATH>` | |
| How to reach the git host (allowed client, limits) | |

## 2. Reports

| Field | Value |
|---|---|
| `<REPORT_LANGUAGE>` | |
| Length and cadence | |
| Language of briefs, code and commits | |

## 3. Owner rules, verbatim

Quote the owner exactly, with date and session. Do not tidy up the wording. A newer rule replaces an older one; mark the old one "superseded" and keep it.

| Date (UTC) | Exact words | What it means in practice | Session |
|---|---|---|---|
| | "" | | |

## 4. Authority and approvals

| Action | Who decides | `<APPROVAL_WORDS>` |
|---|---|---|
| Technical and design choices | orchestrator, recorded | not needed |
| Merge a fully green train | <orchestrator / owner> | |
| Production deploy | owner, each time, per environment | |
| Database write outside a disposable test database | owner, each time | |
| Spend at or above the threshold | owner, each time | |
| Credentials, signatures, accepted risks, product direction | owner | |

- May the orchestrator relay the owner's words to a child? <yes / no>
- Steps where the owner must type in the child's own session: <list>

## 5. Spend

| Field | Value |
|---|---|
| `<SPEND_THRESHOLD>` per run | |
| Daily or total cap | |
| Paid services in use | |
| Preferred free alternatives | |

Below the threshold: estimate written before, actual written after. Unsure estimates count as above it.

## 6. Secrets and shell

| Field | Value |
|---|---|
| Variables no session may read or use | |
| `<SHELL_PREFIX>` | `env -u <FORBIDDEN_VAR_1> -u <FORBIDDEN_VAR_2>` |
| Credentials sessions may use, by name, and for what | |
| How the owner enters a credential (form or link) | |

## 7. Environments

| Name | Purpose | URL or project | Who may write |
|---|---|---|---|
| production | | | owner approval, each time |
| staging | | | |
| disposable test | | | any session |

## 8. Deploy

- How a deploy happens: <steps or workflow>
- Order when several parts depend on each other: <…>
- How to check that it is live: <…>
- How to roll back: <…>
- Deploys or jobs on hold: <…>

## 9. Checks

| Field | Value |
|---|---|
| `<CI_CHECK_COUNT>` on a pull request head | |
| Check names | |
| Allowed skips, with reason | none |
| Typical duration | |
| Merge method | merge commit |

Local gates, always: `<commands>`
Local gates, only when the area is touched: `<area>` → `<commands>`
Traps (steps needed before a gate works): <…>

## 10. Sessions and models

| Role | Model | Fallback |
|---|---|---|
| Code, fixes, debugging, review, verification, trains | <strongest coding model> | |
| Planning, research, design | <planning model> | |
| Chores | <cheaper model> | |

| Field | Value |
|---|---|
| `<MAX_PARALLEL_SESSIONS>` | |
| `<SELF_CHECK_MINUTES>` | |
| Branch names | `plan/`, `exec/`, `review/`, `verify/`, `chore/`, `ci/merge-train-<N>` |

## 11. Project rules every child must know

- <behaviour that must not change>
- <data and privacy rules>
- <numbering: migrations, ids>
- <files no child may edit>
