# Plan check iteration 6 — common brief (lean: review of what changed since iteration 5)

PROPOSED phase 8.1 "Medical site tuning" (milestone v6.0 "Domain sites"), branch plan/v6-domain-tuning, head 88559c3, gates commit 1d34c7f6.
PD = /home/user/myRAG/.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/
Read-only review. Change no file in the repository. No network, no paid calls, no eval runs. Scratch work only under
/tmp/claude-0/-home-user-myRAG/4404993a-2d5d-52c6-9c8b-46a4cf7ad90d/scratchpad/chk6-<your slice>/ (create it).

## Read first
- PD/plan-tests/findings/check5-brief.md: sections "Rules the plans must honour", "How to check", "Report format" apply unchanged (BLOCKER / WARNING definitions included).
- PD/plan-tests/findings/check5-findings.md: the iteration-5 findings. For each finding of your slice say fixed / not fixed with evidence.
- The change set: `git diff 23c01fd..HEAD -- <file>` for the files of your slice. Review the CHANGED passages and what they touch; do not re-read all 20 plans end to end.

## New since iteration 5
- Gates amendment paragraph 16: every record line is read through one normal form (`nf` in configs/check_record.sh): case, bullets, quotes, headings, table cells, emphasis, look-alike characters, separators colon / cell / `=` / arrow / spaced dash. A normal-form match that is not the registered form fails; absence reads count it present. Case twin TRACER/tracer is the one exception. GATES "Record checks" registers what the checks cannot see (the opposite stated in prose without the key, invented consistent numbers, another alphabet's look-alike letters): those are registered limits, not findings.
- New mode `inventory` (plan 02 task 1): secret-class names read only set / not set anywhere in a line; `_PROMPT` names read unset or sha256:<64 hex>; other names unset, the value (no blank, at most 64 characters) or the hash.
- Owner decision D-38 (CONTEXT; gates amendment paragraph 17): in plan 15 only (labels FT-DATA, FT-TRAIN) no step runs automatically, free reads included; teach-then-run; one line `<LABEL> step <k> owner start: <date>` per step. Other plans keep R0-11 as amended by D-32. Information from the owner recorded with it: the E6 account is the owner's own Anthropic Console organization; the API key is an environment variable, read only when a step runs, never printed or recorded.
- Every plan's `<verification>` ends with the re-run rule (all commands of the plan run again on the finished records). Plan 08 task 3 and plan 14 task 3 chain the earlier tasks' commands. A uniform sentence forbids a title, sentence or table cell that begins with a read key.
- Small added checks (registered modes only, can only fail a record): 06-T3 one sample-pack hash, 09-T2 one latency line per arm, 12-T2 and 16-T1 one line per key, 15 owner-start line counts, 19-T1 prompt and notice lines read alone.
- Judge against D-37: a revision may add line forms and checks that can only make a record fail; it may not change a threshold, cap or meaning.

## What to hunt
(a) A false record that still passes a changed command (BLOCKER). (b) A truthful record, written as the plan text tells the executor, that cannot pass (BLOCKER). Build both in a scratch git repo, as the iteration-5 brief describes; the self-test PD/08.1-GUARD-SELFTEST.sh (2860 scenarios, slow) and the drivers PD/plan-tests/s5b, s5c show how fixtures are built — reuse them, run only the parts you need. (c) Plan text that contradicts D-38, the gates, or itself after the revision. Do not re-report registered limits or the accepted carry items (I4-1, A4-4, A4-5, C4-3/C5-3, F9, F10, D5-2, W4-6, C5-4).
