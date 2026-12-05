---
quick_id: 261205-ttg
phase: quick
plan: 261205-ttg
subsystem: phase10-checks
status: complete
tags: [phase-10, golden, G3-5, amendment-1, check-helper]
key-files:
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/test_phase10_checks.py
decisions:
  - "An item's type is its `type` field when present, else the name of its first `type:<name>` tag, else None"
metrics:
  completed: 2026-12-05
---

# Quick 261205-ttg: machine-read per-type reading follows the `type:` tag

## Bug

`golden-review --machine-read` (and `golden-freeze --machine-read`, which calls it) built the type of each draft item from
`item.get('type')`. Items of `draft-checked.jsonl` carry the type only as a tag `type:<name>`, so all 677 items fell into one
type (None) and the G3-5 per-type 10% machine-error reading could only ever read the whole draft as one group.

## Fix

New helper `item_type(item)`: the `type` field first, else the first `type:<name>` tag. `check_machine_review` uses it.
This was the only place in the machine-read mode that groups by type (machine-review.jsonl lines carry `type` but the
reading is keyed on the draft's types, as before).

Reviewer mode (`--returned`, `golden_review_returned`) does not group by type at all (it counts marks that belong to a draft
item), so it has no such issue; nothing changed there. `golden-freeze` groups nothing by type either. The other
`get('type')` at `cmd_miss_causes` reads miss lines, not draft items, and is unrelated.

## Tests

- RED (c1d2293e): `test_type_from_tag_only_counts_per_type` failed with `differs from the machine-read file (high (None))`.
- Added also `test_type_from_tag_only_wrong_reading_fails` and `test_type_field_wins_over_tag` (field beats tag).
- Gate: `python3 -I checks/test_phase10_checks.py -v`: 50 tests, OK (47 before plus 3 new).

## Deferred

None.
