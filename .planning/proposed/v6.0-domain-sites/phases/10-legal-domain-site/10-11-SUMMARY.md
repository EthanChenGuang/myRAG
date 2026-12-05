---
phase: 10-legal-domain-site
plan: 11
status: complete (registered not-run reading)
requirements: [SITE-14, DOM-11, DOM-14]
completed: 2026-12-04
---

# 10-11 SUMMARY: public-dev probes — not run (cap not approved)

## Outcome

The plan closed in task 1 with the registered reading of rule G7-8: `cap public-dev: not approved (owner decision 25)` and `public-dev probes: not run (cap not approved)`. The README line `decision 25 (public-dev)` reads `not approved` (owner 2026-11-30, "按建议"; the approved caps total USD 67 and leave public-dev out). The dispatch brief said decision 25 pre-approved the pilot; the recorded value does not, so the pilot OS-11-1 was not started. The free check of the probe-S query rule was still made, as the rule requires (plan 10-21 needs it for the public-test part).

## Commits per task

- Task 1 (record, loader, free probe-S rule check, not-run lines): `c1fa0e26`
- Task 2 (OS-11-2): not reached; passes with the task 1 line. `10-11-CHECKPOINT.md` states what the owner would have to approve to resume.
- Task 3 (closing line `public probes recorded`): `e5c5b59b`
- CHECKPOINT and this SUMMARY: the final commit

## Arms

None run. Every arm of rule G7-5 (BM25, `text-embedding-3-small`, `BAAI/bge-m3`, `voyage-law-2`, `voyage-4-large`, `Qwen/Qwen3-Embedding-8B`, the fusions and the four rerankers): not run (cap not approved). No probe tables, no circular cells (nothing was scored). No price file, no preflight, no usage file, no operations file (task 3 makes no bucket call on this path).

## Free work

- Loader (rule G5-5): `public-ids.json` SHA-256 matches the register; public-dev identifiers MultiEURLEX 4984, EUR-Lex-Sum 152; removed by the cross-set rule 51 (same as plan 10-08); raises on a test-split file or an identifier fetched as test.
- Probe-S rule (G7-3) on EUR-Lex-Sum Italian `train.json` at revision `33ecb2d6` (SHA-256 equal to the LFS id; kept under `eval/golden/private/legal/public/train/`, git-ignored): 903 samples checked (125 more skipped before reading because their CELEX number is in a public-test part), 728 kept (80.6%), 0 kept queries with an act number or CELEX string → `probe S rule: frozen as registered`.
- `probes.py` stays in the scratch directory; it was not pushed to `ops/orchestrator-briefs` because task 3's push belongs to the run path. Its `pilot` and `run` subcommands refuse while decision 25 (public-dev) is not approved.

## Spend

$0.00. No provider was called. No Anthropic call. No call to any Supabase project, Vercel or production.

## What the public kind cannot show

Nothing was measured. Had it run: EU legislation only, document level, retriever stack only; nothing about national law, article-level retrieval, refusal or versions. Probe T would have been reported only.

## Gates run

- `phase10_checks.py register R-12 R-13`: ok; `decisions 25/public-dev`: ok (answered); `decisions 25/public-dev=approved`: FAIL (the reason for the outcome); `pushed`: ok after the push.
- Task 1, 2 and 3 `<automated>` verifies of the plan: all PASS.
- No product, package or config file changed; nothing under `eval/golden/private/` tracked. TypeScript, vitest and CI checks not run: the plan changes no code.

## Downstream

Plans 10-15 and 10-18 write their public-dev lines as `not applicable (public-dev probes not run)`; plan 10-20 reads rule G15-10. Plan 10-21 (public-test, its own approved cap) can reuse the frozen probe-S rule.

## Operator / owner actions

- Optional: if the owner wants the public-dev probes, approve the `public-dev` cap (USD 6.00) as a separate request; a continuation run then removes the two not-run lines and runs the pilot. Phrases in `10-11-CHECKPOINT.md`.
