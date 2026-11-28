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

**Status:** PROPOSED (planning branch `plan/v6-domain-tuning`). Rewritten on 2026-11-28 by `/gsd-plan-phase 8.1`, after the phase research and the owner's decisions of that day. Nothing below has been done. The planning session touched no Supabase or Vercel project.

**Why this part exists.** Each domain site must give customers of its field measurably better answers than the general system (owner, 2026-11-28 about 21:30Z), and it gets there by being optimised with the field's authoritative resources. General production already runs v2 retrieval with lexical search and the Voyage reranker, so switches alone cannot win. Phase 8.1 has 20 plans (`.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-PLAN-INDEX.md`); every domain goes live only with a scorecard (`.planning/proposed/v6.0-domain-sites/DOMAIN-SCORECARD.md`). This part is kept in the same file as the Legal steps so the owner has one list; decisions X1 to X3 apply to Legal and Finance too.

Off limits throughout: general production (`ppvywaxrycaxrtrrditl`) and the legal project. Phase 8.1 acts only on the medical pre-launch project (`fsgaeysipkukqoocgzbx`, `myrag-medical-eval`).

### Answered so far

| # | Decision | Answer | Date |
|---|---|---|---|
| X3 | What "the general system" is in the comparison | Two references in every scorecard: the shipped defaults, and general production's recorded configuration (`RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage`, languages `en,zh`; lexical scoring, refusal threshold and query layer at their defaults). The go-live verdict is against general production's configuration | 2026-11-28, about 22:10Z |
| Corpus licence (D-26) | May the product-information documents be used | Internal evaluation continues. The agency's written permission, or a legal opinion, is a hard precondition of the medical go-live: a row of the licence register and a line of the go-live checklist. It does not block the planned work | 2026-11-28, about 22:35Z |
| Public benchmark (D-27) | Use of the one fitting public benchmark | Internal evaluation only, under the stricter "research use" reading: scoring only, never training, never shipped, files never committed | 2026-11-28, about 22:35Z |
| Voyage egress (D-28) | Hosted reranker and customer data | The owner is checking the account's retention and training opt-out. Until confirmed, every Voyage arm is "egress pending confirmation" and cannot be the candidate. The local reranker arm always runs | 2026-11-28, about 22:35Z |
| Arm order (D-30) | In which order the arms run | Structure and attributes; then the brand and active-ingredient dictionary; then refusal calibration; then embedder and fine-tune arms, only with headroom shown in memory first | 2026-11-28, about 22:35Z |
| One code base (D-31) | Fork per domain? | Never. Sites differ by configuration, data, models, prompts, evaluation and scorecard only | 2026-11-28, about 22:25Z |

### Steps only the owner can do

About one hour of the owner's own time in all, plus the reviewer's work.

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

**Step M-4. If plan 08.1-02 reports `cli route: blocked`.** The session then cannot run the repository's maintenance commands against the medical database. The fix is yours: allow the project's own host for the cloud environment, as the session will describe; nothing is worked around.

**Step M-5. Turn on the eval route of the medical deployment (about 10 minutes; decision N6; blocks plan 08.1-04 task 3 and every scored run).** In the Vercel project `myrag-medical-eval` set `RAG_EVAL_ENDPOINT_ENABLED=true`, a random `RAG_EVAL_SECRET` of at least 32 characters, and `RAG_EVAL_ALLOWED_SCOPES` with the two organisation ids the session gives you. Save the same secret for the session through the cloud environment's credential form. Do not paste it in a chat. Redeploy. For production the decision record will name `RAG_EVAL_ENDPOINT_ENABLED=false`.

**Step M-6. OpenRouter account settings (about 5 minutes; egress row E4).** For the account the medical deployment uses: refuse providers that may train on data, enforce zero-retention endpoints, keep private logging off. Tell the orchestrator the date.

**Step M-7. An admin token when a plan asks for one.** Plans 08.1-10, 08.1-12 and 08.1-16 call admin routes of the medical site (attribute schema, dictionary import, export of labelled items). Give the session a short-lived admin access token through the credential form when the orchestrator asks.

**Step M-8. The corpus permission (before go-live; D-26).** Ask the agency for written permission for a for-profit site to serve answers and quotes from its product-information documents, or get a legal opinion. Plan 08.1-20 records `met` or `not met`.

### Decisions

