# Phase 8.1 medical site tuning: owner decision sheet (plan 08.1-01)

Phase 08.1-medical-site-tuning. Sheet built on 2026-11-30. This file holds decisions, counts and dates only: no corpus text, no question, no answer, no name of a person, no secret.

Nothing has been downloaded, called or spent by this plan. A decision left open stops only the steps that need it (G01-3); the steps read `not run (owner decision)`.

## Answered before this plan

These lines are recorded decisions. They are not asked again.

X3: two references in every scorecard; the verdict is against the configuration of general production (2026-11-28)

D-26: corpus licence: internal evaluation only; the written permission of the agency or a legal opinion is a go-live precondition (2026-11-28)

D-27: public benchmark: internal scoring only; never trained on, never used to select, never shipped, never committed (2026-11-28)

D-28: Voyage arms: egress-pending; none is the candidate until the opt-out is confirmed with its date (2026-11-28)

D-30: arm order: structure and attributes, then the dictionary, then refusal calibration, then embedder and fine-tune arms only with headroom shown in memory; confirmed on 2026-11-29 with the query-side arms of plan 08.1-09 before the structure arm (2026-11-28)

D-31: one code base, never forked (2026-11-28)

M4: redeploys: decided by D-32 (R0-11 as amended); a redeploy changes the site, so the owner starts every one by hand; no session is pre-authorised (2026-11-29)

D-33: no separate production project for medical; the present project stays the medical site and the go-live happens on it (2026-11-29)

D-34: evaluation use of egress row E1: allowed; customer data and real-item evaluation of E1 stay open (2026-11-29)

D-35: training use of licence row C1: allowed for the fine-tune arm of plan 08.1-15; an owner decision beyond the licence text, given knowingly (2026-11-29)

D-36: rented host of the in-memory reranker check: no egress restriction; its inputs are public corpus text and golden items only; no customer-uploaded document on it (2026-11-29)

Register lines that come from these recorded decisions, written by task 3 of this plan into the registers' decisions logs and not asked: for row E1 the evaluation-use line of D-34; for row E10 the evaluation-use line and the customer-data line of D-36 (allowed and refused); for row C1 the training line of D-35 below the line of D-26; for row B1 the line of D-27. Also recorded (2026-11-30, D-38 and D-39): in plans 08.1-15 and 08.1-08 the owner starts every step, free reads included, after the session has taught it.

## Open decisions

First question, before the ids below: the approval of Brief 1. The phase's roadmap entry depends on "owner approval of Brief 1" (`briefs/DOMAIN-BRIEFS.md`), and that file still reads PROPOSED; no approval record was found in the repository. Options: approve Brief 1 as the basis of Phase 8.1 / approve with changes / not approved. Recommended: approve; the 20 plans of the phase are built from it and the owner's later decisions D-26 to D-39 already act on it. Blocks: nothing in this plan; it confirms the basis of every later plan. Cost estimate: $0.00.

M2 open: the medical reviewer and the workload. Options: (a) a pharmacist or clinician who reads Italian, doing the work of step M-1 / (b) review of golden v1 only, no real set / (c) none. Recommended: (a); without the real set there is no scorecard, and DOM-01 then blocks go-live. Blocks: 08.1-05. Cost estimate: no API spend; about four to five working days of the reviewer (about 198 checks, 240 written questions, 240 labels, a 30-question sample), REVIEW cap $2.00 for the tooling.

M5 open: customer uploads on the medical site at launch. Options: (a) the operator's public corpus only at launch / (b) customers may upload from day one. Recommended: (a). Blocks: go-live. Cost estimate: $0.00.

M6 open: a notice on the medical site that it gives no medical advice. Options: add it through the deployment's system prompt, placeholder kept / no notice. Recommended: add; it is deployment configuration, not code; if the prompt arm fails its registered rule, a notice outside the prompt needs a small generic capability (Phase 9 request 17). Blocks: 08.1-14. Cost estimate: $0.00 to decide; its test runs inside the ANSWERS cap.

M8 open: voice on the medical site. Options: not offered at launch / offered. Recommended: not offered at launch; the scorecard then reads text chat only. Blocks: go-live. Cost estimate: $0.00.

