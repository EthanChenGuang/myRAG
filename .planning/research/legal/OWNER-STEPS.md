# Legal domain site: owner steps and owner decisions

**Status:** PROPOSED (planning branch `plan/legal-domain`). Nothing below has been done. No Supabase or Vercel project was created or touched by the planning session.
**Date:** 2026-11-28

**What the legal project is.** Legal is a future production site. The project created below is legal's **pre-launch environment**: corpus, golden set and settings are worked out there. At go-live the owner creates a second, clean project in the same organisation for production (built from the setup file and migrations, corpus ingested fresh), and this first project becomes **legal-staging**. The names `myrag-legal` and `myrag-legal-eval` are kept for the pre-launch pair; the production pair is named at go-live. Full model, go-live checklist and costs: `.planning/proposed/v6.0-domain-sites/ENVIRONMENT-TOPOLOGY.md`.

**Where projects go.** Legal and, later, finance projects (pre-launch and production) go in the Pro organisation "ChenGuang's Org", the same account as `myrag-medical`. Only the shared code staging `myrag-staging` goes in the production account's Free organisation; its owner steps are in Part 5 and are done later, when it is first needed.

Off limits throughout: production (`ppvywaxrycaxrtrrditl`, myrag.laoxiang.app) and the medical project (`fsgaeysipkukqoocgzbx`, `myrag-medical`, with its Vercel project `rag-med`). No step here reads or writes either.

Note on the precedent: the ledger and `.planning/OWNER-LIVE-RUNBOOK.md` record that the Vercel project `rag-med` (formerly `myrag-medical-eval`) exists and which database it uses, but not how it was created. The steps below are therefore written out in full rather than as "same as medical".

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

1. Open https://vercel.com/new while signed in to the team that owns `rag-med`.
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

Sign-in for the legal site is email and password only (decision 10), so no OAuth provider needs to be set up. Create your own account on the site's sign-up page; the session then marks it as admin and creates the eval organisation (plan 10-04), and you confirm you can open the admin pages.

### Step 5. Keys (only if you want them separate)

Nothing to do if you accept decision 11. The cloud sessions already reach OpenRouter, Voyage, Cohere, DeepInfra and the Supabase API through the proxy. The Vercel deployment needs its own copies of the keys it uses at runtime; the recommended route copies the names and values from `rag-med` inside Vercel (**Settings → Environment Variables → the menu on each variable**, or the session does it through the connector on your "go"), so no key passes through a chat.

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
| 10 | Sign-in on the legal site | email and password only / also GitHub OAuth | Email and password only; nothing to configure, and the preview OAuth redirect bug noted in the ledger is avoided | 10-04 |
| 11 | Provider keys for the Vercel deployment | copy from `rag-med` inside Vercel / new keys with their own spend limits | Copy now; new keys with limits before any customer use | 10-04 |
| 12 | Spend caps | in-memory experiment $1; baseline ingest $3; golden set drafting $15; exp2 $3; exp3 $10 | Approve as listed (about $32 in total, all through keys that already have limits) | 10-03, 10-05, 10-06, 10-07 |
| 13 | Deployment mode of the legal database | multi-tenant (as medical) / single-tenant | Multi-tenant, so the two domain sites are built the same way and tenant isolation is exercised | 10-04 |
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

## Part 6. Medical site tuning (Phase 8.1) and the cross-domain scorecard

**Status:** PROPOSED (planning branch `plan/v6-domain-tuning`). Rewritten on 2026-11-28 by `/gsd-plan-phase 8.1`, after the phase research and the owner's decisions of that day; revised on 2026-11-29 for the relays of that day (general production's configuration, the owner start order and its confirmed amended form, the names), and once more that day after the third plan check and the owner decisions D-33 and D-34 (the waiting list at the end names, for each point, the first plan it blocks), and a last time that day after the owner decisions D-35 and D-36 and the confirmation of the arm order (three points left the waiting list); on 2026-11-30 for the owner decisions D-38 (the fine-tune arm runs no step automatically) and D-39 (plan 08.1-08 teach-then-run). Nothing below has been done. The planning sessions touched no Supabase or Vercel project.

**Why this part exists.** Each domain site must give customers of its field measurably better answers than the general system (owner, 2026-11-28 about 21:30Z), and it gets there by being optimised with the field's authoritative resources. General production already runs v2 retrieval with lexical search and the Voyage reranker, so switches alone cannot win. Phase 8.1 has 20 plans (`.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-PLAN-INDEX.md`); every domain goes live only with a scorecard (`.planning/proposed/v6.0-domain-sites/DOMAIN-SCORECARD.md`). This part is kept in the same file as the Legal steps so the owner has one list; decisions X1 to X3 apply to Legal and Finance too.

