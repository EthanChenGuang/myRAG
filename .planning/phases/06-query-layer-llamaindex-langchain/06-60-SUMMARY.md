# 06-60 summary: A-15 query-layer flip test (Tasks 1 to 6 done)

06-60 registration: commit=62ad688d4cdec2aa1205722ab8e076d613e67dd4
06-60 timeouts: option=keep_2000
06-60 amendment: AM-1 commit=c19d7a4b5c46b97c5ea35a4239a92674fbaf4a0d (orchestrator-authorised, not an owner signature)
06-60 fixture: candidate=prod; result=pass; fallback_zh=8; fallback_it=38; token_losses=0
06-60 fixture: candidate=medical; result=pass; fallback_zh=8; fallback_it=38; token_losses=0
06-60 live: candidate=prod; result=measured; calls=99; within_limit_condense=0.652; within_limit_translate=0.566; usd=0.0037
06-60 live: candidate=medical; result=measured; calls=23; within_limit_condense=0.478; usd=0.0011
06-60 verdict: candidate=prod; not_run:real_set_too_small,latency_not_measured
06-60 verdict: candidate=medical; not_run:real_set_too_small,latency_not_measured
06-60 spend: $0.0048 + $0
READ 06-60 prod=collect_more medical=collect_more d17=collect_more (relayed by the orchestrator, owner 2026-12-17T12:26Z)

Branch `exec/06-60-k2000` from `exec/06-56-k2000` @ e5c5218a (keep_2000 base), with the plan commit and the prep commit cherry-picked from `exec/06-60` (left unchanged; its blocker summary for the one_step base no longer applies).

## What was done

- Task 1: rule tool `eval/harness/flip-test-rule.mts` (19 tests), run configs `q06-flip-prod.json` and `q06-flip-medical.json`, spec `eval/config/phase6-flip-comparison.json`, registration `eval/decisions/06-flip-test-prereg.md` on keep_2000, pushed before any run.
- Task 2: first run (exit 10) failed both candidates on a spec defect only; amendment AM-1 (drop `category:no_answer` from `slice_hold`, add `summary: true`); rerun once: PASS (legacy paired zero in both modes, layer-off equals all-off, both candidates hold every named slice in both modes, transform delays pass, 0 noise-band violations). Frameworks comparison exit 0; defaults-equal-phase3 20/20.
- Task 3: live query-LLM reading on fixtures, report-only, $0.0048 of a $0.50 cap.
- Task 5: rule tool verdicts and `eval/decisions/06-flip-test.md` (interim, awaiting Task 4).

## Deviations

1. Rule tool interface: optional `--fixture-extras` (frameworks exit, token losses; the comparison does not carry them; missing reads `not_run:fixture_extras_missing`), `--live-not-run` and `--ship-not-run` reason codes; a live-query-LLM or non-real report offered as the real report is refused with exit 2.
2. AM-1 after the first Task 2 run (spec defects found at Task 2; readings of the first run recorded in the amendment before the rerun).
3. Task 4: the owner allowed both sites (`CAP 06-60 $12`, `START 06-60 both`), but neither site holds a real gate population (medical golden v1 all `claude_draft`; no PROD real set, plan 05.1.1-23 halted), so both read `not_run:real_set_too_small` with no site call and $0 spent.
4. Verify checks against the base e5c5218a instead of origin/main: the base itself (06-53/06-56 on keep_2000) differs from main in the budgets and query-param files; this plan changed none of them.
5. The Task 5 verify `! git ls-files eval/out` fails on seven files under `eval/out/05-26-t1/` tracked since commit 496b390e in the base; no 06-60 file under `eval/out/` or `eval/golden/private/` is tracked.

## Task 6 (owner reading)

READ 06-60 prod=collect_more medical=collect_more d17=collect_more, relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) under the owner's relay rule: the owner wrote "上面这几条都按你的建议来执行。" at about 2026-12-17T12:26Z, answering the orchestrator's recommended reading; at about 12:27Z the owner set the relay rule ("改一下规则，以后你通知他们就行了。我不要一个一个去通知他们了。"). Not typed in the executing session. The plan's options for d17 are keep|plan_change; `collect_more` is read as no change to the Phase 6.2 D-17 rules now (equivalent to keep), the fallback counts (8 zh, 38 it) to be re-read with the real sets. No default, site setting, timeout, budget or gate-population file changed.

Next: a real domain set of at least 100 approved production/human items per site, then Task 4 from the run sheet.

### Reading format

`READ 06-60 prod=<keep_off|plan_site_flip|collect_more> medical=<keep_off|plan_site_flip|collect_more> d17=<keep|plan_change>`. A `not_run:real_set_too_small` verdict is closed only by `collect_more` (a real domain set of at least 100 approved production/human items), then Task 4 from the run sheet.
