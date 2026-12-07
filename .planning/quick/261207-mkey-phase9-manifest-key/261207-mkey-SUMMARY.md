# Quick 261207-mkey: phase9_checks export reads the 10-07 manifest key form

Stop answered: 09-25 G9A-1 (`09-25-CHECKPOINT.md`).

- `checks/phase9_checks.py` `manifest_entries()` now also reads `key` (after `name`, `path`, `file`) and strips the leading `legal-eval/10-07/` (`EXPORT_KEY_PREFIX`), keeping the subdirectory, so `exp2/x`, `exp3/x` and `preflight/x` stay distinct. Matching stays on the relative path; the basename fallback still applies only when a basename is unique.
- `checks/test_phase9_checks.py` `ExportTest`: key-form manifest with a basename repeated across `exp2/`, `exp3/`, `preflight/` passes; a file holding another subdirectory's bytes fails on its relative path; the legacy `path`/`file` forms still pass. Synthetic neutral data only. The two key-form tests fail on the old helper.
- Untouched: thresholds, specs, other checks, `GATE_AMENDMENTS` (this is a helper defect fix under V9-1, not a 09-GATES.md amendment).

Results: `python3 -m unittest test_phase9_checks` 101 tests OK; `plan_index_check.py --self-test` ok.
