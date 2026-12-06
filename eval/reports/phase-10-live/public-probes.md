# Phase 10 (Legal domain site): public-dev probes (plan 10-11)

Live record of plan 10-11 (SITE-14, DOM-11, DOM-14; rules G5-2, G5-5, G5-10, G7-1 to G7-10, V-11 to V-14). Counts, metrics, spend and readings only; no benchmark, summary, query or document text. Downloads stay under `eval/golden/private/legal/public/` (git-ignored).

gate commit: b4d3d73c4554a94526d927aaa7a81cadc18c604b
registered before run

The gates file `10-GATES.md` was last changed by that commit, an ancestor of this branch (`exec/10-11`, based on `main` at `842ea7b8`); this plan does not edit it. Registration proof (`phase10_checks.py pushed`) passed after this branch was pushed.

## Readiness

- register rows: `phase10_checks.py register R-12 R-13`: ok (R-12 EUR-Lex-Sum and R-13 MultiEURLEX read `admitted`)
- decision 25 (public-dev): `not approved` (README, owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator; final line `decision 25: final USD 67`). `phase10_checks.py decisions 25/public-dev`: ok (answered); `decisions 25/public-dev=approved`: FAIL
- identifier list: `eval/golden/private/legal/public/public-ids.json`, taken from `eval-legal/public-ids.json` on `ops/orchestrator-briefs`, SHA-256 `8fd18e95a60dc59b147afd83e02d78c576fff712bb8d5394e0680b51d999177f`, equal to the register line `public-ids.json sha256`

## Loader (rule G5-5)

`probes.py loader` (scratch, pushed later with the other scripts if the plan resumes): keeps the identifiers fetched as `dev` whose `part` is still `dev`; raises on a test-split file or an identifier fetched as `test`.

- public-dev identifiers: MultiEURLEX 4984, EUR-Lex-Sum 152
- removed by the cross-set rule: 51
- public-test documents read: 0 (no public-dev or public-test benchmark document was fetched by this plan)

## Probe S query rule (rule G7-3), free check on training samples

Checked only on EUR-Lex-Sum's own Italian training file (`dennlinger/eur-lex-sum@33ecb2d630298e3f912d067aaaa71aaf4ee92404`, `data/italian/train.json`, SHA-256 `f5df911e1f61e9a08f00cdf62e397623f23ebd7e408c1de6953414cf97f31dd0`, equal to the file's LFS object id), which belongs to no public part. Token counts with `cl100k_base`, the encoding of the reference model. Training samples whose CELEX number is in a public-test part of either set were left out before their summary was read (125).

| training samples checked | queries kept (at least 20 tokens) | dropped | kept share | kept queries with an act number | kept queries with a CELEX string |
|---|---|---|---|---|---|
| 903 | 728 | 175 | 0.806 | 0 | 0 |

The rule drops 19.4% of the samples (limit: more than half) and leaves no act number or CELEX string in a kept query, so it stays as registered.

probe S rule: frozen as registered

## Cap and outcome (rules V-11 and G7-8)

cap public-dev: not approved (owner decision 25)
public-dev probes: not run (cap not approved)

Plan 10-11 closes with this reading and starts no step: no price file, no preflight, no paid call, no benchmark document fetched or embedded. Plans 10-15 and 10-18 write their public-dev lines as `not applicable (public-dev probes not run)`; plan 10-20 reads rule G15-10. If the owner later approves the `public-dev` cap (a separate request, as the README's final decision 25 line allows), a continuation run removes the two lines above and runs task 1 from its pilot step.

public probes recorded
