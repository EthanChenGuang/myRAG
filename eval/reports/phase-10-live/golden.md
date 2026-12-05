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

step OS-06-1: prepared (route B estimate $7.10, `eval/reports/phase-10-live/prices-10-06.md`)

Registration proof (rule V-12): `phase10_checks.py pushed --registered eval/reports/phase-10-live/prices-10-06.md` ok at `1b2238e1` (gates, configs, checks and the price file committed and on `origin/exec/10-06`). A dry run of the preflight of OS-06-1 at `1b2238e1` printed `ok preflight`; it was kept in the scratch directory only, not as the step's preflight file (the owner's own run is the one that counts).

## Step OS-06-1: run and machine checks

owner started OS-06-1: 2026-12-04T14:02

The owner typed "start OS-06-1 route B" in the executor session at 2026-12-04T14:02Z (the start phrase the orchestrator relayed for route B); the session then ran the owner's preflight (saved, `ok preflight`, head `e2ca4dd3`) and the commands of the step in that session. `run-head.txt` and `run-head-spotcheck.txt`: `e2ca4dd37dde149291293b9857f11564fbf9de29`.

Run notes (all spend below is counted in the usage file):
- First draft pass: the drafting model spent its 700-token cap on thinking for many `multi_unit` and `point_in_time` calls (replies without JSON). The pass was stopped after `point_in_time` DEV; two diagnostic calls confirmed the cause; thinking was turned off for the drafting model (`between_tools`, the setting this model takes for no thinking) and the cap raised to 1,200. The four affected files were moved aside unused (`discarded-thinking-cap/`) and those two types drafted again as the first attempt; `rule_lookup` and `norm_reference` of the first pass were kept.
- Checks after the draft: `rule_lookup` TEST 59 kept for a target of 60, so `rule_lookup` was redrafted once (named by the checks).
- Spot check: the second model (`claude-opus-5-5`, adaptive thinking at low effort, the only thinking mode it accepts) read 60 items, 5 or 6 per type. Six types were above 10%. Reading the reasons showed three driver faults besides real errors: article numbers with suffixes such as `sexiesdecies` were read as the base article (two different articles paired as versions), the checker saw only the first 4,000 characters of a long unit, and decision items were checked without the Motivazione they were drafted from. Faults fixed; drafting prompt tightened (the answer says only what the quotes contain; quotes up to 60 words). The six named types were redrafted once each and re-read (same count per type).

### Counts per type and half (checked draft, `draft-checked.jsonl`)

| type | DEV drafted | DEV kept | TEST drafted | TEST kept | target per half |
|---|---|---|---|---|---|
| rule_lookup | 69 | 69 | 69 | 67 | 60 |
| norm_reference | 32 | 32 | 30 | 30 | 30 |
| multi_unit | 35 | 34 | 35 | 35 | 30 |
| point_in_time | 35 | 35 | 27 | 24 | 30 |
| definition | 35 | 35 | 35 | 35 | 30 |
| decision | 35 | 35 | 35 | 35 | 30 |
| paraphrase | 35 | 35 | 35 | 33 | 30 |
| refusal kind 1 | 18 | 18 | 18 | 18 | 15 |
| refusal kind 2 | 18 | 18 | 18 | 18 | 15 |
| refusal kind 3 | 17 | 17 | 18 | 18 | 15 |
| refusal kind 4 | 18 | 18 | 18 | 18 | 15 |

checked items: 677 (DEV 346, TEST 331)
dropped by the checks: 8 (quote not verbatim in the named unit); no item dropped for split, duplicate question or refusal-kind rule
norm_reference citation spellings in the set: 5 (s1 to s5)
below target after the redrafts: point_in_time TEST (24 of 30; drafted from the three TEST A-hist acts, its one redraft used). Not padded (G3-3); read at the freeze.

draft file sha256: 295bf2ab81edfe37de2106704116ab2395bebe2f7d1f618290683a09ac8882c0

### Spot check (G3-4)

| type | first read: read / errors | after its redraft: read / errors |
|---|---|---|
| rule_lookup | 5 / 2 | 5 / 0 |
| norm_reference | 5 / 0 | not redrafted |
| multi_unit | 6 / 3 | 6 / 0 |
| point_in_time | 5 / 3 | 5 / 0 |
| definition | 6 / 1 | 6 / 0 |
| decision | 6 / 1 | 6 / 0 |
| paraphrase | 5 / 4 | 5 / 0 |
| refusal kinds 1 to 4 | 22 / 0 | not redrafted |

### Spend

usage lines: 3150 (one per unit per paid call, `reported_by` response)
actual OS-06-1: $10.14

### Rules