Off limits throughout: general production (`ppvywaxrycaxrtrrditl`) and the legal project. Phase 8.1 acts only on the medical site: the Supabase project `myrag-medical` (`fsgaeysipkukqoocgzbx`) and the Vercel project `rag-med` (the same project as before its rename on 2026-11-29), at `https://rag-med.laoxiang.app`.

### Answered so far

| # | Decision | Answer | Date |
|---|---|---|---|
| X3 | What "the general system" is in the comparison | Two references in every scorecard: the shipped defaults, and general production's configuration, recorded and replayed on the domain's own index: `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage` (the Voyage reranker), supported languages `en,zh,it`, primary language `en`, context tagging on, the injection check at `drop`; lexical scoring, refusal threshold and query layer at their defaults. The go-live verdict is against general production's configuration. The owner desk confirms each value before any run (decision N10) | 2026-11-28, about 22:10Z; the language list and the two security values by the relay of 2026-11-29 |
| Corpus licence (D-26) | May the product-information documents be used | Internal evaluation continues. The agency's written permission, or a legal opinion, is a hard precondition of the medical go-live: a row of the licence register and a line of the go-live checklist. It does not block the planned work | 2026-11-28, about 22:35Z |
| Public benchmark (D-27) | Use of the one fitting public benchmark | Internal evaluation only, under the stricter "research use" reading: scoring only, never training, never shipped, files never committed | 2026-11-28, about 22:35Z |
| Voyage egress (D-28) | Hosted reranker and customer data | The owner is checking the account's retention and training opt-out. Until confirmed, every Voyage arm is "egress pending confirmation" and cannot be the candidate. The local reranker arm always runs | 2026-11-28, about 22:35Z |
| Arm order (D-30) | In which order the arms run | Structure and attributes; then the brand and active-ingredient dictionary; then refusal calibration; then embedder and fine-tune arms, only with headroom shown in memory first. Confirmed in the order the plans run: the two query-side arms of plan 08.1-09 (BM25 scoring and the in-app reranker) come before the structure data and the structure arm of plans 08.1-10 and 08.1-11 | 2026-11-28, about 22:35Z; the confirmation on 2026-11-29 (relayed) |
| One code base (D-31) | Fork per domain? | Never. Sites differ by configuration, data, models, prompts, evaluation and scorecard only | 2026-11-28, about 22:25Z |
| M4 | Who starts paid and live steps, and redeploys | Confirmed in amended form (decision D-32 of the phase context; rule R0-11 of the gates as amended). A session may start a step itself in two cases: a free read (a read of Supabase, Vercel, the private bucket, the ledger or provider usage, a dry run that writes nothing, a download of a public file), with a `$0.00` estimate line before it; and a paid step that changes nothing on the medical site and whose estimate is certain and under USD 3.00 for the whole run, with an estimate line before it and an actual-cost line after it. You start everything else: every step estimated at USD 3.00 or more or with an uncertain estimate (uncertain counts as USD 3.00 or more), and every step that changes the medical site whatever it costs (a redeploy, a change of an environment value, a migration, any write to the medical database or its buckets), until `myrag-staging` exists. Actions on general production, decisions, secrets and the one-way steps of plan 08.1-20 stay yours. The limit is per step, one command or one run; a run is not split to stay under it; the caps still bound the sum. No gate, cap, threshold, band, metric, seed, population, selection order or meaning changes. No release-gate or nightly run before the Phase 5.3 add-plans land. Excepted by D-38 (step M-0b): in plan 08.1-15 no step is started by a session. Excepted by D-39 (step M-0c): in plan 08.1-08 no step is started by a session | 2026-11-29: order relayed about 12:12Z, amended form confirmed about 13:55Z (relayed); 2026-11-30: D-39 added (relayed) |
| Names | What the medical projects are called | Relayed: the Supabase project `fsgaeysipkukqoocgzbx` and its Vercel project are the medical site, the database and deployment for medical customers; they are called "medical", never "eval". The Vercel project is renamed `rag-med` (same project id). No staging database exists yet; `myrag-staging` is planned and created by the owner when needed (Part 5) | 2026-11-29, about 13:40Z and 13:45Z (relayed) |
| D-33 | Whether a separate clean production project is built for medical (point 12 of the earlier waiting list) | No. The present project (Supabase `fsgaeysipkukqoocgzbx`, Vercel `rag-med`) stays the medical customers' database and deployment; `myrag-staging` comes later. The go-live of Phase 8.1 therefore happens on the present project, by the Phase 8 checklist; no go-live step was added or removed. The Phase 8 texts of the milestone (the roadmap's Phase 8, `ENVIRONMENT-TOPOLOGY.md`) still describe a clean production project for every domain; for medical they are aligned when Phase 8 is planned | 2026-11-29, about 16:15Z (relayed) |
| D-34 | Evaluation use of the hosted reranker (egress row E1) | Allowed, for evaluation runs on the drafted selection set: reference (b), the V arms, the answer runs and their cost probe. Plan 08.1-01 copies the decision into the egress register's decisions log as `E1 evaluation use: allowed (2026-11-29)`; no session writes that line before. Customer data for E1 stays pending until the opt-out is confirmed (step M-3, D-28: no V arm is the candidate), and real items at the scorecard read are asked at the checkpoint of plan 08.1-18. The runs stay under the rule of row M4: a step with a certain estimate under USD 3.00 that changes nothing on the site runs automatically; everything else is yours to start | 2026-11-29, about 16:15Z (relayed) |
| D-35 | Training use of the corpus (licence row C1; it was decision N11) | Allowed: the ingested product-information documents may be used for the fine-tune training of plan 08.1-15. This goes beyond the licence text, which the research reads as unclear for training and which D-26 covers for internal evaluation only; you gave the decision knowingly, and the licence register records it on row C1 as an owner decision, not as a licence verification. Plan 08.1-01 writes the register line `C1: use: yes with condition (2026-11-29) condition names training` from this decision and does not ask again. Plan 08.1-15 checks for that line before anything is exported: with it the arm can run (after headroom, your host decision, the egress decisions and the cap); without it the arm is recorded `fine-tune arm: not run (no licensed training corpus)`. The corpus permission for go-live (step M-8) is a separate matter and stays open | 2026-11-29 (relayed) |
| D-36 | The host rented for the in-memory check of the open rerankers (plan 08.1-08) | No egress restriction on that host: no allowlist is set up on it and no such step is planned. Its inputs stay what the plan registers: public corpus text and golden items. No customer-uploaded document is put on it. The egress register has row E10 for the host (evaluation use allowed, customer data refused); plan 08.1-01 writes both lines. The rental is billed by time, so it is on your sheet (row M4), inside the MEMORY cap | 2026-11-29 (relayed) |
| D-38 | Who starts the steps of the fine-tune arm (plan 08.1-15, labels FT-DATA and FT-TRAIN) | You start every one of them, free reads included; no session starts any. Before each step the session teaches it: what it does, the command, what it costs, what to look at. Then you start it, one step at a time, and the record gets one line for that step, `<LABEL> step <k> owner start: <date>`, from your dated word, and for the four commands without a step number its line `FT-DATA command <name> owner start: <date>`. The plan has nine numbered steps (the read of the host's terms page and the rental; the export, the generation, the filter, the vector export, the query embeddings, the mining and the usage read) and four commands that write to the medical database (the training organisation, the ingest dry run, the ingest batch, the consent grant). A step you do not start is recorded `fine-tune arm: not run (owner decision)`. Every other plan keeps the rule of row M4. No gate, cap, threshold, band, metric, seed, population, selection order or meaning changes (rule R0-11 of the gates, last paragraph; amendment paragraph 17) | 2026-11-29, about 23:08Z (in person in the orchestrator session; relayed) |
| D-39 | Who starts the steps of the in-memory check (plan 08.1-08, label MEMORY) | You start every one of them, free reads and paid steps under USD 3.00 included; no session starts any. Before each step the session teaches it on a sheet entry, then you start it, one at a time. The record gets one `MEMORY step <k> owner start: <date>` for each step that was made and one `MEMORY owner start: <date>` for each day you started a step. The rental of the host for the open rerankers (step 6) is always yours. A step you do not start can end the plan with `MEMORY: not run (owner decision)`. Every other plan keeps the rule of row M4. No gate, cap, threshold, band, metric, seed, population, selection order or meaning changes (amendment paragraph 18) | 2026-11-30, about 10:22Z (in person; relayed) |

### Steps only the owner can do

About one hour of the owner's own time for the steps below, plus the reviewer's work, plus the time to start the run sheets (step M-0).

**Step M-0. Start each run sheet by hand (rule R0-11 as amended, D-32; every plan but 08.1-01, 08.1-02, 08.1-03, 08.1-17 and 08.1-19).** A session writes a run sheet for every step you have to start: the commands in order, the points where to stop, the estimate in US dollars with its basis, no secret on it. The orchestrator first assesses whether the step is necessary. You, or the owner desk, say yes and run it in your own shell with your own credentials, and tell the orchestrator the date and where the outputs are. The session then reads the outputs and writes the record with the line `<LABEL> owner start: <date>`. A step you do not start is recorded `not run (owner decision)`.

**Step M-0b. The fine-tune arm: every step is yours, after its teaching (D-38; plan 08.1-15 only).** In this plan no session starts anything, not even a free read. For each step in turn the session hands you a sheet entry with four parts: what the step does, the command, what it costs, what to look at in the output. You can ask about it. Then you start that one step by hand and tell the orchestrator the date and where the outputs are; the session reads them, writes the record with the line `<LABEL> step <k> owner start: <date>` for that step (or `FT-DATA command <name> owner start: <date>` for the four commands without a step number), and teaches the next one. The steps, in order: with your host decision, the read of the host's public terms page (FT-TRAIN step 1, USD 0.00); the training organisation, the ingest's dry run and batch and the consent grant (each with its command owner-start line); the export (FT-DATA step 1, USD 0.00); the generation (step 2, paid, stopped at its projection); the filter (step 3, paid, stopped at its projection); the vector export (step 4, USD 0.00); the query embeddings (step 5, paid, a few cents); the mining with its audit (step 6, paid, stopped at its budget); the read of provider usage (step 7, USD 0.00), which closes the data part in every outcome after its first start; and the rental of the training host with everything on it (FT-TRAIN step 2, inside the FT-TRAIN cap). The two dry-run projections and the tool configuration are computed by the session on its own files and call nobody; you see their results in the teaching of the step that follows. A step you do not start ends the arm with `fine-tune arm: not run (owner decision)`.

**Step M-0c. The in-memory check: every step is yours, after its teaching (D-39; plan 08.1-08 only).** In this plan no session starts anything, not even a free read or a paid step under USD 3.00. For each of the eight steps in turn the session hands you a sheet entry (what it does, the command, the cost, what to look at), you start that one step by hand, and the record gets `MEMORY step <k> owner start: <date>` and, on each new day, `MEMORY owner start: <date>`. The rental of the host for the open rerankers (step 6) is always on your sheet. Local reranking and counts after a download are not steps. A step you do not start can end the plan with `MEMORY: not run (owner decision)`.

What is on your sheets: every redeploy and every change of a deployment value (about 20 redeploys, each the same commit with other switch values); the missing migrations and every write to the medical database or its buckets (ingest and backfill, rechunk, relex, lexical statistics, the imports of rules, attributes and terminology with their dry runs where they need the admin token, review items, the consent record, profiles, the evaluation organisation, copies to the private bucket); every run of the harness against the site, probes included (the eval route can write rows while a recording switch of the deployment is on, so these are yours whatever they cost); the training run and every step on a rented host (the training host of plan 08.1-15, and the host for the open rerankers of plan 08.1-08, which gets two files only: public document text and drafted questions, D-36); every step of plan 08.1-15 (step M-0b, D-38) and plan 08.1-08 (step M-0c, D-39), free reads and paid steps under USD 3.00 included; every paid step estimated at USD 3.00 or more or with an uncertain estimate in plans that still use row M4; everything in plans 08.1-18 (the scorecard read) and 08.1-20 (the one-way steps).

What a session starts itself, each with an estimate line before and an actual-cost line after in the plan's record: free reads of Supabase, Vercel, the private bucket and provider usage; downloads of public files (the benchmark file, the agency's open-data listing, the templates); dry runs that write nothing; and, in plan 08.1-14 only, a paid model step whose estimate is certain and under USD 3.00 for the whole run (a hosted rerank call at a table price, the header simulation, the judge batch). In plans 08.1-08 and 08.1-15 a session starts nothing (steps M-0c and M-0b). Where an estimate turns out at USD 3.00 or more, or cannot be made certain, the step goes on a sheet for you in the plans that use row M4. `08.1-PLAN-INDEX.md`, section "Step classes per plan", lists every step with its class, estimate and basis.

