---
phase: 10-legal-domain-site
plan: 10
status: complete
requirements: [SITE-09, DOM-07]
completed: 2026-12-04
---

# 10-10 SUMMARY: tenant files of the identifier and structure arms, Phase 9 files

## Outcome

Every tenant file the identifier and structure arms (plans 10-14 and 10-19) and the later Phase 9 capability arms need exists privately: under `eval/golden/private/legal/tenant/` (git-ignored) and in the private bucket at `eval-artifacts/legal-tenant/2026-12-04/`. The repository holds only counts and hashes. All six identifier patterns passed the application's own pattern test route on the deployed site. The section rule set passed its dry run with exit 2. Nothing was saved to any organisation.

## Commits per task

- Task 1 (attribute schema, attribute import file): `0988e993`
- Task 3 work (rule set, header template, dry run, Phase 9 files, first upload): `b9f4abb5`
- Continuation attempts while task 2 was blocked: `ded9f006` (sign-in refused by the auto-mode classifier), `ca48d86c` (signed in; the deployed site lacked the route)
- Task 2 (30 route answers), task 3 closing line, re-upload and this SUMMARY: the final commit of the branch

## Files (private), counts and SHA-256

| File | Rows | SHA-256 |
|---|---|---|
| `attribute-schema.json` | 11 definitions | `9a0f0e15...8bf8` |
| `attributes.jsonl` | 677 (one per `source_key`, 0 invalid) | `020b900a...1424` |
| `identifier-patterns.json` | 6 patterns | `9f07c61c...96aa` |
| `rules.json` | 1 rule set, 10 patterns | `76d82f1a...2d6b` |
| `header-template.txt` | 1 (38 characters) | `252979b6...9458` |
| `rules-dry-run.txt` | dry-run output with `exit: 2` | `3fd02605...41b7` |
| `phase9/unit-addresses.jsonl` | 677 | `1b8f5901...b9dc` |
| `phase9/alias-seed.csv` | 677 + header | `3cb7e70c...3037` |
| `phase9/validity-fields.csv` | 699 + header | `a92caa0f...81c4` |
| `pattern-tests/<p>-<s>.response.json` | 30 route answers | in the archive |
| bucket archive `legal-tenant-2026-12-04.tar.gz` | 55 entries | `8786610b...20ae` |

Full hashes are in `eval/reports/phase-10-live/tenant-files.md`.

## Pattern test results (task 2)

These ran on `https://rag-leg.laoxiang.app`, deployment `dpl_B4QZK257` (train 69), as the operator account against organisation L, at 2026-12-04T15:36Z: 6 patterns x 5 seeded TRAIN samples. All 30 calls returned HTTP 200 with `success` true, nothing truncated, and no saved workspace pattern tested.

- `patterns accepted: 6 of 6`, `patterns saved to a tenant: 0`. No pattern was rewritten or dropped.
- The route merges overlapping matches, and on the same span the built-in identifier rule wins. A "draft match" is therefore what a pattern adds beyond the built-in rule.
- Key forms 1-5 add 0 draft matches on every sample. The two spans the local pre-check found for forms 4 and 5 are already caught by the built-in rule.
- Key form 6 adds 0, 0, 0, 1 and 27. Of those, 0, 0, 0, 1 and 24 are not an act of the corpus.
- Built-in matches per sample: 55, 176, 60, 58, 82.

## Dry run and conformance (task 3)

- The `rag:rules import --dry-run` command ran with `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant RAG_SECTION_RULES=on RAG_INGEST_PIPELINE=unified`, the operator account as actor and tenant L.
- Result: exit 2, `section rule sets: create 1`, `report only: nothing was written`, no refusal, 0 invalid entries.
- `conformance (scratch estimate): 0.76`, with no threshold.
- `Phase 9 files prepared: 3`, `Phase 9 arms run: 0`.
- `hand-off note: none`: tenant configuration expressed every need met here.

## Deviations

1. **Pattern tests ran on the deployed site, not a local `next dev` process.** The orchestrator chose this; the plan allows it as option B of the checkpoint. A local process cannot work in a cloud session: the session proxy replaces the `Authorization` header on the legal Supabase host (`/auth/v1/user` with the operator token answered 403), so `auth.getUser(<token>)` cannot verify the operator.
2. **The first deployed attempt failed because the site was too old.** At 13:57Z the site did not serve the route: 405, with Vercel matching `identifier-patterns/[id]`. One call was made and no answer kept. The orchestrator then deployed train 69 (main `036062be`). This session made no deploy.
3. **Operator sign-in needed a non-auto session.** Two earlier sessions were refused by the auto-mode permission classifier. In this session the owner approved the Auth admin password reset at the permission prompt, twice (13:55Z and 15:36Z). Each password was random and held in memory only. Each token sat in a 0600 scratch file and was deleted after use.
4. **Placeholder `OPENAI_API_KEY` for the dry run.** The `rag:rules` dry run needed a placeholder `OPENAI_API_KEY` (see Deferred).

## Deferred

- **Medium: `rag:rules` needs `OPENAI_API_KEY` even for a dry run.** The `npm run rag:rules` environment loader requires `OPENAI_API_KEY` to be set before a dry run, even though no model is called. The first attempt exited 1 before any call; a placeholder value got past it. Product code was not changed (plan rule D-52). Recorded for a later fix.

## Gates run

- Task 1 verify: `pushed`, `nofn`, `jsonl` and the record-line greps re-ran in this session and passed. The manifest-based `attributes` contract check passed in the first session; it was not re-run here because the corpus manifest is not in this container.
- Task 2 verify: passed (`decisions 41=a`, 30 answers with `success` true, record lines, limits, no off-limits reference).
- Task 3 verify: passed (`stop-answers`, script on `ops/orchestrator-briefs`, no `.env*`, `sha` of the dry-run output, closing lines, no private or product file tracked or changed).
- Start check `stop-answers --plan 10-10`: `ok`.
- Not run: typegen/tsc, vitest, rag-db and the CI checks. Only record files under `eval/reports/` and the phase directory changed; no code, config, SQL or package changed.

## Cost

$0. The pattern test route and the dry run call no model and embed nothing.

## Decisions for STATE

- The identifier patterns for plan 10-14 are all six key forms (file SHA `9f07c61c...96aa`). On TRAIN text only key form 6 adds matches beyond the built-in rule.
- Owner decision 41 (a) applied.
