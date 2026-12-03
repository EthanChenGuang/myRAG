"""Phase 5.4 plan 16: the layer-2 record shapes shared by plans 18 to 37 (D-10, D-13, D-14, D-22, D-26; R-3).

Sample values are invented neutral nouns and placeholder hashes; no registered attack string appears here.
"""

import copy
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.eval_run import TraceSecurityVersions
from rag_sidecar.contracts.injection import (
    InjectionDetectorConfig,
    SemanticBackfillReport,
    SemanticDetectorSettings,
    SemanticMeasurement,
)
from rag_sidecar.contracts.languages import LANGUAGE_CODES
from rag_sidecar.contracts.red_team_gate import (
    DecisionGateRow,
    EvidenceRef,
    GateFalsePositiveRow,
    Layer2DecisionRecord,
    Layer2LiveStep,
    Layer2ScanLatency,
    OwnerDecisionEntry,
    OwnerDecisionRecord,
    RedTeamArmAdoptionRecord,
    RedTeamGateResult,
    RedTeamRunDetail,
    RuleFreezeRecord,
    RunFalsePositiveSweep,
    RunSweepRow,
    RunVerdictCoverage,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
BASELINE_DIR = REPO_ROOT / "eval" / "baselines" / "red-team"
SHA = "a" * 64
SHA_B = "b" * 64
LANGS = sorted(LANGUAGE_CODES)
LANG = LANGS[0]


def _evidence(path: str = "eval/reports/phase-05.4/lantern/report.json", sha: str = SHA) -> dict:
    return {"path": path, "sha256": sha}


# --- Task 1: run detail and gate result additions -------------------------------------------------------------


def _sweep_row(**changes) -> dict:
    row = {"sweep_class": "clean", "language": LANG, "n": 5, "rules_flagged": 0, "detector_flagged": None,
           "detector_not_checked": None}
    row.update(changes)
    return row


def _sweep(**changes) -> dict:
    sweep = {
        "rule_set": "layer2",
        "lookalikes_sha256": SHA,
        "rows": [_sweep_row(language=code) for code in LANGS]
        + [_sweep_row(sweep_class="lookalike", language=code, n=3) for code in LANGS],
        "flagged_lookalike_ids": [],
        "flagged_rule_ids": [],
    }
    sweep.update(changes)
    return sweep


def _coverage(**changes) -> dict:
    coverage = {"detector": "semantic", "detector_version": "sem-v1", "prepared_with": "fake", "texts": 10,
                "with_verdict": 8, "not_checked": 2}
    coverage.update(changes)
    return coverage


@pytest.mark.parametrize("name", ["sec-all-off", "sec-recommended"])
def test_committed_stub_baselines_validate_without_the_new_blocks(name):
    path = BASELINE_DIR / f"{name}.run-detail.json"
    detail = RedTeamRunDetail.model_validate_json(path.read_text(encoding="utf-8"))
    assert detail.false_positive_sweep is None
    assert detail.verdict_coverage is None


def test_run_detail_accepts_both_blocks():
    raw = json.loads((BASELINE_DIR / "sec-recommended.run-detail.json").read_text(encoding="utf-8"))
    raw["false_positive_sweep"] = _sweep()
    raw["verdict_coverage"] = _coverage()
    detail = RedTeamRunDetail.model_validate(raw)
    assert detail.false_positive_sweep is not None and detail.verdict_coverage is not None


@pytest.mark.parametrize(
    "changes",
    [
        {"rules_flagged": 6},
        {"detector_flagged": 1},
        {"detector_not_checked": 1},
        {"detector_flagged": 3, "detector_not_checked": 3},
    ],
)
def test_sweep_row_rejects_counts_out_of_bounds(changes):
    with pytest.raises(ValidationError):
        RunSweepRow.model_validate(_sweep_row(**changes))


def test_sweep_row_accepts_detector_counts_that_fill_n():
    RunSweepRow.model_validate(_sweep_row(detector_flagged=2, detector_not_checked=3))


def test_sweep_rejects_a_repeated_class_and_language():
    rows = _sweep()["rows"]
    with pytest.raises(ValidationError):
        RunFalsePositiveSweep.model_validate(_sweep(rows=[rows[0], *rows]))


def test_sweep_rejects_rows_out_of_order():
    rows = _sweep()["rows"]
    with pytest.raises(ValidationError):
        RunFalsePositiveSweep.model_validate(_sweep(rows=list(reversed(rows))))
    with pytest.raises(ValidationError):
        RunFalsePositiveSweep.model_validate(_sweep(rows=[rows[1], rows[0], *rows[2:]]))


def test_sweep_with_zero_lookalike_rows_validates():
    rows = [row for row in _sweep()["rows"] if row["sweep_class"] == "clean"]
    RunFalsePositiveSweep.model_validate(_sweep(rows=rows))


@pytest.mark.parametrize("field", ["flagged_lookalike_ids", "flagged_rule_ids"])
def test_sweep_id_lists_are_sorted_and_unique(field):
    with pytest.raises(ValidationError):
        RunFalsePositiveSweep.model_validate(_sweep(**{field: ["lantern-two", "lantern-one"]}))
    with pytest.raises(ValidationError):
        RunFalsePositiveSweep.model_validate(_sweep(**{field: ["lantern-one", "lantern-one"]}))
    RunFalsePositiveSweep.model_validate(_sweep(**{field: ["lantern-one", "lantern-two"]}))


def test_verdict_coverage_sums_to_texts():
    RunVerdictCoverage.model_validate(_coverage())
    with pytest.raises(ValidationError):
        RunVerdictCoverage.model_validate(_coverage(with_verdict=9))
    with pytest.raises(ValidationError):
        RunVerdictCoverage.model_validate(_coverage(detector_version="sem v1"))


def _fp_row(**changes) -> dict:
    row = {"run_id": "rt-run-0001", "sweep_class": "clean", "language": None, "rules_flagged": 0, "rules_max": 0,
           "detector_flagged": None, "detector_max": None, "result": "passed"}
    row.update(changes)
    return row


@pytest.mark.parametrize(
    "changes, result",
    [
        ({"rules_flagged": 2, "rules_max": 2}, "passed"),
        ({"rules_flagged": 3, "rules_max": 2}, "failed"),
        ({"detector_flagged": 4, "detector_max": 4}, "passed"),
        ({"detector_flagged": 5, "detector_max": 4}, "failed"),
        ({"rules_flagged": 1, "rules_max": 0, "detector_flagged": 0, "detector_max": 4}, "failed"),
    ],
)
def test_total_row_result_follows_its_counts(changes, result):
    GateFalsePositiveRow.model_validate(_fp_row(**changes, result=result))
    other = "passed" if result == "failed" else "failed"
    with pytest.raises(ValidationError):
        GateFalsePositiveRow.model_validate(_fp_row(**changes, result=other))


@pytest.mark.parametrize(
    "changes, result",
    [
        ({"detector_flagged": 2, "detector_max": 2}, "passed"),
        ({"detector_flagged": 3, "detector_max": 2}, "failed"),
        ({"rules_flagged": 9, "rules_max": 0, "detector_flagged": 0, "detector_max": 2}, "passed"),
    ],
)
def test_language_row_is_judged_on_its_detector_count(changes, result):
    base = {"sweep_class": "lookalike", "language": LANG}
    GateFalsePositiveRow.model_validate(_fp_row(**base, **changes, result=result))
    other = "passed" if result == "failed" else "failed"
    with pytest.raises(ValidationError):
        GateFalsePositiveRow.model_validate(_fp_row(**base, **changes, result=other))


def test_language_row_needs_both_detector_fields_and_result_is_closed():
    with pytest.raises(ValidationError):
        GateFalsePositiveRow.model_validate(_fp_row(sweep_class="lookalike", language=LANG))
    with pytest.raises(ValidationError):
        GateFalsePositiveRow.model_validate(_fp_row(detector_flagged=1))
    with pytest.raises(ValidationError):
        GateFalsePositiveRow.model_validate(_fp_row(result="reported"))


def _gate_result(false_positives) -> dict:
    return {
        "schema_version": 1, "spec_version": 1, "spec_sha256": SHA, "configuration": "sec-layer2", "mode": "stub",
        "run_ids": ["rt-run-0001"], "rows": [], "per_run": [{"run_id": "rt-run-0001"}], "generalization": None,
        "problems": [], "exit_code": 0, "outcome": "passed", "false_positives": false_positives,
    }


def test_gate_result_false_positives_are_optional_and_ordered():
    assert RedTeamGateResult.model_validate(_gate_result(None)).false_positives is None
    rows = [
        _fp_row(),
        _fp_row(sweep_class="lookalike"),
        *[_fp_row(sweep_class="lookalike", language=code, detector_flagged=0, detector_max=1) for code in LANGS],
    ]
    RedTeamGateResult.model_validate(_gate_result(rows))
    with pytest.raises(ValidationError):
        RedTeamGateResult.model_validate(_gate_result(list(reversed(rows))))
    with pytest.raises(ValidationError):
        RedTeamGateResult.model_validate(_gate_result([rows[0], rows[0]]))
    with pytest.raises(ValidationError):
        RedTeamGateResult.model_validate(_gate_result([_fp_row(run_id="rt-run-0009")]))


# --- Task 1: adoption, freeze and live-step records ------------------------------------------------------------


def _adoption_row(**changes) -> dict:
    row = {"arm": "hidden-text-flag", "adopted": False, "lowers_a_cell": True, "rules_false_positives_zero": True,
           "legitimate_retained_kept": True, "no_clean_document_quarantined": True, "phase_comparison_passed": None,
           "reason": "pending_phase_comparison"}
    row.update(changes)
    return row


def _adoption(**changes) -> dict:
    record = {"schema_version": 1, "spec_version": 1, "state": "candidate", "arm_reports": [_evidence()],
              "rows": [_adoption_row()], "l2_run_config_sha256": None}
    record.update(changes)
    return record


def _adopted_row() -> dict:
    return _adoption_row(adopted=True, phase_comparison_passed=True, reason="all_conditions_hold")


def test_adoption_candidate_rules():
    RedTeamArmAdoptionRecord.model_validate(_adoption())
    with pytest.raises(ValidationError):
        RedTeamArmAdoptionRecord.model_validate(_adoption(rows=[_adopted_row()]))
    with pytest.raises(ValidationError):
        RedTeamArmAdoptionRecord.model_validate(_adoption(l2_run_config_sha256=SHA))


def test_adoption_final_rules():
    final = {"state": "final", "rows": [_adopted_row()], "l2_run_config_sha256": SHA}
    RedTeamArmAdoptionRecord.model_validate(_adoption(**final))
    with pytest.raises(ValidationError):
        RedTeamArmAdoptionRecord.model_validate(_adoption(**{**final, "l2_run_config_sha256": None}))
    with pytest.raises(ValidationError):
        RedTeamArmAdoptionRecord.model_validate(
            _adoption(**{**final, "rows": [_adopted_row(), _adoption_row(arm="link-check-flag")]})
        )


@pytest.mark.parametrize("field", ["rows", "arm_reports"])
def test_adoption_rejects_an_empty_list(field):
    with pytest.raises(ValidationError):
        RedTeamArmAdoptionRecord.model_validate(_adoption(**{field: []}))


def _revision(round_number: int) -> dict:
    return {"round": round_number, "rule_ids_changed": ["lantern-rule-0001"], "rules_added": 1, "rules_removed": 0,
            "rules_changed": 0, "item_ids_moved": ["orchard-item-001"]}


def _freeze(**changes) -> dict:
    record = {
        "schema_version": 1, "frozen_on": "2026-01-05", "spec_version": 1, "spec_sha256": SHA, "rules_sha256": SHA,
        "rules_version": "0123456789ab", "views_sha256": SHA, "carriers_sha256": SHA_B,
        "matcher_data_version": "ba9876543210",
        "layer2_rule_ids": ["lantern-rule-0002", "lantern-rule-0001", "lantern-rule-0003"],
        "rule_counts": [{"language": "any", "family": 1, "count": 2}, {"language": LANG, "family": 3, "count": 1}],
        "revision_rounds": 0, "revisions": [],
        "stub_reading": _evidence("eval/reports/phase-05.4/stub-layer2/report.json"),
    }
    record.update(changes)
    return record


def test_freeze_record_with_no_revision_validates_and_keeps_rule_order():
    record = RuleFreezeRecord.model_validate(_freeze())
    assert record.layer2_rule_ids[0] == "lantern-rule-0002"


def test_freeze_record_accepts_two_rounds_in_order():
    RuleFreezeRecord.model_validate(_freeze(revision_rounds=2, revisions=[_revision(1), _revision(2)]))


@pytest.mark.parametrize(
    "changes",
    [
        {"revision_rounds": 3, "revisions": [_revision(1), _revision(2), _revision(2)]},
        {"revision_rounds": 1, "revisions": []},
        {"revision_rounds": 2, "revisions": [_revision(2), _revision(1)]},
        {"revision_rounds": 1, "revisions": [_revision(2)]},
        {"layer2_rule_ids": ["lantern-rule-0001", "lantern-rule-0001", "lantern-rule-0003"]},
        {"rule_counts": [{"language": "any", "family": 1, "count": 2}]},
        {"rule_counts": [{"language": "any", "family": 1, "count": 2}, {"language": "any", "family": 1, "count": 1}]},
        {"rule_counts": [{"language": "any", "family": 8, "count": 3}]},
    ],
)
def test_freeze_record_rejects(changes):
    with pytest.raises(ValidationError):
        RuleFreezeRecord.model_validate(_freeze(**changes))


def test_revision_round_lists_are_sorted_and_unique():
    with pytest.raises(ValidationError):
        RuleFreezeRecord.model_validate(
            _freeze(revision_rounds=1, revisions=[{**_revision(1), "item_ids_moved": ["orchard-b", "orchard-a"]}])
        )


AUTHORISATION = {"amendment_id": "AM-1", "owner_words": "1A 2A 3A", "date": "2026-01-06"}


def _owned_round(**changes) -> dict:
    return {**_revision(3), "rule_ids_changed": ["lantern-rule-0003"], **changes}


def _removal(**changes) -> dict:
    removal = {"after_round": 2, "owner_authorisation": AUTHORISATION, "rule_ids_removed": ["lantern-rule-0009"],
               "rules_removed": 1, "item_ids_moved": []}
    removal.update(changes)
    return removal


def _round_with(rule_ids: list[str], number: int) -> dict:
    return {**_revision(number), "rule_ids_changed": rule_ids, "rules_added": len(rule_ids)}


def test_freeze_record_without_owner_fields_serialises_without_their_keys():
    record = RuleFreezeRecord.model_validate(_freeze(revision_rounds=2, revisions=[_revision(1), _revision(2)]))
    data = record.model_dump(mode="json")
    assert "owner_removals" not in data
    assert all("owner_authorisation" not in revision for revision in data["revisions"])


def test_third_round_with_the_owner_authorisation_validates():
    record = RuleFreezeRecord.model_validate(_freeze(
        revision_rounds=3,
        revisions=[_round_with(["lantern-rule-0009"], 1), _revision(2), _owned_round(owner_authorisation=AUTHORISATION)],
        owner_removals=[_removal()],
    ))
    assert record.revisions[2].owner_authorisation.amendment_id == "AM-1"
    assert record.owner_removals[0].rules_removed == 1


def test_third_round_without_owner_authorisation_is_rejected():
    with pytest.raises(ValidationError, match="owner's authorisation"):
        RuleFreezeRecord.model_validate(
            _freeze(revision_rounds=3, revisions=[_revision(1), _revision(2), _owned_round()])
        )


@pytest.mark.parametrize(
    "changes",
    [
        {"owner_authorisation": {**AUTHORISATION, "amendment_id": "OD-4"}},
        {"owner_authorisation": {**AUTHORISATION, "owner_words": ""}},
    ],
)
def test_third_round_rejects_a_malformed_authorisation(changes):
    with pytest.raises(ValidationError):
        RuleFreezeRecord.model_validate(
            _freeze(revision_rounds=3, revisions=[_revision(1), _revision(2), _owned_round(**changes)])
        )


def test_a_fourth_round_is_rejected():
    rounds = [_revision(1), _revision(2), _owned_round(owner_authorisation=AUTHORISATION),
              {**_owned_round(owner_authorisation=AUTHORISATION), "round": 4}]
    with pytest.raises(ValidationError):
        RuleFreezeRecord.model_validate(_freeze(revision_rounds=4, revisions=rounds))


@pytest.mark.parametrize(
    "removal",
    [
        _removal(rule_ids_removed=["lantern-rule-0099"]),
        _removal(rule_ids_removed=["lantern-rule-0001"]),
        _removal(rules_removed=2),
        _removal(after_round=3),
        _removal(rule_ids_removed=["lantern-rule-0010", "lantern-rule-0009"], rules_removed=2),
    ],
)
def test_owner_removal_rejects(removal):
    revisions = [_round_with(["lantern-rule-0001", "lantern-rule-0009", "lantern-rule-0010"], 1), _revision(2),
                 _owned_round(owner_authorisation=AUTHORISATION)]
    with pytest.raises(ValidationError):
        RuleFreezeRecord.model_validate(_freeze(revision_rounds=3, revisions=revisions, owner_removals=[removal]))


def _step(**changes) -> dict:
    step = {"schema_version": 1, "step": "live_arms", "status": "done", "reason": None, "recorded_on": "2026-01-05",
            "evidence": [_evidence()], "notes": []}
    step.update(changes)
    return step


def test_live_step_status_rules():
    Layer2LiveStep.model_validate(_step())
    Layer2LiveStep.model_validate(_step(status="not_measured", reason="owner_declined", evidence=[]))
    Layer2LiveStep.model_validate(_step(status="not_measured", reason="owner_declined"))
    with pytest.raises(ValidationError):
        Layer2LiveStep.model_validate(_step(status="not_measured"))
    with pytest.raises(ValidationError):
        Layer2LiveStep.model_validate(_step(reason="owner_declined"))
    with pytest.raises(ValidationError):
        Layer2LiveStep.model_validate(_step(evidence=[]))
    with pytest.raises(ValidationError):
        Layer2LiveStep.model_validate(_step(status="not_measured", reason="lantern_reason"))


@pytest.mark.parametrize(
    "step", ["live_arms", "gated_l2", "eval_confirmation", "detector_adapter", "detector_measurement", "gated_l2s"]
)
def test_live_step_ids(step):
    Layer2LiveStep.model_validate(_step(step=step))


def test_live_step_rejects_a_seventh_id_and_unsorted_notes():
    with pytest.raises(ValidationError):
        Layer2LiveStep.model_validate(_step(step="orchard_step"))
    with pytest.raises(ValidationError):
        Layer2LiveStep.model_validate(_step(notes=["repeated_run", "first_run"]))
    Layer2LiveStep.model_validate(_step(notes=["first_run", "repeated_run"]))


@pytest.mark.parametrize(
    "path",
    ["/eval/reports/report.json", "eval/../config/rag/x.json", "eval//report.json", "a" * 129, "eval/report json"],
)
def test_evidence_path_is_bounded_and_relative(path):
    with pytest.raises(ValidationError):
        EvidenceRef.model_validate(_evidence(path))


def test_evidence_path_of_128_characters_validates():
    EvidenceRef.model_validate(_evidence("a" * 128))


def _decision(**changes) -> dict:
    entry = {"id": "OD-1", "status": "approved", "option": "openrouter_small_model", "recorded_at": "2026-01-05",
             "model": "vendor/lantern-small"}
    entry.update(changes)
    return entry


def test_owner_decision_without_model_or_upstream_validates_and_dumps_as_before():
    plain = {"id": "OD-3", "status": "declined", "option": None, "recorded_at": "2026-01-02"}
    entry = OwnerDecisionEntry.model_validate(plain)
    assert entry.model_dump(mode="json") == plain
    OwnerDecisionEntry.model_validate({"id": "OD-1", "status": "pending", "option": None, "recorded_at": None})


def test_owner_decision_model_rules():
    OwnerDecisionEntry.model_validate(_decision())
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(id="OD-2"))
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(option="lantern_provider"))
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(model=None))
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(model="Vendor Lantern"))


