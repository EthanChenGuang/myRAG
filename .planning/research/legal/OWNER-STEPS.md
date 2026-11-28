# Legal domain site: owner steps and owner decisions

**Status:** PROPOSED (planning branch `plan/legal-domain`). Nothing below has been done. No Supabase or Vercel project was created or touched by the planning session.
**Date:** 2026-11-28

**What the legal project is.** Legal is a future production site. The project created below is legal's **pre-launch environment**: corpus, golden set and settings are worked out there. At go-live the owner creates a second, clean project in the same organisation for production (built from the setup file and migrations, corpus ingested fresh), and this first project becomes **legal-staging**. The names `myrag-legal` and `myrag-legal-eval` are kept for the pre-launch pair; the production pair is named at go-live. Full model, go-live checklist and costs: `.planning/proposed/v6.0-domain-sites/ENVIRONMENT-TOPOLOGY.md`.

**Where projects go.** Legal and, later, finance projects (pre-launch and production) go in the Pro organisation "ChenGuang's Org", the same account as `myrag-medical`. Only the shared code staging `myrag-staging` goes in the production account's Free organisation; its owner steps are in Part 5 and are done later, when it is first needed.

Off limits throughout: production (`ppvywaxrycaxrtrrditl`, myrag.laoxiang.app) and the medical project (`fsgaeysipkukqoocgzbx`, myrag-medical-eval). No step here reads or writes either.

Note on the precedent: the ledger and `.planning/OWNER-LIVE-RUNBOOK.md` record that `myrag-medical-eval` exists and which database it uses, but not how it was created. The steps below are therefore written out in full rather than as "same as medical".

## Part 1. Steps only the owner can do

About 30 minutes in total. Steps 1 to 3 unblock plan 10-01; step 4 can wait until plan 10-06.

### Step 1. Create the Supabase project (about 5 minutes)

1. Open https://supabase.com/dashboard and sign in with the GitHub login of the Pro account (the account that owns "ChenGuang's Org", where `myrag-medical` now lives).
2. Check the organisation selector at the top left shows **ChenGuang's Org** and the badge **Pro**. If it shows another organisation, switch first. A project created in the free organisation cannot hold the corpus.
3. Click **New project**.
   - **Name:** `myrag-legal`
   - **Database password:** click **Generate a password** and save it in your password manager. Do not paste it into any chat.
   - **Region:** `West EU (Ireland)` (`eu-west-1`), the same as `myrag-medical`.
   - **Compute size:** leave **Micro** (decision 2 below).
   - Leave everything else at its default (Data API on, public schema exposed).
4. Click **Create new project** and wait until the status is healthy (about 2 minutes).
5. Open **Project Settings → General** and copy the **Reference ID** (20 lower-case letters). Send only this reference to the orchestrator. It is not a secret.

Cost: about $10 per month for the extra Micro compute in the Pro organisation.

### Step 2. Let the eval session reach the new project (about 3 minutes)

The standing exception (2026-11-26 12:05Z) lets eval databases be operated through the Supabase Management API with a personal access token, every operation logged in the ledger. The token saved today as the network secret for `api.supabase.com` is described in the ledger as pinned to the medical project.

1. Open https://supabase.com/dashboard/account/tokens.
2. If the existing token is scoped to one project, click **Generate new token**, name it `myrag-eval-legal`, give it access to the organisation **ChenGuang's Org** (or, if the page offers per-project scope, to `myrag-legal` and `myrag-medical` only), and copy it once.
3. In the Claude cloud environment settings, open **Network secrets**, edit the entry for host `api.supabase.com`, and replace the value with the new token. Never paste the token into a chat.
4. Tell the orchestrator "token updated". The session then checks it can list `myrag-legal` and cannot see production (production is in another organisation and must stay invisible to this token).

If the existing token already covers the whole organisation, skip 2 and 3 and say so.

### Step 3. Create the Vercel project (about 10 minutes)

1. Open https://vercel.com/new while signed in to the team that owns `myrag-medical-eval`.
2. Under **Import Git Repository**, choose `EthanChenGuang/myRAG` and click **Import**.
3. **Project Name:** `myrag-legal-eval`. **Framework Preset:** Next.js (detected). Root directory, build and output settings: leave as they are (`vercel.json` in the repository sets them).
4. Open **Environment Variables** and add only these three for now, for all environments, so the first build does not fail. The values come from the `myrag-legal` Supabase project, **Project Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (anon / publishable key)
   - `SUPABASE_SERVICE_ROLE_KEY` (service role key; tick **Sensitive**)