**Step M-1. Name the medical reviewer (blocks plan 08.1-05).** Someone who reads Italian and has medical, pharmaceutical or nursing training: a pharmacist is the best fit for product information. Tell the orchestrator the role, not the name. The reviewer needs an account on the medical site and nothing else. Packs reach the reviewer through the private link the session gives you; never through a chat.

The workload, with the counts the research corrected (about four to five working days):

| Work | Count | Why this count |
|---|---|---|
| Check drafted items of golden v1: approve or reject with a reason | about 198 (every no-answer item, every multi-passage item, 60 others) | unchanged |
| Write real questions, each with its category | 240: 80 in a professional's wording, 80 in a lay person's wording, 80 whose answer is not in the documents | The tools give the verdict on about 70% of what is written (the part their document-group hash labels `dev`); the rest is an unread reserve. The ship check fails a category on one lost item when it has fewer than 51 items, so each category aims at 51 in the verdict part |
| Label each imported question in the review panel (answerable or not, evidence, expected answer) | 240 | each item must be labelled by the reviewer's own input |
| Mark a sample of public-benchmark questions "answerable without being told the document" | 30 | only if the benchmark file is built |
| Read the residue sheet of the cleaner (lines removed on real pages) | 5 documents | may be done by the owner instead |
| Check the wording of the notice in the prompt | 1 short text | |