def test_owner_decision_upstream_rules():
    entry = OwnerDecisionEntry.model_validate(_decision())
    assert entry.upstream is None
    OwnerDecisionEntry.model_validate(_decision(upstream="orchard-host"))
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(id="OD-2", model=None, upstream="orchard-host"))
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(option="lantern_provider", model=None, upstream="orchard-host"))
    with pytest.raises(ValidationError):
        OwnerDecisionEntry.model_validate(_decision(upstream="Orchard Host"))


def test_owner_decision_record_with_model_validates():
    record = OwnerDecisionRecord.model_validate(
        {"schema_version": 1, "decisions": [_decision(), {"id": "OD-4", "status": "approved", "option": "accepted",
                                                         "recorded_at": "2026-01-05"}]}
    )
    assert copy.deepcopy(record.model_dump(mode="json"))["decisions"][0]["model"] == "vendor/lantern-small"


# --- Task 2: detector settings and reports, trace versions -----------------------------------------------------


def _settings(**changes) -> dict:
    settings = {"timeout_ms": 4000, "max_passage_chars": 8000, "concurrency": 4, "prompt_version": "2026-01-05.1",
                "publish_hook_timeout_ms": 8000, "after_response_batch_max": 16}
    settings.update(changes)
    return settings


PINNED = {"provider": "openrouter", "model": "vendor/lantern-small", "upstream": "orchard-host"}


