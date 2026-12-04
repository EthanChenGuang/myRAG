# Finance domain site: owner steps and owner decisions (plans 11-01 to 11-08)

**Status:** PROPOSED (planning branch `plan/phase-11-finance`, 2026-12-04). Nothing below has been done. No Supabase or Vercel project was created or touched by the planning session.

**What the finance project is.** Finance is a future production site. The project created below is finance's pre-launch environment: corpus, golden set and settings are worked out there. At go-live a clean production project is built by the Phase 8 checklist and this one becomes finance-staging.

**Off limits throughout:** production (`ppvywaxrycaxrtrrditl`, myrag.laoxiang.app), the medical project (`fsgaeysipkukqoocgzbx`, `rag-med`) and the legal project (`rag-leg`). No step here reads or writes any of them.

**How to read this file.** Every step is a link, a named field and a value to paste, or a word to type in a session. A step that needs a computer says so, with the reason and the alternative. "Session" means the Claude session that runs the plan, or a continuation session the orchestrator starts for it. Part 3 holds two lists that the check helper reads (rule V-7 of `11-GATES.md`); do not rename their headings.

## Part 1. Before anything

| # | What to do | Fits an iPhone | Cost | Recommendation |
|---|------------|----------------|------|----------------|
| O-1 | Read Part 2 and answer the decisions in one reply to the orchestrator. Decision 1 is the approval of the eight plans | yes | none | Approve; answer "as recommended" and add the two things only you can give: the SEC contact line (decision 5) and the reviewer (decision 6) |
| O-2 | Let a session create the two projects: in a session that holds the Supabase and Vercel connectors, type `create finance projects`. It creates the Supabase project `myrag-finance` (organisation ChenGuang's Org, Pro; region West EU (Ireland), `eu-west-1`; compute Micro) and the Vercel project `rag-fin` (the team of `rag-med` and `rag-leg`), the second one **without** a link to the repository | yes | about $10 a month for the extra Micro compute, from the day of creation | Do it this way (decision 2 (a)). Legal's projects were made the same way |
| O-2 (b) | Or create the Supabase project yourself: https://supabase.com/dashboard → check the organisation selector shows **ChenGuang's Org** with the badge **Pro** → **New project** → Name `myrag-finance`; Database password: **Generate a password**, save it in your password manager, never paste it into a chat; Region `West EU (Ireland)`; Compute size **Micro** → **Create new project**. Then **Project Settings → General**, copy the **Reference ID** and send only that to the orchestrator (it is not a secret). The session still creates `rag-fin`: creating it in the Vercel dashboard would import the repository and build at once | yes | the same | Only if you prefer to click it yourself (decision 2 (b)) |

Nothing is executed before you approve the plans. No session pauses, renames or deletes a project.

## Part 2. Decisions to answer in one reply

Each has one recommendation. "As recommended" is a valid answer to all of them except 5 and 6, which need a value from you. What each answer leads to is registered in `11-GATES.md`, section "Owner decisions".

| # | Question | Options | Recommendation | Needed by |
|---|----------|---------|----------------|-----------|
| 1 | Approve plans 11-01 to 11-08 as written | `approve` / `change` / `reject` | `approve` | 11-01 |
| 2 | Who creates the two projects | (a) a session, when you type `create finance projects` in it / (b) you create `myrag-finance` in the dashboard; the session creates `rag-fin` | (a) | 11-01 |
| 3 | Primary language of the site | `en` / `it` / `zh` | `en`: it is the pivot of the translation legs and the largest share of the corpus and of the public benchmarks | 11-04 |
| 4 | Spend caps, one answer per cap | `exp1` $3 (first experiment) / `baseline-ingest` $3 / `golden-draft` $30 / `exp2` $5 / `exp3` $5; each `approved` or `not approved` | approve all five: $46 in all. Legal's first waves had $32; the difference is the three-language golden set | 11-03, 11-05, 11-06, 11-07 |
| 5 | The contact SEC EDGAR requires in the User-Agent of every request | (a) you give one line, a name and an email address / (b) no contact: EDGAR is not fetched and the corpus has no English company annual reports (with decision 10 (c) as well it has no company reports at all) | (a). The line is kept in a private file, sent only to `sec.gov`, and never committed | 11-02 |
| 6 | The reviewer of the golden set, a person with financial training, and the languages that person reads | (a) Italian and English / (b) Chinese and English / (c) Chinese and Italian / (d) all three | (a), because the admitted corpus is mostly Italian and English. Give the name to the orchestrator, not to this file | 11-06 |
| 7 | Items with a side in the language the reviewer does not read | (a) you name a second reader for them / (b) they are recorded as machine-checked only | (b) for golden v1: it selects and never gives the verdict. Every table that reads those items says so. The real set of a later wave needs a reader for each language | 11-06 |
| 8 | How many items the reviewer marks | a number, at least 150 | 300 (about ten hours). With decision 7 (b) all of them are items the reviewer can read | 11-06 |
| 9 | Chinese is short: no route to Chinese company annual reports is admitted today (HKEX forbids text mining, the Shanghai exchange allows non-commercial use only, cninfo states no reuse terms). Admitted Chinese text is the Ministry of Finance accounting department and, for evaluation only, the CSRC: about 1.8 M tokens | (a) start with the admitted Chinese sources; if Chinese then has too few document groups it is recorded as thin without asking you again / (b) wait for a written permission or a data licence before the corpus is built (plan 11-02 then waits until you answer (a) or (c)) / (c) as (a), and a plan also reads the terms on the investor-relations pages of a short list of Chinese issuers and of the Shenzhen exchange, and admits each issuer's own reports only when its own page allows it | (c) | 11-02, 11-08 |
| 10 | ESEF filings of Italian issuers: the repository `filings.xbrl.org` says its data may be used without restriction, but it does not speak for the issuers | (a) use them for evaluation now; decide serving later with the configuration record / (b) you read the statement as covering serving and training too (plan 11-02 writes your reading into the register row) / (c) leave them out: the Italian part then rests on the EU bodies and EUR-Lex | (a) | 11-02 |
| 11 | May evaluation runs send public filings and drafted questions to each vendor? One answer per row | E-01 OpenRouter / E-02 OpenAI / E-03 DeepInfra / E-04 Voyage AI / E-05 Cohere / E-06 Anthropic; each `yes` or `no` | `yes` for all six: the text is public filings and machine-drafted questions, no customer text. An arm on a row you answer `no` is recorded as not run | 11-03, 11-05, 11-06, 11-07 |
| 12 | Doc type of the baseline ingest | (a) every document is ingested as `financial_report` (the table-aware chunker) / (b) no forced type: documents resolve to `general` | (a), as Legal forced its type | 11-05 |
| 13 | Size of golden set v1 | (a) about 950 items as registered: 90 fact, 180 table-value, 90 computed-value, 432 cross-lingual (72 per pair), 160 no-answer / (b) other counts | (a) | 11-06 |
| 14 | Who makes admin writes on the site | (a) the session, with a separate operator account, after your `go` for each write run / (b) you make them yourself | (a), as on Legal. (b) is not planned in these waves | 11-04 |
| 15 | Document groups of central banks, supervisors, ministries and the EU legislator, for the split | (a) one group per report series or per document (with its language versions) / (b) one group per body | (a). With (b) Chinese has two groups and cannot fill three splits | 11-02 |

Decision 16 is asked only when a plan stops on a check no rule covers: (a) repair and run the task again, or (b) end the phase. No session answers it for you.

One-line form you can copy: `1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <name> <email>; 6 a, reviewer: <name>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a`.

## Part 3. Steps per plan

Two kinds of paid or live step (rule V-7). An **automatic** step has an estimate under $3.00 and a cost the session can count itself: the session runs it and there is nothing for you to do. An **owner-started** step is started by a word you type in the session; the session records the word and the time, runs its checks, and only then runs the step.

**List 1. Automatic steps (estimate under $3.00, cost counted by the session; nothing for you to do unless it asks):**
- OS-03-1: at most $0.97 (a provider check and up to 1,020 drafted questions); counted from each response's own usage
- OS-03-2: at most $0.80 (about 2.1 M tokens for each embedding model); counted from each response's own usage
- OS-03-3: at most $0.46 per reranker; counted from each response's own usage
- OS-05-1: an upper bound of $1.90 to $2.50 at the largest allowed corpus (1.35 times the bytes of the files to ingest, at the embedding price; the bill is expected near $0.50); counted afterwards as an upper bound from the bytes of the stored chunks, by a registered read query
- OS-05-2: at most $0.12 (ten retrieval requests and three answered questions, one per language, on the local stack); counted from the bytes of the questions and from each answer's own usage

**List 2. Owner-started steps (you start them: an estimate of $3.00 or more, a deployment, or your own account):**
- OS-04-1: no metered spend; the first deployment of `rag-fin`; word `release finance`
- OS-04-2: under $0.01; you ask four questions signed in on the public address and reply `smoke done`
- OS-06-1: about $27, cap $30 (about 1,140 drafted items, a spot check, one redraft); word `start golden draft`
- OS-07-1: up to $10 (caps $5 and $5); word `start exp2 exp3`

The steps in order:

| # | Plan | What to do | Fits an iPhone | Cost | Recommendation |
|---|------|------------|----------------|------|----------------|
| O-3 | 11-01 | Only if the session reports `token too wide` or `token does not list the finance project`: https://supabase.com/dashboard/account/tokens → **Generate new token**, name `myrag-eval-finance`, access to the organisation ChenGuang's Org → copy. Claude cloud environment settings → **Network secrets** → host `api.supabase.com` → replace the value. Reply `token updated`. Never paste the token into a chat | yes, two web forms | none | Skip when the session says the access check passed |
| O-4 | 11-01 | Paste one key: Supabase dashboard → `myrag-finance` → **Project Settings → API keys** → copy the `service_role` secret. Vercel → `rag-fin` → **Settings → Environment Variables** → Key `SUPABASE_SERVICE_ROLE_KEY`, Value: paste, Environments: **Production** and **Preview** (not Development), tick **Sensitive** → **Save**. Reply `key set`. Only if the session says it cannot read a setting from Vercel: **Settings → Git**, and reply with what **Ignored Build Step** shows and whether a repository is connected. You are never asked about preview deployments: no dashboard page is known to show that setting, and the session reads it from its own saved answers | yes | none | The two public Supabase values and the three fixed values (`SITE_RELEASE_BRANCH=finance-site-release` among them) are set by the session; with your key the project carries exactly six variables |
| O-5 | 11-02 | Only under decision 5 (a) and if you did not give it with your answers: one line with a name and an email address for the SEC User-Agent | yes | none | A role address you already use for the product is enough |
| O-6 | 11-04 | A new provider key: https://openrouter.ai/settings/keys → **Create Key**, Name `rag-fin`, a credit limit of your choice → copy. Vercel → `rag-fin` → **Settings → Environment Variables**: add `OPENROUTER_API_KEY` and, with the same value, `OPENAI_API_KEY`; each on **Production** and **Preview**, **Sensitive**. Reply `keys set` | yes | the key's own usage; the smoke costs under $0.01 | A limit of $20. Keys on `rag-med` cannot be copied: they are stored as Sensitive |
| O-7 | 11-04 | Wait until the session says `ready for the release`. Then, in one sitting: Vercel → `rag-fin` → **Settings → Git** → **Connect Git Repository** → GitHub → `EthanChenGuang/myRAG`. Then **Settings → Environments → Production → Branch Tracking** → `finance-site-release` → **Save**. At once type `release finance` in the session (step OS-04-1). The session then pushes the release commit; the build takes about six minutes. If the session says it cannot read the link from Vercel, reply `linked EthanChenGuang/myRAG, branch finance-site-release`. If the build fails, the plan stops and asks decision 16; after your answer (a) and the repair you type `release finance` again and the session starts the build of the same commit once more (if it writes `waiting for the owner: redeploy`: Vercel → `rag-fin` → **Deployments** → the failed deployment → its menu → **Redeploy**, reply `redeployed`). Never delete a deployment | yes | none | Do the three things without a pause: the first build of a new project is a production build from whatever branch is pushed first. The orchestrator holds every other push while you do it. This step also waits for Legal's first deployment (Part 5) |
| O-8 | 11-04 | The public address: Vercel → `rag-fin` → **Settings → Domains** → `rag-fin.laoxiang.app` → **Add**. Create the DNS record Vercel shows at the DNS provider of `laoxiang.app`, as for `rag-leg`. Wait for **Valid Configuration**. Reply `address attached` | yes, if the DNS provider has a web page | none | |
| O-9 | 11-04 | The session shows the two Auth values it will set. Reply `go W-04-1`. If the session has to repeat this write run, it shows the new id `W-04-<n>` (from `W-04-3` on); reply `go W-04-<n>`. If it reports that the token lacks the permission: Supabase → `myrag-finance` → **Authentication → URL Configuration** → Site URL `https://rag-fin.laoxiang.app`; Redirect URLs: add `https://rag-fin.laoxiang.app/**` and the `.vercel.app` address the session names with `/**`. Reply `auth urls set` | yes | none | When the token cannot read the Auth configuration either, your reply `auth urls set` is recorded as `owner confirmed auth URLs` and stands in for the read; your sign-up (step O-10) then proves the Site URL, because the confirmation mail links to it |
| O-10 | 11-04 | Open https://rag-fin.laoxiang.app and sign up with email and password. Reply `signed up` and the first three characters of the address | yes | none | Email and password only; no OAuth provider is set up |
| O-11 | 11-04 | The session shows what it will create: one operator account (not yours), admin rows for it and for your account, three organisations and their membership rows. Reply `go W-04-2`. If the session has to repeat this write run, it shows the new id `W-04-<n>` (from `W-04-3` on); reply `go W-04-<n>` | yes | none | |
| O-12 | 11-04 | Step OS-04-2. When the session says `ready for the smoke`: signed in on the site, ask four questions, one about company finance in Chinese, one in English, one in Italian, and one about something else. Reply `smoke done` with what the site answered to each, one line each, and whether the admin pages open | yes | under $0.01 | The expected answer to all four is the English "information not available" text: the knowledge base is still empty, and the shipped refusal is English for every language |
| O-13 | 11-06 | Step OS-06-1. The session shows the estimate and the cap. Type `start golden draft` | yes | about $27, never above $30 | |
| O-14 | 11-06 | Forward the review pack to the reviewer when the session names it, and return the reviewer's file to the session (upload it to the bucket `eval-artifacts`, folder `review`, in the Supabase dashboard, or attach it in the session). The reviewer fills one column, `approve` or `reject`, for each item | forwarding: yes. The review itself: no, it needs a computer, because the pack is a spreadsheet of about 300 items with their quotes. No phone route exists | the reviewer's time, about ten hours for 300 items | |
| O-15 | 11-07 | Step OS-07-1. The session shows the estimate and the caps. Type `start exp2 exp3` | yes | up to $10 | |
| O-16 | 11-07 | Read the failure report the session shows (counts only, one page) and say which later waves to plan | yes | none | |

Two waits that can come up in the automatic and paid steps. (1) `waiting for the owner: OS-03-1 (host <host> not reached through the proxy, HTTP <status>)`, or the same for OS-07-1: a vendor's host has no credential in the session's network settings. Either add it (Claude cloud environment settings → **Network secrets** → the host named in the message → paste that vendor's key) and reply `host added`, or reply `skip <host>`: the arms on that host are then recorded as not run. Fits an iPhone; no cost beyond the vendor's own usage. The reference embedding's host cannot be skipped. (2) After the review (step O-14) the session may show `G3-5 rejection: high (<types>)`: the reviewer rejected more than one in ten of the marked items of those question types. Nothing is asked of you: rejected items are dropped, nothing is rewritten, and the later tables say which types carry that warning.

When something stops. A plan that needs you records `waiting for the owner: <what>` and waits. A plan that fails a check no rule covers records `plan 11-NN stopped: <rule or check>` and waits for decision 16. An arm that cannot run is recorded as not run and the phase goes on without it. Three causes end the phase with one line `finance scorecard: not built (<reason>)`: the plans are not approved; a cap that carries the corpus, the golden set or the baseline is not approved (`baseline-ingest`, `golden-draft`, `exp2`); the vendor rows that carry a plan are answered `no`. After such a line nothing paid starts until you name the plans that may still run.

## Part 4. Keys per plan

No plan asks for all keys up front. Values never appear in a chat, a file or a commit. The set is exact: plan 11-01 leaves six variables on `rag-fin`, plan 11-04 adds fifteen (one of them optional), and the check fails on any other name.

| Plan | Variable or key | Who sets it | Where it is created | Name to give it |
|------|-----------------|-------------|---------------------|-----------------|
| 11-01 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public values) | the session | read from the Supabase project | — |
| 11-01 | `SUPABASE_SERVICE_ROLE_KEY` (Sensitive; Production and Preview) | you (step O-4) | Supabase dashboard → `myrag-finance` → Project Settings → API keys | — |
| 11-01 | `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`, `NEXT_PUBLIC_AUTH_ENABLED=true`, `SITE_RELEASE_BRANCH=finance-site-release` (11-CONTEXT A-15: the branch this project may build from, read by the repository's build script) | the session | fixed values, set before any build | — |
| 11-01 | Supabase access token, only if the access check fails | you (step O-3) | https://supabase.com/dashboard/account/tokens | `myrag-eval-finance` |
| 11-08, 11-02, 11-03 | none on `rag-fin` | — | sessions reach the vendors through the proxy | — |
| 11-04 | `OPENROUTER_API_KEY`, `OPENAI_API_KEY` (the same new key; Sensitive; Production and Preview) | you (step O-6) | https://openrouter.ai/settings/keys | `rag-fin` |
| 11-04 | `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE`, `NEXT_PUBLIC_SITE_URL`, `RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`, `RAG_PIPELINE`, `RAG_INGEST_PIPELINE`, `RAG_INGEST_ASYNC`, `RAG_PARSER_ALLOW_CLOUD`, `RAG_BEHAVIOR_MODE`, `RAG_SEMANTIC_CACHE`, `RAG_OPENAI_EMBEDDINGS_VIA`, `OPENAI_BASE_URL`, `OPENAI_EMBEDDING_MODEL` | the session | fixed values of `configs/site-variables.json`; the primary language is your decision 3 | — |
| 11-05, 11-06, 11-07 | none on `rag-fin` | — | the local stack of 11-05 reads the project's key into its own process and never writes it | — |

Not set in these waves: `VOYAGE_API_KEY`, `DEEPINFRA_API_KEY`, `COHERE_API_KEY` (first needed by a site arm of a later wave), any sidecar variable, any translation switch, `RAG_EMBEDDING_PROFILES`, `RAG_REGISTRY_TEXTS`, any prompt variable, any eval route variable.

## Part 5. What can run before Legal's first deployment is finished

Finance's release push (step OS-04-1) runs only when Legal's plan 10-04 has its summary on `origin/main` or `origin/exec/10-04`, or when the session of plan 11-04 has written the orchestrator's relay "legal first deployment finished" into its own record `site.md`. On 2026-12-04 the summary was on `origin/exec/10-04` (11-CONTEXT A-16), so the check is expected to pass. Everything else can start as soon as you approve.

| Plan or task | Before Legal is finished | Why |
|--------------|--------------------------|-----|
| 11-01, 11-08 | yes | they touch only the finance projects and public pages |
| 11-02, 11-03 | yes | public sources and the proxy; no database |
| 11-04 tasks 1 and 2 (schema, catalog, buckets) | yes | writes to the finance database only |
| 11-04 task 3 up to `ready for the release` (variables, the pair of commits, the estimate) | yes | nothing is pushed and nothing is linked |
| 11-04 task 3 from your step O-7 on, and task 4 | **no** | the link, the word and the push are the first deployment |
| 11-05, 11-06, 11-07 | no | they wait for plan 11-04 to close |

## Part 6. Spend summary and permissions you may ask for

| Cap | Amount | Plan | Covers | Kind of step |
|-----|--------|------|--------|--------------|
| `exp1` | $3.00 | 11-03 | question drafting, embedding arms, rerank leg of the first experiment | automatic |
| `baseline-ingest` | $3.00 | 11-05 | embedding of the baseline ingest and the isolation probes | automatic |
| `golden-draft` | $30.00 | 11-06 | drafting, spot check, redrafts of golden set v1 | you start it |
| `exp2` | $5.00 | 11-07 | embedding candidates on the DEV index | you start it |
| `exp3` | $5.00 | 11-07 | rerankers | you start it (the same word as `exp2`) |
| **Total** | **$46.00** | | expected bill about $35 | |

Outside the caps: about $10 a month for the Supabase project; the deployment and the smoke (under $0.01); free public downloads.

Permissions that would open sources that are closed today (11-CONTEXT A-03). None is needed for the first waves; each is a letter only you can send, and a source is used only after the written answer is recorded in the licence register.

| Source | What it would add | Whom to ask |
|--------|-------------------|-------------|
| Banca d'Italia annual report and glossary | the best Italian and English pair | Banca d'Italia, written authorisation (its copyright page allows personal use only) |
| Chinese company annual reports | the Chinese company part of the corpus | Shenzhen Securities Information Co. (cninfo) or SSE Infonet: written permission or a data licence; HKEX: written consent |
| People's Bank of China reports | Chinese and English central-bank reports | the Bank's permission (reuse is granted to licensed media and sites only) |
| IFRS Foundation taxonomy and education material | the standard setter's terms and labels | a licence from the Foundation (`licences@ifrs.org`); a fee may apply |
| OIC and EFRAG documents | Italian and EU standard-setter text | written authorisation from each |
| BIS and IMF publications | English supervisory and macro text | written permission for commercial use |
| FinanceBench and FinDER | two English finance benchmarks | the authors' written permission (both are non-commercial) |
