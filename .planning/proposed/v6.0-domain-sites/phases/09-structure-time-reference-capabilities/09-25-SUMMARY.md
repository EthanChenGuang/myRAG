---
phase: 09-structure-time-reference-capabilities
plan: 25
status: complete
---

# 09-25 SUMMARY: live measurement of A, readings R9-B, R9-C, R9-P

Executed on Opus (Fable at limit). Branch `exec/09-25` from `8609f6dc`. Record: `eval/reports/phase-09-live/measurements.md`; numbers `readings.json`; price `prices-09-25.md`; usage `usage-09-25.jsonl` (68 lines); operations `operations.md` (64 rows).

## Commits

```
f255c8719 chore(09-25): owner go S25-2, upload made
c09059e7b docs(09-25): checkpoint at the S25-2 upload go
26dabd345 chore(09-25): S25-2 file list, wait for the owner's go, closing section
817ae6ea9 chore(09-25): step S25-1 run, outcome line of A, spend and G9A-9
570f68f8b chore(09-25): preflight S25-1 ok
ab4c34cfd chore(09-25): stop line in its registered form
20c06a0b9 chore(09-25): access, egress and the S25-1 estimate
d6abd8f40 chore(09-25): operations row of the read-only query
bbc0d909c chore(09-25): free readings of A, R9-B, R9-C and R9-P with the numbers file
c625f7e95 chore(09-25): resume point R25-2
26197d8ae chore(09-25): three pattern hashes before any count
7bb25a952 chore(09-25): G9A-1 pass after the helper fix; price file
5d449deb6 fix(09-25): phase9_checks export reads the 10-07 manifest key form
bd1520ac4 docs(09-25): checkpoint at the G9A-1 stop
5e8e84395 chore(09-25): inputs downloaded; stop at G9A-1, export helper cannot read the 10-07 manifest
f5636f7d7 chore(09-25): packages verified by the orchestrator
e7f9e3ac6 docs(09-25): checkpoint at the scratch package check
d062d0f7f chore(09-25): record branch start and registration before the package checkpoint
```

- Task 1: `d062d0f7f` (branch start, registration), `f5636f7d7` (packages verified).
- Task 2: `5e8e84395` (downloads, G9A-1 stop), `5d449deb6` (helper fix by quick session 261207-mkey, not this plan), `7bb25a952` (G9A-1 PASS, price file), pattern hashes, `c625f7e95` (resume point R25-2), `bbc0d909c` (free readings and numbers file).
- Task 3: estimate and access, `570f68f8b` (preflight), `817ae6ea9` (S25-1, outcome, spend), the S25-2 wait, and the upload commit.
- Scripts on `ops/orchestrator-briefs`: `eval-legal/phase-09/scripts/` at `7385dbf5e` (common, bm25 and providers copies; struct9, readings, simulate, fake, call, date_count.mts). The private pattern generator `make_patterns.py` holds patterns, so it is in the bucket only.

## Scratch environment

numpy 2.2.6, tiktoken 0.9.0, snowballstemmer 2.2.0 in a scratch venv. `packages verified: orchestrator (citing plan 10-07 ...)`. `npm ci --ignore-scripts` was used for `npx tsx` (R9-P).

## Outcome (verbatim)

- `A: not confirmed by the measurement`. A later planning run writes the build plans of A only on `A: confirmed` (G9A-8).
- `lead-in variant L2: no difference shown`
- `G9A-2: PASS (10792 of 10931)`; `A-citation need: 0.319, 0.487`
- Primary pair, RRF L1 minus RRF control, n 233: control misses 32, gained 0, lost 0. All seven type slices are present, and no interval is shown better or worse. Consistency: fresh control vectors against the stored ones, median cosine 1.0000.

## R9 lines

- `as_of: effective (24 of 26 items with version@1 in row R1)`; `asked version in the candidate set: 26 of 26`; `history vectors: shown better`; `R9-B registered values reproduced: yes`
- `references resolved: 15 of 27`; `reference leg ref_exact@1: no difference shown`; `reference leg Recall@10: no difference shown`; `R9-C registered values reproduced: yes`; `R9-C: report only; no gain is promised (D-11)`
- `proposal agreement: 4 of 26`; `false proposals: 32 of 267`

## Spend

`estimate total S25-1: $0.11`; `actual S25-1: $0.11` (USD 0.10526, 5,263,039 tokens reported); cap USD 2.00; `G9A-9: PASS`.

## Waits and stops

- Task 1 checkpoint: answered by the orchestrator (`packages verified`, citing plan 10-07).
- `plan 09-25 stopped: inputs`: the registered `export` could not read the 10-07 manifest's `key` form. Resumed after the helper fix `5d449deb6` (orchestrator, 2026-12-07T09:47Z).
- `waiting for the owner: go S25-2`, then `answered: go S25-2 (owner, 2026-12-07T10:10Z)`.

## Upload

`upload: made (17 files, owner go 2026-12-07T10:10)` to `eval-artifacts/legal-eval/09-25/` with `MANIFEST.json`. Round trip: 13 of 14 small files equal. The call log differs because it was still being appended during the upload.

## Operations rows (for the ledger)

64 rows = 64 logged calls, all on the legal pre-launch project (aa0159ea):
- `09-25 download`: 30 (storage list and GET)
- `09-25 read`: 1 (read-only `/database/query` for `created_at`)
- `09-25 upload`: 33 (prefix list, 18 uploads, 14 round-trip GETs)

No database write.

## Deviations

- The assignment named no environment variable for the plain reference. The session matched the proxy storage host's SHA-256 prefix locally and held the reference in its own process environment only.
- The stop line was shortened to its registered form `plan 09-25 stopped: inputs` before preflight, so that `exits` could pair it with the resume line.
- `struct9.unit_key` and the number/year parsing in `readings.py` contain two generic parsing expressions (article heading form, number/year). They are not tenant pattern files.
- R9-B: only the first evidence of a `point_in_time` item resolves at its date (plan 10-07 resolution), so the restricted rows' Recall@10 is bounded on multi-evidence items. This is stated in the record.

## Gates run

The Task 1 verify, the Task 2 verify (in full) and the Task 3 closing verify (in full) passed. Helper self-test OK. Fake mode passed `reading-a`, `reading-b`, `reading-c` and `reading-p`. No product, test, config or package path changed.