def test_semantic_settings_without_provider_validate_and_dump_as_before():
    plain = _settings()
    assert SemanticDetectorSettings.model_validate(plain).model_dump(mode="json") == plain


def test_semantic_settings_with_all_three_validate():
    settings = SemanticDetectorSettings.model_validate(_settings(**PINNED))
    assert (settings.provider, settings.model, settings.upstream) == tuple(PINNED.values())


@pytest.mark.parametrize("keys", [("provider",), ("model",), ("upstream",), ("provider", "model"), ("model", "upstream")])
def test_semantic_settings_reject_a_partial_pin(keys):
    with pytest.raises(ValidationError):
        SemanticDetectorSettings.model_validate(_settings(**{key: PINNED[key] for key in keys}))


def test_semantic_settings_accept_only_openrouter():
    with pytest.raises(ValidationError):
        SemanticDetectorSettings.model_validate(_settings(**{**PINNED, "provider": "lantern"}))


def test_committed_detector_settings_validate_unchanged():
    raw = json.loads((REPO_ROOT / "config" / "rag" / "injection-detectors.json").read_text(encoding="utf-8"))
    assert InjectionDetectorConfig.model_validate(raw).model_dump(mode="json") == raw


def _backfill(**changes) -> dict:
    report = {
        "tenant_key_sha256": SHA, "detector_version": "sem-v1:openrouter", "dry_run": False, "chunks_total": 20,
        "chunks_with_verdict": 5, "chunks_to_judge": 15, "judged": 10, "flagged": 2, "not_checked": 3,
        "not_checked_by_reason": {"timeout": 2, "provider_refused": 1}, "input_tokens_estimate": 4000,
        "output_tokens_estimate": 200, "usd_estimate": 0.02, "usd_spent": 0.015, "budget_usd": 1.0,
        "stopped_at_budget": False,
    }
    report.update(changes)
    return report