X1 open: where a site's calibrated refusal threshold lives (cross-domain). Options: (a) commit the medical cell to the shared file / (b) a small domain-neutral capability with cells per deployment, planned in Phase 9 / (c) a release branch per site. Recommended: (b); until it exists the calibrated threshold is measured (plan 08.1-13) and not applied. Blocks: applying a threshold (later wave). Cost estimate: $0.00 now; (b) is later Phase 9 work.

X2 open: the scorecard population (cross-domain). Options: (a) each domain's reviewer writes and labels a real set / (b) accept a provisional verdict on the drafted set. Recommended: (a), with the corrected counts of step M-1: the verdict is read on the part the tools label `dev` (at least 100 items, at least 25 must-refuse; aim 51 per category), and the rest is an unread reserve. Blocks: 08.1-05; Legal's later waves. Cost estimate: the reviewer's time of M2; no API spend.

N1 open: resources by licence row. The rows are the candidates of Brief 1 and what the research added, and a row counts only with its licence wording read on the authority's own page (D-13, D-14, G01-1). Rows asked, whose cell "Decision and status" reads pending: T1, T2, T3, T5, T12, T13, C2, C3, C6, M1, M2, M3, M4, M5, M10, M11, M12, M13, M14, M15. Rows C1 and B1 are decided (D-26, D-27, D-35). A row whose cell begins `not used:` is closed and not asked (T4, T6 to T11, T14, C4, C5, B2 to B7, M6 to M9, M16 to M18). Options: per row, yes / no / yes with the row's condition. Recommended: yes for the agency's open-data listing (T1) and its classification table inside the site only (T5, with its condition), the European templates for section headings (T13), the open models for in-memory checks and as fine-tune bases (M1 to M4; M13 to M15 in memory only), the Voyage rows for evaluation (M10, M11); not now for the rest (T2, T3, T12, C2, C3, C6, M5, M12). Blocks: 08.1-06, 08.1-08, 08.1-10, 08.1-12. Cost estimate: $0.00 to decide; the use of each row is paid inside the caps below.

N2 open: third parties, row by row. Evaluation use (questions and public document text in evaluation runs) is asked for E3 (OpenAI embeddings), E4 (OpenRouter), E5 (DeepInfra) and E6 (Anthropic); customer data (customer questions from the live site) is asked for E1, E3, E4, E5 and E6. Evaluation use of E1 is answered by D-34 and both decisions of row E10 by D-36, and neither is asked. Row E7 (the fine-tune training host) is asked in plan 08.1-15 with the host decision N3, not here. The third decision, real-item evaluation, is asked per party and role at the checkpoint of plan 08.1-18 and not here. Options: per row, evaluation use allowed / refused; customer data allowed / refused / pending. Recommended: evaluation use allowed for E3, for E4 with the account settings of step M-6 (refuse training providers, zero retention, no private logging), for E5, and for E6 for train-role document text only; customer data pending for every row now and decided at the checkpoint of plan 08.1-18 for the parties of the candidate, E1 pending until the opt-out (N5). Blocks: 08.1-07 and every scored run (E3 first; E4 for 08.1-14; E5 for 08.1-08; E6 for 08.1-15). Cost estimate: $0.00 to decide; step M-6 takes about 5 minutes.

N3 open: the fine-tuning host (D-29). Options: (a) a cloud GPU rented per run, inside a cap / (b) no fine-tune arm. Recommended: (a), but only if the in-memory check of plan 08.1-08 shows headroom; otherwise (b); the arm stops at an evaluation inside the training bundle, and the owner is asked again in plan 08.1-15 with the numbers, together with row E7. Blocks: 08.1-15. Cost estimate: inside the FT-TRAIN cap $15.00, plus FT-DATA $10.00 for the training data.

N5 open: the Voyage opt-out confirmed (step M-3). Options: confirmed with its date / not yet. Recommended: confirm before the checkpoint of plan 08.1-18; opting out needs a payment method on file and the organisation admin role. Blocks: a Voyage arm as candidate. Cost estimate: $0.00; about 10 minutes.

N6 open: the eval route on the medical deployment (step M-5). Options: allow / refuse. Recommended: allow; without it no arm can be scored through the application; it is scoped to two organisation ids and a secret, and production will read `RAG_EVAL_ENDPOINT_ENABLED=false`. Blocks: 08.1-04. Cost estimate: $0.00; about 10 minutes and one redeploy started by the owner.

