# Finance domain site: owner steps and owner decisions (plans 11-01 to 11-08)

**Status:** PROPOSED (planning branch `plan/phase-11-finance`, 2026-12-04). Nothing below has been executed. No Supabase or Vercel project was created or touched by the planning session. **Revision 2 (2026-12-04):** you answered decisions 1 to 15 in the orchestrator session (11-CONTEXT A-17; Part 2 shows each answer), and you set the rule "Anthropic API first" (11-CONTEXT A-18, rule V-16 of `11-GATES.md`; Parts 3, 4 and 6 show what it moves). **Amendment 2 (2026-12-05):** you could not review the golden pack and found no reviewer, so a machine read of every drafted item by `claude-fable-5-2` replaces the human review. You start it with the word `start golden machine review` (step OS-06-2, its own cap of $35.00, which you chose). Golden set v1 then has no human review, and every table that reads it says so (11-CONTEXT A-20; `11-GATES.md`, Amendment 2; Parts 2, 3, 4 and 6 below show what it moves).

**What the finance project is.** Finance is a future production site. The project created below is finance's pre-launch environment: corpus, golden set and settings are worked out there. At go-live a clean production project is built by the Phase 8 checklist and this one becomes finance-staging.

**Off limits throughout:** production (`ppvywaxrycaxrtrrditl`, myrag.laoxiang.app), the medical project (`fsgaeysipkukqoocgzbx`, `rag-med`) and the legal project (`rag-leg`). No step here reads or writes any of them.

**How to read this file.** Every step is a link, a named field and a value to paste, or a word to type in a session. A step that needs a computer says so, with the reason and the alternative. "Session" means the Claude session that runs the plan, or a continuation session the orchestrator starts for it. Part 3 holds two lists that the check helper reads (rule V-7 of `11-GATES.md`); do not rename their headings.

## Part 1. Before anything