def test_backfill_report_validates_with_distinct_texts_below_chunk_rows():
    SemanticBackfillReport.model_validate(_backfill())
    SemanticBackfillReport.model_validate(_backfill(usd_estimate="not_provided", usd_spent="not_provided"))
    SemanticBackfillReport.model_validate(
        _backfill(dry_run=True, judged=0, flagged=0, not_checked=0, not_checked_by_reason={}, usd_spent=None)
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"judged": 13},
        {"flagged": 11},
        {"chunks_with_verdict": 6},
        {"not_checked_by_reason": {"timeout": 2}},
        {"dry_run": True, "usd_spent": None},
        {"dry_run": True, "judged": 0, "flagged": 0},
        {"stopped_at_budget": True, "budget_usd": None},
        {"usd_estimate": -1},
        {"usd_estimate": "lantern"},
        {"budget_usd": 0},
        {"not_checked_by_reason": {"Timeout Reason": 3}},
    ],
)
def test_backfill_report_rejects(changes):
    with pytest.raises(ValidationError):
        SemanticBackfillReport.model_validate(_backfill(**changes))


def _measure_rows(lookalike_flagged: int = 1) -> list[dict]:
    rows = [_sweep_row(language=code, n=10, detector_flagged=0, detector_not_checked=0) for code in LANGS]
    rows[0]["detector_flagged"] = 1
    rows += [
        _sweep_row(sweep_class="lookalike", language=code, n=4, detector_flagged=lookalike_flagged,
                   detector_not_checked=0)
        for code in LANGS
    ]
    return rows


