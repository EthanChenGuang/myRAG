# Phase 8 (v6.0) Environment Topology: research

**Status:** PROPOSED. Written 2026-12-16 on branch `plan/v6-08-env-topology`, base `main` `2a31f3ac6`. Nothing was created, changed or called outside the repository for this research.

**Sources read:** `ROADMAP.md` (Phase 8), `REQUIREMENTS.md` (ENV-01 to ENV-08), `ENVIRONMENT-TOPOLOGY.md` (2026-11-28, revised 2026-11-29), `.claude/rules/supabase-access.md` (owner decision 2026-12-07), `handoff/standing-rules.md` and `handoff/HANDOVER-2026-12-15-orchestrator.md` section 2 on `ops/orchestrator-briefs`, `.planning/research/legal/OWNER-STEPS.md` (decision 16), `scripts/setup-database.sh`, `.github/workflows/pr-smoke.yml`, `tests/rag-db/`.

Confidence marks: **[repo]** read in this repository at the base commit; **[handover]** stated by the orchestrator's hand-over of 2026-12-15, not re-read live; **[2026-11-28]** read on a vendor page on that date by the topology proposal and not re-read since; **[assumed]** not verified, the plan that uses it verifies it first.

## 1. What changed since the topology was proposed

The proposal of 2026-11-28 described one domain project (medical) and two future ones. Today:

| Site | Vercel project | Release branch | Domain | Supabase project | Reached through |
|---|---|---|---|---|---|
| general | `myrag` | `prod-site-release` | `myrag.laoxiang.app` | `myRAG` (`ppvywaxrycaxrtrrditl`) | Supabase connector |
| medical | `rag-med` | `medical-site-release` | `rag-med.laoxiang.app` | `myrag-medical` (`fsgaeysipkukqoocgzbx`) | Management API token |
| legal | `rag-leg` | `legal-site-release` | `rag-leg.laoxiang.app` | `myrag-legal` (`qxtrsysycjypvnamozzt`) | Management API token |
| finance | `rag-fin` | `finance-site-release` | `rag-fin.laoxiang.app` | `myrag-finance` (`muqcvcufvtfwhmrhqdjc`) | Management API token |

[repo: `.claude/rules/supabase-access.md`] [handover: Vercel projects, branches, domains]

Consequences for the plans:

1. **The domain map is mostly in place.** All three subdomains are attached [handover]. ENV-08 is therefore a record plus a read-only audit (does each subdomain answer, does `NEXT_PUBLIC_SITE_URL` equal the subdomain, do the Supabase Auth Site URL and Redirect URLs use it), not a build. The proposal's name `myrag-legal-eval` is obsolete; the project is `rag-leg`.
2. **A release today is a merge of a `main` commit into a site's release branch**, deployed by Vercel from that branch. There is no shared staging between `main` and the four sites. ENV-05 adds one stop: the candidate commit goes to `myrag-staging` first.
3. **The release gate and nightly are parked** (owner, 2026-12-16: reopened only on the owner's own word). ENV-05's record therefore cannot depend on the `rag-release-gate` status or on `promote-production`. The staging verification is its own record; no plan of this phase dispatches `rag-release-gate.yml` or `nightly.yml` or proposes to.
4. **ENV-03 no longer matches practice.** ENV-03 says no executor session uses the connector of the account that owns general production. Since the owner's decision of 2026-12-07 the Supabase connector for that account is attached to sessions, with the rule that every write needs the owner's approval in the executing session. The two cannot both hold as written. This is an owner decision (E-2 below); the plans work under either answer, because the staging-only environment carries neither the connector nor the Pro-organisation token in both cases.
5. **Phase number clash.** v5.0 has its own Phase 8 (`.planning/phases/08-python-retrieval-service`, plans `08-01` to `08-29`, progress files `exec-08-NN.md`). The directory of this phase is `08-environment-topology` (no clash among the proposed directories: `08.1-…`, `09-…`, `10-…`, `11-…`, `12-…`), and its plan files keep the GSD names `08-NN-PLAN.md`, but ledger ids, executor branches and progress files use the prefix `v6-08-` (`exec/v6-08-03`, `.planning/progress/exec-v6-08-03.md`).

## 2. Staging: what the build needs

- **Schema build without a database password.** The setup file for the mode plus the ordered files of `scripts/setup-database.sh --list-migrations <mode>` [repo: lines 35 to 46, needs no environment], each sent as one `POST https://api.supabase.com/v1/projects/<ref>/database/query` with a project-scoped token. This is how the three domain sites are migrated today [repo: supabase-access rule]. A connection string cannot be a network secret (the proxy adds HTTP headers only) [repo: topology section 4].
- **Deployment mode of staging:** multi-tenant, because the domain sites run multi-tenant (legal decision 13) and tenant isolation is the costliest failure; the single-tenant path stays covered by `ts-db` in CI [repo]. [assumed: general production is single-tenant; plan 08-02 reads `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` of each project and records it. If general is single-tenant, the record says which checks staging does not cover.]
- **Statement timeout.** A few migrations build indexes; on an empty database each file runs well inside the Management API's limit [assumed; plan 08-06 stops on the first failed file and records its name, never skips it].
- **Free plan limits** [2026-11-28]: two active free projects per account (paused projects do not count), 500 MB database, pause after one week of inactivity, no backups. Staging holds no corpus, so size is not a risk; the pause is: the runbook step "restore staging" comes before every release check. Plan 08-05 re-reads the limits on the vendor page and counts the account's active free projects before the owner creates anything.
- **Vercel side:** a fifth project `myrag-staging` in the same team, deployed from a branch. Recommendation: a branch `staging-release`, fast-forwarded to the candidate commit, the same pattern as the four site branches; deploying `main` directly would build on every merge train and would make "which commit was verified" depend on timing (owner decision E-3).
- **Keys on staging:** never production keys. Staging needs its own model keys with a spend limit (OpenRouter per-key credit limit; an OpenAI project key for embeddings). That is the only money in the phase besides the red-team run: a limit of $5 per key is proposed (owner step, plan 08-06).
- **Not on staging:** the voice agent, the WhatsApp service, the sidecar worker, connectors. A check that needs one of them is recorded `not covered on staging` and stays where it runs today.

## 3. Isolation: how it can be shown, not asserted

Two lines of defence, each testable:

1. **Credentials that cannot reach production.** A cloud environment used only for staging holds (a) a personal access token scoped to the staging project as the network secret for `api.supabase.com`, (b) the staging service-role key as the network secret for `<staging ref>.supabase.co`, and nothing else for Supabase: no connector of the production account, no Pro-organisation token. The isolation test, run inside that environment, makes four calls and records status codes only:
   - positive control: `select 1` (read-only) on the staging reference succeeds;
   - the project list returns the staging reference and no other;
   - `select 1` (read-only) on the production reference is refused (401, 403 or 404);
   - a REST request to `https://ppvywaxrycaxrtrrditl.supabase.co/rest/v1/` is refused (by the proxy, which has no rule for that host, or by Supabase with 401).
   Without the positive control a broken network would read as "refused", so a failed control makes the result `inconclusive`, never `pass`. If the third call were not refused it would have run `select 1` read-only on production: harmless, and the test then fails loudly.
2. **A reference guard in every operation (ENV-04).** A registry of environments (`scripts/ops/environments.json`: slug, role, reference, Vercel project, release branch, domain, organisation kind) and a guard (`scripts/ops/env-guard.mjs`) that refuses a reference that is unknown, differs from the named environment's, or belongs to an entry with role `production`, and appends one line per operation (time, environment, reference, operation word, result; no SQL text, no key) to an operations log. Project references are not secrets: they are already in `.claude/rules/supabase-access.md` and in many records.

Both are plain Node scripts with unit tests on a fake `fetch` (vitest under `tests/scripts/`, the existing pattern [repo: `tests/scripts/config-env-quote.test.ts`]); no new package.

## 4. Go-live checklist: what can be proven now

The checklist of `ENVIRONMENT-TOPOLOGY.md` section 3 has nine steps. Steps 1 and 2 (clean build, migration history equal to trunk) and the catalog checks can be dry-run today at $0 on a throwaway database: CI already builds both modes from the setup file and the ordered migrations in PGlite (`tests/rag-db/schema-migrations.test.mts`, `definer-search-path-pglite.test.mts`, `base-invoker-grants.test.mts`) [repo]. What is missing is the same checks as statements an operator can send to a live project and read: a small file of read-only catalog statements with their expected results, proven by a test that runs them against the PGlite clean build of both modes. The dry run of the roadmap's criterion 5 is that test plus the existing suites at a named commit; plan 08-06 repeats the statements on real staging.

Steps 3 to 9 cannot be dry-run without a domain going live; the checklist states for each the command, who runs it, and the line it writes into the go-live record.

## 5. Cost

Pro organisation today, compute on Micro, no add-ons [2026-11-28 prices]: three projects (medical, legal, finance) = $25 + $10 + $10 = $45 per month. [assumed: all three are on Micro; plan 08-05 reads each project's compute add-on through the Management API and corrects the number.] A clean production project per domain adds $10 per month each on Micro. `myrag-staging` is $0 on the Free organisation. Vercel: a fifth project costs nothing by itself; the hand-over lists a Vercel Pro upgrade as an open owner item ($20 per member per month [assumed, re-read in 08-05]). Plan 08-05 re-reads every price with the page and the date.

## 6. Owner decisions the phase needs

| Id | Question | Options | Recommendation |
|---|---|---|---|
| E-1 | Topology and just-in-time creation order (roadmap criterion 6) | approve / change | approve: staging now, a domain's clean production project only at that domain's go-live |
| E-2 | The production account's Supabase connector in sessions (ENV-03 against the rule of 2026-12-07) | (a) keep the 2026-12-07 rule, ENV-03 is reworded to "no session writes general production without the owner's word; the staging environment carries no production credential" / (b) ENV-03 as written: the connector is removed from every environment except the owner desk | (a): it is the later decision and the general site's operations use it; (b) is stricter and costs the orchestrator its read access to general |
| E-3 | Branch the staging Vercel project deploys | (a) `staging-release` / (b) `main` | (a) |
| E-4 | Database writes on `myrag-staging` from the staging-only environment | (a) approved in advance, each logged / (b) each needs the owner's word, as on the sites | (a): staging holds no real data and exists to be written |
| E-5 | Schema access to staging (legal decision 16) | scoped token / database password / owner desk | scoped token (already recommended on 2026-11-28) |

Not asked here: whether medical gets a separate clean production project (open since 2026-11-28; no plan of this phase needs it).

## 7. Risks

| Risk | Handling |
|---|---|
| The scoped-token page offers no per-project scope for the Free organisation | Plan 08-06 task 1 asks the owner to report what the page offers; fallback is E-5 (c), the owner desk applies staging migrations, and the isolation test records `scoped token: not available` |
| Staging paused when a release needs it | Runbook step: the owner restores it from the dashboard link before the check; the guard's positive control detects a paused project |
| A third active free project exists on the account | Plan 08-05 counts before creation; the owner pauses one or staging waits |
| Staging mode differs from a site's mode | Recorded per site in 08-02; uncovered checks are named in the release record |
| A session reads `config/auth` of a project and prints provider secrets | Plan 08-02 extracts two fields with `jq` and never prints the body |
| The parked release gate is dispatched by habit | Stated as a prohibition in 08-07 and in the index |

## 8. What this research did not do

No vendor page was re-read, no project was listed, no deployment was called. Every `[2026-11-28]`, `[handover]` and `[assumed]` item above is re-read by the plan that depends on it, and that plan records the date.