5. Click **Deploy**. The first deployment may show an error page because the database is still empty; that is expected and plan 10-04 fixes it.
6. Open **Settings → Git** and set **Production Branch** to a branch that does not exist, for example `legal-site-release`, so a push to `main` never changes this site by itself. Deployments are made on request from a chosen commit, as for the medical site.
7. Open **Settings → Deployment Protection** and leave **Vercel Authentication** on for preview deployments.
8. Tell the orchestrator the project name. The session then sets the remaining environment variables through the Vercel connector (names in Part 2), which the standing rules already allow, and asks before each deployment.

### Step 4. Supabase Auth settings (about 3 minutes, after the first working deployment)

In the `myrag-legal` project, **Authentication → URL Configuration**:

- **Site URL:** `https://myrag-legal-eval.vercel.app`
- **Redirect URLs:** add `https://myrag-legal-eval.vercel.app/**`

Sign-in for the eval site is email and password only (decision 10), so no OAuth provider needs to be set up. Create your own account on the site's sign-up page; the session then marks it as admin and creates the eval organisation (plan 10-04), and you confirm you can open the admin pages.

### Step 5. Keys (only if you want them separate)

Nothing to do if you accept decision 11. The cloud sessions already reach OpenRouter, Voyage, Cohere, DeepInfra and the Supabase API through the proxy. The Vercel deployment needs its own copies of the keys it uses at runtime; the recommended route copies the names and values from `myrag-medical-eval` inside Vercel (**Settings → Environment Variables → the menu on each variable**, or the session does it through the connector on your "go"), so no key passes through a chat.

## Part 2. Environment variable names for `myrag-legal-eval` (no values)

Set by the session after step 3, on your "go". Sensitive ones are marked (S).