N8 open: the sibling rule of G01-5 (a question about a product not in the corpus answered from another product of the same active ingredient). Options: (a) such a question must still be refused, and such an answer counts as a false answer / (b) such an answer counts as correct. Recommended: (a); it is what the scoring tools do, and on a medical site an answer about another product is a risk; a change must be registered before the reviewer writes. Blocks: 08.1-05. Cost estimate: $0.00.

N9 open: provenance of the real items. Options: accept that the reviewer's imported questions carry the tools' provenance `historical` / refuse. Recommended: accept; the records will say they are the reviewer's own questions, and no other route makes items count as real. Blocks: 08.1-05. Cost estimate: $0.00.

N10 open: the twelve values of reference (b), general production's configuration (G02-4). Options: confirm or correct each with its date; relayed: pipeline `v2`, lexical search on, the Voyage reranker, supported languages `en,zh,it`, primary language `en`, context tagging on, the injection check at `drop`; not relayed: the reranker tier, any reranker model per language, the ingest pipeline value, the generator model, whether a system prompt is set. Recommended: the owner desk reads them in the Vercel dashboard of the general site (no session reads production); a corrected value is written into the registered file by one amendment before any run. Blocks: 08.1-02. Cost estimate: $0.00; about 10 minutes.

## Confirmations asked

W12 asked: runs of the harness against the site and training runs are always put on the owner's sheet, whatever they cost, because what they write or cost cannot be shown in advance (R0-11 as amended). First affected: 08.1-04 (the probe of task 3), then every run from 08.1-07 on

W13 asked: after `no_gain`, rule G19-2 reads reference (b)'s values from the registered file with its language settings (`en,zh,it`, primary `en`), so D-12 holds for this case; or the owner says the Italian settings apply to a general configuration too. First affected: 08.1-19

W14 asked: the two clarifications of the selection rule G13-3: the control cuts V2C and L2C count among the sixteen arms that can be selected, and the number of components in the tie-break is the one the component list gives (0 for the base and control arms, 1 for each single arm, the number of stacked components for a combined arm). First affected: 08.1-13

## Caps

Proposed by G01-4, in US dollars; the owner approves each amount or a lower one. Total $91.00, through keys that already have limits.

READINESS cap proposed: $5.00

REVIEW cap proposed: $2.00

BENCH cap proposed: $3.00

TRACER cap proposed: $5.00

QUERY cap proposed: $3.00

MEMORY cap proposed: $6.00

STRUCT-DATA cap proposed: $2.00

STRUCT cap proposed: $8.00

TERMS cap proposed: $3.00

COMBINED cap proposed: $4.00

ANSWERS cap proposed: $15.00

FT-DATA cap proposed: $10.00

FT-TRAIN cap proposed: $15.00

SCORECARD cap proposed: $10.00

Notes on three labels. The MEMORY cap covers the in-memory checks of plan 08.1-08, including the time-billed rental of the host of row E10 (D-36); by D-39 the owner starts every step of that plan. FT-DATA (training data: export, generation, filter, embeddings, mining) and FT-TRAIN (the rented training host) are spent only if the in-memory check shows headroom and the owner chooses a host (N3); by D-38 the owner starts every step of plan 08.1-15. Approving a cap starts nothing.

## Owner starts

Rule R0-11 as amended (D-32). A session starts a step itself only when it is a free read (a read of Supabase, Vercel, the private bucket, the ledger or provider usage, a dry run that writes nothing, a download of a public file), or a paid step that leaves the medical site unchanged and whose estimate is certain and under USD 3.00 for its whole run; it writes an estimate line before such a step and an actual line after it. Every other step waits for the owner: a step of USD 3.00 or more, a step with an uncertain estimate, anything that changes the medical site (a redeploy, a deployment value, a migration, any write to the medical database or its buckets), every run of the harness against the site and every training run. For each of these the later plan hands the owner a run sheet with the step's estimate and its basis, the orchestrator assesses whether the step is necessary, and the owner starts it by hand. In plans 08.1-08 and 08.1-15 the owner starts every step, free reads included, after the session has taught it (D-39, D-38). This plan itself has no paid or live step.

decision sheet built

owner reply received: 2026-11-30

## Decisions

