# 06-60 summary: A-15 flip test (blocked at Task 1)

06-60 blocker: timeout_option_open
06-60 registration: not made
06-60 spend: $0 + $0

## Why Task 1 stopped

The kickoff (orchestrator session_01Jf64a4whAqBZZohmEdvkMm) said: register on `one_step`, unless a newer owner decision names `keep_2000` for the chat/embed timeouts; then stop with `timeout_option_open` and report the file and line.

- `one_step`: `eval/decisions/06-query-timeouts.md:64` reads `Owner choice: one_step (2026-12-14)`; `eval/reports/phase-06-live/query-timeout-decision.json` holds `selected_option: one_step` (plan 06-55), applied in the tree by 06-53/06-56.
- Newer, `keep_2000`: `.planning/phases/06-query-layer-llamaindex-langchain/06-59-SUMMARY.md:6` (`06-59 owner reading: keep_2000`) and `:33` (owner wrote "06-59 选 keep_2000" at about 2026-12-15T12:10Z, relayed by the dispatcher; "returning the shipped timeouts to keep_2000 (plan 06-55 recorded one_step) is a later plan").

No registration, run config, spec or rule tool was written; nothing was run; no default, config or site setting changed.

## To resume

The orchestrator or owner states which option the registration is made on: `one_step` (the tree as it is; the 06-59 reading then needs its later plan to be dropped or deferred past the flip test), or `keep_2000` (the revert plan lands first, then 06-60 registers on the reverted numbers).

Task 4 (owner checkpoint, not reached): estimate USD 10 (about USD 5 per site, 100 items x 2 arms), cap USD 12 (USD 6 per site); owner lines `CAP 06-60 $<amount>` then `START 06-60 <prod|medical|both>`, or `DECLINE 06-60`.
