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

## Part 6. Medical site tuning (Phase 8.1) and the cross-domain scorecard

**Status:** PROPOSED (planning branch `plan/v6-domain-tuning`, 2026-11-28). Nothing below has been done. The planning session touched no Supabase or Vercel project.

**Why this part exists.** Each domain site must give customers of its field measurably better answers than the general system (owner, 2026-11-28 about 21:30Z). The medical site still runs the general defaults and the medical experiments were never applied. Phase 8.1 applies them through switches, tenant data and tools, and every domain now goes live only with a scorecard (`.planning/proposed/v6.0-domain-sites/DOMAIN-SCORECARD.md`). This part is kept in the same file as the Legal steps so the owner has one list; decisions X1 to X3 apply to Legal and Finance too.

Off limits throughout: general production (`ppvywaxrycaxrtrrditl`). Phase 8.1 acts only on the medical pre-launch project (`fsgaeysipkukqoocgzbx`, `myrag-medical-eval`).

### Steps only the owner can do

About 20 minutes of the owner's own time, plus the reviewer's work.

**Step M-1. Name the medical reviewer (blocks plan 08.1-03).** Someone who reads Italian and has medical, pharmaceutical or nursing training: a pharmacist is the best fit for product information. Tell the orchestrator the role, not the name. The work is about three working days: check 198 drafted items (approve or reject with a reason), then write about 250 questions a professional would really ask of these documents (at least 60 of them with no answer in the documents), and label the imported questions in the site's review panel. The reviewer needs an account on `https://myrag-medical-eval.vercel.app` (sign-up page) and nothing else. Pass the review pack to the reviewer through the private link the session gives you; never through a chat.

**Step M-2. Grant the reviewer expert access (about 2 minutes, after the reviewer has signed up).** On the medical site, as operator admin, open the domain-experts admin page and grant the reviewer's account expert access to the medical tenant only. Do not make the reviewer an admin. If you prefer, tell the orchestrator "grant it" and the session calls the same admin route.

**Step M-3. Read the Voyage data terms before answering decision M1 (about 10 minutes).** Open Voyage AI's terms of service and its data-retention and privacy pages while signed in to the account whose key is in the deployments. Save the wording with the date (a PDF print in your own files is enough): whether inputs are retained, for how long, whether they are used for training, and whether the account can opt out. If the dashboard offers an opt-out of data retention or training, turn it on and note the date. The planning session did not read these pages and makes no claim about what they say.

**Step M-4. If plan 08.1-01 reports `cli route: blocked`.** The session then cannot run the repository's maintenance commands against the medical database. The fix is yours: allow the project's own host for the cloud environment, as the session will describe; nothing is worked around.

### Decisions