The owner's reply of 2026-11-30, relayed by the orchestrator: every open id as recommended, the approval of Brief 1 included, except the reviewer (M2, pending: the owner has no Italian-reading pharmacist yet) and the caps (not approved: the owner asks for lower caps and for the use of the Anthropic API credit that expires on 2026-12-03). Brief 1 is approved as the basis of Phase 8.1 (2026-11-30).

M2: pending; a reviewer is being sought (any Italian-reading health professional: a doctor, a nurse or a pharmacist) (2026-11-30)

M5: (a) the operator's public corpus only at launch; no customer uploads at launch (2026-11-30)

M6: add the no-medical-advice notice through the deployment's system prompt, placeholder kept (2026-11-30)

M8: voice not offered at launch; the scorecard reads text chat only (2026-11-30)

X1: (b) a small domain-neutral capability with threshold cells per deployment, planned in Phase 9; until then the calibrated threshold is measured and not applied (2026-11-30)

X2: (a) each domain's reviewer writes and labels a real set; the verdict is read on the part the tools label dev; until a reviewer exists, provisional results on the public benchmark and the machine-drafted items are allowed for tuning decisions and the fine-tune experiment, and no go-live is decided on them (2026-11-30)

N1: yes T1, T13, M1, M2, M3, M4; yes with condition T5, M10, M11, M13, M14, M15; no T2, T3, T12, C2, C3, C6, M5, M12; open none (2026-11-30)

N2: evaluation use allowed for E3, E4 (with the account settings of step M-6), E5 and E6 (train-role document text only); customer data pending for E1, E3, E4, E5 and E6, decided at the checkpoint of plan 08.1-18; E7 asked with N3 in plan 08.1-15 (2026-11-30)

N3: (a) a cloud GPU rented per run inside a cap, only if the in-memory check of plan 08.1-08 shows headroom, otherwise (b) no fine-tune arm; asked again in plan 08.1-15 with the numbers and with row E7 (2026-11-30)

N5: not yet (2026-11-30)

N6: allow; the eval route is set by step M-5 before plan 08.1-04 task 3 (2026-11-30)

N8: (a) a question about a product absent from the corpus stays a must-refuse question; an answer from a sibling product counts as a false answer; rule G01-5 confirmed (2026-11-30)

N9: accept; the reviewer's imported questions carry the provenance historical (2026-11-30)

N10: RAG_PIPELINE=v2; RAG_LEXICAL_SEARCH=true; RAG_RERANKER=voyage; RAG_SUPPORTED_LANGUAGES=en,zh,it; RAG_PRIMARY_LANGUAGE=en; RAG_CONTEXT_TAGGING=true; RAG_INJECTION_CHECK=drop; RAG_RERANK_TIER_CHAT=quality; RAG_RERANK_VOYAGE_MODEL_BY_LANG=unset; RAG_INGEST_PIPELINE=unified; generator model family=anthropic; system prompt set=yes (2026-11-30)

