# Legal domain site: owner steps and owner decisions

**Status:** PROPOSED (planning branch `plan/legal-domain`; revised on `plan/legal-phase10-v2`). Nothing below has been done. No Supabase or Vercel project was created or touched by the planning session.
**Date:** 2026-11-28 (v1); revised 2026-11-28 for v2 after the owner approved the domain briefs: Part 1 gains steps 6 to 9, Part 2 two rows, Part 3 marks decisions 2, 3, 7, 12 and 13 as decided and adds decisions 19 to 42. Revision 1 of the v2 plans (plan check, same day): the reviewer's dictionary pass is plan 10-22 and the scorecard's verdict and settings decision are plan 10-23 (plans 10-09 and 10-21 were split; nothing else moved), and decision 33 now says plainly that no embedding enters the go-live configuration in this phase.

**What the legal project is.** Legal is a future production site. The project created below is legal's **pre-launch environment**: corpus, golden set and settings are worked out there. At go-live the owner creates a second, clean project in the same organisation for production (built from the setup file and migrations, corpus ingested fresh), and this first project becomes **legal-staging**. The names `myrag-legal` and `myrag-legal-eval` are kept for the pre-launch pair; the production pair is named at go-live. Full model, go-live checklist and costs: `.planning/proposed/v6.0-domain-sites/ENVIRONMENT-TOPOLOGY.md`.

**Where projects go.** Legal and, later, finance projects (pre-launch and production) go in the Pro organisation "ChenGuang's Org", the same account as `myrag-medical`. Only the shared code staging `myrag-staging` goes in the production account's Free organisation; its owner steps are in Part 5 and are done later, when it is first needed.

Off limits throughout: production (`ppvywaxrycaxrtrrditl`, myrag.laoxiang.app) and the medical project (`fsgaeysipkukqoocgzbx`, myrag-medical-eval). No step here reads or writes either.

Note on the precedent: the ledger and `.planning/OWNER-LIVE-RUNBOOK.md` record that `myrag-medical-eval` exists and which database it uses, but not how it was created. The steps below are therefore written out in full rather than as "same as medical".

## Part 1. Steps only the owner can do

About 30 minutes in total for steps 1 to 5. Steps 1 to 3 unblock plan 10-01; steps 4 and 6 belong to plan 10-04. The v2 steps 7 to 9 are each needed only by the plan named in their heading.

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