Answerable questions are written only about the documents on the list the session provides (the held-out fifth of the corpus), before looking at any answer of the site.

**Step M-2. Grant the reviewer expert access (about 2 minutes, after the reviewer has signed up).** On the medical site, as operator admin, open the domain-experts admin page and grant the reviewer's account expert access to the medical tenant only. Do not make the reviewer an admin.

**Step M-3. Confirm the Voyage opt-out (about 10 minutes; decision N5).** Sign in to the Voyage dashboard with the account whose key is in the deployments. Voyage's documentation says customers "can opt-out" of storage and training, that the default state is "Opted In", and that opting out needs a payment method on file and the organisation admin role. Opt out, and tell the orchestrator the date. Until then no Voyage arm can be the candidate, and real items are better not sent to Voyage.

**Step M-4. If plan 08.1-02 reports `cli route: blocked`.** The repository's maintenance commands then cannot reach the medical database from the environment the read was made in (the inventory of plan 08.1-02 is a free read the session makes itself). The fix is yours: allow the project's own host for that environment, as the session will describe from the read's output; nothing is worked around.

**Step M-5. Turn on the eval route of the medical deployment (about 10 minutes; decision N6; blocks plan 08.1-04 task 3 and every scored run).** In the Vercel project `rag-med` set `RAG_EVAL_ENDPOINT_ENABLED=true`, a random `RAG_EVAL_SECRET` of at least 32 characters, and `RAG_EVAL_ALLOWED_SCOPES` with the two organisation ids the session gives you. Save the same value as the secret `RAG_EVAL_SECRET` of the environment in which the runs are started (through its credential form when that is a cloud environment); under R0-11 you start every run of the harness yourself. Do not paste it in a chat. Redeploy. For production the decision record will name `RAG_EVAL_ENDPOINT_ENABLED=false`.

