# Legal domain site: owner steps and owner decisions

**Status:** PROPOSED (planning branch `plan/legal-domain`; revised on `plan/legal-phase10-v2`). Nothing below has been done. No Supabase or Vercel project was created or touched by the planning session.
**Date:** 2026-11-28 (v1); revised 2026-11-28 for v2 after the owner approved the domain briefs: Part 1 gains steps 6 to 9, Part 2 two rows, Part 3 marks decisions 2, 3, 7, 12 and 13 as decided and adds decisions 19 to 42. Revision 1 of the v2 plans (plan check, same day): the reviewer's dictionary pass is plan 10-22 and the scorecard's verdict and settings decision are plan 10-23 (plans 10-09 and 10-21 were split; nothing else moved), and decision 33 now says plainly that no embedding enters the go-live configuration in this phase.

**What the legal project is.** Legal is a future production site. The project created below is legal's **pre-launch environment**: corpus, golden set and settings are worked out there. At go-live the owner creates a second, clean project in the same organisation for production (built from the setup file and migrations, corpus ingested fresh), and this first project becomes **legal-staging**. The names `myrag-legal` and `rag-leg` are kept for the pre-launch pair; the production pair is named at go-live. Full model, go-live checklist and costs: `.planning/proposed/v6.0-domain-sites/ENVIRONMENT-TOPOLOGY.md`.

**Where projects go.** Legal and, later, finance projects (pre-launch and production) go in the Pro organisation "ChenGuang's Org", the same account as `myrag-medical`. Only the shared code staging `myrag-staging` goes in the production account's Free organisation; it does not exist yet (no staging database has been created), and its owner steps are in Part 5 and are done later, when it is first needed.

Off limits throughout: production (`ppvywaxrycaxrtrrditl`, myrag.laoxiang.app) and the medical project (`fsgaeysipkukqoocgzbx`, Vercel project `rag-med`, formerly `myrag-medical-eval`). No step here reads or writes either.

Note on the precedent: the ledger and `.planning/OWNER-LIVE-RUNBOOK.md` record that `rag-med` exists and which database it uses, but not how it was created. The steps below are therefore written out in full rather than as "same as medical".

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

The standing exception (2026-11-26 12:05Z) lets the non-production databases it covers (the medical database, and now Legal's own pre-launch database) be operated through the Supabase Management API with a personal access token, every operation logged in the ledger. The token saved today as the network secret for `api.supabase.com` is described in the ledger as pinned to the medical project.

1. Open https://supabase.com/dashboard/account/tokens.
2. If the existing token is scoped to one project, click **Generate new token**, name it `myrag-eval-legal`, give it access to the organisation **ChenGuang's Org** (or, if the page offers per-project scope, to `myrag-legal` and `myrag-medical` only), and copy it once.
3. In the Claude cloud environment settings, open **Network secrets**, edit the entry for host `api.supabase.com`, and replace the value with the new token. Never paste the token into a chat.
4. Tell the orchestrator "token updated". The session then checks it can list `myrag-legal` and cannot see production (production is in another organisation and must stay invisible to this token).

If the existing token already covers the whole organisation, skip 2 and 3 and say so.

### Step 3. Create the Vercel project (about 10 minutes)

1. Open https://vercel.com/new while signed in to the team that owns `rag-med`.
2. Under **Import Git Repository**, choose `EthanChenGuang/myRAG` and click **Import**.
3. **Project Name:** `rag-leg`. **Framework Preset:** Next.js (detected). Root directory, build and output settings: leave as they are (`vercel.json` in the repository sets them).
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
- **Redirect URLs:** add `https://rag-leg.laoxiang.app/**`, and keep the project's own Vercel host as a second entry (`https://rag-leg.vercel.app/**`, or the `.vercel.app` host that the project's Domains page shows) so the Vercel host still works while the address is being attached

Sign-in for the eval site is email and password only (decision 10), so no OAuth provider needs to be set up. Create your own account on the site's sign-up page; the session then marks it as admin and creates the eval organisation (plan 10-04), and you confirm you can open the admin pages.

### Step 5. Keys (only if you want them separate)

Nothing to do if you accept decision 11. The cloud sessions already reach OpenRouter, Voyage, Cohere, DeepInfra and the Supabase API through the proxy. The Vercel deployment needs its own copies of the keys it uses at runtime; the recommended route copies the names and values from `rag-med` inside Vercel (**Settings → Environment Variables → the menu on each variable**, or the session does it through the connector on your "go"), so no key passes through a chat.

### Step 6. Public address `rag-leg.laoxiang.app` (v2; about 10 minutes, with plan 10-04)

The legal site's public address is `rag-leg.laoxiang.app` (your decision of 2026-11-28; requirement ENV-08). It points to the pre-launch deployment now and is re-pointed to the clean production deployment at go-live.