- **Site URL:** `https://rag-leg.laoxiang.app` (v2: the legal site's public address, owner decision of 2026-11-28; see step 6)
- **Redirect URLs:** add `https://rag-leg.laoxiang.app/**`, and keep `https://myrag-legal-eval.vercel.app/**` as a second entry so the Vercel host still works while the address is being attached

Sign-in for the eval site is email and password only (decision 10), so no OAuth provider needs to be set up. Create your own account on the site's sign-up page; the session then marks it as admin and creates the eval organisation (plan 10-04), and you confirm you can open the admin pages.

### Step 5. Keys (only if you want them separate)

Nothing to do if you accept decision 11. The cloud sessions already reach OpenRouter, Voyage, Cohere, DeepInfra and the Supabase API through the proxy. The Vercel deployment needs its own copies of the keys it uses at runtime; the recommended route copies the names and values from `myrag-medical-eval` inside Vercel (**Settings → Environment Variables → the menu on each variable**, or the session does it through the connector on your "go"), so no key passes through a chat.

### Step 6. Public address `rag-leg.laoxiang.app` (v2; about 10 minutes, with plan 10-04)

The legal site's public address is `rag-leg.laoxiang.app` (your decision of 2026-11-28; requirement ENV-08). It points to the pre-launch deployment now and is re-pointed to the clean production deployment at go-live.

1. In Vercel open the project `myrag-legal-eval`, **Settings → Domains**, type `rag-leg.laoxiang.app` and click **Add**.
2. Vercel shows one DNS record to create (normally a `CNAME` for the name `rag-leg` pointing to the value Vercel displays). Create exactly that record at the DNS provider of `laoxiang.app`. Wait until the domain row in Vercel shows **Valid Configuration**.
3. Tell the orchestrator "address attached". The session then sets `NEXT_PUBLIC_SITE_URL` to `https://rag-leg.laoxiang.app` through the connector and asks for your "go" before the deployment (the value is built into the site, so it needs a new build).
4. Do step 4 above with the public address (Site URL and Redirect URLs in the `myrag-legal` Supabase project).
5. Open https://rag-leg.laoxiang.app and sign up there.

Later, at go-live (the Phase 8 checklist, not now): the same domain is removed from `myrag-legal-eval` and added to the production Vercel project, and the production Supabase project gets the Site URL and Redirect URLs. The pre-launch project then keeps only its `vercel.app` host. Until that day the sessions never move the address.

### Step 7. IATE export (v2; about 20 minutes, for plan 10-09; only if you answer decision 34 with (a))

The IATE terminology file can be taken only with an EU Login account, and no session may register one.

1. Open https://iate.europa.eu and sign in with your EU Login (create the account yourself if you have none; do not share its password).
2. Open the download or export page and choose: language **Italian**; domain **law** with all its subdomains, and **LAW (CJEU)**; term types **Term**, **Abbreviation**, **Short form**; evaluation **Preferred**, **Admitted**, **Deprecated**; reliability **3** and **4** stars; format **TBX**.
3. Start the export and download the file when it is ready (it stays available for 7 days).
4. In the Supabase dashboard of `myrag-legal` open **Storage → eval-artifacts**, create the folder `terminology` and upload the file there. Do not send it through a chat.
5. Tell the orchestrator "export uploaded". If you prefer not to do this, answer decision 34 with (b); the dictionary is then built from EuroVoc and the lawyer's abbreviation table only.

### Step 8. The lawyer reviewer's account (v2; about 5 minutes of yours, for plans 10-06, 10-22, 10-13 and 10-16)

1. Ask the reviewer to open https://rag-leg.laoxiang.app and sign up with email and password.
2. Tell the orchestrator the first three characters of that email only. The session grants the account the reviewer role for the labelling organisation and nothing else.
3. Pass on to the reviewer, when each plan asks: the golden-set review pack (10-06), the terminology samples and the abbreviation table (10-22), the list of documents and the writing brief for the real set (10-13), and the prompt and notice wording (10-16). Everything the reviewer returns comes back through you.

For plan 10-13 the session also asks for your "go" to turn the review panel on for the pre-launch site (one deployment value, one redeploy).

### Step 9. Fine-tuning access (v2; about 15 minutes, for plans 10-15 and 10-18; only if you approve the fine-tune caps in decision 25)

1. **Anthropic key (plan 10-15).** The fine-tuning pipeline calls the Anthropic API directly. If the cloud environment has no network secret for `api.anthropic.com`, create a key at https://console.anthropic.com/settings/keys with a spend limit near the approved caps, and save it in the Claude cloud environment settings under **Network secrets** for the host `api.anthropic.com`. Never paste it into a chat.
2. **GPU host (plan 10-18).** Create an account at the host you choose in decision 27 (recommended: RunPod, Secure Cloud tier, https://www.runpod.io/console), add a payment method with a balance of at most the $25 cap, and give the session access through the credential form. Do not use a community-hosted tier. The session starts one machine with an automatic stop, trains once, copies the result back and deletes the machine and its disk; you can confirm in the host's console that nothing is left running.

Cost: at most the caps of decision 25 ($3 pilot, $20 stage 1, $0.50 query vectors, $25 GPU). Nothing is spent before your "go" in plan 10-18.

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
| v2: review and evaluation | `RAG_DOMAIN_EXPERT_REVIEW` (set by plan 10-13 on your "go"); `RAG_SEMANTIC_CACHE` (`off`); only during plan 10-21 and removed at its end: `RAG_EVAL_ENDPOINT_ENABLED`, `RAG_EVAL_SECRET` (S), `RAG_EVAL_ALLOWED_SCOPES` |
| v2: the legal configuration | `RAG_SYSTEM_PROMPT` (the legal prompt, value kept outside the repository) and the switches of `configs/legal-candidate.json`, written only after the scorecard and your settings decision. Never set: `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT` (when either is set the application does not use `RAG_SYSTEM_PROMPT`) |

The values of the non-secret switches for each stage are in the plans (10-04 for the baseline) and in the files under `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/configs/`. The arms of plans 10-12 to 10-19 run in local processes and do not change the deployment.

## Part 3. Decisions the owner must make

Each has a recommendation. "Blocks" names the first plan that cannot run without it.

**Decided on 2026-11-28 (about 22:00Z to 22:25Z); recorded by plan 10-01 without being asked again:** decision 2 (Micro compute), decision 3 (a) (Constitutional Court only), decision 7 (a) (an Italian-reading lawyer reviews at least 150 items), decision 12 (the caps of about $32 are approved; every new resource is reported separately, see decision 25), decision 13 (multi-tenant). Also decided then, with no row of their own: the site is Italian only; the public address is `rag-leg.laoxiang.app` (step 6); one shared codebase serves every site, so a legal-specific screen is proposed as a generic capability behind a per-site switch and never built as a fork; for Legal the go-live reference of the scorecard is general production's live configuration, and the legal configuration must be shown better than both references.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 1 | Approve the proposed milestone "Domain sites" (Phase 8 environment topology, Phase 9 generic capabilities, Phase 10 Legal, Phase 11 Finance slot) and its requirements | approve / change / reject | Approve. Phase 10 waves 1 to 4 need nothing from Phase 9 and do not wait for `myrag-staging` | everything |
| 2 | **DECIDED 2026-11-28: Micro.** Compute size of `myrag-legal` | Micro (about $10/month) / Small (about $15/month) / Micro now and Small only on the index-build day | Micro now; upgrade for a day only if an index build times out | 10-01 |
| 3 | **DECIDED 2026-11-28: (a).** Case law in corpus v1 | (a) Constitutional Court only / (b) add Cassazione after you read its terms of use in a browser / (c) no case law | (a). Cassazione has no verified permission for automated download and a documented personal-data problem | 10-02 |
| 4 | Administrative-court decisions | leave out / ask the court's office for a bulk licence | Leave out of v1. Full texts are not offered in bulk | 10-02 |
| 5 | Share-alike data (Constitutional Court, CC BY-SA 3.0) in a site that may later be sold | accept for the eval / exclude | Accept for the eval: the corpus is private and not redistributed. Before a customer-facing or paid site, have the licence position checked by a lawyer | go-live (later wave) |
| 6 | The fixed list of anchor acts (Tier A) and who reviews it | planner's list reviewed by you / a list from your legal reviewer | Planner's list, shown to you as a one-page table before download; change it freely | 10-02 |
| 7 | **DECIDED 2026-11-28: (a), the reviewer is an Italian-reading lawyer.** Human review of the golden set: who and how much | (a) an Italian-reading reviewer with legal training, at least 150 items / (b) machine checks only / (c) full review of 600 items | (a). Without it the set has only model-checked items, which the medical spot check showed to be about 11% wrong before fixing | 10-06 |
| 8 | Embedding candidates beyond those already in the repository | (a) the six arms in EMBEDDING-EVAL.md / (b) also a paid legal model with no stated Italian support ($0.35 per M tokens) | (a) | 10-03 |
| 9 | Notice on the legal site that it does not give legal advice | add through the deployment's system prompt / no notice | Add. It is deployment configuration, not code | go-live (later wave) |
| 10 | Sign-in on the eval site | email and password only / also GitHub OAuth | Email and password only; nothing to configure, and the preview OAuth redirect bug noted in the ledger is avoided | 10-04 |
| 11 | Provider keys for the Vercel deployment | copy from `myrag-medical-eval` inside Vercel / new keys with their own spend limits | Copy now; new keys with limits before any customer use | 10-04 |
| 12 | **DECIDED 2026-11-28: approved as listed.** Spend caps | in-memory experiment $1; baseline ingest $3; golden set drafting $15; exp2 $3; exp3 $10 | Approve as listed (about $32 in total, all through keys that already have limits) | 10-03, 10-05, 10-06, 10-07 |
| 13 | **DECIDED 2026-11-28: multi-tenant.** Deployment mode of the legal database | multi-tenant (as medical) / single-tenant | Multi-tenant, so the two eval sites are built the same way and tenant isolation is exercised | 10-04 |
| 14 | Where the Docling sidecar runs, if an arm later needs PDF or HTML parsing | not needed now / decide with the pending sidecar-host decision | Not needed for Legal: the corpus is converted to Markdown by the corpus scripts | none |
| 15 | Keep vectors for superseded versions on marked lineages (capability B3) | decide after B2 is measured / reject now | Decide later with evidence; it reverses an earlier design decision (D-58) for marked lineages only | Phase 9 |

| 16 | Schema access to `myrag-staging` | (a) a token scoped to the staging project, in a cloud environment used only for staging / (b) a database password as an environment variable / (c) owner desk applies staging migrations | (a). A connection string cannot be a network secret (those are HTTP headers); (b) puts a password where every session of the environment can read it | Phase 8 |
| 17 | General production stays on the Free plan (no backups, pause after a week idle) | keep / transfer to the Pro organisation (+$10 per month, no undo) | Decide separately; outside this milestone, but it is the largest operational risk | none |
| 18 | Point-in-time recovery for a domain's production database | none (daily backups, 7 days) / add-on at $100 per month per 7 days | None at launch; revisit with real usage | go-live |

### v2 decisions (19 to 42)

Opened by the v2 research (`10-RESEARCH.md` section R5, `TERMINOLOGY.md` section 11, `BENCHMARKS.md` section C.8, `MODELS.md` section 11), merged so that each appears once. Plan 10-01 asks the ones that can be answered before any evidence exists (19, 24 to 29, 32, 34 to 36, 38, 41). The others are asked at the checkpoint of the plan in "Blocks" and recorded in that plan's record. Already settled by the planning decisions and not asked: the scorecard runs through the direct harness; the target metric is `recall_at_10` with `mrr` reported; the real set has at most three categories of at least 30 items; the JuriFindIT documents are reserved as never TRAIN; the descriptor probe is reported only and the public kind reads "not shown worse"; Constitutional Court text stays out of training pairs; TESEO is left out; the lawyer writes the abbreviation table; the identifier index runs first and the filter only behind its gate; the fine-tune run uses a scratch configuration; Gazzetta Ufficiale, LEXTREME tasks and exam sets are not used.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 19 | The sealed real items of the scorecard carry the tool split `dev`, because the verdict tool gates nothing else; "TEST" keeps naming the corpus documents they are written from | (a) accept, with both vocabularies registered in `10-GATES.md` / (b) wait for a tool change (a Phase 9 capability) | (a) | 10-13 |
| 20 | Noise band of the scorecard. The verdict fails when any category slice drops by more than the band, whatever its size | (a) keep 0.02 with the three-categories rule / (b) register a wider per-site noise file before the run (a new commit of the gates; never after a result) | (a) | 10-20 |
| 21 | Only if the Reference A probe fails (the shipped defaults cannot answer from the legal index) | (a) a separate legacy ingest in its own organisation (about $3 and more disk; a separate plan) / (b) Reference B is the only gate, and the record says so | (b) | 10-20 |
| 22 | General production's exact values for Reference B | you read each value listed in `configs/l1-production.TEMPLATE.json` on general production's deployment settings on the day and reply with names and values (switches only, never a key) | needed; no session reads production | 10-20 |
| 23 | JuriFindIT, the one real Italian legal retrieval set, licence non-commercial share-alike | (a) you write to its authors and it is used only with their written yes / (b) admit it now as private evaluation / (c) never | (a). Until a written yes it is not opened; its documents are already kept out of TRAIN so the option stays open | none (a later plan) |
| 24 | The lawyer reviewer's hours beyond the 150 golden items | the real set of about 160 questions written and labelled (plan 10-13); 4 to 5 hours for the dictionary samples and the abbreviation table (10-22); reading the prompt and the notice (10-16); optional: (i) a second sealed batch of questions for a later attempt, (ii) about 100 answers labelled so the Italian judge can be calibrated, (iii) a blind read of a sample of scorecard answers | approve the first three; decide the options later | 10-22 |
| 25 | New spend caps, each a new resource outside the $32 | public-dev probes $6; public-test part $4; second index (organisation L) $3; site arms $10; terminology arms $5; prompt arm $20; fine-tune pilot $3; fine-tune stage 1 $20; GPU rental $25; query vectors $0.50; scorecard $45; total $141.50 | approve $141.50 as listed; anything else case by case (decisions 21, 23, 30, 31) | 10-11 |
| 26 | Models for fine-tune query generation and judging | (a) `claude-sonnet-5` for both (stage 1 about $40) / (b) `claude-sonnet-5` to generate and `claude-haiku-5-5` to judge (about $20) / (c) `claude-haiku-5-5` for both (about $3) | (b); the cap of decision 25 assumes it | 10-15 |
| 27 | GPU rental host for the one training run | RunPod Secure Cloud / Lambda / Modal; you create the account (step 9) | RunPod Secure Cloud or Lambda, inside the $25 cap | 10-18 |
| 28 | Consent scope recorded for the legal eval tenant before its text is used to build training pairs | (a) `deployment` / (b) `private` | (a): a tenant-scope model could not serve the production organisation later | 10-15 |
| 29 | Optional side arm: fine-tune an Italian legal encoder on the same pairs, in memory only | (a) run it in the same GPU session (under $1) / (b) skip | (a); it selects nothing and informs a possible product plan | 10-18 |
| 30 | An endpoint to serve a fine-tuned model. No fine-tuned model enters the go-live configuration in this phase (see decision 33 for why and what would change it) | always-on CPU endpoint (about $50 to $100 a month) / scale-to-zero GPU service / a container next to the sidecar | decide only if plan 10-18 reads "worth a database profile: yes"; nothing is rented before | a later plan |
| 31 | The fine-tune full run on all TRAIN text | $90 with the models of 26 (b) / skip | decide only if stage 1 reads "shown effective" | a later plan |
| 32 | Vendors that may receive text. Part (i), evaluation runs, which send public legal text and drafted questions only. Part (ii), the live site, which sends customer questions | per vendor row of the egress register: yes or no for each part | (i) yes for all rows that are verified. (ii) DeepInfra as it is; Voyage after the training opt-out; Cohere with training switched off; OpenRouter with the account set to exclude providers that train; decided per row in plan 10-20 | 10-11 for (i); 10-20 for (ii) |
| 33 | Real items for binding or profile activation evidence. Said plainly: no embedding profile, binding or fine-tuned model enters the go-live configuration in this phase. Why: the gates that activate them accept only items of provenance `human` or `production` (from real users, or written by a person outside the import path); golden v1 is machine-drafted and the lawyer's imported real set is neither, so this phase compares embeddings in memory only. What would change it: items from the retrieval log of pilot users, or items collected after go-live. You are told this again in the acceptance checkpoint of plan 10-20 | (a) a pilot-user route now / (b) after go-live | (b), unless a binding becomes the leading candidate | a later plan |
| 34 | IATE needs an EU Login account | (a) you export once with the registered filter (step 7) / (b) IATE is recorded as not used | (a) | 10-09 |
| 35 | IATE terms marked Deprecated | (a) include as one-way variants, sampled by the reviewer / (b) exclude | (a) | 10-09 |
| 36 | EuroVoc licence certainty | (a) accept the dataset's own CC BY 4.0 statement / (b) write to the Publications Office first | (a) | 10-09 |
| 37 | Credit lines for EuroVoc and IATE on the customer-facing site, and which dictionary layer production uses | add both lines to the site's licence note at go-live; tenant layer per customer organisation or the shared layer of the legal project | add both lines; decide the layer at go-live | go-live |
| 38 | The Tier A list now needs at least three large acts for TRAIN from outside the reserved list (the Constitution and the four codes are DEV or TEST only); and the 40 random EU acts | (a) the planner's list with that constraint, shown to you or the reviewer, and the random draw taken from identifiers outside the public lists / (b) a list from your reviewer, same draw rule / (c) draw from all and let the overlap rule move acts | (a) | 10-02 |
| 39 | Disk for a second full index (organisation L) on Micro compute | (a) accept after the projection plan 10-14 shows you / (b) do not build L (the identifier, terminology and structure arms then cannot run) | (a) if the projection fits the included 8 GB | 10-14 |
| 40 | Where a calibrated refusal threshold lives (the file is bundled into every deployment today) | shared file / a calibration set per deployment / a release branch | a set per deployment, as a Phase 9 capability; none is applied in this phase | Phase 9 |
| 41 | An operator account on the pre-launch site for imports, reviewer grants and the promotion of the real set | (a) the session creates one operator admin account whose password is regenerated in each session and never stored; it is removed at go-live / (b) you run each import, grant and promotion yourself in the admin pages | (a) | 10-04 |
| 42 | Only if the dictionary's load time is above the chat stage timeout and a terminology switch is selected | (a) set the stage timeout for the terminology stage on the legal deployment (`RAG_STAGE_TIMEOUTS`) / (b) leave terminology out of the legal configuration until the dictionary is loaded outside the time box (a Phase 9 capability) | (a) if the measured time is small; else (b) | 10-20 |

## Part 4. What the sessions do without the owner

- Read the licence pages in a browser tool and save the wording; download the corpus (free, polite, resumable); convert, count and estimate.
- Operate `myrag-legal` through the Management API token (schema, migrations, grants check, tenant and admin rows), logging every operation in the ledger.
- Set Vercel environment variables on `myrag-legal-eval`; ask before each deployment.
- Run the experiments inside the approved caps and write the records.
- v2: write the licence and data-egress registers from the primary pages; build the dictionary and tenant files privately; run the arms of plans 10-11 to 10-19 in memory or in local processes against the legal database, without changing the deployed site; register the scorecard's files before it runs. They ask for your "go" before each deployment change, before the GPU machine starts, and before the scorecard reads the sealed real set (plan 10-21); your settings decision is asked after the verdict (plan 10-23). They never read general production: its values for Reference B come from you (decision 22).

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