**Step M-6. OpenRouter account settings (about 5 minutes; egress row E4).** For the account the medical deployment uses: refuse providers that may train on data, enforce zero-retention endpoints, keep private logging off. Tell the orchestrator the date.

**Step M-7. An admin token in your own shell when a sheet needs one.** The run sheets of plans 08.1-10, 08.1-12 and 08.1-16 call admin routes of the medical site (attribute schema, dictionary import, export of labelled items). Under R0-11 you run those commands yourself (they write to the medical database, or need this token): put a short-lived admin access token in the environment variable `RAG_ADMIN_BEARER` of the shell you run the sheet in. No session receives it.

**Step M-8. The corpus permission (before go-live; D-26).** Ask the agency for written permission for a for-profit site to serve answers and quotes from its product-information documents, or get a legal opinion. Plan 08.1-20 records `met` or `not met`.

### Decisions

Each has a recommendation. "Blocks" names the first plan that cannot run without it. X decisions are cross-domain. Plan 08.1-01 puts all of them on one sheet and records your answers.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| N1 | **Resources by licence row.** `08.1-LICENCE-REGISTER.md` has 45 rows read on the authorities' own pages. A row is used only with your `use: yes` | per row: yes / no / yes with the row's condition | Yes for: the agency's open-data listing (T1) and its classification table inside the site only (T5), the European templates for section headings (T13), the open models for in-memory checks and as fine-tune bases (M1 to M4, M13 to M15), the Voyage rows for evaluation (M10, M11). Not now for the rest. Rows marked not verified, not usable or dropped stay unused | 08.1-06, 08.1-08, 08.1-10, 08.1-12 |
| N2 | **Third parties, row by row.** `08.1-EGRESS-REGISTER.md` has one row per party. Each needs two answers: may evaluation runs send their questions and public document text to it; may the site send customer questions to it. A question on a medical site can describe a person's health. A third answer comes at the checkpoint of plan 08.1-18, per party and role: may the scorecard read send the reviewer's real items to it | per row: evaluation use allowed / refused; customer data allowed / refused / pending; at the checkpoint, real-item evaluation allowed / refused / not decided for each of five roles | Evaluation: allowed for OpenAI embeddings (E3), OpenRouter with the settings of step M-6 (E4), DeepInfra (E5) and, for train-role document text only, the query generator's host (E6); for Voyage (E1) allowed with the drafted set now, and with real items only after the opt-out of step M-3. Not asked again: Voyage's evaluation use (D-34) and the rented host of plan 08.1-08, row E10 (D-36). Customer data: decided at the checkpoint of plan 08.1-18 for the parties of the candidate | 08.1-07 and every scored run |
| N3 | **Fine-tuning host (D-29).** Training needs a GPU machine the project does not have | (a) a cloud GPU rented per run, inside a cap / (b) no fine-tune arm | **(a), but only if the in-memory check of plan 08.1-08 shows headroom**; otherwise (b). The arm stops at an evaluation inside the training bundle; serving a tuned model is a further wave with its own costs. You are asked again in plan 08.1-15 with the numbers, and with the first step to start: the read of the host's terms page (step M-0b) | 08.1-15 |
| N5 | Voyage opt-out confirmed | confirmed with date / not yet | Confirm before the checkpoint of plan 08.1-18 (step M-3) | a Voyage arm as candidate |
| N6 | Eval route on the medical deployment | allow (step M-5) / refuse | Allow. Without it no arm can be scored through the application. It is scoped to two organisation ids and a secret | 08.1-04 |
| N8 | **Sibling answers.** With the dictionary, a question about a product that is not in the corpus may get an answer from another product of the same active ingredient | (a) such a question must still be refused; an answer counts as a false answer / (b) such an answer counts as correct | **(a).** It is what the scoring tools do, and on a medical site an answer about another product is a risk. A change must be registered before the reviewer writes | 08.1-05 |
| N9 | Provenance of the real items | accept / refuse | Accept. The review path records a reviewer's imported questions as "historical". The records will say they are the reviewer's own questions. No other route makes items count as real | 08.1-05 |
| N10 | **The twelve values of reference (b).** The seven relayed ones and the five no relay named | confirm or correct each, with its date. Relayed: pipeline `v2`; lexical search on; the Voyage reranker; supported languages `en,zh,it`; primary language `en`; context tagging on; the injection check at `drop`. Not relayed: the reranker tier, any reranker model per language, the ingest pipeline value, the generator model, whether a system prompt is set | Read them in the Vercel dashboard of the general site; the sessions do not read production. A corrected value is written into the registered file by one amendment before any run | 08.1-02 |
| N11 | **Training use of the corpus (licence row C1).** | answered on 2026-11-29 (table "Answered so far", D-35): allowed for the fine-tune training of plan 08.1-15, an owner decision beyond the licence text, given knowingly | Not asked again. Plan 08.1-01 writes the register line from the recorded decision | none (plan 08.1-15 now waits only for headroom, the host, the egress rows and the cap) |
| Benchmark addition | Whether the documents the public benchmark needs are added to the corpus | add (projected cost on the record, inside the BENCH cap) / no addition | Decide in plan 08.1-06 with the counts. Without the addition the benchmark kind will probably read "no fit" | 08.1-06 |
| Caps | Spend caps, in US dollars, approved before each run | READINESS 5.00; REVIEW 2.00; BENCH 3.00; TRACER 5.00; QUERY 3.00; MEMORY 6.00; STRUCT-DATA 2.00; STRUCT 8.00; TERMS 3.00; COMBINED 4.00; ANSWERS 15.00; FT-DATA 10.00; FT-TRAIN 15.00; SCORECARD 10.00 | Approve as listed ($91.00 in all, through keys that already have limits), or lower any of them. Each is recorded as `<LABEL> cap approved: $<n>.<nn> (<date>)` and copied into its plan's record | each plan's first paid call |
| M2 | Medical reviewer | (a) a pharmacist or clinician, Italian-reading, the work of step M-1 / (b) review of golden v1 only, no real set / (c) none | (a). Without the real set there is no scorecard, and DOM-01 then blocks go-live | 08.1-05 |
| M4 | Redeploys of `rag-med` for arm runs | answered on 2026-11-29 in the amended form (table "Answered so far", D-32): a redeploy changes the medical site, so the owner starts each one by hand whatever it costs; no session is pre-authorised for a redeploy | The plans need about 20 redeploys, each the same commit with other switch values; each is a line of a run sheet (step M-0) | 08.1-04, 08.1-07 |
| M5 | Customer uploads on the medical site at launch | (a) operator's public corpus only at launch / (b) customers may upload from day one | (a) | go-live |
| M6 | Notice on the medical site that it gives no medical advice | add through the deployment's system prompt (placeholder kept) / no notice | Add. It is deployment configuration, not code. If the prompt arm fails its registered rule, a notice outside the prompt needs a small generic capability (Phase 9 request 17) | 08.1-14 |
| M8 | Voice on the medical site | not offered at launch / offered | Not offered at launch; the scorecard then reads text chat only | go-live |
| X1 | **Where a site's calibrated refusal threshold lives.** The app reads thresholds from one file built into the code, keyed by reranker, model and language. The research confirmed that no environment value selects another file | (a) commit the medical cell to the shared file / (b) a small domain-neutral capability: cells per deployment, planned in Phase 9 / (c) a release branch per site | **(b).** Until it exists the calibrated threshold is measured (plan 08.1-13) and not applied | applying a threshold (later wave) |
| X2 | **The scorecard population** | (a) each domain's reviewer writes and labels a real set / (b) accept a provisional verdict on the drafted set | (a), with the corrected counts of step M-1: the verdict is read on the part the tools label `dev` (at least 100 items, at least 25 must-refuse; aim 51 per category), and the rest is an unread reserve | 08.1-05; Legal's later waves |