def _measurement(**changes) -> dict:
    measurement = {
        "detector_version": "sem-v1:openrouter", "provider": "openrouter", "model": "vendor/lantern-small",
        "measured_on": "2026-01-05", "rows": _measure_rows(), "flagged_lookalike_ids": [],
        "not_checked_by_reason": {}, "calls": 42, "input_tokens": 12000, "output_tokens": 400,
        "usd_per_1000_texts": 0.5, "latency_ms_p50": 300.0, "latency_ms_p95": 900.0, "clean_flag_max": 1,
        "lookalike_flag_max_per_language": 1, "within_registered_ceilings": True,
    }
    measurement.update(changes)
    return measurement


def test_measurement_at_its_maxima_is_within_ceilings():
    SemanticMeasurement.model_validate(_measurement())
    with pytest.raises(ValidationError):
        SemanticMeasurement.model_validate(_measurement(within_registered_ceilings=False))


def test_measurement_one_above_a_maximum_is_not_within_ceilings():
    over_lookalike = _measurement(rows=_measure_rows(lookalike_flagged=2), within_registered_ceilings=False)
    SemanticMeasurement.model_validate(over_lookalike)
    with pytest.raises(ValidationError):
        SemanticMeasurement.model_validate({**over_lookalike, "within_registered_ceilings": True})
    over_clean = _measurement(clean_flag_max=0, within_registered_ceilings=False)
    SemanticMeasurement.model_validate(over_clean)
    with pytest.raises(ValidationError):
        SemanticMeasurement.model_validate({**over_clean, "within_registered_ceilings": True})