1. In Vercel open the project `rag-leg`, **Settings → Domains**, type `rag-leg.laoxiang.app` and click **Add**.
2. Vercel shows one DNS record to create (normally a `CNAME` for the name `rag-leg` pointing to the value Vercel displays). Create exactly that record at the DNS provider of `laoxiang.app`. Wait until the domain row in Vercel shows **Valid Configuration**.
3. Tell the orchestrator "address attached". The session then sets `NEXT_PUBLIC_SITE_URL` to `https://rag-leg.laoxiang.app` through the connector and asks for your "go" before the deployment (the value is built into the site, so it needs a new build).
4. Do step 4 above with the public address (Site URL and Redirect URLs in the `myrag-legal` Supabase project).
5. Open https://rag-leg.laoxiang.app and sign up there.

Later, at go-live (the Phase 8 checklist, not now): the same domain is removed from `rag-leg` and added to the production Vercel project, and the production Supabase project gets the Site URL and Redirect URLs. The pre-launch project then keeps only its `vercel.app` host. Until that day the sessions never move the address.

### Step 7. IATE export (v2; about 20 minutes, for plan 10-09; only if you answer decision 34 with (a))

The IATE terminology file can be taken only with an EU Login account, and no session may register one.

1. Open https://iate.europa.eu and sign in with your EU Login (create the account yourself if you have none; do not share its password).
2. Open the download or export page and choose: language **Italian**; domain **law** with all its subdomains, and **LAW (CJEU)**; term types **Term**, **Abbreviation**, **Short form**; evaluation **Preferred**, **Admitted**, **Deprecated**; reliability **3** and **4** stars; format **TBX**.
3. Start the export and download the file when it is ready (it stays available for 7 days).
4. In the Supabase dashboard of `myrag-legal` open **Storage → eval-artifacts**, create the folder `terminology` and upload the file there. Do not send it through a chat.
5. Tell the orchestrator "export uploaded". If you prefer not to do this, answer decision 34 with (b); the dictionary is then built from EuroVoc and the lawyer's abbreviation table only.

### Step 8. The lawyer reviewer's account (v2; about 5 minutes of yours, for plans 10-06, 10-22, 10-13 and 10-16)

1. Ask the reviewer to open https://rag-leg.laoxiang.app and sign up with email and password.
2. Tell the orchestrator the first three characters of that email only. Revision 2: you grant the account as domain expert of the eval organisation yourself, at the review station of step 10; the session checks with a read query that the grant covers that organisation and nothing else.
3. Pass on to the reviewer, when each plan asks: the golden-set review pack (10-06), the terminology samples and the abbreviation table (10-22), the list of documents and the writing brief for the real set (10-13), and the prompt and notice wording (10-16). Everything the reviewer returns comes back through you.

Revision 2: the deployed site does not serve the review panel, so nothing is turned on there and nothing is redeployed for plan 10-13. The reviewer labels at the review station of step 10 (decision 43).

### Step 9. Fine-tuning access (v2; about 15 minutes, for plans 10-15 and 10-18; only if you approve the fine-tune caps in decision 25)

