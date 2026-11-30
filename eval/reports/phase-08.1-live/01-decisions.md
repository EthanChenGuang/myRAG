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