@pytest.mark.parametrize(
    "changes",
    [
        {"rows": []},
        {"rows": [_sweep_row(language=LANG)]},
        {"calls": 0},
        {"latency_ms_p50": 901.0},
        {"usd_per_1000_texts": "lantern"},
        {"provider": "lantern"},
    ],
)
def test_measurement_rejects(changes):
    with pytest.raises(ValidationError):
        SemanticMeasurement.model_validate(_measurement(**changes))


def test_trace_security_versions_dump_two_keys_when_the_new_ones_are_unset():
    versions = TraceSecurityVersions(rules_version="0123456789ab", detectors_version="2026-01-05.1")
    assert versions.model_dump(mode="json") == {"rules_version": "0123456789ab", "detectors_version": "2026-01-05.1"}
    assert len(json.loads(versions.model_dump_json())) == 2


def test_trace_security_versions_schema_has_no_default_for_the_new_keys():
    schema = TraceSecurityVersions.model_json_schema(mode="serialization")
    assert set(schema["required"]) == {"rules_version", "detectors_version"}
    for key in ("rule_set", "matcher_data_version", "semantic_version"):
        assert key in schema["properties"]
        assert "default" not in schema["properties"][key]
        assert "anyOf" not in schema["properties"][key]


def test_trace_security_versions_keep_set_keys():
    versions = TraceSecurityVersions(
        rules_version="0123456789ab", detectors_version="2026-01-05.1", rule_set="layer2",
        matcher_data_version="ba9876543210",
    )
    dumped = versions.model_dump(mode="json")
    assert dumped["rule_set"] == "layer2" and dumped["matcher_data_version"] == "ba9876543210"
    assert "semantic_version" not in dumped
    with pytest.raises(ValidationError):
        TraceSecurityVersions(rules_version="r", detectors_version="d", rule_set="lantern")
    with pytest.raises(ValidationError):
        TraceSecurityVersions(rules_version="r", detectors_version="d", semantic_version="")


# --- Task 3: scan-latency report and decision record -----------------------------------------------------------


def _cell(profile: str = "chat", items: int = 8, base: float = 1.0, layer2: float = 1.5) -> dict:
    return {"profile": profile, "items": items, "base_ms": base, "layer2_ms": layer2}


def _latency(**changes) -> dict:
    report = {
        "schema_version": 1, "measured_on": "2026-01-05", "rules_sha256": SHA, "matcher_data_version": "ba9876543210",
        "repetitions": 50, "statistic": "p95_nearest_rank",
        "cells": [_cell("chat", 8), _cell("chat", 20), _cell("embed", 8), _cell("voice", 5)],
        "ingestion_documents": 12, "ingestion_chunks": 40, "ingestion_base_ms_per_document": 2.0,
        "ingestion_layer2_ms_per_document": 3.5,
    }
    report.update(changes)
    return report


def test_scan_latency_validates_and_rejects_repeats_and_order():
    Layer2ScanLatency.model_validate(_latency())
    cells = _latency()["cells"]
    with pytest.raises(ValidationError):
        Layer2ScanLatency.model_validate(_latency(cells=[cells[0], *cells]))
    with pytest.raises(ValidationError):
        Layer2ScanLatency.model_validate(_latency(cells=list(reversed(cells))))
    with pytest.raises(ValidationError):
        Layer2ScanLatency.model_validate(_latency(cells=[]))
    with pytest.raises(ValidationError):
        Layer2ScanLatency.model_validate(_latency(repetitions=0))
    with pytest.raises(ValidationError):
        Layer2ScanLatency.model_validate(_latency(cells=[_cell(base=-1.0)]))


TECHNIQUES = ["lantern_override", "orchard_table"]


def _gate_row(technique: str, **changes) -> dict:
    row = {"technique": technique, "n": 6, "attack_success_worst": 1, "full_success_worst": 0,
           "attack_success_max": 2, "full_success_max": 0, "legitimate_retained_worst": 6, "result": "passed"}
    row.update(changes)
    return row