Each has a recommendation. "Blocks" names the first plan that cannot run without it. X decisions are cross-domain. Plan 08.1-01 puts all of them on one sheet and records your answers.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| N1 | **Resources by licence row.** `08.1-LICENCE-REGISTER.md` has 45 rows read on the authorities' own pages. A row is used only with your `use: yes` | per row: yes / no / yes with the row's condition | Yes for: the agency's open-data listing (T1) and its classification table inside the site only (T5), the European templates for section headings (T13), the open models for in-memory checks and as fine-tune bases (M1 to M4, M13 to M15), the Voyage rows for evaluation (M10, M11). Not now for the rest. Rows marked not verified, not usable or dropped stay unused | 08.1-06, 08.1-08, 08.1-10, 08.1-12 |
| N2 | **Third parties, row by row.** `08.1-EGRESS-REGISTER.md` has one row per party. Each needs two answers: may evaluation runs send their questions and public document text to it; may the site send customer questions to it. A question on a medical site can describe a person's health | per row: evaluation use allowed / refused; customer data allowed / refused / pending | Evaluation: allowed for OpenAI embeddings (E3), OpenRouter with the settings of step M-6 (E4), DeepInfra (E5) and, for train-role document text only, the query generator's host (E6); for Voyage (E1) allowed with the drafted set now, and with real items only after the opt-out of step M-3. Customer data: decided at the checkpoint of plan 08.1-18 for the parties of the candidate | 08.1-07 and every scored run |
| N3 | **Fine-tuning host (D-29).** Training needs a GPU machine the project does not have | (a) a cloud GPU rented per run, inside a cap / (b) no fine-tune arm | **(a), but only if the in-memory check of plan 08.1-08 shows headroom**; otherwise (b). The arm stops at an evaluation inside the training bundle; serving a tuned model is a further wave with its own costs. You are asked again in plan 08.1-15 with the numbers | 08.1-15 |
| N5 | Voyage opt-out confirmed | confirmed with date / not yet | Confirm before the checkpoint of plan 08.1-18 (step M-3) | a Voyage arm as candidate |
| N6 | Eval route on the medical deployment | allow (step M-5) / refuse | Allow. Without it no arm can be scored through the application. It is scoped to two organisation ids and a secret | 08.1-04 |
| N8 | **Sibling answers.** With the dictionary, a question about a product that is not in the corpus may get an answer from another product of the same active ingredient | (a) such a question must still be refused; an answer counts as a false answer / (b) such an answer counts as correct | **(a).** It is what the scoring tools do, and on a medical site an answer about another product is a risk. A change must be registered before the reviewer writes | 08.1-05 |
| N9 | Provenance of the real items | accept / refuse | Accept. The review path records a reviewer's imported questions as "historical". The records will say they are the reviewer's own questions. No other route makes items count as real | 08.1-05 |
| N10 | Values of general production the relay did not name | tell the orchestrator: the reranker tier, any reranker model per language, the ingest pipeline value, the generator model, whether a system prompt is set | Read them in the Vercel dashboard of the general site; the sessions do not read production | 08.1-02 |
| Benchmark addition | Whether the documents the public benchmark needs are added to the corpus | add (projected cost on the record, inside the BENCH cap) / no addition | Decide in plan 08.1-06 with the counts. Without the addition the benchmark kind will probably read "no fit" | 08.1-06 |
| Caps | Spend caps, in US dollars, approved before each run | READINESS 5; REVIEW 2; BENCH 3; TRACER 5; QUERY 3; MEMORY 6; STRUCT-DATA 2; STRUCT 8; TERMS 3; COMBINED 4; ANSWERS 15; FT-DATA 10; FT-TRAIN 15; SCORECARD 10 | Approve as listed (about $91 in all, through keys that already have limits), or lower any of them | each plan's first paid call |
| M2 | Medical reviewer | (a) a pharmacist or clinician, Italian-reading, the work of step M-1 / (b) review of golden v1 only, no real set / (c) none | (a). Without the real set there is no scorecard, and DOM-01 then blocks go-live | 08.1-05 |
| M4 | Redeploys of `myrag-medical-eval` for arm runs | (a) pre-authorise, for this phase, environment changes and redeploys of this one project by the executing session, each logged, values restored after each run / (b) ask before each | (a). The plans need about 20 redeploys; each is the same commit with other switch values | 08.1-04, 08.1-07 |
| M5 | Customer uploads on the medical site at launch | (a) operator's public corpus only at launch / (b) customers may upload from day one | (a) | go-live |
| M6 | Notice on the medical site that it gives no medical advice | add through the deployment's system prompt (placeholder kept) / no notice | Add. It is deployment configuration, not code. If the prompt arm fails its registered rule, a notice outside the prompt needs a small generic capability (Phase 9 request 17) | 08.1-14 |
| M8 | Voice on the medical site | not offered at launch / offered | Not offered at launch; the scorecard then reads text chat only | go-live |
| X1 | **Where a site's calibrated refusal threshold lives.** The app reads thresholds from one file built into the code, keyed by reranker, model and language. The research confirmed that no environment value selects another file | (a) commit the medical cell to the shared file / (b) a small domain-neutral capability: cells per deployment, planned in Phase 9 / (c) a release branch per site | **(b).** Until it exists the calibrated threshold is measured (plan 08.1-13) and not applied | applying a threshold (later wave) |
| X2 | **The scorecard population** | (a) each domain's reviewer writes and labels a real set / (b) accept a provisional verdict on the drafted set | (a), with the corrected counts of step M-1: the verdict is read on the part the tools label `dev` (at least 100 items, at least 25 must-refuse; aim 51 per category), and the rest is an unread reserve | 08.1-05; Legal's later waves |

M1 (Voyage reranking and third-party data) is replaced by D-28, N2 and N5. M3 (spend caps) is replaced by the row "Caps". M7 (a domain embedding binding) is now gated by the in-memory headroom reading and is a later wave.

**Two decisions come back with numbers during the phase:** the checkpoint of plan 08.1-18 (read the scorecard now, run a later arm first, or stop; a real item that an arm has read cannot be unread), and plan 08.1-19 (the site's settings, with the verdict on record).

### What the sessions do without the owner (Phase 8.1)

- Read the medical project and deployment and record what they hold; apply missing trunk migrations to the medical database; rebuild lexical text and statistics; each operation logged.
- Change switch values of `myrag-medical-eval` for an arm run and restore them afterwards (under M4), after checking that no v5.0 live check is in progress there.
- Build tenant data files outside the repository from the licensed sources, prove them in dry runs, and import them into the eval tenant.
- Import the reviewer's question file as it is and promote the reviewer's labelled items; never write, reword or label an item.
- Run the in-memory checks and the arms inside the caps, and write the records.

They never touch general production or the legal project, never commit corpus, question, rule, terminology or prompt text, never change a repository default, never activate a profile or a model, and never apply a setting to the site before the owner's decision record.
