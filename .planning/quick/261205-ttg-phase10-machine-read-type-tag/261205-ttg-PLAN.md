# Quick 261205-ttg: golden-review --machine-read reads the item type from its `type:` tag

Task: in `phase10_checks.py`, `check_machine_review` groups the draft by `item.get('type')`, but draft items carry the type
only as a `type:<name>` tag, so the G3-5 per-type reading sees one type (None). Derive the type from the tag when the
field is absent (field first). Failing test first in `test_phase10_checks.py`.

Scope: phase10_checks.py, test_phase10_checks.py, this record. No 10-GATES.md edit, no API, no DB.
Gate: `python3 -I checks/test_phase10_checks.py -v` all OK.