G3-1: PASS (every gold unit of every checked item is in a manifest group of the item's own split; no TRAIN group)
G3-2: PASS (every quote of the checked draft is found verbatim in its named unit of the corpus Markdown)
G3-3 (count only, read at the freeze): 677 checked; point_in_time TEST below its floor (24 of 30)
G3-4: PASS
draft complete
machine checks recorded

## Task 2: human review (waiting)

Review pack prepared from `draft-checked.jsonl` (sha256 `295bf2ab…82c0`, the recorded draft file): `eval/golden/private/legal/golden/review/review-pack.csv` (private, UTF-8 CSV, sha256 `34b45a46a4616614365aa010317bd94556df6b3eeaaa65c8ed533f4a3f76018e`). 210 items: every `point_in_time` item (DEV 35, TEST 24), every refusal item of kind 2 (DEV 18, TEST 18) and kind 3 (DEV 17, TEST 18), and 5 per remaining type in each half (seeded choice, seed `20261128:review-pack`): `rule_lookup`, `norm_reference`, `multi_unit`, `definition`, `decision`, `paraphrase`, refusal kinds 1 and 4. Each row: `review_key` (first 16 hex of the SHA-256 of the question), type, half, question, expected answer, quotes, source (document / unit), the source text around the quote, and empty `mark` and `note` columns.

G3-4 is shown to the owner with the pack: `G3-4: PASS` (every type at or below 10% after its one redraft). Shortfall shown with it: `point_in_time` TEST holds 24 checked items for a floor of 30; every one of them is in the pack, and only those the reviewer approves can be frozen (G3-5 at the freeze), so G3-3 will read FAIL for that slice unless the owner decides otherwise.

Delivery (route (a), orchestrator decision under the owner's standing rule, 2026-12-04T14:57Z; the owner may overturn it): the pack and `review-pack.csv.sha256` were uploaded to the private `eval-artifacts` bucket of the legal project at `legal-golden/review/` after the target check (`operations-10-06.md`); the downloads' SHA-256 equal the local files.

Return path: the marked file goes back unedited to `eval-artifacts/legal-golden/review/returned.csv`; the session saves it as `eval/golden/private/legal/golden/review/returned.csv`.

owner answer, point_in_time TEST shortfall: (a) accept [owner 2026-12-04T15:22Z in the executor session, words "a, accept the point_in_time shortfall"]: the set is frozen as it is, G3-3 reads FAIL for that slice and the slice rules of G4 and G8 do not read it; no extra draft

## Task 2 (Amendment 1): machine read, step OS-06-2

Amendment 1 of `10-GATES.md` (owner decision 47, 2026-12-05): the human review is replaced by one machine read of every checked item. Branch fast-forwarded to `exec/10-24` (`a4e79139`: plan branch with Amendment 1 and the helper of plan 10-24). `stop-answers --plan 10-06`: ok.

review pack of 2026-12-04: not used (Amendment 1)
review vendor rows: E-06
reader prompt sha256: 5d1fc7c4fa3ccf266d0f0e3be54de59f98d8bc3671e8a10e1c976aad80e04889
reader model: claude-fable-5-2, effort medium, Message Batches, direct API (E-06)

Reader prompt: the system text of the last spot-check round of 2026-12-04, unchanged (`eval/golden/private/legal/golden/review/reader-prompt.txt`, private). Each request carries the item and its whole source units (decision items with Epigrafe, Motivazione and Dispositivo; point-in-time items with both versions; refusal kinds 1 to 3 with the manifest facts their kind rests on), nothing truncated, and asks for the structured verdict `{"verdict": "ok" | "error", "reason": "..."}`. `max_tokens` 800 (round 1), 2,000 (round 2, technical resends only); no temperature, thinking, tool_choice or fallbacks; client `anthropic.Anthropic(api_key=<resolved>, base_url="https://api.anthropic.com", max_retries=0)` under `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`.

Driver subcommands `review` and `review-collect` tested offline in fake mode on 2026-12-05 (no network, scratch output): bound computed, a cap below the bound refused, verdict and usage lines written in the helper's shape, a real run refused without the saved preflight of OS-06-2.

counted input tokens OS-06-2 round 1: 2568892 (677 requests, free token-counting endpoint)
upper bound OS-06-2 round 1: $21.11
recommended cap machine-review: $35.00
start phrase: `start OS-06-2 machine review cap $<amount>`

owner started OS-06-2: 2026-12-05T23:02
cap machine-review: $35

### OS-06-2 run and machine-read result

Round 1: batch `msgbatch_0156qGR72eUuaG3LV9ChMUyz`, 677 requests: 639 ended normally, 38 stopped at `max_tokens` (800; thinking is always on for this model) and read `unread`. Round 2 (technical resend of exactly those 38, `max_tokens` 2,000): batch `msgbatch_01TH15g7xP6hvWpDXZHEU9TE`, 38 verdicts. No result errored, expired, was canceled or refused. Verdict reasons stay in the private side file.

machine-read items: 677 of 677
machine errors: 40
unread items: 0
items approved by a reader: 0

| type | read | ok | error | unread |
|---|---|---|---|---|
| rule_lookup | 136 | 130 | 6 | 0 |
| norm_reference | 62 | 57 | 5 | 0 |
| multi_unit | 69 | 65 | 4 | 0 |
| point_in_time | 59 | 42 | 17 | 0 |
| definition | 70 | 69 | 1 | 0 |
| decision | 70 | 70 | 0 | 0 |
| paraphrase | 68 | 65 | 3 | 0 |
| refusal kind 1 | 36 | 36 | 0 | 0 |
| refusal kind 2 | 36 | 36 | 0 | 0 |
| refusal kind 3 | 35 | 33 | 2 | 0 |
| refusal kind 4 | 36 | 34 | 2 | 0 |

G3-5 machine errors: high (point_in_time)

Items with verdict `ok` per half (DEV / TEST), the pool the freeze trims from: rule_lookup 66 / 64, norm_reference 27 / 30, multi_unit 31 / 34, point_in_time 26 / 16, definition 35 / 34, decision 35 / 35, paraphrase 35 / 30, refusal kinds 1 to 4: 18 / 18, 18 / 18, 17 / 16, 16 / 18. Below the floor of 30 after the drops (shown to the owner; G3-3 is read at the freeze): norm_reference DEV (27), point_in_time DEV (26), point_in_time TEST (16, the accepted shortfall, now smaller).

actual OS-06-2: $15.61
G3-5: PASS (machine read, no human review)
machine review recorded

## Task 3: freeze of golden v1

Dropped by the machine read (verdict `error`; no item was left `unread`): rule_lookup 6, norm_reference 5, multi_unit 4, point_in_time 17, definition 1, decision 0, paraphrase 3, refusal kind 1 0, kind 2 0, kind 3 2, kind 4 2 (40 in all). Nothing was rewritten or redrafted.

Trim: seeded random choice (seed 20261128) among the `ok` items of each type, kind and half down to the design counts (60 rule_lookup and 30 of each other answerable type per half, 15 per refusal kind per half); the trim reads no retrieval or model result. Ids: `lg1-<type>-m-<serial>-<salt>`, serial per type, salt the smallest hexadecimal for which `assign_split` equals the item's split (largest salt used: 0x15). Paraphrase links: `pair:<id>` re-pointed to the final id where the `rule_lookup` item is frozen (55 kept), else removed.

| type | DEV | TEST |
|---|---|---|
| rule_lookup | 60 | 60 |
| norm_reference | 27 | 30 |
| multi_unit | 30 | 30 |
| point_in_time | 26 | 16 |
| definition | 30 | 30 |
| decision | 30 | 30 |
| paraphrase | 30 | 30 |
| refusal kind 1 | 15 | 15 |
| refusal kind 2 | 15 | 15 |
| refusal kind 3 | 15 | 15 |
| refusal kind 4 | 15 | 15 |

Per tier (DEV / TEST, answerable items): A 41 / 33, B 121 / 134, C 41 / 29, D 30 / 30; refusal items 60 / 60.
Total 579 (DEV 293, TEST 286); answerable 459, no-answer 120 (share 0.207).

G3-3: FAIL (norm_reference dev 27 of 30; point_in_time dev 26 of 30; point_in_time test 16 of 30)
total spend: $10.14
G3-6: PASS (OS-06-1 spend $10.14 at most $15.00; the machine read OS-06-2 spent $15.61 under its own cap of $35)
kept by hash split: 579 of 579
G3-7: PASS
items approved by a reader: 0
frozen items with machine verdict ok: 579 of 579
provenance human or production: 0
golden v1 human review: none (Amendment 1, owner decision 47)
corpus manifest: b6a07e21b1a569115da3dacf3c956eeb780efb911f733a769091f8c8b259ab44
golden set manifest (rag_eval.golden_set, set legal-golden-v1 version 1): file sha256 e5d3c1d94f2a6f1497ea8b73a719617f492d740bf0c00c4ab3f1f3482e071e1f, manifest_sha256 26fba5f4fabbf28aed53584ef946f59fa1fec2483d25501ecabc80ce8c1823a4
sha256: 2e4bffbb5fa3deab0daa4463e801d18db9aa9173e00161796a1ec4d6265467dd
dev file sha256: 88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8
test file sha256: 72a17c146fd5144a6318fa4c1e0dfc29b864f49ff55f1c8fc8cab35f30f78c26
dev items: 293
test items: 286
version: v1
Bucket: private `eval-artifacts` of the legal project, `legal-golden/v1/` (the three files, the manifest, `REVIEW-NOTE.txt` and `review/machine-review.jsonl`); round-trip hashes match (`operations-10-06.md`).
golden v1 frozen