Owner word for N10 (2026-11-30, about 15:02Z, relayed by the orchestrator, which read general production's plain values for the owner desk; no medical session read it): the ten values confirmed as shown, and for the generator the code default. The tier variable is not set there, so the code default `quality` is in force. No model variable is set, so the default chat model of trunk ed1a6d7d is used (`anthropic/claude-sonnet-4.5`, family anthropic). The system prompt variable is set.

W12: confirmed (2026-11-30)

W13: confirmed (2026-11-30)

W14: confirmed (2026-11-30)

Owner decision of 2026-11-30 (about 14:46Z, relayed by the orchestrator), recorded with the lines M2 and X2 because the gates register no wording for it: the work proceeds now with provisional results, read on the public benchmark and the machine-drafted items and labelled provisional, until a reviewer exists; they serve tuning decisions and the fine-tune experiment, never a go-live. It changes no gate and no rule: no session writes, rewords, labels or approves a real item.

Pending and what they stop: M2 stops plan 08.1-05 and every step that needs real items (the real set, plan 08.1-16, the scorecard read of plan 08.1-18); N5 keeps every Voyage arm from being the candidate; N10 waits for the owner desk to confirm the twelve values the orchestrator reads from the general site's dashboard, and stops plan 08.1-02 task 3 and every run from plan 08.1-07 on; the caps stop the first paid call of every plan.

## Lower cap proposal (2026-11-30)

Asked by the owner on 2026-11-30: lower caps, and the use of the Anthropic API credit (egress row E6, the owner's own Console organisation) that expires on 2026-12-03. This is a proposal, not an approval: no cap is approved until the owner answers. A lower cap never weakens a gate: a run whose projection is above its cap stops before it starts and needs a new approval line (R0-5).

Basis of the estimates, from the research's model table (`08.1-RESEARCH-RESOURCES.md`, prices read on 2026-11-28, valid 7 days): query and document embeddings `text-embedding-3-small` $0.02 per million tokens (row E3); Voyage `rerank-3` $0.05 per million tokens (row E1); hosted open embedders and rerankers $0.01 to $0.05 per million (row E5). The corpus is about 11.16 million tokens in 30,789 chunks, about 362 tokens per chunk. A reranked run (REF-B or a V arm) reranks 50 candidates per item; with about 500 items (an assumption: golden v1 has 407 answerable items, and the selection population is counted by plan 08.1-02) that is about 9 million tokens, about $0.45 per run; an unreranked run (REF-A or an L arm) costs under $0.01. The tracer (plan 08.1-07) measures the real figure. No Anthropic model price has been read for this phase (open item 18 of the research reads `not_provided`), so no Anthropic cost is stated in dollars here.

Where the Anthropic credit can help. Anthropic has no embedding and no reranking service, so every embedding, rerank, hosted-model and host-rental cost stays where it is. Only language-model calls could move. The only ones the plans already send to Anthropic are the three calls of the fine-tune data tool (query generation, its filter judge and the mining audit, configured as `claude-sonnet-5-5`, FT-DATA). The answer generator must stay the site's own generator, so that the arms compare against reference (b). The answer judge is registered as a model of another family than the generator, through the router (row E4). Moving the judge to Anthropic needs an amendment of the gates before any run. And by decision N2 row E6 receives train-role document text only. None of the plans that would spend through Anthropic can run before 2026-12-03: FT-DATA waits for the headroom reading of plan 08.1-08 and for the owner's start of every step (D-38), and the answer and scorecard runs come after the tracer and the arms. So the expected spend through the expiring credit before it lapses is $0.00, and this proposal does not plan around it. If the fine-tune data steps did run by 2026-12-02 on that key, their cash cost would be $0.00.

Lower proposal for READINESS: from $5.00 to $2.00. Calls: the completion batch's embeddings (a full re-embed of the corpus would be about $0.22) and the probe (under $0.01); parsing is local. Not to Anthropic: embeddings. Cash after the change: about $0.25 expected, at most $2.00.

Lower proposal for REVIEW: from $2.00 to $0.50. Calls: none expected ($0.00 by the plan); the margin covers the trial's probe. Not to Anthropic: no model call. Cash after the change: $0.00 expected.

Lower proposal for BENCH: from $3.00 to $1.00. Calls: the embeddings of the added documents, only with the option `add`. Not to Anthropic: embeddings. Cash after the change: under $0.25 expected.

Lower proposal for TRACER: from $5.00 to $3.00. Calls: three REF-A runs (under $0.01 each), three REF-B runs and one V0 run (about $0.45 each), four probes. Not to Anthropic: embeddings and the Voyage reranker. Cash after the change: about $1.85 expected; this plan measures the real cost per run.

Lower proposal for QUERY: from $3.00 to $1.00. Calls: one reranked run (V1) and two unreranked runs (L0, L1), three probes. Not to Anthropic: embeddings and reranker. Cash after the change: about $0.50 expected.

Lower proposal for MEMORY: from $6.00 to $4.00. Calls: H1 hosted embeddings (about $1.67 by the table), H3 simulation (about $0.25), one hosted rerank list (about $0.45), and the rental of the E10 host, billed by time, whose price is not read. Not to Anthropic: embedders and rerankers only. Cash after the change: about $2.40 plus the rental, at most $4.00; the open rerankers can run on downloaded weights in the session's own environment instead of a rented host (route `local`).

Lower proposal for STRUCT-DATA: from $2.00 to $1.00. Calls: the embeddings of the test ingest and one probe. Not to Anthropic: embeddings. Cash after the change: under $0.20 expected.

Lower proposal for STRUCT: from $8.00 to $4.00. Calls: three rechunk builds (about $0.22 of embeddings each) and eight runs, about four of them reranked. Not to Anthropic: embeddings and reranker. Cash after the change: about $2.50 expected.

Lower proposal for TERMS: from $3.00 to $1.50. Calls: two runs, at most both reranked, two probes. Not to Anthropic: embeddings and reranker. Cash after the change: at most about $0.95.

Lower proposal for COMBINED: from $4.00 to $2.00. Calls: at most two runs and two probes. Not to Anthropic: embeddings and reranker. Cash after the change: at most about $0.95.

Lower proposal for ANSWERS: from $15.00 to $8.00. Calls: the answer generator of each answer run, on the site's own generator, and the judge through the router (row E4); the 20-item cost probe (near $0.20 by assumption A4) gives the projection before any answer run. Not to Anthropic: the generator must be the site's own for the comparison; the judge only after an amendment, and this plan cannot run before the credit lapses. Cash after the change: unknown until the cost probe; at most $8.00.

Lower proposal for FT-DATA: stays $10.00. Calls: query generation, filter judge and mining audit on Anthropic (`claude-sonnet-5-5`, row E6, already configured), query embeddings on row E3 (a few cents), the ingest of the training organisation (under $1.00 by the research). Generation reads about 7 million tokens of train-role chunk text; at any input price above about $1.40 per million tokens it would pass $10.00 by itself, so the tool's budget stop (`--budget-usd`) decides how much is generated. The price is not read, so the cost is not stated. Cash after the change: $0.00 only if it runs on the expiring credit by 2026-12-02, which the plan order makes unlikely; otherwise a key with credit is needed after 2026-12-03; at most $10.00.

Lower proposal for FT-TRAIN: from $15.00 to $10.00. Calls: the rented GPU host (row E7) for training and evaluation; no host is chosen and no price is read. Not to Anthropic: Anthropic offers no training of these models. Cash after the change: at most $10.00, spent only after headroom and the owner's host decision.

Lower proposal for SCORECARD: from $10.00 to $6.00. Calls: six reads of the runner (generator plus reranker) and the judge on the real items, three times. Not to Anthropic: as for ANSWERS; it also needs the real items (M2). Cash after the change: unknown until the cost probe of plan 08.1-14; at most $6.00.

Totals: the caps proposed by G01-4 add up to $91.00; this lower proposal adds up to $54.00. The cash expected for the work that is estimable today (all labels except the time-billed rentals, the answer and judge runs, and the fine-tune data) is about $10.

lower cap proposal written

## Caps approved

The owner approved the lower proposal on 2026-11-30 (about 14:49Z, relayed by the orchestrator): $54.00 in all, each amount at or below the amount G01-4 proposes.

READINESS cap approved: $2.00 (2026-11-30)

REVIEW cap approved: $0.50 (2026-11-30)

BENCH cap approved: $1.00 (2026-11-30)

TRACER cap approved: $3.00 (2026-11-30)

TRACER cap approved: $6.00 (2026-12-06)

QUERY cap approved: $1.00 (2026-11-30)

REBASE cap approved: $3.00 (2026-12-14)

BM25ISO cap approved: $1.00 (2026-12-14)

BM25LAT cap approved: $1.00 (2026-12-14)

MEMORY cap approved: $4.00 (2026-11-30)

STRUCT-DATA cap approved: $1.00 (2026-11-30)

STRUCT cap approved: $4.00 (2026-11-30)

STRUCT cap approved: $7.50 (2026-12-20)

- The STRUCT cap was raised by the owner on 2026-12-20 (words typed in the executor session of plan 08.1-11: "Raise the cap", confirming the relayed "同意，STRUCT 上限提到 $7.50"), after the three rechunk dry runs of task 1 part A ($2.66, $0.31, $0.33) and before any spend of part B, task 2 or task 3. It changes no threshold, arm, metric or stopping rule.

TERMS cap approved: $1.50 (2026-11-30)
TERMS cap approved: $3.00 (2026-12-21)

COMBINED cap approved: $2.00 (2026-11-30)

ANSWERS cap approved: $8.00 (2026-11-30)

FT-DATA cap approved: $10.00 (2026-11-30)

FT-TRAIN cap approved: $10.00 (2026-11-30)

SCORECARD cap approved: $6.00 (2026-11-30)

decisions recorded
