# Phase 8 (v6.0): owner steps and decisions

**Status:** PROPOSED. Written 2026-12-16 by plan v6-08-05. Nothing below has been done. Plan v6-08-06 shows you Part 1 and Part 2 and waits for your reply lines. No session creates, pauses, transfers or deletes a project, an environment or a key: you do, from these steps.

Costs: `.planning/ENVIRONMENT-COSTS.md` (prices read 2026-12-16). Staging is $0. The only money here is two staging model keys, capped at $5 each.

## Part 1. Decisions E-1 to E-5

Reply with one line per decision, or the single line **`E: all as recommended`**.

| Id | Question | Options | Recommendation | Your reply |
|---|---|---|---|---|
| E-1 | Topology and just-in-time creation order (`.planning/ENVIRONMENT-COSTS.md`, "Just-in-time creation order") | approve / change | approve: staging now; a domain's clean production project only at that domain's go-live; nothing up front | `E-1: approve` or `E-1: change <what>` |
| E-2 | The production account's Supabase connector in sessions (ENV-03 against your rule of 2026-12-07) | (a) keep the 2026-12-07 rule; ENV-03 is reworded to "no session writes general production without the owner's word; the staging environment carries no production credential" / (b) ENV-03 as written: the connector is removed from every environment except the owner desk | (a): it is your later decision and the general site's operations use it; (b) is stricter and costs the orchestrator its read access to general | `E-2: a` or `E-2: b` |
| E-3 | Branch the staging Vercel project deploys | (a) `staging-release`, moved to the candidate commit / (b) `main` | (a): the verified commit is exact, not "whatever main was when it built" | `E-3: a` or `E-3: b` |
| E-4 | Database writes on `myrag-staging` from the staging-only environment | (a) approved in advance, each logged / (b) each needs your word, as on the sites | (a): staging holds no real data and exists to be written | `E-4: a` or `E-4: b` |
| E-5 | Schema access to staging | token (a personal access token scoped to `myrag-staging` only) / password (database password in the sandbox) / desk (you apply migrations from the owner desk) | token | `E-5: token`, `E-5: password` or `E-5: desk` |

## Part 2. Creating staging (you do each step; a session does none)

About 25 minutes. Steps 2 to 6 run once.

### Step 1. Check there is room for a free project (1 minute)

Open `.planning/ENVIRONMENT-COSTS.md`, section "Free-plan limits and staging". On 2026-12-16 it read `staging can be created: yes` (1 of 2 active free projects in use). If it reads `no (...)`, pause the named project first at https://supabase.com/dashboard/projects.

### Step 2. Create the Supabase project (about 5 minutes)

1. Open https://supabase.com/dashboard/new, signed in with the account that owns general production.
2. Organisation: the account's **Free** organisation (the one holding `myRAG`). Not the Pro organisation.
3. **Name:** `myrag-staging`.
4. **Database password:** click **Generate a password**. Do not save it anywhere else and never paste it into a chat; no step needs it.
5. **Region:** `West EU (Ireland)` (`eu-west-1`).
6. Click **Create new project** and wait until it is healthy.
7. Copy the **Reference ID** (Project Settings → General; 20 lower-case letters). It is not a secret.

Reply: `staging created: <reference>`

### Step 3. Create the Vercel project (about 10 minutes)

1. Open https://vercel.com/new?teamSlug=chenguangregis-gmailcoms-projects.
2. Import the repository `EthanChenGuang/myRAG`.
3. **Project Name:** `myrag-staging`. Leave the framework and build settings as detected.
4. Do **not** copy or import variables from another project.
5. After the project exists, open **Settings → Git** and set **Production Branch** per your E-3 answer (`staging-release` if E-3 is a).

Reply: `vercel staging created`

### Step 4. Approve the staging-only cloud environment (1 minute)

A session proposes a new cloud environment named `myrag-staging`: no secrets in it, the staging host `<reference>.supabase.co` allowed. You see an approval prompt with the exact settings; approve it. It holds no production credential and no Supabase connector.

### Step 5. Two credentials, in that environment only (about 5 minutes)

The session opens a secure form for each. Never paste a value into a chat.

(a) Service: Supabase. Project: `myrag-staging`. Environment: the `myrag-staging` cloud environment. Host: `<reference>.supabase.co`. Value: the `service_role` key from https://supabase.com/dashboard/project/<reference>/settings/api-keys.

(b) Service: Supabase account. Project: `myrag-staging` only. Environment: the `myrag-staging` cloud environment. Host: `api.supabase.com`. Value: a personal access token created at https://supabase.com/dashboard/account/tokens, named `myrag-staging-only`, scoped to the project `myrag-staging` only.
   - If the page offers no per-project scope, do **not** create an account-wide token. Reply `scoped token: not available` instead; the session then falls back to E-5 desk.

Reply: `credentials saved` (or `scoped token: not available`)

### Step 6. Staging model keys and Supabase values in Vercel (about 5 minutes; the only money in this part)

1. OpenRouter: at https://openrouter.ai/settings/keys create a key named `myrag-staging` with a **credit limit of $5**.
2. OpenAI: at https://platform.openai.com/api-keys create a project key in a project whose monthly budget is **$5**.
3. Open https://vercel.com/chenguangregis-gmailcoms-projects/myrag-staging/settings/environment-variables. For environment **Production**, add (tick **Sensitive** for the keys):
   - `OPENROUTER_API_KEY` (the OpenRouter key)
   - `OPENAI_API_KEY` (the OpenAI key)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`, from https://supabase.com/dashboard/project/<reference>/settings/api-keys
4. Never use a production site's key here.

Reply: `staging keys set`

The non-secret variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` = `multi-tenant`, the `RAG_*` switches) are set by the orchestrator.

### Step 7. Domain-map fix list (plan v6-08-02)

`08-DOMAIN-MAP-AUDIT.md` reads `fix list: empty` (all three domains follow). It lists optional observations; reply `obs <n>: done | later | no` for any you want to act on, or nothing.

## Part 3. What you never need to do for staging

- Run SQL or apply migrations on staging: a session does, from the staging-only environment, under E-4.
- Run the isolation test: a session does and reports `isolation test staging: pass` (or what failed).
- Set non-secret variables or move the `staging-release` branch: the orchestrator does.

## Part 4. After staging exists

- Free projects pause after one week without activity. Before a release check, if staging shows **Paused**, click **Restore** at https://supabase.com/dashboard/projects. The release runbook asks for this first.
- A session adds the staging reference to the environment registry (`scripts/ops/environments.json`) in plan v6-08-06; you do nothing for that.