| # | What to do | Fits an iPhone | Cost | Recommendation |
|---|------------|----------------|------|----------------|
| O-1 | **Answered on 2026-12-04** (11-CONTEXT A-17): you answered decisions 1 to 15 in one reply to the orchestrator. Nothing is asked again; plan 11-01 writes the answers into its record from that relay. Two things stay open, and neither is ever written to a file: the reviewer's name (decision 6: no longer needed for golden v1 since Amendment 2) and the SEC contact as a value of the running session (decision 5, step O-5) | yes | none | Nothing to do now. A changed answer is a new message to the orchestrator; the last answer counts |
| O-2 | Let a session create the two projects: in a session that holds the Supabase and Vercel connectors, type `create finance projects`. It creates the Supabase project `myrag-finance` (organisation ChenGuang's Org, Pro; region West EU (Ireland), `eu-west-1`; compute Micro) and the Vercel project `rag-fin` (the team of `rag-med` and `rag-leg`), the second one **without** a link to the repository | yes | about $10 a month for the extra Micro compute, from the day of creation | Do it this way (decision 2 (a)). Legal's projects were made the same way |
| O-2 (b) | Or create the Supabase project yourself: https://supabase.com/dashboard → check the organisation selector shows **ChenGuang's Org** with the badge **Pro** → **New project** → Name `myrag-finance`; Database password: **Generate a password**, save it in your password manager, never paste it into a chat; Region `West EU (Ireland)`; Compute size **Micro** → **Create new project**. Then **Project Settings → General**, copy the **Reference ID** and send only that to the orchestrator (it is not a secret). The session still creates `rag-fin`: creating it in the Vercel dashboard would import the repository and build at once | yes | the same | Only if you prefer to click it yourself (decision 2 (b)) |

Nothing is executed before you approve the plans. No session pauses, renames or deletes a project.

## Part 2. Decisions to answer in one reply

Each has one recommendation. What each answer leads to is registered in `11-GATES.md`, section "Owner decisions". **All fifteen were answered on 2026-12-04**; the answers stand under the table.

| # | Question | Options | Recommendation | Needed by |
|---|----------|---------|----------------|-----------|
| 1 | Approve plans 11-01 to 11-08 as written | `approve` / `change` / `reject` | `approve` | 11-01 |
| 2 | Who creates the two projects | (a) a session, when you type `create finance projects` in it / (b) you create `myrag-finance` in the dashboard; the session creates `rag-fin` | (a) | 11-01 |
| 3 | Primary language of the site | `en` / `it` / `zh` | `en`: it is the pivot of the translation legs and the largest share of the corpus and of the public benchmarks | 11-04 |
| 4 | Spend caps, one answer per cap | `exp1` $3 (first experiment) / `baseline-ingest` $3 / `golden-draft` $30 / `exp2` $5 / `exp3` $5; each `approved` or `not approved`. Since 2026-12-05 a sixth cap: `golden-machine-review` $35 (the machine review of the golden set, step OS-06-2) | approve all five: $46 in all. Legal's first waves had $32; the difference is the three-language golden set. The sixth cap was your own choice on 2026-12-05 (option A): $81 in all | 11-03, 11-05, 11-06, 11-07 |
| 5 | The contact SEC EDGAR requires in the User-Agent of every request | (a) you give one line, a name and an email address / (b) no contact: EDGAR is not fetched and the corpus has no English company annual reports (with decision 10 (c) as well it has no company reports at all) | (a). The contact is personal data: it is never written to a file, a record or a commit. You or the orchestrator give it to the session that runs plan 11-02 as the environment variable `SEC_EDGAR_USER_AGENT`; the session sends it only to `sec.gov` and records `sec contact: supplied` | 11-02 |
| 6 | **Not used for golden v1 since Amendment 2 (the machine review replaces the reviewer).** The reviewer of the golden set, a person with financial training, and the languages that person reads | (a) Italian and English / (b) Chinese and English / (c) Chinese and Italian / (d) all three | (a), because the admitted corpus is mostly Italian and English. The name goes to the orchestrator only and is written to no file: the record says `reviewer named: yes`. Until you name someone, plan 11-06 drafts and machine-checks, and only its review task waits (`waiting for the owner: reviewer name`) | 11-06 |
| 7 | **Not used for golden v1 since Amendment 2 (no item has a human reader).** Items with a side in the language the reviewer does not read | (a) you name a second reader for them / (b) they are recorded as machine-checked only | (b) for golden v1: it selects and never gives the verdict. Every table that reads those items says so. The real set of a later wave needs a reader for each language | 11-06 |
| 8 | **Not used for golden v1 since Amendment 2 (the machine reads every item).** How many items the reviewer marks | a number, at least 150 | 300 (about ten hours). With decision 7 (b) all of them are items the reviewer can read | 11-06 |
| 9 | Chinese is short: no route to Chinese company annual reports is admitted today (HKEX forbids text mining, the Shanghai exchange allows non-commercial use only, cninfo states no reuse terms). Admitted Chinese text is the Ministry of Finance accounting department and, for evaluation only, the CSRC: about 1.8 M tokens | (a) start with the admitted Chinese sources; if Chinese then has too few document groups it is recorded as thin without asking you again / (b) wait for a written permission or a data licence before the corpus is built (plan 11-02 then waits until you answer (a) or (c)) / (c) as (a), and a plan also reads the terms on the investor-relations pages of a short list of Chinese issuers and of the Shenzhen exchange, and admits each issuer's own reports only when its own page allows it | (c) | 11-02, 11-08 |
| 10 | ESEF filings of Italian issuers: the repository `filings.xbrl.org` says its data may be used without restriction, but it does not speak for the issuers | (a) use them for evaluation now; decide serving later with the configuration record / (b) you read the statement as covering serving and training too (plan 11-02 writes your reading into the register row) / (c) leave them out: the Italian part then rests on the EU bodies and EUR-Lex | (a) | 11-02 |
| 11 | May evaluation runs send public filings and drafted questions to each vendor? One answer per row | E-01 OpenRouter / E-02 OpenAI / E-03 DeepInfra / E-04 Voyage AI / E-05 Cohere / E-06 Anthropic; each `yes` or `no` | `yes` for all six: the text is public filings and machine-drafted questions, no customer text. An arm on a row you answer `no` is recorded as not run | 11-03, 11-05, 11-06, 11-07 |
| 12 | Doc type of the baseline ingest | (a) every document is ingested as `financial_report` (the table-aware chunker) / (b) no forced type: documents resolve to `general` | (a), as Legal forced its type | 11-05 |
| 13 | Size of golden set v1 | (a) about 950 items as registered: 90 fact, 180 table-value, 90 computed-value, 432 cross-lingual (72 per pair), 160 no-answer / (b) other counts | (a) | 11-06 |
| 14 | Who makes admin writes on the site | (a) the session, with a separate operator account, after your `go` for each write run / (b) you make them yourself | (a), as on Legal. (b) is not planned in these waves | 11-04 |
| 15 | Document groups of central banks, supervisors, ministries and the EU legislator, for the split | (a) one group per report series or per document (with its language versions) / (b) one group per body | (a). With (b) Chinese has two groups and cannot fill three splits | 11-02 |

Decision 16 is asked only when a plan stops on a check no rule covers: (a) repair and run the task again, or (b) end the phase. No session answers it for you.

**Your answers of 2026-12-04, about 15:00Z (said in the orchestrator session, relayed by the orchestrator; 11-CONTEXT A-17).** Your words: `1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a`.

| # | Answered | Value |
|---|----------|-------|
| 1 | yes | `approve` |
| 2 | yes | (a): a session creates both projects at your word `create finance projects` |
| 3 | yes | `en` |
| 4 | yes | `approved` for each of `exp1`, `baseline-ingest`, `golden-draft`, `exp2`, `exp3`. On 2026-12-05T21:46Z, typed in the session of plan 11-06: `approved` for the sixth cap `golden-machine-review`, $35.00 (your option A) |
| 5 | yes | (a). The contact itself is in no file: it is supplied to the session of plan 11-02 as `SEC_EDGAR_USER_AGENT` (step O-5) |
| 6 | yes; not used for golden v1 since 2026-12-05 | (a), Italian and English. On 2026-12-05 you were recorded as the reviewer, then wrote that you cannot review the pack and cannot find a reviewer, and chose the machine review. The answer is kept for a later version of the set that is read by people |
| 7 | yes; not used for golden v1 since 2026-12-05 | (b): items with a side the reviewer does not read stay machine-checked only. Since Amendment 2 every item of v1 is machine-checked only |
| 8 | yes; not used for golden v1 since 2026-12-05 | `300` |
| 9 | yes | (c): the admitted Chinese sources, and the issuer pages are read by rule G5-8 |
| 10 | yes | (a): ESEF filings for evaluation only |
| 11 | yes | `yes` for each of the rows E-01 to E-06 |
| 12 | yes | (a): every document is ingested as `financial_report` |
| 13 | yes | (a): the registered counts |
| 14 | yes | (a): the session makes the admin writes after your `go` for each write run |
| 15 | yes | (a): one group per report series or document family |

To change an answer, tell the orchestrator; the new answer is recorded with its own time and the last one counts. The one-line form, for reference: `1 approve; 2 a; 3 en; 4 approved for all five; 5 a; 6 a; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a` (no contact and no name in it: they are never written down).

## Part 3. Steps per plan

Two kinds of paid or live step (rule V-7). An **automatic** step has an estimate under $3.00 and a cost the session can count itself: the session runs it and there is nothing for you to do. An **owner-started** step is started by a word you type in the session; the session records the word and the time, runs its checks, and only then runs the step.

**List 1. Automatic steps (estimate under $3.00, cost counted by the session; nothing for you to do unless it asks):**
- OS-03-1: at most $0.85 (a provider check and up to 1,020 drafted questions, on the direct Anthropic API with `claude-haiku-5-5`, your Anthropic credit); counted from each response's own usage
- OS-03-2: at most $0.80 (about 2.1 M tokens for each embedding model); counted from each response's own usage
- OS-03-3: at most $0.46 per reranker; counted from each response's own usage
- OS-05-1: an upper bound of $1.90 to $2.50 at the largest allowed corpus (1.35 times the bytes of the files to ingest, at the embedding price; the bill is expected near $0.50); counted afterwards as an upper bound from the bytes of the stored chunks, by a registered read query
- OS-05-2: at most $0.12 (ten retrieval requests and three answered questions, one per language, on the local stack; not on Anthropic, see the exceptions below); counted from the bytes of the questions and from each answer's own usage

**List 2. Owner-started steps (you start them: an estimate of $3.00 or more, a deployment, or your own account):**
- OS-04-1: no metered spend; the first deployment of `rag-fin`; word `release finance`
- OS-04-2: under $0.01; you ask four questions signed in on the public address and reply `smoke done` (not on Anthropic, see the exceptions below)
- OS-06-1: at most $29.25 as an upper bound, expected about $16, cap $30 (about 1,150 drafted items, a spot check, one redraft; on the direct Anthropic API in Message Batches at half price, `claude-sonnet-5-5` and `claude-opus-5-5`, your Anthropic credit); word `start golden draft`
- OS-06-2: about $31 as an upper bound, expected about $12, cap $35 (a machine read of all 897 drafted items by `claude-fable-5-2`, on the direct Anthropic API in a Message Batch at half price, your Anthropic credit; it replaces the human review); word `start golden machine review`
- OS-07-1: up to $10 (caps $5 and $5); word `start exp2 exp3`

**Anthropic API first (your rule of 2026-12-04; rule V-16, 11-CONTEXT A-18).** Every step in which a model writes text runs on the direct Anthropic API with the key in the environment variable `MYRAG_EVAL_ANTHROPIC_KEY`, never through OpenRouter. Embeddings and rerankers stay with their vendors: Anthropic offers neither.

| Step | What the model does | Route | Model, and why | Estimate |
|------|---------------------|-------|----------------|----------|
| OS-03-1 (plan 11-03) | writes up to 1,020 test questions for the first experiment | direct Anthropic API, plain requests | `claude-haiku-5-5`: the smallest current model; a wrong question is dropped by the quote and language checks | at most $0.85 |
| OS-06-1 (plan 11-06) | drafts the golden set, redrafts once | direct Anthropic API, Message Batches (half price) | `claude-sonnet-5-5`: the items are the measuring instrument, with tables, computed values and near-miss refusals in three languages | at most $23.78 of the $29.25 |
| OS-06-1 (plan 11-06) | reads a sample of the drafted items against their sources | direct Anthropic API, Message Batches | `claude-opus-5-5`: a stronger reader than the drafter, at most 185 reads | at most $5.44 of the $29.25 |
| OS-06-2 (plan 11-06) | reads every drafted item against its source and judges it `ok` or `error`; this is the only review golden v1 gets | direct Anthropic API, Message Batches (half price) | `claude-fable-5-2`: your choice of 2026-12-05, the most capable current model | about $31 as an upper bound, expected about $12, under its own cap of $35 |

Two steps are **not** on Anthropic, because they run through the application itself and moving them would mean changing product code or turning on a product switch that the baseline does not set. They stay as planned and are recorded as exceptions:

| Step | What runs | Why it is not on Anthropic | Cost |
|------|-----------|----------------------------|------|
| OS-04-2 (plan 11-04) | your four smoke questions on the deployed site | the deployed site runs the product's own model path; on the empty knowledge base the strict refusal is produced before generation, so no model writes an answer | under $0.01 |
| OS-05-2 (plan 11-05) | three answered questions on the local stack | the eval route of the product builds its answer model with the OpenRouter provider; the direct Claude path is the Phase 5 switch `RAG_CLAUDE_CITATIONS`, which the baseline does not set | part of the $0.12 |

If the Anthropic route cannot be used (the key is not in the session's environment, another Anthropic key variable is set beside it, the base address is not Anthropic's, or the host does not answer), the session waits for you with `waiting for the owner: OS-03-1 (Anthropic route: <reason>)` or the same for OS-06-1 or OS-06-2. It never falls back to OpenRouter. OS-03-1 and OS-06-1 fit their caps as approved; OS-06-2 has its own cap of $35.00, which you set on 2026-12-05. No cap that existed before was raised.

The steps in order:

| # | Plan | What to do | Fits an iPhone | Cost | Recommendation |
|---|------|------------|----------------|------|----------------|
| O-3 | 11-01 | Only if the session reports `token too wide` or `token does not list the finance project`: https://supabase.com/dashboard/account/tokens → **Generate new token**, name `myrag-eval-finance`, access to the organisation ChenGuang's Org → copy. Claude cloud environment settings → **Network secrets** → host `api.supabase.com` → replace the value. Reply `token updated`. Never paste the token into a chat | yes, two web forms | none | Skip when the session says the access check passed |
| O-4 | 11-01 | Paste one key: Supabase dashboard → `myrag-finance` → **Project Settings → API keys** → copy the `service_role` secret. Vercel → `rag-fin` → **Settings → Environment Variables** → Key `SUPABASE_SERVICE_ROLE_KEY`, Value: paste, Environments: **Production** and **Preview** (not Development), tick **Sensitive** → **Save**. Reply `key set`. Only if the session says it cannot read a setting from Vercel: **Settings → Git**, and reply with what **Ignored Build Step** shows and whether a repository is connected. You are never asked about preview deployments: no dashboard page is known to show that setting, and the session reads it from its own saved answers | yes | none | The two public Supabase values and the three fixed values (`SITE_RELEASE_BRANCH=finance-site-release` among them) are set by the session; with your key the project carries exactly six variables |
| O-5 | 11-02 | Decision 5 (a): the SEC contact reaches the session that runs plan 11-02 as the environment variable `SEC_EDGAR_USER_AGENT` (one line, a name and an email address). You set it in that session's environment, or the orchestrator does when it starts the session. It is personal data: it is not pasted into a chat that is kept, a file or a commit; the session reads it from the environment only, sends it only to `sec.gov`, and records `sec contact: supplied`. If it is missing the session waits with `waiting for the owner: SEC contact (SEC_EDGAR_USER_AGENT not set)` | yes | none | A role address you already use for the product is enough |
| O-6 | 11-04 | A new provider key: https://openrouter.ai/settings/keys → **Create Key**, Name `rag-fin`, a credit limit of your choice → copy. Vercel → `rag-fin` → **Settings → Environment Variables**: add `OPENROUTER_API_KEY` and, with the same value, `OPENAI_API_KEY`; each on **Production** and **Preview**, **Sensitive**. Reply `keys set` | yes | the key's own usage; the smoke costs under $0.01 | A limit of $20. Keys on `rag-med` cannot be copied: they are stored as Sensitive |
| O-7 | 11-04 | Wait until the session says `ready for the release`. Then, in one sitting: Vercel → `rag-fin` → **Settings → Git** → **Connect Git Repository** → GitHub → `EthanChenGuang/myRAG`. Then **Settings → Environments → Production → Branch Tracking** → `finance-site-release` → **Save**. At once type `release finance` in the session (step OS-04-1). The session then pushes the release commit; the build takes about six minutes. If the session says it cannot read the link from Vercel, reply `linked EthanChenGuang/myRAG, branch finance-site-release`. If the build fails, the plan stops and asks decision 16; after your answer (a) and the repair you type `release finance` again and the session starts the build of the same commit once more (if it writes `waiting for the owner: redeploy`: Vercel → `rag-fin` → **Deployments** → the failed deployment → its menu → **Redeploy**, reply `redeployed`). Never delete a deployment | yes | none | Do the three things without a pause: the first build of a new project is a production build from whatever branch is pushed first. The orchestrator holds every other push while you do it. This step also waits for Legal's first deployment (Part 5) |
| O-8 | 11-04 | The public address: Vercel → `rag-fin` → **Settings → Domains** → `rag-fin.laoxiang.app` → **Add**. Create the DNS record Vercel shows at the DNS provider of `laoxiang.app`, as for `rag-leg`. Wait for **Valid Configuration**. Reply `address attached` | yes, if the DNS provider has a web page | none | |
| O-9 | 11-04 | The session shows the two Auth values it will set. Reply `go W-04-1`. If the session has to repeat this write run, it shows the new id `W-04-<n>` (from `W-04-3` on); reply `go W-04-<n>`. If it reports that the token lacks the permission: Supabase → `myrag-finance` → **Authentication → URL Configuration** → Site URL `https://rag-fin.laoxiang.app`; Redirect URLs: add `https://rag-fin.laoxiang.app/**` and the `.vercel.app` address the session names with `/**`. Reply `auth urls set` | yes | none | When the token cannot read the Auth configuration either, your reply `auth urls set` is recorded as `owner confirmed auth URLs` and stands in for the read; your sign-up (step O-10) then proves the Site URL, because the confirmation mail links to it |
| O-10 | 11-04 | Open https://rag-fin.laoxiang.app and sign up with email and password. Reply `signed up` and the first three characters of the address | yes | none | Email and password only; no OAuth provider is set up |
| O-11 | 11-04 | The session shows what it will create: one operator account (not yours), admin rows for it and for your account, three organisations and their membership rows. Reply `go W-04-2`. If the session has to repeat this write run, it shows the new id `W-04-<n>` (from `W-04-3` on); reply `go W-04-<n>` | yes | none | |
| O-12 | 11-04 | Step OS-04-2. When the session says `ready for the smoke`: signed in on the site, ask four questions, one about company finance in Chinese, one in English, one in Italian, and one about something else. Reply `smoke done` with what the site answered to each, one line each, and whether the admin pages open | yes | under $0.01 | The expected answer to all four is the strict "information not available" refusal, in the language of the question: in Chinese to the Chinese question, in Italian to the Italian one, and the English text to the English question and to the one about something else, which you ask in English. The knowledge base is still empty, and the shipped refusal follows the question's language. This cell said "English for every language" until gate amendment 1 of `11-GATES.md` (2026-12-04, your decision 16 (a)) |
| O-13 | 11-06 | Step OS-06-1. The session shows the estimate, the cap and the route (direct Anthropic API, Message Batches). Type `start golden draft`. A batch can take up to a day; the session or a continuation session collects it without a new word | yes | at most $29.25, expected about $16, never above $30; on your Anthropic credit | |
| O-14 | 11-06 | Step OS-06-2, the machine review. It replaces the human review of the golden set, by your decision of 2026-12-05: you could not review the pack and found no reviewer. The review pack is not used and nobody has to read it. When the session says it is ready, it shows you the estimate, the cap ($35.00, a cap of its own: nothing more is spent from the $30.00 of the draft), the route (the direct Anthropic API, `claude-fable-5-2`, one Message Batch) and the three points on the right. Type `start golden machine review` in that session, or in the continuation session the orchestrator names. A batch can take up to a day; the session or a continuation session collects it without a new word, and then freezes the set | yes | about $31 as an upper bound, expected about $12, never above $35; on your Anthropic credit | Three things to know before you type the word. (1) Every item the model judges wrong is dropped, and so is an item it could not judge; nothing is rewritten and nothing is added. In the spot check the table questions failed most often (2 of 10 `tv`, 6 of 10 `xt`), so some cells may fall below 30 items; plan 11-07 does not read such a cell. (2) No person will have read the set. Every later table says `no human review`, and the set selects on DEV only; it never gives the final verdict. (3) Which account the key bills, your included API credit or your paid balance, only you can see: Claude Console, **API Keys** (the key's account) and **Billing** (the credit). No session sees it, and no part of the key is ever recorded |
| O-15 | 11-07 | Step OS-07-1. The session shows the estimate and the caps. Type `start exp2 exp3` | yes | up to $10 | |
| O-16 | 11-07 | Read the failure report the session shows (counts only, one page) and say which later waves to plan | yes | none | |

Waits that can come up in the automatic and paid steps. (0) `waiting for the owner: OS-03-1 (Anthropic route: <reason>)` or the same for OS-06-1 or OS-06-2, and `waiting for the owner: SEC contact (SEC_EDGAR_USER_AGENT not set)`: a value the executing session needs in its environment is missing (`MYRAG_EVAL_ANTHROPIC_KEY`, `SEC_EDGAR_USER_AGENT`), or another Anthropic key variable stands beside the first. Set it in that session's environment, or tell the orchestrator to; nothing is sent on another route meanwhile. (1) `waiting for the owner: OS-03-1 (host <host> not reached through the proxy, HTTP <status>)`, or the same for OS-07-1: a vendor's host has no credential in the session's network settings. Either add it (Claude cloud environment settings → **Network secrets** → the host named in the message → paste that vendor's key) and reply `host added`, or reply `skip <host>`: the arms on that host are then recorded as not run. Fits an iPhone; no cost beyond the vendor's own usage. The reference embedding's host cannot be skipped. (2) After the machine review (step O-14) the session may show `G3-5 rejection: high (<types>)`: the model judged more than one in ten of the drafted items of those question types wrong. Nothing is asked of you: those items are dropped, nothing is rewritten, and the later tables say which types carry that warning. (3) `waiting for the owner: OS-06-2 (estimate above the cap golden-machine-review)`: from the actual requests the session computed more than $35.00 for the read. Nothing is sent, and no session makes the read smaller. Tell the orchestrator whether you raise the cap or want another plan.

When something stops. A plan that needs you records `waiting for the owner: <what>` and waits. A plan that fails a check no rule covers records `plan 11-NN stopped: <rule or check>` and waits for decision 16. An arm that cannot run is recorded as not run and the phase goes on without it. Three causes end the phase with one line `finance scorecard: not built (<reason>)`: the plans are not approved; a cap that carries the corpus, the golden set or the baseline is not approved (`baseline-ingest`, `golden-draft`, `exp2`); the vendor rows that carry a plan are answered `no`. After such a line nothing paid starts until you name the plans that may still run.

## Part 4. Keys per plan

No plan asks for all keys up front. Values never appear in a chat, a file or a commit. The set is exact: plan 11-01 leaves six variables on `rag-fin`, plan 11-04 adds fifteen (one of them optional), and the check fails on any other name.

| Plan | Variable or key | Who sets it | Where it is created | Name to give it |
|------|-----------------|-------------|---------------------|-----------------|
| 11-01 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public values) | the session | read from the Supabase project | — |
| 11-01 | `SUPABASE_SERVICE_ROLE_KEY` (Sensitive; Production and Preview) | you (step O-4) | Supabase dashboard → `myrag-finance` → Project Settings → API keys | — |
| 11-01 | `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`, `NEXT_PUBLIC_AUTH_ENABLED=true`, `SITE_RELEASE_BRANCH=finance-site-release` (11-CONTEXT A-15: the branch this project may build from, read by the repository's build script) | the session | fixed values, set before any build | — |
| 11-01 | Supabase access token, only if the access check fails | you (step O-3) | https://supabase.com/dashboard/account/tokens | `myrag-eval-finance` |
| 11-08, 11-02, 11-03 | none on `rag-fin` | — | sessions reach the embedding and rerank vendors through the proxy | — |
| 11-02 | `SEC_EDGAR_USER_AGENT`: your SEC contact line (decision 5 (a)); personal data | you or the orchestrator, at run time (step O-5) | an environment value of the session that runs plan 11-02. **Not a Vercel variable**, not a file, not a commit; the record holds `sec contact: supplied` only | — |
| 11-03, 11-06 | `MYRAG_EVAL_ANTHROPIC_KEY`: your Anthropic API key (rule V-16; steps OS-03-1, OS-06-1 and OS-06-2) | you or the orchestrator, at run time | an environment value of the executing session. **Not a Vercel variable**: `rag-fin` never gets it. No other Anthropic key variable (`ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `FT_ANTHROPIC_API_KEY`) may be set beside it, and `ANTHROPIC_BASE_URL`, if set, must be `https://api.anthropic.com`; the session checks this by presence and never prints a value. For step OS-06-2 the session runs its commands with those other variables removed from the command's own environment (`env -u ...`, rule V-16), so a variable the session itself needs does not block the step | the key you already use for the eval tools. Whether it draws on your included API credit you check yourself in the Claude Console (step O-14) |
| 11-04 | `OPENROUTER_API_KEY`, `OPENAI_API_KEY` (the same new key; Sensitive; Production and Preview) | you (step O-6) | https://openrouter.ai/settings/keys | `rag-fin` |
| 11-04 | `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE`, `NEXT_PUBLIC_SITE_URL`, `RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`, `RAG_PIPELINE`, `RAG_INGEST_PIPELINE`, `RAG_INGEST_ASYNC`, `RAG_PARSER_ALLOW_CLOUD`, `RAG_BEHAVIOR_MODE`, `RAG_SEMANTIC_CACHE`, `RAG_OPENAI_EMBEDDINGS_VIA`, `OPENAI_BASE_URL`, `OPENAI_EMBEDDING_MODEL` | the session | fixed values of `configs/site-variables.json`; the primary language is your decision 3 | — |
| 11-05, 11-06, 11-07 | none on `rag-fin` | — | the local stack of 11-05 reads the project's key into its own process and never writes it; plan 11-06 needs `MYRAG_EVAL_ANTHROPIC_KEY` in its session (row above) | — |

Not set on `rag-fin` in these waves: `ANTHROPIC_API_KEY` and `RAG_CLAUDE_CITATIONS` (the product's direct Claude path is a Phase 5 switch and would change the baseline; rule V-16 turns no product switch on), `VOYAGE_API_KEY`, `DEEPINFRA_API_KEY`, `COHERE_API_KEY` (first needed by a site arm of a later wave), any sidecar variable, any translation switch, `RAG_EMBEDDING_PROFILES`, `RAG_REGISTRY_TEXTS`, any prompt variable, any eval route variable.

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
| `exp1` | $3.00 | 11-03 | question drafting (at most $0.85, Anthropic), embedding arms (at most $0.80), rerank leg (at most $0.92) of the first experiment: at most $2.57 | automatic |
| `baseline-ingest` | $3.00 | 11-05 | embedding of the baseline ingest and the isolation probes | automatic |
| `golden-draft` | $30.00 | 11-06 | drafting, spot check, one redraft of golden set v1, all on Anthropic in Message Batches: at most $29.25, expected about $16 | you start it |
| `golden-machine-review` | $35.00 | 11-06 | the machine read of every drafted item (step OS-06-2), on Anthropic in a Message Batch: about $31 as an upper bound, expected about $12. Added by you on 2026-12-05 | you start it |
| `exp2` | $5.00 | 11-07 | embedding candidates on the DEV index | you start it |
| `exp3` | $5.00 | 11-07 | rerankers | you start it (the same word as `exp2`) |
| **Total** | **$81.00** | | $46.00 until 2026-12-05, when you added $35.00 for the machine review. For the first five caps the expected bill was about $25 and the registered upper bounds add up to about $44.50; the golden draft closed at $4.50. The machine review is expected at about $12 | |

Outside the caps: about $10 a month for the Supabase project; the deployment and the smoke (under $0.01); free public downloads.

Which account pays (rule V-16). No cap changed with the rule. Amendment 2 added one cap at your decision; no cap that existed before was raised.

| Account | Steps | Upper bound |
|---------|-------|-------------|
| Your Anthropic API credit (`MYRAG_EVAL_ANTHROPIC_KEY`) | OS-03-1 (questions, `claude-haiku-5-5`); OS-06-1 (draft and redraft on `claude-sonnet-5-5`, spot check on `claude-opus-5-5`, Message Batches); OS-06-2 (the machine read on `claude-fable-5-2`, Message Batches) | $0.85 + $29.25 + $35.00 (the cap of OS-06-2) = $65.10 |
| OpenRouter, DeepInfra, Voyage AI, Cohere (through the session proxy) | embeddings and rerankers of OS-03-2, OS-03-3, OS-05-1, OS-07-1; the three answered questions of OS-05-2 (exception) | the rest of the caps |
| The site's own OpenRouter key on `rag-fin` | the smoke OS-04-2 (exception) | under $0.01 |

Prices. `config/rag/price-table.json` lists no Claude model, so each plan reads the Anthropic prices on Anthropic's pricing page on the day and writes them into its price file before the first paid call. The estimates above use these upper bounds per million tokens: `claude-haiku-5-5` $0.10 input and $0.50 output; `claude-sonnet-5-5` $2.00 and $10.00; `claude-opus-5-5` $4.00 and $20.00; `claude-fable-5-2` $8.00 and $40.00 (read on the pricing page on 2026-12-05); a Message Batch half of that. If the page shows a higher price, no cap is raised by a session: the script leaves out what does not fit (an arm is recorded as not run; a redraft keeps the first draft), and only if the golden draft and its first spot check alone no longer fit $30 does the session come back to you (`waiting for the owner: OS-06-1 (estimate above the cap golden-draft)`).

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