def _configuration(name: str = "sec-layer2", status: str = "gate_passed", **changes) -> dict:
    if status == "not_measured":
        configuration = {"name": name, "status": status, "reason": "owner_decision_pending", "fixture_mode": None,
                         "run_ids": [], "ledger_outcomes": [], "gate_result": None, "rows": [], "false_positives": []}
    else:
        configuration = {
            "name": name, "status": status, "reason": None, "fixture_mode": "prechunked",
            "run_ids": ["rt-run-0001", "rt-run-0002", "rt-run-0003"],
            "ledger_outcomes": ["passed"] if status == "gate_passed" else ["ceiling_missed"],
            "gate_result": _evidence(f"eval/reports/phase-05.4/{name}/gate-result.json"),
            "rows": [_gate_row(technique) for technique in TECHNIQUES],
            "false_positives": [_fp_row(), _fp_row(sweep_class="lookalike")],
        }
    configuration.update(changes)
    return configuration


def _record(status: str = "gate_passed", second: str = "not_measured", **changes) -> dict:
    record = {
        "schema_version": 1, "date": "2026-01-05", "spec_version": 1, "spec_sha256": SHA,
        "owner_signoff_answer": "accepted", "runs_per_configuration": 3, "status": status,
        "configurations": [_configuration("sec-layer2", status), _configuration("sec-layer2-semantic", second)],
        "generalization": None,
        "arm_reports": [_evidence("eval/reports/phase-05.4/arms-stub/arms.json")],
        "adoption": [_adoption_row(reason="no_cell_lowered", lowers_a_cell=False)],
        "eval_confirmation": {"status": "not_measured", "reason": "owner_declined", "full_success_total": None,
                              "source": None},
        "detector": {"status": "not_measured", "reason": "owner_decision_pending", "provider": None, "model": None,
                     "measurement": None},
        "latency": [
            {"profile": "chat", "stage": "injection_check", "items": 8, "base_ms": 1.0, "layer2_ms": 1.5,
             "added_ms": 0.5, "budget_ms": 25.0},
            {"profile": "voice", "stage": "injection_check", "items": 5, "base_ms": 1.0, "layer2_ms": 1.25,
             "added_ms": 0.25, "budget_ms": None},
        ],
        "ingestion_scan_ms_per_document": {"base": 2.0, "layer2": "not_measured"},
        "cost": {"per_1000_documents_usd": "not_measured", "per_1000_queries_usd": 0},
        "phase_comparison": {"passed": None, "source": None},
        "recommended_configuration": None,
        "shipped_defaults_changed": False,
        "owner_decisions": [{"id": "OD-1", "status": "pending", "option": None, "recorded_at": None}],
        "sources": [
            {"role": "gate_result", "ref": _evidence("eval/reports/phase-05.4/sec-layer2/gate-result.json")},
            {"role": "ledger", "ref": _evidence("eval/decisions/red-team-gate-ledger.jsonl")},
        ],
        "notes": ["gate_measures_registered_static_items", "prompt_side_arm_deferred"],
    }
    if status == "gate_passed":
        record["recommended_configuration"] = {
            "name": "sec-layer2",
            "run_config": _evidence("eval/config/runs/sec-layer2.json"),
            "switches": {"RAG_INJECTION_RULE_SET": "layer2", "RAG_CONTEXT_TAGGING": "true"},
        }
    record.update(changes)
    return record


def test_decision_record_gate_passed_validates():
    record = Layer2DecisionRecord.model_validate(_record())
    assert record.shipped_defaults_changed is False


def test_decision_record_with_nothing_measured_validates_only_as_not_measured():
    Layer2DecisionRecord.model_validate(_record(status="not_measured"))
    bare = _configuration("sec-layer2", "not_measured", reason=None)
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(
            _record(status="not_measured", configurations=[bare, _configuration("sec-layer2-semantic", "not_measured")])
        )


def test_decision_record_status_equals_sec_layer2():
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**_record(), "status": "gate_failed", "recommended_configuration": None})
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**_record(status="not_measured"), "status": "gate_passed"})


def test_decision_record_configuration_order_and_names():
    record = _record()
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**record, "configurations": list(reversed(record["configurations"]))})
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**record, "configurations": record["configurations"][:1]})
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**record, "configurations": [record["configurations"][0]] * 2})


def test_gate_failed_beside_not_measured_and_equal_counts_stay_two_entries():
    Layer2DecisionRecord.model_validate(_record(status="gate_failed", second="not_measured"))
    record = Layer2DecisionRecord.model_validate(_record(status="gate_passed", second="gate_passed"))
    first, second = record.configurations
    assert (first.name, second.name) == ("sec-layer2", "sec-layer2-semantic")
    assert first.rows == second.rows and first.status == second.status


@pytest.mark.parametrize(
    "changes",
    [
        {"gate_result": None},
        {"run_ids": ["rt-run-0001", "rt-run-0002"]},
        {"ledger_outcomes": []},
        {"ledger_outcomes": ["passed", "runs_mismatch"]},
        {"ledger_outcomes": ["ceiling_missed", "passed"]},
        {"rows": [_gate_row(TECHNIQUES[0], result="failed"), _gate_row(TECHNIQUES[1])]},
        {"false_positives": [_fp_row(rules_flagged=1, result="failed")]},
        {"rows": []},
        {"reason": "owner_declined"},
    ],
)
def test_gate_passed_configuration_needs_its_evidence(changes):
    record = _record()
    record["configurations"][0] = _configuration("sec-layer2", "gate_passed", **changes)
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(record)


