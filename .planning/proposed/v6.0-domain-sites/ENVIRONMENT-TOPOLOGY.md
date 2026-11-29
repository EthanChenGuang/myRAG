# PROPOSED: environment topology for the domain sites (Phase 8)

**Status:** PROPOSED (branch `plan/legal-domain`, 2026-11-28). Written from the owner's decisions relayed by the orchestrator at about 19:50Z, 19:53Z and 19:55Z. Nothing here has been created or changed.

Revised 2026-11-29 for the owner's naming rule and the rename of the Vercel project to `rag-med`.

Pricing and plan facts were read on 2026-11-28 on https://supabase.com/pricing, https://supabase.com/docs/guides/platform/billing-on-supabase, https://supabase.com/docs/guides/platform/project-transfer and https://supabase.com/docs/reference/api/introduction.

## 1. The model

Medical, legal and finance are future production sites, not test environments. The earlier wording "eval database" and "eval site" described what those projects are used for today, not what they are.

| Environment | Supabase project | Organisation | Vercel project | Role | Holds |
|---|---|---|---|---|---|
| General production | `ppvywaxrycaxrtrrditl` | the production account's Free organisation | `myrag` (myrag.laoxiang.app) | live | real users and documents |
| Code staging | `myrag-staging` (to be created by the owner, just in time) | the production account's Free organisation | `myrag-staging` (to be created) | every code-level live check: deployment smoke, owner live checks, red-team runs, migrations ahead of production | no domain corpus; synthetic and test data only |
| Medical | `myrag-medical` (`fsgaeysipkukqoocgzbx`) | Pro organisation "ChenGuang's Org" | `rag-med` (formerly `myrag-medical-eval`) | the database and deployment for medical customers; whether a separate clean production project is built at go-live is open, owner decision pending | the medical baseline ingest, and test residue from general development (test users, red-team data, `eval_*` migrations applied out of train order) |
| Legal pre-launch | `myrag-legal` (owner creates, Phase 10 plan 10-01) | Pro organisation | `myrag-legal-eval` | legal's pre-launch environment; becomes **legal-staging** at go-live | the legal corpus, golden-set runs |
| Finance pre-launch | later | Pro organisation | later | as above | later |
| Domain production (legal, finance; medical is open, see above) | one clean project per domain, created by the owner at that domain's go-live | Pro organisation | one per domain | live | a fresh ingest of the domain corpus |

All domain projects, pre-launch and production, are in the Pro organisation "ChenGuang's Org", the same account and organisation as `myrag-medical`. Only `myrag-staging` is in the production account's Free organisation.

### Domain map (owner, 2026-11-28 about 22:05Z)

| Domain | Subdomain | Points to now | Points to after go-live |
|---|---|---|---|
| Medical | `rag-med.laoxiang.app` | `rag-med` (already attached, answers 200) | the medical production deployment (the present project, or a separate clean one if the owner decides so) |
| Legal | `rag-leg.laoxiang.app` | `myrag-legal-eval`, once it exists | the legal production deployment |
| Finance | `rag-fin.laoxiang.app` | the finance pre-launch deployment, once it exists | the finance production deployment |

The subdomain is re-pointed by the owner as a step of the go-live checklist (section 3, step 5). Where a separate production project is built, the pre-launch deployment keeps its `*.vercel.app` address and serves as the domain's staging.

Medical, pending step: `NEXT_PUBLIC_SITE_URL` of `rag-med` and the Supabase Auth Site URL and Redirect URLs of `myrag-medical` move to `https://rag-med.laoxiang.app` once the remaining v5.0 live checks on that deployment are finished (they use the current address). `NEXT_PUBLIC_SITE_URL` is also the host the link allow-list trusts, so the change is recorded with the deployment's switch values.

## 2. Lifecycle of a domain

1. **Pre-launch.** The domain's project is created when its phase starts. Corpus, golden set, arms and settings decisions happen here. Test data is allowed here.
2. **Go-live.** A new, clean production project is built from the setup file plus the ordered migrations, and the corpus is ingested fresh with the settings the owner decided (cost estimate and cap first). Nothing is copied from the pre-launch database except through the normal import commands (rule sets, attributes, terminology, patterns), from their files.
3. **After go-live.** Where a separate production project was built, the pre-launch project is renamed in meaning to `<domain>-staging`: domain changes (a new corpus batch, a rule change, a settings change) are verified there before production.