1. **Anthropic key (plan 10-15).** The fine-tuning pipeline calls the Anthropic API directly. If the cloud environment has no network secret for `api.anthropic.com`, create a key at https://console.anthropic.com/settings/keys with a spend limit near the approved caps, and save it in the Claude cloud environment settings under **Network secrets** for the host `api.anthropic.com`. Never paste it into a chat.
2. **GPU host (plan 10-18).** Create an account at the host you choose in decision 27 (recommended: RunPod, Secure Cloud tier, https://www.runpod.io/console), add a payment method with a balance of at most the $25 cap. Do not use a community-hosted tier. Revision 2 (rule V-13): you start the machine yourself and the credential stays with you: one pod with an automatic stop, the kit copied to it, one training run, the result copied back, the machine and its disk deleted (Part 6, step OS-18-1). The session tells you the planned hours and the exact training command, and checks the result afterwards.

Cost: at most the caps of decision 25 ($3 pilot, $20 stage 1, $0.50 query vectors, $25 GPU). Nothing is spent unless you start it (Part 6).

### Step 10. The review station for the real set (revision 2; about 20 minutes, for plan 10-13; only if you answer decision 43 with (a))

The review panel is part of the local configuration interface. The deployed site does not serve it, so the lawyer cannot label on https://rag-leg.laoxiang.app. The route that works without a product change:

1. Revision 3: on your own computer only. The file below holds the service-role key of `myrag-legal`, so it never leaves your computer; the reviewer works at the station in person or through a screen share with control. First run the preflight command of step OS-13-1 (Part 6) and continue only when its last line reads `ok preflight`.
2. A checkout of the commit the session names, with a `.env.local` that holds the three Supabase values of `myrag-legal`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`, the Italian language values (`RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`), `RAG_DOMAIN_EXPERT_REVIEW=true` and, revision 3, what the panel's evidence search needs: `RAG_PIPELINE=v2`, and `RAG_EMBEDDING_PROFILES`, `RAG_OPENAI_EMBEDDINGS_VIA` and, when the site sets one, `OPENAI_BASE_URL` at the values the session names, plus the embedding key that host needs (`OPENAI_API_KEY` or `OPENROUTER_API_KEY`). Make a key for the station alone and set its spending limit at the provider to $0.50 where the provider offers one. Without these the search answers "unavailable", the lawyer cannot attach evidence to a question and no real item can be promoted. The file is not committed.
3. Run `npm run dev 2>&1 | tee station.log` and, in a second terminal, `npm run config`.
4. Signed in at http://localhost:3000 as yourself, open http://localhost:3333 and grant the reviewer's account as domain expert of the eval organisation, in the experts section of the Feedback loop panel.
5. The reviewer signs in at http://localhost:3000 with the reviewer's own account, opens the Review queue panel at http://localhost:3333, opens the one item in the list (a check item the session imported; it is not part of the set), types two words of the act's title into "Search the documents" and runs the search. Reply "panel opens for the reviewer" to the session together with the line of `station.log` that begins `[Review] search` (two hashes and a count, no text). If the search shows no passage, tell the session what the panel said.
6. When the labelling is complete (plan 10-13 task 2): stop both processes, delete the station's `.env.local` and the station's embedding key, save the provider's usage report for that key under `eval/golden/private/legal/real/provider-usage/`, and reply "station closed".

Nothing is set on the deployed site and nothing is redeployed for the review. The station is needed again while the reviewer labels (plan 10-13 task 2). Cost: each evidence search is one small embedding call; all of them together are capped at $0.50 (decision 45 says which approved amount pays for it).

## Part 2. Environment variable names for `rag-leg` (no values)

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
| 1 | Approve the proposed milestone "Domain sites" (Phase 8 environment topology, Phase 9 generic capabilities, Phase 10 Legal, Phase 11 Finance slot) and its requirements | approve / change / reject | Approve. Phase 10 waves 1 to 4 need nothing from Phase 9 and do not wait for `myrag-staging`, which does not exist yet | everything |
| 2 | **DECIDED 2026-11-28: Micro.** Compute size of `myrag-legal` | Micro (about $10/month) / Small (about $15/month) / Micro now and Small only on the index-build day | Micro now; upgrade for a day only if an index build times out | 10-01 |
| 3 | **DECIDED 2026-11-28: (a).** Case law in corpus v1 | (a) Constitutional Court only / (b) add Cassazione after you read its terms of use in a browser / (c) no case law | (a). Cassazione has no verified permission for automated download and a documented personal-data problem | 10-02 |
| 4 | Administrative-court decisions | leave out / ask the court's office for a bulk licence | Leave out of v1. Full texts are not offered in bulk | 10-02 |
| 5 | Share-alike data (Constitutional Court, CC BY-SA 3.0) in a site that may later be sold | accept for the eval / exclude | Accept for the eval: the corpus is private and not redistributed. Before a customer-facing or paid site, have the licence position checked by a lawyer | go-live (later wave) |
| 6 | The fixed list of anchor acts (Tier A) and who reviews it | planner's list reviewed by you / a list from your legal reviewer | Planner's list, shown to you as a one-page table before download; change it freely | 10-02 |
| 7 | **DECIDED 2026-11-28: (a), the reviewer is an Italian-reading lawyer.** Human review of the golden set: who and how much | (a) an Italian-reading reviewer with legal training, at least 150 items / (b) machine checks only / (c) full review of 600 items | (a). Without it the set has only model-checked items, which the medical spot check showed to be about 11% wrong before fixing | 10-06 |
| 8 | Embedding candidates beyond those already in the repository | (a) the six arms in EMBEDDING-EVAL.md / (b) also a paid legal model with no stated Italian support ($0.35 per M tokens) | (a) | 10-03 |
| 9 | Notice on the legal site that it does not give legal advice | add through the deployment's system prompt / no notice | Add. It is deployment configuration, not code | go-live (later wave) |
| 10 | Sign-in on the eval site | email and password only / also GitHub OAuth | Email and password only; nothing to configure, and the preview OAuth redirect bug noted in the ledger is avoided | 10-04 |
| 11 | Provider keys for the Vercel deployment | copy from `rag-med` inside Vercel / new keys with their own spend limits | Copy now; new keys with limits before any customer use | 10-04 |
| 12 | **DECIDED 2026-11-28: approved as listed.** Spend caps | in-memory experiment $1; baseline ingest $3; golden set drafting $15; exp2 $3; exp3 $10 | Approve as listed (about $32 in total, all through keys that already have limits) | 10-03, 10-05, 10-06, 10-07 |
| 13 | **DECIDED 2026-11-28: multi-tenant.** Deployment mode of the legal database | multi-tenant (as medical) / single-tenant | Multi-tenant, so the medical site and Legal's pre-launch site are built the same way and tenant isolation is exercised | 10-04 |
| 14 | Where the Docling sidecar runs, if an arm later needs PDF or HTML parsing | not needed now / decide with the pending sidecar-host decision | Not needed for Legal: the corpus is converted to Markdown by the corpus scripts | none |
| 15 | Keep vectors for superseded versions on marked lineages (capability B3) | decide after B2 is measured / reject now | Decide later with evidence; it reverses an earlier design decision (D-58) for marked lineages only | Phase 9 |

| 16 | Schema access to `myrag-staging` (not created yet; this decision is needed only when it is) | (a) a token scoped to the staging project, in a cloud environment used only for staging / (b) a database password as an environment variable / (c) owner desk applies staging migrations | (a). A connection string cannot be a network secret (those are HTTP headers); (b) puts a password where every session of the environment can read it | Phase 8 |
| 17 | General production stays on the Free plan (no backups, pause after a week idle) | keep / transfer to the Pro organisation (+$10 per month, no undo) | Decide separately; outside this milestone, but it is the largest operational risk | none |
| 18 | Point-in-time recovery for a domain's production database | none (daily backups, 7 days) / add-on at $100 per month per 7 days | None at launch; revisit with real usage | go-live |

### v2 decisions (19 to 42)

Opened by the v2 research (`10-RESEARCH.md` section R5, `TERMINOLOGY.md` section 11, `BENCHMARKS.md` section C.8, `MODELS.md` section 11), merged so that each appears once. Plan 10-01 asks the ones that can be answered before any evidence exists (19, 24 to 29, 32, 34 to 36, 38, 41, 43 of revision 2 and 45 of revision 3). The others are asked at the checkpoint of the plan in "Blocks" and recorded in that plan's record. Already settled by the planning decisions and not asked: the scorecard runs through the direct harness; the target metric is `recall_at_10` with `mrr` reported; the real set has at most three categories of at least 30 items; the JuriFindIT documents are reserved as never TRAIN; the descriptor probe is reported only and the public kind reads "not shown worse"; Constitutional Court text stays out of training pairs; TESEO is left out; the lawyer writes the abbreviation table; the identifier index runs first and the filter only behind its gate; the fine-tune run uses a scratch configuration; Gazzetta Ufficiale, LEXTREME tasks and exam sets are not used.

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

### Revision 2 and 3 decisions (43 and 44 of revision 2, 45 of revision 3; added on 2026-11-29 by the plan check, numbered after 42)

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 43 | How the lawyer reaches the review panel to label the real set. The panel is part of the local configuration interface and the deployed site does not serve it | (a) a local review station: you start the application and the configuration interface on a computer the reviewer can use, in person or by a screen share with control (Part 1 step 10) / (b) no station can be arranged: the real set cannot be labelled, G14 reads "not met: no review route", the scorecard cannot be read on real items and no legal production project is built until the review panels can be reached on a deployed site (a generic capability, `MILESTONE-DELTA.md` item 23) | (a) | 10-13 (asked by plan 10-01) |
| 45 | Revision 3. The lawyer's evidence searches at the review station (step 10) call the embedding API: each search embeds a few words, and all of them together are expected to cost a few cents. No approved cap names this small resource | (a) pay it from what is left of the $3.00 baseline-ingest cap (decision 12), at most $0.50: no total changes / (b) a new cap of $0.50 (the new caps then total $142.00 instead of $141.50) / (c) no paid search: the lawyer cannot attach evidence, the real set cannot be labelled, and G14 reads "not met: no review route" | (a) | 10-13 (asked by plan 10-01) |
| 44 | Only if the register row of EUR-Lex-Sum (R-12) no longer reads `admitted` for evaluation on the day the scorecard is registered: a scorecard without a public kind | (a) register the scorecard without a public kind, with the recorded reason that none fits (D-45), by a new commit of `10-GATES.md` before the registration / (b) hold the registration until a public set is admitted | (a) | 10-20 |

Decision 32 part (i), revision 2: it is recorded once per vendor row of the egress register, as `decision 32 (i) <row id>: yes` or `no`, for rows E-01 to E-06 and E-08 by plan 10-01 and for row E-07, the GPU host, by plan 10-18. A plan sends text to a vendor only when that line reads `yes` and the row is verified.

## Part 4. What the sessions do without the owner

- Read the licence pages in a browser tool and save the wording; download the corpus (free, polite, resumable); convert, count and estimate.
- Operate `myrag-legal` through the Management API token (schema, migrations, grants check, tenant and admin rows), logging every operation in the ledger.
- Set Vercel environment variables on `rag-leg`. Revision 2 (rule V-13): they create no deployment; you start each one (Part 6).
- Revision 3 (your amendment of rule V-13): they run a paid step themselves only when its estimate, written before the run, is under $3.00 (Part 6, list 1), and never a deployment. Revision 2 (rule V-13): they start no other paid or live step. They write the scripts, registers and command files, stop at a checkpoint, and after your run they read the output files and write the records.
- v2: write the licence and data-egress registers from the primary pages; build the dictionary and tenant files privately; prepare the arms of plans 10-11 to 10-19, which you start (in memory or in local processes against the legal database, without changing the deployed site; Part 6); register the scorecard's files before it runs. They ask for your "go" before the scorecard reads the sealed real set (plan 10-21), and every deployment, the GPU machine and every run is started by you; your settings decision is asked after the verdict (plan 10-23). They never read general production: its values for Reference B come from you (decision 22).

They never touch production or the medical project, never commit corpus or golden text, and never change a default in the repository.

## Part 5. Later: `myrag-staging` (Phase 8, only when first needed)

No staging database exists yet: `myrag-staging` has not been created, and nothing in Phase 10 reads or writes it. It is not needed to start Legal. When a code-level live check first needs it:

1. Sign in to Supabase with the account that owns general production. Check that this account has at most one active Free project across all its organisations besides the new one (the Free plan allows two active projects per account; paused projects do not count).
2. In that account's Free organisation click **New project**: name `myrag-staging`, generated password saved in your password manager, region **West EU (Ireland)**, the same as production.
3. **Project Settings → API**: copy the service-role key. In the Claude cloud environment that will do staging work (a separate environment, used only for staging), open **Network secrets** and add it for the host `<staging reference>.supabase.co`. Do not paste it in a chat.
4. https://supabase.com/dashboard/account/tokens → **Generate new token** → a **scoped** token with access to the project `myrag-staging` only (not the organisation, not a classic token). Save it in the same staging-only cloud environment as the network secret for `api.supabase.com`.
5. Create the Vercel project `myrag-staging` from the repository as in Part 1 step 3, with the staging project's three Supabase variables.
6. Tell the orchestrator the staging reference (not a secret). The session then runs the isolation test: the staging credentials must be refused for the production reference.

Never give any session a classic token for this account or connect this account's Supabase connector to an executor session: both reach production.

## Part 6. Owner-started steps (revision 2, 2026-11-29; rule V-13 of `10-GATES.md`)

Your order of 2026-11-29: everything that costs money is started by you. You amended it later that day (about 13:55Z): a step estimated under $3.00 runs automatically; the amended rule and the two lists are below. No session starts a call to a model, embedding or reranker API, a live evaluation, a release-gate or nightly run, or a deployment. Each such step is a checkpoint in its plan:

- The session prepares the command files without any paid call, checks that the rules and files are registered on the remote branch, prints the commands below with every path filled in, and stops.
- You run the commands in a terminal on the prepared checkout, with the keys in your own environment or the proxy. No key value is written to a file or a chat. `$S` is the plan's scratch directory; `C` is `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/configs`; `G` is `eval/golden/private/legal`; `D` is `$G/golden/dev/golden-v1.dev.jsonl`.
- You reply `<step id> done` (or paste the error line). The session then only reads the files the commands wrote, records `owner started <step id>: <UTC time>`, and runs the checks.
- A result of a paid or live call that a session started is not accepted. The caps are the ones you approved (decisions 12 and 25); none changed. Each script refuses the call that would cross its cap.
- Revision 3, first command of every step: the preflight. The session prints it with the step filled in; it has the form `mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step <step id> --record <record> ... | tee eval/golden/private/legal/preflight/preflight-<step id>.txt`. It checks, before anything is sent, that the rules are registered on the remote branch, that the decisions the step needs are answered, that every vendor the step sends text to is allowed (decision 32) and that the plan's price file is committed. Run nothing else of the step unless its last line reads `ok preflight`; otherwise reply with the lines it printed.
- Revision 3, last command of a plan's last step: save the usage report of each provider the plan called and whose usage its run files do not carry (the session names them: usually the embedding host, sometimes a judge model's host or the GPU host's bill). Use the provider's own usage page or usage API for the key and the days of the plan, one file per provider, in the directory the session names. The session recomputes the spend from it and from the prices it committed before your first command; a spend above the cap fails the plan's check.

### Revision 3: your amended rule (2026-11-29, about 13:55Z, relayed by the orchestrator; confirmed when you approve the plan set)

A paid or live step whose estimate is under $3.00 now runs automatically: the session writes the estimate before the run (item count times the price it recorded), runs the same preflight, runs the commands listed below itself, and records the actual cost afterwards. If the estimate it writes is $3.00 or more, or it cannot compute one, it starts nothing and asks you. If an automatic step turns out to have cost $3.00 or more, you are told at once and every later paid step of that plan waits for you. Deployments, the consent grant and steps that need your own account or computer stay yours whatever they cost. No cap changed.

**List 1. Automatic steps (estimate under $3.00; the session runs them; nothing for you to do unless it asks):**
- OS-03-1: $0.20: 150 questions at about $0.0013 each, the question-generation figure of EMBEDDING-EVAL.md
- OS-03-2: $0.59: 2.1 M tokens x ($0.02 + $0.01 + $0.12 + $0.12 + $0.01) per 1 M over the five dense arms (EMBEDDING-EVAL.md)
- OS-05-1: at most $0.40: at most 20 M corpus tokens (the stop rule of D-12; the manifest's `tokens` sum binds) x $0.02 per 1 M; the backfill's own dry-run projection is the binding estimate (G2-1)
- OS-05-2: $0.13: 10 question embeddings (under $0.01) + 5 short answers x about $0.026
- OS-11-1: at most $0.08: 500 documents x at most 8,192 tokens x $0.02 per 1 M, plus 20 queries
- OS-12-1: under $0.01: 40 questions x about 40 tokens x $0.02 per 1 M
- OS-12-2: about $0.61: 1,805 question embeddings (under $0.01) + 2 Voyage rerank runs x 300 questions x 20,000 tokens x $0.05 per 1 M ($0.30 each)
- OS-12-3: at most $0.30: one run of the leader, 300 questions x 20,000 rerank tokens x $0.05 per 1 M when the leader uses the hosted reranker
- OS-14-1: at most $0.40: at most 20 M corpus tokens x $0.02 per 1 M; the backfill's dry-run projection binds (G9-2); automatic after the owner accepted the storage projection (decision 39)
- OS-14-2: at most $0.31: 300 questions x 20,000 rerank tokens x $0.05 per 1 M for the leader; its twin runs without a reranker
- OS-14-3: at most $0.61: two arms x $0.30 with a hosted reranker, plus 10 probe requests
- OS-15-2: about $1.20: 300 chunks x about $0.004 per chunk (stage 1 at $20 for 5,000 chunks, decision 26 (b)); the pipeline's free dry-run projection binds (G12-3)
- OS-17-1: at most $0.31: 15 probe requests + the base run of 300 questions (20,000 rerank tokens x $0.05 per 1 M each when the base uses the hosted reranker)
- OS-17-2: at most $1.20: up to four runs (three sources and the union) x $0.30
- OS-17-3: at most $0.60: two runs x $0.30
- OS-19-1: at most $1.00: the rechunk, at most 20 M tokens x $0.02 per 1 M ($0.40; its own dry-run report binds), + two scored runs x $0.30; the twin runs without a reranker
- OS-19-2: at most $0.60: two arms x $0.30; their twins run without a reranker
- OS-19-3: about $0.01: 10 probe requests x 20,000 rerank tokens x $0.05 per 1 M

**List 2. Owner-started steps (you start them; estimate of $3.00 or more, uncertain, a deployment, or your own account or computer):**
- OS-04-1: no metered spend; a deployment of the legal site is owner-started by rule
- OS-04-2: under $0.01: 1 question x about 40 tokens x $0.02 per 1 M; owner-started because the owner asks it signed in with the owner's own account
- OS-06-1: about $12: 690 drafted items (600 plus the 15% surplus) x about $0.0165 (3,000 input and 500 output tokens at $3 and $15 per 1 M) + 60 spot-check reads x about $0.012
- OS-07-1: exp2 about $2.60 (about 10 M corpus tokens x $0.26 per 1 M over four candidates); exp3 uncertain (the prices of two rerankers are not recorded yet); the step as a whole is $3.00 or more or uncertain
- OS-11-2: uncertain, up to the $6.00 cap: the tokens per document are first measured by the pilot, whose projection is the first usable count
- OS-13-1: under $0.05: about 160 items x at most 30 searches x at most 500 tokens x $0.02 per 1 M; owner-started because the station runs on the owner's own computer
- OS-15-1: no spend; the consent grant is the one irreversible write an owner decision gates
- OS-15-3: about $20: 5,000 chunks x about $0.004 per chunk; query vectors under $0.01
- OS-16-1: about $5.20: 2 runs x 100 items x about $0.026 per cited answer
- OS-16-2: about $6 to $12: 200 judged answers x $0.03 to $0.06
- OS-18-1: about $3.56: about 4 hours x $0.89 per hour (MODELS.md); also the owner's own host account
- OS-21-1: a deployment of the legal site is owner-started by rule; the reads: retrieval under $1, answers and judging about 145 items x ($0.026 + $0.03 to $0.06)
- OS-21-2: as OS-21-1 (deployment; about $8 to $12 for answers and judging)
- OS-21-3: as OS-21-1 (deployment; about $8 to $12 for answers and judging)
- OS-21-4: uncertain, up to the $4.00 cap: the token counts of the public-test documents are first measured by the run
- OS-21-5: no metered spend; a deployment of the legal site is owner-started by rule

Steps in run order, with the commands of both lists. A step runs only when its plan reaches it; commands marked "when named" run only when the session says so. For a step of list 1, read "the session runs" where the text below says you run a command.

**Plan 10-03, first experiment (cap $1.00 in total).**
- OS-03-1 (at most $0.20): `python3 -I "$S/exp1.py" providers`, then `python3 -I "$S/exp1.py" questions --budget 0.20`
- OS-03-2 (the rest of the $1.00): `python3 -I "$S/exp1.py" arms --cap 1.00`

**Plan 10-04, the site.**
- OS-04-1 (no spend cap; one production build): deploy the commit the session names to `rag-leg`: in the Vercel dashboard, **Deployments**, **Create Deployment**, that commit, Production; or `npx vercel link --yes --project rag-leg` and `npx vercel deploy --prod --yes` on a checkout of that commit.
- OS-04-2 (below $0.01): signed in at https://rag-leg.laoxiang.app, ask one short question in Italian on the empty knowledge base and report what the site answered.

**Plan 10-05, baseline ingest into organisation R (cap $3.00).** `B` is `$G/corpus/backfill`, `M` is `$G/corpus/md`.
- OS-05-1: `source "$S/env.sh" && bash "$S/stack.sh" start` (revision 3: it starts the application with `npx next dev` and refuses to start when the checkout holds a `.env*` file); `npm run rag:backfill -- --tenant "$P10_TENANT_R" --source manifest:$B/rank-1.jsonl --root $M --dry-run | tee $B/dry-run.txt` (wait for the session's reading); the same command with `--budget 3 | tee $B/rank-1.txt` instead of `--dry-run`; then `rank-2-probe.jsonl` (wait for the session's version check) and each further rank file with `--budget <left>`.
- OS-05-2 (a few cents, inside the $3.00): `source "$S/env.sh" && python3 -I "$S/probe_g25.py"`, then `bash "$S/stack.sh" stop`

**Plan 10-06, golden set draft (cap $15.00).**
- OS-06-1: `python3 -I "$S/golden_draft.py" draft --budget 15`; when named, `python3 -I "$S/golden_draft.py" redraft --type <type>`; `python3 -I "$S/golden_draft.py" spotcheck --n 60`; when named, one more `redraft --type <type>`.

**Plan 10-07, baseline evaluation (caps $3.00 and $10.00).**
- OS-07-1: `python3 -I "$S/exp2.py" --cap 3.00`, then `python3 -I "$S/exp3.py" --cap 10.00`

**Plan 10-11, public-dev probes (cap $6.00).**
- OS-11-1: `python3 -I "$S/probes.py" pilot --cap 6.00`
- OS-11-2: `python3 -I "$S/probes.py" run --cap 6.00`

**Plan 10-12, site ladder on R (this plan's share: $6.00 of the $10.00 site-arm cap).** Every run is `bash "$S/arm.sh" <arm file> <R, L or E> <item file> <run directory>`: the wrapper sets the arm's switches in a local process started without an environment file, runs the harness against it and stops it.
- OS-12-1: `bash "$S/arm.sh" $C/l2-v2-dense.json R $G/runs/tracer/subset-20.jsonl $G/runs/tracer/l2-v2-dense` and the same for `l3-lexical`.
- OS-12-2: the Reference A probe `bash "$S/arm.sh" $C/l0-default.json R $G/runs/probe-a/items-5.jsonl $G/runs/probe-a/l0-default`; then on `$D` into `$G/runs/ladder/<arm>`: `l2-v2-dense`, `l3-lexical`, `l4-bm25` (wait for the session's BM25 check), the two rerank arms the session names (`l5l-local-rerank` and `l5v-voyage-rerank`, or their `-ts` files), and `l5v-voyage-rerank-ts`.
- OS-12-3: the leader once more: `bash "$S/arm.sh" $C/<leader>.json R $D $G/runs/ladder-repeat/<leader>`

**Plan 10-13, the review station (cap $0.50 for the lawyer's evidence searches; source: your answer to decision 45).**
- OS-13-1: the preflight, then Part 1 step 10 (start the station on your own computer; grant the reviewer; the reviewer runs one evidence search on the check item; reply with the `[Review] search` line of `station.log`). The station stays up while the reviewer labels; you close it as step 10 point 6 says.

**Plan 10-14, organisation L (ingest cap $3.00; runs: $2.00 of the site-arm cap).**
- OS-14-1: as OS-05-1 with `"$P10_TENANT_L"` and report files `l-dry-run.txt`, `l-rank-<n>.txt`; then `bash "$S/stack.sh" stop`
- OS-14-2: `bash "$S/arm.sh" $C/<leader>.json L $D $G/runs/l-index/leader/<leader>`; when named (a leader that scores with BM25), its twin into `$G/runs/l-index/twin/`.
- OS-14-3: `bash "$S/arm.sh" $C/l6i-identifier-index.json L $D $G/runs/l-index/arms/l6i-identifier-index`; when named, the same for `l6f-identifier-filter`; then the isolation probes: `l6i-identifier-index.json` with `L` and with `E` on `$G/runs/l-index/iso-5.jsonl` into `$G/runs/l-index/iso/L` and `.../iso/E`.

**Plan 10-15, fine-tune data (caps $3.00 pilot, $20.00 stage 1, $0.50 query vectors).** `F` is `$G/finetune`.
- OS-15-1 (no spend; irreversible): `RAG_FINETUNE=on npm run rag:embedding -- ft-consent grant "$P10_TENANT_R" --ref <reference> --scope <scope of decision 28>`
- OS-15-2: copy the golden file to `eval/golden/private/golden.jsonl`; `uv run --directory eval python -m rag_eval.finetune generate --bundle $F/pilot --budget-usd 2 --config "$S/finetune.legal.json"`; the same with `filter` and `--budget-usd 1`; remove the copy.
- OS-15-3: the same copy; `generate --bundle $F/stage1 --budget-usd 11`; `filter --bundle $F/stage1 --budget-usd 8` (wait for the session's pair check); remove the copy; `RAG_FINETUNE=on npm run rag:finetune -- embed-queries --bundle $F/stage1`; `mine --bundle $F/stage1 --budget-usd 1`.

**Plan 10-16, system prompt arm (cap $20.00).**
- OS-16-1: `bash "$S/prompt-arm.sh" general $C/<leader>.json $G/prompt/subset.jsonl $G/runs/prompt/general` and the same with `legal`.
- OS-16-2: `uv run --directory eval python -m rag_eval.judge.run --traces <run>/traces.jsonl --golden $G/prompt/subset.jsonl --manifest <run>/run.json --out <run>/judge` for both runs.

**Plan 10-17, terminology arms on L (cap $5.00).** `T` is `$G/runs/terms`. The session makes each import first and then names the run.
- OS-17-1: `bash "$S/cold.sh" $C/l7t-terms.json L $T/iso-5.jsonl $T/cold`; `arm.sh` with `l7t-terms.json` on `$T/iso-5.jsonl` for `L` and for `E`; `bash "$S/arm.sh" $C/l7b-terms-base.json L $D $T/base/l7b-terms-base`
- OS-17-2: when named, per source `bash "$S/arm.sh" $C/l7t-terms.json L $D $T/s<n>/l7t-terms`, then `$T/union/l7t-terms`.
- OS-17-3: when named, `l7t-terms.json` into `$T/dense-off/l7t-terms` and `l7d-terms-dense.json` into `$T/dense-on/l7d-terms-dense`.

**Plan 10-18, fine-tune training (cap $25.00 of GPU rental).**
- OS-18-1: in the host account create one pod (dedicated tier, automatic stop at the planned hours); copy only the kit `$G/finetune/kit-stage1` to it; in the image of `eval/finetune/Dockerfile.train` run the version check and once `python -m rag_eval.finetune train --kit /kit --out /out`; when named, the second kit and the side arm; copy the output back to `$G/finetune/models/`; delete the pod and its volume. The host credential stays with you.

**Plan 10-19, structure, stemming, dictionary on L ($2.00 of the site-arm cap).** `U` is `$G/runs/structure`.
- OS-19-1: `bash "$S/arm.sh" $C/l8b-structure-base.json L $D $U/before/l8b-structure-base`; `npm run rag:rechunk -- --profile rules-768 --tenant "$P10_TENANT_L" --doc-type contract_legal --dry-run | tee $U/rechunk-dry-run.txt` (wait), then the same without `--dry-run`; `bash "$S/arm.sh" $C/l8s-structure.json L $D $U/arms/l8s-structure`; when named, its twin.
- OS-19-2: when named, `l9m-stem.json` into `$U/arms/l9m-stem` and `l9d-lexical-dictionary.json` into `$U/arms/l9d-lexical-dictionary`, each with its twin for a base that scores with BM25.
- OS-19-3: the final arm file the session names with `L` and with `E` on `$G/runs/l-index/iso-5.jsonl` into `$U/iso/L` and `$U/iso/E`.

**Plan 10-21, the scorecard (caps $45.00 for the site runs, $4.00 for the public-test probe).** After your go for the one-way TEST read: once `source "$S/score-env.sh"`, then per arm:
- OS-21-1 (Reference A, `l0-default`, R; skipped when it is not servable), OS-21-2 (Reference B, `l1-production`, R), OS-21-3 (the legal candidate, `legal-candidate`, L): `bash "$S/score-arm.sh" deploy $C/<arm>.json`; `bash "$S/score-arm.sh" probe $C/<arm>.json <org>` (wait for the session's configuration check); `bash "$S/score-arm.sh" read $C/<arm>.json <org>`. A read is never started twice.
- OS-21-4: `python3 -I "$S/probe_test.py" --cap 4.00`
- OS-21-5 (no spend cap): `bash "$S/score-arm.sh" restore`

Plans 10-01, 10-02, 10-08, 10-09, 10-10, 10-20, 10-22 and 10-23 hold no owner-started step: they make no paid or live call. Your other steps in them are in Parts 1 and 3. Revision 3: in plans 10-10 and 10-22 you give a "go" before the session signs in as the operator account (decision 41 (a)), or make the calls yourself in the admin pages (decision 41 (b)); with (b) you also run the promotion command of plan 10-13.