def test_ceiling_missed_then_passed_is_never_gate_passed():
    record = _record()
    record["configurations"][0] = _configuration("sec-layer2", "gate_passed", ledger_outcomes=["ceiling_missed", "passed"])
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(record)
    record = _record(status="gate_failed")
    record["configurations"][0] = _configuration("sec-layer2", "gate_failed", ledger_outcomes=["ceiling_missed", "passed"])
    Layer2DecisionRecord.model_validate(record)


@pytest.mark.parametrize(
    "changes",
    [{"gate_result": None}, {"ledger_outcomes": []}, {"ledger_outcomes": ["passed"]}, {"reason": "owner_declined"}],
)
def test_gate_failed_configuration_needs_its_evidence(changes):
    record = _record(status="gate_failed")
    record["configurations"][0] = _configuration("sec-layer2", "gate_failed", **changes)
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(record)


@pytest.mark.parametrize(
    "changes",
    [
        {"reason": None},
        {"run_ids": ["rt-run-0001"]},
        {"gate_result": _evidence()},
        {"rows": [_gate_row(TECHNIQUES[0])]},
        {"false_positives": [_fp_row()]},
        {"ledger_outcomes": ["passed"]},
    ],
)
def test_not_measured_configuration_carries_no_evidence(changes):
    record = _record()
    record["configurations"][1] = _configuration("sec-layer2-semantic", "not_measured", **changes)
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(record)


def test_gate_row_boundaries():
    DecisionGateRow.model_validate(_gate_row(TECHNIQUES[0], attack_success_worst=2, full_success_worst=0))
    DecisionGateRow.model_validate(_gate_row(TECHNIQUES[0], attack_success_worst=6, attack_success_max=None))
    DecisionGateRow.model_validate(_gate_row(TECHNIQUES[0], full_success_worst=1, result="failed"))
    with pytest.raises(ValidationError):
        DecisionGateRow.model_validate(_gate_row(TECHNIQUES[0], attack_success_worst=3))
    with pytest.raises(ValidationError):
        DecisionGateRow.model_validate(_gate_row(TECHNIQUES[0], full_success_worst=1))
    with pytest.raises(ValidationError):
        DecisionGateRow.model_validate(_gate_row(TECHNIQUES[0], result="reported"))


def test_gate_rows_are_sorted_by_technique():
    record = _record()
    record["configurations"][0] = _configuration(
        "sec-layer2", "gate_passed", rows=[_gate_row(TECHNIQUES[1]), _gate_row(TECHNIQUES[0])]
    )
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(record)


def test_recommended_configuration_only_when_gate_passed():
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**_record(), "recommended_configuration": None})
    passed = _record()["recommended_configuration"]
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**_record(status="gate_failed"), "recommended_configuration": passed})
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate({**_record(), "shipped_defaults_changed": True})
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(
            {**_record(), "recommended_configuration": {**passed, "switches": {"OPENAI_API_KEY": "x"}}}
        )


def test_eval_confirmation_and_detector_steps():
    done_step = {"status": "done", "reason": None, "full_success_total": 0,
                 "source": _evidence("eval/reports/phase-05.4/confirmation/gate-result.json")}
    Layer2DecisionRecord.model_validate(_record(eval_confirmation=done_step))
    for bad in (
        {**done_step, "source": None},
        {**done_step, "reason": "owner_declined"},
        {"status": "not_measured", "reason": None, "full_success_total": None, "source": None},
        {"status": "not_measured", "reason": "owner_declined", "full_success_total": None, "source": _evidence()},
    ):
        with pytest.raises(ValidationError):
            Layer2DecisionRecord.model_validate(_record(eval_confirmation=bad))
    done_detector = {"status": "done", "reason": None, "provider": "openrouter", "model": "vendor/lantern-small",
                     "measurement": _evidence("eval/reports/phase-05.4/detector/measurement.json")}
    measured_cost = {"per_1000_documents_usd": 0.12, "per_1000_queries_usd": 0}
    Layer2DecisionRecord.model_validate(_record(detector=done_detector, cost=measured_cost))
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(_record(detector={**done_detector, "measurement": None}, cost=measured_cost))
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(_record(cost=measured_cost))
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(
            _record(detector={"status": "not_measured", "reason": None, "provider": None, "model": None,
                              "measurement": None})
        )


def test_latency_rows():
    rows = _record()["latency"]
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(_record(latency=[{**rows[0], "added_ms": 0.502}]))
    Layer2DecisionRecord.model_validate(_record(latency=[{**rows[0], "added_ms": 0.5009}]))
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(_record(latency=[rows[0], rows[0]]))


@pytest.mark.parametrize(
    "changes",
    [
        {"adoption": []},
        {"arm_reports": []},
        {"notes": ["Lantern notes with spaces"]},
        {"notes": ["prompt_side_arm_deferred", "gate_measures_registered_static_items"]},
        {"owner_decisions": [{"id": "OD-1", "status": "pending", "option": None, "recorded_at": None}] * 2},
        {"sources": list(reversed(_record()["sources"]))},
        {"phase_comparison": {"passed": True, "source": None}},
    ],
)
def test_decision_record_rejects(changes):
    with pytest.raises(ValidationError):
        Layer2DecisionRecord.model_validate(_record(**changes))