M1 (Voyage reranking and third-party data) is replaced by D-28, N2 and N5. M3 (spend caps) is replaced by the row "Caps". M7 (a domain embedding binding) is now gated by the in-memory headroom reading and is a later wave.

**Two decisions come back with numbers during the phase:** the checkpoint of plan 08.1-18 (read the scorecard now, run a later arm first, or stop; a real item that an arm has read cannot be unread), and plan 08.1-19 (the site's settings, with the verdict on record).

### What the sessions do without the owner (Phase 8.1)

Under rule R0-11 as amended on 2026-11-29 (D-32) a session does this without the owner, in every plan but 08.1-15 (the first two points do not apply there, D-38):

- Start a free read itself, with the line `<LABEL> step <k> estimate: $0.00 (...)` before it and `<LABEL> step <k> actual: $0.00` after it: reads of Supabase, Vercel, the private bucket, the ledger and provider usage, downloads of public files, dry runs that write nothing.
- Start a paid step itself only when it changes nothing on the medical site and its estimate is certain and under USD 3.00 for the whole run (plans 08.1-08 and 08.1-14), with the estimate line before it, the command's spending limit set to the estimate, and the actual-cost line after it. An actual of USD 3.00 or more is reported to you at once, and no later step of that label is then started by a session.
- Write the run sheet for every other step, with its estimate and basis: the commands in order, the target check, the points where to stop.
- Work on files already in the repository or in its private directories: build tenant data files, the split record and the review packs, run the local tools on outputs (baseline files, paired readings, scoring of traces the owner's run produced).
- After the owner has started a step: read the outputs, write the record and the operations lines, and run the record checks.
- In plan 08.1-15, the fine-tune arm (D-38): start no step, a free read included. Teach each step first on its sheet entry (what it does, the command, what it costs, what to look at), answer the owner's questions, wait for the owner's start, then read the outputs and write the step's lines, among them `<LABEL> step <k> owner start: <date>` from the owner's dated word. Work on its own files stays the session's: the tool configuration and its amendment, the two dry-run projections, the local counts, the record.
- Never write, reword or label an item; never write an owner start line in advance; never split a run to stay under the limit.

A session never starts a step that changes the medical site (a redeploy, a deployment value, a migration, a write to the database or its buckets), a run of the harness against the site, a training run, a step with an uncertain estimate, or any step of plans 08.1-15, 08.1-18 and 08.1-20. It runs no release gate and no nightly before the Phase 5.3 add-plans land.

They never touch general production or the legal project, never commit corpus, question, rule, terminology or prompt text, never change a repository default, never activate a profile or a model, and never apply a setting to the site before the owner's decision record.

### Waiting for the owner (as of 2026-11-29)

Nothing in this list has been decided for the owner. Each point names the first plan it blocks. Answered and no longer in this list (table "Answered so far"): what the medical project is at go-live (D-33); evaluation use of the hosted reranker (D-34); training use of the corpus, decision N11 (D-35); the host rented for plan 08.1-08 (D-36); the order of the arms (D-30, confirmed). The three confirmations still asked keep the ids plan 08.1-01 uses for them: W12, W13 and W14.

1. **Voyage (row E1): the opt-out, and real items.** The account's retention and training opt-out, confirmed with its date (step M-3, decision N5): until then `E1 customer data` stays pending and no Voyage arm can be the candidate. The Voyage arms themselves run, since evaluation use is allowed (D-34). First blocked: the candidate line at the checkpoint of plan 08.1-18. And whether real items may be sent to Voyage at the scorecard read: without it reference (b) cannot be read and the verdict `better` is impossible. First blocked: the read of plan 08.1-18.
2. **Evaluation use of the other parties (decision N2).** Row E3 (the query embedding of every arm and both references): first blocked plan 08.1-07, the first scored runs. Row E4 (generator and judge): first blocked plan 08.1-14, whose answer runs and cost probe need E1, E3 and E4 at `evaluation use: allowed` together; E1 is answered. Row E5: the hosted models of the in-memory checks of plan 08.1-08. Row E6: the query generation of plan 08.1-15.
3. **Real items to the other parties at the read:** query embedding (row E3), generator and judge model (row E4), judge embeddings (row E3, or E4 when routed through the router). With any of the five roles not allowed, nothing is sent and the read waits. First blocked: the read of plan 08.1-18.
4. **The twelve values of reference (b)** (decision N10): the seven relayed ones and the five no relay named. No run is prepared before every value is confirmed or corrected. First blocked: plan 08.1-02 task 3 (the registration record), and through it every run from plan 08.1-07 on.
5. **X1:** where a site's calibrated refusal threshold lives. No planned plan is blocked: plan 08.1-13 measures the calibration and does not apply it. Blocked: the later wave that applies a threshold to the site.
6. **X2 and the reviewer** (decision M2, step M-1): the reviewer is named and also writes the real set. First blocked: plan 08.1-05. Without the real set plan 08.1-16 ends `not met` and the scorecard of plan 08.1-18 cannot be read.
7. **The corpus permission** (step M-8, D-26): the agency's written permission or a legal opinion. Hard precondition of go-live; the licence register's line `C1 go-live precondition:` reads `not met` until then. First blocked: precondition P1 of plan 08.1-20. No earlier plan waits for it.
8. **The fine-tuning host** (decision N3, D-29) and the egress decision for that host (row E7). Asked in plan 08.1-15 with the numbers, and only when the in-memory check shows headroom; training use of the corpus is allowed (D-35). With a host you start the read of its terms page, and after it every other step of the arm, each after its teaching (step M-0b, D-38). First blocked: plan 08.1-15 task 1.
9. **The spend caps** (row "Caps") and **the licence rows to use** (decision N1). Each cap blocks the first paid call of its plan; the first is READINESS in plan 08.1-04. The licence rows block, in order: plan 08.1-06 (the benchmark row and the listing), plan 08.1-08 (the model rows), plan 08.1-10 (the listing, its classification table and the templates), plan 08.1-12 (the listing).
10. **R0-11: one classification left for you to correct (confirmation W12).** The rule is confirmed in its amended form (D-32; table "Answered so far", row M4; step M-0). One reading of the plans stays yours to change: runs of the harness against the site and training runs are always put on your sheet, whatever they cost, because what they write or cost cannot be shown in advance. First affected: the probe of plan 08.1-04 task 3, then every run from plan 08.1-07 on.
11. **The settings after `no_gain`** (plan 08.1-19; confirmation W13). The plans read rule G19-2 as: reference (b)'s values are those of the registered file, with its language settings (`en,zh,it`, primary `en`). Reference (b) with the site's Italian settings is arm V0, and an arm's values ship only after `better`. D-06 asks for Italian only in every medical arm; D-12 asks for the general configuration after `no_gain`. Confirm that D-12 holds for this case, or say that the Italian settings apply to a general configuration too. First blocked: plan 08.1-19.
12. **Two clarifications of the selection rule G13-3 (confirmation W14),** written into the gates on 2026-11-29 so that a check can apply them: the control cuts V2C and L2C count among the sixteen arms that can be selected; and the number of components in the tie-break is the one the component list gives (0 for the base and control arms, 1 for each single arm, the number of stacked components for a combined arm). Confirm both, or correct them before any run. First blocked: plan 08.1-13.