Medical: the present project is the medical customers' database and deployment. Whether a separate clean production project is built for medical at go-live is open, an owner decision that is pending; the go-live checklist below is written for the case that one is built. No staging database exists yet; `myrag-staging` (section 4) is planned and created by the owner when needed.

Why a clean build and not a promotion of the pre-launch project: the pre-launch database holds test users, red-team documents, experiment tables and, for medical, migrations applied in a different order and under different names than the main trains. A production database must have a migration history equal to trunk and no test rows.

## 3. Go-live checklist (per domain)

1. **Clean build.** New project in the Pro organisation, eu-west-1, created by the owner. Setup file for the deployment mode, then every non-folded migration in the order `scripts/setup-database.sh --list-migrations <mode>` gives, from one named trunk commit; re-apply once; catalog checks (empty `search_path`, client-executable functions equal to the test allow-list, RLS on).
2. **Migration history equal to the main trains.** The list of applied files equals the trunk list at that commit; no `eval_*` or ad hoc migration.
3. **No test data.** Nothing is copied from pre-launch. Users are created by sign-up; tenant data is imported from its files; the corpus is ingested from the manifest. A final query shows zero test users, zero red-team rows, zero experiment tables.
4. **Fresh ingest with a cap.** Sample dry run, cost projection, owner approves the cap, backfill, completeness and isolation checks (the G2 rules of Phase 10 reused).
5. **Environment sync and re-point.** The domain's subdomain (domain map, section 1) is attached to the production Vercel project and removed from the pre-launch one; `NEXT_PUBLIC_SITE_URL` and the production Supabase project's Auth Site URL and Redirect URLs use the subdomain. The production Vercel project gets the variable names of the decision record with production values; keys with their own spend limits; production branch and deployment protection set; no variable copied blindly from pre-launch.
6. **Smoke.** Sign-in, a question with an answer and a citation, a refusal, "knowledge base temporarily unavailable" when the search is made to fail, latency against the budgets, and the red-team run on staging, not on production.
7. **Backups.** Daily backups are on (Pro: 7 days); the owner decides on point-in-time recovery ($100 per month per 7 days of retention) per domain.
8. **Rollback.** Before the switch: the previous deployment stays promotable. After: a failed go-live is rolled back by pointing the domain to the previous deployment; the database is new, so there is nothing to restore. A later release rolls back by redeploying the previous commit; a migration is rolled back only by a forward fix verified on staging first.
9. **Record.** A go-live record with the commit, the migration list, counts, spend and each check, and the ledger entry.

## 4. Code staging: `myrag-staging`

- **Where.** The production account's Free organisation, eu-west-1 (the same region as production). Created by the owner only when first needed.
- **Free plan limits (read 2026-11-28).** "Limit of 2 active projects"; the limit "applies across all organizations where you are an Owner or Administrator", so it is per account, not per organisation; "Paused projects do not count". Database 500 MB per project. "Free projects are paused after 1 week of inactivity" (the owner restores it). Automatic backups and point-in-time recovery are not included. File storage 1 GB, egress 5 GB. Staging holds no corpus, so it fits.
- **Check before creating.** The production project is one of the two active free projects of that account. If the account owns or administers another active free project anywhere, staging cannot be created until one is paused. (`by-luggage` was paused on 2026-11-26 and does not count.)
- **Cost.** $0.

### Isolation (critical)

Staging and general production share one Supabase account. Anything that authenticates as the account reaches production too.

- Executors never hold an account-level (classic) personal access token for that account, and never use that account's Supabase connector for staging work. Production stays reachable only through the owner desk.
- Executors get credentials that can reach staging only:
  - the staging **service-role key**, saved by the owner through the environment's credential form as a network secret for the host `<staging ref>.supabase.co`;
  - for schema work, a **scoped personal access token** limited to the staging project only (Supabase: "A scoped PAT can only reach the organizations, projects, and permissions you choose when creating it"), saved as the network secret for `api.supabase.com` **in a cloud environment used only for staging work**. The host `api.supabase.com` can hold one secret per cloud environment, and the existing environment already holds the Pro-organisation token there, so staging work needs its own environment; this also keeps the two tokens from ever being in one session.
