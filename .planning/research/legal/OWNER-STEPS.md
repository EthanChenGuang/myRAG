# Legal domain site: owner steps and owner decisions

**Status:** PROPOSED (planning branch `plan/legal-domain`; revised on `plan/legal-phase10-v2`). Nothing below has been done. No Supabase or Vercel project was created or touched by the planning session.
**Date:** 2026-11-28 (v1); revised 2026-11-28 for v2 after the owner approved the domain briefs: Part 1 gains steps 6 to 9, Part 2 two rows, Part 3 marks decisions 2, 3, 7, 12 and 13 as decided and adds decisions 19 to 42. Revision 1 of the v2 plans (plan check, same day): the reviewer's dictionary pass is plan 10-22 and the scorecard's verdict and settings decision are plan 10-23 (plans 10-09 and 10-21 were split; nothing else moved), and decision 33 now says plainly that no embedding enters the go-live configuration in this phase. Revision 4 (plan check iteration 4, 2026-11-29): Part 6 is rewritten (16 automatic steps, 18 owner-started steps, and for each how its actual cost is counted); decision 45 is marked decided (a); the wording of decision 43 option (a) and of step 10 point 5 is corrected; nothing you decided changed and no cap changed. Revision 5 (plan check iteration 5, 2026-11-29): decision 41 is marked decided (a), with one go from you before each write run (Part 6); decision 25 is answered per cap; decisions 1, 19 and 39 now say what each answer leads to; decision 46 is new (what happens after a plan stops); the estimates of List 1 are upper bounds and therefore higher (all under $3.00; no step changed its list); no cap changed. Revision 6 (plan check iteration 6, 2026-11-29), what is new for you: (1) you no longer grant the reviewer anything at the review station: the session makes that grant with the operator account after your `go W-13-0` (steps 8 and 10, Part 6); (2) one go covers one write run once: each dictionary source has its own go (`W-17-1`, `W-17-2`, `W-17-6`), and a write run that has to be made again comes back under a new id with a new report; (3) two lines of yours are recorded with their time and checked: your answer to decision 46, and, after a line `legal scorecard: not built (...)`, which plans may still run (Part 3 below decision 46, Part 6 "When something stops"); (4) at the review station your reply carries the output of the preflight; (5) for the GPU step the session records the total your billing statement shows. Nothing you decided changed and no cap changed.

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
2. Tell the orchestrator the first three characters of that email only. Revision 6 (your decision 41, answer (a)): you grant the account nothing. The session grants it as domain expert of the eval organisation with the operator account, as write run `W-13-0` of plan 10-13: it shows you its report (the grants the account has now and the one grant it will make) and waits for your `go W-13-0`; afterwards it checks with a read query that the grant covers that organisation and nothing else.
3. Pass on to the reviewer, when each plan asks: the golden-set review pack (10-06), the terminology samples and the abbreviation table (10-22), the list of documents and the writing brief for the real set (10-13), and the prompt and notice wording (10-16). Everything the reviewer returns comes back through you.

Revision 2: the deployed site does not serve the review panel, so nothing is turned on there and nothing is redeployed for plan 10-13. The reviewer labels at the review station of step 10 (decision 43).

### Step 9. Fine-tuning access (v2; about 15 minutes, for plans 10-15 and 10-18; only if you approve the fine-tune caps in decision 25)

