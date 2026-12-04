# Phase 10 legal golden set v1 (plan 10-06)

No question, answer, quote or corpus text is in this file. Items, the review pack and the returned marks live under `eval/golden/private/legal/golden/` (git-ignored) and, after the freeze, in the private `eval-artifacts` bucket of the legal project.

gate commit: b4d3d73c4554a94526d927aaa7a81cadc18c604b
corpus manifest sha256: b6a07e21b1a569115da3dacf3c956eeb780efb911f733a769091f8c8b259ab44 (`eval/golden/private/legal/corpus/manifest.csv` as downloaded and checksum-verified on 2026-12-04)

## Task 1: drafting route, egress and the stop before step OS-06-1

Owner answers this plan reads (copied from `README.md`):

decision 7: (a) [decided 2026-11-28]
decision 12: approved [decided 2026-11-28]

`phase10_checks.py decisions 7=a 12=approved`: ok (2026-12-04). `stop-answers --plan 10-06`: ok.

### Egress (rule G5-10)

Register `eval/reports/phase-10-live/egress.md` rows E-01 and E-06 are verified (no `not verified`); README lines `decision 32 (i) E-01: yes` and `decision 32 (i) E-06: yes`.

egress E-01: allowed
egress E-06: allowed
drafting vendor rows: E-06
E-01 (OpenRouter): not used: owner route choice (route B, 2026-12-04 about 13:50Z, relayed by the orchestrator); the row stays allowed, nothing is sent to it by this plan

### Route

Route: scratch driver `golden_draft.py` in the plan's scratch directory `$S` (outside the repository), not the repository drafter. Why: `rag_eval.draft` drafts 50 to 200 generic items from a workspace and cannot be pointed at a type, a named unit of a named split group, a refusal kind or a pair of versions; the design needs all four. The driver writes the existing `GoldenItem` contract and validates every item with the contract's own model (`rag_sidecar.contracts.golden.GoldenItem`, imported from the eval environment); it imports nothing it changes and edits no repository file.

- Calls (route B, the owner's choice of 2026-12-04, replacing the OpenRouter route first prepared): the Anthropic Messages API at `https://api.anthropic.com` (row E-06), with the evaluation key `MYRAG_EVAL_ANTHROPIC_KEY` resolved by the repository's own `rag_eval.golden_review.credentials.resolve_anthropic_key` (refuses while the key is missing, an Anthropic key variable is set or `ANTHROPIC_BASE_URL` names another address); the key's organisation id ends `56e72`, as the owner's route names (checked from a free model-list response header). Drafting model `claude-sonnet-5-5`; second model of the spot check `claude-opus-5-5`. Usage lines are read from the `usage` field of each Anthropic response. Prices: the route B lines of `eval/reports/phase-10-live/prices-10-06.md` (Anthropic's own page; same per-token prices as OpenRouter's list).
- Sources: DEV and TEST groups of `manifest.csv` only, chosen by a seeded random choice (seed 20261128 per type, half and attempt). `rule_lookup`, `norm_reference`, `definition`: one article of a Tier A, A-hist (current version), B or C act; `definition` only articles with a definition phrase. `multi_unit`: two adjacent articles of one act. `point_in_time`: one article of an A-hist act whose text differs between a past version and the current one. `decision`: the Dispositivo of a Tier D decision, with its Epigrafe and Motivazione as context. `paraphrase`: a lay rewrite of a drafted `rule_lookup` item with the same evidence. Refusal kind 1: an act of the Normattiva index that is not in the manifest; kind 2: an article number above the last article of an act in the corpus; kind 3: a date before the act's date; kind 4: a general-knowledge topic.
- Surplus: 15% per type, refusal kind and half, rounded up (per half: 69 `rule_lookup`, 35 of each other answerable type, 18 of each refusal kind; 702 slots in all).
- Gold evidence: `document` is the name the backfill gives the file (last path segment of the source key, `inventory.ts` `baseName`), `section` is the unit heading, `quote` is checked verbatim in that unit of the corpus Markdown (a quote that differs from the source only in whitespace is replaced by the exact source substring before the check).
- Deviation (contract): `point_in_time` items use category `version_compare` with two sub-questions (past version, current version) and no `versions` sub-model. The backfill names every version of an act with the same document name, and `VersionsSpec` refuses a current and a stale span of one document name. The version date is a tag (`version_date:<date>`).
- Deviation (contract): `paraphrase` items are category `colloquial` with provenance `paraphrased`; the contract allows `pair_of` only for the cache categories, so the link to the `rule_lookup` item is the tag `pair:<draft id>` (re-pointed to the final id at the freeze).
- `norm_reference` items cite in five rotating spellings (tags `cite:s1` to `cite:s5`); the check requires at least four in the checked set.
- Outputs: draft files, `draft-sources.jsonl` (per item: the manifest unit it was drafted from), `run-head.txt`, `run-head-spotcheck.txt`, `usage.jsonl`, `spotcheck.json` and, from the local `checks` command, `draft-checked.jsonl`, all under `eval/golden/private/legal/golden/`.

Tested offline on 2026-12-04 with the driver's fake mode (no network, output in the scratch directory, not under the private golden directory): every subcommand ran, every item validated against `GoldenItem`, `checks` wrote the checked file, and `draft` without a saved `ok preflight` refused to start.

step OS-06-1: prepared, waiting for the owner (route B estimate $7.10, `eval/reports/phase-10-live/prices-10-06.md`)

Registration proof (rule V-12): `phase10_checks.py pushed --registered eval/reports/phase-10-live/prices-10-06.md` ok at `1b2238e1` (gates, configs, checks and the price file committed and on `origin/exec/10-06`). A dry run of the preflight of OS-06-1 at `1b2238e1` printed `ok preflight`; it was kept in the scratch directory only, not as the step's preflight file (the owner's own run is the one that counts).
