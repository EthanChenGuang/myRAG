---
phase: 11-finance-domain-site
plan: 06
status: complete
outcome: golden v1 frozen
requirements: [SITE-08]
---

# Plan 11-06 summary: finance golden set v1

Golden v1 is frozen privately and in the bucket: 741 items (DEV 357, TEST 384), drafted by `claude-sonnet-5-5`, machine-read by `claude-fable-5-2` under gate amendment 2, no human review. Record: `eval/reports/phase-11-live/golden.md`. Counts, hashes and readings only; no item text in git.

## Result

- Hashes: `sha256` 5a8a9d4f0453f7fa39856fc325a0cef377bce1836767596d63979c4ab88257e0; `dev file sha256` e3133fb0039bbc1c97600017feee9e3c1b18553d96435764171919712f9a8b31; `test file sha256` fe437cf822d23d561ddca6bb5dfbd02314bef8fadcbd312b9fd583ffd7b83989; `manifest sha256` 84d0b7803f42e5bf091da2987a5f4eea207cdaedf0828922ffb93347f7a48f4a.
- Kept by hash split: 741 of 741. Every id has the form `fn1-<type>-<cell>-m-<serial>-<salt>`; marker `m` on every item; items approved by a reader: 0.
- Final counts per type: fl 90, tv 113, cv 48, xf 215, xt 140, n1 40, n2 40, n3 35, n4 38. Per type, cell and half: the table in the record ("Task 3: freeze v1").
- Path to the freeze: 956 draft requests, 919 items built, 877 kept by the checks. One redraft of `cv`, `fl`, `n3`, `tv` and `xt`, plus missing `xf` and `n4` items, gave a checked draft of 897. The machine read judged 808 ok, 89 error and 0 none. The trim to the registered counts left 741.
- Readings: G3-1 PASS, G3-2 PASS, G3-3 draft FAIL, G3-3 FAIL, G3-4 FAIL (tv, xt), G3-5 PASS, G3-5 rejection high (cv, tv, xt), G3-6 PASS, G3-7 PASS, G3-8 PASS.
- G3-3 shortfalls (registered reading; frozen as is, nothing padded):
  - cells zh->zh (15), en->zh (18) and it->zh (17 and 18) in both halves, because the Chinese corpus has no tables in DEV or TEST;
  - zh->en 29 and zh->it 26 in DEV;
  - multi_step_calc 24 of 30 per half;
  - 741 items in total, below 900.

  Plan 11-07 writes `not read (cell below 30)` for the short cells; the pooled sets are still read.
- Spend: OS-06-1 $4.50 (cap `golden-draft` $30.00); OS-06-2 $12.12 (cap `golden-machine-review` $35.00); $16.62 in all. Every call went on the direct Anthropic API with `MYRAG_EVAL_ANTHROPIC_KEY`, in Message Batches apart from the provider checks.

## Gates run

All three task verifies of `11-06-PLAN.md` pass (rc 0), run from the plan's own `<automated>` blocks.

They cover `pushed`, `decisions`, `md-tables`, `egress`, `anthropic-route` (OS-06-1 and OS-06-2), `owner-started` (OS-06-1 and OS-06-2), `spend` (both caps), `sha`, `items`, `count`, `golden-cells` (draft and freeze), `golden-source` (draft and freeze), `golden-spot`, `golden-review --machine-read`, `golden-freeze`, `nofn`, `on-branch`, `target --operations`, `ops-rows` (53 of 53 calls), `stop-answers`, and the tracked-file and product-path checks.

## Not run

- TypeScript checks (tsc, `npm run typecheck:new`): no TS file was touched.
- The review pack of 330 rows and decisions 6, 7 and 8: not used after gate amendment 2 replaced the human review with the machine read.
- The original filings (`src/` of the corpus copy) were not restored, because this plan reads only the Markdown files and the manifest (restore step 4).

## Scratch packages

`tiktoken==0.14.0` (the version `eval/uv.lock` pins, uploaded 2026-08-17), added through `uv run --with` for the local `cl100k_base` count. It is not added to the repository, and no lock or package file changed. The Anthropic SDK is the eval environment's `review` extra (`anthropic` 2.12.0 per `eval/uv.lock`).

## Deviations

- **Driver faults found by the round-1 spot check, fixed before the one redraft:**
  - The number reader joined numbers across spaces, so one computed operand took the wrong decimal mark.
  - The spot-check reader's source window could be cut before the quote.
  - Refusal kinds 2 and 3 now require a year at least four years outside the group's fiscal years, because annual reports restate prior years.
  - English figures with a single comma now read as thousands. Italian figures still need the decimal mark shown in the quoted rows.

  The redraft prompts for tables also ask the question to name the table, the measure, the period and the unit.
- **Round-2 spot check:** run as `spotcheck --round 2` after `checks --replace-types`, instead of inside the redraft subcommand. The registered reservation and the shape (10 reads per redrafted type) were unchanged.
- **Review:** gate amendment 2 (commit 50ec1f8d, helper 5679fbc4) replaced the human review at the owner's decisions of 2026-12-05T21:43 and 21:46. The record carries `golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)`.
- **Bucket uploads:** the bucket copies under `golden/11-06/` were uploaded with upsert, so `batches.json` and the usage files could be refreshed after each batch. Every call is logged.
- **`dropped.jsonl`:** deduplicated once after the repeated `checks` runs. It keeps the build drops and the drops of the last checks run.

## Open owner items

- Golden v1 has no human review and no independent check: the drafter and the reader are models of one vendor. Plan 11-07 states this under every table.
- `G3-5 rejection: high (cv, tv, xt)`: the machine read judged more than 10% of these types in error. Those items were dropped, but the kept items of these types carry the same drafting risk without a person's check.
- The Chinese-evidence cells and the computed-value category stay below their floors in v1. A later version would need Chinese tabular sources, or more computed items, to fill them.