1. **Anthropic key (plan 10-15).** The fine-tuning pipeline calls the Anthropic API directly. If the cloud environment has no network secret for `api.anthropic.com`, create a key at https://console.anthropic.com/settings/keys with a spend limit near the approved caps, and save it in the Claude cloud environment settings under **Network secrets** for the host `api.anthropic.com`. Never paste it into a chat.
2. **GPU host (plan 10-18).** Create an account at the host you choose in decision 27 (recommended: RunPod, Secure Cloud tier, https://www.runpod.io/console), add a payment method with a balance of at most the $25 cap. Do not use a community-hosted tier. Revision 2 (rule V-13): you start the machine yourself and the credential stays with you: one pod with an automatic stop, the kit copied to it, one training run, the result copied back, the machine and its disk deleted (Part 6, step OS-18-1). The session tells you the planned hours and the exact training command, and checks the result afterwards.

Cost: at most the caps of decision 25 ($3 pilot, $20 stage 1, $0.50 query vectors, $25 GPU). Nothing is spent unless you start it (Part 6).

### Step 10. The review station for the real set (revision 2; about 20 minutes, for plan 10-13; only if you answer decision 43 with (a))

The review panel is part of the local configuration interface. The deployed site does not serve it, so the lawyer cannot label on https://rag-leg.laoxiang.app. The route that works without a product change:

1. Revision 3: on your own computer only, in a checkout of your own that is used for the station and for nothing else (revision 5: never the prepared checkout in which a session or you run the steps of Part 6; those run checkouts never hold a `.env*` file, and `npm run dev` and `npm run config` are never run in them). The file below holds the service-role key of `myrag-legal`, so it never leaves your computer; the reviewer works at the station in person or through a screen share with control. First run the preflight command of step OS-13-1 (Part 6) and continue only when its last line reads `ok preflight`. Revision 6: run it in a checkout of the commit the session names (the session has pushed the record that the preflight reads), and keep its whole output for your reply in point 4; it holds no key.
2. A checkout of the commit the session names, with a `.env.local` that holds the three Supabase values of `myrag-legal`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`, the Italian language values (`RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`), `RAG_DOMAIN_EXPERT_REVIEW=true` and, revision 3, what the panel's evidence search needs: `RAG_PIPELINE=v2`, and `RAG_EMBEDDING_PROFILES`, `RAG_OPENAI_EMBEDDINGS_VIA` and, when the site sets one, `OPENAI_BASE_URL` at the values the session names, plus the embedding key that host needs (`OPENAI_API_KEY` or `OPENROUTER_API_KEY`). Make a key for the station alone and set its spending limit at the provider to $0.50 where the provider offers one. Without these the search answers "unavailable", the lawyer cannot attach evidence to a question and no real item can be promoted. The file is not committed.
3. Run `npm run dev 2>&1 | tee station.log` and, in a second terminal, `npm run config`.
4. Revision 6: there is nothing to grant here; the session made the reviewer's grant before the station (write run `W-13-0`, step 8 point 2). Reply "station started" to the session with the UTC time you started the station (as `YYYY-MM-DDTHH:MM`) and the whole output of the preflight, unedited.
5. The reviewer signs in at http://localhost:3000 with the reviewer's own account, opens the Review queue panel at http://localhost:3333, opens the one item in the list (a check item the session imported; it is not part of the set), types two words of the act's title into "Search the documents" and runs the search. Reply "panel opens for the reviewer" to the session together with the entry of `station.log` that begins `[Review] search`: every line from that one through the closing brace (it holds the reviewer's account id, an item hash and a count, and no text; the session keeps it in a private file). If the search shows no passage, tell the session what the panel said.
6. When the labelling is complete (plan 10-13 task 2): stop both processes, delete the station's `.env.local` and the station's embedding key, save the provider's usage report for that key (its whole life: the key was made for the station) under `eval/golden/private/legal/real/provider-usage/`, and reply "station closed" with the UTC times you made and deleted the key and the name of the saved file.

Nothing is set on the deployed site and nothing is redeployed for the review. The station is needed again while the reviewer labels (plan 10-13 task 2). Revision 6: if a composition rule of the real set fails after you closed the station (too few items, a category too small, an item that cites a document outside the list), the reviewer needs the station once more: you make a new station key, start and close the station the same way and save that key's usage report; the searches of all windows together stay under the same $0.50. Cost: each evidence search is one small embedding call; all of them together are capped at $0.50, paid from what the baseline ingest left of its $3.00 (decision 45, which you decided on 2026-11-29: (a)).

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

**Decided on 2026-11-29 (about 16:00Z), by you in the orchestrator session and relayed to the planning session; recorded by plan 10-01 without being asked again:** decision 41, answer (a): the session makes the admin-route writes on the legal site with an operator account that is separate from your account and never uses your email, each time after a report-first dry run and one go from you for that write run (Part 6, "Write runs"). Option (b) is no longer open.

**Decided on 2026-11-29 (about 14:06Z), by you in person in the orchestrator session and relayed to the planning session; recorded by plan 10-01 without being asked again:** decision 45, answer (a) (the review station's evidence searches are paid from the unspent part of the $3.00 baseline-ingest cap, at most $0.50; no total changes).

**Decided on 2026-11-28 (about 22:00Z to 22:25Z); recorded by plan 10-01 without being asked again:** decision 2 (Micro compute), decision 3 (a) (Constitutional Court only), decision 7 (a) (an Italian-reading lawyer reviews at least 150 items), decision 12 (the caps of about $32 are approved; every new resource is reported separately, see decision 25), decision 13 (multi-tenant). Also decided then, with no row of their own: the site is Italian only; the public address is `rag-leg.laoxiang.app` (step 6); one shared codebase serves every site, so a legal-specific screen is proposed as a generic capability behind a per-site switch and never built as a fork; for Legal the go-live reference of the scorecard is general production's live configuration, and the legal configuration must be shown better than both references.

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 1 | Approve the proposed milestone "Domain sites" (Phase 8 environment topology, Phase 9 generic capabilities, Phase 10 Legal, Phase 11 Finance slot) and its requirements | approve / change / reject. Revision 5, what each leads to: with approve the plans start; with change plan 10-01 waits until the changed milestone is recorded; with reject the phase ends at once and the record reads `legal scorecard: not built (milestone not approved, owner decision 1)` | Approve. Phase 10 waves 1 to 4 need nothing from Phase 9 and do not wait for `myrag-staging`, which does not exist yet | everything |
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
| 19 | The sealed real items of the scorecard carry the tool split `dev`, because the verdict tool gates nothing else; "TEST" keeps naming the corpus documents they are written from | (a) accept, with both vocabularies registered in `10-GATES.md` / (b) wait for a tool change (a Phase 9 capability). Revision 5: with (b) no real set is built in this phase, and because the scorecard gates on the real set the phase then ends without a legal scorecard (`legal scorecard: not built (no real set, G14)`) | (a) | 10-13 |
| 20 | Noise band of the scorecard. The verdict fails when any category slice drops by more than the band, whatever its size | (a) keep 0.02 with the three-categories rule / (b) register a wider per-site noise file before the run (a new commit of the gates; never after a result) | (a) | 10-20 |
| 21 | Only if the Reference A probe fails (the shipped defaults cannot answer from the legal index) | (a) a separate legacy ingest in its own organisation (about $3 and more disk; a separate plan) / (b) Reference B is the only gate, and the record says so | (b) | 10-20 |
| 22 | General production's exact values for Reference B | you read each value listed in `configs/l1-production.TEMPLATE.json` on general production's deployment settings on the day and reply with names and values (switches only, never a key) | needed; no session reads production | 10-20 |
| 23 | JuriFindIT, the one real Italian legal retrieval set, licence non-commercial share-alike | (a) you write to its authors and it is used only with their written yes / (b) admit it now as private evaluation / (c) never | (a). Until a written yes it is not opened; its documents are already kept out of TRAIN so the option stays open | none (a later plan) |
| 24 | The lawyer reviewer's hours beyond the 150 golden items | the real set of about 160 questions written and labelled (plan 10-13); 4 to 5 hours for the dictionary samples and the abbreviation table (10-22); reading the prompt and the notice (10-16); optional: (i) a second sealed batch of questions for a later attempt, (ii) about 100 answers labelled so the Italian judge can be calibrated, (iii) a blind read of a sample of scorecard answers | approve the first three; decide the options later | 10-22 |
| 25 | New spend caps, each a new resource outside the $32 | public-dev probes $6; public-test part $4; second index (organisation L) $3; site arms $10; terminology arms $5; prompt arm $20; fine-tune pilot $3; fine-tune stage 1 $20; GPU rental $25; query vectors $0.50; scorecard $45; total $141.50 | approve $141.50 as listed; anything else case by case (decisions 21, 23, 30, 31). Revision 5, how the answer is recorded and read: one line per cap, `approved` or `not approved`, for the eleven caps (`public-dev`, `public-test`, `index-l`, `site-arms`, `terminology`, `prompt`, `ft-pilot`, `ft-stage1`, `query-vectors`, `gpu`, `scorecard`); "approve as listed" is eleven times `approved`. A cap you do not approve covers nothing: its arm is recorded as not run and the scorecard goes on without it (public-dev probes, terminology arms, prompt arm, fine-tune data and training); without `scorecard` no arm is read and the verdict is `no_gain`, and without `public-test` the public kind is not read, which also gives `no_gain`; without `site-arms` or `index-l` there is no ladder or no second index, and the phase ends without a legal scorecard | 10-11 |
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
| 39 | Disk for a second full index (organisation L) on Micro compute | (a) accept after the projection plan 10-14 shows you / (b) do not build L. Revision 5, said plainly: the legal candidate of the scorecard is registered on L, so with (b) the identifier, terminology and structure arms cannot run and the phase ends without a legal scorecard (`legal scorecard: not built (organisation L declined, owner decision 39)`); what the phase has delivered by then (corpus, golden set, baselines, the ladder on R, the real set) stays | (a) if the projection fits the included 8 GB | 10-14 |
| 40 | Where a calibrated refusal threshold lives (the file is bundled into every deployment today) | shared file / a calibration set per deployment / a release branch | a set per deployment, as a Phase 9 capability; none is applied in this phase | Phase 9 |
| 41 | **DECIDED 2026-11-29: (a), with one go from you before each write run.** An operator account on the pre-launch site for imports, reviewer grants and the promotion of the real set | (a) the session creates one operator admin account whose password is regenerated in each session and never stored; it is removed at go-live / (b) you run each import, grant and promotion yourself in the admin pages | (a) | 10-04 |
| 42 | Only if the dictionary's load time is above the chat stage timeout and a terminology switch is selected | (a) set the stage timeout for the terminology stage on the legal deployment (`RAG_STAGE_TIMEOUTS`) / (b) leave terminology out of the legal configuration until the dictionary is loaded outside the time box (a Phase 9 capability) | (a) if the measured time is small; else (b) | 10-20 |

### Revision 2 and 3 decisions (43 and 44 of revision 2, 45 of revision 3; added on 2026-11-29 by the plan check, numbered after 42)

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 43 | How the lawyer reaches the review panel to label the real set. The panel is part of the local configuration interface and the deployed site does not serve it | (a) a local review station: you start the application and the configuration interface on your own computer only (its settings file holds the service-role key and never leaves it), and the reviewer works at it in person or through a screen share with control (Part 1 step 10) / (b) no station can be arranged: the real set cannot be labelled, G14 reads "not met: no review route", the scorecard cannot be read on real items and no legal production project is built until the review panels can be reached on a deployed site (a generic capability, `MILESTONE-DELTA.md` item 23) | (a) | 10-13 (asked by plan 10-01) |
| 45 | **DECIDED 2026-11-29: (a).** Revision 3. The lawyer's evidence searches at the review station (step 10) call the embedding API: each search embeds a few words, and all of them together are expected to cost a few cents. No approved cap names this small resource | (a) pay it from what is left of the $3.00 baseline-ingest cap (decision 12), at most $0.50: no total changes / (b) a new cap of $0.50 (the new caps then total $142.00 instead of $141.50) / (c) no paid search: the lawyer cannot attach evidence, the real set cannot be labelled, and G14 reads "not met: no review route" | (a) | 10-13 (asked by plan 10-01) |
| 44 | Only if the register row of EUR-Lex-Sum (R-12) no longer reads `admitted` for evaluation on the day the scorecard is registered: a scorecard without a public kind | (a) register the scorecard without a public kind, with the recorded reason that none fits (D-45), by a new commit of `10-GATES.md` before the registration / (b) hold the registration until a public set is admitted | (a) | 10-20 |

### Revision 5 decision (46; added on 2026-11-29 by the plan check, numbered after 45)

| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 46 | Asked only when a plan has stopped on a check or a rule that no registered reading covers (the record then reads `plan <id> stopped: <rule or check>`; examples: a rule of the baseline ingest reads FAIL, a public list could not be fetched in full, a defect in product code blocks an ingest). Nothing goes on until you answer; no session answers for you. Revision 6: your answer is recorded with its time, as `decision 46 (<plan id>): (a) <UTC time>` or `decision 46 (<plan id>): (b) <UTC time>`, by the session that continues the plan, from your reply as the orchestrator relays it; the checks refuse a resumed plan or an ended phase without that line | (a) the cause is repaired (a fix on trunk, a new fetch, or a new commit of the gates made before the affected run) and the stopped task is run again / (b) the phase ends there, recorded as `legal scorecard: not built (plan <id> stopped: <rule or check>; owner decision 46)` | (a) when the cause is a defect or a failed fetch; (b) when the rule that failed measured the corpus or the index itself and a second attempt would be tuning toward a pass | the plan that stopped |

Revision 6, one more line of yours, asked only after a phase outcome. When a record carries a line `legal scorecard: not built (<reason>)`, some plans may still be possible (for example the fine-tune plans or the prompt arm). Whether any of them runs is your call, and it is on record before anything paid starts: the orchestrator asks you once, naming the plans that are still possible, and the session writes your answer into the record that carries the outcome line as `after outcome: run <plan ids> <UTC time>` or `after outcome: none <UTC time>`. Until that line names a plan, the preflight of every step of that plan refuses to pass. It has no number because it is asked only on such a path and has no default.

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

## Part 6. Paid and live steps (rule V-13 of `10-GATES.md`; rewritten in revision 4, 2026-11-29; revision 5 adds the write runs of rule V-15, the waits and outcomes of rule V-14, and upper-bound estimates; revision 6 adds the reviewer's grant as a write run, one go per write run, and the two owner lines with a time)

Your order of 2026-11-29: everything that costs money is started by you. You amended it that day (about 13:55Z, relayed by the orchestrator; confirmed when you approve the plan set): a paid or live step whose estimate is under $3.00 runs automatically. Revision 4 adds what the plan check found missing: a step can only be automatic when the session can also state afterwards what it cost, from a file the step's own commands wrote. Where the only source of the cost is a provider's usage page (the answers of the chat route, a judge pass, a GPU bill, the review station), the cost counts as uncertain in the sense of your rule, the step is yours, and saving the usage report is one of its commands. That moved two small steps to your list (OS-05-2 and OS-15-2). No cap changed, no step was split or made smaller to get under $3.00, and deployments, the consent grant and steps on your own account or computer are yours whatever they cost. No release-gate or nightly run is started by anyone in this phase.

How an automatic step runs (List 1). Nothing for you to do. The session writes the estimate into the plan's price file (a count known before the run, times the price it recorded from the vendor's page), commits and pushes it, runs the preflight, runs the commands listed below itself, counts the usage from the files the commands wrote (what a response reported, or a registered upper bound computed from stored bytes), and records `actual <step id>: $<amount>`. It asks you only when the estimate it wrote is $3.00 or more, or when an earlier automatic step of the same plan turned out to cost $3.00 or more: the step then waits (the record reads `waiting for the owner: <step id> (...)`, and the session ends its run there), and your yes, given to the orchestrator with its UTC time, is recorded by a continuation run as `owner started <step id>: <UTC time, YYYY-MM-DDTHH:MM>`.

How an owner-started step runs (List 2). The session prepares the command files without any paid call, checks that the rules and files are registered on the remote branch, prints the preflight and the commands with every path filled in, and stops. You run the preflight first and, only when its last line reads `ok preflight`, the commands, in a terminal on the prepared checkout, with the keys in your own environment or the proxy. No key value is written to a file or a chat. You reply `<step id> done` with the UTC times the step's text asks for, each written as `YYYY-MM-DDTHH:MM` (or paste the error line). The session then only reads the files the commands wrote and records. A result of an owner-started step that a session started is not accepted.

- The preflight has the form `mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step <step id> --record <record> ... | tee eval/golden/private/legal/preflight/preflight-<step id>.txt`. Before anything is sent it checks that the rules are registered on the remote branch, that the decisions the step needs have the answer it needs (revision 5: the cap the step spends under must read `approved`, under decision 12 or, per cap, under decision 25; an answer that is not an approval stops the step before anything is sent), that every vendor the step sends text to is allowed (decision 32), that the plan's price file is committed, that the earlier steps of the plan have their cost recorded, and that the checkout holds no `.env*` file. Revision 6: it also checks that no stop of the plan is still open (decision 46) and, after a phase outcome line, that your line `after outcome: run ...` names the step's plan. The scripts and wrappers refuse to start without it.
- Usage reports. Where a step's text says so, its last command is saving the provider's own usage report (usage page or usage export) for the key you used and for the window of that step, in the directory the session names. Revision 5: the window runs from the start of the step's first command to the end of its last one, and you save the report after that end; a judge pass is billed for two models on the same key, the judge model and the judge's embedding model, and the report must show both. One report is counted toward one cap: use a key that no other plan uses inside that window, or a key made for the step. The session recomputes the spend from the report and from the prices it committed before your first command; a spend above the cap fails the plan's check.
- `$S` is the plan's scratch directory; `C` is `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/configs`; `G` is `eval/golden/private/legal`; `D` is `$G/golden/dev/golden-v1.dev.jsonl`.
- Write runs (rule V-15; your decision 41, answer (a)). Every write through an admin route or an admin command of the legal site is made by the session with the operator account, never by you and never with your account. Before each write run the session makes the dry run, shows you its report (counts only, no private text) and stops; you reply `go <write id>`; only then does it write, and every write is logged in the plan's operations file. One go covers one write run and nothing else. Revision 6: and it covers it once. If a write run stops part-way, or its report no longer holds when the session is about to apply it, the session does not ask for the same go again: it shows a new report under a new id (`W-04-2`, `W-13-90`, `W-14-2`, `W-17-7`, `W-19-2` and on) and that report gets its own go. The write runs: `W-04-1` (plan 10-04: creating the operator account), `W-13-0` (plan 10-13, revision 6: granting the reviewer as domain expert of the eval organisation), `W-13-1` (plan 10-13: marking the promoted real items), `W-13-2` (plan 10-13: importing the one check item of the route check) and `W-13-3` onward (plan 10-13: importing each batch of the reviewer's questions, one go per batch), `W-14-1` (plan 10-14: attribute definitions, attribute import and identifier patterns of L), `W-17-1` to `W-17-6` (plan 10-17: the dictionary layer of L; revision 6: the first, second and third importable source each alone, `W-17-1`, `W-17-2` and `W-17-6`, each reported just before its own import; the union `W-17-3`; the dense build `W-17-4`; the final layer `W-17-5`; up to six stops), `W-19-1` (plan 10-19: the row of the candidate chunking profile, then the rule set and the header template of L). Dry runs and the pattern tests of plans 10-10 and 10-22 write nothing and need no go. The one admin command you run yourself is the fine-tune consent grant of step OS-15-1: consent is your own act. The paid runs of plans 10-14, 10-17 and 10-19 are started by the session (List 1); these plans also stop for your decision 39 (plan 10-14).
- When something stops (rule V-14). A plan that needs you records `waiting for the owner: <what>` and waits. A plan that fails a check no rule covers records `plan <id> stopped: <rule or check>` and waits for your decision 46. An arm that cannot run is recorded as not run and the scorecard goes on without it. Eight causes end the phase without a legal scorecard, each with one line `legal scorecard: not built (<reason>)`: decision 1 not approved; the cap `site-arms` or `index-l` not approved (decision 25); decision 39 answered (b); the second index failing its ingest rule or its equivalence rule (`G9-2 FAIL`, `G9-3 FAIL`); no real set (decision 19 (b), no review route, or no questions from the reviewer); decision 46 answered (b). Nothing is activated on such a path. Revision 6: your answer to decision 46 is recorded with its time before the plan goes on or the phase ends. And after any line `legal scorecard: not built (...)` nothing paid starts until you have said which of the plans that are still possible may run: the orchestrator asks once, and the session records your answer in the record that carries the outcome line, as `after outcome: run <plan ids> <UTC time>` or `after outcome: none <UTC time>`.

**List 1. Automatic steps (estimate under $3.00 and a cost the session can count itself; nothing for you to do unless it asks):**
- OS-03-1: about $0.20 (150 questions at about $0.0013 each); cost counted from each response's own usage, written by the script
- OS-03-2: about $0.59 (2.1 M tokens over the five dense arms); counted from each response's own usage
- OS-05-1: an upper bound between $1.60 and $2.10 (1.15 times the bytes of the Markdown files to ingest, at the embedding price; the bill is expected near $0.40); counted afterwards as an upper bound from the bytes of the stored chunks, by a registered read query
- OS-11-1: at most $0.09 (500 documents x at most 8,192 tokens, plus 20 queries: 4,097,920 tokens); counted from each response's own usage
- OS-12-1: under $0.01 (two runs of 20 questions, each counted twice); counted as an upper bound from the bytes of the questions
- OS-12-2: at most $1.25 (the probe and up to six ladder runs, each counted twice because a run that fails its checks is run once more; two of them with the hosted reranker); the reranker's tokens are on the run's own traces, the question embeddings are bounded by their bytes
- OS-12-3: at most $0.62 (one more run of the leader, counted twice); counted as OS-12-2
- OS-14-1: as OS-05-1, for the second index; it runs after your decision 39
- OS-14-2: at most $0.62 (the leader on the second index, and its twin, each counted twice); counted as OS-12-2
- OS-14-3: at most $1.22 (two arms and ten isolation requests, each run counted twice); counted as OS-12-2
- OS-17-1: at most $0.62 (15 probe requests and the base run, each counted twice); counted as OS-12-2
- OS-17-2: at most $2.40 (up to four runs, each counted twice); counted as OS-12-2
- OS-17-3: at most $1.20 (two runs, each counted twice); counted as OS-12-2
- OS-19-1: at most $2.10 (the rechunk, twice its own free dry-run report, about $0.40 per invocation; and up to three runs, each counted twice); the runs counted as OS-12-2
- OS-19-2: at most $1.90 (up to five runs, each counted twice); counted as OS-12-2
- OS-19-3: about $0.02 (ten isolation requests, counted twice); counted as OS-12-2
Revision 5: these figures are upper bounds of what a step can reach under its rules (one repeat of every run, every twin and control run); the expected bills are about half. A run that fails its checks keeps its files and its cost is counted before the run is repeated.

**List 2. Owner-started steps (you start them: an estimate of $3.00 or more, a cost only a provider's report can state, a deployment, an irreversible write, or your own account or computer):**
- OS-04-1: no metered spend; a deployment of the legal site
- OS-04-2: under $0.01; you ask it signed in with your own account on the public address
- OS-05-2: about $0.13 (ten chat requests, five short answers); yours although it is small, because the chat route reports no usage: you save the provider's usage report for the window
- OS-06-1: about $12 (690 drafted items and 60 spot-check reads)
- OS-07-1: exp2 about $2.60, exp3 uncertain until the reranker prices are recorded; $3.00 or more as a whole
- OS-11-2: uncertain, up to the $6.00 cap (the tokens per document are first measured by the pilot)
- OS-13-1: under $0.05; the review station runs on your own computer, and its cost is the usage report of the key you make for it
- OS-15-1: no spend; the consent grant is irreversible
- OS-15-2: about $1.20 by the generator's projection; yours because the judge calls of the filter write their usage in no file: you save the provider's usage report for the window
- OS-15-3: about $20
- OS-16-1: about $5.50 (two runs of 100 cited answers)
- OS-16-2: about $6 to $12 (the judge pass); you save the judge provider's usage report for the window
- OS-18-1: at most $25 of GPU rental on your own host account; you save the host's billing statement
- OS-21-1: a deployment; reads about $5 to $15; you save the judge provider's usage report after the arm
- OS-21-2: as OS-21-1
- OS-21-3: as OS-21-1
- OS-21-4: up to the $4.00 cap
- OS-21-5: no metered spend; a deployment

Steps in run order, with the commands of both lists. A step runs only when its plan reaches it; commands marked "when named" run only when the session says so. The commands of a List 1 step are shown so that you can see what the session runs; you run only the commands of List 2 steps, each after its preflight.

**Plan 10-03, first experiment (cap $1.00 in total; both steps automatic).**
- OS-03-1 (session): `python3 -I "$S/exp1.py" providers`, then `python3 -I "$S/exp1.py" questions --budget 0.20`
- OS-03-2 (session): `python3 -I "$S/exp1.py" arms --cap 1.00`

**Plan 10-04, the site.**
- OS-04-1 (you; no spend cap; one production build): deploy the commit the session names to `rag-leg`: in the Vercel dashboard, **Deployments**, **Create Deployment**, that commit, Production; or `npx vercel link --yes --project rag-leg` and `npx vercel deploy --prod --yes` on a checkout of that commit.
- OS-04-2 (you; below $0.01): signed in at https://rag-leg.laoxiang.app, ask one short question in Italian on the empty knowledge base and report what the site answered.

**Plan 10-05, baseline ingest into organisation R (cap $3.00).** `B` is `$G/corpus/backfill`, `M` is `$G/corpus/md`.
- OS-05-1 (session): `source "$S/env.sh" && bash "$S/stack.sh" start` (it starts the application with `npx next dev`, detached, and refuses to start when the checkout holds a `.env*` file); then, each as one call that begins with `source "$S/env.sh" &&` (revision 5: a session's shell keeps no variable between two calls): the backfill's sample dry run on `rank-1.jsonl`; the same with `--budget 3`; `rank-2-probe.jsonl` and each further rank file with `--budget <left>`; and `bash "$S/stack.sh" stop`.
- OS-05-2 (you; a few cents, inside the $3.00): `source "$S/env.sh" && bash "$S/stack.sh" start`; `python3 -I "$S/probe_g25.py"`; `bash "$S/stack.sh" stop`; after that, save the provider's usage report for the key the stack used, for the window from the start of the first command to the end of the last, under `$B/provider-usage/`. Reply with those two UTC times.

**Plan 10-06, golden set draft (cap $15.00).**
- OS-06-1 (you): `python3 -I "$S/golden_draft.py" draft --budget 15`; when named, `python3 -I "$S/golden_draft.py" redraft --type <type>`; `python3 -I "$S/golden_draft.py" spotcheck --n 60`; when named, one more `redraft --type <type>`. Reply with the UTC time at which the first command started.

**Plan 10-07, baseline evaluation (caps $3.00 and $10.00).**
- OS-07-1 (you): `python3 -I "$S/exp2.py" --cap 3.00`, then `python3 -I "$S/exp3.py" --cap 10.00`. Reply with the UTC time at which the first command started.

**Plan 10-11, public-dev probes (cap $6.00).**
- OS-11-1 (session): `python3 -I "$S/probes.py" pilot --cap 6.00`
- OS-11-2 (you): `python3 -I "$S/probes.py" run --cap 6.00`

**Plan 10-12, site ladder on R (this plan's share: $6.00 of the $10.00 site-arm cap; all three steps automatic).** Every run is `P10_STEP=<step id> bash "$S/arm.sh" <arm file> <R, L or E> <item file> <run directory>` (the step id on the command's own line): the wrapper sets the arm's switches in a local process started without an environment file, runs the harness against it and stops it; it refuses to start unless the step's preflight passed.
- OS-12-1 (session): `l2-v2-dense` and `l3-lexical` on the 20-item subset.
- OS-12-2 (session): the Reference A probe (`l0-default` on five questions); then on `$D`: `l2-v2-dense`, `l3-lexical`, `l4-bm25`, the two rerank arms on the base rule G8-8 names, and `l5v-voyage-rerank-ts`.
- OS-12-3 (session): the leader once more, unless the plan's share cannot cover it.

**Plan 10-13, the review station (cap $0.50 for the lawyer's evidence searches, paid from what the baseline ingest left of its $3.00: your decision 45, answer (a)).**
- OS-13-1 (you): the preflight, in a checkout of the commit the session names, then Part 1 step 10 (start the station on your own computer and reply "station started" with the UTC time and the preflight's output; the reviewer runs one evidence search on the check item; reply with the `[Review] search` entry of `station.log`). Revision 6: you grant nothing at the station. The station stays up while the reviewer labels; you close it as step 10 point 6 says and save the usage report of the station's key. The station is your own checkout on your own computer; it is the one place where `npm run dev` and `npm run config` are used. Also in this plan, four kinds of go from you, each after the session's report: `W-13-2` before the session imports the one check item, `W-13-0` before it grants the reviewer as domain expert of the eval organisation with the operator account (revision 6), `W-13-3` (then `W-13-4` and so on) before it imports each batch of the reviewer's questions, and at the end `W-13-1`, after which the session marks the promoted items with the operator account. A promotion that has to be made again (after a refused batch, or after the reviewer closed a shortfall) comes back as `W-13-90` with its own report.

**Plan 10-14, organisation L (ingest cap $3.00; runs: $2.00 of the site-arm cap).** Yours: decision 39 on the storage projection (task 1; with (b), or with the cap `index-l` not approved, the phase ends without a legal scorecard) and the go for write run `W-14-1`, the tenant data of L, after the report of its dry runs (task 3). Revision 6: the report shows the command lines as they will be run, each with its switches; if the write run stops part-way, what remains comes back as `W-14-2`.
- OS-14-1 (session, after your decision 39): as OS-05-1 with `"$P10_TENANT_L"` and report files `l-dry-run.txt`, `l-rank-<n>.txt`.
- OS-14-2 (session): the leader on L and, for a leader that scores with BM25, its twin.
- OS-14-3 (session): `l6i-identifier-index`; when the index is kept, `l6f-identifier-filter`; then the isolation probes for L and for E.

**Plan 10-15, fine-tune data (caps $3.00 pilot, $20.00 stage 1, $0.50 query vectors).** `F` is `$G/finetune`.
- OS-15-1 (you; no spend; irreversible): `source "$S/env.sh" && RAG_FINETUNE=on npm run rag:embedding -- ft-consent grant "$P10_TENANT_R" --ref <reference> --scope <scope of decision 28>`
- OS-15-2 (you): copy the golden file to `eval/golden/private/golden.jsonl`; `uv run --directory eval python -m rag_eval.finetune generate --bundle $F/pilot --budget-usd 2 --config "$S/finetune.legal.json"`; the same with `filter` and `--budget-usd 1`; remove the copy; after `filter` has ended, save the model provider's usage report for the window from the start of `generate` to the end of `filter` under `$F/provider-usage/pilot/`. Reply with those two UTC times.
- OS-15-3 (you): the same copy; `generate --bundle $F/stage1 --budget-usd 11`; `filter --bundle $F/stage1 --budget-usd 8` (wait for the session's pair check and its bound of the query vectors); remove the copy; when named, `RAG_FINETUNE=on npm run rag:finetune -- embed-queries --bundle $F/stage1`; `mine --bundle $F/stage1 --budget-usd 1`; after the last of these commands has ended, save the model provider's usage report for the window from the start of `generate` to that end under `$F/provider-usage/stage1/`. Reply with the UTC time `generate` started and the UTC time the last command ended. The stage-1 sample is not cut to fit its cap: when the free projection is above $20.00 the session records the arm as not run and names no command.

**Plan 10-16, system prompt arm (cap $20.00).**
- OS-16-1 (you): `P10_STEP=OS-16-1 bash "$S/prompt-arm.sh" general $C/<leader>.json $G/prompt/subset.jsonl $G/runs/prompt/general` and the same with `legal`. If the session reports that one run failed its checks, you run that one command once more at a second stop and reply 'OS-16-1 repeat done' with its time.
- OS-16-2 (you): `RAG_EVAL_OPENAI_VIA=openrouter uv run --directory eval python -m rag_eval.judge.run --traces <run>/traces.jsonl --golden $G/prompt/subset.jsonl --manifest <run>/run.json --out <run>/judge` for both runs (the variable sends the judge's embedding calls through the same OpenRouter key as the judge model); after the second has ended, save that key's usage report for the window, showing the judge model and the embedding model, under `$G/runs/prompt/provider-usage/`. Revision 6: when the session reports `judge pass: not run (identity check failed)` (the two runs did not retrieve or refuse alike), nothing is yours in this step and the prompt is recorded as not kept.

**Plan 10-17, terminology arms on L (cap $5.00; all three steps automatic).** `T` is `$G/runs/terms`. Yours: one go per write run of the dictionary layer, each after the report of its dry run, which the session makes just before that write run's own import (revision 6): `W-17-1`, `W-17-2` and `W-17-6` (the first, second and third importable source, each alone), `W-17-3` (the union), `W-17-4` (the dense build) and `W-17-5` (the final layer); up to six stops over the three tasks. A write run that is not needed is recorded as not made and has no stop; a report that no longer holds comes back under a new id, `W-17-7` on.
- OS-17-1 (session): five cold-load requests, the isolation probes for L and for E, the base run.
- OS-17-2 (session): one run per importable source, then the union.
- OS-17-3 (session): the dense pair, unless no source is kept or the cap cannot cover it.

**Plan 10-18, fine-tune training (cap $25.00 of GPU rental).**
- OS-18-1 (you): in the host account create one pod (dedicated tier, automatic stop at the planned hours); copy only the kit `$G/finetune/kit-stage1` to it; in the image of `eval/finetune/Dockerfile.train` run the version check and once `python -m rag_eval.finetune train --kit /kit --out /out`; when named, the second kit and the side arm; copy `/out` back to `$G/finetune/models/stage1/` (the second base to `models/stage1-bge/`, the side arm to `models/side/`); delete the pod and its volume; save the host's billing statement for the pod under `$G/finetune/provider-usage/`. Revision 6: tell the session the total that statement shows for the pod and its volume, every billed item included; the session records it as `GPU billed amount` and checks it against the $25.00. The host credential stays with you.

**Plan 10-19, structure, stemming, dictionary on L ($2.00 of the site-arm cap; all three steps automatic).** `U` is `$G/runs/structure`. Yours: the go for write run `W-19-1` (the row of the candidate chunking profile, the rule set and the header template of L), after the report of its dry run (task 1, which holds no paid step). Revision 6: what remains of a write run that stopped part-way comes back as `W-19-2`.
- OS-19-1 (session): the before-state run; two free dry-run reports of the rechunk, one plain and one with the rule and header switches on the command's own line; the rechunk into the candidate profile with those switches; the structure run and, for a base that scores with BM25, its twin. When the two reports show the same cut, the rule set changed nothing and the arm is recorded as not run without a rechunk.
- OS-19-2 (session): the stemming run and the dictionary run, each after its relex and each with its twin for a base that scores with BM25; and, when stemming was rolled back and L did not return to its earlier state, one fresh run as the off side of the dictionary arm. Revision 6: every relex and every roll-back runs with the header switches of the structure arm on its command line, and the estimate of the isolation probes of OS-19-3 is set aside before any run of this step.
- OS-19-3 (session): the final arm file with `L` and with `E` on the five isolation items.

**Plan 10-21, the scorecard (caps $45.00 for the site runs, $4.00 for the public-test probe).** After your go for the one-way TEST read: once `source "$S/score-env.sh"` in one terminal (the eval secret lives only in that shell, so every command of the arms is run there), then per arm, after its preflight, each command with its step on its own line:
- OS-21-1 (Reference A, `l0-default`, R; skipped when it is not servable), OS-21-2 (Reference B, `l1-production`, R), OS-21-3 (the legal candidate, `legal-candidate`, L), each yours: `P10_STEP=<step id> bash "$S/score-arm.sh" deploy $C/<arm>.json`; `P10_STEP=<step id> bash "$S/score-arm.sh" probe $C/<arm>.json <org>` (wait for the session's configuration check); `P10_STEP=<step id> bash "$S/score-arm.sh" read-real $C/<arm>.json <org>`; only when the session names it (the cap still covers it after the real-set reads of the arms to come), `P10_STEP=<step id> bash "$S/score-arm.sh" read-golden-test $C/<arm>.json <org>`; after the arm's last command has ended, save the judge key's usage report for the arm's window, showing the judge model and the judge's embedding model (and, when the session says the arm runs the query layer, those of the embedding host and the query model). A read is never started twice.
- OS-21-4 (you): `python3 -I "$S/probe_test.py" --cap 4.00` (the script first checks that the whole run fits the cap and does not start otherwise)
- OS-21-5 (you; no spend cap): `P10_STEP=OS-21-5 bash "$S/score-arm.sh" restore`

Plans 10-01, 10-02, 10-08, 10-09, 10-10, 10-20, 10-22 and 10-23 hold no paid or live step. Your other steps in them are in Parts 1 and 3. In plans 10-10 and 10-22 the session signs in as the operator account only for pattern tests and dry runs, which write nothing, so there is no go to give there (decision 41 (a), rule V-15).