- **Correction to the relayed plan:** a database connection string cannot be a network secret. Network secrets are HTTP headers the proxy adds to requests for a host; a Postgres connection through the pooler is not HTTP, and its password would have to exist inside the sandbox as an environment variable, readable by every session of that environment. The scoped token plus the Management API covers migrations without a database password. If a direct Postgres connection is ever required, that is an owner decision with this trade-off stated.
- **Guard.** Every staging operation first asserts that the project reference equals the recorded staging reference and refuses the production reference `ppvywaxrycaxrtrrditl`. With a project-scoped token, a call to any other project fails at Supabase as well; the guard is the second line.
- **Never on staging:** real user data, a domain corpus, production keys.

## 5. Cost model

Read on https://supabase.com/pricing on 2026-11-28.

| Item | Price |
|---|---|
| Pro plan | from $25 per month per organisation, including $10 per month of compute credits ("covers one Micro instance") |
| Each additional project on Micro | $10 per month ("Additional projects add their full compute cost"); the page's own example: two Micro projects = $25 + $10 + $10 − $10 = $35 per month |
| Disk | 8 GB per project included, then $0.125 per GB per month |
| Backups | daily, kept 7 days, included; point-in-time recovery is an add-on at $100 per month per 7 days of retention |
| Free plan | $0; limits in section 4 |

Projected Pro-organisation bill, compute on Micro, no add-ons:

| Stage | Projects in the Pro organisation | Per month |
|---|---|---|
| Today | medical | $25 |
| Legal phase starts | + legal pre-launch | $35 |
| Legal go-live | + legal production | $45 |
| Medical go-live | + medical production, only if a separate clean project is built (open) | $55 |
| Finance phase and go-live | + finance pre-launch, + finance production | $65, then $75 |

Projects are created just in time, not up front. A staging project that is idle between releases can be paused by the owner (a paused Pro project stops its compute charge) and restored before the next verification; this is an option, not a plan.

## 6. Transition note for the current milestone

The current milestone (v5.0) is not changed by this topology. Its remaining 16 owner live checks and the red-team plan 07-42 stay on the current medical deployment (`rag-med` on `myrag-medical`), because medical is not live yet. Whether a separate clean production project is built for medical at go-live is open (owner decision pending); if it is, residue from those checks does not reach production. From the first release after `myrag-staging` exists, code-level live checks move to `myrag-staging`, and the medical project and the legal pre-launch project are used only for their own domain's work.

## 7. Proposed documentation changes (not applied)

These files are outside this branch's proposal scope and were not edited. Proposed wording, to be applied by the orchestrator or a quick task after approval:

- `.planning/OWNER-LIVE-RUNBOOK.md`, section 1, the line that reads "**EVAL 部署**：`https://myrag-medical-eval.vercel.app`，指向 EVAL 数据库。所有"测试部署"的检查都在这里做，不要碰 PROD。" Proposed: "**医疗站点**：`https://rag-med.laoxiang.app`（Vercel 项目 `rag-med`，原名 `myrag-medical-eval`），指向 `myrag-medical` 数据库。它是医疗客户的数据库和部署，不是通用测试环境。当前里程碑剩余的 owner live check 和红队 07-42 仍在这里做（过渡安排：医疗还没上线；上线时是否另建干净的生产项目，由 owner 决定，尚未定）。目前没有 staging 库，`myrag-staging` 已规划，由 owner 在需要时创建。`myrag-staging` 建好之后，代码层面的检查（部署冒烟、owner live check、红队、先于 PROD 的迁移）改在 `myrag-staging` 做。不要碰 PROD。"
- The same file and `handoff/standing-rules.md` on `ops/orchestrator-briefs`, wherever "EVAL" names the medical project: say "medical" or "the medical site" for the project and keep "eval" only for evaluation runs.
- `handoff/standing-rules.md`: add the staging isolation rules of section 4 (no account token for the production account in any executor session; staging-only credentials; reference guard).
- `AGENTS.md`: no change proposed now; when `myrag-staging` exists, one line under section 15 naming it as the place for code-level live checks.

## 8. Observations for the owner

- General production is on a Free-plan project: no automatic backups, and a pause after one week without activity. That is outside this milestone, but it is the largest operational risk in the topology. Recommendation: decide separately whether general production moves to the Pro organisation (a project transfer keeps data, URL and keys; "A transfer has no undo") or stays.
- Two free projects per account means general production and staging use the whole allowance of that account.
