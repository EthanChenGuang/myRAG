# Plan check iteration 5 — common brief

PROPOSED phase 8.1 "Medical site tuning" (milestone v6.0 "Domain sites"), branch plan/v6-domain-tuning, head 29342cc, gates commit 149158dc.
PD = /home/user/myRAG/.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/
Read-only review. Change no file in the repository. No network, no paid calls, no eval runs. Scratch work only under
/tmp/claude-0/-home-user-myRAG/4ab9c794-a3f0-5ae5-8c87-7df50b150541/scratchpad/chk5-<your slice>/ (create it).

## What to read
- PD/08.1-GATES.md (rules R0-1..R0-12, G01..G20, S-0..S-6, K2, K3, 15 amendment paragraphs, record checks, line tables)
- PD/configs/check_record.sh (the read-only record checker the plan verifies call), PD/08.1-GUARD-SELFTEST.sh
- PD/08.1-CONTEXT.md (decisions D-00..D-36), 08.1-PLAN-INDEX.md, 08.1-VALIDATION.md, the two registers
- milestone docs ../../ROADMAP.md (8.1 section), ../../REQUIREMENTS.md
- iteration 4 findings: scratchpad/check4-findings.md (sections per slice). For each finding in your slice say fixed / not fixed, with evidence. Earlier reviewer scenarios: scratchpad/chk4-*/, stage-7 scenario outputs scratchpad/s7/.
- Existing plan-level test drivers (for reference, you may re-use fixtures): scratchpad/s5b/, scratchpad/s5c/

## Rules the plans must honour
- Documents-only planning; execution later. Every gate is pre-registered (D-37): a plan may not set, loosen or tighten a threshold, cap or meaning that GATES does not register.
- R0-11 as amended (D-32): a step runs automatically only if it is a free read ($0.00) or paid with a CERTAIN estimate < USD 3.00 and no change to the medical site; everything else (>= $3, uncertain, any site change, PROD, decisions, secrets, one-way steps, runner runs, training) needs an owner start checkpoint (checkpoint:human-action, gate="blocking-human"). No splitting of runs. Estimate and actual lines for every paid step.
- R0-12: no release-gate or nightly run before the 05.3 add-plans.
- No domain strings in product code (shared code base); plans change no product code.
- Owner decisions: AIFA written permission or legal opinion is a go-live precondition; PharmaQA.IT internal scoring only; Voyage arms egress-pending until the opt-out is confirmed (D-28: no V arm may be the candidate while E1 customer data is pending); D-33 no separate production project; D-34 E1 evaluation use allowed; D-35 C1 may be used for fine-tune training (owner decision, knowingly beyond the licence text); D-36 plan 08's rented host has no egress restriction, inputs limited to public corpus and golden items, no customer documents.
- REF-B is the general production configuration (v2, lexical, Voyage reranker, en,zh,it, primary en, tagging on, injection check drop), confirmed at G02-4.
- Live evidence: under v2 an uncalibrated 0.65 floor refused 2 of 5 answerable questions scoring about 0.60 (refusal calibration must address this).
- Naming: the Supabase/Vercel project is "medical" / rag-med, never "EVAL"; no staging database exists yet.

## How to check (adversarial, complete)
Read every plan in your slice from first line to last: frontmatter, truths, every task, every <verify>/<automated> command, acceptance criteria, threat model. Do not stop after the first findings.
For each <automated> command that calls check_record.sh: build a scratch git repo with a truthful record and confirm PASS; then construct false records (a claimed pass with a failing number, a skipped branch that hides lines, a missing estimate/owner-start line, a line copied wrongly, a forbidden state) and confirm FAIL. A false record that passes is a BLOCKER. Report the exact record and command.
Also check: goal-backward coverage (does the plan achieve its must-haves and its requirement ids), dependency/wave correctness and cross-plan line forms (writer and reader agree), task executability (files, commands and tools exist in the repo at HEAD: verify paths and CLI flags by reading source), scope (2–3 tasks unless justified), gates fidelity (plan text vs GATES), and that no session-run step breaks R0-11.

## Report format (final message; nothing else is kept)
VERDICT: PASSED (0 blockers) or ISSUES FOUND
Table of findings: id | plan-task | severity (BLOCKER / WARNING / INFO) | what | evidence (file:line, command, record) | suggested fix
Iteration-4 findings in your slice: id → fixed / not fixed
State explicitly which files you read completely and how many scenarios you ran.
BLOCKER = executing the plan as written would break a registered gate/rule/owner decision, let a false record pass, or cannot be executed. WARNING = quality or clarity problem that an executor could resolve. Be strict but do not invent rules that GATES does not hold.

## New since iteration 4 (amendment paragraph 15) — test these hardest
- Script rule "a keyed line is read alone": the key is the text up to the first ": "; any other line with that key that the pattern does not match fails (modes one, line, each, share, skipped --line, copied, implies, calc --line), with a list of exempt registered repeats. Look for (a) false records that still pass (a contradicting line written with a slightly different key, casing, spacing, indentation, a bullet or table cell, a key holding ": " earlier), and (b) truthful records that the rule now wrongly fails (a legitimately repeated key not on the exempt list). A truthful record that cannot pass is a BLOCKER too (the plan cannot be executed).
- New checks: verdict computes S-3, S-4, S-5, S-6, K2, K3 from 18-scorecard.json; calc wilson_low / wilson_high / --distinct; finetune reads the host line; licence reads closed rows at the gates commit; committed-before --last; secret-class deployment values; requirement-to-rule map for SITE gaps in plan 20.
- Judge whether amendment 15 changes any registered threshold, cap or meaning (D-37). Points the reviser itself flagged: the latency figure named `latency.retrieval_total` for S-5; the requirement-to-rule map narrowing G20-1; closed licence rows read at the gates commit; `owner decision` beside a cloud host allowed with E7/E6 copies (G15-1 (3)).