| Group | Names |
|---|---|
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (S) |
| Site | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` (`multi-tenant`, as medical) |
| Models | `NEXT_PUBLIC_AI_PROVIDER`, `OPENROUTER_API_KEY` (S), `OPENAI_API_KEY` (S; an OpenRouter key, as in production), `OPENAI_BASE_URL`, `RAG_OPENAI_EMBEDDINGS_VIA` |
| Retrieval providers | `VOYAGE_API_KEY` (S), `DEEPINFRA_API_KEY` (S), `COHERE_API_KEY` (S, optional) |
| Languages (Italian only) | `RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`, `RAG_QUERY_TRANSLATE`, `RAG_LEXICAL_TRANSLATION`, `RAG_DOC_TRANSLATION` |
| Pipelines | `RAG_PIPELINE`, `RAG_INGEST_PIPELINE`, `RAG_INGEST_ASYNC`, `RAG_PARSER`, `RAG_PARSER_ALLOW_CLOUD`, `RAG_BEHAVIOR_MODE`, `RAG_EMBEDDING_PROFILES` |
| Internal | `RAG_SIDECAR_SECRET` (S), `RAG_SIDECAR_URL` (only when a sidecar host exists; not needed for the baseline) |

The values of the non-secret switches for each stage are in the plans (10-04 for the baseline). Retrieval switches that an arm turns on are set per arm and recorded in that arm's report.

## Part 3. Decisions the owner must make

Each has a recommendation. "Blocks" names the first plan that cannot run without it.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 1 | Approve the proposed milestone "Domain sites" (Phase 8 environment topology, Phase 9 generic capabilities, Phase 10 Legal, Phase 11 Finance slot) and its requirements | approve / change / reject | Approve. Phase 10 waves 1 to 4 need nothing from Phase 9 and do not wait for `myrag-staging` | everything |
| 2 | Compute size of `myrag-legal` | Micro (about $10/month) / Small (about $15/month) / Micro now and Small only on the index-build day | Micro now; upgrade for a day only if an index build times out | 10-01 |
| 3 | Case law in corpus v1 | (a) Constitutional Court only / (b) add Cassazione after you read its terms of use in a browser / (c) no case law | (a). Cassazione has no verified permission for automated download and a documented personal-data problem | 10-02 |
| 4 | Administrative-court decisions | leave out / ask the court's office for a bulk licence | Leave out of v1. Full texts are not offered in bulk | 10-02 |
| 5 | Share-alike data (Constitutional Court, CC BY-SA 3.0) in a site that may later be sold | accept for the eval / exclude | Accept for the eval: the corpus is private and not redistributed. Before a customer-facing or paid site, have the licence position checked by a lawyer | go-live (later wave) |
| 6 | The fixed list of anchor acts (Tier A) and who reviews it | planner's list reviewed by you / a list from your legal reviewer | Planner's list, shown to you as a one-page table before download; change it freely | 10-02 |
| 7 | Human review of the golden set: who and how much | (a) an Italian-reading reviewer with legal training, at least 150 items / (b) machine checks only / (c) full review of 600 items | (a). Without it the set has only model-checked items, which the medical spot check showed to be about 11% wrong before fixing | 10-06 |
| 8 | Embedding candidates beyond those already in the repository | (a) the six arms in EMBEDDING-EVAL.md / (b) also a paid legal model with no stated Italian support ($0.35 per M tokens) | (a) | 10-03 |
| 9 | Notice on the legal site that it does not give legal advice | add through the deployment's system prompt / no notice | Add. It is deployment configuration, not code | go-live (later wave) |
| 10 | Sign-in on the eval site | email and password only / also GitHub OAuth | Email and password only; nothing to configure, and the preview OAuth redirect bug noted in the ledger is avoided | 10-04 |
| 11 | Provider keys for the Vercel deployment | copy from `myrag-medical-eval` inside Vercel / new keys with their own spend limits | Copy now; new keys with limits before any customer use | 10-04 |
| 12 | Spend caps | in-memory experiment $1; baseline ingest $3; golden set drafting $15; exp2 $3; exp3 $10 | Approve as listed (about $32 in total, all through keys that already have limits) | 10-03, 10-05, 10-06, 10-07 |
| 13 | Deployment mode of the legal database | multi-tenant (as medical) / single-tenant | Multi-tenant, so the two eval sites are built the same way and tenant isolation is exercised | 10-04 |
| 14 | Where the Docling sidecar runs, if an arm later needs PDF or HTML parsing | not needed now / decide with the pending sidecar-host decision | Not needed for Legal: the corpus is converted to Markdown by the corpus scripts | none |
| 15 | Keep vectors for superseded versions on marked lineages (capability B3) | decide after B2 is measured / reject now | Decide later with evidence; it reverses an earlier design decision (D-58) for marked lineages only | Phase 9 |

| 16 | Schema access to `myrag-staging` | (a) a token scoped to the staging project, in a cloud environment used only for staging / (b) a database password as an environment variable / (c) owner desk applies staging migrations | (a). A connection string cannot be a network secret (those are HTTP headers); (b) puts a password where every session of the environment can read it | Phase 8 |
| 17 | General production stays on the Free plan (no backups, pause after a week idle) | keep / transfer to the Pro organisation (+$10 per month, no undo) | Decide separately; outside this milestone, but it is the largest operational risk | none |
| 18 | Point-in-time recovery for a domain's production database | none (daily backups, 7 days) / add-on at $100 per month per 7 days | None at launch; revisit with real usage | go-live |

## Part 4. What the sessions do without the owner

- Read the licence pages in a browser tool and save the wording; download the corpus (free, polite, resumable); convert, count and estimate.
- Operate `myrag-legal` through the Management API token (schema, migrations, grants check, tenant and admin rows), logging every operation in the ledger.
- Set Vercel environment variables on `myrag-legal-eval`; ask before each deployment.
- Run the experiments inside the approved caps and write the records.

They never touch production or the medical project, never commit corpus or golden text, and never change a default in the repository.

## Part 5. Later: `myrag-staging` (Phase 8, only when first needed)

Not needed to start Legal. When a code-level live check first needs it:

1. Sign in to Supabase with the account that owns general production. Check that this account has at most one active Free project across all its organisations besides the new one (the Free plan allows two active projects per account; paused projects do not count).
2. In that account's Free organisation click **New project**: name `myrag-staging`, generated password saved in your password manager, region **West EU (Ireland)**, the same as production.
3. **Project Settings → API**: copy the service-role key. In the Claude cloud environment that will do staging work (a separate environment, used only for staging), open **Network secrets** and add it for the host `<staging reference>.supabase.co`. Do not paste it in a chat.
4. https://supabase.com/dashboard/account/tokens → **Generate new token** → a **scoped** token with access to the project `myrag-staging` only (not the organisation, not a classic token). Save it in the same staging-only cloud environment as the network secret for `api.supabase.com`.
5. Create the Vercel project `myrag-staging` from the repository as in Part 1 step 3, with the staging project's three Supabase variables.
6. Tell the orchestrator the staging reference (not a secret). The session then runs the isolation test: the staging credentials must be refused for the production reference.

Never give any session a classic token for this account or connect this account's Supabase connector to an executor session: both reach production.