Each has a recommendation. "Blocks" names the first plan that cannot run without it. X decisions are cross-domain.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| M1 | **Voyage reranking and third-party data.** The Voyage reranker receives each question and the texts of about 50 candidate chunks. The AIFA leaflets are public; customer uploads would not be; and a question on a medical site can itself describe a person's health. The in-memory gain came from this reranker (Recall@10 .793 to .897; false refusal 39.9% to 4.9%); the local reranker's gain is not measured yet | (a) Voyage, with its retention terms read and recorded (step M-3), for everything the site serves / (b) local reranker only: no question or chunk leaves for reranking; the measured gain may be much smaller / (c) Voyage for the public corpus only: evaluation now, and at go-live only while the site holds no customer upload | **(c) now, decided again at go-live.** Run both rerankers on DEV so the cost of (b) is known. Go live with Voyage only while knowledge-base writes on the medical site are limited to the operator's public corpus, with the terms of step M-3 on record and the third party named in the site's privacy note. Before any customer upload is accepted, choose between (a) with terms that cover customer data and (b). Note: reranker choice is one switch per deployment today; "Voyage for some documents, local for others" in one site is not possible without a new generic capability (a per-tenant reranker policy), which would be a Phase 9 item. Note also that every question already goes to the embedding and answer-model providers; this decision adds one more recipient, it does not create the first | 08.1-05 (Voyage arms) |
| M2 | Medical reviewer | (a) a pharmacist or clinician, Italian-reading, the work of step M-1 / (b) the same but review of golden v1 only, no real set / (c) none | (a). Without the real set there is no scorecard on real items, and DOM-01 then blocks go-live. With (b) or (c) the phase can still measure on DEV, and stops before go-live | 08.1-03 |
| M3 | Spend caps for the planned waves | DEV ladder $15; refusal calibration $8; resumed backfill, if needed, $5; reviewer set-up $2 | Approve as listed (about $30, through keys that already have limits) | 08.1-02, 08.1-05, 08.1-06 |
| M4 | Redeploys of `myrag-medical-eval` for arm runs | (a) pre-authorise, for this phase, environment changes and redeploys of this one project by the executing session, each logged, values restored after each run / (b) ask before each | (a). The ladder needs about nine redeploys; each is the same commit with other switch values. It never applies to another project | 08.1-02 (probe), 08.1-05 |
| M5 | Customer uploads on the medical site at launch | (a) operator's public corpus only at launch / (b) customers may upload from day one | (a), which also keeps decision M1 simple | go-live (later wave) |
| M6 | Notice on the medical site that it gives no medical advice | add through the deployment's system prompt (placeholder kept) and on the page / no notice | Add. It is deployment configuration, not code. Have the wording checked by someone qualified before a customer-facing launch; the planning session is not a lawyer | 08.1-04 (prompt text) |
| M7 | Domain embedding binding for medical | (a) evaluate one candidate (the dense model that read better on first-rank accuracy in memory) through the Phase 3.1.1 gate, in a later wave / (b) not now | (b) unless the DEV record shows first-rank accuracy as the remaining weakness: after reranking the candidate added nothing in memory, and its hosted latency failed the budget on one host | later wave |
| M8 | Voice on the medical site | not offered at launch / offered | Not offered at launch; the scorecard then reads text chat only | later wave |
| X1 | **Where a site's calibrated refusal threshold lives.** The app reads thresholds from one file built into the code (`eval/config/refusal-thresholds.json`), keyed by reranker, model and language. A cell calibrated on medical leaflets would apply to every site with the same reranker and language, and Legal (also Italian) would claim the same key | (a) commit the medical cell to the shared file: every Italian deployment with that reranker gets it / (b) a small domain-neutral capability: a named calibration set per deployment (one new switch, default off, planned in Phase 9), so each site reads its own cells / (c) deploy the medical site from a release branch that carries its own thresholds file | **(b).** (a) breaks "no repository default changes because of a domain" and collides with Legal; (c) makes the site's code differ from trunk. Until (b) exists, the calibrated threshold is measured (plan 08.1-06) and not applied, and the candidate keeps the similarity floor | later wave (threshold application); Legal's calibration |
| X2 | **The scorecard population.** The ship check counts only real items (written or labelled by a person through the review path); drafted items do not count even after review, and each drafted set has been read by its own experiments | (a) each domain's reviewer also writes and labels a real set (at least 100 TEST items, 25 of them no-answer), as in step M-1 / (b) accept a "provisional" verdict on the drafted set (a change of the ship rule) | (a) for every domain. It is the only option the existing tools support, and the only one where the verdict comes from items no arm has read. For Legal this adds question-writing to the reviewer's work of decision 7 | 08.1-03; Legal's later waves |
| X3 | **What "the general system" is in the comparison.** The registered reference is the repository's shipped defaults. The ledger records that general production was switched on 2026-11-26 to v2 with lexical search and the Voyage reranker; if that is still so, a medical candidate with the same switches equals what general customers already get | (a) reference = shipped defaults; general production's values scored as a reported third arm / (b) reference = general production's recorded values; the default reported / (c) both must be beaten | **(a), and tell the orchestrator general production's current retrieval switch values** (read them in the Vercel dashboard of the general site; the sessions do not read production). If the third arm equals the candidate, the record will say that the gain over the shipped defaults is not a gain over what the general site already runs, and domain-specific value then has to come from tenant data (rules, terminology, prompt, binding) | the scorecard (later wave) |

**X3 was answered on 2026-11-28 about 22:10Z** (relayed by the orchestrator, which read general production's non-secret values): general production runs `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage`, languages `en,zh`; lexical scoring, refusal threshold and query layer at their defaults. Both references stay in every scorecard, and the go-live comparison is against general production's configuration, because that is what a medical customer would otherwise get. Switches alone therefore cannot win: the medical gain has to come from the authoritative medical resources (terminology, the structure of the standard documents, domain models, fine-tuning) and per-deployment calibration.

### What the sessions do without the owner (Phase 8.1)

- Read the medical project and deployment, then record what they hold; apply missing trunk migrations to the medical database and rebuild lexical text and statistics, each operation logged.
- Change switch values of `myrag-medical-eval` for an arm run and restore them afterwards (under M4).
- Generate the tenant data files outside the repository and prove the import routes accept them in dry run.
- Import the reviewer's question file and promote the reviewer's labelled items; never write, reword or label an item.
- Run the arms and the calibration inside the caps and write the records.

They never touch general production or the legal project, never commit corpus, question, rule or terminology text, never change a repository default, and never apply a setting to the site before the owner's decision record.
